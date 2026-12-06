/** Esempi della sintassi di input (docs/04): usati per l'onboarding e come test di regressione. */
export interface Example {
  titolo: string;
  righe: string[];
  /** ObjKind atteso della prima riga. */
  kind: string;
}

export const ESEMPI_SINTASSI: Example[] = [
  { titolo: 'Funzione di due variabili', righe: ['f(x,y)=x^2+y^2'], kind: 'function' },
  { titolo: 'Circonferenza (curva implicita)', righe: ['x^2+y^2=1'], kind: 'implicit2d' },
  { titolo: 'Sfera (superficie implicita)', righe: ['x^2+y^2+z^2=1'], kind: 'implicit3d' },
  {
    titolo: 'Solido da disequazioni (appello 24/01/2025)',
    righe: ['x^2+y^2<=z<=1-x^2, x>=0, y>=0'],
    kind: 'solid',
  },
  { titolo: 'Elica', righe: ['(cos(t), sin(t), t), 0<=t<=4pi'], kind: 'parametric3d-curve' },
  {
    titolo: 'Paraboloide parametrico',
    righe: ['(u cos v, u sin v, u^2), 0<=u<=1, 0<=v<=2pi'],
    kind: 'parametric3d-surface',
  },
  {
    titolo: 'Curva polare (appello 24/01/2025)',
    righe: ['r=3-2sin(2theta), 0<=theta<=pi'],
    kind: 'polar',
  },
  { titolo: 'Campo vettoriale', righe: ['F=(y,-x,0)'], kind: 'field3d' },
  { titolo: 'EDO scalare', righe: ["y'=t*y"], kind: 'ode-scalar' },
  { titolo: 'Sistema autonomo', righe: ["(x',y')=(x(x+y), x^2-y^2)"], kind: 'ode-system' },
  { titolo: 'EDO del secondo ordine', righe: ["x''=-sin(x)"], kind: 'ode-scalar' },
  { titolo: 'Varietà da sistema', righe: ['{g=2xy+z, h=yz-z^2}'], kind: 'manifold' },
  { titolo: 'Grafico con parametro', righe: ['a=1.5', 'y=a*sin(x)'], kind: 'param' },
];
