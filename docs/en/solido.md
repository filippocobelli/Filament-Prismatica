# Solido · STL to STEP

*[Versione italiana](../solido.md)*

Solido turns a mesh (STL, 3MF or OBJ) into a **STEP** file with real faces: planes, cylinders, cones, spheres and fillets, with exact edges. Open the part in Fusion, FreeCAD, Onshape, SolidWorks or your slicer and work on it as if it had been drawn in CAD: pick a hole and read its diameter, move a face, add a chamfer.

Version 0.1. Open it from **Crea → Solido** in FilamentBox (Lite and Server editions) or from `solido/index.html`. Interface in Italian and English. Everything runs in the browser: the file is not uploaded anywhere.

## How to use it

1. Drop the file on the page (or tap the box to choose it). Conversion starts by itself.
2. Check the preview: each colour is a surface type (grey planes, blue cylinders, purple cones, orange spheres, green fillets, red facets that were not recognised). **Triangles** shows the original mesh.
3. **Download STEP**.

## What it does

- Merges coplanar triangles into flat faces.
- Recognises cylinders, cones, spheres and tori (fillets) from small groups of nearby triangles and grows them while the surface fits; on a tie it keeps the one that explains the largest area, then the simplest.
- Rounds like a CAD: exactly parallel or perpendicular normals and axes, radii and dimensions on the chosen grid (0.001 mm by default), cone angles to 0.01°, coaxial holes on one axis. Only when the result stays within tolerance.
- Computes edges from the surfaces, not from the triangles: lines and arcs where they exist, B‑spline curves where two curved surfaces meet (for example a cross hole in a boss). Vertices are the exact point where the faces meet.
- Whatever it does not recognise stays as flat facets: the solid is always closed. Several bodies in one file become several solids.

A typical 9,000‑triangle mechanical part becomes a solid of about 30 faces in a second; the same flange exported with 200,000 triangles gives the same 33 faces in about 4 seconds.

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
