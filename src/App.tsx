import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { Canvas, type CanvasApi } from './canvas/Canvas';
import { makeNode } from './canvas/parts';
import { DARK, LIGHT, ThemeContext } from './canvas/theme';
import { useTheme } from './state/useTheme';
import { extractSubcircuit } from './sim/icTools';
import type { Circuit, NodeKind } from './sim/types';
import { editorReducer, initEditor } from './state/editor';
import { downloadProject, loadSaved, parseProject, save } from './state/storage';
import { useSimulation } from './state/useSimulation';
import { Inspector } from './ui/Inspector';
import { LevelsPanel } from './ui/LevelsPanel';
import { PackageDialog } from './ui/PackageDialog';
import { Palette } from './ui/Palette';
import { Toolbar } from './ui/Toolbar';
import { HelpPanel } from './ui/HelpPanel';
import type { Level } from './levels/levels';

export default function App() {
  const [state, dispatch] = useReducer(editorReducer, undefined, () => initEditor(loadSaved()));
  const { project, selection } = state;
  const [running, setRunning] = useState(true);
  const [speed, setSpeed] = useState('instant');
  const [packaging, setPackaging] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  /** Small screens show the parts and levels panels as slide-over drawers. */
  const [drawer, setDrawer] = useState<'parts' | 'levels' | null>(null);
  const { theme, toggleTheme } = useTheme();
  const { sim, frame, status } = useSimulation(project, state.structVersion, running, speed);
  const canvasApi = useRef<CanvasApi>(null);
  const clipboard = useRef<Circuit | null>(null);

  // Autosave to this browser.
  useEffect(() => {
    const t = setTimeout(() => save(project), 400);
    return () => clearTimeout(t);
  }, [project]);

  const toggleInput = useCallback(
    (id: string) => {
      const node = project.circuit.nodes.find((n) => n.id === id);
      if (!node) return;
      dispatch({ type: 'TOGGLE_INPUT', id });
      sim.setInput(id, node.value ? 0 : 1);
    },
    [project, sim],
  );

  const addPart = (kind: NodeKind, icId?: string) => {
    const c = canvasApi.current?.center() ?? { x: 4, y: 4 };
    // Nudge repeated clicks so parts don't stack exactly on top of each other.
    const jitter = (project.circuit.nodes.length % 5) * 2;
    dispatch({ type: 'ADD_NODE', node: makeNode(kind, c.x + jitter, c.y + jitter, icId) });
    setDrawer(null);
  };

  const loadExample = (level: Level) => {
    if (project.circuit.nodes.length && !confirm(`Replace the board with the “${level.title}” example? You can undo this.`)) return;
    dispatch({ type: 'LOAD_PROJECT', project: structuredClone(level.example), keepChips: true });
    setRunning(true);
    setDrawer(null);
  };

  const importFile = async (file: File) => {
    try {
      const { project: p, skipped } = parseProject(await file.text());
      dispatch({ type: 'LOAD_PROJECT', project: p });
      if (skipped) alert(`Imported “${file.name}”, but skipped ${skipped} damaged item${skipped === 1 ? '' : 's'} (parts or wires that didn’t match the format).`);
    } catch (err) {
      alert(`Couldn’t import “${file.name}”: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  // Keyboard shortcuts.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest('input, textarea, select, dialog')) return;
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      if (e.key === 'Delete' || e.key === 'Backspace') {
        dispatch({ type: 'DELETE_SELECTION' });
      } else if (mod && key === 'z') {
        dispatch({ type: e.shiftKey ? 'REDO' : 'UNDO' });
      } else if (mod && key === 'y') {
        dispatch({ type: 'REDO' });
      } else if (mod && key === 'a') {
        dispatch({ type: 'SELECT_ALL' });
      } else if (mod && (key === 'c' || key === 'd')) {
        if (!selection.nodes.length) return;
        const clip = extractSubcircuit(project.circuit, new Set(selection.nodes));
        if (key === 'c') clipboard.current = clip;
        else dispatch({ type: 'PASTE', clip });
      } else if (mod && key === 'v') {
        if (clipboard.current) dispatch({ type: 'PASTE', clip: clipboard.current });
      } else if (e.key === ' ' && t === document.body) {
        setRunning((r) => !r);
      } else if (e.key === '?') {
        setHelpOpen(true);
      } else if (e.key === 'Escape') {
        dispatch({ type: 'SELECT', selection: { nodes: [], wires: [] } });
      } else {
        return;
      }
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [project, selection]);

  const drawerClass = (which: 'parts' | 'levels') =>
    [
      'max-lg:absolute max-lg:inset-y-0 max-lg:z-30 max-lg:shadow-2xl max-lg:shadow-black/40',
      which === 'parts' ? 'max-lg:left-0 max-lg:w-72 max-lg:max-w-[85vw] drawer-in-left' : 'max-lg:right-0 max-lg:max-w-[92vw] drawer-in-right',
      drawer === which ? '' : 'max-lg:hidden',
    ].join(' ');

  return (
    <ThemeContext.Provider value={theme === 'light' ? LIGHT : DARK}>
      <div className="flex h-dvh flex-col bg-panel text-silk">
        <Toolbar
          running={running}
          onRunToggle={() => setRunning((r) => !r)}
          onStep={() => sim.tick()}
          onPulse={() => sim.toggleClocks()}
          speed={speed}
          onSpeed={setSpeed}
          status={status}
          ticks={sim.totalTicks}
          gateCount={sim.nl.primCount}
          canUndo={state.past.length > 0}
          canRedo={state.future.length > 0}
          onUndo={() => dispatch({ type: 'UNDO' })}
          onRedo={() => dispatch({ type: 'REDO' })}
          onPackage={() => setPackaging(true)}
          onExport={() => downloadProject(project, `${(project.name ?? 'circuit').replace(/[^\w-]+/g, '-').toLowerCase()}.json`)}
          onImport={importFile}
          theme={theme}
          onToggleTheme={toggleTheme}
          onHelp={() => setHelpOpen(true)}
          onClear={() => {
            if (project.circuit.nodes.length && confirm('Remove everything from the board? Your chips stay in the palette. You can undo this.')) dispatch({ type: 'CLEAR' });
          }}
        />
        <div className="relative flex min-h-0 flex-1">
          <Palette
            className={drawerClass('parts')}
            onClose={() => setDrawer(null)}
            project={project}
            onAdd={addPart}
            onDeleteChip={(id) => dispatch({ type: 'DELETE_IC', id })}
            onRenameChip={(id, name) => dispatch({ type: 'RENAME_IC', id, name })}
          />
          <main className="relative min-w-0 flex-1">
            <Canvas
              project={project}
              selection={selection}
              dispatch={dispatch}
              sim={sim}
              frame={frame}
              fitRequest={state.fitRequest}
              onToggleInput={toggleInput}
              apiRef={canvasApi}
            />
            <Inspector project={project} selection={selection} dispatch={dispatch} onPackage={() => setPackaging(true)} onToggleInput={toggleInput} />
            {sim.nl.warnings.length > 0 && (
              <div className="absolute top-3 left-3 max-w-md rounded-md border border-amber/40 bg-panel/95 px-3 py-2 text-[12.5px] text-amber">
                {sim.nl.warnings[0]}
              </div>
            )}
            <p className="pointer-events-none absolute top-3 right-3 hidden text-right text-[11px] leading-relaxed text-muted/80 xl:block">
              Drag empty space to pan, scroll or pinch to zoom
              <br />
              Shift+drag to select an area, drag from a pin to wire
            </p>
          </main>
          <LevelsPanel className={drawerClass('levels')} onClose={() => setDrawer(null)} onLoadExample={loadExample} />
          {drawer && <div className="absolute inset-0 z-20 bg-black/40 lg:hidden" onClick={() => setDrawer(null)} aria-hidden />}
        </div>
        <nav className="flex border-t border-line bg-panel pb-[env(safe-area-inset-bottom)] lg:hidden" aria-label="Panels">
          {(
            [
              ['parts', 'Parts'],
              ['levels', 'Levels and hints'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              className={`flex-1 py-3 text-[13px] ${drawer === id ? 'font-semibold text-silk' : 'text-muted'}`}
              onClick={() => setDrawer(drawer === id ? null : id)}
              aria-expanded={drawer === id}
            >
              {label}
            </button>
          ))}
        </nav>
        {helpOpen && <HelpPanel onClose={() => setHelpOpen(false)} />}
        {packaging && (
          <PackageDialog
            project={project}
            selected={selection.nodes}
            onCancel={() => setPackaging(false)}
            onCreate={(def, replaceSelection) => {
              dispatch({ type: 'ADD_IC', def, replaceSelection });
              setPackaging(false);
            }}
          />
        )}
      </div>
    </ThemeContext.Provider>
  );
}
