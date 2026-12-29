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
  // Rolliko's face on the map: very big round ears, his cap, the same eyes as the model (tall, dark brown, a glow below, lash line), fluffy cheeks, open smile
  I.head = (fur = '#b99b78', dark = '#95795a') => { const two = (f) => [-1, 1].map(f).join(''), side = (s, x) => `<g transform="scale(${s} 1)">${x}</g>`, no = { w: 0 };
    const ear = (s) => side(s, I.path('M22 -18C16 -38 26 -58 46 -58C64 -58 73 -42 69 -26C65 -10 46 -3 31 -8Z', fur, { w: 5 }) + I.path('M30 -19C26 -35 34 -49 47 -49C59 -49 64 -38 61 -27C58 -16 44 -11 34 -14Z', '#f7b6ad', no) + I.path('M31 -20C31 -30 38 -38 47 -38C55 -38 57 -31 55 -25C52 -17 42 -13 34 -14Z', '#ee938b', { w: 0, o: 0.55 }));
    const eye = (s) => { const x = s * 15, i = x - s * 4.6, j = 2.2; return I.oval(x, 0, 11.6, 14.4, '#fff', no) + I.oval(i, j, 6.6, 9.6, '#2c120b', no) + I.path(`M${i - 5.7} ${j + 3}A6.600 9.600 0 0 0 ${i + 5.7} ${j + 3}C${i + 3.2} ${j + 5.8} ${i - 3.2} ${j + 5.8} ${i - 5.7} ${j + 3}Z`, '#a85c2a', no) + I.oval(i - 1.9, j - 4.4, 2.9, 3.7, '#fff', no) + I.dot(i + 2.4, j + 3.7, 1.3, '#fff', no) + I.line(`M${x - 11.2} -5C${x - 9} -18 ${x + 9} -18 ${x + 11.2} -5`, I.INK, 4); };
    return `<svg viewBox="-74 -64 148 108" aria-hidden="true"><g transform="translate(0 9)">${two(ear)}</g>${two((s) => side(s, I.line('M30 17L56 11.500M31 23.500L56 25.500', I.INK, 3.2)))}`
      + two((s) => side(s, [[33.5, -20, -40], [34.5, -13.5, -12], [35, -6.5, 10]].map(([x, y, a]) => `<g transform="translate(${x} ${y}) rotate(${a})">${I.path('M-3 -2.700C1.500 -3.400 6 -2.700 8.600 -1.100Q10.200 0 8.600 1.100C6 2.700 1.500 3.400 -3 2.700Z', fur, { w: 1.4, ink: fur })}</g>`).join(''))) // three small separate tufts with rounded tips in front of each ear, as on the model
      + I.path('M0 -36C19 -36 30 -25 31.500 -9C32.300 -1 36 5 38 11Q41 12.500 43 15.500Q41 16.500 40 18Q41.500 20 42 23Q39.500 23.500 38 25C32 35.500 17 40 0 40C-17 40 -32 35.500 -38 25Q-39.500 23.500 -42 23Q-41.500 20 -40 18Q-41 16.500 -43 15.500Q-41 12.500 -38 11C-36 5 -32.300 -1 -31.500 -9C-30 -25 -19 -36 0 -36Z', fur, { w: 5 })
      + I.path('M0 9C9 3 14 13 25 14C34 15 36 23 31 28C24 34.500 12 37.500 0 37.500C-12 37.500 -24 34.500 -31 28C-36 23 -34 15 -25 14C-14 13 -9 3 0 9Z', '#fff1d8', no)
      + two((s) => I.oval(s * 29, 18.5, 5.6, 4, '#ff9d95', { w: 0, o: 0.85 })) + two((s) => `<g transform="translate(${s * 14} 1) scale(.8) translate(${-s * 15} 0)">${eye(s)}</g>`)
      + I.path('M0 20.500C1.500 23 4.250 24.375 7 24.375C6.500 34.500 -6.500 34.500 -7 24.375C-4.250 24.375 -1.500 23 0 20.500Z', '#a62a35', { w: 2.8 }) + I.path('M-4.300 29.500C-2.500 27.300 2.500 27.300 4.300 29.500C2.500 32 -2.500 32 -4.300 29.500Z', '#ff8f94', no)
      + I.line('M0 16V20.500M-14 20C-11 26 -3 25.500 0 20.500C3 25.500 11 26 14 20', I.INK, 3) + I.oval(0, 12.2, 6.6, 5, '#ee7f7d', { w: 2.6 }) + I.oval(-1.8, 10.6, 2.1, 1.3, '#fff', { w: 0, o: 0.9 })
      + I.path('M-29.500 -17C-31 -42 -18 -54 0 -54C18 -54 31 -42 29.500 -17C18 -22 -18 -22 -29.500 -17Z', '#ff3b41', { w: 5 }) + I.line('M-15 -23C-16 -37 -10 -47 -3 -51M15 -23C16 -37 10 -47 3 -51', '#c9233a', 2) + I.oval(0, -54.5, 5, 2.8, '#c9233a', { w: 3 })
      + I.path('M-35 -11.500C-33 -25 -17 -28 0 -28C17 -28 33 -25 35 -11.500C24 -17.500 12 -18.500 0 -18.500C-12 -18.500 -24 -17.500 -35 -11.500Z', '#e02a3a', { w: 5 }) + I.line('M-24 -20.500C-15 -23.500 -6 -24 0 -24', '#ff8086', 2.6)
      + I.path('M0.00 -49.80L3.41 -42.89L11.03 -41.78L5.52 -36.41L6.82 -28.82L0.00 -32.40L-6.82 -28.82L-5.52 -36.41L-11.03 -41.78L-3.41 -42.89Z', '#ffce0a', { w: 4.6 }) + I.path('M0.00 -49.80L3.41 -42.89L11.03 -41.78L5.52 -36.41L6.82 -28.82L0.00 -32.40L-6.82 -28.82L-5.52 -36.41L-11.03 -41.78L-3.41 -42.89Z', '#ffce0a', { w: 1.6, ink: '#ffce0a' }) + I.path('M0.00 -43.80L1.65 -40.47L5.33 -39.93L2.66 -37.33L3.29 -33.67L0.00 -35.40L-3.29 -33.67L-2.66 -37.33L-5.33 -39.93L-1.65 -40.47Z', '#ff3b41', { w: 1, ink: '#ff3b41' }) /* Venture rank: a star that is only a thick outline */ + '</svg>'; };
})();
