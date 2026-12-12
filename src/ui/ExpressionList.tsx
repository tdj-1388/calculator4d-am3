import { clearSelection, focusRow } from './fieldRegistry';
import { Suspense, useMemo } from 'react';
import { collectUserFunctions } from '@core/expr';
import type { AnalyzedRow } from '@core/objects';
import { DEFAULT_SLIDER, getAnalysis, getParams, useStore } from '@state/store';
import { CasChip, CasPanel } from './CasPanel';
import { Keypad } from './Keypad';
import { MathInput } from './MathInput';
import { TextInput } from './TextInput';
import type { CoordSystem } from '@core/objects';
import './ExpressionList.css';

const KIND_LABEL: Record<string, string> = {
  param: 'parametro',
  function: 'funzione',
  point: 'punto',
  graph2d: 'grafico 2D',
  implicit2d: 'curva implicita',
  region2d: 'regione',
  parametric2d: 'curva parametrica 2D',
  polar: 'curva polare',
  graph3d: 'superficie z=f(x,y)',
  implicit3d: 'superficie implicita',
  solid: 'solido',
  'parametric3d-curve': 'curva 3D',
  'parametric3d-surface': 'superficie parametrica',
  field2d: 'campo 2D',
  field3d: 'campo 3D',
  'ode-scalar': 'EDO',
  'ode-system': 'sistema di EDO',
  manifold: 'varietà (sistema)',
  tool: 'strumento',
  empty: '',
  invalid: 'errore',
};

const ONLY_3D = new Set([
  'graph3d',
  'implicit3d',
  'solid',
  'parametric3d-curve',
  'parametric3d-surface',
  'field3d',
]);
const ONLY_2D = new Set(['graph2d', 'implicit2d', 'region2d', 'parametric2d', 'polar']);

/** Hint shown when the row is not drawn in the active view. */
const NOT_YET: Record<string, string> = {
  'ode-scalar': 'non ancora disegnabile (EDO: fase F8)',
  'ode-system': 'non ancora disegnabile (EDO: fase F8)',
  manifold: 'non ancora disegnabile (varietà: fase F5)',
};

function otherViewHint(kind: string, mode: '2d' | '3d'): string | null {
  if (NOT_YET[kind]) return NOT_YET[kind] as string;
  if (mode === '2d' && ONLY_3D.has(kind)) return 'visibile nella vista 3D';
  if (mode === '3d' && ONLY_2D.has(kind)) return 'visibile nella vista 2D';
  return null;
}

const COORD_LABEL: Record<CoordSystem, string> = {
  cartesian: '',
  polar: 'coordinate polari',
  cylindrical: 'coordinate cilindriche',
  spherical: 'coordinate sferiche',
};

interface RowProps {
  row: AnalyzedRow;
  color: string;
  visible: boolean;
  functions: ReadonlySet<string>;
  value?: number;
  evalError?: string;
  note?: string;
}

function Row({ row, color, visible, functions, value, evalError, note }: RowProps) {
  const setSource = useStore((s) => s.setSource);
  const removeRow = useStore((s) => s.removeRow);
  const toggleVisible = useStore((s) => s.toggleVisible);
  const inputMode = useStore((s) => s.inputMode);
  const mode = useStore((s) => s.mode);
  const hint = otherViewHint(row.kind, mode);
  const error = row.error?.message ?? evalError;
  const classes = ['row', error ? 'row--error' : '', visible ? '' : 'row--hidden'].join(' ');
  return (
    <li
      className={classes}
      style={{ ['--row-color' as string]: color }}
      data-testid="row"
      data-kind={row.kind}
    >
      <div className="row__main">
        <div className="row__field">
          {inputMode === 'math' ? (
            <MathInput
              source={row.source}
              functions={functions}
              ariaLabel="Espressione"
              placeholder={'f\\left(x,y\\right)=x^{2}-y^{2}'}
              onChange={(ascii) => setSource(row.id, ascii)}
              rowId={row.id}
            />
          ) : (
            <TextInput rowId={row.id} value={row.source} onChange={(v) => setSource(row.id, v)} />
          )}
        </div>
        <button
          className="row__btn"
          aria-label={visible ? 'Nascondi' : 'Mostra'}
          aria-pressed={visible}
          onClick={() => toggleVisible(row.id)}
        >
          {visible ? '◉' : '○'}
        </button>
        <button className="row__btn" aria-label="Elimina riga" onClick={() => removeRow(row.id)}>
          ×
        </button>
      </div>
      {row.kind !== 'empty' && (
        <div className="row__meta">
          <span className="row__kind" data-testid="kind">
            {KIND_LABEL[row.kind] ?? row.kind}
          </span>
          {row.coords !== 'cartesian' && row.kind !== 'invalid' && (
            <span className="row__coords" data-testid="coords" data-coords={row.coords}>
              {COORD_LABEL[row.coords]}
            </span>
          )}
          {note && (
            <span className="row__hint" data-testid="row-note" title={note}>
              ⚠ {note}
            </span>
          )}
          {hint && (
            <span className="row__hint" data-testid="view-hint">
              {hint}
            </span>
          )}
          {row.kind === 'param' && value !== undefined && (
            <span className="row__value" data-testid="value">
              = {Number.isNaN(value) ? '—' : +value.toPrecision(10)}
            </span>
          )}
        </div>
      )}
      {error && (
        <div className="row__error" role="alert" data-testid="error">
          {error}
        </div>
      )}
    </li>
  );
}

export function ExpressionList() {
  const rows = useStore((s) => s.rows);
  const sliderValues = useStore((s) => s.sliderValues);
  const sliderConfig = useStore((s) => s.sliderConfig);
  const inputMode = useStore((s) => s.inputMode);
  const setInputMode = useStore((s) => s.setInputMode);
  const addRow = useStore((s) => s.addRow);
  const setSlider = useStore((s) => s.setSlider);
  // a slider drag must not re-parse: analysis depends on rows only
  const analysis = getAnalysis(rows);
  const params = getParams(analysis, sliderValues);
  const sceneErrors = useStore((s) => s.sceneErrors);
  const sceneNotes = useStore((s) => s.sceneNotes);
  const functions = useMemo(() => collectUserFunctions(rows.map((r) => r.source)), [rows]);

  return (
    <aside
      className="list"
      aria-label="Lista espressioni"
      // capture phase: MathLive would otherwise turn Ctrl+Enter into a line break
      onKeyDownCapture={(e) => {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
          e.preventDefault();
          e.stopPropagation();
          focusRow(addRow());
        } else if (e.key === 'Escape') {
          clearSelection();
          (document.activeElement as HTMLElement | null)?.blur?.();
        }
      }}
    >
      <div className="list__head">
        <h1>Espressioni</h1>
        <CasChip />
        <div className="mode" role="group" aria-label="Modalità di input">
          <button aria-pressed={inputMode === 'math'} onClick={() => setInputMode('math')}>
            Matematico
          </button>
          <button aria-pressed={inputMode === 'text'} onClick={() => setInputMode('text')}>
            Testo
          </button>
        </div>
      </div>
      <ul className="list__rows">
        <Suspense fallback={null}>
          {analysis.rows.map((r, i) => (
            <Row
              key={r.id}
              row={r}
              color={rows[i]?.color ?? '#0072B2'}
              visible={rows[i]?.visible ?? true}
              functions={functions}
              {...(r.defines ? { value: params.values.get(r.defines) } : {})}
              {...(sceneNotes[r.id] ? { note: sceneNotes[r.id] as string } : {})}
              {...(params.errors.has(r.id) || sceneErrors[r.id]
                ? { evalError: (params.errors.get(r.id) ?? sceneErrors[r.id]) as string }
                : {})}
            />
          ))}
        </Suspense>
      </ul>
      <button className="list__add" onClick={() => focusRow(addRow())}>
        + nuova riga
      </button>
      {analysis.autoSliders.length > 0 && (
        <section className="sliders" aria-label="Parametri liberi">
          <h2>Parametri liberi</h2>
          {analysis.autoSliders.map((name) => {
            const cfg = { ...DEFAULT_SLIDER, ...sliderConfig[name] };
            const v = sliderValues[name] ?? 1;
            return (
              <label key={name} className="slider" data-testid="slider">
                <span className="slider__name">{name}</span>
                <input
                  type="range"
                  min={cfg.min}
                  max={cfg.max}
                  step={cfg.step}
                  value={v}
                  aria-label={`Slider ${name}`}
                  onChange={(e) => setSlider(name, Number(e.target.value))}
                />
                <span className="slider__value">{+v.toFixed(4)}</span>
              </label>
            );
          })}
        </section>
      )}
      <CasPanel />
      <Keypad />
    </aside>
  );
}
