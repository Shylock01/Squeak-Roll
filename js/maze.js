// maze.js: races through a marble maze: a net of wide half-pipes that splits and joins again, with marbles racing him down it.
//
// A level is a maze when it has `maze: { w, deep, nodes, pipes, finish }` (see js/levels/bedroom-9.js):
//   nodes: { name: [x, y, z, heading in degrees, slope] }   the lowest line of the pipe there; heading 0 = -z, 90 = +x; slope < 0 is down
//   pipes: [{ id, a: node, b: node, via: [[x, y, z], ...], c: colour, gap: [s, len] }]   the first one is the start, the one called `finish` the last
// Every pipe is a smooth curve of its own. Where several leave one node they fork, where several reach one node they join: the real
// surface is always the lowest of the pipes there, for the wheel, the marbles and the picture alike.
// MC.buildCourse, MC.createSim and MC.createWorld hand over to this file by themselves, so the rest of the game sees an ordinary race:
// a place in the maze is s = 1000 * number of the pipe + distance along it, d = sideways (+ right).
(function () {
  const MC = (globalThis.MC = globalThis.MC || {}), { clamp, lerp } = MC, DS = 0.5, PI = Math.PI, NEAR = 3.4;
  const wrap = (a) => { a = (a + PI) % (PI * 2); return (a < 0 ? a + PI * 2 : a) - PI; }, ease = (r, dt) => 1 - Math.exp(-r * dt);

  function curve(A, B, via) { // Hermite curve through the points with given directions at both ends, cut into even pieces
    const P = [A.slice(0, 3), ...via, B.slice(0, 3)], n = P.length, dir = (q) => { const h = (q[3] * PI) / 180; return [Math.sin(h), q[4] ?? -0.12, -Math.cos(h)]; }, L = (i) => Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][2] - P[i][2]), D = [];
    const tan = P.map((p, i) => { if (!i) return dir(A); if (i === n - 1) return dir(B); const u = L(i - 1), v = L(i), x = [0, 2].map((k) => ((P[i][k] - P[i - 1][k]) / u) * v + ((P[i + 1][k] - P[i][k]) / v) * u), l = Math.hypot(x[0], x[1]) || 1, s0 = (P[i][1] - P[i - 1][1]) / u, s1 = (P[i + 1][1] - P[i][1]) / v; return [x[0] / l, s0 * s1 <= 0 ? 0 : (2 * s0 * s1) / (s0 + s1), x[1] / l]; });
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < 60; k++) { const u = k / 60, u2 = u * u, u3 = u2 * u, l = L(i), o = [0, 1, 2].map((q) => (2 * u3 - 3 * u2 + 1) * P[i][q] + (u3 - 2 * u2 + u) * tan[i][q] * l + (3 * u2 - 2 * u3) * P[i + 1][q] + (u3 - u2) * tan[i + 1][q] * l); D.push(o); }
    D.push(P[n - 1]); const S = [0]; for (let i = 1; i < D.length; i++) S.push(S[i - 1] + Math.hypot(D[i][0] - D[i - 1][0], D[i][2] - D[i - 1][2])); const len = S[S.length - 1], N = Math.max(4, Math.round(len / DS)), Q = []; let j = 0;
    for (let i = 0; i <= N; i++) { const s = (i / N) * len; while (j < S.length - 2 && S[j + 1] < s) j++; const t = clamp((s - S[j]) / (S[j + 1] - S[j] || 1), 0, 1); Q.push([0, 1, 2].map((k) => lerp(D[j][k], D[j + 1][k], t))); }
    return { Q, len, N };
  }

  MC.buildMaze = function (map) {
    const Z = map.maze, W = Z.w || 4.4, deep = Z.deep || 3, Rp = (W * W + deep * deep) / (2 * deep), prof = (d) => Rp - Math.sqrt(Math.max(0.01, Rp * Rp - d * d)), steep = (d) => d / Math.sqrt(Math.max(0.6, Rp * Rp - d * d));
    const pipes = Z.pipes.map((q, i) => {
      const { Q, len, N } = curve(Z.nodes[q.a], Z.nodes[q.b], q.via || []), x = Q.map((p) => p[0]), y = Q.map((p) => p[1]), z = Q.map((p) => p[2]), h = [], k = [], ds = len / N;
      for (let j = 0; j <= N; j++) { const a = Math.max(0, j - 1), b = Math.min(N, j + 1); let v = Math.atan2(x[b] - x[a], -(z[b] - z[a])); if (j) v = h[j - 1] + wrap(v - h[j - 1]); h.push(v); } for (const [j, nd] of [[0, q.a], [N, q.b]]) h[j] = h[j ? N - 1 : 1] + wrap((Z.nodes[nd][3] * PI) / 180 - h[j ? N - 1 : 1]);
      for (let j = 0; j <= N; j++) { const a = Math.max(0, j - 3), b = Math.min(N, j + 3); k.push((h[b] - h[a]) / ((b - a) * ds)); }
      return { ...q, i, x, y, z, h, k, len, N, ds, box: [Math.min(...x) - W - 1, Math.max(...x) + W + 1, Math.min(...z) - W - 1, Math.max(...z) + W + 1] };
    });
    const by = Object.fromEntries(pipes.map((p) => [p.id, p])), first = pipes[0], last = by[Z.finish || pipes[pipes.length - 1].id]; for (const p of pipes) p.next = pipes.filter((q) => q.a === p.b);
    const on = (p, s, d = 0) => { const f = clamp(s / p.ds, 0, p.N), i = Math.min(p.N - 1, Math.floor(f)), t = f - i, h = lerp(p.h[i], p.h[i + 1], t), c = Math.cos(h), n = Math.sin(h); return { x: lerp(p.x[i], p.x[i + 1], t) + c * d, y: lerp(p.y[i], p.y[i + 1], t), z: lerp(p.z[i], p.z[i + 1], t) + n * d, h, k: lerp(p.k[i], p.k[i + 1], t), slope: (p.y[i + 1] - p.y[i]) / p.ds }; };
    const holed = (p, s) => p.gap && s > p.gap[0] && s < p.gap[0] + p.gap[1];
    // nearest place on one pipe: { s, d }, or null when he is beyond its ends
    function find(p, X, Z0) {
      let b = 1e18, j = 0; for (let i = 0; i <= p.N; i += 5) { const r = (p.x[i] - X) ** 2 + (p.z[i] - Z0) ** 2; if (r < b) { b = r; j = i; } } b = 1e18; let s = 0;
      for (let i = Math.max(0, j - 6); i < Math.min(p.N, j + 6); i++) { const ex = p.x[i + 1] - p.x[i], ez = p.z[i + 1] - p.z[i], t = clamp(((X - p.x[i]) * ex + (Z0 - p.z[i]) * ez) / (ex * ex + ez * ez), 0, 1), r = (X - p.x[i] - ex * t) ** 2 + (Z0 - p.z[i] - ez * t) ** 2; if (r < b) { b = r; s = (i + t) * p.ds; } }
      const a = on(p, s), dx = X - a.x, dz = Z0 - a.z, f = dx * Math.sin(a.h) - dz * Math.cos(a.h); if ((s <= 0 && f < -0.3) || (s >= p.len && f > 0.3)) return null; return { s, d: dx * Math.cos(a.h) + dz * Math.sin(a.h), a };
    }
    // every pipe over or under this spot, and among those of one level the real surface: the lowest
    const cover = (X, Z0, wide = W, skip = null) => { const L = []; for (const p of pipes) { if (p === skip || X < p.box[0] || X > p.box[1] || Z0 < p.box[2] || Z0 > p.box[3]) continue; const q = find(p, X, Z0); if (!q || Math.abs(q.d) > wide || holed(p, q.s)) continue; L.push({ p, s: q.s, d: q.d, a: q.a, yc: q.a.y, y: q.a.y + prof(clamp(q.d, -W, W)) }); } return L; };
    const lowest = (L, base) => { let g = base; for (const c of L) if (Math.abs(c.yc - base.yc) < NEAR && c.y < g.y) g = c; return g; };
    const slope = (c) => { const a = c.a, q = steep(clamp(c.d, -W, W)), n = Math.sin(a.h), k = Math.cos(a.h); return [n * a.slope + k * q, -k * a.slope + n * q]; }; // uphill, in x and z
    // how far it still is to the goal by the shortest way (gaps count as road)
    const pot = {}, goal = last.len - (Z.out || 24), way = (nd) => { if (pot[nd] !== undefined) return pot[nd]; let b = Infinity; for (const p of pipes) if (p.a === nd) b = Math.min(b, p === last ? goal : p.len + way(p.b)); return (pot[nd] = b); }; for (const p of pipes) { way(p.a); if (p === last) pot[p.b] = goal - p.len; }
    const left = (p, s) => lerp(pot[p.a], pot[p.b], s / p.len), uni = (p, s) => p.i * 1000 + clamp(s, 0, p.len), split = (s) => { const i = clamp(Math.floor((s + 1e-6) / 1000), 0, pipes.length - 1), p = pipes[i]; return [p, clamp(s - i * 1000, 0, p.len)]; };
    const course = { map, ds: DS, n: 0, length: pipes.length * 1000, maze: { W, deep, Rp, prof, steep, pipes, by, first, last, goal, on, find, cover, lowest, slope, left, uni, split, holed, total: pot[first.a] }, startS: Z.start || 8, finishS: uni(last, goal), steps: [], gaps: [], px: [], pz: [], ph: [], pw: [], y0: [], y1: [], solid: [],
      cell: () => 0, isSolid: () => true, halfW: () => W, yAt: (s) => { const [p, q] = split(s); return on(p, q).y; }, at: (s, d = 0) => { const [p, q] = split(s), a = on(p, q, d); a.halfW = W; a.solid = true; return a; }, project: (x, z, hint) => { const [p] = split(hint), q = find(p, x, z); return q ? { s: uni(p, q.s), d: q.d } : { s: hint, d: 0 }; }, span: (s) => { const [p] = split(s); return [p.i * 1000, p.i * 1000 + p.len]; } };
    return course;
  };

  // ---------- his ride ---------- the same wheel, stick and jump as in every race; the pipe pulls him to its middle and carries him round bends
  MC.createMazeSim = function (course, haz, floor) {
    const N = course.maze, T = MC.TUNE, R = MC.WHEEL_R, events = [], begin = course.at(course.startS), VMAX = course.map.maze.vmax || 13;
    const st = { phase: 'ready', phaseT: 0, phaseLen: 0, x: begin.x, y: begin.y, z: begin.z, h: begin.h, speed: 0, vy: 0, roll: 0, lean: 0, crouch: 0, charge: 0, charging: false, air: false, airT: 0, landT: 10, tip: 0, tipDir: 1, invuln: 0, s: course.startS, d: 0, time: 0, falls: 0, progress: 0, mouse: {}, wheel: {}, pipe: N.first };
    const sim = { input: { hold: false, lean: 0, up: false }, st, events, course, ledges: [], step, go, haz, tap() {}, push, lost: null }, emit = (type, more) => events.push(Object.assign({ type }, typeof more === 'number' ? { power: more } : more)); if (haz) { haz.reset(); haz.emit = emit; }
    let sx = 0, sz = 0, jumped = false, safe = [N.first, course.startS], above = new Set([0]), fallY = 0, hitT = 9, vg = 0; const setPhase = (p, len = 0) => { st.phase = p; st.phaseT = 0; st.phaseLen = len; };
    function go() { if (st.phase === 'ready') { setPhase('ride'); emit('go'); } }
    function push(x, z, more = 0) { sx += x; sz += z; st.speed = clamp(st.speed + more, -6, VMAX + 4); const k = Math.hypot(x, z) + Math.abs(more); if (k > 1 && hitT > 0.45) { hitT = 0; emit('knock', { impact: Math.min(3, k), x: st.x, y: st.y, z: st.z }); } } // a marble bumps him: a little
    const seat = (c) => { st.pipe = c.p; st.s = N.uni(c.p, c.s); st.d = c.d; };

    function drive(dt, auto) {
      const inp = sim.input, hold = auto ? false : !!inp.hold, back = hold ? clamp(inp.back || 0, 0, 1) : 0, up = !!inp.up && hold && !back, lean = auto ? auto.lean : clamp(Number.isFinite(inp.lean) ? inp.lean : 0, -1.25, 1.25), canJump = !st.air || (!jumped && st.airT < T.coyote);
      if (st.charging && !hold && canJump && st.charge > T.chargeMin) { st.vy = lerp(T.jumpMin, T.jumpMax, st.charge) + Math.max(-1.5, vg * 0.6); st.speed = Math.max(st.speed, T.jumpForward); emit('jump', { power: st.charge }); st.air = true; st.airT = 0; jumped = true; st.charge = 0; st.charging = false; }
      else if (up && canJump) { st.charging = true; if (!st.air) st.charge = Math.min(1, st.charge + dt / T.chargeTime); } else { st.charging = false; st.charge = Math.max(0, st.charge - T.chargeDrain * dt); }
      st.lean += (lean * (T.leanMax / 1.25) - st.lean) * ease(1.6 / T.leanTime, dt); st.h = wrap(st.h + (st.lean / T.leanMax) * T.yawMax * lerp(T.yawSlow, 1, clamp(Math.abs(st.speed) / 3, 0, 1)) * (st.air ? T.yawAir : 1) * 1.1 * dt);
      let L = N.cover(st.x, st.z), here = null; const fx = Math.sin(st.h), fz = -Math.cos(st.h);
      if (!st.air) {
        let b = null; for (const c of L) if (!b || Math.abs(c.y - st.y) < Math.abs(b.y - st.y)) b = c; here = b && N.lowest(L, b); const g = here ? N.slope(here) : [0, 0], m = Math.hypot(g[0], g[1]), q = m > 1.25 ? 1.25 / m : 1, gx = g[0] * q, gz = g[1] * q, f = gx * fx + gz * fz;
        // rolling: as on the road, but a slope counts for more
        const cap = VMAX * (st.charging ? 1 - T.chargeBrake * st.charge : 1), pull = T.gravity * 0.45 * f; let v = st.speed;
        if (auto) v += clamp(auto.v - v, -9 * dt, 5 * dt); else if (back) v = v > T.backBrake * dt ? v - T.backBrake * dt : Math.min(v, 0) + T.accel * clamp((-T.backMax * back - Math.min(v, 0)) / 2, -1, 1) * dt - pull * dt;
        else if (hold) { if (st.charging && v > cap) v += (cap - v) * ease(T.chargeEase, dt); else v += T.accel * (1 + T.kick * clamp(1 - Math.max(0, v) / T.kickTo, 0, 1)) * (st.charging ? 0.6 : 1) * clamp((cap - v) / T.accelEase, -1, 1) * dt; v -= pull * dt; }
        else v -= (Math.sign(v) * (T.dragA + T.dragB * Math.abs(v)) * (Math.abs(v) > 0.1 ? 1 : 0) + pull) * dt;
        st.speed = v;
        // the wall leans him back to the middle, and the pipe turns him along with it unless he steers hard
        sx -= T.gravity * 0.8 * (gx - f * fx) * dt; sz -= T.gravity * 0.8 * (gz - f * fz) * dt; const k = 1 - ease(2.4, dt); sx *= k; sz *= k;
        if (here) { const off = wrap(here.a.h + here.a.k * 1.2 - st.h); if (Math.abs(off) < 1.9 && st.speed > -0.5) st.h = wrap(st.h + off * ease(2.3 * (1 - 0.65 * Math.min(1, Math.abs(lean))) * clamp(st.speed / 4, 0, 1), dt)); }
      } else { if (back) st.speed = Math.max(Math.min(st.speed, -2), st.speed - 4 * dt); else if (hold && st.speed < T.airCreep) st.speed = Math.min(T.airCreep, st.speed + 3 * dt); const k = 1 - ease(0.5, dt); sx *= k; sz *= k; }
      const was = [st.x, st.z, st.y]; st.x += (fx * st.speed + sx) * dt; st.z += (fz * st.speed + sz) * dt; st.roll += (st.speed * dt) / R; L = N.cover(st.x, st.z);
      if (!st.air) {
        let b = null; for (const c of L) if (Math.abs(c.y - st.y) < 1.2 && (!b || Math.abs(c.y - st.y) < Math.abs(b.y - st.y))) b = c; let g = b && N.lowest(L, b);
        if (!g) { // over the rim, at the back wall, or the pipe has a hole here
          const p = st.pipe, q = N.find(p, st.x, st.z); if (q && !N.holed(p, q.s) && Math.abs(q.d) > N.W) { const a = N.on(p, q.s, Math.sign(q.d) * (N.W - 0.03)), c = Math.cos(a.h), n = Math.sin(a.h), o = (sx * c + sz * n) * Math.sign(q.d); st.x = a.x; st.z = a.z; if (o > 0) { sx -= c * o * Math.sign(q.d); sz -= n * o * Math.sign(q.d); } g = { p, s: q.s, d: Math.sign(q.d) * (N.W - 0.03), a, y: a.y + N.prof(N.W - 0.03), yc: a.y }; }
          else if ((p === N.first && !q) || (p === N.last && !q)) { st.x = was[0]; st.z = was[1]; st.speed *= 0.5; return; }
        }
        if (g && st.y - g.y < 0.3) { vg = clamp((g.y - st.y) / dt, -9, 6); st.y = g.y; seat(g); above = new Set(L.filter((c) => c.y <= st.y + 0.05).map((c) => c.p.i)); if (Math.abs(g.d) < N.W * 0.8 && !st.charging) safe = [g.p, g.s]; } else { st.air = true; st.airT = 0; jumped = false; st.vy = Math.min(0, vg * 0.7); fallY = st.y; }
      } else {
        st.airT += dt; st.vy = Math.max(-34, st.vy - T.gravity * dt); st.y += st.vy * dt; let g = null;
        for (const c of L) if (st.y <= c.y && (above.has(c.p.i) || c.y - st.y < 0.55)) { const q = N.lowest(L, c); if (st.y <= q.y && (!g || q.y > g.y)) g = q; }
        if (g) { const hit = -st.vy; st.y = g.y; st.vy = 0; st.air = false; jumped = false; st.landT = 0; vg = 0; seat(g); if (st.airT > 0.07) emit('land', { impact: Math.min(9, hit) }); st.airT = 0; }
        else { above = new Set(L.filter((c) => c.y <= st.y).map((c) => c.p.i)); const q = N.find(st.pipe, st.x, st.z); if (q) { st.s = N.uni(st.pipe, q.s); st.d = q.d; } if (!auto && !above.size && st.y < fallY - 2.4 && !N.pipes.some((p) => { const c = N.find(p, st.x + fx * 3, st.z + fz * 3); return c && Math.abs(c.d) < N.W && c.a.y < st.y; })) startFall(); }
        if (st.vy > 0) fallY = Math.max(fallY, st.y - 3);
      }
    }
    function startFall() {
      const fx = Math.sin(st.h) * st.speed * 0.5, fz = -Math.cos(st.h) * st.speed * 0.5; st.mouse = { x: st.x, y: st.y + 2 * R, z: st.z, vx: fx, vy: 4.6, vz: fz, spin: 0 }; st.wheel = { x: st.x, y: st.y + R, z: st.z, vx: fx * 1.4, vy: Math.min(st.vy, -1), vz: fz * 1.4, spin: 0 };
      st.charging = false; st.charge = 0; st.falls++; setPhase('fall', T.tFall); emit('fall');
    }
    function falling(dt) {
      for (const [b, g, spin] of [[st.mouse, 15, 5], [st.wheel, 20, 4]]) { b.vy -= g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.spin += spin * dt; if (floor && b.vy < 0) { const r = b === st.mouse ? 0.7 : R, f = floor(b.x, b.z, b.y + 1.5) + r; if (b.y < f) { if (b.vy < -6) emit('thud', { impact: -b.vy, x: b.x, y: f - r, z: b.z }); b.y = f; b.vy = b.vy < -3 ? -b.vy * 0.36 : 0; b.vx *= 0.7; b.vz *= 0.7; } } }
      st.lean *= 1 - ease(6, dt); if (st.phaseT < st.phaseLen) return; back(); setPhase('ride'); emit('respawn');
    }
    function back() { // on a safe spot again
      const [p, s0] = safe; let s = Math.max(2, s0 - 5); if (p.gap && s0 > p.gap[0] - 14 && s0 < p.gap[0] + 2) s = Math.max(2, p.gap[0] - 13); const a = N.on(p, s); // back a few paces, with room for the run-up
      Object.assign(st, { x: a.x, y: a.y, z: a.z, h: wrap(a.h), speed: 0, vy: 0, lean: 0, air: false, airT: 0, landT: 10, charge: 0, charging: false, invuln: 1.5, pipe: p, s: N.uni(p, s), d: 0 }); sx = sz = vg = 0; jumped = false; above = new Set([p.i]); safe = [p, s]; fallY = a.y;
    }
    function step(dt) {
      if (!(dt > 0)) return; st.phaseT += dt; if (st.phase === 'ready') return; hitT += dt; if (haz) haz.step(dt, sim); if (st.phase !== 'finish' && !sim.lost) st.time += dt; st.landT += dt; st.invuln = Math.max(0, st.invuln - dt);
      if (sim.lost && st.phase === 'ride') { st.charging = false; st.charge = 0; setPhase('lost'); } // a marble was first: he rolls to a stop
      if (st.phase === 'ride') { drive(dt); const q = st.s - N.uni(N.last, 0); if (st.phase === 'ride' && !sim.lost && st.pipe === N.last && q >= N.goal && Math.abs(st.d) <= N.W) { st.charging = false; st.charge = 0; setPhase('finish'); emit('finish', { time: st.time }); } }
      else if (st.phase === 'fall') falling(dt);
      else if (st.phase === 'lost') { drive(dt, { v: 0, lean: 0 }); if (st.air && st.y < fallY - 2) back(); }
      else if (st.phase === 'finish') { const q = st.pipe === N.last ? st.s - N.uni(N.last, 0) : 0, rest = N.goal + 8 - q; drive(dt, { v: rest <= 0.05 ? 0 : Math.min(9, rest * 1.8), lean: clamp(-st.d * 0.25, -0.4, 0.4) }); if (rest < 0.2 && Math.abs(st.speed) < 0.4) st.speed = 0; }
      st.crouch += ((st.charging ? 1 : 0) - st.crouch) * ease(st.charging ? 9 : 12, dt); st.left = N.left(st.pipe, st.s - N.uni(st.pipe, 0)); st.progress = clamp(1 - st.left / (N.total - course.startS), 0, 1);
      if (st.phase !== 'fall') { Object.assign(st.mouse, { x: st.x, y: st.y + 2 * R, z: st.z, vx: 0, vy: 0, vz: 0, spin: 0 }); Object.assign(st.wheel, { x: st.x, y: st.y + R, z: st.z, vx: 0, vy: 0, vz: 0, spin: 0 }); }
    }
    return sim;
  };

  // ---------- the other marbles ---------- a thing for `hazards`. list: [{ c, name, s, d, k, way: { fork node: pipe id } }], k = how freely it rolls
  MC.marbles = (list, o = {}) => (H, course) => {
    const N = course.maze, r = o.r || 1.1, Ri = N.Rp - r, dMax = Ri * 0.86, up = (d) => Ri - Math.sqrt(Ri * Ri - d * d), B = list.map((q) => ({ ...q })); let first = null;
    const world = (b) => { const a = N.on(b.p, b.s, b.d); b.x = a.x; b.z = a.z; b.y = a.y + r + up(b.d); b.h = a.h; };
    const reset = () => { first = null; for (const b of B) { Object.assign(b, { p: N.first, s: b.s0 ?? (b.s0 = b.s), d: b.d0 ?? (b.d0 = b.d), v: 0, w: 0, done: 0, out: false, vy: 0, q: null, lx: undefined, clack: 9 }); b.s = b.s0; b.d = b.d0; world(b); } }; reset();
    function roll(b, dt) {
      if (b.out) { b.vy -= 30 * dt; b.x += b.vx * dt; b.z += b.vz * dt; b.y += b.vy * dt; const f = (o.floor ?? 0) + r; if (b.y < f) { b.y = f; b.vy = b.vy < -4 ? -b.vy * 0.4 : 0; b.vx *= 0.75; b.vz *= 0.75; } return; }
      const a = N.on(b.p, b.s), g = 13, end = b.p === N.last && b.s > N.goal + 2;
      b.v += (-g * a.slope - (b.v * Math.abs(b.v) * 0.0104) / (b.k || 1) + (b.s < 22 && b.p === N.first ? 6 * clamp(1 - b.v / 8, 0, 1) : 0)) * dt; if (end) b.v += clamp((N.last.len - 1.6 - b.s) * 1.6 - b.v, -20 * dt, 6 * dt); if (!end && b.v < 3) b.v += 4 * dt; // never stuck
      b.w += (-14 * (b.d / Math.sqrt(Ri * Ri - b.d * b.d)) - b.v * b.v * a.k * 0.8 - 1.5 * b.w) * dt; b.s += b.v * dt; b.d += b.w * dt; if (Math.abs(b.d) > dMax) { b.d = Math.sign(b.d) * dMax; b.w *= -0.3; }
      if (b.s < r) { b.s = r; b.v = Math.max(0, b.v); }
      if (N.holed(b.p, b.s)) { world(b); b.out = true; b.vx = Math.sin(b.h) * b.v; b.vz = -Math.cos(b.h) * b.v; b.vy = a.slope * b.v; return; } // marbles cannot jump
      if (b.s > b.p.len) { const nx = b.p.next; if (!nx.length) { b.s = b.p.len - 1; b.v = 0; } else { b.s -= b.p.len; b.p = nx.find((q) => b.way && b.way[b.p.b] === q.id) || nx[0]; } }
      if (!b.done && b.p === N.last && b.s >= N.goal) { b.done = H.t; if (!first) first = b; } world(b);
    }
    function meet(a, b, dt, hit) { // two marbles touch: they part and swap some speed
      const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, q = Math.hypot(dx, dy, dz); if (q >= 2 * r || q < 1e-4) return; const nx = dx / q, nz = dz / q, dep = 2 * r - q, ca = Math.cos(a.h), sa = Math.sin(a.h), cb = Math.cos(b.h), sb = Math.sin(b.h);
      const V = (e) => { const c = Math.cos(e.h), n = Math.sin(e.h); return [n * e.v + c * e.w, -c * e.v + n * e.w]; }, va = V(a), vb = V(b), rel = (vb[0] - va[0]) * nx + (vb[1] - va[1]) * nz, j = rel < 0 ? -rel * 0.75 : 0;
      for (const [e, k, c, n] of [[a, -1, ca, sa], [b, 1, cb, sb]]) { const m = k * (dep * 0.5), al = nx * n - nz * c, ac = nx * c + nz * n; e.s = Math.max(r, e.s + m * al); e.d = clamp(e.d + m * ac, -dMax, dMax); e.v += k * j * al; e.w += k * j * ac; }
      if (j > 1.2) hit(a, j);
    }
    return { s0: 0, s1: 0, far: 1e9, race: B, r, rank: (st) => 1 + B.filter((b) => !b.out && (b.done || (st.phase !== 'finish' && N.left(b.p, b.s) < (st.left ?? 1e9) - 0.2))).length, reset,
      step(dt, t, sim) {
        const st = sim.st, clack = (a, j) => { if (a.clack > 0.25 && Math.hypot(a.x - st.x, a.y - st.y, a.z - st.z) < 26) { a.clack = 0; H.emit('dot', 3 + (Math.floor(j * 2) % 5)); } }; for (const b of B) { b.clack += dt; roll(b, dt); }
        for (let i = 0; i < B.length; i++) for (let k = i + 1; k < B.length; k++) if (!B[i].out && !B[k].out) meet(B[i], B[k], dt, clack);
        if (st.phase === 'ride' || st.phase === 'finish' || st.phase === 'lost') for (const b of B) { // he is only nudged; the marble gives way more
          if (b.out) continue; const dx = st.x - b.x, dz = st.z - b.z, q = Math.hypot(dx, dz), R = r + 0.75; if (q >= R || q < 1e-4 || st.y > b.y + r * 0.7 || st.y + 2.6 < b.y - r) continue; const nx = dx / q, nz = dz / q, fx = Math.sin(st.h), fz = -Math.cos(st.h), c = Math.cos(b.h), n = Math.sin(b.h), bx = n * b.v + c * b.w, bz = -c * b.v + n * b.w, rel = (bx - fx * st.speed) * nx + (bz - fz * st.speed) * nz, al = nx * n - nz * c, ac = nx * c + nz * n, dep = R - q;
          b.s = Math.max(r, b.s - dep * 0.75 * al); b.d = clamp(b.d - dep * 0.75 * ac, -dMax, dMax); st.x += nx * dep * 0.25; st.z += nz * dep * 0.25;
          if (rel > 0) { b.v -= rel * 0.9 * al; b.w -= rel * 0.9 * ac; const m = Math.min(2.6, rel * 0.4), f = nx * fx + nz * fz; sim.push((nx - f * fx) * m, (nz - f * fz) * m, f * Math.min(1.8, rel * 0.35)); if (rel > 1) clack(b, rel); }
        }
        if (first && !sim.lost && st.phase !== 'finish') { sim.lost = first; H.emit('beaten', { name: first.name, place: this.rank(st), of: B.length + 1 }); }
      },
      draw(R, t) {
        const { M } = MC; for (const b of B) {
          if (b.lx !== undefined) { const dx = b.x - b.lx, dz = b.z - b.lz, l = Math.hypot(dx, dz); if (l > 1e-4 && l < 4) { const ax = dz / l, az = -dx / l, an = l / r, c = Math.cos(an), s = Math.sin(an), v = 1 - c, m = new Float32Array([c + ax * ax * v, az * s, ax * az * v, 0, -az * s, c, ax * s, 0, ax * az * v, -ax * s, c + az * az * v, 0, 0, 0, 0, 1]); b.q = b.q ? M.mul(m, b.q) : m; } } b.lx = b.x; b.lz = b.z;
          const e = R.cam.eye, away = Math.hypot(b.x - e[0], b.y - e[1], b.z - e[2]), see = clamp((away - r - 2.2) / 3.5, 0, 1); if (see <= 0.02) continue; const old = R.fade; R.fade = Math.min(old ?? 1, see); // one that rolls past the camera does not hide him
          R.draw(H.model(R, 'marble' + b.c + b.c2, () => { const W = MC.col('#ffffff'), K = MC.col(b.c), D = MC.col(b.c2 || '#ffffff'); return MC.G.sphere(1, (x, y, z) => { const w = Math.sin(x * 3.2 + Math.sin(y * 3.4) * 1.3 + z * 2.4); return w > 0 ? MC.mix(K, W, MC.smooth((w - 0.35) / 0.4)) : MC.mix(K, D, MC.smooth((-w - 0.3) / 0.45)); }, 46, 30); }), M.mul(M.t(b.x, b.y, b.z), b.q || M.id(), M.s(r)), { gloss: 0.95, shine: 90, rim: 0.7 });
          if (b.star && !b.out) R.sprite(b.x, b.y + r + 0.7, b.z, 0.55, b.c, 0.8, 1, t * 2); R.fade = old;
        }
      } };
  };

  // a tidy driver for tests: rolls along the pipes named in `way`, jumps the gaps
  MC.mazePilot = function (sim, way, wild = 0) {
    const { st, course, input } = sim, N = course.maze; input.back = 0; if (st.phase !== 'ride') { input.hold = false; input.lean = 0; input.up = false; return; } let p = st.pipe, s = st.s - N.uni(p, 0) + 5 + Math.max(0, st.speed) * 0.35;
    while (s > p.len && p.next.length) { s -= p.len; const n = p.next, b = p.b; p = n.find((q) => way[b] === q.id) || n[0]; } const a = N.on(p, s, wild * Math.sin(st.time * 2)), want = wrap(Math.atan2(a.x - st.x, -(a.z - st.z)) - st.h); input.lean = clamp(want * 2.2, -1.1, 1.1); input.hold = true; input.up = false;
    const q = st.pipe, g = q.gap, at = st.s - N.uni(q, 0); if (g && !st.air && at < g[0]) { const away = g[0] - at - 0.7, v = Math.max(4, st.speed); if (away < v * 0.42 + 0.4) input.up = true; if (away < 0.25 && st.charging) input.hold = false; }
  };

  // ---------- the picture ---------- half-pipes with thick walls and round rims, cut where they meet. look(p) => { in: [a, b], out, rim }
  MC.mazeGeom = function (course, add, look) {
    const { G, V } = MC, N = course.maze, { W, Rp, prof } = N, TH = Math.asin(W / Rp), J = 14, thick = 0.38;
    // how far this pipe's surface lies above the lowest other one here (> 0: that part is cut away); beyond a rim the walls go on rising
    const over = (p, x, z, y, yc) => { let g = -1; for (const q of N.pipes) { if (q === p || x < q.box[0] - 1 || x > q.box[1] + 1 || z < q.box[2] - 1 || z > q.box[3] + 1) continue; const c = N.find(q, x, z); if (!c || c.s <= 0 || c.s >= q.len || Math.abs(c.d) > Rp - 0.05 || N.holed(q, c.s) || Math.abs(c.a.y - yc) >= NEAR) continue; g = Math.max(g, y - c.a.y - prof(c.d) + (q.i < p.i ? 0.02 : -0.02)); } return g; };
    const clip = (p, P, under) => { const out = [], ok = (e) => (under ? e.f > 0 : e.f <= 0); for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; if (ok(a)) out.push(under ? { ...a, p: [a.p[0], a.p[1] - a.f - 0.14, a.p[2]] } : a); if ((a.f <= 0) !== (b.f <= 0)) { /* where exactly the two surfaces cross on this edge */ let lo = 0, hi = 1, t = 0.5; const m = (u, v) => u.map((q, k) => q + (v[k] - q) * t); for (let k = 0; k < 7; k++) { t = (lo + hi) / 2; const x = m([a.p[0], a.p[2], a.s, a.d], [b.p[0], b.p[2], b.s, b.d]), yc = N.on(p, x[2]).y; if ((over(p, x[0], x[1], yc + prof(x[3]), yc) <= 0) === (a.f <= 0)) lo = t; else hi = t; } const at = N.on(p, a.s + (b.s - a.s) * t), P = m(a.p, b.p); P[1] = at.y + prof(a.d + (b.d - a.d) * t) - (under ? 0.14 : 0); out.push({ p: P, n: m(a.n, b.n), o: m(a.o, b.o), s: a.s + (b.s - a.s) * t, d: a.d + (b.d - a.d) * t, f: 0 }); } } return out; };
    const tips = []; for (const p of N.pipes) {
      const K = look(p), n = Math.max(6, Math.round(p.len / 1.2)), rows = []; for (let i = 0; i <= n; i++) { const s = (i / n) * p.len, a = N.on(p, s), c = Math.cos(a.h), e = Math.sin(a.h), row = []; for (let j = 0; j <= J; j++) { const th = -TH + (2 * TH * j) / J, d = Rp * Math.sin(th), y = a.y + prof(d), x = a.x + c * d, z = a.z + e * d, nr = V.norm([-c * Math.sin(th), Math.cos(th), -e * Math.sin(th)]), f = over(p, x, z, y, a.y); row.push({ p: [x, y, z], n: nr, o: [x - nr[0] * thick, y - nr[1] * thick, z - nr[2] * thick], s, d, f, cut: f > 0.02 }); } rows.push({ row, s, a }); }
      const parts = new Map(), part = (i) => { const k = Math.floor((i / n) * Math.max(1, Math.round(p.len / 34))); let q = parts.get(k); if (!q) parts.set(k, (q = G.empty())); return q; }, quad = (g, A, B, C, D, na, nb, nc, nd, col) => { for (const [q, m] of [[A, na], [B, nb], [C, nc], [A, na], [C, nc], [D, nd]]) G.vert(g, q, m, col); }, neg = (v) => [-v[0], -v[1], -v[2]];
      const ends = []; for (let i = 0; i < n; i++) { const sm = ((i + 0.5) / n) * p.len; if (N.holed(p, sm)) { if (i && !N.holed(p, ((i - 0.5) / n) * p.len)) ends.push([i, 1]); if (i < n - 1 && !N.holed(p, ((i + 1.5) / n) * p.len)) ends.push([i + 1, -1]); continue; }
        const g = part(i), A = rows[i].row, B = rows[i + 1].row, band = MC.col(K.in[Math.floor(sm / 4.2) & 1]); for (let j = 0; j < J; j++) { const a = A[j], b = A[j + 1], c = B[j + 1], d = B[j], line = band, Q = clip(p, [a, b, c, d]); for (let k = 1; k < Q.length - 1; k++) { for (const e of [Q[0], Q[k], Q[k + 1]]) G.vert(g, e.p, e.n, line); for (const e of [Q[0], Q[k + 1], Q[k]]) G.vert(g, e.o, neg(e.n), MC.col(K.out)); }
          const F = [a.f, b.f, c.f, d.f], lo = Math.min(...F); if (Math.max(...F) > 0 && lo <= 0) { const U = clip(p, [a, b, c, d], true); for (let k = 1; k < U.length - 1; k++) for (const e of [U[0], U[k], U[k + 1]]) G.vert(g, e.p, e.n, line); } /* it goes on a little way just under its neighbour, so that no gap shows */ }
        for (const [j, sd] of [[0, -1], [J, 1]]) { const a = A[j], d = B[j], mid = [(a.p[0] + d.p[0]) / 2, (a.p[2] + d.p[2]) / 2]; if (a.cut || d.cut) continue; if (!a.rim) a.rim = d.rim = true; else d.rim = true;
          const R0 = 0.34, U = (q, r, k) => { const an = (k / 6) * PI * 2, c = Math.cos(r.h), e = Math.sin(r.h), nn = [c * Math.cos(an), Math.sin(an), e * Math.cos(an)], o = [(q.p[0] + q.o[0]) / 2, (q.p[1] + q.o[1]) / 2 + 0.12, (q.p[2] + q.o[2]) / 2]; return [[o[0] + nn[0] * R0, o[1] + nn[1] * R0, o[2] + nn[2] * R0], nn]; }; for (let k = 0; k < 6; k++) { const u = U(a, rows[i].a, k), v = U(a, rows[i].a, k + 1), w = U(d, rows[i + 1].a, k + 1), t = U(d, rows[i + 1].a, k); quad(g, u[0], t[0], w[0], v[0], u[1], t[1], w[1], v[1], MC.col(K.rim)); } } }
      for (const [i, f] of ends.concat(p === N.first ? [[0, -1]] : [], p === N.last ? [[n, 1]] : [])) { const g = part(Math.min(i, n - 1)), r = rows[i], fwd = [Math.sin(r.a.h) * f, 0, -Math.cos(r.a.h) * f]; for (let j = 0; j < J; j++) { const a = r.row[j], b = r.row[j + 1]; f > 0 ? quad(g, a.p, a.o, b.o, b.p, fwd, fwd, fwd, fwd, MC.col(K.rim)) : quad(g, b.p, b.o, a.o, a.p, fwd, fwd, fwd, fwd, MC.col(K.rim)); }
        if ((p === N.first && i === 0) || (p === N.last && i === n)) for (const [z0, w] of [[0.02, -1], [-0.3, 1]]) for (let j = 0; j < J; j++) { const a = r.row[j], b = r.row[j + 1], top = r.a.y + N.deep + 0.6, sh = (q, y) => [q.p[0] - fwd[0] * z0, y, q.p[2] - fwd[2] * z0], nn = w < 0 ? neg(fwd) : fwd; w < 0 ? quad(g, sh(a, a.p[1]), sh(b, b.p[1]), sh(b, top), sh(a, top), nn, nn, nn, nn, MC.col(K.rim)) : quad(g, sh(b, b.p[1]), sh(a, a.p[1]), sh(a, top), sh(b, top), nn, nn, nn, nn, MC.col(K.out)); } }
      for (const [k, g] of parts) { const m = rows[Math.min(n, Math.round(((k + 0.5) / Math.max(1, Math.round(p.len / 34))) * n))].a; add(g, m); }
    }
    // a coloured ball where the wall between two ways begins
    for (const p of N.pipes) for (const q of N.pipes) if (q.i > p.i && q.a === p.a) { for (let s = 2; s < Math.min(p.len, q.len); s += 0.4) { const a = N.on(p, s), b = N.on(q, s), sd = Math.sign((b.x - a.x) * Math.cos(a.h) + (b.z - a.z) * Math.sin(a.h)), c = N.on(p, s, sd * W), e = N.on(q, s, -sd * W); if ((c.x - e.x) * Math.cos(a.h) * sd + (c.z - e.z) * Math.sin(a.h) * sd <= 0) { tips.push({ x: (c.x + e.x) / 2, y: (a.y + b.y) / 2 + N.deep, z: (c.z + e.z) / 2, h: a.h, node: p.a }); break; } } }
    return { tips };
  };
})();
