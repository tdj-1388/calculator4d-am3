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
}

let active: { rowId: string; handle: FieldHandle } | null = null;

export function activateField(rowId: string, handle: FieldHandle) {
  active = { rowId, handle };
}
export function deactivateField(rowId: string) {
  if (active?.rowId === rowId) active = null;
}
export function activeField() {
  return active;
}
