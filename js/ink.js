// ink.js: the drawing kit of the race maps: flat colours with a dark plum outline, all plain SVG text.
// Every room draws its own map with it (js/drawn-<room>.js). Units are map units; a race button is about 78 across.
(function () {
  const MC = (globalThis.MC = globalThis.MC || {}), INK = '#4a1f48', n = (v) => +(+v).toFixed(1), PI = Math.PI;
  const sty = (f, o = {}) => `fill="${f || 'none'}"` + (o.w === 0 ? '' : ` stroke="${o.ink || INK}" stroke-width="${o.w ?? 4.5}" stroke-linejoin="round" stroke-linecap="round"`) + (o.o ? ` opacity="${o.o}"` : '') + (o.dash ? ` stroke-dasharray="${o.dash}"` : '');
  const I = (MC.ink = {
    INK,
    box: (x, y, w, h, f, r = 6, o) => `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${r}" ${sty(f, o)}/>`,
    dot: (x, y, r, f, o) => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" ${sty(f, o)}/>`,
    oval: (x, y, a, b, f, o) => `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(a)}" ry="${n(b)}" ${sty(f, o)}/>`,
    path: (d, f, o) => `<path d="${d}" ${sty(f, o)}/>`,
    line: (d, c = INK, w = 4.5, o = {}) => `<path d="${d}" ${sty('none', { ...o, ink: c, w })}/>`,
    // a line with an outline round it: ropes, rails, toy roads
    rope: (d, c, w = 8) => I.line(d, INK, w + 8) + I.line(d, c, w),
    at: (x, y, s, rot = 0, k = 1) => `<g transform="translate(${n(x)} ${n(y)})${rot ? ` rotate(${n(rot)})` : ''}${k !== 1 ? ` scale(${k})` : ''}">${s}</g>`,
    text: (x, y, t, size, f, o = {}) => `<text x="${n(x)}" y="${n(y)}" font-size="${size}" text-anchor="middle" font-family="Lilita One, Fredoka, Arial Rounded MT Bold, Nunito, system-ui, sans-serif" font-weight="700" fill="${f}"${o.w ? ` stroke="${o.ink || INK}" stroke-width="${o.w}" paint-order="stroke" stroke-linejoin="round"` : ''}>${t}</text>`,
    star: (x, y, r, f, o) => { let d = ''; for (let i = 0; i < 10; i++) { const a = -PI / 2 + (i * PI) / 5, q = i % 2 ? r * 0.48 : r; d += (i ? 'L' : 'M') + n(x + Math.cos(a) * q) + ' ' + n(y + Math.sin(a) * q); } return I.path(d + 'Z', f, o); },
    // a soft flat shadow under a thing
    under: (x, y, a, b) => `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(a)}" ry="${n(b)}" fill="${INK}" opacity=".16"/>`,
    many: (k, f) => Array.from({ length: k }, (_, i) => f(i)).join(''),
  });
  // the mouse's head in his own fur colour: where he is on the map. 100 x 96, chin at the bottom middle
  I.head = (fur = '#a893d6', dark = '#8d78c2') => `<svg viewBox="-52 -62 104 104" aria-hidden="true">${[-1, 1].map((s) => I.at(0, 0, `<g transform="scale(${s} 1)">` + I.path('M14 -26C6 -50 24 -64 39 -56C54 -48 51 -22 32 -13Z', fur, { w: 5 }) + I.path('M22 -27C17 -42 27 -52 36 -47C45 -42 42 -26 31 -19Z', '#ff9dbb', { w: 0 }) + '</g>')).join('')}${I.path('M0 -34C25 -34 38 -16 37 4C36 14 28 20 19 26C12 34 6 38 0 38C-6 38 -12 34 -19 26C-28 20 -36 14 -37 4C-38 -16 -25 -34 0 -34Z', fur, { w: 5 })}${I.path('M0 6C12 4 21 12 19 20C15 29 7 35 0 35C-7 35 -15 29 -19 20C-21 12 -12 4 0 6Z', '#fff6ea', { w: 0 })}${I.line('M-6 -33C-3 -27 -1 -26 0 -32C2 -26 5 -27 7 -33', dark, 4)}${[-1, 1].map((s) => I.oval(s * 17, -3, 7.5, 9.5, I.INK, { w: 0 }) + I.dot(s * 17 - 2.5, -7, 3.2, '#fff', { w: 0 }) + I.oval(s * 27, 11, 6, 4, '#ff9dbb', { w: 0, o: 0.85 }) + I.line(`M${s * 24} 20L${s * 45} 16M${s * 23} 25L${s * 43} 29`, I.INK, 2.6)).join('')}${I.path('M-7 11C-4 8 4 8 7 11C6 17 2 19 0 19C-2 19 -6 17 -7 11Z', '#ff6f91', { w: 3.2 })}${I.line('M0 19V24M0 24C-2 28 -7 28 -9 25M0 24C2 28 7 28 9 25', I.INK, 3.2)}</svg>`;
})();
