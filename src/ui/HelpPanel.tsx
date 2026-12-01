import { useEffect, useRef } from 'react';
import { BOARD_HELP, GUIDE, SHORTCUTS, TOOLBAR_HELP, TOOLBAR_ORDER, type HelpItem } from './helpText';

function Entry({ item }: { item: HelpItem }) {
  return (
    <div className="py-2.5">
      <dt className="flex flex-wrap items-center gap-2">
        <span className="rounded-md border border-line bg-panel-2 px-2 py-0.5 text-[12.5px] font-medium text-silk">{item.label}</span>
        {item.shortcut && <kbd className="rounded border border-line px-1.5 text-[11px] text-muted">{item.shortcut}</kbd>}
      </dt>
      <dd className="mt-1.5 text-[13px] leading-relaxed text-silk/90">
        {item.text}
        {item.more && <span className="mt-1 block text-muted">{item.more}</span>}
      </dd>
    </div>
  );
}

/** Slide-over guide explaining every control. Works the same with mouse, keyboard and touch. */
export function HelpPanel({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && ref.current.close()}
      aria-labelledby="help-title"
      className="drawer-in-right m-0 ml-auto h-dvh max-h-none w-[30rem] max-w-full border-l border-line bg-panel p-0 text-silk shadow-2xl shadow-black/40 backdrop:bg-black/40"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center gap-3 border-b border-line px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-4">
          <h2 id="help-title" className="text-base font-semibold">
            How Logic Lab works
          </h2>
          <button className="btn-ghost ml-auto flex h-8 w-8 items-center justify-center" onClick={() => ref.current?.close()} aria-label="Close help" autoFocus>
            <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
              <path d="M2 2l10 10M12 2L2 12" />
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 pt-2 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <nav aria-label="Help sections" className="flex flex-wrap gap-x-3 gap-y-1 py-3 text-[12.5px]">
            {['Toolbar', ...GUIDE.map((g) => g.title), 'Keyboard shortcuts'].map((t) => (
              <a key={t} href={`#help-${t.replace(/\W+/g, '-').toLowerCase()}`} className="text-muted underline-offset-2 hover:text-silk hover:underline">
                {t}
              </a>
            ))}
          </nav>

          <section id="help-toolbar" className="scroll-mt-4 border-t border-line pt-4">
            <h3 className="text-[14px] font-semibold">Toolbar</h3>
            <p className="mt-1 text-[13px] leading-relaxed text-muted">The buttons along the top, from left to right. With a mouse, hover over any of them for a short reminder.</p>
            <dl className="mt-1 divide-y divide-line/60">
              {TOOLBAR_ORDER.map((id) => (
                <Entry key={id} item={TOOLBAR_HELP[id]} />
              ))}
            </dl>
          </section>

          {GUIDE.map((g) => (
            <section key={g.title} id={`help-${g.title.replace(/\W+/g, '-').toLowerCase()}`} className="mt-6 scroll-mt-4 border-t border-line pt-4">
              <h3 className="text-[14px] font-semibold">{g.title}</h3>
              <ul className="mt-2 space-y-2">
                {g.points.map((pt, i) => (
                  <li key={i} className="flex gap-2.5 text-[13px] leading-relaxed text-silk/90">
                    <span className="mt-[8px] h-1.5 w-1.5 shrink-0 rounded-full bg-sig-on/70" aria-hidden />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
              {g.title === 'Moving around' && (
                <dl className="mt-2 divide-y divide-line/60">
                  {Object.values(BOARD_HELP).map((item) => (
                    <Entry key={item.label} item={item} />
                  ))}
                </dl>
              )}
            </section>
          ))}

          <section id="help-keyboard-shortcuts" className="mt-6 scroll-mt-4 border-t border-line pt-4">
            <h3 className="text-[14px] font-semibold">Keyboard shortcuts</h3>
            <p className="mt-1 text-[13px] text-muted">On a Mac, use Cmd instead of Ctrl.</p>
            <table className="mt-2 w-full text-[13px]">
              <tbody>
                {SHORTCUTS.map(([keys, what]) => (
                  <tr key={keys} className="border-b border-line/60 last:border-0">
                    <td className="py-2 pr-4 align-top whitespace-nowrap">
                      <kbd className="rounded border border-line bg-panel-2 px-1.5 py-0.5 text-[12px]">{keys}</kbd>
                    </td>
                    <td className="py-2 text-silk/90">{what}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
      </div>
    </dialog>
  );
}
