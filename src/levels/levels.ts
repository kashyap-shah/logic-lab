import type { Project } from '../sim/types';
import level1 from './examples/level1.json';
import level2 from './examples/level2.json';
import level3 from './examples/level3.json';
import level4 from './examples/level4.json';
import level5 from './examples/level5.json';

export interface Level {
  id: string;
  title: string;
  goal: string;
  /** Things to check once it works. */
  checks: string[];
  /** Revealed one at a time, from gentle nudge to near-solution. */
  hints: string[];
  example: Project;
}

export const LEVELS: Level[] = [
  {
    id: 'gates',
    title: 'Basic gates',
    goal: 'Wire two switches into each kind of gate and find out what every gate does.',
    checks: [
      'You can predict each LED before you flip a switch.',
      'You know which gate is 1 only when the inputs differ.',
    ],
    hints: [
      'Drag two Switches and one LED onto the board. Wires always run from an output pin (right side of a part) to an input pin (left side).',
      'Put an AND gate between them: each switch goes to one AND input, the AND output goes to the LED.',
      'Click the switches through all four combinations: 00, 01, 10, 11. Note which ones light the LED. That list is the gate’s truth table.',
      'Swap the AND for OR, NAND, NOR and XOR in turn. NAND and NOR are just AND and OR with the answer flipped.',
      'Challenge: NAND alone can build every other gate. Try NOT first: what happens if both NAND inputs come from the same switch?',
    ],
    example: level1 as unknown as Project,
  },
  {
    id: 'half-adder',
    title: 'Half adder',
    goal: 'Add two 1-bit numbers A and B. Show the result on two LEDs: Sum and Carry.',
    checks: ['1 + 1 lights Carry but not Sum.', 'Your half adder is packaged as a chip and reused.'],
    hints: [
      'Write it out: 0+0 = 0, 0+1 = 1, 1+0 = 1, 1+1 = 10 in binary. Sum is the right-hand digit, Carry the left-hand one.',
      'Look only at the Carry column: it is 1 in exactly one row. Which gate from level 1 behaves like that?',
      'Now the Sum column: it is 1 when exactly one input is 1. One gate in the palette does exactly this.',
      'Carry comes from AND, Sum from XOR. Feed both gates from the same two switches.',
      'Make it reusable: Shift+drag a box around the switches, gates and LEDs, press Package as chip and call it Half Adder. Switch labels become pin names.',
      'Stretch goal: a full adder also takes a carry in. Chain two Half Adder chips (A+B, then that sum + Cin) and OR the two carries together.',
    ],
    example: level2 as unknown as Project,
  },
  {
    id: 'latches',
    title: 'SR latch and D flip-flop',
    goal: 'Build a circuit that remembers one bit, then one that only changes on a clock edge.',
    checks: [
      'Pulsing S turns Q on and it stays on after S goes back to 0.',
      'Your flip-flop’s Q only changes when the clock goes from 0 to 1.',
    ],
    hints: [
      'Memory needs a loop: a gate’s output has to feed back, directly or indirectly, into its own input. The simulator handles loops safely, so experiment freely.',
      'Place two NOR gates. Wire the output of each one into the second input of the other.',
      'Connect switch S to the free input of one NOR and switch R to the other. Put an LED (Q) on the NOR whose input is R.',
      'Pulse S on and off: Q stays on. Pulse R: Q goes off and stays off. Avoid S and R both on; that is the forbidden state.',
      'Gated D latch: drive S with D AND E, and R with (NOT D) AND E. While the enable E is 1, Q follows D; when E drops, Q freezes.',
      'Edge-triggered flip-flop: chain two D latches (master then slave). Feed the clock through a NOT to the master’s E and straight to the slave’s E. Q now changes only on the rising edge.',
    ],
    example: level3 as unknown as Project,
  },
  {
    id: 'ram',
    title: '4-bit RAM',
    goal: 'Store four 4-bit words. A 2-bit address chooses the word; WE (write enable) decides whether a clock tick writes it.',
    checks: [
      'Writing to address 2 does not change addresses 0, 1 or 3.',
      'Changing the address shows each stored word on the outputs without a clock tick.',
    ],
    hints: [
      'Start with one bit that can either keep its value or load a new one. A D flip-flop plus a 2:1 mux does it: the mux picks “Q” (keep) or “D” (load) based on a LOAD signal.',
      'Feed the mux output back into the flip-flop’s D. Package the result as a Register Bit chip with pins D, LD and CLK.',
      'Four Register Bits that share LD and CLK make one 4-bit word. Package that as a 4-bit Register.',
      'You need four words. A 2→4 decoder turns the 2-bit address into four select lines, and exactly one of them is 1 at a time.',
      'Each word should load only when it is selected and WE is on: LOAD = select AND WE.',
      'Reading: for each bit position, a 4:1 mux picks that bit from the word the address points to. The same address drives every mux’s select pins.',
    ],
    example: level4 as unknown as Project,
  },
  {
    id: 'cpu',
    title: 'Simple 4-bit computer',
    goal: 'Build a CPU that fetches a 4-instruction program from switches and runs it: load, add, output and jump.',
    checks: [
      'After RESET, the program counter steps 0, 1, 2, 3 and then follows the jump.',
      'The example program makes OUT count up by one every three clock ticks.',
    ],
    hints: [
      'Every clock tick a computer fetches an instruction, decodes it and executes it. Start with the Program Counter (PC): a 2-bit register that points at the current instruction.',
      'The PC’s next value is PC + 1. For two bits: next PC0 = NOT PC0, next PC1 = PC1 XOR PC0. Use D flip-flops clocked by the shared clock.',
      'Program memory: 4 rows of 6 switches, 2 opcode bits then 4 data bits. One 4:1 mux per column, with the PC on the select pins, fetches the current row.',
      'Decode the 2-bit opcode with a 2→4 decoder: exactly one of LDI (00), ADD (01), OUT (10), JMP (11) is on.',
      'The accumulator A is a 4-bit register. Its next value is the data bits (LDI) or A + data (ADD, from your 4-bit adder). A row of 2:1 muxes controlled by LDI chooses. Load it when LDI OR ADD.',
      'OUT is another 4-bit register that loads A when the OUT instruction runs. For JMP, put 2:1 muxes in front of the PC so it loads the data bits instead of PC + 1.',
      'RESET: AND every register’s next value with NOT RESET and force the registers to load while RESET is on. One clock tick then clears everything.',
    ],
    example: level5 as unknown as Project,
  },
];
