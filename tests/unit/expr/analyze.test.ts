import { describe, expect, it } from 'vitest';
import { analyzeRows, type RowKind } from '@core/objects';

const kind = (src: string, others: string[] = []): RowKind => {
  const a = analyzeRows([src, ...others].map((s, i) => ({ id: `r${i}`, source: s })));
  return a.rows[0]!.kind;
};
const one = (src: string, others: string[] = []) =>
  analyzeRows([src, ...others].map((s, i) => ({ id: `r${i}`, source: s }))).rows[0]!;

describe('inferenza ObjKind: tabella sintassi docs/04', () => {
  it.each<[string, RowKind]>([
    ['f(x,y)=x^2+y^2', 'function'],
    ['x^2+y^2=1', 'implicit2d'],
    ['x^2+y^2+z^2=1', 'implicit3d'],
    ['x^2+y^2<=z<=1-x^2, x>=0, y>=0', 'solid'],
    ['(cos(t), sin(t), t), 0<=t<=4pi', 'parametric3d-curve'],
    ['(u cos v, u sin v, u^2), 0<=u<=1, 0<=v<=2pi', 'parametric3d-surface'],
    ['r=3-2sin(2theta), 0<=theta<=pi', 'polar'],
    ['F=(y,-x,0)', 'field3d'],
    ["y'=t*y", 'ode-scalar'],
    ["(x',y')=(x(x+y), x^2-y^2)", 'ode-system'],
    ["x''=-sin(x)", 'ode-scalar'],
    ['{g=2xy+z, h=yz-z^2}', 'manifold'],
  ])('%s -> %s', (src, k) => {
    expect(kind(src)).toBe(k);
  });
});

describe('inferenza ObjKind: casi di docs/02 (M1) e altri', () => {
  it.each<[string, RowKind]>([
    ['a=1.5', 'param'],
    ['b=2a+1', 'param'],
    ['P=(0,-1)', 'point'],
    ['Q=(a,b)', 'point'],
    ['y=sin(x)', 'graph2d'],
    ['y=a*sin(x)', 'graph2d'],
    ['x=1', 'graph2d'],
    ['x=sin(y)', 'graph2d'],
    ['z=x^2-y^2', 'graph3d'],
    ['z=1', 'graph3d'],
    ['x^2+y^2<=1', 'region2d'],
    ['x>=0', 'region2d'],
    ['y<x^2', 'region2d'],
    ['x^2+y^2<=z', 'solid'],
    ['(cos(t), sin(t))', 'parametric2d'],
    ['(cos(t), sin(t)), 0<=t<=2pi', 'parametric2d'],
    ['(cos(u)cos(v), cos(u)sin(v), sin(u))', 'parametric3d-surface'],
    ['F=(y,-x)', 'field2d'],
    ['(y,-x)', 'field2d'],
    ['gamma=(cos(t), sin(t), t)', 'parametric3d-curve'],
    ['x^2*y=1', 'implicit2d'],
    ['sin(x)=0', 'implicit2d'],
    ['x^2+y^2=r^2', 'implicit2d'],
    ['y=x^2+z', 'implicit3d'],
    ['x^2+y', 'function'],
    ['g=2xy+z', 'function'],
    ['y=3', 'graph2d'],
    ['', 'empty'],
    ['   ', 'empty'],
  ])('%s -> %s', (src, k) => {
    expect(kind(src)).toBe(k);
  });

  it('x=1 è un grafico, non un parametro (x è riservata)', () => {
    expect(one('x=1').defines).toBeUndefined();
  });
  it('r è speciale solo come lato sinistro', () => {
    expect(kind('r=2')).toBe('polar');
    expect(kind('x^2+y^2=r^2')).toBe('implicit2d');
    expect(one('x^2+y^2=r^2').freeParams).toEqual(['r']);
  });
  it('T è il tempo globale: non è uno slider', () => {
    const r = one('y=sin(x+T)');
    expect(r.kind).toBe('graph2d');
    expect(r.freeParams).toEqual([]);
    expect(r.vars).toEqual(['x', 'y', 'T']);
  });
});

describe('simboli riservati e errori semantici', () => {
  it.each([
    ['e=2', /costante riservata/],
    ['pi=3', /costante riservata/],
    ['t=3', /variabile riservata/],
    ['u=1', /variabile riservata/],
    ['T=2', /variabile riservata/],
    ['2', /costante senza nome/],
    ['1=1', /non contiene variabili/],
    ['f(1)=2', /non contiene variabili/],
    ['f(x,x)=2', /nomi distinti/],
    ['a=b=c', /Catena/],
    ['{x=1, 5}', /sistema/],
    ["(x',y')=(x)", /stesso numero/],
    ['(x,y,z,t)', /2 o 3/],
    ['(1,2,3,4)', /2 o 3/],
    ['(t,u,v)', /Troppi parametri/],
  ])('%s', (src, re) => {
    const r = one(src);
    expect(r.kind).toBe('invalid');
    expect(r.error?.message).toMatch(re);
  });
  it('errori di sintassi: kind invalid con messaggio e span', () => {
    const r = one('x^2+');
    expect(r.kind).toBe('invalid');
    expect(r.error?.message).toBeTruthy();
    expect(r.error?.span[0]).toBeGreaterThanOrEqual(0);
  });
  it('una riga con errore non fa fallire le altre', () => {
    const a = analyzeRows([
      { id: 'a', source: '2+' },
      { id: 'b', source: 'y=x^2' },
    ]);
    expect(a.rows.map((r) => r.kind)).toEqual(['invalid', 'graph2d']);
    expect(a.order).toEqual(['b']);
  });
});

describe('dipendenze, slider automatici, cicli', () => {
  it('parametro definito: nessuno slider automatico, dipendenza registrata', () => {
    const a = analyzeRows([
      { id: 'p', source: 'a=1.5' },
      { id: 'g', source: 'y=a*sin(x)' },
    ]);
    expect(a.rows[1]!.dependsOnRows).toEqual(['p']);
    expect(a.rows[1]!.freeParams).toEqual([]);
    expect(a.autoSliders).toEqual([]);
    expect(a.order).toEqual(['p', 'g']);
  });
  it('simbolo non definito: slider automatico (come Desmos)', () => {
    const a = analyzeRows([{ id: 'g', source: 'y=k*x+alpha' }]);
    expect(a.rows[0]!.freeParams.sort()).toEqual(['alpha', 'k']);
    expect(a.autoSliders.sort()).toEqual(['alpha', 'k']);
  });
  it('ordine topologico anche se la definizione sta dopo', () => {
    const a = analyzeRows([
      { id: 'g', source: 'y=a*x' },
      { id: 'p', source: 'a=2b' },
      { id: 'q', source: 'b=3' },
    ]);
    expect(a.order.indexOf('q')).toBeLessThan(a.order.indexOf('p'));
    expect(a.order.indexOf('p')).toBeLessThan(a.order.indexOf('g'));
  });
  it('funzione utente: dipendenza e definizione pronta per inline', () => {
    const a = analyzeRows([
      { id: 'f', source: 'f(x,y)=x^2+y^2' },
      { id: 'c', source: 'f(x,y)=1' },
      { id: 'h', source: 'z=f(x,y)+1' },
    ]);
    expect(a.rows[0]!.fnDef?.params).toEqual(['x', 'y']);
    expect(a.rows[2]!.dependsOnRows).toEqual(['f']);
    expect(a.rows[2]!.kind).toBe('graph3d');
  });
  it('definizione duplicata: la seconda è un errore', () => {
    const a = analyzeRows([
      { id: '1', source: 'a=1' },
      { id: '2', source: 'a=2' },
    ]);
    expect(a.rows[0]!.kind).toBe('param');
    expect(a.rows[1]!.kind).toBe('invalid');
    expect(a.rows[1]!.error?.message).toMatch(/già definito/);
  });
  it('ciclo a=b, b=a e autoriferimento a=a+1', () => {
    const a = analyzeRows([
      { id: '1', source: 'a=b' },
      { id: '2', source: 'b=a' },
      { id: '3', source: 'c=c+1' },
      { id: '4', source: 'y=x' },
    ]);
    expect(a.rows.map((r) => r.kind)).toEqual(['invalid', 'invalid', 'invalid', 'graph2d']);
    expect(a.rows[0]!.error?.message).toMatch(/circolare/);
    expect(a.rows[2]!.error?.message).toMatch(/circolare.*c → c/);
    expect(a.order).toEqual(['4']);
  });
  it('le incognite delle EDO non sono slider', () => {
    const a = analyzeRows([{ id: 'e', source: "w'=k*w" }]);
    expect(a.rows[0]!.kind).toBe('ode-scalar');
    expect(a.rows[0]!.freeParams).toEqual(['k']);
  });
  it('il nome definito non è un uso: F=(y,-x,0) non dipende da sé', () => {
    const a = analyzeRows([{ id: 'F', source: 'F=(y,-x,0)' }]);
    expect(a.rows[0]!.dependsOnRows).toEqual([]);
    expect(a.rows[0]!.defines).toBe('F');
  });
});

describe('intervalli dei parametri', () => {
  it('0<=t<=4pi e vincoli semplici', () => {
    const r = one('(cos(t), sin(t), t), 0<=t<=4pi, u>1');
    expect(r.ranges.map((x) => [x.variable, !!x.lo, !!x.hi, x.loStrict])).toEqual([
      ['t', true, true, false],
      ['u', true, false, true],
    ]);
  });
  it('disuguaglianze decrescenti e con simbolo a destra', () => {
    const r = one('(t,t), 4>=t>=1, 2<=u');
    const t = r.ranges.find((x) => x.variable === 't')!;
    expect(t.lo && t.hi).toBeTruthy();
    expect(r.ranges.find((x) => x.variable === 'u')?.lo).toBeTruthy();
  });
});

describe('valutazione dei parametri', () => {
  it('param in ordine di dipendenza, con slider automatici', async () => {
    const { evaluateParams } = await import('@core/objects');
    const a = analyzeRows([
      { id: '1', source: 'b=2a+k' },
      { id: '2', source: 'a=1.5' },
      { id: '3', source: 'y=b*x' },
    ]);
    const ev = evaluateParams(a, { k: 4 });
    expect(ev.values.get('a')).toBe(1.5);
    expect(ev.values.get('b')).toBe(7); // 2*1.5 + 4
    expect(ev.values.get('k')).toBe(4);
    expect(ev.errors.size).toBe(0);
  });
  it('slider senza valore: default 1', async () => {
    const { evaluateParams } = await import('@core/objects');
    const a = analyzeRows([{ id: '1', source: 'c=3k' }]);
    expect(evaluateParams(a, {}).values.get('c')).toBe(3);
  });
  it('usa le costanti pi ed e', async () => {
    const { evaluateParams } = await import('@core/objects');
    const a = analyzeRows([{ id: '1', source: 'w=2pi+e' }]);
    expect(evaluateParams(a, {}).values.get('w')).toBeCloseTo(2 * Math.PI + Math.E, 12);
  });
});

describe('funzioni con corpo a tupla, nomi greci, insiemi di livello', () => {
  it.each<[string, RowKind]>([
    ['gamma(t)=(cos(t), sin(t), t)', 'parametric3d-curve'],
    ['γ(t)=(cos t, sin t)', 'parametric2d'],
    ['γ(t)=(cos t, sin t, t), 0<=t<=2pi', 'parametric3d-curve'],
    ['F(x,y,z)=(y,-x,0)', 'field3d'],
    ['G(x,y)=(y,-x)', 'field2d'],
    ['Phi(u,v)=(u,v,u*v)', 'parametric3d-surface'],
  ])('%s -> %s', (src, k) => {
    const r = one(src);
    expect(r.kind).toBe(k);
    expect(r.defines).toBeTruthy();
  });
  it('γ è il nome gamma e non uno slider', () => {
    const r = one('γ(t)=(cos t, sin t)');
    expect(r.defines).toBe('gamma');
    expect(r.freeParams).toEqual([]);
  });
  it('f(x,y)=1 dopo la definizione di f è una curva di livello (implicita), con dipendenza da f', () => {
    const a = analyzeRows([
      { id: 'f', source: 'f(x,y)=x^2+y^2' },
      { id: 'c', source: 'f(x,y)=1' },
      { id: 'd', source: 'f(x,y)=4' },
    ]);
    expect(a.rows.map((r) => r.kind)).toEqual(['function', 'implicit2d', 'implicit2d']);
    expect(a.rows[1]!.defines).toBeUndefined();
    expect(a.rows[1]!.dependsOnRows).toEqual(['f']);
    expect(a.order.indexOf('f')).toBeLessThan(a.order.indexOf('c'));
  });
  it('un nome scalare duplicato resta un errore', () => {
    const a = analyzeRows([
      { id: '1', source: 'a=1' },
      { id: '2', source: 'a=2' },
    ]);
    expect(a.rows[1]!.error?.message).toMatch(/già definito/);
  });
  it.each([
    ['0<=t<=4pi', /disequazione non contiene/],
    ['a<1', /disequazione non contiene/],
    ['t^2+u=1', /equazione non contiene/],
  ])('senza x,y,z: %s è un errore', (src, re) => {
    const r = one(src);
    expect(r.kind).toBe('invalid');
    expect(r.error?.message).toMatch(re);
  });
});

describe('classificazione dopo l’espansione dei simboli nominati', () => {
  it('h=y^2, poi y=h+x: non è un grafico ma una curva implicita', () => {
    const a = analyzeRows([
      { id: 'h', source: 'h=y^2' },
      { id: 'c', source: 'y=h+x' },
    ]);
    expect(a.rows[0]!.kind).toBe('function');
    expect(a.rows[1]!.kind).toBe('implicit2d');
    expect(a.rows[1]!.vars).toEqual(['x', 'y']);
  });
  it('g=2xy+z, poi z=g+1: superficie implicita', () => {
    const a = analyzeRows([
      { id: 'g', source: 'g=2xy+z' },
      { id: 'c', source: 'z=g+1' },
    ]);
    expect(a.rows[1]!.kind).toBe('implicit3d');
  });
  it('g=x^2, poi y=g resta un grafico', () => {
    const a = analyzeRows([
      { id: 'g', source: 'g=x^2' },
      { id: 'c', source: 'y=g' },
    ]);
    expect(a.rows[1]!.kind).toBe('graph2d');
  });
  it('catena g=x^2, k=g+1, y=k+1: graph', () => {
    const a = analyzeRows([
      { id: 'g', source: 'g=x^2' },
      { id: 'k', source: 'k=g+1' },
      { id: 'c', source: 'y=k+1' },
    ]);
    expect(a.rows[2]!.kind).toBe('graph2d');
  });
});
