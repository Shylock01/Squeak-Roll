// ui.js: every screen on top of the 3D view (menu, countdown, race HUD, charge meter, pause, results).
// The look lives in index.html's <style>; icons are <symbol>s there. This file builds the elements and switches them.
(function () {
  const MC = (globalThis.MC = globalThis.MC || {});
  const NS = 'http://www.w3.org/2000/svg';
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  MC.fmtTime = function (sec) {
    const c = Math.max(0, Math.floor((Number(sec) || 0) * 100 + 1e-6)), p = (n) => String(n).padStart(2, '0');
    return `${Math.floor(c / 6000)}:${p(Math.floor(c / 100) % 60)}.${p(c % 100)}`;
  };

  // ---------- tiny element helpers ----------
  function el(tag, cls, kids) {
    const e = document.createElement(tag); if (cls) e.className = cls;
    for (const k of [].concat(kids ?? [])) if (k !== null && k !== undefined) e.append(k);
    return e;
  }
  function svg(tag, attrs, kids) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    for (const k of [].concat(kids ?? [])) if (k) e.append(k);
    return e;
  }
  const use = (id, attrs) => svg('use', { href: '#' + id, ...attrs });
  const icon = (id, cls) => svg('svg', { class: cls || '', 'aria-hidden': 'true', focusable: 'false' }, use(id));
  // A press on a button must never reach the race underneath.
  const swallow = (e) => e.stopPropagation();
  function shield(node) { for (const n of ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'mousedown', 'mouseup']) node.addEventListener(n, swallow, { passive: true }); return node; }
  function btn(cls, kids, onClick) {
    const b = shield(el('button', 'btn ' + cls, kids)); b.type = 'button';
    b.addEventListener('click', (e) => { e.stopPropagation(); if (performance.now() > quiet) onClick(e); });
    return b;
  }
  let quiet = 0; // taps are ignored until this moment, so a finger still racing cannot press a button that has just appeared
  const label = (t) => el('span', '', t);

  // ---------- drawings ----------
  const MEDALS = { gold: ['#f0a81c', '#ffd548', '#d98a0e', 'Gold medal'], silver: ['#9fb0c2', '#dfe8f0', '#93a5b8', 'Silver medal'], bronze: ['#b8693a', '#eda06b', '#a9592c', 'Bronze medal'] };
  function medalIcon(kind) {
    const s = icon('i-medal'), m = MEDALS[kind]; if (!m) return null;
    s.style.setProperty('--m1', m[0]); s.style.setProperty('--m2', m[1]); s.style.setProperty('--m3', m[2]);
    s.removeAttribute('aria-hidden'); s.setAttribute('role', 'img'); s.setAttribute('aria-label', m[3]); return s;
  }
  function medalFor(map, time) {
    const m = map && map.medals; if (!m || time === null || time === undefined) return null;
    return time <= m.gold ? 'gold' : time <= m.silver ? 'silver' : time <= m.bronze ? 'bronze' : null;
  }
  const THEMES = { meadow: ['#8fdcff', '#8ee07a', '#ffd23f', '#3f8f4a'], candy: ['#ffd0e2', '#ff9fc4', '#fff7df', '#d2487f'], moon: ['#3a4fa8', '#26337d', '#ffe07a', '#141c55'] };
  const SPARE = [THEMES.meadow, THEMES.candy, THEMES.moon];
  // The course seen from above, as a ribbon with breaks where the gaps are.
  function plan(map, i) {
    const S = 88, col = THEMES[map.theme] || SPARE[i % 3], out = svg('svg', { class: 'plan', viewBox: `0 0 ${S} ${S}`, 'aria-hidden': 'true' });
    const clip = 'plan' + i;
    out.append(svg('clipPath', { id: clip }, svg('rect', { width: S, height: S, rx: 18 })));
    const g = svg('g', { 'clip-path': `url(#${clip})` }, [svg('rect', { width: S, height: S, fill: col[0] }), svg('path', { d: `M0 ${S * 0.66}Q${S * 0.28} ${S * 0.5} ${S * 0.55} ${S * 0.68}T${S} ${S * 0.6}V${S}H0Z`, fill: col[1] })]);
    out.append(g);
    if (map.theme === 'moon') for (const [x, y, r] of [[14, 14, 1.6], [70, 12, 2], [40, 8, 1.2], [78, 36, 1.4], [9, 42, 1.3], [58, 80, 1.3], [16, 74, 1.7]]) g.append(svg('circle', { cx: x, cy: y, r, fill: '#fff' }));
    try {
      const c = MC.buildCourse(map), P = []; for (let k = 0; k <= c.n; k += 2) P.push([c.px[k], c.pz[k], c.solid[Math.min(k, c.n - 1)]]);
      // turn the map to fill the square best, keeping the start below the finish
      let pick = null;
      for (let a = 0; a < 180; a += 7.5) {
        let r = (a * Math.PI) / 180, co = Math.cos(r), si = Math.sin(r);
        const f = P[P.length - 1]; if ((f[0] - P[0][0]) * si + (f[1] - P[0][1]) * co > 0) { co = -co; si = -si; }
        const q = P.map((p) => [p[0] * co - p[1] * si, p[0] * si + p[1] * co, p[2]]), xs = q.map((p) => p[0]), ys = q.map((p) => p[1]);
        const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), k = (S - 38) / Math.max(x1 - x0, y1 - y0, 1);
        if (!pick || k > pick.k * 1.02) pick = { k, q, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
      }
      const pt = (p) => [S / 2 + (p[0] - pick.cx) * pick.k, S / 2 + 2 + (p[1] - pick.cy) * pick.k];
      let d = '', pen = false;
      for (const p of pick.q) { const [x, y] = pt(p); if (p[2]) { d += (pen ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1); pen = true; } else pen = false; }
      const line = (stroke, w, dy) => svg('path', { d, fill: 'none', stroke, 'stroke-width': w, 'stroke-linecap': 'butt', 'stroke-linejoin': 'round', transform: `translate(0 ${dy})` });
      g.append(line(col[3], 10, 3), line('#fff', 10, 0), line(col[2] === '#fff7df' ? '#ff6f9f' : col[2] === '#ffd23f' ? '#ff9d3c' : col[2], 5.5, 0));
      const a = pt(pick.q[0]), b = pt(pick.q[pick.q.length - 1]);
      g.append(use('i-cheese', { x: a[0] - 8, y: a[1] - 8, width: 16, height: 16 }), use('i-flag', { x: b[0] - 3, y: b[1] - 21, width: 19, height: 22 }));
    } catch (e) { /* a preview is only decoration */ }
    return out;
  }
  // the big bedroom, for the Free Roam card
  const roomArt = (q) => { const T = (MC.themes || []).find((t) => t.id === String(q.id).replace('theme:', '')); if (T && T.art) { const s = svg('svg', { class: 'plan', viewBox: '0 0 88 88', 'aria-hidden': 'true' }); s.innerHTML = T.art; return s; } return roamArt(); };
  function roamArt() {
    const s = svg('svg', { class: 'plan', viewBox: '0 0 88 88', 'aria-hidden': 'true' }), p = (d, fill, o) => svg('path', { d, fill, ...o }), r = (x, y, w, h, fill, rx = 0) => svg('rect', { x, y, width: w, height: h, fill, rx });
    s.append(svg('clipPath', { id: 'planroam' }, r(0, 0, 88, 88, '#fff', 18)), svg('g', { 'clip-path': 'url(#planroam)' }, [r(0, 0, 88, 60, '#8fdcff'), r(0, 58, 88, 30, '#e9a862'), p('M0 70H88M0 80H88', 'none', { stroke: '#cf8a45', 'stroke-width': 2 }),
      r(8, 8, 24, 26, '#fff', 3), r(11, 11, 18, 20, '#4fb4ff', 1), p('M20 11V31M11 21H29', 'none', { stroke: '#fff', 'stroke-width': 2.5 }), r(56, 22, 32, 5, '#b5713a', 1), r(60, 9, 5, 13, '#ef4336', 1), r(66, 6, 6, 16, '#3fa7ff', 1), r(73, 11, 5, 11, '#4fd08a', 1), r(80, 27, 5, 38, '#b5713a', 1),
      p('M4 76Q26 76 34 50H40V78H4Z', '#ff7a50', { stroke: '#4a1f48', 'stroke-width': 2.5, 'stroke-linejoin': 'round' }), p('M40 52L78 74', 'none', { stroke: '#4a1f48', 'stroke-width': 8, 'stroke-linecap': 'round' }), p('M40 52L78 74', 'none', { stroke: '#ffd23f', 'stroke-width': 4, 'stroke-linecap': 'round' }), use('i-cheese', { x: 25, y: 33, width: 15, height: 15 }), use('i-crumb', { x: 48, y: 36, width: 16, height: 15 })]));
    return s;
  }
  // the thumb showing a move: used by the race hints
  function gesture(kind) {
    const s = svg('svg', { class: 'g-' + kind, viewBox: '-37 -31 74 62', 'aria-hidden': 'true' });
    const arrow = (d) => svg('path', { d, fill: 'none', stroke: '#ef4336', 'stroke-width': 5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    if (kind === 'steer') s.append(arrow('M-14-8H-29M-24-14L-30-8L-24-2M14-8H29M24-14L30-8L24-2'));
    if (kind === 'jump') s.append(arrow('M24 14V-21M17-14L24-22L31-14'));
    const at = kind === 'steer' ? 'translate(-6 -10) scale(.7)' : kind === 'jump' ? 'translate(-14 -9) scale(.7)' : 'translate(-6 -12) scale(.8)';
    const inner = [];
    if (kind !== 'steer') inner.push(svg('circle', { class: 'g-ring', r: 20, cy: 1, fill: 'none', stroke: '#17956a', 'stroke-width': 4.5 }));
    inner.push(svg('g', { class: 'g-thumb' }, use('thumb')));
    s.append(svg('g', { transform: at }, inner)); return s;
  }
  // the three moves with the mouse, for "How to play"
  function art(kind) {
    const s = svg('svg', { class: 'art', viewBox: '0 0 104 104', 'aria-hidden': 'true' });
    const line = (d, c, w) => svg('path', { d, fill: 'none', stroke: c, 'stroke-width': w || 5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    s.append(svg('ellipse', { cx: 48, cy: 95, rx: 26, ry: 5, fill: '#6fb7dc' }));
    const rider = (t, mt) => svg('g', { transform: t }, [use('wheelback'), svg('g', { transform: mt || '' }, use('mouseback'))]);
    const thumb = (x, y, r) => svg('g', { transform: `translate(${x} ${y}) rotate(${r || 0}) scale(.74)` }, use('thumb'));
    if (kind === 'hold') s.append(line('M14 70L22 62L30 70M14 56L22 48L30 56', '#fff', 6), rider('translate(52 54)'), svg('circle', { cx: 61, cy: 53, r: 15, fill: 'none', stroke: '#fff', 'stroke-width': 4 }), thumb(61, 53, -18));
    if (kind === 'steer') s.append(rider('translate(36 94) rotate(24) scale(.9) translate(0 -40)'), thumb(73, 58, -6), line('M66 44H94M87 36L95 44L87 52', '#ef4336'));
    if (kind === 'jump') s.append(line('M46 40V12M36 21L46 11L56 21', '#ef4336', 6), rider('translate(46 54)', 'translate(0 5) scale(1.08 .7)'),
      svg('circle', { cx: 19, cy: 34, r: 11, fill: '#fff', stroke: '#fff', 'stroke-width': 9 }), svg('circle', { cx: 19, cy: 34, r: 11, fill: 'none', stroke: '#f0dcae', 'stroke-width': 5.5 }), svg('circle', { cx: 19, cy: 34, r: 11, fill: 'none', stroke: '#ff9d3c', 'stroke-width': 5.5, pathLength: 100, 'stroke-dasharray': '70 100', transform: 'rotate(-90 19 34)', 'stroke-linecap': 'round' }), thumb(74, 42, -6), line('M74 33V15M67 21L74 14L81 21', '#fff', 5));
    return s;
  }

  // ---------- the interface ----------
  MC.createUI = function (opts) {
    const root = document.getElementById('ui') || document.body.appendChild(el('div')), maps = opts.maps || [];
    root.textContent = '';
    const fonts = document.getElementById('fonts'); if (fonts) fonts.media = 'all'; // in case the inline onload was blocked
    const call = (name, ...a) => { const f = opts[name]; if (f) f(...a); };
    const calm = globalThis.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
    let now = '', sound = opts.sound !== false;
    let chosen = opts.selected;
    if (chosen === undefined) try { chosen = JSON.parse(localStorage.getItem('wheely.map')); } catch (e) { /* storage may be closed */ }
    let sel = Math.max(0, maps.findIndex((m) => m.id === chosen));

    // sound switches (menu corner and pause sheet) stay in step
    const soundBtns = [];
    function setSound(on) { sound = on; for (const f of soundBtns) f(); }
    function soundBtn(cls, words) {
      const face = icon('i-sound'), text = words ? label('') : null, b = btn(cls, [face, text], () => { setSound(!sound); call('onSound', sound); });
      const draw = () => { face.firstChild.setAttribute('href', sound ? '#i-sound' : '#i-mute'); b.setAttribute('aria-label', sound ? 'Turn sound off' : 'Turn sound on'); if (text) text.textContent = sound ? 'Sound on' : 'Sound off'; };
      soundBtns.push(draw); draw(); return b;
    }

    // Keyboard players get the main button focused; for everyone else the sheet itself takes focus, without a ring.
    let keyed = false;
    document.addEventListener('keydown', () => { keyed = true; }, true); document.addEventListener('pointerdown', () => { keyed = false; }, true);
    function attend(sheet, main) { sheet.tabIndex = -1; (keyed ? main : sheet).focus({ preventScroll: true }); }

    // ---- menu ----
    const logo = el('h1', 'logo'); logo.append(svg('svg', { role: 'img', 'aria-label': 'Squeak & Roll', viewBox: '0 0 628 406' }, use('logo')));
    const rail = shield(el('div', 'rail')); rail.setAttribute('role', 'radiogroup'); rail.setAttribute('aria-label', 'Choose a map');
    // the keys of a theme, in colour once they are won
    const keyRow = (keys) => el('div', 'keys', keys.map((k) => { const s = svg('svg', { viewBox: '0 0 24 34', role: 'img', 'aria-label': `${MC.KEYS[k.id].name} key${k.have ? '' : ', not won yet'}`, class: k.have ? '' : 'no' }, use('i-key')); s.style.color = k.have ? MC.KEYS[k.id].c : '#d8c49a'; return s; }));
    const wedges = (lvl, of) => { const w = el('div', 'wedges'); w.setAttribute('role', 'img'); w.setAttribute('aria-label', `Difficulty ${lvl} of ${of}`); for (let k = 1; k <= of; k++) w.append(icon('i-wedge', k <= lvl ? '' : 'no')); return w; };
    const cards = maps.map((m, i) => {
      if (m.room) { const time = el('div', 'foot'), c = el('button', 'card', [roomArt(m), el('h3', '', m.name), el('p', '', m.blurb || ''), time]); c.type = 'button'; c.setAttribute('role', 'radio'); c.timeBox = time; c.addEventListener('click', (e) => { e.stopPropagation(); choose(i); }); return c; }
      const w = el('div', 'wedges'); w.setAttribute('role', 'img'); w.setAttribute('aria-label', `Difficulty ${m.level} of 3`);
      for (let k = 1; k <= 3; k++) w.append(icon('i-wedge', k <= (m.level || 1) ? '' : 'no'));
      const time = el('div', 'time'), c = el('button', 'card', [plan(m, i), el('h3', '', m.name), el('p', '', m.blurb || ''), el('div', 'foot', [w, time])]);
      c.type = 'button'; c.setAttribute('role', 'radio'); c.timeBox = time;
      c.addEventListener('click', (e) => { e.stopPropagation(); choose(i); }); return c;
    });
    rail.append(...cards);
    const prev = btn('round arrow prev', icon('i-next'), () => choose(sel - 1)), next = btn('round arrow next', icon('i-next'), () => choose(sel + 1));
    prev.setAttribute('aria-label', 'Previous map'); next.setAttribute('aria-label', 'Next map');
    const start = btn('big red', label('START'), () => { if (now === 'menu') call('onStart', roaming ? 'roam:' + rooms[roomSel].id : maps[sel].id); });
    const howBtn = btn('round corner ask', icon('i-ask'), () => openHow(true)); howBtn.setAttribute('aria-label', 'How to play');
    const gearBtn = btn('round corner gear', icon('i-gear'), () => openSet(true)); gearBtn.setAttribute('aria-label', 'Settings');
    const fullBtn = btn('round corner full', icon('i-full'), () => call('onFull')); fullBtn.hidden = !opts.canFull; fullBtn.setAttribute('aria-label', 'Full screen');
    const dressBtn = btn('yellow', label('Customize'), () => openTab(tab));
    const menuEl = el('section', 'screen menu', [el('div', 'version', MC.VERSION ? `v${MC.VERSION}` : ''), logo, soundBtn('round corner'), howBtn, gearBtn, fullBtn, el('div', 'dock', [el('div', 'pick', [rail, prev, next]), el('div', 'acts', [dressBtn, start])])]);

    function mark() {
      cards.forEach((c, i) => { const on = i === sel; c.setAttribute('aria-checked', on); c.tabIndex = on ? 0 : -1; });
      prev.disabled = sel <= 0; next.disabled = sel >= cards.length - 1;
    }
    const centre = (i) => { const c = cards[i]; return c ? c.offsetLeft + c.offsetWidth / 2 - rail.clientWidth / 2 : 0; };
    let gliding = 0;
    function choose(i, swiped) {
      i = clamp(i, 0, cards.length - 1); const changed = i !== sel; sel = i; mark();
      if (!swiped) { gliding = performance.now() + 700; rail.scrollTo({ left: centre(i), behavior: calm.matches ? 'auto' : 'smooth' }); }
      if (changed) call('onSelect', maps[i].id);
    }
    let settle = 0;
    function settled() {
      if (now !== 'menu' || !rail.clientWidth) return;
      if (gliding > performance.now()) { settle = setTimeout(settled, 160); return; }
      let b = 0, bd = 1e9; cards.forEach((c, i) => { const d = Math.abs(centre(i) - rail.scrollLeft); if (d < bd) { bd = d; b = i; } });
      if (b !== sel) choose(b, true);
    }
    rail.addEventListener('scroll', () => { clearTimeout(settle); settle = setTimeout(settled, 110); }, { passive: true });
    const recentre = () => { if (now === 'menu' && rail.clientWidth) { gliding = performance.now() + 120; rail.scrollTo({ left: centre(sel), behavior: 'auto' }); } };
    if (globalThis.ResizeObserver) new ResizeObserver(recentre).observe(rail); else addEventListener('resize', recentre);
    function fillCards() {
      cards.forEach((c, i) => {
        if (maps[i].tally) { const q = maps[i].tally(), n = el('div', 'time', [icon('i-flag'), label(`${q.n} / ${q.of}`)]); c.timeBox.replaceChildren(keyRow(q.keys), n); return; }
        let t = null; try { t = opts.best ? opts.best(maps[i].id) : null; } catch (e) { /* no memory */ }
        const has = t !== null && t !== undefined;
        c.timeBox.replaceChildren(...[has ? medalIcon(medalFor(maps[i], t)) : null, label(has ? MC.fmtTime(t) : 'No time yet')].filter(Boolean));
      });
    }

    // ---- race or Free Roam ----
    const rooms = opts.rooms || []; let roomSel = Math.max(0, rooms.findIndex((q) => q.id === opts.room)), ROAM = rooms[roomSel], roaming = !!(ROAM && opts.mode === 'roam');
    const modeBtns = [['race', 'Race'], ['roam', 'Free Roam']].map(([k, name]) => { const b = shield(el('button', '', name)); b.type = 'button'; b.setAttribute('role', 'tab'); b.addEventListener('click', () => setMode(k === 'roam', true)); return b; });
    const modesEl = el('div', 'modes', modeBtns); modesEl.setAttribute('role', 'tablist'); modesEl.setAttribute('aria-label', 'Game mode');
    const roamBar = el('i'), roamN = el('div', 'time'), roamFoot = el('div', 'foot', [el('div', 'bar', roamBar), roamN]), roamCard = shield(el('div', 'card roamcard'));
    const roomBtn = (d) => { const b = btn('round arrow ' + (d < 0 ? 'prev' : 'next'), icon('i-next'), () => { roomSel = (roomSel + d + rooms.length) % rooms.length; ROAM = rooms[roomSel]; fillRoam(); call('onMode', 'roam', 'roam:' + ROAM.id); }); b.setAttribute('aria-label', d < 0 ? 'Previous room' : 'Next room'); return b; };
    const roamWrap = el('div', 'pick roampick', rooms.length > 1 ? [roamCard, roomBtn(-1), roomBtn(1)] : [roamCard]);
    function setMode(on, tell) {
      if (!ROAM) on = false; const changed = on !== roaming; roaming = on; modeBtns.forEach((b, i) => b.setAttribute('aria-selected', (i === 1) === on));
      menuEl.querySelector('.pick').hidden = on; roamWrap.hidden = !on; if (on) fillRoam(); else recentre();
      if (changed && tell) call('onMode', on ? 'roam' : 'race', on ? 'roam:' + ROAM.id : maps[sel].id);
    }
    function fillRoam() { roamCard.replaceChildren(roomArt(ROAM), el('h3', '', ROAM.name), el('p', '', ROAM.blurb), roamFoot); const n = opts.crumbs ? opts.crumbs(ROAM.id) : 0; roamBar.style.width = `${(n / ROAM.crumbs) * 100}%`; roamN.replaceChildren(icon('i-crumb'), label(`${n} / ${ROAM.crumbs}`)); }
    if (ROAM) { const d = menuEl.querySelector('.dock'); d.prepend(modesEl); d.insertBefore(roamWrap, d.lastChild); }

    // ---- customize ----
    const RACK = [['fur', 'Hair', MC.FURS || []], ['acc', 'Accessory', MC.ACCESSORIES || []], ['wheel', 'Wheel', MC.WHEELS || []]], look = opts.look || {};
    let tab = 'fur'; const tabs = {}, racks = {}, worn = el('p', 'worn'); worn.setAttribute('role', 'status');
    const tabRow = el('div', 'tabs', RACK.map(([k, name]) => { const b = tabs[k] = shield(el('button', '', name)); b.type = 'button'; b.setAttribute('role', 'tab'); b.addEventListener('click', () => { if (tab !== k) openTab(k); }); return b; })); tabRow.setAttribute('role', 'tablist');
    for (const [k, name, list] of RACK) {
      const g = racks[k] = el('div', 'rack'); g.setAttribute('role', 'radiogroup'); g.setAttribute('aria-label', name);
      g.items = list.map((q) => {
        const cv = el('canvas'), b = shield(el('button', 'tile', cv)); cv.setAttribute('aria-hidden', 'true'); if (q.fur) b.style.background = q.fur;
        b.type = 'button'; b.q = q; b.cv = cv; b.setAttribute('role', 'radio'); b.setAttribute('aria-label', q.name);
        b.addEventListener('click', () => { if (performance.now() < quiet) return; call('onDress', k, q.id); wear(); }); g.append(b); return b;
      });
    }
    const doneBtn = btn('big green', label('Done'), () => { call('onMenu'); });
    const customEl = el('section', 'screen custom', [el('h2', 'puffy', 'Customize'), shield(el('div', 'sheet closet', [tabRow, ...Object.values(racks), worn, doneBtn]))]);
    const drawn = {};
    function wear() {
      for (const [k] of RACK) { tabs[k].setAttribute('aria-selected', k === tab); racks[k].hidden = k !== tab; for (const b of racks[k].items) { const on = b.q.id === look[k]; b.setAttribute('aria-checked', on); if (on && k === tab) worn.textContent = b.q.name; } }
      const key = tab === 'acc' ? look.fur : 'x'; // hats are modelled on a mouse of the chosen colour
      if (drawn[tab] !== key) { drawn[tab] = key; for (const b of racks[tab].items) call('onSnap', tab, b.q.id, b.cv); }
    }
    function openTab(k) { tab = k; call('onCustom', k); wear(); }

    // ---- how to play ----
    const MOVES = [
      ['hold', 'Hold to roll', 'Press and hold the circle. Slide down to go backwards. Let go and he coasts.'],
      ['steer', 'Drag to lean', 'Slide left or right while holding. Lean too far for too long and he topples.'],
      ['jump', 'Slide up to jump', 'Hold to charge, let go to leap. More charge jumps higher, but slows him down.'],
    ];
    const howClose = btn('big green', label('Got it'), () => openHow(false));
    const howEl = el('section', 'screen veil', el('div', 'sheet how', [el('h2', 'puffy', 'How to play'), el('ul', 'moves', MOVES.map(([k, h, p]) => el('li', '', [art(k), el('div', '', [el('h3', '', h), el('p', '', p)])]))), howClose]));
    howEl.addEventListener('click', (e) => { if (e.target === howEl) openHow(false); });
    dialog(howEl, 'How to play'); howEl.hidden = true;
    function openHow(on) { howEl.hidden = !on; menuEl.inert = on; if (on) attend(howEl.firstChild, howClose); else if (keyed) howBtn.focus({ preventScroll: true }); }
    function dialog(node, name) { shield(node); node.setAttribute('role', 'dialog'); node.setAttribute('aria-modal', 'true'); node.setAttribute('aria-label', name); }

    // ---- race HUD ----
    const clock = el('div', 'clock'), cells = '0:00.00'.split('').map((ch) => { const c = el('i', /\d/.test(ch) ? '' : 'p', ch); clock.append(c); return c; });
    let shown = '0:00.00', shownP = -1;
    const wheel = icon('i-cheese'), run = el('div', 'run', wheel), way = el('div', 'way', [icon('i-flag', 'flag'), run]);
    const pauseBtn = btn('round corner', icon('i-pause'), () => call('onPause')); pauseBtn.setAttribute('aria-label', 'Pause');
    const tallyN = el('span', '', '0'), tallyOf = el('small'), tally = el('div', 'tally', [icon('i-crumb'), tallyN, tallyOf]), placeEl = el('div', 'place puffy'), hudKeys = el('div', 'hudkeys'); placeEl.setAttribute('role', 'status');
    const resetBtn = btn('round corner ask reset', icon('i-reset'), () => call('onReset')); resetBtn.setAttribute('aria-label', 'Back to the start');
    const hudEl = el('section', 'screen hud', [resetBtn, clock, way, tally, hudKeys, placeEl, pauseBtn]);
    function putTime(text) {
      if (text === shown) return;
      if (text.length !== cells.length) { while (cells.length < text.length) { const c = el('i', '', '0'); clock.prepend(c); cells.unshift(c); } while (cells.length > text.length) cells.shift().remove(); shown = ' '.repeat(text.length); }
      for (let i = 0; i < text.length; i++) if (text[i] !== shown[i]) cells[i].firstChild.data = text[i];
      shown = text;
    }

    // ---- charge meter ----
    const fill = svg('circle', { class: 'fill', cx: 29, cy: 29, r: 21.5, fill: 'none', 'stroke-width': 9, pathLength: 100, transform: 'rotate(-90 29 29)', stroke: '#4fe0a2' });
    const meterArrow = use('i-jump', { x: 18, y: 17.5, width: 22, height: 22, style: 'color:#4a1f48' });
    const meterEl = el('div', 'meter', svg('svg', { viewBox: '0 0 58 58' }, [svg('circle', { cx: 29, cy: 31.500, r: 27, fill: '#4a1f48', opacity: 0.25 }), svg('circle', { cx: 29, cy: 29, r: 28, fill: '#fff7df' }), svg('circle', { cx: 29, cy: 29, r: 21.5, fill: 'none', stroke: '#e9d3a2', 'stroke-width': 9 }), fill, meterArrow]));
    meterEl.setAttribute('aria-hidden', 'true');
    const RAMP = [[79, 224, 162], [255, 204, 46], [239, 67, 54]];
    let meterOn = false, meterFull = false, meterC = -1;

    // ---- countdown, toast, hint ----
    const countEl = el('div', 'screen count'); countEl.setAttribute('aria-live', 'assertive');
    const COUNT = { 3: ['3', '#4fe0a2'], 2: ['2', '#ffd23f'], 1: ['1', '#ff9d3c'], 0: ['GO!', '#ef4336'] };
    let countT = 0;
    const toastEl = el('div', 'toast'); toastEl.setAttribute('role', 'status');
    const HINTS = { hold: 'Hold the circle to roll', steer: 'Drag left or right to lean', jump: 'Slide up, then let go to jump' };
    const hintEl = el('div', 'hint'); hintEl.setAttribute('role', 'status');
    const knob = el('div', 'knob', svg('svg', { viewBox: '0 0 58 58' }, svg('path', { d: 'M29 41V18M18.5 27.500L29 17L39.500 27.500', fill: 'none', stroke: '#4a1f48', 'stroke-width': 6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }))), chev = (r) => svg('path', { d: 'M-8 5L0-3L8 5', transform: `rotate(${r}) translate(0 -46)`, fill: 'none', stroke: '#fff', 'stroke-width': 5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    const padEl = el('div', 'pad', [svg('svg', { viewBox: '-66 -66 132 132', 'aria-hidden': 'true' }, [svg('path', { class: 'rim ride', d: 'M54 -32.500A62.800 62.800 0 1 1 -54 -32.500C-43 -52 -31 -66 -24 -86A25 25 0 0 1 24 -86C31 -66 43 -52 54 -32.500Z' }), svg('circle', { class: 'rim walk', r: 63 }), use('i-jump', { class: 'ride', x: -14, y: -94, width: 28, height: 28, style: 'color:#fff' }), svg('g', { class: 'walk' }, chev(0)), ...[90, 180, 270].map(chev)]), knob]); padEl.hidden = true;
    // two more buttons for Free Roam: jump (on foot) and the one that does whatever is at hand
    const quick = (cls, kids, name) => { const b = shield(el('button', 'btn round ' + cls, kids)); b.type = 'button'; b.addEventListener('pointerdown', (e) => { e.preventDefault(); call(name); }); b.addEventListener('keydown', (e) => { if (e.key === 'Enter') call(name); }); return b; };
    const hand = svg('svg', { viewBox: '-22 -10 58 72', 'aria-hidden': 'true' }, use('thumb')), actTxt = el('span', 'cap'), jumpBtn = quick('yellow leap', [icon('i-jump'), el('span', 'cap', 'Jump')], 'onJump'), actBtn = quick('green act', [hand, actTxt], 'onAct');
    const handy = el('div', 'handy', [actBtn, jumpBtn]); jumpBtn.hidden = actBtn.hidden = true; const ACTS = { wheel: 'Get on', climb: 'Climb', hop: 'Hop off', drop: 'Let go' }; let can = null;
    const overlay = el('div', 'screen', [padEl, handy, meterEl, toastEl, hintEl]);

    // ---- pause ----
    const resumeBtn = btn('big green', label('Resume'), () => call('onResume'));
    const findsEl = el('div', 'finds'), restartTxt = label('Restart'), homeTxt = label('Main menu');
    const pauseEl = el('section', 'screen veil pause', el('div', 'sheet', [el('h2', 'puffy', 'Paused'), findsEl, el('div', 'stack', [resumeBtn,
      el('div', 'two', [btn('yellow', restartTxt, () => call('onRestart')), btn('yellow', homeTxt, () => call('onMenu'))]), el('div', 'two', [soundBtn('blue', true), btn('blue', label('Settings'), () => openSet(true))])])]));
    dialog(pauseEl, 'Paused');

    // ---- settings: which side the thumbstick sits on when the phone is held sideways ----
    let side = opts.side === 'left' ? 'left' : 'right';
    const sideBtns = ['left', 'right'].map((k) => { const b = shield(el('button', '', k === 'left' ? 'Left' : 'Right')); b.type = 'button'; b.setAttribute('role', 'radio'); b.addEventListener('click', () => { setSide(k); call('onSide', k); }); return b; });
    function setSide(k) { side = k; root.classList.toggle('lefty', k === 'left'); sideBtns.forEach((b, i) => { const on = (i === 0) === (k === 'left'); b.setAttribute('aria-checked', on); b.setAttribute('aria-selected', on); }); }
    const viewBtns = [['close', 'Close'], ['normal', 'Normal'], ['far', 'Far']].map(([k, name]) => { const b = shield(el('button', '', name)); b.type = 'button'; b.k = k; b.setAttribute('role', 'radio'); b.addEventListener('click', () => { setView(k); call('onView', k); }); return b; });
    function setView(k) { if (!viewBtns.some((b) => b.k === k)) k = 'normal'; for (const b of viewBtns) { b.setAttribute('aria-checked', b.k === k); b.setAttribute('aria-selected', b.k === k); } } setView(opts.view);
    const gfxBtns = [['low', 'Low'], ['medium', 'Medium'], ['high', 'High']].map(([k, name]) => { const b = shield(el('button', '', name)); b.type = 'button'; b.k = k; b.setAttribute('role', 'radio'); b.addEventListener('click', () => { setGfx(k); call('onGfx', k); }); return b; });
    function setGfx(k) { if (!gfxBtns.some((b) => b.k === k)) k = 'high'; for (const b of gfxBtns) { b.setAttribute('aria-checked', b.k === k); b.setAttribute('aria-selected', b.k === k); } } setGfx(opts.gfx);
    const gfxRow = el('div', 'tabs sides views', gfxBtns); gfxRow.setAttribute('role', 'radiogroup'); gfxRow.setAttribute('aria-label', 'Graphics'); const gfxOpt = el('div', '', [el('h3', '', 'Graphics'), gfxRow]);
    const viewRow = el('div', 'tabs sides views', viewBtns); viewRow.setAttribute('role', 'radiogroup'); viewRow.setAttribute('aria-label', 'Camera distance');
    const viewOpt = el('div', '', [el('h3', '', 'Free Roam camera'), viewRow]);
    const sideRow = el('div', 'tabs sides', sideBtns), setDone = btn('big green', label('Done'), () => openSet(false)); sideRow.setAttribute('role', 'radiogroup'); sideRow.setAttribute('aria-label', 'Thumbstick side');
    const setEl = el('section', 'screen veil settings', el('div', 'sheet', [el('h2', 'puffy', 'Settings'), el('div', 'opts', [gfxOpt, viewOpt, el('div', '', [el('h3', '', 'Thumbstick side'), sideRow, el('p', '', 'The other buttons go on the opposite side. Upright, the stick stays in the middle.')])]), setDone]));
    dialog(setEl, 'Settings'); setEl.hidden = true; setSide(side);
    function openSet(on) { // from the main menu or the pause sheet
      const menu = now === 'menu'; viewOpt.hidden = !roaming && !menu; // races have one fixed view
      setEl.hidden = !on; if (menu) { menuEl.inert = on; if (on) attend(setEl.firstChild, setDone); else if (keyed) gearBtn.focus({ preventScroll: true }); return; }
      pauseEl.hidden = on; if (on) attend(setEl.firstChild, setDone); else attend(pauseEl.firstChild, resumeBtn); }

    // ---- results ----
    const resHead = el('h2', 'puffy'), resMedal = el('div'), resTime = el('div', 'n'), resNote = el('p'), resBest = el('dd'), resFalls = el('dd');
    const confetti = el('div', 'confetti'); confetti.setAttribute('aria-hidden', 'true');
    const again = btn('big red', label('Play again'), () => call('onRestart')), contTxt = label('Choose map'), contBtn = btn('blue', contTxt, () => call('onMenu')), resExtra = el('div', 'won');

    // ---- the map of a theme ----
    const marksEl = el('div', 'marks'), atHead = el('h2', 'puffy'), atKeys = el('div', 'atkeys'), atName = el('h3'), atBlurb = el('p'), atFoot = el('div', 'foot');
    const homeBtn = btn('round corner home', icon('i-next'), () => call('onHome')); homeBtn.setAttribute('aria-label', 'Main menu');
    const play = btn('red go', label('START'), () => call('onPlay')), atBest = el('div', 'atbest');
    const atlasEl = el('section', 'screen atlas', [marksEl, homeBtn, el('div', 'athead', [atHead, atKeys]), el('div', 'dock', shield(el('div', 'card atcard', [el('div', 'attop', [atName, atBest]), atBlurb, atFoot])))]);
    const resSheet = shield(el('div', 'sheet', [resHead, el('div', 'final', [resMedal, el('div', '', [resTime, resNote])]), resExtra,
      el('dl', 'facts', [el('div', '', [el('dt', '', 'Best time'), resBest]), el('div', '', [el('dt', '', 'Falls'), resFalls])]),
      el('div', 'stack', [again, contBtn])]));
    const resEl = el('section', 'screen results', [confetti, resSheet]);
    const PARTY = ['#ef4336', '#ffd23f', '#4fe0a2', '#ffffff', '#ff9d3c', '#ff9db0'];
    function party(on) {
      confetti.textContent = ''; if (!on || calm.matches) return;
      for (let i = 0; i < 38; i++) {
        const c = el('i'), r = Math.random; c.style.left = r() * 100 + '%'; c.style.background = PARTY[i % PARTY.length];
        c.style.animationDuration = 2.4 + r() * 2 + 's'; c.style.animationDelay = r() * 1.6 + 's'; c.style.setProperty('--x', r() * 120 - 60 + 'px'); c.style.setProperty('--r', r() * 900 - 450 + 'deg'); confetti.append(c);
      }
    }

    const screens = { menu: menuEl, hud: hudEl, pause: pauseEl, results: resEl, custom: customEl, atlas: atlasEl };
    for (const k in screens) screens[k].hidden = true;
    const dangerEl = el('div', 'danger'); let dangerK = 0; hudEl.prepend(dangerEl);
    root.append(atlasEl, hudEl, overlay, countEl, menuEl, customEl, howEl, resEl, pauseEl, setEl);

    // ---- keys ----
    document.addEventListener('keydown', (e) => {
      if (!howEl.hidden) { if (e.key === 'Escape') { e.stopPropagation(); openHow(false); } if (e.key === 'Tab') { e.preventDefault(); howClose.focus(); } return; }
      if (!setEl.hidden) { if (e.key === 'Escape') { e.stopPropagation(); openSet(false); } if (e.key === 'Tab') { const b = [...setEl.querySelectorAll('button')].filter((q) => q.offsetParent), at = b.indexOf(document.activeElement); if (at === -1 || (e.shiftKey ? at === 0 : at === b.length - 1)) { e.preventDefault(); b[e.shiftKey ? b.length - 1 : 0].focus(); } } return; }
      if (now === 'menu') {
        const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (d && !roaming) { e.preventDefault(); choose(sel + d); if (document.activeElement && cards.includes(document.activeElement)) cards[sel].focus({ preventScroll: true }); }
        else if (e.key === 'Enter' && (!document.activeElement || document.activeElement === document.body || cards.includes(document.activeElement))) { e.preventDefault(); call('onStart', roaming ? 'roam:' + ROAM.id : maps[sel].id); }
      } else if (now === 'atlas') { const d = /Right|Up/.test(e.key) ? 1 : /Left|Down/.test(e.key) ? -1 : 0; if (d) { e.preventDefault(); call('onStep', d); } else if (e.key === 'Escape') { e.stopPropagation(); call('onHome'); } else if (e.key === 'Enter' && (!document.activeElement || document.activeElement === document.body)) { e.preventDefault(); call('onPlay'); }
      } else if (now === 'custom') { if (e.key === 'Escape') { e.stopPropagation(); call('onMenu'); }
      } else if (now === 'pause') {
        if (e.key === 'Escape') { e.stopPropagation(); call('onResume'); }
        if (e.key === 'Tab') { const b = [...pauseEl.querySelectorAll('button')], at = b.indexOf(document.activeElement); if (at === -1 || (e.shiftKey ? at === 0 : at === b.length - 1)) { e.preventDefault(); b[e.shiftKey ? b.length - 1 : 0].focus(); } }
      }
    });

    const ui = {
      screen(name) {
        const from = now; now = name; padEl.hidden = name !== 'race' && name !== 'count'; handy.hidden = name !== 'race'; if (name === 'custom' && from === 'custom') return;
        const at = opts.where ? opts.where() : 'race'; homeTxt.textContent = at === 'theme' ? 'Race map' : 'Main menu'; contTxt.textContent = at === 'theme' ? 'Race map' : 'Choose map'; atlasEl.hidden = name !== 'atlas'; if (name === 'atlas' || name === 'race' || name === 'count') roaming = at === 'roam'; menuEl.hidden = name !== 'menu'; customEl.hidden = name !== 'custom'; hudEl.hidden = !(name === 'count' || name === 'race' || name === 'pause'); pauseEl.hidden = name !== 'pause'; resEl.hidden = name !== 'results';
        overlay.classList.remove('gone'); hudEl.classList.remove('gone'); hudEl.inert = name === 'pause'; menuEl.inert = false; howEl.hidden = true; setEl.hidden = true;
        if (name !== 'race' && name !== 'count') { clearTimeout(countT); countEl.textContent = ''; ui.meter(null); toastEl.classList.remove('on'); }
        if (name === 'menu' || name === 'results' || name === 'pause') ui.hint(null);
        if (name !== 'results') confetti.textContent = '';
        if (name !== 'race' && name !== 'pause') ui.danger(0);
        if (name === 'count' && from !== 'pause') ui.hud({ time: 0, progress: 0 });
        if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
        if (name === 'menu') { fillCards(); mark(); setMode(roaming); recentre(); }
        const inRoam = roaming && name !== 'menu'; hudEl.classList.toggle('roaming', inRoam); restartTxt.textContent = inRoam ? 'Go to start' : 'Restart'; findsEl.hidden = !inRoam;
        if (inRoam) findsEl.replaceChildren(icon('i-crumb'), label(`${opts.crumbs(ROAM.id)} / ${ROAM.crumbs}`)); const keys = inRoam && opts.keys ? opts.keys(ROAM.id) : []; if (inRoam) hudKeys.replaceChildren(keyRow(keys)); hudKeys.hidden = !keys.length;
        if (name === 'pause') attend(pauseEl.firstChild, resumeBtn);
        if (name === 'results') { quiet = performance.now() + 350; attend(resSheet, again); }
      },
      count(n) {
        const c = COUNT[n]; if (!c) { countEl.textContent = ''; return; }
        const go = n === 0, t = (extra) => { const x = svg('text', { x: 200, y: 180, 'font-weight': 700, ...extra }); x.textContent = c[0]; return x; };
        const s = svg('svg', { viewBox: '0 0 400 230', 'aria-hidden': 'true' }, svg('g', { class: 'pop' + (go ? ' go' : '') }, [
          t({ fill: '#4a1f48', stroke: '#4a1f48', 'stroke-width': 36, transform: 'translate(0 8)' }), t({ fill: '#4a1f48', stroke: '#4a1f48', 'stroke-width': 36 }), t({ fill: '#fff', stroke: '#fff', 'stroke-width': 24 }), t({ fill: c[1] })]));
        const say = el('span', '', c[0]); say.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)';
        countEl.replaceChildren(s, say); clearTimeout(countT); countT = setTimeout(() => { countEl.textContent = ''; }, 920);
      },
      hud(d) {
        putTime(MC.fmtTime(d.time));
        const p = Math.round(clamp(d.progress || 0, 0, 1) * 1000) / 10;
        if (p !== shownP) { shownP = p; run.style.transform = `translate3d(${p}%,0,0)`; if (!calm.matches) wheel.style.transform = `rotate(${p * 28}deg)`; }
      },
      meter(m) {
        if (!m) { if (meterOn) { meterOn = false; meterEl.classList.remove('on'); } return; }
        const c = clamp(m.charge || 0, 0, 1);
        meterEl.style.transform = `translate3d(${m.x.toFixed(1)}px,${m.y.toFixed(1)}px,0)`;
        if (Math.abs(c - meterC) > 0.004 || (c !== meterC && (c === 0 || c === 1))) {
          meterC = c; fill.style.strokeDashoffset = (100 - c * 100).toFixed(1);
          const k = c * 2, i = k < 1 ? 0 : 1, f = k - i, a = RAMP[i], b = RAMP[i + 1]; fill.style.stroke = `rgb(${a.map((v, j) => Math.round(v + (b[j] - v) * f)).join(',')})`;
        }
        if (c >= 0.99 !== meterFull) { meterFull = c >= 0.99; meterEl.classList.toggle('full', meterFull); }
        if (!meterOn) { meterOn = true; meterEl.classList.add('on'); }
      },
      // on foot or riding, and what the action button would do now
      gfx: setGfx,
      foot(on) { overlay.classList.toggle('afoot', on); jumpBtn.hidden = !on; },
      act(k) { if (k === can) return; can = k; actBtn.hidden = !ACTS[k]; if (ACTS[k]) { actTxt.textContent = ACTS[k]; actBtn.classList.toggle('quiet', k === 'hop'); } },
      // the thumbstick: where it is on screen, and where its knob sits (px from the middle), or null when let go
      padBox() { const r = padEl.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width / 2 }; },
      pad(k) { padEl.classList.toggle('on', !!k); padEl.classList.toggle('back', !!(k && k.back)); knob.style.transform = k ? `translate(${k.x.toFixed(1)}px,${k.y.toFixed(1)}px)` : ''; },
      setFull(on) { fullBtn.firstChild.firstChild.setAttribute('href', on ? '#i-unfull' : '#i-full'); fullBtn.setAttribute('aria-label', on ? 'Leave full screen' : 'Full screen'); },
      tally(got, of, hop) { tallyN.textContent = String(got); tallyOf.textContent = `/ ${of}`; if (hop) { tally.classList.remove('hop'); void tally.offsetWidth; tally.classList.add('hop'); } },
      place(name) { placeEl.textContent = name; placeEl.classList.remove('on'); void placeEl.offsetWidth; placeEl.classList.add('on'); },
      cheer(on) { party(on); if (on) hudEl.append(confetti); },
      toast(text) { toastEl.textContent = text; toastEl.classList.remove('on'); void toastEl.offsetWidth; toastEl.classList.add('on'); },
      hint(name) {
        if (!name || !HINTS[name]) { hintEl.classList.remove('on'); return; }
        hintEl.replaceChildren(gesture(name), label(HINTS[name])); hintEl.classList.add('on');
      },
      results(r) {
        const map = r.map || maps[sel], m = map && map.medals; resExtra.replaceChildren(...[r.key ? keyRow([{ id: r.key, have: true }]) : null, r.key ? label(`${MC.KEYS[r.key].name} Key! Find its gate in Free Roam`) : r.all ? label('Every race in this room is done!') : r.opens ? label(r.opens > 1 ? 'New races are open!' : 'A new race is open!') : null].filter(Boolean)); resExtra.hidden = !resExtra.childNodes.length;
        const onward = map && map.n && (r.opens || r.key); again.classList.toggle('red', !onward); again.classList.toggle('blue', !!onward); contBtn.classList.toggle('red', !!onward); contBtn.classList.toggle('blue', !onward); contBtn.classList.toggle('big', !!onward); again.classList.toggle('big', !onward); contBtn.style.order = onward ? -1 : '';
        resHead.textContent = r.isBest ? 'New best time!' : 'You made it!';
        resTime.textContent = MC.fmtTime(r.time);
        const med = medalIcon(r.medal); resMedal.replaceChildren(...(med ? [med] : [])); resMedal.hidden = !med;
        const goal = !m ? null : r.medal === 'gold' ? null : r.medal === 'silver' ? ['Gold', m.gold] : r.medal === 'bronze' ? ['Silver', m.silver] : ['Bronze', m.bronze];
        resNote.textContent = goal ? `${goal[0]} at ${MC.fmtTime(goal[1])}` : r.medal ? MEDALS[r.medal][3] : ''; resNote.hidden = !resNote.textContent;
        const best = r.best ?? r.time; resBest.textContent = MC.fmtTime(best); resFalls.textContent = String(r.falls ?? 0);
        resEl.prepend(confetti); party(r.isBest);
      },
      setSound,
      over() { overlay.classList.add('gone'); hudEl.classList.add('gone'); toastEl.classList.remove('on'); }, // past the line: nothing in front of the cheering mouse
      danger(k) { const v = Math.round(k * 20) / 20; if (v !== dangerK) { dangerK = v; dangerEl.style.opacity = v; dangerEl.classList.toggle('near', v > 0.6); } },
      // the map of a theme: the race picked, and the numbers on the buttons (placed every frame)
      atlas(d) {
        atHead.textContent = d.title; atKeys.replaceChildren(keyRow(d.keys), el('div', 'time', [icon('i-flag'), label(`${d.done} / ${d.of}`)])); atName.textContent = d.map.name; atBlurb.textContent = d.lock || d.map.blurb || ''; const has = d.best !== null && d.best !== undefined;
        atFoot.replaceChildren(wedges(d.map.level || 1, 5), play); atBest.replaceChildren(d.map.key && !has ? keyRow([{ id: d.map.key, have: true }]) : el('div', 'time', [has ? medalIcon(medalFor(d.map, d.best)) : null, label(has ? MC.fmtTime(d.best) : '')].filter(Boolean))); play.disabled = !!d.lock; play.firstChild.textContent = d.lock ? 'LOCKED' : 'START';
        atlasEl.style.setProperty('--key', d.map.key ? MC.KEYS[d.map.key].c : 'var(--tomato)');
      },
      mount(view) { marksEl.replaceChildren(view); },
      get selected() { return maps[sel] && maps[sel].id; },
    };
    return ui;
  };
})();
