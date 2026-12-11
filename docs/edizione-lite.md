# Edizione Lite

FilamentBox senza server. È una pagina web che funziona da sola: il browser fa anche da "server" e salva i dati in locale. Include Prismatica.

## Tre modi per usarla

### 1. Dal PC, senza internet (consigliato per iniziare)

1. Scarica il repository: su GitHub **Code → Download ZIP**, poi estrai lo zip (la cartella si chiama `Filament-Prismatica-main`).
2. Apri la cartella `lite` e fai doppio clic su `index.html`. Usa Chrome, Edge o Firefox.
3. Fine: puoi aggiungere bobine, importare fatture e aprire Prismatica dal pulsante in basso.

Funziona anche senza connessione. Serve internet solo per la scansione con Claude e per la ricerca dei barcode online.

Per averla "come un programma", crea un collegamento sul desktop a `lite/index.html`.

### 2. Dal web, con GitHub Pages

Il repository contiene il workflow `.github/workflows/pages.yml`, che a ogni modifica pubblica la pagina del progetto (cartella `site/`) e, sotto `/app/`, la cartella `lite/`.

1. Su GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. Vai in **Actions → Pubblica FilamentBox Lite → Run workflow** (oppure fai un push su `main`).
3. Dopo un minuto il sito è online: la pagina del progetto su `https://<utente>.github.io/Filament-Prismatica/` e l'app su `https://<utente>.github.io/Filament-Prismatica/app/`.

Se fai un fork, Pages funziona gratis finché il fork è pubblico; su un repository privato serve un piano a pagamento.

### 3. Installata come app (PC, Android, iPhone)

Dalla versione su GitHub Pages:

- **Chrome / Edge su PC**: icona "Installa" nella barra degli indirizzi. Si apre in una finestra sua, con l'icona sul desktop, e funziona offline.
- **Android**: menu ⋮ → **Installa app**.
- **iPhone / iPad**: Safari → Condividi → **Aggiungi alla schermata Home**.

## Dove stanno i dati

- Bobine, scaffali, consumi e fatture importate sono salvati **nel browser** che usi (localStorage), con la chiave `filamentbox-db`.
- Ogni browser e ogni dispositivo ha i suoi dati. Il PC e il telefono **non** si sincronizzano da soli.
- Se cancelli i dati di navigazione del sito, cancelli anche l'inventario.

Per questo, fai ogni tanto un backup: **Impostazioni → Backup dei dati → Esporta backup**. Con "Ripristina" carichi il file su un altro browser o dispositivo, oppure nell'edizione Server ([docs/backup.md](backup.md)).

## Cosa c'è e cosa no

C'è tutto l'inventario: libreria, scaffali, sigillata/aperta, consumi registrati a mano, statistiche, archivio delle bobine finite, import da fattura Bambu Lab, scanner barcode, scansione etichette con Claude, file tag OpenTag3D da scrivere con il telefono e Prismatica.

Non ci sono Home Assistant, consumi automatici e lettore NFC fisico: servono un server sempre acceso, quindi sono nell'edizione [Server](edizione-server.md). La vista **Stampante** resta, ma gli slot li assegni a mano. Servono a Prismatica per dirti quali filamenti sono già caricati quando usi il color mixing.

## Prismatica nella Lite

Si apre dalla voce **Crea** in basso → **Prismatica**. Legge le bobine dallo stesso browser e si aggiorna da sola quando cambi qualcosa in FilamentBox, anche con le due pagine aperte in schede diverse. Funziona offline: three.js è incluso nel file. Guida completa: [prismatica.md](prismatica.md).

## Tratto nella Lite

Si apre dalla voce **Crea** in basso → **Tratto**: plotter a penna e da taglio con il kit UMTS su X1C, P1S, P1P, A1 e A1 mini, anche offline. Guida: [tratto.md](tratto.md).

## Strati nella Lite

Si apre dalla voce **Crea** in basso → **Strati**: lettere a colori in rilievo con un'illustrazione dentro ogni lettera, anche offline. Se hai bobine nella Lite puoi sceglierle per ogni colore. Guida: [strati.md](strati.md).

## QR nella Lite

Si apre dalla voce **Crea** in basso → **QR**: piastrine, portachiavi e targhette da tavolo con un QR code (link o Wi‑Fi), testo sotto e tasca per un tag NFC da 25 mm, anche offline. Guida: [qr.md](qr.md).

## Scatole nella Lite

Si apre da **Crea → Scatole**: fustelle su misura per scatole postali, astucci, scatole americane e vassoi, in PDF 1:1, SVG, DXF o 3MF per la taglierina UMTS, anche offline. Guida: [scatole.md](scatole.md).

## Solido nella Lite

Si apre da **Crea → Solido**: trasforma un STL, 3MF o OBJ in un file STEP con facce vere (piani, cilindri, coni, sfere, raccordi), anche offline. Guida: [solido.md](solido.md).

## Scansione etichette con Claude

Impostazioni → **Claude AI** → incolla la chiave → Salva → Test. La chiave resta solo in quel browser. Dettagli e consigli di sicurezza: [claude-api.md](claude-api.md).

## Aggiornare la Lite

- **Da file**: scarica di nuovo il repository e sostituisci la cartella `lite`. I dati restano, perché sono nel browser e non nei file. Fai comunque un backup prima.
- **Da GitHub Pages**: si aggiorna da sola. Se resti su una versione vecchia, ricarica la pagina due volte (la prima scarica la nuova versione in cache).

Il numero di versione è in basso a destra e nel file `lite/edition.js`.
