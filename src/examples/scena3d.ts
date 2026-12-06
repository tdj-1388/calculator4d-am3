/** Reference 3D scene (F3 acceptance: T2 solid, sphere, torus, helix, Möbius, field (y,-x,0)). */
export const SCENA_3D: string[] = [
  'x^2+y^2<=z<=1-x^2, x>=0, y>=0', // T2, appello 24/01/2025
  'x^2+y^2+z^2=4', // sphere
  '(sqrt(x^2+y^2)-2)^2+z^2=0.5', // torus
  '(cos(t), sin(t), t/4), 0<=t<=4pi', // helix
  '((2+u cos(v/2)) cos(v), (2+u cos(v/2)) sin(v), u sin(v/2)), -0.8<=u<=0.8, 0<=v<=2pi', // Möbius strip
  'F=(y,-x,0)', // field
  'z=sin(x)*cos(y)', // graph
];
