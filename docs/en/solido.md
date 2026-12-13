# Solido · STL to STEP and technical drawing

*[Versione italiana](../solido.md)*

Solido turns a mesh (STL, 3MF or OBJ) into a **STEP** file with real faces: planes, cylinders, cones, spheres and fillets, with exact edges. Open the part in Fusion, FreeCAD, Onshape, SolidWorks or your slicer and work on it as if it had been drawn in CAD: pick a hole and read its diameter, move a face, add a chamfer.

Version 0.2. Open it from **Crea → Solido** in FilamentBox (Lite and Server editions) or from `solido/index.html`. Interface in Italian and English. Everything runs in the browser: the file is not uploaded anywhere.

## How to use it

1. Drop the file on the page (or tap the box to choose it). Conversion starts by itself.
2. Check the preview: each colour is a surface type (grey planes, blue cylinders, purple cones, orange spheres, green fillets, red facets that were not recognised). **Triangles** shows the original mesh.
3. **Download STEP**.
4. For the technical drawing: **Technical drawing →** (see below).

## What it does

- Merges coplanar triangles into flat faces.
- Recognises cylinders, cones, spheres and tori (fillets) from small groups of nearby triangles and grows them while the surface fits; on a tie it keeps the one that explains the largest area, then the simplest.
- Rounds like a CAD: exactly parallel or perpendicular normals and axes, radii and dimensions on the chosen grid (0.001 mm by default), cone angles to 0.01°, coaxial holes on one axis. Only when the result stays within tolerance.
- Computes edges from the surfaces, not from the triangles: lines and arcs where they exist, B‑spline curves where two curved surfaces meet (for example a cross hole in a boss). Vertices are the exact point where the faces meet.
- Whatever it does not recognise stays as flat facets: the solid is always closed. Several bodies in one file become several solids.

A typical 9,000‑triangle mechanical part becomes a solid of about 30 faces in a second; the same flange exported with 200,000 triangles gives the same 33 faces in about 4 seconds.

## Technical drawing

After conversion, **Technical drawing →** (or the **Drawing** tab) lays the part out like a CAD drawing, using the recognised surfaces rather than just the triangles:

- **Views**: front, top and side with hidden lines, plus the isometric in the free corner. **ISO first angle** or **ASME third angle**, with the symbol in the title block.
- **Grouped holes**: “4× Ø6.6 THRU”, “Ø8 DEPTH 4”, with **counterbore** (Ø and depth) and **countersink** (Ø and angle). A hole interrupted by a cross hole stays one hole; the drill point of blind holes is not counted in the depth.
- **Radii**: “4× R5” for fillets and rounds seen end-on; fillets between curved faces go in a note (“UNDIMENSIONED FILLETS R3”).
- **Dimensions**: exact overall sizes (snapped to planes and cylinders, not mesh vertices), steps between parallel planes and positions of hole and slot centres, all from one datum (left and bottom edge of the view), without repeating a dimension in two views.
- Dash-dot **axes** along holes seen from the side and **centre marks** on circles.
- **Orientation**: **Pick the resting face** and click in 3D the face that goes at the bottom; then **Rotate 90°**, **Flip** or “X/Y/Z up”. It only changes the drawing, the STEP stays as it is.
- **Sheet**: A4, A3, ANSI A, ANSI B or automatic (the smallest one that keeps the scale), mm or inches, automatic ISO scale (5:1 … 1:10) or your own. Title block with title, number, material, finish, author, date, revision, volume and **ISO 2768** general tolerances (f, m, c, v); in inches the “.XX ±.01 .XXX ±.005” table. Empty fields read **TO BE SPECIFIED**.
- **Export**: real-scale **PDF**, R12 **DXF** with separate layers (VISIBILI, NASCOSTE, ASSI, QUOTE, TESTI, CARTIGLIO, CORNICE) and HIDDEN and CENTER line types, **SVG**, or **Draw with Tratto**, which opens Tratto with the drawing ready for the pen on the printer.

It is a draft: check dimensions and tolerances before using it for production. Geometric tolerances (GD&T) and detail views are not there yet.

## Options

| Option | What it does |
|---|---|
| **Automatic tolerance** | Worked out from the file noise. For scans or edited meshes turn it off and try 0.02–0.1 mm. |
| **Sharp edge above** | Below this angle two neighbouring triangles may lie on the same curved surface (35° by default). |
| **Round dimensions to** | Grid for radii and dimensions: 0.001 / 0.01 / 0.1 mm or no rounding. |
| **Snap axes and normals** | Makes parallels and perpendiculars exact when the error is under 0.1°. |

## Limits

- The mesh must be closed (watertight). If it is not, repair it in your slicer or a repair tool and try again.
- Works best with STLs exported from CAD. Free‑form surfaces (organic shapes, scans of soft objects) stay as facets.
- On very coarse meshes (few triangles per fillet) some areas may stay as facets: the rest of the part is still rebuilt.

## Credits

The starting idea is [mesh2cad](https://github.com/gregfranco/mesh2cad) by Greg Franco (MIT licence), which does the same job in Python with OpenCascade and powers Meshmelt. Solido is rewritten from scratch in JavaScript, with its own B‑rep and STEP AP214 writer, so it runs in the browser, offline too.
