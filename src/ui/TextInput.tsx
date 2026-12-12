import { useEffect, useRef } from 'react';
import { useMemo } from 'react';
import {
  activateField,
  registerField,
  releaseField,
  unregisterField,
  type FieldHandle,
  type KeyInsert,
} from './fieldRegistry';

interface Props {
  rowId: string;
  value: string;
  onChange: (v: string) => void;
}

/** Plain ASCII input that registers itself with the keypad when focused. */
export function TextInput({ rowId, value, onChange }: Props) {
  const ref = useRef<HTMLInputElement>(null);
  const latest = useRef({ value, onChange });
  useEffect(() => {
    latest.current = { value, onChange };
  });
  const pendingCaret = useRef<number | null>(null);

  useEffect(() => {
    if (pendingCaret.current !== null && ref.current) {
      ref.current.setSelectionRange(pendingCaret.current, pendingCaret.current);
      pendingCaret.current = null;
    }
  }, [value]);

  const handle: FieldHandle = useMemo(
    () => ({
      insert: (k: KeyInsert) => {
        const el = ref.current;
        if (!el) return;
        const { value: v, onChange: change } = latest.current;
        const s = el.selectionStart ?? v.length;
        const e = el.selectionEnd ?? v.length;
        pendingCaret.current = s + k.text.length - (k.back ?? 0);
        change(v.slice(0, s) + k.text + v.slice(e));
        el.focus();
      },
      backspace: () => {
        const el = ref.current;
        if (!el) return;
        const { value: v, onChange: change } = latest.current;
        const s = el.selectionStart ?? v.length;
        const e = el.selectionEnd ?? v.length;
        if (s !== e) {
          pendingCaret.current = s;
          change(v.slice(0, s) + v.slice(e));
        } else if (s > 0) {
          pendingCaret.current = s - 1;
          change(v.slice(0, s - 1) + v.slice(s));
        }
        el.focus();
      },
      move: (dir) => {
        const el = ref.current;
        if (!el) return;
        const p = Math.max(0, Math.min(el.value.length, (el.selectionStart ?? 0) + dir));
        el.setSelectionRange(p, p);
        el.focus();
      },
      focus: () => ref.current?.focus(),
    }),
    [],
  );

  useEffect(() => {
    registerField(rowId, handle);
    return () => unregisterField(rowId);
  }, [rowId, handle]);

  return (
    <input
      ref={ref}
      className="row__input"
      aria-label="Espressione"
      spellCheck={false}
      autoComplete="off"
      value={value}
      placeholder="es. f(x,y)=x^2-y^2"
      onFocus={() => activateField(rowId)}
      onBlur={() => releaseField(rowId)}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}
