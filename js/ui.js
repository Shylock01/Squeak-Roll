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
  // the three stars of a main race: bronze, silver, gold. rank = how many are won. A key race has no stars, only its key (keyMark)
  const RANKS = ['bronze', 'silver', 'gold'], rankOf = (kind) => RANKS.indexOf(kind) + 1;
  function starRow(rank, cls = '') {
    const e = el('div', 'stars ' + cls, RANKS.map((k, i) => { const s = icon('i-gem'), m = MEDALS[k]; s.style.setProperty('--m1', m[0]); s.style.setProperty('--m2', m[1]); s.style.setProperty('--m3', m[2]); s.classList.toggle('off', i >= rank); s.style.setProperty('--i', i); return s; }));
    e.setAttribute('role', 'img'); e.setAttribute('aria-label', rank ? `${MEDALS[RANKS[rank - 1]][3].replace('medal', 'star')}` : 'No star yet'); return e;
  }
  function medalFor(map, time) {
    const m = map && map.medals; if (!m || time === null || time === undefined) return null;
    return time <= m.gold ? 'gold' : time <= m.silver ? 'silver' : time <= m.bronze ? 'bronze' : null;
  }
  // the picture on a room's card
  const roomArt = (q) => { const T = (MC.themes || []).find((t) => t.id === String(q.id).replace('theme:', '')); const A = q.art || (T && T.art); if (A) { const s = svg('svg', { class: 'plan', viewBox: '0 0 88 88', 'aria-hidden': 'true' }); s.innerHTML = A; return s; } return roamArt(); };
  function roamArt() {
    const s = svg('svg', { class: 'plan', viewBox: '0 0 88 88', 'aria-hidden': 'true' }), p = (d, fill, o) => svg('path', { d, fill, ...o }), r = (x, y, w, h, fill, rx = 0) => svg('rect', { x, y, width: w, height: h, fill, rx });
    s.append(svg('clipPath', { id: 'planroam' }, r(0, 0, 88, 88, '#fff', 18)), svg('g', { 'clip-path': 'url(#planroam)' }, [r(0, 0, 88, 60, '#8fdcff'), r(0, 58, 88, 30, '#e9a862'), p('M0 70H88M0 80H88', 'none', { stroke: '#cf8a45', 'stroke-width': 2 }),
      r(8, 8, 24, 26, '#fff', 3), r(11, 11, 18, 20, '#4fb4ff', 1), p('M20 11V31M11 21H29', 'none', { stroke: '#fff', 'stroke-width': 2.5 }), r(56, 22, 32, 5, '#b5713a', 1), r(60, 9, 5, 13, '#ff3b41', 1), r(66, 6, 6, 16, '#3fa7ff', 1), r(73, 11, 5, 11, '#4fd08a', 1), r(80, 27, 5, 38, '#b5713a', 1),
      p('M4 76Q26 76 34 50H40V78H4Z', '#ff7a50', { stroke: '#2a1746', 'stroke-width': 2.5, 'stroke-linejoin': 'round' }), p('M40 52L78 74', 'none', { stroke: '#2a1746', 'stroke-width': 8, 'stroke-linecap': 'round' }), p('M40 52L78 74', 'none', { stroke: '#ffce0a', 'stroke-width': 4, 'stroke-linecap': 'round' }), use('i-cheese', { x: 25, y: 33, width: 15, height: 15 }), use('i-crumb', { x: 48, y: 36, width: 16, height: 15 })]));
    return s;
  }
  // the thumb showing a move: used by the race hints
  function gesture(kind) {
    const s = svg('svg', { class: 'g-' + kind, viewBox: '-37 -31 74 62', 'aria-hidden': 'true' });
    const arrow = (d) => svg('path', { d, fill: 'none', stroke: '#ff3b41', 'stroke-width': 5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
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
    if (kind === 'steer') s.append(rider('translate(36 94) rotate(24) scale(.9) translate(0 -40)'), thumb(73, 58, -6), line('M66 44H94M87 36L95 44L87 52', '#ff3b41'));
    if (kind === 'jump') s.append(line('M46 40V12M36 21L46 11L56 21', '#ff3b41', 6), rider('translate(46 54)', 'translate(0 5) scale(1.08 .7)'),
      svg('circle', { cx: 19, cy: 34, r: 11, fill: '#fff', stroke: '#fff', 'stroke-width': 9 }), svg('circle', { cx: 19, cy: 34, r: 11, fill: 'none', stroke: '#f0dcae', 'stroke-width': 5.5 }), svg('circle', { cx: 19, cy: 34, r: 11, fill: 'none', stroke: '#ff8a1f', 'stroke-width': 5.5, pathLength: 100, 'stroke-dasharray': '70 100', transform: 'rotate(-90 19 34)', 'stroke-linecap': 'round' }), thumb(74, 42, -6), line('M74 33V15M67 21L74 14L81 21', '#fff', 5));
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
    const logo = el('h1', 'logo'); logo.setAttribute('role', 'img'); logo.setAttribute('aria-label', 'Go! Go! Rolliko!');
    // every letter of the logo is a picture of its own, so that it can dance (cheap: the letters are drawn once and only moved). A path with a wide outline begins a new letter
    const letters = []; { const sy = document.getElementById('logo'), [X, Y, W, H] = sy.getAttribute('viewBox').split(/[ ,]+/).map(Number), sets = [];
      for (const p of sy.children) { if (+(p.getAttribute('stroke-width') || 0) >= 10 || !sets.length) sets.push([]); sets.at(-1).push(p); }
      for (const set of sets) {
        let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const p of set) p.getAttribute('d').match(/-?\d+\.?\d*/g).forEach((q, i) => { q = +q; if (i % 2) { b = Math.min(b, q); d = Math.max(d, q); } else { a = Math.min(a, q); c = Math.max(c, q); } });
        a -= 10; b -= 10; c += 10; d += 10; const s = svg('svg', { viewBox: `${a} ${b} ${c - a} ${d - b}`, 'aria-hidden': 'true' }, set.map((p) => p.cloneNode(true)));
        s.style.cssText = `left:${(a - X) / W * 100}%;top:${(b - Y) / H * 100}%;width:${(c - a) / W * 100}%;height:${(d - b) / H * 100}%`; letters.push({ s, top: d < -150 }); logo.append(s);
      }
      const n = letters.filter((q) => q.top).length; letters.forEach((q, i) => { q.i = q.top ? i % (n / 2) : i - n; q.word = q.top ? Math.floor(i / (n / 2)) : 2; }); }
    // very small steps to the beat: "Go!" on one, "Go!" on two, and ROLLIKO! sways along, with a little wave through it every fourth bar. beat: position in the song, or null (then he only breathes)
    let danceK = 0, danceOn = false, danceT = 0;
    function dance(beat, t, dt) {
      if (calm.matches) return; const live = beat !== null; if (live !== danceOn) { danceOn = live; danceK = 0; } danceT = live ? beat : t * 1.1; danceK += ((live ? 1 : 0.55) - danceK) * Math.min(1, dt * 2.5);
      const u = logo.clientWidth / 331 * danceK, hop = (x) => (x > 0 && x < 0.62 ? Math.sin((x / 0.62) * Math.PI) : 0), dip = (x) => (x > 0.6 && x < 0.95 ? Math.sin(((x - 0.6) / 0.35) * Math.PI) : 0);
      for (const q of letters) { let y, r, sy;
        if (q.top) { const x = (danceT + 2 - q.word - q.i * 0.07) % 2, h = hop(x); y = -2.6 * h; r = Math.sin((danceT - q.i * 0.15) * Math.PI) * 0.9; sy = 0.022 * h - 0.02 * dip(x); }
        else { const w = danceT - q.i * 0.13, x = (danceT % 16) - 14 - q.i * 0.13, h = hop(x); y = -0.9 * (0.5 - 0.5 * Math.cos(w * 2 * Math.PI)) - 2.6 * h; r = Math.sin(w * Math.PI) * 0.8; sy = 0.008 * Math.cos(w * 2 * Math.PI) + 0.02 * h - 0.018 * dip(x); }
        q.s.style.transform = `translate3d(0,${(y * u).toFixed(2)}px,0) rotate(${(r * danceK).toFixed(2)}deg) scale(${(1 - sy * 0.6 * danceK).toFixed(4)},${(1 + sy * danceK).toFixed(4)})`; }
    }
    const rail = shield(el('div', 'rail')); rail.setAttribute('role', 'group'); rail.setAttribute('aria-label', 'Choose a room');
    // the keys of a theme, in colour once they are won
    const keyRow = (keys) => el('div', 'keys', keys.map((k) => { const s = svg('svg', { viewBox: '0 0 24 34', role: 'img', 'aria-label': `${MC.KEYS[k.id].name} key${k.have ? '' : ', not won yet'}`, class: k.have ? '' : 'no' }, use('i-key')); s.style.color = k.have ? MC.KEYS[k.id].c : '#d8c49a'; return s; }));
    // the key of a key race: faint until it is won, then solid with a black check mark
    const keyMark = (id, have, cls = '') => { const e = el('div', 'keymark ' + cls, [keyRow([{ id, have: true }]), have ? svg('svg', { class: 'tick', viewBox: '0 0 24 22', 'aria-hidden': 'true' }, svg('path', { d: 'M3.500 12.500 9 18 20.500 4.500', fill: 'none', stroke: '#1a1420', 'stroke-width': 4.500, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })) : null].filter(Boolean)); e.classList.toggle('off', !have); e.setAttribute('role', 'img'); e.setAttribute('aria-label', `${MC.KEYS[id].name} key, ${have ? 'won' : 'not won yet'}`); return e; };
    const wedges = (lvl, of) => { const w = el('div', 'wedges'); w.setAttribute('role', 'img'); w.setAttribute('aria-label', `Difficulty ${lvl} of ${of}`); for (let k = 1; k <= of; k++) w.append(icon('i-wedge', k <= lvl ? '' : 'no')); return w; };
    // one card per room: swipe to the room, tap its card and its map opens
    const cards = maps.map((m, i) => {
      if (m.soon) { // the next room: grey, only says when it comes
        const c = el('button', 'card room soon', [roomArt(m), el('h3', '', m.name), el('p', '', m.blurb || ''), el('div', 'open', [el('b', '', 'COMING SOON'), el('span', '', m.soon)])]); c.type = 'button'; c.setAttribute('aria-disabled', 'true'); c.setAttribute('aria-label', `${m.name}, coming soon: ${m.soon}`);
        c.addEventListener('click', (e) => { e.stopPropagation(); if (now !== 'menu') return; if (Math.abs(centre(i) - rail.scrollLeft) < 40) { call('onSoon'); c.classList.remove('nope'); void c.offsetWidth; c.classList.add('nope'); } else choose(i); }); return c;
      }
      const facts = el('div', 'foot'), c = el('button', 'card room', [roomArt(m), el('h3', '', m.name), el('p', '', m.blurb || ''), facts, el('div', 'open', [el('b', '', 'PLAY')])]); c.type = 'button'; c.setAttribute('aria-label', `Open ${m.name}`); c.facts = facts;
      c.addEventListener('click', (e) => { e.stopPropagation(); if (now !== 'menu') return; const here = Math.abs(centre(i) - rail.scrollLeft) < 40; choose(i, here); if (here) call('onStart', m.id); }); return c;
    });
    rail.append(...cards);
    const pips = el('div', 'pips', maps.map(() => el('i'))); pips.hidden = maps.length < 2; pips.setAttribute('aria-hidden', 'true');
    const howBtn = btn('round corner ask', icon('i-ask'), () => openHow(true)); howBtn.setAttribute('aria-label', 'How to play');
    const gearBtn = btn('round corner gear', icon('i-gear'), () => openSet(true)); gearBtn.setAttribute('aria-label', 'Settings');
    const fullBtn = btn('round corner full', icon('i-full'), () => call('onFull')); fullBtn.hidden = !opts.canFull; fullBtn.setAttribute('aria-label', 'Full screen');
    const dressBtn = btn('yellow', label('Customize'), () => openTab(tab));
    const menuEl = el('section', 'screen menu', [el('div', 'version', MC.VERSION ? `v${MC.VERSION}` : ''), logo, soundBtn('round corner'), howBtn, gearBtn, fullBtn, el('div', 'dock', [el('div', 'pick' + (maps.length < 2 ? ' one' : ''), [rail, pips]), el('div', 'acts', [dressBtn])])]);

    function mark() {
      cards.forEach((c, i) => { const on = i === sel; c.classList.toggle('on', on); c.tabIndex = on ? 0 : -1; pips.children[i].className = on ? 'on' : ''; });
    }
    const centre = (i) => { const c = cards[i]; return c ? c.offsetLeft + c.offsetWidth / 2 - rail.clientWidth / 2 : 0; };
    let gliding = 0;
    function choose(i, swiped) {
      i = clamp(i, 0, cards.length - 1); const changed = i !== sel; sel = i; mark();
      if (!swiped) { gliding = performance.now() + 700; rail.scrollTo({ left: centre(i), behavior: calm.matches ? 'auto' : 'smooth' }); }
      if (changed && !maps[i].soon) call('onSelect', maps[i].id);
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
    function fillCards() { cards.forEach((c, i) => { if (maps[i].soon) return; const q = maps[i].tally(); c.facts.replaceChildren(keyRow(q.keys), el('div', 'time', [icon('i-flag'), label(`${q.n} / ${q.of}`)]), el('div', 'time', [icon('i-crumb'), label(q.crumbs)])); }); }
    const rooms = opts.rooms || []; let ROAM = rooms[0], roaming = false; // the room he explores, and whether he does

    // ---- customize ----
    const shut = (q) => ((q.unlock || q.gold) && opts.locked ? opts.locked(q) : null); // not won yet: { have, of, room, gold }
    const howTo = (w) => (w.gold ? `Gold in all ${w.of} main races of ${w.room}: ${w.have} / ${w.of}` : `Find all crumbs of ${w.room}: ${w.have} / ${w.of}`);
    const RACK = [['fur', 'Hair', MC.FURS || []], ['acc', 'Clothes', MC.ACCESSORIES || []], ['wheel', 'Wheel', MC.WHEELS || []], ['trail', 'Trails', MC.TRAILS || []]], look = opts.look || {};
    let tab = 'fur'; const tabs = {}, racks = {}, worn = el('p', 'worn'); worn.setAttribute('role', 'status');
    const tabRow = el('div', 'tabs', RACK.map(([k, name]) => { const b = tabs[k] = shield(el('button', '', name)); b.type = 'button'; b.setAttribute('role', 'tab'); b.addEventListener('click', () => { if (tab !== k) openTab(k); }); return b; })); tabRow.setAttribute('role', 'tablist');
    for (const [k, name, list] of RACK) {
      const g = racks[k] = el('div', 'rack'); g.setAttribute('role', 'radiogroup'); g.setAttribute('aria-label', name);
      g.items = list.map((q) => {
        const cv = el('canvas'), b = shield(el('button', 'tile', cv)); cv.setAttribute('aria-hidden', 'true'); if (q.fur) b.style.background = q.fur;
        b.type = 'button'; b.q = q; b.cv = cv; b.setAttribute('role', 'radio'); b.setAttribute('aria-label', q.name);
        if (q.unlock || q.gold) b.append(b.lock = svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, [svg('path', { d: 'M7.500 11V8a4.500 4.500 0 0 1 9 0v3', fill: 'none', stroke: 'currentColor', 'stroke-width': 2.600 }), svg('rect', { x: 5, y: 10.500, width: 14, height: 10, rx: 2.600, fill: 'currentColor' })]));
        b.addEventListener('click', () => {
          if (performance.now() < quiet || dragged) return; if (shut(q)) { call('onSoon'); /* denied: it only shakes */ b.classList.remove('nope'); void b.offsetWidth; b.classList.add('nope'); worn.textContent = howTo(shut(q)); worn.classList.add('how'); return; }
          call('onDress', k, q.id); wear();
        }); g.append(b); return b;
      });
    }
    // two rows show; dragging brings the others (a finger scrolls by itself, a mouse is helped here). The bar at the side says that there is more
    const thumb = el('i'), bar = el('div', 'rackbar', thumb), slid = () => { const g = racks[tab], all = g.scrollHeight, see = g.clientHeight; bar.style.display = all - see > 4 ? '' : 'none'; thumb.style.height = `${(100 * see) / all}%`; thumb.style.top = `${(100 * g.scrollTop) / all}%`; };
    const rackBox = el('div', 'rackbox', [...Object.values(racks), bar]); let dragged = false, drag = null;
    for (const g of Object.values(racks)) { g.addEventListener('scroll', slid, { passive: true }); g.addEventListener('pointerdown', (e) => { dragged = false; if (e.pointerType === 'mouse' && !e.button) drag = { g, y: e.clientY, from: g.scrollTop }; }, true); }
    addEventListener('pointermove', (e) => { if (!drag) return; const d = e.clientY - drag.y; if (!dragged && Math.abs(d) < 6) return; dragged = true; drag.g.classList.add('drag'); drag.g.scrollTop = drag.from - d; }, true);
    for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { if (!drag) return; const { g } = drag, top = g.scrollTop; drag = null; if (!dragged) return; const step = rowStep(g); g.scrollTo({ top: Math.round(top / step) * step, behavior: 'smooth' }); setTimeout(() => { g.classList.remove('drag'); dragged = false; }, 320); }, true);
    const rowStep = (g) => { const y0 = g.items[0].offsetTop, b = g.items.find((q) => q.offsetTop > y0 + 4); return b ? b.offsetTop - y0 : 1; };
    const toWorn = () => { const g = racks[tab], b = g.items.find((q) => q.q.id === look[tab]); if (b && g.clientHeight) g.scrollTop = Math.max(0, b.offsetTop - g.items[0].offsetTop - rowStep(g)); slid(); }; // what he wears is in sight when a tab opens
    if (globalThis.ResizeObserver) new ResizeObserver(slid).observe(rackBox);
    const doneBtn = btn('big green', label('Done'), () => { call('onMenu'); });
    const customEl = el('section', 'screen custom', [el('h2', 'puffy', 'Customize'), shield(el('div', 'sheet closet', [tabRow, rackBox, worn, doneBtn]))]);
    const drawn = {};
    function wear() {
      for (const [k] of RACK) { tabs[k].setAttribute('aria-selected', k === tab); racks[k].hidden = k !== tab; for (const b of racks[k].items) { const on = b.q.id === look[k], w = shut(b.q); b.setAttribute('aria-checked', on); if (b.lock) { b.classList.toggle('shut', !!w); b.lock.style.display = w ? '' : 'none'; b.setAttribute('aria-disabled', !!w); b.setAttribute('aria-label', w ? `Locked. ${howTo(w)}` : b.q.name); } if (on && k === tab) { worn.textContent = b.q.name; worn.classList.remove('how'); } } }
      const key = (tab === 'acc' ? look.fur : 'x') + racks[tab].items.map((b) => (shut(b.q) ? 1 : 0)).join(''); // hats are modelled on a mouse of the chosen colour
      if (drawn[tab] !== key) { drawn[tab] = key; for (const b of racks[tab].items) call('onSnap', tab, b.q.id, b.cv, !!shut(b.q)); }
    }
    function openTab(k) { tab = k; call('onCustom', k); wear(); toWorn(); }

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
    const nth = (n) => ['', '1st', '2nd', '3rd'][n] || n + 'th', rankEl = el('div', 'rank puffy'); heartEl = el('div', 'hearts'); const tagEl = el('div', 'gametag'); let tagT = null, rankN = 0, heartN = null; const hudEl = el('section', 'screen hud', [resetBtn, clock, heartEl, tagEl, way, rankEl, tally, hudKeys, placeEl, pauseBtn]);
    function putTime(text) {
      if (text === shown) return;
      if (text.length !== cells.length) { while (cells.length < text.length) { const c = el('i', '', '0'); clock.prepend(c); cells.unshift(c); } while (cells.length > text.length) cells.shift().remove(); shown = ' '.repeat(text.length); }
      for (let i = 0; i < text.length; i++) if (text[i] !== shown[i]) cells[i].firstChild.data = text[i];
      shown = text;
    }

    // ---- charge meter ----
    const fill = svg('circle', { class: 'fill', cx: 29, cy: 29, r: 21.5, fill: 'none', 'stroke-width': 9, pathLength: 100, transform: 'rotate(-90 29 29)', stroke: '#22c65e' });
    const meterArrow = use('i-jump', { x: 18, y: 17.5, width: 22, height: 22, style: 'color:#2a1746' });
    const meterEl = el('div', 'meter', svg('svg', { viewBox: '0 0 58 58' }, [svg('circle', { cx: 29, cy: 31.500, r: 27, fill: '#2a1746', opacity: 0.25 }), svg('circle', { cx: 29, cy: 29, r: 28, fill: '#fff6dd' }), svg('circle', { cx: 29, cy: 29, r: 21.5, fill: 'none', stroke: '#f0cd8f', 'stroke-width': 9 }), fill, meterArrow]));
    meterEl.setAttribute('aria-hidden', 'true');
    const RAMP = [[34, 198, 94], [255, 206, 10], [255, 59, 65]];
    let meterOn = false, meterFull = false, meterC = -1;

    // ---- countdown, hint ---- (no text bubbles during play: his decision, 1.8.11)
    const countEl = el('div', 'screen count'); countEl.setAttribute('aria-live', 'assertive');
    const COUNT = { 3: ['3', '#22c65e'], 2: ['2', '#ffce0a'], 1: ['1', '#ff8a1f'], 0: ['GO!', '#ff3b41'] };
    let countT = 0;
    const HINTS = { hold: 'Hold the circle to roll', steer: 'Drag left or right to lean', jump: 'Slide up, then let go to jump' };
    const hintEl = el('div', 'hint'); hintEl.setAttribute('role', 'status');
    let redWas = 0; const knob = el('div', 'knob', svg('svg', { viewBox: '0 0 58 58' }, svg('path', { d: 'M29 41V18M18.5 27.500L29 17L39.500 27.500', fill: 'none', stroke: '#2a1746', 'stroke-width': 6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }))), chev = (r) => svg('path', { d: 'M-8 5L0-3L8 5', transform: `rotate(${r}) translate(0 -46)`, fill: 'none', stroke: '#fff', 'stroke-width': 5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    const padEl = el('div', 'pad', [svg('svg', { viewBox: '-66 -66 132 132', 'aria-hidden': 'true' }, [svg('path', { class: 'rim ride', d: 'M54 -32.500A62.800 62.800 0 1 1 -54 -32.500C-43 -52 -31 -66 -24 -86A25 25 0 0 1 24 -86C31 -66 43 -52 54 -32.500Z' }), svg('circle', { class: 'rim walk', r: 63 }), use('i-jump', { class: 'ride', x: -14, y: -94, width: 28, height: 28, style: 'color:#fff' }), svg('g', { class: 'walk' }, chev(0)), chev(90), svg('g', { class: 'down' }, chev(180)), chev(270)]), knob]); padEl.hidden = true;
    // two more buttons for Free Roam: jump (on foot) and the one that does whatever is at hand
    const quick = (cls, kids, name) => { const b = shield(el('button', 'btn round ' + cls, kids)); b.type = 'button'; b.addEventListener('pointerdown', (e) => { e.preventDefault(); call(name); }); b.addEventListener('keydown', (e) => { if (e.key === 'Enter') call(name); }); return b; };
    const hand = svg('svg', { viewBox: '-22 -10 58 72', 'aria-hidden': 'true' }, use('thumb')), actTxt = el('span', 'cap'), jumpCap = el('span', 'cap', 'Jump'), jumpIcon = icon('i-jump'), jumpBtn = quick('yellow leap', [jumpIcon, jumpCap], 'onJump'), actBtn = quick('green act', [hand, actTxt], 'onAct');
    const handy = el('div', 'handy', [actBtn, jumpBtn]); jumpBtn.hidden = actBtn.hidden = true; const ACTS = { wheel: 'Get on', climb: 'Climb', hop: 'Hop off', drop: 'Let go' }; let can = null;
    const goBtn = quick('green gobtn', [label('Go!')], 'onGo'); goBtn.hidden = true; padEl.append(goBtn);
    const overlay = el('div', 'screen', [padEl, handy, meterEl, hintEl]);

    // ---- pause ----
    const resumeBtn = btn('big green', label('Resume'), () => call('onResume'));
    const findsEl = el('div', 'finds'), restartTxt = label('Restart'), homeTxt = label('Main menu');
    const pauseEl = el('section', 'screen veil pause', el('div', 'sheet', [el('h2', 'puffy', 'Paused'), findsEl, el('div', 'stack', [resumeBtn,
      el('div', 'two', [btn('blue', restartTxt, () => call(roaming ? 'onHome' : 'onRestart')), btn('blue', homeTxt, () => call('onMenu'))]), el('div', 'two', [soundBtn('blue', true), btn('blue', label('Settings'), () => openSet(true))])])]));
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
    const fpsBtns = [[60, '60, cooler'], [120, '120, smoother']].map(([k, name]) => { const b = shield(el('button', '', name)); b.type = 'button'; b.k = k; b.setAttribute('role', 'radio'); b.addEventListener('click', () => { setFps(k); call('onFps', k); }); return b; });
    function setFps(k) { for (const b of fpsBtns) { const on = b.k === (k > 60 ? 120 : 60); b.setAttribute('aria-checked', on); b.setAttribute('aria-selected', on); } } setFps(opts.fps || 60);
    const fpsRow = el('div', 'tabs sides', fpsBtns); fpsRow.setAttribute('role', 'radiogroup'); fpsRow.setAttribute('aria-label', 'Frame rate'); const fpsOpt = el('div', '', [el('h3', '', 'Frame rate'), fpsRow]);
    const viewRow = el('div', 'tabs sides views', viewBtns); viewRow.setAttribute('role', 'radiogroup'); viewRow.setAttribute('aria-label', 'Camera distance');
    const viewOpt = el('div', '', [el('h3', '', 'Free Roam camera'), viewRow]);
    const sideRow = el('div', 'tabs sides', sideBtns), setDone = btn('big green', label('Done'), () => openSet(false)); sideRow.setAttribute('role', 'radiogroup'); sideRow.setAttribute('aria-label', 'Thumbstick side');
    const setEl = el('section', 'screen veil settings', el('div', 'sheet', [el('h2', 'puffy', 'Settings'), el('div', 'opts', [gfxOpt, fpsOpt, viewOpt, el('div', '', [el('h3', '', 'Thumbstick side'), sideRow, el('p', '', 'The other buttons go on the opposite side. Upright, the stick stays in the middle.')])]), setDone, el('p', 'credit', 'Instrument recordings: VCSL (CC0) and FluidR3 GM by Frank Wen (CC BY 3.0)')]));
    dialog(setEl, 'Settings'); setEl.hidden = true; setSide(side);
    function openSet(on) { // from the main menu or the pause sheet
      const menu = now === 'menu'; viewOpt.hidden = !roaming && !menu; // races have one fixed view
      setEl.hidden = !on; if (menu) { menuEl.inert = on; if (on) attend(setEl.firstChild, setDone); else if (keyed) gearBtn.focus({ preventScroll: true }); return; }
      pauseEl.hidden = on; if (on) attend(setEl.firstChild, setDone); else attend(pauseEl.firstChild, resumeBtn); }

    // ---- results ----
    const resHead = el('h2', 'puffy'), resMedal = el('div'), resTime = el('div', 'n'), resNote = el('p'), resGoal = el('div', 'goal'), resBest = el('dd'), resFalls = el('dd');
    const confetti = el('div', 'confetti'); confetti.setAttribute('aria-hidden', 'true');
    const againTxt = label('Play again'), again = btn('big red', againTxt, () => call('onRestart')), contTxt = label('Choose map'), contBtn = btn('blue', contTxt, () => call('onMenu')), resExtra = el('div', 'won'), resFacts = el('dl', 'facts');

    // ---- before a side race: how it is won and what is different about it ----
    const brKey = el('div', 'brkey'), brName = el('h2', 'puffy'), brWin = el('p'), brTwist = el('p'), brGo = btn('big red', label("Let's go!"), () => call('onReady'));
    const briefEl = el('section', 'screen veil brief', el('div', 'sheet', [el('div', 'brtop', [brKey, el('div', '', [el('div', 'brtag', 'Key race'), brName])]), el('div', 'brbox', [el('h3', '', 'How to win'), brWin]), el('div', 'brbox alt', [el('h3', '', "What's different"), brTwist]), el('div', 'stack', [brGo, btn('blue', label('Room map'), () => call('onMenu'))])]));

    // ---- the map of a theme ----
    const marksEl = el('div', 'marks'), atHead = el('h2', 'puffy'), atKeys = el('div', 'atkeys'), atName = el('h3'), atBlurb = el('p'), atFoot = el('div', 'foot');
    const homeBtn = btn('round corner home', icon('i-next'), () => call('onHome')); homeBtn.setAttribute('aria-label', 'Main menu');
    const play = btn('red go', label('START'), () => call('onPlay')), atBest = el('div', 'atbest');
    const atlasEl = el('section', 'screen atlas', [marksEl, homeBtn, el('div', 'athead', [atHead, atKeys]), el('div', 'dock', shield(el('div', 'card atcard', [el('div', 'attop', [atName, atBest]), atBlurb, atFoot])))]);
    const resSheet = shield(el('div', 'sheet', [resHead, resMedal, el('div', 'final', [el('div', '', [resTime, resNote])]), resGoal, resExtra,
      resFacts,
      el('div', 'stack', [again, contBtn])]));
    resFacts.append(el('div', '', [el('dt', '', 'Best time'), resBest]), el('div', '', [el('dt', '', 'Falls'), resFalls]));
    const resEl = el('section', 'screen results', [confetti, resSheet]);
    const PARTY = ['#ff3b41', '#ffce0a', '#22c65e', '#ffffff', '#ff8a1f', '#ff9db0'];
    function party(on) {
      confetti.textContent = ''; if (!on || calm.matches) return;
      for (let i = 0; i < 38; i++) {
        const c = el('i'), r = Math.random; c.style.left = r() * 100 + '%'; c.style.background = PARTY[i % PARTY.length];
        c.style.animationDuration = 2.4 + r() * 2 + 's'; c.style.animationDelay = r() * 1.6 + 's'; c.style.setProperty('--x', r() * 120 - 60 + 'px'); c.style.setProperty('--r', r() * 900 - 450 + 'deg'); confetti.append(c);
      }
    }

    // ---- all crumbs of a room found: what he has won ----
    const rwRoom = el('p'), rwPair = el('div', 'pair'), rwGo = btn('big green', label('Wear them!'), () => call('onWear', rwEl.won));
    const rwEl = el('section', 'screen veil reward', el('div', 'sheet', [el('h2', 'puffy', 'You did it!'), rwRoom, rwPair, el('div', 'stack', [rwGo, btn('blue', label('Later'), () => call('onResume'))])])); dialog(rwEl, 'A reward'); rwEl.hidden = true;
    const screens = { menu: menuEl, hud: hudEl, pause: pauseEl, results: resEl, custom: customEl, atlas: atlasEl, brief: briefEl };
    for (const k in screens) screens[k].hidden = true;
    const dangerEl = el('div', 'danger'); let dangerK = 0; hudEl.prepend(dangerEl);
    root.append(atlasEl, hudEl, overlay, countEl, briefEl, menuEl, customEl, howEl, resEl, pauseEl, rwEl, setEl);

    // ---- keys ----
    document.addEventListener('keydown', (e) => {
      if (!howEl.hidden) { if (e.key === 'Escape') { e.stopPropagation(); openHow(false); } if (e.key === 'Tab') { e.preventDefault(); howClose.focus(); } return; }
      if (!setEl.hidden) { if (e.key === 'Escape') { e.stopPropagation(); openSet(false); } if (e.key === 'Tab') { const b = [...setEl.querySelectorAll('button')].filter((q) => q.offsetParent), at = b.indexOf(document.activeElement); if (at === -1 || (e.shiftKey ? at === 0 : at === b.length - 1)) { e.preventDefault(); b[e.shiftKey ? b.length - 1 : 0].focus(); } } return; }
      if (now === 'menu') {
        const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (d) { e.preventDefault(); choose(sel + d); if (document.activeElement && cards.includes(document.activeElement)) cards[sel].focus({ preventScroll: true }); }
        else if (e.key === 'Enter' && (!document.activeElement || document.activeElement === document.body || cards.includes(document.activeElement))) { e.preventDefault(); call(maps[sel].soon ? 'onSoon' : 'onStart', maps[sel].id); }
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
        const at = opts.where ? opts.where() : 'race'; homeTxt.textContent = contTxt.textContent = 'Room map'; atlasEl.hidden = name !== 'atlas'; if (name === 'atlas' || name === 'race' || name === 'count') { roaming = at === 'roam' && name !== 'atlas'; ROAM = rooms.find((q) => q.id === opts.room()) || ROAM; } menuEl.hidden = name !== 'menu'; customEl.hidden = name !== 'custom'; hudEl.hidden = !(name === 'count' || name === 'race' || name === 'pause'); pauseEl.hidden = name !== 'pause'; resEl.hidden = name !== 'results';
        overlay.classList.remove('gone'); hudEl.classList.remove('gone'); hudEl.inert = name === 'pause'; menuEl.inert = false; howEl.hidden = true; setEl.hidden = true;
        if (name !== 'race' && name !== 'count') { clearTimeout(countT); countEl.textContent = ''; ui.meter(null); }
        if (name === 'menu' || name === 'results' || name === 'pause') ui.hint(null);
        if (name !== 'results') confetti.textContent = '';
        if (name !== 'race' && name !== 'pause') ui.danger(0);
        if (name === 'count' && from !== 'pause') ui.hud({ time: 0, progress: 0 });
        if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
        if (name === 'menu') { fillCards(); mark(); recentre(); }
        const inRoam = roaming && name !== 'menu'; hudEl.classList.toggle('roaming', inRoam); restartTxt.textContent = inRoam ? 'Home' : 'Restart'; if (inRoam) homeTxt.textContent = 'Map'; findsEl.hidden = !inRoam; if (!inRoam) placeEl.classList.remove('on');
        if (inRoam) findsEl.replaceChildren(icon('i-crumb'), label(`${opts.crumbs(ROAM.id)} / ${ROAM.crumbs}`)); const keys = inRoam && opts.keys ? opts.keys(ROAM.id) : []; if (inRoam) hudKeys.replaceChildren(keyRow(keys)); hudKeys.hidden = !keys.length;
        rwEl.hidden = name !== 'reward'; if (name === 'reward') attend(rwEl.firstChild, rwGo); briefEl.hidden = name !== 'brief'; if (name === 'brief') attend(briefEl.firstChild, brGo);
        if (name === 'pause') attend(pauseEl.firstChild, resumeBtn);
        if (name === 'results') { quiet = performance.now() + 350; attend(resSheet, again); }
      },
      count(n) {
        const c = COUNT[n]; if (!c) { countEl.textContent = ''; return; }
        const go = n === 0, t = (extra) => { const x = svg('text', { x: 200, y: 180, 'font-weight': 700, ...extra }); x.textContent = c[0]; return x; };
        const s = svg('svg', { viewBox: '0 0 400 230', 'aria-hidden': 'true' }, svg('g', { class: 'pop' + (go ? ' go' : '') }, [
          t({ fill: '#2a1746', stroke: '#2a1746', 'stroke-width': 36, transform: 'translate(0 8)' }), t({ fill: '#2a1746', stroke: '#2a1746', 'stroke-width': 36 }), t({ fill: '#fff', stroke: '#fff', 'stroke-width': 24 }), t({ fill: c[1] })]));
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
      foot(on, sideways = false, jump = true, word = 'Jump') { jumpCap.textContent = word; jumpIcon.classList.toggle('down', word === 'Drop'); overlay.classList.toggle('afoot', on); overlay.classList.toggle('sideways', on && sideways); jumpBtn.hidden = !on || !jump; },
      act(k) { if (k === can) return; can = k; actBtn.hidden = !ACTS[k]; if (ACTS[k]) { actTxt.textContent = ACTS[k]; actBtn.classList.toggle('quiet', k === 'hop'); } },
      // the thumbstick: where it is on screen, and where its knob sits (px from the middle), or null when let go
      padBox() { const r = padEl.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width / 2 }; },
      asks(on) { if (goBtn.hidden !== on) return; goBtn.hidden = !on; padEl.classList.toggle('asks', on); handy.classList.toggle('asks', on); }, // a race that waits for him: a big Go! in place of the stick
      // the drop round the stick: 0 as always .. 1 red, about to topple; `flash`: the light half of a blink
      tipping(k, flash) {
        const key = flash ? -1 : Math.round(k * 50); if (key === redWas) return; redWas = key; const r = padEl.querySelector('.rim.ride').style, m = (a, b) => Math.round(a + (b - a) * k);
        r.transition = 'none'; if (flash) { r.fill = 'rgba(255, 247, 223, .75)'; r.stroke = '#fff'; } else if (!key) r.fill = r.stroke = r.transition = ''; else { r.fill = `rgba(${m(42, 255)}, ${m(23, 40)}, ${m(70, 48)}, ${(0.32 + 0.5 * k).toFixed(2)})`; r.stroke = `rgb(255, ${m(255, 96)}, ${m(255, 92)})`; }
      },
      pad(k) { padEl.classList.toggle('on', !!k); padEl.classList.toggle('back', !!(k && k.back)); knob.style.transform = k ? `translate(${k.x.toFixed(1)}px,${k.y.toFixed(1)}px)` : ''; },
      setFull(on) { fullBtn.firstChild.firstChild.setAttribute('href', on ? '#i-unfull' : '#i-full'); fullBtn.setAttribute('aria-label', on ? 'Leave full screen' : 'Full screen'); },
      tally(got, of, hop) { tallyN.textContent = String(got); tallyOf.textContent = `/ ${of}`; if (hop) { tally.classList.remove('hop'); void tally.offsetWidth; tally.classList.add('hop'); } },
      place(name, done) { placeEl.textContent = name; if (done) { const s = svg('svg', { class: 'tick', viewBox: '0 0 32 32', role: 'img', 'aria-label': 'all crumbs found' }); s.innerHTML = '<circle cx="16" cy="16" r="13.500" fill="#22c65e" stroke="#2a1746" stroke-width="3"/><path d="M10 16.600 14.300 20.800 22.200 12" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>'; placeEl.append(s); } placeEl.classList.remove('on'); void placeEl.offsetWidth; placeEl.classList.add('on'); },
      blink() { const b = el('div', 'blink'); hudEl.append(b); setTimeout(() => b.remove(), 700); },
      cheer(on) { party(on); if (on) hudEl.append(confetti); },
      wantKey(id) { const s = [...hudKeys.querySelectorAll('svg')][Object.keys(MC.KEYS).indexOf(id)]; if (!s) return; s.style.color = MC.KEYS[id].c; s.classList.remove('want'); void s.getBoundingClientRect(); s.classList.add('want'); setTimeout(() => { s.classList.remove('want'); if (s.classList.contains('no')) s.style.color = '#d8c49a'; }, 1500); },
      hint(name) {
        if (!name || !HINTS[name]) { hintEl.classList.remove('on'); return; }
        hintEl.replaceChildren(gesture(name), label(HINTS[name])); hintEl.classList.add('on');
      },
      results(r) {
        resFacts.hidden = resTime.hidden = !!r.lost; againTxt.textContent = r.lost ? 'Try again' : 'Play again'; resEl.classList.toggle('lost', !!r.lost);
        if (r.lost) { resHead.textContent = 'Oh no!'; resExtra.hidden = resMedal.hidden = resGoal.hidden = true; resNote.hidden = false; resNote.textContent = r.why + (r.place ? ` You were ${nth(r.place)}.` : ''); again.className = 'btn big red'; contBtn.className = 'btn blue'; contBtn.style.order = ''; resEl.prepend(confetti); party(false); return; }
        const map = r.map || maps[sel], m = map && !map.key && map.medals; resExtra.replaceChildren(...[r.key ? label(`${MC.KEYS[r.key].name} Key! Find its gate in Free Roam`) : r.all ? label('Every race in this room is done!') : r.opens ? label(r.opens > 1 ? 'New races are open!' : 'A new race is open!') : null, r.golds && !r.key && !r.opens ? label(r.golds.n < r.golds.of ? `Gold in ${r.golds.n} of ${r.golds.of} main races` : 'Gold in every main race!') : null].filter(Boolean)); resExtra.hidden = !resExtra.childNodes.length;
        if (map && (map.drums || map.party)) { resFacts.hidden = resTime.hidden = true; } const onward = map && map.n && (r.opens || r.key); again.classList.toggle('red', !onward); again.classList.toggle('blue', !!onward); contBtn.classList.toggle('red', !!onward); contBtn.classList.toggle('blue', !onward); contBtn.classList.toggle('big', !!onward); again.classList.toggle('big', !onward); contBtn.style.order = onward ? -1 : '';
        resHead.textContent = r.key && map && map.cheer ? map.cheer : r.isBest ? 'New best time!' : 'You made it!';
        resTime.textContent = MC.fmtTime(r.time);
        const rank = m ? rankOf(medalFor(map, r.best ?? r.time)) : 0, next = m && RANKS[rank]; resMedal.className = 'resstars'; resMedal.replaceChildren(map && map.key ? keyMark(map.key, true, 'big') : starRow(rank, 'big')); resMedal.hidden = !m && !(map && map.key); resNote.textContent = ''; resNote.hidden = true;
        // what the next star takes
        resGoal.hidden = !next; if (next) { const g = icon('i-gem'), c = MEDALS[next]; ['--m1', '--m2', '--m3'].forEach((k, i) => g.style.setProperty(k, c[i])); resGoal.replaceChildren(g, el('span', '', [el('b', '', next[0].toUpperCase() + next.slice(1)), `: ${MC.fmtTime(m[next])}`])); }
        if (map && map.drums) { resHead.textContent = r.time ? 'You rocked it!' : 'Perfect show!'; resNote.hidden = false; resNote.textContent = r.time ? `You lost ${r.time === 1 ? 'one heart' : 'two hearts'}.` : 'Not hit even once!'; }
        if (map && map.party) { resHead.textContent = map.cheer || 'You did it!'; resNote.hidden = false; resNote.textContent = r.note || ''; }
        const best = r.best ?? r.time; resBest.textContent = MC.fmtTime(best); resFalls.textContent = String(r.falls ?? 0);
        resEl.prepend(confetti); party(r.isBest);
      },
      setSound, dance,
      over() { overlay.classList.add('gone'); hudEl.classList.add('gone'); }, // past the line: nothing in front of the cheering mouse
      rank(n, of) { if (n === rankN) return; rankN = n; rankEl.textContent = n ? nth(n) : ''; rankEl.classList.toggle('first', n === 1); if (n && of) rankEl.append(el('small', '', ` / ${of}`)); }, // his place among the marbles
      tag(q) { const s = q ? JSON.stringify(q) : null; if (s === tagT) return; tagT = s; hudEl.classList.toggle('party', !!q); overlay.classList.toggle('game', !!q); tagEl.replaceChildren(...(q || []).map(([text, color, big]) => { const e = el('span', big ? 'big' : '', text); if (color) e.style.background = color; return e; })); }, // a party game: its own counters instead of clock and road: [[text, colour of the dot, big]]
      hearts(n, of) { if (n === heartN) return; heartN = n; hudEl.classList.toggle('song', n !== null); heartEl.replaceChildren(...(n === null ? [] : Array.from({ length: of || n }, (_, i) => el('i', i < n ? '' : 'gone')))); }, // a beat race: hearts instead of a clock
      danger(k) { const v = Math.round(k * 20) / 20; if (v !== dangerK) { dangerK = v; dangerEl.style.opacity = v; dangerEl.classList.toggle('near', v > 0.6); } },
      // the map of a theme: the race picked, and the numbers on the buttons (placed every frame)
      atlas(d) {
        atHead.textContent = d.title; atKeys.replaceChildren(keyRow(d.keys), el('div', 'time', [icon('i-flag'), label(`${d.done} / ${d.of}`)])); atName.textContent = d.map.name; atBlurb.textContent = d.lock || d.map.blurb || ''; const has = d.best !== null && d.best !== undefined;
        atFoot.replaceChildren(d.map.roam ? el('div', 'time', [icon('i-crumb'), label(d.crumbs)]) : wedges(d.map.level || 1, 5), play); atBest.replaceChildren(...(d.map.key ? [keyMark(d.map.key, has)] : d.map.roam || !d.map.medals ? [] : [starRow(rankOf(medalFor(d.map, d.best)))])); play.disabled = !!d.lock; play.firstChild.textContent = d.lock ? 'LOCKED' : 'START';
        atlasEl.style.setProperty('--key', d.map.key ? MC.KEYS[d.map.key].c : d.map.roam ? '#7a4fe0' : 'var(--red)');
      },
      reward(won) { rwEl.won = won; rwRoom.textContent = won.trail ? `Gold in all ${won.of} main races of ${won.room}! This trail for your wheel is yours:` : `All ${won.of} crumbs of ${won.room} are yours, and so are these:`; rwGo.firstChild.textContent = won.trail ? 'Put it on!' : 'Wear them!'; rwPair.replaceChildren(...[['acc', won.acc], ['wheel', won.wheel], ['trail', won.trail]].filter((q) => q[1]).map(([k, q]) => { const cv = el('canvas'); call('onSnap', k, q.id, cv, false); return el('div', '', [cv, el('span', '', q.name)]); })); },
      brief(d) { brKey.replaceChildren(keyRow([{ id: d.key, have: true }])); brName.textContent = d.name.replace(/-/g, '\u2011'); /* never split at a hyphen */ brWin.textContent = d.win; brTwist.textContent = d.twist; briefEl.style.setProperty('--key', MC.KEYS[d.key].c); },
      mount(view) { marksEl.replaceChildren(view); },
      get selected() { return maps[sel] && maps[sel].id; },
    };
    return ui;
  };
})();
