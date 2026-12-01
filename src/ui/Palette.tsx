import { useMemo, useState, type ReactNode } from 'react';
import { BASIC_PALETTE } from '../sim/components';
import { chipUsage } from '../sim/icTools';
import type { CircuitNode, ICDef, NodeKind, Project } from '../sim/types';
import { DRAG_MIME } from '../canvas/parts';
import { GRID, nodeGeom } from '../canvas/geometry';
import { NodeView } from '../canvas/NodeView';
import { DrawerClose } from './DrawerClose';

interface Props {
  project: Project;
  onAdd: (kind: NodeKind, icId?: string) => void;
  onDeleteChip: (id: string) => void;
  onRenameChip: (id: string, name: string) => void;
  className?: string;
  onClose?: () => void;
}

/** A tiny rendering of the real part, so the palette matches the board exactly. */
function Preview({ node, ics }: { node: CircuitNode; ics: ICDef[] }) {
  const lookup = (id: string) => ics.find((d) => d.id === id);
  const g = nodeGeom(node, lookup);
  const W = g.w * GRID;
  const H = g.h * GRID;
  const pad = 6;
  return (
    <svg viewBox={`${-pad} ${-pad} ${W + pad * 2} ${H + pad * 2}`} className="h-8 w-12 shrink-0" aria-hidden>
      <NodeView node={{ ...node, label: undefined }} geom={g} def={node.icId ? lookup(node.icId) : undefined} signals="|" selected={false} dx={0} dy={0} />
    </svg>
  );
}

function Item({ title, hint, node, ics, onAdd, children }: { title: string; hint: string; node: CircuitNode; ics: ICDef[]; onAdd: () => void; children?: ReactNode }) {
  return (
    <li className="group">
      <div
        draggable
        onDragStart={(e) => {
          e.dataTransfer.setData(DRAG_MIME, JSON.stringify({ kind: node.kind, icId: node.icId }));
          e.dataTransfer.effectAllowed = 'copy';
        }}
        className="flex cursor-grab items-center gap-2 rounded-md px-2 py-1.5 hover:bg-panel-2 active:cursor-grabbing"
        title={`${hint}. Drag onto the board, or click to add.`}
      >
        <button className="flex min-w-0 flex-1 items-center gap-2 text-left" onClick={onAdd}>
          <Preview node={node} ics={ics} />
          <span className="min-w-0">
            <span className="block truncate text-[13px] text-silk">{title}</span>
            <span className="block truncate text-[11px] text-muted">{hint}</span>
          </span>
        </button>
        {children}
      </div>
    </li>
  );
}

export function Palette({ project, onAdd, onDeleteChip, onRenameChip, className = '', onClose }: Props) {
  const [renaming, setRenaming] = useState<string | null>(null);
  const basics = useMemo(
    () => BASIC_PALETTE.filter((p) => p.kind !== 'NOTE').map((p) => ({ ...p, node: { id: 'p', kind: p.kind, x: 0, y: 0, value: 0 } as CircuitNode })),
    [],
  );
  const note = BASIC_PALETTE.find((p) => p.kind === 'NOTE')!;

  return (
    <aside className={`flex w-60 shrink-0 flex-col overflow-y-auto border-r border-line bg-panel ${className}`}>
      <section className="p-3">
        <div className="mb-2 flex items-center px-2">
          <h2 className="text-xs font-semibold text-muted">Parts</h2>
          <DrawerClose onClose={onClose} label="Close parts" />
        </div>
        <ul>
          {basics.map((p) => (
            <Item key={p.kind} title={p.name} hint={p.hint} node={p.node} ics={project.ics} onAdd={() => onAdd(p.kind)} />
          ))}
        </ul>
        <button className="mt-1 w-full rounded-md px-2 py-1.5 text-left text-[13px] text-muted hover:bg-panel-2 hover:text-silk" onClick={() => onAdd('NOTE')} title={note.hint}>
          + Add a text note
        </button>
      </section>

      <section className="border-t border-line p-3">
        <h2 className="mb-2 px-2 text-xs font-semibold text-muted">Your chips</h2>
        {project.ics.length === 0 ? (
          <p className="px-2 text-[12px] leading-relaxed text-muted">
            Build something with switches as inputs and LEDs as outputs, select it, then press Package as chip. It will appear here, ready to reuse.
          </p>
        ) : (
          <ul>
            {project.ics.map((d) => (
              <Item
                key={d.id}
                title={d.name}
                hint={`${d.inputIds.length} in, ${d.outputIds.length} out`}
                node={{ id: 'p', kind: 'IC', icId: d.id, x: 0, y: 0 }}
                ics={project.ics}
                onAdd={() => onAdd('IC', d.id)}
              >
                {renaming === d.id ? (
                  <input
                    autoFocus
                    defaultValue={d.name}
                    className="field w-24 py-0.5 text-xs"
                    onBlur={(e) => {
                      if (e.target.value.trim()) onRenameChip(d.id, e.target.value.trim());
                      setRenaming(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                      if (e.key === 'Escape') setRenaming(null);
                    }}
                  />
                ) : (
                  <span className="hidden gap-0.5 group-focus-within:flex group-hover:flex pointer-coarse:flex">
                    <button className="btn-ghost text-[11px]" onClick={() => setRenaming(d.id)} aria-label={`Rename ${d.name}`}>
                      Rename
                    </button>
                    <button
                      className="btn-ghost text-[11px] hover:text-red-300"
                      aria-label={`Delete ${d.name}`}
                      onClick={() => {
                        const used = chipUsage(project, d.id);
                        if (used) alert(`“${d.name}” can’t be deleted because ${used}. Remove those first.`);
                        else onDeleteChip(d.id);
                      }}
                    >
                      Delete
                    </button>
                  </span>
                )}
              </Item>
            ))}
          </ul>
        )}
      </section>
    </aside>
  );
}
