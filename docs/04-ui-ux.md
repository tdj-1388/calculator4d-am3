# 04 — UI/UX

## Layout

```
┌──────────────────────────────────────────────────────────────────────────┐
│ Toolbar: [2D|3D] [▶ T ───●── ] [Strumenti ▾] [Esempi ▾] [Condividi] [⚙]   │
├───────────────────────┬──────────────────────────────────┬───────────────┤
│ Lista espressioni     │                                  │ Inspector     │
│ ● f(x,y)=x^2-y^2      │          Vista grafica           │ (oggetto      │
│ ● a = 1.5  ──●──      │          2D / 3D                 │  selezionato) │
│ ● x^2+y^2=a           │                                  │ ───────────── │
│ ● F=(y,-x,0)          │                                  │ Procedimento  │
│ + nuova riga          │                                  │ 1. … 2. …     │
└───────────────────────┴──────────────────────────────────┴───────────────┘
```

- Lista a sinistra (ridimensionabile, comprimibile). Vista al centro. Inspector + Procedimento a destra (comprimibile).
- Mobile/tablet: lista e inspector come drawer.

## Interazioni principali

- **Scrivere = disegnare**: grafico aggiornato a ogni tasto (debounce ~100 ms). [Inferenza sul valore]
- **Slider automatico** per ogni simbolo libero non riservato (`a`, `alpha`, `k`…), con "aggiungi slider" one-click.
- **Click su un oggetto** → Inspector con azioni contestuali:
  - curva/superficie: _Tangente in un punto_, _Normale_, _Regolarità_, _Converti forma_, _Orientazione_, _Area/Lunghezza_, _Baricentro_;
  - funzione: _Taylor (grado k)_, _Curve di livello_, _Stazionari_, _Estremi su…_;
  - insieme di livello: _Dini attorno a P (grado k, esplicita rispetto a…)_;
  - regione/solido: _Area/Volume_, _Integrale di f (scegli fette)_, _Riparametrizza_, _Baricentro_, _Verifica Gauss_;
  - campo: _div / rot_, _Linee di flusso_, _Flusso attraverso…_, _Circuitazione lungo…_, _Kelvin–Stokes su…_;
  - EDO: _Ritratto in fase_, _Equilibri_, _Integrale primo_, _Risolvi Cauchy_, _Iterate di Picard_.
- **Click nella vista** con strumento attivo: piazza punto / dato iniziale di una traiettoria.
- **Trascinamento** dei punti liberi; i risultati dipendenti si aggiornano (numerico subito, simbolico in background).
- **Player del tempo `T`**: play/pausa, velocità, intervallo, loop/ping-pong.

## Sintassi input (ASCII, equivalente a MathLive)

| Scrivo                                             | Significato                               |
| -------------------------------------------------- | ----------------------------------------- |
| `f(x,y)=x^2+y^2`                                   | funzione                                  |
| `x^2+y^2=1`                                        | curva implicita (2D)                      |
| `x^2+y^2+z^2=1`                                    | superficie implicita (3D)                 |
| `x^2+y^2<=z<=1-x^2, x>=0, y>=0`                    | solido                                    |
| `(cos(t), sin(t), t)` con `0<=t<=4pi`              | curva parametrica                         |
| `(u cos v, u sin v, u^2)` con `0<=u<=1, 0<=v<=2pi` | superficie parametrica                    |
| `r=3-2sin(2theta)`, `0<=theta<=pi`                 | curva polare                              |
| `F=(y,-x,0)`                                       | campo vettoriale                          |
| `y'=t*y`                                           | EDO scalare                               |
| `(x',y')=(x(x+y), x^2-y^2)`                        | sistema autonomo                          |
| `x''=-sin(x)`                                      | 2° ordine (ridotto a sistema)             |
| `{g=2xy+z, h=yz-z^2}`                              | sistema di equazioni → varietà cartesiana |
| `T`                                                | tempo globale (animazione)                |

## Pannello Procedimento — regole di stile

- Passi numerati, titolo breve, 1–3 frasi, formula KaTeX.
- Ogni passo cita la teoria: "Teorema di Dini in $\mathbb{R}^n$ (lez. 01/10)", "Formula del determinante (lez. 05/11)".
- Badge per esattezza: **esatto** / **numerico (±err)**.
- Ultimo blocco "Verifica": confronto simbolico vs numerico.
- Pulsante "Copia LaTeX" per ogni passo e per l'intero procedimento.

## Stile visivo

- Pulito come Desmos: sfondo chiaro, griglia leggera, palette categorica accessibile (daltonici), tema scuro opzionale.
- Colori coerenti: stesso colore per un oggetto in lista, grafico e procedimento.
- Componenti del bordo $\partial E$ con colori distinti e legenda.
- Frecce dei campi con lunghezza normalizzata + mappa colore del modulo.

## Accessibilità

- Navigazione completa da tastiera (Tab tra righe, Ctrl+Invio = nuova riga, Esc = deseleziona).
- Contrasto AA, etichette ARIA sui controlli, testo alternativo per il grafico (descrizione degli oggetti).

## Onboarding

- Schermata iniziale con 6 esempi cliccabili (uno per macro-argomento) + "Appello 24/01/2025 completo".
- Tooltip contestuali al primo uso di ogni strumento.
