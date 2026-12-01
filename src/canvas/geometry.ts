import { pinCounts, type ICLookup } from '../sim/components';
import type { CircuitNode, Circuit } from '../sim/types';

/** Pixels per grid unit. Node positions and sizes are stored in grid units. */
export const GRID = 20;

export interface Pt {
  x: number;
  y: number;
}

export interface NodeGeom {
  /** Size in grid units. */
  w: number;
  h: number;
  /** Pin positions relative to the node's top-left, in grid units. */
  ins: Pt[];
  outs: Pt[];
}

const spread = (count: number, h: number, x: number): Pt[] =>
  Array.from({ length: count }, (_, i) => ({ x, y: (h * (i + 0.5)) / count }));

export function noteLines(node: CircuitNode): string[] {
  return (node.text ?? 'Note').split('\n');
}

export function nodeGeom(node: CircuitNode, lookup: ICLookup): NodeGeom {
  const { ins, outs } = pinCounts(node, lookup);
  let w = 3;
  let h = 2;
  switch (node.kind) {
    case 'INPUT':
    case 'OUTPUT':
      w = 2;
      break;
    case 'CLOCK':
      w = 3;
      break;
    case 'NOTE': {
      const lines = noteLines(node);
      w = Math.max(2, Math.ceil(Math.max(...lines.map((l) => l.length)) * 0.34) + 0.5);
      h = lines.length * 0.9 + 0.2;
      break;
    }
    case 'IC': {
      const def = node.icId ? lookup(node.icId) : undefined;
      const longest = (names: string[] = []) => Math.max(0, ...names.map((n) => n.length));
      w = Math.max(4, Math.ceil((longest(def?.inputNames) + longest(def?.outputNames)) * 0.36 + 1.6));
      h = Math.max(2, ins, outs);
      break;
    }
    default:
      h = Math.max(2, ins);
  }
  return { w, h, ins: spread(ins, h, 0), outs: spread(outs, h, w) };
}

/** Absolute pin position in pixels. */
export function pinPos(node: CircuitNode, g: NodeGeom, dir: 'in' | 'out', pin: number, dx = 0, dy = 0): Pt {
  const p = (dir === 'in' ? g.ins : g.outs)[pin] ?? { x: 0, y: 0 };
  return { x: (node.x + dx + p.x) * GRID, y: (node.y + dy + p.y) * GRID };
}

/** Bounding box (grid units) of a set of nodes, including space for labels. */
export function circuitBounds(c: Circuit, lookup: ICLookup) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const n of c.nodes) {
    const g = nodeGeom(n, lookup);
    minX = Math.min(minX, n.x);
    minY = Math.min(minY, n.y - 1);
    maxX = Math.max(maxX, n.x + g.w);
    maxY = Math.max(maxY, n.y + g.h + 1);
  }
  if (!isFinite(minX)) return null;
  return { minX, minY, maxX, maxY };
}

/** Smooth wire path between two pin positions (px). */
export function wirePath(a: Pt, b: Pt): string {
  const dx = Math.max(30, Math.abs(b.x - a.x) * 0.5);
  // Wires that go backwards loop out a little further so they stay readable.
  const back = b.x < a.x ? Math.min(80, (a.x - b.x) * 0.3) : 0;
  return `M${a.x},${a.y} C${a.x + dx + back},${a.y} ${b.x - dx - back},${b.y} ${b.x},${b.y}`;
}
