// gates.js: the four key colours, the big gates of Free Roam and the keys won in the side races.
(function () {
  const MC = (globalThis.MC = globalThis.MC || {}), PI = Math.PI;
  MC.KEYS = { red: { name: 'Red', c: '#ff4452', d: '#b3203a' }, blue: { name: 'Blue', c: '#3a93ff', d: '#1f56b8' }, green: { name: 'Green', c: '#35cf7c', d: '#178a4c' }, purple: { name: 'Purple', c: '#a566ff', d: '#6a35c0' } };
  MC.keyGeom = function (id) { // about 2 tall, in the XY plane
    const { G, M } = MC, K = MC.KEYS[id], g = G.xf(G.torus(0.48, 0.15, K.c, 32, 12), M.mul(M.t(0, 0.62, 0), M.rx(PI / 2))), box = (w, h, d, x, y) => G.into(g, G.xf(G.box(w, h, d, K.c), M.t(x, y, 0)));
    box(0.24, 1.35, 0.24, 0, -0.5); box(0.42, 0.2, 0.22, 0.26, -1.02); box(0.32, 0.2, 0.22, 0.22, -0.68); G.into(g, G.xf(G.sphere(0.2, '#fff2b0', 14, 10), M.t(0, 0.62, 0))); return g;
  };
  const cache = new Map(), model = (R, k, f) => { const id = k; let m = cache.get(id); if (!m || m.R !== R) { m = { R, mesh: R.mesh(f()) }; cache.set(id, m); } return m.mesh; };
  MC.drawKey = (R, id, x, y, z, turn, size = 1) => { R.draw(model(R, 'key' + id, () => MC.keyGeom(id)), MC.M.mul(MC.M.t(x, y, z), MC.M.ry(turn), MC.M.s(size)), { gloss: 0.7, shine: 60, rim: 0.6, metal: 0.25, cast: false, noShadow: true }); R.sprite(x, y, z, 1.9 * size, MC.KEYS[id].c, 0.4, 0); R.light(x, y, z, 9 * size, MC.KEYS[id].c, 1.2); };
  // gates: k runs from 0 (shut) to 1 (open); has(id): does he hold the key?
  MC.drawGates = function (R, gates, t, has) {
    const { G, M } = MC, e = R.cam.eye;
    for (const g of gates) {
      const d = Math.hypot(g.x - e[0], g.y - e[1], g.z - e[2]); if (d > 190) continue; const K = MC.KEYS[g.id], w = g.w, h = g.tall, T = g.id + w + '/' + h; R.fade = Math.min(1, (190 - d) / 40);
      R.draw(model(R, 'gframe' + T, () => { const q = G.empty(), P = (x, y, z, a, b, c, k) => G.into(q, G.xf(G.box(a, b, c, k), M.t(x, y, z))); for (const s of [1, -1]) { P(s * (w / 2 + 0.75), (h + 1.5) / 2, 0, 1.5, h + 1.5, 1.7, K.c); P(s * (w / 2 + 0.75), 0.5, 0, 2, 1, 2.2, '#fff4dc'); G.into(q, G.xf(G.sphere(0.95, '#ffd23f', 24, 16), M.t(s * (w / 2 + 0.75), h + 2.4, 0))); } P(0, h + 0.85, 0, w + 3, 1.7, 1.7, K.c); P(0, h + 0.85, 0, w + 1, 0.7, 1.9, '#fff4dc'); return q; }), g.m, { gloss: 0.4, rim: 0.3, mat: MC.MAT.PAINT });
      const k = g.k * g.k * (3 - 2 * g.k);
      for (const s of [1, -1]) R.draw(model(R, 'gleaf' + T, () => { const q = G.empty(), n = Math.max(2, Math.round(w / 2.2)), b = w / 2 / n; for (let i = 0; i < n; i++) G.into(q, G.xf(G.box(b - 0.08, h - 0.1, 0.5, i % 2 ? K.c : MC.mix(K.c, '#ffffff', 0.32)), M.t((i + 0.5) * b, h / 2, 0))); for (const y of [h * 0.2, h * 0.8]) G.into(q, G.xf(G.box(w / 2 - 0.1, 0.55, 0.68, K.d), M.t(w / 4, y, 0))); return q; }), M.mul(g.m, M.t(-s * w / 2, 0, 0), s < 0 ? M.ry(PI) : M.id(), M.ry(s * (g.swing || 1.5) * k) /* both leaves away from him, into the closed-off side (the way g.h points) */), { gloss: 0.35, rim: 0.3, mat: MC.MAT.PAINTV });
      if (g.k < 0.02) { for (const s of [1, -1]) { R.draw(model(R, 'glock' + g.id, () => G.merge(G.xf(G.cyl(1.25, 1.25, 0.3, '#fff4dc', 34), M.rx(PI / 2)), G.xf(G.torus(1.25, 0.14, '#ffd23f', 34, 10), M.rx(PI / 2)), G.xf(MC.keyGeom(g.id), M.mul(M.t(0, 0.1, 0.24), M.s(0.85))))), M.mul(g.m, M.t(0, h * 0.5, s * 0.45), M.ry(s > 0 ? 0 : PI)), { gloss: 0.5, rim: 0.4 }); } if (has(g.id) && d < 60) { const p = 0.5 + 0.5 * Math.sin(t * 5); R.light(g.x, g.y + h / 2, g.z, 16, K.c, 1 + p); R.sprite(g.x, g.y + h / 2, g.z, 3 + p, K.c, 0.25, 0); } }
      R.fade = 1;
    }
  };
})();
