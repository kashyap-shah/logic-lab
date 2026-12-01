/**
 * Tick-based, event-driven logic simulator.
 *
 * Time advances in discrete "ticks" (one gate delay each). A tick evaluates
 * every gate whose inputs changed during the previous tick. Gates whose
 * outputs change schedule their fan-out for the *next* tick.
 *
 * Why this is safe for feedback loops:
 *  - Work per tick is bounded by the number of gates, and callers bound the
 *    number of ticks per animation frame. An oscillating loop (e.g. a NOT gate
 *    wired to itself) simply keeps toggling one tick at a time; it never
 *    recurses or blocks the browser.
 *  - Inside a tick, gates update in place in a fixed order. This breaks the
 *    perfect symmetry of cross-coupled latches (SR latch, D latch), so they
 *    settle into a valid state instead of ringing forever like an idealised
 *    zero-skew circuit would.
 */
import { OP, type Netlist } from './compile';

export interface RunResult {
  ticks: number;
  evals: number;
  stable: boolean;
}

export class Simulator {
  readonly nl: Netlist;
  readonly nets: Uint8Array;
  /** Incremented whenever any net changes value; the UI uses it to decide when to repaint. */
  version = 0;
  totalTicks = 0;

  private cur: Int32Array;
  private next: Int32Array;
  private nextLen = 0;
  private inNext: Uint8Array;
  private clockAcc: Float64Array;

  constructor(nl: Netlist, previous?: Simulator) {
    this.nl = nl;
    this.nets = new Uint8Array(nl.netCount);
    this.cur = new Int32Array(nl.primCount);
    this.next = new Int32Array(nl.primCount);
    this.inNext = new Uint8Array(nl.primCount);
    this.clockAcc = new Float64Array(nl.clocks.length);

    // Carry state over from the previous build so latches keep their contents while you edit.
    if (previous) {
      const old = new Map<string, number>();
      previous.nl.netKeys.forEach((k, i) => old.set(k, previous.nets[i]));
      nl.netKeys.forEach((k, i) => (this.nets[i] = old.get(k) ?? 0));
      const oldAcc = new Map<string, number>();
      previous.nl.clocks.forEach((c, i) => oldAcc.set(c.key, previous.clockAcc[i]));
      nl.clocks.forEach((c, i) => (this.clockAcc[i] = oldAcc.get(c.key) ?? 0));
      this.totalTicks = previous.totalTicks;
    }
    this.nets[0] = 0;
    nl.inputInit.forEach((v, net) => (this.nets[net] = v));

    // Evaluate everything once so constant gates (e.g. a NOT with no input) get correct outputs.
    for (let p = 0; p < nl.primCount; p++) {
      this.inNext[p] = 1;
      this.next[this.nextLen++] = p;
    }
  }

  /** True when no gate is waiting to be re-evaluated. */
  get stable(): boolean {
    return this.nextLen === 0;
  }

  get pending(): number {
    return this.nextLen;
  }

  read(net: number | undefined): number {
    return net === undefined ? 0 : this.nets[net];
  }

  /** Value on a top-level output pin. */
  outValue(nodeId: string, pin = 0): number {
    return this.read(this.nl.topOut.get(`${nodeId}:${pin}`));
  }

  /** Value arriving at a top-level input pin (LED, gate input, chip input). */
  inValue(nodeId: string, pin = 0): number {
    return this.read(this.nl.topIn.get(`${nodeId}:${pin}`));
  }

  /** Drive a top-level switch. */
  setInput(nodeId: string, value: number): void {
    const net = this.nl.inputs.get(nodeId);
    if (net !== undefined) this.drive(net, value ? 1 : 0);
  }

  /** Force a source net (switch or clock) to a value and schedule its fan-out. */
  drive(net: number, value: number): void {
    if (net <= 0 || this.nets[net] === value) return;
    this.nets[net] = value;
    this.version++;
    this.schedule(net);
  }

  /** Advance every clock by `dtMs` of simulated wall time. Each clock toggles at most once per call. */
  advanceClocks(dtMs: number): void {
    const { clocks } = this.nl;
    for (let i = 0; i < clocks.length; i++) {
      const half = clocks[i].period / 2;
      this.clockAcc[i] += dtMs;
      if (this.clockAcc[i] >= half) {
        this.clockAcc[i] = Math.min(this.clockAcc[i] - half, half);
        this.drive(clocks[i].net, this.nets[clocks[i].net] ? 0 : 1);
      }
    }
  }

  /** Manually flip every clock once (used by the "pulse" button while paused). */
  toggleClocks(): void {
    for (const c of this.nl.clocks) this.drive(c.net, this.nets[c.net] ? 0 : 1);
  }

  private schedule(net: number): void {
    const { fanStart, fanList } = this.nl;
    for (let i = fanStart[net], end = fanStart[net + 1]; i < end; i++) {
      const p = fanList[i];
      if (!this.inNext[p]) {
        this.inNext[p] = 1;
        this.next[this.nextLen++] = p;
      }
    }
  }

  /** Run one tick (one gate delay). Returns the number of gate evaluations performed. */
  tick(): number {
    const count = this.nextLen;
    if (count === 0) return 0;
    // Swap buffers: gates scheduled last tick become this tick's work list.
    const work = this.next;
    this.next = this.cur;
    this.cur = work;
    this.nextLen = 0;
    for (let i = 0; i < count; i++) this.inNext[work[i]] = 0;

    const { primOp, primInStart, primInCount, primIns, primOut } = this.nl;
    const nets = this.nets;
    for (let i = 0; i < count; i++) {
      const p = work[i];
      const start = primInStart[p];
      const end = start + primInCount[p];
      let v = 0;
      switch (primOp[p]) {
        case OP.AND:
        case OP.NAND: {
          v = 1;
          for (let k = start; k < end; k++) if (!nets[primIns[k]]) { v = 0; break; }
          if (primOp[p] === OP.NAND) v ^= 1;
          break;
        }
        case OP.OR:
        case OP.NOR: {
          v = 0;
          for (let k = start; k < end; k++) if (nets[primIns[k]]) { v = 1; break; }
          if (primOp[p] === OP.NOR) v ^= 1;
          break;
        }
        case OP.XOR: {
          for (let k = start; k < end; k++) v ^= nets[primIns[k]];
          break;
        }
        case OP.NOT:
          v = nets[primIns[start]] ? 0 : 1;
          break;
      }
      const out = primOut[p];
      if (nets[out] !== v) {
        nets[out] = v;
        this.version++;
        this.schedule(out);
      }
    }
    this.totalTicks++;
    return count;
  }

  /** Run up to `maxTicks` ticks, stopping early once the circuit is stable or `maxEvals` is spent. */
  run(maxTicks: number, maxEvals = Infinity): RunResult {
    let ticks = 0;
    let evals = 0;
    while (ticks < maxTicks && evals < maxEvals && this.nextLen > 0) {
      evals += this.tick();
      ticks++;
    }
    return { ticks, evals, stable: this.nextLen === 0 };
  }

  /** Convenience for tests and examples: run until stable (or give up). */
  settle(maxTicks = 100_000): boolean {
    return this.run(maxTicks).stable;
  }
}
