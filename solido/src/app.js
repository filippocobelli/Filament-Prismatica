(function () {
'use strict';
const VERSION = 'v0.2'; // v0.2: «Tavola» — disegno tecnico dal solido riconosciuto: viste ortogonali (ISO primo diedro o ASME terzo diedro) e isometrica, fori raggruppati con passanti, ciechi, lamature e svasature, raggi, gradini, posizioni dei fori da un riferimento, assi e segni di centro, orientamento con clic sulla faccia d'appoggio, fogli A4/A3/ANSI in mm o pollici, cartiglio con tolleranze ISO 2768, PDF in scala, DXF a layer, SVG e invio a Tratto; punte coniche dei fori ciechi riconosciute · v0.1: prima versione — da STL/3MF/OBJ a STEP AP214 con facce piane, cilindriche, coniche, sferiche e toroidali, spigoli esatti (rette, archi, B-spline), quote e assi arrotondati come al CAD; anteprima 3D colorata per tipo di superficie; conversione in un worker
const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// ------------------------------------------------------------------ lingua (come Tratto, Strati, QR e Scatole)
const LANG = (() => {
  const q = new URLSearchParams(location.search).get('lang'); let l = null;
  if (q === 'it' || q === 'en') { l = q; try { localStorage.setItem('tratto.lang', q); } catch (e) {} }
  if (!l) { try { l = localStorage.getItem('tratto.lang'); } catch (e) {} }
  if (l !== 'it' && l !== 'en') l = /^it\b/i.test(navigator.language || '') ? 'it' : 'en';
  return l;
})();
document.documentElement.lang = LANG;
const tL = (it, en) => (LANG === 'en' ? en : it);
const nf = (v, d = 0) => (+v).toFixed(d).replace('.', LANG === 'en' ? '.' : ',');
const ni = (v) => Math.round(v).toLocaleString(LANG === 'en' ? 'en-US' : 'it-IT');
$('#tTitle').textContent = tL('da STL a STEP', 'STL to STEP');
$('#tSub').textContent = tL('dalla mesh a un solido CAD con facce vere', 'from a mesh to a CAD solid with real faces');
$('#langSw').textContent = LANG === 'en' ? 'IT' : 'EN';
$('#langSw').onclick = () => { const nl = LANG === 'en' ? 'it' : 'en'; try { localStorage.setItem('tratto.lang', nl); } catch (e) {} const u = new URL(location.href); u.searchParams.set('lang', nl); location.replace(u.href); };
$('#ver').textContent = VERSION;
function showSuite(e) { if (e && e.version) { $('#ver').textContent = VERSION + ' · FilamentBox ' + e.version; $('#fbBack').hidden = false; } }
if (window.FB_EDITION) showSuite(window.FB_EDITION);
else if (location.protocol.startsWith('http')) fetch('../edition.js', { cache: 'no-store' }).then(r => r.ok ? r.text() : '').then(t => { const m = /"version"\s*:\s*"([^"]+)"/.exec(t) || /version\s*:\s*['"]([^'"]+)['"]/.exec(t); if (m) showSuite({ version: m[1] }); }).catch(() => {});
$('#fbBack').addEventListener('click', (e) => { e.preventDefault(); location.assign(new URL(location.protocol === 'file:' ? '../index.html' : '../', location.href).href); });
function toast(m) { const t = $('#toast'); t.innerHTML = m; t.style.display = 'block'; clearTimeout(toast._t); toast._t = setTimeout(() => t.style.display = 'none', 3600); }

// ------------------------------------------------------------------ stato
const KINDS = [ // indice = faceKind del core
  ['plane', tL('Piani', 'Planes'), [0.80, 0.81, 0.84]],
  ['cyl', tL('Cilindri', 'Cylinders'), [0.33, 0.58, 0.86]],
  ['cone', tL('Coni', 'Cones'), [0.56, 0.42, 0.84]],
  ['facet', tL('Faccette', 'Facets'), [0.89, 0.38, 0.33]],
  ['sphere', tL('Sfere', 'Spheres'), [0.90, 0.66, 0.25]],
  ['torus', tL('Raccordi (tori)', 'Fillets (tori)'), [0.22, 0.66, 0.50]],
];
const hex = (c) => '#' + c.map(x => Math.round(x * 255).toString(16).padStart(2, '0')).join('');
const store = { get() { try { return JSON.parse(localStorage.getItem('solido.s') || '{}'); } catch (e) { return {}; } }, set(v) { try { localStorage.setItem('solido.s', JSON.stringify(v)); } catch (e) {} } };
const S = Object.assign({ tolAuto: true, tol: 0.01, soft: 35, grid: 0.001, snap: true }, store.get());
const persist = () => store.set(S);
let file = null, mesh = null, result = null, busy = false, view = 'cad', pane = 'step';
const tavStore = { get() { try { return JSON.parse(localStorage.getItem('solido.tav') || '{}'); } catch (e) { return {}; } }, set(v) { try { localStorage.setItem('solido.tav', JSON.stringify(v)); } catch (e) {} } };
const T = Object.assign({ sheet: 'auto', units: 'mm', method: 'iso', scale: 0, dims: true, hidden: true, axes: true, iso: true, tol: 'm', number: '', material: '', finish: '', author: '', rev: '' }, tavStore.get());
if (!T.author) { try { T.author = localStorage.getItem('tratto.author') || ''; } catch (e) {} }
let ORI = [1, 0, 0, 0, 1, 0, 0, 0, 1], title = '', sheetInfo = null, picking = false;

// ------------------------------------------------------------------ worker: il core gira fuori dalla pagina
const coreSrc = $('#solidoCore').textContent;
const glue = `
let ST = null;
self.onmessage = function (ev) {
  const d = ev.data, G = self, t0 = Date.now();
  try {
    if (d.type === 'draw') {
      if (!ST || !ST.feats) throw new Error('tavola non disponibile');
      const sh = G.SOLTAV.drawSheet(ST.M, ST.r, ST.feats, d.opt, ST.cache); sh.title = d.opt.title; ST.sheet = sh;
      self.postMessage({ type: 'sheet', svg: G.SOLEXP.svg(sh), W: sh.W, H: sh.H, sheet: sh.sheet, scale: sh.scaleLabel, fit: sh.fit, info: sh.info, ms: Date.now() - t0 });
      return;
    }
    if (d.type === 'export') {
      const sh = ST && ST.sheet; if (!sh) throw new Error('tavola non disponibile');
      if (d.fmt === 'pdf') { const b = G.SOLEXP.pdf(sh, (x) => G.fflate.zlibSync(x, { level: 6 })); self.postMessage({ type: 'file', fmt: 'pdf', data: b }, [b.buffer]); }
      else self.postMessage({ type: 'file', fmt: d.fmt, data: d.fmt === 'dxf' ? G.SOLEXP.dxf(sh) : G.SOLEXP.svg(sh, { plot: d.fmt === 'plot' }) });
      return;
    }
    const C = G.MESH2STEP; ST = null;
    const M = C.buildMesh(C.parseFile(d.name, d.buf));
    self.postMessage({ type: 'mesh', tris: M.F.length / 3, bbox: M.bbox, open: M.open, nonManifold: M.nonManifold });
    const r = C.convert(M, d.opt), w = r.write(d.base);
    let feats = null; try { feats = G.SOLTAV.features(M, r); } catch (e) { feats = null; }
    ST = { M, r, feats, cache: {} };
    // spigoli fra facce diverse, per disegnarli nell'anteprima
    const L = []; for (let h = 0; h < M.F.length; h++) { const g = M.opp[h]; if (g < h) continue; if (r.faceId[(h / 3) | 0] === r.faceId[(g / 3) | 0]) continue; const a = M.F[h], b = M.F[h - (h % 3) + ((h % 3) + 1) % 3]; L.push(M.V[a * 3], M.V[a * 3 + 1], M.V[a * 3 + 2], M.V[b * 3], M.V[b * 3 + 1], M.V[b * 3 + 2]); }
    const V = Float32Array.from(M.V), F = Uint32Array.from(M.F), E = Float32Array.from(L), K = Uint8Array.from(r.faceKind), FI = Int32Array.from(r.faceId);
    self.postMessage({ type: 'done', V, F, E, K, FI, text: w.text, stats: w.stats, faces: w.faces, solids: w.solids, info: Object.assign({}, r.info, { log: undefined }), feats: feats ? { holes: feats.holes.length } : null, ms: Date.now() - t0 }, [V.buffer, F.buffer, E.buffer, K.buffer, FI.buffer]);
  } catch (e) { self.postMessage({ type: 'error', op: d.type || 'convert', message: String(e && e.message || e) }); }
};`;
let worker = null, inlineH = null, lastConvert = null;
function makeWorker() {
  try { const url = URL.createObjectURL(new Blob([coreSrc, glue], { type: 'text/javascript' })); const w = new Worker(url); w.onmessage = onMsg; w.onerror = () => { worker = false; if (lastConvert) send(lastConvert); }; return w; } catch (e) { return false; }
}
// senza worker (alcuni browser con file://): stesso codice nella pagina, con lo stato che resta fra i messaggi
function send(msg) {
  if (msg.type === 'convert') lastConvert = msg;
  if (worker === null) worker = makeWorker();
  if (worker) { worker.postMessage(msg); return; }
  if (!inlineH) {
    if (!window.MESH2STEP) { const sc = document.createElement('script'); sc.textContent = coreSrc; document.head.appendChild(sc); }
    const box = { MESH2STEP: window.MESH2STEP, SOLTAV: window.SOLTAV, SOLEXP: window.SOLEXP, fflate: window.fflate, postMessage: (m) => onMsg({ data: m }) };
    inlineH = new Function('self', glue + '\nreturn self.onmessage;')(box);
  }
  setTimeout(() => inlineH({ data: msg }), 30);
}

// ------------------------------------------------------------------ interfaccia
function opts() { return { tol: S.tolAuto ? 0 : Math.max(1e-5, +S.tol || 0.01), softAng: +S.soft || 35, grid: +S.grid || 0, snapAng: S.snap ? 0.1 : 0 }; }
function render() {
  const r = result, side = $('#side'), h = [], ok = !!(r && !r.error);
  if (!ok && pane === 'tav') pane = 'step';
  if (!ok && view === 'tav') view = 'cad';
  h.push(`<div class="tabs ptabs" id="ptabs"><button data-p="step" class="${pane === 'step' ? 'on' : ''}">STEP</button><button data-p="tav" class="${pane === 'tav' ? 'on' : ''}" ${ok ? '' : 'disabled'}>${tL('Tavola', 'Drawing')}</button></div>`);
  h.push(`<h2>${tL('File', 'File')}</h2>
  <div class="drop" id="drop"><b>${file ? esc(file.name) : tL('Trascina qui un STL, 3MF o OBJ', 'Drop an STL, 3MF or OBJ here')}</b>
  <span class="small">${mesh ? `${ni(mesh.tris)} ${tL('triangoli', 'triangles')} · ${nf(mesh.bbox[3] - mesh.bbox[0], 1)} × ${nf(mesh.bbox[4] - mesh.bbox[1], 1)} × ${nf(mesh.bbox[5] - mesh.bbox[2], 1)} mm` : tL('oppure tocca per sceglierlo', 'or tap to choose it')}</span></div>`);
  if (pane === 'tav' && ok) { tavPane(h); finish(side, h, r); return; }
  h.push(`<h2>${tL('Opzioni', 'Options')}</h2>
  <label class="chk"><input type="checkbox" id="oAuto" ${S.tolAuto ? 'checked' : ''}> ${tL('Tolleranza automatica (dal rumore del file)', 'Automatic tolerance (from file noise)')}</label>
  <label class="f" ${S.tolAuto ? 'hidden' : ''}>${tL('Tolleranza (mm): scarto massimo dei vertici dalla superficie', 'Tolerance (mm): largest vertex distance from the surface')}<input type="number" id="oTol" min="0.00001" step="0.001" value="${S.tol}"></label>
  <div class="rng"><span>${tL('Spigolo vivo oltre', 'Sharp edge above')}</span><input type="range" id="oSoft" min="15" max="60" step="1" value="${S.soft}"><output>${S.soft}°</output></div>
  <label class="f">${tL('Quote arrotondate a', 'Round dimensions to')}<select id="oGrid">${[[0.001, '0,001 mm'], [0.01, '0,01 mm'], [0.1, '0,1 mm'], [0, tL('nessun arrotondamento', 'no rounding')]].map(([v, l]) => `<option value="${v}" ${+S.grid === v ? 'selected' : ''}>${LANG === 'en' ? l.replace(',', '.') : l}</option>`).join('')}</select></label>
  <label class="chk"><input type="checkbox" id="oSnap" ${S.snap ? 'checked' : ''}> ${tL('Allinea assi e normali agli assi del pezzo', 'Snap axes and normals to the part axes')}</label>
  <div class="btns"><button class="btn pri" id="go" ${!file || busy ? 'disabled' : ''}>${busy ? tL('Ricostruisco…', 'Rebuilding…') : tL('Converti in STEP', 'Convert to STEP')}</button></div>
  ${busy ? '<div class="bar"><div id="barIn"></div></div>' : ''}`);
  if (r && r.error) h.push(`<div class="note warn">${esc(r.error)}</div>`);
  if (r && !r.error) {
    const st = r.stats, tot = r.faces, curved = st.cyl + st.cone + st.sphere + st.torus;
    h.push(`<h2>${tL('Risultato', 'Result')}</h2>
    <div class="big">${ni(r.info.triangles)} <small>${tL('triangoli', 'triangles')}</small> → ${ni(tot)} <small>${tL('facce', 'faces')}</small></div>
    <div class="kinds">${KINDS.map(([k, l, c]) => `<span><i style="background:${hex(c)}"></i>${l}<em>${ni(st[k] || 0)}</em></span>`).join('')}</div>
    <ul class="chk-list">
      <li><span class="${r.info.dev <= 0.01 ? 'k-ok' : 'k-warn'}">●</span><span>${tL('Scostamento massimo dalla mesh', 'Largest distance from the mesh')}: <b>${nf(r.info.dev, 4)} mm</b></span></li>
      <li><span class="k-ok">●</span><span>${r.solids === 1 ? tL('Un solido chiuso', 'One closed solid') : `${r.solids} ${tL('solidi chiusi', 'closed solids')}`} · ${tL('tolleranza', 'tolerance')} ${nf(r.info.tol, 4)} mm</span></li>
      <li><span class="${st.facet ? 'k-warn' : 'k-ok'}">●</span><span>${st.facet ? `${ni(st.facet)} ${tL('faccette non riconosciute: restano piatte (il solido resta chiuso)', 'facets not recognised: they stay flat (the solid is still closed)')}` : tL('Tutte le facce riconosciute', 'All faces recognised')}</span></li>
      <li><span class="k-ok">●</span><span>${curved ? `${ni(curved)} ${curved === 1 ? tL('faccia curva vera', 'true curved face') : tL('facce curve vere', 'true curved faces')} · ` : ''}${nf(r.ms / 1000, 1)} s</span></li>
    </ul>
    ${st.facet > tot * 0.3 ? `<div class="note warn">${tL('Molte faccette: se il file viene da una scansione o da una mesh ritoccata, togli la tolleranza automatica e prova un valore più grande (0,02–0,1 mm).', 'Many facets: if the file comes from a scan or an edited mesh, turn off the automatic tolerance and try a larger value (0.02–0.1 mm).')}</div>` : ''}
    <div class="btns"><button class="btn pri" id="dl">${tL('Scarica STEP', 'Download STEP')}</button><button class="btn" id="toTav">${tL('Tavola tecnica →', 'Technical drawing →')}</button></div>
    <p class="small">${tL('Apri il file in Fusion, FreeCAD, Onshape, SolidWorks o nello slicer: le facce sono superfici vere, puoi selezionarle, quotarle e modificarle.', 'Open it in Fusion, FreeCAD, Onshape, SolidWorks or your slicer: the faces are real surfaces you can select, measure and edit.')}</p>`);
  }
  h.push(`<h2>${tL('Come funziona', 'How it works')}</h2>
  <ol class="steps">
    <li>${tL('Unisce i triangoli complanari in facce piane.', 'Merges coplanar triangles into flat faces.')}</li>
    <li>${tL('Riconosce cilindri, coni, sfere e raccordi dai gruppi di triangoli e li fa crescere finché la superficie regge.', 'Recognises cylinders, cones, spheres and fillets from groups of triangles and grows them while the surface fits.')}</li>
    <li>${tL('Arrotonda raggi, quote e assi come li avrebbe disegnati il CAD.', 'Rounds radii, dimensions and axes the way a CAD would have drawn them.')}</li>
    <li>${tL('Calcola gli spigoli esatti (rette, archi, curve) e scrive un solido STEP chiuso.', 'Computes exact edges (lines, arcs, curves) and writes a closed STEP solid.')}</li>
  </ol>
  <p class="small">${tL('Funziona al meglio con mesh esportate da un CAD (STL di pezzi meccanici). Tutto avviene nel browser: il file non viene caricato da nessuna parte.', 'Works best with meshes exported from a CAD (STLs of mechanical parts). Everything runs in the browser: the file is not uploaded anywhere.')}</p>`);
  finish(side, h, r);
  $('#oAuto').onchange = (e) => { S.tolAuto = e.target.checked; persist(); render(); };
  if ($('#oTol')) $('#oTol').onchange = (e) => { S.tol = +e.target.value || 0.01; persist(); };
  $('#oSoft').oninput = (e) => { S.soft = +e.target.value; e.target.nextElementSibling.textContent = S.soft + '°'; persist(); };
  $('#oGrid').onchange = (e) => { S.grid = +e.target.value; persist(); };
  $('#oSnap').onchange = (e) => { S.snap = e.target.checked; persist(); };
  $('#go').onclick = run;
  if ($('#dl')) $('#dl').onclick = download;
  if ($('#toTav')) $('#toTav').onclick = () => setPane('tav');
}
// parti comuni a STEP e Tavola: lascia il pannello, collega il file, aggiorna la vista
function finish(side, h, r) {
  side.innerHTML = h.join('');
  $('#drop').onclick = () => $('#file').click();
  $$('#ptabs button').forEach(b => b.onclick = () => { if (!b.disabled) setPane(b.dataset.p); });
  $('#empty').hidden = !!file; $('#empty').textContent = tL('Carica un STL per vedere il pezzo', 'Load an STL to see the part');
  $('#vtabs').hidden = !(r && !r.error);
  $$('#vtabs button').forEach(b => { b.textContent = b.dataset.v === 'cad' ? tL('Facce', 'Faces') : b.dataset.v === 'mesh' ? tL('Triangoli', 'Triangles') : tL('Tavola', 'Drawing'); b.classList.toggle('on', b.dataset.v === view); });
  $('#sheetView').hidden = view !== 'tav';
  if (view === 'tav' && sheetInfo) SV.size(sheetInfo.W, sheetInfo.H, false);
  bindTav();
  hud();
}
function setPane(p) {
  pane = p;
  if (p === 'tav') { view = 'tav'; requestDraw(true); } else if (view === 'tav') view = 'cad';
  render(); GL.colors(); GL.draw();
}
function hud() {
  const H = $('#hud'), r = result;
  $('#pickHint').hidden = !picking; $('#pickHint').textContent = tL('Clicca la faccia su cui appoggiare il pezzo · Esc per annullare', 'Click the face the part should rest on · Esc to cancel');
  if (!r || r.error || view === 'tav') { H.hidden = true; return; }
  H.hidden = false;
  H.innerHTML = view === 'cad' ? KINDS.filter(([k]) => r.stats[k]).map(([, l, c]) => `<span style="margin-right:10px"><i style="display:inline-block;width:10px;height:10px;border-radius:2px;background:${hex(c)};margin-right:4px"></i>${l}</span>`).join('') : `${ni(r.info.triangles)} ${tL('triangoli della mesh originale', 'triangles of the original mesh')}`;
}
$$('#vtabs button').forEach(b => b.onclick = () => {
  view = b.dataset.v; picking = false;
  if (view === 'tav') { pane = 'tav'; requestDraw(true); }
  render(); GL.colors(); GL.draw();
});

// ------------------------------------------------------------------ file
const fileIn = $('#file');
fileIn.onchange = () => { if (fileIn.files[0]) load(fileIn.files[0]); fileIn.value = ''; };
const viewEl = $('#view');
for (const el of [document.body]) {
  el.addEventListener('dragover', (e) => { e.preventDefault(); const d = $('#drop'); if (d) d.classList.add('on'); });
  el.addEventListener('dragleave', () => { const d = $('#drop'); if (d) d.classList.remove('on'); });
  el.addEventListener('drop', (e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) load(f); });
}
function load(f) {
  if (!/\.(stl|3mf|obj)$/i.test(f.name)) { toast(tL('Servono file STL, 3MF o OBJ', 'STL, 3MF or OBJ files only')); return; }
  file = f; mesh = null; result = null; ORI = [1, 0, 0, 0, 1, 0, 0, 0, 1]; title = ''; sheetInfo = null; picking = false; $('#sheetIn').innerHTML = ''; GL.setModel(ORI); render(); run();
}
const baseName = () => (file ? file.name.replace(/\.(stl|3mf|obj)$/i, '') : 'pezzo');
let tick = null;
function run() {
  if (!file || busy) return;
  busy = true; result = null; render();
  let p = 5; clearInterval(tick); tick = setInterval(() => { p = Math.min(92, p + (95 - p) * 0.06); const b = $('#barIn'); if (b) b.style.width = p + '%'; }, 200);
  file.arrayBuffer().then((buf) => send({ type: 'convert', name: file.name, base: baseName(), buf, opt: opts() }));
}
// tutti i messaggi del worker
function onMsg(ev) {
  const d = ev.data;
  if (d.type === 'mesh') { mesh = d; render(); return; }
  if (d.type === 'sheet') { showSheet(d); return; }
  if (d.type === 'file') { gotFile(d); return; }
  if (d.type === 'error' && (d.op === 'draw' || d.op === 'export')) { drawing = false; toast(tL('Tavola non riuscita: ', 'Drawing failed: ') + esc(d.message)); return; }
  clearInterval(tick); busy = false;
  if (d.type === 'error') {
    let m = d.message; const op = /mesh non chiusa: (\d+) bordi aperti, (\d+) spigoli non manifold/.exec(m);
    if (op) m = tL(`La mesh non è chiusa (${op[1]} bordi aperti, ${op[2]} spigoli non manifold): ripara il file (es. nello slicer) e riprova.`, `The mesh is not closed (${op[1]} open edges, ${op[2]} non-manifold edges): repair the file (e.g. in your slicer) and try again.`);
    else if (/ricostruzione non riuscita/.test(m)) m = tL('Ricostruzione non riuscita: prova con una tolleranza più grande.', 'Rebuild failed: try a larger tolerance.');
    result = { error: m }; render(); return;
  }
  result = d; GL.setMesh(d.V, d.F, d.E, d.K, d.FI); render();
  if (pane === 'tav' || view === 'tav') requestDraw(true);
}
function download() {
  if (!result || !result.text) return;
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([result.text], { type: 'application/step' })); a.download = baseName() + '.step';
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  toast(tL('STEP scaricato', 'STEP downloaded'));
}


// ------------------------------------------------------------------ tavola tecnica
const TBD = () => tL('DA DEFINIRE', 'TO BE SPECIFIED');
function tavPane(h) {
  const si = sheetInfo, opt = (v, l, cur) => `<option value="${v}" ${String(cur) === String(v) ? 'selected' : ''}>${l}</option>`;
  const fld = (id, label, val, ph, list) => `<label class="f">${label}<input id="${id}" value="${esc(val || '')}" placeholder="${esc(ph || TBD())}" ${list ? `list="${list}"` : ''} autocomplete="off"></label>`;
  h.push(`<h2>${tL('Orientamento', 'Orientation')}</h2>
  <p class="small">${tL('La faccia d’appoggio va in basso, la vista frontale guarda il pezzo da davanti. Vale solo per la tavola: lo STEP resta com’è.', 'The resting face goes at the bottom and the front view looks at the part from the front. It only affects the drawing: the STEP stays as it is.')}</p>
  <div class="btns"><button class="btn ${picking ? 'pri' : ''}" id="tPick">${picking ? tL('Clicca la faccia nel 3D…', 'Click the face in 3D…') : tL('Scegli la faccia d’appoggio', 'Pick the resting face')}</button></div>
  <div class="chips" style="margin-top:8px">
    <button class="chip" data-o="rot">${tL('Ruota 90°', 'Rotate 90°')}</button><button class="chip" data-o="flip">${tL('Capovolgi', 'Flip')}</button>
    <button class="chip" data-o="X">${tL('X in alto', 'X up')}</button><button class="chip" data-o="Y">${tL('Y in alto', 'Y up')}</button><button class="chip" data-o="Z">${tL('Z in alto', 'Z up')}</button>
  </div>
  <h2>${tL('Foglio', 'Sheet')}</h2>
  <div class="row">
    <label class="f">${tL('Formato', 'Size')}<select id="tSheet">${opt('auto', tL('Automatico', 'Automatic'), T.sheet)}${opt('A4', 'A4', T.sheet)}${opt('A3', 'A3', T.sheet)}${opt('A', 'ANSI A', T.sheet)}${opt('B', 'ANSI B', T.sheet)}</select></label>
    <label class="f">${tL('Unità', 'Units')}<select id="tUnits">${opt('mm', 'mm', T.units)}${opt('in', tL('pollici', 'inches'), T.units)}</select></label>
  </div>
  <div class="row">
    <label class="f">${tL('Metodo di proiezione', 'Projection')}<select id="tMethod">${opt('iso', tL('ISO · primo diedro', 'ISO · first angle'), T.method)}${opt('us', tL('ASME · terzo diedro', 'ASME · third angle'), T.method)}</select></label>
    <label class="f">${tL('Scala', 'Scale')}<select id="tScale">${opt(0, tL('Automatica', 'Automatic'), T.scale)}${[5, 2, 1, 0.5, 0.2, 0.1, 0.05].map(v => opt(v, v >= 1 ? v + ':1' : '1:' + Math.round(1 / v), T.scale)).join('')}</select></label>
  </div>
  <label class="chk"><input type="checkbox" id="tDims" ${T.dims ? 'checked' : ''}> ${tL('Quote, fori e raggi', 'Dimensions, holes and radii')}</label>
  <label class="chk"><input type="checkbox" id="tHidden" ${T.hidden ? 'checked' : ''}> ${tL('Linee nascoste', 'Hidden lines')}</label>
  <label class="chk"><input type="checkbox" id="tAxes" ${T.axes ? 'checked' : ''}> ${tL('Assi e segni di centro', 'Axes and center marks')}</label>
  <label class="chk"><input type="checkbox" id="tIso" ${T.iso ? 'checked' : ''}> ${tL('Vista isometrica', 'Isometric view')}</label>
  <h2>${tL('Cartiglio', 'Title block')}</h2>
  ${fld('tTitle', tL('Titolo', 'Title'), title, baseName())}
  <div class="row">${fld('tNumber', tL('N. disegno', 'Drawing no.'), T.number)}${fld('tRev', tL('Revisione', 'Revision'), T.rev)}</div>
  <div class="row">${fld('tMaterial', tL('Materiale', 'Material'), T.material, '', 'matList')}${fld('tFinish', tL('Finitura', 'Finish'), T.finish)}</div>
  ${fld('tAuthor', tL('Disegnato da', 'Drawn by'), T.author)}
  <datalist id="matList">${['PLA', 'PETG', 'ABS', 'ASA', 'PA12', 'PC', 'TPU 95A', tL('Alluminio EN AW-6082', 'Aluminium 6061-T6'), tL('Acciaio S235JR', 'Steel 1018'), tL('Acciaio inox AISI 304', 'Stainless steel 304'), 'POM-C'].map(m => `<option value="${esc(m)}">`).join('')}</datalist>
  <label class="f" ${T.units === 'in' ? 'hidden' : ''}>${tL('Tolleranze generali', 'General tolerances')}<select id="tTol">${[['f', tL('ISO 2768-f · fine', 'ISO 2768-f · fine')], ['m', tL('ISO 2768-m · media', 'ISO 2768-m · medium')], ['c', tL('ISO 2768-c · grossolana', 'ISO 2768-c · coarse')], ['v', tL('ISO 2768-v · molto grossolana', 'ISO 2768-v · very coarse')]].map(([v, l]) => opt(v, l, T.tol)).join('')}</select></label>
  <h2>${tL('Esporta', 'Export')}</h2>
  <div id="tavInfo" class="small">${si ? tavInfoText(si) : tL('Preparo la tavola…', 'Preparing the drawing…')}</div>
  <div class="btns"><button class="btn pri" data-x="pdf">PDF</button><button class="btn" data-x="dxf">DXF</button><button class="btn" data-x="svg">SVG</button><button class="btn" data-x="plot">${tL('Disegna con Tratto', 'Draw with Tratto')}</button></div>
  <p class="small">${tL('PDF in scala reale da stampare, DXF con layer separati (visibili, nascoste, assi, quote, cartiglio) da aprire nel CAD, SVG per il web o per la penna della stampante con Tratto.', 'Real-scale PDF to print, DXF with separate layers (visible, hidden, axes, dimensions, title block) for your CAD, SVG for the web or for the printer pen with Tratto.')}</p>
  <div class="note info">${tL('È una bozza ricavata dalla mesh: controlla quote, tolleranze e i campi «DA DEFINIRE» prima di usarla in produzione.', 'It is a draft built from the mesh: check dimensions, tolerances and the «TO BE SPECIFIED» fields before using it for production.')}</div>`);
}
function tavInfoText(si) {
  const sh = si.sheet === 'A' || si.sheet === 'B' ? 'ANSI ' + si.sheet : si.sheet;
  const parts = [`${tL('Foglio', 'Sheet')} <b>${sh}</b>`, `${tL('scala', 'scale')} <b>${esc(si.scale)}</b>`];
  if (si.info) { parts.push(`${si.info.holes} ${si.info.holes === 1 ? tL('foro', 'hole') : tL('fori', 'holes')}`); parts.push(`${si.info.dims} ${tL('quote', 'dimensions')}`); }
  return parts.join(' · ') + (si.fit === false ? `<div class="note warn">${tL('Alla scala scelta il pezzo non sta nel foglio: scegli una scala più piccola o un foglio più grande.', 'At the chosen scale the part does not fit the sheet: pick a smaller scale or a larger sheet.')}</div>` : '');
}
function bindTav() {
  if (!$('#tSheet')) return;
  const sel = { tSheet: 'sheet', tUnits: 'units', tMethod: 'method', tScale: 'scale', tTol: 'tol' };
  for (const [id, k] of Object.entries(sel)) $('#' + id).onchange = (e) => { T[k] = k === 'scale' ? +e.target.value : e.target.value; tavStore.set(T); if (k === 'units') render(); requestDraw(true); };
  const chk = { tDims: 'dims', tHidden: 'hidden', tAxes: 'axes', tIso: 'iso' };
  for (const [id, k] of Object.entries(chk)) $('#' + id).onchange = (e) => { T[k] = e.target.checked; tavStore.set(T); requestDraw(true); };
  const txt = { tNumber: 'number', tRev: 'rev', tMaterial: 'material', tFinish: 'finish', tAuthor: 'author' };
  for (const [id, k] of Object.entries(txt)) $('#' + id).oninput = (e) => { T[k] = e.target.value; tavStore.set(T); if (k === 'author') { try { localStorage.setItem('tratto.author', T.author); } catch (er) {} } requestDraw(); };
  $('#tTitle').oninput = (e) => { title = e.target.value; requestDraw(); };
  $('#tPick').onclick = () => { picking = !picking; if (picking) { view = 'cad'; toast(tL('Clicca nel 3D la faccia su cui appoggiare il pezzo', 'Click in 3D the face the part should rest on')); } render(); GL.colors(); GL.draw(); };
  $$('[data-o]').forEach(b => b.onclick = () => orient(b.dataset.o));
  $$('[data-x]').forEach(b => b.onclick = () => exportSheet(b.dataset.x));
}
// orientamento: matrice 3×3 per righe, x' = R x
const mm3 = (A, B) => { const o = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o.push(A[i * 3] * B[j] + A[i * 3 + 1] * B[3 + j] + A[i * 3 + 2] * B[6 + j]); return o; };
function orient(op) {
  if (op === 'rot') ORI = mm3([0, -1, 0, 1, 0, 0, 0, 0, 1], ORI);
  else if (op === 'flip') ORI = mm3([1, 0, 0, 0, -1, 0, 0, 0, -1], ORI);
  else if (op === 'X') ORI = [0, 0, -1, 0, 1, 0, 1, 0, 0];
  else if (op === 'Y') ORI = [1, 0, 0, 0, 0, -1, 0, 1, 0];
  else if (op === 'Z') ORI = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  ORI = ORI.map(x => (Math.abs(x) < 1e-12 ? 0 : x));
  GL.setModel(ORI); GL.draw(); requestDraw(true);
}
// la normale esterna della faccia scelta va verso il basso (−Z)
function standOn(n) {
  const t = [0, 0, -1], c = n[0] * t[0] + n[1] * t[1] + n[2] * t[2];
  let R;
  if (c < -0.999999) R = [1, 0, 0, 0, -1, 0, 0, 0, -1];
  else { const v = [n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]], k = 1 / (1 + c);
    const V = [0, -v[2], v[1], v[2], 0, -v[0], -v[1], v[0], 0], V2 = mm3(V, V); R = [1, 0, 0, 0, 1, 0, 0, 0, 1].map((x, i) => x + V[i] + V2[i] * k); }
  ORI = R.map(x => (Math.abs(x) < 1e-9 ? 0 : Math.abs(Math.abs(x) - 1) < 1e-9 ? Math.sign(x) : x));
  picking = false; GL.setModel(ORI); view = 'tav'; pane = 'tav'; render(); GL.colors(); GL.draw(); requestDraw(true);
  toast(tL('Faccia d’appoggio impostata', 'Resting face set'));
}
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && picking) { picking = false; render(); } });
let drawTimer = null, drawing = false;
function tavOpts() {
  return { R: ORI, sheet: T.sheet, units: T.units, method: T.method, scale: +T.scale || 0, dims: T.dims, hidden: T.hidden, axes: T.axes, iso: T.iso, tol: T.tol,
    title: title || baseName(), number: T.number, material: T.material, finish: T.finish, author: T.author, rev: T.rev, lang: LANG, date: new Date().toISOString().slice(0, 10) };
}
function requestDraw(now) {
  if (!result || result.error) return;
  clearTimeout(drawTimer);
  const go = () => { drawTimer = null; drawing = true; send({ type: 'draw', opt: tavOpts() }); };
  if (now) go(); else drawTimer = setTimeout(go, 350);
}
function showSheet(d) {
  drawing = false; sheetInfo = d;
  const host = $('#sheetIn'), first = !host.firstChild;
  host.innerHTML = d.svg.replace(/^<\?xml[^>]*>\s*/, '');
  const sv = host.querySelector('svg'); if (sv) { sv.removeAttribute('width'); sv.removeAttribute('height'); }
  SV.size(d.W, d.H, first);
  const inf = $('#tavInfo'); if (inf) inf.innerHTML = tavInfoText(d);
}
// anteprima del foglio: trascina per spostare, rotella per ingrandire, doppio clic per adattare
const SV = (() => {
  const box = $('#sheetView'), inner = $('#sheetIn'); let W = 420, H = 297, z = 1, tx = 0, ty = 0, base = 1, needFit = true;
  const apply = () => { inner.style.width = W * base + 'px'; inner.style.height = H * base + 'px'; inner.style.transform = `translate(${tx}px,${ty}px) scale(${z})`; };
  const fit = () => { needFit = !box.clientWidth; const cw = box.clientWidth || 800, ch = box.clientHeight || 600; base = Math.min((cw - 40) / W, (ch - 40) / H); z = 1; tx = (cw - W * base) / 2; ty = (ch - H * base) / 2; apply(); };
  let drag = null;
  box.addEventListener('pointerdown', (e) => { if (e.target.closest('.vtabs')) return; drag = { x: e.clientX, y: e.clientY }; box.setPointerCapture(e.pointerId); });
  box.addEventListener('pointermove', (e) => { if (!drag) return; tx += e.clientX - drag.x; ty += e.clientY - drag.y; drag = { x: e.clientX, y: e.clientY }; apply(); });
  box.addEventListener('pointerup', () => { drag = null; });
  box.addEventListener('wheel', (e) => { e.preventDefault(); const r = box.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top, k = Math.exp(-e.deltaY * 0.0015), nz = Math.max(0.3, Math.min(12, z * k)); tx = mx - (mx - tx) * nz / z; ty = my - (my - ty) * nz / z; z = nz; apply(); }, { passive: false });
  box.addEventListener('dblclick', fit);
  window.addEventListener('resize', () => { if (!box.hidden) fit(); });
  return { size(w, h, refit) { const changed = w !== W || h !== H; W = w; H = h; if (refit || changed || needFit) fit(); else apply(); }, fit };
})();
function exportSheet(fmt) {
  if (!result || result.error) return;
  if (drawTimer || !sheetInfo) requestDraw(true);
  send({ type: 'export', fmt });
}
function gotFile(d) {
  const name = (title || baseName()).replace(/[\\/:*?"<>|]+/g, '_') + '_' + tL('tavola', 'drawing');
  if (d.fmt === 'plot') {
    try { localStorage.setItem('tratto.handoff', JSON.stringify({ name: name + '.svg', svg: d.data, t: Date.now() })); }
    catch (e) { toast(tL('Tavola troppo grande da passare a Tratto: scarica l’SVG e aprilo in Tratto.', 'Drawing too large to pass to Tratto: download the SVG and open it in Tratto.')); return; }
    const u = new URL(location.protocol === 'file:' ? '../tratto/index.html' : '../tratto/', location.href); u.searchParams.set('import', 'solido'); u.searchParams.set('lang', LANG);
    const w = window.open(u.href, '_blank'); if (!w) location.assign(u.href);
    return;
  }
  const type = d.fmt === 'pdf' ? 'application/pdf' : d.fmt === 'dxf' ? 'application/dxf' : 'image/svg+xml';
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([d.data], { type })); a.download = name + '.' + d.fmt;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  toast(d.fmt.toUpperCase() + ' ' + tL('scaricato', 'downloaded'));
}

// ------------------------------------------------------------------ anteprima WebGL (senza librerie)
const GL = (() => {
  const cv = $('#pv'), gl = cv.getContext('webgl', { antialias: true });
  if (!gl) return { setMesh() {}, colors() {}, draw() {} };
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
  const prog = (vs, fs) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p); return p; };
  const P = prog('attribute vec3 p;attribute vec3 n;attribute vec3 c;uniform mat4 m;varying vec3 vn;varying vec3 vc;void main(){gl_Position=m*vec4(p,1.0);vn=n;vc=c;}',
    'precision mediump float;varying vec3 vn;varying vec3 vc;uniform vec3 l;void main(){vec3 n=normalize(vn);float d=abs(dot(n,l));float h=0.5+0.5*n.z;gl_FragColor=vec4(vc*(0.38+0.5*d+0.12*h),1.0);}');
  const PL = prog('attribute vec3 p;uniform mat4 m;void main(){gl_Position=m*vec4(p,1.0);gl_Position.z-=0.0006*gl_Position.w;}', 'precision mediump float;uniform vec4 col;void main(){gl_FragColor=col;}');
  const bP = gl.createBuffer(), bN = gl.createBuffer(), bC = gl.createBuffer(), bE = gl.createBuffer(), bW = gl.createBuffer();
  let n = 0, ne = 0, nw = 0, K = null, ctr = [0, 0, 0], rad = 1, yaw = -0.7, pitch = 0.55, dist = 3, pan = [0, 0];
  let Rm = [1, 0, 0, 0, 1, 0, 0, 0, 1], SV0 = null, SF0 = null, FI0 = null; // orientamento della tavola e mesh per il clic sulle facce
  const rotv = (R, v) => [R[0] * v[0] + R[1] * v[1] + R[2] * v[2], R[3] * v[0] + R[4] * v[1] + R[5] * v[2], R[6] * v[0] + R[7] * v[1] + R[8] * v[2]];
  const rotT = (R, v) => [R[0] * v[0] + R[3] * v[1] + R[6] * v[2], R[1] * v[0] + R[4] * v[1] + R[7] * v[2], R[2] * v[0] + R[5] * v[1] + R[8] * v[2]];
  function setModel(R) { Rm = R.slice(); }
  function setMesh(V, F, E, kinds, FI) {
    SV0 = V; SF0 = F; FI0 = FI || null;
    const nt = F.length / 3, pos = new Float32Array(nt * 9), nor = new Float32Array(nt * 9);
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    for (let i = 0; i < V.length; i += 3) { x0 = Math.min(x0, V[i]); x1 = Math.max(x1, V[i]); y0 = Math.min(y0, V[i + 1]); y1 = Math.max(y1, V[i + 1]); z0 = Math.min(z0, V[i + 2]); z1 = Math.max(z1, V[i + 2]); }
    ctr = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]; rad = Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 || 1; dist = rad * 2.6; pan = [0, 0];
    for (let t = 0; t < nt; t++) {
      const a = F[t * 3] * 3, b = F[t * 3 + 1] * 3, c = F[t * 3 + 2] * 3;
      const ux = V[b] - V[a], uy = V[b + 1] - V[a + 1], uz = V[b + 2] - V[a + 2], vx = V[c] - V[a], vy = V[c + 1] - V[a + 1], vz = V[c + 2] - V[a + 2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      for (let k = 0; k < 3; k++) { const s = F[t * 3 + k] * 3, o = t * 9 + k * 3; pos[o] = V[s]; pos[o + 1] = V[s + 1]; pos[o + 2] = V[s + 2]; nor[o] = nx; nor[o + 1] = ny; nor[o + 2] = nz; }
    }
    // spigoli di tutti i triangoli, per la vista «Triangoli»
    const W = new Float32Array(nt * 18); for (let t = 0; t < nt; t++) for (let k = 0; k < 3; k++) { const a = t * 9 + k * 3, b = t * 9 + ((k + 1) % 3) * 3, o = t * 18 + k * 6; W[o] = pos[a]; W[o + 1] = pos[a + 1]; W[o + 2] = pos[a + 2]; W[o + 3] = pos[b]; W[o + 4] = pos[b + 1]; W[o + 5] = pos[b + 2]; }
    gl.bindBuffer(gl.ARRAY_BUFFER, bP); gl.bufferData(gl.ARRAY_BUFFER, pos, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, bN); gl.bufferData(gl.ARRAY_BUFFER, nor, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, bE); gl.bufferData(gl.ARRAY_BUFFER, E, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, bW); gl.bufferData(gl.ARRAY_BUFFER, W, gl.STATIC_DRAW);
    n = nt * 3; ne = E.length / 3; nw = W.length / 3; K = kinds; colors(); draw();
  }
  function colors() {
    if (!n) return; const col = new Float32Array(n * 3);
    for (let t = 0; t < n / 3; t++) { const c = view === 'cad' ? KINDS[K[t]][2] : [0.78, 0.78, 0.76]; for (let k = 0; k < 3; k++) col.set(c, t * 9 + k * 3); }
    gl.bindBuffer(gl.ARRAY_BUFFER, bC); gl.bufferData(gl.ARRAY_BUFFER, col, gl.STATIC_DRAW);
  }
  const mat = () => { // proiezione * vista, colonne
    const w = cv.clientWidth || 1, h = cv.clientHeight || 1, f = 1 / Math.tan(0.35), near = dist * 0.05, far = dist * 4 + rad * 4;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), spp = Math.sin(pitch);
    const fw = [cp * cy, cp * sy, spp], rt = [-sy, cy, 0], up = [-spp * cy, -spp * sy, cp]; // z in alto
    const c2 = rotv(Rm, ctr), eye = [c2[0] + fw[0] * dist + rt[0] * pan[0] + up[0] * pan[1], c2[1] + fw[1] * dist + rt[1] * pan[0] + up[1] * pan[1], c2[2] + fw[2] * dist + up[2] * pan[1]];
    const z = fw, x = rt, y = up, d = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const V0 = [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -d(x, eye), -d(y, eye), -d(z, eye), 1];
    // vista × modello (orientamento della tavola), matrici per colonne
    const Md = [Rm[0], Rm[3], Rm[6], 0, Rm[1], Rm[4], Rm[7], 0, Rm[2], Rm[5], Rm[8], 0, 0, 0, 0, 1];
    const Vw = new Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let sm = 0; for (let k = 0; k < 4; k++) sm += V0[k * 4 + j] * Md[i * 4 + k]; Vw[i * 4 + j] = sm; }
    const Pm = [f * h / w, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0];
    const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += Pm[k * 4 + j] * Vw[i * 4 + k]; o[i * 4 + j] = s; }
    return { o, fw, rt, up, eye, f, w, h };
  };
  function draw() {
    const dpr = Math.min(2, window.devicePixelRatio || 1), w = Math.round(cv.clientWidth * dpr), h = Math.round(cv.clientHeight * dpr);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    gl.viewport(0, 0, w, h); gl.clearColor(0.85, 0.835, 0.8, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
    if (!n) return; const { o, fw } = mat();
    gl.useProgram(P); gl.uniformMatrix4fv(gl.getUniformLocation(P, 'm'), false, o); const lw = rotT(Rm, [fw[0] * 0.8 + 0.2, fw[1] * 0.8 + 0.1, fw[2] * 0.8 + 0.4]); gl.uniform3f(gl.getUniformLocation(P, 'l'), lw[0], lw[1], lw[2]);
    const at = (pr, name, buf) => { const l = gl.getAttribLocation(pr, name); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 3, gl.FLOAT, false, 0, 0); return l; };
    const l1 = at(P, 'p', bP), l2 = at(P, 'n', bN), l3 = at(P, 'c', bC); gl.drawArrays(gl.TRIANGLES, 0, n);
    gl.disableVertexAttribArray(l2); gl.disableVertexAttribArray(l3);
    gl.useProgram(PL); gl.uniformMatrix4fv(gl.getUniformLocation(PL, 'm'), false, o);
    if (view === 'cad') { gl.uniform4f(gl.getUniformLocation(PL, 'col'), 0.11, 0.14, 0.2, 1); at(PL, 'p', bE); gl.drawArrays(gl.LINES, 0, ne); }
    else { gl.uniform4f(gl.getUniformLocation(PL, 'col'), 0.25, 0.27, 0.32, 1); at(PL, 'p', bW); gl.drawArrays(gl.LINES, 0, nw); }
    gl.disableVertexAttribArray(l1);
  }
  // rotazione, spostamento (tasto destro o due dita), zoom
  let drag = null; const pts = new Map();
  cv.addEventListener('contextmenu', (e) => e.preventDefault());
  cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); drag = { x: e.clientX, y: e.clientY, b: e.button, d0: null, x0: e.clientX, y0: e.clientY, moved: 0 }; });
  cv.addEventListener('pointermove', (e) => {
    if (!drag || !pts.has(e.pointerId)) return; const prev = pts.get(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
    const dx = e.clientX - prev[0], dy = e.clientY - prev[1]; drag.moved += Math.abs(dx) + Math.abs(dy);
    if (pts.size === 2) { const [a, b] = [...pts.values()], dd = Math.hypot(a[0] - b[0], a[1] - b[1]); if (drag.d0) dist = Math.max(rad * 0.3, Math.min(rad * 20, dist * drag.d0 / dd)); drag.d0 = dd; const k = dist / (cv.clientHeight || 1); pan[0] -= dx * k * 0.5; pan[1] += dy * k * 0.5; }
    else if (drag.b === 2 || e.shiftKey) { const k = dist / (cv.clientHeight || 1); pan[0] -= dx * k; pan[1] += dy * k; }
    else { yaw -= dx * 0.008; pitch = Math.max(-1.5, Math.min(1.5, pitch + dy * 0.008)); }
    draw();
  });
  const up = (e) => {
    if (picking && drag && drag.moved < 5 && pts.size === 1 && e.type === 'pointerup') { const r = cv.getBoundingClientRect(), nrm = pickNormal(e.clientX - r.left, e.clientY - r.top); if (nrm) standOn(nrm); }
    pts.delete(e.pointerId); if (!pts.size) drag = null; else if (drag) drag.d0 = null;
  };
  // raggio dal pixel cliccato: triangolo più vicino, poi normale media della sua faccia (area pesata)
  function pickNormal(px, py) {
    if (!SV0 || !SF0) return null;
    const { rt, up: upv, fw, eye, f, w, h } = mat(), nx = (2 * px / w - 1) * (w / h) / f, ny = (1 - 2 * py / h) / f;
    const dW = [-fw[0] + rt[0] * nx + upv[0] * ny, -fw[1] + rt[1] * nx + upv[1] * ny, -fw[2] + rt[2] * nx + upv[2] * ny];
    const O = rotT(Rm, eye), D = rotT(Rm, dW), V = SV0, F = SF0; let best = Infinity, bt = -1;
    for (let t = 0; t < F.length / 3; t++) {
      const a = F[t * 3] * 3, b = F[t * 3 + 1] * 3, c = F[t * 3 + 2] * 3;
      const e1 = [V[b] - V[a], V[b + 1] - V[a + 1], V[b + 2] - V[a + 2]], e2 = [V[c] - V[a], V[c + 1] - V[a + 1], V[c + 2] - V[a + 2]];
      const p = [D[1] * e2[2] - D[2] * e2[1], D[2] * e2[0] - D[0] * e2[2], D[0] * e2[1] - D[1] * e2[0]], det = e1[0] * p[0] + e1[1] * p[1] + e1[2] * p[2];
      if (Math.abs(det) < 1e-12) continue; const inv = 1 / det, tv = [O[0] - V[a], O[1] - V[a + 1], O[2] - V[a + 2]];
      const u = (tv[0] * p[0] + tv[1] * p[1] + tv[2] * p[2]) * inv; if (u < 0 || u > 1) continue;
      const q = [tv[1] * e1[2] - tv[2] * e1[1], tv[2] * e1[0] - tv[0] * e1[2], tv[0] * e1[1] - tv[1] * e1[0]], v = (D[0] * q[0] + D[1] * q[1] + D[2] * q[2]) * inv; if (v < 0 || u + v > 1) continue;
      const tt = (e2[0] * q[0] + e2[1] * q[1] + e2[2] * q[2]) * inv; if (tt > 1e-6 && tt < best) { best = tt; bt = t; }
    }
    if (bt < 0) return null;
    const id = FI0 ? FI0[bt] : -1, acc = [0, 0, 0];
    for (let t = 0; t < F.length / 3; t++) {
      if (id >= 0 ? FI0[t] !== id : t !== bt) continue;
      const a = F[t * 3] * 3, b = F[t * 3 + 1] * 3, c = F[t * 3 + 2] * 3;
      const e1 = [V[b] - V[a], V[b + 1] - V[a + 1], V[b + 2] - V[a + 2]], e2 = [V[c] - V[a], V[c + 1] - V[a + 1], V[c + 2] - V[a + 2]];
      acc[0] += e1[1] * e2[2] - e1[2] * e2[1]; acc[1] += e1[2] * e2[0] - e1[0] * e2[2]; acc[2] += e1[0] * e2[1] - e1[1] * e2[0];
    }
    const L = Math.hypot(acc[0], acc[1], acc[2]); if (L < 1e-12) return null;
    return [acc[0] / L, acc[1] / L, acc[2] / L];
  }
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', (e) => { e.preventDefault(); dist = Math.max(rad * 0.3, Math.min(rad * 20, dist * Math.exp(e.deltaY * 0.001))); draw(); }, { passive: false });
  cv.addEventListener('dblclick', () => { pan = [0, 0]; dist = rad * 2.6; draw(); });
  window.addEventListener('resize', draw);
  return { setMesh, colors, draw, setModel };
})();

render(); GL.draw();
})();
