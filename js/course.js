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

  MC.buildCourse = function (map) {
    const px = [0], pz = [0], ph = [0], pw = [(map.width || 6) / 2]; // points
    const y0 = [], y1 = [], solid = []; // cells: cell i spans points i..i+1
    const steps = [], gaps = [];
    let x = 0, z = 0, h = 0, y = 0, hw = pw[0];
    for (const seg of map.path) {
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
