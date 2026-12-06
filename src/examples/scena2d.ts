/** Scena di riferimento per le prestazioni 2D (10 oggetti) e galleria dei casi di accettazione di F2. */
export const SCENA_10_OGGETTI: string[] = [
  'x^2+y^2=1', // cerchio
  'x^2-y^2=1', // iperbole
  '(x^2+y^2)^2=4(x^2-y^2)', // lemniscata (punto singolare)
  'x^2(1-x^2)=y^2', // curva a 8 (lez. 08/10)
  'x^2+y^2<=2, y>=x', // regione
  'y=sin(x)', // grafico
  'y=a*cos(2x)', // grafico con parametro (slider)
  'r=3-2sin(2theta), 0<=theta<=pi', // T1, appello 24/01/2025
  '(cos(t)+0.5cos(3t), sin(t)), 0<=t<=2pi', // parametrica
  'f(x,y)=x^2-y^2', // curve di livello
];

export const ESEMPI_2D: { titolo: string; righe: string[] }[] = [
  { titolo: 'Curva polare (appello 24/01/2025)', righe: ['r=3-2sin(2theta), 0<=theta<=pi'] },
  { titolo: 'Lemniscata: punto singolare', righe: ['(x^2+y^2)^2=4(x^2-y^2)'] },
  { titolo: 'Curva a 8 (lez. 08/10)', righe: ['x^2(1-x^2)=y^2'] },
  { titolo: 'Cerchio e iperbole', righe: ['x^2+y^2=1', 'x^2-y^2=1'] },
  { titolo: 'Curve di livello di una sella', righe: ['f(x,y)=x^2-y^2'] },
  { titolo: 'Disco sopra una retta', righe: ['x^2+y^2<=2, y>=x'] },
  { titolo: 'Punto trascinabile', righe: ['P=(0,-1)', 'x^2+y^2=1'] },
];
