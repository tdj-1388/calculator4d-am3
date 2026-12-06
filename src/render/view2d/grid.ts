/** Smallest 1-2-5 step ≥ raw. */
export function niceStep(raw: number): number {
  if (!(raw > 0) || !Number.isFinite(raw)) return 1;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const n = raw / mag;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * mag;
}

export interface Ticks {
  step: number;
  minorStep: number;
  /** Multiples of `step` inside [min, max]. */
  major: number[];
  /** Multiples of `minorStep` inside [min, max] that are not major. */
  minor: number[];
}

/**
 * Grid ticks for the interval [min,max] shown over `lengthPx` pixels, with a major line about every
 * `targetPx` pixels (adaptive: the step follows the zoom).
 */
export function ticks(min: number, max: number, lengthPx: number, targetPx = 90): Ticks {
  const span = max - min;
  const step = niceStep((span * targetPx) / Math.max(lengthPx, 1));
  const lead = step / Math.pow(10, Math.floor(Math.log10(step)));
  const minorStep = step / (lead === 2 ? 4 : 5);
  const major: number[] = [];
  const minor: number[] = [];
  const mul = (s: number, k: number) => +(k * s).toPrecision(12);
  for (let k = Math.ceil(min / step - 1e-9); k * step <= max + step * 1e-9; k++)
    major.push(mul(step, k));
  for (let k = Math.ceil(min / minorStep - 1e-9); k * minorStep <= max + minorStep * 1e-9; k++) {
    const v = mul(minorStep, k);
    if (Math.abs(v / step - Math.round(v / step)) > 1e-9) minor.push(v);
  }
  return { step, minorStep, major, minor };
}

/** Axis label for a tick value given the major step (decimals follow the step; exponent if extreme). */
export function formatTick(v: number, step: number): string {
  if (Math.abs(v) < step * 1e-9) return '0';
  const a = Math.abs(v);
  if (a >= 1e6 || a < 1e-4) return v.toExponential().replace('e+', 'e');
  const decimals = Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
  return v.toFixed(Math.min(decimals, 12));
}
