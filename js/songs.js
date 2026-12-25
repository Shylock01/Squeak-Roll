// songs.js: the main menu's song. How a song is written: the top of js/band.js. Each room has its own file: js/songs-<room>.js.
(function () {
  const { song } = globalThis.MC;

  // "Squeak and Roll": a sunny shuffle he whistles himself, with ukulele, claps, a brass answer and a flute in the chorus
  song('menu', {
    bpm: 116, swing: 0.3, vol: 1, low8: 0, compAt: 60,
    mix: { lead: [1, 0, 0.13, 0], harm: [0.62, 0.22, 0.13, 0], lead2: [0.6, -0.3, 0.14, 0], bass: [0.9, 0, 0.02, 0], comp: [0.75, -0.35, 0.09, 0], pad: [0.5, 0, 0.16, 0], drum: [0.62, 0, 0.06, 0], perc: [1.1, 0.22, 0.08, 0] }, // no echo: it stumbles over the swing
    by: { lead: 'whistle', harm: 'clarinet', lead2: 'brass', bass: 'upright', comp: 'uke', pad: 'strings' },
    sections: {
      I: { ch: 'C|Am|F|G7', comp: 'strum', bass: 'two', drums: 'clap', lead: '. . . . . . . .|. . . . . . . .|. . . . . . . .|. . . . g5 a5 b5 d6' },
      A: { ch: 'C|E7|Am|C7|F|Fm|C A7|D7 G7', comp: 'strum', bass: 'walk', drums: 'shuffle',
        lead: 'g5 - e5 g5 - c6 - .|b5 - g#5 b5 - e5 - .|a5 - e5 a5 - c6 b5 a5|g5 - - - . . g5 g#5|a5 - f5 a5 - c6 - a5|g#5 - f5 g#5 - c6 - d6|e6 d6 c6 g5 a5 - g5 a5|c6 - a5 c6 b5 - - .' },
      A2: { like: 'A', ch: 'C|E7|Am|C7|F|Fm|C G7|C', lead: { 6: 'e6 d6 c6 a5 b5 - d6 -', 7: 'c6 - - - . . . .' }, drums: 'shuffle2', fill: true }, // the tune alone: no second whistle under it
      // whistle and flute together: a short call, and the brass answers
      B: { ch: 'F|G|Em|Am|F|G|C|G7', crash: true, comp: 'off', bass: 'bounce', drums: 'shuffle2', pad: true, by: { lead: 'sunny', harm: 'clarinet' },
        harm: 'a5 a5 . f5 . . . .|b5 b5 . g5 . . . .|b5 b5 . g5 . e5 . g5|a5 - - e5 - - . .|a5 a5 . f5 . . . .|b5 b5 . g5 . . . .|g5 - c6 - e5 - g5 -|b5 - - - . . . .',
        lead: 'c6 c6 . a5 . . . .|d6 d6 . b5 . . . .|e6 e6 . b5 . g5 . b5|c6 - - a5 - - . .|c6 c6 . a5 . . . .|d6 d6 . b5 . . . .|c6 - e6 - g5 - c6 -|d6 - - - . . . .',
        lead2: '. . . . a4 c5 f5 .|. . . . b4 d5 g5 .|. . . . . . . .|. . . . . . . .|. . . . f5 c5 a4 .|. . . . g5 d5 b4 .|. . . . . . . .|. . . . g4 b4 d5 f5' },
      B2: { like: 'B', ch: 'F|G|Em|Am|F|G|C|C', lead: { 5: 'd6 - b5 d6 - e6 d6 b5', 6: 'c6 - - - e6 - - -', 7: 'c6 - - - . . . .' }, harm: { 5: 'b5 - g5 b5 - c6 b5 g5', 6: 'g5 - - - c6 - - -', 7: 'g5 - - - . . . .' }, lead2: { 5: '. . . . . . . .', 7: '. . . . g5 . c5 .' } },
      // a quiet moment under the window
      C: { ch: 'Am|Em|F|C|Dm|A7|D7|G7', comp: 'half', bass: 'two', drums: 'hats', pad: true, by: { lead: 'music', comp: 'piano' }, fill: true,
        lead: 'e5 - - c5 - a4 - c5|d5 - b4 - g4 - - .|a4 - c5 - f5 - e5 c5|e5 - - - d5 - c5 .|f5 - - d5 - a4 - d5|g5 - e5 - c#5 - - .|f#5 - a5 - c6 - a5 f#5|g5 - - . g5 a5 b5 d6' },
    },
    form: 'I A A2 B A2 C B B2 A2', loop: 1,
  });
})();
