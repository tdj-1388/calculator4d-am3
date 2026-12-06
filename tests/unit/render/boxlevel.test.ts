import { describe, expect, it } from 'vitest';
import {
  DISTANCE_PER_HALF,
  HALF,
  HALF_LEVELS,
  halfForDistance,
  tickStep,
} from '../../../src/render/view3d/defaults';

describe('sampled cube follows the camera distance (zoom out shows more space)', () => {
  const initialDistance = Math.hypot(7.2, -8.4, 5.8); // camera of the initial view

  it('the initial camera gives the initial half-size', () => {
    expect(halfForDistance(initialDistance, HALF)).toBe(HALF);
    expect(initialDistance / DISTANCE_PER_HALF).toBeCloseTo(HALF, 0);
  });

  it('moving away enlarges the cube monotonically; moving closer shrinks it', () => {
    let h: number = HALF;
    const seen: number[] = [];
    for (let d = initialDistance; d < 800; d *= 1.05) {
      h = halfForDistance(d, h);
      seen.push(h);
    }
    expect(seen).toEqual([...seen].sort((a, b) => a - b));
    expect(seen.at(-1)).toBeGreaterThanOrEqual(120);
    for (let d = 800; d > 2; d /= 1.05) {
      const next = halfForDistance(d, h);
      expect(next).toBeLessThanOrEqual(h);
      h = next;
    }
    expect(h).toBeLessThanOrEqual(1);
  });

  it('hysteresis: dithering around a threshold does not flip between levels', () => {
    let h = halfForDistance(3.9 * DISTANCE_PER_HALF, 3); // 3.9 is inside the band of level 3
    expect(h).toBe(3);
    const changes: number[] = [];
    for (let i = 0; i < 20; i++) {
      const d = (i % 2 ? 2.4 : 4.0) * DISTANCE_PER_HALF; // both inside [0.72, 1.35] × 3 = [2.16, 4.05]
      const next = halfForDistance(d, h);
      if (next !== h) changes.push(next);
      h = next;
    }
    expect(changes).toEqual([]);
  });

  it('always returns one of the levels', () => {
    for (const d of [0.1, 1, 12, 99, 1e5]) expect(HALF_LEVELS).toContain(halfForDistance(d, HALF));
  });

  it('axis numbers use a 1-2-5 step', () => {
    expect([0.5, 1, 3, 5, 8, 12, 30, 200].map(tickStep)).toEqual([0.2, 0.2, 1, 2, 2, 5, 10, 50]);
  });
});
