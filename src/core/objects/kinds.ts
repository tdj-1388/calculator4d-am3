/** Object kinds (docs/03). `empty` and `invalid` are row states, not graphical objects. */
export type ObjKind =
  | 'param'
  | 'function'
  | 'point'
  | 'graph2d'
  | 'implicit2d'
  | 'region2d'
  | 'parametric2d'
  | 'polar'
  | 'graph3d'
  | 'implicit3d'
  | 'solid'
  | 'parametric3d-curve'
  | 'parametric3d-surface'
  | 'field2d'
  | 'field3d'
  | 'ode-scalar'
  | 'ode-system'
  | 'manifold'
  | 'tool';

export type RowKind = ObjKind | 'empty' | 'invalid';
