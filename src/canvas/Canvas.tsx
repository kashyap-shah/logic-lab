/**
 * The circuit canvas.
 *
 *  - Drag empty space to pan, scroll or pinch to zoom, Shift+drag (or the
 *    Select tool on touch screens) to box-select.
 *  - Drag a part to move it (snaps to the grid). Click a switch to flip it.
 *  - Drag from any pin to a pin of the opposite kind to connect a wire.
 *  - Click a wire to select it; Delete removes the selection.
 *  - Drop parts here from the palette.
 */
import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type Dispatch, type DragEvent, type PointerEvent, type ReactNode, type Ref } from 'react';
import type { Simulator } from '../sim/simulator';
import type { CircuitNode, ICDef, NodeKind, Project } from '../sim/types';
import { DRAG_MIME, makeNode } from './parts';
import type { Action, Selection } from '../state/editor';
import { GRID, circuitBounds, nodeGeom, pinPos, wirePath, type NodeGeom, type Pt } from './geometry';
import { NodeView } from './NodeView';
import { useBoardColors } from './theme';
import { BOARD_HELP } from '../ui/helpText';
import { Tip } from '../ui/Tip';


const MIN_ZOOM = 0.2;
const MAX_ZOOM = 3;

interface View {
  x: number;
  y: number;
  k: number;
}

type PinEnd = { node: string; pin: number; dir: 'in' | 'out' };

type Drag =
  | { mode: 'pan'; sx: number; sy: number; vx: number; vy: number; moved: boolean }
  | { mode: 'move'; ids: string[]; start: Pt; dx: number; dy: number; moved: boolean; clicked: string }
  | { mode: 'box'; start: Pt; cur: Pt; additive: boolean; viaTool: boolean }
  | { mode: 'wire'; from: PinEnd; cur: Pt; sx: number; sy: number }
  | { mode: 'pinch'; dist: number; mid: Pt; view: View };

interface Props {
  project: Project;
  selection: Selection;
  dispatch: Dispatch<Action>;
  sim: Simulator;
  /** Changes every animation frame that produced new signal values (forces a repaint). */
  frame: number;
  fitRequest: number;
  onToggleInput: (id: string) => void;
  apiRef?: Ref<CanvasApi>;
}

export interface CanvasApi {
  /** Grid position at the middle of the visible area (for click-to-add). */
  center: () => Pt;
}


export function Canvas({ project, selection, dispatch, sim, frame, fitRequest, onToggleInput, apiRef }: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [view, setView] = useState<View>({ x: 80, y: 80, k: 1 });
  const [drag, setDrag] = useState<Drag | null>(null);
  /** Touch screens have no Shift key, so box selection is a toggle. */
  const [selectTool, setSelectTool] = useState(false);
  /** Active pointers (for two-finger pinch zoom). */
  const pointers = useRef(new Map<number, Pt>());
  const c = useBoardColors();
  const viewRef = useRef(view);
  useLayoutEffect(() => {
    viewRef.current = view;
  }, [view]);

  const icMap = useMemo(() => new Map<string, ICDef>(project.ics.map((d) => [d.id, d])), [project.ics]);
  const lookup = useCallback((id: string) => icMap.get(id), [icMap]);
  const { nodes, wires } = project.circuit;

  const geoms = useMemo(() => {
    const m = new Map<string, NodeGeom>();
    for (const n of nodes) m.set(n.id, nodeGeom(n, lookup));
    return m;
  }, [nodes, lookup]);
  const nodeById = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const selNodes = useMemo(() => new Set(selection.nodes), [selection.nodes]);
  const selWires = useMemo(() => new Set(selection.wires), [selection.wires]);

  // ---------- coordinates
  const toWorld = useCallback((clientX: number, clientY: number): Pt => {
    const r = svgRef.current!.getBoundingClientRect();
    const v = viewRef.current;
    return { x: (clientX - r.left - v.x) / v.k, y: (clientY - r.top - v.y) / v.k };
  }, []);

  useImperativeHandle(apiRef, () => ({
    center: () => {
      const r = svgRef.current!.getBoundingClientRect();
      const p = toWorld(r.left + r.width / 2, r.top + r.height / 2);
      return { x: Math.round(p.x / GRID - 1), y: Math.round(p.y / GRID - 1) };
    },
  }), [toWorld]);

  /** Zoom to an exact scale (1 = 100%), keeping the centre of the view in place. */
  const zoomTo = (target: number) => {
    const r = svgRef.current!.getBoundingClientRect();
    const mx = r.width / 2;
    const my = r.height / 2;
    setView((v) => {
      const k = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, target));
      return { k, x: mx - ((mx - v.x) * k) / v.k, y: my - ((my - v.y) * k) / v.k };
    });
  };

  // Esc cancels the Select area tool.
  useEffect(() => {
    if (!selectTool) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setSelectTool(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectTool]);

  const zoomBy = (f: number) => {
    const r = svgRef.current!.getBoundingClientRect();
    const mx = r.width / 2;
    const my = r.height / 2;
    setView((v) => {
      const k = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, v.k * f));
      return { k, x: mx - ((mx - v.x) * k) / v.k, y: my - ((my - v.y) * k) / v.k };
    });
  };

  // ---------- zoom to fit (on example load)
  const fit = useCallback(() => {
    const svg = svgRef.current;
    const b = circuitBounds(project.circuit, lookup);
    if (!svg || !b) return;
    const { width, height } = svg.getBoundingClientRect();
    const bw = (b.maxX - b.minX + 4) * GRID;
    const bh = (b.maxY - b.minY + 4) * GRID;
    const k = Math.max(0.25, Math.min(1.4, Math.min(width / bw, height / bh)));
    setView({
      k,
      x: (width - (b.maxX - b.minX) * GRID * k) / 2 - b.minX * GRID * k,
      y: (height - (b.maxY - b.minY) * GRID * k) / 2 - b.minY * GRID * k,
    });
  }, [project.circuit, lookup]);

  const fitRef = useRef(fit);
  useLayoutEffect(() => {
    fitRef.current = fit;
  }, [fit]);
  useEffect(() => {
    // Wait a frame so the new circuit is laid out before measuring.
    const id = requestAnimationFrame(() => fitRef.current());
    return () => cancelAnimationFrame(id);
  }, [fitRequest]);

  // ---------- wheel zoom (native listener so we can preventDefault)
  useEffect(() => {
    const svg = svgRef.current!;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = svg.getBoundingClientRect();
      const mx = e.clientX - r.left;
      const my = e.clientY - r.top;
      setView((v) => {
        const k = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, v.k * Math.exp(-e.deltaY * 0.0015)));
        return { k, x: mx - ((mx - v.x) * k) / v.k, y: my - ((my - v.y) * k) / v.k };
      });
    };
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  }, []);

  // ---------- pointer interaction
  const startPinch = () => {
    const [a, b] = [...pointers.current.values()];
    const r = svgRef.current!.getBoundingClientRect();
    setDrag({
      mode: 'pinch',
      dist: Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)),
      mid: { x: (a.x + b.x) / 2 - r.left, y: (a.y + b.y) / 2 - r.top },
      view: viewRef.current,
    });
  };

  const onPointerDown = (e: PointerEvent<SVGSVGElement>) => {
    if (e.button === 2) return;
    const target = e.target as Element;
    const world = toWorld(e.clientX, e.clientY);
    svgRef.current!.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    // A second finger turns whatever the first finger was doing into a pinch zoom.
    if (pointers.current.size === 2) {
      startPinch();
      return;
    }
    if (pointers.current.size > 2) return;

    if (e.button === 1) {
      setDrag({ mode: 'pan', sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y, moved: true });
      return;
    }

    const pinEl = target.closest('[data-pin]');
    if (pinEl) {
      setDrag({
        mode: 'wire',
        from: { node: pinEl.getAttribute('data-node')!, pin: Number(pinEl.getAttribute('data-index')), dir: pinEl.getAttribute('data-pin') as 'in' | 'out' },
        cur: world,
        sx: e.clientX,
        sy: e.clientY,
      });
      return;
    }

    const nodeEl = target.closest('[data-node]');
    if (nodeEl) {
      const id = nodeEl.getAttribute('data-node')!;
      let ids = selection.nodes;
      if (e.shiftKey) {
        ids = selNodes.has(id) ? ids.filter((x) => x !== id) : [...ids, id];
        dispatch({ type: 'SELECT', selection: { nodes: ids, wires: selection.wires } });
      } else if (!selNodes.has(id)) {
        ids = [id];
        dispatch({ type: 'SELECT', selection: { nodes: ids, wires: [] } });
      }
      if (ids.includes(id)) setDrag({ mode: 'move', ids, start: world, dx: 0, dy: 0, moved: false, clicked: id });
      return;
    }

    const wireEl = target.closest('[data-wire]');
    if (wireEl) {
      const id = wireEl.getAttribute('data-wire')!;
      const ws = e.shiftKey ? (selWires.has(id) ? selection.wires.filter((w) => w !== id) : [...selection.wires, id]) : [id];
      dispatch({ type: 'SELECT', selection: { nodes: e.shiftKey ? selection.nodes : [], wires: ws } });
      return;
    }

    if (e.shiftKey || selectTool) setDrag({ mode: 'box', start: world, cur: world, additive: e.shiftKey, viaTool: selectTool && !e.shiftKey });
    else setDrag({ mode: 'pan', sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y, moved: false });
  };

  const onPointerMove = (e: PointerEvent<SVGSVGElement>) => {
    if (pointers.current.has(e.pointerId)) pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!drag) return;
    const world = toWorld(e.clientX, e.clientY);
    switch (drag.mode) {
      case 'pinch': {
        if (pointers.current.size < 2) break;
        const [a, b] = [...pointers.current.values()];
        const r = svgRef.current!.getBoundingClientRect();
        const mid = { x: (a.x + b.x) / 2 - r.left, y: (a.y + b.y) / 2 - r.top };
        const v0 = drag.view;
        const k = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, (v0.k * Math.hypot(a.x - b.x, a.y - b.y)) / drag.dist));
        // Keep the board point that was under the fingers under the fingers.
        const wx = (drag.mid.x - v0.x) / v0.k;
        const wy = (drag.mid.y - v0.y) / v0.k;
        setView({ k, x: mid.x - wx * k, y: mid.y - wy * k });
        break;
      }
      case 'pan': {
        const mx = e.clientX - drag.sx;
        const my = e.clientY - drag.sy;
        setView((v) => ({ ...v, x: drag.vx + mx, y: drag.vy + my }));
        if (!drag.moved && Math.hypot(mx, my) > 3) setDrag({ ...drag, moved: true });
        break;
      }
      case 'move': {
        const dx = Math.round((world.x - drag.start.x) / GRID);
        const dy = Math.round((world.y - drag.start.y) / GRID);
        const moved = drag.moved || Math.hypot(world.x - drag.start.x, world.y - drag.start.y) * view.k > 4;
        if (dx !== drag.dx || dy !== drag.dy || moved !== drag.moved) setDrag({ ...drag, dx, dy, moved });
        break;
      }
      case 'box':
      case 'wire':
        setDrag({ ...drag, cur: world });
        break;
    }
  };

  const onPointerUp = (e: PointerEvent<SVGSVGElement>) => {
    pointers.current.delete(e.pointerId);
    if (svgRef.current!.hasPointerCapture(e.pointerId)) svgRef.current!.releasePointerCapture(e.pointerId);
    if (!drag) return;
    switch (drag.mode) {
      case 'pinch':
        // Lifting one finger ends the pinch; nothing else happens until all fingers are up.
        break;
      case 'pan':
        if (!drag.moved) dispatch({ type: 'SELECT', selection: { nodes: [], wires: [] } });
        break;
      case 'move':
        if (drag.moved) dispatch({ type: 'MOVE_NODES', ids: drag.ids, dx: drag.dx, dy: drag.dy });
        else if (nodeById.get(drag.clicked)?.kind === 'INPUT') onToggleInput(drag.clicked);
        break;
      case 'box': {
        const x0 = Math.min(drag.start.x, drag.cur.x) / GRID;
        const x1 = Math.max(drag.start.x, drag.cur.x) / GRID;
        const y0 = Math.min(drag.start.y, drag.cur.y) / GRID;
        const y1 = Math.max(drag.start.y, drag.cur.y) / GRID;
        const hit = nodes
          .filter((n) => {
            const g = geoms.get(n.id)!;
            return n.x < x1 && n.x + g.w > x0 && n.y < y1 && n.y + g.h > y0;
          })
          .map((n) => n.id);
        dispatch({ type: 'SELECT', selection: { nodes: [...new Set([...(drag.additive ? selection.nodes : []), ...hit])], wires: [] } });
        // The Select area tool is one-shot: afterwards dragging pans again and dragging a selected part moves the whole group.
        if (drag.viaTool) setSelectTool(false);
        break;
      }
      case 'wire': {
        // A tap on a pin that never moved is a tap on its part. Pins have large
        // touch targets that overlap the part body, so this keeps switches tappable.
        if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 6) {
          const id = drag.from.node;
          dispatch({ type: 'SELECT', selection: { nodes: [id], wires: [] } });
          if (nodeById.get(id)?.kind === 'INPUT') onToggleInput(id);
          break;
        }
        const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-pin]');
        if (el) {
          const end: PinEnd = { node: el.getAttribute('data-node')!, pin: Number(el.getAttribute('data-index')), dir: el.getAttribute('data-pin') as 'in' | 'out' };
          if (end.dir !== drag.from.dir) {
            const [out, inp] = drag.from.dir === 'out' ? [drag.from, end] : [end, drag.from];
            dispatch({ type: 'ADD_WIRE', from: { node: out.node, pin: out.pin }, to: { node: inp.node, pin: inp.pin } });
          }
        }
        break;
      }
    }
    setDrag(null);
  };

  const onPointerCancel = (e: PointerEvent<SVGSVGElement>) => {
    pointers.current.delete(e.pointerId);
    setDrag(null);
  };

  // ---------- drop from palette
  const onDrop = (e: DragEvent) => {
    const raw = e.dataTransfer.getData(DRAG_MIME);
    if (!raw) return;
    e.preventDefault();
    const { kind, icId } = JSON.parse(raw) as { kind: NodeKind; icId?: string };
    const p = toWorld(e.clientX, e.clientY);
    dispatch({ type: 'ADD_NODE', node: makeNode(kind, Math.round(p.x / GRID - 1), Math.round(p.y / GRID - 1), icId) });
  };

  // ---------- render helpers
  const offsetOf = (id: string) => (drag?.mode === 'move' && drag.moved && selNodes.has(id) ? { dx: drag.dx, dy: drag.dy } : { dx: 0, dy: 0 });

  const signals = (n: CircuitNode, g: NodeGeom) => {
    let s = '';
    for (let i = 0; i < g.ins.length; i++) s += sim.inValue(n.id, i);
    s += '|';
    for (let i = 0; i < g.outs.length; i++) s += sim.outValue(n.id, i);
    return s;
  };

  const wireEls: ReactNode[] = [];
  const wireOnEls: ReactNode[] = [];
  for (const w of wires) {
    const a = nodeById.get(w.from.node);
    const b = nodeById.get(w.to.node);
    if (!a || !b) continue;
    const oa = offsetOf(a.id);
    const ob = offsetOf(b.id);
    const d = wirePath(pinPos(a, geoms.get(a.id)!, 'out', w.from.pin, oa.dx, oa.dy), pinPos(b, geoms.get(b.id)!, 'in', w.to.pin, ob.dx, ob.dy));
    const on = sim.outValue(w.from.node, w.from.pin);
    const selected = selWires.has(w.id);
    const el = (
      <g key={w.id} data-wire={w.id} className="wire">
        <path d={d} fill="none" stroke="transparent" strokeWidth={12} />
        {selected && <path d={d} fill="none" stroke={c.select} strokeWidth={7} strokeOpacity={0.55} />}
        <path d={d} fill="none" stroke={on ? c.sigOn : c.sigOff} strokeWidth={on ? 2.75 : 2.25} strokeLinecap="round" />
      </g>
    );
    // Live wires are drawn last so they sit on top of idle ones.
    (on ? wireOnEls : wireEls).push(el);
  }

  let preview: ReactNode = null;
  if (drag?.mode === 'wire') {
    const n = nodeById.get(drag.from.node);
    if (n) {
      const p = pinPos(n, geoms.get(n.id)!, drag.from.dir, drag.from.pin);
      const d = drag.from.dir === 'out' ? wirePath(p, drag.cur) : wirePath(drag.cur, p);
      preview = <path d={d} fill="none" stroke={c.select} strokeWidth={2} strokeDasharray="6 4" pointerEvents="none" />;
    }
  }

  let box: ReactNode = null;
  if (drag?.mode === 'box') {
    box = (
      <rect
        x={Math.min(drag.start.x, drag.cur.x)}
        y={Math.min(drag.start.y, drag.cur.y)}
        width={Math.abs(drag.cur.x - drag.start.x)}
        height={Math.abs(drag.cur.y - drag.start.y)}
        fill={c.select}
        fillOpacity={0.12}
        stroke={c.select}
        strokeWidth={1.5}
        strokeDasharray="6 4"
        vectorEffect="non-scaling-stroke"
        pointerEvents="none"
      />
    );
  }

  const gs = GRID * view.k;
  const dotR = Math.min(1.8, Math.max(1.1, 1.3 * view.k));
  const majorR = Math.min(2.6, Math.max(1.6, 1.9 * view.k));
  const cursor = drag?.mode === 'pan' && drag.moved ? 'cursor-grabbing' : drag?.mode === 'wire' || selectTool ? 'cursor-crosshair' : 'cursor-default';

  return (
    <div className="relative h-full w-full overflow-hidden bg-board" onDragOver={(e) => e.preventDefault()} onDrop={onDrop} data-frame={frame}>
      <svg
        ref={svgRef}
        className={`block h-full w-full touch-none select-none ${cursor}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onContextMenu={(e) => e.preventDefault()}
        role="application"
        aria-label="Circuit canvas"
      >
        <defs>
          {/* Each dot sits in the centre of its tile (tiles are offset by half a cell),
              so it is never clipped by the tile edge and lands exactly on a grid point. */}
          <pattern id="grid-dots" width={gs} height={gs} patternUnits="userSpaceOnUse" x={view.x - gs / 2} y={view.y - gs / 2}>
            <circle cx={gs / 2} cy={gs / 2} r={dotR} fill={c.gridDot} />
          </pattern>
          <pattern id="grid-major" width={gs * 5} height={gs * 5} patternUnits="userSpaceOnUse" x={view.x - gs / 2} y={view.y - gs / 2}>
            <circle cx={gs / 2} cy={gs / 2} r={majorR} fill={c.gridMajor} />
          </pattern>
        </defs>
        {/* When zoomed far out the small dots would turn into noise, so only the every-5th dots remain. */}
        {gs >= 9 && <rect width="100%" height="100%" fill="url(#grid-dots)" />}
        <rect width="100%" height="100%" fill="url(#grid-major)" />
        <g transform={`translate(${view.x},${view.y}) scale(${view.k})`}>
          {wireEls}
          {wireOnEls}
          {nodes.map((n) => {
            const g = geoms.get(n.id)!;
            const o = offsetOf(n.id);
            return (
              <NodeView
                key={n.id}
                node={n}
                geom={g}
                def={n.icId ? icMap.get(n.icId) : undefined}
                signals={signals(n, g)}
                selected={selNodes.has(n.id)}
                dx={o.dx}
                dy={o.dy}
              />
            );
          })}
          {preview}
          {box}
        </g>
      </svg>

      {selectTool && (
        <div className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 rounded-md border border-amber/60 bg-panel/95 px-3 py-1.5 text-[12.5px] whitespace-nowrap text-silk shadow-lg lg:top-3" role="status">
          Drag across the board to select parts. Press Esc to cancel.
        </div>
      )}

      {nodes.length === 0 && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <div className="max-w-sm text-center text-sm leading-relaxed text-muted">
            <p className="mb-1 text-base text-silk">The board is empty</p>
            <p>Add a part from Parts, or open a level and press Load example.</p>
          </div>
        </div>
      )}

      <div className="absolute top-3 right-3 flex items-center gap-1 rounded-md border border-line bg-panel/90 p-1 text-xs text-muted lg:top-auto lg:bottom-3">
        <Tip item={BOARD_HELP.selectArea}>
          <button
            className={selectTool ? 'rounded bg-amber px-1.5 py-0.5 font-medium text-(--accent-ink) pointer-coarse:min-h-9 pointer-coarse:px-2' : 'btn-ghost'}
            onClick={() => setSelectTool((v) => !v)}
            aria-pressed={selectTool}
          >
            Select area
          </button>
        </Tip>
        <span className="h-4 w-px bg-line" />
        <button className="btn-ghost" onClick={() => zoomBy(1 / 1.2)} aria-label="Zoom out">−</button>
        <Tip item={BOARD_HELP.zoom}>
          <ZoomInput k={view.k} onSet={zoomTo} />
        </Tip>
        <button className="btn-ghost" onClick={() => zoomBy(1.2)} aria-label="Zoom in">+</button>
        <Tip item={BOARD_HELP.fit}>
          <button className="btn-ghost" onClick={fit}>Fit</button>
        </Tip>
      </div>
    </div>
  );
}

const ZOOM_PRESETS = [25, 50, 75, 100, 150, 200, 300];

/** Zoom level you can type into. Shows the live value until you start editing. */
function ZoomInput({ k, onSet, ...rest }: { k: number; onSet: (k: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? `${Math.round(k * 100)}%`;
  const commit = () => {
    if (draft === null) return;
    const n = parseFloat(draft.replace('%', ''));
    if (Number.isFinite(n)) onSet(n / 100);
    setDraft(null);
  };
  return (
    <>
      <input
        {...rest}
        data-zoom
        className="w-14 rounded border border-transparent bg-transparent px-1 py-0.5 text-center text-xs text-silk tabular-nums outline-none hover:border-line focus:border-amber/70 focus:bg-panel-2 pointer-coarse:min-h-9"
        value={shown}
        inputMode="numeric"
        list="zoom-presets"
        aria-label={`Zoom level, ${MIN_ZOOM * 100}% to ${MAX_ZOOM * 100}%`}
        onFocus={(e) => {
          setDraft(String(Math.round(k * 100)));
          requestAnimationFrame(() => e.target.select());
        }}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
          if (e.key === 'Escape') {
            setDraft(null);
            requestAnimationFrame(() => (e.target as HTMLInputElement).blur());
          }
        }}
      />
      <datalist id="zoom-presets">
        {ZOOM_PRESETS.map((z) => (
          <option key={z} value={z} />
        ))}
      </datalist>
    </>
  );
}
