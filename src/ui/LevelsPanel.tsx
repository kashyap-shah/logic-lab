import { useEffect, useState } from 'react';
import { LEVELS, type Level } from '../levels/levels';
import { DrawerClose } from './DrawerClose';

interface Props {
  onLoadExample: (level: Level) => void;
  className?: string;
  onClose?: () => void;
}

const HINTS_KEY = 'logic-sim:hints:v1';

function loadHintProgress(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(HINTS_KEY) ?? '{}');
  } catch {
    return {};
  }
}

function HintDrawer({ level, shown, setShown }: { level: Level; shown: number; setShown: (n: number) => void }) {
  const [open, setOpen] = useState(false);
  const total = level.hints.length;
  return (
    <div className="rounded-lg border border-line bg-panel-2/60">
      <button className="flex w-full items-center justify-between px-3 py-2 text-left text-[13px] text-silk" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span>Hints</span>
        <span className="flex items-center gap-2 text-[11px] text-muted">
          {shown} of {total} revealed
          <svg width="10" height="10" viewBox="0 0 10 10" className={`transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden>
            <path d="M1 3 L5 7 L9 3" fill="none" stroke="currentColor" strokeWidth="1.5" />
          </svg>
        </span>
      </button>
      {open && (
        <div className="border-t border-line px-3 py-3">
          {shown === 0 && <p className="mb-3 text-[12.5px] leading-relaxed text-muted">Hints start with a nudge and get more specific. Try each one on the board before revealing the next.</p>}
          <ol className="space-y-2.5">
            {level.hints.slice(0, shown).map((h, i) => (
              <li key={i} className="hint-in flex gap-2.5 text-[12.5px] leading-relaxed text-silk/90">
                <span className="mt-px flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full bg-line text-[10px] text-muted tabular-nums">{i + 1}</span>
                <span>{h}</span>
              </li>
            ))}
          </ol>
          <div className="mt-3 flex gap-2">
            {shown < total ? (
              <button className="btn flex-1" onClick={() => setShown(shown + 1)}>
                {shown === 0 ? 'Show first hint' : 'Show next hint'}
              </button>
            ) : (
              <p className="flex-1 text-[12px] text-muted">That’s every hint. The example shows a full solution.</p>
            )}
            {shown > 0 && (
              <button className="btn-ghost text-xs" onClick={() => setShown(0)}>
                Hide all
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function LevelsPanel({ onLoadExample, className = '', onClose }: Props) {
  const [openId, setOpenId] = useState<string>(LEVELS[0].id);
  const [hints, setHints] = useState<Record<string, number>>(loadHintProgress);

  useEffect(() => {
    try {
      localStorage.setItem(HINTS_KEY, JSON.stringify(hints));
    } catch {
      /* ignore */
    }
  }, [hints]);

  return (
    <aside className={`flex w-[22rem] shrink-0 flex-col overflow-y-auto border-l border-line bg-panel ${className}`}>
      <div className="px-5 pt-4 pb-3">
        <div className="flex items-center">
          <h2 className="text-[15px] font-semibold text-silk">From gates to a computer</h2>
          <DrawerClose onClose={onClose} label="Close levels" />
        </div>
        <p className="mt-1 text-[12.5px] leading-relaxed text-muted">Five levels, each building on the last. Package what you build as chips and reuse them later.</p>
      </div>
      <ol className="px-3 pb-6">
        {LEVELS.map((level, i) => {
          const open = openId === level.id;
          return (
            <li key={level.id} className={`relative rounded-lg ${open ? 'bg-panel-2/40' : ''}`}>
              {i < LEVELS.length - 1 && <span className="absolute top-9 bottom-0 left-[1.45rem] w-px bg-line" aria-hidden />}
              <button className="relative flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-panel-2/60" onClick={() => setOpenId(open ? '' : level.id)} aria-expanded={open}>
                <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-[12px] tabular-nums ${open ? 'border-sig-on bg-sig-on/15 text-sig-on' : 'border-line bg-panel text-muted'}`}>
                  {i + 1}
                </span>
                <span className={`text-[14px] ${open ? 'font-semibold text-silk' : 'text-silk/85'}`}>{level.title}</span>
              </button>
              {open && (
                <div className="relative space-y-3 pt-1 pr-2 pb-4 pl-12">
                  <p className="text-[13px] leading-relaxed text-silk/90">{level.goal}</p>
                  <div>
                    <div className="mb-1 text-[11px] text-muted">You’re done when</div>
                    <ul className="space-y-1">
                      {level.checks.map((c, k) => (
                        <li key={k} className="flex gap-2 text-[12.5px] leading-relaxed text-muted">
                          <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-sig-on/70" />
                          {c}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <HintDrawer level={level} shown={hints[level.id] ?? 0} setShown={(n) => setHints((h) => ({ ...h, [level.id]: n }))} />
                  <button className="btn-primary w-full" onClick={() => onLoadExample(level)}>
                    Load example
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </aside>
  );
}
