// roam.js: Free Roam. "The Big Bedroom": a sunny kid's room turned into a skate park for a mouse.
//   roam = MC.createRoam(renderer)  -> see CONTRACT2.md. Works with a fake renderer in Node:
//   { mesh: () => ({ rad: 1, ctr: [0, 0, 0] }), sign: () => ({}), free() {} }
// Axes: x -120 (window wall) .. 120 (bed wall), z -95 (desk wall) .. 95 (door wall), floor y 0, ceiling 96, under the floor -14.
// Districts: plaza, bed, desk, castle, music, pool, bricks, laundry, high shelves, underboards, inside the wall.
(function () {
  const MC = globalThis.MC, { M, G, V } = MC, at = MC.at, { sin, cos, abs, min, max, PI, floor, hypot, atan2 } = Math;
  MC.ROAM = { id: 'roam', name: 'The Big Bedroom', blurb: 'A whole room to explore. Can you find all 80 crumbs?', crumbs: 80, theme: 'room' };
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

  MC.createRoam = function (R) {
    const collider = new MC.Collider(3), B = new MC.Builder({ collider, chunk: 1e6 }), P = MC.props || {}, rnd = MC.rng(7);
    const crumbs = [], crumbWish = [], updrafts = [], lamps = [], bridges = [], shade = new MC.Buf(3000), sunny = new MC.Buf(600), beams = new MC.Buf(200), glassy = new MC.Buf(600), stats = {};
    let layer = "m", trainPath = null, wallLight = [];

    // ================= tools =================
    const cell = (x, z) => `${MC.clamp(floor((x + 120) / 80), 0, 2)}${MC.clamp(floor((z + 95) / 63.4), 0, 2)}`;
    // every piece goes to a mesh named "<layer>:<cell of the room>"
    function add(fin, g, m, o = {}) {
      if (!g || !g.p.length) return; const p = g.p, i = 3 * floor(p.length / 6), q = m ? M.pt(m, p[i], p[i + 1], p[i + 2]) : [p[i], p[i + 1], p[i + 2]], l0 = o.layer || layer, l = l0 === 'm' && o.cast === false ? 'sh' : l0; if (fin === 'metal' && (l === 's' || l === 'u')) fin = 'gloss';
      B.add(fin, g, m, { ...o, cast: o.cast ?? !'shuwd'.includes(l), group: `${l}:${l === 'sh' || l === 'd' ? 'a' : l === 'u' ? (q[0] > 40 ? 'e' : q[2] > 20 ? 's' : 'v') : l === 'w' ? 'n' : l === 'h' ? (q[0] > 20 ? 'e' : 'w') : cell(q[0], q[2])}` });
    }
    // a shared prop: placed by matrix. o.solid false = only decoration; o.hit = own collision shape
    function prop(name, opts, m, o = {}) {
      const p = P[name] && P[name](opts || {}); if (!p) return; let n = 0;
      for (const f of ['matte', 'gloss', 'metal', 'glass']) if (p[f]) { add(f, p[f], m, { ...o, solid: p.col === undefined && !p.free && o.solid !== false && !o.hit, kind: o.kind || p.kind }); n += p[f].p.length / 9; }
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
    const patch1 = (x0, z0, x1, z1, y, color, o = {}) => add('matte', Q(G.empty(), [x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], color, [0, 1, 0]), o.m || null, { solid: false, cast: false, ...o });
    // a flat rectangle in space cut into cells, with rectangular holes. o, u, v: corner and unit vectors
    function panel(o, u, v, U, W, face, color, { holes = [], step = 12, stepV = step, solid = true, fin = 'matte', cast } = {}) {
      const cuts = (L, s, k) => { const c = new Set([0, L]); for (let i = 1; i * s < L - 0.01; i++) c.add(i * s); for (const h of holes) for (const q of [h[k], h[k + 2]]) if (q > 0 && q < L) c.add(q); return [...c].sort((a, b) => a - b); };
      const A = cuts(U, step, 0), D = cuts(W, stepV, 1), g = G.empty(), p = (a, b) => [o[0] + u[0] * a + v[0] * b, o[1] + u[1] * a + v[1] * b, o[2] + u[2] * a + v[2] * b];
      for (let i = 0; i < A.length - 1; i++) for (let j = 0; j < D.length - 1; j++) { const a = (A[i] + A[i + 1]) / 2, b = (D[j] + D[j + 1]) / 2; if (holes.some((h) => a > h[0] && a < h[2] && b > h[1] && b < h[3])) continue; Q(g, p(A[i], D[j]), p(A[i + 1], D[j]), p(A[i + 1], D[j + 1]), p(A[i], D[j + 1]), typeof color === 'function' ? color(a, b, i, j) : color, face); }
      add(fin, g, null, { solid, cast });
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
    // sweep a cross-section along a path: section = [[d0,y0,d1,y1,nd,ny,color], ...] with d in half widths if rel
    function sweep(fr, section, fin, o = {}) {
      const g = G.empty();
      for (let i = 0; i < fr.length - 1; i++) { const a = fr[i], b = fr[i + 1], P0 = (f, d, y) => [f.p[0] + f.R[0] * d + f.U[0] * y, f.p[1] + f.R[1] * d + f.U[1] * y, f.p[2] + f.R[2] * d + f.U[2] * y], N0 = (f, d, y) => V.norm(V.add(V.mul(f.R, d), V.mul(f.U, y)));
        for (const [d0, y0, d1, y1, nd, ny, col, nd1 = nd, ny1 = ny] of section(a, i, b)) { const c = typeof col === 'function' ? col(i) : col, e = [[a, d0, y0, nd, ny], [a, d1, y1, nd1, ny1], [b, d1, y1, nd1, ny1], [b, d0, y0, nd, ny]]; for (const k of [0, 1, 2, 0, 2, 3]) G.vert(g, P0(...e[k].slice(0, 3)), N0(e[k][0], e[k][3], e[k][4]), c); } }
      add(fin, g, null, o); return fr;
    }
    // toy track: a floor with a raised lip on both sides. o: w, color, line, lip, bank, closed, post (function f => foot height | null)
    function track(pts, o = {}) {
      const { w = 4.2, color = C.orange, line: ln = C.cream, lip = 0.5, bank = 4, closed = false, step = 2.5, post, kind, thick = 0.35, fin = 'gloss', lipColor = darker(color, 0.12) } = o, fr = path(pts, step, bank, closed);
      for (const f of fr) if (f.lift) f.p[1] += f.lift * (w / 2); // banked: lift, so that the inner edge stays put
      sweep(fr, (f, i) => { const h = (f.w || w) / 2, e = 0.35, c = typeof color === 'function' ? color(i) : color; return [[-h, 0, -0.35, 0, 0, 1, c], [-0.35, 0.0, 0.35, 0.0, 0, 1, i % 3 === 1 ? c : ln], [0.35, 0, h, 0, 0, 1, c], [-h, 0, -h, lip, 1, 0, lipColor], [h, 0, h, lip, -1, 0, lipColor], [-h, lip, -h - e, lip, 0, 1, lipColor], [h, lip, h + e, lip, 0, 1, lipColor], [-h - e, lip, -h - e, -thick, -1, 0, lipColor], [h + e, lip, h + e, -thick, 1, 0, lipColor], [-h - e, -thick, h + e, -thick, 0, -1, lipColor]]; }, fin, { kind });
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
    const lamp = (x, y, z, r, color = '#ffd873', a = 0.35) => lamps.push({ x, y, z, r, c: MC.col(color), a, tw: 0, still: 1 });
    function bunting(a, b, sag = 6, n = 14, s = 3.4) { const g = G.empty(), pt = (t) => [MC.lerp(a[0], b[0], t), MC.lerp(a[1], b[1], t) - sag * 4 * t * (1 - t), MC.lerp(a[2], b[2], t)], pts = []; for (let i = 0; i <= 12; i++) pts.push(pt(i / 12)); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, p = pt(t - 0.42 / n), q = pt(t + 0.42 / n), m = pt(t); G.into(g, G.tri(p, [m[0], m[1] - s, m[2]], q, CANDY[(i * 3) % 8])); } add('matte', g, null, { solid: false, cast: false, layer: 'h' }); add('matte', G.tube(pts, 0.08, C.white, 3), null, { solid: false, cast: false, layer: 'h' }); }
    // board from a to b (points on its top face): ramps and bridges. colors: one, or two to alternate
    function plank(a, b, w, color, o = {}) {
      const d = V.sub(b, a), L = V.len(d), T = V.norm(d), r = V.norm([-T[2], 0, T[0]]), u = V.norm(V.cross(r, T)), t = o.t ?? 0.3, cs = Array.isArray(color) && typeof color[0] !== 'number' ? color : [color], n = cs.length > 1 ? max(2, Math.round(L / (o.seg || 2.2))) : max(1, Math.ceil(L / 12)), g = G.empty(), p = (l, x, y) => [0, 1, 2].map((k) => a[k] + T[k] * l + r[k] * x + u[k] * y), h = w / 2, side = o.side || darker(cs[0], 0.15);
      for (let i = 0; i < n; i++) Q(g, p((L * i) / n, -h, 0), p((L * i) / n, h, 0), p((L * (i + 1)) / n, h, 0), p((L * (i + 1)) / n, -h, 0), cs[i % cs.length], u);
      Q(g, p(0, -h, 0), p(L, -h, 0), p(L, -h, -t), p(0, -h, -t), side, V.mul(r, -1)); Q(g, p(0, h, 0), p(L, h, 0), p(L, h, -t), p(0, h, -t), side, r); Q(g, p(0, -h, 0), p(0, h, 0), p(0, h, -t), p(0, -h, -t), side, V.mul(T, -1)); Q(g, p(L, -h, 0), p(L, h, 0), p(L, h, -t), p(L, -h, -t), side, T); Q(g, p(0, -h, -t), p(0, h, -t), p(L, h, -t), p(L, -h, -t), side, V.mul(u, -1));
      add(o.fin || 'matte', g, null, o);
    }
    // solid wedge: low end towards +Z before turning
    function wedge(x, y, z, ry, w, l, h, color, o = {}) { const g = G.empty(), a = w / 2, b = l / 2, s = o.side || darker(MC.col(Array.isArray(color) && typeof color[0] !== 'number' ? color[0] : color), 0.12), cs = Array.isArray(color) && typeof color[0] !== 'number' ? color : [color], n = cs.length > 1 ? 6 : 1; for (let i = 0; i < n; i++) { const p = (t) => [b - l * t, h * t], [z0, y0] = p(i / n), [z1, y1] = p((i + 1) / n); Q(g, [-a, y0, z0], [a, y0, z0], [a, y1, z1], [-a, y1, z1], cs[i % cs.length], [0, 1, 0]); } Q(g, [-a, 0, -b], [a, 0, -b], [a, h, -b], [-a, h, -b], s, [0, 0, -1]); for (const k of [-1, 1]) G.into(g, k > 0 ? G.tri([a, 0, b], [a, 0, -b], [a, h, -b], s) : G.tri([-a, 0, -b], [-a, 0, b], [-a, h, -b], s)); add(o.fin || 'matte', g, at(x, y, z, ry), o); }
    // smooth hill: height function over a rectangle
    function hill(x0, z0, x1, z1, nx, nz, h, color, o = {}) {
      const X = (u) => MC.lerp(x0, x1, u), Z = (v) => MC.lerp(z0, z1, v), e = 0.05, g = G.grid(nx, nz, (u, v) => { const x = X(u), z = Z(v), y = h(x, z), a = h(x + e, z) - h(x - e, z), b = h(x, z + e) - h(x, z - e); return [[x, y, z], V.norm([-a, 2 * e, -b])]; }, typeof color === 'function' ? '#ffffff' : color);
      if (typeof color === 'function') { g.c.length = 0; for (let i = 0; i < g.p.length; i += 18) { let x = 0, y = 0, z = 0; for (let k = 0; k < 18; k += 3) { x += g.p[i + k] / 6; y += g.p[i + k + 1] / 6; z += g.p[i + k + 2] / 6; } const c = MC.col(color(x, z, y)); for (let k = 0; k < 6; k++) g.c.push(c[0], c[1], c[2], c[3] || 0); } }
      add(o.fin || 'matte', g, null, o); return g;
    }
    // soft contact shadow under something big
    const DARK = [0.24, 0.1, 0.3, 1];
    function shadowBox(x0, z0, x1, z1, y = 0.035, k = 1) { for (let i = 0; i < 4; i++) { const e = (i - 1) * 0.9 * k; if (x1 - x0 - 2 * e < 0.4 || z1 - z0 - 2 * e < 0.4) break; around(x0 + e, z0 + e, x1 - e, z1 - e, y, (p, q, u, v) => shade.add(Q(G.empty(), [p, y, v], [u, y, v], [u, y, q], [p, y, q], DARK, [0, 1, 0]), null)); } }
    function shadowDisc(x, z, r, y = 0.035) { for (let i = 0; i < 4; i++) { const q = r + 1 - i * 0.8; if (q > 0.3) shade.add(G.disc(q, DARK, 16), M.t(x, y, z)); } }
    // crumb: found by dropping from `top` onto the ground at x, z
    const K = (area, x, z, top = 3, up = 1.6) => crumbWish.push([area, x, z, top, up]);
    // coloured masking tape on the floor: points [x,z]...
    function tape(pts, w, color, o = {}) { const g = G.empty(); for (let i = 0; i < pts.length - 1; i++) { const [a, b] = pts[i], [c, d] = pts[i + 1], l = hypot(c - a, d - b), nx = (-(d - b) / l) * w / 2, nz = ((c - a) / l) * w / 2, e = o.dash || l, m = max(1, floor(l / (e * (o.dash ? 1.8 : 1)))); for (let k = 0; k < m; k++) { const t0 = o.dash ? k / m : 0, t1 = o.dash ? t0 + 0.55 / m : 1, x0 = MC.lerp(a, c, t0), z0 = MC.lerp(b, d, t0), x1 = MC.lerp(a, c, t1), z1 = MC.lerp(b, d, t1); Q(g, [x0 - nx, 0.06, z0 - nz], [x0 + nx, 0.06, z0 + nz], [x1 + nx, 0.06, z1 + nz], [x1 - nx, 0.06, z1 - nz], color, [0, 1, 0]); } } add('matte', g, null, { solid: false, cast: false }); }
    function arrow(x, z, h, color, s = 1, y = 0.07, o = {}) { const g = G.empty(); for (let i = 0; i < 3; i++) { const l = i * 2.6; for (const k of [-1, 1]) Q(g, [0, 0, -l - 1.6], [0, 0, -l - 0.2], [k * 2, 0, -l + 1.4], [k * 2, 0, -l], color, [0, 1, 0]); } add('matte', g, M.mul(at(x, y, z, -h), M.s(s)), { solid: false, cast: false, ...o }); }
    // boost strip along heading h
    function boost(x, y, z, h, l = 9, w = 4.4) { const m = at(x, y, z, -h), base = G.xf(bev(w + 0.8, 0.28, l, 0.1, '#5a48c8'), M.t(0, 0.14, 0)); add('gloss', base, m, { solid: false }); arrow(x - sin(h) * (l / 2 - 2), z + cos(h) * (l / 2 - 2), h, glow('#7dffcf', 0.9), 1.05, y + 0.31); for (const s of [-1, 1]) add('gloss', G.xf(G.box(0.3, 0.12, l, glow(C.yellow, 0.8)), M.t(s * (w / 2 + 0.1), 0.3, 0)), m, { solid: false }); const c = G.empty(), a = w / 2 + 0.4, b = l / 2; Q(c, [-a, 0.3, b], [a, 0.3, b], [a, 0.3, -b], [-a, 0.3, -b], C.white, [0, 1, 0]); Q(c, [-a, 0, b + 1], [a, 0, b + 1], [a, 0.3, b], [-a, 0.3, b], C.white, [0, 1, 0]); collider.add(c, m, { type: 'boost', dir: [sin(h), -cos(h)] }); }

    const quads = (y, x0, z0, x1, z1, c, face = [0, 1, 0]) => Q(G.empty(), [x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], c, face);
    // a little creature: egg body, big ears, dot eyes
    function mouseling(x, y, z, h, s, fur, cloth) { const m = at(x, y, z, -h, s), g = G.empty(), b = (r, sx, sy, sz, px, py, pz, c, q = 10) => G.into(g, G.xf(G.sphere(r, c, q, q - 3), M.mul(M.t(px, py, pz), M.s(sx, sy, sz)))); b(0.55, 1, 1.15, 0.95, 0, 0.6, 0, cloth || fur); b(0.48, 1.05, 0.95, 1, 0, 1.45, -0.05, fur); b(0.12, 1, 1, 1, 0, 1.4, -0.56, '#ff7a9a', 6); for (const k of [-1, 1]) { b(0.33, 1, 1, 0.35, k * 0.42, 1.88, 0.06, fur, 8); b(0.21, 1, 1, 0.35, k * 0.42, 1.88, -0.03, '#ffb3c8', 6); b(0.085, 1, 1.3, 0.6, k * 0.2, 1.55, -0.47, '#2d2340', 6); b(0.15, 1, 1, 1, k * 0.5, 0.85, -0.25, fur, 6); } G.into(g, G.tube([[0, 0.25, 0.5], [0.25, 0.2, 0.95], [0.1, 0.45, 1.3]], 0.06, '#ffb3c8', 4)); add('matte', g, m, { solid: false }); collider.add(G.xf(G.cyl(0.5, 0.55, 1.8, C.white, 6), M.t(0, 0.9, 0)), m); }
    function dustBunny(x, y, z, h, s, c = '#b9a9d8') { const g = G.empty(), b = (r, sx, sy, sz, px, py, pz, cc, q = 9) => G.into(g, G.xf(G.sphere(r, cc, q, q - 2), M.mul(M.t(px, py, pz), M.s(sx, sy, sz)))); b(1, 1.1, 0.85, 1.05, 0, 0.8, 0, c, 12); for (let i = 0; i < 7; i++) b(0.42, 1, 1, 1, cos(i * 0.9) * 0.85, 0.5 + 0.35 * (i % 3), sin(i * 0.9) * 0.8, lighter(c, 0.15 + 0.1 * (i % 2)), 7); for (const k of [-1, 1]) { b(0.24, 0.8, 2.1, 0.6, k * 0.36, 1.95, 0.05, c, 7); b(0.13, 0.8, 1, 0.5, k * 0.28, 1.02, -0.98, '#35284a', 6); } b(0.09, 1, 1, 1, 0, 0.82, -1.05, '#ff8fb0', 5); add('matte', g, at(x, y, z, -h, s), { solid: false }); collider.add(G.xf(G.sphere(1, C.white, 8, 5), M.t(0, 0.8, 0)), at(x, y, z, 0, s), 'bounce'); }

    // ================= THE ROOM =================
    layer = 'sh';
    (function shell() {
      const holes = [VENT, BOARD, TUBE], hole = holes.map((h) => [h.x0 + RX, h.z0 + RZ, h.x1 + RX, h.z1 + RZ]);
      panel([-RX, -0.07, -RZ], [1, 0, 0], [0, 0, 1], 240, 190, [0, 1, 0], '#a8693a', { holes: hole, step: 240, solid: false });
      const col = G.empty(), cs = ['#f6c88a', '#f1bd7a', '#fad09a', '#edb672', '#f8cc92'];
      for (let i = 0; i < 40; i++) { // boards, each its own shade
        const x0 = -RX + i * 6, cut = [-RZ, RZ]; for (let z = -RZ - 20 + ((i * 17) % 38); z < RZ; z += 38) if (z > -RZ) cut.push(z); const h = holes.filter((q) => q.x0 <= x0 && q.x1 > x0); for (const q of h) cut.push(q.z0, q.z1); cut.sort((a, b) => a - b); const g = G.empty();
        for (let k = 0; k < cut.length - 1; k++) { const a = cut[k], b = cut[k + 1], m = (a + b) / 2; if (b - a < 0.05 || h.some((q) => m > q.z0 && m < q.z1)) continue; G.into(g, quads(0, x0 + 0.07, a + 0.07, x0 + 5.93, b - 0.07, cs[(i * 7 + k * 3) % 5])); }
        add('gloss', g, null, { solid: false });
      }
      const X = [], Z = []; for (let i = 0; i <= 20; i++) X.push(-RX + i * 12); for (let i = 0; i <= 16; i++) Z.push(-RZ + (i * 190) / 16); for (const h of holes) { X.push(h.x0, h.x1); Z.push(h.z0, h.z1); } X.sort((a, b) => a - b); Z.sort((a, b) => a - b);
      for (let i = 0; i < X.length - 1; i++) for (let j = 0; j < Z.length - 1; j++) { const a = (X[i] + X[i + 1]) / 2, b = (Z[j] + Z[j + 1]) / 2; if (X[i + 1] - X[i] < 0.01 || Z[j + 1] - Z[j] < 0.01 || holes.some((h) => a > h.x0 && a < h.x1 && b > h.z0 && b < h.z1)) continue; G.into(col, quads(0, X[i], Z[j], X[i + 1], Z[j + 1], C.white)); }
      collider.add(col);
      // walls: striped wainscot below, sky blue with painted clouds above
      const low = (a, b, i) => glow(i % 2 ? '#fff0c9' : '#ffe2a6', 0.4), up = (a, b, i) => glow(floor(a / 12) % 2 ? '#8edcf4' : '#a2e6f9', 0.42);
      const walls = [[[-RX, 0, -RZ], [1, 0, 0], 240, [0, 0, 1], [[138, 0, 144, 6], [54, 29, 61, 36], [167, 48, 175, 56]]], [[RX, 0, -RZ], [0, 0, 1], 190, [-1, 0, 0], []], [[-RX, 0, -RZ], [0, 0, 1], 190, [1, 0, 0], [[55, 31, 115, 77]]], [[-RX, 0, RZ], [1, 0, 0], 240, [0, 0, -1], [[106, 0, 138, 80]]]];
      for (const [o, u, L, face, hs] of walls) {
        panel(o, u, [0, 1, 0], L, 26, face, low, { step: 6, stepV: 13, holes: hs.filter((h) => h[1] < 26) });
        panel([o[0], 26, o[2]], u, [0, 1, 0], L, HI - 26, face, up, { step: 12, stepV: 14, holes: hs.map((h) => [h[0], h[1] - 26, h[2], h[3] - 26]) });
        const bar = (a, b, y0, y1, d, c) => { const p = (s, q) => o[0] * abs(u[2]) * 1 + (abs(u[0]) ? o[0] + s : 0) + face[0] * q, r = (s, q) => o[2] * abs(u[0]) + (abs(u[2]) ? o[2] + s : 0) + face[2] * q; box(min(p(a, 0), p(b, d)), y0, min(r(a, 0), r(b, d)), max(p(a, 0), p(b, d)), y1, max(r(a, 0), r(b, d)), c, { r: 0.2, fin: 'gloss' }); };
        const cutBar = (y0, y1, d, c) => { let s = 0; for (const h of [...hs.filter((q) => q[1] < y1 && q[3] > y0)].sort((a, b) => a[0] - b[0])) { bar(s, h[0] - (h[2] - h[0] > 20 ? 3 : 1), y0, y1, d, c); s = h[2] + (h[2] - h[0] > 20 ? 3 : 1); } bar(s, L, y0, y1, d, c); };
        cutBar(0, 4, 0.7, '#ffffff'); cutBar(4, 4.7, 0.45, '#ffffff'); cutBar(25.4, 27, 0.9, '#ff8fb8'); cutBar(92, 96, 1.6, '#ffffff');
        const n = floor(L / 40); for (let i = 0; i < n; i++) { const s = 18 + i * 40 + ((i * 13) % 9), y = 66 + ((i * 11) % 16), k = 4 + ((i * 7) % 3); if (hs.some((h) => s > h[0] - 14 && s < h[2] + 14 && y < h[3] + 8)) continue; for (const [dx, dy, r] of [[-1.3, 0, 0.75], [0, 0.35, 1.1], [1.25, 0, 0.8], [0.4, -0.25, 0.9]]) add('matte', G.disc(k * r, glow('#e6f8fe', 0.5), 16), M.mul(M.t(o[0] + u[0] * (s + dx * k) + face[0] * (0.1 + dy * 0.1), y + dy * k, o[2] + u[2] * (s + dx * k) + face[2] * (0.1 + dy * 0.1)), face[2] ? M.rx((face[2] * PI) / 2) : M.rz((-face[0] * PI) / 2)), { solid: false }); }
      }
      panel([-RX, HI, -RZ], [1, 0, 0], [0, 0, 1], 240, 190, [0, -1, 0], glow('#fbf4ff', 0.5), { step: 40 });
      for (let i = 0; i < 26; i++) add('matte', G.xf(G.extrude(G.star(1.8 + (i % 3) * 0.7, 0.85 + (i % 3) * 0.3), 0.2, glow('#fff3a0', 0.7)), M.rx(PI / 2)), at(-108 + rnd() * 216, HI - 0.2, -84 + rnd() * 168, rnd() * 6), { solid: false });

      // the big window, and a sunny day outside
      for (const [z0, z1, y0, y1] of [[-42.5, -39.5, 30, 79.5], [19.5, 22.5, 30, 79.5], [-42.5, 22.5, 76.5, 79.5], [-11.2, -8.8, 31, 77], [-40, 20, 53, 54.8]]) box(-121.6, y0, z0, -118.8, y1, z1, C.white, { fin: 'gloss' });
      const lit = (c) => glow(c, 0.55); add('matte', G.sphere(1, lit('#7ed957'), 18, 8), M.mul(M.t(-265, -62, -60), M.s(70, 84, 120)), { solid: false }); add('matte', G.sphere(1, lit('#5fc77a'), 18, 8), M.mul(M.t(-255, -70, 90), M.s(60, 82, 100)), { solid: false }); add('matte', G.sphere(1, lit('#a4e36a'), 16, 8), M.mul(M.t(-215, -60, 5), M.s(40, 70, 60)), { solid: false });
      for (const [y, z, k] of [[66, -52, 9], [84, 8, 8], [58, 30, 6], [96, -90, 11], [104, 70, 10], [78, -20, 5]]) for (const [a, b, r] of [[-1.1, 0, 0.8], [0, 0.3, 1.15], [1.1, 0, 0.85]]) add('matte', G.sphere(k * r, [1, 1, 1, 0.75], 10, 7), M.t(-235, y + b * k, z + a * k), { solid: false });
      for (const [z, k, c] of [[-34, 1, '#ff8a6a'], [44, 0.8, '#ffc14a']]) { add('matte', G.box(18 * k, 20 * k, 18 * k, lit('#fff0d8')), M.t(-196, 10, z), { solid: false }); add('matte', G.cyl(0, 15 * k, 11 * k, lit(c), 4), M.mul(M.t(-196, 10 + 15 * k, z), M.ry(PI / 4)), { solid: false }); }
      for (const z of [-25, 5]) for (const y of [42, 66]) glassy.add(Q(G.empty(), [-120.2, y - 11, z - 13.5], [-120.2, y - 11, z + 13.5], [-120.2, y + 10.5, z + 13.5], [-120.2, y + 10.5, z - 13.5], '#e8fbff', [1, 0, 0]));
      collider.add(Q(G.empty(), [-120.3, 28, -44], [-120.3, 28, 24], [-120.3, 80, 24], [-120.3, 80, -44], C.white));

      // the door stands open; the hallway beyond ends in a cosy landing
      for (const [x0, x1, y0, y1] of [[-17.5, -14, 0, 83.5], [18, 21.5, 0, 83.5], [-17.5, 21.5, 80, 84]]) box(x0, y0, 93.8, x1, y1, 97, C.white, { fin: 'gloss' });
      const wall = glow('#ffc2a8', 0.55); panel([-24, 0, 95], [1, 0, 0], [0, 0, 1], 60, 36, [0, 1, 0], (a, b, i, j) => ((i + j) % 2 ? '#c9a2ff' : '#d9bcff'), { step: 6 });
      panel([-24, 0, 131], [1, 0, 0], [0, 1, 0], 60, 84, [0, 0, -1], (a, b, i) => (i % 2 ? wall : glow('#ffd2bd', 0.55)), { step: 6, stepV: 84 }); for (const [x, f] of [[-24, 1], [36, -1]]) panel([x, 0, 95], [0, 0, 1], [0, 1, 0], 36, 84, [f, 0, 0], wall, { step: 36, stepV: 42 }); panel([-24, 84, 95], [1, 0, 0], [0, 0, 1], 60, 36, [0, -1, 0], C.white, { step: 60, solid: false });
      panel([-24, 0, 95.2], [1, 0, 0], [0, 1, 0], 60, 84, [0, 0, 1], wall, { step: 60, stepV: 84, holes: [[10, 0, 42, 80]] });
      const dm = at(-14, 0.4, 96, -1.2); add('gloss', G.xf(bev(31, 79, 1.7, 0.4, '#ff9f7d'), M.t(15.5, 39.5, 0.8)), dm); for (const [y, h] of [[22, 30], [58, 32]]) for (const k of [-0.15, 1.75]) add('gloss', G.xf(bev(22, h, 0.5, 0.2, '#ffb698'), M.t(15.5, y, k)), dm, { solid: false }); add('metal', G.xf(G.sphere(1.7, '#ffd23a', 12, 8), M.t(28, 37, -1.8)), dm, { solid: false });
    })();

    // ================= SKATE PLAZA =================
    layer = 'm';
    (function plaza() {
      // street markings in masking tape
      tape([[-3, 64], [-3, 2]], 0.5, C.white, { dash: 3 }); arrow(-3, 58, 0, C.white, 1.1); arrow(-3, 30, 0, C.white, 1.1);
      tape([[-11, 74], [-11, 34]], 0.6, C.sky); tape([[5, 74], [5, 44]], 0.6, C.sky); tape([[-10, -2], [-10, -46], [10, -46], [10, -2], [-10, -2]], 0.5, C.yellow); tape([[17, 13], [28, 13]], 0.5, C.pink, { dash: 2 });
      tape([[80, 14], [86, -4], [86, -40], [73, -46]], 0.5, C.lime, { dash: 3 }); arrow(86, -20, 0, C.lime, 1.1); tape([[-60, 24], [-60, 36], [-54, 40]], 0.5, C.violet, { dash: 2.4 }); arrow(26, 33, PI / 2, C.pink, 1.3); tape([[14, 28], [28, 28]], 0.5, C.pink); tape([[14, 38], [28, 38]], 0.5, C.pink);
      // the giant skateboard, ridden over from both sides
      shadowBox(-4.5, -44, 4.5, -12); prop('skateboard', { color: C.red }, at(0, 0, -28)); wedge(10.1, 0, -28, PI / 2, 9, 12, 4.15, [C.sky, C.white]); wedge(-10.1, 0, -28, -PI / 2, 9, 12, 4.15, [C.sky, C.white]); shadowBox(-16, -32.5, 16, -23.5);
      boost(-3, 0, 6, 0); boost(38, 0, 3.5, 0); K('plaza', 0, -28, 9); 
      // half pipe, with a way up to its decks and a kicker off the far end
      shadowBox(26.5, -37.5, 49.5, -6.5); prop('halfPipe', { color: '#ffb55e' }, at(38, 0, -22)); plank([47.7, 0, 9.4], [47.7, 6, -6.9], 3, [C.pink, C.white]); plank([28.3, 0, 9.4], [28.3, 6, -6.9], 3, [C.pink, C.white]);
      for (const x of [27, 49]) for (let i = 0; i < 6; i++) cbox(x + (x < 38 ? -0.35 : 0.35), 0.4 + 0, -35 + i * 5.2, 0.35, 4.6, 3.4, CANDY[i], { r: 0.1, solid: false }); K('plaza', 38, -20, 3);  
      // quarter pipe alley
      for (const [z, r, c] of [[-45, 0, '#ffb55e'], [-15, PI, '#ff9f7d']]) { prop('miniRamp', { w: 13, h: 5, l: 8.5, color: c }, at(-25, 0, z, r)); shadowBox(-31.5, z - 4.2, -18.5, z + 4.2); }
      prop('ball', { kind: 'tennis' }, at(-30.5, 0, -29)); prop('ball', { kind: 'tennis' }, at(-19, 0, -32));  
      // book hill: a fun box with a second storey and a pencil rail
      const bk = (x0, z0, x1, z1, y, h, c, o = {}) => { box(x0, y, z0, x1, y + 0.35, z1, c, { r: 0.15, fin: 'gloss' }); box(x0 + 0.5, y + 0.3, z0 + 0.5, x1 - 0.5, y + h - 0.3, z1 - 0.2, '#fff6e0', { r: 0, solid: false, ...o }); box(x0, y + h - 0.35, z0, x1, y + h, z1, c, { r: 0.15, fin: 'gloss' }); box(x0, y, z0 - 0.15, x1, y + h, z0 + 0.4, darker(c, 0.1), { r: 0.15, fin: 'gloss' }); };
      shadowBox(-49, 38, -29, 55); bk(-48, 39, -30, 54, 0, 2.6, C.violet); bk(-45.5, 41.5, -32.5, 52, 2.6, 2.6, C.teal); wedge(-39, 0, 58, 0, 10, 8, 2.6, [C.yellow, C.cream]); wedge(-39, 0, 35, PI, 10, 8, 2.6, [C.yellow, C.cream]); wedge(-52, 0, 46.5, -PI / 2, 9, 8, 2.6, [C.yellow, C.cream]);
      plank([-17.6, 0, 47.4], [-32.6, 5.22, 47.4], 5, [C.pink, C.cream]); K('plaza', -40, 46.5, 9); cbox(-39, 5.2, 50.6, 9, 0.9, 1.1, C.yellow, { fin: 'gloss' }); for (const x of [-42, -36]) cbox(x, 5.2, 50.6, 1.4, 0.35, 2, '#ff8ab0');
      // dominoes marching in a curve
      for (let i = 0; i < 19; i++) { const a = -0.2 + i * 0.1, x = -14 - 15 * sin(a * 0.9), z = 33 + 9 * (1 - cos(a * 1.3)); prop('domino', { pips: 1 + (i % 6) }, at(x + 1, 0, z + 1.5, 1.1 - a * 0.9, 1.35), i < 17 ? {} : {}); }
      // lost and found: things on the floor that make the scale plain
      for (const [n, o, x, z, r, s] of [['crayon', { color: C.red }, 17, 2, 0.6], ['crayon', { color: C.green }, 21, -3, 1.9], ['crayon', { color: C.blue }, 24, 3, 2.6], ['crayon', { color: C.yellow }, 19, 6, -0.4], ['marker', { color: C.violet }, 26, -8, 1.2], ['pencil', { color: C.yellow }, 16.5, -9, 0.2], ['eraser', {}, 23, 8.5, 0.5], ['paperclip', {}, -16, 60, 1], ['button', { color: C.pink }, -7, 45, 0], ['button', { color: C.teal }, 2, 52, 0], ['marble', { color: C.sky, r: 0.6 }, -20, 53, 0], ['marble', { color: C.pink, r: 0.6 }, -22, 55, 0], ['marble', { color: C.lime, r: 0.8 }, 54, 14, 0], ['coin', {}, 1, 20, 0], ['coin', {}, -8, 12, 0], ['spool', { color: C.pink }, 20, 43, 0], ['spool', { color: C.teal }, 22.5, 41.5, 0], ['scissors', { color: C.orange }, 55, 6, 0.7], ['tape', { color: C.yellow }, 30, 15, 0.4], ['die', { s: 1.4, color: C.red }, -14, 38, 0.4], ['letterBlock', { ch: 'A', color: C.red, s: 2.6 }, 14, -42, 0.3], ['letterBlock', { ch: 'B', color: C.blue, s: 2.6 }, 17.2, -41, -0.2], ['letterBlock', { ch: 'C', color: C.yellow, s: 2.6 }, 15.6, -41.4, 0.1], ['toyCar', { color: C.sky }, 18, -20, 0.4], ['toyCar', { color: C.pink }, 21, -26, -0.5], ['toyCar', { color: C.lime }, -56, -12, 2.5], ['gamepad', { color: C.violet }, 9, 31, 0.5]])
        if (P[n]) { const y = n === 'letterBlock' && o.ch === 'C' ? 2.6 : 0; prop(n, o, at(x, y, z, r, s || 1), { layer: 's' }); }
      shadowDisc(13, 51.5, 7); prop('ball', { kind: 'beach' }, at(13, 0, 51.5)); shadowDisc(-16, -56, 3.4); prop('ball', { kind: 'soccer' }, at(54, 0, -52)); shadowDisc(54, -52, 3.4);
      // the kid's own drawings and magazines
      for (const [x, z, r, c] of [[-54, -44, 0.3, C.sky], [16, -56, -0.4, C.lime], [60, 13, 0.2, C.pink]]) prop('magazine', { color: c }, at(x, 0, z, r));
      // the salad bowl, and a toy railway on arches around it
      const bx = 66, bz = -26; shadowDisc(bx, bz, 9.5); add('gloss', G.lathe([[10.6, 4.4], [11, 4.6], [11.1, 4.2], [9.2, 1.6], [7.6, 0.4], [7, 0]], (x, y) => (y > 3.4 ? C.white : C.teal), 28), M.t(bx, 0, bz)); add('gloss', G.lathe([[0, 0.45], [3.5, 0.5], [6.5, 1.1], [9, 2.6], [10.6, 4.4]], (x, y) => (y < 0.8 ? '#fff6c8' : y < 2 ? C.yellow : C.lime), 28), M.t(bx, 0, bz)); K('plaza', bx, bz, 3, 2);
      plank([bx + 1, 0, bz + 23], [bx + 1, 4.6, bz + 10.4], 5, [C.orange, C.cream]); plank([bx + 1, 4.6, bz + 10.4], [bx + 0.6, 0.6, bz + 1], 4, C.lime, { t: 0.2 }); plank([bx - 1, 0.6, bz - 1], [bx - 1, 4.6, bz - 10.4], 4, C.lime, { t: 0.2 }); plank([bx - 1, 4.6, bz - 10.4], [bx - 1, 0, bz - 21], 5, [C.orange, C.cream]);
      const rail = []; for (let i = 0; i < 20; i++) { const a = (i / 20) * 2 * PI; rail.push([bx + 14.5 * cos(a), 8.5, bz + 17 * sin(a)]); } const fr = path(rail, 2.4, 0, true);
      sweep(fr, (f, i) => [[-1.5, 0, 1.5, 0, 0, 1, i % 2 ? C.wood : C.woodL], [-1.5, 0, -1.5, -0.8, -1, 0, C.red], [1.5, 0, 1.5, -0.8, 1, 0, C.red], [-1.5, -0.8, 1.5, -0.8, 0, -1, C.woodD], [-0.75, 0.16, -0.5, 0.16, 0, 1, '#8c93b8'], [0.5, 0.16, 0.75, 0.16, 0, 1, '#8c93b8']], 'matte');
      for (let i = 0; i < fr.length - 1; i += 5) { const f = fr[i], c = CANDY[(i / 5) & 7]; if (abs(f.p[0] - 67) < 5 && f.p[2] > bz) continue; cbox(f.p[0], 0, f.p[2], 1.7, 7.7, 1.7, c, { ry: -f.h, fin: 'gloss' }); cbox(f.p[0], 0, f.p[2], 2.6, 0.8, 2.6, darker(c, 0.1), { ry: -f.h, fin: 'gloss' }); }
      trainPath = fr;
      // warm air from the grille in the floor, up to the bed
      const vent = (x, z, w, d, dark) => { box(x - w / 2 - 0.5, 0, z - d / 2 - 0.5, x + w / 2 + 0.5, 0.22, z + d / 2 + 0.5, '#ffd873', { fin: 'gloss', r: 0.1, solid: false }); for (let i = 0; i < 7; i++) box(x - w / 2 + 0.3, 0.2, z - d / 2 + 0.25 + (i * d) / 7, x + w / 2 - 0.3, 0.28, z - d / 2 + 0.25 + ((i + 0.55) * d) / 7, glow('#ff8f4a', 0.7), { r: 0, solid: false }); };
      vent(72, 6.5, 8, 8); updrafts.push({ min: [67.8, 0, 2], max: [76.2, 29, 11], speed: 15, color: '#ffc27a' }); lamp(72, 0.6, 6.5, 7, '#ffb35a', 0.3); K('plaza', 72, 6.5, 24, 20);
      // vent cover leaning beside the big opening
      const vm = at(-51, 0, -39.4, 0, 1, -0.35); add('metal', G.xf(bev(26, 7.4, 0.4, 0.15, '#dfe6f4'), M.t(0, 3.7, 0)), vm); for (let i = 0; i < 9; i++) add('metal', G.xf(G.box(1.5, 5.6, 0.1, '#7a84ac'), M.t(-11.2 + i * 2.8, 3.7, 0.24)), vm, { solid: false });
      arrow(-73, -32.5, PI / 2, C.orange, 1.2); 
      // the lifted floorboard, propped on an eraser and a block
      const bm = at(36, 0, 47.9); add('gloss', G.xf(bev(27, 1, 5.9, 0.15, '#fad09a'), M.mul(M.t(0, 2.9, 0), M.rx(1.22))), bm); arrow(56, 51.6, -PI / 2, C.orange, 1.2);
      // plaza south: plant, bin with paper balls, welcome mat
      shadowDisc(-27, 85, 7); cyl(-27, 0, 85, 5, 9, '#ff8a5c', { top: 6.6, seg: 20, fin: 'gloss' }); cyl(-27, 8.6, 85, 7, 1.7, '#ff9f73', { seg: 20, fin: 'gloss' }); cyl(-27, 9.9, 85, 6.2, 0.5, '#7a4a3a', { seg: 16, solid: false });
      for (let i = 0; i < 9; i++) { const a = i * 2.4, l = 16 + (i % 4) * 5, r = 5 + (i % 3) * 3.4, g = G.grid(4, 6, (u, v) => { const w = sin(v * PI) * 4.2 * (1 - 0.4 * v), d = r * v * 1.3, y = l * sin(v * 2.1); return [[d, y + abs(u - 0.5) * w * 0.25, (u - 0.5) * w], [0.1, 0.95, (0.5 - u) * 0.6]]; }, i % 2 ? '#3fbf6a' : '#63d67a'); add('gloss', g, at(-27, 10, 85, a), { solid: false }); }
      box(-13, 0, 78, 17, 0.25, 92, '#ff8a5c', { r: 0.1 }); for (let i = 0; i < 6; i++) patch(-11 + i * 4.6, 79.5, -8.6 + i * 4.6, 90.5, 0.28, i % 2 ? C.cream : C.yellow); K('plaza', 2, 88, 3);
      // spawn trail
      for (const z of [50, 38]) K('plaza', -3, z, 3);
      bunting([-70, 58, 94], [119, 62, -20], 9, 30, 5); bunting([-119, 74, 60], [30, 70, -94], 10, 30, 5);
    })();

    // ================= RUG ISLAND =================
    (function rug() {
      prop('rug', { w: 44, l: 42, color: '#ff8ac0' }, at(-34, 0, 9)); shadowBox(-56.5, -12.5, -11.5, 30.5, 0.03, 0.6); for (const [r, c] of [[17, '#ffd1e6'], [14, C.yellow], [11, '#ff8ac0'], [8, '#ffd1e6']]) add('matte', G.disc(r, c, 32), M.t(-34, 0.31 + (17 - r) * 0.012, 9), { solid: false, cast: false });
      shadowDisc(-35, 2, 11, 0.34); prop('beanBag', { r: 12, color: C.violet }, at(-35, 0.2, 2)); K('rug', -35, 2, 14, 7);
      shadowBox(-54, 13, -42, 27, 0.34); prop('teddy', { h: 19 }, at(-47, 0.3, 21, -0.75 + PI, 1)); prop('plate', { r: 5 }, at(-29, 0.35, 21)); prop('mug', { color: C.sky }, at(-22, 0.3, 24, 2)); prop('mug', { color: C.yellow }, at(-19.5, 0.3, 14, 0.4)); prop('spoon', {}, at(-24, 0.4, 16.5, 1.2)); cyl(-30, 0.9, 20, 1.5, 0.5, '#e0a050', { seg: 12 }); cyl(-27.4, 0.9, 22, 1.5, 0.5, '#e0a050', { seg: 12 }); cyl(-28.4, 1.35, 20.6, 1.5, 0.5, '#c98a3e', { seg: 12 });
      K('rug', -51.5, 25, 3);  prop('bookOpen', { color: C.teal, h: 2.6, w: 7, l: 9 }, at(-18, 0.3, 1, PI / 2)); K('rug', -18, 1, 6);
      for (const [x, y, z, c, ch] of [[-52, 0.3, -7, C.red, 'S'], [-48.6, 0.3, -7.6, C.yellow, 'Q'], [-45.2, 0.3, -8, C.green, 'E'], [-50.2, 3.5, -7.3, C.blue, 'K'], [-46.9, 3.5, -7.8, C.orange, 'A']]) prop('letterBlock', { s: 3.2, ch, color: c }, at(x, y, z, 0.12));
    })();

    // ================= BED MOUNTAIN =================
    const quiltH = (x, z) => { const t = MC.clamp((x - 30) / 47, 0, 1), b = 22.35 * (t < 0.08 ? (t * t) / 0.16 : t > 0.94 ? 1 - ((1 - t) * (1 - t)) / 0.12 : MC.lerp(0.04, 0.97, (t - 0.08) / 0.86)), m = MC.clamp((x - 34) / 8, 0, 1) * MC.clamp((76 - x) / 8, 0, 1); return b + m * 0.42 * sin(x * 0.42) * sin(z * 0.56 + 0.7); };
    (function bed() {
      shadowBox(77.5, 17, 119.5, 94.5); prop('bed', { blanket: '#7fb4ff' }, at(98.5, 0, 55.5));
      // the quilt pours down to the floor: the long slope
      const pal = ['#ff9ec4', '#ffe08a', '#8fe3c8', '#9bc7ff', '#c9a8ff', '#ffb489', '#fff3dc', '#ff8f9e'], z0 = 19, z1 = 47, pc = (x, z) => pal[(floor((x - 30) / 6) * 3 + floor((z - z0) / 5.6) * 5 + 80) % 8];
      hill(30, z0, 90, z1, 40, 20, quiltH, (x, z) => pc(x, z));
      const st = G.empty(); for (let i = 1; i < 10; i++) for (let j = 0; j < 14; j++) { const x = 30 + i * 6, a = z0 + 0.5 + j * 2, b = a + 1.1; Q(st, [x - 0.1, quiltH(x, a) + 0.06, a], [x + 0.1, quiltH(x, a) + 0.06, a], [x + 0.1, quiltH(x, b) + 0.06, b], [x - 0.1, quiltH(x, b) + 0.06, b], C.white, [0, 1, 0]); } for (let j = 1; j < 5; j++) for (let i = 0; i < 29; i++) { const z = z0 + j * 5.6, a = 30.5 + i * 2, b = a + 1.1; Q(st, [a, quiltH(a, z) + 0.06, z - 0.1], [a, quiltH(a, z) + 0.06, z + 0.1], [b, quiltH(b, z) + 0.06, z + 0.1], [b, quiltH(b, z) + 0.06, z - 0.1], C.white, [0, 1, 0]); } add('matte', st, null, { solid: false, cast: false });
      for (const [z, s] of [[z0, -1], [z1, 1]]) { const g = G.empty(), n = 32; for (let i = 0; i < n; i++) { const x = (k) => 30 + (k * 48) / n, w = (k) => z + s * (0.35 + 0.35 * sin(x(k) * 1.5)), a = x(i), b = x(i + 1), lo = a > 56 && b < 73 ? 8.4 : 0, c = pc((a + b) / 2, z - s * 2); if (quiltH(b, z) < 0.1) continue; Q(g, [a, lo, w(i)], [b, lo, w(i + 1)], [b, quiltH(b, z), z], [a, quiltH(a, z), z], darker(c, 0.08 + 0.1 * (i % 2)), [0, 0, s]); } add('matte', g); }
      shadowBox(31, 18.4, 78, 47.6); shadowBox(58, 20, 78, 46, 0.05);
      for (const z of [z0 - 0.7, z1 + 0.7]) { box(55.2, 0, z - 0.5, 56.6, 9.2, z + 0.5, C.yellow, { fin: 'gloss' }); box(72.2, 0, z - 0.5, 73.6, 9.2, z + 0.5, C.yellow, { fin: 'gloss' }); box(55, 8.6, z - 0.6, 73.8, 9.8, z + 0.6, C.red, { fin: 'gloss' }); }
      boost(33.5, 0.35, 41, PI / 2, 7, 4);  K('bed', 56, 27, 20); K('bed', 67, 39, 25);
      // blanket fort inside
      box(54.4, 0, z0, 55.2, 11.4, z1, '#b58cff', { r: 0 }); lights([57, 9.6, 21], [72, 10, 45], 1.4, 7); lights([72, 10, 21], [57, 9.6, 45], 1.2, 7); prop('pillow', { color: C.yellow }, at(60, 0, 41.5, 0.3, 0.5), { kind: 'bounce' }); patch(57.5, 23, 72, 43, 0.05, '#9d7bff'); lamp(64, 6, 33, 9, '#ffd873', 0.22); K('fort', 58.4, 33, 3); 
      // pillow hills
      const pil = (x, y, z, ry, c, s = 1, rx = 0) => prop('pillow', { color: c }, at(x, y, z, ry, s, rx), { kind: 'bounce' }); pil(91, 22.2, 79, 0.1, '#ffffff', 1.05); pil(103.5, 22.2, 70, -0.25, C.pink, 0.95); pil(92, 26.6, 82, -0.15, '#ffe08a', 0.9); pil(86.5, 22.2, 60, 0.4, '#9bc7ff', 0.8); K('bed', 92, 82, 34); 
      // headboard ledge
      box(78, 39.6, 87.6, 119.6, 40.4, 95, '#ffd195', { fin: 'gloss' }); for (const x of [80, 99, 117]) box(x - 0.7, 34.5, 90, x + 0.7, 39.6, 93, C.wood); K('bed', 81, 91, 45); prop('dino', { color: C.lime }, at(107, 22.2, 60, 0.6, 0.9));
      // a race track along the wall up to it
      track([[115, 22.35, 33], [115, 22.6, 40], [115, 29, 58], [115, 38.6, 79], [115, 40.42, 86], [115, 40.42, 88.6]], { color: C.orange, w: 4.4, bank: 0, post: () => 22, every: 15 }); 
      prop('ball', { kind: 'baseball' }, at(105, 22.2, 50)); shadowDisc(105, 50, 1, 22.4); prop('book', { color: C.teal, w: 7, l: 10 }, at(97, 22.3, 24, 0.5)); K('bed', 106, 26, 26);
      // nightstand and its lamp
      shadowBox(55.5, 78, 77, 95); prop('nightstand', { color: '#ffd08a' }, M.mul(at(66.3, 0, 86.5), M.s(1.15, 1, 1))); prop('lampShade', { color: '#fff0c0' }, at(63, 22, 89.6)); prop('alarmClock', { color: C.red }, at(72.6, 22, 91, 0.25)); prop('glass', {}, at(70.5, 22, 83)); lamp(63, 37, 89.6, 9, '#ffe9a8', 0.16);  K('bed', 72, 87, 25);
    })();

    // ================= UNDER THE BED =================
    layer = 'm';
    (function underBed() {
      patch(77.6, 17, 119.6, 94.4, 0.045, '#8f6fae');
      // shoe box town
      const sb = (x, z, r, s, c, doorC) => { prop('shoeBox', { color: c }, at(x, 0, z, r + PI, s)); const m = at(x, 0, z, r, s); add('matte', G.xf(G.box(3.3, 3.3, 0.2, doorC), M.t(0, 1.65, -6.62)), m, { solid: false }); for (const k of [-1, 1]) add('matte', G.xf(G.box(1.2, 1.2, 0.2, WARM), M.t(k * 2.7, 2.2, -6.62)), m, { solid: false }); for (const [px, pz, q] of [[3.85, -3.4, 1], [3.85, 0, 1], [3.85, 3.4, 1], [-3.85, -3.4, 1], [-3.85, 0, 1], [-3.85, 3.4, 1]]) add('matte', G.xf(G.box(0.2, 1.3, 1.5, WARM), M.t(px, 2.4, pz)), m, { solid: false }); lamp(x, 3.4, z - cos(r) * 7 * s, 3.4, '#ffd873', 0.4); };
      sb(85, 84, 0.12, 1, C.orange, C.violet); sb(97.5, 87, -0.1, 0.95, C.teal, C.pink); sb(111, 85, 0.25, 1, C.pink, C.blue); lights([80, 9.4, 76], [116, 9.4, 78], 1.2, 12);  K('under', 104.5, 90, 3);
      dustBunny(83, 0, 58, 1.9, 1.5); dustBunny(110, 0, 70, -1, 1.7, '#a9b6e0'); dustBunny(113, 0, 58, 4.5, 1.2, '#d0a9d8'); dustBunny(87, 0, 52, 3, 0.9, '#a9b6e0'); dustBunny(92.5, 0, 72, 2.6, 1.1);
      // torch on its side with its beam across the floor
      const tm = at(112, 1.9, 25, 1.0); add('gloss', G.xf(G.cyl(1.5, 1.5, 9, C.red, 14), M.rx(PI / 2)), tm); add('gloss', G.xf(G.cyl(1.4, 2.1, 2.6, C.yellow, 14), M.mul(M.t(0, 0, -5.6), M.rx(PI / 2))), tm); add('matte', G.xf(G.disc(1.8, [1, 0.97, 0.75, 1], 14), M.mul(M.t(0, 0, -6.95), M.rx(-PI / 2))), tm, { solid: false }); add('gloss', G.xf(G.box(0.7, 0.5, 1.6, C.white), M.t(0, 1.6, 0.6)), tm, { solid: false });
      const cone = G.xf(G.cyl(1.7, 7.5, 27, [1, 0.94, 0.62, 1], 16, false), M.mul(M.t(0, 0.8, -20.4), M.rx(PI / 2))); beams.add(cone, tm); sunny.add(quads(0.09, -5, -30, 5, -7.4, [1, 0.93, 0.6, 1]), at(112, 0, 25, 1.0)); lamp(105.5, 2, 20.8, 5, '#fff0b0', 0.55);
      box(100, 0, 24, 112, 1, 32, C.sky, { r: 0.3, ry: 0.3 }); // an old book beside it
      // lost toys
      prop('cardBox', { w: 9, h: 8, l: 15, open: 'both' }, at(84, 0, 70.5, 0.1)); K('under', 84, 70.5, 6); prop('toyCar', { color: C.yellow }, at(97, 0, 78, 1.2)); prop('sock', { color: C.lime }, at(104, 0, 45, 1.1)); prop('sock', { color: C.pink }, at(90, 0, 40, -0.4)); prop('ball', { kind: 'baseball' }, at(113, 0, 40)); prop('spool', { color: C.pink }, at(106, 0, 54)); prop('marble', { color: C.sky, r: 0.8 }, at(94, 0, 33)); prop('marble', { color: C.lime, r: 0.6 }, at(91, 0, 30)); prop('die', { s: 1.6 }, at(88, 0, 26, 0.5)); prop('gamepad', { color: C.teal }, at(108, 0, 63, 0.7)); prop('cards', { n: 2 }, at(82, 0, 30, 0.4)); prop('domino', { pips: 4 }, at(100, 0, 40, 0.4)); 
       K('under', 116.5, 47, 3);  K('under', 117, 75, 3); arrow(99, 74, 0, glow(C.orange, 0.7), 1); lamp(99, 2, 67, 5, '#ffb35a', 0.3);
    })();

    // ================= DESK CITY =================
    const bracket = (x, y, z, nx, nz) => { const g = G.empty(), s = 0.3; G.into(g, G.xf(G.box(abs(nx) ? 7 : s * 2, 0.6, abs(nz) ? 7 : s * 2, C.white), M.t(nx * 3.5, -0.3, nz * 3.5))); G.into(g, G.xf(G.box(abs(nx) ? 0.6 : s * 2, 6, abs(nz) ? 0.6 : s * 2, C.white), M.t(nx * 0.3, -3, nz * 0.3))); G.into(g, G.tube([[nx * 0.4, -5.6, nz * 0.4], [nx * 3.4, -3.9, nz * 3.4], [nx * 6.4, -0.5, nz * 6.4]], 0.28, C.white, 5)); add('gloss', g, M.t(x, y, z), { solid: false }); };
    const shelf = (x0, z0, x1, z1, y, color, o = {}) => box(x0, y - 1.1, z0, x1, y, z1, color, { fin: 'gloss', r: 0.35, ...o });
    layer = 'm';
    (function desk() {
      // dresser: its drawers stand open like a giant staircase with planks for ramps
      const X0 = -112, X1 = -76, w = '#ffe2b8', D = [[-56, 9.6, C.pink], [-62.5, 17.6, C.yellow], [-69, 25.6, C.sky], [-77, 33, C.lime]];
      shadowBox(X0, -95, X1, -56); box(X0, 0, -95, X1, 1.6, -77, w); box(X0, 1.6, -94.6, X0 + 1.2, 33, -77, w); box(X1 - 1.2, 1.6, -94.6, X1, 33, -77, w); box(X0 - 0.6, 32.9, -95, X1 + 0.6, 34, -76, C.white, { fin: 'gloss' }); box(X0 + 1, 1.6, -78.2, X1 - 1, 33, -77.6, darker(w, 0.12), { r: 0 });
      D.forEach(([z, y, c], i) => {
        const zb = -77.4; box(X0 + 0.6, i ? y - 7.4 : 0.1, z - 1, X1 - 0.6, y, z, c, { fin: 'gloss', r: 0.35 }); for (const x of [-103, -85]) add('metal', G.sphere(1, '#ffd23a', 10, 7), M.mul(M.t(x, y - 3.6, z + 0.6), M.s(1, 1, 0.8)), { solid: false });
        if (i < 3) { box(X0 + 0.6, y - 7, zb, X0 + 1.7, y + 1.3, z - 0.2, w); box(X1 - 1.7, y - 7, zb, X1 - 0.6, y + 1.3, z - 0.2, w); box(X0 + 1.7, y - 1.5, zb, X1 - 1.7, y - 0.12, z - 0.9, lighter(c, 0.55), { r: 0 }); for (let k = 0; k < 4; k++) if (i || k) cbox(X0 + 6 + k * 8, y - 0.35, z - 3.6 - (i === 2 ? 0.5 : 0), 6.4, 0.42, 4.4, CANDY[(k * 3 + i) & 7], { r: 0.2, ry: 0.06 * (k - 1.5), solid: false }); }
      });
      plank([-75, 0, -52.6], [-103.5, 9.62, -52.6], 4.4, [C.pink, C.cream]); box(-111.5, 9.1, -56.3, -103.4, 9.62, -50.3, C.pink, { fin: 'gloss', r: 0.12 }); box(-112.6, 8.2, -56.2, -111.4, 11, -50, C.yellow, { fin: 'gloss' }); cyl(-107.5, 0, -52.6, 1.1, 9.3, C.yellow, { fin: 'gloss' }); cyl(-93, 0, -52.6, 0.9, 5.8, C.yellow, { fin: 'gloss' });
      plank([-105.4, 9.62, -60.6], [-82, 17.62, -60.6], 3.3, [C.yellow, C.cream]); plank([-82.6, 17.62, -67.1], [-105, 25.62, -67.1], 3.3, [C.sky, C.cream]); plank([-105, 25.62, -74.1], [-85, 34.02, -74.1], 3.6, [C.lime, C.cream]);
       box(-85.2, 33.6, -76.4, -77.4, 34.02, -71, C.lime, { fin: 'gloss', r: 0.1 }); box(-77.6, 32.4, -76.4, -76.7, 35.4, -70.6, C.green, { fin: 'gloss' }); box(-85.2, 32.4, -71.4, -77, 35.4, -70.5, C.green, { fin: 'gloss' }); cyl(-78.4, 25.6, -72.2, 0.5, 8, C.yellow, { fin: 'gloss', seg: 8 }); for (const [x0, x1, z, y, c, d] of [[-82.2, -77, -60.6, 17.62, C.yellow, 1], [-111, -104.8, -67.1, 25.62, C.sky, -1]]) { box(x0, y - 0.4, z - 1.65, x1, y, z + 1.65, c, { fin: 'gloss', r: 0.1 }); const e = d > 0 ? x1 : x0; box(e - 0.45, y - 1.6, z - 1.65, e + 0.45, y + 1.4, z + 1.65, darker(c, 0.1), { fin: 'gloss' }); }
      K('desk', -80, -64.5, 21); 
      // on the dresser: piggy bank, mirror, plant
      const pg = at(-104, 34, -86, 0.6 + PI, 1), g = G.empty(), b = (r, sx, sy, sz, x, y, z, c) => G.into(g, G.xf(G.sphere(r, c, 14, 9), M.mul(M.t(x, y, z), M.s(sx, sy, sz)))); b(4, 1, 0.9, 1.25, 0, 4.4, 0, C.pink); b(1.5, 1, 0.85, 0.7, 0, 4.4, -5, '#ff9fc8'); for (const k of [-1, 1]) { b(0.45, 0.6, 1, 0.5, k * 0.55, 4.5, -6, '#d9568f'); b(0.42, 1, 1.2, 0.8, k * 1.7, 6, -3.9, '#3a2a4a'); b(1.1, 1, 1, 0.4, k * 2.2, 7.9, -2.4, '#ff9fc8'); for (const z of [-2.6, 2.6]) G.into(g, G.xf(G.cyl(0.9, 0.9, 2, C.pink, 10), M.t(k * 2, 1, z))); } G.into(g, G.xf(G.box(0.5, 0.1, 2.6, '#8a3a6a'), M.t(0, 8.02, 0.4))); add('gloss', g, pg);
      box(-96, 34, -94.6, -84, 52, -93.4, '#ffd23a', { fin: 'gloss', r: 0.6 }); add('gloss', G.xf(G.box(10, 15.6, 0.2, glow('#bfeeff', 0.6)), M.t(-90, 43, -93.35)), null, { solid: false }); for (const [d, k] of [[-1.5, 1.4], [1.4, 0.6]]) add('gloss', Q(G.empty(), [-90 + d - 3, 37, -93.2], [-90 + d - 3 + k, 37, -93.2], [-90 + d + 3 + k, 49, -93.2], [-90 + d + 3, 49, -93.2], glow('#ffffff', 0.7), [0, 0, 1]), null, { solid: false }); prop('plant', { h: 14 }, at(-80, 34, -90)); K('desk', -90, -91, 40); prop('coin', { r: 0.8 }, at(-97, 34, -80)); prop('button', { color: C.violet }, at(-93, 34, -83));
      // two yardsticks side by side: the bridge
      for (const [z, c] of [[-83.4, '#ffcf6a'], [-81.7, '#ffb95e']]) { plank([-78, 34.1, z], [-48, 29.12, z], 1.7, c, { t: 0.25 }); const k = G.empty(); for (let i = 0; i < 29; i++) { const t = (i + 0.5) / 30, x = -78 + 30 * t, y = 34.14 - 4.98 * t, l = i % 6 === 0 ? 0.8 : 0.4; Q(k, [x, y, z + 0.84 - l], [x, y, z + 0.84], [x + 0.12, y, z + 0.84], [x + 0.12, y, z + 0.84 - l], C.navy, [0, 1, 0]); } add('matte', k, null, { solid: false, cast: false }); }
      // desk fan lying on its back
      const fx = -63, fz = -74; shadowDisc(fx, fz, 8); cyl(fx, 0, fz, 3.4, 2, C.white, { fin: 'gloss', seg: 18 }); add('gloss', G.torus(7.4, 0.45, C.sky, 28, 6), M.t(fx, 3.6, fz), { solid: false }); add('gloss', G.torus(7.4, 0.35, C.sky, 28, 5), M.t(fx, 0.9, fz), { solid: false }); for (let i = 0; i < 28; i++) { const a = (i / 28) * 2 * PI; line([fx + 7.4 * cos(a), 0.9, fz + 7.4 * sin(a)], [fx + 7.4 * cos(a), 3.6, fz + 7.4 * sin(a)], 0.09, C.white, { seg: 3 }); line([fx + 7.4 * cos(a), 3.75, fz + 7.4 * sin(a)], [fx + 1.6 * cos(a), 3.95, fz + 1.6 * sin(a)], 0.08, C.white, { seg: 3 }); } cyl(fx, 3.7, fz, 1.7, 0.45, C.yellow, { fin: 'gloss', seg: 16, solid: false });
      collider.add(G.xf(G.cyl(7.5, 7.7, 3.95, C.white, 18), M.t(fx, 1.97, fz))); wedge(fx, 0, fz + 12, 0, 6, 10.5, 3.95, [C.sky, C.white]); updrafts.push({ min: [fx - 5.6, 3, fz - 5.6], max: [fx + 5.6, 41, fz + 5.6], speed: 20, color: '#bff2ff' }); K('desk', fx, fz, 30, 26); const tubeR = 6.6; { const g = G.empty(), cg = G.empty(), n = 20; for (let i = 0; i < n; i++) { const a = (i / n) * 2 * PI, b = ((i + 1) / n) * 2 * PI, m = (a + b) / 2, lo = sin(m) > 0.55 ? 12 : 3.9, p = (q, y) => [fx + tubeR * cos(q), y, fz + tubeR * sin(q)]; Q(g, p(a, lo), p(b, lo), p(b, 30.4), p(a, 30.4), '#bff2ff', [cos(m), 0, sin(m)]); } glassy.add(g); collider.add(g); for (const [y, c] of [[12.2, C.pink], [18.4, C.yellow], [24.6, C.lime], [30.5, C.orange]]) add('gloss', G.torus(tubeR, 0.32, c, 24, 6), M.t(fx, y, fz), { solid: false }); for (const a of [0.45, PI - 0.45, -0.8, PI + 0.8]) line([fx + tubeR * cos(a), 0, fz + tubeR * sin(a)], [fx + tubeR * cos(a), 30.4, fz + tubeR * sin(a)], 0.28, C.white, { seg: 5, fin: 'gloss' }); }
      tape([[-63, -42], [-63, -56]], 0.5, C.sky, { dash: 2 });
      // the desk
      shadowBox(-50, -95, -2, -70.5); prop('desk', { color: '#ffc47a' }, at(-26, 0, -82.6, PI)); shelf(-75.4, -95, -49.4, -84.4, 29, '#ffb7d3'); bracket(-67, 27.9, -95, 0, 1); bracket(-53, 27.9, -95, 0, 1);
      prop('monitor', { color: C.navy }, at(-27, 29, -89.5, PI)); prop('keyboard', {}, at(-30, 29, -79.6, PI)); prop('deskLamp', { color: C.orange }, at(-45, 29, -91, 2.6)); prop('mug', { color: C.red }, at(-6, 29, -89, 0.6)); prop('headphones', { color: C.pink }, at(-11.5, 29, -80, 0.4)); cyl(-13, 29, -91, 1.8, 3.6, C.teal, { fin: 'gloss', seg: 12, top: 2 }); for (let i = 0; i < 5; i++) line([-13 + cos(i * 1.3) * 0.8, 29.5, -91 + sin(i * 1.3) * 0.8], [-13 + cos(i * 1.3) * 1.9, 35.6 + (i % 3), -91 + sin(i * 1.3) * 1.5], 0.22, CANDY[i + 1], { seg: 6, fin: 'gloss' });
      prop('sticky', { color: C.yellow }, at(-41, 29, -84, 0.3)); prop('eraser', {}, at(-18, 29, -75, 0.6)); prop('pencil', { color: C.lime }, at(-9, 29, -73.4, 1.3)); prop('paperclip', {}, at(-21, 29, -73)); K('desk', -27, -92.6, 34);  
      // the chair: cushion throws him up onto the desk; a loop of track climbs to it
      shadowBox(-34.5, -71, -17.5, -53.5); prop('chair', { color: '#ff7d5c' }, at(-26, 0, -62)); box(-33.4, 18, -69.6, -18.6, 20.3, -54.6, C.yellow, { r: 0.7, kind: 'bounce' }); K('desk', -26, -64, 24, 9);
      track([[33, 0.05, -41.5], [27, 0.5, -47.5], [18, 3.4, -53.5], [6, 8, -57.5], [-6, 13.8, -59.6], [-14, 18, -61.4], [-19.2, 20.4, -62]], { color: C.red, post: (f) => (f.p[0] > -14 ? 0 : null), every: 13 }); 
      // under the desk: bin on its side, cable, foot rest
      patch(-50, -95, -2, -71, 0.04, '#d99a5a'); shadowDisc(-21, -83, 6); const bin = at(-21, 4.6, -83, 0.5); add('gloss', G.xf(G.cyl(5, 4.2, 11, C.sky, 18, false), M.rx(PI / 2)), bin); add('gloss', G.xf(G.cyl(4.8, 4, 11, '#2f9bd8', 18, false), M.rx(PI / 2)), bin, { solid: false }); for (const [x, z, r] of [[-29, -80, 1.3], [-31, -86, 1], [-12.5, -76, 0.9]]) ball(x, r * 0.9, z, r, C.white, { fin: 'matte', seg: 7, rings: 5 }); K('desk', -21, -83, 5);
      add('matte', G.tube([[-6, 0.2, -94], [-8, 0.25, -86], [-11, 0.25, -88], [-10, 0.25, -78], [-5, 0.25, -80], [-5, 0.25, -91]], 0.22, C.navy, 5), null, { solid: false });
      // the red climb goes on from desk to the first shelf
      track([[-46, 29.1, -73.6], [-40, 29.8, -73.4], [-26, 35.6, -73], [-10, 42.6, -74.5], [0, 46.2, -80], [4, 48.02, -85], [4.8, 48.05, -86.4]], { color: C.red, w: 3.8, bank: 0, hang: true }); K('desk', -18, -73.4, 43);
    })();

    // ================= THE HIGH SHELVES =================
    layer = 'h';
    (function high() {
      const bookRow = (x, y, z, n, ry = PI) => prop('books', { n }, at(x, y, z, ry));
      shelf(0, -95, 52, -85, 48, '#ffb7d3'); for (const x of [6, 26, 45]) bracket(x, 46.9, -95, 0, 1); shelf(56, -95, 119.4, -85, 50.4, '#b9e8ff'); for (const x of [62, 82, 102]) bracket(x, 49.3, -95, 0, 1); shelf(109, -86, 119.4, -34, 50.4, '#b9e8ff'); for (const z of [-78, -58, -40]) bracket(119.6, 49.3, z, -1, 0);
      plank([51.4, 48.02, -89], [57, 50.42, -89], 4, [C.yellow, C.cream]);
      prop('plant', { h: 14 }, at(12, 48, -92, 0, 0.7)); bookRow(24, 48, -91.8, 7); prop('trophy', {}, at(35, 48, -92.4, PI, 0.8)); K('shelves', 40, -91, 53); 
      prop('globe', {}, at(66, 50.4, -91.4)); bookRow(79, 50.4, -91.8, 8); prop('rocket', { color: C.red }, at(114.5, 50.4, -91.2)); prop('dino', { color: C.violet }, at(104, 50.4, -92, 2.6));  K('shelves', 116, -86.5, 56);
      for (let i = 0; i < 3; i++) prop('toyCar', { color: CANDY[i * 2] }, at(117.2, 50.4, -74 + i * 8, 0.1)); prop('ball', { kind: 'baseball' }, at(117.4, 50.4, -46)); 
      // the big slide down to the bed
      track([[113.6, 50.42, -37], [113.6, 50, -32], [113.8, 45, -23], [114.4, 34, -3], [115, 25.5, 12], [115, 22.4, 20], [115, 22.35, 25]], { color: C.yellow, w: 4.6, lip: 0.9, bank: 0, hang: true, line: C.red }); K('shelves', 114.4, -3, 38);
      // ruler road, west along the desk wall
      box(-33, 53.8, -95, -27, 55, -86.8, C.lime, { fin: 'gloss' }); bracket(-30, 53.8, -95, 0, 1); for (const [a, b, c] of [[[1, 48.03, -89.4], [-28, 55.02, -89.4], [C.yellow, '#ffe27a']], [[-32, 55.02, -89.4], [-61, 62.02, -89.4], ['#8fe08f', '#b8f0a8']]]) plank(a, b, 2.4, c, { t: 0.25, seg: 1.5 }); K('shelves', -30, -89, 60);
      shelf(-113, -95, -60, -85, 62, '#d6c2ff'); for (const x of [-106, -86, -66]) bracket(x, 60.9, -95, 0, 1); bookRow(-70, 62, -91.8, 6); prop('teddy', { h: 11 }, at(-82, 62, -91.4, PI)); prop('letterBlock', { ch: 'M', color: C.red, s: 3 }, at(-91, 62, -92.4)); prop('letterBlock', { ch: 'E', color: C.sky, s: 3 }, at(-94.4, 62, -92.6, 0.2)); K('shelves', -98, -91.5, 67);
      // round the corner and up to the curtain rail
      track([[-101, 62.05, -88], [-107, 62.4, -86.6], [-113.4, 65.4, -78], [-116, 71.4, -64], [-117, 79.9, -46.6], [-117, 80.02, -43], [-117, 80.02, -40]], { color: C.violet, w: 3.6, hang: true }); K('sky', -116, -63, 76);
      box(-120, 78.5, -46, -114, 80, 27, '#ff8fb8', { fin: 'gloss', r: 0.5 }); for (const z of [-46.8, 27.8]) ball(-117, 77.6, z, 1.7, C.yellow); for (const [a, b] of [[-37.5, -12.7], [-7.4, 21.6]]) { add('gloss', G.tube([[-114.3, 80.55, a], [-114.3, 80.55, b]], 0.4, C.yellow, 8)); for (const z of [a, b]) ball(-114.3, 80.55, z, 0.75, C.yellow, { seg: 8, rings: 6 }); } for (const z of [-30, 6]) { cbox(-119, 80, z, 1.6, 1.8, 1.6, C.yellow, { fin: 'gloss' }); } 
      // lolly stick bridges: to the bookcase, and out to the moon lamp
      stickBridge([-115, 80.02, 26.8], [-72, 62.06, 88], { sag: 3, bow: -5 }); 
      box(-114.8, 79.2, -13.4, -112.9, 80.02, -6.6, '#ff8fb8', { fin: 'gloss', r: 0.15 }); const L = [-34, 82, 1]; stickBridge([-113, 80.02, -10], [L[0] - 10.4, L[1] + 0.02, L[2] - 0.6], { sag: 5.5, bow: 7, w: 3.6 }); K('sky', -80, -13, 82);
      // the moon lamp: a great glowing cheese hung from the ceiling. The top of the world
      const cheese = glow('#ffd84a', 0.62); add('gloss', G.lathe([[10.4, 0], [11, -0.7], [11, -4.4], [10.2, -5.2], [0, -5.4]], cheese, 32), M.t(...L)); add('gloss', G.disc(10.4, glow('#ffe88a', 0.5), 32), M.t(...L)); for (let i = 0; i < 12; i++) { const a = i * 0.55 + 0.2, r = 0.7 + (i % 3) * 0.35; add('matte', G.disc(r, glow('#e8a51f', 0.6), 10), M.mul(M.t(L[0], L[1] - 1.5 - (i % 3) * 1.1, L[2]), M.ry(a), M.t(11.03, 0, 0), M.rz(-PI / 2)), { solid: false }); } for (let i = 0; i < 6; i++) { const a = i * 2.4 + 0.5, r = 3 + (i % 3) * 2.4; add('matte', G.disc(0.8 + (i % 2) * 0.4, glow('#f5bf3a', 0.5), 12), M.t(L[0] + cos(a) * r, L[1] + 0.04, L[2] + sin(a) * r), { solid: false }); }
      for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.55; line([L[0] + 9.8 * cos(a), L[1], L[2] + 9.8 * sin(a)], [L[0], HI, L[2]], 0.14, C.cream, { cast: false }); } prop('trophy', {}, at(L[0] + 5, L[1], L[2], PI / 2));   K('sky', L[0] + 1, L[2] + 6, 87); K('sky', L[0] + 8.4, L[2] - 3.5, 87);
      // model plane on strings under the bridge
      const pm = at(-76, 63, -13, 0.5), pl = G.empty(), pa = (gg, m) => G.into(pl, G.xf(gg, m)); pa(G.capsule(2.3, 15, C.red, 14, 8), M.rx(PI / 2)); pa(bev(31, 0.7, 6, 0.3, C.white), M.t(0, 1.6, -2)); pa(bev(6, 0.72, 6.05, 0.3, C.yellow), M.t(-12.6, 1.6, -2)); pa(bev(6, 0.72, 6.05, 0.3, C.yellow), M.t(12.6, 1.6, -2)); pa(bev(11, 0.5, 3.6, 0.2, C.white), M.t(0, 0.8, 8.2)); pa(bev(0.5, 5, 3.6, 0.2, C.yellow), M.t(0, 3, 8.4)); pa(G.sphere(1.6, '#bdf3ff', 10, 6), M.mul(M.t(0, 2.2, -1), M.s(1, 0.9, 1.5))); pa(G.sphere(0.9, C.yellow, 8, 6), M.t(0, 0, -10)); add('gloss', pl, pm); for (const x of [-12, 12]) { const q = M.pt(pm, x, 2, -2); line(q, [q[0] * 0.8 - 15, HI, q[2]], 0.05, C.cream, { seg: 3, cast: false }); } K('sky', -88, -8.7, 67, 1.6);
      // bookcase top and the skyway across the door to the bed
      K('sky', -54, 91, 68); add('gloss', G.tube([[-65, 62.6, 84.5], [-40.5, 62.6, 84.5]], 0.45, C.yellow, 8)); for (const x of [-65, -40.5]) ball(x, 62.6, 84.5, 0.8, C.yellow, { seg: 8, rings: 6 }); prop('books', { n: 5 }, at(-44, 62, 91.6)); 
      track([[-37.5, 62.05, 87], [-32, 61.8, 87], [-12, 57.6, 86], [20, 51, 85], [55, 44.2, 86.4], [74, 40.7, 89.6], [80, 40.45, 90.6]], { color: C.violet, w: 4, hang: true, bank: 0 }); K('sky', 4, 86, 60); lights([-36, 66, 92], [78, 48, 93], 6, 18);
    })();
    layer = 'm';
    (function bookcase() {
      shadowBox(-72, 84, -36, 95); prop('bookshelf', { color: '#ffffff' }, at(-54, 0, 89.4)); 
      for (let s = 0; s < 5; s++) { const y = shelfY(s); for (const [x, n] of [[-65 + (s % 2) * 3, 6], [-45 - (s % 3) * 2, 5]]) prop('books', { n: s ? n : 5 }, at(x + (s ? 0 : x < -55 ? 0 : 3), y, 91)); if (s) prop(['', 'dino', 'rocket', 'globe', 'trophy'][s], { color: CANDY[s] }, at(-55 + (s % 2), y, 90, 0.3, s === 2 ? 0.7 : s === 3 ? 0.8 : 1)); }
      
    })();
    function shelfY(i) { return 2.55 + i * 11.9; }

    // ================= BLOCK CASTLE and the HELTER-SKELTER =================
    (function castle() {
      const X0 = 58, X1 = 88, Z0 = -88, Z1 = -50, H = 8, t = 4.4, cols = ['#ffb98a', '#ffd97a', '#ff9f9f', '#a8d8ff', '#b8eab0', '#d8b8ff']; let k = 0;
      shadowBox(X0, Z0, X1, Z1); shadowDisc(100, -70, 11); patch(X0 + t, Z0 + t, X1 - t, Z1 - t, 0.05, '#ffe9a8');
      const wall = (x0, z0, x1, z1) => { const alongX = x1 - x0 > z1 - z0, L = alongX ? x1 - x0 : z1 - z0, n = Math.round(L / 7.5); for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) { const a = (i * L) / n, b = ((i + 1) * L) / n, c = cols[(k++ * 5 + r * 2) % 6]; box(alongX ? x0 + a : x0, r * 4, alongX ? z0 : z0 + a, alongX ? x0 + b : x1, r * 4 + 4, alongX ? z1 : z0 + b, c, { r: 0.35, solid: false }); } collider.add(G.xf(G.box(x1 - x0, H, z1 - z0, C.white), M.t((x0 + x1) / 2, H / 2, (z0 + z1) / 2))); };
      wall(X0, Z0, X1, Z0 + t); wall(X0, Z0 + t, X0 + t, Z1 - t); wall(X1 - t, Z0 + t, X1, Z1 - t); wall(X0, Z1 - t, 68.5, Z1); wall(77.5, Z1 - t, X1, Z1);
      // gate arch
      box(68, 6.9, Z1 - t, 78, 8, Z1, C.red, { fin: 'gloss' }); add('matte', sweepArch(73, Z1, 4.5, 5.6, 0.6, C.yellow), null, { solid: false }); for (const x of [68.8, 77.2]) box(x - 0.6, 0, Z1 - t - 0.3, x + 0.6, 7, Z1 + 0.4, C.yellow);
      // battlements on the outside edge
      const mer = (x, z) => cbox(x, H, z, 1.5, 1.5, 1.5, cols[k++ % 6], { r: 0.15 }); for (let x = X0 + 5; x < X1 - 4; x += 3.2) { mer(x, Z0 + 0.9); mer(x, Z1 - 0.9); } for (let z = Z0 + 5; z < Z1 - 4; z += 3.2) { mer(X0 + 0.9, z); if (z < -83 || z > -78) mer(X1 - 0.9, z); }
      // corner towers with cones
      for (const [x, z, h, c] of [[X0, Z0, 17, C.red], [X0, Z1, 14, C.blue], [X1, Z1, 14, C.red]]) { cyl(x, 0, z, 4.2, h, cols[k++ % 6], { seg: 18 }); cyl(x, h, z, 5, 1.2, C.cream, { seg: 18 }); cyl(x, h + 1.2, z, 5.2, 8, c, { top: 0, seg: 18, fin: 'gloss' }); const f = G.empty(); G.into(f, G.tri([x, h + 12.8, z], [x, h + 10.6, z], [x + 3.4, h + 11.7, z], C.yellow)); add('matte', f, null, { solid: false }); line([x, h + 9, z], [x, h + 13, z], 0.12, C.cream); for (const a of [0.8, 2.4, 4]) { const wx = x + 4.23 * cos(a), wz = z + 4.23 * sin(a); add('matte', G.xf(G.disc(0.9, C.navy, 10), M.mul(at(wx, h - 3.4, wz, -a), M.rz(-PI / 2), M.s(1.3, 1, 0.8))), null, { solid: false }); } }
      // ramp up inside, keep in the middle of the yard
      plank([65.2, 0, -57], [65.2, 8, -79.5], 4.4, [C.orange, C.cream]); box(62.4, 7.6, -84, 67.4, 8, -79.5, C.orange, { r: 0.1 }); box(70.5, 0, -77, 79.5, 5, -68, '#a8d8ff', { r: 0.4 }); box(71.7, 5, -75.8, 78.3, 9.6, -69.2, '#ffd97a', { r: 0.4 }); cyl(75, 9.6, -72.5, 4.8, 5.5, C.violet, { top: 0, seg: 4, ry: 0, fin: 'gloss' }); wedge(75, 0, -63.4, 0, 5, 9.2, 5, [C.pink, C.cream]); for (const x of [-1, 1]) { box(75 + x * 1.5 - 0.7, 6.2, -69.2, 75 + x * 1.5 + 0.7, 8.4, -69, WARM, { r: 0, solid: false }); }
      K('castle', 82, -84.5 + 6, 3); K('castle', 73, -48.2, 12, 1.6); K('castle', 60.5, -66, 12); 
      // the spiral: from the wall walk, twice round the candy pole, onto the high shelf
      const cx = 100, cz = -70, r = 8, pts = [[85, 8.02, -86], [90, 8.1, -84.6], [95, 8.7, -80]], n = 23; for (let i = 0; i <= n; i++) { const a = -PI / 2 + (i / n) * 5.5 * PI; pts.push([cx + r * cos(a), MC.lerp(10, 48.4, i / n), cz + r * sin(a)]); } pts.push([92, 49.3, -75], [92, 50.2, -80.5], [92, 50.42, -86.5]);
      track(pts, { color: (i) => (floor(i / 3) % 2 ? C.red : C.white), line: C.yellow, lipColor: C.yellow, w: 4.6, bank: 2.2, lip: 0.8, layer: 'm' });  K('castle', cx, cz - r, 29); K('castle', cx, cz + r, 40);
      const pole = G.grid(14, 40, (u, v) => { const a = u * 2 * PI, y = v * 61; return [[1.5 * cos(a), y, -1.5 * sin(a)], [cos(a), 0, -sin(a)]]; }, (x, y, z) => ((floor((atan2(z, x) / (2 * PI)) * 2 + y / 7 + 50) & 1) ? C.red : C.white)); add('gloss', pole, M.t(cx, 0, cz)); cyl(cx, 0, cz, 4, 1.4, C.yellow, { top: 2.4, seg: 18, fin: 'gloss' }); add('gloss', G.lathe([[0, 9], [2, 6.4], [6, 3], [12.6, 0], [12.4, -0.8]], (x, y, z) => ((floor((atan2(z, x) / (2 * PI)) * 16 + 32) & 1) ? C.red : C.white), 32), M.t(cx, 60, cz)); ball(cx, 70, cz, 1.6, C.yellow);
      for (let y = 13; y < 50; y += 3.5) { const a = -PI / 2 + ((y - 10) / 38.4) * 5.5 * PI; line([cx, y - 1.6, cz], [cx + (r - 1.5) * cos(a), y - 0.5, cz + (r - 1.5) * sin(a)], 0.3, C.yellow, { seg: 5, fin: 'gloss' }); }
      // blocks lying about
      for (const [x, z, s, ch, c, ry, y] of [[93, -53, 4, 'R', C.green, 0.3, 0], [98.5, -52, 4, 'O', C.orange, -0.2, 0], [96, -52.3, 4, 'L', C.blue, 0.1, 4], [113, -88, 4, 'G', C.pink, 0.5, 0], [115, -62, 4, 'X', C.violet, 0.2, 0]]) prop('letterBlock', { s, ch, color: c }, at(x, y, z, ry)); wedge(103.6, 0, -52, PI / 2, 4, 7, 4, C.yellow); K('castle', 113, -70, 3);
      // rocket and mouse-hole corner between castle and desk
      shadowDisc(42, -84, 8); prop('rocket', { color: C.red }, at(42, 0, -84, 0.4, 1.9)); prop('ball', { kind: 'basket' }, at(9, 0, -88)); shadowDisc(9, -88, 3.6); prop('book', { color: C.green, w: 8, l: 11 }, at(30, 0, -86, 0.3)); prop('book', { color: C.yellow, w: 7, l: 10 }, at(30, 1.2, -86, 0.1)); arrow(21, -80, 0, C.pink, 1.1); K('plaza', 50, -91, 3);
      for (const k of [-1, 1]) box(21 + k * 3.4 - 0.45, 0, -95.2, 21 + k * 3.4 + 0.45, 6.6, -94, C.yellow, { fin: 'gloss' }); box(17, 6, -95.2, 25, 7, -93.9, C.yellow, { fin: 'gloss' }); add('gloss', G.extrude([[-2.4, -1.1], [2.4, -1.1], [2.4, 1.3], [-2.4, 0.1]], 0.8, '#ffd23f', '#ffdf6a'), M.t(21, 8.7, -94.4), { solid: false }); for (const [x, y, r] of [[21.8, 8.6, 0.42], [20.4, 8.1, 0.28], [22.7, 9.2, 0.25]]) add('gloss', G.disc(r, '#e8a51f', 10), M.mul(M.t(x, y, -93.97), M.rx(PI / 2)), { solid: false }); for (const k of [-1, 1]) { line([21 + k * 4.6, 0, -93.4], [21 + k * 4.6, 5.4, -93.4], 0.2, C.woodL, { seg: 6 }); bulb([21 + k * 4.6, 6, -93.4], '#ffd873', 0.6, 1.4); } box(17.6, 0, -92.6, 24.4, 0.16, -89.2, C.teal, { r: 0.07, solid: false }); patch(18.4, -92, 23.6, -89.8, 0.18, '#a6efe4'); lamp(21, 8, -93.6, 4, '#ffd873', 0.5);
    })();
    function sweepArch(x, z, r, h, d, c) { const pts = []; for (let i = 0; i <= 10; i++) { const a = PI - (i / 10) * PI; pts.push([x + r * cos(a), h - 1.8 + 2.8 * sin(a), z + 0.2]); } return G.tube([[x - r, 0, z + 0.2], ...pts, [x + r, 0, z + 0.2]], d, c, 6); }

    // ================= MUSIC CORNER =================
    (function music() {
      // floor piano
      box(83.4, 0, -36.6, 106.6, 0.3, 8.6, '#5a48c8', { r: 0.12, fin: 'gloss' }); shadowBox(83.4, -36.6, 106.6, 8.6); for (let i = 0; i < 15; i++) { const z = -35.6 + i * 2.9; box(92, 0.3, z, 105.8, 0.5, z + 2.7, i % 7 === 0 ? CANDY[(i / 7) * 3] : C.white, { fin: 'gloss', r: 0.08, solid: false }); patch(84.4, z, 91, z + 2.7, 0.33, CANDY[i % 8]); if (![2, 6].includes(i % 7) && i < 14) box(92, 0.5, z + 1.9, 100, 0.85, z + 3.8, '#3a2f6a', { fin: 'gloss', r: 0.1, solid: false }); }
       
      // drums throw him high
      const drum = (x, z, s, c) => { shadowDisc(x, z, 5 * s); prop('drum', { color: c }, at(x, 0, z, 0.3, s)); }; drum(112, -8, 1.2, C.red); drum(113, 6, 1, C.sky); drum(80, -14, 0.54, C.yellow); wedge(100.4, 0.3, -8, -PI / 2, 5, 11.2, 5.7, [C.yellow, C.cream]); K('music', 112, -8, 13, 7);
      for (const r of [-0.5, 0.25]) line([106, 0.4, 2 + r * 4], [111, 5.4, 5 + r * 3], 0.25, C.woodL, { fin: 'gloss', seg: 6 });
      // boom box, guitar, xylophone, tambourine
      shadowBox(109.5, -34, 118, -17); const bm = at(114, 0, -25.5, -PI / 2), bb = (g, m, o) => add('gloss', G.xf(g, m), bm, o); bb(bev(17, 9.5, 6.5, 0.8, C.pink), M.t(0, 4.75, 0)); for (const s of [-1, 1]) { bb(G.cyl(3.3, 3.3, 0.5, '#4a3f7a', 18), M.mul(M.t(s * 5, 4.4, 3.3), M.rx(PI / 2)), { solid: false }); bb(G.cyl(0.9, 1.9, 0.7, C.yellow, 14), M.mul(M.t(s * 5, 4.4, 3.5), M.rx(PI / 2)), { solid: false }); } bb(bev(4.4, 2.6, 0.4, 0.1, '#bff2ff'), M.t(0, 4.4, 3.3), { solid: false }); for (let i = 0; i < 4; i++) bb(bev(0.9, 0.5, 0.7, 0.1, CANDY[i * 2]), M.t(-1.8 + i * 1.2, 7.6, 3.3), { solid: false }); bb(G.tube([[-6.5, 9.4, 0], [-6, 11.8, 0], [6, 11.8, 0], [6.5, 9.4, 0]], 0.4, C.white, 6), M.id(), { solid: false }); K('music', 114.5, -20, 11);
      prop('guitar', {}, at(112.4, 0, -39.5, -PI / 2)); prop('xylophone', {}, at(80, 0, -2, 0.3)); K('music', 116.6, -14.5, 3); prop('headphones', { color: C.teal }, at(82, 0, -40, 0.8)); prop('outlet', {}, M.mul(at(119.6, 8, -10, -PI / 2), M.s(1)));
      // posters are hung by the main sheet of pictures
    })();

    // ================= DRY POOL, BRICK CITY, WINDOW SEAT =================
    (function west() {
      const cx = -84, cz = 54; shadowDisc(cx, cz, 17.6); add('gloss', G.lathe([[15.4, 5.7], [16.4, 6.05], [17.5, 5.4], [18, 4], [17.7, 3], [18, 2], [17.6, 0.7], [17, 0]], (x, y) => (y > 4.3 ? C.sky : y > 2.6 ? C.white : C.pink), 32), M.t(cx, 0, cz)); add('gloss', G.lathe([[0, 0.25], [5, 0.25], [9.4, 0.4], [12, 1.3], [13.9, 3], [15.4, 5.7]], (x, y, z) => { const r = hypot(x, z); return r < 5.2 ? '#fff3b0' : r < 9.6 ? '#9be8ff' : r < 12.2 ? '#5fd0ff' : r < 14 ? '#ffffff' : C.sky; }, 32), M.t(cx, 0, cz));
      for (let i = 0; i < 12; i++) { const a = i * 0.52 + 0.2; add('gloss', G.xf(G.extrude(G.star(1, 0.5), 0.12, C.yellow), M.rz(-PI / 2)), M.mul(M.t(cx + 18 * cos(a), 3.4, cz + 18 * sin(a)), M.ry(-a), M.rz(PI / 2), M.ry(PI / 2)), { solid: false }); }
      add('gloss', G.xf(G.extrude(G.star(6.4, 3.2), 0.1, C.pink), M.rx(-PI / 2)), at(cx, 0.36, cz, 0.3), { solid: false }); add('gloss', G.xf(G.extrude(G.star(4.6, 2.3), 0.1, C.white), M.rx(-PI / 2)), at(cx, 0.4, cz, 0.3), { solid: false }); for (let i = 0; i < 10; i++) { const a = i * 0.628; add('gloss', G.disc(0.9, i % 2 ? C.violet : C.orange, 12), M.t(cx + 8.4 * cos(a), 0.46, cz + 8.4 * sin(a)), { solid: false }); }
      plank([-52.6, 0, 57], [-67.4, 5.95, 55.4], 5, [C.orange, C.cream]); plank([-67.4, 5.95, 55.4], [-78.4, 0.4, 54.4], 4.4, [C.lime, C.cream], { t: 0.2 }); arrow(-49, 57.3, -PI / 2, C.orange, 1);
      const dk = at(-93, 0.3, 61, 2.3, 1.15), d = G.empty(), b = (r, sx, sy, sz, x, y, z, c) => G.into(d, G.xf(G.sphere(r, c, 14, 9), M.mul(M.t(x, y, z), M.s(sx, sy, sz)))); b(3, 1, 0.75, 1.3, 0, 2.1, 0, C.yellow); b(1.8, 1, 1, 1, 0, 5, -2.2, C.yellow); b(0.85, 1.2, 0.45, 1.2, 0, 4.7, -4.1, C.orange); b(1.2, 0.9, 0.9, 1, 0, 3.1, 3.2, C.yellow); for (const k of [-1, 1]) { b(0.28, 1, 1.3, 1, k * 0.85, 5.6, -3.7, '#33264a'); b(1.5, 0.45, 0.7, 1.2, k * 2.8, 2.7, 0.6, '#ffc22a'); } add('gloss', d, dk); prop('ball', { kind: 'tennis' }, at(-79, 0.4, 62)); K('pool', -84, 54, 4);  
      // toy chest and games in the corner
      shadowBox(-110, 79, -78, 95); prop('toyChest', { color: C.orange }, at(-94, 0, 87)); prop('ball', { kind: 'basket' }, at(-114, 0, 88)); prop('rocket', { color: C.teal }, at(-76, 0, 90, 0.3, 0.9)); K('pool', -112, 78, 3); K('pool', -94, 87, 30);
      // brick city
      const tower = (x0, z0, x1, z1, y0, y1, c, o = {}) => { let y = y0, i = 0; while (y < y1 - 0.1) { const h = min(2.5, y1 - y); box(x0, y, z0, x1, y + h - 0.12, z1, i++ % 2 ? c : lighter(c, 0.14), { fin: 'gloss', r: 0.14, solid: false }); y += h; } collider.add(G.xf(G.box(x1 - x0, y1 - y0, z1 - z0, C.white), M.t((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2))); if (!o.flat) for (let x = x0 + 1.25; x < x1; x += 2.5) for (let z = z0 + 1.25; z < z1; z += 2.5) add('gloss', G.cyl(0.78, 0.78, 0.4, c, 8), M.t(x, y1, z), { solid: false }); shadowBox(x0, z0, x1, z1); for (let f = y0 + 2.5; f < y1 - 1.5 && !o.blind; f += 5) for (let x = x0 + 2.2; x < x1 - 1.5; x += 3.2) for (const s of [-1, 1]) add('gloss', G.box(1.5, 1.7, 0.12, '#d9f6ff'), M.t(x, f + 1.1, s < 0 ? z0 - 0.04 : z1 + 0.04), { solid: false }); for (let f = y0 + 2.5; f < y1 - 1.5 && !o.blind; f += 5) for (let z = z0 + 2.2; z < z1 - 1.5; z += 3.2) for (const s of [-1, 1]) add('gloss', G.box(0.12, 1.7, 1.5, '#d9f6ff'), M.t(s < 0 ? x0 - 0.04 : x1 + 0.04, f + 1.1, z), { solid: false }); };
      patch(-87.5, -25.5, -58.5, 21.5, 0.05, '#8fd66a'); tape([[-73.4, -25], [-73.4, 21]], 5.6, '#8a90b8'); tape([[-73.4, -24], [-73.4, 21]], 0.4, C.white, { dash: 1.6 });
      const para = (x0, z0, x1, z1, y, c) => box(x0, y, z0, x1, y + 1.25, z1, lighter(c, 0.2), { fin: 'gloss', r: 0.14 }); para(-69.9, 18.7, -59.9, 19.9, 5, C.red); para(-86.4, 18.7, -76.4, 19.9, 8.6, C.blue); para(-86.4, 9.9, -85.2, 18.7, 8.6, C.blue); para(-86.4, -23.5, -85.2, -13.5, 7.5, C.green); para(-86.4, -23.5, -76.4, -22.3, 7.5, C.green); tower(-69.9, 9.9, -59.9, 19.9, 0, 5, C.red); tower(-86.4, 9.9, -76.4, 19.9, 0, 8.6, C.blue); tower(-86.4, -6, -78.9, 4, 0, 12.5, C.yellow); tower(-86.4, -23.5, -76.4, -13.5, 0, 7.5, C.green); tower(-69.9, -7.6, -62.4, -0.1, 0, 10, C.violet); tower(-69.9, -23.5, -59.9, -13.5, 0, 6.6, C.orange, {}); tower(-67.4, -21, -62.4, -16, 6.6, 14, C.white);
      plank([-61.9, 0, -4], [-61.9, 5, 9.9], 3.6, C.cream); plank([-70, 5.02, 14.9], [-76.4, 8.62, 14.9], 6, C.lime); plank([-82.6, 8.62, 15.6], [-82.6, 12.52, 4], 6.6, C.pink); plank([-86.4, 12.52, -1], [-97.2, 14.1, -1], 4, C.orange); plank([-76.4, 7.52, -18.5], [-69.9, 6.62, -18.5], 3, C.sky); plank([-79, 12.52, -4.4], [-79, 7.52, -13.5], 3, C.teal); plank([-59.9, 6.62, -21.5], [-59.9, 6.62, -21.4], 0.1, C.teal, { solid: false }); plank([-68, 6.62, -13.5], [-68, 10.02, -5.6], 2.6, C.yellow);
      K('bricks', -65, 15, 9); K('bricks', -83, 0, 16); K('bricks', -81.5, -20.5, 11);   prop('toyCar', { color: C.red }, at(-74.8, 0, 9)); prop('toyCar', { color: C.yellow }, at(-72, 0, -16, PI)); 
      for (const [x, z] of [[-57, -20], [-57, 4], [-88.6, 7]]) { cyl(x, 0, z, 0.4, 2, '#c98a4a', { fin: 'gloss', seg: 6 }); ball(x, 3.6, z, 1.9, C.green, { seg: 9, rings: 6 }); }
      // window seat, with somebody asleep on it
      box(-119.8, 0, -44, -97.4, 11.5, 24, C.white, { fin: 'gloss', r: 0.4 }); for (let i = 0; i < 4; i++) { box(-97.6, 1.4, -42 + i * 16.4, -96.9, 10.4, -27.4 + i * 16.4, '#ffd1e6', { solid: false }); ball(-96.7, 8.6, -34.7 + i * 16.4, 0.7, C.yellow, { seg: 8, rings: 6, solid: false }); } shadowBox(-120, -44, -97, 24); box(-119.8, 11.5, -44, -97.2, 14, 24, '#ff9ec4', { r: 1.1 }); for (let i = 0; i < 11; i++) patch(-119, -41.6 + i * 6, -98.6, -39.2 + i * 6, 14.03, '#ffc2da');
      box(-120, 29, -46, -112, 30, 26, C.white, { fin: 'gloss', r: 0.35 }); wedge(-113, 0, 36.6, 0, 10, 28, 14, [C.teal, '#a6efe4']); 
      prop('pillow', { color: C.sky }, at(-102.5, 14, 15, 1.3, 0.6)); prop('pillow', { color: C.yellow }, at(-116, 14, -39, 1.4, 0.75)); prop('plant', { h: 14 }, at(-116, 30, -38, 0, 0.8)); prop('plant', { h: 14 }, at(-116.4, 30, 8, 1, 0.6)); prop('mug', { color: C.pink }, at(-117, 30, -18, 2)); K('window', -114, -30, 34);  K('window', -116.8, -13, 20, 1.4);
      for (const [z, w] of [[-47, 12], [29, 12]]) prop('curtain', { w, h: 40, color: '#ffb0d0' }, at(-117, 39, z, PI / 2));
      // orange road: from the plaza, past the pool, up to the sill
      track([[-19, 0.05, 61], [-30, 0.7, 62.5], [-46, 4.4, 69], [-64, 7.8, 75], [-84, 11.6, 76.2], [-101, 15.4, 75], [-112, 19, 67], [-115.2, 23, 53], [-115.4, 27.6, 36], [-115.4, 30.05, 25], [-115.4, 30.05, 21]], { color: C.orange, w: 4.4, post: (f) => (f.p[0] < -106 ? null : 0) }); arrow(-13, 60.5, -PI / 2, C.orange, 1.1); K('plaza', -64, 75, 12); K('window', -115.2, 45, 28);
      prop('ball', { kind: 'soccer' }, at(-104, 0, -50)); shadowDisc(-104, -50, 3.6);
    })();

    // ================= LAUNDRY HILLS =================
    (function laundry() {
      const blobs = [[31, 70], [37, 64], [45, 68], [40, 76], [31, 80], [48, 78], [36, 71], [44, 84], [28, 74]], hh = (x, z) => { const d = min(1, hypot((x - 38) / 16.5, (z - 74) / 14)), q = 1 - d * d; return 6.6 * q * q + 0.35 * q * (sin(x * 0.9 + z * 0.5) + sin(z * 1.1 - x * 0.4)) - (d >= 1 ? 0.1 : 0.02); }, cs = [C.sky, C.pink, C.yellow, C.lime, C.violet, C.orange, C.white, C.teal, C.red];
      shadowDisc(38, 74, 13.5); hill(21, 59.5, 55, 88.5, 26, 22, hh, (x, z) => { let b = 0, bd = 1e9; blobs.forEach(([u, v], i) => { const d = hypot(x - u, z - v) + 1.4 * sin(x * 0.8 + i) + sin(z * 0.9); if (d < bd) { bd = d; b = i; } }); const s = b === 0 || b === 4 ? floor((x + z) / 1.9) & 1 : b === 2 || b === 7 ? floor(z / 1.8) & 1 : 0; return s ? lighter(cs[b], 0.55) : cs[b]; });
      prop('sock', { color: C.red }, at(33, hh(33, 66) + 0.1, 66, 0.4, 1, -0.4)); prop('cap', { color: C.blue }, at(38, hh(38, 74) - 0.5, 74, 2.6)); K('laundry', 38, 74, 13, 1.8); shadowBox(16, 64, 22, 77); prop('sneaker', { color: C.red }, at(18.5, 0, 70, 0.25, 1.1)); prop('sneaker', { color: C.red }, at(24, 0, 60.4, 1.1, 1.1)); K('laundry', 18.5, 70, 8, 2); 
      shadowBox(42, 86, 54.6, 95); prop('backpack', { color: C.teal }, at(48, 0, 90)); K('laundry', 35.5, 91, 3);  prop('sock', { color: C.yellow }, at(56, 0, 57, 1.2)); prop('sneaker', { color: C.sky }, at(28, 0, 91, -1.2, 0.95));
    })();

    // ================= THE HALLWAY =================
    (function hall() {
      box(-10, 0, 100, 26, 0.25, 122, '#8a5cff', { r: 0.1 }); for (let i = 0; i < 4; i++) patch(-8 + i * 2, 102 + i * 2, 24 - i * 2, 120 - i * 2, 0.26 + i * 0.01, [C.yellow, '#8a5cff', C.pink, '#8a5cff'][i]);
      cyl(15, 0.8, 112, 6.6, 2.6, '#f4f7ff', { fin: 'gloss', seg: 26, top: 6.3 }); cyl(15, 0.3, 112, 6.8, 0.9, '#5a48c8', { fin: 'gloss', seg: 26 }); add('gloss', G.disc(2, C.teal, 18), M.t(15, 3.44, 112), { solid: false }); add('gloss', G.disc(0.6, glow('#7dffcf', 0.9), 10), M.t(15, 3.47, 107.8), { solid: false }); wedge(15, 0, 121.4, 0, 5, 7, 3.4, C.teal); K('hall', 15, 112, 8, 2.2); 
      lights([-22, 40, 129], [34, 40, 129], 3, 12); box(-24, 0, 130, 36, 5, 131, C.white, { fin: 'gloss' }); box(-24, 16, 130, 36, 17.6, 131, C.pink, { fin: 'gloss' });
      prop('sneaker', { color: C.yellow }, at(31.5, 0, 126, 0.1, 1.15)); prop('sneaker', { color: C.yellow }, at(26, 0, 126.6, -0.1, 1.15)); prop('ball', { kind: 'soccer' }, at(31, 0, 102)); lamp(6, 60, 112, 30, '#ffd873', 0.25);
    })();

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
    function tunnel(pts, { w = 7.4, h = 7.2, floor: fc = ['#8b7bd8', '#9a8be6'], wall = ['#b9c6ea', '#a9b8e2'], ring = CANDY, every = 4, fin = 'gloss' } = {}) {
      const fr = path(pts, 3), hw = w / 2, arc = []; for (let i = 0; i <= 8; i++) { const a = PI * (i / 8); arc.push([hw * cos(a) * 1.02, h * 0.45 + h * 0.55 * sin(a), -cos(a), -sin(a)]); }
      sweep(fr, (f, i) => { const c = wall[i % wall.length], o = [[-hw, 0, hw, 0, 0, 1, fc[i % fc.length]], [hw, 0, arc[0][0], arc[0][1], -1, 0.1, c], [-hw, 0, arc[8][0], arc[8][1], 1, 0.1, c]]; for (let k = 0; k < 8; k++) o.push([arc[k][0], arc[k][1], arc[k + 1][0], arc[k + 1][1], arc[k][2], arc[k][3], c, arc[k + 1][2], arc[k + 1][3]]); return o; }, fin);
      fr.forEach((f, i) => { if (i % every !== 2) return; const c = ring[((i / every) | 0) % ring.length], pts2 = [[hw, 0.1], [hw, h * 0.45], ...arc.slice(1, 8).map((a) => [a[0], a[1]]), [-hw, h * 0.45], [-hw, 0.1]].map(([d, y]) => { const q = 0.97; return [f.p[0] + f.R[0] * d * q + f.U[0] * y, f.p[1] + y * (y > 3 ? 0.97 : 1), f.p[2] + f.R[2] * d * q]; }); add('matte', G.tube(pts2, 0.16, glow(c, 0.9), 4), null, { solid: false }); lamp(f.p[0], f.p[1] + h * 0.8, f.p[2], 4.5, c, 0.3); });
      return fr;
    }
    const col2 = (a, b) => (x, z, i, j) => ((i + j) % 2 ? a : b);
    (function under() {
      // three ways down
      const shaft = (x0, x1, z0, z1, c) => { const g = G.empty(); if (x1 - x0 > z1 - z0) for (const [z, s] of [[z0, 1], [z1, -1]]) Q(g, [x0, YU, z], [x1, YU, z], [x1, 0, z], [x0, 0, z], c, [0, 0, s]); else for (const [x, s] of [[x0, 1], [x1, -1]]) Q(g, [x, YU, z0], [x, YU, z1], [x, 0, z1], [x, 0, z0], c, [s, 0, 0]); add('matte', g, null, { layer: 'd', cast: false }); };
      plank([VENT.x0, 0.01, -32.5], [VENT.x1, YU, -32.5], 7, ['#cfd9f2', '#b5c4ea'], { layer: 'd', fin: 'gloss', seg: 2.6 }); shaft(VENT.x0, VENT.x1, VENT.z0, VENT.z1, '#b9c4ea'); for (let i = 0; i < 6; i++) { const x = VENT.x0 + 5 + i * 5, y = -((x - VENT.x0) * 14) / 30; for (const z of [-35.8, -29.2]) line([x, y, z], [x, -0.1, z], 0.16, glow(CANDY[i], 0.85), { layer: 'd' }); }
      plank([48, 0.01, 51.6], [20, YU, 51.6], 6, ['#e8a95e', '#f2bd78'], { layer: 'd', seg: 2.4 }); shaft(19.8, BOARD.x1, BOARD.z0, BOARD.z1, '#c98a54'); for (let i = 0; i < 5; i++) { const x = 44 - i * 5; for (const z of [48.8, 54.4]) bulb([x, -1.4 - max(0, (44 - x) * 0.18), z], CANDY[i + 1], 0.26); }
      for (const [x0, x1, z0, z1] of [[VENT.x1, VENT.x1, VENT.z0, VENT.z1]]) add('matte', Q(G.empty(), [x0, CY - 0.4, z0], [x0, CY - 0.4, z1], [x0, 0, z1], [x0, 0, z0], '#c98a54', [-1, 0, 0]), null, { layer: 'd' }); add('matte', Q(G.empty(), [24, CY - 0.4, 48.6], [24, CY - 0.4, 54.6], [24, 0, 54.6], [24, 0, 48.6], '#c98a54', [1, 0, 0]), null, { layer: 'd' });
      // cardboard tube from under the bed
      const tb = path([[99, 0.02, 68.4], [99, -7, 54.2], [99, YU + 0.02, 40]], 3), rr = 2.9; sweep(tb, (f, i) => { const o = [[-1.7, 0, 1.7, 0, 0, 1, i % 2 ? '#e0a868' : '#d79c5a'], [1.7, -0.05, 1.6, 0.52, -1, 0.1, '#d79c5a'], [-1.7, -0.05, -1.6, 0.52, 1, 0.1, '#d79c5a']]; for (let k = 0; k < 12; k++) { const a0 = -0.98 + (k / 12) * 5.1, p = (a) => [rr * cos(a), rr + rr * sin(a)], [d0, y0] = p(a0), [d1, y1] = p(a0 + 5.1 / 12); o.push([d0, y0, d1, y1, -cos(a0), -sin(a0), (k + i) % 6 ? '#e6b377' : '#d79c5a', -cos(a0 + 0.425), -sin(a0 + 0.425)]); o.push([d0 * 1.05, (y0 - rr) * 1.05 + rr, d1 * 1.05, (y1 - rr) * 1.05 + rr, cos(a0), sin(a0), '#cf9450']); } return o; }, 'matte', { layer: 'd' }); K('vault', 99, 54.5, -4);
      { // floor pieces that fit the hole snugly round the tube, so that nobody slips down the outside
        const g = G.empty(), half = (z) => { let q = tb[0], r = tb[0]; for (let i = 1; i < tb.length; i++) { const u = tb[i - 1].p || tb[i - 1], v = tb[i].p || tb[i]; if ((u[2] - z) * (v[2] - z) <= 0 && u[2] !== v[2]) { const k = (z - u[2]) / (v[2] - u[2]), cy = u[1] + (v[1] - u[1]) * k + rr; return cy > rr - 0.1 ? 2.9 : Math.abs(cy) < rr ? max(Math.sqrt(rr * rr - cy * cy), cy > 0 ? 2.1 : 0) : 0; } } return 0; };
        for (let z = 52.9; z < 67.5; z += 0.73) { const z1 = Math.min(67.6, z + 0.73), a = half(z) && half(z) + 0.08, b = half(z1) && half(z1) + 0.08; for (const sd of [-1, 1]) Q(g, [99 + sd * 3.2, -0.01, z], [99 + sd * a, -0.01, z], [99 + sd * b, -0.01, z1], [99 + sd * 3.2, -0.01, z1], '#c08a62', [0, 1, 0]); }
        add('matte', g, null, { cast: false });
      }
            shaft(TUBE.x0, TUBE.x1, 53, 67.5, '#c98a54'); add('matte', Q(G.empty(), [96, -1.3, 53], [102, -1.3, 53], [102, 0, 53], [96, 0, 53], '#c98a54', [0, 0, 1]), null, { layer: 'd', cast: false });

      // ---- the village ----
      cave(-36, 24, -56, -8, col2('#a98bdc', '#b79bea'), [['w', -36, -29, 12.6], ['e', -30, -22, 7.4], ['n', 9.7, 17.3, 7.4], ['s', -23.3, -15.7, 7.4]]);
      const y = YU, S = (n, o, x, z, r = 0, s = 1, dy = 0) => prop(n, o, at(x, y + dy, z, r, s)), win = (x, yy, z, w, h, ry = 0, c = WARM) => add('matte', G.box(w, h, 0.25, c), at(x, y + yy, z, ry), { solid: false });
      // the round square: a paved ring, a fountain of buttons and a marble
      for (const [r, c] of [[12.5, '#ffd9a0'], [11.9, '#ffe9c4'], [7, '#ffcf8a']]) add('matte', G.disc(r, c, 28), M.t(-7, y + 0.03 + (13 - r) * 0.006, -31), { solid: false }); cyl(-7, y, -31, 3.4, 1.2, C.sky, { fin: 'gloss', seg: 20, top: 3.8 }); cyl(-7, y + 1.2, -31, 3.2, 0.12, '#bff2ff', { fin: 'gloss', seg: 18 }); prop('spool', { color: C.pink }, at(-7, y + 1.2, -31, 0, 1.6)); cyl(-7, y + 3.4, -31, 2, 0.4, C.yellow, { fin: 'gloss', seg: 16 }); ball(-7, y + 4.7, -31, 1.1, glow('#7fe9ff', 0.6)); lamp(-7, y + 4.7, -31, 5, '#7fe9ff', 0.4); K('under2', -7, -31, y + 9, 1.4);
      // houses: a trainer, a teacup, a tin and a milk carton
      const door = (x, z, r, s = 1, c = C.red) => { add('gloss', G.xf(bev(1.9 * s, 2.7 * s, 0.35, 0.15, c), M.t(0, 1.35 * s, 0)), at(x, y, z, r), { solid: false }); add('gloss', G.xf(G.sphere(0.16 * s, C.yellow, 6, 4), M.t(0.6 * s, 1.3 * s, 0.3)), at(x, y, z, r), { solid: false }); };
      S('sneaker', { color: C.teal }, -27, -48, -PI / 2 - 0.2, 1.35); for (const k of [-3.4, 0, 3.4]) win(-27 + k, 3.2, -44.85 - k * 0.2, 1.3, 1.5, -0.2); door(-20.5, -46.6, 0.9, 1.1, C.pink); cyl(-30, y + 5, -48, 0.6, 5, C.orange, { seg: 8 }); lamp(-27, y + 3, -43.5, 6, '#ffd873', 0.35);
      S('mug', { color: C.orange }, -10, -51, 0.6, 1.9); add('gloss', G.cyl(0.4, 4.4, 2.6, C.red, 18), M.t(-10, y + 8.4, -51)); door(-9.4, -47.9, 0.15, 1.1, C.violet); win(-11.8, 4.6, -48.3, 1.3, 1.3, -0.5); win(-8, 4.8, -48.4, 1.3, 1.3, 0.65); lamp(-9.4, y + 4, -47, 5, '#ffd873', 0.4);
      S('can', { color: C.lime }, 2, -51, 0, 1.7); add('gloss', G.cyl(0, 3.2, 2.2, C.blue, 16), M.t(2, y + 9.2, -51)); door(2.2, -48.7, 0.1, 1, C.orange); win(3.6, 5.2, -49.2, 1.2, 1.3, 0.6); win(0.6, 5.4, -49.2, 1.2, 1.3, -0.5); S('cereal', { color: C.pink, name: 'YUM' }, 21.4, -46, -PI / 2, 0.85); door(20, -43.6, -PI / 2, 1, C.teal); win(20.15, 6, -47.5, 1.4, 1.5, -PI / 2); win(20.15, 6, -44.4, 1.4, 1.5, -PI / 2); lamp(19, y + 5, -46, 5, '#ffd873', 0.4);
      // shoe box terrace with a roof garden, up a comb of ramps
      box(-35, y, -26, -26, y + 5, -10, C.violet, { r: 0.3 }); box(-35.3, y + 4.4, -26.3, -25.7, y + 5.2, -9.7, C.yellow, { r: 0.2 }); for (const z of [-23, -18.4, -13.4]) { win(-25.85, 2.6, z, 1.6, 1.8, PI / 2); lamp(-24.6, y + 2.6, z, 3.4, '#ffd873', 0.4); } door(-25.8, -20.7, PI / 2, 1, C.pink); door(-25.8, -15.8, PI / 2, 1, C.teal); plank([-10.5, y, -12], [-25.7, y + 5.2, -12], 4, [C.pink, C.cream]); S('plant', { h: 5 }, -33, -24, 0, 1, 5.2); S('button', { color: C.red }, -30, -20, 0, 2, 5.2); K('under2', -31, -15, y + 9); 
      // village life: spool tables, matchbox bed, cheese shop, mice
      S('spool', { color: C.red }, 14, -16, 0, 1.3); S('button', { color: C.sky }, 11.6, -17, 0, 1.2); S('button', { color: C.yellow }, 16.4, -15, 0, 1.2); mouseling(11.4, y + 0.2, -16.8, 1.4, 0.95, '#d9b48a', C.blue); mouseling(16.6, y + 0.2, -15.2, -1.7, 0.9, '#f3efe8', C.red); mouseling(-16.5, y, -42, 2.3, 1, '#a8a2b8', C.yellow); mouseling(5, y, -45.6, 3.4, 0.85, '#c98f5e', C.pink); mouseling(-27, y + 5.2, -22, 1.9, 0.9, '#f0d9b8', C.teal);
      const ch = G.extrude([[-3.4, -1.6], [3.4, -1.6], [3.4, 1.6], [-3.4, 0.2]], 4.4, '#ffd23f', '#ffdf6a'); add('gloss', ch, at(17, y + 1.6, -37, -PI / 2)); for (const [x, yy, z] of [[14.77, 1.3, -38.6], [14.77, 1.9, -36], [14.77, 0.8, -35.2]]) add('gloss', G.disc(0.45, '#e8a51f', 8), M.mul(M.t(x, y + yy, z), M.rz(PI / 2)), { solid: false }); K('under2', 12, -38, y + 3); K('under2', 21.5, -52.5, y + 3);
      box(-3, y, -14.6, 3, y + 1.5, -10.2, C.sky, { r: 0.15 }); box(-2.6, y + 1.5, -14.2, 2.6, y + 1.9, -10.6, C.cream, { r: 0.15 }); box(-2.6, y + 1.7, -14.3, 0.6, y + 2.2, -10.5, C.red, { r: 0.2 }); prop('pillow', { color: C.white }, at(1.7, y + 1.9, -12.4, PI / 2, 0.13), { solid: false });
      S('miniRamp', { w: 8, h: 2.6, l: 5, color: C.orange }, -17, -52.6, 0, 1); S('bookOpen', { color: C.pink, w: 4.5, l: 6, h: 2 }, -16, -20, 0.2); 
      for (const [a, b] of [[[-35, -4, -40], [22, -4, -24]], [[-30, -4, -55], [6, -4, -9]], [[20, -4, -55], [-24, -4, -10]]]) lights(a, b, 1.6, 12, ['#ffd873', '#ffb35a', '#ff9ccb', '#9be8ff'], '#7a5a9a'); for (const [x, z] of [[-18, -31], [4, -31], [-7, -20], [-7, -42]]) { cyl(x, y, z, 0.14, 4.6, C.woodL, { seg: 5, solid: false }); bulb([x, y + 5, z], '#ffd873', 0.55, 1.5); }
      // ---- the pipe works ----
      tunnel([[-19.5, YU, -8], [-19.5, YU, -4], [-22, YU, 10], [-15, YU, 26], [-19.5, YU, 38], [-19.5, YU, 42]], { floor: ['#e8b070', '#f0bd80'], wall: ['#8fd9cf', '#7fcfc6'], ring: [C.yellow, C.orange, C.pink] }); 
      cave(-40, 20, 42, 78, col2('#5fb8c9', '#6cc6d6'), [['n', -23.3, -15.7, 7.4], ['e', 48.6, 54.6, 7.6]], { wool: ['#ffc46b', '#ffd286', '#ffb95a'] });
      const pc = [[-32, YU + 0.25, 61], [-10, YU + 0.25, 61], [6, YU + 0.25, 61]], R0 = 7.6; sweep(path(pc, 4), (f, i) => { const o = []; for (let k = 0; k < 12; k++) { const a0 = -PI / 2 - 1.25 + (k / 12) * 2.5, a1 = a0 + 2.5 / 12, p = (a, r) => [r * cos(a), R0 + r * sin(a)]; o.push([...p(a0, R0), ...p(a1, R0), -cos(a0), -sin(a0), i % 3 === 1 ? '#ffb06a' : '#ff9550', -cos(a1), -sin(a1)]); o.push([...p(a0, R0 + 0.35), ...p(a1, R0 + 0.35), cos(a0), sin(a0), '#e0703a', cos(a1), sin(a1)]); } for (const a of [-PI / 2 - 1.25, -PI / 2 + 1.25]) o.push([R0 * cos(a), R0 + R0 * sin(a), (R0 + 0.35) * cos(a), R0 + (R0 + 0.35) * sin(a), 0, 1, C.yellow]); return o; }, 'gloss'); K('pipes', -12, 61, YU + 3);
      for (const [z, r, c] of [[45, 1.2, C.red], [48.4, 0.8, C.yellow], [66.8, 1.1, C.blue], [69.2, 0.6, C.lime]]) add('gloss', G.tube([[-39.4, CY - 2.4, z], [19.4, CY - 2.4, z]], r, c, 10), null, { solid: false }); for (const [x, z, c] of [[-36, 45, C.red], [16, 45, C.red]]) { add('gloss', G.tube([[x, YU, z], [x, CY - 2.4, z]], 1.2, c, 10)); } for (const [x, z] of [[-30, 46.4], [-4, 46.4], [-20, 66.4]]) { add('gloss', G.xf(G.torus(1.5, 0.3, C.yellow, 16, 6), M.rx(PI / 2)), M.t(x, CY - 3.6, z + 0.6), { solid: false }); line([x - 1.5, CY - 3.6, z + 0.6], [x + 1.5, CY - 3.6, z + 0.6], 0.2, C.yellow, { fin: 'gloss' }); }
      box(-39.4, YU + 5, 70.4, 10.6, YU + 5.6, 77.4, C.pink, { fin: 'gloss' }); for (const x of [-34, -20, -6, 6]) cyl(x, YU, 71.4, 0.45, 5.1, C.yellow, { fin: 'gloss', seg: 8 }); cyl(14.4, YU, 73, 3, 0.7, C.teal, { fin: 'gloss', seg: 18, solid: false }); updrafts.push({ min: [11, YU, 69.4], max: [18.4, YU + 7.6, 77], speed: 12, color: '#e8fbff' }); K('pipes', -37, 74, YU + 9);  K('pipes', -36, 49, YU + 3); lights([-38, -4, 44], [18, -4, 70], 1.2, 12); lights([-38, -4, 76], [18, -4, 46], 1.2, 12);
      for (let i = 0; i < 6; i++) { cyl(-36 + i * 1.3, YU, 66.6 - (i % 2) * 2, 0.9, 0.4 + (i % 3) * 0.4, CANDY[i], { fin: 'gloss', seg: 10, solid: false }); } dustBunny(16, YU, 45.6, 4, 1, '#a9d8c0'); mouseling(-37, YU, 55, 1.6, 1, '#e8c79a', C.orange); prop('spool', { color: C.violet }, at(14, YU, 60, 0, 1.4)); 
      // ---- the coin vault ----
      tunnel([[24, YU, -26], [28, YU, -26], [44, YU, -27], [58, YU, -20], [65, YU, -2], [71, YU, 13], [78, YU, 18], [82, YU, 18]], {}); 
      cave(82, 116, 2, 40, col2('#7a6ae0', '#8878ee'), [['w', 14.3, 21.7, 7.4], ['s', 96, 102, 6.6]], { wool: ['#c9a2ff', '#b98df5', '#d6b6ff'] });
      const heap = (cx, cz, r, h) => hill(cx - r, cz - r, cx + r, cz + r, 18, 18, (x, z) => { const d = min(1, hypot(x - cx, z - cz) / r); return YU - 0.05 + h * (1 - d * d) * (1 - d * d); }, (x, z) => ['#ffcf3a', '#ffc62e', '#ffd84f'][abs(floor(x * 7.3 + z * 3.1)) % 3], { fin: 'metal' }); heap(107, 13, 9.5, 4.4);
      for (let i = 0; i < 90; i++) { const a = rnd() * 6.28, d = Math.sqrt(rnd()) * 9, x = 107 + cos(a) * d, z = 13 + sin(a) * d, q = min(1, d / 9.5), yy = YU + 4.4 * (1 - q * q) * (1 - q * q); if (x > 115 || z < 3) continue; add('gloss', G.cyl(0.75, 0.75, 0.16, i % 6 === 0 ? '#e8edf8' : i % 9 === 0 ? '#ff9a5a' : '#ffdf5a', 10), at(x, yy + 0.12, z, 0, 1, rnd() - 0.5, rnd() - 0.5), { solid: false }); }
      add('gloss', G.xf(G.torus(1.7, 0.3, '#ffd23f', 20, 8), M.rx(1.2)), M.t(92, YU + 1.7, 8)); add('gloss', G.sphere(1, glow('#7fe9ff', 0.5), 6, 4), M.mul(M.t(92, YU + 4, 8.4), M.s(1.1, 1.2, 1.1)), { solid: false }); lamp(92, YU + 4, 8.4, 5, '#7fe9ff', 0.45); for (const [x, z, c] of [[88, 33, '#ff7ab8'], [112, 30, '#7dffcf'], [86, 6, '#ffd873'], [113, 24, '#9b8cff']]) { ball(x, YU + 1.1, z, 1.1, glow(c, 0.5)); lamp(x, YU + 1.2, z, 5, c, 0.4); } add('gloss', G.xf(G.merge(G.torus(1.6, 0.4, '#ffd23f', 16, 6), G.xf(G.box(5.4, 0.5, 0.7, '#ffd23f'), M.t(4.2, 0, 0)), G.xf(G.box(0.7, 0.5, 1.5, '#ffd23f'), M.t(5.9, 0, 0.9)), G.xf(G.box(0.7, 0.5, 1.1, '#ffd23f'), M.t(4.5, 0, 0.8))), M.mul(M.t(0, 0.4, 0), M.ry(0.5))), M.t(88, YU, 28), { solid: false }); prop('coin', { r: 3.4 }, M.mul(at(114.5, YU + 3.3, 34, 0.6), M.rx(1.35)), { solid: false }); K('vault', 107, 13, YU + 9); K('vault', 90, 36, YU + 3); lights([84, -4, 4], [114, -4, 38], 1.4, 9, ['#ffd873', '#ff9ccb', '#9be8ff']); 
      // ---- to the wall ----
      tunnel([[13.5, YU, -56], [13.5, YU, -60], [13.5, YU, -76], [13.5, YU, -91], [13.5, YU, -95.4]], { floor: ['#ffb1d8', '#ff9ccb'], wall: ['#e9b06e', '#dfa35f'], ring: [C.sky, C.lime, C.yellow], fin: 'matte' });
    })();

    // ================= INSIDE THE WALL =================
    layer = 'w';
    (function inside() {
      const zb = -106, zf = -95.5, wood = '#e8ae6c'; let i = 0;
      const pf = (x0, x1, y0, y1, holes = []) => panel([x0, y0, zf], [1, 0, 0], [0, 1, 0], x1 - x0, y1 - y0, [0, 0, -1], (a, b, q) => (q % 2 ? '#d79c62' : '#dfa66c'), { step: 8, stepV: 20, holes: holes.map((h) => [h[0] - x0, h[1] - y0, h[2] - x0, h[3] - y0]) });
      pf(6, 46, YU, 0, [[9.8, YU, 17.2, YU + 7.4]]); pf(-68, 60, 0, 64, [[18, 0, 24, 6], [-66, 29, -59, 36], [47, 48, 55, 56]]);
      // pink wool at the back between the studs, wires with fairy lights in front of it
      const bay = (x0, x1, y0, y1) => { const n = Math.round((y1 - y0) / 7); add('matte', G.grid(3, n * 3, (q, v) => { const w = v * n, k = w - floor(w - 1e-6), e = sin(k * PI) * (0.3 + 0.7 * sin(q * PI)); return [[MC.lerp(x0, x1, q), MC.lerp(y0, y1, v), zb + 0.2 + e], V.norm([(0.5 - q) * -0.8, -cos(k * PI) * 0.75, 0.9])]; }, INS[i++ % 3]), null, { solid: false }); };
      for (let x = -68; x < 60; x += 16) { bay(x, x + 16, x >= 6 && x < 46 ? YU : 0, 64); if (x > -68) box(x - 0.8, x >= 6 && x < 47 ? YU : 0, zb, x + 0.8, 64, zb + 1.5, wood, { r: 0.15, solid: false }); }
      collider.add(Q(G.empty(), [-68, YU, zb + 0.6], [60, YU, zb + 0.6], [60, 64, zb + 0.6], [-68, 64, zb + 0.6], C.white));
      const end = (x, y0, y1, s, c = wood) => panel([x, y0, zb], [0, 0, 1], [0, 1, 0], zf - zb, y1 - y0, [s, 0, 0], c, { step: 11, stepV: 12 }); end(-68, 0, 64, 1); end(60, 48, 64, -1); end(6, YU, -1.2, 1); end(46, YU, 47.9, -1, '#ffd195'); panel([-68, 64, zb], [1, 0, 0], [0, 0, 1], 128, 10.5, [0, -1, 0], wood, { step: 32 });
      panel([6, YU, zb], [1, 0, 0], [0, 0, 1], 40, 10.5, [0, 1, 0], col2('#a98bdc', '#b79bea'), { step: 5, stepV: 5.25 });
      box(-68, -1.2, zb, 36, 0, -94.9, '#f0bb7a', { r: 0.05 }); for (let x = -2; x < 34; x += 6) patch(x, zb + 0.6, x + 3, zf - 0.1, 0.02, '#e2a866');
      // long ramp to the desk
      plank([-3, 0.02, (zb + zf) / 2], [-59, 29, (zb + zf) / 2], 10.4, ['#ffd195', '#ffc27a'], { seg: 3 }); box(-68, 28, zb, -58.8, 29, -94.9, C.teal, { r: 0.1 }); K('wall', -30, -100, 20); K('wall', -63.5, -103, 33);  arrow(-1, -100.6, -PI / 2, glow(C.yellow, 0.8), 1.1);
      // the warm shaft, and the landing at the top
      updrafts.push({ min: [36.6, YU, zb], max: [46, 51.5, zf], speed: 17, color: '#ffd6a0' }); for (let k = 0; k < 6; k++) box(37 + k * 1.5, YU, zb + 1.5, 37.8 + k * 1.5, YU + 0.12, zf - 1, glow('#ff8f4a', 0.75), { r: 0, solid: false }); lamp(41, YU + 1, -101, 8, '#ff9f5a', 0.45); for (let y = -8; y < 48; y += 7) { for (const x of [36.7]) add('matte', G.tube([[x, y, zb + 1.2], [x + 9, y, zb + 1.2]], 0.16, glow(CANDY[((y + 8) / 7) & 7], 0.9), 4), null, { solid: false }); lamp(41, y, zb + 1.6, 5, CANDY[((y + 8) / 7) & 7], 0.35); }
      for (let y = -6; y < 46; y += 8) { const g = G.empty(); for (const k of [-1, 1]) Q(g, [45.75, y + 2, -100.7], [45.75, y + 0.6, -100.7], [45.75, y - 1.4, -100.7 + k * 2.6], [45.75, y, -100.7 + k * 2.6], glow('#ffe98a', 0.85), [-1, 0, 0]); add('matte', g, null, { solid: false }); }
      box(45.8, 46.8, zb, 60, 48, -94.9, '#ffb7d3', { r: 0.1 }); K('wall', 41, -101, 32, 26); K('wall', 57, -103, 52); arrow(41, -98, PI / 2, glow(C.yellow, 0.8), 1, YU + 0.1);
      for (const [a, b] of [[[-66, 40, -104.4], [0, 14, -104.4]], [[0, 8, -104.4], [34, 8, -104.4]], [[-66, 52, -104.4], [34, 46, -104.4]], [[8, -4, -104.4], [36, -4, -104.4]], [[46, 58, -104], [60, 56, -104]]]) lights(a, b, 1.5, max(5, Math.round(hypot(b[0] - a[0], b[1] - a[1]) / 6)), ['#ffd873', '#ff9ccb', '#9be8ff', '#b8f28a'], '#7a5a9a'); 
      add('gloss', G.tube([[-66, 38, zb + 2], [-20, 38, zb + 2], [-14, 34, zb + 2], [-14, 24, zb + 2]], 0.9, C.sky, 8), null, { solid: false }); add('gloss', G.tube([[30, 60, zb + 2], [30, 14, zb + 2], [24, 10, zb + 2], [10, 10, zb + 2]], 0.8, C.orange, 8), null, { solid: false });
      mouseling(8, 0, -103.6, 2.6, 1, '#d9b48a', C.green); cbox(28, 0, -103.4, 4, 2, 2.4, C.red, { ry: 0.2, fin: 'gloss' }); prop('coin', { r: 1 }, at(14, 0, -103.6)); mouseling(-65.5, 29, -103.5, 1.2, 0.9, '#f0d9b8', C.violet);
    })();

    // ================= PICTURES: one sheet for every poster, drawing and screen =================
    let pictures = null;
    (function gallery() {
      if (typeof document === 'undefined' || !document.createElement) return; const cv = document.createElement('canvas'); cv.width = cv.height = 1024; const c = cv.getContext && cv.getContext('2d'); if (!c) return;
      const tile = (i, f) => { c.save(); c.translate((i % 4) * 256, floor(i / 4) * 256); c.beginPath(); c.rect(1, 1, 254, 254); c.clip(); f(); c.restore(); }, bg = (q) => { c.fillStyle = q; c.fillRect(0, 0, 256, 256); }, dot = (x, y, r, q) => { c.fillStyle = q; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }, poly = (p, q) => { c.fillStyle = q; c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill(); }, text = (s, x, y, z, q, r = 0) => { c.save(); c.translate(x, y); c.rotate(r); c.font = `900 ${z}px "Arial Rounded MT Bold", "Trebuchet MS", sans-serif`; c.textAlign = 'center'; c.fillStyle = q; c.fillText(s, 0, 0); c.restore(); }, crayon = (p, q, w = 7) => { c.strokeStyle = q; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); }, star = (x, y, r, q) => poly(G.star(r, r * 0.45).map(([a, b]) => [x + a, y - b]), q);
      const mouseFace = (x, y, s, fur) => { dot(x - 34 * s, y - 34 * s, 24 * s, fur); dot(x + 34 * s, y - 34 * s, 24 * s, fur); dot(x - 34 * s, y - 34 * s, 14 * s, '#ffb3c8'); dot(x + 34 * s, y - 34 * s, 14 * s, '#ffb3c8'); dot(x, y, 42 * s, fur); dot(x - 15 * s, y - 6 * s, 6 * s, '#2d2340'); dot(x + 15 * s, y - 6 * s, 6 * s, '#2d2340'); dot(x, y + 10 * s, 7 * s, '#ff7a9a'); };
      tile(0, () => { bg('#2b2a7c'); for (let i = 0; i < 40; i++) dot((i * 97) % 256, (i * 61) % 256, 1 + (i % 3), '#fff6c0'); dot(196, 60, 34, '#ffd84a'); dot(186, 52, 7, '#f0b52a'); dot(206, 70, 5, '#f0b52a'); poly([[96, 190], [128, 60], [160, 190]], '#ffffff'); dot(128, 128, 15, '#4ac3ff'); poly([[96, 190], [70, 214], [104, 160]], '#ff4a5c'); poly([[160, 190], [186, 214], [152, 160]], '#ff4a5c'); poly([[108, 194], [128, 244], [148, 194]], '#ffb02e'); });
      tile(1, () => { bg('#ffd13b'); poly([[0, 256], [256, 256], [256, 170], [150, 210], [0, 150]], '#ff8f2e'); mouseFace(128, 118, 1.35, '#c9a27a'); text('ROLL!', 128, 236, 60, '#ffffff'); });
      tile(2, () => { bg('#8edcf4'); dot(206, 52, 28, '#fff3a0'); poly([[0, 190], [70, 70], [140, 190]], '#8a7ae0'); poly([[90, 200], [170, 96], [256, 200]], '#a793f0'); poly([[50, 104], [70, 70], [90, 104]], '#fff'); poly([[148, 125], [170, 96], [194, 125]], '#fff'); c.fillStyle = '#6fd36a'; c.fillRect(0, 182, 256, 80); });
      tile(3, () => { bg('#fff'); const q = ['#ff4a5c', '#ff8f2e', '#ffd13b', '#35c274', '#3a84ff', '#8a5cff']; 'ABCDEF'.split('').forEach((l, i) => { c.fillStyle = q[i]; c.fillRect(12 + (i % 2) * 120, 10 + floor(i / 2) * 80, 112, 74); text(l, 68 + (i % 2) * 120, 66 + floor(i / 2) * 80, 60, '#fff'); }); });
      tile(4, () => { bg('#fffdf4'); crayon([[60, 200], [60, 120], [128, 70], [196, 120], [196, 200], [60, 200]], '#ff4a5c'); crayon([[112, 200], [112, 150], [144, 150], [144, 200]], '#8a5cff'); crayon([[0, 206], [256, 204]], '#35c274', 10); crayon([[20, 40], [50, 40], [35, 25], [35, 58]], '#ffb02e', 9); dot(35, 41, 14, '#ffd13b'); });
      tile(5, () => { bg('#fffdf4'); ['#ff4a5c', '#ff8f2e', '#ffd13b', '#35c274', '#3a84ff', '#8a5cff'].forEach((q, i) => { c.strokeStyle = q; c.lineWidth = 13; c.beginPath(); c.arc(128, 190, 112 - i * 13, PI, 0); c.stroke(); }); dot(40, 196, 22, '#cfe9ff'); dot(66, 190, 26, '#cfe9ff'); dot(196, 194, 24, '#cfe9ff'); dot(222, 198, 20, '#cfe9ff'); });
      tile(6, () => { bg('#fffdf4'); mouseFace(128, 104, 1, '#b9b3c8'); poly([[60, 220], [200, 220], [200, 178]], '#ffd13b'); dot(160, 208, 8, '#e8a51f'); text('ME', 206, 60, 40, '#ff7ab8', 0.2); });
      tile(7, () => { bg('#fffdf4'); for (const [x, q] of [[60, '#ff7ab8'], [128, '#ffb02e'], [198, '#8a5cff']]) { crayon([[x, 220], [x, 130]], '#35c274', 8); for (let i = 0; i < 6; i++) dot(x + cos(i * 1.05) * 24, 108 + sin(i * 1.05) * 24, 15, q); dot(x, 108, 13, '#ffe98a'); } crayon([[0, 224], [256, 222]], '#8fdc3c', 12); });
      tile(8, () => { bg('#4a7bff'); c.fillStyle = '#7fd0ff'; c.fillRect(0, 0, 256, 130); dot(200, 46, 22, '#fff3a0'); poly([[0, 256], [0, 150], [90, 110], [170, 160], [256, 120], [256, 256]], '#56d07a'); poly([[0, 256], [70, 170], [256, 230], [256, 256]], '#38b868'); mouseFace(110, 176, 0.5, '#ffffff'); });
      tile(9, () => { bg('#fff7e2'); c.fillStyle = '#ff4a5c'; c.fillRect(0, 0, 256, 62); text('TODAY', 128, 46, 40, '#fff'); for (let i = 0; i < 28; i++) { c.fillStyle = i === 17 ? '#ffd13b' : '#e8e0f4'; c.fillRect(14 + (i % 7) * 33, 76 + floor(i / 7) * 42, 27, 34); } star(14 + 3 * 33 + 14, 76 + 2 * 42 + 18, 12, '#ff7ab8'); });
      tile(10, () => { bg('#2f8f6a'); text('1+2=3', 90, 70, 44, '#eafff4', -0.06); text('SQUEAK', 128, 200, 50, '#ffe98a', 0.04); star(210, 60, 26, '#ffb3d0'); crayon([[30, 110], [90, 130], [150, 104], [220, 128]], '#bff2ff', 5); });
      tile(11, () => { bg('#ff8ac0'); for (let i = 0; i < 5; i++) star(128 + cos(i * 1.257) * 78, 128 + sin(i * 1.257) * 78, 30, ['#ffd13b', '#4ac3ff', '#8fdc3c', '#ffffff', '#ff8f2e'][i]); dot(128, 128, 46, '#ffd84a'); dot(114, 116, 9, '#e8a51f'); dot(144, 134, 12, '#e8a51f'); dot(118, 146, 6, '#e8a51f'); });
      tile(12, () => { bg('#ffcf8a'); c.strokeStyle = '#ff7a3a'; c.lineWidth = 8; c.setLineDash([18, 14]); c.beginPath(); c.moveTo(30, 220); c.bezierCurveTo(60, 60, 170, 240, 206, 70); c.stroke(); c.setLineDash([]); text('X', 210, 74, 56, '#ff3f5c'); poly([[40, 70], [70, 40], [100, 70]], '#35c274'); poly([[60, 90], [86, 56], [116, 90]], '#4fd48a'); dot(160, 200, 16, '#4ac3ff'); });
      const tx = R.sign(cv, 1, 1), g = G.empty(), uv = [], put = (i, m, w, h) => { const x = w / 2, y = h / 2, q = G.xf(G.quad([-x, -y, 0], [x, -y, 0], [x, y, 0], [-x, y, 0], '#ffffff'), m), e = 0.004, u0 = (i % 4) / 4 + e, u1 = u0 + 0.25 - 2 * e, v1 = 1 - floor(i / 4) / 4 - e, v0 = v1 - 0.25 + 2 * e; G.into(g, q); uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1); };
      const frame = (i, m, w, h, c2) => { layer = 'sh'; add('gloss', G.xf(bev(w + 1.6, h + 1.6, 0.5, 0.2, c2), M.t(0, 0, -0.3)), m, { solid: false }); put(i, m, w, h); };
      // north wall (faces +z), east (-x), south (-z), west (+x)
      const n = (x, y) => at(x, y, -94.3), e = (z, y) => at(119.3, y, z, -PI / 2), s = (x, y) => at(x, y, 94.3, PI), w = (z, y) => at(-119.3, y, z, PI / 2);
      frame(0, n(-16, 74), 24, 24, C.yellow); frame(1, e(-62, 74), 26, 26, C.sky); frame(2, n(84, 74), 28, 28, C.white); frame(3, e(-6, 60), 24, 24, C.red); frame(9, n(-58, 47), 12, 12, C.sky); frame(11, s(38, 66), 26, 26, C.sky); frame(10, e(44, 66), 30, 30, C.wood); frame(12, s(-24, 60), 18, 18, C.lime); frame(2, s(99, 66), 24, 24, C.yellow); frame(1, w(66, 60), 22, 22, C.pink);
      frame(11, at(-6, 28, 130.2, PI), 13, 13, C.yellow); frame(8, at(10, 29, 130.2, PI), 15, 15, C.sky); frame(5, at(25, 28, 130.2, PI), 12, 12, C.lime);
      // drawings taped low on the walls and lying on the floor
      for (const [i, m, z] of [[4, n(54, 14), 9], [5, n(5, 14), 9], [6, e(-58, 13), 9], [7, s(-30, 15), 9], [6, s(24.5, 14), 8.5], [5, e(9, 14), 9]]) put(i, m, z, z); const fl = (i, x, z, r, q) => put(i, M.mul(at(x, 0.055, z, r), M.rx(-PI / 2)), q, q); fl(4, 21, -1, 0.35, 11); fl(6, 60, -52, -0.3, 10); fl(7, 20, 4 - 16, -0.2, 9); fl(5, -20, -8 + 78, 0.5, 9); fl(12, -44, -46 - 4, 0.2, 10); fl(7, 70, 60, 1.2, 10);
      put(12, M.mul(at(-28, YU + 5.2 + 0.03, -14.2, 0.4), M.rx(-PI / 2)), 3, 3); put(6, at(8, YU + 5.5, -55), 4, 4); put(4, at(-26, 20, -104.6, 0), 6, 6);
      if (tx && tx.tex) pictures = R.mesh(g, uv, tx.tex); else pictures = R.mesh(g, uv, null);
    })();

    // ================= MOVING THINGS =================
    const NS = { gloss: 0.25, shine: 40, rim: 0.3 }, anim = {};
    (function movers() {
      // the cat: a big ginger loaf, fast asleep in the sun
      const g = G.empty(), or = (x, y, z) => (y < -0.35 ? '#fff0d8' : floor(z * 4.4 + 20) % 2 ? '#ffa94f' : '#f98f36'), b = (r, sx, sy, sz, x, y, z, c, q = 14, m) => G.into(g, G.xf(G.sphere(r, c, q, floor(q * 0.7)), M.mul(M.t(x, y, z), m || M.id(), M.s(sx, sy, sz)))), O = '#ffa94f', W = '#fff0d8';
      b(1, 7.6, 5.6, 11, 0, 5.2, 0, or, 26); b(1, 6.6, 5.4, 6, 0.4, 4.6, 5.6, or, 18); b(1, 4.9, 4.2, 4.5, 2.6, 4.6, -11.4, O, 18); b(1, 2.4, 1.7, 1.7, 5.6, 3.7, -13.2, W, 10); b(0.62, 1, 0.8, 1, 7.4, 4.5, -13.6, '#ff8fb0', 8); for (const [x, z, r] of [[0.8, -14, 0.35], [3.6, -8.6, -0.35]]) { G.into(g, G.xf(G.cyl(0, 1.9, 3.6, O, 8), M.mul(M.t(x, 9, z), M.rx(r * 0.6), M.s(0.8, 1, 1)))); G.into(g, G.xf(G.cyl(0, 1.2, 2.5, '#ffb3c8', 6), M.mul(M.t(x + 0.5, 8.7, z), M.rx(r * 0.6), M.s(0.7, 1, 1)))); }
      for (const z of [-13.7, -10.1]) G.into(g, G.tube([0, 1, 2, 3, 4].map((i) => { const a = -0.9 + i * 0.45; return [6.7 - abs(i - 2) * 0.12, 5.7 - cos(a) * 0.6, z + sin(a) * 1.1]; }), 0.2, '#5a3a3a', 4)); for (let i = 0; i < 3; i++) for (const s of [-1, 1]) G.into(g, G.tube([[6.6, 3.7 + i * 0.35, -13.2 + s * 1.2], [7.6, 3.4 + i * 0.7, -13.2 + s * 5]], 0.06, '#ffffff', 3)); b(1, 3, 1.4, 1.6, 7, 1.5, -8.6, O, 10); b(1, 1.2, 1.1, 1.5, 9.4, 1.2, -8.6, W, 8); b(1, 3, 1.4, 1.6, 6.6, 1.5, -5, O, 10); b(1, 1.2, 1.1, 1.5, 9, 1.2, -5, W, 8);
      const tail = [[2, 2.4, 10], [6, 1.6, 11.4], [9.6, 1.5, 7], [9.8, 1.4, 2], [10.6, 0.2, -1.5], [12.2, -3, -2.2], [12.6, -6.4, -1.6], [13.4, -8.4, -0.4]]; G.into(g, G.tube(path(tail, 1.4).map((f) => f.p), (t) => (t > 0.97 ? 0.5 : 1.35), (x, y) => (y < -5.4 ? W : O), 9));
      anim.cat = { mesh: R.mesh(g), at: [-109, 14, -13] }; const cm = M.t(-109, 14, -13); collider.add(G.xf(G.sphere(1, C.white, 14, 8), M.mul(M.t(0, 5, 1.5), M.s(7.6, 5.7, 11.6))), cm, 'bounce'); collider.add(G.xf(G.sphere(1, C.white, 10, 6), M.mul(M.t(2.6, 4.6, -11.4), M.s(4.9, 4.2, 4.5))), cm); K('window', -109, -11, 33, 4);
      // fan blades
      const f = G.empty(); for (let i = 0; i < 4; i++) G.into(f, G.xf(G.grid(4, 4, (u, v) => { const r = 1.3 + v * 5.4, w = (u - 0.5) * (1.4 + v * 2.6); return [[w, 0.7 * (u - 0.5), -r], V.norm([-0.35, 1, 0])]; }, '#7fdcff'), M.ry((i * PI) / 2))); anim.fan = { mesh: R.mesh(f), at: [-63, 2.5, -74] };
      // planets turning over the bed
      const p = G.empty(); for (const [r, d, y, a, c, ring] of [[3, 0, 0, 0, '#ffd13b'], [1.6, 7, -4, 0.4, '#4ac3ff'], [2.1, 11, -7, 2.3, '#ff8f2e', 1], [1.5, 9, -2, 4.1, '#ff7ab8'], [1.2, 12, -5, 5.3, '#8fdc3c']]) { const x = d * cos(a), z = d * sin(a); G.into(p, G.xf(G.sphere(r, c, 14, 9), M.t(x, y, z))); if (ring) G.into(p, G.xf(G.torus(3.3, 0.3, '#ffe9a8', 20, 4), M.mul(M.t(x, y, z), M.rx(0.4)))); G.into(p, G.tube([[x, y, z], [x, 6, z]], 0.06, C.white, 3)); if (d) G.into(p, G.tube([[0, 6, 0], [x, 6, z]], 0.16, C.woodL, 4)); } G.into(p, G.tube([[0, 6, 0], [0, 34, 0]], 0.07, C.white, 3)); anim.mobile = { mesh: R.mesh(p), at: [97, 61, 52] };
      // toy train on the arches: engine and two cars
      const eng = G.merge(G.xf(bev(1.5, 1, 3, 0.15, C.blue), M.t(0, 0.9, 0)), G.xf(G.cyl(0.62, 0.62, 1.9, C.sky, 12), M.mul(M.t(0, 1.7, -0.5), M.rx(PI / 2))), G.xf(bev(1.4, 1.5, 1.1, 0.12, C.red), M.t(0, 2, 0.9)), G.xf(bev(1.7, 0.2, 1.4, 0.08, C.yellow), M.t(0, 2.85, 0.9)), G.xf(G.cyl(0.36, 0.22, 0.9, C.yellow, 10), M.t(0, 2.7, -1)), ...[-0.9, 0.1, 1.1].flatMap((z) => [-0.75, 0.75].map((x) => G.xf(G.cyl(0.42, 0.42, 0.2, C.yellow, 10), M.mul(M.t(x, 0.45, z), M.rz(PI / 2)))))), car = (c) => G.merge(G.xf(bev(1.5, 1.2, 2.8, 0.15, c), M.t(0, 1, 0)), G.xf(G.sphere(0.6, C.yellow, 8, 5), M.t(0, 1.7, -0.6)), G.xf(G.sphere(0.55, C.pink, 8, 5), M.t(0, 1.6, 0.6)), ...[-0.8, 0.8].flatMap((z) => [-0.75, 0.75].map((x) => G.xf(G.cyl(0.42, 0.42, 0.2, C.cream, 10), M.mul(M.t(x, 0.45, z), M.rz(PI / 2))))));
      anim.train = { cars: [R.mesh(eng), R.mesh(car(C.lime)), R.mesh(car(C.orange))], s: 0, v: 5, t: 0 };
    })();

    // sunshine falling through the window onto floor, rug and furniture
    const SUN = [-1, 1.05, 0.3]; for (const [a, b] of [[-39, -12], [-8, 19]]) for (const [y0, y1] of [[32, 52], [56, 76]]) { const pr = (z, y) => [-119 + (y * 1) / 1.05, 0.05, z - (y * 0.3) / 1.05]; sunny.add(Q(G.empty(), pr(a, y0), pr(b, y0), pr(b, y1), pr(a, y1), [1, 0.93, 0.55, 1], [0, 1, 0])); for (const z of [a, b]) beams.add(Q(G.empty(), [-119, y0, z], [-119, y1, z], pr(z, y1), pr(z, y0), [1, 0.95, 0.7, 1], [0, 0, 1])); for (const y of [y0, y1]) beams.add(Q(G.empty(), [-119, y, a], [-119, y, b], pr(b, y), pr(a, y), [1, 0.95, 0.7, 1], [0, 1, 0])); }

    // ================= FINISH =================
    // he can never leave the room
    for (const [x0, z0, x1, z1] of [[-121.5, -107, -120.2, 96], [120.2, -96, 121.5, 96], [36, 95, 122, 96.4], [-122, 95, -24, 96.4]]) collider.add(G.xf(G.box(x1 - x0, 130, z1 - z0, C.white), M.t((x0 + x1) / 2, 40, (z0 + z1) / 2)));
    collider.build();
    const count = {}, short = { plaza: 'plaza', rug: 'rug', bed: 'bed', fort: 'fort', under: 'underbed', desk: 'desk', shelves: 'shelf', sky: 'sky', castle: 'castle', music: 'music', pool: 'pool', bricks: 'bricks', window: 'window', laundry: 'laundry', hall: 'hall', under2: 'village', pipes: 'pipes', vault: 'vault', wall: 'wall' };
    for (const [area, x, z, top, up] of crumbWish) { const g = collider.ground(x, z, top), k = short[area], n = (count[k] = (count[k] || 0) + 1); crumbs.push({ id: `${k}-${n < 10 ? '0' : ''}${n}`, x, y: (g ? g.y : top - 3) + up, z, area: k }); }

    const areas = [
      ['vault', 'The Coin Vault', [81, YU - 2, 1], [117, -2, 54]], ['pipes', 'The Pipe Works', [-41, YU - 2, 26], [21, -2, 79]], ['wall', 'Inside the Wall', [-69, YU - 2, -107], [61, 66, -94]], ['village', 'The Underboards', [-121, YU - 2, -107], [121, -2.5, 96]],
      ['hall', 'The Hallway', [-25, -1, 95], [37, 40, 132]], ['fort', 'Blanket Fort', [54, -1, 18.5], [74, 9, 47.5]], ['underbed', 'Under the Bed', [74, -1, 16], [120, 9.6, 95]],
      ['moon', 'Top of the World', [-46, 79, -11], [-22, 96, 13]], ['bridge', 'Lolly Stick Bridges', [-114, 58, -20], [-40, 96, 92]], ['rail', 'The Curtain Rail', [-121, 64, -80], [-108, 96, 40]], ['skyway', 'The Skyway', [-74, 41.5, 80], [80, 96, 96]],
      ['helter', 'The Helter-Skelter', [88.2, 8.5, -83], [113, 49.6, -57]], ['shelf', 'The High Shelves', [-114, 40, -96], [121, 78, -84]], ['shelf', 'The High Shelves', [108, 44, -86], [121, 78, -34]], ['slide', 'The Big Slide', [109, 22.8, -36], [120, 60, 27]],
      ['desk', 'Desk City', [-114, -1, -96], [-1, 60, -50]], ['castle', 'Block Castle', [54, -1, -96], [121, 44, -46]], ['laundry', 'Laundry Hills', [15, -1, 56], [57, 40, 96]], ['bed', 'Bed Mountain', [30, 0.4, 16], [121, 60, 96]],
      ['music', 'Music Corner', [78, -1, -46], [121, 40, 16]], ['window', 'The Window Seat', [-121, 8, -48], [-96, 60, 53]], ['pool', 'The Dry Pool', [-121, -1, 34], [-64, 30, 96]], ['bricks', 'Brick City', [-97, -1, -28], [-58, 30, 24]], ['rug', 'Rug Island', [-57, -1, -13], [-11, 40, 31]],
      ['plaza', 'Skate Plaza', [-121, -3, -96], [121, 97, 96]],
    ].map(([id, name, a, b]) => ({ id, name, min: a, max: b }));

    // ---------- looks ----------
    const DAY = { sun: SUN, sunColor: [0.44, 0.37, 0.22], ambientSky: [0.66, 0.65, 0.72], ambientGround: [0.74, 0.66, 0.66], fog: [0.87, 0.95, 1, 0], fogNear: 90, fogFar: 460, skyTop: [0.2, 0.62, 1, 0], skyMid: [0.74, 0.92, 1, 0], skyBottom: [0.5, 0.82, 0.6, 0] };
    const COSY = { sunColor: [0.05, 0.04, 0.04], ambientSky: [1.12, 0.97, 0.94], ambientGround: [0.86, 0.7, 0.98], fog: [0.9, 0.72, 0.86, 0], fogNear: 45, fogFar: 520, skyTop: [1, 0.93, 0.78, 0], skyMid: [1, 0.9, 0.74, 0], skyBottom: [0.98, 0.8, 0.72, 0] };
    const DEN = { sunColor: [0.3, 0.24, 0.14], ambientSky: [0.7, 0.62, 0.86], ambientGround: [0.62, 0.52, 0.8], fog: [0.62, 0.55, 0.8, 0], fogNear: 40, fogFar: 330 };
    const env = { ...DAY }, seen = { cosy: 0, den: 0, last: null };
    const isUnder = (st) => max(MC.smooth((-1.5 - st.y) / 9), MC.smooth((-94.6 - st.z) / 3)), isDen = (st) => (st.y < 9 && st.y > -2.2 && st.z > 19 && st.z < 95 && st.x > 54 && st.x < 120 && quiltTop(st) ? 1 : 0);
    function quiltTop(st) { return st.x > 77 || (st.z < 47 && st.y < quiltH(st.x, st.z) - 1.5); }
    function ambient(st) {
      const a = isUnder(st), b = isDen(st), far = !seen.last || hypot(st.x - seen.last[0], st.y - seen.last[1], st.z - seen.last[2]) > 12, k = far ? 1 : 0.06; seen.last = [st.x, st.y, st.z]; seen.cosy += (a - seen.cosy) * k; seen.den += (b - seen.den) * k;
      for (const q in DAY) { if (q === 'sun') continue; const d = DAY[q], m = seen.cosy, n = seen.den * (1 - seen.cosy); if (typeof d === 'number') { env[q] = MC.lerp(MC.lerp(d, DEN[q] ?? d, n), COSY[q] ?? d, m); continue; } env[q] = d.map((v, i) => MC.lerp(MC.lerp(v, DEN[q] ? DEN[q][i] : v, n), COSY[q] ? COSY[q][i] : v, m)); } return env;
    }
    const built = B.finish(R), mShade = R.mesh(shade), mSunny = R.mesh(sunny), mBeams = R.mesh(beams), mGlass = R.mesh(glassy);
    const FLAT = { alpha: 0.1, cast: false, noShadow: true, gloss: 0, rim: 0 }, LIGHT = { alpha: 0.2, cast: false, noShadow: true, gloss: 0, rim: 0 }, BEAM = { alpha: 0.05, cast: false, noShadow: true, gloss: 0, rim: 0 }, SHEET = { cast: false, gloss: 0.05, rim: 0.05 };
    const HOLES = [[-51, -32], [36, 52], [99, 58]];
    function draw(r, t, st) {
      const e = r.cam ? r.cam.eye : [st.x, st.y + 3, st.z], below = st.y < -2.2, wall = st.z < -94.2, atHole = HOLES.some(([x, z]) => hypot(st.x - x, st.z - z) < 34), low = below || (st.y < 6 && atHole), nearWall = wall || (st.z < -66 && st.x > -90 && st.x < 80) || (below && st.x > 0 && st.x < 60 && st.z < -40);
      built.draw(r, (q) => { const l = q.name[0]; if (l === 'd') return false; if (q.name.startsWith('sh')) return below && !atHole && !nearWall; if (l === 'u') return !low; if (l === 'w') return !nearWall; if (below || (wall && st.x < 46)) return l === 'h' || (!atHole && !(wall && l === 'm')) || l === 's'; if (l === 's') { const c = q.mesh.ctr; return hypot(c[0] - e[0], c[2] - e[2]) > 95; } return false; });
      const dt = MC.clamp(t - (anim.last ?? t), 0, 0.1); anim.last = t; const sees = !below && !(wall && st.x < 46);
      if (sees) {
        r.draw(mShade, null, FLAT); r.draw(mSunny, null, LIGHT); r.draw(mBeams, null, BEAM); r.draw(mGlass, null, { alpha: 0.12, cast: false, noShadow: true, gloss: 0.5, rim: 0.4 });
        const c = anim.cat, br = sin(t * 1.5); r.draw(c.mesh, M.mul(M.t(...c.at), M.s(1 + br * 0.006, 1 + br * 0.022, 1)), NS); if (hypot(e[0] + 109, e[2] + 13) < 60) for (let i = 0; i < 3; i++) { const k = (t * 0.28 + i / 3) % 1; r.sprite(-103 + k * 3, 21 + k * 7, -26 - k * 2, 0.35 + k * 0.5, '#ffffff', 0.85 * sin(k * PI), 2, 0); }
        r.draw(anim.fan.mesh, M.mul(M.t(...anim.fan.at), M.ry(t * 9)), NS); r.draw(anim.mobile.mesh, M.mul(M.t(...anim.mobile.at), M.ry(t * 0.25)), { ...NS, cast: false });
        const T = anim.train, L = trainPath[trainPath.length - 1].s, locate = (s) => { s = ((s % L) + L) % L; let i = 1; while (trainPath[i].s < s) i++; const a = trainPath[i - 1], b = trainPath[i], k = (s - a.s) / (b.s - a.s); return [MC.lerp(a.p[0], b.p[0], k), MC.lerp(a.p[1], b.p[1], k), MC.lerp(a.p[2], b.p[2], k), atan2(b.p[0] - a.p[0], -(b.p[2] - a.p[2]))]; };
        const near = abs(st.y - 8.5) < 4 && hypot(st.x - 66, st.z + 26) < 24 && T.cars.some((_, i) => { const q = locate(T.s - i * 3.5 + 2); return hypot(q[0] - st.x, q[2] - st.z) < 7; }); T.v += ((near ? 0 : 6) - T.v) * min(1, dt * 4); T.s += T.v * dt; // it waits politely when somebody stands in its way
        T.cars.forEach((m, i) => { const q = locate(T.s - i * 3.5); r.draw(m, M.mul(M.t(q[0], q[1] + 0.12, q[2]), M.ry(-q[3])), NS); });
        // dust dancing in the sunbeam
        const bx = MC.clamp(st.x, -112, -52), bz = MC.clamp(st.z, -50, 12); if (hypot(bx - st.x, bz - st.z) < 45) for (let i = 0; i < 26; i++) { const x = bx + ((i * 37.7 + t * (0.5 + (i % 3) * 0.3)) % 40) - 20, z = bz + ((i * 23.3 + t * 0.4) % 44) - 22, y = 2 + ((i * 13.1 + t * 0.7 + sin(t + i)) % 24); if (x < -118) continue; r.sprite(x, y, z, 0.13 + (i % 3) * 0.05, '#fff6c8', 0.5 + 0.4 * sin(t * 2 + i * 1.7), 0); }
      }
      if (pictures) r.draw(pictures, null, SHEET);
      // glowing halos of lamps nearby
      for (const q of lamps) { if ((q.y < -1.5) !== below && !atHole) continue; if (q.z < -95.4 !== wall && !nearWall) continue; const d = hypot(q.x - e[0], q.y - e[1], q.z - e[2]); if (d > (q.r > 9 ? 200 : 75) || d < q.r * 0.6) continue; const f = q.r > 9 ? 1 : MC.clamp((75 - d) / 20, 0, 1); r.sprite(q.x, q.y, q.z, q.r, q.c, q.a * f * (q.still ? 0.94 + 0.06 * sin(t * 2 + q.x) : 0.72 + 0.28 * sin(t * 2.3 + q.tw)), 0); }
      // rising air
      for (const u of updrafts) { const cx = (u.min[0] + u.max[0]) / 2, cz = (u.min[2] + u.max[2]) / 2, d = hypot(cx - e[0], cz - e[2]); if (d > 90 || (u.min[1] < -2 && !low && !nearWall)) continue; const h = u.max[1] - u.min[1], w = (u.max[0] - u.min[0]) * 0.42; for (let i = 0; i < 16; i++) { const k = (i / 16 + (t * u.speed * 0.5) / h) % 1, a = i * 2.4 + k * 5, y = u.min[1] + k * h; r.sprite(cx + cos(a) * w, y, cz + sin(a) * w, 0.2 + 0.25 * sin(k * PI), u.color, 0.75 * sin(k * PI), i % 3 ? 0 : 2); } for (let i = 0; i < 4; i++) { const k = (i / 4 + (t * u.speed * 0.32) / h) % 1; r.sprite(cx, u.min[1] + k * h, cz, w * (0.9 + 0.2 * k), u.color, 0.13 * sin(k * PI), 2); } }
    }
    return {
      name: MC.ROAM.name, env, collider, spawn: { x: -3, y: 0, z: 66, h: 0 }, crumbs, areas, updrafts, killY: YU - 12, ambient, draw,
      dispose(r) { built.free(r); for (const m of [mShade, mSunny, mBeams, mGlass, pictures, anim.cat.mesh, anim.fan.mesh, anim.mobile.mesh, ...anim.train.cars]) if (m) r.free(m); },
      info: { tris: built.tris, calls: built.calls, list: built.list, stats, bridges },
    };
  };
})();
