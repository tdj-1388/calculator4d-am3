import { describe, expect, it } from 'vitest';
import { nextColor, PALETTE, tint } from '../../../src/ui/palette';

describe('palette', () => {
  it('nextColor reuses the first free colour', () => {
    expect(nextColor([])).toBe(PALETTE[0]);
    expect(nextColor([PALETTE[0], PALETTE[2]])).toBe(PALETTE[1]);
  });
  it('tint keeps k=0 and gives distinct valid colours for k=1..4', () => {
    const base = PALETTE[0];
    expect(tint(base, 0)).toBe(base);
    const set = new Set([0, 1, 2, 3, 4].map((k) => tint(base, k)));
    expect(set.size).toBe(5);
    for (const c of set) expect(c).toMatch(/^#[0-9a-fA-F]{6}$/);
  });
});
