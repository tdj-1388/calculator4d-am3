import { useState } from 'react';
import { fromSympyStr, parseRow, print, symbolNames, toSympy, type Node } from '@core/expr';
import { getCas } from '@state/casInstance';
import { useStore } from '@state/store';
import type { CasStatus } from '../cas/client';
import './CasPanel.css';

const STATUS_LABEL: Record<CasStatus, string> = {
  idle: 'CAS: non caricato',
  loading: 'CAS: in caricamento…',
  ready: 'CAS: pronto',
  busy: 'CAS: calcolo in corso…',
  error: 'CAS: errore',
};

/** Small indicator for the list header. */
export function CasChip() {
  const { status, detail } = useStore((s) => s.cas);
  return (
    <span
      className={`cas-chip cas-chip--${status}`}
      data-testid="cas-status"
      data-status={status}
      title={detail}
    >
      {STATUS_LABEL[status]}
    </span>
  );
}

type Op = 'simplify' | 'diff' | 'integrate' | 'series';
const OPS: { id: Op; label: string }[] = [
  { id: 'simplify', label: 'Semplifica' },
  { id: 'diff', label: 'Derivata' },
  { id: 'integrate', label: 'Integrale' },
  { id: 'series', label: 'Serie di Taylor' },
];

const parse = (src: string): Node => {
  const r = parseRow(src);
  if (!r.ok) throw new Error(r.error.message);
  const n = r.value.clauses[0];
  if (!n || r.value.clauses.length !== 1) throw new Error('Scrivi una sola espressione');
  return n;
};
/** Bound text: `oo`/`inf` are infinity, anything else is an expression. */
const bound = (src: string): { text: string; symbols: string[] } => {
  const t = src.trim();
  if (/^[+]?(oo|inf)$/.test(t)) return { text: 'oo', symbols: [] };
  if (/^-(oo|inf)$/.test(t)) return { text: '-oo', symbols: [] };
  const n = parse(t);
  return { text: toSympy(n), symbols: [...symbolNames(n)] };
};

interface Out {
  ascii: string;
  exact: true;
  ms: number;
  cached: boolean;
}

/** Symbolic calculator: runs in the CAS worker, so the views keep drawing while it works. */
export function CasPanel() {
  const [op, setOp] = useState<Op>('diff');
  const [expr, setExpr] = useState('x^3*sin(x)');
  const [v, setV] = useState('x');
  const [lo, setLo] = useState('');
  const [hi, setHi] = useState('');
  const [order, setOrder] = useState(6);
  const [out, setOut] = useState<Out | null>(null);
  const [error, setError] = useState<string | null>(null);
  const status = useStore((s) => s.cas.status);

  const run = async () => {
    setError(null);
    setOut(null);
    try {
      const e = parse(expr);
      const symbols = new Set(symbolNames(e));
      symbols.add(v);
      const cas = getCas();
      let res;
      if (op === 'simplify') {
        res = await cas.call('simplify', { expr: toSympy(e), symbols: [...symbols] });
      } else if (op === 'diff') {
        res = await cas.call('diff', { expr: toSympy(e), var: v, symbols: [...symbols] });
      } else if (op === 'series') {
        res = await cas.call('series', { expr: toSympy(e), var: v, order, symbols: [...symbols] });
      } else {
        const bounds = lo.trim() && hi.trim() ? [[v, bound(lo).text, bound(hi).text]] : [[v]];
        for (const b of [lo, hi]) if (b.trim()) bound(b).symbols.forEach((s) => symbols.add(s));
        res = await cas.call('integrate', { expr: toSympy(e), bounds, symbols: [...symbols] });
      }
      if (!res.ok) return setError(res.error);
      const back = fromSympyStr(res.result.str);
      setOut({
        ascii: back.ok ? print(back.value) : res.result.str,
        exact: true,
        ms: res.ms,
        cached: res.cached,
      });
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <details className="caspanel">
      <summary>Calcolatore simbolico</summary>
      <div className="caspanel__body">
        <div className="caspanel__row">
          <select aria-label="Operazione" value={op} onChange={(e) => setOp(e.target.value as Op)}>
            {OPS.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
          {op !== 'simplify' && (
            <label>
              in
              <input
                aria-label="Variabile"
                className="caspanel__var"
                value={v}
                onChange={(e) => setV(e.target.value)}
              />
            </label>
          )}
        </div>
        <input
          aria-label="Espressione simbolica"
          className="caspanel__expr"
          value={expr}
          spellCheck={false}
          onChange={(e) => setExpr(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && void run()}
        />
        {op === 'integrate' && (
          <div className="caspanel__row">
            <input
              aria-label="Estremo inferiore"
              placeholder="da (vuoto = indefinito)"
              value={lo}
              onChange={(e) => setLo(e.target.value)}
            />
            <input
              aria-label="Estremo superiore"
              placeholder="a (es. pi, oo)"
              value={hi}
              onChange={(e) => setHi(e.target.value)}
            />
          </div>
        )}
        {op === 'series' && (
          <label className="caspanel__row">
            ordine
            <input
              aria-label="Ordine"
              type="number"
              min={1}
              max={20}
              value={order}
              onChange={(e) => setOrder(Number(e.target.value))}
            />
          </label>
        )}
        <div className="caspanel__row">
          <button
            type="button"
            onClick={() => void run()}
            disabled={status === 'busy' || status === 'loading'}
          >
            Calcola
          </button>
          {(status === 'busy' || status === 'loading') && (
            <button type="button" onClick={() => getCas().cancel()}>
              Annulla
            </button>
          )}
        </div>
        {out && (
          <div className="caspanel__out" data-testid="cas-result">
            <code>{out.ascii}</code>
            <span className="caspanel__badge">
              esatto (SymPy){out.cached ? ' · in cache' : ` · ${out.ms.toFixed(0)} ms`}
            </span>
          </div>
        )}
        {error && (
          <div className="caspanel__err" role="alert" data-testid="cas-error">
            {error}
          </div>
        )}
      </div>
    </details>
  );
}
