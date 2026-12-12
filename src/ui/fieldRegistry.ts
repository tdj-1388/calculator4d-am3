/**
 * The input field that currently owns the caret, so the on-screen keypad can type into it.
 * Fields (MathLive or plain text) register a handle when focused and unregister when unmounted.
 */
export interface KeyInsert {
  /** ASCII for the text field. */
  text: string;
  /** LaTeX for the math field (`#?` = placeholder). Falls back to `text`. */
  latex?: string;
  /** Move the caret this many characters back after inserting (e.g. into `sin()`). */
  back?: number;
}

export interface FieldHandle {
  insert: (k: KeyInsert) => void;
  backspace: () => void;
  move: (dir: -1 | 1) => void;
  focus: () => void;
}

const fields = new Map<string, FieldHandle>();
let lastRow: string | null = null;
let focused: string | null = null;
let pendingFocus: string | null = null;

/** A field registers when mounted, so the keypad can type into a row that has no caret yet. */
export function registerField(rowId: string, handle: FieldHandle) {
  fields.set(rowId, handle);
  if (pendingFocus === rowId) {
    pendingFocus = null;
    handle.focus();
  }
}
export function unregisterField(rowId: string) {
  fields.delete(rowId);
  if (lastRow === rowId) lastRow = null;
  if (focused === rowId) focused = null;
}
export function activateField(rowId: string) {
  lastRow = rowId;
  focused = rowId;
}
/** The field loses the caret (the keypad keeps typing into the last used row). */
export function releaseField(rowId: string) {
  if (focused === rowId) focused = null;
}
/** Esc: forget the selected row. */
export function clearSelection() {
  lastRow = null;
  focused = null;
}
/** Focus the field of this row now, or as soon as it mounts. */
export function focusRow(rowId: string) {
  lastRow = rowId;
  focused = rowId;
  const h = fields.get(rowId);
  if (h) h.focus();
  else pendingFocus = rowId;
}
/** Row the keypad types into: focused one, else the last one used, else `fallback`. */
export function targetField(fallback: string): { rowId: string; handle: FieldHandle } | null {
  const rowId = focused ?? lastRow ?? fallback;
  const handle = fields.get(rowId);
  return handle ? { rowId, handle } : null;
}
