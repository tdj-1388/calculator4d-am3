import type { RelOp, Span } from './ast';
import { BUILTIN_FUNCTIONS, GREEK_UNICODE, GREEK_WORDS, type ParseContext } from './symbols';

export type TokKind =
  'num' | 'id' | 'op' | 'rel' | 'lp' | 'rp' | 'lb' | 'rb' | 'comma' | 'prime' | 'eof';

export interface Token {
  kind: TokKind;
  text: string;
  value?: number;
  span: Span;
}

export class SyntaxErr extends Error {
  constructor(
    message: string,
    public span: Span,
  ) {
    super(message);
  }
}

const UNICODE_OPS: Readonly<Record<string, string>> = {
  '−': '-',
  '–': '-',
  '·': '*',
  '×': '*',
  '⋅': '*',
  '÷': '/',
};
const NUMBER_RE = /\d+(?:\.\d*)?|\.\d+/y;

/**
 * Tokenizes a row. Letter runs are split into single-letter identifiers, except greedy
 * longest matches against known words (functions, Greek names): `xy` -> x y, `sinx` -> sin x.
 * Scientific notation is NOT supported: `2e3` is 2*e*3.
 */
export function tokenize(src: string, ctx: ParseContext): Token[] {
  const words = [
    ...BUILTIN_FUNCTIONS.keys(),
    ...GREEK_WORDS,
    'pi',
    ...[...ctx.functions].filter((f) => f.length > 1),
  ].sort((a, b) => b.length - a.length);

  const toks: Token[] = [];
  let i = 0;
  const push = (kind: TokKind, text: string, start: number, end: number, value?: number) => {
    const t: Token = { kind, text, span: [start, end] };
    if (value !== undefined) t.value = value;
    toks.push(t);
  };

  while (i < src.length) {
    const c = src.charAt(i);
    if (/\s/.test(c)) {
      i++;
      continue;
    }
    if (/[A-Za-z]/.test(c)) {
      const w = words.find((word) => src.startsWith(word, i));
      const len = w ? w.length : 1;
      push('id', w ?? c, i, i + len);
      i += len;
      continue;
    }
    const greek = GREEK_UNICODE[c];
    if (greek) {
      push('id', greek, i, i + 1);
      i++;
      continue;
    }
    if (/[\d.]/.test(c)) {
      NUMBER_RE.lastIndex = i;
      const m = NUMBER_RE.exec(src);
      if (!m) throw new SyntaxErr(`Numero non valido «${c}»`, [i, i + 1]);
      const end = i + m[0].length;
      if (src.charAt(end) === '.') {
        throw new SyntaxErr('Numero non valido: troppi punti decimali', [i, end + 1]);
      }
      push('num', m[0], i, end, Number(m[0]));
      i = end;
      continue;
    }
    const op = UNICODE_OPS[c] ?? c;
    if ('+-*/^'.includes(op)) {
      push('op', op, i, i + 1);
      i++;
      continue;
    }
    if (c === '<' || c === '>' || c === '≤' || c === '≥') {
      const base = c === '≤' ? '<' : c === '≥' ? '>' : c;
      if (c === '≤' || c === '≥') {
        push('rel', `${base}=`, i, i + 1);
        i++;
      } else if (src.charAt(i + 1) === '=') {
        push('rel', `${c}=`, i, i + 2);
        i += 2;
      } else {
        push('rel', c, i, i + 1);
        i++;
      }
      continue;
    }
    if (c === '=') {
      const len = src.charAt(i + 1) === '=' ? 2 : 1;
      push('rel', '=', i, i + len);
      i += len;
      continue;
    }
    if (c === "'" || c === '′') {
      push('prime', "'", i, i + 1);
      i++;
      continue;
    }
    const simple: Record<string, TokKind> = {
      '(': 'lp',
      ')': 'rp',
      '{': 'lb',
      '}': 'rb',
      ',': 'comma',
    };
    const kind = simple[c];
    if (kind) {
      push(kind, c, i, i + 1);
      i++;
      continue;
    }
    throw new SyntaxErr(`Carattere non riconosciuto «${c}»`, [i, i + 1]);
  }
  push('eof', '', src.length, src.length);
  return toks;
}

export function relOf(tok: Token): RelOp {
  return tok.text as RelOp;
}
