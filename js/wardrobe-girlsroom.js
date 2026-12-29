// wardrobe-girlsroom.js: the reward for all 25 crumbs of the Girl's Bedroom: a daisy cap with feelers, butterfly wings on a soft waistcoat, and a macaron to roll on.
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
    { // a small daisy on the other side, so the star flower does not stand alone
      const P = []; for (let i = 0; i <= 12; i++) P.push(K.on(0.62 + 0.05 * sin((i / 12) * 2.6), 0.3 - 0.155 * (i / 12), 0.0185)); G.into(g, G.tube(P, 0.0036, K.cloth(GREEN), 6)); for (let i = 0; i < 8; i++) { const a = (i / 8) * T, q = K.on(0.62 + (cos(a) * 0.03) / 0.21, 0.322 + sin(a) * 0.03, 0.019); G.into(g, at(ball(0.0175, 0.0105, 0.005, K.cloth(WHITE), 0, 0, 0, 10, 6), M.t(...q), M.ry(-0.62), M.rz(a * 1))); } const c = K.on(0.62, 0.322, 0.022); G.into(g, ball(0.015, 0.015, 0.008, K.cloth(ROSE), ...c, 12, 8)); }
    const lobe = (x, y, a, rx, ry, c, z) => at(G.sphere(1, sat(c), 24, 12), M.t(x, y, z), M.rz(a), M.s(rx, ry, 0.0135)), one = G.merge(lobe(0.235, 0.115, 0.6, 0.232, 0.142, ROSE, 0), lobe(0.19, -0.085, -0.45, 0.17, 0.108, PINK, 0.004), lobe(0.3, 0.16, 0.6, 0.098, 0.062, WHITE, 0.0075), lobe(0.3, 0.16, 0.6, 0.098, 0.062, WHITE, -0.0075), lobe(0.235, -0.105, -0.45, 0.06, 0.042, MINT, 0.0115), lobe(0.235, -0.105, -0.45, 0.06, 0.042, MINT, -0.0035), ball(0.02, 0.02, 0.012, sat(WHITE), 0.41, 0.2, 0.008, 10, 8));
    const b = K.on(PI, 0.4, 0.03); for (const s of [1, -1]) G.into(g, G.xf(one, M.mul(M.t(b[0] + s * 0.012, b[1], b[2] + 0.004), M.s(s, 1, 1), M.ry(-0.42)))); G.into(g, at(G.capsule(0.026, 0.2, sat(RASP), 14, 10), M.t(b[0], b[1], b[2] + 0.008), M.rx(0.12))); void max; return g;
  }

  // his rank is a star flower embroidered on the waistcoat: its stem and two leaves grow from the hem
  const GREEN = '#2f9c7c'; function stem(n, { line, fill, base }) {
    const top = n > 4 ? -1.36 : -0.42, low = -4.55, at = (t) => [0.22 * sin(t * 2.6), top + (low - top) * t], L = []; for (let i = 0; i <= 14; i++) L.push(at(i / 14)); line(L, 0.085, felt(GREEN), base);
    for (const [t, s, l] of [[0.42, 1, 1], [0.62, -1, 0.95]]) { const [x, y] = at(t), P = []; for (let i = 0; i < 24; i++) { const a = (i / 24) * T, u = 0.5 - 0.5 * cos(a), w = 0.27 * sin(a) * Math.sqrt(sin(Math.max(0.001, u * PI))); P.push([x + s * l * (u * 0.95 - w * 0.35), y + l * (u * 0.55 + w)]); } if (s < 0) P.reverse(); fill(P, null, felt(GREEN), 0.004, base, 0.5); }
  }

  // a raspberry macaron: two smooth, domed shells, each with its crumbly ruffled foot, and a thick stripe of cream between them. Crumbs and icing on the shells show how it turns
  const HALF = 0.36, RAD = 0.85, SHELL = [[0.165, 0.832], [0.172, 0.845], [0.19, 0.85], [0.225, 0.848], [0.262, 0.832], [0.295, 0.795], [0.322, 0.73], [0.345, 0.63], [0.364, 0.49], [0.378, 0.32], [0.386, 0.15], [0.389, 0.0001]];
  const top = (x) => { x = abs(x); for (let i = 1; i < SHELL.length; i++) if (x <= SHELL[i][0]) return x < 0.19 ? RAD - 0.004 : MC.lerp(SHELL[i - 1][1], SHELL[i][1], (x - SHELL[i - 1][0]) / (SHELL[i][0] - SHELL[i - 1][0])); return 0.6; };
  const domeX = (r) => { for (let i = 1; i < SHELL.length; i++) if (r >= SHELL[i][1] && i > 2) return MC.lerp(SHELL[i - 1][0], SHELL[i][0], (SHELL[i - 1][1] - r) / (SHELL[i - 1][1] - SHELL[i][1])); return 0.389; };
  function macaronWheel() {
    const cake = (c) => (MC.as ? MC.as('MATTE', c) : c), crumb = (c) => (MC.as ? MC.as('CRUMB', c) : c), cream = (c) => (MC.as ? MC.as('SWISS', c) : c), MAC = '#ffa3c0', FOOT = '#ffc2d4', at2 = (v) => { const q = v * (SHELL.length - 1), i = Math.min(SHELL.length - 2, Math.floor(q)); return [0, 1].map((k) => MC.lerp(SHELL[i][k], SHELL[i + 1][k], q - i)); };
    const g = skin(96, 6, (u, v) => { const x = -0.085 + 0.17 * v; return spin(x, 0.822 + 0.012 * cos((x / 0.085) * PI * 0.5) + 0.004 * sin(u * T * 9) , u); }, cream('#fff4de'), out);
    for (const s of [1, -1]) {
      // the foot: uneven little bubbles all the way round
      const ruff = (u, v) => 0.8 + 0.05 * Math.sqrt(sin(PI * Math.min(1, 0.12 + v * 0.88))) + 0.009 * sin(u * T * 46 + v * 2 + s) + 0.006 * sin(u * T * 29 + s * 2) - 0.006;
      G.into(g, skin(184, 6, (u, v) => spin(s * (0.072 + 0.098 * v), ruff(u, v), u), crumb(FOOT), out)); G.into(g, skin(72, 1, (u, v) => spin(s * 0.073, 0.78 + 0.045 * v, u), crumb(FOOT), () => [-s, 0, 0]));
      G.into(g, skin(72, 22, (u, v) => { const [x, r] = at2(v); return spin(s * x, r, u); }, cake(MAC), (p) => [s * max(0, abs(p[0]) - 0.2) * 9, p[1], p[2]]));
      // cream icing drizzled to and fro over the shell, raspberry crumbs where they fell
      const on = (y, z) => [s * (domeX(Math.hypot(y, z)) + 0.003), y, z], pts = [], N = 110, W = (q) => 0.6 * Math.sqrt(max(0, 1 - (q * 1.02) ** 2)) + 0.03; for (let i = 0; i <= N; i++) { const q = (i / N) * 2 - 1, y = q * 0.5, z = W(q) * sin(((i / N) * 6.5 + 0.25) * PI * 2 * 0.5) * 0.95; pts.push(on(y * 0.94 - z * 0.34, z * 0.94 + y * 0.34)); } G.into(g, G.tube(pts, 0.0165, cream(WHITE), 6)); for (const e of [pts[0], pts[N]]) G.into(g, ball(0.016, 0.022, 0.022, cream(WHITE), ...e, 10, 8));
      let q = s > 0 ? 11 : 29; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647; rnd(); rnd(); for (let i = 0; i < 46; i++) { const a = rnd() * T, r = 0.76 * Math.sqrt(rnd()), z = 0.007 + 0.011 * rnd() ** 2; G.into(g, at(ball(z, z * 1.5, z, crumb(i % 3 ? RASP : '#e0447c'), 0, 0, 0, 6, 5), M.t(...on(cos(a) * r, sin(a) * r)), M.rx(a * 3))); }
    }
    return g;
  }
  MC.ACCESSORIES.push({ id: 'butterfly', name: 'Daisy cap and butterfly wings', rank: { on: 'body', y: 0.352, a: -0.7, skin: 0.0175, r: 0.046, high: 0.8, fill: felt('#ffd23f'), edge: felt(RASP), more: stem }, unlock: 'girlsroom', geom: daisyCap, size: 1.14, pos: [0, 0.452, -0.002], tilt: [0.05, -0.05], ears: 0.38, body: wings, sleeve: (t) => (t < 0.42 ? MINT : t < 0.5 ? ROSE : 0) });
  MC.WHEELS.push({ id: 'daisy' /* what saved games call this reward; it was a daisy until 1.8.13 */, name: 'Macaron', unlock: 'girlsroom', geom: macaronWheel, half: HALF, top, look: { gloss: 0.5, shine: 45, rim: 0.3, mat: MC.MAT ? MC.MAT.MATTE : 0 } });
})();
