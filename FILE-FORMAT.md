# Logic Lab file format

**Export** saves the board and every chip in your palette to one `.json` file.
**Import** opens such a file. It replaces the current board and chip library, and Undo brings back what you had before.

The same format is used for autosave in the browser and for the level examples in `src/levels/examples/`.

## When to use it

- **Back up your work.** Autosave lives in one browser on one device. Clearing browser data deletes it, and an export file is the only copy that survives.
- **Move between devices.** Export on your PC, open the file on your phone or another computer.
- **Share circuits and chips.** Send someone a file and they get your board plus every chip it uses.
- **Keep versions.** Export before a big change, for example `cpu-before-jumps.json`.
- **Generate circuits with code.** The format is plain JSON, so scripts can write it (see `scripts/buildExamples.ts`).

## Top level

```json
{
  "version": 1,
  "name": "My circuit",
  "circuit": { "nodes": [], "wires": [] },
  "ics": []
}
```

| Field | Required | Meaning |
|---|---|---|
| `version` | yes | Always `1` for this format. |
| `name` | no | Used for the exported file name. |
| `circuit` | yes | What is on the board: `nodes` (parts) and `wires`. |
| `ics` | no | Chip definitions. Every chip used on the board or inside another chip must be in this list. |

## Parts (`circuit.nodes`)

```json
{ "id": "a", "kind": "INPUT", "x": 0, "y": 0, "label": "A", "value": 1 }
```

| Field | Used by | Meaning |
|---|---|---|
| `id` | all | Unique within its circuit. Any string. |
| `kind` | all | `INPUT` (switch), `OUTPUT` (LED), `CLOCK`, `AND`, `OR`, `NOT`, `NAND`, `NOR`, `XOR`, `IC` (chip), `NOTE` (text). |
| `x`, `y` | all | Top-left corner in grid squares (1 square = 20 px at 100% zoom). |
| `label` | optional | Text shown above the part. On switches and LEDs inside a chip, it becomes the pin name. |
| `value` | `INPUT` | Switch position, `0` or `1`. |
| `period` | `CLOCK` | One full on/off cycle in milliseconds (minimum 20). Default 1000. |
| `inputs` | `AND` `OR` `NAND` `NOR` `XOR` | Number of input pins, 2 to 8. Default 2. `NOT` always has 1. |
| `icId` | `IC` | The `id` of a chip in `ics`. |
| `text` | `NOTE` | Note text. Use `\n` for line breaks; with several lines, the first is shown bold. |

## Wires (`circuit.wires`)

```json
{ "id": "w1", "from": { "node": "a", "pin": 0 }, "to": { "node": "g", "pin": 1 } }
```

- `from` is always an **output** pin and `to` is always an **input** pin.
- Pins are numbered from 0, top to bottom.
- Pins per part:
  - Switches and clocks have one output (pin 0).
  - LEDs have one input (pin 0).
  - A gate's inputs are 0, 1, 2… and its output is 0.
  - A chip's pins follow its `inputIds` and `outputIds` order.
- An input pin can have only one wire. An output pin can feed any number of wires.
- Wires may form loops. That is how latches and flip-flops work.

## Chips (`ics`)

A chip is a whole circuit of its own. Its switches become input pins and its LEDs become output pins.

```json
{
  "id": "my-inverter",
  "name": "Inverter",
  "color": "#5fb3c9",
  "circuit": { "nodes": [], "wires": [] },
  "inputIds": ["in"],
  "outputIds": ["out"],
  "inputNames": ["A"],
  "outputNames": ["Y"]
}
```

| Field | Meaning |
|---|---|
| `id` | Unique chip id. Parts refer to it with `icId`. |
| `name` | Name shown on the chip and in the palette. |
| `color` | Colour of the chip’s side stripe, as a hex colour. |
| `circuit` | The parts and wires inside the chip, in the same format as the board. |
| `inputIds` | Ids of `INPUT` parts inside `circuit`, in pin order (pin 0 first). |
| `outputIds` | Ids of `OUTPUT` parts inside `circuit`, in pin order. |
| `inputNames`, `outputNames` | Pin labels drawn on the chip. If missing, the parts’ labels are used. |

Chips may contain other chips, as long as those are also listed in `ics`. A chip can’t contain itself; if one does, its outputs stay at 0 and the app shows a warning.

## A complete example

Save this as `inverter.json` and import it. It shows a switch driving a NOT gate, plus a packaged Inverter chip doing the same job.

```json
{
  "version": 1,
  "name": "Inverter demo",
  "circuit": {
    "nodes": [
      { "id": "note", "kind": "NOTE", "x": 0, "y": -3, "text": "Both LEDs show NOT A" },
      { "id": "a", "kind": "INPUT", "x": 0, "y": 0, "label": "A", "value": 0 },
      { "id": "g", "kind": "NOT", "x": 5, "y": 0 },
      { "id": "led1", "kind": "OUTPUT", "x": 10, "y": 0, "label": "gate" },
      { "id": "chip", "kind": "IC", "x": 5, "y": 4, "icId": "my-inverter" },
      { "id": "led2", "kind": "OUTPUT", "x": 12, "y": 4, "label": "chip" }
    ],
    "wires": [
      { "id": "w1", "from": { "node": "a", "pin": 0 }, "to": { "node": "g", "pin": 0 } },
      { "id": "w2", "from": { "node": "g", "pin": 0 }, "to": { "node": "led1", "pin": 0 } },
      { "id": "w3", "from": { "node": "a", "pin": 0 }, "to": { "node": "chip", "pin": 0 } },
      { "id": "w4", "from": { "node": "chip", "pin": 0 }, "to": { "node": "led2", "pin": 0 } }
    ]
  },
  "ics": [
    {
      "id": "my-inverter",
      "name": "Inverter",
      "color": "#5fb3c9",
      "circuit": {
        "nodes": [
          { "id": "in", "kind": "INPUT", "x": 0, "y": 0, "label": "A" },
          { "id": "not", "kind": "NOT", "x": 4, "y": 0 },
          { "id": "out", "kind": "OUTPUT", "x": 8, "y": 0, "label": "Y" }
        ],
        "wires": [
          { "id": "w1", "from": { "node": "in", "pin": 0 }, "to": { "node": "not", "pin": 0 } },
          { "id": "w2", "from": { "node": "not", "pin": 0 }, "to": { "node": "out", "pin": 0 } }
        ]
      },
      "inputIds": ["in"],
      "outputIds": ["out"],
      "inputNames": ["A"],
      "outputNames": ["Y"]
    }
  ]
}
```

## What is not saved

- Flip-flop and register contents. Memory starts fresh after an import, like real hardware powering on, so press RESET on the CPU example.
- Clock phase, simulation speed, zoom, selection and undo history.
- Theme and hint progress. These are kept separately in the browser.

## Errors and damaged files

- **Not JSON, or no `circuit.nodes` and `circuit.wires`:** the import is refused with a message and the board is left unchanged.
- **Some parts or wires are malformed** (unknown `kind`, missing position, wire to a part that doesn’t exist, two wires into one input): those items are skipped, the rest is imported, and the app tells you how many were skipped.
- **A chip part refers to an `icId` that isn’t in `ics`:** the part shows as “Missing chip” and the app shows a warning.
