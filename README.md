# Filament-Prismatica

**FilamentBox**, l'inventario dei filamenti per la stampa 3D, con **Prismatica**, il generatore di wall art 3D a triangoli che usa i filamenti che hai davvero, e **Tratto**, che trasforma una Bambu Lab X1C, P1S o P1P (A1 e A1 mini da verificare) in plotter a penna e da taglio con il kit UMTS, **Strati**, che trasforma una parola in lettere a colori in rilievo con un'illustrazione dentro ogni lettera, **QR**, che crea piastrine, portachiavi e targhette da tavolo con un QR code (anche con un tag NFC dentro), **Scatole**, che disegna fustelle su misura da stampare, piegare e tagliare (anche con la taglierina UMTS), e **Solido**, che trasforma un STL in un file STEP con facce vere (piani, cilindri, coni, sfere, raccordi) da modificare al CAD.

Versione **2.6.0** · Prismatica **1.13** · Tratto **0.9** · Strati **0.1.1** · QR **0.1** · Scatole **0.1** · Solido **0.1**

[☕ Supporta il progetto su Ko-fi](https://ko-fi.com/filippocobelli)

FilamentBox esiste in tre edizioni. L'interfaccia è la stessa: cambia solo cosa c'è dietro.

| | **Lite** | **Smart** | **Full** |
|---|---|---|---|
| Serve un server | No | Sì (Docker) | Sì (Docker) |
| Dove gira | Browser su PC, tablet o telefono, anche offline | Server di casa (NAS, mini PC, Raspberry Pi) | Server di casa |
| Dove stanno i dati | Nel browser (localStorage) | `db.json` sul server | `db.json` sul server |
| Libreria bobine, scaffali, sigillata/aperta | ✅ | ✅ | ✅ |
| Import da fattura Bambu Lab (PDF) | ✅ | ✅ | ✅ |
| Scanner barcode | ✅ | ✅ | ✅ |
| Scansione etichetta con Claude AI | ✅ chiave nel browser | ✅ chiave sul server | ✅ chiave sul server |
| Slot AMS | Assegnati a mano | Letti da Home Assistant | Letti da Home Assistant |
| Consumi automatici a fine stampa | — (si registrano a mano) | ✅ webhook Home Assistant | ✅ webhook Home Assistant |
| Lettore NFC fisico (D1 Mini + PN532) | — | ✅ | ✅ |
| File tag OpenTag3D da scrivere col telefono | ✅ | ✅ | ✅ |
| Prismatica | ✅ | — | ✅ |
| Tratto (plotter e taglio UMTS) | ✅ | — | ✅ |
| Strati (lettere a colori in rilievo) | ✅ | — | ✅ con le tue bobine |
| QR (piastrine, portachiavi, NFC) | ✅ | — | ✅ con le tue bobine |
| Scatole (fustelle su misura) | ✅ | — | ✅ |
| Solido (da STL a STEP) | ✅ | — | ✅ |
| Più dispositivi vedono gli stessi dati | No (backup/ripristino manuale) | ✅ | ✅ |

## Quale scegliere

- **Lite**: vuoi solo l'inventario e Prismatica, senza installare niente. Apri `lite/index.html` dallo zip del repository oppure la versione online su GitHub Pages (`https://<utente>.github.io/Filament-Prismatica/app/`). → [docs/edizione-lite.md](docs/edizione-lite.md)
- **Smart**: hai Home Assistant con una stampante Bambu Lab e vuoi che i consumi si scalino da soli, con il lettore NFC vicino all'AMS. → [docs/edizione-smart.md](docs/edizione-smart.md)
- **Full**: come Smart, più Prismatica collegata all'inventario in tempo reale. → [docs/edizione-full.md](docs/edizione-full.md)

## Guide

- [Edizione Lite](docs/edizione-lite.md): uso dal web, da PC senza internet, installazione come app, backup
- [Edizione Smart](docs/edizione-smart.md): installazione con Docker, Home Assistant, lettore NFC
- [Edizione Full](docs/edizione-full.md): Smart + Prismatica
- [Come funziona FilamentBox](docs/funzionamento.md): bobine, scaffali, AMS, consumi, fatture, statistiche
- [Prismatica](docs/prismatica.md): dall'immagine ai piatti di stampa numerati
- [Tratto](docs/tratto.md): plotter a penna e da taglio con il kit UMTS su X1C, P1S, P1P, A1 e A1 mini ([English](docs/en/tratto.md)) · [Serve la modalità LAN?](docs/tratto-lan.md) ([English](docs/en/tratto-lan.md))
- [Strati](docs/strati.md): lettere a colori in rilievo, un'illustrazione dentro ogni lettera e un colore per altezza ([English](docs/en/strati.md))
- [QR](docs/qr.md): piastrine e portachiavi con QR code, testo, supporti da tavolo e tasca NFC ([English](docs/en/qr.md))
- [Scatole](docs/scatole.md): fustelle su misura, PDF 1:1, SVG, DXF e 3MF per la taglierina UMTS ([English](docs/en/scatole.md))
- [Solido](docs/solido.md): da STL, 3MF o OBJ a STEP con facce vere e spigoli esatti ([English](docs/en/solido.md))
- [Chiave API Claude](docs/claude-api.md): scansione intelligente delle etichette in tutte le edizioni
- [Home Assistant](docs/home-assistant.md): entità, webhook, automazione
- [Lettore NFC](docs/lettore-nfc.md): hardware, collegamenti, firmware e protocollo
- [Backup e migrazione tra edizioni](docs/backup.md)
- [Storico delle versioni](CHANGELOG.md)

## Struttura del repository

```
server/            edizioni Smart e Full (Node.js + Express, un solo file server.js)
  public/          interfaccia web, Prismatica, Tratto, Strati, QR, Scatole, Solido, librerie (pdf.js, ZXing)
  docker-compose.full.yml / docker-compose.smart.yml
lite/              edizione Lite pronta all'uso (generata, non modificarla a mano)
site/              pagina del progetto (italiano e inglese) pubblicata con GitHub Pages
prismatica/src/    sorgenti di Prismatica (app.html + core.js)
tratto/src/        sorgenti di Tratto (app.html + core.js + tavola.js + i18n inglese + profili Orca delle stampanti)
strati/src/        sorgenti di Strati (app.html + core.js + caratteri; librerie e profili Orca presi da tratto/src)
qr/src/            sorgenti di QR (app.html + core.js + qrcode-generator; usa il core e i caratteri di Strati)
scatole/src/       sorgenti di Scatole (app.html + app.js + core.js; usa librerie, core e profili di Tratto)
solido/src/        sorgenti di Solido (app.html + app.js + core.js; fflate preso da tratto/src)
tools/             build-lite.mjs: rigenera lite/ da server/public
nfc-reader/        firmware Arduino del lettore NFC (D1 Mini + PN532)
docs/              guide
```

Per modificare FilamentBox si lavora su `server/public/`; poi `cd tools && npm install && npm run build:lite` rigenera l'edizione Lite. Prismatica si modifica in `prismatica/src/` e si ricompila con `python3 prismatica/src/build.py`; Tratto in `tratto/src/` con `python3 tratto/src/build.py`; Strati in `strati/src/` con `python3 strati/src/build.py`; QR in `qr/src/` con `python3 qr/src/build.py`; Scatole in `scatole/src/` con `python3 scatole/src/build.py`; Solido in `solido/src/` con `python3 solido/src/build.py`.

## Dati personali

Nel repository non ci sono dati personali: niente inventario, token, chiavi, indirizzi IP o nomi di rete. I file con dati e segreti (`db.json`, `ha_config.json`, `claude_config.json`) restano solo sul tuo server e sono esclusi da `.gitignore`.

## Supporta il progetto

FilamentBox e Prismatica sono gratuiti e open source. Se ti sono utili puoi offrirmi un caffè su [Ko-fi](https://ko-fi.com/filippocobelli): aiuta a coprire il tempo e i filamenti per le prove. Lo trovi anche in Settings → Supporta il progetto e in alto a destra in Prismatica e Tratto.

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
