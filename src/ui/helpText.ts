// One source of truth for explanations: the toolbar tooltips and the Help panel
// both read from here, so they always say the same thing.

export interface HelpItem {
  /** Name as it appears on the button. */
  label: string;
  /** What it does, in a sentence or two. */
  text: string;
  /** Extra detail shown only in the Help panel. */
  more?: string;
  shortcut?: string;
}

export const TOOLBAR_HELP = {
  run: {
    label: 'Run / Pause',
    text: 'Starts or stops the simulation. While paused, clocks stop and changes wait until you press Step.',
    more: 'Pause is useful for following a signal gate by gate, or for stepping a CPU one clock edge at a time with Flip clocks.',
    shortcut: 'Space',
  },
  step: {
    label: 'Step',
    text: 'Moves signals forward by one gate delay. Available while paused.',
    more: 'One step lets every gate whose inputs just changed work out its new output. A chain of 8 gates takes 8 steps.',
  },
  flipClocks: {
    label: 'Flip clocks',
    text: 'Switches every clock on the board once, by hand. Available while paused.',
    more: 'Two presses give one full clock tick: one rising edge, then one falling edge. Press Step or Run to let the change travel through the circuit.',
  },
  speed: {
    label: 'Speed',
    text: 'How fast signals travel through the gates.',
    more: 'Slow motion (6 gate delays per second) lets you watch signals move. Medium is 60 per second, Fast is 2,000. Instant finishes every change before the screen redraws. Use Instant or Fast for the RAM and CPU examples, because at slow speeds their clock ticks again before the logic has finished.',
  },
  status: {
    label: 'Status',
    text: 'Settled: nothing is changing. Signals moving: changes are still travelling. Oscillating: part of the circuit never settles. Paused: the simulation is stopped.',
    more: 'Oscillating is safe. A NOT gate wired to its own input flips forever, and the simulator limits how much work it does each frame, so the page stays responsive. Only Instant speed can detect oscillation; at other speeds it shows as Signals moving.',
  },
  undo: {
    label: 'Undo',
    text: 'Reverses your last change to the board: adding, moving, wiring, deleting, loading an example, importing.',
    more: 'Flipping switches is not undone, because that is using the circuit rather than editing it. The last 100 changes are kept.',
    shortcut: 'Ctrl+Z',
  },
  redo: {
    label: 'Redo',
    text: 'Brings back a change you just undid.',
    shortcut: 'Ctrl+Shift+Z or Ctrl+Y',
  },
  package: {
    label: 'Package as chip',
    text: 'Turns the selected parts into a reusable chip. With nothing selected, it packages the whole board.',
    more: 'Switches become the chip’s input pins and LEDs become its output pins, ordered top to bottom and named after their labels. The new chip appears under Your chips in the Parts panel.',
  },
  export: {
    label: 'Export',
    text: 'Downloads the board and all your chips as a .json file.',
    more: 'Use it to back up your work, move it to another device, or share it. Autosave only lives in this browser, so an exported file is the copy that survives clearing your browser data.',
  },
  import: {
    label: 'Import',
    text: 'Opens a .json file saved with Export. It replaces the board and your chips; Undo brings them back.',
    more: 'Damaged parts or wires in the file are skipped and you are told how many. Memory contents are not saved in files, so circuits with flip-flops start fresh.',
  },
  clear: {
    label: 'Clear board',
    text: 'Removes every part and wire from the board. Your chips stay in the Parts panel.',
    more: 'You are asked to confirm first, and Undo brings everything back.',
  },
  theme: {
    label: 'Theme',
    text: 'Switches between the light and dark theme. Your choice is remembered in this browser.',
  },
  help: {
    label: 'Help',
    text: 'Opens this guide to every button, the board, chips and levels.',
    shortcut: '?',
  },
} satisfies Record<string, HelpItem>;

export type ToolbarHelpId = keyof typeof TOOLBAR_HELP;

export const TOOLBAR_ORDER: ToolbarHelpId[] = [
  'run', 'step', 'flipClocks', 'speed', 'status', 'undo', 'redo', 'package', 'export', 'import', 'clear', 'theme', 'help',
];

export const BOARD_HELP = {
  selectArea: {
    label: 'Select area',
    text: 'Switch it on, then drag across the board to select every part inside the box. It switches itself off afterwards, so the next drag moves the view again. Press Esc to cancel.',
    more: 'With a mouse you can also hold Shift and drag. Shift adds to what is already selected. Once parts are selected, drag any one of them to move the whole group, or use Duplicate, Delete or Package as chip.',
  },
  zoom: {
    label: 'Zoom level',
    text: 'Click the percentage and type any zoom from 20% to 300%, then press Enter. You can also pick a preset, use − and +, scroll, or pinch.',
  },
  fit: {
    label: 'Fit',
    text: 'Zooms and centres the view so the whole circuit is visible.',
  },
} satisfies Record<string, HelpItem>;

export interface HelpSection {
  title: string;
  points: string[];
}

export const GUIDE: HelpSection[] = [
  {
    title: 'Reading the board',
    points: [
      'Green means 1 and grey means 0, on wires, pins, switches and LEDs.',
      'Switches show their value. LEDs light up when their input is 1. A clock’s symbol turns green while it is high.',
      'Each dot on the board is one grid square. Parts snap to the dots, and every fifth dot is larger, to help you line things up.',
    ],
  },
  {
    title: 'Building circuits',
    points: [
      'Add parts by dragging them from the Parts panel onto the board, or click or tap a part to drop it in the middle of the view.',
      'Wire by dragging from an output pin (right side of a part) to an input pin (left side), or the other way round. An input takes one wire; a new wire replaces the old one.',
      'Move a part by dragging it. Click or tap a switch to flip it.',
      'Select with a click. Shift+click adds to the selection; Shift+drag or Select area selects everything in a box. Click a wire to select it.',
      'The inspector (bottom left, or bottom of the screen on phones) edits the selected part: its label, a clock’s speed, how many inputs a gate has. It also has Duplicate and Delete.',
    ],
  },
  {
    title: 'Moving around',
    points: [
      'Drag empty space to pan. Scroll the mouse wheel or pinch with two fingers to zoom.',
      'Fit shows the whole circuit. The − and + buttons zoom around the centre.',
    ],
  },
  {
    title: 'Chips',
    points: [
      'Build something with switches as inputs and LEDs as outputs, select it, and press Package as chip.',
      'Labels on the switches and LEDs become the chip’s pin names, so label them before packaging.',
      'Chips can contain other chips. That is how the examples build RAM and a CPU from flip-flops and adders.',
      'To see inside a chip, select it on the board and press Unpack in the inspector. Rename or delete chips from the Your chips list.',
    ],
  },
  {
    title: 'Levels and hints',
    points: [
      'The Levels panel has five steps, from basic gates to a 4-bit computer. Each one lists what to build and how to tell you’re done.',
      'Hints are revealed one at a time, from a gentle nudge to a near-solution, so try each on the board before opening the next.',
      'Load example replaces the board with a finished, working circuit for that level. Undo brings your own work back.',
    ],
  },
  {
    title: 'Saving',
    points: [
      'Your board and chips are saved automatically in this browser.',
      'Use Export to keep a file copy, and Import to open one. The file format is described in FILE-FORMAT.md in the project folder.',
    ],
  },
];

export const SHORTCUTS: [string, string][] = [
  ['Space', 'Run or pause'],
  ['Ctrl+Z', 'Undo'],
  ['Ctrl+Shift+Z or Ctrl+Y', 'Redo'],
  ['Delete or Backspace', 'Delete selection'],
  ['Ctrl+C, Ctrl+V', 'Copy and paste parts'],
  ['Ctrl+D', 'Duplicate selection'],
  ['Ctrl+A', 'Select everything'],
  ['Esc', 'Clear selection'],
  ['?', 'Open this help'],
];
