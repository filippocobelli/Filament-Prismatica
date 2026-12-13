/* Solido — Tavola tecnica dal solido riconosciuto.
   Usa le superfici trovate dal core (piani, cilindri, coni, tori) per quotare il pezzo come al CAD:
   fori raggruppati (passanti, ciechi, lamati, svasati), raggi, gradini fra piani paralleli, posizioni dei fori
   da un riferimento, assi e segni di centro. Le viste nascono dalla mesh (linee nascoste con z-buffer, da Tratto).
   Coordinate del foglio in mm, origine in alto a sinistra, y verso il basso.
   Richiede TAV (tratto/src/tavola.js) e TR (tratto/src/core.js: chainPaths, simplify). */
(function (root) {
'use strict';
const TAV = root.TAV;
let LANG = 'it';
const tL = (it, en) => (LANG === 'en' ? en : it);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.sqrt(dot(a, a));
const unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const rot = (R, v) => [R[0] * v[0] + R[1] * v[1] + R[2] * v[2], R[3] * v[0] + R[4] * v[1] + R[5] * v[2], R[6] * v[0] + R[7] * v[1] + R[8] * v[2]];
function basis(a) { const t = Math.abs(a[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]; const u = unit(cross(a, t)); return [u, cross(a, u)]; }

// ------------------------------------------------------------------ punto dentro il solido (parità dei raggi)
function insideTest(M) {
  const V = M.V, F = M.F, nT = F.length / 3, D = unit([0.5773, 0.5779, 0.5768]);
  return (P) => {
    let c = 0;
    for (let t = 0; t < nT; t++) {
      const a = F[t * 3] * 3, b = F[t * 3 + 1] * 3, cc = F[t * 3 + 2] * 3;
      const e1x = V[b] - V[a], e1y = V[b + 1] - V[a + 1], e1z = V[b + 2] - V[a + 2];
      const e2x = V[cc] - V[a], e2y = V[cc + 1] - V[a + 1], e2z = V[cc + 2] - V[a + 2];
      const px = D[1] * e2z - D[2] * e2y, py = D[2] * e2x - D[0] * e2z, pz = D[0] * e2y - D[1] * e2x;
      const det = e1x * px + e1y * py + e1z * pz; if (Math.abs(det) < 1e-14) continue;
      const inv = 1 / det, tx = P[0] - V[a], ty = P[1] - V[a + 1], tz = P[2] - V[a + 2];
      const u = (tx * px + ty * py + tz * pz) * inv; if (u < 0 || u > 1) continue;
      const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x;
      const v = (D[0] * qx + D[1] * qy + D[2] * qz) * inv; if (v < 0 || u + v > 1) continue;
      if ((e2x * qx + e2y * qy + e2z * qz) * inv > 1e-9) c++;
    }
    return (c & 1) === 1;
  };
}

// ------------------------------------------------------------------ elementi del pezzo dalle superfici riconosciute
function features(M, r) {
  const regs = r.R.regions, V = M.V, A = M.A, N = M.N;
  const vt = (i) => [V[i * 3], V[i * 3 + 1], V[i * 3 + 2]];
  const tol = Math.max(0.005, M.diag * 2e-5);
  let totA = 0; for (let t = 0; t < A.length; t++) totA += A[t];
  const planes = [], revs = [], tori = [], spheres = [];
  for (const g of regs) {
    let area = 0; for (const t of g.tris) area += A[t];
    if (g.kind === 'plane') { const S = g.S || { n: g.n, d: g.d }; if (!g.facet && S.n) planes.push({ n: S.n.slice(), d: S.d, area, nb: [...(g.nb || [])] }); continue; }
    const S = g.S; if (!S) continue;
    if (g.kind === 'torus' || g.kind === 'sphere') {
      let s = 0; const c = S.c;
      for (const t of g.tris) { const p = [(V[M.F[t * 3] * 3] + V[M.F[t * 3 + 1] * 3] + V[M.F[t * 3 + 2] * 3]) / 3, (V[M.F[t * 3] * 3 + 1] + V[M.F[t * 3 + 1] * 3 + 1] + V[M.F[t * 3 + 2] * 3 + 1]) / 3, (V[M.F[t * 3] * 3 + 2] + V[M.F[t * 3 + 1] * 3 + 2] + V[M.F[t * 3 + 2] * 3 + 2]) / 3];
        let d;
        if (g.kind === 'sphere') d = unit(sub(p, c));
        else { const a = unit(S.a), w = sub(p, c), q = sub(w, mul(a, dot(w, a))), e = unit(q), ctr = add(c, mul(e, S.R)); d = unit(sub(p, ctr)); }
        s += A[t] * (N[t * 3] * d[0] + N[t * 3 + 1] * d[1] + N[t * 3 + 2] * d[2]); }
      (g.kind === 'torus' ? tori : spheres).push({ r: S.r, concave: s < 0, area });
      continue;
    }
    if (g.kind !== 'cyl' && g.kind !== 'cone') continue;
    const a = unit(S.a), p = S.p.slice(), [e1, e2] = basis(a);
    const angs = []; let h0 = Infinity, h1 = -Infinity;
    for (const v of g.verts) { const w = sub(vt(v), p), h = dot(w, a); if (h < h0) h0 = h; if (h > h1) h1 = h; angs.push(Math.atan2(dot(w, e2), dot(w, e1))); }
    angs.sort((x, y) => x - y);
    let gap = angs.length ? angs[0] + 2 * Math.PI - angs[angs.length - 1] : 2 * Math.PI, gi = 0;
    for (let i = 1; i < angs.length; i++) if (angs[i] - angs[i - 1] > gap) { gap = angs[i] - angs[i - 1]; gi = i; }
    const cover = 2 * Math.PI - gap, start = angs[gi] ?? 0, mid = start + cover / 2;
    let s = 0;
    for (const t of g.tris) {
      const i0 = M.F[t * 3] * 3, i1 = M.F[t * 3 + 1] * 3, i2 = M.F[t * 3 + 2] * 3;
      const c = [(V[i0] + V[i1] + V[i2]) / 3, (V[i0 + 1] + V[i1 + 1] + V[i2 + 1]) / 3, (V[i0 + 2] + V[i1 + 2] + V[i2 + 2]) / 3];
      const w = sub(c, p), rv = unit(sub(w, mul(a, dot(w, a))));
      s += A[t] * (N[t * 3] * rv[0] + N[t * 3 + 1] * rv[1] + N[t * 3 + 2] * rv[2]);
    }
    revs.push({ id: g.id, kind: g.kind, a, p, r0: S.r0, k: S.k || 0, verts: g.verts, cover, mid, e1, e2, h0, h1, concave: s < 0, area });
  }
  // gruppi coassiali (unione-ricerca)
  const par = revs.map((_, i) => i), find = (i) => (par[i] === i ? i : (par[i] = find(par[i])));
  for (let i = 0; i < revs.length; i++) for (let j = i + 1; j < revs.length; j++) {
    const A1 = revs[i], B1 = revs[j]; if (Math.abs(dot(A1.a, B1.a)) < 0.9999) continue;
    const w = sub(B1.p, A1.p), dl = len(sub(w, mul(A1.a, dot(w, A1.a)))); if (dl > tol * 20) continue;
    par[find(j)] = find(i);
  }
  const groups = new Map(); revs.forEach((rv, i) => { const k = find(i); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(rv); });
  const inside = insideTest(M);
  const holes = [], bosses = [], arcs = [];
  for (const g of groups.values()) {
    const a0 = g[0].a, p0 = g[0].p;
    // riporta ogni elemento all'asse comune
    for (const e of g) {
      let h0 = Infinity, h1 = -Infinity; for (const v of e.verts) { const h = dot(sub(vt(v), p0), a0); if (h < h0) h0 = h; if (h > h1) h1 = h; }
      e.H0 = h0; e.H1 = h1;
      const hm = (h0 + h1) / 2, pm = add(p0, mul(a0, hm)), sgn = dot(e.a, a0) < 0 ? -1 : 1;
      const hl = dot(sub(pm, e.p), e.a); e.rAt = (H) => e.r0 + e.k * (hl + (H - hm) * sgn); // raggio alla quota H sull'asse comune
      e.full = e.cover > 1.88 * Math.PI;
      e.R = e.kind === 'cyl' ? e.r0 : null;
    }
    // archi (cilindri non completi): raccordi e raggi
    for (const e of g) if (e.kind === 'cyl' && !e.full && e.cover > 0.25) {
      const hm = (e.H0 + e.H1) / 2, P = add(add(p0, mul(a0, hm)), add(mul(e.e1, e.r0 * Math.cos(e.mid)), mul(e.e2, e.r0 * Math.sin(e.mid))));
      const ctr = add(p0, mul(a0, hm));
      arcs.push({ r: e.r0, a: a0, c: ctr, P, concave: e.concave, H0: e.H0, H1: e.H1, p: p0, cover: e.cover });
    }
    // tratti contigui di elementi concavi (fori) e convessi (perni)
    for (const concave of [true, false]) {
      const els = g.filter(e => e.concave === concave && (e.full || e.kind === 'cone')).sort((x, y) => x.H0 - y.H0);
      const chains = []; let cur = null;
      // un foro interrotto da un vuoto (foro trasversale, cavità) resta un solo foro
      const joins = (e) => cur && (e.H0 <= cur.H1 + tol * 50 || (concave && !inside(add(p0, mul(a0, (cur.H1 + e.H0) / 2)))));
      for (const e of els) { if (joins(e)) { cur.els.push(e); cur.H1 = Math.max(cur.H1, e.H1); } else { cur = { els: [e], H0: e.H0, H1: e.H1 }; chains.push(cur); } }
      for (const ch of chains) {
        const cyls = ch.els.filter(e => e.kind === 'cyl' && e.full); if (!cyls.length) continue;
        if (!concave) { for (const c of cyls) bosses.push({ a: a0, p: p0, r: c.r0, H0: c.H0, H1: c.H1 }); continue; }
        const bore = cyls.reduce((m, e) => (e.r0 < m.r0 ? e : m), cyls[0]);
        const dl = Math.max(0.3, bore.r0 * 0.15);
        const outLo = !inside(add(p0, mul(a0, ch.H0 - dl))), outHi = !inside(add(p0, mul(a0, ch.H1 + dl)));
        const hole = { a: a0, p: p0, r: bore.r0, H0: ch.H0, H1: ch.H1, through: outLo && outHi, depth: 0, cb: null, cs: null, open: 0 };
        const sideEls = (hi) => ch.els.filter(e => e !== bore && (hi ? e.H0 >= bore.H1 - tol * 50 : e.H1 <= bore.H0 + tol * 50));
        const endFeat = (hi) => {
          const els2 = sideEls(hi), H = hi ? ch.H1 : ch.H0;
          const cb = els2.find(e => e.kind === 'cyl' && e.r0 > bore.r0 + tol * 10);
          if (cb) return { cb: { r: cb.r0, depth: hi ? ch.H1 - cb.H0 : cb.H1 - ch.H0 } };
          const cn = els2.find(e => e.kind === 'cone');
          if (cn) { const rEnd = cn.rAt(H), rIn = cn.rAt(hi ? cn.H0 : cn.H1); if (rEnd > rIn + tol) return { cs: { r: rEnd, ang: 2 * Math.atan(Math.abs(cn.k)) * 180 / Math.PI } }; }
          return null;
        };
        if (hole.through) {
          const f = endFeat(true) || endFeat(false); if (f) Object.assign(hole, f);
        } else if (outLo || outHi) {
          const hi = outHi; hole.open = hi ? 1 : -1;
          const f = endFeat(hi); if (f) Object.assign(hole, f);
          hole.depth = hi ? ch.H1 - bore.H0 : bore.H1 - ch.H0;
        }
        holes.push(hole);
      }
    }
  }
  // piani che toccano solo fori (fondi di lamature, fondi piatti): non sono gradini del pezzo
  const holeReg = new Set(revs.filter(e => e.concave).map(e => e.id));
  for (const P of planes) P.inHole = P.nb.length > 0 && P.nb.every(id => holeReg.has(id));
  // volume (teorema della divergenza sulla mesh)
  let vol = 0; for (let t = 0; t < M.F.length / 3; t++) { const a = vt(M.F[t * 3]), b = vt(M.F[t * 3 + 1]), c = vt(M.F[t * 3 + 2]); vol += dot(a, cross(b, c)) / 6; }
  const round = (x, q = 0.01) => Math.round(x / q) * q;
  return { volume: Math.abs(vol), holes, bosses, arcs, planes, tori: tori.map(t => round(t.r)), spheres: spheres.map(s => round(s.r)), totA, tol };
}

// ------------------------------------------------------------------ formati numeri
let UNITS = 'mm';
function fmt(v) {
  if (UNITS === 'in') { const x = v / 25.4, s = Math.abs(x).toFixed(3); return (x < 0 ? '-' : '') + (s.startsWith('0.') ? s.slice(1) : s); }
  const x = Math.round(v * 100) / 100; let s = String(Math.abs(x) < 1e-9 ? 0 : x);
  return LANG === 'en' ? s : s.replace('.', ',');
}
const fmtA = (deg) => String(Math.round(deg * 10) / 10).replace('.', LANG === 'en' ? '.' : ',') + '°';

// ------------------------------------------------------------------ primitivi di disegno
function makeOut() {
  const lines = [], texts = [];
  return {
    lines, texts,
    line(L, p) { if (p.length > 1) lines.push({ L, p }); },
    text(s, x, y, h, a = 'l', rot = 0, L = 'txt') { texts.push({ s: String(s), x, y, h, a, rot, L }); },
  };
}
/* quota lineare (frecce aperte, testo sopra la linea): A,B sul foglio, off mm lungo la normale sinistra di A→B */
function dimLine(out, A, B, off, label, h) {
  const arrow = h * 0.8, gap = 1, ext = 1.8;
  const dx = B[0] - A[0], dy = B[1] - A[1], Ln = Math.hypot(dx, dy) || 1, ux = dx / Ln, uy = dy / Ln, nx = -uy, ny = ux;
  const s = Math.sign(off) || 1, P = [A[0] + nx * off, A[1] + ny * off], Q = [B[0] + nx * off, B[1] + ny * off];
  out.line('dim', [[A[0] + nx * gap * s, A[1] + ny * gap * s], [P[0] + nx * ext * s, P[1] + ny * ext * s]]);
  out.line('dim', [[B[0] + nx * gap * s, B[1] + ny * gap * s], [Q[0] + nx * ext * s, Q[1] + ny * ext * s]]);
  const tw = TAV.textWidth(label, h), inside = Ln > 2 * arrow + 1;
  const ah = (T, dx2, dy2) => { const a = 0.33, c = Math.cos(a), sn = Math.sin(a);
    out.line('dim', [[T[0] + (dx2 * c - dy2 * sn) * arrow, T[1] + (dx2 * sn + dy2 * c) * arrow], T, [T[0] + (dx2 * c + dy2 * sn) * arrow, T[1] + (-dx2 * sn + dy2 * c) * arrow]]); };
  if (inside) { out.line('dim', [P, Q]); ah(P, ux, uy); ah(Q, -ux, -uy); }
  else { out.line('dim', [[P[0] - ux * (arrow + 3), P[1] - uy * (arrow + 3)], [Q[0] + ux * (arrow + 3), Q[1] + uy * (arrow + 3)]]); ah(P, -ux, -uy); ah(Q, ux, uy); }
  let ang = Math.atan2(-uy, ux) * 180 / Math.PI; if (ang > 90.01 || ang <= -90) ang += 180; if (ang > 180) ang -= 360;
  const a = ang * Math.PI / 180, tnx = -Math.sin(a), tny = -Math.cos(a);
  let mid = [(P[0] + Q[0]) / 2, (P[1] + Q[1]) / 2];
  if (!inside) { const k = (Ln / 2 + arrow + 3 + tw / 2 + 1); const sx = Math.cos(a), sy = -Math.sin(a); mid = [mid[0] + sx * k, mid[1] + sy * k]; }
  out.text(label, mid[0] + tnx * 0.9, mid[1] + tny * 0.9, h, 'c', ang, 'dim');
}
function circlePts(c, r, n = 48) { const p = []; for (let i = 0; i <= n; i++) { const t = i / n * Math.PI * 2; p.push([c[0] + r * Math.cos(t), c[1] + r * Math.sin(t)]); } return p; }

// ------------------------------------------------------------------ foglio e cartiglio
const SHEETS = { A4: [297, 210], A3: [420, 297], A: [279.4, 215.9], B: [431.8, 279.4] };
function projSymbol(out, x, y, w, h, us) { // simbolo del metodo di proiezione (tronco di cono)
  const cy = y + h / 2, R = h * 0.32, r = R * 0.55, L = R * 2.2, gap = R * 0.9;
  const cx1 = x + w / 2 - (L + gap + R) / 2, cx2 = cx1 + L + gap + R;
  // vista laterale: trapezio
  const tx = us ? cx2 - R : cx1 - L / 2 + 0.0;
  const trap = (x0) => [[x0, cy - r], [x0 + L, cy - R], [x0 + L, cy + R], [x0, cy + r], [x0, cy - r]];
  const circ = (cx) => { out.line('thin', circlePts([cx, cy], R, 40)); out.line('thin', circlePts([cx, cy], r, 32)); };
  if (!us) { out.line('thin', trap(cx1 - L / 2)); circ(cx2); } else { circ(cx1); out.line('thin', trap(cx2 - L / 2)); }
  out.line('axis', [[cx1 - L / 2 - 1.5, cy], [cx2 + R + 1.5, cy]]);
  void tx;
}
function sheetFrame(out, o) {
  const [W, H] = SHEETS[o.sheet] || SHEETS.A3, iso = o.sheet !== 'B' && o.sheet !== 'A';
  const ml = iso ? 20 : 12.7, mo = iso ? 10 : 12.7;
  const fr = { x0: ml, y0: mo, x1: W - mo, y1: H - mo };
  out.line('frame', [[fr.x0, fr.y0], [fr.x1, fr.y0], [fr.x1, fr.y1], [fr.x0, fr.y1], [fr.x0, fr.y0]]);
  // segni di centratura
  out.line('frame', [[W / 2, 0 + mo - 5], [W / 2, fr.y0]]); out.line('frame', [[W / 2, fr.y1], [W / 2, fr.y1 + 5]]);
  out.line('frame', [[fr.x0 - 5, H / 2], [fr.x0, H / 2]]); out.line('frame', [[fr.x1, H / 2], [fr.x1 + 5, H / 2]]);
  // cartiglio (180 mm, in basso a destra)
  const bw = Math.min(180, fr.x1 - fr.x0), x0 = fr.x1 - bw, rows = [8, 12, 10, 10], bh = rows.reduce((s, v) => s + v, 0), y0 = fr.y1 - bh;
  out.line('frame', [[x0, y0], [fr.x1, y0], [fr.x1, fr.y1], [x0, fr.y1], [x0, y0]]);
  const ys = [y0]; rows.forEach(v => ys.push(ys[ys.length - 1] + v));
  for (let i = 1; i < rows.length; i++) out.line('thin', [[x0, ys[i]], [fr.x1, ys[i]]]);
  const lab = (s, x, y) => out.text(s, x + 1.2, y + 2.6, 1.8, 'l', 0, 'tb');
  const val = (s, x, y, w, rowH, hh = 3.2) => { let h = hh; s = String(s); while (TAV.textWidth(s, h) > w - 2.4 && h > 1.6) h -= 0.1; out.text(s, x + 1.2, y + rowH - 2, h, 'l', 0, 'tb'); };
  const TBD = tL('DA DEFINIRE', 'TO BE SPECIFIED'), V = (s) => (s && String(s).trim() ? String(s).trim().toUpperCase() : TBD);
  const cols = (fr2) => fr2.map(f => x0 + bw * f);
  // riga 0: tolleranze generali, unità, metodo
  { const [c1, c2] = cols([0.62, 0.8]); out.line('thin', [[c1, ys[0]], [c1, ys[1]]]); out.line('thin', [[c2, ys[0]], [c2, ys[1]]]);
    const tolTxt = UNITS === 'in' ? tL('SALVO INDICAZIONI: .XX ±.01  .XXX ±.005  ANGOLI ±0,5°', 'UNLESS NOTED: .XX ±.01  .XXX ±.005  ANGLES ±0.5°') : `${tL('TOLLERANZE GENERALI', 'GENERAL TOLERANCES')} ISO 2768-${o.tol || 'm'}`;
    val(tolTxt, x0, ys[0], c1 - x0, rows[0], 2.6);
    val(UNITS === 'in' ? tL('QUOTE IN POLLICI', 'DIMENSIONS IN INCHES') : tL('QUOTE IN MM', 'DIMENSIONS IN MM'), c1, ys[0], c2 - c1, rows[0], 2.4);
    projSymbol(out, c2, ys[0], fr.x1 - c2, rows[0], o.method === 'us'); }
  // riga 1: titolo | numero
  { const [c1] = cols([0.62]); out.line('thin', [[c1, ys[1]], [c1, ys[2]]]);
    lab(tL('TITOLO', 'TITLE'), x0, ys[1]); val(V(o.title), x0, ys[1], c1 - x0, rows[1], 4.2);
    lab(tL('N. DISEGNO', 'DRAWING NO.'), c1, ys[1]); val(V(o.number), c1, ys[1], fr.x1 - c1, rows[1], 3.4); }
  // riga 2: materiale | finitura | scala | foglio
  { const c = cols([0.34, 0.62, 0.8]); c.forEach(cx => out.line('thin', [[cx, ys[2]], [cx, ys[3]]]));
    lab(tL('MATERIALE', 'MATERIAL'), x0, ys[2]); val(V(o.material), x0, ys[2], c[0] - x0, rows[2], 3);
    lab(tL('FINITURA', 'FINISH'), c[0], ys[2]); val(V(o.finish), c[0], ys[2], c[1] - c[0], rows[2], 3);
    lab(tL('SCALA', 'SCALE'), c[1], ys[2]); val(o.scaleLabel || '-', c[1], ys[2], c[2] - c[1], rows[2], 3);
    lab(tL('FOGLIO', 'SHEET'), c[2], ys[2]); val(o.sheet === 'B' || o.sheet === 'A' ? 'ANSI ' + o.sheet : o.sheet, c[2], ys[2], fr.x1 - c[2], rows[2], 3); }
  // riga 3: disegnato | data | rev | massa/volume
  { const c = cols([0.34, 0.62, 0.8]); c.forEach(cx => out.line('thin', [[cx, ys[3]], [cx, ys[4]]]));
    lab(tL('DISEGNATO DA', 'DRAWN BY'), x0, ys[3]); val(V(o.author), x0, ys[3], c[0] - x0, rows[3], 3);
    lab(tL('DATA', 'DATE'), c[0], ys[3]); val(o.date || new Date().toISOString().slice(0, 10), c[0], ys[3], c[1] - c[0], rows[3], 3);
    lab('REV.', c[1], ys[3]); val(V(o.rev), c[1], ys[3], c[2] - c[1], rows[3], 3);
    lab(tL('VOLUME', 'VOLUME'), c[2], ys[3]); val(o.volume ? (UNITS === 'in' ? (o.volume / 16387.064).toFixed(3) + ' in³' : fmt(o.volume / 1000) + ' cm³') : '-', c[2], ys[3], fr.x1 - c[2], rows[3], 3); }
  return { W, H, fr, tb: { x0, y0, x1: fr.x1, y1: fr.y1 } };
}

// ------------------------------------------------------------------ viste
function edgeTopo(M, r) {
  const F = M.F, N = M.N, fid = r.faceId, E = [], cosT = Math.cos(3 * Math.PI / 180);
  for (let h = 0; h < F.length; h++) {
    const g = M.opp[h], f1 = (h / 3) | 0, a = F[h], b = F[h - (h % 3) + ((h % 3) + 1) % 3];
    if (g < 0) { E.push({ a, b, f: [f1] }); continue; }
    if (g < h) continue;
    const f2 = (g / 3) | 0;
    const dd = N[f1 * 3] * N[f2 * 3] + N[f1 * 3 + 1] * N[f2 * 3 + 1] + N[f1 * 3 + 2] * N[f2 * 3 + 2];
    if (fid[f1] !== fid[f2] && dd < cosT) E.push({ a, b, f: [f1] }); // spigolo vero del solido (i tangenti restano fuori)
    else E.push({ a, b, f: [f1, f2] });                                // solo se diventa contorno apparente
  }
  return E;
}
const VIEWS = {
  front: { dir: [0, 1, 0], u: [1, 0, 0], v: [0, 0, 1] },
  top: { dir: [0, 0, -1], u: [1, 0, 0], v: [0, 1, 0] },
  left: { dir: [1, 0, 0], u: [0, -1, 0], v: [0, 0, 1] },
  right: { dir: [-1, 0, 0], u: [0, 1, 0], v: [0, 0, 1] },
};
function projectAll(M, r, R, cache, o) {
  const key = R.map(x => Math.round(x * 1e6)).join(',') + '|' + (o.method || 'iso');
  if (cache.views && cache.key === key) return cache.views;
  if (!cache.E) cache.E = edgeTopo(M, r);
  const nV = M.V.length / 3, Vr = new Float64Array(M.V.length), Nr = new Float64Array(M.N.length);
  for (let i = 0; i < nV; i++) { const p = rot(R, [M.V[i * 3], M.V[i * 3 + 1], M.V[i * 3 + 2]]); Vr[i * 3] = p[0]; Vr[i * 3 + 1] = p[1]; Vr[i * 3 + 2] = p[2]; }
  for (let i = 0; i < M.N.length / 3; i++) { const p = rot(R, [M.N[i * 3], M.N[i * 3 + 1], M.N[i * 3 + 2]]); Nr[i * 3] = p[0]; Nr[i * 3 + 1] = p[1]; Nr[i * 3 + 2] = p[2]; }
  const mesh = { V: Vr, T: M.F }, topo = { N: Nr, E: cache.E };
  const bmin = [Infinity, Infinity, Infinity], bmax = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < nV; i++) for (let k = 0; k < 3; k++) { const x = Vr[i * 3 + k]; if (x < bmin[k]) bmin[k] = x; if (x > bmax[k]) bmax[k] = x; }
  const res = Math.min(1800, Math.max(900, Math.round(Math.sqrt(M.F.length / 3) * 6)));
  const one = (d) => {
    const pv = TAV.projectView(mesh, topo, d.dir, d.u, d.v, { crease: 179.99, res });
    let x0 = Infinity, y1 = -Infinity; for (let i = 0; i < nV; i++) { const x = Vr[i * 3] * d.u[0] + Vr[i * 3 + 1] * d.u[1] + Vr[i * 3 + 2] * d.u[2], y = Vr[i * 3] * d.v[0] + Vr[i * 3 + 1] * d.v[1] + Vr[i * 3 + 2] * d.v[2]; if (x < x0) x0 = x; if (y > y1) y1 = y; }
    return Object.assign(pv, { dir: d.dir, u: d.u, v: d.v, x0, y1 });
  };
  const side = o.method === 'us' ? VIEWS.right : VIEWS.left;
  const views = { front: one(VIEWS.front), top: one(VIEWS.top), side: one(side), bmin, bmax };
  const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
  const idir = unit(add(add(mul(X, -1), Y), mul(Z, -1))), iu = unit(add(X, Y)), iv = unit(cross(iu, idir));
  views.iso = one({ dir: idir, u: iu, v: iv }); views.iso.hid = [];
  cache.key = key; cache.views = views;
  return views;
}

// ------------------------------------------------------------------ quote e richiami per ogni vista
const ISO_SCALES = [50, 20, 10, 5, 2, 1, 0.5, 0.2, 0.1, 0.05, 0.02, 0.01];
const scaleLabel = (s) => { const f = (v) => String(Math.round(v * 100) / 100).replace('.', LANG === 'en' ? '.' : ','); return s >= 1 ? f(s) + ':1' : '1:' + f(1 / s); };
function holeLabel(hl, n) {
  const pre = n > 1 ? n + '× ' : '', lines = [];
  let l1 = pre + 'Ø' + fmt(hl.r * 2);
  if (hl.through) l1 += ' ' + tL('PASSANTE', 'THRU'); else if (hl.depth > 0) l1 += ' ' + tL('PROF.', 'DEPTH') + ' ' + fmt(hl.depth);
  lines.push(l1);
  if (hl.cb) lines.push(tL('LAMATURA', 'CBORE') + ' Ø' + fmt(hl.cb.r * 2) + ' ' + tL('PROF.', 'DEPTH') + ' ' + fmt(hl.cb.depth));
  if (hl.cs) lines.push(tL('SVASATURA', 'CSK') + ' Ø' + fmt(hl.cs.r * 2) + ' × ' + fmtA(hl.cs.ang));
  return lines;
}
const q = (x, g = 0.01) => Math.round(x / g);
function holeKey(h, R) { const a = rot(R, h.a).map(x => Math.round(Math.abs(x) * 1000)); return [a.join(','), q(h.r), h.through ? 'T' : q(h.depth), h.cb ? q(h.cb.r) + ':' + q(h.cb.depth) : '', h.cs ? q(h.cs.r) + ':' + Math.round(h.cs.ang) : ''].join('|'); }

function planView(feats, R, views, o) {
  const vw = ['front', 'top', 'side'], bmin = views.bmin.slice(), bmax = views.bmax.slice();
  // ingombri esatti: la mesh sta dentro i cilindri (corde), quindi si aggancia ai piani e ai cilindri esterni
  for (let k = 0; k < 3; k++) {
    const cand = [];
    for (const P of feats.planes) { const n = rot(R, P.n); if (Math.abs(Math.abs(n[k]) - 1) < 1e-4) cand.push(P.d / n[k]); }
    for (const b of feats.bosses.concat(feats.arcs.filter(x => !x.concave))) { const a = rot(R, b.a); if (Math.abs(a[k]) > 1e-3) continue; const c = rot(R, b.c || add(b.p, mul(b.a, (b.H0 + b.H1) / 2))); cand.push(c[k] + b.r, c[k] - b.r); }
    const tolS = Math.max(0.02, (bmax[k] - bmin[k]) * 0.002);
    const snap = (x) => { let best = x, bd = tolS; for (const c of cand) { const d = Math.abs(c - x); if (d < bd) { bd = d; best = c; } } return best; };
    bmin[k] = snap(bmin[k]); bmax[k] = snap(bmax[k]);
  }
  const plan = {}; for (const k of vw) plan[k] = { h: [], v: [], callouts: [], marks: [], axes: [] };
  const par = (a, d) => Math.abs(dot(a, d)) > 0.9995, perp = (a, d) => Math.abs(dot(a, d)) < 0.002;
  const wAx = (d) => d.map(Math.abs).indexOf(Math.max(...d.map(Math.abs)));
  // dove va ogni asse del mondo: [vista, lato quota]
  const isUS = o.method === 'us';
  const sideH = isUS ? 1 : -1; // segno di u della vista laterale lungo Y
  const shown = [new Set(), new Set(), new Set()];
  const addVal = (view, which, axis, world, force) => {
    const key = Math.round(world * 50); if (!force && shown[axis].has(key)) return; shown[axis].add(key);
    const datum = view === 'side' && which === 'h' ? (sideH > 0 ? bmin[axis] : bmax[axis]) : bmin[axis];
    const val = Math.abs(world - datum); if (val < 0.05) return;
    const list = plan[view][which]; if (!list.some(x => Math.abs(x.val - val) < 0.02)) list.push({ val, world });
  };
  // ingombri
  addVal('front', 'h', 0, bmax[0], true); addVal('front', 'v', 2, bmax[2], true); addVal('top', 'v', 1, bmax[1], true);
  // gradini fra piani paralleli (i più estesi)
  if (o.dims !== false) {
    const lv = [[], [], []];
    for (const P of feats.planes) { if (P.inHole) continue; const n = rot(R, P.n), k = wAx(n); if (Math.abs(n[k]) < 0.9999) continue; const x = P.d / n[k]; const L = lv[k], f = L.find(e => Math.abs(e.x - x) < 0.02); if (f) f.area += P.area; else L.push({ x, area: P.area }); }
    const target = [['front', 'h'], ['top', 'v'], ['front', 'v']];
    for (let k = 0; k < 3; k++) {
      const inner = lv[k].filter(e => e.x > bmin[k] + 0.05 && e.x < bmax[k] - 0.05 && e.area > feats.totA * 0.004).sort((a, b) => b.area - a.area).slice(0, 4);
      for (const e of inner) addVal(target[k][0], target[k][1], k, e.x);
    }
  }
  // fori e perni
  const allHoles = feats.holes.map(h => ({ h, a: rot(R, h.a), p: rot(R, h.p), key: holeKey(h, R) }));
  const allBoss = feats.bosses.map(b => ({ h: b, a: rot(R, b.a), p: rot(R, b.p), key: 'B' + q(b.r) }));
  const forView = { front: VIEWS.front.dir, top: VIEWS.top.dir, side: (isUS ? VIEWS.right : VIEWS.left).dir };
  const posTarget = { front: [[0, 'h'], [2, 'v']], top: [[0, 'h'], [1, 'v']], side: [[1, 'h'], [2, 'v']] };
  for (const vk of vw) {
    const d = forView[vk], groups = new Map();
    for (const it of allHoles.concat(allBoss)) {
      const c0 = add(it.p, mul(it.a, it.h.H0)), c1 = add(it.p, mul(it.a, it.h.H1));
      if (par(it.a, d)) {
        const ctr = c0; plan[vk].marks.push({ c: ctr, r: it.h.r });
        if (!groups.has(it.key)) groups.set(it.key, { items: [], hole: it.h, boss: it.key[0] === 'B' }); groups.get(it.key).items.push({ c: ctr, r: it.h.r });
        if (o.dims !== false) for (const [ax, w] of posTarget[vk]) addVal(vk, w, ax, ctr[ax]);
      } else if (perp(it.a, d)) plan[vk].axes.push({ c0, c1, r: it.h.r });
    }
    for (const g of groups.values()) plan[vk].callouts.push({ lines: g.boss ? [(g.items.length > 1 ? g.items.length + '× ' : '') + 'Ø' + fmt(g.hole.r * 2)] : holeLabel(g.hole, g.items.length), items: g.items });
    // raggi (archi) visti di testa
    const rg = new Map();
    for (const ar of feats.arcs) { const a = rot(R, ar.a); if (!par(a, d)) continue; const k = q(ar.r); if (!rg.has(k)) rg.set(k, { r: ar.r, items: [] }); rg.get(k).items.push({ P: rot(R, ar.P), c: rot(R, ar.c) }); }
    if (o.dims !== false) for (const ar of feats.arcs) { if (!ar.concave || ar.cover < 0.9 * Math.PI) continue; const a = rot(R, ar.a); if (!par(a, d)) continue; const c = rot(R, ar.c); plan[vk].marks.push({ c, r: ar.r }); for (const [ax, w] of posTarget[vk]) addVal(vk, w, ax, c[ax]); }
    for (const g of rg.values()) plan[vk].callouts.push({ lines: [(g.items.length > 1 ? g.items.length + '× ' : '') + 'R' + fmt(g.r)], items: g.items.map(i => ({ c: i.c, r: 0, P: i.P })), arc: true });
  }
  for (const vk of vw) { plan[vk].h.sort((a, b) => a.val - b.val); plan[vk].v.sort((a, b) => a.val - b.val); plan[vk].callouts = plan[vk].callouts.slice(0, 8); }
  return plan;
}

// ------------------------------------------------------------------ tavola completa
function drawSheet(M, r, feats, o, cache) {
  LANG = o.lang === 'en' ? 'en' : 'it'; UNITS = o.units === 'in' ? 'in' : 'mm';
  const R = o.R || [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const views = projectAll(M, r, R, cache, o);
  const plan = planView(feats, R, views, o);
  const isUS = o.method === 'us';
  const out = makeOut();
  // note (raggi non quotati, ecc.)
  const notes = [];
  const tor = [...new Set(feats.tori)].sort((a, b) => a - b), sph = [...new Set(feats.spheres)];
  if (tor.length) notes.push(tL('RACCORDI NON QUOTATI', 'UNDIMENSIONED FILLETS') + ' ' + tor.slice(0, 4).map(x => 'R' + fmt(x)).join(', '));
  if (sph.length) notes.push(tL('SFERE', 'SPHERES') + ' ' + sph.slice(0, 3).map(x => 'SR' + fmt(x)).join(', '));
  notes.push(tL('SPIGOLI VIVI SMUSSATI 0,2 × 45° SE NON INDICATO', 'BREAK SHARP EDGES 0.2 × 45° UNLESS NOTED'));
  const noteH = 2.5, notesBlockH = notes.length * noteH * 1.8 + noteH * 2;
  const side = (vk) => ({ h: vk === 'top' && isUS ? 't' : 'b', v: vk === 'side' ? 'r' : 'l', c: vk === 'top' && isUS ? 'b' : 't' });
  const F = views.front, T = views.top, S = views.side, gap = 8;
  // margini per vista e scala che ci sta nel foglio
  const fit = (sheet) => {
    const th = sheet === 'A4' || sheet === 'A' ? 3 : 3.5, step = th * 2, base = th * 2.6;
    const fr0 = sheetFrame(makeOut(), Object.assign({}, o, { sheet, scaleLabel: '1:1' }));
    const mg = {};
    for (const vk of ['front', 'top', 'side']) {
      const P = plan[vk], sd = side(vk), m = { l: 4, r: 4, t: 4, b: 4 };
      const dimM = (n) => (n ? base + (n - 1) * step + th + 2 : 4);
      m[sd.h] = Math.max(m[sd.h], dimM(P.h.length)); m[sd.v] = Math.max(m[sd.v], dimM(P.v.length));
      const nc = P.callouts.reduce((t, c) => t + c.lines.length, 0);
      if (nc) m[sd.c] = Math.max(m[sd.c], th * 2 + nc * th * 1.7 + 2);
      // i richiami escono a destra: serve spazio per il testo più lungo
      const tw = P.callouts.reduce((w, c) => Math.max(w, ...c.lines.map(l => TAV.textWidth(l, th))), 0);
      m.r = Math.max(m.r, tw > 0 ? Math.min(tw * 0.6, 40) : 4);
      mg[vk] = m;
    }
    const area = { x0: fr0.fr.x0 + 4, y0: fr0.fr.y0 + 4, x1: fr0.fr.x1 - 4, y1: fr0.tb.y0 - notesBlockH - 2 };
    const cA = { l: Math.max(mg.front.l, mg.top.l), r: Math.max(mg.front.r, mg.top.r) }, cB = { l: mg.side.l, r: mg.side.r };
    const rF = { t: Math.max(mg.front.t, mg.side.t), b: Math.max(mg.front.b, mg.side.b) }, rT = { t: mg.top.t, b: mg.top.b };
    const fixW = cA.l + cA.r + cB.l + cB.r + gap, fixH = rF.t + rF.b + rT.t + rT.b + gap;
    const sRaw = Math.min((area.x1 - area.x0 - fixW) / (F.W + S.W), (area.y1 - area.y0 - fixH) / (F.H + T.H));
    const s = ISO_SCALES.find(v => v <= sRaw * 0.999) || ISO_SCALES[ISO_SCALES.length - 1];
    return { th, step, base, fr0, mg, area, cA, cB, rF, rT, fixW, fixH, sRaw, s };
  };
  let sheet = SHEETS[o.sheet] ? o.sheet : 'auto', L;
  if (sheet === 'auto') { // il foglio piccolo se la scala non peggiora (o resta almeno 1:1)
    const [sm, bg] = UNITS === 'in' ? ['A', 'B'] : ['A4', 'A3'], a = fit(sm), b2 = fit(bg);
    if (a.s >= b2.s || a.s >= 1) { sheet = sm; L = a; } else { sheet = bg; L = b2; }
  }
  else L = fit(sheet);
  o = Object.assign({}, o, { sheet, volume: o.volume || feats.volume });
  const { th, step, base, fr0, mg, area, cA, cB, rF, rT, fixW, fixH, sRaw } = L;
  let s = L.s;
  if (o.scale && +o.scale > 0) s = +o.scale;
  const usedW = fixW + (F.W + S.W) * s, usedH = fixH + (F.H + T.H) * s;
  const offX = Math.max(0, (area.x1 - area.x0 - usedW) / 2) * 0.6, offY = Math.max(0, (area.y1 - area.y0 - usedH) / 2) * 0.5;
  const fx = area.x0 + offX + cA.l;
  let fy, ty;
  if (!isUS) { fy = area.y0 + offY + rF.t; ty = fy + F.H * s + rF.b + gap + rT.t; }
  else { ty = area.y0 + offY + rT.t; fy = ty + T.H * s + rT.b + gap + rF.t; }
  const sx = fx + F.W * s + cA.r + gap + cB.l, sy = fy;
  const pos = { front: [fx, fy], top: [fx, ty], side: [sx, sy] }, V = { front: F, top: T, side: S };
  // vista: punto del mondo (ruotato) → foglio
  const toSheet = (vk, P) => { const v = V[vk], [ox, oy] = pos[vk]; return [ox + (dot(P, v.u) - v.x0) * s, oy + (v.y1 - dot(P, v.v)) * s]; };
  // linee delle viste
  for (const vk of ['front', 'top', 'side']) {
    const v = V[vk], [ox, oy] = pos[vk];
    for (const p of v.vis) out.line('vis', p.map(q2 => [ox + q2[0] * s, oy + q2[1] * s]));
    if (o.hidden !== false) for (const p of v.hid) out.line('hid', p.map(q2 => [ox + q2[0] * s, oy + q2[1] * s]));
  }
  // assi e segni di centro
  if (o.axes !== false) for (const vk of ['front', 'top', 'side']) {
    const P = plan[vk];
    for (const m of P.marks) { const c = toSheet(vk, m.c), rr = m.r * s, e = rr + 2.5; out.line('axis', [[c[0] - e, c[1]], [c[0] + e, c[1]]]); out.line('axis', [[c[0], c[1] - e], [c[0], c[1] + e]]); }
    const seen = new Set();
    for (const a of P.axes) {
      const A1 = toSheet(vk, a.c0), B1 = toSheet(vk, a.c1), k = [A1, B1].map(p => p.map(x => Math.round(x * 5)).join(',')).sort().join('|'); if (seen.has(k)) continue; seen.add(k);
      const dx = B1[0] - A1[0], dy = B1[1] - A1[1], L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
      out.line('axis', [[A1[0] - ux * 2.5, A1[1] - uy * 2.5], [B1[0] + ux * 2.5, B1[1] + uy * 2.5]]);
    }
  }
  // quote a partire dal riferimento (spigolo sinistro e inferiore della vista)
  for (const vk of ['front', 'top', 'side']) {
    const v = V[vk], [ox, oy] = pos[vk], w = v.W * s, h = v.H * s, P = plan[vk], sd = side(vk);
    P.h.forEach((d, i) => {
      const off = base + i * step;
      if (sd.h === 'b') dimLine(out, [ox, oy + h], [ox + d.val * s, oy + h], off, fmt(d.val), th);
      else dimLine(out, [ox + d.val * s, oy], [ox, oy], off, fmt(d.val), th);
    });
    P.v.forEach((d, i) => {
      const off = base + i * step;
      if (sd.v === 'l') dimLine(out, [ox, oy + h], [ox, oy + h - d.val * s], -off, fmt(d.val), th);
      else dimLine(out, [ox + w, oy + h - d.val * s], [ox + w, oy + h], -off, fmt(d.val), th);
    });
    // richiami con linea di richiamo a 45°: il più a sinistra va sulla riga più lontana (le linee non si incrociano)
    const cl = P.callouts.map(c => { let best = null; for (const it of c.items) { const C = toSheet(vk, it.c); if (!best || C[0] + (sd.c === 't' ? -C[1] : C[1]) > best.C[0] + (sd.c === 't' ? -best.C[1] : best.C[1])) best = { C, it }; } return Object.assign({}, c, best); }).filter(c => c.C);
    const dirY = sd.c === 't' ? -1 : 1, usedOff = [];
    // punto di partenza sul cerchio: 45°, oppure un altro angolo se la linea coincide con quella di un cerchio concentrico
    cl.sort((a, b) => a.it.r - b.it.r);
    for (const c of cl) {
      let start = null;
      if (c.arc) start = toSheet(vk, c.it.P);
      else for (const deg of [45, 20, 70, 8, 82, 32, 58]) {
        const t = deg * Math.PI / 180, P2 = [c.C[0] + c.it.r * s * Math.cos(t), c.C[1] + dirY * c.it.r * s * Math.sin(t)], off = P2[0] - dirY * P2[1];
        if (!start) start = P2;
        if (usedOff.every(u => Math.abs(u - off) > th)) { start = P2; break; }
      }
      c.start = start; c.k = start[0] - dirY * start[1]; usedOff.push(c.k);
    }
    // la linea più a destra va sulla riga più vicina: le linee di richiamo non attraversano i testi
    cl.sort((a, b) => b.k - a.k);
    let acc = 0;
    for (const c of cl) {
      const start = c.start;
      const lineY = (sd.c === 't' ? oy : oy + h) + dirY * (th * 1.6 + acc + (sd.c === 't' ? (c.lines.length - 1) * th * 1.7 : 0));
      acc += c.lines.length * th * 1.7;
      const dy = Math.abs(lineY - start[1]), elbow = [start[0] + dy, lineY], tw = Math.max(...c.lines.map(l => TAV.textWidth(l, th)));
      // freccia sul cerchio
      const ar = th * 0.8, a1 = Math.PI / 4 + 0.33, a2 = Math.PI / 4 - 0.33;
      out.line('dim', [start, elbow, [elbow[0] + tw + 2, lineY]]);
      out.line('dim', [[start[0] + Math.cos(a1) * ar, start[1] + dirY * Math.sin(a1) * ar], start, [start[0] + Math.cos(a2) * ar, start[1] + dirY * Math.sin(a2) * ar]]);
      c.lines.forEach((l, i) => out.text(l, elbow[0] + 1, lineY - 0.8 + i * th * 1.7, th, 'l', 0, 'dim'));
    }
  }
  // isometrica nell'angolo libero
  if (o.iso !== false && views.iso) {
    const I = views.iso;
    let bx0 = sx - cB.l, bx1 = area.x1, by0, by1;
    if (!isUS) { by0 = sy + S.H * s + mg.side.b + 4; by1 = area.y1; }
    else { by0 = area.y0; by1 = fy - rF.t - 4; }
    const si = Math.min((bx1 - bx0) / I.W, (by1 - by0) / I.H) * 0.85;
    if (si * Math.max(I.W, I.H) > 22) {
      const ox = bx0 + ((bx1 - bx0) - I.W * si) / 2, oy = by0 + ((by1 - by0) - I.H * si) / 2;
      for (const p of I.vis) out.line('vis', p.map(q2 => [ox + q2[0] * si, oy + q2[1] * si]));
    }
  }
  // note sopra il cartiglio
  notes.forEach((n, i) => out.text((i + 1) + '. ' + n, fr0.tb.x0 + 1, fr0.tb.y0 - notesBlockH + noteH * 2.2 + i * noteH * 1.8, noteH, 'l', 0, 'txt'));
  out.text(tL('NOTE', 'NOTES'), fr0.tb.x0 + 1, fr0.tb.y0 - notesBlockH + noteH * 0.4 + 0.2, noteH, 'l', 0, 'txt');
  // cornice e cartiglio con la scala vera
  const fr = sheetFrame(out, Object.assign({}, o, { scaleLabel: scaleLabel(s) }));
  // testo a tratto (Hershey) per SVG, PDF e Tratto; il DXF usa entità TEXT modificabili
  for (const t of out.texts) t.st = TAV.text(t.s.replace(/×/g, 'x').replace(/³/g, '3'), t.x, t.y, t.h, t.a, t.rot, true);
  const nHoles = feats.holes.length;
  return { sheet, W: fr.W, H: fr.H, lines: out.lines, texts: out.texts, scale: s, scaleLabel: scaleLabel(s), fit: sRaw >= s, info: { holes: nHoles, groups: Object.values(plan).reduce((t, p) => t + p.callouts.length, 0), dims: Object.values(plan).reduce((t, p) => t + p.h.length + p.v.length, 0) } };
}

const api = { features, drawSheet, SHEETS };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SOLTAV = api;
})(typeof window !== 'undefined' ? window : globalThis);
