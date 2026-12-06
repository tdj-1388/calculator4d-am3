import { describe, expect, it } from 'vitest';
import { evaluate, fromSympyStr, parseRow, symbolNames, toSympy, type Node } from '@core/expr';

const ast = (src: string): Node => {
  const r = parseRow(src);
  if (!r.ok) throw new Error(r.error.message);
  return r.value.clauses[0] as Node;
};

describe('toSympy', () => {
  it.each([
    ['cbrt(x)', '(Abs(x) ** Rational(1, 3) * sign(x))'],
    ['x^(2/3)', '(Abs(x) ** Rational(2, 3) * sign(x) ** 2)'],
    ['x^(1/2)', '(x ** (Integer(1) / Integer(2)))'],
    ['(-1)/(-2)', '((-Integer(1)) / (-Integer(2)))'],
    ['x^2+2x', '((x ** Integer(2)) + (Integer(2) * x))'],
    ['sin(x)/2', '(sin(x) / Integer(2))'],
    ['e^(-x^2)', '(E ** (-(x ** Integer(2))))'],
    ['1.5*pi', '(Rational(3, 2) * pi)'],
    ['sqrt(1-x^2)', 'sqrt((Integer(1) - (x ** Integer(2))))'],
    ['arcsin(x)+ln(y)+abs(z)', '((asin(x) + log(y)) + Abs(z))'],
    ['x^2+y^2<=1', 'Le(((x ** Integer(2)) + (y ** Integer(2))), Integer(1))'],
    ['(x, y+1)', '(x, (y + Integer(1)))'],
  ])('%s', (src, py) => expect(toSympy(ast(src))).toBe(py));

  it('rejects user functions that were not inlined', () => {
    const r = parseRow('f(x)', { functions: new Set(['f']) });
    if (!r.ok) throw new Error('parse');
    expect(() => toSympy(r.value.clauses[0] as Node)).toThrow(/non traducibile/);
  });
  it('lists free symbols, not constants', () => {
    expect([...symbolNames(ast('a*sin(theta)+pi*e'))].sort()).toEqual(['a', 'theta']);
  });
});

describe('fromSympyStr', () => {
  it.each([
    ['x**2 + 2*x*sin(x)', { x: 0.7 }, 0.7 ** 2 + 2 * 0.7 * Math.sin(0.7)],
    ['sqrt(pi)/2', {}, Math.sqrt(Math.PI) / 2],
    ['exp(-x**2) + Abs(x)', { x: 0.3 }, Math.exp(-0.09) + 0.3],
    ['log(x) + E', { x: 2 }, Math.log(2) + Math.E],
    ['3/2*x', { x: 4 }, 6],
  ])('%s', (s, vars, expected) => {
    const r = fromSympyStr(s);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const v = evaluate(r.value, vars as Record<string, number>);
    expect(v).toBeCloseTo(expected, 12);
  });

  it('refuses complex or unevaluated results instead of guessing', () => {
    for (const s of ['I*x', 'oo', 'Integral(x, x)', 'Matrix([[1]])', 'zoo']) {
      expect(fromSympyStr(s).ok).toBe(false);
    }
  });
});
