// songs-bedroom.js: the music of The Big Bedroom. 'bedroom' is the room's own song (race map quietly, all races with the whole band); 'bedroom-roam' is the calm song of Free Roam;
// each of the four key races has a song of its own under its level id. How a song is written: the top of js/band.js.
(function () {
  const { song } = globalThis.MC;

  // "Toy Box Parade": bright and bouncy, a hook on marimba and bells and a chorus that opens up wide
  song('bedroom', {
    bpm: 132, swing: 0.1, compAt: 59, arpAt: 67, pump: 0.25,
    mix: { lead: [1, 0, 0.24, 0.14], harm: [0.55, 0.3, 0.25, 0.08], lead2: [0.75, -0.25, 0.3, 0.16], bass: [0.85, 0, 0.02, 0], comp: [0.8, -0.35, 0.16, 0], arp: [0.62, 0.42, 0.25, 0.14], pad: [0.8, 0, 0.35, 0], drum: [0.6, 0, 0.08, 0], perc: [1.1, 0.2, 0.12, 0] },
    low: { drum: 0, bass: 0.75, perc: 0.7, lead: 0.85, harm: 0.7, comp: 0.9 }, // on the race map
    by: { lead: 'marimba', harm: 'marimba', lead2: 'glock', bass: 'slap', comp: 'uke', arp: 'kalimba', pad: 'strings' },
    sections: {
      I: { ch: 'G|C|G|D7', bass: 'pop', comp: 'offs', arp: 'roll', drums: 'clap', lead: '. . . . . . . .|. . . . . . . .|. . . . . . . .|. . . . . d5 e5 f#5', fill: true },
      A: { ch: 'G|Bm7|C|D|G|E7|Am7|D7', bass: 'pop', comp: 'offs', drums: 'pop', crash: true,
        lead: 'd5 g5 . b5 - a5 g5 .|d5 f#5 . a5 - g5 f#5 .|e5 g5 . c6 - b5 a5 g5|a5 - - f#5 - d5 - .|d5 g5 . b5 - a5 g5 .|e5 g#5 . b5 - d6 - b5|c6 . b5 a5 . g5 e5 g5|a5 - f#5 - d5 - . .' },
      A2: { like: 'A', ch: 'G|Bm7|C|D|G|E7|Am7 D7|G', crash: false, harm: true, arp: 'roll', lead: { 6: 'c6 . a5 c6 . b5 a5 f#5', 7: 'g5 - - - . . . .' }, lead2: '. . . . . . . .|. . . . . . . .|. . . . . . . .|. . . . . . a6 d6|. . . . . . . .|. . . . . . . .|. . . . . . . .|. . g5 b5 d6 g6 d6 .', fill: true },
      B: { ch: 'C|D|Bm7|Em|C|D|G|G7', bass: 'octave', comp: 'push', pad: true, drums: 'pop2', crash: true, arp: 'blip', by: { lead: 'synth', harm: 'synth', comp: 'piano' },
        lead: 'g5 - e6 - - d6 - c6|a5 - f#6 - - e6 - d6|b5 - d6 - - b5 - a5|g5 - - b5 - - e5 -|g5 - e6 - - d6 - c6|a5 - f#6 - - e6 - f#6|g6 - - d6 - b5 - d6|f6 - - - . . . .' },
      B2: { like: 'B', ch: 'C|D|Bm7|Em|C|D|Am7 D7|G', harm: true, crash: false, lead: { 6: 'e6 - c6 a5 c6 - a5 f#5', 7: 'g5 - - - . . . .' }, lead2: '. . . . . . . .|. . . . . . . .|. . . . . . . .|. . . . b5 e6 g6 .|. . . . . . . .|. . . . . . . .|. . . . . . . .|. . b5 d6 g6 . g6 .', fill: true },
      // little horns over a stomp
      C: { ch: 'Em|C|G|D|Em|C|Am7|D7', bass: 'skip', comp: 'charl', arp: 'run', drums: 'clap', by: { lead: 'trumpet', comp: 'piano' }, fill: true,
        lead: 'b5 . b5 . . g5 a5 b5|g5 - - - . . . .|b5 . b5 . . a5 g5 d5|a5 - - - . . . .|b5 . b5 . . d6 b5 g5|c6 - - b5 - g5 - .|a5 - c6 - e6 - c6 -|d6 - - - - - . .' },
      // the hook again, very softly, on the music box
      D: { like: 'A', by: { lead: 'music', comp: 'pizz' }, bass: 'long', comp: 'off', arp: 'glass', drums: 'hats', crash: false, pad: true, fill: true },
    },
    form: 'I A A2 B B2 C A2 B B2 D A2', loop: 1,
  });

  // "Sunday on the Rug": Free Roam's own song. Slow and roomy, only a few players: a plucked guitar strolling along, a kalimba that says something and then waits,
  // a clarinet now and then. Long rests on purpose: there is a room to look at
  song('bedroom-roam', {
    bpm: 80, swing: 0.12, vol: 0.86, arpAt: 57, compAt: 57, padAt: 50,
    mix: { lead: [1, 0.06, 0.34, 0.1], lead2: [0.5, 0.35, 0.45, 0.14], bass: [0.6, 0, 0.05, 0], comp: [0.5, -0.3, 0.26, 0], arp: [0.48, -0.28, 0.24, 0], pad: [0.42, 0, 0.4, 0], drum: [0.4, 0, 0.1, 0], perc: [0.55, 0.2, 0.16, 0] },
    by: { lead: 'kalimba', lead2: 'music', bass: 'upright', comp: 'uke', arp: 'uke', pad: 'strings' },
    sections: {
      I: { ch: 'DM7|GM7|DM7|GM7', arp: 'stroll', lead2: '. . . . . . . .|. . . . . . . .|. . . . . . . .|. . . . d6 - a5 -' },
      A: { ch: 'DM7|GM7|DM7|GM7|Bm7|Em7|G|A7', arp: 'stroll', bass: 'amble',
        lead: 'f#5 - - a5 - - - .|b5 - - a5 - - - .|f#5 - - e5 d5 - - -|. . . . . . . .|d5 - - f#5 - - - .|g5 - - f#5 e5 - - -|d5 - e5 - b4 - - -|. . . . . . . .' },
      A2: { like: 'A', ch: 'DM7|GM7|DM7|GM7|Bm7|Em7|G A7|DM7', drums: 'stroll', lead: { 5: 'g5 - - b5 a5 - g5 -', 6: 'd5 - g5 - e5 - c#5 -', 7: 'd5 - - - - - . .' }, lead2: '. . . . . . . .|. . . . . . . .|. . . . . . . .|. . b5 . d6 . f#6 -|. . . . . . . .|. . . . . . . .|. . . . . . . .|. . . . . . . .' },
      // the window: the clarinet takes a long breath over soft strings
      B: { ch: 'GM7|A|F#m7|Bm7|GM7|A|D|D', arp: 'stroll', bass: 'amble', drums: 'stroll', pad: true, by: { lead: 'clarinet' },
        lead: 'b4 - - - d5 - e5 -|c#5 - - - - - . .|a4 - - - c#5 - e5 -|d5 - - - - - . .|b4 - - - d5 - g5 -|e5 - - - c#5 - e5 -|d5 - - - a4 - - -|- - - - . . . .' },
      // just wandering: no tune, a few drops from the music box
      C: { ch: 'Bm7|GM7|D|A|Bm7|GM7|Em7|A7', arp: 'wander', bass: 'long', pad: true,
        lead2: '. . f#6 - . . d6 -|. . . . . . . .|. . a5 - . . d6 -|. . . . . . . .|. . b5 - . . f#6 -|. . . . . . . .|. . b5 - . . g5 -|. . . . . . . .' },
      A3: { like: 'A2', by: { lead: 'marimba' }, drums: 'none', pad: true },
    },
    form: 'I A A2 B C A A3 B C', loop: 1,
  });

  // Runaway Robo-Vac: a chase in a minor key, with a motor that never stops and beeping robot voices
  song('bedroom-7', {
    bpm: 160, compAt: 57, arpAt: 69, pump: 0.3,
    mix: { lead: [1, 0, 0.18, 0.16], harm: [0.6, 0.3, 0.2, 0.1], lead2: [0.8, -0.3, 0.2, 0.25], bass: [0.85, 0, 0.02, 0], comp: [0.9, -0.3, 0.15, 0], arp: [0.62, 0.4, 0.18, 0.2], pad: [0.85, 0, 0.35, 0], drum: [0.52, 0, 0.07, 0], perc: [1.1, 0.2, 0.1, 0] },
    by: { lead: 'chip', harm: 'chip', lead2: 'robot', bass: 'sub', comp: 'brass', arp: 'robot', pad: 'strings' },
    sections: {
      I: { ch: 'Dm|Dm|Bb|A7', bass: 'pulse', drums: 'chase', lead2: 'd5 . d5 . . . . .|f5 . f5 . . . . .|d5 . d5 . . . . .|c#5 . e5 . g5 . a5 .', comp: 'hits', fill: true },
      A: { ch: 'Dm|Dm|Bb|A7|Dm|Dm|Gm|A7', bass: 'drive', comp: 'charl', drums: 'chase', crash: true,
        lead: 'd5 . d5 f5 . d5 g5 f5|d5 . d5 a5 . g#5 g5 f5|d5 . d5 f5 . d5 bb5 a5|g5 - e5 c#5 - e5 a4 .|d5 . d5 f5 . d5 g5 f5|d5 . d5 a5 . c6 a5 f5|g5 bb5 . d6 - c6 bb5 g5|a5 . g5 e5 . c#5 e5 a5' },
      A2: { like: 'A', harm: true, arp: 'blip', drums: 'chase2', crash: false, fill: true },
      B: { ch: 'Gm|C7|F|Bb|Gm|A7|Dm|A7', bass: 'octave', comp: 'push', pad: true, drums: 'chase2', crash: true, by: { lead: 'trumpet', harm: 'trumpet' }, harm: true, fill: true,
        lead: 'd6 - - bb5 - g5 - bb5|c6 - - g5 - e5 - g5|a5 - - c6 - f6 - e6|d6 - - - bb5 - . .|d6 - - bb5 - g5 - d6|e6 - c#6 - a5 - g5 e5|f5 . a5 . d6 . f6 .|e6 - - - c#6 - a5 .', lead2: '. . . . . . . .|. . . . . . . .|. . . . . . . .|. . . . . . f6 d6|. . . . . . . .|. . . . . . . .|. . . . . . . .|. . . . . . . .' },
      // it comes closer: the machine talks to itself
      C: { ch: 'Dm|Eb|Dm|Eb|F|E7|A7|A7', bass: 'gallop', drums: 'stomp', arp: 'tick', comp: 'charl', by: { lead: 'robot' }, crash: true, fill: true,
        lead: 'd5 d5 . d5 . f5 . .|eb5 eb5 . eb5 . g5 . .|d5 d5 . d5 . a5 . .|eb5 eb5 . eb5 . bb5 . .|a5 a5 . f5 . c6 . a5|g#5 g#5 . e5 . b5 . g#5|a5 . c#6 . e6 . c#6 .|g6 . e6 . c#6 . a5 .' },
    },
    form: 'I A A2 B A2 C B', loop: 1,
  });

  // Lights Out: tiptoe music for the dark, clarinet and plucked strings, finger snaps and a celesta
  song('bedroom-8', {
    bpm: 104, swing: 0.32, compAt: 55, arpAt: 72,
    mix: { lead: [1.05, 0, 0.34, 0.14], harm: [0.5, 0.25, 0.3, 0], lead2: [0.8, 0.35, 0.45, 0.2], bass: [0.95, 0, 0.08, 0], comp: [0.6, -0.35, 0.28, 0], arp: [0.55, 0.4, 0.45, 0.2], pad: [0.7, 0, 0.45, 0], drum: [0.6, 0, 0.1, 0], perc: [0.9, 0.15, 0.25, 0] },
    by: { lead: 'clarinet', harm: 'clarinet', lead2: 'music', bass: 'upright', comp: 'pizz', arp: 'music', pad: 'strings' },
    sections: {
      I: { ch: 'Cm|Ab7|G7|G7', bass: 'tip', drums: 'tip', comp: 'charl', lead2: '. . . . . . g6 eb6|. . . . . . . .|. . . . . . f6 b5|. . . . . . . .' },
      A: { ch: 'Cm|Cm|Ab7|G7|Cm|Fm|D7 G7|Cm', bass: 'walk', comp: 'charl', drums: 'sneak',
        lead: '. . c5 . eb5 . g5 .|f#5 g5 - . . . eb5 .|. . c5 . eb5 . ab5 .|g5 - f5 d5 b4 - . .|. . c5 . eb5 . g5 .|ab5 - g5 f5 . c5 - .|f#5 . a5 . g5 . f5 b4|c5 - - . . . . .',
        lead2: '. . . . . . . .|. . . . g6 f#6 . .|. . . . . . . .|. . . . . . g6 d6|. . . . . . . .|. . . . . . . .|. . . . . . . .|. . . g5 . eb6 c6 .' },
      A2: { like: 'A', harm: true, drums: 'sneak2', lead: { 5: 'ab5 - c6 ab5 . f5 - .', 6: 'f#5 . a5 c6 b5 . g5 f5', 7: 'eb5 - c5 - . . . .' } },
      B: { ch: 'Fm|Bb7|Eb|Ab|Dm7b5|G7|Cm|G7', bass: 'walk', comp: 'off', pad: true, drums: 'sneak2', arp: 'glass', by: { lead: 'vibes', comp: 'piano' },
        lead: 'c6 - - ab5 - f5 ab5 -|bb5 - - f5 - d5 f5 -|g5 - - bb5 - eb5 - g5|c6 - - - ab5 - - .|. f5 . ab5 . c6 . ab5|b5 - g5 - f5 - d5 -|eb5 . g5 . c6 - - .|b5 . g5 . d5 . g4 .' },
      // stop... look... go on
      C: { ch: 'Cm|Cm|Fm|Fm|Cm|Ab7|G7|G7', bass: 'stop', comp: 'hey', drums: 'tip', by: { lead: 'pizz' },
        lead: 'c5 . c5 . . . . .|g5 f#5 f5 . . . . .|f5 . f5 . . . . .|c6 b5 bb5 . . . . .|g5 . eb5 . c5 . . .|. ab5 . f#5 . eb5 . c5|b4 . d5 . f5 . ab5 .|g5 - - . . . . .',
        lead2: '. . . . . c6 eb6 .|. . . . . . g6 .|. . . . . f6 ab6 .|. . . . . . c6 .|. . . . . . . .|. . . . . . . .|. . . . . . . .|. . . . . g6 f6 d6' },
    },
    form: 'I A A2 B A2 C B A', loop: 1,
  });

  // Marble Maze: fast ska with trumpets, and glass marbles rolling through every bar
  song('bedroom-9', {
    bpm: 156, compAt: 62, arpAt: 74,
    mix: { lead: [1, 0, 0.22, 0.08], harm: [0.7, 0.28, 0.22, 0], lead2: [0.8, -0.3, 0.22, 0.1], bass: [0.9, 0, 0.03, 0], comp: [0.9, -0.35, 0.14, 0], arp: [0.62, 0.42, 0.3, 0.14], pad: [0.7, 0, 0.35, 0], drum: [0.62, 0, 0.08, 0], perc: [1.1, 0.2, 0.12, 0] },
    by: { lead: 'trumpet', harm: 'trumpet', lead2: 'marimba', bass: 'upright', comp: 'organ', arp: 'glass', pad: 'strings' },
    sections: {
      I: { ch: 'D|G|D|A7', bass: 'ska', arp: 'marble', drums: 'march', comp: 'skank', lead: '. . . . . . . .|. . . . . . . .|. . . . . . . .|. . . . . a5 b5 c#6', fill: true },
      A: { ch: 'D|D|G|A|D|Bm|Em A|D', bass: 'ska', comp: 'skank', drums: 'ska', crash: true,
        lead: 'd6 . a5 d6 . f#6 - d6|b5 a5 f#5 d5 . . a5 .|b5 . g5 b5 . e6 - d6|c#6 - a5 - e5 - . .|d6 . a5 d6 . f#6 - d6|e6 d6 b5 f#5 . . b5 .|g5 b5 e6 . c#6 a5 e5 .|d5 - - . . a5 b5 c#6' },
      A2: { like: 'A', harm: true, drums: 'ska2', arp: 'marble', crash: false, lead: { 7: 'd6 - - - . . . .' }, lead2: '. . . . . . . .|. . . . . . d5 f#5|. . . . . . . .|. . . . . . a4 c#5|. . . . . . . .|. . . . . . . .|. . . . . . . .|. . . f#5 a5 d6 a5 .', fill: true },
      B: { ch: 'G|A|F#m|Bm|G|A|D|A7', bass: 'ska', comp: 'skank', drums: 'ska2', arp: 'blip', pad: true, crash: true, harm: true, fill: true,
        lead: 'd6 - - b5 . g5 b5 d6|e6 - - c#6 . a5 c#6 e6|f#6 - e6 c#6 - a5 - c#6|d6 - - - b5 - . .|d6 - - b5 . g5 b5 d6|e6 - - f#6 . e6 c#6 a5|d6 . a5 . f#5 . a5 .|c#6 - e6 - - - . .' },
      // down through the pipes: marimba and marbles
      C: { ch: 'Bm|F#m|G|D|Bm|E7|A|A7', bass: 'two', arp: 'marble', drums: 'march', comp: 'off', pad: true, by: { lead: 'marimba', comp: 'uke' }, fill: true,
        lead: 'f#5 - - d5 - b4 - d5|c#5 - - a4 - f#4 - .|b4 - d5 - g5 - f#5 d5|f#5 - - - . . . .|f#5 - - b5 - d6 - b5|b5 - g#5 - e5 - d5 -|c#5 . e5 . a5 . c#6 .|e6 - - - g6 - e6 c#6' },
    },
    form: 'I A A2 B A2 C B A2', loop: 1,
  });

  // Drum Solo: a rock song in E minor. He dances on the big drums, so the band leaves those to them. It follows the race bar by bar:
  // 2 bars of count-in, then the parts of js/levels/bedroom-10.js: seven of 4 bars and a last one of 5, each a bit faster (the speed comes from the race).
  song('bedroom-10', {
    led: true, bpm: 92, low8: 0, compAt: 40, arpAt: 64, drive: ['comp', 'riff', 'lead'],
    mix: { lead: [1, 0, 0.24, 0.2], harm: [0.7, 0.3, 0.3, 0], lead2: [0.9, 0.2, 0.3, 0], riff: [0.85, 0.3, 0.12, 0], bass: [0.9, 0, 0.02, 0], comp: [0.8, -0.32, 0.12, 0], arp: [0.6, 0.4, 0.2, 0.1], pad: [0.3, 0, 0.3, 0], drum: [0.7, 0, 0.08, 0], perc: [0.7, 0.2, 0.1, 0] },
    by: { lead: 'gtr', harm: 'organ', lead2: 'brass', riff: 'gtr', bass: 'sub', comp: 'gtr', arp: 'organ', pad: 'organ' },
    sections: {
      I: { ch: 'E5|E5', drums: 'count' },
      P1: { ch: 'Em|Em|G|A', bass: 'rock', drums: 'rock', riff: 'e3 - . e3 g3 - a3 -|g3 - e3 - . . d3 -|g3 - . g3 b3 - d4 -|a3 - g3 - e3 - d3 -' },
      P2: { like: 'P1', drums: 'rock2', pad: true, lead: 'b4 - - - . . . .|e5 - d5 b4 - - . .|d5 - - - b4 - . .|c#5 - e5 - - - . .', ch: 'Em|Em|G|A' },
      P3: { ch: 'C|D|Em|D', bass: 'rock', drums: 'rock2', comp: 'stabs', crash: true, compAt: 40, pad: true, lead: 'g4 - a4 b4 - c5 - -|a4 - b4 d5 - f#5 - -|g5 - - f#5 - e5 - b4|d5 - - - f#5 - a5 -' },
      P4: { ch: 'C|D|Em|B7', bass: 'hit', drums: 'hats', comp: 'hits', pad: true, by: { arp: 'organ' }, arp: 'music', lead2: 'c6 . . . . . . .|d6 . . . d6 . . .|. . . . e6 . . .|. . b5 . d#6 . f#6 .' },
      P5: { ch: 'Em|C|G|D', bass: 'drive', drums: 'rock2', comp: 'drive', crash: true, lead: 'b5 - - g5 a5 - b5 -|c6 - - b5 a5 - g5 -|b5 - - a5 g5 - d5 -|a5 - - - f#5 g5 a5 -' },
      P6: { ch: 'Em|G|A|C D', bass: 'rock', drums: 'rock2', comp: 'charl', arp: 'tick', riff: 'e3 e3 g3 e3 a3 e3 bb3 a3|g3 g3 b3 g3 d4 b3 a3 g3|a3 a3 c#4 a3 e4 c#4 b3 a3|c4 - g3 - d4 - a3 -', lead2: '. . . . . . . .|. . . . . . . .|. . . . . . . .|c6 . . . d6 . . .' },
      P7: { ch: 'Em|D|C|B7', bass: 'drive', drums: 'rock2', comp: 'drive', crash: true, // the guitar solo
        lead: 'e5 g5 b5 g5 e6 b5 g5 b5 e6 - d6 b5 a5 b5 g5 a5|f#5 a5 d6 a5 f#6 d6 a5 d6 f#6 - e6 d6 b5 a5 f#5 a5|g5 c6 e6 c6 g6 e6 c6 e6 g6 - f#6 e6 d6 c6 b5 a5|b5 - d#6 - f#6 - a6 - - f#6 d#6 b5 a5 f#5 d#5 b4' },
      P8: { ch: 'Em|C|G|D|E5', bass: 'drive', drums: 'rock2', comp: 'drive', crash: true, pad: true, harm: true, lead: 'b5 - e6 - - d6 b5 -|c6 - e6 - - d6 c6 -|b5 - d6 - - g6 d6 -|f#6 - e6 d6 e6 - f#6 -|e6 - - - - - - -', lead2: 'e6 - - . . . . .|e6 - - . . . . .|d6 - - . . . . .|d6 - - . a5 . b5 .|b5 - - - - - . .' },
    },
    form: 'I P1 P2 P3 P4 P5 P6 P7 P8', loop: 1,
  });
})();
