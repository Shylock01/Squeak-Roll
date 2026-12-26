// palette.js: the colour script of the whole house. Every location has one colour of its own, told apart at a glance, by day and in the dark.
//   MC.PALETTES[id] = { day: { base, second, light, accent, deep }, night: {...}, story, turn(h, s, v) -> [h, s, v] }
//   MC.palette(id)       this location's rule is used for everything that is built from now on (null: colours stay as they are)
//   MC.pal(colour)       one colour, turned into this location's family
//   MC.recolor(g)        a copy of a shape in this location's colours
//   MC.asIs(() => ...)   things that keep their own colours: key gates, living plants, the world outside the window
// How it works: things keep how light or dark they are, only the hue moves into the family, so patterns stay readable and nothing sticks out by accident.
// Kept free everywhere: Rolliko's orange wheel, the bright yellow of the crumbs, and the four key colours of the gates. That is how they are found.
(function () {
  const MC = globalThis.MC, L = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));
  const hsv = (r, g, b) => { const M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m; let h = 0; if (d > 1e-5) { h = M === r ? ((g - b) / d) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360; } return [h, M ? d / M : 0, M]; };
  const rgb = (h, s, v) => { h = (((h % 360) + 360) % 360) / 60; const f = (n) => { const k = (n + h) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); }; return [f(5), f(3), f(1)]; };
  MC.PALETTES = {
    // sky blue, honey wood and cream, with tomato red for the things that matter
    bedroom: {
      name: 'The Big Bedroom', story: 'A clear morning. Safe, sunny, everything is possible.',
      day: { base: '#8fd8f8', second: '#ffc983', light: '#fff4dc', accent: '#f2483c', deep: '#2f55b0' }, night: { base: '#1b2a66', second: '#3d5bb8', light: '#a9c8ff', accent: '#ffb347', deep: '#0d1438' },
      turn(h, s, v) {
        if (s < 0.1) return [40, s * 0.8 + 0.02, v]; // whites are warm
        if (h < 13 || h >= 346) return [5, Math.min(s, 0.8) * 1.0, v]; // red: the accent
        if (h < 39) return s > 0.7 && v > 0.8 ? [38, s * 0.72, v] : [h + 2, s * 0.94, v]; // wood and honey; orange belongs to his wheel
        if (h < 70) return [41, s * 0.74, v]; // yellow becomes honey: bright yellow belongs to the crumbs
        if (h < 165) return [201, s * 0.62, L(v, 0.97, 0.45)]; // greens: the lightest blue
        if (h < 196) return [203, s * 0.74, L(v, 0.95, 0.35)];
        if (h < 246) return s < 0.42 ? [204, s * 0.9, v] : [210, Math.min(0.76, s * 0.94), v];
        if (h < 292) return s < 0.45 ? [203, s * 0.75, v] : [219, Math.min(0.72, s * 1.1), v * 0.78]; // violet: royal blue
        return s < 0.42 ? [44, s * 0.45, v] : [205, s * 0.78, v]; // pinks: light ones cream, strong ones sky
      },
    },
    girls: { name: "Girl's Bedroom", story: 'Strawberry milk. Soft, dreamy, a little fancy.', day: { base: '#ffb3cf', second: '#fff0e2', light: '#fffaf5', accent: '#5fd0b4', deep: '#c2557f' }, night: { base: '#4a2050', second: '#8a3f78', light: '#ffc2dc', accent: '#8ff0d0', deep: '#260f30' } },
    // strawberry milk: pink, vanilla cream and a little mint; raspberry for depth. js/roam-girlsroom.js
    girlsroom: {
      name: "Girl's Bedroom", story: 'Strawberry milk. Soft, dreamy, a little fancy.',
      day: { base: '#ffb3cf', second: '#fff0e2', light: '#fffaf5', accent: '#5fd0b4', deep: '#c2557f' }, night: { base: '#4a2050', second: '#8a3f78', light: '#ffc2dc', accent: '#8ff0d0', deep: '#260f30' },
      turn(h, s, v) {
        if (s < 0.09) return [24, s * 0.8 + 0.025, v]; // whites are vanilla
        if (h < 14 || h >= 326) return [339, Math.min(s, 0.66) * 0.96, v]; // reds and pinks: strawberry, and raspberry where they are dark
        if (h < 70) return [h < 40 ? 24 : 32, s * 0.36, L(v, 1, 0.45)]; // wood, orange and yellow: cream paint (his wheel and the crumbs own those colours)
        if (h < 205) return [163, Math.min(s, 0.62) * 0.92, L(v, 0.92, 0.25)]; // greens and teals: mint
        if (h < 250) return s < 0.4 ? [335, s * 0.6, L(v, 1, 0.3)] : [316, Math.min(0.5, s * 0.62), v]; // blues: orchid
        return s < 0.3 ? [330, s * 0.7, v] : [312, Math.min(0.48, s * 0.8), v]; // violets: a pinker orchid
      },
    },
    bathroom: { name: "Kids' Bathroom", story: 'Splash! Cool, wet and squeaky clean.', day: { base: '#5fd3cf', second: '#e9fbf8', light: '#ffffff', accent: '#ffd23f', deep: '#167f86' }, night: { base: '#0f3f4c', second: '#1f6f78', light: '#a8f0ea', accent: '#ffd98a', deep: '#06222b' } },
    hallway: { name: 'Upstairs Hallway', story: 'Long and hushed, watched by old portraits.', day: { base: '#a9b98a', second: '#8a5a3c', light: '#f5efd9', accent: '#e0a93a', deep: '#5a6a44' }, night: { base: '#27331f', second: '#3f3020', light: '#cfe0b0', accent: '#ffc65a', deep: '#131a10' } },
    office: { name: 'Home Office', story: 'Neat, quiet, grown-up. The one splash of colour is a note.', day: { base: '#e9e4da', second: '#5b6472', light: '#ffffff', accent: '#ff7d5c', deep: '#2f3642' }, night: { base: '#1a1f29', second: '#333c4b', light: '#9fd8ff', accent: '#ff8f66', deep: '#0c0f15' } },
    attic: { name: 'Attic', story: 'Dusty memories, secrets and moths.', day: { base: '#a58bb8', second: '#8a6a58', light: '#efe4ee', accent: '#ffb24a', deep: '#54406a' }, night: { base: '#2b1f40', second: '#4a3560', light: '#cdb6ea', accent: '#ff9d3c', deep: '#150e22' } },
    stairs: { name: 'Stairs and Entryway', story: 'A grand way down. The red carpet of the house.', day: { base: '#a8323f', second: '#f3e8d6', light: '#fffaf0', accent: '#e8b84a', deep: '#5e1824' }, night: { base: '#3d1020', second: '#6b2434', light: '#ffd9b8', accent: '#ffcf6a', deep: '#1d0710' } },
    living: { name: 'Living Room', story: 'The warm heart of the house, by the fire.', day: { base: '#d97a45', second: '#8c4f34', light: '#fbead2', accent: '#2f9a94', deep: '#5c2f1e' }, night: { base: '#3e1c14', second: '#7a3a1e', light: '#ffc48a', accent: '#4fc3e8', deep: '#1e0d09' } },
    dining: { name: 'Dining Room', story: 'Best behaviour: white linen and emerald glass.', day: { base: '#f6f1e4', second: '#1f7a5a', light: '#ffffff', accent: '#c9a03a', deep: '#0f4a37' }, night: { base: '#0c2f26', second: '#1c5a46', light: '#f5e6b8', accent: '#ffcf70', deep: '#061a15' } },
    kitchen: { name: 'Kitchen', story: 'Butter on warm toast. Busy and hungry.', day: { base: '#ffdf85', second: '#ffffff', light: '#fffbea', accent: '#e23b3b', deep: '#c08a2a' }, night: { base: '#3a2c14', second: '#6a5320', light: '#d6f5ff', accent: '#ff6a55', deep: '#1c150a' } },
    laundry: { name: 'Laundry Room', story: 'Lavender soap and warm steam.', day: { base: '#cfc3f2', second: '#f7f6ff', light: '#ffffff', accent: '#2f6fe0', deep: '#7e6cc0' }, night: { base: '#2a2550', second: '#4c4390', light: '#e2dcff', accent: '#6fb0ff', deep: '#14112a' } },
    library: { name: 'Library', story: 'Mahogany and old paper. Whisper, please.', day: { base: '#7a3b2a', second: '#ecd9b0', light: '#fbf2da', accent: '#2f9e62', deep: '#42190f' }, night: { base: '#2a120c', second: '#55281a', light: '#f4d79a', accent: '#5fe08f', deep: '#140705' } },
    games: { name: 'Game Room', story: 'Neon after dark. Loud and electric.', day: { base: '#5a3aa0', second: '#2a2350', light: '#efe6ff', accent: '#ff3fa4', deep: '#1a1436' }, night: { base: '#150f30', second: '#33206e', light: '#5ff0ff', accent: '#ff3fa4', deep: '#080514' } },
    basement: { name: 'Basement', story: 'Cold concrete, and something humming in the corner.', day: { base: '#8fa3a3', second: '#5f7070', light: '#dfe9e6', accent: '#e8703a', deep: '#374545' }, night: { base: '#1b2626', second: '#33403f', light: '#a8d0c8', accent: '#ff7a35', deep: '#0c1212' } },
    garage: { name: 'Garage', story: 'Engines, tools and tyre marks.', day: { base: '#c3c8cf', second: '#2f3338', light: '#f2f4f7', accent: '#ffc21a', deep: '#5a616b' }, night: { base: '#1c1f24', second: '#383d45', light: '#cfe0ff', accent: '#ffb81a', deep: '#0c0e11' } },
    porch: { name: 'Back Porch', story: 'Outside at last, at sunset.', day: { base: '#ffb48c', second: '#efe7dd', light: '#fff6ea', accent: '#6a7fd0', deep: '#b06048' }, night: { base: '#3a2440', second: '#6a4458', light: '#ffd3b0', accent: '#ffc05a', deep: '#1c1022' } },
    garden: { name: 'Garden', story: 'Wild, green and enormous.', day: { base: '#7ccf5a', second: '#8a6240', light: '#e9fbd0', accent: '#ee3f4a', deep: '#2f7a3c' }, night: { base: '#12331f', second: '#24553a', light: '#d2ff9a', accent: '#f5f06a', deep: '#081a10' } },
    treehouse: { name: 'Treehouse', story: 'Golden leaves. The end of the journey, and a home of his own.', day: { base: '#f0a02e', second: '#9a5a30', light: '#fff0c8', accent: '#c8402a', deep: '#5f3218' }, night: { base: '#2a1c3a', second: '#5a3524', light: '#ffe2a0', accent: '#ffd35a', deep: '#140d20' } },
  };
  let now = null, off = 0, nowId = null, memo = new Map(); const memos = new Map([[null, memo]]); // turned colours, kept per location: two of them can be built in turns
  MC.palette = (id) => { const n = (id && MC.PALETTES[id]) || null; if (n !== now) { now = n; nowId = n ? id : null; memo = memos.get(nowId); if (!memo) memos.set(nowId, (memo = new Map())); } return now; };
  MC.paletteId = () => nowId;
  MC.asIs = (f) => { off++; try { return f(); } finally { off--; } };
  const turn = (r, g, b) => { const k = (Math.round(Math.max(0, Math.min(1, r)) * 255) << 16) | (Math.round(Math.max(0, Math.min(1, g)) * 255) << 8) | Math.round(Math.max(0, Math.min(1, b)) * 255); let c = memo.get(k); if (!c) { const q = now.turn(...hsv(r, g, b)); c = rgb(q[0], Math.max(0, Math.min(1, q[1])), Math.max(0, Math.min(1, q[2]))); memo.set(k, c); } return c; };
  MC.pal = (c) => { c = MC.col(c); if (!now || !now.turn || off) return c; const q = turn(c[0], c[1], c[2]); return [q[0], q[1], q[2], c[3] || 0]; };
  // a painted picture (canvas) in this location's colours
  MC.recolorCanvas = (cv) => { if (!now || !now.turn || !cv || !cv.getContext) return cv; const x = cv.getContext('2d'); if (!x || !x.getImageData) return cv; const im = x.getImageData(0, 0, cv.width, cv.height), d = im.data, T = new Int32Array(32768).fill(-1); for (let i = 0; i < d.length; i += 4) { if (!d[i + 3]) continue; const k = ((d[i] >> 3) << 10) | ((d[i + 1] >> 3) << 5) | (d[i + 2] >> 3); let c = T[k]; if (c < 0) { const q = now.turn(...hsv((d[i] >> 3) / 31, (d[i + 1] >> 3) / 31, (d[i + 2] >> 3) / 31)), w = rgb(q[0], Math.max(0, Math.min(1, q[1])), Math.max(0, Math.min(1, q[2]))); c = T[k] = (Math.round(w[0] * 255) << 16) | (Math.round(w[1] * 255) << 8) | Math.round(w[2] * 255); } d[i] = c >> 16; d[i + 1] = (c >> 8) & 255; d[i + 2] = c & 255; } x.putImageData(im, 0, 0); return cv; };
  MC.recolor = (g) => { if (!g || !g.c || !now || !now.turn || off) return g; const c = Float32Array.from(g.c); for (let i = 0; i < c.length; i += 4) { const q = turn(c[i], c[i + 1], c[i + 2]); c[i] = q[0]; c[i + 1] = q[1]; c[i + 2] = q[2]; } return { ...g, p: g.p, n: g.n, c }; };
})();
