// Race 5: Shelf Life. High along the back-wall shelves: books that topple over, a turning planet mobile, a sliding bookend, a fan.
(function () {
  const PI = Math.PI, W = 6.5;
  const rr = (w, h, d, r, c, side) => { const p = []; for (const [x, y, a] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let i = 0; i <= 3; i++) { const q = ((a + i / 3) * PI) / 2; p.push([x * (w / 2 - r) + Math.cos(q) * r, y * (h / 2 - r) + Math.sin(q) * r]); } return MC.G.extrude(p, d, c, side || c); };
  const starPts = (R, r) => { const p = []; for (let i = 0; i < 10; i++) { const q = PI / 2 + (i * PI) / 5, k = i % 2 ? r : R; p.push([Math.cos(q) * k, Math.sin(q) * k]); } return p; };
  // a big standing book beside the road: it wobbles, topples across the road, lies there a while (he may jump on it) and stands up again
  const topple = (o) => (H, c) => {
    const S = o.side || 1, a = c.at(o.s), hd = S * (a.halfW + 0.45), T = o.every || 5, h = o.h || 6.9, t0 = 1.15, L = (o.l || 4.4) / 2, C = o.color, ca = Math.cos(a.h), sa = Math.sin(a.h), hx = a.x + ca * hd, hz = a.z + sa * hd;
    const ang = (t) => { const p = H.frac(t / T + (o.phase || 0)); if (p < 0.36) return 0; if (p < 0.5) return 0.05 * Math.sin((p - 0.36) * T * 24) + ((p - 0.36) / 0.14) * 0.14; if (p < 0.59) return 0.14 + (PI / 2 - 0.14) * ((p - 0.5) / 0.09) ** 2; if (p < 0.78) return PI / 2; return (PI / 2) * (1 - H.sm((p - 0.78) / 0.22)); };
    return { s0: o.s - L - 1, s1: o.s + L + 1,
      hit(q, t) { const A = ang(t); if (A < 0.1) return false; const dx = q.x - hx, dz = q.z - hz, u = -S * (dx * ca + dz * sa), w = Math.max(0, Math.abs(dx * sa - dz * ca) - L); if (A > 1.56 && q.y > a.y + t0 - 0.15) return false; for (const [e0, b] of [[0.85, 0.7], [2.15, 0.43]]) { const v = q.y + e0 - a.y, e = u * Math.sin(A) + v * Math.cos(A), f = -u * Math.cos(A) + v * Math.sin(A), de = Math.max(0, -e, e - h), df = Math.max(0, -f, f - t0); if (de * de + df * df + w * w < b * b) return A > 1.5 ? H.along(o.s, dx * sa - dz * ca < 0 ? -0.8 : 0.8) : H.across(o.s, -S); } return false; },
      ground(s, d, y, t) { const u = S * (hd - d) ; return ang(t) > 1.56 && Math.abs(s - o.s) < L && u > 0 && u < h ? a.y + t0 : -Infinity; },
      step(dt, t, sim) { if (ang(t) >= PI / 2 - 0.001 && ang(t - dt) < PI / 2 - 0.001 && Math.abs(sim.st.s - o.s) < 32) H.emit('thump'); },
      draw(R, t) { const { G, M } = MC; R.draw(H.model(R, 'topple' + [C, S, h, L].join(), () => { const g = G.empty(), D = MC.mix(MC.col(C), '#2a1840', 0.2), b = (w, H1, d, k, x, y, z) => G.into(g, G.xf(G.box(w, H1, d, k), M.t(x * S, y, z)));
          b(0.18, h, L * 2, C, 0.09, h / 2, 0); b(0.18, h, L * 2, C, t0 - 0.09, h / 2, 0); b(t0 - 0.3, h - 0.4, L * 2 - 0.35, '#fff4da', t0 / 2, h / 2, -0.1); for (let i = 1; i < 4; i++) b(t0 - 0.28, h - 0.38, 0.03, '#e9d6b0', t0 / 2, h / 2, -L + 0.27 - 0.012 * i);
          G.into(g, G.xf(G.cyl(t0 / 2, t0 / 2, h, C, 18), M.mul(M.t((t0 / 2) * S, h / 2, L - 0.12), M.s(1, 1, 0.55)))); for (const y of [0.55, 0.95, h - 0.95, h - 0.55]) G.into(g, G.xf(G.cyl(t0 / 2 + 0.03, t0 / 2 + 0.03, 0.14, '#ffd447', 18), M.mul(M.t((t0 / 2) * S, y, L - 0.12), M.s(1, 1, 0.57))));
          G.into(g, G.xf(G.box(0.62, 2.2, 0.1, '#fff4da'), M.t((t0 / 2) * S, h * 0.52, L + 0.17))); for (const x of [t0 + 0.01, -0.01]) { G.into(g, G.xf(G.extrude(starPts(1.15, 0.52), 0.07, '#ffd447'), M.mul(M.t(x * S, h * 0.6, 0), M.ry(PI / 2)))); for (const y of [0.5, h - 0.5]) b(0.05, 0.12, L * 2 - 0.8, '#ffd447', x, y, 0); for (const z of [-1, 1]) b(0.05, h - 1, 0.12, '#ffd447', x, h / 2, z * (L - 0.4)); } b(0.06, 0.5, 0.9, D, t0 + 0.01, h * 0.24, 0); return g; }), M.mul(H.at(o.s, hd, 0.03), M.rz(S * ang(t))), { ...H.look, cast: true, alpha: Math.hypot(R.cam.eye[0] - a.x, R.cam.eye[1] - a.y - 2, R.cam.eye[2] - a.z) < 6 ? 0.3 : 1 });
        const p = H.frac(t / T + (o.phase || 0)); if (p > 0.3 && p < 0.59) R.draw(H.model(R, 'shade' + [h, L, S].join(), () => G.quad([-W / 2, 0.05, L], [W / 2, 0.05, L], [W / 2, 0.05, -L], [-W / 2, 0.05, -L], [1, 0.25, 0.25, 0.5])), H.at(o.s), { alpha: 0.12 + (p - 0.3) * 1.5, cast: false, noShadow: true }); } };
  };
  const shelfFor = (k, s, S, c) => { const { G, M } = k, w = k.course.halfW(s); k.add('gloss', G.box(2.6, 0.5, 5.2, c || '#c98550'), k.at(s, S * (w + 1.6), -0.27), 'WOOD'); k.add('metal', G.xf(G.box(0.3, 2, 0.3, '#ffd447'), M.t(0, -1.4, 0)), k.at(s, S * (w + 1.6))); };
  // a planet mobile hanging over the road: two low planets sweep round, the middle under the sun is a safe island
  const planets = (o) => (H, c) => {
    const a = c.at(o.s), w = o.speed || 1, P = o.low || [[4.3, 0, 1.15, '#ff8f2e', 1], [4.3, PI, 1.1, '#4ac3ff']], HI = [[2.6, 1.2, 0.6, '#8fdc3c'], [6, 2.2, 0.8, '#ff7ab8'], [5.6, 5.1, 0.7, '#b48cff']];
    const at = (q, t) => { const A = q[1] + t * w + (o.phase || 0) * 6.283; return [a.x + Math.cos(A) * q[0], a.y + 1.45, a.z + Math.sin(A) * q[0]]; };
    return { s0: o.s - 7, s1: o.s + 7, hit(q, t) { for (const p of P) { const m = at(p, t); if (H.near.ball(q, m[0], m[1], m[2], p[2] * 0.93)) { const A = p[1] + t * w + (o.phase || 0) * 6.283, k = Math.sign(w); return { x: -Math.sin(A) * k, z: Math.cos(A) * k }; } } return false; },
      draw(R, t) { const { G, M } = MC; R.draw(H.model(R, 'orrery', () => { const g = G.empty(), up = 11, ball = (x, y, z, r, C, ring) => { G.into(g, G.xf(G.sphere(r, (X, Y) => (Math.abs(Y - r * 0.25) < r * 0.13 || Math.abs(Y + r * 0.45) < r * 0.1 ? MC.mix(MC.col(C), '#ffffff', 0.55) : MC.col(C)), 24, 18), M.t(x, y, z))); if (ring) G.into(g, G.xf(G.torus(r * 1.5, 0.13, '#ffe9a8', 32, 6), M.mul(M.t(x, y, z), M.rx(0.35)))); G.into(g, G.tube([[x, y + r, z], [x, up, z]], 0.05, '#ffffff', 5)); G.into(g, G.xf(G.sphere(0.16, '#ffd447', 8, 6), M.t(x, up, z))); };
          for (const q of P) { ball(Math.cos(q[1]) * q[0], 1.45, Math.sin(q[1]) * q[0], q[2], q[3], q[4]); G.into(g, G.tube([[0, up, 0], [Math.cos(q[1]) * q[0], up, Math.sin(q[1]) * q[0]]], 0.17, '#c98550', 7)); } HI.forEach((q, i) => { ball(Math.cos(q[1]) * q[0], 7.4 + i * 0.7, Math.sin(q[1]) * q[0], q[2], q[3]); G.into(g, G.tube([[0, up, 0], [Math.cos(q[1]) * q[0], up, Math.sin(q[1]) * q[0]]], 0.12, '#c98550', 6)); });
          G.into(g, G.xf(G.sphere(1.25, '#ffd13b', 26, 18), M.t(0, 7.9, 0))); for (let i = 0; i < 10; i++) G.into(g, G.xf(G.cyl(0.02, 0.24, 0.7, '#ff9a2e', 8), M.mul(M.t(0, 7.9, 0), M.rz((i / 10) * 6.283), M.t(0, 1.6, 0)))); G.into(g, G.tube([[0, 9.1, 0], [0, 26, 0]], 0.07, '#ffffff', 5)); return g; }), M.mul(M.t(a.x, a.y, a.z), M.ry(-(t * w + (o.phase || 0) * 6.283))), { ...H.look, gloss: 0.6 });
        R.sprite(a.x, a.y + 7.9, a.z, 4, '#ffd76a', 0.35, 0); R.light(a.x, a.y + 5, a.z, 12, '#ffd76a', 0.7);
        R.draw(H.model(R, 'orbit' + a.halfW, () => { const g = G.empty(), n = 40; for (let i = 0; i < n; i += 2) { const p = (k, r) => { const A = (k / n) * 6.283; return [Math.cos(A) * r, 0.05, Math.sin(A) * r]; }, q = p(i + 0.5, 4.3); if (Math.abs(q[0] * Math.cos(a.h) + q[2] * Math.sin(a.h)) < a.halfW - 0.4) G.into(g, G.quad(p(i, 4.18), p(i, 4.42), p(i + 1, 4.42), p(i + 1, 4.18), '#ffffff')); } return g; }), M.t(a.x, a.y, a.z), { alpha: 0.7, cast: false, noShadow: true }); } };
  };
  // the sliding bookend: a flat book between two brass ends, on a rail
  const BE = { s0: 128, s1: 142 }, bookend = (H, c) => {
    const s = BE.s0 + 2.55, go = BE.s1 - BE.s0 - 5.1, th = MC.HAZARDS.plat(H, { t: 'plat', s, len: 5, w: 5.4, every: 7, wait: 0.24, go: { s: go, y: c.yAt(BE.s1 + 0.2) - c.yAt(BE.s0 - 0.2) }, y: c.yAt(BE.s0 - 0.2) }, c);
    th.draw = (R, t) => { const { G, M } = MC, p = th.where(t), a = c.at(p.s, p.d); R.draw(H.model(R, 'bookend', () => { const g = G.empty(), b = (w, h, d, k, x, y, z) => G.into(g, G.xf(G.box(w, h, d, k), M.t(x, y, z))); b(5.4, 0.16, 5, '#e8505b', 0, -0.08, 0); b(5.1, 0.7, 4.7, '#fff4da', 0, -0.5, 0); b(5.4, 0.16, 5, '#e8505b', 0, -0.93, 0); b(4.4, 0.03, 0.12, '#ffd447', 0, 0.01, 2.1); b(4.4, 0.03, 0.12, '#ffd447', 0, 0.01, -2.1); for (const x of [-2.2, 2.2]) b(0.12, 0.03, 4.2, '#ffd447', x, 0.01, 0); G.into(g, G.xf(G.extrude(starPts(1.1, 0.5), 0.05, '#ffd447'), M.mul(M.t(0, 0.01, 0), M.rx(-PI / 2))));
        for (const s of [-1, 1]) { G.into(g, G.xf(rr(4.4, 3.4, 0.28, 0.9, '#ffc93f', '#e8a51e'), M.mul(M.t(s * 2.95, 0.2, 0), M.ry(PI / 2)))); G.into(g, G.xf(G.sphere(0.42, '#ff7a8a', 16, 12), M.t(s * 2.95, 2.15, 0))); } b(6, 0.3, 1.2, '#8a5a3a', 0, -1.2, 0); return g; }), M.mul(M.t(a.x, p.y, a.z), M.ry(-a.h)), { ...H.look, gloss: 0.7, cast: true }); };
    return th;
  };
  MC.level({
    id: 'bedroom-5', theme: 'bedroom', n: 5, level: 4, width: W, par: 41,
    name: 'Shelf Life', blurb: 'Heavy reading ahead. Mind the falling books!',
    pts: [[-38, 51.5, -46], [-18, 50, -44], [4, 50.5, -52], [24, 53, -64], [44, 54.5, -76], [66, 57, -84], [88, 62, -86], [106, 67, -85], [114, 69, -72], [106, 70, -58], [88, 70, -52], [70, 68, -58], [54, 67, -58], [36, 68, -54], [18, 69, -66], [4, 68, -80], [-16, 64, -80], [-36, 63, -70], [-50, 64, -58]],
    gaps: [[50, 3], [BE.s0, BE.s1 - BE.s0], [240, 4], [302, 4.5]], steps: [[198, -1], [304, -1]], widths: [[62, 5], [84, 6.5], [208, 5], [236, 6.5], [308, 7.5]],
    skin: { tile: ['#2fae92', '#fff3d6'], party: ['#ffd447', '#fff8e0'], kerb: ['#e8505b', '#ffe9a8'], wood: ['#c98550', '#b9733f', '#d99a62'], beam: '#b9733f', sign: '#e8505b', post: ['#ffd447', '#2fae92'], flags: ['#e8505b', '#ffd447', '#2fae92', '#6a7bff', '#ff8f2e'] },
    hazards: [
      topple({ s: 32, side: 1, every: 5.4, color: '#e8505b' }),
      { t: 'wind', s: 73, len: 15, push: 3.4, on: 2, off: 1.8 },
      planets({ s: 106, speed: 0.95 }),
      bookend,
      { t: 'stomp', s: 169, d: -1.65, w: 3.3, l: 3.4, every: 3.8, down: 0.32, look: 'book', color: '#6a7bff' }, { t: 'stomp', s: 183, d: 1.65, w: 3.3, l: 3.4, every: 3.8, down: 0.32, phase: 0.5, look: 'book', color: '#ff8f2e' },
      { t: 'wind', s: 222, len: 16, push: -2.6, on: 1.8, off: 2 },
      topple({ s: 256, side: -1, every: 5, color: '#6a7bff' }), topple({ s: 265, side: 1, every: 5, phase: -0.22, color: '#2fae92' }), topple({ s: 274, side: -1, every: 5, phase: -0.44, color: '#ff8f2e' }),
      { t: 'swing', s: 289, every: 3.4, wide: 5.6, long: 10, r: 1.25, look: 'yoyo', color: '#e8505b' },
      planets({ s: 328, speed: -1.25, phase: 0.2 }),
    ],
    decor(k) {
      const { G, M } = k; for (const [s, S] of [[32, 1], [256, -1], [265, 1], [274, -1]]) shelfFor(k, s, S);
      // the bookend's brass rail
      const rail = (d) => { const p = []; for (let s = BE.s0 - 0.5; s <= BE.s1 + 0.5; s += 1) { const a = k.course.at(s, d); p.push([a.x, a.y - 1.45, a.z]); } return p; }; for (const d of [-1.6, 1.6]) k.add('metal', G.tube(rail(d), 0.16, '#ffd447', 8));
      // little shelves of treasures floating beside the road
      const board = (s, d, things, w = 9) => { k.add('gloss', G.box(w, 0.6, 6.5, '#c98550'), k.at(s, d, -2.3), 'WOOD'); k.add('gloss', G.box(w + 0.3, 0.25, 6.8, '#fff3d6'), k.at(s, d, -2.65)); for (const x of [-w / 2 + 1, w / 2 - 1]) k.add('metal', G.box(0.3, 1.6, 0.3, '#ffd447'), M.mul(k.at(s, d, -3.4), M.t(x, 0, 0))); for (const [nm, o, x, z, r] of things) k.prop(nm, o, M.mul(k.at(s, d, -2), M.t(x, 0, z), M.ry(r || 0))); };
      board(18, -10, [['globe', {}, 0, 0, 0.4]]); board(44, 11, [['trophy', {}, -2, 0, 0], ['alarmClock', {}, 2.2, 0.4, PI - 0.3]]); board(90, 10.5, [['dino', {}, 0, 0, 2.4]]); board(200, -10.5, [['globe', {}, 0, 0, 2]]); board(248, 11, [['trophy', {}, -2, 0, 0.3], ['mug', { color: '#ff8f2e' }, 2.4, 0.5, 0.4]]); board(303, -10, [['alarmClock', {}, 0, 0, PI + 0.4]]);
      // stacks of books at the start and goal
      const cs = ['#e8505b', '#6a7bff', '#2fae92', '#ff8f2e', '#b48cff']; for (const [s, d] of [[8, -7.5], [8, 7.5], [345, -8.2], [345, 8.2]]) { k.add('gloss', G.box(7, 0.5, 9, '#c98550'), k.at(s, d, -4.9), 'WOOD'); for (let i = 0; i < 4; i++) k.prop('book', { w: 6 - i * 0.35, l: 8 - i * 0.4, t: 1.3, color: cs[(i + s) % 5] }, k.at(s, d, -4.6 + i * 1.32, (i % 2 ? 0.12 : -0.1) + i * 0.05)); }
    },
    bot(sim, base) { // waits for the bookend
      const { st } = sim, th = sim.haz.things.find((q) => q.plat), p = th.where(sim.haz.t), q = th.where(sim.haz.t + 0.9);
      if (st.s > BE.s0 - 12 && st.s < BE.s0 && st.phase === 'ride') { const here = p.s < BE.s0 + 2.7 && q.s < BE.s0 + 2.7; return MC.steer(sim, here && st.s > BE.s0 - 5 ? BE.s0 + 2.5 : BE.s0 - 1.6, 0, 7, true); }
      if (st.s >= BE.s0 && st.s < BE.s1 && st.phase === 'ride') return p.s > BE.s1 - 2.7 ? MC.steer(sim, BE.s1 + 6, 0, 8) : MC.steer(sim, p.s, 0, 5, true);
      base(); MC.lookout(sim);
    },
  });
})();
