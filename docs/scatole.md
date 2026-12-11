# Scatole · fustelle su misura

*[English version](en/scatole.md)*

Scatole disegna la **fustella** di una scatola dalle misure interne: il contorno da tagliare e le linee da piegare. La stampi su carta in scala 1:1, la fai disegnare o tagliare dalla stampante con il kit UMTS di [Tratto](tratto.md), oppure la mandi a un laser.

Versione 0.1. Si apre da **Crea → Scatole** in FilamentBox (edizioni Lite e Server) o da `scatole/index.html`. Interfaccia in italiano e inglese.

## Tipi

| Tipo | Com'è | Colla |
|---|---|---|
| **Postale** (FEFCO 0427) | fondo, lati doppi con linguette che si incastrano nel fondo, coperchio a cerniera con alette e linguetta frontale | no |
| **Astuccio** (ECMA A20) | quattro pannelli, coperchio e fondo con linguetta, alette antipolvere, incavo per aprire | una linguetta |
| **Americana** (FEFCO 0201) | la classica scatola da spedizione, quattro alette sopra e sotto | linguetta + nastro |
| **Vassoio + coperchio** | due pezzi: lati lunghi con alette d'angolo, lati corti doppi che le bloccano | no |

Ci sono misure pronte: bobina da 1 kg, bobina da 250 g, ugelli e ricambi, biglietti da visita, regalo.

## Misure e materiale

- Inserisci lo spazio **interno** (lunghezza, larghezza, altezza in mm). Scatole aggiunge lo spessore del materiale e mostra le misure esterne della scatola chiusa.
- Materiali: cartoncino 300 g (0,4 mm), cartoncino 400 g (0,55 mm), cartone microonda (1,5 mm), cartone ondulato (3 mm) o uno spessore a scelta.
- Dal cartone di 1 mm in su, le pieghe dei lati doppi diventano **doppie** (due linee a distanza dello spessore), così l'angolo gira senza strappare.

Nel disegno: **nero = taglio**, **rosso tratteggiato = piega**. Prima di piegare, incidi le pieghe con una punta smussata e un righello.

## File

- **PDF 1:1**: prima pagina con misure, istruzioni di montaggio, legenda, un quadrato di 50 mm per controllare la scala e la mappa delle pagine; poi la fustella divisa in pagine A4, A3 o Letter con 10 mm di sovrapposizione e le croci per unirle. Stampa al 100%.
- **SVG** (in mm, gruppi `taglio` e `piega`) e **DXF** (livelli `TAGLIO` e `PIEGA`) per laser, Cricut, Silhouette e Inkscape.
- **3MF per la taglierina UMTS**, per X1C, P1S, P1P, A1 e A1 mini:
  - **Penna**: per il cartone (e per tutto il resto). Disegna i tagli a linea continua e le pieghe tratteggiate direttamente sul foglio; poi tagli con il cutter. Lo spessore del materiale viene aggiunto allo Z‑offset.
  - **Lama**: per il cartoncino fino a 0,6 mm. Una passata leggera sulle pieghe (mezzo taglio) o pieghe perforate, poi il taglio con il numero di passate della tua taratura.
  - Usa la taratura della penna e della lama salvata in Tratto (Z‑offset, velocità, passate, correzione X/Y). Se non c'è, parte dai valori di base: tara prima in Tratto con Calibrazione → Test pressione.
  - La fustella deve stare nell'area utile del piano (circa 206 × 199 mm sulla P1S): se serve viene ruotata da sola; se è più grande usa il PDF.

## Consigli

- Fai una prima prova su cartoncino: costa poco e controlli le misure.
- Le scatole postali da spedizione si aprono molto: una scatola per bobina da 1 kg è più grande di un A3, quindi PDF su più pagine o laser.
- Sul cartone ondulato piega sempre lungo le onde quando puoi: le pieghe trasversali vengono più pulite se incise due volte.
