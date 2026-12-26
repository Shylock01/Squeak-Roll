// kit.js: tools for building worlds out of solid objects.
//   MC.at        placement matrix
//   MC.Buf       fast growing vertex buffer
//   MC.Collider  what the wheel can roll on and bump into (triangles in a grid)
//   MC.Builder   collects geometry into chunks for drawing and, if asked, for collision
// Scale: 1 unit = 1 inch. The mouse is about 1.3 tall and his wheel 1.7 across.
(function () {
  const MC = globalThis.MC, { M } = MC;

  // place something: position, turn about Y, scale, then optional tilts (about its own X and Z)
  MC.at = (x, y, z, ry = 0, s = 1, rx = 0, rz = 0) => { let m = M.mul2(M.t(x, y, z), M.ry(ry)); if (rx) m = M.mul2(m, M.rx(rx)); if (rz) m = M.mul2(m, M.rz(rz)); return s === 1 ? m : M.mul2(m, M.s(s)); };

  // ---------- vertex buffer with the same fields as a geometry: p, n, c ----------
  class Buf {
    constructor(v = 3000) { this.k = 0; this._p = new Float32Array(v * 3); this._n = new Float32Array(v * 3); this._c = new Float32Array(v * 4); }
    get p() { return this._p.subarray(0, this.k * 3); } get n() { return this._n.subarray(0, this.k * 3); } get c() { return this._c.subarray(0, this.k * 4); }
    room(v) {
      const need = this.k + v, cap = this._p.length / 3; if (need <= cap) return; const to = Math.max(need, cap * 2);
      for (const [f, w] of [['_p', 3], ['_n', 3], ['_c', 4]]) { const a = new Float32Array(to * w); a.set(this[f].subarray(0, this.k * w)); this[f] = a; }
    }
    // copy a geometry in, moved by matrix m (or null)
    add(g, m) {
      const N = g.p.length / 3; this.room(N); let o = this.k * 3; const P = this._p, Q = this._n, p = g.p, n = g.n;
      if (!m) { P.set(p, o); Q.set(n, o); } else {
        const q = M.normal(m);
        for (let i = 0; i < N * 3; i += 3, o += 3) {
          const x = p[i], y = p[i + 1], z = p[i + 2], a = n[i], b = n[i + 1], c = n[i + 2];
          P[o] = m[0] * x + m[4] * y + m[8] * z + m[12]; P[o + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]; P[o + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
          const u = q[0] * a + q[3] * b + q[6] * c, v = q[1] * a + q[4] * b + q[7] * c, w = q[2] * a + q[5] * b + q[8] * c, l = 1 / (Math.sqrt(u * u + v * v + w * w) || 1); Q[o] = u * l; Q[o + 1] = v * l; Q[o + 2] = w * l;
        }
      }
      this._c.set(g.c, this.k * 4); this.k += N; return this;
    }
  }
  MC.Buf = Buf;

  // ---------- collision ----------
  // Every triangle works from both sides. Surfaces flatter than about 75 degrees count as ground.
  class Collider {
    constructor(cell = 3) { this.cell = cell; this.n = 0; this.t = new Float32Array(9 * 4096); this.kind = []; this.map = new Map(); this.stamp = 0; this.off = null; }
    // kind: 'default' | 'bounce' | 'boost' (or { type, ... }): handed back by ground()
    add(g, m, kind = 'default') {
      const p = g.p, N = p.length / 9; if ((this.n + N) * 9 > this.t.length) { const a = new Float32Array(Math.max((this.n + N) * 9, this.t.length * 2)); a.set(this.t.subarray(0, this.n * 9)); this.t = a; }
      let o = this.n * 9; for (let i = 0; i < N * 9; i += 3, o += 3) { const x = p[i], y = p[i + 1], z = p[i + 2]; if (m) { this.t[o] = m[0] * x + m[4] * y + m[8] * z + m[12]; this.t[o + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]; this.t[o + 2] = m[2] * x + m[6] * y + m[10] * z + m[14]; } else { this.t[o] = x; this.t[o + 1] = y; this.t[o + 2] = z; } }
      for (let i = 0; i < N; i++) this.kind.push(kind); this.n += N;
    }
    // gates: triangles added with kind { type: 'gate', gate: id } can be switched off (opened) and on again
    open(id, yes = true) { if (!this.off) this.off = new Uint8Array(this.n); for (let i = 0; i < this.n; i++) if (this.kind[i] && this.kind[i].gate === id) this.off[i] = yes ? 1 : 0; }
    build() { return MC.atOnce(this.buildSteps()); }
    *buildSteps() {
      const { t, n, cell } = this; this.nrm = new Float32Array(n * 3); this.seen = new Int32Array(n); this.map.clear(); const lists = new Map();
      for (let i = 0; i < n; i++) {
        if (i % 5000 === 4999) yield;
        const o = i * 9, ax = t[o], ay = t[o + 1], az = t[o + 2], ux = t[o + 3] - ax, uy = t[o + 4] - ay, uz = t[o + 5] - az, vx = t[o + 6] - ax, vy = t[o + 7] - ay, vz = t[o + 8] - az;
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz); if (l < 1e-9) continue;
        this.nrm[i * 3] = nx / l; this.nrm[i * 3 + 1] = ny / l; this.nrm[i * 3 + 2] = nz / l;
        const x0 = Math.floor(Math.min(ax, t[o + 3], t[o + 6]) / cell), x1 = Math.floor(Math.max(ax, t[o + 3], t[o + 6]) / cell), z0 = Math.floor(Math.min(az, t[o + 5], t[o + 8]) / cell), z1 = Math.floor(Math.max(az, t[o + 5], t[o + 8]) / cell);
        for (let a = x0; a <= x1; a++) for (let b = z0; b <= z1; b++) {
          if ((x1 - x0) * (z1 - z0) > 3 && !this._touch(i, a, b)) continue; // big triangles: only the cells they really cross
          const k = a * 65536 + b; let q = lists.get(k); if (!q) lists.set(k, (q = [])); q.push(i);
        }
      }
      yield; for (const [k, q] of lists) this.map.set(k, Int32Array.from(q)); return this;
    }
    _touch(i, a, b) { // does triangle i overlap grid cell a,b seen from above? (separating axes)
      const { t, cell } = this, o = i * 9, cx = (a + 0.5) * cell, cz = (b + 0.5) * cell, h = cell / 2 + 0.001, X = [t[o] - cx, t[o + 3] - cx, t[o + 6] - cx], Z = [t[o + 2] - cz, t[o + 5] - cz, t[o + 8] - cz];
      for (let e = 0; e < 3; e++) { const f = (e + 1) % 3, nx = Z[f] - Z[e], nz = X[e] - X[f], r = h * (Math.abs(nx) + Math.abs(nz)); let lo = 1e9, hi = -1e9; for (let q = 0; q < 3; q++) { const d = X[q] * nx + Z[q] * nz; if (d < lo) lo = d; if (d > hi) hi = d; } if (lo > r || hi < -r) return false; }
      return true;
    }
    // Highest ground at x,z that is not above top (and not below top - depth).
    // Returns { y, nx, ny, nz (pointing up), kind, tri } in a shared object: copy what you keep. null if there is none.
    ground(x, z, top, depth = 1e9) {
      const q = this.map.get(Math.floor(x / this.cell) * 65536 + Math.floor(z / this.cell)); if (!q) return null; const { t, nrm, off } = this; let best = -1, by = top - depth;
      for (let j = 0; j < q.length; j++) {
        const i = q[j]; if (off && off[i]) continue; const ny = nrm[i * 3 + 1]; if (ny < 0.26 && ny > -0.26) continue; const o = i * 9, ax = t[o], az = t[o + 2];
        const ux = t[o + 3] - ax, uz = t[o + 5] - az, vx = t[o + 6] - ax, vz = t[o + 8] - az, px = x - ax, pz = z - az, d = ux * vz - vx * uz; if (d < 1e-9 && d > -1e-9) continue;
        const u = (px * vz - vx * pz) / d, v = (ux * pz - px * uz) / d; if (u < -1e-4 || v < -1e-4 || u + v > 1.0002) continue;
        const y = t[o + 1] + u * (t[o + 4] - t[o + 1]) + v * (t[o + 7] - t[o + 1]); if (y <= top && y > by) { by = y; best = i; }
      }
      if (best < 0) return null; const s = nrm[best * 3 + 1] < 0 ? -1 : 1, r = this._g || (this._g = {}); r.y = by; r.nx = nrm[best * 3] * s; r.ny = nrm[best * 3 + 1] * s; r.nz = nrm[best * 3 + 2] * s; r.kind = this.kind[best]; r.tri = best; return r;
    }
    // height of the lowest surface above y at x,z (Infinity if the sky is clear)
    ceiling(x, z, y) {
      const q = this.map.get(Math.floor(x / this.cell) * 65536 + Math.floor(z / this.cell)); let best = Infinity; if (!q) return best; const { t, nrm, off } = this;
      for (let j = 0; j < q.length; j++) {
        const i = q[j]; if (off && off[i]) continue; const ny = nrm[i * 3 + 1]; if (ny < 0.05 && ny > -0.05) continue; const o = i * 9, ax = t[o], az = t[o + 2], ux = t[o + 3] - ax, uz = t[o + 5] - az, vx = t[o + 6] - ax, vz = t[o + 8] - az, px = x - ax, pz = z - az, d = ux * vz - vx * uz; if (d < 1e-9 && d > -1e-9) continue;
        const u = (px * vz - vx * pz) / d, v = (ux * pz - px * uz) / d; if (u < -1e-4 || v < -1e-4 || u + v > 1.0002) continue; const h = t[o + 1] + u * (t[o + 4] - t[o + 1]) + v * (t[o + 7] - t[o + 1]); if (h > y && h < best) best = h;
      }
      return best;
    }
    // Everything closer than r to a point: calls hit(dx, dy, dz, dist, ny) with the direction from the surface to the point (unit),
    // the distance, and how level that surface is (|normal.y|). Use it to push a ball out of walls.
    near(x, y, z, r, hit) {
      const { t, nrm, cell, seen, off } = this, st = ++this.stamp;
      for (let a = Math.floor((x - r) / cell); a <= Math.floor((x + r) / cell); a++) for (let b = Math.floor((z - r) / cell); b <= Math.floor((z + r) / cell); b++) {
        const q = this.map.get(a * 65536 + b); if (!q) continue;
        for (let j = 0; j < q.length; j++) {
          const i = q[j]; if (seen[i] === st || (off && off[i])) continue; seen[i] = st; const o = i * 9, pd = (x - t[o]) * nrm[i * 3] + (y - t[o + 1]) * nrm[i * 3 + 1] + (z - t[o + 2]) * nrm[i * 3 + 2]; if (pd > r || pd < -r) continue;
          closest(t, o, x, y, z); const dx = x - CP[0], dy = y - CP[1], dz = z - CP[2], d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d < r && d > 1e-6) hit(dx / d, dy / d, dz / d, d, Math.abs(nrm[i * 3 + 1]), i);
        }
      }
    }
    // First hit along a ray (d must be unit length): distance, or Infinity
    ray(ox, oy, oz, dx, dy, dz, len) {
      const { t, cell, seen, off } = this, st = ++this.stamp; let best = Infinity; const steps = Math.max(1, Math.ceil((len * Math.hypot(dx, dz)) / (cell * 0.5)));
      for (let s = 0; s <= steps; s++) {
        const f = (s / steps) * len; if (f - cell > best) break; const ca = Math.floor((ox + dx * f) / cell), cb = Math.floor((oz + dz * f) / cell);
        for (let a = ca - 1; a <= ca + 1; a++) for (let b = cb - 1; b <= cb + 1; b++) {
          const q = this.map.get(a * 65536 + b); if (!q) continue;
          for (let j = 0; j < q.length; j++) {
            const i = q[j]; if (seen[i] === st || (off && off[i])) continue; seen[i] = st; const o = i * 9, ex = t[o + 3] - t[o], ey = t[o + 4] - t[o + 1], ez = t[o + 5] - t[o + 2], fx = t[o + 6] - t[o], fy = t[o + 7] - t[o + 1], fz = t[o + 8] - t[o + 2];
            const hx = dy * fz - dz * fy, hy = dz * fx - dx * fz, hz = dx * fy - dy * fx, A = ex * hx + ey * hy + ez * hz; if (A > -1e-9 && A < 1e-9) continue; const g = 1 / A, sx = ox - t[o], sy = oy - t[o + 1], sz = oz - t[o + 2], u = g * (sx * hx + sy * hy + sz * hz); if (u < 0 || u > 1) continue;
            const qx = sy * ez - sz * ey, qy = sz * ex - sx * ez, qz = sx * ey - sy * ex, v = g * (dx * qx + dy * qy + dz * qz); if (v < 0 || u + v > 1) continue; const w = g * (fx * qx + fy * qy + fz * qz); if (w > 1e-4 && w < best) best = w;
          }
        }
      }
      return best <= len ? best : Infinity;
    }
  }
  const CP = [0, 0, 0];
  function closest(t, o, x, y, z) { // nearest point on triangle to x,y,z (Ericson)
    const ax = t[o], ay = t[o + 1], az = t[o + 2], bx = t[o + 3], by = t[o + 4], bz = t[o + 5], cx = t[o + 6], cy = t[o + 7], cz = t[o + 8];
    const abx = bx - ax, aby = by - ay, abz = bz - az, acx = cx - ax, acy = cy - ay, acz = cz - az, set = (p, q, r) => { CP[0] = p; CP[1] = q; CP[2] = r; };
    const d1 = abx * (x - ax) + aby * (y - ay) + abz * (z - az), d2 = acx * (x - ax) + acy * (y - ay) + acz * (z - az); if (d1 <= 0 && d2 <= 0) return set(ax, ay, az);
    const d3 = abx * (x - bx) + aby * (y - by) + abz * (z - bz), d4 = acx * (x - bx) + acy * (y - by) + acz * (z - bz); if (d3 >= 0 && d4 <= d3) return set(bx, by, bz);
    const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); return set(ax + abx * v, ay + aby * v, az + abz * v); }
    const d5 = abx * (x - cx) + aby * (y - cy) + abz * (z - cz), d6 = acx * (x - cx) + acy * (y - cy) + acz * (z - cz); if (d6 >= 0 && d5 <= d6) return set(cx, cy, cz);
    const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); return set(ax + acx * w, ay + acy * w, az + acz * w); }
    const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / (d4 - d3 + (d5 - d6)); return set(bx + (cx - bx) * w, by + (cy - by) * w, bz + (cz - bz) * w); }
    const q = 1 / (va + vb + vc), v = vb * q, w = vc * q; set(ax + abx * v + acx * w, ay + aby * v + acy * w, az + abz * v + acz * w);
  }
  MC.Collider = Collider;

  // Light and shade painted into the thing itself, as in the big console games: bright, warm tops melting into deeper, cooler bottoms.
  // Costs nothing while playing. Skips what glows and what lies flat.
  MC.tint = function (g, m) {
    const p = g.p, n = g.n, c = g.c, N = p.length / 3, k0 = m ? m[1] : 0, k1 = m ? m[5] : 1, k2 = m ? m[9] : 0, l = Math.hypot(k0, k1, k2) || 1; let lo = 1e9, hi = -1e9; const Y = new Float32Array(N);
    for (let i = 0; i < N; i++) { const y = (Y[i] = k0 * p[i * 3] + k1 * p[i * 3 + 1] + k2 * p[i * 3 + 2]); if (y < lo) lo = y; if (y > hi) hi = y; } const H = hi - lo; if (H < 0.35) return g; const s = Math.min(1, 0.35 + H / 6), C = Float32Array.from(c);
    for (let i = 0; i < N; i++) { const j = i * 4; if (C[j + 3] > 0) continue; const t = Math.max(0, Math.min(1, (Y[i] - lo) / H)), ny = (k0 * n[i * 3] + k1 * n[i * 3 + 1] + k2 * n[i * 3 + 2]) / l, b = Math.min(1, Math.pow(1 - t, 1.5) * s * (ny > 0.6 ? 0.35 : 1) + (ny < -0.35 ? 0.35 : 0)), u = t * t * s * 0.12 + (ny > 0.6 ? 0.05 : 0); let r = C[j], a = C[j + 1], d = C[j + 2]; r += (1 - r) * u; a += (1 - a) * u * 0.92; d += (1 - d) * u * 0.7; const w = Math.max(0, Math.min(1, ((r - d) / (Math.max(r, a, d) + 0.02)) * 1.5)); C[j] = r * (1 - (0.37 - 0.23 * w) * b); C[j + 1] = a * (1 - (0.25 + 0.09 * w) * b); C[j + 2] = d * (1 - (0.13 + 0.23 * w) * b); }
    return { p, n, c: C };
  };

  // ---------- world builder ----------
  // Finishes, so that a whole room draws in a few calls: each chunk of floor space holds one mesh per finish.
  const FINISH = (MC.FINISH = {
    matte: { gloss: 0.05, shine: 12, rim: 0.18, mat: 8 }, // paper, cloth, card, wood
    gloss: { gloss: 0.5, shine: 45, rim: 0.3, mat: 1 }, // plastic, paint, glazed china
    metal: { gloss: 0.75, shine: 50, rim: 0.45, mat: 9, metal: 0.9 },
    glass: { gloss: 0.9, shine: 90, rim: 0.9, alpha: 0.3, cast: false, noShadow: true },
  });
  // A prop is { matte?, gloss?, metal?, glass?, col?, kind? }: geometries by finish. col is a simpler shape for collision;
  // left out, the matte, gloss and metal parts are used as they are; col: null means he passes through it.
  class Builder {
    constructor({ chunk = 48, collider = null, bake = true } = {}) { this.bake = bake; this.k = 0; this.chunk = chunk; this.collider = collider; this.bufs = new Map(); this.tris = 0; }
    // o: { solid: false to skip collision, kind, cast: false for things that need no shadow, group: a name to keep it in a mesh of its own }
    add(finish, g, m = null, o = {}) {
      if (!g || !g.p.length) return this; const g0 = g; if (MC.recolor && o.pal !== false && o.mat !== 'TOYSHINE') g = MC.recolor(g); if (this.bake && finish !== 'glass' && o.bake !== false) g = MC.tint(g, m); let x = 0, y = 0, z = 0; const n = g.p.length / 3, step = Math.max(1, Math.floor(n / 24)); let c = 0; for (let i = 0; i < n; i += step) { x += g.p[i * 3]; y += g.p[i * 3 + 1]; z += g.p[i * 3 + 2]; c++; } let q = [x / c, y / c, z / c]; if (m) q = M.pt(m, q[0], q[1], q[2]);
      const s = this.chunk, key = `${finish}|${o.cast === false ? 0 : 1}|${o.group || `${Math.floor(q[0] / s)},${Math.floor(q[1] / s)},${Math.floor(q[2] / s)}`}`; let b = this.bufs.get(key); if (!b) this.bufs.set(key, (b = new Buf())); { // no two pieces share a plane: each is drawn a hair (up to 0.025) away from its place, or they would flicker through each other
        const k = o.nudge ?? ++this.k, e = 0.0031, dx = ((k * 5) % 9 - 4) * e, dy = ((k * 7) % 9) * e, dz = ((k * 2) % 9 - 4) * e; if (m) { const q = Float32Array.from(m); q[12] += dx; q[13] += dy; q[14] += dz; b.add(g, q); } else b.add(g, M.t(dx, dy, dz)); } this.tris += n / 3;
      if (this.collider && o.solid !== false && finish !== 'glass') this.collider.add(g0, m, o.kind); return this;
    }
    prop(p, m = null, o = {}) {
      const plain = p.col === undefined; o = { ...o, nudge: ++this.k }; /* all parts of a thing move together, or its painted faces would sink into it */ for (const f in FINISH) if (p[f]) this.add(f, p[f], m, { ...o, solid: plain && o.solid !== false && !p.free, kind: o.kind || p.kind });
      if (p.col && this.collider && o.solid !== false) this.collider.add(p.col, m, o.kind || p.kind); return this;
    }
    // invisible collision only
    wall(g, m = null, kind) { if (this.collider) this.collider.add(g, m, kind); return this; }
    // upload everything: { draw(R), free(R), tris, calls }
    finish(R) { return MC.atOnce(this.steps(R, (g) => R.mesh(g))); }
    *steps(R, up) {
      const list = []; for (const [k, b] of this.bufs) { yield; const [f, cast, grp] = k.split('|'); const mesh = up(b); if (cast === '1' && f !== 'glass' && R.stay) R.stay(mesh); list.push({ mesh, opts: cast === '1' ? FINISH[f] : { ...FINISH[f], cast: false }, name: grp }); } this.bufs.clear(); const tris = this.tris;
      return { list, tris, calls: list.length, draw(r, skip) { for (const q of list) { const s = skip ? skip(q) : false; if (s === true) continue; if (s) r.fade = s; r.draw(q.mesh, null, q.opts); if (s) r.fade = 1; } }, free(r) { for (const q of list) r.free(q.mesh); } };
    }
  }
  MC.Builder = Builder;
  // run something that works in steps (function*) from start to end at once
  MC.atOnce = (it) => { for (;;) { const r = it.next(); if (r.done) return r.value; } };
})();
