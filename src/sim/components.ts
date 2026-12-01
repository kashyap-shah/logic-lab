import type { CircuitNode, ICDef, NodeKind } from './types';

export type ICLookup = (id: string) => ICDef | undefined;

export interface PinCounts {
  ins: number;
  outs: number;
}

export const clampInputs = (n: number | undefined) => Math.max(2, Math.min(8, Math.round(n ?? 2)));

/** How many input and output pins a node exposes. */
export function pinCounts(node: CircuitNode, lookup: ICLookup): PinCounts {
  switch (node.kind) {
    case 'INPUT':
    case 'CLOCK':
      return { ins: 0, outs: 1 };
    case 'OUTPUT':
      return { ins: 1, outs: 0 };
    case 'NOTE':
      return { ins: 0, outs: 0 };
    case 'NOT':
      return { ins: 1, outs: 1 };
    case 'AND':
    case 'OR':
    case 'NAND':
    case 'NOR':
    case 'XOR':
      return { ins: clampInputs(node.inputs), outs: 1 };
    case 'IC': {
      const def = node.icId ? lookup(node.icId) : undefined;
      return def ? { ins: def.inputIds.length, outs: def.outputIds.length } : { ins: 0, outs: 0 };
    }
  }
}

export interface PaletteEntry {
  kind: NodeKind;
  name: string;
  hint: string;
}

export const BASIC_PALETTE: PaletteEntry[] = [
  { kind: 'INPUT', name: 'Switch', hint: 'Click to toggle between 0 and 1' },
  { kind: 'OUTPUT', name: 'LED', hint: 'Lights up when its input is 1' },
  { kind: 'CLOCK', name: 'Clock', hint: 'Flips 0/1 on a timer' },
  { kind: 'AND', name: 'AND', hint: '1 only if every input is 1' },
  { kind: 'OR', name: 'OR', hint: '1 if any input is 1' },
  { kind: 'NOT', name: 'NOT', hint: 'Inverts its input' },
  { kind: 'NAND', name: 'NAND', hint: 'AND, then inverted' },
  { kind: 'NOR', name: 'NOR', hint: 'OR, then inverted' },
  { kind: 'XOR', name: 'XOR', hint: '1 if an odd number of inputs are 1' },
  { kind: 'NOTE', name: 'Note', hint: 'A text label for your canvas' },
];

export const DEFAULT_CLOCK_PERIOD = 1000;
