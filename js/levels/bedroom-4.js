// Race 4: Bedspring Bounce. A spiral over the bed: springs throw him over gaps, pillows flop down, cushions sway and the satin is slippery. (race 3 on the map since 1.5.12)
(() => {
  const PI = Math.PI, SOFT = { gloss: 0.12, shine: 12, rim: 0.5 };
  // how far up a thing that stamps is: up, wait (it trembles before it drops), down, stay
  const lift = (H, t, T, dn, hi, ph) => { const p = H.frac(t / T + ph), up = 1 - dn; return p < up * 0.4 ? hi * H.sm(p / (up * 0.4)) : p < up * 0.86 ? hi + (p > up * 0.6 ? 0.12 * Math.sin(t * 40) : 0) : p < up ? hi * (1 - ((p - up * 0.86) / (up * 0.14)) ** 2) : 0; };
  // a pillow that flops down flat, with a puff of feathers
  const pillow = (s, d, o = {}) => (H, c) => {
    const a = c.at(s, d), T = o.every ?? 3.4, w = (o.w ?? 3.8) / 2, l = 1.5, C = o.color || '#ff9ac2', y = (t) => lift(H, t, T, 0.3, 5, o.phase ?? 0); let puff = -9;
    return { s0: s - l - 1, s1: s + l + 1, far: 140, reset() { puff = -9; }, hit(q, t) { const u = y(t); return H.near.box(q, a.x, a.y + u + 0.75, a.z, w * 0.9, 0.6, l * 0.85, a.h) && H.across(s, d > 0 ? -0.7 : 0.7); },
      step(dt, t, sim) { if (y(t) < 0.02 && y(t - dt) >= 0.02) { puff = t; if (Math.abs(sim.st.s - s) < 26) H.emit('thump'); } },
      draw(R, t) { const { M, G } = MC, u = y(t), q = t - puff, sq = u < 0.02 && q >= 0 ? 1 - 0.45 * Math.exp(-q * 5) * Math.cos(q * 18) : 1 + 0.06 * Math.sin(t * 5), W = 1 + (1 - sq) * 0.25;
        R.draw(H.model(R, 'pillow' + C + w, () => G.sphere(1, (x, Y, z) => MC.col(Math.abs(Y) < 0.09 ? '#ffffff' : Math.sin(x * 11) > 0.35 ? MC.mix(MC.col(C), '#ffffff', 0.55) : C), 36, 24)), M.mul(H.at(s, d, u + 0.82 * sq), M.s(w * 1.12 * W, 0.85 * sq, l * 1.2 * W)), { ...SOFT, cast: true });
        R.draw(H.model(R, 'pillow-ears' + C + w, () => { const g = G.empty(); for (const x of [-1, 1]) for (const z of [-1, 1]) G.into(g, G.xf(G.sphere(0.34, '#ffffff', 12, 8), M.mul(M.t(x * w * 0.93, 0, z * l * 0.98), M.s(1, 0.8, 1)))); return g; }), M.mul(H.at(s, d, u + 0.7 * sq), M.s(W, 1, W)), SOFT);
        const p = 1 - u / 5; if (u > 0.05) R.draw(H.model(R, 'shade' + w, () => G.xf(G.disc(1, [0.35, 0.2, 0.6, 0.5], 32), M.mul(M.t(0, 0.06, 0), M.s(w, 1, l)))), H.at(s, d), { alpha: 0.2 + 0.4 * p, cast: false, noShadow: true });
        if (q >= 0 && q < 1.1) for (let i = 0; i < 9; i++) { const A = i * 2.4, r = w * 0.8 + q * 2.2; R.sprite(a.x + Math.cos(A) * r, a.y + 0.4 + q * (1.4 + (i % 3) * 0.7) - q * q, a.z + Math.sin(A) * r, 0.34, '#ffffff', 0.9 * (1 - q / 1.1), 0); } } };
  };
  // a bedspring: the pad with a coil that shoots up behind him
  const spring = (o) => (H, c) => { const th = MC.HAZARDS.pad(H, o, c), mod = th.mod, reset = th.reset, r = o.r, C = o.color || '#ff7ac0'; let at = -9; th.far = 150; th.reset = () => { at = -9; reset(); }; th.mod = (st, t, dt) => { const was = st.launch; mod(st, t, dt); if (st.launch && st.launch !== was) at = t; };
    th.draw = (R, t) => { const { G, M } = MC, q = t - at, h = q >= 0 && q < 1.6 ? Math.max(0.12, 0.35 + 1.7 * Math.exp(-q * 2.6) * Math.cos(q * 15)) : 0.35;
      R.draw(H.model(R, 'coil' + r, () => { const p = [], n = 90; for (let i = 0; i <= n; i++) { const a = (i / n) * PI * 7; p.push([Math.cos(a) * r * 0.82, i / n, Math.sin(a) * r * 0.82]); } return G.tube(p, 0.13, '#cfd8ea', 8); }), M.mul(H.at(o.s, 0, 0.03), M.s(1, h, 1)), { gloss: 0.9, shine: 70, rim: 0.4 });
      R.draw(H.model(R, 'springtop' + C + r, () => { const g = G.xf(G.sphere(1, C, 32, 16), M.s(r, 0.2, r)); G.into(g, G.torus(r, 0.13, '#ffffff', 40, 8)); for (let i = 0; i < 6; i++) { const a = (i * PI) / 3; G.into(g, G.xf(G.sphere(0.17, '#ffe08a', 10, 8), M.t(Math.cos(a) * r * 0.62, 0.17, Math.sin(a) * r * 0.62))); } G.into(g, G.xf(G.sphere(0.36, '#ffffff', 16, 10), M.mul(M.t(0, 0.17, 0), M.s(1, 0.5, 1)))); return g; }), H.at(o.s, 0, h - 0.13), { gloss: 0.4, shine: 30, rim: 0.5 });
      for (let i = 0; i < 3; i++) { const e = H.frac(t * 0.9 + i / 3), p = c.at(o.s); R.sprite(p.x, p.y + 0.6 + e * 3, p.z, 0.9 + e * 0.6, C, 0.22 * (1 - e), 2); } }; return th; };
  // a cushion that sways from side to side over a gap
  const cushion = (o) => (H, c) => { const th = MC.HAZARDS.plat(H, { ...o, d: -o.sway, go: { d: o.sway * 2 }, wait: 0.06 }, c), w = o.w, l = o.len, C = o.color; th.draw = (R, t) => { const { G, M } = MC, p = th.where(t), v = p.d - th.where(t - 0.1).d;
      R.draw(H.model(R, 'cushion' + C, () => { const g = G.xf(G.rbox(w + 0.3, 1.3, l + 0.2, 0.62, C, 8), M.t(0, -0.65, 0)), D = '#fff3fb'; for (const [x, z, X, Z] of [[0, l / 2 + 0.08, w - 0.6, 0.16], [0, -l / 2 - 0.08, w - 0.6, 0.16], [w / 2 + 0.13, 0, 0.16, l - 0.6], [-w / 2 - 0.13, 0, 0.16, l - 0.6]]) G.into(g, G.xf(G.rbox(X, 0.2, Z, 0.08, D, 2), M.t(x, -0.65, z))); for (const x of [-1.2, 1.2]) for (const z of [-1.2, 1.2]) G.into(g, G.xf(G.cyl(0.24, 0.24, 0.08, D, 16), M.t(x, 0, z))); for (const x of [-1, 1]) for (const z of [-1, 1]) G.into(g, G.xf(G.sphere(0.36, '#ffe08a', 12, 8), M.t((x * w) / 2, -0.65, (z * l) / 2))); return g; }), M.mul(H.at(p.s, p.d, p.y - c.at(p.s, p.d).y), M.rz(-v * 0.25)), { ...SOFT, cast: true }); }; return th; };
  // the sleepy moon from the baby mobile, swinging on its string
  const moon = (o) => (H, c) => { const h = Object.create(H); h.model = (R, key, make) => H.model(R, key.startsWith('bob') ? 'moon' + o.r : key, !key.startsWith('bob') ? make : () => { const { G, M } = MC, r = o.r, g = G.sphere(r, (x, y, z) => MC.col(Math.sin(x * 4.1 + 1) * Math.sin(y * 3.7) * Math.sin(z * 4.3 + 2) > 0.45 ? '#f7cf6a' : '#ffe79a'), 32, 22); for (const f of [1, -1]) { for (const x of [-0.36, 0.36]) { G.into(g, G.xf(G.torus(0.17 * r, 0.05 * r, '#4a3a78', 12, 6, 0.5), M.mul(M.t(x * r, 0.12 * r, f * 0.93 * r), M.rx(-PI / 2)))); G.into(g, G.xf(G.sphere(0.13 * r, '#ff9ac2', 10, 8), M.t(x * 1.5 * r, -0.16 * r, f * 0.84 * r))); } G.into(g, G.xf(G.sphere(0.07 * r, '#4a3a78', 8, 6), M.t(0, -0.22 * r, f * 0.98 * r))); }
      G.into(g, G.xf(G.cyl(0.06, 0.74 * r, 1.1 * r, '#7a6cff', 22), M.t(0, 1.05 * r, 0))); G.into(g, G.xf(G.torus(0.74 * r, 0.14 * r, '#ffffff', 28, 8), M.t(0, 0.58 * r, 0))); return g; }); return MC.HAZARDS.swing(h, o, c); };

  // the test bot, as a careful player: rolls up to each danger, waits for a clear moment, then goes
  const careful = (stops) => (sim, base) => {
    const { st, haz, course } = sim, ap = (sim.pilot = sim.pilot || { want: 0, lift: 0 }), q = stops.find((q) => st.s < q[1] && st.s > q[0] - 9); if (!q || st.phase !== 'ride' || st.air) { ap.plan = null; return base(); }
    const [s0, s1] = q, T = s0 + 2.5;
    if (!ap.plan || ap.plan.q !== q || st.s < ap.plan.from - 1) { ap.plan = null;
      const clear = (d, pace) => { let s = st.s, v = Math.max(0, st.speed); for (let t = 0; s < s1; t += 0.05) { v += H(v, pace) * 0.05; s += v * 0.05; if (s > s1 || t > 4) break; const D = s < T ? st.d + ((d - st.d) * (s - st.s)) / Math.max(0.5, T - st.s) : d, a = course.at(s, D); for (const e of [-0.12, 0, 0.12]) if (haz.hits({ x: a.x, y: a.y, z: a.z }, s, haz.t + t + e, null) || haz.wall(s, D, a.y, haz.t + t + e)) return false; } return true; }, H = (v, p) => (v < p ? 5 : -8);
      for (const pace of [9, 6]) for (const d of [0, 1.1, -1.1, 2, -2]) if (!ap.plan && clear(d, pace)) ap.plan = { q, d, pace, from: st.s }; }
    if (ap.plan) MC.steer(sim, st.s < T - 0.5 ? T : s1 + 3, ap.plan.d, ap.plan.pace); else MC.steer(sim, s0, 0, 8, true);
  };
  const PADS = [[28, 5, 0.3], [66, 9.5, 0], [162, 9.5, 1], [246, 9.5, 1]], SWAY = [103, 12], STOPS = [[40, 47.5], [48.5, 57.5], [180, 192], [194.5, 211], [269, 279], [286, 296]], drive = careful(STOPS); // [start of the gap, length, higher after it]
  MC.level({
    id: 'bedroom-4', theme: 'bedroom', n: 3, level: 2, width: 7,
    name: 'Bedspring Bounce', blurb: 'Boing! No jumping on the bed? Oh yes.',
    pts: [[14, 27, 4], [32, 28.5, 13], [52, 31.5, 19], [74, 34.2, 19], [94, 34.6, 21], [106, 35, 34], [107, 35.5, 54], [102, 37, 70], [90, 38.5, 77], [72, 39.5, 78], [55, 40, 75], [47, 40.5, 60], [47, 41, 46], [57, 41.5, 35], [74, 42, 34], [89, 42.5, 40], [92, 43.5, 56], [81, 44.5, 66], [68, 45.5, 60], [66, 46.5, 51]],
    gaps: [...PADS.map((q) => [q[0], q[1]]), SWAY], steps: PADS.filter((q) => q[2]).map((q) => [q[0] + q[1] / 2, q[2]]),
    skin: { tile: ['#c9b6ff', '#fff3fb'], party: ['#ffd0e6', '#fffafd'], kerb: ['#6f7cf0', '#ffe08a'], beam: '#8a6cff', sign: '#8a6cff', post: ['#ffffff', '#c9b6ff'], flags: ['#ffb3d6', '#ffe08a', '#a9d8ff', '#c9b6ff', '#b8f0cf'] },
    hazards: [
      ...PADS.map((q, i) => spring({ s: q[0] - 1.8, r: 1.6, up: i ? 14.5 : 11.5, fwd: i ? 11.5 : 8, color: ['#ff7ac0', '#5ad1ff', '#ffb13c', '#8be36b'][i] })),
      pillow(44, -1.6, { color: '#ff9ac2', every: 3.8 }), pillow(54, 1.6, { color: '#8fc4ff', every: 3.8, phase: 0.5 }),
      cushion({ s: 106.1, len: 5.6, w: 5, sway: 2, every: 4.6, color: '#ff8fb8' }), cushion({ s: 111.9, len: 5.6, w: 5, sway: 2, every: 4.6, phase: 0.25, color: '#7cc8ff' }),
      { t: 'patch', s: 138, len: 20, kind: 'slick', color: '#ffc4e4' },
      moon({ t: 'swing', s: 185, every: 4.2, wide: 5.5, long: 10, r: 1.35 }),
      pillow(199, 1.7, { color: '#b9a2ff', every: 3.4 }), pillow(206, -1.7, { color: '#ffc46b', every: 3.4, phase: 0.5 }),
      { t: 'patch', s: 226, len: 14, kind: 'slick', color: '#bfe6ff' },
      moon({ t: 'swing', s: 274, every: 3.8, wide: 5.5, long: 10, r: 1.35, phase: 0.3 }), pillow(291, -1.6, { color: '#8be3c0', every: 3 }),
    ],
    bot(sim, base) {
      const { st, haz } = sim, t = haz.t; if (st.phase !== 'ride') return base();
      const p = PADS.find((q) => st.s > q[0] - 13 && st.s < q[0] + q[1] + 1.5); if (p) return void MC.steer(sim, p[0] + p[1] + 6, 0, 11.5);
      if (st.s > SWAY[0] - 12 && st.s < SWAY[0] + SWAY[1] + 0.5) { const c = haz.things.filter((q) => q.plat), e = st.s < c[0].s1 - 1.4 ? c[0] : c[1], s = Math.max(st.s + 2.5, c[0].s0 + 1), d = e.where(t + 0.35).d; return void MC.steer(sim, s, st.s > SWAY[0] + SWAY[1] - 2 ? 0 : d * 0.8, 6); }
      drive(sim, base);
    },
    decor(k) {
      const { G } = k, c = k.course, star = (r, C) => { const p = []; for (let i = 0; i < 10; i++) { const q = i % 2 ? r * 0.5 : r, a = PI / 2 + (i * PI) / 5; p.push([Math.cos(a) * q, Math.sin(a) * q]); } return G.extrude(p, r * 0.4, C, C); };
      // stars and moons on strings from the ceiling, like a baby mobile
      [[20, 6.5, 7, '#ffe08a'], [38, -6.5, 8, '#ff9ac2'], [62, 7, 7.5, '#a9d8ff'], [90, -7, 8, '#ffe08a'], [126, -7, 7, '#c9b6ff'], [150, 7, 8, '#ffe08a'], [188, -7, 7, '#ff9ac2'], [214, -7, 8, '#ffe08a'], [238, -7, 7, '#a9d8ff'], [262, -7, 8, '#ffe08a'], [298, -7, 7, '#c9b6ff']].forEach(([s, d, up, C]) => { k.add('gloss', star(1.3, C), k.at(s, d, up)); k.add('matte', G.cyl(0.05, 0.05, 16, '#ffffff', 6), k.at(s, d, up + 9)); });
      // stitches along the quilted road, buttons, and tassels at the kerb
      for (let s = 6; s < c.finishS; s += 1.7) if (c.isSolid(s - 0.6) && c.isSolid(s + 0.6)) for (const e of [-1, 1]) k.add('matte', G.box(0.13, 0.05, 0.9, '#8a6cff'), k.at(s, e * (c.halfW(s) - 0.9), 0.035));
      for (let s = 10; s < c.length - 4; s += 7) if (c.isSolid(s)) for (const e of [-1, 1]) { const W = c.halfW(s) + 0.25; k.add('matte', G.sphere(0.36, '#ffe08a', 12, 8), k.at(s, e * W, -0.5)); k.add('matte', G.cyl(0.16, 0.42, 1.3, '#ffb3d6', 12), k.at(s, e * W, -1.4)); }
      // soft blocks and little cushions beside the way
      for (const [s, d, C] of [[34, 6, '#a9d8ff'], [82, 6.2, '#ffb3d6'], [120, 6, '#ffe08a'], [172, 6.2, '#b8f0cf'], [218, 6, '#ffb3d6'], [260, 6, '#a9d8ff'], [284, 6, '#ffe08a']]) { k.add('matte', G.rbox(4, 1.5, 4, 0.72, C, 6), k.at(s, d, -0.9, 0.3)); k.add('matte', G.cyl(0.4, 0.4, 0.12, '#ffffff', 16), k.at(s, d, -0.13, 0.3)); }
    },
  });
})();
