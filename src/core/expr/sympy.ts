import type { Node } from './ast';
import { rationalize } from './compile';
import { constFold } from './build';
import { parseRow } from './parser';
import type { Result } from './ast';

/**
 * AST ⇄ SymPy text (pure; the CAS worker evaluates the text).
 *
 * `toSympy` returns a Python expression over the SymPy names; the symbols it mentions must be bound
 * by the caller (`symbolsOfSympy`) so that user names such as `beta` or `E` never clash with SymPy's.
 * Numbers are exact: integers and decimals become `Integer`/`Rational`.
 */
const FUNCS: Readonly<Record<string, string>> = {
  sin: 'sin',
  cos: 'cos',
  tan: 'tan',
  cot: 'cot',
  sec: 'sec',
  csc: 'csc',
  sinh: 'sinh',
  cosh: 'cosh',
  tanh: 'tanh',
  asin: 'asin',
  acos: 'acos',
  atan: 'atan',
  arcsin: 'asin',
  arccos: 'acos',
  arctan: 'atan',
  exp: 'exp',
  ln: 'log',
  log: 'log',
  sqrt: 'sqrt',
  abs: 'Abs',
  sign: 'sign',
  atan2: 'atan2',
  min: 'Min',
  max: 'Max',
};
const REL: Record<string, string> = { '=': 'Eq', '<': 'Lt', '<=': 'Le', '>': 'Gt', '>=': 'Ge' };

export class SympyError extends Error {}

function num(v: number): string {
  if (!Number.isFinite(v)) throw new SympyError('Numero non finito');
  if (Number.isInteger(v)) return v < 0 ? `(${v})` : `Integer(${v})`;
  const r = rationalize(v);
  if (r) return r[0] < 0 ? `(Rational(${r[0]}, ${r[1]}))` : `Rational(${r[0]}, ${r[1]})`;
  return `Float(${v})`;
}

export function toSympy(n: Node): string {
  switch (n.type) {
    case 'Num':
      return num(n.value);
    case 'Sym':
      if (n.name === 'pi') return 'pi';
      if (n.name === 'e') return 'E';
      return n.name;
    case 'UnOp':
      return `(-${toSympy(n.arg)})`;
    case 'BinOp': {
      if (n.op === '^') {
        // x^(p/q) with q odd is the *real* root in this language (also for x < 0); SymPy's Pow is the principal one
        const e = constFold(n.right);
        const r = e !== undefined ? rationalize(e) : undefined;
        if (r && r[1] > 1 && r[1] % 2 === 1) {
          // |x|^(p/q)·sign(x)^p: the real root, as an explicit formula (SymPy's real_root yields a Piecewise)
          const b = toSympy(n.left);
          return `(Abs(${b}) ** Rational(${r[0]}, ${r[1]}) * sign(${b}) ** ${r[0] < 0 ? `(${r[0]})` : r[0]})`;
        }
      }
      return `(${toSympy(n.left)} ${n.op === '^' ? '**' : n.op} ${toSympy(n.right)})`;
    }
    case 'Call': {
      if (n.fn === 'cbrt') {
        const b = toSympy(n.args[0] as Node);
        return `(Abs(${b}) ** Rational(1, 3) * sign(${b}))`;
      }
      const f = FUNCS[n.fn];
      if (!f)
        throw new SympyError(
          `Funzione «${n.fn}» non traducibile (definizioni utente vanno espanse prima)`,
        );
      return `${f}(${n.args.map(toSympy).join(', ')})`;
    }
    case 'Tuple':
      return `(${n.items.map(toSympy).join(', ')}${n.items.length === 1 ? ',' : ''})`;
    case 'Relation': {
      if (n.operands.length !== 2) throw new SympyError('Relazione concatenata non traducibile');
      return `${REL[n.ops[0] as string]}(${toSympy(n.operands[0] as Node)}, ${toSympy(n.operands[1] as Node)})`;
    }
    default:
      throw new SympyError(`Nodo «${n.type}» non traducibile`);
  }
}

/** Free symbol names of an expression (to bind them as `Symbol`s on the Python side). */
export function symbolNames(n: Node, into = new Set<string>()): Set<string> {
  switch (n.type) {
    case 'Sym':
      if (n.name !== 'pi' && n.name !== 'e') into.add(n.name);
      break;
    case 'UnOp':
      symbolNames(n.arg, into);
      break;
    case 'BinOp':
      symbolNames(n.left, into);
      symbolNames(n.right, into);
      break;
    case 'Call':
      n.args.forEach((a) => symbolNames(a, into));
      break;
    case 'Tuple':
      n.items.forEach((a) => symbolNames(a, into));
      break;
    case 'Relation':
      n.operands.forEach((a) => symbolNames(a, into));
      break;
    default:
      break;
  }
  return into;
}

/**
 * SymPy `str()` output → our AST. Handles `**`, `Abs`, `E`, `log`, `Rational`-style `a/b`, `oo`.
 * Anything with complex numbers (`I`) or unevaluated objects is reported as an error, not guessed.
 */
export function fromSympyStr(s: string): Result<Node> {
  if (
    /\bI\b|\boo\b|\bzoo\b|\bnan\b|Integral|Sum|Piecewise|Derivative|Subs|Matrix|real_root|\[/.test(
      s,
    )
  ) {
    return {
      ok: false,
      error: { message: `Risultato non convertibile: ${s}`, span: [0, s.length] },
    };
  }
  const t = s
    .replace(/\*\*/g, '^')
    .replace(/\bAbs\(/g, 'abs(')
    .replace(/\bE\b/g, 'e')
    .replace(/\blog\(/g, 'ln(');
  const r = parseRow(t);
  if (!r.ok) return r;
  const clause = r.value.clauses[0];
  if (r.value.clauses.length !== 1 || !clause) {
    return {
      ok: false,
      error: { message: `Risultato non convertibile: ${s}`, span: [0, s.length] },
    };
  }
  return { ok: true, value: clause };
}
