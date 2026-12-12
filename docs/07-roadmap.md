# 07 — Roadmap: scaletta di costruzione

Principio: **verticale prima che larga**. Ogni fase produce qualcosa di usabile e deployato.
Ogni fase = 1 branch, più commit piccoli, test verdi, aggiornamento di questo file (spunta ✅).
Le stime sono indicative [speculation]: dipendono dal tempo disponibile.

```
F0 Setup ─► F1 Espressioni ─► F2 Vista 2D ─► F3 Vista 3D ─► F4 CAS worker
                                                              │
         ┌────────────────────┬───────────────────┬──────────┴─────────┐
         ▼                    ▼                   ▼                    ▼
   F5 Varietà+Dini      F6 Tempo/4D        F7 Integrazione       F8 EDO
         └──────────┬─────────┴──────────┬────────┘                    │
                    ▼                    ▼                             │
              F9 Campi + teoremi integrali (Gauss/Green/Stokes) ◄──────┘
                    ▼
              F10 Procedimento, esempi, condivisione ─► F11 Portfolio
```

---

## F0 — Setup progetto
- [x] Vite + React + TS strict; ESLint, Prettier; alias `@core`, `@render`, `@ui`.
- [x] Vitest + Playwright configurati; un test finto per ciascuno (verificati in locale).
- [x] GitHub Actions: lint + test + build su ogni push; deploy su GitHub Pages da `main`. (verificato: https://tdj-1388.github.io/calculator4d-am3/)
- [x] Struttura cartelle di `docs/03`.
- [x] `tests/golden/casi_verificati.py` eseguibile in CI (job Python con `pip install sympy`). (script verificato 38/38; job CI verde)
**Accettazione**: `npm run lint && npm run test && npm run build` verdi; pagina vuota online.
> Prompt Claude Code: *"Leggi CLAUDE.md e docs/03-architettura.md. Esegui la Fase F0 della roadmap: scaffolding completo, CI e deploy. Non scrivere ancora logica matematica."*

## F1 — Motore espressioni (`core/expr`, `core/objects`)
- [x] Tokenizer + parser Pratt (moltiplicazione implicita, funzioni, tuple, relazioni, apici `'`). — ✅ 127 test sul parser
- [x] AST → funzione JS compilata; grafo dipendenze tra righe; parametri → slider. — ✅ `core/expr/compile.ts` (+ `core/objects/analyze.ts` per il grafo; parametri → slider automatici)
- [x] Inferenza `ObjKind` (tabella sintassi in `docs/04`). — ✅ `core/objects/analyze.ts`, test su tutta la tabella di `docs/04`
- [x] Derivata simbolica leggera (gradiente/jacobiana numerica veloce). — ✅ `core/expr/derive.ts` + oracolo SymPy `tests/golden/derivate.py` (38 punti, in CI)
- [x] UI minima: lista espressioni (testo ASCII), slider, errori per riga. — ✅ `src/ui/ExpressionList.tsx` (MathLive resta in F2)
**Accettazione**: ≥ 60 test parser (incl. casi d'errore); round-trip AST→stringa; tutte le righe della tabella sintassi riconosciute.

## F2 — Vista 2D (`render/view2d`)
- [x] Assi, griglia adattiva, pan/zoom, 1:1.
- [x] Grafici, parametriche, polari, implicite (marching squares adattivo), disequazioni ombreggiate, punti trascinabili.
- [x] Curve di livello di $f(x,y)$; marcatura punti singolari.
- [x] Integrazione MathLive nella lista.
**Accettazione** (verificata: test unit `tests/unit/render`, e2e `tests/e2e/view2d.spec.ts`, pan reale con la scena di 10 oggetti: costo di disegno mediano ≈ 0.3 ms, max ≈ 0.7 ms in Chromium headless; geometria in worker ≈ 15 ms): T1 (curva polare) disegnata correttamente; cerchio, iperbole, curva a 8, lemniscata con punto singolare marcato; 60 fps con 10 oggetti.

## F3 — Vista 3D (`render/view3d`)
- [x] Scena R3F: camera orbitale, assi, griglia, luci, toggle 2D/3D.
- [x] Superfici grafico/parametriche, curve 3D, implicite (marching tetrahedra in worker, riquadro adattato all'oggetto), solidi da disuguaglianze con componenti del bordo colorate.
- [x] Campi vettoriali con frecce instanziate (lunghezza normalizzata, colore = modulo).
- [x] Piani di taglio, trasparenza. — piano z ≤ c e opacità **globali**; per-oggetto e piani x/y restano da fare.
**Accettazione** (verificata: `tests/unit/geometry/{mesh3d,solid}`, `tests/unit/render/scene3`, e2e `tests/e2e/view3d.spec.ts`; sfera area 4π, toro 4π²Rr e χ=0, elica 4π√2, T2: volume √2π/16, area C √2/3, 4 componenti): T2 (solido $E$) con le 4 componenti di $\partial E$ distinte; sfera, toro, elica, Möbius; campo $(y,-x,0)$.

## F3b — Tastiera su schermo e coordinate (richiesta dell'utente, dopo F3)
- [x] Tastiera cliccabile (cifre, operatori, funzioni, parametri) che scrive nel campo attivo, in modalità matematica e testo.
- [x] Schede cartesiane / polari / cilindriche / sferiche; ρ, θ, φ marcano la riga col sistema scelto (badge) e la riscrivono in forma parametrica/cartesiana (`core/objects/coords.ts`).
**Accettazione** (verificata: `tests/unit/expr/coords.test.ts` con valori a mano — sfera ρ=2 area 16π, cilindro ρ=1,0≤z≤2 area 4π, cono φ=π/4 area 2√2π, palla ρ≤1 volume 4π/3, ρ=1+cosφ area 32π/5 — ed e2e `tests/e2e/keypad.spec.ts`).

## F4 — CAS worker (`cas/`)
- [x] Worker Pyodide + SymPy, caricamento lazy, indicatore di stato, timeout/annullamento. — `src/cas/{worker,client,engine}.ts`, `python/api.py`; indicatore `CAS: …` nella lista, pulsante Annulla.
- [x] Conversione AST ↔ SymPy con test di round-trip. — `core/expr/sympy.ts`; radice reale `x^(p/q)` come `|x|^(p/q)·sign(x)^p`; test di accordo numerico via Pyodide.
- [x] API base: `simplify`, `diff`, `jacobian`, `solve`, `series`, `integrate` (iterati, estremi ±oo), `matrixExp`, più `equal` (verifica esatta) e `echo`.
- [x] Cache risultati per richiesta (LRU 200) e condivisione delle chiamate identiche in volo.
- [x] Misurare tempi di caricamento: Pyodide + SymPy da CDN, browser freddo, headless: **≈ 10 s** al primo risultato (4–6 s in Node con cache dei wheel). Decisione: nessuna ottimizzazione ora (caricamento lazy al primo uso; la UI non si blocca). Da rivalutare: copia locale dei file Pyodide (~30 MB) per uso offline.
**Accettazione** (verificata: `tests/unit/cas/*` — T7 e T8 (autovalori) via CAS con i valori dell'oracolo, client con worker finto per timeout/riavvio/cache; e2e `tests/e2e/cas.spec.ts`: la vista 2D resta reattiva durante il caricamento): chiamate CAS da UI non bloccano il rendering; timeout gestito; T7 riprodotto via CAS.

## F5 — Varietà, Dini, Taylor, estremi (`core/manifolds`, `cas/python/dini.py`…)
- [ ] Rango/regolarità e insiemi critici ("quali livelli sono regolari").
- [ ] Tangente/normale in due modi; visualizzazione affine.
- [ ] Taylor libero di grado $k$ con overlay; Hessiana e natura.
- [ ] **Taylor implicito di grado $k$** (due metodi, confronto) + Dini per sistemi.
- [ ] Inversa locale + Taylor dell'inversa.
- [ ] Conversione forme (grafico↔parametrica↔cartesiana, implicitizzazione).
- [ ] Lagrange + wizard estremi assoluti su compatto.
- [ ] Steps per ogni strumento con riferimenti lezione.
**Accettazione**: T1(c), T3, T4, T5, T6, T10 riprodotti esattamente con procedimento.

## F6 — Tempo e "4D"
- [ ] Variabile globale `T` + player.
- [ ] $f:\mathbb{R}^3\to\mathbb{R}$: livelli animati, fette con mappa colore, nuvola colorata, restrizione a curva.
- [ ] Qualsiasi oggetto può dipendere da `T` (ricomputo mesh incrementale/throttled).
**Accettazione**: $f=x^2+y^2-z^2$ con livelli $c=T\in[-1,1]$ mostra il passaggio iperboloide a 2 falde → cono → 1 falda in modo fluido.

## F7 — Integrazione (`core/integration`)
- [ ] Region model + region builder UI.
- [ ] Slicing per fili/strati, scelta ordine, estremi automatici (con fallback manuale verificato numericamente).
- [ ] Libreria coordinate (convenzioni corso), proposta automatica, riscrittura integrale e dominio.
- [ ] Simmetrie; integrabilità al variare di $\alpha$.
- [ ] Area, volume, baricentro, inerzia, Guldino; integrali su varietà (Gram).
- [ ] Verifica numerica indipendente sempre attiva.
**Accettazione**: T1(b), T2 (volume, area $C$), T7 riprodotti; per T2 il volume esce uguale con almeno 2 ordini/fette diversi e in coordinate adatte.

## F8 — EDO (`core/ode`)
- [ ] RK45 con eventi; orbite avanti/indietro; stima intervallo massimale.
- [ ] Campo di direzioni (scalari), ritratto in fase (2D), click per dato iniziale.
- [ ] Equilibri + classificazione, nulline, integrali primi (verifica + ricerca guidata), energia.
- [ ] Analisi C–L a priori con spiegazione.
- [ ] Iterate di Picard animate.
- [ ] Lineari: $e^{tA}$ simbolica, variazione costanti, somiglianza, Eulero; classificazione ritratto lineare.
- [ ] Sistemi 3D animati.
**Accettazione**: T8, T9 riprodotti; ritratto di Lotka–Volterra con orbite chiuse; pendolo con separatrici.

## F9 — Campi e teoremi integrali (`core/fields`)
- [ ] div/rot con mappa colore; linee di flusso.
- [ ] Circuitazione, flusso (formula del determinante), potenziale.
- [ ] Orientazione indotta sul bordo (convenzione corso) visualizzata con frecce.
- [ ] Modalità "Verifica teorema": Gauss, Green, Kelvin–Stokes, gradiente, con tabella contributi per componente.
**Accettazione**: T2(c) Gauss e T2(d) Kelvin–Stokes (dopo averli aggiunti all'oracolo); verifica su calotta sferica (lez. 06/11).

## F10 — Procedimento, esempi, condivisione
- [ ] StepsPanel definitivo, copia LaTeX.
- [ ] Libreria esempi da `docs/06` + backlog.
- [ ] Stato in URL, localStorage, export PNG (poi SVG/LaTeX).
- [ ] Onboarding con esempi.
**Accettazione**: un appello completo (24/01/2025) navigabile dall'inizio alla fine nell'app.

## F11 — Rifinitura portfolio
- [ ] README con GIF/screenshot, architettura, come contribuire.
- [ ] Copertura `core/` ≥ 80%, e2e sui flussi principali.
- [ ] Accessibilità (tastiera, contrasto), tema scuro.
- [ ] Performance: profiling, lazy loading, bundle analysis.
- [ ] Licenza, CHANGELOG, versione 1.0.

---

## Come usare questa roadmap con Claude Code
1. Avvia Claude Code nella cartella `calcolatrice-an3/`.
2. Prompt tipo: *"Leggi CLAUDE.md e docs/07-roadmap.md. Lavora sulla fase Fx. Prima proponi un piano di task (max 10), poi implementa un task alla volta con test. Alla fine aggiorna le checkbox."*
3. Per una feature matematica: *"Prima di implementare, aggiungi il caso a tests/golden/casi_verificati.py, eseguilo, poi scrivi il test TS che usa il valore atteso."*
4. Per nuove lezioni del corso: *"Leggi ../latex/<data>_trascritta.tex e aggiorna docs/01-programma-corso.md e, se serve, docs/02."*

### Giro di fix dopo F4 (revisore)
- Intervalli `x/y/z` rispettati da curve/superfici implicite; campi piani 2D; colori di riga stabili; legenda del solido tinta sul colore della riga; tastiera senza campo attivo + Ctrl+Invio/Esc; etichette assi non tagliate; limiti di zoom; avviso «luogo singolare non isolato» e «intervallo molto lungo»; a11y (focus ≥3:1, `role=img` solo sul canvas).
