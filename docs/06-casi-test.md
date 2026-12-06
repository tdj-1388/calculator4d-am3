# 06 — Casi d'oro (test di regressione)

Tutti i valori marcati **[verified]** sono stati ricalcolati con SymPy da `tests/golden/casi_verificati.py`
(38/38 controlli superati, output in `tests/golden/casi_attesi.json`). Le fonti sono gli appelli in
`appunti one drive/Esercizi/Prove d'esame/`. Ogni caso diventa: (1) un test unitario su `core/`/`cas/`,
(2) un esempio caricabile in `src/examples/`, (3) un test e2e per i casi principali.

> Regola: se l'app dà un risultato diverso, il bug è nell'app finché non si dimostra il contrario rieseguendo l'oracolo.

---

## T1 — Appello 24/01/2025, Es. 1 (curva polare, area, estremi)

Input: $\Gamma:\ \rho(\theta)=3-2\sin2\theta$, $0\le\theta\le\pi$; $A$ = regione tra $\Gamma$ e asse $x$; $f=x-y$.

| Richiesta                                                                                                            | Atteso                                                                                                                                         |
| -------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Retta tangente in $\theta=\pi/2$                                                                                     | punto $(0,3)$, direzione $(-3,4)$, cioè $y=-\tfrac43x+3$ **[verified]**                                                                        |
| Area di $A$                                                                                                          | $\tfrac{11\pi}{2}$ **[verified]**                                                                                                              |
| Estremi assoluti di $f$ su $A$                                                                                       | max $3$ in $Q(3,0)$; min $-5\sqrt2$ in $R(-\tfrac52\sqrt2,\tfrac52\sqrt2)$ ($\theta=3\pi/4$) **[verified]** (anche con campionamento numerico) |
| Feature coperte: curva polare, tangente, area polare, wizard estremi su compatto (interno, arco, segmento, vertici). |

## T2 — Appello 24/01/2025, Es. 2 (solido, volume, Gauss)

Input: $E=\{x^2+y^2\le z\le1-x^2,\ x\ge0,\ y\ge0\}$, $\vec F=(y,-x,0)$.

| Richiesta                                                                                                                                     | Atteso                                                                                                             |
| --------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Proiezione $D$                                                                                                                                | quarto di ellisse $2x^2+y^2\le1$, $x,y\ge0$                                                                        |
| Area della componente $C$ (piano $xz$, tra $z=x^2$ e $z=1-x^2$)                                                                               | $\tfrac{\sqrt2}{3}$ **[verified]**                                                                                 |
| Volume di $E$                                                                                                                                 | $\tfrac{\sqrt2\,\pi}{16}$ **[verified]** (calcolato dall'oracolo; non presente nel testo estratto della soluzione) |
| $\operatorname{div}\vec F$                                                                                                                    | $0$ ⇒ flusso uscente totale $0$ (Gauss) **[verified]**                                                             |
| Feature coperte: solido da disuguaglianze, 4 componenti di $\partial E$, slicing, verifica Gauss per componenti.                              |
| Da aggiungere: baricentro di $C$ e verifica Kelvin–Stokes sulla componente $S\subset\{z=1-x^2\}$ (ricalcolare con l'oracolo prima di usarli). |

## T3 — Appello 22/01/2024, Es. 1 (curve di livello, estremi su $K$)

Input: $g=\sqrt{x^2+y^2}-2x-y$, $\Gamma=\{g=2\}$, $P(0,-1)$, $f=3x+y$, $K=\Gamma\cap\{x^2+y^2\le1\}$.

| Richiesta                   | Atteso                                                                                                              |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| $P\in\Gamma$, $\nabla g(P)$ | $g(P)=2$, $\nabla g(P)=(-2,-2)$ **[verified]**                                                                      |
| Tangente in $P$             | $y=-1-x$ (segue da $\nabla g(P)$) **[verified]**                                                                    |
| Candidati                   | $A(-\tfrac23,0)$, $P(0,-1)$, $Q(-\tfrac45,\tfrac35)$ tutti su $\Gamma$ **[verified]**                               |
| Valori                      | $f(A)=-2$, $f(P)=-1$, $f(Q)=-\tfrac95$ ⇒ max $-1$ in $P$, min $-2$ in $A$ **[verified]**                            |
| Curve di livello regolari   | tutte tranne quella di livello $0$ (punto angoloso in $O$) [Non verificato dall'oracolo: dal testo della soluzione] |

## T4 — Appello 07/02/2025, Es. 1 (tangente, natura di punto stazionario su $\Gamma$)

Input: $g=\log(x^2+y^2)-2x+y$, $P(\tfrac35,-\tfrac45)$, $Q(1,0)$.

| Richiesta             | Atteso                                                                                                         |
| --------------------- | -------------------------------------------------------------------------------------------------------------- |
| $g(P)$, $\nabla g(P)$ | $-2$, $(-\tfrac45,-\tfrac35)$ ⇒ tangente $y=-\tfrac43x$ **[verified]**                                         |
| Dini in $Q$: $y(x)$   | $y'(1)=0$, $y''(1)=2$ ⇒ $Q$ stazionario per la coordinata $y$ su $\Gamma$, minimo locale di $y$ **[verified]** |

## T5 — Appello 20/08/2025, Es. 1 (Taylor implicito al 2° ordine)

Input: $g=y\,e^{x+2y}+2x$, $\Gamma=\{g=3\}$, $P(2,-1)$.

| Richiesta              | Atteso                                                                             |
| ---------------------- | ---------------------------------------------------------------------------------- |
| $g(P)$                 | $3$ **[verified]**                                                                 |
| $y(x)$ attorno a $x=2$ | $y'(2)=1$, $y''(2)=-3$ ⇒ $y(x)=-1+(x-2)-\tfrac32(x-2)^2+o((x-2)^2)$ **[verified]** |

## T6 — Appello 19/06/2025, Es. 1 (superficie di livello, piano tangente)

Input: $g=3xyz-x^3+3y^2$, $S=\{g=3\}$, $P(0,1,2)$.

| Richiesta             | Atteso                                                                                           |
| --------------------- | ------------------------------------------------------------------------------------------------ |
| $g(P)$, $\nabla g(P)$ | $3$, $(6,6,0)$ ⇒ piano tangente $x+y=1$ **[verified]**                                           |
| Livelli regolari      | tutti tranne al più il livello $0$ (gradiente nullo sull'asse $z$) [Non verificato dall'oracolo] |

## T7 — Formule notevoli (lezioni 23/10, 27/10, 29/10)

| Quantità                              | Atteso                                                                                                           |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| $                                     | \det J                                                                                                           | $ sferiche (convenzione corso) | $\rho^2\sin\varphi$ **[verified]** |
| Area sfera / volume palla             | $4\pi R^2$ / $\tfrac43\pi R^3$ **[verified]**                                                                    |
| Area toro (raggi $R$, $r$)            | $4\pi^2Rr$ (integrale diretto = Guldino) **[verified]**                                                          |
| Area laterale cono                    | $\pi R\sqrt{R^2+h^2}$ **[verified]**                                                                             |
| Integrale gaussiano                   | $\int_{\mathbb{R}}e^{-x^2}dx=\sqrt\pi$ **[verified]**                                                            |
| Area cardioide $\rho=a(1+\cos\theta)$ | $\tfrac32\pi a^2$ **[verified]** (con $\rho=2a(1+\cos\theta)$ si ottiene $6\pi a^2$, valore del riepilogo 23/10) |

## T8 — EDO lineari (01/12; appello 19/06/2025 Es. 3c)

| Richiesta                                             | Atteso                                                                           |
| ----------------------------------------------------- | -------------------------------------------------------------------------------- |
| Autovalori di $\begin{pmatrix}0&-5\\1&4\end{pmatrix}$ | $2\pm i$ (spirali uscenti) **[verified]**                                        |
| $\det e^{tA}$                                         | $e^{4t}=e^{t\operatorname{tr}A}$ **[verified]**                                  |
| $(\dot x,\dot y)=(4y,x)$, $(x(0),y(0))=(2,-1)$        | $(x,y)=(2e^{-2t},-e^{-2t})$ (dato su autovettore di $\lambda=-2$) **[verified]** |

## T9 — Lotka–Volterra (24/11)

$\dot x=x(\alpha-\beta y)$, $\dot y=y(-\gamma+\delta x)$: $H=\delta x-\gamma\log x+\beta y-\alpha\log y$ è integrale primo ($\dot H\equiv0$) **[verified]**.

## T10 — Taylor implicito (controllo base)

$x^2+y^2=1$ attorno a $(0,1)$, grado 4: $y=1-\tfrac{x^2}{2}-\tfrac{x^4}{8}$ **[verified]**.

---

## Casi da aggiungere (backlog, da verificare con l'oracolo prima dell'uso)

- 03/07/2025 Es. 1: curva come intersezione $(2xy+z,\ yz-z^2)$, parametrizzazione al 2° ordine in $P(0,1,-1)$ (Dini per sistemi).
- 09/02/2024 Es. 1: $\Gamma_\alpha$ = paraboloide ∩ quadrica, regolarità al variare di $\alpha$.
- 22/01/2024 Es. 3: sistema $(x(x+y),\ x^2-y^2)$, equilibri, orbite, soluzioni con dati $(-3,-1)$, $(-1,1)$.
- 23/01/2023 Es. 1: spirale di Archimede $\rho=2a\theta$, baricentro, integrabilità di $x^m(x^2+y^2)^n$.
- 23/01/2023 Es. 2: solido con sezioni a triangoli rettangoli isosceli (Kelvin–Stokes, Gauss).
- Esempi svolti dalle lezioni 10/11 (esercitazione) e dalle "Risolti dal prof".
- Quiz (`Prove d'esame/Quiz/`) come domande rapide per la modalità esercizio.
