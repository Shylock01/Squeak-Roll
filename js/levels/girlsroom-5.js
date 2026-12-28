// Race 5: Carousel Canter. Unicorns travel round the music box on their platforms: step on, ride round the bend, step off.
MC.level({
  id: 'girlsroom-5', theme: 'girlsroom', n: 5, level: 4, gold: 47, par: 50, width: 6.4,
  name: 'Carousel Canter', blurb: 'Ride a unicorn round the bend!',
  pts: [[56, 30, 82], [30, 30, 86], [2, 29.6, 82], [-24, 29, 70], [-38, 28.6, 48], [-34, 28.4, 26], [-25, 28.4, 6], [-12, 28.4, -10], [8, 28.4, -15], [26, 28.6, -6], [35, 29, 14], [44, 29.4, 34], [60, 30, 46], [80, 30.6, 42], [89, 31, 24], [84, 31, 4], [68, 31.6, -8], [48, 32.4, -10], [30, 33, -18], [12, 33.6, -32], [-10, 34, -36], [-24, 34, -22]],
  gaps: [[122, 34], [236, 26], [374, 5.5]], steps: [[196, 0.6]],
  skin: { cover: 'stripes', edge: 'pearls', wood: ['#fff0e2', '#fff0e2', '#fff0e2'], low: '#f0d8d0', trim: '#fffaf5', tile: ['#ffc2d6', '#fffaf5', '#f283ad'], party: ['#8fdcc6', '#fffaf5', '#5fd0b4'], kerb: ['#f283ad', '#f283ad'], beam: '#f283ad', sign: '#c2557f', post: ['#fffaf5', '#fffaf5'], flags: ['#ffb3cf', '#8fdcc6', '#fffaf5', '#d9a3d6', '#f283ad'] },
  hazards: [
    { t: 'skip', s: 40, every: 1.5 },
    { t: 'dancer', s: 62, wide: 2, every: 3, r: 1.5 },
    { t: 'hoop', s: 88, every: 3.2, speed: 10, side: 1 }, { t: 'hoop', s: 98, every: 3.2, speed: 10, side: -1, first: 1.6 },
    { t: 'ponies', s: 122, len: 34, n: 4, speed: 7, r: 2.9, bob: 0.5 },
    { t: 'wand', s: 176, arms: 2, len: 3.6, speed: 1.1, color: '#ee79a6' },
    { t: 'locket', s: 208, every: 2.9, wide: 4.8, long: 9, r: 1.15, color: '#d9a3d6' },
    { t: 'ponies', s: 236, len: 26, n: 3, speed: 8, r: 2.6, bob: 0.9 },
    { t: 'dancer', s: 282, wide: 2, every: 2.7, r: 1.5 }, { t: 'skip', s: 298, every: [2.3, 1.2] },
    { t: 'hoop', s: 326, every: 3.6, speed: 8, side: 1 }, { t: 'locket', s: 350, every: 3, wide: 4.8, long: 9, r: 1.1, color: '#8fdcc6' }, { t: 'wand', s: 402, arms: 2, len: 3.6, speed: -1.2, color: '#c98be0' }, { t: 'dancer', s: 428, wide: 2, every: 2.8, r: 1.5 },
  ],
  bot(sim, base) { const st = sim.st, q = sim.haz.things.find((q) => q.ponies && st.s < q.s1 - 1 && st.s > q.s0 - 22); if (!q || st.phase !== 'ride' || st.s < q.spec.s - 24) { base(); MC.lookout(sim); return; } const S = q.spec.s, L = q.spec.len, t = sim.haz.t; let on = -1; for (let i = 0; i < q.n; i++) { const p = q.where(t, i); if (Math.abs(p.s - st.s) < q.rad + 0.4 && Math.abs(p.y - st.y) < 0.6) on = i; } if (st.s > S && on >= 0) { const p = q.where(t, on); if (p.s > S + L - q.rad - 0.6) MC.steer(sim, S + L + 6, 0, 8); else MC.steer(sim, p.s, 0, 3, true); return; } if (st.s > S - 0.2) { MC.steer(sim, st.s + 4, 0, 7); return; } let go = false; const v = Math.max(3, st.speed), eta = (S + 0.8 - st.s) / 5.5; for (let i = 0; i < q.n; i++) { const p = q.where(t + eta, i); if (p.s > S - 0.6 && p.s < S + 1.6) go = true; } void v; if (go) MC.steer(sim, S + 4, 0, 7); else MC.steer(sim, S - 2.4, 0, 7, true); },
  decor(k) { for (const [s, d, c] of [[24, 7.4, '#ffb3cf'], [74, -7.4, '#8fdcc6'], [168, 7.6, '#d9a3d6'], [224, -7.2, '#f283ad'], [306, 7.2, '#8fdcc6']]) { k.add('gloss', k.G.cyl(0.2, 0.2, 9, '#fffaf5', 10), k.at(s, d, 0), 'PLASTIC'); k.add('gloss', k.G.heart(1.7, 0.7, c), k.at(s, d, 5.6), 'PLASTIC'); } },
});
