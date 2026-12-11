# Scatole · custom dielines

*[Versione italiana](../scatole.md)*

Scatole draws the **dieline** of a box from its inside size: the outline to cut and the lines to crease. Print it on paper at 1:1, let the printer draw or cut it with [Tratto](tratto.md)'s UMTS kit, or send it to a laser.

Version 0.1. Open it from **Crea → Scatole** in FilamentBox (Lite and Server editions) or from `scatole/index.html`. Interface in Italian and English.

## Styles

| Style | What it is | Glue |
|---|---|---|
| **Mailer** (FEFCO 0427) | base, double sides with tabs locking into the base, hinged lid with flaps and front tuck | no |
| **Tuck box** (ECMA A20) | four panels, lid and bottom with tucks, dust flaps, thumb notch | one tab |
| **Shipping box** (FEFCO 0201) | the classic regular slotted carton, four flaps top and bottom | tab + tape |
| **Tray + lid** | two pieces: long sides with corner flaps, double short sides that lock them | no |

Ready-made sizes: 1 kg spool, 250 g spool, nozzles and spares, business cards, gift.

## Size and material

- Enter the **inside** space (length, width, height in mm). Scatole adds the material thickness and shows the outside size of the closed box.
- Materials: 300 gsm card (0.4 mm), 400 gsm card (0.55 mm), E‑flute (1.5 mm), B‑flute (3 mm) or your own thickness.
- From 1 mm board upwards the creases of double walls become **double** (two lines one thickness apart), so the corner turns without tearing.

In the drawing: **black = cut**, **dashed red = crease**. Score the creases with a blunt tip and a ruler before folding.

## Files

- **1:1 PDF**: a first page with sizes, assembly steps, legend, a 50 mm square to check the scale and a page map; then the dieline split into A4, A3 or Letter pages with 10 mm overlap and crosses to join them. Print at 100%.
- **SVG** (mm, groups `taglio` and `piega`) and **DXF** (layers `TAGLIO` and `PIEGA`) for lasers, Cricut, Silhouette and Inkscape.
- **3MF for the UMTS cutter**, for X1C, P1S, P1P, A1 and A1 mini:
  - **Pen**: for board (and everything else). It draws cuts as solid lines and creases dashed right on the sheet; then you cut with a knife. The material thickness is added to the Z‑offset.
  - **Blade**: for card up to 0.6 mm. A light pass on the creases (half cut) or perforated creases, then the cut with the number of passes of your calibration.
  - It uses the pen and blade calibration saved in Tratto (Z‑offset, speed, passes, X/Y correction). Without one it starts from the base values: calibrate first in Tratto with Calibration → Pressure test.
  - The dieline must fit the usable bed area (about 206 × 199 mm on the P1S): it is rotated automatically if needed; if it is bigger, use the PDF.
