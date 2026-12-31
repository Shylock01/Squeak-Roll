// voices.js: how each of the cast sounds when they talk. No words: short real sounds ("hm?", "oh!", a chuckle), one real person for each character with fur or skin (tools/vox/build.py); a toy bleeps, wood clacks, bugs click and chatter, birds chirp (tools/vox/things.py). The sounds: js/vox/<id>.js, whose they are: CREDITS.md.
//   MC.voice.use(ctx, out)          where the sound goes (js/audio.js in the game, js/creator.js in the Character Creator)
//   MC.voice.load(id)               fetch somebody's voice early; otherwise it comes with the first talk
//   MC.say(id, T, move, now, m, key) on every picture while someone talks. T: seconds into the move, move.s: how long he talks; now.near: how far away Rolliko is (softer from afar); m: trust, 0 .. 1 (Mosk); key: who exactly, where several share one voice
//   MC.lips(key, T, else)           how far the mouth is open right now, 0 .. 1: it follows the real sound; `else` as long as there is no voice
{
  const MC = (globalThis.MC = globalThis.MC || {}), { max, min, random, floor } = Math, clamp = (v, a, b) => max(a, min(b, v));
  // gap: the pauses between two sounds (1: about 0.6 s). even: always exactly the same pitch. fun: how often a talk ends with a laugh
  const WAYS = { adventurer: { gap: 0.6, fun: 0.35 }, guinea: { gap: 1.2, fun: 0.25 }, beetle: { gap: 0.5, fun: 0.25 }, pet: { gap: 1.5, fun: 0.1, even: true }, lizard: { gap: 1.4, fun: 0.35 }, hedgehog: { gap: 0.9, fun: 0.3 }, cardinal: { gap: 0.8, fun: 0 }, chihuahua: { gap: 0.8, fun: 0.25 }, bunny: { gap: 1.4, fun: 0.25 }, millipede: { gap: 0.45, fun: 0.4 }, bat: { gap: 0.9, fun: 0.75 }, grasshopper: { gap: 0.9, fun: 0 }, frog: { gap: 0.4, fun: 0.6 }, salamander: { gap: 1.2, fun: 0.4 }, doll: { gap: 0.85, fun: 0.3 }, chef: { gap: 0.6, fun: 0.6 }, mouse: { gap: 0.8, fun: 0.3 }, 'mouse-f': { gap: 0.8, fun: 0.3 } };
  const files = {}; // id -> { L: [[start, length, kind, loudness 25 times a second]], raw, buf, last }
  let C = null, OUT = null, playing = 0; const talks = new Map(), asked = new Set();
  MC.vox = (id, L, text) => { files[id] = { L, raw: text, buf: null, last: [] }; decode(files[id]); };
  function decode(f) { if (!C || !f.raw) return; const s = atob(f.raw), u = new Uint8Array(s.length); for (let i = 0; i < u.length; i++) u[i] = s.charCodeAt(i); f.raw = null; try { C.decodeAudioData(u.buffer, (b) => { f.buf = b; }, () => {}); } catch (e) { /* silent then */ } }
  function load(id) { if (!WAYS[id] || asked.has(id) || typeof document === 'undefined') return; asked.add(id); const e = document.createElement('script'); e.src = `js/vox/${id}.js`; e.onerror = () => { e.remove(); setTimeout(() => asked.delete(id), 4000); }; document.head.append(e); }
  // what he says this time: something to begin with, then more, never the same twice running, perhaps a laugh at the end
  // a move that brings its own score (Lidka): cues = [[when, kind, how loud, how long it must last (0: as it is)], ...]; among the sounds of a kind the one that fits best in length, then fitted exactly
  function score(f, cues, from) { return cues.filter((c) => c[0] >= from - 0.05).map(([t, kind, v, d]) => { const all = f.L.map((_, i) => i).filter((i) => f.L[i][2] === kind); if (!all.length) return null; const i = d ? all.reduce((a, b) => (Math.abs(f.L[a][1] - d) < Math.abs(f.L[b][1] - d) ? a : b)) : all[floor(random() * all.length)]; return { i, t, v, r: d ? clamp(f.L[i][1] / d, 0.8, 1.25) : 0.96 + 0.08 * random() }; }).filter(Boolean).sort((a, b) => a.t - b.t); }
  function plan(id, move, from, m) {
    if (move.cues) return score(files[id], move.cues, from); const f = files[id], s = move.s, W = WAYS[id], end = s - 0.3, O = []; let t = max(from, 0.3), n = 0; const all = f.L.map((_, i) => i), of = (...k) => all.filter((i) => k.includes(f.L[i][2])), own = of('s').length > 0;
    const take = (L, room) => { L = L.filter((i) => f.L[i][1] <= room && !O.some((o) => o.i === i)); const fresh = L.filter((i) => !f.last.includes(i)); L = fresh.length ? fresh : L; if (!L.length) return -1; const i = L[floor(random() * L.length)]; f.last.push(i); if (f.last.length > f.L.length * 0.6) f.last.shift(); return i; };
    const laugh = random() < W.fun && (!own || m > 0.5) ? take(of('l'), end - t) : -1, stop = laugh < 0 ? end : end - f.L[laugh][1] - 0.35 * W.gap;
    while (n < 12) { const i = take(own ? of(m > 0.5 ? 'f' : 's') : n && random() < 0.8 ? of('m') : of('o'), stop - t); if (i < 0) break; const r = W.even ? 1 : 0.97 + 0.06 * random(); O.push({ i, t, r }); t += f.L[i][1] / r + (0.42 + 0.4 * random()) * W.gap; n++; }
    if (laugh >= 0) O.push({ i: laugh, t: min(t, end - f.L[laugh][1]), r: W.even ? 1 : 0.98 + 0.04 * random() }); return O;
  }
  const hush = (q) => { for (const { g, s } of q.on) try { g.gain.setTargetAtTime(0, C.currentTime, 0.025); s.stop(C.currentTime + 0.15); } catch (e) { /* over already */ } q.on.clear(); };
  function play(q, o, d) {
    const f = files[q.id], [a, l] = f.L[o.i], v = o.v ?? 1; if (!C || C.state !== 'running' || !f.buf || q.loud < 0.02 || playing > 7) return; const s = C.createBufferSource(), g = C.createGain(); s.buffer = f.buf; s.playbackRate.value = o.r; g.gain.value = q.loud * v; s.connect(g); g.connect(OUT); s.start(C.currentTime + max(0, d), a, l + 0.03); playing++;
    const me = { g, s }; q.on.add(me); s.onended = () => { playing--; g.disconnect(); q.on.delete(me); }; const look = () => { if (!q.on.has(me)) return; if (performance.now() - q.seen > 450) return hush(q); g.gain.setTargetAtTime(q.loud * v, C.currentTime, 0.05); setTimeout(look, 120); }; setTimeout(look, 120); // he turns to something else, or walks away: his voice goes too
  }
  MC.voice = { WAYS, files, plan, load, use(ctx, out) { C = ctx; OUT = out; for (const id in files) decode(files[id]); } };
  MC.say = function (id, T, move, now = {}, m = 0, key = id) {
    try {
      let q = talks.get(key); if (!q || T < q.T || performance.now() - q.seen > 3000) { if (q) hush(q); talks.set(key, (q = { id, O: null, n: 0, T, on: new Set() })); if (talks.size > 40) talks.delete(talks.keys().next().value); }
      q.T = T; q.seen = performance.now(); q.loud = now.near === undefined ? 0.9 : 0.9 * clamp(1 - (now.near - 5) / 17, 0, 1) ** 1.4; if (!files[id]) return load(id); if (!q.O) q.O = plan(id, move, T, m);
      while (q.n < q.O.length && q.O[q.n].t <= T + 0.04) { const o = q.O[q.n++]; if (o.t > T - 0.15) play(q, o, o.t - T); }
    } catch (e) { /* silent then */ }
  };
  MC.lips = function (key, T, other) {
    const q = talks.get(key); if (!q || !q.O) return other; const L = files[q.id].L;
    for (const o of q.O) { const u = (T - o.t) * o.r, [, l, , e] = L[o.i]; if (u < 0 || u >= l) continue; const x = u * 25, i = floor(x), a = +e[i] || 0, b = +e[i + 1] || 0; return ((a + (b - a) * (x - i)) / 9) * 0.95; } return 0;
  };
}
