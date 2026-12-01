import { useEffect, useMemo, useRef, useState } from 'react';
import { packageSelection } from '../sim/icTools';
import type { ICDef, Project } from '../sim/types';

const COLORS = ['#5fb3c9', '#e0a84f', '#9c8ce0', '#e07a8c', '#7cc47f', '#d9d26a'];

interface Props {
  project: Project;
  selected: string[];
  onCancel: () => void;
  onCreate: (def: ICDef, replaceSelection: boolean) => void;
}

export function PackageDialog({ project, selected, onCancel, onCreate }: Props) {
  const [name, setName] = useState('');
  const [color, setColor] = useState(COLORS[project.ics.length % COLORS.length]);
  const [replace, setReplace] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    dialogRef.current?.showModal();
  }, []);

  // Preview the pins live so the user sees what the chip will look like.
  const preview = useMemo(() => packageSelection(project, selected, name || 'preview', color), [project, selected, name, color]);
  const scope = selected.length ? `${selected.length} selected parts` : 'the whole board';

  const submit = () => {
    const r = packageSelection(project, selected, name, color);
    if (r.def) onCreate(r.def, replace && selected.length > 0);
  };

  return (
    <dialog
      ref={dialogRef}
      onClose={onCancel}
      className="m-auto w-[26rem] max-w-[calc(100vw-1.5rem)] rounded-xl border border-line bg-panel p-0 text-silk shadow-2xl shadow-black/50 backdrop:bg-black/50"
    >
      <form
        method="dialog"
        className="space-y-4 p-5"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div>
          <h2 className="text-base font-semibold">Package as chip</h2>
          <p className="mt-1 text-[13px] leading-relaxed text-muted">
            Packages {scope}. Switches become input pins and LEDs become output pins, ordered top to bottom. Their labels become the pin names.
          </p>
        </div>

        <label className="block">
          <span className="mb-1 block text-xs text-muted">Chip name</span>
          <input autoFocus className="field w-full" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Half Adder" />
        </label>

        <fieldset>
          <legend className="mb-1 text-xs text-muted">Colour</legend>
          <div className="flex gap-2">
            {COLORS.map((c) => (
              <button
                type="button"
                key={c}
                onClick={() => setColor(c)}
                className={`h-6 w-6 rounded-full ring-offset-2 ring-offset-panel ${color === c ? 'ring-2 ring-silk' : ''}`}
                style={{ background: c }}
                aria-label={`Colour ${c}`}
                aria-pressed={color === c}
              />
            ))}
          </div>
        </fieldset>

        {preview.def ? (
          <div className="grid grid-cols-2 gap-3 rounded-lg border border-line bg-panel-2 p-3 text-[12px]">
            <div>
              <div className="mb-1 text-muted">Inputs</div>
              {preview.def.inputNames.map((n, i) => <div key={i}>{n}</div>)}
              {preview.def.inputNames.length === 0 && <div className="text-muted">none</div>}
            </div>
            <div>
              <div className="mb-1 text-muted">Outputs</div>
              {preview.def.outputNames.map((n, i) => <div key={i}>{n}</div>)}
              {preview.def.outputNames.length === 0 && <div className="text-muted">none</div>}
            </div>
          </div>
        ) : (
          <p className="rounded-lg border border-amber/40 bg-amber/10 p-3 text-[13px] text-amber">{preview.error}</p>
        )}

        {selected.length > 0 && (
          <label className="flex items-center gap-2 text-[13px]">
            <input type="checkbox" checked={replace} onChange={(e) => setReplace(e.target.checked)} className="accent-amber" />
            Replace the selected parts with the new chip
          </label>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className="btn" onClick={() => dialogRef.current?.close()}>
            Cancel
          </button>
          <button type="submit" className="btn-primary" disabled={!preview.def || !name.trim()}>
            Create chip
          </button>
        </div>
      </form>
    </dialog>
  );
}
