# Tratto

*[Versione italiana](../tratto.md)*

Tratto turns a Bambu Lab **X1 Carbon, P1S, P1P, A1 or A1 mini** into a **pen plotter** or a **cutting plotter** with Falu's **UMTS** kit ([MakerWorld 2029113](https://makerworld.com/models/2029113)). From an image, an SVG or a generative drawing it builds a **3MF for Orca Slicer** with all the kit settings and the pauses to mount and remove the module.

Version 0.9.1. It is included in the **Server** and **Lite** editions (**Create** (Crea) → **Tratto** in the bottom bar). It also works on its own: it is a single HTML file, no server needed.

## Language

The interface is in Italian and English. Tratto follows the browser language; the **EN / IT** button in the header switches it, and `?lang=en` or `?lang=it` in the address forces it. The choice is saved in the browser. Group names, part names in the 3MF, file names and the text on technical drawings (title block, view names) follow the chosen language.

## The flow, in six steps

1. **Printer and tool**: pick the printer (X1C, P1S, P1P; A1 and A1 mini unverified, see below), then Stabilo point 88, POSCA, cutting blade or a custom pen. For each one: how to mount it, Z‑offset, speed, Z‑hop, acceleration and passes. Values are saved in the browser, tool by tool and printer by printer. With **Saved profiles** you name a pen’s calibration (Z‑offset, speed, Z‑hop, acceleration, width, passes and X/Y correction) and get it back when you mount it again.
2. **Sheet**: a diagram of the plate with the UMTS profile's excluded area and the usable area (≈ 206 × 199 mm on X1/P1). On X1/P1 the sheet goes **29 mm from the right wall** and **41 mm from the rear wall**; on the A1 printers the bed moves, so the sheet is cut so it does not overhang and taped on all four sides. An X/Y correction shifts every file if the line lands in the wrong spot.
3. **Drawing**:
   - *Image*: cross‑hatching, contours (isolines), line art (skeleton), waves, spiral, single continuous line (TSP), stippling, sketch (short segments, DrawingBot style).
   - *Generative*: flow field, topography, ridges, Truchet, spirograph, harmonograph, moiré, maze, Schotter (a tribute to Georg Nees), rosette, tunnel, ribbons, bubbles, op‑art, cellular automata, tree, sunflower, echo (one line repeated at a constant spacing, open or as concentric outlines). The spirograph also has sliders for the wheel teeth and the pen distance. «🎲 Variation» changes the seed, «✨ Random» changes the style too.
   - *SVG*: each stroke colour becomes a group (one pen); solid shapes can be filled with hatching. Below the file Tratto lists what will not be drawn (texts, images, “use” clones, clip paths, masks, filters) and how to fix it.
   - *Stickers ✂*: from the subject (a transparent PNG works best) a pen **drawing** file and a **cut** file with the outline and the chosen margin; or grids of circles and rectangles for labels.
   - *Map*: a city map from OpenStreetMap (see below).
   - *Technical drawing*: a dimensioned drawing with border, title block and, if you like, graph paper (see below).
   - *Calibration*: usable‑area frame with ticks every 10 mm, pressure test with a pause at every pass, dry run.
4. **Colours**: each group is a pen change, with name, colour and number of passes.
5. **File**: summary of layers and pauses, download of the 3MF (and of the SVG).
6. **Printing**: the sequence to follow and common problems.

## Printers

| Printer | Status | Usable area | Sheet |
|---|---|---|---|
| X1 Carbon, P1S, P1P | Falu’s values for UMTS | ≈ 206 × 199 mm | A4, 29 mm from the right and 41 mm from the back |
| A1 | unverified | ≈ 206 × 235 mm | A4 cut to 210 × 250 mm, centred |
| A1 mini | unverified | ≈ 157 × 163 mm | 172 × 176 mm, centred |

X1C, P1S and P1P share the same toolhead: the Z‑offset (+17 mm Stabilo, +20 mm POSCA) and the excluded area published by Falu apply. UMTS has a version for the A1 toolhead, but Falu publishes no Z‑offset or excluded area for the A1 and A1 mini: you measure the Z‑offset (nozzle on the bed, then raise Z until the tool touches) and Tratto’s area is a cautious estimate. Before drawing, run **Calibration → Area frame** without a pen. When sending from Orca to an A1, also turn off bed levelling: the hot nozzle would touch the sheet.

Each 3MF uses Orca’s official profile for that printer (`printers-base.json`, rebuilt with `tratto/src/mkbase.py`). Tratto only removes the purge: the line at the front of the plate on X1/P1, the test lines on the A1 printers.

### Why always Orca Slicer

- Each model has its own start sequence (homing, checks, heating) that the firmware expects: Orca builds it from the official profile, always up to date.
- Orca has a **Z‑offset** in the printer profile, the trick UMTS relies on; Bambu Studio lacks it.
- The pauses to mount the module and change pen become real printer pauses.
- Orca’s preview shows the real path with pen lifts. Tratto’s simulator shows an approximate order; Orca decides the exact one.
- The output is a normal `.gcode.3mf` the printer accepts over LAN or from a microSD card.

## Tools to avoid mistakes

- **Join nearby strokes** (step 4, Effects): two strokes whose ends are less than 0.3 mm apart become one. The pen lifts less and leaves no dots where it lands again. 0 turns it off.
- **Simulator** (“▶ simulate” on the preview): replays the drawing with play/pause, speed (1×–100×) and a scrub bar. It shows position, pen up/down, group and pass. The order is Tratto’s; Orca decides the final one and shows it in its preview.
- **Checks** (step 5): usable area, purge really removed from the start sequence, enough Z‑hop, plausible Z‑offset, speed and acceleration within the printer limits, temperatures, pauses in the right place, strokes so short they become dots. An error blocks the download.
- **20 mm square** (Calibration): a square with a cross in the middle. If the sides are not 20 mm the pen wobbles in its holder; if the cross is off, correct X/Y; if the line is uneven, adjust the Z‑offset. Then save the pen in the profiles.

## Maps

Search for a city or an address: Tratto downloads streets, railways, rivers and lakes from **OpenStreetMap** and elevation from the **Terrain Tiles** (Mapzen, AWS Open Data), then draws the map with title, country and coordinates underneath, poster style.

- **Area width** from 0.3 to 8 km; when you change it the data is downloaded again on its own.
- Layers: streets (main roads thicker, with two extra strokes alongside), service roads and footpaths, railways and trams, water, contour lines (interval in metres; in the mountains it rises on its own to stay around 30 lines at most), buildings, border, title and coordinates.
- Three pens, each with its own pause: **contour lines** (orange), **water** (blue), **streets and text** (black). Colours can be changed in step 4.
- Title and subtitle can be rewritten; bottom right there is the «(C) OpenStreetMap contributors» attribution required by the ODbL licence.
- Internet is needed: search uses Nominatim, data comes from Overpass. If elevation doesn't arrive, the map comes out without contour lines.

## Effects

In step 4, for any drawing:

- **Hand‑drawn effect**: lines wobble slightly, as if drawn by hand (0–3 mm).
- **Offset copy**: the same drawing traced again by another pen, shifted a little in X and Y, like a misregistered print. It is one more group, with its own pen‑change pause.

Blade cuts are left untouched.

## More colours, more pens

Each pen is a group: the file has a pause before each one to change marker, and the sheet doesn't move, so the colours line up.

- *Image*: with «Pens (colours)» from 2 to 6 Tratto splits the image into its main colours (white stays paper) and draws each colour in the chosen style: hatching, contours, line art, waves, spiral, single line or stippling. Each colour can be changed to match the marker you have: areas go to the pen with the closest colour. «↺ Colours from the image» goes back to the colours taken from the image. The order is from the lightest colour to the darkest.
- *Generative*: with «Pens (colours)» from 2 to 6 the lines are split between the pens in horizontal bands, vertical bands, rings from the centre, at random or in turn. Colours are chosen in step 4.
- *SVG*: each stroke colour is already a pen.
- *Technical drawing*: drawing and dimensions can use two pens.

When changing pen, insert the new one with the same protrusion as the previous one.

## Technical drawing

Drawings in the style of a dimensioned engineering sheet, with a border with zone references, a title block (title, material, scale, author, date) and single‑stroke text (Hershey font) that stays readable with a 0.4 mm pen.

**From photo**
- Up to three photos: front, side, back. Best with the object upright on a plain background, shot from a distance with zoom (less perspective).
- Enter the **real height** of the object: every dimension is scaled from it.
- Tratto finds the outline, the inner details («Inner details» slider) and the dimensions: overall width and height plus the widths at characteristic points (shoulders, necks) and their heights from the base («Detail dimensions» slider).
- Measurements are estimates taken from the photo.

**From STL / 3MF**
- Load an STL (binary or ASCII) or a 3MF, including those saved by Bambu Studio and Orca.
- Front, top and side views laid out in first‑angle (European) or third‑angle (American) projection, plus the isometric view.
- Sharp edges (adjustable angle) and outlines; hidden parts dashed; real overall dimensions.
- The scale is picked automatically among standard values (1:1, 1:2, 2:1…) and written in the title block.

Groups: **Grid** (if enabled, drawn first), **Drawing** (object, border, title block) and **Dimensions**, with pauses to change pen. With «dimensions with a second pen» off, drawing and dimensions share one group.

For a dimensioned drawing from an STL (holes, counterbores, radii, title block) use **Solido → Technical drawing**: the **Draw with Tratto** button opens it here as an SVG, ready for the pen.

## What is in the 3MF

It is an Orca Slicer project with the official profile of the chosen printer (for the P1S: printer *Bambu Lab P1S 0.4 nozzle*, process *0.20mm Standard @BBL X1C*, filament *Generic PLA*) and the UMTS profile changes:

| | |
|---|---|
| Printer | tool Z‑offset, excluded area (X1/P1: `0x0, 258x0, 258x55, 48x55, 48x258, 0x258`), 0.01 mm retraction (unlocks Z‑hop), normal Z‑hop on every travel, no wipe, start without purge line (option) |
| Process | 0.10 mm layer, 0.40 mm widths, 1 **Arachne** wall, no infill, shells, brim, prime tower or timelapse moves |
| Filament | 180 °C (avoids the cold‑extrusion error), flow 0.01, bed 25 °C, fans off, no cooling slowdown |

Each stroke is a strip 0.40 mm wide and one layer high: Arachne follows it with **a single centre line**. Hatching directions sit on different layers, so crossing lines don't merge.

The layers:

1. **dry layer** without the module: the toolhead rises to the compensated height;
2. **pause** `M400 U1`: mount the UMTS with the first pen;
3. the passes of each group, with a pause before every pen change (and, if you want, before every pass);
4. **final pause**: remove the UMTS before the end G‑code, then stop (the last layer runs dry).

## Printing

- **Orca Slicer**, not Bambu Studio (it does not apply the Z‑offset). The file reaches the printer over LAN or on the microSD card: see [LAN mode](tratto-lan.md).
- Open the 3MF and load the project settings. The modified G‑code warning is about the start without purge line; the floating regions warning can be ignored.
- Don't use «Center» or «Arrange»: the position is the sheet's.
- Leave the filament loaded. When sending, turn off timelapse and flow dynamics calibration; on the A1 printers also bed levelling.
- **If anything collides, switch the printer off at once.** Never finish the print with the module mounted.

The first few times follow the author's test stages (base only, set without pen, live calibration): they are in step 6.

## Blade and stickers

- With the original cutting module the author says to start from the Stabilo profile and calibrate Z by hand.
- Roland‑style blade holders (body ~11.5 mm) need rostkuchen's remix [Sistema di taglio per P1 X1](https://makerworld.com/models/3564112): the holder sits lower, so the Z‑offset must be measured.
- Material on a silicone backing, taped down; blade sticking out just past the material; 20–30 mm/s, 2 passes.
- Drawing and cut use the same position: the sheet must not move between the two files.

## Development

- Sources in `tratto/src/`: `app.html` (interface), `core.js` (algorithms, meshes, 3MF), `tavola.js` (technical drawings), `i18n.js` and `i18n-en.json` (English interface), `font-futural.json` (Hershey stroke font), `vendor/` (Clipper, libtess, fflate), `p1s-base.json` (resolved Orca profile).
- `python3 tratto/src/build.py` writes `server/public/tratto/index.html`; then `npm run build:lite` in `tools/` updates the Lite edition.
- `python3 tratto/src/mkbase.py <OrcaSlicer>/resources/profiles/BBL` regenerates the profile from a new Orca version (currently 2.5.1).
- New interface text: write it in Italian in `app.html`, then add the English to `i18n-en.json` (key = Italian text with numbers replaced by `#`). Open the app with `?lang=en&i18n=misses` and read `TRATTO_I18N_MISSES` in the console to find what is still missing.
