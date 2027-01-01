// mouse.js: the mouse and the cheese wheel: models, posing and animation.
// Everything is posed in the "path frame": origin at st.x,y,z (the wheel's ground contact), -Z = forward, +X = right.
// Static shapes are merged meshes; arms, legs, tail and scarf ends are one soft mesh re-bent on the CPU every frame.
(function () {
  const MC = (globalThis.MC = globalThis.MC || {});
  const { M, V, G, clamp, lerp, damp, smooth } = MC;
  const { sin, cos, PI, abs, max, min, sqrt, hypot } = Math, T = PI * 2;
  let HW = 0.35; // half thickness of the wheel he is on now
  const RAD = MC.WHEEL_R || 0.85, HALF = 0.35, EDGE = 0.13, FLAT = HALF - EDGE, TOP = RAD * 2;

  const C = {
    fur: '#b99b78', furDark: '#95795a', cream: '#fbe9ca', pink: '#f4b0a8', pinkDeep: '#ee938b', nose: '#ea7f7d', dark: '#2e1d18', line: '#4a2f22', blush: '#f0a18f',
    scarf: '#12c4b4', scarfDark: '#0aa79c', scarfTip: '#fff6e0', cape: '#e5314a', cheese: '#ffdc55', rind: '#ff7436', white: '#ffffff',
  };
  let fine = 1; // fine < 1: the lighter mouse for a distance
  const glow = (c, g) => { const q = MC.col(c); return [q[0], q[1], q[2], g]; };
  // ellipsoid at x,y,z
  const few = (n, m) => (fine < 0.6 ? Math.max(m, Math.round(n * fine * 1.15)) : n), ball = (rx, ry, rz, color, x = 0, y = 0, z = 0, seg = 18, rings = 12) => G.xf(G.sphere(1, color, few(seg, 6), few(rings, 5)), M.mul(M.t(x, y, z), M.s(rx, ry, rz)));
  const mirror = (g) => G.merge(g, G.xf(g, M.s(-1, 1, 1)));

  // ---------- cheese wheel: axle along X, centred on the origin ----------
  // o: face, rind colours; hole / tread [inner, outer] dimple colours or null; big / small scale the holes; spots: rind patches; dots

  // ---------- body parts ----------
  // fur that lies flat: where long hair would hide something
  const furry = (c) => (MC.as ? MC.as('FUR', c) : c), trim = (g, at) => { if (MC.MAT) for (let i = 0; i < g.p.length; i += 9) if (at((g.p[i] + g.p[i + 3] + g.p[i + 6]) / 3, (g.p[i + 1] + g.p[i + 4] + g.p[i + 7]) / 3, (g.p[i + 2] + g.p[i + 5] + g.p[i + 8]) / 3)) for (let k = 0; k < 3; k++) if (g.c[(i / 3 + k) * 4 + 3] === -MC.MAT.FUR) g.c[(i / 3 + k) * 4 + 3] = -MC.MAT.FURS; return g; };
  // a surface from (u, v) => point, its normal worked out and turned towards hint(p)
  const res = (n) => Math.max(5, Math.round((n * fine) / 2) * 2)
  const surf = (nu, nv, f, color, hint) => { const e = 1e-3; return G.grid(res(nu), res(nv), (u, v) => { const p = f(u, v), n = V.cross(V.sub(f(u + e, v), f(u - e, v)), V.sub(f(u, min(1, v + e)), f(u, max(0, v - e)))), h = hint(p); return [p, V.norm(V.len(n) < 1e-9 ? h : V.dot(n, h) < 0 ? V.mul(n, -1) : n)]; }, color); };
  // a line drawn on him: a smooth curve through the points, round at both ends. r: thickness, or a function of 0 .. 1
  const cord = (P, r, c, seg = 8) => {
    const f = typeof r === 'function' ? r : () => r, N = P.length - 1, at = (t) => { const x = clamp(t, 0, 1) * N, i = min(N - 1, Math.floor(x)), q = x - i, a = P[max(0, i - 1)], b = P[i], d = P[i + 1], e = P[min(N, i + 2)]; return [0, 1, 2].map((k) => 0.5 * (2 * b[k] + (d[k] - a[k]) * q + (2 * a[k] - 5 * b[k] + 4 * d[k] - e[k]) * q * q + (3 * b[k] - a[k] - 3 * d[k] + e[k]) * q ** 3)); };
    let len = 0; for (let i = 0; i < N; i++) len += V.len(V.sub(P[i + 1], P[i])); const e0 = min(0.3, f(0) / len), e1 = min(0.3, f(1) / len), ts = []; for (let i = 0; i < 5; i++) ts.push(e0 * (1 - cos((i / 5) * PI / 2))); const n = Math.round(18 * fine); for (let i = 0; i <= n; i++) ts.push(lerp(e0, 1 - e1, i / n)); for (let i = 1; i <= 5; i++) ts.push(1 - e1 + e1 * sin((i / 5) * PI / 2));
    return G.tube(ts.map(at), (u) => { const t = ts[Math.round(u * (ts.length - 1))], k = t < e0 ? 1 - t / e0 : t > 1 - e1 ? (t - 1 + e1) / e1 : 0; return f(t) * sqrt(max(0, 1 - k * k)) + 1e-4; }, c, res(seg));
  };
  const fluff = (from, to, r, c) => { const p = [], n = res(12); for (let i = 0; i <= n; i++) { const t = sin((i / n) * PI / 2), q = V.add(V.mul(from, 1 - t), V.mul(to, t)); p.push([q[0], q[1] + 0.12 * r * sin(t * PI), q[2]]); } return G.tube(p, (u) => { const t = sin(u * PI / 2); return r * (1 - 0.3 * t) * sqrt(max(0, 1 - t ** 6)) + 0.0004; }, c, res(12)); }; // a little tuft of hair

  // torso: a pear, origin at his bottom, neck at y = 0.50. a = 0 is the front, + towards his right hand... clothes are cut from the same shape
  const TH = 0.58, TZ = 0.94, trad = (y) => { const c = clamp((y - TH / 2) / (TH / 2), -1, 1), a = Math.acos(c); return max(0.0001, sin(a) * (0.234 - 0.078 * c - 0.014 * cos(2 * a)) * 1.06); };
  const onT = (a, y, d = 0) => { const r = trad(y) + d; return [sin(a) * r, y, -cos(a) * r * TZ]; }, outT = (p) => [p[0], (p[1] - 0.29) * 0.6, p[2]];
  // for the clothes in wardrobe.js: patch = a piece of cloth lying on him between two heights and two angles, hem = a cord along it
  const TAILOR = {
    head: (o, d, off = 0) => { const p = cast(o, d); return V.add(p, V.mul(slope(p), off)); }, // the point of his head one meets from o in direction d, lifted off it
    G, M, V, C, ball, mirror, surf, on: onT, rad: trad, cloth: (c, m = 'FELT') => (MC.as ? MC.as(m, c) : c),
    patch: (y0, y1, a0, a1, d, color, nu = 40, nv = 10) => { const f = (q, a) => (typeof q === 'function' ? q(a) : q); return surf(nu, nv, (u, v) => { const a = lerp(a0, a1, u); return onT(a, lerp(f(y0, a), f(y1, a), v), d); }, color, outT); },
    hem: (y, a0, a1, d, r, color, n = 28) => { const p = []; for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n); p.push(onT(a, typeof y === 'function' ? y(a) : y, d)); } return G.tube(p, r, color, 6); },
  };
  function torsoGeom(acc, shade) {
    const belly = (x, y, z) => (z < 0 ? 1 - smooth((hypot(x / 0.193, (y - 0.255) / 0.235) - 0.93) / 0.12) : 0);
    const g = surf(64, 40, (u, v) => onT(u * T, TH * (0.5 - 0.5 * cos(v * PI))), (x, y, z) => { const c = MC.mix(MC.mix(C.fur, C.furDark, smooth((0.15 - y) / 0.2) * 0.4), furry(C.cream), belly(x, y, z)); return [c[0], c[1], c[2], MC.col(C.fur)[3] || 0]; }, outT);
    if (acc.cape) trim(g, (x, y, z) => z > -0.06); const w = G.empty();
    if (acc.body) G.into(w, acc.body(TAILOR));
    if (acc.scarf) { // knitted: a chunky double ring; the broad end folds out over it at the back (scarfShape)
      const wool = (c) => TAILOR.cloth(c, 'KNIT'), turn = (y, r, rx, w2, c) => G.into(w, G.xf(G.torus(r, w2, wool(c), 36, 12), M.mul(M.t(0, y, 0), M.rx(rx), M.s(1.08, 0.92, 1.05)))); turn(0.485, 0.172, -0.16, 0.05, C.scarfDark); turn(0.525, 0.165, -0.02, 0.049, C.scarf);
    }
    return G.merge(g, shade(w));
  }

  // head: origin at the neck joint. Sculpted from soft shapes that melt together: skull, cheeks, snout
  const ell = (p, c, r) => { const x = p[0] - c[0], y = p[1] - c[1], z = p[2] - c[2], a = hypot(x / r[0], y / r[1], z / r[2]), b = hypot(x / r[0] ** 2, y / r[1] ** 2, z / r[2] ** 2); return b < 1e-6 ? -min(...r) : (a * (a - 1)) / b; };
  const melt = (a, b, k) => { const h = clamp(0.5 + (0.5 * (b - a)) / k, 0, 1); return lerp(b, a, h) - k * h * (1 - h); };
  const shape = (p) => { const q = [abs(p[0]), p[1], p[2]]; let d = ell(q, [0, 0.3, 0.02], [0.272, 0.265, 0.262]); d = melt(d, ell(q, [0, 0.146, 0.008], [0.296, 0.148, 0.208]), 0.1); d = melt(d, ell(q, [0, 0.092, -0.12], [0.15, 0.088, 0.15]), 0.07); d = melt(d, ell(q, [0, 0.163, -0.212], [0.108, 0.084, 0.115]), 0.075); return melt(d, ell(q, [0.056, 0.133, -0.232], [0.088, 0.071, 0.088]), 0.04); };
  const slope = (p) => { const e = 2e-3, f = (i) => { const a = p.slice(), b = p.slice(); a[i] += e; b[i] -= e; return shape(a) - shape(b); }; return V.norm([f(0), f(1), f(2)]); };
  const HC = [0, 0.215, -0.03], cast = (o, d) => { let a = 0, b = 0.75; for (let i = 0; i < 22; i++) { const m = (a + b) / 2; if (shape([o[0] + d[0] * m, o[1] + d[1] * m, o[2] + d[2] * m]) < 0) a = m; else b = m; } return [o[0] + d[0] * a, o[1] + d[1] * a, o[2] + d[2] * a]; };
  const facePt = (x, y, out = 0) => { const p = cast([x, y, -0.02], [0, 0, -1]), n = slope(p); return V.add(p, V.mul(n, out)); }; // the point of his face at x, y, seen from the front
  // where the cream of his muzzle and cheeks begins: up to the nose in the middle, higher beside it, lower towards the back
  const cream = (x, y, z) => { x = abs(x); const edge = 0.168 + 0.05 * smooth((x - 0.035) / 0.07) - 0.075 * smooth((x - 0.13) / 0.12) - 0.34 * max(0, z + 0.17); return smooth((edge - y) / 0.022 + 0.5) * smooth((0.075 - z) / 0.05); };
  const EYE_Y = 0.292, EYE_X = 0.112, EYE_Z = facePt(EYE_X, EYE_Y)[2], eyeAt = (sd) => M.mul(M.t(sd * EYE_X, 0, EYE_Z - 0.008), M.ry(-sd * 0.36), M.rx(0.1));
  const LIP = [[0, 0.127], [0.022, 0.111], [0.05, 0.107], [0.08, 0.117], [0.104, 0.139], [0.112, 0.153]]; // half of his double lip; the smile is drawn along it and the open mouth hangs from it
  // His head and ears always have the same shape, only the hair changes colour. So each is made once, in black hair, and then only dyed: what is hair is known by its material,
  // and how much of it is hair by how little cream is in it. That takes a tenth of the time of making it again
  const molds = new Map();
  function dyed(name, make, all, skin = C.cream) { // skin: the colour the hair turns into
    // all: every bit of it has the colour of the hair
    if (!MC.as) return make(); const key = `${name} ${fine}`, H = furry('#000000'), CR = MC.col(skin)[0]; let m = molds.get(key);
    if (!m) { const was = C.fur; C.fur = H; try { m = make(); } finally { C.fur = was; } molds.set(key, m); }
    const c = m.c.slice(), f = MC.col(C.fur); for (let i = 0; i < c.length; i += 4) if (all) { c[i] = f[0]; c[i + 1] = f[1]; c[i + 2] = f[2]; } else if (c[i + 3] === H[3] || c[i + 3] === -MC.MAT.FURS) { /* long and short hair */ const w = 1 - c[i] / CR; if (w > 0) { c[i] += w * f[0]; c[i + 1] += w * f[1]; c[i + 2] += w * f[2]; } } return { p: m.p, n: m.n, c };
  }
  function headGeom(tuft) {
    const g = trim(G.grid(res(72), res(52), (u, v) => { const b = PI * v ** 1.18, a = u * T, d = [sin(b) * cos(a), sin(b) * sin(a), -cos(b)], p = cast(HC, d); return [p, slope(p)]; }, (x, y, z) => { const c = MC.mix(C.fur, furry(C.cream), cream(x, y, z)); return [c[0], c[1], c[2], MC.col(C.fur)[3] || 0]; }), (x, y, z) => z < -0.04 && (hypot((abs(x) - EYE_X) / 0.12, (y - EYE_Y) / 0.15) < 1 || (abs(x) < 0.24 && y < 0.25)));
    const N = facePt(0, 0.19); G.into(g, ball(0.046, 0.039, 0.037, C.nose, 0, 0.199, N[2] - 0.01, 18, 14)); G.into(g, ball(0.016, 0.009, 0.007, glow(C.white, 0.9), -0.013, 0.22, N[2] - 0.039, 8, 6));
    // his rosy cheeks are painted on by the shader (`blush` of opt.head), in the skin itself
    // the smile: from under his nose down, then up to both cheeks
    const mark = (pts, r, c = C.line, seg = 8) => cord(pts.map(([x, y]) => facePt(x, y, 0.002)), r, c, seg);
    G.into(g, mark([[0, 0.158], [0, 0.142], [0, 0.127]], 0.0062)); // the lips themselves are lipsGeom: they bend
    // whiskers, tufts at the cheeks and by the ears; the brows are browGeom: they move
    for (const [y, dy] of [[0.168, 0.022], [0.128, -0.034]]) { const a = facePt(0.17, y); G.into(g, mirror(cord([a, [0.285, y + dy * 0.55, a[2] - 0.004], [0.385, y + dy - 0.006, a[2] + 0.05]], (t) => 0.0072 * (1 - 0.22 * t), C.line, 8))); } // two on each side, round at the ends
    for (const [y, z, w, l, r] of [[0.175, 0.02, 0.02, 0.05, 0.02], [0.138, 0.012, 0.026, 0.055, 0.021], [0.1, 0.02, 0.024, 0.05, 0.02]]) { const p = cast([0, y, z], [1, 0, 0]), q = cast([0, y - l * 0.6, z], [1, 0, 0]); G.into(g, mirror(fluff([p[0] - 0.012, y + 0.02, z - 0.008], [max(q[0], p[0] - 0.02) + w, y - l * 0.62, z + 0.018], r, C.fur))); }
    if (tuft) for (const [x, h, lean] of [[0, 0.12, 0], [-0.045, 0.085, -0.06], [0.045, 0.085, 0.06]]) G.into(g, cord([[x * 0.6, 0.54, -0.03], [x + lean * 0.4, 0.545 + h * 0.6, -0.04], [x + lean, 0.545 + h, 0.01], [x + lean * 1.1, 0.545 + h * 1.02, 0.035]], (t) => 0.034 * (1 - t * 0.6), C.fur, 10));
    return g;
  }
  // One eyebrow (his left), lying on his forehead: origin in its middle, x outwards, y up, z away from the skin. browAt(up) finds that place on the forehead, however high it is
  const BROW = [0.114, 0.427], browAt = (up, inw = 0) => { const p = facePt(BROW[0] - inw, BROW[1] + up, 0.002), n = slope(p), x = V.norm(V.cross(n, [0, 1, 0])), X = x[0] < 0 ? V.mul(x, -1) : x, y = V.cross(n, X), Y = y[1] < 0 ? V.mul(y, -1) : y; return [...X, 0, ...Y, 0, ...n, 0, ...p, 1]; };
  const browGeom = () => { const m = browAt(0), o = m.slice(12, 15), to = (p) => { const d = V.sub(p, o); return [0, 4, 8].map((k) => d[0] * m[k] + d[1] * m[k + 1] + d[2] * m[k + 2]); }; return cord([[0.07, 0.416], [0.098, 0.433], [0.132, 0.431], [0.158, 0.414]].map(([x, y]) => to(facePt(x, y, 0.002))), (t) => 0.0088 * (1 - 0.3 * abs(t - 0.45) * 2), C.line, 8); };
  // ear: origin at its root, a big cup facing forward
  const EAR_DEEP = '#f4958d'; // as much red as the pink: dyed() tells hair from skin by the red
  function earGeom() {
    const RX = 0.192, RY = 0.226, CX = 0.122, CY = 0.178, PR = [[0, 0.05], [0.35, 0.05], [0.65, 0.043], [0.87, 0.027], [0.98, 0.004], [1, -0.014], [0.975, -0.031], [0.92, -0.036], [0.86, -0.028], [0.8, -0.01], [0.7, 0.008], [0.5, 0.02], [0.25, 0.026], [0, 0.028]], K = PR.length - 1;
    const pr = (v) => { const q = clamp(v, 0, 1) * K, i = min(K - 1, Math.floor(q)), f = q - i, a = PR[max(0, i - 1)], b = PR[i], c = PR[i + 1], d = PR[min(K, i + 2)], h = (k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f ** 3); return [max(0, h(0)), h(1)]; };
    const at = (u, v) => { const [r, z] = pr(v), a = u * T, egg = 1 - 0.07 * sin(a); return [CX + cos(a) * r * RX * egg, CY + sin(a) * r * RY, z]; };
    // one single skin from the back over the rim into the cup; the pink is only its colour and fades into the fur
    const rad = (x, y) => { const X = (x - CX) / RX, Y = (y - CY) / RY, l = hypot(X, Y); return l < 1e-6 ? 0 : l / (1 - 0.07 * (Y / l)); }, cup = (x, y, z) => { const q = rad(x, y); return z < 0.039 - 0.045 * q ** 4 ? smooth((0.9 - q) / 0.075) : 0; };
    // which way it faces comes from the shape alone, all the way round the rim: guessing it (as surf does) turned a thin strip inside the rim the wrong way, a bright line
    const face = (u, v) => { const e = 1e-3, p = at(u, v), n = V.cross(V.sub(at(u, min(1, v + e)), at(u, max(0, v - e))), V.sub(at(u + e, v), at(u - e, v))); return [p, V.len(n) < 1e-9 ? [0, 0, v < 0.5 ? 1 : -1] : V.norm(n)]; };
    const g = G.grid(res(48), res(40), face, (x, y, z) => { const k = cup(x, y, z), c = MC.mix(C.fur, MC.mix(C.pink, EAR_DEEP, smooth((0.62 - rad(x, y)) / 0.5) * 0.75), k); return [c[0], c[1], c[2], MC.col(C.fur)[3] || 0]; });
    for (const [x, y, dx, dy] of [[0.012, 0.115, 0.062, 0.062], [0.018, 0.08, 0.082, 0.034], [0.026, 0.05, 0.078, 0.006]]) G.into(g, fluff([x, y, 0.004], [x + dx, y + dy, -0.03], 0.021, C.fur)); // hair at the root
    return trim(g, (x, y, z) => z < 0.006 || cup(x, y, z) > 0.02);
  }
  // His eyes are no balls: a thin skin that follows his face, on which the shader (gfx.js, eye()) draws white, iris, highlights, lid and lash line. Origin at the height of his eyes
  const EYE_MAT = 39, eyeGeom = () => mirror(surf(26, 22, (u, v) => { const x = 0.018 + u * 0.196, y = -0.115 + v * 0.232, r = min(1, hypot((x - EYE_X) / 0.07, y / 0.095)), p = facePt(x, EYE_Y + y, 0.0035 + 0.0055 * (1 - r * r)); return [p[0], p[1] - EYE_Y, p[2]]; }, (() => { const c = MC.col(C.fur); return [c[0], c[1], c[2], -EYE_MAT]; })(), () => [0, 0, -1]));
  const swirlGeom = () => { const p = []; for (let i = 0; i <= 30; i++) { const a = i * 0.42, r = 0.004 + 0.0019 * i; p.push([cos(a) * r, sin(a) * r, -0.004]); } return G.xf(G.tube(p, 0.0075, C.dark, 6), M.s(1, 1.15, 0.5)); };
  // The open mouth is part of his face: it lies on the skin, its top edge IS the double lip line (LIP, drawn on the head, always in front of it), and the jaw drops from there. q: 0 closed .. 1.2 wide
  const lipY = (() => { const L = []; for (let i = 0; i < 5; i++) for (let k = 0; k < 12; k++) { const t = k / 12, a = i ? LIP[i - 1] : [-0.022, 0.111], b = LIP[i], c = LIP[i + 1], d = LIP[min(5, i + 2)]; L.push([0, 1].map((n) => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t ** 3))); } return (x) => { x = abs(x); let i = 0; while (i < L.length - 2 && L[i + 1][0] < x) i++; const a = L[i], b = L[i + 1]; return lerp(a[1], b[1], clamp((x - a[0]) / (b[0] - a[0]), 0, 1)); }; })();
  // his double lip, k: 0 smiling .. 1 hanging down in a frown
  const FROWN = [[0, 0.127], [0.023, 0.127], [0.049, 0.121], [0.074, 0.107], [0.093, 0.087], [0.099, 0.074]], LIPS = 12;
  const lipsGeom = (k) => mirror(cord(LIP.map((a, i) => facePt(lerp(a[0], FROWN[i][0], k), lerp(a[1], FROWN[i][1], k), 0.002)), (t) => 0.0068 * (1.12 - 0.45 * t), C.line, 8));
  const MOUTHS = 18, mouthGeom = (q) => {
    const g = G.empty(), W = 0.05 + 0.017 * min(1, q), D = 0.082 * q ** 0.85, low = (x) => lipY(x) + (0.107 - lipY(x)) * (1 - (x / W) ** 2) - D * max(0, 1 - abs(x / W) ** 2.3) ** 0.62, out = () => [0, 0, -1];
    const px = (u) => W * sin((u - 0.5) * PI); // close together at the corners
    G.into(g, surf(26, 8, (u, v) => { const x = px(u); return facePt(x, lerp(lipY(x), low(x), v), 0.0042); }, (x, y) => MC.mix('#4f1719', '#84292a', smooth((lipY(x) - y) / max(0.02, D))), out));
    if (D > 0.02) { const Y = low(0), H = D * 0.56, TW = W * 0.8, top = (x) => max(low(x), Y + H * sqrt(max(0, 1 - (x / TW) ** 2)) - 0.006 * Math.exp(-((x / 0.012) ** 2)) * min(1, D / 0.05)); // his tongue, with a soft dip in the middle
      G.into(g, surf(22, 8, (u, v) => { const x = TW * sin((u - 0.5) * PI); return facePt(x, lerp(top(x), low(x), v), 0.0046 + 0.0066 * min(1, ((top(x) - low(x)) / H) * 1.6) * sqrt(max(0, sin(min(1, v * 1.15) * PI * 0.87)))); }, '#f4958e', out)); }
    const P = []; for (let i = 0; i <= 22; i++) { const x = px(i / 22); P.push(facePt(x, low(x), 0.003)); } G.into(g, cord(P, 0.0062, C.line, 8)); return g;
  };
  // paw: +Y continues the arm
  // hand: wrist at the origin, fingers along +Y, palm facing +Z, thumb at +X (his right hand; the left one is its mirror picture). curl: 0 open .. 1 loosely closed
  const handGeom = (curl) => {
    const g = G.merge(ball(0.044, 0.05, 0.034, C.pink, 0, 0.012, 0, 16, 12), ball(0.053, 0.05, 0.034, C.pink, 0, 0.048, 0.002, 18, 12), ball(0.024, 0.03, 0.02, C.pink, 0.028, 0.034, 0.014, 12, 8));
    const finger = (x, y, z, a, l, r, bend) => { const p = [[x, y, z]]; let q = [x, y, z]; for (let i = 0; i < 4; i++) { const b = bend * (i + 0.6) / 3, c = cos(b) * l / 4; q = [q[0] + sin(a) * c, q[1] + cos(a) * c, q[2] + sin(b) * l / 4]; p.push(q); } G.into(g, G.tube(p, (t) => r * (1 - 0.1 * t), C.pink, few(10, 6))); G.into(g, ball(r * 0.9, r * 0.9, r * 0.9, C.pink, q[0], q[1], q[2], 12, 8)); };
    const o = 1 - 0.6 * curl; finger(-0.032, 0.07, 0, -0.34 * o, 0.058, 0.0205, 0.25 + 1.15 * curl); finger(0, 0.078, 0, -0.02, 0.064, 0.021, 0.2 + 1.15 * curl); finger(0.032, 0.07, 0, 0.3 * o, 0.058, 0.0205, 0.25 + 1.1 * curl); finger(0.034, 0.03, 0.008, 1.0 - 0.3 * curl, 0.058, 0.0205, 0.35 + 0.7 * curl);
    return g;
  };
  const footGeom = () => G.merge(ball(0.071, 0.046, 0.145, C.pink, 0, 0, -0.062, 20, 12), ball(0.05, 0.05, 0.05, C.pink, 0, 0.022, 0.012, 14, 10), ...[-1, 0, 1].map((i) => ball(0.032, 0.034, 0.052, C.pink, i * 0.048, -0.005, -0.196 + abs(i) * 0.022, 12, 8)), ...[-0.5, 0.5].map((i) => G.tube([[i * 0.048, 0.027, -0.162], [i * 0.05, 0.021, -0.199], [i * 0.053, 0.004, -0.226]], 0.0035, C.pinkDeep, 5)));
  function starRing() { const g = G.empty(), s = G.extrude(G.star(0.1, 0.052), 0.04, glow('#ffd21f', 0.45), glow('#ff9f1a', 0.3)); for (let i = 0; i < 5; i++) G.into(g, G.xf(s, M.mul(M.ry((i / 5) * T), M.t(0, i % 2 ? 0.05 : -0.03, 0.56), M.rz(i), M.s(i % 2 ? 0.8 : 1.05)))); return g; }

  // ---------- soft limbs ----------
  const TUBES = [ // rings, sides, colour(t)
    { k: 'armL', n: 28, s: 16, c: (t) => (C.sleeve ? C.sleeve(t) : 0) || C.fur, cap: 5 }, { k: 'armR', n: 28, s: 16, c: (t) => (C.sleeve ? C.sleeve(t) : 0) || C.fur, cap: 5 }, // sleeve, leg: clothes on his arms and legs
    { k: 'legL', n: 10, s: 14, c: (t) => (C.leg ? C.leg(t) : 0) || C.fur }, { k: 'legR', n: 10, s: 14, c: (t) => (C.leg ? C.leg(t) : 0) || C.fur },
    { k: 'tail', n: 34, s: 9, c: (t) => MC.mix(C.pinkDeep, C.pink, min(1, t * 3)) },
    { k: 'sc1', n: 24, s: 12, c: () => C.scarfDark }, // its outer side, with the star knitted in: js/ranks.js
    { k: 'cape', n: 14, s: 20, c: (t) => (t > 0.92 ? '#ffd23f' : C.cape) },
  ];
  function makeSoft(R) {
    const g = G.empty(), idx = []; let v = 0; const tubes = {}; // each ring is stored twice, since the colour may change there
    for (const q of TUBES) {
      tubes[q.k] = { n: q.n, s: q.s, at: v, pts: new Float32Array(q.n * 3), w: new Float32Array(q.n), th: new Float32Array(q.n), tilt: new Float32Array(q.n), fr: new Float32Array(q.n * 9), wrap: 0, cap: q.cap || 0 };
      for (let j = 0; j < q.n - 1; j++) for (let i = 0; i < q.s; i++) { const a = v + i, b = a + q.s + 1; idx.push(a, a + 1, b + 1, a, b + 1, b); if (i === q.s - 1) for (let r = 0; r < 2; r++) for (let e = 0; e <= q.s; e++) { g.p.push(0, 0, 0); g.n.push(0, 1, 0); g.c.push(1, 1, 1, 0); v++; } }
    }
    const paint = () => { const a = new Uint8Array(v * 4); let i = 0; for (const q of TUBES) for (let j = 0; j < q.n - 1; j++) for (const r of [j, j + 1]) for (let e = 0; e <= q.s; e++) { const c = MC.col(q.c((j + 0.5 - (q.cap || 0)) / (q.n - 1 - (q.cap || 0)) + (r - j - 0.5) * 0.0001)); for (let k = 0; k < 3; k++) a[i++] = Math.round(c[k] * 255); a[i++] = MC.enc4 ? MC.enc4(c[3] || 0) : 0; }
      const gl = R.gl; gl.bindBuffer(gl.ARRAY_BUFFER, mesh.bufs[2]); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); P.fill(0); }; // also forgets tubes that are no longer worn
    g.i = new Uint16Array(idx); const mesh = R.mesh(g, null, null, true); mesh.ctr = [0, 0.4, 0]; mesh.rad = 2.2;
    const P = new Float32Array(v * 3), Nn = new Float32Array(v * 3), rp = new Float32Array(12 * 40 * 3), rn = new Float32Array(12 * 40 * 3);
    const bend = (tb, rx, ry, rz, wrap = 0) => { // wrap curls the wide edges towards the body
      // rx,ry,rz: which way the wide side faces
      const { n, s, pts, w, th, tilt, fr } = tb; tb.wrap = wrap; let ax = rx, ay = ry, az = rz;
      for (let j = 0; j < n; j++) {
        const a = max(0, j - 1) * 3, b = min(n - 1, j + 1) * 3; let dx = pts[b] - pts[a], dy = pts[b + 1] - pts[a + 1], dz = pts[b + 2] - pts[a + 2], l = hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
        let k = ax * dx + ay * dy + az * dz; ax -= k * dx; ay -= k * dy; az -= k * dz; l = hypot(ax, ay, az); if (l < 1e-4) { ax = dy; ay = -dx; az = 0; l = hypot(ax, ay) || 1; } ax /= l; ay /= l; az /= l;
        const bx = dy * az - dz * ay, by = dz * ax - dx * az, bz = dx * ay - dy * ax, W = w[j], H = th[j]; { const f = j * 9; fr[f] = ax; fr[f + 1] = ay; fr[f + 2] = az; fr[f + 3] = bx; fr[f + 4] = by; fr[f + 5] = bz; fr[f + 6] = dx; fr[f + 7] = dy; fr[f + 8] = dz; }
        for (let i = 0; i <= s; i++) { const q = (i / s) * T, c = cos(q), e = sin(q), o = (j * (s + 1) + i) * 3; let nx = c * H, ny = e * W; let m = hypot(nx, ny) || 1; nx /= m; ny /= m; const off = e * H - wrap * c * c * W; if (wrap) { nx = c * abs(c) ** 8 + Math.sign(ny) * 2 * wrap * c; m = hypot(nx, ny) || 1; nx /= m; ny /= m; }
          rp[o] = pts[j * 3] + ax * c * W + bx * off; rp[o + 1] = pts[j * 3 + 1] + ay * c * W + by * off; rp[o + 2] = pts[j * 3 + 2] + az * c * W + bz * off;
          const u = tilt[j], f = u ? sqrt(1 - u * u) : 1; rn[o] = (ax * nx + bx * ny) * f - dx * u; rn[o + 1] = (ay * nx + by * ny) * f - dy * u; rn[o + 2] = (az * nx + bz * ny) * f - dz * u; }
      }
      let o = tb.at * 3;
      for (let j = 0; j < n - 1; j++) for (let q = j * (s + 1) * 3, e = q + (s + 1) * 6; q < e; q++) { P[o] = rp[q]; Nn[o++] = rn[q]; }
    };
    const upload = () => { const gl = R.gl; gl.bindBuffer(gl.ARRAY_BUFFER, mesh.bufs[0]); gl.bufferData(gl.ARRAY_BUFFER, P, gl.DYNAMIC_DRAW); gl.bindBuffer(gl.ARRAY_BUFFER, mesh.bufs[1]); gl.bufferData(gl.ARRAY_BUFFER, Nn, gl.DYNAMIC_DRAW); };
    // lays something made flat (x across, y down along the cloth, height off it: js/ranks.js) on the outer side of a wide piece of cloth, as that is bent now
    const lay = (m, tb, len) => {
      const { p, n } = m.flat, { pts, w, th, fr, wrap } = tb, N = tb.n, X = m.at || (m.at = new Float32Array(p.length)), Y = m.no || (m.no = new Float32Array(p.length)), A = [0, 0, 0], B = [0, 0, 0], D = [0, 0, 0], O = [0, 0, 0];
      for (let i = 0; i < p.length; i += 3) {
        const s = max(0, p[i + 1] / len) * (N - 1), j = min(N - 2, Math.floor(s)), t = s - j, tt = min(1, t), W = w[j] + (w[j + 1] - w[j]) * tt, H = th[j] + (th[j + 1] - th[j]) * tt, x = p[i], c = clamp(x / W, -1, 1), h = p[i + 2] + sqrt(1 - c * c) * H - wrap * c * c * W;
        for (let k = 0; k < 3; k++) { const a = j * 9 + k, b = a + 9; A[k] = fr[a] + (fr[b] - fr[a]) * tt; B[k] = fr[a + 3] + (fr[b + 3] - fr[a + 3]) * tt; D[k] = fr[a + 6] + (fr[b + 6] - fr[a + 6]) * tt; O[k] = pts[j * 3 + k] + (pts[j * 3 + 3 + k] - pts[j * 3 + k]) * t; }
        const nx = n[i] + n[i + 2] * 2 * wrap * c, ny = n[i + 1], nh = n[i + 2]; for (let k = 0; k < 3; k++) { X[i + k] = O[k] + A[k] * x + B[k] * h; Y[i + k] = A[k] * nx + D[k] * ny + B[k] * nh; }
      }
      const gl = R.gl; gl.bindBuffer(gl.ARRAY_BUFFER, m.bufs[0]); gl.bufferData(gl.ARRAY_BUFFER, X, gl.DYNAMIC_DRAW); gl.bindBuffer(gl.ARRAY_BUFFER, m.bufs[1]); gl.bufferData(gl.ARRAY_BUFFER, Y, gl.DYNAMIC_DRAW);
    };
    return { mesh, tubes, bend, upload, paint, lay };
  }

  const shared = new WeakMap(); // static meshes, one set per renderer
  // a shape of his that a background thread has made already (js/forge.js, in the Character Creator); in the thread itself MC.forging is set and they are gathered
  const stocked = (k, make) => { const S = MC.stock, n = 'rolliko|' + k; if (S && S.has(n)) return S.get(n); const g = make(); if (S && MC.forging) S.set(n, g); return g; };
  function parts(R) {
    let p = shared.get(R); if (p) return p;
    const q = { foot: () => G.xf(footGeom(), M.mul(M.t(0, 0.005, 0), M.s(1.24, 1.12, 1.22))), hand: () => handGeom(0), paw: () => handGeom(0.6), stars: () => starRing(), bubble: () => G.sphere(1, '#c9f2ff', 32, 20) };
    q.eye_swirl = () => swirlGeom(); q.brow = () => browGeom(); for (let i = 1; i <= MOUTHS; i++) q['mouth' + i] = () => mouthGeom((i / MOUTHS) * 1.2); for (let i = 0; i <= LIPS; i++) q['lips' + i] = () => lipsGeom(i / LIPS);
    p = {}; for (const k in q) p[k] = R.mesh(stocked('part ' + k, q[k]));
    shared.set(R, p); return p;
  }

  // ---------- poses ----------
  // m*: his feet in the path frame; yaw + left, roll + right, tum = somersault about his middle
  // b*: torso; tp pitch forward, tr roll right, sy stretch. h*: head. l/r h/f: hands and feet in his own space. w*: wheel.
  const REST = {
    mx: 0, my: TOP, mz: 0, yaw: 0, roll: 0, tum: 0, tumz: 0, bx: 0, by: 0.1, bz: 0.02, tp: 0.05, tr: 0, ty: 0, sy: 1,
    hy: 0, hp: 0, hr: 0, hdy: 0, hdz: 0, ear: 0, ears: 0,
    lhx: -0.52, lhy: 0.6, lhz: -0.05, rhx: 0.52, rhy: 0.6, rhz: -0.05,
    lfx: -0.13, lfy: 0.045, lfz: 0.02, lfp: 0, lfr: 0, lft: 0, rfx: 0.13, rfy: 0.045, rfz: 0.02, rfp: 0, rfr: 0, rft: 0, splay: 0.42,
    wx: 0, wy: 0, wz: 0, wa: 0, wt: 0, wsq: 1, tail: 0, mouth: 0, wide: 0, glad: 0, elb: 0, ex: 0, ey: 0, br: 0, bt: 0, bq: 0, // br: brows up or down; bt: + worried (inner ends up), - determined; bq: one up, one down; ex, ey: where a move makes his eyes go; glad: happy closed eyes; elb: elbows out
  };
  const KEYS = Object.keys(REST);
  const BELLY = { by: 0.03, bz: 0.32, tp: 1.42, hp: 0, hdy: -0.085, hdz: 0.03, lhx: -0.315, lhy: 0.0, lhz: -0.2, rhx: 0.315, rhy: 0.0, rhz: -0.2, lfx: -0.4, lfy: -0.2, lfz: 0.34, lfp: -1.1, lfr: 1.35, rfx: 0.4, rfy: -0.2, rfz: 0.34, rfp: -1.1, rfr: 1.35, splay: 0, ear: 0.45 };
  const SIT = { by: 0, bz: 0.06, tp: -0.12, lhx: -0.34, lhy: 0.125, lhz: -0.12, rhx: 0.34, rhy: 0.125, rhz: -0.12, lfx: -0.2, lfy: 0.1, lfz: -0.33, lfp: 1.15, rfx: 0.2, rfy: 0.1, rfz: -0.33, rfp: 1.15, splay: 0.45 };
  const SAD = { by: 0, bz: 0.03, tp: 0.2, tr: 0, roll: 0, yaw: 0, lhx: -0.2, lhy: 0.15, lhz: -0.3, rhx: 0.2, rhy: 0.15, rhz: -0.3, lfx: -0.18, lfy: 0.0, lfz: -0.42, lfp: 0.5, rfx: 0.18, rfy: 0.0, rfz: -0.42, rfp: 0.5, splay: 0.4, hp: 0.12, ear: -0.35, ears: 0.62, mouth: 0, wide: 0, tail: -0.5 }; // sits on his wheel, all hope gone
  const mixIn = (p, q, k) => { if (k > 0) for (const n in q) p[n] += (q[n] - p[n]) * k; };
  const wheelTop = (z) => sqrt(max(0, RAD * RAD - z * z)) - RAD; // height of the tread below the summit
  const cheeseTop = (x) => { const e = max(0, abs(x) - FLAT); return R_EDGE + sqrt(max(0, EDGE * EDGE - e * e)); }, R_EDGE = RAD - EDGE;
  const wheelLift = (a) => EDGE - EDGE * abs(cos(a)) + (HW - EDGE) * abs(sin(a)); // keeps a tilted wheel resting on the ground
  const ARM = 0.86, LEGS = 0.04; // arm length: 1 is long, smaller is stubbier; how much longer his legs are than the poses think
  const SIT_X = 1.16, KICK = -1.2, PUSH_YAW = PI / 2, SIT_YAW = 2.45;

  MC.createMouse = function (R0, look0, lite, slowly) { // lite: also keep a lighter body for when he is small in the picture. slowly: he is not there yet, call work() every frame until it says false, then draw him
    const look = { fur: 'rolliko', acc: 'star', wheel: 'cheddar', rank: 1, ...look0 }, pick = (list, id) => list.find((q) => q.id === id) || list[0];
    let acc, wh, whirl = 0, far = false;
    const A = { ...parts(R0) }, soft = makeSoft(R0), tb = soft.tubes, opt = {};
    const O = (k, o) => (opt[k] = o);
    O('wheel', { gloss: 0.45, shine: 50, rim: 0.3 }); O('fur', { gloss: 0.12, shine: 18, rim: 0.55, fur: MC.MAT ? { mat: MC.MAT.FUR, len: 0.011, n: 5 } : null }); O('head', { ...opt.fur, blush: [0.188, 0.178, 0.074, 0.054] }); /* rosy cheeks: where on his face, how wide and high */ O('skin', { gloss: 0.3, shine: 40, rim: 0.4 });
    O('eye', { gloss: 0.9, shine: 90, rim: 0.1, cast: false }); O('eyes', { gloss: 0.42, shine: 60, rim: 0, cast: false, alpha: 0.999, iris: [0, 0, 1, 1], lid: [0, 1, 0, 0] }); O('star', { gloss: 0.4, shine: 30, rim: 0.3 }); O('bubble', { gloss: 1, shine: 120, rim: 1, alpha: 0.24, cast: false, noShadow: true });
    // ---- his look: { fur, acc, wheel, rank }, rank: 1 .. 5, or 0 for none. Every piece is kept for a while, so that going back to something is free ----
    let hurry = false; const kept = new Map(), KEEP = 34, whole = (g) => { hurry = true; while (g.next) { const n = g.next(); if (n.done) g = n.value; } hurry = false; return g; }; // a shape that takes long may be a function* with pauses (the stone wheel)
     let on = {}, job = null; // on: what he really wears; job: what is being made for him
    const shade = (g) => { if (g && look.dark) g.skin = g.coat = null; if (g && look.dark) for (let i = 0; i < g.c.length; i += 4) { g.c[i] = 0.035; g.c[i + 1] = 0.028; g.c[i + 2] = 0.05; g.c[i + 3] = 0; } return g; }; // dark: only its shape shows (not won yet)
    const dye = () => { // the colours the pieces are made in
      const a = pick(MC.ACCESSORIES, look.acc), f = pick(MC.FURS, look.fur), black = (f) => (f && look.dark ? (t) => (f(t) ? '#090710' : 0) : f), wool = (f) => (f && !look.dark ? (t) => { const c = f(t); return c ? TAILOR.cloth(c) : 0; } : black(f));
      C.fur = MC.as ? MC.as('FUR', f.fur) : f.fur; C.furDark = MC.as ? MC.as('FUR', f.dark) : f.dark; C.sleeve = wool(a.sleeve); C.leg = wool(a.leg); // an outfit is a hat and a body piece
    };
    const mesh = (g) => { if (!g.flat) return R0.mesh(g); const m = R0.mesh(g, g.uv || new Float32Array((g.p.length / 3) * 2), null, true); m.flat = g; m.ctr = [0, 0.4, 0]; m.rad = 2.2; if (g.coat && R0.coat) m.coat = R0.coat(g.coat); g.coat = null; return m; }, toss = (m) => { if (m.coat) { m.coat.free(); m.coat = null; } R0.free(m); }; // flat: it is bent with soft cloth every frame
    const pieces = () => { // [where it goes, its name, how it is made]
      const a = pick(MC.ACCESSORIES, look.acc), w = pick(MC.WHEELS, look.wheel), f = pick(MC.FURS, look.fur).id, d = look.dark ? ' dark' : '', L = [], both = (k, key, make) => { L.push([k, `${k} ${key}`, () => stocked(`${k} ${key}`, make)]); if (lite) L.push([k + 'Lo', `${k}Lo ${key}`, () => { fine = 0.62; try { return make(); } finally { fine = 1; } }]); };
      both('torso', `${f} ${a.id}${d}`, () => torsoGeom(a, shade)); both('head', `${f} ${a.tuft ? 1 : 0}`, () => dyed('head' + (a.tuft ? 1 : 0), () => headGeom(a.tuft))); both('ear', f, () => dyed('ear', earGeom, false, C.pink)); L.push(['eyes', 'eyes ' + f, () => stocked('eyes ' + f, () => dyed('eyes', eyeGeom, true))]);
      if (a.geom) L.push(['hat', `hat ${a.id}${d}`, () => stocked(`hat ${a.id}${d}`, () => shade(a.geom(TAILOR)))]); if (a.rank && look.rank) L.push(['rank', `rank ${a.id} ${look.rank}${d}`, function* () { const g = MC.rankGeom(a, look.rank, TAILOR); return shade(g.next ? yield* g : g); }]); /* js/ranks.js */ if (a.pad) L.push(['pad', `pad ${a.id}${d}`, () => shade(a.pad(TAILOR))]); if (a.spin) L.push(['spin', `spin ${a.id}${d}`, () => shade(a.spin())]); L.push(['wheel', `wheel ${w.id}${d}`, function* () { if (w.skin && !look.dark) { R0.skinSoon(w.skin); while (!hurry && !R0.skinReady(w.skin)) yield; if (!hurry) { R0.skin(w.skin); yield; } } const g = w.geom(); return shade(g.next ? yield* g : g); }]); return L;
    };
    // all at once
    function setLook(n) { Object.assign(look, n); job = null; wearIt(); }
    // little by little, a piece at a time, while he still wears the old things: call work() every frame, then() comes when he has it on
    function change(n, then) { Object.assign(look, n); job = { then, list: pieces().filter((q) => !kept.has(q[1])) }; }
    function work(ms = 4) {
      if (!job) return false; const t0 = performance.now(), L = job.list; dye();
      while (L.length) { const q = L[0]; if (!q[3]) { const g = q[4] || q[2](); if (g.next) { q[4] = g; const n = g.next(); if (n.done) q[3] = n.value; } else q[3] = g; } else { kept.set(q[1], mesh(q[3])); L.shift(); } if (performance.now() - t0 > ms) return true; }
      const { then } = job; job = null; wearIt(); then && then(); return false;
    }
    function wearIt() {
      dye(); for (const k of ['hat', 'rank', 'spin', 'pad']) A[k] = null; for (const [k, key, make] of pieces()) { const m = kept.get(key) || mesh(whole(make())); kept.delete(key); kept.set(key, m); A[k] = m; } // the newest stand last
      for (const [key, m] of kept) { if (kept.size <= KEEP) break; if (!Object.values(A).includes(m)) { toss(m); kept.delete(key); } }
      acc = pick(MC.ACCESSORIES, look.acc); wh = pick(MC.WHEELS, look.wheel); if (on.fur !== look.fur || on.acc !== look.acc || !on.dark !== !look.dark) soft.paint();
      O('wheel', { gloss: 0.45, shine: 50, rim: 0.3, mat: MC.MAT ? MC.MAT.CHEESE : 0, ...wh.look }); s.lg.fresh = s.rg.fresh = true;
      if (on.acc && on.acc !== look.acc) { idler.go = MOVES.proud; idler.last = 'proud'; idler.T = 0; } on = { ...look };
    }
    O('pad', { gloss: 0.6, shine: 70, rim: 0.4 }); O('rank', { gloss: 0.18, shine: 24, rim: 0.4, mat: MC.MAT ? MC.MAT.FELT : 0, cast: false }); O('knit', { gloss: 0.1, shine: 12, rim: 0.5, cast: false }); O('hat', { gloss: 0.18, shine: 24, rim: 0.4, mat: MC.MAT ? MC.MAT.FELT : 0 });
    let P = { ...REST }, F = { ...REST }, prev = null, lastX = 0, lastZ = 0, mid = null, count = 0, tris = 0;
    // smoothed state
    const s = { sp: 0, lean: 0, leanV: 0, crouch: 0, tip: 0, air: 0, vy: 0, sway: 0, swayV: 0, wind: 0, land: 9, jump: 0, jumpD: 1, wasAir: false, joy: 0, cheer: 0, blink: 2, look: 0, lookT: 0, lookP: 0, earV: 0, ear: 0, h: 0, turn: 0, acc: 0, bub: 0, wave: 0, fdx: 0, fdy: 0, fdz: 0, wdx: 0, wdy: 0, wdz: 0, camYaw: 0, diz: 0, lg: { y: 0, p: 0, t: 0, fresh: true }, rg: { y: 0, p: 0, t: 0, fresh: true } };
    if (slowly) change({}); else setLook({});

    // Rest one foot on the wheel: finds the height, pitch and sideways tilt that sit its sole on the surface at x, z.
    const SOLE = [0.07, 0.01, -0.06, -0.13, -0.2], SINK = 0.021, step1 = { y: 0, pitch: 0, tilt: 0 };
    function plant(x, z, roll, k) {
      const top = wh.top || cheeseTop, h = (dx, dz) => { const zz = z + dz, r = top(x + dx, Math.atan2(zz, RAD) + roll, k); return sqrt(max(0.01, r * r - zz * zz)) - RAD; };
      const row = (dz) => max(h(-0.04, dz), h(0, dz), h(0.04, dz));
      const heel = max(row(0.05), row(0.015)), toe = max(row(-0.1), row(-0.15)), m = (heel - toe) / 0.16; let y = -9; // m: slope along the foot, + = heel higher
      for (const q of SOLE) y = max(y, row(q) - m * q);
      const sd = 0.05, tilt = clamp((max(h(-sd, 0), h(-sd, -0.1)) - max(h(sd, 0), h(sd, -0.1))) / (2 * sd), -0.5, 0.5);
      step1.y = y + 0.045 - SINK; step1.pitch = -Math.atan(m); step1.tilt = Math.atan(tilt); return step1;
    }

    // ---- standing still: he hangs his arms, shifts his weight, looks about, and every few seconds does something, never the same twice running ----
    const drift = (t, n) => sin(t * 0.73 + n * 1.7) * 0.5 + sin(t * 1.31 + n * 4.1) * 0.32 + sin(t * 2.17 + n * 7.7) * 0.18; // a slow, never repeating to and fro
    const wrist = (p, sd, x, y, z, k) => hand(p, sd, 0.15 + (x - 0.15) / ARM, 0.5 + (y - 0.5) / ARM, z / ARM, k); // the same, but the place where his wrist really ends up (it reaches about 0.37 from his shoulder at 0.15, 0.5, 0)
    const touch = (p, sd, x, y, z, k) => { const q = ARM * SHORT; hand(p, sd, 0.15 + (x - 0.15) / q, 0.5 + (y - 0.5) / q, z / q, k); }; // exactly there (his wrist reaches 0.23 from the shoulder)
    const hand = (p, sd, x, y, z, k) => { const c = sd < 0 ? 'l' : 'r'; p[c + 'hx'] = lerp(p[c + 'hx'], sd * x, k); p[c + 'hy'] = lerp(p[c + 'hy'], y, k); p[c + 'hz'] = lerp(p[c + 'hz'], z, k); };
    // each: seconds, how often, where (w: only on the wheel, f: only on foot, m: more in the menu), and what he does: T seconds in, k how much, d which side
    const MOVES = {
      wave: { s: 2.7, n: 0.5, m: 3, go: (p, T, k, d) => { const w = sin(T * 8.2); wrist(p, d, 0.45 + w * 0.06, 0.81 - 0.012 * w * w, -0.1, k); p.hr += d * (0.12 + 0.02 * w) * k; p.tr -= d * 0.07 * k; p.bx -= d * 0.025 * k; p.sy += 0.02 * k; p.mouth = max(p.mouth, 0.8 * k); if (k > 0.7) p.glad = 1; } },
      scratch: { s: 2.6, n: 1.2, go: (p, T, k, d) => { const q = smooth((T - 0.45) / 0.2) * (1 - smooth((T - 1.9) / 0.2)), w = sin(T * 19) * q; touch(p, d, 0.35, 0.66 + w * 0.03, -0.09, k); p.hr += d * (0.3 + 0.018 * w) * k; p.hy -= d * 0.14 * k; p.hp += 0.05 * k; p.tr += d * 0.04 * k; p.ears += 0.05 * w * k; p.mouth *= 1 - k; if (q > 0.5) p.glad = 1; } },
      wash: { s: 3.4, n: 1.3, go: (p, T, k) => { const w = T * 8.6; touch(p, 1, 0.19 + cos(w) * 0.025, 0.63 + sin(w) * 0.05, -0.27, k); touch(p, -1, 0.19 + cos(w + 2.4) * 0.025, 0.63 + sin(w + 2.4) * 0.05, -0.27, k); p.hdy -= 0.02 * k; p.hp += (0.3 + 0.03 * sin(w)) * k; p.hr += 0.05 * sin(w * 0.5) * k; p.sy -= 0.035 * k; p.tp += 0.05 * k; p.mouth *= 1 - k; if (k > 0.7) p.glad = 1; } },
      stretch: { s: 3.6, n: 0.9, go: (p, T, k) => { const dip = sin(clamp(T / 0.7, 0, 1) * PI), u = smooth((T - 0.45) / 1.0) * (1 - smooth((T - 2.6) / 0.7)), sh = sin(T * 30) * 0.004 * u; wrist(p, 1, 0.43 + sh, 0.4 + 0.52 * u, 0.03, k); wrist(p, -1, 0.42 - sh, 0.4 + 0.54 * u, 0.03, k); p.sy += (0.11 * u - 0.07 * dip) * k; p.hp += (0.1 * dip - 0.22 * u) * k; p.tr += 0.06 * u * k; p.mouth = lerp(p.mouth, 1.1 * u, k); if (u * k > 0.45) p.glad = 1; p.ear -= 0.3 * u * k; p.tail += 0.5 * u * k; } },
      belly: { s: 3.0, n: 0.8, go: (p, T, k, d) => { const w = T * 5.2; touch(p, d, 0.2 + cos(w) * 0.03, 0.37 + sin(w) * 0.035, -0.21, k); p.ey -= 0.9 * k; p.hp += 0.2 * k; p.hy += d * 0.12 * k; p.tr += 0.02 * sin(w) * k; p.sy += 0.012 * cos(w) * k; p.mouth = max(p.mouth, 0.4 * k); } },
      hips: { s: 3.6, n: 0.9, go: (p, T, k, d) => { p.elb = k; touch(p, 1, 0.3, 0.36, -0.06, k); touch(p, -1, 0.3, 0.36, -0.06, k); p.tp -= 0.1 * k; p.hp -= 0.07 * k; p.hy += d * 0.38 * sin((T - 0.4) * 1.6) * k; p.bx += d * 0.03 * k; p.tr += d * 0.05 * k; p.hr -= d * 0.05 * k; p.sy += 0.03 * k; p.mouth = max(p.mouth, 0.3 * k); } },
      dance: { s: 4.8, n: 0.9, m: 1.6, go: (p, T, k) => { const w = T * 6.6, q = sin(w), l = sin(w - 0.5), b = 0.5 - 0.5 * cos(w * 2); p.bx += q * 0.05 * k; p.tr += l * 0.12 * k; p.hr -= sin(w - 0.9) * 0.15 * k; p.ty += sin(w * 0.5) * 0.24 * k; p.by -= 0.03 * b * k; p.sy -= 0.045 * b * k; wrist(p, 1, 0.38, 0.5 + l * 0.15, -0.17, k); wrist(p, -1, 0.38, 0.5 - l * 0.15, -0.17, k); p.mouth = max(p.mouth, 0.6 * k); p.tail += 0.3 * q * k; if (k > 0.7 && T % 1.9 > 0.95) p.glad = 1; } },
      cap: { s: 2.3, n: 1.1, hat: true, go: (p, T, k, d) => { const tug = sin(smooth((T - 0.7) / 0.8) * PI); touch(p, d, 0.35, 0.72 - 0.03 * tug, -0.12, k); p.ex += d * 0.7 * k; p.ey += 0.8 * k * (1 - tug); p.hp += (0.03 + 0.16 * tug) * k; p.hr += d * (0.24 - 0.1 * tug) * k; p.mouth = max(p.mouth, 0.35 * k); } },
      sniff: { s: 2.8, n: 1.2, go: (p, T, k, d) => { p.hp -= (0.18 + 0.03 * sin(T * 20)) * k; p.hy += d * 0.45 * sin(T * 1.7) * k; p.hdz += 0.03 * k; p.tp += 0.09 * k; p.ear += 0.1 * sin(T * 13) * k; touch(p, 1, 0.16, 0.45, -0.27, k); touch(p, -1, 0.16, 0.45, -0.27, k); p.ex -= d * 0.7 * sin(T * 1.7 + 0.5) * k; p.ey += 0.3 * k; p.mouth *= 1 - k; } },
      wobble: { s: 2.0, n: 1, w: true, go: (p, T, k, d) => { const q = sin(T * 8) * (1 - T / 2.4); p.roll += d * 0.09 * q * k; p.tr += d * 0.15 * q * k; p.hr -= d * 0.19 * q * k; for (const c of [1, -1]) wrist(p, c, 0.45, 0.54 + 0.17 * sin(T * 11 + c), 0.09 * cos(T * 11 + c), k); p.ey -= 0.8 * k; p.ex += d * 0.5 * q * k; if (k > 0.3 && T < 1.2) p.wide = 1; p.mouth = max(p.mouth, 0.7 * k * (1 - T / 2)); } },
      peek: { s: 2.7, n: 0.8, w: true, go: (p, T, k, d) => { p.tr += d * 0.22 * k; p.hr += d * 0.18 * k; p.hy += d * 0.45 * k; p.hp += 0.26 * k; p.ex += d * 0.5 * k; p.ey -= 0.9 * k; wrist(p, -d, 0.46, 0.62, 0.05, k); wrist(p, d, 0.36, 0.3, 0.1, k); p.mouth *= 1 - k; } },
      tap: { s: 3.2, n: 1, f: true, go: (p, T, k, d) => { const c = d < 0 ? 'l' : 'r', q = max(0, sin(T * 9.5)); p[c + 'fp'] += 0.5 * q * k; p[c + 'fy'] += 0.012 * q * k; p.elb = k; touch(p, 1, 0.3, 0.36, -0.06, k); touch(p, -1, 0.3, 0.36, -0.06, k); p.hr += 0.045 * sin(T * 4.75) * k; p.bx -= d * 0.03 * k; p.tr -= d * 0.04 * k; } },
      sit: { s: 7, n: 0.7, f: true, go: (p, T, k) => { mixIn(p, SIT, k); p.lfp += 0.16 * sin(T * 3.8) * k; p.rfp += 0.16 * sin(T * 3.8 + 1.6) * k; p.hr += 0.07 * sin(T * 1.9) * k; p.tr += 0.04 * sin(T * 1.9 + 0.5) * k; p.mouth = max(p.mouth, 0.35 * k); } },
      proud: { s: 3.0, n: 0, go: (p, T, k) => { const q = sin(T * 3.6); wrist(p, 1, 0.38, 0.36, -0.14, k); wrist(p, -1, 0.38, 0.36, -0.14, k); p.ty += 0.38 * q * k; p.hy -= 0.18 * q * k; p.hp += 0.28 * (1 - smooth((T - 1.3) / 0.5)) * k; p.ey -= (1 - smooth((T - 1.3) / 0.4)) * k; p.ex += 0.6 * q * (1 - smooth((T - 1.3) / 0.4)) * k; p.sy += 0.03 * k; p.mouth = max(p.mouth, 0.8 * k); if (T > 1.6 && k > 0.5) p.glad = 1; } }, // new clothes: he looks down at himself and turns
    };
    // what his eyebrows do meanwhile: p, T, k, d as above
    const BROWS = {
      wave: (p, T, k) => { p.br += (0.4 + 0.4 * sin(T * 8.2)) * k; }, scratch: (p, T, k, d) => { p.bq += d * 0.9 * k; p.bt += 0.25 * k; }, wash: (p, T, k) => { p.br += 0.2 * k; },
      stretch: (p, T, k) => { p.br += 0.5 * k; p.bt += 0.8 * k; }, belly: (p, T, k) => { p.br += 0.4 * k; }, hips: (p, T, k, d) => { p.bq += d * 0.9 * k; p.bt -= 0.35 * k; }, dance: (p, T, k) => { p.br += 0.2 * k; p.bq += 0.9 * sin(T * 6.6) * k; },
      cap: (p, T, k) => { p.br -= 0.4 * k; p.bt -= 0.5 * k; }, sniff: (p, T, k) => { p.br += 0.4 * k; p.bq += 0.5 * sin(T * 5) * k; }, wobble: (p, T, k) => { p.br += 0.5 * k; p.bt += k; }, peek: (p, T, k) => { p.br += 0.7 * k; p.bt += 0.4 * k; },
      tap: (p, T, k) => { p.br -= 0.6 * k; p.bt -= 0.8 * k; }, sit: (p, T, k) => { p.br += 0.3 * k; }, proud: (p, T, k, d) => { p.br += 0.4 * k; p.bq += d * 0.5 * k; },
    };
    let mood = null; const idler = { go: null, last: '', T: 0, k: 0, d: 1, wait: 1.4, h: [0, 0, 0] };
    function idlePose(p, t, dt, k, wheel, menu) {
      if (k < 0.002) { idler.go = null; idler.k = 0; return; }
      const a = drift(t, 1), b = drift(t * 0.8, 2), br = sin(t * 2.4 + 0.6 * sin(t * 0.37)); // breath: chest first, shoulders and head just after
      p.bx += 0.032 * a * k; p.tr += 0.07 * a * k; p.hr -= 0.07 * a * k + 0.05 * b * k; p.ty += 0.09 * b * k; p.hp += 0.03 * drift(t, 5) * k; p.sy += 0.014 * br * k;
      wrist(p, 1, 0.315 + 0.008 * br, 0.17 + 0.01 * sin(t * 2.4 - 0.5) - 0.014 * a, 0.0 + 0.035 * drift(t, 3), k); wrist(p, -1, 0.315 + 0.008 * br, 0.17 + 0.01 * sin(t * 2.4 - 0.5) + 0.014 * a, 0.0 + 0.035 * drift(t, 4), k);
      const I = idler; if (!I.go && k > 0.75 && (I.wait -= dt) <= 0) {
        const L = Object.keys(MOVES).map((n) => { const q = MOVES[n]; return [n, n === I.last || (q.w && !wheel) || (q.f && wheel) || (q.hat && !acc.geom) ? 0 : q.n * (menu ? q.m || 1 : 1)]; }); let r = Math.random() * L.reduce((x, q) => x + q[1], 0);
        for (const [n, q] of L) if (q > 0 && (r -= q) <= 0) { I.go = MOVES[n]; I.last = n; break; } if (mood && MOVES[mood] && !(MOVES[mood].f && wheel) && Math.random() < 0.75) { I.go = MOVES[mood]; I.last = mood; } /* what this place makes him do: `moods` of a room */ I.T = 0; I.d = Math.random() < 0.5 ? -1 : 1; }
      if (I.go) { I.T += dt; I.k = smooth(I.T / 0.5) * smooth((I.go.s - I.T) / 0.55); I.go.go(p, I.T, I.k * k, I.d); BROWS[I.last] && BROWS[I.last](p, I.T, I.k * k, I.d); if (I.T >= I.go.s) { I.go = null; I.wait = 0.7 + Math.random() * (menu ? 2 : 2.8); } }
    }
    // arms and head have weight: they follow a moment later and swing a little past
    const HANDS = [['lhx', 260, 24], ['lhy', 260, 24], ['lhz', 260, 24], ['rhx', 260, 24], ['rhy', 260, 24], ['rhz', 260, 24], ['hr', 300, 26], ['hp', 300, 26], ['hy', 240, 27], ['tr', 420, 34], ['tp', 420, 34], ['ty', 420, 34]], trail = {}; let trailOn = false;
    function follow(p, dt, w) {
      const n = Math.ceil(min(dt, 0.05) / 0.009), h = min(dt, 0.05) / max(1, n);
      for (const [q, K, D] of HANDS) { const o = trail[q] || (trail[q] = { x: p[q], v: 0 }); if (!trailOn || dt > 0.2) { o.x = p[q]; o.v = 0; } for (let i = 0; i < n; i++) { o.v += ((p[q] - o.x) * K - o.v * D) * h; o.x += o.v * h; } p[q] = lerp(p[q], o.x, w); }
      const arc = (c, sd) => { const o = trail[c + 'hy'], b = trail[c + 'out'] || (trail[c + 'out'] = { x: 0 }); b.x = damp(b.x, smooth((abs(o.v) - 0.5) / 2.2) * 0.13, 14, dt); p[c + 'hx'] += sd * b.x * w * (1 - s.air); }; arc('l', -1); arc('r', 1);
      trailOn = w > 0;
    }

    // jumps look different each time: arms up, one fist first, a star, or tucked up
    function jumpStyle(p, q, vy, t) {
      const n = s.jump, d = s.jumpD, up = smooth(vy + 0.6);
      if (n === 1) { hand(p, d, 0.48, 0.98, -0.08, q * up); hand(p, -d, 0.36, 0.34, 0.08, q * up); p.tr += d * 0.12 * q * up; p.mouth = max(p.mouth, 0.7 * q); }
      else if (n === 2) { mixIn(p, { lhx: -0.56, rhx: 0.56, lhy: 0.78, rhy: 0.78, lfx: -0.25, rfx: 0.25, lfr: 0.4, rfr: 0.4 }, q * up); p.mouth = max(p.mouth, 0.85 * q); if (q > 0.6 && up > 0.6) p.glad = 1; }
      else if (n === 3) { mixIn(p, { lfy: 0.12, rfy: 0.12, lfz: -0.16, rfz: -0.16, lfp: 0.2, rfp: 0.2, lhx: -0.4, rhx: 0.4, lhy: 0.38, rhy: 0.38, lhz: -0.22, rhz: -0.22 }, q * up); }
    }

    // ---- wheel-riding pose (ready, ride, finish, menu, rescue) ----
    function ridePose(p, st, t, dt, ex) {
      const k = s.crouch, up = 1 - k, sp = clamp(abs(s.sp) / (ex.speedMax || 12), 0, 1.2), rev = smooth((-s.sp - 0.6) / 2) * up * (1 - s.air), idle = (1 - smooth(abs(s.sp) / 1.2)) * up * (1 - s.air);
      const wob = clamp((s.tip - 0.35) / 0.65, 0, 1) * up, ph = st.roll * 1.45, mv = (1 - idle) * up * (1 - s.air), lean = s.lean;
      // feet paddle on the log
      const amp = 0.05 + 0.08 * min(1, sp * 1.6);
      for (const [c, o] of [['l', 0], ['r', PI]]) {
        const z = -cos(ph + o) * amp * mv, lift = max(0, sin(ph + o)) * (0.05 + 0.07 * min(1, sp * 1.5)) * mv; // forward with the tread, back through the air
        const x = (c === 'l' ? -1 : 1) * min(0.13, HW - 0.095), ridge = (1 - smooth((s.sp - 0.8) / 2.5)) * (1 - smooth(lift / 0.03)), f = plant(x, 0.02 + z, st.roll, ridge), e = 1 - Math.exp(-26 * dt), on = smooth(1 - lift / 0.05); // settle quickly, but never snap
        const g = s[c + 'g']; if (g.fresh) { g.y = f.y; g.p = f.pitch; g.t = f.tilt; g.fresh = false; } else { g.y += (f.y - g.y) * e; g.p += (f.pitch - g.p) * e; g.t += (f.tilt - g.t) * e; }
        p[c + 'fx'] = x; p[c + 'fz'] = 0.02 + z; p[c + 'fy'] = max(g.y, f.y - 0.006) + lift; p[c + 'fp'] = g.p * on - lift * 3.2; p[c + 'ft'] = g.t * on;
      }
      p.by += ((s.lg.y + s.rg.y) / 2 - 0.028) * 0.9 * up; // his hips follow his feet down
      const step = sin(ph * 2 + 0.6) * mv, br = sin(t * 2.6) * idle;
      p.by += step * 0.018 * (0.5 + sp) + br * 0.006; p.sy += step * 0.03 * (0.4 + sp) + br * 0.022;
      p.tr = sin(ph) * 0.07 * mv - lean * 0.3 + (s.lg.y - s.rg.y) * 1.1 * up; p.bx = sin(ph) * 0.018 * mv; p.ty = sin(ph) * 0.1 * mv;
      p.tp = 0.05 + 0.16 * sp * (1 - 2 * rev) + clamp(s.acc * 0.03, -0.15, 0.15);
      // arms like a tightrope walker's: bent, never still. They seesaw slowly against each other, answer the steering at once, and every few seconds he catches his balance with a quick little circle
      const B = s.bal || (s.bal = { was: lean, rate: 0, T: 9, d: 1, wait: 1.6 }), roll1 = mv * (1 - wob); B.rate = damp(B.rate, clamp((lean - B.was) / max(dt, 0.004), -3, 3), 12, dt); B.was = lean;
      if (roll1 > 0.6 && (B.wait -= dt) <= 0) { B.T = 0; B.d = Math.random() < 0.5 ? -1 : 1; B.n = 0.8 + Math.random() * 0.5; B.wait = 2 + Math.random() * 3.2; } B.T += dt;
      const cq = B.T < B.n ? sin((B.T / B.n) * PI) * roll1 : 0, cw = B.T * 10.5, see = (0.23 * drift(t * 1.7, 12) + 0.045 * sin(ph + 0.8)) * roll1 + clamp(B.rate * 0.07, -0.15, 0.15) * mv, both = 0.06 * drift(t * 1.25, 14) * roll1 + 0.02 * drift(t * 1.9, 6);
      const tilt = lean * 0.75, bal = (c, sd) => { // sd: -1 left, 1 right
        const own = B.d === sd ? 1 : 0.55, w = cw + (B.d === sd ? 0 : -1.1); let y = 0.46 + both + sd * (tilt + see) - sd * step * 0.03 + sp * 0.03 + cq * own * (0.07 + 0.21 * sin(w)), z = -0.05 + sp * 0.12 + (0.15 * drift(t * 1.45, 17 + sd * 3) + 0.04 * sd * cos(ph)) * roll1 + cq * own * 0.17 * cos(w);
        y = clamp(y, 0.16, 0.86); p[c + 'hy'] = y; p[c + 'hz'] = z; p[c + 'hx'] = sd * (0.585 - 0.62 * (y - 0.48) * (y - 0.48) - 0.05 * drift(t * 1.6, 22 + sd * 2) * roll1 - 0.06 * cq * own) + 0.42 * sin(p.tr); };
      p.tr += (-see * 0.22 + B.d * cq * 0.07 * sin(cw * 0.55)) * 1; p.bx -= see * 0.09; bal('l', -1); bal('r', 1); p.mouth = max(p.mouth, cq * 0.5);
      p.hr = -p.tr * 0.7 - lean * 0.25; p.hy = -lean * 0.55 + s.look * idle - rev * 0.95; p.ty -= rev * 0.28; // a glance over his shoulder when he backs up
      p.hp = -0.02 + s.lookP * idle - br * 0.03 + step * 0.02;
      p.bx += 0.02 * drift(t * 1.6, 3) * mv; p.hr += 0.05 * drift(t * 1.2, 7) * mv; p.hp += 0.03 * drift(t * 1.5, 8) * mv;
      const calm = idle * (1 - s.joy) * (1 - smooth((abs(lean) - 0.05) / 0.12)) * (1 - wob); // standing still: no arms held out
      if (ex.menu) p.mouth = max(p.mouth, 0.42 + 0.14 * drift(t * 0.6, 11)); idlePose(p, t, dt, calm, true, ex.menu);
      // the wheel and the mouse lean as one about the contact point
      let a = lean, roll = lean * 0.86;
      p.br -= 0.45 * smooth(sp / 0.6) * mv + 0.7 * k; p.bt -= 0.55 * smooth(sp / 0.6) * mv + 0.85 * k; // rolling along: determined
      if (wob > 0) { p.br += 1.1 * wob; p.bt += 1.4 * wob; const q = sin(t * 17) * 0.07 * wob; a += sin(t * 17 - 0.7) * 0.03 * wob; roll += q; p.hr -= q * 1.6; p.bx += q * 0.3; p.mouth = max(p.mouth, wob * 0.6); p.wide = max(p.wide, wob > 0.45 ? 1 : 0);
        const w = s.wind, c = st.lean > 0 ? 'l' : 'r', sg = c === 'l' ? -1 : 1, e = smooth(wob * 1.6); // the high arm windmills
        p[c + 'hx'] = lerp(p[c + 'hx'], sg * (0.36 + 0.1 * cos(w)), e); p[c + 'hy'] = lerp(p[c + 'hy'], 0.5 + 0.27 * sin(w), e); p[c + 'hz'] = lerp(p[c + 'hz'], -0.02 + 0.22 * cos(w), e);
        const f = c === 'l' ? 'r' : 'l'; p[f + 'hy'] += e * (0.1 + 0.08 * sin(w * 1.3)); p[c + 'fy'] += e * 0.09 * (0.6 + 0.4 * sin(w)); p[c + 'fx'] += sg * e * 0.09; }
      // in the air: legs dangle, arms fly up
      if (s.air > 0.001) { const q = s.air * up, vy = clamp(s.vy / 7, -1.2, 1.2), kick = sin(t * 11) * 0.05;
        mixIn(p, { lhx: -0.52, rhx: 0.52, lhy: 0.66 - vy * 0.14 + sin(t * 13) * 0.02, rhy: 0.66 - vy * 0.14 - sin(t * 13) * 0.02, lhz: 0.02, rhz: 0.02, lfy: -0.03, rfy: -0.03, lfz: 0.05 + kick, rfz: 0.05 - kick, lfp: -0.75, rfp: -0.75, tp: 0.12 + vy * 0.08, hp: vy * 0.22 }, q);
        jumpStyle(p, q, vy, t);
        p.my += 0; p.by += 0.05 * q + max(0, vy) * 0.03 * q; p.sy += clamp(vy, -0.3, 1) * 0.13 * q; p.ear += vy * 0.55 * q; }
      // flat on his belly, hugging the wheel
      if (k > 0.001) { const e = smooth(k), ch = st.charge || 0; mixIn(p, BELLY, e); const slim = (HALF - HW) * e; p.lhx += slim; p.lfx += slim; p.rhx -= slim; p.rfx -= slim;
        const tre = max(0, ch - 0.55) * 2.2; p.bx += sin(t * 61) * 0.008 * tre * e; p.hr += sin(t * 53) * 0.03 * tre * e; p.hr -= lean * 0.1 * e;
        p.sy -= 0.13 * ch * e; p.hdz += 0.05 * ch * e; p.wsq = 1 - (0.015 + 0.05 * ch) * e; p.tail += (0.35 + 0.4 * ch) * e; p.hdy -= 0.025 * ch * e; p.ear += 0.25 * ch * e; p.by += sin(k * PI) * 0.03; }
      // landing squash
      const ls = s.land < 0.5 ? sin(min(1, s.land / 0.42) * PI) * (1 - s.land / 0.5) * up : 0;
      p.sy -= ls * 0.42; p.by -= ls * 0.05; p.wsq -= ls * 0.07; p.lhy += ls * 0.2; p.rhy += ls * 0.2; p.hdy -= ls * 0.03; p.ear -= ls * 0.6;
      // joy: hops and waving arms
      if (s.joy > 0.001) { const j = s.joy * up, w = t * 7.4, h = max(0, sin(w)); p.my += h * 0.26 * j; p.sy += (cos(w) > 0 && h > 0 ? 0.06 : 0) * j - max(0, -sin(w)) * 0.16 * j;
        mixIn(p, { lhx: -0.46 + sin(w * 1.5) * 0.05, rhx: 0.46 + sin(w * 1.5) * 0.05, lhy: 0.9, rhy: 0.9, lhz: -0.06, rhz: -0.06, hp: -0.16, mouth: 0.75 }, j); if (s.cheer === 1) { const c = sin(w * 0.75) > 0 ? 1 : -1, f = abs(sin(w * 1.5)); hand(p, c, 0.44, 0.72 + 0.24 * f, -0.14, j); hand(p, -c, 0.33, 0.32, 0, j); p.elb = 0.6 * j; p.tr += c * 0.1 * j; } else if (s.cheer === 2) { const f = sin(w * 0.75); hand(p, 1, 0.47, 0.68 + 0.22 * f, -0.12, j); hand(p, -1, 0.47, 0.68 - 0.22 * f, -0.12, j); p.ty += 0.35 * f * j; p.bx += 0.04 * f * j; } p.lfy -= h * 0.05 * j; p.rfy -= h * 0.05 * j; p.lfp -= h * 0.6 * j; p.rfp -= h * 0.6 * j; p.hr += sin(w * 0.5) * 0.14 * j; p.wy += 0; }
      if (ex.menu) { a += sin(t * 1.3) * 0.018; roll += sin(t * 1.3 - 0.5) * 0.03; }
      if (ex.menu || s.joy > 0.2) p.hy += s.camYaw * (ex.menu ? 0.8 : 0.5 * s.joy);
      // place both on the leaning wheel
      const lf = wheelLift(a), topY = TOP * p.wsq; p.wa = a; p.roll = roll + p.roll;
      // he leans a little less than the wheel does: turn his feet the rest of the way so that the soles stay flat on it
      { const q = clamp(a - p.roll, -0.5, 0.5) * up * (1 - s.air) * (1 - s.joy), c = cos(q), n = sin(q); for (const f of ['l', 'r']) { const x = p[f + 'fx'], y = p[f + 'fy']; p[f + 'fx'] = x * c + y * n; p[f + 'fy'] = y * c - x * n; p[f + 'ft'] = p[f + 'ft'] * up * (1 - s.air) + q; } }
      const y = p.my - TOP + topY; p.mx = sin(a) * y; p.my = cos(a) * y + lf;
    }

    // ---- toppling, sitting dizzy, heaving the wheel up, hopping on ----
    const wheelPush = (u) => { const e = u <= 0 ? 0 : u >= 1 ? 1 : 0.55 * u + 0.45 * smooth(u); return e * e * (3 - 2 * e) * 0.6 + e * 0.4; };
    function tipPose(p, st, u, t) {
      const d = st.tipDir || 1, g = clamp(u / 0.78, 0, 1), after = clamp((u - 0.78) / 0.22, 0, 1), m = smooth(u * 5);
      const wu = clamp(u / 0.9, 0, 1), we = wu * wu * (1.6 - 0.6 * wu);
      p.wa = lerp(F.wa, (d * PI) / 2, we) - d * 0.05 * sin(clamp((u - 0.9) / 0.1, 0, 1) * PI); p.wx = lerp(F.wx, d * KICK, smooth(wu)); p.wsq = 1;
      mixIn(p, SIT, smooth((g - 0.45) / 0.55));
      p.mx = lerp(F.mx, d * SIT_X, sin((g * PI) / 2)); p.my = lerp(F.my, 0, g * g) + 0.32 * 4 * g * (1 - g) * 0.5 + sin(after * PI) * 0.1;
      p.yaw = lerp(F.yaw, d * SIT_YAW, smooth(g)); p.roll = lerp(F.roll, 0, smooth((g - 0.3) / 0.7)) + d * 0.35 * sin(g * PI) * (1 - g);
      p.sy = 1 - 0.26 * sin(clamp((u - 0.74) / 0.2, 0, 1) * PI);
      const fl = (1 - smooth((g - 0.75) / 0.25)) * m, w = t * 19; mixIn(p, { lhx: -0.4 + 0.08 * cos(w), lhy: 0.72 + 0.14 * sin(w), lhz: 0.12 * cos(w), rhx: 0.4 + 0.08 * cos(w + 2), rhy: 0.72 + 0.14 * sin(w + 2), rhz: 0.12 * cos(w + 2) }, fl);
      p.wide = u < 0.8 ? 1 : 0; p.mouth = 0.9 * (1 - after * 0.6); p.ear = 0.5 * sin(g * PI);
    }
    function dizzyPose(p, st, u, t, T0) {
      const d = st.tipDir || 1, k = smooth(T0 / 0.25) * (1 - smooth((u - 0.88) / 0.12)), w = T0 * 5.2;
      mixIn(p, SIT, 1); p.wa = (d * PI) / 2; p.wx = d * KICK; p.mx = d * SIT_X; p.my = 0; p.yaw = d * SIT_YAW;
      p.hr = 0.26 * sin(w) * k; p.hp = 0.2 * cos(w) * k - 0.02; p.tr = 0.1 * sin(w - 0.6) * k; p.tp += 0.07 * cos(w - 0.6) * k; p.mouth = 0.35; p.ear = 0.2 * cos(w - 1) * k; p.ears = 0.12 * k; p.lhy += 0.02 * sin(w); p.rhy -= 0.02 * sin(w);
    }
    // where his hands meet the wheel at push angle a (0 upright .. PI/2 flat); x measured towards tipDir
    const grip = { x: 0, y: 0 };
    function gripAt(a, bx) { const c = cos(a), n = sin(a), L = min(1.6, (0.74 + HW * n - wheelLift(a)) / max(0.05, c)); grip.x = bx + (HW + 0.03) * c + L * sin(a); grip.y = max(0.12, -HW * sin(a) + L * c + wheelLift(a)); return grip; }
    const pushX = (a) => grip.x + 0.45 + 0.16 * sin(2 * a) + 0.1 * clamp((0.62 - grip.y) / 0.5, 0, 1);
    function liftPose(p, st, u, t) {
      const d = st.tipDir || 1, rise = smooth(u / 0.24), q = clamp((u - 0.26) / 0.64, 0, 1), e = wheelPush(q), a = (PI / 2) * (1 - e), bx = KICK * (1 - e), eff = sin(clamp(q, 0, 1) * PI) ** 0.6 * (q > 0 && q < 1 ? 1 : 0);
      p.wa = d * a - d * 0.05 * sin(clamp((u - 0.9) / 0.1, 0, 1) * PI); p.wx = d * bx; p.my = 0;
      gripAt(a, bx); const px = pushX(a);
      p.mx = d * lerp(SIT_X, px, rise); p.yaw = d * lerp(SIT_YAW, PUSH_YAW, rise);
      const hop = sin(clamp(u / 0.2, 0, 1) * PI); p.my += hop * 0.1;
      const low = clamp((0.62 - grip.y) / 0.5, 0, 1), sh = sin(t * 47) * 0.012 * eff, wk = t * 13 * (eff > 0 ? 1 : 0);
      const push = { by: 0.09 - 0.035 * low, bz: -0.04 + 0.1 * low, tp: 0.2 + 0.28 * low + sh, hp: -0.1 - 0.2 * low, lhx: -0.17, rhx: 0.17, lhy: grip.y + sh, rhy: grip.y - sh, lhz: -0.4, rhz: -0.4, lfz: 0.09 + 0.09 * sin(wk) * eff, rfz: 0.09 - 0.09 * sin(wk) * eff, lfy: 0.05 + 0.05 * max(0, cos(wk)) * eff, rfy: 0.05 + 0.05 * max(0, -cos(wk)) * eff, lfp: 0, rfp: 0 };
      const let0 = smooth((u - 0.9) / 0.1);
      mixIn(p, SIT, 1 - smooth(u / 0.16)); mixIn(p, push, rise * (1 - let0)); p.bx = sh * 0.8; p.hr = sin(t * 9) * 0.06 * eff; p.sy = 1 - 0.07 * eff + 0.05 * hop; p.mouth = 0.4 * eff;
    }
    function mountPose(p, st, u, t) {
      const d = st.tipDir || 1; gripAt(0, 0); const x0 = pushX(0), sq = sin(clamp(u / 0.2, 0, 1) * PI), v = clamp((u - 0.12) / 0.88, 0, 1), y = 6.27 * v - 4.57 * v * v, a = sin(v * PI);
      p.wa = 0; p.wx = 0; p.my = y; p.mx = d * x0 * (1 - smooth((v - 0.26) / 0.62)); p.yaw = d * PUSH_YAW * (1 - smooth((v - 0.15) / 0.7)); p.roll = -d * 0.22 * sin(v * T) * (v < 0.95 ? 1 : 0) * a;
      p.sy = 1 - 0.24 * sq * (1 - v) + 0.14 * a * (v < 0.5 ? 1 : 0.3); p.by -= 0.04 * sq;
      mixIn(p, { lhy: 0.8, rhy: 0.8, lhx: -0.38, rhx: 0.38, lfy: -0.0, rfy: 0.02, lfz: 0.08, rfz: -0.06, lfp: -0.6, rfp: -0.3, mouth: 0.6, hp: 0.1 }, a); p.ear = 0.5 * cos(v * PI) * a;
    }
    // ---- on foot: running, jumping, looking about, climbing ----
    function wheelLies(p, st) { const d = (st.rest ? st.rest.d : st.tipDir) || 1; p.wa = (d * PI) / 2; p.wx = d * KICK;
      if (st.rest && st.rest.tilt != null) { const a = st.rest.tilt; p.wa = a; p.wx = -0.35 * d - RAD * sin(a); p.wy = (RAD - RAD * cos(a) - wheelLift(a)) * (1 - st.rest.sink); } } // still tumbling through the air
    function walkPose(p, st, t, dt) {
      wheelLies(p, st); p.my = 0; const v = clamp(s.sp / 7.6, 0, 1.1), w = st.step || 0, idle = 1 - smooth(v * 4), a = s.air, g = 1 - a, reach = 0.1 + 0.16 * v;
      for (const [c, o] of [['l', 0], ['r', PI]]) { const q = sin(w + o), lift = max(0, cos(w + o)); p[c + 'fz'] = 0.02 + q * reach * (1 - idle) * g; p[c + 'fy'] = 0.045 + lift * (0.05 + 0.13 * v) * (1 - idle) * g; p[c + 'fp'] = (-q * 0.5 - lift * 0.5) * v * g; p[c + 'fx'] = (c === 'l' ? -1 : 1) * 0.12; }
      const br = sin(t * 2.6) * idle; p.by = 0.1 + abs(sin(w)) * 0.05 * v * g + br * 0.006; p.sy = 1 + br * 0.02 + cos(w * 2) * 0.03 * v * g; p.tp = 0.05 + 0.3 * v * g; p.tr = sin(w) * 0.07 * v; p.ty = sin(w) * 0.16 * v;
      // arms swing against the legs, elbows bent, higher in front than behind
      { const q = sin(w - 0.25), m = min(1, v * 1.5); p.lhz = -0.04 - q * 0.33 * m; p.rhz = -0.04 + q * 0.33 * m; p.lhx = -0.375 + 0.02 * max(0, q) * m; p.rhx = 0.375 - 0.02 * max(0, -q) * m; p.lhy = 0.22 + (0.15 + 0.11 * q) * m; p.rhy = 0.22 + (0.15 - 0.11 * q) * m; }
      p.bx = sin(w) * 0.016 * v * g; p.hr = -sin(w) * 0.05 * v + 0.05 * drift(t * 1.3, 7) * v;
      p.hy = s.look * idle - sin(w) * 0.1 * v; p.hp = -0.05 - 0.14 * v + s.lookP * idle + abs(cos(w)) * 0.04 * v; idlePose(p, t, dt, idle * g * (1 - s.joy) * (1 - (s.sad || 0)), false, false);
      if (a > 0.001) { const vy = clamp(s.vy / 9, -1.2, 1.2); mixIn(p, { lhx: -0.4, rhx: 0.4, lhy: 0.7 - vy * 0.1, rhy: 0.7 - vy * 0.1, lhz: -0.05, rhz: -0.05, lfy: 0.06, rfy: 0.14, lfz: 0.12, rfz: -0.12, lfp: -0.7, rfp: -0.2, tp: 0.12 + vy * 0.1, hp: vy * 0.15 }, a); jumpStyle(p, a, vy, t); p.sy += vy * 0.1 * a; p.ear += vy * 0.5 * a; }
      const ls = s.land < 0.3 ? sin((s.land / 0.3) * PI) * 0.6 : 0; p.sy -= ls * 0.3; p.by -= ls * 0.04;
    }
    // tumbling from high up: arms and legs go everywhere. e: how much; lift: how far he comes off the wheel
    function flail(p, st, t, e, lift) {
      const W = t * 21; mixIn(p, { lhx: -0.4 + 0.1 * cos(W), lhy: 0.64 + 0.24 * sin(W), lhz: -0.04 + 0.16 * cos(W), rhx: 0.4 - 0.1 * cos(W + 2.2), rhy: 0.64 + 0.24 * sin(W + 2.2), rhz: -0.04 + 0.16 * cos(W + 2.2), lfx: -0.19, rfx: 0.19, lfy: 0.02, rfy: 0.02, lfz: 0.17 * sin(W * 0.8), rfz: -0.17 * sin(W * 0.8), lfp: -0.3 + 0.5 * sin(W * 0.8), rfp: -0.3 - 0.5 * sin(W * 0.8), lft: 0, rft: 0, hp: -0.12, hr: 0.12 * sin(W * 0.5), hy: 0.15 * sin(W * 0.33), mouth: 1.15, sy: 1.05, tail: 0.6 }, e);
      p.my += lift * e; p.tum += (0.34 * sin(t * 6) + 0.2 + PI * 2 * smooth((st.tumble || 0) * 1.08)) * e; p.my += 0.35 * sin(PI * smooth(st.tumble || 0)) * e * (lift ? 0 : 1); p.roll += 0.32 * sin(t * 4.3) * e; p.ear = lerp(p.ear, -0.4, e); if (e > 0.4) p.wide = 1;
    }
    // flat on his behind, seeing stars, then up again
    function stunPose(p, st, u, t, T0) {
      wheelLies(p, st); mixIn(p, SIT, 1 - smooth((u - 0.85) / 0.15)); p.my = 0; const k = smooth(T0 / 0.3) * (1 - smooth((u - 0.85) / 0.15)), w = T0 * 5.2, hit = T0 < 0.36 ? sin((T0 / 0.36) * PI) : 0;
      p.sy = 1 - 0.42 * hit; p.by -= 0.03 * hit; p.hr = 0.26 * sin(w) * k; p.hp = 0.2 * cos(w) * k; p.tr = 0.1 * sin(w - 0.6) * k; p.mouth = lerp(0.9, 0.35, smooth(T0 / 0.4)) * k; p.ear = 0.2 * cos(w - 1) * k - 0.5 * hit; p.ears = 0.12 * k;
    }
    function climbPose(p, st, t) {
      wheelLies(p, st); p.my = 0; const w = st.step || 0, q = sin(w), k = cos(w);
      p.by = 0.12; p.bz = -0.13; p.tp = 0.06; p.tr = q * 0.08; p.hp = -0.3; p.hy = q * 0.12; p.sy = 1 + abs(k) * 0.03;
      p.lhx = -0.2; p.rhx = 0.2; p.lhz = p.rhz = -0.42; p.lhy = 0.6 + q * 0.1; p.rhy = 0.6 - q * 0.1; p.lfx = -0.15; p.rfx = 0.15; p.lfz = p.rfz = -0.2; p.lfy = 0.16 - q * 0.13; p.rfy = 0.16 + q * 0.13; p.lfp = p.rfp = -0.25; p.tail = 0.3;
    }
    function fallPose(p, st, t, T0) {
      const m = st.mouse, w = st.wheel, c = cos(st.h), q = sin(st.h), W = t * 21, k = smooth(T0 / 0.15);
      const loc = (o) => { const x = o.x - st.x, z = o.z - st.z; return [x * c + z * q, o.y - st.y, -x * q + z * c]; };
      if (m) { const l = loc(m); p.mx = l[0] + s.fdx; p.my = l[1] + s.fdy; p.mz = l[2] + s.fdz; p.tum = clamp((m.spin || 0) * 0.45, -9, 9) + 0.25 * sin(T0 * 5) * k; }
      if (w) { const l = loc(w); p.wx = l[0] + s.wdx; p.wy = l[1] + s.wdy; p.wz = l[2] + s.wdz; p.wt = (w.spin || 0); }
      p.wa = F.wa; p.roll = F.roll * (1 - smooth(T0 / 0.6)) + 0.35 * sin(T0 * 3.4) * k; p.yaw = F.yaw + (st.tipDir || 1) * 1.9 * smooth(T0 / 0.7);
      p.lhx = -0.4 + 0.1 * cos(W); p.lhy = 0.62 + 0.24 * sin(W); p.lhz = -0.04 + 0.16 * cos(W); p.rhx = 0.4 - 0.1 * cos(W + 2.2); p.rhy = 0.62 + 0.24 * sin(W + 2.2); p.rhz = -0.04 + 0.16 * cos(W + 2.2);
      p.lfx = -0.19; p.rfx = 0.19; p.lfz = -0.02 + 0.17 * sin(W * 0.8); p.rfz = -0.02 - 0.17 * sin(W * 0.8); p.lfy = p.rfy = 0.02; p.lfp = -0.3 + 0.5 * sin(W * 0.8); p.rfp = -0.3 - 0.5 * sin(W * 0.8);
      p.hp = -0.12; p.hr = 0.12 * sin(W * 0.5); p.hy = 0.15 * sin(W * 0.33); p.mouth = 1.15; p.wide = 1; p.ear = -0.35; p.ears = 0.1; p.sy = 1.05; p.tail = 0.6;
    }

    // ---- turn the pose into parts ----
    function limb(tube, a, h, len, r0, r1, bx, by, bz) { // root a -> tip h, slack bows towards b
      const dx = h[0] - a[0], dy = h[1] - a[1], dz = h[2] - a[2], d = hypot(dx, dy, dz), n = tube.n; let sag = sqrt(max(0, len * len - d * d)) * 0.62;
      if (tube.cap && len < 0.45) { const q = (bx * dx + by * dy + bz * dz) / (d * d || 1); bx -= q * dx; by -= q * dy; bz -= q * dz; const m = hypot(bx, by, bz) || 1; bx /= m; by /= m; bz /= m; sag = min(sag, d * 0.4); } // a soft elbow, never a fold
      const cx = a[0] + dx * 0.5 + bx * sag, cy = a[1] + dy * 0.5 + by * sag, cz = a[2] + dz * 0.5 + bz * sag, thin = clamp(sqrt(len / max(d, 0.05)), 0.82, 1.12);
      const cap = tube.cap; for (let i = cap; i < n; i++) { const t = (i - cap) / (n - 1 - cap), p = (1 - t) * (1 - t), q = 2 * t * (1 - t), r = t * t; tube.pts[i * 3] = a[0] * p + cx * q + h[0] * r; tube.pts[i * 3 + 1] = a[1] * p + cy * q + h[1] * r; tube.pts[i * 3 + 2] = a[2] * p + cz * q + h[2] * r; tube.w[i] = tube.th[i] = lerp(r0, r1, t) * thin; }
      if (cap) { // the root closes in a round dome: his shoulder
        const u = V.norm([cx - a[0], cy - a[1], cz - a[2]]), R0 = tube.w[cap];
        for (let i = 0; i < cap; i++) { const q = (1 - i / cap) * PI / 2, e = sin(q) * 0.999; for (let k = 0; k < 3; k++) tube.pts[i * 3 + k] = a[k] - u[k] * R0 * e; tube.w[i] = tube.th[i] = max(0.001, R0 * cos(q)); tube.tilt[i] = e; }
      }
      return V.norm([h[0] - cx, h[1] - cy, h[2] - cz]);
    }
    // a hard cap on an elbow or a knee: it sits on the outside of the bend and turns with it. i: how far along the limb, out: which way it looks while the limb is straight
    const capDir = {}; function capOn(tube, name, i, out, size, dt, long = 1) {
      const P = tube.pts, n = tube.n, g = (q) => { const a = min(n - 2, Math.floor(q)), f = q - a; return [0, 1, 2].map((k) => lerp(P[a * 3 + k], P[a * 3 + 3 + k], f)); }, E = g(i), A = g(max(0, i - 3)), B = g(min(n - 1.001, i + 3)), L = V.norm(V.sub(B, A));
      let o = V.add(V.sub(E, V.mul(V.add(A, B), 0.5)), V.mul(out, 0.012)); o = V.sub(o, V.mul(L, V.dot(o, L))); o = V.len(o) > 1e-5 ? V.norm(o) : out; const old = capDir[name]; if (old && dt < 0.2) { const e = 1 - Math.exp(-16 * dt), q = V.add(V.mul(old, 1 - e), V.mul(o, e)), w = V.sub(q, V.mul(L, V.dot(q, L))); if (V.len(w) > 0.1) o = V.norm(w); } capDir[name] = o;
      const x = V.cross(o, L), r = tube.w[Math.round(i)] * size; return [x[0] * r, x[1] * r, x[2] * r, 0, o[0] * r, o[1] * r, o[2] * r, 0, L[0] * r * long, L[1] * r * long, L[2] * r * long, 0, E[0], E[1], E[2], 1];
    }
    // ---- arms: an upper arm and a forearm of fixed length with a real elbow. They never stretch, always keep a little bend, and go round his body and head instead of through them ----
    const UPPER = 0.14, FORE = 0.103, FULL = (UPPER + FORE) * 0.945, SHORT = (UPPER + FORE) / 0.45, /* the poses were drawn for an arm of 0.45 */ ell3 = (p, c, r) => ell(p, c, r);
    const into = (m, p) => { const x = p[0] - m[12], y = p[1] - m[13], z = p[2] - m[14], q = [0, 0, 0]; for (let c = 0; c < 3; c++) { const a = m[c * 4], b = m[c * 4 + 1], d = m[c * 4 + 2]; q[c] = (x * a + y * b + z * d) / (a * a + b * b + d * d); } return q; };
    let TB = null, HB = null; const coat = () => (acc.body ? 0.016 : 0), bodyGap = (p) => min(ell3(into(TB, p), [0, 0.25, 0], [0.258, 0.31, 0.246]) - coat(), shape(into(HB, p))); // how far a point is from his body or head
    const away3 = (p) => { const e = 4e-3, g = [0, 0, 0]; for (let i = 0; i < 3; i++) { const a = p.slice(), b = p.slice(); a[i] += e; b[i] -= e; g[i] = bodyGap(a) - bodyGap(b); } return V.norm(g); };
    const nudge = { L: [0, 0, 0], R: [0, 0, 0] }, bent = { L: null, R: null }, turned = { L: null, R: null };
    function arm(k, sd, S, W, hint, free, stretch, dt) { // S shoulder, W where the wrist wants to be; free: ignore his body (hugging the wheel). Returns wrist, forearm and hand direction, palm
      const tube = tb['arm' + k], RW = 0.05;
      const fit = (m) => { const v = V.sub(W, S), l = V.len(v) || 1e-3; if (l > m) W = V.add(S, V.mul(v, m / l)); else if (l < 0.085) W = V.add(S, V.mul(v, 0.085 / l)); };
      fit(FULL * stretch); if (!free) for (let i = 0; i < 9; i++) { const d = bodyGap(W); if (d >= RW) break; const n = away3(W); W = V.add(W, V.mul(V.norm([n[0] + sd * 0.35 * min(1, i / 3), n[1], n[2]]), RW - d + 0.003)); fit(FULL * stretch); }
      const push0 = nudge[k]; if (!free && V.len(push0) > 1e-4) { W = V.add(W, push0); fit(FULL * stretch); } // room for the elbow, learned from the frames before
      const v = V.sub(W, S), L = V.len(v), u = V.mul(v, 1 / L), big = max(1, L / FULL), ua = UPPER * big, fa = FORE * big, foot0 = (ua * ua - fa * fa + L * L) / (2 * L), hh = sqrt(max(0, ua * ua - foot0 * foot0)), mid = V.add(S, V.mul(u, foot0)); // the elbow sits a little below the middle
      const flat = (q) => { const w = V.sub(q, V.mul(u, V.dot(q, u))), l = V.len(w); return l < 1e-3 ? null : V.mul(w, 1 / l); };
      const e1 = flat(hint) || flat([sd, 0.1, 0.3]) || [0, 0, 1], e2 = V.cross(u, e1), old = bent[k] && flat(bent[k]); let best = 1e9, dir = e1;
      for (let i = -7; i <= 7; i++) { // the elbow swings round the line from shoulder to wrist, never far from the natural side: the place nearest to that which is clear of him
        const q = i * 0.25, c = cos(q), n = V.add(V.mul(e1, c), V.mul(e2, sin(q))), E = V.add(mid, V.mul(n, hh)); let cost = (1 - c) * 0.09 + (old ? (1 - V.dot(n, old)) * 0.02 : 0);
        if (!free) for (const [a, b, f, r] of [[S, E, 1, 0.036], [E, W, 0.35, 0.045], [E, W, 0.7, 0.046]]) { const d = r - bodyGap(V.add(V.mul(a, 1 - f), V.mul(b, f))); if (d > 0) cost += d * 2 + d * d * 30; }
        if (cost < best) { best = cost; dir = n; } }
      if (old && dt < 0.2) { const e = 1 - Math.exp(-15 * dt), w = flat(V.add(V.mul(old, 1 - e), V.mul(dir, e))); if (w) dir = w; } bent[k] = dir;
      { let want = [0, 0, 0]; if (!free) for (const f of [0, 0.5]) { const q = V.add(V.mul(V.add(mid, V.mul(dir, hh)), 1 - f), V.mul(W, f)), d = (f ? 0.036 : 0.022) - bodyGap(q); if (d > 0) { const n = away3(q); want = V.add(want, V.mul(V.norm([n[0] + sd * 0.4, n[1] * 0.5, n[2]]), d * 1.5)); } } const e = 1 - Math.exp(-12 * dt); nudge[k] = V.add(V.mul(push0, V.len(want) > 0 ? 1 : 1 - e * 0.25), V.mul(want, e)); const l = V.len(nudge[k]); if (l > 0.12) nudge[k] = V.mul(nudge[k], 0.12 / l); }
      const E = V.add(mid, V.mul(dir, hh)), fore = V.norm(V.sub(W, E)), upd = V.norm(V.sub(E, S));
      // the skin: a round shoulder, the elbow a short curve, the wrist a round end that the hand comes out of
      const n = tube.n, cap = tube.cap, end = 5, m = n - cap - end, A = V.add(S, V.mul(upd, ua * 0.64)), B = V.add(E, V.mul(fore, fa * 0.42)), rad = (t) => (t < 0.5 ? lerp(0.08, 0.063, t * 2) : lerp(0.063, 0.05, t * 2 - 1));
      const set = (i, p, r, tl) => { tube.pts[i * 3] = p[0]; tube.pts[i * 3 + 1] = p[1]; tube.pts[i * 3 + 2] = p[2]; tube.w[i] = tube.th[i] = r; tube.tilt[i] = tl; };
      for (let i = 0; i < cap; i++) { const q = (1 - i / cap) * PI / 2, e = sin(q) * 0.999; set(i, V.sub(S, V.mul(upd, 0.08 * e)), max(0.001, 0.08 * cos(q)), e); }
      for (let i = 0; i < m; i++) { const t = i / (m - 1); let p; if (t < 0.3) p = V.add(V.mul(S, 1 - t / 0.3), V.mul(A, t / 0.3)); else if (t > 0.7) p = V.add(V.mul(B, (1 - t) / 0.3), V.mul(W, (t - 0.7) / 0.3)); else { const q = (t - 0.3) / 0.4, a = (1 - q) * (1 - q), b = 2 * q * (1 - q), c = q * q; p = V.add(V.add(V.mul(A, a), V.mul(E, b)), V.mul(B, c)); } set(cap + i, p, rad(t), 0); }
      for (let i = 1; i <= end; i++) { const q = (i / end) * PI / 2, e = sin(q) * 0.999; set(cap + m - 1 + i, V.add(W, V.mul(fore, 0.036 * e)), max(0.001, 0.05 * cos(q)), -e); }
      soft.bend(tube, 0, 0, 1);
      // the hand goes on in the direction of the forearm; near his body or face it lies down on it, palm first
      let hd = fore; if (!free) for (let i = 0; i < 3; i++) { const tip = V.add(W, V.mul(hd, 0.125)), d = bodyGap(tip); if (d < 0.034) hd = V.norm(V.add(hd, V.mul(away3(tip), min(0.7, (0.034 - d) / 0.125 + 0.05)))); }
      if (free && s.crouch > 0.04) hd = V.norm(V.add(hd, [sd * 0.25, -0.35, -0.2])); const pc = V.add(W, V.mul(hd, 0.07)), touch = free ? 0 : 1 - smooth((bodyGap(pc) - 0.035) / 0.07), inw = smooth((max(-hd[1], -hd[2]) - 0.25) / 0.45);
      let f = free && s.crouch > 0.04 ? V.norm([-sd * 0.5, -1, 0]) : V.norm([-sd * inw, 0, -(1 - inw) - 0.12]); if (touch > 0) f = V.norm(V.add(V.mul(f, 1 - touch), V.mul(away3(pc), -touch)));
      // eased as one turn, so that a paw never flips over
      let y = hd, x = V.cross(y, f); if (V.len(x) < 0.08) x = turned[k] ? turned[k].x : [0, sd, 0]; x = V.norm(x);
      if (turned[k] && dt < 0.2) { const o = turned[k], e = 1 - Math.exp(-15 * dt); y = V.norm(V.add(V.mul(o.y, 1 - e), V.mul(y, e))); x = V.add(V.mul(o.x, 1 - e), V.mul(x, e)); }
      x = V.sub(x, V.mul(y, V.dot(x, y))); x = V.len(x) < 1e-3 ? V.norm(V.cross(y, [0.3, 0.2, 0.9])) : V.norm(x); turned[k] = { x, y }; const z = V.cross(x, y);
      if (dbg) dbg.push({ k, S, E, W, gap: free ? 9 : min(bodyGap(W) - 0.05, bodyGap(E) - 0.058, bodyGap(V.add(V.mul(E, 0.5), V.mul(W, 0.5))) - 0.052), bone: big, x, y, z });
      return new Float32Array([x[0], x[1], x[2], 0, y[0], y[1], y[2], 0, z[0], z[1], z[2], 0, W[0], W[1], W[2], 1]);
    }
    let dbg = null, fixed = null;

    // on slopes (Free Roam) he and the wheel stand square to the ground: the smallest turn that takes "up" to the ground's normal
    const FLATM = M.id(); function stand(st) { const x = st.nx || 0, y = st.ny ?? 1, z = st.nz || 0; if (y > 0.9999) return FLATM; const k = 1 / (1 + max(y, -0.9)); return new Float32Array([1 - x * x * k, -x, -x * z * k, 0, x, y, z, 0, -x * z * k, -z, 1 - z * z * k, 0, 0, 0, 0, 1]); }
    function build(R, st, p, t, dt, ex, phase) {
      const FR = M.mul(M.t(st.x, st.y, st.z), stand(st), M.ry(-st.h)); count = tris = 0;
      const e = R.cam && R.cam.eye, big = e && R.tan ? R.canvas.height / (2 * R.tan[1] * Math.max(0.1, hypot(e[0] - st.x, e[1] - st.y - 1.5, e[2] - st.z))) : 999; far = !!A.headLo && big < (far ? 215 : 200); const body = (k) => A[far ? k + 'Lo' : k]; // how many pixels an inch of him fills
      const put = (mesh, m, o) => { R.draw(mesh, m, o); count++; tris += mesh.n / 3; };
      for (const k in opt) opt[k].flash = ex.flash || 0;
      // wheel
      const fat = 1 + (1 - p.wsq) * 0.5;
      const away = st.rest && (phase === 'walk' || phase === 'climb' || phase === 'stun') ? st.rest : null, WR = away ? M.mul(M.t(away.x, away.y, away.z), M.ry(-away.h)) : FR; // on foot the wheel stays where it fell
      if (!st.nowheel || ex.menu) put(A.wheel, M.mul(WR, M.t(p.wx, p.wy + (phase === 'fall' ? 0 : wheelLift(p.wa)) + 0.002 + 0.01 * abs(sin(p.wa)), p.wz), M.rz(-p.wa), M.s(fat, p.wsq, fat), M.t(0, RAD, 0), M.rz(-p.wt * 0.35), M.rx(-((away ? away.roll : st.roll) % T) - p.wt)), opt.wheel);
      // mouse root
      const MR = M.mul(FR, M.t(p.mx, p.my, p.mz), M.ry(p.yaw), M.rz(-p.roll), M.t(0, 0.5, 0), M.rx(-p.tum), M.t(0, -0.5, 0)); mid = M.pt(MR, 0, 0.5, 0);
      const tall = LEGS * smooth(p.by / 0.085) * (1 - smooth(s.crouch) * (phase === 'ride' || phase === 'finish' || phase === 'ready' ? 1 : 0)), held = phase === 'lift' || phase === 'climb' ? 0 : tall;
      const wide = 1 / sqrt(max(0.4, p.sy)), TM = M.mul(M.t(p.bx, p.by + tall, p.bz), M.rx(-p.tp), M.rz(-p.tr), M.ry(p.ty), M.s(wide, p.sy, wide));
      put(body('torso'), M.mul2(MR, TM), opt.fur); if (A.rank && acc.rank.on === 'body') put(A.rank, M.mul(MR, TM), opt.rank); if (st.onBack) st.onBack(R, M.mul(MR, TM)); // something fixed to his back: it moves with his body
      const nk = M.pt(TM, 0, 0.487, 0), hs = 1 + (p.sy - 1) * 0.35;
      const HL = M.mul(M.t(nk[0], nk[1] + p.hdy, nk[2] - p.hdz), M.ry(p.hy), M.rz(-p.hr), M.rx(-p.hp), M.s(1 / sqrt(hs), hs, 1 / sqrt(hs))), HM = M.mul(MR, HL);
      put(body('head'), HM, opt.head);
      for (const sd of [1, -1]) { const lag = p.ear + s.ear + (sd > 0 ? 1 : -1) * s.sway * 0.12, tw = s.twitch > 0 && sd > 0 ? sin(s.twitch * 40) * 0.12 : 0; put(body('ear'), M.mul(HM, M.t(sd * 0.19, 0.345, 0.045), M.rz(-sd * (0.2 + p.ears + tw + (acc.ears || 0) * 0.12)), M.rx(lag), M.ry(-sd * 0.4), M.s(sd * 1.05, 1.05, 1.05)), opt.fur); }
      if (A.hat) { opt.hat.lift = opt.rank.lift = 0.1; if (acc.rank?.on !== 'hat') opt.rank.lift = 0; const m = M.mul(HM, M.t(...acc.pos), M.rx(-acc.tilt[1]), M.rz(-acc.tilt[0]), M.s(acc.size || 1)); put(A.hat, m, opt.hat); if (A.rank && acc.rank.on === 'hat') put(A.rank, m, opt.rank); if (A.spin) { whirl = (whirl + dt * (2.5 + s.sp * 2.4 + 14 * s.air)) % T; put(A.spin, M.mul(m, M.t(0, acc.spinY, 0), M.ry(whirl)), opt.hat); } }
      // face
      const ef = (sd) => M.mul(HM, M.t(0, EYE_Y, 0), eyeAt(sd));
      { const dizzy = s.diz > 0.5, joy = !dizzy && !(s.sad > 0.15) && (s.joy > 0.5 || p.glad > 0.5), wide = !dizzy && p.wide > 0.5, sad = clamp(s.sad || 0, 0, 1), E = opt.eyes, close = smooth(1 - abs(s.blinkK)); // the lid comes down over the eye, lash line and all
        const open = dizzy || wide ? 1 : lerp(lerp(0.98 + 0.05 * min(0, s.gy || 0) * 3, 0.64, sad), -1, close);
        E.iris = [s.gx || 0, s.gy || 0, wide ? 0.58 : 1 + 0.06 * sad, open]; E.lid = [0.5 * sad, wide ? 1.08 : 1, joy ? 1 : 0, dizzy ? 1 : 0]; put(A.eyes, M.mul(HM, M.t(0, EYE_Y, 0)), E);
        if (dizzy) for (const sd of [1, -1]) put(A.eye_swirl, M.mul(ef(sd), M.rz(sd * t * 5)), opt.eye); }
      { const sad = clamp(s.sad || 0, 0, 1), k = smooth((sad - 0.15) / 0.75), open = p.mouth * (1 - smooth(sad / 0.35)); // sad: the mouth closes and the lips themselves bend down and tremble
        put(A['lips' + Math.round(k * LIPS)], k > 0.9 ? M.mul(HM, M.t(0, 0.127, 0), M.s(1, 1 + 0.045 * sin(t * 22), 1), M.t(0, -0.127, 0)) : HM, opt.eye);
        if (open > 0.04) put(A['mouth' + clamp(Math.round((open / 1.2) * MOUTHS), 1, MOUTHS)], HM, opt.eye); }
      { // eyebrows: they go with his eyes and his mouth, on top of what a pose or a move asks for (br, bt, bq)
        const sad = clamp(s.sad || 0, 0, 1), dizzy = s.diz > 0.5, wide = !dizzy && p.wide > 0.5, joy = !dizzy && sad < 0.15 && (s.joy > 0.5 || p.glad > 0.5);
        let up = p.br + 0.3 * (s.gy || 0) + 0.35 * min(1, p.mouth), tilt = p.bt, odd = p.bq, arch = 1 + 0.25 * clamp(up, -1, 1);
        if (dizzy) { up = 0.25 + 0.3 * sin(t * 5); tilt = 0.5; odd = 0.9 * sin(t * 3.1); } else if (wide) { up = 1.1; tilt = max(tilt, 0.75); arch = 1.35; } else if (joy) { up = max(up, 0.75); tilt = clamp(tilt, -0.1, 0.2); arch = 1.4; }
        up = lerp(up, -0.75 + 0.08 * sin(t * 22) * smooth((sad - 0.8) / 0.2), sad); tilt = lerp(tilt, 1.15, sad); odd *= 1 - sad; arch = lerp(arch, 0.8, sad);
        const e = s.brow ? 1 - Math.exp(-15 * dt) : 1, b = s.brow || (s.brow = [0, 0, 0, 1]); [up, tilt, odd, arch].forEach((x, i) => { b[i] += (x - b[i]) * e; });
        const nod = 0.14 * smooth(1 - abs(s.blinkK));
        for (const sd of [1, -1]) { const h = clamp(b[0] + sd * 0.85 * b[2] - nod, -1.1, 1.2); put(A.brow, M.mul(HM, M.s(sd, 1, 1), browAt(h * (h > 0 ? (A.hat ? 0.007 : 0.02) : 0.03), 0.018 * max(0, -h)) /* coming down they also draw together */, M.t(0, 0, 0.0035 * max(0, h) + 0.004 * min(1, abs(b[1]))), M.rz(-0.42 * clamp(b[1], -1.2, 1.2)), M.s(1, b[3], 1)), opt.eye); } }
      if (s.sad > 0.4) { // tears
        for (const sd of [1, -1]) for (const o of [0, 0.5]) { const q = (t * 0.62 + o + (sd > 0 ? 0.21 : 0)) % 1, a = M.pt(HM, sd * (0.145 + 0.06 * q), EYE_Y - 0.09 - 0.26 * q * q - 0.04 * q, EYE_Z - 0.05 - 0.02 * q); R.sprite(a[0], a[1], a[2], 0.034 + 0.02 * min(1, q * 3), '#7fd0ff', 0.95 * min(1, q * 6) * min(1, (1 - q) * 5) * s.sad, 0); }
      }
      // arms and legs
      const lhand = [p.lhx, p.lhy + held, p.lhz], rhand = [p.rhx, p.rhy + held, p.rhz], grab = smooth(s.crouch) * (phase === 'ride' || phase === 'finish' || phase === 'ready' ? 1 : 0);
      for (const [k, sd, h] of [['L', -1, lhand], ['R', 1, rhand]]) {
        const up = smooth(((sd < 0 ? p.lhy : p.rhy) - p.by - 0.38) / 0.3) * (1 - grab), gk = smooth((grab - 0.05) / 0.7), a = M.pt(TM, sd * lerp(0.148, 0.135, up), lerp(0.392, 0.415, up), -0.012);
        const hold = phase === 'lift' || phase === 'climb', reach = hold ? 1 : lerp(ARM * SHORT, 1, grab); for (let i = 0; i < 3; i++) h[i] = a[i] + (h[i] - a[i]) * reach;
        const hint = V.norm([sd * lerp(lerp(0.55, 1.15, up), 1, max(p.elb, gk)), lerp(lerp(-0.6, -0.45, up) * (1 - p.elb), 0.7, gk), lerp(lerp(0.6, 0.1, up) * (1 - 0.6 * p.elb), 0.1, gk)]);
        TB = TM; HB = HL; const X = arm(k, sd, a, h, hint, s.crouch > 0.04 && grab > 0 || phase === 'lift', hold ? 1.15 : lerp(1, 1.12, gk), dt), low = smooth((max(-X[5], -X[6]) - 0.3) / 0.4);
        put(low > 0.5 && grab < 0.5 ? A.paw : A.hand, M.mul(MR, X, M.s(sd, 1, 1)), opt.skin);
        const c = k === 'L' ? 'l' : 'r', f = [p[c + 'fx'], p[c + 'fy'], p[c + 'fz']], hp = M.pt(TM, sd * 0.132, 0.12, -0.015);
        limb(tb['leg' + k], hp, f, 0.2 + tall + 0.28 * grab, 0.118, 0.053, sd * (0.4 + grab), 0.5 * grab, -0.8 * (1 - grab)); soft.bend(tb['leg' + k], 1, 0, 0);
        if (A.pad) { put(A.pad, M.mul(MR, capOn(tb['arm' + k], 'e' + k, 14, V.norm([sd * 0.5, -0.2, 1]), 1, dt)), opt.pad); put(A.pad, M.mul(MR, capOn(tb['leg' + k], 'k' + k, 5.7, V.norm([sd * 0.35, 0.1, -1]), 1.12, dt, 0.72)), opt.pad); }
        put(A.foot, M.mul(MR, M.t(f[0], f[1], f[2]), M.rz(-sd * p[c + 'fr'] - p[c + 'ft']), M.ry(-sd * p.splay), M.rx(p[c + 'fp'])), opt.skin);
      }
      tailShape(TM, p, t, phase); if (acc.scarf) scarfShape(TM, p, t, ex); if (acc.cape) capeShape(TM, p, t, ex, phase); if (A.rank && A.rank.flat) { soft.lay(A.rank, tb[acc.rank.on], acc.scarf ? MC.SCARF.len : 0.5); put(A.rank, MR, A.rank.coat ? opt.knit : opt.rank); }
      soft.upload(); put(soft.mesh, MR, opt.fur);
      if (s.diz > 0.5) { const q = min(1, s.dizT * 5) * (1 - smooth((s.dizU - 0.86) / 0.14)); if (q > 0.02) put(A.stars, M.mul(MR, M.t(nk[0], nk[1] + 0.5, nk[2]), M.rz(0.14 * sin(t * 2.1)), M.rx(0.16), M.ry(t * 3.6), M.s(q)), opt.star); }
      if (s.bub > 0.02) { const q = s.bub, r = 1.62 * q, c = M.pt(FR, p.mx * 0.5, 1.42, 0); put(A.bubble, M.mul(M.t(c[0], c[1], c[2]), M.s(r * (1 + 0.02 * sin(t * 4)), r * (1 - 0.02 * sin(t * 4)), r)), opt.bubble); }
    }
    // a long tail that rises behind him and curls into a hook that reads from behind
    function tailShape(TM, p, t, phase) {
      const b = M.pt(TM, 0.02, 0.13, trad(0.13) * TZ - 0.02), q = tb.tail, n = q.n, L = 0.028, ground = phase === 'stun' || phase === 'tip' || phase === 'dizzy' || phase === 'lift' || phase === 'fall';
      let x = b[0], y = b[1], z = b[2]; const sw = s.sway, up = p.tail, fl = clamp(s.vy / 8, -1, 1) * s.air, lie = smooth(s.crouch), beat = 0.12 + 0.12 * clamp(s.sp / 10, 0, 1);
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1); q.pts[i * 3] = x; q.pts[i * 3 + 1] = ground ? max(y, 0.035 - (phase === 'fall' ? 9 : 0)) : y; q.pts[i * 3 + 2] = z; q.w[i] = q.th[i] = lerp(0.045, 0.0185, u ** 0.8) * (u > 0.94 ? sqrt(max(0.0004, 1 - ((u - 0.94) / 0.06) ** 2)) : 1);
        // ho: how far it has swung round to his right; el: up or down. First back and down, then a rising sweep, the tip levelling out
        const wag = sin(t * 3 - u * 4.2) * beat * smooth(u * 2.5), ho = lerp(0.3, 1.12, smooth(u * 1.7)) + wag * 0.7 + sw * (0.35 + u), el = -0.34 + up * 0.35 + lie * 0.5 + 1.5 * smooth((u - 0.06) / 0.62) - 1.15 * smooth((u - 0.72) / 0.28) - fl * 0.8 * u + wag * 0.5;
        const c = cos(el); x += L * c * sin(ho); y += L * sin(el); z += L * c * cos(ho);
      }
      soft.bend(q, 1, 0, 0);
    }
    function scarfShape(TM, p, t, ex) {
      const sp = clamp(s.sp / (ex.speedMax || 12), 0, 1.1), wind = clamp(sp * 1.15 + s.air * 0.25, 0, 1), rise = clamp(-s.vy * 0.05, -0.4, 0.5) * s.air, lie = smooth(s.crouch);
      { // one broad end: it comes up between the ring and his neck, folds out over the ring and hangs down his back, a little to the side (away from his tail)
        const q = tb.sc1, n = q.n; let [x, y, z] = M.pt(TM, -0.045, 0.535, 0.135); const L = MC.SCARF.len / (n - 1);
        for (let i = 0; i < n; i++) {
          const u = i / (n - 1), fr = 9 + 5 * wind, free = smooth((u - 0.12) / 0.3); q.pts[i * 3] = x; q.pts[i * 3 + 1] = y; q.pts[i * 3 + 2] = z; q.w[i] = MC.SCARF.w(u); q.th[i] = i === n - 1 ? 0.008 : 0.016;
          const hang = lerp(-1.42, 0.12, wind * free) + (lie * 0.6 + rise) * free + sin(t * fr - u * 5) * (0.03 + 0.3 * wind) * free, dn = lerp(1.0, hang, smooth(u / 0.24)), side = -(0.3 + 0.12 * wind) * smooth(u * 4) + s.sway * 0.7 * free + sin(t * fr * 0.7 - u * 4) * 0.16 * wind * free;
          const c = cos(dn); x += L * sin(side); y += L * sin(dn) * cos(side); z += L * c * cos(side);
        }
        soft.bend(q, 1, 0, 0, 0.1);
      }
    }

    function capeShape(TM, p, t, ex, phase) {
      const sp = clamp(s.sp / (ex.speedMax || 12), 0, 1.1), wind = clamp(sp * 1.1 + s.air * 0.3, 0, 1), rise = clamp(-s.vy * 0.06, -0.4, 0.6) * s.air, lie = smooth(s.crouch), q = tb.cape, n = q.n, L = 0.5 / (n - 1), low = phase === 'fall' ? -9 : 0.03;
      let [x, y, z] = M.pt(TM, 0, 0.49, 0.155);
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1); q.pts[i * 3] = x; q.pts[i * 3 + 1] = max(y, low); q.pts[i * 3 + 2] = z; q.w[i] = lerp(0.15, 0.36, smooth(u * 1.25)) * (u > 0.8 ? sqrt(1 - 0.42 * ((u - 0.8) / 0.2) ** 3) : 1); q.th[i] = 0.012;
        const flap = sin(t * (7 + 6 * wind) - u * 5) * (0.05 + 0.32 * wind) * u, dn = lerp(lerp(-1.12, -0.2, wind), 0.02, lie) + (u < 0.25 ? 0.25 : 0) + rise + flap, side = s.sway * 0.6 * u;
        x += L * sin(side); y += L * sin(dn); z += L * cos(dn);
      }
      soft.bend(q, 1, 0, 0, 0.34 * (1 - 0.45 * wind));
    }

    // ---- per frame ----
    function draw(R, st, t, dt, ex) {
      ex = ex || {}; HW = wh.half || HALF; let ph = ex.menu ? 'ready' : st.phase; const bare = st.nowheel && !ex.menu, cheer = bare && ph === 'finish'; const gloom = ph === 'lost'; if (bare && (ph === 'ready' || ph === 'finish' || gloom)) ph = 'walk'; /* a race on foot */ const T0 = st.phaseT || 0, len = st.phaseLen > 0 ? st.phaseLen : { tip: 0.8, dizzy: 1, stun: 1.5, lift: 1.1, mount: 0.6 }[ph] || 1, u = clamp(T0 / len, 0, 1);
      const jump = prev && hypot(st.x - lastX, st.z - lastZ) > 3, cut = !prev || jump || (prev === 'fall' && ph !== 'fall') || (ex.menu && prev !== 'ready');
      if (cut) { Object.assign(s, { sp: st.speed || 0, lean: st.lean || 0, crouch: st.crouch || 0, tip: st.tip || 0, air: st.air ? 1 : 0, vy: 0, sway: 0, swayV: 0, land: 9, ear: 0, earV: 0, acc: 0, h: st.h, joy: 0, bub: 0 }); s.age = 9; }
      if (ph !== prev) {
        Object.assign(F, P); s.age = cut ? 9 : 0;
        if (abs(F.tum) > 3) F.tum = Math.atan2(sin(F.tum), cos(F.tum)); // a whole turn is no turn
        if (ph === 'walk' && prev === 'ride') { F.mx = F.mz = F.wy = 0; F.my = 0.2; F.wx = -0.35 * ((st.rest && st.rest.d) || 1); F.wa = 0; } // off his wheel in mid-air
        if (ph === 'walk' && (prev === 'tip' || prev === 'dizzy')) F.mx = F.my = F.mz = F.yaw = 0; // his own feet are the origin from here on
        if (ph === 'lift' && prev === 'walk') { const c = cos(st.h), q = sin(st.h), x = lastX - st.x, z = lastZ - st.z, d = st.tipDir || 1; F.mx = x * c + z * q; F.mz = -x * q + z * c; F.my = 0; let y = st.h - s.h; y = Math.atan2(sin(y), cos(y)); const go = d * SIT_YAW; F.yaw = go + Math.atan2(sin(y - go), cos(y - go)); s.fromFoot = 1; } else if (ph !== 'lift') s.fromFoot = 0;
        if (prev === 'mount' && ph === 'ride') s.land = 0.02;
        if (ph === 'fall') { // keep him and the wheel exactly where they were drawn; the sim supplies the movement
          const c = cos(st.h), q = sin(st.h), l = (o) => { const x = o.x - st.x, z = o.z - st.z; return [x * c + z * q, o.y - st.y, -x * q + z * c]; };
          const base = cut ? { mx: 0, my: 0, mz: 0, wx: 0, wy: 0, wz: 0 } : null, a = st.mouse ? l(st.mouse) : [0, 0, 0], b = st.wheel ? l(st.wheel) : [0, 0, 0];
          if (base) s.fdx = s.fdy = s.fdz = s.wdx = s.wdy = s.wdz = 0; else { s.fdx = P.mx - a[0]; s.fdy = P.my - a[1]; s.fdz = P.mz - a[2]; s.wdx = P.wx - b[0]; s.wdy = P.wy + wheelLift(P.wa) - b[1]; s.wdz = P.wz - b[2]; }
          if (!cut && abs(s.fdx) + abs(s.fdy) + abs(s.fdz) > 6) s.fdx = s.fdy = s.fdz = 0;
        }
        prev = ph;
      }
      lastX = st.x; lastZ = st.z; s.age += dt;
      // smoothing
      const osp = s.sp; s.sp = damp(s.sp, ex.menu ? 0 : st.speed || 0, 10, dt); if (dt > 0) s.acc = damp(s.acc, (s.sp - osp) / dt, 5, dt);
      const ol = s.lean; s.lean = damp(s.lean, ex.menu ? 0 : st.lean || 0, 26, dt); s.crouch = damp(s.crouch, ex.menu ? 0 : st.crouch || 0, 30, dt); s.tip = damp(s.tip, ph === 'ride' ? st.tip || 0 : 0, 14, dt);
      s.air = damp(s.air, st.air && !ex.menu ? 1 : 0, st.air ? 14 : 20, dt); s.vy = damp(s.vy, st.air ? st.vy || 0 : 0, 14, dt); s.wind += dt * (9 + 11 * s.tip); s.land += dt; if ((st.landT ?? 9) < 0.5 && !st.air && ph === 'ride') s.land = min(s.land, st.landT);
      let dh = st.h - s.h; dh = Math.atan2(sin(dh), cos(dh)); s.h = st.h; if (dt > 0) s.turn = damp(s.turn, clamp(dh / dt, -4, 4), 8, dt);
      // springs: the tail and ears swing after the body
      const h = min(dt, 0.033), goal = -s.lean * 0.75 - s.turn * 0.16; s.swayV += ((goal - s.sway) * 60 - s.swayV * 6) * h; s.sway += s.swayV * h; void ol;
      const eg = 0.3 * clamp(s.sp / 12, 0, 1); s.earV += ((eg + s.acc * 0.02 - s.ear) * 130 - s.earV * 12) * h; s.ear = clamp(s.ear + s.earV * h, -0.6, 0.8);
      const joy = (ph === 'finish' || cheer) && s.sp < 4 ? 1 : 0; s.joy = damp(s.joy, joy, 6, dt); s.bub = damp(s.bub, ph === 'rescue' ? 1 : 0, 9, dt); s.sad = damp(s.sad || 0, gloom && abs(s.sp) < 1.6 && !(bare && st.air) ? 1 : 0, 5, dt);
      // blinking, glancing about, waving
      s.blink -= dt; if (s.blink < -0.16) s.blink = 1.4 + ((t * 7.31) % 2.6); s.blinkK = s.blink < 0 ? abs(s.blink + 0.08) / 0.08 : 1;
      // glances: somewhere new after a random while, half the time straight ahead
      s.lookT -= dt; if (s.lookT <= 0) { s.lookT = 0.8 + Math.random() * 2.6; s.eyeA = s.eyeB = 0; s.eyeT = 0.5 + Math.random(); const q = Math.random(); s.lookA = q < 0.45 ? 0 : (Math.random() < 0.5 ? -1 : 1) * (0.3 + 0.6 * Math.random()); s.lookB = q < 0.45 ? 0 : -0.1 + 0.26 * Math.random(); }
      s.look = damp(s.look, (s.lookA || 0) * (ex.menu ? 0.45 : 1), 8, dt); s.lookP = damp(s.lookP, s.lookB || 0, 7, dt); s.twT = (s.twT ?? 2) - dt; s.twitch = s.twT < 0.3 && s.twT > 0 ? 0.3 - s.twT : 0; if (s.twT <= 0) s.twT = 1.5 + Math.random() * 5;
      // his eyes dart about on their own in between; a big jump of the eyes often comes with a blink
      s.eyeT = (s.eyeT ?? 1) - dt; if (s.eyeT <= 0) { s.eyeT = 0.45 + Math.random() * 1.9; const o = s.eyeA || 0, q = Math.random(); s.eyeA = q < 0.4 ? 0 : (Math.random() < 0.5 ? -1 : 1) * (0.4 + 0.6 * Math.random()); s.eyeB = q < 0.4 ? 0 : -0.7 + 1.1 * Math.random(); if (abs(s.eyeA - o) > 0.8 && s.blink > 0.25 && Math.random() < 0.4) s.blink = 0; }
      if (st.air && !s.wasAir) { s.jump = (s.jump + 1 + Math.floor(Math.random() * 3)) % 4; s.jumpD = Math.random() < 0.5 ? -1 : 1; } s.wasAir = !!st.air; if (s.joy < 0.01) s.cheer = Math.floor(Math.random() * 3);
      if ((ex.menu || s.joy > 0.1) && R.cam) { const e = R.cam.eye, a = Math.atan2(e[0] - st.x, -(e[2] - st.z)) - st.h, q = Math.atan2(sin(a), cos(a)); s.camYaw = damp(s.camYaw, clamp(-q, -0.95, 0.95), 5, dt); } else s.camYaw = damp(s.camYaw, 0, 5, dt);
      s.diz = ph === 'dizzy' || ph === 'stun' ? 1 : 0; s.dizT = T0; s.dizU = u;

      const p = P0; Object.assign(p, REST); let mixT = 0.16;
      if (ph === 'tip') { tipPose(p, st, u, t); mixT = 0; if (T0 < 0.12) blendLimbs(p, T0 / 0.12); }
      else if (ph === 'dizzy') dizzyPose(p, st, u, t, T0);
      else if (ph === 'lift') { liftPose(p, st, u, t); p.br -= 0.7; p.bt -= 0.9; /* heavy! */ if (s.fromFoot) mixT = 0.28; }
      else if (ph === 'mount') mountPose(p, st, u, t);
      else if (ph === 'walk') { walkPose(p, st, t, dt); if (st.soar) { const q = st.soar; mixIn(p, { lhx: -0.52, rhx: 0.52, lhy: 0.62 + 0.03 * sin(t * 3), rhy: 0.62 - 0.03 * sin(t * 3), lhz: 0.02, rhz: 0.02, tum: 1.05 - 0.75 * (st.nose || 0), tp: 0.12, tr: 0, ty: 0, bx: 0, roll: 0.6 * (st.tilt || 0), my: 0.1 + 0.05 * (st.beat || 0), hp: -0.62 + 0.3 * (st.nose || 0), lfy: 0.05, rfy: 0.05, lfz: 0.1 + 0.03 * sin(t * 4), rfz: 0.1 - 0.03 * sin(t * 4), lfp: -0.9, rfp: -0.9 }, q); } if (st.flail > 0) flail(p, st, t, smooth(st.flail), 0); if (cheer && s.joy > 0.02) { const b = abs(sin(t * 5.2)); p.my += 0.34 * b * s.joy; mixIn(p, { lhx: -0.4, rhx: 0.4, lhy: 0.98 + 0.08 * sin(t * 10), rhy: 0.98 - 0.08 * sin(t * 10), mouth: 0.9, hp: -0.12, hy: s.camYaw * 0.7 }, s.joy); } if (s.sad > 0.001) { const sob = max(0, sin(t * 2.6)) ** 6; mixIn(p, { ...SAD, lfy: 0.1, rfy: 0.1, lfp: 1.1, rfp: 1.1, hr: 0.09 * sin(t * 0.9), hp: SAD.hp + 0.05 * sob, sy: 0.95 + 0.05 * sob, my: 0 }, s.sad); } mixT = 0.2; }
      else if (ph === 'stun') { stunPose(p, st, u, t, T0); mixT = 0.08; }
      else if (ph === 'climb') climbPose(p, st, t);
      else if (ph === 'fall') { fallPose(p, st, t, T0); mixT = 0; if (s.age < 0.15) blendLimbs(p, s.age / 0.15); }
      else { if (ph === 'rescue') { p.roll = 0.05 * sin(t * 1.7); } ridePose(p, st, t, dt, ex); if (st.flail > 0) flail(p, st, t, smooth(st.flail), 0.42); if (ph === 'rescue') mixIn(p, { lhx: -0.44, rhx: 0.44, lhy: 0.6 + 0.04 * sin(t * 2.2), rhy: 0.6 - 0.04 * sin(t * 2.2), hp: -0.08 }, 0.8);
        if (s.sad > 0.001) { const sob = max(0, sin(t * 2.6)) ** 6; mixIn(p, { ...SAD, hr: 0.09 * sin(t * 0.9), hp: SAD.hp + 0.05 * sob, sy: 0.95 + 0.05 * sob, my: TOP - 0.02 }, s.sad); } }
      if (mixT && s.age < mixT) { const k = smooth(s.age / mixT); for (const n of KEYS) if (n !== 'wide') p[n] = lerp(F[n], p[n], k); }
      { // eyes lead, the head comes after: towards a new glance, into a curve, down where he will land, or at you from the menu
        const still = 1 - smooth(abs(s.sp) / 3), menu = ex.menu ? 1 : 0, lead = clamp(((s.lookA || 0) * (menu ? 0.45 : 1) - s.look) * 2.2, -1, 1) * still * (1 - menu), you = menu * clamp((s.camYaw - p.hy) * 1.5, -1, 1);
        const X = clamp((s.eyeA || 0) * lerp(0.35, 0.85, still) * (1 - 0.45 * menu) - lead - you + clamp(s.lean * 2.2, -1, 1) * (1 - still) + p.ex, -1, 1), Y = clamp((s.eyeB || 0) * lerp(0.3, 0.8, still) * (1 - 0.5 * menu) + clamp(s.vy * 0.14, -1, 0.6) * s.air + p.ey - (s.sad || 0) * 0.5, -1, 1);
        s.gx = damp(s.gx || 0, X, 26, dt); s.gy = damp(s.gy || 0, Y, 26, dt); }
      if (fixed) { s.gx = fixed[0]; s.gy = fixed[1]; }
      follow(p, dt, /^(ride|ready|finish|walk|rescue)$/.test(ph) && !(st.flail > 0) ? 1 - smooth(s.crouch * 1.6) : 0);
      Object.assign(P, p); build(R, st, P, t, dt, ex, ph);
    }
    const P0 = { ...REST }, LIMB = ['bx', 'by', 'bz', 'tp', 'tr', 'ty', 'sy', 'hy', 'hp', 'hr', 'hdy', 'hdz', 'ear', 'ears', 'lhx', 'lhy', 'lhz', 'rhx', 'rhy', 'rhz', 'lfx', 'lfy', 'lfz', 'lfp', 'lfr', 'lft', 'rfx', 'rfy', 'rfz', 'rfp', 'rfr', 'rft', 'splay', 'wsq', 'mouth', 'tail'];
    const blendLimbs = (p, k) => { k = smooth(k); for (const n of LIMB) p[n] = lerp(F[n], p[n], k); };

    return { draw, setLook, change, work, look, head: (st) => mid ? mid.slice() : [st.x, st.y + TOP + 0.5, st.z], stats: () => ({ draws: count, tris }), pose: () => P, gaze: (x, y) => { fixed = [x, y]; }, mood: (n) => { if (n !== mood) { mood = n; if (n) idler.wait = Math.min(idler.wait, 0.7); } }, arms: () => { const q = dbg; dbg = []; return q; }, act: (n) => { if (n.jump !== undefined) s.jump = n.jump; if (n.cheer !== undefined) s.cheer = n.cheer; if (n.blink) s.blink = -0.08; if (MOVES[n]) { idler.go = MOVES[n]; idler.last = n; idler.T = 0; idler.d = 1; } return Object.keys(MOVES); } };
  };

  // for the other mice (js/npc.js): the same head, ears, hands and feet, made in colours of their own. as(look, fineness, make)
  MC.mouseKit = {
    C, TAILOR, head: headGeom, ear: earGeom, hand: handGeom, foot: footGeom, eyes: eyeGeom, brow: browGeom, browAt, lips: lipsGeom, mouth: mouthGeom, facePt, shape, ell, cord, fluff, surf, rad: trad, EYE_X, EYE_Y, TZ,
    as(q, f, make) { const was = { ...C }, w = fine; Object.assign(C, q); fine = f; try { return make(); } finally { Object.assign(C, was); fine = w; } },
  };
})();
