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
  - curva/superficie: *Tangente in un punto*, *Normale*, *Regolarità*, *Converti forma*, *Orientazione*, *Area/Lunghezza*, *Baricentro*;
  - funzione: *Taylor (grado k)*, *Curve di livello*, *Stazionari*, *Estremi su…*;
  - insieme di livello: *Dini attorno a P (grado k, esplicita rispetto a…)*;
  - regione/solido: *Area/Volume*, *Integrale di f (scegli fette)*, *Riparametrizza*, *Baricentro*, *Verifica Gauss*;
  - campo: *div / rot*, *Linee di flusso*, *Flusso attraverso…*, *Circuitazione lungo…*, *Kelvin–Stokes su…*;
  - EDO: *Ritratto in fase*, *Equilibri*, *Integrale primo*, *Risolvi Cauchy*, *Iterate di Picard*.
- **Click nella vista** con strumento attivo: piazza punto / dato iniziale di una traiettoria.
- **Trascinamento** dei punti liberi; i risultati dipendenti si aggiornano (numerico subito, simbolico in background).
- **Player del tempo `T`**: play/pausa, velocità, intervallo, loop/ping-pong.

## Sintassi input (ASCII, equivalente a MathLive)
| Scrivo | Significato |
|---|---|
| `f(x,y)=x^2+y^2` | funzione |
| `x^2+y^2=1` | curva implicita (2D) |
| `x^2+y^2+z^2=1` | superficie implicita (3D) |
| `x^2+y^2<=z<=1-x^2, x>=0, y>=0` | solido |
| `(cos(t), sin(t), t)` con `0<=t<=4pi` | curva parametrica |
| `(u cos v, u sin v, u^2)` con `0<=u<=1, 0<=v<=2pi` | superficie parametrica |
| `r=3-2sin(2theta)`, `0<=theta<=pi` | curva polare |
| `F=(y,-x,0)` | campo vettoriale |
| `y'=t*y` | EDO scalare |
| `(x',y')=(x(x+y), x^2-y^2)` | sistema autonomo |
| `x''=-sin(x)` | 2° ordine (ridotto a sistema) |
| `{g=2xy+z, h=yz-z^2}` | sistema di equazioni → varietà cartesiana |
| `T` | tempo globale (animazione) |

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

## Regole del parser (decise in F1)
- **Lettere**: una sequenza di lettere si spezza in simboli di una lettera (`xy` = x·y, `2xy+z`), tranne le parole note
  (funzioni, `pi`, `theta`, `rho`, `phi`, `alpha`, …), cercate con match più lungo: `sinx` = sin x, `4pi` = 4·π, `2theta` = 2·θ.
  Si accettano anche i caratteri Unicode `θ π φ ρ ≤ ≥ · × − ÷`.
- **Moltiplicazione implicita**: `2x`, `x y`, `2(x+1)`, `(a)(b)`. Le potenze legano più forte: `2x^2 = 2(x^2)`, `-x^2 = -(x^2)`, `x^2^3 = x^(2^3)`.
- **Funzioni senza parentesi**: l'argomento è la catena di fattori impliciti e si ferma al prossimo nome di funzione, a `+ - * /`,
  a una relazione o a una virgola: `sin x/2 = sin(x)/2`, `cos u cos v = cos(u)cos(v)`, `sin 2x^2 = sin(2x^2)`.
  `sin^2 x` = `sin(x)^2`. `log` e `ln` sono entrambi il logaritmo naturale.
- **`f(x)`: chiamata o prodotto?** È una chiamata solo se `f` è una funzione predefinita o definita in una riga `f(x,…)=…`
  (prima passata su tutte le righe). Le variabili riservate non sono mai chiamabili: `x(x+y)` è un prodotto.
  Un nome non definito resta un prodotto e diventa uno slider automatico (come in Desmos).
- **Virgole**: di primo livello separano le clausole (`x^2+y^2<=z<=1-x^2, x>=0, y>=0` → una congiunzione; `r=…, 0<=theta<=pi` → oggetto + dominio);
  dentro le parentesi formano una tupla. **Il punto è l'unico separatore decimale** (`1,5` è un errore con suggerimento; il punto si scrive `(1, 5)`).
- **Simboli riservati**: `x y z` (spazio), `t u v` (parametri), `theta rho phi`, `T` (tempo globale, mai slider), `pi` ed `e` (costanti).
  `r` è riservato **solo come lato sinistro** (`r=…` è una curva polare); altrove è uno slider (`x^2+y^2=r^2`).
  `T` è ammesso in qualunque oggetto (`y=sin(x+T)` resta un grafico). `x=1` è un grafico, non un parametro.
- **Notazione scientifica non supportata**: `2e3` = 2·e·3.
- **Numeri reali**: `x^(1/3)` e `x^(2/3)` usano la radice reale anche per `x<0`; fuori dominio si ottiene NaN, mai un'eccezione.
- **Casi tipici da studente**: `1/2x` = (1/2)·x = x/2 (divisione e prodotto implicito associano a sinistra); `sin^-1 x` = 1/sin(x), **non** arcsin (usare `asin x` / `arcsin x`).
- **Curve e campi con nome**: `gamma(t)=(cos t, sin t, t)` è una curva, `F(x,y,z)=(y,-x,0)` un campo; `γ(t)=…` è equivalente (le lettere greche sono accettate anche nei nomi di funzione).
- **Insiemi di livello**: se `f` è già definita, una riga successiva `f(x,y)=1` è un'equazione implicita (curva di livello), non una ridefinizione. Vale la prima definizione; un nome scalare (`a=1`, poi `a=2`) resta invece un errore di duplicato.
- Disequazioni ed equazioni devono contenere almeno una tra `x, y, z`: `0<=t<=4pi` da sola è un errore (è il dominio di un oggetto, va dopo la virgola).
- **Intervalli di default**: curve polari `θ ∈ [0, 2π]`; parametriche 2D: `theta/phi/rho` → `[0, 2π]`, `t u v` → `[-10, 10]`; superfici/curve 3D: `theta → [0, 2π]`, **`phi → [0, π]`** (φ misurato dall'asse z, convenzione del corso), `t u v → [-5, 5]`. Gli estremi scritti dall'utente **sostituiscono** il default (`0<=t<=4pi` non viene tagliato); solo i grafici `y=f(x)`, `z=f(x,y)` sono limitati alla finestra visibile.
- **Limite delle implicite**: il marching squares vede solo i cambi di segno; un luogo di zeri senza cambio di segno (es. `(x^2+y^2-1)^2=0`) non viene disegnato.
- **Curva a 8**: nel corso (lez. 08/10) è γ(t)=(r sin t, r sin t cos t), cartesiana `x²(r²−x²)=r²y²` (Gerono per r=1), punto singolare nell'origine; la scena di esempio usa questa forma.
- **Vista 2D**: trascinamento = pan, rotellina = zoom sul cursore (con 1:1 sbloccato: Maiusc = solo x, Alt = solo y), doppio clic = ripristina, frecce e `+`/`-`/`0` da tastiera; i punti liberi sono trascinabili e riscrivono la riga.

## Tastiera su schermo e sistemi di coordinate (decisi dopo F3)
- **Tastiera**: pannello sotto la lista (comprimibile) con cifre, operatori, relazioni, funzioni, parametri (`t u v T`, slider `a b c k`) e frecce/cancella. Scrive nel campo attivo, sia in modalità *Matematico* (MathLive: `insert`) sia in *Testo* (caret rispettato). Se nessun campo è attivo, aggiunge alla riga selezionata.
- **Schede**: Cartesiane `(x,y,z)`, Polari `(ρ cosθ, ρ sinθ)`, Cilindriche `(ρ cosθ, ρ sinθ, z)`, Sferiche `(ρ cosθ sinφ, ρ sinθ sinφ, ρ cosφ)` con φ ∈ [0,π] dall'asse z (convenzione del corso, `docs/01`).
- **Riconoscimento**: premere ρ, θ o φ *marca la riga* con la scheda attiva (badge «coordinate sferiche» ecc.). Serve perché ρ da solo è ambiguo: `rho=2` è una circonferenza (polari), un cilindro (cilindriche) o una sfera (sferiche).
  Senza marcatura il sistema è dedotto: φ ⇒ sferiche; `z` accanto a ρ/θ ⇒ cilindriche; solo ρ e θ ⇒ polari.
- **Riscrittura** (prima della classificazione, `core/objects/coords.ts`): `V = f(altre)` con V ∈ {ρ, θ, φ, z} diventa una superficie parametrica (le altre due coordinate sono i parametri; in cilindriche l'altezza è il parametro interno `u`, e gli intervalli su `z` vengono rinominati). Esempi: `rho=2` (sferiche) → sfera; `rho=1, 0<=z<=2` (cilindriche) → cilindro; `phi=pi/4, 0<=rho<=2` → cono; `z=rho` → cono; `rho=1+cos(phi)` → superficie di rotazione. Le altre relazioni con ρ o φ (`rho<=1`, `rho^2+z^2=4`) sostituiscono ρ e φ con le espressioni cartesiane (regioni/solidi/implicite).
- **Limiti noti**: θ nelle disequazioni non è supportato (taglio di atan2): messaggio esplicito, si usa x,y,z oppure la forma `rho=f(theta,…)`. `theta=c` richiede la scheda cilindriche o sferiche. Default dei parametri: ρ ∈ [0,5] nelle superfici 3D.

