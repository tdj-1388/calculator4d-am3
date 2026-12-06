/** World-space axis-aligned rectangle. */
export interface Bounds {
  xmin: number;
  xmax: number;
  ymin: number;
  ymax: number;
}

/** Polyline as interleaved [x0, y0, x1, y1, ...] in world coordinates. */
export type Polyline = Float64Array;

export type Scalar2 = (x: number, y: number) => number;
