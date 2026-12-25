// levels.js: the race routes. Each theme is a room of the house with ten races: six along the main route and four side races
// (much harder), each of which holds a coloured key for that room's gates in Free Roam. The races are in levels/<theme>-<n>.js.
//   MC.level({ id: 'bedroom-1', theme: 'bedroom', n: 1, name, blurb, level: 1..5, width, pts, gaps, steps, widths, hazards, skin, decor, bot, par })
//   side races: { ..., n: 7..10, side: true, after: 2 (opens once main race 2 is done), key: 'red' }
(function () {
  const MC = (globalThis.MC = globalThis.MC || {}), RUN_OUT = 22, half = (t) => Math.round(t * 2) / 2;
  MC.maps = MC.maps || [];
  MC.themes = [
    // the race map of a room is drawn in js/drawn-<id>.js
    { id: 'bedroom', name: 'The Big Bedroom', room: true, blurb: 'Ten races through a giant bedroom. The side races hide four keys!' },
    { id: 'classic', name: 'The First Three', maps: ['meadow', 'candy', 'moon'] },
  ];
  MC.level = function (m) {
    const c = MC.buildCourse(m), gold = m.par || (c.length / 12) * 1.25; m.finishS = c.length - RUN_OUT; m.medals = { gold: half(gold), silver: half(gold * 1.3), bronze: half(gold * 1.7) }; m.length = c.length;
    const i = MC.maps.findIndex((q) => q.id === m.id); if (i < 0) MC.maps.push(m); else MC.maps[i] = m; return m;
  };
  MC.levelsOf = (theme) => { const T = MC.themes.find((q) => q.id === theme); return T.maps ? T.maps.map((id) => MC.maps.find((m) => m.id === id)) : MC.maps.filter((m) => m.theme === theme).sort((a, b) => a.n - b.n); };
})();
