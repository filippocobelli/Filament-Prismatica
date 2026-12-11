# Edizione Server

FilamentBox su un computer di casa sempre acceso: inventario condiviso tra tutti i dispositivi, consumi scalati da soli a fine stampa con Home Assistant, lettore NFC vicino all'AMS e tutti gli strumenti di **Crea** collegati all'inventario in tempo reale.

Fino alla 2.6 questa edizione si chiamava **Full**, e c'era anche una **Smart** senza strumenti. Dalla 3.0 sono una sola: se vuoi solo l'inventario, spegni **Crea** in Impostazioni (vedi sotto).

## Cosa serve

- Un computer sempre acceso con Docker: NAS, mini PC, Proxmox, Raspberry Pi 4/5.
- Facoltativo: Home Assistant con l'integrazione **Bambu Lab** (HACS → *ha-bambulab*) e la stampante configurata, per i consumi automatici.
- Facoltativo: lettore NFC D1 Mini + PN532 ([lettore-nfc.md](lettore-nfc.md)).
- Facoltativo: chiave API Claude per la scansione delle etichette ([claude-api.md](claude-api.md)).

## Installazione con Docker (Portainer o docker compose)

1. Copia **il contenuto** della cartella `server/` in una cartella del server, per esempio `/opt/filamentbox`. Devono esserci `server.js`, `package.json` e `public/`.
2. Crea lo stack con `server/docker-compose.yml`. In Portainer: **Stacks → Add stack → Web editor**, incolla il file e controlla il percorso del volume.
3. Avvia lo stack. Al primo avvio il container installa Express e crea `db.json`.
4. Controlla i log: deve comparire `FilamentBox v3.0.0 (server) in ascolto sulla porta 3025`.
5. Apri `http://<indirizzo-del-server>:3025`.

Senza Docker: `cd server && npm install && node server.js` (serve Node.js 20 o più recente).

### Variabili d'ambiente

| Variabile | Valore | A cosa serve |
|---|---|---|
| `PORT` | `3025` | Porta del server |
| `ANTHROPIC_API_KEY` | `sk-ant-…` | Chiave Claude (facoltativa, si può inserire anche da Impostazioni) |
| `ANTHROPIC_MODEL` | `claude-sonnet-5-5` | Modello predefinito (si cambia anche da Impostazioni) |
| `FB_SHOW_CREATE` | `0` | Parte con **Crea** nascosto: per chi usa solo l'inventario. Si riattiva da Impostazioni |

`FB_EDITION=smart` e `FB_EDITION=full` delle versioni 2.x funzionano ancora: `smart` vale come `FB_SHOW_CREATE=0`, `full` non cambia niente.

### File creati sul server (non vanno su git)

| File | Contenuto |
|---|---|
| `db.json` | Bobine, posizioni, consumi, fatture importate, token del webhook |
| `ha_config.json` | URL e token di Home Assistant, nomi delle entità |
| `claude_config.json` | Chiave e modello Claude, se inseriti da Impostazioni |

Sono esclusi da `.gitignore`. Fai il backup di questi tre file, oppure usa Impostazioni → Backup dei dati.

## Configurazione

1. **Stampante → Collegamenti → Connessione Home Assistant**: URL (es. `http://homeassistant.local:8123`) e un *token di accesso a lungo termine* (in HA: Profilo → Sicurezza → Token di accesso a lungo termine). Salva e premi **Test**.
2. **Entità della stampante**: apri la sezione sotto il test e controlla i nomi. Quelli predefiniti valgono per una stampante chiamata `p1s` con Home Assistant in italiano. Guida: [home-assistant.md](home-assistant.md).
3. **Home Assistant Webhook**: copia il blocco YAML generato. Contiene già l'indirizzo del server, il token e le tue entità. Incollalo in HA (`configuration.yaml` + automazione) e riavvia HA.
4. **Stampante → AMS → associa le bobine agli slot**: i consumi vengono scalati solo dalle bobine associate a uno slot.
5. Facoltativo: **Impostazioni → Claude AI** per la scansione delle etichette.
6. Facoltativo: lettore NFC, che si configura nel firmware con l'indirizzo del server e il token del webhook.

## Come lavora con Home Assistant

- Ogni 20 secondi, mentre la stampante lavora, il server legge da HA quale slot AMS è attivo e se lo annota.
- A fine stampa HA chiama il webhook con i grammi usati. Il server li toglie dalla bobina dello slot che ha visto attivo.
- Le bobine **Bambu Lab originali** usano la percentuale residua letta dal tag RFID dell'AMS, più precisa. Le altre usano la sottrazione dei grammi.
- Se lo slot resta sconosciuto, il consumo finisce tra i log **da assegnare** in Statistiche e lo attribuisci tu con un tocco.
- Se lo stesso webhook arriva due volte entro 60 secondi, il secondo viene ignorato.
- **Sincronizza pesi reali da HA** (Stampante) riallinea le bobine Bambu Lab ai valori dell'AMS.

## Accesso da fuori casa

FilamentBox non ha un login proprio. Non esporlo su internet aprendo porte sul router: usa una VPN (Tailscale, WireGuard) o un tunnel con autenticazione (es. Cloudflare Tunnel + Cloudflare Access).

## Gli strumenti di Crea

Si aprono da **Crea** nella barra in basso (a sinistra su computer), divisi per tipo di lavoro: *Stampa un oggetto* (Prismatica, Strati, QR), *Disegna e taglia* (Tratto, Scatole), *File e CAD* (Solido). Gli strumenti girano nel browser: il server serve solo le pagine e l'inventario.

## Prismatica collegata all'inventario

Si apre da **Crea** → **Prismatica**, oppure da `http://<server>:3025/prismatica/`.

- Legge le bobine da `/api/spools` e mostra solo i filamenti disponibili (esclude le bobine esaurite e quelle sotto il residuo minimo che scegli).
- Si aggiorna **in tempo reale**: il server avvisa Prismatica con un canale di eventi (`/api/events`) a ogni consumo registrato da Home Assistant, a ogni bobina aggiunta e a ogni cambio di slot. Se il canale cade, Prismatica rilegge comunque l'inventario ogni 15 secondi.
- Per ogni colore dell'opera mostra i grammi necessari e quelli che hai, in arancione se non bastano.
- Nel color mixing ti dice se un filamento è **già nell'AMS** e in quale slot, perché lo sa da Home Assistant.

Funzionamento completo: [prismatica.md](prismatica.md).

## Tratto

Si apre da **Crea** → **Tratto**, oppure da `http://<server>:3025/tratto/`. Non usa l'inventario: crea i 3MF per il plotter (penna o lama) con il kit UMTS. Guida: [tratto.md](tratto.md).

## Strati

Si apre da **Crea** → **Strati**, oppure da `http://<server>:3025/strati/`. Per ogni colore puoi scegliere una bobina dell'inventario. Guida: [strati.md](strati.md).

## QR

Si apre da **Crea** → **QR**, oppure da `http://<server>:3025/qr/`. Per QR e sfondo puoi scegliere una bobina dell'inventario. Guida: [qr.md](qr.md).

## Scatole

Si apre da **Crea → Scatole**, oppure da `http://<server>:3025/scatole/`. Guida: [scatole.md](scatole.md).

## Solido

Si apre da **Crea → Solido**, oppure da `http://<server>:3025/solido/`: da STL, 3MF o OBJ a STEP con facce vere. La conversione avviene nel browser, non sul server. Guida: [solido.md](solido.md).

## Accesso da fuori casa

FilamentBox non ha un login proprio. Non esporlo su internet aprendo porte sul router: usa una VPN (Tailscale, WireGuard) o un tunnel con autenticazione (es. Cloudflare Tunnel + Cloudflare Access).

## Aggiornare

Sostituisci `server.js`, `package.json` e la cartella `public/` con quelli nuovi del repository e riavvia lo stack. `db.json`, `ha_config.json` e `claude_config.json` restano.

**Dalla 2.x alla 3.0**: i dati non cambiano. Nello stack puoi togliere `FB_EDITION`; se avevi `FB_EDITION=smart`, l'app parte con Crea nascosto come prima e puoi riattivarlo da Impostazioni. Le impostazioni di Home Assistant, lettore NFC e webhook ora stanno in **Stampante → Collegamenti**.

**Dalla 1.x**: la 2.0 e le successive leggono il database esistente senza modifiche. Il blocco YAML del webhook usa l'indirizzo con cui apri FilamentBox: se lo apri da un indirizzo pubblico (tunnel), sostituiscilo con quello interno del server prima di incollarlo in HA.
