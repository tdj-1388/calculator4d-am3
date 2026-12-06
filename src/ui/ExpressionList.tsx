import { useMemo } from 'react';
import type { AnalyzedRow } from '@core/objects';
import { evaluateParams, analyzeRows } from '@core/objects';
import { DEFAULT_SLIDER, useStore } from '@state/store';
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

function Row({ row, value, evalError }: { row: AnalyzedRow; value?: number; evalError?: string }) {
  const setSource = useStore((s) => s.setSource);
  const removeRow = useStore((s) => s.removeRow);
  const error = row.error?.message ?? evalError;
  return (
    <li className={`row ${error ? 'row--error' : ''}`} data-testid="row" data-kind={row.kind}>
      <div className="row__main">
        <input
          className="row__input"
          aria-label="Espressione"
          spellCheck={false}
          autoComplete="off"
          value={row.source}
          placeholder="es. f(x,y)=x^2-y^2"
          onChange={(e) => setSource(row.id, e.target.value)}
        />
        <button className="row__del" aria-label="Elimina riga" onClick={() => removeRow(row.id)}>
          ×
        </button>
      </div>
      {row.kind !== 'empty' && (
        <div className="row__meta">
          <span className="row__kind" data-testid="kind">
            {KIND_LABEL[row.kind] ?? row.kind}
          </span>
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
  const addRow = useStore((s) => s.addRow);
  const setSlider = useStore((s) => s.setSlider);
  // a slider drag must not re-parse: analysis depends on rows only
  const analysis = useMemo(() => analyzeRows(rows), [rows]);
  const params = useMemo(() => evaluateParams(analysis, sliderValues), [analysis, sliderValues]);

  return (
    <aside className="list" aria-label="Lista espressioni">
      <ul className="list__rows">
        {analysis.rows.map((r) => (
          <Row
            key={r.id}
            row={r}
            {...(r.defines ? { value: params.values.get(r.defines) } : {})}
            {...(params.errors.has(r.id) ? { evalError: params.errors.get(r.id) as string } : {})}
          />
        ))}
      </ul>
      <button className="list__add" onClick={() => addRow()}>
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
    </aside>
  );
}
