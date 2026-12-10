(function () {
'use strict';
const VERSION = 'v0.1'; // v0.1: prima versione — da STL/3MF/OBJ a STEP AP214 con facce piane, cilindriche, coniche, sferiche e toroidali, spigoli esatti (rette, archi, B-spline), quote e assi arrotondati come al CAD; anteprima 3D colorata per tipo di superficie; conversione in un worker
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
let file = null, mesh = null, result = null, busy = false, view = 'cad';

// ------------------------------------------------------------------ worker: il core gira fuori dalla pagina
const coreSrc = $('#solidoCore').textContent;
const glue = `
self.onmessage = function (ev) {
  const d = ev.data, C = self.MESH2STEP, t0 = Date.now();
  try {
    const M = C.buildMesh(C.parseFile(d.name, d.buf));
    self.postMessage({ type: 'mesh', tris: M.F.length / 3, bbox: M.bbox, open: M.open, nonManifold: M.nonManifold });
    const r = C.convert(M, d.opt), w = r.write(d.base);
    // spigoli fra facce diverse, per disegnarli nell'anteprima
    const L = []; for (let h = 0; h < M.F.length; h++) { const g = M.opp[h]; if (g < h) continue; if (r.faceId[(h / 3) | 0] === r.faceId[(g / 3) | 0]) continue; const a = M.F[h], b = M.F[h - (h % 3) + ((h % 3) + 1) % 3]; L.push(M.V[a * 3], M.V[a * 3 + 1], M.V[a * 3 + 2], M.V[b * 3], M.V[b * 3 + 1], M.V[b * 3 + 2]); }
    const V = Float32Array.from(M.V), F = Uint32Array.from(M.F), E = Float32Array.from(L), K = r.faceKind;
    self.postMessage({ type: 'done', V, F, E, K, text: w.text, stats: w.stats, faces: w.faces, solids: w.solids, info: Object.assign({}, r.info, { log: undefined }), ms: Date.now() - t0 }, [V.buffer, F.buffer, E.buffer, K.buffer]);
  } catch (e) { self.postMessage({ type: 'error', message: String(e && e.message || e) }); }
};`;
let worker = null;
function makeWorker() {
  try { const url = URL.createObjectURL(new Blob([coreSrc, glue], { type: 'text/javascript' })); return new Worker(url); } catch (e) { return null; }
}
// senza worker (alcuni browser con file://): stesso codice nella pagina
function runInline(msg, cb) {
  if (!window.MESH2STEP) { const s = document.createElement('script'); s.textContent = coreSrc; document.head.appendChild(s); }
  const fake = { postMessage: (m) => cb({ data: m }) };
  const fn = new Function('self', glue + '\nreturn self.onmessage;');
  const box = { MESH2STEP: window.MESH2STEP, postMessage: fake.postMessage };
  setTimeout(() => fn(box)({ data: msg }), 30);
}

// ------------------------------------------------------------------ interfaccia
function opts() { return { tol: S.tolAuto ? 0 : Math.max(1e-5, +S.tol || 0.01), softAng: +S.soft || 35, grid: +S.grid || 0, snapAng: S.snap ? 0.1 : 0 }; }
function render() {
  const r = result, side = $('#side'), h = [];
  h.push(`<h2>${tL('File', 'File')}</h2>
  <div class="drop" id="drop"><b>${file ? esc(file.name) : tL('Trascina qui un STL, 3MF o OBJ', 'Drop an STL, 3MF or OBJ here')}</b>
  <span class="small">${mesh ? `${ni(mesh.tris)} ${tL('triangoli', 'triangles')} · ${nf(mesh.bbox[3] - mesh.bbox[0], 1)} × ${nf(mesh.bbox[4] - mesh.bbox[1], 1)} × ${nf(mesh.bbox[5] - mesh.bbox[2], 1)} mm` : tL('oppure tocca per sceglierlo', 'or tap to choose it')}</span></div>`);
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
    <div class="btns"><button class="btn pri" id="dl">${tL('Scarica STEP', 'Download STEP')}</button></div>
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
  side.innerHTML = h.join('');
  const drop = $('#drop');
  drop.onclick = () => $('#file').click();
  $('#oAuto').onchange = (e) => { S.tolAuto = e.target.checked; persist(); render(); };
  if ($('#oTol')) $('#oTol').onchange = (e) => { S.tol = +e.target.value || 0.01; persist(); };
  $('#oSoft').oninput = (e) => { S.soft = +e.target.value; e.target.nextElementSibling.textContent = S.soft + '°'; persist(); };
  $('#oGrid').onchange = (e) => { S.grid = +e.target.value; persist(); };
  $('#oSnap').onchange = (e) => { S.snap = e.target.checked; persist(); };
  $('#go').onclick = run;
  if ($('#dl')) $('#dl').onclick = download;
  $('#empty').hidden = !!file; $('#empty').textContent = tL('Carica un STL per vedere il pezzo', 'Load an STL to see the part');
  $('#vtabs').hidden = !(r && !r.error);
  $$('#vtabs button').forEach(b => { b.textContent = b.dataset.v === 'cad' ? tL('Facce', 'Faces') : tL('Triangoli', 'Triangles'); b.classList.toggle('on', b.dataset.v === view); });
  hud();
}
function hud() {
  const H = $('#hud'), r = result;
  if (!r || r.error) { H.hidden = true; return; }
  H.hidden = false;
  H.innerHTML = view === 'cad' ? KINDS.filter(([k]) => r.stats[k]).map(([, l, c]) => `<span style="margin-right:10px"><i style="display:inline-block;width:10px;height:10px;border-radius:2px;background:${hex(c)};margin-right:4px"></i>${l}</span>`).join('') : `${ni(r.info.triangles)} ${tL('triangoli della mesh originale', 'triangles of the original mesh')}`;
}
$$('#vtabs button').forEach(b => b.onclick = () => { view = b.dataset.v; render(); GL.colors(); GL.draw(); });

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
  file = f; mesh = null; result = null; render(); run();
}
const baseName = () => (file ? file.name.replace(/\.(stl|3mf|obj)$/i, '') : 'pezzo');
function run() {
  if (!file || busy) return;
  busy = true; result = null; render();
  let p = 5; const tick = setInterval(() => { p = Math.min(92, p + (95 - p) * 0.06); const b = $('#barIn'); if (b) b.style.width = p + '%'; }, 200);
  file.arrayBuffer().then((buf) => {
    const msg = { name: file.name, base: baseName(), buf, opt: opts() };
    const onMsg = (ev) => {
      const d = ev.data;
      if (d.type === 'mesh') { mesh = d; render(); return; }
      clearInterval(tick); busy = false;
      if (d.type === 'error') {
        let m = d.message; const op = /mesh non chiusa: (\d+) bordi aperti, (\d+) spigoli non manifold/.exec(m);
        if (op) m = tL(`La mesh non è chiusa (${op[1]} bordi aperti, ${op[2]} spigoli non manifold): ripara il file (es. nello slicer) e riprova.`, `The mesh is not closed (${op[1]} open edges, ${op[2]} non-manifold edges): repair the file (e.g. in your slicer) and try again.`);
        else if (/ricostruzione non riuscita/.test(m)) m = tL('Ricostruzione non riuscita: prova con una tolleranza più grande.', 'Rebuild failed: try a larger tolerance.');
        result = { error: m }; render(); return;
      }
      result = d; GL.setMesh(d.V, d.F, d.E, d.K); render();
    };
    if (!worker) worker = makeWorker();
    if (worker) { worker.onmessage = onMsg; worker.onerror = () => { worker = null; runInline(msg, onMsg); }; worker.postMessage(msg); }
    else runInline(msg, onMsg);
  });
}
function download() {
  if (!result || !result.text) return;
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([result.text], { type: 'application/step' })); a.download = baseName() + '.step';
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  toast(tL('STEP scaricato', 'STEP downloaded'));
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
  function setMesh(V, F, E, kinds) {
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
    const eye = [ctr[0] + fw[0] * dist + rt[0] * pan[0] + up[0] * pan[1], ctr[1] + fw[1] * dist + rt[1] * pan[0] + up[1] * pan[1], ctr[2] + fw[2] * dist + up[2] * pan[1]];
    const z = fw, x = rt, y = up, d = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const Vw = [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -d(x, eye), -d(y, eye), -d(z, eye), 1];
    const Pm = [f * h / w, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0];
    const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += Pm[k * 4 + j] * Vw[i * 4 + k]; o[i * 4 + j] = s; }
    return { o, fw };
  };
  function draw() {
    const dpr = Math.min(2, window.devicePixelRatio || 1), w = Math.round(cv.clientWidth * dpr), h = Math.round(cv.clientHeight * dpr);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    gl.viewport(0, 0, w, h); gl.clearColor(0.85, 0.835, 0.8, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
    if (!n) return; const { o, fw } = mat();
    gl.useProgram(P); gl.uniformMatrix4fv(gl.getUniformLocation(P, 'm'), false, o); gl.uniform3f(gl.getUniformLocation(P, 'l'), fw[0] * 0.8 + 0.2, fw[1] * 0.8 + 0.1, fw[2] * 0.8 + 0.4);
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
  cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); drag = { x: e.clientX, y: e.clientY, b: e.button, d0: null }; });
  cv.addEventListener('pointermove', (e) => {
    if (!drag || !pts.has(e.pointerId)) return; const prev = pts.get(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
    const dx = e.clientX - prev[0], dy = e.clientY - prev[1];
    if (pts.size === 2) { const [a, b] = [...pts.values()], dd = Math.hypot(a[0] - b[0], a[1] - b[1]); if (drag.d0) dist = Math.max(rad * 0.3, Math.min(rad * 20, dist * drag.d0 / dd)); drag.d0 = dd; const k = dist / (cv.clientHeight || 1); pan[0] -= dx * k * 0.5; pan[1] += dy * k * 0.5; }
    else if (drag.b === 2 || e.shiftKey) { const k = dist / (cv.clientHeight || 1); pan[0] -= dx * k; pan[1] += dy * k; }
    else { yaw -= dx * 0.008; pitch = Math.max(-1.5, Math.min(1.5, pitch + dy * 0.008)); }
    draw();
  });
  const up = (e) => { pts.delete(e.pointerId); if (!pts.size) drag = null; else if (drag) drag.d0 = null; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', (e) => { e.preventDefault(); dist = Math.max(rad * 0.3, Math.min(rad * 20, dist * Math.exp(e.deltaY * 0.001))); draw(); }, { passive: false });
  cv.addEventListener('dblclick', () => { pan = [0, 0]; dist = rad * 2.6; draw(); });
  window.addEventListener('resize', draw);
  return { setMesh, colors, draw };
})();

render(); GL.draw();
})();
