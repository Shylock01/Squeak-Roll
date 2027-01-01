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
    kick: 0.65, kickTo: 7, // pulling away forwards: this much stronger from standstill, back to normal at kickTo m/s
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
    chargeTime: 0.7,     // s to a full charge
    chargeBrake: 0.73,   // at full charge the speed limit is vmax * (1 - this)
    chargeEase: 6,       // how firmly the wheel is braked to that limit, 1/s
    backMax: 6, backBrake: 18, // reverse: top speed, and how fast he brakes into it
    chargeMin: 0.04, chargeDrain: 5,
    jumpMin: 4.2, jumpMax: 11, // take-off speed upwards, m/s
    jumpForward: 1.8,    // a jump always moves forward at least this fast
    // a jump also pushes him forward: he leaves with the speed he came with plus `push` x the meter. Held longer than `fullFor` past full, the swing is lost (only `late` x the meter).
    // Short hops one straight after another (the next begins within hopIn of landing) add `hop` each. boostMax above vmax at most. Held in the middle the stick keeps that speed; let go it fades by boostFade m/s each second, pulled back it goes at once
    push: 1.2, late: 1.5, fullFor: 0.22, hop: 1.1, hopIn: 0.4, hopMax: 0.45, boostMax: 4, boostFade: 1.1,
    airCreep: 3,         // holding in the air can creep up to this speed
    coyote: 0.1,         // s after leaving an edge in which a release still jumps
    // bumped by an obstacle
    knockMax: 9.5, knockDrag: 3.2, knockAir: 0.6, knockPush: 9, knockBounce: 0.25, // sideways speed he can get from it, how fast it dies away, how springy it is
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
  // the forward push of a jump, for the races and for Free Roam alike. boost: how much above his top speed he may roll just now
  MC.leap = () => {
    let run = 0, full = 0, was = false, hops = false;
    const L = { boost: 0, step(st, dt, holding, hold, back) {
      if (holding && !was) { run = st.speed; full = 0; hops = !st.air && st.landT < T.hopIn && st.airT === 0 && L.flew; } // the speed he came with, and whether this follows straight on a landing
      if (holding && st.charge >= 1) full += dt;
      was = holding; if (st.air) L.flew = true; else { L.boost = Math.max(0, L.boost - (back ? 12 : hold ? 0 : T.boostFade) * dt); if (!holding && !st.charging) L.boost = Math.min(L.boost, Math.max(0, st.speed - T.vmax + 1)); /* something slowed him down: it is gone */ if (st.landT > T.hopIn && !holding) L.flew = false; } if (st.speed < 4 && !st.air) L.boost = 0;
    }, go(st, power) { // the speed he leaves with
      const v = st.speed, top = T.vmax + T.boostMax; if (v <= 0 || v >= top) return v;
      let u = v + T.late * power * clamp(v / 6, 0.25, 1);
      if (full < T.fullFor) u = Math.max(u, run + clamp(run / T.vmax, 0, 1) * (T.push * power + (hops && power < T.hopMax ? T.hop : 0))); // in time: nothing of his speed is lost
      u = Math.min(u, top); L.boost = Math.max(L.boost, u - T.vmax); return u;
    }, flew: false };
    return L;
  };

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

  MC.createSim = function (course, haz = null, floor = null) { if (course.maze) return MC.createMazeSim(course, haz, floor); if (course.drums) return MC.createDrumSim(course, haz); if (course.party && course.party.sim) return course.party.sim(course, haz, floor); // haz: the moving things of this race (hazards.js), if any; floor(x, z, y): what he lands on below the road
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
    const sim = { input: { hold: false, lean: 0, up: false }, st, events, course, ledges, step, go, haz }; if (haz) { haz.reset(); haz.emit = (type, more) => events.push(Object.assign({ type }, typeof more === 'number' ? { power: more } : more)); }
    // a party game (js/party.js) on an open floor says itself when it is won or lost
    sim.win = (time) => { if (sim.lost || st.phase === 'finish') return; st.charging = false; st.charge = 0; st.tip = 0; setPhase('finish'); emit('finish', { time }); };
    sim.fail = (why, more) => { if (sim.lost || st.phase === 'finish') return; sim.lost = {}; emit('gameover', { why, ...more }); if (st.phase !== 'fall') { st.charging = false; st.charge = 0; st.speed = 0; st.tip = 0; setPhase('lost'); } };
    // private bits
    let safeS = st.s;       // last place he was properly on the road
    let jumped = false;     // the current flight began with a jump (so no second one from coyote time)
    let wobbled = false, nudged = false, nudgeRest = 0, wallT = 9; // so that events do not repeat
    let rescue = null;      // { from, to } while floating back
    const emit = (type, more) => events.push(Object.assign({ type }, more));
    const setPhase = (p, len = 0) => { st.phase = p; st.phaseT = 0; st.phaseLen = len; };

    function go() { if (st.phase !== 'ready') return; setPhase(foot ? 'walk' : 'ride'); emit('go'); }

    // ---------- where is the ground? ----------
    // Height of the road under the wheel, or -Infinity over nothing. Close to a ledge that is low enough to climb,
    // the round wheel already rests on its corner, which lifts him smoothly instead of in one jerk.
    function ground(s, d, y) {
      const deck = haz ? haz.ground(s, d, y) : -Infinity;
      if (Math.abs(d) > course.halfW(s) + T.sideSlack) return deck;
      let g = Math.max(deck, course.isSolid(s) ? course.yAt(s) : -Infinity);
      for (const l of ledges) {
        const away = (l.s - s) * l.up; // distance still to go to the high side
        if (away > 0 && away < R && l.top - y <= T.lip) g = Math.max(g, l.top - R + Math.sqrt(R * R - away * away));
      }
      return g;
    }
    // The level that counts as "the road here" when deciding whether he has fallen; over a gap the lower side.
    function roadLevel(s) { return haz ? Math.min(haz.level(s), level0(s)) : level0(s); }
    function level0(s) {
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
          if (haz && Math.abs(st.s - l.s) < 4 && haz.ground(l.s - l.up * 0.7, st.d, st.y) > -Infinity) continue; /* something to roll onto is waiting there */
          const left = (st.s - l.s) * l.up - 0.2, toEdge = -along * l.up;
          if (left > -0.25 && left < 3 && toEdge > 0) {
            let lim = Math.max(0, left) / T.edgeStop;
            if (!quiet) lim = Math.max(lim, toEdge - 90 * dt); // very late arrivals slide off and are rescued
            if (toEdge > lim) { const f = lim / toEdge; along *= f; st.speed *= f; }
          }
        }
      }

      if (st.shove) { across += st.shove; st.shove = 0; } // wind
      if (st.slick && !st.air) { const k = ease(1.1, dt); slideV += (across - slideV) * k; across = slideV; } else slideV = across; st.slick = 0;
      const ride0 = haz && !st.air ? haz.carry(st, dt) : null; // standing on something that moves
      const c = Math.cos(road.h), n = Math.sin(road.h);
      st.x += (n * along + c * across + knock.x) * dt; st.z += (-c * along + n * across + knock.z) * dt;
      { const k = 1 - ease(st.air ? T.knockAir : T.knockDrag, dt); knock.x *= k; knock.z *= k; }
      st.roll += (st.speed * dt) / R;
      const was = st.s, p = course.project(st.x, st.z, st.s, 4);
      st.s = p.s; st.d = p.d;
      if (ride0) { place(st.s + ride0.s, st.d + ride0.d); st.y = Math.max(st.y, ride0.y - 0.2); if (ride0.y < st.y && st.y - ride0.y < 0.3) st.y = ride0.y; }
      if (haz && !guarded) { const w = haz.wall(st.s, st.d, st.y); if (w && !haz.wall(was, st.d, st.y)) { const hit = Math.abs(along); place(was, st.d); st.speed = -Math.sign(st.speed) * Math.min(2.2, 0.35 + hit * 0.16); if (hit > 1.5 && wallT > 0.5) emit('bump', { impact: hit }); wallT = 0; } }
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
    // a race on foot (map.foot): no wheel, the stick walks him every way, tap('jump') jumps
    const foot = !!course.map.foot, F = { run: 8, accel: 46, airAccel: 18, gravity: 23, jump: 10.6, ...(foot && course.map.foot.run ? { run: course.map.foot.run } : {}) }; let runX = 0, runZ = 0, jumpWish = 0;
    if (foot) { st.nowheel = true; st.step = 0; if (haz) haz.body = [[0.45, 0.4], [1, 0.36]]; } else if (haz) haz.body = null;
    sim.tap = (what) => { if (foot && what === 'jump' && st.phase === 'walk') jumpWish = 0.13; };
    const knock = { x: 0, z: 0 }; let knockT = 9; // speed an obstacle gave him, on top of his own rolling
    let slideV = 0; // sideways speed on something slippery
    const leap = MC.leap();
    let climbV = 0; // how fast the road itself lifts him, added to a jump

    function land(g) {
      const impact = -st.vy; st.y = g; st.vy = 0; st.air = false; jumped = false; st.landT = 0;
      if (st.airT > 0.07) emit('land', { impact });
      st.airT = 0;
    }

    function jump() {
      const power = st.charge, go = leap.go(st, power);
      st.vy = lerp(T.jumpMin, T.jumpMax, power) + (st.air ? 0 : climbV * 0.7);
      st.speed = Math.max(st.speed, T.jumpForward, go);
      st.air = true; st.airT = 0; jumped = true; st.charge = 0; st.charging = false;
      emit('jump', { power });
    }

    // Lean follows the finger; the heading follows the lean.
    function steer(dt, input, turnScale) {
      st.lean += (input * (T.leanMax / 1.25) - st.lean) * ease(1 / T.leanTime * 1.6, dt);
      const grip = lerp(T.yawSlow, 1, clamp(Math.abs(st.speed) / 3, 0, 1));
      st.h = wrap(st.h + (st.lean / T.leanMax) * T.yawMax * grip * turnScale * (st.nimble || 1) * dt);
    }

    // ---------- phases ----------
    function ride(dt) {
      const inp = sim.input, hold = !!inp.hold, back = hold ? clamp(finite(inp.back || 0), 0, 1) : 0, up = !!inp.up && hold && !back, lean = clamp(finite(inp.lean), -1.25, 1.25), safe = st.invuln > 0;
      const canJump = !st.air || (!jumped && st.airT < T.coyote);

      // charge and jump
      leap.step(st, dt, up && canJump, hold, back);
      if (st.charging && !hold && canJump && st.charge > T.chargeMin) jump();
      else if (up && canJump) { st.charging = true; if (!st.air) st.charge = Math.min(1, st.charge + dt / T.chargeTime); }
      else { st.charging = false; st.charge = Math.max(0, st.charge - T.chargeDrain * dt); }

      steer(dt, lean, st.air ? T.yawAir : st.charging ? T.yawCharge : 1);

      // forward speed
      if (st.air) { if (back) st.speed = Math.max(Math.min(st.speed, -2), st.speed - 4 * dt); else if (hold && st.speed < T.airCreep) st.speed = Math.min(T.airCreep, st.speed + 3 * dt); }
      else {
        const slope = course.isSolid(st.s) ? course.at(st.s).slope * Math.cos(st.h - course.at(st.s).h) : 0;
        const cap = (T.vmax + leap.boost) * (st.charging ? 1 - T.chargeBrake * st.charge : 1);
        let v = st.speed;
        if (back) { // reverse: brake hard first, then roll backwards, still facing forward
          v = v > T.backBrake * dt ? v - T.backBrake * dt : Math.min(v, 0) + T.accel * clamp((-T.backMax * back - Math.min(v, 0)) / 2, -1, 1) * dt; // (a slope may leave a hair of forward speed: that must not keep him braking for ever)
          v -= T.gravity * T.slope * slope * dt;
        } else if (hold) {
          if (st.charging && v > cap) v += (cap - v) * ease(T.chargeEase, dt);
          else v += T.accel * (1 + T.kick * clamp(1 - Math.max(0, v) / T.kickTo, 0, 1)) * (st.charging ? 0.6 : 1) * clamp((cap - v) / T.accelEase, -1, 1) * dt;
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

      if (haz) { haz.mods(st, dt); if (st.cap !== undefined) { if (st.speed > st.cap) st.speed += (st.cap - st.speed) * ease(9, dt); st.cap = undefined; } if (st.launch) { const l = st.launch; st.launch = null; st.vy = l.vy; st.speed = Math.max(st.speed, l.fwd); st.air = true; st.airT = 0; jumped = true; st.charge = 0; st.charging = false; emit('bounce', { power: 0.5 }); } }
      move(dt, safe, false);
      if (reachedFinish()) return;
      if (haz && !safe) { const k = haz.fatal({ x: st.x, y: st.y, z: st.z }, st.s, st); if (k) { emit('hit', { x: st.x, y: st.y, z: st.z }); if (course.map.oneLife) { sim.lost = sim.lost || {}; emit('caught'); } startFall(k); return; } bumped(dt); }
      if (!st.air) return;
      const g = ground(st.s, st.d, st.y), level = roadLevel(st.s);
      const lost = st.y < level - T.fallDepth || (g > st.y + T.lip); // below the road, or inside it from the side
      if (safe && st.vy <= 0 && (lost || st.y < level - 0.2) && g === -Infinity) startRescue();
      else if (safe && lost) startRescue();
      else if (lost) startFall();
    }

    // Obstacles are solid and push him the way they move and the way he stands to them: a swinging ball sideways, a rolling one back.
    function bumped(dt) {
      knockT += dt; const fx = Math.sin(st.h), fz = -Math.cos(st.h); let impact = 0, moved = false, lift = 0;
      for (const q of haz.touches(st)) {
        let nx = q.nx, nz = q.nz, rel, raw;
        if (q.shove) { if (knockT < 0.6) continue; const l = Math.hypot(q.shove.x, q.shove.z) || 1; nx = q.shove.x / l; nz = q.shove.z / l; rel = raw = 6 * Math.min(1.2, l) - (st.speed * (fx * nx + fz * nz)); }
        else {
          let l = Math.hypot(nx, nz); if (l < 0.3) { nx = st.x - q.o.x; nz = st.z - q.o.z; l = Math.hypot(nx, nz); if (l < 0.05) { nx = -fx; nz = -fz; l = 1; } if (q.ny < 0 && st.vy > 0) st.vy = 0; } nx /= l; nz /= l; // from above or below: out to the nearer side
          const vn = q.v[0] * nx + q.v[2] * nz, own = (st.speed * fx + knock.x) * nx + (st.speed * fz + knock.z) * nz; raw = vn - own; rel = clamp(vn, -T.knockPush, T.knockPush) - own;
          const out = Math.min(q.depth, Math.max(1.5, T.knockPush - Math.max(0, own)) * dt); st.x += nx * out; st.z += nz * out; moved = true;
        }
        if (rel <= 0) continue; const j = rel * (1 + T.knockBounce), f = j * (nx * fx + nz * fz); st.speed = clamp(st.speed + f, -7, T.vmax); leap.boost = 0;
        knock.x += nx * j - fx * f; knock.z += nz * j - fz * f; const k = Math.hypot(knock.x, knock.z); if (k > T.knockMax) { knock.x *= T.knockMax / k; knock.z *= T.knockMax / k; }
        impact = Math.max(impact, rel); const own = q.shove ? 6 : q.v[0] * nx + q.v[2] * nz; if (own > 2) lift = Math.max(lift, Math.min(4.6, 1.8 + own * 0.26)); // it knocks him a little way into the air as well
        st.lean = clamp(st.lean + (nx * Math.cos(st.h) + nz * Math.sin(st.h)) * Math.min(0.4, rel * 0.05), -0.9, 0.9);
      }
      if (moved) { const p = course.project(st.x, st.z, st.s, 4); st.s = p.s; st.d = p.d; }
      if (impact > 1.2 && knockT > 0.3) { emit('knock', { impact, x: st.x, y: st.y, z: st.z }); if (lift && !st.air) { st.vy = lift; st.air = true; st.airT = 0; jumped = true; } } if (impact > 1.2) knockT = 0;
    }

    function reachedFinish() {
      if (st.s < course.finishS || (haz && haz.holds()) || Math.abs(st.d) > course.halfW(st.s) + T.sideSlack) return false;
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
    function walk(dt) {
      const inp = sim.input, num = (v) => (Number.isFinite(v) ? v : 0); let mx = clamp(num(inp.mx), -1, 1), my = clamp(num(inp.my), -1, 1), m = Math.min(1, Math.hypot(mx, my)); if (m < 0.12) m = 0;
      const a = num(inp.cam) + Math.atan2(mx, my), tx = Math.sin(a) * F.run * m, tz = -Math.cos(a) * F.run * m, k = (st.air ? F.airAccel : F.accel) * dt, ex = tx - runX, ez = tz - runZ, el = Math.hypot(ex, ez);
      if (el > k) { runX += (ex / el) * k; runZ += (ez / el) * k; } else { runX = tx; runZ = tz; } if (m) st.h = wrap(st.h + wrap(a - st.h) * ease(14, dt));
      if (haz) { haz.mods(st, dt); st.cap = undefined; st.slick = 0; if (st.launch) { st.vy = st.launch.vy; st.air = true; st.airT = 1; st.launch = null; emit('bounce', { power: 0.5 }); } }
      jumpWish = Math.max(0, jumpWish - dt); if (jumpWish > 0 && (!st.air || st.airT < 0.1)) { jumpWish = 0; st.vy = F.jump; st.air = true; st.airT = 1; emit('jump', { power: 0.15 }); }
      const was = st.s, wasD = st.d, old = st.y, on = haz && !st.air ? haz.carry(st, dt) : null, road = course.at(st.s), wind = st.shove || 0; st.shove = 0;
      st.x += (runX + knock.x + Math.cos(road.h) * wind) * dt; st.z += (runZ + knock.z + Math.sin(road.h) * wind) * dt; { const q = 1 - ease(st.air ? T.knockAir : T.knockDrag, dt); knock.x *= q; knock.z *= q; }
      const p = course.project(st.x, st.z, st.s, 4); st.s = p.s; st.d = p.d; if (on) { place(st.s + on.s, st.d + on.d); if (Math.abs(on.y - st.y) < 0.3) st.y = on.y; }
      if (st.s < endA || st.s > endB) place(clamp(st.s, endA, endB), st.d); if (haz && haz.wall(st.s, st.d, st.y) && !haz.wall(was, wasD, st.y)) { place(was, wasD); runX *= -0.2; runZ *= -0.2; }
      if (st.air) { st.vy = Math.max(-42, st.vy - F.gravity * dt); st.y += st.vy * dt; st.airT += dt; }
      const g = ground(st.s, st.d, Math.max(old, st.y));
      if (st.air) { if (st.vy <= 0 && st.y <= g + 0.02 && old >= g - 0.5) { const hit = -st.vy; st.y = g; st.vy = 0; st.air = false; st.landT = 0; emit('land', { impact: Math.min(5, hit * 0.4) }); } }
      else if (g > st.y + 0.45) place(was, wasD); // the side of a step: he has to jump
      else if (g > st.y - 0.45) st.y = g; else { st.air = true; st.airT = 0; st.vy = 0; }
      if (!st.air && course.isSolid(st.s)) safeS = st.s; st.speed = Math.hypot(runX, runZ); st.step += st.speed * dt * 1.75;
      if (st.s >= course.finishS && !(haz && haz.holds()) && Math.abs(st.d) < course.halfW(st.s) + T.sideSlack) { setPhase('finish'); emit('finish', { time: st.time }); return; }
      if (haz && st.invuln <= 0) { const f = haz.fatal({ x: st.x, y: st.y, z: st.z }, st.s, st); if (f) { emit('hit', { x: st.x, y: st.y, z: st.z }); if (course.map.oneLife) { sim.lost = sim.lost || {}; emit('caught'); } return startFall(f); } shoved(dt); }
      if (st.air && st.y < roadLevel(st.s) - 1.4) startFall();
    }
    function shoved(dt) { // on foot: an obstacle pushes him, with a small hop
      knockT += dt; let impact = 0, up = 0; for (const q of haz.touches(st)) {
        let nx = q.nx, nz = q.nz, v = 6; if (q.shove) { if (knockT < 0.6) continue; const l = Math.hypot(q.shove.x, q.shove.z) || 1; nx = q.shove.x / l; nz = q.shove.z / l; }
        else { let l = Math.hypot(nx, nz); if (l < 0.3) { nx = st.x - q.o.x; nz = st.z - q.o.z; l = Math.hypot(nx, nz) || 1; } nx /= l; nz /= l; v = clamp(q.v[0] * nx + q.v[2] * nz, -T.knockPush, T.knockPush); const out = Math.min(q.depth, 9 * dt); st.x += nx * out; st.z += nz * out; }
        const rel = v - (runX + knock.x) * nx - (runZ + knock.z) * nz; if (rel <= 0) continue; const j = rel * (1 + T.knockBounce); knock.x += nx * j; knock.z += nz * j; const k = Math.hypot(knock.x, knock.z); if (k > T.knockMax) { knock.x *= T.knockMax / k; knock.z *= T.knockMax / k; } impact = Math.max(impact, rel); if (v > 2) up = Math.max(up, Math.min(4.6, 1.8 + v * 0.26));
      }
      const p = course.project(st.x, st.z, st.s, 4); st.s = p.s; st.d = p.d; if (impact > 1.2) { if (knockT > 0.3) { emit('knock', { impact, x: st.x, y: st.y, z: st.z }); if (up && !st.air) { st.vy = up; st.air = true; st.airT = 1; } } knockT = 0; }
    }
    function walkOut(dt, stay) { // over the line: a few steps more, then he stands and cheers
      const left = stay ? 0 : Math.min(course.finishS + 6, endB - 0.8) - st.s, v = Math.min(F.run, Math.max(0, left) * 3), a = course.at(Math.min(st.s + 3, course.length), 0), h = Math.atan2(a.x - st.x, -(a.z - st.z)); st.speed = left > 0.1 ? Math.max(0.8, v) : 0;
      if (st.speed) { st.h = wrap(st.h + wrap(h - st.h) * ease(8, dt)); st.x += Math.sin(st.h) * st.speed * dt; st.z -= Math.cos(st.h) * st.speed * dt; const p = course.project(st.x, st.z, st.s, 4); st.s = p.s; st.d = p.d; } st.step += st.speed * dt * 1.75;
      const g = ground(st.s, st.d, st.y + 0.3); if (st.y > g + 0.05) { st.vy -= F.gravity * dt; st.y = Math.max(g, st.y + st.vy * dt); st.air = st.y > g + 0.05; } else { st.y = g; st.vy = 0; st.air = false; }
    }
    function startFall(knock) {
      if (foot) { const k = knock && knock.x !== undefined ? knock : null; st.mouse = { x: st.x, y: st.y, z: st.z, vx: k ? k.x * 7 : runX * 0.6, vy: k ? 4.6 : st.vy * 0.5, vz: k ? k.z * 7 : runZ * 0.6, spin: 0 }; st.wheel = { ...st.mouse, y: st.y - 60 }; st.falls++; st.air = true; setPhase('fall', T.tFall); emit('fall'); return; }
      const road = course.at(st.s), off = st.h - road.h, overSide = Math.abs(st.d) > road.halfW, side = st.d < 0 ? -1 : 1;
      let along = st.speed * Math.cos(off) * 0.5, across = st.speed * Math.sin(off) * 0.5;
      if (overSide) across = side * Math.max(1.8, across * side); // clear of the road's edge
      else { // into a gap: do not sail through the far side
        let room = 2; for (const l of ledges) if (l.up > 0 && l.low === null && l.s > st.s) { room = l.s - st.s - 0.9; break; }
        along = clamp(along, -1, Math.max(0, room) / 0.7);
      }
      const c = Math.cos(road.h), n = Math.sin(road.h); let vx = n * along + c * across, vz = -c * along + n * across;
      if (knock && knock.x !== undefined) { vx = knock.x * 7 + vx * 0.3; vz = knock.z * 7 + vz * 0.3; }
      st.mouse = { x: st.x, y: st.y + 2 * R, z: st.z, vx: vx * 0.8, vy: 4.6, vz: vz * 0.8, spin: 0 };
      st.wheel = { x: st.x, y: st.y + R, z: st.z, vx: vx * 1.35 + c * side * 0.6, vy: Math.min(st.vy, -1), vz: vz * 1.35 + n * side * 0.6, spin: 0 };
      st.charging = false; st.charge = 0; st.tip = 0; st.falls++;
      setPhase('fall', T.tFall); emit('fall');
    }
    function falling(dt) {
      for (const [b, g, spin] of [[st.mouse, 15, 5], [st.wheel, 20, 4]]) {
        b.vy -= g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.spin += spin * dt;
        if (floor && b.vy < 0) { const r = b === st.mouse ? 0.7 : R, f = floor(b.x, b.z, b.y + 1.5) + r; if (b.y < f) { if (b.vy < -6) emit('thud', { impact: -b.vy, x: b.x, y: f - r, z: b.z }); b.y = f; b.vy = b.vy < -3 ? -b.vy * 0.36 : 0; b.vx *= 0.7; b.vz *= 0.7; } }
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
      let s = respawnSpot(); const after = haz ? Math.max(-1, ...haz.things.map((h) => h.chaser?.() ?? -1)) : -1;
      const gap = sim.lost ? 5.5 : 9; if (after >= 0 && s < after + gap) { // whatever chases him has stopped here: he comes back in front of it, on road from which he can carry on
        s = after + gap; for (; s < course.finishS - 4; s += 0.5) { const q = course.span(s); if (q && s > q[0] + 1.2 && (q[1] - s > (sim.lost ? 1.4 : 7) || q[1] >= course.length - 1)) break; } s = standAt(Math.min(s, course.finishS - 4));
      }
      const p = course.at(s);
      place(s, 0); st.y = p.y; st.h = wrap(p.h); st.speed = 0; st.vy = 0; st.lean = 0; st.crouch = 0; st.air = false; st.airT = 0; st.landT = 10;
      st.tip = 0; st.charge = 0; st.charging = false; st.invuln = foot ? 2.2 : T.invuln; runX = runZ = jumpWish = 0; knock.x = knock.z = 0; safeS = s; jumped = wobbled = nudged = false; climbV = 0;
      if (sim.lost) { st.invuln = 0; if (course.sad) Object.assign(st, course.sad); setPhase('lost'); return; } // the race is lost: he only sits there, with whatever caught him behind him
      setPhase(foot ? 'walk' : 'ride'); emit('respawn');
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
      if (haz) haz.step(dt, sim);
      if (st.phase !== 'finish' && !sim.lost) st.time += dt;
      st.landT += dt;
      if (st.invuln > 0) { // protection never runs out over thin air
        const left = st.invuln - dt, floating = st.phase === 'rescue' || (st.phase === 'ride' && st.air && !Number.isFinite(ground(st.s, st.d, st.y)));
        st.invuln = left > 0 ? left : floating ? 0.001 : 0;
      }
      switch (st.phase) {
        case 'ride': ride(dt); break;
        case 'walk': walk(dt); break;
        case 'tip': case 'dizzy': case 'lift': case 'mount': toppled(dt); if (haz && st.invuln <= 0 && st.phase !== 'ride') { const k = haz.fatal({ x: st.x, y: st.y, z: st.z }, st.s, st); if (k) { emit('hit', { x: st.x, y: st.y, z: st.z }); if (course.map.oneLife) { sim.lost = sim.lost || {}; emit('caught'); } startFall(k); } } break; // lying on the road he can be caught too
        case 'fall': falling(dt); break;
        case 'rescue': rescuing(dt); break;
        case 'finish': if (course.party && foot) { runX = runZ = 0; walkOut(dt, true); } else if (course.party) { st.speed *= 1 - ease(2.2, dt); st.lean *= 1 - ease(6, dt); move(dt, true, true); } else (foot ? walkOut : finishRoll)(dt); break;
      }
      st.crouch += ((st.charging ? 1 : 0) - st.crouch) * ease(st.charging ? 9 : 12, dt);
      st.progress = clamp((st.s - course.startS) / (course.finishS - course.startS), 0, 1);
      if (st.phase !== 'fall') { // keep the loose pieces with him until they are needed
        Object.assign(st.mouse, { x: st.x, y: st.y + (foot ? 0 : 2 * R), z: st.z, vx: 0, vy: 0, vz: 0, spin: 0 });
        Object.assign(st.wheel, { x: st.x, y: st.y + R, z: st.z, vx: 0, vy: 0, vz: 0, spin: 0 });
      }
    }
    return sim;
  };

  // ---------- autopilot: a tidy player for tests. Call before every sim.step; it writes sim.input. ----------
  // It follows the middle of the road, eases off for tight bends, and for each step up or gap picks the smallest
  // charge that clears it, starting to charge so that it lets go just before the edge.
  MC.autopilot = function (sim) {
    const own = sim.course.map.bot, base = () => MC.autopilot0(sim); if (own) return own(sim, base); base(); if (sim.haz) MC.lookout(sim);
  };
  // Would he be hit if he rolled on like this? dTo: where he steers to, pace: speed he aims for.
  MC.lookout = function (sim) {
    const { st, course, haz, input } = sim, ap = sim.pilot; if (st.phase !== 'ride') return; const v0 = Math.max(0, st.speed);
    const risk = (dTo, pace, T0 = 2.1) => { let s = st.s, d = st.d, v = v0; for (let t = 0.05; t < T0; t += 0.07) { v += Math.max(-13 * 0.07, Math.min(6 * 0.07, pace - v)); s += v * 0.07; d += Math.max(-2.6 * 0.07, Math.min(2.6 * 0.07, dTo - d)); if (s > course.length - 1) return 0; const p = course.at(s, d), y = course.isSolid(s) ? p.y : st.y; if (haz.wall(s, d, y, haz.t + t) || haz.hits({ x: p.x, y: Math.max(y, st.air ? st.y + st.vy * t - 10 * t * t : y), z: p.z }, s, haz.t + t, null)) return T0 - t; } return 0; };
    const W = course.halfW(st.s) - 1.05, spots = [ap.dTo || 0, 0, W * 0.55, -W * 0.55, W, -W]; let best = null;
    if (st.air) return;
    for (const pace of [12, 6, 3]) { for (const d of spots) { const r = risk(d, pace); if (r === 0) { best = { d, pace }; break; } if (!best || r < best.r - 0.1) best = { d, pace, r }; } if (best.r === undefined) break; }
    if (best.r !== undefined) { const r = risk(st.d, 0); if (r < best.r) best = { d: st.d, pace: 0 }; }
    ap.dTo = best.d; const look = 3 + v0 * 0.4, aim = course.at(Math.min(st.s + look, course.length), best.d), err = wrap(Math.atan2(aim.x - st.x, -(aim.z - st.z)) - st.h); input.lean = clamp((err * 2 * Math.max(v0, 2)) / look / T.yawMax * 1.25, -0.78, 0.78);
    if (v0 > best.pace + 0.4) { if (!input.up) { input.hold = v0 > best.pace + 2; input.back = v0 > best.pace + 2 ? 0.6 : 0; if (best.pace === 0 && v0 > 0.5) { input.hold = true; input.back = 1; } } } else { input.back = 0; if (best.pace === 0) input.hold = input.up = false; }
  };
  // For a level's own bot: roll towards road position s, sideways d, no faster than pace; stop: come to rest there. Returns true once there.
  MC.steer = function (sim, s, d = 0, pace = 8, stop = false) {
    if (sim.course.map.foot) { // on foot: point the stick there
      const { st, course, input } = sim, left = s - st.s, h = course.at(st.s).h, look = clamp(left, 1.2, 4), a = course.at(clamp(st.s + look, 0, course.length), st.d + (d - st.d) * Math.min(1, 2.5 / Math.max(1, Math.abs(d - st.d)))), w = wrap(Math.atan2(a.x - st.x, -(a.z - st.z)) - h), v = clamp((stop ? Math.min(pace, Math.max(0, left) * 5) : pace) / 8, 0, 1), go = pace <= 0 || (stop && left < 0.15) ? 0 : v;
      input.cam = h; input.mx = Math.sin(w) * go; input.my = Math.cos(w) * go; return left < 0.4;
    }
    const { st, course, input } = sim, left = s - st.s; input.hold = input.up = false; input.lean = 0; input.back = 0; if (st.phase !== 'ride') return false;
    const look = clamp(left, 2.5, 3 + st.speed * 0.4), aim = course.at(clamp(st.s + look, 0, course.length), st.d + (d - st.d) * Math.min(1, look / Math.max(2.5, left))), err = wrap(Math.atan2(aim.x - st.x, -(aim.z - st.z)) - st.h); input.lean = clamp((err * 2 * Math.max(st.speed, 2)) / look / T.yawMax * 1.25, -0.78, 0.78);
    const v = stop ? Math.min(pace, Math.sqrt(Math.max(0, left - 0.15) * 7)) : pace; if (st.speed > v + 0.5) { input.hold = true; input.back = 0.8; } else input.hold = st.speed < v && (!stop || left > 0.25); return left < 0.4 && (!stop || Math.abs(st.speed) < 0.6);
  };
  MC.autopilot0 = function (sim) {
    const { st, course, ledges, input } = sim, dt = 1 / 120, ap = (sim.pilot = sim.pilot || { want: 0, lift: 0 });
    input.hold = false; input.up = false; input.lean = 0; input.back = 0;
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
      return { x, u: Math.max(u, v + T.push * power * clamp(v / T.vmax, 0, 1), T.jumpForward) };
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
