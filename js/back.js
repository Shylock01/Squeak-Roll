// back.js: what stands behind Rolliko on the main menu and the customize screen: a wide picture of the room (js/back/<id>.js, made by tools/backdrop.js)
// on a surface bent to the shape of that room. The floor under him is really flat, so he stands on it, and his shadow falls on it.
// Rolliko himself is not in the picture. No room has to be built for the menu, and changing rooms only changes the picture.
(function () {
  const MC = (globalThis.MC = globalThis.MC || {});
  MC.createBacks = function (R) {
    const gl = R.gl, all = new Map(), KEEP = 3; let turn = 0;
    // the file of a room, fetched when it is first wanted
    const file = (id) => new Promise((ok, no) => { if (MC.BACK?.[id]) return ok(MC.BACK[id]); const e = document.createElement('script'); e.src = 'js/back/' + id + '.js'; e.onload = () => { e.remove(); MC.BACK?.[id] ? ok(MC.BACK[id]) : no(new Error('empty')); }; e.onerror = () => { e.remove(); no(new Error('no picture of ' + id)); }; document.head.append(e); });
    const bytes = (s) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < a.length; i++) a[i] = b.charCodeAt(i); return a; };
    async function fetchIt(e) {
      try {
        const q = await file(e.id), opt = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }, half = R.q === 0 || (navigator.deviceMemory || 8) < 4 ? 2 : 1, w = q.w / half, h = q.h / half, blob = new Blob([bytes(q.img)], { type: 'image/webp' }), whole = await createImageBitmap(blob, half > 1 ? { ...opt, resizeWidth: w, resizeHeight: h, resizeQuality: 'medium' } : opt);
        const S = 8, r = h / S; e.parts = await Promise.all([...Array(S)].map((_, i) => createImageBitmap(whole, 0, i * r, w, r, opt))); whole.close(); if (e.dead) return; Object.assign(e, { q, w, h, r, env: q.env, lamps: q.lamps }); // uploaded strip by strip, see tick()
      } catch (x) { console.warn(x); e.failed = true; }
    }
    // the surface: from where the picture was taken, every point as far away as it was in the room
    function surface(e) {
      const { az, lo, hi, back, up, gx, gy, d } = e.q, D = new Uint16Array(bytes(d).buffer), A = 2.6, C = (e.C = [-Math.sin(A) * back, up, Math.cos(A) * back]), W = gx + 3, H = gy + 3, P = new Float32Array(W * H * 3), I = new Uint16Array((W - 1) * (H - 1) * 6);
      const far = (i, j) => 1.5 / Math.max(1e-3, D[Math.max(0, Math.min(gy, j)) * (gx + 1) + Math.max(0, Math.min(gx, i))] / 65535); let o = 0;
      for (let j = -1; j <= gy + 1; j++) for (let i = -1; i <= gx + 1; i++) { // one more row all round, in case the camera looks past the edge
        const a = A + (i < 0 ? -az - 0.6 : i > gx ? az + 0.6 : -az + (2 * az * i) / gx), v = j < 0 ? -1.35 : j > gy ? 1.1 : lo + ((hi - lo) * j) / gy, s = Math.sin(v), k = Math.cos(v); let l = far(i, j); if (s < 0) { const f = up / -s; if (l > f * 0.94 || j < 0) l = f; } P[o++] = C[0] + Math.sin(a) * k * l; P[o++] = C[1] + s * l; P[o++] = C[2] - Math.cos(a) * k * l;
      }
      o = 0; for (let j = 0; j < H - 1; j++) for (let i = 0; i < W - 1; i++) { const a = j * W + i, b = a + W; I.set([a, a + 1, b + 1, a, b + 1, b], o); o += 6; }
      e.vao = gl.createVertexArray(); gl.bindVertexArray(e.vao); e.bufs = [gl.createBuffer(), gl.createBuffer()]; gl.bindBuffer(gl.ARRAY_BUFFER, e.bufs[0]); gl.bufferData(gl.ARRAY_BUFFER, P, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e.bufs[1]); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW); gl.bindVertexArray(null); e.n = I.length;
    }
    function drop(e) { e.dead = true; e.parts?.forEach((p) => p.close()); if (e.tex) gl.deleteTexture(e.tex); if (e.vao) { gl.deleteVertexArray(e.vao); e.bufs.forEach((b) => gl.deleteBuffer(b)); } all.delete(e.id); }
    const backs = {
      all,
      rest() { for (const e of [...all.values()]) drop(e); }, // during a race nothing of this is needed: the memory is given back
      // ask for the picture of a room; it is there when .ready
      want(id) { let e = all.get(id); if (!e) { e = { id, ready: false }; all.set(id, e); fetchIt(e); } e.used = ++turn; return e; },
      // every frame: one strip of a picture to the graphics chip. use: the ids that must stay
      tick(use) {
        for (const e of all.values()) if (e.parts) {
          if (!e.tex) { e.tex = gl.createTexture(); e.at = 0; gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, e.tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, e.w, e.h); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); surface(e); }
          gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, e.tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, e.at * e.r, gl.RGBA, gl.UNSIGNED_BYTE, e.parts[e.at]); e.parts[e.at].close(); if (++e.at === e.parts.length) { e.parts = null; e.ready = true; } break;
        }
        if (all.size > KEEP) { const old = [...all.values()].filter((e) => !use.includes(e.id)).sort((a, b) => a.used - b.used)[0]; if (old) drop(old); }
      },
      // light of several pictures, one fading in over the other: [{ e, k }], the first one is whole
      light(L) {
        const o = {}, mix = (a, b, k) => (Array.isArray(a) && Array.isArray(b) ? a.map((v, i) => v + ((b[i] ?? 0) - v) * k) : typeof a === 'number' && typeof b === 'number' ? a + (b - a) * k : k < 0.5 ? a : b);
        for (const { e, k } of L) for (const n in e.env) o[n] = o[n] === undefined ? e.env[n] : mix(o[n], e.env[n], k);
        L.forEach(({ e, k }, i) => { let w = i ? k : 1; for (let j = i + 1; j < L.length; j++) w *= 1 - L[j].k; if (w > 0.01) for (const q of e.lamps) R.light(q[0], q[1], q[2], q[3], q[4], q[5] * w); }); return o;
      },
    };
    return backs;
  };
})();
