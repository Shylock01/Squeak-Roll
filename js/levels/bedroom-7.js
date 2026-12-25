// Side race 7: Runaway Robo-Vac. The vacuum cleaner is after him: keep rolling, take clean lines, jump the dust instead of braking.
(function () {
  const PI = Math.PI, W = 6.5, cl = (v, a, b) => (v < a ? a : v > b ? b : v);
  // ---- the robot vacuum: a big round body, a screen with two cross eyes, a brush roller and two whirling side brushes ----
  const vac = (o) => (H, c) => {
    const th = MC.HAZARDS.chase(H, o, c), st0 = th.step, rs = th.reset; let last = o.from, woke = false, over = false;
    th.reset = () => { rs(); last = o.from; woke = over = false; }; th.step = (dt, t, sim) => { st0(dt, t, sim); const q = th.chaser(); if (q !== null) { woke = true; last = q; } else if (woke) over = true; };
    th.draw = (R, t) => {
      const { G, M } = MC, on = woke && !over, m = M.mul(H.at(cl(last, 0, c.length), on ? Math.sin(t * 2.6) * 0.25 : 0, 0.02, on ? Math.sin(t * 2.6 + 1) * 0.06 : 0), M.t(0, on ? Math.abs(Math.sin(t * 23)) * 0.05 : 0, last < 0 ? -last : 0)), far = Math.hypot(R.cam.eye[0] - m[12], R.cam.eye[1] - m[13] - 2, R.cam.eye[2] - m[14]), alpha = 0.16 + 0.84 * cl((far - 5) / 4, 0, 1); // see-through when it comes between the camera and him
      R.draw(H.model(R, 'vacbody', () => { const g = G.empty(), cy = (a, b, h, k, x, y, z, q, n = 24) => G.into(g, G.xf(G.cyl(a, b, h, k, n), q ? M.mul(M.t(x, y, z), q) : M.t(x, y, z)));
        G.into(g, G.lathe([[0, 2.35], [1.9, 2.3], [2.6, 2.1], [2.85, 1.75], [2.9, 0.75], [2.75, 0.35], [2.3, 0.22], [0, 0.22]], (x, y) => MC.col(y > 2 ? '#ffffff' : '#eef2fa'), 48)); G.into(g, G.xf(G.torus(2.9, 0.2, '#ff3f55', 56, 10), M.t(0, 0.78, 0))); G.into(g, G.xf(G.torus(2.05, 0.09, '#ff3f55', 48, 8), M.t(0, 2.3, 0)));
        cy(0.95, 1.05, 0.5, '#3b4a78', 0, 2.5, 0.35, null, 32); cy(0.7, 0.7, 0.08, '#5ad1ff', 0, 2.78, 0.35, null, 28); cy(0.05, 0.05, 1.2, '#3b4a78', 1.1, 2.8, 1.2, null, 8); // turret, antenna
        const face = G.grid(18, 4, (u, v) => { const q = -0.72 + u * 1.44, y = 0.98 + v * 0.98, r = 2.98 - Math.max(0, v - 0.6) * 0.35; return [[Math.sin(q) * r, y, -Math.cos(q) * r], [Math.sin(q), 0.1, -Math.cos(q)]]; }, '#221a3d'); G.into(g, face);
        for (let i = 0; i < 15; i++) { const q = -0.75 + (i / 14) * 1.5; G.into(g, G.xf(G.box(0.16, 0.6, 0.3, i % 2 ? '#ffd23f' : '#3a7dff'), M.mul(M.ry(-q), M.t(0, 0.34, -2.85)))); } // the comb of bristles
        for (const s of [-1, 1]) cy(0.5, 0.5, 0.32, '#3b2f63', s * 2.35, 0.42, 1.1, M.rz(PI / 2), 18); G.into(g, G.xf(G.box(1.5, 0.7, 0.2, '#3ddc97'), M.t(0, 1.4, 2.85))); return g; }), m, { ...H.look, gloss: 0.7, cast: true, alpha });
      const brush = H.model(R, 'vacbrush', () => { const g = G.cyl(0.32, 0.32, 0.2, '#ff3f55', 16); for (let i = 0; i < 5; i++) G.into(g, G.xf(G.box(0.14, 0.08, 1.25, i % 2 ? '#ffd23f' : '#ffffff'), M.mul(M.ry((i / 5) * PI * 2), M.t(0, -0.05, 0.75)))); return g; }); for (const s of [-1, 1]) R.draw(brush, M.mul(m, M.t(s * 2, 0.28, -2.15), M.ry(on ? s * t * 16 : 0)), { ...H.look, alpha });
      const blink = !over && H.frac(t * 0.37) > 0.05; for (const s of [-1, 1]) { const q = s * 0.3; R.draw(H.model(R, 'vaceye' + s, () => { const g = G.xf(G.sphere(0.4, '#ff5247', 20, 14), M.s(1, 1, 0.25)); G.into(g, G.xf(G.sphere(0.14, '#ffffff', 10, 8), M.t(-s * 0.1, 0.1, -0.1))); G.into(g, G.xf(G.box(1.05, 0.22, 0.16, '#221a3d'), M.mul(M.t(0, 0.34, -0.1), M.rz(s * 0.42)))); return g; }), M.mul(m, M.ry(-q), M.t(0, 1.45, -3.0), M.s(1, blink ? 1 : 0.15, 1)), { gloss: 0.8, rim: 0.6, cast: false, alpha: alpha < 0.6 ? alpha * 0.4 : 1 }); if (on && alpha > 0.6) { const p = M.pt(m, s * 0.9, 1.45, -3.1); R.sprite(p[0], p[1], p[2], 1.6, '#ff5a4a', 0.35, 0); } }
      const an = M.pt(m, 1.1, 3.5, 1.2), f = on && H.frac(t * 3) < 0.5; R.sprite(an[0], an[1], an[2], f ? 1.3 : 0.4, f ? '#ff4a3c' : '#a03040', 0.9, 0); if (!on) return; R.light(an[0], an[1] - 1.5, an[2] - 2, 14, '#ff5a4a', f ? 1 : 0.5);
      for (let i = 0; i < 14; i++) { const u = H.frac(t * 1.7 + i * 0.37), z = -2.6 - (1 - u) * 5.5, p = M.pt(m, Math.sin(i * 2.4) * 2.8 * (1.1 - u), 0.3 + H.frac(i * 0.61) * 1.4 * (1 - u), z); R.sprite(p[0], p[1], p[2], 0.2 + 0.15 * (i % 3), i % 4 ? '#c9b8e0' : '#ffe2a0', 0.75 * Math.sin(PI * u), 0); } // dust being sucked in
      for (let i = 0; i < 10; i++) { const u = H.frac(t * 1.2 + i * 0.29), p = M.pt(m, Math.sin(i * 3.1) * 3.2, 0.3 - u * u * 6, 3 + u * 2.5); R.sprite(p[0], p[1], p[2], 0.35, i % 2 ? '#e8b05a' : '#f6d79a', 1 - u, 0); } // crumbs falling behind it
    };
    return th;
  };
  // ---- dust bunnies: fluffy, harmless, but they cling to the wheel and slow him down. Jump over them or pass beside them ----
  const DUST = ['#b9a5dc', '#a7b4e0', '#cdb6e6'];
  const bunnies = (o) => (H, c) => {
    const w = (o.w || c.halfW(o.s) * 2) / 2, n = Math.max(2, Math.round((w * 2) / 1.5)), d0 = o.d || 0; let stuck = -9;
    return { s0: o.s - 1.6, s1: o.s + 1.6, dust: true, w, d: d0, reset() { stuck = -9; }, mod(st, t) { if (Math.abs(st.s - o.s) < 1.3 && Math.abs(st.d - d0) < w + 0.3 && st.y < c.yAt(o.s) + 0.9) { if (t - stuck > 1.5) H.emit('thump'); stuck = t; } if (t - stuck < 0.45) st.cap = Math.min(st.cap ?? 99, 5); },
      draw(R, t) { const { G, M } = MC; for (let i = 0; i < n; i++) { const C = DUST[(i + (o.s | 0)) % 3], hop = Math.abs(Math.sin(t * 4 + i * 1.3)), x = n > 1 ? d0 - w + 0.75 + (i * (w * 2 - 1.5)) / (n - 1) : d0; R.draw(H.model(R, 'bunny' + C, () => { const g = G.empty(), s = (r, k, x, y, z, m) => G.into(g, G.xf(G.sphere(r, k, 12, 9), m ? M.mul(M.t(x, y, z), m) : M.t(x, y, z))), L = MC.mix(MC.col(C), '#ffffff', 0.35); s(0.55, C, 0, 0.55, 0); for (let i = 0; i < 16; i++) { const q = i * 2.4, y = -0.7 + (i / 15) * 1.5, r = Math.sqrt(Math.max(0, 1 - y * y)); s(0.22, i % 3 ? C : L, Math.cos(q) * r * 0.48, 0.55 + y * 0.45, Math.sin(q) * r * 0.48); } for (const e of [-1, 1]) { s(0.17, L, e * 0.2, 1.3, 0.05, M.mul(M.rz(-e * 0.2), M.s(0.8, 2.3, 0.7))); s(0.13, '#ffffff', e * 0.2, 0.68, 0.55); s(0.075, '#2b2340', e * 0.19, 0.67, 0.65); } s(0.07, '#ff8fb0', 0, 0.52, 0.68); return g; }), M.mul(H.at(o.s + (i % 2 ? 0.35 : -0.35), x, hop * 0.35), M.ry(Math.sin(t * 2 + i) * 0.4), M.s(1.05, 0.9 + hop * 0.2, 1.05)), { ...H.look, gloss: 0.05, rim: 0.7, cast: true }); }
        if (t - stuck < 0.6) for (let i = 0; i < 8; i++) { const u = (t - stuck) / 0.6, p = H.spot(o.s, d0 + Math.sin(i * 2.4) * w, 0.5 + u * 2); R.sprite(p[0], p[1], p[2], 0.6, '#cdb6e6', 0.7 * (1 - u), 0); } } };
  };
  // ---- skittles to weave through: a touch knocks them over and costs speed ----
  const skittles = (at) => (H, c) => {
    const down = at.map(() => -1), P = at.map(([s, d]) => ({ s, d, p: H.spot(s, d) })), S = at.map((q) => q[0]);
    return { s0: Math.min(...S) - 2, s1: Math.max(...S) + 2, pins: at, reset() { down.fill(-1); }, mod(st, t) { P.forEach((q, i) => { if (down[i] < 0 && Math.hypot(st.x - q.p[0], st.z - q.p[2]) < 1.15 && st.y < q.p[1] + 2) { down[i] = t; H.emit('thump'); } if (down[i] >= 0 && t - down[i] < 0.5) st.cap = Math.min(st.cap ?? 99, 4.5); }); },
      draw(R, t) { const { G, M } = MC, g = H.model(R, 'skittle', () => { const f = [[0, 3], [0.3, 2.92], [0.42, 2.6], [0.36, 2.25], [0.3, 1.95], [0.44, 1.5], [0.62, 0.95], [0.58, 0.4], [0.4, 0], [0, 0]], g = G.lathe(f, (x, y) => MC.col((y > 1.85 && y < 2) || (y > 2.12 && y < 2.27) ? '#ff3f55' : y < 0.12 ? '#ff3f55' : '#fffaf0'), 24); for (const e of [-1, 1]) G.into(g, G.xf(G.sphere(0.07, '#2b2340', 8, 6), M.t(e * 0.15, 2.62, 0.4))); return g; });
        P.forEach((q, i) => { const k = down[i] < 0 ? 0 : cl((t - down[i]) / 0.35, 0, 1); if (down[i] >= 0 && t - down[i] > 4) return; R.draw(g, M.mul(H.at(q.s, q.d, 0.02 + k * 0.4), M.rx(-k * k * 1.5)), { ...H.look, gloss: 0.75, cast: true }); }); } };
  };
  // ---- crackers over a hole: they hold him just long enough, then crumble away ----
  const cracker = (s, len, drop) => (H, c) => {
    const th = MC.HAZARDS.plat(H, { t: 'plat', s, len, w: 5.6, drop }, c), cr = th.carry, rs = th.reset; let hit = -9; th.carry = (st, t, dt) => { const k = cr(st, t, dt); if (k && (t - hit > drop + 3)) hit = t; return k; }; th.reset = () => { rs(); hit = -9; };
    th.mod = (st) => { if (st.invuln > 0 && !st.air && c.isSolid(st.s) && !c.isSolid(st.s + 3)) st.invuln = 0.01; }; // while he blinks he would be held at the edge of the hole, but the crackers do carry him
    th.s0 = s - len / 2 - 3.5; th.draw = (R, t) => { const { G, M } = MC, p = th.where(t), a = c.at(s), q = t - hit; if (p.y < a.y - 30) return; R.draw(H.model(R, 'cracker' + len, () => { const g = G.empty(), w = 5.6, l = len - 0.12, pt = [], nx = 9, nz = 7, e = 0.22; for (let i = 0; i < nx; i++) pt.push([-w / 2 + (i / nx) * w, -l / 2 + (i % 2 ? e : 0)]); for (let i = 0; i < nz; i++) pt.push([w / 2 - (i % 2 ? e : 0), -l / 2 + (i / nz) * l]); for (let i = 0; i < nx; i++) pt.push([w / 2 - (i / nx) * w, l / 2 - (i % 2 ? e : 0)]); for (let i = 0; i < nz; i++) pt.push([-w / 2 + (i % 2 ? e : 0), l / 2 - (i / nz) * l]);
      G.into(g, G.xf(G.extrude(pt, 0.5, '#f2bd62', '#d9923a'), M.mul(M.t(0, -0.27, 0), M.rx(PI / 2)))); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) G.into(g, G.xf(G.cyl(0.16, 0.16, 0.03, '#b8742c', 10), M.t(-w / 2 + ((i + 0.5) * w) / 4, 0, -l / 2 + ((j + 0.5) * l) / 3))); for (let i = 0; i < 14; i++) G.into(g, G.xf(G.box(0.12, 0.07, 0.12, '#fffaf0'), M.mul(M.t(Math.sin(i * 2.4) * 2.4, 0.01, Math.cos(i * 1.7) * l * 0.42), M.ry(i)))); return g; }), M.mul(M.t(a.x, p.y, a.z), M.ry(-a.h), M.rz(q < drop ? Math.sin(t * 60) * 0.02 : (a.y - p.y) * 0.04), M.rx((a.y - p.y) * 0.03)), { ...H.look, gloss: 0.15, cast: true });
      if (q > 0 && q < drop + 0.9) for (let i = 0; i < 10; i++) { const u = H.frac(q * 1.6 + i * 0.31), r = H.spot(s, Math.sin(i * 2.4) * 2.8, -0.3 - u * u * 5); R.sprite(r[0], r[1], r[2], 0.3, i % 2 ? '#e8b05a' : '#fff0c8', 1 - u, 0); } };
    return th;
  };
  const A0 = 126, A1 = 138, B0 = 308, B1 = 324, FULL = [146, 244, 338]; // cracker bridges; rows of dust over the whole road
  const LANES = [[22, 32, 1.3], [33, 47, -1.3], [63, 81, 2], [82, 96, 1], [96, 106, -1], [106, 116, 1], [176, 192, 1.4], [211, 223, -1.8], [223, 238, 1.8], [270, 277, 1], [277, 287, -1], [287, 298, 1], [341, 354, -1.3], [354, 367, 1.3]], HOPS = [[58, 0.2], [204, 0.24], [262, 0.24]];
  MC.level({
    id: 'bedroom-7', theme: 'bedroom', n: 7, side: true, how: { win: 'Outrun the vacuum! Keep your speed up, take smooth turns and hop over the dust bunnies.', twist: 'It chases you the whole way. If it catches you, the race is over!' }, after: 2, key: 'red', level: 4, cam: { back: 19, up: 13, want: 0.06 }, oneLife: true, /* seen from high up and far back, so that the vacuum behind him is in view; caught = start again */ width: W, par: 39,
    name: 'Runaway Robo-Vac', blurb: 'It wants to tidy you up. Never stop rolling!',
    pts: [[12, 10, 86], [15, 9, 66], [2, 8, 46], [-18, 8, 39], [-29, 9, 27], [-19, 11.5, 14], [0, 11, 9], [12, 10, -5], [14, 11, -20], [23, 13, -33], [21, 14, -48], [6, 14.5, -53], [-12, 13.8, -46], [-30, 12.5, -44], [-54, 13.5, -34], [-56, 11, -8], [-52, 12.5, 18], [-54, 12, 42], [-38, 10, 60], [-18, 8, 68], [-2, 8, 78]],
    gaps: [[58, 4], [A0, A1 - A0], [204, 5], [262, 5], [B0, B1 - B0]], steps: [[206, -1], [264, -0.8]], widths: [[270, 5.8], [330, 6.5]],
    skin: { tile: ['#5b6ee8', '#eef1ff'], party: ['#ffd23f', '#fff8e0'], kerb: ['#ffd23f', '#2b2340'], wood: ['#8fb4ff', '#7aa2f5', '#a6c4ff'], low: '#4a56b8', beam: '#ff3f55', sign: '#ff3f55', post: ['#ffd23f', '#2b2340'], flags: ['#ff3f55', '#ffd23f', '#5ad1ff', '#ffffff', '#b9a5dc'] },
    hazards: [
      vac({ s: 15, from: -4.5, r: 3.6, back: 17, until: 378, speed: (at, st) => { const lead = st.s - at, v = at > 285 ? 10.6 : at > 150 ? 9.7 : 9.3; return lead > 24 ? v + 2.2 : lead > 16 ? v + 0.8 : lead < 7 ? v - 1.4 : v; } }),
      bunnies({ s: 30, d: -1.7, w: 3.2 }), bunnies({ s: 45, d: 1.7, w: 3.2 }),
      { t: 'patch', s: 77, len: 8, d: -1, w: 4.2, kind: 'sticky', cap: 5, color: '#ff9ad0' },
      skittles([[95, -0.7], [105, 0.7], [115, -0.7]]),
      cracker(A0 + 2, 4, 0.7), cracker(A0 + 6, 4, 0.7), cracker(A0 + 10, 4, 0.7),
      bunnies({ s: FULL[0] }), skittles([[190, -0.6], [190, -2.4]]),
      { t: 'patch', s: 220, len: 6, d: 1.1, w: 4, kind: 'sticky', cap: 5, color: '#ff9ad0' }, { t: 'patch', s: 234, len: 6, d: -1.1, w: 4, kind: 'sticky', cap: 5, color: '#8fe0c0' },
      bunnies({ s: FULL[1] }), skittles([[276, -0.7], [286, 0.7], [296, -0.7]]),
      cracker(B0 + 2, 4, 0.55), cracker(B0 + 6, 4, 0.55), cracker(B0 + 10, 4, 0.55), cracker(B0 + 14, 4, 0.55),
      bunnies({ s: FULL[2] }), bunnies({ s: 352, d: 1.7, w: 3 }), bunnies({ s: 366, d: -1.7, w: 3 }),
    ],
    decor(k) {
      const { G, M } = k, bub = (s, d, up, r) => k.add('gloss', G.sphere(r, '#c9f2ff', 18, 12), k.at(s, d, up)), sponge = (s, d, c, r = 0) => { k.add('matte', G.box(6, 2.4, 4, c), k.at(s, d, -2.6, r)); k.add('matte', G.box(6, 0.7, 4, '#3ddc97'), k.at(s, d, -1.05, r)); for (let i = 0; i < 9; i++) k.add('matte', G.sphere(0.24, MC.mix(MC.col(c), '#2a1840', 0.2), 8, 6), M.mul(k.at(s, d, -2.6, r), M.t(-2.4 + (i % 5) * 1.2, -0.7 + (i % 3) * 0.7, 2))); };
      // its charging dock behind the start
      k.add('gloss', G.box(6.4, 5, 1, '#3b4a78'), M.mul(k.at(0, 0, 2.2), M.t(0, 0, 8.2))); k.add('gloss', G.box(6.4, 0.5, 8.4, '#3b4a78'), M.mul(k.at(0, 0, -0.27), M.t(0, 0, 4.2))); k.add('gloss', G.extrude([[0.5, 1.6], [-1, -0.2], [-0.1, -0.2], [-0.5, -1.6], [1, 0.3], [0.1, 0.3]], 0.2, '#ffd23f'), M.mul(k.at(0, 0, 3.2), M.t(0, 0, 7.6))); { const p = M.pt(k.at(0), -2.4, 4.2, 7.5); k.light(p[0], p[1], p[2], 9, '#3ddc97', 0.8, 1.6); }
      for (const [s, d, c, r] of [[24, 9, '#ffd23f', 0.3], [82, 9.5, '#ff9ad0', -0.4], [120, -9, '#ffd23f', 0.5], [196, -9.5, '#ff9ad0', 0.2], [256, 9, '#ffd23f', -0.3], [304, 8.5, '#ff9ad0', 0.4], [360, -9, '#ffd23f', 0.2]]) { sponge(s, d, c, r); for (let i = 0; i < 4; i++) bub(s + Math.cos(i * 2) * 2, d + Math.sin(i * 2) * 1.6, 0.2 + i * 0.75, 0.75 - i * 0.12); }
      for (const [s0, d0, c, l] of [[77, -1, '#ff7fc4', 8], [220, 1.1, '#ff7fc4', 6], [234, -1.1, '#5fcfa6', 6]]) for (let i = 0; i < 9; i++) { const r = 0.32 + (i % 3) * 0.16, q = i * 2.4, e = 0.25 + (i / 9) * 0.55; k.add('gloss', G.xf(G.sphere(r, c, 16, 10), M.s(1, 0.4, 1)), k.at(s0 + Math.cos(q) * e * l * 0.5, d0 + Math.sin(q) * e * 2, 0.05)); } // blobs in the sticky gum
      for (const [s, d, c] of [[58, -9, '#ff3f55'], [160, 9, '#3ddc97'], [214, 9, '#5ad1ff'], [270, -9, '#ff8a2e'], [344, 9, '#7a5cff']]) k.prop('sock', { color: c }, k.at(s, d, -0.9, s));
    },
    bot(sim, base) {
      const { st, input, haz } = sim, ap = (sim.vb = sim.vb || { jump: 0 }); if (st.phase !== 'ride') { ap.jump = 0; return base(); }
      if ((st.s > A0 - 5 && st.s < A1 + 1) || (st.s > B0 - 5 && st.s < B1 + 1)) return MC.steer(sim, st.s + 9, 0, 12);
      const f = FULL.find((q) => st.s > q - 6 && st.s < q), e = f ? [f - 1.7, 0.24] : HOPS.find((q) => st.s > q[0] - 5 && st.s < q[0]); // small jumps on the run
      if (e && !st.air && st.s < e[0]) { MC.steer(sim, st.s + 9, 0, 12); const go = e[0] - 0.5 - e[1] * 1.1 * 11.5; if (st.s > go) { input.hold = input.up = st.charge < e[1] && st.s < e[0] - 0.4; } return; }
      base(); const l = LANES.find((q) => st.s > q[0] - 5 && st.s < q[1]); if (l && !input.up && !st.air) { const h = input.hold; MC.steer(sim, st.s + 5, l[2], 12); input.hold = h; input.back = 0; }
    },
  });
})();
