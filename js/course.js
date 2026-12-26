// course.js: turns a map's list of path pieces (maps.js) into something the game can ride on.
// Pure maths, no graphics, so it also runs in Node for tests.
//
// A map is { id, name, theme, width, path: [...] }. Path pieces:
//   { t:'road', len, turn?, climb?, w? }  road of len metres; turn in degrees (+ is right), climb in metres, w = full width from here on
//   { t:'gap',  len, turn?, climb? }      empty air to jump over
//   { t:'step', h }                       the road jumps up (h > 0) or drops (h < 0) by h metres
(function () {
  const MC = (globalThis.MC = globalThis.MC || {});
  const DS = 0.5, D2R = Math.PI / 180;
  const sm = (t) => t * t * (3 - 2 * t);

  // A route can also be drawn through a room: map.pts = [[x, y, z], ...], a smooth curve through those points (y is the height
  // of the road there), with map.gaps = [[s, len]], map.steps = [[s, h]] (h is added to everything after it) and
  // map.widths = [[s, w]] placed by distance along the road (tools/lay.js prints which s is where).
  function drawn(map) {
    const P = map.pts, D = [], n = P.length, at = (i) => P[i < 0 ? 0 : i >= n ? n - 1 : i], K = 48;
    for (let i = 0; i < n - 1; i++) {
      const a = at(i - 1), b = P[i], c = P[i + 1], d = at(i + 2), l = (u, v) => Math.sqrt(Math.max(1e-3, Math.hypot(u[0] - v[0], u[2] - v[2]))), t1 = l(a, b), t2 = t1 + l(b, c), t3 = t2 + l(c, d);
      for (let k = 0; k < K; k++) {
        const t = t1 + ((t2 - t1) * k) / K, o = [0, 0, 0];
        for (const q of [0, 2]) { const A1 = a === b ? b[q] : (a[q] * (t1 - t) + b[q] * t) / t1, A2 = (b[q] * (t2 - t) + c[q] * (t - t1)) / (t2 - t1), A3 = c === d ? c[q] : (c[q] * (t3 - t) + d[q] * (t - t2)) / (t3 - t2), B1 = (A1 * (t2 - t) + A2 * t) / t2, B2 = (A2 * (t3 - t) + A3 * (t - t1)) / (t3 - t1); o[q] = (B1 * (t2 - t) + B2 * (t - t1)) / (t2 - t1); }
        const u = k / K, m = (i, j, x) => { const p = at(i), q = at(j), r = P[x]; const L = Math.hypot(q[0] - p[0], q[2] - p[2]) || 1, s1 = (r[1] - p[1]) * (q[1] - r[1]); return s1 <= 0 ? 0 : (q[1] - p[1]) / L; }, L = Math.hypot(c[0] - b[0], c[2] - b[2]), m0 = m(i - 1, i + 1, i) * L, m1 = m(i, i + 2, i + 1) * L, u2 = u * u, u3 = u2 * u;
        o[1] = (2 * u3 - 3 * u2 + 1) * b[1] + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * c[1] + (u3 - u2) * m1; D.push(o);
      }
    }
    D.push(P[n - 1].slice(0, 3)); const Q = [D[0]]; let i = 0, cur = D[0];
    for (;;) { // the next point exactly DS further, measured straight
      let j = i + 1; while (j < D.length && Math.hypot(D[j][0] - cur[0], D[j][2] - cur[2]) < DS) j++; if (j >= D.length) break;
      const a = j - 1 === i ? cur : D[j - 1], b = D[j]; let lo = 0, hi = 1; for (let k = 0; k < 18; k++) { const m = (lo + hi) / 2; Math.hypot(a[0] + (b[0] - a[0]) * m - cur[0], a[2] + (b[2] - a[2]) * m - cur[2]) < DS ? (lo = m) : (hi = m); }
      cur = [a[0] + (b[0] - a[0]) * hi, a[1] + (b[1] - a[1]) * hi, a[2] + (b[2] - a[2]) * hi]; Q.push(cur); i = j - 1;
    }
    return Q;
  }

  MC.buildCourse = function (map) {
    if (map.maze) return MC.buildMaze(map); // js/maze.js
    if (map.drums) return MC.buildDrums(map); // js/drums.js
    if (map.party) return MC.buildParty(map); // js/party.js
    const px = [0], pz = [0], ph = [0], pw = [(map.width || 6) / 2]; // points
    const y0 = [], y1 = [], solid = []; // cells: cell i spans points i..i+1
    const steps = [], gaps = [];
    let x = 0, z = 0, h = 0, y = 0, hw = pw[0];
    for (const seg of map.path || []) {
      if (seg.t === 'step') { steps.push({ s: y0.length * DS, y0: y, y1: y + seg.h }); y += seg.h; continue; }
      const n = Math.max(1, Math.round(seg.len / DS)), H = h, Y = y, W = hw, turn = (seg.turn || 0) * D2R, climb = seg.climb || 0, w1 = seg.w ? seg.w / 2 : hw, s0 = y0.length * DS;
      for (let i = 0; i < n; i++) {
        const a = i / n, b = (i + 1) / n, hm = H + turn * sm((a + b) / 2);
        x += Math.sin(hm) * DS; z -= Math.cos(hm) * DS; h = H + turn * sm(b);
        y0.push(Y + climb * sm(a)); y1.push(Y + climb * sm(b)); solid.push(seg.t !== 'gap');
        px.push(x); pz.push(z); ph.push(h); pw.push(W + (w1 - W) * sm(Math.min(1, b * 1.0)));
      }
      y = Y + climb; hw = w1;
      if (seg.t === 'gap') gaps.push({ s0, s1: y0.length * DS, y0: Y, y1: y });
    }
    if (map.pts) {
      const Q = drawn(map), n = Q.length - 1, st = (map.steps || []).slice().sort((a, b) => a[0] - b[0]), wd = (map.widths || []).slice().sort((a, b) => a[0] - b[0]), W0 = (map.width || 6) / 2; px.length = pz.length = ph.length = pw.length = 0;
      const lift = (s) => st.reduce((a, q) => a + (q[0] <= s + 1e-6 ? q[1] : 0), 0), wide = (s) => { let w = W0; for (const q of wd) w = w + (q[1] / 2 - w) * sm(Math.min(1, Math.max(0, (s - q[0]) / 4))); return w; }, open = (s) => (map.gaps || []).some((g) => s >= g[0] - 1e-6 && s < g[0] + g[1] - 1e-6);
      let H = 0; for (let i = 0; i <= n; i++) {
        const a = Q[Math.max(0, i - 1)], b = Q[Math.min(n, i + 1)]; let q = Math.atan2(b[0] - a[0], -(b[2] - a[2])); if (i) { while (q - H > Math.PI) q -= Math.PI * 2; while (q - H < -Math.PI) q += Math.PI * 2; } H = q; px.push(Q[i][0]); pz.push(Q[i][2]); ph.push(H); pw.push(wide(i * DS));
        if (i < n) { const e = lift(i * DS); y0.push(Q[i][1] + e); y1.push(Q[i + 1][1] + e); solid.push(!open(i * DS)); }
      }
      for (const q of st) { const i = Math.round(q[0] / DS); if (i > 0 && i < n) steps.push({ s: q[0], y0: y1[i - 1], y1: y0[i] }); }
      for (const g of map.gaps || []) { const i = Math.round(g[0] / DS), j = Math.min(n - 1, Math.round((g[0] + g[1]) / DS)); gaps.push({ s0: g[0], s1: g[0] + g[1], y0: y0[i], y1: y0[j] }); }
    }
    const N = y0.length, length = N * DS, cl = (v, a, b) => (v < a ? a : v > b ? b : v);
    const cell = (s) => cl(Math.floor(s / DS + 1e-9), 0, N - 1);
    const startS = map.startS ?? 6, finishS = map.finishS ?? length - 14;
    const course = {
      map, ds: DS, n: N, length, startS, finishS, steps, gaps,
      px, pz, ph, pw, y0, y1, solid, // raw arrays for mesh building
      cell,
      isSolid: (s) => s >= 0 && s <= length && solid[cell(s)],
      // surface height at s. Over a gap this is the interpolated height between its two sides.
      yAt(s) { const i = cell(s), t = cl(s / DS - i, 0, 1); return y0[i] + (y1[i] - y0[i]) * t; },
      halfW(s) { const i = cell(s), t = cl(s / DS - i, 0, 1); return pw[i] + (pw[i + 1] - pw[i]) * t; },
      // everything about the centre line at s, plus an optional sideways offset d (+ is right)
      at(s, d = 0) {
        const i = cell(s), t = cl(s / DS - i, 0, 1), H = ph[i] + (ph[i + 1] - ph[i]) * t;
        return { x: px[i] + (px[i + 1] - px[i]) * t + Math.cos(H) * d, y: course.yAt(s), z: pz[i] + (pz[i + 1] - pz[i]) * t + Math.sin(H) * d, h: H, halfW: course.halfW(s), solid: solid[i], slope: (y1[i] - y0[i]) / DS };
      },
      // nearest place on the centre line to a world position, searching near hint: { s, d } with d + to the right
      project(X, Z, hint, range = 10) {
        const a = cl(Math.floor((hint - range) / DS), 0, N - 1), b = cl(Math.ceil((hint + range) / DS), 0, N - 1); let best = 1e18, bs = hint, bd = 0;
        for (let i = a; i <= b; i++) {
          const ex = px[i + 1] - px[i], ez = pz[i + 1] - pz[i], qx = X - px[i], qz = Z - pz[i], t = cl((qx * ex + qz * ez) / (DS * DS), 0, 1), rx = qx - ex * t, rz = qz - ez * t, r = rx * rx + rz * rz;
          if (r < best) { best = r; bs = (i + t) * DS; const H = ph[i] + (ph[i + 1] - ph[i]) * t; bd = rx * Math.cos(H) + rz * Math.sin(H); }
        }
        return { s: bs, d: bd };
      },
      // the unbroken stretch of road around s as [from, to] (steps do not break it); null over a gap
      span(s) { let i = cell(s), j = i; if (!solid[i]) return null; while (i > 0 && solid[i - 1]) i--; while (j < N - 1 && solid[j + 1]) j++; return [i * DS, (j + 1) * DS]; },
    };
    return course;
  };

  // Finds layout mistakes: road passing through other road. Returns a list of messages.
  MC.checkCourse = function (c) {
    const out = [];
    for (let i = 0; i < c.n; i += 4) for (let j = i + 60; j < c.n; j += 4) {
      const d = Math.hypot(c.px[i] - c.px[j], c.pz[i] - c.pz[j]), dy = Math.abs(c.y0[i] - c.y0[j]);
      if (d < c.pw[i] + c.pw[j] + 3 && dy < 9) out.push(`road at ${i * c.ds} m is too close to road at ${j * c.ds} m (${d.toFixed(1)} m apart, ${dy.toFixed(1)} m in height)`);
    }
    return out;
  };
})();
