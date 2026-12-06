import { useState } from 'react';
import { useStore } from '@state/store';
import { activeField } from './fieldRegistry';
import { COORD_TABS, DIGITS, FUNCTIONS, OPERATORS, PARAMS, type Key } from './keys';
import './Keypad.css';

/**
 * On-screen keypad. The coordinate tab says which system the user works in: coordinate keys
 * (ρ, θ, φ) mark the row with that system, so `rho = 2` is a sphere on the spherical tab and a
 * cylinder on the cylindrical one.
 */
export function Keypad() {
  const [open, setOpen] = useState(true);
  const tab = useStore((s) => s.coordTab);
  const setTab = useStore((s) => s.setCoordTab);
  const current = COORD_TABS.find((t) => t.id === tab) ?? COORD_TABS[0]!;

  const press = (key: Key) => {
    const st = useStore.getState();
    const target = activeField();
    const rowId = target?.rowId ?? st.rows[st.rows.length - 1]!.id;
    if (target) target.handle.insert(key);
    else {
      // no field focused yet: append to the last row (the field re-renders from the source)
      const row = st.rows.find((r) => r.id === rowId)!;
      st.setSource(rowId, row.source + key.text);
    }
    if (key.coord) st.setRowCoords(rowId, tab);
  };
  const backspace = () => {
    const t = activeField();
    if (t) t.handle.backspace();
    else {
      const st = useStore.getState();
      const last = st.rows[st.rows.length - 1]!;
      st.setSource(last.id, last.source.slice(0, -1));
    }
  };

  const renderKeys = (keys: Key[], cls = '') =>
    keys.map((key) => (
      <button
        key={`${key.label}-${key.text}`}
        type="button"
        className={`key ${cls}`}
        title={key.title}
        onClick={() => press(key)}
      >
        {key.label}
      </button>
    ));

  return (
    <section
      className="keypad"
      aria-label="Tastiera matematica"
      onPointerDown={(e) => e.preventDefault()}
    >
      <button
        type="button"
        className="keypad__toggle"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        onPointerDown={(e) => e.stopPropagation()}
      >
        Tastiera {open ? '▾' : '▸'}
      </button>
      {open && (
        <div className="keypad__body">
          <div className="keypad__tabs" role="tablist" aria-label="Sistema di coordinate">
            {COORD_TABS.map((t) => (
              <button
                key={t.id}
                role="tab"
                aria-selected={t.id === tab}
                type="button"
                className="keypad__tab"
                onClick={() => setTab(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="keypad__hint">{current.hint}</div>
          <div className="keypad__vars">{renderKeys(current.keys, 'key--var')}</div>
          <div className="keypad__grid">
            <div className="keypad__digits">{renderKeys(DIGITS)}</div>
            <div className="keypad__ops">{renderKeys(OPERATORS)}</div>
          </div>
          <div className="keypad__fns">{renderKeys(FUNCTIONS, 'key--fn')}</div>
          <div className="keypad__vars">{renderKeys(PARAMS, 'key--var')}</div>
          <div className="keypad__edit">
            <button
              type="button"
              className="key"
              aria-label="Sposta il cursore a sinistra"
              onClick={() => activeField()?.handle.move(-1)}
            >
              ◀
            </button>
            <button
              type="button"
              className="key"
              aria-label="Sposta il cursore a destra"
              onClick={() => activeField()?.handle.move(1)}
            >
              ▶
            </button>
            <button type="button" className="key" aria-label="Cancella" onClick={backspace}>
              ⌫
            </button>
            <button
              type="button"
              className="key key--accent"
              onClick={() => useStore.getState().addRow()}
            >
              + riga
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
