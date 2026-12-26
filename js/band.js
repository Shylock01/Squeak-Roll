// band.js: the band that plays the songs: recorded instruments (js/snd/*.js, see CREDITS.md) and a few electronic ones, with WebAudio. A song is written as text (js/songs.js, js/songs-<room>.js):
//   MC.song('id', { bpm, swing, mix: { channel: [volume, left/right -1..1, reverb, echo] }, low: { channel: volume }, by: {...}, sections: { A: {...} }, form: 'I A A2 B', loop: 1 })
//   section: { ch: 'G|D/F#|Em7|C D7', bars of chords; a bar can hold two or four
//     lead: 'd5 g5 . b5 - a5 g5 . | ...'  4, 8 or 16 letters a bar: a note, - holds it, . is silence. lead2, riff: the same, for a second voice
//     harm: 'e5 - c5 ...'  the second voice, written out: the lead's own rhythm, a third or sixth below, moving with it (true: a rough one made from the chords);  bass, comp, arp, pad, drums: the names of patterns below
//     like: 'A', lead: { 7: 'c6 - - - . . . .' }  the same as A but for those bars;  fill: true  a drum roll in the last bar }
//   by: { lead: 'whistle', harm: 'whistle', bass: 'upright', comp: 'uke', arp: 'kalimba', pad: 'strings' }: who plays what (a section may change it with its own `by`)
//   led: true  the song does not run by itself: a beat race (js/drums.js) calls every eighth note
//   low: how loud each channel is while the song plays quietly (on the race map); the rest of the band comes in when the race starts
// MC.compileSong(def) needs no sound: tools/songs.js uses it to look for wrong notes.
(function () {
  const MC = (globalThis.MC = globalThis.MC || {});
  const SEMI = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }, hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const midi = (s) => { const q = /^([a-g])([#b]?)(-?\d)$/.exec(s); if (!q) throw new Error('note? ' + s); return SEMI[q[1]] + (q[2] === '#' ? 1 : q[2] === 'b' ? -1 : 0) + 12 * (+q[3] + 1); };
  const KIND = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], M7: [0, 4, 7, 11], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9], 9: [0, 4, 7, 10, 14], add9: [0, 4, 7, 14], dim: [0, 3, 6, 9], m7b5: [0, 3, 6, 10], sus4: [0, 5, 7], aug: [0, 4, 8], 5: [0, 7] };
  const chord = (s) => { const q = /^([A-G])([#b]?)([^/]*)(?:\/([A-G])([#b]?))?$/.exec(s); if (!q || !KIND[q[3]]) throw new Error('chord? ' + s); const pc = (l, k) => (SEMI[l.toLowerCase()] + (k === '#' ? 1 : k === 'b' ? 11 : 0)) % 12, r = pc(q[1], q[2]); return { name: s, root: r, bass: q[4] ? pc(q[4], q[5]) : r, tones: KIND[q[3]], pcs: KIND[q[3]].map((k) => (r + k) % 12) }; };
  const voice = (c, lo) => { const s = new Set(); for (const p of c.pcs) s.add(lo + ((p - lo) % 12 + 12) % 12); return [...s].sort((a, b) => a - b); }; // the chord's notes within one octave: neighbours stay close to each other

  // ---------- patterns: 16 letters = one bar ----------
  // bass: R root, 3 third, 5 fifth, 7 seventh, 8 octave, < half a tone below the next root, r root an octave down; - holds
  const BASS = { two: 'R--.....5--.....', bounce: 'R-..5.8.R-..5.8.', walk: 'R---3---5---<---', skip: 'R--.R.5-8--.5.<.', drive: 'R.R.8.R.R.5.7.8.', pop: 'R--R..8.R--R5.8.', octave: 'R.8.R.8.R.8.R.8.', long: 'R-------------..', rock: 'R-R-R-R-R-R-5-<-', gallop: 'R.RRR.RRR.RR8.5.', ska: 'R---5---8---5-<-', tip: 'R.......5.......', amble: 'R-----..5---....', stop: 'R.......R.......', pulse: 'R.R.R.R.R.R.R.R.', hit: 'R-..............' };
  // comp: x short, X short and strong, o rings on
  const COMP = { off: '....x.......x...', offs: '..x...x...x...x.', skank: '..X...X...X...X.', strum: 'o..x..xxo..x..xx', stabs: 'X.....X.....X...', push: 'X..X..X...X.X...', long: 'o...............', half: 'o.......o.......', chug: 'XxxxXxxxXxxxXxxx', drive: 'X.xxX.xxX.xxX.xx', charl: 'X.....X.........', hey: '........X...X...', hits: 'X...............' };
  const ARP = { roll: '0.1.2.3.4.3.2.1.', run: '0123432101234321', marble: '4210421042104210', music: '0.2.4.2.1.3.4.3.', glass: '0..2..4..3..1..2', tick: '..2...4...3...1.', stroll: '0...2...4...2.1.', wander: '0...3...2.......', blip: '0.40.24.0.40.24.' };
  // drums: k kick, s snare, c clap, h hat, o open hat, t tambourine, w wood block, n finger snap, b brush, m tom, r shaker; X loud, x normal, - soft
  const DRUMS = {
    none: {}, pop: { k: 'X.....x.X.......', s: '....X.......X..-', h: 'x.x.x.x.x.x.x.x.', r: '-.--.-.--.-.--.-' }, pop2: { k: 'X..x..x.X..x....', s: '....X.......X..-', c: '....x.......x...', h: 'x.-xx.-xx.-xx.-x', o: '..............x.', t: '....x.......x...' },
    shuffle: { k: 'X.......X.....x.', s: '....X.......X...', h: 'x...x.x.x...x.x.', b: '..-...-...-...-.' }, shuffle2: { k: 'X.....x.X.....x.', s: '....X.......X...', c: '....X.......X...', h: 'x.x.x.x.x.x.x.x.', t: '..x...x...x...x.' }, clap: { c: '....X.......X...', r: 'x.-.x.-.x.-.x.-.', w: 'x.....x.........' },
    chase: { k: 'X...X...X...X...', s: '....X..-.-..X..x', h: '..x...x...x...x.', r: 'x-x-x-x-x-x-x-x-' }, chase2: { k: 'X...X...X..xX...', s: '....X..-.-..X.xx', c: '....x.......x...', h: 'x-X-x-X-x-X-x-X-', o: '..x...x...x...x.' }, stomp: { k: 'X..X..X.X..X..X.', m: '......x.......xx', r: 'x-x-x-x-x-x-x-x-' },
    sneak: { n: '....X.......X...', b: 'x...x.-.x...x.-.', w: '..............-.' }, sneak2: { k: 'x.........x.....', n: '....X.......X...', b: 'x...x.-.x...x.-.', h: '....-.......-...', w: '..-.......-.....' }, tip: { w: 'x.......x.......', n: '....x.......x...' },
    ska: { k: 'x...X...x...X...', s: '....X.......X...', h: 'x.X.x.X.x.X.x.X.' }, ska2: { k: 'X...X...X...X...', s: '....X..-.-..X...', o: '..x...x...x...x.', h: 'x...x...x...x...', t: '..x...x...x...x.' }, march: { k: 'X.......X.......', s: '....x.xx....x.xx', w: 'x.x.x.x.x.x.x.x.' },
    rock: { k: 'x.......x.......', h: 'X.x.X.x.X.x.X.x.' }, rock2: { k: 'x.......x.......', h: 'X.x.X.x.X.x.X.x.', t: '....x.......x...', o: '..............x.' }, hats: { h: 'x.-.x.-.x.-.x.-.' }, stroll: { b: 'x...-...x...-.-.', w: '..........-.....' }, count: { w: 'X...X...X...X...', h: 'X...X...X...X...' },
  };
  const FILL = { s: '....X...x.xxXxXX', k: 'X...X...X...X...', m: '........x..x..x.' };

  // ---------- from text to a list of notes: steps[i] = [{ c channel, p player, m midi, v strength, n length in sixteenths }] ----------
  function compile(def) {
    if (def.done) return def.done; const steps = [], info = [], starts = [];
    const S = {}, get = (id) => { if (S[id]) return S[id]; const q = def.sections[id]; if (!q) throw new Error('section? ' + id); const b = q.like ? get(q.like) : {}, o = { ...b, ...q, by: { ...b.by, ...q.by } }; const cut = (x) => x.split('|').map((y) => y.trim());
      for (const k of ['ch', 'lead', 'lead2', 'riff', 'harm']) { if (typeof q[k] === 'string') o[k] = cut(q[k]); else if (q[k] && typeof q[k] === 'object' && !Array.isArray(q[k])) { o[k] = [...(b[k] || [])]; for (const i in q[k]) o[k][i] = q[k][i]; } } o.ch = o.ch.map((c) => (Array.isArray(c) ? c : c.split(/\s+/).map(chord))); return (S[id] = o); };
    const form = def.form.split(/\s+/); form.forEach((id, fi) => {
      starts.push(steps.length); const s = get(id), N = s.ch.length, base = steps.length, by = { ...def.by, ...s.by }, next = get(form[(fi + 1) % form.length]).ch[0][0], at = (bar, k) => (bar >= N ? next : s.ch[bar][Math.floor((k * s.ch[bar].length) / 16)]);
      for (let i = 0; i < N * 16; i++) { steps.push([]); info.push({ sec: id, bar: i >> 4, chord: at(i >> 4, i % 16).name }); }
      const put = (i, c, m, v, n, p = by[c]) => { if (i < N * 16 && p) steps[base + i].push({ c, p, m, v, n }); };
      const line = (bars, c, vol) => { // a melody
        const T = []; for (let b = 0; b < N; b++) { const w = (bars[b % bars.length] || '.').split(/\s+/); if (16 % w.length) throw new Error(`${def.id} ${id} ${c} bar ${b + 1}: ${w.length} letters`); w.forEach((x) => { T.push(x); for (let j = 1; j < 16 / w.length; j++) T.push(x === '.' ? '.' : '-'); }); }
        for (let i = 0; i < T.length; i++) { if (T[i] === '.' || T[i] === '-') continue; let n = 1; while (i + n < T.length && T[i + n] === '-') n++; const m = midi(T[i]), k = i % 16, v = vol * (k % 8 === 0 ? 1.08 : k % 4 === 0 ? 1 : 0.9); put(i, c, m, v, n);
          if (c === 'lead' && s.harm === true) { const h = at(i >> 4, k); for (let d = 3; d < 10; d++) if (h.pcs.includes((m - d) % 12)) { put(i, 'harm', m - d, v * 0.8, n); break; } } }
      };
      if (s.lead) line(s.lead, 'lead', 1); if (s.lead2) line(s.lead2, 'lead2', 1); if (Array.isArray(s.harm)) line(s.harm, 'harm', 0.8); if (s.riff) line(s.riff, 'riff', 1);
      for (let b = 0; b < N; b++) {
        const last = b === N - 1, B = BASS[s.bass], C = COMP[s.comp], A = ARP[s.arp], D = { ...DRUMS[s.drums || 'none'], ...(s.fill && last ? FILL : 0) };
        for (let k = 0; k < 16; k++) {
          const i = b * 16 + k, c = at(b, k), first = k === 0 || at(b, k - 1) !== c;
          if (B && ((B[k] !== '.' && B[k] !== '-') || (first && k))) { let n = 1; while (k + n < 16 && B[k + n] === '-' && at(b, k + n) === c) n++; const lo = 33 + (def.low8 || 0), r = lo + ((c.bass - lo) % 12 + 12) % 12, q = first && k ? 'R' : B[k], nx = at(b + (k > 11 ? 1 : 0), (k + 4) % 16), t = c.tones; if (q === '-' || q === '.') continue;
            const m = q === 'R' ? r : q === '3' ? r + (c.bass === c.root ? t[1] : 3) : q === '5' ? r + (c.bass === c.root ? (t[2] || 7) : 7) : q === '7' ? r + (t[3] === 11 ? 11 : 10) : q === '8' ? r + 12 : q === '<' ? (() => { const g = lo + ((nx.bass - lo) % 12 + 12) % 12; return g < r ? g + 1 : g - 1; })() : r; put(i, 'bass', m, k % 8 === 0 ? 1 : 0.86, n); }
          if (C && C[k] !== '.') { let n = 1; if (C[k] === 'o') while (k + n < 16 && C[k + n] === '.' && at(b, k + n) === c) n++; voice(c, s.compAt || def.compAt || 57).forEach((m, j) => put(i, 'comp', m, (C[k] === 'X' ? 1 : C[k] === 'o' ? 0.9 : 0.7) * (j ? 0.9 : 1), C[k] === 'o' ? n : C[k] === 'X' ? 1.6 : 1.1)); }
          if (A && A[k] !== '.') { const w = voice(c, s.arpAt || def.arpAt || 69), z = +A[k]; put(i, 'arp', w[z % w.length] + 12 * Math.floor(z / w.length), k % 4 ? 0.8 : 1, 2); }
          if (s.pad && first) { let n = 1; while (k + n < 16 && at(b, k + n) === c) n++; voice(c, s.padAt || def.padAt || 55).forEach((m) => put(i, 'pad', m, 1, n)); }
          for (const d in D) { const z = D[d][k]; if (z && z !== '.') put(i, /[ksmoc]/.test(d) ? 'drum' : 'perc', 0, z === 'X' ? 1 : z === 'x' ? 0.72 : 0.36, 1, d); }
          if (s.crash && i === 0) put(i, 'drum', 0, 1, 1, 'z');
        }
      }
    });
    return (def.done = { steps, info, starts, form, loop: starts[def.loop || 0] || 0, bpm: def.bpm, swing: def.swing || 0 });
  }

  // ---------- recorded instruments ----------
  // js/snd/<name>.js calls MC.snd(name, [[note, how hard (0 soft, 1 loud), start, length], ...], mp3 as text); it is fetched when a song needs it
  const SND = {}; MC.snd = (name, idx, b64) => { SND[name] = { idx, b64 }; };
  const files = {}, fetchSnd = (name) => files[name] || (files[name] = new Promise((ok, no) => { if (SND[name]) return ok(); const e = document.createElement('script'); e.src = 'js/snd/' + name + '.js'; e.onload = () => (SND[name] ? ok() : no()); e.onerror = () => { delete files[name]; no(); }; document.head.append(e); }));
  // each player: one or more recordings together. k: name, up: moved by so many halftones, v volume, ring: a struck or plucked sound that is not cut short, a attack, r release, vib: trembles on long notes,
  // low: use a recording this many halftones lower (a smaller, cuter voice), min/max: only for these notes, dull: how dark the soft notes are
  const REAL = {
    whistle: [{ k: 'whistle', v: 1.05, a: 0.015, r: 0.09, vib: 0.006 }], marimba: [{ k: 'marimba', v: 1.25, ring: 1 }, { k: 'glock', up: 12, v: 0.09, ring: 1, max: 88 }], glock: [{ k: 'glock', v: 0.9, ring: 1 }], music: [{ k: 'mbox', v: 1.1, ring: 1 }],
    kalimba: [{ k: 'kalimba', v: 1.2, ring: 1 }], glass: [{ k: 'celesta', v: 1.1, ring: 1 }, { k: 'glock', v: 0.22, ring: 1 }], uke: [{ k: 'nylon', v: 1.15, r: 0.12, strum: 1 }], pizz: [{ k: 'pizz', v: 1, ring: 1 }],
    trumpet: [{ k: 'trumpet', v: 1, a: 0.008, r: 0.09, vib: 0.004 }, { k: 'brass', up: -12, v: 0.22, a: 0.01, r: 0.08 }], brass: [{ k: 'brass', v: 1.2, a: 0.006, r: 0.09 }],
    synth: [{ k: 'strings', v: 0.95, a: 0.02, r: 0.2 }, { k: 'flute', v: 0.5, a: 0.015, r: 0.12 }, { k: 'trumpet', up: -12, v: 0.3, a: 0.01, r: 0.1 }], chip: [{ k: 'clean', up: -12, v: 1.05, r: 0.12 }, { k: 'clean', v: 0.4, r: 0.1, max: 82 }, { synth: 'chip', v: 0.22 }],
    clarinet: [{ k: 'clar', v: 0.9, a: 0.012, r: 0.09, vib: 0.003 }], vibes: [{ k: 'vibes', v: 1, r: 0.5 }], sunny: [{ k: 'whistle', v: 0.85, a: 0.015, r: 0.09, vib: 0.005 }, { k: 'flute', v: 0.6, a: 0.012, r: 0.1 }], organ: [{ k: 'organ', v: 1.15, a: 0.006, r: 0.06 }],
    piano: [{ k: 'piano', v: 1.25, r: 0.16 }], strings: [{ k: 'strings', v: 0.42, a: 0.07, r: 0.35 }], upright: [{ k: 'abass', v: 1.2, r: 0.08 }], slap: [{ k: 'ebass', v: 1, r: 0.06 }], sub: [{ k: 'pbass', v: 0.95, r: 0.05 }, { synth: 'sub', v: 0.3 }],
    gtr: [{ k: 'over', v: 0.95, r: 0.09, min: 66, vib: 0.004 }, { k: 'dist', v: 0.7, r: 0.06, max: 65 }], robot: [{ synth: 'robot', v: 1 }], tuba: [{ synth: 'tuba', v: 1 }],
  };
  const needs = (def) => { if (def.needs) return def.needs; const set = new Set(['drums']); for (const st of compile(def).steps) for (const e of st) for (const q of REAL[e.p] || []) if (q.k) set.add(q.k); return (def.needs = [...set]); };
  MC.fetchSong = (id) => Promise.all(needs(MC.SONGS[id]).map(fetchSnd)); // get the files, no sound yet

  // ---------- the players ----------
  MC.createBand = function (ctx, out) {
    const rate = ctx.sampleRate, N = rate * 2, noise = ctx.createBuffer(1, N, rate); { const d = noise.getChannelData(0); for (let i = 0; i < N; i++) d[i] = Math.random() * 2 - 1; }
    // one room for everybody: a short reverb, made once
    const room = ctx.createConvolver(); {
      const L = Math.floor(rate * 1.9), b = ctx.createBuffer(2, L, rate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let y = 0, z = 0; for (let i = Math.floor(rate * 0.018); i < L; i++) { const t = i / rate, k = 0.62 * Math.exp(-t * 2.4) + 0.08; y += (Math.random() * 2 - 1 - y) * k; z += (y - z) * 0.012; d[i] = (y - z) * Math.exp(-t * 3.7) * Math.min(1, (t - 0.018) / 0.03 + 0.2); }
        for (const [t, v] of c ? [[0.013, 0.5], [0.023, -0.36], [0.037, 0.3], [0.053, 0.2]] : [[0.011, 0.5], [0.019, 0.4], [0.031, -0.3], [0.047, 0.22]]) d[Math.floor(t * rate)] += v * 2.2; } room.buffer = b; }
    // the last touch on the whole mix: a little air on top, mud out, and a gentle glue
    const glue = ctx.createDynamicsCompressor(), top = ctx.createBiquadFilter(), mud = ctx.createBiquadFilter(); top.type = 'highshelf'; top.frequency.value = 5500; top.gain.value = 2.5; mud.type = 'peaking'; mud.frequency.value = 320; mud.Q.value = 0.8; mud.gain.value = -2; glue.threshold.value = -20; glue.knee.value = 14; glue.ratio.value = 2.4; glue.attack.value = 0.012; glue.release.value = 0.16;
    mud.connect(top); top.connect(glue); glue.connect(out); out = mud;
    const wet = ctx.createGain(); wet.gain.value = 0.8; room.connect(wet); wet.connect(out);
    const curve = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = i / 512 - 1; curve[i] = Math.tanh(x * 5.5) * 0.32; }
    const pan = (v) => { if (!v || !ctx.createStereoPanner) return null; const p = ctx.createStereoPanner(); p.pan.value = v; return p; };

    // vo: one note. w: [[wave, times the pitch, volume, cents], ...]; a attack, d how fast it falls to s (part of full strength), r release
    function vo(o) {
      const { t, to } = o, dur = Math.max(0.03, o.dur), a = o.a || 0.004, v = o.v, r = o.r || 0.08, g = ctx.createGain(), end = t + dur + r * 1.7; let head = g, tail = g, first = null;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setTargetAtTime(v * (o.s ?? 0), t + a, (o.d || 0.2) / 3); g.gain.setTargetAtTime(0, t + Math.max(dur, a + 0.01), r / 3);
      if (o.lp) { const q = ctx.createBiquadFilter(); q.type = 'lowpass'; q.Q.value = o.q || 0.7; const z = (x) => Math.min(rate * 0.45, x); q.frequency.setValueAtTime(z(o.lp[0]), t); if (o.lp[1]) q.frequency.setTargetAtTime(z(o.lp[1]), t + (o.lp[3] || 0), o.lp[2] || 0.1); q.connect(g); head = q; }
      if (o.form) { const mix = ctx.createGain(); mix.gain.value = 1; for (const [f, q, k] of o.form) { const b = ctx.createBiquadFilter(), bg = ctx.createGain(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; bg.gain.value = k; mix.connect(b); b.connect(bg); bg.connect(g); } head = mix; }
      let lfo = null; if (o.vib && dur > 0.24) { lfo = ctx.createOscillator(); lfo.frequency.value = o.vib[0]; const lg = ctx.createGain(); lg.gain.setValueAtTime(0, t); lg.gain.setValueAtTime(0, t + 0.12); lg.gain.linearRampToValueAtTime(o.vib[1], t + 0.34); lfo.connect(lg); lfo.start(t); lfo.stop(end); lfo.g = lg; }
      for (const [w, k, vol, cents] of o.w) { const s = ctx.createOscillator(); s.type = w; const f = Math.min(rate * 0.45, o.f * k); s.frequency.setValueAtTime(o.from ? f * o.from : f, t); if (o.from) s.frequency.setTargetAtTime(f, t, o.slide || 0.018); if (cents) s.detune.value = cents; if (lfo) lfo.g.connect(s.detune);
        if (vol === 1) s.connect(head); else { const q = ctx.createGain(); q.gain.value = vol; s.connect(q); q.connect(head); } s.start(t); s.stop(end); first = first || s; }
      tail.connect(to); first.onended = () => { try { tail.disconnect(); } catch (e) { /* gone */ } };
    }
    function air(t, v, dur, f, type, to, q = 0.8, f1 = 0, a = 0.001) { const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (f1) b.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setTargetAtTime(0, t + a, dur / 4); s.connect(b); b.connect(g); g.connect(to); s.start(t, Math.random() * 1.2, dur * 1.5 + 0.02); s.onended = () => { try { g.disconnect(); } catch (e) { /* gone */ } }; }
    function drop(t, v, f0, f1, sl, dur, to, type = 'sine') { const s = ctx.createOscillator(), g = ctx.createGain(); s.type = type; s.frequency.setValueAtTime(f0, t); s.frequency.exponentialRampToValueAtTime(f1, t + sl); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.002); g.gain.setTargetAtTime(0, t + 0.012, dur / 4); s.connect(g); g.connect(to); s.start(t); s.stop(t + dur * 1.5); s.onended = () => { try { g.disconnect(); } catch (e) { /* gone */ } }; }

    // every player: (t, pitch in hz, strength, seconds, where to, midi)
    const P = {
      whistle: (t, f, v, l, to) => { vo({ t, f, v: v * 0.24, dur: l * 0.92, a: 0.025, s: 0.85, d: 0.3, r: 0.09, w: [['sine', 1, 1], ['sine', 2, 0.06], ['triangle', 1, 0.12]], from: 0.955, slide: 0.022, vib: [5.6, 26], to }); air(t, v * 0.035, 0.09, f * 1.5, 'bandpass', to, 2, 0, 0.01); },
      marimba: (t, f, v, l, to) => { vo({ t, f, v: v * 0.462, dur: 0.3, d: 0.42, r: 0.12, w: [['sine', 1, 1], ['triangle', 1, 0.18]], to }); vo({ t, f: f * 3.95, v: v * 0.132, dur: 0.05, d: 0.08, r: 0.04, w: [['sine', 1, 1]], to }); },
      glock: (t, f, v, l, to) => { vo({ t, f, v: v * 0.275, dur: 0.7, d: 1.0, r: 0.3, w: [['sine', 1, 1], ['sine', 2.76, 0.28], ['sine', 5.4, 0.08]], to }); },
      music: (t, f, v, l, to) => { vo({ t, f, v: v * 0.312, dur: 0.6, d: 0.85, r: 0.3, w: [['sine', 1, 1], ['triangle', 2, 0.16], ['sine', 4.1, 0.1]], to }); },
      kalimba: (t, f, v, l, to) => { vo({ t, f, v: v * 0.408, dur: 0.28, d: 0.4, r: 0.12, w: [['sine', 1, 1], ['sine', 2.0, 0.2], ['triangle', 5.9, 0.06]], to }); },
      glass: (t, f, v, l, to) => { vo({ t, f, v: v * 0.34, dur: 0.22, d: 0.34, r: 0.12, w: [['sine', 1, 1], ['sine', 3, 0.3], ['sine', 6.8, 0.1]], to }); },
      uke: (t, f, v, l, to, m, j) => { vo({ t: t + j * 0.009, f, v: v * 0.26, dur: l > 0.3 ? 0.34 : 0.1, d: 0.34, r: 0.06, w: [['triangle', 1, 1], ['sawtooth', 1, 0.32]], lp: [f * 7 + 900, f * 2, 0.06], to }); },
      pizz: (t, f, v, l, to) => { vo({ t, f, v: v * 0.525, dur: 0.12, d: 0.22, r: 0.07, w: [['triangle', 1, 1], ['sawtooth', 1, 0.25]], lp: [f * 6 + 500, f * 1.6, 0.04], to }); },
      trumpet: (t, f, v, l, to) => { vo({ t, f, v: v * 0.4, dur: l * 0.86, a: 0.018, s: 0.72, d: 0.16, r: 0.07, w: [['sawtooth', 1, 1], ['sawtooth', 1, 0.4, 7]], lp: [f * 1.6, f * 4.6 + 700, 0.035], q: 1, from: 0.975, vib: [5.4, 17], to }); },
      brass: (t, f, v, l, to) => { vo({ t, f, v: v * 0.228, dur: Math.max(0.09, l * 0.8), a: 0.012, s: 0.6, d: 0.14, r: 0.07, w: [['sawtooth', 1, 1, -6], ['sawtooth', 1, 1, 7]], lp: [f * 2 + 300, f * 5 + 600, 0.03], q: 1, to }); },
      synth: (t, f, v, l, to) => { vo({ t, f, v: v * 0.246, dur: l * 0.94, a: 0.01, s: 0.75, d: 0.25, r: 0.13, w: [['sawtooth', 1, 1, -8], ['sawtooth', 1, 1, 8], ['square', 0.5, 0.35]], lp: [f * 8 + 800, f * 4 + 400, 0.12], q: 1.2, from: 0.985, vib: [5.2, 14], to }); },
      chip: (t, f, v, l, to) => { vo({ t, f, v: v * 0.247, dur: l * 0.8, a: 0.003, s: 0.65, d: 0.12, r: 0.05, w: [['square', 1, 1], ['square', 1.005, 0.4]], lp: [4600, 2800, 0.1], vib: [6.2, 16], to }); },
      robot: (t, f, v, l, to) => { vo({ t, f, v: v * 0.24, dur: Math.min(0.13, l * 0.7), a: 0.002, s: 0.8, d: 0.1, r: 0.03, w: [['square', 1, 1], ['sine', 2.5, 0.35]], lp: [3400, 1700, 0.05], q: 5, to }); },
      clarinet: (t, f, v, l, to) => { vo({ t, f, v: v * 0.18, dur: l * 0.88, a: 0.028, s: 0.85, d: 0.2, r: 0.08, w: [['square', 1, 0.8], ['sine', 1, 0.5], ['sine', 3, 0.1]], lp: [f * 2 + 200, f * 3.4 + 300, 0.05], from: 0.965, vib: [5, 13], to }); },
      vibes: (t, f, v, l, to) => { vo({ t, f, v: v * 0.27, dur: Math.max(0.5, l), d: 1.3, s: 0.1, r: 0.4, w: [['sine', 1, 1], ['sine', 4, 0.14]], vib: [5.5, 9], to }); },
      organ: (t, f, v, l, to) => { vo({ t, f, v: v * 0.119, dur: l * 0.9, a: 0.008, s: 0.9, d: 0.2, r: 0.05, w: [['sine', 1, 1], ['sine', 2, 0.7], ['sine', 3, 0.4], ['sine', 0.5, 0.6]], vib: [6.4, 12], to }); },
      piano: (t, f, v, l, to) => { vo({ t, f, v: v * 0.204, dur: Math.max(0.16, l), d: 0.9, s: 0.05, r: 0.12, w: [['triangle', 1, 1], ['sawtooth', 1, 0.22], ['sine', 2, 0.25]], lp: [f * 6 + 900, f * 2 + 300, 0.18], to }); },
      strings: (t, f, v, l, to) => { vo({ t, f, v: v * 0.077, dur: l * 0.98, a: Math.min(0.16, l * 0.3), s: 0.9, d: 0.5, r: 0.3, w: [['sawtooth', 1, 1, -9], ['sawtooth', 1, 1, 9]], lp: [1500, 1900, 0.3], to }); },
      sunny: (...a) => P.whistle(...a),
      gtr: (t, f, v, l, to) => { vo({ t, f, v: v * 0.17, dur: Math.max(0.07, l * 0.9), a: 0.003, s: 0.8, d: 0.4, r: 0.05, w: [['sawtooth', 1, 1, -4], ['sawtooth', 1, 0.8, 5]], vib: [5.6, 18], to }); },
      upright: (t, f, v, l, to) => { vo({ t, f, v: v * 0.33, dur: l * 0.92, a: 0.006, s: 0.35, d: 0.4, r: 0.07, w: [['sine', 1, 0.8], ['triangle', 2, 0.5], ['sawtooth', 1, 0.3], ['sine', 3, 0.3]], lp: [2200, 750, 0.06], from: 0.97, to }); },
      tuba: (t, f, v, l, to) => { vo({ t, f, v: v * 0.55, dur: l * 0.8, a: 0.016, s: 0.7, d: 0.2, r: 0.06, w: [['triangle', 1, 1], ['sawtooth', 1, 0.28]], lp: [260, 620, 0.04], from: 0.96, to }); },
      slap: (t, f, v, l, to) => { vo({ t, f, v: v * 0.365, dur: l * 0.85, a: 0.003, s: 0.5, d: 0.22, r: 0.04, w: [['sawtooth', 1, 0.8], ['sine', 1, 0.5], ['square', 2, 0.2]], lp: [2800, 620, 0.08], q: 2, to }); },
      sub: (t, f, v, l, to) => { vo({ t, f, v: v * 0.253, dur: l * 0.88, a: 0.003, s: 0.7, d: 0.15, r: 0.03, w: [['sawtooth', 1, 0.8], ['square', 1, 0.4], ['sine', 1, 0.3]], lp: [2000, 700, 0.06], q: 2.5, to }); },
    };
    const D = {
      k: (t, v, to) => { drop(t, v * 0.85, 165, 48, 0.09, 0.3, to); air(t, v * 0.12, 0.02, 2500, 'bandpass', to); }, s: (t, v, to) => { drop(t, v * 0.34, 260, 165, 0.05, 0.14, to, 'triangle'); air(t, v * 0.42, 0.18, 2100, 'highpass', to, 0.5); },
      c: (t, v, to) => { for (const d of [0, 0.011, 0.023]) air(t + d, v * 0.34, d > 0.02 ? 0.16 : 0.02, 1500, 'bandpass', to, 1.1); }, h: (t, v, to) => air(t, v * 0.255, 0.05, 8200, 'highpass', to), o: (t, v, to) => air(t, v * 0.238, 0.26, 7400, 'highpass', to),
      t: (t, v, to) => { air(t, v * 0.272, 0.11, 9000, 'bandpass', to, 2.5); air(t + 0.012, v * 0.136, 0.09, 6200, 'bandpass', to, 5); }, w: (t, v, to) => drop(t, v * 0.416, 1250, 1020, 0.02, 0.07, to), n: (t, v, to) => { air(t, v * 0.714, 0.045, 2300, 'bandpass', to, 3.2); drop(t, v * 0.204, 1700, 900, 0.02, 0.04, to); },
      b: (t, v, to) => air(t, v * 0.286, 0.14, 4200, 'bandpass', to, 0.6, 0, 0.02), m: (t, v, to) => drop(t, v * 0.5, 210, 95, 0.12, 0.3, to), r: (t, v, to) => air(t, v * 0.17, 0.07, 6400, 'bandpass', to, 1.4, 0, 0.012), z: (t, v, to) => { air(t, v * 0.26, 1.5, 5200, 'highpass', to, 0.4); air(t, v * 0.12, 0.5, 3300, 'bandpass', to, 1); },
    };

    // ---------- the recordings, decoded ----------
    const bank = {}, opening = {};
    const load = (name) => bank[name] ? Promise.resolve() : opening[name] || (opening[name] = fetchSnd(name).then(() => { const b = atob(SND[name].b64), u = new Uint8Array(b.length); for (let i = 0; i < u.length; i++) u[i] = b.charCodeAt(i); return new Promise((ok, no) => { const p = ctx.decodeAudioData(u.buffer, ok, no); if (p && p.catch) p.catch(no); }); })
      .then((buf) => { const d = buf.getChannelData(0), n = Math.floor(buf.sampleRate * 0.12); let k = 0; for (let i = 1; i < n; i++) if (Math.abs(d[i]) > Math.abs(d[k])) k = i; bank[name] = { buf, at: k / buf.sampleRate, idx: SND[name].idx }; /* a click at the start tells how far the decoder has moved everything */ }).finally(() => { delete opening[name]; }));
    const real = (def) => needs(def).every((k) => bank[k]);
    function sample(b, z, t, rate2, v, to, o, l) {
      const s = ctx.createBufferSource(), g = ctx.createGain(), len = z[3] / rate2; s.buffer = b.buf; s.playbackRate.value = rate2; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + (o.a || 0.002)); let end = len;
      if (!o.ring && l < len) { g.gain.setValueAtTime(v, t + Math.max(l, (o.a || 0.002) + 0.001)); g.gain.setTargetAtTime(0, t + Math.max(l, 0.012), (o.r || 0.08) / 3); end = Math.min(len, l + (o.r || 0.08) * 1.7); }
      let head = g; if (o.dull) { const q = ctx.createBiquadFilter(); q.type = 'lowpass'; q.Q.value = 0.4; q.frequency.value = o.dull; q.connect(g); head = q; }
      let w = null; if (o.vib && l > 0.36) { w = ctx.createOscillator(); const wg = ctx.createGain(); w.frequency.value = 5.3; wg.gain.value = 0; /* still until it begins: left at 1 it swings the pitch down to nothing */ wg.gain.setValueAtTime(0, t + 0.16); wg.gain.linearRampToValueAtTime(o.vib * rate2, t + 0.42); w.connect(wg); wg.connect(s.playbackRate); w.start(t); w.stop(t + end); }
      s.connect(head); g.connect(to); s.start(t, b.at + z[2], end * rate2 + 0.01); s.stop(t + end + 0.02); s.onended = () => { try { g.disconnect(); } catch (e) { /* gone */ } };
    }
    function note(p, t, m, v, l, to, j, up) {
      for (const o of REAL[p]) { if (m < (o.min || 0) || m > (o.max || 200)) continue; if (o.synth) { P[o.synth](t, hz(m), v * o.v, l, to, m, j); continue; }
        const b = bank[o.k], w = m + (o.up || 0), hard = v > 0.86 ? 1 : 0; let z = null, best = 1e9; for (const q of b.idx) { const d = Math.abs(q[0] - (w - (o.low || 0))) + (q[1] === hard ? 0 : 0.4); if (d < best) { best = d; z = q; } }
        const layered = b.idx[1] && Math.abs(b.idx[1][0] - b.idx[0][0]) < 0.5; sample(b, z, t + (o.strum ? (up ? 3 - Math.min(3, j) : j) * 0.012 : 0), Math.pow(2, (w - z[0]) / 12), v * v * o.v * (o.strum && up ? 0.8 : 1), to, layered || o.ring ? o : { ...o, dull: 2200 + 9500 * v * v }, l * 0.95); }
    }
    const KIT = { k: 1, s: 0.62, c: 0.6, h: 0.3, o: 0.27, t: 0.3, w: 0.32, n: 0.95, r: 0.34, m: 0.75, z: 0.5, b: 0.3 }; let lastHit = null;
    function hit(d, t, v, to) { const L = v > 0.9 ? 2 : v > 0.55 ? 1 : 0, all = bank.drums.idx.filter((q) => q[0] === (d === 'b' ? 'r' : d)); let best = all.filter((q) => q[1] === L); if (!best.length) best = all.filter((q) => q[1] === (d === 'k' && v > 0.9 ? 1 : Math.min(L, Math.max(...all.map((w) => w[1]))))); if (!best.length) best = all; if (best.length > 1) best = best.filter((q) => q !== lastHit); // never the same hit twice in a row
      const z = best[Math.floor(Math.random() * best.length)]; lastHit = z; const u = d === 'm' ? Math.floor(Math.random() * 2) : 0; sample(bank.drums, u ? all[1] : z, t, (d === 'n' ? 1.55 : d === 'b' ? 0.62 : 1) * (0.985 + Math.random() * 0.03), KIT[d] * Math.pow(v, 1.3), to, { ring: 1 }); }

    // ---------- a song being played ----------
    return { load: (def) => Promise.all(needs(def).map(load)), real, keep(defs) { const k = new Set(defs.flatMap(needs)); for (const n in bank) if (!k.has(n)) delete bank[n]; }, // forget what no song needs now
      open(def, full = 1) {
      const s = compile(def), bus = ctx.createGain(), ch = {}, drives = [], tone2 = () => { q.real = true; for (const [w, cab, hp] of drives) { w.curve = null; cab.frequency.value = 9000; hp.frequency.value = 70; } }, now = ctx.currentTime; bus.gain.value = (def.vol || 1); bus.connect(out);
      const echo = ctx.createDelay(1), back = ctx.createGain(), soft = ctx.createBiquadFilter(); echo.delayTime.value = Math.min(0.95, 45 / def.bpm); back.gain.value = 0.34; soft.type = 'lowpass'; soft.frequency.value = 2600; echo.connect(soft); soft.connect(back); back.connect(echo); const ep = pan(0.35); if (ep) { soft.connect(ep); ep.connect(bus); } else soft.connect(bus);
      const rv = ctx.createGain(); rv.connect(room); const duck = ctx.createGain(); duck.connect(bus); const lvl = (c, q) => (def.mix[c] ? def.mix[c][0] : 0) * (def.low ? 1 - (1 - q) * (1 - (def.low[c] ?? 1)) : 1);
      for (const c in def.mix) { const [, p, r, e] = def.mix[c], g = ctx.createGain(), i = ctx.createGain(); g.gain.value = lvl(c, full); let x = i; if ((def.drive || []).includes(c)) { const w = ctx.createWaveShaper(), cab = ctx.createBiquadFilter(), hp = ctx.createBiquadFilter(); w.curve = curve; cab.type = 'lowpass'; cab.frequency.value = 3600; hp.type = 'highpass'; hp.frequency.value = 110; i.connect(w); w.connect(cab); cab.connect(hp); x = hp; drives.push([w, cab, hp]); } x.connect(g); const q = pan(p); let o = g; if (q) { g.connect(q); o = q; } o.connect(c === 'comp' || c === 'pad' || c === 'arp' ? duck : bus); if (r) { const z = ctx.createGain(); z.gain.value = r; o.connect(z); z.connect(rv); } if (e) { const z = ctx.createGain(); z.gain.value = e; o.connect(z); z.connect(echo); } ch[c] = { i, g }; }
      const q = { def, song: s, bus, at: now + 0.1, step: 0,
        // the notes of one sixteenth; len = its length in seconds
        play(step, t, len) { if (step >= s.steps.length) return; let j = 0, last = ''; for (const e of s.steps[step]) { const to = ch[e.c]; if (!to || !to.g || lvl(e.c, q.full) === 0) continue; j = e.c === last ? j + 1 : 0; last = e.c; const v = e.v * (0.94 + Math.random() * 0.1);
          const R = q.real; if (D[e.p]) { if (R) hit(e.p, t + Math.random() * 0.003, v, to.i); else D[e.p](t, v, to.i); if (e.p === 'k' && def.pump) { const g = duck.gain; g.setTargetAtTime(1 - def.pump, t, 0.008); g.setTargetAtTime(1, t + 0.07, 0.07); } } else if (R) note(e.p, t + (e.c === 'bass' ? 0.002 : 0) + Math.random() * 0.009, e.m, v, e.n * len, to.i, j, step % 8 === 6 || step % 4 === 3); else P[e.p](t + Math.random() * 0.004, hz(e.m), v, e.n * len, to.i, e.m, j); } },
        real: false,
        // book everything up to this time
        book(until, quiet) { const len = 15 / s.bpm; while (q.at < until) { const k = q.step % 4; if (!quiet) q.play(q.step, q.at + (k === 2 ? 2 * len * s.swing : k === 3 ? len * s.swing : k === 1 && s.swing > 0.2 ? len * s.swing : 0), len); q.step++; q.at += len; if (q.step >= s.steps.length) q.step = s.loop; } },
        level(on, time = 0.7) { if (on === q.full) return; q.full = on; const t = ctx.currentTime; for (const c in ch) ch[c].g.gain.setTargetAtTime(lvl(c, on), t, time / 3); },
        stop(time = 0.45) { const t = ctx.currentTime; for (const g of [bus, rv]) { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + time); } setTimeout(() => { for (const n of [bus, rv, duck, echo, back, soft]) try { n.disconnect(); } catch (e) { /* gone */ } }, time * 1000 + 900); },
        full, len: () => (s.steps.length * 15) / s.bpm,
      }; if (real(def)) tone2(); else if (typeof document !== 'undefined') Promise.all(needs(def).map(load)).then(tone2).catch(() => {}); return q;
    } };
  };
  MC.SONGS = MC.SONGS || {}; MC.song = (id, def) => { MC.SONGS[id] = { id, ...def }; }; MC.compileSong = compile;
})();
