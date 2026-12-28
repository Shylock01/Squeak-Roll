// hazards.js: everything in a race that moves, blocks, blows, bounces or carries him. Pure logic plus drawing, no DOM.
//
//   haz = MC.createHazards(course, map.hazards)     each entry { t: 'kind', s, ... }, or your own object with the fields of a "thing" below
// All movement depends only on haz.t (seconds since GO) so races are fair and can be learned by heart.
//
// A thing: { s0, s1 (the stretch of road it matters for), hit?(q, t, st), ground?(s, d, y, t), wall?(s, d, y, t), mod?(st, t, dt), step?(dt, t, sim), draw?(r, t, near), reset?() }
//   hit     q = { x, y, z } his wheel's foot, in the room. Return false, or { x, z } = the way he is knocked (length is strength, about 1)
//   ground  height of something to stand on at road position (s, d), or -Infinity
//   wall    true if closed there
(function () {
  const MC = (globalThis.MC = globalThis.MC || {}), PI = Math.PI, TAU = PI * 2;
  const cl = (v, a, b) => (v < a ? a : v > b ? b : v), sm = (t) => t * t * (3 - 2 * t), frac = (v) => v - Math.floor(v), lerp = (a, b, t) => a + (b - a) * t;
  // his body: the wheel and himself on top, as two balls
  const BODY = [[0.85, 0.72], [2.15, 0.45]];
  let probe = null; const note = (s) => { probe.push(s); return false; }; // while probing, a thing's hit() only tells which shapes it is made of
  const near = {
    ball(q, x, y, z, r) { if (probe) return note({ k: 'ball', x, y, z, r }); for (const [h, b] of BODY) { const dx = q.x - x, dy = q.y + h - y, dz = q.z - z; if (dx * dx + dy * dy + dz * dz < (r + b) * (r + b)) return true; } return false; },
    rod(q, a, b, r) { if (probe) return note({ k: 'rod', x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, z: (a[2] + b[2]) / 2, a, b, r }); for (const [h, w] of BODY) { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], k = cl(((q.x - a[0]) * ux + (q.y + h - a[1]) * uy + (q.z - a[2]) * uz) / (ux * ux + uy * uy + uz * uz || 1), 0, 1), dx = a[0] + ux * k - q.x, dy = a[1] + uy * k - q.y - h, dz = a[2] + uz * k - q.z; if (dx * dx + dy * dy + dz * dz < (r + w) * (r + w)) return true; } return false; },
    // box: middle, half sizes along its own right, up and forward, heading h
    box(q, x, y, z, hx, hy, hz, h) { if (probe) return note({ k: 'box', x, y, z, hx, hy, hz, h }); const c = Math.cos(h), s = Math.sin(h); for (const [e, b] of BODY) { const dx = q.x - x, dy = q.y + e - y, dz = q.z - z, u = Math.max(0, Math.abs(dx * c + dz * s) - hx), v = Math.max(0, Math.abs(dy) - hy), w = Math.max(0, Math.abs(dx * s - dz * c) - hz); if (u * u + v * v + w * w < b * b) return true; } return false; },
  };
  // The shapes as solid bodies. closest(): the nearest point of a shape to p and the way out; top(): its upper side at x, z, or -Infinity
  function closest(o, x, y, z) {
    let cx = o.x, cy = o.y, cz = o.z, r = o.r || 0;
    if (o.k === 'rod') { const { a, b } = o, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], k = cl(((x - a[0]) * ux + (y - a[1]) * uy + (z - a[2]) * uz) / (ux * ux + uy * uy + uz * uz || 1), 0, 1); cx = a[0] + ux * k; cy = a[1] + uy * k; cz = a[2] + uz * k; o.at = k; }
    else if (o.k === 'box') {
      const c = Math.cos(o.h), s = Math.sin(o.h), dx = x - o.x, dz = z - o.z, u = dx * c + dz * s, v = y - o.y, w = dx * s - dz * c, U = cl(u, -o.hx, o.hx), V = cl(v, -o.hy, o.hy), W = cl(w, -o.hz, o.hz);
      if (U === u && V === v && W === w) { const eu = o.hx - Math.abs(u), ew = o.hz - Math.abs(w), q = eu < ew ? [Math.sign(u) || 1, 0] : [0, Math.sign(w) || 1]; return { nx: q[0] * c + q[1] * s, ny: 0, nz: q[0] * s - q[1] * c, gap: -Math.min(eu, ew) }; }
      cx = o.x + U * c + W * s; cy = o.y + V; cz = o.z + U * s - W * c;
    }
    const dx = x - cx, dy = y - cy, dz = z - cz, d = Math.hypot(dx, dy, dz) || 1e-6; return { nx: dx / d, ny: dy / d, nz: dz / d, gap: d - r };
  }
  function top(o, x, z) {
    if (o.k === 'ball') { const d = Math.hypot(x - o.x, z - o.z); return d < o.r * 0.85 ? o.y + Math.sqrt(o.r * o.r - d * d) : -Infinity; }
    if (o.k === 'box') { const c = Math.cos(o.h), s = Math.sin(o.h), dx = x - o.x, dz = z - o.z; return Math.abs(dx * c + dz * s) < o.hx + 0.25 && Math.abs(dx * s - dz * c) < o.hz + 0.25 ? o.y + o.hy : -Infinity; }
    const { a, b } = o, ux = b[0] - a[0], uz = b[2] - a[2], l = ux * ux + uz * uz; if (l < 0.01) return Math.hypot(x - a[0], z - a[2]) < o.r + 0.1 ? Math.max(a[1], b[1]) + o.r : -Infinity;
    const k = cl(((x - a[0]) * ux + (z - a[2]) * uz) / l, 0, 1), d = Math.hypot(a[0] + ux * k - x, a[2] + uz * k - z); return d < o.r + 0.2 ? a[1] + (b[1] - a[1]) * k + Math.sqrt(Math.max(0, o.r * o.r - d * d)) : -Infinity;
  }
  const KINDS = (MC.HAZARDS = {}); MC.touching = near;

  MC.createHazards = function (course, list = []) {
    const { G, M } = MC, H = { t: 0, course, things: [], got: new Set(), items: 0, near, sm, frac, lerp, cl };
    // helpers for things: a place on the road as a matrix (x right, y up, -z forward), and shared models
    H.at = (s, d = 0, up = 0, turn = 0) => { const a = course.at(s, d); return M.mul(M.t(a.x, a.y + up, a.z), M.ry(-a.h - turn)); };
    H.spot = (s, d = 0, up = 0) => { const a = course.at(s, d); return [a.x, a.y + up, a.z]; };
    const shelf = new Map(), own = []; H.model = (r, key, make) => { let m = shelf.get(key); if (!m) { m = r.mesh(MC.recolor ? MC.recolor(make()) : make()); shelf.set(key, m); own.push([r, m]); } return m; };
    H.crowd = (r, key, make) => { let m = shelf.get(key); if (!m) { m = r.crowd(...make()); shelf.set(key, m); own.push([r, m]); } m.count = 0; return m; }; // many of one shape in one draw (R.crowd in js/gfx.js)
    H.prop = (r, name, opts = {}) => H.model(r, name + JSON.stringify(opts), () => { const p = MC.props[name](opts), g = G.empty(); for (const f of ['matte', 'gloss', 'metal']) if (p[f]) G.into(g, p[f]); return g; });
    H.look = { gloss: 0.35, shine: 40, rim: 0.3, mat: MC.MAT ? MC.MAT.PLASTIC : 0 };
    H.across = (s, k) => { const a = course.at(s); return { x: Math.cos(a.h) * k, z: Math.sin(a.h) * k }; };
    H.along = (s, k) => { const a = course.at(s); return { x: Math.sin(a.h) * k, z: -Math.cos(a.h) * k }; };
    H.emit = () => {}; // set by the race
    for (const q of list) { const th = q.t ? KINDS[q.t]?.(H, q, course) : typeof q === 'function' ? q(H, course) : q; if (!th) throw new Error('no such hazard: ' + q.t); th.s0 ??= (q.s ?? 0) - 2; th.s1 ??= (q.s ?? 0) + 2; th.spec = q; H.things.push(th); }
    H.reset = () => { H.t = 0; H.items = 0; H.got.clear(); for (const q of H.things) q.reset?.(); };
    const by = (s, pad = 0) => H.things.filter((q) => s > q.s0 - pad && s < q.s1 + pad);
    H.step = (dt, sim) => { H.t += dt; H.who = sim.st; for (const q of H.things) q.step?.(dt, H.t, sim); };
    H.hits = (q, s, t = H.t, st = null) => { for (const h of H.things) if (h.hit && s > h.s0 && s < h.s1) { const k = h.hit(q, t, st); if (k) return { ...k, thing: h }; } return null; };
    // what an obstacle is made of right now, each piece with its speed (v: x, y, z per second)
    const O = { x: 0, y: 0, z: 0 }, parts = (h, t) => { probe = []; const p = probe; try { h.hit(O, t, null); } finally { probe = null; } return p; }, STEP = 1 / 120;
    H.solid = (h, t = H.t) => {
      if (h.solidT === t) return h.solidP; const now = parts(h, t), was = now.length ? parts(h, t - STEP) : [];
      for (const o of now) { let b = null, bd = 1; for (const q of was) if (q.k === o.k) { const d = Math.hypot(q.x - o.x, q.y - o.y, q.z - o.z); if (d < bd) { bd = d; b = q; } } o.v = b ? [(o.x - b.x) / STEP, (o.y - b.y) / STEP, (o.z - b.z) / STEP] : [0, 0, 0]; if (o.k === 'rod' && b) o.ends = [0, 1, 2].map((i) => [(o.a[i] - b.a[i]) / STEP, (o.b[i] - b.b[i]) / STEP]); }
      h.solidT = t; h.solidP = now; return now;
    };
    const speedAt = (o) => (o.ends && o.at !== undefined ? o.ends.map(([p, q]) => p + (q - p) * o.at) : o.v);
    const hitters = (s, pad = 0.6) => H.things.filter((h) => h.hit && !h.deadly && s > h.s0 - pad && s < h.s1 + pad);
    // the upper side of an obstacle he can stand on at road position (s, d), not more than a small lip above y
    H.topAt = (s, d, y, t = H.t) => { let best = null; const L = hitters(s); if (!L.length) return null; const p = course.at(s, d); for (const h of L) for (const o of H.solid(h, t)) { const g = top(o, p.x, p.z); if (g <= y + 0.3 && g > y - 6 && (!best || g > best.y)) { closest(o, p.x, g, p.z); best = { y: g, v: speedAt(o), thing: h }; } } return best; };
    // everything touching him: { nx, ny, nz: the way out, depth, v: speed of the thing there }, or { shove: {x, z} } for things without a shape
    H.touches = (st) => {
      const out = []; for (const h of hitters(st.s, 0)) {
        const P = H.solid(h); if (!P.length) { const k = h.hit({ x: st.x, y: st.y, z: st.z }, H.t, st); if (k) out.push({ shove: k, thing: h }); continue; }
        for (const o of P) { const up = top(o, st.x, st.z); if (up > -1e6 && up <= st.y + 0.32) continue; /* he is on it or above it */ let b = null; for (const [e, r] of H.body || BODY) { const c = closest(o, st.x, st.y + e, st.z), depth = r - c.gap; if (depth > 0 && (!b || depth > b.depth)) b = { ...c, depth, v: speedAt(o), o, thing: h }; } if (b) out.push(b); }
      } return out;
    };
    // everything touching a ball of radius r (a thing that rolls along with him, not himself): { nx, ny, nz: the way out, depth, v: speed there }
    H.contacts = (x, y, z, r, s) => { const out = []; for (const h of hitters(s, r)) for (const o of H.solid(h)) { const c = closest(o, x, y, z), depth = r - c.gap; if (depth > 0) out.push({ ...c, depth, v: speedAt(o), thing: h }); } return out; };
    H.holds = () => H.things.some((h) => h.holds && h.holds()); // something still has to be brought over the line
    H.fatal = (q, s, st) => { for (const h of H.things) if (h.deadly && h.hit && s > h.s0 && s < h.s1) { const k = h.hit(q, H.t, st); if (k) return k; } return null; };
    H.ground = (s, d, y, t = H.t) => { let g = H.topAt(s, d, y, t)?.y ?? -Infinity; for (const h of H.things) if (h.ground && s > h.s0 - 3 && s < h.s1 + 3) { const v = h.ground(s, d, y, t); if (v <= y + 0.6) g = Math.max(g, v); } return g; };
    H.level = (s) => { let g = Infinity; for (const h of H.things) if (h.low !== undefined && s > h.s0 - 3 && s < h.s1 + 3) g = Math.min(g, h.low); return g; };
    H.wall = (s, d, y, t = H.t) => H.things.find((h) => h.wall && s > h.s0 && s < h.s1 && h.wall(s, d, y, t)) || null;
    H.carry = (st, dt) => { for (const h of H.things) if (h.carry && st.s > h.s0 - 3 && st.s < h.s1 + 3) { const k = h.carry(st, H.t, dt); if (k) return k; }
      const q = H.topAt(st.s, st.d, st.y); if (!q || Math.abs(q.y - st.y) > 0.3 || (course.isSolid(st.s) && Math.abs(st.d) < course.halfW(st.s) && q.y < course.yAt(st.s) + 0.1)) return null; const a = course.at(st.s), c = Math.cos(a.h), n = Math.sin(a.h), k = 0.5 * dt; return { s: (q.v[0] * n - q.v[2] * c) * k, d: (q.v[0] * c + q.v[2] * n) * k, y: q.y }; };
    H.mods = (st, dt) => { for (const h of by(st.s)) h.mod?.(st, H.t, dt); };
    H.draw = (r, t) => { const e = r.cam.eye; for (const h of H.things) { if (!h.draw) continue; const a = course.at(cl((h.s0 + h.s1) / 2, 0, course.length)), d = Math.hypot(a.x - e[0], a.y - e[1], a.z - e[2]) - (h.s1 - h.s0) / 2, far = h.far || 150; if (d > far) continue; r.fade = cl((far - d) / 30, 0, 1); h.draw(r, H.t, d, t); r.fade = 1; } };
    H.dispose = () => { for (const q of H.things) q.dispose?.(); for (const [r, m] of own.splice(0)) r.free(m); shelf.clear(); };
    return H;
  };

  const col = (c) => MC.col(c), TIN = () => ({ gloss: 0.6, shine: 50, rim: 0.4 });

  // ---- toy cars that jump across the road from a side track ----
  // { t:'cars', s, every: 4, speed: 15, side: 1 (comes from the right) | -1, first: 0, high: 0.5, len: 26 (how far the side track reaches; shorter where it would cross other road), color, count: 1 (cars in a row, one every `space` seconds: 0.8), size: 1 }
  KINDS.cars = (H, o, c) => {
    const every = o.every ?? 4, v = o.speed ?? 15, side = o.side ?? 1, sz = o.size ?? 1, n = o.count ?? 1, space = o.space ?? 0.8, a = c.at(o.s), W = a.halfW, L = o.len ?? 26, fly = W + 2.6, lead = L / v, cols = o.color ? [].concat(o.color) : ['#ff4f5e', '#3a8dff', '#ffd23f', '#3ddc97'];
    // place of car k at time t, as distance d across the road (from +L to -L on its own way) or null
    const where = (t, k) => { const p = (t - (o.first ?? 0) - k * space + lead) / every, i = Math.floor(p), d = -L + frac(p) * every * v; return d > L || (i < 0) ? null : { d, i: (((i * n + k) % cols.length) + cols.length) % cols.length }; };
    const rise = (d) => { const q = Math.abs(d); return q < fly ? 0.15 + (o.high ?? 0.5) + (1 - (q / fly) ** 2) * 1.15 : q < fly + 5 ? 0.15 + (o.high ?? 0.5) * sm(1 - (q - fly) / 5) : 0.15; };
    const pos = (q) => { const d = q.d * -side, p = c.at(o.s, d); return [p.x, a.y - 0.35 + rise(q.d), p.z, q]; };
    const slope = (d) => Math.atan2(rise(d + 0.3) - rise(d - 0.3), 0.6);
    const track = () => { const { G, M } = MC, g = G.empty(), A = col(o.track || '#ff7a3c'), B = col('#fff6e0'); for (const sg of [1, -1]) for (let i = 0; i < 20; i++) { const q = (k) => { const d = fly + ((L - fly) * k) / 20; return [sg * d, -0.55 + rise(d), d]; }, p = q(i), r = q(i + 1), w = 1.25 * sz; for (const [z0, z1, h, k] of [[-w, w, 0, i % 4 === 1 ? B : A], [-w - 0.25, -w, 0.35, A], [w, w + 0.25, 0.35, A]]) { G.into(g, G.quad([p[0], p[1] + h, z1], [r[0], r[1] + h, z1], [r[0], r[1] + h, z0], [p[0], p[1] + h, z0], k)); G.into(g, G.quad([p[0], p[1] - 0.3, z0], [r[0], r[1] - 0.3, z0], [r[0], r[1] + h, z0], [p[0], p[1] + h, z0], k)); G.into(g, G.quad([p[0], p[1] - 0.3, z1], [r[0], r[1] - 0.3, z1], [r[0], r[1] + h, z1], [p[0], p[1] + h, z1], k)); } } return g; };
    return { s0: o.s - 3.4 * sz, s1: o.s + 3.4 * sz, far: 130, low: undefined,
      hit(q, t) { for (let k = 0; k < n; k++) { const w = where(t, k); if (!w || Math.abs(w.d) > W + 4) continue; const p = pos(w); if (near.box(q, p[0], p[1] + 0.65 * sz, p[2], 1.35 * sz, 0.6 * sz, 0.8 * sz, a.h)) return H.across(o.s, -side); } return false; },
      step(dt, t, sim) { for (let k = 0; k < n; k++) { const u = where(t, k), w = where(t - dt, k); const at = -Math.min(fly + 9, L - 1); if (u && w && u.d > at && w.d <= at && Math.abs(sim.st.s - o.s) < 40) H.emit('honk'); } },
      draw(r, t) { const { M } = MC, m = H.at(o.s); r.draw(H.model(r, 'cartrack' + [W, L, sz, o.track, o.high].join(), track), m, H.look); let hot = 0;
        for (let k = 0; k < n; k++) { const w = where(t, k); if (!w) continue; if (w.d < 0 && w.d > -fly - 12) hot = 1; const p = pos(w), y = MC.V ? p[1] : 0; r.draw(H.model(r, 'car' + cols[w.i], () => MC.toyCar(cols[w.i])), M.mul(M.t(p[0], y, p[2]), M.ry(-a.h + (side > 0 ? PI / 2 : -PI / 2)), M.rx(slope(w.d)), M.s(sz * Math.max(0.01, sm(cl((L - Math.abs(w.d)) / 2.4, 0, 1))))), TIN()); /* they grow in and out at the ends of the track */ }
        const on = hot && frac(t * 5) < 0.55; for (const sg of [1, -1]) { const p = c.at(o.s - 2.6 * sz, sg * (W + 0.7)); r.draw(H.model(r, 'lamp-post', lampPost), M.t(p.x, a.y, p.z), H.look); r.sprite(p.x, a.y + 2.75, p.z, on ? 1.3 : 0.45, on ? '#ff4a3c' : '#7a2a30', on ? 0.8 : 0.5, 0); if (on) r.light(p.x, a.y + 2.75, p.z, 9, '#ff5a4a', 1.4); }
      } };
  };
  const lampPost = () => { const { G, M } = MC, g = G.xf(G.cyl(0.09, 0.13, 2.6, '#ffffff', 10), M.t(0, 1.3, 0)); G.into(g, G.xf(G.sphere(0.3, '#ff5a4a', 14, 10), M.t(0, 2.75, 0))); G.into(g, G.xf(G.cyl(0.34, 0.34, 0.12, '#3b2f63', 14), M.t(0, 2.45, 0))); return g; };
  MC.toyCar = (c) => { // 2.7 long, 1.6 wide, nose towards -z, wheels on y = 0
    const { G, M } = MC, g = G.empty(), C = col(c), D = MC.mix(C, '#2a1840', 0.25), box = (w, h, d, k, x, y, z, r = 0.16) => G.into(g, G.xf((G.bevel || G.box)(w, h, d, G.bevel ? r : k, G.bevel ? k : undefined), M.t(x, y, z)));
    const slab = (pts, w, k) => { const s = G.extrude(pts, w, k, k); G.into(g, G.xf(s, M.ry(PI / 2))); };
    slab([[-1.35, 0.3], [1.35, 0.3], [1.38, 0.62], [1.2, 0.82], [-1.25, 0.88], [-1.38, 0.6]], 1.4, C); slab([[-0.95, 0.84], [0.55, 0.82], [0.22, 1.32], [-0.62, 1.34]], 1.14, D); slab([[-0.78, 0.9], [0.42, 0.88], [0.18, 1.24], [-0.55, 1.25]], 1.2, col('#bfeaff'));
    for (const x of [-0.72, 0.72]) for (const z of [-0.85, 0.85]) { G.into(g, G.xf(G.cyl(0.36, 0.36, 0.3, '#2b2340', 18), M.mul(M.t(x, 0.36, z), M.rz(PI / 2), M.t(0, -0.0, 0)))); G.into(g, G.xf(G.cyl(0.19, 0.19, 0.33, '#ffe9a8', 12), M.mul(M.t(x, 0.36, z), M.rz(PI / 2)))); }
    for (const x of [-0.45, 0.45]) G.into(g, G.xf(G.sphere(0.13, [1, 0.96, 0.7, 0.8], 10, 8), M.t(x, 0.62, -1.34))); return g; };

  // ---- something heavy swinging across on a string ----  { t:'swing', s, every: 3 (there and back), wide (how far it swings, from the middle), long: 9, r: 1.1, look: 'ball'|'yoyo'|'bell' , phase: 0, color }
  KINDS.swing = (H, o, c) => {
    const a = c.at(o.s), wide = o.wide ?? a.halfW + 1.5, L = o.long ?? 9, r = o.r ?? 1.1, A = Math.asin(cl(wide / L, 0, 0.95)), w = TAU / (o.every ?? 3), ang = (t) => A * Math.sin(t * w + (o.phase ?? 0) * TAU), up = L + r + (o.clear ?? 0.15), pos = (t) => { const q = ang(t), p = c.at(o.s, Math.sin(q) * L); return [p.x, a.y + up - Math.cos(q) * L, p.z]; };
    return { s0: o.s - r - 1.6, s1: o.s + r + 1.6, hit(q, t) { const p = pos(t); return near.ball(q, p[0], p[1], p[2], r * 0.94) && H.across(o.s, Math.sign(Math.cos(t * w + (o.phase ?? 0) * TAU)) || 1); },
      draw(R, t) { const { G, M } = MC, m = M.mul(H.at(o.s, 0, up), M.rz(ang(t))); R.draw(H.model(R, 'string' + L, () => G.xf(G.cyl(0.07, 0.07, L, '#fff3d6', 8), M.t(0, -L / 2, 0))), m, H.look);
        const key = 'bob' + [o.look, o.color, r].join(); R.draw(H.model(R, key, () => { const C = o.color || '#ff5a7a'; if (o.look === 'yoyo') { const g = G.empty(); for (const s of [1, -1]) G.into(g, G.xf(G.lathe([[0, 0], [r, 0.02 * r], [r, 0.3 * r], [r * 0.7, 0.5 * r], [0, 0.52 * r]].reverse(), C, 32), M.mul(M.rz(-PI / 2 * s), M.t(0, 0.08 * r, 0)))); G.into(g, G.xf(G.cyl(r * 0.45, r * 0.45, 0.2 * r, '#ffffff', 18), M.rz(PI / 2))); return g; } return G.merge(G.sphere(r, (x, y) => col(Math.abs(y) < r * 0.24 ? '#ffffff' : C), 28, 20), G.xf(G.cyl(0.22, 0.3, 0.4, '#ffd23f', 14), M.t(0, r * 0.93, 0))); }), M.mul(m, M.t(0, -L, 0), M.ry(t * 1.2)), TIN());
      } };
  };

  // ---- balls rolling down the road towards him ----  { t:'balls', s (where they drop off the road), from (where they appear, further along), every: 3, speed: 7, r: 1, lanes: [-1.5, 1.5, 0], look: 'marble'|'ball', first }
  KINDS.balls = (H, o, c) => {
    const every = o.every ?? 3, v = o.speed ?? 7, r = o.r ?? 1, lanes = o.lanes ?? [0], run = (o.from - o.s) / v, cols = ['#5ad1ff', '#ff7ac0', '#8be36b', '#ffc23f', '#a98bff'];
    const each = (t, f) => { const n0 = Math.floor((t - (o.first ?? 0)) / every); for (let i = Math.max(0, n0 - Math.ceil(run / every) - 1); i <= n0; i++) { const a = t - (o.first ?? 0) - i * every; if (a < 0 || a > run + 0.9) continue; const s = o.from - v * Math.min(a, run), p = c.at(s, lanes[i % lanes.length]), over = Math.max(0, a - run), e = Math.min(1, a / 0.5); const k = f(p.x, p.y + r * e - 14 * over * over + (over ? 0 : 0), p.z, r * e, a, i, p); if (k) return k; } return false; };
    return { s0: o.s - 1.5, s1: o.from + 1.5, hit(q, t) { return each(t, (x, y, z, e, a) => a > 0.35 && near.ball(q, x, y, z, e * 0.92) && H.along(o.s, -1)); },
      draw(R, t) { const { G, M } = MC; each(t, (x, y, z, e, a, i, p) => { const C = cols[i % cols.length]; R.draw(H.model(R, 'marble' + C + (o.look || ''), () => G.sphere(1, (X, Y, Z) => { const w = Math.sin(X * 3 + Y * 4 + Z * 2.5); return o.look === 'ball' ? col(Math.abs(Y) < 0.22 ? '#ffffff' : C) : w > 0.55 ? col('#ffffff') : w < -0.6 ? MC.mix(C, '#2a1840', 0.3) : col(C); }, 30, 20)), M.mul(M.t(x, y, z), M.ry(-p.h), M.rx((v * a) / r), M.s(e)), { gloss: 0.8, shine: 60, rim: 0.5, mat: MC.MAT ? MC.MAT.CHINA : 0 }); }); } };
  };

  // ---- an arm turning round a post in the middle of the road ----  { t:'spin', s, d: 0, arms: 1 (2 = both ways), len, speed: 1.2 (turns the other way if < 0), y: 0.7 (height above the road), r: 0.3, look:'pencil'|'spoon'|'ruler', phase, color }
  KINDS.spin = (H, o, c) => {
    const a = c.at(o.s, o.d ?? 0), len = o.len ?? a.halfW + 0.6, w = o.speed ?? 1.2, y = a.y + (o.y ?? 0.7), r = o.r ?? 0.3, n = o.arms ?? 1, ang = (t, k) => (o.phase ?? 0) * TAU + t * w + (k / n) * TAU, end = (t, k) => [a.x + Math.cos(ang(t, k)) * len, y, a.z + Math.sin(ang(t, k)) * len];
    return { s0: o.s - len - 1, s1: o.s + len + 1, hit(q, t) { if (near.rod(q, [a.x, a.y, a.z], [a.x, a.y + 1.6, a.z], 0.4)) { const l = Math.hypot(q.x - a.x, q.z - a.z) || 1; return { x: ((q.x - a.x) / l) * 0.6, z: ((q.z - a.z) / l) * 0.6 }; } for (let k = 0; k < n; k++) if (near.rod(q, [a.x, y, a.z], end(t, k), r)) { const A = ang(t, k), s = Math.sign(w); return { x: -Math.sin(A) * s, z: Math.cos(A) * s }; } return false; },
      draw(R, t) { const { G, M } = MC; R.draw(H.model(R, 'hub' + o.color, () => G.merge(G.lathe([[0.75, 0], [0.75, 0.2], [0.42, 0.42], [0.36, 1.3], [0.5, 1.4], [0.42, 1.65], [0, 1.72]].reverse(), o.hub || '#7a5cff', 26), G.xf(G.sphere(0.2, '#ffd23f', 12, 8), M.t(0, 1.8, 0)))), M.t(a.x, a.y, a.z), TIN());
        const g = H.model(R, 'arm' + [o.look, o.color, len, r].join(), () => { const C = o.color || '#ffc629', q = (g, m) => G.xf(g, m ? M.mul(M.rz(-PI / 2), m) : M.rz(-PI / 2)); if (o.look === 'spoon') return G.merge(q(G.cyl(r * 0.7, r * 0.7, len - 1.2, '#dfe6ee', 10), M.t(0, (len - 1.2) / 2, 0)), G.xf(G.sphere(1, '#dfe6ee', 20, 14), M.mul(M.t(len - 0.8, 0, 0), M.s(1, 0.28, 0.7)))); if (o.look === 'ruler') return G.xf(G.box(len, r * 0.7, r * 3.2, C), M.t(len / 2, 0, 0)); return G.merge(q(G.cyl(r, r, len - 1, C, 6), M.t(0, (len - 1) / 2, 0)), q(G.cyl(0.07, r, 0.8, '#ffe2bd', 6), M.t(0, len - 0.6, 0)), q(G.cyl(0.01, 0.09, 0.28, '#3b2f63', 6), M.t(0, len - 0.1, 0))); });
        for (let k = 0; k < n; k++) R.draw(g, M.mul(M.t(a.x, y, a.z), M.ry(-ang(t, k))), H.look); } };
  };

  // ---- something that stamps down on the road ----  { t:'stomp', s, d: 0, w: (across), l: 3 (along), every: 2.4, down: 0.5 (share of the time it is down), phase, high: 5, look:'book'|'block'|'stamp', color }
  KINDS.stomp = (H, o, c) => {
    const a = c.at(o.s, o.d ?? 0), W = (o.w ?? a.halfW * 2 + 0.4) / 2, L = (o.l ?? 3) / 2, T = o.every ?? 2.4, dn = o.down ?? 0.45, hi = o.high ?? 5, tall = o.tall ?? 1.6;
    const lift = (t) => { const p = frac(t / T + (o.phase ?? 0)), up = 1 - dn; return p < up * 0.45 ? hi * sm(p / (up * 0.45)) : p < up * 0.85 ? hi + 0.12 * Math.sin(t * 40) * (p > up * 0.6 ? 1 : 0) : p < up ? hi * (1 - ((p - up * 0.85) / (up * 0.15)) ** 2) : 0; };
    return { s0: o.s - L - 1, s1: o.s + L + 1, hit(q, t) { const y = lift(t); return near.box(q, a.x, a.y + y + tall / 2, a.z, W, tall / 2, L, a.h) && (y < 0.3 ? H.along(o.s, (q.x - a.x) * Math.sin(a.h) - (q.z - a.z) * Math.cos(a.h) < 0 ? -0.7 : 0.7) : H.across(o.s, 0.8)); },
      step(dt, t, sim) { if (lift(t) < 0.02 && lift(t - dt) >= 0.02 && Math.abs(sim.st.s - o.s) < 30) H.emit('thump'); },
      draw(R, t) { const { G, M } = MC, C = o.color || '#ff6b6b', y = lift(t); R.draw(H.model(R, 'stomp' + [o.look, C, W, L, tall].join(), () => { const g = G.empty(), b = (w, h, d, k, x, Y, z) => G.into(g, G.xf(G.box(w, h, d, k), M.t(x, Y, z))); if (o.look === 'book') { b(W * 2, 0.22, L * 2, C, 0, 0.11, 0); b(W * 2, 0.22, L * 2, C, 0, tall - 0.11, 0); b(W * 2 - 0.4, tall - 0.44, L * 2 - 0.4, '#fff6e2', 0.1, tall / 2, 0); b(0.22, tall, L * 2, C, -W + 0.11, tall / 2, 0); b(W * 1.1, 0.06, L * 1.1, '#ffd23f', 0, tall + 0.02, 0); } else { b(W * 2, tall, L * 2, C, 0, tall / 2, 0); b(W * 2 + 0.12, 0.3, L * 2 + 0.12, '#ffffff', 0, 0.16, 0); b(0.7, 7, 0.7, '#d9e2ee', 0, tall + 3.5, 0); } return g; }), M.mul(M.t(a.x, a.y + y + 0.02, a.z), M.ry(-a.h)), { ...H.look, cast: true });
        const p = 1 - cl(y / hi, 0, 1); if (y > 0.05) R.draw(H.model(R, 'mark' + [W, L].join(), () => G.quad([-W, 0.05, L], [W, 0.05, L], [W, 0.05, -L], [-W, 0.05, -L], [1, 0.25, 0.25, 0.5])), H.at(o.s, o.d ?? 0), { alpha: 0.16 + 0.4 * p, cast: false, noShadow: true }); } };
  };

  // ---- a floating piece of road: over a gap in the road ----
  // { t:'plat', s (its middle at rest), d: 0, len: 5, w: 5, go: { s: 8, d: 0, y: 0 } (how far it travels there and back), every: 6, wait: 0.2 (share of the time it rests at each end) , phase, or instead of every: ride: 1.8 (it waits until he is on it, takes that many seconds to the other end, and comes back once he is off),
  //   drop: seconds after he lands on it before it falls (it is back 3 s later), beat: [on, off, offset] seconds it is there and gone, look: 'tray'|'book'|'block'|'cushion', color }
  KINDS.plat = (H, o, c) => {
    const len = (o.len ?? 5) / 2, w = (o.w ?? 5) / 2, go = o.go || {}, T = o.every ?? 6, wt = o.wait ?? 0.2, base = o.y !== undefined ? o.y : c.yAt(o.s); let fell = -1;
    const k = (t) => { if (!o.go) return 0; if (o.ride) return sm(t < H.t - 1e-6 ? was : now); let p = frac(t / T + (o.phase ?? 0)) * 2; const back = p >= 1; if (back) p -= 1; p = sm(cl((p - wt) / (1 - 2 * wt || 1), 0, 1)); return back ? 1 - p : p; };
    const beat = (t) => { if (!o.beat) return 1; const [on, off, ph = 0] = o.beat, p = (((t + ph) % (on + off)) + on + off) % (on + off); return p < on ? 1 : 0; };
    const soon = (t) => { if (!o.beat) return 0; const [on, off, ph = 0] = o.beat, p = (((t + ph) % (on + off)) + on + off) % (on + off); return p < on ? cl(1 - (on - p) / 0.5, 0, 1) : 0; };
    const sink = (t) => { if (fell < 0) return 0; const q = t - fell - o.drop; return q < 0 ? 0 : q < 3 ? 9 * q * q : 0; };
    const st = (t) => { const q = k(t), y = base + (go.y || 0) * q; return { s: o.s + (go.s || 0) * q, d: (o.d ?? 0) + (go.d || 0) * q, y: y - sink(t) }; };
    const lo = Math.min(0, go.s || 0), hi = Math.max(0, go.s || 0); let rode = false, now = 0, was = 0, onT = 0, offT = 9;
    return { s0: o.s + lo - len - 0.5, s1: o.s + hi + len + 0.5, low: base + Math.min(0, go.y || 0), plat: true, where: st, there: beat, half: [len, w], far: 140,
      ground(s, d, y, t) { if (!beat(t)) return -Infinity; const p = st(t); return Math.abs(s - p.s) < len && Math.abs(d - p.d) < w + 0.1 ? p.y : -Infinity; },
      carry(q, t, dt) { if (!beat(t)) return null; const p = st(t); if (Math.abs(q.s - p.s) > len + 0.1 || Math.abs(q.d - p.d) > w + 0.2 || Math.abs(q.y - p.y) > 0.25) return null; rode = true; if (o.drop !== undefined && fell < 0) { fell = t; H.emit('creak'); } const b = st(t - dt); return { s: p.s - b.s, d: p.d - b.d, y: p.y }; },
      step(dt, t, sim) { if (fell >= 0 && t - fell > o.drop + 3) fell = -1; if (!o.ride) return;
        const q = sim.st, p = st(t), over = Math.abs(q.s - p.s) < len + 0.3 && Math.abs(q.d - p.d) < w + 0.4 && q.y > p.y - 0.5 && q.phase !== 'fall' && q.phase !== 'rescue'; was = now; onT = rode ? onT + dt : 0; offT = over ? 0 : offT + dt; rode = false; // in a jump above it: it waits for him
        if (onT > 0.15) now = Math.min(1, now + dt / o.ride); else if (offT > 0.5) now = Math.max(0, now - dt / o.ride); }, reset() { fell = -1; now = was = onT = 0; offT = 9; rode = false; },
      mod(q) { if (!o.ride || !go.y || !onT || now > 0.97) return; const v = Math.max(1.2, Math.sqrt(28 * Math.max(0, o.s + len - 0.8 - q.s))); if (q.speed > v) q.speed = v; }, // a lift: he comes to a gentle stop before the wall in front of him
      draw(R, t) { const { G, M } = MC, on = beat(t), p = st(t), a = c.at(cl(p.s, 0, c.length), p.d), C = o.color || '#5ad1ff', warn = soon(t), sh = fell >= 0 && !sink(t) ? 0.06 * Math.sin(t * 50) : 0;
        const g = H.model(R, 'plat' + [o.look, C, len, w].join(), () => { const g = G.empty(), b = (x, h, z, k, X, Y, Z) => G.into(g, G.xf(G.box(x, h, z, k), M.t(X, Y, Z))), D = MC.mix(C, '#2a1840', 0.22), n = Math.max(2, Math.round(len)), m = Math.max(2, Math.round(w)); b(w * 2, 0.5, len * 2, D, 0, -0.3, 0); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) b((w * 2) / m - 0.06, 0.06, (len * 2) / n - 0.06, (i + j) % 2 ? C : MC.mix(C, '#ffffff', 0.45), -w + ((j + 0.5) * w * 2) / m, -0.03, -len + ((i + 0.5) * len * 2) / n); for (const s of [1, -1]) { b(0.16, 0.16, len * 2 + 0.16, '#ffffff', s * w, -0.05, 0); b(w * 2, 0.16, 0.16, '#ffffff', 0, -0.05, s * len); } return g; });
        const m = M.mul(M.t(a.x + sh, p.y, a.z), M.ry(-a.h)); if (on) R.draw(g, m, { ...H.look, alpha: warn > 0 && frac(t * 7) < 0.4 ? 0.55 : 1 }); else R.draw(g, m, { ...H.look, alpha: 0.13, cast: false }); } };
  };

  // ---- a fan blowing across ----  { t:'wind', s, len: 10, push: 5 (m/s², + pushes right), on: 2, off: 1.5, phase, from: 1|-1 }
  KINDS.wind = (H, o, c) => {
    const on = o.on ?? 1e9, off = o.off ?? 0, L = (o.len ?? 10) / 2, a = c.at(o.s), f = (t) => { if (on > 1e8) return 1; const p = ((t + (o.phase ?? 0) * (on + off)) % (on + off) + on + off) % (on + off); return p < on ? sm(cl(Math.min(p, on - p) / 0.35, 0, 1)) : 0; }; let v = 0; const dir = Math.sign(o.push ?? 5);
    return { s0: o.s - L, s1: o.s + L, wind: (t) => f(t) * (o.push ?? 5), reset() { v = 0; }, mod(st, t, dt) { v += (f(t) * (o.push ?? 5) * 0.55 - v) * Math.min(1, dt * 5); st.shove = (st.shove || 0) + v * (st.air ? 1.25 : 1); },
      draw(R, t) { const { G, M } = MC, D = -(dir) * (a.halfW + 7), p = c.at(o.s, D); R.draw(H.model(R, 'fanbody', () => G.merge(G.cyl(1.6, 2, 0.5, '#5ad1ff', 28), G.xf(G.cyl(0.35, 0.4, 3, '#ffffff', 14), M.t(0, 1.6, 0)), G.xf(G.torus(2.1, 0.16, '#ffffff', 32, 10), M.mul(M.t(0, 3.9, 0), M.rx(PI / 2))))), M.mul(M.t(p.x, a.y - 2.6, p.z), M.ry(-a.h + PI / 2)), H.look);
        R.draw(H.model(R, 'fanblades', () => { const g = G.xf(G.cyl(0.4, 0.4, 0.5, '#ff5a7a', 18), M.rx(PI / 2)); for (let i = 0; i < 4; i++) G.into(g, G.xf(G.box(0.7, 1.7, 0.08, '#ffd23f'), M.mul(M.rz((i * PI) / 2), M.t(0, 1, 0), M.ry(0.5)))); return g; }), M.mul(M.t(p.x, a.y + 1.3, p.z), M.ry(-a.h + PI / 2), M.rz(t * 14)), H.look);
        const k = f(t); if (k > 0.05) for (let i = 0; i < 16; i++) { const u = frac(t * 1.1 + i * 0.37), s = o.s + (frac(i * 0.618) - 0.5) * L * 2, q = c.at(s, D + dir * u * (a.halfW * 2 + 12)); R.sprite(q.x, a.y + 0.5 + frac(i * 0.31) * 2.6, q.z, 0.22, '#ffffff', 0.7 * k * Math.sin(PI * u), 0); } } };
  };

  // ---- a door across the road ----  { t:'door', s, every: 4, open: 0.5 (share open), phase, need: 3 (opens for good once he has this many stars instead), look:'gate'|'drawer', color }
  KINDS.door = (H, o, c) => {
    const a = c.at(o.s), W = a.halfW + 0.3, T = o.every ?? 4, op = o.open ?? 0.5; let k = 0;
    const f = (t) => { if (o.need) return k; const p = frac(t / T + (o.phase ?? 0)), e = 0.09; return p < op ? sm(cl(Math.min(p, op - p) / e, 0, 1)) : 0; };
    return { s0: o.s - 1.2, s1: o.s + 1.2, need: o.need, gone: f, reset() { k = 0; }, step(dt) { if (o.need && H.items >= o.need) { if (!k) H.emit('unlock'); k = Math.min(1, k + dt * 1.4); } }, wall(s, d, y, t) { return f(t) < 0.75 && y < a.y + 5; },
      draw(R, t) { const { G, M } = MC, C = o.color || '#a98bff', q = f(t); R.draw(H.model(R, 'dframe' + W, () => { const g = G.empty(); for (const s of [1, -1]) G.into(g, G.xf(G.box(0.7, 6, 0.9, '#ffffff'), M.t(s * (W + 0.35), 2.7, 0))); G.into(g, G.xf(G.box(W * 2 + 1.6, 0.9, 1, C), M.t(0, 6, 0))); return g; }), H.at(o.s), H.look);
        R.draw(H.model(R, 'dleaf' + C + W, () => { const g = G.empty(), n = 5; for (let i = 0; i < n; i++) G.into(g, G.xf(G.box((W * 2) / n - 0.08, 5.2, 0.35, i % 2 ? C : MC.mix(C, '#ffffff', 0.4)), M.t(-W + ((i + 0.5) * W * 2) / n, 2.6, 0))); return g; }), H.at(o.s, 0, -5.6 * q), H.look);
        if (o.need && q < 0.05) for (let i = 0; i < o.need; i++) { const p = c.at(o.s - 0.6, (i - (o.need - 1) / 2) * 0.9); R.sprite(p.x, a.y + 6.05, p.z, 0.42, i < H.items ? '#ffd23f' : '#5a4a7a', 1, 1); } } };
  };

  // ---- a springy pad ----  { t:'pad', s, d: 0, r: 1.8, up: 13 (take-off speed; 11 is a full jump), fwd: 0 (at least this fast forwards), color }
  KINDS.pad = (H, o, c) => {
    const r = o.r ?? 1.8, a = c.at(o.s, o.d ?? 0); let hit = -9;
    return { s0: o.s - r - 0.3, s1: o.s + r + 0.3, pad: true, reset() { hit = -9; }, mod(st, t) { if (st.air || Math.hypot(st.s - o.s, st.d - (o.d ?? 0)) > r || Math.abs(st.y - (o.y ?? a.y)) > 0.6) return; hit = t; st.launch = { vy: o.up ?? 13, fwd: o.fwd ?? 0 }; },
      draw(R, t) { const { G, M } = MC, C = o.color || '#ff7ac0', q = t - hit, sq = q < 0.5 ? 1 - 0.5 * Math.cos(q * 26) * Math.exp(-q * 7) : 1; R.draw(H.model(R, 'pad' + C + r, () => G.merge(G.lathe([[r, 0.02], [r + 0.12, 0.2], [r - 0.1, 0.36], [r - 0.34, 0.3]].reverse(), '#ffffff', 36), G.xf(G.lathe([[0, 0.42], [r * 0.4, 0.4], [r - 0.3, 0.27]], (x, y, z) => col(Math.hypot(x, z) < r * 0.42 ? '#ffffff' : C), 36), M.t(0, 0, 0)))), M.mul(M.t(a.x, o.y ?? a.y, a.z), M.s(1, Math.max(0.3, sq), 1)), H.look); } };
  };

  // ---- a stretch of road that is slippery or sticky ----  { t:'patch', s, len, d: 0, w (whole road if left out), kind:'slick'|'sticky', color }
  KINDS.patch = (H, o, c) => {
    const L = (o.len ?? 8) / 2, inside = (st) => !st.air && Math.abs(st.s - o.s) < L && (o.w === undefined || Math.abs(st.d - (o.d ?? 0)) < o.w / 2);
    return { s0: o.s - L, s1: o.s + L, patch: o.kind || 'slick', mod(st, t, dt) { if (!inside(st)) return; if (o.kind === 'sticky') st.cap = Math.min(st.cap ?? 99, o.cap ?? 4); else st.slick = 1; },
      draw(R) { const { G } = MC; R.draw(H.model(R, 'patch' + [o.s, L, o.w, o.d].join(), () => { const g = G.empty(), n = Math.ceil(L * 2), C = o.color || (o.kind === 'sticky' ? '#ff9ad0' : '#c9f2ff'), W = (s) => (o.w ? o.w / 2 : c.halfW(s) - 0.45), D = o.d ?? 0; for (let i = 0; i < n; i++) { const a = o.s - L + (i / n) * L * 2, b = o.s - L + ((i + 1) / n) * L * 2, w = (s) => W(s) * (o.w ? Math.sqrt(Math.max(0.05, 1 - ((s - o.s) / L) ** 4)) : 1), p = [H.spot(a, D - w(a), 0.045), H.spot(a, D + w(a), 0.045), H.spot(b, D + w(b), 0.045), H.spot(b, D - w(b), 0.045)]; G.into(g, G.quad(p[0], p[1], p[2], p[3], C)); } return g; }), null, { gloss: o.kind === 'sticky' ? 0.6 : 0.95, shine: 80, rim: 0.4, mat: MC.MAT ? MC.MAT.CHINA : 0, cast: false }); } };
  };

  // ---- stars to collect ----  { t:'stars', at: [[s, d, up], ...] }  haz.items counts them; doors with `need` wait for them
  KINDS.stars = (H, o, c) => {
    const P = o.at.map(([s, d = 0, up = 0], i) => ({ s, d, up, p: H.spot(s, d, 1.5 + up), id: (o.id || 'star') + s + '/' + d, i }));
    return { s0: Math.min(...P.map((q) => q.s)) - 3, s1: Math.max(...P.map((q) => q.s)) + 3, far: 200, stars: P, step(dt, t, sim) { const st = sim.st; if (st.phase !== 'ride' && st.phase !== 'walk') return; for (const q of P) if (!H.got.has(q.id) && Math.hypot(st.x - q.p[0], st.y + 1.3 - q.p[1], st.z - q.p[2]) < 1.9) { H.got.add(q.id); H.items++; H.emit('star', { x: q.p[0], y: q.p[1], z: q.p[2], n: H.items }); } },
      draw(R, t) { const { G, M } = MC; for (const q of P) if (!H.got.has(q.id)) { const y = q.p[1] + 0.15 * Math.sin(t * 2.4 + q.i); R.draw(H.model(R, 'star3d', () => { const pts = []; for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.34 : 0.78, a = PI / 2 + (i * PI) / 5; pts.push([Math.cos(a) * r, Math.sin(a) * r]); } return G.extrude(pts, 0.3, '#ffd84a', '#ffb52e'); }), M.mul(M.t(q.p[0], y, q.p[2]), M.ry(t * 2 + q.i)), { gloss: 0.6, rim: 0.6, cast: false }); R.sprite(q.p[0], y, q.p[2], 1.4, '#ffe88a', 0.35, 0); R.light(q.p[0], y, q.p[2], 7, '#ffd45a', 1); } } };
  };

  // ---- something chasing him ----  { t:'chase', s (it wakes when he passes here), from (where it starts, behind), speed: 8.5, until (s where it gives up), grace: 0.7 (s it still waits once he is back after a fall; it never moves while he is gone), r: 2.2, draw(R, m, t) or look:'vacuum'|'ball' }
  KINDS.chase = (H, o, c) => {
    let at = o.from ?? o.s - 14, on = false, done = false, pause = 0; const v = o.speed ?? 8.5, r = o.r ?? 2.2;
    return { s0: Math.min(o.s, o.from ?? o.s - 14) - 4, s1: (o.until ?? c.finishS) + 4, far: 400, deadly: true, chaser: () => (on && !done ? at : null),
      reset() { at = o.from ?? o.s - 14; on = done = false; pause = 0; },
      step(dt, t, sim) { const st = sim.st; if (!on && st.s > o.s) { on = true; H.emit('chase'); } if (!on || done || sim.lost) return; if (st.phase === 'fall' || st.phase === 'rescue') pause = o.grace ?? 0.7; else if (pause > 0) pause -= dt; else at += (typeof v === 'function' ? v(at, st) : v) * dt; /* he fell off the road: it stays right where it is and waits until he is back. Toppled over on the road: it keeps coming */ if (at > (o.until ?? c.finishS)) { done = true; H.emit('chaseEnd'); } },
      hit(q, t, st) { if (!on || done || !st) return false; return st.s - at < r && H.along(at, 1); },
      draw(R, t) { if (done) return; const { G, M } = MC, m = M.mul(H.at(cl(at, 0, c.length), Math.sin(t * 3) * 0.2)); if (o.draw) return o.draw(R, m, t, H); if (o.look === 'ball') return R.draw(H.model(R, 'boulder', () => G.sphere(r, (x, y, z) => col(Math.sin(x * 2) * Math.sin(z * 2.2 + y) > 0.2 ? '#ff8f5a' : '#ffb87a'), 32, 22)), M.mul(m, M.t(0, r, 0), M.rx(-at / r)), H.look);
        R.draw(H.model(R, 'robovac', () => G.merge(G.lathe([[2, 0.15], [2.15, 0.35], [2.15, 0.95], [1.95, 1.2], [0, 1.3]].reverse(), '#e9eef6', 44), G.xf(G.cyl(0.75, 0.8, 0.22, '#3b4a78', 28), M.t(0, 1.3, 0)), G.xf(G.torus(2.13, 0.12, '#ff5a7a', 44, 10), M.t(0, 0.62, 0)))), m, H.look); for (const s of [1, -1]) { const p = M.pt(m, s * 0.7, 1.05, -2.0); R.sprite(p[0], p[1], p[2], 0.42, '#ff4a4a', 1, 3); R.sprite(p[0], p[1], p[2], 1.2, '#ff6a5a', 0.4, 0); R.light(p[0], p[1], p[2], 10, '#ff5a4a', 0.8); } } };
  };
})();
