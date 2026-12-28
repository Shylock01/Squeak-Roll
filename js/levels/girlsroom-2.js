// Race 2: Tea Time. Along the tea garden and up between the slides: saucers sail over the gaps, teapots pour across the road.
MC.level({
  id: 'girlsroom-2', theme: 'girlsroom', n: 2, level: 2, gold: 45, par: 50, width: 7,
  name: 'Tea Time', blurb: 'Hop on a saucer, and mind the hot tea!',
  pts: [[64, 28, 84], [40, 29, 84], [14, 30, 80], [-12, 31, 82], [-38, 32, 84], [-64, 33, 80], [-84, 34, 66], [-90, 34.6, 46], [-85, 34.6, 24], [-83, 34.6, 0], [-83, 34.6, -20], [-83, 34.6, -33], [-79.4, 34.2, -41.6], [-71.6, 33.4, -45.4], [-64, 32.6, -41.6], [-60.6, 31.8, -33], [-60.6, 30.4, -14], [-56, 29.6, 8], [-42, 29, 24], [-22, 28.4, 30], [0, 28, 40], [22, 28, 50], [44, 28, 44]],
  gaps: [[64, 9], [160, 9], [193, 3.5], [262, 9], [320, 5], [374, 6.5]], widths: [[196, 7.4], [240, 7]],
  skin: { cover: 'cloth', edge: 'lace', wood: ['#fff0e2', '#fff0e2', '#fff0e2'], low: '#f0d8d0', trim: '#fffaf5', tile: ['#7fd4bf', '#fffaf5'], party: ['#ffb8d0', '#fffaf5'], kerb: ['#5fd0b4', '#5fd0b4'], mark: '#e0588a', beam: '#5fd0b4', sign: '#c2557f', post: ['#fffaf5', '#fffaf5'], flags: ['#ffb3cf', '#8fdcc6', '#fffaf5', '#d9a3d6', '#f283ad'] },
  hazards: [
    { t: 'pour', s: 40, d: 1.6, on: 1.5, off: 2.4, side: 1 },
    { t: 'saucer', s: 68.5, r: 4, go: { d: -8 }, every: 6.4, wait: 0.34 },
    { t: 'pour', s: 104, d: -1.5, on: 1.6, off: 2, side: -1, color: '#8fdcc6' }, { t: 'pour', s: 116, d: 1.5, on: 1.6, off: 2, phase: 0.5, side: 1 },
    { t: 'sugar', s: 138, every: 3.4, down: 0.3, w: 3.4, d: -1.6, l: 3 },
    { t: 'saucer', s: 164.5, r: 4, go: { d: 8 }, every: 6, wait: 0.34, color: '#8fdcc6' },
    { t: 'macarons', s: 194.75, len: 3.5, from: 232, every: 3.2, speed: 6, r: 1, lanes: [-2.05, 2.05] },
    { t: 'saucer', s: 266.5, r: 4, go: { d: -8 }, every: 5.4, wait: 0.34, color: '#d9a3d6' },
    { t: 'pour', s: 292, d: 0, on: 1.7, off: 1.9, side: -1 },
    { t: 'sugar', s: 343, every: 2.8, down: 0.3, w: 3.4, d: -1.6, l: 3 }, { t: 'sugar', s: 353, every: 2.8, down: 0.3, phase: 0.5, w: 3.4, d: 1.6, l: 3 },
    { t: 'pour', s: 397, d: -1.4, on: 1.4, off: 1.6, side: -1, color: '#d9a3d6' }, { t: 'pour', s: 407, d: 1.4, on: 1.4, off: 1.6, phase: 0.5, side: 1 },
  ],
  bot(sim, base) { const st = sim.st, q = sim.haz.things.find((q) => q.plat && st.s < q.spec.s + 5 && st.s > q.spec.s - 24); if (!q || st.phase !== 'ride') { base(); if (sim.haz) MC.lookout(sim); return; } const S = q.spec.s, in0 = S - 4.6, out = S + 4.6; let ok = true; for (let u = 0; u < (out + 1 - st.s) / 6; u += 0.1) if (Math.abs(q.where(sim.haz.t + u).d) > 1 && st.s + u * 6 > in0 - 1) ok = false; if (ok || st.s > in0 - 1) MC.steer(sim, out + 5, 0, 8); else MC.steer(sim, in0 - 2.6, 0, 8, true); },
  decor(k) { const cup = (s, d, c, r = 2.6) => k.prop('teacup', { r, h: r * 1.1, color: c }, k.at(s, d, -1.4, s)); cup(22, 8, '#ffb3cf'); cup(88, -8.2, '#8fdcc6'); cup(150, 8.2, '#d9a3d6'); cup(212, -7.6, '#ffb3cf'); cup(306, 8, '#8fdcc6'); for (const [s, d] of [[54, -7], [128, 7.4], [182, -7.2], [280, 7]]) for (let i = 0; i < 3; i++) k.add('matte', k.G.box(1.5, 1.5, 1.5, '#fffaf5', 0.25), k.at(s + i * 1.1, d + (i % 2) * 1.2, -0.7 + (i === 2 ? 1.5 : 0), i * 0.5)); },
});
