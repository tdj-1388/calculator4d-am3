# 01 — Programma del corso, notazioni e convenzioni

Fonte: trascrizioni `latex/*_trascritta.tex` (29/09 → 04/12/2026), note del docente `appunti prof/An3_DFA_2627_{1..5}_*`,
appelli 2023–2025. Per ogni argomento: **lezione → contenuti → feature dell'app**.
Quando serve il dettaglio di un enunciato, aprire il `.tex` della lezione indicata.

---

## Capitolo 1 — Varietà differenziali (`1_variaf`, lezioni 29/09 → 16/10)

| Lezione | Contenuti                                                                                                                                                 | Feature app                                                                  |
| ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| 29/09   | Coniche; funzioni vettoriali, jacobiana; omeomorfismi, diffeomorfismi; coordinate polari; **Dini in $\mathbb{R}^2$** (enunciato + dim.)                   | Jacobiana simbolica; test "è diffeomorfismo?"; Dini 2D                       |
| 01/10   | Derivate prima/seconda della funzione implicita; **Taylor della funzione implicita**; Dini in $\mathbb{R}^n$; Dini per sistemi; jacobiana della implicita | Taylor implicito di grado $k$; Dini per sistemi                              |
| 02/10   | Diffeomorfismo locale; **teorema della funzione inversa**; sviluppo dell'inversa; immersioni e sommersioni; curva a 8                                     | Inversa locale + Taylor dell'inversa; classificazione immersione/sommersione |
| 06/10   | Curve regolari: forma **parametrica / grafico / cartesiana**; passaggi tra forme; definizione di varietà; **equivalenza delle tre presentazioni**         | Convertitore tra forme                                                       |
| 08/10   | Superficie parametrica (dove è immersiva, auto-intersezioni); **spazio tangente** (vettoriale e affine); sfera nelle 3 forme; elica                       | Tangente/normale in ogni forma                                               |
| 13/10   | Esercizi spazio tangente; **estremi vincolati**, punti stazionari su $M$; caso parametrico                                                                | Ricerca stazionari su $M$                                                    |
| 14/10   | Spazio ortogonale; **moltiplicatori di Lagrange**; condizione di rango; equilibrio vincolato (guida rotante)                                              | Lagrange visuale ($\nabla f \parallel \nabla g$)                             |
| 15/10   | **Metodo generale estremi assoluti su compatto**; natura dei punti con Dini                                                                               | Wizard "estremi assoluti"                                                    |

### Enunciati chiave (forma usata nel corso)

- **Dini in $\mathbb{R}^2$.** $g\in C^k$ vicino a $(x_0,y_0)$, $g(x_0,y_0)=0$, $\partial_y g(x_0,y_0)\neq0$ ⇒ esiste $\varphi\in C^k$ locale con $g(x,\varphi(x))=0$ e
  $\varphi'(x)=-\dfrac{\partial_x g}{\partial_y g}(x,\varphi(x))$.
- **Dini per sistemi.** $G:\mathbb{R}^{n}\to\mathbb{R}^{m}$, minore $m\times m$ invertibile rispetto alle variabili da esplicitare ⇒ funzione implicita con $J_\varphi=-(\partial_{y}G)^{-1}\partial_{x}G$.
- **Funzione inversa.** $f\in C^k$, $\det J_f(x_0)\neq0$ ⇒ diffeomorfismo locale; $J_{f^{-1}}(f(x_0))=J_f(x_0)^{-1}$.
- **Immersione** $\gamma:\mathbb{R}^m\to\mathbb{R}^n$ ($m\le n$): jacobiana di rango $m$ (= dim. dominio).
  **Sommersione** $G:\mathbb{R}^n\to\mathbb{R}^p$ ($p\le n$): jacobiana di rango $p$ (= dim. codominio).
- **Varietà** $m$-dimensionale di classe $C^k$ in $\mathbb{R}^n$: localmente equivalenti (6/10)
  (1) immagine di immersione iniettiva omeomorfa sull'immagine (**parametrica**),
  (2) **grafico** di funzione $C^k$ di $m$ variabili sulle altre $n-m$,
  (3) luogo di zeri di una sommersione $G:\mathbb{R}^n\to\mathbb{R}^{n-m}$ (**cartesiana**).
- **Spazio tangente.** $T_pM=\operatorname{Im}J_\gamma(v_0)=\ker J_G(p)=$ grafico di $J_\varphi$. Normale $=(T_pM)^\perp=\operatorname{span}\{\nabla G_i(p)\}$.
- **Lagrange.** $p$ stazionario per $f$ su $M=\{G=0\}$ ⇔ $\nabla f(p)\in\operatorname{span}\{\nabla G_1(p),\dots,\nabla G_{n-m}(p)\}$ ⇔ $\operatorname{rank}\begin{pmatrix}\nabla f\\ J_G\end{pmatrix}(p)=n-m$.
- **Natura di un punto stazionario su $M$**: si parametrizza localmente (Dini, Taylor al 2° ordine) e si studia $f\circ\gamma$.
- **Metodo estremi assoluti (15/10)**: 1. compattezza (chiuso e limitato); 2. Weierstrass; 3. scomposizione in varietà (interno, facce, spigoli, vertici); 4. candidati su ogni pezzo; 5. confronto dei valori.

---

## Capitolo 2 — Integrazione multidimensionale (`2_intmul`, lezioni 20/10 → 29/10)

| Lezione | Contenuti                                                                                                                                                            | Feature app                                                          |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| 20/10   | Riemann multidimensionale e limiti; σ-algebre, misura di Lebesgue, Carathéodory, Vitali, trascurabili, q.o., Cantor                                                  | (solo teoria — schede esplicative)                                   |
| 22/10   | Funzioni misurabili/semplici; integrale di Lebesgue; Riemann ⇒ Lebesgue; impropri; **Fubini, Tonelli**; **cambio di variabile**                                      | Fubini con scelta fette; Tonelli per integrabilità; cambio variabile |
| 23/10   | Sferiche, affini; Fubini su domini (l'ordine conta); aree polari; volumi (cono, cilindro, sfera); **simmetrie**; variabili separate                                  | Libreria coordinate; rilevamento simmetrie                           |
| 27/10   | Integrale gaussiano; integrabilità al variare di parametri; **baricentro, momento d'inerzia**; **Guldino** (solidi); misura $k$-dim di parallelepipedo               | Baricentro/inerzia; Guldino                                          |
| 29/10   | **Gramiano**, Cauchy–Binet; **integrale su varietà**; indipendenza dalla parametrizzazione; curve, superfici, grafici; area semisfera in 3 modi; Guldino (superfici) | Integrali su varietà con elemento d'area automatico                  |
| 30/10   | Aree/baricentri di superfici; esercizi volumi in più modi                                                                                                            | "Calcola in più modi" e confronto                                    |

### Formule chiave

- **Fubini** con sezioni: $\vec x=(\vec x',\vec x'')$, $E_{\vec x'}=\{\vec x'':(\vec x',\vec x'')\in E\}$,
  $\displaystyle\int_E f=\int_{\pi'(E)}\Big(\int_{E_{\vec x'}}f(\vec x',\vec x'')\,d\vec x''\Big)d\vec x'$.
  Terminologia app: **per fili** ($\vec x''$ di dimensione 1: prima l'integrale su segmenti) e **per strati** ($\vec x'$ di dimensione 1: prima l'integrale su sezioni piane).
  [Inferenza: "fili/strati" è terminologia comune nei corsi italiani; nelle trascrizioni il docente usa "sezioni $E_{\vec x'}$, $E_{\vec x''}$". Mostrare entrambe.]
- **Tonelli**: $f\ge0$ misurabile ⇒ l'integrale iterato decide l'integrabilità. Uso tipico all'esame: integrabilità al variare di $\alpha$ spezzando il dominio dove $f$ ha segno costante.
- **Cambio di variabile**: $\displaystyle\int_{\Phi(U)}f=\int_U f\circ\Phi\,|\det J_\Phi|$.
- **Coordinate (convenzioni del corso)**:
  - polari $(\rho\cos\theta,\rho\sin\theta)$, $|\det J|=\rho$;
  - cilindriche $(\rho\cos\theta,\rho\sin\theta,z)$, $|\det J|=\rho$;
  - **sferiche $(\rho\cos\theta\sin\varphi,\ \rho\sin\theta\sin\varphi,\ \rho\cos\varphi)$, $\varphi\in[0,\pi]$ dall'asse $z$, $|\det J|=\rho^2\sin\varphi$**;
  - affini $\Phi(\vec t)=A\vec t+\vec b$, $|\det J|=|\det A|$.
- **Aree polari**: $\frac12\int_\alpha^\beta(\rho_2^2-\rho_1^2)\,d\theta$.
- **Simmetrie**: $T$ isometria con $T(E^\pm)=E^\mp$: $f\circ T=f$ ⇒ $2\int_{E^+}f$; $f\circ T=-f$ ⇒ $0$.
- **Baricentro** $\vec x_G=\frac1{|E|}\int_E\vec x$; **momento d'inerzia** rispetto a un asse: $\int_E d(\vec x,\text{asse})^2$.
- **Guldino**: volume di rotazione $=\alpha\, x_G\,\text{Area}$; area di rotazione $=\alpha\int_\Gamma x\,d\ell=\alpha x_G\,\ell(\Gamma)$.
- **Integrale su varietà**: $\displaystyle\int_M f\,d\lambda_M=\int_V f(\gamma(\vec v))\sqrt{\det(J_\gamma^TJ_\gamma)}\,d\vec v$.
  Superfici in $\mathbb{R}^3$: $d\sigma=\|\partial_1\gamma\wedge\partial_2\gamma\|\,dv_1dv_2$; grafici: $d\sigma=\sqrt{1+\|\nabla\Phi\|^2}\,d\vec x'$.
- **Cauchy–Binet**: $\det(A^TA)=\sum_I(\det A_I)^2$.

---

## Capitolo 3 — Integrazione dei campi vettoriali / Stokes (`3_stokes`, lezioni 30/10 → 10/11)

| Lezione | Contenuti                                                                                                          | Feature app                                     |
| ------- | ------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------- |
| 30/10   | Semispazio, **varietà con bordo**, interno e bordo                                                                 | Visualizzazione bordo                           |
| 03/11   | **Orientazione** di $\mathbb{R}^m$, aperti, varietà; atlanti orientati; Möbius; **orientazione indotta sul bordo** | Campo normale, freccia di percorrenza del bordo |
| 05/11   | **Flusso**; **formula del determinante**; **Gauss**; **Green**; aree con circuitazione                             | Flusso, Gauss, Green                            |
| 06/11   | **Teorema del gradiente**; **Kelvin–Stokes** (dim. via Green); verifica su calotta                                 | Kelvin–Stokes                                   |
| 10/11   | Esercitazione su appelli 24/01/2025 e 07/02/2025                                                                   | Libreria esempi d'esame                         |

### Convenzioni del corso (da rispettare nel codice)

- **Normale uscente per prima**: $(\vec e_1,\dots,\vec e_{m-1})$ positiva su $\partial\mathbb{H}^m$ ⇔ $(-\vec e_m,\vec e_1,\dots,\vec e_{m-1})$ positiva in $\mathbb{R}^m$.
  In pratica: per una regione piana il bordo è percorso in senso antiorario; per una superficie orientata da $\vec n$, il bordo è percorso lasciando la superficie a sinistra guardando da $\vec n$.
- **Formula del determinante** (flusso attraverso ipersuperficie parametrizzata $\gamma:V\subseteq\mathbb{R}^{n-1}\to\mathbb{R}^n$, orientata coerentemente):
  $\displaystyle\Phi_S(\vec G)=\int_V\det\big[\vec G(\gamma(\vec v))\ \big|\ J_\gamma(\vec v)\big]\,dv_1\cdots dv_{n-1}$ (prima colonna il campo).
- **Gauss**: $\displaystyle\int_E\operatorname{div}\vec F=\Phi_{+\partial E}(\vec F)$.
- **Green**: $\displaystyle\oint_{+\partial D}P\,dx+Q\,dy=\int_D(\partial_xQ-\partial_yP)$; area $=\oint x\,dy=-\oint y\,dx$.
- **Kelvin–Stokes**: $\displaystyle\oint_{+\partial S}\vec F\cdot d\vec x=\Phi_S(\nabla\wedge\vec F)$.
- **Gradiente**: $\int_\gamma\nabla U\cdot d\vec x=U(\text{fine})-U(\text{inizio})$.
- Notazione: $\vec F$, $\operatorname{div}$, $\operatorname{rot}=\nabla\wedge$, $\vec n$ normale, $d\sigma$, $d\ell$.

---

## Capitolo 4 — Teoria generale EDO (`4_edogen`, lezioni 12/11 → 24/11)

| Lezione | Contenuti                                                                                                                                       | Feature app                                        |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| 12/11   | Forma normale; ordine superiore → sistema; **problema di Cauchy**; **Cauchy–Lipschitz locale** (Volterra + contrazioni); stima di $\delta$      | Riduzione a sistema; check ipotesi C–L             |
| 13/11   | **Iterate di Picard**; unicità globale; soluzioni massimali; **fuga dai compatti**; C–L globale (crescita sublineare); EDO lineari              | Animazione iterate di Picard; intervallo massimale |
| 17/11   | **EDO autonome**; invarianza per traslazioni; orbite, **ritratto in fase**, equilibri, stabilità; RIF scalare dal grafico di $g$; effetto Allee | Ritratto in fase 1D/2D                             |
| 19/11   | Autonome 2° ordine; orbite chiuse ⇔ periodiche; campi gradiente; sistemi equivalenti; **integrali primi**; **integrale dell'energia**; pendolo  | Curve di livello dell'integrale primo              |
| 20/11   | Flusso di un sistema autonomo; integrali primi e **forme differenziali**; **fattore integrante**; **equazioni differenziali totali**            | E.d.t.: chiusura, fattore integrante               |
| 24/11   | E.d.t. a variabili separabili; **Lotka–Volterra** (equilibri, orbite, valori medi)                                                              | Preset Lotka–Volterra                              |

### Enunciati chiave

- Forma normale $y'=f(t,y)$, $f:\Omega\subseteq\mathbb{R}\times\mathbb{R}^n\to\mathbb{R}^n$.
- **C–L locale**: $f$ continua e localmente lipschitziana in $y$ uniformemente in $t$ (basta $\partial_y f$ continua) ⇒ esistenza e unicità locale.
- **Picard**: $\psi_0=y_0$, $\psi_{k+1}(t)=y_0+\int_{t_0}^tf(s,\psi_k(s))\,ds$.
- **Fuga dai compatti**: una soluzione massimale definita su $]a,b[$ con $b<\sup$ esce definitivamente da ogni compatto di $\Omega$.
- **C–L globale**: $\|f(t,y)\|\le\alpha(t)+\beta(t)\|y\|$ ⇒ soluzioni definite su tutto l'intervallo dei tempi.
- **Autonome**: $y'=g(y)$; equilibri $g(y^*)=0$; orbite disgiunte o coincidenti; RIF scalare dal segno di $g$.
- **Integrale primo** $H$: $\nabla H\cdot g\equiv0$; orbite ⊂ curve di livello di $H$. Energia per $x''=-U'(x)$: $E=\frac12 v^2+U(x)$.
- **E.d.t.** $P\,dx+Q\,dy=0$ associata al sistema $(\dot x,\dot y)=(Q,-P)$ (o multipli); esatta se forma chiusa su semplicemente connesso; fattore integrante $\mu$.

---

## Capitolo 5 — EDO lineari (`5_edolin`, lezioni 26/11 → 04/12, in corso)

| Lezione | Contenuti                                                                                                                            | Feature app                           |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------- |
| 26/11   | Sistemi lineari $y'=A(t)y+b(t)$; omogeneo; **matrice risolvente**; sistema completo                                                  | Risolvente simbolica                  |
| 27/11   | **Variazione delle costanti** (Lagrange); sovrapposizione; sistemi reali nel piano come eq. complesse; **EDO scalari di ordine $n$** | Solver passo-passo                    |
| 01/12   | Coeff. costanti; **matrice esponenziale** e proprietà; $e^{tA}$; autovalori/autovettori; autovalori complessi                        | $e^{tA}$ simbolica + ritratto lineare |
| 03/12   | Unico autovalore; **autospazi generalizzati**; caso non omogeneo                                                                     | Jordan/autospazi generalizzati        |
| 04/12   | Termine noto polinomio × esponenziale (metodo di somiglianza); ordine $n$; **equazioni di Eulero**                                   | Somiglianza; Eulero                   |

### Formule chiave

- $e^X=\sum X^n/n!$; $e^{X+Y}=e^Xe^Y$ se commutano; $e^{PXP^{-1}}=Pe^XP^{-1}$; $\det e^X=e^{\operatorname{tr}X}$.
- $e^{tA}=\Phi(t)\Phi(0)^{-1}$; $v e^{\lambda t}$ soluzione ⇔ $Av=\lambda v$.
- $\lambda\notin\mathbb{R}$: soluzioni reali $\operatorname{Re}(ve^{\lambda t})$, $\operatorname{Im}(ve^{\lambda t})$.
- Variazione costanti: $y(t)=\Phi(t)\big(\Phi(t_0)^{-1}y_0+\int_{t_0}^t\Phi(s)^{-1}b(s)\,ds\big)$.

**Nota**: il capitolo 5 può proseguire dopo il 04/12. Aggiornare questa sezione leggendo le nuove trascrizioni in `latex/`.

---

## Notazioni globali (macro delle trascrizioni)

`\R`, `\C`, `\N`, `\vF`=$\vec F$, `\vn`=$\vec n$, `\vt`=$\vec t$, `\vx`=$\vec x$, `\dive`=div, `\rot`=rot,
$d\lambda_M$ misura su varietà, $\Phi_S(\vec G)$ flusso, $+\partial S$ bordo orientato, R.I.F. = ritratto in fase,
e.d.t. = equazione differenziale totale. Usare le stesse in KaTeX nel pannello procedimento.
