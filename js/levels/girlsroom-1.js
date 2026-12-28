// Race 1: Skip to It. The first roll through her room: over the soft friends, round the music box, and through skipping ropes that turn over the road.
MC.level({
  id: 'girlsroom-1', theme: 'girlsroom', n: 1, level: 1, gold: 40, width: 7.5,
  name: 'Skip to It', blurb: 'Hop over the ropes, or roll under!',
  pts: [[-50, 24, 86], [-26, 24, 85], [0, 23.4, 80], [26, 22.6, 74], [43, 22.4, 58], [41, 22.4, 38], [24, 23, 27], [2, 23.4, 33], [-18, 24.4, 44], [-37, 25.4, 40], [-42, 25.4, 20], [-26, 25, 0], [0, 24, -8], [28, 23.4, -10], [54, 22.6, -4], [71, 22.4, 14], [73, 22.4, 38], [68, 22.4, 60]],
  gaps: [[104, 2.5], [226, 3], [320, 3]], steps: [[176, 0.5]],
  skin: { cover: 'quilt', edge: 'lace', wood: ['#fff0e2', '#fff0e2', '#fff0e2'], low: '#f0d8d0', trim: '#fffaf5', tile: ['#ffb8d0', '#fffaf5', '#a8e4d3', '#e3bfe6', '#ffd9e6'], party: ['#8fdcc6', '#fffaf5', '#c6efe2'], kerb: ['#ee79a6', '#ee79a6'], beam: '#f283ad', sign: '#c2557f', post: ['#fffaf5', '#fffaf5'], flags: ['#ffb3cf', '#8fdcc6', '#fffaf5', '#d9a3d6', '#f283ad'] },
  hazards: [
    { t: 'skip', s: 48, every: 3.2 },
    { t: 'hoop', s: 80, every: 5, speed: 6, side: 1 },
    { t: 'skip', s: 136, every: 1.6 }, 
    { t: 'locket', s: 194, every: 4.2, wide: 5.6, long: 10, r: 1.1, color: '#8fdcc6' },
    { t: 'skip', s: 254, every: [2.8, 1.4] }, { t: 'skip', s: 272, every: 1.3 },
    { t: 'hoop', s: 298, every: 4.2, speed: 7.2, side: -1 },
    { t: 'skip', s: 358, every: [2.6, 1.5] },
  ],
  decor(k) { for (const [s, d, w, c] of [[30, 7, 5, '#f283ad'], [118, -7.5, 5, '#8fdcc6'], [160, 7.5, 6, '#ffb3cf'], [210, -7.6, 5, '#d9a3d6'], [318, 7.6, 5, '#f283ad']]) { k.add('matte', k.P.bow({ w, color: c }).matte, k.at(s, d, 1.8, 0.2), 'FABRIC'); k.add('gloss', k.G.cyl(0.14, 0.14, 6, '#fffaf5', 8), k.at(s, d, -1.4), 'PLASTIC'); } },
});
