// songs-girlsroom.js: the music of the Girl's Bedroom. 'girlsroom' is the room's own song (race map quietly, the six main races with the whole band), 'girlsroom-roam' the calm song of Free Roam,
// and each of the four key races has a song of its own under its level id. How a song is written: the top of js/band.js.
(function () {
  const { song } = globalThis.MC;

  // "Strawberry Milk": a light swinging stroll in F, vibraphone and flute, brushes and a walking bass; the chorus opens up on strings
  song('girlsroom', {
    bpm: 122, swing: 0.24, compAt: 57, arpAt: 69, pump: 0.15,
    mix: { lead: [1.05, 0, 0.26, 0.06], harm: [0.5, 0.3, 0.25, 0], lead2: [0.62, -0.28, 0.3, 0.08], bass: [0.9, 0, 0.03, 0], comp: [0.72, -0.34, 0.16, 0], arp: [0.55, 0.4, 0.26, 0.06], pad: [0.72, 0, 0.36, 0], drum: [0.56, 0, 0.08, 0], perc: [1.05, 0.2, 0.12, 0] },
    low: { drum: 0, bass: 0.75, perc: 0.65, lead: 0.85, harm: 0.7, comp: 0.9 },
    by: { lead: 'vibes', harm: 'vibes', lead2: 'glock', bass: 'upright', comp: 'uke', arp: 'music', pad: 'strings' },
    sections: {
      I: { ch: 'F|Dm7|Gm7|C7', bass: 'two', comp: 'offs', drums: 'clap', lead: '. . . . . . . .|. . . . . . . .|. . . . . . . .|. . . . . g5 a5 bb5', fill: true },
      A: { ch: 'F|Dm7|Gm7|C7|F|D7|Gm7|C7', bass: 'bounce', comp: 'offs', drums: 'shuffle', crash: true,
        lead: 'c6 - a5 f5 - g5 a5 -|c6 - a5 f5 - d5 f5 -|bb5 - g5 d5 - f5 g5 -|e5 - g5 - c5 - . .|c6 - a5 f5 - g5 a5 c6|d6 - c6 a5 - f#5 a5 -|bb5 - a5 g5 - d5 g5 -|c6 - bb5 g5 e5 - . .' },
      A2: { like: 'A', ch: 'F|Dm7|Gm7|C7|F|D7|Gm7 C7|F', crash: false, harm: true, drums: 'shuffle2', lead: { 6: 'bb5 - g5 bb5 - g5 e5 g5', 7: 'f5 - - - . . . .' }, lead2: '. . . . . . . .|. . . . . . . .|. . . . . . . .|. . . . . . c6 e6|. . . . . . . .|. . . . . . . .|. . . . . . . .|. . a5 c6 f6 - c6 .', fill: true },
      B: { ch: 'Bb|C|Am7|Dm7|Bb|C|F|F7', bass: 'bounce', comp: 'push', pad: true, drums: 'shuffle2', crash: true, by: { lead: 'sunny', harm: 'clarinet', comp: 'piano' },
        lead: 'd6 - - bb5 - - f5 -|e6 - - c6 - - g5 -|c6 - - a5 - g5 e5 -|f5 - - a5 - - . .|d6 - - bb5 - d6 f6 -|e6 - - c6 - d6 e6 -|f6 - - - c6 - a5 -|eb6 - - c6 - a5 - .' },
      B2: { like: 'B', ch: 'Bb|C|Am7|Dm7|Bb|C|Gm7 C7|F', crash: false, harm: true, lead: { 6: 'd6 - bb5 d6 - c6 bb5 g5', 7: 'a5 - - f5 - - . .' }, lead2: '. . . . . . . .|. . . . . . . .|. . . . . . . .|. . . . . . a5 d6|. . . . . . . .|. . . . . . . .|. . . . . . . .|. . . . c6 f6 a6 .', fill: true },
      // the ballerina turns: a music box over plucked strings
      C: { ch: 'Dm|Am|Bb|F|Gm|Dm|Gm7|C7', bass: 'two', comp: 'off', drums: 'hats', pad: true, by: { lead: 'music', comp: 'pizz' }, fill: true,
        lead: 'd5 f5 a5 d6 - - a5 -|c5 e5 a5 c6 - - e5 -|d5 f5 bb5 d6 - - bb5 -|c5 f5 a5 c6 - - - -|d5 g5 bb5 d6 - - bb5 -|d5 f5 a5 d6 - - a5 -|bb5 - g5 - d5 - f5 -|e5 - - g5 - bb5 - .' },
    },
    form: 'I A A2 B B2 C A2 B B2 A2', loop: 1,
  });

  // "The Dust in the Window": Free Roam. Slow, few players, a phrase and then the same length of rest
  song('girlsroom-roam', {
    bpm: 76, swing: 0.08, vol: 0.84, arpAt: 58, compAt: 58, padAt: 50,
    mix: { lead: [1, 0.05, 0.36, 0.1], lead2: [0.46, 0.36, 0.45, 0.12], bass: [0.58, 0, 0.05, 0], comp: [0.42, -0.3, 0.3, 0], arp: [0.5, -0.26, 0.28, 0], pad: [0.4, 0, 0.42, 0], drum: [0.4, 0, 0.1, 0], perc: [0.5, 0.2, 0.18, 0] },
    by: { lead: 'music', lead2: 'glass', bass: 'upright', comp: 'pizz', arp: 'piano', pad: 'strings' },
    sections: {
      I: { ch: 'BbM7|EbM7|BbM7|F7', arp: 'wander', lead2: '. . . . . . . .|. . . . . . . .|. . . . . . . .|. . . . c6 - a5 -' },
      A: { ch: 'BbM7|EbM7|Gm7|Gm7|Cm7|BbM7|F7|F7', arp: 'stroll', bass: 'long',
        lead: 'd5 - - f5 - - - .|g5 - - bb5 - - - .|d5 - - f5 bb4 - - -|. . . . . . . .|eb5 - - g5 - - - .|f5 - - d5 - - - .|c5 - eb5 - a4 - - -|. . . . . . . .' },
      A2: { like: 'A', ch: 'BbM7|EbM7|Gm7|Gm7|Cm7|F7|BbM7|BbM7', bass: 'amble', lead: { 5: 'c5 - eb5 - f5 - a5 -', 6: 'bb5 - - - f5 - - -', 7: '. . . . . . . .' }, lead2: '. . . . . . . .|. . . . . . . .|. . . . . . . .|. . d6 - . . bb5 -|. . . . . . . .|. . . . . . . .|. . . . . . . .|. . f6 - . . d6 -' },
      B: { ch: 'EbM7|F|Dm7|Gm7|Cm7|F7|Bb|Bb', arp: 'stroll', bass: 'amble', pad: true, by: { lead: 'clarinet' },
        lead: 'g4 - - - bb4 - eb5 -|c5 - - - - - . .|f4 - - - a4 - d5 -|bb4 - - - - - . .|eb5 - - - g5 - eb5 -|c5 - - - a4 - c5 -|d5 - - - - - . .|. . . . . . . .' },
      C: { ch: 'Gm7|EbM7|Bb|F|Gm7|EbM7|Cm7|F7', arp: 'wander', bass: 'long', pad: true, lead2: '. . d6 - . . bb5 -|. . . . . . . .|. . f5 - . . bb5 -|. . . . . . . .|. . g5 - . . d6 -|. . . . . . . .|. . eb6 - . . c6 -|. . . . . . . .' },
      A3: { like: 'A2', by: { lead: 'vibes' }, pad: true, arp: 'wander' },
    },
    form: 'I A A2 B C A A3 B C', loop: 1,
  });

  // Polish Party: paint and dance. A cheeky disco strut in A minor with slap bass and a brass section
  song('girlsroom-7', {
    bpm: 124, compAt: 57, arpAt: 69, pump: 0.35,
    mix: { lead: [1, 0, 0.18, 0.08], harm: [0.6, 0.3, 0.2, 0], lead2: [0.72, -0.3, 0.2, 0.08], bass: [1, 0, 0.02, 0], comp: [0.72, -0.34, 0.12, 0], arp: [0.5, 0.4, 0.2, 0.1], pad: [0.6, 0, 0.32, 0], drum: [0.72, 0, 0.07, 0], perc: [1.05, 0.2, 0.1, 0] },
    by: { lead: 'clarinet', harm: 'clarinet', lead2: 'brass', bass: 'slap', comp: 'piano', arp: 'marimba', pad: 'strings' },
    sections: {
      I: { ch: 'Am|Am|Dm|E7', bass: 'octave', drums: 'pop', lead2: 'a4 . . a4 . c5 . .|. . . . . . . .|a4 . . a4 . d5 . .|g#4 . b4 . d5 . e5 .', fill: true },
      A: { ch: 'Am|Am|Dm|Am|F|G|Am|E7', bass: 'octave', comp: 'push', drums: 'pop2', crash: true,
        lead: 'a5 . a5 g5 . e5 . c5|e5 - - . . . . .|a5 . a5 f5 . d5 . f5|e5 - - . . . . .|a5 . a5 c6 . a5 . f5|b5 . b5 d6 . b5 . g5|c6 - b5 a5 - e5 a5 -|g#5 - - b5 - e5 . .', lead2: '. . . . . . . .|. . . e5 . a5 c6 .|. . . . . . . .|. . . e5 . a5 c6 .|. . . . . . . .|. . . . . . . .|. . . . . . . .|. . . . . . . .' },
      A2: { like: 'A', harm: true, arp: 'blip', crash: false, lead: { 6: 'c6 - a5 c6 - b5 g#5 -', 7: 'a5 - - - . . . .' }, ch: 'Am|Am|Dm|Am|F|G|F E7|Am', fill: true },
      B: { ch: 'F|G|C|Am|Dm|G|C|E7', bass: 'pop', comp: 'charl', drums: 'pop2', crash: true, pad: true, by: { lead: 'synth', harm: 'synth' }, harm: true, fill: true,
        lead: 'c6 - - a5 - f5 a5 -|d6 - - b5 - g5 b5 -|e6 - - g5 - c6 e6 -|c6 - - - a5 - . .|f6 - - d6 - a5 d6 -|d6 - - b5 - d6 f6 -|e6 - - - c6 - g5 -|g#5 - b5 - e6 - . .' },
      C: { ch: 'Am|Am|F|E7', bass: 'pulse', drums: 'clap', arp: 'tick', by: { lead: 'marimba' }, lead: 'a5 c6 e6 c6 a5 . . .|a5 c6 e6 c6 a5 . . .|a5 c6 f6 c6 a5 . . .|g#5 b5 e6 b5 g#5 . b5 .', fill: true },
    },
    form: 'I A A2 B A2 C B A2', loop: 1,
  });

  // Last Button Standing: on tiptoe, faster and faster. Plucked strings in E minor with a ticking marimba and a clock for a drum
  song('girlsroom-8', {
    bpm: 146, compAt: 55, arpAt: 71,
    mix: { lead: [1.15, 0, 0.26, 0.06], harm: [0.7, 0.3, 0.26, 0], lead2: [0.7, 0.32, 0.36, 0.1], bass: [0.95, 0, 0.05, 0], comp: [0.62, -0.35, 0.2, 0], arp: [0.5, 0.4, 0.3, 0.08], pad: [0.7, 0, 0.4, 0], drum: [0.56, 0, 0.1, 0], perc: [1.05, 0.15, 0.16, 0] },
    by: { lead: 'pizz', harm: 'pizz', lead2: 'glock', bass: 'upright', comp: 'marimba', arp: 'marimba', pad: 'strings' },
    sections: {
      I: { ch: 'Em|Em|C|B7', bass: 'tip', drums: 'tip', arp: 'tick', lead: '. . . . . . . .|. . . . . . . .|. . . . . . . .|. . . . b4 d#5 f#5 a5' },
      A: { ch: 'Em|Em|Am|B7|Em|C|Am B7|Em', bass: 'bounce', comp: 'off', drums: 'march', crash: true,
        lead: 'e5 g5 b5 . g5 b5 . .|e6 - b5 . g5 - . .|c6 b5 a5 . e5 a5 . .|b5 a5 f#5 . d#5 - . .|e5 g5 b5 . g5 b5 . .|e6 - c6 . g5 - . .|a5 c6 e6 c6 b5 a5 f#5 d#5|e5 - - . . . . .' },
      A2: { like: 'A', harm: true, arp: 'tick', crash: false, lead2: '. . . . . . . .|. . . . . . g5 b5|. . . . . . . .|. . . . . . f#5 b5|. . . . . . . .|. . . . . . c6 e6|. . . . . . . .|. . . g5 b5 e6 . .', fill: true },
      B: { ch: 'G|D|Em|Bm|C|G|Am|B7', bass: 'skip', comp: 'push', drums: 'chase', pad: true, crash: true, by: { lead: 'chip', comp: 'pizz' }, fill: true,
        lead: 'b5 - - d6 - b5 g5 -|a5 - - f#5 - d5 f#5 -|g5 - - b5 - e6 b5 -|d6 - - - b5 - . .|c6 - - e6 - c6 g5 -|b5 - - d6 - b5 g5 -|a5 - - c6 - e6 c6 -|b5 - d#6 - f#6 - . .' },
      C: { ch: 'Em|F#m7b5|B7|B7', bass: 'stop', drums: 'tip', by: { lead: 'marimba' }, lead: 'e5 . . g5 . . b5 .|a5 . . c6 . . e6 .|d#6 . . b5 . . f#5 .|a5 . f#5 . d#5 . b4 .', fill: true },
    },
    form: 'I A A2 B A2 C B A2', loop: 1,
  });

  // Butterfly Flight: wide open. Long lines for strings, flute and horn over a rolling piano, in D
  song('girlsroom-9', {
    bpm: 104, compAt: 57, arpAt: 62, padAt: 54,
    mix: { lead: [1.05, 0, 0.36, 0.08], harm: [0.55, 0.3, 0.34, 0], lead2: [0.6, -0.3, 0.4, 0.1], bass: [0.8, 0, 0.06, 0], comp: [0.6, -0.3, 0.2, 0], arp: [0.62, 0.3, 0.26, 0.06], pad: [0.8, 0, 0.42, 0], drum: [0.4, 0, 0.12, 0], perc: [0.8, 0.2, 0.18, 0] },
    by: { lead: 'synth', harm: 'synth', lead2: 'glock', bass: 'upright', comp: 'uke', arp: 'piano', pad: 'strings' },
    sections: {
      I: { ch: 'D|G|D|A7', arp: 'run', pad: true, bass: 'long', lead2: '. . . . f#6 - d6 -|. . . . . . . .|. . . . a5 - d6 -|. . . . . . . .' },
      A: { ch: 'D|Bm7|G|A|D|F#m|G|A7', arp: 'run', bass: 'amble', pad: true, drums: 'stroll',
        lead: 'a5 - - - d6 - - -|b5 - - - f#5 - a5 -|b5 - - - d6 - g5 -|a5 - - - - - . .|a5 - - - d6 - f#6 -|e6 - - - c#6 - a5 -|b5 - - d6 - - b5 -|c#6 - - - e6 - . .' },
      A2: { like: 'A', ch: 'D|Bm7|G|A|D|F#m|G A7|D', harm: true, drums: 'clap', lead: { 6: 'b5 - d6 - c#6 - e6 -', 7: 'd6 - - - - - . .' }, lead2: '. . . . . . . .|. . . . . . . .|. . . . . . . .|. . . . c#6 - e6 -|. . . . . . . .|. . . . . . . .|. . . . . . . .|. . . . a5 d6 f#6 -' },
      B: { ch: 'G|A|F#m|Bm|Em|A|D|D7', arp: 'roll', bass: 'pop', comp: 'offs', pad: true, drums: 'pop', crash: true, by: { lead: 'sunny' }, fill: true,
        lead: 'd6 - - g6 - - f#6 -|e6 - - c#6 - - a5 -|c#6 - - f#6 - - e6 -|d6 - - - b5 - - -|g5 - b5 - e6 - - -|e6 - c#6 - a5 - - -|d6 - - f#6 - - a5 -|c6 - - - d6 - . .' },
      C: { ch: 'Bm|G|D|A|Bm|G|Em7|A7', arp: 'glass', bass: 'long', pad: true, by: { lead: 'clarinet', arp: 'music' }, lead: 'f#5 - - - b5 - - -|d6 - - - b5 - - -|a5 - - - f#5 - - -|e5 - - - - - . .|f#5 - - - b5 - d6 -|g5 - - - b5 - - -|e5 - g5 - b5 - d6 -|c#6 - - - e6 - . .' },
    },
    form: 'I A A2 B C A2 B', loop: 1,
  });

  // Don't Drop the Pearl: a parade by lamplight. An organ calls, trumpets answer, hands clap; G major, a grin in every bar
  song('girlsroom-10', {
    bpm: 130, compAt: 57, arpAt: 67, pump: 0.25,
    mix: { lead: [0.95, 0, 0.16, 0], harm: [0.5, 0.28, 0.16, 0], lead2: [0.62, -0.3, 0.16, 0], riff: [0.6, -0.26, 0.12, 0], bass: [0.95, 0, 0.02, 0], comp: [0.55, -0.36, 0.1, 0], arp: [0.4, 0.36, 0.2, 0], pad: [0.55, 0, 0.26, 0], drum: [0.72, 0, 0.07, 0], perc: [1.1, 0.2, 0.12, 0] },
    by: { lead: 'trumpet', harm: 'brass', riff: 'organ', bass: 'slap', comp: 'organ', arp: 'marimba', pad: 'strings' },
    sections: {
      I: { ch: 'G|C|G|D', bass: 'stop', drums: 'clap', lead: '. . . . . . . .|. . . . . . . .|. . . . . . . .|. . . . d5 e5 f#5 a5', riff: 'd4 g4 b4 d5 . b4 d5 .|e4 g4 c5 e5 . c5 e5 .|d4 g4 b4 d5 . b4 g4 .|f#4 a4 d5 . . . . .', fill: true },
      A: { ch: 'G|Em|C|D|G|Em|C D|G', bass: 'pop', comp: 'offs', drums: 'march', crash: true,
        lead: 'd5 g5 . g5 a5 b5 . .|b5 a5 g5 . e5 - . .|e5 g5 . g5 a5 c6 . .|b5 a5 . f#5 d5 - . .|d5 g5 . g5 a5 b5 . d6|b5 - g5 . e5 g5 b5 .|c6 b5 g5 e5 f#5 - a5 -|g5 - - . . . . .',
        riff: '. . . . . . d5 b4|. . . . . . g4 b4|. . . . . . e5 c5|. . . . . . a4 d5|. . . . . . . .|. . . . . . . .|. . . . . . . .|. . . g4 b4 d5 g5 .' },
      A2: { like: 'A', drums: 'pop2', bass: 'octave', harm: true, crash: false, lead: { 3: 'd6 a5 . f#5 d5 - . .', 7: 'g5 - b5 - g5 - . .' }, riff: { 7: '. . . . . . . .' }, fill: true },
      B: { ch: 'C|D|Bm|Em|Am|D|G|D7', bass: 'drive', comp: 'push', arp: 'run', drums: 'pop2', pad: true, crash: true, by: { lead: 'synth', harm: 'synth' }, harm: true, fill: true, riff: '. . . . . . . .|. . . . . . . .|. . . . . . . .|. . . . . . . .|. . . . . . . .|. . . . . . . .|. . . . . . . .|. . . . . . . .',
        lead: 'e5 - g5 - c6 - b5 g5|a5 - - f#5 d5 - - .|d5 - f#5 - b5 - f#5 d5|g5 - - b5 e5 - . .|c6 - a5 e5 a5 - c6 -|a5 - f#5 a5 d6 - - -|b5 - g5 - d5 - g5 -|a5 - - - f#5 - . .' },
      C: { ch: 'Em|C|G|D', bass: 'hit', drums: 'clap', by: { lead: 'clarinet' }, lead: 'e4 . g4 . b4 - g4 .|e4 . g4 . c5 - . .|d4 . g4 . b4 - d5 .|a4 . f#4 . d5 - . .', riff: '. . . . . . e5 .|. . . . . . e5 .|. . . . . . g5 .|. . . . . . a5 .', fill: true },
    },
    form: 'I A A2 B C A2 B', loop: 1,
  });
})();
