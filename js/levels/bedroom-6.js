// Race 6: Toy Box Grand Finale. A parade round the whole room: toy soldiers, cars, springing jacks, arms, balls, a sliding block, and one last great leap.
(function () {
  const PI = Math.PI, TAU = PI * 2, W = 7;
  // toy soldiers marching across the road from one sentry box to the other
  const soldiers = (o) => (H, c) => {
    const a = c.at(o.s), S = o.side || 1, L = a.halfW + 4.4, v = o.speed || 3.8, T = o.every || 6, n = o.count || 3, sp = 2.3, cols = o.color || ['#ff4f5e', '#3a7dff'];
    const each = (t, f) => { const run = (2 * L) / v, i1 = Math.floor((t - (o.first || 0)) / T); for (let i = i1 - Math.ceil((run + (n * sp) / v) / T); i <= i1; i++) for (let k = 0; k < n; k++) { const q = t - (o.first || 0) - i * T - (k * sp) / v; if (q < 0 || q > run) continue; const d = L - q * v, r = f(d * S, q, k); if (r) return r; } return false; };
    return { s0: o.s - 2, s1: o.s + 2, far: 130, hit(q, t) { return each(t, (d) => { if (Math.abs(d) > a.halfW + 1) return false; const p = c.at(o.s, d); return H.near.rod(q, [p.x, a.y + 0.7, p.z], [p.x, a.y + 2.6, p.z], 0.62) && H.across(o.s, -S); }); },
      draw(R, t) { const { G, M } = MC; R.draw(H.model(R, 'march' + a.halfW + cols[0], () => { const g = G.empty(), b = (w, h, d, k, x, y, z) => G.into(g, G.xf(G.box(w, h, d, k), M.t(x, y, z)));
          for (const s of [-1, 1]) { b(4.6, 0.5, 2.8, '#fff3e0', s * (a.halfW + 2.35), -0.27, 0); for (let i = 0; i < 4; i++) b(0.5, 0.04, 2.8, cols[1], s * (a.halfW + 0.6 + i * 1.1), 0, 0); const x = s * (a.halfW + 5.1); for (let i = 0; i < 6; i++) { const y = 0.45 + i * 0.75, k = i % 2 ? '#ffffff' : cols[0]; b(2.6, 0.75, 0.4, k, x, y, 1.35); b(2.6, 0.75, 0.4, k, x, y, -1.35); b(0.4, 0.75, 2.6, k, x + s * 1.2, y, 0); } b(2, 0.1, 2.4, '#4a3a6a', x + s * 0.2, 4.3, 0); G.into(g, G.xf(G.cyl(0.1, 2.35, 1.7, cols[1], 4), M.mul(M.t(x, 5.4, 0), M.ry(PI / 4)))); G.into(g, G.xf(G.sphere(0.35, '#ffd23f', 12, 8), M.t(x, 6.4, 0))); }
          for (let i = 0; i < 9; i++) for (const z of [-1.3, 1.3]) G.into(g, G.xf(G.box(0.45, 0.03, 0.18, '#ffffff'), M.t(-a.halfW + 0.6 + (i * (a.halfW * 2 - 1.2)) / 8, 0.04, z))); return g; }), H.at(o.s), H.look);
        const body = (f, C) => H.model(R, 'soldier' + f + C, () => { const g = G.empty(), cy = (r0, r1, h, k, x, y, z, m) => G.into(g, G.xf(G.cyl(r0, r1, h, k, 16), m ? M.mul(M.t(x, y, z), m) : M.t(x, y, z))), sp2 = (r, k, x, y, z) => G.into(g, G.xf(G.sphere(r, k, 14, 10), M.t(x, y, z))); // faces -z
          for (const s of [-1, 1]) { const r = s * f * 0.55; cy(0.22, 0.2, 0.95, '#ffffff', s * 0.25, 0.62, -Math.sin(r) * 0.4, M.rx(-r)); G.into(g, G.xf(G.box(0.34, 0.24, 0.55, '#2b2340'), M.t(s * 0.25, 0.14 + (r > 0 ? 0.1 : 0), -Math.sin(r) * 0.85 - 0.08))); cy(0.15, 0.13, 0.85, C, s * 0.68, 1.55, Math.sin(r) * 0.3, M.rx(r)); sp2(0.17, '#ffffff', s * 0.68, 1.12, Math.sin(r) * 0.55); cy(0.24, 0.24, 0.1, '#ffd23f', s * 0.62, 1.98, 0); }
          cy(0.5, 0.42, 1.05, C, 0, 1.52, 0); cy(0.52, 0.52, 0.14, '#ffffff', 0, 1.2, 0); G.into(g, G.xf(G.box(0.2, 0.18, 0.1, '#ffd23f'), M.t(0, 1.2, -0.5))); for (const y of [1.45, 1.68, 1.9]) sp2(0.075, '#ffd23f', 0, y, -0.47); sp2(0.42, '#ffd9b8', 0, 2.36, 0); for (const s of [-1, 1]) { sp2(0.065, '#2b2340', s * 0.15, 2.4, -0.39); sp2(0.09, '#ff9aa8', s * 0.26, 2.27, -0.32); } sp2(0.08, '#ffb08a', 0, 2.32, -0.42);
          cy(0.4, 0.42, 0.8, '#2b2340', 0, 2.95, 0); sp2(0.4, '#2b2340', 0, 3.32, 0); cy(0.45, 0.45, 0.09, '#ffd23f', 0, 2.62, 0); sp2(0.16, C, 0, 3.05, -0.4); return g; });
        each(t, (d, q, k) => { const p = c.at(o.s, d), st = q * v * 1.5, e = Math.sin(st * PI / 2); R.draw(body(e > 0 ? 1 : -1, cols[k % 2]), M.mul(M.t(p.x, a.y + 0.03 + Math.abs(Math.sin(st * PI)) * 0.14, p.z), M.ry(-a.h + (S > 0 ? PI / 2 : -PI / 2)), M.rz(e * 0.05)), { ...H.look, gloss: 0.6, cast: true }); }); } };
  };
  // ---- jack-in-the-box models: a cube box, a coil, a clown head ----
  const boxGeo = (A, B) => { const { G, M } = MC, g = G.empty(), b = (w, h, d, k, x, y, z) => G.into(g, G.xf(G.box(w, h, d, k), M.t(x, y, z))); b(2.9, 2.9, 2.9, A, 0, 0, 0); b(0.1, 2.3, 2.3, '#3b2f63', -1.46, 0, 0); for (const x of [-1, 1]) for (const y of [-1, 1]) { b(0.36, 0.36, 3.1, B, x * 1.4, y * 1.4, 0); b(3.1, 0.36, 0.36, B, 0, x * 1.4, y * 1.4); b(0.36, 3.1, 0.36, B, x * 1.4, 0, y * 1.4); } const st = []; for (let i = 0; i < 10; i++) { const q = PI / 2 + (i * PI) / 5, r = i % 2 ? 0.45 : 0.98; st.push([Math.cos(q) * r, Math.sin(q) * r]); } for (const z of [-1.5, 1.5]) G.into(g, G.xf(G.extrude(st, 0.12, '#ffffff'), M.t(0, 0, z))); return g; };
  const lidGeo = (A, B) => { const { G, M } = MC, g = G.xf(G.box(0.25, 2.9, 2.9, A), M.t(0, 1.45, 0)); G.into(g, G.xf(G.box(0.32, 1.5, 1.5, B), M.t(0, 1.45, 0))); return g; };
  const coil = () => { const p = []; for (let i = 0; i <= 110; i++) { const q = (i / 110) * TAU * 7; p.push([(-i / 110) * 5.8, Math.cos(q) * 0.55, Math.sin(q) * 0.55]); } return MC.G.tube(p, 0.1, '#e6ecf5', 6); };
  const clown = (C, D) => { const { G, M } = MC, g = G.empty(), s = (r, k, x, y, z, m) => G.into(g, G.xf(G.sphere(r, k, 18, 12), m ? M.mul(M.t(x, y, z), m) : M.t(x, y, z))); // faces +z, towards the player
    s(1, '#ffe3c8', 0, 0, 0); s(0.3, '#ff3f55', 0, -0.05, 1); for (const e of [-1, 1]) { s(0.27, '#ffffff', e * 0.38, 0.28, 0.78); s(0.15, '#2b2340', e * 0.36, 0.28, 1.0); s(0.05, '#ffffff', e * 0.36 + 0.05, 0.35, 1.14); s(0.2, '#ff9aa8', e * 0.62, -0.2, 0.72); for (const [y, z, r] of [[0.15, 0, 0.45], [-0.3, 0.05, 0.4], [0.55, -0.1, 0.38]]) s(r, D, e * 1.02, y, z - 0.1); }
    G.into(g, G.tube([-1, -0.6, -0.2, 0.2, 0.6, 1].map((x) => [x * 0.45, -0.42 - (1 - x * x) * 0.2, 0.86 + (1 - x * x) * 0.07]), 0.07, '#d8324a', 8)); G.into(g, G.xf(G.cyl(0.04, 0.72, 1.5, C, 22), M.mul(M.t(0, 1.4, -0.05), M.rz(-0.12)))); s(0.24, '#ffd23f', 0.1, 2.15, -0.05); for (let i = 0; i < 12; i++) { const q = (i / 12) * TAU; s(0.27, i % 2 ? '#ffffff' : C, Math.cos(q) * 0.72, -0.92, Math.sin(q) * 0.72); } return g; };
  // a jack-in-the-box lying beside the road: it rattles, then the clown springs out across it. The far edge always stays free
  const jack = (o) => (H, c) => {
    const S = o.side || 1, a = c.at(o.s), T = o.every || 4.2, D = a.halfW + 2, far = o.reach || a.halfW + 2.3, [A, B, C, E] = o.color || ['#3a7dff', '#ffd23f', '#ff4f9a', '#ff8a2e'];
    const ph = (t) => H.frac(t / T + (o.phase || 0)), out = (t) => { const p = ph(t); if (p < 0.55) return 0; if (p < 0.6) return ((p - 0.55) / 0.05) ** 0.6; if (p < 0.8) return 1 + 0.06 * Math.sin((p - 0.6) * T * 22) * Math.exp(-(p - 0.6) * T * 3); return 1 - H.sm((p - 0.8) / 0.2); };
    const head = (t) => c.at(o.s, S * (D - 0.6 - out(t) * far));
    return { s0: o.s - 2.6, s1: o.s + 2.6, hit(q, t) { const k = out(t); if (k < 0.12) return false; const h = head(t), b = c.at(o.s, S * D); return (H.near.ball(q, h.x, a.y + 1.35, h.z, 0.98) || H.near.rod(q, [b.x, a.y + 1.3, b.z], [h.x, a.y + 1.3, h.z], 0.42)) && H.across(o.s, -S); },
      step(dt, t, sim) { if (ph(t) >= 0.55 && ph(t - dt) < 0.55 && Math.abs(sim.st.s - o.s) < 30) H.emit('thump'); },
      draw(R, t) { const { M } = MC, p = ph(t), k = out(t), sh = p > 0.38 && p < 0.55 ? Math.sin(t * 55) * 0.05 : 0, m = M.mul(H.at(o.s, S * D, 1.3, S > 0 ? 0 : PI), M.rx(sh), M.t(0, Math.abs(sh) * 1.5, 0));
        R.draw(H.model(R, 'jbox' + A, () => boxGeo(A, B)), m, { ...H.look, cast: true }); R.draw(H.model(R, 'jlid' + A, () => lidGeo(A, B)), M.mul(m, M.t(-1.58, 1.4, 0), M.rz(k > 0 ? -Math.min(1, k * 3) * 2.6 : -Math.abs(sh) * 4), M.t(0, -2.85 , 0)), H.look);
        if (k > 0.02) { const L = k * far - 0.6; if (L > 0.1) R.draw(H.model(R, 'jcoil', coil), M.mul(m, M.t(-0.2, 0, 0), M.s(L / 5.8, 1, 1)), { gloss: 0.9, shine: 70, rim: 0.4 }); const h = head(t); R.draw(H.model(R, 'jhead' + C, () => clown(C, E)), M.mul(M.t(h.x, a.y + 1.35, h.z), M.ry(-a.h), M.rz(S * 0.25 * Math.sin(t * 9) * k), M.s(Math.min(1, 0.6 + k))), { ...H.look, cast: true, alpha: Math.hypot(R.cam.eye[0] - h.x, R.cam.eye[2] - h.z) < 4.6 ? 0.3 : 1 }); }
        if (p > 0.38 && p < 0.55) { const u = H.spot(o.s, S * (D - 1.8), 2.9); R.sprite(u[0], u[1], u[2], 0.9, '#ffd23f', 0.5 + 0.5 * Math.sin(t * 30), 1, t * 3); } } };
  };
  // the giant jack behind the goal: springs up out of the toy chest corner when he comes near
  const giant = (H, c) => { let k = 0, v = 0; const s = c.length; return { s0: s - 1, s1: s, far: 260, reset() { k = v = 0; }, step(dt, t, sim) { const to = sim.st.s > c.finishS - 22 ? 1 : 0; v += ((to - k) * 60 - v * 5) * dt; k = Math.max(0, k + v * dt); },
    draw(R, t) { const { M } = MC, m = M.mul(H.at(s, 0, -1.5), M.t(0, 0, -9)); R.draw(H.model(R, 'gbox', () => boxGeo('#ff4f5e', '#ffd23f')), M.mul(m, M.s(2.6)), H.look); const up = 3.8 + k * 6.5, sw = 0.12 * Math.sin(t * 3) * k; if (k > 0.05) R.draw(H.model(R, 'jcoil', coil), M.mul(m, M.t(0, 3.4, 0), M.rz(-PI / 2 + sw), M.s((k * 6.5) / 5.8, 2.6, 2.6)), { gloss: 0.9, shine: 70, rim: 0.4 }); if (k > 0.05) R.draw(H.model(R, 'jheadG', () => clown('#3a7dff', '#ff8a2e')), M.mul(m, M.t(-sw * 7, up + 1.6, 0), M.rz(sw * 2), M.s(2.7)), H.look);
      if (k > 0.5) for (let i = 0; i < 26; i++) { const q = H.frac(t * 0.4 + i * 0.618), p = M.pt(m, Math.sin(i * 2.4) * 9 * (0.4 + q), 13 - q * 14, 3 + Math.cos(i * 1.7) * 7); R.sprite(p[0], p[1], p[2], 0.45, ['#ff4f5e', '#ffd23f', '#3a7dff', '#3ddc97', '#ff8fd0'][i % 5], Math.sin(PI * q), i % 2, t * 4 + i); } } }; };
  const P0 = 186, P1 = 199, PAD = 401;
  MC.level({
    id: 'bedroom-6', theme: 'bedroom', n: 6, level: 5, width: W, par: 53,
    name: 'Toy Box Grand Finale', blurb: 'Every toy has come out for the big parade!',
    pts: [[76, 24, -36], [94, 24, -30], [102, 27, -10], [96, 33, 14], [88, 35, 34], [74, 33, 52], [52, 28, 56], [32, 24, 44], [18, 22, 26], [6, 22, 4], [-6, 25, -20], [-10, 28, -42], [-30, 30, -48], [-56, 27, -44], [-82, 29, -40], [-95, 34, -24], [-95, 37, 0], [-90, 36, 22], [-94, 37, 44], [-94, 38, 68]],
    gaps: [[68, 4], [150, 4.5], [P0, P1 - P0], [312, 5], [PAD + 2.5, 9.5]], steps: [[152, -1], [238, 0.8], [314, -1.2]], widths: [[104, 8], [128, 7], [208, 6.2], [286, 8], [306, 6.5], [392, 7.5]],
    skin: { tile: ['#ff5d62', '#fff3e0'], party: ['#ffd23f', '#ffffff'], kerb: ['#3a7dff', '#ffd23f'], wood: ['#ffd06b', '#ffc04a', '#ffda8a'], beam: '#3a7dff', sign: '#3a7dff', post: ['#ff4f5e', '#ffffff'], flags: ['#ff4f5e', '#ffd23f', '#3a7dff', '#3ddc97', '#ff8fd0'] },
    hazards: [
      soldiers({ s: 30, side: 1, every: 6.4 }),
      { t: 'cars', s: 54, every: 4.8, speed: 15, side: -1, count: 2, color: ['#3ddc97', '#ffd23f'] },
      { t: 'balls', s: 92, from: 118, every: 2.5, speed: 6.5, r: 1.05, lanes: [-2.2, 1.8, 0, 2.4], look: 'ball' },
      jack({ s: 136, side: 1, every: 4.2 }),
      { t: 'spin', s: 170, arms: 2, len: 3.9, speed: 1.05, color: '#ffd23f', hub: '#3a7dff' },
      { t: 'plat', s: P0 + 2.55, len: 5, w: 5.4, go: { s: P1 - P0 - 5.1 }, every: 6, wait: 0.24, color: '#3a7dff' },
      soldiers({ s: 217, side: -1, every: 6, color: ['#3a7dff', '#ff4f5e'] }), soldiers({ s: 226, side: 1, every: 6, first: 1.4 }),
      { t: 'cars', s: 250, every: 4.2, speed: 16, side: 1, count: 2, space: 0.55, color: ['#ff4f5e', '#3a8dff'] },
      jack({ s: 268, side: -1, every: 4, color: ['#3ddc97', '#ffffff', '#3a7dff', '#ff4f5e'] }), jack({ s: 278, side: 1, every: 4, phase: 0.45, color: ['#ff8fd0', '#ffd23f', '#7a5cff', '#3ddc97'] }),
      { t: 'spin', s: 297, arms: 2, len: 4.3, speed: -1.25, color: '#3ddc97', hub: '#ff4f5e' },
      { t: 'stomp', s: 332, d: -1.6, w: 3.3, l: 3.4, every: 3.4, down: 0.34, color: '#ff8a2e' }, { t: 'stomp', s: 342, d: 1.6, w: 3.3, l: 3.4, every: 3.4, down: 0.34, phase: 0.5, color: '#7a5cff' },
      { t: 'cars', s: 360, every: 4.4, speed: 16, side: -1, count: 2, space: 0.6 },
      jack({ s: 376, side: 1, every: 4 }), soldiers({ s: 387, side: -1, every: 6.2 }),
      { t: 'pad', s: PAD, r: 2.4, up: 13, fwd: 12.2, color: '#3a7dff' },
      giant,
    ],
    decor(k) {
      const { G, M } = k, C = ['#ff4f5e', '#ffd23f', '#3a7dff', '#3ddc97', '#ff8fd0', '#ff8a2e'];
      const cloud = (s, d, up = -1.6) => { for (const [x, y, z, r] of [[0, -1.6, 0, 2.6], [2.4, -1.7, 0.4, 1.9], [-2.4, -1.8, -0.3, 2], [0.5, -1.7, 2, 1.8]]) k.add('matte', G.sphere(r, '#ffffff', 18, 12), M.mul(k.at(s, d, up), M.t(x, y, z), M.s(1, 0.62, 1))); };
      const sit = (s, d, nm, o, r = 0, up = 0) => { cloud(s, d); k.prop(nm, o, k.at(s, d, up - 1.75, r)); };
      sit(14, -9, 'drum', {}); sit(42, 10, 'letterBlock', { s: 5, ch: 'T', color: C[0] }, 0.2); sit(76, -10, 'letterBlock', { s: 5, ch: 'O', color: C[2] }, -0.3); sit(108, 11, 'letterBlock', { s: 5, ch: 'Y', color: C[3] }, 0.3); sit(124, -11, 'letterBlock', { s: 5, ch: 'S', color: C[1] }, -0.2);
      sit(160, 10, 'teddy', { h: 8 }, PI + 0.4); sit(204, -10, 'rocket', { color: C[2] }, 0); sit(236, 11, 'drum', {}); sit(258, -11, 'teddy', { h: 8 }, PI - 0.6); sit(288, 11, 'ball', { kind: 'soccer' }); sit(322, -10, 'dino', {}, 2.6); sit(350, 10, 'drum', {}); sit(369, -11, 'letterBlock', { s: 5, ch: 'A', color: C[4] }, 0.2); sit(396, 10, 'rocket', { color: C[0] });
      for (const [s, d] of [[20, 7.6], [64, -7.6], [146, -7.8], [180, 7.6], [262, 7.8], [305, -8], [326, 7.4], [398, -8.4], [416, 8.4], [416, -8.4]]) for (let i = 0; i < 3; i++) { const q = i * 2.1 + s; k.add('gloss', M ? G.xf(G.sphere(1.25, C[(i + s) % 6], 20, 14), M.s(1, 1.18, 1)) : null, k.at(s + Math.cos(q) * 0.9, d + Math.sin(q) * 0.9, 5.4 + i * 0.9)); const a = k.course.at(s + Math.cos(q) * 0.9, d + Math.sin(q) * 0.9), b = k.course.at(s, d); k.add('gloss', G.tube([[a.x, b.y + 4 + i * 0.9, a.z], [b.x, b.y - 1, b.z]], 0.05, '#ffffff', 5)); }
    },
    bot(sim, base) {
      const { st } = sim, th = sim.haz.things.find((q) => q.plat), p = th.where(sim.haz.t), q = th.where(sim.haz.t + 0.9);
      if (st.phase === 'ride') {
        if (st.s > P0 - 12 && st.s < P0) { const here = p.s < P0 + 2.7 && q.s < P0 + 2.7; return MC.steer(sim, here && st.s > P0 - 5 ? P0 + 2.5 : P0 - 1.6, 0, 7, true); }
        if (st.s >= P0 && st.s < P1) return p.s > P1 - 2.7 ? MC.steer(sim, P1 + 6, 0, 8) : MC.steer(sim, p.s, 0, 5, true);
        if (st.s > PAD - 10 && st.s < PAD + 3) return MC.steer(sim, PAD + 12, 0, 12);
      }
      base(); MC.lookout(sim);
    },
  });
})();
