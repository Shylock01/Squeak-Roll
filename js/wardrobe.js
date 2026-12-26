// wardrobe.js: everything the player can change about the mouse: hair colours, accessories and wheels.
// To add one, add a line to MC.FURS, MC.ACCESSORIES or MC.WHEELS at the bottom.
(function () {
  const MC = globalThis.MC, { M, V, G, clamp } = MC;
  const { sin, cos, PI, max, hypot } = Math, T = PI * 2, R = MC.WHEEL_R || 0.85;
  const glow = (c, g) => { const q = MC.col(c); return [q[0], q[1], q[2], g]; };
  const ball = (rx, ry, rz, color, x = 0, y = 0, z = 0, seg = 18, rings = 12) => G.xf(G.sphere(1, color, seg, rings), M.mul(M.t(x, y, z), M.s(rx, ry, rz)));
  const mirror = (g) => G.merge(g, G.xf(g, M.s(-1, 1, 1)));
  const at = (g, ...m) => G.xf(g, M.mul(...m));

  // ---------- hats: origin where the hat rests on his crown, front to -Z ----------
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
  function beret() {
    const k = '#2f55a8', d = '#24407f';
    return at(G.merge(at(G.torus(0.165, 0.026, d, 28, 8), M.t(0, 0.02, 0)), ball(0.265, 0.082, 0.255, k, 0.045, 0.085, 0.015, 30, 14), G.tube([[0.05, 0.15, 0.015], [0.052, 0.19, 0.015], [0.066, 0.215, 0.015]], 0.014, d, 7)), M.rz(-0.16));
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
    const k = '#58c65a', d = '#3fa548', g = G.empty(), ax = V.norm([0, 0.62, 0.78]), side = [1, 0, 0], up = V.cross(ax, side), C = [0, 0.21, 0], rad = [0.325, 0.285, 0.3], end = 1.74;
    const dir = (a, b) => V.add(V.mul(ax, cos(b)), V.add(V.mul(side, sin(b) * cos(a)), V.mul(up, sin(b) * sin(a))));
    const on = (n, k2 = 1) => [C[0] + n[0] * rad[0] * k2, C[1] + n[1] * rad[1] * k2, C[2] + n[2] * rad[2] * k2];
    G.into(g, G.grid(36, 14, (u, v) => { const n = dir(u * T, v * end); return [on(n), V.norm([n[0] / rad[0], n[1] / rad[1], n[2] / rad[2]])]; }, k));
    const rim = []; for (let i = 0; i <= 40; i++) rim.push(on(dir((i / 40) * T, end), 0.985)); G.into(g, G.tube(rim, 0.024, d, 8));
    // muzzle over his brow, with nostrils, teeth and two googly eyes
    G.into(g, ball(0.17, 0.075, 0.12, k, 0, 0.475, -0.2, 22, 12)); G.into(g, mirror(ball(0.016, 0.012, 0.012, '#2b7a38', 0.05, 0.512, -0.292, 8, 6)));
    for (const x of [-0.12, -0.072, -0.024, 0.024, 0.072, 0.12]) G.into(g, at(G.cyl(0, 0.02, 0.05, '#ffffff', 8), M.t(x, 0.412, -0.292 + Math.abs(x) * 0.42), M.rx(PI)));
    G.into(g, mirror(G.merge(ball(0.05, 0.045, 0.055, k, 0.13, 0.5, -0.11, 14, 10), ball(0.03, 0.036, 0.02, '#ffd23f', 0.142, 0.505, -0.152, 14, 10), ball(0.009, 0.03, 0.01, '#2c2140', 0.143, 0.505, -0.17, 10, 8), at(ball(0.052, 0.014, 0.03, d, 0, 0, 0, 12, 6), M.t(0.135, 0.543, -0.14), M.rz(0.35)))));
    G.into(g, at(G.cyl(0, 0.03, 0.075, '#ff9d3c', 12), M.t(0, 0.55, -0.275), M.rx(-0.35)));
    // back plates from brow to nape
    for (let i = 0; i < 7; i++) { const a = 1.72 - i * 0.42, n = V.norm([0, sin(a), cos(a)]), p = on(n, 0.97), s = [0.95, 1.35, 1.6, 1.6, 1.4, 1.1, 0.8][i]; G.into(g, at(G.cyl(0, 0.062, 0.13, '#ff9d3c', 12), M.t(p[0], p[1], p[2]), M.rx(PI / 2 - a), M.t(0, 0.05 * s, 0), M.s(0.75 * s, s, s))); }
    return g;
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
  const coinTop = (x) => R - 0.004 - max(0, Math.abs(x) - 0.17) * 0.9;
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
  function quarter() {
    const H = 0.2, si = '#cfd6df', lt = '#eaeff5', dk = '#a9b3c0', N = 100;
    // reeded edge with the copper core showing
    const g = skin(N * 4, 6, (u, v) => spin(-H + 0.03 + (2 * H - 0.06) * v, R - 0.02 * (0.5 - 0.5 * cos(u * T * N)), u), (x) => (Math.abs(x) < 0.05 ? '#d98a5a' : si), out);
    const digits = { 2: [[-0.05, 0.06], [-0.035, 0.1], [0, 0.115], [0.04, 0.1], [0.048, 0.06], [0.02, 0.01], [-0.055, -0.1], [0.06, -0.1]], 5: [[0.05, 0.11], [-0.04, 0.11], [-0.048, 0.02], [0, 0.035], [0.045, 0.01], [0.05, -0.05], [0.02, -0.1], [-0.05, -0.09]], c: [[0.045, 0.045], [0.0, 0.07], [-0.045, 0.03], [-0.048, -0.03], [0, -0.07], [0.045, -0.045]], I: [[0, 0.11], [0, -0.11]] };
    for (const sd of [1, -1]) {
      const fl = (r0, r1, x0, x1, c, n = 2) => G.into(g, skin(72, n, (u, v) => spin(sd * (x0 + (x1 - x0) * v), r0 + (r1 - r0) * v, u), c, (p) => [sd * 0.6, p[1], p[2]]));
      fl(0.0001, 0.74, H - 0.03, H - 0.03, si); fl(0.74, 0.765, H - 0.03, H, dk); fl(0.765, 0.82, H, H, lt); fl(0.82, R - 0.008, H, H - 0.03, lt);
      const F = face(sd, H - 0.03), rel = (h) => G.into(g, at(h, F));
      // a proud mouse portrait
      rel(ball(0.24, 0.205, 0.05, lt, 0, 0.1, 0, 28, 12)); rel(mirror(ball(0.15, 0.15, 0.035, lt, 0.215, 0.32, 0, 24, 10))); rel(mirror(ball(0.1, 0.1, 0.012, dk, 0.215, 0.32, 0.03, 20, 8)));
      rel(mirror(ball(0.03, 0.042, 0.02, '#6d7686', 0.085, 0.14, 0.042, 12, 8))); rel(ball(0.036, 0.028, 0.02, '#6d7686', 0, 0.065, 0.047, 12, 8)); rel(mirror(G.tube([[0.002, 0.03, 0.05], [0.035, 0.012, 0.047], [0.07, 0.03, 0.042]], 0.009, '#6d7686', 6)));
      for (const [k, x] of [['2', -0.17], ['5', 0], ['c', 0.17], ['I', 0.17]]) rel(G.tube(digits[k].map(([a, b]) => [x + a * 1.05, -0.33 + b * 1.05, 0.012]), 0.02, '#7f899a', 7));
      for (let i = 0; i < 13; i++) { const a = ((i - 6) / 13) * 4.6; rel(at(G.extrude(G.star(0.045, 0.02), 0.03, lt), M.rz(-a), M.t(0, 0.645, 0))); }
    }
    return g;
  }

  MC.WARD = { skin, spin, out, face, ball, at, mirror }; // for the rooms' rewards: js/wardrobe-<room>.js

  // ---------- the lists shown on the customize screen ----------
  MC.FURS = [
    { id: 'lilac', name: 'Lilac', fur: '#a893d6', dark: '#8d78c2' }, { id: 'grey', name: 'House grey', fur: '#9ba1ab', dark: '#7b818d' },
    { id: 'brown', name: 'Field brown', fur: '#a87b55', dark: '#865d3e' }, { id: 'chocolate', name: 'Chocolate', fur: '#74493a', dark: '#573327' },
    { id: 'fawn', name: 'Fawn', fur: '#e3a460', dark: '#c58443' }, { id: 'cream', name: 'Cream', fur: '#f6dcae', dark: '#e0bf88' },
    { id: 'white', name: 'White', fur: '#fbf8f5', dark: '#ddd8dc' }, { id: 'black', name: 'Black', fur: '#544d5e', dark: '#3b3545' },
  ];
  const CROWN = [0, 0.405, -0.02];
  // ears: how much further apart they sit to make room
  MC.ACCESSORIES = [
    { id: 'scarf', name: 'Scarf', scarf: true, tuft: true }, { id: 'tophat', name: 'Top hat', geom: topHat, pos: [0, 0.415, -0.02], tilt: [0.05, -0.1], ears: 0.38 },
    { id: 'straw', name: 'Straw hat', geom: strawHat, pos: CROWN, tilt: [0.12, 0.06], ears: 0.42 }, { id: 'beret', name: 'French beret', geom: beret, pos: CROWN, tilt: [0.02, 0], ears: 0.36 },
    { id: 'cape', name: 'Cape', cape: true, tuft: true }, { id: 'dino', name: 'Dino hat', geom: dino, pos: [0, 0, 0], tilt: [0, 0], ears: 0.42 },
    { id: 'propeller', name: 'Propeller hat', geom: beanie, spin: propeller, spinY: 0.282, pos: [0, 0.385, -0.02], tilt: [0.04, -0.06], ears: 0.44 }, { id: 'fez', name: 'Fez', geom: fez, pos: CROWN, tilt: [0.04, -0.1], ears: 0.32 },
    { id: 'none', name: 'Nothing', tuft: true },
  ];
  const cheese = (o) => () => MC.cheeseWheelGeom(o);
  // half: half its thickness; top: the shape of its rolling surface (left out for the cheeses, which share one)
  const metal = { gloss: 0.75, shine: 45, rim: 0.45, metal: 0.92, mat: MC.MAT ? MC.MAT.STEEL : 0 };
  MC.WHEELS = [
    { id: 'cheddar', name: 'Cheddar', look: { mat: MC.MAT ? MC.MAT.CHEDDAR : 0 }, geom: cheese() },
    { id: 'swiss', name: 'Swiss', look: { mat: MC.MAT ? MC.MAT.SWISS : 0 }, geom: cheese({ face: '#ffec94', rind: '#f7d468', hole: ['#eec04e', '#d79a2c'], tread: ['#eebf4c', '#d3942a'], big: 1.28, dots: false, plain: true }) },
    { id: 'gouda', name: 'Red wax Gouda', look: { mat: MC.MAT ? MC.MAT.WAX : 0 }, geom: cheese({ face: '#ffd267', rind: '#d9263a', hole: ['#f3b84a', '#e3a035'], small: 0.55, tread: null, spots: ['#f25a64', '#b5162c'], dots: '#ffe9b0' }) },
    { id: 'blue', name: 'Blue cheese', look: { mat: MC.MAT ? MC.MAT.BLUE : 0 }, geom: cheese({ face: '#fdf6e2', rind: '#ece2c8', hole: null, tread: null, spots: ['#5a86ad', '#7fa9b8'], faceSpots: true, dots: false, plain: true }) },
    { id: 'brie', name: 'Brie', look: { mat: MC.MAT ? MC.MAT.BRIE : 0 }, geom: cheese({ face: '#ffeeb0', rind: '#fffaf0', hole: null, tread: null, spots: ['#efdfbd', '#f3e6cb'], dots: false }) },
    { id: 'cap', name: 'Bottle cap', geom: bottleCap, half: 0.24, look: { ...metal, metal: 0.25, mat: MC.MAT ? MC.MAT.TIN : 0 }, top: capTop }, { id: 'skate', name: 'Skateboard wheel', geom: skateWheel, look: { mat: MC.MAT ? MC.MAT.MATTE : 0 }, top: skateTop }, { id: 'quarter', name: 'Quarter', geom: quarter, half: 0.2, look: { ...metal, mat: MC.MAT ? MC.MAT.COIN : 0 }, top: coinTop },
  ];
})();
