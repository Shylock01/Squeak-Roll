// audio.js: every sound and both tunes, synthesised with WebAudio. Nothing here ever throws: with no audio the game is just silent.
(function () {
  const MC = (globalThis.MC = globalThis.MC || {});
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  // ---------- the tunes (original). One line per bar, eight eighth-notes; 0 is a rest; numbers are MIDI notes. ----------
  const RACE = {
    bpm: 128, swing: 0.12, bars: 32,
    chords: [ // bass root, then the chord plucked on the off-beats
      [48, 64, 67, 72], [45, 64, 67, 73], [50, 65, 69, 74], [43, 62, 67, 71], [52, 64, 67, 71], [45, 64, 69, 72], [50, 66, 69, 72], [43, 65, 67, 71],
      [41, 65, 69, 72], [43, 62, 67, 71], [40, 64, 67, 71], [45, 64, 69, 72], [41, 65, 69, 72], [41, 65, 68, 72], [48, 64, 67, 72], [43, 65, 67, 71],
    ],
    lead: [
      [76, 0, 79, 0, 81, 79, 76, 0], [73, 76, 81, 0, 79, 0, 76, 0], [74, 0, 77, 0, 79, 77, 74, 0], [0, 71, 74, 77, 0, 76, 74, 0],
      [71, 0, 76, 0, 79, 0, 78, 79], [81, 0, 79, 76, 0, 72, 0, 74], [78, 0, 74, 78, 81, 0, 78, 0], [79, 0, 0, 74, 76, 77, 79, 0],
      [81, 0, 0, 84, 0, 81, 77, 0], [83, 0, 0, 79, 0, 74, 79, 0], [79, 0, 76, 0, 71, 76, 79, 0], [84, 83, 81, 0, 76, 0, 0, 0],
      [77, 0, 81, 0, 84, 0, 81, 77], [80, 0, 77, 0, 72, 0, 77, 80], [79, 0, 76, 72, 0, 76, 79, 84], [83, 0, 79, 0, 77, 74, 71, 0],
    ],
  };
  const MENU = {
    bpm: 92, swing: 0.2, bars: 16,
    chords: [[48, 64, 67, 71], [45, 64, 67, 72], [50, 65, 69, 72], [43, 64, 67, 71], [40, 62, 67, 71], [45, 64, 67, 72], [41, 64, 69, 72], [43, 62, 65, 71]],
    lead: [
      [79, 0, 0, 76, 0, 0, 74, 0], [72, 0, 0, 0, 0, 76, 0, 0], [77, 0, 0, 74, 0, 0, 72, 0], [71, 0, 0, 0, 0, 0, 67, 0], [0, 0, 71, 0, 74, 0, 79, 0], [76, 0, 0, 0, 72, 0, 0, 0], [0, 0, 69, 0, 72, 0, 76, 0], [74, 0, 0, 0, 0, 0, 0, 0],
      [0, 0, 84, 0, 0, 79, 0, 0], [81, 0, 0, 79, 0, 0, 0, 0], [0, 0, 81, 0, 0, 77, 0, 0], [79, 0, 0, 76, 0, 0, 74, 0], [79, 0, 83, 0, 0, 0, 79, 0], [81, 0, 0, 0, 76, 0, 0, 0], [77, 0, 76, 0, 72, 0, 69, 0], [71, 0, 74, 0, 79, 0, 0, 0],
    ],
  };

  MC.createAudio = function () {
    let ctx = null, dead = false, muted = false, master, sfx, tunes, noiseBuf, rollN = null, wokenAt = -9;
    let want = null, song = null, timer = 0, lastFinish = null; const lastAt = {};
    const safe = (f) => function (...a) { if (dead) return undefined; try { return f(...a); } catch (e) { return undefined; } };

    function build() {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext; if (!AC) { dead = true; return; }
      try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { dead = true; return; }
      master = ctx.createGain(); master.gain.value = muted ? 0 : 1;
      const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 6; lim.ratio.value = 20; lim.attack.value = 0.002; lim.release.value = 0.14;
      const trim = ctx.createGain(); trim.gain.value = 1; // the compressor adds make-up gain: keep clear of full scale
      sfx = ctx.createGain(); sfx.gain.value = 0.85; tunes = ctx.createGain(); tunes.gain.value = 0.3;
      sfx.connect(lim); tunes.connect(lim); lim.connect(trim); trim.connect(master); master.connect(ctx.destination);
      const n = ctx.sampleRate * 2; noiseBuf = ctx.createBuffer(1, n, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    }

    // ---------- voices ----------
    // tone: one oscillator with a quick attack and a soft tail. f can be a number or a list of [time, hz] to glide through.
    function tone(o) {
      const t = o.t, dur = o.dur || 0.2, os = ctx.createOscillator(), g = ctx.createGain(); let out = g;
      os.type = o.type || 'sine';
      if (typeof o.f === 'number') os.frequency.setValueAtTime(o.f, t);
      else o.f.forEach(([dt, f], i) => (i ? os.frequency.exponentialRampToValueAtTime(Math.max(20, f), t + dt) : os.frequency.setValueAtTime(f, t + dt)));
      if (o.vib) { const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = o.vib[0]; lg.gain.value = o.vib[1]; l.connect(lg); lg.connect(os.frequency); l.start(t); l.stop(t + dur + 0.05); }
      const a = o.a || 0.004, v = o.v || 0.2;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a);
      if (o.hold) g.gain.setValueAtTime(v, t + a + o.hold);
      g.gain.exponentialRampToValueAtTime(0.0008, t + dur); g.gain.linearRampToValueAtTime(0, t + dur + 0.02);
      if (o.lp) { const q = ctx.createBiquadFilter(); q.type = 'lowpass'; q.Q.value = o.q || 0.8; q.frequency.setValueAtTime(o.lp[0], t); q.frequency.exponentialRampToValueAtTime(o.lp[1], t + dur * 0.7); g.connect(q); out = q; }
      os.connect(g); out.connect(o.to || sfx); os.start(t); os.stop(t + dur + 0.04);
      os.onended = () => { try { out.disconnect(); g.disconnect(); } catch (e) { /* gone */ } };
    }
    function hiss(o) {
      const s = ctx.createBufferSource(), q = ctx.createBiquadFilter(), g = ctx.createGain(), t = o.t, dur = o.dur;
      s.buffer = noiseBuf; q.type = o.type || 'bandpass'; q.Q.value = o.q || 1; q.frequency.setValueAtTime(o.f, t); if (o.f1) q.frequency.exponentialRampToValueAtTime(o.f1, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(o.v, t + (o.a || 0.003)); g.gain.exponentialRampToValueAtTime(0.0006, t + dur);
      s.connect(q); q.connect(g); g.connect(o.to || sfx); s.start(t, Math.random() * 1.5, dur + 0.05);
      s.onended = () => { try { g.disconnect(); } catch (e) { /* gone */ } };
    }
    const marimba = (t, m, v, to, len) => { const f = hz(m); tone({ t, f, v, dur: len || 0.42, to }); tone({ t, f: f * 3.93, v: v * 0.3, dur: 0.09, to }); };
    const pluck = (t, m, v, to, len) => { const f = hz(m); tone({ t, f, type: 'triangle', v, dur: len || 0.26, lp: [Math.min(6000, f * 7), f * 1.6], to }); };
    const thud = (t, v, f) => { tone({ t, f: [[0, (f || 150)], [0.13, (f || 150) * 0.38]], v, dur: 0.2 }); hiss({ t, f: 420, q: 0.7, v: v * 0.45, dur: 0.07, type: 'lowpass' }); };
    // squeak: the mouse's voice, a rounded triangle with a little wobble
    const squeak = (t, pts, v, dur) => { tone({ t, type: 'triangle', f: pts, v, dur, a: 0.012, hold: dur * 0.45, vib: [34, pts[0][1] * 0.03], lp: [5200, 3600] }); tone({ t, f: pts.map(([a, f]) => [a, f * 2]), v: v * 0.18, dur: dur * 0.8, a: 0.012 }); };

    // ---------- effects ----------
    const FX = {
      tap: (t) => { tone({ t, f: [[0, 620], [0.05, 980]], v: 0.22, dur: 0.1 }); },
      count: (t) => { tone({ t, f: [[0, 880], [0.03, 800]], type: 'triangle', v: 0.4, dur: 0.11, lp: [3600, 1200] }); tone({ t, f: 2130, v: 0.09, dur: 0.05 }); },
      go: (t) => { [60, 67, 72, 76, 79, 84].forEach((m, i) => { marimba(t + i * 0.022, m, 0.17, sfx, 0.75); }); squeak(t + 0.1, [[0, 1250], [0.09, 1800], [0.18, 1650]], 0.07, 0.2); },
      jump: (t, v) => { const k = clamp(v ?? 0.5, 0, 1), f = 520 + 420 * k; squeak(t, [[0, f], [0.1 + 0.1 * k, f * 2]], 0.13, 0.2 + 0.12 * k); // squeak, then a spring that opens up with the charge
        tone({ t, f: [[0, 130 + 60 * k], [0.06, 300 + 170 * k], [0.42, 180 + 90 * k]], v: 0.24, dur: 0.34 + 0.18 * k, vib: [17, 26 + 34 * k] }); },
      land: (t, v) => { const k = clamp((v ?? 4) / 9, 0.12, 1); thud(t, 0.2 + 0.36 * k, 135 + 40 * (1 - k)); if (k > 0.35) squeak(t + 0.03, [[0, 1050], [0.07, 780]], 0.05 * k + 0.02, 0.09); },
      bump: (t) => { thud(t, 0.36, 210); tone({ t, f: [[0, 420], [0.06, 260]], type: 'triangle', v: 0.13, dur: 0.1 }); },
      wobble: (t) => { squeak(t, [[0, 900], [0.09, 1150], [0.18, 900], [0.27, 1150], [0.36, 980]], 0.12, 0.4); },
      tip: (t) => { tone({ t, type: 'triangle', f: [[0, 640], [0.1, 440], [0.18, 540], [0.3, 260]], v: 0.17, dur: 0.36, lp: [2600, 1100] }); thud(t + 0.34, 0.5, 125); thud(t + 0.5, 0.2, 160); squeak(t + 0.35, [[0, 1300], [0.1, 820]], 0.09, 0.13); },
      dizzy: (t) => { [91, 95, 93, 98, 91, 95, 93].forEach((m, i) => { const f = hz(m); tone({ t: t + i * 0.12, f: [[0, f], [0.035, f * 1.12], [0.075, f]], v: 0.1, dur: 0.13, a: 0.01 }); }); },
      lift: (t) => { squeak(t, [[0, 600], [0.16, 690], [0.32, 900]], 0.13, 0.36); hiss({ t, f: 260, f1: 520, q: 1.4, v: 0.08, dur: 0.34, a: 0.12 }); },
      mount: (t) => { tone({ t, f: [[0, 260], [0.045, 720]], v: 0.32, dur: 0.12 }); tone({ t: t + 0.07, f: [[0, 340], [0.04, 900]], v: 0.16, dur: 0.1 }); squeak(t + 0.12, [[0, 1150], [0.07, 1500]], 0.06, 0.1); },
      fall: (t) => { squeak(t, [[0, 1700], [0.12, 1900], [0.3, 1500]], 0.09, 0.3); tone({ t: t + 0.16, f: [[0, 1500], [0.95, 260]], v: 0.15, dur: 1.05, a: 0.05, hold: 0.55, vib: [7, 26] }); },
      respawn: (t) => { [72, 76, 79, 84, 88].forEach((m, i) => marimba(t + i * 0.055, m, 0.13)); },
      rescue: (t) => { [79, 84, 88, 91].forEach((m, i) => tone({ t: t + i * 0.05, f: hz(m), v: 0.09, dur: 0.4, a: 0.02 })); hiss({ t, f: 900, f1: 3600, q: 0.8, v: 0.05, dur: 0.4, a: 0.14 }); },
      crumb: (t, v) => { const k = 76 + [0, 2, 4, 7, 9, 12][(v || 0) % 6]; marimba(t, k, 0.2); marimba(t + 0.07, k + 7, 0.16); squeak(t + 0.1, [[0, 1500], [0.06, 1900]], 0.05, 0.08); },
      bounce: (t) => { tone({ t, f: [[0, 150], [0.12, 560], [0.4, 420]], v: 0.34, dur: 0.42, vib: [16, 40] }); squeak(t + 0.05, [[0, 900], [0.2, 1900]], 0.08, 0.22); },
      hit: (t) => { thud(t, 0.5, 190); tone({ t, f: [[0, 700], [0.09, 210]], type: 'square', v: 0.09, dur: 0.12, lp: [2600, 700] }); squeak(t + 0.03, [[0, 1700], [0.16, 700]], 0.12, 0.22); },
      knock: (t) => { thud(t, 0.38, 170); tone({ t, f: [[0, 330], [0.07, 520], [0.16, 300]], type: 'triangle', v: 0.13, dur: 0.18 }); squeak(t + 0.02, [[0, 1500], [0.09, 1150]], 0.09, 0.13); },
      honk: (t) => { for (const d of [0, 0.13]) { tone({ t: t + d, f: 466, type: 'triangle', v: 0.12, dur: 0.1, lp: [1800, 1200] }); tone({ t: t + d, f: 588, type: 'triangle', v: 0.1, dur: 0.1, lp: [1800, 1200] }); } },
      thump: (t) => { thud(t, 0.42, 105); },
      star: (t) => { [79, 84, 91].forEach((m, i) => marimba(t + i * 0.05, m, 0.17, sfx, 0.6)); },
      creak: (t) => { tone({ t, f: [[0, 260], [0.12, 330], [0.22, 240]], type: 'sawtooth', v: 0.035, dur: 0.24, lp: [1200, 700] }); },
      chase: (t) => { tone({ t, f: [[0, 90], [0.5, 210], [0.9, 240]], type: 'sawtooth', v: 0.09, dur: 1, lp: [500, 1100] }); [0, 0.2].forEach((d) => tone({ t: t + d, f: 880, v: 0.1, dur: 0.1 })); },
      dot: (t, n) => { marimba(t, 72 + Math.min(14, (n || 0) * 2), 0.13, sfx, 0.3); },
      arrive: (t) => { tone({ t, f: [[0, 520], [0.07, 780]], v: 0.14, dur: 0.12 }); },
      locked: (t) => { tone({ t, f: [[0, 240], [0.12, 170]], type: 'triangle', v: 0.26, dur: 0.16 }); tone({ t: t + 0.13, f: [[0, 200], [0.12, 140]], type: 'triangle', v: 0.22, dur: 0.16 }); },
      unlock: (t) => { [67, 72, 76, 79, 84].forEach((m, i) => marimba(t + i * 0.06, m, 0.17, sfx, 0.7)); },
      key: (t, v, to) => { [[0.25, 79], [0.36, 84], [0.47, 88], [0.58, 91], [0.8, 88], [0.92, 91], [1.04, 96]].forEach(([d, m]) => { marimba(t + d, m, 0.16, to, 0.6); pluck(t + d, m, 0.06, to, 0.5); }); },
      gate: (t, v, to) => { thud(t, 0.4, 120); tone({ t, f: [[0, 120], [0.8, 210]], type: 'sawtooth', v: 0.05, dur: 0.9, lp: [600, 1000] }); [[0.1, 67], [0.22, 72], [0.34, 76], [0.46, 79], [0.62, 84], [0.62, 76], [0.86, 79], [0.98, 84], [0.98, 88], [0.98, 72]].forEach(([d, m]) => { marimba(t + d, m, 0.18, to, d > 0.9 ? 0.95 : 0.45); pluck(t + d, m, 0.08, to, 0.5); }); },
      nudge: (t) => { tone({ t, f: [[0, 300], [0.05, 470], [0.17, 350]], v: 0.15, dur: 0.18, vib: [22, 22] }); },
      lose: (t, v, to) => { [[0.35, 67, 0.42], [0.8, 66, 0.42], [1.25, 65, 0.42], [1.7, 64, 1.3]].forEach(([d, m, l], i) => { const f = hz(m - 12); tone({ t: t + d, f: i < 3 ? [[0, f * 1.03], [l, f * 0.97]] : [[0, f], [0.3, f * 1.03], [0.6, f * 0.98], [0.9, f * 1.01], [l, f * 0.86]], type: 'triangle', v: 0.17, dur: l, a: 0.03, to }); marimba(t + d, m, 0.1, to, l * 0.8); }); }, // wah, wah, wah, waaah
      finish: (t, v, to) => { [[0, 72], [0.11, 76], [0.22, 79], [0.36, 84], [0.36, 76], [0.58, 81], [0.7, 83], [0.84, 84], [0.84, 79], [0.84, 76], [0.84, 60]].forEach(([d, m]) => { marimba(t + d, m, 0.17, to, d > 0.8 ? 0.95 : 0.4); pluck(t + d, m, 0.08, to, 0.3); }); },
      best: (t, v, to) => {
        [[0, 72], [0.1, 76], [0.2, 79], [0.3, 84], [0.45, 81], [0.55, 84], [0.65, 88], [0.8, 86], [0.9, 83], [1, 79], [1.1, 83], [1.25, 84], [1.4, 88], [1.55, 91], [1.75, 96]].forEach(([d, m], i, all) => { const end = i === all.length - 1; marimba(t + d, m, 0.17, to, end ? 1.3 : 0.45); pluck(t + d, m - 12, 0.08, to, 0.3); });
        [[0, 48], [0.45, 53], [0.8, 55], [1.25, 57], [1.75, 48], [1.75, 64], [1.75, 67], [1.75, 72]].forEach(([d, m]) => tone({ t: t + d, f: hz(m), type: 'triangle', v: 0.12, dur: d > 1.7 ? 1.4 : 0.4, lp: [1400, 500], to }));
        for (let i = 0; i < 12; i++) tone({ t: t + 1.85 + i * 0.07, f: hz([96, 100, 103, 108][i % 4]), v: 0.035, dur: 0.22, to });
        [0, 0.45, 0.8, 1.25, 1.75].forEach((d) => hiss({ t: t + d, f: 6500, type: 'highpass', v: 0.06, dur: d > 1.7 ? 0.7 : 0.16, to }));
      },
    };

    // ---------- music: a look-ahead timer books notes a little early, so a busy frame cannot trip the beat ----------
    function book(s, step, t, len) {
      const bar = Math.floor(step / 8) % s.def.bars, e = step % 8, B = s.bus;
      const ch = s.def.chords[bar % s.def.chords.length], ld = s.def.lead[bar % s.def.lead.length][e];
      if (s.name === 'race') {
        const again = bar >= 16; // the second time round the lead is plucked, with sparkle above it
        if (ld) { if (!again) { marimba(t, ld, 0.3, B, 0.36); pluck(t, ld, 0.1, B, 0.2); } else { pluck(t, ld, 0.33, B, 0.3); if (e % 4 === 0) marimba(t, ld + 12, 0.07, B, 0.3); } }
        const bass = [0, null, 7, 12, 0, null, 7, bar % 4 === 3 ? 11 : 12][e]; // springy: root, fifth, octave
        if (bass !== null) tone({ t, f: hz(ch[0] - 12 + (bass === 11 ? 11 : bass)) , type: 'triangle', v: e % 4 ? 0.3 : 0.42, dur: len * (e % 4 ? 0.8 : 1.5), lp: [900, 260], to: B });
        if (e % 2) for (let i = 1; i < 4; i++) pluck(t, ch[i], 0.085, B, 0.11);
        if (again && e === 6 && bar % 2) marimba(t + len / 2, ch[3] + 12, 0.08, B, 0.25);
        if (e === 0 || e === 4 || (e === 7 && bar % 4 === 3)) tone({ t, f: [[0, 125], [0.09, 46]], v: 0.5, dur: 0.15, to: B });
        if (e === 2 || e === 6) { hiss({ t, f: 1900, q: 0.8, v: 0.2, dur: 0.1, to: B }); tone({ t, f: 330, type: 'triangle', v: 0.1, dur: 0.06, to: B }); }
        hiss({ t, f: 7600, type: 'highpass', v: e % 2 ? 0.085 : 0.045, dur: 0.045, to: B });
        if (bar % 8 === 7 && e >= 5) tone({ t, f: [[0, 900 + e * 60], [0.03, 820 + e * 60]], type: 'triangle', v: 0.14, dur: 0.08, to: B });
      } else {
        if (ld) { marimba(t, ld, 0.34, B, 0.95); tone({ t: t + len * 1.5, f: hz(ld), v: 0.07, dur: 0.6, to: B }); } // a quiet echo
        if (e === 0) for (let i = 1; i < 4; i++) tone({ t, f: hz(ch[i]), type: 'triangle', v: 0.085, a: 0.18, hold: len * 3, dur: len * 7.6, lp: [1500, 700], to: B });
        if (e === 0 || e === 3 || e === 5) tone({ t, f: hz(ch[0] - (e === 5 ? 5 : 0)), v: e ? 0.24 : 0.36, dur: len * 1.9, a: 0.01, to: B });
        if (e === 2 || e === 6) { hiss({ t, f: 3400, q: 0.9, v: 0.06, dur: 0.07, to: B }); pluck(t, ch[1 + ((bar + e) % 3)] + 12, 0.07, B, 0.3); }
        if (e % 2) hiss({ t, f: 8200, type: 'highpass', v: 0.03, dur: 0.04, to: B });
      }
    }
    function pump() {
      if (!song || !ctx || ctx.state !== 'running') return;
      const len = 30 / song.def.bpm; if (song.at < ctx.currentTime) song.at = ctx.currentTime + 0.05; // after a long stall carry on, do not catch up
      while (song.at < ctx.currentTime + 0.4) { if (!muted) book(song, song.step, song.at + (song.step % 2 ? len * song.def.swing : 0), len); song.step++; song.at += len; }
    }
    function playSong(name) {
      if (song && song.name === name) return;
      if (song) { const old = song.bus, t = ctx.currentTime; old.gain.cancelScheduledValues(t); old.gain.setValueAtTime(old.gain.value, t); old.gain.linearRampToValueAtTime(0, t + 0.45); setTimeout(() => { try { old.disconnect(); } catch (e) { /* gone */ } }, 1500); song = null; }
      if (!name) { clearInterval(timer); timer = 0; return; }
      const bus = ctx.createGain(), t = ctx.currentTime; bus.gain.setValueAtTime(0.0001, t); bus.gain.linearRampToValueAtTime(1, t + 0.35); bus.connect(tunes);
      song = { name, def: name === 'race' ? RACE : MENU, bus, step: 0, at: t + 0.12 };
      if (!timer) timer = setInterval(safe(pump), 90); pump();
    }
    const duck = (len) => { const g = tunes.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(0.06, t, 0.05); g.setTargetAtTime(0.3, t + len, 0.35); };

    function startRoll() {
      const s = ctx.createBufferSource(), lp = ctx.createBiquadFilter(), hp = ctx.createBiquadFilter(), g = ctx.createGain(), am = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
      s.buffer = noiseBuf; s.loop = true; lp.type = 'lowpass'; lp.frequency.value = 150; lp.Q.value = 2.5; hp.type = 'highpass'; hp.frequency.value = 55; g.gain.value = 0; lfo.frequency.value = 2; lg.gain.value = 0.28; am.gain.value = 0.72;
      s.connect(lp); lp.connect(hp); hp.connect(am); lfo.connect(lg); lg.connect(am.gain); am.connect(g); g.connect(sfx); s.start(); lfo.start();
      rollN = { lp, g, lfo, k: 0, on: false };
    }

    const wake = () => { const p = ctx.resume && ctx.resume(); if (p && p.catch) p.catch(() => {}); };
    const unlock = safe(() => {
      if (!ctx) { build(); if (!ctx) return; const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, ctx.sampleRate); s.connect(ctx.destination); s.start(); } // iOS wants a sound inside the first tap
      if (ctx.state !== 'running' && !document.hidden) { wokenAt = performance.now(); wake(); }
      if (want && !(song && song.name === want)) playSong(want);
    });
    // The first touch anywhere is enough to start the music asked for earlier.
    if (typeof document !== 'undefined') {
      for (const n of ['pointerup', 'touchend', 'click', 'keydown']) document.addEventListener(n, () => { if (!ctx || ctx.state !== 'running') unlock(); }, { capture: true, passive: true });
      const vis = safe(() => { if (!ctx) return; if (document.hidden) { const p = ctx.suspend(); if (p && p.catch) p.catch(() => {}); } else wake(); });
      document.addEventListener('visibilitychange', vis);
    }

    // ---------- the band of a beat race: one call per eighth note or drum beat, booked `ahead` seconds before it sounds ----------
    const RIFF = { root: [45, 41, 48, 43, 45, 41, 48, 40], third: [60, 57, 64, 59, 60, 57, 64, 56], lead: [[69, 0, 72, 0, 74, 72, 69, 0], [72, 0, 69, 67, 0, 69, 72, 0], [76, 0, 74, 72, 0, 74, 76, 0], [74, 0, 71, 0, 67, 71, 74, 0], [69, 72, 76, 0, 81, 0, 79, 76], [77, 0, 76, 72, 0, 69, 72, 0], [79, 0, 76, 79, 0, 76, 74, 72], [71, 74, 76, 0, 80, 0, 76, 0]] };
    const band = safe((o, ahead) => {
      if (!ctx) return; const t = ctx.currentTime + Math.max(0.005, ahead), to = sfx;
      if (o.drum) { // the big drums he runs about on
        const D = [(k) => { tone({ t, f: [[0, 150 * k], [0.05, 88 * k], [0.3, 58 * k]], v: 0.62, dur: 0.4, to }); hiss({ t, f: 500, q: 0.6, v: 0.2, dur: 0.06, type: 'lowpass', to }); }, () => { tone({ t, f: [[0, 260], [0.05, 180]], type: 'triangle', v: 0.36, dur: 0.16, to }); hiss({ t, f: 2600, q: 0.5, v: 0.34, dur: 0.17, to }); }, () => { tone({ t, f: [[0, 330], [0.06, 215], [0.25, 170]], v: 0.5, dur: 0.3, to }); hiss({ t, f: 900, q: 0.6, v: 0.16, dur: 0.05, to }); }];
        for (const l of o.drum) D[l](1); if (o.all) { hiss({ t, f: 6500, f1: 3800, q: 0.4, v: 0.3, dur: 1.1, type: 'highpass', to }); tone({ t, f: [[0, 120], [0.08, 52]], v: 0.6, dur: 0.35, to }); } return;
      }
      const q = o.q, k = q.k, b = q.bar % 8, e = q.e, p = q.intro ? 0 : q.part, up = p >= 5 ? 1 : 0; if (q.intro) { if (k % 2 === 0) { tone({ t, f: k ? 1150 : 1500, type: 'square', v: 0.07, dur: 0.05, lp: [5000, 2500], to }); hiss({ t, f: 5000, q: 2, v: 0.12, dur: 0.03, to }); } return; }
      hiss({ t, f: k % 2 ? 8200 : 6800, q: 0.7, v: (k % 2 ? 0.045 : 0.075) + p * 0.004, dur: k % 4 === 2 && p > 2 ? 0.13 : 0.04, type: 'highpass', to: tunes }); if (k % 4 === 0) tone({ t, f: [[0, 105], [0.07, 48]], v: 0.55, dur: 0.16, to: tunes });
      const r = RIFF.root[b], bass = [1, 0, 1, 1, 1, 0, 1, 1][k] || p > 3; if (bass) tone({ t, f: hz(r - 12 + (k === 7 && p > 2 ? 12 : 0)), type: 'sawtooth', v: 0.5, dur: e * 0.92, lp: [900, 260], q: 3, to: tunes });
      if (p >= 2 && (p > 4 ? k !== 1 && k !== 5 : k === 0 || k === 3 || k === 6)) for (const n of [r, r + 7, RIFF.third[b]]) tone({ t, f: hz(n + (n < 52 ? 12 : 0)), type: 'sawtooth', v: 0.17, dur: k === 0 ? e * 1.9 : e * 0.8, lp: [2600, 900], q: 1.4, to: tunes }); // the guitar
      const n = RIFF.lead[b][k]; if (n && p >= 1) { tone({ t, f: hz(n + 12 * up * (b > 3 ? 1 : 0)), type: 'square', v: 0.13 + 0.01 * p, dur: e * 1.5, a: 0.006, vib: [6, 4], lp: [3800, 1500], to: tunes }); if (p >= 6) tone({ t, f: hz(n - 5), type: 'square', v: 0.07, dur: e * 1.2, lp: [3000, 1200], to: tunes }); }
    });
    return {
      band,
      unlock,
      mute(on) { muted = !!on; try { if (ctx) { const g = master.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(muted ? 0 : 1, t); } } catch (e) { /* silent anyway */ } },
      play: safe((name, value) => {
        if (!ctx || muted || !FX[name]) return;
        const p = performance.now(); if (ctx.state !== 'running' && p - wokenAt > 1200) return; // do not pile sounds up while asleep
        if (p - (lastAt[name] ?? -999) < 45) return; lastAt[name] = p;
        const t = ctx.currentTime + 0.008; let to = sfx;
        if (name === 'finish' || name === 'best') { // a new best takes over from the plain fanfare
          if (lastFinish) { lastFinish.gain.cancelScheduledValues(t); lastFinish.gain.setTargetAtTime(0, t, 0.02); }
          to = ctx.createGain(); to.connect(sfx); lastFinish = to; duck(name === 'best' ? 3 : 1.7); const mine = to; setTimeout(() => { try { mine.disconnect(); } catch (e) { /* gone */ } if (lastFinish === mine) lastFinish = null; }, 4500);
        }
        FX[name](t, typeof value === 'number' && isFinite(value) ? value : undefined, to);
      }),
      music: safe((name) => { want = name === 'menu' || name === 'race' ? name : null; /* null: silence, a race with a band of its own */ if (ctx) playSong(want); }),
      roll: safe((speed, ground) => {
        if (!ctx) return; const k = ground ? clamp(speed || 0, 0, 1) : 0;
        if (!rollN) { if (k < 0.02) return; startRoll(); }
        if (Math.abs(k - rollN.k) < 0.008 && (k > 0) === (rollN.k > 0)) return; rollN.k = k;
        const t = ctx.currentTime; rollN.g.gain.setTargetAtTime(k ? 0.05 + 0.2 * Math.pow(k, 0.8) : 0, t, ground ? 0.07 : 0.03);
        if (k) { rollN.lp.frequency.setTargetAtTime(130 + 520 * k, t, 0.1); rollN.lfo.frequency.setTargetAtTime(1.2 + 9 * k, t, 0.1); }
      }),
    };
  };
})();
