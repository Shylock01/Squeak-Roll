// Race 6: Midnight Ball. Night has fallen: along the star road past the moon cloud, high over the room, with everything the day has taught him.
MC.level({
  id: 'girlsroom-6', theme: 'girlsroom', n: 6, level: 5, gold: 60, par: 78, width: 6.6, night: true,
  name: 'Midnight Ball', blurb: 'The stars are out. Everybody is dancing!',
  pts: [[94, 32, 84], [96, 32, 62], [92, 33, 40], [78, 38.6, 32.6], [62, 43.4, 34.4], [46, 44.4, 39], [30, 44.8, 42], [8, 50, 38], [-14, 54, 30], [-26, 53, 12], [-26, 51.6, -10], [-14, 50, -28], [6, 48.4, -34], [22, 47, -26], [38, 45, -16], [58, 43, -14], [74, 40, -2], [76, 36.6, 14], [63, 34, 24], [45, 33.4, 21], [28, 33.2, 7], [10, 33, -4], [-14, 33, -2], [-33, 33, 12], [-41, 32.6, 32], [-36, 32.2, 54], [-18, 32, 70], [6, 31.6, 74], [30, 31, 72], [54, 30.6, 74]],
  gaps: [[94, 9], [168, 26], [262, 13], [366, 9], [486, 6]], steps: [[318, -0.6]], widths: [[0, 6.6], [116, 6.6], [124, 8.6], [136, 8.6], [144, 6.6], [416, 6.6], [424, 8.6], [438, 8.6], [446, 6.6]],
  skin: { cover: 'night', edge: 'pearls', wood: ['#b98ad0', '#b98ad0', '#b98ad0'], low: '#8a5fa8', trim: '#fff2d0', tile: ['#a578cc', '#ffd6ea', '#d9a3e6'], party: ['#8fdcc6', '#fffaf5', '#5fd0b4'], kerb: ['#ffc2dc', '#ffc2dc'], motif: '#ffe9b8', mark: '#ff8fc0', beam: '#c98be0', sign: '#8a3f78', post: ['#ffd6ea', '#ffd6ea'], flags: ['#8ff0d0', '#ffc2dc', '#fffaf5', '#d9a3d6', '#f283ad'] },
  hazards: [
    { t: 'skip', s: 34, every: 1.5 }, { t: 'pour', s: 58, d: 0, on: 1.5, off: 1.7, side: 1 },
    { t: 'saucer', s: 98.5, r: 4, go: { d: 8 }, every: 5, wait: 0.34, color: '#8fdcc6' },
    { t: 'dancer', s: 128, wide: 1.9, every: 2.7, r: 1.5 }, { t: 'hoop', s: 148, every: 3, speed: 10, side: 1 },
    { t: 'ponies', s: 168, len: 26, n: 3, speed: 8, r: 2.6, bob: 0.6 },
    { t: 'dryer', s: 224, len: 13, push: 4.6, on: 1.8, off: 1.3 }, { t: 'puff', s: 259, up: 16, fwd: 12.5 },
    { t: 'skip', s: 296, every: [2.4, 1.3] }, { t: 'skip', s: 312, every: 1.3 },
    { t: 'wand', s: 340, arms: 2, len: 3.5, speed: -1.2, color: '#c98be0' },
    { t: 'saucer', s: 370.5, r: 4, go: { d: -8 }, every: 4.8, wait: 0.34 },
    { t: 'pour', s: 396, d: -1.3, on: 1.5, off: 1.6, side: -1 }, { t: 'pour', s: 406, d: 1.3, on: 1.5, off: 1.6, phase: 0.5, side: 1, color: '#8fdcc6' },
    { t: 'dancer', s: 428, wide: 1.6, every: 2.5, r: 1.5 },
    { t: 'dryer', s: 460, len: 13, push: -5, on: 1.8, off: 1.3, color: '#8fdcc6' }, { t: 'hoop', s: 510, every: 3.2, speed: 9, side: -1 }, { t: 'skip', s: 532, every: [2.2, 1.2] }, { t: 'locket', s: 556, every: 3, wide: 4.6, long: 9, r: 1.1, color: '#ffc2dc' },
  ],
  bot(sim, base) { const st = sim.st; if (st.phase === 'ride' && st.s > 238 && st.s < 261) return MC.steer(sim, 266, 0, 9); const f = (id) => MC.maps.find((m) => m.id === id).bot, q = sim.haz.things.find((q) => q.plat && st.s < q.s1 + 1 && st.s > q.s0 - 22); if (!q || st.phase !== 'ride') { base(); MC.lookout(sim); return; } return f(q.ponies ? 'girlsroom-5' : 'girlsroom-2')(sim, base); },
  decor(k) { const { G, M } = k; for (let s = 16; s < k.course.length - 6; s += 13) for (const d of [-1, 1]) { const w = k.course.halfW(s) + 1.5; if (!k.course.isSolid(s)) continue; k.add('gloss', G.extrude(G.star(0.62, 0.34), 0.3, [1, 0.93, 0.72, 0.85]), k.at(s, d * w, 0.7, s), 'PLASTIC'); if (d > 0) { const p = k.course.at(s, 0); k.light(p.x, p.y + 1.6, p.z, 15, '#ffdcc8', 1.1); } } void M; },
});
