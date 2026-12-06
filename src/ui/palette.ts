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

export const colorOf = (index: number): string => PALETTE[index % PALETTE.length] as string;
