// wardrobe-bedroom.js: the reward for all 25 crumbs of The Big Bedroom: a toy soldier's hat and a red toy drum to roll on.
// Every room has such a pair, one accessory and one wheel that belong together: `unlock: '<room id>'` keeps them locked (a black silhouette on the
// customize screen) until every crumb of that room is found. main.js and ui.js do the rest.
(function () {
  const MC = globalThis.MC, { M, G } = MC, { skin, spin, out, face, ball, at, mirror } = MC.WARD, { sin, cos, PI, abs } = Math, T = PI * 2;
  const tin = (c) => (MC.as ? MC.as('TIN', c) : c), felt = (c) => (MC.as ? MC.as('FELT', c) : c);
  const RED = '#e2283a', GOLD = '#ffc93c', NAVY = '#2b356b', CREAM = '#fff4dc';

  // a tall hat, a little wider at the top, with a peak, gold cords, a star and a plume
  function soldierHat() {
    const g = G.lathe([[0.0001, 0.262], [0.15, 0.264], [0.192, 0.274], [0.2, 0.262], [0.199, 0.236], [0.168, 0.05], [0.167, 0.0], [0.0001, 0]], tin(NAVY), 36), wall = (y) => 0.167 + (0.032 * (y - 0.05)) / 0.186;
    G.into(g, at(G.cyl(0.204, 0.198, 0.034, tin(RED), 36, false), M.t(0, 0.247, 0))); G.into(g, at(G.torus(0.2, 0.0075, tin(GOLD), 36, 6), M.t(0, 0.226, 0))); G.into(g, at(G.torus(0.1985, 0.0065, tin(GOLD), 36, 6), M.t(0, 0.268, 0)));
    G.into(g, at(G.cyl(0.1735, 0.1735, 0.036, tin(RED), 36, false), M.t(0, 0.026, 0))); for (const y of [0.007, 0.046]) G.into(g, at(G.torus(0.1735, 0.006, tin(GOLD), 36, 6), M.t(0, y, 0)));
    // the peak over his eyes, top and underside
    for (const s of [1, -1]) G.into(g, G.grid(18, 4, (u, v) => { const a = (u - 0.5) * 2.3, k = v * cos(a * 0.68) ** 0.8, r = 0.168 + 0.098 * k; return [[r * sin(a), 0.012 - 0.036 * k * k + (s > 0 ? 0.008 : 0), -r * cos(a)], [sin(a) * 0.35 * s, s, -cos(a) * 0.35 * s]]; }, tin('#1b1d3a')));
    const rim = []; for (let i = 0; i <= 18; i++) { const a = (i / 18 - 0.5) * 2.3, k = cos(a * 0.68) ** 0.8, r = 0.168 + 0.098 * k; rim.push([r * sin(a), 0.016 - 0.036 * k * k, -r * cos(a)]); } G.into(g, G.tube(rim, 0.007, tin(GOLD), 6));
    // two cords hanging across the front, with a button at each side
    for (const [y0, dip] of [[0.198, 0.052], [0.198, 0.082]]) { const p = []; for (let i = 0; i <= 16; i++) { const q = i / 16, a = (q - 0.5) * 2.7, y = y0 - dip * sin(q * PI) ** 0.8, r = wall(y) + 0.007; p.push([r * sin(a), y, -r * cos(a)]); } G.into(g, G.tube(p, 0.0075, tin(GOLD), 6)); }
    G.into(g, mirror(ball(0.018, 0.018, 0.018, tin(GOLD), wall(0.198) * sin(1.35) + 0.006, 0.2, -wall(0.198) * cos(1.35) - 0.004, 12, 8)));
    G.into(g, at(G.extrude(G.star(0.046, 0.02), 0.016, tin(GOLD), tin('#e79d1c')), M.t(0, 0.178, -wall(0.178) - 0.011), M.rx(-0.17), M.ry(PI)));
    // the plume: a gold cup, a white tuft, a red one on top
    G.into(g, at(G.cyl(0.026, 0.016, 0.036, tin(GOLD), 14), M.t(0, 0.292, -0.168))); G.into(g, ball(0.035, 0.05, 0.035, felt('#ffffff'), 0, 0.338, -0.168, 16, 12)); G.into(g, ball(0.045, 0.068, 0.045, felt(RED), 0, 0.402, -0.168, 18, 14));
    return g;
  }

  // a tin drum lying on its side: red shell with zigzag cords, gold hoops to roll on, cream skins
  const HALF = 0.34, SHELL = 0.79, HOOP = 0.85, drumTop = (x) => { x = abs(x); return x < 0.235 ? SHELL + 0.012 : x < 0.25 ? SHELL + 0.012 + ((x - 0.235) / 0.015) * (HOOP - SHELL - 0.012) : HOOP - Math.max(0, x - 0.325) * 0.6; };
  function toyDrum() {
    const g = skin(72, 2, (u, v) => spin(-0.26 + 0.52 * v, SHELL, u), tin(RED), out);
    for (const s of [1, -1]) {
      const ring = (r0, r1, x0, x1, c, hint, nu = 72, nv = 1) => G.into(g, skin(nu, nv, (u, v) => spin(s * (x0 + (x1 - x0) * v), r0 + (r1 - r0) * v, u), c, hint));
      ring(HOOP - 0.012, HOOP, 0.24, 0.252, tin(GOLD), (p) => [-s, p[1], p[2]]); ring(HOOP, HOOP, 0.252, 0.328, tin(GOLD), out, 72, 2); ring(HOOP, HOOP - 0.012, 0.328, HALF, tin(GOLD), (p) => [s, p[1], p[2]]); ring(SHELL, HOOP - 0.012, 0.24, 0.24, tin('#d99a1e'), () => [-s, 0, 0]);
      ring(HOOP - 0.012, 0.755, HALF, HALF, tin(GOLD), () => [s, 0, 0]); ring(0.755, 0.745, HALF, 0.315, tin('#d99a1e'), (p) => [0, -p[1], -p[2]]);
      ring(0.0001, 0.75, 0.318, 0.318, CREAM, () => [s, 0, 0], 60, 4); // the skin
      // painted on it: a red ring and a gold star
      ring(0.6, 0.655, 0.3205, 0.3205, tin(RED), () => [s, 0, 0]); G.into(g, at(G.extrude(G.star(0.4, 0.17), 0.014, tin(RED), tin('#b51b2c')), face(s, 0.319))); G.into(g, at(G.extrude(G.star(0.29, 0.122), 0.022, tin(GOLD), tin('#e79d1c')), face(s, 0.319)));
      for (let i = 0; i < 10; i++) { const a = ((i + (s > 0 ? 0 : 0.5)) / 10) * T; G.into(g, ball(0.026, 0.02, 0.02, tin(CREAM), s * 0.222, cos(a) * (SHELL + 0.012), sin(a) * (SHELL + 0.012), 10, 8)); }
    }
    // the cord, up and down between the hoops
    const cord = [], N = 20, D = 5; for (let i = 0; i <= N * D; i++) { const q = i / (N * D), k = i / D, f = k - Math.floor(k), x = (Math.floor(k) % 2 ? 1 - 2 * f : 2 * f - 1) * 0.215, a = q * T; cord.push([x, cos(a) * (SHELL + 0.011), sin(a) * (SHELL + 0.011)]); }
    G.into(g, G.tube(cord, 0.0135, tin(CREAM), 6)); return g;
  }

  // red coat with white crossed belts, gold buttons and fringed shoulders
  function soldierCoat(K) {
    const red = K.cloth(RED), navy = K.cloth(NAVY), w = K.cloth('#ffffff', 'MATTE'), g = K.patch(0.085, 0.505, -PI, PI, 0.017, red, 56, 20); G.into(g, K.hem(0.087, -PI, PI, 0.02, 0.012, navy, 50)); G.into(g, K.hem((a) => 0.486 - 0.012 * cos(a), -PI, PI, 0.02, 0.026, navy, 40)); G.into(g, K.hem((a) => 0.508 - 0.012 * cos(a), -PI, PI, 0.022, 0.0065, GOLD, 40)); G.into(g, K.hem((a) => 0.463 - 0.012 * cos(a), -PI, PI, 0.03, 0.006, GOLD, 40));
    for (const s of [1, -1]) for (const o of [0, 0.028]) { const f = [], b = []; for (let i = 0; i <= 14; i++) { const q = i / 14; f.push(K.on(s * (0.95 - 1.75 * q), 0.45 - 0.285 * q - o, 0.028 + (s > 0 ? 0.004 : 0))); b.push(K.on(PI - s * (0.95 - 1.75 * q), 0.45 - 0.285 * q - o, 0.028 + (s > 0 ? 0.004 : 0))); } G.into(g, G.tube(f, 0.015, w, 6)); G.into(g, G.tube(b, 0.015, w, 6)); }
    G.into(g, K.hem(0.168, -PI, PI, 0.026, 0.021, w, 50)); { const p = K.on(0, 0.168, 0.05); G.into(g, G.xf(G.rbox(0.07, 0.056, 0.016, 0.007, GOLD, 3), M.t(...p))); const q = K.on(0, 0.297, 0.05); G.into(g, at(G.extrude(G.star(0.03, 0.013), 0.012, GOLD), M.t(...q), M.ry(PI))); }
    for (const y of [0.42, 0.365, 0.225]) for (const a of y > 0.3 ? [-0.2, 0.2] : [-0.3, 0.3]) { const p = K.on(a, y, 0.026); G.into(g, ball(0.0135, 0.0135, 0.009, GOLD, ...p, 10, 8)); }
    for (const s of [1, -1]) { const p = K.on(s * 1.5, 0.468, 0.012); G.into(g, ball(0.062, 0.017, 0.055, GOLD, p[0] + s * 0.012, p[1], p[2], 16, 8)); for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 2.7 + (s > 0 ? 0 : PI); G.into(g, G.xf(G.cyl(0.008, 0.007, 0.034, '#e7a92a', 6), M.t(p[0] + s * 0.012 + cos(a) * 0.056, p[1] - 0.018, p[2] + sin(a) * 0.05))); } }
    return g;
  }
  MC.ACCESSORIES.push({ id: 'soldier', name: 'Toy soldier hat and coat', unlock: 'bedroom', geom: soldierHat, size: 1.16, pos: [0, 0.452, -0.005], tilt: [0.05, -0.06], ears: 0.37, body: soldierCoat, sleeve: (t) => (t < 0.74 ? RED : NAVY), leg: (t) => (t < 0.86 ? NAVY : 0) });
  MC.WHEELS.push({ id: 'drum', name: 'Toy drum', unlock: 'bedroom', geom: toyDrum, half: HALF, top: drumTop, look: { gloss: 0.5, shine: 45, rim: 0.3, mat: MC.MAT ? MC.MAT.MATTE : 0 } });
})();
