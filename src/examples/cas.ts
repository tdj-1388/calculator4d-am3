import type { CasOp } from '../cas/protocol';

/** Examples of the symbolic calculator (F4): T7 of docs/06, with the exact value expected from the oracle. */
export interface CasExample {
  titolo: string;
  op: CasOp;
  /** What to type in the CAS panel (our syntax). */
  expr: string;
  var: string;
  lo?: string;
  hi?: string;
  /** Exact expected result (oracle: tests/golden/casi_verificati.py), in our syntax. */
  atteso: string;
}

export const ESEMPI_CAS: CasExample[] = [
  {
    titolo: 'Integrale gaussiano',
    op: 'integrate',
    expr: 'e^(-x^2)',
    var: 'x',
    lo: '-oo',
    hi: 'oo',
    atteso: 'sqrt(pi)',
  },
  {
    titolo: 'Derivata di x³ sin x',
    op: 'diff',
    expr: 'x^3*sin(x)',
    var: 'x',
    atteso: '3*x^2*sin(x)+x^3*cos(x)',
  },
  {
    titolo: 'Taylor di sin x (ordine 6)',
    op: 'series',
    expr: 'sin(x)',
    var: 'x',
    atteso: 'x-x^3/6+x^5/120',
  },
  {
    titolo: 'Area della cardioide (a = 1)',
    op: 'integrate',
    expr: '(1+cos(u))^2/2',
    var: 'u',
    lo: '0',
    hi: '2*pi',
    atteso: '3*pi/2',
  },
];
