// Race 3: Desk Dash. Homework that fights back: round the chair, along the desk between stamps, staplers and rulers, and out over the sticker shelf. (race 4 on the map since 1.5.12: it is harder than the bedspring race)
(() => {
  const PI = Math.PI, SHINE = { gloss: 0.55, shine: 50, rim: 0.4 };
  // how far up a thing that stamps is: up, wait (it trembles before it drops), down, stay
  const lift = (H, t, T, dn, hi, ph) => { const p = H.frac(t / T + ph), up = 1 - dn; return p < up * 0.4 ? hi * H.sm(p / (up * 0.4)) : p < up * 0.86 ? hi + (p > up * 0.6 ? 0.12 * Math.sin(t * 40) : 0) : p < up ? hi * (1 - ((p - up * 0.86) / (up * 0.14)) ** 2) : 0; };
  // a big rubber stamp that leaves an ink star on the paper
  const stamp = (s, d, o = {}) => (H, c) => {
    const a = c.at(s, d), T = o.every ?? 3.4, dn = o.down ?? 0.3, r = o.r ?? 1.6, C = o.color || '#ff4f7a', y = (t) => lift(H, t, T, dn, 5, o.phase ?? 0);
    return { s0: s - r - 1, s1: s + r + 1, far: 140, hit(q, t) { const u = y(t); return H.near.box(q, a.x, a.y + u + 1, a.z, r * 0.8, 1, r * 0.8, a.h) && H.across(s, d > 0 ? -0.8 : 0.8); },
      step(dt, t, sim) { if (y(t) < 0.02 && y(t - dt) >= 0.02 && Math.abs(sim.st.s - s) < 30) H.emit('thump'); },
      draw(R, t) { const { G, M } = MC, u = y(t), star = (k, h, col) => { const p = []; for (let i = 0; i < 10; i++) { const q = i % 2 ? k * 0.45 : k, e = PI / 2 + (i * PI) / 5; p.push([Math.cos(e) * q, Math.sin(e) * q]); } return G.xf(G.extrude(p, h, col, col), M.rx(-PI / 2)); };
        R.draw(H.model(R, 'ink' + C + r, () => G.merge(G.xf(star(r * 0.72, 0.03, C), M.t(0, 0.05, 0)), G.xf(G.torus(r * 0.88, 0.07, C, 36, 6), M.mul(M.t(0, 0.05, 0), M.s(1, 0.3, 1))))), H.at(s, d), { alpha: u < 0.3 ? 1 : 0.85, cast: false });
        R.draw(H.model(R, 'stamp' + C + r, () => { const g = G.xf(G.cyl(r, r, 0.3, C, 36), M.t(0, 0.17, 0)); G.into(g, G.xf(G.cyl(r + 0.08, r + 0.12, 0.55, '#e0a35c', 36), M.t(0, 0.6, 0))); G.into(g, G.xf(G.lathe([[0, 4.1], [0.55, 4], [0.86, 3.6], [0.9, 3.15], [0.6, 2.6], [0.36, 2.1], [0.4, 1.5], [0.75, 1.05], [r * 0.8, 0.86]], (x, Y) => MC.col(Y > 2.35 && Y < 2.7 ? '#ffffff' : Y > 2.6 ? C : '#f0b56c'), 30), M.t(0, 0, 0))); return g; }), H.at(s, d, u + 0.02), { ...SHINE, cast: true }); } };
  };
  // a stapler lying across the road: the jaw is hinged on one side, so there is more room on the other
  const stapler = (s, side, o = {}) => (H, c) => {
    const a = c.at(s), W = a.halfW, L = W * 2 + 0.6, T = o.every ?? 3.8, ph = o.phase ?? 0, C = o.color || '#ff5a5f', D = side * (W + 1.2), k = (t) => lift(H, t, T, 0.28, 1, ph) * 0.62;
    const tip = (t, l, e) => { const q = k(t), p = c.at(s + e, D - side * Math.cos(q) * l); return [p.x, a.y + 1.15 + Math.sin(q) * l, p.z]; };
    return { s0: s - 2.4, s1: s + 2.4, far: 140, hit(q, t) { for (const e of [-0.6, 0.6]) if (H.near.rod(q, tip(t, 0.2, e), tip(t, L + 0.4, e), 0.42)) return H.along(s, (q.x - a.x) * Math.sin(a.h) - (q.z - a.z) * Math.cos(a.h) < 0 ? -0.8 : 0.8); return false; },
      step(dt, t, sim) { if (k(t) < 0.02 && k(t - dt) >= 0.02 && Math.abs(sim.st.s - s) < 30) H.emit('thump'); },
      draw(R, t) { const { G, M } = MC, m = M.mul(H.at(s, D), M.ry(side > 0 ? PI : 0));
        R.draw(H.model(R, 'stapler-base' + W, () => { const g = G.xf(G.rbox(L + 2.4, 0.16, 2.3, 0.07, '#3b4262', 3), M.t(L / 2 + 0.2, 0.09, 0)); G.into(g, G.xf(G.rbox(1.6, 1.5, 2.1, 0.3, '#3b4262', 4), M.t(-0.2, 0.7, 0))); G.into(g, G.xf(G.cyl(0.3, 0.3, 2.5, '#ffd23f', 16), M.mul(M.t(0, 1.15, 0), M.rx(PI / 2)))); G.into(g, G.xf(G.box(0.9, 0.06, 1.1, '#dfe6ee'), M.t(L, 0.2, 0))); return g; }), m, SHINE);
        R.draw(H.model(R, 'stapler-jaw' + W + C, () => { const g = G.xf(G.rbox(L + 1.4, 0.85, 1.9, 0.36, C, 6), M.t(L / 2 - 0.1, 0.35, 0)); G.into(g, G.xf(G.box(L + 0.5, 0.36, 1.2, '#dfe6ee'), M.t(L / 2 + 0.1, -0.2, 0))); G.into(g, G.xf(G.rbox(2.2, 0.16, 1.2, 0.07, '#ffffff', 3), M.t(L - 1.4, 0.8, 0))); for (const z of [-0.62, 0.62]) G.into(g, G.xf(G.sphere(0.24, '#ffffff', 12, 8), M.t(L - 0.2, 0.62, z))), G.into(g, G.xf(G.sphere(0.13, '#2b2340', 10, 6), M.t(L + 0.02, 0.66, z))); return g; }), M.mul(m, M.t(0, 1.15, 0), M.rz(k(t))), { ...SHINE, cast: true });
        const p = 1 - k(t) / 0.62; if (p > 0.02 && p < 0.98) R.draw(H.model(R, 'mark' + s, () => G.quad([-W, 0.05, 1.1], [W, 0.05, 1.1], [W, 0.05, -1.1], [-W, 0.05, -1.1], [1, 0.25, 0.25, 0.5])), H.at(s), { alpha: 0.15 + 0.4 * p, cast: false, noShadow: true }); } };
  };
  const pencil = (len, r, C) => { const { G, M } = MC, g = G.xf(G.cyl(r, r, len - 2 * r - 0.5, C, 6), M.t(0, 0.55 + (len - 2 * r - 0.5) / 2, 0)); /* right up to the sharpened wood */ G.into(g, G.xf(G.cyl(r * 0.98, r * 0.98, 0.4, '#ff8fb0', 16), M.t(0, 0.1, 0))); G.into(g, G.xf(G.cyl(r * 1.05, r * 1.05, 0.35, '#dfe6ee', 16), M.t(0, 0.42, 0))); G.into(g, G.xf(G.cyl(r * 0.32, r, r * 1.6, '#ffe2bd', 6), M.t(0, len - r * 1.2, 0))); G.into(g, G.xf(G.cyl(0.01, r * 0.32, r * 0.6, C, 6), M.t(0, len - r * 0.12, 0))); return g; };
  // pencils rolling down the slope towards him, now left, now right: go round, or hop over
  const pencils = (s, from, o = {}) => (H, c) => {
    const every = o.every ?? 2.6, v = o.speed ?? 6, r = 0.42, len = o.len ?? 3.9, run = (from - s) / v, cols = ['#ffc629', '#5ad1ff', '#ff6b8a', '#8be36b'];
    const each = (t, f) => { const n = Math.floor(t / every); for (let i = n - Math.ceil(run / every) - 1; i <= n; i++) { const a = t - i * every; if (a < 0 || a > run + 1) continue; const q = from - v * a, W = c.halfW(Math.max(s, q)), over = Math.max(0, a - run), d = (((i % 2) + 2) % 2 ? 1 : -1) * (W - len / 2 - 0.1 + over * 9), k = f(q, d, Math.min(1, a / 0.4), 14 * over * over, a, i); if (k) return k; } return false; };
    return { s0: s - 1.5, s1: from + 1.5, far: 140, hit(q, t) { return each(t, (S, d, e, drop, a) => { if (e < 1 || drop > 0.5) return false; const A = H.spot(S, d - len / 2, r - drop), B = H.spot(S, d + len / 2, r - drop); return H.near.rod(q, A, B, r * 0.85) && H.along(S, -0.9); }); },
      draw(R, t) { const { M } = MC; each(t, (S, d, e, drop, a, i) => { const C = cols[((i % 4) + 4) % 4]; R.draw(H.model(R, 'rollpen' + C + len, () => MC.G.xf(pencil(len, r, C), M.t(0, -len / 2, 0))), M.mul(H.at(S, d, r - drop), M.rx((v * a) / r), M.rz(-PI / 2), M.s(e)), SHINE); }); } };
  };
  // a spiral notebook that slides in and out of the gap like a drawer
  const notebook = (o) => (H, c) => { const th = MC.HAZARDS.plat(H, o, c), w = o.w, l = o.len; th.draw = (R, t) => { const { G, M } = MC, p = th.where(t); R.draw(H.model(R, 'notebook' + w + l, () => { const g = G.xf(G.rbox(w + 0.5, 0.22, l, 0.1, '#22c1a8', 3), M.t(0.1, -0.72, 0)); G.into(g, G.xf(G.box(w, 0.6, l - 0.3, '#fffdf4'), M.t(0, -0.32, 0))); for (let i = 1; i < 9; i++) G.into(g, G.xf(G.box(w - 0.1, 0.03, 0.07, '#8fc4ff'), M.t(0, 0, -l / 2 + (i * l) / 9))); G.into(g, G.xf(G.box(0.07, 0.035, l - 0.4, '#ff8fa8'), M.t(-w / 2 + 1, 0, 0))); for (let i = 0; i < 9; i++) G.into(g, G.xf(G.torus(0.42, 0.08, '#c8d2e2', 16, 6), M.mul(M.t(-w / 2, -0.35, -l / 2 + ((i + 0.5) * l) / 9), M.rx(PI / 2)))); return g; }), H.at(p.s, p.d, p.y - c.at(p.s, p.d).y), H.look); }; return th; };

  // the test bot, as a careful player: rolls up to each danger, waits for a clear moment, then goes
  const careful = (stops) => (sim, base) => {
    const { st, haz, course } = sim, ap = (sim.pilot = sim.pilot || { want: 0, lift: 0 }), q = stops.find((q) => st.s < q[1] && st.s > q[0] - 9); if (!q || st.phase !== 'ride' || st.air) { ap.plan = null; return base(); }
    const [s0, s1] = q, T = s0 + 2.5;
    if (!ap.plan || ap.plan.q !== q || st.s < ap.plan.from - 1) { ap.plan = null;
      const clear = (d, pace) => { let s = st.s, v = Math.max(0, st.speed); for (let t = 0; s < s1; t += 0.05) { v += H(v, pace) * 0.05; s += v * 0.05; if (s > s1 || t > 4) break; const D = s < T ? st.d + ((d - st.d) * (s - st.s)) / Math.max(0.5, T - st.s) : d, a = course.at(s, D); for (const e of [-0.12, 0, 0.12]) if (haz.hits({ x: a.x, y: a.y, z: a.z }, s, haz.t + t + e, null) || haz.wall(s, D, a.y, haz.t + t + e)) return false; } return true; }, H = (v, p) => (v < p ? 5 : -8);
      for (const pace of [9, 6]) for (const d of [0, 1.1, -1.1, 2, -2]) if (!ap.plan && clear(d, pace)) ap.plan = { q, d, pace, from: st.s }; }
    if (ap.plan) MC.steer(sim, st.s < T - 0.5 ? T : s1 + 3, ap.plan.d, ap.plan.pace); else MC.steer(sim, s0, 0, 8, true);
  };
  const GAP = [86, 8.4], STOPS = [[22, 37.5], [44.5, 52], [55.5, 63], [141.5, 149], [158, 169], [174.5, 187.5], [210, 225.5], [235, 243]], drive = careful(STOPS);
  MC.level({
    id: 'bedroom-3', theme: 'bedroom', n: 4, level: 3, par: 40, width: 6.6,
    name: 'Desk Dash', blurb: 'Homework first! Mind the stapler.',
    pts: [[36, 20, -24], [10, 20, -30], [-14, 24.5, -40], [-36, 28.4, -49], [-56, 28.6, -53], [-68, 31, -59], [-72, 33, -69], [-65, 34.5, -79], [-46, 34, -80], [-29, 33.7, -77], [-14.5, 34.2, -69], [-2, 35, -60], [14, 35, -53], [34, 35, -58], [51, 37, -50], [55, 39, -31], [42, 41, -16], [20, 41, -12]],
    gaps: [GAP, [196, 5], [254, 3.5]], steps: [[120, 0.6], [222, -0.8]], widths: [[140, 7], [205, 6.6]],
    skin: { tile: ['#fffdf2', '#d8ecff'], party: ['#ffe066', '#fffbe0'], kerb: ['#ff6b8a', '#ffc629'], beam: '#22c1a8', sign: '#22c1a8', post: ['#ffc629', '#ff8fb0'], flags: ['#ffe066', '#ff8fb0', '#8fd4ff', '#a8e88a', '#c9a8ff'] },
    hazards: [
      { t: 'spin', s: 30, d: 3.1, len: 6, speed: 1.25, look: 'pencil', color: '#ffc629', hub: '#22c1a8' }, // a pencil like a windscreen wiper
      stamp(49, -1.6, { color: '#ff4f7a', every: 3.6 }), stamp(60, 1.6, { color: '#3a8dff', every: 3.6, phase: 0.45 }),
      notebook({ s: GAP[0] + GAP[1] / 2, len: GAP[1] - 0.9, w: 5.4, go: { d: -8 }, every: 6.4, wait: 0.34 }),
      stapler(146, 1, { every: 4 }),
      { t: 'spin', s: 164, arms: 2, len: 3.7, speed: -1, look: 'ruler', color: '#5ad1ff', hub: '#ff6b8a', r: 0.26 },
      stamp(180, 1.7, { color: '#22b573', every: 3 }), stamp(184.5, -1.7, { color: '#ff8a3c', every: 3, phase: 0.5 }),
      { t: 'spin', s: 218, d: -3.1, len: 6, speed: -1.5, look: 'pencil', color: '#ff6b8a', hub: '#ffc629' },
      stapler(240, -1, { every: 3.2, color: '#7a5cff' }),
      pencils(264, 297, { every: 3.4, speed: 5, len: 3.3 }),
    ],
    bot(sim, base) { // wait for the notebook, then roll over it
      const st = sim.st, b = sim.haz.things.find((q) => q.plat), t = sim.haz.t, in0 = GAP[0], out = GAP[0] + GAP[1];
      if (st.phase !== 'ride' || st.s < in0 - 14 || st.s > out + 0.5) return drive(sim, base);
      let ok = true; for (let u = 0; u < (out + 1 - st.s) / 6; u += 0.1) if (Math.abs(b.where(t + u).d) > 0.8 && st.s + u * 6 > in0 - 1) ok = false;
      if (ok || st.s > in0 - 1) MC.steer(sim, out + 5, 0, 8); else MC.steer(sim, in0 - 2.4, 0, 8, true);
    },
    decor(k) {
      const { G, M } = k;
      const cols = ['#ffc629', '#ff6b8a', '#5ad1ff', '#8be36b', '#a98bff', '#ff8a3c'], c = k.course;
      // giant pencils stand like a fence beside the road, points up
      [[14, -1], [17, -1], [20, -1], [40, 1], [43, 1], [104, -1], [107, -1], [110, -1], [206, 1], [209, 1], [212, 1], [246, -1], [249, -1], [300, 1], [303, 1]].forEach(([s, d], i) => k.add('gloss', pencil(8 + (i % 3) * 0.9, 0.5, cols[i % 6]), k.at(s, d * (c.halfW(s) + 1), -5.4)));
      // erasers and sticky notes
      const eraser = (s, d, turn) => { k.add('matte', G.rbox(3, 1.5, 5, 0.35, '#ff9fbc', 4), k.at(s, d, -0.6, turn)); k.add('gloss', G.rbox(3.1, 1.6, 2.6, 0.2, '#3a8dff', 3), M.mul(k.at(s, d, -0.6, turn), M.t(0, 0, 1.1))); };
      eraser(70, 6, 0.3); eraser(192, -6.2, -0.4); eraser(204, -6.2, 0.2); eraser(284, 6.2, 0.2);
      const note = (s, d, C) => { k.add('matte', G.box(3.4, 0.5, 3.4, C), k.at(s, d, -0.3, 0.25)); k.add('matte', G.box(3.4, 0.05, 3.4, MC.mix(MC.col(C), '#ffffff', 0.35)), M.mul(k.at(s, d, 0.1, 0.32), M.rx(0.06))); for (let i = 0; i < 3; i++) k.add('matte', G.box(2.4 - i * 0.5, 0.05, 0.16, '#5b6c9c'), M.mul(k.at(s, d, 0.17, 0.32), M.rx(0.06), M.t(-i * 0.2, 0, -0.8 + i * 0.7))); };
      note(54, 5.6, '#ffe066'); note(80, -5.8, '#a8e88a'); note(155, -5.8, '#ff9fd0'); note(228, 5.8, '#8fd4ff'); note(272, -5.8, '#ffe066');
      // red pen ticks on the paper where he is doing well
      for (const s of [70, 134, 206, 260, 300]) for (const [w, x, z, a] of [[0.9, -0.55, 0.25, -0.8], [2, 0.35, -0.2, 0.75]]) k.add('matte', G.box(w, 0.04, 0.26, '#ff4f5e'), M.mul(k.at(s, 0, 0.05), M.t(x, 0, z), M.ry(a)));
    },
  });
})();
