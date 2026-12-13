/* Solido core v0.1 — da mesh (STL/3MF/OBJ) a solido CAD in STEP AP214.
   Riconosce le facce piane, cilindriche, coniche, sferiche e toroidali (raccordi) di un pezzo progettato al CAD e le
   ricostruisce come superfici vere con spigoli esatti (rette, archi, B-spline sulle intersezioni curve); quote e assi
   vengono arrotondati come al CAD. Quello che non riconosce resta a faccette piane, sempre in un solido chiuso.
   Idea di partenza: mesh2cad di Greg Franco (MIT) — qui riscritto da zero in JavaScript con un proprio B-rep e
   scrittore STEP, senza OpenCascade, così gira nel browser anche offline. */
(function (root) {
'use strict';

// ------------------------------------------------------------------ vettori
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]);
const unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const DEG = Math.PI / 180;
function perp(a) { const t = Math.abs(a[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]; const u = unit(cross(a, t)); return [u, cross(a, u)]; }
// autovalori/autovettori di una matrice simmetrica 3x3 (Jacobi), in ordine crescente
function eig3(M) {
  const a = [M[0].slice(), M[1].slice(), M[2].slice()], v = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (let it = 0; it < 50; it++) {
    let p = 0, q = 1, mx = Math.abs(a[0][1]);
    if (Math.abs(a[0][2]) > mx) { p = 0; q = 2; mx = Math.abs(a[0][2]); }
    if (Math.abs(a[1][2]) > mx) { p = 1; q = 2; mx = Math.abs(a[1][2]); }
    if (mx < 1e-15) break;
    const th = 0.5 * Math.atan2(2 * a[p][q], a[q][q] - a[p][p]), c = Math.cos(th), s = Math.sin(th);
    for (let k = 0; k < 3; k++) { const x = a[k][p], y = a[k][q]; a[k][p] = c * x - s * y; a[k][q] = s * x + c * y; }
    for (let k = 0; k < 3; k++) { const x = a[p][k], y = a[q][k]; a[p][k] = c * x - s * y; a[q][k] = s * x + c * y; }
    for (let k = 0; k < 3; k++) { const x = v[k][p], y = v[k][q]; v[k][p] = c * x - s * y; v[k][q] = s * x + c * y; }
  }
  const o = [0, 1, 2].map(i => ({ val: a[i][i], vec: [v[0][i], v[1][i], v[2][i]] })).sort((x, y) => x.val - y.val);
  return o;
}
function solve3(A, b) { // Cramer
  const d = A[0][0] * (A[1][1] * A[2][2] - A[1][2] * A[2][1]) - A[0][1] * (A[1][0] * A[2][2] - A[1][2] * A[2][0]) + A[0][2] * (A[1][0] * A[2][1] - A[1][1] * A[2][0]);
  if (Math.abs(d) < 1e-300) return null;
  const r = [];
  for (let c = 0; c < 3; c++) { const B = A.map((row, i) => row.map((x, j) => (j === c ? b[i] : x))); r.push((B[0][0] * (B[1][1] * B[2][2] - B[1][2] * B[2][1]) - B[0][1] * (B[1][0] * B[2][2] - B[1][2] * B[2][0]) + B[0][2] * (B[1][0] * B[2][1] - B[1][1] * B[2][0])) / d); }
  return r;
}
function solveN(A, b) { // Gauss con pivot, piccole dimensioni
  const n = b.length, M = A.map((r, i) => r.concat([b[i]]));
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-300) return null;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
  }
  return M.map((r, i) => r[n] / r[i]);
}

// ------------------------------------------------------------------ lettura file
function parseSTL(buf) {
  const dv = new DataView(buf), n = buf.byteLength >= 84 ? dv.getUint32(80, true) : 0;
  if (buf.byteLength >= 84 && 84 + n * 50 === buf.byteLength) {
    const P = new Float32Array(n * 9);
    for (let i = 0; i < n; i++) for (let k = 0; k < 9; k++) P[i * 9 + k] = dv.getFloat32(84 + i * 50 + 12 + k * 4, true);
    return P;
  }
  const txt = new TextDecoder().decode(new Uint8Array(buf)), out = [], re = /vertex\s+([-+0-9.eE]+)\s+([-+0-9.eE]+)\s+([-+0-9.eE]+)/g;
  let m; while ((m = re.exec(txt))) out.push(+m[1], +m[2], +m[3]);
  if (!out.length) throw new Error('STL non valido');
  return Float32Array.from(out);
}
function parseOBJ(text) {
  const v = [], out = [];
  for (const line of text.split(/\r?\n/)) {
    const p = line.trim().split(/\s+/);
    if (p[0] === 'v') v.push([+p[1], +p[2], +p[3]]);
    else if (p[0] === 'f') { const ix = p.slice(1).map(s => { const i = parseInt(s, 10); return i < 0 ? v.length + i : i - 1; }); for (let k = 1; k + 1 < ix.length; k++) for (const j of [ix[0], ix[k], ix[k + 1]]) out.push(...v[j]); }
  }
  return Float64Array.from(out);
}
function parse3MF(buf) {
  const files = root.fflate.unzipSync(new Uint8Array(buf)), dec = new TextDecoder(), objs = {}, items = [];
  const num = (s) => +s, mat = (s) => { if (!s) return null; const m = s.trim().split(/\s+/).map(Number); return m.length === 12 ? m : null; };
  const apply = (M, p) => (M ? [M[0] * p[0] + M[3] * p[1] + M[6] * p[2] + M[9], M[1] * p[0] + M[4] * p[1] + M[7] * p[2] + M[10], M[2] * p[0] + M[5] * p[1] + M[8] * p[2] + M[11]] : p);
  const compose = (A, B) => { if (!A) return B; if (!B) return A; const r = new Array(12); for (let c = 0; c < 4; c++) for (let row = 0; row < 3; row++) { let s = c === 3 ? A[9 + row] : 0; for (let k = 0; k < 3; k++) s += A[k * 3 + row] * (c === 3 ? B[9 + k] : B[c * 3 + k]); r[c * 3 + row] = s; } return r; };
  for (const [path, data] of Object.entries(files)) {
    if (!/\.model$/i.test(path)) continue;
    const x = dec.decode(data), key = '/' + path.replace(/^\//, '');
    const reObj = /<object\b([^>]*)>([\s\S]*?)<\/object>/g; let m;
    while ((m = reObj.exec(x))) {
      const id = (/\bid="([^"]+)"/.exec(m[1]) || [])[1], body = m[2], o = { verts: [], tris: [], comps: [] };
      const vs = /<vertex\s+x="([^"]+)"\s+y="([^"]+)"\s+z="([^"]+)"/g; let q;
      while ((q = vs.exec(body))) o.verts.push([num(q[1]), num(q[2]), num(q[3])]);
      const ts = /<triangle\s+v1="(\d+)"\s+v2="(\d+)"\s+v3="(\d+)"/g;
      while ((q = ts.exec(body))) o.tris.push([+q[1], +q[2], +q[3]]);
      const cs = /<component\b([^>]*)\/>/g;
      while ((q = cs.exec(body))) { const oid = (/objectid="([^"]+)"/.exec(q[1]) || [])[1], p = (/p:path="([^"]+)"/.exec(q[1]) || [])[1]; o.comps.push({ ref: (p ? p : key) + '#' + oid, M: mat((/transform="([^"]+)"/.exec(q[1]) || [])[1]) }); }
      objs[key + '#' + id] = o;
    }
    if (/3dmodel\.model$/i.test(path)) { const ri = /<item\b([^>]*)\/>/g; let q; while ((q = ri.exec(x))) items.push({ ref: key + '#' + (/objectid="([^"]+)"/.exec(q[1]) || [])[1], M: mat((/transform="([^"]+)"/.exec(q[1]) || [])[1]) }); }
  }
  const out = [];
  const emit = (ref, M, depth) => {
    const o = objs[ref]; if (!o || depth > 8) return;
    for (const t of o.tris) for (const i of t) out.push(...apply(M, o.verts[i]));
    for (const c of o.comps) emit(c.ref, compose(M, c.M), depth + 1);
  };
  (items.length ? items : Object.keys(objs).map(ref => ({ ref, M: null }))).forEach(it => emit(it.ref, it.M, 0));
  if (!out.length) throw new Error('3MF senza mesh');
  return Float64Array.from(out);
}
function parseFile(name, buf) {
  if (/\.3mf$/i.test(name)) return parse3MF(buf);
  if (/\.obj$/i.test(name)) return parseOBJ(new TextDecoder().decode(new Uint8Array(buf)));
  return parseSTL(buf);
}

// ------------------------------------------------------------------ mesh: saldatura, adiacenze, orientamento
function buildMesh(P) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let i = 0; i < P.length; i += 3) { x0 = Math.min(x0, P[i]); x1 = Math.max(x1, P[i]); y0 = Math.min(y0, P[i + 1]); y1 = Math.max(y1, P[i + 1]); z0 = Math.min(z0, P[i + 2]); z1 = Math.max(z1, P[i + 2]); }
  const diag = Math.hypot(x1 - x0, y1 - y0, z1 - z0) || 1, eps = diag * 1e-7, map = new Map(), V = [], F = [];
  const idx = (x, y, z) => { const k = Math.round(x / eps) + ',' + Math.round(y / eps) + ',' + Math.round(z / eps); let i = map.get(k); if (i === undefined) { i = V.length / 3; V.push(x, y, z); map.set(k, i); } return i; };
  for (let i = 0; i < P.length; i += 9) {
    const a = idx(P[i], P[i + 1], P[i + 2]), b = idx(P[i + 3], P[i + 4], P[i + 5]), c = idx(P[i + 6], P[i + 7], P[i + 8]);
    if (a !== b && b !== c && a !== c) F.push(a, b, c);
  }
  const M = { V: Float64Array.from(V), F: Int32Array.from(F), diag, bbox: [x0, y0, z0, x1, y1, z1] };
  topology(M);
  return M;
}
function topology(M) {
  const { V, F } = M, nt = F.length / 3, nv = V.length / 3, he = new Map(), opp = new Int32Array(F.length).fill(-1);
  let nonManifold = 0, open = 0;
  for (let h = 0; h < F.length; h++) { const a = F[h], b = F[h - (h % 3) + ((h % 3) + 1) % 3], k = a * nv + b; if (he.has(k)) nonManifold++; else he.set(k, h); }
  for (let h = 0; h < F.length; h++) { const a = F[h], b = F[h - (h % 3) + ((h % 3) + 1) % 3], g = he.get(b * nv + a); if (g === undefined) open++; else opp[h] = g; }
  M.opp = opp; M.nonManifold = nonManifold; M.open = open;
  const N = new Float64Array(nt * 3), A = new Float64Array(nt);
  for (let t = 0; t < nt; t++) {
    const p = vtx(M, F[t * 3]), q = vtx(M, F[t * 3 + 1]), r = vtx(M, F[t * 3 + 2]), c = cross(sub(q, p), sub(r, p)), l = len(c);
    A[t] = l / 2; if (l > 0) { N[t * 3] = c[0] / l; N[t * 3 + 1] = c[1] / l; N[t * 3 + 2] = c[2] / l; }
  }
  M.N = N; M.A = A;
  // componenti connesse (corpi) e orientamento verso l'esterno
  const comp = new Int32Array(nt).fill(-1); let nc = 0;
  for (let s = 0; s < nt; s++) { if (comp[s] >= 0) continue; const st = [s]; comp[s] = nc; while (st.length) { const t = st.pop(); for (let k = 0; k < 3; k++) { const g = opp[t * 3 + k]; if (g >= 0) { const u = (g / 3) | 0; if (comp[u] < 0) { comp[u] = nc; st.push(u); } } } } nc++; }
  M.comp = comp; M.ncomp = nc;
  const vol = new Float64Array(nc);
  for (let t = 0; t < nt; t++) { const p = vtx(M, F[t * 3]), q = vtx(M, F[t * 3 + 1]), r = vtx(M, F[t * 3 + 2]); vol[comp[t]] += dot(p, cross(q, r)) / 6; }
  M.vol = vol;
  // incidenza vertice → triangoli
  const cnt = new Int32Array(nv + 1); for (let i = 0; i < F.length; i++) cnt[F[i] + 1]++;
  for (let i = 0; i < nv; i++) cnt[i + 1] += cnt[i];
  const vt = new Int32Array(F.length), fill = cnt.slice(0, nv); for (let h = 0; h < F.length; h++) vt[fill[F[h]]++] = (h / 3) | 0;
  M.vtStart = cnt; M.vt = vt;
}
function flipComponents(M) {
  let flipped = 0;
  for (let c = 0; c < M.ncomp; c++) if (M.vol[c] < 0) { flipped++; for (let t = 0; t < M.F.length / 3; t++) if (M.comp[t] === c) { const b = M.F[t * 3 + 1]; M.F[t * 3 + 1] = M.F[t * 3 + 2]; M.F[t * 3 + 2] = b; } }
  if (flipped) topology(M);
  return flipped;
}
const vtx = (M, i) => [M.V[i * 3], M.V[i * 3 + 1], M.V[i * 3 + 2]];
const nrm = (M, t) => [M.N[t * 3], M.N[t * 3 + 1], M.N[t * 3 + 2]];
const nextH = (h) => h - (h % 3) + ((h % 3) + 1) % 3;

// ------------------------------------------------------------------ patch piane (triangoli complanari connessi)
function planarPatches(M, o) {
  const nt = M.F.length / 3, pid = new Int32Array(nt).fill(-1), order = Array.from({ length: nt }, (_, i) => i).sort((a, b) => M.A[b] - M.A[a]);
  const patches = [], cosT = Math.cos(o.planeAng * DEG);
  for (const s of order) {
    if (pid[s] >= 0) continue;
    const n = nrm(M, s), d = dot(n, vtx(M, M.F[s * 3])), id = patches.length, tris = [s]; pid[s] = id;
    for (let i = 0; i < tris.length; i++) {
      const t = tris[i];
      for (let k = 0; k < 3; k++) {
        const g = M.opp[t * 3 + k]; if (g < 0) continue; const u = (g / 3) | 0; if (pid[u] >= 0) continue;
        const nu = nrm(M, u), small = M.A[u] < M.diag * M.diag * 1e-12;
        if (!small && dot(nu, n) < cosT) continue;
        let ok = true; for (let j = 0; j < 3; j++) if (Math.abs(dot(n, vtx(M, M.F[u * 3 + j])) - d) > o.tol) { ok = false; break; }
        if (ok) { pid[u] = id; tris.push(u); }
      }
    }
    patches.push({ id, tris });
  }
  for (const p of patches) {
    let a = 0, n = [0, 0, 0]; const vs = new Set();
    for (const t of p.tris) { a += M.A[t]; n = add(n, mul(nrm(M, t), M.A[t])); for (let j = 0; j < 3; j++) vs.add(M.F[t * 3 + j]); }
    p.area = a; p.n = unit(n); p.verts = [...vs]; p.c = mul(p.verts.reduce((s, v) => add(s, vtx(M, v)), [0, 0, 0]), 1 / p.verts.length);
    { // larghezza minima nel piano (direzione principale più corta)
      const [u, v] = perp(p.n); let xx = 0, xy = 0, yy = 0; const q = p.verts.map(i => { const w = sub(vtx(M, i), p.c); return [dot(w, u), dot(w, v)]; });
      for (const [x, y] of q) { xx += x * x; xy += x * y; yy += y * y; }
      const th = 0.5 * Math.atan2(2 * xy, xx - yy), d1 = [Math.cos(th), Math.sin(th)], d2 = [-d1[1], d1[0]];
      const ext = (d) => { let lo = Infinity, hi = -Infinity; for (const [x, y] of q) { const t = x * d[0] + y * d[1]; lo = Math.min(lo, t); hi = Math.max(hi, t); } return hi - lo; };
      p.w = Math.min(ext(d1), ext(d2));
    }
    p.nb = new Map(); // vicino -> lunghezza bordo
  }
  for (let h = 0; h < M.F.length; h++) {
    const g = M.opp[h]; if (g < 0) continue; const a = pid[(h / 3) | 0], b = pid[(g / 3) | 0]; if (a === b) continue;
    const l = len(sub(vtx(M, M.F[h]), vtx(M, M.F[nextH(h)])));
    patches[a].nb.set(b, (patches[a].nb.get(b) || 0) + l / 2);
  }
  M.pid = pid;
  return patches;
}


// ------------------------------------------------------------------ superfici
// S.kind: 'plane' {n,d} · 'rev' {a,p,r0,k} (cilindro se k = 0, altrimenti cono) · 'sphere' {c,r} · 'torus' {a,c,R,r}
function revEval(S, x) { const w = sub(x, S.p), h = dot(w, S.a), rv = sub(w, mul(S.a, h)), rho = len(rv); return { h, rho, rv, f: rho - (S.r0 + S.k * h) }; }
function torusEval(S, x) { const w = sub(x, S.c), h = dot(w, S.a), q = sub(w, mul(S.a, h)), rho = len(q), e = rho > 1e-12 ? mul(q, 1 / rho) : perp(S.a)[0], t = add(S.c, mul(e, S.R)), d = sub(x, t), l = len(d); return { f: l - S.r, g: l > 1e-12 ? mul(d, 1 / l) : e, rho, h }; }
function sF(S, x) {
  switch (S.kind) {
    case 'plane': return dot(S.n, x) - S.d;
    case 'rev': return revEval(S, x).f;
    case 'sphere': return len(sub(x, S.c)) - S.r;
    default: return torusEval(S, x).f;
  }
}
function sG(S, x) { // gradiente (per il calcolo dei vertici)
  switch (S.kind) {
    case 'plane': return S.n;
    case 'rev': { const e = revEval(S, x), rr = len(e.rv) || 1e-12; return sub(mul(e.rv, 1 / rr), mul(S.a, S.k)); }
    case 'sphere': return unit(sub(x, S.c));
    default: return torusEval(S, x).g;
  }
}
const sN = (S, x) => unit(sG(S, x));
const axisOf = (S) => (S.kind === 'rev' ? { a: S.a, p: S.p } : S.kind === 'torus' ? { a: S.a, p: S.c } : null);
const isCyl = (S) => S.kind === 'rev' && S.k === 0;
function maxRes(M, S, verts) { let m = 0; for (const v of verts) m = Math.max(m, Math.abs(sF(S, vtx(M, v)))); return m; }
const sample = (verts, n) => (verts.length > n ? verts.filter((_, i) => i % Math.ceil(verts.length / n) === 0) : verts);

// ------------------------------------------------------------------ adattamento: cilindro e cono
function fitRev(M, verts, normals, init, fixedAxis) {
  let a = init ? init.a : null;
  if (fixedAxis) a = fixedAxis;
  if (!a) {
    let m = [0, 0, 0], W = 0; for (const [n, w] of normals) { m = add(m, mul(n, w)); W += w; } m = mul(m, 1 / W);
    const C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (const [n, w] of normals) { const d = sub(n, m); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) C[i][j] += w * d[i] * d[j]; }
    const E = eig3(C); a = E[0].vec;
    if (E[1].val < 1e-10 * W) return null;
  }
  const P = sample(verts, 700).map(v => vtx(M, v));
  const residuals = (S, list) => { let mx = 0, s2 = 0; for (const x of list) { const f = Math.abs(revEval(S, x).f); if (f > mx) mx = f; s2 += f * f; } return { mx, rms: Math.sqrt(s2 / list.length) }; };
  const linFit = (a, p) => { let Sxx = 0, Sx = 0, Sy = 0, Sxy = 0, n = 0; for (const x of P) { const w = sub(x, p), h = dot(w, a), rho = len(sub(w, mul(a, h))); Sxx += h * h; Sx += h; Sy += rho; Sxy += h * rho; n++; } const den = n * Sxx - Sx * Sx, k = Math.abs(den) > 1e-12 ? (n * Sxy - Sx * Sy) / den : 0; return { r0: (Sy - k * Sx) / n, k }; };
  const initNormals = (a) => { // centro dall'incrocio delle rette normali delle faccette
    const [u, v] = perp(a); let A = [[0, 0], [0, 0]], b = [0, 0], cnt = 0;
    for (const [n, w, c] of normals) {
      if (!c) continue; const d = [dot(n, u), dot(n, v)], l = Math.hypot(d[0], d[1]); if (l < 0.1) continue;
      const t = [d[0] / l, d[1] / l], m = [-t[1], t[0]], q = [dot(c, u), dot(c, v)], mq = m[0] * q[0] + m[1] * q[1];
      for (let i = 0; i < 2; i++) { b[i] += w * m[i] * mq; for (let j = 0; j < 2; j++) A[i][j] += w * m[i] * m[j]; } cnt++;
    }
    const det = A[0][0] * A[1][1] - A[0][1] * A[1][0]; if (cnt < 2 || Math.abs(det) < 1e-12 * (A[0][0] + A[1][1]) ** 2) return null;
    const p = add(mul(u, (b[0] * A[1][1] - b[1] * A[0][1]) / det), mul(v, (A[0][0] * b[1] - A[1][0] * b[0]) / det));
    return Object.assign({ a, p }, linFit(a, p));
  };
  const initKasa = (a) => {
    const [u, v] = perp(a); let A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], b = [0, 0, 0];
    for (const x of P) { const r = [dot(x, u), dot(x, v), 1], z = -(r[0] * r[0] + r[1] * r[1]); for (let i = 0; i < 3; i++) { for (let j = 0; j < 3; j++) A[i][j] += r[i] * r[j]; b[i] += r[i] * z; } }
    const s = solve3(A, b); if (!s) return null; const p = add(mul(u, -s[0] / 2), mul(v, -s[1] / 2));
    return Object.assign({ a, p }, linFit(a, p));
  };
  let S = init ? { a: fixedAxis || init.a, p: init.p, r0: init.r0, k: init.k } : (initNormals(a) || initKasa(a));
  if (!S) return null;
  for (let iter = 0; iter < 12; iter++) { // Gauss-Newton: asse (2 angoli), centro (2), r0, k
    const [u, v] = perp(S.a), np = fixedAxis ? 4 : 6;
    const build = (d) => { let a = S.a; if (!fixedAxis) a = unit(add(a, add(mul(u, d[4]), mul(v, d[5])))); return { a, p: add(S.p, add(mul(u, d[0]), mul(v, d[1]))), r0: S.r0 + d[2], k: S.k + d[3] }; };
    const f0 = P.map(x => revEval(S, x).f), JtJ = Array.from({ length: np }, () => new Array(np).fill(0)), Jtf = new Array(np).fill(0), J = [];
    for (let j = 0; j < np; j++) { const d = new Array(6).fill(0), e = 1e-6 * (j < 3 ? Math.max(1, Math.abs(S.r0)) : 1); d[j] = e; const S2 = build(d); J.push(P.map((x, i) => (revEval(S2, x).f - f0[i]) / e)); }
    for (let i = 0; i < P.length; i++) for (let r = 0; r < np; r++) { Jtf[r] += J[r][i] * f0[i]; for (let c = 0; c < np; c++) JtJ[r][c] += J[r][i] * J[c][i]; }
    for (let r = 0; r < np; r++) JtJ[r][r] *= 1 + 1e-9;
    const dx = solveN(JtJ, Jtf.map(x => -x)); if (!dx) break;
    const d = dx.concat(new Array(6 - np).fill(0)), S2 = build(d);
    if (!(residuals(S2, P).rms <= residuals(S, P).rms + 1e-15)) break;
    S = S2; if (Math.hypot(...d) < 1e-12) break;
  }
  const cen = mul(P.reduce((s, x) => add(s, x), [0, 0, 0]), 1 / P.length), hc = dot(sub(cen, S.p), S.a);
  S = { kind: 'rev', a: S.a, p: add(S.p, mul(S.a, hc)), r0: S.r0 + S.k * hc, k: S.k };
  S.maxRes = maxRes(M, S, verts);
  return S;
}
function fitCyl(M, verts, S, fixedA) { // cilindro puro (k = 0); con fixedA l'asse non si muove
  let T = { kind: 'rev', a: fixedA || S.a, p: S.p, r0: S.r0, k: 0 };
  const P = sample(verts, 900).map(v => vtx(M, v)), np = fixedA ? 3 : 5;
  for (let it = 0; it < 15; it++) {
    const [u, v] = perp(T.a), build = (d) => ({ kind: 'rev', a: fixedA ? T.a : unit(add(T.a, add(mul(u, d[3]), mul(v, d[4])))), p: add(T.p, add(mul(u, d[0]), mul(v, d[1]))), r0: T.r0 + d[2], k: 0 });
    const f0 = P.map(x => revEval(T, x).f), J = [];
    for (let j = 0; j < np; j++) { const d = [0, 0, 0, 0, 0], e = 1e-6 * (j < 3 ? Math.max(1, T.r0) : 1); d[j] = e; const S2 = build(d); J.push(P.map((x, i) => (revEval(S2, x).f - f0[i]) / e)); }
    const A = Array.from({ length: np }, (_, r) => Array.from({ length: np }, (_, c) => J[r].reduce((s, x, i) => s + x * J[c][i], 0))), b = J.map(r => -r.reduce((s, x, i) => s + x * f0[i], 0));
    const d = solveN(A, b); if (!d) break; T = build(d.concat([0, 0])); if (Math.hypot(...d) < 1e-13) break;
  }
  T.maxRes = maxRes(M, T, verts);
  return T;
}
function fitRevAxisLine(M, verts, a, p, kFix) { // asse fisso (direzione e retta): r0 (e k se non fissata)
  let Sxx = 0, Sx = 0, Sy = 0, Sxy = 0, n = 0;
  for (const v of verts) { const x = vtx(M, v), w = sub(x, p), h = dot(w, a), rho = len(sub(w, mul(a, h))); Sxx += h * h; Sx += h; Sy += rho; Sxy += h * rho; n++; }
  let k = kFix; if (k === null || k === undefined) { const den = n * Sxx - Sx * Sx; k = Math.abs(den) > 1e-12 ? (n * Sxy - Sx * Sy) / den : 0; }
  const T = { kind: 'rev', a, p, r0: (Sy - k * Sx) / n, k }; T.maxRes = maxRes(M, T, verts);
  return T;
}

// ------------------------------------------------------------------ adattamento: sfera e toro
function fitSphere(M, verts, init) {
  const P = sample(verts, 700).map(v => vtx(M, v));
  let c, r;
  if (init) { c = init.c; r = init.r; } else {
    const A = Array.from({ length: 4 }, () => [0, 0, 0, 0]), b = [0, 0, 0, 0];
    for (const x of P) { const row = [x[0], x[1], x[2], 1], z = -dot(x, x); for (let i = 0; i < 4; i++) { b[i] += row[i] * z; for (let j = 0; j < 4; j++) A[i][j] += row[i] * row[j]; } }
    const s = solveN(A, b); if (!s) return null; c = [-s[0] / 2, -s[1] / 2, -s[2] / 2]; const r2 = dot(c, c) - s[3]; if (!(r2 > 0)) return null; r = Math.sqrt(r2);
  }
  for (let it = 0; it < 10; it++) {
    const A = Array.from({ length: 4 }, () => [0, 0, 0, 0]), b = [0, 0, 0, 0];
    for (const x of P) { const w = sub(x, c), l = len(w) || 1e-12, f = l - r, J = [-w[0] / l, -w[1] / l, -w[2] / l, -1]; for (let i = 0; i < 4; i++) { b[i] -= J[i] * f; for (let j = 0; j < 4; j++) A[i][j] += J[i] * J[j]; } }
    const d = solveN(A, b); if (!d) break; c = add(c, d.slice(0, 3)); r += d[3]; if (Math.hypot(...d) < 1e-13) break;
  }
  const S = { kind: 'sphere', c, r }; S.maxRes = maxRes(M, S, verts); return S;
}
function fitTorus(M, verts, normals, a, init, lineFixed) {
  const [u, v] = perp(a), P = sample(verts, 700).map(i => vtx(M, i));
  let c, R, r;
  if (init) { c = init.c; R = init.R; r = init.r; } else {
    let A = [[0, 0], [0, 0]], b = [0, 0], cnt = 0;
    for (const [n, w, cc] of normals) { const d = [dot(n, u), dot(n, v)], l = Math.hypot(d[0], d[1]); if (l < 0.1 || !cc) continue; const t = [d[0] / l, d[1] / l], m = [-t[1], t[0]], q = [dot(cc, u), dot(cc, v)], mq = m[0] * q[0] + m[1] * q[1]; for (let i = 0; i < 2; i++) { b[i] += w * m[i] * mq; for (let j = 0; j < 2; j++) A[i][j] += w * m[i] * m[j]; } cnt++; }
    const det = A[0][0] * A[1][1] - A[0][1] * A[1][0]; if (cnt < 2 || Math.abs(det) < 1e-12 * (A[0][0] + A[1][1]) ** 2) return null;
    const p = add(mul(u, (b[0] * A[1][1] - b[1] * A[0][1]) / det), mul(v, (A[0][0] * b[1] - A[1][0] * b[0]) / det));
    // profilo nel semipiano meridiano (rho, h): un cerchio
    const K = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], kb = [0, 0, 0];
    for (const x of P) { const w = sub(x, p), h = dot(w, a), rho = len(sub(w, mul(a, h))), row = [rho, h, 1], z = -(rho * rho + h * h); for (let i = 0; i < 3; i++) { kb[i] += row[i] * z; for (let j = 0; j < 3; j++) K[i][j] += row[i] * row[j]; } }
    const s = solve3(K, kb); if (!s) return null;
    const rc = -s[0] / 2, hc = -s[1] / 2, r2 = rc * rc + hc * hc - s[2]; if (!(r2 > 0)) return null;
    c = add(p, mul(a, hc)); R = rc; r = Math.sqrt(r2);
  }
  const f = (cc, RR, rr, x) => { const w = sub(x, cc), h = dot(w, a), rho = len(sub(w, mul(a, h))); return Math.hypot(rho - RR, h) - rr; };
  const np = lineFixed ? 3 : 5;
  for (let it = 0; it < 15; it++) {
    const build = (d) => ({ c: add(c, add(mul(a, d[0]), lineFixed ? [0, 0, 0] : add(mul(u, d[3]), mul(v, d[4])))), R: R + d[1], r: r + d[2] });
    const f0 = P.map(x => f(c, R, r, x)), J = [];
    for (let j = 0; j < np; j++) { const d = [0, 0, 0, 0, 0], e = 1e-6 * Math.max(1, R); d[j] = e; const B = build(d); J.push(P.map((x, i) => (f(B.c, B.R, B.r, x) - f0[i]) / e)); }
    const A = Array.from({ length: np }, (_, i) => Array.from({ length: np }, (_, j) => J[i].reduce((s, x, k) => s + x * J[j][k], 0) * (i === j ? 1 + 1e-9 : 1))), b = J.map(row => -row.reduce((s, x, k) => s + x * f0[k], 0));
    const d = solveN(A, b); if (!d) break; const B = build(d.concat([0, 0])); c = B.c; R = B.R; r = B.r; if (Math.hypot(...d) < 1e-13) break;
  }
  if (!(r > 0)) return null;
  const S = { kind: 'torus', a, c, R, r }; S.maxRes = maxRes(M, S, verts); return S;
}

// ------------------------------------------------------------------ segmentazione: superfici curve dalle patch piane
function segment(M, patches, o) {
  const cosSoft = Math.cos(o.softAng * DEG), cosFlat = Math.cos(0.15 * DEG);
  const soft = (p) => [...patches[p].nb.keys()].filter(q => { const c = dot(patches[p].n, patches[q].n); return c >= cosSoft && c < cosFlat; });
  const region = new Int32Array(patches.length).fill(-1), surfs = [];
  const okFit = (S, list, ref) => {
    if (!S || !(S.maxRes <= o.tolC)) return false;
    if (S.kind === 'rev') { const r = Math.abs(S.r0); if (r > M.diag * 3 || r < o.tol * 3 || Math.abs(S.k) > Math.tan(85 * DEG)) return false; }
    if (S.kind === 'sphere' && (S.r > M.diag * 3 || S.r < o.tol * 5)) return false;
    if (S.kind === 'torus' && (S.r > M.diag * 3 || S.r < o.tol * 5 || S.R < 0 || S.R > M.diag * 3)) return false;
    const spans = [];
    for (const q of list) { // la normale della faccetta deve somigliare a quella della superficie
      const P = patches[q], nc = sN(S, P.c), c = Math.abs(dot(nc, P.n));
      let span = 0; for (const v of P.verts) span = Math.max(span, Math.acos(Math.max(-1, Math.min(1, Math.abs(dot(sN(S, vtx(M, v)), nc))))));
      if (c < Math.cos(span + 3 * DEG) || span > 40 * DEG) return false;
      spans.push(span);
    }
    // le faccette di una stessa superficie hanno ampiezze simili (un piano grande fra due faccette piccole non è un cilindro)
    if (typeof ref === 'number' || (ref && ref.length)) {
      const med = typeof ref === 'number' ? ref : ref.slice().sort((x, y) => x - y)[ref.length >> 1]; for (const sp of spans) if (sp > med * 4 + 1 * DEG || sp * 4 + 1 * DEG < med) return false;
      if (okFit.sagMed !== undefined) for (const q of list) if (Math.abs(sF(S, patches[q].c)) > okFit.sagMed * 8 + o.tolC * 5) return false;
    }
    else if (spans.length > 1) {
      const mn = Math.min(...spans), mx = Math.max(...spans); if (mx > mn * 4 + 1 * DEG) return false;
      // le faccette di un'esportazione hanno tutte una freccia (distanza del centro dalla superficie) simile:
      // un muro piano fra due raccordi ne ha una enorme
      const sg = list.map(q => Math.abs(sF(S, patches[q].c))), smn = Math.min(...sg), smx = Math.max(...sg); if (smx > smn * 8 + o.tolC * 5) return false;
      // e aree confrontabili: una faccia grande in mezzo a faccette piccole è un piano vero
      const ar = list.map(q => patches[q].area).sort((x, y) => x - y); if (ar[ar.length - 1] > ar[ar.length >> 1] * 12) return false;
    }
    okFit.spans = spans;
    return true;
  };
  const gather = (list) => { const vs = new Set(), ns = []; for (const q of list) { for (const v of patches[q].verts) vs.add(v); ns.push([patches[q].n, patches[q].area, patches[q].c]); } return { vs: [...vs], ns }; };
  const refit = (S, g) => (S.kind === 'rev' ? fitRev(M, g.vs, g.ns, S) : S.kind === 'sphere' ? fitSphere(M, g.vs, S) : fitTorus(M, g.vs, g.ns, S.a, S));
  // assi candidati per i tori: assi principali e normali dei piani più grandi
  const big = patches.map((p, i) => i).sort((a, b) => patches[b].area - patches[a].area).slice(0, 8).map(i => patches[i].n);
  const cands = []; for (const d of [...AXES, ...big]) if (!cands.some(c => Math.abs(dot(c, d)) > Math.cos(0.5 * DEG))) cands.push(unit(d));
  const RANK = { rev: 0, sphere: 1, torus: 2 }, quick = (S) => S && S.maxRes <= o.tolC * 4;
  // un asse è plausibile se le normali delle faccette, viste lungo l'asse, passano quasi per uno stesso punto
  const axisOK = (a, ns) => {
    const [u, v] = perp(a); let A00 = 0, A01 = 0, A11 = 0, b0 = 0, b1 = 0; const L = [];
    for (const [n, , c] of ns) { const nx = dot(n, u), ny = dot(n, v), l = Math.sqrt(nx * nx + ny * ny); if (l < 0.05) continue; const mx = -ny / l, my = nx / l, px = dot(c, u), py = dot(c, v), d = mx * px + my * py; A00 += mx * mx; A01 += mx * my; A11 += my * my; b0 += mx * d; b1 += my * d; L.push([mx, my, d, px, py]); }
    if (L.length < 2) return true;
    const det = A00 * A11 - A01 * A01; if (Math.abs(det) < 1e-9) return true;
    const qx = (b0 * A11 - b1 * A01) / det, qy = (A00 * b1 - A01 * b0) / det; let mx = 0, md = 0;
    for (const [ax, ay, d, px, py] of L) { mx = Math.max(mx, Math.abs(ax * qx + ay * qy - d)); md += Math.hypot(qx - px, qy - py); }
    md /= L.length; return md < M.diag * 2 && mx <= md * 0.35 + o.tolC * 10;
  };
  // tutte le superfici che spiegano tre faccette vicine
  const candidates = (g, list) => {
    const out = [], okAx = cands.filter(a => axisOK(a, g.ns));
    // asse dalle normali, oppure uno degli assi tipici del pezzo (più robusto su poche faccette quasi parallele)
    let Fr = fitRev(M, g.vs, g.ns);
    let Fa = null; for (const a of okAx) { const F = fitRev(M, g.vs, g.ns, null, a); if (F && (!Fa || F.maxRes < Fa.maxRes)) Fa = F; if (quick(F)) break; }
    if (!quick(Fr) && Fa && (!Fr || Fa.maxRes < Fr.maxRes)) { Fr = Fa; Fa = null; }
    if (okFit(Fr, list)) out.push({ S: Fr, sp: okFit.spans.slice(), key: 'rev' });
    // anche l'asse tipico del pezzo: tre faccette lunghe e strette stanno su un cono qualsiasi, ma solo il cilindro vero cresce
    if (Fa && quick(Fa) && (!Fr || Math.abs(dot(Fa.a, Fr.a)) < Math.cos(1 * DEG)) && okFit(Fa, list)) out.push({ S: Fa, sp: okFit.spans.slice(), key: 'revAx' });
    const Fs = fitSphere(M, g.vs); if (okFit(Fs, list)) out.push({ S: Fs, sp: okFit.spans.slice(), key: 'sphere' });
    let bt = null; for (const a of okAx) { const Ft = fitTorus(M, g.vs, g.ns, a); if (quick(Ft) && (!bt || Ft.maxRes < bt.maxRes) && okFit(Ft, list)) bt = Ft; }
    if (bt) { okFit(bt, list); out.push({ S: bt, sp: okFit.spans.slice(), key: 'torus' }); }
    return out;
  };
  const growFrom = (G, S, spansG) => {
    const inG = new Set(G), queue = [...G.flatMap(q => soft(q))]; spansG = spansG.slice(); let nextFit = G.length + 1, medG = 0, medN = 0;
    okFit.sagMed = G.map(q => Math.abs(sF(S, patches[q].c))).sort((x, y) => x - y)[1];
    for (let qi = 0; qi < queue.length; qi++) {
      const q = queue[qi]; if (inG.has(q) || region[q] >= 0) continue;
      let ok = true; for (const v of patches[q].verts) if (Math.abs(sF(S, vtx(M, v))) > o.tolC * 1.5) { ok = false; break; }
      if (!ok) continue;
      // si riadatta la superficie solo quando la regione cresce di un terzo (molto più veloce)
      let F = S; if (inG.size + 1 >= nextFit) { F = refit(S, gather([...inG, q])); nextFit = Math.ceil((inG.size + 1) * 1.33) + 1; }
      if (spansG.length >= medN) { medG = spansG.slice().sort((x, y) => x - y)[spansG.length >> 1]; medN = Math.ceil(spansG.length * 1.33) + 1; }
      if (!okFit(F, [q], medG)) continue;
      inG.add(q); S = F; spansG.push(...okFit.spans); queue.push(...soft(q));
    }
    const list = [...inG], g = gather(list); S = refit(S, g); okFit.sagMed = undefined;
    if (!okFit(S, list, spansG)) return null;
    if (S.kind === 'rev' && Math.abs(S.k) < 2e-4) { const S3 = fitCyl(M, g.vs, S); if (S3.maxRes <= o.tolC) S = S3; }
    // errore medio fra normale delle faccette e normale della superficie: su una fascia fra due cerchi
    // cono, sfera e toro passano tutti per i vertici, ma solo la superficie giusta ha le normali giuste
    let area = 0, err = 0; for (const q of list) { const P = patches[q]; area += P.area; err += P.area * Math.acos(Math.min(1, Math.abs(dot(sN(S, P.c), P.n)))); }
    return { list, S, area, err: err / area };
  };
  const seeds = patches.map((p, i) => i).sort((a, b) => patches[a].area - patches[b].area);
  for (const s of seeds) {
    if (region[s] >= 0) continue;
    const s1 = soft(s).filter(q => region[q] < 0); if (!s1.length) continue;
    // più terne di faccette: una terna sulla stessa fascia di un toro sembra anche una sfera o un cono
    let tries = 0; const found = [];
    outer: for (const n1 of s1) {
      const cand = [...new Set([...s1, ...soft(n1)])].filter(q => q !== s && q !== n1 && region[q] < 0);
      for (const n2 of cand) {
        if (++tries > 6) break outer; const list = [s, n1, n2];
        for (const c of candidates(gather(list), list)) { if (!found.some(f => f.key === c.key)) found.push(Object.assign(c, { list })); }
        if (found.length >= 4) break outer;
      }
    }
    if (!found.length) continue;
    // si tiene la superficie che spiega l'area più grande; a parità la più semplice
    let best = null;
    const better = (r, b) => { if (r.area > b.area * 1.1) return true; if (r.area < b.area / 1.1) return false; if (r.err < b.err * 0.7 - 1e-4) return true; if (b.err < r.err * 0.7 - 1e-4) return false; return RANK[r.S.kind] < RANK[b.S.kind]; };
    for (const c of found) { const r = growFrom(c.list, c.S, c.sp); if (r && (!best || better(r, best))) best = r; }
    if (!best) { continue; }
    
    const id = surfs.length; surfs.push({ patches: best.list, S: best.S }); for (const q of best.list) region[q] = id;
  }
  // superfici assurde (raggi più grandi del pezzo su poche faccette): si sciolgono
  const areaOf = (sf) => sf.patches.reduce((s, x) => s + patches[x].area, 0);
  const scaleOf = (S, c) => (S.kind === 'sphere' ? S.r : S.kind === 'torus' ? Math.max(S.R, S.r) : Math.abs(S.r0 + S.k * dot(sub(c, S.p), S.a)));
  surfs.forEach((sf, id) => { if (sf.patches.length <= 6 && scaleOf(sf.S, patches[sf.patches[0]].c) > M.diag * 0.5) { for (const q of sf.patches) region[q] = -1; surfs[id] = null; } });
  // una regione piccola che sta tutta su una superficie vicina più grande (fascia fra due cerchi: sfera = cilindro) le si unisce
  // una faccetta sta su una superficie se i vertici ci stanno e la normale torna, oppure (faccette lunghe e strette
  // vicino alle intersezioni) se il suo centro non è più lontano di quelli delle faccette già sulla superficie
  const sagMax = (sf) => (sf.sag !== undefined ? sf.sag : (sf.sag = Math.max(...sf.patches.map(q => Math.abs(sF(sf.S, patches[q].c))))));
  const onSurf = (sf, S, q) => { const P = patches[q]; for (const v of P.verts) if (Math.abs(sF(S, vtx(M, v))) > o.tolC) return false; return Math.abs(dot(sN(S, P.c), P.n)) >= Math.cos(30 * DEG) || Math.abs(sF(S, P.c)) <= sagMax(sf) * 1.5 + o.tolC; };
  for (const id of surfs.map((sf, i) => i).filter(i => surfs[i]).sort((a, b) => areaOf(surfs[a]) - areaOf(surfs[b]))) {
    const sf = surfs[id]; if (!sf) continue; const A = areaOf(sf), nbs = new Set();
    for (const q of sf.patches) for (const nb of patches[q].nb.keys()) if (region[nb] >= 0 && region[nb] !== id) nbs.add(region[nb]);
    let home, homeS;
    for (const j of [...nbs].filter(j => surfs[j] && areaOf(surfs[j]) > A).sort((a, b) => areaOf(surfs[b]) - areaOf(surfs[a]))) {
      const H = surfs[j]; if (sf.patches.every(q => onSurf(H, H.S, q))) { home = j; homeS = H.S; break; }
      // la superficie grande adattata anche ai vertici nuovi (all'inizio può essere un po' storta)
      const F = refit(H.S, gather([...H.patches, ...sf.patches])); if (F && F.maxRes <= o.tolC && F.kind === H.S.kind && (F.kind !== 'rev' || Math.abs(F.k - H.S.k) < 1e-3) && H.patches.every(q => onSurf(H, F, q)) && sf.patches.every(q => onSurf(H, F, q))) { home = j; homeS = F; break; }
    }
    if (home === undefined) { continue; }
    for (const q of sf.patches) { region[q] = home; surfs[home].patches.push(q); } surfs[home].S = homeS; surfs[home].sag = undefined; surfs[id] = null;
  }
  // pulizia: faccette irregolari attorno alle intersezioni (es. foro trasversale) che stanno sulla superficie vicina
  for (let pass = 0; pass < 3; pass++) {
    let changed = false;
    surfs.forEach((sf, id) => {
      if (!sf) return;
      const border = new Set(); for (const q of sf.patches) for (const nb of patches[q].nb.keys()) if (region[nb] < 0) border.add(nb);
      for (const q of border) {
        const P = patches[q]; if (P.area > sf.patches.reduce((s, x) => s + patches[x].area, 0)) continue;
        if (!onSurf(sf, sf.S, q)) continue;
        sf.patches.push(q); region[q] = id; changed = true;
      }
    });
    // superfici uguali e confinanti: una sola faccia
    const same = (A, B) => {
      if (A.kind !== B.kind) return false;
      if (A.kind === 'sphere') return len(sub(A.c, B.c)) < o.tolC * 5 && Math.abs(A.r - B.r) < o.tolC * 5;
      const xa = axisOf(A), xb = axisOf(B); if (Math.abs(dot(xa.a, xb.a)) < Math.cos(0.2 * DEG)) return false;
      const d = sub(xb.p, xa.p); if (len(sub(d, mul(xa.a, dot(d, xa.a)))) > o.tolC * 5) return false;
      if (A.kind === 'torus') return Math.abs(A.R - B.R) < o.tolC * 5 && Math.abs(A.r - B.r) < o.tolC * 5 && Math.abs(dot(sub(B.c, A.c), A.a)) < o.tolC * 5;
      const ka = A.k, kb = dot(xa.a, xb.a) > 0 ? B.k : -B.k; if (Math.abs(ka - kb) > 1e-3) return false;
      const h = dot(sub(B.p, A.p), A.a); return Math.abs(A.r0 + A.k * h - B.r0) < o.tolC * 5;
    };
    for (let i = 0; i < surfs.length; i++) for (let j = i + 1; j < surfs.length; j++) {
      const A = surfs[i], B = surfs[j]; if (!A || !B || !same(A.S, B.S)) continue;
      if (!B.patches.some(q => [...patches[q].nb.keys()].some(nb => region[nb] === i))) continue;
      for (const q of B.patches) { region[q] = i; A.patches.push(q); } surfs[j] = null; changed = true;
    }
    if (!changed) break;
  }
  // faccette rimaste che stanno su una superficie già trovata altrove (es. il foro trasversale dall'altra parte del foro centrale)
  for (const sf of surfs.slice()) {
    if (!sf) continue; const on = new Set();
    for (let q = 0; q < patches.length; q++) if (region[q] < 0 && onSurf(sf, sf.S, q)) on.add(q);
    const seen = new Set();
    for (const q0 of on) {
      if (seen.has(q0)) continue; const comp = [q0]; seen.add(q0);
      for (let i = 0; i < comp.length; i++) for (const nb of patches[comp[i]].nb.keys()) if (on.has(nb) && !seen.has(nb)) { seen.add(nb); comp.push(nb); }
      if (comp.length < 2 || comp.some(q => region[q] >= 0)) continue;
      const id = surfs.length; surfs.push({ patches: comp, S: sf.S }); for (const q of comp) region[q] = id;
    }
  }
  // riadatta le superfici cresciute
  surfs.forEach((sf) => { if (!sf) return; const g = gather(sf.patches), F = refit(sf.S, g); if (F && F.maxRes <= o.tolC) { if (sf.S.kind === 'rev' && sf.S.k === 0) { const C = fitCyl(M, g.vs, F); if (C.maxRes <= o.tolC) sf.S = C; } else sf.S = F; } });
  const keep = [], remap = new Map(); surfs.forEach((sf, i) => { if (sf) { remap.set(i, keep.length); keep.push(sf); } });
  for (let i = 0; i < region.length; i++) if (region[i] >= 0) region[i] = remap.get(region[i]);
  patches.forEach((p, i) => { if (region[i] < 0 && soft(i).filter(q => region[q] < 0).length >= 2) p.curvy = true; });
  return { region, surfs: keep };
}

// ------------------------------------------------------------------ regioni, rifinitura (assi e quote come al CAD)
const kindOf = (S) => (S.kind === 'rev' ? (S.k === 0 ? 'cyl' : 'cone') : S.kind);
function makeRegions(M, patches, seg, demoted) {
  const regions = [], tReg = new Int32Array(M.F.length / 3).fill(-1);
  seg.surfs.forEach((r, i) => { if (demoted.has(i)) return; const id = regions.length; regions.push({ id, kind: kindOf(r.S), S: Object.assign({}, r.S), patches: r.patches, src: i }); });
  const pr = new Int32Array(patches.length).fill(-1);
  for (const R of regions) for (const q of R.patches) pr[q] = R.id;
  patches.forEach((p, q) => { if (pr[q] >= 0) return; const id = regions.length; regions.push({ id, kind: 'plane', n: p.n.slice(), patches: [q], facet: seg.region[q] >= 0 || !!p.curvy }); pr[q] = id; });
  for (const R of regions) { R.tris = []; for (const q of R.patches) for (const t of patches[q].tris) { tReg[t] = R.id; R.tris.push(t); } }
  for (const R of regions) { const vs = new Set(); for (const t of R.tris) for (let j = 0; j < 3; j++) vs.add(M.F[t * 3 + j]); R.verts = [...vs]; R.nb = new Set(); }
  for (let h = 0; h < M.F.length; h++) { const g = M.opp[h]; if (g < 0) continue; const a = tReg[(h / 3) | 0], b = tReg[(g / 3) | 0]; if (a !== b) regions[a].nb.add(b); }
  return { regions, tReg };
}
const AXES = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
function canon(a) { const i = Math.abs(a[0]) >= Math.abs(a[1]) && Math.abs(a[0]) >= Math.abs(a[2]) ? 0 : Math.abs(a[1]) >= Math.abs(a[2]) ? 1 : 2; return a[i] < 0 ? mul(a, -1) : a.slice(); }
function snapDir(n, cands, ang) { for (const c of cands) { const d = dot(n, c); if (Math.abs(d) > Math.cos(ang * DEG)) return d > 0 ? c.slice() : mul(c, -1); } return n; }
const snapNum = (x, g) => (g > 0 ? Math.round(x / g) * g : x);
function refine(M, R, o) {
  const { regions } = R;
  // piani: direzioni parallele uguali, quasi perpendicolari rese perpendicolari esatte, quote sulla griglia
  const dirs = AXES.slice(), sinT = Math.sin(o.snapAng * DEG), areaOf = (r) => r.tris.reduce((s, t) => s + M.A[t], 0);
  for (const P of regions.filter(r => r.kind === 'plane').sort((a, b) => areaOf(b) - areaOf(a))) {
    let n = snapDir(P.n, dirs, o.snapAng);
    if (n === P.n) {
      const ortho = dirs.filter(d => Math.abs(dot(n, d)) < sinT);
      if (ortho.length) { let best = null; for (let i = 0; i < ortho.length && !best; i++) for (let j = i + 1; j < ortho.length; j++) { const c = cross(ortho[i], ortho[j]); if (len(c) > 0.1) { best = unit(c); break; } } n = best ? (dot(best, n) > 0 ? best : mul(best, -1)) : unit(sub(n, mul(ortho[0], dot(n, ortho[0])))); }
      dirs.push(n.slice());
    }
    P.n = unit(n);
    const ds = P.verts.map(v => dot(P.n, vtx(M, v))); let d = ds.reduce((s, x) => s + x, 0) / ds.length;
    const dg = snapNum(d, o.grid); if (Math.abs(dg - d) <= o.tol) d = dg;
    P.d = d; P.S = { kind: 'plane', n: P.n, d };
  }
  const axisFromPlanes = (C, a, allowPerp) => { // asse vincolato ai piani vicini: perpendicolare (asse = normale) o parallelo
    let par = null; const perps = [];
    for (const j of C.nb) { const P = regions[j]; if (P.kind !== 'plane') continue; const c = Math.abs(dot(P.n, a)); if (c > Math.cos(1.5 * DEG)) { if (!par || P.tris.length > par.tris.length) par = P; } else if (allowPerp && c < Math.sin(1.5 * DEG)) perps.push(P); }
    if (par) return dot(par.n, a) > 0 ? par.n.slice() : mul(par.n, -1);
    if (perps.length) {
      let best = null; for (let i = 0; i < perps.length && !best; i++) for (let j = i + 1; j < perps.length; j++) { const c = cross(perps[i].n, perps[j].n); if (len(c) > 0.2) { best = unit(c); break; } }
      if (best) return dot(best, a) > 0 ? best : mul(best, -1);
      const n = perps[0].n; return unit(sub(a, mul(n, dot(a, n))));
    }
    return snapDir(a, AXES, o.snapAng);
  };
  for (const C of regions) {
    if (C.kind === 'plane') continue;
    const S = C.S;
    if (C.kind === 'cyl' || C.kind === 'cone') {
      const a = axisFromPlanes(C, S.a, C.kind === 'cyl');
      const F2 = C.kind === 'cyl' ? fitCyl(M, C.verts, S, a) : fitRev(M, C.verts, [], S, a);
      if (F2 && F2.maxRes <= Math.max(o.tolC, (S.maxRes || 0) * 1.5)) { C.S = F2; if (C.kind === 'cyl') C.S.k = 0; }
      if (C.kind === 'cone' && o.grid > 0) { // angolo del cono su valori tondi (0,01°)
        const ang = Math.atan(Math.abs(C.S.k)) / DEG, k2 = Math.sign(C.S.k) * Math.tan(Math.round(ang * 100) / 100 * DEG);
        const T = fitRevAxisLine(M, C.verts, C.S.a, C.S.p, k2); if (T.maxRes <= o.tolC) C.S = T;
      }
      if (o.grid > 0) { // raggio e posizione dell'asse sulla griglia, se restano nella tolleranza
        const T = C.S, [u, v] = perp(T.a), h = dot(T.p, T.a), p2 = add(add(mul(u, snapNum(dot(T.p, u), o.grid)), mul(v, snapNum(dot(T.p, v), o.grid))), mul(T.a, h));
        let T2 = C.kind === 'cyl' ? { kind: 'rev', a: T.a, p: p2, r0: snapNum(T.r0, o.grid), k: 0 } : fitRevAxisLine(M, C.verts, T.a, p2, T.k);
        T2.maxRes = maxRes(M, T2, C.verts); if (T2.maxRes <= o.tolC) C.S = T2;
      }
    } else if (C.kind === 'torus') {
      const a = axisFromPlanes(C, S.a, false);
      const F2 = fitTorus(M, C.verts, [], a, Object.assign({}, S, { c: S.c }));
      if (F2 && F2.maxRes <= Math.max(o.tolC, (S.maxRes || 0) * 1.5)) C.S = F2;
      if (o.grid > 0) { const T = Object.assign({}, C.S, { R: snapNum(C.S.R, o.grid), r: snapNum(C.S.r, o.grid) }); T.maxRes = maxRes(M, T, C.verts); if (T.maxRes <= o.tolC) C.S = T; }
    } else if (C.kind === 'sphere' && o.grid > 0) {
      const T = { kind: 'sphere', c: C.S.c.map(x => snapNum(x, o.grid)), r: snapNum(C.S.r, o.grid) }; T.maxRes = maxRes(M, T, C.verts); if (T.maxRes <= o.tolC) C.S = T;
    }
  }
  coaxial(M, regions, o);
}
// superfici di rivoluzione vicine con assi quasi coincidenti: stesso asse esatto
function coaxial(M, regions, o) {
  const withAxis = regions.filter(r => r.kind !== 'plane' && axisOf(r.S)).sort((x, y) => y.tris.length - x.tris.length);
  const done = new Set();
  for (const A of withAxis) for (const j of A.nb) {
    const B = regions[j]; if (B.kind === 'plane' || done.has(B.id) || B === A || (axisOf(B.S) && B.tris.length > A.tris.length)) continue;
    const ax = axisOf(A.S), tolOff = Math.max(o.tolC * 20, 0.02);
    if (B.kind === 'sphere') {
      const d = sub(B.S.c, ax.p), off = len(sub(d, mul(ax.a, dot(d, ax.a)))); if (off > tolOff) continue;
      const c = add(ax.p, mul(ax.a, dot(d, ax.a))), T = { kind: 'sphere', c, r: B.verts.reduce((s, v) => s + len(sub(vtx(M, v), c)), 0) / B.verts.length };
      T.maxRes = maxRes(M, T, B.verts); if (T.maxRes <= o.tolC) { B.S = T; done.add(B.id); } continue;
    }
    const bx = axisOf(B.S), c = dot(ax.a, bx.a); if (Math.abs(c) < Math.cos(0.5 * DEG)) continue;
    const d = sub(bx.p, ax.p), off = len(sub(d, mul(ax.a, dot(d, ax.a)))); if (off > tolOff) continue;
    const a = c > 0 ? ax.a.slice() : mul(ax.a, -1), p = add(ax.p, mul(ax.a, dot(d, ax.a)));
    let T;
    if (B.kind === 'torus') T = fitTorus(M, B.verts, [], a, Object.assign({}, B.S, { c: p }), true);
    else T = fitRevAxisLine(M, B.verts, a, p, B.kind === 'cyl' ? 0 : null);
    if (T && T.maxRes <= o.tolC) { B.S = T; done.add(B.id); }
  }
}

// ------------------------------------------------------------------ bordi delle regioni: anelli e catene
function regionLoops(M, R) {
  const { tReg } = R, loops = R.regions.map(() => []), used = new Uint8Array(M.F.length);
  const isB = (h) => { const g = M.opp[h]; return g < 0 || tReg[(g / 3) | 0] !== tReg[(h / 3) | 0]; };
  for (let h0 = 0; h0 < M.F.length; h0++) {
    if (used[h0] || !isB(h0)) continue;
    const r = tReg[(h0 / 3) | 0], loop = []; let h = h0, guard = 0;
    do { used[h] = 1; loop.push(h); let g = nextH(h); while (!isB(g) && guard++ < 1e7) g = nextH(M.opp[g]); h = g; } while (h !== h0 && !used[h] && guard++ < 1e7);
    loops[r].push(loop);
  }
  return loops;
}
function vertexRegions(M, R, v) { const s = new Set(); for (let i = M.vtStart[v]; i < M.vtStart[v + 1]; i++) s.add(R.tReg[M.vt[i]]); return s; }
const surfOfRegion = (Rg) => (Rg.kind === 'plane' ? Rg.S || { kind: 'plane', n: Rg.n, d: Rg.d } : Rg.S);

// relazione fra due regioni confinanti: 'line' | 'circle' (con asse) | 'poly' (catena di rette), oppure regione da declassare
function relation(A, B) {
  const SA = surfOfRegion(A), SB = surfOfRegion(B);
  if (A.kind === 'plane' && B.kind === 'plane') return Math.abs(dot(A.n, B.n)) > 1 - 1e-12 ? { type: 'poly' } : { type: 'line' };
  const P = A.kind === 'plane' ? A : B.kind === 'plane' ? B : null;
  if (P) {
    const Q = P === A ? B : A, S = Q.S;
    if (S.kind === 'sphere') return { type: 'circle', axis: { a: P.n, p: S.c } };
    const ax = axisOf(S), c = Math.abs(dot(P.n, ax.a));
    if (c > 1 - 1e-9) return { type: 'circle', axis: ax };
    if (isCyl(S) && c < 1e-9) return { type: 'line' };
    if (Q.kind === 'cone') { const apex = add(S.p, mul(S.a, -S.r0 / S.k)); if (Math.abs(dot(P.n, apex) - P.d) < 1e-3) return { type: 'line' }; }
    return { demote: Q };
  }
  const smaller = A.tris.length < B.tris.length ? A : B;
  if (SA.kind === 'sphere' && SB.kind === 'sphere') { const d = sub(SB.c, SA.c); return len(d) > 1e-9 ? { type: 'circle', axis: { a: unit(d), p: SA.c } } : { demote: smaller }; }
  if (SA.kind === 'sphere' || SB.kind === 'sphere') {
    const Sp = SA.kind === 'sphere' ? SA : SB, ax = axisOf(SA.kind === 'sphere' ? SB : SA), d = sub(Sp.c, ax.p);
    return len(sub(d, mul(ax.a, dot(d, ax.a)))) < 1e-6 ? { type: 'circle', axis: ax } : { demote: smaller };
  }
  const xa = axisOf(SA), xb = axisOf(SB), c = Math.abs(dot(xa.a, xb.a));
  if (c > 1 - 1e-9) {
    const d = sub(xb.p, xa.p), off = len(sub(d, mul(xa.a, dot(d, xa.a))));
    if (off < 1e-6) return { type: 'circle', axis: xa };
    if (isCyl(SA) && isCyl(SB)) return { type: 'line' };
  }
  return { demote: smaller };
}

// ------------------------------------------------------------------ vertici esatti
function solveVertex(x0, surfs) {
  let x = x0.slice();
  for (let it = 0; it < 30; it++) {
    // mu tiene il vertice vicino alla mesh nelle direzioni mal condizionate (superfici tangenti)
    const mu = 1e-4, A = [[mu, 0, 0], [0, mu, 0], [0, 0, mu]], b = [-mu * (x[0] - x0[0]), -mu * (x[1] - x0[1]), -mu * (x[2] - x0[2])];
    for (const s of surfs) { const f = sF(s, x), g = sG(s, x); for (let i = 0; i < 3; i++) { b[i] -= g[i] * f; for (let j = 0; j < 3; j++) A[i][j] += g[i] * g[j]; } }
    const d = solve3(A, b); if (!d) break; x = add(x, d); if (len(d) < 1e-14) break;
  }
  return x;
}
const residual = (x, surfs) => surfs.reduce((w, s) => Math.max(w, Math.abs(sF(s, x))), 0);

// ------------------------------------------------------------------ conversione
function convert(M, opt) {
  const o = Object.assign({ tol: 0, softAng: 35, planeAng: 0.3, snapAng: 0.1, grid: 0.001, chordTol: 0.01 }, opt || {});
  const t0 = Date.now(), log = [];
  if (M.open || M.nonManifold) throw new Error(`mesh non chiusa: ${M.open} bordi aperti, ${M.nonManifold} spigoli non manifold`);
  flipComponents(M);
  let patches;
  if (!o.tol) { // rumore del file: scarto dei vertici dal piano nelle 12 facce piane più grandi (75° percentile)
    o.tol = Math.max(1e-5, M.diag * 2e-6); patches = planarPatches(M, o);
    const noise = patches.filter(p => p.tris.length >= 4).sort((a, b) => b.area - a.area).slice(0, 12).map(p => { const d0 = dot(p.n, p.c); let mx = 0; for (const v of p.verts) mx = Math.max(mx, Math.abs(dot(p.n, vtx(M, v)) - d0)); return mx; }).sort((a, b) => a - b);
    const nz = noise.length ? noise[Math.floor(noise.length * 0.75)] : 0;
    // seconda stima, per mesh non da CAD (scansioni, mesh ritoccate): quanto il vertice opposto di una faccetta vicina
    // esce dal piano, sulle coppie quasi complanari, pesato per area (25° percentile: contano le zone piane)
    const ds = [], cos10 = Math.cos(10 * DEG);
    for (let h = 0; h < M.F.length; h++) {
      const g = M.opp[h]; if (g < h) continue; const t = (h / 3) | 0, u = (g / 3) | 0, nt = nrm(M, t);
      if (dot(nt, nrm(M, u)) < cos10) continue;
      const opv = M.F[u * 3 + ((g % 3) + 2) % 3]; ds.push([Math.abs(dot(nt, sub(vtx(M, opv), vtx(M, M.F[t * 3])))), M.A[t] + M.A[u]]);
    }
    ds.sort((a, b) => a[0] - b[0]); const tot = ds.reduce((s, x) => s + x[1], 0); let acc = 0, p25 = 0; for (const [d, w] of ds) { acc += w; if (acc >= tot * 0.25) { p25 = d; break; } }
    o.tol = Math.max(nz * 4, M.diag * 2e-6, 1e-5); o.noise = nz;
    if (p25 * 8 > o.tol) { o.tol = Math.min(p25 * 8, M.diag * 2e-3); o.noise = p25; }
  }
  o.tolC = o.tol * 2;
  patches = planarPatches(M, o);
  const seg = segment(M, patches, o);
  log.push(`${patches.length} patch piane, ${seg.surfs.length} superfici curve candidate`);
  const demoted = new Set();
  for (let pass = 0; pass < 200; pass++) {
    const R = makeRegions(M, patches, seg, demoted); refine(M, R, o);
    const loops = regionLoops(M, R), res = buildChains(M, R, loops, o);
    if (res.demote.size) { for (const r of res.demote) demoted.add(R.regions[r].src); continue; }
    const brep = buildBrep(M, R, res.chains, o);
    if (brep.demote && brep.demote.size) { for (const r of brep.demote) demoted.add(R.regions[r].src); continue; }
    return finishResult(M, R, brep, o, t0, log, demoted);
  }
  throw new Error('ricostruzione non riuscita');
}
// scostamento massimo di una catena di corde dalle superfici curve che la toccano
function chordSag(M, ch, surfs) { let mx = 0; for (let i = 0; i + 1 < ch.verts.length; i++) { const m = mul(add(vtx(M, ch.verts[i]), vtx(M, ch.verts[i + 1])), 0.5); for (const s of surfs) if (s.kind !== 'plane') mx = Math.max(mx, Math.abs(sF(s, m))); } return mx; }

function buildChains(M, R, loops, o) {
  const { regions, tReg } = R, demote = new Set(), chains = [], edgeChain = new Map(), nv = M.V.length / 3;
  const corner = new Map(); const isCorner = (v) => { let c = corner.get(v); if (c === undefined) { c = vertexRegions(M, R, v).size >= 3; corner.set(v, c); } return c; };
  const ekey = (a, b) => (a < b ? a * nv + b : b * nv + a);
  regions.forEach((Rg, r) => {
    Rg.loopRefs = [];
    for (const loop of loops[r]) {
      const vs = loop.map(h => M.F[h]), n = vs.length, start = vs.findIndex(isCorner), refs = [], segs = [];
      if (start < 0) segs.push({ hs: loop.slice(), closed: true });
      else { let cur = { hs: [] }; for (let i = 0; i < n; i++) { const k = (start + i) % n; if (i > 0 && isCorner(vs[k])) { segs.push(cur); cur = { hs: [] }; } cur.hs.push(loop[k]); } segs.push(cur); }
      for (const s of segs) {
        const h0 = s.hs[0], key = ekey(M.F[h0], M.F[nextH(h0)]);
        if (edgeChain.has(key)) { refs.push({ chain: edgeChain.get(key), rev: true }); continue; }
        const verts = s.hs.map(h => M.F[h]); verts.push(M.F[nextH(s.hs[s.hs.length - 1])]);
        const ch = { id: chains.length, verts, closed: !!s.closed, a: r, b: tReg[(M.opp[h0] / 3) | 0] };
        for (const h of s.hs) edgeChain.set(ekey(M.F[h], M.F[nextH(h)]), ch.id);
        chains.push(ch); refs.push({ chain: ch.id, rev: false });
      }
      Rg.loopRefs.push(refs);
    }
  });
  for (const ch of chains) {
    const A = regions[ch.a], B = regions[ch.b]; let rel = relation(A, B);
    // intersezioni che non sono né rette né cerchi (fori incrociati, piani obliqui...): curva B-spline su entrambe le superfici
    if (rel.demote || (rel.type === 'line' && ch.closed) || (rel.type === 'poly' && (A.kind !== 'plane' || B.kind !== 'plane'))) rel = { type: 'spline' };
    ch.rel = rel;
  }
  return { chains, demote };
}

// cerchio d'intersezione di due superfici coassiali: soluzione nel semipiano meridiano (rho, h)
function meridianCircle(SA, SB, axis, pts) {
  const a = canon(axis.a), p0 = axis.p, e = perp(a)[0];
  const G = (S, rho, h) => sF(S, add(add(p0, mul(a, h)), mul(e, rho)));
  let rho0 = 0, h0 = 0; for (const x of pts) { const w = sub(x, p0), h = dot(w, a); h0 += h; rho0 += len(sub(w, mul(a, h))); } rho0 /= pts.length; h0 /= pts.length;
  let rho = rho0, h = h0;
  for (let it = 0; it < 60; it++) {
    const f = [G(SA, rho, h), G(SB, rho, h)], eps = 1e-7 * Math.max(1, Math.abs(rho));
    const J = [[(G(SA, rho + eps, h) - f[0]) / eps, (G(SA, rho, h + eps) - f[0]) / eps], [(G(SB, rho + eps, h) - f[1]) / eps, (G(SB, rho, h + eps) - f[1]) / eps]];
    const mu = 1e-8, A = [[J[0][0] ** 2 + J[1][0] ** 2 + mu, J[0][0] * J[0][1] + J[1][0] * J[1][1]], [0, J[0][1] ** 2 + J[1][1] ** 2 + mu]]; A[1][0] = A[0][1];
    const b = [-(J[0][0] * f[0] + J[1][0] * f[1]) - mu * (rho - rho0), -(J[0][1] * f[0] + J[1][1] * f[1]) - mu * (h - h0)], det = A[0][0] * A[1][1] - A[0][1] * A[1][0];
    if (Math.abs(det) < 1e-30) break;
    const dr = (b[0] * A[1][1] - b[1] * A[0][1]) / det, dh = (A[0][0] * b[1] - A[1][0] * b[0]) / det; rho += dr; h += dh; if (Math.hypot(dr, dh) < 1e-14) break;
  }
  return { c: add(p0, mul(a, h)), a, r: rho };
}

const TWO_PI = 2 * Math.PI, norm2pi = (x) => ((x % TWO_PI) + TWO_PI) % TWO_PI;
function buildBrep(M, R, chains, o) {
  const { regions } = R, demote = new Set(), bv = new Map(), BV = [];
  const brepVertex = (v) => {
    if (bv.has(v)) return bv.get(v);
    const surfs = [...vertexRegions(M, R, v)].map(r => surfOfRegion(regions[r])), x = solveVertex(vtx(M, v), surfs), id = BV.length;
    BV.push({ x, res: residual(x, surfs), mesh: v }); bv.set(v, id); return id;
  };
  const newVertex = (x, surfs) => { BV.push({ x, res: surfs ? residual(x, surfs) : 0 }); return BV.length - 1; };
  const angleIn = (ax, x) => { const [u, v] = perp(canon(ax.a)), w = sub(x, ax.p); return Math.atan2(dot(w, v), dot(w, u)); };
  // 1) forma delle facce curve: anello completo (con eventuali fori), calotta di sfera, faccia parziale
  const shape = new Map();
  for (const Rg of regions) {
    if (Rg.kind === 'plane') continue;
    const S = Rg.S; let ax = axisOf(S);
    if (!ax) { const cref = Rg.loopRefs.flat().map(r => chains[r.chain]).find(c => c.rel.type === 'circle'); ax = cref ? { a: cref.rel.axis.a, p: S.c } : null; }
    const loopPts = (li) => { const pts = []; for (const ref of Rg.loopRefs[li]) { const ch = chains[ref.chain], vs = ref.rev ? ch.verts.slice().reverse() : ch.verts; for (let i = 0; i < vs.length - 1; i++) pts.push(vtx(M, vs[i])); } return pts; };
    const winding = [];
    if (ax) for (let li = 0; li < Rg.loopRefs.length; li++) {
      const pts = loopPts(li); let tot = 0;
      for (let i = 0; i < pts.length; i++) { let d = angleIn(ax, pts[(i + 1) % pts.length]) - angleIn(ax, pts[i]); while (d > Math.PI) d -= TWO_PI; while (d < -Math.PI) d += TWO_PI; tot += d; }
      if (Math.abs(tot) > Math.PI) winding.push(li);
    }
    const capOK = () => { const m = unit(Rg.verts.reduce((acc, v) => add(acc, unit(sub(vtx(M, v), S.c))), [0, 0, 0])); for (const v of Rg.verts) if (dot(unit(sub(vtx(M, v), S.c)), m) < Math.cos(80 * DEG)) return null; return m; };
    if (!winding.length) {
      if (S.kind === 'sphere') { const m = capOK(); if (!m) { demote.add(Rg.id); continue; } shape.set(Rg.id, { type: 'cap', m }); continue; }
      // faccia parziale: la cucitura del parametro va nel varco angolare più largo
      const angs = Rg.verts.map(v => norm2pi(angleIn(ax, vtx(M, v)))).sort((x, y) => x - y); let gap = -1, at = 0;
      for (let i = 0; i < angs.length; i++) { const g = (i + 1 < angs.length ? angs[i + 1] : angs[0] + TWO_PI) - angs[i]; if (g > gap) { gap = g; at = angs[i] + g / 2; } }
      if (gap < 4 * DEG) { demote.add(Rg.id); continue; }
      shape.set(Rg.id, { type: 'part', ax, ref: at }); continue;
    }
    if (S.kind === 'sphere' && winding.length === 1 && Rg.loopRefs.length === 1) { const m = capOK(); if (m) { shape.set(Rg.id, { type: 'cap', m }); continue; } }
    // punta conica (es. fondo di un foro cieco): un solo bordo circolare e il vertice del cono dentro la faccia
    if (S.kind === 'rev' && S.k !== 0 && winding.length === 1 && Rg.loopRefs.length === 1) {
      const apex = add(S.p, mul(S.a, -S.r0 / S.k)), near = Rg.verts.some(v => len(sub(vtx(M, v), apex)) < Math.max(o.tol * 20, 1e-3));
      if (near) { shape.set(Rg.id, { type: 'part', ax, ref: 0, apex: true }); continue; }
    }
    if (winding.length === 2) {
      // anello: cuciture a theta e theta+180°, lontano dai fori e dagli spigoli dei due bordi
      const holes = Rg.loopRefs.map((_, li) => li).filter(li => !winding.includes(li)), iv = holes.map(li => loopPts(li).map(x => norm2pi(angleIn(ax, x))));
      const corners = []; for (const li of winding) for (const ref of Rg.loopRefs[li]) { const ch = chains[ref.chain]; if (!ch.closed) corners.push(norm2pi(angleIn(ax, vtx(M, ch.verts[0])))); }
      const inside = (t) => iv.some(as => { const sorted = as.slice().sort((x, y) => x - y); let gap = -1, gs = 0; for (let i = 0; i < sorted.length; i++) { const g = (i + 1 < sorted.length ? sorted[i + 1] : sorted[0] + TWO_PI) - sorted[i]; if (g > gap) { gap = g; gs = sorted[i]; } } const lo = gs + gap, span = TWO_PI - gap; return norm2pi(t - lo + 3 * DEG) < span + 6 * DEG; });
      const nearCorner = (t) => corners.some(c => Math.min(norm2pi(c - t), norm2pi(t - c)) < 2 * DEG);
      let theta = null; for (let d = 0; d < 180; d += 0.5) { const t = d * DEG; if (!inside(t) && !inside(t + Math.PI) && !nearCorner(t) && !nearCorner(t + Math.PI)) { theta = t; break; } }
      if (theta === null) { demote.add(Rg.id); continue; }
      const holeHalf = holes.map(li => ({ li, half: norm2pi(angleIn(ax, loopPts(li)[0]) - theta) < Math.PI ? 0 : 1 }));
      const sh = { type: 'ring', ax, theta, winding, holes: holeHalf, seamV: [[null, null], [null, null]] };
      // dove i due bordi attraversano gli angoli delle cuciture: richieste di taglio sulle catene
      for (let w = 0; w < 2; w++) for (let k = 0; k < 2; k++) {
        const t = norm2pi(theta + k * Math.PI); let done = false;
        for (const ref of Rg.loopRefs[winding[w]]) {
          const ch = chains[ref.chain];
          for (let i = 0; i + 1 < ch.verts.length && !done; i++) {
            const a1 = angleIn(ax, vtx(M, ch.verts[i])), a2 = angleIn(ax, vtx(M, ch.verts[i + 1])); let d = a2 - a1; while (d > Math.PI) d -= TWO_PI; while (d < -Math.PI) d += TWO_PI;
            let g = t - a1; while (g > Math.PI) g -= TWO_PI; while (g <= -Math.PI) g += TWO_PI; const frac = Math.abs(d) > 1e-12 ? g / d : -1;
            if (frac >= -1e-9 && frac < 1 - 1e-9) { (ch.cuts = ch.cuts || []).push({ i, frac: Math.max(0, frac), t, ax, ring: Rg.id, w, k }); done = true; }
          }
          if (done) break;
        }
        if (!done) { demote.add(Rg.id); }
      }
      shape.set(Rg.id, sh); continue;
    }
    demote.add(Rg.id);
  }
  if (demote.size) return { demote };
  // 2) geometria delle catene: retta, arco/cerchio, B-spline sulle due superfici, spezzata
  const polyChain = (ch) => {
    ch.bverts = ch.verts.map(brepVertex); if (ch.closed) ch.bverts[ch.bverts.length - 1] = ch.bverts[0];
    // tagli delle cuciture: nuovi vertici dentro i segmenti (dall'ultimo per non spostare gli indici)
    const cuts = (ch.cuts || []).slice().sort((x, y) => y.i + y.frac - x.i - x.frac); let prev = null;
    for (const c of cuts) {
      if (prev && Math.abs(prev.i + prev.frac - c.i - c.frac) < 1e-9) { register(ch, c, prev.id); continue; }
      let id; if (c.frac < 1e-9) id = ch.bverts[c.i]; else { const A = BV[ch.bverts[c.i]].x, B = BV[ch.bverts[c.i + 1]].x; id = newVertex(add(A, mul(sub(B, A), c.frac))); ch.bverts.splice(c.i + 1, 0, id); }
      register(ch, c, id); prev = { i: c.i, frac: c.frac, id };
    }
    ch.segs = ch.bverts.slice(1).map(() => ({ type: 'line' }));
  };
  const register = (ch, cut, id) => { const sh = shape.get(cut.ring); if (sh) sh.seamV[cut.w][cut.k] = id; };
  const cutPoint = (ch, cut, pair) => { // punto sulla curva d'intersezione nel semipiano meridiano dell'angolo t
    const [u, v] = perp(canon(cut.ax.a)), nrmM = sub(mul(v, Math.cos(cut.t)), mul(u, Math.sin(cut.t))), dM = dot(nrmM, cut.ax.p);
    const A = vtx(M, ch.verts[cut.i]), B = vtx(M, ch.verts[cut.i + 1]), x0 = add(A, mul(sub(B, A), cut.frac));
    return solveVertex(x0, pair.concat([{ kind: 'plane', n: nrmM, d: dM }]));
  };
  const splineChain = (ch) => {
    const SA = surfOfRegion(regions[ch.a]), SB = surfOfRegion(regions[ch.b]), pair = [SA, SB];
    // punti di taglio: estremi, eventuali tagli delle cuciture, e un punto opposto se la catena è chiusa senza tagli
    const stops = [{ i: 0, frac: 0 }];
    for (const c of (ch.cuts || []).slice().sort((x, y) => x.i + x.frac - y.i - y.frac)) { const last = stops[stops.length - 1]; if (Math.abs(last.i + last.frac - c.i - c.frac) < 1e-9 && last.t !== undefined) (last.also = last.also || []).push(c); else stops.push(c); }
    if (ch.closed && stops.length < 3) stops.push({ i: Math.floor((ch.verts.length - 1) / 2), frac: 0 });
    stops.sort((x, y) => x.i + x.frac - y.i - y.frac);
    if (ch.closed && ch.verts.length < 5 && !(ch.cuts || []).length) { polyChain(ch); return; }
    // un taglio che cade su un estremo della catena usa quel vertice
    const nV = ch.verts.length - 1, near = (st, i) => len(sub(add(vtx(M, ch.verts[st.i]), mul(sub(vtx(M, ch.verts[Math.min(st.i + 1, nV)]), vtx(M, ch.verts[st.i])), st.frac)), vtx(M, ch.verts[i]))) < M.diag * 1e-6;
    for (let j = stops.length - 1; j >= 1; j--) { const st = stops[j]; if (st.t === undefined) continue; const at = near(st, 0) ? 0 : near(st, nV) ? nV : -1; if (at < 0) continue; const id = brepVertex(ch.verts[at]); for (const c of [st, ...(st.also || [])]) register(ch, c, id); stops.splice(j, 1); }
    if (ch.closed && stops.length < 3) stops.push({ i: Math.max(1, Math.floor(nV / 2)), frac: 0 }), stops.sort((x, y) => x.i + x.frac - y.i - y.frac);
    const vid = stops.map((st) => (st.t !== undefined ? (() => { const id = newVertex(cutPoint(ch, st, pair), pair); register(ch, st, id); for (const c of st.also || []) register(ch, c, id); return id; })() : brepVertex(ch.verts[st.i])));
    if (ch.closed) { stops.push({ i: ch.verts.length - 1, frac: 0 }); vid.push(vid[0]); } else { stops.push({ i: ch.verts.length - 1, frac: 0 }); vid.push(brepVertex(ch.verts[ch.verts.length - 1])); }
    ch.bverts = vid; ch.segs = [];
    const step = Math.max(0.15, M.diag / 600);
    for (let k = 0; k + 1 < stops.length; k++) {
      const pts = [BV[vid[k]].x], a = stops[k], b = stops[k + 1];
      const posAt = (i, f) => add(vtx(M, ch.verts[i]), mul(sub(vtx(M, ch.verts[Math.min(i + 1, ch.verts.length - 1)]), vtx(M, ch.verts[i])), f));
      // percorso lungo la catena da a a b, raffinato e riportato sulle due superfici
      const way = [posAt(a.i, a.frac)]; for (let i = a.i + 1; i <= b.i; i++) way.push(vtx(M, ch.verts[i])); if (b.frac > 0) way.push(posAt(b.i, b.frac));
      for (let i = 0; i + 1 < way.length; i++) { const A = way[i], B = way[i + 1], n = Math.max(1, Math.ceil(len(sub(B, A)) / step)); for (let j = 1; j <= n; j++) { if (i + 2 === way.length && j === n) break; pts.push(solveVertex(add(A, mul(sub(B, A), j / n)), pair)); } }
      pts.push(BV[vid[k + 1]].x);
      // via i punti quasi coincidenti
      const clean = [pts[0]]; for (let i = 1; i < pts.length; i++) if (len(sub(pts[i], clean[clean.length - 1])) > 1e-6 || i === pts.length - 1) clean.push(pts[i]);
      if (clean.length >= 2 && len(sub(clean[clean.length - 1], clean[clean.length - 2])) < 1e-6 && clean.length > 2) clean.splice(clean.length - 2, 1);
      ch.segs.push({ type: 'spline', pts: clean });
    }
  };
  for (const ch of chains) {
    const rel = ch.rel, pts = ch.verts.map(v => vtx(M, v));
    if (rel.type === 'poly') { polyChain(ch); continue; }
    if (rel.type === 'spline') { splineChain(ch); continue; }
    if (rel.type === 'line') {
      const a = brepVertex(ch.verts[0]), b = brepVertex(ch.verts[ch.verts.length - 1]), A = BV[a].x, B = BV[b].x, d = unit(sub(B, A));
      let mx = 0; for (const p of pts) { const w = sub(p, A); mx = Math.max(mx, len(sub(w, mul(d, dot(w, d))))); }
      if (mx > o.tolC * 3) { splineChain(ch); continue; }
      ch.bverts = [a, b];
      if ((ch.cuts || []).length) { // tagli lungo la retta: punti proiettati
        const L = len(sub(B, A)), marks = ch.cuts.map(c => { const x = add(pts[c.i], mul(sub(pts[c.i + 1], pts[c.i]), c.frac)); return { s: dot(sub(x, A), d), c }; }).sort((x, y) => x.s - y.s); let lastS = -1;
        for (const m of marks) { if (Math.abs(m.s - lastS) < 1e-9) { register(ch, m.c, ch.bverts[ch.bverts.length - 2]); continue; } const id = newVertex(add(A, mul(d, Math.min(Math.max(m.s, 0), L)))); ch.bverts.splice(ch.bverts.length - 1, 0, id); register(ch, m.c, id); lastS = m.s; }
      }
      ch.segs = ch.bverts.slice(1).map(() => ({ type: 'line' })); continue;
    }
    const circ = meridianCircle(surfOfRegion(regions[ch.a]), surfOfRegion(regions[ch.b]), rel.axis, pts);
    let mx = 0; for (const p of pts) { const w = sub(p, circ.c), hh = dot(w, circ.a), rr = len(sub(w, mul(circ.a, hh))); mx = Math.max(mx, Math.abs(hh), Math.abs(rr - circ.r)); }
    if (!(mx <= o.tolC * 3) || !(circ.r > o.tol)) { splineChain(ch); continue; }
    const [fu, fv] = perp(circ.a), frame = { u: fu, v: fv };
    const ang = (x) => { const w = sub(x, circ.c); return Math.atan2(dot(w, frame.v), dot(w, frame.u)); };
    const at = (t) => add(circ.c, add(mul(frame.u, circ.r * Math.cos(t)), mul(frame.v, circ.r * Math.sin(t))));
    let tot = 0; for (let i = 0; i + 1 < pts.length; i++) { let d = ang(pts[i + 1]) - ang(pts[i]); while (d > Math.PI) d -= TWO_PI; while (d < -Math.PI) d += TWO_PI; tot += d; }
    const dir = tot >= 0 ? 1 : -1, cc = Object.assign({}, circ, frame);
    if (ch.closed) {
      // cerchio intero: vertici dove cadono le cuciture degli anelli vicini, più quelli che servono per archi < 100°
      let cuts = [];
      for (const r of [ch.a, ch.b]) { const sh = shape.get(r); if (sh && sh.type === 'ring') cuts.push(norm2pi(sh.theta), norm2pi(sh.theta + Math.PI)); }
      if (!cuts.length) cuts = [0, Math.PI];
      cuts = [...new Set(cuts.map(t => Math.round(t * 1e9) / 1e9))].sort((x, y) => x - y);
      const full = []; for (let i = 0; i < cuts.length; i++) { const t0 = cuts[i], t1 = i + 1 < cuts.length ? cuts[i + 1] : cuts[0] + TWO_PI, n = Math.max(1, Math.ceil((t1 - t0) / (100 * DEG))); for (let k = 0; k < n; k++) full.push(t0 + (t1 - t0) * k / n); }
      const ts = dir > 0 ? full : [full[0], ...full.slice(1).reverse()];
      const surfs = [surfOfRegion(regions[ch.a]), surfOfRegion(regions[ch.b])];
      ch.bverts = ts.map(t => newVertex(at(t), surfs)); ch.bverts.push(ch.bverts[0]);
      ch.segs = ts.map(() => ({ type: 'circle', circ: cc, dir })); ch.ringAngles = ts.map(norm2pi);
      for (const c of ch.cuts || []) { const [cu, cv] = perp(canon(c.ax.a)), dirW = add(mul(cu, Math.cos(c.t)), mul(cv, Math.sin(c.t))), tl = norm2pi(Math.atan2(dot(dirW, frame.v), dot(dirW, frame.u))); const i = ch.ringAngles.findIndex(x => Math.min(norm2pi(x - tl), norm2pi(tl - x)) < 1e-6); if (i >= 0) register(ch, c, ch.bverts[i]); }
      continue;
    }
    const a = brepVertex(ch.verts[0]), b = brepVertex(ch.verts[ch.verts.length - 1]), t0 = ang(BV[a].x), span = Math.abs(tot), nSeg = Math.max(1, Math.ceil(span / (170 * DEG)));
    // tagli: suddivisioni regolari e angoli delle cuciture degli anelli (convertiti nel riferimento del cerchio)
    const marks = []; for (let k = 1; k < nSeg; k++) marks.push({ s: span * k / nSeg });
    for (const c of ch.cuts || []) { const [cu, cv] = perp(canon(c.ax.a)), dirW = add(mul(cu, Math.cos(c.t)), mul(cv, Math.sin(c.t))), tl = Math.atan2(dot(dirW, frame.v), dot(dirW, frame.u)); let sAlong = dir > 0 ? norm2pi(tl - t0) : norm2pi(t0 - tl); if (sAlong > 1e-9 && sAlong < span - 1e-9) marks.push({ s: sAlong, cut: c }); }
    marks.sort((x, y) => x.s - y.s);
    const list = [a]; let lastS = -1; for (const m of marks) { if (Math.abs(m.s - lastS) < 1e-9) { if (m.cut) register(ch, m.cut, list[list.length - 1]); continue; } const id = newVertex(at(t0 + dir * m.s)); if (m.cut) register(ch, m.cut, id); list.push(id); lastS = m.s; } list.push(b);
    ch.bverts = list; ch.segs = list.slice(1).map(() => ({ type: 'circle', circ: cc, dir }));
  }
  // 3) anelli: ogni bordo avvolgente diviso ai vertici delle cuciture, una parte per metà
  const midOf = (ch, k) => {
    const sg = ch.segs[k], A = BV[ch.bverts[k]].x, B = BV[ch.bverts[k + 1]].x;
    if (sg.type === 'spline' && sg.pts.length > 2) return sg.pts[Math.floor(sg.pts.length / 2)];
    if (sg.type !== 'circle') return mul(add(A, B), 0.5);
    const c = sg.circ, an = (x) => { const w = sub(x, c.c); return Math.atan2(dot(w, c.v), dot(w, c.u)); }, ta = an(A), tb = an(B);
    let sp = sg.dir > 0 ? norm2pi(tb - ta) : norm2pi(ta - tb); if (sp < 1e-9) sp = TWO_PI; const t = ta + sg.dir * sp / 2;
    return add(c.c, add(mul(c.u, c.r * Math.cos(t)), mul(c.v, c.r * Math.sin(t))));
  };
  for (const Rg of regions) {
    const sh = shape.get(Rg.id); if (!sh || sh.type !== 'ring') continue;
    if (sh.seamV.flat().some(x => x === null || x === undefined)) { demote.add(Rg.id); continue; }
    sh.parts = [[null, null], [null, null]]; let ok = true;
    for (let w = 0; w < 2 && ok; w++) {
      const items = []; for (const ref of Rg.loopRefs[sh.winding[w]]) { const ch = chains[ref.chain], n = ch.segs.length; for (let j = 0; j < n; j++) { const k = ref.rev ? n - 1 - j : j; items.push({ ch, k, rev: ref.rev, s: ref.rev ? ch.bverts[k + 1] : ch.bverts[k], e: ref.rev ? ch.bverts[k] : ch.bverts[k + 1] }); } }
      const i0 = items.findIndex(x => x.s === sh.seamV[w][0]), i1 = items.findIndex(x => x.s === sh.seamV[w][1]);
      if (i0 < 0 || i1 < 0 || i0 === i1) { ok = false; break; }
      for (const [from, to] of [[i0, i1], [i1, i0]]) {
        const part = []; for (let i = from; i !== to; i = (i + 1) % items.length) part.push(items[i]);
        const half = norm2pi(angleIn(sh.ax, midOf(part[0].ch, part[0].k)) - sh.theta) < Math.PI ? 0 : 1;
        if (sh.parts[w][half]) { ok = false; break; } sh.parts[w][half] = part;
      }
    }
    // la parte del bordo 0 finisce sulla cucitura da cui parte la parte del bordo 1 nella stessa metà
    if (ok) for (let h = 0; h < 2; h++) { const P0 = sh.parts[0][h], P1 = sh.parts[1][h]; const k = sh.seamV[0].indexOf(P0[P0.length - 1].e), k2 = sh.seamV[1].indexOf(P1[0].s), k3 = sh.seamV[0].indexOf(P0[0].s), k4 = sh.seamV[1].indexOf(P1[P1.length - 1].e); if (k < 0 || k !== k2 || k3 !== k4 || k === k3) ok = false; }
    if (!ok) { demote.add(Rg.id); }
  }
  if (demote.size) return { demote };
  return { BV, chains, shape };
}

// ------------------------------------------------------------------ scrittura STEP AP214
function stepWriter() {
  const L = []; let n = 0;
  const e = (s) => { n++; L.push(`#${n}=${s};`); return n; };
  const R = (x) => { if (!isFinite(x)) x = 0; let s = String(+(Math.abs(x) < 1e-12 ? 0 : x).toPrecision(15)); if (/e/i.test(s)) { const [m, ex] = s.split(/e/i); s = (m.includes('.') ? m : m + '.') + 'E' + ex; } else if (!s.includes('.')) s += '.'; return s; };
  const P = (p) => e(`CARTESIAN_POINT('',(${R(p[0])},${R(p[1])},${R(p[2])}))`);
  const D = (d) => e(`DIRECTION('',(${R(d[0])},${R(d[1])},${R(d[2])}))`);
  const A2 = (p, z, x) => e(`AXIS2_PLACEMENT_3D('',#${P(p)},#${D(z)},#${D(x)})`);
  return { e, R, P, D, A2, L };
}
function writeSTEP(M, R, brep, o, name) {
  const W = stepWriter(), { e, R: num, P, D, A2 } = W, { regions } = R, { BV, chains, shape } = brep;
  const vp = [], VP = (i) => (vp[i] || (vp[i] = e(`VERTEX_POINT('',#${P(BV[i].x)})`)));
  const lineCurve = (A, B) => { const d = sub(B, A); return e(`LINE('',#${P(A)},#${e(`VECTOR('',#${D(unit(d))},${num(len(d) || 1e-9)})`)})`); };
  // curva cubica che passa per i punti (Catmull-Rom convertita in B-spline con nodi tripli)
  const splineCurve = (P) => {
    const n = P.length - 1, T = P.map((_, i) => (i === 0 ? sub(P[1], P[0]) : i === n ? sub(P[n], P[n - 1]) : mul(sub(P[i + 1], P[i - 1]), 0.5)));
    const cp = [P[0]]; for (let i = 0; i < n; i++) cp.push(add(P[i], mul(T[i], 1 / 3)), sub(P[i + 1], mul(T[i + 1], 1 / 3)), P[i + 1]);
    const mult = [4]; for (let i = 1; i < n; i++) mult.push(3); mult.push(4);
    const knots = []; for (let i = 0; i <= n; i++) knots.push(num(i));
    return e(`B_SPLINE_CURVE_WITH_KNOTS('',3,(${cp.map(x => '#' + P_(x)).join(',')}),.UNSPECIFIED.,.F.,.F.,(${mult.join(',')}),(${knots.join(',')}),.UNSPECIFIED.)`);
  };
  const P_ = (x) => P(x);
  const edgeIds = new Map();
  const edgeCurve = (ch, k) => {
    const key = ch.id + ':' + k; if (edgeIds.has(key)) return edgeIds.get(key);
    const a = ch.bverts[k], b = ch.bverts[k + 1], sg = ch.segs[k]; let id;
    if (sg.type === 'line') id = e(`EDGE_CURVE('',#${VP(a)},#${VP(b)},#${lineCurve(BV[a].x, BV[b].x)},.T.)`);
    else if (sg.type === 'spline') id = e(`EDGE_CURVE('',#${VP(a)},#${VP(b)},#${splineCurve(sg.pts)},.T.)`);
    else { const c = sg.circ; id = e(`EDGE_CURVE('',#${VP(a)},#${VP(b)},#${e(`CIRCLE('',#${A2(c.c, c.a, c.u)},${num(c.r)})`)},${sg.dir > 0 ? '.T.' : '.F.'})`); }
    edgeIds.set(key, id); return id;
  };
  const oriented = (ch, rev) => { const out = [], n = ch.segs.length; for (let k = 0; k < n; k++) { const kk = rev ? n - 1 - k : k; out.push(e(`ORIENTED_EDGE('',*,*,#${edgeCurve(ch, kk)},${rev ? '.F.' : '.T.'})`)); } return out; };
  const byComp = new Map(), stats = { plane: 0, cyl: 0, cone: 0, sphere: 0, torus: 0, facet: 0, approx: 0 };
  const meanN = (Rg) => { let n = [0, 0, 0], c = [0, 0, 0], w = 0; for (const t of Rg.tris) { n = add(n, mul(nrm(M, t), M.A[t])); const p = mul(add(add(vtx(M, M.F[t * 3]), vtx(M, M.F[t * 3 + 1])), vtx(M, M.F[t * 3 + 2])), 1 / 3); c = add(c, mul(p, M.A[t])); w += M.A[t]; } return { n: unit(n), c: mul(c, 1 / (w || 1)) }; };
  const push = (Rg, fid) => { const c = M.comp[Rg.tris[0]]; if (!byComp.has(c)) byComp.set(c, []); byComp.get(c).push(fid); };
  const bounds = (Rg) => Rg.loopRefs.map(refs => { const oe = refs.flatMap(r => oriented(chains[r.chain], r.rev)); return e(`FACE_BOUND('',#${e(`EDGE_LOOP('',(${oe.map(x => '#' + x).join(',')}))`)},.T.)`); });
  for (const ch of chains) if (ch.rel && ch.rel.approx) stats.approx++;
  for (const Rg of regions) {
    if (Rg.kind === 'plane') {
      const { c } = meanN(Rg), org = sub(c, mul(Rg.n, dot(Rg.n, c) - Rg.d));
      push(Rg, e(`ADVANCED_FACE('',(${bounds(Rg).map(x => '#' + x).join(',')}),#${e(`PLANE('',#${A2(org, Rg.n, perp(Rg.n)[0])})`)},.T.)`));
      stats[Rg.facet ? 'facet' : 'plane']++; continue;
    }
    const S = Rg.S, { n: mn, c: mc } = meanN(Rg), sense = dot(mn, sN(S, mc)) > 0, sh = shape.get(Rg.id);
    // superficie con riferimento angolare ref (il parametro periodico si chiude lontano dalla faccia)
    const surface = (xr, zSphere) => {
      if (S.kind === 'sphere') return e(`SPHERICAL_SURFACE('',#${A2(S.c, zSphere, xr)},${num(S.r)})`);
      if (S.kind === 'torus') return e(`TOROIDAL_SURFACE('',#${A2(S.c, S.a, xr)},${num(S.R)},${num(S.r)})`);
      if (S.k === 0) return e(`CYLINDRICAL_SURFACE('',#${A2(S.p, S.a, xr)},${num(S.r0)})`);
      const h = dot(sub(mc, S.p), S.a), loc = add(S.p, mul(S.a, h)), ax = S.k > 0 ? S.a : mul(S.a, -1);
      return e(`CONICAL_SURFACE('',#${A2(loc, ax, xr)},${num(S.r0 + S.k * h)},${num(Math.atan(Math.abs(S.k)))})`);
    };
    const kindKey = Rg.kind;
    if (!sh || sh.type !== 'ring') {
      let surf;
      if (S.kind === 'sphere') { const m = sh ? sh.m : unit(sub(mc, S.c)), z = perp(m)[0]; surf = surface(mul(m, -1), z); }
      else { const [u0, v0] = perp(canon(sh.ax.a)); surf = surface(add(mul(u0, Math.cos(sh.ref)), mul(v0, Math.sin(sh.ref)))); }
      push(Rg, e(`ADVANCED_FACE('',(${bounds(Rg).map(x => '#' + x).join(',')}),#${surf},${sense ? '.T.' : '.F.'})`));
      stats[kindKey]++; continue;
    }
    // anello: due mezze facce con cuciture a theta e theta+180° lungo il meridiano (fuori dai fori)
    const { ax, theta } = sh, [u, v] = perp(canon(ax.a)), seam = {};
    const seamEdge = (k) => {
      if (seam[k]) return seam[k];
      const t = norm2pi(theta + k * Math.PI), a = sh.seamV[0][k], b = sh.seamV[1][k], A = BV[a].x, B = BV[b].x; let curve, sns = '.T.';
      if (S.kind === 'rev') curve = lineCurve(A, B);
      else { // arco del profilo (toro: cerchio del tubo; sfera: meridiano)
        const dir = add(mul(u, Math.cos(t)), mul(v, Math.sin(t))), Rr = S.kind === 'torus' ? S.R : 0, cen = add(S.c, mul(dir, Rr)), az = canon(ax.a), zc = unit(cross(dir, az));
        const tA = Math.atan2(dot(sub(A, cen), az), dot(sub(A, cen), dir)), tB = Math.atan2(dot(sub(B, cen), az), dot(sub(B, cen), dir));
        let hm = 0, rm = 0; for (const vv of Rg.verts) { const w = sub(vtx(M, vv), S.c), hh = dot(w, az); hm += hh; rm += len(sub(w, mul(az, hh))) - Rr; }
        const tm = Math.atan2(hm / Rg.verts.length - dot(sub(cen, S.c), az), rm / Rg.verts.length);
        curve = e(`CIRCLE('',#${A2(cen, zc, dir)},${num(S.r)})`); sns = norm2pi(tm - tA) < norm2pi(tB - tA) ? '.T.' : '.F.';
      }
      return (seam[k] = { id: e(`EDGE_CURVE('',#${VP(a)},#${VP(b)},#${curve},${sns})`), a, b });
    };
    for (const half of [0, 1]) {
      const P0 = sh.parts[0][half], P1 = sh.parts[1][half], oe = [], ed = (x) => e(`ORIENTED_EDGE('',*,*,#${edgeCurve(x.ch, x.k)},${x.rev ? '.F.' : '.T.'})`);
      for (const x of P0) oe.push(ed(x));
      oe.push(e(`ORIENTED_EDGE('',*,*,#${seamEdge(sh.seamV[0].indexOf(P0[P0.length - 1].e)).id},.T.)`));
      for (const x of P1) oe.push(ed(x));
      oe.push(e(`ORIENTED_EDGE('',*,*,#${seamEdge(sh.seamV[0].indexOf(P0[0].s)).id},.F.)`));
      const bl = [e(`FACE_BOUND('',#${e(`EDGE_LOOP('',(${oe.map(x => '#' + x).join(',')}))`)},.T.)`)];
      for (const hl of sh.holes) if (hl.half === half) { const oh = Rg.loopRefs[hl.li].flatMap(r => oriented(chains[r.chain], r.rev)); bl.push(e(`FACE_BOUND('',#${e(`EDGE_LOOP('',(${oh.map(x => '#' + x).join(',')}))`)},.T.)`)); }
      const ang = theta + (half === 0 ? -Math.PI / 2 : Math.PI / 2), xr = add(mul(u, Math.cos(ang)), mul(v, Math.sin(ang)));
      push(Rg, e(`ADVANCED_FACE('',(${bl.map(x => '#' + x).join(',')}),#${surface(xr, canon(ax.a))},${sense ? '.T.' : '.F.'})`));
    }
    stats[kindKey] += 2;
  }
  // struttura di prodotto e contesto (mm, radianti)
  const solids = [...byComp.values()].map(fs => e(`MANIFOLD_SOLID_BREP('',#${e(`CLOSED_SHELL('',(${fs.map(x => '#' + x).join(',')}))`)})`));
  const ctxApp = e(`APPLICATION_CONTEXT('core data for automotive mechanical design processes')`);
  e(`APPLICATION_PROTOCOL_DEFINITION('international standard','automotive_design',2000,#${ctxApp})`);
  const pc = e(`PRODUCT_CONTEXT('',#${ctxApp},'mechanical')`), safe = String(name || 'pezzo').replace(/\.[^.]+$/, '').replace(/[^\w\- .]/g, '_').slice(0, 60);
  const prod = e(`PRODUCT('${safe}','${safe}','',(#${pc}))`);
  e(`PRODUCT_RELATED_PRODUCT_CATEGORY('part',$,(#${prod}))`);
  const pdf = e(`PRODUCT_DEFINITION_FORMATION('','',#${prod})`), pdc = e(`PRODUCT_DEFINITION_CONTEXT('part definition',#${ctxApp},'design')`);
  const pd = e(`PRODUCT_DEFINITION('design','',#${pdf},#${pdc})`), pds = e(`PRODUCT_DEFINITION_SHAPE('','',#${pd})`);
  const mm = e(`( LENGTH_UNIT() NAMED_UNIT(*) SI_UNIT(.MILLI.,.METRE.) )`), rad = e(`( NAMED_UNIT(*) PLANE_ANGLE_UNIT() SI_UNIT($,.RADIAN.) )`), sr = e(`( NAMED_UNIT(*) SI_UNIT($,.STERADIAN.) SOLID_ANGLE_UNIT() )`);
  const unc = e(`UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(1.E-06),#${mm},'distance_accuracy_value','confusion accuracy')`);
  const gctx = e(`( GEOMETRIC_REPRESENTATION_CONTEXT(3) GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT((#${unc})) GLOBAL_UNIT_ASSIGNED_CONTEXT((#${mm},#${rad},#${sr})) REPRESENTATION_CONTEXT('Context #1','3D Context with UNIT and UNCERTAINTY') )`);
  const absr = e(`ADVANCED_BREP_SHAPE_REPRESENTATION('',(${solids.map(x => '#' + x).join(',')},#${A2([0, 0, 0], [0, 0, 1], [1, 0, 0])}),#${gctx})`);
  e(`SHAPE_DEFINITION_REPRESENTATION(#${pds},#${absr})`);
  const now = new Date().toISOString().slice(0, 19);
  const head = `ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION(('${safe} - ricostruito da mesh'),'2;1');\nFILE_NAME('${safe}.step','${now}',(''),(''),'FilamentBox Solido 0.1','FilamentBox Solido 0.1','');\nFILE_SCHEMA(('AUTOMOTIVE_DESIGN { 1 0 10303 214 1 1 1 1 }'));\nENDSEC;\nDATA;\n`;
  return { text: head + W.L.join('\n') + '\nENDSEC;\nEND-ISO-10303-21;\n', stats, solids: solids.length, faces: Object.values(stats).reduce((s, x) => s + x, 0) - stats.approx };
}

function finishResult(M, R, brep, o, t0, log, demoted) {
  let dev = 0; for (const Rg of R.regions) { const S = surfOfRegion(Rg); for (const v of Rg.verts) dev = Math.max(dev, Math.abs(sF(S, vtx(M, v)))); }
  let vres = 0; for (const b of brep.BV) vres = Math.max(vres, b.res);
  const use = new Map(); for (const Rg of R.regions) for (const refs of Rg.loopRefs) for (const r of refs) use.set(r.chain, (use.get(r.chain) || 0) + (r.rev ? -1 : 1));
  let bad = 0; for (const [, s] of use) if (s !== 0) bad++;
  const K = { plane: 0, cyl: 1, cone: 2, sphere: 4, torus: 5 }, faceKind = new Uint8Array(M.F.length / 3), faceId = new Int32Array(M.F.length / 3);
  for (const Rg of R.regions) { const k = Rg.kind === 'plane' && Rg.facet ? 3 : K[Rg.kind]; for (const t of Rg.tris) { faceKind[t] = k; faceId[t] = Rg.id; } }
  let approx = 0; for (const ch of brep.chains) if (ch.rel && ch.rel.approx) approx++;
  return {
    M, R, brep, o, faceKind, faceId,
    write(name) { return writeSTEP(M, R, brep, o, name); },
    info: { triangles: M.F.length / 3, regions: R.regions.length, dev, vres, badEdges: bad, demoted: demoted.size, approxEdges: approx, ms: Date.now() - t0, solids: M.ncomp, tol: o.tol, noise: o.noise, log },
  };
}

const api = { parseFile, parseSTL, buildMesh, convert, eig3 };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.MESH2STEP = api;
})(typeof window !== 'undefined' ? window : globalThis);
