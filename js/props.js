// props.js: everyday human things at their true size (1 unit = 1 inch) for a mouse 3 high.
// MC.props.<name>(opts) -> { matte?, gloss?, metal?, glass?, col?, kind? }, to be placed with MC.Builder.prop().
// Origin at the bottom centre, long axis along Z, front facing -Z (wall things face +Z). Results are cached: never change them.
// The table at the end of the file lists sizes, triangles and collision for every prop.
(function () {
  const MC = globalThis.MC, { M, V, G } = MC, T = Math.PI * 2, H = Math.PI / 2, mix = MC.mix;
  const dk = (c, t = 0.22) => mix(c, '#4a1f5a', t), lt = (c, t = 0.3) => mix(c, '#ffffff', t), glow = (c, k = 0.8) => { const q = MC.col(c); return [q[0], q[1], q[2], k]; };
  const WOOD = '#f2ad5c', WOOD_L = '#ffd394', WOOD_D = '#c97a3c', CREAM = '#fff3d9', PAGE = '#fff8e6', INK = '#3b3563', STEEL = '#d3deee', KRAFT = '#dfa566', WHITE = '#fffaf2';
  const CANDY = ['#ff4d5e', '#ff9a2e', '#ffd23a', '#4fcf62', '#2fb4f5', '#8a63f2', '#ff6fb5', '#1fc7b0'];

  // ---------- shapes ----------
  const put = (g, p, n, c) => { g.p.push(p[0], p[1], p[2]); g.n.push(n[0], n[1], n[2]); g.c.push(c[0], c[1], c[2], c[3] || 0); };
  // quad with one normal or four; drawn from both sides, so the winding is free
  function q4(g, a, b, c, d, n, color) { const k = MC.col(color), N = typeof n[0] === 'number' ? [n, n, n, n] : n; put(g, a, N[0], k); put(g, b, N[1], k); put(g, c, N[2], k); put(g, a, N[0], k); put(g, c, N[2], k); put(g, d, N[3], k); return g; }
  // box with softly bevelled edges: 44 triangles, flat faces stay flat
  function rb(w, h, d, r, color) {
    const S = [w / 2, h / 2, d / 2], g = G.empty(), ax = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]; r = Math.min(r, S[0] * 0.98, S[1] * 0.98, S[2] * 0.98); const k = MC.col(color);
    const at = (s, f) => [0, 1, 2].map((i) => s[i] * (i === f ? S[i] : S[i] - r)), nn = (s, f) => V.mul(ax[f], s[f]);
    for (let f = 0; f < 3; f++) for (const e of [-1, 1]) { const u = (f + 1) % 3, v = (f + 2) % 3, s = (a, b) => { const o = [0, 0, 0]; o[f] = e; o[u] = a; o[v] = b; return o; }; q4(g, at(s(-1, -1), f), at(s(1, -1), f), at(s(1, 1), f), at(s(-1, 1), f), nn(s(1, 1), f), k); }
    for (let f = 0; f < 3; f++) { const u = (f + 1) % 3, v = (f + 2) % 3; for (const a of [-1, 1]) for (const b of [-1, 1]) { const s = (t) => { const o = [0, 0, 0]; o[f] = t; o[u] = a; o[v] = b; return o; }; q4(g, at(s(-1), u), at(s(1), u), at(s(1), v), at(s(-1), v), [nn(s(1), u), nn(s(1), u), nn(s(1), v), nn(s(1), v)], k); } }
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) for (let f = 0; f < 3; f++) put(g, at([x, y, z], f), nn([x, y, z], f), k);
    return g;
  }
  // skin over rings of points, smooth normals. color: colour or (i, j) => colour per cell
  // closed: rings wrap round; caps: [first, last] colours; up: a direction the normals should follow (for open sheets)
  function skin(R, color, { closed = true, caps, up } = {}) {
    const g = G.empty(), nv = R.length, nu = R[0].length, N = R.map((r) => r.map(() => [0, 0, 0])), ce = R.map((r) => V.mul(r.reduce((a, p) => V.add(a, p), [0, 0, 0]), 1 / nu)), iu = closed ? nu : nu - 1; let sg = 0; const cells = [];
    for (let j = 0; j < nv - 1; j++) for (let i = 0; i < iu; i++) {
      const e = (i + 1) % nu, a = R[j][i], b = R[j][e], c = R[j + 1][e], d = R[j + 1][i], n = V.cross(V.sub(c, a), V.sub(d, b)), l = V.len(n); if (l < 1e-9) continue; cells.push([i, e, j]);
      for (const [y, x] of [[j, i], [j, e], [j + 1, e], [j + 1, i]]) N[y][x] = V.add(N[y][x], n); sg += V.dot(n, up || V.sub(V.mul(V.add(V.add(a, b), V.add(c, d)), 0.25), V.mul(V.add(ce[j], ce[j + 1]), 0.5)));
    }
    const s = sg < 0 ? -1 : 1, pole = R.map((r, j) => closed && r.every((p) => V.len(V.sub(p, ce[j])) < 1e-6)); R.forEach((r, j) => { if (pole[j]) { const t = N[j].reduce((a, n) => V.add(a, n), [0, 0, 0]); N[j] = r.map(() => t); } N[j] = N[j].map((n) => V.mul(V.norm(n), s)); });
    for (const [i, e, j] of cells) { const k = MC.col(typeof color === 'function' ? color(i, j) : color), a = [j, i], b = [j, e], c = [j + 1, e], d = [j + 1, i]; for (const t of pole[j] ? [a, c, d] : pole[j + 1] ? [a, b, c] : [a, b, c, a, c, d]) put(g, R[t[0]][t[1]], N[t[0]][t[1]], k); }
    if (caps) for (const [j, o, c] of [[0, 1, caps[0]], [nv - 1, nv - 2, caps[1]]]) if (c && !pole[j]) { const n = V.norm(V.sub(ce[j], ce[o])), k = MC.col(c); for (let i = 0; i < iu; i++) for (const p of [ce[j], R[j][i], R[j][(i + 1) % nu]]) put(g, p, n, k); }
    return g;
  }
  // round blob w x h x d, centred; e < 1 makes it boxier. color may be (i, j) => colour
  function blob(w, h, d, color, seg = 12, rings = 8, e = 1) {
    const f = (v) => Math.sign(v) * Math.pow(Math.abs(v), e), R = []; for (let j = 0; j <= rings; j++) { const b = (j / rings) * Math.PI, s = j % rings ? Math.sin(b) : 0, r = []; for (let i = 0; i < seg; i++) { const a = (i / seg) * T; r.push([(f(Math.cos(a)) * f(s) * w) / 2, (f(Math.cos(b)) * h) / 2, (f(Math.sin(a)) * f(s) * d) / 2]); } R.push(r); }
    return skin(R, color);
  }
  // spin a profile [[r, y], ...] from top to bottom. A point given twice makes a sharp edge. color or (i, j) => colour
  function spin(pts, color, seg = 16) {
    const g = G.empty(), runs = []; let run = [pts[0]], base = 0; for (let i = 1; i < pts.length; i++) { if (pts[i][0] === pts[i - 1][0] && pts[i][1] === pts[i - 1][1]) { runs.push([run, base]); base = i; run = [pts[i]]; } else run.push(pts[i]); } runs.push([run, base]);
    for (const [q, o] of runs) {
      const n = q.map((_, i) => { const a = q[Math.max(0, i - 1)], b = q[Math.min(q.length - 1, i + 1)], x = a[1] - b[1], y = b[0] - a[0], l = Math.hypot(x, y) || 1; return [x / l, y / l]; });
      for (let j = 0; j < q.length - 1; j++) for (let i = 0; i < seg; i++) {
        const c = MC.col(typeof color === 'function' ? color(i, j + o) : color), v = (k, t) => { const a = (t / seg) * T, x = Math.cos(a), z = -Math.sin(a); return [[x * q[k][0], q[k][1], z * q[k][0]], [x * n[k][0], n[k][1], z * n[k][0]]]; };
        const A = v(j, i), B = v(j, i + 1), C = v(j + 1, i + 1), D = v(j + 1, i); if (q[j][0] > 1e-6) for (const t of [A, B, C]) put(g, t[0], t[1], c); if (q[j + 1][0] > 1e-6) for (const t of [A, C, D]) put(g, t[0], t[1], c);
      }
    }
    return g;
  }
  // coin-like cylinder with a bevelled rim, standing on y = 0
  const puck = (r, h, e, c, seg = 14, side = c) => spin([[0, h], [r - e, h], [r - e, h], [r, h - e], [r, h - e], [r, e], [r, e], [r - e, 0], [r - e, 0], [0, 0]], (i, j) => (j < 2 || j > 7 ? c : side), seg);
  // small screw or stud: a low cone with a flat top
  const bolt = (r, h, c, seg = 6) => spin([[0, h], [r * 0.75, h], [r * 0.75, h], [r, 0]], c, seg);
  // flat patch from an outline [[x, y]..], in the XY plane facing +Z
  const flat = (sh, c, z = 0) => { const g = G.empty(), k = MC.col(c), n = sh.length, m = [sh.reduce((a, p) => a + p[0], 0) / n, sh.reduce((a, p) => a + p[1], 0) / n]; for (let i = 0; i < n; i++) for (const p of [m, sh[i], sh[(i + 1) % n]]) put(g, [p[0], p[1], z], [0, 0, 1], k); return g; };
  const rect = (w, h, c, z = 0) => q4(G.empty(), [-w / 2, -h / 2, z], [w / 2, -h / 2, z], [w / 2, h / 2, z], [-w / 2, h / 2, z], [0, 0, 1], c);
  const oval = (a, b = a, n = 14, from = 0, arc = 1) => Array.from({ length: n }, (_, i) => { const t = (from + (arc * i) / (arc === 1 ? n : n - 1)) * T; return [Math.cos(t) * a, Math.sin(t) * b]; });
  const HEART = Array.from({ length: 14 }, (_, i) => { const t = (i / 14) * T, s = Math.sin(t); return [s * s * s, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16]; });
  const sc = (sh, k, x = 0, y = 0) => sh.map((p) => [p[0] * k + x, p[1] * k + y]);
  // extrude any star-shaped outline along Z with sharp edges, or smooth sides
  function slab(sh, d, face, side = face, smooth = false) {
    const g = G.empty(), n = sh.length, F = flat(sh, face, d / 2), B = flat(sh, face, -d / 2); for (let i = 2; i < B.n.length; i += 3) B.n[i] = -1; G.into(g, F); G.into(g, B);
    let A = 0; for (let i = 0; i < n; i++) A += sh[i][0] * sh[(i + 1) % n][1] - sh[(i + 1) % n][0] * sh[i][1]; const s = A < 0 ? -1 : 1, en = sh.map((p, i) => { const q = sh[(i + 1) % n]; return V.norm([(q[1] - p[1]) * s, (p[0] - q[0]) * s, 0]); });
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = sh[i], b = sh[j], n0 = smooth ? V.norm(V.add(en[i], en[(i + n - 1) % n])) : en[i], n1 = smooth ? V.norm(V.add(en[i], en[j])) : en[i]; q4(g, [a[0], a[1], -d / 2], [b[0], b[1], -d / 2], [b[0], b[1], d / 2], [a[0], a[1], d / 2], [n0, n1, n1, n0], side); }
    return g;
  }
  // sweep a closed profile [[d, y]..] (counter-clockwise) along n+1 stations; at(i, d, y) => point. cols: one colour per profile edge
  function sweep(n, prof, at, cols, ends = true, tint) {
    const g = G.empty(), m = prof.length;
    for (let k = 0; k < m; k++) { const a = prof[k], b = prof[(k + 1) % m], c = Array.isArray(cols) && !(typeof cols[0] === 'number') ? cols[k % cols.length] : cols; if (!c) continue; const R = []; for (let i = 0; i <= n; i++) R.push([at(i, a[0], a[1]), at(i, b[0], b[1])]);
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]), x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2, i = n >> 1, up = V.sub(at(i, x + ((b[1] - a[1]) / l) * 0.01, y - ((b[0] - a[0]) / l) * 0.01), at(i, x, y)); G.into(g, skin(R, tint ? (_, j) => tint(k, j, c) : c, { closed: false, up })); }
    if (ends) for (const [i, o] of [[0, 1], [n, n - 1]]) { const p = prof.map((q) => at(i, q[0], q[1])), n0 = V.norm(V.sub(at(i, 0, 0), at(o, 0, 0))), c = MC.col(ends === true ? (Array.isArray(cols) && typeof cols[0] !== 'number' ? cols[0] : cols) : ends); for (const t of ear(prof)) for (const v of t) put(g, p[v], n0, c); }
    return g;
  }
  // cut a simple outline into triangles
  function ear(P) {
    const I = P.map((_, i) => i), out = [], cr = (a, b, c) => (P[b][0] - P[a][0]) * (P[c][1] - P[a][1]) - (P[b][1] - P[a][1]) * (P[c][0] - P[a][0]); let guard = 200;
    while (I.length > 3 && guard--) for (let k = 0; k < I.length; k++) { const a = I[(k + I.length - 1) % I.length], b = I[k], c = I[(k + 1) % I.length], w = cr(a, b, c); if (w < -1e-9) continue; if (w > 1e-9 && I.some((q) => q !== a && q !== b && q !== c && cr(a, b, q) > 1e-9 && cr(b, c, q) > 1e-9 && cr(c, a, q) > 1e-9)) continue; if (w > 1e-9) out.push([a, b, c]); I.splice(k, 1); break; }
    if (I.length === 3) out.push(I); return out;
  }
  // ribbon of width w along points, each with its normal
  const ribbon = (pts, ns, w, c) => { const g = G.empty(), N = pts.length - 1, s = pts.map((p, i) => V.mul(V.norm(V.cross(ns[i], V.sub(pts[Math.min(N, i + 1)], pts[Math.max(0, i - 1)]))), w / 2)); for (let i = 0; i < N; i++) q4(g, V.sub(pts[i], s[i]), V.add(pts[i], s[i]), V.add(pts[i + 1], s[i + 1]), V.sub(pts[i + 1], s[i + 1]), [ns[i], ns[i], ns[i + 1], ns[i + 1]], c); return g; };
  // line drawn on a ball: f(t) => direction
  const onBall = (r, f, n, w, c) => { const d = Array.from({ length: n + 1 }, (_, i) => V.norm(f(i / n))); return ribbon(d.map((q) => V.mul(q, r)), d, w, c); };

  // ---------- letters and numbers made of strokes, on a 4 x 6 grid ----------
  const O = '1030414536160501 10'.replace(' ', ''), FONT = { A: '002640 1232', B: '000636454433 03334241 413000 0333', C: '4536160501103041', D: '00062644422000', E: '40000646 0333', F: '000646 0333', G: '45361605011030414323', H: '0006 4046 0343', I: '2026 1030 1636', J: '4641301001', K: '0006 460340', L: '060040', M: '0006234640', N: '00064046', O, P: '00063645443303', Q: O + ' 2240', R: '00063645443303 2340', S: '453616050413334241301001', T: '2026 0646', U: '060110304146', V: '062046', W: '0610233046', X: '0046 0640', Y: '062346 2320', Z: '06460040', 0: O, 1: '152620 1030', 2: '05163645440040', 3: '0516364544334241301001 1333', 4: '30360242', 5: '46060333424130 301001', 6: '4536160501103041423303', 7: '064610', 8: '13040516364544334241301001021333', 9: '4313040516364541301001', '+': '1333 2224', '-': '1333', '!': '2622 2021' };
  function text(s, h, color, wt = 0.17) {
    const g = G.empty(), u = h / 6, w = h * wt; s = String(s); let x = (-(s.length * 5 - 1) / 2) * u;
    for (const ch of s) { for (const st of (FONT[ch.toUpperCase()] || '').split(' ')) for (let i = 0; i + 3 < st.length; i += 2) { const a = [x + st[i] * u, st[i + 1] * u], b = [x + st[i + 2] * u, st[i + 3] * u]; let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; dx *= w / 2 / l; dy *= w / 2 / l; const e = 0.7; q4(g, [a[0] - dx * e + dy, a[1] - dy * e - dx, 0], [b[0] + dx * e + dy, b[1] + dy * e - dx, 0], [b[0] + dx * e - dy, b[1] + dy * e + dx, 0], [a[0] - dx * e - dy, a[1] - dy * e + dx, 0], [0, 0, 1], color); } x += 5 * u; }
    return g;
  }

  // ---------- collects the parts of one prop ----------
  class Kit {
    constructor() { this.out = {}; this.m = null; this.any = false; }
    // f: finish, or 'col' for collision only
    o(f, g, m) { if (this.m) m = m ? M.mul2(this.m, m) : this.m; const t = this.out[f] || (this.out[f] = G.empty()); G.into(t, m ? G.xf(g, m) : g); return this; }
    at(m, fn) { const s = this.m; this.m = s ? M.mul2(s, m) : m; fn(); this.m = s; return this; }
    // bevelled box; x, z centre and y bottom. o: { r bevel, solid, rx, ry, rz (about the bottom centre) }
    box(f, w, h, d, x, y, z, c, o = {}) { let m = M.t(x, y, z); if (o.ry) m = M.mul2(m, M.ry(o.ry)); if (o.rx) m = M.mul2(m, M.rx(o.rx)); if (o.rz) m = M.mul2(m, M.rz(o.rz)); m = M.mul2(m, M.t(0, h / 2, 0)); if (f) this.o(f, o.r === 0 ? G.box(w, h, d, c) : rb(w, h, d, o.r || 0.12, c), m); if (o.solid) this.o('col', G.box(w, h, d, WHITE), m); return this; }
    wall(w, h, d, x, y, z, o = {}) { return this.box(null, w, h, d, x, y, z, WHITE, { ...o, solid: true }); }
    // round bar from a to b
    bar(f, a, b, r, c, seg = 8, o = {}) { const g = G.tube([a, b], o.r2 === undefined ? r : (t) => r + (o.r2 - r) * t, c, seg); this.o(f, g); if (o.solid) this.o('col', G.tube([a, b], r, c, 6)); return this; }
    done(kind) { const r = this.out; if (r.col && !r.col.p.length) delete r.col; if (kind) r.kind = kind; return r; }
    pass() { this.out.col = null; return this.out; }
  }
  const P = (MC.props = {}), names = [], store = {};
  const def = (name, fn) => { names.push(name); P[name] = (o = {}) => { const k = name + JSON.stringify(o); return store[k] || (store[k] = MC.dress ? MC.dress(name, fn(o)) : fn(o)); }; };
  // wood grain: long thin darker strokes on a level top
  const grain = (k, w, l, y, c, n = 5, x = 0, z = 0, f = 'matte') => { const R = MC.rng(Math.round(w * 31 + l * 7 + n)); for (let i = 0; i < n; i++) { const a = x + (((i + 0.5) / n - 0.5) * w * 0.92), L = l * (0.35 + R() * 0.45), b = z + (R() - 0.5) * (l - L) * 0.9, t = 0.05 + w * 0.006; k.o(f, flat([[-t, 0], [0, -L / 2], [t, 0], [0, L / 2]], c), M.mul(M.t(a, y + 0.02, b), M.rx(-H))); } };
  // curve that starts level, bends to angle th and goes on straight: x across, h up
  const curve = (x, h, th, n = 10) => { th = Math.min(Math.max(th, Math.atan((h / x) * 1.12)), 2 * Math.atan(h / x) * 0.98); const s = Math.sin(th), c = Math.cos(th), D = s * s - c * (1 - c), R = (x * s - c * h) / D, L = (s * h - (1 - c) * x) / D, o = []; for (let i = 0; i <= n; i++) { const a = (i / n) * th; o.push([R * Math.sin(a), R * (1 - Math.cos(a))]); } for (let i = 1; i <= 3; i++) o.push([R * s + (L * c * i) / 3, R * (1 - c) + (L * s * i) / 3]); return o; };
  // solid under a line of points [z, y] (z falling or rising), w wide across X, down to the ground
  function hill(pts, w, top, side) {
    const g = G.empty(), x = w / 2; G.into(g, skin(pts.map(([z, y]) => [[-x, y, z], [x, y, z]]), typeof top === 'function' ? (_, j) => top(j) : top, { closed: false, up: [0, 1, 0] }));
    for (const s of [-1, 1]) for (let i = 0; i < pts.length - 1; i++) { const [a, p] = pts[i], [b, q] = pts[i + 1]; q4(g, [s * x, 0, a], [s * x, 0, b], [s * x, q, b], [s * x, p, a], [s, 0, 0], side); }
    for (const [i, j] of [[0, 1], [pts.length - 1, pts.length - 2]]) { const [a, p] = pts[i]; if (p > 0.02) q4(g, [-x, 0, a], [x, 0, a], [x, p, a], [-x, p, a], [0, 0, Math.sign(a - pts[j][0])], side); }
    return g;
  }
  const FLOOR = M.rx(-H), ZtoX = M.ry(H); // FLOOR: lays a flat drawing on the ground, its top towards -Z

  // ==================== things to ride on ====================
  def('book', ({ w = 6, l = 9, t = 1.2, color = '#ff5a6e', trim } = {}) => {
    const k = new Kit(), c = Math.min(0.14, t * 0.2), d = dk(color, 0.3), tr = trim || lt(color, 0.6), e = 0.14, h = t - 2 * c;
    k.box('matte', w, c, l, 0, 0, 0, color, { r: c * 0.4 }).box('matte', w, c, l, 0, t - c, 0, color, { r: c * 0.4 });
    // rounded spine with bands
    const arc = (r) => { const s = []; for (let i = 0; i <= 5; i++) { const a = -H + (i / 5) * Math.PI; s.push([-w / 2 + 0.12 - Math.cos(a) * 0.12 * r, t / 2 + (Math.sin(a) * t * r) / 2]); } return s; }, spine = (z0, z1, r, col) => { const s = arc(r); k.o('matte', skin([z0, z1].map((z) => s.map((p) => [p[0], p[1], z])), col, { closed: false, up: [-1, 0, 0] })); };
    spine(-l / 2, l / 2, 1, d); for (const z of [-0.36, 0.36]) spine(l * z - 0.18, l * z + 0.18, 1.05, tr);
    const g = G.empty(), x1 = w / 2 - e, x0 = -w / 2 + 0.05, z = l / 2 - e; for (const [n, c2, y0, y1] of [[0, PAGE, c, t - c], ...(h > 0.35 ? [0.25, 0.5, 0.75].map((f, i) => [0.015, i === 1 ? '#efd9b4' : '#f7e6c6', c + h * f - 0.025, c + h * f + 0.025]) : [])]) { const X = x1 + n, Z = z + n; q4(g, [X, y0, -Z], [X, y0, Z], [X, y1, Z], [X, y1, -Z], [1, 0, 0], c2); for (const s of [-1, 1]) q4(g, [x0, y0, s * Z], [X, y0, s * Z], [X, y1, s * Z], [x0, y1, s * Z], [0, 0, s], c2); } k.o('matte', g);
    // cover picture: frame, label, star
    const y = t + 0.015, lay = (a, dy = 0) => k.o('matte', a, M.mul(M.t(0.15, y + dy, 0), FLOOR)); lay(rect(w * 0.72, l * 0.8, d)); lay(rect(w * 0.66, l * 0.76, color), 0.012); lay(flat(G.star(w * 0.2, w * 0.1), tr), 0.024); for (const [a, b] of [[0.27, 0.42], [0.21, 0.28], [-0.27, 0.36]]) k.o('matte', rect(w * b, l * 0.028, tr), M.mul(M.t(0.15, y + 0.024, -l * a), FLOOR));
    k.wall(w, t, l, 0, 0, 0); return k.done();
  });

  def('bookOpen', ({ w = 6, l = 9, h = 3, color = '#3aa0ff' } = {}) => {
    const k = new Kit(), n = 11, S = [], th = Math.atan2(h, w) * 1.25, half = 0.45, tr = lt(color, 0.55), d = dk(color, 0.3); // cover: gentle S from the ground to the spine
    for (let i = 0; i <= n; i++) { const t = i / n, e = t * t * (1.7 - 0.7 * t); S.push([-w + t * (w - half), 0.02 + (h - 0.02) * (0.62 * t + 0.38 * Math.min(1, e * 0.9 + 0.1 * t))]); }
    const line = [...S, ...S.slice().reverse().map(([a, y]) => [-a, y])], N = line.length;
    k.at(ZtoX, () => {
      k.o('matte', skin(line.map(([z, y]) => [[-l / 2, y, z], [l / 2, y, z]]), (_, j) => (j === n || j === n + 1 ? d : color), { closed: false, up: [0, 1, 0] }));
      // printed frame on each side
      for (const s of [-1, 1]) for (const [x0, x1, i0, i1, c] of [[-0.4, 0.4, 2, 10, tr], [-0.36, 0.36, 3, 9, color], [-0.2, 0.2, 5, 7, tr]]) { const seg = []; for (let i = i0; i <= i1; i++) { const p = S[i]; seg.push([[x0 * l, p[1] + 0.02 + (c === tr ? 0 : 0.012) + (i0 === 5 ? 0.02 : 0), s * p[0]], [x1 * l, p[1] + 0.02 + (c === tr ? 0 : 0.012) + (i0 === 5 ? 0.02 : 0), s * p[0]]]); } k.o('matte', skin(seg, c, { closed: false, up: [0, 1, 0] })); }
      // ends: cover edge, pages, and a dark hollow between them
      for (const s of [-1, 1]) for (const [x, y0, y1, c] of [[l / 2, 0, 0.1, d], [l / 2 - 0.02, 0.1, 0.62, PAGE], [l / 2 - 0.05, 0.28, 0.33, '#efd9b4'], [l / 2 - 0.05, 0.45, 0.5, '#efd9b4'], [l / 2 - 0.1, 0.6, 9, '#7a5a78']]) for (let i = 0; i < N - 1; i++) { const [a, p] = line[i], [b, q] = line[i + 1], f = (v, t) => Math.max(0, v - t), X = s * x + (y0 === 0.28 || y0 === 0.45 ? s * 0.04 : 0); q4(k.out.matte0 || (k.out.matte0 = G.empty()), [X, f(p, y0), a], [X, f(q, y0), b], [X, f(q, y1), b], [X, f(p, y1), a], [s, 0, 0], c); }
      k.o('matte', k.out.matte0); delete k.out.matte0; k.o('col', hill(line, l, WHITE, WHITE));
    });
    return k.done();
  });

  def('magazine', ({ w = 8.5, l = 11, color = '#ff6fb5' } = {}) => {
    const k = new Kit(), Q = [], n = 5; for (let j = 0; j <= n; j++) { const r = []; for (let i = 0; i <= n; i++) { const u = i / n, v = j / n, c = Math.max(0, u + (1 - v) - 1.45); r.push([(u - 0.5) * w - c * 0.6, 0.15 + c * c * 3.2, (v - 0.5) * l + c * 0.6]); } Q.push(r); }
    k.o('gloss', skin(Q, color, { closed: false, up: [0, 1, 0] })).box('matte', w - 0.1, 0.12, l - 0.1, 0, 0, 0, PAGE, { r: 0.03 });
    const L = (g, x, z, y = 0.17) => k.o('gloss', g, M.mul(M.t(x, y, z), FLOOR)); L(text('WOW', 1.7, WHITE), -0.6, -l * 0.27); L(flat(oval(2.1, 2.1, 14), '#ffd23a'), -0.4, l * 0.1); L(flat(G.star(1.5, 0.75), '#ff4d5e'), -0.4, l * 0.1, 0.185); for (const z of [0.33, 0.39]) L(rect(w * 0.5, 0.28, WHITE), -1.2, l * z);
    k.wall(w, 0.15, l, 0, 0, 0); return k.done();
  });

  const measure = (k, w, t, l, c, every, ticks, th) => {
    k.box('gloss', w, t, l, 0, 0, 0, c, { r: 0.04 }); const g = G.empty(), y = t + 0.012; const N = l * ticks; for (let i = 1; i < N; i++) { const z = l / 2 - i / ticks, L = i % ticks === 0 ? 0.42 : i % (ticks / 2) === 0 ? 0.28 : 0.17, e = i % ticks ? 0.018 : 0.028; q4(g, [w / 2 - 0.03, y, z - e], [w / 2 - 0.03, y, z + e], [w / 2 - 0.03 - L * w * 0.75, y, z + e], [w / 2 - 0.03 - L * w * 0.75, y, z - e], [0, 1, 0], INK); } k.o('gloss', g);
    for (let i = every; i < l; i += every) k.o('gloss', text(i, th, INK, 0.16), M.mul(M.t(-w * 0.12, y, l / 2 - i), M.ry(H), FLOOR, M.t(0, -th / 2 + 0.02, 0)));
    k.wall(w, t, l, 0, 0, 0);
  };
  def('ruler', ({ l = 12, color = '#ffd23a' } = {}) => { const k = new Kit(); measure(k, 1.3, 0.15, l, color, 1, 4, 0.42); k.o('gloss', flat(oval(0.13, 0.13, 10), dk(color, 0.5)), M.mul(M.t(-0.3, 0.165, -l / 2 + 0.35), FLOOR)); return k.done(); });
  def('yardstick', ({ l = 36, color = WOOD_L } = {}) => { const k = new Kit(); measure(k, 1.7, 0.25, l, color, 3, 2, 0.6); for (const s of [-1, 1]) k.box('metal', 1.74, 0.28, 0.5, 0, 0, s * (l / 2 - 0.24), '#ffcf5a', { r: 0.04 }); return k.done(); });

  def('skateboard', ({ color = '#ff4a7a', wheels = '#fff0c8', grip = '#4a3f8a' } = {}) => {
    const k = new Kit(), L = 15.5, W = 4, top = 4.2, th = 0.42, zs = [0, 5, 9.5, 11, 12.2, 13.4, 14.3, 15, 15.38, 15.5], st = [...zs.slice(1).reverse().map((z) => -z), ...zs];
    const yy = (z) => { const a = Math.abs(z) - 9.5; return top + (a > 0 ? 0.052 * a * a : 0); }, ww = (z) => { const a = Math.max(0, Math.abs(z) - 11.2) / 4.3; return W * Math.sqrt(Math.max(0, 1 - Math.pow(a, 2.4))) + 0.02; }, us = [-1, -0.72, 0, 0.72, 1];
    const row = (z, dy, m = 1) => us.map((u) => [u * ww(z) * m, yy(z) + 0.2 * Math.pow(Math.max(0, Math.abs(u) - 0.5) * 2, 2) * Math.min(1, ww(z) / W) + dy, z]);
    const T1 = st.map((z) => row(z, 0)), B1 = st.map((z) => row(z, -th)), open = { closed: false, up: [0, 1, 0] };
    k.o('matte', skin(T1, (i, j) => (j === 6 || j === 11 ? color : grip), open)); k.o('gloss', skin(B1, color, { closed: false, up: [0, -1, 0] }));
    // layered wooden edge
    for (const e of [0, 4]) for (const [a, b, c] of [[0, 0.3, WOOD_L], [0.3, 0.65, color], [0.65, 1, WOOD_L]]) k.o('matte', skin(st.map((z, j) => { const p = T1[j][e]; return [[p[0], p[1] - th * a, z], [p[0], p[1] - th * b, z]]; }), c, { closed: false, up: [e ? 1 : -1, 0, 0] }));
    k.o('col', skin(T1, WHITE, open)); k.o('col', skin(B1, WHITE, open)); for (const e of [0, 4]) k.o('col', skin(st.map((z, j) => { const p = T1[j][e]; return [p, [p[0], p[1] - th, z]]; }), WHITE, open));
    for (const s of [-1, 1]) {
      const z = s * 8; for (const x of [-0.8, 0.8]) for (const d of [-1.05, 1.05]) k.o('metal', bolt(0.22, 0.06, '#eef4ff'), M.t(x, top - 0.01, z + d));
      k.box('metal', 2.4, 0.3, 3, 0, 3.48, z, STEEL, { r: 0.06 }).box('metal', 1.5, 1.3, 1.5, 0, 2.2, z, STEEL, { r: 0.35 }).box('metal', 4.4, 0.75, 0.85, 0, 1.0, z, STEEL, { r: 0.25 }).box('gloss', 1.1, 0.4, 1.1, 0, 1.75, z, '#ffd23a', { r: 0.15 });
      for (const x of [-1, 1]) {
        k.o('gloss', spin([[0.36, 0.66], [0.72, 0.66], [1.05, 0.38], [1.05, -0.38], [0.72, -0.66], [0.36, -0.66]], wheels, 14), M.mul(M.t(x * 3.0, 1.06, z), M.rz(H))); k.o('metal', flat(oval(0.45, 0.45, 10), '#ffd23a'), M.mul(M.t(x * 3.6, 1.06, z), M.ry(x * H))); k.o('metal', bolt(0.2, 0.2, STEEL), M.mul(M.t(x * 3.6, 1.06, z), M.rz(-x * H)));
        k.o('col', G.cyl(1.05, 1.05, 1.3, WHITE, 10), M.mul(M.t(x * 3.0, 1.06, z), M.rz(H)));
      }
      k.wall(4.6, 2.9, 1.5, 0, 0.9, z);
    }
    return k.done();
  });

  const plank2 = (a, b) => (j) => (j % 2 ? a : b);
  def('miniRamp', ({ w = 8, h = 3.5, l = 6, color = '#2fb4f5' } = {}) => {
    const k = new Kit(), deck = Math.min(1.3, l * 0.22), q = curve(l - deck, h, Math.min(0.9, 2 * Math.atan(h / (l - deck)) * 0.72 + 0.12)).map(([a, y]) => [l / 2 - a, y]); q.push([-l / 2, h]); const n = q.length;
    k.o('matte', hill(q, w, (j) => (j === n - 2 ? WOOD_D : j % 2 ? WOOD : WOOD_L), color)); k.o('col', hill(q, w, WHITE, WHITE));
    // side edge line, coping, back frame, screws
    for (const s of [-1, 1]) { k.o('matte', skin(q.map(([z, y]) => [[s * (w / 2 + 0.02), y, z], [s * (w / 2 + 0.02), Math.max(0, y - 0.32), z]]), CREAM, { closed: false, up: [s, 0, 0] })); for (const j of [3, 6, 9]) k.o('metal', bolt(0.1, 0.03, '#8a90b8'), M.t(s * (w / 2 - 0.4), q[j][1], q[j][0])); }
    k.o('metal', G.tube([[-w / 2, h - 0.02, q[n - 2][0]], [w / 2, h - 0.02, q[n - 2][0]]], 0.13, STEEL, 8)); const B = M.mul(M.t(0, h / 2, -l / 2 - 0.02), M.ry(Math.PI)); k.o('matte', rect(w * 0.9, h * 0.8, dk(color, 0.3)), B); for (const a of [-1, 1]) k.o('matte', rect(Math.hypot(w * 0.88, h * 0.76), 0.35, WOOD_L, 0.02 + (a > 0 ? 0.01 : 0)), M.mul(B, M.rz(a * Math.atan2(h * 0.76, w * 0.88))));
    return k.done();
  });

  // w is the opening between the two edges; the decks (deck wide) lie outside it, so the whole thing is w + 2 deck wide
  def('halfPipe', ({ w = 16, h = 6, l = 30, deck = 3, color = '#ff6fb5' } = {}) => {
    const k = new Kit(), f = Math.max(0.6, w / 2 - h * 1.17), a = curve(w / 2 - f, h - 0.05, 1.04, 11).map(([x, y]) => [x + f, y + 0.05]); if (deck) a.push([w / 2 + deck, h]); const q = [...a.slice().reverse().map(([x, y]) => [-x, y]), ...a], n = q.length, e = deck ? 1 : 0;
    k.at(ZtoX, () => {
      k.o('matte', hill(q, l, (j) => (e && (j === 0 || j === n - 2) ? WOOD_D : j === n / 2 - 1 ? '#ffe3b0' : j % 2 ? WOOD : WOOD_L), color)); k.o('col', hill(q, l, WHITE, WHITE));
      for (const s of [-1, 1]) { k.o('matte', skin(q.map(([z, y]) => [[s * (l / 2 + 0.03), y, z], [s * (l / 2 + 0.03), Math.max(0, y - 0.4), z]]), CREAM, { closed: false, up: [s, 0, 0] })); k.o('metal', G.tube([[-l / 2, h - 0.02, s * (w / 2)], [l / 2, h - 0.02, s * (w / 2)]], 0.17, STEEL, 8)); for (let i = 0; i < 4; i++) k.o('matte', flat(G.star(0.95, 0.48), '#ffd23a'), M.mul(M.t((i - 1.5) * l * 0.24, h * 0.5, s * (w / 2 + deck + 0.03)), M.ry(s > 0 ? 0 : Math.PI))); }
      for (const s of [-1, 1]) for (const j of [3, 6, 9]) for (const x of [-0.47, 0, 0.47]) k.o('metal', bolt(0.11, 0.03, '#8a90b8'), M.mul(M.t(x * l, a[j][1], s * a[j][0]), M.rx(-s * Math.atan2(a[j + 1][1] - a[j - 1][1], a[j + 1][0] - a[j - 1][0]))));
    });
    return k.done();
  });

  // ---------- toy car track: 2.6 wide, floor 0.1 up, walls to 0.45 ----------
  const TRK = [[-1.3, 0], [1.3, 0], [1.3, 0.45], [1.16, 0.45], [1.16, 0.1], [-1.16, 0.1], [-1.16, 0.45], [-1.3, 0.45]];
  const track = (k, n, at, color, l) => {
    const d = dk(color, 0.2), hi = lt(color, 0.45); k.o('gloss', sweep(n, TRK, at, [d, color, hi, color, color, color, hi, color], color)); k.o('col', sweep(n, TRK, at, WHITE));
    const m = Math.max(2, Math.round(l / 2.4)); for (let i = 0; i < m; i++) { const a = ((i + 0.25) / m) * n, b = ((i + 0.75) / m) * n, R = []; for (let s = 0; s <= 2; s++) { const t = a + ((b - a) * s) / 2, i0 = Math.min(n - 1, Math.floor(t)), f = t - i0, p = (x) => V.add(V.mul(at(i0, x, 0.115), 1 - f), V.mul(at(i0 + 1, x, 0.115), f)); R.push([p(-0.13), p(0.13)]); } k.o('gloss', skin(R, WHITE, { closed: false, up: [0, 1, 0] })); }
  };
  def('trackStrip', ({ l = 24, color = '#ff8a2a' } = {}) => { const k = new Kit(); track(k, 1, (i, d, y) => [d, y, l / 2 - i * l], color, l); return k.done(); });
  // starts at the origin heading -Z and bends right (+X) for deg > 0, left for deg < 0. The result also carries end: { x, z, h } (h = heading there)
  def('trackCurve', ({ r = 12, deg = 90, bank = 15, color = '#ff8a2a' } = {}) => {
    const k = new Kit(), s = Math.sign(deg) || 1, A = (Math.abs(deg) * Math.PI) / 180, n = Math.max(4, Math.ceil(A * 7.7)), tb = Math.tan((bank * Math.PI) / 180);
    track(k, n, (i, d, y) => { const a = (i / n) * A, e = MC.smooth((Math.min(i, n - i) / n) * 3.5), D = s * -d, q = r + D, rise = (D + 1.3) * tb * e; return [s * (r - q * Math.cos(a)), y < 0.001 ? 0 : y + rise, -q * Math.sin(a)]; }, color, A * r);
    const o = k.done(); o.end = { x: s * (r - r * Math.cos(A)), z: -r * Math.sin(A), h: s * A }; return o;
  });
  // extra: climbs smoothly from the ground at +Z to height h at -Z, on trestles
  def('trackRamp', ({ l = 24, h = 8, color = '#ff8a2a', legs = true } = {}) => {
    const k = new Kit(), n = 14, f = (t) => h * MC.smooth(t); track(k, n, (i, d, y) => [d, y + f(i / n), l / 2 - (i / n) * l], color, l);
    if (legs) for (let i = Math.ceil(n * 0.4); i <= n; i += 4) { const t = (i - 0.4) / n, z = l / 2 - t * l, y = f(t); for (const s of [-1, 1]) k.box('gloss', 0.35, y - 0.05, 0.5, s * 0.9, 0, z, '#2fb4f5', { r: 0.08, solid: true }); if (y > 1.4) k.box('gloss', 1.8, 0.4, 0.3, 0, y * 0.5, z, '#ffd23a', { r: 0.08 }); }
    return k.done();
  });
  // extra: a stand h high to hold up a track
  def('trackPier', ({ h = 8, color = '#2fb4f5' } = {}) => { const k = new Kit(); k.box('gloss', 3.2, 0.35, 2, 0, 0, 0, '#ffd23a', { r: 0.1, solid: true }); for (const s of [-1, 1]) k.box('gloss', 0.45, h - 0.65, 0.6, s * 0.95, 0.3, 0, color, { r: 0.1, solid: true }); for (let y = 2.4; y < h - 1.5; y += 3) k.box('gloss', 1.6, 0.35, 0.35, 0, y, 0, '#ffd23a', { r: 0.08 }); k.box('gloss', 2.7, 0.35, 1.2, 0, h - 0.37, 0, '#ffd23a', { r: 0.1, solid: true }); return k.done(); });
  // extra: a wooden plank
  def('plank', ({ w = 4, l = 24, t = 0.6, color = WOOD } = {}) => { const k = new Kit(); k.box('matte', w, t, l, 0, 0, 0, color, { r: Math.min(0.12, t * 0.3), solid: true }); grain(k, w, l, t, dk(color, 0.16), Math.max(3, Math.round(w))); for (const s of [-1, 1]) { for (const x of [-1, 1]) k.o('metal', bolt(0.13, 0.03, '#8a90b8'), M.t(x * w * 0.36, t, s * (l / 2 - 0.7))); for (const f of [0.28, 0.72]) k.o('matte', rect(w * 0.86, t * 0.1, dk(color, 0.22)), M.mul(M.t(0, t * f, s * (l / 2 + 0.012)), M.ry(s > 0 ? 0 : Math.PI))); } return k.done(); });

  // ==================== boxes and tubes ====================
  def('paperTube', ({ l = 11, r = 2.1, color = KRAFT } = {}) => {
    const k = new Kit(), t = 0.1, n = 20, in_ = r - t, A = M.mul(M.t(0, r, 0), M.rx(H)), d = dk(color, 0.12), m = Math.max(4, Math.round(l / 1.6)), pt = (q, i, z) => { const a = (i / n) * T - H; return [Math.cos(a) * q, Math.max(0, r + Math.sin(a) * q), z]; };
    // seam winds round the outside as a paler stripe
    const ring = (q, z, tw = 0) => Array.from({ length: n }, (_, i) => pt(q, i + tw, z)); k.o('matte', skin(Array.from({ length: m + 1 }, (_, j) => ring(r, (j / m - 0.5) * l)), (i, j) => (((i + j * 2) % n) < 2 ? lt(color, 0.35) : color))); const I = skin([ring(in_, -l / 2), ring(in_, l / 2)], d); for (let i = 0; i < I.n.length; i++) I.n[i] *= -1; k.o('matte', I);
    for (const s of [-1, 1]) { const g = G.empty(); for (let i = 0; i < n; i++) q4(g, pt(r, i, (s * l) / 2), pt(r, i + 1, (s * l) / 2), pt(in_, i + 1, (s * l) / 2), pt(in_, i, (s * l) / 2), [0, 0, s], lt(color, 0.5)); k.o('matte', g); k.o('col', g); }
    k.o('col', skin([ring(r, -l / 2), ring(r, l / 2)], WHITE)); k.o('col', I); return k.done();
  });
  def('tape', ({ r = 2, w = 1, hole = r * 0.6, color = '#ffd23a' } = {}) => {
    const k = new Kit(), n = r > 4 ? 28 : 20, A = M.mul(M.t(0, r, 0), M.rz(H)), h = w / 2, c = hole + (r - hole) * 0.22, S = [[c, h], [r - 0.08, h], [r - 0.08, h], [r, h - 0.08], [r, h - 0.08], [r, 0.08 - h], [r, 0.08 - h], [r - 0.08, -h], [r - 0.08, -h], [c, -h]];
    k.o('gloss', spin(S, (i, j) => (j < 2 || j > 7 ? lt(color, 0.35) : color), n), A); k.o('matte', spin([[hole, h + 0.03], [c, h + 0.03], [c, h + 0.03], [c, -h - 0.03], [c, -h - 0.03], [hole, -h - 0.03], [hole, -h - 0.03], [hole, h + 0.03]], KRAFT, n), A); k.box('gloss', w, 0.07, r * 0.5, 0, r * 2 - 0.02, r * 0.05, lt(color, 0.2), { r: 0.02, rx: -0.2 });
    k.o('col', spin([[hole, h], [r, h], [r, h], [r, -h], [r, -h], [hole, -h], [hole, -h], [hole, h]], WHITE, n), A); return k.done();
  });
  // open: 'top' | 'end' (front, -Z) | 'both' (a tunnel along Z) | 'none' (taped shut)
  def('cardBox', ({ w = 14, h = 10, l = 18, open = 'top', color = KRAFT, print = true } = {}) => {
    const k = new Kit(), t = 0.2, d = dk(color, 0.14), e = lt(color, 0.4), top = open === 'top', X = w / 2, Z = l / 2, wall = (a, b, c, x, y, z, o = {}) => k.box('matte', a, b, c, x, y, z, color, { r: 0.05, solid: true, ...o });
    k.box('matte', w - 0.1, 0.08, l - 0.02, 0, 0, 0, d, { r: 0.02 }).wall(w, 0.08, l, 0, 0, 0); for (const s of [-1, 1]) wall(t, h, l, s * (X - t / 2), 0, 0); const front = top || open === 'none', back = front || open === 'end';
    if (front) wall(w - 2 * t, h, t, 0, 0, -Z + t / 2); if (back) wall(w - 2 * t, h, t, 0, 0, Z - t / 2);
    if (!top) { wall(w - 2 * t, t, l, 0, h - t, 0); k.box('gloss', Math.min(2, w * 0.2), 0.04, l + 0.02, 0, h - 0.015, 0, '#ffe7a8', { r: 0.01 }); if (back) k.box('gloss', Math.min(2, w * 0.2), h * 0.3, 0.04, 0, h * 0.7, Z + 0.01, '#ffe7a8', { r: 0.01 }); if (front) k.box('gloss', Math.min(2, w * 0.2), h * 0.3, 0.04, 0, h * 0.7, -Z - 0.01, '#ffe7a8', { r: 0.01 }); }
    // flaps with a fold line; those at open ends lie on the ground as a small ramp
    if (top) { const f = Math.min(w, l) * 0.42; for (const s of [-1, 1]) { k.at(M.mul(M.t(s * (X - t / 2), h - 0.05, 0), M.rz(s * (s < 0 ? -2.25 : -2.0) * 1)), () => wall(t, f, l - 0.3, 0, 0, 0)); k.at(M.mul(M.t(0, h - 0.05, s * (Z - t / 2)), M.rx(s * (s < 0 ? 2.1 : 1.8))), () => wall(w - 0.3, f, t, 0, 0, 0)); } }
    for (const s of [-1, 1]) if ((s < 0 && (open === 'end' || open === 'both')) || (s > 0 && open === 'both')) {
      const f = Math.min(w, h) * 0.45, rm = [[s * Z, 0.08], [s * (Z + f), 0.015]]; k.o('matte', skin(rm.map(([z, y]) => [[-X + 0.25, y, z], [X - 0.25, y, z]]), e, { closed: false, up: [0, 1, 0] })); k.o('col', skin(rm.map(([z, y]) => [[-X + 0.25, y, z], [X - 0.25, y, z]]), e, { closed: false, up: [0, 1, 0] }));
      for (const q of [-1, 1]) k.at(M.mul(M.t(q * (X - t / 2), 0, s * Z), M.ry(s * q * 0.62)), () => wall(t, h - 0.3, f, 0, 0.1, (s * f) / 2)); k.at(M.mul(M.t(0, h - t, s * Z), M.rx(-s * 0.5)), () => k.box('matte', w - 0.4, t, f, 0, 0, (s * f) / 2, color, { r: 0.05, solid: true }));
    }
    // printed marks: arrows up, a heart; corrugated edge
    if (print) for (const s of [-1, 1]) { const u = Math.min(h, l) * 0.12, A = [[-0.35, 0], [0.35, 0], [0.35, 1.1], [0.9, 1.1], [0, 2.2], [-0.9, 1.1], [-0.35, 1.1]]; k.at(M.mul(M.t(s * (X + 0.02), h * 0.3, 0), M.ry(s * H)), () => { for (const x of [-1.3, 1.3]) { k.o('matte', rect(u * 0.7, u * 1.15, '#a8593a'), M.t(x * u - l * 0.2, u * 0.55, 0)); k.o('matte', flat([[-0.95 * u, u * 1.1], [0.95 * u, u * 1.1], [0, 2.3 * u]], '#a8593a'), M.t(x * u - l * 0.2, 0, 0)); } k.o('matte', rect(u * 4.4, u * 0.22, '#a8593a'), M.t(-l * 0.2, -u * 0.4, 0)); k.o('matte', flat(sc(HEART, u * 1.05), '#ff4d5e'), M.t(l * 0.24, u * 0.9, 0)); }); }
    return k.done();
  });
  // lid: 'on' | 'beside' (leaning on the +X side) | 'off'
  def('shoeBox', ({ color = '#ff8a3a', lid = 'on', w = 7.5, h = 4.5, l = 13 } = {}) => {
    const k = new Kit(), c2 = lt(color, 0.15), d = dk(color, 0.2), cap = () => { k.box('matte', w, 0.12, l, 0, 1.15, 0, d, { r: 0.04 }); for (const s of [-1, 1]) k.box('matte', 0.12, 1.2, l, s * (w / 2 - 0.06), 0, 0, d, { r: 0.04 }).box('matte', w - 0.2, 1.2, 0.12, 0, 0, s * (l / 2 - 0.06), d, { r: 0.04 }); k.o('matte', flat(G.star(1.7, 0.85), '#ffd23a'), M.mul(M.t(0, 1.285, 0), FLOOR)); };
    if (lid === 'on') { k.box('matte', w - 0.3, h - 0.2, l - 0.3, 0, 0, 0, c2, { r: 0.08 }); k.at(M.t(0, h - 1.27, 0), cap); k.wall(w, h, l, 0, 0, 0); }
    else { const t = 0.14, W = w - 0.3, L = l - 0.3; k.box('matte', W, 0.08, L, 0, 0, 0, d, { r: 0.02, solid: true }); for (const s of [-1, 1]) k.box('matte', t, h, L, (s * (W - t)) / 2, 0, 0, c2, { r: 0.05, solid: true }).box('matte', W - 0.2, h, t, 0, 0, (s * (L - t)) / 2, c2, { r: 0.05, solid: true }); if (lid === 'beside') k.at(M.mul(M.t(w / 2 + 2.45, 0.02, 0), M.rz(1.13)), () => { k.at(M.t(w / 2, 0, 0), () => { cap(); k.wall(w, 1.25, l, 0, 0, 0); }); }); }
    for (const s of [-1, 1]) { k.at(M.mul(M.t(0, 1.6, s * (l / 2 - 0.13)), M.ry(s > 0 ? 0 : Math.PI)), () => { k.o('matte', rect(3.4, 1.8, WHITE)); k.o('matte', text('SIZE 7', 0.55, INK), M.t(0, 0.15, 0.015)); k.o('matte', rect(2.6, 0.16, color, 0.015), M.t(0, -0.45, 0)); }); }
    return k.done();
  });
  def('cereal', ({ color = '#ffb21a', name = 'CRUNCH' } = {}) => {
    const k = new Kit(), d = dk(color, 0.3); k.box('matte', 8, 12, 2.5, 0, 0, 0, color, { r: 0.1 }); k.wall(8, 12, 2.5, 0, 0, 0); k.box('matte', 7.8, 0.06, 0.7, 0, 11.98, 0.2, d, { r: 0.01 });
    for (const s of [-1, 1]) k.at(M.mul(M.t(0, 0, s * 1.26), M.ry(s > 0 ? 0 : Math.PI)), () => {
      const rays = Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * T, r = i % 2 ? 2.7 : 3.5; return [Math.cos(a) * r, 4.6 + Math.sin(a) * r]; }); k.o('matte', flat(rays, lt(color, 0.6))); k.o('matte', flat(oval(2.5, 1.7, 12, 0.5, 0.5).map((p) => [p[0], p[1] + 4.6]), '#2fb4f5', 0.02)); k.o('matte', flat(oval(2.5, 0.5, 14).map((p) => [p[0], p[1] + 4.6]), WHITE, 0.03)); for (const [x, y, c] of [[-1.4, 4.8, 0], [-0.5, 5.15, 1], [0.5, 4.75, 3], [1.4, 5, 6], [0, 6.1, 5], [1.1, 6.4, 0], [-0.9, 6.7, 3]]) k.o('matte', G.xf(ribbonRing(0.42, 0.2, CANDY[c]), M.t(x, y, 0.04)));
      k.o('matte', rect(7.6, 2.4, '#ff4d5e', 0.02), M.t(0, 9.6, 0)); k.o('matte', text(name.slice(0, 7), Math.min(1.7, 9.4 / name.length + 0.05), WHITE, 0.2), M.t(0, 8.8, 0.04)); k.o('matte', rect(4, 0.5, d, 0.02), M.t(0, 1.1, 0));
    });
    for (const s of [-1, 1]) k.at(M.mul(M.t(s * 4.01, 0, 0), M.ry(s * H)), () => { k.o('matte', rect(1.7, 6, WHITE), M.t(0, 5, 0)); for (let i = 0; i < 6; i++) k.o('matte', rect(1.3, i ? 0.12 : 0.4, INK, 0.01), M.t(0, 7.4 - i * 0.85, 0)); });
    return k.done();
  });
  function ribbonRing(R, w, c, n = 10) { const g = G.empty(); for (let i = 0; i < n; i++) { const p = (j, r) => [Math.cos((j / n) * T) * r, Math.sin((j / n) * T) * r, 0]; q4(g, p(i, R - w), p(i + 1, R - w), p(i + 1, R), p(i, R), [0, 0, 1], c); } return g; }

  // ==================== furniture ====================
  const knob = (k, x, y, z, c, r = 0.75) => k.o('gloss', spin([[0, r * 1.15], [r * 0.7, r * 1.05], [r, r * 0.65], [r * 0.75, r * 0.3], [r * 0.35, 0]], c, 8), M.mul(M.t(x, y, z), M.rx(-H)));
  // one drawer: front face at z = zf (towards -Z) when shut; pull = inches pulled out. Filled with folded clothes up to just under the rim
  const drawer = (k, x, y, zf, w, h, deep, pull, c, kc, seed = 1) => {
    const z = zf - pull; k.box('matte', w, h, 0.9, x, y, z + 0.25, c, { r: 0.18 }); k.box('matte', w - 2, h - 1.8, 0.1, x, y + 0.9, z - 0.21, lt(c, 0.35), { r: 0.05 }); for (const s of w > 20 ? [-0.25, 0.25] : [0]) knob(k, x + s * w, y + h / 2, z - 0.24, kc);
    if (pull > 0.5) {
      const L = Math.min(pull + 0.6, deep), W = w - 1, hh = h - 1.2, zc = z + 0.6 + L / 2; for (const s of [-1, 1]) k.box('matte', 0.5, hh, L, x + s * (W / 2 - 0.25), y + 0.3, zc, WOOD_L, { r: 0 }); k.box('matte', W, 0.4, L, x, y + 0.2, zc, WOOD, { r: 0 });
      const n = Math.max(1, Math.round(W / 11)), cw = (W - 1) / n; for (let i = 0; i < n; i++) { const cc = CANDY[(i * 3 + seed * 2) % 8], X = x - (W - 1) / 2 + (i + 0.5) * cw; k.box('matte', cw - 0.1, hh * 0.52, L, X, y + 0.18 + hh * 0.48, zc, cc, { r: 0.45 }); }
      k.wall(w, h, 0.9, x, y, z + 0.25); k.wall(W, hh, L, x, y + 0.2, zc);
    }
  };
  const foot = (k, h, w, d, t, c, r = 0.35) => { for (const x of [-1, 1]) for (const z of [-1, 1]) k.box('matte', t, h, t, x * (w / 2 - t / 2 - 0.3), 0, z * (d / 2 - t / 2 - 0.3), c, { r, solid: true }); };

  // open: inches each drawer is pulled out, from the bottom one up. Drawers are as high as (h - 4) / their number
  def('dresser', ({ w = 36, h = 34, d = 18, open = [13, 9, 5, 0], color = '#ffe3bd', front = '#5cc8f5', knobs = '#ffd23a' } = {}) => {
    const k = new Kit(), n = open.length, b = 2.6, H1 = (h - b - 1.6) / n; foot(k, b, w, d, 2.6, WOOD_D); k.box('matte', w - 1, h - b - 1.3, d - 1, 0, b, 0.3, color, { r: 0.3 }); k.box('matte', w, 1.4, d, 0, h - 1.4, 0, WOOD, { r: 0.35 }); grain(k, w, d, h, WOOD_D, 5);
    for (let i = 0; i < n; i++) drawer(k, 0, b + 0.25 + i * H1, -d / 2 + 0.4, w - 2.4, H1 - 0.35, d - 2, open[i], i % 2 ? lt(front, 0.3) : front, knobs, i);
    k.wall(w - 1, h - b - 1.2, d - 0.6, 0, b, 0); k.wall(w, 1.4, d, 0, h - 1.4, 0); return k.done();
  });
  def('nightstand', ({ w = 18, h = 22, d = 16, open = [0, 6], color = WOOD_L, front = '#ff8fc4', knobs = '#ffd23a' } = {}) => {
    const k = new Kit(), n = open.length, b = 5, H1 = (h - b - 1.5) / n; foot(k, b, w, d, 1.8, WOOD_D); k.box('matte', w - 1, h - b - 1.2, d - 1, 0, b, 0.3, color, { r: 0.3 }); k.box('matte', w, 1.3, d, 0, h - 1.3, 0, WOOD, { r: 0.35 }); grain(k, w, d, h, WOOD_D, 4);
    for (let i = 0; i < n; i++) drawer(k, 0, b + 0.2 + i * H1, -d / 2 + 0.4, w - 2, H1 - 0.35, d - 2, open[i], front, knobs, i + 2); k.wall(w - 1, h - b - 1.1, d - 0.6, 0, b, 0); k.wall(w, 1.3, d, 0, h - 1.3, 0); return k.done();
  });
  def('desk', ({ w = 48, d = 24, h = 29, color = WOOD, side = '#fff0d6', front = '#35c4b5', open = [0, 0, 0] } = {}) => {
    const k = new Kit(), dw = Math.min(15, w * 0.32), x = w / 2 - dw / 2 - 1, b = 2, n = open.length, H1 = (h - 1.5 - b) / n; k.box('matte', w, 1.5, d, 0, h - 1.5, 0, color, { r: 0.45, solid: true }); grain(k, w * 0.94, d, h, dk(color, 0.16), 9);
    for (const z of [-1, 1]) k.box('matte', 2.2, h - 1.4, 2.2, -w / 2 + 2, 0, z * (d / 2 - 2), side, { r: 0.4, solid: true }); k.box('matte', 1.2, 2.4, d - 6, -w / 2 + 2, h - 4, 0, side, { r: 0.2 }).box('matte', w - dw - 4, 9, 0.7, -dw / 2, h - 10.4, d / 2 - 2, side, { r: 0.2, solid: true });
    k.box('matte', dw, h - 1.5 - b, d - 2, x, b, 0.2, side, { r: 0.3, solid: true }); for (const q of [-1, 1]) for (const z of [-1, 1]) k.box('matte', 1.4, b + 0.1, 1.4, x + q * (dw / 2 - 1), 0, z * (d / 2 - 2.2), WOOD_D, { r: 0.2, solid: true });
    for (let i = 0; i < n; i++) drawer(k, x, b + 0.3 + i * H1, -d / 2 + 1, dw - 1, H1 - 0.4, d - 3, open[i], front, '#ffd23a', i); return k.done();
  });
  def('bookshelf', ({ w = 36, h = 62, d = 11, shelves = 5, color = '#fff0d6', back = '#5cc8f5', fill = 0.75, seed = 1 } = {}) => {
    // books stand at the back, so each shelf keeps a ledge about 4 wide in front of them
    const k = new Kit(), R = MC.rng(seed * 97 + 5), b = 2.5, H1 = (h - b - 1) / shelves, X = w / 2; for (const s of [-1, 1]) k.box('matte', 1.2, h, d, s * (X - 0.6), 0, 0, color, { r: 0.25, solid: true }); k.box('matte', w - 2, h - 1, 0.5, 0, 0.5, d / 2 - 0.3, back, { r: 0.05 }); k.wall(w, h, 0.5, 0, 0, d / 2 - 0.25); k.box('matte', w - 2.2, b, 1, 0, 0, -d / 2 + 1.2, color, { r: 0.1, solid: true });
    for (let i = 0; i <= shelves; i++) k.box('matte', w - (i === shelves ? 0 : 2.2), 1, d - 0.1, 0, i === shelves ? h - 1 : b + i * H1, 0, color, { r: 0.2, solid: true });
    const put1 = (g, bw, bh, bd, x, y, z, c, lying) => { const f = z - bd / 2, a = x - bw / 2, e = x + bw / 2, B = z + bd / 2, y1 = y + bh; q4(g, [a, y, f], [e, y, f], [e, y1, f], [a, y1, f], [[-0.5, 0, -1], [0.5, 0, -1], [0.5, 0, -1], [-0.5, 0, -1]].map(V.norm), c); if (bh < H1 - 1.6) q4(g, [a + 0.12, y1 - 0.12, f + 0.12], [e - 0.12, y1 - 0.12, f + 0.12], [e - 0.12, y1 - 0.12, B], [a + 0.12, y1 - 0.12, B], [0, 1, 0], lying ? c : PAGE); for (const s of [a, e]) q4(g, [s, y, f], [s, y, B], [s, y1, B], [s, y1, f], [s === a ? -1 : 1, 0, 0], c);
      const tr = lt(c, 0.65); if (lying) q4(g, [x - bw * 0.3, y + bh * 0.2, f - 0.03], [x + bw * 0.3, y + bh * 0.2, f - 0.03], [x + bw * 0.3, y + bh * 0.8, f - 0.03], [x - bw * 0.3, y + bh * 0.8, f - 0.03], [0, 0, -1], tr); else for (const [u, v] of [[0.12, 0.2], [0.74, 0.86]]) q4(g, [a, y + bh * u, f - 0.03], [e, y + bh * u, f - 0.03], [e, y + bh * v, f - 0.03], [a, y + bh * v, f - 0.03], [0, 0, -1], tr); };
    const g = G.empty(), z1 = d / 2 - 0.6; for (let i = 0; i < shelves; i++) { const y = b + 1 + i * H1, room = H1 - 1; let x = -X + 1.4; const end = X - 1.4; let run = null; const flush = (e) => { if (run) k.wall(e - run.x, run.h, 6.2, (e + run.x) / 2, y, z1 - 3.1); run = null; };
      while (x < end - 0.9) { const q = R(), c = CANDY[Math.floor(R() * 8)]; if (q > fill) { flush(x); const gap = 3.5 + R() * 4; if (R() < 0.5 && x + 7 < end) { let yy = y; const m = 2 + Math.floor(R() * 2); for (let j = 0; j < m; j++) { const t = 0.9 + R() * 0.6; put1(g, 7 - j * 0.5, t, 6, x + 3.6, yy, z1 - 3, CANDY[Math.floor(R() * 8)], true); yy += t; } k.wall(7, yy - y, 6, x + 3.6, y, z1 - 3); x += 7.4; } else x += gap; continue; }
        const m = 3 + Math.floor(R() * 4); for (let j = 0; j < m && x < end - 1; j++) { const t = Math.min(end - x, 0.85 + R() * 1.1), bh = room * (0.62 + R() * 0.26); if (!run) run = { x, h: room * 0.75 }; put1(g, t - 0.04, bh, 5.6 + R() * 0.6, x + t / 2, y, z1 - 3, j % 3 === 2 ? c : CANDY[Math.floor(R() * 8)]); x += t; } } flush(x); }
    k.o('matte', g); return k.done();
  });

  def('chair', ({ color = '#ff7a4d', w = 16, h = 18, back = 36, cushion = '' } = {}) => {
    const k = new Kit(), X = w / 2 - 1.1, d = dk(color, 0.14); k.box('matte', w, 1.2, w, 0, h - 1.2, 0, color, { r: 0.4, solid: true }); if (cushion) { k.o('matte', blob(w - 1.5, 2, w - 1.5, cushion, 16, 6, 0.45), M.t(0, h + 0.3, 0)); k.wall(w - 2.2, 1.2, w - 2.2, 0, h, 0); }
    for (const x of [-1, 1]) { k.bar('matte', [x * X, h - 1, -X], [x * (X + 0.2), 0, -X - 0.2], 0.95, d, 8, { r2: 0.65, solid: true }); k.bar('matte', [x * X, h - 1, X], [x * (X + 0.2), 0, X + 0.5], 0.95, d, 8, { r2: 0.65, solid: true }); k.bar('matte', [x * X, h - 0.6, X], [x * X, back - 1.4, X + 1], 0.8, d, 8, { solid: true }); k.box('matte', 0.8, 1.1, w - 2, x * X, h * 0.32, 0.1, color, { r: 0.2, solid: true }); k.box('matte', 1, 1.6, w - 3, x * X, h - 2.7, 0, d, { r: 0.2 }); }
    k.box('matte', w - 2, 1.1, 0.8, 0, h * 0.45, -X, color, { r: 0.2, solid: true }); for (const z of [-1, 1]) k.box('matte', w - 3, 1.6, 1, 0, h - 2.7, z * X, d, { r: 0.2 });
    k.box('matte', w, 4, 1.3, 0, back - 4, X + 1, color, { r: 0.6, rx: 0.06, solid: true }); for (const x of [-0.27, 0, 0.27]) k.box('matte', 1.9, back - h - 3, 0.6, x * w, h - 0.4, X + 0.05, color, { r: 0.2, rx: 0.055, solid: true }); return k.done();
  });
  def('stool', ({ color = '#4fcf8a', r = 6, h = 12 } = {}) => {
    const k = new Kit(), t = 1.3; k.o('matte', puck(r, t, 0.35, color, 20), M.t(0, h - t, 0)); k.o('matte', flat(oval(r * 0.72, r * 0.72, 16), lt(color, 0.4)), M.mul(M.t(0, h + 0.02, 0), FLOOR)); k.o('col', G.cyl(r, r, t, WHITE, 16), M.t(0, h - t / 2, 0));
    for (let i = 0; i < 4; i++) { const a = (i + 0.5) * H, c = Math.cos(a), s = Math.sin(a), q = 0.38; k.bar('matte', [c * r * 0.6, h - t + 0.1, s * r * 0.6], [c * r * 0.88, 0, s * r * 0.88], 0.62, WOOD_L, 8, { r2: 0.42, solid: true }); const b = a + H, R1 = r * (0.88 - 0.28 * q), y = h * q; k.bar('matte', [c * R1, y, s * R1], [Math.cos(b) * R1, y, Math.sin(b) * R1], 0.3, WOOD, 6, { solid: true }); } return k.done();
  });
  def('deskChair', ({ color = '#2fb4f5', base = '#4b4a86' } = {}) => {
    const k = new Kit(); for (let i = 0; i < 5; i++) { const a = -H + (i / 5) * T, c = Math.cos(a), s = Math.sin(a); k.bar('gloss', [c * 1.2, 4, s * 1.2], [c * 10, 2.7, s * 10], 1, base, 6, { r2: 0.6, solid: true }); k.o('gloss', puck(1.2, 1.5, 0.2, WHITE, 10), M.mul(M.t(c * 10, 1.2, s * 10), M.ry(-a + 0.5), M.rz(H), M.t(0, -0.75, 0))); k.wall(1.7, 2.4, 2.2, c * 10, 0, s * 10); }
    k.o('gloss', puck(1.9, 1.8, 0.3, base, 12), M.t(0, 3, 0)); k.o('metal', G.cyl(0.9, 1.1, 11, STEEL, 10, false), M.t(0, 9.5, 0)); k.wall(2.2, 12, 2.2, 0, 3, 0); k.box('gloss', 9, 0.8, 9, 0, 14.4, 0, base, { r: 0.3 });
    k.o('matte', blob(19, 3.6, 18, color, 16, 8, 0.42), M.t(0, 16.4, 0)); k.o('col', G.box(17.5, 3, 16.5, WHITE), M.t(0, 16.5, 0)); k.box('gloss', 2.4, 10, 0.8, 0, 15.5, 9.7, base, { r: 0.3, rx: 0.1, solid: true }).box('gloss', 2.4, 0.8, 5, 0, 14.9, 7.6, base, { r: 0.3 }); k.at(M.mul(M.t(0, 20.5, 9.6), M.rx(0.12)), () => { k.o('matte', blob(16.5, 17, 3, color, 16, 8, 0.45), M.t(0, 8.7, 0)); k.o('matte', blob(9, 3, 0.8, lt(color, 0.45), 10, 6, 0.6), M.t(0, 11, -1.4)); k.wall(15, 16, 2.4, 0, 0.6, 0); }); return k.done();
  });
  def('bed', ({ w = 42, l = 78, h = 22, blanket = '#4f9dff', blanket2 = '#ffd23a', wood = WOOD, pillow = WHITE, gap = 10 } = {}) => {
    const k = new Kit(), Z = l / 2, X = w / 2, d = dk(wood, 0.18); // headboard at +Z
    for (const x of [-1, 1]) { for (const [z, top] of [[1, 41], [-1, h - 1]]) { k.box('matte', 2.8, top, 2.8, x * (X + 0.2), 0, z * (Z - 1.4), d, { r: 0.5, solid: true }); k.o('matte', blob(3.4, 3, 3.4, wood, 10, 6), M.t(x * (X + 0.2), top + 0.6, z * (Z - 1.4))); } k.box('matte', 1.4, 4.4, l - 4, x * (X - 0.7), gap, 0, wood, { r: 0.3 }); }
    const arch = [[-X, gap], [X, gap], [X, 34], ...Array.from({ length: 7 }, (_, i) => { const a = ((i + 0.5) / 7) * Math.PI; return [Math.cos(a) * X * 0.96, 34 + Math.sin(a) * 6.5]; }), [-X, 34]]; k.o('matte', slab(arch, 1.6, wood, d), M.t(0, 0, Z - 1.4)); k.o('matte', flat(sc(HEART, 4.2, 0, 34), lt(wood, 0.45), -0), M.mul(M.t(0, 0, Z - 2.23), M.ry(Math.PI))); k.wall(w, 29, 1.6, 0, gap, Z - 1.4); k.box('matte', w, h - 3 - gap, 1.4, 0, gap, -Z + 1.4, wood, { r: 0.4 });
    for (let i = 0; i < 6; i++) k.box('matte', w - 3, 0.7, 4, 0, gap + 0.2, -Z + 8 + (i * (l - 16)) / 5, WOOD_L, { r: 0.1 });
    k.box('matte', w - 1.4, h - gap - 1.6, l - 5, 0, gap + 1.4, 0, '#fff7ea', { r: 1 });
    // patchwork blanket hanging over both sides and the foot, with the sheet turned back at the pillow
    const zs = [], n = 8, z0 = -Z + 2.6, z1 = Z - 22; for (let j = 0; j <= n; j++) zs.push(z0 + ((z1 - z0) * j) / n); const prof = (hem) => [[-X - 1.1, 11 + hem], [-X - 0.9, h - 1.2], [-X + 0.9, h + 0.22], ...[1, 2, 3, 4].map((i) => [-X + 0.9 + ((w - 1.8) * i) / 5, h + 0.22]), [X - 0.9, h + 0.22], [X + 0.9, h - 1.2], [X + 1.1, 11 - hem]];
    k.o('matte', skin([prof(0).map((p, i) => [p[0], i === 0 || i === 9 ? 12.5 : p[1] - 0.6, z0 - 0.5]), ...zs.map((z, j) => prof(j % 2 ? 0.5 : -0.5).map((p) => [p[0], p[1], z]))], (i, j) => { const q = (Math.min(8, Math.max(0, i)) + j) % 3; return i === 1 || i === 7 ? dk(blanket, 0.08) : q === 0 ? blanket2 : q === 1 ? blanket : lt(blanket, 0.45); }, { closed: false, up: [0, 1, 0] }));
    const fb = [-X - 0.9, ...[0, 1, 2, 3, 4, 5].map((i) => -X + 0.9 + ((w - 1.8) * i) / 5), X + 0.9]; k.o('matte', skin([fb.map((x) => [x, h - 0.4, z0 - 0.5]), fb.map((x, i) => [x, h - 6.5 + (i % 2) * 0.5, z0 - 0.5 - (i % 2 ? 0.25 : 0)])], (i) => (i % 2 ? blanket : lt(blanket, 0.45)), { closed: false, up: [0, 0, -1] }));
    k.o('matte', skin([z1 - 0.4, z1 + 5].map((z, j) => prof(0).map((p, i) => [p[0] * 1.004, p[1] + (i === 0 || i === 9 ? 1 : 0.06) - (j ? 0.1 : 0), z])), WHITE, { closed: false, up: [0, 1, 0] })); for (const z of [z1 + 0.6, z1 + 1.6]) k.o('matte', rect(w - 2, 0.35, blanket), M.mul(M.t(0, h + 0.31, z), FLOOR));
    k.wall(w - 0.4, h + 0.2 - gap - 0.2, l - 3.4, 0, gap + 0.2, 0); for (const x of [-1, 1]) k.wall(1.4, h - 12, z1 - z0 + 5, x * (X + 0.2), 11.6, (z0 + z1 + 5) / 2);
    const plw = blob(20, 5, 13, pillow, 16, 8, 0.55); k.o('matte', plw, M.mul(M.t(0, h + 2, Z - 9.5), M.rx(-0.1))); k.o('col', blob(20, 5, 13, WHITE, 12, 6, 0.6), M.t(0, h + 2, Z - 9.5)); return k.done();
  });
  // filled with toys up to just under the rim, so nobody gets stuck in it
  def('toyChest', ({ color = '#ff7a5a', trim = '#ffd23a', w = 30, h = 16, d = 16 } = {}) => {
    const k = new Kit(), dd = dk(color, 0.18), X = w / 2, Z = d / 2; for (const s of [-1, 1]) k.box('matte', w, h - 1, 0.9, 0, 1, s * (Z - 0.45), color, { r: 0.25 }).box('matte', 0.9, h - 1, d - 1.6, s * (X - 0.45), 1, 0, color, { r: 0.25 }); foot(k, 1.4, w, d, 2.4, dd); k.box('matte', w - 1, 0.6, d - 1, 0, 1, 0, dd);
    for (const s of [-1, 1]) k.box('matte', w + 0.5, 1.3, 1.4, 0, h - 1.3, s * (Z - 0.45), trim, { r: 0.3 }).box('matte', 1.4, 1.3, d - 1.5, s * (X - 0.45), h - 1.3, 0, trim, { r: 0.3 }); k.box('matte', w + 0.3, 1.2, d + 0.3, 0, 1.4, 0, trim, { r: 0.25 });
    k.at(M.mul(M.t(0, h - 0.4, Z + 0.2), M.rx(0.32)), () => { k.box('matte', w + 0.5, d, 1.2, 0, 0, 0, color, { r: 0.4, solid: true }); k.box('matte', w - 4, d - 4, 0.3, 0, 2, -0.65, lt(color, 0.35), { r: 0.1 }); k.o('matte', text('TOYS', 5, trim, 0.2), M.mul(M.t(0, d / 2 - 2.5, -0.84), M.ry(Math.PI))); }); k.o('matte', flat(G.star(4, 2), trim), M.mul(M.t(0, 8.4, -Z - 0.03), M.ry(Math.PI)));
    k.box('matte', w - 1.6, 0.5, d - 1.6, 0, h - 2.6, 0, '#8a63f2', { r: 0.1 }); const R = MC.rng(9); for (let i = 0; i < 10; i++) { const x = (((i % 5) + 0.5) / 5 - 0.5) * (w - 3), z = (i > 4 ? 0.23 : -0.23) * (d - 2), c = CANDY[(i * 3 + 1) % 8]; if (i % 2) k.o('gloss', blob(5.4, 4.4, 5.4, (a) => (a % 5 < 3 ? c : WHITE), 10, 5), M.t(x, h - 2.7, z)); else k.box('matte', 4.6, 2.6, 4.6, x, h - 3.2, z, c, { r: 0.3, ry: R() * 2 }); }
    k.wall(w, h - 1.8, d, 0, 0.6, 0); for (const s of [-1, 1]) k.wall(w + 0.5, 1.3, 1.4, 0, h - 1.3, s * (Z - 0.45)).wall(1.4, 1.3, d, s * (X - 0.45), h - 1.3, 0); return k.done();
  });

  def('rug', ({ w = 60, l = 40, color = '#ff8fc4', color2 = '', pattern = 'border', round = false, fringe = true } = {}) => {
    const k = new Kit(), c2 = color2 || lt(color, 0.6), h = 0.3, d = dk(color, 0.15), L = (g, y = 0, x = 0, z = 0) => k.o('matte', g, M.mul(M.t(x, h + 0.02 + y, z), FLOOR));
    if (round) { const n = 36, r = (f) => oval((w / 2) * f, (l / 2) * f, n), ring = (f, y) => r(f).map(([x, z]) => [x, y, z]); const S = skin([ring(1, 0), ring(1 - 1.2 / w, h * 0.8), ring(1 - 2.4 / w, h)], d, { caps: [null, color] }); k.o('matte', S); k.o('col', S); [[0.82, c2], [0.68, color], [0.5, c2], [0.36, color], [0.2, c2]].forEach(([f, c], i) => L(flat(r(f), c), i * 0.012)); return k.done(); }
    const g = rb(w, h * 2, l, 0.28, d); k.o('matte', g); k.o('col', g); L(rect(w - 1.2, l - 1.2, color));
    if (pattern === 'none') { /* woven in by whoever lays it */ } else if (pattern === 'stripes') { const n = Math.max(3, Math.round(l / 7)) * 2 + 1; for (let i = 1; i < n; i += 2) L(rect(w - 1.2, l / n, c2), 0.012, 0, ((i + 0.5) / n - 0.5) * l); }
    else { L(rect(w * 0.88, l - w * 0.12, c2), 0.012); L(rect(w * 0.82, l - w * 0.18, color), 0.024); if (pattern === 'dots') for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) L(flat(oval(w * 0.045, w * 0.045, 10), c2), 0.036, ((i + (j % 2 ? 0.75 : 0.25)) / 5 - 0.5) * w * 0.74, ((j + 0.5) / 4 - 0.5) * (l - w * 0.26)); else { const a = w * 0.3, b = (l - w * 0.2) * 0.42; L(flat([[0, b], [-a, 0], [0, -b], [a, 0]], c2), 0.036); L(flat([[0, b * 0.72], [-a * 0.72, 0], [0, -b * 0.72], [a * 0.72, 0]], color), 0.048); L(flat(G.star(Math.min(a, b) * 0.45, Math.min(a, b) * 0.22), c2), 0.06); } }
    if (fringe) { const f = G.empty(), n = Math.round(w / 1.1); for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n - 0.5) * (w - 0.6), q = Math.sin(i * 2.3) * 0.15; q4(f, [x - 0.28, 0.12, (s * l) / 2 - s * 0.1], [x + 0.28, 0.12, (s * l) / 2 - s * 0.1], [x + 0.2 + q, 0.04, s * (l / 2 + 1.5)], [x - 0.2 + q, 0.04, s * (l / 2 + 1.5)], [0, 1, 0], c2); } k.o('matte', f); } return k.done();
  });
  def('beanBag', ({ r = 15, color = '#a06aff' } = {}) => {
    const k = new Kit(), c2 = lt(color, 0.25), mk = (seg, m, foot = 0.88) => { const pr = [[foot, 0], [1, 0.14], [0.99, 0.3], [0.84, 0.5], [0.6, 0.7], [0.34, 0.84], [0, 0.88]], R = []; for (let j = 0; j < pr.length; j += m) R.push(Array.from({ length: seg }, (_, i) => { const a = (i / seg) * T, b = 1 + 0.03 * Math.cos(a * 6) * (j < 5 ? 1 : 0), y = pr[j][1] * (1 + 0.16 * Math.sin(a) * Math.min(1, j / 4)); return [Math.cos(a) * pr[j][0] * r * b * 0.97, y * r, Math.sin(a) * pr[j][0] * r * b * 0.97 + pr[j][1] * r * 0.12]; })); return R; };
    k.o('matte', skin(mk(24, 1), (i) => (Math.floor(i / 4) % 2 ? color : c2))); { const Rg = mk(24, 1); for (let i = 0; i < 24; i += 4) k.o('matte', G.tube(Rg.slice(0, -1).map((q) => q[i]), 0.2, dk(color, 0.25), 6)); } k.o('matte', puck(1.2, 0.5, 0.2, dk(color, 0.2), 10), M.t(0, r * 0.86, r * 0.1)); k.o('col', skin(mk(16, 1, 1.02), WHITE)); return k.done('bounce'); // solid sides straight down to the floor: nothing to slip under
  });
  def('pillow', ({ w = 20, h = 5, l = 14, color = '#e4f3ff', trim = '#ff8fc4' } = {}) => { const k = new Kit(); k.o('matte', blob(w - 0.5, h, l - 0.5, color, 20, 8, 0.6), M.t(0, h / 2, 0)); k.o('matte', blob(w, h * 0.24, l, trim, 20, 4, 0.5), M.t(0, h / 2, 0)); k.o('col', blob(w - 0.5, h, l - 0.5, WHITE, 14, 8, 0.6), M.t(0, h / 2, 0)); return k.done(); });

  // ---------- on the wall: facing +Z, back at z = 0 ----------
  def('window', ({ w = 36, h = 48, color = WHITE, view = true } = {}) => {
    const k = new Kit(), t = 2.4, W = w - 2 * t, y0 = 2, Hh = h - y0 - t; k.box('gloss', w + 3, 1.6, 5, 0, 0.4, 2.5, color, { r: 0.4, solid: true }).box('gloss', w, 1.2, 1.6, 0, 0, 0.8, dk(color, 0.12), { r: 0.2 }); for (const s of [-1, 1]) k.box('gloss', t, h - 1, 1.6, s * (w / 2 - t / 2), 1, 0.8, color, { r: 0.3, solid: true }); k.box('gloss', w, t, 1.8, 0, h - t, 0.9, color, { r: 0.35, solid: true }); k.box('gloss', 1.4, Hh, 1, 0, y0, 0.7, color, { r: 0.2 }).box('gloss', W, 1.4, 1, 0, y0 + Hh / 2 - 0.7, 0.7, color, { r: 0.2 });
    if (view) { const g = (a, b) => [glow(a, 0.75), glow(b, 0.75)], S = g('#58bcff', '#d8f4ff'); k.o('gloss', skin([0, 0.35, 1].map((v) => [[-W / 2, y0 + v * Hh, 0.1], [W / 2, y0 + v * Hh, 0.1]]), (_, j) => (j ? S[0] : S[1]), { closed: false, up: [0, 0, 1] })); const at = (sh, c, z) => k.o('gloss', flat(sh, glow(c, 0.7)), M.t(0, y0, z)); at(oval(W * 0.12, W * 0.12, 16).map((p) => [p[0] + W * 0.24, p[1] + Hh * 0.78]), '#fff2a0', 0.14); for (const [x, y, r] of [[-0.25, 0.7, 0.1], [-0.16, 0.73, 0.12], [-0.07, 0.7, 0.09], [0.18, 0.56, 0.08], [0.27, 0.57, 0.09]]) at(oval(W * r, W * r * 0.62, 12).map((p) => [p[0] + W * x, p[1] + Hh * y]), '#ffffff', 0.16); for (const [x, r, c] of [[-0.2, 0.3, '#8ae06a'], [0.22, 0.28, '#5fcf5a']]) at([[W * (x - r), 0], [W * (x + r), 0], ...oval(W * r, Hh * 0.26, 9, 0, 0.5).map((p) => [p[0] + W * x, p[1]])], c, 0.18 + (x > 0 ? 0.02 : 0)); }
    k.o('metal', rb(1.4, 0.6, 0.6, 0.2, '#ffcf5a'), M.t(0, y0 + Hh / 2 + 0.5, 1.5)); k.wall(w, h, 0.3, 0, 0, 0.15); return k.done();
  });
  // the door leaf is w x h; its frame stands 3 outside it on both sides and on top
  def('door', ({ w = 32, h = 80, color = '#ff8f7a', frame = WHITE, knob: kb = '#ffcf3a' } = {}) => {
    const k = new Kit(), l = lt(color, 0.22), d = dk(color, 0.18); k.box('gloss', w - 0.3, h - 0.8, 1.2, 0, 0.6, 0.6, color, { r: 0.15 }); k.wall(w, h, 1.3, 0, 0, 0.65); k.box('matte', w, 0.6, 0.6, 0, 0, 0.3, INK, { r: 0 });
    for (const s of [-1, 1]) { k.box('gloss', 3, h + 3, 1.9, s * (w / 2 + 1.5), 0, 0.95, frame, { r: 0.35, solid: true }); for (const [y, q] of [[7, 26], [38, 34]]) { const x = s * w * 0.225; k.box('gloss', w * 0.36, q * (h / 80), 0.3, x, y * (h / 80), 1.2, d, { r: 0.12 }); k.box('gloss', w * 0.36 - 1.6, q * (h / 80) - 1.6, 0.5, x, y * (h / 80) + 0.8, 1.25, l, { r: 0.2 }); } } k.box('gloss', w + 6, 3, 1.9, 0, h, 0.95, frame, { r: 0.35 });
    k.o('metal', puck(1.4, 0.3, 0.1, kb, 14), M.mul(M.t(w / 2 - 2.8, h * 0.45, 1.2), M.rx(H))); k.o('metal', spin([[0, 2.3], [0.8, 2.15], [1.15, 1.6], [0.8, 1], [0.45, 0.8], [0.45, 0]], kb, 14), M.mul(M.t(w / 2 - 2.8, h * 0.45, 1.3), M.rx(H))); for (const y of [0.12, 0.85]) k.box('metal', 0.6, 3.5, 0.5, -w / 2 + 0.2, h * y, 1.2, kb, { r: 0.1 }); return k.done();
  });
  def('outlet', ({ color = WHITE } = {}) => { const k = new Kit(); k.box('gloss', 2.75, 4.5, 0.25, 0, 0, 0.125, color, { r: 0.1, solid: true }); for (const y of [1.25, 3.25]) { k.o('gloss', flat(oval(0.66, 0.72, 14), lt('#ffe3bd', 0.2)), M.t(0, y, 0.262)); for (const [x, a, h] of [[-0.25, 0.11, 0.42], [0.25, 0.11, 0.34]]) k.o('matte', rect(a, h, INK, 0), M.t(x, y + 0.13, 0.275)); k.o('matte', flat(oval(0.12, 0.12, 8), INK), M.t(0, y - 0.32, 0.275)); } k.o('metal', bolt(0.14, 0.05, STEEL, 8), M.mul(M.t(0, 2.25, 0.24), M.rx(H))); return k.done(); });
  def('curtain', ({ w = 14, h = 60, color = '#ffb0d6', rod = true, depth = 1.6 } = {}) => {
    const k = new Kit(), f = Math.max(2, Math.round(w / 3.5)), n = f * 6, c2 = lt(color, 0.4), row = (y, a, s) => Array.from({ length: n + 1 }, (_, i) => { const u = i / n, x = (u - 0.5) * w * s; return [x, y, Math.cos(u * f * T) * a + depth / 2]; }); const V1 = [0, 0.05, 0.08, 0.5, 1].map((v) => row(v * h, depth * (0.5 - 0.16 * v), 1 + 0.06 * (1 - v)));
    k.o('matte', skin(V1, (i, j) => (j === 1 ? c2 : color), { closed: false, up: [0, 0, 1] })); if (rod) { k.o('metal', G.tube([[-w / 2 - 2, h + 0.4, depth / 2], [w / 2 + 2, h + 0.4, depth / 2]], 0.4, '#ffcf5a', 8)); for (const s of [-1, 1]) k.o('metal', blob(1.6, 1.6, 1.6, '#ffcf5a', 8, 6), M.t(s * (w / 2 + 2.4), h + 0.4, depth / 2)); } return k.pass();
  });
  def('baseboard', ({ l = 48, color = WHITE, h = 4 } = {}) => { const k = new Kit(), y = h / 4, S = [[0, 0], [0.5, 0], [0.5, 2.9 * y], [0.4, 3.1 * y], [0.4, 3.4 * y], [0.22, 3.8 * y], [0.12, 4 * y], [0, 4 * y]], g = sweep(1, S, (i, d, yy) => [(0.5 - i) * -l, yy, d], [color, color, dk(color, 0.12), color, color, color, color, color]); k.o('gloss', g); k.wall(l, h, 0.5, 0, 0, 0.25); return k.done(); });
  def('stringLights', ({ pts = [[-20, 12, 0], [0, 14, 0], [20, 12, 0]], color = '#4b4a86', every = 5, sag = 0.12, size = 0.75, colors = CANDY } = {}) => {
    const k = new Kit(); let n = 0; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], L = V.len(V.sub(b, a)), f = (t) => V.add(V.add(a, V.mul(V.sub(b, a), t)), [0, -4 * t * (1 - t) * L * sag, 0]), m = Math.max(2, Math.round(L / every)); k.o('matte', G.tube(Array.from({ length: m * 2 + 1 }, (_, j) => f(j / (m * 2))), 0.09, color, 4)); for (let j = 0; j < m; j++) { const p = f((j + 0.5) / m); k.box('gloss', 0.36 * size, 0.4 * size, 0.36 * size, p[0], p[1] - 0.42 * size, p[2], color, { r: 0.06 }); k.o('gloss', spin([[0.22, 0], [0.5, -0.5], [0.42, -0.95], [0, -1.35]].map((q) => [q[0] * size, q[1] * size]), glow(lt(colors[n++ % colors.length], 0.2), 0.85), 8), M.t(p[0], p[1] - 0.4 * size, p[2])); } } return k.pass();
  });

  // ==================== tableware ====================
  def('bowl', ({ r = 7, h = 4, color = '#4cc4f7', inside = '' } = {}) => {
    const k = new Kit(), th = 1.0, q = curve(r - 0.3 - r * 0.12, h - 0.12 - 0.3, Math.min(1.05, 2 * Math.atan((h - 0.42) / (r * 0.84)) * 0.8 + 0.1), 9).map(([x, y]) => [x + r * 0.12, y + 0.3]), c2 = inside || lt(color, 0.55), n = q.length;
    const rim = [[r - 0.26, h - 0.03], [r - 0.14, h], [r - 0.03, h - 0.06], [r, h - 0.18]], out = [...q.slice(1, -1).reverse().map(([x, y]) => [Math.min(r, x + 0.3), Math.max(0.35, y - 0.2)]).filter((p, i) => i % 3 === 1 && p[0] > r * 0.5), [r * 0.46, 0.35], [r * 0.46, 0], [r * 0.4, 0]];
    const I = [[0, 0.3], ...q, ...rim, ...out]; k.o('gloss', spin(I, (i, m) => { return m < n ? (m === n - 3 || m === n - 5 ? color : c2) : m < n + 3 ? WHITE : color; }, 24)); const C = [[0, 0.3], ...q, [r - 0.14, h], [r, h - 0.1], [r * 0.46, 0]]; k.o('col', spin(C, WHITE, 20)); return k.done();
  });
  def('plate', ({ r = 5, color = WHITE, trim = '#ff6f91' } = {}) => { const k = new Kit(), S = [[0, 0.12], [r * 0.62, 0.12], [r * 0.74, 0.3], [r * 0.95, 0.52], [r, 0.55], [r, 0.47], [r * 0.6, 0], [0, 0]]; k.o('gloss', spin(S, (i, j) => (j === 2 ? trim : color), 24)); k.o('gloss', flat(HEART.map((p) => [p[0] * r * 0.25, p[1] * r * 0.25]), trim), M.mul(M.t(0, 0.14, 0), FLOOR)); k.o('col', spin([[0, 0.12], [r * 0.62, 0.12], [r * 0.97, 0.54], [r, 0.47], [r * 0.6, 0]], WHITE, 20)); return k.done(); });
  def('mug', ({ color = '#ff6a5a', drink = '#7a4632' } = {}) => { const k = new Kit(), c2 = lt(color, 0.6); k.o('gloss', spin([[0, 3.1], [1.42, 3.1], [1.42, 3.1], [1.42, 3.72], [1.5, 3.8], [1.6, 3.7], [1.6, 2.6], [1.6, 1.4], [1.6, 0.25], [1.4, 0], [0, 0]], (i, j) => (j < 1 ? drink : j === 6 ? c2 : color), 18)); k.o('gloss', G.tube(Array.from({ length: 9 }, (_, i) => { const a = H - (i / 8) * Math.PI; return [1.5 + Math.cos(a) * 1.05, 1.95 + Math.sin(a) * 1.1, 0]; }), 0.23, color, 8)); k.o('matte', flat(sc(HEART, 0.5, 0, 2), color, 1.615)); k.o('col', G.cyl(1.6, 1.6, 3.8, WHITE, 12), M.t(0, 1.9, 0)); k.wall(1.3, 2.4, 0.46, 2.1, 0.75, 0); return k.done(); });
  def('can', ({ color = '#ff4d5e', name = 'FIZZ' } = {}) => { const k = new Kit(), c2 = lt(color, 0.6); k.o('gloss', spin([[1.3, 4.35], [1.3, 3.5], [1.3, 1.1], [1.3, 0.4]], (i, j) => (j === 1 ? color : c2), 18)); k.o('metal', spin([[0, 4.62], [1.02, 4.62], [1.02, 4.62], [1.08, 4.8], [1.14, 4.78], [1.3, 4.35], [1.3, 4.35]], STEEL, 18)).o('metal', spin([[1.3, 0.4], [1.05, 0], [0, 0.05]], STEEL, 18)); k.box('metal', 0.45, 0.06, 0.85, 0, 4.64, 0.15, '#ffd23a', { r: 0.03 }); k.o('matte', flat(oval(0.3, 0.4, 10), INK), M.mul(M.t(0, 4.64, -0.6), FLOOR)); for (const s of [0, Math.PI]) wrap(k, text(name, 1.3, WHITE, 0.2), 1.33, 1.6, s); k.o('col', G.cyl(1.3, 1.3, 4.8, WHITE, 12), M.t(0, 2.4, 0)); return k.done(); });
  // bend a flat drawing round a cylinder of radius r standing on y0, its middle facing -Z turned by a
  function wrap(k, g, r, y0, a = 0, f = 'gloss') {
    const o = G.empty(), cut = (A, B, C, c, d) => { const L = [[A, B, C], [B, C, A], [C, A, B]].map((t) => [Math.abs(t[0][0] - t[1][0]), t]).sort((p, q) => q[0] - p[0])[0], [p, q, s] = L[1]; if (d && L[0] > r * 0.3) { const m = V.mul(V.add(p, q), 0.5); cut(p, m, s, c, d - 1); cut(m, q, s, c, d - 1); } else for (const v of [A, B, C]) put(o, v, [0, 0, 0], c); };
    for (let i = 0; i < g.p.length; i += 9) cut(g.p.slice(i, i + 3), g.p.slice(i + 3, i + 6), g.p.slice(i + 6, i + 9), g.c.slice((i / 9) * 12, (i / 9) * 12 + 4), 4);
    for (let i = 0; i < o.p.length; i += 3) { const t = o.p[i] / r + Math.PI + a; o.p[i + 1] += y0; o.p[i] = Math.sin(t) * r; o.p[i + 2] = Math.cos(t) * r; o.n[i] = Math.sin(t); o.n[i + 2] = Math.cos(t); } k.o(f, o); }
  def('bottle', ({ color = '#2fc7a5', h = 9, cap = '#ff9a2e' } = {}) => { const k = new Kit(), s = h / 9, S = [[0.5, 8.3], [0.52, 7.5], [0.75, 6.8], [1.25, 6], [1.35, 5.4], [1.35, 4.9], [1.35, 2.2], [1.35, 0.35], [1.15, 0], [0, 0]].map(([a, y]) => [a * s, y * s]); k.o('gloss', spin(S, (i, j) => (j === 5 ? WHITE : color), 16)); k.o('gloss', puck(0.66 * s, 1 * s, 0.12 * s, cap, 12), M.t(0, 8 * s, 0)); wrap(k, flat(sc(G.star(1, 0.5), 0.95 * s), '#ffd23a'), 1.38 * s, 3.55 * s); wrap(k, flat(sc(G.star(1, 0.5), 0.95 * s), '#ffd23a'), 1.38 * s, 3.55 * s, Math.PI); k.o('col', G.cyl(1.35 * s, 1.35 * s, 6.2 * s, WHITE, 10), M.t(0, 3.1 * s, 0)).o('col', G.cyl(0.6 * s, 0.6 * s, 3 * s, WHITE, 8), M.t(0, 7.5 * s, 0)); return k.done(); });
  def('glass', ({ h = 5, drink = '#ffb03a', straw = '#ff4d7e' } = {}) => { const k = new Kit(), s = h / 5; k.o('glass', spin([[1.4, 5], [1.25, 2.5], [1.1, 0.1], [1, 0], [0, 0]].map(([a, y]) => [a * s, y * s]), '#d8f6ff', 16)); k.o('glass', G.torus(1.38 * s, 0.06 * s, '#ffffff', 16, 5), M.t(0, h, 0)); if (drink) k.o('gloss', spin([[0, 3.7], [1.27, 3.7], [1.27, 3.7], [1.03, 0.25], [0, 0.25]].map(([a, y]) => [a * s, y * s]), drink, 14)); if (straw) { k.bar('gloss', [-0.6 * s, 0.4 * s, 0], [0.75 * s, 6.4 * s, 0], 0.16 * s, straw, 6); } k.o('col', G.cyl(1.4 * s, 1.1 * s, h, WHITE, 10), M.t(0, h / 2, 0)); return k.done(); });
  const cutlery = (k, pts, c) => k.o('metal', skin(pts.map(([z, w, y, dip]) => [[-w, y + dip, z], [-w * 0.5, y + dip * 0.25, z], [0, y, z], [w * 0.5, y + dip * 0.25, z], [w, y + dip, z]]), c, { closed: false, up: [0, 1, 0] }));
  def('spoon', ({ color = STEEL, l = 7 } = {}) => { const k = new Kit(), s = l / 7; k.at(M.s(s), () => { cutlery(k, [[-3.5, 0.02, 0.25, 0], [-3.3, 0.42, 0.14, 0.12], [-2.8, 0.68, 0.06, 0.2], [-2.2, 0.7, 0.05, 0.22], [-1.6, 0.45, 0.12, 0.14], [-1.25, 0.16, 0.24, 0.02], [0, 0.14, 0.32, 0], [2, 0.2, 0.2, 0], [3.2, 0.32, 0.1, 0], [3.5, 0.16, 0.09, 0]], color); }); return k.pass(); });
  def('fork', ({ color = STEEL, l = 7 } = {}) => { const k = new Kit(), s = l / 7; k.at(M.s(s), () => { cutlery(k, [[-1.9, 0.5, 0.12, 0.04], [-1.4, 0.42, 0.12, 0.04], [-1.0, 0.16, 0.24, 0], [0, 0.14, 0.32, 0], [2, 0.2, 0.2, 0], [3.2, 0.32, 0.1, 0], [3.5, 0.16, 0.09, 0]], color); for (const x of [-0.42, -0.14, 0.14, 0.42]) k.at(M.t(x, 0, 0), () => cutlery(k, [[-3.5, 0.03, 0.28, 0], [-2.8, 0.085, 0.14, 0], [-1.85, 0.085, 0.13, 0]], color)); }); return k.pass(); });

  // ==================== clothes and bags ====================
  def('sneaker', ({ color = '#ff4d5e', sole = WHITE, lace = WHITE, stripe = '#ffd23a' } = {}) => {
    const k = new Kit(), Zs = [-5.5, -5.3, -4.7, -3.6, -2, -0.4, 1.4, 3.2, 4.6, 5.3, 5.5], hw = [0.25, 0.95, 1.5, 1.9, 2, 1.85, 1.6, 1.55, 1.4, 0.9, 0.25]; // toe at -Z
    const at = (z) => { let i = 0; while (i < Zs.length - 2 && z > Zs[i + 1]) i++; return MC.lerp(hw[i], hw[i + 1], (z - Zs[i]) / (Zs[i + 1] - Zs[i])); }, edge = [...Zs.map((z, i) => [hw[i], z]), ...Zs.slice().reverse().map((z, i) => [-hw[Zs.length - 1 - i], z])], ring = (y, m) => edge.map(([x, z]) => [x * m + Math.sign(x) * 0, y + (z < -4 ? (-4 - z) * 0.22 : 0) * (y < 0.5 ? 1 : 0.7), z * (0.98 + 0.02 * m)]);
    k.o('gloss', skin([ring(0, 0.94), ring(0.12, 1), ring(0.42, 1.02), ring(0.62, 1.02), ring(0.95, 1), ring(1.02, 0.94)], (i, j) => (j === 0 ? dk(color, 0.3) : j === 2 ? color : sole), { caps: [dk(color, 0.3), sole] }));
    // upper: arches from heel to toe
    const st = [[5.35, 0.75, 4.2], [5.1, 1.2, 4.95], [4.2, 1.45, 4.6], [2.6, 1.5, 4.1], [1, 1.52, 4.2], [0, 1.65, 4.05], [-1.2, 1.78, 3.3], [-2.4, 1.85, 2.65], [-3.6, 1.76, 2.35], [-4.6, 1.4, 2.0], [-5.15, 0.9, 1.6], [-5.35, 0.3, 1.25]], n = 10, arch = st.map(([z, w, y]) => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * Math.PI, c = Math.cos(a), s = Math.sin(a); return [Math.sign(c) * Math.pow(Math.abs(c), 0.62) * w, 0.95 + Math.pow(s, 0.62) * (y - 0.95), z]; }));
    k.o('matte', skin(arch, (i, j) => (j >= 8 ? sole : j < 1 ? stripe : color), { closed: false, up: [0, 1, 0] }));
    // opening with padded collar, tongue, laces, side stripes, stitches
    k.o('matte', flat(oval(1.08, 2.25, 16), '#4b2f5e'), M.mul(M.t(0, 4.62, 2.55), M.rx(-H + 0.08))); k.o('matte', G.tube(Array.from({ length: 17 }, (_, i) => { const a = (i / 16) * T, c = Math.cos(a), s = Math.sin(a); return [s * 1.18, 4.5 + (c > 0 ? 0.42 * c : 0.05 * c), 2.55 + c * 2.35]; }), 0.3, dk(color, 0.16), 6)); k.box('matte', 1.7, 2.3, 0.4, 0, 3.35, 0.35, lt(color, 0.35), { r: 0.18, rx: 0.42 });
    for (let i = 0; i < 4; i++) { const z = -0.25 - i * 0.68, y = [4.12, 3.75, 3.36, 3.02][i]; k.box('matte', 1.75, 0.2, 0.32, 0, y, z, lace, { r: 0.09, ry: i % 2 ? 0.16 : -0.16 }); for (const s of [-1, 1]) k.o('metal', bolt(0.15, 0.06, '#ffcf5a'), M.mul(M.t(s * 0.98, y - 0.02, z), M.rz(-s * 0.5))); } for (const s of [-1, 1]) { k.o('matte', G.tube([[s * 0.1, 4.45, -0.2], [s * 0.7, 4.95, -0.35], [s * 1.25, 4.5, -0.6], [s * 0.7, 4.2, -0.5], [s * 0.1, 4.4, -0.3]], 0.1, lace, 5)); k.o('matte', G.tube([[s * 0.1, 4.4, -0.3], [s * 0.9, 4.0, -1.2], [s * 1.75, 2.6, -1.5]], 0.09, lace, 5)); }
    for (const s of [-1, 1]) { for (const z of [0.4, 1.6]) k.o('matte', skin([[1.2, 1.0], [2.1, 1.02], [3.1, 0.97]].map(([y, m]) => [0, 0.55].map((e) => { const w = 1.56 * m + 0.06; return [s * w, y, z + e + (y - 1) * 0.35]; })), stripe, { closed: false, up: [s, 0, 0] })); const e = [], N = []; for (let i = 0; i <= 9; i++) { const z = -4.2 + i * 0.95; e.push([s * (at(z) * 1.02 + 0.03), 0.8, z]); N.push([s, 0, 0]); } k.o('matte', ribbon(e, N, 0.06, dk(sole, 0.3))); }
    k.o('col', skin([ring(0, 1), ring(0.95, 1)], WHITE, { caps: [WHITE, WHITE] })); const C = [st[1], st[3], st[5], st[7], st[8], st[10]]; k.o('col', skin(C.map(([z, w, y]) => Array.from({ length: 7 }, (_, i) => { const a = (i / 6) * Math.PI, c = Math.cos(a); return [Math.sign(c) * Math.pow(Math.abs(c), 0.62) * w, 0.9 + Math.pow(Math.sin(a), 0.62) * ((z > 0 ? Math.max(y, 4.6) : y) - 0.9), z]; })), WHITE, { closed: true, caps: [WHITE, WHITE] })); return k.done();
  });
  def('cap', ({ color = '#3a7aff', brim = '#ff4d5e', tall = 4.5 } = {}) => { // tall: height of the dome
    const k = new Kit(), c2 = lt(color, 0.3), dome = (seg, m) => { const R = []; for (let j = 0; j <= m; j++) { const b = (j / m) * H; R.push(Array.from({ length: seg }, (_, i) => { const a = (i / seg) * T; return [Math.cos(a) * 3.6 * Math.pow(Math.cos(b), 0.75), 0.15 + Math.sin(b) * tall, Math.sin(a) * 3.85 * Math.pow(Math.cos(b), 0.75) + 1.1]; })); } return R; };
    k.o('matte', skin(dome(24, 7), (i) => (Math.floor(((i + 2) % 24) / 4) % 2 ? color : c2))); k.o('matte', blob(0.8, 0.5, 0.8, brim, 8, 4), M.t(0, tall + 0.22, 1.1)); const sq = Math.min(1, tall / 4.5), sb = 0.536, tilt = Math.atan(1.53 / (tall * 0.859)) + 0.045, off = 0.12 * (1 - sq); k.o('matte', flat(G.star(1.25 * Math.sqrt(sq), 0.62 * Math.sqrt(sq)), '#ffd23a'), M.mul(M.t(0, 0.15 + tall * 0.511 + Math.sin(tilt) * off, -2.32 - Math.cos(tilt) * off), M.rx(tilt), M.ry(Math.PI)));
    const B = (dy) => Array.from({ length: 6 }, (_, j) => { const f = j / 5; return Array.from({ length: 9 }, (_, i) => { const u = i / 4 - 1, a = u * 1.15, x = Math.sin(a) * (3.55 + f * 0.2), z0 = 1.1 - Math.cos(a) * 3.8, z1 = -2.4 - Math.sqrt(Math.max(0, 1 - u * u * 0.93)) * 2.6; return [x, 0.55 - 0.3 * u * u * (0.4 + f * 0.5) - f * 0.42 + dy, MC.lerp(z0, Math.min(z0 - 0.02, z1), f)]; }); }); k.o('matte', skin(B(0.12), brim, { closed: false, up: [0, 1, 0] })); k.o('matte', skin(B(0), dk(brim, 0.25), { closed: false, up: [0, -1, 0] })); const e = B(0.13)[4].map((p) => [p[0], p[1] + 0.02, p[2]]); k.o('matte', ribbon(e, e.map(() => [0, 1, 0]), 0.1, lt(brim, 0.5)));
    k.o('col', skin(dome(14, 5), WHITE)); k.o('col', skin(B(0.12), WHITE, { closed: false, up: [0, 1, 0] })); return k.done();
  });
  def('sock', ({ color = WHITE, stripe = '#2fb4f5' } = {}) => {
    const k = new Kit(); // the foot bends to +X; built along a bent centre line instead of straight slices, so that the toe is round
    const C = [[0, 4], [0, 3.3], [0, 2.8], [0, 2.3], [0, 1.8], [0, 1.3], [0, -0.4], [0.2, -1.5], [0.9, -2.4], [2, -2.9], [3, -3], [3.6, -2.95]], W = [1.1, 1.15, 1.1, 1.1, 1.1, 1.1, 1.1, 1.25, 1.35, 1.2, 0.95, 0.35]; const rows = C.map((p, i) => { const a = C[Math.max(0, i - 1)], b = C[Math.min(C.length - 1, i + 1)], d = V.norm([b[0] - a[0], 0, b[1] - a[1]]), n = [-d[2], 0, d[0]], h = 0.35 * (i === C.length - 1 ? 0.5 : 1); return [[-1, 0.02], [-0.92, 0.8], [-0.4, 1], [0.4, 1], [0.92, 0.8], [1, 0.02]].map(([u, y]) => [p[0] - 1.1 + n[0] * u * W[i], y * h, p[1] + n[2] * u * W[i]]); });
    k.o('matte', skin(rows, (i, j) => (j === 0 || j === 2 || j === 4 || j >= 9 || j === 7 ? stripe : color), { closed: false, up: [0, 1, 0] })); return k.pass();
  });
  def('backpack', ({ color = '#7a5aff', pocket = '#ffb21a' } = {}) => {
    const k = new Kit(), d = dk(color, 0.22); k.at(M.rx(0.1), () => { k.o('matte', blob(13, 17, 6.6, color, 18, 10, 0.5), M.t(0, 8.4, 1.4)); k.o('matte', blob(10, 7.6, 3.4, pocket, 14, 8, 0.5), M.t(0, 4.6, -2.5)); k.o('matte', blob(8, 3.6, 1.8, lt(color, 0.3), 12, 6, 0.55), M.t(0, 12.3, -1.9)); k.box('metal', 7.6, 0.2, 0.15, 0, 7.05, -3.85, '#fff0c0', { r: 0.05 }).box('metal', 0.35, 1.2, 0.2, 2.6, 6.1, -4.1, '#fff0c0', { r: 0.08, rz: 0.2 }); k.o('matte', flat(G.star(1.5, 0.75), WHITE), M.mul(M.t(0, 4.3, -4.24), M.ry(Math.PI)));
      k.o('matte', G.tube(Array.from({ length: 21 }, (_, i) => { const a = (i / 20) * Math.PI; return [Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), 0.5) * 6.1, 6 + Math.pow(Math.sin(a), 0.5) * 10.6, -0.4]; }), 0.18, '#fff0c0', 4)); k.o('matte', G.tube([[-1.6, 16.4, 1.8], [-1.4, 17.8, 1.8], [0, 18.2, 1.8], [1.4, 17.8, 1.8], [1.6, 16.4, 1.8]], 0.35, d, 6)); for (const s of [-1, 1]) k.o('matte', G.tube([[s * 3, 15.5, 4.2], [s * 3.8, 12, 5.6], [s * 4.2, 7, 5.8], [s * 4.6, 2.5, 4.4]], 0.6, d, 6)); });
    k.at(M.rx(0.1), () => { k.o('col', blob(13, 17, 6.6, WHITE, 12, 6, 0.55), M.t(0, 8.4, 1.4)); k.o('col', blob(10, 7.6, 3.4, WHITE, 8, 6, 0.55), M.t(0, 4.6, -2.5)); }); return k.done();
  });

  // ==================== toys ====================
  def('teddy', ({ h = 16, color = '#e0a15e', shirt = '#ff5a6e' } = {}) => {
    const k = new Kit(), s = h / 16, l = lt(color, 0.5), b = (w, hh, d, c, x, y, z, sg = 10, r = 7, f = 'matte') => k.o(f, blob(w, hh, d, c, sg, r), M.t(x, y, z));
    k.at(M.s(s), () => { k.o('matte', blob(8.4, 8.8, 7.2, (i, j) => (j >= 2 && j <= 6 ? shirt : color), 14, 8), M.t(0, 4.3, 0.6)); b(7.6, 6.8, 6.8, color, 0, 11.4, 0.1, 14, 8); b(3.6, 2.6, 2.4, l, 0, 10.5, -3, 9, 5); b(1.3, 0.9, 0.8, '#4b2f4e', 0, 11.3, -4.1, 7, 4, 'gloss'); for (const q of [-1, 1]) { b(0.8, 1.05, 0.5, '#3a2a48', q * 1.65, 12.4, -2.85, 7, 4, 'gloss'); k.o('matte', flat(oval(0.13, 0.13, 6), '#ffffff'), M.mul(M.t(q * 1.65 - 0.12, 12.65, -3.13), M.ry(Math.PI))); b(3, 3, 1.5, color, q * 3, 14.5, 0.3, 8, 5); b(1.8, 1.8, 0.6, l, q * 3, 14.4, -0.35, 7, 3); k.at(M.mul(M.t(q * 4.2, 6, -1.2), M.rz(q * 0.75), M.rx(-0.7)), () => k.o('matte', blob(2.6, 5.4, 2.6, color, 8, 6))); k.at(M.mul(M.t(q * 2.9, 1.65, -3.4), M.ry(-q * 0.3)), () => { k.o('matte', blob(3.3, 3.3, 6.2, color, 9, 6)); k.o('matte', blob(2.2, 2.2, 0.5, l, 8, 4), M.t(0, 0, -2.95)); }); }
      const sm = Array.from({ length: 6 }, (_, i) => { const u = (i / 5 - 0.5) * 1.5; return [u, 10.05 + u * u * 0.35, -4.12 + u * u * 0.35]; }); k.o('matte', G.tube(sm, 0.07, '#4b2f4e', 4)); b(1.1, 1.2, 0.9, '#ffd23a', 0, 8.1, -2.8, 6, 4); for (const q of [-1, 1]) b(1.9, 1.4, 0.8, '#ffd23a', q * 1.2, 8.1, -2.6, 8, 5);
      const c = (w, hh, d, x, y, z, m) => k.o('col', blob(w, hh, d, WHITE, 8, 6), m || M.t(x, y, z)); c(8.4, 8.8, 7.2, 0, 4.3, 0.6); c(7.6, 6.8, 6.8, 0, 11.4, 0.1); for (const q of [-1, 1]) { c(0, 0, 0, 0, 0, 0, M.mul(M.t(q * 2.9, 1.65, -3.4), M.ry(-q * 0.3), M.s(3.3, 3.3, 6.2), M.s(1e-3))); k.o('col', blob(3.3, 3.3, 6.2, WHITE, 8, 6), M.mul(M.t(q * 2.9, 1.65, -3.4), M.ry(-q * 0.3))); c(3, 3, 1.5, q * 3, 14.5, 0.3); } }); return k.done();
  });
  // number of pips (two halves): e.g. 35 = three over five
  def('domino', ({ pips = 35, color = WHITE, dot = '#ff4d5e' } = {}) => { const k = new Kit(); k.box('gloss', 1, 2, 0.4, 0, 0, 0, color, { r: 0.07, solid: true }); const at = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }, a = Math.floor(pips / 10) % 7, b = pips % 10 % 7; for (const s of [-1, 1]) { const m = M.mul(M.t(0, 1, s * 0.21), M.ry(s > 0 ? 0 : Math.PI)); k.o('gloss', rect(0.76, 0.05, INK), m); for (const [n, y] of [[a, 0.48], [b, -0.48]]) for (const i of at[n] || []) k.o('gloss', flat(oval(0.095, 0.095, 6), dot), M.mul(m, M.t(((i % 3) - 1) * 0.27, y + (1 - Math.floor(i / 3)) * 0.27, 0.005))); } return k.done(); });
  def('die', ({ s = 0.8, color = WHITE, dot = '#ff4d5e' } = {}) => { const k = new Kit(); k.box('gloss', s, s, s, 0, 0, 0, color, { r: s * 0.14, solid: true }); const F = [[M.id(), [0, 2, 3, 5, 6, 8]], [M.ry(H), [0, 4, 8]], [M.ry(Math.PI), [4]], [M.ry(-H), [0, 2, 6, 8]], [FLOOR, [0, 2, 4, 6, 8]]]; for (const [m, d] of F) for (const i of d) k.o('gloss', flat(oval(s * 0.09, s * 0.09, 6), dot), M.mul(M.t(0, s / 2, 0), m, M.t(((i % 3) - 1) * s * 0.26, (1 - Math.floor(i / 3)) * s * 0.26, s / 2 + 0.008))); return k.done(); });
  def('letterBlock', ({ s = 1.75, ch = 'A', color = '#ff4d5e' } = {}) => { const k = new Kit(); k.box('matte', s, s, s, 0, 0, 0, WOOD_L, { r: s * 0.06, solid: true }); [M.id(), M.ry(H), M.ry(Math.PI), M.ry(-H), FLOOR].forEach((m, i) => { const c = i % 2 ? CANDY[(ch.charCodeAt(0) + i * 2) % 8] : color, q = M.mul(M.t(0, s / 2, 0), m); k.o('gloss', rect(s * 0.86, s * 0.86, c), M.mul(q, M.t(0, 0, s / 2 + 0.006))); k.o('matte', rect(s * 0.72, s * 0.72, CREAM), M.mul(q, M.t(0, 0, s / 2 + 0.014))); k.o('gloss', text(ch[0], s * 0.5, c, 0.2), M.mul(q, M.t(0, -s * 0.25, s / 2 + 0.024))); }); return k.done(); });
  def('brick', ({ nx = 2, nz = 4, color = '#ff4048', h = 0.75, studs = true } = {}) => { const k = new Kit(), u = 0.62; k.box('gloss', nx * u - 0.02, h, nz * u - 0.02, 0, 0, 0, color, { r: 0.035, solid: true }); if (studs) { const p = nx * nz > 24 ? 6 : 8, S = spin([[0, 0.15], [0.16, 0.15], [0.16, 0.15], [0.19, 0.12], [0.19, 0]], (i, j) => (j < 1 ? lt(color, 0.12) : color), p); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) k.o('gloss', S, M.t((i - (nx - 1) / 2) * u, h, (j - (nz - 1) / 2) * u)); } return k.done(); });
  // n pairs in a row along Z, with a flat card across neighbours
  def('cards', ({ n = 1 } = {}) => { const k = new Kit(), a = 0.36, hh = 3.5 * Math.cos(a), dz = 3.5 * Math.sin(a), RED = '#ff3f5e'; const suit = [[HEART, RED], [[[0, 1.1], [-0.8, 0], [0, -1.1], [0.8, 0]], RED], [HEART.map(([x, y]) => [x, -y]), INK]]; const card = (i) => { k.box('matte', 2.5, 3.5, 0.05, 0, 0, 0, WHITE, { r: 0.02 }); k.o('matte', rect(2.1, 3.1, i % 2 ? '#2fb4f5' : RED), M.mul(M.t(0, 1.75, 0.03), M.ry(0))); k.o('matte', flat(G.star(0.8, 0.4), WHITE), M.t(0, 1.75, 0.04)); k.at(M.mul(M.t(0, 0, -0.03), M.ry(Math.PI)), () => { const [sh, c] = suit[i % 3]; for (const [x, y, q] of [[0, 1.75, 0.55], [-0.9, 3.1, 0.2], [0.9, 0.4, 0.2]]) k.o('matte', flat(sc(sh, q, x, y), c)); }); }; for (let i = 0; i < n; i++) { const z = (i - (n - 1) / 2) * dz * 2; for (const s of [-1, 1]) k.at(M.mul(M.t(0, 0, z + s * dz), M.rx(-s * a)), () => { if (s > 0) card(i); else k.at(M.ry(0), () => card(i + 1)); }); k.o('col', hill([[z - dz, 0], [z, hh], [z + dz, 0]], 2.5, WHITE, WHITE)); if (i) k.box('matte', 2.5, 0.05, 3.5, 0, hh, z - dz, WHITE, { r: 0.02, solid: true }); } return k.done(); });
  def('marble', ({ color = '#2fb4f5', r = 0.35 } = {}) => { const k = new Kit(); k.o('gloss', blob(r * 2, r * 2, r * 2, (i, j) => (i % 5 < 2 ? lt(color, 0.6) : color), 10, 7), M.t(0, r, 0)); return r > 0.5 ? k.done() : k.pass(); });
  def('ball', ({ kind = 'basket', r = 0, color = '' } = {}) => {
    const k = new Kit(), D = { basket: [4.7, '#ff8a3a'], soccer: [4.3, WHITE], baseball: [1.45, WHITE], tennis: [1.3, '#d6f03a'], beach: [8, '#ff5a7a'] }[kind]; r = r || D[0]; const c = color || D[1], up = M.t(0, r, 0), seg = r < 2 ? 14 : 20, rg = r < 2 ? 9 : 13;
    k.o(kind === 'beach' ? 'gloss' : 'matte', blob(2 * r, 2 * r, 2 * r, kind === 'beach' ? (i, j) => (j < 1 || j > rg - 2 ? WHITE : ['#ff4d5e', WHITE, '#ffd23a', WHITE, '#2fb4f5', WHITE, '#4fcf62', WHITE, '#ff9a2e', WHITE][Math.floor((i * 10) / 20)]) : c, seg, rg), up);
    const line = (f, n, w, cc) => k.o('matte', onBall(r * 1.006, f, n, w, cc), up), seam = (t) => { const a = t * T, b = 0.42; return [Math.cos(a) + b * Math.cos(3 * a), 1.52 * Math.sin(2 * a) * 0.95, Math.sin(a) - b * Math.sin(3 * a)]; };
    if (kind === 'basket') { const L = '#4a2f52'; line((t) => [Math.cos(t * T), Math.sin(t * T), 0], 24, 0.22, L); line((t) => [0, Math.sin(t * T), Math.cos(t * T)], 24, 0.22, L); for (const s of [-1, 1]) line((t) => [s * 0.62, Math.cos(t * T) * 0.78, Math.sin(t * T) * 0.78], 20, 0.22, L); }
    if (kind === 'tennis') line(seam, 28, 0.13, WHITE); if (kind === 'baseball') { line(seam, 28, 0.05, '#ff4d5e'); for (let i = 0; i < 26; i++) { const a = V.norm(seam(i / 26)), b = V.norm(seam((i + 0.4) / 26)), n = V.norm(V.cross(a, V.sub(b, a))); line((t) => V.add(V.add(a, V.mul(n, (t - 0.5) * 0.2)), V.mul(V.sub(b, a), Math.abs(t - 0.5) * 1.6)), 1, 0.05, '#ff4d5e'); } }
    if (kind === 'soccer') { const g = 1.618, ico = []; for (const a of [-1, 1]) for (const b of [-g, g]) ico.push([0, a, b], [a, b, 0], [b, 0, a]); const L = '#4b4a7a', d = ico.map(V.norm); for (const v of d) { const nb = d.filter((q) => V.dot(q, v) > 0.4 && V.dot(q, v) < 0.9), ref = V.norm(V.sub(nb[0], V.mul(v, V.dot(nb[0], v)))), oth = V.cross(v, ref); nb.sort((p, q) => Math.atan2(V.dot(p, oth), V.dot(p, ref)) - Math.atan2(V.dot(q, oth), V.dot(q, ref))); const cs = nb.map((q) => V.norm(V.add(V.mul(v, 2), q))), o = G.empty(); cs.forEach((p, i) => { for (const x of [v, p, cs[(i + 1) % 5]]) put(o, V.add(V.mul(x, r * (x === v ? 1.02 : 1.032)), [0, 0, 0]), x, MC.col(L)); }); k.o('matte', o, up); for (const q of nb) if (V.dot(q, [1, 0.37, 0.11]) > V.dot(v, [1, 0.37, 0.11])) line((t) => V.add(V.mul(v, 2 - t), V.mul(q, 1 + t)), 2, 0.1, L); } }
    k.o('col', blob(2 * r, 2 * r, 2 * r, WHITE, 12, 8), up); return k.done();
  });
  def('toyCar', ({ color = '#ff4048', trim = '#ffd23a' } = {}) => { const k = new Kit(); k.box('gloss', 1.3, 0.42, 3, 0, 0.25, 0, color, { r: 0.14 }).box('gloss', 1.06, 0.42, 1.45, 0, 0.64, 0.2, '#bfeaff', { r: 0.16 }).box('gloss', 0.95, 0.1, 1.05, 0, 1.0, 0.2, color, { r: 0.05 }).box('gloss', 0.3, 0.04, 1.02, 0, 0.66, -1.0, WHITE, { r: 0.01 }).box('gloss', 0.3, 0.04, 1.0, 0, 1.09, 0.2, WHITE, { r: 0.01 }); for (const x of [-1, 1]) { for (const z of [-0.95, 0.95]) { k.o('gloss', spin([[0, 0.24], [0.34, 0.24], [0.34, 0.24], [0.34, 0]], '#3f3a6a', 10), M.mul(M.t(x * 0.51, 0.34, z), M.rz(-x * H))); k.o('metal', flat(oval(0.17, 0.17, 6), trim), M.mul(M.t(x * 0.755, 0.34, z), M.ry(x * H))); } k.o('gloss', flat(oval(0.14, 0.12, 8), '#fff6b0'), M.mul(M.t(x * 0.42, 0.48, -1.505), M.ry(Math.PI))); } k.wall(1.4, 0.68, 3, 0, 0, 0).wall(1.06, 0.45, 1.4, 0, 0.64, 0.2); return k.done(); });
  def('rocket', ({ color = '#ff4d5e', body = WHITE, h = 14 } = {}) => { const k = new Kit(), s = h / 14; k.at(M.s(s), () => { k.o('gloss', spin([[0, 14], [0.7, 12.9], [1.5, 11.1], [2.05, 9.2], [2.3, 7], [2.2, 4.6], [1.75, 2.6], [1.75, 2.6], [1.3, 1.6], [1.3, 1.6], [0, 1.9]], (i, j) => (j < 2 || j === 5 ? color : j > 6 ? '#8a90c8' : body), 16)); for (let i = 0; i < 4; i++) { const m = M.ry(i * H + H / 2), sh = [[1.5, 5.6], [2.2, 4.8], [3.5, 2.3], [3.6, 0], [2.7, 0.9], [1.5, 2.4]]; k.o('gloss', slab(sh, 0.5, '#2fb4f5', '#2fb4f5'), m); k.o('col', slab(sh, 0.5, WHITE), m); } for (const [y, r] of [[8.3, 0.85], [5.6, 0.5]]) { const x = y > 7 ? 2.16 : 2.3; k.at(M.mul(M.t(0, y, -x), M.rx(-0.05), M.ry(Math.PI)), () => { k.o('metal', G.xf(G.torus(r, 0.18, '#ffd23a', 14, 6), M.rx(H))); k.o('gloss', flat(oval(r, r, 12), '#8fe3ff', 0.1)); }); } k.o('col', spin([[0, 14], [1.5, 11.1], [2.3, 7], [1.75, 2.6], [1.3, 1.6], [0, 1.6]], WHITE, 10)); }); return k.done(); });
  def('dino', ({ color = '#4fcf62', belly = '#fff0b0', spikes = '#ff9a2e' } = {}) => {
    const k = new Kit(), rg = (z, y, w, h, n = 10) => Array.from({ length: n }, (_, i) => { const a = (i / n) * T; return [Math.cos(a) * w, y + Math.sin(a) * h, z]; }), B = [[5.2, 1.0, 0.03, 0.03], [4.2, 1.1, 0.4, 0.4], [3.2, 1.6, 0.8, 0.85], [1.9, 2.5, 1.4, 1.5], [0.5, 3.2, 1.75, 1.95], [-0.9, 4.1, 1.5, 1.8], [-1.6, 5.2, 1.1, 1.3]];
    k.o('gloss', skin([...B.map((b) => rg(...b)), rg(-2, 6, 0.9, 0.9)], (i, j) => (i >= 6 && i <= 8 && j > 1 ? belly : color))); k.o('gloss', blob(2.7, 2.4, 3.6, color, 12, 8, 0.8), M.t(0, 6.8, -2.4)); k.o('gloss', blob(2.3, 0.9, 2.9, belly, 10, 5, 0.8), M.t(0, 5.9, -2.6));
    for (const s of [-1, 1]) { k.o('gloss', blob(0.75, 0.85, 0.75, WHITE, 7, 5), M.t(s * 1.05, 7.4, -2.4)); k.o('gloss', blob(0.4, 0.5, 0.4, INK, 6, 4), M.t(s * 1.33, 7.4, -2.6)); k.o('gloss', blob(0.24, 0.2, 0.2, dk(color, 0.4), 6, 4), M.t(s * 0.5, 7.1, -4.1)); k.o('gloss', blob(1.5, 3, 2.2, color, 9, 5, 0.8), M.t(s * 1.35, 1.6, 0.3)); k.o('gloss', blob(1.5, 0.9, 2.3, dk(color, 0.15), 8, 4, 0.7), M.t(s * 1.4, 0.45, -0.3)); k.o('gloss', blob(0.6, 0.7, 1.7, color, 8, 5), M.mul(M.t(s * 1.35, 4.3, -1.9), M.rx(0.4))); }
    for (const [z, y, r] of [[-1.7, 8.3, 0.7], [-0.6, 7.1, 0.8], [0.2, 5.9, 0.95], [1.3, 4.7, 0.9], [2.4, 3.4, 0.75], [3.5, 2.2, 0.6], [4.4, 1.5, 0.4]]) k.o('gloss', slab([[-r, -r * 0.5], [r, -r * 0.5], [r * 0.25, r]], 0.3, spikes), M.mul(M.t(0, y, z), M.ry(H), M.rz(0.1)));
    k.wall(3.2, 5, 3.6, 0, 0, 0.2).wall(1.2, 1.9, 2.6, 0, 0.4, 3.2).wall(2.6, 3.2, 3.4, 0, 4.9, -2.3); return k.done();
  });
  // steps of 0.3 rising towards -Z: he can simply ride up
  def('xylophone', ({ n = 8, l = 14, mallet = true } = {}) => { const k = new Kit(), u = l / n; for (const s of [-1, 1]) k.at(M.mul(M.t(s * 1.5, 0.0, 0), M.id()), () => k.o('matte', hill([[l / 2, 0.16], [-l / 2, 0.16 + 0.3 * (n - 1)]], 0.5, WOOD, WOOD_L))); for (let i = 0; i < n; i++) { const w = 6 - i * 0.32, y = 0.1 + i * 0.3, z = l / 2 - (i + 0.5) * u; k.box('gloss', w, 0.22, u - 0.22, 0, y, z, CANDY[i % 8], { r: 0.07 }); for (const s of [-1, 1]) k.o('metal', bolt(0.16, 0.06, STEEL), M.t(s * 1.5, y + 0.21, z)); k.wall(w, y + 0.22, u, 0, 0, z); } if (mallet) { k.at(M.mul(M.t(4.2, 0.35, 0), M.ry(0.15)), () => { k.bar('matte', [0, 0, -3.6], [0, 0, 3.4], 0.14, WOOD_L, 6); k.o('gloss', blob(1, 0.95, 1, '#ff4d5e', 10, 6), M.t(0, 0.12, -3.8)); }); } return k.done(); });
  def('drum', ({ color = '#ff4d5e', r = 5, h = 5, trim = '#ffd23a' } = {}) => { const k = new Kit(), n = 12; k.o('gloss', spin([[r - 0.25, h - 0.3], [r - 0.25, 0.3]], color, 24)); k.o('matte', spin([[0, h], [r - 0.35, h - 0.02]], WHITE, 24)); for (const y of [h - 0.75, 0]) k.o('gloss', spin([[r - 0.38, y + 0.68], [r - 0.18, y + 0.78], [r, y + 0.65], [r, y + 0.12], [r - 0.25, y]], trim, 24)); k.o('matte', flat(G.star(r * 0.42, r * 0.21), '#2fb4f5'), M.mul(M.t(0, h + 0.02, 0), FLOOR)); for (let i = 0; i < n; i++) { const p = (a, y) => [Math.cos(a) * (r - 0.14), y, Math.sin(a) * (r - 0.14)], a = (i / n) * T, b = a + T / n / 2, c = a + T / n; k.o('matte', G.merge(G.tube([p(a, h - 0.6), p(b, 0.7)], 0.09, WHITE, 4), G.tube([p(b, 0.7), p(c, h - 0.6)], 0.09, WHITE, 4))); } k.o('col', G.cyl(r, r, h, WHITE, 18), M.t(0, h / 2, 0)); return k.done('bounce'); });
  def('trophy', ({ color = '#ffc93a', base = '#6a4fc8' } = {}) => { const k = new Kit(); k.box('gloss', 3.6, 1.2, 3.6, 0, 0, 0, base, { r: 0.15, solid: true }).box('metal', 2.2, 0.6, 0.06, 0, 0.3, -1.81, '#ffe9a0', { r: 0.02 }); k.o('metal', spin([[1.55, 8.4], [1.5, 8.1], [1.6, 8.1], [1.95, 9], [2.15, 9], [2.05, 7.4], [1.7, 5.8], [0.9, 4.6], [0.4, 4], [0.38, 2.9], [0.7, 2.2], [1.45, 1.6], [1.45, 1.2]].slice(3), color, 18)); k.o('metal', spin([[0, 7.8], [1.95, 7.8]], '#ffe9a0', 18)); for (const s of [-1, 1]) k.o('metal', G.tube(Array.from({ length: 8 }, (_, i) => { const a = 1.38 - (i / 7) * 3.1; return [s * (1.75 + Math.cos(a) * 1.05), 7.1 + Math.sin(a) * 1.05, 0]; }), 0.18, color, 6)); k.o('gloss', flat(G.star(0.95, 0.47), WHITE), M.mul(M.t(0, 7.2, -2.03), M.rx(-0.2), M.ry(Math.PI))); k.o('col', spin([[0, 9], [2.1, 9], [1.8, 5.8], [0.5, 4], [1.4, 1.2]], WHITE, 10)); return k.done(); });
  def('globe', ({ sea = '#35aef5', land = '#5fd36a', base = '#ff9a2e' } = {}) => {
    const k = new Kit(), r = 4, Y = 7.4, tilt = M.mul(M.t(0, Y, 0), M.rz(-0.4)); k.o('gloss', puck(3, 0.9, 0.25, base, 18)); k.o('gloss', spin([[0.5, 2.6], [0.6, 1.6], [1.2, 0.9]], base, 10)); k.o('gloss', blob(8, 8, 8, sea, 20, 12), tilt); // rough outlines of the continents: [longitude, latitude]
    const L = [[[-165, 65], [-125, 70], [-85, 68], [-60, 52], [-80, 32], [-82, 26], [-97, 26], [-90, 16], [-80, 9], [-105, 20], [-118, 34], [-125, 48], [-150, 58]], [[-78, 8], [-60, 9], [-36, -6], [-40, -22], [-58, -38], [-68, -54], [-74, -48], [-71, -20], [-80, -4]], [[-15, 14], [-8, 34], [10, 36], [32, 31], [43, 12], [51, 11], [40, -8], [34, -26], [19, -34], [12, -16], [8, 4], [-8, 5]], [[-9, 38], [0, 50], [10, 58], [28, 70], [60, 70], [70, 55], [50, 40], [36, 37], [22, 38], [8, 44]], [[60, 70], [105, 76], [170, 68], [160, 60], [138, 52], [122, 38], [120, 24], [106, 10], [98, 14], [88, 22], [78, 8], [70, 22], [56, 26], [44, 14], [36, 34], [50, 42], [66, 54]], [[114, -22], [130, -12], [142, -11], [153, -27], [145, -38], [130, -32], [116, -34]], [[-55, 60], [-20, 70], [-25, 82], [-60, 80]]];
    const dir = ([a, b]) => { const u = (a * Math.PI) / 180, v = (b * Math.PI) / 180; return [Math.cos(v) * Math.sin(u + 2.6), Math.sin(v), Math.cos(v) * Math.cos(u + 2.6)]; }; for (const s of L) { const p = s.map(dir), g = G.empty(), c = MC.col(land), v = (d, u) => put(g, V.mul(d, r * u), d, c), N = p.length; for (const t of ear(s.slice().reverse())) { const q = t.map((i) => p[N - 1 - i]), m = [0, 1, 2].map((i) => V.norm(V.add(q[i], q[(i + 1) % 3]))); for (const f of [[q[0], m[0], m[2]], [m[0], q[1], m[1]], [m[2], m[1], q[2]], [m[0], m[1], m[2]]]) for (const d of f) v(d, 1.028); } k.o('gloss', g, tilt); }
    k.at(tilt, () => { k.o('metal', G.tube(Array.from({ length: 13 }, (_, i) => { const a = -H + (i / 12) * Math.PI; return [Math.cos(a) * 4.45, Math.sin(a) * 4.45, 0]; }), 0.2, '#ffd23a', 6)); for (const s of [-1, 1]) k.o('metal', puck(0.35, 0.5, 0.1, '#ffd23a', 8), M.t(0, s > 0 ? 4 : -4.5, 0)); }); k.o('col', blob(8, 8, 8, WHITE, 10, 8), M.t(0, Y, 0)).o('col', G.cyl(1, 3, 2.8, WHITE, 10), M.t(0, 1.4, 0)); return k.done();
  });
  def('guitar', ({ color = '#ff9a3a', top = '#ffd08a', lean = 0.2, stand = true } = {}) => {
    const k = new Kit(), n = 28, out = (m) => Array.from({ length: n }, (_, i) => { const a = (i / n) * T - H, s = Math.sin(a), c = Math.cos(a), w = s < 0 ? 7 : 5.4, q = 1 - 0.3 * Math.exp(-Math.pow((s - 0.22) / 0.26, 2)); return [Math.sign(c) * Math.pow(Math.abs(c), 0.8) * w * q * m, 9.2 + s * (s < 0 ? 8.8 : 8.6) * (1 - (1 - m) * 0.8)]; });
    k.at(M.mul(M.t(0, 0.35, -3), M.rx(lean)), () => { k.o('gloss', slab(out(1), 3.4, top, color, true)); const S = slab(out(1), 3.4, WHITE); k.o('col', S); const F = (g, y, z = 0) => k.o('gloss', g, M.mul(M.t(0, y, -1.72 - z), M.ry(Math.PI))); { const a = out(1), b = out(0.95), g = G.empty(); for (let i = 0; i < n; i++) { const j = (i + 1) % n; q4(g, [a[i][0], a[i][1], -1.73], [a[j][0], a[j][1], -1.73], [b[j][0], b[j][1], -1.73], [b[i][0], b[i][1], -1.73], [0, 0, -1], WHITE); } k.o('gloss', g); }
      F(flat(oval(2.35, 2.35, 18), '#ff5a6e'), 12); F(flat(oval(2.05, 2.05, 18), WHITE), 12, 0.012); F(flat(oval(1.85, 1.85, 18), '#54305a'), 12, 0.024); k.box('matte', 5, 0.9, 0.5, 0, 5.2, -1.85, '#8a4f3a', { r: 0.12 }); k.box('matte', 1.9, 16.6, 0.9, 0, 14.6, -2, '#8a4f3a', { r: 0.2 }).box('matte', 1.6, 14, 1, 0, 17.6, -1.4, color, { r: 0.4 }); for (let i = 0; i < 10; i++) k.box('metal', 1.92, 0.12, 0.1, 0, 30.4 - i * 1.28, -2.48, STEEL, { r: 0.02 }); for (const y of [27.2, 24.7, 22.2]) k.o('gloss', flat(oval(0.22, 0.22, 8), WHITE), M.mul(M.t(0, y, -2.47), M.ry(Math.PI)));
      k.box('gloss', 2.9, 6, 0.8, 0, 31.2, -1.75, color, { r: 0.35 }); k.box('matte', 1.95, 0.3, 0.6, 0, 31.1, -2.2, WHITE, { r: 0.08 }); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { k.o('metal', G.tube([[s * 1.3, 32.4 + i * 1.7, -1.75], [s * 2.2, 32.4 + i * 1.7, -1.75]], 0.13, STEEL, 5)); k.box('gloss', 0.5, 0.9, 0.35, s * 2.3, 31.95 + i * 1.7, -1.75, WHITE, { r: 0.12 }); } for (let i = 0; i < 6; i++) { const x = (i - 2.5) * 0.27; k.o('metal', G.tube([[x * 1.2, 5.7, -2.2], [x, 31.3, -2.62]], 0.035, WHITE, 3)); } k.wall(2, 22.6, 1.4, 0, 14.6, -1.9); });
    if (stand) { const f = (a, b) => k.bar('metal', a, b, 0.28, '#7a6ad8', 6, { solid: true }); for (const s of [-1, 1]) { f([s * 3, 0.3, -5.2], [s * 3, 0.3, 4.6]); f([s * 3, 0.3, -5.2], [s * 3, 1.6, -5.4]); f([s * 3, 0.3, 4.6], [s * 1.2, 9, 0.8]); } f([-3, 0.3, 4.6], [3, 0.3, 4.6]); f([-1.2, 9, 0.8], [1.2, 9, 0.8]); } return k.done();
  });

  // ==================== small things ====================
  const along = M.rx(-H); // turns a shape standing on Y to point along -Z
  def('pencil', ({ l = 7.5, color = '#ffc21a' } = {}) => { const k = new Kit(), r = 0.16, L = (p, c, s = 6) => k.o('gloss', spin(p, c, s), M.mul(M.t(0, r, 0), along)); const z = l / 2; L([[0.04, z - 0.18], [r, z - 0.75]], WOOD_L); L([[0, z], [0.045, z - 0.18]], INK); L([[r, z - 0.75], [r, -z + 0.55]], (i) => (i % 2 ? color : lt(color, 0.2))); L([[r * 1.04, -z + 0.55], [r * 1.04, -z + 0.22]], STEEL, 8); L([[r, -z + 0.22], [r, -z + 0.05], [0, -z]], '#ff7fa6', 8); return k.pass(); });
  def('crayon', ({ color = '#ff4d5e', l = 3.6 } = {}) => { const k = new Kit(), z = l / 2, d = dk(color, 0.3); k.o('matte', spin([[0.05, z], [0.1, z - 0.42], [0.16, z - 0.45], [0.16, z - 0.62], [0.16, z - 0.62], [0.172, z - 0.62], [0.172, z - 0.62], [0.172, z - 0.85], [0.172, z - 0.95], [0.172, -z + 0.55], [0.172, -z + 0.45], [0.172, -z + 0.2], [0.172, -z + 0.2], [0.16, -z + 0.2], [0.16, -z], [0, -z]], (i, j) => (j === 7 || j === 9 ? d : j === 6 || j === 8 || j === 10 ? lt(color, 0.22) : color), 8), M.mul(M.t(0, 0.172, 0), along)); return k.pass(); });
  def('marker', ({ color = '#2fb4f5', l = 5.5 } = {}) => { const k = new Kit(), z = l / 2; k.o('gloss', spin([[0, z], [0.3, z - 0.05], [0.35, z - 0.2], [0.35, z - 1.7], [0.35, z - 1.7], [0.3, z - 1.72], [0.3, -0.2], [0.3, -1.2], [0.3, -z + 0.1], [0.24, -z], [0, -z]], (i, j) => (j < 4 ? color : j === 6 ? lt(color, 0.35) : WHITE), 12), M.mul(M.t(0, 0.35, 0), along)); k.box('gloss', 0.14, 0.08, 1.1, 0, 0.66, -z + 0.9, color, { r: 0.03 }); return k.pass(); });
  def('eraser', ({ color = '#ff7fa6' } = {}) => { const k = new Kit(); k.box('matte', 2.2, 0.46, 0.94, 0, 0.02, 0, color, { r: 0.12 }).box('matte', 1.3, 0.5, 1, 0.4, 0, 0, '#2fb4f5', { r: 0.03 }).box('matte', 0.3, 0.504, 1.004, 0.4, -0.001, 0, WHITE, { r: 0.03 }); k.wall(2.2, 0.5, 1, 0, 0, 0); return k.done(); });
  def('paperclip', ({ color = '#ff6fb5' } = {}) => { const k = new Kit(), U = (x, z, r, a, b) => Array.from({ length: 5 }, (_, i) => { const t = a + ((b - a) * i) / 4; return [x + Math.cos(t) * r, 0.04, z + Math.sin(t) * r]; }); k.o('metal', G.tube([[-0.11, 0.04, 0.25], ...U(0, -0.32, 0.11, Math.PI, T), ...U(-0.03, 0.42, 0.15, 0, Math.PI).map((p) => p), ...U(0, -0.45, 0.19, Math.PI, T), [0.19, 0.04, 0.35]], 0.035, color, 4)); return k.pass(); });
  def('button', ({ color = '#ff5a7a', r = 0.45 } = {}) => { const k = new Kit(); k.o('gloss', spin([[0, 0.09], [r * 0.66, 0.09], [r * 0.78, 0.15], [r * 0.92, 0.15], [r, 0.09], [r, 0.03], [r * 0.9, 0]], (i, j) => (j < 1 ? lt(color, 0.2) : color), 14)); for (const x of [-1, 1]) for (const z of [-1, 1]) k.o('matte', flat(oval(r * 0.13, r * 0.13, 6), dk(color, 0.6)), M.mul(M.t(x * r * 0.24, 0.1, z * r * 0.24), FLOOR)); return k.pass(); });
  def('coin', ({ r = 0.5, color = '#ffcf3a' } = {}) => { const k = new Kit(), h = 0.07; k.o('metal', spin([[0, h * 0.75], [r * 0.82, h * 0.75], [r * 0.84, h], [r * 0.96, h], [r, h * 0.8], [r, 0]], color, 16)); k.o('metal', flat(G.star(r * 0.55, r * 0.27), lt(color, 0.5)), M.mul(M.t(0, h * 0.8, 0), FLOOR)); return k.pass(); });
  def('spool', ({ color = '#ff5a7a' } = {}) => { const k = new Kit(); k.o('gloss', spin([[0.5, 1.2], [0.56, 0.9], [0.5, 0.7], [0.56, 0.5], [0.5, 0.2]], (i, j) => (j % 2 ? color : lt(color, 0.15)), 12)); for (const y of [0, 1.18]) k.o('matte', puck(0.7, 0.22, 0.05, WOOD_L, 12), M.t(0, y, 0)); k.o('matte', flat(oval(0.2, 0.2, 8), '#6a4a5a'), M.mul(M.t(0, 1.41, 0), FLOOR)); k.o('col', G.cyl(0.7, 0.7, 1.4, WHITE, 10), M.t(0, 0.7, 0)); return k.done(); });
  def('sticky', ({ color = '#ffe14a' } = {}) => { const k = new Kit(); k.box('matte', 3, 0.5, 3, 0, 0, 0, color, { r: 0.02 }); for (const y of [0.13, 0.26, 0.39]) k.box('matte', 3.02, 0.02, 3.02, 0, y, 0, dk(color, 0.12), { r: 0.005 }); k.o('matte', skin([[1.5, 0.52], [0.4, 0.52], [-0.7, 0.56], [-1.5, 0.78]].map(([z, y]) => [[-1.5, y, -z], [1.5, y, -z]]), lt(color, 0.25), { closed: false, up: [0, 1, 0] })); k.o('matte', flat(oval(0.8, 0.8, 14), dk(color, 0.18)), M.mul(M.t(0, 0.535, -0.45), FLOOR)); for (const x of [-0.28, 0.28]) k.o('matte', flat(oval(0.09, 0.14, 8), INK), M.mul(M.t(x, 0.55, -0.62), FLOOR)); k.o('matte', ribbon(Array.from({ length: 7 }, (_, i) => { const a = 0.4 + (i / 6) * (Math.PI - 0.8); return [Math.cos(a) * 0.45, 0.555, -0.42 + Math.sin(a) * 0.4]; }), Array(7).fill([0, 1, 0]), 0.08, INK)); k.wall(3, 0.6, 3, 0, 0, 0); return k.done(); });
  def('scissors', ({ color = '#ff5a3a' } = {}) => { const k = new Kit(); for (const s of [-1, 1]) k.at(M.mul(M.t(0, s > 0 ? 0.03 : 0.12, 0), M.ry(s * 0.2)), () => { k.o('metal', slab([[-0.02, -3.6], [0.36, -1.5], [0.32, 0.6], [-0.3, 0.6], [-0.2, -1.5]].map(([x, z]) => [x * s, -z]), 0.07, STEEL), M.mul(M.t(0, 0.05, 0), FLOOR)); k.o('gloss', G.tube([[0, 0.12, 0.3], [-s * 0.15, 0.12, 1.4]], 0.17, color, 6)); k.o('gloss', G.xf(G.torus(0.62, 0.16, color, 12, 5), M.mul(M.t(-s * 0.22, 0.13, 2.2), M.s(1, 1, 1.35)))); }); k.o('metal', bolt(0.2, 0.1, '#ffd23a', 8), M.t(0, 0.22, 0)); return k.pass(); });

  // ==================== desk and room things ====================
  def('alarmClock', ({ color = '#ff4d5e' } = {}) => { const k = new Kit(); k.at(M.t(0, 2.35, 0), () => { k.o('gloss', spin([[1.6, 0.95], [1.85, 0.95], [1.95, 0.8], [1.95, -0.7], [1.7, -0.9], [0, -0.9]], color, 20), M.rx(-H)); k.at(M.mul(M.t(0, 0, -0.86), M.ry(Math.PI)), () => { k.o('gloss', flat(oval(1.65, 1.65, 20), WHITE)); for (let i = 0; i < 12; i++) k.o('gloss', rect(i % 3 ? 0.08 : 0.15, i % 3 ? 0.22 : 0.36, INK, 0.01), M.mul(M.rz((-i * T) / 12), M.t(0, 1.35, 0))); k.o('gloss', rect(0.15, 0.85, INK, 0.02), M.mul(M.rz(1.05), M.t(0, 0.38, 0))); k.o('gloss', rect(0.11, 1.2, color, 0.03), M.mul(M.rz(-0.55), M.t(0, 0.52, 0))); k.o('gloss', flat(oval(0.16, 0.16, 8), INK, 0.04)); }); for (const s of [-1, 1]) { k.at(M.mul(M.rz(-s * 0.62)), () => { k.o('metal', spin([[0, 2.75], [0.55, 2.62], [0.9, 2.25], [0.95, 1.98], [0, 1.98]], '#ffd23a', 12)); k.bar('metal', [0, 1.8, 0], [0, 2.1, 0], 0.12, STEEL, 6); }); k.bar('gloss', [s * 0.9, -1.5, 0], [s * 1.45, -2.33, 0], 0.22, color, 6, { r2: 0.15 }); } k.o('metal', G.tube([[-1.2, 2.3, 0.1], [-0.8, 2.75, 0.1], [0.8, 2.75, 0.1], [1.2, 2.3, 0.1]], 0.1, STEEL, 5)); k.bar('metal', [0, 1.9, 0], [0, 2.4, 0], 0.1, STEEL, 5); k.box('metal', 0.6, 0.25, 0.25, 0, 2.3, 0, STEEL, { r: 0.08 }); }); k.wall(3.8, 4.2, 1.8, 0, 0, 0).wall(2.6, 5, 1.2, 0, 0, 0); return k.done(); });
  def('deskLamp', ({ color = '#ffb21a', on = true } = {}) => { const k = new Kit(), A = [0, 1, 1.6], B = [0, 9.4, 4], C = [0, 16, -1.5]; k.o('gloss', puck(3, 0.9, 0.3, color, 18), M.t(0, 0, 1.4)); k.o('col', G.cyl(3, 3, 0.9, WHITE, 12), M.t(0, 0.45, 1.4)); for (const s of [-0.35, 0.35]) { k.bar('metal', V.add(A, [s, 0, 0]), V.add(B, [s, 0, 0]), 0.17, STEEL, 6); k.bar('metal', V.add(B, [s, 0, 0]), V.add(C, [s, 0, 0]), 0.17, STEEL, 6); } for (const p of [A, B, C]) k.o('gloss', puck(0.7, 1.3, 0.15, dk(color, 0.25), 10), M.mul(M.t(p[0] + 0.65, p[1], p[2]), M.rz(H))); k.o('col', G.merge(G.tube([A, B], 0.55, WHITE, 5), G.tube([B, C], 0.55, WHITE, 5))); k.at(M.mul(M.t(0, 15.9, -2.2), M.rx(0.55)), () => { const S = [[0, 2], [0.8, 1.95], [1, 1.3], [1.1, 0.7], [2.9, -2.6], [2.95, -2.8]]; k.o('gloss', spin(S, color, 18)); k.o('gloss', spin([[2.8, -2.8], [1, 0.4]], on ? glow('#fff3c0', 0.6) : WHITE, 18)); k.o('gloss', blob(1.9, 2.2, 1.9, on ? glow('#fffbe0', 1) : WHITE, 10, 7), M.t(0, -1.3, 0)); k.o('col', spin([[0, 2], [1, 1.3], [2.95, -2.8], [0, -2.8]], WHITE, 10)); }); return k.done(); });
  def('lampShade', ({ r = 7, h = 9, color = '#ffe08a', base = '#ff6f91', total = 20, on = true } = {}) => { const k = new Kit(), y0 = total - h, c = (q, g) => (on ? glow(q, g) : q); k.o('gloss', spin([[0.45, y0 + 1.5], [0.5, y0 - 0.6], [1.5, y0 - 1.6], [3, y0 * 0.55], [3.1, y0 * 0.38], [2, 1.6], [1.6, 1.1], [2.9, 0.8], [3, 0.5], [2.9, 0], [0, 0]], (i, j) => (j === 3 ? WHITE : base), 18)); const S = [[r * 0.66, total], [r, y0]], g = spin([S[0], [r * 0.68, total - 0.5], [r * 0.98, y0 + 0.6], S[1]], (i, j) => (j === 1 ? c(color, 0.3) : lt(color, 0.6)), 24); k.o('matte', g); k.o('col', spin(S, WHITE, 18)); const I = spin([S[1].map((v, i) => (i ? v : v - 0.12)), [r * 0.65, total]], c('#fff2c0', 0.55), 24); k.o('matte', I); k.o('gloss', blob(2.4, 3, 2.4, c('#fffbe0', 1), 10, 7), M.t(0, y0 + 3, 0)); for (const a of [0, 1, 2]) k.o('metal', G.tube([[0, total - 0.6, 0], [Math.cos((a * T) / 3) * r * 0.67, total - 0.3, Math.sin((a * T) / 3) * r * 0.67]], 0.1, '#ffcf5a', 4)); k.o('metal', blob(0.9, 1, 0.9, '#ffcf5a', 8, 5), M.t(0, total - 0.4, 0)); k.o('col', spin([[0, y0], [0.6, y0], [1.5, y0 - 1.6], [3.1, y0 * 0.42], [2, 1.4], [3, 0.6], [3, 0]], WHITE, 10)); return k.done(); });
  def('headphones', ({ color = '#ff5ac0', pad = '#4b4a86' } = {}) => { const k = new Kit(), Y = 1.25; k.o('gloss', G.tube(Array.from({ length: 15 }, (_, i) => { const a = (i / 14) * Math.PI; return [Math.cos(a) * 3.1, Y, 0.3 + Math.sin(a) * 3.1]; }), 0.28, color, 6)); k.o('matte', G.tube(Array.from({ length: 9 }, (_, i) => { const a = 0.45 + (i / 8) * (Math.PI - 0.9); return [Math.cos(a) * 2.85, Y, 0.3 + Math.sin(a) * 2.85]; }), 0.36, pad, 6)); for (const s of [-1, 1]) { k.box('metal', 0.18, 0.5, 2, s * 3.12, 1, -0.7, STEEL, { r: 0.06 }); k.at(M.mul(M.t(s * 3.1, Y, -2.3), M.rz(s * H)), () => { k.o('gloss', spin([[1.25, 0.35], [1.25, -0.1], [0.95, -0.37], [0, -0.4]], color, 14)); k.o('matte', spin([[0, 0.6], [0.65, 0.75], [1.0, 0.95], [1.25, 0.75], [1.25, 0.35]], pad, 14)); }); k.wall(1.7, 2.5, 2.5, s * 3.1, 0, -2.3); } k.o('col', G.tube(Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * Math.PI; return [Math.cos(a) * 3.1, 0.75, 0.3 + Math.sin(a) * 3.1]; }), 0.78, WHITE, 4)); return k.done(); });
  def('gamepad', ({ color = '#7a6aff' } = {}) => { const k = new Kit(), d = '#3f3a6a'; k.o('gloss', blob(5.4, 1.4, 3, color, 16, 7, 0.6), M.t(0, 0.9, -0.3)); for (const s of [-1, 1]) { k.o('gloss', blob(1.8, 1.4, 3.6, color, 9, 6, 0.85), M.mul(M.t(s * 2.05, 0.75, 0.6), M.ry(s * 0.25))); k.o('gloss', bolt(0.6, 0.1, dk(color, 0.3), 12), M.t(s * 0.85, 1.52, 0.35)); k.o('gloss', spin([[0, 0.42], [0.32, 0.46], [0.4, 0.38], [0.36, 0.28], [0.16, 0.2], [0.16, 0]], d, 10), M.t(s * 0.85, 1.55, 0.35)); k.box('gloss', 1.2, 0.4, 0.5, s * 1.75, 0.95, -1.65, d, { r: 0.12 }); } k.box('gloss', 1, 0.16, 0.34, -1.75, 1.52, -0.5, d, { r: 0.05 }).box('gloss', 0.34, 0.16, 1, -1.75, 1.525, -0.5, d, { r: 0.05 }); [[0, -0.38], [0.38, 0], [0, 0.38], [-0.38, 0]].forEach(([x, z], i) => k.o('gloss', bolt(0.22, 0.18, CANDY[[3, 0, 4, 2][i]], 8), M.t(1.75 + x, 1.5, -0.5 + z))); k.box('gloss', 0.7, 0.08, 0.4, 0, 1.57, -0.7, glow('#8ff0ff', 0.6), { r: 0.03 }); k.wall(5.6, 1.5, 3.4, 0, 0, 0); return k.done(); });
  const screen = (k, w, h, seed = 0) => { const c = (q, g = 0.85) => glow(q, g); k.o('gloss', skin([[[-w / 2, 0, 0], [w / 2, 0, 0]], [[-w / 2, h * 0.45, 0], [w / 2, h * 0.45, 0]], [[-w / 2, h, 0], [w / 2, h, 0]]], (i, j) => (j ? c('#5fb8ff') : c('#8fd6ff')), { closed: false, up: [0, 0, 1] })); const at = (sh, q, z) => k.o('gloss', flat(sh, c(q)), M.t(0, 0, z)); at([[-w / 2, 0], [w / 2, 0], [w / 2, h * 0.2], [w * 0.2, h * 0.34], [-w * 0.1, h * 0.2], [-w * 0.35, h * 0.3], [-w / 2, h * 0.18]], '#6fd86a', 0.012); at(oval(h * 0.1, h * 0.1, 12).map((p) => [p[0] + w * 0.33, p[1] + h * 0.78]), '#fff0a0', 0.012); const win = (x, y, a, b, q, z) => { k.o('gloss', rect(a, b, c(WHITE), z), M.t(x, y, 0)); k.o('gloss', rect(a, b * 0.16, c(q), z + 0.012), M.t(x, y + b * 0.42, 0)); for (let i = 0; i < 3; i++) k.o('gloss', rect(a * (0.7 - i * 0.12), b * 0.08, c('#c8d4f0'), z + 0.012), M.t(x - a * 0.08 * i, y + b * (0.18 - i * 0.2), 0)); }; win(-w * 0.18, h * 0.58, w * 0.42, h * 0.5, '#ff6f91', 0.024); if (seed) win(w * 0.18, h * 0.42, w * 0.34, h * 0.42, '#8a63f2', 0.05); };
  const keys = (k, w, d, rows, cols, y0, y1, z0, hh, c, hue) => { const u = w / cols, v = d / rows, g = G.empty(); for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { let a = i, b = i + 1; if (j === rows - 1) { if (i > 3 && i < cols - 4) continue; if (i === 3) b = cols - 4; } const x0 = -w / 2 + a * u + 0.05, x1 = -w / 2 + b * u - 0.05, z = z0 + j * v + 0.05, e = z + v - 0.1, y = MC.lerp(y0, y1, (j + 0.5) / rows), t = y + hh, s = Math.min(0.12, hh * 0.6), q = j === 0 && i === 0 ? CANDY[0] : i === cols - 1 && j === 2 ? CANDY[3] : i === 3 && j === rows - 1 ? hue : c; q4(g, [x0 + s, t, z + s], [x1 - s, t, z + s], [x1 - s, t, e - s], [x0 + s, t, e - s], [0, 1, 0], q); if (hh > 0.1) { q4(g, [x0, y, e], [x1, y, e], [x1 - s, t, e - s], [x0 + s, t, e - s], [0, 0.4, 0.9], q); q4(g, [x0, y, z], [x1, y, z], [x1 - s, t, z + s], [x0 + s, t, z + s], [0, 0.4, -0.9], q); q4(g, [x0, y, z], [x0, y, e], [x0 + s, t, e - s], [x0 + s, t, z + s], [-0.9, 0.4, 0], q); q4(g, [x1, y, z], [x1, y, e], [x1 - s, t, e - s], [x1 - s, t, z + s], [0.9, 0.4, 0], q); } } k.o('gloss', g); };
  // you sit at -Z: keys in front, screen at the back (+Z) facing -Z
  def('laptop', ({ color = '#cfd9ee', w = 13, d = 9, tilt = 0.3 } = {}) => { const k = new Kit(); k.box('gloss', w, 0.6, d, 0, 0, 0, color, { r: 0.18, solid: true }); k.at(M.ry(Math.PI), () => { keys(k, w - 1.6, d * 0.5, 5, 13, 0.61, 0.61, -d * 0.42, 0.06, '#4b4a86', '#4b4a86'); k.o('gloss', rect(w * 0.32, d * 0.26, lt(color, 0.35)), M.mul(M.t(0, 0.615, d * 0.29), FLOOR)); }); k.at(M.mul(M.t(0, 0.5, d / 2 - 0.2), M.rx(tilt)), () => { k.box('gloss', w, 8.6, 0.32, 0, 0, 0, color, { r: 0.14, solid: true }); k.at(M.mul(M.t(0, 0.55, -0.175), M.ry(Math.PI)), () => screen(k, w - 0.8, 7.6)); k.o('gloss', flat(sc(HEART, 0.9), '#ff6f91'), M.t(0, 4.4, 0.17)); }); k.o('gloss', G.cyl(0.24, 0.24, w * 0.8, dk(color, 0.2), 8), M.mul(M.t(0, 0.6, d / 2 - 0.2), M.rz(H))); return k.done(); });
  def('monitor', ({ color = '#4b4a86', w = 22, h = 17 } = {}) => { const k = new Kit(), s = h - 13.4; k.box('gloss', 9, 0.6, 6.4, 0, 0, 0.3, color, { r: 0.2, solid: true }).box('gloss', 2.4, h * 0.6, 0.9, 0, 0.4, 1.8, color, { r: 0.25, solid: true }); k.box('gloss', w, h - s, 1, 0, s, 0.8, color, { r: 0.3, solid: true }).box('gloss', w * 0.6, h * 0.45, 1, 0, s + 2.5, 1.5, dk(color, 0.2), { r: 0.4 }); k.at(M.mul(M.t(0, s + 1.3, 0.28), M.ry(Math.PI)), () => screen(k, w - 1.2, h - s - 1.9, 1)); k.o('gloss', flat(oval(0.2, 0.2, 8), glow('#8fff9a', 1)), M.mul(M.t(-w / 2 + 1.2, s + 0.65, 0.28), M.ry(Math.PI))); return k.done(); });
  def('keyboard', ({ color = '#5cc8f5', key = '#fffaf2', accent = '#ff6fb5' } = {}) => { const k = new Kit(); k.at(M.ry(Math.PI), () => { k.at(M.id(), () => { k.o('gloss', G.xf(hill([[2.75, 0.38], [-2.75, 0.72]], 17, dk(color, 0.12), color), M.id())); keys(k, 16.3, 5, 5, 15, 0.7, 0.4, -2.5, 0.28, key, accent); }); }); k.at(M.ry(Math.PI), () => k.o('col', hill([[2.75, 0.62], [-2.75, 1]], 17, WHITE, WHITE))); return k.done(); });
  // a row of standing books, spines facing -Z. even: all the same height, for a level road on top
  def('books', ({ n = 6, len = 0, seed = 1, even = false, h = 9 } = {}) => { const k = new Kit(), R = MC.rng(seed * 31 + 3), L = []; let x = 0; for (let i = 0; len ? x < len - 0.6 : i < n; i++) { let t = 0.9 + R() * 1; if (len && len - x - t < 0.9) t = len - x; L.push([x, t, even ? h - 0.02 * (i % 2) : h - R() * 1.8, 6 - R() * 0.5, CANDY[Math.floor(R() * 8)]]); x += t; } for (const [a, t, hh, d, c] of L) { const X = a - x / 2 + t / 2, tr = lt(c, 0.65); k.box('matte', t - 0.03, hh, d, X, 0, (d - 6) / 2 + (6 - d), c, { r: Math.min(0.12, t * 0.2) }); k.o('matte', rect(t - 0.32, d - 0.35, PAGE), M.mul(M.t(X, hh + 0.012, 3 - d / 2 + 0.05), FLOOR)); for (const [u, v] of [[0.13, 0.05], [0.8, 0.05], [0.5, 0.26]]) k.o('matte', rect(t - (v > 0.1 ? 0.45 : 0.1), hh * v, tr), M.mul(M.t(X, hh * u, 3 - d - 0.015), M.ry(Math.PI))); k.wall(t, hh, d, X, 0, 3 - d / 2); } return k.done(); });
  def('plant', ({ h = 14, pot = '#ff8a5a', leaf = '#3fc45f' } = {}) => { const k = new Kit(), s = h / 14, R = MC.rng(4); k.at(M.s(s), () => { k.o('gloss', spin([[2.4, 5], [2.9, 5.1], [3, 4.9], [3, 4.1], [2.7, 4], [2.7, 4], [2.05, 0.3], [1.9, 0], [0, 0]], (i, j) => (j < 4 ? lt(pot, 0.2) : pot), 16)); k.o('matte', spin([[0, 4.7], [2.5, 4.6]], '#7a4a4a', 12)); for (let i = 0; i < 11; i++) { const a = i * 2.4, up = 1.35 - i * 0.09, L = 6.6 + R() * 2.4, w = 1.25 + R() * 0.4, c = i % 3 ? leaf : lt(leaf, 0.25); const rows = [0, 0.25, 0.5, 0.75, 1].map((t) => { const e = up - t * t * (0.5 + i * 0.07), ro = 0.3 + Math.cos(e) * t * L * 0.9, y = 4.6 + Math.sin(e * 0.75 + 0.35) * t * L * 1.15 - t * t * i * 0.16, q = Math.sin(Math.pow(t, 0.75) * Math.PI) * w + 0.05 + (t < 0.1 ? 0.1 : 0); return [[-q, y + q * 0.35, -ro], [0, y, -ro], [q, y + q * 0.35, -ro]]; }); k.o('matte', skin(rows, (u) => (u ? c : dk(c, 0.1)), { closed: false, up: [0, 1, 0.3] }), M.ry(a)); } k.o('col', G.cyl(3, 2, 5, WHITE, 12), M.t(0, 2.5, 0)); }); return k.done(); });
  Object.defineProperty(P, '__names', { value: names, enumerable: false });
})();

/* ==================== TABLE (default options) ====================
  Sizes are of everything you see, flaps and handles included, in inches: width X x height Y x length Z.
  Every option can be left out. Results are cached and shared: never change them.
  name         size               triangles  collision and notes
  book         6.0 x 1.3 x 9.0       162  one box, flat top at t
  bookOpen     12.0 x 3.0 x 9.0      570  solid tent, starts at 0.02
  magazine     8.5 x 1.1 x 11.0      154  0.15 slab; the curled corner is only for show
  ruler        1.3 x 0.2 x 12.0      318  0.15 slab
  yardstick    1.7 x 0.3 x 36.0      546  0.25 slab
  skateboard   8.0 x 6.1 x 31.0     1672  real deck shape, top 4.2 (nose and tail 6); room to ride under it between the trucks, 3.7 high
  miniRamp     8.0 x 3.6 x 6.0       272  solid ramp, 0 to h, steepest about 52 degrees; open edge at the lip
  halfPipe     22.1 x 6.2 x 30.1     750  solid; w = opening, decks outside it: total width w + 2 deck; steepest 60 degrees; floor 0.05
  trackStrip   2.6 x 0.5 x 24.0       68  floor 0.1, walls 0.45
  trackCurve   13.3 x 1.1 x 13.3     252  starts at the origin going -Z, bends right for deg > 0; result has end {x,z,h}; bank fades in and out
  trackRamp    2.6 x 8.4 x 24.0      672  extra: smooth S from 0 at +Z to h at -Z, on legs; legs:false
  trackPier    3.2 x 8.0 x 2.0       264  extra: stand h high for raised track
  plank        4.0 x 0.6 x 24.0      140  extra: slab {w,l,t}
  paperTube    4.2 x 4.2 x 11.0      400  hollow; clear height 2r - 0.2; lip 0.1
  tape         1.1 x 4.1 x 4.0       404  hollow ring; hole = its radius (0.6 r)
  cardBox      23.8 x 10.0 x 28.6    448  hollow; open:'end' opens at -Z; flaps on the ground reach out about 4.5 as a ramp; open:'none' is taped shut
  shoeBox      7.5 x 4.5 x 13.0      374  lid:'on' solid box; 'beside' | 'off' hollow, 4.4 deep; the lid leans on +X
  cereal       8.2 x 12.0 x 2.6      632  box
  dresser      36.0 x 34.0 x 31.7   1588  drawers full of clothes: solid to the rim; open = inches from the bottom drawer up; they come out to -Z
  nightstand   18.0 x 22.0 x 22.7    648  as dresser, open:[lower, upper]
  desk         48.0 x 29.0 x 24.1    908  top, legs, drawer block (+X); knees space 30 wide, back panel from 18.6 up
  bookshelf    36.0 x 62.0 x 11.0   1512  shelves plus a ledge about 4 wide in front of the books; shelf tops at 3.5 + i*(h-3.5)/shelves; fill 0..1, seed
  chair        16.0 x 36.0 x 16.8    624  seat 18, legs, rungs (1 wide) at 5.8 and 8.1, slats; cushion colour optional
  stool        12.0 x 12.1 x 12.0    288  seat, 4 slanted legs, rungs at 4.6
  deskChair    21.1 x 37.6 x 23.9   1256  seat about 18, five feet, back at +Z
  bed          45.8 x 43.1 x 78.4   1496  mattress level 22.2, posts, headboard (+Z), pillow; clear 10 under it
  toyChest     30.5 x 30.9 x 21.9   1426  solid to 14.2 (full of toys), rim 16, lid behind at +Z
  rug          60.0 x 0.7 x 43.0     288  0.3, soft edge; round:true; pattern border (default) | stripes | dots
  beanBag      30.0 x 15.3 x 28.4    368  soft dome, 13 high, bounce
  pillow       20.0 x 5.0 x 14.0     400  soft shape
  window       39.0 x 48.0 x 5.0     454  sill 5 deep, top at 2; frame 1.6; view:false leaves the panes open
  door         38.0 x 83.0 x 3.6     866  leaf w x h, frame 3 more on both sides and on top
  outlet       2.8 x 4.5 x 0.3       120  thin box
  curtain      20.4 x 61.2 x 1.6     368  pass through; hangs from y = h to 0
  baseboard    48.0 x 4.0 x 0.5       28  box, back at z = 0
  stringLights 40.1 x 4.9 x 0.8      800  pass through; points are where the wire is held; every, sag, size
  bowl         14.0 x 4.0 x 14.0    1080  open bowl: floor 0.3, smooth to the rim at h, about 56 degrees at most
  plate        10.0 x 0.6 x 10.0     302  shallow dish, rim 0.55
  mug          4.4 x 3.8 x 3.2       430  solid cylinder and handle
  can          2.7 x 4.8 x 2.7       630  cylinder
  bottle       2.7 x 9.0 x 2.8       440  two cylinders
  glass        2.9 x 6.4 x 2.9       340  solid cone; mostly transparent mesh
  spoon        1.4 x 0.3 x 7.0        72  pass through
  fork         1.0 x 0.2 x 7.0       112  pass through
  sneaker      4.1 x 5.5 x 11.0     1228  solid shape, highest at the heel, toe at -Z
  cap          7.2 x 5.1 x 9.9       546  dome and brim; brim edge about 0.35 high at -Z
  sock         4.8 x 0.3 x 8.1       110  pass through, 0.35
  backpack     13.0 x 18.5 x 11.3   1018  two soft blobs, leans back 6 degrees
  teddy        11.9 x 16.1 x 10.7   1426  body, head, ears, legs (arms pass through)
  domino       1.0 x 2.0 x 0.4       144  box; pips:35 = three over five
  die          0.8 x 0.8 x 0.8       158  box
  letterBlock  1.8 x 1.8 x 1.8        94  box; ch = one letter or number
  brick        1.2 x 0.9 x 2.5       364  box without the studs; studs:false, h
  cards        2.5 x 3.3 x 2.5       166  solid tent; n pairs along Z
  marble       0.7 x 0.7 x 0.6       120  pass through unless r > 0.5
  ball         9.5 x 9.5 x 9.5       656  low sphere; r and color can be set
  toyCar       1.5 x 1.1 x 3.0       380  two boxes
  rocket       5.4 x 14.0 x 5.4      680  cone and fins
  dino         4.3 x 9.0 x 9.4      1096  three boxes
  xylophone    7.8 x 2.5 x 14.0      772  steps of 0.3 up towards -Z: ride straight up; mallet passes
  drum         10.0 x 5.0 x 10.0     658  cylinder, bounce
  trophy       5.9 x 9.0 x 4.3       608  simple turned shape
  globe        8.7 x 11.6 x 8.1     1120  sphere and foot
  guitar       13.5 x 37.1 x 10.6   1362  body, neck, stand
  pencil       0.3 x 0.3 x 7.5        70  pass through
  crayon       0.3 x 0.3 x 3.6       184  pass through
  marker       0.7 x 0.7 x 5.5       236  pass through
  eraser       2.2 x 0.5 x 1.0       132  box
  paperclip    0.4 x 0.1 x 1.3       128  pass through
  button       0.9 x 0.1 x 0.9       178  pass through
  coin         1.0 x 0.1 x 1.0       154  pass through
  spool        1.4 x 1.4 x 1.4       296  cylinder
  sticky       3.0 x 0.8 x 3.0       224  box
  scissors     2.0 x 0.4 x 6.8       328  pass through
  alarmClock   4.1 x 5.2 x 1.9       512  two boxes
  deskLamp     6.0 x 18.0 x 10.8     750  foot, arms, head
  lampShade    14.0 x 20.1 x 14.0    742  foot and hollow shade
  headphones   7.0 x 2.5 x 7.2       688  cups as boxes, band as tube
  gamepad      6.1 x 2.0 x 4.3       940  low box 1.5
  laptop       13.0 x 8.7 x 11.5     289  base 0.6 and screen; keys at -Z, screen faces -Z
  monitor      22.0 x 17.0 x 6.4     227  foot, stem, screen; faces -Z
  keyboard     17.0 x 0.9 x 5.5      690  smooth slope 0.62 to 1 (high side +Z)
  books        7.5 x 8.8 x 6.0       312  one box per book; len, seed, h, even:true = level top
  plant        13.9 x 13.1 x 14.0    396  pot only, leaves pass
*/
