// story.js: the opening story: how Rolliko becomes a Star Scout. Five drawings (js/story/pictures.js) and a page of text, one tap from one to the next.
// It plays by itself the first time somebody opens the game, and again whenever he is tapped on the main menu. A star opens in the middle of the screen, over the menu, and at the end over the story.
//   const story = MC.createStory({ sound(name), done() });  story.ready() fetches the drawings;  await story.open({ wipe }) shows it (false: no drawings);  story.on: it is up;  story.covers: nothing of the game shows behind it
(function () {
  const MC = (globalThis.MC = globalThis.MC || {}), T = Math.PI * 2;
  const TEXT = ['Rolliko the mouse has just begun his journey as a Star Scout!', 'Help him on his mission to help animals in need and rise the ranks of the Star Scouts until he is the best and greatest of them all!'];
  const ALT = ['Rolliko sits on his cheese wheel at the edge of the desk and looks out over the room.', 'He sees something down below. What a surprise!', 'In the mouse village a small parcel waits for him, wrapped in a leaf and tied with string.', 'In the open leaf lies a red hat with a star on it.', 'Rolliko wears the hat and jumps for joy on his wheel.'];
  // a friendly star: every point and every notch is a soft curve (like G.star in js/gfx.js). Points from -1 to 1, the first one at the top
  const STAR = (() => { const P = Array.from({ length: 10 }, (_, i) => { const a = -T / 4 + (i / 10) * T, q = i % 2 ? 0.52 : 1.06; return [Math.cos(a) * q, Math.sin(a) * q]; }), out = []; P.forEach((p, i) => { const a = P[(i + 9) % 10], b = P[(i + 1) % 10], k = i % 2 ? 0.3 : 0.34, A = [0, 1].map((c) => p[c] + (a[c] - p[c]) * k), B = [0, 1].map((c) => p[c] + (b[c] - p[c]) * k); for (let j = 0; j <= 5; j++) { const t = j / 5; out.push([0, 1].map((c) => A[c] * (1 - t) ** 2 + 2 * p[c] * t * (1 - t) + B[c] * t * t)); } }); return out; })();
  const path = (s, x, y) => 'M' + STAR.map((p) => `${(x + p[0] * s).toFixed(1)} ${(y + p[1] * s).toFixed(1)}`).join('L') + 'Z';
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };

  MC.createStory = function (opts) {
    const root = el('div', 'story'), rim = el('div', 'story-rim'), calm = globalThis.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
    root.id = 'story'; root.hidden = rim.hidden = true; root.tabIndex = 0; root.setAttribute('role', 'button');
    const pages = ALT.map((t) => { const p = el('div', 's-page'); p.setAttribute('role', 'img'); p.setAttribute('aria-label', t); return p; });
    const last = el('div', 's-page s-words'); last.innerHTML = `<svg viewBox="-1.1 -1.1 2.2 2.2" aria-hidden="true"><path d="M${STAR.map((p) => `${p[0].toFixed(3)} ${p[1].toFixed(3)}`).join('L')}Z"/></svg>`; const box = el('div'); box.append(...TEXT.map((t) => el('p', '', t))); last.append(box); pages.push(last);
    const hint = el('p', 's-hint', 'tap to continue'); root.append(...pages, hint); document.body.append(rim, root);

    let at = -1, busy = false, since = 0, on = false, covers = false, load = null;
    // the drawings come as one file, only when they are needed
    const ready = () => load || (load = new Promise((ok, no) => { if (MC.STORY) return ok(); const s = document.createElement('script'); s.src = 'js/story/pictures.js'; s.onload = () => { s.remove(); MC.STORY ? ok() : no(new Error('empty')); }; s.onerror = () => { s.remove(); no(new Error('no story pictures')); }; document.head.append(s); }), load.catch(() => { load = null; }), load);
    const made = []; // [picture, small soft copy of it for the sides of a wide screen]
    const paint = (i) => made[i] || (made[i] = (async () => {
      const b = atob(MC.STORY[i]), a = new Uint8Array(b.length); for (let k = 0; k < a.length; k++) a[k] = b.charCodeAt(k); const im = await createImageBitmap(new Blob([a], { type: 'image/webp' })), c = el('canvas', 's-pic'), s = el('canvas', 's-soft');
      c.width = im.width; c.height = im.height; c.getContext('2d').drawImage(im, 0, 0); s.width = 18; s.height = 36; const g = s.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, 18, 36); im.close(); pages[i].replaceChildren(s, c);
    })());
    const clear = () => { made.length = 0; for (let i = 0; i < ALT.length; i++) pages[i].replaceChildren(); };

    // the star that opens. hole: it opens a hole in what is there; otherwise what is new shows inside it. A yellow edge runs ahead of it
    function wipe(hole) {
      if (calm.matches) return root.animate(hole ? { opacity: [1, 0] } : { opacity: [0, 1] }, { duration: 260, fill: 'both' }).finished.then((a) => { root.style.opacity = ''; if (!hole) a.cancel(); return () => a.cancel(); });
      return new Promise((ok) => {
        const W = innerWidth, H = innerHeight, x = W / 2, y = H / 2, far = (Math.hypot(W, H) / 2 / 0.5) * 1.04, ms = 820, all = `M0 0H${W}V${H}H0Z`, set = (e, s, h) => { e.style.clipPath = h ? `path(evenodd, "${all}${path(s, x, y)}")` : `path("${path(s, x, y)}")`; };
        const size = (q) => { q = Math.min(1, Math.max(0, q)); return Math.min(W, H) * 0.17 * (1 - (1 - Math.min(1, q / 0.3)) ** 3) + (far - Math.min(W, H) * 0.17) * Math.max(0, (q - 0.24) / 0.76) ** 2.4; }; // pops up small, then rushes out
        const lead = (q) => size(q) + Math.min(W, H) * 0.045 * Math.min(1, q * 8); rim.hidden = false; let t0 = 0;
        const step = (now) => { t0 = t0 || now; const q = (now - t0) / ms; if (hole) { set(root, lead(q), true); set(rim, size(q), true); rim.style.zIndex = 6; } else { set(root, size(q)); set(rim, lead(q)); rim.style.zIndex = 6; } if (q < 1) return requestAnimationFrame(step); rim.hidden = true; if (!hole) root.style.clipPath = ''; ok(() => { root.style.clipPath = ''; }); };
        if (hole) set(rim, 0, true); else { set(root, 0); set(rim, 0); } requestAnimationFrame(step);
      });
    }
    function show(i) { at = i; since = performance.now(); pages.forEach((p, k) => { p.classList.toggle('s-on', k === i); p.classList.toggle('s-was', k === i - 1); p.setAttribute('aria-hidden', k !== i); }); root.classList.toggle('s-end', i === pages.length - 1); if (i + 1 < ALT.length && MC.STORY) paint(i + 1).catch(() => {}); }
    async function open({ wipe: star = true } = {}) {
      if (on || busy) return false; busy = true; let first = 0; try { await ready(); await paint(0); } catch { first = -1; } if (first < 0) { busy = false; return false; }
      on = true; root.hidden = false; show(0); root.focus({ preventScroll: true }); if (star) { opts.sound('star'); await wipe(false); } covers = true; busy = false; since = performance.now(); return true;
    }
    async function close() { if (busy) return; busy = true; covers = false; opts.sound('star'); opts.done(); const tidy = await wipe(true); root.hidden = true; tidy(); on = busy = false; at = -1; clear(); }
    async function next() { if (!on || busy || performance.now() - since < 320) return; if (at >= pages.length - 1) return close(); if (at + 1 < ALT.length) { busy = true; try { await paint(at + 1); } catch { /* an empty page */ } busy = false; } opts.sound('tap'); show(at + 1); }

    for (const n of ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'mousedown', 'mouseup']) root.addEventListener(n, (e) => e.stopPropagation(), { passive: true });
    root.addEventListener('click', (e) => { e.stopPropagation(); next(); });
    addEventListener('keydown', (e) => { if (!on) return; e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); close(); } else if (/^(Enter| |ArrowRight)$/.test(e.key)) { e.preventDefault(); if (!e.repeat) next(); } }, true);
    return { ready, open, close, next, get on() { return on; }, get busy() { return busy; }, get covers() { return covers; }, get page() { return at; } };
  };
})();
