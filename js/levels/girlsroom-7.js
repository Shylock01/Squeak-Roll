// Key race 7 (red): Polish Party. Colour the floor with nail polish, faster than two wind-up bunnies (js/party.js, 'paint').
// Inspired by the paint-the-floor games of Mario Party; ours because the wheel is the brush, and because a closed loop fills up.
MC.level({
  id: 'girlsroom-7', theme: 'girlsroom', n: 7, side: true, after: 2, key: 'red', level: 4, width: 8, par: 60, cheer: 'What a painting!',
  name: 'Polish Party', blurb: 'Your wheel is the brush. Colour the most!',
  how: { win: 'Have more of the floor in your colour than each bunny when the minute is over.', twist: 'Draw a loop and close it: the inside fills up too! Bump a bunny and it spins on the spot.' },
  party: { kind: 'paint', at: [0, 23, 16], size: 44 }, cam: { back: 10.5, up: 8.6, want: 0.2 },
  hazards: [{ t: 'paint', time: 60, rivals: 2, pace: 6.9, fill: 520 }, { t: 'spin', s: 22, d: 0, arms: 2, len: 5.2, speed: 0.9, look: 'pencil', color: '#ffd6e4', hub: '#c2557f' }],
  decor(k) { MC.paintTray(k); }, bot: (sim) => MC.paintPilot(sim),
}).medals = { gold: 60, silver: 66, bronze: 100 }; // less is better: 100 minus his share
