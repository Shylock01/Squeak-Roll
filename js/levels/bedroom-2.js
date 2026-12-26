// Race 2: Car Park Crossing. A toy car park in the air: look left, look right, cross. Barriers, a school bus and cars that back out of their bays.
(() => {
  const PI = Math.PI;
  // a parking barrier: a striped boom that lifts and drops. A good jump clears it too.
  const barrier = (s, every = 5, open = 0.5, phase = 0) => (H, c) => {
    const a = c.at(s), W = a.halfW, up = (t) => { const p = H.frac(t / every + phase), e = 0.1; return p < open ? H.sm(H.cl(Math.min(p, open - p) / e, 0, 1)) : 0; };
    return { s0: s - 0.8, s1: s + 0.8, far: 150, wall: (_, d, y, t) => up(t) < 0.6 && y < a.y + 2,
      draw(R, t) { const { G, M } = MC, k = up(t), soon = H.frac(t / every + phase) > open * 0.72, look = { gloss: 0.5, shine: 45, rim: 0.35 };
        R.draw(H.model(R, 'barrier-post', () => { const g = G.xf(G.rbox(1.2, 2.3, 1.2, 0.2, '#ffd23f'), M.t(0, 1.1, 0)); G.into(g, G.xf(G.box(1.34, 0.4, 1.34, '#3b4262'), M.t(0, 0.2, 0))); G.into(g, G.xf(G.cyl(0.42, 0.42, 1.5, '#3b4262', 18), M.mul(M.t(0, 1.5, 0), M.rx(PI / 2)))); return g; }), H.at(s, -W - 0.75), look);
        R.draw(H.model(R, 'boom' + W, () => { const g = G.empty(), n = 7, L = W * 2 + 0.7; for (let i = 0; i < n; i++) G.into(g, G.xf(G.box(L / n, 0.44, 0.26, i % 2 ? '#ffffff' : '#ff4f5e'), M.t(0.4 + ((i + 0.5) * L) / n, 0, 0))); G.into(g, G.xf(G.box(1.1, 0.7, 0.5, '#3b4262'), M.t(-0.7, 0, 0))); G.into(g, G.xf(G.cyl(0.62, 0.62, 0.1, '#ff4f5e', 24), M.mul(M.t(L / 2 + 0.4, 0, 0.18), M.rx(PI / 2)))); G.into(g, G.xf(G.box(0.8, 0.22, 0.05, '#ffffff'), M.t(L / 2 + 0.4, 0, 0.26))); return g; }), M.mul(H.at(s, -W - 0.75, 1.5), M.rz(k * 1.35)), look);
        const p = c.at(s, W + 0.9); R.draw(H.model(R, 'barrier-rest', () => G.merge(G.xf(G.cyl(0.16, 0.22, 1.3, '#3b4262', 12), M.t(0, 0.65, 0)), G.xf(G.box(0.5, 0.2, 0.7, '#ffd23f'), M.t(0, 1.3, 0)))), H.at(s, W + 0.9), look);
        const q = c.at(s, -W - 0.75), C = k > 0.6 && !soon ? '#5dff9a' : k > 0.6 ? '#ffc23f' : '#ff4a3c'; R.sprite(q.x, a.y + 2.7, q.z, 1.2, C, 0.85, 0); R.light(q.x, a.y + 2.7, q.z, 8, C, 1); } };
  };
  // a car that backs out of its bay over half the road, thinks about it, and goes back in
  const backer = (s, side, color, every = 5, phase = 0) => (H, c) => {
    const a = c.at(s), W = a.halfW, z = 1.35, far = W + 2.7, out = W * 0.32;
    const k = (t) => { const p = H.frac(t / every + phase); return p < 0.45 ? 0 : p < 0.63 ? H.sm((p - 0.45) / 0.18) : p < 0.76 ? 1 : H.sm(1 - (p - 0.76) / 0.24); };
    return { s0: s - 3, s1: s + 3, hit(q, t) { const p = c.at(s, side * H.lerp(far, out, k(t))); return H.near.box(q, p.x, a.y + 0.6 * z, p.z, 1.35 * z, 0.55 * z, 0.75 * z, a.h) && H.across(s, -side * 0.8); },
      draw(R, t) { const { G, M } = MC, look = { gloss: 0.55, shine: 50, rim: 0.4 }, p = H.frac(t / every + phase), d = side * H.lerp(far, out, k(t)), tilt = p > 0.3 && p < 0.45 ? 0.025 * Math.sin(t * 45) : 0;
        R.draw(H.model(R, 'bay', () => { const g = G.xf(G.box(5.4, 0.7, 4, '#5b6c9c'), M.t(0, -0.36, 0)); for (const x of [-1.75, 1.75]) G.into(g, G.xf(G.box(5, 0.05, 0.2, '#ffffff'), M.t(0, 0.01, x))); G.into(g, G.xf(G.box(0.4, 0.4, 2.6, '#ffd23f'), M.t(2.3, 0.2, 0))); return g; }), M.mul(H.at(s, side * (W + 3.1)), side > 0 ? M.ry(0) : M.ry(PI)), H.look);
        R.draw(H.model(R, 'car' + color, () => MC.toyCar(color)), M.mul(H.at(s, d, 0.02), M.ry(side > 0 ? -PI / 2 : PI / 2), M.rz(tilt), M.s(z)), look);
        if (p > 0.3 && p < 0.76 && H.frac(t * 3.2) < 0.6) for (const e of [-0.6, 0.6]) { const q = c.at(s + e, d - side * 1.9); R.sprite(q.x, a.y + 0.85, q.z, 0.8, p < 0.45 ? '#ffb13c' : '#ff4a3c', 0.9, 0); } } };
  };
  // the school bus: a toy car crossing with a big body
  const bus = (o) => (H, c) => { const h = Object.create(H); h.model = (r, key, make) => (key === 'car#ffc21f' ? H.model(r, 'bus', busBody) : H.model(r, key, make)); return { ...MC.HAZARDS.cars(h, { ...o, size: 1.75, color: '#ffc21f' }, c) }; };
  const busBody = () => { const { G, M } = MC, g = G.empty(), b = (w, h, d, r, k, x, y, z) => G.into(g, G.xf(G.rbox(w, h, d, r, k, 3), M.t(x, y, z)));
    b(1.44, 1.1, 2.5, 0.2, '#ffc21f', 0, 0.95, 0.1); b(1.4, 0.5, 0.7, 0.16, '#ffb000', 0, 0.62, -1.15); b(1.5, 0.12, 2.5, 0.04, '#3b2f63', 0, 0.72, 0.1); b(1.2, 0.12, 2.1, 0.05, '#ffffff', 0, 1.53, 0.1);
    for (const x of [-0.72, 0.72]) { for (let i = 0; i < 4; i++) b(0.08, 0.4, 0.42, 0.03, '#bfeaff', x, 1.12, -0.75 + i * 0.55); for (const z of [-0.85, 0.85]) { G.into(g, G.xf(G.cyl(0.36, 0.36, 0.3, '#2b2340', 18), M.mul(M.t(x, 0.36, z), M.rz(PI / 2)))); G.into(g, G.xf(G.cyl(0.18, 0.18, 0.34, '#ffffff', 12), M.mul(M.t(x, 0.36, z), M.rz(PI / 2)))); } }
    b(1.2, 0.45, 0.08, 0.03, '#bfeaff', 0, 1.15, -1.16); for (const x of [-0.45, 0.45]) { G.into(g, G.xf(G.sphere(0.13, '#fff6b0', 10, 8), M.t(x, 0.65, -1.5))); G.into(g, G.xf(G.sphere(0.09, '#ff4a3c', 10, 8), M.t(x, 1.56, -0.95))); } return g; };

  const CROSS = [32, 74, 113, 120, 188, 230, 286, 293.5, 301];
  MC.level({
    id: 'bedroom-2', theme: 'bedroom', n: 2, level: 2, width: 7,
    name: 'Car Park Crossing', blurb: 'Look left, look right, roll!',
    pts: [[-2, 13, 69], [-30, 13, 69], [-58, 14, 64], [-71, 15, 47], [-54, 16, 33], [-27, 17, 35], [-7, 18, 22], [-13, 20, 2], [-37, 21.5, -3], [-60, 20, 3], [-76, 19, -9], [-69, 18, -29], [-46, 17, -37], [-20, 17, -31], [4, 19, -38], [28, 19, -40]],
    gaps: [[56, 2.5], [208, 3.5], [262, 4]], steps: [[134, 0.6], [272, 0.6]], widths: [[172, 8], [200, 7]],
    skin: { tile: ['#8d9ac0', '#7c89b2'], party: ['#ffd23f', '#fff6dc'], kerb: ['#ffd23f', '#4a5480'], beam: '#4a5480', sign: '#3a8dff', post: ['#ffffff', '#ff4f5e'], flags: ['#ff4f5e', '#ffd23f', '#3a8dff', '#fff4dc', '#ffffff'] },
    hazards: [
      { t: 'cars', s: 32, every: 4.6, speed: 11, side: 1, color: ['#ff4f5e', '#fff4dc'], track: '#3a8dff' },
      { t: 'cars', s: 74, every: 5, speed: 12, side: -1, count: 2, space: 0.75, color: ['#3a8dff', '#8fd8f8'], track: '#ff7a3c' }, // one after another
      barrier(97, 5, 0.5, 0.2),
      { t: 'cars', s: 113, every: 4.4, speed: 12, side: 1, color: ['#fff4dc', '#ff4f5e'], track: '#8fd8f8' }, // there and back: two lanes
      { t: 'cars', s: 120, every: 4.4, speed: 12, side: -1, first: 1.1, color: ['#ffd23f', '#2f6fd0'], track: '#fff4dc' },
      backer(150, 1, '#ff4f5e', 5.2, 0), backer(158.5, -1, '#fff4dc', 5.2, 0.5),
      bus({ s: 188, every: 5.2, speed: 8.5, side: 1, track: '#ffb000' }),
      { t: 'cars', s: 230, every: 3.4, speed: 19, side: -1, color: ['#2f6fd0', '#ff4f5e'], track: '#4a5480' }, // the quick one
      barrier(248, 4.4, 0.48, 0.6),
      { t: 'cars', s: 286, every: 4.8, speed: 12, side: 1, color: ['#ff4f5e', '#3a8dff'], track: '#3a8dff' }, // rush hour: three lanes
      { t: 'cars', s: 293.5, every: 4.8, speed: 12, side: -1, first: 1, count: 2, space: 0.7, color: ['#ffd23f', '#fff4dc'], track: '#ff7a3c' },
      { t: 'cars', s: 301, every: 4.8, speed: 14, side: 1, first: 2.2, color: ['#8fd8f8', '#2f6fd0'], track: '#fff4dc' },
      backer(326, -1, '#5ad1ff', 5, 0.3),
    ],
    decor(k) {
      const { G, M } = k, c = k.course;
      for (let s = 14; s < c.finishS - 4; s += 3.2) if (c.isSolid(s - 1.2) && c.isSolid(s + 1.2) && !CROSS.some((q) => Math.abs(q - s) < 5.6)) k.add('matte', G.box(0.26, 0.05, 1.5, '#ffffff'), k.at(s, 0, 0.035));
      for (const s of CROSS) if (!CROSS.some((q) => q < s && s - q < 8)) for (let d = -2.7; d < 3; d += 0.9) k.add('matte', G.box(0.5, 0.05, 1.7, '#ffffff'), k.at(s - 4.4, d, 0.035)); // zebra stripes: wait here
      const cone = () => { const g = G.xf(G.box(1.1, 0.14, 1.1, '#ff7a2c'), M.t(0, 0.07, 0)); G.into(g, G.lathe([[0, 1.7], [0.12, 1.68], [0.24, 1.15], [0.36, 0.7], [0.48, 0.14]], (x, y) => MC.col(y > 0.62 && y < 1.2 ? '#ffffff' : '#ff7a2c'), 20)); return g; };
      const sign = (s, d) => { k.add('gloss', G.cyl(0.14, 0.14, 9, '#e8eefc', 10), k.at(s, d, -0.2)); const at = (x, y, z) => M.mul(k.at(s, d, 5.6), M.t(x, y, z)); k.add('gloss', G.rbox(3.2, 3.4, 0.4, 0.18, '#2f7dff'), at(0, 0, 0)); for (const [w, h, x, y] of [[0.5, 2.3, -0.6, 0], [1.5, 0.45, -0.1, 0.95], [1.5, 0.45, -0.1, -0.05], [0.45, 1.2, 0.55, 0.45]]) k.add('gloss', G.box(w, h, 0.14, '#ffffff'), at(x, y, 0.24)); };
      // parked cars in their bays, cones and signs
      const bay = (s, side, C) => { const W = c.halfW(s); k.add('gloss', G.box(4.6, 0.7, 3.8, '#5b6c9c'), k.at(s, side * (W + 2.7), -0.36)); for (const z of [-1.7, 1.7]) k.add('matte', G.box(4.2, 0.05, 0.2, '#ffffff'), M.mul(k.at(s, side * (W + 2.7), 0.01), M.t(0, 0, z))); if (C) k.add('gloss', MC.toyCar(C), M.mul(k.at(s, side * (W + 2.8), 0.02), M.ry(side * PI / 2), M.s(1.35))); };
      const set = [[14, 1, '#f2483c'], [18.2, 1, '#fff4dc'], [22.4, 1, null], [16, -1, '#5ad1ff'], [20.2, -1, '#ffd23f'], [138, 1, '#2f6fd0'], [145.5, -1, '#f2483c'], [206, -1, null], [212.5, 1, '#8fd8f8'], [274, 1, '#f2483c'], [321.8, -1, null], [330.2, -1, '#ffd23f']]; for (const q of set) bay(...q);
      for (const [s, d] of [[10, 4.8], [115, -4.6], [118, -4.6], [121, -4.6], [214, 4.6], [217, 4.6], [252, -4.6], [255, -4.6]]) { k.add('gloss', G.box(2, 0.4, 2, '#4a5480'), k.at(s, d, -0.2)); k.add('gloss', cone(), k.at(s, d, 0)); }
      sign(26, -5.6); sign(142, 5.6); sign(278, -5.6);
    },
  });
})();
