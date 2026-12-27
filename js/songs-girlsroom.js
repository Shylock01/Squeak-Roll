// songs-girlsroom.js: the music of the Girl's Bedroom, written anew in 1.8.3 ("more dainty and girly", nothing like the Boy's Bedroom). A jewellery box, not a toy band: music box, celesta, harp,
// plucked strings, a flute and soft violins. No ukulele, marimba, kalimba, brass, slap bass, whistle or drum kit: those belong to the Boy's Bedroom. And nothing without a pitch at all (1.8.7): no snaps, shakers, triangle or drums. In music this bare they are heard as static. Every song has a tune instrument of its own (his idea): music box with celesta, crystal glasses, toy piano, celesta, flute, spinet. Waltzes where he strolls and flies, light tiptoe steps elsewhere.
// 'girlsroom' is the room's own song (race map quietly, the six main races with everybody, Free Roam without the tune, only soft bass and a few notes: `calm`), and each key race has a song of its own under its level id. How a song is written: the top of js/band.js.
(function () {
  const { song } = globalThis.MC;

  // "Tea Party Waltz": a quick, twirling waltz in E flat. A music box with a celesta above it has the tune over plucked strings and a harp, violins open it up, then the ballerina turns alone
  song('girlsroom', {
    beats: 3, bpm: 164, vol: 0.9, low8: 9, compAt: 60, arpAt: 58, padAt: 58,
    mix: { lead: [0.64, 0, 0.18, 0.05], harm: [0.5, 0.28, 0.18, 0], lead2: [0.5, -0.34, 0.22, 0.08], bass: [0.5, 0, 0.05, 0], comp: [0.62, -0.26, 0.12, 0], arp: [0.5, 0.36, 0.17, 0], pad: [0.66, 0, 0.24, 0] },
    low: { bass: 0.7, lead: 0.85, harm: 0.7, comp: 0.85 },
    calm: { mix: { bass: 0.62, comp: 0.5, arp: 0.62, lead2: 0.3 }, by: { bass: 'cello', comp: 'plk', arp: 'harp', lead2: 'cel' }, use: { bass: 'waltz', comp: 'pah', arp: 'drops', arpAt: 67 } }, // Free Roam: no tune, only soft bass and a few notes
    by: { lead: 'fairy', harm: 'box', lead2: 'cel', bass: 'cello', comp: 'plk', arp: 'harp', pad: 'silk' },
    sections: {
      I: { ch: 'Eb|Cm|Fm7|Bb7', bass: 'waltz', comp: 'pah', arp: 'spin', lead: '. . . . . .|. . . . . .|. . . . . .|. . bb5 c6 d6 f6' },
      A: { ch: 'Eb|Eb|Cm|Cm|Fm|Bb7|Eb|Bb7|Eb|Eb|Cm|Gm|Ab|Fm7|Bb7|Bb7', bass: 'waltz', comp: 'pah',
        lead: 'g5 - bb5 - eb6 -|f6 eb6 d6 eb6 bb5 -|c6 - - - g5 -|eb6 d6 c6 d6 eb6 -|ab5 - c6 - f6 -|g6 f6 e6 f6 d6 -|eb6 - - - bb5 -|d6 - bb5 - f5 -|g5 - bb5 - eb6 -|f6 eb6 d6 eb6 bb5 -|g6 - - - eb6 -|d6 - bb5 - g5 -|c6 - eb6 - ab5 -|f6 eb6 d6 c6 ab5 -|bb5 - d6 - f6 -|ab6 - f6 - d6 -' },
      A2: { like: 'A', ch: 'Eb|Eb|Cm|Cm|Fm|Bb7|Eb|Bb7|Eb|Eb|Cm|Gm|Ab|Fm7|Bb7|Eb', arp: 'drops', lead: { 14: 'bb5 c6 d6 f6 d6 bb5', 15: 'eb6 - - - . .' },
        harm: 'eb5 - g5 - bb5 -|bb5 g5 f5 g5 g5 -|eb5 - - - eb5 -|g5 f5 eb5 f5 g5 -|f5 - ab5 - c6 -|bb5 ab5 g5 ab5 f5 -|g5 - - - g5 -|f5 - d5 - d5 -|eb5 - g5 - bb5 -|bb5 g5 f5 g5 g5 -|c6 - - - g5 -|bb5 - g5 - d5 -|ab5 - c6 - eb5 -|ab5 c6 ab5 ab5 f5 -|f5 ab5 f5 ab5 f5 d5|g5 - - - . .',
        lead2: '. . . . . .|. . . . . .|. . . . . .|. . . . . .|. . . . . .|. . . . . .|. . . . . .|. . . . . .|. . . . . .|. . . . . .|. . . . . .|. . . . . .|. . . . . .|. . . . . .|. . . . . .|. . g5 bb5 eb6 g6' },
      B: { ch: 'Ab|Bb7|Gm|Cm|Fm7|Bb7|Eb|Eb7|Ab|Abm|Eb|Cm|Fm7|Bb7|Eb|Bb7', bass: 'waltz2', comp: 'pah2', arp: 'harp3', pad: true, by: { lead: 'violin', harm: 'fairy' },
        lead: 'eb6 - - - c6 -|d6 - - - f6 -|d6 - - - bb5 -|eb6 - - - g5 -|ab5 - c6 - eb6 -|f6 - d6 - ab5 -|g5 - - - bb5 -|db6 - - - bb5 -|c6 - eb6 - ab6 -|b5 - eb6 - ab6 -|g6 - - - eb6 -|c6 - - - eb6 -|f6 - eb6 - c6 -|d6 - bb5 - f5 -|eb6 - - - - -|. . . . . .',
        lead2: '. . . . . .|. . . . . .|. . . . . .|. . . . . .|. . . . . .|. . . . . .|. . . . . .|. . . . . .|. . . . . .|. . . . . .|. . . . . .|. . . . . .|. . . . . .|. . . . . .|. . . . . .|. . bb5 c6 d6 f6' },
      // the ballerina turns: the box alone, a harp, a held breath
      C: { ch: 'Cm|G7|Cm|Fm|Bb7|Eb|Ab|G7|Cm|G7|Cm|Fm|Bb7|Eb|Fm7|Bb7', bass: 'lull', arp: 'drops', pad: true, by: { lead: 'box' },
        lead: 'c6 - eb6 - g6 -|f6 - d6 - b5 -|c6 - g5 - eb5 -|ab5 - c6 - f6 -|d6 - f6 - ab6 -|g6 - eb6 - bb5 -|c6 - eb6 - ab5 -|g5 - b5 - d6 -|g6 - f6 - eb6 -|d6 - b5 - g5 -|eb6 - d6 - c6 -|c6 - ab5 - f5 -|f5 - bb5 - d6 -|eb6 - bb5 - g5 -|ab5 - c6 - eb6 -|d6 - f6 - bb5 -' },
    },
    form: 'I A A2 B C A2 B A2', loop: 1,
  });

  // "Inside the Music Box": what plays in the little room behind the night door. The box alone, slowly, a lullaby in E flat, with a harp far behind it
  song('girlsroom-box', {
    beats: 3, bpm: 104, vol: 0.85, low8: 9, compAt: 60, arpAt: 63, padAt: 58,
    mix: { lead: [0.6, 0, 0.26, 0.08], harm: [0.36, 0.25, 0.24, 0], bass: [0.4, 0, 0.1, 0], arp: [0.4, -0.3, 0.22, 0], pad: [0.4, 0, 0.26, 0] },
    by: { lead: 'box', harm: 'cel', bass: 'cello', arp: 'harp', pad: 'silk' },
    sections: {
      A: { ch: 'Eb|Ab|Eb|Bb7|Eb|Ab|Bb7|Eb', bass: 'lull', arp: 'drops', lead: 'g5 - - - bb5 -|c6 - - - ab5 -|bb5 - g5 - eb5 -|f5 - - - - -|g5 - - - bb5 -|eb6 - c6 - ab5 -|bb5 - f5 - ab5 -|g5 - - - - -' },
      B: { ch: 'Cm|Gm|Ab|Eb|Fm7|Bb7|Eb|Eb', bass: 'lull', arp: 'drops', pad: true, lead: 'eb6 - - - g6 -|d6 - - - bb5 -|c6 - eb6 - ab5 -|bb5 - - - g5 -|ab5 - c6 - eb6 -|d6 - bb5 - f5 -|g5 - - - - -|. . . . . .' },
    },
    form: 'A B', loop: 0,
  });

  // Polish Party: "Sugar Pop". A toy piano and a music box chatter like friends doing their nails, plucked strings, a harp for a guitar; F and C
  song('girlsroom-7', {
    bpm: 126, low8: 9, compAt: 60, arpAt: 67, padAt: 57,
    mix: { lead: [0.84, 0, 0.13, 0.05], harm: [0.55, 0.3, 0.14, 0], lead2: [0.5, -0.32, 0.18, 0.08], bass: [0.42, 0, 0.03, 0], comp: [0.55, -0.28, 0.1, 0], arp: [0.42, 0.38, 0.14, 0], pad: [0.6, 0, 0.22, 0] },
    by: { lead: 'toypiano', harm: 'box', lead2: 'fairy', bass: 'cello', comp: 'harp', arp: 'plk', pad: 'silk' },
    sections: {
      I: { ch: 'F|G|C|G', bass: 'gav', comp: 'gav', lead: '. . . . . . . .|. . . . . . . .|. . . . . . . .|. . . . g5 a5 b5 d6' },
      A: { ch: 'F|G|Em|Am|Dm|G|C|C7', bass: 'hop', comp: 'offs',
        lead: 'a5 . c6 a5 . c6 f6 .|g6 - d6 . b5 - . .|g5 . b5 g5 . b5 e6 .|e6 - c6 . a5 - . .|f5 . a5 f5 . a5 d6 .|d6 - b5 . g5 a5 b5 .|c6 - e6 - g6 - e6 -|bb5 - - . . . . .', lead2: '. . . . . . . .|. . . . . . . .|. . . . . . . .|. . . . . . . .|. . . . . . . .|. . . . . . . .|. . . . . . . .|. . . . c6 e6 g6 .' },
      A2: { like: 'A', ch: 'F|G|Em|Am|Dm|G|C G|C', arp: 'blip', lead: { 6: 'e6 - g6 - d6 - b5 -', 7: 'c6 - - - . . . .' },
        harm: 'f5 . a5 f5 . a5 c6 .|d6 - b5 . g5 - . .|e5 . g5 e5 . g5 b5 .|c6 - a5 . e5 - . .|d5 . f5 d5 . f5 a5 .|b5 - g5 . d5 f5 g5 .|g5 - c6 - b5 - g5 -|e5 - - - . . . .' },
      B: { ch: 'Am|Em|F|C|Am|Em|F|G', bass: 'hop', comp: 'offs', arp: 'roll', pad: true, by: { lead: 'flute', harm: 'fairy' },
        lead: 'c6 - - e6 - - a6 -|g6 - - e6 - - b5 -|a5 - - c6 - - f6 -|e6 - - - c6 - g5 -|c6 - - e6 - - a6 -|g6 - - e6 - - g6 -|f6 - e6 - d6 - c6 -|d6 - - - g6 - . .' },
      C: { ch: 'Dm|G7|C|Am|Dm|G7|C|G', bass: 'stop', comp: 'off', by: { lead: 'box' },
        lead: 'f5 a5 d6 a5 f5 . . .|f5 b5 d6 b5 g5 . . .|e5 g5 c6 g5 e5 . . .|e5 a5 c6 a5 e5 . . .|a5 d6 f6 d6 a5 . . .|b5 d6 f6 d6 b5 . . .|c6 e6 g6 e6 c6 . . .|b5 . d6 . g6 . . .' },
    },
    form: 'I A A2 B A2 C B A2', loop: 1,
  });

  // Last Button Standing: "On Pointe". A celesta on the tips of its toes, plucked strings holding their breath; B minor
  song('girlsroom-8', {
    bpm: 140, low8: 9, compAt: 59, arpAt: 66, padAt: 57,
    mix: { lead: [0.7, 0, 0.17, 0.05], harm: [0.62, 0.3, 0.16, 0], lead2: [0.5, 0.34, 0.22, 0.08], bass: [0.42, 0, 0.05, 0], comp: [0.62, -0.32, 0.12, 0], arp: [0.42, 0.38, 0.17, 0], pad: [0.62, 0, 0.24, 0] },
    by: { lead: 'cel', harm: 'plk', lead2: 'box', bass: 'cello', comp: 'plk', arp: 'harp', pad: 'silk' },
    sections: {
      I: { ch: 'Bm|Bm|Em|F#7', bass: 'tip', comp: 'off', lead: '. . . . . . . .|. . . . . . . .|. . . . . . . .|. . . . f#5 bb5 c#6 e6' },
      A: { ch: 'Bm|Bm|Em|F#7|Bm|G|Em F#7|Bm', bass: 'gav', comp: 'gav',
        lead: 'b5 . d6 . f#6 . d6 .|f#6 - d6 . b5 - . .|e6 . g6 . e6 . b5 .|c#6 - bb5 . f#5 - . .|b5 . d6 . f#6 . b5 .|d6 - b5 . g5 - . .|g5 b5 e6 b5 bb5 c#6 e6 c#6|b5 - - . . . . .' },
      A2: { like: 'A', arp: 'tick', harm: 'f#5 . b5 . d6 . b5 .|d6 - b5 . f#5 - . .|b5 . e6 . b5 . g5 .|bb5 - f#5 . e5 - . .|f#5 . b5 . d6 . f#5 .|b5 - g5 . d5 - . .|e5 g5 b5 g5 f#5 bb5 c#6 bb5|f#5 - - . . . . .', lead2: '. . . . . . . .|. . . . . . . .|. . . . . . . .|. . . . . . . .|. . . . . . . .|. . . . . . . .|. . . . . . . .|. . . . f#5 b5 d6 f#6' },
      B: { ch: 'G|A|F#m|Bm|Em|A|D|F#7', bass: 'hop', comp: 'offs', arp: 'roll', pad: true, by: { lead: 'violin' },
        lead: 'd6 - - b5 - g5 b5 -|c#6 - - a5 - e5 a5 -|a5 - - c#6 - f#6 c#6 -|d6 - - - b5 - . .|e6 - - g6 - e6 b5 -|c#6 - - e6 - c#6 a5 -|d6 - - f#6 - a6 f#6 -|bb5 - c#6 - e6 - . .' },
      C: { ch: 'Bm|Em|F#7|F#7', bass: 'stop', by: { lead: 'box' }, lead: 'f#6 . . d6 . . b5 .|g6 . . e6 . . b5 .|e6 . . c#6 . . bb5 .|c#6 . bb5 . f#5 . . .' },
    },
    form: 'I A A2 B A2 C B A2', loop: 1,
  });

  // Butterfly Flight: "Paper Wings". A gliding waltz in F: harp waves, a long flute line, violins that lift it, the music box alone where he hangs in the air
  song('girlsroom-9', {
    beats: 3, bpm: 132, vol: 0.88, low8: 9, compAt: 60, arpAt: 60, padAt: 57,
    mix: { lead: [0.8, 0, 0.22, 0.06], harm: [0.5, 0.28, 0.2, 0], lead2: [0.46, -0.32, 0.25, 0.1], bass: [0.45, 0, 0.06, 0], comp: [0.42, -0.28, 0.14, 0], arp: [0.62, 0.26, 0.18, 0], pad: [0.72, 0, 0.26, 0] },
    by: { lead: 'flute', harm: 'fairy', lead2: 'cel', bass: 'cello', comp: 'plk', arp: 'harp', pad: 'silk' },
    sections: {
      I: { ch: 'F|Bb|F|C7', arp: 'twirl', bass: 'lull', pad: true, lead2: '. . . . . .|. . . . . .|. . . . . .|. . g5 bb5 c6 e6' },
      A: { ch: 'F|F|Dm|Dm|Bb|C|F|C7|F|Am|Dm|Bb|Gm|C7|F|C7', arp: 'harp3', bass: 'lull', pad: true,
        lead: 'c6 - - - f6 -|a6 - - - f6 -|d6 - - - f6 -|a5 - - - - -|bb5 - - - d6 -|g6 - - - e6 -|f6 - - - - -|. . c6 - e6 -|c6 - - - f6 -|e6 - - - c6 -|d6 - - - f6 -|d6 - - - bb5 -|bb5 - d6 - g6 -|e6 - - - c6 -|f6 - - - - -|. . . . . .',
        lead2: '. . . . . .|. . . . . .|. . . . . .|. . d6 - f6 -|. . . . . .|. . . . . .|. . . . . .|. . . . . .|. . . . . .|. . . . . .|. . . . . .|. . . . . .|. . . . . .|. . . . . .|. . . . . .|. . c6 e6 g6 bb6' },
      B: { ch: 'Bb|C|Am|Dm|Gm|C7|F|F7|Bb|Bbm|F|Dm|Gm7|C7|F|F', arp: 'twirl', bass: 'waltz2', comp: 'pah', pad: true, harm: true,
        lead: 'd6 - - - f6 -|e6 - - - g6 -|c6 - - - e6 -|f6 - - - d6 -|bb5 - - - d6 -|e6 - - - bb5 -|a5 - - - c6 -|eb6 - - - c6 -|d6 - f6 - bb6 -|db6 - f6 - bb6 -|a6 - - - f6 -|d6 - - - a5 -|bb5 - d6 - f6 -|e6 - g6 - c6 -|f6 - - - - -|. . . . . .' },
      C: { ch: 'Dm|Bb|F|C|Dm|Bb|Gm|C7', arp: 'drops', bass: 'lull', by: { lead: 'crystal' }, lead: 'a5 - d6 - f6 -|f6 - d6 - bb5 -|a5 - c6 - f6 -|e6 - c6 - g5 -|a5 - d6 - a6 -|f6 - d6 - bb5 -|g5 - bb5 - d6 -|e6 - c6 - bb5 -' },
    },
    form: 'I A B C A B', loop: 1,
  });

  // Don't Drop the Pearl: "Jewel Box Ballet". Careful steps on a tiny spinet and plucked strings, violins when it goes well, and pearls that roll down the stairs; A major
  song('girlsroom-10', {
    bpm: 118, low8: 9, compAt: 59, arpAt: 64, padAt: 57,
    mix: { lead: [0.86, 0, 0.17, 0.05], harm: [0.55, 0.28, 0.17, 0], lead2: [0.48, -0.32, 0.22, 0.08], bass: [0.42, 0, 0.05, 0], comp: [0.6, -0.3, 0.12, 0], arp: [0.55, 0.32, 0.17, 0], pad: [0.7, 0, 0.25, 0] },
    by: { lead: 'spinet', harm: 'cel', lead2: 'cel', bass: 'cello', comp: 'plk', arp: 'harp', pad: 'silk' },
    sections: {
      I: { ch: 'A|D|A|E7', bass: 'gav', comp: 'gav', arp: 'stroll', lead2: '. . . . . . . .|. . . . . . . .|. . . . . . . .|. . . . e5 g#5 b5 d6' },
      A: { ch: 'A|F#m|D|E7|A|C#m|D E7|A', bass: 'gav', comp: 'gav',
        lead: 'c#6 . e6 . a6 - e6 .|f#6 - c#6 . a5 - . .|d6 . f#6 . a6 - f#6 .|e6 - b5 . g#5 - . .|c#6 . e6 . a6 - e6 .|g#6 - e6 . c#6 - . .|f#6 - d6 a5 b5 - d6 -|c#6 - - - . . . .' },
      A2: { like: 'A', arp: 'stroll', lead: { 6: 'f#6 - d6 f#6 e6 - g#5 -', 7: 'a5 - - - . . . .' }, harm: 'a5 . c#6 . e6 - c#6 .|c#6 - a5 . f#5 - . .|a5 . d6 . f#6 - d6 .|b5 - g#5 . e5 - . .|a5 . c#6 . e6 - c#6 .|e6 - c#6 . g#5 - . .|d6 - a5 d6 b5 - e5 -|e5 - - - . . . .', lead2: '. . . . . . . .|. . . . . . . .|. . . . . . . .|. . . . . . . .|. . . . . . . .|. . . . . . . .|. . . . . . . .|. . . . c#6 e6 a6 .' },
      B: { ch: 'D|E|C#m|F#m|Bm|E7|A|A7', arp: 'roll', bass: 'two', comp: 'off', pad: true, by: { lead: 'flute' },
        lead: 'f#6 - - - d6 - a5 -|g#5 - - - b5 - e6 -|e6 - - - c#6 - g#5 -|a5 - - - c#6 - . .|d6 - - - f#6 - d6 -|b5 - - - e6 - d6 -|c#6 - e6 - a6 - - -|g6 - - - e6 - c#6 -' },
      C: { ch: 'F#m|D|Bm|E7|F#m|D|Bm|E7', bass: 'long', arp: 'glass', pad: true, by: { lead: 'harp' },
        lead: 'a6 f#6 c#6 a5 . . . .|a6 f#6 d6 a5 . . . .|f#6 d6 b5 f#5 . . . .|e6 b5 g#5 e5 . . . .|a5 c#6 f#6 a6 . . . .|a5 d6 f#6 a6 . . . .|f#5 b5 d6 f#6 . . . .|g#5 b5 d6 e6 g#6 - . .' },
    },
    form: 'I A A2 B C A2 B A2', loop: 1,
  });
})();
