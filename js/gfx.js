// gfx.js: a tiny WebGL2 renderer plus geometry helpers. No dependencies.
// World axes: Y up, right-handed. Heading h: forward = (sin h, 0, -cos h), right = (cos h, 0, sin h).
// Models are built facing -Z with +X on their right; place them with M.ry(-h).
(function () {
  const MC = (globalThis.MC = globalThis.MC || {});

  // ---------- 4x4 matrices, column-major ----------
  const M = (MC.M = {
    id: () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
    mul2(a, b) {
      const o = new Float32Array(16);
      for (let c = 0; c < 4; c++)
        for (let r = 0; r < 4; r++)
          o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
      return o;
    },
    // M.mul(A, B, C) = A * B * C: C is applied to the point first
    mul(...m) { let o = m[0]; for (let i = 1; i < m.length; i++) o = M.mul2(o, m[i]); return o; },
    t: (x, y, z) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]),
    s: (x, y = x, z = x) => new Float32Array([x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1]),
    rx(a) { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); },
    ry(a) { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); },
    rz(a) { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); },
    pt(m, x, y, z) { return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]]; },
    dir(m, x, y, z) { return [m[0] * x + m[4] * y + m[8] * z, m[1] * x + m[5] * y + m[9] * z, m[2] * x + m[6] * y + m[10] * z]; },
    // inverse-transpose of the upper 3x3, for normals
    normal(m) {
      const a = m[0], b = m[1], c = m[2], d = m[4], e = m[5], f = m[6], g = m[8], h = m[9], i = m[10];
      const A = e * i - f * h, B = f * g - d * i, C = d * h - e * g;
      const det = a * A + b * B + c * C || 1e-9, q = 1 / det;
      return new Float32Array([A * q, B * q, C * q, (c * h - b * i) * q, (a * i - c * g) * q, (b * g - a * h) * q, (b * f - c * e) * q, (c * d - a * f) * q, (a * e - b * d) * q]);
    },
    persp(fov, asp, n, f) { const t = 1 / Math.tan(fov / 2), o = new Float32Array(16); o[0] = t / asp; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = (2 * f * n) / (n - f); return o; },
    ortho(w, h, n, f) { const o = M.id(); o[0] = 2 / w; o[5] = 2 / h; o[10] = -2 / (f - n); o[14] = -(f + n) / (f - n); return o; },
    look(eye, at, up = [0, 1, 0]) {
      const z = V.norm(V.sub(eye, at)), x = V.norm(V.cross(up, z)), y = V.cross(z, x);
      return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -V.dot(x, eye), -V.dot(y, eye), -V.dot(z, eye), 1]);
    },
  });
  const V = (MC.V = {
    add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
    sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    len: (a) => Math.hypot(a[0], a[1], a[2]),
    norm(a) { const l = V.len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  });
  // small maths helpers shared by every file
  MC.clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  MC.lerp = (a, b, t) => a + (b - a) * t;
  MC.smooth = (t) => { t = MC.clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  MC.damp = (a, b, rate, dt) => b + (a - b) * Math.exp(-rate * dt); // frame-rate independent easing
  MC.rng = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  // colour: '#rrggbb' or [r,g,b] in 0..1. A 4th array entry is glow (0..1): 1 ignores lighting.
  const cache = {};
  const col = (MC.col = (c) => {
    if (typeof c !== 'string') return c;
    return cache[c] || (cache[c] = [parseInt(c.slice(1, 3), 16) / 255, parseInt(c.slice(3, 5), 16) / 255, parseInt(c.slice(5, 7), 16) / 255, 0]);
  });
  MC.mix = (a, b, t) => { a = col(a); b = col(b); return [MC.lerp(a[0], b[0], t), MC.lerp(a[1], b[1], t), MC.lerp(a[2], b[2], t), (a[3] || 0) < 0 || (b[3] || 0) < 0 ? (t < 0.5 ? a[3] || b[3] || 0 : b[3] || a[3] || 0) : MC.lerp(a[3] || 0, b[3] || 0, t)]; };

  // ---------- geometry: { p:[xyz..], n:[xyz..], c:[rgbg..] } triangle soup ----------
  // Every `color` may be a colour or a function (x, y, z, nx, ny, nz) => colour, in the shape's own space.
  const mk = () => ({ p: [], n: [], c: [] });
  function vert(g, p, n, color) {
    g.p.push(p[0], p[1], p[2]); g.n.push(n[0], n[1], n[2]);
    const c = col(typeof color === 'function' ? color(p[0], p[1], p[2], n[0], n[1], n[2]) : color);
    g.c.push(c[0], c[1], c[2], c[3] || 0);
  }
  function grid(nu, nv, f, color) { // f(u, v) => [pos, normal]
    const g = mk(), W = nu + 1, R = new Array(W * (nv + 1)), K = new Array(R.length), fn = typeof color === 'function', one = fn ? null : col(color), P = g.p, N = g.n, C = g.c; let k = 0; // every point and its colour is worked out once, then shared by the squares around it
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++, k++) { const q = (R[k] = f(i / nu, j / nv)); if (fn) { const a = q[0], b = q[1]; K[k] = col(color(a[0], a[1], a[2], b[0], b[1], b[2])); } }
    const at = (k) => { const q = R[k], a = q[0], b = q[1], c = fn ? K[k] : one; P.push(a[0], a[1], a[2]); N.push(b[0], b[1], b[2]); C.push(c[0], c[1], c[2], c[3] || 0); };
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * W + i, d = a + W; at(a); at(a + 1); at(d + 1); at(a); at(d + 1); at(d); }
    return g;
  }
  const T = Math.PI * 2;
  const G = (MC.G = {
    empty: mk,
    vert,
    grid,
    tri(a, b, c, color) { const g = mk(), n = V.norm(V.cross(V.sub(b, a), V.sub(c, a))); for (const p of [a, b, c]) vert(g, p, n, color); return g; },
    // a b c d counter-clockwise seen from the lit side
    quad(a, b, c, d, color) { const g = mk(); let n = V.cross(V.sub(b, a), V.sub(c, a)); if (V.len(n) < 1e-9) n = V.cross(V.sub(c, a), V.sub(d, a)); n = V.norm(n); for (const p of [a, b, c, a, c, d]) vert(g, p, n, color); return g; },
    sphere: (r = 1, color = '#ffffff', seg = 20, rings = 14) => grid(seg, rings, (u, v) => { const a = u * T, b = v * Math.PI, s = Math.sin(b), n = [Math.cos(a) * s, Math.cos(b), -Math.sin(a) * s]; return [V.mul(n, r), n]; }, color),
    // A box is never sharp: its edges and corners are cut soft, and the light runs round them, because the flat sides keep
    // their own direction right up to the cut (44 triangles look like hundreds). r: how soft; 0 leaves it plain.
    box(w, h, d, color, r) {
      w = Math.abs(w); h = Math.abs(h); d = Math.abs(d); const H = [w / 2, h / 2, d / 2], small = Math.min(w, h, d); if (r === undefined) r = Math.min(0.9, small * 0.24); r = Math.min(r, small * 0.475);
      if (r < 0.03) { const [x, y, z] = H, q = G.quad; return G.merge(q([-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z], color), q([-x, -y, -z], [x, -y, -z], [x, -y, z], [-x, -y, z], color), q([-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z], color), q([x, -y, -z], [-x, -y, -z], [-x, y, -z], [x, y, -z], color), q([x, -y, z], [x, -y, -z], [x, y, -z], [x, y, z], color), q([-x, -y, -z], [-x, -y, z], [-x, y, z], [-x, y, -z], color)); }
      const g = mk(), E = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], pt = (a, s) => [0, 1, 2].map((k) => s[k] * (k === a ? H[k] : H[k] - r)), nn = (a, s) => V.mul(E[a], s[a]), S = (a, sa, b, sb, c, sc) => { const o = [0, 0, 0]; o[a] = sa; o[b] = sb; o[c] = sc; return o; };
      for (let a = 0; a < 3; a++) for (const s of [1, -1]) {
        const b = (a + 1) % 3, c = (a + 2) % 3, q = [S(a, s, b, -s, c, -1), S(a, s, b, s, c, -1), S(a, s, b, s, c, 1), S(a, s, b, -s, c, 1)]; for (const i of [0, 1, 2, 0, 2, 3]) vert(g, pt(a, q[i]), nn(a, q[i]), color);
        for (const sb of [1, -1]) { const u = S(a, s, b, sb, c, -1), v = S(a, s, b, sb, c, 1); for (const [k, w2] of [[a, u], [a, v], [b, v], [a, u], [b, v], [b, u]]) vert(g, pt(k, w2), nn(k, w2), color); }
      }
      for (const x of [1, -1]) for (const y of [1, -1]) for (const z of [1, -1]) for (let k = 0; k < 3; k++) vert(g, pt(k, [x, y, z]), nn(k, [x, y, z]), color);
      return g;
    },
    // box with rounded edges of radius r
    rbox(w, h, d, r, color, seg = 6) {
      const hx = w / 2, hy = h / 2, hz = d / 2; r = Math.min(r, hx, hy, hz);
      const face = (o, U, W) => grid(seg, seg, (u, v) => {
        // spend the subdivisions on the rounded rim
        const e = (t, half) => { const k = t * 2 - 1, a = Math.abs(k); const m = half - r; return Math.sign(k) * (a > 0.5 ? m + (a - 0.5) * 2 * r : a * 2 * m); };
        const hu = Math.abs(U[0] * hx + U[1] * hy + U[2] * hz), hw = Math.abs(W[0] * hx + W[1] * hy + W[2] * hz), ho = Math.abs(o[0] * hx + o[1] * hy + o[2] * hz);
        const p = V.add(V.add(V.mul(U, e(u, hu)), V.mul(W, e(v, hw))), V.mul(o, ho));
        const q = [MC.clamp(p[0], r - hx, hx - r), MC.clamp(p[1], r - hy, hy - r), MC.clamp(p[2], r - hz, hz - r)];
        const n = V.norm(V.sub(p, q)); return [V.add(q, V.mul(n, r)), n];
      }, color);
      return G.merge(face([0, 1, 0], [1, 0, 0], [0, 0, -1]), face([0, -1, 0], [1, 0, 0], [0, 0, 1]), face([0, 0, 1], [1, 0, 0], [0, 1, 0]), face([0, 0, -1], [-1, 0, 0], [0, 1, 0]), face([1, 0, 0], [0, 0, -1], [0, 1, 0]), face([-1, 0, 0], [0, 0, 1], [0, 1, 0]));
    },
    // cylinder or cone along Y, centred on the origin
    cyl(rTop, rBot, h, color, seg = 24, caps = true) {
      const sl = (rBot - rTop) / h, k = 1 / Math.hypot(1, sl), y = h / 2, sN = [k, sl * k]; // rims are soft like the edges of a box; a cone ends in a small round tip
      const cone = rTop <= 0 && rBot > 0.1, tip = cone ? rBot * 0.15 : rTop, cut = (r) => { const b = Math.min(0.5, r * 0.24, h * 0.24); return caps && b > 0.025 ? b : 0; }, a = cone ? Math.min(tip, h * 0.2) : cut(rTop), b = cut(rBot), P = [];
      if (cone) P.push([0, y, 0, 1], [tip * 0.62, y - a * 0.28, 0.6, 0.8], [tip, y - a, ...sN]); else { if (a) P.push([rTop - a, y, 0, 1]); P.push([rTop + a * sl, y - a, ...sN]); }
      P.push([rBot - b * sl, -y + b, ...sN]); if (b) P.push([rBot - b, -y, 0, -1]);
      const g = grid(seg, P.length - 1, (u, v) => { const q = P[Math.round(v * (P.length - 1))], t = u * T, c = Math.cos(t), s = -Math.sin(t); return [[c * q[0], q[1], s * q[0]], [c * q[2], q[3], s * q[2]]]; }, color);
      if (caps) { if (rTop > 0) G.into(g, G.xf(G.disc(rTop - a, color, seg), M.t(0, y, 0))); if (rBot > 0) G.into(g, G.xf(G.disc(rBot - b, color, seg), M.mul(M.t(0, -y, 0), M.rx(Math.PI)))); }
      return g;
    },
    disc(r, color, seg = 24) { const g = mk(); for (let i = 0; i < seg; i++) { const a = (i / seg) * T, b = ((i + 1) / seg) * T; vert(g, [0, 0, 0], [0, 1, 0], color); vert(g, [Math.cos(a) * r, 0, -Math.sin(a) * r], [0, 1, 0], color); vert(g, [Math.cos(b) * r, 0, -Math.sin(b) * r], [0, 1, 0], color); } return g; },
    // ring lying flat (axis Y); arc < 1 leaves it open
    torus: (R, r, color, seg = 32, tube = 12, arc = 1) => grid(seg, tube, (u, v) => { const a = u * T * arc, b = v * T, n = [Math.cos(a) * Math.cos(b), Math.sin(b), -Math.sin(a) * Math.cos(b)]; return [[Math.cos(a) * R + n[0] * r, n[1] * r, -Math.sin(a) * R + n[2] * r], n]; }, color),
    // capsule along Y; h is the length of the straight part
    capsule: (r, h, color, seg = 16, rings = 12) => grid(seg, rings, (u, v) => { const a = u * T, b = v * Math.PI, s = Math.sin(b), n = [Math.cos(a) * s, Math.cos(b), -Math.sin(a) * s]; return [[n[0] * r, n[1] * r + (v < 0.5 ? h / 2 : -h / 2), n[2] * r], n]; }, color),
    // a round bar from a to b with ball ends: piping, trims, rails
    capsuleLine(a, b, r, color, seg = 9) { const d = V.sub(b, a), L = V.len(d), t = V.norm(d), x = V.norm(V.cross(t, Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), y = V.cross(x, t), A = [0, 0.4, 0.8, 1.2, Math.PI / 2, Math.PI / 2, Math.PI - 1.2, Math.PI - 0.8, Math.PI - 0.4, Math.PI], g = grid(seg, 9, (u, v) => { const i = Math.round(v * 9), w = u * T, b = A[i], s = Math.sin(b), n = [Math.cos(w) * s, Math.cos(b), -Math.sin(w) * s]; return [[n[0] * r, n[1] * r + (i < 5 ? L / 2 : -L / 2), n[2] * r], n]; }, color), m = [x[0], x[1], x[2], 0, t[0], t[1], t[2], 0, y[0], y[1], y[2], 0, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, 1]; return G.xf(g, m); },
    // spin a profile [[radius, y], ...] listed from top to bottom around Y
    lathe(pts, color, seg = 28) {
      const nr = pts.map((_, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dr = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dr, dy) || 1; return [-dy / l, dr / l]; });
      return grid(seg, pts.length - 1, (u, v) => { const i = Math.round(v * (pts.length - 1)), a = u * T, c = Math.cos(a), s = -Math.sin(a); return [[c * pts[i][0], pts[i][1], s * pts[i][0]], [c * nr[i][0], nr[i][1], s * nr[i][0]]]; }, color);
    },
    // round tube through points; radius is a number or t => number
    tube(pts, radius, color, seg = 10) {
      const rad = typeof radius === 'function' ? radius : () => radius, N = pts.length - 1; let up = [0, 1, 0];
      const fr = pts.map((p, i) => { const d = V.norm(V.sub(pts[Math.min(N, i + 1)], pts[Math.max(0, i - 1)])); if (Math.abs(V.dot(d, up)) > 0.95) up = [1, 0, 0]; const x = V.norm(V.cross(d, up)), y = V.cross(x, d); up = y; return [p, x, y]; });
      return grid(seg, N, (u, v) => { const i = Math.round(v * N), [p, x, y] = fr[i], a = u * T, n = V.add(V.mul(x, Math.cos(a)), V.mul(y, Math.sin(a))); return [V.add(p, V.mul(n, rad(i / N))), n]; }, color);
    },
    // extrude a 2D outline [[x,y]..] (counter-clockwise, star-shaped about its centre) along Z, centred
    extrude(shape, depth, color, side = color, soft) {
      const g = mk(), z = depth / 2, n = shape.length, cx = shape.reduce((a, p) => a + p[0], 0) / n, cy = shape.reduce((a, p) => a + p[1], 0) / n;
      const R = Math.sqrt(shape.reduce((a, p) => Math.min(a, (p[0] - cx) ** 2 + (p[1] - cy) ** 2), 1e9)), r = soft ?? Math.min(0.5, depth * 0.3, R * 0.16), b = r > 0.02 ? r : 0; // the rim of a cut-out is soft too
      const N = shape.map((p, i) => { const q = shape[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[1] - p[1]) / l, -(q[0] - p[0]) / l]; }), out = shape.map((p, i) => { const a = N[(i + n - 1) % n], c = N[i], x = a[0] + c[0], y = a[1] + c[1], l = Math.hypot(x, y) || 1, k = Math.min(1.6, 1 / Math.max(0.3, l / 2)); return [p[0] - (x / l) * b * k, p[1] - (y / l) * b * k]; });
      for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = shape[i], c = shape[j], A = b ? out[i] : a, C = b ? out[j] : c, m = [N[i][0], N[i][1], 0], f = [0, 0, 1], k = [0, 0, -1]; G.into(g, G.tri([cx, cy, z], [A[0], A[1], z], [C[0], C[1], z], color)); G.into(g, G.tri([cx, cy, -z], [C[0], C[1], -z], [A[0], A[1], -z], color)); G.into(g, G.quad([a[0], a[1], -z + b], [c[0], c[1], -z + b], [c[0], c[1], z - b], [a[0], a[1], z - b], side));
        if (b) for (const [s, e] of [[1, f], [-1, k]]) { const q = [[[a[0], a[1], s * (z - b)], m], [[c[0], c[1], s * (z - b)], m], [[C[0], C[1], s * z], e], [[A[0], A[1], s * z], e]]; for (const w of [0, 1, 2, 0, 2, 3]) vert(g, q[w][0], q[w][1], w === 2 || w === 3 ? color : side); } }
      return g;
    },
    // a friendly star: every point and every notch is a soft curve
    star(R = 1, r = 0.5, n = 5) {
      const P = Array.from({ length: n * 2 }, (_, i) => { const a = Math.PI / 2 + (i / (n * 2)) * T, q = i % 2 ? r : R * 1.06; return [Math.cos(a) * q, Math.sin(a) * q]; }), out = [];
      P.forEach((p, i) => { const a = P[(i + P.length - 1) % P.length], b = P[(i + 1) % P.length], k = i % 2 ? 0.3 : 0.36, A = [0, 1].map((c) => p[c] + (a[c] - p[c]) * k), B = [0, 1].map((c) => p[c] + (b[c] - p[c]) * k); for (let j = 0; j <= 4; j++) { const t = j / 4; out.push([0, 1].map((c) => A[c] * (1 - t) ** 2 + 2 * p[c] * t * (1 - t) + B[c] * t * t)); } });
      return out;
    },
    // a friendly crescent moon in the XY plane, about its own middle: a thick cookie with soft edges and round tips. R = its outer radius, depth = how thick, rim = how much bigger all round (for an edge in another colour behind it)
    moon(R, depth, color, rim = 0) {
      const o = 0.42, q = 0.77, A = 0.98 - rim * 0.5, n = 44, P = [], H = [], L = [0], D = [], seg = 24; let s = 0;
      for (let i = 0; i <= n; i++) { const a = A + (i / n) * (T - 2 * A), d = o * Math.cos(a) + Math.sqrt(q * q - (o * Math.sin(a)) ** 2), h = (1 - d) / 2, w = 0.5 * (h + Math.sqrt(h * h + 0.0075)); P.push([(Math.cos(a) * (d + 1) / 2 + 0.24) * R, Math.sin(a) * (d + 1) / 2 * R]); H.push((w + rim) * R); if (i) L.push(s += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); }
      const tip = H[0], ease = (i) => tip * (1 - Math.cos((i / 7) * Math.PI / 2)); for (let i = 0; i <= 7; i++) D.push(ease(i)); for (let i = 1; i < 30; i++) D.push(tip + (i / 30) * (s - 2 * tip)); for (let i = 7; i >= 0; i--) D.push(s - ease(i));
      const at = (d) => { let i = 1; while (i < n && L[i] < d) i++; const k = Math.min(1, (d - L[i - 1]) / (L[i] - L[i - 1])), m = (x, y) => x + (y - x) * k, a = P[i - 1], b = P[i], l = L[i] - L[i - 1], c = Math.sqrt(Math.max(1e-5, 1 - (1 - Math.min(1, Math.min(d, s - d) / tip)) ** 2)); return { x: m(a[0], b[0]), y: m(a[1], b[1]), nx: (b[1] - a[1]) / l, ny: -(b[0] - a[0]) / l, h: m(H[i - 1], H[i]) * c, z: (depth / 2) * Math.pow(c, 0.5) }; };
      const Q = D.map(at), N = Q.length - 1, soft = (v) => Math.sign(v) * Math.pow(Math.abs(v), 0.55), pt = (i, a) => { const e = Q[Math.max(0, Math.min(N, i))], c = soft(Math.cos(a)) * e.h; return [e.x + e.nx * c, e.y + e.ny * c, soft(Math.sin(a)) * e.z]; };
      return grid(seg, N, (u, v) => { const i = Math.round(v * N), a = u * T, p = pt(i, a), n = V.norm(V.cross(V.sub(pt(i + 1, a), pt(i - 1, a)), V.sub(pt(i, a + 0.09), pt(i, a - 0.09)))), e = Q[i]; return [p, V.dot(n, [p[0] - e.x, p[1] - e.y, p[2]]) < 0 ? V.mul(n, -1) : n]; }, color);
    },
    // a cone with a round tip, standing like cyl(0, r, h): for horns, teeth, spikes
    nub: (r, h, color, seg = 14) => G.tube(Array.from({ length: 13 }, (_, i) => [0, -h / 2 + h * Math.sin((i / 12) * Math.PI / 2), 0]), (t) => { const q = Math.sin(t * Math.PI / 2); return r * (1 - 0.42 * q) * Math.sqrt(Math.max(0, 1 - q ** 6)) + 1e-4; }, color, seg),
    into(g, h) { for (const k of ['p', 'n', 'c']) { const a = g[k], b = h[k]; for (let i = 0; i < b.length; i++) a.push(b[i]); } return g; },
    merge(...gs) { const g = mk(); for (const h of gs.flat()) G.into(g, h); return g; },
    // transformed copy
    xf(g, m) {
      const o = { p: new Array(g.p.length), n: new Array(g.n.length), c: g.c.slice() }, q = M.normal(m);
      for (let i = 0; i < g.p.length; i += 3) {
        const x = g.p[i], y = g.p[i + 1], z = g.p[i + 2], a = g.n[i], b = g.n[i + 1], c = g.n[i + 2];
        o.p[i] = m[0] * x + m[4] * y + m[8] * z + m[12]; o.p[i + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]; o.p[i + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
        const nx = q[0] * a + q[3] * b + q[6] * c, ny = q[1] * a + q[4] * b + q[7] * c, nz = q[2] * a + q[5] * b + q[8] * c, l = Math.hypot(nx, ny, nz) || 1;
        o.n[i] = nx / l; o.n[i + 1] = ny / l; o.n[i + 2] = nz / l;
      }
      return o;
    },
  });

  // ---------- shaders ----------
  // Light is added up in linear colour; the last pass turns it into screen colour. #define QL: 0 quick, 1 good, 2 best.
  const VS = `#version 300 es
  layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; layout(location=3) in vec2 aU;
  #if @C@
  uniform vec4 uFur,uSk; uniform highp sampler2D uRelief; layout(location=7) in vec2 aV;
  #else
  const vec4 uFur=vec4(0.);
  #endif
  uniform mat4 uVP,uM,uS; uniform mat3 uN; uniform int uDef; uniform vec3 uLift;
  out vec3 vP,vN,vL,vM; out vec4 vC,vS; out vec2 vU; flat out int vI; invariant gl_Position; // fur is drawn twice and has to land on exactly the same depth
  #if @W@
  // many of one shape in one go (crowd): where each one stands and its size; how it is turned, and its flash; its colour and how solid it is
  layout(location=4) in vec4 iP; layout(location=5) in vec4 iQ; layout(location=6) in vec4 iC; flat out vec4 vQ; flat out vec2 vF;
  vec3 turn(vec4 q,vec3 p){ return p+2.*cross(q.xyz,cross(q.xyz,p)+q.w*p); }
  void main(){ float a=floor(aC.a*255.+.5); int id=a<127.5?int(a):0; float gl=a<127.5?0.:(a-128.)/127.; if(id==0&&gl<.01) id=uDef; vI=id; vC=vec4(aC.rgb*iC.rgb,gl);
    vQ=vec4(iQ.xyz,sqrt(max(0.,1.-dot(iQ.xyz,iQ.xyz)))); vF=vec2(iQ.w,iC.a); vN=turn(vQ,aN); vP=iP.xyz+iP.w*turn(vQ,aP); vL=aP; vM=aN; vU=aU; vS=uS*vec4(vP+normalize(vN)*.05,1.); gl_Position=uVP*vec4(vP,1.); }
  #else
  void main(){ float a=floor(aC.a*255.+.5); int id=a<127.5?int(a):0; float gl=a<127.5?0.:(a-128.)/127.; if(id==0&&gl<.01) id=uDef; vI=id; vC=vec4(aC.rgb,gl);
  #if @C@
    vec3 pos=uSk.y>0.?aP+aN*textureLod(uRelief,aV,uSk.x-1.).a*uSk.y:aP; // displacement: the outline itself is bumpy
  #else
    vec3 pos=aP;
  #endif
    vec4 w=uM*vec4(pos,1.); vN=uN*aN; vec3 n=normalize(vN+1e-6); w.xyz+=(n-vec3(0.,.35*uFur.x,0.))*uFur.y*uFur.x; vP=w.xyz; vL=aP; vM=aN; vU=aU; vS=uS*vec4(w.xyz+n*.05+uLift,1.); gl_Position=uVP*w; }
  #endif`;
  const FS = `#version 300 es
  #define QL @Q@
  #define CUT @C@
  #define CROWD @W@
  #define SLIM @S@
  #define HAIR @H@
  precision highp float; precision highp int; precision highp sampler2DShadow; precision highp sampler2DArray;
  in vec3 vP,vN,vL,vM; in vec4 vC,vS; in vec2 vU; flat in int vI; out vec4 o;
  #if CUT
  uniform vec4 uFur,uSk; uniform highp sampler2D uRelief; // uSk: from 1 up = it has a skin (js/skins.js), and how much softer its outline is, how far its outline is pushed out, how deep its relief is, 1 = ice, less = how polished
  #else
  const vec4 uFur=vec4(0.);
  #endif
  uniform vec3 uEye,uSun,uSunC,uAS,uAG,uFog,uRT,uRB; uniform vec2 uFogR; uniform vec4 uMat,uFlash; uniform float uAlpha,uSh,uTime,uGobo,uMetal,uAdd;
  uniform sampler2DShadow uShadow,uStill; uniform mat4 uS2; uniform float uSt; uniform sampler2D uTex; uniform sampler2DArray uMT; uniform float uHasTex;
  uniform vec4 uBlush; // cheeks painted into the skin: middle x, y, half width, half height
  uniform vec4 uMA[40],uMB[40],uMC[40]; const int NL=QL>0?6:3; uniform vec4 uLP[6],uLC[6];
  float tap(sampler2DShadow m,vec3 p,float t){ float s=0.;
  #if QL>0
    for(int y=0;y<3;y++)for(int x=0;x<3;x++){ vec2 q=vec2(x,y)-1.; s+=texture(m,vec3(p.xy+q*t,p.z)); } return s*(1./9.); }
  #else
    s+=texture(m,vec3(p.xy+vec2(-.8,-.8)*t,p.z)); s+=texture(m,vec3(p.xy+vec2(.8,-.8)*t,p.z)); s+=texture(m,vec3(p.xy+vec2(-.8,.8)*t,p.z)); s+=texture(m,vec3(p.xy+vec2(.8,.8)*t,p.z)); return s*.25; }
  #endif
  // the room's own shadows come from a picture of the whole room, made once: they are always there, near and far. Things that move have a picture of their own.
  float shade(vec3 n){ float r=1.; if(uSt>.5){ float k=sqrt(max(1.-dot(n,uSun)*dot(n,uSun),0.)); vec3 p=(uS2*vec4(vP+n*(.07+.16*k),1.)).xyz*.5+.5; if(p.x>0.&&p.x<1.&&p.y>0.&&p.y<1.&&p.z<1.) r=tap(uStill,p,1.8/4096.); }
    if(uSh>.5){ vec3 p=vS.xyz*.5+.5; vec2 e=abs(p.xy-.5); float m=max(e.x,e.y); if(m<.495&&p.z<1.) { const float t=.95/2048.; float s=.25*(texture(uShadow,vec3(p.xy+vec2(-t,-t),p.z))+texture(uShadow,vec3(p.xy+vec2(t,-t),p.z))+texture(uShadow,vec3(p.xy+vec2(-t,t),p.z))+texture(uShadow,vec3(p.xy+vec2(t,t),p.z))); r=min(r,mix(s,1.,smoothstep(.40,.495,m))); } } return r; }
  // a texture laid on from the three sides; g is how it tips the surface
  vec4 lay(float la,vec3 q,vec3 dx,vec3 dy,vec3 n,float r,out vec3 g){ vec3 w=abs(n);
  #if QL>0
    w=w*w; w=w*w; w/=w.x+w.y+w.z; w=max(w-.04,0.); w/=w.x+w.y+w.z;
  #else
    w=w.x>w.y&&w.x>w.z?vec3(1,0,0):w.y>w.z?vec3(0,1,0):vec3(0,0,1);
  #endif
    vec4 s=vec4(0.); g=vec3(0.);
    if(w.x>0.){ vec4 t=r>.5?textureGrad(uMT,vec3(q.yz,la),dx.yz,dy.yz):textureGrad(uMT,vec3(q.zy,la),dx.zy,dy.zy); vec2 b=t.xy*2.-1.; s+=t*w.x; g+=w.x*(r>.5?vec3(0.,b.x,b.y):vec3(0.,b.y,b.x)); }
    if(w.y>0.){ vec4 t=r>.5?textureGrad(uMT,vec3(q.xz,la),dx.xz,dy.xz):textureGrad(uMT,vec3(q.zx,la),dx.zx,dy.zx); vec2 b=t.xy*2.-1.; s+=t*w.y; g+=w.y*(r>.5?vec3(b.x,0.,b.y):vec3(b.y,0.,b.x)); }
    if(w.z>0.){ vec4 t=r>.5?textureGrad(uMT,vec3(q.yx,la),dx.yx,dy.yx):textureGrad(uMT,vec3(q.xy,la),dx.xy,dy.xy); vec2 b=t.xy*2.-1.; s+=t*w.z; g+=w.z*(r>.5?vec3(b.y,b.x,0.):vec3(b.x,b.y,0.)); }
    return s; }
  #if CROWD
  flat in vec4 vQ; flat in vec2 vF; vec3 turn(vec4 q,vec3 p){ return p+2.*cross(q.xyz,cross(q.xyz,p)+q.w*p); }
  #define UN(x) turn(vQ,x)
  // a relief: the detail of a flat top as a picture (which way it leans, how deep, how dark). uRl: 1/size, greatest depth, picture width
  uniform sampler2D uRelief; uniform vec4 uRl;
  #else
  uniform mat3 uN;
  #define UN(x) (uN*(x))
  #endif
  // armour of a beetle: broad soft lights that slide over it, blue that turns to teal where it bends away and to violet at the very edge. k: how polished; on: 0 .. 1 is it armour here
  float armour(inout vec3 c,vec3 n,vec3 v,float k,float on){ vec3 rr=reflect(-v,n); float w=atan(rr.x,rr.z)*2.+rr.y*2.6,f=1.-clamp(dot(n,v),0.,1.),g=dot(rr,normalize(uSun+vec3(0.,.25,0.)));
    c=mix(c,c*vec3(.60,1.34,1.12)+vec3(0.,.02,.02),on*.55*smoothstep(.10,.42,f)*(1.-smoothstep(.45,.75,f))); c=mix(c,vec3(.45,.62,.84),on*.42*smoothstep(.62,.95,f)); // teal, then a pale edge
    c=mix(c,vec3(.62,.78,.95),on*k*.75*smoothstep(.45,.95,g)); c=mix(c,vec3(1.),on*min(1.,k*1.9)*smoothstep(.955,.975,g)); // a broad sheen, and in it the bright spot of something really polished
    return on*k*(.06+.95*smoothstep(.2,.9,rr.y)+.45*pow(.5+.5*sin(w),8.)-.3*smoothstep(-.25,-.8,rr.y)); }
  // polished plastic, like a new toy: a broad soft sheen with one crisp white spot in it, its colour stays its own
  float plastic(inout vec3 c,vec3 n,vec3 v,float k,float on){ vec3 rr=reflect(-v,n); float f=1.-clamp(dot(n,v),0.,1.),g=dot(rr,normalize(uSun+vec3(0.,.25,0.))); c=mix(c,min(c*1.25+.22,vec3(1.)),on*k*(.55*smoothstep(.40,.95,g)+.45*smoothstep(.55,.95,f))); c=mix(c,vec3(1.),on*min(1.,k*2.)*smoothstep(mix(.915,.950,smoothstep(.2,.4,k)),mix(.992,.972,smoothstep(.2,.4,k)),g)); return on*k*(.05+.7*smoothstep(.2,.9,rr.y)-.25*smoothstep(-.25,-.8,rr.y)); }
  vec3 lin(vec3 c){ return c*(c*(c*.305306011+.682171111)+.012522878); }
  #if CUT
  // his eyes (material 39), drawn right on the face: white, tall iris with a glow below, dark rim, highlights, lid and lash line.
  // uIris: look x, y, size of the iris (above 2: the whole eye is black, 3 and more: rings instead of an iris, 4 and more: a green eye in facets, 10 more than its size: a blue iris (the frog), 20 more: a green one (the salamander), below 0: that big, but charcoal instead of brown), how far the lid is open (1 .. -1); uLid: slant of the lid, size of the eye, 1 = happy arch (0 .. .4: the lid cuts straight across, for angry and sad eyes), 1 = no iris (0 .. .4: the iris shrinks to a small black dot, for fright)
  uniform vec4 uIris,uLid;
  vec4 eye(vec3 fur,out float cov){ float IZ=abs(uIris.z); bool green=IZ>18.,blue=IZ>8.&&!green; if(green) IZ-=20.; if(blue) IZ-=10.; float sd=vL.x<0.?-1.:1.; vec2 p=vec2(abs(vL.x)-.112,vL.y)/uLid.y; const vec2 R=vec2(.0655,.0885); float px=max(fwidth(p.x)+fwidth(p.y),1e-5)*.6; bool fac=IZ>=4.||blue||green; if(fac) px=min(px,.0022); /* a round eye: sharp to its very edge */
    vec2 q=p/R; float x=clamp(q.x,-1.,1.),s=sqrt(max(1.-x*x,.02)),joy=uLid.z,cut=joy>.5?0.:joy*2.5; s=mix(s,1.,cut);
    #define AA(d) smoothstep(px,-px,d)
    float o=(length(q)-1.)*length(q)/max(length(q/R),1e-4);                                   // the outline of the white
    float k=uIris.w,f=joy>.5?R.y*(.62*s-.22):R.y*k*s-uLid.x*p.x, m=joy>.5?-R.y*.62*x/(s*R.x):-R.y*k*x*(1.-cut)/(s*R.x)-uLid.x, shutK=0.; if(fac&&k<.1){ shutK=smoothstep(.0,-.42,k); f+=.011*shutK*x*x; m+=.022*shutK*x/R.x; } float t=(p.y-f)/sqrt(1.+m*m); // the edge of the upper lid. A round eye that is shut (-.45): its lower lid comes up to meet it
    // lash line: thin at the nose, thick over the eye, running out softly at the outer corner; no points
    float w=mix(.0035,.0125,smoothstep(-1.02,.25,q.x))*(joy>.5?1.3:1.); w*=(1.-.97*smoothstep(joy>.5?.55:.30,.985,q.x))*(1.-.9*smoothstep(joy>.5?.55:.72,.985,-q.x)); /* both ends run out to a fine point */ if(fac) w=.0021+.0016*smoothstep(-.6,.2,q.x)*smoothstep(1.,.5,q.x); if(green&&joy<=.5) w=mix(.0042,.0066,smoothstep(-1.,.3,q.x)); float line=max(abs(t-w*.35)-w*.75,abs(q.x)-.985);
    float ink=AA(line)*mix(1.,AA(o-.002),cut); vec3 INK=green?vec3(.085,.095,.21):blue?vec3(.11,.16,.08):fac?vec3(.23,.14,.095):vec3(.135,.07,.055); if(joy>.5){ cov=ink; return vec4(INK,0.); }
    // the white, a little blue in the shadow of the lid
    vec3 c=mix(vec3(1.,.995,.98),vec3(.70,.76,.88),.75*smoothstep(-.034,.0,t)); c=mix(c,vec3(.86,.87,.92),smoothstep(-.02,0.,o)*.6); float gl=.34;
    if(IZ>=4.){ /* facets (the grasshopper): green, bright in the middle, a big white light and a small one; middle and lights go to where he looks (uIris.x, y); the part behind the point: how wet */
      vec2 g=uIris.xy*R; float r=length((p-g*.9)/R),W2=length(q); c=mix(vec3(.72,.86,.33),vec3(.42,.66,.20),smoothstep(.05,.62,r)); c=mix(c,vec3(.20,.44,.17),smoothstep(.55,1.15,r)); const vec2 HX=vec2(1.,1.7320508); vec2 h=p/.0125; vec4 hc=floor(vec4(h,h-vec2(.5,.8660254))/HX.xyxy)+.5,hh=vec4(h-hc.xy*HX,h-(hc.zw*HX+vec2(.5,.8660254))); vec2 e2=abs(dot(hh.xy,hh.xy)<dot(hh.zw,hh.zw)?hh.xy:hh.zw); float e=mix(max(dot(e2,HX*.5),e2.x),length(e2)*.95,.45),aw=px/.0125; float cell=smoothstep(.34-aw,.47+aw,e); c=mix(c*1.07,c*.74,cell*smoothstep(.93,.80,W2)*clamp(1.4-aw*2.5,0.,1.));
      c=mix(c,vec3(.45,.60,.42),.62*smoothstep(.84,.90,W2)); c=mix(c,vec3(.13,.29,.12),smoothstep(.955,.985,W2)); c*=mix(1.,.66,smoothstep(-.022,.0,t)); float wet=fract(IZ);
      vec2 a1=p-vec2(-.0235,-.0205)-g*.45,a2=p-vec2(-.0135,.0305)-g*.3,a3=p-vec2(.006,-.062)-g*.2; a1=vec2(a1.x*.97+a1.y*.22,a1.y*.97-a1.x*.22); float l1=AA((length(a1/vec2(.0155,.0255))-1.)*.018),l2=.82*AA((length(a2/vec2(.0125,.0115))-1.)*.012),l3=.55*wet*smoothstep(1.,.5,length(a3/vec2(.034,.0095))); c=mix(c,vec3(1.),max(max(l1,l2),l3)); gl=mix(.55,.8,l1); }
    else if(IZ>=3.){ /* rings (the villain bat): red and white, they wander outwards with the part of uIris.z behind the point; uIris.x, y: the middle, 1 = the edge of the white; uLid.w: how narrow they are */
      vec2 d=(p-uIris.xy*R)/vec2(1.,1.13); float r=length(d)/mix(.0205,.0135,uLid.w),W=px/.0205,b=sin((r-2.*fract(IZ))*3.14159),e=smoothstep(-W*3.2,W*3.2,b); vec3 i=mix(vec3(1.,.95,.92),vec3(.80,.13,.15),e); i=mix(i,vec3(.66,.07,.10),smoothstep(.6,-.2,r)*.6); i=mix(i,vec3(.10,.015,.03),smoothstep(W*2.,-W*2.,length(d/vec2(.0068,.0125))-1.)); c=i*mix(vec3(1.),vec3(.70,.62,.74),.8*smoothstep(-.026,.0,t)); c*=mix(1.,.8,smoothstep(-.014,0.,o)); gl=.5; }
    else if(uLid.w<.5){ float L=sd*uIris.x; /* looking straight ahead both irises rest against the inner edge, as on the character sheet */ vec2 G=vec2(-.0218+L*.0225+L*L*.0085,-.0095+uIris.y*(uIris.y<0.?.02:.024)),I=vec2(.0418,.0630)*IZ; float dot_=clamp(uLid.w*2.5,0.,1.); G=mix(G,vec2(-.004+L*.034,uIris.y*.03),dot_); I=mix(I,vec2(.0215,.0210),dot_); vec2 d=(p-G)/I; float r=length(d),ie=(r-1.)*I.x;
      vec3 i=mix(vec3(.52,.27,.115),vec3(.25,.115,.055),smoothstep(-.95,-.1,d.y)); i=mix(i,vec3(.115,.05,.032),smoothstep(-.15,.75,d.y)); i+=vec3(.20,.12,.045)*smoothstep(.55,0.,length((d-vec2(0.,-.62))*vec2(.95,1.25)));
      if(uIris.z<0.) i=mix(vec3(.22,.215,.225),vec3(.06,.055,.065),smoothstep(-1.,.35,d.y)); // charcoal
      if(blue){ i=mix(vec3(.42,.80,.93),vec3(.10,.36,.72),smoothstep(-.75,.45,d.y)); i=mix(i,vec3(.62,.92,.98),.6*smoothstep(.5,0.,length((d-vec2(0.,-.66))*vec2(.9,1.3)))); } if(green){ i=mix(vec3(.56,.80,.26),vec3(.13,.44,.17),smoothstep(-.8,.35,d.y)); i=mix(i,vec3(.74,.90,.42),.5*smoothstep(.5,0.,length((d-vec2(0.,-.68))*vec2(.9,1.3)))); } i=mix(i,green?vec3(.05,.17,.09):blue?vec3(.05,.13,.28):vec3(.075,.032,.024),smoothstep(.80,.93,r)); vec2 u=(d-vec2(0.,.06))/vec2(.53,.56); i=mix(i,vec3(.045,.02,.02),smoothstep(1.10,.92,length(u)));
      i=mix(i,vec3(.030,.024,.030),smoothstep(1.8,2.2,IZ)); i*=mix(1.,.62,smoothstep(-.03,0.,t)); i=mix(i,vec3(.012,.009,.009),smoothstep(.2,.8,dot_)); float in_=AA(ie); c=mix(c,i,in_); gl=mix(gl,.30,in_);
      vec2 H=(p-G*vec2(.75,.8)-vec2(sd*.0135,.0245)*IZ)/(vec2(.0135,.0185)*mix(1.,IZ,.5)),h=(p-G-vec2(-sd*.0145,-.0315)*IZ)/(vec2(.0062,.0085)*IZ); float hi=max(AA((length(H)-1.)*.013),.8*AA((length(h)-1.)*.006))*smoothstep(.66,.8,IZ)*(1.-smoothstep(0.,.5,dot_)); /* frightened: tiny irises without a glint */ c=mix(c,vec3(1.),hi); gl=mix(gl,.72,hi); }
    float lid=max(AA(-t),smoothstep(.75,.95,shutK)); c=mix(c,fur,lid); gl=mix(gl,0.,lid);                                     // the lid comes down over all of it
    float low=AA(abs(o+.0004)-.0017)*step(p.y,f)*.62*(1.-shutK); float in2=AA(o); cov=max(max(in2,low),ink); c=mix(c,vec3(.36,.22,.16),low); gl*=1.-low; c=mix(c,INK,ink); gl*=1.-ink; return vec4(c,gl); }
  #endif
  float ggx(float nh,float a){ float a2=a*a,d=nh*nh*(a2-1.)+1.; return a2/(3.1416*d*d+1e-5); }
  void main(){ vec4 b=vC; float a=uAlpha; int id=vI;
  #if CUT
  #if !HAIR
    if(uFur.x>0.&&id!=int(uFur.z)) discard;
  #endif
  #if !HAIR
    if(uHasTex>.5){ vec4 t=texture(uTex,vU); if(t.a<.02) discard; b.rgb=t.rgb; b.a=.4; a*=t.a; id=0; }
    if(id==39){ float cov; b=eye(b.rgb,cov); id=0; if(cov<.02) discard; a*=cov; }
  #endif
  #endif
    vec3 n=normalize(vN+vec3(0.,1e-6,0.)),v=uEye-vP; float dist=length(v); v/=dist; float dip=1.;
  #if CROWD
    a*=vF.y; if(uRl.x>0.){ vec2 q=vL.xz*uRl.x+.5,dx=dFdx(q),dy=dFdy(q); if(vM.y>.95){ vec4 back=vec4(-vQ.xyz,vQ.w); vec3 V=turn(back,v),L=turn(back,uSun); float D=uRl.y,h=0.; 
  #if QL>0
      // look along the ray where it meets the relief: so the hollows are really deep and move against each other
      if(dist<60.){ float lod=.5*log2(max(max(dot(dx,dx),dot(dy,dy)),1e-12))+uRl.z; vec2 k=-V.xz/max(V.y,.3)*uRl.x*D; const int S=QL>1?6:3; float z=0.,z0=0.,g0=0.;
        for(int i=0;i<=S;i++){ z=float(i)/float(S); float g=textureLod(uRelief,q+k*z,lod).b-z; if(g<=0.){ z=mix(z0,z,g0/max(g0-g,1e-4)); break; } z0=z; g0=g; } q+=k*z; }
  #endif
      vec4 t=textureGrad(uRelief,q,dx,dy); vec2 m=t.xy*2.-1.; n=turn(vQ,vec3(m.x,sqrt(max(0.,1.-dot(m,m))),m.y)); h=t.b;
  #if QL>0
      if(L.y>.1){ float g=textureGrad(uRelief,q+L.xz/L.y*uRl.x*D*h*.5,dx,dy).b; dip=1.-.8*smoothstep(.0,.12,h*.5-g); } // the edge throws its shadow into the hollow
  #endif
      b.rgb=mix(b.rgb,b.rgb*b.rgb*vec3(.5,.36,.42),t.a); } }
  #endif
    float skg=1.,pol=0.;
  #if CUT
    if(uSk.x>.5){ // a skin: colour and relief as pictures round a simple shape. Which way the pictures run is read from the surface itself
      vec3 pa=dFdx(vP),pb=dFdy(vP); vec2 q=vU,dx=dFdx(vU),dy=dFdy(vU); if(uSk.w>.5&&!gl_FrontFacing) n=-n; vec3 A=cross(pb,n),B=cross(n,pa); float ar=dot(pa,A); ar=abs(ar)<1e-12?1e-12:ar;
      vec3 gu=(A*dx.x+B*dy.x)/ar,gv=(A*dx.y+B*dy.y)/ar,tu=normalize(gu+1e-9),tv=normalize(gv+1e-9); float D=uSk.z; vec2 k=vec2(0.);
      if(dist<70.){ vec3 e=-(v-n*dot(v,n))/max(dot(v,n),.4); k=vec2(dot(gu,e),dot(gv,e))*D;
  #if QL>0
        const int S=QL>1?8:4; float z=0.,z0=0.,g0=0.; for(int i=0;i<=S;i++){ z=float(i)/float(S); float g=1.-textureGrad(uRelief,q+k*z,dx,dy).b-z; if(g<=0.){ z=mix(z0,z,g0/max(g0-g,1e-4)); break; } z0=z; g0=g; } q+=k*z;
  #endif
      }
      vec4 t=textureGrad(uRelief,q,dx,dy),c=textureGrad(uTex,q,dx,dy); vec2 m=t.xy*2.-1.; vec3 N=n; n=normalize(N*sqrt(max(.05,1.-dot(m,m)))+tu*m.x+tv*m.y); b.rgb=c.rgb;
  #if QL>0
      { float up=dot(uSun,N); if(up>.08){ vec3 e=uSun-N*up; vec2 w=vec2(dot(gu,e),dot(gv,e))/max(up,.55)*D*(1.-t.b); float oc=0.; for(int i=1;i<=4;i++){ float z=float(i)*.25; oc=max(oc,textureGrad(uRelief,q+w*z,dx,dy).b-t.b-(1.-t.b)*z); } dip=1.-.7*smoothstep(.02,.22,oc); } } // edges throw their shadow into the hollows
  #endif
      if(uSk.w>.5){ // wet ice: the far side only as a soft glow of colour; bright glints that jump from cut to cut, the sky in it, whiter where one looks along it
        if(!gl_FrontFacing){ vec4 f=textureLod(uTex,vU,5.5); b.rgb=f.rgb*.85; a*=f.a*.6; }
        else { vec3 rr=reflect(-v,n); float ed=pow(1.-clamp(dot(n,v),0.,1.),3.),g1=smoothstep(.90,.975,dot(rr,uSun)),g2=smoothstep(.25,.95,rr.y); b.rgb=mix(b.rgb,vec3(.55,.88,1.),clamp(ed*.5+g2*.16,0.,.7)); b.rgb=mix(b.rgb,vec3(1.),g1*.8); a*=clamp(c.a+ed*.45+g2*.12+g1*.5,0.,1.); } }
      else if(uSk.x>1.1&&uSk.x<1.4){ skg=c.a; pol=armour(b.rgb,n,v,uSk.w,smoothstep(.55,.9,skg)); }
      else if(uSk.x>1.4&&uSk.x<1.6){ skg=c.a; pol=plastic(b.rgb,n,v,uSk.w,smoothstep(.35,.9,skg)); }
      else { skg=c.a; if(uSk.w>.01){ vec3 rr=reflect(-v,n); float w=atan(rr.x,rr.z)*2.+rr.y*2.6; pol=uSk.w*(.34+1.15*smoothstep(-.05,.75,rr.y)+.55*pow(.5+.5*sin(w),6.)-.42*smoothstep(-.25,-.8,rr.y)); } } } // polished: broad soft lights that slide over it as it turns, and catch every edge that leans up
  #endif
  #if CUT
    if(uSk.x<.5&&uSk.w>.01) pol=uSk.w>1.?plastic(b.rgb,n,v,uSk.w-1.,1.):armour(b.rgb,n,v,uSk.w,1.); // above 1: plastic
  #endif
    float ro=clamp(clamp(.82-uMat.x*.95,.16,.85)/max(.3,skg),.1,.95),me=uMetal,sh=0.,own=0.,cav=1.; vec3 alb=lin(b.rgb);
    if(uBlush.z>0.&&id>0&&vL.z<0.){ float q=length((vec2(abs(vL.x),vL.y)-uBlush.xy)/uBlush.zw); alb=mix(alb,lin(vec3(.96,.63,.56)),.68*smoothstep(1.,.3,q)); }
    if(id>0){ vec4 A=uMA[id],B=uMB[id]; vec3 q=vL*A.y,dx=dFdx(q),dy=dFdy(q),g=vec3(0.); vec4 t=vec4(.5); if(A.z+B.z>.16) t=lay(A.x,q,dx,dy,vM,uMC[id].x,g); // what is smooth needs no pattern
  #if CUT && !HAIR
      if(uFur.x>0.&&t.a<uFur.x+.04) discard;
  #endif
      ro=clamp(A.w+(t.a-.5)*.5*(1.-uFur.w),.09,1.); me=max(me,B.x); sh=B.y; own=B.w; float mo=(t.b-.5)*2.*B.z; alb*=max(0.,1.+mo*1.25); cav=clamp(1.+mo*.7,.45,1.1);
  #if QL>1
      if(dist<16.&&uFur.x<=0.&&A.z>.45){ vec3 g2; vec4 t2=lay(A.x,q*4.3+.37,dx*4.3,dy*4.3,vM,uMC[id].x,g2); float k=.45*smoothstep(16.,5.,dist); g+=g2*k; alb*=1.+(t2.b-.5)*B.z*k*1.1; }
  #endif
      n=normalize(n*1.0001+UN(g)*A.z*(uFur.x>0.?.35:1.)); if(uFur.w>.5) alb*=uFur.y<.02?mix(.94,1.06,uFur.x):mix(.72,1.22,uFur.x); }
    float mi=id>0?uMC[id].y:0.; if(mi>.5){ n=normalize(vN); ro=.1; } // like a mirror: no grain at all
    float nv=clamp(dot(n,v),.001,1.),d=dot(n,uSun),sd=dip*mix(shade(normalize(vN+vec3(0.,1e-6,0.))),1.,uMat.w),l=clamp((d+.16)/1.16,0.,1.)*mix(1.,smoothstep(-.1,.25,dot(normalize(vN),uSun)),.7)*sd;
  #if QL>0
    if(uGobo>0.){ vec2 q=(vP.xz-uSun.xz/max(uSun.y,.2)*vP.y)*.0105; float s=textureLod(uMT,vec3(q+vec2(sin(uTime*.31)*.012+uTime*.0015,sin(uTime*.23)*.014),15.),1.).b*.6+textureLod(uMT,vec3(q*.63+vec2(sin(uTime*.47)*.02,uTime*.002),15.),1.).b*.4; l*=mix(1.,smoothstep(.12,.62,s)*1.18,uGobo); }
  #endif
    // shade is a colour of its own, never grey: richer and a little violet, with a warm edge where light turns into shade
    float hemi=n.y*.5+.5,dk=1.-l; { float g=dot(alb,vec3(.3,.55,.15)); alb=max(mix(vec3(g),alb,1.+.16*dk),0.); } float hot=clamp((alb.r-alb.b)/(max(alb.r,max(alb.g,alb.b))+.02)*1.3,0.,1.); // yellow turns to orange in the shade, white to blue: never to grey
    vec3 F0=mix(vec3(.04),alb,me),dif=alb*(1.-me),amb=mix(uAG,uAS,hemi)*mix(vec3(1.),mix(vec3(.87,.96,1.05),vec3(1.10,.93,.80),hot),dk),l3=l*vec3(1.42-.42*l,1.06-.06*l,.9+.1*l);
    vec3 c=dif*(amb*cav+uSunC*l3),h=normalize(v+uSun); float al=max(ro*ro,.012); { vec3 nx=dFdx(n),ny=dFdy(n); al=sqrt(min(1.,al*al+min((dot(nx,nx)+dot(ny,ny))*.55,.3))); ro=max(ro,sqrt(al)*.9); }
    { float nh=clamp(dot(n,h),0.,1.); c+=uSunC*l*min(ggx(nh,al)*.25/max(.15,mix(nv,1.,.35)),14.)*(F0+(1.-F0)*pow(1.-clamp(dot(v,h),0.,1.),5.)); }
    // the room mirrored in the surface: a soft sky, a dim floor and the bright window
    { vec3 r=reflect(-v,n); float w=mix(.12,1.1,ro); vec3 e=mix(uRB,uRT,smoothstep(-w,w,r.y+.05)); float k=clamp(dot(r,uSun),0.,1.); e+=uSunC*(pow(k,mix(90.,3.,sqrt(ro)))*mix(1.5,.25,ro))*mix(.35,1.,sd); vec2 ab=vec2(-1.04,1.04)*(min((1.-ro)*(1.-ro),exp2(-9.28*nv))*(1.-ro)+(.0425-.0275*ro))+vec2(-.572*ro+1.04,.022*ro-.04)*vec2(1.,1.); float fr=pow(1.-nv,5.); vec3 F=F0+(max(vec3(1.-ro),F0)-F0)*fr; c+=e*F*mix(1.,1.9,me)*mix(.95,.3,smoothstep(.15,.75,ro))*cav*mix(.75,1.,sd);
      if(mi>.5&&r.y>.02){ vec2 p=r.xz/(r.y+.22), f=abs(fract(p*.42+vec2(.3,.12))-.5); float b=(1.-smoothstep(.17,.215,f.x))*(1.-smoothstep(.27,.315,f.y))*smoothstep(.012,.03,f.y)*smoothstep(.01,.024,f.x)*(1.-smoothstep(1.6,3.4,length(p))); c+=vec3(1.,.98,.95)*b*mix(.36,.95,fr)*mix(.6,1.,sd); } } // shiny plastic mirrors soft window panes
    for(int i=0;i<NL;i++){ vec4 P=uLP[i]; if(P.w<=0.) continue; vec3 L=P.xyz-vP; float d2=dot(L,L),x=d2/(P.w*P.w); if(x>=1.) continue; float at=(1.-x)*(1.-x)/(1.+d2*12./(P.w*P.w)); L*=inversesqrt(d2+1e-4); float nl=clamp((dot(n,L)+.25)/1.25,0.,1.); vec3 H=normalize(v+L); c+=uLC[i].rgb*at*nl*(dif+min(ggx(clamp(dot(n,H),0.,1.),max(al,.03))*.2,6.)*F0); }
    float rim=pow(1.-nv,3.)*(.4+.6*l); c+=amb*alb*rim*sh*2.4+uAS*rim*uMat.z*(id>0?.06:.16); if(id>0){ float r2=pow(1.-nv,2.4)*(.3+.7*hemi)*uMC[id].z; c+=(alb*.75+.10)*vec3(.66,.76,1.0)*r2*.75; } // sky light catching every rounded edge
    c=max(c+alb*(uAS*1.05+.16)*pol,c*.45);
    vec3 base=lin(b.rgb); float gw=max(b.a,own); c=mix(c,(b.a>=own?base:alb),gw)+base*max(b.a-.6,0.)*1.1; 
  #if CROWD
    c=mix(c,uFlash.rgb,vF.x);
  #else
    c=mix(c,uFlash.rgb,uFlash.a);
  #endif
    float f=smoothstep(uFogR.x,uFogR.y,dist); c=mix(c,uFog,f*(1.-.35*b.a));
  #if QL==0
    c=c/(1.+max(max(max(c.r,c.g),c.b)-.8,0.)*.8); c=pow(max(c,0.),vec3(1./2.2));
  #endif
    if(!(c.r>=0.&&c.g>=0.&&c.b>=0.&&c.r<1e4&&c.g<1e4&&c.b<1e4)) c=lin(vC.rgb)*.6;
  #if SLIM
    c+=c*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*vec3(.0105,.0105,.021); // the slim picture format rounds down: a hair of grain hides its steps
  #endif
    o=vec4(min(c,vec3(60.))*a,a*(1.-uAdd)); }`; // uAdd: pure light, darkens nothing behind it
  // fur, first pass: only which hair is the foremost at every dot, and nothing about its light. The same words as in FS decide where a hair is
  const HFS = `#version 300 es
  #define QL @Q@
  precision highp float; precision highp int; precision highp sampler2DArray;
  in vec3 vL,vM; flat in int vI; uniform vec4 uFur; uniform vec4 uMA[40],uMB[40],uMC[40]; uniform sampler2DArray uMT; out vec4 o;
  ${FS.slice(FS.indexOf('// a texture laid on from the three sides'), FS.indexOf('#if CROWD\n  flat in vec4 vQ'))}
  void main(){ int id=vI; if(id!=int(uFur.z)) discard; vec4 t=vec4(.5),A=uMA[id]; vec3 q=vL*A.y,dx=dFdx(q),dy=dFdy(q),g; if(A.z+uMB[id].z>.16) t=lay(A.x,q,dx,dy,vM,uMC[id].x,g); if(t.a<uFur.x+.04) discard; o=vec4(0.); }`;
  const DVS = `#version 300 es
  layout(location=0) in vec3 aP; uniform mat4 uVP,uM; void main(){ gl_Position=uVP*uM*vec4(aP,1.); }`;
  const CDVS = `#version 300 es
  layout(location=0) in vec3 aP; layout(location=4) in vec4 iP; layout(location=5) in vec4 iQ; uniform mat4 uVP;
  void main(){ vec3 q=iQ.xyz; float w=sqrt(max(0.,1.-dot(q,q))); gl_Position=uVP*vec4(iP.xyz+iP.w*(aP+2.*cross(q,cross(q,aP)+w*aP)),1.); }`;
  const DFS = `#version 300 es
  precision mediump float; void main(){}`;
  const SVS = `#version 300 es
  out vec2 v; void main(){ v=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.; gl_Position=vec4(v,.99999,1.); }`;
  const SFS = `#version 300 es
  precision highp float; in vec2 v; out vec4 o; uniform vec3 uR,uU,uF,uT,uMd,uB,uSun,uSunC; uniform vec2 uTan; uniform float uLin;
  void main(){ vec3 d=normalize(uF+uR*v.x*uTan.x+uU*v.y*uTan.y); float y=d.y;
    vec3 c=y>0.?mix(uMd,uT,pow(clamp(y*1.5,0.,1.),.7)):mix(uMd,uB,pow(clamp(-y*1.8,0.,1.),.75));
    float s=max(dot(d,uSun),0.); c+=uSunC*(.22*pow(s,10.)+.35*pow(s,120.)); c=mix(c,vec3(1.,1.,.94)*(1.+uLin*.8),smoothstep(.9975,.9985,s)); if(uLin>.5){ c=pow(max(c,0.),vec3(2.2)); c+=c*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*vec3(.0105,.0105,.021); } o=vec4(c,1.); }`;
  const PVS = `#version 300 es
  layout(location=0) in vec4 aP; layout(location=1) in vec4 aC; layout(location=2) in vec4 aQ; uniform mat4 uVP; uniform vec3 uR,uU; out vec4 vC; out vec2 vQ; flat out float vK;
  void main(){ float c=cos(aQ.w),s=sin(aQ.w); vec2 q=mat2(c,s,-s,c)*aQ.xy; vQ=aQ.xy; vK=aQ.z; vC=aC; vec3 w=aP.xyz+(uR*q.x+uU*q.y)*aP.w; gl_Position=uVP*vec4(w,1.);
    if(aQ.z<.5&&aP.w>.6){ vec4 n=uVP*vec4(w+cross(uR,uU)*aP.w*.95,1.); if(n.w>1.) gl_Position.z=n.z/n.w*gl_Position.w; } }`; // a halo hangs in front of what is around its lamp, so nothing slices it
  const PFS = `#version 300 es
  precision highp float; in vec4 vC; in vec2 vQ; flat in float vK; out vec4 o; uniform float uLin;
  // a cartoon flame (js/trails.js): round at the foot, licking to a soft tip, bending as it burns. k: how big the inner flame is
  float flame(vec2 q,float t,float k){ q.y+=.95; q/=k; float h=q.y/1.9; if(h<=0.||h>=1.) return 0.; float b=(sin(t*9.+h*4.6)*.2+sin(t*14.3+h*7.9)*.07)*h*h*1.5,w=.62*pow(max(sin(3.14159*pow(h,.6)),0.),.85)*(1.-.12*sin(t*11.+h*9.)); float d=1.-abs(q.x-b)/max(w,.001),f=fwidth(d)+.03; return smoothstep(0.,f,d); }
  void main(){ if(vK>4.5){ float t=vC.r,A=flame(vQ,t,1.),B=flame(vQ,t+.21,.72),D=flame(vQ,t+.4,.43); if(A<.01) discard; float h=clamp(vC.b,0.,1.),e=clamp(-vC.b,0.,1.),m=clamp(vC.g-1.,0.,1.)*(1.-e),h1=smoothstep(.0,.45,h),h2=smoothstep(.3,.75,h),h3=smoothstep(.6,1.,h); // vC.b: above 0 hot and blue, below 0 cooling to red; it turns from the heart outwards, so no colour gets muddy. vC.g above 1: a clearer orange
    vec3 c=mix(mix(mix(mix(mix(vec3(1.,.27,.07),vec3(1.,.42,.04),m),vec3(.8,.03,.06),e),vec3(.2,.61,1.),h1),mix(mix(mix(vec3(1.,.62,.09),vec3(1.,.72,.12),m),vec3(1.,.19,.07),e),vec3(.47,.85,1.),h2),B),mix(mix(vec3(1.,.94,.6),vec3(1.,.52,.14),e),vec3(.94,1.,1.),h3),D)*min(vC.g,1.); if(uLin>.5) c=pow(c,vec3(2.2))*1.55; A*=vC.a; o=vec4(c*A,A); return; }
    float r=length(vQ),a; if(vK<.5) a=smoothstep(1.,.0,r); else if(vK<1.5){ float t=atan(vQ.x,vQ.y),k=.62+.36*cos(t*5.); a=smoothstep(k+.05,k-.05,r); } else if(vK<2.5) a=smoothstep(.12,.06,abs(r-.84)); else if(vK<3.5) a=smoothstep(1.,.9,r); else a=max(abs(vQ.x)*1.7,abs(vQ.y))<.95?1.:0.;
    if(a<.01) discard; a*=vC.a; vec3 c=uLin>.5?pow(vC.rgb,vec3(2.2))*(vK<.5?1.5:1.15):vC.rgb; o=vec4(c*a,a); }`;
  // ---- the picture after the scene is drawn ----
  const QVS = `#version 300 es
  out vec2 v; void main(){ v=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(v*2.-1.,0.,1.); }`;
  // corners and touching things get darker (from the depth picture, at half size)
  const AOFS = `#version 300 es
  precision highp float; in vec2 v; out vec4 o; uniform highp sampler2D uD; uniform vec2 uTan,uNF,uPx;
  float z(vec2 p){ float d=texelFetch(uD,ivec2(p/uPx),0).r*2.-1.; return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-d*(uNF.y-uNF.x)); }
  vec3 P(vec2 p){ p=(floor(clamp(p,uPx,1.-uPx)/uPx+.01)+.5)*uPx; float k=z(p); // the middle of the very pixel that is read, or flat floors get stripes
    return vec3((p*2.-1.)*uTan*k,k); }
  void main(){ vec3 p=P(v); if(p.z>uNF.y*.6){ o=vec4(1.,0.,0.,1.); return; }
    vec3 r=P(v+vec2(uPx.x,0.)),l=P(v-vec2(uPx.x,0.)),u=P(v+vec2(0.,uPx.y)),d=P(v-vec2(0.,uPx.y)); vec3 dx=v.x<3.*uPx.x||(v.x<1.-3.*uPx.x&&abs(r.z-p.z)<abs(l.z-p.z))?r-p:p-l,dy=v.y<3.*uPx.y||(v.y<1.-3.*uPx.y&&abs(u.z-p.z)<abs(d.z-p.z))?u-p:p-d,n=normalize(cross(dy,dx)); if(n.z>0.) n=-n;
    float R=.5+.10*p.z,sr=R/(p.z*uTan.y*2.),j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832,s=0.; 
    for(int i=0;i<9;i++){ float k=(float(i)+.6)/9.,t=j+float(i)*2.4; vec2 q=v+vec2(cos(t)*uTan.y/uTan.x,sin(t))*sr*k; if(q.x<0.||q.y<0.||q.x>1.||q.y>1.) continue; vec3 e=P(q)-p; float dd=dot(e,e),w=max(0.,1.-dd/(R*R*1.6)); s+=w*max(0.,dot(e,n)-.012*p.z)/(sqrt(dd)+.02*p.z); }
    o=vec4(mix(clamp(1.-s/9.*2.6,0.,1.),1.,smoothstep(160.,360.,p.z)),p.z/uNF.y,0.,1.); }`;
  const BLFS = `#version 300 es
  precision highp float; in vec2 v; out vec4 o; uniform sampler2D uA; uniform vec2 uPx;
  void main(){ vec4 c=texture(uA,v); float s=c.r*1.5,w=1.5; for(int y=-1;y<=2;y++)for(int x=-1;x<=2;x++){ vec4 t=texture(uA,v+(vec2(x,y)-.5)*uPx); float k=1./(1.+abs(t.g-c.g)*1800./(1.+c.g*60.)); s+=t.r*k; w+=k; } o=vec4(s/w,c.g,0.,1.); }`;
  const DNFS = `#version 300 es
  precision highp float; in vec2 v; out vec4 o; uniform sampler2D uA; uniform vec2 uPx; uniform float uFirst;
  void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec3 t=texture(uA,v+(vec2(i&1,i>>1)*2.-1.)*uPx).rgb; if(uFirst>.5){ float m=max(max(t.r,t.g),t.b); if(!(t.r>=0.&&t.g>=0.&&t.b>=0.&&m<1e4)){ t=vec3(0.); m=0.; } t=min(t,vec3(12.))*smoothstep(1.45,3.,m); t/=1.+m*.15; } c+=t; } o=vec4(c*.25,1.); }`;
  const UPFS = `#version 300 es
  precision highp float; in vec2 v; out vec4 o; uniform sampler2D uA; uniform vec2 uPx;
  void main(){ vec3 c=texture(uA,v).rgb*4.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ if(x==0&&y==0) continue; c+=texture(uA,v+vec2(x,y)*uPx).rgb*((x==0||y==0)?2.:1.); } o=vec4(c/16.,1.); }`;
  // far things are a little out of focus, like in a photo of a toy room: fine bars and rails far away melt instead of shimmering.
  // Only what is far itself is mixed in, so nothing near gets a halo.
  const FAR = `float zz(float d){ d=d*2.-1.; return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-d*(uNF.y-uNF.x)); } float far(float z){ return smoothstep(50.,175.,z); }`;
  const F1FS = `#version 300 es
  precision highp float; in vec2 v; out vec4 o; uniform sampler2D uA; uniform highp sampler2D uD; uniform vec2 uPx,uNF; ${FAR}
  void main(){ vec3 c=vec3(0.); float w=0.,k=0.; for(int y=0;y<3;y++)for(int x=0;x<3;x++){ vec2 q=v+(vec2(x,y)-1.)*uPx; vec3 t=min(max(texture(uA,q).rgb,0.),vec3(4.)); float f=far(zz(textureLod(uD,q,0.).r)); k+=f; f+=.0005; c+=t*f; w+=f; } o=vec4(c/w,k/9.); }`;
  const F2FS = `#version 300 es
  precision highp float; in vec2 v; out vec4 o; uniform sampler2D uA; uniform vec2 uPx;
  void main(){ vec4 a=texture(uA,v); float w=a.a+.0005; vec3 c=a.rgb*w; for(int i=0;i<12;i++){ float r=i<5?.95:2.05,t=i<5?float(i)*1.2566:float(i-5)*.8976+.4; vec4 s=texture(uA,v+vec2(cos(t),sin(t))*r*uPx); float k=s.a*(i<5?1.:.7); c+=s.rgb*k; w+=k; } o=vec4(c/w,a.a); }`;
  const CFS = `#version 300 es
  precision highp float; in vec2 v; out vec4 o; uniform sampler2D uA,uB,uO,uF; uniform highp sampler2D uD; uniform float uHasO,uHasF; uniform vec2 uPx,uNF; ${FAR}
  void main(){ vec3 c=texture(uA,v).rgb; if(!(c.r>=0.&&c.g>=0.&&c.b>=0.&&c.r<1e4&&c.g<1e4&&c.b<1e4)) c=vec3(.5); float fk=0.; if(uHasF>.5){ float d=min(textureLod(uD,v,0.).r,min(min(textureLod(uD,v+vec2(uPx.x,0.),0.).r,textureLod(uD,v-vec2(uPx.x,0.),0.).r),min(textureLod(uD,v+vec2(0.,uPx.y),0.).r,textureLod(uD,v-vec2(0.,uPx.y),0.).r))); fk=far(zz(d)); c=mix(c,texture(uF,v).rgb,min(fk*1.25,.94)); }
    if(uHasO>.5){ float a=mix(texture(uO,v).r,1.,fk*.55); float m=max(max(c.r,c.g),c.b); float hot=clamp((c.r-c.b)/(m+.02)*1.3,0.,1.); c*=mix(mix(mix(vec3(.40,.46,.66),vec3(.66,.38,.30),hot),vec3(1.),a*(1.3-.3*a)),vec3(1.),smoothstep(1.1,2.2,m)); } c+=texture(uB,v).rgb*.24;
    float m=max(max(c.r,c.g),c.b); if(m>.72){ float k=.72+.28*(1.-exp(-(m-.72)/.42)); c=mix(c*k/m,vec3(k),smoothstep(1.2,6.,m)*.6); }
    c=pow(c,vec3(1./2.2)); float g=dot(c,vec3(.3,.55,.15)); c=mix(vec3(g),c,1.); c=mix(c,c*c*(3.-2.*c),.32); c+=vec3(.008,.004,.022)*(1.-g)*(1.-g); vec2 q=v-.5; c*=1.-dot(q,q)*vec3(.26,.28,.14);
    c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.; o=vec4(c,1.); }`;

  // the picture of a room behind him on the menu (js/back.js): seen from uC, on a surface of the shape of the room; his shadow falls on it
  const BVS = `#version 300 es
  layout(location=0) in vec3 aP; uniform mat4 uVP,uS; out vec3 vP; out vec4 vS; void main(){ vP=aP; vS=uS*vec4(aP,1.); gl_Position=uVP*vec4(aP,1.); }`;
  const BFS = `#version 300 es
  precision highp float; precision highp sampler2DShadow; in vec3 vP; in vec4 vS; out vec4 o; uniform sampler2D uA; uniform sampler2DShadow uShadow; uniform vec3 uC,uShade; uniform vec4 uR; uniform float uK,uLin;
  void main(){ vec3 d=vP-uC; float a=atan(d.x,-d.z)-2.6; a=mod(a+3.14159265,6.2831853)-3.14159265; float e=atan(d.y,length(d.xz)); vec3 t=texture(uA,vec2(a/uR.x*.5+.5,(uR.z-e)/(uR.z-uR.y))).rgb;
    vec3 c=mix(pow(t/.86,vec3(2.2)),1.-1.3*log(max(1.-(t-.86)/.14,.012)),step(.86,t)); // back to light, as tools/backdrop.js packed it
    vec3 p=vS.xyz*.5+.5; vec2 m=abs(p.xy-.5); if(uShade.x<1.&&max(m.x,m.y)<.49&&p.z<1.){ float s=0.; for(int y=0;y<3;y++)for(int x=0;x<3;x++) s+=texture(uShadow,vec3(p.xy+(vec2(x,y)-1.)*(1.5/2048.),p.z)); c*=mix(uShade,vec3(1.),s/9.); }
    if(uLin<.5){ c=c/(1.+max(max(max(c.r,c.g),c.b)-.8,0.)*.8); c=pow(max(c,0.),vec3(1./2.2)); } else c+=c*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*vec3(.0105,.0105,.021); o=vec4(c,uK); }`;
  // material number or glow, squeezed into one byte: 1..127 material, 128..255 glow
  const enc4 = (v) => (v < 0 ? Math.min(127, Math.round(-v)) : 128 + Math.round(Math.min(1, v) * 127)); MC.enc4 = enc4;
  const toLin = (c) => c.map((x) => Math.pow(Math.max(0, x), 2.2));
  MC.quality = MC.quality ?? 2;

  class Renderer {
    constructor(canvas, small) {
      const gl = (this.gl = canvas.getContext('webgl2', { antialias: MC.quality === 0, alpha: false, powerPreference: 'high-performance' }));
      if (!gl) throw new Error('webgl2-unavailable');
      this.canvas = canvas; this.scale = 1; this.maxDpr = 2; this.queue = []; this.sprites = []; this.glows = []; this.fade = 1; this.ease = new Map();
      this.prog = (v, f) => { // handed to the driver now, checked at first use: so it can work on several side by side
        const p = gl.createProgram(), sh = [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].map(([t, s]) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); return h; }); gl.linkProgram(p); (this.links = this.links || []).push(p); let u = null;
        return { p, get u() {
          if (u) return u; if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(sh.map((h) => gl.getShaderInfoLog(h)).join(' ') || gl.getProgramInfoLog(p));
          u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; for (let i = 0; i < n; i++) { const k = gl.getActiveUniform(p, i).name; u[k.replace('[0]', '')] = gl.getUniformLocation(p, k); } for (const h of sh) gl.deleteShader(h); return u;
        } };
      };
      const prog = this.prog; this.mains = {}; this.depth = prog(DVS, DFS); this.sky = prog(SVS, SFS); this.part = prog(PVS, PFS); this.emptyVao = gl.createVertexArray();
      this.slim = !!gl.getExtension('EXT_color_buffer_float'); this.hdr = this.slim || !!gl.getExtension('EXT_color_buffer_half_float'); this.many = gl.getExtension('WEBGL_multi_draw'); gl.getExtension('OES_texture_float_linear');
      this.setQuality(MC.quality);
      this.mats = MC.paintMaterials ? MC.paintMaterials(gl, prog, this.q > 0 && !small ? 512 : 256) : null;
      // shadow map
      this.SH = 2048; this.shTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.shTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, this.SH, this.SH, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      this.shFbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.shFbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shTex, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
      this.shadows = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      this.still = new Map(); this.stillSun = null; this.stage = this.show = null; this.due = []; this.made = []; // stage: the place that is being built; show: the place that is on
      this.white = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.white); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
      // sprites
      this.rs = new Int32Array(4096); this.rc = new Int32Array(4096); this.rn = 0; this.hit = [0, 0, 0]; this.lp = new Float32Array(16); this.pick = new Int32Array(8192);
      this.pVao = gl.createVertexArray(); this.pBuf = gl.createBuffer(); gl.bindVertexArray(this.pVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.pBuf);
      for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16); }
      gl.bindVertexArray(null); this.t0 = performance.now(); this.resize();
    }
    // 0 quick: straight to the screen; 1 good: glow; 2 best: darker corners, fine detail, fur
    // c: 0 plain, 1 with pictures, fur and eyes, 2 crowds (made when the first one is needed)
    // has the driver finished with all shaders? Asking for one before that stops the whole page until it has
    compiled() { const gl = this.gl, x = gl.getExtension('KHR_parallel_shader_compile'); if (x) this.links = this.links.filter((p) => !gl.getProgramParameter(p, x.COMPLETION_STATUS_KHR)); else this.links = []; return !this.links.length; }
    // 3 the light on fur, 4 which hair is in front (js: end())
    build(q, c) { const W = c === 2 ? 1 : 0, C = c === 1 || c > 2 ? 1 : 0, V = VS.replaceAll('@C@', C).replace('@W@', W); return this.prog(V, c === 4 ? HFS.replace('@Q@', q) : FS.replace('@H@', c === 3 ? 1 : 0).replace('@Q@', q).replace('@C@', C).replace('@W@', W).replace('@S@', q > 0 && this.slim ? 1 : 0)); }
    setQuality(q) {
      if (!this.hdr) q = 0; this.q = q;
      if (!this.mains[q]) { this.mains[q] = [0, 1].map((c) => this.build(q, c)); if (q > 1 && MC.closeUp) for (const c of [3, 4]) this.mains[q][c] = this.build(q, c); }
      this.main = this.mains[q]; if (this.depthC && !this.main[2]) this.main[2] = this.build(q, 2); if (q > 0 && !this.post) { const p = this.prog; this.post = { ao: p(QVS, AOFS), bl: p(QVS, BLFS), dn: p(QVS, DNFS), up: p(QVS, UPFS), co: p(QVS, CFS), f1: p(QVS, F1FS), f2: p(QVS, F2FS) }; }
      if (q === 0) this.drop();
    }
    drop() { const gl = this.gl, T = this.tg; if (!T) return; for (const f of T.fbos) gl.deleteFramebuffer(f); for (const t of T.texs) gl.deleteTexture(t); for (const r of T.rbs) gl.deleteRenderbuffer(r); this.tg = null; }
    targets(w, h) {
      const gl = this.gl; if (this.tg && this.tg.w === w && this.tg.h === h) return this.tg; this.drop(); const T = (this.tg = { w, h, fbos: [], texs: [], rbs: [], bloom: [] });
      const tex = (w, h, i, f, t, lin) => { const x = gl.createTexture(); T.texs.push(x); gl.bindTexture(gl.TEXTURE_2D, x); gl.texImage2D(gl.TEXTURE_2D, 0, i, w, h, 0, f, t, null); const m = lin ? gl.LINEAR : gl.NEAREST; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, m); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, m); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return x; };
      const fbo = (...at) => { const f = gl.createFramebuffer(); T.fbos.push(f); gl.bindFramebuffer(gl.FRAMEBUFFER, f); for (const [a, x, rb] of at) rb ? gl.framebufferRenderbuffer(gl.FRAMEBUFFER, a, gl.RENDERBUFFER, x) : gl.framebufferTexture2D(gl.FRAMEBUFFER, a, gl.TEXTURE_2D, x, 0); return f; };
      const CA = gl.COLOR_ATTACHMENT0, DA = gl.DEPTH_ATTACHMENT, col = (w, h) => tex(w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, true), RGB = this.slim ? gl.R11F_G11F_B10F : gl.RGBA16F, rgb = (w, h) => (this.slim ? tex(w, h, RGB, gl.RGB, gl.UNSIGNED_INT_10F_11F_11F_REV, true) : col(w, h)); gl.activeTexture(gl.TEXTURE1);
      const n = Math.min(4, Math.max(0, ...(gl.getInternalformatParameter(gl.RENDERBUFFER, RGB, gl.SAMPLES) || [0]))), rb = (f) => { const r = gl.createRenderbuffer(); T.rbs.push(r); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, f, w, h); return r; };
      T.color = rgb(w, h); T.depth = tex(w, h, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, false); T.flat = fbo([CA, T.color], [DA, T.depth]); T.ms = n > 1 ? fbo([CA, rb(RGB), 1], [DA, rb(gl.DEPTH_COMPONENT24), 1]) : null;
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); this.hdr = false; this.setQuality(0); return null; }
      const hw = Math.max(1, w >> 1), hh = Math.max(1, h >> 1); T.far = [0, 1].map(() => { const t = col(hw, hh); return { t, f: fbo([CA, t]), w: hw, h: hh }; }); T.ao = [0, 1].map(() => { const t = this.slim ? tex(hw, hh, gl.RG16F, gl.RG, gl.HALF_FLOAT, true) : col(hw, hh); return { t, f: fbo([CA, t]), w: hw, h: hh }; });
      for (let i = 0, x = hw, y = hh; i < 5 && x > 8 && y > 8; i++) { const t = rgb(x, y); T.bloom.push({ t, f: fbo([CA, t]), w: x, h: y }); x >>= 1; y >>= 1; } gl.bindFramebuffer(gl.FRAMEBUFFER, null); return T;
    }
    resize() {
      const c = this.canvas, d = Math.min(globalThis.devicePixelRatio || 1, this.maxDpr) * this.scale, w = Math.max(1, Math.round(c.clientWidth * d)), h = Math.max(1, Math.round(c.clientHeight * d));
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    }
    // upload a geometry; keep the handle and pass it to draw(). raw: leave the shape as it is (g.i: its own index list)
    mesh(g, uv, tex, raw) { if (g.ready) return this.fill(this.blank(), g.ready); /* packed already, by js/forge.js */ if (g.uv && !uv) { const m = this.plain(g, g.uv, null); m.skin = g.skin || null; return m; } if (uv || raw) return this.plain(g, uv, tex); const m = this.blank(); this.fill(m, MC.pack(g, this.q > 0)); return m; }
    blank() { return this.mine({ vao: null, n: 0, bufs: [], tex: null, L: null, ctr: [0, 0, 0], ext: [0, 0, 0], rad: 0 }); }
    mine(m) { if (this.stage) { m.place = this.stage; this.made.push(m); } return m; } // made: what belongs to the place being built, in case it is given up
    // the same, but got ready in a worker and uploaded bit by bit: call pump() every frame until it says 0, or settle() to have it all now. Not drawn before that
    later(g) { const m = this.blank(), round = this.q > 0; if (!g.p.length) return m; m.wait = g; m.round = round; this.due.push(m); if (!MC.packer.ask(g, round, (r) => { if (r) m.got = r; else m.wait && (m.got = MC.pack(m.wait, round)); })) m.got = MC.pack(g, round); return m; }
    pump(bytes = 1.5e6, place) { this.due = this.due.filter((m) => { if (m.dead) return false; if (!m.got || bytes <= 0 || (place !== undefined && m.place !== place)) return true; bytes -= m.got.pos.byteLength + m.got.att.byteLength + m.got.idx.byteLength; this.fill(m, m.got); return false; }); return this.due.filter((m) => place === undefined || m.place === place).length; }
    settle(place) { this.due = this.due.filter((m) => { if (m.dead) return false; if (place !== undefined && m.place !== place) return true; this.fill(m, m.got || MC.pack(m.wait, m.round)); return false; }); }
    scrap(place) { for (const m of this.made) if (m.place === place && !m.dead) this.free(m); this.due = this.due.filter((m) => !m.dead); } // a place that was given up half way
    fill(m, k) {
      const gl = this.gl, buf = (t, d) => { const b = gl.createBuffer(); m.bufs.push(b); gl.bindBuffer(t, b); gl.bufferData(t, d, gl.STATIC_DRAW); }; m.wait = m.got = null; m.vao = gl.createVertexArray(); gl.bindVertexArray(m.vao);
      buf(gl.ARRAY_BUFFER, k.pos); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); buf(gl.ARRAY_BUFFER, k.att); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.INT_2_10_10_10_REV, true, 8, 0); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 8, 4); buf(gl.ELEMENT_ARRAY_BUFFER, k.idx); gl.bindVertexArray(null);
      const a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9], B = k.box; for (let i = 0; i < B.length; i += 6) for (let q = 0; q < 3; q++) { a[q] = Math.min(a[q], B[i + q]); b[q] = Math.max(b[q], B[i + 3 + q]); }
      m.n = k.n; m.ctr = V.mul(V.add(a, b), 0.5); m.ext = V.sub(b, m.ctr); m.rad = V.len(m.ext); m.big = k.idx.BYTES_PER_ELEMENT === 4; m.L = { k: B.length / 6, at: k.at, num: k.num, box: B, d: new Float32Array(B.length / 6) }; return m;
    }
    plain(g, uv, tex) {
      const gl = this.gl, n = g.p.length / 3, vao = gl.createVertexArray(), bufs = []; gl.bindVertexArray(vao);
      const put = (loc, data, size, type, norm) => { const b = gl.createBuffer(); bufs.push(b); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, type, norm, 0, 0); };
      put(0, new Float32Array(g.p), 3, gl.FLOAT, false); put(1, new Float32Array(g.n), 3, gl.FLOAT, false);
      const c = new Uint8Array(g.c.length); for (let i = 0; i < c.length; i++) c[i] = i % 4 === 3 ? enc4(g.c[i]) : Math.max(0, Math.min(255, Math.round(g.c[i] * 255))); put(2, c, 4, gl.UNSIGNED_BYTE, true);
      if (uv) put(3, new Float32Array(uv), 2, gl.FLOAT, false); if (g.dv) put(7, new Float32Array(g.dv), 2, gl.FLOAT, false); if (g.i) { const b = gl.createBuffer(); bufs.push(b); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, g.i, gl.STATIC_DRAW); }
      gl.bindVertexArray(null);
      let a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (let i = 0; i < g.p.length; i += 3) for (let k = 0; k < 3; k++) { const q = g.p[i + k]; if (q < a[k]) a[k] = q; if (q > b[k]) b[k] = q; }
      const ctr = V.mul(V.add(a, b), 0.5); return this.mine({ vao, n: g.i ? g.i.length : n, soup: !g.i, bufs, tex: tex || null, L: null, ctr, ext: V.sub(b, ctr), rad: V.len(V.sub(b, ctr)) });
    }
    // A crowd: many things of one shape, drawn all in one go, each in its own place, turn and colour. g: the shape, 900 triangles at most, painted white (its colours are multiplied with
    // each one's own). Every frame: c.count = 0, c.put(...) for each of them, then draw(c, null, opts) once. relief: a picture from relief() for its flat top
    crowd(g, relief = null) {
      const gl = this.gl; this.depthC = this.depthC || this.prog(CDVS, DFS); this.main[2] = this.main[2] || this.build(this.q, 2);
      const m = this.fill(this.blank(), MC.pack(g, false)); if (m.L.k !== 1) throw new Error('crowd: the shape is too big'); const b = gl.createBuffer(); m.bufs.push(b); gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); for (const i of [4, 5, 6]) { gl.enableVertexAttribArray(i); gl.vertexAttribDivisor(i, 1); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, (i - 4) * 16); } gl.bindVertexArray(null);
      Object.assign(m, { crowd: true, ib: b, each: m.L.num[0], from: m.L.at[0], L: null, relief, reach: V.len(m.ctr) + m.rad, count: 0, data: new Float32Array(13 * 64), out: new Float32Array(12 * 64), order: [] });
      // place, size, turn (x, y, z of a quaternion whose w is not negative), flash, colour, how solid, does it throw a shadow
      m.put = (x, y, z, s, qx, qy, qz, fl, r, g, b, a = 1, cast = true) => { let o = m.count++ * 13, d = m.data; if (o >= d.length) { m.data = new Float32Array(d.length * 2); m.data.set(d); m.out = new Float32Array(m.data.length / 13 * 12); d = m.data; } d[o++] = x; d[o++] = y; d[o++] = z; d[o++] = s; d[o++] = qx; d[o++] = qy; d[o++] = qz; d[o++] = fl; d[o++] = r; d[o++] = g; d[o++] = b; d[o++] = a; d[o] = cast ? 1 : 0; };
      return m;
    }
    // which of them are in the picture: solid ones from near to far, then the see-through ones from far to near. hit: [how many solid, how many see-through, distance of the nearest]
    muster(m, pl, eye, shadow) {
      const d = m.data, L = m.order, far = (o) => Math.hypot(d[o] - eye[0], d[o + 1] - eye[1], d[o + 2] - eye[2]); L.length = 0; let solid = 0, late = 0;
      for (let i = 0; i < m.count; i++) { const o = i * 13, a = d[o + 11], r = m.reach * d[o + 3]; if (a <= 0.01 || (shadow && (a < 0.6 || !d[o + 12]))) continue; let k = 0; while (k < 16 && pl[k] * d[o] + pl[k + 1] * d[o + 1] + pl[k + 2] * d[o + 2] + pl[k + 3] >= -r) k += 4; if (k < 16) continue; if (a < 1 && !shadow) { late++; L.push([1e6 - far(o), o]); } else { solid++; L.push([shadow ? 0 : far(o), o]); } }
      if (!L.length) return false; if (!shadow) L.sort((a, b) => a[0] - b[0]); const u = m.out; let w = 0; for (const [, o] of L) for (let k = 0; k < 12; k++) u[w++] = d[o + k];
      const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, m.ib); gl.bufferData(gl.ARRAY_BUFFER, u.subarray(0, w), gl.DYNAMIC_DRAW); if (late) m.ctr = Array.from(u.subarray(w - 12, w - 9)); this.hit[0] = solid; this.hit[1] = late; this.hit[2] = L[0][0]; return true;
    }
    // The detail of a flat top as a picture, for crowd(): at(x, z) => [how deep, how dark 0..1] for x and z from -half to half. It is lit, casts small shadows and is really deep when seen from the side
    relief(half, at, N = 512) {
      const gl = this.gl, H = new Float32Array(N * N), K = new Float32Array(N * N), px = new Uint8Array(N * N * 4), st = (2 * half) / N; let D = 0.01; for (let j = 0, i = 0; j < N; j++) for (let k = 0; k < N; k++, i++) { const q = at((k + 0.5) * st - half, (j + 0.5) * st - half); H[i] = q[0]; K[i] = q[1]; if (q[0] > D) D = q[0]; }
      for (let j = 0, i = 0; j < N; j++) for (let k = 0; k < N; k++, i++) { const a = (H[k < N - 1 ? i + 1 : i] - H[k ? i - 1 : i]) / (2 * st), b = (H[j < N - 1 ? i + N : i] - H[j ? i - N : i]) / (2 * st), l = 127.5 / Math.hypot(a, b, 1); px[i * 4] = Math.round(a * l + 127.5); px[i * 4 + 1] = Math.round(b * l + 127.5); px[i * 4 + 2] = Math.round((255 * H[i]) / D); px[i * 4 + 3] = Math.round(255 * K[i]); }
      const tex = gl.createTexture(), an = gl.getExtension('EXT_texture_filter_anisotropic'); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4);
      return { tex, k: [1 / (2 * half), D, Math.log2(N), 0] };
    }
    // The coat of a character (js/npc-kit.js, coat()): two pictures worked out there. colour: rgb and how polished; lean: which way the surface leans. They run on round it from left to right
    coat({ W, H, colour, lean, k = [1, 0, 0, 0] }) { const gl = this.gl, an = gl.getExtension('EXT_texture_filter_anisotropic'), pic = (px) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4); return t; }; return { tex: pic(colour), rel: pic(lean), k, free() { gl.deleteTexture(this.tex); gl.deleteTexture(this.rel); } }; }
    // The skin of a simple shape (js/skins.js): two pictures, painted once by the graphics chip itself from a few lines of shader. tex: colour, and shine or see-through; rel: which way it leans, how deep, how far out.
    // a moving picture on such a coat (the little screen of a toy): put another canvas there
    repaint(pic, canvas) { const gl = this.gl; gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, pic.tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, canvas); gl.generateMipmap(gl.TEXTURE_2D); }
    // skinSoon: hand the lines to the driver now; skinReady: has it read them? skin: the pictures (at most three wheels' at a time are kept, they are painted again in no time)
    skinSoon(S) { this.baker = this.baker || new Map(); if (!this.baker.has(S.id)) this.baker.set(S.id, this.prog(MC.SKIN_VS, MC.skinShader(S))); return this.baker.get(S.id); }
    skinReady(S) { if (S.pic && !S.pic.get()) { let done = this.asked?.get(S); if (done === undefined) { (this.asked = this.asked || new Map()).set(S, false); S.pic.start().then(() => this.asked.set(S, true)); } if (!done) return false; } const x = this.gl.getExtension('KHR_parallel_shader_compile'), P = this.skinSoon(S); return !x || this.gl.getProgramParameter(P.p, x.COMPLETION_STATUS_KHR); }
    skin(S) {
      const gl = this.gl, all = (this.skins = this.skins || new Map()); let b = all.get(S.id); if (b && b.wait && S.pic.get()) { gl.deleteTexture(b.tex); gl.deleteTexture(b.rel); all.delete(S.id); b = null; } if (b) { if (b.at !== this.frame) { b.at = this.frame; all.delete(S.id); all.set(S.id, b); } return b; }
      const k2 = this.q > 0 ? 1 : 0.5, [NX, NY] = (S.size || [1024, 1024]).map((x) => x * k2), P = this.skinSoon(S), u = P.u, old = gl.getParameter(gl.FRAMEBUFFER_BINDING), vp = gl.getParameter(gl.VIEWPORT), on = [gl.DEPTH_TEST, gl.BLEND, gl.CULL_FACE, gl.POLYGON_OFFSET_FILL].filter((x) => gl.isEnabled(x)), an = gl.getExtension('EXT_texture_filter_anisotropic'), fb = gl.createFramebuffer(), was = gl.getParameter(gl.CURRENT_PROGRAM), mask = gl.getParameter(gl.COLOR_WRITEMASK); gl.colorMask(true, true, true, true);
      const blank = () => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(NX, NY))) + 1, gl.RGBA8, NX, NY); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4); return t; };
      b = { tex: blank(), rel: blank(), k: [1 + (S.soft || 0), S.lift || 0, S.deep, S.ice ? 1 : S.polish || 0], at: this.frame, wait: !!S.pic && !S.pic.get() }; if (b.wait) S.pic.start();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, b.tex, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, b.rel, 0); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
      for (const x of on) gl.disable(x); gl.viewport(0, 0, NX, NY); gl.useProgram(P.p); gl.uniform2fv(u.uPr, S.prof.flat()); gl.uniform4f(u.uW, S.W, S.half, S.disc, NX); gl.uniform2f(u.uPx, NX, NY); let ink = null; const pic = S.pic && S.pic.get(); if (u.uInk) { gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, this.white); gl.uniform1i(u.uInk, 4); }
      if (pic) { ink = gl.createTexture(); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, ink); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pic); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D); }
      gl.bindVertexArray(this.emptyVao); gl.drawArrays(gl.TRIANGLES, 0, 3); if (ink) gl.deleteTexture(ink); gl.activeTexture(gl.TEXTURE4); for (const t of [b.tex, b.rel]) { gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, old); gl.deleteFramebuffer(fb); gl.viewport(...vp); for (const x of on) gl.enable(x); gl.bindVertexArray(null); gl.useProgram(gl.isProgram(was) ? was : null); gl.colorMask(...mask);
      all.set(S.id, b); for (const [k, q] of all) { if (all.size <= 3) break; gl.deleteTexture(q.tex); gl.deleteTexture(q.rel); all.delete(k); } return b;
    }
    // Which leaves of a mesh are in the picture, and how round do they have to be? Notes them down in rs (byte offsets) and rc (counts), nearest first,
    // and leaves [from, how many, distance of the nearest] in this.hit. pl: four planes that look inwards; px: how many pixels one unit fills at distance 1 (flat: at any distance)
    look(mesh, m, pl, eye, px, flat) {
      const L = mesh.L, hit = this.hit; hit[0] = this.rn; hit[1] = 0; if (!mesh.vao || !mesh.n) return false;
      const m0 = m[0], m1 = m[1], m2 = m[2], m4 = m[4], m5 = m[5], m6 = m[6], m8 = m[8], m9 = m[9], m10 = m[10], tx = m[12], ty = m[13], tz = m[14], c = mesh.ctr, sx = m0 * m0 + m1 * m1 + m2 * m2, sy = m4 * m4 + m5 * m5 + m6 * m6, sz = m8 * m8 + m9 * m9 + m10 * m10, s = Math.sqrt(Math.max(sx, sy, sz)), r = mesh.rad * s, X = m0 * c[0] + m4 * c[1] + m8 * c[2] + tx, Y = m1 * c[0] + m5 * c[1] + m9 * c[2] + ty, Z = m2 * c[0] + m6 * c[1] + m10 * c[2] + tz;
      let part = false; for (let i = 0; i < 16; i += 4) { const d = pl[i] * X + pl[i + 1] * Y + pl[i + 2] * Z + pl[i + 3]; if (d < -r) return false; if (d < r) part = true; } hit[2] = Math.hypot(X - eye[0], Y - eye[1], Z - eye[2]) - r; if (!L) { hit[1] = 1; return true; }
      // planes and eye as the mesh sees them
      const q = this.lp; for (let i = 0; i < 16; i += 4) { const a = pl[i], b = pl[i + 1], e = pl[i + 2]; q[i] = a * m0 + b * m1 + e * m2; q[i + 1] = a * m4 + b * m5 + e * m6; q[i + 2] = a * m8 + b * m9 + e * m10; q[i + 3] = a * tx + b * ty + e * tz + pl[i + 3]; }
      const dx = eye[0] - tx, dy = eye[1] - ty, dz = eye[2] - tz, ex = (dx * m0 + dy * m1 + dz * m2) / sx, ey = (dx * m4 + dy * m5 + dz * m6) / sy, ez = (dx * m8 + dy * m9 + dz * m10) / sz, B = L.box, D = L.d, size = mesh.big ? 4 : 2, pick = this.pick; let n = 0;
      if (this.rn + L.k > this.rs.length) { const a = new Int32Array((this.rn + L.k) * 2), b = new Int32Array(a.length); a.set(this.rs); b.set(this.rc); this.rs = a; this.rc = b; }
      for (let l = 0; l < L.k; l++) {
        const o = l * 6, x0 = B[o], y0 = B[o + 1], z0 = B[o + 2], x1 = B[o + 3], y1 = B[o + 4], z1 = B[o + 5]; if (part) { let out = false; for (let i = 0; i < 16; i += 4) { const a = q[i], b = q[i + 1], e = q[i + 2]; if (a * (a > 0 ? x1 : x0) + b * (b > 0 ? y1 : y0) + e * (e > 0 ? z1 : z0) + q[i + 3] < 0) { out = true; break; } } if (out) continue; }
        const ax = ex < x0 ? x0 - ex : ex > x1 ? ex - x1 : 0, ay = ey < y0 ? y0 - ey : ey > y1 ? ey - y1 : 0, az = ez < z0 ? z0 - ez : ez > z1 ? ez - z1 : 0; D[l] = Math.sqrt(ax * ax + ay * ay + az * az); pick[n++] = l;
      }
      if (!n) return false; if (n > 1) { if (this.many && !flat) { for (let i = 1; i < n; i++) { const v = pick[i], d = D[v]; let j = i - 1; while (j >= 0 && D[pick[j]] > d) { pick[j + 1] = pick[j]; j--; } pick[j + 1] = v; } hit[2] = D[pick[0]] * s; } }
      let k = this.rn, end = -1; const rs = this.rs, rc = this.rc; for (let i = 0; i < n; i++) { const l = pick[i], d = D[l], fine = flat ? 0.6 / px : (0.6 * d * (1 + Math.max(0, Math.min(1, (d - 50) / 125)) * 1.6)) / px /* what nobody can see there; far things are a little out of focus */, j = l * 3 + (fine > MC.GRADE[2] ? 2 : fine > MC.GRADE[1] ? 1 : 0), a = L.at[j], w = L.num[j]; if (a === end) rc[k - 1] += w; else { rs[k] = a * size; rc[k++] = w; } end = a + w; }
      hit[1] = k - this.rn; this.rn = k; return true;
    }
    // draw what look() has noted down
    go(mesh, from, n) {
      const gl = this.gl; gl.bindVertexArray(mesh.vao); if (mesh.crowd) { gl.bindBuffer(gl.ARRAY_BUFFER, mesh.ib); for (let i = 0; i < 3; i++) gl.vertexAttribPointer(4 + i, 4, gl.FLOAT, false, 48, from * 48 + i * 16); gl.drawElementsInstanced(gl.TRIANGLES, mesh.each, mesh.big ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, mesh.from * (mesh.big ? 4 : 2), n); return; }
      if (!mesh.L) { if (mesh.soup) gl.drawArrays(gl.TRIANGLES, 0, mesh.n); else gl.drawElements(gl.TRIANGLES, mesh.n, gl.UNSIGNED_SHORT, 0); return; } const T = mesh.big ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
      if (n > 1 && this.many) this.many.multiDrawElementsWEBGL(gl.TRIANGLES, this.rc, from, T, this.rs, from, n); else for (let i = from; i < from + n; i++) gl.drawElements(gl.TRIANGLES, this.rc[i], T, this.rs[i]);
    }
    // left, right, bottom, top of a view, looking inwards
    planes(vp) { const o = new Float32Array(16); for (let i = 0; i < 4; i++) { const k = i >> 1, g = i & 1 ? -1 : 1, a = vp[3] + g * vp[k], b = vp[7] + g * vp[4 + k], c = vp[11] + g * vp[8 + k], l = Math.hypot(a, b, c) || 1; o[i * 4] = a / l; o[i * 4 + 1] = b / l; o[i * 4 + 2] = c / l; o[i * 4 + 3] = (vp[15] + g * vp[12 + k]) / l; } return o; }
    // something that never moves: its shadow is drawn once into the picture of the whole room. m: where it stands
    stay(mesh, m) { if (this.shadows) { this.still.set(mesh, m || ID); mesh.still = true; if (this.on(mesh)) this.stillSun = null; } return mesh; }
    on(mesh) { return !mesh.place || mesh.place === this.show; } // several places can be kept ready: only the one that is on casts shadows
    turnTo(place) { if (place !== this.show) { this.show = place; this.stillSun = null; } }
    stillMap(sun) {
      const gl = this.gl, still = [...this.still].filter(([q]) => q.vao && this.on(q)); if (!still.length) return null; if (this.stillSun && V.len(V.sub(this.stillSun, sun)) < 0.004) return this.S2; const N = 4096;
      if (!this.stTex) { this.stTex = gl.createTexture(); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.stTex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT16, N, N); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v); this.stFbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.stFbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.stTex, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { for (const [q] of this.still) q.still = false; this.still.clear(); return null; } }
      const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const [q, m] of still) { const c = M.pt(m, ...q.ctr); for (let k = 0; k < 3; k++) { const e = q.ext ? q.ext[k] : q.rad; lo[k] = Math.min(lo[k], c[k] - e); hi[k] = Math.max(hi[k], c[k] + e); } }
      for (let k = 0; k < 3; k++) { lo[k] = Math.max(lo[k], -170); hi[k] = Math.min(hi[k], 170); } const c = V.mul(V.add(lo, hi), 0.5), h = V.mul(V.sub(hi, lo), 0.5), sv = M.look(V.add(c, V.mul(sun, 260)), c, Math.abs(sun[1]) > 0.98 ? [0, 0, 1] : [0, 1, 0]), ex = [0, 1].map((k) => Math.abs(sv[k]) * h[0] + Math.abs(sv[4 + k]) * h[1] + Math.abs(sv[8 + k]) * h[2] + 1), S = M.mul2(M.ortho(ex[0] * 2, ex[1] * 2, 1, 520), sv);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.stFbo); gl.viewport(0, 0, N, N); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2);
      gl.useProgram(this.depth.p); gl.uniformMatrix4fv(this.depth.u.uVP, false, S); { const pl = new Float32Array(16); for (let i = 3; i < 16; i += 4) pl[i] = 1e9; for (const [q, m] of still) { this.rn = 0; if (!this.look(q, m, pl, c, N / (2 * Math.max(...ex)), true)) continue; gl.uniformMatrix4fv(this.depth.u.uM, false, m); this.go(q, this.hit[0], this.hit[1]); } this.rn = 0; } gl.disable(gl.POLYGON_OFFSET_FILL); this.stillSun = sun.slice(); return (this.S2 = S);
    }
    free(m) { if (this.still.delete(m) && this.on(m)) this.stillSun = null; m.dead = true; m.wait = m.got = null; const gl = this.gl; if (m.vao) gl.deleteVertexArray(m.vao); m.vao = null; m.bufs.forEach((b) => gl.deleteBuffer(b)); if (m.tex) gl.deleteTexture(m.tex); if (m.relief) gl.deleteTexture(m.relief.tex); }
    // a flat picture w x h world units in the XY plane, readable from +Z, made from a 2D canvas (transparent pixels allowed)
    sign(cv, w, h) {
      const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const x = w / 2, y = h / 2;
      return this.mesh(G.quad([-x, -y, 0], [x, -y, 0], [x, y, 0], [-x, y, 0], '#ffffff'), [0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], t);
    }
    // cam: { eye, at, up?, fov (vertical, radians), near?, far?, focus (point the shadow map centres on) }
    begin(cam, env) {
      this.cam = cam; this.env = env; this.queue.length = 0; this.sprites.length = 0; this.glows.length = 0; this.fade = 1; this.scene = null; this.resize();
      const asp = this.canvas.width / this.canvas.height; this.view = M.look(cam.eye, cam.at, cam.up); this.proj = M.persp(cam.fov, asp, cam.near || 0.2, cam.far || 420); this.vp = M.mul2(this.proj, this.view);
      const t = Math.tan(cam.fov / 2); this.tan = [t * asp, t]; const v = this.view; this.right = [v[0], v[4], v[8]]; this.up = [v[1], v[5], v[9]]; this.fwd = [-v[2], -v[6], -v[10]];
    }
    // opts: flash 0..1 (towards white), flashColor, alpha, gloss (0..1), shine (exponent), rim (0..1), cast, noShadow, mat (material number for parts without one), metal 0..1, fur: { mat, len, n }
    // this.fade (0..1) applies to everything drawn until it is set back to 1: things far away melt in instead of popping up
    draw(mesh, m, opts) { if (this.fade > 0.01) this.queue.push([mesh, this.pre ? M.mul(this.pre, m || ID) : m || ID, opts || NONE, this.fade]); }
    // a lamp for this frame: reaches `range`; only the six that matter most near the middle of the picture are lit
    light(x, y, z, range, color, power = 1, flicker = 1) { this.glows.push([x, y, z, range, col(color), power, flicker]); } // flicker only changes the brightness, never which lamps are chosen
    // shape: 0 soft dot, 1 star, 2 ring, 3 solid circle, 4 confetti slip
    sprite(x, y, z, size, color, alpha = 1, shape = 0, rot = 0) { this.sprites.push([x, y, z, size, col(color), alpha * this.fade, shape, rot]); }
    // world point -> CSS pixels
    project(x, y, z) { const m = this.vp, w = m[3] * x + m[7] * y + m[11] * z + m[15], c = this.canvas; return { x: ((m[0] * x + m[4] * y + m[8] * z + m[12]) / w * 0.5 + 0.5) * c.clientWidth, y: (0.5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w * 0.5) * c.clientHeight, vis: w > 0 }; }
    end() {
      const gl = this.gl, e = this.env, cam = this.cam, sun = V.norm(e.sun), W = this.canvas.width, Hh = this.canvas.height, T = this.q > 0 ? this.targets(W, Hh) : null, low = !T;
      this.rn = 0;
      let S = ID; const useSh = this.shadows && cam.focus, S2 = useSh && this.still.size ? this.stillMap(sun) : null; this.rn = 0;
      if (useSh) {
        const ext = S2 ? 84 : cam.shadowSize || 40, f = cam.focus, tx = ext / this.SH; let sv = M.look(V.add(f, V.mul(sun, 60)), f, Math.abs(sun[1]) > 0.98 ? [0, 0, 1] : [0, 1, 0]);
        const o = [sv[12], sv[13]]; const rot = sv.slice(); rot[12] = rot[13] = 0; const pf = M.pt(rot, 0, 0, 0); sv[12] = Math.round((o[0] - pf[0]) / tx) * tx; sv[13] = Math.round((o[1] - pf[1]) / tx) * tx; // snap to texels: no shimmering
        S = M.mul2(M.ortho(ext, ext, 1, 130), sv);
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.shFbo); gl.viewport(0, 0, this.SH, this.SH); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.7, 2.5);
        gl.useProgram(this.depth.p); gl.uniformMatrix4fv(this.depth.u.uVP, false, S);
        const pS = this.planes(S); for (const q of this.queue) { if (q[0].crowd) { if (q[2].cast === false || !this.muster(q[0], pS, f, true)) continue; gl.useProgram(this.depthC.p); gl.uniformMatrix4fv(this.depthC.u.uVP, false, S); this.go(q[0], 0, this.hit[0]); gl.useProgram(this.depth.p); continue; }
          if (q[2].cast === false || (S2 && q[0].still) || (q[2].alpha ?? 1) < 0.6 || !this.look(q[0], q[1], pS, f, this.SH / ext, true)) continue; gl.uniformMatrix4fv(this.depth.u.uM, false, q[2].lift ? M.mul(M.t(...V.mul(sun, q[2].lift)), q[1]) : q[1]); this.go(q[0], this.hit[0], this.hit[1]); }
        gl.disable(gl.POLYGON_OFFSET_FILL);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, T ? T.ms || T.flat : null); gl.viewport(0, 0, W, Hh); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      if (this.scene) this.backdrop(this.scene, S, e, low);
      const lampP = new Float32Array(24), lampC = new Float32Array(24), time = ((performance.now() - this.t0) / 1000) % 3600; this.lamps(cam, lampP, lampC);
      const common = (P) => { const u = P.u; gl.useProgram(P.p); if (!P.ready) { P.ready = true; const D = MC.MATDATA; if (D) { gl.uniform4fv(u.uMA, D.A.subarray(0, 160)); gl.uniform4fv(u.uMB, D.B.subarray(0, 160)); gl.uniform4fv(u.uMC, D.C.subarray(0, 160)); } }
      gl.uniformMatrix4fv(u.uVP, false, this.vp); gl.uniformMatrix4fv(u.uS, false, S); gl.uniform3fv(u.uEye, cam.eye); gl.uniform3fv(u.uSun, sun);
      // the same balance of sun and shade as the colours were picked for, but added up in linear light and with more punch
      const as = col(e.ambientSky), ag = col(e.ambientGround), sc = col(e.sunColor), aS = toLin(as.slice(0, 3)), aG = toLin(ag.slice(0, 3)), mid = [0, 1, 2].map((k) => lerp3(ag[k], as[k], 0.8)), sL = [0, 1, 2].map((k) => (Math.pow(mid[k] + sc[k], 2.2) - Math.pow(mid[k], 2.2)) * (e.sunGain ?? 1.3)), am = e.ambientGain ?? 0.86;
      gl.uniform3fv(u.uSunC, sL); gl.uniform3fv(u.uAS, aS.map((x) => x * am)); gl.uniform3fv(u.uAG, aG.map((x) => x * am * 0.82)); gl.uniform3fv(u.uFog, toLin(col(e.fog).slice(0, 3)));
      const rt = toLin(col(e.reflectTop || as).slice(0, 3)), rb = toLin(col(e.reflectLow || ag).slice(0, 3)); gl.uniform3fv(u.uRT, rt.map((x) => x * 0.62)); gl.uniform3fv(u.uRB, rb.map((x) => x * 0.34));
      gl.uniform2f(u.uFogR, e.fogNear, e.fogFar); gl.uniform1f(u.uSh, useSh ? 1 : 0); gl.uniform1f(u.uTime, time); gl.uniform1f(u.uGobo, e.dapple || 0);
      gl.uniform4fv(u.uLP, lampP); gl.uniform4fv(u.uLC, lampC);
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, S2 ? this.stTex : this.shTex); gl.uniform1i(u.uStill, 3); gl.uniform1f(u.uSt, S2 ? 1 : 0); gl.uniformMatrix4fv(u.uS2, false, S2 || ID); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.mats); gl.uniform1i(u.uMT, 2); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.white); gl.uniform1i(u.uTex, 1); if (u.uSk) { gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, this.white); gl.uniform1i(u.uRelief, 4); } gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.shTex); gl.uniform1i(u.uShadow, 0); }; let P = null; const use = (c) => { const q = this.main[c]; if (P !== q) { if (q.frame !== this.frame) { q.frame = this.frame; common(q); } else gl.useProgram(q.p); P = q; } return q.u; }; this.frame = (this.frame || 0) + 1;
      const c3 = (loc, c) => { c = col(c); gl.uniform3f(loc, c[0], c[1], c[2]); };
      const put = (q, fur, how = 1) => {
        const [mesh, m, o] = q, sl = fur || o.shell, skin = mesh.coat || (mesh.skin ? this.skin(mesh.skin) : null), u = use(mesh.crowd ? 2 : sl || mesh.tex || o.iris || o.armour || skin ? how : 0); if (mesh.crowd) { const k = mesh.relief; gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, k ? k.tex : this.white); gl.uniform1i(u.uRelief, 4); gl.uniform4fv(u.uRl, k ? k.k : [0, 0, 0, 0]); } if (o.lift || u.lifted) { gl.uniform3fv(u.uLift, o.lift ? V.mul(sun, o.lift) : [0, 0, 0]); u.lifted = !!o.lift; } /* lift: something worn (a hat) is moved this far towards the sun in the shadow picture, and looks itself up from there, so that its shadow starts right at its edge */ gl.uniformMatrix4fv(u.uM, false, m); gl.uniformMatrix3fv(u.uN, false, M.normal(m)); gl.uniform4f(u.uMat, o.gloss ?? 0.12, o.shine ?? 40, o.rim ?? 0.25, o.noShadow ? 1 : 0); gl.uniform1f(u.uAlpha, (o.alpha ?? 1) * q[3]); gl.uniform1i(u.uDef, o.mat || 0); gl.uniform1f(u.uMetal, o.metal || 0); gl.uniform1f(u.uAdd, o.add ? 1 : 0); if (o.blush || u.rosy) { gl.uniform4fv(u.uBlush, o.blush || [0, 0, 0, 0]); u.rosy = !!o.blush; } if (o.iris) { gl.uniform4fv(u.uIris, o.iris); gl.uniform4fv(u.uLid, o.lid); }
        if (sl) gl.uniform4f(u.uFur, sl[0], sl[1], sl[2], 1); else gl.uniform4f(u.uFur, 0, 0, 0, 0);
        const f = o.flashColor ? col(o.flashColor) : [1, 1, 1]; gl.uniform4f(u.uFlash, f[0], f[1], f[2], o.flash || 0); gl.uniform1f(u.uHasTex, mesh.tex ? 1 : 0); if (mesh.tex) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, mesh.tex); }
        if (skin || (o.armour && u.uSk) || u.skinned) { gl.uniform4fv(u.uSk, skin ? skin.k : [0, 0, 0, o.armour || 0]); u.skinned = !!skin || !!o.armour; if (skin) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, skin.tex); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, skin.rel); if (q[2].alpha < 1) { gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT); this.go(mesh, q[4], q[5]); gl.cullFace(gl.BACK); gl.depthMask(true); gl.colorMask(false, false, false, false); this.go(mesh, q[4], q[5]); gl.colorMask(true, true, true, true); gl.depthMask(false); this.go(mesh, q[4], q[5]); gl.disable(gl.CULL_FACE); return; } } } // see-through: first its far side, then how near the near one is (so only its foremost skin shows, and it does not blur with what is far behind it), then the near one
        this.go(mesh, q[4], q[5]);
      };
      // solid things from near to far: what is hidden behind them costs next to nothing
      const late = [], hair = [], melt = [], flat = [], solid = [], pV = this.planes(this.vp), px = Hh / (2 * this.tan[1]); for (const q of this.queue) { if (q[0].crowd) { if (!this.muster(q[0], pV, cam.eye)) continue; const [a, b, d] = this.hit; if (a) solid.push([q[0], q[1], q[2], q[3], 0, a, d]); if (b) late.push([q[0], ID, q[2], q[3], a, b]); continue; }
        if (!this.look(q[0], q[1], pV, cam.eye, px)) continue; const o = q[2]; q[4] = this.hit[0]; q[5] = this.hit[1]; q[6] = this.hit[2]; if (q[0].tex) flat.push(q); else if ((o.alpha ?? 1) < 1) late.push(q); else if (q[3] < 1 && !(o.fur && o.fur.only)) melt.push(q); else { if (o.fur && this.q > 1) hair.push(q); if (!(o.fur && o.fur.only)) solid.push(q); } }
      // Fur is a pile of thin layers, each solid where a hair is; painted one after the other, every dot gets its light up to ten times and nine of them are covered up again. So here every dot is lit once:
      // 1. how near everything solid is, a touch further than it really is, so that hair on the far side is left out; 2. which hair is the foremost at every dot, with a tiny shader and no light;
      // 3. the light, only for the hair that has won (depth equal); 4. the solid things, only where they show. The picture stays the same, dot for dot
      solid.sort((a, b) => a[6] - b[6]);
      const layers = (q) => Math.max(2, Math.min(q[2].fur.n || 10, Math.ceil(((q[2].fur.len * px) / Math.max(0.5, q[6])) * 1.25))); // no more layers than there are pixels to show them
      // it takes twice as many corners, so only a page that shows somebody large asks for it: MC.closeUp = true before the renderer is made (the Character Creator)
      const twice = hair.length > 0 && !!this.main[4];
      if (twice) {
        hair.sort((a, b) => a[6] - b[6]); gl.colorMask(false, false, false, false); gl.useProgram(this.depth.p); gl.uniformMatrix4fv(this.depth.u.uVP, false, this.vp); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1, 4);
        for (const q of hair) if (!q[2].fur.only && !q[0].skin) { gl.uniformMatrix4fv(this.depth.u.uM, false, q[1]); this.go(q[0], q[4], q[5]); }
        gl.disable(gl.POLYGON_OFFSET_FILL); P = null;
        for (const how of [4, 3]) { if (how === 3) { gl.colorMask(true, true, true, true); gl.depthFunc(gl.EQUAL); gl.depthMask(false); }
          for (const q of hair) { const f = q[2].fur, n = layers(q); for (let i = n; i > 0; i--) if (i === n) put(q, [1, f.len * q[3], f.mat], how); else { gl.uniform4f(P.u.uFur, i / n, f.len * q[3], f.mat, 1); this.go(q[0], q[4], q[5]); } } } // from one layer to the next only this one number changes
        gl.depthFunc(gl.LEQUAL); gl.depthMask(true);
      }
      for (const q of solid) put(q);
      if (!twice) for (const q of hair) for (let i = 1, n = layers(q); i <= n; i++) put(q, [i / n, q[2].fur.len * q[3], q[2].fur.mat]);
      P = null;
      // sky fills what is left
      const K = this.sky, k = K.u; gl.useProgram(K.p); gl.uniform1f(k.uLin, low ? 0 : 1); gl.uniform3fv(k.uR, this.right); gl.uniform3fv(k.uU, this.up); gl.uniform3fv(k.uF, this.fwd); gl.uniform2fv(k.uTan, this.tan); gl.uniform3fv(k.uSun, sun); c3(k.uSunC, e.sunColor); c3(k.uT, e.skyTop); c3(k.uMd, e.skyMid); c3(k.uB, e.skyBottom); gl.bindVertexArray(this.emptyVao); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      if (melt.length) { // first its depth alone, then its colour once: see-through as a whole, without its insides showing
        const ds = (q) => V.len(V.sub(M.pt(q[1], ...q[0].ctr), cam.eye)); melt.sort((a, b) => ds(b) - ds(a)); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -2);
        for (const q of melt) { gl.colorMask(false, false, false, false); put(q); gl.colorMask(true, true, true, true); put(q); } gl.disable(gl.POLYGON_OFFSET_FILL);
      }
      if (flat.length) { // pictures and soft shadows lie on things: a touch nearer than what is under them, always in the same order, never hiding one another
        gl.depthMask(false); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-3, -60); for (const q of flat) put(q); gl.disable(gl.POLYGON_OFFSET_FILL); gl.depthMask(true);
      }
      if (late.length) { const ds = (q) => V.len(V.sub(M.pt(q[1], ...q[0].ctr), cam.eye)); late.sort((a, b) => ds(b) - ds(a)); gl.depthMask(false); for (const q of late) put(q); }
      if (this.sprites.length) {
        gl.depthMask(false); const n = this.sprites.length, a = new Float32Array(n * 72); let i = 0;
        for (const [x, y, z, s, c, al, sh, r] of this.sprites) for (const [qx, qy] of QUAD) { a[i++] = x; a[i++] = y; a[i++] = z; a[i++] = s; a[i++] = c[0]; a[i++] = c[1]; a[i++] = c[2]; a[i++] = al; a[i++] = qx; a[i++] = qy; a[i++] = sh; a[i++] = r; }
        gl.useProgram(this.part.p); gl.uniform1f(this.part.u.uLin, low ? 0 : 1); gl.uniformMatrix4fv(this.part.u.uVP, false, this.vp); gl.uniform3fv(this.part.u.uR, this.right); gl.uniform3fv(this.part.u.uU, this.up); gl.bindVertexArray(this.pVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.pBuf); gl.bufferData(gl.ARRAY_BUFFER, a, gl.DYNAMIC_DRAW); gl.drawArrays(gl.TRIANGLES, 0, n * 6);
      }
      gl.depthMask(true); if (T) this.finish(T, cam);
      gl.bindVertexArray(null);
    }
    // the pictures behind him: [{ e, k }] from js/back.js, each one laid over those before it with strength k. They come first; he is drawn in front of them and never fades
    backdrop(L, S, e, low) {
      const gl = this.gl, P = (this.backP = this.backP || this.prog(BVS, BFS)), u = P.u, as = col(e.ambientSky), ag = col(e.ambientGround), sc = col(e.sunColor), am = e.ambientGain ?? 0.86, sh = toLin(as.slice(0, 3)).map((v, k) => { const m = lerp3(ag[k], as[k], 0.8), sun = (Math.pow(m + sc[k], 2.2) - Math.pow(m, 2.2)) * (e.sunGain ?? 1.3), a = v * am * [1.02, 0.95, 0.9][k]; return a / (a + sun); }); // how dark the floor is where the sun does not get to
      gl.useProgram(P.p); gl.uniformMatrix4fv(u.uVP, false, this.vp); gl.uniformMatrix4fv(u.uS, false, S); gl.uniform3fv(u.uShade, this.shadows ? sh : [1, 1, 1]); gl.uniform1f(u.uLin, low ? 0 : 1); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.shTex); gl.uniform1i(u.uShadow, 0); gl.activeTexture(gl.TEXTURE1); gl.uniform1i(u.uA, 1);
      gl.depthFunc(gl.ALWAYS); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); L.forEach(({ e: q, k }, i) => { gl.bindTexture(gl.TEXTURE_2D, q.tex); gl.uniform3fv(u.uC, q.C); gl.uniform4f(u.uR, q.q.az, q.q.lo, q.q.hi, 0); gl.uniform1f(u.uK, i ? k : 1); gl.bindVertexArray(q.vao); gl.drawElements(gl.TRIANGLES, q.n, gl.UNSIGNED_SHORT, 0); }); gl.disable(gl.BLEND); gl.depthFunc(gl.LEQUAL);
    }
    lamps(cam, lp, lc) {
      // lamps: the strongest near what he looks at; each fades out before another takes its place
      { const f = cam.focus || cam.at, now = performance.now(), dt = Math.min(0.1, (now - (this.lampT ?? now)) / 1000) || 0.016, E = this.ease; this.lampT = now;
        const all = this.glows.map((q) => { const d = Math.max(0, Math.hypot(q[0] - f[0], q[1] - f[1], q[2] - f[2]) - 10) / (q[3] * 1.2 + 14); return { q, s: d < 1 ? q[5] * (1 - d) * q[3] : 0, id: Math.round(q[0]) * 73856093 ^ Math.round(q[1]) * 19349663 ^ Math.round(q[2]) * 83492791 }; }).filter((g) => g.s > 0.001).sort((a, b) => b.s - a.s), cut = all[6] ? all[6].s : 0, fresh = E.size === 0;
        all.forEach((g, i) => { const want = i < 6 ? Math.min(1, (g.s - cut) / (0.35 * g.s + 1e-6)) * Math.min(1, g.s / (g.q[5] * g.q[3] * 0.25)) : 0, was = E.get(g.id)?.v ?? (fresh ? want : 0); g.v = was + (want - was) * Math.min(1, dt * 2.5); E.set(g.id, { v: g.v, now }); });
        for (const [k, q] of E) if (q.now < now - 1000) E.delete(k);
        all.sort((a, b) => b.v * b.s - a.v * a.s).slice(0, 6).forEach((g, i) => { const q = g.q, k = g.v * q[5] * q[6], c = toLin(q[4].slice(0, 3)); lp.set([q[0], q[1], q[2], q[3]], i * 4); lc.set([c[0] * k, c[1] * k, c[2] * k, 0], i * 4); }); }
    }
    // from light to picture: corners darker, bright things glow, colours fitted to the screen
    finish(T, cam) {
      const gl = this.gl, A = this.post, { w, h } = T; gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(this.emptyVao);
      if (T.ms) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.flat); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]); }
      const pass = (P, to, src, px) => { gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.f : null); gl.viewport(0, 0, to ? to.w : w, to ? to.h : h); gl.useProgram(P.p); src.forEach(([n, t], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(P.u[n], i); }); if (px) gl.uniform2f(P.u.uPx, px[0], px[1]); }, go = () => gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (this.q > 1) { pass(A.ao, T.ao[0], [['uD', T.depth]], [1 / w, 1 / h]); gl.uniform2fv(A.ao.u.uTan, this.tan); gl.uniform2f(A.ao.u.uNF, (cam.near || 0.2) / (cam.unit || 1), (cam.far || 420) / (cam.unit || 1)); go(); pass(A.bl, T.ao[1], [['uA', T.ao[0].t]], [1 / T.ao[0].w, 1 / T.ao[0].h]); go(); }
      const NF = [(cam.near || 0.2) / (cam.unit || 1), (cam.far || 420) / (cam.unit || 1)] /* unit: how big 1 is here; for looking at giants from far away without haze */, R = Math.max(0.9, Math.min(w, h) / 620); pass(A.f1, T.far[0], [['uA', T.color], ['uD', T.depth]], [1 / w, 1 / h]); gl.uniform2fv(A.f1.u.uNF, NF); go(); pass(A.f2, T.far[1], [['uA', T.far[0].t]], [R / T.far[0].w, R / T.far[0].h]); go();
      let src = T.color, sw = w, sh = h; T.bloom.forEach((b, i) => { pass(A.dn, b, [['uA', src]], [1 / sw, 1 / sh]); gl.uniform1f(A.dn.u.uFirst, i ? 0 : 1); go(); src = b.t; sw = b.w; sh = b.h; });
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = T.bloom.length - 1; i > 0; i--) { const b = T.bloom[i]; pass(A.up, T.bloom[i - 1], [['uA', b.t]], [1 / b.w, 1 / b.h]); go(); } gl.disable(gl.BLEND);
      pass(A.co, null, [['uA', T.color], ['uB', T.bloom[0] ? T.bloom[0].t : this.white], ['uO', this.q > 1 ? T.ao[1].t : this.white], ['uF', T.far[1].t], ['uD', T.depth]], [1 / w, 1 / h]); gl.uniform1f(A.co.u.uHasF, 1); gl.uniform2fv(A.co.u.uNF, NF); gl.uniform1f(A.co.u.uHasO, this.q > 1 ? 1 : 0); go(); gl.enable(gl.DEPTH_TEST);
    }
  }
  const lerp3 = (a, b, t) => a + (b - a) * t;
  const ID = M.id(), NONE = {}, QUAD = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
  MC.Renderer = Renderer;
})();
