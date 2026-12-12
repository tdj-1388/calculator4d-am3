/** Okabe–Ito palette (colour-blind safe), without the low-contrast yellow. */
export const PALETTE = [
  '#0072B2',
  '#D55E00',
  '#009E73',
  '#CC79A7',
  '#E69F00',
  '#56B4E9',
  '#7A3E9D',
  '#444444',
] as const;

/** First palette colour not used by `used` (so colours stay stable when other rows are deleted). */
export function nextColor(used: readonly string[]): string {
  const free = PALETTE.find((c) => !used.includes(c));
  return free ?? (PALETTE[used.length % PALETTE.length] as string);
}

/** Row colour tinted for the k-th solid component: alternately lighter and darker, k = 0 is the row colour itself. */
export function tint(hex: string, k: number): string {
  if (k === 0) return hex;
  const amounts = [0, 0.45, -0.4, 0.7, -0.65];
  const a = amounts[k % amounts.length] as number;
  const ch = (i: number) => parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16);
  const mix = (v: number) => Math.round(a >= 0 ? v + (255 - v) * a : v * (1 + a));
  return '#' + [0, 1, 2].map((i) => mix(ch(i)).toString(16).padStart(2, '0')).join('');
}

export const colorOf = (index: number): string => PALETTE[index % PALETTE.length] as string;
