# 03 — Architettura

## Stack e motivazioni

| Ambito         | Scelta                                                            | Perché / note                                                       |
| -------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------- |
| Build          | Vite + TypeScript strict                                          | dev veloce, build statica per GitHub Pages                          |
| UI             | React 18+                                                         | ecosistema, componenti per lista espressioni                        |
| Stato          | Zustand (+ `immer`)                                               | semplice, serializzabile in URL                                     |
| 3D             | Three.js via `@react-three/fiber` + `@react-three/drei`           | camera orbitale, materiali, instancing per frecce                   |
| 2D             | Canvas 2D custom (layer sopra/sotto)                              | controllo totale stile Desmos; [v2] valutare WebGL per mappe colore |
| Input formule  | MathLive                                                          | tastiera matematica, output LaTeX e ASCII                           |
| Render formule | KaTeX                                                             | veloce, per il procedimento                                         |
| Simbolico      | Pyodide + SymPy in Web Worker                                     | CAS completo (solve, series, integrate, groebner, Matrix.exp)       |
| Numerico       | AST → funzione JS compilata; ODE RK45 proprio; quadrature proprie | indipendente dal CAS, gira a 60 fps                                 |
| Test           | Vitest, Playwright, oracolo SymPy (`tests/golden/`)               |                                                                     |
| Qualità        | ESLint, Prettier, `tsc --noEmit` in CI (GitHub Actions)           |                                                                     |

[Inferenza] Pyodide+SymPy pesa vari MB e impiega alcuni secondi al primo caricamento: caricarlo **lazy** al primo uso simbolico,
mostrare lo stato ("CAS in caricamento…"), cache del browser/Service Worker. Misurare in Fase 4 prima di decidere ottimizzazioni.

## Struttura cartelle

```
calcolatrice-an3/
├─ CLAUDE.md
├─ docs/
├─ src/
│  ├─ core/                  # matematica pura, testabile in Node, NIENTE React/Three
│  │  ├─ expr/               # tokenizer, parser (ASCII + LaTeX MathLive), AST, compile→JS, derivata simbolica leggera
│  │  ├─ objects/            # tipi di oggetto (Function, Curve, Surface, Region, Field, ODE…) + inferenza del tipo
│  │  ├─ numeric/            # linalg piccola, root finding, Newton, quadrature, cubature, Monte Carlo, RK45
│  │  ├─ geometry/           # marching squares/cubes, mesh parametriche, frecce, streamlines
│  │  ├─ manifolds/          # rango, tangente/normale, conversioni forme, orientazione
│  │  ├─ integration/        # region model, slicing (fili/strati), coordinate, simmetrie
│  │  ├─ fields/             # div, rot, flusso, circuitazione, verifiche Gauss/Green/Stokes
│  │  ├─ ode/                # solver, equilibri, linearizzazione, integrali primi, Picard
│  │  └─ steps/              # tipo Step, builder del procedimento, riferimenti alle lezioni
│  ├─ cas/                   # client del worker: API tipizzata, coda, timeout, cache
│  │  ├─ worker.ts           # carica Pyodide, esegue python/ *.py
│  │  └─ python/             # moduli python: dini.py, taylor.py, integrals.py, ode_linear.py…
│  ├─ render/
│  │  ├─ view2d/             # canvas 2D: assi, griglia, layer per oggetto
│  │  └─ view3d/             # scena R3F: mesh, frecce instanziate, clipping, colori
│  ├─ ui/                    # pannelli React: ExpressionList, Slider, Inspector, StepsPanel, TimePlayer, Toolbar
│  ├─ state/                 # store Zustand, serializzazione URL
│  └─ examples/              # esempi (JSON) dalla libreria appelli
├─ tests/
│  ├─ unit/                  # Vitest su core/
│  ├─ golden/                # casi_verificati.py + JSON attesi generati
│  └─ e2e/                   # Playwright
└─ public/
```

## Modello dati (bozza TypeScript)

```ts
type ObjId = string;

interface ExprRow {
  // una riga della lista
  id: ObjId;
  source: string; // testo ASCII canonico
  latex?: string;
  kind: ObjKind; // inferito
  style: { color: string; opacity: number; visible: boolean; lineWidth?: number };
  error?: string;
}

type ObjKind =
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
  | 'tool'; // 'tool' = risultato di uno strumento (tangente, Taylor, integrale…)

interface ToolRequest {
  // richiesta a uno strumento (Dini, integrale, verifica Gauss…)
  tool: ToolName;
  inputs: Record<string, ObjId | number | string>;
  options: Record<string, unknown>; // es. { degree: 3, solveFor: 'y', slicing: 'fili', order: ['z','y','x'] }
}

interface ToolResult<T = unknown> {
  value: T; // es. espressione LaTeX, numero, mesh
  exactness: 'exact' | 'numeric';
  numericCheck?: { value: number; errorEstimate: number };
  steps: Step[];
  warnings: string[];
}

interface Step {
  title: string; // "Verifico le ipotesi del Dini"
  text: string; // spiegazione in italiano
  latex?: string; // formula
  ref?: { lesson: string; theorem?: string }; // { lesson: '01/10', theorem: 'Dini in R^n' }
}
```

## Pipeline di un'espressione

1. `source` → **parser** → AST (`core/expr`). Errori → riga in rosso.
2. **Inferenza del tipo** (variabili libere, presenza di `=`, `<=`, tuple, apici) → `kind`.
3. **Compilazione** AST → `Function` JS (closure su parametri/slider). Ricompila solo se cambia la riga o un parametro dipendente (grafo delle dipendenze).
4. **Geometria** (`core/geometry`) in Web Worker numerico se pesante (marching cubes, mesh fitte).
5. **Render**: layer 2D o mesh 3D.
6. **Strumenti** (Dini, integrali…): `ToolRequest` → `cas/` (simbolico, async) **e** `core/numeric` (verifica) → `ToolResult` → pannello Procedimento.

## Worker

- **Numeric worker** (TS): mesh, marching cubes, integrazioni ODE lunghe, Monte Carlo. Comunicazione con `Transferable` (Float32Array).
- **CAS worker** (Pyodide): API RPC tipizzata, una coda, **timeout** (es. 10 s, configurabile) con annullamento (terminate + riavvio).
  Le funzioni Python ritornano JSON: `{ latex, sympy_srepr, steps: [...], exact: bool }`.
- Convertitore AST ↔ stringa SymPy in entrambe le direzioni (test di round-trip obbligatori).

## API CAS (prima versione)

| Funzione                                      | Input                                  | Output                                            |
| --------------------------------------------- | -------------------------------------- | ------------------------------------------------- |
| `simplify(e)`                                 | expr                                   | expr                                              |
| `jacobian(F, vars)`                           | vettore, variabili                     | matrice + rango generico                          |
| `criticalSet(G, vars)`                        | sommersione                            | punti/insiemi dove rango < pieno                  |
| `implicitTaylor(G, point, solveFor, degree)`  |                                        | polinomio + coefficienti + steps                  |
| `inverseTaylor(f, point, degree)`             |                                        | polinomio + steps                                 |
| `taylor(f, point, degree)`                    |                                        | polinomio                                         |
| `lagrange(f, G, vars)`                        |                                        | punti candidati + moltiplicatori                  |
| `implicitize(gamma, params)`                  | parametrica polinomiale/razionale/trig | equazione cartesiana (o fallimento motivato)      |
| `iteratedIntegral(f, bounds)`                 | estremi in ordine                      | valore esatto o forma non valutata                |
| `changeVars(f, region, Phi)`                  |                                        | integrando trasformato, nuovi estremi, $          | \det J | $   |
| `flux(G, gamma, params, bounds, orientation)` |                                        | valore + steps                                    |
| `lineIntegral(F, gamma, bounds)`              |                                        | valore                                            |
| `odeLinearSolve(A, b, t0, y0)`                |                                        | soluzione esplicita, $e^{tA}$                     |
| `dsolve(eq, ics)`                             | scalare/2° ordine                      | soluzione o fallimento                            |
| `firstIntegralCheck(H, g)`                    |                                        | bool + espressione $\nabla H\cdot g$ semplificata |

## Stato e URL

- Store: `rows`, `viewport2d`, `camera3d`, `time`, `settings`, `toolResults` (cache per hash della richiesta).
- Serializzazione compatta (JSON → LZ-string) nell'hash URL. Versionare lo schema (`v: 1`).

## Performance (budget)

- Rendering 60 fps con ≤ 20 oggetti tipici. [obiettivo]
- Marching cubes: griglia adattiva 64³ di default, 128³ su richiesta. [Inferenza: valori da tarare]
- Mai chiamare il CAS dentro il loop di rendering.
