# Solido · da STL a STEP e tavola tecnica

*[English version](en/solido.md)*

Solido trasforma una mesh (STL, 3MF o OBJ) in un file **STEP** con facce vere: piani, cilindri, coni, sfere e raccordi, con spigoli esatti. Il pezzo si apre in Fusion, FreeCAD, Onshape, SolidWorks o nello slicer e si lavora come se fosse stato disegnato al CAD: selezioni un foro e leggi il diametro, sposti una faccia, aggiungi uno smusso.

Versione 0.2. Si apre da **Crea → Solido** in FilamentBox (edizioni Lite e Server) o da `solido/index.html`. Interfaccia in italiano e inglese. Tutto avviene nel browser: il file non viene caricato da nessuna parte.

## Come si usa

1. Trascina il file nella pagina (o tocca il riquadro per sceglierlo). La conversione parte da sola.
2. Controlla l'anteprima: ogni colore è un tipo di superficie (grigio piani, blu cilindri, viola coni, arancio sfere, verde raccordi, rosso faccette non riconosciute). **Triangoli** mostra la mesh di partenza.
3. **Scarica STEP**.
4. Per il disegno tecnico: **Tavola tecnica →** (vedi sotto).

## Cosa fa

- Unisce i triangoli complanari in facce piane.
- Riconosce cilindri, coni, sfere e tori (i raccordi) da piccoli gruppi di triangoli vicini e li fa crescere finché la superficie regge; a parità sceglie quella che spiega l'area più grande, poi la più semplice.
- Arrotonda come al CAD: normali e assi paralleli o perpendicolari esatti, raggi e quote alla griglia scelta (0,001 mm di base), angolo dei coni a 0,01°, fori coassiali sullo stesso asse. Solo se il risultato resta nella tolleranza.
- Calcola gli spigoli dalle superfici, non dai triangoli: rette e archi dove esistono, curve B‑spline sulle intersezioni fra superfici curve (per esempio un foro trasversale in una colonna). I vertici sono il punto esatto in cui si incontrano le facce.
- Quello che non riconosce resta a faccette piane: il solido è comunque chiuso. Più corpi nello stesso file diventano più solidi.

Un pezzo meccanico tipico da 9.000 triangoli diventa un solido da circa 30 facce in un secondo; la stessa flangia esportata a 200.000 triangoli dà le stesse 33 facce in circa 4 secondi.

## Tavola tecnica

Dopo la conversione, **Tavola tecnica →** (o la scheda **Tavola**) disegna il pezzo come una messa in tavola di un CAD, usando le superfici riconosciute e non solo i triangoli:

- **Viste**: frontale, dall'alto e laterale con linee nascoste, più l'isometrica nell'angolo libero. Metodo **ISO primo diedro** o **ASME terzo diedro**, con il simbolo nel cartiglio.
- **Fori raggruppati**: «4× Ø6,6 PASSANTE», «Ø8 PROF. 4», con **lamatura** (Ø e profondità) e **svasatura** (Ø e angolo). Un foro interrotto da un foro trasversale resta un foro solo; la punta conica dei fori ciechi non conta nella profondità.
- **Raggi**: «4× R5» per raccordi e arrotondamenti visti di testa; i raccordi fra facce curve vanno in nota («RACCORDI NON QUOTATI R3»).
- **Quote**: ingombri esatti (agganciati ai piani e ai cilindri, non ai vertici della mesh), gradini fra piani paralleli e posizioni dei centri di fori e asole, tutte da un riferimento (spigolo sinistro e inferiore della vista), senza ripetere la stessa quota in due viste.
- **Assi** a tratto e punto lungo i fori visti di fianco e **segni di centro** sui cerchi.
- **Orientamento**: **Scegli la faccia d'appoggio** e clicca nel 3D la faccia che va in basso; poi **Ruota 90°**, **Capovolgi** o «X/Y/Z in alto». Cambia solo la tavola, lo STEP resta com'è.
- **Foglio**: A4, A3, ANSI A, ANSI B o automatico (il più piccolo che non peggiora la scala), mm o pollici, scala ISO automatica (5:1 … 1:10) o scelta. Cartiglio con titolo, numero, materiale, finitura, autore, data, revisione, volume e tolleranze generali **ISO 2768** (f, m, c, v); in pollici la tabella «.XX ±.01 .XXX ±.005». I campi vuoti restano **DA DEFINIRE**.
- **Esporta**: **PDF** in scala reale, **DXF** R12 con layer separati (VISIBILI, NASCOSTE, ASSI, QUOTE, TESTI, CARTIGLIO, CORNICE) e tipi di linea HIDDEN e CENTER, **SVG**, oppure **Disegna con Tratto**, che apre Tratto con la tavola pronta per la penna sulla stampante.

È una bozza: controlla quote e tolleranze prima di usarla in produzione. Le tolleranze geometriche (GD&T) e le viste di dettaglio non ci sono ancora.

## Opzioni

| Opzione | A cosa serve |
|---|---|
| **Tolleranza automatica** | La calcola dal rumore del file. Per scansioni o mesh ritoccate toglila e prova 0,02–0,1 mm. |
| **Spigolo vivo oltre** | Sotto questo angolo due triangoli vicini possono stare sulla stessa superficie curva (35° di base). |
| **Quote arrotondate a** | Griglia per raggi e quote: 0,001 / 0,01 / 0,1 mm o nessun arrotondamento. |
| **Allinea assi e normali** | Rende esatti paralleli e perpendicolari quando l'errore è sotto 0,1°. |

## Limiti

- La mesh deve essere chiusa (stagna). Se non lo è, riparala nello slicer o in un programma di riparazione e riprova.
- Funziona al meglio con STL esportati da un CAD. Superfici libere (forme organiche, scansioni di oggetti morbidi) restano a faccette.
- Su mesh molto grossolane (pochi triangoli per raccordo) qualche zona può restare a faccette: il resto del pezzo viene comunque ricostruito.

## Riferimenti

L'idea di partenza è [mesh2cad](https://github.com/gregfranco/mesh2cad) di Greg Franco (licenza MIT), che fa lo stesso lavoro in Python con OpenCascade e su cui è basato Meshmelt. Solido è riscritto da zero in JavaScript, con un proprio B‑rep e uno scrittore STEP AP214, per girare nel browser anche offline.
