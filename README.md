# FilamentBox

Le tue bobine in un posto solo, la stampante collegata e sei strumenti per creare con i filamenti che hai davvero. Gratis e open source, nel browser o su un server di casa. *Repository: Filament-Prismatica.*

![FilamentBox su computer e telefono: il magazzino con la parete delle bobine e la pagina Crea](site/img/hero-it.webp)

Versione **3.2.0** · Prismatica **1.13** · Tratto **0.9.1** · Strati **0.1.1** · QR **0.1** · Scatole **0.1** · Solido **0.2**

[Apri FilamentBox nel browser](https://lab.cobelli.uk/Filament-Prismatica/app/?lang=it) · [Pagina del progetto](https://lab.cobelli.uk/Filament-Prismatica/it/) · [☕ Supporta il progetto su Ko-fi](https://ko-fi.com/filippocobelli) · *[English page](https://lab.cobelli.uk/Filament-Prismatica/)*

## Cosa c'è dentro

L'app ha cinque voci: **Magazzino**, **Stampante**, **Crea**, **Statistiche**, **Impostazioni**. In basso sul telefono, a sinistra sul computer.

| Area | Cosa fa |
|---|---|
| **Magazzino** | Bobine, Scaffali e Finite. La parete delle bobine mostra tutti i colori e quanto ne resta. Aggiungi bobine a mano, dal codice a barre, da una foto dell'etichetta (Claude AI) o in blocco da una fattura Bambu Lab |
| **Stampante** | Gli slot dell'AMS. Con Home Assistant i grammi usati si tolgono da soli a fine stampa; in **Collegamenti** ci sono Home Assistant, lettore NFC e webhook |
| **Crea** | Sei strumenti divisi per lavoro, che leggono i colori delle tue bobine |
| **Statistiche** | Magazzino per materiale, stampe recenti, bobine finite per mese, colore e marca |
| **Impostazioni** | Lingua (italiano o inglese, vale anche negli strumenti), «Mostra Crea», Claude AI, backup |

### Gli strumenti di Crea

| Gruppo | Strumento | Cosa fa |
|---|---|---|
| Stampa un oggetto | [Prismatica](docs/prismatica.md) | Wall art 3D a triangoli da un'immagine, un colore per piatto, con i filamenti che hai |
| | [Strati](docs/strati.md) | Lettere a colori in rilievo con un'illustrazione dentro ogni lettera |
| | [QR](docs/qr.md) | Piastrine, portachiavi e targhette con QR code, anche con un tag NFC dentro |
| Disegna e taglia | [Tratto](docs/tratto.md) | La stampante (X1C, P1S, P1P; A1 e A1 mini da verificare) diventa un plotter a penna o da taglio con il kit UMTS |
| | [Scatole](docs/scatole.md) | Fustelle su misura da stampare, piegare e tagliare, anche con la taglierina UMTS |
| File e CAD | [Solido](docs/solido.md) | Da STL a STEP: la mesh diventa un solido CAD con facce vere da modificare, e la tavola tecnica quotata (PDF, DXF, SVG) |

<p>
<img src="site/img/shot-magazzino-it.webp" width="23%" alt="Magazzino: la parete delle bobine e le schede">
<img src="site/img/shot-stampante-it.webp" width="23%" alt="Stampante: i quattro slot dell'AMS">
<img src="site/img/shot-crea-it.webp" width="23%" alt="Crea: gli strumenti divisi per lavoro">
<img src="site/img/shot-statistiche-it.webp" width="23%" alt="Statistiche: magazzino e consumi">
</p>

## Due edizioni

L'interfaccia è la stessa: cambia dove stanno i dati e cosa si collega.

| | **Lite** | **Server** |
|---|---|---|
| Serve un server | No | Sì (Docker) |
| Dove gira | Browser su PC, tablet o telefono, anche offline | Computer di casa sempre acceso (NAS, mini PC, Raspberry Pi) |
| Dove stanno i dati | Nel browser | `db.json` sul server |
| Magazzino: bobine, scaffali, finite, fatture, barcode | ✅ | ✅ |
| Scansione etichetta con Claude AI | ✅ chiave nel browser | ✅ chiave sul server |
| Stampante: slot AMS | Assegnati a mano | Letti da Home Assistant |
| Consumi automatici a fine stampa | — (si registrano a mano) | ✅ webhook Home Assistant |
| Lettore NFC fisico (D1 Mini + PN532) | — | ✅ |
| Crea: tutti e sei gli strumenti | ✅ | ✅ collegati al magazzino in tempo reale |
| Più dispositivi vedono gli stessi dati | No (backup e ripristino) | ✅ |

- **Lite**: niente da installare. Apri la [versione online](https://lab.cobelli.uk/Filament-Prismatica/app/?lang=it) oppure `lite/index.html` dallo zip del repository. → [docs/edizione-lite.md](docs/edizione-lite.md)
- **Server**: hai un computer sempre acceso e magari Home Assistant con una stampante Bambu Lab. → [docs/edizione-server.md](docs/edizione-server.md)

Fino alla 2.6 c'erano tre edizioni (Lite, Smart, Full). Dalla 3.0 Smart e Full sono una sola edizione **Server**: chi vuole solo l'inventario spegne «Mostra Crea» in Impostazioni. Il vecchio `FB_EDITION=smart` continua a funzionare.

## Guide

- [Edizione Lite](docs/edizione-lite.md): uso dal web, da PC senza internet, installazione come app, backup
- [Edizione Server](docs/edizione-server.md): Docker, Home Assistant, lettore NFC, aggiornamento dalla 2.x
- [Come funziona FilamentBox](docs/funzionamento.md): magazzino, stampante, consumi, fatture, statistiche, impostazioni
- Strumenti: [Prismatica](docs/prismatica.md) · [Strati](docs/strati.md) ([English](docs/en/strati.md)) · [QR](docs/qr.md) ([English](docs/en/qr.md)) · [Tratto](docs/tratto.md) ([English](docs/en/tratto.md)) e [modalità LAN](docs/tratto-lan.md) ([English](docs/en/tratto-lan.md)) · [Scatole](docs/scatole.md) ([English](docs/en/scatole.md)) · [Solido](docs/solido.md) ([English](docs/en/solido.md))
- [Chiave API Claude](docs/claude-api.md): scansione delle etichette
- [Home Assistant](docs/home-assistant.md): entità, webhook, automazione
- [Lettore NFC](docs/lettore-nfc.md): hardware, collegamenti, firmware e protocollo
- [Etichetta Bambu per Flipper Zero](docs/etichetta-bambu.md): bobine non Bambu riconosciute dall'AMS
- [Backup e passaggio tra edizioni](docs/backup.md)
- [Storico delle versioni](CHANGELOG.md)

## Struttura del repository

```
server/            edizione Server (Node.js + Express, un solo file server.js)
  public/          interfaccia web (index.html + i18n.js per l'inglese), gli strumenti di Crea, librerie (pdf.js, ZXing)
  docker-compose.yml
lite/              edizione Lite pronta all'uso (generata, non modificarla a mano)
site/              pagina del progetto (italiano e inglese) pubblicata con GitHub Pages; img/ contiene le schermate
prismatica/src/    sorgenti di Prismatica (app.html + core.js)
tratto/src/        sorgenti di Tratto (app.html + core.js + tavola.js + i18n inglese + profili Orca delle stampanti)
strati/src/        sorgenti di Strati (app.html + core.js + caratteri; librerie e profili Orca presi da tratto/src)
qr/src/            sorgenti di QR (app.html + core.js + qrcode-generator; usa il core e i caratteri di Strati)
scatole/src/       sorgenti di Scatole (app.html + app.js + core.js; usa librerie, core e profili di Tratto)
solido/src/        sorgenti di Solido (app.html + app.js + core.js + tavola.js + esporta.js; fflate, viste e testo a tratto presi da tratto/src)
tools/             build-lite.mjs: rigenera lite/ da server/public
nfc-reader/        firmware Arduino del lettore NFC (D1 Mini + PN532)
docs/              guide
```

Per modificare FilamentBox si lavora su `server/public/`; poi `cd tools && npm install && npm run build:lite` rigenera l'edizione Lite. Prismatica si modifica in `prismatica/src/` e si ricompila con `python3 prismatica/src/build.py`; Tratto in `tratto/src/` con `python3 tratto/src/build.py`; Strati in `strati/src/` con `python3 strati/src/build.py`; QR in `qr/src/` con `python3 qr/src/build.py`; Scatole in `scatole/src/` con `python3 scatole/src/build.py`; Solido in `solido/src/` con `python3 solido/src/build.py`.

## Dati personali

Nel repository non ci sono dati personali: niente inventario, token, chiavi, indirizzi IP o nomi di rete. I file con dati e segreti (`db.json`, `ha_config.json`, `claude_config.json`) restano solo sul tuo server e sono esclusi da `.gitignore`.

## Supporta il progetto

FilamentBox e i suoi strumenti sono gratuiti e open source. Se ti sono utili puoi offrirmi un caffè su [Ko-fi](https://ko-fi.com/filippocobelli): aiuta a coprire il tempo e i filamenti per le prove. Lo trovi anche in Impostazioni → Supporta il progetto e in alto a destra negli strumenti.

## Licenza

MIT, vedi [LICENSE](LICENSE).

## Componenti di terze parti

- [pdf.js](https://github.com/mozilla/pdf.js) (Apache 2.0): lettura delle fatture PDF
- [ZXing](https://github.com/zxing-js/browser) (Apache 2.0): scanner barcode
- [three.js](https://threejs.org) (MIT): anteprima 3D di Prismatica
- Dati delle mappe di Tratto: © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors (ODbL), via Nominatim e Overpass; quote dai [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) (Mapzen, AWS Open Data)
- Caratteri di Strati: Luckiest Guy (Apache 2.0), Bangers, Anton, Bowlby One e Titan One (SIL Open Font License 1.1), da [Google Fonts](https://github.com/google/fonts)
- [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) 1.4.4 di Kazuhiko Arase (MIT): QR code di QR
- Font Hershey (pubblico dominio) dal pacchetto [hersheytext](https://github.com/techninja/hersheytextjs) (MIT): testo a tratto delle tavole di Tratto
- [Clipper](https://www.angusj.com/clipper2/) 6.4.2 (Boost Software License), [libtess.js](https://github.com/brendankenny/libtess.js) (SGI Free Software License B) e [fflate](https://github.com/101arrowz/fflate) (MIT): tratti, triangolazione e 3MF di Tratto
- Profili di Bambu Lab X1C, P1S, P1P, A1 e A1 mini ricavati dai profili di sistema di [OrcaSlicer](https://github.com/SoftFever/OrcaSlicer) (AGPL 3.0); impostazioni del kit [UMTS](https://makerworld.com/models/2029113) di Falu
- Tabella colori Bambu Lab ricavata dal database pubblico BambuMan
