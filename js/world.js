// world.js: the three places the races run through. Everything is human-sized (1 unit = 1 inch) and he is a mouse:
//   meadow  a back garden during a picnic, the road held up by flowerpots, canes, paint tins ...
//   candy   a kitchen worktop on baking day
//   moon    a study at night
// buildRoad() makes the checkerboard road; Stage places things around it and keeps them clear of the riding space;
// the three scene functions say what stands where. Props come from props2.js (P2) and props.js (P).
(function () {
  const MC = globalThis.MC, { M, G, V, clamp, lerp } = MC, at = MC.at, mix = MC.mix, P2 = MC.props2, P = MC.props;
  const { cbox, ball, lat, can, tube, rod, shade, mark, quadXY, hex, Part, slice } = MC.P2kit;
  const TAU = Math.PI * 2, CHUNK = 152; // cells per road chunk (76 long)

  // ---------- fast growing vertex buffer (same shape as the G geometries, but typed) ----------
  class Buf {
    constructor(v = 6000) { this.k = 0; this._p = new Float32Array(v * 3); this._n = new Float32Array(v * 3); this._c = new Float32Array(v * 4); }
    room(v) {
      const need = this.k + v, cap = this._p.length / 3; if (need <= cap) return; const to = Math.max(need, cap * 2);
      for (const [f, w] of [['_p', 3], ['_n', 3], ['_c', 4]]) { const a = new Float32Array(to * w); a.set(this[f].subarray(0, this.k * w)); this[f] = a; }
    }
    v(x, y, z, nx, ny, nz, c) { const i = this.k * 3, j = this.k * 4; this._p[i] = x; this._p[i + 1] = y; this._p[i + 2] = z; this._n[i] = nx; this._n[i + 1] = ny; this._n[i + 2] = nz; this._c[j] = c[0]; this._c[j + 1] = c[1]; this._c[j + 2] = c[2]; this._c[j + 3] = c[3] || 0; this.k++; }
    // four corners in order round the edge, one normal each (or one shared)
    quad(a, b, c, d, na, nb, nc, nd, col) { this.room(6); const w = (p, n) => this.v(p[0], p[1], p[2], n[0], n[1], n[2], col); w(a, na); w(b, nb); w(c, nc); w(a, na); w(c, nc); w(d, nd); }
    flat(a, b, c, d, n, col) { this.quad(a, b, c, d, n, n, n, n, col); }
    tri(a, b, c, n, col) { this.room(3); this.v(a[0], a[1], a[2], n[0], n[1], n[2], col); this.v(b[0], b[1], b[2], n[0], n[1], n[2], col); this.v(c[0], c[1], c[2], n[0], n[1], n[2], col); }
    get p() { return this._p.subarray(0, this.k * 3); } get n() { return this._n.subarray(0, this.k * 3); } get c() { return this._c.subarray(0, this.k * 4); }
  }

  // ---------- colour themes ----------
  const GLOW = (r, g, b, k = 0.45) => [r, g, b, k];
  const THEMES = {
    meadow: {
      env: { sun: [-0.5, 1, 0.34], dapple: 0.16, sunGain: 1.45, reflectTop: '#d6ecff', sunColor: [0.5, 0.44, 0.31], ambientSky: [0.57, 0.62, 0.75], ambientGround: [0.6, 0.6, 0.62], fog: '#c4ecff', fogNear: 150, fogFar: 640, skyTop: '#1f8dff', skyMid: '#c9f0ff', skyBottom: '#9fe08a' },
      tile: ['#3f9bff', '#a9d8ff', '#ffffff'], party: ['#ffc93f', '#ffe9a0', '#fffdf0'], kerb: ['#ff4f64', '#ffffff'], wood: ['#ffd06b', '#ffc04a', '#ffda8a'], low: '#c98a4a', stud: '#a8683a', trim: '#ffffff',
      post: ['#ffcf3f', '#ffb52e'], beam: '#ff5a5f', flags: ['#ff5a5f', '#ffd23f', '#3fa7ff', '#3ddc97', '#ff8fd0'], sign: '#ff3f6c',
    },
    candy: {
      env: { sun: [0.5, 1, 0.4], dapple: 0, sunGain: 1.3, ambientGain: 0.68, reflectTop: '#ffffff', sunColor: [0.38, 0.33, 0.27], ambientSky: [0.68, 0.7, 0.74], ambientGround: [0.76, 0.69, 0.7], fog: '#ffeee4', fogNear: 170, fogFar: 760, skyTop: '#fff3e2', skyMid: '#ffeee4', skyBottom: '#f3dcd0' },
      tile: ['#ff86bf', '#ffe4f1'], party: ['#ffe066', '#fffbe0'], kerb: ['#22cdb6', '#ffffff'], wood: ['#e8ae6c', '#dd9d58', '#f0bd80'], low: '#a86a3e', stud: '#8f5232', trim: '#fffaf0',
      post: ['#ff3f7f', '#ffffff'], beam: '#22cdb6', flags: ['#ff5a9f', '#ffe066', '#5ad1ff', '#7be0a0', '#b48bff'], sign: '#8a4dff',
    },
    moon: {
      env: { sun: [0.55, 1, 0.3], sunGain: 1.1, ambientGain: 0.55, reflectTop: '#8f7ae0', sunColor: [0.34, 0.3, 0.27], ambientSky: [0.66, 0.6, 0.72], ambientGround: [0.6, 0.48, 0.6], fog: '#4b3a8e', fogNear: 150, fogFar: 720, skyTop: '#2a1f5e', skyMid: '#4b3a8e', skyBottom: '#33245f' },
      tile: ['#8a74f4', '#fff0d8'], party: ['#ffd84a', '#fff4c4'], kerb: [GLOW(1, 0.84, 0.3, 0.55), GLOW(1, 0.97, 0.82, 0.55)], wood: ['#9a4f63', '#84405a', '#ab5c6c'], low: '#5a2f58', stud: GLOW(1, 0.84, 0.3, 0.5), trim: GLOW(1, 0.84, 0.3, 0.45),
      post: ['#ffc94a', '#ffe08a'], beam: '#ffc94a', flags: [GLOW(1, 0.42, 0.55, 0.4), GLOW(1, 0.84, 0.3, 0.4), GLOW(0.36, 0.82, 1, 0.4), GLOW(0.5, 0.95, 0.65, 0.4), GLOW(1, 0.62, 0.9, 0.4)], sign: '#ff5a9f',
    },
  };

  // races through the big bedroom: the room itself is the scenery (roam.js), these are only the colours of road and arches
  THEMES.bedroom = { env: THEMES.meadow.env, tile: ['#ff9ac2', '#fff0f6'], party: ['#ffe066', '#fffbe0'], kerb: ['#6a5cff', '#ffffff'], wood: ['#ffd06b', '#ffc04a', '#ffda8a'], low: '#c98a4a', stud: '#a8683a', trim: '#ffffff', post: ['#6a5cff', '#ffffff'], beam: '#ffcf3f', flags: ['#ff5a5f', '#ffd23f', '#3fa7ff', '#3ddc97', '#ff8fd0'], sign: '#ff3f6c' };

  // ---------- the road ----------
  // outline of one edge from the inside of the kerb outwards, down and under: [distance beyond the edge, height, part]
  const FULL = [[-0.46, -0.01, 'k'], [-0.38, 0.09, 'k'], [-0.2, 0.17, 'k'], [0.02, 0.16, 'k'], [0.18, 0.05, 'k'], [0.24, -0.12, 'k'], [0.17, -0.31, 'k'], [-0.02, -0.4, 'k'], [-0.1, -0.4, 's'], [-0.1, -0.95, 's'], [-0.2, -1.05, 'l'], [-1.35, -1.12, 'l']];
  const PLAIN = [[-0.46, 0.0, 'k'], [0.1, 0.0, 'k'], [0.06, -0.28, 'k'], [-0.15, -1.05, 's']];
  const normals = (Q) => Q.map((_, i) => { const a = Q[Math.max(0, i - 1)], b = Q[Math.min(Q.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); return [-dy / l, dx / l]; });
  const INSET = 0.46;

  function buildRoad(c, th, plain) { // plain: fewer triangles, for the parts far away
    const PROFILE = plain ? PLAIN : FULL, PN = normals(PROFILE);
    const { px, pz, ph, pw, y0, y1, solid, ds, n } = c, pal = (q) => { q = q.map((v) => hex(v)); return q.length === 3 ? (r, k) => q[(r & 1) + (k & 1)] : (r, k) => q[(r + k) & 1]; }; // three colours make a gingham cloth, two a checkerboard
    const tile = pal(th.tile), party = pal(th.party), kerb = th.kerb.map((q) => hex(q)), wood = th.wood.map((q) => hex(q)), side = wood[0], low = hex(th.low), stud = hex(th.stud), trim = hex(th.trim), joint = mix(low, wood[1], 0.3);
    // skin.cover: the road is not a toy race track but something of the room: 'quilt', 'cloth' (gingham), 'ribbon', 'runner' (carpet), 'stripes', 'night'. skin.mark: its colour for warnings. skin.edge 'lace' | 'pearls'
    const cover = th.cover, mark = hex(th.mark || '#d43d72', 0.3), pale = cover && hex(th.tile[1], 0.25);
    const K = cover ? 12 : c.map.width >= 6.5 ? 6 : 5, WHITE = cover ? pale : hex('#ffffff', 0.35), INK = cover ? mark : hex('#2b2f63'), WARN = cover ? mark : hex('#ff7a1f', 0.4), SUN = cover ? pale : hex('#ffd92e', 0.35), RED = cover ? mark : hex('#ff3b5c', 0.4), BLUE = cover ? mark : hex('#1f8fff', 0.2);
    const TC = th.tile.map((q) => hex(q)), PC = th.party.map((q) => hex(q)), COVER = cover && {
      quilt: (r, k, T) => { const a = Math.floor(r / 4), b = k >> 2, m = r & 3, n = k & 3, q = T[(a * 5 + b * 3 + ((a * b) % 3)) % T.length]; return m === 0 || n === 0 ? mix(q, [1, 1, 1, 0], 0.45) : q; },
      cloth: (r, k, T) => mix(T[1], T[0], (((r >> 1) & 1) + ((k >> 1) & 1)) / 2),
      ribbon: (r, k, T) => { const d = Math.min(k, 11 - k); return d === 0 ? T[0] : d === 1 ? T[1] : d < 4 ? T[0] : T[2] || mix(T[0], T[1], 0.35); },
      runner: (r, k, T) => { const d = Math.min(k, 11 - k), u = Math.abs(k - 5.5) - 0.5, v = Math.abs((r % 10) - 5); return d === 0 ? T[0] : d === 1 ? T[1] : u + v < 2.2 ? T[2] || T[0] : u + v < 4 ? T[1] : T[3] || T[0]; },
      stripes: (r, k, T) => { const d = Math.min(k, 11 - k); return d === 0 ? T[2] || T[0] : T[Math.floor(r / 3) & 1]; },
      night: (r, k, T) => { const d = Math.min(k, 11 - k); return d === 0 ? T[1] : mix(T[0], T[2] || T[1], 0.16 + 0.16 * Math.sin(r * 0.35 + k * 0.5)); },
    }[cover];
    const night = c.map.theme === 'moon', cut = new Set([0, n]); for (const q of c.steps) cut.add(Math.round(q.s / ds)); for (const q of c.gaps) { cut.add(Math.round(q.s0 / ds)); cut.add(Math.round(q.s1 / ds)); }
    const gapAt = new Set(c.gaps.map((q) => Math.round(q.s0 / ds))), landAt = new Set(c.gaps.map((q) => Math.round(q.s1 / ds)));
    const fin = Math.round(c.finishS / ds);
    // a cross-section of the road at point i with road height y
    const fr = (i, y) => ({ x: px[i], z: pz[i], y, rx: Math.cos(ph[i]), rz: Math.sin(ph[i]), w: pw[i], i });
    const P = (f, d, dy) => [f.x + f.rx * d, f.y + dy, f.z + f.rz * d], N = (f, sd, q) => [f.rx * q[0] * sd, q[1], f.rz * q[0] * sd];
    let PEARL = null; const chunks = [], fine = []; for (let i = 0; i < n; i += CHUNK) { chunks.push(new Buf(14000)); fine.push(new Buf(7000)); }
    const chunkOf = (i, set = chunks) => set[Math.min(set.length - 1, Math.floor(i / CHUNK))];

    for (let i = 0; i < n;) {
      let j = i + 1; while (j < n && j % 2 && !cut.has(j)) j++;
      if (!solid[i]) { i = j; continue; }
      const B = chunkOf(i), F = chunkOf(i, fine), a = fr(i, y0[i]), b = fr(j, y1[j - 1]), fx = b.x - a.x, fz = b.z - a.z, L = Math.hypot(fx, fz) || 1, sl = (b.y - a.y) / L, nl = 1 / Math.hypot(1, sl), up = [(-fx / L) * sl * nl, nl, (-fz / L) * sl * nl];
      let e = j; while (e < n && !cut.has(e)) { e++; if (e - j > 4) break; }
      const warn = (gapAt.has(j) || (gapAt.has(e) && e - i <= 3)), row = i >> 1, set = i >= fin ? party : tile;
      for (let k = 0; k < K; k++) {
        const wa = a.w - INSET, wb = b.w - INSET, u = (k / K) * 2 - 1, v = ((k + 1) / K) * 2 - 1;
        B.flat(P(a, wa * u, 0), P(a, wa * v, 0), P(b, wb * v, 0), P(b, wb * u, 0), up, cover ? COVER(row, k, i >= fin ? PC : TC) : warn ? WARN : set(row, k));
      }
      const kc = kerb[cover ? 0 : (i >> 2) & 1], wd = wood[cover ? 0 : ((row / 9) | 0) % 3], end = !cover && row % 9 === 0;
      for (const sd of [-1, 1]) for (let q = 0; q < PROFILE.length - 1; q++) {
        const p0 = PROFILE[q], p1 = PROFILE[q + 1], part = p1[2], col = part === 'k' ? kc : part === 's' ? wd : low;
        const n0 = PN[q], n1 = PN[q + 1];
        B.quad(P(a, sd * (a.w + p0[0]), p0[1]), P(b, sd * (b.w + p0[0]), p0[1]), P(b, sd * (b.w + p1[0]), p1[1]), P(a, sd * (a.w + p1[0]), p1[1]), N(a, sd, n0), N(b, sd, n0), N(b, sd, n1), N(a, sd, n1), col);
      }
      const D = [0, -1, 0], e1 = PROFILE[PROFILE.length - 1]; if (!plain) B.flat(P(a, -(a.w + e1[0]), e1[1]), P(a, a.w + e1[0], e1[1]), P(b, b.w + e1[0], e1[1]), P(b, -(b.w + e1[0]), e1[1]), D, low);
      // a trimmed edge under the kerb (lace, icing or gold), plank joints with studs, and battens across the underside
      if (!plain) for (const sd of [-1, 1]) {
        const len = cover ? 0.52 : night ? 0.2 : 0.2 + 0.18 * ((row * 7 + (sd > 0 ? 3 : 0)) % 5) / 4, O = (t, y, o = 0.1) => [lerp(a.x + a.rx * sd * (a.w + o), b.x + b.rx * sd * (b.w + o), t), lerp(a.y, b.y, t) + y, lerp(a.z + a.rz * sd * (a.w + o), b.z + b.rz * sd * (b.w + o), t)], nn = [a.rx * sd, -0.1, a.rz * sd];
        const pts = night ? [[0, -0.24], [0.5, -0.5], [1, -0.24]] : [[0, -0.24], [0.12, -0.24 - len * 0.62], [0.32, -0.24 - len * 0.95], [0.5, -0.24 - len], [0.68, -0.24 - len * 0.95], [0.88, -0.24 - len * 0.62], [1, -0.24]];
        for (let q = 1; q < pts.length - 1; q++) F.tri(O(...pts[0]), O(...pts[q]), O(...pts[q + 1]), nn, trim);
        if (end) F.flat(O(-0.03, -0.3, -0.09), O(0.07, -0.3, -0.09), O(0.07, -0.95, -0.09), O(-0.03, -0.95, -0.09), nn, joint);
        if (cover) { // picot loops all along, or pearls
          const E = (t, o, y) => O(t, y, o); if (th.edge === 'pearls') { if (row % 2 === 0) { const g = PEARL || (PEARL = G.sphere(0.3, trim, 9, 6)), e = E(0.5, 0.2, 0.24), v = (j) => [g.p[j] + e[0], g.p[j + 1] + e[1], g.p[j + 2] + e[2]]; for (let j = 0; j < g.p.length; j += 9) F.tri(v(j), v(j + 3), v(j + 6), [g.n[j] + g.n[j + 3] + g.n[j + 6], g.n[j + 1] + g.n[j + 4] + g.n[j + 7], g.n[j + 2] + g.n[j + 5] + g.n[j + 8]].map((q) => q / 3), trim); } }
          else for (let q = 0; q < 6; q++) { const u = (q / 6) * PI, w = ((q + 1) / 6) * PI; for (const y of [0.03]) F.tri(E(0.5, 0.2, y), E(0.5 - Math.cos(u) * 0.5, 0.2 + Math.sin(u) * 0.62, y - 0.1 * Math.sin(u)), E(0.5 - Math.cos(w) * 0.5, 0.2 + Math.sin(w) * 0.62, y - 0.1 * Math.sin(w)), [0, 1, 0], trim); }
        }
        if (!cover && (row % 9 === 1 || row % 9 === 8)) for (let q = 0; q < 6; q++) { const u = (q / 6) * TAU, w = ((q + 1) / 6) * TAU, r = 0.085; F.tri(O(0.5, -0.74, -0.08), O(0.5 + (Math.cos(u) * r) / L, -0.74 + Math.sin(u) * r, -0.085), O(0.5 + (Math.cos(w) * r) / L, -0.74 + Math.sin(w) * r, -0.085), nn, stud); }
      }
      if (!plain && !cover && row % 5 === 2) { const w = a.w - 0.8; for (const [p, q, m] of [[P(a, -w, -1.12), P(a, w, -1.12), -1], [P(b, -w, -1.12), P(b, w, -1.12), 1]]) F.flat(p, q, [q[0], q[1] - 0.3, q[2]], [p[0], p[1] - 0.3, p[2]], [(fx / L) * m, 0, (fz / L) * m], joint); F.flat(P(a, -w, -1.42), P(a, w, -1.42), P(b, w, -1.42), P(b, -w, -1.42), [0, -1, 0], side); }
      i = j;
    }

    // clean faces where the road starts and stops
    const face = (i, y, dir) => { // dir -1: faces back towards the start, +1: faces forward
      const B = chunkOf(Math.max(0, Math.min(n - 1, dir > 0 ? i - 1 : i))), f = fr(i, y), nn = [Math.sin(ph[i]) * dir, 0, -Math.cos(ph[i]) * dir], ring = [];
      for (const q of PROFILE) ring.push([f.w + q[0], q[1], q[2]]); for (let q = PROFILE.length - 1; q >= 0; q--) ring.push([-(f.w + PROFILE[q][0]), PROFILE[q][1], PROFILE[q][2]]);
      for (let q = 0; q < ring.length; q++) { const s = ring[q], t = ring[(q + 1) % ring.length]; B.tri(P(f, 0, -0.3), P(f, s[0], s[1]), P(f, t[0], t[1]), nn, side); }
      return [B, f, nn];
    };
    // upright stripes on the end of the road, with a bright rounded lip along the top edge
    const stripes = (i, y, dir, from, to, colA, colB, lip, m = 9) => {
      const B = chunkOf(Math.max(0, Math.min(n - 1, dir > 0 ? i - 1 : i))), f = fr(i, y), nn = [Math.sin(ph[i]) * dir, 0, -Math.cos(ph[i]) * dir], W = f.w - 0.06, o = 0.03, Q = (d, h, out) => { const p = P(f, d, h); p[0] += nn[0] * out; p[2] += nn[2] * out; return p; };
      if (to < from) for (let k = 0; k < m; k++) { const u = -W + (2 * W * k) / m, v = -W + (2 * W * (k + 1)) / m; B.flat(Q(u, from, o), Q(v, from, o), Q(v, to, o), Q(u, to, o), nn, k & 1 && !cover ? colB : colA); }
      const T = 6; for (let q = 0; q < T; q++) { const g = (t) => { const w = (t / T) * Math.PI * 0.75; return [-0.1 + Math.sin(w) * 0.16, -0.06 + Math.cos(w) * 0.115, [nn[0] * Math.sin(w), Math.cos(w), nn[2] * Math.sin(w)]]; }, p = g(q), r = g(q + 1), e = f.w + 0.02; B.quad(Q(-e, p[1], p[0]), Q(e, p[1], p[0]), Q(e, r[1], r[0]), Q(-e, r[1], r[0]), p[2], p[2], r[2], r[2], lip); }
      B.flat(Q(-W, 0.018, -0.5), Q(W, 0.018, -0.5), Q(W, 0.05, -0.1), Q(-W, 0.05, -0.1), [0, 1, 0], lip);
    };
    face(0, y0[0], -1); face(n, y1[n - 1], 1);
    stripes(0, y0[0], -1, 0, 0, SUN, SUN, SUN); stripes(n, y1[n - 1], 1, -0.12, -0.85, RED, WHITE, SUN);
    for (const q of c.gaps) { const i = Math.round(q.s0 / ds), j = Math.round(q.s1 / ds); face(i, q.y0, 1); face(j, q.y1, -1); stripes(i, q.y0, 1, -0.12, -0.8, SUN, INK, SUN); stripes(j, q.y1, -1, -0.12, -0.95, WARN, WHITE, SUN); }
    for (const q of c.steps) {
      const i = Math.round(q.s / ds), upw = q.y1 > q.y0;
      face(i, q.y0, 1); face(i, q.y1, -1);
      if (upw) stripes(i, q.y1, -1, -0.12, q.y0 - q.y1 - 0.25, RED, WHITE, SUN); else stripes(i, q.y0, 1, -0.12, q.y1 - q.y0 - 0.25, BLUE, WHITE, SUN);
    }

    // painted shapes that follow the road: list of triangles in (ahead, sideways) metres
    const paint = (s, shape, col, lift) => {
      const B = chunkOf(c.cell(s), fine), Q = ([u, d]) => { const p = c.at(s + u, d); return [p.x, p.y + lift, p.z]; };
      for (let q = 0; q < shape.length; q += 3) B.tri(Q(shape[q]), Q(shape[q + 1]), Q(shape[q + 2]), [0, 1, 0], col);
    };
    const love = (R, g = 0) => { const o = [], n = 22, P0 = []; for (let i = 0; i <= n; i++) { const a = (i / n) * TAU, x = Math.sin(a) ** 3, y = (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16; P0.push([y * (R + g), x * (R + g)]); } for (let i = 0; i < n; i++) o.push([0, 0], P0[i], P0[i + 1]); return o; };
    const chev = (w, t, g = 0, k = 0.8) => { const o = []; for (const sd of [-1, 1]) { const a = [w * k + g * 1.4, 0], b = [-g * 0.3, sd * (w + g)], d = [-t - g * 1.8, sd * (w + g)], e = [w * k - t - g * 1.4, 0]; o.push(a, b, d, a, d, e); } return o; };
    const arrow = (g = 0) => [[1.5 + g * 1.7, 0], [0 - g, -1.35 - g * 2], [0 - g, 1.35 + g * 2], [0, -0.5 - g], [0, 0.5 + g], [-1.3 - g, 0.5 + g], [0, -0.5 - g], [-1.3 - g, 0.5 + g], [-1.3 - g, -0.5 - g]];
    for (const q of c.gaps) {
      const w = Math.min(2.3, c.halfW(q.s0) - 1);
      if (cover) for (const [u, k] of [[-10.4, 0.8], [-7, 1], [-3.3, 1.25]]) { paint(q.s0 + u, love(k, 0.2), WHITE, 0.012); paint(q.s0 + u, love(k), WARN, 0.022); } // hearts instead of chevrons: a jump is coming
      else for (const [u, k] of [[-10.2, 0.8], [-7.2, 0.9], [-4.2, 1]]) { paint(q.s0 + u, chev(w * k, 1.15, 0.15), WHITE, 0.012); paint(q.s0 + u, chev(w * k, 1.15), WARN, 0.022); }
      const e = c.halfW(q.s0) - 0.5; for (let d = -e + e / 4; d < e; d += e / 2) paint(q.s0 - 0.98, chev(e / 4 - 0.1, 0.4, 0, 0.5).map(([u, v]) => [u, v + d]), WHITE, 0.012);
      const m = 9, W = c.halfW(q.s1) - INSET; for (let k = 0; k < m; k += 1) { const a = -W + (2 * W * k) / m, b = -W + (2 * W * (k + 1)) / m; paint(q.s1, [[0.4, a], [0.4, b], [1, b], [0.4, a], [1, b], [1, a]], k & 1 && !cover ? WHITE : WARN, 0.012); }
    }
    for (const q of c.steps) {
      const upw = q.y1 > q.y0, col = upw ? RED : BLUE;
      for (const u of upw ? [-7.6, -3.4] : [-3.4]) { paint(q.s + u, arrow(0.14), WHITE, 0.012); paint(q.s + u, arrow(), col, 0.022); }
      if (upw) { const W = c.halfW(q.s) - INSET; paint(q.s, [[-0.45, -W], [-0.45, W], [-0.02, W], [-0.45, -W], [-0.02, W], [-0.02, -W]], WHITE, 0.012); }
    }
    if (cover === 'night' || cover === 'ribbon') for (let s = 16; s < c.length - 4; s += 7.5) if (c.isSolid(s - 1.2) && c.isSolid(s + 1.2) && !c.gaps.some((q) => s > q.s0 - 13 && s < q.s1 + 3)) { const st = []; if (cover === 'night') { const d = (Math.round(s) % 5 - 2) * 0.7; for (let i = 0; i < 10; i++) { const p = (j) => { const R = j & 1 ? 0.3 : 0.68, a = (j / 10) * TAU; return [Math.cos(a) * R, d + Math.sin(a) * R]; }; st.push([0, d], p(i), p(i + 1)); } } else st.push(...love(0.75)); paint(s, st, hex(th.motif || th.tile[1], cover === 'night' ? 0.75 : 0.1), 0.012); }
    const checks = (s, rows) => { const W = c.halfW(s) - INSET, m = Math.round((2 * W) / 0.5), h = 0.5; for (let r = 0; r < rows; r++) for (let k = 0; k < m; k++) { const a = -W + (2 * W * k) / m, b = -W + (2 * W * (k + 1)) / m, u = r * h; paint(s, [[u, a], [u, b], [u + h, b], [u, a], [u + h, b], [u + h, a]], (r + k) & 1 ? WHITE : INK, 0.014); } };
    checks(c.startS + 1, 2); checks(c.finishS, 3);
    return { main: chunks, fine };
  }

  // ---------- where things stand ----------
  // The outline of a prop from above, in slices of its height: a sunflower is thin below and wide on top.
  const shapes = new WeakMap(), SL = 12;
  function outline(p) {
    let o = shapes.get(p); if (o) return o; let y0 = 1e9, y1 = -1e9, r = 0; const gs = [p.matte, p.gloss, p.metal, p.glass].filter(Boolean); let n = 0;
    for (const g of gs) { n += g.p.length / 9; for (let i = 0; i < g.p.length; i += 3) { const x = g.p[i], y = g.p[i + 1], z = g.p[i + 2]; if (y < y0) y0 = y; if (y > y1) y1 = y; const q = x * x + z * z; if (q > r) r = q; } }
    const h = Math.max(1e-3, y1 - y0), b = Array.from({ length: SL }, () => [1e9, -1e9, 1e9, -1e9]);
    for (const g of gs) for (let i = 0; i < g.p.length; i += 9) { const a = Math.min(g.p[i + 1], g.p[i + 4], g.p[i + 7]), e = Math.max(g.p[i + 1], g.p[i + 4], g.p[i + 7]); for (let k = clamp(Math.floor(((a - y0) / h) * SL), 0, SL - 1); k <= clamp(Math.floor(((e - y0) / h) * SL), 0, SL - 1); k++) { const q = b[k]; for (let j = 0; j < 9; j += 3) { const x = g.p[i + j], z = g.p[i + j + 2]; if (x < q[0]) q[0] = x; if (x > q[1]) q[1] = x; if (z < q[2]) q[2] = z; if (z > q[3]) q[3] = z; } } }
    const slices = b.map((q, k) => ({ y0: y0 + (k * h) / SL, y1: y0 + ((k + 1) * h) / SL, q })).filter((q) => q.q[0] < 1e8); o = { y0, y1, r: Math.sqrt(r), slices, tris: n }; shapes.set(p, o); return o;
  }

  // a copy that ignores part of the lighting: for things whose near side lies in the shade
  const litCopies = new WeakMap();
  function glowing(g, k) { if (!g) return g; let m = litCopies.get(g); if (!m) litCopies.set(g, (m = {})); if (m[k]) return m[k]; const c = Float32Array.from(g.c); for (let i = 3; i < c.length; i += 4) c[i] = Math.max(c[i], k); return (m[k] = { p: g.p, n: g.n, c, cut: g.cut }); }

  class Stage {
    constructor(course, rnd, ground) {
      const c = (this.c = course); this.rnd = rnd; this.ground = ground; this.B = new MC.Builder(); this.lights = []; this.decals = {}; this.placed = []; this.dropped = []; this.movers = []; this.backLight = 0.42;
      this.pts = []; for (let i = 0; i <= c.n; i += 3) this.pts.push([c.px[i], c.y0[Math.min(i, c.n - 1)], c.pz[i], c.pw[i], i * c.ds]);
      this.sight = []; for (let s = 0; s < c.length - 8; s += 5) { const a = c.at(s), sx = Math.sin(a.h), cz = Math.cos(a.h), e = [a.x - sx * 6, a.y + 3.7, a.z + cz * 6]; for (const k of [15, 26]) { if (s + k > c.length) break; const b = c.at(s + k); for (let t = 0.3; t < 1; t += 0.14) this.sight.push([lerp(e[0], b.x, t), lerp(e[1], b.y + 0.4, t), lerp(e[2], b.z, t)]); } }
    }
    // a place beside the course: s along it (it may run past the ends), d sideways (+ right)
    spot(s, d = 0) { const c = this.c, a = c.at(clamp(s, 0, c.length)), ex = s > c.length ? s - c.length : s < 0 ? s : 0; return { x: a.x + Math.cos(a.h) * d + Math.sin(a.h) * ex, z: a.z + Math.sin(a.h) * d - Math.cos(a.h) * ex, y: a.y, h: a.h, halfW: a.halfW }; }
    // may this stand here? keeps 4 units beside the road and 10 above it free, and the view of the road ahead
    free(o, x, y, z, ry, k, sight = true) {
      const R = o.r * k, cs = Math.cos(ry), sn = Math.sin(ry), hit = (list, pad, up, dn) => { for (const p of list) { const dx = p[0] - x, dz = p[2] - z, w = pad === null ? 0.6 : p[3] + pad; if (dx * dx + dz * dz > (R + w) * (R + w)) continue; const lx = cs * dx - sn * dz, lz = sn * dx + cs * dz; for (const s of o.slices) { if (y + s.y1 * k < p[1] - dn || y + s.y0 * k > p[1] + up) continue; const ex = Math.max(s.q[0] * k - lx, lx - s.q[1] * k, 0), ez = Math.max(s.q[2] * k - lz, lz - s.q[3] * k, 0); if (ex * ex + ez * ez < w * w) return true; } } return false; };
      return !hit(this.pts, 4.35, 10.6, 2.6) && !(sight && hit(this.sight, null, 0.2, 0));
    }
    apart(x, z, r, y0, y1) { for (const q of this.placed) { const dx = q[0] - x, dz = q[1] - z, w = q[2] + r; if (dx * dx + dz * dz < w * w && y1 > q[3] && y0 < q[4]) return false; } return true; }
    // put a prop at x,z. o: { y, ry, k (scale), t: 'B' always drawn | 'C' big | 'M' middling | 'F' only near, shadow, check: false }
    set(p, x, z, o = {}) {
      if (o.far) { const q = { ...o, far: null }; this.set(p, x, z, { ...q, t: 'N' }); return this.set(o.far, x, z, { ...q, t: 'W', shadow: false, quiet: true }); } // N near by, W from further away
      const f = outline(p), k = o.k || 1, ry = o.ry || 0, y = o.y ?? this.ground(x, z); if (o.check !== false && !this.free(f, x, y, z, ry, k, o.sight)) return false;
      const m = at(x, y, z, ry, k, o.rx || 0, o.rz || 0), size = Math.max(f.r * 1.4, f.y1 - f.y0) * k, t = o.t || (size > 40 ? 'B' : size > 21 ? 'C' : size > 6 ? 'M' : 'F');
      const lit = o.lit ?? (z > 9 ? this.backLight : 0); const n = { F: 0, M: 1, C: 2, B: 2, N: 2, W: 0 }[t]; 
      // small pieces go to groups that are only drawn from nearer by
      for (const f0 of ['matte', 'gloss', 'metal']) { let q = p[f0]; if (!q) continue; const fin = f0 === 'metal' ? 'gloss' : f0; if (lit) q = glowing(q, lit); if (!q.cut || !n) { this.B.add(t === 'W' ? 'matte' : 'gloss', q, m, { cast: false, group: this.key(t, x, z) }); continue; } const [a, b] = q.cut, e = q.p.length / 3; for (const [s, u] of n === 2 ? [[slice(q, 0, a), 'F'], [slice(q, a, b), 'M'], [slice(q, b, e), t]] : [[slice(q, 0, a), 'F'], [slice(q, a, e), 'M']]) if (s) this.B.add(u === 'F' ? 'gloss' : u === 'N' ? 'matte' : fin, s, m, { cast: false, group: this.key(u, x, z) }); }
      if (p.glass) this.B.add('glass', p.glass, m, { group: 'g' + Math.floor((200 - z) / 130) });
      if (!o.quiet) for (const l of p.labels || []) this.picture(l.name, l.w * k, l.h * k, M.mul(m, l.m)); if (!o.quiet) for (const l of p.lights || []) { const q = M.pt(m, l.x, l.y, l.z); this.lights.push({ kind: l.kind, r: l.r * k, x: q[0], y: q[1], z: q[2], p: this.rnd() * 6 }); }
      if (o.shadow !== false && f.y1 * k > 0.8) { const a = f.slices[0].q, b = f.slices[Math.min(1, f.slices.length - 1)].q, x0 = Math.min(a[0], b[0]) * k, x1 = Math.max(a[1], b[1]) * k, z0 = Math.min(a[2], b[2]) * k, z1 = Math.max(a[3], b[3]) * k, e = Math.abs(y - this.ground(x, z)) > 0.6 ? 0.25 : 1.2 + 0.18 * Math.max(x1 - x0, z1 - z0); /* on top of something: no shadow hanging over its edge */ this.blob('shadow', x, y + 0.07 + this.rnd() * 0.06, z, x0 - e, x1 + e, z0 - e, z1 + e, ry, t === 'M' || t === 'F' ? 'near' + Math.floor((200 - z) / 110) : undefined); }
      if (o.keep !== false) this.placed.push([x, z, (f.slices[0].q[1] - f.slices[0].q[0] + f.slices[0].q[3] - f.slices[0].q[2]) * 0.27 * k, y, y + f.y1 * k]); return true;
    }
    spine(z) { const c = this.c, k = this._sp || (this._sp = (() => { const m = new Map(); for (let i = 0; i <= c.n; i++) m.set(Math.round(c.pz[i] / 10), c.px[i]); return m; })()); return k.get(clamp(Math.round(z / 10), -36, 0)) ?? 0; }
    // beside the course, stepping outwards until there is room. It faces whoever comes riding (turn: how far towards the road)
    by(p, s, d, o = {}) {
      const sd = Math.sign(d) || 1; for (let i = 0; i < (o.tries || 12); i++) { const a = this.spot(s, d + sd * i * 1.4), ry = o.ry !== undefined ? o.ry - a.h : Math.PI - sd * (o.turn ?? 0.6) - a.h; const y = o.y ?? this.ground(a.x, a.z), f = outline(p), k = o.k || 1; if (y < -900) break; if (o.apart && !this.apart(a.x, a.z, f.r * 0.7 * k, y, y + f.y1 * k)) continue; if (this.set(p, a.x, a.z, { ...o, y, ry })) return a; }
      this.dropped.push([s, d]); return null;
    }
    quad(cell, a, b, c, d, group = 'all') { const u = this.decals[group] || (this.decals[group] = { p: [], uv: [] }); u.p.push(...a, ...b, ...c, ...a, ...c, ...d); u.uv.push([cell, 0, 0], [cell, 1, 0], [cell, 1, 1], [cell, 0, 0], [cell, 1, 1], [cell, 0, 1]); }
    // soft dark (or glowing) patch lying on the ground
    blob(cell, x, y, z, x0, x1, z0, z1, ry = 0, group) { // follows the ground it lies on
      const c = Math.cos(ry), s = Math.sin(ry), g0 = this.ground(x, z), low = Math.abs(y - g0) < 0.6, n = low ? clamp(Math.ceil(Math.max(x1 - x0, z1 - z0) / 7), 1, 6) : 1, P = (u, v) => { const a = lerp(x0, x1, u), b = lerp(z0, z1, v), X = x + c * a + s * b, Z = z - s * a + c * b, g = low ? this.ground(X, Z) : g0; return [X, low && Math.abs(g - g0) < 6 ? y + g - g0 : y, Z]; };
      const u = this.decals[group || 'all'] || (this.decals[group || 'all'] = { p: [], uv: [] }); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const U = i / n, X = (i + 1) / n, V0 = j / n, W = (j + 1) / n; u.p.push(...P(U, W), ...P(X, W), ...P(X, V0), ...P(U, W), ...P(X, V0), ...P(U, V0)); for (const [a, b] of [[U, W], [X, W], [X, V0], [U, W], [X, V0], [U, V0]]) u.uv.push([cell, a, 1 - b]); }
    }
    picture(cell, w, h, m) { const P = (a, b) => M.pt(m, a, b, 0); this.quad(cell, P(w / 2, -h / 2), P(-w / 2, -h / 2), P(-w / 2, h / 2), P(w / 2, h / 2)); }
    // raw geometry: floors, walls
    raw(g, m, group = 'B0', f = 'matte', lit = 0) { const q = this.mat; if (q && MC.tagGeom) q === 'WOOD' ? MC.tagWood(g) : MC.tagGeom(g, MC.MAT[q]); this.B.add(f, lit ? glowing(g, lit) : g, m || null, { cast: false, group }); }
    // columns that carry the road, standing on whatever is below
    supports(kinds, step = 21) {
      const c = this.c; let n = 0; for (let s = 5; s < c.length; s += step) for (const q of [s, s + 3, s - 3, s + 6]) {
        if (![-2.5, 0, 2.5].every((e) => c.isSolid(q + e)) || c.steps.some((t) => Math.abs(t.s - q) < 3.4)) continue; const a = c.at(q), y0 = this.ground(a.x, a.z), top = Math.min(c.yAt(clamp(q - 2, 0, c.length)), c.yAt(clamp(q + 2, 0, c.length))) - 1.42, h = top - 0.7 - y0;
        if (this.pts.some((p) => Math.abs(p[4] - q) > 14 && p[1] < a.y - 3 && p[1] > y0 - 3 && Math.hypot(p[0] - a.x, p[2] - a.z) < p[3] + 7.5)) break;
        const kind = typeof kinds === 'function' ? kinds(n, h) : kinds[n % kinds.length]; this.set(P2.support({ kind, h: Math.round(h * 20) / 20, seed: n }), a.x, a.z, { y: y0, ry: -a.h + (this.rnd() - 0.5) * 0.4, check: false, t: 'M' }); this.raw(cbox(a.halfW * 2 - 1.4, 0.7, 2.2, 0.2, this.beam), at(a.x, top - 0.35, a.z, -a.h), this.key('M', a.x, a.z)); n++; break;
      }
    }
    key(t, x, z) { return `${t}${Math.floor((200 - z) / (t === 'M' ? 62 : t === 'F' ? 50 : 130))}${t !== 'M' ? '' : x < this.spine(z) ? 'l' : 'r'}`; }
    // sprinkle little things on the ground on both sides of the course
    strew(list, { from = 0, to = this.c.length, step = 4, near = 3, far = 26, o = {} }) { const r = this.rnd; for (let s = from; s < to; s += step * (0.7 + r() * 0.6)) { const sd = r() < 0.5 ? -1 : 1, a = this.spot(s, 0), p = list[Math.floor(r() * list.length)]; const d = sd * (a.halfW + near + r() * r() * (far - near)), b = this.spot(s, d), f = outline(p), y = this.ground(b.x, b.z); if (y < -900 || !this.apart(b.x, b.z, f.r * 0.8, y, y + f.y1)) continue; this.set(p, b.x, b.z, { y, ry: r() * TAU, keep: false, ...o }); } }
  }
  const floor = (x0, x1, z0, z1, y, nx, nz, col, bump) => { const g = G.grid(nx, nz, (u, v) => { const x = lerp(x0, x1, u), z = lerp(z1, z0, v); return [[x, bump ? y + bump(x, z) : y, z], [0, 1, 0]]; }, col); return g; };
  const flat = (g) => { for (let i = 0; i < g.c.length; i += 24) for (let k = 4; k < 24; k++) g.c[i + k] = g.c[i + (k % 4)]; return g; }; // one colour per square
  const wallX = (x, z0, z1, y0, y1, dir, c) => G.quad([x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0], c).n.length && face(G.quad([x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0], c), [dir, 0, 0]);
  const wallZ = (z, x0, x1, y0, y1, dir, c) => face(G.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], c), [0, 0, dir]);
  function face(g, n) { for (let i = 0; i < g.n.length; i += 3) { g.n[i] = n[0]; g.n[i + 1] = n[1]; g.n[i + 2] = n[2]; } return g; }
  const PI = Math.PI;

  // =====================================================================================================
  // 1. CHEDDAR MEADOW: a back garden, a picnic under the parasol, the house behind the start
  // =====================================================================================================
  function garden(S) {
    const r = S.rnd, c = S.c, GY = -20, L = c.length, X0 = -165, X1 = 190, Z0 = -414, Z1 = 128, pick = (a) => a[Math.floor(r() * a.length)];
    const hump = (x, z) => 0.5 * Math.sin(x * 0.05 + 1) * Math.cos(z * 0.043) - 0.5;
    S.beam = '#ffb84a';
    // mown stripes
    S.mat = 'GRASS'; S.raw(flat(floor(X0, X1, Z0, Z1, GY, 30, 44, (x, y, z) => { const k = (Math.floor((x + z * 0.35 + 900) / 23.7) & 1) ? 0 : 1, n = 0.5 + 0.5 * Math.sin(x * 0.31 + z * 0.17) * Math.sin(z * 0.23 - x * 0.11); return mix(mix(k ? '#8ee052' : '#6dcb43', k ? '#a4ea62' : '#7bd64a', n), '#5fbf45', 0.12); }, hump)), null, 'G');
    // borders with bark along the fences
    S.mat = 'CRUMB'; for (const [x0, x1] of [[X0, X0 + 26], [X1 - 26, X1]]) S.raw(floor(x0, x1, Z0, Z1 - 40, GY + 0.5, 1, 16, (x, y, z) => mix('#8a5733', '#a56b40', 0.5 + 0.5 * Math.sin(z))), null, 'G'); S.raw(floor(X0, X1, Z0, Z0 + 30, GY + 0.55, 12, 1, (x) => mix('#8a5733', '#a56b40', 0.5 + 0.5 * Math.sin(x))), null, 'G');
    // paving by the house, stepping stones across the lawn
    S.mat = 'STONE'; S.raw(flat(floor(-140, 170, 84, Z1, GY + 0.7, 14, 2, (x, y, z) => pick(['#f1e4d2', '#e6d3bd', '#f7ecdd', '#dfd0c6']))), null, 'G');
    S.set(P2.houseWall({}), 46, Z1 + 4, { lit: 0.62, y: GY, check: false, shadow: false, keep: false });
    const F = P2.fence({}); for (let z = Z1 - 24; z > Z0; z -= 48) { S.set(F, X0, z, { y: GY, ry: -PI / 2, check: false, shadow: false, keep: false, t: 'B' }); S.set(F, X1, z, { y: GY, ry: PI / 2, check: false, shadow: false, keep: false, t: 'B' }); } for (let x = X0 + 24; x < X1 + 20; x += 48) S.set(F, x, Z0, { y: GY, ry: PI, check: false, shadow: false, keep: false, t: 'B' });
    // trees and roofs over the fence
    const crown = [['#58c455', 1], ['#7ad45a', 2], ['#3fae56', 3]].map(([q, i]) => { const g = new Part(), n = MC.rng(i); for (let k = 0; k < 5; k++) g.m(ball(1, shade(q, 0.3), 8, 4), M.mul(M.t((k - 2) * 15, 48 + ((k * 3) % 5) * 9, (n() - 0.5) * 30), M.s(28 + n() * 12, 26 + n() * 10, 26))); return g.done(); });
    for (let i = 0; i < 7; i++) for (const x of [X0 - 44, X1 + 44]) S.set(crown[(i + (x > 0)) % 3], x + (r() - 0.5) * 20, 60 - i * 70 - r() * 20, { y: GY - r() * 22, ry: PI / 2, check: false, shadow: false, keep: false, t: 'B' }); for (let i = 0; i < 6; i++) S.set(crown[i % 3], X0 + 20 + i * 66, Z0 - 36, { y: GY - 8 + r() * 26, check: false, shadow: false, keep: false, t: 'B' });

    // ---- the picnic, left of the first stretch, under a parasol
    S.mat = 'FABRIC'; const RY = GY + 0.4; { const g = flat(G.grid(20, 17, (u, v) => { const x = -98 + u * 88, z = -14 - v * 76, e = Math.max(Math.abs(u - 0.5), Math.abs(v - 0.5)) * 2; return [[x + 2 * Math.sin(v * 9), RY + 0.35 + 0.5 * Math.sin(x * 0.2) * Math.sin(z * 0.23) + (e > 0.99 ? -0.5 : 0), z + 2 * Math.sin(u * 8)], [0, 1, 0]]; }, '#ffffff')); for (let j = 0; j < 17; j++) for (let i = 0; i < 20; i++) { const q = hex([['#ff4f64', '#ff9aa6'], ['#ff9aa6', '#ffffff']][j & 1][i & 1]); for (let v = 0; v < 6; v++) for (let k = 0; k < 4; k++) g.c[((j * 20 + i) * 6 + v) * 4 + k] = q[k]; } S.raw(g, null, 'B2'); }
    const on = (p, x, z, o = {}) => S.set(p, x, z, { y: RY + 0.6, ...o });
    on(P2.parasol({}), -70, -62, { y: GY }); on(P2.hamper(), -40, -46, { ry: PI + 0.5, k: 1.15 }); on(P2.watermelon(), -26, -64, { ry: PI + 0.2, k: 1.2 }); on(P2.melonSlice(), -20, -50, { ry: 0.5, rx: 0.1 }); on(P2.melonSlice(), -34, -72, { ry: 2.2 }); on(P2.jug({}), -54, -36, { ry: 0.6 }); on(P2.tumbler({}), -46, -30); on(P2.tumbler({ c: '#ffe14a', straw: '#3fa7ff' }), -62, -42); on(P2.sandwich(), -32, -28, { ry: 0.4 }); on(P2.sandwich(), -25, -32, { ry: 2.8 }); on(P2.plates({ n: 3 }), -29, -30, { ry: 0, y: RY + 0.1, k: 1.5, keep: false }); on(P2.cakeStand({}), -62, -74, { k: 1.25 }); on(P2.fruitBowl(), -76, -40); for (const [x, z, k] of [[-22, -38, 'apple'], [-50, -58, 'grapes'], [-17, -70, 'orange'], [-84, -60, 'green'], [-44, -78, 'pear']]) on(P2.fruit({ kind: k }), x, z, { ry: r() * 6 }); for (let i = 0; i < 9; i++) on(P2.strawberry({ s: 1.2 }), -18 - r() * 40, -26 - r() * 50, { ry: r() * 6, rz: 0.7, keep: false }); on(P2.flipflop({}), -6 - 8, -96, { y: GY, ry: 2.6 }); on(P2.flipflop({ c: '#ff8fd0', s: '#ffffff' }), -22, -99, { y: GY, ry: 3.1 });

    // ---- right of the start: potting corner with the gnome, the wheelbarrow, then the paddling pool
    const box = P2.support({ kind: 'crates', h: 12, seed: 3 });
    S.by(P2.pot({ r: 7, h: 13 }), 27, 16.5, { ry: 0 }); S.by(P2.gnome({}), 27, 16.5, { y: GY + 12.6, k: 1.1, sight: false }); S.by(P2.wateringCan({}), 45, 24, { k: 1.35, ry: 0.9 }); S.by(P2.potPlant({ r: 6, h: 11 }), 14, 24); S.by(P2.potPlant({ r: 5, h: 9, c: '#4fb0ff', f: '#ffd23f' }), 8, 14.5); S.by(P2.potPlant({ r: 5.4, h: 10, c: '#fff0dc', f: '#ff5a6b' }), 20, 34); S.by(P2.potPlant({ r: 4.6, h: 9, kind: 'cactus', c: '#ff8fd0', f: '#ffe14a' }), 37, 15); S.by(box, 6, 30); S.by(P2.tin({ c: '#3fa7ff', open: 1, h: 9, r: 4 }), 6, 30, { y: GY + 12, check: false }); S.by(P2.paintbrush({ c: '#3fa7ff' }), 8.5, 25, { rx: 0.35 });
    S.set(P2.wheelbarrow({}), 64, -86, { y: GY, ry: 2.4 }); for (const [x, z, h, f] of [[60, -84, 9, 0], [68, -80, 10, 1], [64, -90, 8, 2]]) S.set(P2.flowerClump({ h, c: ['#ff6fae', '#ffffff', '#b48bff'][f], seed: 5 + f }), x, z, { y: GY + 23, shadow: false }); S.set(P2.fork({}), 46, -104, { y: GY, ry: 0.5, rz: 0.12 }); S.set(P2.trowel({}), 41, -72, { y: GY - 2, rx: 0.3, k: 1.2 }); S.set(P2.coil({}), 92, -70, { y: GY }); S.set(P2.stone({ r: 9 }), 33, -118, { y: GY });
    S.set(P2.pool({}), 74, -168, { y: GY }); S.set(P2.duck({ k: 1.7 }), 66, -160, { y: GY + 6.2, ry: 0.8, shadow: false, keep: false }); S.set(P2.duck({ k: 0.9 }), 84, -176, { y: GY + 6.4, ry: 2, shadow: false, keep: false }); S.set(P2.duck({ k: 0.8 }), 76, -184, { y: GY + 6.4, ry: 2.6, shadow: false, keep: false }); { const p = new Part(); p.g(G.sphere(8, '#ffffff', 12, 9)); const g = p.done(), n = g.gloss, C = ['#ff5a6b', '#ffffff', '#3fa7ff', '#ffffff', '#ffd23f', '#ffffff'].map((q) => hex(q)); for (let v = 0; v < n.p.length / 3; v += 3) { let a = 0, b = 0; for (let k = 0; k < 3; k++) { a += n.p[(v + k) * 3]; b += n.p[(v + k) * 3 + 2]; } const q = C[Math.floor(((Math.atan2(b, a) / TAU + 1) * 6) % 6)]; for (let k = 0; k < 3; k++) n.c.set(q, (v + k) * 4); } S.set(g, 116, -140, { y: GY + 8, rz: 0.5, rx: 0.3 }); }
    S.set(P2.deckchair({}), 84, -228, { y: GY, ry: 0.9 }); S.set(P2.deckchair({ a: '#3fa7ff' }), 104, -262, { y: GY, ry: 1.3 }); S.set(P2.kettleBBQ({}), 72, -300, { y: GY, ry: 0.4 }); S.set(P2.racket({}), 44, -205, { y: GY, ry: 0.6 }); S.set(P2.racket({ c: '#3fa7ff' }), 54, -240, { y: GY, ry: 2 }); S.set(P2.shuttlecock(), 40, -216, { y: GY, rz: 1.1, k: 1.2 });

    if (P) { S.set(P.sneaker({ color: '#ff5a6b' }), 58, 84, { y: GY, ry: 0.5, k: 1.1 }); S.set(P.sneaker({ color: '#ff5a6b' }), 67, 88, { y: GY, ry: 0.1, k: 1.1 }); S.set(P.teddy({}), -50, -80, { y: RY + 0.5, ry: PI + 0.4 }); S.set(P.toyCar({}), 36, -132, { y: GY, ry: 2.4, k: 2 }); S.set(P.skateboard({ color: '#ff5aa0' }), 46, -330, { y: GY, ry: 0.7 }); S.set(P.cap({}), 60, -204, { y: GY, ry: 2.6 }); S.set(P.ball({ kind: 'tennis' }), 22, -196, { y: GY }); }

    // ---- the tree with its bird house, and washing on the line
    S.set(P2.tree({}), -62, -146, { y: GY, ry: 2.5 }); S.set(P2.birdhouse({}), -44, -133, { y: 14, ry: 2.7, shadow: false, k: 1.15 }); S.set(P2.bird({}), -40, -127, { y: 9, ry: 2.4, shadow: false, check: false, keep: false }); S.raw(rod([-50, 12, -139], [-34, 8.9, -124], 1, '#96603b', 7), null, 'B2');
    S.set(P2.bird({ c: '#ff7a5f' }), -24, -100, { y: GY + 0.2, ry: 1 }); S.set(P2.toadstool({ h: 9 }), -32, -128, { y: GY }); S.set(P2.toadstool({ h: 7, c: '#ff8a3c' }), -27, -136, { y: GY }); S.set(P2.toadstool({ h: 6 }), -36, -120, { y: GY });
    S.set(P2.washing({}), -78, -246, { y: GY, ry: PI - 0.35 }); { const q = P2.hamper(); S.set(q, -44, -232, { y: GY, ry: 2.6, k: 1.2 }); } S.set(P2.ladder({ h: 92 }), -96, -196, { y: GY, ry: -1.1, rx: -0.3, check: false });
    S.set(P2.tree({ h: 185, r: 14, leafc: '#ffa3d0', leaf2: '#ffd0e6' }), 112, -340, { y: GY, ry: 1.2 });

    // ---- vegetable patch, then the finish among sunflowers
    S.mat = 'CRUMB'; S.raw(floor(-104, -8, -372, -300, GY + 0.75, 6, 9, (x, y, z) => (Math.round(z / 8) & 1 ? '#a0673e' : '#7f4f30'), (x, z) => (Math.round(z / 8) & 1 ? 1.4 : 0)), null, 'G'); for (let i = 0; i < 4; i++) { const z = -304 - i * 17; S.set(P2.seedSign({ pic: ['carrot', 'radish', 'sunpic', 'carrot'][i] }), -4 - i * 3, z, { y: GY, ry: PI - 0.5, k: 1.3 }); for (let k = 0; k < 6; k++) S.set(i & 1 ? P2.bush({ r: 5, c: '#8fd84a', seed: 3 }) : P2.tuft({ h: 12, n: 9, c: '#3fae4d', tip: '#8fe05a', seed: 7, w: 1.2 }), -18 - i * 2 - k * 13, z, { y: GY + 1.4, ry: k }); } S.set(P2.wateringCan({ c: '#ff8f3c' }), -2, -392, { y: GY, ry: 2.3, k: 1.3 });
    // a hose winding through the grass
    { const pts = []; for (let i = 0; i <= 46; i++) { const s = 60 + i * 5.4, a = S.spot(s, 0), d = 15 * Math.sin(i * 0.42) + (i > 40 ? 0 : 6); pts.push([a.x + Math.cos(a.h) * d, GY + 0.55 + hump(a.x, a.z), a.z + Math.sin(a.h) * d]); } S.raw(tube(pts, 0.8, '#ff9a2e', 6), null, 'M9h', 'gloss'); }
    S.supports(['pots', 'canes', 'tins', 'crates', 'books', 'canes', 'jars'], 18);

    // ---- flowers: low ones close to the road, taller further out, sunflowers towering behind
    const rel = (a) => a.y - GY, dc = [['#ffffff', '#ffc21f'], ['#ff8fc8', '#ffe25a'], ['#ffd84a', '#ff8a2e'], ['#c9a5ff', '#ffe25a']], tc = ['#ff4f6d', '#ffb52e', '#ff7ac0', '#b06bff', '#ff7a3c'];
    let k = 0; for (let s = -56; s < L + 78; s += 15) for (const sd of [-1, 1]) {
      const c0 = S.spot(s + (sd > 0 ? 7 : 0) + r() * 4, 0), i = k++, kind = i % 5; for (let j = 0; j < 3; j++) {
        const q = r(), d = sd * (c0.halfW + 4.6 + j * 2.6 + q * 5), dist = Math.abs(d) - c0.halfW, h = Math.round((rel(c0) + (dist < 9 ? -4 + r() * 4 : r() * 7)) / 2) * 2, m = (i >> 1) % 4;
        const p = kind === 4 ? P2.dandelion({ h: Math.min(h, 22) }) : kind & 1 ? P2.tulip({ h, c: tc[(i >> 1) % 5] }) : P2.daisy({ h, r: 2.3 + (j % 3) * 0.35, c: dc[m][0], eye: dc[m][1] }), b = S.by(p, s + (sd > 0 ? 7 : 0) + (j - 1) * 3.4, d, { apart: 1, tries: 5, t: 'M', turn: 0.3 });
        if (b) S.set(P2.tuft({ h: 11 + (j & 1) * 4, n: 9, seed: 3 + (i % 3), w: 1 }), b.x + (r() - 0.5) * 5, b.z + (r() - 0.5) * 5, { y: GY, ry: r() * 6, shadow: false, keep: false, t: 'M' }); }
    }
    for (let s = -30; s < L + 70; s += 30) for (const sd of [-1, 1]) if (r() < 0.8) S.by(P2.sunflower({ h: 46 + Math.round(r() * 4) * 6, k: 1.15 }), s + r() * 9, sd * (20 + r() * 16), { apart: 1, tries: 6, turn: 0.35, t: 'C' });
    for (let i = 0; i < 9; i++) S.set(P2.sunflower({ h: 52 + (i % 3) * 8, k: 1.3 }), -66 + i * 19, -391 - (i % 2) * 9, { y: GY, ry: PI + (r() - 0.5) * 0.5, t: 'B' });
    for (let z = 70; z > Z0 + 20; z -= 27) for (const x of [X0 + 13, X1 - 13]) if (r() < 0.85) S.set(r() < 0.5 ? P2.bush({ r: 11, f: pick(['#ff6fae', '#ffffff', '#ffd23f']) }) : P2.flowerClump({ h: 15, c: pick(['#ff5a6b', '#b48bff', '#ff8f3c']), seed: 4 }), x, z, { y: GY + 0.5, ry: r() * 6, k: 1.1, shadow: false, t: 'C' });
    // little things in the grass
    const T = [1, 2, 3, 4].map((q) => P2.tuft({ h: 5.5 + q, n: 9, seed: q, w: 0.8 })); for (let i = 0; i < 380; i++) { const s = -40 + r() * (L + 90), a = S.spot(s, (r() < 0.5 ? -1 : 1) * (3 + r() * r() * 48)); S.set(T[i & 3], a.x, a.z, { y: GY + hump(a.x, a.z), ry: r() * 6, k: 0.8 + r() * 0.7, shadow: false, keep: false, check: false, t: i % 3 ? 'F' : 'M' }); }
    for (let i = 0; i < 46; i++) { const a = S.spot(-20 + r() * (L + 40), (r() < 0.5 ? -1 : 1) * (6 + r() * 26)); if (S.apart(a.x, a.z, 2, GY, GY + 4)) S.set(P2.daisy({ h: 6, r: 1.6 }), a.x, a.z, { y: GY, ry: r() * 6, shadow: false, keep: false, t: 'F' }); }
    S.strew([P2.ladybird({}), P2.snail({}), P2.toadstool({ h: 4 }), P2.stone({ r: 4 }), P2.fruit({ kind: 'apple' })], { step: 9, o: { t: 'F' } });
    S.by(P2.snail({}), 26, 12, { y: GY + 0.3 }); S.set(MC.props?.ball ? MC.props.ball({ kind: 'soccer' }) : P2.stone({}), 26, -54, { y: GY, ry: 1 });
    for (const [p, x, z, o] of [[P2.pot({ r: 7.5, h: 14, c: '#4fb0ff' }), 17, 26, {}], [P2.gnome({ hat: '#8a5ae0', coat: '#ff8f3c' }), 17, 26, { y: GY + 13.6, ry: 0.5, k: 1.1 }], [P2.wateringCan({ c: '#ffcf3f' }), 38, 34, { k: 1.5, ry: 0.3 }], [P2.potPlant({ r: 8, h: 14, f: '#ff5a6b' }), 40, 56, { k: 1.4 }], [P2.potPlant({ r: 7, h: 13, c: '#ffffff', f: '#ffd23f' }), 62, 62, { k: 1.4 }], [P2.potPlant({ r: 6, h: 11, kind: 'cactus', c: '#35cf8d' }), 26, 48, { k: 1.4 }], [P2.fork({}), 2, 40, { ry: 0.6, rx: 0.15 }], [P2.flipflop({}), 58, 90, { k: 1.2, ry: 0.4 }], [P2.flipflop({}), 65, 92, { k: 1.2, ry: 0.1 }], [P2.sunflower({ h: 50, k: 1.1 }), 4, 70, {}], [P2.sunflower({ h: 58, k: 1.1 }), 94, 74, {}]]) S.set(p, x, z, { y: GY, ry: 0.5, ...o });
    S.by(P2.ladybird({}), 27, 11, { y: GY + 13 }); S.by(P2.ladybird({ c: '#ffb52e' }), 45, 25, { y: GY + 12.7, check: false, shadow: false });
  }

  // =====================================================================================================
  // 2. GOUDA GUMDROPS: a kitchen worktop on baking day
  // =====================================================================================================
  function kitchen(S) {
    const r = S.rnd, L = S.c.length, GY = -16, FY = -52, XW = -78, XE = 64, XR = 168, ZB = 112, ZF = -424, TOP = 84, pick = (a) => a[Math.floor(r() * a.length)]; S.beam = '#dd9d58';
    const PK = '#ff9ccb', MT = '#8fe3d0', CR = '#fff3df', SK = '#8fd8ff', YL = '#ffe08a';
    // the worktop: pale stone slabs with a rounded wooden edge, and the floor far below
    S.mat = 'CHINA'; S.raw(flat(floor(XW, XE, ZF, ZB, GY, 6, 24, (x, y, z) => pick(['#c9f3ea', '#d3f7ef', '#bfeee4', '#cdf5ec']))), null, 'G'); S.raw(G.xf(cbox(5, 5, ZB - ZF, 1.6, '#f0bd80'), M.t(XE + 0.6, GY - 2.1, (ZB + ZF) / 2)), null, 'G', 'gloss'); for (let i = 0; i < 24; i++) S.raw(G.quad([XW, GY + 0.05, 112 - i * 23.9], [XE, GY + 0.05, 112 - i * 23.9], [XE, GY + 0.05, 111.4 - i * 23.9], [XW, GY + 0.05, 111.4 - i * 23.9], '#a5dfd4'), null, 'G');
    S.raw(wallX(XE - 1, ZF, ZB, FY, GY - 3, 1, '#8fe3d0'), null, 'G'); S.raw(flat(floor(XE, XR, ZF, ZB, FY, 9, 48, (x, y, z) => ((Math.round(x / 11.6) + Math.round(z / 11.96)) & 1 ? '#ffffff' : '#ffb3d3'))), null, 'G');
    // walls: tiles below, paint with dots above, ceiling with beams
    const paint = '#ffe6f0'; S.mat = 'WALL'; S.raw(wallX(XW - 0.3, ZF, ZB, GY, TOP, 1, paint), null, 'G'); { const n = 46, g = G.empty(); for (let i = 0; i < n; i++) G.into(g, wallX(XR, lerp(ZF, ZB, i / n), lerp(ZF, ZB, (i + 1) / n), FY + 58, TOP, -1, i & 1 ? '#fffaf0' : '#ffeec4')); S.raw(g, null, 'G', 'matte', 0.8); } S.raw(wallX(XR - 0.2, ZF, ZB, FY, FY + 58, -1, '#d8f7ef'), null, 'G', 'matte', 0.7); S.raw(cbox(2.4, 3, ZB - ZF, 0.8, '#ffffff'), at(XR - 1, FY + 58, (ZB + ZF) / 2), 'G', 'matte', 0.5); S.raw(wallZ(ZB, XW, XR, FY, TOP, -1, '#ffe6f0'), null, 'G', 'matte', 0.8); S.raw(wallZ(ZF, XW, XR, FY, TOP, 1, '#fff0dc'), null, 'G'); S.raw(face(floor(XW, XR, ZF, ZB, TOP, 1, 1, '#fffaf3'), [0, -1, 0]), null, 'G', 'matte', 0.88); for (let z = 80; z > ZF; z -= 72) S.raw(G.box(XR - XW, 7, 9, '#f0c795'), at((XR + XW) / 2, TOP - 3.5, z), 'G');
    S.mat = 'CHINA'; const tiles = (w, h, m, a, b) => { const g = G.empty(), nx = Math.round(w / 9), ny = Math.round(h / 9), q = 0.42; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const x = -w / 2 + i * (w / nx), y = j * (h / ny), X = x + w / nx, Y = y + h / ny; G.into(g, face(G.quad([x + q, y + q, 0], [X - q, y + q, 0], [X - q, Y - q, 0], [x + q, Y - q, 0], (i * 7 + j * 5) % 11 === 0 ? a : (i + j) & 1 ? '#ffffff' : b), [0, 0, -1])); } S.raw(g, m, 'G', 'gloss', 0.35); };
    tiles(ZB - ZF, 36, at(XW, GY, (ZB + ZF) / 2, -PI / 2), PK, '#e2f8f3'); tiles(XR - XW, 36, at((XR + XW) / 2, GY, ZF + 0.3, PI), MT, '#ffeaf3'); tiles(XR - XW, 36, at((XR + XW) / 2, GY, ZB - 0.3, 0), PK, '#e2f8f3');
    // left wall: cupboards, shelves and windows
    const WL = (p, z, y, o = {}) => S.set(p, XW + (o.x || 0), z, { y, ry: -PI / 2, check: false, shadow: false, keep: false, t: 'B', ...o });
    S.mat = 'WOOD'; const shelf = (z, y, w, m = 0) => { S.raw(cbox(12, 1.8, w, 0.6, '#f0bd80'), at(XW + 6, y, z), S.key('B', XW, z)); for (const q of [-1, 1]) S.raw(tube([[XW, y - 7, z + q * w * 0.4], [XW + 3, y - 3, z + q * w * 0.4], [XW + 9, y - 1, z + q * w * 0.4]], 0.6, '#ffd866', 5), null, S.key('B', XW, z), 'gloss'); const set = [[P2.jar({ lid: PK, label: 'SWEETS' }), P2.plates({ n: 9 }), P2.teapot({}), P2.jam({})], [P2.potPlant({ r: 4, h: 6, c: MT, f: '#ff6fae' }), P2.spice({}), P2.spice({ c: '#7be0a0', lid: '#ffd23f' }), P2.jar({ kind: 'ball', c: ['#e2a058', '#ffd08f'], lid: MT, h: 12, label: 'OATS' })], [P2.cup({ b: PK }), P2.cup({}), P2.mixBowl({ c: YL, fill: null }), P2.honey()], [P2.plates({ n: 6 }), P2.jar({ kind: 'ball', c: ['#8a5438', '#6b3b26'], lid: YL, label: 'COCOA' }), P2.jam({ c: '#8a5ae0' }), P2.scales()]][m]; let q = z + w * 0.38; for (const p of set) { WL(p, q, y + 0.9, { x: 6.4, t: 'M' }); q -= (w * 0.78) / (set.length - 1); } };
    let m = 0; for (const [z, w, t] of [[84, 36, PK], [44, 44, 0], [2, 36, MT], [-36, 36, CR], [-82, 48, 0], [-140, 70, 1], [-196, 36, YL], [-234, 36, PK], [-282, 52, 0], [-346, 70, 1], [-402, 36, MT]]) { if (t === 1) { WL(P2.kitchenWindow({ w, c: z < -200 ? '#5fcfb8' : '#ff8fb5' }), z, GY + 26, { x: 2.4 }); WL(P2.potPlant({ r: 4, h: 7, c: PK, f: '#ffd23f' }), z + 20, GY + 26.5, { x: 5 }); WL(P2.potPlant({ r: 4, h: 7, c: SK, f: '#ff5a6b' }), z - 14, GY + 26.5, { x: 5 }); } else if (t) WL(P2.cupboard({ w, c: t }), z, GY + 34, { x: 7 }); else { shelf(z, GY + 38, w, m & 3); shelf(z, GY + 58, w, (m + 2) & 3); m++; } }
    for (const [z, w] of [[-16, 72], [-215, 74]]) WL(P2.utensilRail({ w }), z, GY + 28);
    // right side of the room: oven, fridge, drawers under a second worktop
    const WR = (p, z, y, o = {}) => S.set(p, XR - (o.x || 0), z, { y, ry: PI / 2, check: false, shadow: false, keep: false, t: 'B', lit: 0.4, ...o });
    for (const [z, k] of [[70, 'd'], [38, 'd'], [4, 'o'], [-32, 'd'], [-72, 'f'], [-110, 'd'], [-142, 'd'], [-176, 'o'], [-212, 'd'], [-244, 'd'], [-284, 'f'], [-322, 'd'], [-354, 'd'], [-388, 'd']]) { if (k === 'o') { WR(P2.oven({ c: z < -100 ? MT : PK }), z, FY, { x: 14 }); WR(P2.hob({}), z, FY + 36, { x: 14 }); WR(P2.pan({ c: '#ffb52e' }), z + 8, FY + 37, { x: 10 }); WR(P2.kettle({ c: '#8fd8ff' }), z - 8, FY + 37, { x: 19 }); } else if (k === 'f') WR(P2.fridge({ c: z < -100 ? PK : '#a6e6ff' }), z, FY, { x: 16 }); else { WR(P2.drawers({ w: 32, c: z % 4 ? MT : YL }), z, FY, { x: 13 }); S.raw(cbox(27, 2, 34, 0.8, '#ffffff'), at(XR - 13.5, FY + 35, z), S.key('B', XR, z), 'gloss'); } }
    for (const [z, t, w] of [[60, 1, 60], [-32, PK, 36], [-126, 1, 60], [-212, SK, 36], [-248, YL, 36], [-340, 1, 70], [-398, MT, 36]]) t === 1 ? WR(P2.kitchenWindow({ w, h: 48, c: '#ffb52e' }), z, FY + 56, { x: 2.4 }) : WR(P2.cupboard({ w, c: t }), z, FY + 58, { x: 7 }); { let i = 0; for (const [z, p] of [[70, P2.fruitBowl()], [36, P2.teapot({ dot: '#3fb7ff' })], [-32, P2.toaster({ c: PK })], [-110, P2.tierStand()], [-140, P2.jar({ h: 14, r: 4.4 })], [-212, P2.scales()], [-244, P2.crock({ kind: 'lollies' })], [-322, P2.mixer({ c: SK })], [-354, P2.jar({ kind: 'ball', h: 12, r: 4 })], [-388, P2.cakeStand({ c: MT })]]) WR(p, z, FY + 36, { x: 14 + (i++ % 3) * 2, t: 'M' }); }
    // behind the start
    const WB = (p, x, y, o = {}) => S.set(p, x, ZB - (o.x || 0), { y, ry: 0, check: false, shadow: false, keep: false, t: 'B', ...o }); for (const [x, q] of [[-56, MT], [-18, YL], [102, PK], [140, SK]]) WB(P2.cupboard({ w: 36, c: q }), x, GY + 34, { x: 7 }); WB(P2.kitchenWindow({ w: 72 }), 42, GY + 25, { x: 2.4 }); WB(P2.potPlant({ r: 4, h: 7, c: YL, f: '#ff6fae' }), 26, GY + 25.5, { x: 5 }); WB(P2.potPlant({ r: 4, h: 7, c: SK, f: '#ffffff' }), 58, GY + 25.5, { x: 5 }); WB(P2.utensilRail({ w: 40 }), -34, GY + 28);
    // far end: the sink with its running tap under a big window
    const WE = (p, x, y, o = {}) => S.set(p, x, ZF + (o.x || 0), { y, ry: PI, check: false, shadow: false, keep: false, t: 'B', ...o }); WE(P2.kitchenWindow({ w: 100, h: 62 }), 4, GY + 24, { x: 2.4 }); WE(P2.cupboard({ w: 36, c: PK }), -60, GY + 34, { x: 7 }); WE(P2.cupboard({ w: 36, c: MT }), 82, GY + 34, { x: 7 }); WE(P2.potPlant({ r: 5, h: 9, c: PK }), -26, GY + 24.6, { x: 5 }); WE(P2.potPlant({ r: 5, h: 9, c: YL, f: '#ff5a6b' }), 34, GY + 24.6, { x: 5 });
    S.set(P2.basin({ w: 46, d: 30 }), 4, ZF + 34, { y: GY, ry: PI, k: 1.15, check: false, shadow: false }); S.set(P2.plates({ n: 14 }), 44, ZF + 30, { y: GY }); S.set(P2.milk({ h: 13 }), -34, ZF + 32, { y: GY, ry: PI });
    for (const [x, z, q] of [[10, -70, PK], [-4, -152, MT], [2, -236, YL], [2, -330, PK]]) S.set(P2.pendant({ c: q, l: 34 }), x, z, { y: TOP, shadow: false, keep: false, check: false, k: 1.25, t: 'B' });

    // ---- the worktop itself, in the order he rides past it
    const b = (p, s, d, o) => S.by(p, s, d, o), up = (h, seed, kind = 'tubs') => P2.support({ kind, h, seed });
    b(P2.mixer({}), 34, 17, { turn: 0.9, k: 1.15 }); b(P2.mixBowl({ r: 8, h: 7 }), 18, 16); b(P2.whisk({}), 18, 18, { y: GY + 4, rz: 0.4, shadow: false, check: false }); b(P2.crock({}), 24, -14, { k: 1.1 }); b(P2.sack({ h: 15, w: 11, d: 7 }), 40, -17, { turn: 0.8 }); b(P2.eggs(), 12, -14, { ry: 0.5 }); b(P2.tierStand(), 62, -20); b(P2.milk({ h: 12.5 }), 30, -25); b(P2.butter(), 6, 15); b(P2.jar({ h: 16, r: 5, label: 'SWEETS' }), 52, 14, { turn: 0.4 });  b(P2.crock({ kind: 'lollies', c: '#ffffff', band: '#22cdb6' }), 72, 15, { k: 1.15 }); b(P2.rollingPin({}), 84, 24, { ry: 0.5, k: 1.2, y: GY + 0.6 }); b(P2.dough({ r: 17 }), 88, 27); for (const [q, w, z, y] of [['star', '#5ad1ff', 80, 20], ['heart', '#ff5a8f', 94, 22], ['round', '#ffd23f', 97, 32]]) b(P2.cutter({ shape: q, c: w }), z, y, { y: GY + 0.6, k: 1.2 });
    b(P2.sack({ h: 13, w: 9, label: 'SUGAR', band: MT, spill: 0 }), 50, -36, { turn: 0.9 }); b(P2.coolingRack(), 88, -22, { ry: 0.3, k: 1.35 }); b(P2.kettle({}), 104, 20, { k: 1.25, ry: 2 }); b(P2.cakeStand({}), 118, -18, { k: 1.25 }); b(P2.toaster({}), 128, 20, { turn: 0.9, k: 1.2 }); b(P2.towelRoll(), 140, -15, { k: 1.25 }); b(P2.pepperMill({ h: 14 }), 134, -13); b(P2.pepperMill({ h: 11, c: '#fff3df' }), 138, -20); b(P2.gingerbread({}), 150, 15, { k: 1.7, y: GY }); b(P2.gingerbread({ b: '#22cdb6' }), 156, 19, { k: 1.4, y: GY }); b(P2.jar({ h: 17, r: 5, c: ['#ff5a8f', '#ffffff', '#5ad1ff'], lid: YL, kind: 'ball' }), 166, 17); b(P2.scales(), 172, -20, { k: 1.3 }); b(P2.fruitBowl(), 184, -18, { k: 1.4 }); b(P2.mixBowl({ r: 9, h: 9, c: PK, fill: '#8a5438' }), 190, 21); b(P2.crock({ band: MT }), 200, 15, { k: 1.15 }); b(P2.recipe(), 208, -25, { k: 1.5, turn: 0.4 }); b(P2.honey(), 214, 15, { k: 1.4 }); b(P2.teapot({}), 222, 20, { k: 1.4, ry: 2.2 }); b(P2.tierStand(), 232, -20, { k: 1.1 }); b(P2.chocolate(), 240, 17, { k: 1.4, ry: 0.4 }); b(P2.jar({ h: 15, r: 4.6, label: 'SWEETS', lid: PK }), 248, 14); b(P2.mixer({ c: '#6fd8ff' }), 258, -20, { turn: 0.9, k: 1.2 }); b(P2.cakeStand({ c: '#c9b0ff', layers: 2 }), 268, 19, { k: 1.3 });
    b(P2.sack({ h: 14, w: 10, label: 'OATS', band: YL }), 282, -18, { turn: 0.7 }); b(P2.cane({ h: 15 }), 290, 14, { k: 1.1, y: GY - 0.2 }); b(P2.jar({ h: 18, r: 5.4, lid: MT }), 298, 15); b(P2.crock({ kind: 'lollies' }), 306, -15, { k: 1.2 }); b(P2.pan({}), 316, 24, { k: 1.4 }); b(P2.coolingRack(), 326, -22, { ry: 0.4, k: 1.35 }); b(P2.pan({ c: '#22cdb6', soup: '#ff8fbf' }), 332, 25, { k: 1.3 }); b(P2.milk({ h: 13 }), 342, -14); b(P2.eggs(), 350, -17, { k: 1.2 }); b(P2.cakeStand({ c: '#8fd8ff' }), 358, 18, { k: 1.3 }); b(P2.kettle({ c: '#8a6bff' }), 368, -19, { k: 1.3, ry: 2.4 }); b(P2.jar({ h: 16, r: 5, kind: 'ball', label: 'JAM' }), 378, 15); b(P2.cakeStand({ c: '#ffe08a' }), 390, -17, { k: 1.4 }); b(P2.gingerbread({}), 398, 13, { k: 1.8 }); b(P2.gingerbread({ b: '#ffd23f' }), 404, -13, { k: 1.7 }); b(P2.crock({ kind: 'lollies', band: '#ffd23f' }), 414, 13, { k: 1.25 }); b(P2.towelRoll(), 424, -16, { k: 1.2 }); b(P2.jar({ h: 17, r: 5.4 }), 436, 18); b(P2.jar({ h: 14, r: 4.6, kind: 'ball', lid: PK }), 442, -14);
    // behind the start: more baking, seen from the menu
    for (const [p, x, z, o] of [[P2.cakeStand({}), 18, 26, { k: 1.45 }], [P2.kettle({}), 44, 30, { k: 1.4, ry: 0.9 }], [P2.jar({ h: 17, r: 5.4, label: 'SWEETS' }), 32, 50, { k: 1.2 }], [P2.sack({ h: 16, w: 12, label: 'FLOUR' }), 54, 64, { ry: 0.5, k: 1.2 }], [P2.toaster({ c: YL }), 6, 60, { k: 1.4 }], [P2.towelRoll(), -14, 50, { k: 1.4 }], [P2.crock({}), 12, 90, { k: 1.5 }], [P2.mixer({ c: SK }), 32, 82, { k: 1.4, ry: 0.9 }], [P2.mixBowl({ r: 9, h: 8, c: SK }), -34, 26, {}], [P2.teapot({ dot: '#22cdb6' }), -14, 24, { k: 1.4 }], [P2.crock({ kind: 'lollies' }), 3, 34, { k: 1.25 }], [P2.tierStand(), 56, 98, { k: 1.3 }], [P2.gingerbread({}), 28, 16, { k: 1.7 }], [P2.jar({ h: 14, r: 4.6, kind: 'ball', lid: MT }), -40, 56, { k: 1.2 }], [P2.plates({ n: 12 }), -20, 84, { k: 1.4 }]]) S.set(p, x, z, { y: GY, ry: 0.4, ...o });
    b(P2.glove({}), 44, 32, { rx: 0.25 }); b(P2.timer({}), 47, -13, { k: 1.4 });
    S.supports(['tubs', 'cookies', 'straws', 'jars', 'cubes', 'cups', 'books'], 18);
    if (P) { b(P.mug({ color: '#22cdb6' }), 66, 14, { k: 1.7, ry: 2 }); b(P.cereal({ color: '#ff8f3c', name: 'CRUNCH' }), 112, -30, { k: 1.35 }); b(P.mug({ color: '#8a6bff' }), 226, -14, { k: 1.7, ry: 1 }); b(P.cereal({ color: '#3fb7ff', name: 'OATIES' }), 274, -32, { k: 1.4 }); b(P.mug({}), 346, 14, { k: 1.8 }); }
    // second row, towards the wall and the edge, so that no stretch is bare
    const row = [P2.jar({ h: 13, r: 4.4, lid: YL }), P2.jam({}), P2.mixBowl({ c: YL, r: 7.6 }), P2.milk({ h: 12 }), P2.crock({}), P2.jar({ h: 15, r: 5, kind: 'ball', lid: SK }), P2.cakeStand({ c: PK, layers: 2 }), P2.plates({ n: 12 }), P2.sack({ label: 'COCOA', band: '#a86a3e', h: 12 }), P2.scales(), P2.honey(), P2.fruitBowl(), P2.teapot({ c: PK, dot: '#ffffff' }), P2.towelRoll()]; let n = 0; for (let s = -20; s < L + 30; s += 25) for (const sd of [-1, 1]) S.by(row[(n = n + 5) % row.length], s + r() * 7, sd * (28 + r() * 16), { apart: 1, tries: 4, k: 1.15 + r() * 0.2, t: 'M' });
    // sweets and crumbs everywhere
    const G5 = ['#ff4f7f', '#ffb52e', '#35cf8d', '#5aa8ff', '#b48bff'], drops = G5.map((q) => P2.gumdrop({ c: q, k: 1.3 }));
    S.strew([...drops, P2.donut({}), P2.donut({ ice: '#8a5438' }), P2.donut({ ice: '#7fe0c8' }), P2.cupcake({ lo: 1 }), P2.cupcake({ c: '#a6ecd2', cup: '#ff6fae', lo: 1 }), P2.cookie({}), P2.cookie({ kind: 'sugar', seed: 2 }), P2.strawberry({ s: 1.3 }), P2.sugarCube({}), P2.fruit({ kind: 'orange' })], { from: -30, to: L + 40, step: 3.6, near: 3, far: 24, o: { t: 'F', k: 1.2 } });
    const sp = G5.concat('#ffffff').map((q) => P2.sprinkle({ c: q, k: 1.5 })); for (let i = 0; i < 330; i++) { const a = S.spot(-20 + r() * (L + 40), (r() - 0.5) * 44); S.set(sp[i % 6], a.x, a.z, { y: GY, ry: r() * 6, check: false, shadow: false, keep: false, t: 'F' }); }
    for (let i = 0; i < 9; i++) { const a = S.spot(20 + i * 48 + r() * 12, (i & 1 ? 1 : -1) * (12 + r() * 9)); S.raw(G.xf(G.disc(1, '#ffffff', 16), M.mul(M.t(a.x, GY + 0.1 + i * 0.004, a.z), M.ry(r() * 6), M.s(8 + r() * 5, 1, 5 + r() * 3))), null, 'G'); }
  }

  // =====================================================================================================
  // 3. MIDNIGHT BRIE: a study at night, warm lamps against the moonlight
  // =====================================================================================================
  function study(S) {
    const r = S.rnd, L = S.c.length, FY = -46, XL = -186, XR = 84, ZB = 112, ZF = -416, TOP = 92, pick = (a) => a[Math.floor(r() * a.length)]; S.beam = '#ab5c6c';
    // walls: panelling below, striped paper above; a wooden floor and a beamed ceiling
    S.mat = 'WOOD'; S.raw(flat(floor(XL, XR, ZF, ZB, FY, 24, 12, (x, y, z) => pick(['#6a3f6e', '#734673', '#613a69', '#6e4270']))), null, 'G'); for (let i = 1; i < 24; i++) { const x = lerp(XL, XR, i / 24); S.raw(G.quad([x, FY + 0.06, ZB], [x + 0.6, FY + 0.06, ZB], [x + 0.6, FY + 0.06, ZF], [x, FY + 0.06, ZF], '#4c2c58'), null, 'G'); }
    S.mat = 'WALL'; const paper = (w, m) => { const g = G.empty(), n = Math.round(w / 12); for (let i = 0; i < n; i++) { const x = -w / 2 + (i * w) / n, X = x + w / n; G.into(g, face(G.quad([x, 34, 0], [X, 34, 0], [X, TOP - FY, 0], [x, TOP - FY, 0], i & 1 ? '#5a479f' : '#6651ab'), [0, 0, -1])); G.into(g, face(G.quad([x, 0, 0], [X, 0, 0], [X, 34, 0], [x, 34, 0], '#7a4a78'), [0, 0, -1])); if (i & 1) G.into(g, G.xf(cbox(w / n * 1.5, 25, 1.2, 0.6, '#8a5684'), M.t((x + X) / 2, 17, -0.3))); if (i & 1) for (let y = 48; y < TOP - FY; y += 26) G.into(g, mark(1.9, [1, 0.8, 0.4, 0.35], [(x + X) / 2, y, -0.2], [0, 0, -1], 1.5, 4)); } G.into(g, G.xf(cbox(w, 3.4, 3, 0.9, '#a5688e'), M.t(0, 34.5, -1))); G.into(g, G.xf(cbox(w, 6, 3, 0.9, '#a5688e'), M.t(0, TOP - FY - 3, -1))); S.raw(g, m, 'G'); };
    paper(ZB - ZF, at(XL, FY, (ZB + ZF) / 2, -PI / 2)); paper(ZB - ZF, at(XR, FY, (ZB + ZF) / 2, PI / 2)); paper(XR - XL, at((XR + XL) / 2, FY, ZB, 0)); paper(XR - XL, at((XR + XL) / 2, FY, ZF, PI)); S.raw(face(floor(XL, XR, ZF, ZB, TOP, 1, 1, '#4a3a86'), [0, -1, 0]), null, 'G'); for (let z = 70; z > ZF; z -= 76) S.raw(G.box(XR - XL, 7, 8, '#7a4a78'), at((XR + XL) / 2, TOP - 3.5, z), 'G');
    // furniture along the walls
    const W = (p, wall, u, o = {}) => { const q = o.x || 0, a = { l: [XL + q, u, -PI / 2], r: [XR - q, u, PI / 2], b: [u, ZB - q, 0], f: [u, ZF + q, PI] }[wall]; return S.set(p, a[0], a[1], { y: FY, ry: a[2], check: false, shadow: false, keep: false, t: 'B', ...o }); };
    const BC = [1, 2, 3].map((q) => P2.bookcase({ seed: q, w: 48, c: ['#7d4676', '#6a4a9a', '#8a4a66'][q - 1] })); const BF = [1, 2, 3].map((q) => P2.bookcase({ seed: q, w: 48, far: 1, c: ['#7d4676', '#6a4a9a', '#8a4a66'][q - 1] })); const NW = P2.nightWindow({ moon: 0, w: 58, h: 112, arch: 0 }), NW2 = P2.nightWindow({ moon: 0, w: 62, h: 116, cur: '#3f7fd8' });
    [84, 34, -16, -66].forEach((z, i) => W(BC[i % 3], 'l', z, { x: 8, far: BF[i % 3] })); [-300, -350, -396].forEach((z, i) => W(BC[(i + 1) % 3], 'l', z, { x: 8, far: BF[(i + 1) % 3] })); W(P2.fireplace(), 'l', -182, { x: 14 }); W(P2.picture({ pic: 'mousepic', w: 34, h: 40 }), 'l', -182, { y: FY + 70, x: 1 }); W(BC[1], 'l', -112, { x: 8, far: BF[1] }); W(BC[2], 'l', -252, { x: 8, far: BF[2] }); W(P2.libraryLadder({}), 'l', -30, { x: 16 });
    { const y = FY + 62; for (const [p, q] of [[P2.candelabra(), 30], [P2.hourglass({}), 12], [P2.candle({ stand: 'stick' }), -34], [P2.bookPile({ n: 3 }), -18]]) W(p, 'l', -182 + q, { y, x: 12, t: 'M' }); }
    W(P2.nightWindow({ moon: 0.6, my: 0.44, w: 74, h: 126, cur: '#3f7fd8' }), 'r', 52, { y: FY + 12, x: 3.2, lit: 0.3 }); W(NW, 'r', -46, { y: FY + 14, x: 3.2 }); W(NW2, 'r', -170, { y: FY + 14, x: 3.2 }); W(NW, 'r', -290, { y: FY + 14, x: 3.2 }); W(NW2, 'r', -392, { y: FY + 14, x: 3.2 }); W(P2.grandfatherClock(), 'r', -106, { x: 8 }); W(BC[0], 'r', -228, { x: 8, far: BF[0] }); W(BC[1], 'r', -346, { x: 8, far: BF[1] }); W(P2.picture({ pic: 'cheese', w: 30, h: 26 }), 'r', 2, { y: FY + 72, x: 1 }); W(BC[2], 'r', 2, { x: 8, y: FY - 52 });
    for (const [x, i] of [[-160, 0], [-110, 1], [-60, 0], [18, 2]]) W(BC[i], 'b', x, { x: 8, far: BF[i] }); W(P2.grandfatherClock(), 'b', 59, { x: 9 }); W(P2.picture({ pic: 'seascape', w: 26, h: 22 }), 'b', -20, { y: FY + 74, x: 1 }); W(P2.bookcase({ seed: 3, w: 34, h: 60, c: '#8a4a66' }), 'b', -20, { x: 8 });
    // the great window ahead, with the crescent moon in it all the way
    W(P2.nightWindow({ moon: 1, w: 104, h: 132, cur: '#d8486e' }), 'f', -66, { y: FY + 14, x: 3.2, k: 1.0 }); W(BC[0], 'f', -158, { x: 8, far: BF[0] }); W(BC[2], 'f', 22, { x: 8, far: BF[2] }); W(P2.picture({ pic: 'moonpic', w: 26, h: 26 }), 'f', 62, { y: FY + 70, x: 1 });
    for (const [x, z] of [[-14, -92], [-64, -268], [-10, 60]]) S.set(P2.chandelier({}), x, z, { y: TOP - 42, shadow: false, keep: false, check: false, t: 'B' });

    // ---- the writing table under the first stretch
    const TA = -17; S.set(P2.table({ w: 84, l: 166, h: TA - FY, leather: '#2f8f7a' }), -6, -34, { y: FY, check: false, shadow: false, keep: false }); S.blob('square', -6, FY + 0.1, -34, -52, 52, -96, 96);
    const a = (p, x, z, o = {}) => S.set(p, x, z, { y: TA + 0.2, ry: PI, ...o }), up = P2.bookPile;
    a(P2.bankerLamp({}), 17, -34, { ry: PI + 0.5, k: 1.25 }); a(up({ n: 6, seed: 2 }), -18, -22, { ry: 0.3 }); a(P2.candle({ h: 5 }), -18, -22, { y: TA + 13.4, shadow: false, keep: false }); a(P2.cushion({}), 9, -88, { k: 1.1 }); a(P2.inkwell(), -16, 8, { k: 1.4, ry: 2.8 }); a(P2.openBook(), -28, 10, { ry: 2.9, k: 1.3 }); a(P2.magnifier(), 14, -12, { ry: 0.7, k: 1.4 }); a(P2.mapSheet(), 21, 10, { ry: 0.3, k: 1.3 }); a(P2.spectacles(), 11, 4, { ry: 0.5, k: 1.4 }); a(P2.candle({ stand: 'stick', h: 7 }), -14, -46, { k: 1.2 }); a(P2.hourglass({ k: 1.35 }), -30, -44, {}); a(P2.cup({ b: '#ff8fbf' }), 28, -14, { k: 1.35 }); a(up({ n: 4, seed: 5 }), 28, -52, {}); a(up({ n: 8, seed: 9 }), -39, -64, { ry: 1 }); a(P2.candelabra(), 29, -100, { k: 1.2 }); a(P2.scroll({}), 24, -26, { ry: 0.6 }); a(P2.scroll({ l: 7 }), 21, 20, { ry: 1.2 }); a(P2.letter({}), -30, -10, { ry: 0.4 }); a(P2.letter({ c: '#ffd6e4' }), -33, -4, { ry: 1.1 }); a(P2.telescope(), -92, -110, { y: FY, ry: 0.7 }); a(P2.gramophone(), -26, 40, { ry: 0.6 }); a(P2.candelabra(), 27, 30, { ry: 0.5, k: 1.2 }); a(P2.bigGlobe({ r: 6.5 }), 12, 38, { ry: 2.6, k: 0.85 }); a(P2.candle({}), 13, 20, {}); a(up({ n: 5, seed: 12 }), -12, 30, {}); a(P2.candle({ h: 4 }), -12, 30, { y: TA + 11.6, shadow: false, keep: false }); a(P2.bankerLamp({ c: GLOW(1, 0.55, 0.3, 0.5) }), -36, 26, { ry: 0.5, k: 1.2 }); a(P2.bigGlobe({ r: 6 }), -38, -84, { k: 0.8 });

    // ---- the great spiral winds around a tower of books with a candle on top
    const c = S.c; let s0 = 0, s1 = 0, q = 0; for (const p of c.map.path) { if (p.t === 'step') continue; if (p.turn > 300) { s0 = q; s1 = q + p.len; } q += p.len; } let x = 0, z = 0, n = 0; for (let s = lerp(s0, s1, 0.18); s < lerp(s0, s1, 0.82); s++) { const p = c.at(s); x += p.x; z += p.z; n++; } x /= n; z /= n; for (let i = 0; i < 60; i++) { let d = 1e9, w = null; for (let s = s0; s <= s1; s += 2) { const p = c.at(s), e = Math.hypot(p.x - x, p.z - z); if (e < d) { d = e; w = p; } } x += ((x - w.x) / d) * 0.12; z += ((z - w.z) / d) * 0.12; }
    S.mat = 'CARPET'; { let y = FY, i = 0; S.raw(G.disc(46, '#8a3f78', 36), at(x, FY + 0.12, z), 'G'); S.raw(G.disc(41, '#ffc94a', 36), at(x, FY + 0.18, z), 'G'); S.raw(G.disc(39, '#4a3fa8', 36), at(x, FY + 0.24, z), 'G'); for (let k = 0; k < 12; k++) S.raw(G.xf(G.extrude(G.star(4, 1.9), 0.1, '#ffd970'), M.mul(M.t(x + Math.cos(k * TAU / 12) * 32, FY + 0.3, z + Math.sin(k * TAU / 12) * 32), M.rx(-PI / 2))), null, 'G'); const C = ['#e0466a', '#3f6fe0', '#f0a030', '#2fa88a', '#8a55d8', '#d86a3a', '#4a50c0']; while (y < 13) { const h = y < -6 ? 3 + (i * 7 % 4) * 0.7 : 1.7 + (i % 3) * 0.3, k = 1; S.set(P2.bigBook(y < -6 ? { w: 11.4, h, l: 14, c: C[i % 7] } : { w: 5.4, h, l: 6.8, c: C[i % 7] }), x, z, { y, ry: i * 0.42 + (i & 1 ? PI : 0), k, shadow: false, keep: false, check: false, t: 'M' }); y += h * k; i++; } S.set(P2.candle({ h: 11, r: 2.1 }), x, z, { y, k: 0.8, shadow: false, check: false, t: 'M' }); S.blob('shadow', x, FY + 0.4, z, -15, 15, -15, 15); S.placed.push([x, z, 9, FY, -4], [x, z, 5, -4, y + 12]); S.tower = [x, y, z]; }
    // things standing around it on the floor
    const f = (p, X, Z, o = {}) => S.set(p, X, Z, { y: FY, ...o }); f(P2.standardLamp({ h: 74 }), 24, -196, {}); f(P2.armchair({}), 28, -152, { ry: 1.0, k: 1.2 }); f(P2.armchair({ c: '#3f6fe0' }), -112, -214, { ry: 2.4, k: 1.1 }); f(P2.bigGlobe({ r: 13 }), -96, -160, { k: 1.45 }); f(P2.standardLamp({ h: 70 }), -128, -146, {}); f(up({ n: 14, w: 12, l: 15, seed: 21, t: 2.8 }), 2, -232, {}); f(P2.candle({ h: 6 }), 2, -232, { y: FY + 37, shadow: false, keep: false }); f(up({ n: 12, w: 12, l: 15, seed: 23, t: 2.8 }), -76, -140, {}); f(up({ n: 10, w: 12, l: 15, seed: 25, t: 2.8 }), -6, -166, {}); f(up({ n: 16, w: 12, l: 15, seed: 27, t: 2.6 }), 20, -236, {}); f(P2.potPlant({ r: 9, h: 16, c: '#4a90e8', f: '#ff9fce' }), 52, -222, { k: 1.3 }); f(P2.potPlant({ r: 9, h: 16, c: '#ff8f5a', f: '#c9a5ff' }), -146, -100, { k: 1.4 });

    // ---- the long library table under the last stretch
    const TB = -5; S.set(P2.table({ w: 116, l: 166, h: TB - FY, c: '#8a4a72', leather: '#4a50c0' }), -68, -319, { y: FY, check: false, shadow: false, keep: false }); S.blob('square', -68, FY + 0.1, -319, -70, 70, -97, 97);
    const b = (p, s, d, o = {}) => S.by(p, s, d, { y: TB + 0.2, ...o }); b(P2.chessSet({ s: 3.4 }), 352, 24, { ry: 0.4 }); b(P2.candelabra(), 338, 17, { k: 1.3 }); b(P2.orrery(), 372, -23, { k: 1.4 }); b(P2.bankerLamp({}), 356, -16, { k: 1.4, ry: 2.6 }); b(up({ n: 9, seed: 31 }), 342, -15, {}); b(P2.hourglass({ k: 1.8 }), 382, 16, {}); b(P2.telescope(), 398, 26, { k: 0.62, ry: 2 }); b(up({ n: 11, seed: 33 }), 392, -15, {}); b(P2.candle({ stand: 'stick', h: 8 }), 402, -14, { k: 1.5 }); b(P2.inkwell(), 410, 13, { k: 2 }); b(P2.openBook(), 414, -22, { k: 1.5 }); b(P2.bigGlobe({ r: 7 }), 424, 17, { k: 1.1 }); b(P2.gramophone(), 432, -20, { k: 1.1 }); b(P2.candelabra(), 440, 14, { k: 1.35 }); b(up({ n: 10, seed: 35 }), 448, -14, {}); b(P2.bankerLamp({ c: GLOW(0.95, 0.42, 0.55, 0.5) }), 454, 16, { k: 1.4 }); b(P2.cup({}), 446, 13, { k: 1.6 }); b(P2.chess({ kind: 'king', k: 2.6 }), 466, -12, {}); b(P2.chess({ kind: 'queen', k: 2.6, c: '#8a74f4' }), 474, -17, {}); b(P2.chess({ kind: 'knight', k: 2.6 }), 480, 13, {}); b(P2.candelabra(), 500, -12, { k: 1.4 }); b(P2.candelabra(), 500, 12, { k: 1.4 }); b(up({ n: 8, seed: 37 }), 512, 4, {}); b(P2.candle({ h: 7 }), 330, -14, { k: 1.4 }); b(P2.spectacles(), 366, 13, { k: 1.8 }); b(P2.magnifier(), 388, 26, { k: 1.8 }); b(P2.mapSheet(), 430, 28, { k: 1.4 });
    b(up({ n: 6, seed: 41 }), 458, -30, {}); b(up({ n: 12, seed: 43 }), 416, 34, {}); b(P2.candle({ stand: 'stick', h: 9 }), 366, -36, { k: 1.4 });

    S.supports((i, h) => (h > 26 ? 'column' : ['books', 'brass', 'column', 'jars', 'books', 'brass'][i % 6]), 18);
    const cp = ['pawn', 'rook', 'bishop', 'knight', 'queen'].flatMap((k) => [P2.chess({ kind: k, k: 1.25, seg: 8 }), P2.chess({ kind: k, c: '#8a74f4', k: 1.25, seg: 8 })]); S.strew([...cp, P2.letter({}), P2.scroll({}), P2.candle({ h: 4, r: 0.9 }), P2.bigBook({}), P2.bigBook({ c: '#3f6fe0', h: 1.8 }), P2.cup({}), P2.bigBook({ c: '#f0a030', w: 7, l: 10 })], { from: -10, to: L + 20, step: 8, near: 3, far: 28, o: { t: 'F' } });
    for (let i = 0; i < 26; i++) { const X = lerp(XL + 30, XR - 30, r()), Z = lerp(ZF + 40, ZB - 20, r()); if (S.ground(X, Z) > FY + 1 || !S.apart(X, Z, 9, FY, FY + 20)) continue; S.set(i % 3 ? up({ n: 3 + (i % 5), w: 12, l: 15, seed: 50 + (i % 6), t: 2.6 }) : P2.bigBook({ w: 13, l: 17, h: 3, c: pick(['#e0466a', '#3f6fe0', '#f0a030', '#2fa88a']) }), X, Z, { y: FY, ry: r() * 6 }); }
    S.strew([up({ n: 4, seed: 61 }), up({ n: 6, seed: 62 }), P2.openBook(), P2.candle({ stand: 'stick', h: 7 }), P2.hourglass({}), P2.spectacles(), P2.mapSheet()], { from: 325, to: L + 20, step: 9, near: 9, far: 42, o: { k: 1.4 } });
    if (P) { f(P.teddy({ shirt: '#4a90e8' }), -110, -211, { y: FY + 23, ry: 2.4, check: false, shadow: false }); f(P.guitar({}), -150, -232, { ry: -1.2, k: 1.1 }); a(P.alarmClock({}), -32, -62, { ry: PI + 0.3, k: 1.3 }); a(P.pencil({}), 8.5, 9, { ry: 0.7, k: 1.2 }); b(P.mug({ color: '#e0466a' }), 398, -14, { k: 1.8 }); b(P.alarmClock({ color: '#4a90e8' }), 420, -14, { k: 1.8 }); }
    S.cat = [9, TA + 4.8, -88];
  }
  const GROUND = {
    meadow: () => -20,
    candy: (x, z) => (x < 62 && x > -76 ? -16 : -999),
    moon: (x, z) => (Math.abs(x + 6) < 41 && Math.abs(z + 34) < 82 ? -16.8 : Math.abs(x + 68) < 57 && Math.abs(z + 319) < 82 ? -4.8 : -46),
  }, SCENES = { meadow: garden, candy: kitchen, moon: study };

  // ---------- arches, flags, banners ----------
  const banner = (R, text, bg, w, h) => {
    const cv = document.createElement('canvas'); cv.width = 768; cv.height = Math.round((768 * h) / w); const x = cv.getContext('2d'), W = cv.width, H = cv.height, r = H * 0.3, p = 10;
    const box = (i, c) => { x.fillStyle = c; x.beginPath(); x.moveTo(i + r, i); x.arcTo(W - i, i, W - i, H - i, r); x.arcTo(W - i, H - i, i, H - i, r); x.arcTo(i, H - i, i, i, r); x.arcTo(i, i, W - i, i, r); x.closePath(); x.fill(); };
    box(p, '#ffffff'); box(p + 16, bg); x.save(); x.globalAlpha = 0.18; x.fillStyle = '#ffffff'; x.beginPath(); x.ellipse(W / 2, H * 0.12, W * 0.46, H * 0.36, 0, 0, TAU); x.fill(); x.restore();
    x.font = `900 ${Math.round(H * 0.62)}px "Arial Rounded MT Bold", "Baloo 2", "Nunito", "Fredoka", ui-rounded, system-ui, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    x.lineWidth = H * 0.13; x.strokeStyle = 'rgba(40,20,90,.55)'; x.strokeText(text, W / 2, H * 0.56, W * 0.84); x.lineWidth = H * 0.06; x.strokeStyle = '#ffffff'; x.strokeText(text, W / 2, H * 0.53, W * 0.84); x.fillStyle = '#ffe14a'; x.fillText(text, W / 2, H * 0.53, W * 0.84);
    return R.sign(cv, w, h);
  };
  // two posts and a curved beam, road centre at the origin
  function arch(name, W, H, th, big) {
    const p = new Part(), y0 = -0.9, yt = H - 1.6, rad = big ? 0.46 : 0.38, m = 14, pt = (i, k = 1) => { const a = PI * (1 - i / m), c = Math.cos(a), s = Math.sin(a); return [Math.sign(c) * Math.abs(c) ** 0.55 * W * k, yt + s ** 0.55 * 1.6 * k, 0]; };
    for (const sd of [-1, 1]) {
      const X = sd * W; p.g(cbox(1.7, 1, 1.9, 0.3, th.wood[0]), at(X, -0.75, 0));
      if (name === 'meadow') { // pencils
        p.g(can(rad * 1.02, 0.9, '#ff8fa8', 10), at(X, -0.3, 0)); p.g(can(rad * 1.1, 0.7, '#dfe6f2', 10, 0.05), at(X, 0.55, 0)); p.g(G.cyl(rad, rad, yt + 0.6, (x, y, z) => (Math.round((Math.atan2(z, x) / TAU) * 6 + 6) & 1 ? th.post[0] : th.post[1]), 6, false), at(X, 1.2 + (yt + 0.6) / 2, 0)); p.m(G.cyl(0.15, rad, 1.3, '#f7dcae', 10, false), at(X, yt + 2.45, 0)); p.g(G.cyl(0, 0.16, 0.5, '#ff5a5f', 8, false), at(X, yt + 3.34, 0));
      } else if (name === 'moon') { // brass candlesticks
        p.g(lat([[0.9, yt + 0.9], [0.95, yt + 0.7], [0.4, yt + 0.3], [0.32, yt - 1], [0.6, yt - 1.4], [0.32, yt - 1.8], [0.3, 4.6], [0.62, 4.2], [0.3, 3.8], [0.36, 1.4], [0.9, 0.3], [0.95, -0.3]], shade('#ffc94a', 0.3), 12), at(X, 0, 0)); p.m(can(0.42, 1.7, GLOW(1, 0.95, 0.8, 0.3), 9), at(X, yt + 0.8, 0)); p.flame(X, yt + 2.75, 0, 0.55);
      } else { const n = 7; for (let i = 0; i < n; i++) p.g(G.cyl(rad, rad, (yt - y0) / n + 0.01, th.post[i & 1], 12, false), at(X, y0 + ((i + 0.5) * (yt - y0)) / n, 0)); p.p(P2.cupcake({ c: sd < 0 ? '#ffe08a' : '#ff9ccb', cup: '#22cdb6' }), at(X, yt + 0.35, 0, 0, 0.62)); }
    }
    if (name === 'candy') for (let i = 1; i < m - 1; i++) p.g(tube([pt(i), pt(i + 1)], rad, th.post[i & 1], 9));
    else { // a bent ruler (wood or brass) with its marks
      const c0 = name === 'moon' ? '#ffc94a' : '#ffd98a', c1 = name === 'moon' ? '#b5703a' : '#a8683a', q = 0.55, a = 1, b = m - 1; for (let i = a; i < b; i++) { const u = pt(i), v = pt(i + 1), d = V.norm(V.sub(v, u)), n = [-d[1], d[0], 0], U = [u[0] + n[0] * 0.16, u[1] + n[1] * 0.16], Q = [v[0] + n[0] * 0.16, v[1] + n[1] * 0.16]; for (const [A, B2, N] of [[[U[0], U[1], q], [Q[0], Q[1], q], 1], [[u[0], u[1], q], [v[0], v[1], q], -1]]) p.g(face(G.quad(A, B2, [B2[0], B2[1], -q], [A[0], A[1], -q], c0), V.mul(n, N))); for (const z of [-q, q]) { p.g(face(G.quad([U[0], U[1] + 0.5, z], [Q[0], Q[1] + 0.5, z], [v[0], v[1] - 0.35, z], [u[0], u[1] - 0.35, z], c0), [0, 0, Math.sign(z)])); for (let k = 0; k < 4; k++) { const e = lerp(u[0], v[0], k / 4), f = lerp(U[1], Q[1], k / 4) + 0.48; p.g(face(G.quad([e, f, z * 1.08], [e + 0.07, f, z * 1.08], [e + 0.07, f - (k ? 0.28 : 0.48), z * 1.08], [e, f - (k ? 0.28 : 0.48), z * 1.08], c1), [0, 0, Math.sign(z)])); } } } }
    return p.done();
  }

  // ---------- put it all together ----------
  // room: the place the race runs through ({ draw, ambient }), instead of scenery of its own. map.skin changes the road's colours.
  MC.createWorld = function (R, course, room = null, haz = null) {
    const name = room ? 'bedroom' : THEMES[course.map.theme] ? course.map.theme : 'meadow', th = { ...THEMES[name], ...course.map.skin, flags: [...(course.map.skin?.flags || []), ...THEMES[name].flags].slice(0, Math.max(5, course.map.skin?.flags?.length || 0)) }, night = name === 'moon', dye = MC.palette ? MC.palette(room ? course.map.theme : null) : null, c = course, rnd = MC.rng({ meadow: 11, candy: 23, moon: 37 }[name] || 5);
    const env = { ...th.env }, own = [], keep = (m) => (own.push(m), m), mesh = (g) => keep(R.mesh(g));
    if (dye) { for (const k of ['tile', 'party', 'kerb', 'wood', 'post', 'flags']) if (th[k]) th[k] = th[k].map((q) => MC.pal(hex(q))); for (const k of ['low', 'stud', 'trim', 'beam']) if (th[k]) th[k] = MC.pal(hex(th[k])); if (th.sign) th.sign = '#' + MC.pal(th.sign).slice(0, 3).map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join(''); } // the road wears the colours of the room
    const laid = c.maze || c.drums || c.party ? { main: [], fine: [], piers: [] } : buildRoad(c, th), road = laid.main.map(mesh).map((m) => (R.stay ? R.stay(m) : m)), roadFine = laid.fine.map(mesh), roadFar = c.maze || c.drums || c.party ? [] : buildRoad(c, th, true).main.map(mesh);
    const S = new Stage(c, rnd, GROUND[name] || (() => -99)), glows = []; if (SCENES[name]) SCENES[name](S);
    if (course.map.decor) { let n = 0; const add = (fin, g, m, mat) => { if (mat && MC.tagGeom) mat === 'WOOD' ? MC.tagWood(g) : MC.tagGeom(g, MC.MAT[mat]); const p = m || [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; S.B.add(fin, g, m, { nudge: add.nudge, group: 'M' + Math.floor((p[12] + 200) / 45) + '/' + Math.floor((p[14] + 200) / 45) }); n++; };
      course.map.decor({ G, M, V, P: MC.props, course: c, room, haz, rnd, add, prop: (nm, o, m) => { const p = MC.props[nm](o || {}); add.nudge = ++S.B.k; for (const f of ['matte', 'gloss', 'metal']) if (p[f]) add(f, p[f], m); add.nudge = undefined; }, light: (x, y, z, range, color, power = 1, halo = 0) => glows.push({ x, y, z, range, color, power, halo, p: rnd() * 6 }), at: (s, d = 0, up = 0, turn = 0) => { const a = c.at(s, d); return M.mul(M.t(a.x, a.y + up, a.z), M.ry(-a.h - turn)); } }); }

    // ----- start and finish -----
    const aS = c.at(c.startS + 11), aF = c.at(c.finishS), wS = aS.halfW + 0.95, wF = aF.halfW + 1.05, place = (a, y = 0) => at(a.x, a.y + y, a.z, -a.h), inFront = (m, y, z, f = 0) => M.mul(m, M.t(0, y, z), M.ry(f)), mS = place(aS), mF = place(aF), party = new Part(), high = course.map.key && course.map.cam && course.map.cam.up > 8.5 && !course.map.party ? 3.4 : 0; // a high camera must pass under the signs
    for (const [m, W, H, big, bw, bh] of [[mS, wS, 8.9 + high, 0, 5.5, 1.44], [mF, wF, 9.5 + high, 1, 6.9, 1.84]]) { party.p(arch(name, W, H, th, big), m); party.g(cbox(bw, bh, 0.26, 0.12, '#ffffff'), M.mul(m, M.t(0, H - 0.55, 0.5))); if (th.cover && MC.props.bow) for (const s of [-1, 1]) party.g(MC.props.bow({ w: 2.6, color: th.beam }).gloss || MC.props.bow({ w: 2.6, color: th.beam }).matte, M.mul(m, M.t(s * W, H * 0.62, 0.7))); for (const s of [-1, 1]) party.g(rod([s * bw * 0.36, H - 0.55 + bh * 0.45, 0.42], [s * bw * 0.36, H + 0.15, 0.2], 0.07, '#ffffff', 4), m); }
    const sgS = keep(banner(R, 'START!', th.sign, 5.6, 1.55)), sgF = keep(banner(R, 'GOAL!', th.sign, 7, 1.95)), signs = [[sgS, inFront(mS, 8.35 + high, 0.69), aS, 1], [sgF, inFront(mF, 8.95 + high, 0.72), aF, 1], [sgF, inFront(mF, 8.95 + high, 0.2, PI), aF, -1]];
    { const posts = [c.finishS, c.finishS + 7, c.finishS + 14, c.finishS + 21], H = 2.7, g = G.empty(); let f = 0; // bunting along the run-out
      for (const sd of [-1, 1]) for (let i = 0; i < posts.length; i++) { const a = c.at(posts[i], sd * (aF.halfW + 0.55)); if (i) { party.g(G.cyl(0.08, 0.1, H + 0.5, th.post[1], 8, false), at(a.x, a.y + H / 2 - 0.25, a.z)); party.g(ball(0.2, th.beam, 9, 6), at(a.x, a.y + H + 0.1, a.z)); party.g(ball(0.24, th.beam, 9, 6), at(a.x, a.y - 0.25, a.z)); }
        if (i === posts.length - 1) continue; const b = c.at(posts[i + 1], sd * (aF.halfW + 0.55)), q = (t) => [lerp(a.x, b.x, t), lerp(a.y, b.y, t) + H - Math.sin(PI * t) * 0.55, lerp(a.z, b.z, t)], nn = [Math.cos(aF.h), 0, Math.sin(aF.h)], m = 10;
        for (let k = 0; k < m; k++) { const u = q(k / m), v = q((k + 1) / m), w = q((k + 0.5) / m); G.into(g, face(G.quad(u, v, [v[0], v[1] + 0.05, v[2]], [u[0], u[1] + 0.05, u[2]], '#ffffff'), nn)); G.into(g, face(G.tri(q((k + 0.12) / m), q((k + 0.88) / m), [w[0], w[1] - 0.6, w[2]], hex(th.flags[f++ % 5])), nn)); } } party.m(g); }
    const pd = party.done(); for (const l of pd.lights) S.lights.push({ ...l, p: rnd() * 6 }); S.B.add('gloss', pd.gloss, null, { group: 'party' }); S.B.add('matte', pd.matte, null, { group: 'party' });

    // ----- upload: solid scenery by group, one sheet of labels and soft shadows, glass last -----
    if (night) for (const l of S.lights) if (l.kind === 'flame' || l.kind === 'lamp') { const y = GROUND[name](l.x, l.z); if (l.y - y < 30 && l.y > y) S.blob('glow', l.x, y + 0.16 + rnd() * 0.05, l.z, -14 - l.r, 14 + l.r, -14 - l.r, 14 + l.r); else if (l.y - y < 90 && l.r > 15) S.blob('glow', l.x, FLOORGLOW(name) + 0.4, l.z, -46, 46, -46, 46); }
    const reach = { B: 460, C: 172, N: 48, W: 900, G: 900, M: c.maze || c.drums || c.party ? 420 : 125, F: 64, p: 260, g: 110 }; // how far away each kind of group is still drawn
    const built = S.B.finish(R), sets = built.list.filter((q) => q.opts.alpha === undefined), glass = built.list.filter((q) => q.opts.alpha !== undefined); for (const q of built.list) own.push(q.mesh);
    const decals = []; { const { cv, uv } = P2.sheet(night), tmp = R.sign(cv, 1, 1), tex = tmp.tex; tmp.tex = null; if (tmp.bufs) R.free(tmp); for (const key in S.decals) { const d = S.decals[key], n = d.p.length / 3, g = { p: d.p, n: new Float32Array(n * 3), c: new Float32Array(n * 4).fill(1) }, u = new Float32Array(n * 2); for (let i = 0; i < n; i++) { g.n[i * 3 + 1] = 1; const [cell, a, b] = d.uv[i], q = uv[cell] || uv.shadow; u[i * 2] = lerp(q[0], q[2], a); u[i * 2 + 1] = lerp(q[1], q[3], b); } const m = R.mesh(g, u, tex); m.shared = decals.length > 0; decals.push([keep(m), key === 'all' ? 1e9 : reach.M * 0.8]); } }

    // ----- moving things -----
    const cloth = (col) => mesh(G.merge(G.grid(8, 2, (u, v) => { const w = 0.16 * u * Math.sin(u * 7), k = 1 - 0.12 * u; return [[u * 1.7, (0.5 - v) * 1.0 * k, w], V.norm([-Math.cos(u * 7) * 0.8, 0, 1])]; }, hex(col)), G.xf(G.cyl(0.05, 0.05, 2.1, '#ffffff', 8), M.t(0, -0.5, 0)), G.xf(G.sphere(0.12, hex('#ffe14a', 0.3), 8, 6), M.t(0, 0.6, 0))));
    const cl = [cloth(th.flags[0]), cloth(th.flags[2])], flags = []; for (const [a, w, y] of [[aS, wS * 0.55, 10.2], [aF, wF * 0.6, 10.9]]) for (const sd of [-1, 1]) flags.push({ x: a.x, y: a.y, z: a.z, m: cl[sd < 0 ? 0 : 1], p: M.t(a.x + Math.cos(a.h) * w * sd, a.y + y, a.z + Math.sin(a.h) * w * sd), h: a.h, p0: sd });
    let zed = null; const movers = []; // { x, y, z, far, draw(r, t) }
    const one = (p) => mesh(p.gloss && p.matte ? G.merge(p.matte, p.gloss) : p.gloss || p.matte), TOY = { mat: MC.MAT ? MC.MAT.MATTE : 0, cast: false, gloss: 0.25, noShadow: true };
    if (name === 'meadow') {
      const bf = [['#ff8fd0', '#ffffff'], ['#ffd23f', '#ff7a3c'], ['#5fc4ff', '#ffffff'], ['#c9a5ff', '#ffe25a']].map(([a, b]) => one(P2.butterfly({ a, b }))), bee = one(P2.bee());
      for (let i = 0, s = 14; s < c.length + 10; s += 17, i++) { const sd = i & 1 ? -1 : 1, q = S.spot(s, sd * (9 + rnd() * 4)), a = S.spot(s, 0), m = i % 4 === 3 ? bee : bf[i % 4], y = a.y + 1.5 + rnd() * 4, p = rnd() * 6, k = i % 4 === 3 ? 0.9 : 1.05; movers.push({ x: q.x, y, z: q.z, far: 70, draw(r, t) { const w = t * 0.7 + p, x = q.x + Math.cos(w) * 1.7, z = q.z + Math.sin(w * 1.3) * 2.4, h = Math.atan2(1.7 * Math.sin(w), -3.1 * Math.cos(w * 1.3)); r.draw(m, M.mul(M.t(x, y + Math.sin(t * 1.9 + p) * 0.6, z), M.ry(h), i % 4 === 3 ? M.s(k) : M.s(k, 0.35 + 0.95 * Math.abs(Math.sin(t * 7 + p)), k)), TOY); } }); }
    }
    if (night) {
      const [cx, cy, cz] = S.cat, body = one(P2.catBody({})), head = one(P2.catHead({})), tail = one(P2.catTail({})), K = 1.35, ry = PI + 0.25; movers.push({ x: cx, y: cy, z: cz, far: 170, draw(r, t) { const b = Math.sin(t * 1.5), base = M.mul(M.t(cx, cy - 1.4, cz), M.ry(ry), M.s(K)); r.draw(body, M.mul(base, M.s(1 + b * 0.008, 1 + b * 0.028, 1 + b * 0.012)), TOY); r.draw(head, M.mul(base, M.t(6.6, 0.9 + b * 0.06, -5.2), M.ry(-0.8), M.s(1.15)), TOY); r.draw(tail, M.mul(base, M.rz(0.012 * b)), TOY); } }); S.zzz = [cx - 9, cy + 9, cz + 7]; const ZC = [1, 1, 1, 0.9]; zed = mesh(G.merge(G.xf(cbox(2, 0.5, 0.4, 0.1, ZC), M.t(0, 0.95, 0)), G.xf(cbox(2, 0.5, 0.4, 0.1, ZC), M.t(0, -0.95, 0)), G.xf(cbox(2.4, 0.5, 0.36, 0.1, ZC), M.rz(0.82))));
      const pe = one(P2.pendulum()); movers.push({ x: 59, y: 10, z: 104, far: 230, draw(r, t) { r.draw(pe, M.mul(M.t(59, -46 + 54, 112 - 9 - 5.9), M.rz(Math.sin(t * 2.2) * 0.1)), TOY); } }, { x: 76, y: 10, z: -106, far: 150, draw(r, t) { r.draw(pe, M.mul(M.t(84 - 8 - 5.9, -46 + 54, -106), M.ry(PI / 2), M.rz(Math.sin(t * 2.2 + 1) * 0.1)), TOY); } });
    }
    const water = name === 'candy' ? mesh(G.merge(G.cyl(1.15, 1.5, 15, [0.62, 0.9, 1, 0.5], 9, false), G.xf(G.cyl(0.5, 0.7, 15.2, [0.95, 1, 1, 0.7], 6, false), M.t(0.5, 0, -0.9)))) : null;
    for (const l of S.lights) if (l.kind === 'tap') movers.push({ x: l.x, y: l.y + 7, z: l.z, far: 400, draw(r, t) { r.draw(water, M.mul(M.t(l.x, l.y + 8.4, l.z), M.ry(t * 5), M.s(1 + 0.05 * Math.sin(t * 19), 1.06, 1 + 0.05 * Math.cos(t * 17))), TOY); for (let i = 0; i < 9; i++) { const q = (t * 1.3 + i * 0.37) % 1, a = i * 2.4; r.sprite(l.x + Math.cos(a) * (2 + q * 4), l.y + 1.4 + Math.sin(PI * q) * 3.4, l.z + Math.sin(a) * (2 + q * 4), 0.55 * (1 - q * 0.5), '#ffffff', 0.8 * (1 - q), 3); } } });

    // clouds in the garden sky travel with the rider
    let sky = null; if (name === 'meadow') { const g = new MC.Buf(9000), puff = ball(1, (x, y, z, nx, ny) => mix([0.82, 0.92, 1, 0.75], [1, 1, 1, 0.75], clamp(ny * 0.8 + 0.6, 0, 1)), 8, 5); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + rnd() * 0.25, e = 0.2 + (i % 3) * 0.13 + rnd() * 0.07, D = 330, k = 9 + rnd() * 9; for (let j = 0; j < 5; j++) { const o = (j - 2) * 0.95 * k, w = k * [0.65, 0.95, 1.2, 1, 0.6][j]; g.add(puff, M.mul(M.t(Math.sin(a) * D, Math.sin(e) * D, -Math.cos(a) * D), M.ry(-a), M.t(o, w * 0.45, 0), M.s(w, w * 0.8, w * 0.7))); } } sky = mesh(g); }

    const motes = Array.from({ length: night ? 26 : 18 }, () => [rnd() * 30, rnd() * 9, rnd() * 30, rnd() * 6, rnd()]), moteCol = night ? ['#ffe6a0', '#fff6d0', '#ffd9a8'] : name === 'candy' ? ['#ffffff', '#fff3d6', '#ffffff'] : ['#ffffff', '#ffd0e4', '#fff2a0'];
    const ROADOPT = { cast: false, gloss: 0.22, shine: 50, rim: 0.12, mat: MC.MAT ? MC.MAT[night ? 'PAINT' : name === 'candy' ? 'CHINA' : 'FABRIC'] : 0 }, SOFT = { mat: MC.MAT ? MC.MAT.MATTE : 0, cast: false, gloss: 0.05, shine: 14, rim: 0.22, noShadow: true }, MILD = { mat: MC.MAT ? MC.MAT.MATTE : 0, cast: false, gloss: 0.22, shine: 30, rim: 0.25, noShadow: true }, SHINY = { mat: MC.MAT ? MC.MAT.PLASTIC : 0, cast: false, gloss: 0.5, shine: 48, rim: 0.3, noShadow: true }, GLASS = { cast: false, gloss: 0.9, shine: 90, rim: 1, alpha: night ? 0.22 : 0.3, noShadow: true }, SKY = { cast: false, gloss: 0, rim: 0, noShadow: true };
    for (const q of sets) { q.o = q.opts.gloss > 0.2 ? SHINY : SOFT; q.far = reach[q.name[0]] ?? 200; if (q.name[0] === 'F') q.o = MILD; if (q.name === 'M9h') q.far = 150; if (q.name === 'party') q.o = { ...q.o, noShadow: false }; }
    for (const q of sets) if (q.name[0] === 'W') q.twin = sets.find((p) => p.name === 'N' + q.name.slice(1) && p.opts === q.opts)?.mesh || sets.find((p) => p.name === 'N' + q.name.slice(1))?.mesh;
    const lights = S.lights.filter((l) => l.kind !== 'tap');
    void MC.WORLD_DEBUG?.({ S, name, sets, glass, laid });

    function glow(r, t, e, F) {
      for (const l of lights) {
        const dx = l.x - e[0], dy = l.y - e[1], dz = l.z - e[2], d = Math.hypot(dx, dy, dz); if (d > (l.r > 5 ? 330 : 150) || dx * F[0] + dy * F[1] + dz * F[2] < -l.r) continue; const f = 0.88 + 0.03 * Math.sin(t * 1.9 + l.p * 7) + 0.018 * Math.sin(t * 3.3 + l.p * 3), k = l.kind;
        r.fade = clamp(((l.r > 5 ? 330 : 150) - d) / 40, 0, 1);
        if (r.light && k !== 'steam') r.light(l.x, l.y, l.z, k === 'moon' ? 0 : k === 'fire' ? 110 : k === 'lamp' ? 30 + l.r * 5 : 24 + l.r * 14, k === 'flame' || k === 'fire' ? '#ff9a3c' : k === 'ember' ? '#ff7a30' : '#ffd890', k === 'fire' ? 2 : night ? 1.5 : 0.8, f);
        if (k === 'flame') { r.sprite(l.x, l.y + l.r * 0.2, l.z, l.r * 3 * f, '#ffb24a', 0.15, 0); r.sprite(l.x, l.y, l.z, l.r * 1.1 * f, '#fff0a8', 0.35, 0); }
        else if (k === 'lamp') r.sprite(l.x, l.y, l.z, l.r * 1.5, night ? '#ffcf7a' : '#fff6c9', night ? 0.17 : 0.2, 0);
        else if (k === 'ember') r.sprite(l.x, l.y, l.z, l.r * 1.25 * f, '#ff8a3c', 0.5, 0);
        else if (k === 'moon') r.sprite(l.x, l.y, l.z, l.r, '#ffe9a0', 0.3, 0);
        else if (k === 'fire') { for (let i = 0; i < 4; i++) { const q = i / 4, w = 1 - q * 0.75; r.sprite(l.x + Math.sin(t * 2.6 + i * 2 + l.p) * q * 1.4, l.y + (i - 1) * l.r * 0.5 * f, l.z + Math.sin(t * 3.1 + i + l.p) * q * 1.4, l.r * 0.62 * w, ['#ff6a2e', '#ff8f2e', '#ffb52e', '#ffd84a'][i], 0.92, 3); } r.sprite(l.x, l.y - l.r * 0.4, l.z, l.r * 0.42, '#fff0a0', 1, 3); }
        else if (k === 'steam' && d < 120) for (let i = 0; i < 4; i++) { const q = (t * 0.28 + i / 4 + l.p) % 1; r.sprite(l.x + Math.sin(t * 1.3 + i * 2 + l.p) * l.r * 0.5 * q, l.y + q * l.r * 5, l.z, l.r * (0.5 + q * 1.1), '#ffffff', 0.42 * Math.sin(PI * q), 0); }
      }
      r.fade = 1;
      if (S.zzz && Math.hypot(S.zzz[0] - e[0], S.zzz[2] - e[2]) < 130) for (let i = 0; i < 3; i++) { const q = (t * 0.22 + i / 3) % 1, k = (0.5 + q) * Math.min(1, 6 * (1 - q), 6 * q); r.draw(zed, M.mul(M.t(S.zzz[0] - q * 4, S.zzz[1] + q * 9, S.zzz[2]), new Float32Array([r.right[0], r.right[1], r.right[2], 0, r.up[0], r.up[1], r.up[2], 0, -F[0], -F[1], -F[2], 0, 0, 0, 0, 1]), M.rz(Math.sin(t + i * 2) * 0.2), M.s(k)), TOY); } // Zzz
    }

    return {
      env, haz,
      stats: () => ({ tris: Math.round(own.reduce((a, m) => a + m.n / 3, 0)), meshes: own.length, lights: lights.length, dropped: S.dropped.length }),
      draw(r, t) {
        const e = r.cam.eye, F = r.fwd, gap = (m) => Math.hypot(m.ctr[0] - e[0], m.ctr[1] - e[1], m.ctr[2] - e[2]) - m.rad;
        // everything melts in over the last stretch of its reach
        const melt = (d, far, band = far * 0.3) => clamp((far - d) / band, 0, 1), at = (f, go) => { if (f > 0) { r.fade = f * f * (3 - 2 * f); go(); r.fade = 1; } };
        for (let i = 0; i < road.length; i++) { const f = melt(gap(road[i]), 40, 16); if (f < 1) r.draw(roadFar[i], null, ROADOPT); at(f, () => r.draw(road[i], null, ROADOPT)); at(melt(gap(roadFine[i]), 62), () => r.draw(roadFine[i], null, ROADOPT)); }
        const near = MC.worldDetail ?? 1; // a slow phone may set this to 0.6: small things then vanish sooner
        for (const q of sets) { if (q.twin && melt(gap(q.twin), reach.N) >= 1) continue; at(melt(gap(q.mesh), q.far < 400 && q.name !== 'party' ? q.far * near : q.far), () => r.draw(q.mesh, null, q.o)); } for (const q of glass) at(melt(gap(q.mesh), reach.g), () => r.draw(q.mesh, null, GLASS));
        for (const [m, d] of decals) at(melt(gap(m), d), () => r.draw(m, null, SOFT)); for (const [m, x, a, w] of signs) { const p = (a.x - e[0]) * Math.sin(a.h) - (a.z - e[2]) * Math.cos(a.h); if (p * w > 0) at(melt(Math.abs(p), 220) * clamp(Math.abs(p) / 1.5, 0, 1), () => r.draw(m, x, {})); } // only the side one can read
        if (sky) r.draw(sky, M.mul(M.t(e[0], e[1] * 0.5, e[2]), M.ry(t * 0.0025)), SKY);
        const away = (q) => Math.hypot(q.x - e[0], q.y - e[1], q.z - e[2]);
        for (const q of movers) if ((q.x - e[0]) * F[0] + (q.y - e[1]) * F[1] + (q.z - e[2]) * F[2] > -14) at(melt(away(q), q.far), () => q.draw(r, t));
        for (const f of flags) at(melt(away(f), 95), () => r.draw(f.m, M.mul(f.p, M.ry(-f.h - 0.25 + Math.sin(t * 2.3 + f.p0) * 0.3), M.s(1, 1, Math.sin(t * 3 + f.p0) * 1.1)), {}));
        glow(r, t, e, F);
        for (const l of glows) { const d = Math.hypot(l.x - e[0], l.y - e[1], l.z - e[2]); if (d > 130) continue; const f = 0.95 + 0.05 * Math.sin(t * 2.2 + l.p); r.light(l.x, l.y, l.z, l.range, l.color, l.power, f); if (l.halo) r.sprite(l.x, l.y, l.z, l.halo, l.color, 0.3 * clamp((130 - d) / 30, 0, 1), 0); }
        if (haz) haz.draw(r, t);
        // dust in the light, petals or flour drift in a box that wraps around the camera
        const cx = e[0] + F[0] * 15, cz = e[2] + F[2] * 15, wrap = (v, o) => ((((v - o) % 30) + 30) % 30) - 15 + o;
        for (let i = 0; i < motes.length; i++) { const q = motes[i], x = wrap(q[0] + t * 0.5 + Math.sin(t * 0.7 + q[3]) * 0.8, cx), z = wrap(q[2] + Math.cos(t * 0.6 + q[3]) * 0.8, cz), y = e[1] - 4.5 + ((q[1] + (night ? 0 : 9 - ((t * 0.35) % 9))) % 9) + Math.sin(t + q[3]) * 0.3; const mf = clamp((Math.hypot(x - e[0], z - e[2]) - 9) / 4, 0, 1) * clamp((15 - Math.max(Math.abs(x - cx), Math.abs(z - cz))) / 3, 0, 1); if (mf <= 0) continue; r.fade = mf; r.sprite(x, y, z, night ? 0.1 : name === 'candy' ? 0.07 : 0.09 + q[4] * 0.05, moteCol[i % 3], night ? 0.35 + 0.35 * Math.sin(t * 1.6 + q[3] * 5) : 0.8, night ? 0 : 3, t * 0.8 + q[3]); } r.fade = 1;
      },
      dispose(r) { haz?.dispose(); for (const m of own.splice(0)) { if (m.shared) m.tex = null; r.free(m); } },
    };
  };
  const FLOORGLOW = (name) => (name === 'moon' ? -46 : name === 'candy' ? -16 : -20);
})();
