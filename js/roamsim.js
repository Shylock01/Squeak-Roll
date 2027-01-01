// roamsim.js: riding anywhere. The rules and physics of Free Roam. Pure logic, so it also runs in Node.
//
//   sim = MC.createRoamSim(roam); sim.go(); then as with sim.js: write sim.input, call sim.step(1/120), drain sim.events.
//
// On the ground he is a point p on some surface with normal N. His velocity lies in that surface: `speed` along the
// heading and `slip` sideways. In the air speed and slip are horizontal and vy is vertical. Walls are felt by four
// balls (front and back of the wheel, his tummy, his head) placed along `up`, which is N smoothed over 0.08 s.
(function () {
  const MC = globalThis.MC, R = MC.WHEEL_R || 0.85, T = MC.TUNE;
  const Q = (MC.ROAMTUNE = {
    slope: 0.57,            // share of gravity that acts along a slope
    climbHelp: 2.4,         // extra push at low speed on a steep but climbable slope, m/s^2
    climbTop: 0.6,          // sine of the steepest slope with full push (37 degrees); it fades above
    coastSlope: 0.4,        // share of the coasting drag left on a real slope, so that momentum carries him up ramps
    over: 13, overA: 0.3, overB: 0.06, fast: 20, top: 25, // drag above `over`; firm above `fast`; never above `top`
    grip: 8,                // sideways slip dies away at this rate, 1/s
    fallLine: 0.3,          // how readily the heading swings downhill on a cross slope
    pivot: 1.6,             // rad/s, turning on the spot while holding
    step: 0.36,             // height rolled or popped onto
    stick: 2.2,             // m/s away from the surface that he can still follow over a crest
    hopFrom: 6,             // above this speed he flies off small steps instead of rolling down them
    side: 0.2,              // support this far to the side still counts
    fallMax: 45,            // fastest fall
    jumpUp: 14,             // fastest take-off when a jump and a ramp add up
    hard: 32,               // landing harder than this makes him dizzy
    far: 14,                // and so does falling further than this
    bounce: 21, bounceUp: 24.5,
    ballR: 0.48, ballA: 0.3, midY: 1.7, midR: 0.42, headY: 2.56, headLow: 1.96, headR: 0.42,
    crumbR: 1.5, stuckT: 2.5, stuckD: 0.3, invuln: 2, sub: 0.15,
  });
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t, ease = (rate, dt) => 1 - Math.exp(-rate * dt);
  const wrap = (a) => { a = (a + Math.PI) % (Math.PI * 2); return (a < 0 ? a + Math.PI * 2 : a) - Math.PI; };
  const finite = (v) => (Number.isFinite(v) ? v : 0), STEEP = 0.26;

  MC.createRoamSim = function (roam) {
    const col = roam.collider, spawn = roam.spawn, crumbs = roam.crumbs || [], drafts = roam.updrafts || [], killY = Number.isFinite(roam.killY) ? roam.killY : -60;
    const events = [], collected = new Set();
    const st = {
      phase: 'ready', phaseT: 0, phaseLen: 0, x: 0, y: 0, z: 0, h: 0, speed: 0, vy: 0, roll: 0, lean: 0, crouch: 0, charge: 0, charging: false,
      air: false, airT: 0, landT: 10, tip: 0, tipDir: 1, invuln: 0, s: 0, d: 0, time: 0, falls: 0, progress: 0, nx: 0, ny: 1, nz: 0, got: 0,
      mouse: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, spin: 0 }, wheel: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, spin: 0 },
    };
    const sim = { input: { hold: false, lean: 0, up: false, mx: 0, my: 0, cam: 0 }, st, events, collected, roam, step, go, reset, dbg: { walls: 0, pops: 0, reverts: 0 } };
    const emit = (type, more) => events.push(Object.assign({ type }, more));
    const setPhase = (p, len = 0) => { st.phase = p; st.phaseT = 0; st.phaseLen = len; };

    // ---------- private state ----------
    let px = 0, pz = 0, Y = 0;               // true contact point; st.y = Y + off
    let off = 0, lift = 0;                    // drawing offset that turns steps into smooth lifts; lift is where it is heading
    let Nx = 0, Ny = 1, Nz = 0;               // surface under him
    let tx = 0, ty = 0, tz = -1, rx = 1, ry = 0, rz = 0; // unit vectors along the surface: forward and to the right
    let slip = 0, spin = 0, loose = 0;        // sideways speed; wheel's own rolling speed; how much a crest is throwing him off
    let blockT = 0, blockH = 0, backT = 0, backs = 0, wideX = 0, wideZ = 0, wideT = 0, wideSeen = false; // getting out of tight places
    const leap = MC.leap(); let jumped = false, wobbled = false, wallT = 9, duck = false, inDraft = false, bounceT = 9, wallFor = 0;
    let onKind = 'default';

    // ---------- small queries ----------
    const g0 = { y: 0, nx: 0, ny: 1, nz: 0, kind: 'default' }, g1 = { y: 0, nx: 0, ny: 1, nz: 0, kind: 'default' };
    function find(out, x, z, top, depth) { const g = col.ground(x, z, top, depth); if (!g) return false; out.y = g.y; out.nx = g.nx; out.ny = g.ny; out.nz = g.nz; out.kind = g.kind; return true; }
    // Is this slanted facet part of a real slope, or only the rounded edge of something small?
    function sustained(x, z, g) {
      const l = Math.hypot(g.nx, g.nz); if (l < 0.02) return true; const ux = g.nx / l, uz = g.nz / l, rise = (0.5 * l) / g.ny, tol = 0.12 + rise * 0.45;
      let a = col.ground(x - ux * 0.5, z - uz * 0.5, g.y + rise + tol, 2 * tol); if (a && a.nx * g.nx + a.ny * g.ny + a.nz * g.nz > 0.75) return true;
      a = col.ground(x + ux * 0.5, z + uz * 0.5, g.y - rise + tol, 2 * tol); return !!a && a.nx * g.nx + a.ny * g.ny + a.nz * g.nz > 0.75;
    }

    // forward and right along the surface, from the heading
    function frame() {
      const s = Math.sin(st.h), c = Math.cos(st.h); tx = s; tz = -c; ty = -(Nx * s - Nz * c) / Ny; const l = 1 / Math.sqrt(1 + ty * ty); tx *= l; ty *= l; tz *= l;
      rx = ty * Nz - tz * Ny; ry = tz * Nx - tx * Nz; rz = tx * Ny - ty * Nx; // t x N
    }
    // roll over onto a facet with another normal: turns the frame about the crease, so he keeps a straight line on the unrolled surface
    function tilt(nx, ny, nz) {
      const k = (tx * nx + ty * ny + tz * nz) / (1 + clamp(Nx * nx + Ny * ny + Nz * nz, -0.9, 1)), ax = tx - k * (Nx + nx), az = tz - k * (Nz + nz);
      if (ax * ax + az * az > 1e-4) st.h = Math.atan2(ax, -az); Nx = nx; Ny = ny; Nz = nz; frame();
    }

    // ---------- walls ----------
    // contact chosen by near(): the push direction (hx,hy,hz) and how far
    let mx = 0, my = 0, mz = 0; // middle of the wheel: the part of him that is certainly on the right side of every wall
    // did the line from there to the ball go through triangle i?
    function through(i) {
      const t = col.t, n = col.nrm, o = i * 9, a = n[i * 3], b = n[i * 3 + 1], c = n[i * 3 + 2], p = (mx - t[o]) * a + (my - t[o + 1]) * b + (mz - t[o + 2]) * c, q = (cx - t[o]) * a + (cy - t[o + 1]) * b + (cz - t[o + 2]) * c;
      if (p * q >= 0 || Math.abs(p) < 1e-4) return false; const f = p / (p - q), x = mx + (cx - mx) * f, y = my + (cy - my) * f, z = mz + (cz - mz) * f;
      for (let e = 0; e < 3; e++) {
        const u = o + e * 3, v = o + ((e + 1) % 3) * 3, ex = t[v] - t[u], ey = t[v + 1] - t[u + 1], ez = t[v + 2] - t[u + 2], fx = x - t[u], fy = y - t[u + 1], fz = z - t[u + 2];
        if ((ey * fz - ez * fy) * a + (ez * fx - ex * fz) * b + (ex * fy - ey * fx) * c < -1e-6) return false;
      }
      return true;
    }
    let cx = 0, cy = 0, cz = 0, cr = 0, push = 0, hx = 0, hy = 0, hz = 0, isHead = false, soft = false, roof = false;
    function onHit(dx, dy, dz, dist, ny, i) {
      let ex, ey, ez, sf = false, rf = false; const steep = ny < STEEP;
      if (steep && through(i)) { const l = Math.hypot(dx, dz) || 1, s = (dist + cr) * Math.min(1, l * 2); if (s > push) { push = s; hx = -dx / l; hy = 0; hz = -dz / l; soft = roof = false; } return; }
      if (!st.air) {
        const up = dx * Nx + dy * Ny + dz * Nz;
        if (steep) { if (Ny < 0.7 && up > 0.64) return; }
        else if (dy > 0) { if (kindOf(col.kind[i]) === 'bounce' || dy >= 0.64 || dy >= Ny - 0.02 || up > 0.64) return; }
        else if (up < -0.8) { if (isHead) duck = true; return; }
        ex = dx - Nx * up; ey = dy - Ny * up; ez = dz - Nz * up; // stay on the surface he is on
        let l = Math.sqrt(ex * ex + ey * ey + ez * ez);
        if (l < 0.05) { // straight above an edge: use the face itself
          const n = col.nrm, t = col.t, o = i * 9; ex = n[i * 3]; ey = n[i * 3 + 1]; ez = n[i * 3 + 2]; if ((px - t[o]) * ex + (Y + 0.4 - t[o + 1]) * ey + (pz - t[o + 2]) * ez < 0) { ex = -ex; ey = -ey; ez = -ez; }
          const u = ex * Nx + ey * Ny + ez * Nz; ex -= Nx * u; ey -= Ny * u; ez -= Nz * u; l = Math.sqrt(ex * ex + ey * ey + ez * ez); if (l < 0.05) return;
        }
        ex /= l; ey /= l; ez /= l;
      } else if (dy < -0.5) { ex = dx; ey = dy; ez = dz; rf = true; }
      else {
        if (!steep && dy > 0) return; // he will land on it
        const l = Math.hypot(dx, dz); if (l < 0.05) return; ex = dx / l; ey = 0; ez = dz / l; sf = dy > 0.5;
      }
      const we = (dx * ex + dy * ey + dz * ez) * dist, s = -we + Math.sqrt(Math.max(0, we * we + cr * cr - dist * dist));
      if (s > push) { push = s; hx = ex; hy = ey; hz = ez; soft = sf; roof = rf; }
    }
    let touched = false, wx = 0, wy = 0, wz = 0; // strongest wall this substep
    function walls(give) {
      touched = false; let most = 0, room = 0.25; const headY = lerp(Q.headY, Q.headLow, st.crouch), fx = Math.sin(st.h) * Q.ballA, fz = -Math.cos(st.h) * Q.ballA, ux = st.nx, uy = st.ny, uz = st.nz;
      const fy = st.air ? 0 : ty * Q.ballA, flat = st.air ? 1 : Math.sqrt(1 - ty * ty);
      for (let it = 0; it < 4; it++) {
        let any = false;
        for (let b = 0; b < 4; b++) {
          mx = px + ux * R; my = Y + uy * R; mz = pz + uz * R; isHead = b === 3; if (b < 2) { const q = b ? -1 : 1; cx = px + ux * R + fx * q * flat; cy = Y + uy * R + fy * q + (st.air ? 0 : lift); cz = pz + uz * R + fz * q * flat; cr = Q.ballR; }
          else { const k = b === 2 ? Math.min(Q.midY, headY - 0.3) : headY; cx = px + ux * k; cy = Y + uy * k; cz = pz + uz * k; cr = b === 2 ? Q.midR : Q.headR; }
          push = 0; col.near(cx, cy, cz, cr, onHit); if (push < 1e-4) continue;
          any = true; const s = Math.min(push, soft ? give : 0.3, room); room -= s; px += hx * s; Y += hy * s; pz += hz * s;
          if (roof) { if (st.vy > 0) st.vy = 0; if (hx * hx + hz * hz < 0.1) continue; }
          if (!soft && s >= most) { most = s; wx = hx; wy = hy; wz = hz; touched = true; }
          if (st.phase === 'ride' && !soft) noteWall(hx, hz);
        }
        if (!any || room < 1e-3) break;
      }
    }

    // what a wall does to his speed. e = direction away from the wall
    function wallHit(ex, ey, ez, h) {
      sim.dbg.walls++;
      const vx = st.air ? Math.sin(st.h) * st.speed + Math.cos(st.h) * slip : tx * st.speed + rx * slip, vy = st.air ? 0 : ty * st.speed + ry * slip, vz = st.air ? -Math.cos(st.h) * st.speed + Math.sin(st.h) * slip : tz * st.speed + rz * slip;
      const v = Math.sqrt(vx * vx + vy * vy + vz * vz), hit = -(vx * ex + vy * ey + vz * ez); if (hit <= 1e-3 || v < 1e-3) return;
      const q = hit / v; // 1 = head-on
      if (q < 0.8) { // glancing: he is turned along the wall and keeps rolling
        const ax = vx + ex * hit, az = vz + ez * hit, back = st.speed < 0 ? -1 : 1;
        if (ax * ax + az * az > 1e-6) { const d = wrap(Math.atan2(ax * back, -az * back) - st.h); const w = Math.min(7, v * 1.1) * h; st.h = wrap(st.h + clamp(d * 14 * h, -w, w)); } // a slow rider turns as he likes
        st.speed *= 1 - Math.min(1, q * q * 5 * h); slip *= 1 - Math.min(1, 10 * h);
        if (hit > 4 && wallT > 0.5) { emit('bump', { impact: hit * 0.6 }); } wallT = 0;
        return;
      }
      if (st.air) { // flying against a face: he keeps his speed for a moment, so he goes on once he is high enough
        if (st.vy < -1 || st.airT > 1.2) { st.speed *= 1 - ease(7, h); slip *= 1 - ease(7, h); }
        if (hit > 4 && wallT > 0.5) emit('bump', { impact: hit * 0.7 }); wallT = 0; return;
      }
      slip *= 0.5;
      if (hit > 1.5) { st.speed = -Math.sign(st.speed || 1) * Math.min(2.2, 0.35 + hit * 0.16); if (wallT > 0.5) emit('bump', { impact: hit }); }
      else st.speed *= 1 - Math.min(1, q);
      wallT = 0;
    }

    // ---------- moving ----------
    function depart(vx, vy, vz, hop) { // leaves the ground with this velocity
      const s = Math.sin(st.h), c = Math.cos(st.h); spin = st.speed; st.air = true; st.airT = 0; jumped = false; loose = 0;
      st.speed = vx * s - vz * c; slip = vx * c + vz * s; st.vy = clamp(vy, -Q.fallMax, Q.top);
      if (hop) { st.vy = Math.max(st.vy, 0.8); if (Math.abs(st.speed) < 2 && Math.abs(st.speed) > 0.3 && Math.abs(slip) < 0.5) st.speed = st.speed < 0 ? -2 : 2; } // a cute little hop down
      if (Ny < 0.75 && ty > 0.4 && st.speed > 0 && st.speed < 1.8) st.speed = 1.8; // over the lip of a quarter pipe: on to the deck
    }
    // no floor under him but a wall at his side: there is a crack between the two, so keep him on the floor side of it
    function besideWall(top, depth) {
      for (let k = 0.1; k < 0.45; k += 0.1) if (find(g0, px + wx * k, pz + wz * k, top, depth) && g0.ny > 0.7) { px += wx * k; pz += wz * k; return true; }
      return false;
    }
    // a crack narrower than the wheel: ground on both sides at about the same height
    function bridged(top, depth) {
      const s = Math.sin(st.h), c = Math.cos(st.h);
      for (let k = 0; k < 2; k++) {
        const ax = k ? c * 0.35 : s * 0.45, az = k ? s * 0.35 : -c * 0.45; if (!find(g0, px + ax, pz + az, top, depth) || g0.ny < 0.7) continue; const y = g0.y;
        if (find(g0, px - ax, pz - az, top, depth) && g0.ny > 0.7) { g0.y = (y + g0.y) / 2; return true; }
      }
      return false;
    }
    // the same surface carries on a little way over there: his wheel still has a grip on its rim
    function rim(dx, dz) { const d = -(Nx * dx + Nz * dz) / Ny; if (!find(g0, px + dx, pz + dz, Y + d + 0.1, 0.25) || g0.ny < 0.7) return false; g0.y -= d; return true; }
    // coming down past the edge of a floor that is only just out of reach
    function catches(dx, dz, oy) {
      if (!find(g0, px + dx, pz + dz, oy + 0.25, oy - Y + 0.5) || g0.ny < 0.7) return false;
      const y = g0.y + (g0.nx * dx + g0.nz * dz) / g0.ny; if (oy < y - 0.05 || Y > y) return false; g0.y = y; return true;
    }
    function groundMove(h, quiet) {
      const vx = tx * st.speed + rx * slip, vy = ty * st.speed + ry * slip, vz = tz * st.speed + rz * slip, ox = px, oy = Y, oz = pz;
      px += vx * h; Y += vy * h; pz += vz * h; walls(0.05);
      if (touched) {
        wallHit(wx, wy, wz, h);
        const u = R, len = Math.sqrt((px - ox) ** 2 + (Y - oy) ** 2 + (pz - oz) ** 2);
        if (len > 1e-5 && col.ray(ox + st.nx * u, oy + st.ny * u, oz + st.nz * u, (px - ox) / len, (Y - oy) / len, (pz - oz) / len, len) < Infinity) { px = ox; Y = oy; pz = oz; st.speed *= 0.5; slip = 0; sim.dbg.reverts++; }
      }
      const v = Math.sqrt(vx * vx + vy * vy + vz * vz);
      if (!find(g0, px, pz, Y + Q.step, Q.step + 0.36 / Ny) && !(touched && besideWall(Y + Q.step, Q.step + 0.36))) {
        const cs = Math.cos(st.h), sn = Math.sin(st.h), a = col.ground(px, pz, Y + 1.2, 1.2);
        if (a && a.y > Y) { // something at the height of his wheel that is too high to roll onto
          let ex = a.nx, ez = a.nz, l = Math.hypot(ex, ez); if (l < 0.1) { ex = ox - px; ez = oz - pz; l = Math.hypot(ex, ez) || 1; } px = ox; Y = oy; pz = oz; wallHit(ex / l, 0, ez / l, h); return;
        }
        if (!bridged(Y + 0.15, 0.3) && !rim(cs * Q.side, sn * Q.side) && !rim(-cs * Q.side, -sn * Q.side) && !rim(-sn * Q.side, cs * Q.side) && !rim(sn * Q.side, -cs * Q.side)) {
          if (quiet) { px = ox; Y = oy; pz = oz; st.speed = slip = 0; return; } // toppled riders stay on their ledge
          depart(vx, vy, vz, Ny > 0.9 && col.ground(px, pz, Y, 1.2) !== null); return;
        }
        g0.nx = Nx; g0.ny = Ny; g0.nz = Nz; // over a crack, or hanging on by the rim
      }
      onKind = g0.kind;
      const diff = g0.y - Y, dot = Nx * g0.nx + Ny * g0.ny + Nz * g0.nz, away = vx * g0.nx + vy * g0.ny + vz * g0.nz;
      if (-diff > (v < Q.hopFrom ? 0.36 : 0.12) / Ny) { if (quiet) { px = ox; Y = oy; pz = oz; st.speed = slip = 0; return; } depart(vx, vy, vz, true); return; }
      let take = true;
      if (dot < 0.9995) {
        if (dot < 0.866 && !sustained(px, pz, g0)) take = false; // a pencil or a rounded rim: roll over it without tipping
        else if (away > 0) { // the surface bends away: a crest
          loose += away; if (loose > Q.stick && !quiet) { depart(vx, vy, vz, false); return; }
        } else if (dot < 0.64 && g0.ny < Ny && kindOf(onKind) !== 'bounce') { // too steep to roll up from here: that is a wall
          let ex = g0.nx - Nx * dot, ey = g0.ny - Ny * dot, ez = g0.nz - Nz * dot; const l = 1 / Math.sqrt(ex * ex + ey * ey + ez * ez); px = ox; Y = oy; pz = oz; wallHit(ex * l, ey * l, ez * l, h); return;
        } else if (dot < 0.94) { const k = Math.cos(Math.acos(dot) - 0.35); st.speed *= k; slip *= k; }
      }
      if (Math.abs(diff) > 0.02 + v * h * 0.6) off = clamp(off - diff, -0.5, 0.5); // a step: the drawing catches up smoothly
      Y = g0.y; if (take && dot < 0.99999) tilt(g0.nx, g0.ny, g0.nz);
      loose = Math.max(0, loose - T.gravity * Ny * h);
      if (kindOf(onKind) === 'bounce' && !quiet) bounce(0);
    }
    const kindOf = (k) => (typeof k === 'string' ? k : k ? k.type : '');

    function airMove(h, quiet) {
      const s = Math.sin(st.h), c = Math.cos(st.h), ox = px, oy = Y, oz = pz;
      if (!inDraft) st.vy = Math.max(st.vy - T.gravity * h, -Q.fallMax);
      const vx = s * st.speed + c * slip, vz = -c * st.speed + s * slip; px += vx * h; pz += vz * h; Y += st.vy * h; walls(0.05 + Math.hypot(vx, vz) * h);
      if (touched) {
        wallHit(wx, 0, wz, h);
        const dx = px - ox, dy = Y - oy, dz = pz - oz, len = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (len > 1e-5 && col.ray(ox + st.nx * R, oy + st.ny * R, oz + st.nz * R, dx / len, dy / len, dz / len, len) < Infinity) { px = ox; pz = oz; st.speed *= 0.5; slip = 0; sim.dbg.reverts++; }
      }
      const top = Math.max(oy, Y) + Q.step;
      if (!find(g0, px, pz, top, top - Y) && !(touched && besideWall(top, top - Y))) {
        if (touched) { const a = col.ground(px, pz, Y + 1.2, 1.2 - Q.step); if (a) { px = ox; pz = oz; } }
        const q = Q.side; // or his wheel just catches a crack or a narrow edge
        if (st.vy > 0 || col.ground(px, pz, oy, 1.2) || !(bridged(oy + 0.05, oy + 0.05 - Y) || catches(c * q, s * q, oy) || catches(-c * q, -s * q, oy) || catches(s * q, -c * q, oy) || catches(-s * q, c * q, oy))) return;
      }
      const vy = st.vy, away = vx * g0.nx + vy * g0.ny + vz * g0.nz;
      if (away > 0.3 && g0.ny < 0.97) { Y = g0.y; return; }
      if (oy < g0.y - 0.05 - Math.hypot(px - ox, pz - oz) * 1.2 && g0.ny > 0.8) { // his wheel is just under a ledge: up he pops
        const y = Math.min(g0.y, Y + Math.max(5 - vy, 2) * h); off = clamp(off - Math.max(0, y - Y) * 0.3, -0.3, 0.3); Y = y; if (vy < 0) st.vy = 0; if (Y < g0.y) return;
      } else if (vy > 0 && away > 0) { Y = g0.y; return; }
      if (g0.ny < 0.87 && !sustained(px, pz, g0)) { g0.nx = 0; g0.ny = 1; g0.nz = 0; }
      land(vx, st.vy, vz, quiet);
    }
    function land(vx, vy, vz, quiet) {
      const vn = vx * g0.nx + vy * g0.ny + vz * g0.nz, impact = Math.max(0, -vn), flew = st.airT; Y = g0.y; onKind = g0.kind;
      if (kindOf(onKind) === 'bounce' && !quiet) { bounce(impact); return; }
      vx -= vn * g0.nx; vy -= vn * g0.ny; vz -= vn * g0.nz; Nx = g0.nx; Ny = g0.ny; Nz = g0.nz; frame();
      st.speed = clamp(vx * tx + vy * ty + vz * tz, -Q.fast, Q.fast); slip = clamp(vx * rx + vy * ry + vz * rz, -9, 9);
      const far = peak - Y > Q.far; peak = Y; cap = 1e9; doom = false;
      st.air = false; st.vy = 0; st.airT = 0; jumped = false; loose = 0; st.landT = 0; if (flew > 0.07) emit('land', { impact });
      if ((far ? Ny > 0.6 : impact > Q.hard && Ny > 0.85) && st.invuln <= 0 && st.phase === 'ride') { if (Math.abs(st.lean) > 0.05) st.tipDir = st.lean < 0 ? -1 : 1; topple(); }
    }
    // How far has he come down? A bounce or a rising wind is meant to carry him, so its height does not count.
    let peak = 0, cap = 1e9, doom = false, look = 0, under = 0, thrown = false; st.flail = 0; st.tumble = 0;
    function fallen(dt) {
      if (!st.air || hopT || st.phase === 'climb') { peak = Y; cap = 1e9; doom = thrown = false; }
      else {
        if (inDraft && st.phase !== 'walk') { peak = Y - 8; cap = peak; } else peak = Math.max(peak, Math.min(Y, cap));
        if (st.vy > -3 && !thrown) doom = false; else if (++look % 6 === 0) { const g = col.ground(px, pz, Y + 0.3, 200); doom = !!g && peak - g.y > Q.far && kindOf(g.kind) !== 'bounce'; under = g ? g.y : Y; }
      }
      if (st.phase === 'ride' && doom && peak - Y > 1.5 && Y - under > 5) split();
      st.tumble = doom ? clamp((peak - Y) / Math.max(1, peak - under), 0, 1) : 0; // how much of the fall is behind him
      st.flail = doom && (thrown || peak - Y > 1.5) ? Math.min(1, st.flail + dt * 6) : Math.max(0, st.flail - dt * 7);
    }
    function bounce(impact) {
      peak = Y; cap = Y + 3;
      const inp = sim.input, big = (inp.hold && inp.up) || st.charge > 0.3, power = big ? Q.bounceUp : Q.bounce;
      if (!st.air) { const vx = tx * st.speed + rx * slip, vz = tz * st.speed + rz * slip; depart(vx, 0, vz, false); }
      const s = Math.sin(st.h), c = Math.cos(st.h), ax = g0.nx * 4, az = g0.nz * 4; st.speed += ax * s - az * c; slip += ax * c + az * s;
      st.vy = power; st.airT = 0; jumped = true; st.charge = 0; st.charging = false; st.landT = 0; Y = g0.y + 0.01; bounceT = 0; emit('bounce', { power: power / Q.bounceUp, impact });
    }
    function jump() {
      const power = st.charge, go = leap.go(st, power), up = st.air ? 0 : Math.max(0, ty * st.speed + ry * slip) * 0.7, nx = Nx, ny = Ny, nz = Nz;
      if (!st.air) depart(tx * st.speed + rx * slip, 0, tz * st.speed + rz * slip, false);
      if (ny < 0.8) { const s = Math.sin(st.h), c = Math.cos(st.h); st.speed += (nx * s - nz * c) * 3; slip += (nx * c + nz * s) * 3; } // off a steep wall he pushes away from it
      else st.speed = Math.max(st.speed, T.jumpForward, go);
      st.vy = Math.min(Math.max(Q.jumpUp, lerp(T.jumpMin, T.jumpMax, power)), lerp(T.jumpMin, T.jumpMax, power) + up);
      st.air = true; st.airT = 0; jumped = true; st.charge = 0; st.charging = false; emit('jump', { power });
    }

    // rising air
    function updraft(dt) {
      inDraft = false;
      for (let i = 0; i < drafts.length; i++) {
        const u = drafts[i], a = u.min, b = u.max; if (px < a[0] || px > b[0] || pz < a[2] || pz > b[2] || Y < a[1] - 0.5 || Y > b[1] + 1.5) continue;
        const left = b[1] - 1 - Y + Math.sin(st.time * 2.2) * 0.35, want = (u.speed || 9) * clamp(left / 3, -0.5, 1);
        if (!st.air) { if (want < 1) continue; depart(tx * st.speed + rx * slip, 1.5, tz * st.speed + rz * slip, false); jumped = true; }
        inDraft = true; st.vy += (want - st.vy) * ease(4.5, dt); if (Math.abs(st.speed) > 6) st.speed *= 1 - ease(1.2, dt); slip *= 1 - ease(2, dt); return;
      }
    }

    // one tick of motion, cut into pieces short enough for thin walls
    function move(dt, quiet) {
      const v = Math.sqrt(st.speed * st.speed + slip * slip + (st.air ? st.vy * st.vy : 0)), n = Math.min(6, Math.max(1, Math.ceil((v * dt) / Q.sub))), h = dt / n;
      const was = st.air; duck = false; wallT += dt; bounceT += dt;
      if (drafts.length) updraft(dt); else inDraft = false;
      if (st.air) st.airT += dt;
      for (let i = 0; i < n; i++) { if (st.air) airMove(h, quiet); else { frame(); groundMove(h, quiet); } }
      if (!st.air) { spin = st.speed; if (was) frame(); } else spin *= 1 - 0.25 * dt;
      st.roll += (spin * dt) / R;
      // the round wheel starts to climb a low step before its middle gets there
      lift = 0;
      if (!st.air && Ny > 0.9 && Math.abs(st.speed) > 0.2) {
        const q = st.speed < 0 ? -1 : 1, s = Math.sin(st.h) * q, c = -Math.cos(st.h) * q;
        for (let a = 0.3; a < 0.6; a += 0.25) if (find(g1, px + s * a, pz + c * a, Y + Q.step + a * 0.4, Q.step + a * 0.4 - 0.04) && g1.ny > 0.9) { const y = g1.y - Y - (ty / Math.sqrt(1 - ty * ty)) * q * a; if (y > 0.04) lift = Math.max(lift, y - R + Math.sqrt(R * R - a * a)); }
      }
      off += (lift - off) * ease(st.air ? 9 : 20, dt); if (off < 1e-4 && off > -1e-4) off = 0;
    }

    // ---------- steering ----------
    function steer(dt, input, hold) {
      st.lean += (input * (T.leanMax / 1.25) - st.lean) * ease(1.6 / T.leanTime, dt);
      const v = Math.abs(st.speed), k = clamp(v / 3, 0, 1); let w = st.lean / T.leanMax;
      if (st.air) w *= T.yawMax * (inDraft ? 0.9 : T.yawAir * lerp(hold ? 1.3 : T.yawSlow, 1, k));
      else { w *= lerp(hold ? Q.pivot : T.yawMax * T.yawSlow, T.yawMax, k) * (st.charging ? T.yawCharge : 1); w *= clamp(Ny / Math.max(0.05, 1 - ty * ty), 0.7, 1.7); }
      st.h = wrap(st.h + w * dt);
    }

    // ---------- phases ----------
    function ride(dt) {
      const inp = sim.input, hold = !!inp.hold, back = hold ? clamp(finite(inp.back || 0), 0, 1) : 0, up = !!inp.up && hold && !back, lean = clamp(finite(inp.lean), -1.25, 1.25), canJump = !st.air || (!jumped && st.airT < T.coyote);
      leap.step(st, dt, up && canJump, hold, back);
      if (st.charging && !hold && canJump && st.charge > T.chargeMin) jump();
      else if (up && canJump) { st.charging = true; if (!st.air) st.charge = Math.min(1, st.charge + dt / T.chargeTime); }
      else { st.charging = false; st.charge = Math.max(0, st.charge - T.chargeDrain * dt); }
      steer(dt, lean, hold);

      if (st.air) {
        const creep = inDraft ? 5 : T.airCreep; if (back) st.speed = Math.max(Math.min(st.speed, -2), st.speed - 4 * dt); else if (hold && st.speed < creep) st.speed = Math.min(creep, st.speed + (inDraft ? 6 : 3) * dt); slip *= 1 - ease(0.6, dt);
      } else {
        frame(); let v = st.speed; const pull = T.gravity * Q.slope, down = -ty * pull, steepUp = Math.max(0, ty), cap = (T.vmax + leap.boost) * (st.charging ? 1 - T.chargeBrake * st.charge : 1);
        if (back) v = (v > T.backBrake * dt ? v - T.backBrake * dt : Math.min(v, 0) + (T.accel + Q.climbHelp * steepUp) * clamp((-T.backMax * back - Math.min(v, 0)) / 2, -1, 1) * dt) + down * dt;
        else if (hold) {
          if (st.charging && v > cap) v += (cap - v) * ease(T.chargeEase, dt);
          else if (v > cap) v -= 0.4 * clamp(v - cap, 0, 1) * dt;
          else {
            const help = Q.climbHelp * clamp(1 - v / 6, 0, 1) * clamp(steepUp / 0.45, 0, 1), tired = 1 - 0.75 * clamp((steepUp - Q.climbTop) / 0.18, 0, 1) * clamp((5 - v) / 3, 0, 1);
            const spot = Ny > 0.93 ? 1 - 0.85 * clamp((Math.abs(lean) - 0.55) / 0.35, 0, 1) * clamp((5 - v) / 2.5, 0, 1) : 1; // leaning hard while slow: he turns on the spot
            v += (T.accel * (1 + T.kick * clamp(1 - Math.max(0, v) / T.kickTo, 0, 1)) + help) * tired * spot * (st.charging ? 0.6 : 1) * clamp((cap - v) / T.accelEase, -1, 1) * dt;
          }
          v += down * dt;
        } else {
          const drag = (T.dragA + T.dragB * Math.abs(v)) * lerp(1, Q.coastSlope, clamp((1 - Ny) / 0.08, 0, 1));
          if (Math.abs(v) < T.stopSpeed && Math.abs(down) < T.dragA) v = 0;
          else { const w = v + (down - Math.sign(v) * drag) * dt; v = w * v < 0 && Math.abs(down) < T.dragA ? 0 : w; }
        }
        const a = Math.abs(v); if (a > Q.over + leap.boost) { const e = a - Q.over - leap.boost; v -= Math.sign(v) * (Q.overA * e + Q.overB * e * e + (a > Q.fast ? 4 * (a - Q.fast) : 0)) * dt; }
        const bend = Math.abs(st.lean) / T.leanMax; if (v > 3) v -= T.leanDrag * bend * bend * dt;
        st.speed = clamp(v, -Q.top, Q.top);
        // sideways: a slow slip down the slope, and the nose swings towards the way down
        const side = -ry * pull; still = Math.abs(side) < 2.5 && Math.abs(v) < 0.3; // on a gentle slope he can stand
        slip = (slip + (still ? 0 : side * dt)) * (1 - ease(Q.grip, dt)); if (Math.abs(slip) < 0.02 && (still || Math.abs(side) < 1)) slip = 0;
        if (Ny < 0.995 && !still) {
          const steep = ty > 0.62 && v < 1.5; let w = 0;
          if (v > -0.5) w = (Q.fallLine * side) / Math.max(2.5, v) * (hold && !steep && v < 3 ? 0.4 : 1);
          if (steep) w += 1.7 * clamp(side / 6 + 0.12 * (st.lean < -0.05 ? -1 : st.lean > 0.05 ? 1 : st.tipDir), -1, 1); // too steep to stand on: he swings round and rides down
          st.h = wrap(st.h + w * dt);
        }
        if (Math.abs(slip) > 1.5) st.h = wrap(st.h + clamp(Math.atan2(slip, Math.abs(st.speed) + 1), -1, 1) * 2.5 * dt * (st.speed < 0 ? -1 : 1)); // landed sideways: the wheel turns the way he is going
        // nose against something and no room to turn: he backs up a little, like a three-point turn
        if (hold && !up && !back && wallT < 0.1 && Math.abs(v) < 0.6 && Math.abs(lean) > 0.25) { if (blockT <= 0) blockH = st.h; blockT += dt; if (Math.abs(wrap(st.h - blockH)) > 0.6) blockT = 0; else if (blockT > 0.9) { blockT = 0; backT = 0.9; backs++; } } else if (wallT > 0.3) blockT = 0;
        if (backT > 0) { backT -= dt; if (hold && !back) st.speed += (-2.4 - st.speed) * ease(9, dt); else backT = 0; }
      }

      // toppling: only on fairly level ground, and slowly while he turns on the spot
      const a = Math.abs(lean), dir = lean < 0 ? -1 : 1;
      if (a > T.tipFrom && !st.air && st.invuln <= 0 && Ny > 0.85 && (dir === st.tipDir || st.tip <= 0)) { st.tipDir = dir; st.tip += (T.tipBase + (a - T.tipFrom) * T.tipGain) * lerp(0.25, 1, clamp((Math.abs(st.speed) - 1.5) / 5, 0, 1)) * dt; }
      else st.tip = Math.max(0, st.tip - T.tipRecover * dt);
      if (st.tip > 0.5 && !wobbled) { wobbled = true; emit('wobble'); } else if (st.tip < 0.3) wobbled = false;
      if (st.tip >= 1) { topple(); return; }

      move(dt, false); if (st.phase !== 'ride') return;
      remember(dt); unstick(dt, hold);
    }
    function topple() { st.tip = 1; st.charging = false; st.charge = 0; setPhase('tip', T.tTip); emit('tip'); }

    // Too far to fall: he comes off his wheel. He tumbles down on his own and the wheel beside him, each lands where it lands.
    function split() {
      const d = st.tipDir || 1, c = Math.cos(st.h), s = Math.sin(st.h), vx = s * st.speed + c * slip, vz = -c * st.speed + s * slip, h = Math.max(1, Y - under); thrown = true;
      st.rest = { x: px + 0.35 * d * c, y: Y, z: pz + 0.35 * d * s, h: st.h, d, roll: st.roll, cx: px, cz: pz, tilt: 0, sink: 0, fall: { t: 0, T: (Math.sqrt(4 + 46 * h) - 2) / 23, vx: vx * 0.68 - c * d * 0.7, vy: Math.max(st.vy, -2), vz: vz * 0.68 - s * d * 0.7, spin: st.speed + 5, a: 0, s: -1, hops: 0, arc: 0 } };
      Y += 2 * R; runX = vx * 0.68 + c * d * 0.9; runZ = vz * 0.68 + s * d * 0.9; st.vy = 3; st.speed = slip = spin = off = lift = 0; st.lean = st.tip = 0; st.charge = 0; st.charging = false; Nx = Nz = 0; Ny = 1; leaving = false; st.can = null; st.falls++; safeX = px; safeZ = pz; safeY = under;
      setPhase('walk'); emit('fall'); emit('foot');
    }
    let shoveX = 0, shoveZ = 0; const offWall = (dx, dy, dz, dist, ny) => { if (Math.abs(ny) > 0.7) return; const l = Math.hypot(dx, dz) || 1, p = 0.8 - dist; if (p > 0) { shoveX += (dx / l) * p; shoveZ += (dz / l) * p; } };
    function wheelFalls(dt) {
      const r = st.rest, f = r.fall, c = Math.cos(r.h), s = Math.sin(r.h); f.t += dt;
      if (f.arc) { // it had come down out of his reach: one last hop brings it over to him
        const k = (f.arc = Math.min(1, f.arc + dt / 0.6)); r.cx = lerp(f.x0, f.x1, k); r.cz = lerp(f.z0, f.z1, k); r.y = lerp(f.y0, f.y1, k) + f.up * 4 * k * (1 - k); if (k >= 1) { r.fall = null; emit('thud', { impact: 2, x: r.cx, y: r.y, z: r.cz }); }
      } else {
        const old = r.y; f.vy = Math.max(-46, f.vy - 23 * dt); r.y += f.vy * dt; r.cx += f.vx * dt; r.cz += f.vz * dt; shoveX = shoveZ = 0; col.near(r.cx, r.y + R, r.cz, 0.8, offWall); if (shoveX || shoveZ) { r.cx += shoveX; r.cz += shoveZ; f.vx *= 0.5; f.vz *= 0.5; }
        const g = col.ground(r.cx, r.cz, old + 0.45, 220);
        if (g && r.y <= g.y) {
          r.y = g.y; const hit = -f.vy; f.vx *= 0.55; f.vz *= 0.55; f.spin *= 0.4; if (f.s < 0) { f.s = 0; f.a0 = f.a; f.a1 = Math.PI / 2 + Math.PI * 2 * Math.ceil((f.a - Math.PI / 2) / (Math.PI * 2)); emit('thud', { impact: 5, x: r.cx, y: r.y, z: r.cz }); }
          if (g.ny < 0.8) { f.vx += g.nx * 40 * dt; f.vz += g.nz * 40 * dt; f.vy = 0; } else if (hit > 6 && f.hops < 2) { f.vy = Math.min(6.5, hit * 0.28); f.hops++; } else { f.vy = 0; f.vx = f.vz = 0; f.lay = true; }
        }
        if (f.s < 0) f.a = (Math.PI * 2 + 0.9) * Math.min(1, f.t / f.T); else { f.s = Math.min(1, f.s + dt * 2.4); const k = f.s * f.s * (3 - 2 * f.s); f.a = lerp(f.a0, f.a1, k); r.sink = k; }
        r.roll += (f.spin * dt) / R; r.tilt = f.a * r.d; if (r.y < killY || f.t > 7) { r.y = Y; f.lay = true; f.s = 1; r.lost = true; }
        if (f.lay && f.s >= 1) { r.fall = null; r.tilt = null; r.check = true; }
      }
      r.x = r.cx + 0.35 * r.d * c; r.z = r.cz + 0.35 * r.d * s; if (!r.fall) { r.tilt = null; }
    }
    // Once both have come down: can he walk to it?
    function fetch() {
      const r = st.rest; if (!r || r.fall || !r.check || st.air) return; r.check = false; const g0 = col.ground(r.cx, r.cz, r.y + 0.5, 2), good = !r.lost && g0 && g0.ny > 0.85 && kindOf(g0.kind) !== 'bounce' && Math.abs(r.y - Y) < 1.2 && Math.hypot(r.cx - px, r.cz - pz) < 13; if (good) return;
      for (const q of [2.2, 3, 4, 1.7]) for (let i = 0; i < 12; i++) {
        const a = st.h + i * 2.4, x = px + Math.sin(a) * q, z = pz - Math.cos(a) * q, g = col.ground(x, z, Y + 0.6, 1.4); if (!g || g.ny < 0.9 || kindOf(g.kind) === 'bounce') continue; const y = g.y; shoveX = shoveZ = 0; col.near(x, y + 0.95, z, 0.8, offWall); if (shoveX || shoveZ || col.ceiling(x, z, y + 0.4) < y + 3) continue;
        r.lost = false; r.fall = { t: 0, arc: 0.001, x0: r.cx, y0: r.y, z0: r.cz, x1: x, y1: y, z1: z, up: 1.6 + Math.abs(y - r.y) * 0.25 }; return;
      }
      if (st.phase === 'walk') { st.rest = null; comeBack(0); } else r.check = true; // nowhere to put it: back to where he last rode
    }

    // Toppled: slides to a stop, sits dizzy, lifts the wheel, hops on. He never leaves his ledge meanwhile.
    function toppled(dt) {
      st.lean += ((st.phase === 'tip' ? st.tipDir * T.leanMax : 0) - st.lean) * ease(st.phase === 'tip' ? 10 : 6, dt);
      if (!st.air) {
        st.speed *= 1 - ease(st.phase === 'tip' ? 7 : 20, dt); slip *= 1 - ease(12, dt); if (st.phase !== 'tip' && Math.abs(st.speed) < 0.05) st.speed = 0;
        if (st.phase === 'tip') { // make room on the side he lies on, if the other side has some
          const s = st.tipDir, qx = Math.cos(st.h) * s, qz = Math.sin(st.h) * s, open = (k) => { const g = col.ground(px + qx * k, pz + qz * k, Y + 0.6, 1.2); return g && g.ny > 0.7 && col.ray(px, Y + 0.9, pz, qx * Math.sign(k), 0, qz * Math.sign(k), Math.abs(k) + 0.3) === Infinity; };
          if (!open(1.5) && open(-1)) slip = -s * 3.5;
        }
      }
      move(dt, !st.air);
      if (st.phase === 'lift') st.tip = Math.max(0, 1 - st.phaseT / T.tLift);
      if (Y < killY) { startFall(); return; }
      if (st.phaseT < st.phaseLen) return;
      if (st.phase === 'tip') { if (leaving) beginWalk(); else { setPhase('dizzy', T.tDizzy); emit('dizzy'); } }
      else if (st.phase === 'dizzy') beginWalk();
      else if (st.phase === 'lift') { st.tip = 0; setPhase('mount', T.tMount); emit('mount'); }
      else { st.tip = 0; if (!st.air) st.speed = slip = 0; st.lean = 0; wobbled = false; setPhase('ride'); }
    }

    // ---------- on foot ----------
    // He runs about beside his wheel, which stays where it fell (st.rest). Stick: input.mx (right) and input.my (away from
    // the camera), turned by input.cam, the camera's heading. sim.tap('jump') and sim.tap('act') are the two buttons.
    const F = { run: 7.6, accel: 46, airAccel: 16, gravity: 23, jump: 10.6, bounce: 19, step: 0.5, body: 0.36, tall: 1.45, climb: 6.5, reachWheel: 2.8, reachLadder: 1.7 };
    let leaving = false, runX = 0, runZ = 0, jumpWish = 0, hopT = null, safeX = 0, safeY = 0, safeZ = 0, near1 = null;
    const climbs = roam.climbs || [];
    st.rest = null; st.can = null; st.step = 0; st.climb = null;
    sim.tap = (what) => {
      if (what === 'jump') { if (st.phase === 'walk') jumpWish = 0.13; else if (st.phase === 'climb') letGo(5, 6.5); return; }
      if (st.phase === 'climb') return letGo(1.5, 0);
      if (st.can === 'hop') { leaving = true; st.tipDir = 1; topple(); return; }
      if (st.phase !== 'walk' || hopT) return;
      if (st.can === 'climb') grab(near1); else if (st.can === 'wheel') getOn();
    };
    function beginWalk() {
      const d = st.tipDir || 1, c = Math.cos(st.h), s = Math.sin(st.h), x = px + 1.16 * d * c, z = pz + 1.16 * d * s;
      st.rest = { x: px, y: Y, z: pz, h: st.h, d, roll: st.roll, cx: px - 0.35 * d * c, cz: pz - 0.35 * d * s };
      const g = col.ground(x, z, Y + 0.8, 3); px = x; pz = z; if (g) Y = g.y; st.h = wrap(st.h - d * 2.45);
      leaving = false; off = lift = slip = spin = 0; runX = runZ = 0; st.speed = st.vy = st.lean = st.tip = 0; st.air = false; st.charge = 0; st.charging = false; Nx = Nz = 0; Ny = 1; frame(); safeX = px; safeY = Y; safeZ = pz; hopT = null; setPhase('walk'); emit('foot');
    }
    function getOn() { // stand where the wheel can be heaved up, whichever side of it he is on
      const r = st.rest, ux = px - r.cx, uz = pz - r.cz, l = Math.hypot(ux, uz) || 1, a = ux / l, b = uz / l, d = r.d, h = Math.atan2(d * b, d * a);
      st.roll = r.roll + d * wrap(h - r.h); px = r.cx + 0.35 * a; pz = r.cz + 0.35 * b; Y = r.y; st.h = h; st.tipDir = d; st.rest = null; st.can = null; st.speed = st.vy = slip = 0; st.air = false; st.tip = 1; frame(); setPhase('lift', T.tLift); emit('lift');
    }
    const hopTo = (x, y, z, len, then) => { hopT = { x0: px, y0: Y, z0: pz, x, y, z, t: 0, len, then }; };
    function grab(c) { const top = Y > c.y1 - 1.2; st.climb = c; st.h = c.h; runX = runZ = st.vy = 0; st.air = false; st.can = null; hopTo(c.x, top ? c.y1 - 1.1 : clamp(Y + 0.3, c.y0 + 0.15, c.y1 - 1.1), c.z, top ? 0.46 : 0.22); if (top) { hopT.over = 'down'; hopT.rise = c.rise || 0.2; } setPhase('climb'); emit('grab'); }
    function letGo(back, up) { const c = st.climb; if (!c || hopT) return; runX = -Math.sin(c.h) * back; runZ = Math.cos(c.h) * back; st.vy = up; st.air = true; st.airT = 1; st.climb = null; setPhase('walk'); if (up) emit('jump', { power: 0.15 }); }
    function hopping(dt) { const q = hopT, S = (v) => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); }; q.t += dt; const k = Math.min(1, q.t / q.len), e = k * k * (3 - 2 * k);
      if (q.over) { /* round the edge of the ledge, never through it: up and then in, or out and then down */ const up = q.over === 'up', m = up ? S((k - 0.42) / 0.5) : S(k / 0.56), hi = (up ? q.y : q.y0) + q.rise; px = lerp(q.x0, q.x, m); pz = lerp(q.z0, q.z, m); Y = up ? (k < 0.45 ? lerp(q.y0, hi, S(k / 0.45)) : lerp(hi, q.y, S((k - 0.75) / 0.25))) : k < 0.14 ? lerp(q.y0, hi, k / 0.14) : lerp(hi, q.y, S((k - 0.54) / 0.46)); if (k >= 1) { Y = q.y; hopT = null; } return; }
      px = lerp(q.x0, q.x, e); pz = lerp(q.z0, q.z, e); Y = lerp(q.y0, q.y, Math.min(1, e * 1.35)) + (q.y >= q.y0 ? 0.35 * Math.sin(k * Math.PI) : 0); if (k >= 1) { Y = q.y; hopT = null; if (q.then) q.then(); } }
    function climb(dt) {
      const c = st.climb, my = clamp(finite(sim.input.my), -1, 1); st.can = 'drop'; if (hopT) { hopping(dt); return; }
      const v = Math.abs(my) < 0.15 ? 0 : my * F.climb; Y += v * dt; st.speed = Math.abs(v); st.step += Math.abs(v) * dt * 1.7;
      if (Y > c.y1 - 0.95 && v > 0) { Y = c.y1 - 0.95; st.climb = null; st.speed = 0; setPhase('walk'); hopTo(c.tx, c.y1, c.tz, 0.4); hopT.over = 'up'; hopT.rise = c.rise || 0.2; }
      else if (Y < c.y0) { Y = c.y0; if (v < 0) { st.climb = null; setPhase('walk'); } }
    }
    function footGround(top) { // the floor under him, or the wheel lying on it
      const g = col.ground(px, pz, top, 200), r = st.rest && !st.rest.fall ? st.rest : null; let y = g ? g.y : -1e9, ny = g ? g.ny : 1, nx = g ? g.nx : 0, nz = g ? g.nz : 0, k = g ? g.kind : 'default';
      if (r && Math.hypot(px - r.cx, pz - r.cz) < 0.8 && r.y + 0.72 <= top && r.y + 0.72 > y) { y = r.y + 0.72; ny = 1; nx = nz = 0; k = 'default'; } return { y, nx, ny, nz, kind: k };
    }
    let footKind = 'default'; let pushX = 0, pushZ = 0, bonk = false; const onWall = (dx, dy, dz, dist, ny) => { if (dy > 0.72) return; if (dy < -0.72) { bonk = true; return; } if (ny > 0.62 && dy > 0) return; const l = Math.hypot(dx, dz) || 1, p = (F.body - dist) / Math.max(0.35, l); const x = (dx / l) * p, z = (dz / l) * p; if (Math.abs(x) > Math.abs(pushX)) pushX = x; if (Math.abs(z) > Math.abs(pushZ)) pushZ = z; };
    function walk(dt) {
      if (hopT) { hopping(dt); st.can = null; return; }
      const inp = sim.input; let mx = clamp(finite(inp.mx), -1, 1), my = clamp(finite(inp.my), -1, 1), m = Math.min(1, Math.hypot(mx, my)); if (m < 0.12) m = 0;
      const a = finite(inp.cam) + Math.atan2(mx, my), tx1 = Math.sin(a) * F.run * m, tz1 = -Math.cos(a) * F.run * m, k = (st.air ? (doom ? 3 : F.airAccel) : F.accel) * dt, ex = tx1 - runX, ez = tz1 - runZ, el = Math.hypot(ex, ez); if (el > k && el > 0) { runX += (ex / el) * k; runZ += (ez / el) * k; } else { runX = tx1; runZ = tz1; }
      if (m) st.h = wrap(st.h + wrap(a - st.h) * ease(14, dt));
      jumpWish = Math.max(0, jumpWish - dt); if (jumpWish > 0 && (!st.air || st.airT < 0.1)) { jumpWish = 0; st.vy = F.jump; st.air = true; st.airT = 1; emit('jump', { power: 0.15 }); }
      for (const q of drafts) if (px > q.min[0] && px < q.max[0] && Y > q.min[1] && Y < q.max[1] && pz > q.min[2] && pz < q.max[2]) { st.vy = Math.min(q.speed * 0.7, st.vy + 60 * dt); st.air = true; st.airT = 1; peak = Y - 8; cap = peak; }
      const old = Y; px += runX * dt; pz += runZ * dt; if (st.air) { st.vy = Math.max(-42, st.vy - F.gravity * dt); Y += st.vy * dt; st.airT += dt; }
      const r = st.rest && !st.rest.fall ? st.rest : null; if (r && Y < r.y + 0.6 && Y > r.y - 1.4) { const dx = px - r.cx, dz = pz - r.cz, l = Math.hypot(dx, dz) || 1; if (l < 1.15) { px += (dx / l) * (1.15 - l); pz += (dz / l) * (1.15 - l); } }
      for (let i = 0; i < 2; i++) { pushX = pushZ = 0; bonk = false; col.near(px, Y + 0.84, pz, F.body, onWall); col.near(px, Y + 1.15, pz, F.body, onWall); if (bonk && st.vy > 0) st.vy = 0; if (!pushX && !pushZ) break; px += pushX; pz += pushZ; const l = Math.hypot(pushX, pushZ), nx = pushX / l, nz = pushZ / l, into = runX * nx + runZ * nz; if (into < 0) { runX -= nx * into; runZ -= nz * into; } }
      if (st.vy > 0 && col.ceiling(px, pz, Y + 0.4) < Y + F.tall) st.vy = 0;
      const g = footGround(Math.max(old, Y) + F.step), steep = g.ny < 0.6; footKind = g.kind;
      if (st.air) { if (st.vy <= 0 && Y <= g.y + 0.02) { const hit = -st.vy; Y = g.y; if (kindOf(g.kind) === 'bounce' && hit > 2) { st.vy = F.bounce; peak = Y; cap = Y + 3; emit('bounce', { power: 0.4, impact: hit }); } else if (peak - Y > Q.far) { st.air = false; st.vy = runX = runZ = st.speed = 0; st.landT = 0; st.can = null; peak = Y; cap = 1e9; doom = false; setPhase('stun', 1.5); emit('land', { impact: 6 }); emit('stun'); return; } else { st.air = false; st.vy = 0; st.landT = 0; if (hit > 5) emit('land', { impact: Math.min(6, hit * 0.3) }); } } }
      else if (Y - g.y < 0.4 && !steep) { Y = lerp(Y, g.y, ease(40, dt)); if (g.y > Y) Y = Math.max(Y, g.y - 0.25); }
      else if (steep && Y - g.y < 0.4) { Y = g.y; px += g.nx * 6 * dt; pz += g.nz * 6 * dt; }
      else { st.air = true; st.airT = 0; st.vy = 0; }
      if (!st.air && !steep) { safeX = px; safeY = Y; safeZ = pz; } if (Y < killY) { px = spawn.x; pz = spawn.z; Y = spawn.y; runX = runZ = st.vy = 0; emit('respawn', { stuck: false }); }
      st.speed = Math.hypot(runX, runZ); st.step += st.speed * dt * 1.75;
      // what would the button do here?
      st.can = null; near1 = null; let best = 1e9; for (const c of climbs) { const d0 = Math.hypot(px - c.x, pz - c.z), d1 = Math.hypot(px - c.tx, pz - c.tz), low = d0 < F.reachLadder && Y > c.y0 - 1.2 && Y < c.y1 - 1, top = d1 < 2 && Math.abs(Y - c.y1) < 0.8, d = low ? d0 : top ? d1 : 1e9; if (d < best) { best = d; near1 = c; st.can = 'climb'; } }
      if (r) { const d = Math.hypot(px - r.cx, pz - r.cz); if (d < F.reachWheel && Math.abs(Y - r.y) < 1.6 && d - 1 < best && !st.air) st.can = 'wheel'; }
    }

    // ---------- falling out of the world and coming back ----------
    function startFall() {
      const s = Math.sin(st.h), c = Math.cos(st.h), vx = (s * st.speed + c * slip) * 0.5, vz = (-c * st.speed + s * slip) * 0.5;
      Object.assign(st.mouse, { x: px, y: Y + 2 * R, z: pz, vx: vx * 0.8, vy: 4.6, vz: vz * 0.8, spin: 0 }); Object.assign(st.wheel, { x: px, y: Y + R, z: pz, vx: vx * 1.35, vy: Math.min(st.vy, -1), vz: vz * 1.35, spin: 0 });
      st.charging = false; st.charge = 0; st.tip = 0; st.falls++; setPhase('fall', 0.8); emit('fall');
    }
    function falling(dt) {
      for (let i = 0; i < 2; i++) { const b = i ? st.wheel : st.mouse; b.vy -= (i ? 20 : 15) * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.spin += (i ? 4 : 5) * dt; }
      st.lean *= 1 - ease(6, dt); if (st.phaseT >= st.phaseLen) comeBack(0);
    }
    // the last few open places he rode over: x, y, z, h each
    const SAFE = 24, safe = new Float64Array(SAFE * 4); let safeN = 0, safeT = 0;
    function remember(dt) {
      if ((safeT += dt) < 0.25) return; if (st.air || Ny < 0.93 || wallT < 0.4 || Math.abs(off) > 0.05) return; safeT = 0;
      const i = ((safeN + SAFE - 1) % SAFE) * 4; if (safeN && Math.hypot(px - safe[i], Y - safe[i + 1], pz - safe[i + 2]) < 2) return;
      for (let a = 0; a < 4; a++) { const g = col.ground(px + (a === 0 ? 1.3 : a === 1 ? -1.3 : 0), pz + (a === 2 ? 1.3 : a === 3 ? -1.3 : 0), Y + 0.5, 1); if (!g || g.ny < 0.8 || kindOf(g.kind) === 'bounce') return; }
      if (col.ceiling(px, pz, Y + 0.5) < Y + 3.2) return;
      for (let k = 0; k < drafts.length; k++) { const u = drafts[k]; if (px > u.min[0] - 1 && px < u.max[0] + 1 && pz > u.min[2] - 1 && pz < u.max[2] + 1 && Y > u.min[1] - 1 && Y < u.max[1]) return; }
      const o = (safeN % SAFE) * 4; safe[o] = px; safe[o + 1] = Y; safe[o + 2] = pz; safe[o + 3] = st.h; safeN++;
    }
    function put(x, y, z, h) { peak = y; cap = 1e9; doom = false; st.flail = 0;
      const g = col.ground(x, z, y + 0.6, 6); px = x; pz = z; Y = g ? g.y : y; Nx = 0; Ny = 1; Nz = 0; if (g && g.ny > 0.8) { Nx = g.nx; Ny = g.ny; Nz = g.nz; } onKind = 'default';
      st.h = wrap(h); st.nx = Nx; st.ny = Ny; st.nz = Nz; st.speed = slip = spin = loose = off = lift = 0; st.vy = 0; st.lean = 0; st.crouch = 0; st.air = false; st.airT = 0; st.landT = 10; st.tip = 0; st.charge = 0; st.charging = false;
      jumped = wobbled = duck = inDraft = false; blockT = backT = 0; wideX = px; wideZ = pz; wideT = 0; wallT = bounceT = 9; frame(); stuckX = px; stuckY = Y; stuckZ = pz; stuckT = 0; seen = 0; backs = 0;
    }
    // back to the newest safe place at least `clear` away from here
    function comeBack(clear) {
      let x = spawn.x, y = spawn.y, z = spawn.z, h = spawn.h || 0; const n = Math.min(safeN, SAFE);
      for (let k = 1; k <= n; k++) { const o = ((safeN - k) % SAFE) * 4; if (Math.hypot(px - safe[o], Y - safe[o + 1], pz - safe[o + 2]) < clear) continue; x = safe[o]; y = safe[o + 1]; z = safe[o + 2]; h = safe[o + 3]; safeN -= k - 1; break; }
      put(x, y, z, h); st.invuln = Q.invuln; setPhase('ride'); emit('respawn', { stuck: clear > 0 });
    }

    // Wedged between things: held for a while, hardly moved, and pushed from opposite sides.
    let stuckX = 0, stuckY = 0, stuckZ = 0, stuckT = 0, seen = 0, seenX = 0, seenZ = 0, popT = -99, popFar = 1.5;
    function noteWall(x, z) { const l = Math.hypot(x, z); if (l < 0.3) return; x /= l; z /= l; if (!seen) { seen = 1; seenX = x; seenZ = z; } else { const d = seenX * x + seenZ * z; if (d < -0.6) { seen = 2; wideSeen = true; } } }
    function unstick(dt, hold) {
      if (hold) wideT += dt; if ((px - wideX) ** 2 + (pz - wideZ) ** 2 > 1) { wideX = px; wideZ = pz; wideT = 0; wideSeen = false; }
      if (hold && wideT > 7 && wideSeen && wallT < 0.5) stuckT = 99; // to and fro on the spot between walls: wedged too
      else if ((px - stuckX) ** 2 + (Y - stuckY) ** 2 + (pz - stuckZ) ** 2 > Q.stuckD * Q.stuckD) { stuckX = px; stuckY = Y; stuckZ = pz; stuckT = 0; seen = 0; backs = 0; return; }
      if (hold || st.air) stuckT += dt; // hanging still in the air is never right
      if (stuckT > 50 || (stuckT > Q.stuckT && ((seen === 2 && (backs > 0 || stuckT > Q.stuckT + 1.5)) || (st.air && !inDraft)))) { sim.dbg.pops++; popFar = st.time - popT < 25 ? Math.min(popFar * 2.5, 60) : 1.5; popT = st.time; comeBack(popFar); } // back in trouble soon after: go further back
    }

    // ---------- crumbs: a coarse grid, each crumb listed in every cell it can be reached from ----------
    const CELL = 6, grid = new Map(), cell = (x, z) => Math.floor(x / CELL) * 65536 + Math.floor(z / CELL);
    crumbs.forEach((c, i) => { const ks = new Set(); for (const a of [-3, 3]) for (const b of [-3, 3]) ks.add(cell(c.x + a, c.z + b)); for (const k of ks) { if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); } });
    function gather() {
      const q = grid.get(cell(px, pz)); if (!q) return; const x = px + st.nx * 1.5, y = st.y + st.ny * (st.rest ? 0.9 : 1.5), z = pz + st.nz * 1.5;
      for (let j = 0; j < q.length; j++) {
        const c = crumbs[q[j]], dx = c.x - x, dy = c.y - y, dz = c.z - z; if (dx * dx + dy * dy + dz * dz > Q.crumbR * Q.crumbR || c.hidden || collected.has(c.id)) continue;
        collected.add(c.id); st.got++; let left = 0; for (const e of crumbs) if (!collected.has(e.id)) left++; emit('crumb', { i: q[j], id: c.id, left });
      }
    }

    // ---------- one tick ----------
    function step(dt) {
      if (!(dt > 0)) return; st.phaseT += dt; if (st.phase === 'ready') return;
      st.time += dt; st.landT += dt; if (st.invuln > 0) st.invuln = Math.max(0, st.invuln - dt);
      if (roam.tick) roam.tick(dt, sim); // things in the room that move or answer him (js/roam-<room>.js)
      { const k = st.phase === 'climb' || st.phase === 'fall' ? null : st.phase === 'walk' || st.phase === 'stun' ? (st.air || hopT ? null : footKind) : st.air ? null : onKind; // a turning floor takes him round with it: kind { type: 'spin', x, z, w: turns to the right, rad a second }
        if (k && k.type === 'spin' && k.w) { const a = k.w * dt, c = Math.cos(a), s = Math.sin(a), dx = px - k.x, dz = pz - k.z; px = k.x + dx * c - dz * s; pz = k.z + dx * s + dz * c; st.h = wrap(st.h + a); if (st.rest && !st.rest.fall && Math.abs(st.rest.y - Y) < 1.5 && Math.hypot(st.rest.cx - k.x, st.rest.cz - k.z) < (k.r || 9)) { const r = st.rest; for (const [u, v] of [['x', 'z'], ['cx', 'cz']]) { const ex = r[u] - k.x, ez = r[v] - k.z; r[u] = k.x + ex * c - ez * s; r[v] = k.z + ex * s + ez * c; } r.h += a; } } }
      if (st.phase === 'ride') ride(dt); else if (st.phase === 'walk') walk(dt); else if (st.phase === 'stun') { if (st.phaseT >= st.phaseLen) setPhase('walk'); } else if (st.phase === 'climb') climb(dt); else if (st.phase === 'fall') falling(dt); else toppled(dt);
      if (st.rest) { if (st.rest.fall) wheelFalls(dt); else if (st.rest.check) fetch(); }
      if (st.phase === 'ride' && Y < killY) startFall();
      if (st.phase === 'ride') st.can = !st.air && Math.abs(st.speed) < 2.5 && Ny > 0.85 && !st.charging ? 'hop' : null; else if (st.phase !== 'walk' && st.phase !== 'climb') st.can = null;
      const low = duck && !st.air, down = st.charging || low; st.crouch += ((down ? 1 : 0) - st.crouch) * ease(low ? 30 : down ? 9 : 12, dt);
      // the smoothed normal: for drawing, and for the axis his body stands along
      const k = ease(st.air ? 6 : 12.5, dt); let x = st.nx + ((st.air ? 0 : Nx) - st.nx) * k, y = st.ny + ((st.air ? 1 : Ny) - st.ny) * k, z = st.nz + ((st.air ? 0 : Nz) - st.nz) * k; const l = 1 / Math.sqrt(x * x + y * y + z * z); st.nx = x * l; st.ny = y * l; st.nz = z * l;
      st.x = px; st.y = Y + off; st.z = pz;
      if (st.phase !== 'fall') { fallen(dt); gather(); const m = st.mouse, w = st.wheel; m.x = w.x = px; m.z = w.z = pz; m.y = st.y + 2 * R; w.y = st.y + R; m.vx = m.vy = m.vz = m.spin = w.vx = w.vy = w.vz = w.spin = 0; }
    }
    function go() { if (st.phase !== 'ready') return; setPhase('ride'); emit('go'); }
    function sync() { st.x = px; st.y = Y; st.z = pz; Object.assign(st.mouse, { x: px, y: Y + 2 * R, z: pz }); Object.assign(st.wheel, { x: px, y: Y + R, z: pz }); }
    function reset() { const run = st.phase !== 'ready'; st.rest = st.climb = hopT = null; leaving = false; put(spawn.x, spawn.y, spawn.z, spawn.h || 0); safeN = 0; st.invuln = 0; st.roll = 0; st.tipDir = 1; sync(); setPhase(run ? 'ride' : 'ready'); }
    // for tests and for main.js (e.g. a map screen): put him somewhere else, at rest or rolling
    sim.place = (x, y, z, h = 0, speed = 0) => { st.rest = st.climb = hopT = null; leaving = false; if (st.phase !== 'ready') setPhase('ride'); put(x, y, z, h); st.speed = speed; sync(); };
    sim.dbg.foot = (x, y, z) => { px = x; pz = z; const g = col.ground(x, z, y + 0.6, 6); Y = g ? g.y : y; runX = runZ = st.vy = 0; st.air = false; hopT = null; st.climb = null; setPhase('walk'); };
    sim.dbg.state = () => ({ px, Y, pz, off, Nx, Ny, Nz, slip, loose, touched, seen, kind: onKind, inDraft });
    reset(); return sim;
  };

  // ---------- a simple driver for tests. Call before every sim.step; it writes sim.input. ----------
  // to: [x, z], { x, z, jump?, y? } or a list of those. jump: charge (0..1) to spend on the way to that point.
  // Returns true when the last point has been reached. State is kept in sim.pilot; set it to null to start again.
  MC.roamPilot = function (sim, to) {
    const { st, input, roam } = sim, list = Array.isArray(to) && typeof to[0] === 'number' ? [to] : Array.isArray(to) ? to : [to], ap = sim.pilot || (sim.pilot = { i: 0, want: 0, used: -1, slow: 0 });
    input.hold = false; input.up = false; input.lean = 0; if (ap.i >= list.length) return true; if (st.phase !== 'ride') { ap.want = 0; return false; }
    const at = (q) => (Array.isArray(q) ? { x: q[0], z: q[1] } : q), p = at(list[ap.i]), dx = p.x - st.x, dz = p.z - st.z, dist = Math.hypot(dx, dz);
    if (dist < (p.r || 1.2) && (p.y === undefined || Math.abs(p.y - st.y) < 1.5)) { ap.i++; ap.slow = 0; return ap.i >= list.length; }
    const err = wrap(Math.atan2(dx, -dz) - st.h), v = Math.abs(st.speed); input.lean = clamp(err * 2.2, -0.79, 0.79);
    input.hold = Math.abs(err) < 0.5 || v < (Math.abs(err) > 1.2 ? 1.5 : 4) || (dist > 6 && Math.abs(err) < 0.9); if (dist < 4 && v > 5 && Math.abs(err) > 0.4) input.hold = false;
    if (ap.want) { input.hold = input.up = true; if (st.charge >= ap.want) { input.hold = input.up = false; ap.want = 0; } return false; }
    if (st.air) return false;
    if (p.jump && ap.used !== ap.i && Math.abs(err) < 0.3 && dist < (p.from || 5)) { ap.want = p.jump; ap.used = ap.i; return false; }
    ap.slow = v < 0.8 && Math.abs(err) < 0.4 ? ap.slow + 1 / 120 : 0; // blocked: is there something low enough to jump on?
    if (ap.slow > 0.4) { const g = roam.collider.ground(st.x + Math.sin(st.h) * 1.2, st.z - Math.cos(st.h) * 1.2, st.y + 2.9, 2.6); if (g) ap.want = clamp((g.y - st.y) / 3.1 + 0.25, 0.3, 1); ap.slow = 0; }
    return false;
  };
})();
