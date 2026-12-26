// Key race 10 (purple): Don't Drop the Pearl. He pushes a giant pearl along an open road; twice a hair dryer blows it on to a track of its own and he has to catch up with it (js/toys-girlsroom.js, 'pearl').
// His idea (1.8.1): "an obstacle course where youre trying to move the ball to the end ... it goes on its own path where u need to navigate through your own area to catch up to it. And if the ball falls off, then you start over."
MC.level({
  id: 'girlsroom-10', theme: 'girlsroom', n: 10, side: true, after: 5, key: 'purple', level: 5, width: 10, night: true, par: 90, fresh: 2, cheer: 'Safe and sound!',
  name: "Don't Drop the Pearl", blurb: 'Bring the giant pearl to its cushion!',
  how: { win: 'Bring the pearl to its cushion and the key is yours. If it falls off, you start over!', twist: 'Hair dryers blow it on to its own track. Take your way round and catch it before it rolls off!' }, cam: { back: 10.5, up: 9.2, want: 0.2 },
  pts: [[-94, 50, 66], [-72, 49.8, 72], [-48, 49.2, 72], [-24, 48.6, 64], [-2, 48, 60], [22, 47.6, 66], [46, 47, 74], [70, 46.4, 70], [84, 45.6, 52], [84, 45, 30], [74, 43, 10], [54, 41.2, -4], [32, 40, -12], [10, 38.6, -10], [-10, 37.4, -4], [-30, 36.8, 2], [-48, 36.4, 14], [-54, 36, 34], [-44, 35.4, 52], [-24, 34.9, 56], [-4, 34.2, 50], [18, 32, 46], [40, 30.2, 48], [60, 29.4, 40], [70, 29.4, 22]],
  widths: [[0, 12], [104, 12], [112, 7.4], [206, 7.4], [214, 12], [262, 12], [268, 9.4], [282, 9.4], [288, 12], [326, 12], [334, 7.4], [434, 7.4], [442, 12]], gaps: [[141, 12], [188, 5], [356, 9], [429, 4.5]],
  skin: { cover: 'night', edge: 'pearls', wood: ['#b98ad0', '#b98ad0', '#b98ad0'], low: '#8a5fa8', trim: '#fff2d0', tile: ['#c285cf', '#fffaf5', '#e6a3cf'], party: ['#8fdcc6', '#fffaf5', '#5fd0b4'], kerb: ['#8ff0d0', '#8ff0d0'], motif: '#ffe9b8', mark: '#ff8fc0', beam: '#c98be0', sign: '#8a3f78', post: ['#ffd6ea', '#ffd6ea'], flags: ['#8ff0d0', '#ffc2dc', '#fffaf5', '#d9a3d6', '#f283ad'] },
  hazards: [
    { t: 'pearl', s: 18, R: 2, wind: 0.62, rails: [[4, 44], [86, 104], [214, 258], [298, 326], [442, 464], [498, 541]], rides: [
      { s: 97, to: 220, v: 7.4, out: 4.5, via: [[98.5, 3.5, 4.5], [103, 9.5, 6], [114, 8.6, 3.5], [130, 8, 1.8], [146, 9, 4.5], [162, 8, 1.8], [178, 9, 4.5], [194, 8.4, 2.2], [207, 8.5, 5]] },
      { s: 321, to: 448, v: 7.4, out: 4, via: [[322.5, 3.5, 4.5], [327, 9.5, 6], [338, 8.6, 3.5], [354, 8, 1.8], [370, 9, 4.5], [386, 8, 1.8], [402, 9, 4.5], [418, 8, 1.8], [434, 8.5, 5]] }] },
    { t: 'dancer', s: 52, d: -3.4, wide: 1, every: 3.6, r: 1.4 }, { t: 'dancer', s: 65, d: 3.4, wide: 1, every: 3.6, r: 1.4 }, { t: 'dryer', s: 74, len: 12, push: 5, on: 1.9, off: 1.7 },
    // his own way, while the pearl rides over the room
    { t: 'dolldoor', bare: true, s: 113, need: 1, color: '#8fdcc6' }, { t: 'skip', s: 124, every: 1.8 }, { t: 'puff', s: 138, up: 15.5, fwd: 12 }, { t: 'hoop', s: 172, every: 3.4, speed: 9, side: 1 },
    { t: 'locket', s: 248, every: 3.8, wide: 5.4, long: 9, r: 1.1, color: '#f283ad' }, { t: 'dancer', s: 291, d: 3.4, wide: 1, every: 3.4, r: 1.4 }, { t: 'dolldoor', bare: true, s: 308, every: 5, open: 0.6, color: '#c98be0' },
    { t: 'dolldoor', bare: true, s: 334, need: 2, color: '#d9a3d6' }, { t: 'saucer', s: 360.5, r: 3.6, go: { d: 7 }, every: 5, wait: 0.36, color: '#ffc2dc' }, { t: 'skip', s: 384, every: 1.9 }, { t: 'hoop', s: 408, every: 3.2, speed: 9, side: -1 },
    { t: 'dancer', s: 470, d: 3.4, wide: 1.2, every: 3.2, r: 1.4 }, { t: 'dancer', s: 483, d: -3.4, wide: 1.2, every: 3.2, r: 1.4 }, { t: 'dryer', s: 488, len: 11, push: 5, on: 1.8, off: 1.6 }, { t: 'locket', s: 505, every: 3.4, wide: 5.4, long: 9, r: 1.1, color: '#ffc2dc' },
  ],
  bot: (sim, base) => MC.pearlPilot(sim, base), decor(k) { MC.pearlWay(k); },
});
