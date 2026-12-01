import { cloneElement, useEffect, useId, useRef, useState, type ReactElement } from 'react';
import { createPortal } from 'react-dom';
import type { HelpItem } from './helpText';

const WIDTH = 264;
const canHover = () => typeof matchMedia !== 'undefined' && matchMedia('(hover: hover)').matches;

/**
 * An explanation bubble for a control. Appears on mouse hover (after a short
 * delay) and on keyboard focus. Touch screens have no hover, so there the Help
 * panel explains the same things instead.
 */
export function Tip({ item, children, className = '' }: { item: HelpItem; children: ReactElement<Record<string, unknown>>; className?: string }) {
  const id = useId();
  const ref = useRef<HTMLSpanElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const [pos, setPos] = useState<{ left: number; top: number; arrow: number; above: boolean } | null>(null);

  const open = (delay: number) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      const r = ref.current?.getBoundingClientRect();
      if (!r) return;
      const center = r.left + r.width / 2;
      const left = Math.max(8, Math.min(window.innerWidth - WIDTH - 8, center - WIDTH / 2));
      // Open below the control, or above it when it sits near the bottom of the screen.
      const above = r.bottom + 160 > window.innerHeight;
      setPos({ left, top: above ? r.top - 8 : r.bottom + 8, arrow: center - left, above });
    }, delay);
  };
  const close = () => {
    window.clearTimeout(timer.current);
    setPos(null);
  };

  useEffect(() => () => window.clearTimeout(timer.current), []);

  return (
    <span
      ref={ref}
      className={`inline-flex has-[button:disabled]:cursor-not-allowed [&>button:disabled]:pointer-events-none ${className}`}
      onPointerEnter={(e) => e.pointerType === 'mouse' && canHover() && open(450)}
      onPointerLeave={close}
      onPointerDown={close}
      onFocus={(e) => e.target.matches(':focus-visible') && open(0)}
      onBlur={close}
      onKeyDown={(e) => e.key === 'Escape' && close()}
    >
      {cloneElement(children, { 'aria-describedby': pos ? id : undefined })}
      {pos &&
        createPortal(
          <div
            role="tooltip"
            id={id}
            style={{ left: pos.left, top: pos.top, width: WIDTH, transform: pos.above ? 'translateY(-100%)' : undefined }}
            className="pointer-events-none fixed z-50 rounded-lg border border-line bg-panel px-3 py-2.5 text-left shadow-xl shadow-black/25"
          >
            <span
              className={`absolute h-2.5 w-2.5 rotate-45 border-line bg-panel ${pos.above ? '-bottom-[5px] border-r border-b' : '-top-[5px] border-t border-l'}`}
              style={{ left: pos.arrow - 5 }}
            />
            <span className="mb-0.5 flex items-baseline justify-between gap-3">
              <span className="text-[13px] font-semibold text-silk">{item.label}</span>
              {item.shortcut && <kbd className="rounded border border-line bg-panel-2 px-1.5 text-[11px] text-muted">{item.shortcut}</kbd>}
            </span>
            <span className="block text-[12.5px] leading-relaxed text-muted">{item.text}</span>
          </div>,
          document.body,
        )}
    </span>
  );
}
