import { useState, type Dispatch, type ReactNode } from 'react';
import { clampInputs } from '../sim/components';
import { extractSubcircuit } from '../sim/icTools';
import type { CircuitNode, Project } from '../sim/types';
import type { Action, Selection } from '../state/editor';

interface Props {
  project: Project;
  selection: Selection;
  dispatch: Dispatch<Action>;
  onPackage: () => void;
  onToggleInput: (id: string) => void;
}

const KIND_NAMES: Record<string, string> = {
  INPUT: 'Switch',
  OUTPUT: 'LED',
  CLOCK: 'Clock',
  NOTE: 'Note',
  IC: 'Chip',
};

/** Text field that commits on blur or Enter, so typing doesn't flood the undo history. */
function CommitField({ value, onCommit, multiline, placeholder }: { value: string; onCommit: (v: string) => void; multiline?: boolean; placeholder?: string }) {
  // The parent keys this field by `value`, so outside changes (undo) reset it.
  const [v, setV] = useState(value);
  const commit = () => v !== value && onCommit(v);
  return multiline ? (
    <textarea className="field min-h-20 w-full resize-y" value={v} onChange={(e) => setV(e.target.value)} onBlur={commit} placeholder={placeholder} />
  ) : (
    <input
      className="field w-full"
      value={v}
      placeholder={placeholder}
      onChange={(e) => setV(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
    />
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] text-muted">{label}</span>
      {children}
    </label>
  );
}

function NodeFields({ node, project, dispatch, onToggleInput }: { node: CircuitNode; project: Project; dispatch: Dispatch<Action>; onToggleInput: (id: string) => void }) {
  const update = (patch: Partial<CircuitNode>, structural = false) => dispatch({ type: 'UPDATE_NODE', id: node.id, patch, structural });
  const def = node.icId ? project.ics.find((d) => d.id === node.icId) : undefined;
  const isMultiGate = ['AND', 'OR', 'NAND', 'NOR', 'XOR'].includes(node.kind);

  return (
    <div className="space-y-3">
      {node.kind === 'NOTE' ? (
        <Row label="Text">
          <CommitField key={node.text ?? ''} multiline value={node.text ?? ''} onCommit={(text) => update({ text })} />
        </Row>
      ) : (
        <Row label={node.kind === 'INPUT' || node.kind === 'OUTPUT' ? 'Label (becomes the pin name when packaged)' : 'Label'}>
          <CommitField key={node.label ?? ''} value={node.label ?? ''} placeholder="Optional" onCommit={(label) => update({ label: label || undefined })} />
        </Row>
      )}

      {node.kind === 'INPUT' && (
        <button className="btn w-full" onClick={() => onToggleInput(node.id)}>
          Flip to {node.value ? 0 : 1}
        </button>
      )}

      {node.kind === 'CLOCK' && (
        <Row label="Period (one full on/off cycle)">
          <select className="field w-full" value={node.period ?? 1000} onChange={(e) => update({ period: Number(e.target.value) }, true)}>
            {[100, 250, 500, 800, 1000, 2000, 4000].map((ms) => (
              <option key={ms} value={ms}>
                {ms < 1000 ? `${ms} ms` : `${ms / 1000} s`}
              </option>
            ))}
          </select>
        </Row>
      )}

      {isMultiGate && (
        <Row label="Inputs">
          <div className="flex items-center gap-2">
            <button className="btn px-2.5" onClick={() => update({ inputs: clampInputs((node.inputs ?? 2) - 1) }, true)} aria-label="Fewer inputs">
              −
            </button>
            <span className="w-6 text-center tabular-nums text-silk">{clampInputs(node.inputs)}</span>
            <button className="btn px-2.5" onClick={() => update({ inputs: clampInputs((node.inputs ?? 2) + 1) }, true)} aria-label="More inputs">
              +
            </button>
          </div>
        </Row>
      )}

      {node.kind === 'IC' && def && (
        <div className="space-y-2">
          <p className="text-[12px] leading-relaxed text-muted">
            {def.inputIds.length} inputs ({def.inputNames.join(', ')}) and {def.outputIds.length} outputs ({def.outputNames.join(', ')}).
          </p>
          <button className="btn w-full" onClick={() => dispatch({ type: 'UNPACK_IC', id: node.id })} title="Replace the chip with the parts inside it">
            Unpack to see inside
          </button>
        </div>
      )}
    </div>
  );
}

export function Inspector({ project, selection, dispatch, onPackage, onToggleInput }: Props) {
  const { nodes, wires } = selection;
  if (!nodes.length && !wires.length) return null;
  const single = nodes.length === 1 && !wires.length ? project.circuit.nodes.find((n) => n.id === nodes[0]) : undefined;
  const def = single?.icId ? project.ics.find((d) => d.id === single.icId) : undefined;

  let title: string;
  if (single) title = single.kind === 'IC' ? (def?.name ?? 'Chip') : (KIND_NAMES[single.kind] ?? `${single.kind} gate`);
  else if (nodes.length) title = `${nodes.length} parts${wires.length ? ` and ${wires.length} wires` : ''} selected`;
  else title = wires.length === 1 ? 'Wire' : `${wires.length} wires selected`;

  return (
    <div className="absolute inset-x-2 bottom-2 max-h-[55%] overflow-y-auto rounded-lg border border-line bg-panel/95 p-3 shadow-xl shadow-black/30 backdrop-blur sm:inset-x-auto sm:bottom-3 sm:left-3 sm:w-64">
      <h2 className="mb-3 text-[13px] font-semibold text-silk">{title}</h2>
      {single && <NodeFields key={single.id} node={single} project={project} dispatch={dispatch} onToggleInput={onToggleInput} />}
      {nodes.length > 1 && (
        <button className="btn-primary mb-2 w-full" onClick={onPackage}>
          Package selection as chip
        </button>
      )}
      <div className="mt-3 flex gap-2">
        {nodes.length > 0 && (
          <button
            className="btn flex-1"
            onClick={() => dispatch({ type: 'PASTE', clip: extractSubcircuit(project.circuit, new Set(nodes)) })}
            title="Ctrl+D"
          >
            Duplicate
          </button>
        )}
        <button className="btn-danger flex-1" onClick={() => dispatch({ type: 'DELETE_SELECTION' })} title="Delete or Backspace">
          Delete
        </button>
      </div>
    </div>
  );
}
