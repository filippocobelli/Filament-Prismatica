(function () {
'use strict';
const VERSION = 'v0.1'; // v0.1: prima versione — scatola postale, americana, astuccio con linguette, vassoio con coperchio; misure interne, spessore del materiale; PDF 1:1 a pagine, SVG, DXF; 3MF per la taglierina UMTS (lama: pieghe e taglio; penna: disegna la fustella sul cartone)
const SB = window.SCATOLE, TR = window.TR;
const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// ------------------------------------------------------------------ lingua (come Tratto, Strati e QR)
const LANG = (() => {
  const q = new URLSearchParams(location.search).get('lang'); let l = null;
  if (q === 'it' || q === 'en') { l = q; try { localStorage.setItem('tratto.lang', q); } catch (e) {} }
  if (!l) { try { l = localStorage.getItem('tratto.lang'); } catch (e) {} }
  if (l !== 'it' && l !== 'en') l = /^it\b/i.test(navigator.language || '') ? 'it' : 'en';
  return l;
})();
window.TRATTO_LANG = LANG;
document.documentElement.lang = LANG;
const tL = (it, en) => (LANG === 'en' ? en : it);
const nf = (v, d = 0) => (+v).toFixed(d).replace('.', LANG === 'en' ? '.' : ',');
$('#tTitle').textContent = tL('fustelle su misura', 'custom dielines');
$('#tSub').textContent = tL('stampa, piega, taglia: anche con la taglierina UMTS', 'print, crease, cut: also with the UMTS cutter');
$('#langSw').textContent = LANG === 'en' ? 'IT' : 'EN';
$('#langSw').onclick = () => { const nl = LANG === 'en' ? 'it' : 'en'; try { localStorage.setItem('tratto.lang', nl); } catch (e) {} const u = new URL(location.href); u.searchParams.set('lang', nl); location.replace(u.href); };
$('#ver').textContent = VERSION;
function showSuite(e) { if (e && e.version) { $('#ver').textContent = VERSION + ' · FilamentBox ' + e.version; $('#fbBack').hidden = false; } }
if (window.FB_EDITION) showSuite(window.FB_EDITION);
else if (location.protocol.startsWith('http')) fetch('../edition.js', { cache: 'no-store' }).then(r => r.ok ? r.text() : '').then(t => { const m = /"version"\s*:\s*"([^"]+)"/.exec(t) || /version\s*:\s*['"]([^'"]+)['"]/.exec(t); if (m) showSuite({ version: m[1] }); }).catch(() => {});
$('#fbBack').addEventListener('click', (e) => { e.preventDefault(); location.assign(new URL(location.protocol === 'file:' ? '../index.html' : '../', location.href).href); });

// ------------------------------------------------------------------ dati
const TYPES = [
  ['mailer', tL('Postale', 'Mailer'), tL('coperchio a cerniera, a incastro, senza colla', 'hinged lid, interlocking, no glue')],
  ['tuck', tL('Astuccio', 'Tuck box'), tL('linguette sopra e sotto, per cartoncino', 'tucks top and bottom, for card stock')],
  ['rsc', tL('Americana', 'Shipping box'), tL('quattro alette, colla e nastro', 'four flaps, glue and tape')],
  ['tray', tL('Vassoio + coperchio', 'Tray + lid'), tL('due pezzi a incastro, senza colla', 'two interlocking pieces, no glue')],
];
const MATS = [
  ['c300', tL('Cartoncino 300 g', 'Card 300 gsm'), 0.4, '#fbfaf7'],
  ['c400', tL('Cartoncino 400 g', 'Card 400 gsm'), 0.55, '#f6f3ec'],
  ['e', tL('Cartone microonda', 'E‑flute board'), 1.5, '#d9b98b'],
  ['b', tL('Cartone ondulato', 'B‑flute board'), 3, '#cfa874'],
  ['custom', tL('Altro', 'Other'), null, '#e9e2d4'],
];
const PRESETS = [
  [tL('Bobina 1 kg', '1 kg spool'), 'mailer', 205, 205, 72],
  [tL('Bobina 250 g', '250 g spool'), 'mailer', 145, 145, 50],
  [tL('Ugelli e ricambi', 'Nozzles & spares'), 'tray', 90, 60, 25],
  [tL('Biglietti da visita', 'Business cards'), 'tuck', 90, 56, 30],
  [tL('Regalo', 'Gift'), 'mailer', 150, 110, 60],
];
const PRINTERS = [['P1S', 'P1S'], ['P1P', 'P1P'], ['X1C', 'X1 Carbon'], ['A1', 'A1'], ['A1M', 'A1 mini']];
const TOOLDEF = { stabilo: { zOffset: 17, speed: 300, zHop: 3, accel: 5000, passes: 1 }, blade: { zOffset: 17, speed: 25, zHop: 3, accel: 1000, passes: 2 } };
const store = { get() { try { return JSON.parse(localStorage.getItem('scatole.s') || '{}'); } catch (e) { return {}; } }, set(v) { try { localStorage.setItem('scatole.s', JSON.stringify(v)); } catch (e) {} } };
const tratto = (() => { try { return JSON.parse(localStorage.getItem('tratto.v1') || '{}'); } catch (e) { return {}; } })();
const S = Object.assign({ type: 'mailer', L: 150, W: 110, H: 60, mat: 'e', tc: 1, lidH: 20, part: 'both', notch: true, rotate: false, paper: 'A4', printer: tratto.printer || 'P1S', cutMode: 'pen', foldMode: 'half' }, store.get());
const persist = () => store.set(S);
const matOf = () => MATS.find(m => m[0] === S.mat) || MATS[0];
const thick = () => (S.mat === 'custom' ? Math.max(0.1, +S.tc || 0.5) : matOf()[2]);
function toast(m) { const t = $('#toast'); t.innerHTML = m; t.style.display = 'block'; clearTimeout(toast._t); toast._t = setTimeout(() => t.style.display = 'none', 3200); }

// ------------------------------------------------------------------ pannello
function cards(key, opts, cls) { return `<div class="cards ${cls || ''}">${opts.map(([v, a, b]) => `<button type="button" class="card ${String(S[key]) === String(v) ? 'on' : ''}" data-c="${key}" data-v="${v}"><b>${a}</b>${b ? `<span>${b}</span>` : ''}</button>`).join('')}</div>`; }
const num = (k, label, min, max, step) => `<label class="f"><span>${label}</span><input type="number" data-n="${k}" min="${min}" max="${max}" step="${step || 1}" value="${S[k]}"></label>`;
function render() {
  const t = thick(), canBlade = t <= 0.6;
  if (!canBlade && S.cutMode === 'blade') S.cutMode = 'pen';
  $('#side').innerHTML = `
  <h2>${tL('Tipo di scatola', 'Box style')}</h2>
  ${cards('type', TYPES)}
  <h2>${tL('Misure interne', 'Inside size')}</h2>
  <div class="chips">${PRESETS.map((p, i) => `<button type="button" class="chip" data-p="${i}">${p[0]}</button>`).join('')}</div>
  <div class="row3">${num('L', tL('Lunghezza', 'Length'), 10, 1000)}${num('W', tL('Larghezza', 'Width'), 10, 1000)}${num('H', tL('Altezza', 'Height'), 5, 600)}</div>
  ${S.type === 'tray' ? `<div class="row">${num('lidH', tL('Altezza coperchio', 'Lid height'), 8, 200)}<label class="f"><span>${tL('Pezzi', 'Pieces')}</span><select data-s="part"><option value="both" ${S.part === 'both' ? 'selected' : ''}>${tL('vassoio e coperchio', 'tray and lid')}</option><option value="tray" ${S.part === 'tray' ? 'selected' : ''}>${tL('solo vassoio', 'tray only')}</option><option value="lid" ${S.part === 'lid' ? 'selected' : ''}>${tL('solo coperchio', 'lid only')}</option></select></label></div>` : ''}
  ${S.type === 'tuck' ? `<label class="chk"><input type="checkbox" data-k="notch" ${S.notch ? 'checked' : ''}> ${tL('incavo per aprire sul fronte', 'thumb notch on the front')}</label>` : ''}
  <p class="small">${tL('Misure dello spazio dentro la scatola, in mm. Lo spessore del materiale viene aggiunto da solo.', 'Size of the space inside the box, in mm. Material thickness is added automatically.')}</p>
  <h2>${tL('Materiale', 'Material')}</h2>
  ${cards('mat', MATS.map(m => [m[0], m[1], m[2] ? nf(m[2], m[2] < 1 ? 2 : 1) + ' mm' : tL('spessore a scelta', 'your thickness')]), 'c3')}
  ${S.mat === 'custom' ? num('tc', tL('Spessore (mm)', 'Thickness (mm)'), 0.1, 8, 0.05) : ''}
  <h2>${tL('Foglio', 'Sheet')}</h2>
  <label class="chk"><input type="checkbox" data-k="rotate" ${S.rotate ? 'checked' : ''}> ${tL('ruota di 90°', 'rotate 90°')}</label>
  <div id="sheet"></div>
  <h2>${tL('Stampa la fustella', 'Print the dieline')}</h2>
  <p class="small">${tL('PDF in scala 1:1 diviso in pagine con i segni per unirle: lo appoggi sul cartone e tagli con cutter e righello. SVG e DXF per laser e plotter da taglio.', '1:1 PDF split into pages with marks to join them: lay it on the board and cut with a knife and ruler. SVG and DXF for laser and cutting plotters.')}</p>
  <div class="row"><label class="f"><span>${tL('Pagine', 'Pages')}</span><select data-s="paper"><option ${S.paper === 'A4' ? 'selected' : ''}>A4</option><option ${S.paper === 'A3' ? 'selected' : ''}>A3</option><option value="Letter" ${S.paper === 'Letter' ? 'selected' : ''}>Letter</option></select></label><div></div></div>
  <div class="btns"><button class="btn pri" id="dlPdf" type="button">⬇ PDF</button><button class="btn" id="dlSvg" type="button">⬇ SVG</button><button class="btn" id="dlDxf" type="button">⬇ DXF</button></div>
  <h2>${tL('Taglierina UMTS', 'UMTS cutter')}</h2>
  <p class="small">${tL('La stampante con il kit UMTS di Tratto fa il lavoro sul foglio fissato al piatto.', 'The printer with Tratto’s UMTS kit does the job on the sheet taped to the bed.')}</p>
  <div class="cards c3">${PRINTERS.map(([id, nm]) => `<button type="button" class="card ${S.printer === id ? 'on' : ''}" data-c="printer" data-v="${id}"><b>${nm}</b></button>`).join('')}</div>
  <div style="height:8px"></div>
  ${cards('cutMode', [['pen', tL('Penna', 'Pen'), tL('disegna tagli e pieghe sul cartone, poi tagli con il cutter', 'draws cuts and creases on the board, then you cut with a knife')], ['blade', tL('Lama', 'Blade'), canBlade ? tL('incide le pieghe e taglia il cartoncino', 'scores the creases and cuts the card') : tL('solo cartoncino fino a 0,6 mm', 'card up to 0.6 mm only')]])}
  ${S.cutMode === 'blade' ? `<div style="height:8px"></div>${cards('foldMode', [['half', tL('Pieghe a mezzo taglio', 'Half‑cut creases'), tL('una passata sola: piega pulita', 'a single pass: clean fold')], ['perf', tL('Pieghe perforate', 'Perforated creases'), tL('tratteggio passante: piega sicura', 'through dashes: sure fold')]])}` : ''}
  <div id="umts"></div>
  <div class="btns"><button class="btn pri" id="dl3mf" type="button">⬇ 3MF</button></div>
  <h2>${tL('Montaggio', 'Assembly')}</h2>
  <ol class="steps" id="steps"></ol>`;
  bind(); compute();
}
function bind() {
  $$('[data-c]').forEach(b => b.onclick = () => { S[b.dataset.c] = b.dataset.v; persist(); render(); });
  $$('[data-n]').forEach(i => i.oninput = () => { const v = parseFloat(i.value); if (isFinite(v) && v > 0) { S[i.dataset.n] = v; persist(); compute(); } });
  $$('[data-s]').forEach(i => i.onchange = () => { S[i.dataset.s] = i.value; persist(); compute(); });
  $$('[data-k]').forEach(i => i.onchange = () => { S[i.dataset.k] = i.checked; persist(); render(); });
  $$('[data-p]').forEach(b => b.onclick = () => { const p = PRESETS[+b.dataset.p]; S.type = p[1]; S.L = p[2]; S.W = p[3]; S.H = p[4]; persist(); render(); });
  $('#dlPdf').onclick = exportPDF; $('#dlSvg').onclick = exportSVG; $('#dlDxf').onclick = exportDXF; $('#dl3mf').onclick = export3MF;
}

// ------------------------------------------------------------------ calcolo
let D = null, tmr = 0;
function compute() { clearTimeout(tmr); tmr = setTimeout(run, 30); }
function run() {
  try {
    D = SB.generate(S.type, { L: S.L, W: S.W, H: S.H, t: thick(), lidH: S.lidH, part: S.part, notch: S.notch, rotate: S.rotate });
  } catch (e) { console.error(e); toast(tL('Misure non valide', 'Invalid size')); return; }
  draw(); sheetInfo(); umtsInfo();
  $('#steps').innerHTML = D.steps.map(s => `<li>${esc(s)}</li>`).join('');
}
const PAPERS = { A4: [210, 297], A3: [297, 420], Letter: [215.9, 279.4] };
const fits = (w, h, W, H) => (w <= W && h <= H) || (w <= H && h <= W);
function pageGrid(paper) {
  const [pw, ph] = PAPERS[paper], m = 8, ov = 10;
  const tiles = (pw, ph) => { const u = pw - 2 * m, v = ph - 2 * m - 6, cx = D.W <= u ? 1 : Math.ceil((D.W - ov) / (u - ov)), cy = D.H <= v ? 1 : Math.ceil((D.H - ov) / (v - ov)); return { pw, ph, u, v, m, ov, cx, cy, n: cx * cy }; };
  const a = tiles(pw, ph), b = tiles(ph, pw);
  return b.n < a.n ? b : a;
}
function sheetInfo() {
  const area = D.area / 100, t = thick();
  const row = (lab, ok, extra) => `<li><b class="${ok ? 'k-ok' : 'k-warn'}">${ok ? '✓' : '·'}</b><span>${lab}${extra ? ' · ' + extra : ''}</span></li>`;
  const g = pageGrid(S.paper);
  $('#sheet').innerHTML = `<table class="tb"><tr><td>${tL('Fustella aperta', 'Flat size')}</td><td><b>${nf(D.W)} × ${nf(D.H)} mm</b></td></tr>
    <tr><td>${tL('Scatola chiusa (esterno)', 'Closed box (outside)')}</td><td>${D.outer.map(v => nf(v)).join(' × ')} mm</td></tr>
    <tr><td>${tL('Materiale', 'Material')}</td><td>${nf(area, 0)} cm² · ${tL('tagli', 'cuts')} ${nf(D.cutLen / 1000, 2)} m · ${tL('pieghe', 'creases')} ${nf(D.foldLen / 1000, 2)} m</td></tr></table>
    <ul class="chk-list">${row(tL('Un foglio A4', 'One A4 sheet'), fits(D.W, D.H, 210, 297))}${row(tL('Un foglio A3', 'One A3 sheet'), fits(D.W, D.H, 297, 420))}${row(tL('PDF', 'PDF'), true, g.n === 1 ? tL('1 pagina ', '1 page ') + S.paper : `${g.n} ${tL('pagine', 'pages')} ${S.paper} (${g.cx}×${g.cy})`)}</ul>
    ${t >= 1 && (S.type === 'mailer' || S.type === 'tray') ? `<p class="small">${tL('Cartone spesso: le pieghe sono doppie (due linee a distanza dello spessore) per far girare bene l’angolo.', 'Thick board: creases are doubled (two lines one thickness apart) so the corner turns cleanly.')}</p>` : ''}`;
}

// ------------------------------------------------------------------ UMTS (Tratto)
function umtsSetup() {
  const PRN = TR.setPrinter(S.printer), tb = (tratto.toolsBy || {})[PRN.id] || (PRN.id === 'P1S' ? tratto.tools : null) || {};
  const tool = S.cutMode === 'blade' ? 'blade' : 'stabilo', cal = Object.assign({}, TOOLDEF[tool], tb[tool] || {});
  const off = (tratto.offBy || {})[PRN.id] || {};
  const aw = PRN.areaW - 2, ah = PRN.areaH - 2, fitN = D.W <= aw && D.H <= ah, fitR = D.H <= aw && D.W <= ah;
  return { PRN, tool, cal, off, fitN, fitR, fit: fitN || fitR, custom: !!tb[tool] };
}
function umtsJob(u) {
  let cuts = D.cut.map(SB.closeRing), folds = D.folds.slice(), W = D.W, H = D.H;
  if (!u.fitN && u.fitR) { const f = ([x, y]) => [H0 - y, x], H0 = H; cuts = cuts.map(r => r.map(f)); folds = folds.map(s => s.map(f)); [W, H] = [H, W]; }
  const t = thick(), groups = [];
  if (u.tool === 'stabilo') {
    const fd = folds.flatMap(s => SB.dashes(s, 4, 3));
    groups.push({ name: tL('Fustella', 'Dieline'), color: '#1b1b1b', paths: TR.orderPaths(fd).concat(TR.orderPaths(cuts)), passes: 1 });
  } else {
    const passes = Math.max(1, u.cal.passes | 0), fp = S.foldMode === 'perf' || passes < 2 ? folds.flatMap(s => SB.dashes(s, 5, 3)) : folds;
    const first = TR.orderPaths(fp).concat(TR.orderPaths(cuts)), rest = TR.orderPaths(cuts);
    const slices = [first]; for (let i = 1; i < passes; i++) slices.push(S.foldMode === 'perf' || passes < 2 ? first : rest);
    groups.push({ name: tL('Pieghe e taglio', 'Creases and cut'), color: '#8a1c7c', paths: first, slices, passes: 1 });
  }
  return { name: tL('Scatola ', 'Box ') + `${S.L}x${S.W}x${S.H}`, W, H, groups, offsetX: u.off.x || 0, offsetY: u.off.y || 0, thick: t };
}
function umtsInfo() {
  const u = umtsSetup(), t = thick(), el = $('#umts'); if (!el) return;
  const msgs = [];
  if (!u.fit) msgs.push(['err', tL(`Troppo grande per il piano della ${u.PRN.name}: l’area utile è ${nf(u.PRN.areaW)} × ${nf(u.PRN.areaH)} mm. Usa il PDF, oppure rimpicciolisci la scatola.`, `Too big for the ${u.PRN.name} bed: the usable area is ${nf(u.PRN.areaW)} × ${nf(u.PRN.areaH)} mm. Use the PDF, or make the box smaller.`)]);
  else if (!u.fitN) msgs.push(['ok', tL('Ruotata di 90° per stare sul piano.', 'Rotated 90° to fit the bed.')]);
  const z = u.cal.zOffset + (u.tool === 'stabilo' ? t : 0);
  msgs.push(['ok', (u.tool === 'blade' ? tL('Lama', 'Blade') : tL('Penna', 'Pen')) + `: Z‑offset ${nf(z, 1)} mm${u.tool === 'stabilo' && t ? tL(` (taratura ${nf(u.cal.zOffset, 1)} + spessore ${nf(t, 2)})`, ` (calibration ${nf(u.cal.zOffset, 1)} + thickness ${nf(t, 2)})`) : ''}, ${u.cal.speed} mm/s${u.tool === 'blade' ? ', ' + u.cal.passes + tL(' passate', ' passes') : ''}.` + (u.custom ? tL(' Taratura presa da Tratto.', ' Calibration taken from Tratto.') : tL(' Valori di partenza: tarali prima in Tratto (Calibrazione → Test pressione).', ' Starting values: calibrate them first in Tratto (Calibration → Pressure test).'))]);
  if (u.tool === 'blade' && S.foldMode === 'half') msgs.push(['warn', u.cal.passes < 2 ? tL('Con una sola passata le pieghe a mezzo taglio si taglierebbero del tutto: uso le pieghe perforate.', 'With a single pass half‑cut creases would cut through: using perforated creases.') : tL(`Le pieghe ricevono 1 passata, i tagli ${u.cal.passes}: regola la lama perché il cartoncino si stacchi solo all’ultima.`, `Creases get 1 pass, cuts ${u.cal.passes}: set the blade so the card comes free only on the last one.`)]);
  if (u.tool === 'stabilo') msgs.push(['ok', tL('Tagli a linea continua, pieghe tratteggiate. Poi tagli con il cutter e pieghi con righello e una punta smussata.', 'Cuts as solid lines, creases dashed. Then cut with a knife and crease with a ruler and a blunt tip.')]);
  el.innerHTML = `<ul class="chk-list">${msgs.map(([lv, s]) => `<li><b class="k-${lv}">${lv === 'ok' ? '✓' : lv === 'warn' ? '!' : '✕'}</b><span>${s}</span></li>`).join('')}</ul>`;
  $('#dl3mf').disabled = !u.fit;
}

// ------------------------------------------------------------------ anteprima
const cv = $('#pv'), ctx = cv.getContext('2d');
new ResizeObserver(() => draw()).observe($('#view'));
function drawDie(g, sc, ox, oy, opt) {
  const X = (x) => ox + x * sc, Y = (y) => oy + y * sc;
  g.beginPath(); for (const r of D.cut) { r.forEach(([x, y], i) => i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y))); g.closePath(); }
  g.fillStyle = opt.fill || matOf()[3]; g.fill('evenodd');
  g.lineWidth = opt.lw || 1.2; g.strokeStyle = '#111'; g.stroke();
  g.setLineDash(opt.dash || [6, 4]); g.strokeStyle = '#e4002b'; g.lineWidth = opt.lw || 1.2; g.beginPath();
  for (const [a, b] of D.folds) { g.moveTo(X(a[0]), Y(a[1])); g.lineTo(X(b[0]), Y(b[1])); } g.stroke(); g.setLineDash([]);
  if (opt.labels !== false && sc > 0.9) {
    g.fillStyle = 'rgba(60,50,40,.45)'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${Math.max(10, Math.min(15, sc * 4))}px system-ui`;
    for (const l of D.labels) { g.save(); g.translate(X(l.x), Y(l.y)); g.rotate(l.rot * Math.PI / 180); g.fillText(l.t, 0, 0); g.restore(); }
  }
}
function drawIso(g, bx, by, bw, bh) {
  const [a, b, c] = D.outer, cs = Math.cos(Math.PI / 6), sn = 0.5;
  const raw = (x, y, z) => [(x - y) * cs, (x + y) * sn - z];
  const pts = [[0, 0, 0], [a, 0, 0], [0, b, 0], [a, b, 0], [0, 0, c], [a, 0, c], [0, b, c], [a, b, c]].map(p => raw(...p));
  const x0 = Math.min(...pts.map(p => p[0])), x1 = Math.max(...pts.map(p => p[0])), y0 = Math.min(...pts.map(p => p[1])), y1 = Math.max(...pts.map(p => p[1]));
  const k = Math.min(bw / (x1 - x0), (bh - 22) / (y1 - y0)), ox = bx + (bw - (x1 - x0) * k) / 2 - x0 * k, oy = by + (bh - 22 - (y1 - y0) * k) / 2 - y0 * k;
  const P = (x, y, z) => { const r = raw(x, y, z); return [ox + r[0] * k, oy + r[1] * k]; };
  const poly = (pp, f) => { g.beginPath(); pp.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); g.fillStyle = f; g.fill(); g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 1; g.stroke(); };
  const base = matOf()[3];
  poly([P(0, b, 0), P(a, b, 0), P(a, b, c), P(0, b, c)], shade(base, -0.08));
  poly([P(a, 0, 0), P(a, b, 0), P(a, b, c), P(a, 0, c)], shade(base, -0.16));
  poly([P(0, 0, c), P(a, 0, c), P(a, b, c), P(0, b, c)], shade(base, 0.04));
  g.fillStyle = '#4a4f5c'; g.font = '11px system-ui'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  g.fillText(`${nf(a)} × ${nf(b)} × ${nf(c)} mm`, bx + bw / 2, by + bh - 4);
}
function shade(hex, f) { const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.max(0, Math.min(255, Math.round(v + f * 255)))); return '#' + c.map(v => v.toString(16).padStart(2, '0')).join(''); }
function draw() {
  const r = $('#view').getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
  cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, r.width, r.height);
  if (!D) return;
  const isoW = Math.min(170, Math.max(110, r.width * 0.18)), side = r.width > 700, pad = 40;
  const aw = r.width - 2 * pad - (side ? isoW + 20 : 0), ah = r.height - 2 * pad - 60 - (side ? 0 : isoW * 0.8 + 10);
  const sc = Math.min(aw / D.W, ah / D.H), ox = pad + (aw - D.W * sc) / 2, oy = pad + (side ? 0 : isoW * 0.8 + 10) + (ah - D.H * sc) / 2;
  drawDie(ctx, sc, ox, oy, {});
  const bx = side ? r.width - isoW - 22 : 12, by = 12, bh = isoW * 0.8 + 8;
  ctx.fillStyle = 'rgba(255,253,249,.94)'; ctx.strokeStyle = '#e2ded5'; ctx.beginPath(); ctx.roundRect(bx, by, isoW + 10, bh, 10); ctx.fill(); ctx.stroke();
  drawIso(ctx, bx + 12, by + 10, isoW - 14, bh - 14);
  $('#hud').innerHTML = `<b>${nf(D.W)} × ${nf(D.H)} mm</b> ${tL('aperta', 'flat')} · <span style="color:#111">━</span> ${tL('taglio', 'cut')} · <span style="color:#e4002b">╍</span> ${tL('piega', 'crease')} · ${tL('spessore', 'thickness')} ${nf(thick(), 2)} mm`;
}

// ------------------------------------------------------------------ export
const fileBase = () => `${tL('scatola', 'box')}-${S.type}-${S.L}x${S.W}x${S.H}`;
function save(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); }
const f3 = (v) => (Math.round(v * 1000) / 1000).toString();
function exportSVG() {
  const o = [`<svg xmlns="http://www.w3.org/2000/svg" width="${f3(D.W)}mm" height="${f3(D.H)}mm" viewBox="0 0 ${f3(D.W)} ${f3(D.H)}">`, `<!-- ${esc(fileBase())} · ${tL('nero = taglio, rosso = piega', 'black = cut, red = crease')} · Scatole ${VERSION} (FilamentBox) -->`];
  o.push('<g id="taglio" fill="none" stroke="#000000" stroke-width="0.25">');
  for (const r of D.cut) o.push(`<path d="M${r.map(([x, y]) => f3(x) + ',' + f3(y)).join('L')}Z"/>`);
  o.push('</g><g id="piega" fill="none" stroke="#e4002b" stroke-width="0.25" stroke-dasharray="3 2">');
  for (const [a, b] of D.folds) o.push(`<line x1="${f3(a[0])}" y1="${f3(a[1])}" x2="${f3(b[0])}" y2="${f3(b[1])}"/>`);
  o.push('</g></svg>');
  save(new Blob([o.join('\n')], { type: 'image/svg+xml' }), fileBase() + '.svg');
}
function exportDXF() {
  const o = ['0', 'SECTION', '2', 'HEADER', '9', '$INSUNITS', '70', '4', '0', 'ENDSEC', '0', 'SECTION', '2', 'TABLES', '0', 'TABLE', '2', 'LAYER', '70', '2',
    '0', 'LAYER', '2', 'TAGLIO', '70', '0', '62', '7', '6', 'CONTINUOUS', '0', 'LAYER', '2', 'PIEGA', '70', '0', '62', '1', '6', 'CONTINUOUS', '0', 'ENDTAB', '0', 'ENDSEC', '0', 'SECTION', '2', 'ENTITIES'];
  const line = (lay, a, b) => o.push('0', 'LINE', '8', lay, '10', f3(a[0]), '20', f3(D.H - a[1]), '30', '0', '11', f3(b[0]), '21', f3(D.H - b[1]), '31', '0');
  for (const r of D.cut) r.forEach((p, i) => line('TAGLIO', p, r[(i + 1) % r.length]));
  for (const [a, b] of D.folds) line('PIEGA', a, b);
  o.push('0', 'ENDSEC', '0', 'EOF');
  save(new Blob([o.join('\r\n')], { type: 'application/dxf' }), fileBase() + '.dxf');
}
// PDF vettoriale minimo, in scala 1:1, diviso in pagine sovrapposte di 10 mm con i segni di allineamento
function pdfText(s) {
  const map = { 'à': 224, 'è': 232, 'é': 233, 'ì': 236, 'ò': 242, 'ù': 249, 'À': 192, 'È': 200, 'É': 201, '’': 146, '‘': 145, '“': 147, '”': 148, '–': 150, '—': 151, '×': 215, '°': 176, '·': 183, '²': 178, '…': 133 };
  let o = '';
  for (const ch of String(s).replace(/[→]/g, '->').replace(/[‑]/g, '-')) { const c = map[ch] || ch.charCodeAt(0); if (c === 40 || c === 41 || c === 92) o += '\\' + ch; else if (c < 128) o += ch; else if (c < 256) o += '\\' + c.toString(8).padStart(3, '0'); else o += '?'; }
  return o;
}
function wrap(s, maxChars) { const w = String(s).split(' '), o = []; let cur = ''; for (const x of w) { if ((cur + ' ' + x).trim().length > maxChars) { o.push(cur.trim()); cur = x; } else cur += ' ' + x; } if (cur.trim()) o.push(cur.trim()); return o; }
function exportPDF() {
  const G = pageGrid(S.paper), K = 72 / 25.4, pages = [];
  const num = (v) => (Math.round(v * 100) / 100).toString();
  const T = (x, y, size, s, font, rot) => { const a = (rot || 0) * Math.PI / 180, c = Math.cos(a), sn = Math.sin(a); return `BT /${font || 'F1'} ${size} Tf ${num(c)} ${num(sn)} ${num(-sn)} ${num(c)} ${num(x * K)} ${num((G.ph - y) * K)} Tm (${pdfText(s)}) Tj ET\n`; };
  const ln = (a, b) => `${num(a[0] * K)} ${num((G.ph - a[1]) * K)} m ${num(b[0] * K)} ${num((G.ph - b[1]) * K)} l S\n`;
  // pagina 1: istruzioni, legenda, quadrato di controllo, mappa delle pagine
  {
    let c = ''; let y = G.m + 8;
    c += T(G.m, y, 16, tL('Scatola ', 'Box ') + TYPES.find(t => t[0] === S.type)[1], 'F2'); y += 8;
    c += T(G.m, y, 9.5, `${tL('Interno', 'Inside')} ${S.L} × ${S.W} × ${S.H} mm · ${tL('esterno', 'outside')} ${D.outer.map(v => nf(v)).join(' × ')} mm · ${matOf()[1]} ${nf(thick(), 2)} mm`); y += 5;
    c += T(G.m, y, 9.5, `${tL('Fustella aperta', 'Flat size')} ${nf(D.W)} × ${nf(D.H)} mm · ${G.n} ${tL('pagine', 'pages')} ${S.paper} (${G.cx} × ${G.cy}) ${tL('sovrapposte di', 'overlapping by')} ${G.ov} mm`); y += 9;
    c += '0 0 0 RG 0.85 w\n' + ln([G.m, y], [G.m + 14, y]); c += T(G.m + 17, y + 1.2, 9.5, tL('taglio', 'cut'));
    c += '0.894 0 0.169 RG [6 4] 0 d\n' + ln([G.m + 45, y], [G.m + 59, y]) + '[] 0 d\n'; c += T(G.m + 62, y + 1.2, 9.5, tL('piega (cordona prima di piegare)', 'crease (score before folding)')); y += 9;
    c += T(G.m, y, 11, tL('Montaggio', 'Assembly'), 'F2'); y += 6;
    D.steps.forEach((s, i) => { wrap(s, Math.floor((G.pw - 2 * G.m) / 1.9)).forEach((l, j) => { c += T(G.m + (j ? 5 : 0), y, 9.5, (j ? '' : (i + 1) + '. ') + l); y += 4.6; }); y += 1; });
    y += 4;
    c += T(G.m, y, 11, tL('Come usarlo', 'How to use it'), 'F2'); y += 6;
    [tL('Stampa al 100% (“dimensione reale”, senza adattare alla pagina). Il quadrato qui sotto deve misurare 50 mm.', 'Print at 100% (“actual size”, no fit to page). The square below must measure 50 mm.'),
     tL('Rifila il bordo sinistro e quello alto di ogni pagina lungo la cornice tratteggiata e appoggiala sulla precedente facendo combaciare le croci (10 mm di sovrapposizione); fissa con il nastro.', 'Trim the left and top edge of each page along the dotted frame and lay it over the previous one matching the crosses (10 mm overlap); tape it.'),
     tL('Fissa la sagoma sul cartone, segna o taglia attraverso la carta; poi incidi leggermente le pieghe con una punta smussata.', 'Fix the template on the board, mark or cut through the paper; then lightly score the creases with a blunt tip.')]
      .forEach(s => { wrap(s, Math.floor((G.pw - 2 * G.m) / 1.9)).forEach(l => { c += T(G.m, y, 9.5, l); y += 4.6; }); y += 1; });
    y += 4;
    c += '0 0 0 RG 0.6 w\n' + `${num(G.m * K)} ${num((G.ph - y - 50) * K)} ${num(50 * K)} ${num(50 * K)} re S\n`; c += T(G.m + 14, y + 27, 9.5, '50 × 50 mm');
    // mappa delle pagine
    const mx = G.m + 70, mw = G.pw - G.m - mx, mh = Math.min(70, G.ph - y - G.m - 10), s = Math.min(mw / D.W, mh / D.H);
    if (s > 0) {
      c += '0.55 0.55 0.55 RG 0.4 w\n';
      for (const r of D.cut) { c += r.map((p, i) => `${num((mx + p[0] * s) * K)} ${num((G.ph - y - p[1] * s) * K)} ${i ? 'l' : 'm'}`).join(' ') + ' h S\n'; }
      c += '0.12 0.44 0.36 RG 0.5 w\n';
      for (let j = 0; j < G.cy; j++) for (let i = 0; i < G.cx; i++) {
        const tx = i * (G.u - G.ov), ty = j * (G.v - G.ov), w = Math.min(G.u, D.W - tx), h = Math.min(G.v, D.H - ty);
        c += `${num((mx + tx * s) * K)} ${num((G.ph - y - (ty + h) * s) * K)} ${num(w * s * K)} ${num(h * s * K)} re S\n`;
        c += T(mx + (tx + w / 2) * s - 2, y + (ty + h / 2) * s + 1.5, 8, String.fromCharCode(65 + j) + (i + 1), 'F2');
      }
    }
    c += T(G.m, G.ph - G.m + 2, 7.5, `Scatole ${VERSION} · FilamentBox · lab.cobelli.uk`);
    pages.push(c);
  }
  // pagine della fustella
  for (let j = 0; j < G.cy; j++) for (let i = 0; i < G.cx; i++) {
    const tx = i * (G.u - G.ov), ty = j * (G.v - G.ov), ox = G.m - tx, oy = G.m + 6 - ty;
    const P = ([x, y]) => [ox + x, oy + y];
    let c = 'q\n' + `${num(G.m * K)} ${num((G.ph - G.m - 6 - G.v) * K)} ${num(G.u * K)} ${num(G.v * K)} re W n\n`;
    c += '0 0 0 RG 0.85 w 1 j\n';
    for (const r of D.cut) c += r.map((p, k) => { const q = P(p); return `${num(q[0] * K)} ${num((G.ph - q[1]) * K)} ${k ? 'l' : 'm'}`; }).join(' ') + ' h S\n';
    c += '0.894 0 0.169 RG [6 4] 0 d 0.85 w\n';
    for (const [a, b] of D.folds) c += ln(P(a), P(b));
    c += '[] 0 d 0.6 0.55 0.5 rg\n';
    for (const l of D.labels) { const q = P([l.x, l.y]); c += T(q[0] - (l.rot ? 0 : l.t.length * 1.1), q[1] + (l.rot ? -l.t.length * 1.1 : 1.5), 9, l.t, 'F1', -(l.rot || 0)); }
    c += '0 g Q\n';
    // segni di allineamento: croci nei punti della griglia di sovrapposizione + angoli
    c += '0.12 0.44 0.36 RG 0.3 w\n';
    const cross = (x, y) => ln([x - 3, y], [x + 3, y]) + ln([x, y - 3], [x, y + 3]);
    const x0 = G.m, y0 = G.m + 6, x1 = G.m + G.u, y1 = G.m + 6 + G.v;
    if (i > 0) { c += cross(x0 + G.ov / 2, y0 + 4) + cross(x0 + G.ov / 2, y1 - 4); }
    if (i < G.cx - 1) { c += cross(x1 - G.ov / 2, y0 + 4) + cross(x1 - G.ov / 2, y1 - 4); }
    if (j > 0) { c += cross(x0 + 4, y0 + G.ov / 2) + cross(x1 - 4, y0 + G.ov / 2); }
    if (j < G.cy - 1) { c += cross(x0 + 4, y1 - G.ov / 2) + cross(x1 - 4, y1 - G.ov / 2); }
    c += '0.6 0.6 0.6 RG 0.25 w [2 2] 0 d\n' + `${num(x0 * K)} ${num((G.ph - y1) * K)} ${num(G.u * K)} ${num(G.v * K)} re S\n[] 0 d\n`;
    c += '0 g\n' + T(G.m, G.m + 3, 9, `${String.fromCharCode(65 + j)}${i + 1}  ·  ${tL('riga', 'row')} ${j + 1}/${G.cy}, ${tL('colonna', 'column')} ${i + 1}/${G.cx}  ·  ${fileBase()}  ·  1:1`, 'F2');
    pages.push(c);
  }
  // assemblaggio del file
  const enc = new TextEncoder(), chunks = [], offs = [];
  let len = 0; const push = (s) => { const b = typeof s === 'string' ? latin1(s) : s; chunks.push(b); len += b.length; };
  const latin1 = (s) => { const u = new Uint8Array(s.length); for (let k = 0; k < s.length; k++) u[k] = s.charCodeAt(k) & 255; return u; };
  const nP = pages.length, first = 5; // 1 catalogo, 2 pagine, 3 F1, 4 F2, poi pagina+contenuto
  push('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');
  const obj = (n, body) => { offs[n] = len; push(`${n} 0 obj\n`); if (typeof body === 'string') push(body); else body.forEach(push); push('\nendobj\n'); };
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, `<< /Type /Pages /Count ${nP} /Kids [${pages.map((_, k) => `${first + 2 * k} 0 R`).join(' ')}] >>`);
  obj(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  obj(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  pages.forEach((c, k) => {
    const data = fflate.zlibSync(latin1(c), { level: 6 });
    obj(first + 2 * k, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${num(G.pw * K)} ${num(G.ph * K)}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${first + 2 * k + 1} 0 R >>`);
    obj(first + 2 * k + 1, [`<< /Length ${data.length} /Filter /FlateDecode >>\nstream\n`, data, '\nendstream']);
  });
  const xref = len, total = first + 2 * nP;
  let x = `xref\n0 ${total}\n0000000000 65535 f \n`;
  for (let n = 1; n < total; n++) x += String(offs[n]).padStart(10, '0') + ' 00000 n \n';
  push(x + `trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  save(new Blob(chunks, { type: 'application/pdf' }), fileBase() + '-' + S.paper + '.pdf');
  void enc;
}
function export3MF() {
  try {
    const u = umtsSetup(); if (!u.fit) return;
    const job = umtsJob(u), t = thick();
    const settings = { zOffset: u.cal.zOffset + (u.tool === 'stabilo' ? t : 0), zHop: Math.max(u.cal.zHop, t + 2), speed: u.cal.speed, accel: u.cal.accel, nozzleTemp: tratto.nozT || 180, bedTemp: tratto.bedT || 25, skipPurge: tratto.skipPurge !== false, colour: '#000000' };
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256);
    const sc = 236 / Math.max(D.W, D.H); drawDie(g, sc, (256 - D.W * sc) / 2, (256 - D.H * sc) / 2, { lw: 1, dash: [4, 3], labels: false });
    const b = atob(c.toDataURL('image/png').split(',')[1]), th = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) th[i] = b.charCodeAt(i);
    const r = TR.build3MF(job, settings, window.TRATTO_BASES[S.printer], { thumbnail: th });
    save(new Blob([r.data], { type: 'model/3mf' }), fileBase() + (u.tool === 'blade' ? tL('-lama', '-blade') : tL('-penna', '-pen')) + '.3mf');
    toast(tL('3MF pronto: aprilo in Orca, la sequenza è quella di Tratto (pausa per montare l’UMTS).', '3MF ready: open it in Orca, the sequence is Tratto’s (pause to mount the UMTS).'));
  } catch (e) { console.error(e); toast(tL('Errore: ', 'Error: ') + esc(e.message)); }
}

render();
})();
