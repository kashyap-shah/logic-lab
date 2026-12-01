/**
 * Netlist compiler.
 *
 * Takes the editable, hierarchical Project (nodes + wires + nested ICs) and
 * flattens it into a flat list of primitive gates connected by numbered nets.
 *
 *  - Every gate output becomes a net.
 *  - Top-level switches and clocks are "source" nets the simulator can drive.
 *  - IC boundaries disappear: an IC's input pin is simply an alias for whatever
 *    net drives it from outside, and an IC's output pin is an alias for the net
 *    feeding the matching OUTPUT node inside the IC. Packaging therefore adds
 *    zero propagation delay.
 *  - Net 0 is the constant 0. Unconnected inputs read net 0.
 *
 * Each net gets a stable hierarchical key (e.g. "n12/n4:0") so the simulator
 * can carry flip-flop state across recompiles while you edit.
 */
import { pinCounts, clampInputs } from './components';
import type { Circuit, ICDef, Project } from './types';

export const OP = { AND: 0, OR: 1, NOT: 2, NAND: 3, NOR: 4, XOR: 5 } as const;
export type OpCode = (typeof OP)[keyof typeof OP];

export interface ClockSource {
  net: number;
  period: number;
  key: string;
}

export interface Netlist {
  netCount: number;
  /** Stable hierarchical key for each net (used to preserve state between compiles). */
  netKeys: string[];
  primCount: number;
  primOp: Uint8Array;
  primInStart: Int32Array;
  primInCount: Int32Array;
  primIns: Int32Array;
  primOut: Int32Array;
  /** CSR fan-out: prims that read net n are fanList[fanStart[n] .. fanStart[n+1]). */
  fanStart: Int32Array;
  fanList: Int32Array;
  /** Top-level output pins: `${nodeId}:${pin}` -> net. */
  topOut: Map<string, number>;
  /** Top-level input pins: `${nodeId}:${pin}` -> net that drives them. */
  topIn: Map<string, number>;
  /** Top-level switch node id -> net. */
  inputs: Map<string, number>;
  /** Initial switch values from the project. */
  inputInit: Map<number, number>;
  clocks: ClockSource[];
  warnings: string[];
}

type SlotKind = 'const' | 'prim' | 'source' | 'alias';
interface Slot {
  kind: SlotKind;
  target: number; // alias target
  key: string;
}

interface PrimBuild {
  op: OpCode;
  ins: number[]; // slot ids
  out: number; // slot id
}

const MAX_DEPTH = 32;

export function compile(project: Project): Netlist {
  const icMap = new Map<string, ICDef>(project.ics.map((d) => [d.id, d]));
  const lookup = (id: string) => icMap.get(id);

  const slots: Slot[] = [{ kind: 'const', target: 0, key: '__const0' }];
  const prims: PrimBuild[] = [];
  const sourceSlots: { slot: number; nodeId?: string; value?: number; clockPeriod?: number }[] = [];
  const topOutSlots = new Map<string, number>();
  const topInSlots = new Map<string, number>();
  const warnings: string[] = [];

  /**
   * Expand one circuit level.
   * @param aliases for an IC body: INPUT node id -> slot that drives the IC pin. null at top level.
   * @returns OUTPUT node id -> slot that drives it.
   */
  function expand(c: Circuit, path: string, aliases: Map<string, number> | null, stack: string[]): Map<string, number> {
    // 1. Allocate a slot for every output pin on this level first, so wires can refer to any of them.
    const outSlots = new Map<string, number[]>();
    for (const n of c.nodes) {
      const { outs } = pinCounts(n, lookup);
      const arr: number[] = [];
      for (let k = 0; k < outs; k++) {
        arr.push(slots.length);
        slots.push({ kind: 'const', target: 0, key: `${path}${n.id}:${k}` });
      }
      outSlots.set(n.id, arr);
    }

    // 2. Map each input pin to the slot of the output pin that drives it.
    const drivers = new Map<string, number>();
    for (const w of c.wires) {
      const s = outSlots.get(w.from.node)?.[w.from.pin];
      if (s !== undefined) drivers.set(`${w.to.node}:${w.to.pin}`, s);
    }
    const drv = (id: string, pin: number) => drivers.get(`${id}:${pin}`) ?? 0;

    const outputDrivers = new Map<string, number>();

    // 3. Describe what each node does.
    for (const n of c.nodes) {
      const outs = outSlots.get(n.id)!;
      switch (n.kind) {
        case 'NOTE':
          break;
        case 'INPUT': {
          const s = slots[outs[0]];
          if (aliases) {
            s.kind = 'alias';
            s.target = aliases.get(n.id) ?? 0;
          } else {
            s.kind = 'source';
            sourceSlots.push({ slot: outs[0], nodeId: n.id, value: n.value ?? 0 });
          }
          break;
        }
        case 'CLOCK': {
          slots[outs[0]].kind = 'source';
          sourceSlots.push({ slot: outs[0], clockPeriod: Math.max(20, n.period ?? 1000) });
          break;
        }
        case 'OUTPUT':
          outputDrivers.set(n.id, drv(n.id, 0));
          break;
        case 'IC': {
          const def = n.icId ? icMap.get(n.icId) : undefined;
          if (!def) {
            warnings.push(`Chip "${n.label ?? n.id}" refers to a missing definition.`);
            break;
          }
          if (stack.includes(def.id) || stack.length >= MAX_DEPTH) {
            warnings.push(`Chip "${def.name}" contains itself; its outputs are held at 0.`);
            break;
          }
          const innerAliases = new Map<string, number>();
          def.inputIds.forEach((inner, i) => innerAliases.set(inner, drv(n.id, i)));
          const inner = expand(def.circuit, `${path}${n.id}/`, innerAliases, [...stack, def.id]);
          def.outputIds.forEach((innerOut, k) => {
            const s = slots[outs[k]];
            s.kind = 'alias';
            s.target = inner.get(innerOut) ?? 0;
          });
          break;
        }
        default: {
          const ins: number[] = [];
          const count = n.kind === 'NOT' ? 1 : clampInputs(n.inputs);
          for (let i = 0; i < count; i++) ins.push(drv(n.id, i));
          slots[outs[0]].kind = 'prim';
          prims.push({ op: OP[n.kind], ins, out: outs[0] });
        }
      }
    }

    if (path === '') {
      for (const n of c.nodes) {
        const { ins } = pinCounts(n, lookup);
        for (let i = 0; i < ins; i++) topInSlots.set(`${n.id}:${i}`, drv(n.id, i));
        outSlots.get(n.id)!.forEach((s, k) => topOutSlots.set(`${n.id}:${k}`, s));
      }
    }
    return outputDrivers;
  }

  expand(project.circuit, '', null, []);

  // 4. Resolve alias chains to terminal slots (const / prim / source).
  const resolved = new Int32Array(slots.length).fill(-1);
  const visiting = new Uint8Array(slots.length);
  const resolve = (start: number): number => {
    const chain: number[] = [];
    let cur = start;
    let result = 0;
    for (;;) {
      if (resolved[cur] >= 0) {
        result = resolved[cur];
        break;
      }
      const s = slots[cur];
      if (s.kind !== 'alias') {
        result = cur;
        break;
      }
      if (visiting[cur]) {
        // A loop made only of chip pins with no gate in it: treat as constant 0.
        result = 0;
        break;
      }
      visiting[cur] = 1;
      chain.push(cur);
      cur = s.target;
    }
    for (const c of chain) {
      resolved[c] = result;
      visiting[c] = 0;
    }
    resolved[start] = result;
    return result;
  };

  // 5. Number the terminal slots as nets.
  const netOfTerminal = new Map<number, number>([[0, 0]]);
  const netKeys: string[] = ['__const0'];
  const netOf = (slot: number): number => {
    const t = resolve(slot);
    let net = netOfTerminal.get(t);
    if (net === undefined) {
      net = netKeys.length;
      netKeys.push(slots[t].key);
      netOfTerminal.set(t, net);
    }
    return net;
  };

  const primCount = prims.length;
  const primOp = new Uint8Array(primCount);
  const primInStart = new Int32Array(primCount);
  const primInCount = new Int32Array(primCount);
  const primOut = new Int32Array(primCount);
  const insFlat: number[] = [];
  prims.forEach((p, i) => {
    primOp[i] = p.op;
    primOut[i] = netOf(p.out);
    primInStart[i] = insFlat.length;
    primInCount[i] = p.ins.length;
    for (const s of p.ins) insFlat.push(netOf(s));
  });

  const inputs = new Map<string, number>();
  const inputInit = new Map<number, number>();
  const clocks: ClockSource[] = [];
  for (const src of sourceSlots) {
    const net = netOf(src.slot);
    if (src.nodeId !== undefined) {
      inputs.set(src.nodeId, net);
      inputInit.set(net, src.value ?? 0);
    } else if (src.clockPeriod !== undefined) {
      clocks.push({ net, period: src.clockPeriod, key: netKeys[net] });
    }
  }

  const topOut = new Map<string, number>();
  topOutSlots.forEach((s, k) => topOut.set(k, netOf(s)));
  const topIn = new Map<string, number>();
  topInSlots.forEach((s, k) => topIn.set(k, netOf(s)));

  const netCount = netKeys.length;

  // 6. Build fan-out lists (which prims must be re-evaluated when a net changes).
  const fanCount = new Int32Array(netCount + 1);
  const seen = new Int32Array(netCount).fill(-1);
  for (let p = 0; p < primCount; p++) {
    for (let k = 0; k < primInCount[p]; k++) {
      const n = insFlat[primInStart[p] + k];
      if (seen[n] !== p) {
        seen[n] = p;
        fanCount[n + 1]++;
      }
    }
  }
  const fanStart = new Int32Array(netCount + 1);
  for (let n = 0; n < netCount; n++) fanStart[n + 1] = fanStart[n] + fanCount[n + 1];
  const fanList = new Int32Array(fanStart[netCount]);
  const fill = fanStart.slice(0, netCount);
  seen.fill(-1);
  for (let p = 0; p < primCount; p++) {
    for (let k = 0; k < primInCount[p]; k++) {
      const n = insFlat[primInStart[p] + k];
      if (seen[n] !== p) {
        seen[n] = p;
        fanList[fill[n]++] = p;
      }
    }
  }

  return {
    netCount,
    netKeys,
    primCount,
    primOp,
    primInStart,
    primInCount,
    primIns: Int32Array.from(insFlat),
    primOut,
    fanStart,
    fanList,
    topOut,
    topIn,
    inputs,
    inputInit,
    clocks,
    warnings,
  };
}
