# CLAUDE.md — Calcolatrice grafica di Analisi 3 (`calcolatrice-an3`)

Leggi questo file per primo. Poi apri **solo** i file di `docs/` utili al task corrente.

## Cos'è

Web app stile Desmos/GeoGebra per il corso **Analisi Matematica 3 — Fisica, UniPD (a.a. 2026/27)**.
Grafici 2D/3D, "4D" con evoluzione temporale, varietà, Dini/Taylor, integrali multipli e su varietà
con scelta delle fette e riparametrizzazioni automatiche, campi vettoriali, EDO e ritratti di fase.
Ogni calcolo mostra anche il **procedimento** (pannello passo-passo con riferimenti alla teoria del corso).
Obiettivo dichiarato: **progetto portfolio** → codice pulito, test, deploy pubblico, README curato.

## Mappa della documentazione

| File                              | Quando leggerlo                                                                           |
| --------------------------------- | ----------------------------------------------------------------------------------------- |
| `docs/00-visione.md`              | Scopo, principi, non-obiettivi                                                            |
| `docs/01-programma-corso.md`      | Teoria del corso, notazioni e convenzioni da rispettare (sferiche, orientazione, flusso…) |
| `docs/02-specifiche-moduli.md`    | Cosa deve fare ogni modulo (requisiti funzionali)                                         |
| `docs/03-architettura.md`         | Stack, cartelle, modello dati, worker CAS, API interne                                    |
| `docs/04-ui-ux.md`                | Layout, interazioni, sintassi input, pannello procedimento                                |
| `docs/05-algoritmi.md`            | Algoritmi numerici/simbolici consigliati per ogni funzione                                |
| `docs/06-casi-test.md`            | Casi d'oro verificati (da appelli d'esame) → test di regressione                          |
| `docs/07-roadmap.md`              | **Scaletta di costruzione** a fasi, criteri di accettazione, prompt pronti                |
| `tests/golden/casi_verificati.py` | Oracolo SymPy che ha generato i risultati di `06-casi-test.md`                            |

## Stack (deciso)

- **Vite + TypeScript (strict) + React** per la UI.
- **Three.js** (via `@react-three/fiber` + `drei`) per il 3D; **Canvas 2D** custom per il 2D (stile Desmos).
- **Pyodide + SymPy** in un **Web Worker** per il simbolico (lazy load).
- Valutazione numerica: AST proprio → funzione JS compilata (veloce, niente CAS nel loop di rendering).
- **MathLive** per input formule, **KaTeX** per rendering del procedimento.
- **Zustand** per lo stato. **Vitest** (unit) + **Playwright** (e2e). Deploy **GitHub Pages**.

## Regole di lavoro (obbligatorie)

1. **Correttezza matematica prima di tutto.** Ogni funzione matematica nuova ha test con valori attesi
   ricavati indipendentemente (SymPy in `tests/golden/`, o calcolo a mano documentato). Mai "a occhio".
2. **Convenzioni del corso** (vedi `docs/01`): sferiche $(\rho\cos\theta\sin\varphi,\ \rho\sin\theta\sin\varphi,\ \rho\cos\varphi)$
   con $\varphi$ dall'asse $z$; orientazione del bordo con "normale uscente per prima"; flusso con
   "formula del determinante". Non sostituirle con convenzioni di altri testi.
3. **Separazione netta**: `core/` (matematica pura, nessuna dipendenza da React/Three) ↔ `render/` ↔ `ui/`.
   `core/` deve girare in Node per i test.
4. **Simbolico ≠ numerico.** Se il CAS fallisce o va in timeout → fallback numerico **dichiarato** nella UI
   (badge "numerico"), mai risultato simbolico inventato.
5. **Procedimento**: ogni operazione che produce un risultato "da esame" restituisce anche `steps: Step[]`
   (vedi `docs/03`), in italiano, con riferimento alla lezione/teorema.
6. Passi piccoli: una fase della roadmap alla volta, PR/commit piccoli, test verdi prima di proseguire.
7. Performance: rendering a 60 fps su laptop medio; calcoli pesanti sempre in worker.
8. Lingua: UI e procedimenti **in italiano**; codice, nomi di variabili e commenti tecnici in inglese.

## Comandi (da creare in Fase 0)

```bash
npm install
npm run dev        # server di sviluppo
npm run test       # Vitest
npm run test:e2e   # Playwright
npm run lint       # ESLint + tsc --noEmit
npm run build      # build produzione
python3 tests/golden/casi_verificati.py   # rigenera/controlla i casi d'oro (richiede sympy)
```

## Fonti nella cartella del corso (percorsi relativi a `~/Desktop/Analisi 3/`)

- `latex/*_trascritta.tex` — trascrizioni lezioni (testo LaTeX, **fonte principale**, leggibile da Claude Code).
- `latex/teorema_dini.tex`, `latex/schema_diffeomorfismi.tex` — schemi su Dini e diffeomorfismi.
- `appunti prof/An3_DFA_2627_*` — note del docente per capitolo (PDF manoscritti).
- `appunti one drive/Lezioni/Note Prof/A*–E*` — note anni precedenti per capitolo.
- `appunti one drive/Esercizi/Prove d'esame/` — appelli 2012–2025 con soluzioni (fonte dei casi test).
- `appunti one drive/Esercizi/Marastoni/` — esercizi e test di autoverifica per argomento.
  Non modificare mai questi file: sono originali dell'utente.

## Definition of Done (ogni feature)

- Test unitari `core/` verdi; almeno un caso da `docs/06` coperto se pertinente.
- Procedimento generato e leggibile.
- Nessun errore console; nessun calcolo bloccante sul main thread.
- Esempio aggiunto alla libreria esempi (`src/examples/`).
