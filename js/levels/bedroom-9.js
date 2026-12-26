// Side race 9: Marble Maze. A race against marbles, down a maze of half-pipes that splits and joins again (js/maze.js).
// The quickest way has a gap in it: marbles cannot jump, he can.
(function () {
  const MC = globalThis.MC, PI = Math.PI;
  const NODES = { S: [70, 70.5, 24, -90, -0.03], F1: [20, 61.5, 24, -90, -0.17], M1: [-20, 45, 0, 90, -0.13], F2: [2, 42.5, 0, 90, -0.12], M2: [32, 28, -26, -90, -0.12], F3: [12, 26, -28, -90, -0.12], M3: [-52, 13.5, -4, 180, -0.12], E: [6, 6.6, 42, 90, -0.02] };
  const PIPES = [
    { id: 'top', a: 'S', b: 'F1', via: [[56, 70, 24], [38, 66, 24]], c: 'blue' },
    { id: 'loop', a: 'F1', b: 'M1', via: [[4, 59, 31], [-14, 57, 42], [-34, 55, 44], [-50, 52.5, 34], [-55, 50, 16], [-48, 47.5, 2], [-34, 46.4, -2]], c: 'orange' },
    { id: 'dive', a: 'F1', b: 'M1', via: [[4, 57.6, 17], [-13, 53.2, 16.5], [-30, 49.2, 18], [-39.5, 47.3, 9], [-30, 45.9, 0]], c: 'pink' },
    { id: 'mid', a: 'M1', b: 'F2', via: [], c: 'blue' },
    { id: 'round', a: 'F2', b: 'M2', via: [[16, 40.5, 8], [34, 38, 14], [53, 35.5, 10], [66, 33, -5], [60, 30.8, -21], [46, 29, -27]], c: 'green' },
    { id: 'leap', a: 'F2', b: 'M2', via: [[16, 39.3, -3], [30, 36, -3], [42, 32.4, -8], [43, 30, -20]], c: 'gold', gap: [21.5, 5.6] },
    { id: 'link', a: 'M2', b: 'F3', via: [], c: 'blue' },
    { id: 'wave', a: 'F3', b: 'M3', via: [[2, 24.8, -33], [-10, 23.3, -42], [-26, 21.5, -47], [-42, 19.2, -44], [-54, 17, -32], [-56, 15.3, -17]], c: 'violet' },
    { id: 'slide', a: 'F3', b: 'M3', via: [[-6, 22.4, -25], [-24, 18.2, -23], [-40, 15.6, -19]], c: 'red' },
    { id: 'end', a: 'M3', b: 'E', via: [[-52, 11.5, 14], [-46, 9.7, 30], [-30, 8.3, 41], [-10, 7.2, 42]], c: 'blue' },
  ];
  const LOOK = { blue: '#1f8fff', orange: '#ffb648', pink: '#fff0cf', green: '#8fdcff', gold: '#ffc94a', violet: '#2f4fb5', red: '#f0402f' }; // every pipe is one solid colour, inside, outside and rims: shiny plastic
  // way: which pipe a marble takes at each fork
  const A = { F1: 'loop', F2: 'round', F3: 'wave' }, B = { F1: 'dive', F2: 'round', F3: 'slide' }, RACERS = [
    { name: 'gold', c: '#ffc21f', c2: '#fff2a8', s: 12.4, d: -2.5, k: 1.02, way: B, star: 1 }, { name: 'red', c: '#ff4a5a', c2: '#8a1830', s: 12.4, d: 2.5, k: 1.0, way: { ...B, F3: 'wave' } },
    { name: 'blue', c: '#3a8dff', c2: '#123c8c', s: 15, d: -1.3, k: 1.16, way: { ...B, F1: 'loop' } }, { name: 'green', c: '#2fcf78', c2: '#0f6a3c', s: 12.4, d: 0, k: 1.08, way: { ...A, F1: 'dive' } }, { name: 'purple', c: '#a05cff', c2: '#46208c', s: 15, d: 1.3, k: 1.12, way: A },
    { name: 'orange', c: '#ff8a2a', c2: '#a04408', s: 9.6, d: -2.7, k: 1.1, way: { ...B, F2: 'leap' } }, { name: 'pink', c: '#ff7ac0', c2: '#a02a6c', s: 9.6, d: 2.7, k: 1.06, way: { ...A, F3: 'slide' } }];
  MC.level({
    id: 'bedroom-9', theme: 'bedroom', n: 9, side: true, how: { win: 'Reach the bottom before any marble does. Try the different ways: one of them is much quicker!', twist: 'You race seven marbles down a maze of pipes. They only nudge you. One pipe has a gap: jump it!' }, after: 4, key: 'green', level: 5, width: 8.8, par: 33,
    name: 'Marble Maze', blurb: 'Beat the marbles to the bottom!',
    maze: { w: 4.4, deep: 3, nodes: NODES, pipes: PIPES, finish: 'end', out: 25, start: 6.5 }, cam: { back: 8, up: 5.2, want: 0.34 },
    skin: { flags: ['#ff5a6e', '#ffc23f', '#3ddc97', '#3aa8ff', '#a97bff'], post: ['#ff5a6e', '#ffffff'], beam: '#3aa8ff', sign: '#ff5a6e' },
    hazards: [MC.marbles(RACERS)],
    decor(k) {
      const { G, M } = k, N = k.course.maze, free = (x, z, y) => !N.cover(x, z, N.W + 1.4).some((c) => c.yc < y - 2);
      const { tips } = MC.mazeGeom(k.course, (g, a) => k.add('gloss', G.xf(g, M.t(-a.x, 0, -a.z)), M.t(a.x, 0, a.z), 'TOYSHINE'), (p) => { const c = LOOK[p.c]; return { in: [c, c], out: c, rim: c }; });
      // stands: a hoop under the pipe on two posts down to the floor or whatever stands there
      for (const p of N.pipes) for (let s = 9, last = -99; s < p.len - 4; s += 3) {
        if (s - last < 21 || N.holed(p, s) || N.holed(p, s + 2)) continue; const a = N.on(p, s), E = [-1, 1].map((e) => N.on(p, s, e * (N.W + 0.75))); if (!E.every((q) => free(q.x, q.z, a.y)) || E.some((q) => N.cover(q.x, q.z, N.W + 0.6, p).some((c) => Math.abs(c.yc - a.y) < 5))) continue; last = s; const C = LOOK[p.c];
        const hoop = []; for (let i = 0; i <= 12; i++) { const t = (i / 12 - 0.5) * 2 * 1.02, d = t * (N.W + 0.75); hoop.push([d, N.prof(Math.max(-N.W, Math.min(N.W, d))) - 0.75 - (1 - Math.abs(t)) * 0.1, 0]); } k.add('gloss', G.tube(hoop, 0.3, C, 7), M.mul(M.t(a.x, a.y, a.z), M.ry(-a.h)), 'TOYSHINE');
        for (const q of E) { const g = k.room?.collider.ground(q.x, q.z, a.y - 1), y0 = g ? g.y : 0, y1 = a.y + N.deep + 0.2, h = y1 - y0; k.add('gloss', G.cyl(0.36, 0.42, h, C, 12), M.t(q.x, y0 + h / 2, q.z), 'TOYSHINE'); k.add('gloss', G.sphere(0.62, '#ffc23f', 12, 8), M.t(q.x, y1 + 0.3, q.z), 'TOYSHINE'); k.add('gloss', G.cyl(0.9, 1.15, 0.5, C, 18), M.t(q.x, y0 + 0.25, q.z), 'TOYSHINE'); }
      }
      for (const q of tips) { k.add('gloss', G.sphere(0.95, '#ffc23f', 20, 14), M.t(q.x, q.y + 0.35, q.z), 'TOYSHINE'); k.add('gloss', G.sphere(0.5, '#ff5a6e', 16, 10), M.t(q.x, q.y + 1.5, q.z), 'TOYSHINE'); }
      // the gap: striped hoops on both sides of it
      for (const p of N.pipes) if (p.gap) for (const s of [p.gap[0] - 0.4, p.gap[0] + p.gap[1] + 0.4]) { const a = N.on(p, s), pts = []; for (let i = 0; i <= 28; i++) { const t = (i / 28) * PI; pts.push([Math.cos(t) * (N.W + 0.3), 3 + Math.sin(t) * 5.4, 0]); } for (let i = 0; i < 28; i++) k.add('gloss', G.tube([pts[i], pts[i + 1]], 0.32, Math.floor(i / 4) & 1 ? '#ffffff' : '#ff5a6e', 8), M.mul(M.t(a.x, a.y, a.z), M.ry(-a.h)), 'TOYSHINE'); }
    },
    bot(sim) { MC.mazePilot(sim, { F1: 'dive', F2: 'leap', F3: 'slide' }); },
  });
})();
