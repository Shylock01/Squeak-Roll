// maps.js: the courses. See course.js for what each piece means.
// Fair-play rules every course keeps: 34 m straight at the start; at least 14 m of straight road before and 10 m after
// every step and gap; no gap within 16 m after a step; 22 m of straight, flat run-out after the finish line.
(function () {
  const MC = (globalThis.MC = globalThis.MC || {});
  const road = (len, turn = 0, climb = 0, w) => ({ t: 'road', len, turn, climb, w });
  const gap = (len, climb = 0) => ({ t: 'gap', len, climb });
  const step = (h) => ({ t: 'step', h });
  const RUN_OUT = 22;

  MC.maps = [
    {
      id: 'meadow', name: 'Cheddar Meadow', blurb: 'A picnic in a giant garden', level: 1, theme: 'meadow', width: 7,
      path: [
        road(34), road(26, 32), road(28, -46, 1.5), road(14),
        step(0.6), road(12), road(26, 40), road(14), // first hop up
        gap(2.5), road(12), road(26, -40, 2), road(14), // first jump across
        step(0.7), road(18), gap(3), road(12), road(24, 34), road(14), // the two together
        step(-0.7), road(18), step(0.8), road(12), road(22, -36, 1.5), road(14), // little drop, then back up
        gap(3.5), road(12), road(RUN_OUT),
      ],
    },
    {
      id: 'candy', name: 'Gouda Gumdrops', blurb: 'Baking day, tight bends', level: 2, theme: 'candy', width: 6,
      path: [
        road(34), road(26, 52), road(30, -86, 2), road(14),
        step(0.8), road(14), step(0.8), road(12), road(26, 72), road(14), // sugar stairs
        gap(3.5), road(12), road(28, -80, 2),
        road(8, 0, 0, 4.2), road(20, 22), road(8, 0, 0, 6), road(14), // narrow bridge
        step(1), road(18), gap(3), road(12), road(26, 76, -1.5), road(14),
        step(-1), road(12), road(24, -64), road(14),
        gap(4), road(14), road(RUN_OUT),
      ],
    },
    {
      id: 'moon', name: 'Midnight Brie', blurb: 'Candlelit climb past a cat', level: 3, theme: 'moon', width: 5.5,
      path: [
        road(34), road(26, -62), road(24, 70), road(14),
        step(1), road(10), road(8, 0, 0, 4), road(24, -40), road(8, 0, 0, 5.5), road(14), // tightrope ridge
        gap(3.5), road(12), road(126, 420, 14), road(14), // the great cheese spiral
        gap(3, 0.9), road(12), road(24, -84), road(14), // onto a higher ledge
        step(1.4), road(18), gap(3.5, -0.8), road(12), road(8, 0, 0, 4), road(24, 76, -1.5), road(8, 0, 0, 5.5), road(14),
        gap(4), road(10), road(RUN_OUT),
      ],
    },
  ];
  // the finish line and medal times follow from the length of the road
  const half = (t) => Math.round(t * 2) / 2;
  for (const m of MC.maps) {
    const length = m.path.reduce((a, q) => a + (q.t === 'step' ? 0 : Math.max(1, Math.round(q.len / 0.5)) * 0.5), 0), gold = (length / 12) * 1.18;
    m.finishS = length - RUN_OUT;
    m.medals = { gold: half(gold), silver: half(gold * 1.3), bronze: half(gold * 1.65) };
  }
})();
