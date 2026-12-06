import { describe, expect, it } from 'vitest';
import { collectUserFunctions, parseRow, print, printRow, stripSpans } from '@core/expr';
import { parse, parseErr, parseOne, row } from './helpers';

describe('numeri e simboli', () => {
  it.each([
    ['3', '3'],
    ['1.5', '1.5'],
    ['.5', '0.5'],
    ['5.', '5'],
    ['x', 'x'],
    ['pi', 'pi'],
    ['π', 'pi'],
    ['θ', 'theta'],
    ['theta', 'theta'],
    ['T', 'T'],
  ])('%s -> %s', (src, out) => {
    expect(parseOne(src)).toBe(out);
  });

  it('la notazione scientifica non è supportata: 2e3 = 2*e*3', () => {
    expect(parseOne('2e3')).toBe('(* (* 2 e) 3)');
  });

  it('parole note e lettere singole', () => {
    expect(parseOne('xy')).toBe('(* x y)');
    expect(parseOne('2xy+z')).toBe('(+ (* (* 2 x) y) z)');
    expect(parseOne('2theta')).toBe('(* 2 theta)');
    expect(parseOne('4pi')).toBe('(* 4 pi)');
    expect(parseOne('sinx')).toBe('(sin x)');
    expect(parseOne('pix')).toBe('(* pi x)');
  });

  it('T e t sono simboli distinti (case-sensitive)', () => {
    expect(parseOne('T+t')).toBe('(+ T t)');
  });

  it('normalizza gli operatori unicode', () => {
    expect(parseOne('a−b')).toBe('(- a b)');
    expect(parseOne('a·b')).toBe('(* a b)');
    expect(parseOne('a×b')).toBe('(* a b)');
    expect(parseOne('a÷b')).toBe('(/ a b)');
    expect(parseOne('x≤1')).toBe('(rel x <= 1)');
    expect(parseOne('x≥1')).toBe('(rel x >= 1)');
  });
});

describe('precedenze e associatività', () => {
  it.each([
    ['1+2*3', '(+ 1 (* 2 3))'],
    ['1-2-3', '(- (- 1 2) 3)'],
    ['8/4/2', '(/ (/ 8 4) 2)'],
    ['-x^2', '(neg (^ x 2))'],
    ['2^-1', '(^ 2 (neg 1))'],
    ['x^2^3', '(^ x (^ 2 3))'],
    ['2x^2', '(* 2 (^ x 2))'],
    ['x^2y', '(* (^ x 2) y)'],
    ['-x*y', '(* (neg x) y)'],
    ['a/-b', '(/ a (neg b))'],
    ['--x', '(neg (neg x))'],
    ['+x', 'x'],
    ['(x+1)^2', '(^ (+ x 1) 2)'],
    ['a-b+c', '(+ (- a b) c)'],
    ['a/b*c', '(* (/ a b) c)'],
  ])('%s -> %s', (src, out) => {
    expect(parseOne(src)).toBe(out);
  });
});

describe('moltiplicazione implicita', () => {
  it.each([
    ['2x', '(* 2 x)'],
    ['x y', '(* x y)'],
    ['2(x+1)', '(* 2 (+ x 1))'],
    ['(x+1)(x-1)', '(* (+ x 1) (- x 1))'],
    ['(a)(b)', '(* a b)'],
    ['x(x+y)', '(* x (+ x y))'],
    ['2x(x+1)', '(* (* 2 x) (+ x 1))'],
    ['u cos v', '(* u (cos v))'],
  ])('%s -> %s', (src, out) => {
    expect(parseOne(src)).toBe(out);
  });

  it('le variabili riservate non sono mai chiamabili, anche se definite', () => {
    const fns = collectUserFunctions(['x(t)=t^2']);
    expect(fns.has('x')).toBe(false);
    expect(parse("(x',y')=(x(x+y), x^2-y^2)")).toEqual([
      "(rel (tuple x' y') = (tuple (* x (+ x y)) (- (^ x 2) (^ y 2))))",
    ]);
  });
});

describe('funzioni', () => {
  it.each([
    ['sin(x)', '(sin x)'],
    ['sin x', '(sin x)'],
    ['sin x/2', '(/ (sin x) 2)'],
    ['sin 2x/3', '(/ (sin (* 2 x)) 3)'],
    ['sin 2x^2', '(sin (* 2 (^ x 2)))'],
    ['cos u cos v', '(* (cos u) (cos v))'],
    ['sin(x)cos(x)', '(* (sin x) (cos x))'],
    ['sin(x)^2', '(^ (sin x) 2)'],
    ['sin^2 x', '(^ (sin x) 2)'],
    ['sin^2(x)', '(^ (sin x) 2)'],
    ['sin -x', '(sin (neg x))'],
    ['sqrt(x^2+1)', '(sqrt (+ (^ x 2) 1))'],
    ['atan2(y,x)', '(atan2 y x)'],
    ['exp(-x^2)', '(exp (neg (^ x 2)))'],
    ['2sin x+1', '(+ (* 2 (sin x)) 1)'],
    ['log x', '(log x)'],
    ['sinh x', '(sinh x)'],
  ])('%s -> %s', (src, out) => {
    expect(parseOne(src)).toBe(out);
  });

  it("funzioni definite dall'utente: due passate", () => {
    const others = ['f(x,y)=x^2+y^2'];
    expect(parseOne('f(1,2)+3', others)).toBe('(+ (f 1 2) 3)');
    expect(parseOne('f(x,y)=x^2+y^2')).toBe('(rel (f x y) = (+ (^ x 2) (^ y 2)))');
    // un nome non noto resta un prodotto: lo slider/simbolo libero sarà g e (…)
    expect(parseOne('g(1+2)')).toBe('(* g (+ 1 2))');
  });
});

describe('tuple, relazioni, derivate, sistemi, clausole', () => {
  it('tuple', () => {
    expect(parseOne('(cos(t), sin(t), t)')).toBe('(tuple (cos t) (sin t) t)');
    expect(parseOne('(u cos v, u sin v, u^2)')).toBe('(tuple (* u (cos v)) (* u (sin v)) (^ u 2))');
    expect(parseOne('(0,-1)')).toBe('(tuple 0 (neg 1))');
  });

  it('parentesi singole sono raggruppamento, non tuple', () => {
    expect(parseOne('((x))')).toBe('x');
  });

  it('relazioni', () => {
    expect(parseOne('f(x,y)=x^2+y^2')).toBe('(rel (f x y) = (+ (^ x 2) (^ y 2)))');
    expect(parseOne('x^2+y^2=1')).toBe('(rel (+ (^ x 2) (^ y 2)) = 1)');
    expect(parseOne('a<=b<=c')).toBe('(rel a <= b <= c)');
    expect(parseOne('0<=t<=4pi')).toBe('(rel 0 <= t <= (* 4 pi))');
    expect(parseOne('x==1')).toBe('(rel x = 1)');
    expect(parseOne('a<b>c')).toBe('(rel a < b > c)');
  });

  it('derivate con apice', () => {
    expect(parseOne("y'=t*y")).toBe("(rel y' = (* t y))");
    expect(parseOne("x''=-sin(x)")).toBe("(rel x'' = (neg (sin x)))");
    expect(parseOne("(x',y')=(x(x+y), x^2-y^2)")).toContain("(tuple x' y')");
    expect(parseOne('y′=y')).toBe("(rel y' = y)");
  });

  it('sistemi di equazioni', () => {
    expect(parseOne('{g=2xy+z, h=yz-z^2}')).toBe(
      '(sys (rel g = (+ (* (* 2 x) y) z)) (rel h = (- (* y z) (^ z 2))))',
    );
  });

  it('virgole di primo livello separano le clausole', () => {
    expect(parse('x^2+y^2<=z<=1-x^2, x>=0, y>=0')).toEqual([
      '(rel (+ (^ x 2) (^ y 2)) <= z <= (- 1 (^ x 2)))',
      '(rel x >= 0)',
      '(rel y >= 0)',
    ]);
    expect(parse('r=3-2sin(2theta), 0<=theta<=pi')).toEqual([
      '(rel r = (- 3 (* 2 (sin (* 2 theta)))))',
      '(rel 0 <= theta <= pi)',
    ]);
    expect(parse('(cos(t), sin(t), t), 0<=t<=4pi')).toHaveLength(2);
  });

  it('riga vuota: nessuna clausola', () => {
    expect(row('').clauses).toHaveLength(0);
    expect(row('   ').clauses).toHaveLength(0);
  });
});

describe('tabella sintassi di docs/04', () => {
  it.each([
    'f(x,y)=x^2+y^2',
    'x^2+y^2=1',
    'x^2+y^2+z^2=1',
    'x^2+y^2<=z<=1-x^2, x>=0, y>=0',
    '(cos(t), sin(t), t), 0<=t<=4pi',
    '(u cos v, u sin v, u^2), 0<=u<=1, 0<=v<=2pi',
    'r=3-2sin(2theta), 0<=theta<=pi',
    'F=(y,-x,0)',
    "y'=t*y",
    "(x',y')=(x(x+y), x^2-y^2)",
    "x''=-sin(x)",
    '{g=2xy+z, h=yz-z^2}',
    'T',
    'a=1.5',
    'P=(0,-1)',
    'y=sin(x)',
  ])('si parsa senza errori: %s', (src) => {
    const ctx = { functions: collectUserFunctions([src]) };
    expect(parseRow(src, ctx).ok).toBe(true);
  });
});

describe('errori (in italiano, con span)', () => {
  it.each([
    ['2+', /espressione/i],
    ['(x+1', /non chiusa/],
    ['x+1)', /eccesso/],
    ['{x=1', /«\}»/],
    ['*x', /espressione/i],
    ['x@y', /non riconosciuto/],
    ['sin', /argomento/],
    ['()', /vuote/],
    ['1.5.2', /punti decimali/],
    ['x +* y', /espressione/i],
    ['1,5', /decimali/],
    ['2 (1,2)', /tupla/],
    ['x=', /espressione/i],
  ])('%s', (src, re) => {
    expect(parseErr(src).message).toMatch(re);
  });

  it("lo span punta al punto dell'errore", () => {
    expect(parseErr('x@y').span).toEqual([1, 2]);
    expect(parseErr('x+1)').span).toEqual([3, 4]);
  });

  it('parseRow non lancia mai', () => {
    for (const s of ['((((', '))', "''", '^', '=', ',,,', '{}', '{,}', "'x", '1..2', 'sin sin']) {
      expect(() => parseRow(s)).not.toThrow();
    }
  });
});

describe('span', () => {
  it('ogni nodo ha lo span del testo sorgente', () => {
    const r = row('2x+sin(y)');
    const n = r.clauses[0]!;
    expect(n.span).toEqual([0, 9]);
    if (n.type === 'BinOp') {
      expect(n.left.span).toEqual([0, 2]);
      expect(n.right.span).toEqual([3, 9]);
    }
  });
});

describe('print e round-trip', () => {
  const samples = [
    '1+2*3',
    '(1+2)*3',
    '1-(2-3)',
    '1-2-3',
    'a/(b/c)',
    'a/b/c',
    'a*(b*c)',
    'a+(b+c)',
    '-x^2',
    '(-x)^2',
    '2^-1',
    '2^(-x*y)',
    'x^2^3',
    '(x^2)^3',
    '2x^2',
    'sin^2 x',
    'sin(x)^2',
    'sin(cos(x))',
    'u cos v',
    "y'=t*y",
    "x''=-sin(x)",
    '{g=2xy+z, h=yz-z^2}',
    'x^2+y^2<=z<=1-x^2, x>=0, y>=0',
    '(cos(t), sin(t), t), 0<=t<=4pi',
    'a--b',
    'a*-b',
    '-(-x)',
    '--x',
    '3-2sin(2theta)',
    'atan2(y, x)+1',
  ];

  it.each(samples)('round-trip e idempotenza: %s', (src) => {
    const ctx = { functions: collectUserFunctions([src]) };
    const a = parseRow(src, ctx);
    if (!a.ok) throw new Error(a.error.message);
    const p1 = printRow(a.value);
    const b = parseRow(p1, ctx);
    if (!b.ok) throw new Error(`reparse of «${p1}»: ${b.error.message}`);
    expect(b.value.clauses.map(stripSpans)).toEqual(a.value.clauses.map(stripSpans));
    expect(printRow(b.value)).toBe(p1);
  });

  it('stampa forma canonica', () => {
    expect(print(row('2x+1').clauses[0]!)).toBe('2*x+1');
    expect(print(row('(x+1)(x-1)').clauses[0]!)).toBe('(x+1)*(x-1)');
    expect(print(row('sin^2 x').clauses[0]!)).toBe('sin(x)^2');
  });
});

describe('input tipici da studente (pinnati)', () => {
  it('1/2x = x/2', () => {
    expect(parseOne('1/2x')).toBe('(* (/ 1 2) x)');
  });
  it('sin^-1 x = 1/sin(x), non arcsin', () => {
    expect(parseOne('sin^-1 x')).toBe('(^ (sin x) (neg 1))');
    expect(parseOne('asin x')).toBe('(asin x)');
  });
  it('lettere greche nei nomi di funzione', () => {
    expect(collectUserFunctions(['γ(t)=(cos t, sin t)']).has('gamma')).toBe(true);
    expect(parseOne('γ(1)+2', ['γ(t)=(t,t)'])).toContain('(gamma 1)');
  });
});
