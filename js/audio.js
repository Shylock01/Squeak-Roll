// audio.js: every sound effect, and who plays when. The band is js/band.js, the songs are js/songs*.js. All synthesised with WebAudio. Nothing here ever throws: with no audio the game is just silent.
(function () {
  const MC = (globalThis.MC = globalThis.MC || {});
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  MC.createAudio = function () {
    let ctx = null, dead = false, muted = false, master, sfx, tunes, noiseBuf, rollN = null, wokenAt = -9;
    let want = null, song = null, timer = 0, lastFinish = null, lull = null; const lastAt = {};
    const safe = (f) => function (...a) { if (dead) return undefined; try { return f(...a); } catch (e) { return undefined; } };

    function build() {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext; if (!AC) { dead = true; return; }
      try { ctx = new AC({ latencyHint: 'balanced' /* a little more in hand: a busy picture must not make the sound crackle */ }); } catch (e) { dead = true; return; }
      master = ctx.createGain(); master.gain.value = muted ? 0 : 1;
      const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 6; lim.ratio.value = 20; lim.attack.value = 0.002; lim.release.value = 0.14;
      const trim = ctx.createGain(); trim.gain.value = 1; // the compressor adds make-up gain: keep clear of full scale
      sfx = ctx.createGain(); sfx.gain.value = 0.85; tunes = ctx.createGain(); tunes.gain.value = LOUD;
      sfx.connect(lim); tunes.connect(lim); lim.connect(trim); trim.connect(master); master.connect(ctx.destination); if (MC.voice) MC.voice.use(ctx, sfx); /* the cast talks: js/voices.js */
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
      door: (t) => { [72, 79, 84, 91].forEach((m, i) => tone({ t: t + i * 0.07, f: hz(m), v: 0.09, dur: 0.5, a: 0.01 })); },
      note: (t, m) => { marimba(t, m || 72, 0.2, sfx, 0.7); },
      arrive: (t) => { tone({ t, f: [[0, 520], [0.07, 780]], v: 0.14, dur: 0.12 }); },
      locked: (t) => { tone({ t, f: [[0, 240], [0.12, 170]], type: 'triangle', v: 0.26, dur: 0.16 }); tone({ t: t + 0.13, f: [[0, 200], [0.12, 140]], type: 'triangle', v: 0.22, dur: 0.16 }); },
      unlock: (t) => { [67, 72, 76, 79, 84].forEach((m, i) => marimba(t + i * 0.06, m, 0.17, sfx, 0.7)); },
      key: (t, v, to) => { [[0.25, 79], [0.36, 84], [0.47, 88], [0.58, 91], [0.8, 88], [0.92, 91], [1.04, 96]].forEach(([d, m]) => { marimba(t + d, m, 0.16, to, 0.6); pluck(t + d, m, 0.06, to, 0.5); }); },
      // Brahms' lullaby (1868), its first four bars, on the music box, in E flat like the room's own song, which steps back for it
      lullaby: (t, v, to) => { const Q = 0.4, box = (b, m, v) => { if (!(band && band.one('fairy', t + b * Q, m, v, 3, to))) { tone({ t: t + b * Q, f: hz(m), v: v * 0.16, dur: 1.3, to }); tone({ t: t + b * Q, f: hz(m) * 2, v: v * 0.04, dur: 0.6, to }); } };
        for (const [b, m] of [[0, 79], [0.5, 79], [1, 82], [2.5, 79], [3, 79], [4, 82], [6, 79], [6.5, 82], [7, 87], [8, 86], [9.5, 84], [10, 84], [11, 82]]) box(b, m, [0, 0.5, 2.5, 3, 6, 6.5, 9.5].includes(b) ? 0.72 : 1); // the short notes softer, or their ringing covers the long ones
        for (const [b, m] of [[1, 63], [2, 70], [3, 67], [4, 63], [5, 70], [6, 67], [7, 63], [8, 70], [9, 67], [10, 63], [11, 67], [12, 70]]) box(b, m, 0.42); },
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
    const LOUD = 0.42; let band = null, turn = 0, starting = null;
    function pump() {
      if (!song || song.def.led || !ctx || ctx.state !== 'running') return;
      if (song.at < ctx.currentTime) song.at = ctx.currentTime + 0.05; // after a long stall carry on, do not catch up
      song.book(ctx.currentTime + 0.45, muted);
    }
    // full: 0 the song's quiet mix (race map) .. 1 the whole band. The same song simply goes on; `again` starts it from the top
    function playSong(id, full, again) {
      if (song && song.def.id === id && !again) { song.level(full); return; } if (!song && starting === id && id && !again) return; // already on its way
      if (song) { song.stop(again ? 0.15 : 0.45); song = null; }
      starting = id; const mine = ++turn; if (!id) { clearInterval(timer); timer = 0; return; }
      band = band || MC.createBand(ctx, tunes); const def = MC.SONGS[id], room = MC.SONGS[id.replace(/-(\d+|roam)$/, '')] || def;
      const begin = safe(() => { if (mine !== turn || song) return; band.keep([MC.SONGS.menu, room, def]); song = band.open(def, want ? want.full : full); song.at = ctx.currentTime + 0.18; if (!timer) timer = setInterval(safe(pump), 90); pump(); });
      if (band.real(def)) { begin(); return; }
      // the recorded instruments are on their way: better a moment of silence than the electronic ones; those only stand in when something does not load
      band.load(def).then(begin, begin); setTimeout(begin, def.led ? 3000 : 9000);
    }
    const duck = (len) => { const g = tunes.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(LOUD * 0.2, t, 0.05); g.setTargetAtTime(LOUD, t + len, 0.35); };

    function startRoll() {
      const s = ctx.createBufferSource(), lp = ctx.createBiquadFilter(), hp = ctx.createBiquadFilter(), g = ctx.createGain(), am = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
      s.buffer = noiseBuf; s.loop = true; lp.type = 'lowpass'; lp.frequency.value = 150; lp.Q.value = 2.5; hp.type = 'highpass'; hp.frequency.value = 55; g.gain.value = 0; lfo.frequency.value = 2; lg.gain.value = 0.28; am.gain.value = 0.72;
      s.connect(lp); lp.connect(hp); hp.connect(am); lfo.connect(lg); lg.connect(am.gain); am.connect(g); g.connect(sfx); s.start(); lfo.start();
      rollN = { lp, g, lfo, k: 0, on: false };
    }

    const wake = () => { const p = ctx.resume && ctx.resume(); if (p && p.catch) p.catch(() => {}); };
    const unlock = safe(() => {
      if (!ctx) { build(); if (!ctx) return; } if (ctx.state !== 'running') { const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, ctx.sampleRate); s.connect(ctx.destination); s.start(); } // iOS wants a sound inside the first tap
      if (ctx.state !== 'running' && !document.hidden) { wokenAt = performance.now(); wake(); }
      if (want && !(song && song.def.id === want.id) && !(turn && starting === want.id)) playSong(want.id, want.full);
    });
    // The first touch anywhere is enough to start the music asked for earlier.
    if (typeof document !== 'undefined') {
      for (const n of ['pointerup', 'touchend', 'click', 'keydown']) document.addEventListener(n, () => { if (!ctx || ctx.state !== 'running') unlock(); }, { capture: true, passive: true });
      const vis = safe(() => { if (!ctx) return; if (document.hidden) { const p = ctx.suspend(); if (p && p.catch) p.catch(() => {}); } else wake(); });
      document.addEventListener('visibilitychange', vis);
    }

    // ---------- the band of a beat race: one call per eighth note or drum beat, booked `ahead` seconds before it sounds ----------
    const beat = safe((o, ahead) => {
      if (!ctx) return; const t = ctx.currentTime + Math.max(0.005, ahead), to = sfx;
      if (o.drum) { // the big drums he runs about on
        const D = [(k) => { tone({ t, f: [[0, 150 * k], [0.05, 88 * k], [0.3, 58 * k]], v: 0.62, dur: 0.4, to }); hiss({ t, f: 500, q: 0.6, v: 0.2, dur: 0.06, type: 'lowpass', to }); }, () => { tone({ t, f: [[0, 260], [0.05, 180]], type: 'triangle', v: 0.36, dur: 0.16, to }); hiss({ t, f: 2600, q: 0.5, v: 0.34, dur: 0.17, to }); }, () => { tone({ t, f: [[0, 330], [0.06, 215], [0.25, 170]], v: 0.5, dur: 0.3, to }); hiss({ t, f: 900, q: 0.6, v: 0.16, dur: 0.05, to }); }];
        for (const l of o.drum) D[l](1); if (o.all) { hiss({ t, f: 6500, f1: 3800, q: 0.4, v: 0.3, dur: 1.1, type: 'highpass', to }); tone({ t, f: [[0, 120], [0.08, 52]], v: 0.6, dur: 0.35, to }); } return;
      }
      if (song && song.def.led && !muted) { const q = o.q, i = (q.bar * 8 + q.k) * 2; song.play(i, t, q.e / 2); song.play(i + 1, t + q.e / 2, q.e / 2); }
    });
    return {
      band: beat,
      unlock,
      // Asked for when the game opens, before anybody has touched anything. An installed app may play at once; a page in a browser stays silent until the first tap, that is the browser's rule. heard(): called when sound does run
      early: safe((heard) => { if (!ctx) build(); if (!ctx) return; ctx.addEventListener('statechange', () => { if (ctx.state === 'running') heard(); }); if (!document.hidden) wake(); }),
      get live() { return !!ctx && ctx.state === 'running'; }, get waits() { return !dead && !!ctx && ctx.state !== 'running'; },
      // how many beats of the running song have been heard so far (for things that move to the music); null while there is none
      beat() { if (!ctx || !song || ctx.state !== 'running' || song.def.led) return null; const len = 15 / song.song.bpm; return Math.max(0, (song.step - (song.at - ctx.currentTime + (ctx.outputLatency || ctx.baseLatency || 0)) / len) / 4); },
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
        if (name === 'lullaby') { if (lull) lull.gain.setTargetAtTime(0, t, 0.06); lull = to = ctx.createGain(); to.gain.value = 0.62; to.connect(sfx); duck(5.4); const mine = to; setTimeout(() => { try { mine.disconnect(); } catch (e) { /* gone */ } if (lull === mine) lull = null; }, 9000); } // touched again: from the start, not two at once
        FX[name](t, typeof value === 'number' && isFinite(value) ? value : undefined, to);
      }),
      // which song: 'menu', a room's id or a key race's id (MC.SONGS); null = silence
      music: safe((id, full = 1, again = false) => { if (id && !MC.SONGS[id]) id = 'bedroom'; want = id ? { id, full } : null; if (ctx) playSong(id, full, again); }),
      // fetch the instruments of these songs ahead of time, one song after the other
      ready: (ids) => { (async () => { for (const id of ids) if (MC.SONGS[id]) try { await MC.fetchSong(id); if (band) await band.load(MC.SONGS[id]); } catch (e) { /* later, then */ } })(); },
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
