/** "Nice" level values (1-2-5 steps) covering [lo, hi] with about `count` levels. */
export function niceLevels(lo: number, hi: number, count: number): number[] {
  if (!(Number.isFinite(lo) && Number.isFinite(hi)) || hi <= lo || count < 1) return [];
  const raw = (hi - lo) / count;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const norm = raw / mag;
  const step = (norm < 1.5 ? 1 : norm < 3.5 ? 2 : norm < 7.5 ? 5 : 10) * mag;
  const out: number[] = [];
  const first = Math.ceil(lo / step - 1e-9);
  for (let k = first; k * step <= hi + step * 1e-9; k++) {
    out.push(Math.abs(k * step) < step * 1e-9 ? 0 : +(k * step).toPrecision(12));
  }
  return out;
}
