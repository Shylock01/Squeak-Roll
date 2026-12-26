// Race 1: Morning Roll. An easy first roll: out over the floor, round the toys at the far end and back past the books.
MC.level({
  id: 'bedroom-1', theme: 'bedroom', n: 1, level: 1, width: 7.5,
  name: 'Morning Roll', blurb: 'Rise and shine! Mind the first toy car.',
  pts: [[-10, 20, 64], [-10, 20, 40], [-13, 18, 10], [-4, 17, -20], [14, 17, -40], [36, 18, -36], [42, 20, -14], [28, 20, 4], [25, 19, 26], [32, 18, 46], [26, 17.5, 59], [13, 17, 63], [2, 16.3, 52], [4, 15, 24], [8, 15, -4]],
  gaps: [[92, 2.5], [214, 3]], steps: [[150, 0.5]], widths: [[118, 9], [160, 7.5]],
  skin: { tile: ['#ffd76a', '#fff6dc'], party: ['#ff9ac2', '#fff0f6'], kerb: ['#f2483c', '#ffffff'], beam: '#f2483c', sign: '#f2483c', post: ['#f2483c', '#ffffff'] },
  hazards: [
    { t: 'cars', s: 62, len: 12.5, every: 5, speed: 13, side: 1, color: ['#ff4f5e', '#3a8dff'] },
    { t: 'swing', s: 132, every: 4.4, wide: 6, long: 10, r: 1.1, look: 'yoyo', color: '#3a8dff' },
    { t: 'cars', s: 188, len: 13, every: 4.4, speed: 14, side: -1, color: ['#3ddc97', '#ffd23f'] },
    { t: "stomp", s: 272, every: 3.6, down: 0.3, w: 4, d: -2, l: 3, look: 'book', color: '#7a5cff' },
  ],
  decor(k) { // sunbeam sparkles: a few big stickers and flags beside the road
    for (const [s, d, c] of [[30, 7, '#ff9ac2'], [76, -7.5, '#7ec8ff'], [118, 8, '#ffd23f'], [172, -8, '#8be36b'], [226, 7.5, '#ff8a3c']]) { k.add('gloss', k.G.box(3, 3, 3, c), k.at(s, d, -1.4, 0.4), 'WOODPAINT'); }
  },
});
