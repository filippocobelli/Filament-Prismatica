# Solido · da STL a STEP

*[English version](en/solido.md)*

Solido trasforma una mesh (STL, 3MF o OBJ) in un file **STEP** con facce vere: piani, cilindri, coni, sfere e raccordi, con spigoli esatti. Il pezzo si apre in Fusion, FreeCAD, Onshape, SolidWorks o nello slicer e si lavora come se fosse stato disegnato al CAD: selezioni un foro e leggi il diametro, sposti una faccia, aggiungi uno smusso.

Versione 0.1. Si apre da **Crea → Solido** in FilamentBox (edizioni Lite e Server) o da `solido/index.html`. Interfaccia in italiano e inglese. Tutto avviene nel browser: il file non viene caricato da nessuna parte.

## Come si usa

1. Trascina il file nella pagina (o tocca il riquadro per sceglierlo). La conversione parte da sola.
2. Controlla l'anteprima: ogni colore è un tipo di superficie (grigio piani, blu cilindri, viola coni, arancio sfere, verde raccordi, rosso faccette non riconosciute). **Triangoli** mostra la mesh di partenza.
3. **Scarica STEP**.

## Cosa fa

- Unisce i triangoli complanari in facce piane.
- Riconosce cilindri, coni, sfere e tori (i raccordi) da piccoli gruppi di triangoli vicini e li fa crescere finché la superficie regge; a parità sceglie quella che spiega l'area più grande, poi la più semplice.
- Arrotonda come al CAD: normali e assi paralleli o perpendicolari esatti, raggi e quote alla griglia scelta (0,001 mm di base), angolo dei coni a 0,01°, fori coassiali sullo stesso asse. Solo se il risultato resta nella tolleranza.
- Calcola gli spigoli dalle superfici, non dai triangoli: rette e archi dove esistono, curve B‑spline sulle intersezioni fra superfici curve (per esempio un foro trasversale in una colonna). I vertici sono il punto esatto in cui si incontrano le facce.
- Quello che non riconosce resta a faccette piane: il solido è comunque chiuso. Più corpi nello stesso file diventano più solidi.

Un pezzo meccanico tipico da 9.000 triangoli diventa un solido da circa 30 facce in un secondo; la stessa flangia esportata a 200.000 triangoli dà le stesse 33 facce in circa 4 secondi.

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
