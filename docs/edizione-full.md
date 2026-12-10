# Edizione Full

Tutto insieme: l'edizione [Smart](edizione-smart.md) (server, Home Assistant, lettore NFC) più **Prismatica**, collegata all'inventario in tempo reale, e **Tratto** per usare la stampante come plotter con il kit UMTS.

## Installazione

È identica alla Smart, con due differenze:

- usa `server/docker-compose.full.yml`, oppure imposta `FB_EDITION=full` (è anche il valore predefinito se la variabile manca);
- nei log compare `FilamentBox v2.6.0 (full) in ascolto sulla porta 3025 · Prismatica su /prismatica/ · Tratto su /tratto/ · Strati su /strati/ · QR su /qr/ · Scatole su /scatole/ · Solido su /solido/`.

Segui la guida della [Smart](edizione-smart.md) per Docker, Home Assistant, lettore NFC e Claude.

## Prismatica collegata all'inventario

Si apre dalla voce **Crea** nella barra in basso → **Prismatica**, oppure da `http://<server>:3025/prismatica/`.

- Legge le bobine da `/api/spools` e mostra solo i filamenti disponibili (esclude le bobine esaurite e quelle sotto il residuo minimo che scegli).
- Si aggiorna **in tempo reale**: il server avvisa Prismatica con un canale di eventi (`/api/events`) a ogni consumo registrato da Home Assistant, a ogni bobina aggiunta e a ogni cambio di slot. Se il canale cade, Prismatica rilegge comunque l'inventario ogni 15 secondi.
- Per ogni colore dell'opera mostra i grammi necessari e quelli che hai, in arancione se non bastano.
- Nel color mixing ti dice se un filamento è **già nell'AMS** e in quale slot, perché lo sa da Home Assistant.

Funzionamento completo: [prismatica.md](prismatica.md).

## Tratto

Si apre dalla voce **Crea** nella barra in basso → **Tratto**, oppure da `http://<server>:3025/tratto/`. Non usa l'inventario: crea i 3MF per il plotter (penna o lama) con il kit UMTS. Guida: [tratto.md](tratto.md).

## Strati

Si apre dalla voce **Crea** nella barra in basso → **Strati**, oppure da `http://<server>:3025/strati/`. Per ogni colore puoi scegliere una bobina dell'inventario. Guida: [strati.md](strati.md).

## QR

Si apre dalla voce **Crea** nella barra in basso → **QR**, oppure da `http://<server>:3025/qr/`. Per QR e sfondo puoi scegliere una bobina dell'inventario. Guida: [qr.md](qr.md).

## Scatole

Si apre da **Crea → Scatole**, oppure da `http://<server>:3025/scatole/`. Guida: [scatole.md](scatole.md).

## Solido

Si apre da **Crea → Solido**, oppure da `http://<server>:3025/solido/`: da STL, 3MF o OBJ a STEP con facce vere. La conversione avviene nel browser, non sul server. Guida: [solido.md](solido.md).

## Passare da Smart a Full (e viceversa)

Cambia `FB_EDITION` nello stack e riavvialo. I dati non cambiano.
