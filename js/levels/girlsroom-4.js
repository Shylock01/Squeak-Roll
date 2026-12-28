// Race 4: Dollhouse Dash. In at the first floor, out again, in at the ballroom, and up with a lift to the finish above the room.
MC.level({
  id: 'girlsroom-4', theme: 'girlsroom', n: 4, level: 3, gold: 50, par: 56, width: 6.4,
  name: 'Dollhouse Dash', blurb: 'In at the door, up with the lift!',
  pts: [[56, 21, 46], [46, 21, 32], [38, 21, 14], [24, 21, -8], [8, 21, -26], [-1.6, 21.2, -40], [-1.8, 21.2, -54], [-4.5, 21.2, -60.5], [-11, 21.2, -63.2], [-17.5, 21.2, -60.5], [-20.2, 21.4, -54], [-20, 22.6, -40], [-12, 26, -26], [4, 29.4, -20], [16, 32, -10], [12, 34, 6], [-4, 36, 6], [-15, 37.6, -10], [-20, 38.4, -34], [-20.2, 38.4, -54], [-17.5, 38.4, -60.5], [-11, 38.4, -63.2], [-4.5, 38.4, -60.5], [-1.8, 38.4, -54], [-1.6, 39, -40], [1, 40, -24], [2.6, 41, -10], [2.8, 41, -4], [2.8, 53, 3], [2, 53, 10], [-5, 54, 28], [-4, 55, 46], [10, 55.6, 62], [32, 56, 68], [54, 56, 60]],
  gaps: [[232, 3], [387, 8.5]], widths: [[98, 5.8], [158, 6.4], [280, 5.8], [354, 6.4]],
  skin: { cover: 'runner', edge: 'lace', wood: ['#fff0e2', '#fff0e2', '#fff0e2'], low: '#f0d8d0', trim: '#fffaf5', tile: ['#c2557f', '#fff0e2', '#ee8fb2', '#f6bccf'], party: ['#5fd0b4', '#fffaf5', '#8fdcc6', '#c6efe2'], kerb: ['#c2557f', '#c2557f'], mark: '#a83763', beam: '#c2557f', sign: '#c2557f', post: ['#fffaf5', '#fffaf5'], flags: ['#ffb3cf', '#8fdcc6', '#fffaf5', '#d9a3d6', '#f283ad'] },
  hazards: [
    { t: 'hoop', s: 30, every: 3.8, speed: 9, side: -1 }, { t: 'skip', s: 66, every: 1.8 },
    { t: 'dolldoor', s: 108, every: 4.2, open: 0.55, color: '#8fdcc6' },
    { t: 'dancer', s: 131, wide: 1.6, every: 3.6, r: 1.3 },
    { t: 'locket', s: 178, every: 3.4, wide: 4.8, long: 9, r: 1.1, color: '#f283ad' },
    { t: 'gift', s: 210, every: 3, down: 0.3, w: 3.2, d: 1.5, l: 3, color: '#fff0e2' }, { t: 'gift', s: 218, every: 3, down: 0.3, phase: 0.5, w: 3.2, d: -1.5, l: 3, color: '#ffb3cf' },
    { t: 'dolldoor', s: 290, every: 3.8, open: 0.52, color: '#d9a3d6' },
    { t: 'dancer', s: 319, wide: 1.6, every: 3.2, r: 1.3 },
    { t: 'plat', s: 391.25, len: 7.6, w: 5.8, y: 41, go: { y: 12.1 }, every: 7, wait: 0.24, color: '#8fdcc6' },
    { t: 'skip', s: 430, every: [2.4, 1.3] }, { t: 'dancer', s: 456, wide: 2, every: 3, r: 1.4 },
  ],
  decor(k) { k.prop('hatBox', { r: 3, h: 3.4 }, k.at(18, 8, -2)); k.prop('hatBox', { r: 2.6, h: 3, color: '#8fdcc6', bow: '#c2557f' }, k.at(150, -8, -2)); k.prop('perfume', { s: 0.8 }, k.at(284, 7.6, -2)); },
});
