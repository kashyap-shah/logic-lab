// Core data model. Everything here is plain JSON so circuits can be
// saved, exported, and shipped as example files.

export type GateKind = 'AND' | 'OR' | 'NOT' | 'NAND' | 'NOR' | 'XOR';
export type NodeKind = 'INPUT' | 'OUTPUT' | 'CLOCK' | 'NOTE' | 'IC' | GateKind;

export const GATE_KINDS: GateKind[] = ['AND', 'OR', 'NOT', 'NAND', 'NOR', 'XOR'];

export type Bit = 0 | 1;

export interface CircuitNode {
  id: string;
  kind: NodeKind;
  /** Position in grid units (top-left corner). */
  x: number;
  y: number;
  label?: string;
  /** INPUT: current switch state. */
  value?: Bit;
  /** CLOCK: full period in milliseconds. */
  period?: number;
  /** AND/OR/NAND/NOR/XOR: number of input pins (2–8). */
  inputs?: number;
  /** IC: id of the ICDef in the project library. */
  icId?: string;
  /** NOTE: free text annotation. */
  text?: string;
}

/** A reference to a pin. For `from` it is an output pin index, for `to` an input pin index. */
export interface PinRef {
  node: string;
  pin: number;
}

export interface Wire {
  id: string;
  from: PinRef; // output pin
  to: PinRef; // input pin
}

export interface Circuit {
  nodes: CircuitNode[];
  wires: Wire[];
}

/** A packaged sub-circuit ("chip"). Its INPUT/OUTPUT nodes become pins. */
export interface ICDef {
  id: string;
  name: string;
  color: string;
  circuit: Circuit;
  /** INPUT node ids inside `circuit`, in pin order (top to bottom). */
  inputIds: string[];
  /** OUTPUT node ids inside `circuit`, in pin order (top to bottom). */
  outputIds: string[];
  inputNames: string[];
  outputNames: string[];
}

/** The full save/example format. */
export interface Project {
  version: 1;
  name?: string;
  circuit: Circuit;
  ics: ICDef[];
}

export const emptyProject = (): Project => ({
  version: 1,
  circuit: { nodes: [], wires: [] },
  ics: [],
});
