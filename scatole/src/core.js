/* Scatole core v0.1 — fustelle parametriche: contorno di taglio, linee di piega, etichette, istruzioni.
   Coordinate in mm, x a destra, y verso il basso (come il foglio). Richiede ClipperLib nello scope globale (o require in Node).
   Tipi: postale (FEFCO 0427), americana (FEFCO 0201), astuccio con linguette (ECMA A20, chiusura inversa), vassoio con coperchio. */
(function (root) {
'use strict';
const isNode = typeof module !== 'undefined' && module.exports;
const ClipperLib = root.ClipperLib || (isNode ? require('../../tratto/src/vendor/clipper.min.js') : null);
const tL = (it, en) => (root.TRATTO_LANG === 'en' ? en : it);
const SC = 100; // 0,01 mm

// ---------------------------------------------------------------- forme
const R = (x0, y0, x1, y1) => { const a = Math.min(x0, x1), b = Math.max(x0, x1), c = Math.min(y0, y1), d = Math.max(y0, y1); return [[a, c], [b, c], [b, d], [a, d]]; };
function arc(cx, cy, r, a0, a1, n) { const o = []; n = n || Math.max(6, Math.ceil(Math.abs(a1 - a0) * r / 1.2)); for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; o.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } return o; }
// rettangolo con raggi diversi per angolo: [alto-sx, alto-dx, basso-dx, basso-sx] (y verso il basso)
function RR(x0, y0, x1, y1, r) {
  const [a, b, c, d] = r, P = Math.PI, o = [];
  a ? o.push(...arc(x0 + a, y0 + a, a, P, 1.5 * P)) : o.push([x0, y0]);
  b ? o.push(...arc(x1 - b, y0 + b, b, 1.5 * P, 2 * P)) : o.push([x1, y0]);
  c ? o.push(...arc(x1 - c, y1 - c, c, 0, 0.5 * P)) : o.push([x1, y1]);
  d ? o.push(...arc(x0 + d, y1 - d, d, 0.5 * P, P)) : o.push([x0, y1]);
  return o;
}
const circle = (cx, cy, r) => arc(cx, cy, r, 0, 2 * Math.PI, Math.max(24, Math.ceil(r * 3))).slice(0, -1);
const toC = (p) => p.map(([x, y]) => ({ X: Math.round(x * SC), Y: Math.round(y * SC) }));
const fromC = (p) => p.map(q => [q.X / SC, q.Y / SC]);
function boolean(subj, clip, type) {
  const c = new ClipperLib.Clipper();
  c.AddPaths(subj.map(toC), ClipperLib.PolyType.ptSubject, true);
  if (clip && clip.length) c.AddPaths(clip.map(toC), ClipperLib.PolyType.ptClip, true);
  const out = new ClipperLib.Paths();
  c.Execute(type, out, ClipperLib.PolyFillType.pftNonZero, ClipperLib.PolyFillType.pftNonZero);
  return ClipperLib.Clipper.CleanPolygons(out, 0.5).map(fromC).filter(r => r.length > 2);
}
const union = (a) => boolean(a, [], ClipperLib.ClipType.ctUnion);
const diff = (a, b) => boolean(a, b, ClipperLib.ClipType.ctDifference);
function ringArea(r) { let s = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; s += p[0] * q[1] - q[0] * p[1]; } return s / 2; }

// ---------------------------------------------------------------- costruttore di un pezzo
function Piece() {
  const parts = [], holes = [], folds = [], labels = [];
  return {
    parts, holes, folds, labels,
    add(p) { parts.push(p); return this; },
    hole(p) { holes.push(p); return this; },
    // segmento di piega; gaps = intervalli [a,b] (lungo il segmento, in mm dall'inizio) da lasciare liberi (fessure)
    fold(x0, y0, x1, y1, gaps) {
      if (Math.hypot(x1 - x0, y1 - y0) < 0.5) return this;
      const L = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / L, uy = (y1 - y0) / L;
      let cur = 0; const gs = (gaps || []).slice().sort((a, b) => a[0] - b[0]);
      for (const [a, b] of gs.concat([[L, L]])) { if (a - cur > 0.5) folds.push([[x0 + ux * cur, y0 + uy * cur], [x0 + ux * Math.min(a, L), y0 + uy * Math.min(a, L)]]); cur = Math.max(cur, b); }
      return this;
    },
    label(x, y, t, rot) { labels.push({ x, y, t, rot: rot || 0 }); return this; },
  };
}
function finish(pc) {
  const cut = diff(union(pc.parts), pc.holes);
  return { cut, folds: pc.folds, labels: pc.labels };
}
function bboxOf(rings) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const r of rings) for (const [x, y] of r) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; } return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 }; }
function moveP(p, dx, dy) { return { cut: p.cut.map(r => r.map(([x, y]) => [x + dx, y + dy])), folds: p.folds.map(s => s.map(([x, y]) => [x + dx, y + dy])), labels: p.labels.map(l => Object.assign({}, l, { x: l.x + dx, y: l.y + dy })) }; }

// ---------------------------------------------------------------- tipi di scatola
// o = { L, W, H (interni, mm), t (spessore), lidH (vassoio), notch (astuccio), tabs (postale) }
const gapOf = (t) => Math.max(1, t);
const dcOf = (t) => (t >= 1 ? t : 0); // doppia cordonatura sul cartone spesso

// FEFCO 0427 — scatola postale: fondo, pareti laterali doppie con linguette, orecchie, coperchio con alette e linguetta frontale
function mailer(o) {
  const t = o.t, e = gapOf(t), dc = dcOf(t);
  const A = o.W + t, B = o.L + 4 * t + 1, h = o.H + t, hi = h - t - 0.5;
  const pc = Piece();
  pc.add(R(0, 0, A, B)).label(A / 2, B / 2, tL('Fondo', 'Base'));
  pc.add(R(-h, 0, 0, B)).label(-h / 2, B / 2, tL('Fronte', 'Front'), -90);
  pc.add(R(A, 0, A + h, B)).label(A + h / 2, B / 2, tL('Retro', 'Back'), 90);
  pc.fold(0, 0, 0, B).fold(A, 0, A, B);
  // orecchie su fronte e retro
  const E = Math.min(A * 0.45, h), c = Math.min(E, h) * 0.3;
  for (const [xa, xb] of [[-h + t + 0.5, -e], [A + e, A + h - t - 0.5]]) {
    const outer = xa < 0 ? xa : xb, inner = xa < 0 ? xb : xa, s = Math.sign(outer - inner);
    pc.add([[inner, 0], [outer, 0], [outer, -E + c], [outer - s * c, -E], [inner, -E]]);
    pc.add([[inner, B], [outer, B], [outer, B + E - c], [outer - s * c, B + E], [inner, B + E]]);
    pc.fold(xa, 0, xb, 0).fold(xa, B, xb, B);
  }
  // pareti laterali doppie
  const wt = Math.max(8, Math.min(25, A * 0.18)), dt = Math.max(3, t + 2), st = t + 1;
  const tabsAt = o.tabs === false ? [] : [A * 0.3, A * 0.7];
  for (const sgn of [-1, 1]) {
    const y0 = sgn < 0 ? 0 : B, Y = (d) => y0 + sgn * d;
    pc.add(R(0, Y(0), A, Y(h))).label(A / 2, Y(h / 2), tL('Lato', 'Side'));
    if (dc) pc.add(R(e + t, Y(h), A - e - t, Y(h + dc)));
    pc.add(R(e + t, Y(h + dc), A - e - t, Y(h + dc + hi))).label(A / 2, Y(h + dc + hi / 2), tL('Lato interno', 'Inner side'));
    for (const cx of tabsAt) {
      pc.add(R(cx - wt / 2, Y(h + dc + hi), cx + wt / 2, Y(h + dc + hi + dt)));
      pc.hole(R(cx - wt / 2 - 0.5, Y(0), cx + wt / 2 + 0.5, Y(-st)));
    }
    pc.fold(0, y0, A, y0, tabsAt.map(cx => [cx - wt / 2 - 0.5, cx + wt / 2 + 0.5]));
    pc.fold(e + t, Y(h), A - e - t, Y(h)); if (dc) pc.fold(e + t, Y(h + dc), A - e - t, Y(h + dc));
  }
  // coperchio
  const X0 = A + h + dc, X1 = X0 + A + t;
  if (dc) pc.add(R(A + h, 0, X0, B));
  pc.add(R(X0, -t, X1, B + t)).label((X0 + X1) / 2, B / 2, tL('Coperchio', 'Lid'));
  pc.fold(A + h, 0, A + h, B); if (dc) pc.fold(X0, 0, X0, B);
  const hf = Math.max(6, h - 2 * t - 1), ch = Math.min(hf, (X1 - X0) * 0.4);
  pc.add([[X0 + 1, -t], [X1 - 1, -t], [X1 - 1, -t - hf + 3], [X1 - 4, -t - hf], [X0 + 1 + ch, -t - hf]]);
  pc.add([[X0 + 1, B + t], [X1 - 1, B + t], [X1 - 1, B + t + hf - 3], [X1 - 4, B + t + hf], [X0 + 1 + ch, B + t + hf]]);
  pc.fold(X0 + 1, -t, X1 - 1, -t).fold(X0 + 1, B + t, X1 - 1, B + t);
  // linguetta frontale
  const ht = Math.max(10, h - 2 * t - 1), ya = t + 1, yb = B - t - 1, r = Math.min(ht * 0.4, 10);
  if (dc) pc.add(R(X1, ya, X1 + dc, yb));
  pc.add(RR(X1 + dc, ya, X1 + dc + ht, yb, [0, r, r, 0])).label(X1 + dc + ht / 2, B / 2, tL('Linguetta', 'Tuck'), 90);
  pc.fold(X1, ya, X1, yb); if (dc) pc.fold(X1 + dc, ya, X1 + dc, yb);
  return {
    pieces: [finish(pc)], outer: [o.L + 4 * t, o.W + 2 * t, o.H + 2 * t],
    steps: [
      tL('Piega tutte le linee rosse prima di montare (con un righello e una punta smussata, verso l’interno).', 'Crease every red line before assembling (with a ruler and a blunt tip, towards the inside).'),
      tL('Alza fronte e retro; piega le orecchie di 90° verso l’interno.', 'Raise front and back; fold the ears 90° inwards.'),
      tL('Alza i lati e ripiegali dentro sopra le orecchie: le linguette entrano nelle fessure del fondo.', 'Raise the sides and fold them inwards over the ears: the tabs go into the slots in the base.'),
      tL('Chiudi il coperchio: le alette laterali scendono all’interno, la linguetta entra dietro il fronte.', 'Close the lid: the side flaps go inside, the tuck goes behind the front.'),
    ],
  };
}

// FEFCO 0201 — scatola americana: 4 pannelli, alette sopra e sotto, linguetta da incollare
function rsc(o) {
  const t = o.t, a = o.L + t, b = o.W + t, hp = o.H + 2 * t, F = (o.W + t) / 2, s = Math.max(2, 1.5 * t);
  const g = Math.min(t < 1 ? 14 : 30, Math.min(a, b) / 2), tp = Math.min(g * 0.7, hp * 0.2);
  const xs = [g, g + a, g + a + b, g + 2 * a + b, g + 2 * a + 2 * b];
  const pc = Piece();
  pc.add(R(g, F, xs[4], F + hp));
  pc.add([[g, F], [g, F + hp], [0, F + hp - tp], [0, F + tp]]).label(g / 2, F + hp / 2, tL('Colla', 'Glue'), -90);
  const names = [tL('Lungo', 'Long'), tL('Corto', 'Short'), tL('Lungo', 'Long'), tL('Corto', 'Short')];
  for (let i = 0; i < 4; i++) {
    const xa = xs[i] + (i ? s / 2 : 0), xb = xs[i + 1] - (i < 3 ? s / 2 : 0);
    pc.add(R(xa, 0, xb, F)).add(R(xa, F + hp, xb, 2 * F + hp));
    pc.label((xs[i] + xs[i + 1]) / 2, F + hp / 2, names[i]);
  }
  for (let i = 0; i < 4; i++) pc.fold(xs[i], F, xs[i], F + hp);
  pc.fold(g, F, xs[4], F).fold(g, F + hp, xs[4], F + hp);
  return {
    pieces: [finish(pc)], outer: [o.L + 2 * t, o.W + 2 * t, o.H + 2 * t],
    steps: [
      tL('Piega tutte le linee rosse prima di montare.', 'Crease every red line before assembling.'),
      tL('Incolla (o fissa con nastro) la linguetta laterale all’interno dell’ultimo pannello: ottieni un tubo.', 'Glue (or tape) the side tab inside the last panel: you get a tube.'),
      tL('Chiudi il fondo: prima le alette corte, poi le lunghe, e fissale con il nastro.', 'Close the bottom: short flaps first, then the long ones, and tape them.'),
      tL('Riempi la scatola e chiudi il sopra nello stesso modo.', 'Fill the box and close the top the same way.'),
    ],
  };
}

// ECMA A20 — astuccio con linguette (chiusura inversa): coperchio sul retro in alto, fondo sul fronte in basso
function tuck(o) {
  const t = o.t, a = o.L + t, b = o.W + t, h = o.H + t;
  const g = Math.min(t < 1 ? 12 : 20, Math.min(a, b) / 3), tp = Math.min(g * 0.6, h * 0.2);
  const T = Math.min(Math.max(10, 0.35 * b + 8), 30), D = Math.max(8, b * 0.55), cl = t + 0.5;
  const top = b + T, xs = [g, g + a, g + a + b, g + 2 * a + b, g + 2 * a + 2 * b];
  const pc = Piece();
  pc.add(R(g, top, xs[4], top + h));
  pc.add([[g, top], [g, top + h], [0, top + h - tp], [0, top + tp]]).label(g / 2, top + h / 2, tL('Colla', 'Glue'), -90);
  ['Fronte', 'Lato', 'Retro', 'Lato'].forEach((n, i) => pc.label((xs[i] + xs[i + 1]) / 2, top + h / 2, tL(n, { Fronte: 'Front', Lato: 'Side', Retro: 'Back' }[n])));
  for (let i = 0; i < 4; i++) pc.fold(xs[i], top, xs[i], top + h);
  // coperchio (retro, in alto) e fondo (fronte, in basso), ciascuno con la sua linguetta
  const lid = (x0, x1, yH, dir) => {
    const Y = (d) => yH + dir * d, r = Math.min(T * 0.5, 6);
    pc.add(R(x0, Y(0), x1, Y(b)));
    pc.add(dir < 0 ? RR(x0 + cl, Y(b + T), x1 - cl, Y(b), [r, r, 0, 0]) : RR(x0 + cl, Y(b), x1 - cl, Y(b + T), [0, 0, r, r]));
    pc.fold(x0, Y(0), x1, Y(0)).fold(x0 + cl, Y(b), x1 - cl, Y(b));
    pc.label((x0 + x1) / 2, Y(b / 2), dir < 0 ? tL('Coperchio', 'Lid') : tL('Fondo', 'Bottom'));
  };
  lid(xs[2], xs[3], top, -1); lid(xs[0], xs[1], top + h, 1);
  // alette antipolvere sui lati (staccate di 1 mm dal coperchio/fondo)
  const dust = (x0, x1, yH, dir, lidSide) => {
    const Y = (d) => yH + dir * d, xa = x0 + (lidSide === 'L' ? 1 : 0), xb = x1 - (lidSide === 'R' ? 1 : 0), sl = Math.min(D * 0.5, (xb - xa) * 0.45);
    const pts = lidSide === 'R' ? [[xa, Y(0)], [xb, Y(0)], [xb - sl, Y(D)], [xa + 2, Y(D)], [xa, Y(D - 2)]] : [[xa, Y(0)], [xb, Y(0)], [xb, Y(D - 2)], [xb - 2, Y(D)], [xa + sl, Y(D)]];
    pc.add(pts); pc.fold(xa, Y(0), xb, Y(0));
  };
  dust(xs[1], xs[2], top, -1, 'R'); dust(xs[3], xs[4], top, -1, 'L');
  dust(xs[1], xs[2], top + h, 1, 'L'); dust(xs[3], xs[4], top + h, 1, 'R');
  if (o.notch !== false) { const rn = Math.min(10, a / 6); pc.hole(circle((xs[0] + xs[1]) / 2, top, rn)); }
  return {
    pieces: [finish(pc)], outer: [o.L + 2 * t, o.W + 2 * t, o.H + 2 * t],
    steps: [
      tL('Piega tutte le linee rosse prima di montare.', 'Crease every red line before assembling.'),
      tL('Incolla la linguetta laterale all’interno dell’ultimo lato (colla stick o biadesivo sottile).', 'Glue the side tab inside the last side panel (glue stick or thin double-sided tape).'),
      tL('Fondo: piega dentro le due alette antipolvere, poi chiudi il fondo infilando la linguetta.', 'Bottom: fold in the two dust flaps, then close the bottom tucking in its flap.'),
      tL('Coperchio: stesse mosse in alto. L’incavo sul fronte aiuta ad aprirlo.', 'Lid: same moves at the top. The notch on the front helps to open it.'),
    ],
  };
}

// vassoio: lati lunghi semplici con alette d'angolo, lati corti doppi che le bloccano (niente colla)
function trayPiece(Li, Wi, Hi, t, name) {
  const e = gapOf(t), dc = dcOf(t), a = Li + 2 * t + 0.5, b = Wi + 0.5, h = Hi + t, hi = h - t - 0.5;
  const pc = Piece();
  pc.add(R(0, 0, a, b)).label(a / 2, b / 2, name);
  const Tw = Math.min(b * 0.45, Math.max(8, h)), c = Math.min(Tw, h) * 0.3;
  for (const sgn of [-1, 1]) { // lati lunghi (sopra/sotto) con alette agli estremi
    const y0 = sgn < 0 ? 0 : b, Y = (d) => y0 + sgn * d;
    pc.add(R(0, Y(0), a, Y(h))).fold(0, y0, a, y0);
    for (const [xe, dir] of [[0, -1], [a, 1]]) {
      const X = (d) => xe + dir * d, ya = Y(e), yb = Y(h - t - 0.5);
      pc.add([[X(0), ya], [X(Tw - c), ya], [X(Tw), ya + sgn * c], [X(Tw), yb], [X(0), yb]]);
      pc.fold(xe, ya, xe, yb);
    }
  }
  const wt = Math.max(8, Math.min(25, b * 0.18)), dt = Math.max(3, t + 2), st = t + 1, tabsAt = [b * 0.3, b * 0.7];
  for (const sgn of [-1, 1]) { // lati corti doppi
    const x0 = sgn < 0 ? 0 : a, X = (d) => x0 + sgn * d;
    pc.add(R(X(0), 0, X(h), b));
    if (dc) pc.add(R(X(h), e + t, X(h + dc), b - e - t));
    pc.add(R(X(h + dc), e + t, X(h + dc + hi), b - e - t));
    for (const cy of tabsAt) { pc.add(R(X(h + dc + hi), cy - wt / 2, X(h + dc + hi + dt), cy + wt / 2)); pc.hole(R(X(0), cy - wt / 2 - 0.5, X(-st), cy + wt / 2 + 0.5)); }
    pc.fold(x0, 0, x0, b, tabsAt.map(cy => [cy - wt / 2 - 0.5, cy + wt / 2 + 0.5]));
    pc.fold(X(h), e + t, X(h), b - e - t); if (dc) pc.fold(X(h + dc), e + t, X(h + dc), b - e - t);
  }
  return { piece: finish(pc), outer: [a + 2 * t, b + 2 * t, h + t] };
}
function tray(o) {
  const t = o.t, base = trayPiece(o.L, o.W, o.H, t, tL('Vassoio', 'Tray'));
  const lidH = Math.max(8, Math.min(o.lidH || 20, o.H + t));
  const lid = trayPiece(base.outer[0] + 1, base.outer[1] + 1, lidH, t, tL('Coperchio', 'Lid'));
  const parts = o.part === 'tray' ? [base.piece] : o.part === 'lid' ? [lid.piece] : [base.piece, lid.piece];
  return {
    pieces: parts, outer: [lid.outer[0], lid.outer[1], base.outer[2]],
    steps: [
      tL('Piega tutte le linee rosse prima di montare.', 'Crease every red line before assembling.'),
      tL('Alza i lati lunghi e piega le alette d’angolo verso l’interno.', 'Raise the long sides and fold the corner flaps inwards.'),
      tL('Alza i lati corti e ripiegali dentro sopra le alette: le linguette entrano nelle fessure del fondo. Niente colla.', 'Raise the short sides and fold them inwards over the flaps: the tabs go into the slots in the base. No glue.'),
      tL('Monta il coperchio allo stesso modo: entra sopra il vassoio con 0,5 mm di gioco per lato.', 'Build the lid the same way: it fits over the tray with 0.5 mm play per side.'),
    ],
  };
}

const TYPES = { mailer, rsc, tuck, tray };

// ---------------------------------------------------------------- assemblaggio, rotazione, tratteggio
function rotate90(P) {
  const f = ([x, y]) => [-y, x];
  return { cut: P.cut.map(r => r.map(f)), folds: P.folds.map(s => s.map(f)), labels: P.labels.map(l => { const [x, y] = f([l.x, l.y]); return Object.assign({}, l, { x, y, rot: (l.rot || 0) + 90 }); }) };
}
function layout(res, gap) {
  // pezzi affiancati (o uno sotto l'altro se vengono più compatti), origine in alto a sinistra
  let pieces = res.pieces.map(p => { const b = bboxOf(p.cut); return moveP(p, -b.x0, -b.y0); });
  if (pieces.length === 2) {
    const [b0, b1] = pieces.map(p => bboxOf(p.cut)), side = Math.max(b0.w + gap + b1.w, Math.max(b0.h, b1.h)), stack = Math.max(Math.max(b0.w, b1.w), b0.h + gap + b1.h);
    pieces[1] = side <= stack ? moveP(pieces[1], b0.w + gap, 0) : moveP(pieces[1], 0, b0.h + gap);
  }
  const all = { cut: [], folds: [], labels: [] };
  for (const p of pieces) { all.cut.push(...p.cut); all.folds.push(...p.folds); all.labels.push(...p.labels); }
  return all;
}
function generate(type, o) {
  const res = TYPES[type](o);
  let P = layout(res, 8);
  if (o.rotate) P = rotate90(P);
  const b = bboxOf(P.cut); P = moveP(P, -b.x0, -b.y0);
  const area = P.cut.reduce((s, r) => s + ringArea(r), 0);
  const cutLen = P.cut.reduce((s, r) => s + r.reduce((a, p, i) => a + Math.hypot(p[0] - r[(i + 1) % r.length][0], p[1] - r[(i + 1) % r.length][1]), 0), 0);
  const foldLen = P.folds.reduce((s, [p, q]) => s + Math.hypot(q[0] - p[0], q[1] - p[1]), 0);
  return Object.assign(P, { W: b.w, H: b.h, outer: res.outer, steps: res.steps, area: Math.abs(area), cutLen, foldLen, pieces: res.pieces.length });
}
// tratteggio di un segmento (per disegnare le pieghe con la penna)
function dashes(seg, on, off) {
  const [[x0, y0], [x1, y1]] = seg, L = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / L, uy = (y1 - y0) / L, o = [];
  for (let s = 0; s < L; s += on + off) { const e = Math.min(L, s + on); if (e - s > 0.3) o.push([[x0 + ux * s, y0 + uy * s], [x0 + ux * e, y0 + uy * e]]); }
  return o;
}
const closeRing = (r) => r.concat([r[0]]);

const api = { TYPES, generate, dashes, closeRing, bboxOf, R, RR, union, diff };
if (isNode) module.exports = api; else root.SCATOLE = api;
})(typeof window !== 'undefined' ? window : globalThis);
