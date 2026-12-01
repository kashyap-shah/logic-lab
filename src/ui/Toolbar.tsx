import { useRef } from 'react';
import type { ThemeName } from '../canvas/theme';
import { SPEEDS, type SimStatus } from '../state/useSimulation';
import { TOOLBAR_HELP as H } from './helpText';
import { Tip } from './Tip';

interface Props {
  running: boolean;
  onRunToggle: () => void;
  onStep: () => void;
  onPulse: () => void;
  speed: string;
  onSpeed: (id: string) => void;
  status: SimStatus;
  ticks: number;
  gateCount: number;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onPackage: () => void;
  onExport: () => void;
  onImport: (file: File) => void;
  onClear: () => void;
  theme: ThemeName;
  onToggleTheme: () => void;
  onHelp: () => void;
}

const STATUS_TEXT: Record<SimStatus, string> = {
  stable: 'Settled',
  settling: 'Signals moving',
  oscillating: 'Oscillating',
  paused: 'Paused',
};

const STATUS_DOT: Record<SimStatus, string> = {
  stable: 'bg-sig-on',
  settling: 'bg-amber animate-pulse motion-reduce:animate-none',
  oscillating: 'bg-amber',
  paused: 'bg-muted',
};

function ThemeIcon({ theme }: { theme: ThemeName }) {
  return theme === 'dark' ? (
    // Sun: switch to light
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
      <circle cx="8" cy="8" r="3" />
      <path d="M8 1v1.5M8 13.5V15M1 8h1.5M13.5 8H15M3 3l1 1M12 12l1 1M3 13l1-1M12 4l1-1" />
    </svg>
  ) : (
    // Moon: switch to dark
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">
      <path d="M13.5 9.5A5.5 5.5 0 0 1 6.5 2.5a5.5 5.5 0 1 0 7 7Z" />
    </svg>
  );
}

export function Toolbar(p: Props) {
  const fileRef = useRef<HTMLInputElement>(null);

  // Edit and file actions: inline on wide screens, in a scrollable second row on small ones.
  const actions = (
    <>
      <Tip item={H.undo}>
        <button className="btn" onClick={p.onUndo} disabled={!p.canUndo}>
          Undo
        </button>
      </Tip>
      <Tip item={H.redo}>
        <button className="btn" onClick={p.onRedo} disabled={!p.canRedo}>
          Redo
        </button>
      </Tip>
      <span className="mx-1 h-5 w-px shrink-0 bg-line" />
      <Tip item={H.package}>
        <button className="btn-primary" onClick={p.onPackage}>
          Package as chip
        </button>
      </Tip>
      <span className="mx-1 h-5 w-px shrink-0 bg-line" />
      <Tip item={H.export}>
        <button className="btn" onClick={p.onExport}>
          Export
        </button>
      </Tip>
      <Tip item={H.import}>
        <button className="btn" onClick={() => fileRef.current?.click()}>
          Import
        </button>
      </Tip>
      <Tip item={H.clear}>
        <button className="btn-danger" onClick={p.onClear}>
          Clear board
        </button>
      </Tip>
    </>
  );

  return (
    <header className="border-b border-line bg-panel pt-[env(safe-area-inset-top)]">
      <div className="flex min-w-0 items-center gap-x-2 px-2.5 py-2 sm:gap-x-3 sm:px-3 lg:gap-x-4 lg:px-4">
        <div className="flex shrink-0 items-center gap-2 max-[399px]:hidden">
          <svg width="22" height="16" viewBox="0 0 22 16" aria-hidden className="text-sig-on">
            <path d="M1 2 H9 A6 6 0 0 1 9 14 H1 Z" fill="none" stroke="currentColor" strokeWidth="2" />
            <path d="M15 8 H21" stroke="currentColor" strokeWidth="2" />
          </svg>
          <h1 className="hidden text-[15px] font-semibold tracking-tight text-silk sm:block">Logic Lab</h1>
        </div>

        <div className="flex min-w-0 items-center gap-1 sm:gap-1.5" role="group" aria-label="Simulation">
          <Tip item={H.run}>
            <button className={p.running ? 'btn' : 'btn-primary'} onClick={p.onRunToggle}>
              {p.running ? 'Pause' : 'Run'}
            </button>
          </Tip>
          <Tip item={H.step}>
            <button className="btn" onClick={p.onStep} disabled={p.running}>
              Step
            </button>
          </Tip>
          <Tip item={H.flipClocks} className="hidden md:inline-flex">
            <button className="btn" onClick={p.onPulse} disabled={p.running}>
              Flip clocks
            </button>
          </Tip>
          <Tip item={H.speed}>
            <label className="flex items-center gap-2 text-xs text-muted sm:ml-1">
              <span className="hidden sm:inline">Speed</span>
              <select className="field w-[6.75rem] py-1 sm:w-auto" value={p.speed} onChange={(e) => p.onSpeed(e.target.value)} aria-label="Simulation speed">
                {SPEEDS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
          </Tip>
          <Tip item={H.status}>
            <span className="ml-1 flex items-center gap-2 rounded text-xs text-muted" aria-live="polite" tabIndex={0} aria-label={`Status: ${STATUS_TEXT[p.status]}`}>
              <span className={`inline-block h-2 w-2 shrink-0 rounded-full ${STATUS_DOT[p.status]}`} />
              <span className="hidden text-silk md:inline">{STATUS_TEXT[p.status]}</span>
              <span className="hidden tabular-nums xl:inline">tick {p.ticks.toLocaleString()}</span>
              <span className="hidden tabular-nums xl:inline">{p.gateCount} gates</span>
            </span>
          </Tip>
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-1.5">
          <div className="hidden items-center gap-1.5 lg:flex">{actions}</div>
          <Tip item={H.theme}>
            <button
              className="btn-ghost flex h-8 w-8 items-center justify-center lg:ml-1"
              onClick={p.onToggleTheme}
              aria-label={p.theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            >
              <ThemeIcon theme={p.theme} />
            </button>
          </Tip>
          <Tip item={H.help}>
            <button className="btn flex items-center gap-1.5" onClick={p.onHelp} aria-haspopup="dialog" aria-label="Help">
              <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                <circle cx="8" cy="8" r="6.5" />
                <path d="M6.2 6.2a1.9 1.9 0 1 1 2.6 1.8c-.5.2-.8.6-.8 1.1v.4" />
                <circle cx="8" cy="11.6" r="0.4" fill="currentColor" />
              </svg>
              <span className="hidden sm:inline">Help</span>
            </button>
          </Tip>
        </div>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto px-3 pb-2 lg:hidden">
        <Tip item={H.flipClocks} className="md:hidden">
          <button className="btn" onClick={p.onPulse} disabled={p.running}>
            Flip clocks
          </button>
        </Tip>
        {actions}
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) p.onImport(f);
          e.target.value = '';
        }}
      />
    </header>
  );
}
