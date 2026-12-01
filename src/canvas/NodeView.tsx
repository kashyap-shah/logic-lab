import { memo, type ReactNode } from 'react';
import type { CircuitNode, GateKind, ICDef } from '../sim/types';
import { GRID, noteLines, type NodeGeom } from './geometry';
import { useBoardColors, type BoardColors } from './theme';

interface Props {
  node: CircuitNode;
  geom: NodeGeom;
  def?: ICDef;
  /** Pin values encoded as "inputs|outputs", e.g. "01|1". A string keeps memo cheap. */
  signals: string;
  selected: boolean;
  dx: number;
  dy: number;
}

function gateShape(kind: GateKind, W: number, H: number) {
  const inverted = kind === 'NAND' || kind === 'NOR' || kind === 'NOT';
  const x0 = 10;
  const bodyRight = W - 6 - (inverted ? 8 : 0);
  const top = 1;
  const bot = H - 1;
  const mid = H / 2;
  let body = '';
  let extra = '';
  switch (kind) {
    case 'AND':
    case 'NAND': {
      const rx = Math.min(bodyRight - x0 - 6, H / 2);
      const sx = bodyRight - rx;
      body = `M${x0},${top} H${sx} A${rx},${mid - top} 0 0 1 ${sx},${bot} H${x0} Z`;
      break;
    }
    case 'OR':
    case 'NOR':
    case 'XOR': {
      const l = kind === 'XOR' ? x0 + 5 : x0;
      const c = l + (bodyRight - l) * 0.6;
      body = `M${l - 2},${top} Q${c},${top} ${bodyRight},${mid} Q${c},${bot} ${l - 2},${bot} Q${l + 8},${mid} ${l - 2},${top} Z`;
      if (kind === 'XOR') extra = `M${x0 - 4},${top} Q${x0 + 4},${mid} ${x0 - 4},${bot}`;
      break;
    }
    case 'NOT':
      body = `M${x0},${top + 3} L${bodyRight},${mid} L${x0},${bot - 3} Z`;
      break;
  }
  return { body, extra, inverted, bodyRight };
}

function Pins({ geom, ins, outs, node, c }: { geom: NodeGeom; ins: number[]; outs: number[]; node: string; c: BoardColors }) {
  const sig = (v: number) => (v ? c.sigOn : c.sigOff);
  return (
    <>
      {geom.ins.map((p, i) => (
        <g key={`i${i}`} className="pin" data-pin="in" data-node={node} data-index={i}>
          <circle className="pin-hit" cx={p.x * GRID} cy={p.y * GRID} r={8} fill="transparent" />
          <circle className="pin-dot" cx={p.x * GRID} cy={p.y * GRID} r={3.5} fill={sig(ins[i])} stroke={c.body} strokeWidth={1.5} />
        </g>
      ))}
      {geom.outs.map((p, i) => (
        <g key={`o${i}`} className="pin" data-pin="out" data-node={node} data-index={i}>
          <circle className="pin-hit" cx={p.x * GRID} cy={p.y * GRID} r={8} fill="transparent" />
          <circle className="pin-dot" cx={p.x * GRID} cy={p.y * GRID} r={3.5} fill={sig(outs[i])} stroke={c.body} strokeWidth={1.5} />
        </g>
      ))}
    </>
  );
}

function NodeViewInner({ node, geom, def, signals, selected, dx, dy }: Props) {
  const c = useBoardColors();
  const sig = (v: number) => (v ? c.sigOn : c.sigOff);
  const [inStr = '', outStr = ''] = signals.split('|');
  const ins = [...inStr].map(Number);
  const outs = [...outStr].map(Number);
  const W = geom.w * GRID;
  const H = geom.h * GRID;
  const tx = (node.x + dx) * GRID;
  const ty = (node.y + dy) * GRID;
  const label = node.label;
  let content: ReactNode = null;
  let title: string | undefined = label;
  let titleColor = c.muted;

  switch (node.kind) {
    case 'INPUT': {
      const on = node.value ? 1 : 0;
      content = (
        <g className="cursor-pointer">
          <line x1={W - 6} y1={H / 2} x2={W} y2={H / 2} stroke={sig(on)} strokeWidth={2.5} />
          <rect x={1} y={1} width={W - 6} height={H - 2} rx={7} fill={on ? c.switchOnFill : c.body} stroke={on ? c.sigOn : c.bodyEdge} strokeWidth={1.5} />
          <rect x={9} y={on ? 6 : H / 2} width={W - 22} height={H / 2 - 6} rx={3} fill={on ? c.sigOn : c.knobOff} />
          <text x={(W - 6) / 2 + 1} y={on ? H - 8 : 15} textAnchor="middle" fontSize={10} fontWeight={700} fill={on ? c.sigOn : c.muted}>
            {on}
          </text>
        </g>
      );
      break;
    }
    case 'OUTPUT': {
      const on = ins[0] ?? 0;
      content = (
        <g>
          <line x1={0} y1={H / 2} x2={8} y2={H / 2} stroke={sig(on)} strokeWidth={2.5} />
          <circle cx={W / 2 + 2} cy={H / 2} r={13} fill={on ? c.sigOn : c.ledOff} stroke={on ? c.ledOnEdge : c.bodyEdge} strokeWidth={1.5} className={on ? 'led-on' : undefined} />
          <circle cx={W / 2 - 2} cy={H / 2 - 4} r={3.5} fill={c.ledShine} opacity={on ? 0.55 : 0.3} />
        </g>
      );
      break;
    }
    case 'CLOCK': {
      const on = outs[0] ?? 0;
      const wave = `M10,${H - 12} h8 v-16 h8 v16 h8 v-16 h8`;
      content = (
        <g>
          <line x1={W - 6} y1={H / 2} x2={W} y2={H / 2} stroke={sig(on)} strokeWidth={2.5} />
          <rect x={1} y={1} width={W - 7} height={H - 2} rx={5} fill={c.body} stroke={on ? c.sigOn : c.bodyEdge} strokeWidth={1.5} />
          <path d={wave} fill="none" stroke={on ? c.sigOn : c.muted} strokeWidth={2} strokeLinejoin="round" />
        </g>
      );
      title = label ?? `${(node.period ?? 1000) / 1000}s clock`;
      break;
    }
    case 'NOTE': {
      const lines = noteLines(node);
      content = (
        <text x={2} y={13} fontSize={12.5} fill={c.muted} className="select-none">
          {lines.map((l, i) => (
            <tspan key={i} x={2} dy={i === 0 ? 0 : 18} fontWeight={i === 0 && lines.length > 1 ? 600 : 400} fill={i === 0 && lines.length > 1 ? c.symbol : c.muted}>
              {l}
            </tspan>
          ))}
        </text>
      );
      title = undefined;
      break;
    }
    case 'IC': {
      const color = def?.color ?? '#ef4444';
      title = label && def ? `${label} (${def.name})` : (def?.name ?? 'Missing chip');
      titleColor = color;
      content = (
        <g>
          {geom.ins.map((p, i) => (
            <line key={`a${i}`} x1={0} y1={p.y * GRID} x2={6} y2={p.y * GRID} stroke={sig(ins[i])} strokeWidth={2.5} />
          ))}
          {geom.outs.map((p, i) => (
            <line key={`b${i}`} x1={W - 6} y1={p.y * GRID} x2={W} y2={p.y * GRID} stroke={sig(outs[i])} strokeWidth={2.5} />
          ))}
          <rect x={6} y={0} width={W - 12} height={H} rx={4} fill={c.body} stroke={c.bodyEdge} strokeWidth={1.5} />
          <rect x={6} y={0} width={4} height={H} rx={2} fill={color} />
          <path d={`M${W / 2 - 6},0 a6,6 0 0 0 12,0`} fill={c.notch} stroke={c.bodyEdge} />
          {def?.inputNames.map((n, i) => (
            <text key={`in${i}`} x={14} y={geom.ins[i].y * GRID + 3.5} fontSize={10} fill={c.symbol}>
              {n}
            </text>
          ))}
          {def?.outputNames.map((n, i) => (
            <text key={`on${i}`} x={W - 10} y={geom.outs[i].y * GRID + 3.5} fontSize={10} fill={c.symbol} textAnchor="end">
              {n}
            </text>
          ))}
        </g>
      );
      break;
    }
    default: {
      const kind = node.kind as GateKind;
      const shape = gateShape(kind, W, H);
      const out = outs[0] ?? 0;
      content = (
        <g>
          {geom.ins.map((p, i) => (
            <line key={i} x1={0} y1={p.y * GRID} x2={16} y2={p.y * GRID} stroke={sig(ins[i])} strokeWidth={2.5} />
          ))}
          <line x1={shape.bodyRight} y1={H / 2} x2={W} y2={H / 2} stroke={sig(out)} strokeWidth={2.5} />
          <path d={shape.body} fill={c.body} stroke={c.symbol} strokeWidth={1.6} strokeLinejoin="round" />
          {shape.extra && <path d={shape.extra} fill="none" stroke={c.symbol} strokeWidth={1.6} />}
          {shape.inverted && <circle cx={shape.bodyRight + 4} cy={H / 2} r={4} fill={c.body} stroke={c.symbol} strokeWidth={1.6} />}
          <text x={kind === 'NOT' ? 15 : (shape.bodyRight + 14) / 2 + (kind === 'XOR' ? 3 : 0)} y={H / 2 + 3} fontSize={kind === 'NOT' ? 7 : 8} fontWeight={600} fill={c.muted} textAnchor={kind === 'NOT' ? 'start' : 'middle'} className="select-none">
            {kind}
          </text>
        </g>
      );
    }
  }

  return (
    <g transform={`translate(${tx},${ty})`} data-node={node.id} className="node">
      {selected && (
        <rect x={-5} y={-5} width={W + 10} height={H + 10} rx={6} fill="none" stroke={c.select} strokeWidth={1.75} strokeDasharray="5 3" vectorEffect="non-scaling-stroke" />
      )}
      {/* Invisible body hit area so the whole footprint is draggable. */}
      <rect x={0} y={0} width={W} height={H} fill="transparent" />
      {content}
      {title && (
        <text x={node.kind === 'IC' ? 6 : W / 2} y={-6} fontSize={11} fill={titleColor} textAnchor={node.kind === 'IC' ? 'start' : 'middle'} fontWeight={node.kind === 'IC' ? 600 : 500} className="select-none">
          {title}
        </text>
      )}
      <Pins geom={geom} ins={ins} outs={outs} node={node.id} c={c} />
    </g>
  );
}

export const NodeView = memo(NodeViewInner);
