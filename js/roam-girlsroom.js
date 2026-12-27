// roam-girlsroom.js: Free Roam of the Girl's Bedroom. A pink room at tea time, with a dollhouse one can live in, a bed with a canopy,
// a music box that turns, and a star lamp: touch it and night falls, and the stars become a road through the air.
// Same form as js/roam.js (see CONTRACT2.md). Axes: x -120 (dressing table wall) .. 120 (window wall), z -95 (behind the dollhouse) .. 95, floor y 0, ceiling 96.
// What does something here (tick): the lift in the dollhouse, the turning music box and saucers, the wind-up key, the piano keys, the dance floor under the bed, the star lamp, the snow globe.
(function () {
  const MC = globalThis.MC, { M, G, V } = MC, at = MC.at, { sin, cos, abs, min, max, PI, floor, hypot, atan2 } = Math, ID = 'girlsroom';
  (MC.ROOMS = MC.ROOMS || {})[ID] = { id: ID, name: "Girl's Bedroom", blurb: 'A pink room full of toys that do things. Light the star lamp!', crumbs: 25, theme: 'room', create: (R) => MC.atOnce(create(R, (g) => R.mesh(g))), steps: (R) => create(R, (g) => R.later(g)) };
  const HI = 96, RX = 120, RZ = 95, C = { pink: '#ffb3cf', rose: '#f283ad', rasp: '#c2557f', cream: '#fff0e2', white: '#fffaf5', mint: '#8fdcc6', mintD: '#5fd0b4', orchid: '#d9a3d6', blush: '#ffd6e4', biscuit: '#f7d9c4', yellow: '#fff0e2', red: '#f283ad', orange: '#ffb3cf', green: '#8fdcc6', sky: '#ffd6e4', violet: '#d9a3d6' };
  const CANDY = [C.pink, C.cream, C.rose, C.mint, C.blush, C.white, C.orchid, C.pink];
  const glow = (c, g = 0.8) => { c = MC.col(c); return [c[0], c[1], c[2], g]; }, lighter = (c, k = 0.25) => MC.mix(c, '#ffffff', k), darker = (c, k = 0.2) => MC.mix(c, '#7a2650', k);

  // built in small steps (every yield), so that a room can be made ready while something else is on the screen. up: uploads a shape
  function* create(R, up) {
    if (MC.palette) MC.palette(ID);
    const collider = new MC.Collider(3), B = new MC.Builder({ collider, chunk: 1e6 }), P = MC.props || {}, rnd = MC.rng(11);
    const crumbs = [], crumbWish = [], updrafts = [], lamps = [], shade = new MC.Buf(3000), sunny = new MC.Buf(600), beams = new MC.Buf(200), glassy = new MC.Buf(600), stats = {}, piles = [], gates = [];
    function gate(id, x, y, z, h, w = 8, tall = 9) {
      const m = M.mul(M.t(x, y, z), M.ry(-h)), kind = { type: 'gate', gate: id }; collider.add(G.xf(G.box(w, tall, 0.7, '#ffffff'), M.t(0, tall / 2, 0)), m, kind);
      for (const s of [1, -1]) collider.add(G.xf(G.box(1.5, tall + 1.5, 1.7, '#ffffff'), M.t(s * (w / 2 + 0.75), (tall + 1.5) / 2, 0)), m); collider.add(G.xf(G.box(w + 3, 1.7, 1.7, '#ffffff'), M.t(0, tall + 0.85, 0)), m);
      gates.push({ id, x, y, z, h, w, tall, m, k: 0, open: false });
    }
    let layer = 'm';
    // ================= tools =================
    const cell = (x, z) => `${MC.clamp(floor((x + 120) / 80), 0, 2)}${MC.clamp(floor((z + 95) / 63.4), 0, 2)}`;
    // every piece goes to a mesh named "<layer>:<cell of the room>"
    function add(fin, g, m, o = {}) {
      if (!g || !g.p.length) return; const mt = o.mat ?? (fin === 'matte' ? 'WOOD' : 0); if (mt && MC.tagGeom) mt === 'WOOD' || mt === 'WOODV' ? MC.tagWood(g, mt === 'WOODV') : MC.tagGeom(g, MC.MAT[mt]); const p = g.p, i = 3 * floor(p.length / 6), q = m ? M.pt(m, p[i], p[i + 1], p[i + 2]) : [p[i], p[i + 1], p[i + 2]], l0 = o.layer || layer, l = l0 === 'm' && o.cast === false ? 'sh' : l0; if (fin === 'metal' && (l === 's' || l === 'u')) fin = 'gloss';
      B.add(fin, g, m, { ...o, cast: o.cast ?? !'shuwd'.includes(l), group: `${l}:${l === 'sh' || l === 'd' ? 'a' : l === 'u' ? (q[0] > 40 ? 'e' : q[2] > 20 ? 's' : 'v') : l === 'w' ? 'n' : l === 'h' ? (q[0] > 20 ? 'e' : 'w') : cell(q[0], q[2])}` });
    }
    // a shared prop: placed by matrix. o.solid false = only decoration; o.hit = own collision shape
    function prop(name, opts, m, o = {}) {
      const p = P[name] && P[name](opts || {}); if (!p) return; let n = 0; o = { ...o, nudge: ++B.k, pal: o.pal ?? !(/^(plant|potPlant|flowerClump|bush|globe|teddy)$/.test(name) || (name === 'ball' && opts && opts.kind === 'basket')) }; // living things and brown bears keep their own colours
      for (const f of ['matte', 'gloss', 'metal', 'glass']) if (p[f]) { add(f, p[f], m, { mat: f === 'matte' ? 'MATTE' : 0, ...o, solid: p.col === undefined && !p.free && o.solid !== false && !o.hit, kind: o.kind || p.kind }); n += p[f].p.length / 9; }
      if (MC.PILE && MC.PILE[name] && p.matte) { let g = p.matte; if (opts && opts.pattern === 'none') { const s = G.empty(); for (let i = 0; i < g.p.length; i += 9) if (abs(g.n[i + 1]) < 0.75 && g.p[i + 1] < 0.7) for (let v = i / 3; v < i / 3 + 3; v++) { s.p.push(g.p[v * 3], g.p[v * 3 + 1], g.p[v * 3 + 2]); s.n.push(g.n[v * 3], g.n[v * 3 + 1], g.n[v * 3 + 2]); s.c.push(g.c[v * 4], g.c[v * 4 + 1], g.c[v * 4 + 2], g.c[v * 4 + 3]); } g = s; } piles.push([G.xf(o.pal && MC.recolor ? MC.recolor(g) : g, m), MC.PILE[name]]); }
      if (o.hit) collider.add(o.hit, m, o.kind || p.kind); else if (p.col && o.solid !== false) collider.add(p.col, m, o.kind || p.kind); const s = stats[name] || (stats[name] = [0, 0]); s[0]++; s[1] += n;
    }
    function Q(g, a, b, c, d, color, face) { // quad lit from the side that `face` points to
      let n = V.cross(V.sub(b, a), V.sub(c, a)); if (V.len(n) < 1e-9) n = V.cross(V.sub(c, a), V.sub(d, a)); n = V.norm(n); if (face && V.dot(n, face) < 0) n = V.mul(n, -1); for (const p of [a, b, c, a, c, d]) G.vert(g, p, n, color); return g;
    }
    // box with softly rounded edges: 44 triangles
    function bev(w, h, d, r, color) {
      const g = G.empty(), H = [w / 2, h / 2, d / 2]; r = min(r, H[0] * 0.95, H[1] * 0.95, H[2] * 0.95); const E = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
      const pt = (a, s) => { const o = [0, 0, 0]; for (let k = 0; k < 3; k++) o[k] = s[k] * (k === a ? H[k] : H[k] - r); return o; }, nn = (a, s) => V.mul(E[a], s[a]);
      const S = (a, sa, b, sb, c, sc) => { const o = [0, 0, 0]; o[a] = sa; o[b] = sb; o[c] = sc; return o; };
      for (let a = 0; a < 3; a++) for (const s of [1, -1]) {
        const b = (a + 1) % 3, c = (a + 2) % 3, q = [S(a, s, b, -1, c, -1), S(a, s, b, 1, c, -1), S(a, s, b, 1, c, 1), S(a, s, b, -1, c, 1)]; for (const i of [0, 1, 2, 0, 2, 3]) G.vert(g, pt(a, q[i]), nn(a, q[i]), color);
        for (const sb of [1, -1]) { const u = S(a, s, b, sb, c, -1), v = S(a, s, b, sb, c, 1); for (const [k, w2] of [[a, u], [a, v], [b, v], [a, u], [b, v], [b, u]]) G.vert(g, pt(k, w2), nn(k, w2), color); }
      }
      for (const x of [1, -1]) for (const y of [1, -1]) for (const z of [1, -1]) for (let k = 0; k < 3; k++) G.vert(g, pt(k, [x, y, z]), nn(k, [x, y, z]), color);
      return g;
    }
    // box from corner to corner. o: r edge radius (0 = plain), ry turn about its centre, fin, solid, kind
    function box(x0, y0, z0, x1, y1, z1, color, o = {}) { const w = x1 - x0, h = y1 - y0, d = z1 - z0, r = o.r ?? min(0.3, w / 5, h / 5, d / 5); add(o.fin || 'matte', r ? bev(w, h, d, r, color) : G.box(w, h, d, color), at((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, o.ry || 0), o); }
    const cbox = (x, y, z, w, h, d, color, o) => box(x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2, color, o);
    const cyl = (x, y, z, r, h, color, o = {}) => add(o.fin || 'matte', G.cyl(o.top ?? r, r, h, color, o.seg || 14, o.caps !== false), at(x, y + h / 2, z, 0, 1, o.rx || 0, o.rz || 0), o);
    const ball = (x, y, z, r, color, o = {}) => add(o.fin || 'gloss', G.sphere(1, color, o.seg || 12, o.rings || 8), M.mul(M.t(x, y, z), M.ry(o.ry || 0), M.s(r * (o.sx || 1), r * (o.sy || 1), r * (o.sz || 1))), o);
    const line = (a, b, r, color, o = {}) => add(o.fin || 'matte', G.tube([a, b], r, color, o.seg || 4), null, { solid: false, ...o });
    // flat patch on a floor or table (no thickness, no collision)
    // floor paintings and shadows leave out the ways down: calls f for each rectangle that is left round the holes
    const around = (x0, z0, x1, z1, y, f) => {
      if (y < -0.1 || y > 0.4) return f(x0, z0, x1, z1);
      for (const h of []) if (x0 < h.x1 && x1 > h.x0 && z0 < h.z1 && z1 > h.z0) {
        const a = max(x0, h.x0), b = Math.min(x1, h.x1), c = max(z0, h.z0), d = Math.min(z1, h.z1), g = (p, q, u, v) => { if (u - p > 0.01 && v - q > 0.01) around(p, q, u, v, y, f); };
        g(x0, z0, x1, c); g(x0, d, x1, z1); g(x0, c, a, d); g(b, c, x1, d); return;
      }
      f(x0, z0, x1, z1);
    };
    const patch = (ax, az, bx, bz, y, color, o = {}) => o.m ? patch1(ax, az, bx, bz, y, color, o) : around(ax, az, bx, bz, y, (p, q, u, v) => patch1(p, q, u, v, y, color, o));
    const patch1 = (x0, z0, x1, z1, y, color, o = {}) => add('matte', Q(G.empty(), [x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], color, [0, 1, 0]), o.m || null, { solid: false, cast: false, mat: 'FELT', ...o });
    // a flat rectangle in space cut into cells, with rectangular holes. o, u, v: corner and unit vectors
    function panel(o, u, v, U, W, face, color, { holes = [], step = 12, stepV = step, solid = true, fin = 'matte', cast, pal, mat = 'WALL' } = {}) {
      const cuts = (L, s, k) => { const c = new Set([0, L]); for (let i = 1; i * s < L - 0.01; i++) c.add(i * s); for (const h of holes) for (const q of [h[k], h[k + 2]]) if (q > 0 && q < L) c.add(q); return [...c].sort((a, b) => a - b); };
      const A = cuts(U, step, 0), D = cuts(W, stepV, 1), g = G.empty(), p = (a, b) => [o[0] + u[0] * a + v[0] * b, o[1] + u[1] * a + v[1] * b, o[2] + u[2] * a + v[2] * b];
      for (let i = 0; i < A.length - 1; i++) for (let j = 0; j < D.length - 1; j++) { const a = (A[i] + A[i + 1]) / 2, b = (D[j] + D[j + 1]) / 2; if (holes.some((h) => a > h[0] && a < h[2] && b > h[1] && b < h[3])) continue; Q(g, p(A[i], D[j]), p(A[i + 1], D[j]), p(A[i + 1], D[j + 1]), p(A[i], D[j + 1]), typeof color === 'function' ? color(a, b, i, j) : color, face); }
      add(fin, g, null, { solid, cast, mat, pal });
    }
    // smooth path through points [x,y,z,width?]: frames about `step` apart. bank: lean into bends
    function path(pts, step = 2.5, bank = 0, closed = false) {
      const n = pts.length, at4 = (i) => pts[closed ? (i + n) % n : MC.clamp(i, 0, n - 1)], out = [];
      for (let i = 0; i < (closed ? n : n - 1); i++) { const [a, b, c, d] = [at4(i - 1), at4(i), at4(i + 1), at4(i + 2)], L = hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2]), k = max(1, Math.round(L / step)); for (let j = 0; j < k; j++) { const t = j / k, f = (q) => { const e = 0.5; return b[q] + e * t * (c[q] - a[q] + t * (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q] + t * (3 * (b[q] - c[q]) + d[q] - a[q]))); }; out.push({ p: [f(0), MC.clamp(f(1), min(b[1], c[1]), max(b[1], c[1])), f(2)], w: MC.lerp(b[3] || 0, c[3] || b[3] || 0, t) }); } }
      if (!closed) out.push({ p: pts[n - 1].slice(0, 3), w: pts[n - 1][3] || 0 }); else out.push({ ...out[0] });
      const N = out.length - 1; let s = 0;
      out.forEach((q, i) => {
        const A = out[closed ? (i + N - 1) % N : max(0, i - 1)].p, D = out[closed ? (i + 1) % N : min(N, i + 1)].p; q.T = V.norm(V.sub(D, A)); let r = V.norm([-q.T[2], 0, q.T[0]]); q.h = atan2(q.T[0], -q.T[2]);
        if (bank && (closed || (i > 0 && i < N))) { let c = 0, m = 0; for (let k = -3; k <= 3; k++) { const e = out[closed ? (i + k + N) % N : MC.clamp(i + k, 1, N - 1)].p, e0 = out[closed ? (i + k - 1 + N) % N : MC.clamp(i + k - 1, 0, N)].p, e1 = out[closed ? (i + k + 1) % N : MC.clamp(i + k + 1, 0, N)].p; let h = atan2(e1[0] - e[0], -(e1[2] - e[2])) - atan2(e[0] - e0[0], -(e[2] - e0[2])); while (h > PI) h -= 2 * PI; while (h < -PI) h += 2 * PI; c += h / max(0.5, hypot(e1[0] - e[0], e1[2] - e[2])); m++; } const b = MC.clamp((c / m) * bank, -0.45, 0.45) * (closed ? 1 : MC.smooth(min(i, N - i) / 4)); r = V.norm([r[0], -Math.tan(b), r[2]]); q.lift = abs(Math.tan(b)); }
        q.R = r; q.U = V.norm(V.cross(r, q.T)); if (i) s += V.len(V.sub(q.p, out[i - 1].p)); q.s = s;
      }); return out;
    }
    // Path for a road: the same line, but evenly spaced and smoothed, with banking that builds up and fades gently
    const bell = (v, i, k, sig, get) => { const n = Math.min(i, v.length - 1 - i, k); if (n < 1) return get(v[i]); let a = 0, w = 0; for (let j = -n; j <= n; j++) { const q = Math.exp(-0.5 * (j / (sig * Math.min(1, n / k + 0.15))) ** 2); a += get(v[i + j]) * q; w += q; } return a / w; };
    function smoothPath(pts, step, bank, half) {
      const D = 0.5; let d = path(pts, 0.4).map((q) => q.p); // dense, then even spacing
      const even = (v, gap) => { const len = [0]; for (let i = 1; i < v.length; i++) len.push(len[i - 1] + V.len(V.sub(v[i], v[i - 1]))); const L = len[v.length - 1], n = max(2, Math.round(L / gap)), o = []; let j = 0; for (let i = 0; i <= n; i++) { const t = (L * i) / n; while (j < v.length - 2 && len[j + 1] < t) j++; const k = MC.clamp((t - len[j]) / (len[j + 1] - len[j] || 1), 0, 1); o.push([0, 1, 2].map((q) => MC.lerp(v[j][q], v[j + 1][q], k))); } return o; };
      d = even(d, D); d = d.map((_, i) => [bell(d, i, 8, 4, (q) => q[0]), bell(d, i, 20, 9, (q) => q[1]), bell(d, i, 8, 4, (q) => q[2])]); d = even(d, step);
      const N = d.length - 1, turn = d.map((q, i) => { if (!bank || i < 1 || i >= N) return 0; const a = d[i - 1], b = d[i + 1]; let h = atan2(b[0] - q[0], -(b[2] - q[2])) - atan2(q[0] - a[0], -(q[2] - a[2])); while (h > PI) h -= 2 * PI; while (h < -PI) h += 2 * PI; return MC.clamp((h / step) * bank, -0.24, 0.24); }), k = Math.ceil(9 / step);
      let s = 0; return d.map((p, i) => { const T = V.norm(V.sub(d[min(N, i + 1)], d[max(0, i - 1)])), b = bank ? bell(turn, i, k, k / 2, (q) => q) * MC.smooth((min(i, N - i) * step) / 14) : 0, R = V.norm([-T[2], -Math.tan(b) * hypot(T[0], T[2]), T[0]]); if (i) s += V.len(V.sub(p, d[i - 1])); return { p: [p[0], p[1] + Math.sqrt(b * b + 0.0004) * half - 0.02 * half, p[2]], w: 0, T, h: atan2(T[0], -T[2]), R, U: V.norm(V.cross(R, T)), s }; });
    }
    // sweep a cross-section along a path: section = [[d0,y0,d1,y1,nd,ny,color], ...] with d in half widths if rel
    function sweep(fr, section, fin, o = {}) {
      const g = G.empty();
      for (let i = 0; i < fr.length - 1; i++) { const a = fr[i], b = fr[i + 1], P0 = (f, d, y) => [f.p[0] + f.R[0] * d + f.U[0] * y, f.p[1] + f.R[1] * d + f.U[1] * y, f.p[2] + f.R[2] * d + f.U[2] * y], N0 = (f, d, y) => V.norm(V.add(V.mul(f.R, d), V.mul(f.U, y)));
        for (const [d0, y0, d1, y1, nd, ny, col, nd1 = nd, ny1 = ny] of section(a, i, b)) { const c = typeof col === 'function' ? col(i) : col, e = [[a, d0, y0, nd, ny], [a, d1, y1, nd1, ny1], [b, d1, y1, nd1, ny1], [b, d0, y0, nd, ny]]; for (const k of [0, 1, 2, 0, 2, 3]) G.vert(g, P0(...e[k].slice(0, 3)), N0(e[k][0], e[k][3], e[k][4]), c); } }
      add(fin, g, null, o); return fr;
    }
    // toy track: a floor with a raised lip on both sides. o: w, color, line, lip, bank, closed, post (function f => foot height | null)
    function track(pts, o = {}) {
      const { w = 4.2, color = C.orange, line: ln = C.cream, lip = 0.5, bank = 4, closed = false, step = 1.25, post, kind, thick = 0.35, fin = 'gloss', lipColor = darker(color, 0.12) } = o, fr = closed ? path(pts, 2.5, bank, closed) : smoothPath(pts, step, bank, w / 2);
      for (const f of fr) if (f.lift) f.p[1] += f.lift * (w / 2); // banked: lift, so that the inner edge stays put
      sweep(fr, (f, i) => { const h = (f.w || w) / 2, e = 0.35, c = typeof color === 'function' ? color(i) : color; const B = o.band === undefined ? 0.75 : o.band, e2 = o.look === 'scarf' ? c : ln; return [[-h, 0, -h + B, 0, 0, 1, e2], [-h + B, 0, h - B, 0, 0, 1, c], [h - B, 0, h, 0, 0, 1, e2], [-h, 0, -h, lip, 1, 0, lipColor], [h, 0, h, lip, -1, 0, lipColor], [-h, lip, -h - e, lip, 0, 1, lipColor], [h, lip, h + e, lip, 0, 1, lipColor], [-h - e, lip, -h - e, -thick, -1, 0, lipColor], [h + e, lip, h + e, -thick, 1, 0, lipColor], [-h - e, -thick, h + e, -thick, 0, -1, lipColor]]; }, fin, { kind });
      for (const s of [-1, 1]) { const P = fr.map((f) => { const d = s * ((f.w || w) / 2 + 0.175); return [0, 1, 2].map((k) => f.p[k] + f.R[k] * d + f.U[k] * lip); }), n = P.length - 1, r = 0.3, c = lighter(lipColor, 0.1); if (n < 2) continue; add(fin, G.tube(P, r, c, 8), null, { solid: false }); if (!closed) for (const q of [P[0], P[n]]) add(fin, G.sphere(r, c, 8, 6), M.t(...q), { solid: false }); } // the lips are round like piping
      if (o.look === 'ribbon' || o.look === 'scarf') { // a ribbon: picot loops along both edges, a heart sewn on now and then
        const g = G.empty(), R0 = 0.62, at3 = (f, d, y, l = 0) => [0, 1, 2].map((k) => f.p[k] + f.R[k] * d + f.U[k] * y + f.T[k] * l); for (const f of fr) if (f.s > 1 && f.s < fr[fr.length - 1].s - 1) for (const s of [-1, 1]) { const w0 = (f.w || w) / 2 + 0.42, q = []; for (let k = 0; k <= 5; k++) { const a = (k / 5) * PI; q.push(at3(f, s * (w0 + sin(a) * R0), lip - 0.12, cos(a) * R0)); } for (let k = 0; k < 5; k++) for (const u of [1, -1]) { const t = [at3(f, s * w0, lip - 0.12), q[k], q[k + 1]], n = V.mul(f.U, u); for (const p of t) G.vert(g, p, n, C.white); } }
        add('matte', g, null, { solid: false, cast: false, mat: 'FABRIC' });
        if (o.look === 'ribbon') { let next = 5; for (const f of fr) if (f.s > next && f.s < fr[fr.length - 1].s - 4) { next = f.s + 9; const X = f.R, Z = V.mul(f.T, -1), Y = f.U; add('matte', heart(1.5, 0.08, ln), M.mul(new Float32Array([...X, 0, ...Y, 0, ...Z, 0, f.p[0] + Y[0] * 0.12, f.p[1] + Y[1] * 0.12, f.p[2] + Y[2] * 0.12, 1]), M.rx(-PI / 2)), { solid: false, cast: false, mat: 'FABRIC' }); } }
      }
      if (post) { let next = 8; for (const f of fr) if (f.s > next && f.s < fr[fr.length - 1].s - 5) { next = f.s + (o.every || 17); const y0 = post(f); if (y0 === null || f.p[1] - y0 < 1.6) continue; const c = [C.mint, C.rose, C.orchid][Math.round(f.s) % 3], hh = f.p[1] - y0 - thick, m = max(1, Math.round(hh / 5)), q = hh / m; for (let k = 0; k < m; k++) { const b = y0 + k * q; cyl(f.p[0], b, f.p[2], 1.7, 0.5, C.white, { seg: 18, fin: 'gloss' }); cyl(f.p[0], b + 0.5, f.p[2], 1.25, q - 1, c, { seg: 18, mat: 'FABRIC', caps: false }); cyl(f.p[0], b + q - 0.5, f.p[2], 1.7, 0.5, C.white, { seg: 18, fin: 'gloss' }); } /* cotton reels, one on the other */ } }
      if (o.hang) { let next = 6; for (const f of fr) if (f.s > next) { next = f.s + 24; for (const d of [-1, 1]) line([f.p[0] + f.R[0] * d * (w / 2 + 0.2), f.p[1] + 0.3, f.p[2] + f.R[2] * d * (w / 2 + 0.2)], [f.p[0], HI, f.p[2]], 0.07, C.cream, { seg: 3, layer: 'h', cast: false }); } }
      return fr;
    }
    // a fairy light bulb with a halo that twinkles when near
    const OCT = {}; function bulb(p, color, r = 0.35, halo = 1) { const k = color; const g = OCT[k] || (OCT[k] = G.sphere(1, glow(color, 0.85), 6, 4)); add('matte', g, M.mul(M.t(p[0], p[1], p[2]), M.s(r, r * 1.3, r)), { solid: false, cast: false }); if (halo) lamps.push({ x: p[0], y: p[1], z: p[2], r: r * 3.4 * halo, c: MC.col(color), a: 0.5, tw: lamps.length * 1.7 }); }
    function lights(a, b, sag = 4, n = 10, colors = CANDY, wire = '#5b6aa8') { const pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push([MC.lerp(a[0], b[0], t), MC.lerp(a[1], b[1], t) - sag * 4 * t * (1 - t), MC.lerp(a[2], b[2], t)]); } add('matte', G.tube(pts, 0.07, wire, 3), null, { solid: false, cast: false }); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; bulb([MC.lerp(a[0], b[0], t), MC.lerp(a[1], b[1], t) - sag * 4 * t * (1 - t) - 0.45, MC.lerp(a[2], b[2], t)], colors[i % colors.length], 0.36); } }
    const lamp = (x, y, z, r, color = '#ffd873', a = 0.35) => lamps.push({ x, y, z, r, c: MC.pal ? MC.pal(color) : MC.col(color), a, tw: 0, still: 1 });
    function bunting(a, b, sag = 6, n = 14, s = 3.4) { const g = G.empty(), pt = (t) => [MC.lerp(a[0], b[0], t), MC.lerp(a[1], b[1], t) - sag * 4 * t * (1 - t), MC.lerp(a[2], b[2], t)], pts = []; for (let i = 0; i <= 12; i++) pts.push(pt(i / 12)); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, p = pt(t - 0.42 / n), q = pt(t + 0.42 / n), m = pt(t); G.into(g, G.tri(p, [m[0], m[1] - s, m[2]], q, CANDY[(i * 3) % 8])); } add('matte', g, null, { solid: false, cast: false, layer: 'h', mat: 'FABRIC' }); add('matte', G.tube(pts, 0.08, C.white, 3), null, { solid: false, cast: false, layer: 'h' }); }
    // board from a to b (points on its top face): ramps and bridges. colors: one, or two to alternate
    function plank(a, b, w, color, o = {}) {
      const d = V.sub(b, a), L = V.len(d), T = V.norm(d), r = V.norm([-T[2], 0, T[0]]), u = V.norm(V.cross(r, T)), t = o.t ?? 0.3, cs = Array.isArray(color) && typeof color[0] !== 'number' ? color : [color], n = cs.length > 1 ? max(2, Math.round(L / (o.seg || 2.2))) : max(1, Math.ceil(L / 12)), g = G.empty(), p = (l, x, y) => [0, 1, 2].map((k) => a[k] + T[k] * l + r[k] * x + u[k] * y), h = w / 2, side = o.side || darker(cs[0], 0.15);
      for (let i = 0; i < n; i++) Q(g, p((L * i) / n, -h, 0), p((L * i) / n, h, 0), p((L * (i + 1)) / n, h, 0), p((L * (i + 1)) / n, -h, 0), cs[i % cs.length], u);
      Q(g, p(0, -h, 0), p(L, -h, 0), p(L, -h, -t), p(0, -h, -t), side, V.mul(r, -1)); Q(g, p(0, h, 0), p(L, h, 0), p(L, h, -t), p(0, h, -t), side, r); Q(g, p(0, -h, 0), p(0, h, 0), p(0, h, -t), p(0, -h, -t), side, V.mul(T, -1)); Q(g, p(L, -h, 0), p(L, h, 0), p(L, h, -t), p(L, -h, -t), side, T); Q(g, p(0, -h, -t), p(0, h, -t), p(L, h, -t), p(L, -h, -t), side, V.mul(u, -1));
      add(o.fin || 'matte', g, null, o);
      if (w > 3 && o.trim !== false) { const e = G.empty(), k = min(0.32, t * 0.9), c = o.trimColor || lighter(side, 0.12); for (const s of [-1, 1]) G.into(e, G.capsuleLine(p(0, s * h, -t * 0.4), p(L, s * h, -t * 0.4), k, c)); add('gloss', e, null, { ...o, solid: false, mat: 0 }); }
    }
    // a cloth laid over a slope: borders along both sides, hearts sewn on, a fringe at the foot
    function cloth(a, b, w, base, band, { hearts = 6, fringe = true, t = 0.5, mat = 'QUILT' } = {}) {
      plank(a, b, w, base, { t, mat, trimColor: band }); const d = V.sub(b, a), L = V.len(d), T = V.norm(d), r = V.norm([-T[2], 0, T[0]]), u = V.norm(V.cross(r, T)), p = (l, x, y) => [0, 1, 2].map((k) => a[k] + T[k] * l + r[k] * x + u[k] * y), g = G.empty(), h = w / 2;
      for (const s of [-1, 1]) { Q(g, p(0, s * (h - 1.5), 0.05), p(0, s * (h - 0.55), 0.05), p(L, s * (h - 0.55), 0.05), p(L, s * (h - 1.5), 0.05), band, u); }
      if (fringe) for (let x = -h + 0.3; x < h - 0.2; x += 0.62) G.into(g, G.capsuleLine(p(0.1, x, 0.02), [p(-1.5, x + 0.12 * sin(x * 9), 0)[0], a[1] + 0.14, p(-1.5, x + 0.12 * sin(x * 9), 0)[2]], 0.16, band)); add('matte', g, null, { solid: false, cast: false, mat: 'FABRIC' });
      const Z = V.mul(T, -1); for (let k = 0; k < hearts; k++) { const q = p((L * (k + 0.7)) / hearts, (k % 2 ? 1 : -1) * w * 0.17, 0.13); add('matte', heart(w * 0.17, 0.1, k % 2 ? C.white : band), M.mul(new Float32Array([...r, 0, ...u, 0, ...Z, 0, ...q, 1]), M.rx(-PI / 2)), { solid: false, cast: false, mat: 'FELT' }); }
    }
    // solid wedge: low end towards +Z before turning
    function wedge(x, y, z, ry, w, l, h, color, o = {}) { const g = G.empty(), a = w / 2, b = l / 2, s = o.side || darker(MC.col(Array.isArray(color) && typeof color[0] !== 'number' ? color[0] : color), 0.12), cs = Array.isArray(color) && typeof color[0] !== 'number' ? color : [color], n = cs.length > 1 ? 6 : 1; for (let i = 0; i < n; i++) { const p = (t) => [b - l * t, h * t], [z0, y0] = p(i / n), [z1, y1] = p((i + 1) / n); Q(g, [-a, y0, z0], [a, y0, z0], [a, y1, z1], [-a, y1, z1], cs[i % cs.length], [0, 1, 0]); } Q(g, [-a, 0, -b], [a, 0, -b], [a, h, -b], [-a, h, -b], s, [0, 0, -1]); for (const k of [-1, 1]) G.into(g, k > 0 ? G.tri([a, 0, b], [a, 0, -b], [a, h, -b], s) : G.tri([-a, 0, -b], [-a, 0, b], [-a, h, -b], s)); add(o.fin || 'matte', g, at(x, y, z, ry), o);
      if (o.trim !== false) { const e = G.empty(), k = min(0.42, h * 0.12), c = o.trimColor || lighter(s, 0.15); for (const q of [-1, 1]) { G.into(e, G.capsuleLine([q * a, k * 0.4, b - k], [q * a, h - k * 0.45, -b + k * 0.5], k, c)); G.into(e, G.capsuleLine([q * a, h - k * 0.45, -b + k * 0.5], [q * a, k * 0.5, -b + k * 0.5], k, c)); } G.into(e, G.capsuleLine([-a, h - k, -b + k * 0.4], [a, h - k, -b + k * 0.4], k, c)); add('gloss', e, at(x, y, z, ry), { ...o, solid: false, mat: 0 }); } } // fat round piping along every edge
    function hill(x0, z0, x1, z1, nx, nz, h, color, o = {}) {
      if (o.fine) { const k = o.fine, q = { ...o, fine: 0 }; hill(x0, z0, x1, z1, nx * k, nz * k, h, color, { ...q, solid: false }); const c = G.grid(nx, nz, (u, v) => { const x = MC.lerp(x0, x1, u), z = MC.lerp(z0, z1, v); return [[x, h(x, z), z], [0, 1, 0]]; }, '#ffffff'); collider.add(c, null, o.kind); return c; }
      const X = (u) => MC.lerp(x0, x1, u), Z = (v) => MC.lerp(z0, z1, v), e = 0.05, g = G.grid(nx, nz, (u, v) => { const x = X(u), z = Z(v), y = h(x, z), a = h(x + e, z) - h(x - e, z), b = h(x, z + e) - h(x, z - e); return [[x, y, z], V.norm([-a, 2 * e, -b])]; }, typeof color === 'function' ? '#ffffff' : color);
      if (o.soft) { for (let i = 0; i < g.p.length; i += 3) { const c = MC.col(color(g.p[i], g.p[i + 2], g.p[i + 1])), j = (i / 3) * 4; g.c[j] = c[0]; g.c[j + 1] = c[1]; g.c[j + 2] = c[2]; } } else if (typeof color === 'function') { g.c.length = 0; for (let i = 0; i < g.p.length; i += 18) { let x = 0, y = 0, z = 0; for (let k = 0; k < 18; k += 3) { x += g.p[i + k] / 6; y += g.p[i + k + 1] / 6; z += g.p[i + k + 2] / 6; } const c = MC.col(color(x, z, y)); for (let k = 0; k < 6; k++) g.c.push(c[0], c[1], c[2], c[3] || 0); } }
      add(o.fin || 'matte', g, null, { mat: 'FABRIC', ...o }); return g;
    }
    // soft contact shadow under something big
    const DARK = [0.24, 0.1, 0.3, 1];
    function shadowBox(x0, z0, x1, z1, y = 0.035, k = 1) { for (let i = 0; i < 4; i++) { const e = (i - 1) * 0.9 * k; if (x1 - x0 - 2 * e < 0.4 || z1 - z0 - 2 * e < 0.4) break; around(x0 + e, z0 + e, x1 - e, z1 - e, y, (p, q, u, v) => shade.add(Q(G.empty(), [p, y, v], [u, y, v], [u, y, q], [p, y, q], DARK, [0, 1, 0]), null)); } }
    function shadowDisc(x, z, r, y = 0.035) { for (let i = 0; i < 4; i++) { const q = r + 1 - i * 0.8; if (q > 0.3) shade.add(G.disc(q, DARK, 16), M.t(x, y, z)); } }
    // crumb: found by dropping from `top` onto the ground at x, z
    const K = (area, x, z, top = 3, up = 1.6) => crumbWish.push([area, x, z, top, up]);

    const quads = (y, x0, z0, x1, z1, c, face = [0, 1, 0]) => Q(G.empty(), [x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], c, face);

    // what moves or answers him, shared by the building part and by tick()
    const KEY = { x: 23, z: 27, a: 0, play: 0, next: 0, n: 0 }, STAR = { x: 110, z: 80, on: 0, near: false }, PIA = { x: 50, z: 14, n: 8, at: -1, hit: new Float32Array(8) }, CUP = { r: 4, h: 4.6 }, spinner = { box: { type: 'spin', x: 0, z: 10, w: 0.4, r: 15, a: 0 }, sau: [[-48, 78, 0.9], [-68, 80, -1.1], [-88, 68, 1.3]].map(([x, z, w]) => ({ type: 'spin', x, z, w, r: 8.2, a: 0 })) };
    // a low white fence with round tops: only so that nobody falls off by accident
    function picket(a, b, y, h) { const L = hypot(b[0] - a[0], b[1] - a[1]), n = max(1, Math.round(L / 1.8)), g = G.empty(), q = L / n, ry = -atan2(b[1] - a[1], b[0] - a[0]); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, m = M.mul(M.t(MC.lerp(a[0], b[0], t), y, MC.lerp(a[1], b[1], t)), M.ry(ry)); G.into(g, G.xf(G.capsuleLine([0, 0.2, 0], [0, h - 0.5, 0], 0.42, C.white, 8), m)); for (const k of [0.22, 0.72]) G.into(g, G.xf(G.box(q + 0.02, 0.4, 0.4, C.white), M.mul(m, M.t(0, h * k, 0)))); collider.add(G.xf(G.box(q + 0.04, h, 0.6, '#ffffff'), M.t(0, h / 2, 0)), m); } add('gloss', g, null, { solid: false, mat: 'PAINT' }); }
    const PLAIN = { pal: false }, inv = (g, m, k) => collider.add(g, m || null, k), heart = (r, d, c) => G.heart(r, d, c);
    const cylX = (x, y, z, r, h, c, o = {}) => cyl(x, y, z, r, h, c, { fin: 'gloss', seg: 32, ...o });

    // ================= THE ROOM =================
    layer = 'sh';
    yield* (function* shell() {
      panel([-RX, -0.42, -RZ], [1, 0, 0], [0, 0, 1], 240, 190, [0, 1, 0], '#d9a894', { step: 240, solid: false, pal: false }); yield;
      const cs = ['#fff1e2', '#fdebd9', '#fff5e9', '#fbe6d2', '#ffefdf']; // wide painted boards, running from wall to wall
      for (let i = 0; i < 24; i++) { const z0 = -RZ + i * (190 / 24), w = 190 / 24, cut = [-RX, RX]; for (let x = -RX - 30 + ((i * 29) % 52); x < RX; x += 52) if (x > -RX) cut.push(x); cut.sort((a, b) => a - b); const g = G.empty();
        for (let k = 0; k < cut.length - 1; k++) { const a = cut[k] + 0.02, b = cut[k + 1] - 0.02, Z0 = z0 + 0.02, Z1 = z0 + w - 0.02, e = 0.34, y0 = -0.34, c = cs[(i * 7 + k * 3) % 5], c2 = MC.mix(c, '#d99c8a', 0.5), up = [0, 1, 0]; if (b - a < 1) continue; G.into(g, quads(0, a + e, Z0 + e, b - e, Z1 - e, c));
          for (const [p, q, r, s, n] of [[[a + e, 0, Z0 + e], [a + e, 0, Z1 - e], [a, y0, Z1], [a, y0, Z0], [-1, 0, 0]], [[b - e, 0, Z1 - e], [b - e, 0, Z0 + e], [b, y0, Z0], [b, y0, Z1], [1, 0, 0]], [[b - e, 0, Z0 + e], [a + e, 0, Z0 + e], [a, y0, Z0], [b, y0, Z0], [0, 0, -1]], [[a + e, 0, Z1 - e], [b - e, 0, Z1 - e], [b, y0, Z1], [a, y0, Z1], [0, 0, 1]]]) for (const j of [0, 1, 2, 0, 2, 3]) G.vert(g, [p, q, r, s][j], j < 2 ? up : n, j < 2 ? c : c2); }
        add('gloss', g, null, { solid: false, mat: 'PAINT', pal: false });  yield; } yield;
      const col = G.empty(); for (let i = 0; i < 20; i++) { for (let j = 0; j < 16; j++) G.into(col, quads(0, -RX + i * 12, -RZ + j * 11.875, -RX + (i + 1) * 12, -RZ + (j + 1) * 11.875, C.white)); yield; } collider.add(col); yield;
      const low = () => '#ffeaea', up = (a, b) => MC.mix(floor(a / 10) % 2 ? '#ffcfdf' : '#ffbfd4', '#ffafcb', min(0.7, b / 100)), hole = [[], [[117, 30, 167, 80]], [], []];
      for (const [w, [o, u, L, face]] of [[[-RX, 0, -RZ], [1, 0, 0], 240, [0, 0, 1]], [[RX, 0, -RZ], [0, 0, 1], 190, [-1, 0, 0]], [[-RX, 0, -RZ], [0, 0, 1], 190, [1, 0, 0]], [[-RX, 0, RZ], [1, 0, 0], 240, [0, 0, -1]]].entries()) {
        const hs = hole[w], X = abs(u[0]) > 0; panel(o, u, [0, 1, 0], L, 24, face, low, { mat: 'PAINTV', step: 10, stepV: 12 }); panel([o[0], 24, o[2]], u, [0, 1, 0], L, HI - 24, face, up, { pal: false, step: 10, stepV: 12, holes: hs.map((h) => [h[0], h[1] - 24, h[2], h[3] - 24]) }); yield;
        const bar = (y0, y1, d, c, r = 0.25) => add('gloss', bev(X ? L : d, y1 - y0, X ? d : L, r, c), M.t(X ? 0 : o[0] + (face[0] * d) / 2, (y0 + y1) / 2, X ? o[2] + (face[2] * d) / 2 : 0), { solid: false, cast: false, mat: 'PAINT' }); yield;
        bar(0, 4.4, 0.8, C.white); bar(23.4, 25.2, 0.35, C.rose, 0.12); bar(91, 96, 1.5, C.white); const n = floor(L / 10); yield;
        for (let i = 0; i < n; i++) { const s = (i + 0.5) * (L / n), px = X ? o[0] + s : o[0] + face[0] * 0.12, pz = X ? o[2] + face[2] * 0.12 : o[2] + s; add('gloss', G.box(X ? L / n - 1.4 : 0.7, 15, X ? 0.7 : L / n - 1.4, i % 2 ? '#fff3f2' : '#ffdde6', 0.3), M.t(px, 13.4, pz), { solid: false, cast: false, mat: 'PAINT' }); } // panels below
        for (let i = 0; i < n * 1; i++) { const s = (i + 0.5) * (L / n), px = X ? o[0] + s : o[0] + face[0] * 0.5, pz = X ? o[2] + face[2] * 0.5 : o[2] + s; add('gloss', G.sphere(1, C.white, 16, 8), M.mul(M.t(px, 91, pz), M.s(X ? L / n / 2 : 0.5, 4, X ? 0.5 : L / n / 2)), { solid: false, cast: false, mat: 'PAINT' }); } // icing along the ceiling
        for (let i = 0; i < floor(L / 34); i++) { const s = 17 + i * 34 + ((i * 11) % 7), y = 40 + ((i * 23) % 40); if (hs.some((h) => s > h[0] - 9 && s < h[2] + 9)) continue; const m = M.mul(M.t(X ? o[0] + s : o[0] + face[0] * 0.2, y, X ? o[2] + face[2] * 0.2 : o[2] + s), X ? M.ry(face[2] > 0 ? PI : 0) : M.ry(face[0] > 0 ? -PI / 2 : PI / 2), M.rz(0.25 * sin(i * 3))), g = G.empty(); for (let k = 0; k < 6; k++) { const a = (k / 6) * 2 * PI; G.into(g, G.xf(G.sphere(1, C.white, 14, 8), M.mul(M.t(cos(a) * 1.7, sin(a) * 1.7, 0), M.rz(a), M.s(1.25, 0.85, 0.35)))); } G.into(g, G.xf(G.sphere(0.9, i % 2 ? C.mint : C.rose, 14, 8), M.s(1, 1, 0.55))); add('matte', g, m, { solid: false, cast: false, mat: 'FELT' }); } // big felt daisies
        yield; }
      panel([-RX, HI, -RZ], [1, 0, 0], [0, 0, 1], 240, 190, [0, -1, 0], '#fff2ee', { step: 40, pal: false }); yield;
      // the window: a wide frame with the late sun behind it, and curtains
      for (const [z0, z1, y0, y1] of [[19.5, 22.5, 27, 83], [71.5, 74.5, 27, 83], [19.5, 74.5, 79.5, 83], [45.8, 48.2, 29, 81], [22, 72, 54, 55.8]]) { box(118.6, y0, z0, 121.6, y1, z1, C.white, { fin: 'gloss', solid: false }); yield; } yield;
      box(117, 27, 18.5, 121, 30, 75.5, C.white, { fin: 'gloss' }); inv(Q(G.empty(), [120.3, 28, 18], [120.3, 28, 76], [120.3, 84, 76], [120.3, 84, 18], C.white)); yield;
      const lit = (c) => glow(c, 0.55); add('matte', G.sphere(1, lit('#a9d98a'), 18, 8), M.mul(M.t(262, -66, 20), M.s(70, 86, 120)), { solid: false, ...PLAIN }); add('matte', G.sphere(1, lit('#8ecb84'), 18, 8), M.mul(M.t(300, -52, 110), M.s(80, 88, 90)), { solid: false, ...PLAIN }); yield;
      for (const [y, z, k] of [[70, 74, 9], [88, 20, 8], [60, 46, 6], [102, 100, 10]]) for (const [a, b, r] of [[-1.1, 0, 0.8], [0, 0.3, 1.15], [1.15, -0.05, 0.75]]) add('matte', G.sphere(1, [1, 0.95, 0.96, 0.6], 12, 8), M.mul(M.t(250, y + b * k, z + a * k), M.s(k * r, k * r * 0.8, k * r)), { solid: false, ...PLAIN }); yield;
      for (const [z, s] of [[15.5, 1], [78.5, -1]]) { add('matte', G.grid(26, 12, (u, v) => { const q = (u - 0.5) * 10, w = 1 - 0.42 * sin(min(1, v * 1.5) * PI) * (v < 0.67 ? 1 : 1), y = 88 - v * 64; return [[117.6 - 0.9 - 0.9 * sin(u * 26), y, z + q * w + s * 1.5 * v], [-1, 0, 0.5 * cos(u * 26)]]; }, (x, y) => (y > 84 ? C.rose : C.blush)), null, { solid: false, mat: 'FABRIC' }); add('gloss', G.torus(3.1, 0.6, C.rasp, 26, 8), M.mul(M.t(116.6, 57, z + s * 0.8), M.s(0.5, 1, 1)), { solid: false }); } yield;
      add('gloss', G.capsuleLine([117, 88.4, 7], [117, 88.4, 87], 0.7, C.white, 10), null, { solid: false }); for (const z of [6, 88]) ball(117, 88.4, z, 1.5, C.rasp, { solid: false }); yield;
      for (const z of [34, 60]) for (const y of [42, 68]) glassy.add(Q(G.empty(), [120.2, y - 11, z - 11.5], [120.2, y - 11, z + 11.5], [120.2, y + 10.5, z + 11.5], [120.2, y + 10.5, z - 11.5], '#ffffff')); yield;
      // the door, shut, with a felt star on it
      prop('door', { color: C.blush, frame: C.white, knob: C.mintD }, at(-24, 0, 94.6, PI), { solid: false }); yield; add('matte', heart(5, 0.8, C.rose), at(-24, 58, 92.6, PI), { solid: false, mat: 'FELT' });
    })(); yield;

    // ================= THE MUSIC BOX in the middle =================
    layer = 'm'; const MB = { x: 0, z: 10, y: 2.4, r: 14.6 };
    yield* (function* musicBox() {
      add('matte', G.xf(G.cyl(31, 31, 0.3, C.blush, 64), M.t(0, 0.15, 0)), M.t(MB.x, 0, MB.z), { mat: 'CARPET', cast: false }); for (const [a, b, c, y] of [[29.6, 26.5, C.white, 0.33], [24, 22.4, C.rose, 0.33]]) add('matte', G.lathe([[b, 0], [a, 0]].reverse(), c, 72), M.t(MB.x, y, MB.z), { solid: false, cast: false, mat: 'CARPET' }); yield;
      for (let i = 0; i < 40; i++) { const a = (i / 40) * 2 * PI; add('matte', G.sphere(0.85, C.white, 8, 6), M.t(MB.x + cos(a) * 31.4, 0.2, MB.z + sin(a) * 31.4), { solid: false, cast: false, mat: 'FELT' });  yield; } yield;
      const S = [[15.2, 2.4], [15.5, 2.38], [20.6, 0.42], [21, 0.3]]; add('gloss', G.lathe(S, (x, y) => (y > 2.3 ? C.white : C.pink), 64), M.t(MB.x, 0, MB.z), {}); for (let i = 0; i < 18; i++) { const a = (i / 18) * 2 * PI; add('gloss', heart(0.85, 0.1, C.white), M.mul(M.t(MB.x + cos(a) * 18.1, 1.42, MB.z + sin(a) * 18.1), M.ry(-a - PI / 2), M.rx(-PI / 2 + 0.365)), { solid: false, cast: false });  yield; } yield;
      inv(G.xf(G.cyl(MB.r + 0.7, MB.r + 0.7, 0.2, C.white, 40), M.t(MB.x, MB.y - 0.1, MB.z)), null, spinner.box); inv(G.xf(G.cyl(2.1, 2.6, 3, C.white, 16), M.t(MB.x, MB.y + 1.5, MB.z))); inv(G.xf(G.cyl(0.8, 0.8, 8, C.white, 10), M.t(MB.x, MB.y + 7, MB.z))); yield;
      // the wind-up key at its side: touch it
      cylX(KEY.x, 0, KEY.z, 2.4, 1, C.mint, { top: 2 }); inv(G.xf(G.cyl(0.7, 0.7, 7, C.white, 8), M.t(KEY.x, 3.5, KEY.z)));
    })(); yield;

    // ================= THE DOLLHOUSE =================
    const DH = { x0: -27, x1: 27, z0: -80, z1: -50, f: [0.34, 18, 35, 52], lx0: 13.2, lx1: 25.2, lz0: -74, lz1: -62 };
    yield* (function* dollhouse() {
      const { x0, x1, z0, z1, f, lx0, lx1, lz0, lz1 } = DH, w = C.white; shadowBox(x0, z0, x1, z1); yield;
      box(x0 - 1, 0, z0 - 1, x1 + 1, f[0], z1 + 1, C.mint, { fin: 'gloss', r: 0.08 }); yield;
      const paper = [['#ffd6e4', '#ffe9f0'], ['#d6f3ea', '#ecfaf5'], ['#ffc7da', '#ffe0ea']];
      for (let i = 0; i < 3; i++) { // back and side walls of each floor, with their own wallpaper inside
        const y0 = f[i], y1 = f[i + 1] - 0.9; panel([x0 + 0.02, y0, z0 + 1.2], [1, 0, 0], [0, 1, 0], x1 - x0 - 0.04, y1 - y0, [0, 0, 1], (a, b, k) => paper[i][k % 2], { step: 3, stepV: 20, solid: false }); panel([x0 + 1.2, y0, z0 + 1.2], [0, 0, 1], [0, 1, 0], z1 - z0 - 1.2, y1 - y0, [1, 0, 0], (a, b, k) => paper[i][k % 2], { step: 3, stepV: 20, solid: false }); panel([x1 - 1.2, y0, z0 + 1.2], [0, 0, 1], [0, 1, 0], z1 - z0 - 1.2, y1 - y0, [-1, 0, 0], (a, b, k) => paper[i][k % 2], { step: 3, stepV: 20, solid: false });
        for (const y of [y0]) box(x0 + 1.2, y, z0 + 1.2, x1 - 1.2, y + 1.3, z0 + 1.6, w, { r: 0.08, solid: false });
      } yield;
      box(x0, 0.3, z0, x1, 51.7, z0 + 1.1, C.pink, { r: 0.2 }); box(x0, 0.3, z0, x0 + 1.1, 51.8, z1, C.pink, { r: 0.2 }); box(x1 - 1.1, 0.3, z0, x1, 51.8, z1, C.pink, { r: 0.2 }); yield;
      for (const x of [x0 - 0.6, x1 + 0.6]) box(x - 0.9, 0.3, z1 - 1.4, x + 0.9, 52, z1 + 0.7, w, { fin: 'gloss', r: 0.35 }); yield; // plump corner posts
      for (let i = 1; i < 4; i++) { // floors with a hole for the lift
        const y = f[i], P4 = [[x0 + 0.6, z0 + 0.6, lx0, z1], [lx1, z0 + 0.6, x1 - 0.6, z1], [lx0, z0 + 0.6, lx1, lz0], [lx0, lz1, lx1, z1]]; P4.forEach(([a, b, c, d]) => box(a, y - 0.9, b, c, y, d, i === 2 ? C.blush : C.cream, { r: 0, mat: 'PAINT', fin: 'gloss' }));
        box(x0 - 0.4, y - 1.2, z1 - 0.1, x1 + 0.4, y + 0.02, z1 + 0.9, w, { fin: 'gloss', r: 0.3 });
        for (let k = 0; k < 13; k++) add('gloss', G.sphere(1, w, 12, 6), M.mul(M.t(x0 + 2.1 + k * 4.15, y - 1.2, z1 + 0.45), M.s(2, 1.5, 0.42)), { solid: false, cast: false }); // scalloped edge
      } yield;
      // the wall of the lift room, with windows; its door on the ground floor is the green gate
      for (let i = 0; i < 3; i++) { const y0 = f[i], y1 = f[i + 1] - 0.9; if (i) { box(8, y0, z0 + 1, 8.8, y1, -70, paper[i][0], { r: 0 }); box(8, y0 + 10, -70, 8.8, y1, -58, paper[i][0], { r: 0 }); } else { box(8, y0, z0 + 1, 8.8, y1, -70.7, paper[0][0], { r: 0 }); box(8, y0, -61.3, 8.8, y1, z1 - 0.2, paper[0][0], { r: 0 }); box(8, y0 + 9.4, -71.4, 8.8, y1, -60.6, paper[0][0], { r: 0 });
          // front of the lift room: solid, with a round window
          box(8.85, y0 + 0.05, z1 - 1, x1 - 0.8, y1, z1 - 0.1, C.pink, { r: 0 }); add('gloss', G.torus(3.6, 0.5, w, 30, 8), M.mul(M.t(17.5, y0 + 9, z1 + 0.05), M.rx(PI / 2)), { solid: false }); add('gloss', G.disc(3.5, glow('#ffe6b8', 0.7), 30), M.mul(M.t(17.5, y0 + 9, z1 + 0.06), M.rx(PI / 2)), { solid: false, pal: false }); lamp(17.5, y0 + 9, z1 + 1.5, 6, '#ffd9a0', 0.2); } } yield;
      // lift rails
      for (const [x, z] of [[lx0 - 0.4, lz0 - 0.4], [lx1 + 0.4, lz0 - 0.4]]) { add('gloss', G.capsuleLine([x, 0.4, z], [x, 66, z], 0.35, C.mintD, 10), null, { solid: false }); yield; } yield;
      // roof: open at the front like the whole house, slates behind, a flat top to stand on, a chimney
      const slate = (za, ya, zb, yb, xa, xb, face) => { const n = 7, g = G.empty(); for (let i = 0; i < n; i++) { const p = i / n, q = (i + 1) / n, m = floor((xb - xa) / 3.9); for (let k = 0; k < m; k++) { const ww = (xb - xa) / m, x = xa + (k + 0.5) * ww + (i % 2 ? ww * 0.25 : -ww * 0.25), y = MC.lerp(ya, yb, (p + q) / 2), z = MC.lerp(za, zb, (p + q) / 2); G.into(g, G.xf(G.box(ww * 0.96, hypot(yb - ya, zb - za) / n + 0.8, 0.8, [C.rose, '#ee79a6', '#f590b6'][(i + k * 2) % 3], 0.3), M.mul(M.t(x, y, z), M.rx(atan2(zb - za, yb - ya)), M.t(0, 0, ((i * 2 + k) % 4) * 0.07 * (zb > za ? -1 : 1))))); } } add('gloss', g, null, { solid: false }); const c = G.empty(); Q(c, [xa - 1, ya, za], [xb + 1, ya, za], [xb + 1, yb, zb], [xa - 1, yb, zb], w, face); inv(c); }; yield;
      slate(z0 - 2, 50.5, -71, 68, x0, x1, [0, 1, -1]); slate(z1 + 2, 50.5, -61, 68, x0, -14, [0, 1, 1]); slate(z1 + 2, 50.5, -61, 68, 14, x1, [0, 1, 1]); yield;
      box(x0 - 1.4, 67, -72.5, x1 + 1.4, 68.6, -59.5, w, { fin: 'gloss', r: 0.4 }); for (const s of [x0 - 0.5, x1 - 0.5]) { const g = G.empty(); for (const k of [0, 1]) { const q = s + k * 1, f3 = [[q, 52, z0 - 0.5], [q, 52, z1 + 0.5], [q, 67.2, -60], [q, 67.2, -72]]; Q(g, ...f3, C.pink, [k ? 1 : -1, 0, 0]); } const west = s < 0; if (west) { const g2 = G.empty(); for (const k of [0, 1]) { const q = s + k; for (const [a, b, c, d] of [[[z0 - 0.5, 52], [-70.4, 52], [-70.4, 67.2], [-72, 67.2]], [[-59.6, 52], [z1 + 0.5, 52], [-60, 67.2], [-60.2, 67.2]], [[-70.4, 62], [-59.6, 62], [-60, 67.2], [-70.4, 67.2]]]) Q(g2, [q, a[1], a[0]], [q, b[1], b[0]], [q, c[1], c[0]], [q, d[1], d[0]], C.pink, [k ? 1 : -1, 0, 0]); } add('matte', g2, null, { mat: 'PAINT' }); } else add('matte', g, null, { mat: 'PAINT' });  yield; } yield;
      box(18, 66, -70, 24, 78, -64, C.blush, { r: 0.4 }); box(17.2, 77, -70.8, 24.8, 79, -63.2, w, { r: 0.4, fin: 'gloss' }); add('gloss', heart(4.6, 1, C.rasp), at(0, 73.5, -71.5, 0), { solid: false }); yield;
      for (const y of [f[1], f[2], f[3]]) { picket([9.2, z1 + 0.2], [x1 - 0.8, z1 + 0.2], y, 4.4); yield; } yield; // the lift room has a balcony rail on every floor
      // little railings on the roof so that nobody falls off by accident
      for (const [a, b] of [[[x0 - 0.6, -60.2], [x1 + 0.6, -60.2]], [[x0 - 0.6, -72], [x1 + 0.6, -72]], [[x1 + 0.6, -72], [x1 + 0.6, -60.2]], [[x0 - 0.6, -72], [x0 - 0.6, -70.6]]]) { picket(a, b, 68.6, 5); yield; } yield;
      // ground floor: a kitchen for dolls
      cbox(-20, f[0], -75, 9, 6, 4.4, C.white, { fin: 'gloss', r: 0.4 }); cbox(-20, f[0] + 6, -75, 9.4, 0.5, 4.8, C.mintD, { fin: 'gloss' }); for (const x of [-22, -18]) add('gloss', G.torus(1, 0.22, C.rasp, 20, 6), M.t(x, f[0] + 6.6, -75), { solid: false }); cbox(-9.5, f[0], -75.4, 5, 10, 4, C.pink, { fin: 'gloss', r: 0.6 }); add('metal', G.capsuleLine([-7.6, 5, -73.2], [-7.6, 8.4, -73.2], 0.22, C.white, 8), null, { solid: false }); yield;
      cylX(-14, f[0], -61, 0.9, 4, C.white, { solid: false }); cylX(-14, f[0] + 4, -61, 4.6, 0.6, C.blush); prop('teapot', { s: 0.28 }, at(-14, f[0] + 4.6, -61, 0.8), { solid: false }); yield; for (const [x, z] of [[-20.6, -61], [-7.4, -61]]) cylX(x, f[0], z, 1.7, 2.4, C.mint, { top: 1.8 }); yield;
      lamp(-10, 14.5, -64, 8, '#ffdcae', 0.25); yield;
      // first floor: a bedroom; second floor: a ballroom with a mirror; attic: boxes of memories
      cbox(-16, 18, -73, 10, 2.8, 11, C.cream, { r: 0.4, fin: 'gloss' }); box(-20.6, 20.7, -76.8, -11.4, 22.2, -67.8, C.rose, { r: 0.6, mat: 'FABRIC' }); cbox(-16, 18, -78.2, 10.6, 8, 1, C.white, { fin: 'gloss' }); add('matte', G.rbox(6, 1.3, 2.8, 0.6, C.white, 4), M.t(-16, 22.8, -76.2), { solid: false }); prop('plush', { s: 0.32, kind: 'cat', color: C.orchid }, at(-3, 18, -76, PI), {}); yield; add('matte', G.cyl(6, 6, 0.16, C.mint, 32), M.t(-8, 18.1, -58), { solid: false, mat: 'CARPET', cast: false }); lamp(-12, 32, -64, 8, '#ffdcae', 0.25); yield;
      { const g = G.empty(); for (let i = 0; i < 8; i++) for (let j = 0; j < 7; j++) if ((i + j) % 2) G.into(g, quads(35.05, x0 + 1.4 + i * 4.1, z0 + 1.8 + j * 4, x0 + 1.4 + (i + 1) * 4.1, z0 + 1.8 + (j + 1) * 4, C.white)); add('gloss', g, null, { solid: false, cast: false, mat: 'CHINA' }); } box(-22, 38, z0 + 1.6, -4, 49, z0 + 2.2, C.white, { fin: 'gloss', solid: false }); add('gloss', G.box(16.6, 9.6, 0.2, glow('#dff5f0', 0.35)), M.t(-13, 43.5, z0 + 2.32), { solid: false, pal: false, mat: 'CHINA' }); add('gloss', G.torus(2.2, 0.3, C.mintD, 24, 8), M.t(-12, 46.5, -64), { solid: false }); for (let i = 0; i < 6; i++) ball(-12 + cos(i * 1.047) * 2.2, 47, -64 + sin(i * 1.047) * 2.2, 0.42, glow('#ffe3b0', 0.9), { solid: false, pal: false }); line([-12, 51, -64], [-12, 46.6, -64], 0.12, C.mintD); lamp(-12, 46, -64, 9, '#ffdcae', 0.3); yield;
      prop('hatBox', { r: 3.2, h: 3.4 }, at(-20, 52, -72)); yield; prop('hatBox', { r: 2.4, h: 2.6, color: C.mint, bow: C.rose }, at(-20, 55.4, -72)); yield; prop('plush', { s: 0.4, kind: 'bear', color: '#e6b48c', bow: C.mint }, at(-12, 52, -74.5, PI), { pal: false }); yield; cbox(0, 52, -74, 7, 4, 4, C.orchid, { r: 0.5 }); lamp(-4, 62, -66, 9, '#ffdcae', 0.25);
    })(); yield;

    // ================= THE BED WITH THE CANOPY =================
    const BD = { x0: 74, x1: 118, z0: -93, z1: -13, y: 24, top: 72 };
    yield* (function* bed() {
      const { x0, x1, z0, z1, y, top } = BD, w = C.white; shadowBox(x0, z0, x1, z1); box(x0 + 0.5, 11.4, z0, x1 - 0.5, 16, z1 - 0.5, w, { fin: 'gloss', r: 0.5 }); box(x0 + 0.8, 16, z0 + 2, x1 - 0.8, y, z1 - 0.8, C.white, { r: 1.6, mat: 'FABRIC' }); yield;
      // the cover: quilted, hanging a little over the edge
      box(x0 - 0.3, 17.4, -66, x1 - 0.3, y + 0.32, z1 + 0.3, C.pink, { r: 1.5, mat: 'QUILT' }); box(x0 - 0.5, 18.4, -69, x1 - 0.2, y + 0.62, -61, C.white, { r: 1.2, mat: 'QUILT' }); yield;
      for (const x of [x0, x1 - 1.4]) for (const z of [z0 + 1, z1 - 1]) { cylX(x + 0.7, 0, z, 1.5, 72, w, { seg: 18 }); ball(x + 0.7, 76, z, 2.3, C.rose, { seg: 18 }); for (const q of [8, 27, 50]) add('gloss', G.torus(1.6, 0.42, C.mint, 20, 8), M.t(x + 0.7, q, z), { solid: false }); } yield;
      // a heart for a headboard
      add('gloss', G.heart(17, 3, C.rose, C.rasp), at(96, 40, z0 + 1.6), { solid: false }); add('gloss', G.heart(13, 3.4, C.pink), at(96, 40.4, z0 + 1.6), { solid: false }); inv(G.xf(G.box(42, 30, 3, w), M.t(96, 38, z0 + 1.6))); yield;
      // the canopy: a stretched cloth, a trampoline; frills along its edge, and thin curtains tied to the posts
      for (const [a, b] of [[[x0, z0 + 1], [x1, z0 + 1]], [[x0, z1 - 1], [x1, z1 - 1]]]) add('gloss', G.capsuleLine([a[0], top - 1.1, a[1]], [b[0], top - 1.1, b[1]], 1.15, w, 12)); for (const x of [x0 + 0.7, x1 - 0.7]) add('gloss', G.capsuleLine([x, top - 1.1, z0], [x, top - 1.1, z1], 1.15, w, 12)); yield;
      hill(x0 + 1, z0 + 1.5, x1 - 1, z1 - 1.5, 14, 24, (x, z) => top - 0.4 - 1.5 * sin(((x - x0) / 44) * PI) * sin(((z - z0) / 80) * PI), (x, z) => (floor((x - x0) / 6.3) % 2 ? '#ffc3d9' : C.white), { kind: 'bounce', soft: false }); yield; add('matte', G.grid(6, 8, (u, v) => [[x1 - 1.4 - u * 41, top - 0.75 - 1.5 * sin(u * PI) * sin(v * PI), z0 + 2 + v * 76], [0, -1, 0]], C.blush), null, { solid: false, mat: 'FABRIC' }); yield;
      box(x0 - 0.6, top - 2, -95, 119.8, top - 0.1, z0 + 1.6, w, { fin: 'gloss', r: 0.4 }); box(x1 - 1.2, top - 2, z0 + 1.6, 119.8, top - 0.1, z1 + 0.4, w, { fin: 'gloss', r: 0.4 }); yield; // no crack between the canopy and the walls
      const frill = (a, b, nx, nz) => { const L = hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(L / 1.1); add('matte', G.grid(n, 3, (u, v) => { const q = 0.55 * sin(u * L * 1.5) * (0.3 + v); return [[MC.lerp(a[0], b[0], u) + nx * (1.4 + q), top - 1 - v * (5 + 0.9 * abs(sin((u * L * PI) / 8))), MC.lerp(a[1], b[1], u) + nz * (1.4 + q)], V.norm([nx + nz * cos(u * L * 1.5), 0.15, nz - nx * cos(u * L * 1.5)])]; }, (x, yy) => (yy < top - 5 ? C.rose : C.blush)), null, { solid: false, mat: 'FABRIC' }); }; yield;
      frill([x0, z1], [x0, z0], -1, 0); frill([x1, z1], [x0, z1], 0, 1); yield;
      for (const [x, z, sx, sz] of [[x0, z1 - 1, 0, -1], [x1 - 2, z1 - 1, -1, 0], [x0, z0 + 3, 0, 1]]) add('matte', G.grid(22, 14, (u, v) => { const yy = top - 3 - v * 44, wd = 9 * (1 - 0.8 * sin(min(1, v * 1.45) * PI * 0.5)) + (v > 0.7 ? (v - 0.7) * 9 : 0), q = u * wd + 1; return [[x + sx * q + (sx ? 0 : 0.6 * sin(u * 24)), yy, z + sz * q + (sz ? 0 : 0.6 * sin(u * 24))], [sz ? -1 : 0.4 * cos(u * 24), 0, sx ? 1 : 0.4 * cos(u * 24)]]; }, C.white), null, { solid: false, mat: 'FABRIC' }); yield;
      // pillows and friends up here
      const pil = (x, z, ry, c, s = 1, rx = 0) => prop('pillow', { color: c, trim: C.rose }, at(x, y + 0.2, z, ry, s, rx), { kind: 'bounce' }); pil(85, -82, 0.06, C.white, 0.9); pil(107, -82, -0.05, C.white, 0.9); pil(96, -76, 0.02, C.mint, 0.75); yield;
      prop('plush', { s: 1.25, kind: 'unicorn', color: C.white, bow: C.mintD }, at(109, y + 0.3, -46, PI / 2 + 0.3)); yield; shadowDisc(109, -46, 5, y + 0.4); yield;
      // the skirt of the bed, all the way to the floor. Behind it: the Secret Club
      const skirt = (a, b, nx, nz) => { const L = hypot(b[0] - a[0], b[1] - a[1]); add('matte', G.grid(max(4, Math.round(L)), 3, (u, v) => { const q = 0.4 * sin(u * L * 1.3) * (0.25 + v); return [[MC.lerp(a[0], b[0], u) + nx * q, 12 - v * 11.7, MC.lerp(a[1], b[1], u) + nz * q], V.norm([nx + nz * 0.6 * cos(u * L * 1.3), 0, nz - nx * 0.6 * cos(u * L * 1.3)])]; }, (x, yy) => (yy < 1.6 ? C.rose : C.blush)), null, { solid: false, mat: 'FABRIC' }); add('matte', G.grid(2, 2, (u, v) => [[MC.lerp(b[0], a[0], u) - nx * 0.5, 12 - v * 12, MC.lerp(b[1], a[1], u) - nz * 0.5], [-nx, 0, -nz]], C.pink), null, { solid: false, mat: 'FABRIC' }); inv(G.xf(G.box(abs(b[0] - a[0]) + 0.5, 12.5, abs(b[1] - a[1]) + 0.5, w), M.t((a[0] + b[0]) / 2, 6.2, (a[1] + b[1]) / 2))); }; yield;
      skirt([x0 + 0.5, -45.4], [x0 + 0.5, z0], -1, 0); skirt([x0 + 0.5, z1 - 0.6], [x0 + 0.5, -34.6], -1, 0); skirt([x1, z1 - 0.6], [x0, z1 - 0.6], 0, 1); skirt([x0, z0 + 0.6], [x1, z0 + 0.6], 0, -1); skirt([x1 - 0.4, z0], [x1 - 0.4, z1 - 0.6], 1, 0);
    })(); yield;

    // ================= THE SECRET CLUB under the bed =================
    const DF = { x0: 84, z0: -46, n: 4, m: 4, s: 6 };
    yield* (function* club() {
      patch(74.6, -93, 118, -14, 0.05, '#e9b9cf'); box(DF.x0 - 0.6, 0, DF.z0 - 0.6, DF.x0 + DF.n * DF.s + 0.6, 0.26, DF.z0 + DF.m * DF.s + 0.6, C.white, { fin: 'gloss', r: 0.08 }); yield;
      lights([76, 10.8, -18], [116, 10.8, -18], 1.2, 12, [C.pink, C.mint, C.white]); lights([76, 10.8, -56], [116, 10.8, -56], 1.4, 12, [C.mint, C.rose, C.white]); lights([76, 10.8, -88], [76, 10.8, -20], 1.2, 14, [C.pink, C.white]); yield;
      for (const [x, z, c, r] of [[80, -66, C.mint, 0.3], [90, -84, C.rose, 1.2], [110, -80, C.orchid, 2.2]]) { prop('pillow', { color: c, trim: C.white }, at(x, 0, z, r, 0.62), { kind: 'bounce' }); yield; } yield;
      prop('book', { w: 6, l: 8, t: 1.3, color: C.rasp }, at(100, 0.06, -72, 0.7)); yield; prop('cupcake', { r: 2 }, at(113, 0, -58)); yield; prop('plush', { s: 0.75, kind: 'cat', color: C.cream, bow: C.rasp }, at(114, 0, -28, PI / 2 + 0.4)); yield; prop('macaron', { r: 1.6, color: C.pink }, at(79, 0, -80)); yield; lamp(96, 9.5, -36, 10, '#ffb8d8', 0.2); lamp(98, 9, -76, 9, '#a8ffe4', 0.18);
    })();

    // ================= THE WINDOW SEAT and the star lamp =================
    yield* (function* seat() {
      shadowBox(100, 10, 120, 90); box(100, 0, 10, 119.5, 16, 90, C.white, { fin: 'gloss', r: 0.4 }); for (let i = 0; i < 4; i++) { box(99.7, 2.5, 13 + i * 19.4, 100.4, 13.5, 29 + i * 19.4, i % 2 ? C.blush : C.pink, { fin: 'gloss', r: 0.2, solid: false }), add('gloss', G.sphere(0.9, C.mintD, 14, 8), M.t(99.4, 8, 21 + i * 19.4), { solid: false }); yield; } box(99, 16, 9.4, 119.6, 18, 90.6, C.pink, { r: 0.9, mat: 'QUILT' }); add('gloss', G.capsuleLine([99, 17.1, 9.8], [99, 17.1, 90.2], 0.5, C.white, 9), null, { solid: false }); yield;
      prop('pillow', { color: C.mint, trim: C.white }, at(115.6, 18, 50, PI / 2, 0.55, 0), { kind: 'bounce' }); yield; prop('pillow', { color: C.white, trim: C.rose }, at(114, 18, 24, 1.2, 0.6), { kind: 'bounce' }); yield;
      cloth([52, 0, 57], [100, 18.02, 57], 11, C.pink, C.white, { t: 0.6, hearts: 7 }); /* a quilt hanging from the seat */ box(74, 0, 53.5, 76, 7.8, 60.5, C.mint, { fin: 'gloss' }); yield; 
      // the star lamp
      cylX(STAR.x, 18, STAR.z, 4, 1.2, C.white, { top: 3.6 }); cylX(STAR.x, 19.2, STAR.z, 0.9, 2.2, C.mintD); yield;
      // satin road from the seat up to the bed
      track([[109, 18.05, 14], [109, 18.3, 8], [106, 20, 0], [101, 22.6, -8], [100, 24.4, -14], [100, 24.42, -18]], { w: 7, color: (i) => (((i / 3) | 0) % 2 ? C.white : C.mint), line: C.mint, lip: 0.45, bank: 0, look: 'scarf', fin: 'matte', lipColor: C.mint }); /* a knitted scarf from the seat to the bed */
    })(); yield;

    // ================= VANITY ROW =================
    const VN = { x0: -118.5, x1: -94, z0: -52, z1: 4, y: 28 };
    yield* (function* vanity() {
      const { x0, x1, z0, z1, y } = VN, w = C.white; shadowBox(x0, z0, x1, z1); for (const [a, b] of [[z0, -34], [-14, z1]]) { box(x0, 4, a, x1 - 1, y - 1.6, b, w, { fin: 'gloss', r: 0.4 }); for (const z of [a + 1.6, b - 1.6]) for (const x of [x0 + 2, x1 - 3]) cylX(x, 0, z, 0.9, 4.2, C.mintD, { top: 1.3, seg: 16 }); for (let i = 0; i < 3; i++) { box(x1 - 1.4, 5 + i * 7, a + 1, x1 - 0.4, 11 + i * 7, b - 1, i === 1 ? C.blush : C.pink, { fin: 'gloss', r: 0.35 }); add('gloss', heart(1.1, 0.5, C.mintD), at(x1 - 0.1, 8 + i * 7, (a + b) / 2, PI / 2), { solid: false }); }  yield; } yield;
      box(x0 - 0.5, y - 1.7, z0 - 0.8, x1 + 0.4, y, z1 + 0.8, C.blush, { fin: 'gloss', r: 0.6 }); yield; 
      // the mirror: a great oval with bulbs
      add('gloss', G.torus(16, 1.3, w, 56, 12), M.mul(M.t(-117.4, 50, -24), M.s(0.7, 1.24, 1), M.rz(PI / 2)), { solid: false }); add('gloss', G.disc(16, glow('#e9f6f4', 0.28), 52), M.mul(M.t(-117.2, 50, -24), M.s(1, 1.24, 1), M.rz(-PI / 2)), { solid: false, mat: 'CHINA', pal: false }); for (let i = 0; i < 12; i++) { const a = (i / 12) * 2 * PI + 0.26; ball(-115.9, 50 + cos(a) * 19.8, -24 + sin(a) * 16, 0.95, glow('#ffe9c8', 0.85), { solid: false, pal: false }); } add('matte', P.bow({ w: 11, color: C.rose }).matte, M.mul(M.t(-115.6, 71.5, -24), M.ry(-PI / 2)), { solid: false, mat: 'FABRIC' }); inv(G.xf(G.box(2.6, 44, 34, w), M.t(-117.8, 50, -24))); for (const z of [-34, -14]) lamp(-113, 52, z, 7, '#ffe2bd', 0.12); yield;
      // things on it, with a wide way along the front
      prop('perfume', { s: 1.15 }, at(-112.5, y, -6, -PI / 2)); yield; prop('perfume', { s: 0.85, color: C.mint, bulb: C.rasp }, at(-113.5, y, 0.4, -PI / 2 + 0.4)); yield; [['#c2557f', -15], ['#f283ad', -18.4], ['#d9a3d6', -21.8]].forEach(([c, z], i) => prop('lipstick', { color: c, h: 7 - i * 0.8 }, at(-113.5, y, z))); prop('brush', {}, at(-104, y, -29, 1.1)); yield; prop('polish', { color: C.rose }, at(-114, y, -28.4, -PI / 2)); yield; prop('polish', { color: C.mint }, at(-114, y, -33.4, -PI / 2)); yield; 
      // the hair dryer in its stand, blowing up
      cylX(-107, y, -44.5, 5.4, 0.8, C.mint, { top: 5 }); updrafts.push({ min: [-112.6, y - 0.5, -53.5], max: [-101.4, 68, -39], speed: 15, color: '#ffd6e4' }); add('gloss', P.dryer({ handle: false }).gloss, M.mul(M.t(-107, y - 4.2, -44.5), M.rx(PI / 2)), { solid: false }); yield;
      add('gloss', G.torus(3.1, 0.6, C.white, 32, 10), M.t(-107, y + 0.95, -44.5), { solid: false }); yield;
      box(-118.4, 0, -57.8, -94.6, 27.6, -52.6, C.pink, { fin: 'gloss', r: 0.4 }); for (let i = 0; i < 3; i++) box(-95.2, 2 + i * 8.6, -57, -94.2, 9.4 + i * 8.6, -53.4, C.white, { fin: 'gloss', r: 0.3, solid: false }); yield; // a narrow chest fills the corner to the wardrobe
      // the pouf in front
      shadowDisc(-82, -24, 8); cylX(-82, 0, -24, 7.4, 8, C.rose, { top: 8, mat: 'FABRIC' }); add('matte', G.sphere(1, C.pink, 32, 14), M.mul(M.t(-82, 8.4, -24), M.s(8.4, 3, 8.4)), { mat: 'QUILT', kind: 'bounce' }); add('gloss', G.sphere(0.9, C.mintD, 14, 8), M.t(-82, 11.4, -24), { solid: false }); for (let i = 0; i < 24; i++) { const a = (i / 24) * 2 * PI; add('matte', G.capsuleLine([-82 + cos(a) * 8, 6.4, -24 + sin(a) * 8], [-82 + cos(a) * 7.9, 4.2, -24 + sin(a) * 7.9], 0.35, C.white, 6), null, { solid: false, cast: false }); }
    })();

    // ================= THE WARDROBE and the shelf =================
    yield* (function* wardrobe() {
      shadowBox(-118.5, -94, -92, -58); box(-118.5, 2.5, -94, -92.6, 56, -58.6, C.white, { fin: 'gloss', r: 0.6 }); box(-119, 0, -94.4, -92, 3, -58, C.pink, { fin: 'gloss', r: 0.5 }); box(-119.4, 55.6, -94.8, -91, 58, -57, C.blush, { fin: 'gloss', r: 0.7 }); yield;
      for (const [a, b] of [[-92.6, -76.8], [-76, -60]]) { box(-93, 6, a, -92.1, 52.5, b, C.blush, { fin: 'gloss', r: 0.35, solid: false }); box(-92.4, 9, a + 2, -91.9, 49, b - 2, C.white, { fin: 'gloss', r: 0.3, solid: false }); add('gloss', heart(4, 0.5, C.pink), at(-91.8, 32, (a + b) / 2, PI / 2), { solid: false }); } for (const z of [-78.4, -74.4]) add('gloss', G.sphere(1.2, C.mintD, 16, 10), M.t(-91.4, 27, z), { solid: false }); yield;
      prop('hatBox', { r: 7.4, h: 7 }, at(-108, 58, -85)); yield; prop('hatBox', { r: 5.6, h: 6, color: C.mint, bow: C.rose }, at(-108, 65, -85)); yield; prop('hatBox', { r: 5, h: 5, color: C.orchid, bow: C.white }, at(-97, 58, -87.5)); yield; prop('bow', { w: 7 }, at(-108, 73, -85, 0.5), { solid: false }); yield;
      // the shelf along the wall, with teapots nobody uses
      box(-91, 56.6, -95, -65, 58.02, -83.5, C.white, { fin: 'gloss', r: 0.4 }); for (const x of [-85, -71]) { add('gloss', heart(3, 1, C.rose), at(x, 53.6, -92.5, 0), { solid: false }); yield; } prop('teacup', { r: 2.6, h: 3 }, at(-85.6, 58.02, -92)); yield; prop('teacup', { r: 2.6, h: 3, color: C.mint, band: C.rose }, at(-69, 58.02, -91.6)); yield;
      picket([-65.4, -83.8], [-65.4, -95], 58, 4.6); picket([-83, -83.9], [-65.6, -83.9], 58, 4.8);
    })(); yield;

    // ================= TEA TABLE and TEA GARDEN =================
    const TT = { x: -66, z: 42, r: 17, y: 12 }, SAU = [[-48, 78, 0.9], [-68, 80, -1.1], [-88, 68, 1.3]];
    yield* (function* tea() {
      const { x, z, r, y } = TT; shadowDisc(x, z, r); cylX(x, y - 1.2, z, r, 1.2, C.white, { seg: 56 }); inv(G.xf(G.cyl(r, r, 1.2, C.white, 36), M.t(x, y - 0.6, z))); yield;
      add('matte', G.grid(96, 4, (u, v) => { const a = u * 2 * PI, q = r + 0.25 + 0.5 * v * (1 + 0.8 * sin(a * 18)), d = (4.2 + 0.9 * abs(sin(a * 9))) * v; return [[x + cos(a) * q, y - 0.1 - d, z - sin(a) * q], [cos(a), 0.1, -sin(a)]]; }, (px, py) => (py < y - 3.6 ? C.rose : C.blush)), null, { solid: false, mat: 'FABRIC' }); add('matte', G.disc(r + 0.2, C.blush, 60), M.t(x, y + 0.06, z), { solid: false, mat: 'FABRIC', cast: false }); add('matte', G.lathe([[r * 0.62, 0], [r * 0.7, 0]].reverse(), C.white, 60), M.t(x, y + 0.11, z), { solid: false, cast: false, mat: 'FABRIC' }); yield;
      for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.4; add('gloss', G.capsuleLine([x + cos(a) * 9, y - 1.2, z + sin(a) * 9], [x + cos(a) * 12, 0.8, z + sin(a) * 12], 1, C.mint, 12));  yield; } yield;
      prop('teapot', { s: 1.05 }, at(x + 3, y, z + 8, 0.9)); yield; prop('sugar', { s: 1.6 }, at(x - 8, y, z + 9, 0.3)); yield; prop('sugar', { s: 1.6 }, at(x - 9.7, y, z + 7.4, 0.8)); yield; prop('macaron', { r: 2 }, at(x + 12, y, z + 3)); yield; 
      cloth([-12, 0, 57], [-49.8, 12.02, 46], 10, C.white, C.mintD, { hearts: 6, mat: 'FABRIC' }); yield; /* the table runner hangs down to the floor */
      // satin road on to the dressing table
      track([[-78, 12.04, 33], [-83, 13, 29], [-93, 18, 22.5], [-102, 23.4, 15], [-106.5, 27.6, 7], [-106.5, 28.05, 3.4]], { w: 6.4, color: C.rose, line: C.blush, lip: 0.45, bank: 2, look: 'ribbon', post: () => 0, every: 15 }); yield;
      // on the floor: a picnic cloth, three saucers that turn, a cake stand to climb
      box(-116, 0, 61.5, -36, 0.16, 93, C.mint, { r: 0.06, mat: 'FABRIC', cast: false }); { const g = G.empty(); for (let i = 0; i < 10; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) G.into(g, quads(0.2, -116 + i * 8, 61.6 + j * 7.85, -108 + i * 8, 69.4 + j * 7.85, C.white)); add('matte', g, null, { solid: false, cast: false, mat: 'FABRIC' }); } yield;
      SAU.forEach(([sx, sz], i) => { shadowDisc(sx, sz, 8, 0.24); inv(G.xf(G.cyl(8, 8, 0.36, C.white, 30), M.t(sx, 0.32, sz)), null, spinner.sau[i]); }); yield;
      const cs = [-102, 82]; shadowDisc(...cs, 9, 0.24); cylX(cs[0], 0.1, cs[1], 5, 1, C.white, { top: 3 }); cylX(cs[0], 1, cs[1], 0.8, 26, C.mintD, { seg: 14 }); ball(cs[0], 28, cs[1], 1.5, C.rose); for (const [yy, rr, c] of [[6, 10, C.white], [13.5, 7.6, C.blush], [21, 5.4, C.white]]) { add('gloss', G.lathe([[rr, 0.7], [rr + 0.3, 0.5], [rr - 0.4, 0.1], [0.9, -0.5], [0.01, -0.5]], c, 44), M.t(cs[0], yy - 0.6, cs[1]), { solid: false }); add('gloss', G.disc(rr, c, 44), M.t(cs[0], yy, cs[1]), { solid: false }); add('gloss', G.torus(rr + 0.05, 0.3, C.rose, 44, 8), M.t(cs[0], yy + 0.02, cs[1]), { solid: false }); inv(G.xf(G.cyl(rr, rr, 0.6, C.white, 28), M.t(cs[0], yy - 0.3, cs[1]))); } yield;
      plank([-76, 0.1, 87], [-94.2, 6.02, 84.2], 6, '#f3d2a6', { t: 0.7, trimColor: '#e8bd88' }); { const g = G.empty(), a = [-76, 0.1, 87], b = [-94.2, 6.02, 84.2]; for (let k = 1; k < 9; k++) { const t = k / 9, q = [0, 1, 2].map((j) => MC.lerp(a[j], b[j], t)); G.into(g, G.capsuleLine([q[0] - 0.44, q[1] + 0.02, q[2] - 2.8], [q[0] + 0.44, q[1] + 0.02, q[2] + 2.8], 0.1, '#e8bd88', 6)); } add('matte', g, null, { solid: false, cast: false }); } /* a wafer to roll up */ prop('cupcake', { r: 1.9, color: C.mint, cup: C.rose }, at(-106, 6, 88)); yield;  prop('cupcake', { r: 1.6, color: C.pink, kind: 'bounce' }, at(-107, 13.5, 79.4), { kind: 'bounce' }); yield; 
      prop('cupcake', { r: 1.7, color: C.white, kind: 'bounce' }, at(-94.8, 6, 79.4), { kind: 'bounce' }); yield;
/* a cup of cocoa on the first saucer: it turns with it (drawn with the saucers below); solid up to its foam */ inv(G.xf(G.cyl(CUP.r, CUP.r * 0.72, CUP.h, C.white, 24), M.t(SAU[0][0], 0.42 + CUP.h / 2, SAU[0][1]))); inv(G.xf(G.cyl(CUP.r, CUP.r, 0.1, C.white, 24), M.t(SAU[0][0], 0.44 + CUP.h, SAU[0][1])), null, spinner.sau[0]); yield;
    })();

    // ================= PIANO, SOFT FRIENDS, SLIPPERS =================
    yield* (function* floorToys() {
      shadowBox(PIA.x - 17, PIA.z - 15, PIA.x + 17, PIA.z + 8); box(PIA.x - 17, 0, PIA.z - 15, PIA.x + 17, 9, PIA.z - 7.4, C.white, { fin: 'gloss', r: 0.9 }); box(PIA.x - 17.6, 8.6, PIA.z - 15.4, PIA.x + 17.6, 10, PIA.z - 7, C.mint, { fin: 'gloss', r: 0.6 }); for (const s of [-1, 1]) { box(PIA.x + s * 16.6 - 0.8, 0, PIA.z - 7.6, PIA.x + s * 16.6 + 0.8, 1.6, PIA.z + 8, C.white, { fin: 'gloss', r: 0.4 }); yield; } add('gloss', heart(2.6, 0.5, C.rose), at(PIA.x, 5, PIA.z - 7.2, PI), { solid: false }); prop('ballerina', { s: 0.7 }, at(PIA.x + 11, 10, PIA.z - 11, 2.8), { solid: false }); yield;
      inv(G.xf(G.box(32, 0.3, 15, C.white), M.t(PIA.x, 0.17, PIA.z))); yield;
      shadowDisc(38, 82, 9); prop('beanBag', { r: 10, color: C.orchid }, at(38, 0, 82)); yield; shadowDisc(55, 86, 6); prop('plush', { s: 1.5, kind: 'bear', color: '#e6b48c', bow: C.mintD, belly: '#ffeed8' }, at(55, 0, 86, 0.25), { pal: false }); yield; shadowDisc(70, 82, 6); prop('plush', { s: 1.35, kind: 'bunny', color: C.white, bow: C.rose }, at(70.5, 0, 85, -0.3)); yield; prop('plush', { s: 0.8, kind: 'cat', color: C.pink, bow: C.mintD }, at(62.4, 0, 77, -0.1)); yield;
      // a low bench by the wall, right behind the place where he starts (also what one sees behind him on the main menu)
      shadowBox(-10, 86.5, 16, 95); box(-10, 0, 87, 16, 7.4, 94.6, C.white, { fin: 'gloss', r: 0.6 }); box(-10.6, 7.2, 86.4, 16.6, 8.6, 94.8, C.mint, { r: 0.6, mat: 'QUILT' }); for (let i = 0; i < 3; i++) { add('gloss', heart(2, 0.5, i % 2 ? C.mintD : C.rose), at(-5 + i * 8, 3.8, 86.9, 0), { solid: false }); yield; } yield;
      prop('plush', { s: 0.85, kind: 'unicorn', color: C.white, bow: C.rose }, at(-5.4, 8.6, 90.6, 0.15)); yield; prop('plush', { s: 0.7, kind: 'bunny', color: C.pink, bow: C.mintD }, at(2.4, 8.6, 90.8, -0.1)); yield; prop('hatBox', { r: 4, h: 4.6, color: C.orchid, bow: C.white }, at(10.4, 8.6, 90.4)); yield; prop('hatBox', { r: 2.9, h: 3.4 }, at(10.4, 13.2, 90.4)); yield;
      for (let i = 0; i < 9; i++) { const t = i / 8, x = -12 + 30 * t, y = 40 - 7 * sin(t * PI); add('matte', heart(1.9, 0.6, [C.rose, C.white, C.mint][i % 3]), at(x, y, 94, 0, 1, 0, 0.16 * cos(t * PI)), { solid: false, cast: false, mat: 'FELT' }); } yield;
      lights([-36, 33, 93.2], [40, 33, 93.2], 5, 15, [C.white, '#ffe3b0', C.pink], '#d99ab0'); lamp(-6, 17, 83, 12, '#ffd2a8', 0.05); lamp(16, 22, 82, 12, '#ffc9c0', 0.05); yield;
      prop('slipper', {}, at(22, 0, 91, 1.2)); yield; prop('slipper', {}, at(-15, 0, 88.6, -0.4)); 
    })(); yield;

    // ================= THE SNOW GLOBE and THE CURL around it =================
    const SG = { x: 54, z: -58, r: 10.4, y: 2 }; let curl;
    yield* (function* globe() {
      const { x, z, r, y } = SG; shadowDisc(x, z, r + 1.6); add('gloss', G.lathe([[r + 0.2, y], [r + 1, y - 0.15], [r + 1.8, 0.5], [r + 1.6, 0], [0.01, 0]], (a, b) => (b > 1 ? C.white : C.rose), 48), M.t(x, 0, z), { solid: false }); cylX(x, y - 0.44, z, r + 0.3, 0.4, C.white, { seg: 40 }); inv(G.xf(G.cyl(r + 1, r + 1.6, y, C.white, 28), M.t(x, y / 2, z))); yield; 
      wedge(x, 0, z + r + 5.2, 0, 8, 9.4, y, C.white, { mat: 'FELT' }); yield;
      const wall = G.empty(), n = 36; for (let i = 0; i < n; i++) { const a = (i / n) * 2 * PI, b = ((i + 1) / n) * 2 * PI, m = (a + b) / 2; if (abs(m - PI / 2) < 0.42) { Q(wall, [cos(a) * r, 9, sin(a) * r], [cos(b) * r, 9, sin(b) * r], [cos(b) * r * 0.7, 17, sin(b) * r * 0.7], [cos(a) * r * 0.7, 17, sin(a) * r * 0.7], C.white); continue; } Q(wall, [cos(a) * r, 0, sin(a) * r], [cos(b) * r, 0, sin(b) * r], [cos(b) * r, 11, sin(b) * r], [cos(a) * r, 11, sin(a) * r], C.white); Q(wall, [cos(a) * r, 11, sin(a) * r], [cos(b) * r, 11, sin(b) * r], [cos(b) * r * 0.6, 18, sin(b) * r * 0.6], [cos(a) * r * 0.6, 18, sin(a) * r * 0.6], C.white); G.into(wall, G.tri([cos(a) * r * 0.6, 18, sin(a) * r * 0.6], [cos(b) * r * 0.6, 18, sin(b) * r * 0.6], [0, 19.6, 0], C.white));  yield; } inv(wall, M.t(x, 0, z)); yield;
      const dome = G.sphere(1, '#ffffff', 40, 22), keep = G.empty(); for (let i = 0; i < dome.p.length; i += 9) { const q = [0, 3, 6].map((k) => [dome.p[i + k] * (r + 0.2), dome.p[i + k + 1] * (r + 0.6), dome.p[i + k + 2] * (r + 0.2)]), my = (q[0][1] + q[1][1] + q[2][1]) / 3, mx = (q[0][0] + q[1][0] + q[2][0]) / 3, mz = (q[0][2] + q[1][2] + q[2][2]) / 3; if (my < -6.4 || (mz > 0 && abs(mx) < 4.3 && my < 1.6)) continue; for (let k = 0; k < 3; k++) G.vert(keep, q[k], [dome.n[i + k * 3], dome.n[i + k * 3 + 1], dome.n[i + k * 3 + 2]], '#ffffff');  yield; } add('glass', keep, M.t(x, y + 6.6, z), { solid: false, pal: false }); yield;
      const arch = []; for (let i = 0; i <= 16; i++) { const a = (i / 16) * PI; arch.push([x + cos(a) * 4.5, y + 3 + sin(a) * 5, z + r * 0.93 + 0.4]);  yield; } add('gloss', G.tube([[x + 4.5, y, z + r * 0.93 + 0.4], ...arch, [x - 4.5, y, z + r * 0.93 + 0.4]], 0.55, C.mint, 10), null, { solid: false }); yield;
      add('matte', G.sphere(1, '#ffffff', 28, 10), M.mul(M.t(x, y - 0.1, z), M.s(r - 0.6, 0.35, r - 0.6)), { solid: false, mat: 'FELT', cast: false }); yield; // snow
      cbox(x + 4.4, y, z - 5.4, 4.6, 3.6, 4, C.pink, { r: 0.3 }); add('matte', G.sphere(1, '#ffffff', 20, 10), M.mul(M.t(x + 4.4, y + 3.7, z - 5.4), M.s(3.2, 1.6, 2.9)), { mat: 'FELT' }); add('gloss', G.sphere(0.6, glow('#ffe0a8', 0.9), 12, 8), M.mul(M.t(x + 3.4, y + 1.8, z - 3.4), M.s(1, 1.2, 0.3)), { solid: false, pal: false }); for (const [a, b, s] of [[-6.6, -3.6, 1.1], [-3.4, -7, 0.9]]) { for (let k = 0; k < 3; k++) add('matte', G.nub((1.9 - k * 0.45) * s, 2.4 * s, '#8fd0b0', 16), M.t(x + a, y + (1.3 + k * 1.35) * s, z + b), { solid: !k, mat: 'FELT' }); yield; }
    })();
    yield* (function* theCurl() { // a ribbon curl from the bed up to the canopy
      const { x, z } = SG, pts = [[74.8, 24.36, -41.4], [67, 24.7, -42.4], [60.5, 25.7, -44]], r = 13, a0 = PI / 2 + 0.08, a1 = PI * 3.5 - 0.12, y0 = 26.8, y1 = 70.6, n = 19; for (let i = 0; i <= n; i++) { const t = i / n, a = MC.lerp(a0, a1, t); pts.push([x + cos(a) * r, MC.lerp(y0, y1, t), z + sin(a) * r]);  yield; } yield;
      pts.push([60, 71.8, -71.6], [67, 72.3, -72.2], [73.6, 72.3, -72.4]); curl = track(pts, { w: 6, color: C.orchid, line: lighter(C.orchid, 0.45), lip: 0.5, bank: 2, look: 'ribbon' }); yield;
      for (const f of curl) { if (!(Math.round(f.s / 1.25) % 26)) for (const d of [-1, 1]) line([f.p[0] + f.R[0] * d * 3.4, f.p[1] + 0.4, f.p[2] + f.R[2] * d * 3.4], [f.p[0] + f.R[0] * d * 3.4, HI, f.p[2] + f.R[2] * d * 3.4], 0.06, C.white, { seg: 3, cast: false }); yield; }
    })(); yield;

    // ================= THE TWO SLIDES =================
    // the ways down fall evenly: a soft start, one slope, a soft end, so that he does not fly off half way
    const even = (P) => { const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + hypot(P[i][0] - P[i - 1][0], P[i][2] - P[i - 1][2])); const T = L[P.length - 1], y0 = P[0][1], y1 = P[P.length - 1][1], f = (u) => (u < 0.12 ? (u * u) / 0.24 : u > 0.86 ? 0.8 - ((1 - u) * (1 - u)) / 0.28 + 0.07 - 0 : u - 0.06), F1 = f(1); return P.map((p, i) => [p[0], MC.lerp(y0, y1, f(L[i] / T) / F1), p[2]]); }; yield;
    const slideG = track(even([[-23, 52.05, -65], [-29.5, 51.9, -65], [-38, 48.6, -63.5], [-47, 42.4, -56], [-49.5, 34, -43], [-46, 25.6, -30], [-40, 17.4, -19], [-34.5, 10.4, -10], [-31.5, 7.2, -4]]), { w: 6, color: C.rose, line: C.rose, bank: 6, lip: 0.8, lipColor: C.white }); yield;
    const slideB = track(even([[-90.8, 58.05, -66], [-85, 57.2, -65.4], [-77, 52.6, -59], [-73.5, 45.6, -45], [-72, 37.4, -27], [-70.5, 29.6, -9], [-69, 22.4, 7], [-67.4, 18.4, 18], [-66.6, 18, 27]]), { w: 6, color: C.mint, line: C.mint, bank: 6, lip: 0.8, lipColor: C.white }); yield;
    for (const [fr, k] of [[slideG, 0], [slideB, 9]]) { for (const f of fr) if (f.s > 9 && Math.round(f.s / 1.25) % 22 === k) for (const d of [-1, 1]) line([f.p[0] + f.R[0] * d * 3.4, f.p[1] + 0.4, f.p[2] + f.R[2] * d * 3.4], [f.p[0] + f.R[0] * d * 3.4, HI, f.p[2] + f.R[2] * d * 3.4], 0.06, C.white, { seg: 3, cast: false }); yield; } yield;

    // white rails where a flying leap would lead past a gate, on the side that looks at the dollhouse
    const tall = (a, b, y, h) => { const p = [[a[0], y, a[1]], [b[0], y, b[1]], [b[0], y + h, b[1]], [a[0], y + h, a[1]]], g = G.empty(); G.into(g, G.quad(p[0], p[1], p[2], p[3], C.white)); G.into(g, G.quad(p[1], p[0], p[3], p[2], C.white)); collider.add(g); }; yield; // nobody hops over, like the fences beside the gates; a sheet without a top, so that nobody stands on it
    const guard = (fr, on, side) => { const v = fr.filter(on), W = (f) => { const d = 3.7 * (side(f.R[0], f) ? 1 : -1); return [f.p[0] + f.R[0] * d, f.p[2] + f.R[2] * d]; }; for (let i = 0; i < v.length - 1; i += 2) { const p = v[i], q = v[min(i + 2, v.length - 1)]; if (abs(q.s - p.s) < 5) { const a = W(p), b = W(q), y = (p.p[1] + q.p[1]) / 2; picket(a, b, y - 0.4, 5.4); tall(a, b, y, 12); } } }; yield;
    tall([-83, -83.9], [-65.6, -83.9], 58, 14); tall([-65.4, -83.8], [-65.4, -95], 58, 14); yield;
    guard(slideB, (f) => f.s > 2.5 && f.p[1] > 23, (r) => r > 0); yield;
    guard(curl, (f) => f.s > 27.5 && f.p[0] < 56, (r, f) => (f.p[0] - 54) * r + (f.p[2] + 58) * f.R[2] > 0); yield;
    // half way down hangs a cat flap: it swings open for whoever comes down, and stays shut from below (or a slide would be a way round a gate)
    const FLAPS = [['flapG', slideG, 24, C.mint], ['flapB', slideB, 27.6, C.rose]].map(([id, fr, y, c]) => {
      const f = fr.find((q) => q.p[1] < y), a = atan2(-f.R[2], f.R[0]), at = M.mul(M.t(...f.p), M.ry(a)), g = G.empty();
      for (const d of [-1, 1]) G.into(g, G.xf(G.cyl(0.55, 0.62, 10, C.white, 16), M.t(d * 4, 4, 0))); G.into(g, G.xf(G.cyl(0.6, 0.6, 9.4, C.white, 16), M.mul(M.t(0, 9, 0), M.rz(PI / 2))));
      for (const d of [-1, 1]) G.into(g, G.xf(G.sphere(0.95, c, 14, 10), M.t(d * 4.3, 9.1, 0))); G.into(g, G.xf(heart(1.9, 0.7, c), M.t(0, 10.4, -0.35)));
      add('gloss', g, at); collider.add(G.box(7.6, 10, 0.5, C.white), M.mul(at, M.t(0, 4.8, 0)), { type: 'night', gate: id });
      return { id, c, at, x: f.p[0], y: f.p[1], z: f.p[2], tx: f.T[0], tz: f.T[2], sg: 1, open: false, k: 0, told: 0 };
    }); yield;

    // ================= THE MOON, and what hangs from the ceiling =================
    const MO = { x: 22, z: 16, y: 50, r: 9 }, EV = { x: -34, z: 67, y: 64, r: 9 };
    yield* (function* moon() {
      for (const { x, y, z, r } of [MO, EV]) { const cloud = G.empty(); for (const [a, b, c, s] of [[0, 0, 0, 1], [-0.62, 0.02, 0.35, 0.72], [0.66, 0, 0.25, 0.7], [0.1, 0.02, -0.62, 0.74], [-0.45, 0, -0.5, 0.62], [0.5, 0, -0.5, 0.6], [0.05, 0, 0.68, 0.66]]) G.into(cloud, G.xf(G.sphere(1, [1, 0.95, 0.965, 0.4], 22, 14), M.mul(M.t(a * r, -2.7 + b, c * r), M.s(s * r * 0.72, 3.4 * s + 0.4, s * r * 0.72)))); add('matte', cloud, M.t(x, y, z), { solid: false, mat: 'FELT', pal: false }); cylX(x, y - 0.55, z, r - 0.5, 0.5, C.white, { seg: 40, mat: 'FELT', fin: 'matte' }); inv(G.xf(G.cyl(r, r - 2, 3, C.white, 24), M.t(x, y - 1.5, z)));
      for (let i = 0; i < 3; i++) { const a = i * 2.094 + 2.2; line([x + cos(a) * (r - 1.4), y, z + sin(a) * (r - 1.4)], [x, HI, z], 0.09, C.white, { cast: false }); }  yield; } yield;
      for (const [cx, cz, k, a] of [[-96, 62, 5.4, 0.3], [-34, -20, 5, -0.4], [-70, 14, 5.8, 0.1], [70, 34, 5.2, 0.6]]) { const g = G.empty(), cy = 84 - (k % 1.7) * 3; for (const [dx, dy, dz, q] of [[-1.7, -0.2, 0, 0.66], [-0.85, 0.12, 0.25, 0.95], [0.15, 0.42, -0.1, 1.2], [1.1, 0.05, 0.2, 0.92], [1.85, -0.22, -0.05, 0.6]]) G.into(g, G.xf(G.sphere(1, (xx, yy) => [1, 0.94, 0.96, 0.42 + 0.12 * max(0, yy)], 18, 12), M.mul(M.t(dx * k, dy * k, dz * k), M.s(q * k, q * k * 0.86, q * k * 0.9)))); add('matte', g, at(cx, cy, cz, a), { solid: false, cast: false, mat: 'FELT', pal: false }); line([cx, cy, cz], [cx, HI, cz], 0.07, C.white, { cast: false });  yield; } yield;
      bunting([-119, 78, -40], [-30, 80, -94], 8, 16, 4); bunting([30, 84, -94], [119, 82, -4], 6, 16, 4);
    })(); yield;

    // ================= THE STAR ROAD: only at night =================
    const road = smoothPath([[103, 18.05, 36], [97, 18.4, 36], [88, 21, 35.6], [76, 26, 34], [62, 33, 30], [46, 41.4, 24.5], [32, 49, 19.5], [26, 50.1, 17.6]], 1.25, 0, 3.2), road2 = smoothPath([[14, 50.1, 19], [6, 51, 21.5], [-6, 54.6, 28], [-17, 58.8, 37], [-25, 62.6, 47], [-30, 64, 56], [-31.5, 64.1, 60]], 1.25, 0, 3.2), starG = G.empty(), starDots = []; yield;
    for (const fr of [road, road2]) { const c = G.empty(); fr.forEach((f, i) => { if (i) { const a = fr[i - 1], p = (g, d, y = 0) => [g.p[0] + g.R[0] * d, g.p[1] + y, g.p[2] + g.R[2] * d]; Q(c, p(a, -3.3), p(a, 3.3), p(f, 3.3), p(f, -3.3), C.white, [0, 1, 0]); G.into(starG, Q(G.empty(), p(a, -3.1), p(a, 3.1), p(f, 3.1), p(f, -3.1), [1, 0.72, 0.9, 0.5], [0, 1, 0])); for (const s of [-1, 1]) G.into(starG, G.capsuleLine(p(a, s * 3.1), p(f, s * 3.1), 0.17, [0.66, 0.96, 0.86, 0.8], 6)); } if (i % 6 === 3) { const s = (i / 6) % 2 < 1 ? 1 : -1; starDots.push([f.p[0] + f.R[0] * s * 1.6, f.p[1], f.p[2] + f.R[2] * s * 1.6, f.h, 1]); } if (i % 9 === 0) for (const s of [-1, 1]) starDots.push([f.p[0] + f.R[0] * s * 3.4, f.p[1] + 0.35, f.p[2] + f.R[2] * s * 3.4, f.h, 0]); }); collider.add(c, null, { type: 'night', gate: 'night' });  yield; } yield;
    for (const q of starDots) { if (q[4]) G.into(starG, G.xf(G.extrude(G.star(1.15, 0.6), 0.12, [1, 0.97, 0.85, 0.95]), M.mul(M.t(q[0], q[1] + 0.07, q[2]), M.ry(-q[3]), M.rx(-PI / 2)))); else G.into(starG, G.xf(G.sphere(0.42, [1, 0.96, 0.8, 1], 10, 8), M.t(q[0], q[1], q[2]))); yield; }

    // ================= THE FOUR COLOURED GATES and their fences =================
    yield* (function* gatesAndFences() {
      const KC = { red: ['#ff4452', '#b3203a'], blue: ['#3a93ff', '#1f56b8'], green: ['#35cf7c', '#178a4c'], purple: ['#a566ff', '#6a35c0'] }, val = (v, t) => (typeof v === 'function' ? v(t) : v);
      function fence(id, a, b, y, h, more = 0) {
        const [c, d] = KC[id], L = hypot(b[0] - a[0], b[1] - a[1]), n = max(1, Math.round(L / 1.9)), g = G.empty(), ry = -atan2(b[1] - a[1], b[0] - a[0]), q = L / n;
        for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = MC.lerp(a[0], b[0], t), z = MC.lerp(a[1], b[1], t), y0 = val(y, t), h0 = val(h, t), top = h0 - (i % 2 ? 0.6 : 0), m = M.mul(M.t(x, y0, z), M.ry(ry)), cc = i % 2 ? '#fff4ec' : lighter(c, 0.12); G.into(g, G.xf(bev(q - 0.16, top, 0.42, 0.18, cc), M.mul(m, M.t(0, top / 2, 0)))); G.into(g, G.xf(G.sphere(1, cc, 10, 6), M.mul(m, M.t(0, top, 0), M.s(q * 0.45, 0.62, 0.21)))); for (const k of [0.16, 0.74]) G.into(g, G.xf(G.box(q + 0.02, 0.5, 0.7, d), M.mul(m, M.t(0, h0 * k, 0)))); collider.add(G.xf(G.box(q + 0.04, h0 + more, 0.6, '#ffffff'), M.t(0, (h0 + more) / 2, 0)), m); }
        add('gloss', g, null, { solid: false, mat: 'PAINT', pal: false });
      }
      function railing(id, fr, d, s0, s1, h) { const v = fr.filter((f) => f.s >= s0 && f.s <= s1); for (let i = 0; i < v.length - 1; i += 3) { const p = v[i], q = v[min(i + 3, v.length - 1)], W = (f) => [f.p[0] + f.R[0] * d, f.p[2] + f.R[2] * d]; fence(id, W(p), W(q), (t) => MC.lerp(p.p[1], q.p[1], t) - 0.5, h + 0.5); } }
      // red: under the bed
      gate('red', 74.6, 0.02, -40, PI / 2, 8, 8.6); yield;
      // blue: on to the dressing table
      gate('blue', -106.5, 28.02, 2, 0, 7, 8.4); fence('blue', [-120, 2], [-111.2, 2], 28, 7); fence('blue', [-101.8, 2], [-92.6, 2], 28, 7); fence('blue', [-92.8, 2], [-92.8, -4], 27, 8); yield;
      // green: the lift of the dollhouse
      gate('green', 8.4, DH.f[0], -66, PI / 2, 7.6, 7.6); yield;
      // purple: the curl up to the canopy
      gate('purple', 73.2, 24.4, -41.6, -PI / 2, 8.4, 8.6); for (const d of [3.5, -3.5]) { railing('purple', curl, d, 1.2, 28, 5); yield; }
    })(); yield;

    // he can never leave the room
    for (const [x0, z0, x1, z1] of [[-121.5, -96, -120.2, 96], [120.6, -96, 122, 96], [-122, 95, 122, 96.4], [-122, -96.4, 122, -95.05]]) { collider.add(G.xf(G.box(x1 - x0, 130, z1 - z0, C.white), M.t((x0 + x1) / 2, 40, (z0 + z1) / 2))); yield; } yield;

    // the lift: a tray whose triangles really move up and down
    const LF = { x: (DH.lx0 + DH.lx1) / 2, z: (DH.lz0 + DH.lz1) / 2, w: DH.lx1 - DH.lx0 - 0.3, d: DH.lz1 - DH.lz0 - 0.3, y: DH.f[0] + 0.3, i0: collider.n }; collider.add(G.xf(G.box(LF.w, 0.5, LF.d, C.white, 0), M.t(LF.x, LF.y - 0.25, LF.z))); LF.i1 = collider.n;
    function setLift(y) { const dy = y - LF.y; if (!dy) return; const t = collider.t; for (let i = LF.i0; i < LF.i1; i++) for (const k of [1, 4, 7]) t[i * 9 + k] += dy; LF.y = y; }
    yield; yield* collider.buildSteps(); yield; collider.open('night', true); // by day there is no road

    // ---- ladders, for on foot: copy of js/roam.js ----
    const climbs = [];
    function ladder(kind, x, z, h, y0, y1, colors = [C.white, C.red]) {
      const fx = sin(h), fz = -cos(h), rx = cos(h), rz = sin(h); let near = 9; /* the foremost thing anywhere over its height and width (drawer fronts, the edge of the ledge): the rungs stand just in front of that */ for (let y = y0 + 0.7; y < y1 + 0.35; y += 0.3) for (const s of kind === 'rope' ? [-0.3, 0, 0.3] : [-1.15, -0.6, 0, 0.6, 1.15]) near = min(near, collider.ray(x + rx * s - fx * 2.2, y, z + rz * s - fz * 2.2, fx, 0, fz, 6) - 2.2); if (near > 3) near = 1.3;
      const d = near - 0.2, X = x + fx * d, Z = z + fz * d, top = y1 + (kind === 'rope' ? 0 : 1.1), g = G.empty(), e = { solid: false, layer: y1 > 40 ? 'h' : undefined }; if (!e.layer) delete e.layer;
      const at2 = (s, y, o = 0) => [X + rx * s - fx * o, y, Z + rz * s - fz * o];
      if (kind === 'rope') { // knotted cord, tied to a peg on the ledge
        const pts = []; for (let y = y0 + 0.25; y <= top + 0.15; y += 1.6) pts.push(at2(0.05 * sin(y * 1.3), y)); pts.push(at2(0, y1 + 0.25)); G.into(g, G.tube(pts, 0.13, colors[0], 5)); for (let y = y0 + 0.5; y < y1; y += 1.7) G.into(g, G.xf(G.sphere(0.27, colors[1], 7, 5), M.t(...at2(0.05 * sin(y * 1.3), y))));
        G.into(g, G.tube([at2(0, y1 + 0.25), at2(0, y1 + 0.3, -0.9)], 0.13, colors[0], 5)); G.into(g, G.xf(G.cyl(0.42, 0.5, 0.6, C.red, 10), M.t(...at2(0, y1 + 0.3, -1.1))));
      } else { // two pencils and a row of lolly sticks
        for (const s of [-0.95, 0.95]) { const n = max(1, Math.round((top - y0) / 7.5)), L = (top - y0) / n; for (let i = 0; i < n; i++) { const a = y0 + i * L; G.into(g, G.xf(G.cyl(0.17, 0.17, L * 0.8, colors[0], 6, false), M.t(...at2(s, a + L * 0.4)))); G.into(g, G.xf(G.cyl(0.175, 0.175, L * 0.08, '#c9d2dc', 6, false), M.t(...at2(s, a + L * 0.84)))); G.into(g, G.xf(G.cyl(0.18, 0.18, L * 0.12, C.pink, 6), M.t(...at2(s, a + L * 0.94)))); } }
        for (let y = y0 + 0.7; y < y1 + 0.2; y += 0.95) G.into(g, G.xf(G.box(2.3, 0.26, 0.1, colors[1 + (Math.round(y / 0.95) % (colors.length - 1))]), M.mul(M.t(...at2(0, y, 0.12)), M.ry(-h))));
      }
      add('matte', g, null, e);
      const clear = (a, y, b) => [0.55, 1.1].every((o) => { for (let i = 0; i < 12; i++) if (collider.ray(a, y + o, b, sin(i * PI / 6), 0, cos(i * PI / 6), 0.42) < 0.42) return false; return true; }), spots = [0.9, 1.3, 1.7, 2.1].map((q) => [x + fx * (near + q), z + fz * (near + q)]), fits = ([a, b]) => { const q = collider.ground(a, b, y1 + 0.6, 1.4); return q && collider.ceiling(a, b, y1 + 0.7) > y1 + 2 && q; };
      const land = spots.find((p) => { const q = fits(p); return q && clear(p[0], q.y, p[1]); }) || spots.find(fits) || [x + fx * (near + 1), z + fz * (near + 1)], q = collider.ground(land[0], land[1], y1 + 0.6, 1.4);
      const top1 = q ? q.y : y1, X1 = x + fx * (near - 0.62), Z1 = z + fz * (near - 0.62); let rise = 0.15; for (let k = 0; k <= 1; k += 0.05) { const p = collider.ground(MC.lerp(X1, land[0], k), MC.lerp(Z1, land[1], k), top1 + 1.8, 2); if (p) rise = max(rise, p.y - top1 + 0.15); } // how high he has to lift his feet over the edge
      climbs.push({ kind, x: X1, z: Z1, h, y0, y1: top1, tx: land[0], tz: land[1], rise });
    }
    { const N = 0, E = PI / 2, S = PI, K2 = [C.white, C.rose, C.mint]; ladder('ladder', 90, -12, N, 0, 24.3, K2); yield; ladder('ladder', 98.6, 30, E, 0, 18, K2); yield; ladder('rope', -100, -57.6, N, 28, 58, [C.white, C.rose]); } yield; yield;

    // ---- the 25 crumbs: K(area, x, z, looked for from this height down, height above the ground there) ----
    K('box', 9, 18, 6); yield; K('piano', 50, 18, 3); yield; K('tea', -76, 47, 16); yield; K('garden', -97, 87, 11); yield; K('garden', -68, 80, 3); yield; K('friends', 38, 82, 14, 8); yield; K('seat', 109, 40, 22); yield; K('bed', 86, -52, 30); yield; K('globe', SG.x, SG.z, 5); yield; K('house', -4, -72, 6); yield; K('vanity0', -104, -24, 6); yield; K('moon', 25, 19, 56); yield; K('star', -36, 70, 70); yield; // 1-13: free for all (12 and 13 by night)
    K('club', 96, -34, 5); yield; K('club', 102, -86, 5); yield; K('club', 84, -27, 5); yield; // 14-16: red
    K('vanity', -106, -36, 34, 1.6); yield; K('hats', -97, -64, 62); yield; K('hats', -77.5, -88.6, 62); yield; // 17-19: blue
    K('curl', SG.x + 13 * cos(-2.5), SG.z + 13 * sin(-2.5), 52); yield; K('canopy', 96, -78, 76, 9); yield; K('canopy', 88, -30, 76, 9); yield; // 20-22: purple
    K('upstairs', -4, -56, 22); yield; K('upstairs', -6, -73, 40); yield; K('attic', -14, -62, 56); yield; // 23-25: green
    crumbWish.forEach(([area, x, z, top, up], i) => { const g = collider.ground(x, z, top); crumbs.push({ id: `${ID}:${i + 1}`, x, y: (g ? g.y : top - 3) + up, z, area }); });
    const areas = [
      ['club', 'The Secret Club', [75.5, -1, -93], [120, 11.2, -14]], ['globe', 'The Snow Globe', [41, 1.4, -69], [62, 20, -46]], ['curl', 'The Ribbon Curl', [32, 21, -90], [73.4, 80, -20]], ['canopy', 'Cloud Canopy', [73, 66, -95], [121, 96, -8]], ['bed', 'The Princess Bed', [73, 12, -95], [121, 66, -8]],
      ['star', 'The Evening Star', [-46, 60, 54], [-22, 90, 80]], ['attic', 'The Attic', [-28, 51, -82], [28, 66.6, -48]], ['upstairs', 'Upstairs at the Dolls', [-28, 17, -82], [28, 51, -49]], ['house', "The Dolls' Kitchen", [-28, -1, -82], [28, 17, -49.5]],
      ['moon', 'The Moon Cloud', [11, 46, 4], [34, 70, 28]], ['hats', 'Hat Box Heights', [-121, 54, -96], [-46, 96, -54]], ['vanity', 'Vanity Row', [-121, 26, -56], [-92, 64, 6]], ['vanity0', 'Under the Mirror', [-121, -1, -53], [-92, 26, 4]], ['tea', 'The Tea Table', [-84, 10.5, 24], [-48, 34, 60]], ['garden', 'The Tea Garden', [-117, -1, 61], [-36, 40, 95]],
      ['seat', 'The Window Seat', [98, 14, 8], [121, 60, 92]], ['piano', 'The Floor Piano', [32, -1, -2], [68, 14, 23]], ['friends', 'Cuddle Corner', [26, -1, 68], [80, 30, 95]], ['box', 'The Music Box', [-21, -1, -11], [21, 30, 31]], ['floor', 'The Pink Room', [-121, -3, -96], [121, 97, 96]],
    ].map(([id, name, a, b]) => ({ id, name, min: a, max: b })); yield;

    // ================= WHAT THINGS DO =================
    let mine = null, clock = 0, night = 0; // mine: the walk through the room that is going on now (races and the menu always see the room by day)
    const TILE = new Float32Array(DF.n * DF.m); let tileAt = -1, tileN = 0; const SCALE = [70, 72, 74, 77, 79, 82, 84, 86], KEYS8 = [70, 72, 74, 75, 77, 79, 81, 82] /* B flat, like the song of this room */;
    const TUNE = [76, 0, 79, 84, 0, 83, 81, 0, 79, 76, 0, 74, 72, 0, 74, 76, 0, 0, 74, 0, 77, 81, 0, 79, 77, 0, 76, 74, 0, 71, 72, 0, 76, 72, 0, 0]; // a little waltz
    const REST = 2.6, RIDE = 2.4, STOPS = [0, 1, 2, 3, 2, 1].map((i) => DH.f[i] + (i ? 0.02 : 0.3));
    function tick(dt, sim) {
      const st = sim.st, tell = (type, power, more) => sim.events.push({ type, power, ...more }), low = !st.air;
      if (mine !== st) { mine = st; clock = 0; STAR.on = 0; STAR.near = false; KEY.play = 0; collider.open('night', true); for (const f of FLAPS) { f.open = false; f.told = 0; collider.open(f.id, false); } }
      clock += dt;
      { const T = REST + RIDE, k = floor(clock / T) % 6, q = clock % T; const u = q < REST ? 0 : MC.smooth((q - REST) / RIDE); setLift(MC.lerp(STOPS[k], STOPS[(k + 1) % 6], u)); }
      // the cat flaps on the slides: open from above, shut from below
      for (const f of FLAPS) { const d = (st.x - f.x) * f.tx + (st.z - f.z) * f.tz, side = hypot(st.x - f.x, st.z - f.z), was = f.open; f.open = f.open ? d < 1.7 : d < -0.2; if (was !== f.open) { collider.open(f.id, f.open); } f.k += ((f.open && side < 16 ? 1 : 0) - f.k) * min(1, dt * 9); }
      // the music box: slow by itself; wound up it plays and turns fast
      if (hypot(st.x - KEY.x, st.z - KEY.z) < 3.4 && st.y < 6 && KEY.play <= 0) { KEY.play = 12; KEY.n = 0; KEY.next = 0; tell('unwind'); }
      if (KEY.play > 0) { KEY.play -= dt; KEY.next -= dt; if (KEY.next <= 0 && KEY.n < TUNE.length) { KEY.next += 0.31; const m = TUNE[KEY.n++]; if (m && hypot(st.x - MB.x, st.z - MB.z) < 70) tell('note', m - 2); } }
      spinner.box.w += ((KEY.play > 0 ? 1.5 : 0.35) - spinner.box.w) * min(1, dt * 1.4); for (const q of [spinner.box, ...spinner.sau]) q.a += q.w * dt; KEY.a += dt * (KEY.play > 0 ? 5 : 0.5);
      // piano keys under his wheel
      { const i = low && st.y < 1.6 && abs(st.z - PIA.z) < 7.6 ? floor((st.x - PIA.x + 16) / 4) : -1; if (i >= 0 && i < 8) { if (i !== PIA.at) tell('note', KEYS8[i]); PIA.hit[i] = 1; PIA.at = i; } else PIA.at = -1; for (let k = 0; k < 8; k++) if (k !== PIA.at) PIA.hit[k] = max(0, PIA.hit[k] - dt * 4); }
      // the dance floor: every tile he comes to lights up and sings
      { const a = floor((st.x - DF.x0) / DF.s), b = floor((st.z - DF.z0) / DF.s), i = low && st.y < 1.5 && a >= 0 && b >= 0 && a < DF.n && b < DF.m ? b * DF.n + a : -1; if (i >= 0) { if (i !== tileAt) { tell('note', SCALE[(a + b * 2 + (tileN++ % 2)) % 8]); } TILE[i] = 1; } tileAt = i; for (let k = 0; k < TILE.length; k++) if (k !== i) TILE[k] = max(0, TILE[k] - dt * 0.45); }
      // the star lamp
      { const d = hypot(st.x - STAR.x, st.z - STAR.z), in_ = d < 5.4 && st.y > 15 && st.y < 26; if (in_ && !STAR.near) { STAR.near = true; STAR.on = STAR.on ? 0 : 1; collider.open('night', !STAR.on); tell('key');  } else if (d > 8) STAR.near = false; }
    }
    const moods = (st) => (KEY.play > 0 && hypot(st.x - MB.x, st.z - MB.z) < 30 ? 'dance' : st.x < -94 && st.z > -42 && st.z < -4 && st.y > 20 ? (sin(st.time) > 0 ? 'proud' : 'cap') : st.x < -36 && st.z > 61 && st.y < 24 ? 'sniff' : STAR.on && st.y > 40 ? 'stretch' : null); yield; // music makes him dance; at the mirror he sets his cap straight and is proud; in the tea garden he sniffs; up among the stars he stretches sleepily

    // ---------- looks ----------
    const SUN = [0.95, 1.1, 0.24];
    const DAY = { sun: SUN, dapple: 0, sunGain: 1.5, ambientGain: 1.05, reflectTop: [0.96, 0.94, 0.98, 0], reflectLow: [0.9, 0.74, 0.76, 0], sunColor: [0.44, 0.37, 0.25], ambientSky: [0.78, 0.78, 0.83], ambientGround: [0.82, 0.75, 0.76], fog: [1, 0.95, 0.96, 0], fogNear: 95, fogFar: 820, skyTop: [0.62, 0.72, 1, 0], skyMid: [1, 0.86, 0.88, 0], skyBottom: [0.86, 0.86, 0.7, 0] }; yield;
    const DARK2 = { dapple: 0, sunGain: 0.8, ambientGain: 0.56, reflectTop: [0.5, 0.3, 0.62, 0], reflectLow: [0.32, 0.18, 0.4, 0], sunColor: [0.19, 0.12, 0.23], ambientSky: [0.66, 0.42, 0.74], ambientGround: [0.64, 0.36, 0.56], fog: [0.30, 0.13, 0.31, 0], fogNear: 34, fogFar: 300, skyTop: [0.10, 0.04, 0.2, 0], skyMid: [0.24, 0.10, 0.32, 0], skyBottom: [0.18, 0.08, 0.26, 0] }; yield;
    const DEN = { dapple: 0, ambientGain: 0.66, sunColor: [0.2, 0.12, 0.14], ambientSky: [0.82, 0.58, 0.82], ambientGround: [0.76, 0.5, 0.7], fog: [0.72, 0.46, 0.66, 0], fogNear: 40, fogFar: 330 };
    const env = { ...DAY }, seen = { den: 0, last: null };
    function ambient(st) {
      const b = st.y < 11.5 && st.x > 75 && st.z < -14 ? 1 : 0, far = !seen.last || hypot(st.x - seen.last[0], st.y - seen.last[1], st.z - seen.last[2]) > 12, own = st === mine, want = own && STAR.on ? 1 : 0; seen.last = [st.x, st.y, st.z]; seen.den += (b - seen.den) * (far ? 1 : 0.06); night += (want - night) * (own && !far ? 0.03 : want === night ? 1 : own ? 0.03 : 1); if (abs(want - night) < 0.004) night = want;
      for (const q in DAY) { if (q === 'sun') continue; const d = DAY[q], n = seen.den * (1 - night); if (typeof d === 'number') { env[q] = MC.lerp(MC.lerp(d, DEN[q] ?? d, n), DARK2[q] ?? d, night); continue; } env[q] = d.map((v, i) => MC.lerp(MC.lerp(v, DEN[q] ? DEN[q][i] : v, n), DARK2[q] ? DARK2[q][i] : v, night)); } return env;
    }
    // soft shafts of light from the window
    for (const [a, b] of [[24, 45], [49, 70]]) { for (const [y0, y1] of [[32, 53], [57, 78]]) for (let q = 0; q < 5; q++) for (let n = 0; n < 6; n++) for (let l = 0; l < 5; l++) { const yy = y0 + ((q + 0.5) * (y1 - y0)) / 5, zz = (k) => a + ((b - a) * k) / 6, pt = (k, u) => [MC.lerp(119, 119 - yy * 0.9, u), MC.lerp(yy, 0.4, u), zz(k) - yy * 0.2 * u], br = (k, u) => { const v = sin((k / 6) * PI) * sin(((q + 0.5) / 5) * PI) * (1 - u) * MC.smooth(min(1, u * 5)); return [v, v * 0.82, v * 0.72, 1]; }; for (const [k, u] of [[n, l], [n + 1, l], [n + 1, l + 1], [n, l], [n + 1, l + 1], [n, l + 1]]) { const t = G.empty(); G.vert(t, pt(k, u / 5), [0, 1, 0], br(k, u / 5)); beams.add(t, null); } } yield; } yield;
    for (const [a, b] of [[24, 45], [49, 70]]) { for (const [y0, y1] of [[32, 53], [57, 78]]) { const pr = (z, y) => [119 - y * 0.9, 0.36, z - y * 0.2]; sunny.add(Q(G.empty(), pr(a, y0), pr(b, y0), pr(b, y1), pr(a, y1), [1, 0.88, 0.62, 1], [0, 1, 0])); } yield; } yield;

    // moving pieces, each a mesh of its own
    const mk = (g, tint = true) => up(MC.recolor(tint ? MC.tint(g, null) : g)), wheelTop = (r, n, cs) => { const g = G.empty(); for (let i = 0; i < n * 4; i++) { const a = (i / (n * 4)) * 2 * PI, b = ((i + 1) / (n * 4)) * 2 * PI, c = cs[floor(i / 4) % cs.length]; G.into(g, G.tri([0, 0, 0], [cos(b) * r, 0, sin(b) * r], [cos(a) * r, 0, sin(a) * r], c)); } for (let i = 0; i < g.n.length; i += 3) { g.n[i] = 0; g.n[i + 1] = 1; g.n[i + 2] = 0; } return g; }; yield;
    const move = {
      disc: (yield, 0) || mk(G.merge(wheelTop(MB.r, 12, [C.blush, C.white]), G.xf(G.torus(MB.r, 0.28, C.rose, 64, 8), M.t(0, 0.02, 0)), ...Array.from({ length: 12 }, (_, i) => { const a = ((i + 0.5) / 12) * 2 * PI; return G.xf(heart(1.1, 0.12, i % 2 ? C.rose : C.mint), M.mul(M.t(cos(a) * 11.6, 0.07, sin(a) * 11.6), M.ry(-a - PI / 2), M.rx(-PI / 2))); }), G.xf(G.cyl(2, 2.6, 3, C.rasp, 32), M.t(0, 1.5, 0)), G.xf(P.ballerina({ s: 1.25 }).gloss, M.t(0, 3, 0))), false),
      cup: (yield, 0) || mk(G.merge(MC.props.teacup({ r: CUP.r, h: CUP.h, color: C.pink, band: C.mint }).gloss, G.xf(G.sphere(1, '#fff3e4', 30, 12), M.mul(M.t(0, CUP.h - 0.42, 0), M.s(CUP.r * 0.93, 0.62, CUP.r * 0.93))), G.xf(G.sphere(0.5, C.white, 14, 10), M.mul(M.t(-1.1, CUP.h + 0.1, 0.9), M.s(1.2, 0.7, 1))), G.xf(G.sphere(0.5, C.blush, 14, 10), M.mul(M.t(0.9, CUP.h + 0.12, -0.7), M.s(1, 0.7, 1.2)))), false),
      sau: (yield, 0) || [C.pink, C.mint, C.orchid].map((c) => mk(G.merge(G.xf(wheelTop(7.7, 8, [C.white, lighter(c, 0.35)]), M.t(0, 0.5, 0)), G.lathe([[7.7, 0.5], [8.05, 0.52], [8.2, 0.36], [7.6, 0.05]], c, 48), G.xf(heart(1.7, 0.1, c), M.mul(M.t(0, 0.53, 0), M.rx(-PI / 2)))), false)),
      key: (yield, 0) || mk(G.merge(G.xf(G.cyl(0.55, 0.65, 5, C.white, 16), M.t(0, 2.6, 0)), G.xf(G.torus(1.7, 0.6, C.rasp, 28, 12), M.mul(M.t(-1.9, 6.4, 0), M.rx(PI / 2))), G.xf(G.torus(1.7, 0.6, C.rasp, 28, 12), M.mul(M.t(1.9, 6.4, 0), M.rx(PI / 2))))),
      flaps: (yield, 0) || FLAPS.map((f) => mk(G.merge(G.xf(G.box(6.7, 6.2, 0.35, C.white), M.t(0, -3.5, 0)), G.xf(G.box(5.7, 5.2, 0.42, lighter(f.c, 0.35)), M.t(0, -3.5, 0)), ...[-1, 1].map((d) => G.xf(heart(2.5, 0.16, f.c), M.mul(M.t(0, -3.4, d * 0.26), M.ry(d < 0 ? PI : 0))))))),
      lift: (yield, 0) || mk(G.merge(G.xf(G.box(LF.w, 0.5, LF.d, C.mint), M.t(0, -0.25, 0)), G.xf(G.box(LF.w - 1.6, 0.06, LF.d - 1.6, C.white), M.t(0, 0.02, 0)), G.xf(heart(2.6, 0.08, C.rose), M.mul(M.t(0, 0.08, 0), M.rx(-PI / 2))))),
      keys: (yield, 0) || [0, 1].map((k) => mk(G.merge(G.box(3.8, 1.1, 15, k ? '#ffe0ea' : C.white), G.xf(heart(1, 0.1, k ? C.rose : C.mintD), M.mul(M.t(0, 0.58, 4.6), M.rx(-PI / 2)))))),
      tiles: (yield, 0) || [C.rose, C.mint, C.orchid, C.pink].map((c) => mk(G.box(5.7, 0.3, 5.7, c), false)), lit: (yield, 0) || [C.rose, C.mintD, '#c98be0', '#ff9ac0'].map((c) => up(G.box(5.66, 0.34, 5.66, glow(c, 0.85)))),
      star: (yield, 0) || up(G.xf(G.extrude(G.star(3.4, 1.9), 1.7, glow('#fff0cf', 0.5), glow('#ffd9a8', 0.4)), M.ry(PI / 2))), road: up(starG),
    };
    yield; const built = yield* B.steps(R, up), mShade = up(shade), mSunny = up(sunny), mBeams = up(beams), mGlass = up(glassy), mPiles = R.light ? piles.map(([g, [mt, len, n]]) => ({ mesh: up(g), o: { gloss: 0.05, rim: 0.1, cast: false, fur: { only: true, mat: MC.MAT[mt], len, n } } })) : []; yield;
    const FLAT = { alpha: 0.1, cast: false, noShadow: true, gloss: 0, rim: 0 }, LIGHT = { add: true, cast: false, noShadow: true, gloss: 0, rim: 0 }, SHINE = { gloss: 0.45, shine: 45, rim: 0.3, mat: MC.MAT ? MC.MAT.PLASTIC : 0 }; yield; let last = null;
    function draw(r, t, st) {
      const e = r.cam ? r.cam.eye : [st.x, st.y + 3, st.z], dt = MC.clamp(t - (last ?? t), 0, 0.1), n = night, dist = (x, y, z) => hypot(x - e[0], y - e[1], z - e[2]); last = t; if (st !== mine) { for (const q of [spinner.box, ...spinner.sau]) q.a += q.w * dt; KEY.a += dt * 0.5; }
      built.draw(r); if (r.q > 1) for (const q of mPiles) { const c = q.mesh.ctr, f = MC.clamp((q.mesh.rad + 26 - dist(...c)) / 12, 0, 1); if (f > 0) { r.fade = f; r.draw(q.mesh, null, q.o); r.fade = 1; } }
      r.draw(mShade, null, FLAT); if (n < 0.95) { r.draw(mSunny, null, { ...LIGHT, alpha: 0.13 * (1 - n) }); r.draw(mBeams, null, { ...LIGHT, alpha: 0.05 * (1 - n) }); } r.draw(mGlass, null, { alpha: 0.12, cast: false, noShadow: true, gloss: 0.5, rim: 0.4 });
      r.draw(move.disc, M.mul(M.t(MB.x, MB.y + 0.03, MB.z), M.ry(-spinner.box.a)), SHINE); spinner.sau.forEach((q, i) => r.draw(move.sau[i], M.mul(M.t(q.x, 0.03, q.z), M.ry(-q.a)), { ...SHINE, cast: false })); r.draw(move.cup, M.mul(M.t(spinner.sau[0].x, 0.44, spinner.sau[0].z), M.ry(-spinner.sau[0].a)), SHINE); r.draw(move.key, M.mul(M.t(KEY.x, 1, KEY.z), M.ry(KEY.a)), SHINE); r.draw(move.lift, M.t(LF.x, LF.y, LF.z), SHINE); FLAPS.forEach((f, i) => r.draw(move.flaps[i], M.mul(f.at, M.t(0, 8.6, 0), M.rx(-1.5 * f.k)), SHINE));
      for (let i = 0; i < 8; i++) r.draw(move.keys[i % 2], M.t(PIA.x - 14 + i * 4, -0.2 - 0.16 * PIA.hit[i], PIA.z + 0.1), { ...SHINE, cast: false, flash: 0.35 * PIA.hit[i], flashColor: [1, 0.62, 0.78] });
      if (dist(96, 0, -34) < 130) for (let i = 0; i < TILE.length; i++) { const a = i % DF.n, b = floor(i / DF.n), x = DF.x0 + (a + 0.5) * DF.s, z = DF.z0 + (b + 0.5) * DF.s, k = TILE[i], c = (a + b * 3) % 4; r.draw(k > 0.03 ? move.lit[c] : move.tiles[c], M.t(x, 0.13, z), { gloss: 0.6, rim: 0.3, cast: false }); if (k > 0.03) { r.sprite(x, 0.9, z, 4.4 * k, [C.rose, C.mintD, '#c98be0', '#ff9ac0'][c], 0.4 * k, 0); if (k > 0.5) r.light(x, 2, z, 11, [C.rose, C.mintD, '#c98be0', '#ff9ac0'][c], 1.6 * k); } }
      // the star lamp, and the road it lights
      { const p = 0.5 + 0.5 * sin(t * 2.4), y = 25 + 0.25 * sin(t * 1.7); r.draw(move.star, M.mul(M.t(STAR.x, y, STAR.z), M.ry(t * 0.7), M.s(1 + 0.03 * p)), { gloss: 0.4, rim: 0.5, cast: false }); if (dist(STAR.x, 25, STAR.z) < 190) r.sprite(STAR.x - 1, y, STAR.z, 7 + p + 5 * n, '#ffe3b0', 0.26 + 0.2 * n, 0); r.light(STAR.x - 2, y, STAR.z, 26 + 16 * n, '#ffdca0', 1 + 1.4 * n); }
      if (n > 0.02) { r.draw(move.road, null, { alpha: 0.86 * n, cast: false, noShadow: true, gloss: 0.3, rim: 0.4 }); let left = 3; for (let i = 0; i < starDots.length; i++) { const q = starDots[i], d = dist(q[0], q[1], q[2]); if (d > 150) continue; r.sprite(q[0], q[1] + 0.3, q[2], (q[4] ? 1.7 : 1.1) * (0.85 + 0.25 * sin(t * 2.2 + i * 1.7)), '#ffe9c0', 0.42 * n, 0); if (q[4] && left && hypot(q[0] - st.x, q[1] - st.y, q[2] - st.z) < 13) { left--; r.light(q[0], q[1] + 1, q[2], 12, '#ffe3b8', 1.3 * n); } }
        for (let i = 0; i < 70; i++) { const x = -112 + ((i * 53.7) % 224), z = -88 + ((i * 31.3) % 176), y = 88 + (i % 5); r.sprite(x, y, z, 0.5 + 0.35 * (i % 3), '#fff2d8', n * (0.45 + 0.4 * sin(t * 1.4 + i * 2.1)), i % 4 ? 0 : 1); } }
      // snow in the globe: a few flakes always, a flurry when he is inside
      if (dist(SG.x, 8, SG.z) < 90) { const near = hypot(st.x - SG.x, st.z - SG.z) < 11 && st.y < 12, m = near ? 46 : 14; for (let i = 0; i < m; i++) { const a = i * 2.4 + t * (near ? 0.9 : 0.2), rr = 2 + ((i * 3.7) % 7), y = 16 - ((i * 2.9 + t * (near ? 3.6 : 1.3)) % 13); r.sprite(SG.x + cos(a) * rr * (y > 13 ? 0.6 : 1), y, SG.z + sin(a) * rr * (y > 13 ? 0.6 : 1), 0.17 + (i % 3) * 0.05, '#ffffff', 0.9, 0); } }
      if (KEY.play > 0) for (let i = 0; i < 12; i++) { const k = (t * 0.45 + i / 12) % 1, a = i * 2.1 + t; r.sprite(MB.x + cos(a) * (6 + 6 * k), 4 + k * 16, MB.z + sin(a) * (6 + 6 * k), 0.5, i % 2 ? '#ffc2dc' : '#c9f5e6', 0.9 * sin(k * PI), i % 3 ? 0 : 1, t); }
      // tiny lights adrift in the air, wherever he goes
      for (let i = 0; i < 30; i++) { const W = 64, px = i * 41.3, pz = i * 27.9, x = st.x + ((((px + t * 0.35 * (1 + (i % 3)) - st.x) % W) + W) % W) - W / 2, z = st.z + ((((pz - t * 0.3 - st.z) % W) + W) % W) - W / 2, y = max(0, st.y - 4) + 1.2 + ((i * 7.7) % 17) + sin(t * 0.6 + i * 1.9) * 0.9, d = hypot(x - st.x, z - st.z), f = MC.smooth((W / 2 - d) / 9) * (0.35 + 0.65 * Math.pow(0.5 + 0.5 * sin(t * 1.3 + i * 2.3), 2)); if (f > 0.02 && abs(x) < 118 && abs(z) < 93) r.sprite(x, y, z, i % 5 === 0 ? 0.32 : 0.15, ['#fff3d8', '#ffffff', '#ffd3e4', '#d6f7ec'][i % 4], f * (i % 5 === 0 ? 0.5 : 0.8), 0); }
      for (const q of lamps) { const d = hypot(q.x - st.x, q.y - st.y, q.z - st.z), rg = 8 + q.r * 2.6, k = 1 + 0.7 * n; if (d < rg + 24) r.light(q.x, q.y, q.z, rg, q.c, 1.2 * k, 0.95 + 0.05 * sin(t * 2.6 + q.x)); const g = dist(q.x, q.y, q.z); if (q.a && g < 75 && g > q.r * 0.6) r.sprite(q.x, q.y, q.z, q.r, q.c, q.a * k * MC.clamp((75 - g) / 20, 0, 1), 0); }
      for (const u of updrafts) { const cx = (u.min[0] + u.max[0]) / 2, cz = (u.min[2] + u.max[2]) / 2; if (hypot(cx - e[0], cz - e[2]) > 90) continue; const h = u.max[1] - u.min[1], w = (u.max[0] - u.min[0]) * 0.42; for (let i = 0; i < 16; i++) { const k = (i / 16 + (t * u.speed * 0.5) / h) % 1, a = i * 2.4 + k * 5; r.sprite(cx + cos(a) * w, u.min[1] + k * h, cz + sin(a) * w, 0.2 + 0.25 * sin(k * PI), u.color, 0.75 * sin(k * PI), i % 3 ? 0 : 2); } }
    }
    return {
      name: MC.ROOMS[ID].name, env, collider, spawn: { x: 0, y: 0, z: 62, h: 0 }, crumbs, areas, updrafts, climbs, gates, killY: -20, ambient, draw, tick, moods, NIGHT: DARK2, lifts: [{ x: LF.x, z: LF.z, w: LF.w / 2, d: LF.d / 2, stops: DH.f }],
      dispose(r) { built.free(r); for (const m of [...mPiles.map((q) => q.mesh), mShade, mSunny, mBeams, mGlass, ...Object.values(move).flat()]) if (m) r.free(m); },
      info: { tris: built.tris, calls: built.calls, list: built.list, stats },
      dbg: { FLAPS, starRoad: [road, road2], slideG, slideB, curl, STAR, spinner },
    };
  }
})();
