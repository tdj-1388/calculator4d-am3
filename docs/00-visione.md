# 00 — Visione

## Problema

Gli strumenti esistenti coprono bene i grafici (Desmos 2D/3D, GeoGebra), ma non i **procedimenti tipici
di Analisi 3**: Dini con sviluppo di grado scelto, conversione tra forme di una varietà, estremi vincolati
su compatti spezzati in varietà, Fubini con scelta delle fette, riscrittura di integrali in altre coordinate,
verifica di Gauss/Green/Kelvin–Stokes, ritratti di fase con integrali primi.

## Utente tipo

Studente di Fisica che prepara lo scritto di Analisi 3 (struttura tipica dell'appello, vedi `docs/06`):

1. **Varietà ed estremi** (curve di livello regolari, parametrizzazione locale, tangente in due modi, natura di punti stazionari, estremi assoluti su compatto).
2. **Integrazione** (disegno di un dominio/solido, area/volume/baricentro, integrabilità al variare di un parametro, verifica di Gauss e Kelvin–Stokes).
3. **EDO** (esistenza/unicità a priori, sistemi autonomi: equilibri e orbite, soluzione di problemi di Cauchy, sistemi lineari).

## Principi

- **Immediato come Desmos**: si scrive una formula, compare il grafico. Zero configurazione.
- **Trasparente**: ogni risultato "da esame" ha il pannello _Procedimento_ con i passaggi e il teorema usato.
- **Fedele al corso**: notazioni e convenzioni del docente (vedi `docs/01`).
- **Onesto**: distingue risultato simbolico esatto da approssimazione numerica.
- **Esplorabile**: slider su parametri, animazione del tempo, click per aggiungere punti/traiettorie.

## Non-obiettivi (per ora)

- CAS generale completo (si usa SymPy, non lo si reimplementa).
- Correzione automatica di esercizi scritti a mano.
- App mobile nativa (la web app deve però funzionare su tablet).
- Varietà astratte non immerse in $\mathbb{R}^n$; forme differenziali generali oltre a quanto serve per Stokes classico.

## Metriche di successo (portfolio)

- Tutti i casi di `docs/06` riprodotti dall'app con lo stesso risultato. [obiettivo]
- Lighthouse performance ≥ 80 con CAS non ancora caricato. [obiettivo, Inferenza sul valore raggiungibile]
- Copertura test `core/` ≥ 80%. [obiettivo]
