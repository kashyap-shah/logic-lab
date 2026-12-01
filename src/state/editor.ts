import { pinCounts } from '../sim/components';
import { reId, uid, unpackChip } from '../sim/icTools';
import type { Circuit, CircuitNode, ICDef, PinRef, Project } from '../sim/types';

export interface Selection {
  nodes: string[];
  wires: string[];
}

export interface EditorState {
  project: Project;
  selection: Selection;
  /** Bumped whenever the topology changes and the netlist must be recompiled. */
  structVersion: number;
  /** Bumped to ask the canvas to zoom to fit. */
  fitRequest: number;
  past: Project[];
  future: Project[];
}

export type Action =
  | { type: 'ADD_NODE'; node: CircuitNode }
  | { type: 'MOVE_NODES'; ids: string[]; dx: number; dy: number }
  | { type: 'ADD_WIRE'; from: PinRef; to: PinRef }
  | { type: 'DELETE_SELECTION' }
  | { type: 'SELECT'; selection: Selection }
  | { type: 'SELECT_ALL' }
  | { type: 'TOGGLE_INPUT'; id: string }
  | { type: 'UPDATE_NODE'; id: string; patch: Partial<CircuitNode>; structural: boolean }
  | { type: 'LOAD_PROJECT'; project: Project; keepChips?: boolean }
  | { type: 'ADD_IC'; def: ICDef; replaceSelection: boolean }
  | { type: 'DELETE_IC'; id: string }
  | { type: 'RENAME_IC'; id: string; name: string }
  | { type: 'UNPACK_IC'; id: string }
  | { type: 'PASTE'; clip: Circuit }
  | { type: 'CLEAR' }
  | { type: 'UNDO' }
  | { type: 'REDO' };

const HISTORY = 100;
const none: Selection = { nodes: [], wires: [] };

export function initEditor(project: Project): EditorState {
  return { project, selection: none, structVersion: 1, fitRequest: 1, past: [], future: [] };
}

/** Record an undoable change. */
function commit(s: EditorState, project: Project, opts: { structural?: boolean; selection?: Selection } = {}): EditorState {
  return {
    ...s,
    project,
    selection: opts.selection ?? s.selection,
    structVersion: opts.structural === false ? s.structVersion : s.structVersion + 1,
    past: [...s.past.slice(-HISTORY + 1), s.project],
    future: [],
  };
}

const withCircuit = (p: Project, circuit: Circuit): Project => ({ ...p, circuit });

export function editorReducer(s: EditorState, a: Action): EditorState {
  const { project } = s;
  const c = project.circuit;
  switch (a.type) {
    case 'ADD_NODE':
      return commit(s, withCircuit(project, { ...c, nodes: [...c.nodes, a.node] }), {
        selection: { nodes: [a.node.id], wires: [] },
      });

    case 'MOVE_NODES': {
      if (!a.dx && !a.dy) return s;
      const ids = new Set(a.ids);
      const nodes = c.nodes.map((n) => (ids.has(n.id) ? { ...n, x: n.x + a.dx, y: n.y + a.dy } : n));
      return commit(s, withCircuit(project, { ...c, nodes }), { structural: false });
    }

    case 'ADD_WIRE': {
      const from = c.nodes.find((n) => n.id === a.from.node);
      const to = c.nodes.find((n) => n.id === a.to.node);
      if (!from || !to) return s;
      const lookup = (id: string) => project.ics.find((d) => d.id === id);
      if (a.from.pin >= pinCounts(from, lookup).outs || a.to.pin >= pinCounts(to, lookup).ins) return s;
      // An input pin can only have one driver: the new wire replaces any old one.
      const wires = c.wires.filter((w) => !(w.to.node === a.to.node && w.to.pin === a.to.pin));
      wires.push({ id: uid('w'), from: { ...a.from }, to: { ...a.to } });
      return commit(s, withCircuit(project, { ...c, wires }), { selection: none });
    }

    case 'DELETE_SELECTION': {
      const { nodes: selN, wires: selW } = s.selection;
      if (!selN.length && !selW.length) return s;
      const nIds = new Set(selN);
      const wIds = new Set(selW);
      return commit(
        s,
        withCircuit(project, {
          nodes: c.nodes.filter((n) => !nIds.has(n.id)),
          wires: c.wires.filter((w) => !wIds.has(w.id) && !nIds.has(w.from.node) && !nIds.has(w.to.node)),
        }),
        { selection: none },
      );
    }

    case 'SELECT':
      return { ...s, selection: a.selection };

    case 'SELECT_ALL':
      return { ...s, selection: { nodes: c.nodes.map((n) => n.id), wires: [] } };

    case 'TOGGLE_INPUT': {
      // Not undoable: flipping switches is "using" the circuit, not editing it.
      const nodes = c.nodes.map((n) => (n.id === a.id ? { ...n, value: n.value ? 0 : 1 } as CircuitNode : n));
      return { ...s, project: withCircuit(project, { ...c, nodes }) };
    }

    case 'UPDATE_NODE': {
      const nodes = c.nodes.map((n) => (n.id === a.id ? { ...n, ...a.patch } : n));
      let wires = c.wires;
      if (a.patch.inputs !== undefined) {
        // Drop wires that pointed at pins which no longer exist.
        wires = wires.filter((w) => !(w.to.node === a.id && w.to.pin >= (a.patch.inputs ?? 2)));
      }
      return commit(s, withCircuit(project, { nodes, wires }), { structural: a.structural });
    }

    case 'LOAD_PROJECT': {
      let ics = a.project.ics;
      if (a.keepChips) {
        // Example chips replace same-id chips; the user's own chips are kept.
        const incoming = new Set(ics.map((d) => d.id));
        ics = [...project.ics.filter((d) => !incoming.has(d.id)), ...ics];
      }
      return {
        ...commit(s, { ...a.project, ics }, { selection: none }),
        fitRequest: s.fitRequest + 1,
      };
    }

    case 'ADD_IC': {
      const ics = [...project.ics, a.def];
      if (!a.replaceSelection || !s.selection.nodes.length) {
        return commit(s, { ...project, ics }, { structural: false });
      }
      const sel = new Set(s.selection.nodes);
      const picked = c.nodes.filter((n) => sel.has(n.id));
      const node: CircuitNode = {
        id: uid(),
        kind: 'IC',
        icId: a.def.id,
        x: Math.min(...picked.map((n) => n.x)),
        y: Math.min(...picked.map((n) => n.y)),
      };
      return commit(
        s,
        {
          ...project,
          ics,
          circuit: {
            nodes: [...c.nodes.filter((n) => !sel.has(n.id)), node],
            wires: c.wires.filter((w) => !sel.has(w.from.node) && !sel.has(w.to.node)),
          },
        },
        { selection: { nodes: [node.id], wires: [] } },
      );
    }

    case 'DELETE_IC':
      return commit(s, { ...project, ics: project.ics.filter((d) => d.id !== a.id) });

    case 'RENAME_IC':
      return commit(s, { ...project, ics: project.ics.map((d) => (d.id === a.id ? { ...d, name: a.name } : d)) }, { structural: false });

    case 'UNPACK_IC': {
      const r = unpackChip(project, a.id);
      if (!r) return s;
      return commit(s, withCircuit(project, r.circuit), { selection: { nodes: r.newIds, wires: [] } });
    }

    case 'PASTE': {
      const fresh = reId(a.clip, 2, 2);
      return commit(s, withCircuit(project, { nodes: [...c.nodes, ...fresh.nodes], wires: [...c.wires, ...fresh.wires] }), {
        selection: { nodes: fresh.nodes.map((n) => n.id), wires: [] },
      });
    }

    case 'CLEAR':
      return commit(s, withCircuit(project, { nodes: [], wires: [] }), { selection: none });

    case 'UNDO': {
      if (!s.past.length) return s;
      const prev = s.past[s.past.length - 1];
      return {
        ...s,
        project: prev,
        past: s.past.slice(0, -1),
        future: [s.project, ...s.future],
        selection: none,
        structVersion: s.structVersion + 1,
      };
    }

    case 'REDO': {
      if (!s.future.length) return s;
      const [next, ...rest] = s.future;
      return {
        ...s,
        project: next,
        past: [...s.past, s.project],
        future: rest,
        selection: none,
        structVersion: s.structVersion + 1,
      };
    }
  }
}
