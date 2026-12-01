import { DEFAULT_CLOCK_PERIOD } from '../sim/components';
import { uid } from '../sim/icTools';
import type { CircuitNode, NodeKind } from '../sim/types';

/** dataTransfer type used when dragging a part from the palette onto the board. */
export const DRAG_MIME = 'application/x-logic-part';

/** Create a fresh part with sensible defaults. */
export function makeNode(kind: NodeKind, x: number, y: number, icId?: string): CircuitNode {
  const node: CircuitNode = { id: uid(), kind, x, y };
  if (kind === 'INPUT') node.value = 0;
  if (kind === 'CLOCK') node.period = DEFAULT_CLOCK_PERIOD;
  if (kind === 'NOTE') node.text = 'Edit this note in the inspector';
  if (kind === 'IC') node.icId = icId;
  return node;
}
