# 02 — Specifiche funzionali per modulo

Convenzione: **[MVP]** = prima versione pubblicabile; **[v2]** = dopo. Ogni funzione "da esame" produce
`result` + `steps` (procedimento) + `exactness: 'exact' | 'numeric'`.

---

## M1 — Motore espressioni e lista oggetti [MVP]

- Lista di espressioni a sinistra (stile Desmos). Ogni riga = un **oggetto** tipizzato automaticamente:
  - `f(x,y)=x^2-y^2` → definizione di funzione;
  - `a=1.5` → parametro con **slider automatico** (range e passo modificabili);
  - `y=sin(x)`, `x^2+y^2=1`, `x^2+y^2<=1` → grafico, curva implicita, regione;
  - `(cos t, sin t)` / `(cos u cos v, …)` → curva/superficie parametrica (parametri dedotti);
  - `r=3-2sin(2θ)` → curva polare;
  - `F=(y,-x,0)` → campo vettoriale;
  - `P=(0,-1)` → punto (trascinabile se libero);
  - `y'=f(t,y)`, `(x',y')=(…)` → EDO / sistema.
- Input con **MathLive** (tastiera virtuale matematica) e testo ASCII equivalente.
- Variabili riservate: `x y z` (spazio), `t` (tempo/parametro), `u v` (parametri), `θ ρ φ` (coordinate).
- Errori di sintassi evidenziati sulla riga, mai crash globale.

## M2 — Grafici 2D [MVP]

- Grafici $y=f(x)$, $x=g(y)$, parametriche, polari, **implicite** $F(x,y)=c$, **disequazioni** (regioni ombreggiate, intersezioni).
- Famiglie di **curve di livello** di $f(x,y)$ (con slider sul livello o "mostra $N$ livelli").
- Punti notevoli cliccabili: zeri, intersezioni, punti stazionari, **punti singolari** di curve di livello ($\nabla F=0$).
- Pan/zoom fluido, griglia adattiva, assi con etichette, aspetto 1:1 bloccabile.

## M3 — Grafici 3D [MVP]

- Superfici $z=f(x,y)$, parametriche $\gamma(u,v)$, **implicite** $F(x,y,z)=c$, curve parametriche 3D.
- **Solidi** da disequazioni (es. $x^2+y^2\le z\le1-x^2,\ x,y\ge0$) con superficie esterna e componenti di $\partial E$ colorate separatamente.
- Campi vettoriali 3D (frecce su griglia, densità regolabile), linee di flusso.
- Camera orbitale, piani di taglio (clipping), trasparenza per oggetto, assi/griglia, vista dall'alto/fronte/lato.

## M4 — "4D": evoluzione temporale [MVP]

- Variabile globale **tempo** `T` con player (play/pausa/velocità/loop) e slider.
- $f:\mathbb{R}^3\to\mathbb{R}$, quattro modalità selezionabili:
  1. **Insiemi di livello animati** $\{f=c(T)\}$ (superficie implicita che evolve);
  2. **Fette**: piano $z=T$ (o $x$, $y$) con mappa di colore di $f$ sul piano + curve di livello nella fetta;
  3. **Nuvola di colore** volumetrica (punti colorati per valore, soglia regolabile);
  4. **Grafico della restrizione** a una retta/curva parametrizzata dal tempo.
- Oggetti con parametro `T` in qualunque espressione (superfici che si deformano, famiglie $\Gamma_\alpha$ con $\alpha=T$).
- Flusso di un'EDO animato (punti che si muovono lungo le orbite).
- [v2] Funzioni $\mathbb{R}^4\to\mathbb{R}$ generiche con scelta di quale coordinata è il tempo.

## M5 — Varietà [MVP]

Input: varietà in una delle tre forme (parametrica, grafico, cartesiana/sistema di equazioni).

- **Regolarità**: calcolo simbolico del rango della jacobiana; evidenzia punti singolari; "quali insiemi di livello sono regolari?" (valori critici di $G$).
- **Conversione tra forme** (6/10): grafico→parametrica (immediato); cartesiana→grafico (Dini: esplicito se risolubile, altrimenti Taylor locale di grado $k$); parametrica→cartesiana (implicitizzazione, quando possibile).
- **Spazio tangente e normale** in un punto, **in due modi** (gradiente / derivata della parametrizzazione), come chiede l'esame; visualizzati come retta/piano affine.
- **Orientazione**: campo normale, verso di percorrenza delle curve, orientazione indotta sul bordo (convenzione corso).
- **Immersioni/sommersioni**: classificazione di una mappa; dove è immersiva; auto-intersezioni (curva a 8).
- **Galleria**: sfera nelle 3 forme, elica, toro, nastro di Möbius (non orientabile), curva a 8, cicloide, spirale di Archimede, cardioide.
- [v2] Carte e atlanti: visualizzazione delle carte che coprono la varietà e delle funzioni di transizione.

## M6 — Taylor, Dini, funzione inversa [MVP]

- **Taylor di $f:\mathbb{R}^n\to\mathbb{R}$** attorno a $p$ fino al grado $k$ (slider $k$), sovrapposto al grafico; resto stimato numericamente.
- **Taylor della funzione implicita** (Dini) di grado $k$: scelta della variabile da esplicitare (solo quelle con derivata parziale $\neq0$ — l'app lo verifica e spiega perché); coefficienti via derivazione implicita (procedimento come all'esame: derivo l'identità, valuto nel punto).
- **Dini per sistemi**: scelta del minore invertibile; jacobiana della funzione implicita.
- **Inversa locale**: dove $f$ è diffeomorfismo locale; Taylor dell'inversa di grado $k$; inversa in forma chiusa se SymPy la trova.
- **Natura dei punti stazionari** (liberi: Hessiana; vincolati: composizione con parametrizzazione locale al 2° ordine).

## M7 — Estremi [MVP]

- Stazionari liberi (∇f=0) con classificazione.
- **Vincolati**: Lagrange (sistema simbolico), condizione di rango, visualizzazione di $\nabla f\parallel\nabla G$ e delle curve di livello di $f$ tangenti a $M$.
- **Wizard estremi assoluti su compatto** (metodo 15/10): verifica compattezza → scomposizione automatica in interno/facce/spigoli/vertici (per insiemi definiti da disuguaglianze) → candidati per pezzo → tabella confronto → max/min. Ogni passo mostrato.

## M8 — Integrazione [MVP]

- **Region builder**: dominio/solido da disuguaglianze, mostrato in 2D/3D.
- **Scelta delle fette**: per fili / per strati, ordine delle variabili (tutte le permutazioni sensate); l'app scrive gli estremi dell'integrale iterato (dominio normale) e avvisa se servono più pezzi.
- **Riparametrizzazioni automatiche**: polari, cilindriche, **sferiche (convenzione corso)**, polari ellittiche, affini, custom $\Phi$. L'app:
  1. propone le coordinate più adatte (euristiche: presenza di $x^2+y^2$, simmetrie di rotazione, ellissi…);
  2. riscrive integrando e dominio, con $|\det J_\Phi|$;
  3. mostra il dominio nelle nuove coordinate (rettangolo? normale?).
- **Simmetrie**: rileva $f\circ T=\pm f$ per riflessioni/rotazioni standard.
- **Integrabilità** (Tonelli): integrali impropri al variare di un parametro $\alpha$, studio vicino alle singolarità, con spezzamento dove $f$ cambia segno.
- **Applicazioni**: area, volume, **baricentro** (anche di curve/superfici), **momento d'inerzia**, **Guldino**.
- **Su varietà**: lunghezza d'arco, area di superficie, integrale di $f$ su $M$ con elemento $\sqrt{\det(J^TJ)}$ calcolato automaticamente.
- Ogni integrale: risultato simbolico (se possibile) + **verifica numerica** indipendente (cubatura/Monte Carlo) con errore stimato.

## M9 — Campi vettoriali e teoremi integrali [MVP]

- Campi 2D/3D: frecce, linee di flusso, div e rot calcolati e visualizzabili (mappa colore).
- **Lavoro/circuitazione** lungo curve; **flusso** con formula del determinante.
- **Modalità "Verifica teorema"** (come all'esame): Gauss, Green, Kelvin–Stokes, gradiente. L'app scompone $\partial E$ / $\partial S$ in componenti, orienta ciascuna (normale uscente / orientazione indotta), calcola i due membri e mostra la tabella dei contributi per componente.
- Campi conservativi: test chiusura, potenziale, dominio semplicemente connesso (avviso).

## M10 — EDO [MVP]

- **Scalari** $y'=f(t,y)$: campo di direzioni nel piano $(t,y)$, soluzioni con click sul dato iniziale, isocline.
- **Sistemi autonomi 2D**: campo vettoriale, **ritratto in fase**, equilibri con classificazione (linearizzazione: autovalori), nulline, orbite chiuse.
- **Ordine 2** $x''=f(x,x')$: riduzione automatica a sistema; integrale dell'energia se $f=f(x)$.
- **Integrali primi**: verifica $\nabla H\cdot g=0$; ritratto tramite curve di livello di $H$; ricerca guidata (e.d.t., fattore integrante, variabili separabili).
- **Esistenza/unicità a priori**: analisi simbolica del dominio di continuità di $f$ e di $\partial_yf$ → regioni dove vale C–L locale; test di crescita sublineare per C–L globale; evidenzia zone di possibile non-unicità (es. $\sqrt{|y|}$).
- **Intervallo massimale**: integrazione numerica con rilevamento di blow-up / uscita dal dominio (fuga dai compatti).
- **Iterate di Picard** animate (didattico, 13/11).
- **Lineari**: $e^{tA}$ simbolica (autovalori reali/complessi/multipli, autospazi generalizzati), risolvente, variazione delle costanti, somiglianza, equazioni di Eulero; ritratto in fase lineare con classificazione (nodo, sella, fuoco, centro…).
- **Sistemi 3D** (es. Lorenz) in vista 3D con traiettorie animate.
- Preset: Lotka–Volterra, pendolo, oscillatore, effetto Allee, campo di rotazione.

## M11 — Procedimento, esempi, condivisione [MVP → v2]

- Pannello **Procedimento** (KaTeX) collegato al risultato selezionato; ogni step ha testo, formula e riferimento ("Dini in $\mathbb{R}^n$ — lez. 01/10").
- **Libreria esempi** dagli appelli (vedi `docs/06`), caricabili con un click.
- Salvataggio stato nell'URL (condivisibile) + localStorage; export PNG/SVG e **export LaTeX** del procedimento. [MVP: URL + PNG; v2: SVG, LaTeX]
- [v2] Modalità "esercizio": l'app nasconde i risultati e li rivela passo per passo.
