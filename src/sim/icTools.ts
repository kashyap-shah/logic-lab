import type { Circuit, CircuitNode, ICDef, Project, Wire } from './types';

export const uid = (prefix = 'n') => `${prefix}${Math.random().toString(36).slice(2, 9)}`;

const byPosition = (a: CircuitNode, b: CircuitNode) => a.y - b.y || a.x - b.x;

/** Copy the selected nodes and the wires that run between them. */
export function extractSubcircuit(c: Circuit, nodeIds: Set<string>): Circuit {
  return structuredClone({
    nodes: c.nodes.filter((n) => nodeIds.has(n.id)),
    wires: c.wires.filter((w) => nodeIds.has(w.from.node) && nodeIds.has(w.to.node)),
  });
}

/** Give every node and wire a fresh id and shift positions. Returns the new circuit. */
export function reId(c: Circuit, dx: number, dy: number): Circuit {
  const map = new Map<string, string>();
  const nodes = c.nodes.map((n) => {
    const id = uid();
    map.set(n.id, id);
    return { ...n, id, x: n.x + dx, y: n.y + dy };
  });
  const wires: Wire[] = c.wires.map((w) => ({
    id: uid('w'),
    from: { node: map.get(w.from.node)!, pin: w.from.pin },
    to: { node: map.get(w.to.node)!, pin: w.to.pin },
  }));
  return { nodes, wires };
}

export interface PackageResult {
  def?: ICDef;
  error?: string;
}

/**
 * Turn part of the canvas into a reusable chip. Switches inside the selection
 * become input pins and LEDs become output pins, ordered top to bottom.
 */
export function packageSelection(project: Project, nodeIds: string[], name: string, color: string): PackageResult {
  const ids = new Set(nodeIds.length ? nodeIds : project.circuit.nodes.map((n) => n.id));
  const sub = extractSubcircuit(project.circuit, ids);
  const inputs = sub.nodes.filter((n) => n.kind === 'INPUT').sort(byPosition);
  const outputs = sub.nodes.filter((n) => n.kind === 'OUTPUT').sort(byPosition);
  if (!name.trim()) return { error: 'Give the chip a name.' };
  if (inputs.length + outputs.length === 0)
    return { error: 'A chip needs pins. Include at least one Switch (becomes an input) or LED (becomes an output).' };
  if (sub.nodes.every((n) => n.kind === 'INPUT' || n.kind === 'OUTPUT' || n.kind === 'NOTE'))
    return { error: 'The selection has no logic inside. Add gates or chips between the switches and LEDs.' };

  const minX = Math.min(...sub.nodes.map((n) => n.x));
  const minY = Math.min(...sub.nodes.map((n) => n.y));
  sub.nodes.forEach((n) => {
    n.x -= minX;
    n.y -= minY;
  });

  return {
    def: {
      id: uid('ic-'),
      name: name.trim(),
      color,
      circuit: sub,
      inputIds: inputs.map((n) => n.id),
      outputIds: outputs.map((n) => n.id),
      inputNames: inputs.map((n, i) => n.label?.trim() || `in${i}`),
      outputNames: outputs.map((n, i) => n.label?.trim() || `out${i}`),
    },
  };
}

/**
 * Replace a chip on the canvas with the parts inside it, rewiring the
 * connections so the circuit behaves exactly the same.
 */
export function unpackChip(project: Project, nodeId: string): { circuit: Circuit; newIds: string[] } | null {
  const chip = project.circuit.nodes.find((n) => n.id === nodeId);
  const def = chip?.icId ? project.ics.find((d) => d.id === chip.icId) : undefined;
  if (!chip || !def) return null;

  const pinIn = new Map(def.inputIds.map((id, i) => [id, i]));
  const pinOut = new Map(def.outputIds.map((id, i) => [id, i]));
  const outer = project.circuit.wires;
  const driverOf = (pin: number) => outer.find((w) => w.to.node === nodeId && w.to.pin === pin)?.from;
  const targetsOf = (pin: number) => outer.filter((w) => w.from.node === nodeId && w.from.pin === pin).map((w) => w.to);

  const idMap = new Map<string, string>();
  const inner = def.circuit.nodes.filter((n) => !pinIn.has(n.id) && !pinOut.has(n.id));
  const nodes = inner.map((n) => {
    const id = uid();
    idMap.set(n.id, id);
    return { ...structuredClone(n), id, x: n.x + chip.x, y: n.y + chip.y };
  });

  const wires: Wire[] = [];
  const add = (from: Wire['from'] | undefined, to: Wire['to']) => {
    if (from) wires.push({ id: uid('w'), from: { ...from }, to: { ...to } });
  };
  for (const w of def.circuit.wires) {
    const fromPin = pinIn.get(w.from.node);
    const toPin = pinOut.get(w.to.node);
    const sources = fromPin !== undefined ? [driverOf(fromPin)] : [{ node: idMap.get(w.from.node)!, pin: w.from.pin }];
    const targets = toPin !== undefined ? targetsOf(toPin) : [{ node: idMap.get(w.to.node)!, pin: w.to.pin }];
    for (const s of sources) for (const t of targets) add(s, t);
  }

  const keptWires = outer.filter((w) => w.from.node !== nodeId && w.to.node !== nodeId);
  return {
    circuit: {
      nodes: [...project.circuit.nodes.filter((n) => n.id !== nodeId), ...nodes],
      wires: [...keptWires, ...wires],
    },
    newIds: nodes.map((n) => n.id),
  };
}

/** Is chip `id` used on the canvas or inside another chip? */
export function chipUsage(project: Project, id: string): string | null {
  if (project.circuit.nodes.some((n) => n.kind === 'IC' && n.icId === id)) return 'it is on the canvas';
  const parent = project.ics.find((d) => d.id !== id && d.circuit.nodes.some((n) => n.icId === id));
  return parent ? `it is used inside “${parent.name}”` : null;
}
