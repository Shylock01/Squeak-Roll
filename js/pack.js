// pack.js: gets a shape ready for the graphics chip. The picture stays the same, the work gets much smaller:
//   - corners that are the same are stored once and shared (index list), in 20 bytes instead of 28
//   - curved shapes are rounded off (as MC.refine did), in three grades: all of it, and two lighter ones for further away that leave out
//     every edge whose curve would be less than a pixel there
//   - big shapes are cut into small neighbourhoods ("leaves"), so that only what is really in the picture gets drawn
// pack() needs nothing from outside: the same function also runs in a worker, away from the picture (MC.packer).
(function () {
  const MC = (globalThis.MC = globalThis.MC || {});

  // g: { p, n, c } triangle soup. round: round off curved shapes. Result: see the end.
  function pack(g, round) {
    const GRADE = [0, 0.02, 0.07], LEAF = 900, minLen = 0.22, turn = 0.982, N = g.p.length / 3, TN = (N / 3) | 0, P0 = g.p instanceof Float32Array ? g.p : Float32Array.from(g.p), n = g.n, c = g.c, bitsOf = (m) => { let b = 10; while (1 << b < m) b++; return b; };
    const PB = new Int32Array(P0.buffer, P0.byteOffset, N * 3), i10 = (v) => Math.max(-511, Math.min(511, Math.round(v * 511))) & 1023, nrm = (x, y, z) => i10(x) | (i10(y) << 10) | (i10(z) << 20);
    const u8 = (v) => (v <= 0 ? 0 : v >= 1 ? 255 : Math.round(v * 255)), enc = (v) => (v < 0 ? Math.min(127, Math.round(-v)) : 128 + Math.round(Math.min(1, v) * 127)), rgba = (r, a, b, w) => (u8(r) | (u8(a) << 8) | (u8(b) << 16) | (enc(w) << 24)) | 0;
    // ---- corners that are the same become one ----
    let bits = bitsOf(N * 1.6), mask = (1 << bits) - 1, head = new Int32Array(1 << bits).fill(-1); const uid = new Int32Array(N), first = new Int32Array(N), UN = new Int32Array(N), UC = new Int32Array(N); let U = 0;
    for (let i = 0; i < N; i++) {
      const j = i * 3, x = PB[j], y = PB[j + 1], z = PB[j + 2], q = nrm(n[j], n[j + 1], n[j + 2]), w = rgba(c[i * 4], c[i * 4 + 1], c[i * 4 + 2], c[i * 4 + 3]);
      let h = Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791) ^ Math.imul(q, 2654435761) ^ Math.imul(w, 40503); h ^= h >>> 15; h &= mask;
      for (;;) { const k = head[h]; if (k < 0) { head[h] = U; uid[i] = U; first[U] = i; UN[U] = q; UC[U++] = w; break; } const f = first[k] * 3; if (PB[f] === x && PB[f + 1] === y && PB[f + 2] === z && UN[k] === q && UC[k] === w) { uid[i] = k; break; } h = (h + 1) & mask; }
    }
    // the final corners: first the shared ones, then the new ones on the curves
    let cap = U + 64, V = U, X = new Float32Array(cap * 3), Q = new Int32Array(cap), C = new Int32Array(cap); for (let k = 0; k < U; k++) { const f = first[k] * 3; X[k * 3] = P0[f]; X[k * 3 + 1] = P0[f + 1]; X[k * 3 + 2] = P0[f + 2]; Q[k] = UN[k]; C[k] = UC[k]; }
    // ---- rounding: edges that bend get a middle that sits on the curve ----
    let mid = null, bulge = null, E = 0; // mid[corner] = the new corner on the edge from this corner to the next one, or -1; bulge[corner]: how far it stands out
    if (round && N >= 9 && N <= 1.6e6) {
      const vid = new Int32Array(U), qx = new Int32Array(U), qy = new Int32Array(U), qz = new Int32Array(U); head.fill(-1);
      for (let i = 0; i < U; i++) { const x = (qx[i] = Math.round(X[i * 3] * 400)), y = (qy[i] = Math.round(X[i * 3 + 1] * 400)), z = (qz[i] = Math.round(X[i * 3 + 2] * 400)); let h = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) & mask; for (;;) { const j = head[h]; if (j < 0) { head[h] = i; vid[i] = i; break; } if (qx[j] === x && qy[j] === y && qz[j] === z) { vid[i] = j; break; } h = (h + 1) & mask; } }
      head.fill(-1); const eA = new Int32Array(N), eB = new Int32Array(N), cnt = new Uint16Array(N), sx = new Float32Array(N * 3), min2 = minLen * minLen, find = (a, b, make) => { if (a > b) { const t = a; a = b; b = t; } let h = (Math.imul(a, 92837111) ^ Math.imul(b, 689287499)); h = (h ^ (h >>> 13)) & mask; for (;;) { const j = head[h]; if (j < 0) { if (!make) return -1; head[h] = E; eA[E] = a; eB[E] = b; return E++; } if (eA[j] === a && eB[j] === b) return j; h = (h + 1) & mask; } };
      for (let t = 0; t < TN; t++) for (let k = 0; k < 3; k++) {
        const ia = t * 3 + k, ib = t * 3 + ((k + 1) % 3), a = ia * 3, b = ib * 3, d = n[a] * n[b] + n[a + 1] * n[b + 1] + n[a + 2] * n[b + 2]; if (d > turn || d < -0.05) continue;
        const dx = P0[b] - P0[a], dy = P0[b + 1] - P0[a + 1], dz = P0[b + 2] - P0[a + 2]; if (dx * dx + dy * dy + dz * dz < min2) continue; const e = find(vid[uid[ia]], vid[uid[ib]], true) * 3;
        const da = (dx * n[a] + dy * n[a + 1] + dz * n[a + 2]) * 0.5, db = -(dx * n[b] + dy * n[b + 1] + dz * n[b + 2]) * 0.5, q = 0.36; // distance of the middle from the plane of each end
        sx[e] += P0[a] + dx / 2 - (da * n[a] + db * n[b]) * q; sx[e + 1] += P0[a + 1] + dy / 2 - (da * n[a + 1] + db * n[b + 1]) * q; sx[e + 2] += P0[a + 2] + dz / 2 - (da * n[a + 2] + db * n[b + 2]) * q; cnt[e / 3]++;
      }
      if (E) {
        mid = new Int32Array(N).fill(-1); bulge = new Float32Array(N); const mh = new Int32Array(1 << bits).fill(-1), mA = [], mB = [];
        for (let t = 0; t < TN; t++) for (let k = 0; k < 3; k++) {
          const ia = t * 3 + k, ib = t * 3 + ((k + 1) % 3), ua = uid[ia], ub = uid[ib]; if (vid[ua] === vid[ub]) continue; const e = find(vid[ua], vid[ub], false); if (e < 0) continue; const a = Math.min(ua, ub), b = Math.max(ua, ub);
          let h = Math.imul(a, 92837111) ^ Math.imul(b, 689287499); h = (h ^ (h >>> 13)) & mask; let m = -1; for (;;) { const j = mh[h]; if (j < 0) break; if (mA[j] === a && mB[j] === b) { m = j; break; } h = (h + 1) & mask; }
          if (m < 0) {
            m = mA.length; mh[h] = m; mA.push(a); mB.push(b); if (V >= cap) { cap = Math.ceil(cap * 1.7) + 64; const x = new Float32Array(cap * 3), q = new Int32Array(cap), w = new Int32Array(cap); x.set(X); q.set(Q); w.set(C); X = x; Q = q; C = w; }
            const i = ia * 3, j = ib * 3; let x = n[i] + n[j], y = n[i + 1] + n[j + 1], z = n[i + 2] + n[j + 2]; const l = Math.hypot(x, y, z) || 1, r = 1 / cnt[e], u = c[ia * 4 + 3], v = c[ib * 4 + 3];
            X[V * 3] = sx[e * 3] * r; X[V * 3 + 1] = sx[e * 3 + 1] * r; X[V * 3 + 2] = sx[e * 3 + 2] * r; Q[V] = nrm(x / l, y / l, z / l); C[V++] = rgba((c[ia * 4] + c[ib * 4]) / 2, (c[ia * 4 + 1] + c[ib * 4 + 1]) / 2, (c[ia * 4 + 2] + c[ib * 4 + 2]) / 2, u === v || u < 0 || v < 0 ? u : (u + v) / 2);
          }
          mid[ia] = U + m; const w = (U + m) * 3, a3 = ia * 3, b3 = ib * 3, d = Math.hypot(X[w] - (P0[a3] + P0[b3]) / 2, X[w + 1] - (P0[a3 + 1] + P0[b3 + 1]) / 2, X[w + 2] - (P0[a3 + 2] + P0[b3 + 2]) / 2); bulge[ia] = d;
        }
      }
    }
    // ---- neighbourhoods: halve the longest side until a piece is small enough ----
    const ord = new Int32Array(TN), cut = []; for (let t = 0; t < TN; t++) ord[t] = t;
    if (TN <= LEAF * 1.5) cut.push([0, TN]); else {
      const cen = [0, 1, 2].map((k) => { const a = new Float32Array(TN); for (let t = 0; t < TN; t++) { const j = t * 9 + k; a[t] = P0[j] + P0[j + 3] + P0[j + 6]; } return a; }), todo = [[0, TN]];
      while (todo.length) {
        const [a, b] = todo.pop(); if (b - a <= LEAF) { cut.push([a, b]); continue; } let best = 0, wide = -1; for (let k = 0; k < 3; k++) { const K = cen[k]; let lo = 1e9, hi = -1e9; for (let i = a; i < b; i++) { const v = K[ord[i]]; if (v < lo) lo = v; if (v > hi) hi = v; } if (hi - lo > wide) { wide = hi - lo; best = k; } }
        const K = cen[best], m = (a + b) >> 1; let l = a, r = b - 1; while (l < r) { const pv = K[ord[(l + r) >> 1]]; let i = l, j = r; while (i <= j) { while (K[ord[i]] < pv) i++; while (K[ord[j]] > pv) j--; if (i <= j) { const t = ord[i]; ord[i] = ord[j]; ord[j] = t; i++; j--; } } if (m <= j) r = j; else if (m >= i) l = i; else break; }
        todo.push([m, b], [a, m]);
      }
      for (const [a, b] of cut) ord.subarray(a, b).sort(); // back to the order it was drawn in: neighbours share corners
    }
    // ---- index lists: for every leaf its three grades (at and num: leaf * 3 + grade); a grade that changes nothing points to the one before ----
    const LN = cut.length, at = new Int32Array(LN * 3), num = new Int32Array(LN * 3), box = new Float32Array(LN * 6); let total = 0, n0 = 0;
    cut.forEach(([a, b], l) => { const e = [0, 0, 0]; if (mid) for (let i = a; i < b; i++) for (let q = ord[i] * 3, z = q + 3; q < z; q++) if (mid[q] >= 0) { const d = bulge[q]; e[0]++; if (d > GRADE[1]) e[1]++; if (d > GRADE[2]) e[2]++; } for (let k = 0; k < 3; k++) { num[l * 3 + k] = (b - a + e[k]) * 3; if (!k || e[k] !== e[k - 1]) total += num[l * 3 + k]; } n0 += num[l * 3]; });
    const I = V > 65535 ? new Uint32Array(total) : new Uint16Array(total), to = new Int32Array(V).fill(-1); let o = 0, seen = 0; const put = (k) => { let q = to[k]; if (q < 0) q = to[k] = seen++; I[o++] = q; }, T3 = (x, y, z) => { put(x); put(y); put(z); };
    for (let k = 0; k < 3; k++) for (let l = 0; l < LN; l++) {
      if (k && num[l * 3 + k] === num[l * 3 + k - 1]) { at[l * 3 + k] = at[l * 3 + k - 1]; continue; } at[l * 3 + k] = o; const G = GRADE[k];
      let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9; const see = (k) => { const x = X[k * 3], y = X[k * 3 + 1], z = X[k * 3 + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; };
      for (let i = cut[l][0]; i < cut[l][1]; i++) {
        const t = ord[i] * 3, a = uid[t], b = uid[t + 1], d = uid[t + 2], ab = mid && (!k || bulge[t] > G) ? mid[t] : -1, bd = mid && (!k || bulge[t + 1] > G) ? mid[t + 1] : -1, da = mid && (!k || bulge[t + 2] > G) ? mid[t + 2] : -1, m = (ab >= 0 ? 1 : 0) | (bd >= 0 ? 2 : 0) | (da >= 0 ? 4 : 0); if (!k) { see(a); see(b); see(d); if (m & 1) see(ab); if (m & 2) see(bd); if (m & 4) see(da); }
        if (m === 0) T3(a, b, d); else if (m === 7) { T3(a, ab, da); T3(ab, b, bd); T3(da, bd, d); T3(ab, bd, da); } else if (m === 1) { T3(a, ab, d); T3(ab, b, d); } else if (m === 2) { T3(b, bd, a); T3(bd, d, a); } else if (m === 4) { T3(d, da, b); T3(da, a, b); } else if (m === 3) { T3(ab, b, bd); T3(a, ab, bd); T3(a, bd, d); } else if (m === 6) { T3(bd, d, da); T3(b, bd, da); T3(b, da, a); } else { T3(da, a, ab); T3(d, da, ab); T3(d, ab, b); }
      }
      if (!k) box.set([x0, y0, z0, x1, y1, z1], l * 6);
    }
    const VP = new Float32Array(seen * 3), VA = new Int32Array(seen * 2); for (let k = 0; k < V; k++) { const q = to[k]; if (q < 0) continue; VP[q * 3] = X[k * 3]; VP[q * 3 + 1] = X[k * 3 + 1]; VP[q * 3 + 2] = X[k * 3 + 2]; VA[q * 2] = Q[k]; VA[q * 2 + 1] = C[k]; }
    // pos: x y z; att: direction (10 bits each) and colour; idx; n: corners at the best grade; per leaf: where its grades are, and its box
    return { pos: VP, att: VA, idx: I, n: n0, at, num, box };
  }
  MC.pack = pack; MC.GRADE = [0, 0.02, 0.07]; // how much is left out at each grade, in inches (the same numbers as in pack)

  // ---------- the same in a worker ----------
  // packer.ask(g, round, done): done(result) comes later. null when workers are not to be had
  MC.packer = (() => {
    let w = null, dead = false, id = 0; const wait = new Map();
    return { ask(g, round, done) {
      if (dead || typeof Worker === 'undefined') return false;
      try {
        if (!w) { const url = URL.createObjectURL(new Blob([`const pack=${pack.toString()};onmessage=(e)=>{const{id,g,round}=e.data,r=pack(g,round);postMessage({id,r},[r.pos.buffer,r.att.buffer,r.idx.buffer]);};`], { type: 'text/javascript' })); w = new Worker(url); w.onmessage = (e) => { const f = wait.get(e.data.id); wait.delete(e.data.id); f?.(e.data.r); }; w.onerror = () => { dead = true; for (const f of wait.values()) f(null); wait.clear(); }; }
        const s = { p: Float32Array.from(g.p), n: Float32Array.from(g.n), c: Float32Array.from(g.c) }; wait.set(++id, done); w.postMessage({ id, g: s, round }, [s.p.buffer, s.n.buffer, s.c.buffer]); return true;
      } catch { dead = true; return false; }
    } };
  })();
})();
