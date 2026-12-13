/* Solido — esportazione della tavola: SVG (anche per Tratto), PDF in scala reale, DXF R12 con layer separati.
   Ingresso: { W, H, lines:[{L,p}], texts:[{s,x,y,h,a,rot,L,st}] } in mm, origine in alto a sinistra. */
(function (root) {
'use strict';
const LAYERS = { // spessore (mm), tratteggio, colore DXF, nome DXF
  vis: { w: 0.5, dash: null, aci: 7, name: 'VISIBILI' },
  hid: { w: 0.25, dash: [3, 1.5], aci: 8, name: 'NASCOSTE', lt: 'HIDDEN' },
  axis: { w: 0.18, dash: [8, 1.5, 0.6, 1.5], aci: 1, name: 'ASSI', lt: 'CENTER' },
  dim: { w: 0.18, dash: null, aci: 3, name: 'QUOTE' },
  txt: { w: 0.3, dash: null, aci: 7, name: 'TESTI' },
  tb: { w: 0.25, dash: null, aci: 5, name: 'CARTIGLIO' },
  thin: { w: 0.25, dash: null, aci: 5, name: 'CARTIGLIO' },
  frame: { w: 0.7, dash: null, aci: 5, name: 'CORNICE' },
};
const ORDER = ['frame', 'thin', 'tb', 'hid', 'axis', 'vis', 'dim', 'txt'];
/* divide una polilinea secondo un motivo [pieno, vuoto, pieno, vuoto…] */
function dashPath(p, pat) {
  const out = []; let k = 0, left = pat[0], on = true, cur = [p[0]];
  for (let i = 1; i < p.length; i++) {
    let a = p[i - 1]; const b = p[i]; let seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
    while (seg > 1e-9) {
      const t = Math.min(left, seg), f = t / seg, m = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
      if (on) cur.push(m);
      seg -= t; left -= t; a = m;
      if (left <= 1e-9) { if (on && cur.length > 1) out.push(cur); k = (k + 1) % pat.length; on = k % 2 === 0; left = pat[k]; cur = [m]; }
    }
  }
  if (on && cur.length > 1) out.push(cur);
  return out;
}
/* tutti i tratti per layer, con tratteggi già divisi e testi come tratti */
function strokes(sh) {
  const by = {}; for (const k of ORDER) by[k] = [];
  for (const l of sh.lines) { const st = LAYERS[l.L] || LAYERS.vis; (by[l.L] || by.vis).push(...(st.dash ? dashPath(l.p, st.dash) : [l.p])); }
  for (const t of sh.texts) by.txt.push(...(t.st || [])); // testi a tratto: spessore h/10 circa
  return by;
}
const f2 = (v) => (Math.round(v * 100) / 100).toString();
function svg(sh, o = {}) {
  const by = strokes(sh), g = [];
  for (const k of ORDER) {
    if (!by[k].length) continue;
    const d = by[k].map(p => 'M' + p.map(q => f2(q[0]) + ' ' + f2(q[1])).join('L')).join('');
    g.push(`<g id="${LAYERS[k].name.toLowerCase()}-${k}" fill="none" stroke="#000" stroke-width="${o.plot ? 0.3 : LAYERS[k].w}" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></g>`);
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${f2(sh.W)}mm" height="${f2(sh.H)}mm" viewBox="0 0 ${f2(sh.W)} ${f2(sh.H)}">${o.plot ? '' : `<rect width="${f2(sh.W)}" height="${f2(sh.H)}" fill="#fff"/>`}${g.join('')}</svg>`;
}
/* PDF 1.4 a una pagina, scala reale (1 mm = 72/25.4 pt). deflate: funzione opzionale Uint8Array → Uint8Array (zlib) */
function pdf(sh, deflate) {
  const k = 72 / 25.4, Wp = sh.W * k, Hp = sh.H * k, by = strokes(sh), c = ['1 J 1 j 0 G'];
  const X = (x) => (x * k).toFixed(2), Y = (y) => ((sh.H - y) * k).toFixed(2);
  for (const lk of ORDER) {
    if (!by[lk].length) continue;
    c.push((LAYERS[lk].w * k).toFixed(3) + ' w');
    for (const p of by[lk]) { c.push(X(p[0][0]) + ' ' + Y(p[0][1]) + ' m ' + p.slice(1).map(q => X(q[0]) + ' ' + Y(q[1]) + ' l').join(' ') + ' S'); }
  }
  const enc = new TextEncoder(); let body = enc.encode(c.join('\n')), filt = '';
  if (deflate) { try { body = deflate(body); filt = '/Filter /FlateDecode '; } catch (e) { body = enc.encode(c.join('\n')); } }
  const parts = [], offs = []; let size = 0;
  const push = (x) => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); size += b.length; };
  const obj = (n, s) => { offs[n] = size; push(n + ' 0 obj\n' + s + '\nendobj\n'); };
  push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  obj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${Wp.toFixed(2)} ${Hp.toFixed(2)}] /Contents 4 0 R /Resources << >> >>`);
  offs[4] = size; push(`4 0 obj\n<< ${filt}/Length ${body.length} >>\nstream\n`); push(body); push('\nendstream\nendobj\n');
  obj(5, `<< /Producer (FilamentBox Solido) /Title (${String(sh.title || 'Tavola').replace(/[()\\]/g, '')}) >>`);
  const xref = size;
  let x = 'xref\n0 6\n0000000000 65535 f \n'; for (let i = 1; i <= 5; i++) x += String(offs[i]).padStart(10, '0') + ' 00000 n \n';
  push(x + 'trailer\n<< /Size 6 /Root 1 0 R /Info 5 0 R >>\nstartxref\n' + xref + '\n%%EOF\n');
  const out = new Uint8Array(size); let o = 0; for (const b of parts) { out.set(b, o); o += b.length; }
  return out;
}
/* DXF R12 (AC1009): layer per tipo di linea, tipi di linea HIDDEN e CENTER, testi modificabili */
function dxf(sh) {
  const L = [], p = (code, v) => L.push(String(code), String(v));
  const Y = (y) => +(sh.H - y).toFixed(4), X = (x) => +x.toFixed(4);
  const used = {}; for (const k of Object.keys(LAYERS)) used[LAYERS[k].name] = LAYERS[k];
  p(0, 'SECTION'); p(2, 'HEADER'); p(9, '$ACADVER'); p(1, 'AC1009'); p(9, '$INSUNITS'); p(70, 4); p(9, '$MEASUREMENT'); p(70, 1);
  p(9, '$EXTMIN'); p(10, 0); p(20, 0); p(9, '$EXTMAX'); p(10, X(sh.W)); p(20, X(sh.H)); p(9, '$LTSCALE'); p(40, 1); p(0, 'ENDSEC');
  p(0, 'SECTION'); p(2, 'TABLES');
  p(0, 'TABLE'); p(2, 'LTYPE'); p(70, 3);
  const lt = (name, desc, pat) => { p(0, 'LTYPE'); p(2, name); p(70, 0); p(3, desc); p(72, 65); p(73, pat.length); p(40, pat.reduce((s, v) => s + Math.abs(v), 0)); for (const v of pat) p(49, v); };
  lt('CONTINUOUS', 'Solid line', []); lt('HIDDEN', '__ __ __', [3, -1.5]); lt('CENTER', '____ _ ____', [8, -1.5, 0.6, -1.5]);
  p(0, 'ENDTAB');
  const names = [...new Set(Object.values(LAYERS).map(l => l.name))];
  p(0, 'TABLE'); p(2, 'LAYER'); p(70, names.length);
  for (const n of names) { const l = used[n]; p(0, 'LAYER'); p(2, n); p(70, 0); p(62, l.aci); p(6, l.lt || 'CONTINUOUS'); }
  p(0, 'ENDTAB');
  p(0, 'TABLE'); p(2, 'STYLE'); p(70, 1); p(0, 'STYLE'); p(2, 'STANDARD'); p(70, 0); p(40, 0); p(41, 1); p(50, 0); p(71, 0); p(42, 2.5); p(3, 'txt'); p(4, ''); p(0, 'ENDTAB');
  p(0, 'ENDSEC');
  p(0, 'SECTION'); p(2, 'ENTITIES');
  for (const ln of sh.lines) {
    const lay = (LAYERS[ln.L] || LAYERS.vis).name, pts = ln.p;
    if (pts.length === 2) { p(0, 'LINE'); p(8, lay); p(10, X(pts[0][0])); p(20, Y(pts[0][1])); p(30, 0); p(11, X(pts[1][0])); p(21, Y(pts[1][1])); p(31, 0); continue; }
    const closed = Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) < 1e-6;
    p(0, 'POLYLINE'); p(8, lay); p(66, 1); p(10, 0); p(20, 0); p(30, 0); p(70, closed ? 1 : 0);
    for (const q of closed ? pts.slice(0, -1) : pts) { p(0, 'VERTEX'); p(8, lay); p(10, X(q[0])); p(20, Y(q[1])); p(30, 0); }
    p(0, 'SEQEND'); p(8, lay);
  }
  for (const t of sh.texts) {
    const lay = t.L === 'dim' ? LAYERS.dim.name : t.L === 'tb' ? LAYERS.tb.name : LAYERS.txt.name;
    const s = t.s.replace(/Ø/g, '%%c').replace(/°/g, '%%d').replace(/±/g, '%%p').replace(/[^\x20-\x7e%]/g, (ch) => ch === '×' ? 'x' : ch === '³' ? '3' : '?');
    const ha = t.a === 'c' ? 1 : t.a === 'r' ? 2 : 0;
    p(0, 'TEXT'); p(8, lay); p(10, X(t.x)); p(20, Y(t.y)); p(30, 0); p(40, +t.h.toFixed(3)); p(1, s); if (t.rot) p(50, +t.rot.toFixed(3)); p(7, 'STANDARD');
    if (ha) { p(72, ha); p(11, X(t.x)); p(21, Y(t.y)); p(31, 0); }
  }
  p(0, 'ENDSEC'); p(0, 'EOF');
  return L.join('\r\n') + '\r\n';
}
const api = { svg, pdf, dxf, strokes, dashPath, LAYERS };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SOLEXP = api;
})(typeof window !== 'undefined' ? window : globalThis);
