// wardrobe-bedroom.js: two pairs from Boy's Bedroom. The toy soldier with his drum is there from the start; the racing driver (helmet, leather jacket, racing wheel with
// chrome rims) is the reward for all 25 crumbs. Every room has such a reward, one outfit and one wheel that belong together: `unlock: '<room id>'` keeps them locked (a black silhouette on the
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
    for (const [y0, dip] of [[0.198, 0.092], [0.198, 0.122]]) { const p = []; for (let i = 0; i <= 16; i++) { const q = i / 16, a = (q - 0.5) * 2.7, y = y0 - dip * sin(q * PI) ** 0.8, r = wall(y) + 0.007; p.push([r * sin(a), y, -r * cos(a)]); } G.into(g, G.tube(p, 0.0075, tin(GOLD), 6)); }
    G.into(g, mirror(ball(0.018, 0.018, 0.018, tin(GOLD), wall(0.198) * sin(1.35) + 0.006, 0.2, -wall(0.198) * cos(1.35) - 0.004, 12, 8)));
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
    G.into(g, K.hem(0.168, -PI, PI, 0.026, 0.021, w, 50)); { const p = K.on(0, 0.168, 0.05); G.into(g, G.xf(G.rbox(0.07, 0.056, 0.016, 0.007, GOLD, 3), M.t(...p))); const q = K.on(0, 0.297, 0.05); G.into(g, ball(0.024, 0.024, 0.012, GOLD, ...q, 14, 10)); /* a round stud: a star there would look like a second rank */ }
    for (const y of [0.42, 0.365, 0.225]) for (const a of y > 0.3 ? [-0.2, 0.2] : [-0.3, 0.3]) { const p = K.on(a, y, 0.026); G.into(g, ball(0.0135, 0.0135, 0.009, GOLD, ...p, 10, 8)); }
    for (const s of [1, -1]) { const p = K.on(s * 1.5, 0.468, 0.012); G.into(g, ball(0.062, 0.017, 0.055, GOLD, p[0] + s * 0.012, p[1], p[2], 16, 8)); for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 2.7 + (s > 0 ? 0 : PI); G.into(g, G.xf(G.cyl(0.008, 0.007, 0.034, '#e7a92a', 6), M.t(p[0] + s * 0.012 + cos(a) * 0.056, p[1] - 0.018, p[2] + sin(a) * 0.05))); } }
    return g;
  }
  MC.ACCESSORIES.push({ id: 'soldier', name: 'Toy soldier hat and coat', rank: { on: 'hat', y: 0.169, r: 0.046, up: 0.002, fill: tin(GOLD), edge: tin('#b9791b') }, geom: soldierHat, size: 1.16, pos: [0, 0.452, -0.005], tilt: [0.05, -0.06], ears: 0.37, body: soldierCoat, sleeve: (t) => (t < 0.74 ? RED : NAVY), leg: (t) => (t < 0.86 ? NAVY : 0) });
  MC.WHEELS.push({ id: 'drum', name: 'Toy drum', geom: toyDrum, half: HALF, top: drumTop, look: { gloss: 0.5, shine: 45, rim: 0.3, mat: MC.MAT ? MC.MAT.MATTE : 0 } });

  // ---------- the racing driver: black and orange ----------
  const { V } = MC, INKY = '#1b1a21', ORANGE = '#ff7417', WHITE = '#fffaf0', shine = (c) => tin2(c, 'TOYSHINE'), tin2 = (c, m) => (MC.as ? MC.as(m, c) : c), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), soft = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  // a helmet in his head's own coordinates (like the skate helmet): round shell down to his cheeks, open at the face, the visor pushed up
  function raceHelmet(K) {
    const O = [0, 0.312, 0.024], Q = [0.328, 0.334, 0.326], wrap = (a) => abs(((a + PI) % T + T) % T - PI);
    const edge = (a) => { const b = wrap(a); return 0.486 - 0.375 * soft((b - 0.72) / 0.86) - 0.03 * soft((b - 1.5) / 1.4); }; // over his brows, then down before his ears to the cheeks and round the back
    const wide = (y) => (y >= O[1] ? Math.sqrt(Math.max(0, 1 - ((y - O[1]) / Q[1]) ** 2)) : 1 + 0.03 * soft((O[1] - y) / 0.1) - 0.05 * soft((0.16 - y) / 0.1));
    const pt = (a, y, d = 0) => { const k = wide(y), e = 2e-3, dk = (wide(Math.min(y + e, O[1] + Q[1] - 1e-4)) - wide(y - e)) / (2 * e), n = V.norm([sin(a) / Q[0], -dk, -cos(a) / Q[2]]); return [O[0] + sin(a) * k * Q[0] + n[0] * d, y + n[1] * d, O[2] - cos(a) * k * Q[2] + n[2] * d]; }, out2 = (q) => [q[0], (q[1] - O[1]) * 0.8, q[2] - O[2]];
    const rise = (a, v) => { const y0 = edge(a), e0 = Math.asin(clamp((y0 - O[1]) / Q[1], -1, 1)); return O[1] + Q[1] * sin(e0 + (PI / 2 - e0) * v); };
    const g = K.surf(72, 30, (u, v) => pt(u * T, Math.min(rise(u * T, v), O[1] + Q[1] - 1e-5)), shine(INKY), out2);
    G.into(g, K.surf(60, 14, (u, v) => pt(u * T, Math.min(rise(u * T, v * 0.96), O[1] + Q[1] - 1e-5), -0.014), felt('#37323f'), (q) => [-q[0], (O[1] - q[1]) * 0.8, O[2] - q[2]])); // the lining
    const rim = []; for (let i = 0; i <= 90; i++) { const a = (i / 90) * T; rim.push(pt(a, edge(a), -0.004)); } G.into(g, G.tube(rim, 0.0175, shine(ORANGE), 9));
    // stripes over the top, front to back: one broad orange one between two white lines
    const over = (x, t, d) => { const k = Math.sqrt(1 - (x / Q[0]) ** 2), n = V.norm([x / Q[0] ** 2, sin(t) * k / Q[1], -cos(t) * k / Q[2]]); return [x + n[0] * d, O[1] + sin(t) * k * Q[1] + n[1] * d, O[2] - cos(t) * k * Q[2] + n[2] * d]; };
    const t0 = Math.asin((edge(0) - O[1]) / Q[1]) + 0.05, stripe = (x0, w, c, d) => G.into(g, K.surf(10, 40, (u, v) => { const q = (u - 0.5) * 2; return over(x0 + q * w, t0 + (PI - t0 - 0.12) * v, d * (1 - abs(q) ** 4) ** 0.5 - 0.002); }, shine(c), out2));
    stripe(0, 0.058, ORANGE, 0.0085); for (const x of [-1, 1]) stripe(x * 0.088, 0.0125, WHITE, 0.0075);
    // a swoosh on each side, from the visor's hinge to the back
    for (const x of [-1, 1]) G.into(g, K.surf(40, 6, (u, v) => { const q = u, w = 0.036 * Math.pow(Math.max(0, sin(PI * Math.pow(q, 0.62))), 0.55), a = x * (1.5 + 1.42 * q), y = 0.375 - 0.12 * q + 0.055 * sin(q * PI) + (v - 0.5) * 2 * w; return pt(a, y, 0.0075 * (1 - abs(v * 2 - 1) ** 4) ** 0.5 - 0.001); }, shine(ORANGE), out2));
    // the visor, pushed up over his forehead: smoked glass in an orange frame, on two round chrome hinges
    const glass = (a, h) => { const b = clamp(abs(a) / 1.42, 0, 1), c = 0.558 - 0.15 * b ** 2.6, w = 0.047 * Math.pow(1 - b ** 6, 0.5) * (1 - 0.35 * b); return pt(a, c + h * w, 0.02 + 0.012 * (1 - h * h) * (1 - b)); };
    G.into(g, K.surf(48, 8, (u, v) => glass((u - 0.5) * 2.84, (v - 0.5) * 2), shine('#4a4356'), out2)); const fr = []; for (let i = 0; i <= 72; i++) { const q = (i / 72) * T, a = cos(q) * 1.41, h = sin(q); const b = abs(a) / 1.42; fr.push(glass(a, (h < 0 ? -1 : 1) * (Math.abs(h) < 1e-6 ? 0 : 1) * Math.min(1, abs(h) * 6))); } G.into(g, G.tube(fr, 0.0095, shine(ORANGE), 7));
    for (const x of [-1, 1]) { const q = pt(x * 1.5, 0.43, 0.004); G.into(g, ball(0.03, 0.052, 0.052, shine(ORANGE), ...q, 22, 14)); G.into(g, ball(0.034, 0.03, 0.03, tin2('#f4f7fa', 'CHROME'), q[0] + x * 0.006, q[1], q[2], 16, 12)); }
    // the strap under his chin
    const strap = (q, d) => K.head([0, 0.16, -0.075], [cos(q), sin(q), 0], d); G.into(g, K.surf(50, 6, (u, v) => { const q = strap(-0.05 - (PI - 0.1) * u, 0.003 + 0.009 * (1 - abs(v * 2 - 1) ** 4)); return [q[0], q[1], q[2] + (v - 0.5) * 0.036]; }, felt('#35323d'), (q) => [q[0], q[1] - 0.16, 0]));
    return g;
  }
  // a black leather jacket: standing collar, chrome zip, an orange stripe between white lines down each side, a chequered band above the waist
  function raceJacket(K) {
    const L = (c) => K.cloth(c, 'JACKET'), BLK = L('#2a2731'), g = K.patch((a) => 0.1, (a) => 0.505 - 0.01 * cos(a), -PI, PI, 0.021, BLK, 60, 22);
    G.into(g, K.hem(0.1, -PI, PI, 0.022, 0.0175, L('#1f1d25'), 56)); G.into(g, K.hem((a) => 0.497 - 0.014 * cos(a), -PI, PI, 0.036, 0.029, BLK, 44)); G.into(g, K.hem((a) => 0.522 - 0.014 * cos(a), -PI, PI, 0.042, 0.0085, L(ORANGE), 44));
    for (const s of [1, -1]) for (const [a0, w, c] of [[0.62, 0.155, ORANGE], [0.44, 0.022, WHITE], [0.8, 0.022, WHITE]]) for (const back of [0, 1]) { const m = back ? PI - s * (a0 + 0.3) : s * a0; /* further apart on his back: there the star is sewn into the leather */ G.into(g, K.patch(0.158, (a) => 0.478 - 0.012 * cos(a), m - w, m + w, 0.0265, L(c), c === ORANGE ? 8 : 3, 18)); }
    // chequered: two rows of little squares all the way round
    const n = 26; for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) G.into(g, K.patch(0.118 + r * 0.02, 0.138 + r * 0.02, (i / n) * T - PI, ((i + 1) / n) * T - PI, 0.0285, L((i + r) % 2 ? WHITE : '#1f1d25'), 3, 1));
    const zip = []; for (let i = 0; i <= 20; i++) zip.push(K.on(0, 0.108 + 0.372 * (i / 20), 0.028)); G.into(g, G.tube(zip, 0.0085, tin2('#e9eef4', 'CHROME'), 7)); const q = K.on(0, 0.43, 0.044); G.into(g, ball(0.013, 0.024, 0.008, tin2('#e9eef4', 'CHROME'), ...q, 12, 10));
    return g;
  }
  // a racing wheel: slick black tyre with an orange line on its side, deep chrome rim with five double spokes, a brake disc behind them, an orange nut in the middle
  const RHALF = 0.33, raceTop = (x) => { x = abs(x); return 0.85 - 0.004 * (x / 0.2) ** 2 - 0.075 * Math.pow(clamp((x - 0.2) / 0.13, 0, 1), 2.2); };
  function raceWheel() {
    const g = G.empty(), rub = tin2('#24232b', 'RUBBER'), chrome = tin2('#eef3f8', 'CHROME'), dark = tin2('#4a5262', 'CHROME');
    const turn = (P, c, hint, nu = 72) => { for (const s of [1, -1]) G.into(g, skin(nu, P.length - 1, (u, v) => { const q = P[Math.round(v * (P.length - 1))]; return spin(s * q[0], q[1], u); }, c, hint ? (p) => hint(p, s) : out)); }, side = (p, s) => [s, p[1] * 0.4, p[2] * 0.4], inn = (p, s) => [s * 0.5, -p[1], -p[2]];
    const tread = []; for (let i = 0; i <= 14; i++) { const x = (i / 14) * RHALF; tread.push([x, raceTop(x)]); } turn(tread, rub, null, 84);
    const wall = []; for (let i = 0; i <= 10; i++) { const q = i / 10; wall.push([RHALF + 0.016 * sin(q * PI), 0.771 - 0.196 * q]); } turn(wall, rub, side, 84);
    const ring = (r0, r1, x, c, a0 = 0, a1 = 1, nu = 72) => { for (const s of [1, -1]) G.into(g, skin(nu, 3, (u, v) => { const q = a0 + (a1 - a0) * u; return spin(s * (x + 0.0035 * sin(v * PI)), r0 + (r1 - r0) * v, q); }, c, (p) => [s, 0, 0])); };
    ring(0.7, 0.722, RHALF + 0.0145, shine(ORANGE)); for (const k of [0, 0.5]) ring(0.632, 0.672, RHALF + 0.0155, shine(ORANGE), k + 0.04, k + 0.2, 24); // the painted line and two marks like on a real one
    // rim: a fat rolled lip, then deep in
    for (const s of [1, -1]) { const lip = []; for (let i = 0; i <= 72; i++) lip.push(spin(s * (RHALF - 0.006), 0.566, i / 72)); G.into(g, G.tube(lip, 0.024, chrome, 10)); }
    const well = []; for (let i = 0; i <= 8; i++) { const q = i / 8; well.push([RHALF - 0.02 - 0.2 * q, 0.552 - 0.045 * q]); } turn(well, chrome, inn);
    turn([[0.12, 0.51], [0.12, 0.0001]], tin2('#2c2f3a', 'MATTE'), side); turn([[0.13, 0.4], [0.142, 0.39], [0.142, 0.2], [0.13, 0.19]], dark, side); // the brake disc, with a ring of holes
    for (const s of [1, -1]) for (let i = 0; i < 20; i++) { const a = (i / 20) * T, r = i % 2 ? 0.335 : 0.265; G.into(g, ball(0.004, 0.014, 0.014, tin2('#23252e', 'MATTE'), s * 0.142, cos(a) * r, sin(a) * r, 8, 6)); }
    for (const s of [1, -1]) {
      for (let i = 0; i < 5; i++) for (const o of [-1, 1]) { const P = []; for (let k = 0; k <= 10; k++) { const q = k / 10, r = 0.09 + 0.455 * q, a = (i / 5) * T + o * (0.1 + 0.13 * q ** 1.4); P.push([s * (0.272 - 0.035 * sin(q * PI) + 0.012 * q), cos(a) * r, sin(a) * r]); } G.into(g, G.tube(P, (t) => 0.036 - 0.012 * sin(t * PI) + 0.006 * t, chrome, 10)); }
      G.into(g, ball(0.045, 0.142, 0.142, chrome, s * 0.262, 0, 0, 30, 14)); const N = []; for (let i = 0; i <= 48; i++) { const a = (i / 48) * T, r = 0.064 * (1 + 0.07 * cos(6 * a)); N.push([cos(a) * r, sin(a) * r]); }
      G.into(g, K6(s, N)); G.into(g, ball(0.014, 0.03, 0.03, chrome, s * 0.338, 0, 0, 16, 10));
    }
    // chrome lives from contrast: white where it stands out, dark blue in the depth and on the edges of the spokes (what it mirrors in this bright world is all pale)
    const id = chrome[3]; for (let i = 0; i < g.c.length / 4; i++) if (g.c[i * 4 + 3] === id && g.c[i * 4] > 0.8) { const x = abs(g.p[i * 3]), f = abs(g.n[i * 3]), k = soft((x - 0.1) / 0.17) * (0.3 + 0.7 * soft((f - 0.15) / 0.6)), c = MC.mix('#3a4356', '#ffffff', k); for (let j = 0; j < 3; j++) g.c[i * 4 + j] = c[j]; }
    return g;
  }
  const K6 = (s, N) => skin(48, 6, (u, v) => { const q = N[Math.round(u * 48)], d = [[0.285, 1], [0.32, 1], [0.329, 0.97], [0.334, 0.9], [0.336, 0.75], [0.336, 0.4], [0.336, 0.001]][Math.round(v * 6)]; return [s * d[0], q[0] * d[1], q[1] * d[1]]; }, shine(ORANGE), (p) => [s * (abs(p[0]) > 0.325 ? 1 : 0.1), p[1] * 3, p[2] * 3]); // the nut: six soft corners
  const jk = tin2('#2a2731', 'JACKET'), jo = tin2(ORANGE, 'JACKET'), jw = tin2(WHITE, 'JACKET');
  MC.ACCESSORIES.push({ id: 'racer', name: 'Racing helmet and leather jacket', rank: { on: 'body', a: PI, y: 0.335, skin: 0.0215, r: 0.082, high: 0.45, line: 0.09, fill: tin2(WHITE, 'JACKET'), edge: tin2(ORANGE, 'JACKET') }, unlock: 'bedroom', geom: raceHelmet, pos: [0, 0, 0], tilt: [0, 0], ears: 0.5, body: raceJacket, sleeve: (t) => (t > 0.86 ? 0 : t > 0.36 && t < 0.52 ? jo : (t > 0.32 && t <= 0.36) || (t >= 0.52 && t < 0.56) ? jw : jk) });
  MC.WHEELS.push({ id: 'racewheel', name: 'Racing wheel', unlock: 'bedroom', geom: raceWheel, half: RHALF, top: raceTop, look: { gloss: 0.5, shine: 60, rim: 0.3, mat: MC.MAT ? MC.MAT.MATTE : 0 } });
})();
