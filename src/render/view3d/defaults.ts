/** Settings shared by the 3D view and its tests, so that what is tested is what users see. */
export const HALF = 3; // initial sampled cube [-HALF, HALF]³
export const QUALITY = 56; // grid cells per axis for implicit surfaces and solids

/** Sampled-cube half-sizes the view can take (the box grows as the camera moves away, like the 2D zoom). */
export const HALF_LEVELS = [0.5, 1, 2, 3, 5, 8, 12, 20, 30, 50, 80, 120, 200] as const;
/** Camera distance / half-size of the initial view: the box always fills about the same part of the screen. */
export const DISTANCE_PER_HALF = 4.1;

/**
 * Half-size level for a camera at distance `d` from the origin. `current` gives hysteresis: the level
 * only changes when the wanted size leaves the band [0.72, 1.35] × current, so that scrolling does not
 * flicker between two levels (every change recomputes the geometry).
 */
export function halfForDistance(d: number, current: number): number {
  const target = d / DISTANCE_PER_HALF;
  let i = HALF_LEVELS.findIndex((h) => h === current);
  if (i < 0)
    i =
      HALF_LEVELS.findIndex((h) => h >= target) < 0
        ? HALF_LEVELS.length - 1
        : HALF_LEVELS.findIndex((h) => h >= target);
  while (i < HALF_LEVELS.length - 1 && target > (HALF_LEVELS[i] as number) * 1.35) i++;
  while (i > 0 && target < (HALF_LEVELS[i] as number) * 0.72) i--;
  return HALF_LEVELS[i] as number;
}

/** 1-2-5 spacing of the axis numbers so that each half-axis carries about 3 labels. */
export function tickStep(half: number): number {
  const raw = half / 3;
  const p = 10 ** Math.floor(Math.log10(raw));
  const m = raw / p;
  return (m <= 1.5 ? 1 : m <= 3.5 ? 2 : m <= 7.5 ? 5 : 10) * p;
}
