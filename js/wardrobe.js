// wardrobe.js: everything the player can change about the mouse: hair colours, accessories and wheels.
// To add one, add a line to MC.FURS, MC.ACCESSORIES or MC.WHEELS at the bottom.
(function () {
  const MC = globalThis.MC, { M, V, G, clamp } = MC;
  const { sin, cos, PI, max, min, abs, hypot } = Math, T = PI * 2, R = MC.WHEEL_R || 0.85;
  const glow = (c, g) => { const q = MC.col(c); return [q[0], q[1], q[2], g]; };
  const ball = (rx, ry, rz, color, x = 0, y = 0, z = 0, seg = 18, rings = 12) => G.xf(G.sphere(1, color, seg, rings), M.mul(M.t(x, y, z), M.s(rx, ry, rz)));
  const mirror = (g) => G.merge(g, G.xf(g, M.s(-1, 1, 1)));
  const at = (g, ...m) => G.xf(g, M.mul(...m));

  // ---------- hats: origin where the hat rests on his crown, front to -Z ----------
  const plastic = (c) => (MC.as ? MC.as('MATTE', c) : c); // smooth, but no mirror: a flat shiny pin turned white in a bright room
  const plush = (c) => (MC.as ? MC.as('FLEECE', c) : c); // the dino's cloth: soft and nearly smooth
  function topHat() {
    const k = '#3d3450';
    return G.merge(G.lathe([[0.0001, 0.37], [0.17, 0.37], [0.192, 0.355], [0.185, 0.28], [0.17, 0.12], [0.166, 0.035], [0.17, 0.028], [0.26, 0.04], [0.292, 0.058], [0.3, 0.05], [0.285, 0.026], [0.17, 0.0], [0.0001, 0]], k, 36),
      at(G.cyl(0.18, 0.174, 0.07, '#ef4336', 32, false), M.t(0, 0.078, 0)));
  }
  function strawHat() {
    const weave = (x, y, z) => { const r = hypot(x, z), a = Math.atan2(z, x); return MC.mix('#f7d774', '#d9a63f', (sin(r * 150 + y * 110) * 0.5 + 0.5) * 0.55 + (sin(a * 40) > 0 ? 0.12 : 0)); };
    const pts = [[0.0001, 0.19]]; for (let i = 1; i <= 7; i++) { const a = (i / 7) * (PI / 2); pts.push([0.185 * sin(a) ** 0.8, 0.045 + 0.145 * cos(a) ** 0.7]); }
    for (let i = 0; i <= 8; i++) pts.push([0.19 + i * 0.024, 0.03 - 0.012 * sin((i / 8) * PI) + 0.02 * (i / 8) ** 2]);
    pts.push([0.378, 0.03], [0.36, 0.022], [0.19, 0.005], [0.0001, 0.005]);
    const g = G.lathe(pts, weave, 48);
    for (let i = 0; i < g.p.length; i += 3) { const r = hypot(g.p[i], g.p[i + 2]); if (r > 0.2) g.p[i + 1] += 0.028 * ((r - 0.2) / 0.18) * sin(Math.atan2(g.p[i + 2], g.p[i]) * 3 + 0.6); } // a floppy brim
    return G.merge(g, at(G.cyl(0.183, 0.195, 0.05, '#ef4336', 32, false), M.t(0, 0.068, 0)));
  }
  const BERET = { c: [0.045, 0.098, 0.015], q: [0.265, 0.1, 0.255], lean: M.rz(-0.16), at: 0.54 }; // the soft top: its middle, its half axes, how askew it is; at: how far up its front his rank is sewn on
  // On the beret itself: straight in its middle, pointing at the little stem, measured along the cloth in both directions so that nothing is stretched. x to the right as one looks at it, y towards the stem.
  const onBeret = (() => {
    const { c, q, lean, at: t0 } = BERET, N = 400, S = [0], p = (t) => [q[1] * sin(t), q[2] * cos(t)], A = -0.6, D = 2.6; for (let i = 1; i <= N; i++) { const a = p(A + ((i - 1) / N) * D), b = p(A + (i / N) * D); S.push(S[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
    const len = (t) => { const k = ((t - A) / D) * N, i = Math.min(N - 1, Math.floor(k)); return S[i] + (S[i + 1] - S[i]) * (k - i); }, back = (s) => { let i = 0; while (i < N - 1 && S[i + 1] < s) i++; return A + ((i + (s - S[i]) / (S[i + 1] - S[i])) / N) * D; }, s0 = len(t0);
    return (x, y, d) => { const t = back(s0 + y), w = Math.asin(Math.max(-0.98, Math.min(0.98, x / q[0]))), k = cos(w), P = [-q[0] * sin(w), q[1] * sin(t) * k, -q[2] * cos(t) * k], n = V.norm([P[0] / q[0] ** 2, P[1] / q[1] ** 2, P[2] / q[2] ** 2]); return M.pt(lean, c[0] + P[0] + n[0] * d, c[1] + P[1] + n[1] * d, c[2] + P[2] + n[2] * d); };
  })();
  function beret() {
    const k = '#2f55a8', d = '#24407f', { c, q, lean } = BERET;
    return at(G.merge(at(G.torus(0.165, 0.026, d, 28, 8), M.t(0, 0.02, 0)), ball(...q, k, ...c, 44, 22), G.tube([[0.045, 0.185, 0.015], [0.047, 0.222, 0.015], [0.061, 0.247, 0.015]], 0.014, d, 7)), lean);
  }
  function fez() {
    const g = G.lathe([[0.0001, 0.25], [0.12, 0.25], [0.133, 0.24], [0.14, 0.2], [0.172, 0.02], [0.17, 0.0], [0.0001, 0]], '#cf2436', 32), k = '#2c2140';
    G.into(g, ball(0.02, 0.014, 0.02, k, 0, 0.255, 0, 10, 6));
    G.into(g, G.tube([[0, 0.258, 0], [0.035, 0.27, 0.06], [0.07, 0.255, 0.13], [0.085, 0.2, 0.158], [0.09, 0.14, 0.168]], 0.011, '#ffd23f', 6));
    G.into(g, ball(0.024, 0.022, 0.024, '#ffd23f', 0.09, 0.135, 0.17, 10, 6));
    G.into(g, at(G.cyl(0.016, 0.042, 0.11, '#ffd23f', 12), M.t(0.091, 0.075, 0.175)));
    return g;
  }
  function beanie() {
    const cols = ['#ef4336', '#ffd23f', '#3fa7ff', '#4fd08a'], g = G.empty();
    for (let i = 0; i < 8; i++) G.into(g, G.grid(4, 7, (u, v) => { const a = ((i + u) / 8) * T, b = v * PI * 0.5, n = [cos(a) * sin(b), cos(b), -sin(a) * sin(b)]; return [[n[0] * 0.215, n[1] * 0.175 + 0.01, n[2] * 0.215], V.norm([n[0], n[1] * 1.2, n[2]])]; }, cols[i % 4]));
    G.into(g, at(G.torus(0.212, 0.02, '#fff6e0', 32, 8), M.t(0, 0.015, 0)));
    G.into(g, ball(0.03, 0.02, 0.03, '#fff6e0', 0, 0.188, 0, 12, 8)); G.into(g, at(G.cyl(0.01, 0.012, 0.09, '#d9dfe6', 8), M.t(0, 0.235, 0)));
    return g;
  }
  function propeller() {
    const blade = (c, r) => at(ball(0.115, 0.009, 0.042, c, 0.12, 0, 0, 16, 8), M.ry(r), M.t(0, 0, 0), M.rx(0.35));
    return G.merge(blade('#ef4336', 0), blade('#3fa7ff', PI), ball(0.026, 0.024, 0.026, '#ffd23f', 0, 0.004, 0, 12, 8));
  }
  // a hood that wraps his whole head; origin at the head's own origin
  function dino() {
    const k = plush('#58c65a'), d = plush('#3fa548'), g = G.empty(), ax = V.norm([0, 0.7, 0.72]), side = [1, 0, 0], up = V.cross(ax, side), C = [0, 0.275, 0.012], rad = [0.312, 0.312, 0.3], end = 1.66;
    const dir = (a, b) => V.add(V.mul(ax, cos(b)), V.add(V.mul(side, sin(b) * cos(a)), V.mul(up, sin(b) * sin(a))));
    const on = (n, k2 = 1) => [C[0] + n[0] * rad[0] * k2, C[1] + n[1] * rad[1] * k2, C[2] + n[2] * rad[2] * k2];
    G.into(g, G.grid(40, 16, (u, v) => { const n = dir(u * T, v * end); return [on(n), V.norm([n[0] / rad[0], n[1] / rad[1], n[2] / rad[2]])]; }, k));
    const rim = []; for (let i = 0; i <= 44; i++) rim.push(on(dir((i / 44) * T, end), 0.985)); G.into(g, G.tube(rim, 0.022, d, 8));
    // muzzle over his brow, with nostrils, teeth and two googly eyes
    const Y = 0.108, Z = 0.0; G.into(g, ball(0.17, 0.07, 0.125, k, 0, 0.475 + Y, -0.2 + Z, 22, 12)); G.into(g, mirror(ball(0.016, 0.012, 0.012, '#2b7a38', 0.05, 0.508 + Y, -0.3 + Z, 8, 6)));
    for (const x of [-0.12, -0.072, -0.024, 0.024, 0.072, 0.12]) G.into(g, at(G.nub(0.019, 0.045, '#ffffff', 8), M.t(x, 0.418 + Y, -0.298 + Z + abs(x) * 0.42), M.rx(PI)));
    G.into(g, mirror(G.merge(ball(0.052, 0.047, 0.055, k, 0.13, 0.5 + Y, -0.1 + Z, 14, 10), ball(0.031, 0.037, 0.02, '#ffd23f', 0.142, 0.507 + Y, -0.144 + Z, 14, 10), ball(0.009, 0.03, 0.01, '#2c2140', 0.143, 0.507 + Y, -0.162 + Z, 10, 8), at(ball(0.052, 0.014, 0.03, d, 0, 0, 0, 12, 6), M.t(0.135, 0.546 + Y, -0.13 + Z), M.rz(0.35)))));
    G.into(g, at(G.nub(0.03, 0.075, '#ff9d3c', 12), M.t(0, 0.55 + Y, -0.275 + Z), M.rx(-0.35)));
    // back plates from brow to nape
    for (let i = 0; i < 7; i++) { const a = 1.72 - i * 0.42, n = V.norm([0, sin(a), cos(a)]), p = on(n, 0.97), q = [0.95, 1.35, 1.6, 1.6, 1.4, 1.1, 0.8][i]; G.into(g, at(G.nub(0.062, 0.13, '#ff9d3c', 12), M.t(p[0], p[1], p[2]), M.rx(PI / 2 - a), M.t(0, 0.05 * q, 0), M.s(0.75 * q, q, q))); }
    return g;
  }

  // ---------- the original: a red cap with a yellow star, and a yellow bandana ----------
  const cloth = (c, m = 'FELT') => (MC.as ? MC.as(m, c) : c), RED = '#d94a3d', STAR = '#fbd15e', SUN = '#efc559';
  const ease = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  // a soft dome for his skull: a = 0 is the front, v from the edge to the crown
  const dome = (r, h, full = 0.72) => (a, v, d = 0) => { const q = v * PI * 0.5, c = max(0, cos(q)) ** full; return [sin(a) * (r * c + d * cos(q)), h * sin(q) + d * sin(q), -cos(a) * (r * 1.05 * c + d * cos(q))]; }, domeOut = (p) => [p[0], p[1] + 0.02, p[2]];
  function starCap(K) {
    const f = dome(0.243, 0.232, 0.62), red = cloth(RED, 'FELT'), dk = cloth('#b0352b', 'FELT'), g = K.surf(60, 16, (u, v) => f(u * T, v), red, domeOut);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * T, p = []; for (let j = i ? 0 : 8; j <= 12; j++) p.push(f(a, j / 12, 0.001)); /* the one in front begins above his rank */ G.into(g, G.tube(p, 0.0035, dk, 5)); } // seams between the panels
    G.into(g, ball(0.03, 0.017, 0.03, dk, 0, 0.232, 0, 14, 8)); const edge = []; for (let i = 0; i <= 48; i++) edge.push(f((i / 48) * T, 0, 0.001)); G.into(g, G.tube(edge, 0.0095, red, 8));
    // the peak: long, a little curved to the sides
    // it grows out of the cap's edge: at v = 0 it lies exactly on it, and it thins out to nothing at both ends
    const W = 1.34, L = 0.185, kk = (u) => max(0, 1 - ((u - 0.5) * 2) ** 2) ** 0.7, peak = (u, v, y) => { const x = (u - 0.5) * 2, a = x * W, k = kk(u), b = f(a, 0), q = v * k; return [b[0] * (0.985 + 0.1 * q), (-0.05 * (1 - x * x) * q - 0.075 * x * x) * q + y * min(1, k * 2.2), b[2] * 0.985 - q * L]; };
    G.into(g, K.surf(44, 8, (u, v) => peak(u, v, 0.009), red, () => [0, 1, -0.2])); G.into(g, K.surf(44, 8, (u, v) => peak(u, v, -0.009), cloth('#bb3c31', 'FELT'), () => [0, -1, -0.1]));
    const lip = []; for (let i = 0; i <= 44; i++) lip.push(peak(i / 44, 1, 0)); G.into(g, G.tube(lip, (t) => 0.0098 * min(1, 0.3 + kk(t) * 2), red, 8));
    // the opening at the back, with the strap across it
    const hole = (u, v) => { const x = (u - 0.5) * 2, a = PI + x * 0.44, top = 0.36 * Math.sqrt(max(0, 1 - x * x)); return f(a, 0.05 + v * top, 0.003); }; G.into(g, K.surf(18, 6, hole, K.C.fur, domeOut));
    const arch = []; for (let i = 0; i <= 22; i++) arch.push(hole(i / 22, 1).map((q, k) => q * (k === 1 ? 1 : 1.012))); G.into(g, G.tube(arch, 0.0075, dk, 6)); const strap = []; for (let i = 0; i <= 12; i++) strap.push(f(PI + (i / 12 - 0.5) * 0.96, 0.035, 0.006)); G.into(g, G.tube(strap, 0.0165, red, 7)); G.into(g, ball(0.009, 0.009, 0.006, STAR, 0.03, 0.016, 0.262, 8, 6));
    return g;
  }
  function bandana(K) {
    const y = cloth(SUN, 'FELT'), d = cloth('#d9a52f', 'FELT'), g = G.empty();
    // rolled round his neck, higher at the back
    const ring = []; for (let i = 0; i <= 40; i++) { const a = (i / 40) * T; ring.push(K.on(a, 0.475 - 0.022 * cos(a), 0.022)); } G.into(g, G.tube(ring, 0.031, y, 9)); const fold = []; for (let i = 0; i <= 40; i++) { const a = (i / 40) * T; fold.push(K.on(a, 0.497 - 0.022 * cos(a), 0.03)); } G.into(g, G.tube(fold, 0.02, y, 7)); const crease = []; for (let i = 0; i <= 40; i++) { const a = (i / 40) * T; crease.push(K.on(a, 0.459 - 0.024 * cos(a) + 0.006 * sin(a * 5), 0.05)); } G.into(g, G.tube(crease, 0.0045, d, 5));
    // the point down his back, with two soft folds
    const low = (a) => 0.462 - 0.205 * max(0, 1 - (Math.sqrt(((a - PI) / 1.18) ** 2 + 0.03) - 0.05)) ** 0.86; for (const o of [0.026, 0.017]) G.into(g, K.surf(34, 12, (u, v) => { const a = PI + (u - 0.5) * 2.36, q = low(a), yy = MC.lerp(q, 0.488, v), w = 0.007 * sin((a - PI) * 9) * (0.3 + 0.7 * v); return K.on(a, yy, o + w + 0.012 * (1 - v)); }, y, (p) => [p[0], 0, p[2]]));
    const hem = []; for (let i = 0; i <= 34; i++) { const a = PI + (i / 34 - 0.5) * 2.36; hem.push(K.on(a, low(a), 0.032)); } G.into(g, G.tube(hem, 0.0065, d, 5));
    // the knot, and two ends like leaves
    const kn = K.on(0, 0.452, 0.052); G.into(g, ball(0.04, 0.036, 0.03, y, kn[0], kn[1], kn[2], 16, 12)); for (const s of [-1, 1]) G.into(g, G.tube([[s * 0.012, kn[1] + 0.03, kn[2] - 0.022], [s * 0.017, kn[1], kn[2] - 0.031], [s * 0.012, kn[1] - 0.028, kn[2] - 0.022]], 0.0035, d, 5));
    for (const s of [-1, 1]) { const leaf = (u, v, o) => { const w = 0.05 * sin(PI * min(1, v * 0.93 + 0.07)) ** 0.5 * (1 - 0.3 * v), x = s * (0.012 + 0.062 * v) + (u - 0.5) * 2 * w, yy = kn[1] - 0.018 - 0.165 * v, base = K.on(Math.atan2(x, 0.24), clamp(yy, 0.12, 0.45), 0.024); return [x, yy, min(base[2], kn[2] + 0.012 + 0.03 * v) - 0.012 * cos((u - 0.5) * PI) + o]; }; for (const o of [-0.004, 0.006]) G.into(g, K.surf(10, 12, (u, v) => leaf(u, v, o), y, () => [0, 0, o < 0 ? -1 : 1])); G.into(g, G.tube([0.1, 0.35, 0.6, 0.85].map((v) => leaf(0.5, v, -0.006)), 0.003, d, 5)); }
    return g;
  }

  // ---------- body pieces for the other hats. K: the tailor in mouse.js (his shape, patch, hem) ----------
  const button = (K, a, y, c, r = 0.013, d = 0.03) => { const p = K.on(a, y, d); return ball(r, r, r * 0.6, c, p[0], p[1], p[2], 10, 8); };
  const bow = (K, c, dk, y = 0.462, k = 1) => { const p = K.on(0, y, 0.05), g = ball(0.024 * k, 0.026 * k, 0.02, dk, p[0], p[1], p[2], 12, 8); for (const s of [-1, 1]) { G.into(g, at(ball(0.05 * k, 0.04 * k, 0.02, c, 0, 0, 0, 16, 10), M.t(p[0] + s * 0.056 * k, p[1] + 0.004, p[2] + 0.008), M.ry(-s * 0.35), M.rz(s * 0.12))); G.into(g, at(ball(0.012 * k, 0.03 * k, 0.02, c, 0, 0, 0, 10, 8), M.t(p[0] + s * 0.094 * k, p[1] + 0.006, p[2] + 0.022), M.ry(-s * 0.35))); } return g; };
  const collar = (K, c) => { const g = G.empty(); for (const s of [-1, 1]) G.into(g, K.surf(16, 4, (u, v) => { const a = s * (0.12 + 2.95 * u), y0 = 0.505 - 0.02 * (1 - u), dn = 0.052 * (1 - 0.35 * u) * (u < 0.12 ? 0.75 + 2 * u : 1); return K.on(a, y0 - dn * v, 0.03 + 0.024 * v); }, c, (p) => [p[0], 0.2, p[2]])); return g; };
  function waistcoat(K) { // white shirt, black waistcoat with gold buttons, red bow tie
    const k = cloth('#3d3450'), w = cloth('#fffaf0', 'FELT'), g = K.patch(0.2, 0.49, -0.75, 0.75, 0.014, w, 20, 10), o = (a) => 0.47 - 0.26 * (1 - clamp((abs(a) - 0.06) / 0.62, 0, 1)); // the V of the front
    G.into(g, K.surf(56, 10, (u, v) => { const a = -PI + u * T, top = o(a), lo = 0.135 - 0.03 * (1 - clamp(abs(a) / 0.5, 0, 1)); return K.on(a, MC.lerp(lo, top, v), 0.024); }, k, (p) => [p[0], 0, p[2]])); G.into(g, K.hem((a) => o(a), -PI, PI, 0.026, 0.007, cloth('#5d5178'), 60)); G.into(g, K.hem((a) => 0.135 - 0.03 * (1 - clamp(abs(a) / 0.5, 0, 1)), -PI, PI, 0.026, 0.0065, cloth('#5d5178'), 50));
    for (const y of [0.185, 0.145]) G.into(g, button(K, 0, y, '#ffd23f', 0.0125, 0.032)); G.into(g, collar(K, w)); G.into(g, bow(K, cloth(RED), cloth('#b52a24'))); return g;
  }
  function overalls(K) { // blue dungarees over a red checked shirt
    const b = cloth('#4a7fc4', 'FELT'), d = cloth('#35629f', 'FELT'), st = cloth('#ffd98a', 'FELT'), chk = (x, y, z) => { const a = Math.atan2(x, -z), p = Math.floor(a / 0.21) & 1, q = Math.floor(y / 0.034) & 1; return cloth(p && q ? '#a8231f' : p || q ? '#d9463c' : '#fff2e0', 'FELT'); };
    const g = K.patch(0.2, 0.5, -PI, PI, 0.014, chk, 90, 20); G.into(g, K.patch(0.0, 0.232, -PI, PI, 0.022, b, 56, 14)); G.into(g, K.patch(0.225, 0.4, -0.62, 0.62, 0.026, b, 20, 8)); G.into(g, K.hem(0.232, -PI, PI, 0.025, 0.008, d, 50)); G.into(g, K.hem(0.4, -0.62, 0.62, 0.028, 0.008, d));
    for (const s of [-1, 1]) { G.into(g, G.tube([K.on(s * 0.62, 0.23, 0.028), K.on(s * 0.62, 0.33, 0.029), K.on(s * 0.62, 0.4, 0.029)], 0.007, d, 6)); G.into(g, G.tube([K.on(s * 0.5, 0.395, 0.032), K.on(s * 0.66, 0.46, 0.035), K.on(s * 1.2, 0.515, 0.035), K.on(s * 2.1, 0.49, 0.034), K.on(s * 2.7, 0.4, 0.03), K.on(s * 2.92, 0.235, 0.028)], 0.021, b, 7)); G.into(g, button(K, s * 0.5, 0.385, '#ffd23f', 0.017, 0.046)); }
    /* the bib is plain: his rank is sewn on there */ G.into(g, collar(K, cloth('#d9463c', 'FELT'))); return g;
  }
  function sailorShirt(K) { // blue and white stripes, a small red neckerchief
    const c = (x, y) => cloth(Math.floor((y + 0.006) / 0.036) & 1 ? '#fffaf0' : '#2f55a8', 'FELT'), g = K.patch(0.09, 0.505, -PI, PI, 0.016, c, 56, 46); G.into(g, K.hem(0.09, -PI, PI, 0.018, 0.009, cloth('#24407f', 'FELT'), 50));
    const r = cloth('#e23a3e', 'FELT'), d = cloth('#b8242c', 'FELT'); G.into(g, K.hem((a) => 0.482 - 0.016 * cos(a), -PI, PI, 0.026, 0.024, r, 40)); const p = K.on(0, 0.458, 0.05); G.into(g, ball(0.027, 0.025, 0.022, d, p[0], p[1], p[2], 12, 8)); for (const s of [-1, 1]) G.into(g, at(ball(0.021, 0.044, 0.013, r, 0, 0, 0, 12, 8), M.t(s * 0.03, p[1] - 0.046, p[2] + 0.002), M.rz(s * 0.42))); return g;
  }
  function royalCollar(K) { // white fur with black dabs over the red cape
    const w = MC.as ? MC.as('PLUSH', '#fffaf2') : '#fffaf2', g = K.hem((a) => 0.478 - 0.014 * cos(a), -PI, PI, 0.028, 0.044, w, 44); for (let i = 0; i < 13; i++) { const a = (i / 13) * T + 0.24, p = K.on(a, 0.478 - 0.014 * cos(a) + (i % 2 ? 0.012 : -0.014), 0.068); G.into(g, ball(0.0085, 0.017, 0.0085, '#3a3040', p[0], p[1], p[2], 8, 6)); }
    const b = K.on(0, 0.452, 0.076); G.into(g, ball(0.033, 0.033, 0.016, '#ffd23f', b[0], b[1], b[2], 16, 10)); G.into(g, ball(0.017, 0.017, 0.012, '#e5314a', b[0], b[1], b[2] - 0.012, 12, 8)); return g;
  }
  function dinoSuit(K) { // green all over, a light tummy, orange plates down the back
    const k = plush('#58c65a'), g = K.patch(0.004, 0.51, -PI, PI, 0.018, k, 56, 24), e = (a) => 0.2 * Math.sqrt(max(0, 1 - (a / 0.86) ** 2)); G.into(g, K.surf(28, 14, (u, v) => { const a = (u - 0.5) * 1.72; return K.on(a, 0.255 + (v - 0.5) * 2 * e(a), 0.0225); }, plush('#fff0b8'), (p) => [p[0], 0, p[2]]));
    for (let i = 0; i < 4; i++) G.into(g, K.hem(0.135 + i * 0.078, -0.62 - 0.1 * sin(i * 1.05), 0.62 + 0.1 * sin(i * 1.05), 0.0208, 0.0036, plush('#f0dc9a'))); for (let i = 0; i < 5; i++) { const y = 0.43 - i * 0.078, p = K.on(PI, y, 0.01), q = [0.85, 1.05, 1.1, 0.95, 0.7][i]; G.into(g, at(G.nub(0.05, 0.1, '#ff9d3c', 12), M.t(p[0], p[1], p[2]), M.rx(PI / 2 - (y - 0.29) * 1.2), M.t(0, 0.04 * q, 0), M.s(0.6 * q, q, q))); }
    G.into(g, K.hem(0.492, -PI, PI, 0.02, 0.022, plush('#3fa548'), 40)); return g;
  }
  function partyShirt(K) { // stripes in the colours of the propeller cap, the blue one broad for the star that is printed on it, white collar
    const cols = ['#4fd08a', '#3fa7ff', '#ffd23f', '#ef4336'], g = K.patch(0.085, 0.505, -PI, PI, 0.016, (x, y) => cloth(cols[y < 0.155 ? 0 : y < 0.355 ? 1 : y < 0.43 ? 2 : 3], 'FELT'), 56, 60); G.into(g, K.hem(0.085, -PI, PI, 0.018, 0.0095, cloth('#2fa566', 'FELT'), 50)); G.into(g, collar(K, cloth('#fff6e0', 'FELT'))); for (const y of [0.425, 0.37]) G.into(g, button(K, 0, y, '#fff6e0', 0.0115, 0.022)); return g;
  }
  function bazaarVest(K) { // short open waistcoat with gold braid, and a sash
    const k = cloth('#8e1f3a'), gold = '#ffd23f', o = 0.62, g = K.patch((a) => 0.235 + 0.03 * clamp((1.0 - abs(abs(a) - 0)) / 0.4, 0, 1), 0.5, o, T - o, 0.02, k, 46, 12); for (const s of [1, -1]) { const p = []; for (let i = 0; i <= 12; i++) p.push(K.on(s * (o + 0.02), 0.265 + (i / 12) * 0.225, 0.026)); G.into(g, G.tube(p, 0.0105, gold, 6)); for (const y of [0.31, 0.36, 0.41]) G.into(g, button(K, s * (o + 0.16), y, gold, 0.0115, 0.03)); const q = K.on(s * 1.05, 0.375, 0.024); G.into(g, at(G.torus(0.028, 0.0045, gold, 18, 5), M.t(...q), M.ry(-s * 1.05), M.rx(PI / 2))); }
    G.into(g, K.hem(0.24, o, T - o, 0.023, 0.0095, gold, 44)); G.into(g, K.hem((a) => 0.49 - 0.01 * cos(a), -PI, PI, 0.02, 0.013, gold, 40));
    const sash = cloth('#f1b62f', 'FELT'); for (const [y, r] of [[0.155, 0.026], [0.188, 0.024]]) G.into(g, K.hem((a) => y + 0.006 * sin(a * 3), -PI, PI, 0.014, r, sash, 48)); const e = K.on(0.8, 0.165, 0.04); G.into(g, ball(0.03, 0.03, 0.026, cloth('#d99a1e', 'FELT'), ...e, 12, 8)); for (const [x, l] of [[0.0, 0.1], [0.035, 0.08]]) G.into(g, at(ball(0.02, l * 0.55, 0.011, sash, 0, 0, 0, 10, 8), M.t(e[0] + x, e[1] - l * 0.62, e[2] - 0.004), M.rz(0.16))); return g;
  }
  // knitted cap for the scarf, and a crown for the cape
  function woolHat(K) {
    const f = dome(0.246, 0.205, 0.66), wool = (c) => cloth(c, 'KNIT'), g = K.surf(56, 16, (u, v) => f(u * T, v), (x, y) => wool(y > 0.075 && y < 0.115 ? '#fff6e0' : '#12c4b4'), domeOut); const ring = []; for (let i = 0; i <= 48; i++) ring.push(f((i / 48) * T, 0.09, 0.006)); G.into(g, G.tube(ring, 0.034, wool('#0aa79c'), 10));
    const pom = MC.as ? MC.as('PLUSH', '#fff6e0') : '#fff6e0'; G.into(g, ball(0.066, 0.062, 0.066, pom, 0, 0.245, 0, 20, 14)); return g;
  }
  function crown() {
    const gold = MC.as ? MC.as('TIN', '#ffc632') : '#ffc632', N = 6, H = (u) => 0.085 + 0.075 * (1 - abs(((u * N) % 1) * 2 - 1)) ** 1.0, g = G.empty();
    for (const [r, s] of [[0.2, 1], [0.188, -1]]) G.into(g, G.grid(72, 4, (u, v) => { const a = u * T, y = v * H(u), q = r + 0.03 * (y / 0.16); return [[sin(a) * q, y, -cos(a) * q], [sin(a) * s, -0.15 * s, -cos(a) * s]]; }, gold));
    const e = []; for (let i = 0; i <= 72; i++) { const u = i / 72, a = u * T, q = 0.194 + 0.03 * (H(u) / 0.16); e.push([sin(a) * q, H(u), -cos(a) * q]); } G.into(g, G.tube(e, 0.0085, gold, 6)); for (const y of [0.006, 0.05]) G.into(g, at(G.torus(0.197 + y * 0.18, 0.0105, gold, 40, 7), M.t(0, y, 0)));
    for (let i = 0; i < N; i++) { const a = ((i + 0.5) / N) * T, q = 0.226; G.into(g, ball(0.019, 0.019, 0.019, i % 2 ? '#ffffff' : '#ffe9a0', sin(a) * q, 0.17, -cos(a) * q, 12, 8)); const b = (i / N) * T; G.into(g, ball(0.021, 0.017, 0.012, ['#e5314a', '#3fa7ff', '#4fd08a'][i % 3], sin(b) * 0.204, 0.028, -cos(b) * 0.204, 12, 8)); }
    G.into(g, ball(0.175, 0.085, 0.175, cloth('#c9243f'), 0, 0.045, 0, 24, 12)); return g;
  }

  // ---------- wheels: axle along X, centred, radius R; the prettiest side faces -X ----------
  // surface from (u, v) => point, with the normal worked out and pointed along hint(p)
  function skin(nu, nv, f, color, hint) {
    const e = 1e-3; return G.grid(nu, nv, (u, v) => { const p = f(u, v), n = V.cross(V.sub(f(u + e, v), f(u - e, v)), V.sub(f(u, Math.min(1, v + e)), f(u, max(0, v - e)))), h = hint(p); return [p, V.norm(V.dot(n, h) < 0 ? V.mul(n, -1) : V.len(n) < 1e-9 ? h : n)]; }, color);
  }
  const spin = (x, r, u) => [x, r * cos(u * T), r * sin(u * T)], out = (p) => [0, p[1], p[2]];
  // put a flat drawing (made in XY, facing +Z) on one side of a wheel
  const face = (sd, x) => new Float32Array([0, 0, -sd, 0, 0, 1, 0, 0, sd, 0, 0, 0, sd * x, 0, 0, 1]);
  // How far the surface is from the axle at x along the axle and angle a around the wheel, so that his feet can find it.
  // k: 1 = every ridge, 0 = just the tops of the ridges (at speed they pass too fast to step on one by one)
  const CAP_H = 0.24, capDepth = (v) => 0.012 + 0.073 * v ** 1.5;
  const capTop = (x, a, k) => { const v = (x + CAP_H - 0.075) / (2 * CAP_H - 0.075); if (v <= 0) return 0.735 + 0.075 * Math.sqrt(max(0, 1 - Math.min(1, -v * (2 * CAP_H - 0.075) / 0.075) ** 2)); const q = Math.min(1, v); return 0.81 + 0.04 * q - k * (0.5 - 0.5 * cos(a * 21)) * capDepth(q); };
  const SKATE = [[0, 0.85], [0.15, 0.85], [0.2, 0.846], [0.27, 0.825], [0.318, 0.78], [0.342, 0.72], [0.36, 0.62]];
  const skateTop = (x) => { x = Math.abs(x); for (let i = 1; i < SKATE.length; i++) if (x <= SKATE[i][0]) return MC.lerp(SKATE[i - 1][1], SKATE[i][1], (x - SKATE[i - 1][0]) / (SKATE[i][0] - SKATE[i - 1][0])); return 0.6; };
  function bottleCap() {
    const H = CAP_H, blue = '#1f8fe0', steel = '#dfe6ee', N = 21 * 8, crimp = (u, k) => (0.5 - 0.5 * cos(u * T * 21)) * k;
    const g = skin(48, 3, (u, v) => spin(-H, 0.0001 + 0.73 * v, u), (x, y, z) => { const r = hypot(y, z); return r > 0.66 ? blue : r > 0.4 ? '#ffffff' : '#ef4336'; }, () => [-1, 0, 0]);
    // crisp painted rings
    for (const [r0, r1, c, dx] of [[0.0001, 0.44, '#ef4336', 0.003], [0.44, 0.5, '#ffffff', 0.004], [0.5, 0.735, blue, 0.003]]) G.into(g, skin(48, 1, (u, v) => spin(-H - dx, r0 + (r1 - r0) * v, u), c, () => [-1, 0, 0]));
    G.into(g, skin(N, 5, (u, v) => { const a = (v * PI) / 2; return spin(-H + 0.075 * (1 - cos(a)), 0.735 + 0.075 * sin(a) - crimp(u, 0.012 * v), u); }, blue, (p) => [-0.5, p[1], p[2]]));
    G.into(g, skin(N, 6, (u, v) => spin(-H + 0.075 + (2 * H - 0.075) * v, 0.81 + 0.04 * v - crimp(u, capDepth(v)), u), blue, out));
    G.into(g, skin(N, 1, (u, v) => spin(H, 0.85 - 0.028 * v - crimp(u, 0.085), u), steel, () => [1, 0, 0]));
    G.into(g, skin(N, 3, (u, v) => spin(H - 0.26 * v, 0.822 - 0.05 * v - crimp(u, 0.085 * (1 - v)), u), steel, (p) => [0, -p[1], -p[2]]));
    G.into(g, skin(40, 1, (u, v) => spin(H - 0.26, 0.0001 + 0.775 * v, u), steel, () => [1, 0, 0])); G.into(g, skin(40, 1, (u, v) => spin(H - 0.25, 0.0001 + 0.6 * v, u), '#bfe3f7', () => [1, 0, 0]));
    G.into(g, at(G.extrude(G.star(0.33, 0.15), 0.03, '#ffd23f', '#f0a81c'), face(-1, H + 0.008)));
    for (let i = 0; i < 10; i++) G.into(g, at(G.extrude(G.star(0.062, 0.03), 0.012, '#ffffff'), face(-1, H + 0.004), M.rz((i / 10) * T), M.t(0, 0.615, 0)));
    return g;
  }
  function skateWheel() {
    const pr = []; // half profile, hub side to tread, then mirrored
    const half = [[0.4, 0.25], [0.46, 0.262], [0.53, 0.298], [0.6, 0.33], [0.66, 0.345], [0.72, 0.342], [0.78, 0.318], [0.825, 0.27], [0.846, 0.2], [0.85, 0.15], [0.85, 0.1], [0.85, 0.05]];
    for (const [r, x] of half) pr.push([r, x]); pr.push([0.85, 0]); for (const [r, x] of half.slice().reverse()) pr.push([r, -x]);
    const swirl = (x, y, z) => { const k = sin(Math.atan2(z, x) * 3 + y * 7 + sin(hypot(x, z) * 9) * 0.8); return MC.mix('#fdf9f0', '#35c9e8', clamp((k - 0.12) * 3.2, 0, 1)); };
    const turn = M.rz(PI / 2), g = at(G.lathe(pr, swirl, 200), turn);
    for (const sd of [1, -1]) {
      const ring = (r0, r1, x0, x1, c) => G.into(g, skin(48, 2, (u, v) => spin(sd * (x0 + (x1 - x0) * v), r0 + (r1 - r0) * v, u), c, () => [sd, 0, 0]));
      const wall = (r, x0, x1, c, inw) => G.into(g, skin(48, 1, (u, v) => spin(sd * (x0 + (x1 - x0) * v), r, u), c, (p) => [0, inw * p[1], inw * p[2]]));
      ring(0.33, 0.405, 0.265, 0.25, '#ef4336'); wall(0.33, 0.265, 0.2, '#b52a24', -1); // core
      ring(0.275, 0.33, 0.215, 0.215, '#c9d2dc'); ring(0.165, 0.275, 0.2, 0.2, '#ffd23f'); ring(0.105, 0.165, 0.215, 0.215, '#c9d2dc'); wall(0.105, 0.215, 0.05, '#7d8794', -1); // bearing
      ring(0.0001, 0.105, 0.05, 0.05, '#3a3348');
      for (let i = 0; i < 12; i++) G.into(g, ball(0.012, 0.017, 0.017, '#eef3f7', sd * 0.203, cos((i / 12) * T) * 0.22, sin((i / 12) * T) * 0.22, 8, 6));
    }
    return g;
  }

  // a wheel from the stone age (it goes with the dino suit): one chunky ring of stone with an open hole, its edges hewn off in big flat strokes, a few bold cracks. Drawn, not photographed: clean colours, no grain
  const ROCK = 0.33, HOLE = 0.25, HEWN = (() => { const L = []; let q = 23; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647; for (const s of [1, -1]) for (let i = 0; i < 9; i++) { const k = 0.6 + rnd() * 0.5, l = hypot(k, 1), d = i % 3 === 1 ? 0.085 : 0.035 + rnd() * 0.03; L.push({ s, a: ((i + 0.15 + rnd() * 0.6) / 9) * T, x: k / l, r: 1 / l, d: (k * ROCK + R - 0.03) / l - d }); } for (let i = 0; i < 12; i++) L.push({ s: 0, a: ((i + rnd() * 0.5) / 12) * T, x: (rnd() - 0.5) * 0.05, r: 1, d: R - 0.004 - rnd() * 0.012 }); return L; })();
  const RIM = [[0, HOLE], [0.12, HOLE], [0.24, HOLE + 0.002], [0.288, HOLE + 0.014], [0.318, HOLE + 0.04], [ROCK, HOLE + 0.08], [ROCK, 0.45], [ROCK, 0.58], [ROCK, 0.65], [ROCK, 0.7], [ROCK, 0.745], [0.329, 0.785], [0.318, 0.815], [0.3, 0.836], [0.272, 0.848], [0.23, 0.85], [0.18, 0.85], [0.09, 0.85], [0, 0.85]];
  const rockTop = (x) => (abs(x) < 0.2 ? R - 0.009 : R - 0.009 - (abs(x) - 0.2) * 0.55);
  function* stoneWheel() { // carved in small steps: it takes longer than one picture (js/mouse.js, work)
    const M1 = (n, c) => (MC.as ? MC.as(n, c) : c), STONE = MC.col('#8f9299'), LIGHT = MC.col('#b9bcc0'), DARK = '#6a6d77', LINE = '#4f5160', g = G.empty(), n = RIM.length - 1;
    // the cross-section all the way round; every stroke of the chisel takes a flat slice off it. Gives [x, r, how much was taken]
    const near = new Map(), close = (a) => { let L = near.get(a); if (!L) near.set(a, (L = HEWN.map((p) => [p, cos(a - p.a)]).filter((q) => q[1] >= 0.7))); return L; }; // the strokes that can reach this side of the wheel
    const cut = (s, v, a, raw) => { const q = v * n, i = Math.min(n - 1, Math.floor(q)), f = q - i; let x = MC.lerp(RIM[i][0], RIM[i + 1][0], f), r = MC.lerp(RIM[i][1], RIM[i + 1][1], f), w = 0; if (r > 0.6 && !raw) for (let k = 0; k < 2; k++) for (const [p, c] of close(a)) { if (p.s && p.s !== s) continue; const o = p.x * (p.s ? x : x * s) + p.r * r * c - p.d; if (o > 0) { r -= o * p.r; if (p.s) { x -= o * p.x; w = max(w, o); } } } return [x, r, w]; };
    for (const s of [1, -1]) {
      const NU = 150, NV = 29, V7 = (v) => { const q = v * NV; return (q < 7 ? q : 7 + (q - 7) / 2) / n; }, hint = (p) => { const r = hypot(p[1], p[2]), k = r < HOLE + 0.06 ? -1 : r > 0.75 ? 1 : 0; return [s * max(0, abs(p[0]) - 0.2) * 7, (k * p[1]) / r, (k * p[2]) / r]; };
      const make = (raw) => skin(NU, NV, (u, v) => { const [x, r] = cut(s, V7(v), u * T, raw); return spin(s * x, r, u); }, '#ffffff', hint), h = make(); yield; const h0 = make(true); yield;
      // Light and colour of a hewn place melt into the rest over a hand's breadth, so its edges are soft lines. Hewn places are lighter, the hole is darker, broad soft washes lie over the rest
      const done = new Map(); for (let i = 0; i < h.p.length; i += 3) {
        const e = i / 3, sq = Math.floor(e / 6), j = Math.floor(sq / NU), own = j * (NU + 1) + (sq - j * NU) + [0, 1, NU + 2, 0, NU + 2, NU + 1][e % 6], old = done.get(own); if (i % 27000 === 0) yield; if (old !== undefined) { for (let k = 0; k < 3; k++) { h.n[i + k] = h.n[old * 3 + k]; h.c[e * 4 + k] = h.c[old * 4 + k]; } continue; } done.set(own, e); // every corner belongs to six triangles: worked out once
        const x = h.p[i], y = h.p[i + 1], z = h.p[i + 2], r = hypot(y, z), a = Math.atan2(z, y), took = hypot(x - h0.p[i], y - h0.p[i + 1], z - h0.p[i + 2]); let W = Math.exp(-took * 130), L = 0; const N = [h0.n[i] * W, h0.n[i + 1] * W, h0.n[i + 2] * W];
        if (r > 0.55) for (const p of HEWN) { if (p.s && p.s !== s) continue; const c = cos(a - p.a); if (c < 0.6) continue; const w = Math.exp(min(0, p.x * (p.s ? abs(x) : x) + p.r * r * c - p.d) * 130); W += w; if (p.s) L += w; N[0] += w * p.x * (p.s || 1); N[1] += w * p.r * cos(p.a); N[2] += w * p.r * sin(p.a); }
        const l = hypot(...N) || 1; for (let k = 0; k < 3; k++) h.n[i + k] = N[k] / l;
        const inner = clamp((HOLE + 0.075 - r) * 22, 0, 1) * clamp((abs(x) - 0.27) * 25, 0, 1), wash = clamp(0.5 + 1.6 * sin(y * 4.1 + x * 2 + 1) * sin(z * 3.7 - y * 1.6), 0, 1), c = r < HOLE + 0.012 ? MC.col(DARK) : MC.mix(MC.mix(STONE, '#a2a5a9', wash * 0.8), LIGHT, max(min(1, L / W), inner)); for (let k = 0; k < 3; k++) h.c[(i / 3) * 4 + k] = c[k];
      }
      yield; G.into(g, h);
      const line = (L, w, m) => G.into(g, G.tube(L.map(([v, a]) => { const [x, r] = cut(s, v, a); return spin(s * (x + 0.001), r, a / T); }), (t) => w * (1 - 0.85 * t) + 0.002, M1('MATTE', m || LINE), 6)), V = (r) => { for (let i = 5; i < n; i++) if (r <= RIM[i + 1][1]) return (i + (r - RIM[i][1]) / (RIM[i + 1][1] - RIM[i][1] || 1)) / n; return 1; };
      // two bold cracks on each side, broad at the edge and thin at the end, one of them with a branch
      for (const [a, k] of s > 0 ? [[0.75, 1], [3.6, -1]] : [[2.0, 1], [5.1, -1]]) { line([[V(0.79), a], [V(0.7), a + 0.05 * k], [V(0.63), a + 0.02 * k], [V(0.55), a + 0.15 * k], [V(0.49), a + 0.14 * k], [V(0.42), a + 0.3 * k]], 0.021); line([[V(0.63), a + 0.02 * k], [V(0.585), a - 0.06 * k], [V(0.53), a - 0.075 * k]], 0.012); }
      for (const [r, a, l] of [[0.6, 1.55, 0.1], [0.53, 1.72, 0.065], [0.56, 2.75, 0.09], [0.47, 4.35, 0.08], [0.6, 4.5, 0.11], [0.57, 5.95, 0.09], [0.48, 6.1, 0.06]]) G.into(g, at(ball(0.006, l / 2, 0.014, M1('MATTE', DARK), 0, 0, 0, 10, 8), M.t(s * (ROCK + 0.001), cos(a) * r, sin(a) * r), M.rx(a + 0.5)));
    }
    return g;
  }

  MC.WARD = { skin, spin, out, face, ball, at, mirror }; // for the rooms' rewards: js/wardrobe-<room>.js

  // ---------- the lists shown on the customize screen ----------
  MC.FURS = [
    { id: 'rolliko', name: 'Rolliko brown', fur: '#b99b78', dark: '#95795a' },
    { id: 'lilac', name: 'Lilac', fur: '#a893d6', dark: '#8d78c2' }, { id: 'grey', name: 'House grey', fur: '#9ba1ab', dark: '#7b818d' },
    { id: 'brown', name: 'Field brown', fur: '#a87b55', dark: '#865d3e' }, { id: 'chocolate', name: 'Chocolate', fur: '#74493a', dark: '#573327' },
    { id: 'fawn', name: 'Fawn', fur: '#e3a460', dark: '#c58443' }, { id: 'cream', name: 'Cream', fur: '#f6dcae', dark: '#e0bf88' },
    { id: 'white', name: 'White', fur: '#fbf8f5', dark: '#ddd8dc' }, { id: 'black', name: 'Black', fur: '#544d5e', dark: '#3b3545' },
  ];
  // Every accessory is an outfit of two pieces: something for his head (geom, with size, pos, tilt) and something for his body (body(K); scarf and cape have ends that
  // swing). rank: where his rank as a Star Scout is worn (js/ranks.js). sleeve(t), leg(t): the colour of the cloth along his arm or leg (0 = shoulder or hip, 1 = hand or foot), or 0 for fur. ears: a little more room between them
  const CROWN = [0, 0.448, -0.005], B = 1.16, upTo = (k, c) => (t) => (t < k ? c : 0);
  // ---------- the skater: colours of the skateboard wheel. Helmet in the head's own coordinates; the pads are engine parts that follow his joints (capOn in mouse.js) ----------
  const TEAL = '#35c9e8', CREAM = '#fdf9f0', NAVY = '#3a3358', shiny = (c) => cloth(c, 'TOYSHINE');
  const overHelmet = (x, t, d) => { const O = [0, 0.316, 0.03], Q = [0.316, 0.322, 0.302], k = Math.sqrt(1 - (x / Q[0]) ** 2), n = V.norm([x / Q[0] ** 2, sin(t) * k / Q[1], -cos(t) * k / Q[2]]); return [x + n[0] * d, O[1] + sin(t) * k * Q[1] + n[1] * d, O[2] - cos(t) * k * Q[2] + n[2] * d]; }; // over the top from front to back, x to the side
  function helmet(K) {
    const O = [0, 0.316, 0.03], Q = [0.316, 0.322, 0.302], soft = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
    const edge = (a) => { const b = abs(((a + PI) % T + T) % T - PI); return MC.lerp(0.482, 0.285, soft((b - 1.72) / 0.8)); }; // high over his brows and ears, low at the back
    const pt = (a, el, d = 0) => { const c = max(0, cos(el)), n = V.norm([sin(a) * c / Q[0], sin(el) / Q[1], -cos(a) * c / Q[2]]); return [O[0] + sin(a) * c * Q[0] + n[0] * d, O[1] + sin(el) * Q[1] + n[1] * d, O[2] - cos(a) * c * Q[2] + n[2] * d]; }, low = (a) => Math.asin((edge(a) - O[1]) / Q[1]), out = (p) => [p[0], p[1] - O[1], p[2] - O[2]];
    const g = K.surf(56, 18, (u, v) => { const a = u * T, e = low(a); return pt(a, e + (PI / 2 - e) * v); }, shiny(TEAL), out);
    const rim = []; for (let i = 0; i <= 64; i++) { const a = (i / 64) * T; rim.push(pt(a, low(a), -0.004)); } G.into(g, G.tube(rim, 0.019, shiny('#ef4336'), 9)); // a soft red bumper round the edge
    const over = overHelmet; // plain and shiny: his rank is painted on the back of it
    for (const s of [-1, 1]) for (const [x, t, w, l] of [[0.124, 1.22, 0.025, 0.22], [0.124, 1.86, 0.026, 0.26], [0.202, 1.45, 0.024, 0.25]]) { // air slots: long rounded hollows with a soft frame
      const spot = (r, q, d) => { const c = cos(q), z = sin(q); return over(s * x + r * w * Math.sign(c) * abs(c) ** 0.8, t + r * l * Math.sign(z) * abs(z) ** 0.8, d); }, frame = []; for (let i = 0; i <= 30; i++) frame.push(spot(1, (i / 30) * T, 0.006));
      G.into(g, K.surf(28, 4, (u, v) => spot(v, u * T, 0.0085), shiny('#1d3f58'), out)); G.into(g, G.tube(frame, 0.0105, shiny('#1fa5c6'), 7)); }
    // the strap: in front of his ears, down his cheeks, under his chin; two rivets and a buckle
    const strap = (q, z, d) => K.head([0, 0.2, MC.lerp(-0.04, -0.125, soft((0.6 - sin(q)) / 1.6)) + z], [cos(q), sin(q), 0], d), a0 = 0.86, a1 = -PI - 0.86;
    G.into(g, K.surf(70, 6, (u, v) => strap(a0 + (a1 - a0) * u, (v - 0.5) * 0.034, 0.002 + 0.009 * (1 - abs(v * 2 - 1) ** 4)), cloth(NAVY, 'FABRIC'), (p) => [p[0], p[1] - 0.2, 0]));
    for (const s of [-1, 1]) { const p = pt(s * 1.3, low(s * 1.3) + 0.06, 0.004); G.into(g, ball(0.017, 0.017, 0.017, shiny('#ffd23f'), p[0], p[1], p[2], 12, 10)); }
    return g;
  }
  function jointPad(K) { // the limb is a tube of radius 1 along z, the outside of the bend is +y
    const at2 = (r, q, h) => { const f = 1.1 * r * cos(q), l = 1.22 * r * sin(q), R1 = h(r); return [sin(f) * R1, cos(f) * R1, l]; }, up = (p) => [p[0], p[1], p[2] * 0.5], puff = (r) => 1.0 + 0.46 * max(0, 1 - r ** 2.8) ** 0.55;
    const g = K.surf(26, 9, (u, v) => at2(v, u * T, puff), shiny(TEAL), up); G.into(g, K.surf(22, 5, (u, v) => at2(v * 0.52, u * T, (r) => puff(r) + 0.09 * max(0, 1 - (r / 0.52) ** 4) ** 0.5), shiny(CREAM), up)); const ring = []; for (let i = 0; i <= 30; i++) ring.push(at2(1, (i / 30) * T, () => 1.04)); G.into(g, G.tube(ring, 0.15, shiny('#ef4336'), 7)); return g;
  }
  const band = (a, b, c) => (t) => (t > a && t < b ? c : 0);
  MC.ACCESSORIES = [
    { id: 'star', name: 'Star cap and bandana', rank: { on: 'hat', y: 0.035, e: 0.36, r: 0.086 }, geom: starCap, pos: [0, 0.45, 0.012], tilt: [0, -0.1], body: bandana },
    { id: 'none', name: 'Nothing', rank: { on: 'body', y: 0.352, a: -0.6, stiff: true, up: 0.013, r: 0.035, high: 0.8, pin: [0.077, '#e8322b'], fill: plastic('#ffd23f'), edge: plastic('#e8951a') }, tuft: true },
    { id: 'scarf', name: 'Woolly hat and scarf', rank: { on: 'sc1', y: 0.315, r: 0.073 }, scarf: true, geom: woolHat, pos: [0, 0.425, 0.012], tilt: [0.03, -0.08] }, { id: 'tophat', name: 'Top hat and waistcoat', rank: { on: 'hat', y: 0.216, r: 0.075 }, geom: topHat, size: B, pos: [0, 0.452, -0.005], tilt: [0.05, -0.08], ears: 0.38, body: waistcoat, sleeve: upTo(2, '#fffaf0') },
    { id: 'straw', name: 'Straw hat and dungarees', rank: { on: 'body', y: 0.31, skin: 0.027, r: 0.054 }, geom: strawHat, size: B, pos: CROWN, tilt: [0.1, 0.02], ears: 0.42, body: overalls, sleeve: upTo(0.72, '#d9463c'), leg: upTo(0.86, '#4a7fc4') }, { id: 'beret', name: 'Beret and sailor shirt', rank: { on: 'hat', lay: onBeret, out: (p) => [p[0], p[1] - 0.06, p[2]], r: 0.062, from: 0.3 }, geom: beret, size: B, pos: CROWN, tilt: [0.02, 0], ears: 0.36, body: sailorShirt, sleeve: (t) => (t < 0.8 ? (Math.floor(t * 9) & 1 ? '#fffaf0' : '#2f55a8') : 0) },
    { id: 'cape', name: 'Crown and cape', rank: { on: 'cape', y: 0.225, r: 0.105, fill: MC.as ? MC.as('MATTE', '#ffd23f') : '#ffd23f', edge: MC.as ? MC.as('MATTE', '#e39a1c') : '#e39a1c', high: 0.7 }, cape: true, geom: crown, pos: [0, 0.462, -0.005], tilt: [0.06, -0.08], body: royalCollar }, { id: 'dino', name: 'Dino suit', rank: { on: 'body', y: 0.255, skin: 0.0252, r: 0.084, high: 0, fill: '#4fb957', edge: '#2f8f3f', line: 0.05 }, geom: dino, pos: [0, 0, 0], tilt: [0, 0], ears: 0.42, body: dinoSuit, sleeve: upTo(2, plush('#58c65a')), leg: upTo(0.9, plush('#58c65a')) },
    { id: 'propeller', name: 'Propeller cap and stripes', rank: { on: 'body', y: 0.255, skin: 0.0165, r: 0.068, high: 0, fill: '#ffd23f', edge: null }, geom: beanie, spin: propeller, spinY: 0.282, size: B * 0.98, pos: [0, 0.436, 0], tilt: [0.04, -0.06], ears: 0.44, body: partyShirt, sleeve: (t) => (t < 0.52 ? '#ef4336' : t < 0.62 ? '#fff6e0' : 0) }, { id: 'fez', name: 'Fez and bazaar vest', rank: { on: 'hat', y: 0.12, r: 0.075 }, geom: fez, size: B * 0.667, pos: [0, 0.528, -0.002], tilt: [0.04, -0.08], ears: 0.32, body: bazaarVest },
    { id: 'skater', name: 'Skate helmet and pads', rank: { on: 'hat', a: PI, lay: (x, y, d) => overHelmet(x, PI - 0.47 - y / 0.312, d), out: (p) => [p[0], p[1] - 0.316, p[2] - 0.03], r: 0.082, high: 0.12, fill: [1, 1, 1, 0.32], edge: null }, geom: helmet, pos: [0, 0, 0], tilt: [0, 0], ears: 0.5, pad: jointPad, sleeve: band(0.34, 0.7, NAVY), leg: band(0.3, 0.86, NAVY) },
  ];
  // half: half its thickness; top: the shape of its rolling surface (left out for the cheeses, which share one)
  const metal = { gloss: 0.75, shine: 45, rim: 0.45, metal: 0.92, mat: MC.MAT ? MC.MAT.STEEL : 0 };
  // the wheels in the order of the outfits they belong to (star cap, nothing, woolly hat, top hat, straw hat, beret, crown, dino, propeller cap, fez, skate helmet), then the rewards of the rooms. Most are skins (js/skins.js): a simple shape with a painted relief
  const K = MC.SKINS;
  MC.WHEELS = [
    K.cheddar,
    { id: 'cap', name: 'Bottle cap', geom: bottleCap, half: 0.24, look: { ...metal, metal: 0.25, mat: MC.MAT ? MC.MAT.TIN : 0 }, top: capTop },
    K.ice, K.blue, K.hay, K.brie, K.ring,
    { id: 'stone', name: 'Stone wheel', geom: stoneWheel, half: ROCK, look: { gloss: 0.15, shine: 20, rim: 0.2, mat: MC.MAT ? MC.MAT.ROCK : 0 }, top: rockTop },
    K.lolly, K.quarter,
    { id: 'skate', name: 'Skateboard wheel', geom: skateWheel, look: { mat: MC.MAT ? MC.MAT.MATTE : 0 }, top: skateTop },
  ];
})();
