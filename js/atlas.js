// atlas.js: the race map of a room: a flat drawing (js/drawn-<room>.js) with its ten races as buttons, dotted paths between them and
// the mouse's head showing where he is. Plain HTML and SVG, the 3D engine rests meanwhile. ui.js holds the bars around it.
(function () {
  const MC = (globalThis.MC = globalThis.MC || {}), cl = (v, a, b) => (v < a ? a : v > b ? b : v), sm = (t) => t * t * (3 - 2 * t);
  // cb: { pick(node), look: () => { fur, dark } }
  MC.createAtlas = function (theme, has, cb) {
    const D = MC.DRAWN[theme.id], I = MC.ink, L = MC.levelsOf(theme.id), el = (c, h) => { const e = document.createElement('div'); e.className = c; if (h) e.innerHTML = h; return e; };
    const nodes = L.map((m, i) => { const [x, y] = D.nodes[(m.n || i + 1) - 1]; return { i, m, x, y, side: !!m.side }; }), by = (n) => nodes.find((q) => q.m.n === n), links = [];
    for (const q of nodes) { const a = q.side ? by(q.m.after) : by(q.m.n - 1); if (a) links.push({ a, b: q }); }
    const need = (q) => { const l = links.find((e) => e.b === q); return l ? l.a : null; }, open = (q) => { const n = need(q); return !n || has(n.m.id); };
    for (const l of links) { const { a, b } = l, d = Math.hypot(b.x - a.x, b.y - a.y), bow = (D.bends || {})[`${a.m.n}-${b.m.n}`] || 0, cx = (a.x + b.x) / 2 - ((b.y - a.y) / d) * bow * 2, cy = (a.y + b.y) / 2 + ((b.x - a.x) / d) * bow * 2; l.len = d; l.at = (t) => [(1 - t) ** 2 * a.x + 2 * t * (1 - t) * cx + t * t * b.x, (1 - t) ** 2 * a.y + 2 * t * (1 - t) * cy + t * t * b.y]; l.dots = []; const P = Array.from({ length: 81 }, (_, i) => l.at(i / 80)); let run = 0; const S = [0]; for (let i = 1; i <= 80; i++) S.push((run += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]))); const from = 52, to = run - 52, n = Math.max(2, Math.round((to - from) / 21)); for (let k = 0; k <= n; k++) { const s = from + ((to - from) * k) / n, i = S.findIndex((v) => v >= s); l.dots.push(P[Math.max(0, i)]); } }

    const root = el('atmap'), sheet = el('atsheet'), pathsEl = el('atpaths'), headEl = el('athere'); root.style.background = D.edge; sheet.append(el('atart', `<svg viewBox="0 0 ${D.w} ${D.h}" aria-hidden="true">${D.art()}</svg>`), pathsEl); root.append(sheet);
    const btns = nodes.map((q) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'atnode'; b.addEventListener('click', (e) => { e.stopPropagation(); if (!e.detail) cb.pick(q); /* keyboard; fingers: see off() */ }); sheet.append(b); return b; }); sheet.append(headEl);
    const face = (q) => { const lit = open(q), done = has(q.m.id), K = q.side ? MC.KEYS[q.m.key] : null, rim = !lit ? '#9d96b0' : K ? K.c : done ? '#2fbf7f' : '#f5402f', cheese = lit ? '#ffd84f' : '#d3cedd', hole = lit ? '#f3b136' : '#bbb4c8'; let s = I.oval(0, 7, 39, 38, I.INK, { w: 0 }) + I.dot(0, 0, 37, rim) + I.dot(0, 0, 27, cheese, { w: 3.5 }) + I.dot(-14, -11, 5, hole, { w: 0 }) + I.dot(15, 9, 5.5, hole, { w: 0 }) + I.dot(12, -15, 3.5, hole, { w: 0 }) + I.dot(-12, 14, 3.5, hole, { w: 0 });
      s += q.side ? I.star(0, 0, 18, lit ? '#fff' : '#eeeaf4', { w: 4 }) : I.text(0, 12, q.m.n, 34, lit ? '#fff' : '#eeeaf4', { w: 7 });
      if (done && !q.side) s += I.at(27, -26, I.line('M0 8V-26', I.INK, 5) + I.path('M1 -26L23 -19L1 -11Z', '#ff5a5f', { w: 4 })); if (q.side && !done) s += I.at(32, -30, `<g transform="scale(.95)">${I.line('M0 -8V20M0 20H7M0 12H6', I.INK, 12)}${I.dot(0, -12, 9, 'none', { w: 13 })}${I.line('M0 -8V20M0 20H7M0 12H6', lit ? K.c : '#cfc9da', 5)}${I.dot(0, -12, 9, 'none', { w: 5.5, ink: lit ? K.c : '#cfc9da' })}</g>`, 18);
      return `<svg viewBox="-50 -62 112 112" aria-hidden="true">${s}</svg>`; };
    let cur = nodes[0], picked = cur, way = [], pos = [cur.x, cur.y], t0 = 0, clock = 0, zoom = 1, W = 0, H = 0, view = null, aim = null, hold = null, glide = [0, 0], fresh = [], tilt = 0;

    function paint() { // colours and states; called when something changed
      pathsEl.innerHTML = `<svg viewBox="0 0 ${D.w} ${D.h}" aria-hidden="true">${links.map((l) => { const f = fresh.find((q) => q.l === l), on = open(l.b) && !f, c = l.b.side ? MC.KEYS[l.b.m.key].c : '#fffdf4'; return l.dots.map(([x, y], i) => `<g class="d" data-l="${links.indexOf(l)}" data-i="${i}">` + I.dot(x, y, 6.5, on ? c : '#c9b9b4', { w: 4, ...(on ? {} : { ink: '#8b6b78' }) }) + '</g>').join(''); }).join('')}</svg>`;
      nodes.forEach((q, i) => { const f = fresh.some((e) => e.q === q), b = btns[i]; b.innerHTML = face(q); b.classList.toggle('sel', q === picked); b.classList.toggle('open', open(q) && !has(q.m.id)); b.classList.toggle('wait', f); b.setAttribute('aria-label', `${q.m.name}${open(q) ? (has(q.m.id) ? ', done' : '') : ', locked'}`); });
      const k = cb.look(); headEl.innerHTML = I.head(k.fur, k.dark); size(true);
    }
    // the drawing always covers the screen; insets are what the bars at the top and bottom hide
    function size(force) { const w = root.clientWidth, h = root.clientHeight; if (!w || (!force && w === W && h === H)) return; W = w; H = h; zoom = Math.min(1.7, Math.max(W / D.w, H / D.h, 0.82)); sheet.style.width = D.w * zoom + 'px'; sheet.style.height = D.h * zoom + 'px'; sheet.style.setProperty('--z', zoom); nodes.forEach((q, i) => { btns[i].style.left = q.x * zoom + 'px'; btns[i].style.top = q.y * zoom + 'px'; }); view = null; }
    const limit = (v) => { const mw = D.w * zoom, mh = D.h * zoom; return [mw <= W ? (W - mw) / 2 : cl(v[0], W - mw, 0), mh <= H ? (H - mh) / 2 : cl(v[1], H - mh, 0)]; };
    const see = (x, y) => { const tall = H > W; return limit([W * (tall ? 0.5 : 0.36) - x * zoom, (tall ? 90 + (H - 250) / 2 : H * 0.58) - y * zoom]); };
    // a finger moves the paper one to one; let go and it glides a little
    root.addEventListener('pointerdown', (e) => { if (hold || (e.button && e.pointerType === 'mouse')) return; hold = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() }; glide = [0, 0]; });
    root.addEventListener('pointermove', (e) => { if (!hold || e.pointerId !== hold.id || !view) return; const dx = e.clientX - hold.x, dy = e.clientY - hold.y, now = performance.now(); if (!hold.on && Math.hypot(dx, dy) < 6) return; hold.x = e.clientX; hold.y = e.clientY; if (!hold.on) { hold.on = true; try { root.setPointerCapture(hold.id); } catch (x) { /* gone already */ } } aim = null; view = limit([view[0] + dx, view[1] + dy]); place(); const s = Math.max(8, now - hold.t) / 1000; hold.t = now; glide = [glide[0] * 0.5 + (dx / s) * 0.5, glide[1] * 0.5 + (dy / s) * 0.5]; });
    const off = (e) => { if (!hold || e.pointerId !== hold.id) return; if (!hold.on && e.type === 'pointerup') { const i = btns.indexOf(e.target.closest('.atnode')); if (i >= 0) cb.pick(nodes[i]); } if (!hold.on || performance.now() - hold.t > 70) glide = [0, 0]; hold = null; }; root.addEventListener('pointerup', off); root.addEventListener('pointercancel', off);
    const place = () => { sheet.style.transform = `translate3d(${view[0].toFixed(1)}px,${view[1].toFixed(1)}px,0)`; };

    function route(to) { const seen = new Map([[cur, null]]), q = [cur]; while (q.length) { const a = q.shift(); if (a === to) break; for (const l of links) { const b = l.a === a ? l.b : l.b === a ? l.a : null; if (b && !seen.has(b) && open(b)) { seen.set(b, { from: a, l }); q.push(b); } } } if (!seen.has(to)) return null; const out = []; for (let n = to; seen.get(n); n = seen.get(n).from) out.unshift({ to: n, l: seen.get(n).l }); return out; }
    return {
      el: root, nodes, get cur() { return cur; }, get busy() { return way.length > 0 || fresh.length > 0; }, open, need, has: (q) => has(q.m.id), paint, get view() { return view; }, get zoom() { return zoom; },
      place(id) { const q = nodes.find((n) => n.m.id === id); if (q) { cur = q; way = []; pos = [q.x, q.y]; aim = null; view = null; glide = [0, 0]; hold = null; } },
      reveal(ids) { fresh = ids.map((id) => { const q = nodes.find((n) => n.m.id === id); return { q, l: links.find((e) => e.b === q), n: 0 }; }).filter((f) => f.q); t0 = -0.35; },
      choose(q) { picked = q; btns.forEach((b, i) => b.classList.toggle('sel', nodes[i] === q)); },
      go(q) { if (fresh.length) return false; if (way.length) { const next = way[0]; cur = next.to; const r = route(q); if (!r) return false; way = [next, ...r]; } else { const r = route(q); if (!r) return false; way = r; } aim = [q.x, q.y]; glide = [0, 0]; return true; },
      seek(q) { aim = [q.x, q.y]; glide = [0, 0]; },
      tick(dt, emit) {
        size(); if (!W) return; clock += dt; if (!view) { view = see(...pos); place(); }
        if (fresh.length) { const f = fresh[0]; t0 += dt; const G = f.l ? [...pathsEl.querySelectorAll(`[data-l="${links.indexOf(f.l)}"]`)] : [], n = Math.floor(cl(t0 / 0.8, 0, 1) * G.length); while (f.n < n) { const c = G[f.n].firstChild; c.setAttribute('fill', f.q.side ? MC.KEYS[f.q.m.key].c : '#fffdf4'); c.setAttribute('stroke', I.INK); G[f.n].classList.add('pop'); emit('dot', ++f.n); } if (t0 > 0.9 && !f.pop) { f.pop = true; const b = btns[f.q.i]; b.classList.remove('wait'); b.classList.add('born'); setTimeout(() => b.classList.remove('born'), 600); emit('open', f.q); } if (t0 > 1.6) { fresh.shift(); t0 = 0; if (!fresh.length) emit('ready', f.q); } }
        let hop = 0; if (way.length) { const s = way[0], rev = s.l.b !== s.to; s.t = Math.min(1, (s.t || 0) + (dt * 330) / s.l.len); const u = sm(s.t), p = s.l.at(rev ? 1 - u : u); tilt += (cl((p[0] - pos[0]) * 2.2, -13, 13) - tilt) * Math.min(1, dt * 10); pos = p; hop = Math.abs(Math.sin(s.t * Math.PI * Math.max(2, Math.round(s.l.len / 60)))) * 13; if (s.t >= 1) { cur = s.to; way.shift(); if (!way.length) emit('arrive', cur); } } else { tilt *= 1 - Math.min(1, dt * 8); hop = 2.5 + 2.5 * Math.sin(clock * 3.2); }
        headEl.style.transform = `translate3d(${(pos[0] * zoom).toFixed(1)}px,${((pos[1] - 26 - hop) * zoom).toFixed(1)}px,0) rotate(${tilt.toFixed(1)}deg)`;
        if (!hold) { let v = view; if (aim) { const to = see(...aim), k = 1 - Math.exp(-dt * 6); v = [view[0] + (to[0] - view[0]) * k, view[1] + (to[1] - view[1]) * k]; if (Math.hypot(to[0] - v[0], to[1] - v[1]) < 0.4 && !way.length) aim = null; } else if (Math.hypot(...glide) > 12) { v = limit([view[0] + glide[0] * dt, view[1] + glide[1] * dt]); const k = Math.exp(-dt * 5.5); glide = [glide[0] * k, glide[1] * k]; } if (v !== view) { view = v; place(); } }
      },
      dispose() { root.remove(); },
    };
  };
})();
