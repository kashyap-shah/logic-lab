import { emptyProject, type Circuit, type CircuitNode, type ICDef, type NodeKind, type Project, type Wire } from '../sim/types';

const KEY = 'logic-sim:project:v1';

const KINDS = new Set<NodeKind>(['INPUT', 'OUTPUT', 'CLOCK', 'NOTE', 'IC', 'AND', 'OR', 'NOT', 'NAND', 'NOR', 'XOR']);

export function loadSaved(): Project {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return parseProject(raw).project;
  } catch {
    // Corrupt or unavailable storage: start fresh.
  }
  return emptyProject();
}

export function save(project: Project) {
  try {
    localStorage.setItem(KEY, JSON.stringify(project));
  } catch {
    // Storage full or blocked; the session still works in memory.
  }
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const isPinRef = (v: unknown) => isObj(v) && typeof v.node === 'string' && Number.isInteger(v.pin) && (v.pin as number) >= 0;

/** Keep only well-formed parts and wires; count what was dropped. */
function cleanCircuit(raw: Record<string, unknown>, counter: { skipped: number }): Circuit {
  const nodes: CircuitNode[] = [];
  const ids = new Set<string>();
  for (const n of raw.nodes as unknown[]) {
    if (isObj(n) && typeof n.id === 'string' && !ids.has(n.id) && KINDS.has(n.kind as NodeKind) && Number.isFinite(n.x) && Number.isFinite(n.y)) {
      ids.add(n.id);
      nodes.push({ ...(n as unknown as CircuitNode), value: n.value ? 1 : 0 });
      if (n.kind !== 'INPUT') delete nodes[nodes.length - 1].value;
    } else counter.skipped++;
  }
  const wires: Wire[] = [];
  const taken = new Set<string>();
  for (const w of raw.wires as unknown[]) {
    const ok = isObj(w) && isPinRef(w.from) && isPinRef(w.to);
    const from = ok ? (w.from as Wire['from']) : null;
    const to = ok ? (w.to as Wire['to']) : null;
    const key = to ? `${to.node}:${to.pin}` : '';
    if (from && to && ids.has(from.node) && ids.has(to.node) && !taken.has(key)) {
      taken.add(key);
      wires.push({ id: typeof (w as Wire).id === 'string' ? (w as Wire).id : `w${wires.length}`, from: { node: from.node, pin: from.pin }, to: { node: to.node, pin: to.pin } });
    } else counter.skipped++;
  }
  return { nodes, wires };
}

const hasCircuit = (c: unknown): c is Record<string, unknown> => isObj(c) && Array.isArray(c.nodes) && Array.isArray(c.wires);

/**
 * Parse and sanity-check a project JSON string. Throws a readable error if the
 * file isn't a circuit at all; otherwise drops malformed pieces and reports how many.
 */
export function parseProject(text: string): { project: Project; skipped: number } {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('The file is not valid JSON.');
  }
  if (!isObj(data) || !hasCircuit(data.circuit)) {
    throw new Error('This file is not a circuit. Expected an object with circuit.nodes and circuit.wires.');
  }
  const counter = { skipped: 0 };
  const ics: ICDef[] = [];
  for (const d of Array.isArray(data.ics) ? data.ics : []) {
    if (isObj(d) && typeof d.id === 'string' && hasCircuit(d.circuit) && Array.isArray(d.inputIds) && Array.isArray(d.outputIds)) {
      const circuit = cleanCircuit(d.circuit, counter);
      const byId = new Map(circuit.nodes.map((n) => [n.id, n]));
      const inputIds = (d.inputIds as unknown[]).filter((id): id is string => typeof id === 'string' && byId.get(id)?.kind === 'INPUT');
      const outputIds = (d.outputIds as unknown[]).filter((id): id is string => typeof id === 'string' && byId.get(id)?.kind === 'OUTPUT');
      const names = (given: unknown, list: string[], fallback: string) =>
        list.map((id, i) => (Array.isArray(given) && typeof given[i] === 'string' ? given[i] : byId.get(id)?.label || `${fallback}${i}`));
      ics.push({
        id: d.id,
        name: typeof d.name === 'string' && d.name.trim() ? d.name : d.id,
        color: typeof d.color === 'string' ? d.color : '#5fb3c9',
        circuit,
        inputIds,
        outputIds,
        inputNames: names(d.inputNames, inputIds, 'in'),
        outputNames: names(d.outputNames, outputIds, 'out'),
      });
    } else counter.skipped++;
  }
  return {
    project: { version: 1, name: typeof data.name === 'string' ? data.name : undefined, circuit: cleanCircuit(data.circuit, counter), ics },
    skipped: counter.skipped,
  };
}

export function downloadProject(project: Project, filename = 'circuit.json') {
  const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
