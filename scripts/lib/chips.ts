// Reusable chips, each built from gates or from smaller chips.
import { CircuitBuilder, makeIC } from './builder';
import type { ICDef } from '../../src/sim/types';

const C = {
  memory: '#5fb3c9',
  arith: '#e0a84f',
  route: '#9c8ce0',
  control: '#e07a8c',
};

// ---------- Adders ----------
export const HALF_ADDER = (() => {
  const b = new CircuitBuilder();
  const a = b.input('A', 0, 0);
  const bb = b.input('B', 0, 4);
  const x = b.gate('XOR', 6, 0);
  const n = b.gate('AND', 6, 4);
  const s = b.output('S', 12, 0);
  const c = b.output('C', 12, 4);
  b.w(a, [x, 0]); b.w(bb, [x, 1]);
  b.w(a, [n, 0]); b.w(bb, [n, 1]);
  b.w(x, s); b.w(n, c);
  return makeIC('lib-half-adder', 'Half Adder', C.arith, b);
})();

export const FULL_ADDER = (() => {
  const b = new CircuitBuilder();
  const a = b.input('A', 0, 0);
  const bb = b.input('B', 0, 3);
  const cin = b.input('Cin', 0, 7);
  const h1 = b.chip(HALF_ADDER, 5, 0);
  const h2 = b.chip(HALF_ADDER, 12, 3);
  const or = b.gate('OR', 19, 5);
  const s = b.output('S', 24, 2);
  const co = b.output('Cout', 24, 6);
  b.w(a, [h1, 0]); b.w(bb, [h1, 1]);
  b.w([h1, 0], [h2, 0]); b.w(cin, [h2, 1]);
  b.w([h2, 0], s);
  b.w([h1, 1], [or, 0]); b.w([h2, 1], [or, 1]);
  b.w(or, co);
  return makeIC('lib-full-adder', 'Full Adder', C.arith, b);
})();

export const ADDER4 = (() => {
  const b = new CircuitBuilder();
  const A = [0, 1, 2, 3].map((i) => b.input(`A${i}`, 0, i * 3));
  const B = [0, 1, 2, 3].map((i) => b.input(`B${i}`, 0, 13 + i * 3));
  const cin = b.input('Cin', 0, 26);
  const fa = [0, 1, 2, 3].map((i) => b.chip(FULL_ADDER, 8 + i * 7, 2 + i * 6));
  const S = [0, 1, 2, 3].map((i) => b.output(`S${i}`, 40, i * 3));
  const cout = b.output('Cout', 40, 26);
  fa.forEach((f, i) => {
    b.w(A[i], [f, 0]);
    b.w(B[i], [f, 1]);
    b.w(i === 0 ? cin : [fa[i - 1], 1], [f, 2]);
    b.w([f, 0], S[i]);
  });
  b.w([fa[3], 1], cout);
  return makeIC('lib-adder4', '4-bit Adder', C.arith, b);
})();

// ---------- Routing ----------
export const MUX2 = (() => {
  const b = new CircuitBuilder();
  const a = b.input('A', 0, 0);
  const bb = b.input('B', 0, 4);
  const s = b.input('S', 0, 8);
  const ns = b.gate('NOT', 5, 8);
  const g0 = b.gate('AND', 10, 1);
  const g1 = b.gate('AND', 10, 5);
  const or = b.gate('OR', 15, 3);
  const y = b.output('Y', 20, 3);
  b.w(s, ns);
  b.w(a, [g0, 0]); b.w(ns, [g0, 1]);
  b.w(bb, [g1, 0]); b.w(s, [g1, 1]);
  b.w(g0, [or, 0]); b.w(g1, [or, 1]);
  b.w(or, y);
  return makeIC('lib-mux2', '2:1 Mux', C.route, b);
})();

export const MUX4 = (() => {
  const b = new CircuitBuilder();
  const I = [0, 1, 2, 3].map((i) => b.input(`I${i}`, 0, i * 3));
  const s0 = b.input('S0', 0, 14);
  const s1 = b.input('S1', 0, 18);
  const n0 = b.gate('NOT', 5, 14);
  const n1 = b.gate('NOT', 5, 18);
  const g = [0, 1, 2, 3].map((i) => b.gate('AND', 12, i * 4, 3));
  const or = b.gate('OR', 19, 5, 4);
  const y = b.output('Y', 25, 6);
  b.w(s0, n0); b.w(s1, n1);
  const sel: [string, string][] = [[n0, n1], [s0, n1], [n0, s1], [s0, s1]];
  g.forEach((gate, i) => {
    b.w(I[i], [gate, 0]);
    b.w(sel[i][0], [gate, 1]);
    b.w(sel[i][1], [gate, 2]);
    b.w(gate, [or, i]);
  });
  b.w(or, y);
  return makeIC('lib-mux4', '4:1 Mux', C.route, b);
})();

export const DECODER2 = (() => {
  const b = new CircuitBuilder();
  const a0 = b.input('A0', 0, 0);
  const a1 = b.input('A1', 0, 6);
  const n0 = b.gate('NOT', 5, 2);
  const n1 = b.gate('NOT', 5, 8);
  const Y = [0, 1, 2, 3].map((i) => b.gate('AND', 12, i * 3));
  const outs = [0, 1, 2, 3].map((i) => b.output(`Y${i}`, 18, i * 3));
  b.w(a0, n0); b.w(a1, n1);
  const sel: [string, string][] = [[n0, n1], [a0, n1], [n0, a1], [a0, a1]];
  Y.forEach((g, i) => {
    b.w(sel[i][0], [g, 0]);
    b.w(sel[i][1], [g, 1]);
    b.w(g, outs[i]);
  });
  return makeIC('lib-decoder2', '2→4 Decoder', C.route, b);
})();

// ---------- Memory ----------
export const D_LATCH = (() => {
  const b = new CircuitBuilder();
  const d = b.input('D', 0, 0);
  const e = b.input('E', 0, 6);
  const nd = b.gate('NOT', 5, 4);
  const s = b.gate('NAND', 10, 0);
  const r = b.gate('NAND', 10, 5);
  const q = b.gate('NAND', 16, 0);
  const qb = b.gate('NAND', 16, 5);
  const Q = b.output('Q', 22, 0);
  const Qb = b.output('Q̄', 22, 5);
  b.w(d, nd);
  b.w(d, [s, 0]); b.w(e, [s, 1]);
  b.w(nd, [r, 0]); b.w(e, [r, 1]);
  b.w(s, [q, 0]); b.w(qb, [q, 1]);
  b.w(r, [qb, 0]); b.w(q, [qb, 1]);
  b.w(q, Q); b.w(qb, Qb);
  return makeIC('lib-d-latch', 'D Latch', C.memory, b);
})();

export const D_FLIP_FLOP = (() => {
  const b = new CircuitBuilder();
  const d = b.input('D', 0, 0);
  const clk = b.input('CLK', 0, 5);
  const nclk = b.gate('NOT', 5, 3);
  const master = b.chip(D_LATCH, 10, 0, 'master');
  const slave = b.chip(D_LATCH, 18, 2, 'slave');
  const Q = b.output('Q', 26, 2);
  const Qb = b.output('Q̄', 26, 5);
  b.w(clk, nclk);
  b.w(d, [master, 0]); b.w(nclk, [master, 1]);
  b.w([master, 0], [slave, 0]); b.w(clk, [slave, 1]);
  b.w([slave, 0], Q); b.w([slave, 1], Qb);
  return makeIC('lib-dff', 'D Flip-Flop', C.memory, b);
})();

/** One bit of storage that only changes on a clock edge while LD is 1. */
export const REG_BIT = (() => {
  const b = new CircuitBuilder();
  const d = b.input('D', 0, 2);
  const ld = b.input('LD', 0, 6);
  const clk = b.input('CLK', 0, 10);
  const mux = b.chip(MUX2, 6, 1, 'keep or load');
  const ff = b.chip(D_FLIP_FLOP, 14, 4);
  const q = b.output('Q', 22, 4);
  b.w([ff, 0], [mux, 0]); // A: keep the current value
  b.w(d, [mux, 1]); // B: load new value
  b.w(ld, [mux, 2]);
  b.w(mux, [ff, 0]);
  b.w(clk, [ff, 1]);
  b.w([ff, 0], q);
  return makeIC('lib-reg-bit', 'Register Bit', C.memory, b);
})();

export const REG4 = (() => {
  const b = new CircuitBuilder();
  const D = [0, 1, 2, 3].map((i) => b.input(`D${i}`, 0, i * 4));
  const ld = b.input('LD', 0, 17);
  const clk = b.input('CLK', 0, 21);
  const bits = [0, 1, 2, 3].map((i) => b.chip(REG_BIT, 9, i * 5));
  const Q = [0, 1, 2, 3].map((i) => b.output(`Q${i}`, 18, i * 5));
  bits.forEach((bit, i) => {
    b.w(D[i], [bit, 0]);
    b.w(ld, [bit, 1]);
    b.w(clk, [bit, 2]);
    b.w(bit, Q[i]);
  });
  return makeIC('lib-reg4', '4-bit Register', C.memory, b);
})();

// ---------- CPU building blocks ----------
export const PC2 = (() => {
  const b = new CircuitBuilder();
  const j = b.input('JMP', 0, 0);
  const t0 = b.input('T0', 0, 3);
  const t1 = b.input('T1', 0, 6);
  const rst = b.input('RST', 0, 12);
  const clk = b.input('CLK', 0, 16);
  const nrst = b.gate('NOT', 5, 12);
  const inc0 = b.gate('NOT', 5, 20);
  const inc1 = b.gate('XOR', 5, 23);
  const m0 = b.chip(MUX2, 11, 0, 'next PC0');
  const m1 = b.chip(MUX2, 11, 5, 'next PC1');
  const a0 = b.gate('AND', 18, 1);
  const a1 = b.gate('AND', 18, 6);
  const f0 = b.chip(D_FLIP_FLOP, 24, 1);
  const f1 = b.chip(D_FLIP_FLOP, 24, 6);
  const p0 = b.output('P0', 31, 1);
  const p1 = b.output('P1', 31, 6);
  b.w(rst, nrst);
  b.w([f0, 0], inc0);
  b.w([f1, 0], [inc1, 0]); b.w([f0, 0], [inc1, 1]);
  b.w(inc0, [m0, 0]); b.w(t0, [m0, 1]); b.w(j, [m0, 2]);
  b.w(inc1, [m1, 0]); b.w(t1, [m1, 1]); b.w(j, [m1, 2]);
  b.w(m0, [a0, 0]); b.w(nrst, [a0, 1]);
  b.w(m1, [a1, 0]); b.w(nrst, [a1, 1]);
  b.w(a0, [f0, 0]); b.w(clk, [f0, 1]);
  b.w(a1, [f1, 0]); b.w(clk, [f1, 1]);
  b.w([f0, 0], p0); b.w([f1, 0], p1);
  return makeIC('cpu-pc2', 'Program Counter', C.control, b);
})();

export const DECODE = (() => {
  const b = new CircuitBuilder();
  const op1 = b.input('OP1', 0, 0);
  const op0 = b.input('OP0', 0, 6);
  const n1 = b.gate('NOT', 5, 2);
  const n0 = b.gate('NOT', 5, 8);
  const pairs: [string, string][] = [[n1, n0], [n1, op0], [op1, n0], [op1, op0]];
  const names = ['LDI', 'ADD', 'OUT', 'JMP'];
  b.w(op1, n1); b.w(op0, n0);
  pairs.forEach(([x, y], i) => {
    const g = b.gate('AND', 12, i * 3);
    const o = b.output(names[i], 18, i * 3);
    b.w(x, [g, 0]); b.w(y, [g, 1]); b.w(g, o);
  });
  return makeIC('cpu-decode', 'Decoder', C.control, b);
})();

/** Accumulator with its ALU: LDI loads D, ADD adds D, RST clears. */
export const ACCU = (() => {
  const b = new CircuitBuilder();
  const D = [0, 1, 2, 3].map((i) => b.input(`D${i}`, 0, 10 + i * 3));
  const ldi = b.input('LDI', 0, 24);
  const add = b.input('ADD', 0, 27);
  const rst = b.input('RST', 0, 30);
  const clk = b.input('CLK', 0, 33);
  const adder = b.chip(ADDER4, 7, 0, 'ALU');
  const nrst = b.gate('NOT', 7, 30);
  const ld = b.gate('OR', 7, 24, 3);
  const mux = [0, 1, 2, 3].map((i) => b.chip(MUX2, 16, i * 4, `sum or D${i}`));
  const and = [0, 1, 2, 3].map((i) => b.gate('AND', 23, i * 4));
  const reg = b.chip(REG4, 29, 2, 'A');
  const A = [0, 1, 2, 3].map((i) => b.output(`A${i}`, 38, i * 4));
  b.w(rst, nrst);
  b.w(ldi, [ld, 0]); b.w(add, [ld, 1]); b.w(rst, [ld, 2]);
  for (let i = 0; i < 4; i++) {
    b.w([reg, i], [adder, i]); // A operand = current accumulator
    b.w(D[i], [adder, 4 + i]); // B operand = instruction data
    b.w([adder, i], [mux[i], 0]);
    b.w(D[i], [mux[i], 1]);
    b.w(ldi, [mux[i], 2]);
    b.w(mux[i], [and[i], 0]);
    b.w(nrst, [and[i], 1]);
    b.w(and[i], [reg, i]);
    b.w([reg, i], A[i]);
  }
  b.w(ld, [reg, 4]);
  b.w(clk, [reg, 5]);
  return makeIC('cpu-accu', 'Accumulator + ALU', C.arith, b);
})();

export const OUT_REG = (() => {
  const b = new CircuitBuilder();
  const A = [0, 1, 2, 3].map((i) => b.input(`A${i}`, 0, i * 3));
  const en = b.input('EN', 0, 13);
  const rst = b.input('RST', 0, 16);
  const clk = b.input('CLK', 0, 19);
  const nrst = b.gate('NOT', 5, 16);
  const ld = b.gate('OR', 5, 12);
  const and = [0, 1, 2, 3].map((i) => b.gate('AND', 11, i * 3));
  const reg = b.chip(REG4, 17, 2, 'OUT');
  const Q = [0, 1, 2, 3].map((i) => b.output(`Q${i}`, 25, i * 3));
  b.w(rst, nrst);
  b.w(en, [ld, 0]); b.w(rst, [ld, 1]);
  for (let i = 0; i < 4; i++) {
    b.w(A[i], [and[i], 0]);
    b.w(nrst, [and[i], 1]);
    b.w(and[i], [reg, i]);
    b.w([reg, i], Q[i]);
  }
  b.w(ld, [reg, 4]);
  b.w(clk, [reg, 5]);
  return makeIC('cpu-out', 'Output Register', C.control, b);
})();

export const ALL_CHIPS: ICDef[] = [
  HALF_ADDER, FULL_ADDER, ADDER4, MUX2, MUX4, DECODER2,
  D_LATCH, D_FLIP_FLOP, REG_BIT, REG4, PC2, DECODE, ACCU, OUT_REG,
];
