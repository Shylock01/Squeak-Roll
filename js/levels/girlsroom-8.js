// Key race 8 (blue): Last Button Standing. Every button drops a moment after it was touched; three floors of them (js/party.js, 'buttons').
// Inspired by the falling-floor games of Mario Party; ours because of the sewing box. On foot, without the wheel (his wish, 1.6.9): short steps save buttons, a jump saves the ones below.
MC.level({
  id: 'girlsroom-8', theme: 'girlsroom', n: 8, side: true, after: 3, key: 'blue', level: 5, width: 8, foot: { run: 7.4 }, par: 60, cheer: 'Last one standing!',
  name: 'Last Button Standing', blurb: 'No wheel! Touch a button and it drops.',
  how: { win: 'Be the last one on the buttons. Three bunnies want that too.', twist: 'You are on foot. A button drops a moment after you step on it. Jump over the holes! There are three floors.' },
  party: { kind: 'buttons', at: [-8, 42, 22], sad: { x: -8, y: 0.02, z: 48, h: 0 } }, cam: { back: 10.5, up: 10.4, want: 0.16, wide: 0.14 },
  hazards: [{ t: 'buttons', layers: [42, 32, 22], rivals: 3, hold: 1.5, r: 17, slow: 0.34, silly: 5, stumble: 0.045 }],
  bot: (sim) => MC.buttonWalker(sim),
}).medals = { gold: 0, silver: 1, bronze: 2 }; // the floor he won on
