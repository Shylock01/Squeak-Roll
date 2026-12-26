// mouse.js: the mouse and the cheese wheel: models, posing and animation.
// Everything is posed in the "path frame": origin at st.x,y,z (the wheel's ground contact), -Z = forward, +X = right.
// Static shapes are merged meshes; arms, legs, tail and scarf ends are one soft mesh re-bent on the CPU every frame.
(function () {
  const MC = (globalThis.MC = globalThis.MC || {});
  const { M, V, G, clamp, lerp, damp, smooth } = MC;
  const { sin, cos, PI, abs, max, min, sqrt, hypot } = Math, T = PI * 2;
  let HW = 0.35; // half thickness of the wheel he is on now
  const RAD = MC.WHEEL_R || 0.85, HALF = 0.35, EDGE = 0.13, FLAT = HALF - EDGE, TOP = RAD * 2;

  const C = {
    fur: '#a893d6', furDark: '#8d78c2', cream: '#fff0dc', pink: '#ff9dbb', pinkDeep: '#ff7fa6', nose: '#ff5f8f', dark: '#2c2140',
    scarf: '#12c4b4', scarfDark: '#0aa79c', scarfTip: '#fff6e0', cape: '#e5314a', cheese: '#ffdc55', rind: '#ff7436', white: '#ffffff',
  };
  const glow = (c, g) => { const q = MC.col(c); return [q[0], q[1], q[2], g]; };
  // ellipsoid at x,y,z
  const ball = (rx, ry, rz, color, x = 0, y = 0, z = 0, seg = 18, rings = 12) => G.xf(G.sphere(1, color, seg, rings), M.mul(M.t(x, y, z), M.s(rx, ry, rz)));
  const mirror = (g) => G.merge(g, G.xf(g, M.s(-1, 1, 1)));

  // ---------- cheese wheel: axle along X, centred on the origin ----------
  // o: face, rind colours; hole / tread [inner, outer] dimple colours or null; big / small scale the holes; spots: rind patches; dots
  MC.cheeseWheelGeom = function (o) {
    o = { face: C.cheese, rind: C.rind, hole: ['#f8bb3a', '#e9962a'], tread: ['#ffe26a', '#f9b52e'], dots: C.cream, ...o };
    const g = G.empty(), N = 72, R = RAD;
    const skin = (rho, x, nr, nx, u) => { const c = cos(u * T), s = sin(u * T); return [[x, rho * c, rho * s], V.norm([nx, nr * c, nr * s])]; };
    const drip = (u) => (o.plain ? 0.69 : 0.625) + (o.plain ? 0 : 0.03 * sin(u * T * 9) + 0.018 * sin(u * T * 4 + 1));
    // profile of the tread for |x| <= HALF
    const prof = (x) => { const e = max(0, abs(x) - FLAT); return R - EDGE + sqrt(max(0, EDGE * EDGE - e * e)); };
    for (const sd of [1, -1]) {
      G.into(g, G.grid(N, 3, (u, v) => { const r = drip(u) * v; return skin(r, sd * HALF, r * 0.35, sd, u); }, o.face));
      // the rind laps over the face with a little rolled lip
      G.into(g, G.grid(N, 3, (u, v) => { const a = (v * PI) / 2; return skin(drip(u) - 0.012 + 0.02 * (1 - cos(a)), sd * (HALF - 0.004 + 0.016 * sin(a)), -cos(a), sd * (0.2 + sin(a)), u); }, o.rind));
      G.into(g, G.grid(N, 1, (u, v) => skin(lerp(drip(u) + 0.008, R - EDGE, v), sd * (HALF + 0.012 * (1 - v)), 0.1 * v, sd, u), o.rind));
      G.into(g, G.grid(N, 4, (u, v) => { const a = (v * PI) / 2; return skin(R - EDGE + EDGE * sin(a), sd * (FLAT + EDGE * cos(a)), 0.1 * (1 - v) + sin(a), sd * cos(a), u); }, o.rind));
    }
    G.into(g, G.grid(N, 1, (u, v) => skin(R, lerp(FLAT, -FLAT, v), 1, 0, u), o.rind));
    // dimples: discs that hug the surface but carry the normals of a hollow bowl
    const tint = (h, inner, outer, seg = 18, rings = 2) => { for (let j = 0, i = 0; j < rings; j++) for (let q = 0; q < seg; q++) for (const v of [j, j, j + 1, j, j + 1, j + 1]) { const c = MC.mix(inner, outer, (v / rings) ** 2); h.c[i++] = c[0]; h.c[i++] = c[1]; h.c[i++] = c[2]; h.c[i++] = 0; } return h; };
    const onTread = (a0, x0, lift) => (p, q, tx, ta) => { const x = x0 + p, a = a0 + q / R, rho = prof(x) + lift, c = cos(a), s = sin(a); const nr = 1, e = clamp((x) / HALF, -1, 1); const bx = max(0, abs(x) - FLAT) / EDGE * Math.sign(e); return [[x + bx * lift, rho * c, rho * s], V.norm([bx - tx, nr * c + ta * s, nr * s - ta * c])]; };
    const onFace = (sd, y0, z0) => (p, q, tp, tq) => [[sd * (HALF + 0.004), y0 + p, z0 + q], V.norm([sd, -tp, -tq])];
    const hole = (put, r, inner, outer, k = 1.1) => tint(bowlGrid(put, r, k), inner, outer);
    const bowlGrid = (put, r, k) => G.grid(18, 2, (u, v) => { const q = v * r, a = u * T; return put(cos(a) * q, sin(a) * q, cos(a) * v * k, sin(a) * v * k); }, '#ffffff');
    if (o.tread) for (const [a, x, r] of [[0.1, -0.06, 0.125], [0.62, 0.13, 0.075], [1.15, -0.12, 0.09], [1.62, 0.07, 0.13], [2.2, -0.13, 0.07], [2.62, 0.1, 0.095], [3.2, -0.07, 0.13], [3.75, 0.13, 0.08], [4.2, -0.11, 0.1], [4.72, 0.08, 0.125], [5.3, -0.13, 0.075], [5.72, 0.12, 0.09]])
      G.into(g, hole(onTread(a, x * (o.big ? 0.75 : 1), 0.005), r * (o.big || 1), o.tread[0], o.tread[1]));
    if (o.dots) for (let i = 0; i < 18; i++) for (const sd of [1, -1]) G.into(g, tint(G.grid(8, 1, (u, v) => onTread(((i + (sd > 0 ? 0 : 0.5)) / 18) * T, sd * 0.283, 0.006)(cos(u * T) * v * 0.026, sin(u * T) * v * 0.026, 0, 0), '#ffffff'), o.dots, o.dots, 8, 1));
    if (o.hole) for (const sd of [1, -1]) for (const [y, z, r] of [[0.1, 0.12, 0.15], [-0.3, 0.2, 0.11], [0.38, -0.12, 0.12], [-0.12, -0.3, 0.14], [-0.42, -0.16, 0.075], [0.36, 0.3, 0.075], [0.12, -0.44, 0.07], [-0.08, 0.46, 0.065], [-0.17, -0.03, 0.06]])
      G.into(g, hole(onFace(sd, y, z * sd), r * (o.small || (o.big ? 1.12 : 1)), o.hole[0], o.hole[1], 1.2));
    // uneven patches: mould, wax or bloom
    const vein = o.faceSpots ? 2.3 : 1, patch = (put, r, c, ph) => G.into(g, tint(G.grid(18, 2, (u, v) => { const a = u * T, q = v * r * (1 + 0.16 * sin(a * 3 + ph) + 0.1 * sin(a * 5 + ph * 2)); const x = cos(a) * q * vein, y = sin(a) * q * 1.25 + (vein > 1 ? sin(cos(a) * v * 2.6) * r * 0.7 : 0), c1 = cos(ph * 2.1), s1 = sin(ph * 2.1); return put(x * c1 - y * s1, x * s1 + y * c1, 0, 0); }, '#ffffff'), c, c));
    if (o.spots) for (let i = 0; i < 17; i++) patch(onTread((i / 17) * T, 0.17 * sin(i * 2.4), 0.004), (o.faceSpots ? 0.034 : 0.055) + 0.035 * (0.5 + 0.5 * sin(i * 5.1)), o.spots[i % 2], i);
    if (o.faceSpots) for (const sd of [1, -1]) for (let i = 0; i < 30; i++) { const r = 0.07 + 0.5 * sqrt(i / 30), a = i * 2.4; patch(onFace(sd, cos(a) * r, sin(a) * r), 0.018 + 0.022 * (0.5 + 0.5 * sin(i * 4.3)), o.spots[i % 2], i); }
    return g;
  };

  // ---------- body parts ----------
  // fur that lies flat: where long hair would hide something
  const furry = (c) => (MC.as ? MC.as('FUR', c) : c), trim = (g, at) => { if (MC.MAT) for (let i = 0; i < g.p.length; i += 9) if (at((g.p[i] + g.p[i + 3] + g.p[i + 6]) / 3, (g.p[i + 1] + g.p[i + 4] + g.p[i + 7]) / 3, (g.p[i + 2] + g.p[i + 5] + g.p[i + 8]) / 3)) for (let k = 0; k < 3; k++) if (g.c[(i / 3 + k) * 4 + 3] === -MC.MAT.FUR) g.c[(i / 3 + k) * 4 + 3] = -MC.MAT.FURS; return g; };
  // torso: origin at his bottom, neck at y = 0.50
  function torsoGeom(acc) {
    const pr = []; // pear outline, top to bottom
    for (let i = 0; i <= 20; i++) { const a = (i / 20) * PI, y = 0.29 + 0.29 * cos(a), w = 0.235 - 0.062 * cos(a) - 0.02 * cos(2 * a); pr.push([max(0.0001, sin(a) * w * 1.13), y]); }
    const g = G.xf(G.lathe(pr, (x, y) => MC.mix(C.fur, C.furDark, smooth((0.16 - y) / 0.2) * 0.45), 28), M.s(1, 1, 0.94));
    if (acc.cape) trim(g, (x, y, z) => z > -0.06); G.into(g, ball(0.205, 0.215, 0.12, furry(C.cream), 0, 0.255, -0.168, 22, 14));
    if (acc.cape) { G.into(g, G.xf(G.torus(0.17, 0.034, C.cape, 28, 10), M.mul(M.t(0, 0.475, 0), M.rx(-0.1), M.s(1.08, 1, 1.05)))); G.into(g, ball(0.04, 0.04, 0.022, '#ffd23f', 0, 0.45, -0.205, 14, 8)); }
    if (!acc.scarf) return g;
    // scarf: a chunky ring with a knot at the back
    G.into(g, G.xf(G.torus(0.158, 0.068, C.scarf, 28, 12), M.mul(M.t(0, 0.49, 0), M.rx(-0.1), M.s(1.08, 0.95, 1.05))));
    G.into(g, G.xf(G.torus(0.166, 0.0655, C.scarfTip, 28, 6, 1), M.mul(M.t(0, 0.492, 0), M.rx(-0.1), M.s(1.08, 0.34, 1.05))));
    G.into(g, ball(0.07, 0.06, 0.05, C.scarfDark, 0, 0.485, 0.225, 14, 10));
    return g;
  }
  // head: origin at the neck joint
  const EYE_Y = 0.235, EYE_Z = -0.222, EYE_X = 0.128, eyeAt = (sd) => M.mul(M.t(sd * EYE_X, 0, EYE_Z), M.ry(-sd * 0.42), M.rx(0.1));
  const pair = (g) => mirror(G.xf(g, eyeAt(1)));
  function headGeom(tuft) {
    const g = trim(ball(0.3, 0.255, 0.27, C.fur, 0, 0.21, 0, 44, 30), (x, y, z) => z < 0 && (hypot((abs(x) - 0.128) / 0.11, (y - 0.235) / 0.13) < 1 || hypot((abs(x) - 0.216) / 0.09, (y - 0.12) / 0.07) < 1 || hypot(x / 0.18, (y - 0.125) / 0.13) < 1));
    G.into(g, ball(0.165, 0.115, 0.135, C.cream, 0, 0.125, -0.215, 22, 14)); // muzzle
    G.into(g, mirror(ball(0.075, 0.062, 0.05, C.cream, 0.066, 0.13, -0.322, 14, 10)));
    G.into(g, ball(0.048, 0.038, 0.036, C.nose, 0, 0.185, -0.363, 14, 10));
    G.into(g, ball(0.014, 0.009, 0.006, glow(C.white, 0.9), -0.014, 0.206, -0.392, 8, 6));
    G.into(g, mirror(G.xf(ball(0.062, 0.044, 0.022, C.pink, 0, 0, 0, 14, 8), M.mul(M.t(0.216, 0.12, -0.187), M.ry(-0.86))))); // cheeks
    // smile and buck tooth
    G.into(g, mirror(G.tube([[0.004, 0.09, -0.366], [0.03, 0.076, -0.366], [0.062, 0.082, -0.357], [0.084, 0.1, -0.342]], 0.007, C.dark, 6)));
    G.into(g, G.xf(G.rbox(0.052, 0.055, 0.02, 0.01, C.white, 3), M.t(0, 0.058, -0.355)));
    // whiskers
    for (const [y, dy] of [[0.15, 0.045], [0.128, 0], [0.106, -0.05]]) G.into(g, mirror(G.tube([[0.12, y, -0.32], [0.22, y + dy * 0.7, -0.335], [0.33, y + dy * 1.1 - 0.012, -0.3]], (t) => 0.0065 * (1.15 - t), C.white, 5)));
    // tuft between the ears
    if (tuft) for (const [x, h, lean] of [[0, 0.13, 0], [-0.045, 0.095, -0.06], [0.045, 0.095, 0.06]]) G.into(g, G.tube([[x * 0.6, 0.44, -0.03], [x + lean * 0.4, 0.44 + h * 0.6, -0.035], [x + lean, 0.44 + h, 0.02], [x + lean * 1.1, 0.44 + h * 1.02, 0.045]], (t) => 0.034 * (1 - t * 0.95), C.fur, 8));
    return g;
  }
  // ear: origin at its root, dish facing forward
  function earGeom() {
    const g = trim(ball(0.205, 0.205, 0.055, C.fur, 0, 0.155, 0, 26, 14), (x, y, z) => z < 0.012 && hypot(x, y - 0.155) < 0.19);
    G.into(g, ball(0.158, 0.158, 0.03, (x, y) => MC.mix(C.pinkDeep, C.pink, smooth(hypot(x, y))), 0, 0.152, -0.036, 22, 8));
    return g;
  }
  const eyeGeoms = {
    open: () => pair(G.merge(ball(0.064, 0.084, 0.04, C.dark, 0, 0, 0, 18, 12), ball(0.024, 0.029, 0.012, glow(C.white, 1), 0.018, 0.033, -0.034, 10, 8), ball(0.012, 0.014, 0.01, glow(C.white, 1), -0.022, -0.03, -0.034, 8, 6))),
    wide: () => pair(G.merge(ball(0.088, 0.108, 0.04, glow(C.white, 0.35), 0, 0.012, 0.004, 18, 12), ball(0.036, 0.044, 0.02, C.dark, -0.008, 0.008, -0.03, 14, 10), ball(0.012, 0.014, 0.01, glow(C.white, 1), 0.004, 0.026, -0.047, 8, 6))),
    happy: () => pair(G.tube([-1, -0.7, -0.35, 0, 0.35, 0.7, 1].map((k) => [k * 0.064, 0.036 - k * k * 0.05, -0.028 + k * k * 0.012]), 0.0145, C.dark, 7)),
    sad: () => pair(G.merge(ball(0.07, 0.082, 0.04, C.dark, 0, -0.004, 0, 18, 12), ball(0.03, 0.033, 0.012, glow(C.white, 1), 0.016, 0.026, -0.036, 10, 8), ball(0.02, 0.018, 0.01, glow(C.white, 0.9), -0.02, -0.036, -0.034, 8, 6), G.tube([[0.066, 0.092, -0.022], [0.0, 0.122, -0.03], [-0.062, 0.146, -0.022]], 0.013, C.furDark, 7))),
    swirl() { const p = []; for (let i = 0; i <= 30; i++) { const a = i * 0.42, r = 0.004 + 0.0024 * i; p.push([cos(a) * r, sin(a) * r, -0.026]); } return G.merge(ball(0.092, 0.1, 0.03, glow(C.white, 0.35), 0, 0, 0.004, 18, 10), G.xf(G.tube(p, 0.0095, C.dark, 6), M.s(1, 1.06, 1))); },
  };
  const mouthGeom = () => G.merge(ball(0.07, 0.075, 0.03, '#8c1f4a', 0, -0.05, 0, 16, 10), ball(0.045, 0.034, 0.018, '#ff7a9c', 0, -0.092, -0.02, 12, 8), G.xf(G.rbox(0.052, 0.045, 0.02, 0.01, C.white, 3), M.t(0, -0.008, -0.026)));
  // paw: +Y continues the arm
  const handGeom = () => G.merge(ball(0.067, 0.07, 0.056, C.pink, 0, 0.02, 0, 12, 8), ...[-1, 0, 1].map((i) => ball(0.026, 0.034, 0.026, C.pink, i * 0.04, 0.078 - abs(i) * 0.012, 0, 8, 6)), ball(0.028, 0.038, 0.026, C.pink, -0.062, 0.02, -0.02, 8, 6), G.xf(G.torus(0.052, 0.024, C.fur, 14, 6), M.t(0, -0.04, 0)));
  // foot: origin at the ankle, sole at y = -0.045, toes to -Z
  const footGeom = () => G.merge(ball(0.082, 0.047, 0.13, C.pink, 0, 0, -0.045, 18, 12), ...[-1, 0, 1].map((i) => ball(0.033, 0.034, 0.042, C.pink, i * 0.05, -0.004, -0.165 + abs(i) * 0.018, 8, 6)));
  function starRing() { const g = G.empty(), s = G.extrude(G.star(0.1, 0.052), 0.04, glow('#ffd21f', 0.45), glow('#ff9f1a', 0.3)); for (let i = 0; i < 5; i++) G.into(g, G.xf(s, M.mul(M.ry((i / 5) * T), M.t(0, i % 2 ? 0.05 : -0.03, 0.56), M.rz(i), M.s(i % 2 ? 0.8 : 1.05)))); return g; }

  // ---------- soft limbs ----------
  const TUBES = [ // rings, sides, colour(t)
    { k: 'armL', n: 14, s: 14, c: () => C.fur, cap: 5 }, { k: 'armR', n: 14, s: 14, c: () => C.fur, cap: 5 },
    { k: 'legL', n: 8, s: 10, c: () => C.furDark }, { k: 'legR', n: 8, s: 10, c: () => C.furDark },
    { k: 'tail', n: 34, s: 9, c: (t) => MC.mix(C.pinkDeep, C.pink, min(1, t * 3)) },
    { k: 'sc1', n: 12, s: 8, c: (t) => (t > 0.8 ? C.scarfTip : C.scarf) }, { k: 'sc2', n: 12, s: 8, c: (t) => (t > 0.8 ? C.scarfTip : C.scarfDark) },
    { k: 'cape', n: 14, s: 20, c: (t) => (t > 0.92 ? '#ffd23f' : C.cape) },
  ];
  function makeSoft(R) {
    const g = G.empty(); let v = 0; const tubes = {};
    for (const q of TUBES) {
      tubes[q.k] = { n: q.n, s: q.s, at: v, pts: new Float32Array(q.n * 3), w: new Float32Array(q.n), th: new Float32Array(q.n), tilt: new Float32Array(q.n), cap: q.cap || 0 };
      for (let j = 0; j < q.n - 1; j++) for (let i = 0; i < q.s; i++) for (const r of [j, j, j + 1, j, j + 1, j + 1]) { const c = MC.col(q.c((j + 0.5) / (q.n - 1) + (r - j - 0.5) * 0.0001)); g.p.push(0, 0, 0); g.n.push(0, 1, 0); g.c.push(c[0], c[1], c[2], c[3] || 0); v++; }
    }
    const paint = () => { const a = new Uint8Array(v * 4); let i = 0; for (const q of TUBES) for (let j = 0; j < q.n - 1; j++) for (let e = 0; e < q.s; e++) for (const r of [j, j, j + 1, j, j + 1, j + 1]) { const c = MC.col(q.c((j + 0.5) / (q.n - 1) + (r - j - 0.5) * 0.0001)); for (let k = 0; k < 3; k++) a[i++] = Math.round(c[k] * 255); a[i++] = MC.enc4 ? MC.enc4(c[3] || 0) : 0; }
      const gl = R.gl; gl.bindBuffer(gl.ARRAY_BUFFER, mesh.bufs[2]); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); P.fill(0); }; // also forgets tubes that are no longer worn
    const mesh = R.mesh(g, null, null, true); mesh.ctr = [0, 0.4, 0]; mesh.rad = 2.2;
    const P = new Float32Array(v * 3), Nn = new Float32Array(v * 3), rp = new Float32Array(12 * 40 * 3), rn = new Float32Array(12 * 40 * 3);
    const bend = (tb, rx, ry, rz, wrap = 0) => { // wrap curls the wide edges towards the body
      // rx,ry,rz: which way the wide side faces
      const { n, s, pts, w, th, tilt } = tb; let ax = rx, ay = ry, az = rz;
      for (let j = 0; j < n; j++) {
        const a = max(0, j - 1) * 3, b = min(n - 1, j + 1) * 3; let dx = pts[b] - pts[a], dy = pts[b + 1] - pts[a + 1], dz = pts[b + 2] - pts[a + 2], l = hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
        let k = ax * dx + ay * dy + az * dz; ax -= k * dx; ay -= k * dy; az -= k * dz; l = hypot(ax, ay, az); if (l < 1e-4) { ax = dy; ay = -dx; az = 0; l = hypot(ax, ay) || 1; } ax /= l; ay /= l; az /= l;
        const bx = dy * az - dz * ay, by = dz * ax - dx * az, bz = dx * ay - dy * ax, W = w[j], H = th[j];
        for (let i = 0; i <= s; i++) { const q = (i / s) * T, c = cos(q), e = sin(q), o = (j * (s + 1) + i) * 3; let nx = c * H, ny = e * W; let m = hypot(nx, ny) || 1; nx /= m; ny /= m; const off = e * H - wrap * c * c * W; if (wrap) { nx = c * abs(c) ** 8 + Math.sign(ny) * 2 * wrap * c; m = hypot(nx, ny) || 1; nx /= m; ny /= m; }
          rp[o] = pts[j * 3] + ax * c * W + bx * off; rp[o + 1] = pts[j * 3 + 1] + ay * c * W + by * off; rp[o + 2] = pts[j * 3 + 2] + az * c * W + bz * off;
          const u = tilt[j], f = u ? sqrt(1 - u * u) : 1; rn[o] = (ax * nx + bx * ny) * f - dx * u; rn[o + 1] = (ay * nx + by * ny) * f - dy * u; rn[o + 2] = (az * nx + bz * ny) * f - dz * u; }
      }
      let o = tb.at * 3;
      for (let j = 0; j < n - 1; j++) for (let i = 0; i < s; i++) { const a = j * (s + 1) + i, d = a + s + 1; for (let k = 0; k < 6; k++) { const q = (k === 0 || k === 3 ? a : k === 1 ? a + 1 : k === 5 ? d : d + 1) * 3; P[o] = rp[q]; Nn[o++] = rn[q]; P[o] = rp[q + 1]; Nn[o++] = rn[q + 1]; P[o] = rp[q + 2]; Nn[o++] = rn[q + 2]; } }
    };
    const upload = () => { const gl = R.gl; gl.bindBuffer(gl.ARRAY_BUFFER, mesh.bufs[0]); gl.bufferData(gl.ARRAY_BUFFER, P, gl.DYNAMIC_DRAW); gl.bindBuffer(gl.ARRAY_BUFFER, mesh.bufs[1]); gl.bufferData(gl.ARRAY_BUFFER, Nn, gl.DYNAMIC_DRAW); };
    return { mesh, tubes, bend, upload, paint };
  }

  const shared = new WeakMap(); // static meshes, one set per renderer
  function parts(R) {
    let p = shared.get(R); if (p) return p;
    p = { mouth: mouthGeom(), frown: G.tube([-1, -0.6, -0.2, 0.2, 0.6, 1].map((k) => [k * 0.052, -0.03 - k * k * 0.03, 0.004 * k * k]), 0.0125, C.dark, 7), foot: footGeom(), stars: starRing(), bubble: G.sphere(1, '#c9f2ff', 32, 20) };
    for (const k in eyeGeoms) if (k !== 'swirl') p['eye_' + k] = G.xf(eyeGeoms[k](), M.id()); p.eye_swirl = eyeGeoms.swirl();
    for (const k in p) p[k] = R.mesh(p[k]);
    shared.set(R, p); return p;
  }

  // ---------- poses ----------
  // m*: his feet in the path frame; yaw + left, roll + right, tum = somersault about his middle
  // b*: torso; tp pitch forward, tr roll right, sy stretch. h*: head. l/r h/f: hands and feet in his own space. w*: wheel.
  const REST = {
    mx: 0, my: TOP, mz: 0, yaw: 0, roll: 0, tum: 0, tumz: 0, bx: 0, by: 0.1, bz: 0.02, tp: 0.05, tr: 0, ty: 0, sy: 1,
    hy: 0, hp: 0, hr: 0, hdy: 0, hdz: 0, ear: 0, ears: 0,
    lhx: -0.46, lhy: 0.5, lhz: -0.04, rhx: 0.46, rhy: 0.5, rhz: -0.04,
    lfx: -0.13, lfy: 0.045, lfz: 0.02, lfp: 0, lfr: 0, lft: 0, rfx: 0.13, rfy: 0.045, rfz: 0.02, rfp: 0, rfr: 0, rft: 0, splay: 0.2,
    wx: 0, wy: 0, wz: 0, wa: 0, wt: 0, wsq: 1, tail: 0, mouth: 0, wide: 0,
  };
  const KEYS = Object.keys(REST);
  const BELLY = { by: 0.03, bz: 0.32, tp: 1.42, hp: 0, hdy: -0.085, hdz: 0.03, lhx: -0.405, lhy: -0.2, lhz: -0.2, rhx: 0.405, rhy: -0.2, rhz: -0.2, lfx: -0.4, lfy: -0.2, lfz: 0.34, lfp: -1.1, lfr: 1.35, rfx: 0.4, rfy: -0.2, rfz: 0.34, rfp: -1.1, rfr: 1.35, splay: 0, ear: 0.45 };
  const SIT = { by: 0, bz: 0.06, tp: -0.12, lhx: -0.34, lhy: 0.125, lhz: -0.12, rhx: 0.34, rhy: 0.125, rhz: -0.12, lfx: -0.2, lfy: 0.1, lfz: -0.33, lfp: 1.15, rfx: 0.2, rfy: 0.1, rfz: -0.33, rfp: 1.15, splay: 0.45 };
  const SAD = { by: 0, bz: 0.03, tp: 0.2, tr: 0, roll: 0, yaw: 0, lhx: -0.2, lhy: 0.15, lhz: -0.3, rhx: 0.2, rhy: 0.15, rhz: -0.3, lfx: -0.18, lfy: 0.0, lfz: -0.42, lfp: 0.5, rfx: 0.18, rfy: 0.0, rfz: -0.42, rfp: 0.5, splay: 0.4, hp: 0.12, ear: -0.35, ears: 0.62, mouth: 0, wide: 0, tail: -0.5 }; // sits on his wheel, all hope gone
  const mixIn = (p, q, k) => { if (k > 0) for (const n in q) p[n] += (q[n] - p[n]) * k; };
  const wheelTop = (z) => sqrt(max(0, RAD * RAD - z * z)) - RAD; // height of the tread below the summit
  const cheeseTop = (x) => { const e = max(0, abs(x) - FLAT); return R_EDGE + sqrt(max(0, EDGE * EDGE - e * e)); }, R_EDGE = RAD - EDGE;
  const wheelLift = (a) => EDGE - EDGE * abs(cos(a)) + (HW - EDGE) * abs(sin(a)); // keeps a tilted wheel resting on the ground
  const ARM = 0.7; // arm length: 1 is long, smaller is stubbier
  const SIT_X = 1.16, KICK = -1.2, PUSH_YAW = PI / 2, SIT_YAW = 2.45;

  MC.createMouse = function (R0, look0) {
    const look = { fur: 'lilac', acc: 'scarf', wheel: 'cheddar', ...look0 }, wheels = {}, pick = (list, id) => list.find((q) => q.id === id) || list[0];
    let acc, wh, whirl = 0;
    const A = { ...parts(R0) }, soft = makeSoft(R0), tb = soft.tubes, opt = {};
    const O = (k, o) => (opt[k] = o);
    O('wheel', { gloss: 0.45, shine: 50, rim: 0.3 }); O('fur', { gloss: 0.12, shine: 18, rim: 0.55, fur: MC.MAT ? { mat: MC.MAT.FUR, len: 0.011, n: 5 } : null }); O('skin', { gloss: 0.3, shine: 40, rim: 0.4 });
    O('eye', { gloss: 0.9, shine: 90, rim: 0.1, cast: false }); O('star', { gloss: 0.4, shine: 30, rim: 0.3 }); O('bubble', { gloss: 1, shine: 120, rim: 1, alpha: 0.24, cast: false, noShadow: true });
    // change hair colour, accessory or wheel: { fur, acc, wheel }
    function setLook(n) {
      const was = { ...look, on: !!A.torso }; Object.assign(look, n); const shade = (g) => { if (g && look.dark) for (let i = 0; i < g.c.length; i += 4) { g.c[i] = 0.035; g.c[i + 1] = 0.028; g.c[i + 2] = 0.05; g.c[i + 3] = 0; } return g; }; // dark: only its shape shows (not won yet)
      const f = pick(MC.FURS, look.fur), swap = (k, g) => { if (A[k]) R0.free(A[k]); A[k] = g ? R0.mesh(g) : null; };
      acc = pick(MC.ACCESSORIES, look.acc); wh = pick(MC.WHEELS, look.wheel); C.fur = MC.as ? MC.as('FUR', f.fur) : f.fur; C.furDark = MC.as ? MC.as('FUR', f.dark) : f.dark;
      if (!was.on || was.fur !== look.fur || was.acc !== look.acc) { swap('torso', torsoGeom(acc)); swap('head', headGeom(acc.tuft)); soft.paint(); }
      if (!was.on || was.fur !== look.fur) { swap('ear', earGeom()); swap('hand', handGeom()); }
      if (!was.on || was.acc !== look.acc || !was.dark !== !look.dark) { swap('hat', acc.geom && shade(acc.geom())); swap('spin', acc.spin && shade(acc.spin())); }
      const wk = wh.id + (look.dark ? ' dark' : ''); A.wheel = wheels[wk] || (wheels[wk] = R0.mesh(shade(wh.geom()))); O('wheel', { gloss: 0.45, shine: 50, rim: 0.3, mat: MC.MAT ? MC.MAT.CHEESE : 0, ...wh.look }); s.lg.fresh = s.rg.fresh = true;
    }
    O('hat', { gloss: 0.18, shine: 24, rim: 0.4, mat: MC.MAT ? MC.MAT.FELT : 0 });
    const palm = { L: [1, 0, 0], R: [1, 0, 0] }; let P = { ...REST }, F = { ...REST }, prev = null, lastX = 0, lastZ = 0, mid = null, count = 0, tris = 0;
    // smoothed state
    const s = { sp: 0, lean: 0, leanV: 0, crouch: 0, tip: 0, air: 0, vy: 0, sway: 0, swayV: 0, wind: 0, land: 9, joy: 0, blink: 2, look: 0, lookT: 0, lookP: 0, earV: 0, ear: 0, h: 0, turn: 0, acc: 0, bub: 0, wave: 0, fdx: 0, fdy: 0, fdz: 0, wdx: 0, wdy: 0, wdz: 0, camYaw: 0, diz: 0, lg: { y: 0, p: 0, t: 0, fresh: true }, rg: { y: 0, p: 0, t: 0, fresh: true } };
    setLook({});

    // Rest one foot on the wheel: finds the height, pitch and sideways tilt that sit its sole on the surface at x, z.
    const SOLE = [0.06, 0.01, -0.05, -0.11, -0.165], SINK = 0.021, step1 = { y: 0, pitch: 0, tilt: 0 };
    function plant(x, z, roll, k) {
      const top = wh.top || cheeseTop, h = (dx, dz) => { const zz = z + dz, r = top(x + dx, Math.atan2(zz, RAD) + roll, k); return sqrt(max(0.01, r * r - zz * zz)) - RAD; };
      const row = (dz) => max(h(-0.04, dz), h(0, dz), h(0.04, dz));
      const heel = max(row(0.05), row(0.015)), toe = max(row(-0.1), row(-0.15)), m = (heel - toe) / 0.16; let y = -9; // m: slope along the foot, + = heel higher
      for (const q of SOLE) y = max(y, row(q) - m * q);
      const sd = 0.05, tilt = clamp((max(h(-sd, 0), h(-sd, -0.1)) - max(h(sd, 0), h(sd, -0.1))) / (2 * sd), -0.5, 0.5);
      step1.y = y + 0.045 - SINK; step1.pitch = -Math.atan(m); step1.tilt = Math.atan(tilt); return step1;
    }

    // ---- wheel-riding pose (ready, ride, finish, menu, rescue) ----
    function ridePose(p, st, t, dt, ex) {
      const k = s.crouch, up = 1 - k, sp = clamp(abs(s.sp) / (ex.speedMax || 12), 0, 1.2), rev = smooth((-s.sp - 0.6) / 2) * up * (1 - s.air), idle = (1 - smooth(abs(s.sp) / 1.2)) * up * (1 - s.air);
      const wob = clamp((s.tip - 0.35) / 0.65, 0, 1) * up, ph = st.roll * 1.45, mv = (1 - idle) * up * (1 - s.air), lean = s.lean;
      // feet paddle on the log
      const amp = 0.05 + 0.08 * min(1, sp * 1.6);
      for (const [c, o] of [['l', 0], ['r', PI]]) {
        const z = -cos(ph + o) * amp * mv, lift = max(0, sin(ph + o)) * (0.05 + 0.07 * min(1, sp * 1.5)) * mv; // forward with the tread, back through the air
        const x = (c === 'l' ? -1 : 1) * min(0.13, HW - 0.095), ridge = (1 - smooth((s.sp - 0.8) / 2.5)) * (1 - smooth(lift / 0.03)), f = plant(x, 0.02 + z, st.roll, ridge), e = 1 - Math.exp(-26 * dt), on = smooth(1 - lift / 0.05); // settle quickly, but never snap
        const g = s[c + 'g']; if (g.fresh) { g.y = f.y; g.p = f.pitch; g.t = f.tilt; g.fresh = false; } else { g.y += (f.y - g.y) * e; g.p += (f.pitch - g.p) * e; g.t += (f.tilt - g.t) * e; }
        p[c + 'fx'] = x; p[c + 'fz'] = 0.02 + z; p[c + 'fy'] = max(g.y, f.y - 0.006) + lift; p[c + 'fp'] = g.p * on - lift * 3.2; p[c + 'ft'] = g.t * on;
      }
      p.by += ((s.lg.y + s.rg.y) / 2 - 0.028) * 0.9 * up; // his hips follow his feet down
      const step = sin(ph * 2 + 0.6) * mv, br = sin(t * 2.6) * idle;
      p.by += step * 0.018 * (0.5 + sp) + br * 0.006; p.sy += step * 0.03 * (0.4 + sp) + br * 0.022;
      p.tr = sin(ph) * 0.07 * mv - lean * 0.3 + (s.lg.y - s.rg.y) * 1.1 * up; p.bx = sin(ph) * 0.018 * mv; p.ty = sin(ph) * 0.1 * mv;
      p.tp = 0.05 + 0.16 * sp * (1 - 2 * rev) + clamp(s.acc * 0.03, -0.15, 0.15);
      // arms out for balance, tilting against the lean
      const sway = sin(t * 3.1) * 0.02 + sin(t * 5.3) * 0.012, tilt = lean * 0.38;
      p.lhy = 0.5 + sway - tilt + step * 0.02 + sp * 0.05; p.rhy = 0.5 - sway + tilt - step * 0.02 + sp * 0.05;
      p.lhx = -0.455 - max(0, lean) * 0.03; p.rhx = 0.455 - min(0, lean) * 0.03; p.lhz = p.rhz = -0.02 + sp * 0.08; p.lhx += 0.42 * sin(p.tr); p.rhx += 0.42 * sin(p.tr);
      p.lhy -= idle * 0.06; p.rhy -= idle * 0.06;
      p.hr = -p.tr * 0.7 - lean * 0.25; p.hy = -lean * 0.55 + s.look * idle - rev * 0.95; p.ty -= rev * 0.28; // a glance over his shoulder when he backs up
      p.hp = -0.02 + s.lookP * idle - br * 0.03 + step * 0.02;
      // the wheel and the mouse lean as one about the contact point
      let a = lean, roll = lean * 0.86;
      if (wob > 0) { const q = sin(t * 17) * 0.07 * wob; a += sin(t * 17 - 0.7) * 0.03 * wob; roll += q; p.hr -= q * 1.6; p.bx += q * 0.3; p.mouth = max(p.mouth, wob * 0.6); p.wide = max(p.wide, wob > 0.45 ? 1 : 0);
        const w = s.wind, c = st.lean > 0 ? 'l' : 'r', sg = c === 'l' ? -1 : 1, e = smooth(wob * 1.6); // the high arm windmills
        p[c + 'hx'] = lerp(p[c + 'hx'], sg * (0.36 + 0.1 * cos(w)), e); p[c + 'hy'] = lerp(p[c + 'hy'], 0.5 + 0.27 * sin(w), e); p[c + 'hz'] = lerp(p[c + 'hz'], -0.02 + 0.22 * cos(w), e);
        const f = c === 'l' ? 'r' : 'l'; p[f + 'hy'] += e * (0.1 + 0.08 * sin(w * 1.3)); p[c + 'fy'] += e * 0.09 * (0.6 + 0.4 * sin(w)); p[c + 'fx'] += sg * e * 0.09; }
      // in the air: legs dangle, arms fly up
      if (s.air > 0.001) { const q = s.air * up, vy = clamp(s.vy / 7, -1.2, 1.2), kick = sin(t * 11) * 0.05;
        mixIn(p, { lhx: -0.42, rhx: 0.42, lhy: 0.68 - vy * 0.14 + sin(t * 13) * 0.02, rhy: 0.68 - vy * 0.14 - sin(t * 13) * 0.02, lhz: 0.02, rhz: 0.02, lfy: -0.03, rfy: -0.03, lfz: 0.05 + kick, rfz: 0.05 - kick, lfp: -0.75, rfp: -0.75, tp: 0.12 + vy * 0.08, hp: vy * 0.22 }, q);
        p.my += 0; p.by += 0.05 * q + max(0, vy) * 0.03 * q; p.sy += clamp(vy, -0.3, 1) * 0.13 * q; p.ear += vy * 0.55 * q; }
      // flat on his belly, hugging the wheel
      if (k > 0.001) { const e = smooth(k), ch = st.charge || 0; mixIn(p, BELLY, e); const slim = (HALF - HW) * e; p.lhx += slim; p.lfx += slim; p.rhx -= slim; p.rfx -= slim;
        const tre = max(0, ch - 0.55) * 2.2; p.bx += sin(t * 61) * 0.008 * tre * e; p.hr += sin(t * 53) * 0.03 * tre * e; p.hr -= lean * 0.1 * e;
        p.sy -= 0.13 * ch * e; p.hdz += 0.05 * ch * e; p.wsq = 1 - (0.015 + 0.05 * ch) * e; p.tail += (0.35 + 0.4 * ch) * e; p.hdy -= 0.025 * ch * e; p.ear += 0.25 * ch * e; p.by += sin(k * PI) * 0.03; }
      // landing squash
      const ls = s.land < 0.5 ? sin(min(1, s.land / 0.42) * PI) * (1 - s.land / 0.5) * up : 0;
      p.sy -= ls * 0.42; p.by -= ls * 0.05; p.wsq -= ls * 0.07; p.lhy += ls * 0.2; p.rhy += ls * 0.2; p.hdy -= ls * 0.03; p.ear -= ls * 0.6;
      // joy: hops and waving arms
      if (s.joy > 0.001) { const j = s.joy * up, w = t * 7.4, h = max(0, sin(w)); p.my += h * 0.26 * j; p.sy += (cos(w) > 0 && h > 0 ? 0.06 : 0) * j - max(0, -sin(w)) * 0.16 * j;
        mixIn(p, { lhx: -0.36 + sin(w * 1.5) * 0.06, rhx: 0.36 + sin(w * 1.5) * 0.06, lhy: 0.86, rhy: 0.86, lhz: -0.06, rhz: -0.06, hp: -0.16, mouth: 0.75 }, j); p.lfy -= h * 0.05 * j; p.rfy -= h * 0.05 * j; p.lfp -= h * 0.6 * j; p.rfp -= h * 0.6 * j; p.hr += sin(w * 0.5) * 0.14 * j; p.wy += 0; }
      if (ex.menu) { const w = s.wave; p.mouth = max(p.mouth, 0.45 * w); a += sin(t * 1.3) * 0.018; roll += sin(t * 1.3 - 0.5) * 0.03; p.lhy -= 0.09; p.rhy -= 0.09; p.lhx += 0.05; p.rhx -= 0.05;
        mixIn(p, { rhx: 0.5 + sin(t * 10) * 0.075, rhy: 0.84, rhz: -0.14, hr: 0.12, tr: -0.06 }, w); }
      if (ex.menu || s.joy > 0.2) p.hy += s.camYaw * (ex.menu ? 0.75 : 0.5 * s.joy);
      // place both on the leaning wheel
      const lf = wheelLift(a), topY = TOP * p.wsq; p.wa = a; p.roll = roll + p.roll;
      // he leans a little less than the wheel does: turn his feet the rest of the way so that the soles stay flat on it
      { const q = clamp(a - p.roll, -0.5, 0.5) * up * (1 - s.air) * (1 - s.joy), c = cos(q), n = sin(q); for (const f of ['l', 'r']) { const x = p[f + 'fx'], y = p[f + 'fy']; p[f + 'fx'] = x * c + y * n; p[f + 'fy'] = y * c - x * n; p[f + 'ft'] = p[f + 'ft'] * up * (1 - s.air) + q; } }
      const y = p.my - TOP + topY; p.mx = sin(a) * y; p.my = cos(a) * y + lf;
    }

    // ---- toppling, sitting dizzy, heaving the wheel up, hopping on ----
    const wheelPush = (u) => { const e = u <= 0 ? 0 : u >= 1 ? 1 : 0.55 * u + 0.45 * smooth(u); return e * e * (3 - 2 * e) * 0.6 + e * 0.4; };
    function tipPose(p, st, u, t) {
      const d = st.tipDir || 1, g = clamp(u / 0.78, 0, 1), after = clamp((u - 0.78) / 0.22, 0, 1), m = smooth(u * 5);
      const wu = clamp(u / 0.9, 0, 1), we = wu * wu * (1.6 - 0.6 * wu);
      p.wa = lerp(F.wa, (d * PI) / 2, we) - d * 0.05 * sin(clamp((u - 0.9) / 0.1, 0, 1) * PI); p.wx = lerp(F.wx, d * KICK, smooth(wu)); p.wsq = 1;
      mixIn(p, SIT, smooth((g - 0.45) / 0.55));
      p.mx = lerp(F.mx, d * SIT_X, sin((g * PI) / 2)); p.my = lerp(F.my, 0, g * g) + 0.32 * 4 * g * (1 - g) * 0.5 + sin(after * PI) * 0.1;
      p.yaw = lerp(F.yaw, d * SIT_YAW, smooth(g)); p.roll = lerp(F.roll, 0, smooth((g - 0.3) / 0.7)) + d * 0.35 * sin(g * PI) * (1 - g);
      p.sy = 1 - 0.26 * sin(clamp((u - 0.74) / 0.2, 0, 1) * PI);
      const fl = (1 - smooth((g - 0.75) / 0.25)) * m, w = t * 19; mixIn(p, { lhx: -0.4 + 0.08 * cos(w), lhy: 0.72 + 0.14 * sin(w), lhz: 0.12 * cos(w), rhx: 0.4 + 0.08 * cos(w + 2), rhy: 0.72 + 0.14 * sin(w + 2), rhz: 0.12 * cos(w + 2) }, fl);
      p.wide = u < 0.8 ? 1 : 0; p.mouth = 0.9 * (1 - after * 0.6); p.ear = 0.5 * sin(g * PI);
    }
    function dizzyPose(p, st, u, t, T0) {
      const d = st.tipDir || 1, k = smooth(T0 / 0.25) * (1 - smooth((u - 0.88) / 0.12)), w = T0 * 5.2;
      mixIn(p, SIT, 1); p.wa = (d * PI) / 2; p.wx = d * KICK; p.mx = d * SIT_X; p.my = 0; p.yaw = d * SIT_YAW;
      p.hr = 0.26 * sin(w) * k; p.hp = 0.2 * cos(w) * k - 0.02; p.tr = 0.1 * sin(w - 0.6) * k; p.tp += 0.07 * cos(w - 0.6) * k; p.mouth = 0.35; p.ear = 0.2 * cos(w - 1) * k; p.ears = 0.12 * k; p.lhy += 0.02 * sin(w); p.rhy -= 0.02 * sin(w);
    }
    // where his hands meet the wheel at push angle a (0 upright .. PI/2 flat); x measured towards tipDir
    const grip = { x: 0, y: 0 };
    function gripAt(a, bx) { const c = cos(a), n = sin(a), L = min(1.6, (0.74 + HW * n - wheelLift(a)) / max(0.05, c)); grip.x = bx + (HW + 0.03) * c + L * sin(a); grip.y = max(0.12, -HW * sin(a) + L * c + wheelLift(a)); return grip; }
    const pushX = (a) => grip.x + 0.45 + 0.16 * sin(2 * a) + 0.1 * clamp((0.62 - grip.y) / 0.5, 0, 1);
    function liftPose(p, st, u, t) {
      const d = st.tipDir || 1, rise = smooth(u / 0.24), q = clamp((u - 0.26) / 0.64, 0, 1), e = wheelPush(q), a = (PI / 2) * (1 - e), bx = KICK * (1 - e), eff = sin(clamp(q, 0, 1) * PI) ** 0.6 * (q > 0 && q < 1 ? 1 : 0);
      p.wa = d * a - d * 0.05 * sin(clamp((u - 0.9) / 0.1, 0, 1) * PI); p.wx = d * bx; p.my = 0;
      gripAt(a, bx); const px = pushX(a);
      p.mx = d * lerp(SIT_X, px, rise); p.yaw = d * lerp(SIT_YAW, PUSH_YAW, rise);
      const hop = sin(clamp(u / 0.2, 0, 1) * PI); p.my += hop * 0.1;
      const low = clamp((0.62 - grip.y) / 0.5, 0, 1), sh = sin(t * 47) * 0.012 * eff, wk = t * 13 * (eff > 0 ? 1 : 0);
      const push = { by: 0.09 - 0.035 * low, bz: 0.06 + 0.1 * low, tp: 0.2 + 0.28 * low + sh, hp: -0.1 - 0.2 * low, lhx: -0.17, rhx: 0.17, lhy: grip.y + sh, rhy: grip.y - sh, lhz: -0.4, rhz: -0.4, lfz: 0.09 + 0.09 * sin(wk) * eff, rfz: 0.09 - 0.09 * sin(wk) * eff, lfy: 0.05 + 0.05 * max(0, cos(wk)) * eff, rfy: 0.05 + 0.05 * max(0, -cos(wk)) * eff, lfp: 0, rfp: 0 };
      const let0 = smooth((u - 0.9) / 0.1);
      mixIn(p, SIT, 1 - smooth(u / 0.16)); mixIn(p, push, rise * (1 - let0)); p.bx = sh * 0.8; p.hr = sin(t * 9) * 0.06 * eff; p.sy = 1 - 0.07 * eff + 0.05 * hop; p.mouth = 0.4 * eff;
    }
    function mountPose(p, st, u, t) {
      const d = st.tipDir || 1; gripAt(0, 0); const x0 = pushX(0), sq = sin(clamp(u / 0.2, 0, 1) * PI), v = clamp((u - 0.12) / 0.88, 0, 1), y = 6.27 * v - 4.57 * v * v, a = sin(v * PI);
      p.wa = 0; p.wx = 0; p.my = y; p.mx = d * x0 * (1 - smooth((v - 0.26) / 0.62)); p.yaw = d * PUSH_YAW * (1 - smooth((v - 0.15) / 0.7)); p.roll = -d * 0.22 * sin(v * T) * (v < 0.95 ? 1 : 0) * a;
      p.sy = 1 - 0.24 * sq * (1 - v) + 0.14 * a * (v < 0.5 ? 1 : 0.3); p.by -= 0.04 * sq;
      mixIn(p, { lhy: 0.8, rhy: 0.8, lhx: -0.38, rhx: 0.38, lfy: -0.0, rfy: 0.02, lfz: 0.08, rfz: -0.06, lfp: -0.6, rfp: -0.3, mouth: 0.6, hp: 0.1 }, a); p.ear = 0.5 * cos(v * PI) * a;
    }
    // ---- on foot: running, jumping, looking about, climbing ----
    function wheelLies(p, st) { const d = (st.rest ? st.rest.d : st.tipDir) || 1; p.wa = (d * PI) / 2; p.wx = d * KICK;
      if (st.rest && st.rest.tilt != null) { const a = st.rest.tilt; p.wa = a; p.wx = -0.35 * d - RAD * sin(a); p.wy = (RAD - RAD * cos(a) - wheelLift(a)) * (1 - st.rest.sink); } } // still tumbling through the air
    function walkPose(p, st, t) {
      wheelLies(p, st); p.my = 0; const v = clamp(s.sp / 7.6, 0, 1.1), w = st.step || 0, idle = 1 - smooth(v * 4), a = s.air, g = 1 - a, reach = 0.1 + 0.16 * v;
      for (const [c, o] of [['l', 0], ['r', PI]]) { const q = sin(w + o), lift = max(0, cos(w + o)); p[c + 'fz'] = 0.02 + q * reach * (1 - idle) * g; p[c + 'fy'] = 0.045 + lift * (0.05 + 0.13 * v) * (1 - idle) * g; p[c + 'fp'] = (-q * 0.5 - lift * 0.5) * v * g; p[c + 'fx'] = (c === 'l' ? -1 : 1) * 0.12; }
      const br = sin(t * 2.6) * idle; p.by = 0.1 + abs(sin(w)) * 0.05 * v * g + br * 0.006; p.sy = 1 + br * 0.02 + cos(w * 2) * 0.03 * v * g; p.tp = 0.05 + 0.3 * v * g; p.tr = sin(w) * 0.07 * v; p.ty = sin(w) * 0.16 * v;
      p.lhz = 0.02 + sin(w) * 0.3 * v; p.rhz = 0.02 - sin(w) * 0.3 * v; p.lhx = lerp(-0.4, -0.34, v); p.rhx = lerp(0.4, 0.34, v); p.lhy = 0.34 + 0.1 * v + br * 0.01; p.rhy = 0.34 + 0.1 * v + br * 0.01;
      p.hy = s.look * idle; p.hp = -0.05 - 0.14 * v + s.lookP * idle;
      if (a > 0.001) { const vy = clamp(s.vy / 9, -1.2, 1.2); mixIn(p, { lhx: -0.4, rhx: 0.4, lhy: 0.7 - vy * 0.1, rhy: 0.7 - vy * 0.1, lhz: -0.05, rhz: -0.05, lfy: 0.06, rfy: 0.14, lfz: 0.12, rfz: -0.12, lfp: -0.7, rfp: -0.2, tp: 0.12 + vy * 0.1, hp: vy * 0.15 }, a); p.sy += vy * 0.1 * a; p.ear += vy * 0.5 * a; }
      const ls = s.land < 0.3 ? sin((s.land / 0.3) * PI) * 0.6 : 0; p.sy -= ls * 0.3; p.by -= ls * 0.04;
    }
    // tumbling from high up: arms and legs go everywhere. e: how much; lift: how far he comes off the wheel
    function flail(p, st, t, e, lift) {
      const W = t * 21; mixIn(p, { lhx: -0.4 + 0.1 * cos(W), lhy: 0.64 + 0.24 * sin(W), lhz: -0.04 + 0.16 * cos(W), rhx: 0.4 - 0.1 * cos(W + 2.2), rhy: 0.64 + 0.24 * sin(W + 2.2), rhz: -0.04 + 0.16 * cos(W + 2.2), lfx: -0.19, rfx: 0.19, lfy: 0.02, rfy: 0.02, lfz: 0.17 * sin(W * 0.8), rfz: -0.17 * sin(W * 0.8), lfp: -0.3 + 0.5 * sin(W * 0.8), rfp: -0.3 - 0.5 * sin(W * 0.8), lft: 0, rft: 0, hp: -0.12, hr: 0.12 * sin(W * 0.5), hy: 0.15 * sin(W * 0.33), mouth: 1.15, sy: 1.05, tail: 0.6 }, e);
      p.my += lift * e; p.tum += (0.34 * sin(t * 6) + 0.2 + PI * 2 * smooth((st.tumble || 0) * 1.08)) * e; p.my += 0.35 * sin(PI * smooth(st.tumble || 0)) * e * (lift ? 0 : 1); p.roll += 0.32 * sin(t * 4.3) * e; p.ear = lerp(p.ear, -0.4, e); if (e > 0.4) p.wide = 1;
    }
    // flat on his behind, seeing stars, then up again
    function stunPose(p, st, u, t, T0) {
      wheelLies(p, st); mixIn(p, SIT, 1 - smooth((u - 0.85) / 0.15)); p.my = 0; const k = smooth(T0 / 0.3) * (1 - smooth((u - 0.85) / 0.15)), w = T0 * 5.2, hit = T0 < 0.36 ? sin((T0 / 0.36) * PI) : 0;
      p.sy = 1 - 0.42 * hit; p.by -= 0.03 * hit; p.hr = 0.26 * sin(w) * k; p.hp = 0.2 * cos(w) * k; p.tr = 0.1 * sin(w - 0.6) * k; p.mouth = lerp(0.9, 0.35, smooth(T0 / 0.4)) * k; p.ear = 0.2 * cos(w - 1) * k - 0.5 * hit; p.ears = 0.12 * k;
    }
    function climbPose(p, st, t) {
      wheelLies(p, st); p.my = 0; const w = st.step || 0, q = sin(w), k = cos(w);
      p.by = 0.12; p.bz = 0.02; p.tp = 0.06; p.tr = q * 0.08; p.hp = -0.3; p.hy = q * 0.12; p.sy = 1 + abs(k) * 0.03;
      p.lhx = -0.2; p.rhx = 0.2; p.lhz = p.rhz = -0.42; p.lhy = 0.72 + q * 0.16; p.rhy = 0.72 - q * 0.16; p.lfx = -0.15; p.rfx = 0.15; p.lfz = p.rfz = -0.2; p.lfy = 0.16 - q * 0.13; p.rfy = 0.16 + q * 0.13; p.lfp = p.rfp = -0.25; p.tail = 0.3;
    }
    function fallPose(p, st, t, T0) {
      const m = st.mouse, w = st.wheel, c = cos(st.h), q = sin(st.h), W = t * 21, k = smooth(T0 / 0.15);
      const loc = (o) => { const x = o.x - st.x, z = o.z - st.z; return [x * c + z * q, o.y - st.y, -x * q + z * c]; };
      if (m) { const l = loc(m); p.mx = l[0] + s.fdx; p.my = l[1] + s.fdy; p.mz = l[2] + s.fdz; p.tum = clamp((m.spin || 0) * 0.45, -9, 9) + 0.25 * sin(T0 * 5) * k; }
      if (w) { const l = loc(w); p.wx = l[0] + s.wdx; p.wy = l[1] + s.wdy; p.wz = l[2] + s.wdz; p.wt = (w.spin || 0); }
      p.wa = F.wa; p.roll = F.roll * (1 - smooth(T0 / 0.6)) + 0.35 * sin(T0 * 3.4) * k; p.yaw = F.yaw + (st.tipDir || 1) * 1.9 * smooth(T0 / 0.7);
      p.lhx = -0.4 + 0.1 * cos(W); p.lhy = 0.62 + 0.24 * sin(W); p.lhz = -0.04 + 0.16 * cos(W); p.rhx = 0.4 - 0.1 * cos(W + 2.2); p.rhy = 0.62 + 0.24 * sin(W + 2.2); p.rhz = -0.04 + 0.16 * cos(W + 2.2);
      p.lfx = -0.19; p.rfx = 0.19; p.lfz = -0.02 + 0.17 * sin(W * 0.8); p.rfz = -0.02 - 0.17 * sin(W * 0.8); p.lfy = p.rfy = 0.02; p.lfp = -0.3 + 0.5 * sin(W * 0.8); p.rfp = -0.3 - 0.5 * sin(W * 0.8);
      p.hp = -0.12; p.hr = 0.12 * sin(W * 0.5); p.hy = 0.15 * sin(W * 0.33); p.mouth = 1.15; p.wide = 1; p.ear = -0.35; p.ears = 0.1; p.sy = 1.05; p.tail = 0.6;
    }

    // ---- turn the pose into parts ----
    function limb(tube, a, h, len, r0, r1, bx, by, bz) { // root a -> tip h, slack bows towards b
      const dx = h[0] - a[0], dy = h[1] - a[1], dz = h[2] - a[2], d = hypot(dx, dy, dz), n = tube.n; let sag = sqrt(max(0, len * len - d * d)) * 0.62;
      if (tube.cap && len < 0.45) { const q = (bx * dx + by * dy + bz * dz) / (d * d || 1); bx -= q * dx; by -= q * dy; bz -= q * dz; const m = hypot(bx, by, bz) || 1; bx /= m; by /= m; bz /= m; sag = min(sag, d * 0.4); } // a soft elbow, never a fold
      const cx = a[0] + dx * 0.5 + bx * sag, cy = a[1] + dy * 0.5 + by * sag, cz = a[2] + dz * 0.5 + bz * sag, thin = clamp(sqrt(len / max(d, 0.05)), 0.82, 1.12);
      const cap = tube.cap; for (let i = cap; i < n; i++) { const t = (i - cap) / (n - 1 - cap), p = (1 - t) * (1 - t), q = 2 * t * (1 - t), r = t * t; tube.pts[i * 3] = a[0] * p + cx * q + h[0] * r; tube.pts[i * 3 + 1] = a[1] * p + cy * q + h[1] * r; tube.pts[i * 3 + 2] = a[2] * p + cz * q + h[2] * r; tube.w[i] = tube.th[i] = lerp(r0, r1, t) * thin; }
      if (cap) { // the root closes in a round dome: his shoulder
        const u = V.norm([cx - a[0], cy - a[1], cz - a[2]]), R0 = tube.w[cap];
        for (let i = 0; i < cap; i++) { const q = (1 - i / cap) * PI / 2, e = sin(q) * 0.999; for (let k = 0; k < 3; k++) tube.pts[i * 3 + k] = a[k] - u[k] * R0 * e; tube.w[i] = tube.th[i] = max(0.001, R0 * cos(q)); tube.tilt[i] = e; }
      }
      return V.norm([h[0] - cx, h[1] - cy, h[2] - cz]);
    }
    // matrix at h with +Y along d and -Z roughly along the reference f
    // (the sideways axis is eased from the last frame, so a windmilling paw never flips over)
    function along(h, d, f, old, k) { let x = V.cross(d, f); const l = V.len(x); x = l < 0.05 ? old.slice() : V.mul(x, 1 / l); for (let i = 0; i < 3; i++) x[i] = lerp(old[i], x[i], k * min(1, l * 2)); x = V.sub(x, V.mul(d, V.dot(x, d))); x = V.norm(V.len(x) < 1e-3 ? V.cross(d, [0.3, 0.9, 0.2]) : x); old[0] = x[0]; old[1] = x[1]; old[2] = x[2]; const z = V.cross(x, d); return new Float32Array([x[0], x[1], x[2], 0, d[0], d[1], d[2], 0, z[0], z[1], z[2], 0, h[0], h[1], h[2], 1]); }

    // on slopes (Free Roam) he and the wheel stand square to the ground: the smallest turn that takes "up" to the ground's normal
    const FLATM = M.id(); function stand(st) { const x = st.nx || 0, y = st.ny ?? 1, z = st.nz || 0; if (y > 0.9999) return FLATM; const k = 1 / (1 + max(y, -0.9)); return new Float32Array([1 - x * x * k, -x, -x * z * k, 0, x, y, z, 0, -x * z * k, -z, 1 - z * z * k, 0, 0, 0, 0, 1]); }
    function build(R, st, p, t, dt, ex, phase) {
      const FR = M.mul(M.t(st.x, st.y, st.z), stand(st), M.ry(-st.h)); count = tris = 0;
      const put = (mesh, m, o) => { R.draw(mesh, m, o); count++; tris += mesh.n / 3; };
      for (const k in opt) opt[k].flash = ex.flash || 0;
      // wheel
      const fat = 1 + (1 - p.wsq) * 0.5;
      const away = st.rest && (phase === 'walk' || phase === 'climb' || phase === 'stun') ? st.rest : null, WR = away ? M.mul(M.t(away.x, away.y, away.z), M.ry(-away.h)) : FR; // on foot the wheel stays where it fell
      if (!st.nowheel || ex.menu) put(A.wheel, M.mul(WR, M.t(p.wx, p.wy + (phase === 'fall' ? 0 : wheelLift(p.wa)) + 0.002 + 0.01 * abs(sin(p.wa)), p.wz), M.rz(-p.wa), M.s(fat, p.wsq, fat), M.t(0, RAD, 0), M.rz(-p.wt * 0.35), M.rx(-((away ? away.roll : st.roll) % T) - p.wt)), opt.wheel);
      // mouse root
      const MR = M.mul(FR, M.t(p.mx, p.my, p.mz), M.ry(p.yaw), M.rz(-p.roll), M.t(0, 0.5, 0), M.rx(-p.tum), M.t(0, -0.5, 0)); mid = M.pt(MR, 0, 0.5, 0);
      const wide = 1 / sqrt(max(0.4, p.sy)), TM = M.mul(M.t(p.bx, p.by, p.bz), M.rx(-p.tp), M.rz(-p.tr), M.ry(p.ty), M.s(wide, p.sy, wide));
      put(A.torso, M.mul2(MR, TM), opt.fur);
      const nk = M.pt(TM, 0, 0.51, 0), hs = 1 + (p.sy - 1) * 0.35;
      const HM = M.mul(MR, M.t(nk[0], nk[1] + p.hdy, nk[2] - p.hdz), M.ry(p.hy), M.rz(-p.hr), M.rx(-p.hp), M.s(1 / sqrt(hs), hs, 1 / sqrt(hs)));
      put(A.head, HM, opt.fur);
      for (const sd of [1, -1]) { const lag = p.ear + s.ear + (sd > 0 ? 1 : -1) * s.sway * 0.12, tw = s.twitch > 0 && sd > 0 ? sin(s.twitch * 40) * 0.12 : 0; put(A.ear, M.mul(HM, M.t(sd * 0.215, 0.355, 0.02), M.rz(-sd * (0.56 + p.ears + tw + (acc.ears || 0))), M.rx(lag), M.ry(-sd * 0.22), M.s(sd, 1, 1)), opt.fur); }
      if (A.hat) { const m = M.mul(HM, M.t(...acc.pos), M.rx(-acc.tilt[1]), M.rz(-acc.tilt[0])); put(A.hat, m, opt.hat); if (A.spin) { whirl = (whirl + dt * (2.5 + s.sp * 2.4 + 14 * s.air)) % T; put(A.spin, M.mul(m, M.t(0, acc.spinY, 0), M.ry(whirl)), opt.hat); } }
      // face
      const ef = (sd) => M.mul(HM, M.t(0, EYE_Y, 0), eyeAt(sd));
      if (s.diz > 0.5) for (const sd of [1, -1]) put(A.eye_swirl, M.mul(ef(sd), M.rz(sd * t * 5)), opt.eye);
      else { const joy = s.joy > 0.5 || (ex.menu && s.wave > 0.6), kind = p.wide > 0.5 ? 'wide' : joy ? 'happy' : s.sad > 0.4 ? 'sad' : 'open', b = kind === 'open' || kind === 'sad' ? max(0.08, 1 - smooth(1 - abs(s.blinkK))) : 1; put(A['eye_' + kind], M.mul(HM, M.t(0, EYE_Y, 0), M.s(1, b, 1)), opt.eye); }
      if (p.mouth > 0.04) { const q = min(1.2, p.mouth); put(A.mouth, M.mul(HM, M.t(0, 0.088, -0.352), M.rx(0.12), M.s(0.7 + 0.3 * q, 0.25 + 0.9 * q, 1)), opt.eye); }
      if (s.sad > 0.4) { // a trembling lip and tears
        put(A.frown, M.mul(HM, M.t(0, 0.088 + 0.004 * sin(t * 22), -0.352), M.rx(0.12)), opt.eye);
        for (const sd of [1, -1]) for (const o of [0, 0.5]) { const q = (t * 0.62 + o + (sd > 0 ? 0.21 : 0)) % 1, a = M.pt(HM, sd * (0.155 + 0.05 * q), EYE_Y - 0.09 - 0.26 * q * q - 0.04 * q, -0.335 - 0.02 * q); R.sprite(a[0], a[1], a[2], 0.034 + 0.02 * min(1, q * 3), '#7fd0ff', 0.95 * min(1, q * 6) * min(1, (1 - q) * 5) * s.sad, 0); }
      }
      // arms and legs
      const lhand = [p.lhx, p.lhy, p.lhz], rhand = [p.rhx, p.rhy, p.rhz], grab = smooth(s.crouch) * (phase === 'ride' || phase === 'finish' || phase === 'ready' ? 1 : 0);
      for (const [k, sd, h] of [['L', -1, lhand], ['R', 1, rhand]]) {
        const up = smooth(((sd < 0 ? p.lhy : p.rhy) - p.by - 0.38) / 0.22) * (1 - grab), a = M.pt(TM, sd * lerp(0.158, 0.118, up), lerp(0.39, 0.36, up), -0.015), gk = smooth((grab - 0.05) / 0.7), dn = [sd * lerp(0.25, 1, gk), lerp(-0.8, 0.75, gk), lerp(0.45, 0, gk)];
        // stubby arms: every pose is drawn in towards the shoulder, except where his paws must reach the wheel
        const reach = lerp(phase === 'lift' ? 1 : ARM, 1, grab); for (let i = 0; i < 3; i++) h[i] = a[i] + (h[i] - a[i]) * reach;
        { const hx = h[0] - nk[0], hy = h[1] - (nk[1] + p.hdy + 0.21), hz = h[2] - (nk[2] - p.hdz), d = hypot(hx / 0.385, hy / 0.33, hz / 0.35); if (d < 1 && grab < 0.5) { const q = min(1.5, 1 / max(0.3, d)); h[0] = nk[0] + hx * q; h[2] = nk[2] - p.hdz + hz * q; } } // and never inside his head
        const e = limb(tb['arm' + k], a, h, lerp(phase === 'lift' ? 0.4 : 0.26, 0.6, grab), lerp(0.092, 0.098, up), 0.066, dn[0], dn[1], dn[2]); soft.bend(tb['arm' + k], 0, 0, 1);
        put(A.hand, M.mul(MR, along(h, e, [-sd * gk, 0.25 * (1 - gk), gk - 1], palm[k], 1 - Math.exp(-16 * dt)), M.s(sd, 1, 1)), opt.skin);
        const c = k === 'L' ? 'l' : 'r', f = [p[c + 'fx'], p[c + 'fy'], p[c + 'fz']], hp = M.pt(TM, sd * 0.135, 0.13, -0.02);
        limb(tb['leg' + k], hp, f, 0.2 + 0.28 * grab, 0.105, 0.052, sd * (0.4 + grab), 0.5 * grab, -0.8 * (1 - grab)); soft.bend(tb['leg' + k], 1, 0, 0);
        put(A.foot, M.mul(MR, M.t(f[0], f[1], f[2]), M.rz(-sd * p[c + 'fr'] - p[c + 'ft']), M.ry(-sd * p.splay), M.rx(p[c + 'fp'])), opt.skin);
      }
      tailShape(TM, p, t, phase); if (acc.scarf) scarfShape(TM, p, t, ex); if (acc.cape) capeShape(TM, p, t, ex, phase);
      soft.upload(); put(soft.mesh, MR, opt.fur);
      if (s.diz > 0.5) { const q = min(1, s.dizT * 5) * (1 - smooth((s.dizU - 0.86) / 0.14)); if (q > 0.02) put(A.stars, M.mul(MR, M.t(nk[0], nk[1] + 0.5, nk[2]), M.rz(0.14 * sin(t * 2.1)), M.rx(0.16), M.ry(t * 3.6), M.s(q)), opt.star); }
      if (s.bub > 0.02) { const q = s.bub, r = 1.62 * q, c = M.pt(FR, p.mx * 0.5, 1.42, 0); put(A.bubble, M.mul(M.t(c[0], c[1], c[2]), M.s(r * (1 + 0.02 * sin(t * 4)), r * (1 - 0.02 * sin(t * 4)), r)), opt.bubble); }
    }
    // a long tail that rises behind him and curls into a hook that reads from behind
    function tailShape(TM, p, t, phase) {
      const b = M.pt(TM, 0, 0.12, 0.2), q = tb.tail, n = q.n, L = 0.05, ground = phase === 'stun' || phase === 'tip' || phase === 'dizzy' || phase === 'lift' || phase === 'fall';
      let x = b[0], y = b[1], z = b[2]; const sw = s.sway, up = p.tail, fl = clamp(s.vy / 8, -1, 1) * s.air, lie = smooth(s.crouch);
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1); q.pts[i * 3] = x; q.pts[i * 3 + 1] = ground ? max(y, 0.035 - (phase === 'fall' ? 9 : 0)) : y; q.pts[i * 3 + 2] = z; q.w[i] = q.th[i] = u > 0.96 ? 0.012 : lerp(0.04, 0.021, u);
        // el: how far the tail has turned from "back" to "up"; cu: roll in the plane facing the camera
        const el = lerp(-0.25 + up * 0.5 + lie * 0.35, 1.38, smooth(u * 2.1)) - fl * 0.7 * u, wag = sin(t * 3.2 - u * 4) * (0.16 + 0.1 * clamp(s.sp / 10, 0, 1)) * smooth(u * 3);
        const cu = 0.95 * smooth(u * 2.6) - 4.9 * clamp((u - 0.4) / 0.6, 0, 1) ** 1.5 + wag + sw * (0.5 + u);
        const ce = cos(el), se = sin(el); x += L * se * sin(cu); y += L * se * cos(cu); z += L * (ce + 0.1);
        if (el < 0.9) { x += L * ce * sw * 0.8; }
      }
      soft.bend(q, 1, 0, 0);
    }
    function scarfShape(TM, p, t, ex) {
      const sp = clamp(s.sp / (ex.speedMax || 12), 0, 1.1), wind = clamp(sp * 1.15 + s.air * 0.25, 0, 1), rise = clamp(-s.vy * 0.05, -0.4, 0.5) * s.air, lie = smooth(s.crouch);
      for (const [k, sd, len] of [['sc1', -1, 0.4], ['sc2', 1, 0.34]]) {
        const q = tb[k], n = q.n, b = M.pt(TM, sd * 0.02, 0.485, 0.225); let [x, y, z] = b; const L = len / (n - 1);
        for (let i = 0; i < n; i++) {
          const u = i / (n - 1), fr = 9 + 5 * wind; q.pts[i * 3] = x; q.pts[i * 3 + 1] = y; q.pts[i * 3 + 2] = z; q.w[i] = lerp(0.03, 0.062, smooth(u * 2.5)); q.th[i] = i === n - 1 ? 0.006 : 0.014;
          const dn = lerp(-1.15, 0.12, wind) + lie * 0.6 + rise + sin(t * fr - u * 5 + sd) * (0.1 + 0.4 * wind) * u, side = sd * (0.42 + 0.25 * wind) + s.sway * 0.7 + sin(t * fr * 0.7 - u * 4 + sd * 2) * 0.22 * wind * u;
          const c = cos(dn); x += L * sin(side); y += L * sin(dn) * cos(side); z += L * max(0.12, c) * cos(side);
        }
        soft.bend(q, 1, 0, 0);
      }
    }

    function capeShape(TM, p, t, ex, phase) {
      const sp = clamp(s.sp / (ex.speedMax || 12), 0, 1.1), wind = clamp(sp * 1.1 + s.air * 0.3, 0, 1), rise = clamp(-s.vy * 0.06, -0.4, 0.6) * s.air, lie = smooth(s.crouch), q = tb.cape, n = q.n, L = 0.5 / (n - 1), low = phase === 'fall' ? -9 : 0.03;
      let [x, y, z] = M.pt(TM, 0, 0.49, 0.155);
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1); q.pts[i * 3] = x; q.pts[i * 3 + 1] = max(y, low); q.pts[i * 3 + 2] = z; q.w[i] = lerp(0.15, 0.36, smooth(u * 1.25)); q.th[i] = 0.012;
        const flap = sin(t * (7 + 6 * wind) - u * 5) * (0.05 + 0.32 * wind) * u, dn = lerp(lerp(-1.12, -0.2, wind), 0.02, lie) + (u < 0.25 ? 0.25 : 0) + rise + flap, side = s.sway * 0.6 * u;
        x += L * sin(side); y += L * sin(dn); z += L * cos(dn);
      }
      soft.bend(q, 1, 0, 0, 0.34 * (1 - 0.45 * wind));
    }

    // ---- per frame ----
    function draw(R, st, t, dt, ex) {
      ex = ex || {}; HW = wh.half || HALF; let ph = ex.menu ? 'ready' : st.phase; const bare = st.nowheel && !ex.menu, cheer = bare && ph === 'finish'; const gloom = ph === 'lost'; if (bare && (ph === 'ready' || ph === 'finish' || gloom)) ph = 'walk'; /* a race on foot */ const T0 = st.phaseT || 0, len = st.phaseLen > 0 ? st.phaseLen : { tip: 0.8, dizzy: 1, stun: 1.5, lift: 1.1, mount: 0.6 }[ph] || 1, u = clamp(T0 / len, 0, 1);
      const jump = prev && hypot(st.x - lastX, st.z - lastZ) > 3, cut = !prev || jump || (prev === 'fall' && ph !== 'fall') || (ex.menu && prev !== 'ready');
      if (cut) { Object.assign(s, { sp: st.speed || 0, lean: st.lean || 0, crouch: st.crouch || 0, tip: st.tip || 0, air: st.air ? 1 : 0, vy: 0, sway: 0, swayV: 0, land: 9, ear: 0, earV: 0, acc: 0, h: st.h, joy: 0, bub: 0 }); s.age = 9; }
      if (ph !== prev) {
        Object.assign(F, P); s.age = cut ? 9 : 0;
        if (abs(F.tum) > 3) F.tum = Math.atan2(sin(F.tum), cos(F.tum)); // a whole turn is no turn
        if (ph === 'walk' && prev === 'ride') { F.mx = F.mz = F.wy = 0; F.my = 0.2; F.wx = -0.35 * ((st.rest && st.rest.d) || 1); F.wa = 0; } // off his wheel in mid-air
        if (ph === 'walk' && (prev === 'tip' || prev === 'dizzy')) F.mx = F.my = F.mz = F.yaw = 0; // his own feet are the origin from here on
        if (ph === 'lift' && prev === 'walk') { const c = cos(st.h), q = sin(st.h), x = lastX - st.x, z = lastZ - st.z, d = st.tipDir || 1; F.mx = x * c + z * q; F.mz = -x * q + z * c; F.my = 0; let y = st.h - s.h; y = Math.atan2(sin(y), cos(y)); const go = d * SIT_YAW; F.yaw = go + Math.atan2(sin(y - go), cos(y - go)); s.fromFoot = 1; } else if (ph !== 'lift') s.fromFoot = 0;
        if (prev === 'mount' && ph === 'ride') s.land = 0.02;
        if (ph === 'fall') { // keep him and the wheel exactly where they were drawn; the sim supplies the movement
          const c = cos(st.h), q = sin(st.h), l = (o) => { const x = o.x - st.x, z = o.z - st.z; return [x * c + z * q, o.y - st.y, -x * q + z * c]; };
          const base = cut ? { mx: 0, my: 0, mz: 0, wx: 0, wy: 0, wz: 0 } : null, a = st.mouse ? l(st.mouse) : [0, 0, 0], b = st.wheel ? l(st.wheel) : [0, 0, 0];
          if (base) s.fdx = s.fdy = s.fdz = s.wdx = s.wdy = s.wdz = 0; else { s.fdx = P.mx - a[0]; s.fdy = P.my - a[1]; s.fdz = P.mz - a[2]; s.wdx = P.wx - b[0]; s.wdy = P.wy + wheelLift(P.wa) - b[1]; s.wdz = P.wz - b[2]; }
          if (!cut && abs(s.fdx) + abs(s.fdy) + abs(s.fdz) > 6) s.fdx = s.fdy = s.fdz = 0;
        }
        prev = ph;
      }
      lastX = st.x; lastZ = st.z; s.age += dt;
      // smoothing
      const osp = s.sp; s.sp = damp(s.sp, ex.menu ? 0 : st.speed || 0, 10, dt); if (dt > 0) s.acc = damp(s.acc, (s.sp - osp) / dt, 5, dt);
      const ol = s.lean; s.lean = damp(s.lean, ex.menu ? 0 : st.lean || 0, 26, dt); s.crouch = damp(s.crouch, ex.menu ? 0 : st.crouch || 0, 30, dt); s.tip = damp(s.tip, ph === 'ride' ? st.tip || 0 : 0, 14, dt);
      s.air = damp(s.air, st.air && !ex.menu ? 1 : 0, st.air ? 14 : 20, dt); s.vy = damp(s.vy, st.air ? st.vy || 0 : 0, 14, dt); s.wind += dt * (9 + 11 * s.tip); s.land += dt; if ((st.landT ?? 9) < 0.5 && !st.air && ph === 'ride') s.land = min(s.land, st.landT);
      let dh = st.h - s.h; dh = Math.atan2(sin(dh), cos(dh)); s.h = st.h; if (dt > 0) s.turn = damp(s.turn, clamp(dh / dt, -4, 4), 8, dt);
      // springs: the tail and ears swing after the body
      const h = min(dt, 0.033), goal = -s.lean * 0.75 - s.turn * 0.16; s.swayV += ((goal - s.sway) * 60 - s.swayV * 6) * h; s.sway += s.swayV * h; void ol;
      const eg = 0.3 * clamp(s.sp / 12, 0, 1); s.earV += ((eg + s.acc * 0.02 - s.ear) * 130 - s.earV * 12) * h; s.ear = clamp(s.ear + s.earV * h, -0.6, 0.8);
      const joy = (ph === 'finish' || cheer) && s.sp < 4 ? 1 : 0; s.joy = damp(s.joy, joy, 6, dt); s.bub = damp(s.bub, ph === 'rescue' ? 1 : 0, 9, dt); s.sad = damp(s.sad || 0, gloom && abs(s.sp) < 1.6 && !(bare && st.air) ? 1 : 0, 5, dt);
      // blinking, glancing about, waving
      s.blink -= dt; if (s.blink < -0.16) s.blink = 1.4 + ((t * 7.31) % 2.6); s.blinkK = s.blink < 0 ? abs(s.blink + 0.08) / 0.08 : 1;
      const lk = t % 6.4; s.look = damp(s.look, ex.menu ? 0 : lk < 2 ? 0 : lk < 3.4 ? 0.85 : lk < 4.2 ? 0 : lk < 5.5 ? -0.75 : 0, 6, dt); s.lookP = damp(s.lookP, lk > 2 && lk < 3.4 ? 0.12 : 0, 6, dt); s.twitch = lk > 4.3 && lk < 4.6 ? lk - 4.3 : 0;
      const wv = t % 6; s.wave = damp(s.wave, ex.menu && wv > 1.2 && wv < 3.4 ? 1 : 0, 9, dt);
      if ((ex.menu || s.joy > 0.1) && R.cam) { const e = R.cam.eye, a = Math.atan2(e[0] - st.x, -(e[2] - st.z)) - st.h, q = Math.atan2(sin(a), cos(a)); s.camYaw = damp(s.camYaw, clamp(-q, -0.95, 0.95), 5, dt); } else s.camYaw = damp(s.camYaw, 0, 5, dt);
      s.diz = ph === 'dizzy' || ph === 'stun' ? 1 : 0; s.dizT = T0; s.dizU = u;

      const p = P0; Object.assign(p, REST); let mixT = 0.16;
      if (ph === 'tip') { tipPose(p, st, u, t); mixT = 0; if (T0 < 0.12) blendLimbs(p, T0 / 0.12); }
      else if (ph === 'dizzy') dizzyPose(p, st, u, t, T0);
      else if (ph === 'lift') { liftPose(p, st, u, t); if (s.fromFoot) mixT = 0.28; }
      else if (ph === 'mount') mountPose(p, st, u, t);
      else if (ph === 'walk') { walkPose(p, st, t); if (st.flail > 0) flail(p, st, t, smooth(st.flail), 0); if (cheer && s.joy > 0.02) { const b = abs(sin(t * 5.2)); p.my += 0.34 * b * s.joy; mixIn(p, { lhx: -0.4, rhx: 0.4, lhy: 0.98 + 0.08 * sin(t * 10), rhy: 0.98 - 0.08 * sin(t * 10), mouth: 0.9, hp: -0.12, hy: s.camYaw * 0.7 }, s.joy); } if (s.sad > 0.001) { const sob = max(0, sin(t * 2.6)) ** 6; mixIn(p, { ...SAD, lfy: 0.1, rfy: 0.1, lfp: 1.1, rfp: 1.1, hr: 0.09 * sin(t * 0.9), hp: SAD.hp + 0.05 * sob, sy: 0.95 + 0.05 * sob, my: 0 }, s.sad); } mixT = 0.2; }
      else if (ph === 'stun') { stunPose(p, st, u, t, T0); mixT = 0.08; }
      else if (ph === 'climb') climbPose(p, st, t);
      else if (ph === 'fall') { fallPose(p, st, t, T0); mixT = 0; if (s.age < 0.15) blendLimbs(p, s.age / 0.15); }
      else { if (ph === 'rescue') { p.roll = 0.05 * sin(t * 1.7); } ridePose(p, st, t, dt, ex); if (st.flail > 0) flail(p, st, t, smooth(st.flail), 0.42); if (ph === 'rescue') mixIn(p, { lhx: -0.44, rhx: 0.44, lhy: 0.6 + 0.04 * sin(t * 2.2), rhy: 0.6 - 0.04 * sin(t * 2.2), hp: -0.08 }, 0.8);
        if (s.sad > 0.001) { const sob = max(0, sin(t * 2.6)) ** 6; mixIn(p, { ...SAD, hr: 0.09 * sin(t * 0.9), hp: SAD.hp + 0.05 * sob, sy: 0.95 + 0.05 * sob, my: TOP - 0.02 }, s.sad); } }
      if (mixT && s.age < mixT) { const k = smooth(s.age / mixT); for (const n of KEYS) if (n !== 'wide') p[n] = lerp(F[n], p[n], k); }
      Object.assign(P, p); build(R, st, P, t, dt, ex, ph);
    }
    const P0 = { ...REST }, LIMB = ['bx', 'by', 'bz', 'tp', 'tr', 'ty', 'sy', 'hy', 'hp', 'hr', 'hdy', 'hdz', 'ear', 'ears', 'lhx', 'lhy', 'lhz', 'rhx', 'rhy', 'rhz', 'lfx', 'lfy', 'lfz', 'lfp', 'lfr', 'lft', 'rfx', 'rfy', 'rfz', 'rfp', 'rfr', 'rft', 'splay', 'wsq', 'mouth', 'tail'];
    const blendLimbs = (p, k) => { k = smooth(k); for (const n of LIMB) p[n] = lerp(F[n], p[n], k); };

    return { draw, setLook, look, head: (st) => mid ? mid.slice() : [st.x, st.y + TOP + 0.5, st.z], stats: () => ({ draws: count, tris }), pose: () => P };
  };
})();
