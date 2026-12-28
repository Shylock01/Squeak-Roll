// Race 4: Dollhouse Dash. In at the first floor, out again, in at the ballroom, and up with a lift to the finish above the room.
MC.level({
  id: 'girlsroom-4', theme: 'girlsroom', n: 4, level: 3, gold: 45, par: 56, width: 6.4,
  name: 'Dollhouse Dash', blurb: 'In at the door, up with the lift!',
  pts: [[56, 21, 46], [46, 21, 32], [38, 21, 14], [24, 21, -8], [10, 21, -25.5], [3.4, 21.2, -37], [1.9, 21.2, -45], [1.6, 21.2, -52.6], [0.1, 21.2, -58.2], [-4, 21.3, -62.3], [-9.6, 21.3, -63.8], [-15.2, 21.3, -62.3], [-19.3, 21.4, -58.2], [-20.8, 21.4, -52.6], [-20.7, 22.1, -43.5], [-18.6, 23.8, -33.5], [-11.5, 26.4, -24.5], [-1, 28.6, -20.6], [9.5, 30.6, -17.3], [16.6, 32, -9.5], [17.4, 33.4, 0.5], [11.2, 34.6, 8.2], [1.5, 35.6, 9.8], [-7.6, 36.5, 5], [-13.6, 37.4, -5], [-17.6, 38, -18], [-19.8, 38.3, -32], [-20.8, 38.4, -43.5], [-20.8, 38.4, -52.6], [-19.3, 38.4, -58.2], [-15.2, 38.4, -62.3], [-9.6, 38.4, -63.8], [-4, 38.4, -62.3], [0.1, 38.4, -58.2], [1.6, 38.4, -52.6], [1.8, 38.7, -44.5], [1.3, 39.4, -34], [1.6, 40.2, -22], [2.6, 41, -10], [2.8, 41, -4], [2.8, 53, 3], [2, 53, 10], [-5, 54, 28], [-4, 55, 46], [10, 55.6, 62], [32, 56, 68], [54, 56, 60]],
  gaps: [[237, 3], [397.5, 8.5]], widths: [[98, 5.8], [159.5, 6.4], [287, 5.8], [366, 6.4]],
  skin: { cover: 'runner', edge: 'lace', wood: ['#fff0e2', '#fff0e2', '#fff0e2'], low: '#f0d8d0', trim: '#fffaf5', tile: ['#c2557f', '#fff0e2', '#ee8fb2', '#f6bccf'], party: ['#5fd0b4', '#fffaf5', '#8fdcc6', '#c6efe2'], kerb: ['#c2557f', '#c2557f'], mark: '#a83763', beam: '#c2557f', sign: '#c2557f', post: ['#fffaf5', '#fffaf5'], flags: ['#ffb3cf', '#8fdcc6', '#fffaf5', '#d9a3d6', '#f283ad'] },
  hazards: [
    { t: 'hoop', s: 30, every: 3.8, speed: 9, side: -1 }, { t: 'skip', s: 66, every: 1.8 },
    { t: 'dolldoor', s: 108, every: 4.2, open: 0.55, color: '#8fdcc6' },
    { t: 'dancer', s: 132.5, wide: 1.6, every: 3.6, r: 1.3 },
    { t: 'locket', s: 180, every: 3.4, phase: 0.125, wide: 4.8, long: 9, r: 1.1, color: '#f283ad' },
    { t: 'gift', s: 213, every: 3, down: 0.3, w: 3.2, d: 1.5, l: 3, color: '#fff0e2' }, { t: 'gift', s: 221, every: 3, down: 0.3, phase: 0.5, w: 3.2, d: -1.5, l: 3, color: '#ffb3cf' },
    { t: 'dolldoor', s: 297, every: 3.8, open: 0.52, color: '#d9a3d6' },
    { t: 'dancer', s: 326.5, wide: 1.6, every: 3.2, r: 1.3 },
    { t: 'plat', s: 401.75, len: 7.6, w: 5.8, y: 41, go: { y: 12.1 }, every: 7, wait: 0.24, color: '#8fdcc6' },
    { t: 'skip', s: 440.5, every: [2.4, 1.3] }, { t: 'dancer', s: 466.5, wide: 2, every: 3, r: 1.4 },
  ],
  decor(k) { k.prop('hatBox', { r: 3, h: 3.4 }, k.at(18, 8, -2)); k.prop('hatBox', { r: 2.6, h: 3, color: '#8fdcc6', bow: '#c2557f' }, k.at(151.5, -8, -2)); k.prop('perfume', { s: 0.8 }, k.at(291, 7.6, -2)); },
});
