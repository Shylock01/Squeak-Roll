// wardrobe-girlsroom.js: the reward for all 25 crumbs of the Girl's Bedroom: a daisy cap with feelers, butterfly wings on a soft waistcoat, and a daisy to roll on.
// How such a pair works: js/wardrobe-bedroom.js.
(function () {
  const MC = globalThis.MC, { M, G } = MC, { skin, spin, out, face, ball, at, mirror } = MC.WARD, { sin, cos, PI, abs, max } = Math, T = PI * 2;
  const felt = (c) => (MC.as ? MC.as('FELT', c) : c), sat = (c) => (MC.as ? MC.as('TIN', c) : c), ROSE = '#ee6f9f', RASP = '#c2447a', WHITE = '#fffaf2', MINT = '#7fd8c0', MINTD = '#4fbfa3', PINK = '#ffb3cf';

  // a daisy worn as a cap: petals all round, a round middle on top, two feelers with a ball at the end
  function daisyCap() {
    const g = G.lathe([[0.0001, 0.176], [0.07, 0.17], [0.13, 0.142], [0.175, 0.09], [0.196, 0.03], [0.198, 0.0], [0.0001, 0]], felt(MINT), 36); G.into(g, at(G.torus(0.198, 0.014, felt(MINTD), 40, 8), M.t(0, 0.008, 0)));
    for (let i = 0; i < 11; i++) { const a = (i / 11) * T; G.into(g, at(ball(0.052, 0.021, 0.098, felt(i % 2 ? WHITE : '#fff0ea'), 0, 0, 0, 16, 10), M.ry(a), M.t(0, 0.105, -0.166), M.rx(-0.82))); }
    G.into(g, ball(0.082, 0.05, 0.082, felt(ROSE), 0, 0.17, 0, 24, 12)); for (let i = 0; i < 8; i++) { const a = (i / 8) * T; G.into(g, ball(0.012, 0.008, 0.012, felt(RASP), cos(a) * 0.045, 0.211, sin(a) * 0.045, 8, 6)); }
    for (const s of [1, -1]) { const p = []; for (let i = 0; i <= 12; i++) { const t = i / 12; p.push([s * (0.045 + 0.13 * t * t + 0.02 * t), 0.2 + 0.2 * sin(t * PI * 0.52), -0.035 - 0.075 * t]); } G.into(g, G.tube(p, 0.0105, sat(RASP), 8)); const e = p[12]; G.into(g, ball(0.031, 0.031, 0.031, sat(ROSE), e[0], e[1] + 0.012, e[2], 16, 12)); }
    return g;
  }

  // a mint waistcoat with a pink edge, and two pairs of wings on his back
  function wings(K) {
    const g = K.patch(0.12, 0.5, 0.2, T - 0.2, 0.016, K.cloth(MINT), 56, 18); G.into(g, K.hem(0.122, 0.2, T - 0.2, 0.019, 0.012, K.cloth(ROSE), 50)); G.into(g, K.hem((a) => 0.498, 0.2, T - 0.2, 0.02, 0.0125, K.cloth(ROSE), 44));
    for (const s of [0.2, T - 0.2]) { const p = []; for (let i = 0; i <= 12; i++) p.push(K.on(s, 0.122 + (0.376 * i) / 12, 0.019)); G.into(g, G.tube(p, 0.012, K.cloth(ROSE), 6)); }
    { const p = K.on(0, 0.4, 0.034); for (const s of [1, -1]) G.into(g, at(ball(0.052, 0.034, 0.018, K.cloth(ROSE), 0, 0, 0, 14, 10), M.t(p[0] + s * 0.048, p[1], p[2]), M.rz(s * 0.25))); G.into(g, ball(0.021, 0.024, 0.02, K.cloth(RASP), ...p, 12, 8)); }
    const lobe = (x, y, a, rx, ry, c, z) => at(G.sphere(1, sat(c), 24, 12), M.t(x, y, z), M.rz(a), M.s(rx, ry, 0.0135)), one = G.merge(lobe(0.235, 0.115, 0.6, 0.232, 0.142, ROSE, 0), lobe(0.19, -0.085, -0.45, 0.17, 0.108, PINK, 0.004), lobe(0.3, 0.16, 0.6, 0.098, 0.062, WHITE, 0.0075), lobe(0.3, 0.16, 0.6, 0.098, 0.062, WHITE, -0.0075), lobe(0.235, -0.105, -0.45, 0.06, 0.042, MINT, 0.0115), lobe(0.235, -0.105, -0.45, 0.06, 0.042, MINT, -0.0035), ball(0.02, 0.02, 0.012, sat(WHITE), 0.41, 0.2, 0.008, 10, 8));
    const b = K.on(PI, 0.4, 0.03); for (const s of [1, -1]) G.into(g, G.xf(one, M.mul(M.t(b[0] + s * 0.012, b[1], b[2] + 0.004), M.s(s, 1, 1), M.ry(-0.42)))); G.into(g, at(G.capsule(0.026, 0.2, sat(RASP), 14, 10), M.t(b[0], b[1], b[2] + 0.008), M.rx(0.12))); void max; return g;
  }

  // a daisy lying on its side: white petals and a rose middle on both faces, a mint tread with little hearts
  const HALF = 0.34, RAD = 0.85, top = (x) => { x = abs(x); return x < 0.25 ? RAD : RAD - ((x - 0.25) / 0.09) ** 2 * 0.05; };
  function daisyWheel() {
    const g = skin(72, 10, (u, v) => { const x = -HALF + 2 * HALF * v; return spin(x, top(x), u); }, sat(MINT), out);
    for (const s of [1, -1]) {
      G.into(g, skin(60, 3, (u, v) => spin(s * (HALF - 0.035 * (1 - v)), 0.0001 + 0.8 * v, u), sat(MINTD), () => [s, 0, 0]));
      for (let i = 0; i < 12; i++) { const a = (i / 12) * T; G.into(g, at(G.sphere(1, sat(i % 2 ? WHITE : '#fff0ea'), 18, 10), M.t(s * (HALF - 0.02), 0, 0), M.rx(a), M.t(0, 0.49, 0), M.s(0.052, 0.27, 0.118))); }
      G.into(g, at(G.sphere(1, sat(ROSE), 28, 14), M.t(s * (HALF - 0.01), 0, 0), M.s(0.075, 0.235, 0.235))); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.16 * Math.sqrt(i / 9); G.into(g, ball(0.012, 0.022, 0.022, sat(RASP), s * (HALF + 0.066 - r * r * 1.4), cos(a) * r, sin(a) * r, 8, 6)); }
      G.into(g, G.xf(G.torus(0.815, 0.022, sat(WHITE), 64, 8), M.mul(M.t(s * (HALF - 0.012), 0, 0), M.rz(PI / 2))));
    }
    for (let i = 0; i < 14; i++) { const a = (i / 14) * T; G.into(g, G.xf(G.heart(0.105, 0.02, sat(i % 2 ? WHITE : ROSE), sat(i % 2 ? WHITE : ROSE)), M.mul(M.rx(a), M.t(i % 2 ? 0.1 : -0.1, RAD + 0.002, 0), M.rx(-PI / 2)))); } void face; void mirror; return g;
  }
  MC.ACCESSORIES.push({ id: 'butterfly', name: 'Daisy cap and butterfly wings', unlock: 'girlsroom', geom: daisyCap, size: 1.14, pos: [0, 0.452, -0.002], tilt: [0.05, -0.05], ears: 0.38, body: wings, sleeve: (t) => (t < 0.42 ? MINT : t < 0.5 ? ROSE : 0) });
  MC.WHEELS.push({ id: 'daisy', name: 'Daisy', unlock: 'girlsroom', geom: daisyWheel, half: HALF, top, look: { gloss: 0.5, shine: 45, rim: 0.3, mat: MC.MAT ? MC.MAT.MATTE : 0 } });
})();
