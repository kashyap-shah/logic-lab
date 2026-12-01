// Small helper for authoring circuits in code. The example JSON files in
// src/levels/examples are generated from these builders (npm run examples).
import type { Bit, Circuit, CircuitNode, GateKind, ICDef, NodeKind, Project } from '../../src/sim/types';

/** A pin reference: a bare id means pin 0. */
export type Ref = string | [string, number];

export class CircuitBuilder {
  nodes: CircuitNode[] = [];
  wires: Circuit['wires'] = [];
  private seq = 0;
  private wseq = 0;

  private add(kind: NodeKind, x: number, y: number, extra: Partial<CircuitNode> = {}): string {
    const id = `n${++this.seq}`;
    this.nodes.push({ id, kind, x, y, ...extra });
    return id;
  }

  input(label: string, x: number, y: number, value: Bit = 0) {
    return this.add('INPUT', x, y, { label, value });
  }
  output(label: string, x: number, y: number) {
    return this.add('OUTPUT', x, y, { label });
  }
  clock(label: string, x: number, y: number, period = 1000) {
    return this.add('CLOCK', x, y, { label, period });
  }
  gate(kind: GateKind, x: number, y: number, inputs?: number) {
    return this.add(kind, x, y, inputs && inputs !== 2 ? { inputs } : {});
  }
  chip(def: ICDef, x: number, y: number, label?: string) {
    return this.add('IC', x, y, { icId: def.id, ...(label ? { label } : {}) });
  }
  note(text: string, x: number, y: number) {
    return this.add('NOTE', x, y, { text });
  }

  /** Connect an output pin to an input pin. */
  w(from: Ref, to: Ref) {
    const [fn, fp] = typeof from === 'string' ? [from, 0] : from;
    const [tn, tp] = typeof to === 'string' ? [to, 0] : to;
    this.wires.push({ id: `w${++this.wseq}`, from: { node: fn, pin: fp }, to: { node: tn, pin: tp } });
  }

  build(): Circuit {
    return { nodes: this.nodes, wires: this.wires };
  }
}

/** Package a builder's circuit as a chip. Pins follow the order INPUT/OUTPUT nodes were added. */
export function makeIC(id: string, name: string, color: string, b: CircuitBuilder): ICDef {
  const ins = b.nodes.filter((n) => n.kind === 'INPUT');
  const outs = b.nodes.filter((n) => n.kind === 'OUTPUT');
  return {
    id,
    name,
    color,
    circuit: b.build(),
    inputIds: ins.map((n) => n.id),
    outputIds: outs.map((n) => n.id),
    inputNames: ins.map((n) => n.label ?? ''),
    outputNames: outs.map((n) => n.label ?? ''),
  };
}

/** Collect a chip and every chip it uses (dependencies first). */
export function withDeps(defs: ICDef[], all: Map<string, ICDef>): ICDef[] {
  const out: ICDef[] = [];
  const seen = new Set<string>();
  const visit = (d: ICDef) => {
    if (seen.has(d.id)) return;
    seen.add(d.id);
    for (const n of d.circuit.nodes) if (n.kind === 'IC' && n.icId) visit(all.get(n.icId)!);
    out.push(d);
  };
  defs.forEach(visit);
  return out;
}

export function project(name: string, b: CircuitBuilder, ics: ICDef[]): Project {
  return { version: 1, name, circuit: b.build(), ics };
}
