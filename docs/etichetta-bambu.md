# Etichetta Bambu per Flipper Zero

Dal dettaglio di una bobina, **🐬 Etichetta Bambu per Flipper Zero** prepara un'etichetta RFID che l'AMS riconosce come filamento Bambu. La bobina compare così nell'app Bambu (colore e materiale nello slot) senza modalità LAN.

## Come funziona

Le etichette Bambu sono firmate: non si possono creare con dati propri. Si può solo **copiare un'etichetta originale**, compreso il suo UID, su un tag "magico" che permette di riscriverlo. FilamentBox:

1. propone il **materiale Bambu** più vicino a quello della bobina (PLA+ → PLA Tough, PETG → PETG HF, Silk → PLA Silk…), modificabile;
2. mette per primi i **colori Bambu più vicini** al colore della bobina;
3. mostra temperature, piatto e peso scritti nell'etichetta: l'AMS userà quelli e il profilo Bambu, non i dati della tua bobina;
4. sceglie un **UID non già usato** da un'altra bobina (due tag uguali nell'AMS si confonderebbero) e lo ricorda nella bobina;
5. scarica il file **.nfc** per il Flipper Zero.

Le copie vengono dalla raccolta pubblica [Bambu-Lab-RFID-Library](https://github.com/queengooborg/Bambu-Lab-RFID-Library) (GPL-3.0), scaricata da GitHub al momento dell'uso a una versione fissata. FilamentBox non la contiene. Serve la connessione a internet.

## Scrivere il tag con il Flipper

1. Usa tag **Gen 4 FUID** o **Gen 4 «Ultimate»** (MIFARE Classic 1K, UID da 4 byte, 13,56 MHz). Secondo la [guida del Bambu Research Group](https://github.com/queengooborg/Bambu-Lab-RFID-Tag-Guide/blob/main/docs/WriteTags.md) i **Gen 2 CUID** con l'AMS non funzionano più bene (l'AMS può rovinarli), i **Gen 1** vengono rifiutati e gli **UFUID** il Flipper non li sa sigillare.
2. Copia il file nella cartella `nfc` della scheda SD del Flipper (qFlipper o app Flipper sul telefono).
3. Sul Flipper: **Apps → NFC → NFC Magic → Check Magic Tag** con il tag vuoto sul retro, poi **More → Write** e scegli il file. Il FUID si blocca dopo la prima scrittura.
4. Controlla con **NFC → Read**: l'UID deve essere quello mostrato da FilamentBox. Poi incolla il tag sulla bobina e caricala nell'AMS.

**Da provare con un tag vero**: la scrittura dal Flipper su FUID non è ancora verificata.

## Limiti

- Il colore deve essere uno di quelli Bambu della raccolta; il materiale e le temperature sono quelli dell'etichetta copiata.
- Funziona finché Bambu non cambia il firmware dell'AMS.
- Il lettore PN532 di FilamentBox legge già le etichette Bambu; scriverle direttamente con il PN532 è da valutare.
