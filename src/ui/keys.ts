import type { CoordSystem } from '@core/objects';
import type { KeyInsert } from './fieldRegistry';

export interface Key extends KeyInsert {
  label: string;
  title?: string;
  /** Pressing this key marks the row as written in the active coordinate system. */
  coord?: boolean;
  wide?: boolean;
}

const k = (label: string, text: string, rest: Partial<Key> = {}): Key => ({ label, text, ...rest });
const fn = (name: string, latexName = name): Key =>
  k(name, `${name}()`, { latex: `\\${latexName}\\left(#?\\right)`, back: 1 });

export const DIGITS: Key[] = [
  k('7', '7'),
  k('8', '8'),
  k('9', '9'),
  k('4', '4'),
  k('5', '5'),
  k('6', '6'),
  k('1', '1'),
  k('2', '2'),
  k('3', '3'),
  k('0', '0'),
  k('.', '.', { title: 'Separatore decimale' }),
  k(',', ', ', { latex: ',', title: 'Virgola (tuple, clausole)' }),
];

export const OPERATORS: Key[] = [
  k('+', '+'),
  k('−', '-', { latex: '-' }),
  k('×', '*', { latex: '\\cdot ' }),
  k('÷', '/', { latex: '\\frac{#?}{#?}', title: 'Frazione' }),
  k('xⁿ', '^', { latex: '^{#?}', title: 'Potenza' }),
  k('x²', '^2', { latex: '^{2}' }),
  k('√', 'sqrt()', { latex: '\\sqrt{#?}', back: 1 }),
  k('|x|', 'abs()', { latex: '\\left|#?\\right|', back: 1 }),
  k('(', '('),
  k(')', ')'),
  k('=', '='),
  k('π', 'pi', { latex: '\\pi ' }),
  k('<', '<'),
  k('>', '>'),
  k('≤', '<=', { latex: '\\le ' }),
  k('≥', '>=', { latex: '\\ge ' }),
];

export const FUNCTIONS: Key[] = [
  fn('sin'),
  fn('cos'),
  fn('tan'),
  k('asin', 'asin()', { latex: '\\arcsin\\left(#?\\right)', back: 1 }),
  k('acos', 'acos()', { latex: '\\arccos\\left(#?\\right)', back: 1 }),
  k('atan', 'atan()', { latex: '\\arctan\\left(#?\\right)', back: 1 }),
  fn('sinh'),
  fn('cosh'),
  fn('tanh'),
  k('ln', 'ln()', { latex: '\\ln\\left(#?\\right)', back: 1 }),
  k('exp', 'exp()', { latex: 'e^{#?}', back: 1 }),
  k('e', 'e'),
];

/** Free names: parametrisation variables, time and the usual slider letters. */
export const PARAMS: Key[] = [
  k('t', 't'),
  k('u', 'u'),
  k('v', 'v'),
  k('T', 'T', { title: 'Tempo globale (animazione)' }),
  k('a', 'a'),
  k('b', 'b'),
  k('c', 'c'),
  k('k', 'k'),
];

export interface CoordTab {
  id: CoordSystem;
  label: string;
  hint: string;
  keys: Key[];
}

const rho = k('ρ', 'rho', { latex: '\\rho ', coord: true, title: 'ρ (raggio)' });
const theta = k('θ', 'theta', { latex: '\\theta ', coord: true, title: 'θ (angolo nel piano xy)' });
const phi = k('φ', 'phi', { latex: '\\varphi ', coord: true, title: 'φ (angolo dall’asse z)' });

export const COORD_TABS: CoordTab[] = [
  {
    id: 'cartesian',
    label: 'Cartesiane',
    hint: '(x, y, z)',
    keys: [k('x', 'x'), k('y', 'y'), k('z', 'z')],
  },
  {
    id: 'polar',
    label: 'Polari',
    hint: '(ρ cosθ, ρ sinθ)',
    keys: [rho, theta, k('x', 'x'), k('y', 'y')],
  },
  {
    id: 'cylindrical',
    label: 'Cilindriche',
    hint: '(ρ cosθ, ρ sinθ, z)',
    keys: [rho, theta, k('z', 'z')],
  },
  {
    id: 'spherical',
    label: 'Sferiche',
    hint: '(ρ cosθ sinφ, ρ sinθ sinφ, ρ cosφ), φ ∈ [0,π] dall’asse z',
    keys: [rho, theta, phi],
  },
];
