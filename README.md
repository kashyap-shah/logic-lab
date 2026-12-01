# Logic Lab

An interactive digital logic simulator that runs entirely in your browser. No backend, no API keys.

## Run it

```bash
npm install
npm run dev
```

Then open the URL Vite prints (usually http://localhost:5173).

Other scripts:

- `npm run build` type-checks and builds a static site into `dist/`.
- `npm run examples` regenerates the level example circuits in `src/levels/examples/` and verifies each one against the simulation engine. It fails if any example stops working.

## Help inside the app

Press **Help** (top right) or the `?` key for a guide to every button, the board, chips, levels and keyboard shortcuts. With a mouse, hovering over any toolbar button also shows a short explanation, and so does focusing it with the keyboard.

## Using the board

- Drag parts from the left palette onto the board, or click a part to add it in the middle of the view.
- Drag from any pin to a pin of the opposite kind to connect a wire. An input pin accepts one wire; a new wire replaces the old one.
- Click a switch to flip it. Drag empty space to pan, scroll to zoom, Shift+drag to select an area.
- The controls at the bottom right of the board: **Select area** selects everything in a box you drag (it switches off after one use; Esc cancels). Click the **zoom percentage** to type any zoom from 20% to 300% or pick a preset. **Fit** shows the whole circuit.
- Delete or Backspace removes the selection. Ctrl+Z / Ctrl+Shift+Z undo and redo. Ctrl+C / Ctrl+V copy and paste, Ctrl+D duplicates, Ctrl+A selects everything, Space pauses.
- Select a part to edit it in the inspector (labels, clock period, number of gate inputs). Select a chip and press Unpack to see inside it.

## Phones and tablets

- On narrow screens the Parts and Levels panels open from the bar at the bottom.
- Tap a part in Parts to add it to the middle of the view.
- Drag with one finger to pan and pinch to zoom.
- Drag from pin to pin to wire, and tap a switch to flip it.
- To select an area without a Shift key, tap **Select area** in the zoom controls, then drag.
- The inspector has **Duplicate** and **Delete** buttons, so you don't need keyboard shortcuts.

To open it on your phone, run `npm run dev -- --host` on your computer and visit the Network address it prints. Your phone must be on the same Wi-Fi.

## Light and dark theme

The sun/moon button at the top right switches themes. The first visit follows your system setting, and your choice is remembered in this browser.

## Making chips

Build a circuit that uses switches as inputs and LEDs as outputs, select it (or select nothing to use the whole board), then press **Package as chip**. Switches become input pins and LEDs become output pins, ordered top to bottom, named after their labels. Chips can contain other chips.

## Levels

The right-hand panel has five levels: basic gates, half adder, SR latch and D flip-flop, 4-bit RAM, and a simple 4-bit computer. Each has hints you reveal one at a time and a Load example button with a complete, working circuit.

The example computer runs this program from its ROM switches:

| # | Instruction | Bits (op1 op0 d3 d2 d1 d0) |
|---|---|---|
| 0 | LDI 0 (A = 0) | 00 0000 |
| 1 | ADD 1 (A = A + 1) | 01 0001 |
| 2 | OUT (OUT = A) | 10 0000 |
| 3 | JMP 1 (PC = 1) | 11 0001 |

Leave RESET on for one clock tick, then switch it off and watch OUT count up.

## How the simulation works

- `src/sim/compile.ts` flattens the circuit, including nested chips, into a list of primitive gates joined by numbered nets. Chip pins become aliases, so packaging adds no delay.
- `src/sim/simulator.ts` advances in ticks. One tick is one gate delay, and only gates whose inputs changed are re-evaluated. Each animation frame runs a capped number of ticks, so feedback loops and oscillators can never freeze the page.
- Latch and flip-flop state carries over when you edit the wiring.

Your work is saved automatically in this browser. Use Export and Import to back up, share, or move circuits between devices. The JSON format is documented in [FILE-FORMAT.md](FILE-FORMAT.md).
