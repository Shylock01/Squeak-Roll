// Side race 10: Drum Solo. On foot on three drums, while the beats of a song slide towards them (js/drums.js). Starts very easy, ends fast.
(function () {
  const MC = globalThis.MC;
  const PARTS = [
    { bpm: 92, v: 17, bars: ['2...1...', '3...2...', '1...3...', '2...2...'] }, // one drum at a time, lots of time
    { bpm: 100, v: 19, bars: ['1...2.3.', '2...1.2.', '3...2.1.', '2.2...3.'] },
    { bpm: 108, v: 21, bars: ['a...c...', 'b...c...', 'a...c...', 'b..c..a.'] }, // two at once: find the free one
    { bpm: 114, v: 22.5, bars: ['*.......', '*...*...', '1...*...', '3.2.*...'] }, // all three: jump
    { bpm: 122, v: 25, bars: ['1.2.3.2.', '1.3.*...', 'a.c.b.c.', 'a...*.2.'] },
    { bpm: 132, v: 27.5, bars: ['1.2.3.2.', '*.1.3.*.', 'a.a.c.b.', 'c...*...'] },
    { bpm: 142, v: 30, bars: ['12.32.12', 'a.c.b.c.', '*...*.*.', '3.1.2.*.'] },
    { bpm: 152, v: 32.5, bars: ['1.2.3.*.', '3.2.1.*.', 'a.c.b.*.', '*.*...*.', '*.......'] },
  ];
  const m = MC.level({
    id: 'bedroom-10', theme: 'bedroom', n: 10, side: true, how: { win: 'Last the whole song! Never stand on a drum when a beat reaches it. You have three hearts.', twist: "No wheel here: you're on foot. Watch the beats come and move in time. A gold bar hits all three drums: jump!" }, after: 5, key: 'purple', level: 5, width: 8, foot: { run: 8.6 }, night: true, par: 60,
    name: 'Drum Solo', blurb: 'Dodge the beats and last the whole song!',
    drums: { at: [6, 34, 46], hearts: 3, parts: PARTS },
    hazards: [MC.drumShow()], decor(k) { MC.drumStage(k); }, bot: MC.drumPilot,
  });
  m.medals = { gold: 0, silver: 1, bronze: 2 }; // here a "time" is the number of hits he took
})();
