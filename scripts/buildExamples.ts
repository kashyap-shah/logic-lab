/**
 * Generates the example JSON circuits for every level, then verifies each one
 * with the real simulation engine before writing it to src/levels/examples.
 *
 *   npm run examples
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CircuitBuilder, project, withDeps } from './lib/builder';
import * as chips from './lib/chips';
import { compile } from '../src/sim/compile';
import { Simulator } from '../src/sim/simulator';
import type { Project, ICDef } from '../src/sim/types';

const ALL = new Map<string, ICDef>(chips.ALL_CHIPS.map((d) => [d.id, d]));
const deps = (...defs: ICDef[]) => withDeps(defs, ALL);

// ---------------------------------------------------------------- Level 1
function level1() {
  const b = new CircuitBuilder();
  b.note('Flip A and B. Each LED shows one gate’s answer.', 0, -3);
  const A = b.input('A', 0, 6);
  const B = b.input('B', 0, 14);
  const rows: [Parameters<CircuitBuilder['gate']>[0], string][] = [
    ['AND', 'A AND B'], ['OR', 'A OR B'], ['NAND', 'A NAND B'],
    ['NOR', 'A NOR B'], ['XOR', 'A XOR B'], ['NOT', 'NOT A'],
  ];
  const leds: Record<string, string> = {};
  rows.forEach(([kind, label], i) => {
    const g = b.gate(kind, 10, i * 4);
    const led = b.output(label, 17, i * 4);
    b.w(A, [g, 0]);
    if (kind !== 'NOT') b.w(B, [g, 1]);
    b.w(g, led);
    leds[kind] = led;
  });
  const p = project('Level 1: Basic gates', b, []);
  verify(p, (sim) => {
    for (const [a, bb] of [[0, 0], [0, 1], [1, 0], [1, 1]]) {
      sim.setInput(A, a); sim.setInput(B, bb); sim.settle();
      expect(sim.inValue(leds.AND), a & bb, 'AND');
      expect(sim.inValue(leds.OR), a | bb, 'OR');
      expect(sim.inValue(leds.NAND), 1 - (a & bb), 'NAND');
      expect(sim.inValue(leds.NOR), 1 - (a | bb), 'NOR');
      expect(sim.inValue(leds.XOR), a ^ bb, 'XOR');
      expect(sim.inValue(leds.NOT), 1 - a, 'NOT');
    }
  });
  return p;
}

// ---------------------------------------------------------------- Level 2
function level2() {
  const b = new CircuitBuilder();
  b.note('Half adder built from gates', 0, -2);
  const A = b.input('A', 0, 0);
  const B = b.input('B', 0, 5);
  const x = b.gate('XOR', 7, 0);
  const a = b.gate('AND', 7, 5);
  const S = b.output('Sum', 13, 0);
  const Cy = b.output('Carry', 13, 5);
  b.w(A, [x, 0]); b.w(B, [x, 1]); b.w(A, [a, 0]); b.w(B, [a, 1]);
  b.w(x, S); b.w(a, Cy);

  b.note('Full adder built from two Half Adder chips and an OR gate', 0, 11);
  const fA = b.input('A', 0, 14);
  const fB = b.input('B', 0, 18);
  const fC = b.input('Cin', 0, 22);
  const h1 = b.chip(chips.HALF_ADDER, 6, 15);
  const h2 = b.chip(chips.HALF_ADDER, 13, 18);
  const or = b.gate('OR', 20, 20);
  const fS = b.output('Sum', 26, 16);
  const fCo = b.output('Cout', 26, 21);
  b.w(fA, [h1, 0]); b.w(fB, [h1, 1]);
  b.w([h1, 0], [h2, 0]); b.w(fC, [h2, 1]);
  b.w([h2, 0], fS);
  b.w([h1, 1], [or, 0]); b.w([h2, 1], [or, 1]);
  b.w(or, fCo);

  const p = project('Level 2: Half adder', b, deps(chips.FULL_ADDER));
  verify(p, (sim) => {
    for (let v = 0; v < 8; v++) {
      const [a1, b1, c1] = [v & 1, (v >> 1) & 1, (v >> 2) & 1];
      sim.setInput(A, a1); sim.setInput(B, b1);
      sim.setInput(fA, a1); sim.setInput(fB, b1); sim.setInput(fC, c1);
      sim.settle();
      expect(sim.inValue(S), a1 ^ b1, 'HA sum');
      expect(sim.inValue(Cy), a1 & b1, 'HA carry');
      const t = a1 + b1 + c1;
      expect(sim.inValue(fS), t & 1, 'FA sum');
      expect(sim.inValue(fCo), t >> 1, 'FA carry');
    }
  });
  return p;
}

// ---------------------------------------------------------------- Level 3
function level3() {
  const b = new CircuitBuilder();
  b.note('SR latch: two NOR gates feeding each other', 0, -2);
  const R = b.input('R (reset)', 0, 0);
  const S = b.input('S (set)', 0, 6);
  const nq = b.gate('NOR', 7, 0);
  const nqb = b.gate('NOR', 7, 6);
  const Q = b.output('Q', 14, 0);
  const Qb = b.output('Q̄', 14, 6);
  b.w(R, [nq, 0]); b.w(nqb, [nq, 1]);
  b.w(S, [nqb, 0]); b.w(nq, [nqb, 1]);
  b.w(nq, Q); b.w(nqb, Qb);

  b.note('D flip-flop: Q copies D only when the clock rises', 0, 12);
  const D = b.input('D', 0, 15);
  const clk = b.clock('CLK', 0, 20, 2000);
  const ff = b.chip(chips.D_FLIP_FLOP, 8, 16);
  const fQ = b.output('Q', 16, 15);
  const fQb = b.output('Q̄', 16, 19);
  const cl = b.output('clock', 8, 22);
  b.w(D, [ff, 0]); b.w(clk, [ff, 1]); b.w(clk, cl);
  b.w([ff, 0], fQ); b.w([ff, 1], fQb);

  const p = project('Level 3: Latches and flip-flops', b, deps(chips.D_FLIP_FLOP));
  verify(p, (sim) => {
    sim.settle();
    sim.setInput(S, 1); sim.settle(); sim.setInput(S, 0); sim.settle();
    expect(sim.inValue(Q), 1, 'SR set+hold');
    expect(sim.inValue(Qb), 0, 'SR Q̄');
    sim.setInput(R, 1); sim.settle(); sim.setInput(R, 0); sim.settle();
    expect(sim.inValue(Q), 0, 'SR reset+hold');
    const clkNet = sim.nl.clocks[0].net;
    sim.drive(clkNet, 0); sim.settle();
    sim.setInput(D, 1); sim.settle();
    sim.drive(clkNet, 1); sim.settle();
    expect(sim.inValue(fQ), 1, 'DFF captures 1');
    sim.setInput(D, 0); sim.settle();
    expect(sim.inValue(fQ), 1, 'DFF holds while clock high');
    sim.drive(clkNet, 0); sim.settle();
    expect(sim.inValue(fQ), 1, 'DFF holds on falling edge');
    sim.drive(clkNet, 1); sim.settle();
    expect(sim.inValue(fQ), 0, 'DFF captures 0');
  });
  return p;
}

// ---------------------------------------------------------------- Level 4
function level4() {
  const b = new CircuitBuilder();
  b.note('4 words × 4 bits. Pick an address, set data, turn WE on for one clock tick to write.', 0, -4);
  const A1 = b.input('A1', 0, 1);
  const A0 = b.input('A0', 0, 4);
  const D = [3, 2, 1, 0].map((bit, i) => b.input(`D${bit}`, 0, 10 + i * 3)).reverse(); // D[0]..D[3]
  const WE = b.input('WE', 0, 24);
  const clk = b.clock('CLK', 0, 28, 600);
  const dec = b.chip(chips.DECODER2, 7, 1, 'address');
  const and = [0, 1, 2, 3].map((i) => b.gate('AND', 15, 1 + i * 8));
  const reg = [0, 1, 2, 3].map((i) => b.chip(chips.REG4, 21, i * 8, `word ${i}`));
  const mux = [0, 1, 2, 3].map((bit) => b.chip(chips.MUX4, 46, bit * 8, `bit ${bit}`));
  const Q = [0, 1, 2, 3].map((bit) => b.output(`Q${bit}`, 54, bit * 8 + 2));
  b.w(A0, [dec, 0]); b.w(A1, [dec, 1]);
  for (let w = 0; w < 4; w++) {
    b.w([dec, w], [and[w], 0]);
    b.w(WE, [and[w], 1]);
    for (let bit = 0; bit < 4; bit++) b.w(D[bit], [reg[w], bit]);
    b.w(and[w], [reg[w], 4]);
    b.w(clk, [reg[w], 5]);
    // A row of LEDs shows each word's contents (most significant bit on the left).
    for (let bit = 0; bit < 4; bit++) {
      const led = b.output(`${w}.${bit}`, 28 + (3 - bit) * 3, w * 8 + 1);
      b.w([reg[w], bit], led);
      b.w([reg[w], bit], [mux[bit], w]);
    }
  }
  for (let bit = 0; bit < 4; bit++) {
    b.w(A0, [mux[bit], 4]);
    b.w(A1, [mux[bit], 5]);
    b.w(mux[bit], Q[bit]);
  }
  const p = project('Level 4: 4-bit RAM', b, deps(chips.DECODER2, chips.REG4, chips.MUX4));
  verify(p, (sim) => {
    const clkNet = sim.nl.clocks[0].net;
    const pulse = () => { sim.drive(clkNet, 0); sim.settle(); sim.drive(clkNet, 1); sim.settle(); };
    const setAddr = (a: number) => { sim.setInput(A0, a & 1); sim.setInput(A1, a >> 1); };
    const setData = (v: number) => D.forEach((id, bit) => sim.setInput(id, (v >> bit) & 1));
    const read = () => Q.reduce((acc, id, bit) => acc | (sim.inValue(id) << bit), 0);
    const values = [0b1010, 0b0101, 0b1111, 0b0011];
    sim.settle();
    values.forEach((v, a) => { setAddr(a); setData(v); sim.setInput(WE, 1); pulse(); sim.setInput(WE, 0); sim.settle(); });
    setData(0); pulse(); // writes must not happen with WE off
    values.forEach((v, a) => { setAddr(a); sim.settle(); expect(read(), v, `RAM read @${a}`); });
  });
  return p;
}

// ---------------------------------------------------------------- Level 5
const PROGRAM = [
  [0, 0, 0, 0, 0, 0], // 0: LDI 0     A = 0
  [0, 1, 0, 0, 0, 1], // 1: ADD 1     A = A + 1
  [1, 0, 0, 0, 0, 0], // 2: OUT       OUT = A
  [1, 1, 0, 0, 0, 1], // 3: JMP 1     PC = 1
];

function level5() {
  const b = new CircuitBuilder();
  b.note('Program ROM: one instruction per row.\nopcode (op1 op0), then data (d3 d2 d1 d0)', 0, -6);
  const colX = (j: number) => 4 + j * 3 + (j >= 2 ? 1 : 0);
  ['op1', 'op0', 'd3', 'd2', 'd1', 'd0'].forEach((t, j) => b.note(t, colX(j), -2));
  const rom: string[][] = PROGRAM.map((row, k) => {
    b.note(`#${k}`, 0, k * 3 + 0.5);
    return row.map((bit, j) => b.input('', colX(j), k * 3, bit as 0 | 1));
  });
  const mux = [0, 1, 2, 3, 4, 5].map((j) => b.chip(chips.MUX4, 26, j * 7 - 3, ['op1', 'op0', 'd3', 'd2', 'd1', 'd0'][j]));
  const dec = b.chip(chips.DECODE, 38, -3);
  const pc = b.chip(chips.PC2, 11, 16);
  const accu = b.chip(chips.ACCU, 42, 13);
  const out = b.chip(chips.OUT_REG, 58, 12);
  const clk = b.clock('CLK', 0, 21, 800);
  const rst = b.input('RESET', 0, 26, 1);

  // Fetch: PC selects one row of the ROM.
  for (let j = 0; j < 6; j++) {
    for (let k = 0; k < 4; k++) b.w(rom[k][j], [mux[j], k]);
    b.w([pc, 0], [mux[j], 4]);
    b.w([pc, 1], [mux[j], 5]);
  }
  const op1 = mux[0], op0 = mux[1];
  const d = [mux[5], mux[4], mux[3], mux[2]]; // d[0]..d[3]
  b.w(op1, [dec, 0]); b.w(op0, [dec, 1]);
  // Decoder outputs: 0 LDI, 1 ADD, 2 OUT, 3 JMP
  ['LDI', 'ADD', 'OUT', 'JMP'].forEach((name, i) => b.w([dec, i], b.output(name, 46, -4 + i * 3)));

  // Program counter
  b.w([dec, 3], [pc, 0]); b.w(d[0], [pc, 1]); b.w(d[1], [pc, 2]); b.w(rst, [pc, 3]); b.w(clk, [pc, 4]);
  const pcLeds = [b.output('PC0', 22, 26), b.output('PC1', 19, 26)];
  b.w([pc, 0], pcLeds[0]); b.w([pc, 1], pcLeds[1]);

  // Accumulator
  for (let i = 0; i < 4; i++) b.w(d[i], [accu, i]);
  b.w([dec, 0], [accu, 4]); b.w([dec, 1], [accu, 5]); b.w(rst, [accu, 6]); b.w(clk, [accu, 7]);
  const accLeds = [0, 1, 2, 3].map((i) => b.output(`A${i}`, 49 + (3 - i) * 3, 25));
  accLeds.forEach((led, i) => b.w([accu, i], led));

  // Output register
  for (let i = 0; i < 4; i++) b.w([accu, i], [out, i]);
  b.w([dec, 2], [out, 4]); b.w(rst, [out, 5]); b.w(clk, [out, 6]);
  const outLeds = [0, 1, 2, 3].map((i) => b.output(`OUT${i}`, 66 + (3 - i) * 3, 12));
  outLeds.forEach((led, i) => b.w([out, i], led));

  b.note('1. Leave RESET on until the clock ticks once, then switch it off.\n2. Watch OUT count up. Edit the ROM switches to change the program.', 0, 31);
  b.note('Opcodes\n00 LDI d: A = d\n01 ADD d: A = A + d\n10 OUT: OUT = A\n11 JMP d: PC = d', 42, 30);

  const p = project('Level 5: Simple 4-bit computer', b, deps(chips.MUX4, chips.DECODE, chips.PC2, chips.ACCU, chips.OUT_REG));
  verify(p, (sim) => {
    const clkNet = sim.nl.clocks[0].net;
    const tick = () => { sim.drive(clkNet, 1); sim.settle(); sim.drive(clkNet, 0); sim.settle(); };
    const val = (ids: string[]) => ids.reduce((acc, id, bit) => acc | (sim.inValue(id) << bit), 0);
    sim.settle();
    tick(); // reset applied on this edge
    expect(val(pcLeds), 0, 'PC after reset');
    expect(val(accLeds), 0, 'A after reset');
    sim.setInput(rst, 0); sim.settle();
    const seen: number[] = [];
    for (let i = 0; i < 1 + 3 * 18; i++) {
      tick();
      if (i % 3 === 2) seen.push(val(outLeds));
    }
    const wanted = Array.from({ length: 18 }, (_, i) => (i + 1) & 15);
    expect(seen.join(','), wanted.join(','), 'CPU output sequence');
  });
  return p;
}

// ---------------------------------------------------------------- harness
let failures = 0;
function expect(got: unknown, want: unknown, what: string) {
  if (got !== want) {
    failures++;
    console.error(`  ✗ ${what}: got ${got}, expected ${want}`);
  }
}
function verify(p: Project, test: (sim: Simulator) => void) {
  const nl = compile(p);
  if (nl.warnings.length) console.warn(nl.warnings);
  const before = failures;
  test(new Simulator(nl));
  console.log(`${failures === before ? '✓' : '✗'} ${p.name}  (${nl.primCount} gates, ${nl.netCount} nets)`);
}

const outDir = join(dirname(fileURLToPath(import.meta.url)), '../src/levels/examples');
mkdirSync(outDir, { recursive: true });
const examples = { level1, level2, level3, level4, level5 };
for (const [name, make] of Object.entries(examples)) {
  writeFileSync(join(outDir, `${name}.json`), JSON.stringify(make()) + '\n');
}
if (failures) {
  console.error(`${failures} check(s) failed`);
  process.exit(1);
}
