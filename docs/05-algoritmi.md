# 05 — Algoritmi consigliati

Etichette: le scelte sono raccomandazioni progettuali [Inferenza]; vanno validate con i test di `docs/06`.

## Espressioni

- Parser **Pratt** (precedenze, moltiplicazione implicita `2x`, `x y`, funzioni `sin x`), nodi: Num, Sym, Call, BinOp, UnOp, Tuple, Relation, Derivative.
- Compilazione AST → `new Function(...)` con whitelist di funzioni (no `eval` di input arbitrario fuori dalla whitelist).
- Derivata simbolica leggera in TS (regole base) per gradienti/jacobiane **numeriche veloci** nei render; per tutto il resto il CAS.
- Valutazione su intervalli (interval arithmetic) per le curve implicite: scarta celle senza zeri. [v2]

## Curve e superfici implicite

- **2D**: marching squares su griglia adattiva (quadtree) + raffinamento con Newton sul segmento; rileva **punti singolari** dove $\|\nabla F\|<\varepsilon$ (marcati in rosso).
- **3D**: marching cubes (o _surface nets_ per mesh più lisce) su griglia uniforme 64³, raffinamento opzionale; normali da $\nabla F$ analitico.
- Regioni/solidi da disequazioni: 2D → campionamento + contorno; 3D → funzione indicatrice "smooth" $\max_i g_i$ (con $g_i\le0$) poi marching cubes; colorare ogni faccia secondo quale $g_i$ è attiva.

## Varietà

- **Rango**: jacobiana simbolica, minori; insieme critico = soluzioni simultanee dei minori massimali nulli (SymPy `solve`/`groebner`). Numericamente: SVD per evidenziare.
- **Tangente in due modi**: (a) $\nabla G(p)\cdot(x-p)=0$ / $\ker J_G(p)$; (b) $\gamma(v_0)+J_\gamma(v_0)\,s$ con $\gamma$ da Dini.
- **Implicitizzazione** parametrica→cartesiana: polinomiale/razionale → base di Gröbner eliminando i parametri; trigonometrica → sostituzione $c=\cos u,\ s=\sin u$ con $c^2+s^2=1$ e poi Gröbner. Se fallisce: messaggio chiaro + solo forma locale.
- **Orientazione indotta sul bordo**: per regione $E=\{g\le0\}$ normale uscente $\nabla g/\|\nabla g\|$; per superficie con normale $\vec n$ e bordo $\gamma$: verso positivo se $(\vec n\wedge\gamma')\cdot\vec\nu_{\text{uscente nel piano tangente}}<0$, cioè $\gamma'$ è $\vec n\wedge\vec\nu$ (lascia $S$ a sinistra). Test numerico con prodotto misto, unit test con calotta e semisfera.

## Dini / Taylor implicito di grado $k$

Procedimento (identico a quello d'esame):

1. Verifica $G(p)=0$ e $\partial_{y}G(p)\neq0$ (o minore invertibile per sistemi).
2. Sostituisci $y=\varphi(x)$ simbolico, deriva l'identità $G(x,\varphi(x))\equiv0$ $k$ volte, valuta in $p$ risolvendo a cascata per $\varphi^{(j)}(x_0)$.
3. Alternativa più rapida (default per $k$ alto): ansatz polinomiale $\varphi(x)=y_0+\sum_{j=1}^k c_j(x-x_0)^j$, espandi $G$ in serie fino all'ordine $k$, eguaglia a zero coefficiente per coefficiente (sistema triangolare).
4. Multivariato ($\mathbb{R}^n$): ansatz con multi-indici $|\alpha|\le k$.
5. Output: polinomio, coefficienti, retta/piano tangente (ordine 1), concavità/natura (ordine 2).
   Controllo incrociato: i due metodi devono coincidere (test).

## Estremi assoluti su compatto (wizard)

1. Compattezza: disuguaglianze larghe di funzioni continue ⇒ chiuso; limitatezza: stima numerica (bounding box per campionamento) + messaggio "da dimostrare" se non certificabile.
2. **Stratificazione**: per $K=\{g_1\le0,\dots,g_r\le0\}$, per ogni sottoinsieme $I$ di vincoli attivi: pezzo $\{g_i=0\ (i\in I),\ g_j<0\ (j\notin I)\}$ (interno se $I=\emptyset$, facce, spigoli, vertici).
3. Su ogni pezzo: Lagrange simbolico (o parametrizzazione), filtro dei candidati che rispettano le disuguaglianze strette.
4. Tabella valori, max/min. Verifica numerica con campionamento denso di $K$ (il massimo campionato non deve superare quello trovato).

## Integrazione

- **Slicing (domini normali)**: dato $E$ da disuguaglianze e un ordine di integrazione $(x_{\sigma(1)},\dots)$:
  per la variabile interna risolvi le disuguaglianze rispetto ad essa (SymPy `reduce_inequalities`/`solveset`) ottenendo $a(\cdot)\le x\le b(\cdot)$ con max/min di più funzioni; i punti dove cambia il max/min (intersezioni) spezzano il dominio esterno in più pezzi. Proiezione $\pi'(E)$ via eliminazione.
  Limite noto: il caso generale è una decomposizione algebrica cilindrica — se SymPy non ci riesce, chiedere all'utente gli estremi e **verificarli numericamente** (Monte Carlo: stessa misura).
- **Per strati** in 3D: sezione $E_z$ calcolata come regione 2D, area simbolica se possibile, poi integrale in $z$.
- **Cambio di variabili**: libreria `Coordinates` con $\Phi$, inverso, $|\det J|$, dominio naturale. Euristiche di proposta: termini $x^2+y^2$ → polari/cilindriche; $x^2+y^2+z^2$ → sferiche; $x^2/a^2+y^2/b^2$ → polari ellittiche; disuguaglianze lineari → affini. Trasforma disuguaglianze, semplifica, riconosci rettangoli.
- **Simmetrie**: testa $f(Tx)=\pm f(x)$ e $T(E)=E$ per $T\in\{$riflessioni sugli assi/piani coordinati, rotazioni di $\pi$, scambio variabili$\}$ simbolicamente.
- **Integrabilità al variare di $\alpha$**: individua i punti di singolarità (denominatori nulli, bordo non limitato), passa in coordinate locali adatte, riduci a $\int\rho^{\beta}$ e applica criteri $\beta>-1$ (vicino a 0) / $\beta<-1$ (all'infinito) — è il ragionamento delle soluzioni d'esame.
- **Numerico**: Gauss–Legendre tensoriale su domini normali; Monte Carlo/quasi-Monte Carlo (Sobol) per regioni generiche; stima errore.
- **Su varietà**: $\sqrt{\det(J_\gamma^TJ_\gamma)}$ simbolico, semplificato; per superfici in $\mathbb{R}^3$ preferire $\|\partial_u\gamma\wedge\partial_v\gamma\|$.

## Campi e teoremi integrali

- Flusso: formula del determinante $\det[\vec G\circ\gamma\,|\,J_\gamma]$, con segno da orientazione (normale uscente per Gauss).
- **Verifica Gauss**: decomponi $\partial E$ nelle componenti (un pezzo per ciascun vincolo attivo), parametrizza ognuna (grafico sui piani coordinati, o coordinate adatte), orienta con normale uscente, somma i flussi; confronta con $\int_E\operatorname{div}\vec F$.
- **Verifica Kelvin–Stokes**: parametrizza $S$, scegli normale (utente o default), ricava l'orientazione indotta sul bordo, calcola circuitazione (somma sulle componenti del bordo) e flusso del rotore.
- Visualizzare la tabella "componente → contributo" (come nelle soluzioni d'esame).

## EDO

- **Solver**: Dormand–Prince RK45 a passo adattivo (tolleranze rel/abs), uscita densa per l'animazione; rilevamento eventi (uscita dal dominio, $\|y\|\to\infty$, passo che collassa) ⇒ stima intervallo massimale.
- Integrazione **avanti e indietro** dal dato iniziale per disegnare orbite complete.
- **Campo di direzioni**: segmenti normalizzati su griglia; isocline su richiesta.
- **Equilibri**: risolvi $g(y)=0$ (simbolico, poi Newton multipartenza come fallback); classifica con autovalori della jacobiana (nodo/sella/fuoco/centro lineare; avviso: centro lineare non decide il non lineare).
- **Nulline**: curve implicite $g_1=0$, $g_2=0$.
- **Integrali primi**: verifica simbolica $\nabla H\cdot g\equiv0$; tentativi automatici: variabili separabili nell'e.d.t. $g_2\,dx-g_1\,dy=0$, test esattezza, fattore integrante dipendente da una sola variabile.
- **Ritratto in fase via $H$**: curve di livello di $H$ + verso dal campo.
- **Picard**: iterate simboliche (CAS) per pochi passi + numeriche (quadratura cumulativa) per l'animazione.
- **Lineari**: SymPy `Matrix.exp()` / forma di Jordan; per autovalori complessi produrre forma reale ($e^{\alpha t}R_{\beta t}$); variazione delle costanti con integrali simbolici, fallback numerico.
- **C–L a priori**: dominio di continuità di $f$ e $\partial_y f$ via `continuous_domain` / analisi dei punti problematici (radici di argomenti negativi, denominatori, $|y|^\alpha$ con $\alpha<1$ in $y=0$); spiegazione testuale.

## Verifica (sempre)

Ogni risultato simbolico di integrali/flussi/estremi viene confrontato con un calcolo numerico indipendente;
se la differenza relativa supera $10^{-6}$ (tarare) il risultato viene marcato "da controllare".
