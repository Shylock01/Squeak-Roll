// ranks.js: the five ranks of a Star Scout and how they are worn. Symbols only, never letters. The drawing rule is the one of design/star-scout-ranks.png:
// 1 Venture: a star that is only a thick outline. 2 Rising: the star is solid. 3 Glowing: a small star joins on the left (as one looks at it). 4 Shining: another on the right.
// 5 Bright: three short lines, two at the top and one under the big star, in the same yellow.
// Every outfit has a place for it, and there it is made the way that outfit is made: knitted into the scarf, embroidered on the cape, drawn on the dino's tummy, printed on the
// striped shirt, painted on the helmet. Never just a patch laid on top. That is `rank` in its entry in MC.ACCESSORIES (js/wardrobe*.js):
//   on: 'hat' or 'body'; 'cape' or 'sc1': on that soft cloth, which moves (soft.lay in js/mouse.js), y then = how far down it.
//   y: how high (in the coordinates of that hat or of his body). a: which way round, 0 = the middle of his front, + = to the left as one looks at him, PI = his back.
//   e: how far that place looks up, 0 = straight ahead. r: size of the big star. up: a little further off the cloth, where cords or seams run under it.
//   from: the Dressing Room looks at it from this far above (radians), for one that lies on top of a hat.
//   skin: it follows his body exactly, this far off it. lay: a function of the outfit's own that says where x, y, height are. stiff: it lies flat, like a pin
//   fill, edge: its colours (or materials), edge: null for none. line: how broad the edge is. high: how far it stands out, 0 = printed or painted.
//   pin: [radius, colour]: a plain plastic pin under it. more(n, tools): what else belongs to it, such as the stem of the star flower
(function () {
  const MC = (globalThis.MC = globalThis.MC || {}), { M, V, G } = MC, { sin, cos, PI, abs, max, min, hypot } = Math, T = PI * 2;
  MC.RANKS = [{ id: 'venture', name: 'Venture', how: 'A star with a thick outline' }, { id: 'rising', name: 'Rising', how: 'The star becomes solid' }, { id: 'glowing', name: 'Glowing', how: 'A small star joins on the left' }, { id: 'shining', name: 'Shining', how: 'A small star joins on the right' }, { id: 'bright', name: 'Bright', how: 'Three short lines shine out' }];
  const GOLD = '#fbd15e', EDGE = '#c98a24', LINE = 0.055, HOLE = 0.5, SMALL = { r: 0.44, x: 1.16, y: -0.3, turn: 0.12 }, RAYS = [[126, 0.88, 1.09], [54, 0.88, 1.09], [270, 0.97, 1.18]], THICK = [0.08, 0.1];
  // ---- the outlines, big star = 1, y up, x to the right as one looks at it ----
  const star = (r, x = 0, y = 0, t = 0) => G.star(r * 1.06, r * 0.5).map(([a, b]) => [x + a * cos(t) - b * sin(t), y + a * sin(t) + b * cos(t)]);
  const pill = ([deg, r0, r1]) => { const a = (deg * PI) / 180, c = [cos(a), sin(a)], n = [-c[1], c[0]], P = [], cap = (r, w, from) => { for (let i = 0; i <= 8; i++) { const q = from + (i / 8) * PI; P.push([c[0] * (r + w * cos(q)) + n[0] * w * sin(q), c[1] * (r + w * cos(q)) + n[1] * w * sin(q)]); } }; cap(r1 - THICK[1] * 0.2, THICK[1], -PI / 2); cap(r0 + THICK[0] * 0.2, THICK[0], PI / 2); return P; };
  MC.rankShapes = (n) => { const L = [{ p: star(1), hole: n === 1 ? star(HOLE) : null }]; if (n >= 3) L.push({ p: star(SMALL.r, -SMALL.x, SMALL.y, SMALL.turn) }); if (n >= 4) L.push({ p: star(SMALL.r, SMALL.x, SMALL.y, -SMALL.turn) }); if (n >= 5) for (const q of RAYS) L.push({ p: pill(q) }); return L; };
  // the same as a drawing for buttons and lists: on a round red patch
  MC.rankIcon = (n) => { const line = (P) => 'M' + P.map(([x, y]) => `${x.toFixed(3)} ${(-y).toFixed(3)}`).join('L') + 'Z', d = MC.rankShapes(n).map((s) => line(s.p) + (s.hole ? line(s.hole) : '')).join(''); return `<svg viewBox="-2.15 -2.15 4.3 4.3" aria-hidden="true"><circle r="2.05" fill="#b0352b"/><circle r="1.9" fill="#e8483c"/><path d="${d}" fill="#ffd046" fill-rule="evenodd" stroke="#d98a1c" stroke-width=".15" stroke-linejoin="round" paint-order="stroke"/></svg>`; };
  // the outline moved outwards by d, evenly
  const swell = (P, d) => { let area = 0; const n = P.length; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; } const s = Math.sign(area); return P.map((p, i) => { const a = P[(i + n - 1) % n], b = P[(i + 1) % n], x = b[0] - a[0], y = b[1] - a[1], l = hypot(x, y) || 1; return [p[0] + (s * d * y) / l, p[1] - (s * d * x) / l]; }); };

  // ---- the place on the outfit: looks at it from outside and lays a smooth sheet over what is there ----
  function place(q, g) {
    const a = q.a || 0, e = q.e || 0, D = [sin(a) * cos(e), sin(e), -cos(a) * cos(e)], Rt = [-cos(a), 0, -sin(a)], U = V.cross(Rt, V.mul(D, -1)), O = [0, q.y, 0]; if (U[1] < 0) for (let i = 0; i < 3; i++) U[i] = -U[i];
    const w = q.patch ? q.patch[0] : q.r * 1.62, h = q.patch ? q.patch[0] : q.r * 1.15, N = 8, best = new Float64Array((N + 1) ** 2).fill(-1), p = g.p, dot = (i, A) => (p[i] - O[0]) * A[0] + (p[i + 1] - O[1]) * A[1] + (p[i + 2] - O[2]) * A[2];
    for (let i = 0; i < p.length; i += 9) {
      const x0 = dot(i, Rt), x1 = dot(i + 3, Rt), x2 = dot(i + 6, Rt); if (min(x0, x1, x2) > w || max(x0, x1, x2) < -w) continue; const y0 = dot(i, U), y1 = dot(i + 3, U), y2 = dot(i + 6, U); if (min(y0, y1, y2) > h || max(y0, y1, y2) < -h) continue;
      const z0 = dot(i, D), z1 = dot(i + 3, D), z2 = dot(i + 6, D), k = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0); if (abs(k) < 1e-12) continue;
      for (let r = 0; r <= N; r++) for (let c = 0; c <= N; c++) { const x = w * ((2 * c) / N - 1) - x0, y = h * ((2 * r) / N - 1) - y0, s = (x * (y2 - y0) - y * (x2 - x0)) / k, t = (y * (x1 - x0) - x * (y1 - y0)) / k; if (s < 0 || t < 0 || s + t > 1) continue; const z = z0 + (z1 - z0) * s + (z2 - z0) * t, j = r * (N + 1) + c; if (z > best[j]) best[j] = z; }
    }
    // the best soft bowl z = k0 + k1 x + k2 y + k3 xx + k4 xy + k5 yy through all of it
    const A = Array.from({ length: 6 }, () => new Float64Array(7)), pts = []; for (let r = 0; r <= N; r++) for (let c = 0; c <= N; c++) { const x = (2 * c) / N - 1, y = (2 * r) / N - 1, z = best[r * (N + 1) + c]; if (z < 0 || x * x + y * y > 1.25) continue; const b = [1, x, y, x * x, x * y, y * y]; pts.push([b, z]); for (let i = 0; i < 6; i++) { for (let j = 0; j < 6; j++) A[i][j] += b[i] * b[j]; A[i][6] += b[i] * z; } }
    for (let i = 0; i < 6; i++) { A[i][i] += 1e-6; for (let j = 0; j < 6; j++) if (j !== i) { const f = A[j][i] / A[i][i]; for (let c = i; c < 7; c++) A[j][c] -= f * A[i][c]; } } const K = A.map((r, i) => r[6] / r[i]), z = (x, y) => { x /= w; y /= h; return K[0] + K[1] * x + K[2] * y + K[3] * x * x + K[4] * x * y + K[5] * y * y; };
    let gap = 0; for (const [b, d] of pts) gap = max(gap, d - b.reduce((s, v, i) => s + v * K[i], 0)); gap = min(gap, 0.02) + (q.up || 0);
    return { gap, D, on: (x, y, d) => { const t = 1e-3, sx = (z(x + t, y) - z(x - t, y)) / (2 * t), sy = (z(x, y + t) - z(x, y - t)) / (2 * t), l = hypot(sx, sy, 1), k = z(x, y) + d / l, X = x - (sx * d) / l, Y = y - (sy * d) / l; return [O[0] + Rt[0] * X + U[0] * Y + D[0] * k, O[1] + Rt[1] * X + U[1] * Y + D[1] * k, O[2] + Rt[2] * X + U[2] * Y + D[2] * k]; } };
  }

  // exactly along his body, like his clothes
  const along = (q, K) => { const a0 = q.a || 0, r = K.rad(q.y) + q.skin; return { gap: 0, hint: (p) => [p[0], 0, p[2]], on: (x, y, d) => K.on(a0 - x / r, q.y + y, q.skin + d) }; };
  // flat, like a pin on his fur
  const stiff = (q, K) => { const a = q.a || 0, e = 0.02, P = K.on(a, q.y, q.up || 0), X = V.norm(V.sub(K.on(a - e, q.y, 0), K.on(a + e, q.y, 0))), Y0 = V.sub(K.on(a, q.y + e, 0), K.on(a, q.y - e, 0)), N0 = V.norm(V.cross(X, Y0)), N = N0[0] * P[0] + N0[2] * P[2] < 0 ? V.mul(N0, -1) : N0, Y = V.norm(V.cross(N, X)), U = Y[1] < 0 ? V.mul(Y, -1) : Y; return { gap: 0, hint: () => N, on: (x, y, d) => [0, 1, 2].map((i) => P[i] + X[i] * x + U[i] * y + N[i] * d) }; };
  // on soft cloth: x across, y down along it, height off it; js/mouse.js bends it with the cloth every frame
  const loose = (q) => ({ gap: 0, hint: () => [0, 0, 1], on: (x, y, d) => [x, q.y - y, d] });

  // ---- the scarf: one broad end, its pattern knitted in ----
  const SC = (MC.SCARF = { len: 0.6, wide: 0.132, w: (u) => { const t = min(1, max(0, u) / 0.42); return 0.082 + 0.05 * t * t * (3 - 2 * t); } });
  function* knitted(q, n, K) {
    const W = 512, H = 1024, COLS = 34, ROWS = 70, L = MC.rankShapes(n), px = new Uint8Array(W * H * 4), ln = new Uint8Array(W * H * 4), rgb = (h) => MC.col(h).slice(0, 3).map((v) => v * 255), TEAL = rgb('#12c4b4'), WOOL = rgb('#fffaf2'), CREAM = rgb('#fff0cf');
    const inside = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if (P[i][1] > y !== P[j][1] > y && x < ((P[j][0] - P[i][0]) * (y - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; }, S = L.map((s) => [swell(s.p, 0.03), s.hole && swell(s.hole, -0.02)]), star = (x, y) => S.some(([p, h]) => inside(p, x, y) && !(h && inside(h, x, y)));
    // every stitch is a V of two leaves; each leaf has one colour
    const leaf = new Map(), hue = (c, side, r) => { const k = (c * 2 + side) * 1000 + r; let v = leaf.get(k); if (v === undefined) { const x = ((c + 0.25 + 0.5 * side) / COLS - 0.5) * 2 * SC.wide, y = ((r + 0.5 - 0.25) / ROWS) * SC.len, u = y / SC.len; v = star(x / q.r, (q.y - y) / q.r) ? 1 : (u > 0.855 && u < 0.9) || u > 0.945 ? 2 : 0; leaf.set(k, v); } return v; }, HT = new Float32Array(W * H);
    for (let j = 0; j < H; j++) { if (j % 64 === 0) yield; for (let i = 0; i < W; i++) { const X = (i / W) * COLS, c = Math.floor(X), f = X - c, side = f < 0.5 ? 0 : 1, m = side ? (f - 0.5) * 2 : 1 - f * 2, Y = (j / H) * ROWS + m * 0.85 - 0.25, r = Math.floor(Y), t = Y - r, a = 1 - abs(m * 2 - 1) ** 2.6, b = 1 - abs(t * 2 - 1) ** 2.2, h = Math.sqrt(max(0, a * b)), o = j * W + i, C = [TEAL, WOOL, CREAM][hue(c, side, r)], twist = 0.03 * sin((t * 2.2 + m) * 9), k = 0.6 + 0.4 * h + twist; HT[o] = h; for (let z = 0; z < 3; z++) px[o * 4 + z] = min(255, C[z] * (C === TEAL ? k : 0.42 + 0.62 * k)); px[o * 4 + 3] = 96; } }
    yield; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const o = j * W + i, g = (d, e) => HT[max(0, min(H - 1, j + e)) * W + ((i + d + W) % W)], x = (g(-1, 0) - g(1, 0)) * 1.5, y = (g(0, -1) - g(0, 1)) * 1.5, l = hypot(x, y, 1); ln[o * 4] = 127.5 + (127.5 * x) / l; ln[o * 4 + 1] = 127.5 + (127.5 * y) / l; ln[o * 4 + 2] = HT[o] * 255; }
    yield; const g = { p: [], n: [], c: [], uv: [], i: [], flat: true, coat: { W, H, colour: px, lean: ln } }, put = (x, y, h, N, u, v) => { g.p.push(x, y, h); g.n.push(...N); g.c.push(1, 1, 1, 0); g.uv.push(u, v); return g.p.length / 3 - 1; }, NX = 20, NY = 30;
    for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const u = j / NY, c = -cos((i / NX) * PI), w = SC.w(u), e = Math.sqrt(max(0, 1 - c * c)); const f = 0.006 * max(0, 1 - u / 0.5) ** 0.7, z = 7.2 * c + 1.1; /* soft folds where it comes over the ring, gone further down */ put(c * w, u * SC.len, 0.002 + 0.004 * e + f * (1 + cos(z)) * e, V.norm([c * abs(c) ** 5 + ((f * 7.2) / w) * sin(z), 0, e + 0.05]), 0.5 + (0.5 * c * w) / SC.wide * 0.998, u * 0.998); }
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const o = j * (NX + 1) + i; g.i.push(o, o + 1, o + NX + 2, o, o + NX + 2, o + NX + 1); }
    // the fringe
    for (let k = 0; k < 10; k++) { const x0 = ((k + 0.5) / 10 - 0.5) * 2 * SC.wide * 0.93, l = 0.052 + 0.006 * sin(k * 2.3), lean = 0.1 * sin(k * 4.1), id = []; for (let j = 0; j <= 4; j++) for (let i = 0; i <= 6; i++) { const t = j / 4, a = (i / 6) * T, r = 0.0105 * (t < 0.1 ? 0.8 : 1 + 0.15 * t) * (j === 4 ? 0.35 : 1); id.push(put(x0 + l * lean * t + cos(a) * r, SC.len - 0.006 + l * t, sin(a) * r - 0.004, [cos(a), j === 4 ? 0.6 : 0, sin(a)], 0.5 + (0.06 * i) / 6, 0.955 + 0.035 * t)); } for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) { const o = j * 7 + i; g.i.push(id[o], id[o + 1], id[o + 8], id[o], id[o + 8], id[o + 7]); } }
    void K; g.i = new Uint16Array(g.i); return g;
  }

  const places = new Map();
  MC.rankSide = (acc) => (/^(cape|sc1)$/.test(acc.rank.on) || abs(acc.rank.a || 0) > 2 ? (acc.rank.on === 'hat' ? 'behind' : 'back') : acc.rank.on); // where to look for it
  // the symbol of rank n (1 .. 5) for this outfit, in the coordinates of its hat, of his body or of the soft cloth
  MC.rankGeom = function (acc, n, K) {
    const q = acc.rank; if (q.on === 'sc1') return knitted(q, n, K); const soft = q.on === 'cape', at = soft ? loose(q) : q.lay ? { gap: 0, hint: q.out, on: q.lay } : q.skin !== undefined ? along(q, K) : q.stiff ? stiff(q, K) : places.get(acc.id) || place(q, acc.geom(K)); if (q.on === 'hat' && !q.lay) { places.set(acc.id, at); at.hint = () => at.D; }
    const g = G.empty(), shut = (L) => (i, h) => { const m = L.length, a = L[i % m], b = L[(i + 1) % m]; return [a[0] + (b[0] - a[0]) * h, a[1] + (b[1] - a[1]) * h]; };
    // from the outline to the middle, or to the edge of the hole. up: how far it stands out, round: over how much of the way it rises
    const fill = (P, H, c, up, base, round) => { const m = P.length; if (!H) { H = [0, 0]; for (const p of P) { H[0] += p[0] / m; H[1] += p[1] / m; } } const ring = Array.isArray(H[0]), A1 = shut(P), B1 = ring ? shut(H) : null; G.into(g, K.surf(m * 2, ring ? 10 : 8, (u, v) => { const s = (((u % 1) + 1) % 1) * m, i = min(m - 1, Math.floor(s)), A = A1(i, s - i), B = ring ? B1(i, s - i) : H, k = ring ? v : v * v * 0.55 + v * 0.45, e = up ? (ring ? 1 - abs(2 * v - 1) ** 3 : 1 - max(0, 1 - k / round) ** 2.4) : 0; return at.on((A[0] + (B[0] - A[0]) * k) * q.r, (A[1] + (B[1] - A[1]) * k) * q.r, base + up * max(0, e) ** 0.6); }, c, at.hint)); };
    const line = (L, w, c, base) => G.into(g, G.tube(L.map(([x, y]) => at.on(x * q.r, y * q.r, base)), typeof w === 'function' ? (t) => w(t) * q.r : w * q.r, c, 7));
    let base = at.gap + (q.high === 0 ? 0.0012 : 0.0012) + (soft ? 0.004 : 0);
    if (q.pin) { const [R, c] = q.pin, ring = (r) => { const L = []; for (let i = 0; i < 48; i++) L.push([(cos((i / 48) * T) * r) / q.r, (sin((i / 48) * T) * r) / q.r]); return L; }; fill(ring(R), null, K.cloth(c, 'PLASTIC'), 0.0155, base - 0.004, 0.34); base += 0.0112; }
    const k = (q.high ?? 1) * (q.r / 0.098), F = q.fill || GOLD, E = q.edge === undefined ? EDGE : q.edge, w = q.line || LINE, lift = q.high === 0 ? 0 : 1;
    if (q.more) q.more(n, { line, fill, base, G, K, g, at, T });
    for (const s of MC.rankShapes(n)) { const small = s.p.length < 20; if (E) fill(swell(s.p, w), s.hole ? swell(s.hole, -w) : null, E, lift * (0.004 * k + 0.0005), base, 0.3); fill(s.p, s.hole, F, lift * (0.0125 * k + 0.0005), base + (E && !lift ? 0.0007 : 0), small ? 0.8 : 0.45); }
    if (soft) { const m = g.p.length / 3; return { p: g.p, n: g.n, c: g.c, i: (m > 65535 ? Uint32Array : Uint16Array).from({ length: m }, (_, i) => i), flat: true }; }
    return g;
  };
})();
