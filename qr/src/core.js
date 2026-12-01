/* QR core v0.1 — piastrine con QR code stampabili: in rilievo o a filo, quadrate o portachiavi,
   testo sotto, tasca nascosta per un tag NFC da 25 mm con pausa, supporti da tavolo (cubo, cuneo 45°/30°).
   Usa STRATI (strati/src/core.js: contorni da raster, lastre, impostazioni Orca), ClipperLib, libtess, fflate. */
(function (root) {
'use strict';
const ST = root.STRATI, LAYER = 0.2, SC = 1000;
const snap = (v) => +Math.max(LAYER, Math.round(v / LAYER) * LAYER).toFixed(3);

// ---------------------------------------------------------------- QR
// matrice di moduli (true = scuro); ecc: L M Q H
function qrMatrix(text, ecc) {
  const q = qrcode(0, ecc || 'M');
  qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
  q.addData(String(text || ' '), 'Byte'); q.make();
  const n = q.getModuleCount(), m = [];
  for (let r = 0; r < n; r++) { const row = []; for (let c = 0; c < n; c++) row.push(q.isDark(r, c)); m.push(row); }
  return { n, m };
}
// testo per la rete Wi‑Fi (formato letto da iPhone e Android)
function wifiString(ssid, pass, sec, hidden) {
  const e = (s) => String(s || '').replace(/([\\;,:"])/g, '\\$1');
  return `WIFI:T:${sec === 'nopass' ? 'nopass' : sec || 'WPA'};S:${e(ssid)};${sec === 'nopass' ? '' : 'P:' + e(pass) + ';'}${hidden ? 'H:true;' : ''};`;
}

// ---------------------------------------------------------------- poligoni (mm, y verso l'alto)
const toP = (r) => r.map(([x, y]) => ({ X: Math.round(x * SC), Y: Math.round(y * SC) }));
const fromTree = (tree) => ClipperLib.JS.PolyTreeToExPolygons(tree).map(e => ({ outer: e.outer.map(p => [p.X / SC, p.Y / SC]), holes: e.holes.map(h => h.map(p => [p.X / SC, p.Y / SC])) }));
const exToPaths = (exps) => exps.flatMap(e => [toP(e.outer), ...e.holes.map(toP)]);
function clip(subjEx, clipEx, type) {
  const c = new ClipperLib.Clipper();
  c.AddPaths(exToPaths(subjEx), ClipperLib.PolyType.ptSubject, true);
  if (clipEx && clipEx.length) c.AddPaths(exToPaths(clipEx), ClipperLib.PolyType.ptClip, true);
  const t = new ClipperLib.PolyTree();
  c.Execute(type, t, ClipperLib.PolyFillType.pftNonZero, ClipperLib.PolyFillType.pftNonZero);
  return fromTree(t);
}
const union = (a, b) => clip(a, b, ClipperLib.ClipType.ctUnion);
const diff = (a, b) => clip(a, b, ClipperLib.ClipType.ctDifference);
const inter = (a, b) => clip(a, b, ClipperLib.ClipType.ctIntersection);
function circle(cx, cy, r, seg) { const n = seg || Math.max(24, Math.round(r * 6)), o = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; o.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } return [{ outer: o, holes: [] }]; }
function roundRect(x0, y0, x1, y1, r) {
  r = Math.max(0, Math.min(r, (x1 - x0) / 2 - 0.01, (y1 - y0) / 2 - 0.01));
  if (r < 0.05) return [{ outer: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], holes: [] }];
  const o = [], seg = 10, arc = (cx, cy, a0) => { for (let i = 0; i <= seg; i++) { const a = a0 + i / seg * Math.PI / 2; o.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } };
  arc(x1 - r, y0 + r, -Math.PI / 2); arc(x1 - r, y1 - r, 0); arc(x0 + r, y1 - r, Math.PI / 2); arc(x0 + r, y0 + r, Math.PI);
  return [{ outer: o, holes: [] }];
}
const translate = (exps, dx, dy) => exps.map(e => ({ outer: e.outer.map(([x, y]) => [x + dx, y + dy]), holes: e.holes.map(h => h.map(([x, y]) => [x + dx, y + dy])) }));
const mirrorX = (exps) => exps.map(e => ({ outer: e.outer.map(([x, y]) => [-x, y]).reverse(), holes: e.holes.map(h => h.map(([x, y]) => [-x, y]).reverse()) }));
function bounds(exps) { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const e of exps) for (const [x, y] of e.outer) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return { x0, y0, x1, y1 }; }

// moduli del QR come ExPolygons, centrati, lato di un modulo = m mm.
// Ogni fila di moduli scuri è un rettangolo allargato di 0,02 mm: i moduli che si toccano solo in diagonale
// si uniscono con un ponticello invisibile (la mesh resta chiusa) e nessun modulo cambia colore.
function qrShapes(Q, m) {
  const n = Q.n, e = 0.02, off = n * m / 2, rects = [];
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (!Q.m[r][c]) continue;
      let c1 = c; while (c1 + 1 < n && Q.m[r][c1 + 1]) c1++;
      const x0 = c * m - off - e, x1 = (c1 + 1) * m - off + e, y1 = off - r * m + e, y0 = off - (r + 1) * m - e;
      rects.push({ outer: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], holes: [] });
      c = c1;
    }
  }
  return union(rects, []);
}
// testo da raster (canvas) → ExPolygons in mm centrati in (0,0); mask, w, h, res arrivano dall'interfaccia
function rasterShapes(mask, w, h, res) { return ST.ringsToExPolys(ST.maskRings(ST.fixDiagonals(mask, w, h), w, h, 0.6), res, w, h, 0.05); }

// ---------------------------------------------------------------- piastrina
/* o = { Q, size (lato del QR in mm), quiet (moduli), border (mm), radius, thick, relief, finish: 'raised'|'flush',
         keychain, text: { exps, h } | null, textGap, nfc: { d, depth } | null }
   → { parts: [{ name, exps, z0, z1, role: 'bg'|'fg' }], outline, W, H, pause (z o null), changeZ, info } */
function buildTile(o) {
  const n = o.Q.n, m = o.size / n, qz = o.quiet * m, half = o.size / 2 + qz + o.border;
  const textH = o.text ? o.text.h + o.textGap : 0;
  let outline = roundRect(-half, -half - textH, half, half, o.radius);
  let ring = null;
  if (o.keychain) {
    const R = Math.max(4.5, Math.min(7, half * 0.35)), cy = half + R * 0.55;
    outline = union(outline, circle(0, cy, R, 48));
    ring = circle(0, cy, R * 0.5, 36);
    outline = diff(outline, ring);
  }
  let fg = qrShapes(o.Q, m);
  if (o.text && o.text.exps.length) fg = union(fg, translate(o.text.exps, 0, -half - o.textGap / 2 - o.text.h / 2 + o.border * 0.3));
  fg = inter(fg, outline);
  const h = snap(o.relief), parts = [];
  let T = snap(o.thick), pause = null, changeZ = null, pocket = null;
  // tasca NFC: cilindro chiuso dentro il corpo, coperto da almeno 0,8 mm sopra e sotto
  if (o.nfc) {
    const dep = snap(o.nfc.depth), cover = 0.8;
    const minT = o.finish === 'flush' ? h + 0.6 + dep + cover : 0.8 + dep + cover;
    if (T < minT) T = snap(minT + 0.1);
    const p0 = o.finish === 'flush' ? snap(T - cover - dep) : 0.8, p1 = snap(p0 + dep);
    pocket = { z0: p0, z1: p1, exps: circle(0, 0, o.nfc.d / 2, 72) };
    pause = +(p1 + LAYER).toFixed(3);
  }
  const bodySlabs = (z0, z1) => {
    if (!pocket || pocket.z1 <= z0 || pocket.z0 >= z1) return [{ z0, z1, exps: outline }];
    const out = [];
    if (pocket.z0 > z0) out.push({ z0, z1: pocket.z0, exps: outline });
    out.push({ z0: Math.max(z0, pocket.z0), z1: Math.min(z1, pocket.z1), exps: diff(outline, pocket.exps) });
    if (pocket.z1 < z1) out.push({ z0: pocket.z1, z1, exps: outline });
    return out;
  };
  if (o.finish === 'flush') {
    // a faccia in giù: i primi strati hanno QR e sfondo affiancati (servono due filamenti nello stesso strato: AMS)
    const fgM = mirrorX(fg), bgFace = diff(outline, fgM);
    parts.push({ name: 'QR', exps: fgM, z0: 0, z1: h, role: 'fg' });
    parts.push({ name: 'face', exps: bgFace, z0: 0, z1: h, role: 'bg' });
    for (const s of bodySlabs(h, T)) parts.push({ name: 'body', exps: s.exps, z0: s.z0, z1: s.z1, role: 'bg' });
  } else {
    for (const s of bodySlabs(0, T)) parts.push({ name: 'body', exps: s.exps, z0: s.z0, z1: s.z1, role: 'bg' });
    parts.push({ name: 'QR', exps: fg, z0: T, z1: +(T + h).toFixed(3), role: 'fg' });
    changeZ = +(T + LAYER).toFixed(3);
  }
  const b = bounds(outline);
  return { parts, outline, fg, W: b.x1 - b.x0, H: b.y1 - b.y0, bounds: b, T, h, pause, changeZ, module: m, pocket, total: o.finish === 'flush' ? T : T + h };
}

// ---------------------------------------------------------------- supporti da tavolo
// prisma lungo X da un profilo convesso in YZ (antiorario guardando da +X)
function prismX(profile, x0, x1) {
  const V = [], T = [], n = profile.length;
  for (const [y, z] of profile) V.push(x0, y, z);
  for (const [y, z] of profile) V.push(x1, y, z);
  for (let i = 1; i < n - 1; i++) { T.push(0, i + 1, i); T.push(n, n + i, n + i + 1); }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; T.push(i, j, n + j, i, n + j, n + i); }
  return { V, T };
}
const areaYZ = (p) => { let a = 0; for (let i = 0; i < p.length; i++) { const [y0, z0] = p[i], [y1, z1] = p[(i + 1) % p.length]; a += y0 * z1 - y1 * z0; } return a / 2; };
const ccw = (p) => (areaYZ(p) < 0 ? p.slice().reverse() : p);
/* angle: 90 = cubo (faccia verticale), 45 o 30 = cuneo (faccia inclinata dal piano). La piastrina si appoggia
   sulla faccia e si ferma contro il dentino in basso (si fissa con biadesivo o colla). */
function buildStand(tile, angle) {
  const W = tile.W + 6, lipT = 2.4, lipH = Math.min(4, tile.total + 1), front = 4;
  const a = angle * Math.PI / 180, Lf = tile.H + lipT + 4;
  const parts = [];
  if (angle >= 89) {
    const D = Math.max(18, tile.H * 0.35), H = tile.H + front;
    parts.push({ name: 'stand', mesh: prismX(ccw([[0, 0], [D, 0], [D, H], [0, H]]), -W / 2, W / 2) });
    parts.push({ name: 'lip', mesh: prismX(ccw([[-tile.total - 1, 0], [0.01, 0], [0.01, front], [-tile.total - 1, front]]), -W / 2, W / 2) });
    // dentino davanti: la piastrina ci appoggia sopra, con il retro contro la faccia
    return { parts, W, D: D + tile.total + 1, H };
  }
  const D = Lf * Math.cos(a), Hb = front + D * Math.tan(a);
  parts.push({ name: 'stand', mesh: prismX(ccw([[0, 0], [D, 0], [D, Hb], [0, front]]), -W / 2, W / 2) });
  // dentino perpendicolare alla faccia, al piede
  const nx = -Math.sin(a), nz = Math.cos(a), ux = Math.cos(a), uz = Math.sin(a), y0 = 0.6, z0 = front + y0 * Math.tan(a);
  const p = [[y0, z0], [y0 + ux * lipT, z0 + uz * lipT], [y0 + ux * lipT + nx * lipH, z0 + uz * lipT + nz * lipH], [y0 + nx * lipH, z0 + nz * lipH]];
  parts.push({ name: 'lip', mesh: prismX(ccw(p), -W / 2, W / 2) });
  // il dentino scende fino al piano: riempio sotto
  parts.push({ name: 'lip-foot', mesh: prismX(ccw([[Math.min(0, y0 + nx * lipH), 0], [y0 + ux * lipT, 0], [y0 + ux * lipT, z0 + uz * lipT], [y0 + nx * lipH, z0 + nz * lipH]]), -W / 2, W / 2) });
  return { parts, W, D: D - Math.min(0, y0 + nx * lipH), H: Math.max(Hb, z0 + nz * lipH) };
}

// ---------------------------------------------------------------- 3MF (più oggetti, filamento per parte, cambi e pause per strato)
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fmt = (v) => { const r = Math.round(v * 1e4) / 1e4; return Object.is(r, -0) ? '0' : String(r); };
const uid = (n, tag) => (n >>> 0).toString(16).padStart(8, '0') + '-' + tag + '-4c03-9d28-80fed5dfa1dc';
/* job = { name, colors: ['#hex'] (filamento 1..n), objects: [{ name, x, y, parts: [{ name, mesh, extruder }] }],
           layers: [{ z, type: 'pause'|'change', extruder, msg }], thumbnail }  */
function build3MF(job, base, opt) {
  const enc = (s) => fflate.strToU8(s), files = {};
  let nextId = 1; const objs = [];
  const sub = ['<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:BambuStudio="http://schemas.bambulab.com/package/2021" xmlns:p="http://schemas.microsoft.com/3dmanufacturing/production/2015/06" requiredextensions="p">\n <metadata name="BambuStudio:3mfVersion">1</metadata>\n <resources>\n'];
  for (const o of job.objects) {
    const ps = o.parts.filter(p => p.mesh.T.length).map(p => { const id = nextId++; const { V, T } = p.mesh, b = [`  <object id="${id}" p:UUID="${uid(id << 16, '81cb')}" type="model">\n   <mesh>\n    <vertices>\n`];
      for (let q = 0; q < V.length; q += 3) b.push(`     <vertex x="${fmt(V[q])}" y="${fmt(V[q + 1])}" z="${fmt(V[q + 2])}"/>\n`);
      b.push('    </vertices>\n    <triangles>\n'); for (let q = 0; q < T.length; q += 3) b.push(`     <triangle v1="${T[q]}" v2="${T[q + 1]}" v3="${T[q + 2]}"/>\n`);
      b.push('    </triangles>\n   </mesh>\n  </object>\n'); sub.push(b.join('')); return Object.assign({ id }, p); });
    objs.push(Object.assign({}, o, { ps }));
  }
  sub.push(' </resources>\n <build/>\n</model>\n');
  files['3D/Objects/object_1.model'] = enc(sub.join(''));
  objs.forEach(o => { o.oid = nextId++; });
  const today = new Date().toISOString().slice(0, 10), tr = (o) => `1 0 0 0 1 0 0 0 1 ${fmt(o.x)} ${fmt(o.y)} 0`;
  files['3D/3dmodel.model'] = enc(`<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:BambuStudio="http://schemas.bambulab.com/package/2021" xmlns:p="http://schemas.microsoft.com/3dmanufacturing/production/2015/06" requiredextensions="p">
 <metadata name="Application">OrcaSlicer-2.5.1</metadata>
 <metadata name="BambuStudio:3mfVersion">1</metadata>
 <metadata name="CreationDate">${today}</metadata>
 <metadata name="Designer">FilamentBox QR</metadata>
 <metadata name="Title">${esc(job.name)}</metadata>
 <resources>
${objs.map(o => `  <object id="${o.oid}" p:UUID="${uid(o.oid, '61cb')}" type="model">
   <components>
${o.ps.map((p, i) => `    <component p:path="/3D/Objects/object_1.model" objectid="${p.id}" p:UUID="${uid((o.oid << 16) | i, 'b206')}" transform="1 0 0 0 1 0 0 0 1 0 0 0"/>`).join('\n')}
   </components>
  </object>`).join('\n')}
 </resources>
 <build p:UUID="2c7c17d8-22b5-4d84-8835-1976022ea369">
${objs.map(o => `  <item objectid="${o.oid}" p:UUID="${uid(o.oid, 'b1ec')}" transform="${tr(o)}" printable="1"/>`).join('\n')}
 </build>
</model>
`);
  files['3D/_rels/3dmodel.model.rels'] = enc('<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">\n <Relationship Target="/3D/Objects/object_1.model" Id="rel-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>\n</Relationships>\n');
  files['_rels/.rels'] = enc('<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">\n <Relationship Target="/3D/3dmodel.model" Id="rel-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>\n' + (job.thumbnail ? ' <Relationship Target="/Metadata/plate_1.png" Id="rel-2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/thumbnail"/>\n' : '') + '</Relationships>\n');
  files['[Content_Types].xml'] = enc('<?xml version="1.0" encoding="UTF-8"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">\n <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>\n <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>\n <Default Extension="png" ContentType="image/png"/>\n <Default Extension="gcode" ContentType="text/x.gcode"/>\n</Types>\n');
  const ms = ['<?xml version="1.0" encoding="UTF-8"?>\n<config>\n'];
  for (const o of objs) {
    ms.push(`  <object id="${o.oid}">\n    <metadata key="name" value="${esc(o.name)}"/>\n    <metadata key="extruder" value="${o.ps[0] ? o.ps[0].extruder || 1 : 1}"/>\n`);
    o.ps.forEach(p => ms.push(`    <part id="${p.id}" subtype="normal_part">\n      <metadata key="name" value="${esc(p.name)}"/>\n      <metadata key="matrix" value="1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 1"/>\n      <metadata key="extruder" value="${p.extruder || 1}"/>\n      <mesh_stat face_count="${p.mesh.T.length / 3}" edges_fixed="0" degenerate_facets="0" facets_removed="0" facets_reversed="0" backwards_edges="0"/>\n    </part>\n`));
    ms.push('  </object>\n');
  }
  ms.push('  <plate>\n    <metadata key="plater_id" value="1"/>\n    <metadata key="plater_name" value="' + esc(job.name) + '"/>\n    <metadata key="locked" value="false"/>\n');
  if (job.thumbnail) ms.push('    <metadata key="thumbnail_file" value="Metadata/plate_1.png"/>\n');
  objs.forEach((o, i) => ms.push(`    <model_instance>\n      <metadata key="object_id" value="${o.oid}"/>\n      <metadata key="instance_id" value="0"/>\n      <metadata key="identify_id" value="${200 + i}"/>\n    </model_instance>\n`));
  ms.push('  </plate>\n  <assemble>\n' + objs.map(o => `   <assemble_item object_id="${o.oid}" instance_id="0" transform="${tr(o)}" offset="0 0 0" />\n`).join('') + '  </assemble>\n</config>\n');
  files['Metadata/model_settings.config'] = enc(ms.join(''));
  const multiPart = objs.some(o => o.ps.some(p => (p.extruder || 1) > 1));
  const cg = ['<?xml version="1.0" encoding="utf-8"?>\n<custom_gcodes_per_layer>\n<plate>\n<plate_info id="1"/>\n'];
  for (const l of (job.layers || []).slice().sort((a, b) => a.z - b.z)) {
    if (l.type === 'pause') cg.push(`<layer top_z="${fmt(l.z)}" type="1" extruder="1" color="" extra="${esc(l.msg || '')}" gcode="M400 U1"/>\n`);
    else cg.push(`<layer top_z="${fmt(l.z)}" type="2" extruder="${l.extruder}" color="${esc(job.colors[l.extruder - 1])}" extra="" gcode="tool_change"/>\n`);
  }
  const mode = multiPart ? 'MultiExtruder' : (job.layers || []).some(l => l.type === 'change') ? 'MultiAsSingle' : 'SingleExtruder';
  cg.push(`<mode value="${mode}"/>\n</plate>\n</custom_gcodes_per_layer>\n`);
  files['Metadata/custom_gcode_per_layer.xml'] = enc(cg.join(''));
  const cfg = ST.buildConfig(base, job.colors, Object.assign({ primeTower: multiPart }, opt || {}));
  files['Metadata/project_settings.config'] = enc(JSON.stringify(cfg, null, 4));
  if (job.thumbnail) files['Metadata/plate_1.png'] = job.thumbnail;
  return { data: fflate.zipSync(files, { level: 6 }), config: cfg };
}
const slab = (exps, z0, z1) => ST.slabMesh(exps, z0, z1);
const exArea = (exps) => ST.exArea(exps);

const api = { LAYER, snap, qrMatrix, wifiString, qrShapes, rasterShapes, union, diff, inter, circle, roundRect, translate, mirrorX, bounds, buildTile, prismX, buildStand, build3MF, slab, exArea };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.QRCORE = api;
})(typeof window !== 'undefined' ? window : globalThis);
