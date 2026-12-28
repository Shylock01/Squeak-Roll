// Race 3: Blow Dry. Under the canopy of the bed and along the window: hair dryers blow across the road, and two of them blow him over wide gaps.
MC.level({
  id: 'girlsroom-3', theme: 'girlsroom', n: 3, level: 3, gold: 45, width: 6.8,
  name: 'Blow Dry', blurb: 'Lean into the wind, or let it carry you!',
  pts: [[96, 36, -82], [96, 36, -58], [95, 36, -30], [95, 36, -4], [97, 35, 22], [95, 34.4, 46], [84, 34, 66], [62, 34.4, 76], [36, 35, 78], [10, 36, 74], [-14, 37, 62], [-28, 38, 44], [-26, 39, 24], [-10, 39, 8], [10, 38.6, -5], [34, 38, -14], [56, 37, -14], [70, 36, 0], [70, 35.4, 20], [58, 35, 36], [40, 34.4, 46], [18, 34, 48]],
  gaps: [[92, 12], [204, 12], [276, 4], [388, 5]], widths: [[60, 7.4], [110, 6.8]],
  skin: { cover: 'ribbon', edge: 'lace', wood: ['#fff0e2', '#fff0e2', '#fff0e2'], low: '#f0d8d0', trim: '#fffaf5', tile: ['#d3a2df', '#fffaf5', '#dcb2e6'], party: ['#ffb8d0', '#fffaf5', '#ffc9dc'], kerb: ['#c98be0', '#c98be0'], motif: '#f3dcf6', mark: '#b04fa0', beam: '#d9a3d6', sign: '#8a3f78', post: ['#fffaf5', '#fffaf5'], flags: ['#ffb3cf', '#8fdcc6', '#fffaf5', '#d9a3d6', '#f283ad'] },
  hazards: [
    { t: 'dryer', s: 40, len: 12, push: 5, on: 2, off: 1.4 },
    { t: 'dryer', s: 66, len: 12, push: -5.5, on: 2, off: 1.2, color: '#8fdcc6' },
    { t: 'puff', s: 89, up: 15.5, fwd: 12 },
    { t: 'curlers', s: 120, from: 158, every: 3.6, speed: 5, len: 2.9 },
    { t: 'dryer', s: 176, len: 14, push: 6, on: 1.8, off: 1.3 },
    { t: 'puff', s: 201, up: 15.5, fwd: 12 },
    { t: 'skip', s: 238, every: [2.6, 1.4] },
    { t: 'dryer', s: 262, len: 12, push: -6, on: 1.7, off: 1.3, color: '#8fdcc6' }, { t: 'dryer', s: 292, len: 14, push: 6.5, on: 1.7, off: 1.2 },
    { t: 'curlers', s: 330, from: 368, every: 3.4, speed: 5.5, len: 2.9 }, { t: 'dryer', s: 414, len: 13, push: 5.5, on: 1.8, off: 1.3 }, { t: 'dryer', s: 442, len: 13, push: -6, on: 1.7, off: 1.3, color: '#8fdcc6' },
  ],
  decor(k) { for (const [s, d, a] of [[26, 7.6, 0.4], [108, -7.6, 2], [164, 7.6, 1.1], [222, -7.4, 0.3], [308, 7.4, 2.2]]) k.prop('brush', { color: s % 4 ? '#ffb3cf' : '#8fdcc6' }, k.at(s, d, -1, a)); for (const [s, d] of [[50, -7], [140, 7], [248, 7]]) k.prop('polish', { color: s % 20 ? '#f283ad' : '#8fdcc6' }, k.at(s, d, -2)); },
});
