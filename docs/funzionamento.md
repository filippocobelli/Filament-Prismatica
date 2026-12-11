# Come funziona FilamentBox

Quello che segue vale per le due edizioni, Lite e Server, salvo dove è indicato.

La barra in basso (a sinistra su computer) ha cinque voci: **Magazzino**, **Stampante**, **Crea**, **Statistiche**, **Impostazioni**.

## Magazzino → Bobine

In alto c'è la **parete delle bobine**: tutte le bobine in una riga, ognuna col suo colore e la percentuale che resta. Tocchi un cerchio per aprire la bobina.

- Le bobine sono raggruppate per materiale (PLA, PETG, ABS, TPU…), con filtri e ricerca per nome, marca o colore.
- Ogni bobina mostra il residuo in grammi e una barra. Lo **stato** si calcola da solo: *disponibile*, *in esaurimento* (sotto il 15% del peso totale) o *vuota*.
- Toccando una bobina apri il dettaglio: modifica, consumo a mano, sigillata/aperta, slot AMS, tag NFC.

## Aggiungere bobine (pulsante +)

- **Manuale**: marca, nome, materiale, colore (nome e tinta), peso totale e residuo, temperature, posizione, sigillata.
- **Barcode**: inquadri il codice a barre della confezione con la fotocamera. FilamentBox cerca il prodotto online (UPCitemdb, Open Food Facts) e prova a riconoscere materiale, colore e peso dal titolo. Con i filamenti non sempre trova qualcosa.
- **Etichetta con Claude AI**: fotografi l'etichetta e Claude compila marca, prodotto, materiale, colore con codice esadecimale, peso e temperature. Prima di salvare controlli e correggi. Serve una chiave API ([claude-api.md](claude-api.md)).
- **Import da fattura**: carichi il PDF di una fattura del Bambu Lab Store. FilamentBox legge ogni riga (prodotto, colore, quantità, prezzo, SKU) e crea una bobina per pezzo. Prima di confermare puoi togliere righe, cambiare quantità e colori, scegliere la posizione e segnarle come sigillate. Se carichi due volte la stessa fattura ti avvisa. Il PDF viene letto nel browser e non viene salvato. Per ora sono riconosciute solo le fatture Bambu Lab.

## Magazzino → Scaffali

Ogni posizione (box, scaffale, cassetto) è disegnata come uno scaffale con le bobine viste di lato: l'altezza del filamento indica quanto ne resta. Con la matita imposti nome, capienza e aspetto (Box, Legno, Ripiano). In testa vedi quante bobine sono sigillate e aperte e se la posizione è piena.

**Sigillata / aperta**: le bobine nuove si possono segnare come sigillate. Diventano aperte da sole al primo consumo o quando le carichi nell'AMS.

## Stampante

- **Server**: la vista mostra i 4 slot letti da Home Assistant (colore, tipo, residuo dell'AMS). Tocchi uno slot per associargli la bobina della libreria. Il consumo a fine stampa va alla bobina associata allo slot usato.
- **Lite**: gli slot li assegni a mano. Non servono per i consumi, ma Prismatica li usa per dirti cosa è già caricato.
- **Collegamenti** (Server): connessione a Home Assistant con i nomi delle entità, AMS Sync, stato del lettore NFC, webhook e YAML per l'automazione di fine stampa. Si apre da solo se Home Assistant non è ancora configurato.

## Consumi

- **A mano** (tutte le edizioni): dettaglio bobina → *Registra una stampa a mano* → grammi e nome della stampa.
- **Automatici** (Server): a fine stampa Home Assistant chiama il webhook con i grammi; FilamentBox li toglie dalla bobina dello slot che era attivo ([home-assistant.md](home-assistant.md)). I consumi senza slot noto finiscono in Statistiche come **da assegnare**.

## Statistiche

Peso totale disponibile, bobine da riordinare, ripartizione per materiale e ultime stampe, con la possibilità di assegnare a una bobina i consumi rimasti senza slot.

## Magazzino → Finite

Quando una bobina è finita, aprila e tocca **Bobina finita** in fondo alla scheda. Sparisce da Bobine, Stampante, Scaffali e dagli strumenti di Crea e passa in **Magazzino → Finite**, dove puoi **ripristinarla** o eliminarla. Se il sistema la dava ancora per piena in parte (consumi non arrivati da Home Assistant, stampe non registrate), quei grammi vengono salvati come **non registrati**.

In **Statistiche → Finite** trovi quante bobine hai finito, i kg consumati, quanto dura in media una bobina, la percentuale di consumo registrato, la spesa e i grafici per mese, materiale, colore e marca. L'archivio è nel backup.

## Tag NFC

- **File OpenTag3D** (tutte le edizioni): dal dettaglio bobina scarichi un file `.bin` nel formato aperto OpenTag3D e lo scrivi su un tag NTAG215 con il telefono (es. NFC Tools Pro → Write Dump).
- **Lettore fisico** (Server): avvicinando una bobina col tag al lettore D1 Mini + PN532, FilamentBox la riconosce; i tag Bambu Lab originali creano la bobina da soli. Il lettore può anche scrivere i tag al posto del telefono ([lettore-nfc.md](lettore-nfc.md)).

## Crea

Gli strumenti che usano le tue bobine e la tua stampante, divisi per tipo di lavoro. I più usati compaiono in alto.

| Gruppo | Strumenti |
|---|---|
| Stampa un oggetto | [Prismatica](prismatica.md), [Strati](strati.md), [QR](qr.md) |
| Disegna e taglia | [Tratto](tratto.md), [Scatole](scatole.md) |
| File e CAD | [Solido](solido.md) |

Se usi FilamentBox solo come inventario, spegni **Mostra «Crea»** in Impostazioni.

## Impostazioni

| Sezione | Lite | Server |
|---|---|---|
| Generale: lingua (italiano o inglese, vale anche negli strumenti), Mostra «Crea», edizione e versione | ✅ | ✅ |
| Claude AI (chiave, modello, test) | ✅ | ✅ |
| Backup dei dati | ✅ | ✅ |
| Supporta il progetto (Ko-fi) | ✅ | ✅ |

Home Assistant, lettore NFC e webhook stanno in **Stampante → Collegamenti**.
