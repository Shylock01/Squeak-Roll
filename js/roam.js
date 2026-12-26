// roam.js: Free Roam. "The Big Bedroom": a sunny kid's room turned into a skate park for a mouse.
//   roam = MC.createRoam(renderer)  -> see CONTRACT2.md. Works with a fake renderer in Node:
//   { mesh: () => ({ rad: 1, ctr: [0, 0, 0] }), sign: () => ({}), free() {} }
// Axes: x -120 (window wall) .. 120 (bed wall), z -95 (desk wall) .. 95 (door wall), floor y 0, ceiling 96, under the floor -14.
// Districts: plaza, bed, desk, castle, music, pool, bricks, laundry, high shelves, underboards, inside the wall.
(function () {
  const MC = globalThis.MC, { M, G, V } = MC, at = MC.at, { sin, cos, abs, min, max, PI, floor, hypot, atan2 } = Math;
  MC.ROAM = { id: 'bedroom', name: 'The Big Bedroom', blurb: 'A whole room to explore. Win keys in the races to open its gates!', crumbs: 25, theme: 'room' };
  (MC.ROOMS = MC.ROOMS || {}).bedroom = Object.assign(MC.ROAM, { create: (R) => MC.createRoam(R), steps: (R) => roamSteps(R, (g) => R.later(g)) });
  const YU = -14, HI = 96, RX = 120, RZ = 95; // under-floor level, ceiling, half room
  const C = {
    red: '#ff4a5c', pink: '#ff7ab8', orange: '#ff8f2e', yellow: '#ffd13b', lime: '#8fdc3c', green: '#35c274', teal: '#22c9b8', sky: '#4ac3ff', blue: '#3a84ff', violet: '#8a5cff', lilac: '#c49bff',
    white: '#ffffff', cream: '#fff4dc', wood: '#eeb066', woodD: '#d98f45', woodL: '#ffd195', navy: '#3b4a8c', dark: '#5a4468', mint: '#a6efd2', peach: '#ffc3a0',
  };
  const CANDY = [C.red, C.orange, C.yellow, C.green, C.sky, C.blue, C.violet, C.pink];
  const glow = (c, g = 0.8) => { c = MC.col(c); return [c[0], c[1], c[2], g]; };
  const WARM = glow('#ffd873', 0.95);
  const lighter = (c, k = 0.25) => MC.mix(c, '#ffffff', k), darker = (c, k = 0.2) => MC.mix(c, '#4a2a5a', k);

  // floor openings: x edges sit on plank seams (every 6)
  const VENT = { x0: -66, x1: -36, z0: -36, z1: -29 }, BOARD = { x0: 24, x1: 48, z0: 48.6, z1: 54.6 }, TUBE = { x0: 96, x1: 102, z0: 53, z1: 67.5 };

  // Built in small steps (every yield), so that a room can be made ready while something else is on the screen. up: uploads a shape
  MC.createRoam = (R) => MC.atOnce(roamSteps(R, (g) => R.mesh(g)));
  function* roamSteps(R, up) {
    if (MC.palette) MC.palette('bedroom');
    const collider = new MC.Collider(3), B = new MC.Builder({ collider, chunk: 1e6 }), P = MC.props || {}, rnd = MC.rng(7);
    const crumbs = [], crumbWish = [], updrafts = [], lamps = [], bridges = [], shade = new MC.Buf(3000), sunny = new MC.Buf(600), beams = new MC.Buf(200), glassy = new MC.Buf(600), stats = {};
    // a big coloured gate: heading h is the way he rides through it, w x h is the opening. It opens when he touches it with the key.
    const gates = [];
    function gate(id, x, y, z, h, w = 10, tall = 9) {
      const m = M.mul(M.t(x, y, z), M.ry(-h)), kind = { type: 'gate', gate: id }; collider.add(G.xf(G.box(w, tall, 0.7, '#ffffff'), M.t(0, tall / 2, 0)), m, kind);
      for (const s of [1, -1]) collider.add(G.xf(G.box(1.5, tall + 1.5, 1.7, '#ffffff'), M.t(s * (w / 2 + 0.75), (tall + 1.5) / 2, 0)), m); collider.add(G.xf(G.box(w + 3, 1.7, 1.7, '#ffffff'), M.t(0, tall + 0.85, 0)), m);
      gates.push({ id, x, y, z, h, w, tall, m, k: 0, open: false });
    }
    const piles = []; let slideFr, skyFr, climbFr;
    let layer = "m", trainPath = null, wallLight = [];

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
      for (const h of [VENT, BOARD, TUBE]) if (x0 < h.x1 && x1 > h.x0 && z0 < h.z1 && z1 > h.z0) {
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
      sweep(fr, (f, i) => { const h = (f.w || w) / 2, e = 0.35, c = typeof color === 'function' ? color(i) : color; return [[-h, 0, -0.35, 0, 0, 1, c], [-0.35, 0.0, 0.35, 0.0, 0, 1, (i >> 1) % 3 === 1 ? c : ln], [0.35, 0, h, 0, 0, 1, c], [-h, 0, -h, lip, 1, 0, lipColor], [h, 0, h, lip, -1, 0, lipColor], [-h, lip, -h - e, lip, 0, 1, lipColor], [h, lip, h + e, lip, 0, 1, lipColor], [-h - e, lip, -h - e, -thick, -1, 0, lipColor], [h + e, lip, h + e, -thick, 1, 0, lipColor], [-h - e, -thick, h + e, -thick, 0, -1, lipColor]]; }, fin, { kind });
      for (const s of [-1, 1]) { const P = fr.map((f) => { const d = s * ((f.w || w) / 2 + 0.175); return [0, 1, 2].map((k) => f.p[k] + f.R[k] * d + f.U[k] * lip); }), n = P.length - 1, r = 0.3, c = lighter(lipColor, 0.1); if (n < 2) continue; add(fin, G.tube(P, r, c, 8), null, { solid: false }); if (!closed) for (const q of [P[0], P[n]]) add(fin, G.sphere(r, c, 8, 6), M.t(...q), { solid: false }); } // the lips are round like piping
      if (post) { let next = 8; for (const f of fr) if (f.s > next && f.s < fr[fr.length - 1].s - 5) { next = f.s + (o.every || 17); const y0 = post(f); if (y0 === null || f.p[1] - y0 < 1.6) continue; const c = CANDY[(f.s * 7) & 7]; cyl(f.p[0], y0, f.p[2], 0.75, f.p[1] - y0 - thick, c, { seg: 10, fin: 'gloss', caps: false }); cyl(f.p[0], y0, f.p[2], 1.7, 0.6, darker(c, 0.1), { seg: 12, fin: 'gloss', top: 1.2 }); } }
      if (o.hang) { let next = 6; for (const f of fr) if (f.s > next) { next = f.s + 24; for (const d of [-1, 1]) line([f.p[0] + f.R[0] * d * (w / 2 + 0.2), f.p[1] + 0.3, f.p[2] + f.R[2] * d * (w / 2 + 0.2)], [f.p[0], HI, f.p[2]], 0.07, C.cream, { seg: 3, layer: 'h', cast: false }); } }
      return fr;
    }
    // rope bridge of lolly sticks: sagging between two points
    function stickBridge(a, b, { w = 3.4, sag = 4, bow = 0, colors = CANDY, lights = true } = {}) {
      const n = 9, L = hypot(b[0] - a[0], b[2] - a[2]), sx = (b[2] - a[2]) / L, sz = -(b[0] - a[0]) / L, pts = []; for (let i = 0; i <= n; i++) { const t = i / n, q = 4 * t * (1 - t); pts.push([MC.lerp(a[0], b[0], t) + sx * bow * q, MC.lerp(a[1], b[1], t) - sag * q, MC.lerp(a[2], b[2], t) + sz * bow * q]); }
      const fr = path(pts, 1.25), g = G.empty();
      for (let i = 0; i < fr.length - 1; i++) { const f = fr[i], e = fr[i + 1], c = [0, 1, 2].map((k) => (f.p[k] + e.p[k]) / 2), hw = w / 2 + 0.25 + (i % 3) * 0.12, hl = V.len(V.sub(e.p, f.p)) * 0.43, cl = colors[i % colors.length], q = (d, l, y) => [0, 1, 2].map((k) => c[k] + f.R[k] * d + f.T[k] * l + f.U[k] * y); Q(g, q(-hw, -hl, 0), q(hw, -hl, 0), q(hw, hl, 0), q(-hw, hl, 0), cl, [0, 1, 0]); for (const s of [-1, 1]) Q(g, q(-hw, s * hl, 0), q(hw, s * hl, 0), q(hw, s * hl, -0.2), q(-hw, s * hl, -0.2), darker(cl, 0.2), V.mul(f.T, s)); }
      add('matte', g, null, { solid: false }); const cg = G.empty(); for (let i = 0; i < fr.length - 1; i++) { const f = fr[i], e = fr[i + 1], q = (v, d) => [0, 1, 2].map((k) => v.p[k] + v.R[k] * d); Q(cg, q(f, -w / 2), q(f, w / 2), q(e, w / 2), q(e, -w / 2), C.white); } for (let i = 3; i < fr.length - 2; i++) for (const s of [-1, 1]) { const f = fr[i], e = fr[i + 1], q = (v, h) => [v.p[0] + v.R[0] * s * (w / 2 + 0.3), v.p[1] + h, v.p[2] + v.R[2] * s * (w / 2 + 0.3)]; Q(cg, q(f, -0.2), q(e, -0.2), q(e, 1.6), q(f, 1.6), C.white); } collider.add(cg); bridges.push(fr);
      for (const s of [-1, 1]) { const rope = [], bulbs = []; for (let i = 0; i < fr.length; i += 3) { const f = fr[i], p = [0, 1, 2].map((k) => f.p[k] + f.R[k] * s * (w / 2 + 0.3)); rope.push([p[0], p[1] + 1.5 + 0.35 * cos(i * 2.1), p[2]]); if (i % 6 === 0) line([p[0], p[1] - 0.2, p[2]], [p[0], p[1] + 1.7, p[2]], 0.07, C.cream, { seg: 3 }); if (lights && i % 6 === 3) bulbs.push([p[0], p[1] + 1.05, p[2]]); } add('matte', G.tube(rope, 0.1, C.cream, 3), null, { solid: false }); bulbs.forEach((p, i) => bulb(p, CANDY[(i * 3) & 7], 0.28)); }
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
    // solid wedge: low end towards +Z before turning
    function wedge(x, y, z, ry, w, l, h, color, o = {}) { const g = G.empty(), a = w / 2, b = l / 2, s = o.side || darker(MC.col(Array.isArray(color) && typeof color[0] !== 'number' ? color[0] : color), 0.12), cs = Array.isArray(color) && typeof color[0] !== 'number' ? color : [color], n = cs.length > 1 ? 6 : 1; for (let i = 0; i < n; i++) { const p = (t) => [b - l * t, h * t], [z0, y0] = p(i / n), [z1, y1] = p((i + 1) / n); Q(g, [-a, y0, z0], [a, y0, z0], [a, y1, z1], [-a, y1, z1], cs[i % cs.length], [0, 1, 0]); } Q(g, [-a, 0, -b], [a, 0, -b], [a, h, -b], [-a, h, -b], s, [0, 0, -1]); for (const k of [-1, 1]) G.into(g, k > 0 ? G.tri([a, 0, b], [a, 0, -b], [a, h, -b], s) : G.tri([-a, 0, -b], [-a, 0, b], [-a, h, -b], s)); add(o.fin || 'matte', g, at(x, y, z, ry), o);
      if (o.trim !== false) { const e = G.empty(), k = min(0.42, h * 0.12), c = o.trimColor || lighter(s, 0.15); for (const q of [-1, 1]) { G.into(e, G.capsuleLine([q * a, k * 0.4, b - k], [q * a, h - k * 0.45, -b + k * 0.5], k, c)); G.into(e, G.capsuleLine([q * a, h - k * 0.45, -b + k * 0.5], [q * a, k * 0.5, -b + k * 0.5], k, c)); } G.into(e, G.capsuleLine([-a, h - k, -b + k * 0.4], [a, h - k, -b + k * 0.4], k, c)); add('gloss', e, at(x, y, z, ry), { ...o, solid: false, mat: 0 }); } } // fat round piping along every edge
    // smooth hill: height function over a rectangle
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
    // coloured masking tape on the floor: points [x,z]...
    function tape(pts, w, color, o = {}) { const g = G.empty(), ty = o.y ?? (o.dash ? 0.13 : 0.09); for (let i = 0; i < pts.length - 1; i++) { const [a, b] = pts[i], [c, d] = pts[i + 1], l = hypot(c - a, d - b), nx = (-(d - b) / l) * w / 2, nz = ((c - a) / l) * w / 2, e = o.dash || l, m = max(1, floor(l / (e * (o.dash ? 1.8 : 1)))); for (let k = 0; k < m; k++) { const t0 = o.dash ? k / m : 0, t1 = o.dash ? t0 + 0.55 / m : 1, x0 = MC.lerp(a, c, t0), z0 = MC.lerp(b, d, t0), x1 = MC.lerp(a, c, t1), z1 = MC.lerp(b, d, t1); Q(g, [x0 - nx, ty, z0 - nz], [x0 + nx, ty, z0 + nz], [x1 + nx, ty, z1 + nz], [x1 - nx, ty, z1 - nz], color, [0, 1, 0]); } } add('matte', g, null, { solid: false, cast: false }); }

    const quads = (y, x0, z0, x1, z1, c, face = [0, 1, 0]) => Q(G.empty(), [x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], c, face);
    // a little creature: egg body, big ears, dot eyes
    function mouseling(x, y, z, h, s, fur, cloth) { const m = at(x, y, z, -h, s), g = G.empty(), b = (r, sx, sy, sz, px, py, pz, c, q = 10) => G.into(g, G.xf(G.sphere(r, c, q, q - 3), M.mul(M.t(px, py, pz), M.s(sx, sy, sz)))); b(0.55, 1, 1.15, 0.95, 0, 0.6, 0, cloth || fur); b(0.48, 1.05, 0.95, 1, 0, 1.45, -0.05, fur); b(0.12, 1, 1, 1, 0, 1.4, -0.56, '#ff7a9a', 6); for (const k of [-1, 1]) { b(0.33, 1, 1, 0.35, k * 0.42, 1.88, 0.06, fur, 8); b(0.21, 1, 1, 0.35, k * 0.42, 1.88, -0.03, '#ffb3c8', 6); b(0.085, 1, 1.3, 0.6, k * 0.2, 1.55, -0.47, '#2d2340', 6); b(0.15, 1, 1, 1, k * 0.5, 0.85, -0.25, fur, 6); } G.into(g, G.tube([[0, 0.25, 0.5], [0.25, 0.2, 0.95], [0.1, 0.45, 1.3]], 0.06, '#ffb3c8', 4)); add('matte', g, m, { solid: false }); collider.add(G.xf(G.cyl(0.5, 0.55, 1.8, C.white, 6), M.t(0, 0.9, 0)), m); }
    function dustBunny(x, y, z, h, s, c = '#b9a9d8') { const g = G.empty(), b = (r, sx, sy, sz, px, py, pz, cc, q = 9) => G.into(g, G.xf(G.sphere(r, cc, q, q - 2), M.mul(M.t(px, py, pz), M.s(sx, sy, sz)))); b(1, 1.1, 0.85, 1.05, 0, 0.8, 0, c, 12); for (let i = 0; i < 7; i++) b(0.42, 1, 1, 1, cos(i * 0.9) * 0.85, 0.5 + 0.35 * (i % 3), sin(i * 0.9) * 0.8, lighter(c, 0.15 + 0.1 * (i % 2)), 7); for (const k of [-1, 1]) { b(0.24, 0.8, 2.1, 0.6, k * 0.36, 1.95, 0.05, c, 7); b(0.13, 0.8, 1, 0.5, k * 0.28, 1.02, -0.98, '#35284a', 6); } b(0.09, 1, 1, 1, 0, 0.82, -1.05, '#ff8fb0', 5); add('matte', g, at(x, y, z, -h, s), { solid: false }); collider.add(G.xf(G.sphere(1, C.white, 8, 5), M.t(0, 0.8, 0)), at(x, y, z, 0, s), 'bounce'); }

    // ================= THE ROOM =================
    layer = 'sh';
    yield* (function* shell() {
      const holes = [VENT, BOARD, TUBE], hole = holes.map((h) => [h.x0 + RX, h.z0 + RZ, h.x1 + RX, h.z1 + RZ]);
      panel([-RX, -0.42, -RZ], [1, 0, 0], [0, 0, 1], 240, 190, [0, 1, 0], '#8a5a63', { holes: hole, step: 240, solid: false }); yield;
      const col = G.empty(), cs = ['#ffcf8f', '#fbc27e', '#ffd9a0', '#f8ba74', '#ffcb88'];
      for (let i = 0; i < 40; i++) { // boards, each its own shade
        const x0 = -RX + i * 6, cut = [-RZ, RZ]; for (let z = -RZ - 20 + ((i * 17) % 38); z < RZ; z += 38) if (z > -RZ) cut.push(z); const h = holes.filter((q) => q.x0 <= x0 && q.x1 > x0); for (const q of h) cut.push(q.z0, q.z1); cut.sort((a, b) => a - b); const g = G.empty();
        for (let k = 0; k < cut.length - 1; k++) { const a = cut[k], b = cut[k + 1], m = (a + b) / 2; if (b - a < 0.05 || h.some((q) => m > q.z0 && m < q.z1)) continue; const e = 0.34, y0 = -0.34, c = cs[(i * 7 + k * 3) % 5], c2 = MC.mix(c, '#c9764f', 0.55), X0 = x0 + 0.02, X1 = x0 + 5.98, A = a + 0.02, Z1 = b - 0.02, up = [0, 1, 0]; G.into(g, quads(0, X0 + e, A + e, X1 - e, Z1 - e, c)); // a thick plank with softly rounded edges
          for (const [p, q, r, s, n] of [[[X0 + e, 0, A + e], [X0 + e, 0, Z1 - e], [X0, y0, Z1], [X0, y0, A], [-1, 0, 0]], [[X1 - e, 0, Z1 - e], [X1 - e, 0, A + e], [X1, y0, A], [X1, y0, Z1], [1, 0, 0]], [[X1 - e, 0, A + e], [X0 + e, 0, A + e], [X0, y0, A], [X1, y0, A], [0, 0, -1]], [[X0 + e, 0, Z1 - e], [X1 - e, 0, Z1 - e], [X1, y0, Z1], [X0, y0, Z1], [0, 0, 1]]]) for (const w of [0, 1, 2, 0, 2, 3]) G.vert(g, [p, q, r, s][w], w < 2 ? up : n, w < 2 ? c : c2); }
        add('gloss', g, null, { solid: false, mat: 'FLOOR' });
       yield; } yield;
      const X = [], Z = []; for (let i = 0; i <= 20; i++) { X.push(-RX + i * 12); yield; } for (let i = 0; i <= 16; i++) { Z.push(-RZ + (i * 190) / 16); yield; } for (const h of holes) { X.push(h.x0, h.x1); Z.push(h.z0, h.z1);  yield; } X.sort((a, b) => a - b); Z.sort((a, b) => a - b); yield;
      for (let i = 0; i < X.length - 1; i++) { for (let j = 0; j < Z.length - 1; j++) { const a = (X[i] + X[i + 1]) / 2, b = (Z[j] + Z[j + 1]) / 2; if (X[i + 1] - X[i] < 0.01 || Z[j + 1] - Z[j] < 0.01 || holes.some((h) => a > h.x0 && a < h.x1 && b > h.z0 && b < h.z1)) continue; G.into(col, quads(0, X[i], Z[j], X[i + 1], Z[j + 1], C.white)); } yield; } yield;
      collider.add(col); yield;
      // walls: striped wainscot below, sky blue with painted clouds above
      const low = (a, b, i) => (i % 2 ? '#fff0c9' : '#ffe2a6'), up = (a, b) => MC.mix(floor(a / 12) % 2 ? '#a4e8f6' : '#b8f0fa', '#74cdf0', min(1, b / 66));
      const walls = [[[-RX, 0, -RZ], [1, 0, 0], 240, [0, 0, 1], [[138, 0, 144, 6], [54, 29, 61, 36], [167, 48, 175, 56]]], [[RX, 0, -RZ], [0, 0, 1], 190, [-1, 0, 0], []], [[-RX, 0, -RZ], [0, 0, 1], 190, [1, 0, 0], [[55, 31, 115, 77]]], [[-RX, 0, RZ], [1, 0, 0], 240, [0, 0, -1], [[106, 0, 138, 80]]]];
      for (const [o, u, L, face, hs] of walls) {
        panel(o, u, [0, 1, 0], L, 26, face, low, { mat: 'PAINTV', step: 6, stepV: 13, holes: hs.filter((h) => h[1] < 26) });
        panel([o[0], 26, o[2]], u, [0, 1, 0], L, HI - 26, face, up, { pal: false, step: 12, stepV: 14, holes: hs.map((h) => [h[0], h[1] - 26, h[2], h[3] - 26]) });
        const bar = (a, b, y0, y1, d, c) => { const p = (s, q) => o[0] * abs(u[2]) * 1 + (abs(u[0]) ? o[0] + s : 0) + face[0] * q, r = (s, q) => o[2] * abs(u[0]) + (abs(u[2]) ? o[2] + s : 0) + face[2] * q; box(min(p(a, 0), p(b, d)), y0, min(r(a, 0), r(b, d)), max(p(a, 0), p(b, d)), y1, max(r(a, 0), r(b, d)), c, { r: 0.2, fin: 'gloss' }); };
        const cutBar = (y0, y1, d, c) => { let s = 0; for (const h of [...hs.filter((q) => q[1] < y1 && q[3] > y0)].sort((a, b) => a[0] - b[0])) { bar(s, h[0] - (h[2] - h[0] > 20 ? 3 : 1), y0, y1, d, c); s = h[2] + (h[2] - h[0] > 20 ? 3 : 1); } bar(s, L, y0, y1, d, c); };
        // the lower wall is a row of plump boards
        for (let s = 0; s < L - 0.1; s += 6) { if (hs.some((h) => h[1] < 24 && s + 6 > h[0] - 0.5 && s < h[2] + 0.5)) continue; const x = abs(u[0]) ? o[0] + s + 3 : o[0] + face[0] * 0.1, z = abs(u[2]) ? o[2] + s + 3 : o[2] + face[2] * 0.1; add('gloss', G.box(abs(u[0]) ? 5.9 : 0.9, 20.7, abs(u[2]) ? 5.9 : 0.9, (s / 6) % 2 ? '#fff8e4' : '#ffe8b4', 0.4), M.t(x, 15.1, z), { solid: false, cast: false, mat: 'PAINT' }); }
        // raised panels along the lower wall
        const trimBar = (a, b, y0, y1, d, c) => { const m = (a + b) / 2, w = b - a, x = abs(u[0]) ? o[0] + m : o[0] + face[0] * d / 2, z = abs(u[2]) ? o[2] + m : o[2] + face[2] * d / 2; add('gloss', bev(abs(u[0]) ? w : d, y1 - y0, abs(u[2]) ? w : d, 0.12, c), M.t(x, (y0 + y1) / 2, z), { solid: false, cast: false, mat: 'PAINT' }); };
        cutBar(0, 4, 0.7, '#ffffff'); cutBar(4, 4.7, 0.45, '#ffffff'); cutBar(25.4, 27, 0.33, '#ff8fb8'); /* too thin to walk on */ cutBar(92, 96, 1.6, '#ffffff');
        const n = floor(L / 40); for (let i = 0; i < n; i++) { const s = 18 + i * 40 + ((i * 13) % 9), y = 66 + ((i * 11) % 16), k = 4 + ((i * 7) % 3); if (hs.some((h) => s > h[0] - 14 && s < h[2] + 14 && y < h[3] + 8)) continue; { const g = G.empty(); for (const [dx, dy, r] of [[-1.75, -0.22, 0.62], [-0.85, 0.12, 0.92], [0.25, 0.42, 1.15], [1.3, 0.02, 0.88], [2.05, -0.28, 0.55], [0.1, -0.35, 0.8]]) G.into(g, G.xf(G.sphere(1, '#ffffff', 16, 10), M.mul(M.t(u[0] * dx * k * 1.25 + face[0] * 0.2, dy * k * 1.25, u[2] * dx * k * 1.25 + face[2] * 0.2), M.s((abs(u[0]) ? 1 : 0.42) * r * k * 1.25, r * k * 1.1, (abs(u[2]) ? 1 : 0.42) * r * k * 1.25)))); add('matte', g, M.t(o[0] + u[0] * s, y, o[2] + u[2] * s), { solid: false, mat: 'FELT' }); } }
       yield; } yield;
      panel([-RX, HI, -RZ], [1, 0, 0], [0, 0, 1], 240, 190, [0, -1, 0], '#fbf4ff', { step: 40 }); yield;
      for (let i = 0; i < 26; i++) { add('matte', G.xf(G.extrude(G.star(1.8 + (i % 3) * 0.7, 0.85 + (i % 3) * 0.3), 0.2, glow('#fff3a0', 0.7)), M.rx(PI / 2)), at(-108 + rnd() * 216, HI - 0.2, -84 + rnd() * 168, rnd() * 6), { solid: false }); yield; } yield;

      // plump clouds hanging from the ceiling on strings, with little golden stars
      for (const [x, z, k, a] of [[-92, 48, 6.4, 0.3], [-52, -58, 5.6, -0.4], [-34, 22, 7.2, 0.1], [2, -30, 5.2, 0.6], [30, 64, 6, -0.2], [44, -62, 6.8, 0.2], [70, 6, 6.2, -0.5], [-6, 72, 4.8, 0.4]]) {
        const g = G.empty(), y = 84 - (k % 1.7) * 3; for (const [dx, dy, dz, r] of [[-1.7, -0.2, 0, 0.66], [-0.85, 0.12, 0.25, 0.95], [0.15, 0.42, -0.1, 1.2], [1.1, 0.05, 0.2, 0.92], [1.85, -0.22, -0.05, 0.6], [0.1, -0.2, 0.7, 0.8], [-0.4, -0.12, -0.7, 0.78]]) G.into(g, G.xf(G.sphere(1, (x, y) => [1, 1, 1, 0.30 + 0.22 * max(0, y)], 18, 12), M.mul(M.t(dx * k, dy * k, dz * k), M.s(r * k, r * k * 0.86, r * k * 0.9))));
        add('matte', g, at(x, y, z, a), { solid: false, cast: false, mat: 'FELT' }); add('matte', G.cyl(0.09, 0.09, HI - y, '#fff3d0', 5, false), M.t(x, (HI + y) / 2, z), { solid: false, cast: false });
        for (const [s, d] of [[-1.3, 5], [1.45, 7.5]]) { add('matte', G.cyl(0.07, 0.07, d + k * 0.3, '#fff3d0', 5, false), M.mul(M.t(x, y, z), M.ry(a), M.t(s * k, -(d + k * 0.3) / 2, 0)), { solid: false, cast: false }); add('gloss', G.extrude(G.star(1.7, 0.95), 0.9, glow('#ffd84a', 0.35)), M.mul(M.t(x, y, z), M.ry(a), M.t(s * k, -d - k * 0.3 - 1.2, 0)), { solid: false, cast: false }); }
       yield; } yield;
      // the big window, and a sunny day outside
      for (const [z0, z1, y0, y1] of [[-42.5, -39.5, 30, 79.5], [19.5, 22.5, 30, 79.5], [-42.5, 22.5, 76.5, 79.5], [-11.2, -8.8, 31, 77], [-40, 20, 53, 54.8]]) box(-121.6, y0, z0, -118.8, y1, z1, C.white, { fin: 'gloss' }); yield;
      const lit = (c) => glow(c, 0.55); add('matte', G.sphere(1, lit('#7ed957'), 18, 8), M.mul(M.t(-265, -62, -60), M.s(70, 84, 120)), { solid: false, pal: false }); add('matte', G.sphere(1, lit('#5fc77a'), 18, 8), M.mul(M.t(-255, -70, 90), M.s(60, 82, 100)), { solid: false, pal: false }); add('matte', G.sphere(1, lit('#a4e36a'), 16, 8), M.mul(M.t(-215, -60, 5), M.s(40, 70, 60)), { solid: false, pal: false }); yield;
      for (const [y, z, k] of [[66, -52, 9], [84, 8, 8], [58, 30, 6], [96, -90, 11], [104, 70, 10], [78, -20, 5]]) for (const [a, b, r] of [[-1.1, 0, 0.8], [0, 0.3, 1.15], [1.1, 0, 0.85]]) add('matte', G.sphere(k * r, [1, 1, 1, 0.75], 10, 7), M.t(-235, y + b * k, z + a * k), { solid: false }); yield;
      for (const [z, k, c] of [[-34, 1, '#ff8a6a'], [44, 0.8, '#ffc14a']]) { add('matte', G.box(18 * k, 20 * k, 18 * k, lit('#fff0d8')), M.t(-196, 10, z), { solid: false }); add('matte', G.cyl(0, 15 * k, 11 * k, lit(c), 4), M.mul(M.t(-196, 10 + 15 * k, z), M.ry(PI / 4)), { solid: false }); } yield;
      for (const z of [-25, 5]) for (const y of [42, 66]) glassy.add(Q(G.empty(), [-120.2, y - 11, z - 13.5], [-120.2, y - 11, z + 13.5], [-120.2, y + 10.5, z + 13.5], [-120.2, y + 10.5, z - 13.5], '#e8fbff', [1, 0, 0])); yield;
      collider.add(Q(G.empty(), [-120.3, 28, -44], [-120.3, 28, 24], [-120.3, 80, 24], [-120.3, 80, -44], C.white)); yield;

      // the door stands open; the hallway beyond ends in a cosy landing
      for (const [x0, x1, y0, y1] of [[-17.5, -14, 0, 83.5], [18, 21.5, 0, 83.5], [-17.5, 21.5, 80, 84]]) box(x0, y0, 93.8, x1, y1, 97, C.white, { fin: 'gloss' }); yield;
      const wall = glow('#ffc2a8', 0.55); panel([-24, 0, 95], [1, 0, 0], [0, 0, 1], 60, 36, [0, 1, 0], (a, b, i, j) => ((i + j) % 2 ? '#c9a2ff' : '#d9bcff'), { step: 6 }); yield;
      panel([-24, 0, 131], [1, 0, 0], [0, 1, 0], 60, 84, [0, 0, -1], (a, b, i) => (i % 2 ? wall : glow('#ffd2bd', 0.55)), { step: 6, stepV: 84 }); for (const [x, f] of [[-24, 1], [36, -1]]) panel([x, 0, 95], [0, 0, 1], [0, 1, 0], 36, 84, [f, 0, 0], wall, { step: 36, stepV: 42 }); panel([-24, 84, 95], [1, 0, 0], [0, 0, 1], 60, 36, [0, -1, 0], C.white, { step: 60, solid: false }); yield;
      panel([-24, 0, 95.2], [1, 0, 0], [0, 1, 0], 60, 84, [0, 0, 1], wall, { step: 60, stepV: 84, holes: [[10, 0, 42, 80]] }); yield;
      const dm = at(-14, 0.4, 96, -1.2); add('gloss', G.xf(bev(31, 79, 1.7, 0.4, '#ff9f7d'), M.t(15.5, 39.5, 0.8)), dm); for (const [y, h] of [[22, 30], [58, 32]]) for (const k of [-0.15, 1.75]) add('gloss', G.xf(bev(22, h, 0.5, 0.2, '#ffb698'), M.t(15.5, y, k)), dm, { solid: false }); add('metal', G.xf(G.sphere(1.7, '#ffd23a', 12, 8), M.t(28, 37, -1.8)), dm, { solid: false });
    })(); yield;

    // ================= SKATE PLAZA =================
    layer = 'm';
    yield* (function* plaza() {
      // the giant skateboard, ridden over from both sides
      shadowBox(-10.5, -44, -1.5, -12); prop('skateboard', { color: C.red }, at(-6, 0, -28)); yield; wedge(4.1, 0, -28, PI / 2, 10, 12, 4.15, [C.sky, C.white]); wedge(-16.1, 0, -28, -PI / 2, 10, 12, 4.15, [C.sky, C.white]); shadowBox(-22, -33, 10, -23); yield;
 
      // half pipe, with one wide road up to its west deck
      shadowBox(21, -32.5, 46.5, -1.5); prop('halfPipe', { color: '#ffb55e' }, at(35, 0, -17)); yield; wedge(24, 0, 6.2, 0, 6, 16.5, 6, [C.pink, C.white]); yield;
      for (let i = 0; i < 6; i++) { cbox(22.55, 0, -29.5 + i * 5, 3.1, 6, 5, CANDY[i], { r: 0.1 }); cbox(46.25, 0.4, -29.5 + i * 5, 0.35, 4.6, 3.4, CANDY[i], { r: 0.1, solid: false }); } yield;
      // quarter pipe alley: one ramp against the chair, one against the bean bag
      for (const [x, z, r, c] of [[-25, -48.3, 0, '#ffb55e'], [-24, -13.5, PI, '#ff9f7d']]) { prop('miniRamp', { w: 13, h: 5, l: 8.5, color: c }, at(x, 0, z, r)); yield; shadowBox(x - 6.5, z - 4.2, x + 6.5, z + 4.2); } yield;
      // book hill: a stack of books with two wide roads up, built up against the orange road
      const bk = (x0, z0, x1, z1, y, h, c, o = {}) => { box(x0, y, z0, x1, y + 0.35, z1, c, { r: 0.15, fin: 'gloss' }); box(x0 + 0.5, y + 0.3, z0 + 0.5, x1 - 0.5, y + h - 0.3, z1 - 0.2, '#fff6e0', { r: 0, solid: false, ...o }); box(x0, y + h - 0.35, z0, x1, y + h, z1, c, { r: 0.15, fin: 'gloss' }); box(x0 - 0.04, y, z0 - 0.15, x1 + 0.04, y + h + 0.05, z0 + 0.4, darker(c, 0.1), { r: 0.15, fin: 'gloss' }); collider.add(G.xf(G.box(x1 - x0 - 0.1, h - 0.1, z1 - z0 - 0.1, c), M.t((x0 + x1) / 2, y + h / 2, (z0 + z1) / 2))); /* solid all the way through, pages too */ }; yield;
      shadowBox(-49, 39, -29, 60); bk(-48, 40, -30, 58, 0, 2.6, C.violet); box(-48, 0, 57.5, -39, 2.4, 64.5, C.orange, { r: 0.15, fin: 'gloss' }); bk(-47.7, 40.2, -30.3, 58, 2.6, 2.6, C.teal); wedge(-40, 0, 32.2, PI, 6, 16, 5.2, [C.yellow, C.cream]); yield;
      wedge(-22.7, 0, 47, PI / 2, 7, 15.4, 5.2, [C.pink, C.cream]); cbox(-38, 5.2, 57, 9, 0.9, 1.1, C.yellow, { fin: 'gloss' }); for (const x of [-41, -35]) cbox(x, 5.15, 57, 1.4, 0.4, 2, '#ff8ab0'); yield;
      // dominoes marching along the edge of the top book
      for (let i = 0; i < 9; i++) prop('domino', { pips: 1 + (i % 6) }, at(-46.8, 5.2, 42 + i * 1.6, 0, 1.35)); yield;
      // lost and found: things on the floor that make the scale plain
      for (const [n, o, x, z, r, s] of [['crayon', { color: C.red }, -61, -43, 0.6], ['crayon', { color: C.green }, -58, -44.5, 1.9], ['crayon', { color: C.blue }, -43, -43, 2.6], ['crayon', { color: C.yellow }, -40.5, -44, -0.4], ['button', { color: C.pink }, -7, 45, 0], ['button', { color: C.teal }, 2, 52, 0], ['coin', {}, 1, 20, 0], ['coin', {}, -8, 12, 0], ['letterBlock', { ch: 'A', color: C.red, s: 2.6 }, -118.6, 83, 0], ['letterBlock', { ch: 'B', color: C.blue, s: 2.6 }, -118.6, 80.3, 0], ['letterBlock', { ch: 'C', color: C.yellow, s: 2.6 }, -118.6, 81.7, 0.1]])
        if (P[n]) { const y = n === 'letterBlock' && o.ch === 'C' ? 2.6 : 0; prop(n, o, at(x, y, z, r, s || 1), { layer: 's', solid: n === 'letterBlock' }); } yield;
      shadowDisc(-114.6, 89.3, 4); prop('ball', { kind: 'beach' }, at(-114.6, 0, 89.3, 0, 0.62)); yield;
      // the salad bowl, and a toy railway on arches just over its rim
      const bx = 66, bz = -26; shadowDisc(bx, bz, 9.5); add('gloss', G.lathe([[10.6, 4.4], [11, 4.6], [11.1, 4.2], [9.2, 1.6], [7.6, 0.4], [7, 0]], (x, y) => (y > 3.4 ? C.white : C.teal), 28), M.t(bx, 0, bz)); add('gloss', G.lathe([[0, 0.45], [3.5, 0.5], [6.5, 1.1], [9, 2.6], [10.6, 4.4]], (x, y) => (y < 0.8 ? '#fff6c8' : y < 2 ? C.yellow : C.lime), 28), M.t(bx, 0, bz)); yield;
      plank([bx + 1, 0, bz + 23], [bx + 1, 4.6, bz + 10.4], 5, [C.orange, C.cream]); plank([bx + 1, 4.6, bz + 10.4], [bx + 0.6, 0.6, bz + 1], 4, C.lime, { t: 0.2 }); plank([bx - 1, 0.6, bz - 1], [bx - 1, 4.6, bz - 10.4], 4, C.lime, { t: 0.2 }); plank([bx - 1, 4.6, bz - 10.4], [bx - 1, 0, bz - 21], 5, [C.orange, C.cream]); yield;
      const rail = []; for (let i = 0; i < 20; i++) { const a = (i / 20) * 2 * PI; rail.push([bx + 12.4 * cos(a), 10, bz + 12.4 * sin(a)]); } const fr = path(rail, 2.4, 0, true);
      sweep(fr, (f, i) => [[-1.5, 0, 1.5, 0, 0, 1, i % 2 ? C.wood : C.woodL], [-1.5, 0, -1.5, -0.8, -1, 0, C.red], [1.5, 0, 1.5, -0.8, 1, 0, C.red], [-1.5, -0.8, 1.5, -0.8, 0, -1, C.woodD], [-0.75, 0.16, -0.5, 0.16, 0, 1, '#8c93b8'], [0.5, 0.16, 0.75, 0.16, 0, 1, '#8c93b8']], 'matte'); yield;
      for (let i = 0; i < 4; i++) { const a = PI / 4 + (i * PI) / 2, x = bx + 12.4 * cos(a), z = bz + 12.4 * sin(a), c = CANDY[i * 2]; cbox(x, 0, z, 1.7, 9.2, 1.7, c, { ry: PI / 4, fin: 'gloss' }); cbox(x, 0, z, 2.8, 0.8, 2.8, darker(c, 0.1), { ry: PI / 4, fin: 'gloss' }); } yield;
      trainPath = fr; yield;
      // warm air from the grille in the floor, up to the bed
      const vent = (x, z, w, d, dark) => { box(x - w / 2 - 0.5, 0, z - d / 2 - 0.5, x + w / 2 + 0.5, 0.22, z + d / 2 + 0.5, '#ffd873', { fin: 'gloss', r: 0.1, solid: false }); for (let i = 0; i < 7; i++) box(x - w / 2 + 0.3, 0.2, z - d / 2 + 0.25 + (i * d) / 7, x + w / 2 - 0.3, 0.28, z - d / 2 + 0.25 + ((i + 0.55) * d) / 7, glow('#ff8f4a', 0.7), { r: 0, solid: false }); };
      vent(72, 6.5, 8, 8); updrafts.push({ min: [67.8, 0, 2], max: [76.2, 11, 11], speed: 12, color: '#ffc27a' }); lamp(72, 0.6, 6.5, 7, '#ffb35a', 0.3); yield;
      // vent cover leaning beside the big opening
      const vm = at(-51, 0, -39.4, 0, 1, -0.35); add('metal', G.xf(bev(26, 7.4, 0.4, 0.15, '#dfe6f4'), M.t(0, 3.7, 0)), vm); for (let i = 0; i < 9; i++) add('metal', G.xf(G.box(1.5, 5.6, 0.1, '#7a84ac'), M.t(-11.2 + i * 2.8, 3.7, 0.24)), vm, { solid: false }); yield;
      
      // the lifted floorboard, propped on an eraser and a block
      const bm = at(36, 0, 47.9); add('gloss', G.xf(bev(27, 1, 5.9, 0.15, '#fad09a'), M.mul(M.t(0, 2.9, 0), M.rx(1.22))), bm); yield; 
      // plaza south: plant, bin with paper balls, welcome mat
      shadowDisc(-27, 85, 7); cyl(-27, 0, 85, 5, 9, '#ff8a5c', { top: 6.6, seg: 20, fin: 'gloss' }); cyl(-27, 8.6, 85, 7, 1.7, '#ff9f73', { seg: 20, fin: 'gloss' }); cyl(-27, 9.9, 85, 6.2, 0.5, '#7a4a3a', { seg: 16, solid: false }); yield;
      for (let i = 0; i < 9; i++) { const a = i * 2.4, l = 16 + (i % 4) * 5, r = 5 + (i % 3) * 3.4, g = G.grid(4, 12, (u, v) => { const w = Math.pow(max(0, sin(v * PI)), 0.6) * 3.9 * (1 - 0.4 * v), d = r * v * 1.3, y = l * sin(v * 2.1); return [[d, y + abs(u - 0.5) * w * 0.25, (u - 0.5) * w], [0.1, 0.95, (0.5 - u) * 0.6]]; }, i % 2 ? '#3fbf6a' : '#63d67a'); add('gloss', g, at(-27, 10, 85, a), { solid: false, pal: false }); } yield;
      box(-13, 0, 78, 17, 0.25, 92, '#ff8a5c', { r: 0.1 }); for (let i = 0; i < 6; i++) patch(-11 + i * 4.6, 79.5, -8.6 + i * 4.6, 90.5, 0.28, i % 2 ? C.cream : C.yellow); yield;
      // spawn trail
      
      bunting([-70, 58, 94], [119, 62, -20], 9, 30, 5); bunting([-119, 74, 60], [30, 70, -94], 10, 30, 5);
    })();

    // ================= RUG ISLAND =================
    yield* (function* rug() {
      prop('rug', { w: 44, l: 42, color: '#ff8ac0', pattern: 'none' }, at(-34, 0, 9)); yield; shadowBox(-56.5, -12.5, -11.5, 30.5, 0.03, 0.6); yield;
      { // the pattern is one surface, so no colour pokes through another: rings in the middle, a pale frame round the edge
        const g = G.empty(), P0 = '#ff8ac0', P1 = '#ffd1e6', up = [0, 1, 0], q4 = (a, b, c, d, k) => { for (const p of [a, b, c, a, c, d]) G.vert(g, [p[0], 0, p[1]], up, k); }, N = 56, hx = 18, hz = 17.2, ca = atan2(hz, hx), A = [ca, PI - ca, PI + ca, PI * 2 - ca]; for (let n = 0; n < N; n++) A.push((n / N) * PI * 2); A.sort((a, b) => a - b);
        const cir = (r) => (a) => [cos(a) * r, sin(a) * r], rim = (a) => { const f = min(hx / max(1e-6, abs(cos(a))), hz / max(1e-6, abs(sin(a)))); return [cos(a) * f, sin(a) * f]; }, B = [[cir(0), cir(8), P1], [cir(8), cir(11), P0], [cir(11), cir(14), C.yellow], [cir(14), cir(16.6), P1], [cir(16.6), rim, P0]];
        for (const [f0, f1, k] of B) for (let n = 0; n < A.length; n++) { const a = A[n], b = n + 1 < A.length ? A[n + 1] : A[0] + PI * 2; q4(f0(a), f1(a), f1(b), f0(b), k); }
        for (const [x0, z0, x1, z1, k] of [[hx, hz, 19.4, 18.4, P1], [19.4, 18.4, 21.4, 20.4, P0]]) for (const e of [1, -1]) { q4([-x0, e * z0], [x0, e * z0], [x1, e * z1], [-x1, e * z1], k); q4([e * x0, -z0], [e * x0, z0], [e * x1, z1], [e * x1, -z1], k); }
        const m = M.t(-34, 0.35, 9); add('matte', g, m, { solid: false, cast: false, mat: 'CARPET' }); if (MC.PILE) piles.push([G.xf(MC.recolor ? MC.recolor(g) : g, m), MC.PILE.rug]);
      } yield;
      shadowDisc(-24, 2, 11, 0.4); prop('beanBag', { r: 12, color: C.violet }, at(-24, 0.2, 2)); yield;
      shadowBox(-47, -4, -34, 10, 0.4); prop('teddy', { h: 19 }, at(-39.5, 0.3, 3, PI / 2, 1));

    })(); yield;

    // ================= BED MOUNTAIN =================
    const quiltH = (x, z) => { const t = MC.clamp((x - 30) / 47, 0, 1), b = 22.35 * (t < 0.08 ? (t * t) / 0.16 : t > 0.94 ? 1 - ((1 - t) * (1 - t)) / 0.12 : MC.lerp(0.04, 0.97, (t - 0.08) / 0.86)), m = MC.clamp((x - 34) / 8, 0, 1) * MC.clamp((76 - x) / 8, 0, 1); return b + m * 0.42 * sin(x * 0.42) * sin(z * 0.56 + 0.7); };
    yield* (function* bed() {
      shadowBox(77.5, 17, 119.5, 94.5); prop('bed', { blanket: '#7fb4ff' }, at(98.5, 0, 55.5)); yield;
      // the quilt pours down to the floor: the long slope
      const pal = ['#ff9ec4', '#ffe08a', '#8fe3c8', '#9bc7ff', '#c9a8ff', '#ffb489', '#fff3dc', '#ff8f9e'], z0 = 19, z1 = 47, pc = (x, z) => pal[(floor((x - 30) / 6) * 3 + floor((z - z0) / 5.6) * 5 + 80) % 8];
      hill(30, z0, 90, z1, 40, 20, quiltH, (x, z) => pc(x, z), { mat: 'QUILT' }); yield;
      const st = G.empty(); for (let i = 1; i < 10; i++) for (let j = 0; j < 14; j++) { const x = 30 + i * 6, a = z0 + 0.5 + j * 2, b = a + 1.1; Q(st, [x - 0.1, quiltH(x, a) + 0.06, a], [x + 0.1, quiltH(x, a) + 0.06, a], [x + 0.1, quiltH(x, b) + 0.06, b], [x - 0.1, quiltH(x, b) + 0.06, b], C.white, [0, 1, 0]); } for (let j = 1; j < 5; j++) for (let i = 0; i < 29; i++) { const z = z0 + j * 5.6, a = 30.5 + i * 2, b = a + 1.1; Q(st, [a, quiltH(a, z) + 0.06, z - 0.1], [a, quiltH(a, z) + 0.06, z + 0.1], [b, quiltH(b, z) + 0.06, z + 0.1], [b, quiltH(b, z) + 0.06, z - 0.1], C.white, [0, 1, 0]); } add('matte', st, null, { solid: false, cast: false }); yield;
      for (const [z, s] of [[z0, -1], [z1, 1]]) { const g = G.empty(), n = 32; for (let i = 0; i < n; i++) { const x = (k) => 30 + (k * 48) / n, w = (k) => z + s * (0.35 + 0.35 * sin(x(k) * 1.5)), a = x(i), b = x(i + 1), lo = a > 56 && b < 73 ? 8.4 : 0, c = pc((a + b) / 2, z - s * 2); if (quiltH(b, z) < 0.1) continue; Q(g, [a, lo, w(i)], [b, lo, w(i + 1)], [b, quiltH(b, z), z], [a, quiltH(a, z), z], darker(c, 0.08 + 0.1 * (i % 2)), [0, 0, s]); } add('matte', g); } yield;
      shadowBox(31, 18.4, 78, 47.6); shadowBox(58, 20, 78, 46, 0.05); yield;
      for (const z of [z0 - 0.7, z1 + 0.7]) { box(55.2, 0, z - 0.5, 56.6, 9.2, z + 0.5, C.yellow, { fin: 'gloss' }); box(72.2, 0, z - 0.5, 73.6, 9.2, z + 0.5, C.yellow, { fin: 'gloss' }); box(55, 8.6, z - 0.6, 73.8, 9.8, z + 0.6, C.red, { fin: 'gloss' }); } yield;

      // blanket fort inside
      box(54.4, 0, z0, 55.2, 11.4, z1, '#b58cff', { r: 0 }); lights([57, 9.6, 21], [72, 10, 45], 1.4, 7); lights([72, 10, 21], [57, 9.6, 45], 1.2, 7); prop('pillow', { color: C.yellow }, at(58.8, 0, 33, PI / 2, 0.5), { kind: 'bounce' }); yield; patch(57.5, 23, 72, 43, 0.05, '#9d7bff'); lamp(64, 6, 33, 9, '#ffd873', 0.22); yield; 
      // pillow hills
      const pil = (x, y, z, ry, c, s = 1, rx = 0) => prop('pillow', { color: c }, at(x, y, z, ry, s, rx), { kind: 'bounce' }); pil(90.5, 22.2, 80, 0.04, '#ffffff', 0.92); pil(99.9, 22.2, 80.4, -0.06, C.pink, 0.95); pil(92.9, 26.8, 82, -0.1, '#ffe08a', 0.9); pil(91.5, 22.2, 64, PI / 2 + 0.08, '#9bc7ff', 0.8); yield; 
      // headboard ledge
      box(78, 39.6, 87.6, 119.6, 40.4, 95, '#ffd195', { fin: 'gloss' }); for (const x of [80, 99, 117]) { box(x - 0.7, 34.5, 90, x + 0.7, 39.6, 93, C.wood); yield; } yield;
      // a race track along the wall up to it
      track([[115, 22.35, 33], [115, 22.6, 40], [115, 29, 58], [115, 38.6, 79], [115, 40.42, 86], [115, 40.42, 88.6]], { color: C.orange, w: 5.4, bank: 0, post: () => 22, every: 15 }); yield; 

      // nightstand and its lamp
      shadowBox(55.5, 78, 77, 95); prop('nightstand', { color: '#ffd08a' }, M.mul(at(66.3, 0, 86.5), M.s(1.15, 1, 1))); yield; prop('lampShade', { color: '#fff0c0' }, at(70.6, 22, 89)); yield; prop('alarmClock', { color: C.red }, at(63, 22, 91.6, -0.2)); yield; lamp(70.6, 37, 89, 9, '#ffe9a8', 0.16);
    })(); yield;

    // ================= UNDER THE BED =================
    layer = 'm';
    yield* (function* underBed() {
      patch(77.6, 17, 119.6, 94.4, 0.045, '#8f6fae'); yield;
      // shoe box town
      const sb = (x, c, doorC) => { prop('shoeBox', { color: c }, at(x, 0, 90.6, PI / 2)); for (const [w, h, y, dx, q] of [[3.3, 3.3, 1.65, 0, doorC], [1.5, 1.3, 2.4, -4, WARM], [1.5, 1.3, 2.4, 4, WARM]]) add('matte', G.box(w, h, 0.2, q), M.t(x + dx, y, 86.75), { solid: false }); lamp(x, 3.4, 86, 3.4, '#ffd873', 0.4); };
      sb(85, C.orange, C.violet); sb(98.8, C.teal, C.pink); sb(112.6, C.pink, C.blue); lights([80, 9.4, 80], [116, 9.4, 80], 1.2, 12); yield;
      dustBunny(117, 0, 61, 4.9, 1.7, '#a9b6e0'); dustBunny(117.4, 0, 57, 4.5, 1.2, '#d0a9d8'); yield;
      // torch on its side with its beam across the floor
      const tm = at(115.4, 1.9, 24, 1.0); add('gloss', G.xf(G.cyl(1.5, 1.5, 9, C.red, 14), M.rx(PI / 2)), tm); add('gloss', G.xf(G.cyl(1.4, 2.1, 2.6, C.yellow, 14), M.mul(M.t(0, 0, -5.6), M.rx(PI / 2))), tm); add('matte', G.xf(G.disc(1.8, [1, 0.97, 0.75, 1], 14), M.mul(M.t(0, 0, -6.95), M.rx(-PI / 2))), tm, { solid: false }); add('gloss', G.xf(G.box(0.7, 0.5, 1.6, C.white), M.t(0, 1.6, 0.6)), tm, { solid: false }); yield;
      const cone = G.xf(G.cyl(1.7, 7.5, 27, [1, 0.94, 0.62, 1], 16, false), M.mul(M.t(0, 0.8, -20.4), M.rx(PI / 2))); beams.add(cone, tm); sunny.add(quads(0.09, -5, -30, 5, -7.4, [1, 0.93, 0.6, 1]), at(115.4, 0, 24, 1.0)); lamp(108.9, 2, 19.8, 5, '#fff0b0', 0.55); yield;
      // lost toys
 prop('sock', { color: C.lime }, at(106, 0, 45, 1.1)); yield; prop('sock', { color: C.pink }, at(88, 0, 40, -0.4)); yield; prop('ball', { kind: 'baseball' }, at(118, 0, 53.6)); yield; prop('gamepad', { color: C.teal }, at(116.6, 0, 66, PI / 2)); yield;
 lamp(99, 2, 67, 5, '#ffb35a', 0.3);
    })(); yield;

    // ================= DESK CITY =================
    const bracket = (x, y, z, nx, nz) => { const g = G.empty(), s = 0.3; G.into(g, G.xf(G.box(abs(nx) ? 7 : s * 2, 0.6, abs(nz) ? 7 : s * 2, C.white), M.t(nx * 3.5, -0.3, nz * 3.5))); G.into(g, G.xf(G.box(abs(nx) ? 0.6 : s * 2, 6, abs(nz) ? 0.6 : s * 2, C.white), M.t(nx * 0.3, -3, nz * 0.3))); G.into(g, G.tube([[nx * 0.4, -5.6, nz * 0.4], [nx * 3.4, -3.9, nz * 3.4], [nx * 6.4, -0.5, nz * 6.4]], 0.28, C.white, 5)); add('gloss', g, M.t(x, y, z), { solid: false }); }; yield;
    const shelf = (x0, z0, x1, z1, y, color, o = {}) => box(x0, y - 1.1, z0, x1, y, z1, color, { fin: 'gloss', r: 0.35, ...o });
    layer = 'm';
    yield* (function* desk() {
      // dresser: two deep drawers stand open; one long wide ramp climbs each step, with a flat landing at every turn
      const X0 = -119, X1 = -76, w = '#ffe2b8', rail = (a, b, c = C.white) => plank([a[0], a[1] + 0.9, a[2]], [b[0], b[1] + 0.9, b[2]], 0.5, c, { t: 0.9, fin: 'gloss' });
      shadowBox(X0, -95, X1, -47); box(X0, 0, -95, X1, 1.6, -77, w); box(X0, 1.6, -94.6, X0 + 1.2, 33, -77, w); box(X1 - 1.2, 1.6, -94.6, X1, 33, -77, w); box(X0 - 0.6, 32.9, -95, X1 + 0.6, 34, -75.8, C.white, { fin: 'gloss' }); yield;
      for (const [z, lo, y, c, kx, ky] of [[-55, 0.1, 12, C.pink, -82, 8.5], [-65, 12.1, 23, C.yellow, -103, 19.6], [-76.4, 23.1, 33, C.sky, -85.5, 29.4]]) {
        box(X0 + 0.6, lo, z - 1, X1 - 0.6, y, z, c, { fin: 'gloss', r: 0.35 }); add('metal', G.sphere(1.3, '#ffd23a', 10, 7), M.t(kx, ky, z + 0.7), { solid: false }); if (z < -76) continue;
        for (const x of [X0 + 0.6, X1 - 1.7]) box(x, lo, -77.4, x + 1.1, y, z - 0.9, w); box(X0 + 1.6, y - 1.4, -77.4, X1 - 1.6, y, z - 0.9, lighter(c, 0.55), { r: 0 });
      } yield;
      wedge(-88, 0, -50.9, PI / 2, 8.3, 38, 12, [C.pink, C.cream]); wedge(-95, 12, -60.2, -PI / 2, 9.6, 24, 11, [C.yellow, C.cream]); wedge(-95, 23, -70.9, PI / 2, 9.8, 24, 11, [C.sky, C.cream]); yield;
      box(-119.4, 0.1, -65, -107, 12.05, -46.7, C.pink, { fin: 'gloss', r: 0.06 }); box(-82.8, 12, -64.8, -75.8, 22.6, -55.1, C.yellow, { fin: 'gloss' }); box(-83, 21.8, -76, -72, 23.02, -55, C.yellow, { fin: 'gloss', r: 0.06 }); cyl(-73.8, 0, -57, 0.9, 21.8, C.orange, { fin: 'gloss' }); box(-119.4, 23, -77.5, -107, 34.02, -65.9, C.sky, { fin: 'gloss', r: 0.06 }); yield;
      for (const [a, b] of [[[-119, 12, -47], [-107, 12, -47]], [[-107, 12, -47], [-78, 2.84, -47]], [[-107, 12, -55.4], [-83, 23, -55.4]], [[-83, 23, -55.4], [-72, 23, -55.4]], [[-72.3, 23, -55.2], [-72.3, 23, -76]], [[-72, 23, -75.8], [-75.6, 23, -75.8]], [[-83, 23, -66.2], [-107, 34, -66.2]], [[-107, 34, -66.2], [-119, 34, -66.2]], [[-104, 34, -76.1], [-75.6, 34, -76.1]]]) rail(a, b); yield;

      // on the dresser: piggy bank, mirror, plant
      const pg = at(-112.6, 34, -88.6, 0.6 + PI, 1), g = G.empty(), b = (r, sx, sy, sz, x, y, z, c) => G.into(g, G.xf(G.sphere(r, c, 14, 9), M.mul(M.t(x, y, z), M.s(sx, sy, sz)))); b(4, 1, 0.9, 1.25, 0, 4.4, 0, C.pink); b(1.5, 1, 0.85, 0.7, 0, 4.4, -5, '#ff9fc8'); for (const k of [-1, 1]) { b(0.45, 0.6, 1, 0.5, k * 0.55, 4.5, -6, '#d9568f'); b(0.42, 1, 1.2, 0.8, k * 1.7, 6, -3.9, '#3a2a4a'); b(1.1, 1, 1, 0.4, k * 2.2, 7.9, -2.4, '#ff9fc8'); for (const z of [-2.6, 2.6]) G.into(g, G.xf(G.cyl(0.9, 0.9, 2, C.pink, 10), M.t(k * 2, 1, z))); } G.into(g, G.xf(G.box(0.5, 0.1, 2.6, '#8a3a6a'), M.t(0, 8.02, 0.4))); add('gloss', g, pg); yield;
      box(-96, 34, -94.6, -84, 52, -93.4, '#ffd23a', { fin: 'gloss', r: 0.6 }); add('gloss', G.xf(G.box(10, 15.6, 0.2, glow('#bfeeff', 0.6)), M.t(-90, 43, -93.35)), null, { solid: false }); for (const [d, k] of [[-1.5, 1.4], [1.4, 0.6]]) add('gloss', Q(G.empty(), [-90 + d - 3, 37, -93.2], [-90 + d - 3 + k, 37, -93.2], [-90 + d + 3 + k, 49, -93.2], [-90 + d + 3, 49, -93.2], glow('#ffffff', 0.7), [0, 0, 1]), null, { solid: false }); prop('plant', { h: 14 }, at(-80, 34, -91.4)); yield;
      // two yardsticks side by side: the bridge
      for (const [z, c] of [[-84.1, '#ffcf6a'], [-81.3, '#ffb95e']]) { const e = z < -83 ? -85.6 : -79.8; rail([-75.4, 33.6, e], [-49.6, 29.35, e], c); plank([-78, 34.1, z], [-48, 29.12, z], 2.8, c, { t: 0.25 }); const k = G.empty(); for (let i = 0; i < 29; i++) { const t = (i + 0.5) / 30, x = -78 + 30 * t, y = 34.14 - 4.98 * t, l = i % 6 === 0 ? 0.8 : 0.4; Q(k, [x, y, z + 1.39 - l], [x, y, z + 1.39], [x + 0.12, y, z + 1.39], [x + 0.12, y, z + 1.39 - l], C.navy, [0, 1, 0]); } add('matte', k, null, { solid: false, cast: false }); } yield;
      // desk fan lying on its back
      const fx = -63, fz = -74; shadowDisc(fx, fz, 8); cyl(fx, 0, fz, 3.4, 2, C.white, { fin: 'gloss', seg: 18 }); add('gloss', G.torus(7.4, 0.45, C.sky, 28, 6), M.t(fx, 3.6, fz), { solid: false }); add('gloss', G.torus(7.4, 0.35, C.sky, 28, 5), M.t(fx, 0.9, fz), { solid: false }); for (let i = 0; i < 28; i++) { const a = (i / 28) * 2 * PI; line([fx + 7.4 * cos(a), 0.9, fz + 7.4 * sin(a)], [fx + 7.4 * cos(a), 3.6, fz + 7.4 * sin(a)], 0.09, C.white, { seg: 3 }); line([fx + 7.4 * cos(a), 3.75, fz + 7.4 * sin(a)], [fx + 1.6 * cos(a), 3.95, fz + 1.6 * sin(a)], 0.08, C.white, { seg: 3 }); } cyl(fx, 3.7, fz, 1.7, 0.45, C.yellow, { fin: 'gloss', seg: 16, solid: false }); yield;
      collider.add(G.xf(G.cyl(7.5, 7.7, 3.95, C.white, 18), M.t(fx, 1.97, fz))); wedge(fx, 0, fz + 12, 0, 8, 10.5, 3.95, [C.sky, C.white]); updrafts.push({ min: [fx - 5.6, 3, fz - 5.6], max: [fx + 5.6, 41, fz + 5.6], speed: 20, color: '#bff2ff' }); const tubeR = 6.6; { const g = G.empty(), cg = G.empty(), n = 20; for (let i = 0; i < n; i++) { const a = (i / n) * 2 * PI, b = ((i + 1) / n) * 2 * PI, m = (a + b) / 2, lo = sin(m) > 0.55 ? 12 : 3.9, p = (q, y) => [fx + tubeR * cos(q), y, fz + tubeR * sin(q)]; Q(g, p(a, lo), p(b, lo), p(b, 30.4), p(a, 30.4), '#bff2ff', [cos(m), 0, sin(m)]); } glassy.add(g); collider.add(g); for (const [y, c] of [[12.2, C.pink], [18.4, C.yellow], [24.6, C.lime], [30.5, C.orange]]) add('gloss', G.torus(tubeR, 0.32, c, 24, 6), M.t(fx, y, fz), { solid: false }); for (const a of [0.45, PI - 0.45, -0.8, PI + 0.8]) line([fx + tubeR * cos(a), 0, fz + tubeR * sin(a)], [fx + tubeR * cos(a), 30.4, fz + tubeR * sin(a)], 0.28, C.white, { seg: 5, fin: 'gloss' }); } yield;
      
      // the desk
      shadowBox(-50, -95, -2, -70.5); prop('desk', { color: '#ffc47a' }, at(-26, 0, -82.6, PI)); yield; shelf(-75.4, -95, -49.4, -84.4, 29, '#ffb7d3'); bracket(-67, 27.9, -95, 0, 1); bracket(-53, 27.9, -95, 0, 1); yield;
      prop('monitor', { color: C.navy }, at(-28, 29, -91.3, PI)); yield; prop('keyboard', {}, at(-28, 29, -85.2, PI)); yield; prop('deskLamp', { color: C.orange }, at(-9.6, 29, -89.6, 2.6)); yield; prop('mug', { color: C.red }, at(-45.6, 29, -92.4, 0.6)); yield;
      // the chair: cushion throws him up onto the desk; a loop of track climbs to it
      shadowBox(-34.5, -71, -17.5, -53.5); prop('chair', { color: '#ff7d5c' }, at(-26, 0, -62)); yield; box(-33.4, 18, -69.6, -18.6, 20.3, -54.6, C.yellow, { r: 0.7, kind: 'bounce' }); yield;
      track([[33, 0.05, -41.5], [27, 0.5, -47.5], [18, 3.4, -53.5], [6, 8, -57.5], [-6, 13.8, -59.6], [-14, 18, -61.4], [-19.2, 20.4, -62]], { color: C.red, w: 5.4, lip: 0.8, post: (f) => (f.p[0] > -14 ? 0 : null), every: 13 }); yield; 
      // under the desk: bin on its side, cable, foot rest
      patch(-50, -95, -2, -71, 0.04, '#d99a5a'); shadowDisc(-10.5, -88, 5); const bin = at(-10.5, 4.6, -88.4); add('gloss', G.xf(G.cyl(5, 4.2, 11, C.sky, 18, false), M.rx(PI / 2)), bin); add('gloss', G.xf(G.cyl(4.8, 4, 11, '#2f9bd8', 18, false), M.rx(PI / 2)), bin, { solid: false }); yield;
      // the red climb goes on from desk to the first shelf
      climbFr = track([[-7.6, 29.05, -76.4], [-3, 29.25, -76.4], [3, 31.9, -76.4], [26, 45, -76.4], [33, 48.04, -76.4], [37, 48.06, -76.4]], { color: C.red, w: 5.2, lip: 0.8, bank: 0, hang: true });
    })(); yield;

    // ================= THE HIGH SHELVES =================
    layer = 'h';
    yield* (function* high() {
      const bookRow = (x, y, z, n, ry = PI) => prop('books', { n }, at(x, y, z, ry));
      const lip = (x0, z0, x1, z1, y, c) => box(x0, y - 0.6, z0, x1, y + 0.9, z1, c, { fin: 'gloss', r: 0.15 }); shelf(0, -95, 54.6, -83, 48, '#ffb7d3'); shelf(33, -86, 54.6, -70.6, 48.02, '#ffb7d3', { r: 0.06 }); lip(0, -83.4, 33, -82.8, 48, C.white); lip(33, -71, 54.8, -70.4, 48, C.white); lip(54.2, -84.8, 54.8, -70.4, 48, C.white); for (const x of [6, 26, 45]) bracket(x, 46.9, -95, 0, 1); shelf(60, -95, 119.4, -85, 50.4, '#b9e8ff'); lip(60, -85.4, 89, -84.8, 50.4, C.white); lip(108.6, -72, 109.2, -34, 50.4, C.white); lip(109, -34.4, 110.6, -33.8, 50.4, C.white); { const g = G.empty(), a = [96.5, -86], b = [110, -86], c = [110, -72.4], p = ([x, z], y) => [x, y, z]; G.into(g, G.tri(p(a, 50.45), p(c, 50.45), p(b, 50.45), '#b9e8ff')); G.into(g, G.tri(p(a, 49.25), p(b, 49.25), p(c, 49.25), '#8fc4e0')); Q(g, p(a, 49.3), p(c, 49.3), p(c, 50.4), p(a, 50.4), '#a4d6f0', [-1, 0, 1]); add('gloss', g); } for (const x of [62, 82, 102]) bracket(x, 49.3, -95, 0, 1); shelf(109, -86, 119.4, -34, 50.4, '#b9e8ff'); for (const z of [-78, -58, -40]) bracket(119.6, 49.3, z, -1, 0); yield;
      plank([54, 48.02, -90], [61, 50.42, -90], 9.6, [C.yellow, C.cream]); yield;
      bookRow(24, 48, -91.8, 7); prop('trophy', {}, at(31.4, 48, -92.6, PI, 0.8)); yield;
      prop('rocket', { color: C.red }, at(116, 50.4, -91.8)); yield; prop('dino', { color: C.violet }, at(109.8, 50.4, -92.4, 2.6)); yield;
      for (let i = 0; i < 2; i++) prop('toyCar', { color: CANDY[i * 2] }, at(118, 50.4, -66 + i * 5)); yield;
      // the big slide: a wide bend over the music corner and down to the castle lookout
      slideFr = track([[113.6, 50.42, -37], [113.6, 50, -32], [113.2, 46.6, -25], [109.8, 42.8, -18], [102, 38, -13.5], [93.2, 32.2, -14.5], [88.5, 26.5, -20], [88, 20, -31], [88, 13, -42], [88, 8.7, -49.6], [88, 8.12, -53], [88, 8.12, -55.6]], { color: C.yellow, w: 5.4, lip: 0.9, bank: 0, hang: true, line: C.red }); yield;
      // ruler road, west along the desk wall
      box(-33, 53.8, -95, -27, 55, -86.8, C.lime, { fin: 'gloss' }); bracket(-30, 53.8, -95, 0, 1); for (const [a, b, c] of [[[1, 48.03, -89.6], [-28, 55.02, -89.6], [C.yellow, '#ffe27a']], [[-32, 55.02, -89.6], [-61, 62.02, -89.6], ['#8fe08f', '#b8f0a8']]]) { plank(a, b, 5.6, c, { t: 0.25, seg: 2 }); for (const s of [-2.6, 2.6]) plank([a[0], a[1] + 0.8, a[2] + s], [b[0], b[1] + 0.8, b[2] + s], 0.4, C.white, { t: 0.8 }); } yield;
      shelf(-113, -95, -60, -83, 62, '#d6c2ff'); lip(-96, -83.4, -59.8, -82.8, 62, C.white); lip(-60.4, -87, -59.8, -82.8, 62, C.white); for (const x of [-106, -86, -66]) bracket(x, 60.9, -95, 0, 1); bookRow(-82, 62, -91.8, 6); prop('teddy', { h: 11 }, at(-109, 62, -91.4, PI)); yield; prop('letterBlock', { ch: 'M', color: C.red, s: 3 }, at(-89.6, 62, -92.9)); yield; prop('letterBlock', { ch: 'E', color: C.sky, s: 3 }, at(-92.8, 62, -92.9)); yield;
      // the curtain rail, high above the window
      add('gloss', G.tube([[-119.4, 80.9, -45.4], [-111.4, 80.9, -45.4], [-111.4, 80.9, -39]], 0.4, C.yellow, 8)); for (const q of [[-111.4, 80.9, -45.4], [-111.4, 80.9, -39]]) ball(...q, 0.75, C.yellow, { seg: 8, rings: 6 }); yield;
      box(-120, 78.5, -46, -111, 80, 30, '#ff8fb8', { fin: 'gloss', r: 0.5 }); box(-113, 78.9, -21, -97, 80.02, 1, '#ff8fb8', { fin: 'gloss', r: 0.06 }); for (const z of [-46.8, 30.8]) ball(-117, 77.6, z, 1.7, C.yellow); for (const p of [[[-111.3, 80.55, -39], [-111.3, 80.55, -21]], [[-111.3, 80.55, 1], [-111.3, 80.55, 23]], [[-111.3, 80.55, -20.7], [-97.4, 80.55, -20.7]], [[-111.3, 80.55, 0.7], [-97.4, 80.55, 0.7]]]) { add('gloss', G.tube(p, 0.4, C.yellow, 8)); for (const q of p) ball(...q, 0.75, C.yellow, { seg: 8, rings: 6 }); } yield;
      // lolly stick bridges: to the bookcase, and out to the moon lamp
      const ends = (fr, c) => { for (const [f, s] of [[fr[0], -1], [fr[fr.length - 1], 1]]) add('gloss', bev(6, 0.8, 5.4, 0.05, c), at(f.p[0] + sin(f.h) * 2.7 * s, f.p[1] - 0.4, f.p[2] - cos(f.h) * 2.7 * s, -f.h)); }; // a flat step at each end
      ends(stickBridge([-113.4, 80.04, 32.6], [-66, 62.06, 71.2], { sag: 2.4, w: 5.4 }), '#ff8fb8'); shelf(-72, 73.4, -55, 86, 62.03, '#ff8fb8', { r: 0.06 }); yield; 
      const L = [-34, 82, 1]; ends(stickBridge([-95.4, 80.04, -10], [L[0] - 13.4, L[1] + 0.04, L[2] - 0.6], { sag: 4.6, bow: 6, w: 5.4 }), '#ff8fb8'); yield;
      // the moon lamp: a great glowing cheese hung from the ceiling. The top of the world
      const cheese = glow('#ffd84a', 0.62); add('gloss', G.lathe([[11.4, 0], [12, -0.7], [12, -4.4], [11.2, -5.2], [0, -5.4]], cheese, 32), M.t(...L)); add('gloss', G.disc(11.4, glow('#ffe88a', 0.5), 32), M.t(...L)); for (let i = 0; i < 12; i++) { const a = i * 0.55 + 0.2, r = 0.7 + (i % 3) * 0.35; add('matte', G.disc(r, glow('#e8a51f', 0.6), 10), M.mul(M.t(L[0], L[1] - 1.5 - (i % 3) * 1.1, L[2]), M.ry(a), M.t(12.03, 0, 0), M.rz(-PI / 2)), { solid: false }); } for (let i = 0; i < 6; i++) { const a = i * 2.4 + 0.5, r = 3 + (i % 3) * 2.4; add('matte', G.disc(0.8 + (i % 2) * 0.4, glow('#f5bf3a', 0.5), 12), M.t(L[0] + cos(a) * r, L[1] + 0.04, L[2] + sin(a) * r), { solid: false }); } yield;
      for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.55; line([L[0] + 11 * cos(a), L[1], L[2] + 11 * sin(a)], [L[0], HI, L[2]], 0.14, C.cream, { cast: false }); } prop('trophy', {}, at(L[0] + 9.4, L[1], L[2], PI / 2)); yield;
      // model plane on strings under the bridge
      const pm = at(-76, 63, -13, 0.5), pl = G.empty(), pa = (gg, m) => G.into(pl, G.xf(gg, m)); pa(G.capsule(2.3, 15, C.red, 14, 8), M.rx(PI / 2)); pa(bev(31, 0.7, 6, 0.3, C.white), M.t(0, 1.6, -2)); pa(bev(6, 0.82, 6.14, 0.3, C.yellow), M.t(-12.6, 1.6, -2)); pa(bev(6, 0.82, 6.14, 0.3, C.yellow), M.t(12.6, 1.6, -2)); pa(bev(11, 0.5, 3.6, 0.2, C.white), M.t(0, 0.8, 8.2)); pa(bev(0.5, 5, 3.6, 0.2, C.yellow), M.t(0, 3, 8.4)); pa(G.sphere(1.6, '#bdf3ff', 10, 6), M.mul(M.t(0, 2.2, -1), M.s(1, 0.9, 1.5))); pa(G.sphere(0.9, C.yellow, 8, 6), M.t(0, 0, -10)); add('gloss', pl, pm); for (const x of [-12, 12]) { const q = M.pt(pm, x, 2, -2); line(q, [q[0] * 0.8 - 15, HI, q[2]], 0.05, C.cream, { seg: 3, cast: false }); } yield;
      // bookcase top and the skyway across the door to the bed
 add('gloss', G.tube([[-54.6, 62.6, 84.5], [-40.5, 62.6, 84.5]], 0.45, C.yellow, 8)); for (const x of [-54.6, -40.5]) { ball(x, 62.6, 84.5, 0.8, C.yellow, { seg: 8, rings: 6 }); yield; } prop('books', { n: 4 }, at(-68.6, 62, 92.4)); yield; 
      skyFr = track([[-37.5, 62.05, 87], [-32, 61.8, 87], [-12, 55.4, 86], [20, 40.4, 84.4], [44, 28.4, 83], [52, 24.3, 83], [55, 22.4, 83], [57.2, 22.06, 83]], { color: C.violet, w: 5.2, lip: 0.8, hang: true, bank: 0 }); lights([-36, 66, 92], [78, 48, 93], 6, 18);
    })(); yield;
    layer = 'm';
    yield* (function* bookcase() {
      shadowBox(-72, 84, -36, 95); prop('bookshelf', { color: '#ffffff' }, at(-54, 0, 89.4)); yield; 
      for (let s = 0; s < 5; s++) { const y = shelfY(s); for (const [x, n] of [[-65 + (s % 2) * 3, 6], [-45 - (s % 3) * 2, 5]]) prop('books', { n: s ? n : 5 }, at(x + (s ? 0 : x < -55 ? 0 : 3), y, 90.6)); if (s) prop(['', 'dino', 'rocket', 'globe', 'trophy'][s], { color: CANDY[s] }, at(-55 + (s % 2), y, 90, 0.3, s === 2 ? 0.7 : s === 3 ? 0.8 : 1));  yield; }
      
    })(); yield;
    function shelfY(i) { return 2.55 + i * 11.9; }

    // ================= BLOCK CASTLE and the HELTER-SKELTER =================
    yield* (function* castle() {
      // it stands with its back to the wall: a wide road goes up its west side, along the back and out to a round lookout beside the gate
      const X0 = 54, X1 = 92, Z0 = -91, Z1 = -50, ZR = -80, H = 8, t = 8, cols = ['#ffb98a', '#ffd97a', '#ff9f9f', '#a8d8ff', '#b8eab0', '#d8b8ff']; let k = 0;
      shadowBox(X0, -95, X1, ZR); shadowBox(X0, ZR, X0 + t, Z1); shadowBox(X1 - t, ZR, X1, -56); shadowDisc(88, -56, 6.5); shadowDisc(104, -72.5, 4); patch(X0 + t, ZR, X1 - t, Z1, 0.05, '#ffe9a8'); yield;
      const wall = (x0, z0, x1, z1, h = H) => { const alongX = x1 - x0 > z1 - z0, L = alongX ? x1 - x0 : z1 - z0, n = Math.round(L / 7.5); for (let r = 0; r < h / 4; r++) for (let i = 0; i < n; i++) { const a = (i * L) / n, b = ((i + 1) * L) / n, c = cols[(k++ * 5 + r * 2) % 6]; box(alongX ? x0 + a : x0, r * 4, alongX ? z0 : z0 + a, alongX ? x0 + b : x1, r * 4 + 4, alongX ? z1 : z0 + b, c, { r: 0.35, solid: false }); } collider.add(G.xf(G.box(x1 - x0, h, z1 - z0, C.white), M.t((x0 + x1) / 2, h / 2, (z0 + z1) / 2))); }; yield;
      wall(X0, Z0, X1, ZR); wall(X1 - t, ZR, X1, -56); wall(X0, -95, X1, Z0, 16); add('matte', G.xf(G.extrude([[X1 - t - 11, ZR], [X1 - t, ZR], [X1 - t, ZR + 11]], H, '#b8eab0', '#a8d8ff'), M.mul(M.t(0, H / 2, 0), M.rx(PI / 2))), null); yield;
      // the road up, and the round lookout
      const rl = Z1 - ZR; wedge(X0 + t / 2, 0, Z1 - rl / 2, 0, t, rl, H, [C.orange, C.cream], { side: '#ffb98a' }); for (const x of [X0 + 0.4, X0 + t - 0.4]) plank([x, 0.8, Z1], [x, H + 0.8, ZR], 0.8, C.yellow, { t: 1.2 }); yield;
      box(X0, H, Z0, X0 + 0.8, H + 0.8, ZR, C.yellow, { r: 0.1 }); cyl(88, 0, -56, 6.5, H + 0.05, '#a8d8ff', { seg: 24 }); collider.add(G.xf(G.box(8.6, 6.4, 8.6, C.white), M.t(88, 4.2, -56))); cyl(88, H - 1.6, -56, 6.8, 1.2, C.cream, { seg: 24 }); yield;
      // gate arch
      box(62, 11.8, -53.6, 83, 13, -52.4, C.red, { fin: 'gloss' }); add('matte', sweepArch(72.4, -53.2, 9.6, 10.4, 0.6, C.yellow), null, { solid: false }); for (const x of [62.1, 82.4]) box(x - 0.7, 0, -53.8, x + 0.7, 12, -52.2, C.yellow); yield;
      // battlements on the outside edge
      const mer = (x, z, r = 0) => cbox(x, H, z, 1.4, 1.5, 1.4, cols[k++ % 6], { r: 0.15, ry: r }); for (let z = -73; z < -62; z += 3.2) mer(X1 - 0.7, z); for (const a of [-0.75, 3.9]) mer(88 + 5.8 * cos(a), -56 + 5.8 * sin(a), -a); yield;
      // two round towers with cones and the keep between them, behind the road
      for (const [x, h, c] of [[58.4, 21, C.red], [87.6, 21, C.blue]]) { const z = -93; cyl(x, 0, z, 4.2, h, cols[k++ % 6], { seg: 18 }); cyl(x, h, z, 5, 1.2, C.cream, { seg: 18 }); cyl(x, h + 1.2, z, 5.2, 8, c, { top: 0, seg: 18, fin: 'gloss' }); const f = G.empty(); G.into(f, G.tri([x, h + 12.8, z], [x, h + 10.6, z], [x + 3.4, h + 11.7, z], C.yellow)); add('matte', f, null, { solid: false }); line([x, h + 9, z], [x, h + 13, z], 0.12, C.cream); for (const a of [0.8, 1.57, 2.4]) { const wx = x + 4.23 * cos(a), wz = z + 4.23 * sin(a); add('matte', G.xf(G.disc(0.9, C.navy, 10), M.mul(at(wx, h - 3.4, wz, -a), M.rz(-PI / 2), M.s(1.3, 1, 0.8))), null, { solid: false }); } } yield;
      box(67.4, 16, -95, 78.6, 25, -90.8, '#ffd97a', { r: 0.4 }); cyl(73, 25, -92, 6.6, 7.5, C.violet, { top: 0, seg: 4, fin: 'gloss' }); for (const x of [-1, 1]) box(73 + x * 2.4 - 0.9, 18.6, -90.9, 73 + x * 2.4 + 0.9, 21.8, -90.6, WARM, { r: 0, solid: false }); yield;
 
      // the spiral: from the castle road, nearly twice round the candy pole, onto the high shelf
      const cx = 104, cz = -72.5, r = 11.5, pts = [[90.6, 8.02, -84], [93, 8.3, -84], [97, 9.4, -84]], n = 16; for (let i = 0; i <= n; i++) { const a = -PI / 2 + (i / n) * 3.5 * PI; pts.push([cx + r * cos(a), MC.lerp(11.6, 47, i / n), cz + r * sin(a)]);  yield; } pts.push([cx - r, 48.6, -78.5], [cx - r, 50.24, -84], [cx - r, 50.47, -88]); yield;
      track(pts, { color: (i) => (floor(i / 3) % 2 ? C.red : C.white), line: C.yellow, lipColor: C.yellow, w: 6, bank: 2.2, lip: 0.8, layer: 'm' }); yield;
      const pole = G.grid(14, 40, (u, v) => { const a = u * 2 * PI, y = v * 61; return [[1.5 * cos(a), y, -1.5 * sin(a)], [cos(a), 0, -sin(a)]]; }, (x, y, z) => ((floor((atan2(z, x) / (2 * PI)) * 2 + y / 7 + 50) & 1) ? C.red : C.white)); add('gloss', pole, M.t(cx, 0, cz)); cyl(cx, 0, cz, 2.6, 1.4, C.yellow, { top: 2, seg: 18, fin: 'gloss' }); add('gloss', G.lathe([[0, 9], [2, 6.4], [6, 3], [14.6, 0], [14.4, -0.8]], (x, y, z) => ((floor((atan2(z, x) / (2 * PI)) * 16 + 32) & 1) ? C.red : C.white), 32), M.t(cx, 60, cz)); ball(cx, 70, cz, 1.6, C.yellow); yield;
      for (let y = 13.5; y < 47; y += 4.4) { const a = -PI / 2 + ((y - 11.6) / 35.4) * 3.5 * PI; line([cx, y - 1.8, cz], [cx + (r - 1.5) * cos(a), y - 0.6, cz + (r - 1.5) * sin(a)], 0.3, C.yellow, { seg: 5, fin: 'gloss' }); } yield;
      // letter blocks stacked in the corner
      for (const [x, z, s, ch, c, ry, y] of [[117.2, -92, 4, 'R', C.green, 0, 0], [112.9, -92.2, 4, 'O', C.orange, 0.05, 0], [115.2, -92.2, 4, 'L', C.blue, 0.1, 4], [117.4, -87.8, 4, 'G', C.pink, 0, 0]]) prop('letterBlock', { s, ch, color: c }, at(x, y, z, ry)); yield;
      // rocket and mouse-hole corner between castle and desk
      shadowDisc(37, -86, 8); prop('rocket', { color: C.red }, at(37, 0, -86, 0.4, 1.9)); yield; prop('ball', { kind: 'basket' }, at(9, 0, -88)); yield; shadowDisc(9, -88, 3.6); yield;
      for (const k of [-1, 1]) box(21 + k * 3.4 - 0.45, 0, -95.2, 21 + k * 3.4 + 0.45, 6.6, -94, C.yellow, { fin: 'gloss' }); box(17, 6, -95.2, 25, 7, -93.9, C.yellow, { fin: 'gloss' }); add('gloss', G.extrude([[-2.4, -1.1], [2.4, -1.1], [2.4, 1.3], [-2.4, 0.1]], 0.8, '#ffd23f', '#ffdf6a'), M.t(21, 8.7, -94.4), { solid: false }); for (const [x, y, r] of [[21.8, 8.6, 0.42], [20.4, 8.1, 0.28], [22.7, 9.2, 0.25]]) add('gloss', G.disc(r, '#e8a51f', 10), M.mul(M.t(x, y, -93.97), M.rx(PI / 2)), { solid: false }); for (const k of [-1, 1]) { line([21 + k * 4.6, 0, -93.4], [21 + k * 4.6, 5.4, -93.4], 0.2, C.woodL, { seg: 6 }); bulb([21 + k * 4.6, 6, -93.4], '#ffd873', 0.6, 1.4); } box(17.6, 0, -92.6, 24.4, 0.16, -89.2, C.teal, { r: 0.07, solid: false }); patch(18.4, -92, 23.6, -89.8, 0.18, '#a6efe4'); lamp(21, 8, -93.6, 4, '#ffd873', 0.5);
    })(); yield;
    function sweepArch(x, z, r, h, d, c) { const pts = []; for (let i = 0; i <= 10; i++) { const a = PI - (i / 10) * PI; pts.push([x + r * cos(a), h - 1.8 + 2.8 * sin(a), z + 0.2]); } return G.tube([[x - r, 0, z + 0.2], ...pts, [x + r, 0, z + 0.2]], d, c, 6); }

    // ================= MUSIC CORNER =================
    yield* (function* music() {
      // floor piano
      box(83.4, 0, -36.6, 106.6, 0.3, 8.6, '#5a48c8', { r: 0.12, fin: 'gloss' }); shadowBox(83.4, -36.6, 106.6, 8.6); for (let i = 0; i < 15; i++) { const z = -35.6 + i * 2.9; box(92, 0.3, z, 105.8, 0.5, z + 2.7, i % 7 === 0 ? CANDY[(i / 7) * 3] : C.white, { fin: 'gloss', r: 0.08, solid: false }); patch(84.4, z, 91, z + 2.7, 0.33, CANDY[i % 8]); if (![2, 6].includes(i % 7) && i < 14) box(92, 0.5, z + 1.9, 100, 0.85, z + 3.8, '#3a2f6a', { fin: 'gloss', r: 0.1, solid: false }); } yield;
       
      // drums throw him high
      const drum = (x, z, s, c) => { shadowDisc(x, z, 5 * s); prop('drum', { color: c }, at(x, 0, z, 0.3, s)); }; drum(113, -3.5, 1.2, C.red); drum(114.4, 7, 1, C.sky); wedge(101.4, 0.3, -3.5, -PI / 2, 6, 11.2, 5.7, [C.yellow, C.cream]); yield;
      for (const r of [-0.5, 0.25]) line([108.5, 0.4, 5 + r * 4], [112.4, 5.4, 7 + r * 3], 0.25, C.woodL, { fin: 'gloss', seg: 6 }); yield;
      // boom box, guitar, xylophone, tambourine
      shadowBox(112, -27, 119, -10); const bm = at(115.8, 0, -18.4, -PI / 2), bb = (g, m, o) => add('gloss', G.xf(g, m), bm, o); bb(bev(17, 9.5, 6.5, 0.8, C.pink), M.t(0, 4.75, 0)); for (const s of [-1, 1]) { bb(G.cyl(3.3, 3.3, 0.5, '#4a3f7a', 18), M.mul(M.t(s * 5, 4.4, 3.3), M.rx(PI / 2)), { solid: false }); bb(G.cyl(0.9, 1.9, 0.7, C.yellow, 14), M.mul(M.t(s * 5, 4.4, 3.5), M.rx(PI / 2)), { solid: false }); } bb(bev(4.4, 2.6, 0.4, 0.1, '#bff2ff'), M.t(0, 4.4, 3.3), { solid: false }); for (let i = 0; i < 4; i++) bb(bev(0.9, 0.5, 0.7, 0.1, CANDY[i * 2]), M.t(-1.8 + i * 1.2, 7.6, 3.3), { solid: false }); bb(G.tube([[-6.5, 9.4, 0], [-6, 11.8, 0], [6, 11.8, 0], [6.5, 9.4, 0]], 0.4, C.white, 6), M.id(), { solid: false }); yield;
      prop('guitar', {}, at(114.4, 0, -43, PI / 2)); yield; prop('xylophone', {}, at(112.6, 0, -31.6, -PI / 2)); yield; prop('headphones', { color: C.teal }, at(115.4, 9.5, -23, 0.8)); yield; prop('outlet', {}, M.mul(at(119.6, 8, -10, -PI / 2), M.s(1)));
      // posters are hung by the main sheet of pictures
    })();

    // ================= DRY POOL, BRICK CITY, WINDOW SEAT =================
    yield* (function* west() {
      const cx = -84, cz = 54; shadowDisc(cx, cz, 17.6); add('gloss', G.lathe([[15.4, 5.7], [16.4, 6.05], [17.5, 5.4], [18, 4], [17.7, 3], [18, 2], [17.6, 0.7], [17, 0]], (x, y) => (y > 4.3 ? C.sky : y > 2.6 ? C.white : C.pink), 32), M.t(cx, 0, cz)); add('gloss', G.lathe([[0, 0.25], [5, 0.25], [9.4, 0.4], [12, 1.3], [13.9, 3], [15.4, 5.7]], (x, y, z) => { const r = hypot(x, z); return r < 5.2 ? '#fff3b0' : r < 9.6 ? '#9be8ff' : r < 12.2 ? '#5fd0ff' : r < 14 ? '#ffffff' : C.sky; }, 32), M.t(cx, 0, cz)); yield;
      for (let i = 0; i < 12; i++) { const a = i * 0.52 + 0.2; add('gloss', G.xf(G.extrude(G.star(1, 0.5), 0.12, C.yellow), M.rz(-PI / 2)), M.mul(M.t(cx + 18 * cos(a), 3.4, cz + 18 * sin(a)), M.ry(-a), M.rz(PI / 2), M.ry(PI / 2)), { solid: false }); } yield;
      add('gloss', G.xf(G.extrude(G.star(6.4, 3.2), 0.1, C.pink), M.rx(-PI / 2)), at(cx, 0.36, cz, 0.3), { solid: false }); add('gloss', G.xf(G.extrude(G.star(4.6, 2.3), 0.1, C.white), M.rx(-PI / 2)), at(cx, 0.4, cz, 0.3), { solid: false }); for (let i = 0; i < 10; i++) { const a = i * 0.628; add('gloss', G.disc(0.9, i % 2 ? C.violet : C.orange, 12), M.t(cx + 8.4 * cos(a), 0.46, cz + 8.4 * sin(a)), { solid: false }); } yield;
      wedge(-62.85, 0, 41.8, 2.094, 8, 16.05, 5.95, [C.orange, C.cream]); plank([-69.8, 5.95, 45.8], [-79.2, 0.46, 51.2], 8, [C.lime, C.cream], { t: 0.2 }); yield; 
      const dk = at(-93, 0.3, 61, 2.3, 1.15), d = G.empty(), b = (r, sx, sy, sz, x, y, z, c) => G.into(d, G.xf(G.sphere(r, c, 14, 9), M.mul(M.t(x, y, z), M.s(sx, sy, sz)))); b(3, 1, 0.75, 1.3, 0, 2.1, 0, C.yellow); b(1.8, 1, 1, 1, 0, 5, -2.2, C.yellow); b(0.85, 1.2, 0.45, 1.2, 0, 4.7, -4.1, C.orange); b(1.2, 0.9, 0.9, 1, 0, 3.1, 3.2, C.yellow); for (const k of [-1, 1]) { b(0.28, 1, 1.3, 1, k * 0.85, 5.6, -3.7, '#33264a'); b(1.5, 0.45, 0.7, 1.2, k * 2.8, 2.7, 0.6, '#ffc22a'); } add('gloss', d, dk); yield;  
      // toy chest and games in the corner
      shadowBox(-110, 79, -78, 95); prop('toyChest', { color: C.orange }, at(-94, 0, 87)); yield; prop('rocket', { color: C.teal }, at(-76, 0, 90, 0.3, 0.9)); yield;
      // brick city
      const tower = (x0, z0, x1, z1, y0, y1, c, o = {}) => { let y = y0, i = 0; while (y < y1 - 0.1) { const h = min(2.5, y1 - y); box(x0, y, z0, x1, y + h - 0.12, z1, i++ % 2 ? c : lighter(c, 0.14), { fin: 'gloss', r: 0.14, solid: false }); y += h; } collider.add(G.xf(G.box(x1 - x0, y1 - y0, z1 - z0, C.white), M.t((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2))); if (!o.flat) for (let x = x0 + 1.25; x < x1; x += 2.5) for (let z = z0 + 1.25; z < z1; z += 2.5) add('gloss', G.cyl(0.78, 0.78, 0.4, c, 8), M.t(x, y1, z), { solid: false }); shadowBox(x0, z0, x1, z1); for (let f = y0 + 2.5; f < y1 - 1.5 && !o.blind; f += 5) for (let x = x0 + 2.2; x < x1 - 1.5; x += 3.2) for (const s of [-1, 1]) add('gloss', G.box(1.5, 1.7, 0.12, '#d9f6ff'), M.t(x, f + 1.1, s < 0 ? z0 - 0.04 : z1 + 0.04), { solid: false }); for (let f = y0 + 2.5; f < y1 - 1.5 && !o.blind; f += 5) for (let z = z0 + 2.2; z < z1 - 1.5; z += 3.2) for (const s of [-1, 1]) add('gloss', G.box(0.12, 1.7, 1.5, '#d9f6ff'), M.t(s < 0 ? x0 - 0.04 : x1 + 0.04, f + 1.1, z), { solid: false }); }; yield;
      patch(-87.5, -25.5, -56.5, 25.5, 0.05, '#8fd66a'); tape([[-63.6, -25], [-63.6, -3]], 9, '#8a90b8'); tape([[-63.6, -24], [-63.6, -5]], 0.4, C.white, { dash: 1.6 }); yield;
      const para = (x0, z0, x1, z1, y, c) => box(x0, y, z0, x1, y + 1.25, z1, lighter(c, 0.2), { fin: 'gloss', r: 0.14 }); para(-69.9, 22.8, -57.4, 24, 6.5, C.red); para(-87.5, 22.8, -75, 24, 8.6, C.blue); para(-87.5, 14, -86.3, 22.8, 8.6, C.blue); para(-87.5, -22.8, -86.3, -14, 8.5, C.green); para(-87.5, -24, -75, -22.8, 8.5, C.green); tower(-69.9, 11.5, -57.4, 24, 0, 6.5, C.red); tower(-75, 14, -69.9, 24, 0, 6.5, C.lime, { flat: 1 }); tower(-87.5, 14, -75, 24, 0, 8.6, C.blue); tower(-87.5, 4, -75, 14, 0, 8.6, C.pink, { flat: 1 }); tower(-87.5, -6, -75, 4, 0, 12.5, C.yellow); tower(-87.5, -14, -75, -6, 0, 8.5, C.teal, { flat: 1 }); tower(-87.5, -24, -75, -14, 0, 8.5, C.green); yield;
      wedge(-63.6, 0, 3.3, PI, 9, 16.6, 6.5, [C.cream, C.peach]); wedge(-72.45, 6.5, 19, PI / 2, 10, 5.1, 2.1, [C.lime, C.cream]); wedge(-81.25, 8.6, 9, 0, 12.5, 10, 3.9, [C.pink, C.cream]); wedge(-81.25, 8.5, -10, PI, 12.5, 8, 4, [C.teal, C.cream]); plank([-87.5, 12.52, -1], [-97.2, 14.1, -1], 9, C.orange); yield;
   prop('toyCar', { color: C.red }, at(-74.1, 0, -10)); yield; prop('toyCar', { color: C.yellow }, at(-74.1, 0, -20, PI)); yield;
      for (const [x, z] of [[-72.9, 12.1]]) { cyl(x, 0, z, 0.4, 2, '#c98a4a', { fin: 'gloss', seg: 6 }); ball(x, 3.6, z, 1.9, C.green, { seg: 9, rings: 6 });  yield; } yield;
      // window seat, with somebody asleep on it
      box(-119.8, 0, -44, -97.4, 11.5, 24, C.white, { fin: 'gloss', r: 0.4 }); for (let i = 0; i < 4; i++) { box(-97.6, 1.4, -42 + i * 16.4, -96.9, 10.4, -27.4 + i * 16.4, '#ffd1e6', { solid: false }); ball(-96.7, 8.6, -34.7 + i * 16.4, 0.7, C.yellow, { seg: 8, rings: 6, solid: false });  yield; } shadowBox(-120, -44, -97, 24); box(-119.8, 11.5, -44, -97.2, 14, 24, '#ff9ec4', { r: 1.1 }); for (let i = 0; i < 11; i++) { patch(-119, -41.6 + i * 6, -98.6, -39.2 + i * 6, 14.03, '#ffc2da'); yield; } yield;
      box(-120, 29, -46, -112, 30, 26, C.white, { fin: 'gloss', r: 0.35 }); wedge(-113, 0, 36.6, 0, 10, 28, 14, [C.teal, '#a6efe4']); yield; 
      prop('pillow', { color: C.sky }, at(-102.5, 14, 15, 1.3, 0.6)); yield; prop('pillow', { color: C.yellow }, at(-116, 14, -39, 1.4, 0.75)); yield; prop('plant', { h: 14 }, at(-116, 30, -38, 0, 0.8)); yield; prop('plant', { h: 14 }, at(-116.4, 30, 8, 1, 0.6)); yield; prop('mug', { color: C.pink }, at(-117, 30, -18, 2)); yield;
      for (const [z, w] of [[-47, 12], [29, 12]]) { prop('curtain', { w, h: 40, color: '#ffb0d0' }, at(-117, 39, z, PI / 2)); yield; } yield;
      // orange road: from the plaza, past the pool, up to the sill
      track([[-19, 0.05, 61], [-30, 0.7, 62.5], [-46, 4.4, 69], [-64, 7.8, 75], [-84, 11.6, 76.2], [-101, 15.4, 75], [-112, 19, 67], [-115.2, 23, 53], [-115.4, 27.9, 37.5], [-115.4, 30.06, 29], [-115.4, 30.06, 25], [-115.4, 30.05, 21]], { color: C.orange, w: 4.4, post: (f) => (f.p[0] < -77 || f.p[0] > -57 ? null : 0) }); yield; for (const [x, y] of [[-84, 10.4], [-97, 13.4]]) { box(x - 0.5, y - 0.6, 74.5, x + 0.5, y + 0.4, 80, C.red, { fin: 'gloss' }); yield; } cbox(-41, 0, 67, 11, 1.4, 4.6, C.violet, { ry: 0.38, fin: 'gloss' }); cbox(-51, 0, 70.7, 11, 3.5, 4.6, C.teal, { ry: 0.33, fin: 'gloss' }); yield;
      prop('ball', { kind: 'soccer' }, at(-115.7, 0, -48)); yield; shadowDisc(-115.7, -48, 3.6);
    })();

    // ================= LAUNDRY HILLS =================
    yield* (function* laundry() {
      const blobs = [[31, 70], [37, 64], [45, 68], [40, 76], [31, 80], [48, 78], [36, 71], [44, 84], [28, 74]], hh = (x, z) => { const d = min(1, hypot((x - 38) / 16.5, (z - 74) / 14)), q = 1 - d * d; const y = 6.6 * q * q + 0.35 * q * (sin(x * 0.9 + z * 0.5) + sin(z * 1.1 - x * 0.4)) - (d >= 0.98 ? 0.15 : 0.02); return y > 4.9 ? 4.9 + (y - 4.9) * 0.15 : y; }, cs = [C.sky, C.pink, C.yellow, C.lime, C.violet, C.orange, C.white, C.teal, C.red]; yield;
      shadowDisc(38, 74, 13.5); hill(21, 59.5, 55, 88.5, 26, 22, hh, (x, z) => { let b = 0, bd = 1e9; blobs.forEach(([u, v], i) => { const d = hypot(x - u, z - v) + 1.1 * sin(x * 0.42 + i) + 0.8 * sin(z * 0.5 + i); if (d < bd) { bd = d; b = i; } }); const s = b === 0 || b === 4 ? floor(x / 1.8) & 1 : b === 2 || b === 7 ? floor(z / 1.8) & 1 : 0; return s ? lighter(cs[b], 0.55) : cs[b]; }, { mat: 'FABRIC', fine: 3, soft: true }); yield;
      prop('sock', { color: C.red }, at(33, hh(33, 66) + 0.1, 66, 0.4, 1, -0.4)); yield; prop('cap', { color: C.blue, tall: 2 }, at(38, 4.75, 74, 2.6)); yield; shadowBox(22, 83, 33, 95); prop('sneaker', { color: C.red }, at(24.5, 0, 88.3, 0.05, 1.1)); yield; prop('sneaker', { color: C.red }, at(29.4, 0, 88.3, -0.08, 1.1)); yield; 
      shadowBox(42, 86, 54.6, 95); prop('backpack', { color: C.teal }, at(48, 0, 90));
    })();

    // ================= THE HALLWAY =================
    yield* (function* hall() {
      box(-10, 0, 100, 26, 0.25, 122, '#8a5cff', { r: 0.1 }); for (let i = 0; i < 4; i++) patch(-8 + i * 2, 102 + i * 2, 24 - i * 2, 120 - i * 2, 0.29 + i * 0.035, [C.yellow, '#8a5cff', C.pink, '#8a5cff'][i]); yield;
      cyl(18, 0.8, 114, 6.6, 2.6, '#f4f7ff', { fin: 'gloss', seg: 26, top: 6.3 }); cyl(18, 0.3, 114, 6.8, 0.9, '#5a48c8', { fin: 'gloss', seg: 26 }); add('gloss', G.disc(2, C.teal, 18), M.t(18, 3.44, 114), { solid: false }); add('gloss', G.disc(0.6, glow('#7dffcf', 0.9), 10), M.t(18, 3.47, 109.8), { solid: false }); wedge(9.6, 0, 105.1, -2.386, 7, 11, 3.4, C.teal); yield; 
      lights([-22, 40, 129], [34, 40, 129], 3, 12); box(-24, 0, 130, 36, 5, 131, C.white, { fin: 'gloss' }); box(-24, 16, 130, 36, 17.6, 131, C.pink, { fin: 'gloss' }); yield;
      prop('sneaker', { color: C.yellow }, at(31.5, 0, 126, 0.1, 1.15)); yield; prop('sneaker', { color: C.yellow }, at(26, 0, 126.6, -0.1, 1.15)); yield; prop('ball', { kind: 'soccer' }, at(31.4, 0, 99.8)); yield; lamp(6, 60, 112, 30, '#ffd873', 0.25);
    })(); yield;

    // ================= THE UNDERBOARDS =================
    layer = 'u';
    const CY = -1.4, INS = ['#ff9ccb', '#ffb1d8', '#ff8dbf'];
    // room below: puffy pink wool between wooden posts. doors: [side, from, to, height]
    function cave(x0, x1, z0, z1, floorC, doors, o = {}) {
      const y0 = YU, H = CY - YU; panel([x0, y0, z0], [1, 0, 0], [0, 0, 1], x1 - x0, z1 - z0, [0, 1, 0], floorC, { step: 4, stepV: 8 });
      panel([x0, CY, z0], [1, 0, 0], [0, 0, 1], x1 - x0, z1 - z0, [0, -1, 0], (a, b, i) => (i % 2 ? '#c98d55' : '#d99a5e'), { step: 6, stepV: 60 });
      for (let x = x0 + 8; x < x1 - 3; x += 14) box(x - 0.7, CY - 1.6, z0, x + 0.7, CY, z1, '#e5a864', { r: 0.15 });
      for (const [s, p, u, L, f] of [['n', [x0, z0], [1, 0], x1 - x0, [0, 1]], ['s', [x0, z1], [1, 0], x1 - x0, [0, -1]], ['w', [x0, z0], [0, 1], z1 - z0, [1, 0]], ['e', [x1, z0], [0, 1], z1 - z0, [-1, 0]]]) {
        const hs = doors.filter((d) => d[0] === s).map((d) => [d[1] - (u[0] ? x0 : z0), 0, d[2] - (u[0] ? x0 : z0), d[3]]), pos = (a, y, d) => [p[0] + u[0] * a + f[0] * d, y0 + y, p[1] + u[1] * a + f[1] * d]; collider.add((() => { const g = G.empty(), c = [0, L]; hs.forEach((h) => c.push(h[0], h[2])); c.sort((a, b) => a - b); for (let i = 0; i < c.length - 1; i++) { const a = c[i], b = c[i + 1], h = hs.find((q) => (a + b) / 2 > q[0] && (a + b) / 2 < q[2]), lo = h ? h[3] : 0; if (b - a > 0.01 && lo < H) Q(g, pos(a, lo, 0.5), pos(b, lo, 0.5), pos(b, H, 0.5), pos(a, H, 0.5), C.white); } return g; })());
        const cuts = [0, L]; for (let a = 8; a < L - 3; a += 8) if (!hs.some((h) => a > h[0] - 2.5 && a < h[2] + 2.5)) cuts.push(a); for (const h of hs) cuts.push(max(0, h[0]), min(L, h[2])); cuts.sort((a, b) => a - b);
        for (let i = 0; i < cuts.length - 1; i++) {
          const a = cuts[i], b = cuts[i + 1], h = hs.find((q) => (a + b) / 2 > q[0] && (a + b) / 2 < q[2]), lo = h ? h[3] : 0, n = h ? 1 : 3; if (b - a < 0.1) continue;
          if (H - lo > 0.3) add('matte', G.grid(o.flat ? 1 : 4, n * 4, (q, v) => { const w = v * n, k = w - floor(w - 1e-6), e = sin(k * PI) * 0.8 * (0.35 + 0.65 * sin(q * PI)), P0 = pos(MC.lerp(a, b, q), lo + (H - lo) * v, 0.1 + e); return [P0, V.norm([f[0] * 0.9 + u[0] * (q - 0.5) * 0.8, -cos(k * PI) * 0.75, f[1] * 0.9 + u[1] * (q - 0.5) * 0.8])]; }, (o.wool || INS)[i % 3]), null, { solid: false });
          if (i) { const [px, , pz] = pos(a, 0, 0.3); cbox(px, y0, pz, u[0] ? 1.5 : 1.3, H, u[1] ? 1.5 : 1.3, '#f0b573', { r: 0.15, solid: false }); }
        }
        for (const h of hs) if (abs(h[3] - 7.4) < 0.01) { const g = G.empty(), m = (h[0] + h[2]) / 2, w2 = (h[2] - h[0]) / 2, q = (k) => { const a = PI * (k / 8); return [m + w2 * cos(a) * 0.99, 7.2 * 0.45 + 7.2 * 0.55 * sin(a)]; }; for (let k = 0; k < 8; k++) { const [a0, b0] = q(k), [a1, b1] = q(k + 1); Q(g, pos(a0, b0, 0.35), pos(a1, b1, 0.35), pos(a1, 7.5, 0.35), pos(a0, 7.5, 0.35), C.yellow, [f[0], 0, f[1]]); } add('gloss', g); }
        for (const h of hs) { const a = pos(h[0], h[3], 0.3), b = pos(h[2], h[3], 0.3); box(min(a[0], b[0]) - 0.6, a[1] - 0.2, min(a[2], b[2]) - 0.6, max(a[0], b[0]) + 0.6, a[1] + 1, max(a[2], b[2]) + 0.6, C.yellow, { fin: 'gloss', r: 0.2 }); }
      }
    }
    // tunnel: flat floor, arched roof, a glowing ring now and then
    function tunnel(pts, { w = 10, h = 7.2, floor: fc = ['#8b7bd8', '#9a8be6'], wall = ['#b9c6ea', '#a9b8e2'], ring = CANDY, every = 4, fin = 'gloss' } = {}) {
      const fr = path(pts, 3), hw = w / 2, arc = []; for (let i = 0; i <= 8; i++) { const a = PI * (i / 8); arc.push([hw * cos(a) * 1.02, h * 0.45 + h * 0.55 * sin(a), -cos(a), -sin(a)]); }
      sweep(fr, (f, i) => { const c = wall[i % wall.length], o = [[-hw, 0.03, hw, 0.03, 0, 1, fc[i % fc.length]], [hw, 0, arc[0][0], arc[0][1], -1, 0.1, c], [-hw, 0, arc[8][0], arc[8][1], 1, 0.1, c]]; for (let k = 0; k < 8; k++) o.push([arc[k][0], arc[k][1], arc[k + 1][0], arc[k + 1][1], arc[k][2], arc[k][3], c, arc[k + 1][2], arc[k + 1][3]]); return o; }, fin);
      fr.forEach((f, i) => { if (i % every !== 2) return; const c = ring[((i / every) | 0) % ring.length], pts2 = [[hw, 0.1], [hw, h * 0.45], ...arc.slice(1, 8).map((a) => [a[0], a[1]]), [-hw, h * 0.45], [-hw, 0.1]].map(([d, y]) => { const q = 0.97; return [f.p[0] + f.R[0] * d * q + f.U[0] * y, f.p[1] + y * (y > 3 ? 0.97 : 1), f.p[2] + f.R[2] * d * q]; }); add('matte', G.tube(pts2, 0.16, glow(c, 0.9), 4), null, { solid: false }); lamp(f.p[0], f.p[1] + h * 0.8, f.p[2], 4.5, c, 0.3); });
      return fr;
    }
    const col2 = (a, b) => (x, z, i, j) => ((i + j) % 2 ? a : b);
    yield* (function* under() {
      // three ways down
      const shaft = (x0, x1, z0, z1, c) => { const g = G.empty(); if (x1 - x0 > z1 - z0) for (const [z, s] of [[z0, 1], [z1, -1]]) Q(g, [x0, YU, z], [x1, YU, z], [x1, 0, z], [x0, 0, z], c, [0, 0, s]); else for (const [x, s] of [[x0, 1], [x1, -1]]) Q(g, [x, YU, z0], [x, YU, z1], [x, 0, z1], [x, 0, z0], c, [s, 0, 0]); add('matte', g, null, { layer: 'd', cast: false }); };
      plank([VENT.x0, 0.01, -32.5], [VENT.x1, YU, -32.5], 7, ['#cfd9f2', '#b5c4ea'], { layer: 'd', fin: 'gloss', seg: 2.6 }); shaft(VENT.x0, VENT.x1, VENT.z0, VENT.z1, '#b9c4ea'); for (let i = 0; i < 6; i++) { const x = VENT.x0 + 5 + i * 5, y = -((x - VENT.x0) * 14) / 30; for (const z of [-35.8, -29.2]) line([x, y, z], [x, -0.1, z], 0.16, glow(CANDY[i], 0.85), { layer: 'd' }); } yield;
      plank([48, 0.01, 51.6], [20, YU, 51.6], 6, ['#e8a95e', '#f2bd78'], { layer: 'd', seg: 2.4 }); shaft(19.8, BOARD.x1, BOARD.z0, BOARD.z1, '#c98a54'); for (let i = 0; i < 5; i++) { const x = 44 - i * 5; for (const z of [48.8, 54.4]) bulb([x, -1.4 - max(0, (44 - x) * 0.18), z], CANDY[i + 1], 0.26); } yield;
      for (const [x0, x1, z0, z1] of [[VENT.x1, VENT.x1, VENT.z0, VENT.z1]]) add('matte', Q(G.empty(), [x0, CY - 0.4, z0], [x0, CY - 0.4, z1], [x0, 0, z1], [x0, 0, z0], '#c98a54', [-1, 0, 0]), null, { layer: 'd' }); add('matte', Q(G.empty(), [24, CY - 0.4, 48.6], [24, CY - 0.4, 54.6], [24, 0, 54.6], [24, 0, 48.6], '#c98a54', [1, 0, 0]), null, { layer: 'd' }); yield;
      // cardboard tube from under the bed
      const tb = path([[99, 0.02, 68.4], [99, -7, 54.2], [99, YU + 0.02, 40]], 3), rr = 2.9; sweep(tb, (f, i) => { const o = [[-1.7, 0, 1.7, 0, 0, 1, i % 2 ? '#e0a868' : '#d79c5a'], [1.7, -0.05, 1.6, 0.52, -1, 0.1, '#d79c5a'], [-1.7, -0.05, -1.6, 0.52, 1, 0.1, '#d79c5a']]; for (let k = 0; k < 12; k++) { const a0 = -0.98 + (k / 12) * 5.1, p = (a) => [rr * cos(a), rr + rr * sin(a)], [d0, y0] = p(a0), [d1, y1] = p(a0 + 5.1 / 12); o.push([d0, y0, d1, y1, -cos(a0), -sin(a0), (k + i) % 6 ? '#e6b377' : '#d79c5a', -cos(a0 + 0.425), -sin(a0 + 0.425)]); o.push([d0 * 1.05, (y0 - rr) * 1.05 + rr, d1 * 1.05, (y1 - rr) * 1.05 + rr, cos(a0), sin(a0), '#cf9450']); } return o; }, 'matte', { layer: 'd' }); yield;
      { // floor pieces that fit the hole snugly round the tube, so that nobody slips down the outside
        const g = G.empty(), half = (z) => { let q = tb[0], r = tb[0]; for (let i = 1; i < tb.length; i++) { const u = tb[i - 1].p || tb[i - 1], v = tb[i].p || tb[i]; if ((u[2] - z) * (v[2] - z) <= 0 && u[2] !== v[2]) { const k = (z - u[2]) / (v[2] - u[2]), cy = u[1] + (v[1] - u[1]) * k + rr; return cy > rr - 0.1 ? 2.9 : Math.abs(cy) < rr ? max(Math.sqrt(rr * rr - cy * cy), cy > 0 ? 2.1 : 0) : 0; } } return 0; };
        for (let z = 52.9; z < 67.5; z += 0.73) { const z1 = Math.min(67.6, z + 0.73), a = half(z) && half(z) + 0.08, b = half(z1) && half(z1) + 0.08; for (const sd of [-1, 1]) Q(g, [99 + sd * 3.2, -0.01, z], [99 + sd * a, -0.01, z], [99 + sd * b, -0.01, z1], [99 + sd * 3.2, -0.01, z1], '#c08a62', [0, 1, 0]); }
        add('matte', g, null, { cast: false });
      } yield;
            shaft(TUBE.x0, TUBE.x1, 53, 67.5, '#c98a54'); add('matte', Q(G.empty(), [96, -1.3, 53], [102, -1.3, 53], [102, 0, 53], [96, 0, 53], '#c98a54', [0, 0, 1]), null, { layer: 'd', cast: false }); yield;

      // ---- the village ----
      cave(-36, 24, -56, -8, col2('#a98bdc', '#b79bea'), [['w', -36, -29, 12.6], ['e', -31, -21, 7.4], ['n', 8.4, 18.6, 7.4], ['s', -24.6, -14.4, 7.4]]); yield;
      const y = YU, S = (n, o, x, z, r = 0, s = 1, dy = 0) => prop(n, o, at(x, y + dy, z, r, s)), win = (x, yy, z, w, h, ry = 0, c = WARM) => add('matte', G.box(w, h, 0.25, c), at(x, y + yy, z, ry), { solid: false });
      // the round square: a paved ring, a fountain of buttons and a marble
      for (const [r, c] of [[12.5, '#ffd9a0'], [11.9, '#ffe9c4'], [7, '#ffcf8a']]) add('matte', G.disc(r, c, 28), M.t(-7, y + 0.05 + (12.5 - r) * 0.05, -31), { solid: false }); cyl(-7, y, -31, 3.4, 1.2, C.sky, { fin: 'gloss', seg: 20, top: 3.8 }); cyl(-7, y + 1.23, -31, 3.2, 0.12, '#bff2ff', { fin: 'gloss', seg: 18 }); prop('spool', { color: C.pink }, at(-7, y + 1.2, -31, 0, 1.6)); yield; cyl(-7, y + 3.4, -31, 2, 0.4, C.yellow, { fin: 'gloss', seg: 16 }); ball(-7, y + 4.7, -31, 1.1, glow('#7fe9ff', 0.6)); lamp(-7, y + 4.7, -31, 5, '#7fe9ff', 0.4); yield;
      // houses: a trainer, a teacup, a tin and a milk carton
      const door = (x, z, r, s = 1, c = C.red) => { add('gloss', G.xf(bev(1.9 * s, 2.7 * s, 0.35, 0.15, c), M.t(0, 1.35 * s, 0)), at(x, y, z, r), { solid: false }); add('gloss', G.xf(G.sphere(0.16 * s, C.yellow, 6, 4), M.t(0.6 * s, 1.3 * s, 0.3)), at(x, y, z, r), { solid: false }); };
      S('sneaker', { color: C.teal }, -27.4, -52.4, -PI / 2 - 0.1, 1.35); for (const k of [-3.4, 0, 3.4]) win(-27.4 + k, 3.2, -49.4 - k * 0.1, 1.3, 1.5, -0.1); cyl(-30.4, y + 5, -52.4, 0.6, 5, C.orange, { seg: 8 }); lamp(-27, y + 3, -48, 6, '#ffd873', 0.35); yield;
      S('mug', { color: C.orange }, -15.6, -51.6, 0.6, 1.9); add('gloss', G.cyl(0.4, 4.4, 2.6, C.red, 18), M.t(-15.6, y + 8.4, -51.6)); door(-15, -48.5, 0.15, 1.1, C.violet); win(-17.4, 4.6, -48.9, 1.3, 1.3, -0.5); win(-13.6, 4.8, -49, 1.3, 1.3, 0.65); lamp(-15, y + 4, -47.6, 5, '#ffd873', 0.4); yield;
      S('can', { color: C.lime }, -9, -52.4, 0, 1.7); add('gloss', G.cyl(0, 3.2, 2.2, C.blue, 16), M.t(-9, y + 9.2, -52.4)); door(-8.8, -50.1, 0.1, 1, C.orange); win(-7.4, 5.2, -50.6, 1.2, 1.3, 0.6); win(-10.4, 5.4, -50.6, 1.2, 1.3, -0.5); S('cereal', { color: C.pink, name: 'YUM' }, 22.3, -50.6, -PI / 2, 0.85); door(20.9, -48.2, -PI / 2, 1, C.teal); win(21.05, 6, -52.1, 1.4, 1.5, -PI / 2); win(21.05, 6, -49, 1.4, 1.5, -PI / 2); lamp(19.8, y + 5, -50.6, 5, '#ffd873', 0.4); yield;
      // shoe box terrace with a roof garden, up a comb of ramps
      box(13.4, y, -19.4, 23.6, y + 5, -8.5, C.violet, { r: 0.3 }); box(13.4, y + 4.4, -19.7, 23.6, y + 5.2, -8.5, C.yellow, { r: 0.1 }); for (const x of [15.4, 21.6]) { win(x, 2.6, -19.55, 1.6, 1.8); lamp(x, y + 2.6, -20.8, 3.4, '#ffd873', 0.4); } door(18.5, -19.6, PI, 1, C.pink); wedge(5.1, y, -12, -PI / 2, 7.2, 16.8, 5.2, [C.pink, C.cream]); S('plant', { h: 5 }, 21.8, -10.4, 0, 1, 5.2); yield;
      // village life: spool tables, matchbox bed, cheese shop, mice
      S('spool', { color: C.red }, -32.6, -11.8, 0, 1.3); S('button', { color: C.sky }, -32.8, -14.6, 0, 1.2); S('button', { color: C.yellow }, -29.8, -11, 0, 1.2); mouseling(-33, y + 0.2, -15, 2.9, 0.95, '#d9b48a', C.blue); mouseling(-29.4, y + 0.2, -11, -1.5, 0.9, '#f3efe8', C.red); mouseling(-19.7, y, -49.6, 3.1, 1, '#a8a2b8', C.yellow); mouseling(1, y, -54, 3.4, 0.85, '#c98f5e', C.pink); mouseling(22.4, y + 5.2, -18, -2.4, 0.9, '#f0d9b8', C.teal); yield;
      const ch = G.extrude([[-3.4, -1.6], [3.4, -1.6], [3.4, 1.6], [-3.4, 0.2]], 4.4, '#ffd23f', '#ffdf6a'); add('gloss', ch, at(21.6, y + 1.6, -43.2, -PI / 2)); for (const [x, yy, z] of [[19.37, 1.3, -44.8], [19.37, 1.9, -42.2], [19.37, 0.8, -41.4]]) add('gloss', G.disc(0.45, '#e8a51f', 8), M.mul(M.t(x, y + yy, z), M.rz(PI / 2)), { solid: false }); yield;
      box(-6.6, y, -55.4, -0.6, y + 1.5, -51, C.sky, { r: 0.15 }); box(-6.2, y + 1.5, -55, -1, y + 1.9, -51.4, C.cream, { r: 0.15 }); box(-6.2, y + 1.7, -55.1, -3, y + 2.2, -51.3, C.red, { r: 0.2 }); prop('pillow', { color: C.white }, at(-1.9, y + 1.9, -53.2, PI / 2, 0.13), { solid: false }); yield;

      for (const [a, b] of [[[-35, -4, -40], [22, -4, -24]], [[-30, -4, -55], [6, -4, -9]], [[20, -4, -55], [-24, -4, -10]]]) lights(a, b, 1.6, 12, ['#ffd873', '#ffb35a', '#ff9ccb', '#9be8ff'], '#7a5a9a'); for (const [x, z] of [[-18, -31], [4, -31], [-7, -20], [-7, -42]]) { cyl(x, y, z, 0.14, 4.6, C.woodL, { seg: 5, solid: false }); bulb([x, y + 5, z], '#ffd873', 0.55, 1.5); } yield;
      // ---- the pipe works ----
      tunnel([[-19.5, YU, -8], [-19.5, YU, -3], [-21.4, YU, 10], [-19.5, YU, 24], [-19.5, YU, 30]], { floor: ['#e8b070', '#f0bd80'], wall: ['#8fd9cf', '#7fcfc6'], ring: [C.yellow, C.orange, C.pink] }); yield; 
      cave(-40, 20, 30, 78, col2('#5fb8c9', '#6cc6d6'), [['n', -24.6, -14.4, 7.4], ['e', 48.6, 54.6, 7.6]], { wool: ['#ffc46b', '#ffd286', '#ffb95a'] }); yield;
      const pc = [[-26, YU + 0.25, 63.1], [-10, YU + 0.25, 63.1], [6, YU + 0.25, 63.1]], R0 = 7.6; sweep(path(pc, 4), (f, i) => { const o = []; for (let k = 0; k < 12; k++) { const a0 = -PI / 2 - 1.25 + (k / 12) * 2.5, a1 = a0 + 2.5 / 12, p = (a, r) => [r * cos(a), R0 + r * sin(a)]; o.push([...p(a0, R0), ...p(a1, R0), -cos(a0), -sin(a0), i % 3 === 1 ? '#ffb06a' : '#ff9550', -cos(a1), -sin(a1)]); o.push([...p(a0, R0 + 0.35), ...p(a1, R0 + 0.35), cos(a0), sin(a0), '#e0703a', cos(a1), sin(a1)]); } for (const a of [-PI / 2 - 1.25, -PI / 2 + 1.25]) o.push([R0 * cos(a), R0 + R0 * sin(a), (R0 + 0.35) * cos(a), R0 + (R0 + 0.35) * sin(a), 0, 1, C.yellow]); return o; }, 'gloss'); yield;
      for (const [z, r, c] of [[32.4, 1.2, C.red], [35.8, 0.8, C.yellow], [66.8, 1.1, C.blue], [69.2, 0.6, C.lime]]) add('gloss', G.tube([[-39.4, CY - 2.4, z], [19.4, CY - 2.4, z]], r, c, 10), null, { solid: false }); for (const [x, z, c] of [[-37.9, 32.4, C.red], [17.9, 32.4, C.red]]) { add('gloss', G.tube([[x, YU, z], [x, CY - 2.4, z]], 1.2, c, 10)); } for (const [x, z] of [[-30, 33.8], [-4, 33.8], [-20, 66.4]]) { add('gloss', G.xf(G.torus(1.5, 0.3, C.yellow, 16, 6), M.rx(PI / 2)), M.t(x, CY - 3.6, z + 0.6), { solid: false }); line([x - 1.5, CY - 3.6, z + 0.6], [x + 1.5, CY - 3.6, z + 0.6], 0.2, C.yellow, { fin: 'gloss' }); } yield;
      box(-39.4, YU, 70.6, 10.6, YU + 5, 77.4, C.yellow, { fin: 'gloss' }); box(-39.4, YU + 4.9, 70.3, 10.7, YU + 5.6, 77.4, C.pink, { fin: 'gloss' }); cyl(14.4, YU, 73, 3, 0.7, C.teal, { fin: 'gloss', seg: 18, solid: false }); updrafts.push({ min: [11, YU, 69.4], max: [18.4, YU + 7.6, 77], speed: 12, color: '#e8fbff' }); lights([-38, -4, 34], [18, -4, 70], 1.2, 12); lights([-38, -4, 76], [18, -4, 36], 1.2, 12); yield;
      dustBunny(15.2, YU, 32.6, 4, 1, '#a9d8c0'); mouseling(-38.4, YU, 58, 1.6, 1, '#e8c79a', C.orange); prop('spool', { color: C.violet }, at(18, YU, 58, 0, 1.4)); yield;
      // ---- the coin vault ----
      tunnel([[24, YU, -26], [30, YU, -26], [43, YU, -21.6], [54, YU, -9], [63.5, YU, 6], [74, YU, 16], [82, YU, 18]], {}); yield; 
      cave(82, 116, 2, 40, col2('#7a6ae0', '#8878ee'), [['w', 12.9, 23.1, 7.4], ['s', 96, 102, 6.6]], { wool: ['#c9a2ff', '#b98df5', '#d6b6ff'] }); yield;
      const heap = (cx, cz, r, h) => hill(cx - r, cz - r, cx + r, cz + r, 18, 18, (x, z) => { const d = min(1, hypot(x - cx, z - cz) / r); return YU - (d >= 1 ? 0.2 : 0.05) + h * (1 - d * d) * (1 - d * d); }, (x, z) => ['#ffcf3a', '#ffc62e', '#ffd84f'][abs(floor(x * 7.3 + z * 3.1)) % 3], { fin: 'metal' }); heap(107, 13, 9.5, 4.4); yield;
      for (let i = 0; i < 90; i++) { const a = rnd() * 6.28, d = Math.sqrt(rnd()) * 9, x = 107 + cos(a) * d, z = 13 + sin(a) * d, q = min(1, d / 9.5), yy = YU + 4.4 * (1 - q * q) * (1 - q * q); if (x > 115 || z < 3) continue; add('gloss', G.cyl(0.75, 0.75, 0.16, i % 6 === 0 ? '#e8edf8' : i % 9 === 0 ? '#ff9a5a' : '#ffdf5a', 10), at(x, yy + 0.12, z, 0, 1, rnd() - 0.5, rnd() - 0.5), { solid: false });  yield; } yield;
      add('gloss', G.xf(G.torus(1.7, 0.3, '#ffd23f', 20, 8), M.rx(1.2)), M.t(89.4, YU + 1.7, 4.6)); add('gloss', G.sphere(1, glow('#7fe9ff', 0.5), 6, 4), M.mul(M.t(89.4, YU + 4, 5), M.s(1.1, 1.2, 1.1)), { solid: false }); lamp(89.4, YU + 4, 5, 5, '#7fe9ff', 0.45); for (const [x, z, c] of [[84.4, 37.6, '#ff7ab8'], [114, 38, '#7dffcf'], [84.6, 4.6, '#ffd873'], [114.2, 27.6, '#9b8cff']]) { ball(x, YU + 1.1, z, 1.1, glow(c, 0.5)); lamp(x, YU + 1.2, z, 5, c, 0.4); } add('gloss', G.xf(G.merge(G.torus(1.6, 0.4, '#ffd23f', 16, 6), G.xf(G.box(5.4, 0.5, 0.7, '#ffd23f'), M.t(4.2, 0, 0)), G.xf(G.box(0.7, 0.5, 1.5, '#ffd23f'), M.t(5.9, 0, 0.9)), G.xf(G.box(0.7, 0.5, 1.1, '#ffd23f'), M.t(4.5, 0, 0.8))), M.mul(M.t(0, 0.4, 0), M.ry(0.5))), M.t(88, YU, 28), { solid: false }); prop('coin', { r: 3.4 }, M.mul(at(114.5, YU + 3.3, 34, 0.6), M.rx(1.35)), { solid: false }); yield; lights([84, -4, 4], [114, -4, 38], 1.4, 9, ['#ffd873', '#ff9ccb', '#9be8ff']); yield; 
      // ---- to the wall ----
      tunnel([[13.5, YU, -56], [13.5, YU, -60], [13.5, YU, -76], [13.5, YU, -83]], { floor: ['#ffb1d8', '#ff9ccb'], wall: ['#e9b06e', '#dfa35f'], ring: [C.sky, C.lime, C.yellow], fin: 'matte' }); cave(7, 31, -95.4, -83, col2('#ffb1d8', '#ff9ccb'), [['s', 8.4, 18.6, 7.4], ['n', 8, 30, 11]]);
    })(); yield;

    // ================= INSIDE THE WALL =================
    layer = 'w';
    yield* (function* inside() {
      const zb = -106, zf = -95.5, wood = '#e8ae6c'; let i = 0;
      const pf = (x0, x1, y0, y1, holes = []) => panel([x0, y0, zf], [1, 0, 0], [0, 1, 0], x1 - x0, y1 - y0, [0, 0, -1], (a, b, q) => (q % 2 ? '#d79c62' : '#dfa66c'), { step: 8, stepV: 20, holes: holes.map((h) => [h[0] - x0, h[1] - y0, h[2] - x0, h[3] - y0]) });
      pf(6, 46, YU, 0, [[8, YU, 30, YU + 11]]); pf(-68, 60, 0, 64, [[18, 0, 24, 6], [-66, 29, -59, 36], [47, 48, 55, 56]]); yield;
      // pink wool at the back between the studs, wires with fairy lights in front of it
      const bay = (x0, x1, y0, y1) => { const n = Math.round((y1 - y0) / 7); add('matte', G.grid(3, n * 3, (q, v) => { const w = v * n, k = w - floor(w - 1e-6), e = sin(k * PI) * (0.3 + 0.7 * sin(q * PI)); return [[MC.lerp(x0, x1, q), MC.lerp(y0, y1, v), zb + 0.2 + e], V.norm([(0.5 - q) * -0.8, -cos(k * PI) * 0.75, 0.9])]; }, INS[i++ % 3]), null, { solid: false }); };
      for (let x = -68; x < 60; x += 16) { bay(x, x + 16, x >= 6 && x < 46 ? YU : 0, 64); if (x > -68) box(x - 0.8, x >= 6 && x < 47 ? YU : 0, zb, x + 0.8, 64, zb + 1.5, wood, { r: 0.15, solid: false }); } yield;
      collider.add(Q(G.empty(), [-68, YU, zb + 0.6], [60, YU, zb + 0.6], [60, 64, zb + 0.6], [-68, 64, zb + 0.6], C.white)); yield;
      const end = (x, y0, y1, s, c = wood) => panel([x, y0, zb], [0, 0, 1], [0, 1, 0], zf - zb, y1 - y0, [s, 0, 0], c, { step: 11, stepV: 12 }); end(-68, 0, 64, 1); end(60, 48, 64, -1); end(6, YU, -1.2, 1); end(46, YU, 47.9, -1, '#ffd195'); panel([-68, 64, zb], [1, 0, 0], [0, 0, 1], 128, 10.5, [0, -1, 0], wood, { step: 32 }); yield;
      panel([6, YU, zb], [1, 0, 0], [0, 0, 1], 40, 10.5, [0, 1, 0], col2('#a98bdc', '#b79bea'), { step: 5, stepV: 5.25 }); yield;
      box(-68, -1.2, zb, 46, 0, -94.9, '#f0bb7a', { r: 0.05 }); for (let x = -2; x < 34; x += 6) patch(x, zb + 0.6, x + 3, zf - 0.1, 0.06, '#e2a866'); yield;
      // long ramp to the desk
      plank([-3, 0.02, (zb + zf) / 2], [-59, 29, (zb + zf) / 2], 10.4, ['#ffd195', '#ffc27a'], { seg: 3 }); box(-68, 28, zb, -58.8, 29, -94.9, C.teal, { r: 0.1 }); yield;  
      // the warm shaft, and the landing at the top
      updrafts.push({ min: [36.6, 0, zb], max: [45.6, 51.5, zf], speed: 17, color: '#ffd6a0' }); for (let k = 0; k < 6; k++) box(37 + k * 1.5, 0, zb + 1.5, 37.8 + k * 1.5, 0.12, zf - 1, glow('#ff8f4a', 0.75), { r: 0, solid: false }); lamp(41, 1, -101, 8, '#ff9f5a', 0.45); lamp(41, YU + 3, -101, 7, '#ffd873', 0.4); for (let y = 6; y < 48; y += 7) { for (const x of [36.7]) add('matte', G.tube([[x, y, zb + 1.2], [x + 9, y, zb + 1.2]], 0.16, glow(CANDY[((y + 8) / 7) & 7], 0.9), 4), null, { solid: false }); lamp(41, y, zb + 1.6, 5, CANDY[((y + 8) / 7) & 7], 0.35); } yield;
      end(45, 0, 46.9, -1, '#ffd195'); box(45, 46.8, zb, 60, 48, -94.9, '#ffb7d3', { r: 0.1 }); yield; 
      for (const [a, b] of [[[-66, 40, -104.4], [0, 14, -104.4]], [[0, 8, -104.4], [34, 8, -104.4]], [[-66, 52, -104.4], [34, 46, -104.4]], [[8, -4, -104.4], [36, -4, -104.4]], [[46, 58, -104], [60, 56, -104]]]) lights(a, b, 1.5, max(5, Math.round(hypot(b[0] - a[0], b[1] - a[1]) / 6)), ['#ffd873', '#ff9ccb', '#9be8ff', '#b8f28a'], '#7a5a9a'); yield; 
      add('gloss', G.tube([[-66, 38, zb + 2], [-20, 38, zb + 2], [-14, 34, zb + 2], [-14, 24, zb + 2]], 0.9, C.sky, 8), null, { solid: false }); add('gloss', G.tube([[30, 60, zb + 2], [30, 14, zb + 2], [24, 10, zb + 2], [10, 10, zb + 2]], 0.8, C.orange, 8), null, { solid: false }); yield;
      mouseling(9, 0, -104.4, 2.6, 1, '#d9b48a', C.green); mouseling(-66.8, 29, -104.6, 1.2, 0.9, '#f0d9b8', C.violet);
    })(); yield;

    // ================= PICTURES: one sheet for every poster, drawing and screen =================
    let pictures = null;
    yield* (function* gallery() {
      if (typeof document === 'undefined' || !document.createElement) return; const cv = document.createElement('canvas'); cv.width = cv.height = 1024; const c = cv.getContext && cv.getContext('2d'); if (!c) return; yield;
      const tile = (i, f) => { c.save(); c.translate((i % 4) * 256, floor(i / 4) * 256); c.beginPath(); c.rect(1, 1, 254, 254); c.clip(); f(); c.restore(); }, bg = (q) => { c.fillStyle = q; c.fillRect(0, 0, 256, 256); }, dot = (x, y, r, q) => { c.fillStyle = q; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }, poly = (p, q) => { c.fillStyle = q; c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill(); }, text = (s, x, y, z, q, r = 0) => { c.save(); c.translate(x, y); c.rotate(r); c.font = `900 ${z}px "Arial Rounded MT Bold", "Trebuchet MS", sans-serif`; c.textAlign = 'center'; c.fillStyle = q; c.fillText(s, 0, 0); c.restore(); }, crayon = (p, q, w = 7) => { c.strokeStyle = q; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); }, star = (x, y, r, q) => poly(G.star(r, r * 0.45).map(([a, b]) => [x + a, y - b]), q); yield;
      const mouseFace = (x, y, s, fur) => { dot(x - 34 * s, y - 34 * s, 24 * s, fur); dot(x + 34 * s, y - 34 * s, 24 * s, fur); dot(x - 34 * s, y - 34 * s, 14 * s, '#ffb3c8'); dot(x + 34 * s, y - 34 * s, 14 * s, '#ffb3c8'); dot(x, y, 42 * s, fur); dot(x - 15 * s, y - 6 * s, 6 * s, '#2d2340'); dot(x + 15 * s, y - 6 * s, 6 * s, '#2d2340'); dot(x, y + 10 * s, 7 * s, '#ff7a9a'); };
      tile(0, () => { bg('#2b2a7c'); for (let i = 0; i < 40; i++) dot((i * 97) % 256, (i * 61) % 256, 1 + (i % 3), '#fff6c0'); dot(196, 60, 34, '#ffd84a'); dot(186, 52, 7, '#f0b52a'); dot(206, 70, 5, '#f0b52a'); poly([[96, 190], [128, 60], [160, 190]], '#ffffff'); dot(128, 128, 15, '#4ac3ff'); poly([[96, 190], [70, 214], [104, 160]], '#ff4a5c'); poly([[160, 190], [186, 214], [152, 160]], '#ff4a5c'); poly([[108, 194], [128, 244], [148, 194]], '#ffb02e'); }); yield;
      tile(1, () => { bg('#ffd13b'); poly([[0, 256], [256, 256], [256, 170], [150, 210], [0, 150]], '#ff8f2e'); mouseFace(128, 118, 1.35, '#c9a27a'); text('ROLL!', 128, 236, 60, '#ffffff'); }); yield;
      tile(2, () => { bg('#8edcf4'); dot(206, 52, 28, '#fff3a0'); poly([[0, 190], [70, 70], [140, 190]], '#8a7ae0'); poly([[90, 200], [170, 96], [256, 200]], '#a793f0'); poly([[50, 104], [70, 70], [90, 104]], '#fff'); poly([[148, 125], [170, 96], [194, 125]], '#fff'); c.fillStyle = '#6fd36a'; c.fillRect(0, 182, 256, 80); }); yield;
      tile(3, () => { bg('#fff'); const q = ['#ff4a5c', '#ff8f2e', '#ffd13b', '#35c274', '#3a84ff', '#8a5cff']; 'ABCDEF'.split('').forEach((l, i) => { c.fillStyle = q[i]; c.fillRect(12 + (i % 2) * 120, 10 + floor(i / 2) * 80, 112, 74); text(l, 68 + (i % 2) * 120, 66 + floor(i / 2) * 80, 60, '#fff'); }); }); yield;
      tile(4, () => { bg('#fffdf4'); crayon([[60, 200], [60, 120], [128, 70], [196, 120], [196, 200], [60, 200]], '#ff4a5c'); crayon([[112, 200], [112, 150], [144, 150], [144, 200]], '#8a5cff'); crayon([[0, 206], [256, 204]], '#35c274', 10); crayon([[20, 40], [50, 40], [35, 25], [35, 58]], '#ffb02e', 9); dot(35, 41, 14, '#ffd13b'); }); yield;
      tile(5, () => { bg('#fffdf4'); ['#ff4a5c', '#ff8f2e', '#ffd13b', '#35c274', '#3a84ff', '#8a5cff'].forEach((q, i) => { c.strokeStyle = q; c.lineWidth = 13; c.beginPath(); c.arc(128, 190, 112 - i * 13, PI, 0); c.stroke(); }); dot(40, 196, 22, '#cfe9ff'); dot(66, 190, 26, '#cfe9ff'); dot(196, 194, 24, '#cfe9ff'); dot(222, 198, 20, '#cfe9ff'); }); yield;
      tile(6, () => { bg('#fffdf4'); mouseFace(128, 104, 1, '#b9b3c8'); poly([[60, 220], [200, 220], [200, 178]], '#ffd13b'); dot(160, 208, 8, '#e8a51f'); text('ME', 206, 60, 40, '#ff7ab8', 0.2); }); yield;
      tile(7, () => { bg('#fffdf4'); for (const [x, q] of [[60, '#ff7ab8'], [128, '#ffb02e'], [198, '#8a5cff']]) { crayon([[x, 220], [x, 130]], '#35c274', 8); for (let i = 0; i < 6; i++) dot(x + cos(i * 1.05) * 24, 108 + sin(i * 1.05) * 24, 15, q); dot(x, 108, 13, '#ffe98a'); } crayon([[0, 224], [256, 222]], '#8fdc3c', 12); }); yield;
      tile(8, () => { bg('#4a7bff'); c.fillStyle = '#7fd0ff'; c.fillRect(0, 0, 256, 130); dot(200, 46, 22, '#fff3a0'); poly([[0, 256], [0, 150], [90, 110], [170, 160], [256, 120], [256, 256]], '#56d07a'); poly([[0, 256], [70, 170], [256, 230], [256, 256]], '#38b868'); mouseFace(110, 176, 0.5, '#ffffff'); }); yield;
      tile(9, () => { bg('#fff7e2'); c.fillStyle = '#ff4a5c'; c.fillRect(0, 0, 256, 62); text('TODAY', 128, 46, 40, '#fff'); for (let i = 0; i < 28; i++) { c.fillStyle = i === 17 ? '#ffd13b' : '#e8e0f4'; c.fillRect(14 + (i % 7) * 33, 76 + floor(i / 7) * 42, 27, 34); } star(14 + 3 * 33 + 14, 76 + 2 * 42 + 18, 12, '#ff7ab8'); }); yield;
      tile(10, () => { bg('#2f8f6a'); text('1+2=3', 90, 70, 44, '#eafff4', -0.06); text('SQUEAK', 128, 200, 50, '#ffe98a', 0.04); star(210, 60, 26, '#ffb3d0'); crayon([[30, 110], [90, 130], [150, 104], [220, 128]], '#bff2ff', 5); }); yield;
      tile(11, () => { bg('#ff8ac0'); for (let i = 0; i < 5; i++) star(128 + cos(i * 1.257) * 78, 128 + sin(i * 1.257) * 78, 30, ['#ffd13b', '#4ac3ff', '#8fdc3c', '#ffffff', '#ff8f2e'][i]); dot(128, 128, 46, '#ffd84a'); dot(114, 116, 9, '#e8a51f'); dot(144, 134, 12, '#e8a51f'); dot(118, 146, 6, '#e8a51f'); }); yield;
      tile(12, () => { bg('#ffcf8a'); c.strokeStyle = '#ff7a3a'; c.lineWidth = 8; c.setLineDash([18, 14]); c.beginPath(); c.moveTo(30, 220); c.bezierCurveTo(60, 60, 170, 240, 206, 70); c.stroke(); c.setLineDash([]); text('X', 210, 74, 56, '#ff3f5c'); poly([[40, 70], [70, 40], [100, 70]], '#35c274'); poly([[60, 90], [86, 56], [116, 90]], '#4fd48a'); dot(160, 200, 16, '#4ac3ff'); }); yield;
      const tx = R.sign(MC.recolorCanvas(cv), 1, 1), g = G.empty(), uv = [], put = (i, m, w, h) => { const x = w / 2, y = h / 2, q = G.xf(G.quad([-x, -y, 0], [x, -y, 0], [x, y, 0], [-x, y, 0], '#ffffff'), m), e = 0.004, u0 = (i % 4) / 4 + e, u1 = u0 + 0.25 - 2 * e, v1 = 1 - floor(i / 4) / 4 - e, v0 = v1 - 0.25 + 2 * e; G.into(g, q); uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1); };
      const frame = (i, m, w, h, c2) => { layer = 'sh'; add('gloss', G.xf(bev(w + 1.6, h + 1.6, 0.5, 0.2, c2), M.t(0, 0, -0.3)), m, { solid: false }); put(i, m, w, h); };
      // north wall (faces +z), east (-x), south (-z), west (+x)
      const n = (x, y) => at(x, y, -94.3), e = (z, y) => at(119.3, y, z, -PI / 2), s = (x, y) => at(x, y, 94.3, PI), w = (z, y) => at(-119.3, y, z, PI / 2);
      frame(0, n(-16, 74), 24, 24, C.yellow); frame(1, e(-62, 74), 26, 26, C.sky); frame(2, n(84, 74), 28, 28, C.white); frame(3, e(-6, 60), 24, 24, C.red); frame(9, n(-58, 47), 12, 12, C.sky); frame(11, s(38, 66), 26, 26, C.sky); frame(10, e(44, 66), 30, 30, C.wood); frame(12, s(-24, 60), 18, 18, C.lime); frame(2, s(99, 66), 24, 24, C.yellow); frame(1, w(66, 60), 22, 22, C.pink); yield;
      frame(11, at(-6, 28, 130.2, PI), 13, 13, C.yellow); frame(8, at(10, 29, 130.2, PI), 15, 15, C.sky); frame(5, at(25, 28, 130.2, PI), 12, 12, C.lime); yield;
      // drawings taped low on the walls and lying on the floor
      for (const [i, m, z] of [[4, n(54, 14), 9], [5, n(5, 14), 9], [6, e(-58, 13), 9], [7, s(-30, 15), 9], [6, s(24.5, 14), 8.5], [5, e(9, 14), 9]]) put(i, m, z, z); const fl = (i, x, z, r, q) => put(i, M.mul(at(x, 0.055, z, r), M.rx(-PI / 2)), q, q); fl(4, 8, 24, 0.35, 11); fl(6, 60, -52, -0.3, 10); fl(7, 8, -10, -0.2, 9); fl(5, -20, -8 + 78, 0.5, 9); fl(7, 70, 60, 1.2, 10); yield;
      put(12, M.mul(at(15.6, YU + 5.2 + 0.03, -16.8, 0.4), M.rx(-PI / 2)), 3, 3); put(6, at(4.6, YU + 5.5, -55), 4, 4); put(4, at(-26, 20, -104.6, 0), 6, 6); yield;
      if (tx && tx.tex) pictures = R.mesh(g, uv, tx.tex); else pictures = R.mesh(g, uv, null);
    })(); yield;

    // ================= MOVING THINGS =================
    const NS = { gloss: 0.25, shine: 40, rim: 0.3 }, anim = {};
    yield* (function* movers() {
      // the cat: a big ginger loaf, fast asleep in the sun
      const g = G.empty(), or = (x, y, z) => (y < -0.35 ? '#fff0d8' : floor(z * 4.4 + 20) % 2 ? '#ffa94f' : '#f98f36'), b = (r, sx, sy, sz, x, y, z, c, q = 14, m) => G.into(g, G.xf(G.sphere(r, c, q, floor(q * 0.7)), M.mul(M.t(x, y, z), m || M.id(), M.s(sx, sy, sz)))), O = '#ffa94f', W = '#fff0d8';
      b(1, 7.6, 5.6, 11, 0, 5.2, 0, or, 26); b(1, 6.6, 5.4, 6, 0.4, 4.6, 5.6, or, 18); b(1, 4.9, 4.2, 4.5, 2.6, 4.6, -11.4, O, 18); b(1, 2.4, 1.7, 1.7, 5.6, 3.7, -13.2, W, 10); b(0.62, 1, 0.8, 1, 7.4, 4.5, -13.6, '#ff8fb0', 8); for (const [x, z, r] of [[0.8, -14, 0.35], [3.6, -8.6, -0.35]]) { G.into(g, G.xf(G.cyl(0, 1.9, 3.6, O, 8), M.mul(M.t(x, 9, z), M.rx(r * 0.6), M.s(0.8, 1, 1)))); G.into(g, G.xf(G.cyl(0, 1.2, 2.5, '#ffb3c8', 6), M.mul(M.t(x + 0.5, 8.7, z), M.rx(r * 0.6), M.s(0.7, 1, 1)))); } yield;
      for (const z of [-13.7, -10.1]) G.into(g, G.tube([0, 1, 2, 3, 4].map((i) => { const a = -0.9 + i * 0.45; return [6.7 - abs(i - 2) * 0.12, 5.7 - cos(a) * 0.6, z + sin(a) * 1.1]; }), 0.2, '#5a3a3a', 4)); for (let i = 0; i < 3; i++) for (const s of [-1, 1]) G.into(g, G.tube([[6.6, 3.7 + i * 0.35, -13.2 + s * 1.2], [7.6, 3.4 + i * 0.7, -13.2 + s * 5]], 0.06, '#ffffff', 3)); b(1, 3, 1.4, 1.6, 7, 1.5, -8.6, O, 10); b(1, 1.2, 1.1, 1.5, 9.4, 1.2, -8.6, W, 8); b(1, 3, 1.4, 1.6, 6.6, 1.5, -5, O, 10); b(1, 1.2, 1.1, 1.5, 9, 1.2, -5, W, 8); yield;
      const tail = [[2, 2.4, 10], [6, 1.6, 11.4], [9.6, 1.5, 7], [9.8, 1.4, 2], [10.6, 0.2, -1.5], [12.2, -3, -2.2], [12.6, -6.4, -1.6], [13.4, -8.4, -0.4]]; G.into(g, G.tube(path(tail, 1.4).map((f) => f.p), (t) => (t > 0.97 ? 0.5 : 1.35), (x, y) => (y < -5.4 ? W : O), 9)); yield;
      anim.cat = { mesh: R.mesh(MC.tint(g)), at: [-109, 14, -13] }; if (R.stay) R.stay(anim.cat.mesh, M.t(-109, 14, -13)); const cm = M.t(-109, 14, -13); collider.add(G.xf(G.sphere(1, C.white, 14, 8), M.mul(M.t(0, 5, 1.5), M.s(7.6, 5.7, 11.6))), cm, 'bounce'); collider.add(G.xf(G.sphere(1, C.white, 10, 6), M.mul(M.t(2.6, 4.6, -11.4), M.s(4.9, 4.2, 4.5))), cm); yield;
      // fan blades
      const f = G.empty(); for (let i = 0; i < 4; i++) G.into(f, G.xf(G.grid(4, 4, (u, v) => { const r = 1.3 + v * 5.4, w = (u - 0.5) * (1.4 + v * 2.6); return [[w, 0.7 * (u - 0.5), -r], V.norm([-0.35, 1, 0])]; }, '#7fdcff'), M.ry((i * PI) / 2))); anim.fan = { mesh: R.mesh(MC.recolor(f)), at: [-63, 2.5, -74] }; yield;
      // planets turning over the bed
      const p = G.empty(); for (const [r, d, y, a, c, ring] of [[3, 0, 0, 0, '#ffd13b'], [1.6, 7, -4, 0.4, '#4ac3ff'], [2.1, 11, -7, 2.3, '#ff8f2e', 1], [1.5, 9, -2, 4.1, '#ff7ab8'], [1.2, 12, -5, 5.3, '#8fdc3c']]) { const x = d * cos(a), z = d * sin(a); G.into(p, G.xf(G.sphere(r, c, 14, 9), M.t(x, y, z))); if (ring) G.into(p, G.xf(G.torus(3.3, 0.3, '#ffe9a8', 20, 4), M.mul(M.t(x, y, z), M.rx(0.4)))); G.into(p, G.tube([[x, y, z], [x, 6, z]], 0.06, C.white, 3)); if (d) G.into(p, G.tube([[0, 6, 0], [x, 6, z]], 0.16, C.woodL, 4)); } G.into(p, G.tube([[0, 6, 0], [0, 34, 0]], 0.07, C.white, 3)); anim.mobile = { mesh: R.mesh(MC.recolor(p)), at: [97, 61, 52] }; yield;
      // toy train on the arches: engine and two cars
      const eng = G.merge(G.xf(bev(1.5, 1, 3, 0.15, C.blue), M.t(0, 0.9, 0)), G.xf(G.cyl(0.62, 0.62, 1.9, C.sky, 12), M.mul(M.t(0, 1.7, -0.5), M.rx(PI / 2))), G.xf(bev(1.4, 1.5, 1.1, 0.12, C.red), M.t(0, 2, 0.9)), G.xf(bev(1.7, 0.2, 1.4, 0.08, C.yellow), M.t(0, 2.85, 0.9)), G.xf(G.cyl(0.36, 0.22, 0.9, C.yellow, 10), M.t(0, 2.7, -1)), ...[-0.9, 0.1, 1.1].flatMap((z) => [-0.75, 0.75].map((x) => G.xf(G.cyl(0.42, 0.42, 0.2, C.yellow, 10), M.mul(M.t(x, 0.45, z), M.rz(PI / 2)))))), car = (c) => G.merge(G.xf(bev(1.5, 1.2, 2.8, 0.15, c), M.t(0, 1, 0)), G.xf(G.sphere(0.6, C.yellow, 8, 5), M.t(0, 1.7, -0.6)), G.xf(G.sphere(0.55, C.pink, 8, 5), M.t(0, 1.6, 0.6)), ...[-0.8, 0.8].flatMap((z) => [-0.75, 0.75].map((x) => G.xf(G.cyl(0.42, 0.42, 0.2, C.cream, 10), M.mul(M.t(x, 0.45, z), M.rz(PI / 2)))))); yield;
      anim.train = { cars: [R.mesh(MC.recolor(eng)), R.mesh(MC.recolor(car(C.white))), R.mesh(MC.recolor(car(C.orange)))], s: 0, v: 5, t: 0 };
    })(); yield;

    // sunshine falling through the window onto floor, rug and furniture
    const SUN = [-1, 1.05, 0.3]; for (const [a, b] of [[-39, -12], [-8, 19]]) { for (const [y0, y1] of [[32, 52], [56, 76]]) { const pr = (z, y) => [-119 + (y * 1) / 1.05, 0.05, z - (y * 0.3) / 1.05]; sunny.add(Q(G.empty(), pr(a, y0), pr(b, y0), pr(b, y1), pr(a, y1), [1, 0.93, 0.55, 1], [0, 1, 0])); // soft shafts of light: brightest in the middle, gone at the edges and before they reach the floor
      for (let q = 0; q < 5; q++) for (let n = 0; n < 6; n++) for (let l = 0; l < 5; l++) { const yy = y0 + ((q + 0.5) * (y1 - y0)) / 5, zz = (k) => a + ((b - a) * k) / 6, pt = (k, u) => { const z = zz(k), e = pr(z, yy); return [MC.lerp(-119, e[0], u), MC.lerp(yy, 0.4, u), MC.lerp(z, e[2], u)]; }, br = (k, u) => { const v = sin((k / 6) * PI) * sin(((q + 0.5) / 5) * PI) * (1 - u) * MC.smooth(u * 9); return [v, v * 0.93, v * 0.66, 1]; }; for (const [k, u] of [[n, l], [n + 1, l], [n + 1, l + 1], [n, l], [n + 1, l + 1], [n, l + 1]]) { const t = G.empty(); G.vert(t, pt(k, u / 5), [0, 1, 0], br(k, u / 5)); beams.add(t, null); } } } yield; } yield;

    // ================= FINISH =================
    // ================= THE FOUR COLOURED GATES and their toy fences =================
    layer = 'm';
    yield* (function* gatesAndFences() {
      const KC = { red: ['#ff4452', '#b3203a'], blue: ['#3a93ff', '#1f56b8'], green: ['#35cf7c', '#178a4c'], purple: ['#a566ff', '#6a35c0'] }, val = (v, t) => (typeof v === 'function' ? v(t) : v);
      // picket fence from a to b [x, z]: y = foot, h = height (numbers, or functions of 0..1)
      function fence(id, a, b, y, h, more = 0) {
        const [c, d] = KC[id], L = hypot(b[0] - a[0], b[1] - a[1]), n = max(1, Math.round(L / 1.9)), g = G.empty(), ry = -atan2(b[1] - a[1], b[0] - a[0]), q = L / n;
        for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = MC.lerp(a[0], b[0], t), z = MC.lerp(a[1], b[1], t), y0 = val(y, t), h0 = val(h, t), top = h0 - (i % 2 ? 0.7 : 0), m = M.mul(M.t(x, y0, z), M.ry(ry)); G.into(g, G.xf(bev(q - 0.16, top, 0.42, 0.12, i % 2 ? '#fff4dc' : lighter(c, 0.12)), M.mul(m, M.t(0, top / 2, 0)))); G.into(g, G.xf(G.cyl(0, q * 0.42, 0.75, i % 2 ? '#fff4dc' : lighter(c, 0.12), 4), M.mul(m, M.t(0, top + 0.36, 0), M.s(1, 1, 0.42), M.ry(PI / 4)))); for (const k of [0.16, 0.74]) G.into(g, G.xf(G.box(q + 0.02, 0.5, 0.7, d), M.mul(m, M.t(0, h0 * k, 0)))); collider.add(G.xf(G.box(q + 0.04, h0 + more, 0.6, '#ffffff'), M.t(0, (h0 + more) / 2, 0)), m); }
        add('gloss', g, null, { solid: false, mat: 'PAINT', pal: false });
      }
      // railing beside a track: side d, from frame i0 to i1
      function railing(id, fr, d, s0, s1, h) { const v = fr.filter((f) => f.s >= s0 && f.s <= s1); for (let i = 0; i < v.length - 1; i += 3) { const p = v[i], q = v[Math.min(i + 3, v.length - 1)], P = (f) => [f.p[0] + f.R[0] * d, f.p[2] + f.R[2] * d]; fence(id, P(p), P(q), (t) => MC.lerp(p.p[1], q.p[1], t) - 0.5, h + 0.5); } }
      // sloping roof on fences over a way down, low at the far end
      function burrow(x0, x1, z0, z1, h0, h1) { const h = (t) => MC.lerp(h0, h1, t); for (const z of [z0, z1]) fence('green', [x0, z], [x1, z], 0, (t) => h(t) - 1.1, 0.8); fence('green', [x1, z0], [x1, z1], 0, h1 - 1.1, 0.8); plank([x0, h0, (z0 + z1) / 2], [x1 + Math.sign(x1 - x0) * 0.5, h1, (z0 + z1) / 2], z1 - z0 + 1.2, [KC.green[0], '#eafff0'], { t: 0.5, seg: 2.6, side: KC.green[1], fin: 'gloss' }); }
      // red: the bed, by the quilt slope
      gate('red', 82.6, 22.37, 33, PI / 2, 12, 9); fence('red', [82.6, 16.9], [82.6, 25.5], 22.2, 6); fence('red', [82.6, 40.5], [82.6, 74], 22.2, 6); fence('red', [82.6, 74], [79.5, 79.9], 22.2, 14); fence('red', [79.5, 79.5], [79.5, 94.8], 22.2, 16.4, 0.8); fence('red', [83, 16.9], [117.4, 16.9], 22.2, 6); fence('red', [117.4, 16.9], [120, 16.9], 22.2, 13); fence('red', [78.6, 87.9], [78.6, 94.8], 40.4, 5); fence('red', [78.3, 87.4], [87, 87.4], 40, 5.4); yield;
      // blue: the high shelves, by the red climb from the desk, the helter-skelter and the big slide
      gate('blue', -5, 29.06, -76.4, PI / 2, 8, 8); fence('blue', [-5, -94.6], [-5, -81.9], 29, 8); railing('blue', climbFr, 3.5, 3.2, 17, 4.6); railing('blue', climbFr, -3.5, 3.2, 17, 4.6); yield;
      gate('blue', 91.2, 8.02, -84, PI / 2, 8, 9); fence('blue', [91.2, -91], [91.2, -89.6], 8, 9); fence('blue', [92.4, -80], [92.4, -66], 7.2, 6.8); yield;
      gate('blue', 88, 8.02, -56, PI, 8, 9); { const n = slideFr[slideFr.length - 1].s; for (const d of [3.7, -3.7]) { railing('blue', slideFr, d, n - 14, n, 4.6); yield; } railing('blue', slideFr, -3.5, 8, 48, 5.6); } yield;
      fence('blue', [81.3, -56], [82.4, -56], 8, 8); fence('blue', [93.6, -56], [94.7, -56], 8, 8); fence('blue', [46.8, -94.75], [55.2, -94.75], 48.03, 8.1); yield;
      box(74.6, 22.02, 79, 79.1, 22.32, 85.5, '#ff8fb8', { fin: 'gloss', r: 0.1 }); yield; // a mat over the crack between bed and nightstand
      // purple: bookcase, rail, bridges and moon, by the skyway from the nightstand
      gate('purple', 56.6, 22.05, 83, -PI / 2, 8, 9); fence('purple', [56.6, 88.6], [56.6, 94.8], 22, 13); { const n = skyFr[skyFr.length - 1].s; for (const d of [3.4, -3.4]) { railing('purple', skyFr, d, n - 15, n - 1.3, 4.6); yield; } } yield;
      // green: the three ways under the floor
      gate('green', -67.2, 0, -32.5, PI / 2, 8, 8); burrow(-67, -35.2, -36.9, -28.1, 10.25, 4.2); yield;
      gate('green', 49.6, 0, 53.4, -PI / 2, 8, 8); burrow(49.4, 23.2, 48.27, 57.7, 10.25, 4.2); yield;
      gate('green', 99, 0, 68.9, 0, 8, 6.3); for (const x of [94.7, 103.3]) fence('green', [x, 52.4], [x, 68.2], 0, 7.6, 1.3); fence('green', [94.7, 52.2], [103.3, 52.2], 0, 7.6, 1.3);
    })(); yield;

    // he can never leave the room
    for (const [x0, z0, x1, z1] of [[-121.5, -107, -120.2, 96], [120.2, -96, 121.5, 96], [36, 95, 122, 96.4], [-122, 95, -24, 96.4]]) collider.add(G.xf(G.box(x1 - x0, 130, z1 - z0, C.white), M.t((x0 + x1) / 2, 40, (z0 + z1) / 2)));
    yield; yield* collider.buildSteps(); yield;
    // ---- ladders and ropes to climb on foot: x, z = open air in front of the ledge, h = the way he faces, y0 and y1 = foot and top ----
    const climbs = [];
    function ladder(kind, x, z, h, y0, y1, colors = [C.yellow, C.red]) {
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
    { const N = 0, E = PI / 2, S = PI, W = -PI / 2, K2 = [C.yellow, C.cream, C.sky], K3 = [C.sky, C.cream, C.pink], K4 = [C.green, C.cream, C.orange];
      ladder('ladder', -46, -69, N, 0, 29, K2); yield;
      ladder('ladder', -75, -78, W, 0, 34, K4); yield;
      ladder('ladder', 75.4, 60, E, 0, 21.7, K2); yield; ladder('ladder', 110.2, 86.4, S, 22.2, 40.4, K3); yield;
      ladder('ladder', -97, 19, W, 0, 14, K4); yield;
      ladder('ladder', -36, -57, E, 0, 20, K3); yield;
      ladder('ladder', -73.7, -1, W, 0, 12.5, K2); yield;
      ladder('ladder', 23, -88, N, 48, 56.2, K4); yield;
      ladder('ladder', -29, 78, S, 0, 10.3, K3); yield;
      ladder('rope', 94.5, -85.6, 2.513, 9, 30.7, [C.cream, C.green]); // outside the helter-skelter: one loop up
    } yield;

    // ---- the 25 crumbs: K(area, x, z, looked for from this height down, height above the ground there) ----
    K('plaza', 35, -17); yield; K('plaza', 72, 6.5, 3, 9); yield; K('hall', 18, 114, 8, 2.2); yield; K('laundry', 38, 74, 13, 1.8); yield; K('rug', -24, 2, 14, 7); yield; K('desk', -63, -74, 30, 26); yield; K('wall', 57, -103, 52); yield; // 1-13: free for all
    K('bricks', -81.4, -1, 16); yield; K('window', -114, -30, 34); yield; K('pool', -94, 87, 30); yield; K('underbed', 111, 42); yield; K('music', 111, -31.6, 5); yield; K('castle', 73, -68); yield;
    K('bed', 81.5, 91, 45); yield; K('bed', 91.5, 64, 30, 8); yield; K('bed', 110, 24, 26); yield; // 14-16: red gate
    K('shelf', 24, -91.4, 60); yield; K('shelf', -98, -88, 67); yield; K('helter', 104, -61, 45); yield; // 17-19: blue
    K('moon', -29, -5, 87); yield; K('rail', -115.6, -42.5, 84); yield; K('skyway', -47, 89.6, 68); yield; // 20-22: purple
    K('vault', 107, 13, YU + 9); yield; K('pipes', -37, 74, YU + 9); yield; K('village', 41, -101, YU + 3); yield; // 23-25: green
    crumbWish.forEach(([area, x, z, top, up], i) => { const g = collider.ground(x, z, top); crumbs.push({ id: `bedroom:${i + 1}`, x, y: (g ? g.y : top - 3) + up, z, area }); });

    const areas = [
      ['vault', 'The Coin Vault', [81, YU - 2, 1], [117, -2, 54]], ['pipes', 'The Pipe Works', [-41, YU - 2, 26], [21, -2, 79]], ['wall', 'Inside the Wall', [-69, YU - 2, -107], [61, 66, -94]], ['village', 'The Underboards', [-121, YU - 2, -107], [121, -2.5, 96]],
      ['hall', 'The Hallway', [-25, -1, 95], [37, 40, 132]], ['fort', 'Blanket Fort', [54, -1, 18.5], [74, 9, 47.5]], ['underbed', 'Under the Bed', [74, -1, 16], [120, 9.6, 95]],
      ['moon', 'Top of the World', [-46, 79, -11], [-22, 96, 13]], ['bridge', 'Lolly Stick Bridges', [-114, 58, -20], [-40, 96, 92]], ['rail', 'The Curtain Rail', [-121, 64, -80], [-108, 96, 40]], ['skyway', 'The Skyway', [-74, 22.5, 78], [57.5, 96, 96]],
      ['helter', 'The Helter-Skelter', [92, 8.5, -89], [120, 49.6, -57]], ['shelf', 'The High Shelves', [-114, 40, -96], [121, 78, -84]], ['shelf', 'The High Shelves', [108, 44, -86], [121, 78, -34]], ['slide', 'The Big Slide', [83, 8.5, -53], [120, 60, -4]],
      ['desk', 'Desk City', [-114, -1, -96], [-1, 60, -50]], ['castle', 'Block Castle', [54, -1, -96], [121, 44, -46]], ['laundry', 'Laundry Hills', [15, -1, 56], [57, 40, 96]], ['bed', 'Bed Mountain', [30, 0.4, 16], [121, 60, 96]],
      ['music', 'Music Corner', [78, -1, -46], [121, 40, 16]], ['window', 'The Window Seat', [-121, 8, -48], [-96, 60, 53]], ['pool', 'The Dry Pool', [-121, -1, 34], [-64, 30, 96]], ['bricks', 'Brick City', [-97, -1, -28], [-58, 30, 24]], ['rug', 'Rug Island', [-57, -1, -13], [-11, 40, 31]],
      ['plaza', 'Skate Plaza', [-121, -3, -96], [121, 97, 96]],
    ].map(([id, name, a, b]) => ({ id, name, min: a, max: b })); yield;

    // ---------- looks ----------
    const DAY = { sun: SUN, dapple: 0, sunGain: 1.5, ambientGain: 1.06, reflectTop: [0.80, 0.90, 1, 0], reflectLow: [0.86, 0.68, 0.72, 0], sunColor: [0.42, 0.36, 0.20], ambientSky: [0.73, 0.79, 0.84], ambientGround: [0.80, 0.74, 0.74], fog: [0.80, 0.94, 1, 0], fogNear: 70, fogFar: 640, skyTop: [0.13, 0.52, 1, 0], skyMid: [0.66, 0.90, 1, 0], skyBottom: [0.5, 0.82, 0.6, 0] }; yield;
    const COSY = { dapple: 0, ambientGain: 0.62, reflectTop: [0.9, 0.7, 0.6, 0], sunColor: [0.05, 0.04, 0.04], ambientSky: [1.12, 0.97, 0.94], ambientGround: [0.86, 0.7, 0.98], fog: [0.9, 0.72, 0.86, 0], fogNear: 45, fogFar: 520, skyTop: [1, 0.93, 0.78, 0], skyMid: [1, 0.9, 0.74, 0], skyBottom: [0.98, 0.8, 0.72, 0] }; yield;
    const DEN = { dapple: 0, ambientGain: 0.62, sunColor: [0.3, 0.24, 0.14], ambientSky: [0.7, 0.62, 0.86], ambientGround: [0.62, 0.52, 0.8], fog: [0.62, 0.55, 0.8, 0], fogNear: 40, fogFar: 330 };
    const env = { ...DAY }, seen = { cosy: 0, den: 0, last: null };
    const isUnder = (st) => max(MC.smooth((-1.5 - st.y) / 9), MC.smooth((-94.6 - st.z) / 3)), isDen = (st) => (st.y < 9 && st.y > -2.2 && st.z > 19 && st.z < 95 && st.x > 54 && st.x < 120 && quiltTop(st) ? 1 : 0); yield;
    function quiltTop(st) { return st.x > 77 || (st.z < 47 && st.y < quiltH(st.x, st.z) - 1.5); }
    function ambient(st) {
      const a = isUnder(st), b = isDen(st), far = !seen.last || hypot(st.x - seen.last[0], st.y - seen.last[1], st.z - seen.last[2]) > 12, k = far ? 1 : 0.06; seen.last = [st.x, st.y, st.z]; seen.cosy += (a - seen.cosy) * k; seen.den += (b - seen.den) * k;
      for (const q in DAY) { if (q === 'sun') continue; const d = DAY[q], m = seen.cosy, n = seen.den * (1 - seen.cosy); if (typeof d === 'number') { env[q] = MC.lerp(MC.lerp(d, DEN[q] ?? d, n), COSY[q] ?? d, m); continue; } env[q] = d.map((v, i) => MC.lerp(MC.lerp(v, DEN[q] ? DEN[q][i] : v, n), COSY[q] ? COSY[q][i] : v, m)); } return env;
    }
    yield; const built = yield* B.steps(R, up), mShade = up(shade), mSunny = up(sunny), mBeams = up(beams), mGlass = up(glassy), mPiles = R.light ? piles.map(([g, [mt, len, n]]) => ({ mesh: up(g), o: { gloss: 0.05, rim: 0.1, cast: false, fur: { only: true, mat: MC.MAT[mt], len, n } } })) : []; yield;
    const FLAT = { alpha: 0.1, cast: false, noShadow: true, gloss: 0, rim: 0 }, LIGHT = { add: true, alpha: 0.12, cast: false, noShadow: true, gloss: 0, rim: 0 }, BEAM = { add: true, alpha: 0.055, cast: false, noShadow: true, gloss: 0, rim: 0 }, SHEET = { cast: false, gloss: 0.05, rim: 0.05 }; yield;
    const HOLES = [[-51, -32], [36, 52], [99, 58]];
    function draw(r, t, st) {
      const e = r.cam ? r.cam.eye : [st.x, st.y + 3, st.z], below = st.y < -2.2, wall = st.z < -94.2, atHole = HOLES.some(([x, z]) => hypot(st.x - x, st.z - z) < 34), low = below || (st.y < 6 && atHole), nearWall = wall || (st.z < -66 && st.x > -90 && st.x < 80) || (below && st.x > 0 && st.x < 60 && st.z < -40);
      built.draw(r, (q) => { const l = q.name[0]; if (l === 'd') return false; if (q.name.startsWith('sh')) return below && !atHole && !nearWall; if (l === 'u') return !low; if (l === 'w') return !nearWall; if (below || (wall && st.x < 46)) return l === 'h' || (!atHole && !(wall && l === 'm')) || l === 's'; if (l === 's') { const c = q.mesh.ctr; const d = hypot(c[0] - e[0], c[2] - e[2]); return d > 175 ? true : d > 145 ? (175 - d) / 30 : false; } return false; });
      const dt = MC.clamp(t - (anim.last ?? t), 0, 0.1); anim.last = t; const sees = !below && !(wall && st.x < 46);
      if (sees) {
        if (r.q > 1) for (const q of mPiles) { const c = q.mesh.ctr; const f = MC.clamp((q.mesh.rad + 26 - hypot(c[0] - e[0], c[1] - e[1], c[2] - e[2])) / 12, 0, 1); if (f > 0) { r.fade = f; r.draw(q.mesh, null, q.o); r.fade = 1; } }
        r.draw(mShade, null, FLAT); r.draw(mSunny, null, LIGHT); r.draw(mBeams, null, BEAM); r.draw(mGlass, null, { alpha: 0.12, cast: false, noShadow: true, gloss: 0.5, rim: 0.4 });
        const c = anim.cat, br = sin(t * 1.5); r.draw(c.mesh, M.mul(M.t(...c.at), M.s(1 + br * 0.006, 1 + br * 0.022, 1)), NS); if (hypot(e[0] + 109, e[2] + 13) < 60) for (let i = 0; i < 3; i++) { const k = (t * 0.28 + i / 3) % 1; r.sprite(-103 + k * 3, 21 + k * 7, -26 - k * 2, 0.35 + k * 0.5, '#ffffff', 0.85 * sin(k * PI), 2, 0); }
        r.draw(anim.fan.mesh, M.mul(M.t(...anim.fan.at), M.ry(t * 9)), NS); r.draw(anim.mobile.mesh, M.mul(M.t(...anim.mobile.at), M.ry(t * 0.25)), { ...NS, cast: false });
        const T = anim.train, L = trainPath[trainPath.length - 1].s, locate = (s) => { s = ((s % L) + L) % L; let i = 1; while (trainPath[i].s < s) i++; const a = trainPath[i - 1], b = trainPath[i], k = (s - a.s) / (b.s - a.s); return [MC.lerp(a.p[0], b.p[0], k), MC.lerp(a.p[1], b.p[1], k), MC.lerp(a.p[2], b.p[2], k), atan2(b.p[0] - a.p[0], -(b.p[2] - a.p[2]))]; };
        const near = abs(st.y - 8.5) < 4 && hypot(st.x - 66, st.z + 26) < 24 && T.cars.some((_, i) => { const q = locate(T.s - i * 3.5 + 2); return hypot(q[0] - st.x, q[2] - st.z) < 7; }); T.v += ((near ? 0 : 6) - T.v) * min(1, dt * 4); T.s += T.v * dt; // it waits politely when somebody stands in its way
        T.cars.forEach((m, i) => { const q = locate(T.s - i * 3.5); r.draw(m, M.mul(M.t(q[0], q[1] + 0.12, q[2]), M.ry(-q[3])), NS); });
        // tiny lights adrift in the air, wherever he goes: they stay in their place in the room, so the picture gains depth
        for (let i = 0; i < 34; i++) { const W = 64, px = i * 41.3, pz = i * 27.9, x = st.x + ((((px + t * 0.35 * (1 + (i % 3)) - st.x) % W) + W) % W) - W / 2, z = st.z + ((((pz - t * 0.3 - st.z) % W) + W) % W) - W / 2, y = max(0, st.y - 4) + 1.2 + ((i * 7.7) % 17) + sin(t * 0.6 + i * 1.9) * 0.9, d = hypot(x - st.x, z - st.z), f = MC.smooth((W / 2 - d) / 9) * (0.35 + 0.65 * Math.pow(0.5 + 0.5 * sin(t * 1.3 + i * 2.3), 2)); if (f > 0.02 && abs(x) < 118 && abs(z) < 93) r.sprite(x, y, z, i % 5 === 0 ? 0.34 : 0.15, ['#fff3b0', '#ffffff', '#ffd9f0', '#d6f4ff'][i % 4], f * (i % 5 === 0 ? 0.6 : 0.85), 0); }
        // dust dancing in the sunbeam
        const bx = MC.clamp(st.x, -112, -52), bz = MC.clamp(st.z, -50, 12); if (hypot(bx - st.x, bz - st.z) < 45) for (let i = 0; i < 26; i++) { const x = bx + ((i * 37.7 + t * (0.5 + (i % 3) * 0.3)) % 40) - 20, z = bz + ((i * 23.3 + t * 0.4) % 44) - 22, y = 2 + ((i * 13.1 + t * 0.7 + sin(t + i)) % 24); if (x < -118) continue; r.sprite(x, y, z, 0.13 + (i % 3) * 0.05, '#fff6c8', 0.5 + 0.4 * sin(t * 2 + i * 1.7), 0); }
      }
      if (pictures) r.draw(pictures, null, SHEET);
      if (r.light) for (const q of lamps) { if ((q.y < -1.5) !== below && !atHole) continue; const d = hypot(q.x - st.x, q.y - st.y, q.z - st.z), rg = q.reach || (q.still ? 8 + q.r * 2.6 : 9); if (d < rg + 22) r.light(q.x, q.y, q.z, rg, q.c, q.power || (q.still ? 1.5 : 1.1), (q.still ? 0.95 + 0.05 * sin(t * 2.6 + q.x) : 0.8 + 0.25 * sin(t * 2.3 + q.tw))); }
      // glowing halos of lamps nearby
      for (const q of lamps) { if (!q.a || ((q.y < -1.5) !== below && !atHole)) continue; if (q.z < -95.4 !== wall && !nearWall) continue; const d = hypot(q.x - e[0], q.y - e[1], q.z - e[2]); if (d > (q.r > 9 ? 200 : 75) || d < q.r * 0.6) continue; const f = q.r > 9 ? 1 : MC.clamp((75 - d) / 20, 0, 1); r.sprite(q.x, q.y, q.z, q.r, q.c, q.a * f * (q.still ? 0.94 + 0.06 * sin(t * 2 + q.x) : 0.72 + 0.28 * sin(t * 2.3 + q.tw)), 0); }
      // rising air
      for (const u of updrafts) { const cx = (u.min[0] + u.max[0]) / 2, cz = (u.min[2] + u.max[2]) / 2, d = hypot(cx - e[0], cz - e[2]); if (d > 90 || (u.min[1] < -2 && !low && !nearWall)) continue; const h = u.max[1] - u.min[1], w = (u.max[0] - u.min[0]) * 0.42; for (let i = 0; i < 16; i++) { const k = (i / 16 + (t * u.speed * 0.5) / h) % 1, a = i * 2.4 + k * 5, y = u.min[1] + k * h; r.sprite(cx + cos(a) * w, y, cz + sin(a) * w, 0.2 + 0.25 * sin(k * PI), u.color, 0.75 * sin(k * PI), i % 3 ? 0 : 2); } for (let i = 0; i < 4; i++) { const k = (i / 4 + (t * u.speed * 0.32) / h) % 1; r.sprite(cx, u.min[1] + k * h, cz, w * (0.9 + 0.2 * k), u.color, 0.13 * sin(k * PI), 2); } }
    }
    return {
      name: MC.ROAM.name, env, collider, spawn: { x: -3, y: 0, z: 66, h: 0 }, crumbs, areas, updrafts, climbs, gates, killY: YU - 12, ambient, draw,
      dispose(r) { built.free(r); for (const m of [...mPiles.map((q) => q.mesh), mShade, mSunny, mBeams, mGlass, pictures, anim.cat.mesh, anim.fan.mesh, anim.mobile.mesh, ...anim.train.cars]) if (m) r.free(m); },
      info: { tris: built.tris, calls: built.calls, list: built.list, stats, bridges },
    };
  }
})();
