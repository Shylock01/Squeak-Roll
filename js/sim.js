// sim.js: the rules and physics of the ride. Pure logic: no graphics, no sound, no DOM, so it also runs in Node.
//
//   sim = MC.createSim(course); sim.go(); then each 1/120 s: write sim.input, call sim.step(dt), drain sim.events.
//
// The wheel moves freely in world x,z along its heading. After every move the course tells us where that is
// (s along the road, d sideways). Everything the wheel can hit or roll off is a "ledge": a place along the road
// where the height jumps, which covers steps up, steps down and both ends of every gap.
(function () {
  const MC = (globalThis.MC = globalThis.MC || {});
  const R = (MC.WHEEL_R = 0.85);

  const T = (MC.TUNE = {
    // rolling
    vmax: 12,            // top speed, m/s
    accel: 7,            // push while holding, m/s^2
    accelEase: 3,        // the push fades out over this last bit of speed, m/s
    dragA: 1.0, dragB: 0.3, // coasting: slows by A + B * speed (12 m/s dies away in about 5 s)
    stopSpeed: 0.15,     // slower than this while coasting = stopped
    slope: 0.25,         // how much of gravity acts along a slope
    gravity: 20,
    // leaning and turning
    leanMax: 0.85,       // rad, at input 1.25
    leanTime: 0.12,      // s, how quickly the lean follows the finger
    yawMax: 1.4,         // rad/s at full lean
    yawSlow: 0.55,       // share of the turning rate left at standstill
    yawAir: 0.5, yawCharge: 0.85,
    leanDrag: 1.6,       // m/s^2 lost at full lean
    // toppling: grows while |input.lean| > tipFrom
    tipFrom: 0.8, tipBase: 0.5, tipGain: 3.05, tipRecover: 2.4,
    tTip: 0.45, tDizzy: 1.0, tLift: 0.6, tMount: 0.4,
    // charging and jumping
    chargeTime: 1.1,     // s to a full charge
    chargeBrake: 0.9,    // at full charge the speed limit is vmax * (1 - this)
    chargeEase: 6,       // how firmly the wheel is braked to that limit, 1/s
    backMax: 6, backBrake: 18, // reverse: top speed, and how fast he brakes into it
    chargeMin: 0.04, chargeDrain: 5,
    jumpMin: 4.2, jumpMax: 11, // take-off speed upwards, m/s
    jumpForward: 1.8,    // a jump always moves forward at least this fast
    airCreep: 3,         // holding in the air can creep up to this speed
    coyote: 0.1,         // s after leaving an edge in which a release still jumps
    // ledges and edges
    lip: 0.35,           // ledges up to this far above the wheel bottom are rolled or popped onto
    standoff: 0.7,       // the wheel's middle stops this far from a step face
    sideSlack: 0.15,     // the middle may pass the side edge by this much
    fallDepth: 0.4,      // this far below the road he is really falling
    // falling and coming back
    tFall: 1.25, back: 8, runUp: 10, invuln: 5, tRescue: 0.7,
    guard: 0.7,          // protected riders are eased back from this far inside the edge
    guardPush: 1.3,      // m/s, sideways ease at the very edge
    guardTurn: 3.2,      // how strongly the heading is turned back along the road
    edgeStop: 0.12,      // s, protected riders slow for a gap edge with this time constant
  });

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => t * t * (3 - 2 * t);
  const ease = (rate, dt) => 1 - Math.exp(-rate * dt);
  const wrap = (a) => { a = (a + Math.PI) % (Math.PI * 2); return (a < 0 ? a + Math.PI * 2 : a) - Math.PI; };
  const finite = (v) => (Number.isFinite(v) ? v : 0);

  // Every sudden height change along the road, in order. up = +1: the high side is further along (a step up, or
  // the far side of a gap); up = -1: the high side is behind (a step down, or the near side of a gap).
  // low is the height at its foot, or null when there is only air.
  function findLedges(c) {
    const out = [];
    for (let i = 1; i < c.n; i++) {
      const a = c.solid[i - 1] ? c.y1[i - 1] : null, b = c.solid[i] ? c.y0[i] : null, s = i * c.ds;
      if (b !== null && (a === null || b > a + 0.02)) out.push({ s, up: 1, top: b, low: a });
      else if (a !== null && (b === null || a > b + 0.02)) out.push({ s, up: -1, top: a, low: b });
    }
    return out;
  }

  MC.createSim = function (course) {
    const ledges = findLedges(course), events = [], endA = 1.2, endB = course.length - 1.2;
    const begin = course.at(course.startS);
    const st = {
      phase: 'ready', phaseT: 0, phaseLen: 0,
      x: begin.x, y: begin.y, z: begin.z, h: begin.h, speed: 0, vy: 0, roll: 0,
      lean: 0, crouch: 0, charge: 0, charging: false,
      air: false, airT: 0, landT: 10, tip: 0, tipDir: 1, invuln: 0,
      s: course.startS, d: 0, time: 0, falls: 0, progress: 0,
      mouse: { x: begin.x, y: begin.y + 2 * R, z: begin.z, vx: 0, vy: 0, vz: 0, spin: 0 },
      wheel: { x: begin.x, y: begin.y + R, z: begin.z, vx: 0, vy: 0, vz: 0, spin: 0 },
    };
    const sim = { input: { hold: false, lean: 0, up: false }, st, events, course, ledges, step, go };
    // private bits
    let safeS = st.s;       // last place he was properly on the road
    let jumped = false;     // the current flight began with a jump (so no second one from coyote time)
    let wobbled = false, nudged = false, nudgeRest = 0, wallT = 9; // so that events do not repeat
    let rescue = null;      // { from, to } while floating back
    const emit = (type, more) => events.push(Object.assign({ type }, more));
    const setPhase = (p, len = 0) => { st.phase = p; st.phaseT = 0; st.phaseLen = len; };

    function go() { if (st.phase !== 'ready') return; setPhase('ride'); emit('go'); }

    // ---------- where is the ground? ----------
    // Height of the road under the wheel, or -Infinity over nothing. Close to a ledge that is low enough to climb,
    // the round wheel already rests on its corner, which lifts him smoothly instead of in one jerk.
    function ground(s, d, y) {
      if (Math.abs(d) > course.halfW(s) + T.sideSlack) return -Infinity;
      let g = course.isSolid(s) ? course.yAt(s) : -Infinity;
      for (const l of ledges) {
        const away = (l.s - s) * l.up; // distance still to go to the high side
        if (away > 0 && away < R && l.top - y <= T.lip) g = Math.max(g, l.top - R + Math.sqrt(R * R - away * away));
      }
      return g;
    }
    // The level that counts as "the road here" when deciding whether he has fallen; over a gap the lower side.
    function roadLevel(s) {
      if (course.isSolid(s)) return course.yAt(s);
      let a = Infinity, b = Infinity;
      for (const l of ledges) { if (l.s <= s) { if (l.up < 0) a = l.top; } else if (l.up > 0) { b = l.top; break; } }
      const m = Math.min(a, b); return Number.isFinite(m) ? m : course.yAt(s);
    }
    // A comfortable place to stand near s: at least 1 m from the ends of the road there, and clear of step faces.
    function standAt(s) {
      let sp = course.span(clamp(s, endA, endB));
      if (!sp) { // over a gap: take the nearer side
        let a = -Infinity, b = Infinity;
        for (const l of ledges) { if (l.s <= s && l.up < 0) a = l.s; if (l.s > s && l.up > 0) { b = l.s; break; } }
        sp = course.span(s - a < b - s ? a - 0.25 : b + 0.25) || [s, s];
      }
      s = sp[1] - sp[0] > 2 ? clamp(s, sp[0] + 1, sp[1] - 1) : (sp[0] + sp[1]) / 2;
      for (const l of ledges) { const away = (l.s - s) * l.up; if (away > 0 && away < T.standoff + 0.05 && l.top - course.yAt(s) > T.lip) s = l.s - l.up * (T.standoff + 0.05); }
      return clamp(s, endA, endB);
    }

    // ---------- moving ----------
    function place(s, d) { const p = course.at(s, d); st.x = p.x; st.z = p.z; st.s = s; st.d = d; }

    // Moves the wheel for one tick. guarded: he must not leave the road (blinking, toppled, or past the finish).
    function move(dt, guarded, quiet) {
      const road = course.at(st.s), off = wrap(st.h - road.h); // heading compared with the road
      let along = st.speed * Math.cos(off), across = st.speed * Math.sin(off);

      if (guarded) {
        // side edges: fade out the outward motion, ease him inwards, turn him back along the road
        const half = road.halfW, from = Math.max(half - T.guard, half * 0.5), q = (Math.abs(st.d) - from) / (half - from), side = Math.sign(st.d);
        if (q > 0) {
          const out = across * side, k = Math.min(q, 1);
          across -= side * (Math.max(0, out) * k + T.guardPush * k + 8 * Math.max(0, q - 1));
          if (out > 0) st.h -= (Math.abs(off) < Math.PI / 2 ? off : wrap(off - Math.PI)) * ease(T.guardTurn * k, dt);
          if (!nudged && out > 0.2 && k > 0.12 && !quiet) { nudged = true; emit('nudge'); }
          nudgeRest = 0;
        } else if ((nudgeRest += dt) > 0.3) nudged = false;
        // gap edges: slow to a stop instead of rolling in (but never spoil the run-up of a jump he is charging)
        if (!st.air && !(st.charging && st.speed > 3.5)) for (const l of ledges) {
          if (l.low !== null) continue;
          const left = (st.s - l.s) * l.up - 0.2, toEdge = -along * l.up;
          if (left > -0.25 && left < 3 && toEdge > 0) {
            let lim = Math.max(0, left) / T.edgeStop;
            if (!quiet) lim = Math.max(lim, toEdge - 90 * dt); // very late arrivals slide off and are rescued
            if (toEdge > lim) { const f = lim / toEdge; along *= f; st.speed *= f; }
          }
        }
      }

      const c = Math.cos(road.h), n = Math.sin(road.h);
      st.x += (n * along + c * across) * dt; st.z += (-c * along + n * across) * dt;
      st.roll += (st.speed * dt) / R;
      const was = st.s, p = course.project(st.x, st.z, st.s, 4);
      st.s = p.s; st.d = p.d;
      if (st.s < endA || st.s > endB) { place(clamp(st.s, endA, endB), st.d); if (!st.air) st.speed *= 1 - ease(12, dt); }

      // step faces (and the far side of a gap): the wheel stops short of a ledge that is too high for it
      wallT += dt;
      const inside = Math.abs(st.d) < course.halfW(st.s) + T.sideSlack;
      if (inside) for (const l of ledges) {
        const away = (l.s - st.s) * l.up, before = (l.s - was) * l.up;
        if (away >= T.standoff || before <= 0 || l.top - st.y <= T.lip) continue;
        // never closer than before; if he just dropped off this ledge, roll clear of it
        const keep = l.low === null ? Math.min(before, T.standoff) : Math.min(before + 2.5 * dt, T.standoff);
        if (away >= keep) continue;
        place(l.s - l.up * keep, st.d);
        const hit = along * l.up;
        if (st.air || hit <= 0) continue; // in the air the speed is kept, so he goes on once he is high enough
        if (hit > 1.5) { st.speed = -Math.sign(st.speed) * Math.min(2.2, 0.35 + hit * 0.16); if (wallT > 0.5 && !quiet) emit('bump', { impact: hit }); }
        else st.speed *= 1 - Math.abs(Math.cos(off));
        wallT = 0;
      }

      // up and down
      const g = ground(st.s, st.d, st.y);
      if (!st.air) {
        if (g >= st.y - 0.12) { climbV = clamp((g - st.y) / dt, 0, 4); st.y = g; }
        else { // the ground has gone: a ledge, a gap or the side edge
          st.air = true; st.airT = 0; jumped = false; st.vy = 0;
          if (Number.isFinite(g)) { st.vy = 0.8; if (Math.abs(st.speed) < 2) st.speed = st.speed < 0 ? -2 : 2; } // a cute little hop down
        }
      } else {
        st.airT += dt; st.vy -= T.gravity * dt; st.y += st.vy * dt;
        if (st.y < g) {
          if (st.vy > 0) st.y = g; // still rising past a corner
          else if (g - st.y > 0.12 && g - st.y <= T.lip) { st.y = Math.min(g, st.y + (5 - st.vy) * dt); st.vy = 0; } // hauled up onto the edge
          else if (g - st.y <= T.lip) land(g);
        }
      }
      // resting on a ledge's corner: help him the rest of the way up
      if (!st.air) for (const l of ledges) {
        const away = (l.s - st.s) * l.up;
        if (away > 0 && away < T.standoff && l.top - st.y <= T.lip && along * l.up > -0.5 && along * l.up < 2.5) place(st.s + l.up * Math.min(away + 0.01, 2.5 * dt), st.d);
      }
      if (!st.air && course.isSolid(st.s)) safeS = st.s;
    }
    let climbV = 0; // how fast the road itself lifts him, added to a jump

    function land(g) {
      const impact = -st.vy; st.y = g; st.vy = 0; st.air = false; jumped = false; st.landT = 0;
      if (st.airT > 0.07) emit('land', { impact });
      st.airT = 0;
    }

    function jump() {
      const power = st.charge;
      st.vy = lerp(T.jumpMin, T.jumpMax, power) + (st.air ? 0 : climbV * 0.7);
      st.speed = Math.max(st.speed, T.jumpForward);
      st.air = true; st.airT = 0; jumped = true; st.charge = 0; st.charging = false;
      emit('jump', { power });
    }

    // Lean follows the finger; the heading follows the lean.
    function steer(dt, input, turnScale) {
      st.lean += (input * (T.leanMax / 1.25) - st.lean) * ease(1 / T.leanTime * 1.6, dt);
      const grip = lerp(T.yawSlow, 1, clamp(Math.abs(st.speed) / 3, 0, 1));
      st.h = wrap(st.h + (st.lean / T.leanMax) * T.yawMax * grip * turnScale * dt);
    }

    // ---------- phases ----------
    function ride(dt) {
      const inp = sim.input, hold = !!inp.hold, back = hold ? clamp(finite(inp.back || 0), 0, 1) : 0, up = !!inp.up && hold && !back, lean = clamp(finite(inp.lean), -1.25, 1.25), safe = st.invuln > 0;
      const canJump = !st.air || (!jumped && st.airT < T.coyote);

      // charge and jump
      if (st.charging && !hold && canJump && st.charge > T.chargeMin) jump();
      else if (up && canJump) { st.charging = true; if (!st.air) st.charge = Math.min(1, st.charge + dt / T.chargeTime); }
      else { st.charging = false; st.charge = Math.max(0, st.charge - T.chargeDrain * dt); }

      steer(dt, lean, st.air ? T.yawAir : st.charging ? T.yawCharge : 1);

      // forward speed
      if (st.air) { if (back) st.speed = Math.max(Math.min(st.speed, -2), st.speed - 4 * dt); else if (hold && st.speed < T.airCreep) st.speed = Math.min(T.airCreep, st.speed + 3 * dt); }
      else {
        const slope = course.isSolid(st.s) ? course.at(st.s).slope * Math.cos(st.h - course.at(st.s).h) : 0;
        const cap = T.vmax * (st.charging ? 1 - T.chargeBrake * st.charge : 1);
        let v = st.speed;
        if (back) { // reverse: brake hard first, then roll backwards, still facing forward
          v = v > 0 ? Math.max(0, v - T.backBrake * dt) : v + T.accel * clamp((-T.backMax * back - v) / 2, -1, 1) * dt;
          v -= T.gravity * T.slope * slope * dt;
        } else if (hold) {
          if (st.charging && v > cap) v += (cap - v) * ease(T.chargeEase, dt);
          else v += T.accel * (st.charging ? 0.6 : 1) * clamp((cap - v) / T.accelEase, -1, 1) * dt;
          v -= T.gravity * T.slope * slope * dt;
        } else if (Math.abs(v) < T.stopSpeed) v = 0;
        else { const w = v - (Math.sign(v) * (T.dragA + T.dragB * Math.abs(v)) + T.gravity * T.slope * slope) * dt; v = w * v < 0 ? 0 : w; }
        const bend = Math.abs(st.lean) / T.leanMax;
        if (v > 3) v -= T.leanDrag * bend * bend * dt;
        st.speed = v;
      }

      // toppling
      const a = Math.abs(lean), dir = lean < 0 ? -1 : 1;
      if (a > T.tipFrom && !st.air && !safe && (dir === st.tipDir || st.tip <= 0)) { st.tipDir = dir; st.tip += (T.tipBase + (a - T.tipFrom) * T.tipGain) * dt; }
      else st.tip = Math.max(0, st.tip - T.tipRecover * dt);
      if (st.tip > 0.5 && !wobbled) { wobbled = true; emit('wobble'); } else if (st.tip < 0.3) wobbled = false;
      if (st.tip >= 1 && !course.isSolid(st.s)) st.tip = 0.99; // already rolling over the lip of a gap: that is a fall, not a topple
      if (st.tip >= 1) { st.tip = 1; st.charging = false; st.charge = 0; setPhase('tip', T.tTip); emit('tip'); return; }

      move(dt, safe, false);
      if (reachedFinish()) return;
      if (!st.air) return;
      const g = ground(st.s, st.d, st.y), level = roadLevel(st.s);
      const lost = st.y < level - T.fallDepth || (g > st.y + T.lip); // below the road, or inside it from the side
      if (safe && st.vy <= 0 && (lost || st.y < level - 0.2) && g === -Infinity) startRescue();
      else if (safe && lost) startRescue();
      else if (lost) startFall();
    }

    function reachedFinish() {
      if (st.s < course.finishS || Math.abs(st.d) > course.halfW(st.s) + T.sideSlack) return false;
      st.charging = false; st.charge = 0; st.tip = 0; setPhase('finish'); emit('finish', { time: st.time }); return true;
    }

    // After the line: steer to the middle and roll to a gentle stop.
    function finishRoll(dt) {
      const stop = Math.min(course.finishS + 8, endB - 0.8), left = stop - st.s, ahead = course.at(Math.min(st.s + 5, course.length), 0);
      const want = wrap(Math.atan2(ahead.x - st.x, -(ahead.z - st.z)) - st.h);
      steer(dt, left > 0.6 ? clamp(want * 2.2, -0.7, 0.7) : 0, 1);
      if (!st.air) {
        const v = left <= 0.05 ? 0 : Math.min(Math.sqrt(2 * 7 * left), left * 2.5);
        st.speed = st.speed > v ? Math.max(v, st.speed - 22 * dt) : Math.min(v, Math.max(st.speed, 0) + (st.speed < 3 ? 4 * dt : 0));
        if (left <= 0.05 && st.speed < 0.3) st.speed = 0;
      }
      move(dt, true, true);
    }

    // Toppled: he slides to a stop, sits dizzy, lifts the wheel, hops on. Nothing here can take him off the road.
    function toppled(dt) {
      st.lean += ((st.phase === 'tip' ? st.tipDir * T.leanMax : 0) - st.lean) * ease(st.phase === 'tip' ? 10 : 6, dt);
      if (!st.air) st.speed *= 1 - ease(st.phase === 'tip' ? 7 : 20, dt);
      if (st.phase !== 'tip' && Math.abs(st.speed) < 0.05) st.speed = 0;
      // leave room on the side he lies on
      const room = Math.max(0, course.halfW(st.s) - 1.6), over = st.d * st.tipDir - room;
      if (st.phase === 'tip' && over > 0) place(st.s, st.d - st.tipDir * Math.min(over, 4 * dt));
      // toppled right on the lip of a gap: draw him in onto solid road
      if (!st.air) for (const l of ledges) { const inside = (st.s - l.s) * l.up; if (l.low === null && inside > -R && inside < 0.8) place(st.s + l.up * Math.min(3 * dt, 0.8 - inside), st.d); }
      move(dt, true, true);
      if (st.phase === 'tip' && reachedFinish()) return;
      if (st.air && st.y < roadLevel(st.s) - T.fallDepth) { startFall(); return; } // should never happen; better than falling forever
      if (st.phase === 'lift' || st.phase === 'mount') { // he sets the wheel up pointing along the road again
        const off = wrap(st.h - course.at(st.s).h); st.h = wrap(st.h - (Math.abs(off) < 2.2 ? off : wrap(off - Math.PI)) * ease(4, dt));
      }
      if (st.phase === 'lift') st.tip = Math.max(0, 1 - st.phaseT / T.tLift);
      if (st.phaseT < st.phaseLen) return;
      if (st.phase === 'tip') { setPhase('dizzy', T.tDizzy); emit('dizzy'); }
      else if (st.phase === 'dizzy') { setPhase('lift', T.tLift); emit('lift'); }
      else if (st.phase === 'lift') { st.tip = 0; setPhase('mount', T.tMount); emit('mount'); }
      else { st.speed = 0; st.lean = 0; wobbled = false; setPhase('ride'); }
    }

    // Off the road: mouse and wheel part ways, each on its own little arc. st.x,y,z stay where he left the road.
    function startFall() {
      const road = course.at(st.s), off = st.h - road.h, overSide = Math.abs(st.d) > road.halfW, side = st.d < 0 ? -1 : 1;
      let along = st.speed * Math.cos(off) * 0.5, across = st.speed * Math.sin(off) * 0.5;
      if (overSide) across = side * Math.max(1.8, across * side); // clear of the road's edge
      else { // into a gap: do not sail through the far side
        let room = 2; for (const l of ledges) if (l.up > 0 && l.low === null && l.s > st.s) { room = l.s - st.s - 0.9; break; }
        along = clamp(along, -1, Math.max(0, room) / 0.7);
      }
      const c = Math.cos(road.h), n = Math.sin(road.h), vx = n * along + c * across, vz = -c * along + n * across;
      st.mouse = { x: st.x, y: st.y + 2 * R, z: st.z, vx: vx * 0.8, vy: 4.6, vz: vz * 0.8, spin: 0 };
      st.wheel = { x: st.x, y: st.y + R, z: st.z, vx: vx * 1.35 + c * side * 0.6, vy: Math.min(st.vy, -1), vz: vz * 1.35 + n * side * 0.6, spin: 0 };
      st.charging = false; st.charge = 0; st.tip = 0; st.falls++;
      setPhase('fall', T.tFall); emit('fall');
    }
    function falling(dt) {
      for (const [b, g, spin] of [[st.mouse, 15, 5], [st.wheel, 20, 4]]) {
        b.vy -= g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.spin += spin * dt;
      }
      st.lean *= 1 - ease(6, dt);
      if (st.phaseT >= st.phaseLen) respawn();
    }

    // Where to come back: a few paces back on the same stretch, with room to get up speed for what comes next.
    function respawnSpot() {
      // stretches are cut by gaps and by steps up; [lo, hi] is the one he was last safely on
      const fences = ledges.filter((l) => l.up > 0 || l.low === null);
      const stretch = (s) => { let lo = 0, hi = course.length, lone = false; for (const l of fences) { if (l.s <= s) lo = l.s; else { hi = l.s; lone = true; break; } } return { lo, hi, fence: lone }; };
      let q = stretch(safeS), from = safeS;
      while (q.fence && q.hi - q.lo < 5.5 && q.lo > 0) { // too short to get going again: one stretch further back
        let b = q.lo - 0.25; while (b > 0 && !course.isSolid(b)) b -= 0.5;
        if (b <= course.startS) break; from = b; q = stretch(b);
      }
      let s = from - T.back;
      if (q.fence) s = Math.min(s, q.hi - T.runUp);
      s = Math.max(s, q.lo + (q.lo > 0 ? 1 : 0), Math.min(course.startS, from));
      return Math.min(standAt(Math.min(s, course.finishS - 4)), Math.max(from, q.lo + 0.3)); // never past where he fell
    }
    function respawn() {
      const s = respawnSpot(), p = course.at(s);
      place(s, 0); st.y = p.y; st.h = wrap(p.h); st.speed = 0; st.vy = 0; st.lean = 0; st.crouch = 0; st.air = false; st.airT = 0; st.landT = 10;
      st.tip = 0; st.charge = 0; st.charging = false; st.invuln = T.invuln; safeS = s; jumped = wobbled = nudged = false; climbV = 0;
      setPhase('ride'); emit('respawn');
    }

    // Blinking and about to drop into a gap: float him softly to the nearest edge.
    function startRescue() {
      const s = standAt(st.s), half = Math.max(0, course.halfW(s) - 1), to = course.at(s, clamp(st.d, -half, half)), ahead = s > st.s;
      rescue = { x: st.x, y: st.y, z: st.z, h: st.h, s: st.s, d: st.d, to, ts: s, td: clamp(st.d, -half, half), v: ahead ? clamp(st.speed, 0, 3) : 0, rise: Math.max(0.9, 0.4 + Math.abs(to.y - st.y) * 0.3) };
      st.charging = false; st.charge = 0; st.vy = 0; st.speed = 0; setPhase('rescue', T.tRescue); emit('rescue');
    }
    function rescuing(dt) {
      const r = rescue, k = clamp(st.phaseT / T.tRescue, 0, 1), e = smooth(k);
      st.x = lerp(r.x, r.to.x, e); st.z = lerp(r.z, r.to.z, e); st.y = lerp(r.y, r.to.y, smooth(Math.min(1, k * 1.5))) + Math.sin(Math.PI * k) * r.rise;
      st.s = lerp(r.s, r.ts, e); st.d = lerp(r.d, r.td, e);
      st.h = wrap(r.h + wrap(r.to.h - r.h) * e); st.lean *= 1 - ease(8, dt); st.air = true; st.airT += dt; st.roll += 2 * dt;
      if (k < 1) return;
      place(r.ts, r.td); st.y = r.to.y; st.speed = r.v; st.air = false; st.airT = 0; st.landT = 0; st.vy = 0; jumped = false; safeS = r.ts; rescue = null;
      emit('land', { impact: 1.5 }); setPhase('ride');
    }

    // ---------- one tick ----------
    function step(dt) {
      if (!(dt > 0)) return;
      st.phaseT += dt;
      if (st.phase === 'ready') return;
      if (st.phase !== 'finish') st.time += dt;
      st.landT += dt;
      if (st.invuln > 0) { // protection never runs out over thin air
        const left = st.invuln - dt, floating = st.phase === 'rescue' || (st.phase === 'ride' && st.air && !Number.isFinite(ground(st.s, st.d, st.y)));
        st.invuln = left > 0 ? left : floating ? 0.001 : 0;
      }
      switch (st.phase) {
        case 'ride': ride(dt); break;
        case 'tip': case 'dizzy': case 'lift': case 'mount': toppled(dt); break;
        case 'fall': falling(dt); break;
        case 'rescue': rescuing(dt); break;
        case 'finish': finishRoll(dt); break;
      }
      st.crouch += ((st.charging ? 1 : 0) - st.crouch) * ease(st.charging ? 9 : 12, dt);
      st.progress = clamp((st.s - course.startS) / (course.finishS - course.startS), 0, 1);
      if (st.phase !== 'fall') { // keep the loose pieces with him until they are needed
        Object.assign(st.mouse, { x: st.x, y: st.y + 2 * R, z: st.z, vx: 0, vy: 0, vz: 0, spin: 0 });
        Object.assign(st.wheel, { x: st.x, y: st.y + R, z: st.z, vx: 0, vy: 0, vz: 0, spin: 0 });
      }
    }
    return sim;
  };

  // ---------- autopilot: a tidy player for tests. Call before every sim.step; it writes sim.input. ----------
  // It follows the middle of the road, eases off for tight bends, and for each step up or gap picks the smallest
  // charge that clears it, starting to charge so that it lets go just before the edge.
  MC.autopilot = function (sim) {
    const { st, course, ledges, input } = sim, dt = 1 / 120, ap = (sim.pilot = sim.pilot || { want: 0, lift: 0 });
    input.hold = false; input.up = false; input.lean = 0;
    if (st.phase !== 'ride') { ap.want = 0; return; }

    // steering
    const v = Math.max(0, st.speed), look = 3 + v * 0.45, aim = course.at(Math.min(st.s + look, course.length));
    const err = wrap(Math.atan2(aim.x - st.x, -(aim.z - st.z)) - st.h);
    input.lean = clamp((err * 2 * Math.max(v, 2)) / look / T.yawMax * 1.25, -0.78, 0.78);
    let hold = Math.abs(err) < 0.9;
    for (let a = 2; a < 2 + v * 1.2; a += 2) { // is there a bend ahead that is too tight for this speed?
      const bend = Math.abs(wrap(course.at(Math.min(st.s + a + 2, course.length)).h - course.at(Math.min(st.s + a, course.length)).h)) / 2;
      if (bend * v > 0.85 && v > 4) hold = false;
    }
    input.hold = hold;
    if (st.air || ap.lift > 0) { ap.lift = Math.max(0, ap.lift - dt); input.hold = !st.air || ap.lift <= 0; return; }

    // the next thing to jump: take-off must happen before `edge`, and he must be at height `top` when he reaches `far`
    let job = null;
    for (const l of ledges) {
      if (l.s <= st.s) continue;
      if (l.up < 0 && l.low === null) { const f = ledges.find((q) => q.s > l.s && q.up > 0); if (f) job = { edge: l.s, far: f.s, top: f.top, from: l.top }; break; }
      if (l.up > 0 && l.top - l.low > T.lip) { job = { edge: l.s - T.standoff, far: l.s, top: l.top, from: l.low, step: true }; break; }
      if (l.up < 0 && l.s - st.s < 3) break; // drop down first
    }
    if (!job || job.edge - st.s > 16) { ap.want = 0; return; }

    // what happens if he charges to `power` from here: distance rolled and speed at take-off
    const runUp = (power) => {
      let c = st.charge, u = v, x = 0; const h = 1 / 60;
      while (c < power) { c += h / T.chargeTime; const cap = T.vmax * (1 - T.chargeBrake * c); u += u > cap ? (cap - u) * ease(T.chargeEase, h) : T.accel * 0.6 * clamp((cap - u) / T.accelEase, -1, 1) * h; x += u * h; }
      return { x, u: Math.max(u, T.jumpForward) };
    };
    // how far a jump carries before it sinks below the far side (negative if it never gets that high)
    const reach = (power, u) => { const vy = lerp(T.jumpMin, T.jumpMax, power), q = vy * vy - 2 * T.gravity * (job.top - job.from - 0.12); return q < 0 ? -1 : (u * (vy + Math.sqrt(q))) / T.gravity; };
    const margin = clamp(v * 0.09, 0.25, 1); // let go this far before the edge
    if (ap.want) {
      input.hold = true; input.up = true;
      if (st.charge >= ap.want || (!job.step && job.edge - st.s < 0.25)) { input.hold = false; input.up = false; ap.want = 0; ap.lift = 0.12; }
      return;
    }
    let bestC = 0, bestLeft = -1e9, bestX = 0;
    for (let c = 0.1; c <= 1.001; c += 0.05) {
      const r = runUp(c), left = reach(c, r.u) - (job.far - job.edge) - margin - (job.step ? 0.2 : 0.4);
      const score = reach(c, r.u) < 0 ? -1e6 + c : left; // cannot get that high at all: more charge is better
      if (score > bestLeft) { bestLeft = score; bestC = c; bestX = r.x; }
      if (left >= 0) { bestC = c; bestX = r.x; break; } // the smallest charge that does it
    }
    if (st.s + bestX >= job.edge - margin) { ap.want = bestC; input.hold = true; input.up = true; }
  };
})();
