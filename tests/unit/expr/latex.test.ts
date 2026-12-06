import { describe, expect, it } from 'vitest';
import { fromLatex, parseRow, rowToLatex, stripSpans, toLatex } from '@core/expr';
import { parse, parseOne, row } from './helpers';

const latexOf = (src: string) => rowToLatex(row(src));

describe('toLatex: formattazione leggibile', () => {
  it('la formula dell’immagine: x² + arcsin(x) − 1/x²', () => {
    expect(latexOf('x^2+asin(x)-1/x^2')).toBe('x^{2}+\\arcsin\\left(x\\right)-\\frac{1}{x^{2}}');
  });
  it.each([
    ['2x', '2x'],
    ['2*3', '2\\cdot 3'],
    ['2*3^2', '2\\cdot 3^{2}'],
    ['x*y', 'xy'],
    ['(x+1)(x-1)', '\\left(x+1\\right)\\left(x-1\\right)'],
    ['a-(b-c)', 'a-\\left(b-c\\right)'],
    ['-x^2', '-x^{2}'],
    ['(-x)^2', '\\left(-x\\right)^{2}'],
    ['sqrt(x^2+1)', '\\sqrt{x^{2}+1}'],
    ['cbrt(x)', '\\sqrt[3]{x}'],
    ['abs(x)', '\\left|x\\right|'],
    ['sin(x)^2', '\\sin\\left(x\\right)^{2}'],
    ['2theta', '2\\theta'],
    ['4pi', '4\\pi'],
    ['atan2(y,x)', '\\operatorname{atan2}\\left(y,x\\right)'],
    ['x<=1', 'x\\le1'],
    ["y'=t*y", "y'=ty"],
    ['(cos(t), sin(t), t)', '\\left(\\cos\\left(t\\right),\\sin\\left(t\\right),t\\right)'],
  ])('%s', (src, tex) => {
    expect(latexOf(src)).toBe(tex);
  });
  it('clausole separate da virgola', () => {
    expect(latexOf('x>=0, y>=0')).toBe('x\\ge0,\\ y\\ge0');
  });
});

describe('fromLatex: LaTeX di MathLive → ASCII', () => {
  it.each([
    ['x^2', 'x^2'],
    ['x^{2}', 'x^2'],
    ['x^{-1}', 'x^(-1)'],
    ['x^{2y}', 'x^(2y)'],
    ['\\frac{1}{x}', '1/x'],
    ['a+\\frac{1}{x^2}', 'a+1/x^2'],
    ['\\frac{a+b}{c-d}', '(a+b)/(c-d)'],
    ['2\\frac{1}{3}', '2(1/3)'],
    ['a/\\frac{1}{b}', 'a/(1/b)'],
    ['\\sqrt{x+1}', 'sqrt(x+1)'],
    ['\\sqrt[3]{x}', 'cbrt(x)'],
    ['\\sqrt[5]{x+1}', '(x+1)^(1/5)'],
    ['\\sin\\left(x\\right)', 'sin(x)'],
    ['\\sin x', 'sin x'],
    ['\\arcsin\\left(x\\right)', 'arcsin(x)'],
    ['\\operatorname{arcsin}\\left(x\\right)', 'arcsin(x)'],
    ['\\mathrm{asin}(x)', 'asin(x)'],
    ['\\left|x-1\\right|', 'abs(x-1)'],
    ['\\theta', 'theta'],
    ['2\\pi r', '2pi r'],
    ['x\\cdot y', 'x*y'],
    ['x\\times y', 'x*y'],
    ['x\\le1', 'x<=1'],
    ['0\\leq t\\leq4\\pi', '0<=t<=4pi'],
    ["y'", "y'"],
    ['y^{\\prime}', "y'"],
    ['x^{\\prime\\prime}', "x''"],
    ['\\left\\lbrace g=1,h=2\\right\\rbrace', '{g=1,h=2}'],
    ['x\\,y', 'x y'],
    ['\\left[x+1\\right]^{2}', '(x+1)^2'],
  ])('%s → %s', (tex, ascii) => {
    expect(fromLatex(tex)).toBe(ascii);
  });
  it('comando sconosciuto: resta nel testo, il parser lo segnala', () => {
    const a = fromLatex('x\\unknowncmd y');
    expect(parseRow(a).ok).toBe(false);
  });
  it('stringa vuota', () => {
    expect(fromLatex('')).toBe('');
  });
});

describe('round-trip: ASCII → AST → LaTeX → ASCII → AST', () => {
  const samples = [
    'x^2+arcsin(x)-1/x^2',
    'f(x,y)=x^2+y^2',
    'x^2+y^2=1',
    'x^2+y^2<=z<=1-x^2, x>=0, y>=0',
    '(cos(t), sin(t), t), 0<=t<=4pi',
    '(u cos(v), u sin(v), u^2), 0<=u<=1, 0<=v<=2pi',
    'r=3-2sin(2theta), 0<=theta<=pi',
    'F=(y,-x,0)',
    "y'=t*y",
    "(x',y')=(x(x+y), x^2-y^2)",
    "x''=-sin(x)",
    '{g=2xy+z, h=yz-z^2}',
    'a=1.5',
    'P=(0,-1)',
    'y=sqrt(1-x^2)',
    'y=1/(1+x^2)',
    'y=(x+1)/(x-1)',
    'y=x^(1/3)',
    'y=(x^2+1)^(3/2)',
    'z=exp(-x^2-y^2)',
    'y=abs(x-1)+cbrt(x)',
    'a/(b/c)',
    'a-(b-c)',
    '-(-x)',
    '2*3',
    '(-2)^2',
    'sin(x)^2+cos(x)^2',
    'x*(y+z)',
    '1/2*x',
    'atan2(y,x)',
    'x^y^z',
    '(x^y)^z',
    '2^(-x)',
    'a*(b*c)',
    '(a*b)*c',
    'a/b/c',
    'x(x+y)',
  ];
  it.each(samples)('%s', (src) => {
    const a = row(src);
    const tex = rowToLatex(a);
    const back = fromLatex(tex);
    const again = parseRow(back, { functions: new Set(['f']) });
    if (!again.ok) throw new Error(`«${back}» (da ${tex}): ${again.error.message}`);
    // stesso valore/struttura: confronto strutturale degli AST (span ignorati)
    const ctx = { functions: new Set(['f']) };
    const orig = parseRow(src, ctx);
    if (!orig.ok) throw new Error(orig.error.message);
    expect(again.value.clauses.map(stripSpans)).toEqual(orig.value.clauses.map(stripSpans));
  });

  it('toLatex di nodi singoli coincide con rowToLatex', () => {
    const r = row('x^2+1');
    expect(toLatex(r.clauses[0]!)).toBe(rowToLatex(r));
  });

  it('parse helper ancora valido', () => {
    expect(parse('x^2').length).toBe(1);
    expect(parseOne('2x')).toBe('(* 2 x)');
  });
});
