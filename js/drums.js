// drums.js: a beat race. No road and no wheel: he runs about on three drums while the beats of a song slide towards them on a
// three-lane track. When a beat touches its drum, the drum goes off: whoever stands on it is thrown up and loses a heart.
//
// A level is one of these when it has `drums: { at: [x, y, z], parts: [{ bpm, v, bars: ['2...1...', ...] }], hearts }` (js/levels/bedroom-10.js):
//   one letter per eighth note, eight to a bar: . nothing, 1 2 3 that drum, a = 1+2, b = 2+3, c = 1+3, * all three (jump!)
//   v = how fast the beats slide, in units per second. The song goes on through all parts; the first part is preceded by two bars of count-in.
// The sim, the picture and the music (audio.song) all read one clock: song time T, in seconds.
(function () {
  const MC = (globalThis.MC = globalThis.MC || {}), { clamp, lerp } = MC, LANES = { 1: [0], 2: [1], 3: [2], a: [0, 1], b: [1, 2], c: [0, 2], '*': [0, 1, 2] };
  const GAP = 4.3, RAD = 1.9, FAR = 66, RISE = 0.07, X = [-GAP, 0, GAP], EDGE = GAP + RAD - 0.25, REACH = RAD + 0.28, RUN = 8.6, JUMP = 10.6, GRAV = 28, COL = ['#ff4f6d', '#ffc928', '#35a7ff'], ease = (r, dt) => 1 - Math.exp(-r * dt), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

  MC.buildDrums = function (map) {
    const Q = map.drums, at = Q.at, notes = [], steps = [], cuts = []; let t = 0, S = 0; const parts = [{ ...Q.parts[0], bars: ['........', '........'], intro: true }, ...Q.parts];
    parts.forEach((p, pi) => { const e = 30 / p.bpm; cuts.push({ t, S, v: p.v }); p.bars.forEach((b, bi) => { for (let k = 0; k < 8; k++) { const ch = b[k] || '.'; steps.push({ t, k, e, bar: steps.length >> 3, part: pi, intro: !!p.intro, of: parts.length - 1 }); if (LANES[ch]) notes.push({ t, S, lanes: LANES[ch], all: ch === '*' }); t += e; S += e * p.v; } }); });
    cuts.push({ t, S, v: parts[parts.length - 1].v }); const end = t + 0.6, slide = (T) => { let c = cuts[0]; for (const q of cuts) if (q.t <= T) c = q; return c.S + (T - c.t) * c.v; }; // how far the track has moved
    const drums = { at, notes, steps, slide, end, hearts: Q.hearts || 3, X, RAD, GAP, FAR, RISE, COL, live: null,
      view(st, asp) { const tall = clamp((1.2 - asp) / 0.7, 0, 1), lx = st.x - at[0], x = at[0] + lx * lerp(0.12, 0.2, tall), back = lerp(10.5, 16.9, tall), up = lerp(6.2, 9.2, tall); return { eye: [x, at[1] + up, at[2] + back], at: [at[0] + lx * 0.1, at[1] + lerp(0.6, 0.9, tall), at[2] - lerp(9, 8, tall)], fov: lerp(0.95, 1.12, tall) }; } };
    const mid = () => ({ x: at[0], y: at[1], z: at[2], h: 0, halfW: EDGE, solid: true });
    return { map, drums, ds: 1, n: 0, length: 100, startS: 0, finishS: 100, steps: [], gaps: [], px: [], pz: [], ph: [], pw: [], y0: [], y1: [], solid: [], cell: () => 0, isSolid: () => true, halfW: () => EDGE, yAt: () => at[1], at: (s) => (s === 11 || (s >= 100 && s !== 105) ? { ...mid(), y: -400 } : mid()), /* no start and finish arches on a stage */ project: () => ({ s: 0, d: 0 }), span: () => [0, 100] };
  };

  MC.createDrumSim = function (course, haz) {
    const D = course.drums, [cx, cy, cz] = D.at, events = [], st = { phase: 'ready', phaseT: 0, phaseLen: 0, nowheel: true, x: cx, y: cy, z: cz, h: 0, speed: 0, vy: 0, roll: 0, lean: 0, crouch: 0, charge: 0, charging: false, air: false, airT: 0, landT: 10, tip: 0, tipDir: 1, invuln: 0, step: 0, s: 0, d: 0, time: 0, falls: 0, progress: 0, flail: 0, tumble: 0, mouse: {}, wheel: {}, hearts: D.hearts };
    const sim = { input: { mx: 0, my: 0, cam: 0 }, st, events, course, ledges: [], step, go, haz, lost: null, T: 0, tap: (w) => { if (w === 'jump') wish = 0.13; } }, emit = (type, o) => events.push({ type, ...o }), L = (D.live = { T: 0, boom: [-9, -9, -9], hit: -9, hurtX: 0, over: false }); if (haz) { haz.reset(); haz.emit = (type, o) => emit(type, o); }
    let vx = 0, wish = 0, n = 0, m = 0, told = false; const AHEAD = 0.16; // the sounds are booked this much early, so they come exactly on time
    const setPhase = (p) => { st.phase = p; st.phaseT = 0; };
    function go() { if (st.phase === 'ready') { setPhase('walk'); emit('go'); } }
    function move(dt, on) {
      let mx = on && Number.isFinite(sim.input.mx) ? clamp(sim.input.mx, -1, 1) : 0; const k = Math.abs(mx) >= 0.12; mx = k ? Math.sign(mx) * Math.min(1, Math.abs(mx) * 1.35) : 0; // left and right only; a stick pushed most of the way already runs
      const a = (st.air ? 46 : 95) * dt, tx = mx * RUN; vx += clamp(tx - vx, -a, a);
      st.x = clamp(st.x + vx * dt, cx - EDGE, cx + EDGE); st.z = cz; if (k) st.h = wrap(st.h + wrap(Math.sign(mx) * 1.25 - st.h) * ease(16, dt)); else st.h = wrap(st.h + wrap(0 - st.h) * ease(5, dt));
      wish = Math.max(0, wish - dt); if (on && wish > 0 && !st.air) { wish = 0; st.vy = JUMP; st.air = true; st.airT = 0; emit('jump', { power: 0.15 }); }
      if (st.air) { st.airT += dt; st.vy -= GRAV * dt; st.y += st.vy * dt; if (st.y <= cy) { const hit = -st.vy; st.y = cy; st.vy = 0; st.air = false; st.landT = 0; emit('land', { impact: Math.min(4, hit * 0.3) }); } }
      st.speed = Math.abs(vx); st.step += st.speed * dt * 1.75; st.flail = Math.max(0, st.flail - dt * (st.air ? 0.5 : 5)); st.tumble = st.flail > 0 && st.air ? Math.min(1, st.tumble + dt * 1.5) : 0;
    }
    function step(dt) {
      if (!(dt > 0)) return; st.phaseT += dt; if (st.phase === 'ready') return; st.landT += dt; st.invuln = Math.max(0, st.invuln - dt); if (haz) haz.step(dt, sim);
      if (st.phase === 'walk') {
        sim.T += dt; L.T = st.time = sim.T; move(dt, true);
        while (n < D.steps.length && D.steps[n].t <= sim.T + AHEAD) { const q = D.steps[n++]; emit('song', { at: q.t, q }); }
        while (m < D.notes.length && D.notes[m].t <= sim.T) { // a beat touches its drum
          const q = D.notes[m++]; let on = false; for (const l of q.lanes) { L.boom[l] = sim.T; if (Math.abs(st.x - cx - X[l]) < REACH && st.y - cy < 0.34) on = true; } emit('boom', { lanes: q.lanes, all: q.all });
          if (on && st.invuln <= 0) { st.hearts--; st.falls++; st.invuln = 1.35; st.vy = 14.5; st.air = true; st.airT = 0; st.flail = 1; st.tumble = 0; wish = 0; L.hit = sim.T; emit('hit', { x: st.x, y: st.y, z: st.z }); emit('ouch', { left: st.hearts }); if (st.hearts <= 0) { sim.lost = {}; L.over = true; st.invuln = 0; emit('flop', { part: Math.round(clamp(sim.T / D.end, 0, 0.99) * 100) }); setPhase('lost'); } }
        }
        const nx = D.notes[m]; if (!told && nx && nx.all && nx.t - sim.T < 1.7) { told = true; emit('say', { text: 'Gold bar: jump!' }); }
        for (let i = m; i < D.notes.length && D.notes[i].t <= sim.T + AHEAD; i++) if (!D.notes[i].booked || D.notes[i].booked !== sim) { D.notes[i].booked = sim; emit('song', { at: D.notes[i].t, drum: D.notes[i].lanes, all: D.notes[i].all }); }
        st.progress = clamp(sim.T / D.end, 0, 1); if (st.phase === 'walk' && sim.T >= D.end) { L.over = true; setPhase('finish'); emit('finish', { time: D.hearts - st.hearts }); }
      } else { sim.T += dt; L.T = sim.T; move(dt, false); if (st.phase === 'finish' || st.phase === 'lost') st.h = wrap(st.h + wrap(0 - st.h) * ease(6, dt)); }
      Object.assign(st.mouse, { x: st.x, y: st.y, z: st.z, vx: 0, vy: 0, vz: 0, spin: 0 }); Object.assign(st.wheel, { x: st.x, y: st.y - 60, z: st.z, vx: 0, vy: 0, vz: 0, spin: 0 });
    }
    return sim;
  };

  // ---------- a player for tests: knows the whole song and plans the calmest way through it ----------
  function plan(D, slack) {
    const h = 0.25 / RUN, NX = Math.round((EDGE * 2) / 0.25) + 1, A = Math.floor((2 * JUMP) / GRAV / h) + 1, NT = Math.ceil(D.end / h), W = NX * (A + 1), INF = 1e9, x = (i) => -EDGE + i * 0.25, up = (a) => { const t = a * h; return JUMP * t - (GRAV / 2) * t * t; }, bad = new Array(NT + 1); // cells where he would be hit at that moment
    for (const q of D.notes) for (let k = Math.max(0, Math.floor((q.t - slack) / h)); k <= Math.min(NT, Math.ceil((q.t + slack) / h)); k++) { const b = bad[k] || (bad[k] = new Uint8Array(NX)); for (let i = 0; i < NX; i++) if (q.lanes.some((l) => Math.abs(x(i) - X[l]) < REACH + 0.15)) b[i] = 1; }
    let next = new Float64Array(W), cur; const move = new Array(NT); const free = (k, i, a) => !(bad[k] && bad[k][i] && (a === 0 || up(a) < 0.5));
    for (let k = NT - 1; k >= 0; k--) { cur = new Float64Array(W).fill(INF); const mv = (move[k] = new Int8Array(W)); for (let i = 0; i < NX; i++) for (let a = 0; a <= A; a++) { if (!free(k, i, a)) continue; let b = INF, c = 0; for (const s of [0, -1, 1]) { const j = i + s; if (j < 0 || j >= NX) continue; const na = a ? (a >= A ? 0 : a + 1) : 0, e = next[j * (A + 1) + na] + (s ? 1 : 0) + Math.abs(Math.abs(x(j)) % GAP > GAP / 2 ? 0.04 : 0); if (e < b) { b = e; c = s; } if (!a) { const e2 = next[j * (A + 1) + 1] + 9 + (s ? 1 : 0); if (e2 < b) { b = e2; c = s + 10; } } } cur[i * (A + 1) + a] = b; mv[i * (A + 1) + a] = c; } next = cur; }
    let i = Math.round(EDGE / 0.25), a = 0; if (next[i * (A + 1)] >= INF) return null; const P = []; for (let k = 0; k < NT; k++) { const c = move[k][i * (A + 1) + a], j = c >= 5 ? c - 10 : c; P.push({ x: x(i), jump: c >= 5 }); i += j; a = a ? (a >= A ? 0 : a + 1) : c >= 5 ? 1 : 0; } return { P, h };
  }
  MC.drumPlan = plan;
  MC.drumPilot = function (sim) {
    const D = sim.course.drums, I = sim.input; I.cam = 0; I.mx = I.my = 0; if (sim.st.phase !== 'walk') return; const Q = D.plan || (D.plan = plan(D, 0.05) || plan(D, 0.02)); if (!Q) return; const k = Math.floor((sim.T + 0.02) / Q.h), q = Q.P[Math.min(Q.P.length - 1, k + 1)]; I.mx = clamp((D.at[0] + q.x - sim.st.x) * 3, -1, 1); if (Math.abs(I.mx) < 0.13) I.mx = 0; if (Q.P[k] && (Q.P[k].jump || (Q.P[k + 1] && Q.P[k + 1].jump)) && !sim.st.air) sim.tap('jump');
  };

  // ---------- the show ---------- what moves: beats, drum skins, the filling circles that say when, the speakers. A thing for `hazards`.
  MC.drumShow = () => (H, course) => {
    const D = course.drums, [cx, cy, cz] = D.at, { G, M } = MC, NEAR = RAD + 0.1, lit = (c, k) => { c = MC.col(c); return [c[0], c[1], c[2], k]; };
    return { s0: 0, s1: 0, far: 1e9, reset() {}, step() {}, draw(R, t) {
      const L = D.live; if (!L) return; const T = L.T, S = D.slide(T), beat = D.steps.find((q) => q.t + q.e * 2 > T && q.k % 2 === 0) || D.steps[0], pulse = Math.exp(-6 * Math.max(0, T - beat.t)), model = (k, f) => H.model(R, 'drum-' + k, f), road = (z) => cy + Math.max(0, z - NEAR) * RISE + 0.05;
      // lines across the track, one per beat
      for (const q of D.steps) { if (q.k % 2 || q.t < T) continue; const z = D.slide(q.t) - S + NEAR; if (z > FAR) break; R.draw(model(q.k ? 'line' : 'bar', () => G.box(GAP * 3 - 0.5, 0.03, q.k ? 0.09 : 0.2, lit(q.k ? '#8f7bff' : '#d9ccff', 0.5))), M.t(cx, road(z), cz - z), { cast: false }); }
      // the beats
      if (!L.over) for (const q of D.notes) { if (q.t < T) continue; const z = q.S - S + NEAR; if (z > FAR) break; const k = Math.min(1, (FAR - z) / 5), y = road(z) + 0.28, near = clamp(1 - (z - NEAR) / 9, 0, 1);
        if (q.all) { R.draw(model('all', () => { const g = G.rbox(GAP * 3 - 0.7, 0.7, 1.5, 0.3, lit('#ffb800', 0.42), 5); for (let i = -4; i <= 4; i++) G.into(g, G.xf(G.box(0.34, 0.74, 1.52, lit('#fff6cf', 0.6)), M.t(i * 1.35, 0, 0))); return g; }), M.mul(M.t(cx, y, cz - z), M.s(k)), { gloss: 0.8, rim: 0.5 }); R.sprite(cx, y + 0.5, cz - z, 3.2 + near * 2, '#ffd34a', 0.35, 0); if (z < 26) R.light(cx, y + 1.4, cz - z, 11, '#ffc83a', 1.2); }
        else for (const l of q.lanes) { R.draw(model('n' + l, () => { const g = G.rbox(3.3, 0.7, 1.5, 0.3, lit(COL[l], 0.42), 5); return G.into(g, G.xf(G.rbox(2.4, 0.2, 0.6, 0.09, lit('#ffffff', 0.7), 4), M.t(0, 0.31, 0))) || g; }), M.mul(M.t(cx + X[l], y, cz - z), M.s(k)), { gloss: 0.8, rim: 0.5 }); R.sprite(cx + X[l], y + 0.4, cz - z, 1.7 + near, COL[l], 0.35, 0); } }
      // the drums: a circle fills the skin while the next beat comes, and at the bang the skin jumps
      for (let l = 0; l < 3; l++) { const age = T - L.boom[l], bang = age < 1 ? Math.exp(-7 * age) : 0, wob = age < 0.6 ? Math.sin(age * 46) * Math.exp(-8 * age) * 0.16 : 0, x = cx + X[l], nx = L.over ? null : D.notes.find((q) => q.t >= T && q.lanes.includes(l)), w = nx ? clamp(1 - (nx.t - T) / 0.85, 0, 1) : 0;
        R.draw(model('skin' + l, () => G.cyl(RAD - 0.12, RAD - 0.12, 0.1, '#fff4dc', 40)), M.mul(M.t(x, cy - 0.06 + wob, cz), M.s(1, 1, 1)), { gloss: 0.4, flash: bang * 0.75, flashColor: MC.col(COL[l]).slice(0, 3) });
        if (w > 0.02) R.draw(model('fill' + l, () => G.cyl(1, 1, 0.02, lit(COL[l], 0.3), 36)), M.mul(M.t(x, cy + 0.015 + wob, cz), M.s((RAD - 0.16) * w, 1, (RAD - 0.16) * w)), { cast: false, alpha: 0.55 + 0.45 * w });
        if (bang > 0.02) { R.light(x, cy + 1.6, cz, 12, COL[l], 3 * bang); R.sprite(x, cy + 0.3, cz, 2 + 9 * age, COL[l], 0.55 * bang, 0); for (let i = 0; i < 9; i++) { const a = i * 0.698 + l, r = RAD * 0.7 + age * 9; R.sprite(x + Math.cos(a) * r, cy + 0.5 + age * 5 - age * age * 9, cz + Math.sin(a) * r * 0.6, 0.16, i & 1 ? '#ffffff' : COL[l], bang, 1, a); } } else R.light(x, cy + 3.6, cz + 2.4, 11, MC.mix ? MC.mix(COL[l], '#ffffff', 0.55) : '#ffffff', 2.6 + 0.8 * w); }
      R.light(cx, cy + 7, cz + 9, 26, '#ffe9c8', 2.2); // the spotlight on the stage
      // the speakers beat in time
      for (const [x, y, z, r, f] of D.cones || []) { const k = 1 + 0.12 * pulse; R.draw(model('cone', () => G.lathe([[0, 0.12], [0.24, 0.2], [0.3, 0.06], [0.82, 0.36], [0.95, 0.42], [1, 0.3], [1, 0]], (rr) => (rr < 0.31 ? '#3a2f55' : rr < 0.86 ? '#5b4a86' : '#ffffff'), 26)), M.mul(M.t(x, y, z), f ? M.ry(f) : M.id(), M.rx(Math.PI / 2), M.s(r * (0.96 + 0.04 * k), r * k, r * (0.96 + 0.04 * k))), { gloss: 0.4, cast: false }); }
      for (const [x, y, z, c] of D.lamps || []) R.sprite(x, y, z, 1.5 + pulse * 1.1, c, 0.5 + 0.35 * pulse, 0);
    } };
  };

  // stage, track and speakers: call from decor(k)
  MC.drumStage = function (k) {
    const D = k.course.drums, [cx, cy, cz] = D.at, { G, M } = k, put = (g, m, mat = 'TOYSHINE') => k.add('gloss', g, M.mul(M.t(cx, cy, cz), m), mat), NEAR = RAD + 0.1, len = FAR - NEAR, tilt = Math.atan(RISE); D.cones = []; D.lamps = [];
    for (let l = 0; l < 3; l++) { const c = COL[l], b = 2.1; put(G.cyl(RAD, RAD * 0.94, b, c, 44), M.t(X[l], -0.14 - b / 2, 0)); put(G.torus(RAD - 0.02, 0.13, '#ffffff', 44, 10), M.t(X[l], -0.06, 0)); put(G.torus(RAD * 0.95, 0.13, '#ffffff', 44, 10), M.t(X[l], -b, 0)); const zig = []; for (let i = 0; i <= 24; i++) { const a = (i / 24) * Math.PI * 2, r = RAD + 0.03; zig.push([Math.cos(a) * r, i % 2 ? -b + 0.15 : -0.25, Math.sin(a) * r]); } put(G.tube(zig, 0.055, '#fff2c4', 6), M.t(X[l], 0, 0)); }
    put(G.rbox(GAP * 3 + 3, 0.9, 7.6, 0.35, '#24408f', 4), M.t(0, -2.75, 0)); put(G.rbox(GAP * 3 + 3.3, 0.3, 7.9, 0.14, '#ffc928', 3), M.t(0, -2.45, 0)); for (let i = 0; i < 12; i++) { const x = -7.2 + i * 1.31; put(G.sphere(0.22, [1, 0.86, 0.5, 0.6], 10, 8), M.t(x, -2.75, 3.85)); }
    const t = M.mul(M.t(0, (len / 2) * RISE - 0.12, -NEAR - len / 2), M.rx(tilt)), L2 = len / Math.cos(tilt); put(G.box(GAP * 3 - 0.3, 0.2, L2, '#241447'), t, 'MATTE'); for (let l = 0; l < 3; l++) { const c = MC.col(COL[l]); put(G.box(3.5, 0.02, L2, [c[0] * 0.3 + 0.1, c[1] * 0.3 + 0.06, c[2] * 0.3 + 0.16, 0.05]), M.mul(t, M.t(X[l], 0.12, 0)), 'MATTE'); } for (const x of [-1.5, -0.5, 0.5, 1.5]) put(G.box(0.12, 0.12, L2, x % 1.5 ? [0.8, 0.72, 1, 0.4] : [1, 0.8, 0.3, 0.5]), M.mul(t, M.t(x * GAP * 0.985, 0.14, 0)), 'MATTE');
    // the wall of speakers the beats come out of, and a stack on each side of the stage
    const box = (x, y, z, w, h, c, f = 0) => { put(G.rbox(w, h, 3.4, 0.35, c, 4), M.mul(M.t(x, y, z), M.ry(f))); put(G.rbox(w - 0.7, h - 0.7, 0.2, 0.08, '#2b1d4d', 3), M.mul(M.t(x, y, z), M.ry(f), M.t(0, 0, 1.68)), 'MATTE'); }, cone = (x, y, z, r, f = 0) => D.cones.push([cx + x, cy + y, cz + z, r, f]), top = len * RISE;
    for (let l = 0; l < 3; l++) { box(X[l] * 1.12, top + 6.6, -FAR - 1.8, 4.7, 6.2, COL[l]); cone(X[l] * 1.12, top + 6.4, -FAR + 0.05, 2); put(G.box(3.6, 3, 1, '#0d0720'), M.t(X[l], top + 1.5, -FAR - 1), 'MATTE'); } for (const e of [-1, 1]) put(G.rbox(1, 3.6, 3.4, 0.3, '#24408f', 3), M.t(e * 7, top + 1.6, -FAR - 1.8)); put(G.rbox(16, 1, 3.8, 0.3, '#ffc928', 3), M.t(0, top + 3.2, -FAR - 1.8)); put(G.rbox(16, 1, 3.8, 0.3, '#24408f', 3), M.t(0, top - 0.7, -FAR - 1.8));
    for (const e of [-1, 1]) { const f = -e * 0.35, x = e * 11.4, z = -5; box(x, 0.4, z, 5, 5.4, '#3566c8', f); box(x, 4.9, z, 4.2, 3.4, '#6db4f5', f); put(G.rbox(6.4, 0.8, 5.4, 0.3, '#24408f', 3), M.t(x, -2.7, z)); const c = Math.cos(f), n = Math.sin(f), o = (y, r) => cone(x + n * 1.85, y, z + c * 1.85, r, f); o(0.4, 1.9); o(4.9, 1.2); D.lamps.push([cx + x, cy + 7.6, cz + z, e > 0 ? '#7fd0ff' : '#ffb347']); put(G.sphere(0.55, [1, 0.95, 0.8, 0.7], 14, 10), M.t(x, 7.2, z)); }
    for (let i = 1; i < 6; i++) for (const e of [-1, 1]) { const z = NEAR + (i / 6) * len; D.lamps.push([cx + e * 7.4, cy + (z - NEAR) * RISE + 0.9, cz - z, COL[(i + (e > 0 ? 1 : 0)) % 3]]); put(G.cyl(0.16, 0.16, 1.2, '#ffffff', 10), M.t(e * 7.4, (z - NEAR) * RISE + 0.1, -z)); put(G.sphere(0.4, MC.col(COL[(i + (e > 0 ? 1 : 0)) % 3]).slice(0, 3).concat(0.6), 12, 8), M.t(e * 7.4, (z - NEAR) * RISE + 0.9, -z)); put(G.box(0.9, 0.16, 0.5, '#ffffff'), M.t(e * 6.9, (z - NEAR) * RISE - 0.35, -z)); }
    // posts down to whatever stands below
    const post = (x, z, y1) => { const g = k.room?.collider.ground(cx + x, cz + z, cy + y1 - 1), y0 = g ? g.y - cy : -cy, h = y1 - y0; put(G.cyl(0.42, 0.5, h, '#3566c8', 14), M.t(x, y0 + h / 2, z)); put(G.cyl(1, 1.25, 0.5, '#ffc928', 18), M.t(x, y0 + 0.25, z)); }; for (const e of [-1, 1]) { post(e * 6.6, -2.4, -3); post(e * 6.6, 2.4, -3); post(e * 11.4, -5, -3); for (const z of [22, 44, FAR + 1.8]) post(e * 5.6, -z, (z - NEAR) * RISE - (z > FAR ? 1 : 0.2)); }
  };
})();
