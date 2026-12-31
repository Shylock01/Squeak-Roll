// npc.js: everybody else who lives in the house. The Character Creator (a page of its own) and the Free Roam maps show the same characters, from this one file.
//   MC.NPCS                      the cast: one entry per character. To add one, see the end of this file and NPCS.md
//   MC.npcLook(id, rnd, avoid)   a new set of colours for a character whose colours are drawn by lot, unlike those in `avoid`
//   MC.createNPC(R, id, look, { up, fine, ears })   -> { draw(R, at, t, dt, now), act(move), dye(look), free(R), look }
//   MC.createFolk(R, list, up)   a crowd for a map (a function* with pauses): list of { x, y, z, h, s, id?, hat?, seat? }; .draw(R, t, st, { see, dance, beat })
// Built like Rolliko: origin between the feet, facing -Z, about 1.35 inches tall.
(function () {
  const MC = globalThis.MC, { M, V, G, clamp, lerp, damp, smooth } = MC, { sin, cos, PI, abs, max, min, sqrt, hypot, atan2 } = Math, T = PI * 2, K = MC.mouseKit, L = K.TAILOR;
  const cloth = (c) => { c = MC.col(c); return L.cloth([0, 1, 2].map((k) => 0.1 + 0.9 * c[k]), 'FELT'); } /* a little lighter than its name: wool drinks light */, shade = (c, k) => { c = MC.col(c); return [c[0] * k, c[1] * k, c[2] * k, c[3] || 0]; };

  // ---------- the store ----------
  // Every shape of every character is worked out once and then lies in here, under `<id>|<name>`. A character's own file gets at it with `once = MC.once('<id>')`.
  // So a background thread can work them out first (js/forge.js, in the Character Creator), and what nobody needs any more can be thrown away: MC.unstock('<id>')
  MC.lips = MC.lips || ((key, T, other) => other); // js/voices.js: how far a mouth is open
  MC.stock = new Map(); MC.once = (id) => (k, make) => { k = `${id}|${k}`; if (!MC.stock.has(k)) MC.stock.set(k, make()); return MC.stock.get(k); }; MC.unstock = (id) => { for (const k of MC.stock.keys()) if (k.startsWith(id + '|')) MC.stock.delete(k); };

  // ---------- one shape, many colours ----------
  // Every shape is made a few times with all colours black but one. As colours are only ever mixed, never bent, what each of them adds is known from then on, and a mouse in new colours takes no time
  const ROLES = ['fur', 'top', 'legs'];
  const USES = { lash: [], head: ['fur'], ear: ['fur'], eyes: ['fur'], fore: ['fur'], upper: ['fur', 'top'], tail: [] }; // which colours are in a shape (all, if it is not named)
  const mold = (key, fine, make) => { const it = pour(key, fine, make); let q; do q = it.next(); while (!q.done); return q.value; };
  function* pour(key, fine, make) { // in small steps, for a map that is built while the game runs
    const k = `mice|${key} ${fine}`; let m = MC.stock.get(k); if (m) return m; const uses = USES[key.split(' ')[0]] || ROLES; const one = (r) => { const q = {}; for (const n of ROLES) q[n] = n === r ? '#ffffff' : '#000000'; const f = MC.as('FUR', q.fur); return K.as({ fur: f, furDark: f }, fine, () => make({ ...q, fur: f })); };
    const g = one(null), add = []; yield; for (const r of ROLES) { const o = []; add.push(o); if (!uses.includes(r)) continue; const c = one(r).c; for (let i = 0; i < c.length; i += 4) for (let j = 0; j < 3; j++) if (c[i + j] !== g.c[i + j]) o.push(i + j, c[i + j] - g.c[i + j]); yield; }
    MC.stock.set(k, (m = { g, add })); return m;
  }
  const dyed = (m, look) => { const c = m.g.c.slice(); ROLES.forEach((r, n) => { const q = MC.col(look[r] || '#808080'), a = m.add[n]; for (let i = 0; i < a.length; i += 2) c[a[i]] += a[i + 1] * q[a[i] & 3]; }); return { p: m.g.p, n: m.g.n, c }; };

  // ---------- clothes, cut from the same body ----------
  // a piece of cloth all the way round him: height and distance from his body along v = 0 .. 1 (top to bottom)
  const res = (n, f) => max(6, Math.round((n * f) / 2) * 2);
  const wrap = (P, color, f, nu = 48, nv = 16) => G.grid(res(nu, f), res(nv, f), (u, v) => { const e = 1e-3, p = P(u, v), n = V.cross(V.sub(P(u + e, v), P(u - e, v)), V.sub(P(u, min(1, v + e)), P(u, max(0, v - e)))), h = [p[0], 0.02, p[2]]; return [p, V.norm(V.len(n) < 1e-10 ? h : V.dot(n, h) < 0 ? V.mul(n, -1) : n)]; }, color);
  const ring = (P, v, r, color, f) => { const o = [], n = res(44, f); for (let i = 0; i <= n; i++) o.push(P(i / n, v)); return G.tube(o, r, color, res(9, f)); }; // the soft rolled edge of a piece of cloth
  const round = (a, r, y) => [sin(a) * r, y, -cos(a) * r * K.TZ], fold = (a, s) => sin(a * 5 + s) * 0.5 + sin(a * 8 + s * 2.3) * 0.5;
  const WAIST = 0.33;
  const CUT = {
    tee(q, f) { // a plain T-shirt that hangs loosely over the trousers
      const P = (u, v) => { const y = lerp(0.512, 0.178, v), a = u * T, low = smooth((0.4 - y) / 0.24); return round(a, max(K.rad(y) + 0.012, lerp(0.13, 0.262, smooth((0.5 - y) / 0.2))) + 0.004 + low * (0.024 + 0.0055 * fold(a, 1)), y); };
      const Q = (u, v) => { const y = lerp(0.262, -0.004, v), a = u * T; return round(a, K.rad(clamp(y, 0.0005, 0.6)) + 0.012, y - 0.002); };
      const c = cloth(q.top), p = cloth(q.legs); return G.merge(wrap(P, c, f), ring(P, 1, 0.0115, shade(c, 0.86), f), ring((u) => { const w = P(u, 0.1); return [w[0], w[1], w[2]]; }, 0, 0.013, shade(c, 0.86), f), wrap(Q, p, f, 40, 14));
    },
    dress(q, f) { // short sleeves, a seam at the waist, gathers and a swinging skirt
      const top = (u, v) => { const y = lerp(0.512, WAIST, v), a = u * T; return round(a, max(K.rad(y) + 0.012, lerp(0.13, 0.25, smooth((0.5 - y) / 0.17))) + 0.004, y); }, r0 = hypot(top(0.25, 1)[0], 0);
      const P = (u, v) => { const a = u * T, k = v ** 0.8; return round(a, r0 + 0.004 + 0.078 * k + 0.013 * sin(a * 11) * smooth(v * 1.5) * (0.55 + 0.45 * sin(a * 3 + 1)), lerp(WAIST, 0.028, v)); };
      const c = cloth(q.top); return G.merge(wrap(top, c, f, 44, 10), ring(top, 0.12, 0.013, shade(c, 0.86), f), wrap(P, (x, y, z) => { const a = atan2(x, -z / K.TZ); return shade(c, 1 - 0.17 * (0.5 - 0.5 * sin(a * 11)) * smooth((WAIST - y) / 0.05)); }, f, 88, 12), ring((u) => { const w = P(u, 0); return [w[0] * 1.004, w[1], w[2] * 1.004]; }, 0, 0.0085, shade(c, 0.8), f), ring(P, 1, 0.0115, shade(c, 0.86), f), /* no looking up into it */ G.xf(G.disc(0.3, shade(c, 0.5), res(28, f)), M.mul(M.t(0, 0.075, 0), M.rx(PI))));
    },
  };
  const UPPER = 0.14, FORE = 0.103, FULL = (UPPER + FORE) * 0.945, SHO = [0.148, 0.392, -0.012], FOOT = 0.13, HIP = 0.14;
  const along = (prof, color, n, seg) => { const p = []; for (let i = n; i >= 0; i--) { const q = prof(i / n); p.push([max(0.0006, q[0]), q[1]]); } return G.lathe(p, color, seg); }; // a round limb along Y; prof(t) = [radius, height], from below
  const SHAPES = {
    body: (kind, f) => (q) => { const neck = K.surf(20, 5, (u, v) => { const a = u * T; return round(a, K.rad(lerp(0.555, 0.46, v)) + 0.002, lerp(0.555, 0.46, v)); }, q.fur, (p) => [p[0], 0.1, p[2]]); return G.merge(neck, CUT[kind](q, f)); },
    upper: (kind, f) => (q) => { // his upper arm in its sleeve: shoulder at the origin, elbow at y = UPPER
      const c = cloth(q.top), seg = res(20, f), g = G.merge(along((t) => (t < 0.7 ? [lerp(0.07, 0.063, t / 0.7), lerp(0.03, UPPER, t / 0.7)] : [0.063 * cos(((t - 0.7) / 0.3) * PI / 2), UPPER + 0.063 * sin(((t - 0.7) / 0.3) * PI / 2)]), q.fur, res(16, f), seg), along((t) => (t < 0.45 ? [0.093 * sin((t / 0.45) * PI / 2), -0.088 * cos((t / 0.45) * PI / 2)] : [lerp(0.093, 0.108, (t - 0.45) / 0.55), lerp(0, 0.1, (t - 0.45) / 0.55)]), c, res(16, f), seg));
      return G.merge(g, G.xf(G.torus(0.1, 0.0115, shade(c, 0.86), seg, res(9, f)), M.t(0, 0.1, 0)), G.xf(G.disc(0.1, shade(c, 0.55), seg), M.t(0, 0.0985, 0)));
    },
    fore: (kind, f) => (q) => G.merge(along((t) => (t < 0.25 ? [0.0632 * sin((t / 0.25) * PI / 2), -0.0632 * cos((t / 0.25) * PI / 2)] : t < 0.75 ? [lerp(0.0632, 0.05, (t - 0.25) / 0.5), lerp(0, FORE, (t - 0.25) / 0.5)] : [0.05 * cos(((t - 0.75) / 0.25) * PI / 2), FORE + 0.036 * sin(((t - 0.75) / 0.25) * PI / 2)]), q.fur, res(20, f), res(20, f)), G.xf(K.hand(0.35), M.t(0, FORE, 0))),
    legs: (kind, f) => (q) => { // both legs and feet: they stay where they stand
      const g = G.empty(), p = cloth(q.legs), one = G.merge(G.xf(K.foot(), M.mul(M.t(FOOT, 0.05, 0.02), M.ry(-0.42), M.s(1.24, 1.12, 1.22))));
      if (kind === 'dress') G.into(one, G.xf(along((t) => [lerp(0.058, 0.105, smooth(t)), lerp(0.052, 0.27, t)], q.fur, res(10, f), res(20, f)), M.t(FOOT, 0, 0.02)));
      else { G.into(one, G.xf(along((t) => [lerp(0.104, 0.128, smooth(t * 1.3)), lerp(0.098, 0.3, t)], p, res(10, f), res(22, f)), M.t(FOOT - 0.002, 0, 0.012))); G.into(one, G.xf(G.torus(0.1, 0.012, shade(p, 0.84), res(24, f), res(9, f)), M.t(FOOT - 0.002, 0.098, 0.012))); G.into(one, G.xf(G.disc(0.1, shade(p, 0.55), res(22, f)), M.mul(M.t(FOOT - 0.002, 0.101, 0.012), M.rx(PI)))); G.into(one, G.xf(along((t) => [0.056, lerp(0.05, 0.13, t)], q.fur, 2, res(16, f)), M.t(FOOT, 0, 0.016))); }
      return G.into(G.into(g, one), G.xf(one, M.s(-1, 1, 1)));
    },
    head: (kind, f, ears) => (q) => { const g = K.head(false); for (const [x, h, w] of [[-0.03, 0.05, 0.03], [0.008, 0.066, 0.05], [0.042, 0.042, 0.06]]) G.into(g, K.cord([[x * 0.7, 0.545, -0.02], [x + w * 0.25, 0.553 + h * 0.55, -0.028], [x + w, 0.553 + h, -0.006]], (t) => 0.026 * (1 - t * 0.55), q.fur, 10)); /* a small lock, combed to one side */ G.into(g, K.lips(0)); if (!ears) for (const sd of [1, -1]) G.into(g, G.xf(K.ear(), earAt(sd, 0, 0)));
      for (const sd of [1, -1]) G.into(g, G.xf(K.brow(), M.mul(M.s(sd, 1, 1), K.browAt(-0.012), M.rz(-0.16), M.s(0.86, 1.15, 0.9)))); if (kind === 'dress' && f <= 0.3) G.into(g, G.xf(lashes(), M.t(0, K.EYE_Y, 0))); return g; },
    lash: () => () => lashes(), // near by they are a piece of their own and go down with the lid
    // for a distance: body, legs and tail in one piece
    whole: (kind, f) => (q) => G.merge(SHAPES.body(kind, f)(q), G.xf(SHAPES.legs(kind, f)(q), M.t(0, -HIP, 0)), G.xf(SHAPES.tail(kind, f)(q), M.t(0.02, 0.13, tailZ(kind)))),
    ear: () => () => K.ear(), eyes: () => () => K.eyes(),
    tail: (kind, f) => () => { const n = res(26, f), p = []; let x = 0, y = 0, z = 0; for (let i = 0; i <= n; i++) { const u = i / n, ho = lerp(0.3, 1.12, smooth(u * 1.7)), el = -0.34 + 1.5 * smooth((u - 0.06) / 0.62) - 1.15 * smooth((u - 0.72) / 0.28), l = 0.92 / n; p.push([x, y, z]); x += l * cos(el) * sin(ho); y += l * sin(el); z += l * cos(el) * cos(ho); } return G.tube(p, (u) => lerp(0.045, 0.0185, u ** 0.8) * (u > 0.94 ? sqrt(max(0.0004, 1 - ((u - 0.94) / 0.06) ** 2)) : 1), (px, py, pz) => MC.mix(K.C.pinkDeep, K.C.pink, min(1, hypot(px, py, pz) * 4)), res(12, f)); },
  };
  const tailZ = (kind) => K.rad(0.13) * K.TZ - 0.02 + (kind === 'dress' ? 0.045 : 0), earAt = (sd, tw, lag) => M.mul(M.t(sd * 0.19, 0.345, 0.045), M.rz(-sd * (0.2 + tw)), M.rx(lag), M.ry(-sd * 0.4), M.s(sd * 1.05, 1.05, 1.05));
  const EYE = 0.7; // how big their eyes are beside Rolliko's
  const lashes = () => { const g = G.empty(), X = K.EYE_X, Y = K.EYE_Y; for (const [a, b, c, d, e, h] of [[0.036, 0.038, 0.055, 0.05, 0.067, 0.066], [0.043, 0.024, 0.064, 0.031, 0.08, 0.042]]) for (const sd of [1, -1]) G.into(g, K.cord([[a, b], [c, d], [e, h]].map(([x, y]) => V.sub(K.facePt(sd * (X + x), Y + y, 0.004), [0, Y, 0])), (t) => 0.0058 * (1 - 0.45 * t), K.C.line, 8)); return g; };

  // ---------- moves: short and simple. T seconds in, k how much (it fades in and out), d which side ----------
  // hands are given where the wrist is beside his body, x outwards; his own space, as for the clothes
  const set = (p, sd, x, y, z, k) => { const h = sd > 0 ? p.r : p.l; h[0] = lerp(h[0], x, k); h[1] = lerp(h[1], y, k); h[2] = lerp(h[2], z, k); };
  const MOVES = {
    wave: { s: 2.6, name: 'Wave', go: (p, T, k, d) => { const w = sin(T * 8.4); set(p, d, 0.42 + 0.05 * w, 0.55, -0.06, k); p.hr += d * 0.12 * k; p.tr -= d * 0.05 * k; p.sy += 0.02 * k; if (k > 0.6) p.glad = 1; } },
    hop: { s: 1.7, name: 'Hop', go: (p, T, k) => { const q = max(0, sin((T - 0.18) * 7.4)), s = max(0, -sin((T - 0.18) * 7.4)); p.up += 0.3 * q * k; p.sy += (0.05 * q - 0.09 * s) * k; for (const d of [1, -1]) set(p, d, 0.34, 0.4 + 0.13 * q, -0.05, k); if (k > 0.5) p.glad = 1; } },
    look: { s: 3.2, name: 'Look', go: (p, T, k, d) => { const q = sin(T * 1.95); p.hy += d * 0.7 * q * k; p.ex -= d * 0.8 * sin(T * 1.95 + 0.6) * k; p.ty += d * 0.14 * q * k; p.hp -= 0.05 * k; } },
    nod: { s: 2.2, name: 'Nod', go: (p, T, k) => { p.hp += 0.16 * max(0, sin(T * 7)) * k; for (const d of [1, -1]) set(p, d, 0.16, 0.3, -0.29, k); if (k > 0.8 && T > 0.9) p.glad = 1; } },
    giggle: { s: 2.4, name: 'Giggle', go: (p, T, k, d) => { const w = sin(T * 17); p.cover = k; p.sy += 0.012 * w * k; p.hp += (0.14 + 0.02 * w) * k; p.hr += d * 0.1 * k; p.by += 0.004 * w * k; if (k > 0.5) p.glad = 1; } },
    talk: { s: 4.4, name: 'Talk', say: (T) => max(0, 0.42 + 0.36 * sin(T * 14.3) + 0.22 * sin(T * 8.9 + 1)) * (sin(T * 2.3 + 0.5) > -0.6 ? 1 : 0), go: (p, T, k, d, key) => { const w = sin(T * 2.7), v = sin(T * 3.9 + 1), m = MC.lips(key, T, MOVES.talk.say(T)); p.mouth = m * k; set(p, d, 0.3 + 0.02 * v, 0.41 + 0.06 * w + 0.03 * m, -0.2, k); set(p, -d, 0.27, 0.33 - 0.04 * w, -0.2, k * smooth((T - 1.2) / 0.5)); p.hr += d * 0.07 * w * k; p.hp += (0.05 * sin(T * 5.1) - 0.05 * m) * k; p.tr -= d * 0.04 * w * k; p.sy += 0.012 * m * k; } },
    dance: { s: 5.2, name: 'Dance', go: (p, T, k) => dance(p, T * 1.05, k) },
  };
  // q: beats
  function dance(p, q, k) { const w = sin(q * PI), j = abs(cos(q * PI)); p.bx += 0.045 * w * k; p.tr += 0.11 * w * k; p.hr -= 0.13 * w * k; p.up += 0.17 * j * j * k; p.sy += (0.05 * j - 0.05) * k; p.ty += 0.18 * sin(q * PI * 0.5) * k; for (const d of [1, -1]) set(p, d, 0.33, 0.47 + 0.075 * d * w, -0.07, k); if (k > 0.5) p.glad = Math.floor(q / 4) % 2 ? 1 : 0; }

  // Turning on the spot, a waddle: he tips over onto one foot, swings the other one round, then the same on the other side. The foot he stands on stays where it is.
  // foot: how far his feet are from his middle; TIP: how far he rocks. go(want, dt): which way he is to look, from the way he was put there (+ to his right). -> how far he has tipped
  function turner(FOOT, TIP) {
    const W = { yaw: 0, x: 0, z: 0, step: null, side: 1, going: false }, near0 = (W.near = (a) => atan2(sin(a), cos(a))), STEP = 0.23 + 0.06 * Math.random() /* each at a pace of his own */, STRIDE = 0.44;
    W.go = function (want, dt) {
      const err = near0(want - W.yaw); if (!W.step) { if (abs(err) > (W.going ? 0.1 : 0.42)) { if (!W.going) W.side = err > 0 ? 1 : -1; W.going = true; const px = -W.side * FOOT, by = clamp(err, -STRIDE, STRIDE); /* side: the foot in the air */ W.step = { u: 0, a: W.yaw, by, px, x: W.x, z: W.z, fx: W.x + cos(W.yaw) * px, fz: W.z + sin(W.yaw) * px }; W.side *= -1; } else W.going = false; }
      const q = W.step; if (!q) return 0; q.u = min(1, q.u + dt / STEP); const k = smooth(q.u), home = 1 - 0.35 * k; W.yaw = q.a + q.by * k; W.x = q.fx - cos(W.yaw) * q.px - q.x * (1 - home); W.z = q.fz - sin(W.yaw) * q.px - q.z * (1 - home); W.px = q.px;
      const tip = -Math.sign(q.px) * TIP * sin(q.u * PI); if (q.u >= 1) { W.yaw = near0(W.yaw); W.step = null; } return tip;
    };
    return W;
  }
  MC.npcTurner = turner;

  const OPT = () => ({ fur: { gloss: 0.12, shine: 18, rim: 0.5 }, furry: { gloss: 0.12, shine: 18, rim: 0.55, fur: { mat: MC.MAT.FUR, len: 0.011, n: 5 } }, eyes: { gloss: 0.42, shine: 60, rim: 0, cast: false, alpha: 0.999, iris: [0, 0, 1, 1], lid: [0, EYE, 0, 0] } });
  const BLUSH = [0.188, 0.178, 0.074, 0.054], ORIGIN = [0, 0.25, 0];

  const shapeOf = (n, kind, fine, ears) => { const f = n === 'whole' || n === 'headLo' ? 0.3 : fine, k = n === 'headLo' ? 'head' : n; return [`${k} ${kind}${k === 'head' && ears ? ' bare' : ''}`, f, SHAPES[k](kind, f, ears)]; };
  // look: { fur, top, legs }. up: how a shape is handed to the graphics chip; fine: 1 for a close look, less for a crowd; lite: also a lighter body for a distance; ears: ears of their own that twitch
  MC.createNPC = function (R, id, look, { up = (g) => R.mesh(g), fine = 1, ears = false, lite = false } = {}) {
    const who = MC.NPCS.find((q) => q.id === id) || MC.NPCS[0]; if (who.build) return who.build(R, who, { up, fine }); /* a body of her own: js/npc-<id>.js */ const kind = who.cut, A = {}, NAMES = ['body', 'head', 'upper', 'fore', 'legs', 'eyes', ...(ears ? ['ear'] : []), ...(kind === 'dress' ? ['lash'] : []), ...(lite ? ['whole', 'headLo'] : [])], O = OPT(); O.ink = { gloss: 0.4, shine: 60, rim: 0.1, cast: false }; O.limb = { ...O.furry }; O.skin = { ...O.fur }; O.head = { ...O.fur, blush: BLUSH }; O.headF = { ...O.furry, blush: BLUSH };
    const part = (n) => mold(...shapeOf(n, kind, fine, ears)); A.tail = up(mold('tail', fine, SHAPES.tail(kind, fine)).g);
    const paint = (r) => { for (const n of NAMES) { if (A[n]) r.free(A[n]); A[n] = up(dyed(part(n), look)); } };
    paint(R); const s = { blink: 1 + Math.random() * 3, T: 0, k: 0, go: null, last: '', d: 1, wait: 1 + Math.random() * 4, n: Math.random() * 50, hy: 0, hp: 0, gx: 0, gy: 0, eye: 1, a: 0, b: 0, met: 0 };
    const drift = (t, n) => sin(t * 0.73 + n * 1.7) * 0.5 + sin(t * 1.31 + n * 4.1) * 0.32 + sin(t * 2.17 + n * 7.7) * 0.18;
    const WIDE = kind === 'dress' ? 0.022 : 0;
    // his arm: from the shoulder to where the wrist should be, never into his body, with a real elbow. -> the turn of his upper arm and of forearm and hand
    function arm(TM, sd, w, raise, HM, cover = 0) {
      // both hands over his mouth (cover 0 .. 1): palms to his face, fingertips meeting in front of the smile. His shoulders come up and forward as far as that needs, his arms keep their length
      let C = null; if (cover > 0.001) { const at = (x, y, o) => into(TM, M.pt(HM, ...K.facePt(sd * x, y, o))), w1 = at(0.105, 0.088, 0.052), tip = at(0.012, sd > 0 ? 0.128 : 0.112, sd > 0 ? 0.052 : 0.04), d = V.norm(V.sub(tip, w1)), e = V.sub(w1, V.mul(d, FORE)), s0 = [sd * 0.137, 0.43, -0.03]; C = { w: w1, e, s: V.sub(e, V.mul(V.norm(V.sub(e, s0)), UPPER)), f: V.norm(V.sub(into(TM, M.pt(HM, 0, 0.13, 0)), w1)) }; }
      let W = [sd * w[0], w[1], w[2]], S0 = [sd * lerp(SHO[0], 0.137, raise), lerp(SHO[1], 0.412, raise), SHO[2]]; const fit = () => { const v = V.sub(W, S0), l = V.len(v) || 1e-3; if (l > FULL) W = V.add(S0, V.mul(v, FULL / l)); else if (l < 0.09) W = V.add(S0, V.mul(v, 0.09 / l)); };
      const out = (q, r) => { // out of his clothes: a pear, wider below for a skirt
        const c = [0, 0.24, 0], R0 = [0.272 + WIDE * smooth((0.34 - q[1]) / 0.2) * 1.6 + r, 0.33, 0.258 + r], a = V.sub(q, c), l = hypot(a[0] / R0[0], a[1] / R0[1], a[2] / R0[2]); if (l >= 1) return q; const f = hypot(a[0] / R0[0], a[2] / R0[2]), g = sqrt(max(0, 1 - (a[1] / R0[1]) ** 2)); const m = f < 1e-3 ? 1 : g / f; return [a[0] * m, q[1], a[2] * m]; };
      for (let i = 0; i < 5; i++) { fit(); W = out(W, 0.052); } fit(); if (C) { const m = (a, b) => a.map((q, i) => lerp(q, b[i], cover)); W = m(W, C.w); W[2] -= 0.06 * sin(cover * PI); S0 = m(S0, C.s); if (cover < 1) fit(); } const v = V.sub(W, S0), l = V.len(v), u = V.mul(v, 1 / l), k = (UPPER * UPPER - FORE * FORE + l * l) / (2 * l), h = sqrt(max(0, UPPER * UPPER - k * k)), mid = V.add(S0, V.mul(u, k));
      let hint = [sd * lerp(0.75, 1.1, raise), lerp(-0.35, -0.5, raise), lerp(0.6, 0.12, raise)]; if (C) hint = hint.map((q, i) => lerp(q, (C.e[i] - (C.s[i] + C.w[i]) / 2) * 12, cover)); let b = V.sub(hint, V.mul(u, V.dot(hint, u))); b = V.len(b) < 1e-3 ? [sd, 0, 0] : V.norm(b); const E = V.add(mid, V.mul(b, h));
      const m1 = V.norm(V.sub(E, S0)), m2 = V.norm(V.sub(W, E)), inw = smooth((max(-m2[1], -m2[2]) - 0.25) / 0.45), front = smooth((-m2[2] - 0.2) / 0.4) * (1 - smooth((-m2[1] - 0.75) / 0.2));
      let f = V.norm([-sd * inw * (1 - 0.6 * front), 0, -(1 - inw) - 0.12 + 1.1 * front]); if (C) f = V.norm(f.map((q, i) => lerp(q, C.f[i], smooth(cover * 1.5)))); let x = V.cross(m2, f); x = V.len(x) < 0.05 ? [0, sd, 0] : V.norm(x); x = V.norm(V.sub(x, V.mul(m2, V.dot(x, m2)))); const z = V.cross(x, m2);
      let x1 = V.cross(m1, [0, 0, 1]); x1 = V.len(x1) < 0.05 ? [1, 0, 0] : V.norm(x1); const z1 = V.cross(x1, m1);
      return [M.mul2(TM, new Float32Array([...x1, 0, ...m1, 0, ...z1, 0, ...S0, 1])), M.mul(TM, new Float32Array([...x, 0, ...m2, 0, ...z, 0, ...E, 1]), M.s(sd, 1, 1))];
    }
    const p = { l: [0, 0, 0], r: [0, 0, 0] };
    const W = turner(FOOT, 0.17), waddle = W.go, near0 = W.near, SLOW = 0.05 + 0.45 * Math.random(); // and not all at the same moment
    // now: { see: a place he looks at, near: how near the player is, dance: 0 .. 1, beat, still: no moves of his own, furry, cast: true, 'body' (without arms and tail) or false, lite }
    function draw(r, spot, t, dt, now = {}) {
      // when Rolliko comes near he waddles round to face him, wherever he comes from; when he has gone he turns back after a while
      let tip = 0, off = 0; if (now.near !== undefined && !now.still) { if (now.near < 9 && now.see) { s.left = 0; if ((s.sawT = (s.sawT || 0) + dt) > SLOW) s.meet = true; } else { s.sawT = 0; if (now.near > 12 && (s.left = (s.left || 0) + dt) > 1.6) s.meet = false; }
        let want = s.meet ? W.yaw : 0; if (s.meet && now.see) { const q = into(spot, now.see); want = atan2(q[0] - W.x, -(q[2] - W.z)); } off = near0(want - W.yaw); tip = waddle((now.dance || 0) > 0.02 ? W.yaw : want, dt); }
      const at = W.yaw || W.x || W.z || tip ? M.mul(spot, M.t(W.x, 0, W.z), M.ry(-W.yaw), M.t(W.px || 0, 0, 0), M.rz(tip), M.t(-(W.px || 0), 0, 0)) : spot;
      const tt = t + s.n, a = drift(tt, 1), b = drift(tt * 0.8, 2), br = sin(tt * 2.3); Object.assign(p, { bx: 0.028 * a, by: HIP, tp: 0.03, tr: 0.055 * a, ty: 0.07 * b, sy: 1 + 0.013 * br, hr: -0.055 * a - 0.04 * b, hp: 0.03 * drift(tt, 5), hy: 0, up: 0, glad: 0, cover: 0, mouth: 0, ex: 0, ey: 0 });
      for (const d of [1, -1]) { const h = d > 0 ? p.r : p.l; h[0] = 0.33; h[1] = 0.205 + 0.006 * br; h[2] = 0.0 + 0.028 * drift(tt, 3 + d); }
      // every few seconds something small, never the same twice running
      const dn = now.dance || 0; if (!s.go && !now.still && !W.going && dn < 0.02 && (s.wait -= dt) <= 0) { const L = who.idle.filter((n) => n !== s.last); act(L[Math.floor(Math.random() * L.length)]); }
      if (now.still) { s.a = s.c = 0; s.b = 1; } if (now.near !== undefined) { if (now.near < 7 && s.met <= 0 && dn < 0.02 && !s.go && !W.going && abs(off) < 0.6) { act('wave'); s.met = 14; } s.met -= dt; } // hello, Rolliko!
      if (s.go) { s.T += dt; if (s.go.say && MC.say) MC.say(who.id, s.T, s.go, now, 0, s); s.fade = W.going ? (s.fade || 0) + dt / 0.22 : 0; s.k = smooth(s.T / 0.35) * smooth((s.go.s - s.T) / 0.4) * (1 - min(1, s.fade)); s.go.go(p, s.T, s.k, s.d, s); if (s.T >= s.go.s || s.fade >= 1) { s.go = null; s.wait = 2 + Math.random() * 5; } } if (dn > 0.01) dance(p, now.beat || 0, dn);
      if (tip) { const k = abs(tip) / 0.17; p.hr += tip * 0.55; p.tr -= tip * 0.25; p.sy += 0.03 * k; for (const d of [1, -1]) set(p, d, 0.37, 0.3 + 0.35 * d * tip, 0, 0.8 * k); } // his head stays more upright, his arms paddle along
      // where he looks: at the one who is near him, or about
      s.b -= dt; if (s.b <= 0) { s.b = 0.9 + Math.random() * 2.8; s.a = Math.random() < 0.4 ? 0 : (Math.random() - 0.5) * 1.3; s.c = Math.random() < 0.5 ? 0 : -0.1 + 0.2 * Math.random(); }
      let hy = s.a, hp = s.c || 0, sees = false; if (now.see) { const q = into(at, now.see), y = atan2(-q[0], -q[2]), far = hypot(q[0], q[2]); if (abs(y) < 1.9 || W.going) { sees = true; hy = clamp(y, -0.95, 0.95); hp = clamp(-atan2(q[1] - 0.75, far), -0.45, 0.35); } }
      s.hy = damp(s.hy, hy, 6, dt); s.hp = damp(s.hp, hp, 6, dt); const lead = clamp((hy - s.hy) * 2, -1, 1); s.gx = damp(s.gx, clamp(p.ex - lead, -1, 1), 18, dt); s.gy = damp(s.gy, sees ? 0 : (s.c || 0) * -3, 18, dt); p.hy += s.hy; p.hp += s.hp;
      s.blink -= dt; if (s.blink < -0.16) s.blink = 1.6 + Math.random() * 3.4; const lid = s.blink < 0 ? abs(s.blink + 0.08) / 0.08 : 1; s.tw = (s.tw ?? 2) - dt; if (s.tw < 0) s.tw = 2 + Math.random() * 5; const twitch = s.tw < 0.3 ? sin(s.tw * 40) * 0.12 : 0;
      const near = now.furry && r.q > 1, fu = near ? O.limb : O.skin; for (const n of ['fur', 'furry', 'head', 'headF']) O[n].cast = now.cast !== false; const far = now.lite && A.whole; O.limb.cast = O.skin.cast = now.cast === undefined || now.cast === true;
      const wide = 1 / sqrt(max(0.4, p.sy)), MR = p.up ? M.mul(at, M.t(0, p.up, 0)) : at, sq = min(1, p.sy), TM = M.mul(MR, M.t(p.bx, p.by * sq, 0), M.rx(-p.tp), M.rz(-p.tr), M.ry(p.ty), M.s(wide, p.sy, wide)), TI = M.mul(MR, M.t(p.bx, p.by * sq, 0), M.rx(-p.tp), M.rz(-p.tr), M.ry(p.ty));
      const HM = M.mul(TI, M.t(0, 0.487 * p.sy, 0), M.ry(-p.ty), M.rz(p.tr), M.rx(p.tp), M.ry(p.hy), M.rz(-p.hr), M.rx(-p.hp));
      if (far) r.draw(A.whole, TM, O.fur); else { r.draw(A.body, TM, O.fur); r.draw(A.legs, sq < 1 ? M.mul(MR, M.s(1, sq, 1)) : MR, O.fur); } r.draw(far ? A.headLo : A.head, HM, near ? O.headF : O.head);
      if (p.mouth > 0.05 && !far) { const i = clamp(Math.round((p.mouth / 0.9) * 8), 1, 8), n = 'mouth' + i; if (!A[n]) A[n] = up(MC.once('mice')(n, () => K.mouth((i / 8) * 0.9))); r.draw(A[n], HM, O.ink); }
      if (A.ear) for (const sd of [1, -1]) r.draw(A.ear, M.mul(HM, earAt(sd, sd > 0 ? twitch : 0, -0.25 * p.up)), fu);
      const E = O.eyes; E.iris[0] = s.gx; E.iris[1] = s.gy; E.iris[3] = lerp(-1, 0.98, smooth(lid)); E.lid[2] = p.glad > 0.5 ? 1 : 0; r.draw(A.eyes, M.mul(HM, M.t(0, K.EYE_Y, 0)), E); if (A.lash && !far) { const k = E.iris[3], joy = E.lid[2] > 0.5; r.draw(A.lash, M.mul(HM, M.t(0, K.EYE_Y - (joy ? 0.014 : 0), 0), M.s(1, joy ? 0.6 : abs(k) < 0.08 ? (k < 0 ? -0.08 : 0.08) : k, 1)), O.ink); }
      for (const sd of [1, -1]) { const h = sd > 0 ? p.r : p.l, [m1, m2] = arm(TI, sd, h, smooth((h[1] - 0.3) / 0.22), HM, p.cover); r.draw(A.upper, m1, O.skin); r.draw(A.fore, m2, fu); }
      if (!far) r.draw(A.tail, M.mul(TI, M.t(0.02, 0.13, tailZ(kind)), M.ry(0.16 * sin(tt * 1.7) + 0.1 * drift(tt, 9)), M.rx(0.08 * sin(tt * 1.7 - 0.9))), O.skin);
      if (now.on) now.on(r, HM, TM); // what he wears on his head
    }
    const into = (m, q) => { const x = q[0] - m[12], y = q[1] - m[13], z = q[2] - m[14], o = [0, 0, 0]; for (let c = 0; c < 3; c++) { const a = m[c * 4], b = m[c * 4 + 1], d = m[c * 4 + 2]; o[c] = (x * a + y * b + z * d) / (a * a + b * b + d * d); } return o; };
    function act(n) { const m = MOVES[n]; if (!m) return; s.go = m; s.last = n; s.T = 0; s.d = Math.random() < 0.5 ? -1 : 1; }
    return { draw, act, who, get look() { return look; }, dye(q, r = R) { look = q; paint(r); }, rest() { s.go = null; s.wait = 3; }, free(r) { for (const n in A) if (A[n]) { r.free(A[n]); A[n] = null; } } };
  };
  MC.npcMoves = (id) => MC.NPCS.find((q) => q.id === id)?.moves || Object.keys(MOVES).map((id) => ({ id, name: MOVES[id].name }));

  // ---------- colours by lot: natural fur, plain clothes ----------
  const FUR = ['#a39380', '#8f8779', '#9a9ca6', '#7a7f8c', '#e9d3ac', '#f0eae2', '#c59c74', '#9a6a4c', '#6d4c3e', '#59535f', '#cdb189', '#aca5a4', '#a87a5c'];
  const TOP = ['#5a82a8', '#c26a6a', '#7f9f78', '#d6a94e', '#4f9a98', '#86608f', '#c9764f', '#465c86', '#8a8f56', '#d795a0', '#e6dcc6', '#9b8fc0', '#5f7f63', '#7fb0cb', '#dd8b72', '#8c8a92', '#9a4f5b'];
  const LEGS = ['#5d4737', '#3f4a63', '#6e6a5c', '#4c5645', '#7b5a45', '#4a4452', '#8f7d62', '#643f4a', '#56616b', '#a08e72'];
  const toHex = (c) => '#' + c.map((x) => Math.round(clamp(x, 0, 1) * 255).toString(16).padStart(2, '0')).join('');
  const stir = (c, rnd, h, s, l) => { let [r, g, b] = MC.col(c); const y = (r + g + b) / 3, a = (rnd() - 0.5) * 2 * h, k = 1 + (rnd() - 0.5) * 2 * s, m = 1 + (rnd() - 0.5) * 2 * l, u = [r - y, g - y, b - y], ca = cos(a), sa = sin(a) / sqrt(3); /* round the grey axis */ const w = [0, 1, 2].map((i) => u[i] * ca + sa * (u[(i + 1) % 3] - u[(i + 2) % 3])); return toHex(w.map((x) => (y + x * k) * m)); };
  const apart = (a, b) => { a = MC.col(a); b = MC.col(b); return hypot((a[0] - b[0]) * 0.9, (a[1] - b[1]) * 1.2, (a[2] - b[2]) * 0.8); };
  MC.npcLook = function (id, rnd = Math.random, avoid = []) {
    const pick = (L) => L[Math.floor(rnd() * L.length)]; let best = null, top = -1;
    for (let i = 0; i < 14; i++) { const q = { fur: stir(pick(FUR), rnd, 0.1, 0.18, 0.07), top: stir(pick(TOP), rnd, 0.16, 0.18, 0.08), legs: stir(pick(LEGS), rnd, 0.12, 0.2, 0.1) };
      let v = min(0, apart(q.fur, q.top) - 0.3) * 4 + min(0, apart(q.top, q.legs) - 0.24) * 4 + min(0, apart(q.fur, q.legs) - 0.16) * 2; for (const o of avoid) v += min(0, apart(q.fur, o.fur) - 0.2) + min(0, apart(q.top, o.top) - 0.26) * 1.3; v += rnd() * 0.05; if (v > top || !best) { top = v; best = q; } if (v >= 0) break; }
    return best;
  };

  // ---------- a crowd for a map ----------
  // list: { x, y, z, h, s, id?, hat? }. No two alike, and other ones every time the map is built. hat: a colour, for a party hat
  const partyHat = (c) => G.merge(G.xf(G.nub(0.115, 0.29, c, 16), M.t(0, 0.145, 0)), G.xf(G.sphere(0.042, '#ffffff', 12, 8), M.t(0, 0.29, 0)), G.xf(G.torus(0.113, 0.02, '#ffffff', 22, 8), M.t(0, 0.006, 0)));
  const FOLK = 0.46;
  MC.createFolk = function* (R, list, up) {
    const seen = [], lot = MC.NPCS.filter((q) => q.lot), hats = {}, off = Math.floor(Math.random() * 2), HAT = { gloss: 0.3, shine: 40, rim: 0.3 };
    for (const c of new Set([...lot, ...MC.NPCS.filter((q) => list.some((e) => e.id === q.id))].map((q) => q.cut))) for (const n of ['body', 'head', 'upper', 'fore', 'legs', 'eyes', 'whole', 'headLo']) if (c) yield* pour(...shapeOf(n, c, FOLK, false));
    const folk = []; for (let i = 0; i < list.length; i++) { const q = list[i], id = q.id || lot[(i + off + (Math.random() < 0.25 ? 1 : 0)) % lot.length].id, look = MC.npcLook(id, Math.random, seen); seen.push(look); if (q.hat && !hats[q.hat]) hats[q.hat] = up(partyHat(q.hat)); const a = MC.createNPC(R, id, look, { up, fine: FOLK, lite: true }), at = M.mul(M.t(q.x, q.y, q.z), M.ry(-q.h), M.s(q.s * (a.who.size || 1)));
      folk.push({ ...q, a, at, m: at, hop: Math.random() * 0.2, on: q.hat ? (r, HM) => r.draw(hats[q.hat], M.mul(HM, M.t(0.02, 0.535, -0.01), M.rz(-0.1)), HAT) : null }); yield; }
    let last = null; const now = {};
    return {
      list: folk, free(r) { for (const q of folk) q.a.free(r); for (const k in hats) r.free(hats[k]); },
      // show(q): is this one's part of the map to be seen; dance 0 .. 1 with the beat; spin: how far the dancers have turned
      draw(r, t, st, { show = () => true, dance = 0, beat = 0, spin = 0, far = 80 } = {}) {
        const dt = clamp(t - (last ?? t), 0, 0.1), e = r.cam ? r.cam.eye : [st.x, st.y + 3, st.z]; last = t; const FAR = far;
        folk.forEach((q, i) => {
          const d = hypot(q.x - e[0], q.y - e[1], q.z - e[2]); if (d > FAR || !show(q)) return; const near = hypot(q.x - st.x, q.y - st.y, q.z - st.z);
          now.near = near; now.see = near < 15 ? [st.x, st.y + (st.phase === 'walk' || st.nowheel ? 0.9 : 2.5), st.z] : null; now.dance = dance; now.beat = beat + (i % 2) + q.hop; now.cast = d < 9 ? true : d < 17 ? 'body' : false; now.lite = d > 17; now.on = q.on;
          r.fade = smooth((FAR - d) / 12); q.a.draw(r, dance > 0.01 && i % 2 ? M.mul(q.at, M.ry(-spin)) : q.at, t, dt, now); r.fade = 1;
        });
      },
    };
  };

  // ---------- the cast ----------
  // cut: which clothes (CUT); lot: his colours are drawn by lot; look: his own colours, as on his sheet; parts: what the colours are called; idle: what he does by himself
  const PLAIN = ['wave', 'look', 'look', 'nod', 'giggle', 'hop'];
  MC.NPCS = [
    { id: 'mouse', name: 'NPC Mouse', cut: 'tee', lot: true, look: { fur: '#a39380', top: '#5a82a8', legs: '#5d4737' }, parts: { fur: 'Fur', top: 'Shirt', legs: 'Pants' }, idle: PLAIN },
    { id: 'mouse-f', name: 'NPC Mouse (Female)', cut: 'dress', lot: true, look: { fur: '#a39380', top: '#c26a6a', legs: '#5d4737' }, parts: { fur: 'Fur', top: 'Dress' }, idle: PLAIN },
  ];
})();
