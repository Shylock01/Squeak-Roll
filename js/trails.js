// trails.js: what Rolliko's wheel leaves behind it. Picked on the Customize screen (Trails). `gold: '<room id>'`: won by getting gold in every main race of that room (key races have no stars), so
// every room needs one trail of its own. To add one: a line in MC.TRAILS and its `make(R)`, which returns { every, life, born(p), draw(points, t, dt, wheel) }.
// Points are left on the ground every `every` units while the wheel rolls on something, and live `life` seconds: { x, y, z, h, age, k: 0..1 (how fast he was), f: 0..1 (whether that was full speed), n, r: [random, random, random] }.
(function () {
  const MC = globalThis.MC, { G, M, V } = MC, { sin, cos, PI, abs, max, min, hypot } = Math, T = PI * 2, clamp = (x, a, b) => max(a, min(b, x)), soft = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };

  // ---------- flames, like behind a wheel that is far too fast ----------
  // Nothing of it may be where the wheel is, or the wheel slices it: flames grow only once they are clear of it, and the glow lies well behind
  // Each flame is one flat cartoon flame that faces the player (shape 5 of the sprites in js/gfx.js): red-orange, orange inside it, light yellow at its heart.
  // At full speed (p.f, w.f) it starts blue at the wheel, turns orange and ends red
  const heat = (q, f) => f * (1 - soft((q - 0.1) / 0.2) - soft((q - 0.36) / 0.24));
  function flames(R, dark) {
    const L = []; return {
      every: 0.24, life: 0.8, // two rows of them, one behind each edge of the wheel
      draw(P, t, dt, w) {
        const e = R.cam.eye; L.length = 0; const add = (x, y, z, s, turn, seed, a, hot, full) => { if (s > 0.02) L.push([hypot(x - e[0], y - e[1], z - e[2]), x, y + s * 0.8, z, s, turn, seed, a, hot, full]); };
        for (const p of P) { const q = p.age / 0.8, o = (p.n % 2 ? 1 : -1) * (0.21 + 0.13 * p.r[1]), s = (0.2 + 0.27 * p.k) * soft((hypot(p.x - w.x, p.z - w.z) - 0.78) / 0.42) * (1 - q) ** 0.8 * (0.75 + 0.5 * p.r[0]) * (0.92 + 0.08 * sin(t * 19 + p.n)); add(p.x + cos(p.h) * o, p.y, p.z + sin(p.h) * o, s,  (p.r[1] - 0.5) * 0.5, p.n, 1, heat(q, p.f), p.f); }
        if (w && w.on) { // and round the foot of the wheel itself
          const c = cos(w.h), n = sin(w.h); for (let i = 0; i < 5; i++) { const o = (i - 2) * 0.17, b = 1.0 + 0.14 * (1 - abs(i - 2) / 2), f = 0.8 + 0.2 * sin(t * (17 + i * 2.3) + i * 2); add(w.x - n * b + c * o, w.y, w.z + c * b + n * o, (0.2 + 0.26 * w.k) * w.on * f, -o * 0.9, i * 3.7 + 50, 1, w.f, w.f); }
          if (!dark) { R.light(w.x - n * 1.9, w.y + 0.5, w.z + c * 1.9, 5.5, MC.mix('#ff8a2e', '#8fc0ff', w.f), (1.3 - 0.8 * w.f) * w.on * (0.35 + 0.65 * w.k), 0.86 + 0.14 * sin(t * 23) * sin(t * 13.7)); for (const b of [2.15, 3.5]) R.sprite(w.x - n * b, w.y + 0.5, w.z + c * b, 1.15, b < 3 ? MC.mix('#ff7a22', '#5fb4ff', w.f) : '#ff7a22', 0.2 * w.on * (0.4 + 0.6 * w.k) * (b < 3 ? 1 : 0.7), 0); }
        }
        L.sort((a, b) => b[0] - a[0]); for (const [, x, y, z, s, turn, seed, a, hot, full] of L) R.sprite(x, y, z, s, [(t * 1.15 + seed * 0.37) % 64, dark ? 0 : 1 + full, hot], a, 5, turn);
        if (!dark) for (const p of P) if (p.r[0] > 0.72) { const q = p.age / 0.8; R.sprite(p.x + (p.r[1] - 0.5) * 0.9 + 0.12 * sin(t * 7 + p.n), p.y + 0.35 + q * (0.8 + p.r[2] * 0.9), p.z + (p.r[2] - 0.5) * 0.9, 0.05 * (1 - q * 0.6), q < 0.5 ? '#ffd45e' : '#ff9a3c', 1 - q, 3); } // sparks that fly up
      },
    };
  }

  // ---------- a meadow that grows behind him, stands a while and fades ----------
  const blade = (h, w, lean, turn, col, tip) => { const n = 6, g = G.empty(), at = (q, s) => { const b = lean * q * q, k = w * Math.pow(max(0, 1 - q ** 2.6), 0.5); return [s * k, h * (q - 0.16 * lean * lean * q * q), b * h]; }, C = (q) => MC.mix(col, tip, q);
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const a = i / n, b = (i + 1) / n, quad = [at(a, 0), at(a, s), at(b, s), at(b, 0)], N = (p, q) => V.norm([p[0] * 5, 0.55 + lean * q * 0.4, -0.7]); const lift = (p, m) => (m ? [p[0], p[1], p[2] - w * 0.35] : p); // a blade with a soft fold down the middle
      for (const k of s > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) { const q = k < 2 ? a : b, p = lift(quad[k], k === 0 || k === 3), v = N(p, q), c = MC.col(C(q)); g.p.push(...p); g.n.push(...v); g.c.push(c[0], c[1], c[2], 0); } }
    const back = { p: [], n: [], c: [] }; for (let i = 0; i < g.p.length / 9; i++) for (const k of [0, 2, 1]) { const o = i * 9 + k * 3; back.p.push(...g.p.slice(o, o + 3)); back.n.push(...g.n.slice(o, o + 3)); back.c.push(...g.c.slice((i * 3 + k) * 4, (i * 3 + k) * 4 + 4)); } G.into(g, back); return G.xf(g, M.ry(turn)); };
  const petal = (l, w, th, col, inner) => G.xf(G.sphere(1, (x, y, z) => MC.mix(inner, col, soft((z + 1) / 0.9)), 7, 4), M.mul(M.t(0, 0, l), M.s(w, th, l)));
  const stem = (h, c) => G.tube([[0, 0, 0], [0.012, h * 0.4, 0.012], [0, h * 0.75, 0.02], [0, h, 0]], (t) => 0.02 - 0.005 * t, c, 6);
  function tuft() { const g = G.empty(); [[0.42, 0.045, 0.34, 0.2], [0.33, 0.042, 0.62, 1.5], [0.38, 0.045, 0.48, 2.7], [0.3, 0.04, 0.7, 3.9], [0.36, 0.044, 0.5, 5.1]].forEach(([h, w, l, a], i) => G.into(g, G.xf(blade(h, w, l, a, '#2f9e4c', i % 2 ? '#a4e25a' : '#7fd64f'), M.t(sin(a) * 0.04, 0, cos(a) * 0.04)))); return g; }
  function daisy() { const g = stem(0.52, '#3fae4f'); const f = G.empty(); for (let i = 0; i < 8; i++) G.into(f, G.xf(petal(0.075, 0.037, 0.016, '#ffffff', '#ffe9c9'), M.mul(M.ry((i / 8) * T), M.t(0, 0, 0.03), M.rx(-0.22)))); G.into(f, G.xf(G.sphere(1, (x, y) => MC.mix('#ff9f1c', '#ffd83a', soft(y + 0.4)), 12, 8), M.mul(M.t(0, 0.012, 0), M.s(0.056, 0.036, 0.056)))); return G.into(g, G.xf(f, M.mul(M.t(0, 0.53, 0), M.rx(-0.45)))); }
  function tulip() { const g = stem(0.42, '#3fae4f'); G.into(g, G.xf(blade(0.3, 0.05, 0.5, 0.8, '#2f9e4c', '#7fd64f'), M.t(0, 0, 0))); for (let i = 0; i < 6; i++) { const a = (i / 6) * T, o = i % 2; G.into(g, G.xf(G.sphere(1, (x, y) => MC.mix(o ? '#e8397f' : '#f2558f', '#ffa6c4', soft((y + 0.2) / 1.2)), 7, 5), M.mul(M.t(0, 0.5, 0), M.ry(a), M.t(0, 0, 0.042 - o * 0.008), M.rx(0.16), M.s(0.05, 0.098, 0.03)))); } return g; }
  function violet() { const g = stem(0.33, '#46b455'), f = G.empty(); for (let i = 0; i < 5; i++) G.into(f, G.xf(petal(0.062, 0.056, 0.02, '#a987ff', '#6d49d8'), M.mul(M.ry((i / 5) * T), M.t(0, 0, 0.018), M.rx(-0.3)))); G.into(f, G.xf(G.sphere(1, '#ffe15a', 10, 7), M.mul(M.t(0, 0.02, 0), M.s(0.034, 0.028, 0.034)))); return G.into(g, G.xf(f, M.mul(M.t(0, 0.34, 0), M.rx(-0.55)))); }
  function meadow(R, dark) {
    const plain = (g) => ({ p: g.p, n: g.n, c: g.c }), K = [tuft, daisy, tulip, violet].map((f) => R.crowd(plain(f()))), LOOK = { gloss: 0.15, shine: 20, rim: 0.35 }, LIFE = 3.1, c = dark ? 0.02 : 1;
    return {
      every: 0.23, life: LIFE, free() { for (const m of K) R.free(m); },
      draw(P, t) {
        for (const m of K) m.count = 0;
        for (const p of P) {
          const kind = p.n % 3 === 2 ? 1 + ((p.n / 3) | 0) % 3 : 0, slow = 1 - p.k, grow = 0.1 + 0.2 * slow, end = LIFE - 1.0 * p.k, q = (p.age - ((kind ? 0.07 : 0) + p.r[2] * 0.05) * (0.15 + 0.85 * slow)) / grow; if (q <= 0 || p.age >= end) continue; // the faster he is, the quicker it is up (right behind the wheel) and the sooner it goes
          const up = q >= 1 ? 1 : 1 - (1 - q) ** 3 + 0.28 * sin(min(1, q) * PI) * (1 - q * 0.4), left = end - p.age, s = up * (1.25 + 0.55 * p.r[0]) * (kind ? 1.12 : 1) * (0.72 + 0.28 * soft(left / 0.8)), a = left < 0.8 ? soft(left / 0.8) : 1; // springs up, stands, fades
          const side = (p.n % 2 ? 1 : -1) * (0.05 + 0.4 * p.r[1]), y = p.r[2] * T, lean = 0.09 * sin(t * 2.1 + p.n * 1.3); // sways a little
          K[kind].put(p.x + cos(p.h) * side, p.y - 0.015, p.z + sin(p.h) * side, s, sin(lean / 2) * cos(y / 2), sin(y / 2) * cos(lean / 2), -sin(lean / 2) * sin(y / 2), 0, c, c, c, min(a, 1), a > 0.7);
        }
        for (const m of K) if (m.count) R.draw(m, null, LOOK);
      },
    };
  }

  MC.TRAILS = [
    { id: 'plain', name: 'No trail' },
    { id: 'flames', name: 'Flames', gold: 'bedroom', make: flames, look: 1 },
    { id: 'meadow', name: 'Meadow', gold: 'girlsroom', make: meadow, look: 1 },
  ];

  // one trail behind one wheel
  MC.createTrail = function (R, id = 'plain', dark) {
    let q = null, on = null, P = [], last = null, way = 0, n = 0, heat = 0; const w = {};
    const self = {
      id: null, get points() { return P; },
      set(k) { q = MC.TRAILS.find((e) => e.id === k) || MC.TRAILS[0]; if (self.id === q.id) return; self.id = q.id; if (on && on.free) on.free(); on = q.make ? q.make(R, dark) : null; P = []; last = null; },
      clear() { P = []; last = null; heat = 0; },
      // st: where the wheel is; ground: it rolls on something; belt: the ground runs under a wheel that stays where it is (the Customize screen), at this speed
      step(st, dt, ground, belt = 0) {
        if (!on || !(dt > 0)) return; const s = sin(st.h), c = cos(st.h);
        for (const p of P) { p.age += dt; if (belt) { p.x -= s * belt * dt; p.z += c * belt * dt; } } while (P.length && P[0].age >= on.life) P.shift();
        const v = belt || abs(st.speed), k = clamp((v - 1.5) / 8, 0, 1), f = clamp((v - 9.2) / 1.6, 0, 1); heat += ((ground && v > 1.2 ? 1 : 0) - heat) * (1 - Math.exp(-dt * 9)); w.x = st.x; w.y = st.y; w.z = st.z; w.h = st.h; w.k = k; w.f = f; w.on = heat < 0.02 ? 0 : heat;
        if (!ground || v < 1.2) { last = null; return; } const b = st.speed < 0 && !belt ? -0.35 : 0.35, x = st.x - s * b, z = st.z + c * b; if (!last) { last = [x, st.y, z]; way = 0; return; }
        const d = belt ? belt * dt : hypot(x - last[0], z - last[2]); if (d > 3) { last = null; return; } const y0 = last[1], from = way, every = on.every * (R.q < 2 ? 1.6 : 1); /* thinner on weaker phones */ way += d; // put down again somewhere else: nothing in between
        for (let a = every - from; a <= d; a += every) { const g = d ? a / d : 1, o = belt ? d - a : 0; P.push({ x: belt ? x - s * o : last[0] + (x - last[0]) * g, y: y0 + (st.y - y0) * g, z: belt ? z + c * o : last[2] + (z - last[2]) * g, h: st.h, age: belt ? o / belt : (1 - g) * dt, k, f, n: n++, r: [Math.random(), Math.random(), Math.random()] }); way -= every; }
        last = [x, st.y, z]; if (P.length > 260) P.splice(0, P.length - 260);
      },
      draw(t, dt) { if (on) on.draw(P, t, dt, w); },
    };
    self.set(id); return self;
  };
})();
