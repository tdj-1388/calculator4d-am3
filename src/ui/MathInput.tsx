import { useEffect, useRef, useState } from 'react';
import type { MathfieldElement } from 'mathlive';
import { fromLatex, parseRow, rowToLatex } from '@core/expr';
import { activateField, registerField, releaseField, unregisterField } from './fieldRegistry';

interface Props {
  rowId: string;
  source: string;
  /** Names of user-defined functions (so `f(x)` renders as a call). */
  functions: ReadonlySet<string>;
  ariaLabel: string;
  placeholder?: string;
  onChange: (ascii: string) => void;
}

const squash = (s: string) => s.replace(/\s+/g, '');

/**
 * Typeset formula input (MathLive, loaded lazily on first use). The canonical value stays the ASCII
 * `source`: field edits are converted with `fromLatex`; external changes (e.g. dragging a point) are
 * rendered with `rowToLatex`.
 */
export function MathInput({ rowId, source, functions, ariaLabel, placeholder, onChange }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const field = useRef<MathfieldElement | null>(null);
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  });
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void import('mathlive').then(({ MathfieldElement }) => {
      if (cancelled || !host.current) return;
      MathfieldElement.fontsDirectory = `${import.meta.env.BASE_URL}mathlive/fonts`;
      MathfieldElement.soundsDirectory = null;
      const mf = new MathfieldElement();
      mf.mathVirtualKeyboardPolicy = 'manual';
      mf.setAttribute('aria-label', ariaLabel);
      if (placeholder) mf.placeholder = placeholder;
      mf.addEventListener('input', () => onChangeRef.current(fromLatex(mf.value)));
      mf.addEventListener('focus', () => activateField(rowId));
      mf.addEventListener('blur', () => releaseField(rowId));
      host.current.appendChild(mf);
      registerField(rowId, {
        insert: (k) => {
          mf.insert(k.latex ?? k.text, { focus: true, feedback: false });
        },
        backspace: () => {
          mf.executeCommand('deleteBackward');
          mf.focus();
        },
        move: (dir) => {
          mf.executeCommand(dir < 0 ? 'moveToPreviousChar' : 'moveToNextChar');
          mf.focus();
        },
        focus: () => mf.focus(),
      });
      field.current = mf;
      setReady(true);
    });
    return () => {
      cancelled = true;
      unregisterField(rowId);
      field.current?.remove();
      field.current = null;
    };
    // the field is created once per mounted row
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // external changes of the source (not typed in this field) are re-rendered
  useEffect(() => {
    const mf = field.current;
    if (!ready || !mf) return;
    if (squash(fromLatex(mf.value)) === squash(source)) return;
    if (mf.hasFocus()) return;
    const r = parseRow(source, { functions });
    // an unparsable source is shown as typed (never silently blanked)
    mf.value = r.ok ? rowToLatex(r.value) : source;
  }, [source, functions, ready]);

  return <div ref={host} className="mathinput" data-ready={ready} />;
}
