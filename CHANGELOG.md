# Storico delle versioni

## FilamentBox 3.2.0

- **Etichetta Bambu per Flipper Zero** nel dettaglio di una bobina: propone il materiale e il colore Bambu più vicini, mostra le temperature dell'etichetta, sceglie un UID non già usato e scarica il file .nfc da scrivere con il Flipper su un tag Gen 4 FUID. L'AMS riconosce la bobina come filamento Bambu e la mostra nell'app senza modalità LAN. Le copie arrivano dalla raccolta pubblica Bambu-Lab-RFID-Library, scaricata da GitHub (non inclusa).

## FilamentBox 3.1.0

- **Solido 0.2 · Tavola tecnica**: dal solido riconosciuto una messa in tavola come al CAD. Viste frontale, dall'alto, laterale (linee nascoste) e isometrica, metodo ISO primo diedro o ASME terzo diedro; fori raggruppati con passante, profondità, lamatura e svasatura; raggi; gradini e posizioni dei fori da un riferimento; assi e segni di centro; ingombri agganciati alle superfici vere.
- Orientamento con un clic sulla faccia d'appoggio nel 3D, poi Ruota 90°, Capovolgi, X/Y/Z in alto.
- Fogli A4, A3, ANSI A e B (o automatico), mm o pollici, scala ISO automatica; cartiglio con tolleranze generali ISO 2768 e campi «DA DEFINIRE».
- Esportazione PDF in scala reale, DXF R12 a layer (visibili, nascoste, assi, quote, testi, cartiglio, cornice), SVG e **Disegna con Tratto**.
- Solido riconosce anche la punta conica dei fori ciechi (prima quella zona restava a faccette).
- **Tratto 0.9.1**: apre la tavola mandata da Solido; testo a tratto con il simbolo ±.

## FilamentBox 3.0.1

- **Stampe registrate più volte**: Home Assistant rimanda la fine stampa quando la stampante si riconnette, e la stessa stampa finiva nell'elenco 5–10 volte (con i grammi tolti più volte se lo slot era associato). Ora il server la registra una volta sola e l'automazione generata parte solo da `running` a `finish`.
- **Stampe recenti**: le ripetizioni diventano una riga sola con «×N» e il tasto «Tieni una, elimina le altre», che restituisce i grammi alle bobine. Ogni stampa si può eliminare.
- Avviso in Statistiche quando nessuno slot AMS è associato a una bobina; sotto ogni slot libero, la bobina più simile da associare con un tocco.
- Il conteggio «Stampe registrate» mostra il totale vero (prima si fermava a 50); lo slot letto durante la stampa non viene più chiamato «external».
- Parete delle bobine ordinata per colore; stesso disegno della bobina nelle schede e nel dettaglio; slot della stampante nelle schede salvato appena lo scegli, senza tasto «Salva».

## FilamentBox 3.0.0

Nuova organizzazione, nuova grafica, due edizioni.

- **Due edizioni**: Lite (nel browser) e Server. Smart e Full diventano una sola edizione Server con tutti gli strumenti; chi vuole solo l'inventario spegne «Mostra Crea» in Impostazioni. `FB_EDITION=smart` continua a funzionare e parte con Crea nascosto. Un solo `docker-compose.yml`.
- **Barra a cinque voci**: Magazzino (schede Bobine, Scaffali, Finite), Stampante (AMS e Collegamenti con Home Assistant, lettore NFC e webhook), Crea, Statistiche, Impostazioni. Su computer diventa una barra laterale.
- **Crea è una pagina**: strumenti divisi in *Stampa un oggetto* (Prismatica, Strati, QR), *Disegna e taglia* (Tratto, Scatole) e *File e CAD* (Solido), con gli ultimi usati in alto. Tornando da uno strumento si riapre la pagina da cui eri partito.
- **Grafica nei colori del marchio** (verde bosco, carta, ottone) al posto del blu; caratteri di sistema, quindi niente più font scaricati da internet.
- **Parete delle bobine**: tutte le bobine in una riga, ognuna col suo colore e l'anello di filamento che si assottiglia man mano che si consuma.
- **Italiano o inglese per tutta l'app**: prima l'interfaccia mescolava le due lingue. La scelta in Impostazioni vale anche negli strumenti.
- Statistiche e Finite con le stesse schede del Magazzino; i testi che rimandavano a «Settings» ora indicano dove sono davvero le cose.

## FilamentBox 2.6.0 · Solido 0.1

Nuova voce **Solido** in «Crea»: da STL, 3MF o OBJ a un file **STEP** con facce vere, come se il pezzo fosse stato disegnato al CAD.

- Riconosce piani, cilindri, coni, sfere e raccordi (tori); un pezzo da 9.000 o da 200.000 triangoli diventa un solido da poche decine di facce.
- Arrotonda raggi, quote, angoli dei coni e assi (paralleli e perpendicolari esatti) quando restano nella tolleranza.
- Spigoli esatti: rette e archi dove possibile, curve B‑spline sulle intersezioni fra superfici curve (es. foro trasversale in una colonna).
- Quello che non riconosce resta a faccette piane: il solido è sempre chiuso. Più corpi nello stesso file diventano più solidi.
- Tolleranza automatica dal rumore del file (o a mano, per scansioni e mesh ritoccate), angolo degli spigoli vivi, arrotondamento delle quote.
- Anteprima 3D colorata per tipo di superficie e vista dei triangoli originali; tutto nel browser (in un worker), anche offline.
- Provato con OpenCascade su pezzi di prova a tre risoluzioni: solidi validi, nessuno spigolo libero, volume uguale al pezzo originale.
- Idea di partenza: mesh2cad (MIT), riscritto da zero in JavaScript. Inclusa nelle edizioni Lite e Full, interfaccia in italiano e inglese.

## FilamentBox 2.5.0 · Scatole 0.1

Nuova voce **Scatole** in «Crea»: fustelle su misura da stampare, piegare e tagliare.

- Quattro tipi: postale (FEFCO 0427, a incastro), astuccio con linguette (ECMA A20), americana (FEFCO 0201), vassoio con coperchio (due pezzi a incastro).
- Misure interne con lo spessore del materiale aggiunto da solo; cartoncino, cartone microonda, cartone ondulato o spessore a scelta; pieghe doppie sul cartone spesso.
- Misure pronte (bobina 1 kg e 250 g, ugelli e ricambi, biglietti da visita, regalo), anteprima della fustella e della scatola chiusa.
- PDF in scala 1:1 su pagine A4, A3 o Letter con sovrapposizione e croci di allineamento, istruzioni di montaggio e quadrato di controllo; SVG e DXF con tagli e pieghe separati.
- 3MF per la taglierina UMTS: **penna** che disegna la fustella sul cartone (spessore aggiunto allo Z‑offset) oppure **lama** che incide le pieghe e taglia il cartoncino; usa la taratura salvata in Tratto.
- Inclusa nelle edizioni Lite e Full, interfaccia in italiano e inglese.

## FilamentBox 2.4.0

**Bobine finite.** Nella scheda di ogni bobina c'è il tasto **Bobina finita**: la toglie da inventario, AMS e strumenti e la sposta nell'archivio. Serve anche quando il sistema non ha registrato tutti i consumi: i grammi che risultavano ancora sulla bobina vengono contati come «non registrati».

- In Statistics, scheda **Finite**: bobine finite, kg consumati, giorni medi di durata, percentuale di consumo registrato, grammi non registrati e spesa (se la bobina ha il prezzo da fattura).
- Grafici: consumo per mese (ultimi 12), per materiale, per colore e per marca.
- Archivio con data, giorni di utilizzo, numero di stampe e grammi non registrati di ogni bobina; **Ripristina** la rimette in inventario, **Elimina** la toglie dall'archivio.
- L'archivio è incluso nel backup e nel ripristino; funziona anche nella Lite.

## FilamentBox 2.3.1

Barra in basso più corta: Prismatica, Tratto, Strati e QR sono raccolti nella voce **Crea**, che apre un pannello con i quattro strumenti e una riga di descrizione. Restano Home, AMS, Scaffali, Statistics, Crea e Settings. Nell'edizione Smart, senza strumenti, la voce Crea non compare.

## FilamentBox 2.3.0 · QR 0.1 · Strati 0.1.1

Nuova voce **QR**: piastrine e portachiavi con un QR code, da stampare in due colori.

- Contenuto: link o testo qualsiasi, oppure una rete Wi‑Fi (il telefono si collega senza digitare la password). Correzione d'errore da L a H.
- Colore del QR e dello sfondo liberi o presi dalle bobine di FilamentBox (flessibili esclusi); testo facoltativo sotto il QR con i caratteri di Strati.
- **Piastrina** o **portachiavi** con occhiello; QR **in rilievo** (un cambio, anche a mano) oppure **a filo**, stampato a faccia in giù (liscio, serve l'AMS).
- **Supporti da tavolo**: cubo con faccia dritta o cuneo tagliato a 45° o 30°, come pezzo a parte con un dentino su cui appoggiare la piastrina.
- **Tasca NFC** per tag da 25 mm chiusa dentro la piastrina, con pausa alla quota giusta per inserire il tag.
- Verifica di lettura con un lettore QR vero sull'anteprima, controllo della dimensione dei moduli, del contrasto e del piatto; grammi stimati.
- 3MF per Bambu Studio e Orca (X1C, P1S, P1P, A1, A1 mini) con cambio colore e pause già impostati; ZIP con il supporto; PNG del QR.
- Inclusa nelle edizioni Lite e Full, interfaccia in italiano e inglese.

Strati 0.1.1: la pulizia dei pixel che si toccano solo in diagonale si ripete finché serve, così le mesh restano sempre chiuse.

## FilamentBox 2.2.0 · Strati 0.1

Nuova voce **Strati**: lettere a colori in rilievo con un'illustrazione dentro ogni lettera, come le scritte multicolore che girano sui social.

- Testo su una o più righe, cinque caratteri da insegna inclusi (Luckiest Guy, Bangers, Anton, Bowlby One, Titan One) più Arial Black.
- **Lettere unite** (una scritta sola grande quanto il piatto, con spaziatura, interlinea e ingrossamento per farle toccare) oppure **lettere separate** (una per piatto, alte fino a ≈ 240 mm).
- Un'illustrazione per lettera, con zoom e spostamento, oppure un'immagine sola ritagliata da tutta la scritta.
- Da 2 a 6 colori presi dalle immagini o dalle bobine di FilamentBox, nell'ordine di altezza che scegli; bordo in cima attorno a ogni lettera (anche dove si sovrappongono) e pulizia dei dettagli troppo piccoli.
- 3MF per Bambu Studio e Orca con filamenti e cambi di colore per strato già impostati: automatici con l'AMS o con pause per cambiarli a mano. Con le lettere separate uno ZIP con un 3MF per lettera.
- Anteprima a colori e in rilievo, riepilogo con grammi stimati per colore, controlli (piatto, pezzi staccati, spessori).
- Inclusa nelle edizioni Lite e Full, interfaccia in italiano e inglese.

## FilamentBox 2.1.11

Il badge in alto mostra subito la versione e l'edizione vere: prima restava su «v2.0.4» finché non si caricavano le impostazioni Claude (lo si vedeva soprattutto nella Lite).

## FilamentBox 2.1.10 · Tratto 0.9

- **Più stampanti**: oltre alla P1S, profili per X1 Carbon e P1P (stessa testina, valori di Falu per UMTS) e per A1 e A1 mini (da verificare: Z‑offset da misurare, area esclusa prudenziale). Ogni 3MF usa il profilo ufficiale di Orca di quella stampante; Tratto toglie solo lo spurgo. Taratura e correzione X/Y si salvano per stampante.
- Si resta su **Orca Slicer**, e Tratto spiega perché: sequenza di avvio ufficiale per ogni modello, Z‑offset, pause vere, anteprima del percorso reale.
- **Unisci tratti vicini**: estremi a meno di 0,3 mm diventano un tratto solo (meno alzate di penna, niente puntini).
- **Simulatore** animato del disegno: play/pausa, velocità, barra, posizione e penna su/giù.
- **Controlli** prima del file: area, spurgo tolto, Z‑hop, Z‑offset, limiti della stampante, temperature, pause, tratti troppo corti. Un errore blocca il download.
- **SVG**: elenco degli elementi che non verranno disegnati (testi, immagini, cloni, ritagli, maschere, filtri); le forme dentro `defs`, ritagli e maschere non vengono più disegnate.
- **Profili salvati** per ogni penna e calibrazione **Quadrato 20 mm**.
- Guida **Serve la modalità LAN?** nell'app e in `docs/tratto-lan.md`: scheda microSD (nessuna modifica) oppure Solo LAN + Modalità sviluppatore, tempi e cosa si perde.

## FilamentBox 2.1.9 · Tratto 0.8.2

- Mappe: la ricerca preferisce la città al comune o alla provincia omonimi (es. «Brescia»); in montagna il passo delle curve di livello sale da solo per non superare circa 30 curve, e il gruppo mostra il passo usato.

## FilamentBox 2.1.8 · Tratto 0.8.1

- Mappe: richiesta a OpenStreetMap più leggera e inviata a tre server Overpass insieme (vince il primo che risponde); niente cerchietti di rumore nelle curve di livello. Provato dal vivo con Edimburgo.

## FilamentBox 2.1.7 · Tratto 0.8

- Tratto: nuova sorgente **Mappa**. Piantine di città in stile poster da OpenStreetMap (strade, ferrovie, acqua, edifici) con curve di livello dai Terrain Tiles, titolo, paese e coordinate. Tre penne: curve di livello, acqua, strade e testo.
- Guida (italiano e inglese), sito e crediti aggiornati.

## FilamentBox 2.1.6 · Tratto 0.7

- Tratto, idee da blog.zsa.io e michellechandra.com: generativo **Eco** (linea ripetuta a passo costante o contorni concentrici), stile immagine **Schizzo** (segmenti corti alla DrawingBot), **spirografo regolabile** (denti della ruota, distanza della penna).
- Nuovi **effetti** nel passo 4: **effetto a mano** (tremolio) e **copia sfalsata** con un'altra penna, come una stampa fuori registro.
- Guida (italiano e inglese) e sito aggiornati.

## FilamentBox 2.1.5 · Tratto 0.6

- Tratto: 9 nuovi disegni generativi presi dai classici della plotter art: **Schotter** (omaggio a Georg Nees), **Rosone**, **Tunnel**, **Nastri**, **Bolle**, **Op‑art**, **Automi cellulari**, **Albero**, **Girasole**. Ognuno con i suoi cursori e diviso tra più penne se vuoi.
- Nuovo stile da immagine **Puntinato** (stippling).
- Guida (italiano e inglese) e sito aggiornati.

## FilamentBox 2.1.4 · Tratto 0.5

- Tratto: **disegni a più colori con più penne**. Immagine: «Penne (colori)» da 2 a 6 divide l'immagine nei suoi colori principali, un gruppo per colore con lo stile scelto; i colori si cambiano per farli uguali ai pennarelli, ordine dal più chiaro al più scuro. Generativo: linee divise tra le penne a fasce, ad anelli, a caso o a turno. Una pausa di cambio penna per colore.
- Guida (italiano e inglese) e sito aggiornati.

## FilamentBox 2.1.3 · Tratto 0.4

- Tratto in **inglese**: tutta l'interfaccia, le guide, i nomi dei gruppi e delle parti nel 3MF, i nomi dei file e i testi delle tavole tecniche (cartiglio, viste). Lingua del browser, pulsante **EN / IT** nell'intestazione o `?lang=en` / `?lang=it`.
- Guida di Tratto in inglese: [docs/en/tratto.md](docs/en/tratto.md).
- Sito: la scheda di Tratto cita tavole tecniche e lingue; «Open Tratto» apre l'interfaccia inglese, «Apri Tratto» quella italiana.

## FilamentBox 2.1.2 · Tratto 0.3

- Sito: il titolo del progetto diventa **Filament-Prismatica · Tratto** (pagina del progetto e scheda su lab.cobelli.uk).

## FilamentBox 2.1.1 · Tratto 0.3

- Tratto: nuova sorgente **Tavola tecnica**. *Da foto*: sagoma, dettagli interni e quote automatiche in scala dall'altezza reale, fino a tre viste. *Da STL/3MF*: viste frontale, dall'alto e laterale (metodo europeo o americano), isometrica, linee nascoste tratteggiate e quote d'ingombro.
- Cornice con riferimenti di zona, cartiglio (titolo, materiale, scala, autore, data) e carta millimetrata facoltativa, con testo a tratto singolo (font Hershey) adatto al plotter.

## FilamentBox 2.1.0 · Prismatica 1.13 · Tratto 0.2

- Nuova voce **Tratto** nella barra in basso (edizioni Full e Lite): usa una Bambu Lab P1S come plotter a penna o da taglio con il kit UMTS. Da immagine, SVG, disegni generativi, adesivi (disegno + taglio) e file di calibrazione crea un 3MF per Orca Slicer con il profilo UMTS e le pause per montare, cambiare e togliere il modulo. Guida: [docs/tratto.md](docs/tratto.md).
- Il server serve Tratto su `/tratto/` (non nell'edizione Smart, come Prismatica).
- Tratto mostra la versione della suite («v0.2 · FilamentBox 2.1.0») e il pulsante «← FilamentBox».

## FilamentBox 2.0.10 · Prismatica 1.13

- I filamenti flessibili (TPU, TPE e simili) non vengono più proposti per i colori, né dall'inventario né dal catalogo.
- L'elenco dei filamenti di ogni colore mostra il pallino del colore accanto a ogni nome, con materiale, grammi rimasti o 🛒, e una casella di ricerca.

## FilamentBox 2.0.9 · Prismatica 1.12

- Il colore di ogni pezzo si decide su 25 punti distribuiti su tutto il triangolo (prima 7 vicino al centro): niente più pezzi scuri sparsi lungo i contorni sottili.
- Nuova opzione **Linee sottili**: *Togli* (predefinita, ogni pezzo prende il colore che occupa più spazio, i contorni più fini di un pezzo spariscono) oppure *Rinforza* (il colore più scuro diventa un contorno continuo, largo un pezzo, ovunque la linea passi).

## FilamentBox 2.0.8 · Prismatica 1.11

- Switch **Libreria completa** in Prismatica: oltre ai tuoi filamenti usa il catalogo Bambu Lab di tutti i materiali (PLA, PETG, ABS, ASA, PC, PA, TPU; esclusi supporti, multicolore, traslucidi e fosforescenti), per una gamma di colori più ampia. I filamenti da comprare sono segnati con 🛒; a parità di resa Prismatica preferisce quelli che hai e le finiture normali.
- Scelta dei filamenti per gruppi di colore dell'immagine: una zona piccola ma distinta non viene più sacrificata per due sfumature dello stesso colore, e un colore che non serve viene lasciato fuori invece di finire con 0 pezzi.
- Il color mixing combina solo filamenti che hai e dello stesso materiale.
- Il pulsante «← FilamentBox» porta sempre alla cartella di FilamentBox.

## FilamentBox 2.0.7 · Prismatica 1.10

Versioni allineate: Prismatica mostra anche la versione di FilamentBox in cui è inclusa («v1.10 · FilamentBox 2.0.7»), e la pagina del progetto mostra entrambe («v2.0.7 · Prismatica 1.10»).

## FilamentBox 2.0.6 · Prismatica 1.9

Immagini rese più fedeli: le parti trasparenti (PNG, WebP) prendono un colore di sfondo a scelta invece di diventare nere; lo sfondo a scacchi disegnato nell'immagine (finta trasparenza) viene riconosciuto e tolto; a ogni immagine nuova Prismatica imposta da sola il numero di colori che servono e lo indica sotto il cursore; il ridimensionamento dell'immagine è più morbido.

## FilamentBox 2.0.5 · Prismatica 1.8

Sincronizzazione di Prismatica con FilamentBox più robusta: l'inventario si ricontrolla ogni 15 secondi anche quando gli eventi in tempo reale sono attivi (utile dietro proxy o tunnel che trattengono lo stream SSE), la connessione agli eventi si riapre da sola se cade e l'inventario si aggiorna appena torni sulla finestra.

## FilamentBox 2.0.4 · Prismatica 1.7

Link Ko-fi per le donazioni: sezione «Supporta il progetto» in Settings, pulsante in Prismatica, pagina del progetto, README e pulsante Sponsor di GitHub (`.github/FUNDING.yml`).

## FilamentBox 2.0.3

Aggiunto il firmware del lettore NFC (`nfc-reader/`, v1.1: indirizzo del server in una sola costante, versione stampata all'avvio) e la guida completa con collegamenti, librerie e LED.

## FilamentBox 2.0.2

Pagina del progetto in italiano e inglese (`site/`, pubblicata con GitHub Pages insieme all'app in `/app/`), licenza MIT. Nessuna modifica al funzionamento.

## FilamentBox 2.0.1

Prima versione pubblica nel repository Filament-Prismatica: documentazione aggiornata, nessuna modifica al funzionamento.

## FilamentBox 2.0.0 · Prismatica 1.6

- **Tre edizioni**: Lite (senza server, dati nel browser, con Prismatica), Smart (server + Home Assistant + lettore NFC) e Full (tutto). Stessa interfaccia: `edition.js` dice cosa mostrare.
- **Lite**: API locale nel browser (`local-api.js`), funziona da file e offline, installabile come app da GitHub Pages; Prismatica con three.js incluso e aggiornamenti tra schede.
- **Claude AI in Settings**: chiave, modello e test in tutte le edizioni; sul server anche con `ANTHROPIC_API_KEY` / `ANTHROPIC_MODEL`. Modello visibile accanto alla versione.
- **Backup e ripristino JSON** in tutte le edizioni.
- **Home Assistant**: entità configurabili da Settings; il YAML del webhook usa l'indirizzo reale del server e le tue entità; salvare la configurazione non cancella più il token se il campo è vuoto.
- Percorsi relativi, icone e manifest per l'installazione come app, scanner barcode ZXing incluso.
- Rimossi dal codice indirizzi IP e riferimenti personali.

## 1.7.0
Import di bobine in blocco da fattura Bambu Lab (PDF letto nel browser con pdf.js, colori da tabella Bambu), avviso per fatture già importate.

## 1.6.1
Prismatica 1.5: dima A4/A3/Letter con fascia di sovrapposizione e crocini, mappa dei fogli, risparmio inchiostro.

## 1.6.0
Prismatica servita su `/prismatica/`; eventi in tempo reale su `/api/events`.

## 1.5.1
Consumi: il server ricorda lo slot attivo durante la stampa; niente più bobina scelta a caso; webhook duplicati ignorati.

## 1.5.0
Vista Scaffali; bobine sigillate/aperte.

## 1.4.0
Lettore NFC fisico (heartbeat, coda di scrittura), sincronizzazione pesi da Home Assistant.

## Prismatica
- **1.7**: link Ko-fi.
- **1.6**: supporto edizione Lite, link a FilamentBox, testi senza riferimenti personali.
- **1.5**: dima con sovrapposizione e crocini, mappa dei fogli, carta A4/A3/Letter, risparmio inchiostro.
- **1.4**: integrazione con FilamentBox (inventario, eventi in tempo reale, slot AMS nei mix).
- **1.3**: color mixing Bambu per colore, con stima dello spurgo.
- **1.2**: inventario aggiornato in tempo reale.
- **1.1**: palette dai filamenti disponibili.
- **1.0**: prima versione.
