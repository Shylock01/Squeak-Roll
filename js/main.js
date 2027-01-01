// main.js: joins everything together: touch input, camera, race flow, particles, frame loop.
(function () {
  const MC = globalThis.MC, { M, clamp, lerp, damp } = MC;
  const $ = (id) => document.getElementById(id);
  const STEP = 1 / 120;

  // ---------- small per-player memory (best times, chosen map, sound). The game runs fine without it. ----------
  const store = {
    get(k, d) { try { const v = localStorage.getItem('wheely.' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem('wheely.' + k, JSON.stringify(v)); } catch { /* private mode */ } },
  };
  const best = store.get('best', {}) || {}, has = (id) => best[id] !== undefined && best[id] !== null;
  // ---------- themes: a room of the house, ten races on a map, and four keys for the gates of its Free Roam ----------
  const themeOf = (m) => (m ? MC.themes.find((q) => q.room && q.id === m.theme && MC.maps.includes(m)) : null) || null, allThemes = () => MC.themes.filter((q) => q.room && MC.levelsOf(q.id).length);
  const isOpen = (m) => { const L = MC.levelsOf(m.theme), n = m.side ? m.after : m.n - 1, q = L.find((e) => e.n === n); return !q || has(q.id); };
  const nextOf = (id) => { const L = MC.levelsOf(id); return L.find((m) => !m.side && !has(m.id) && isOpen(m)) || { id: 'roam:' + id }; }; // where he stands on a map that is newly opened: the first numbered race still to win, with all of them won Free Roam
  const hasKey = (theme, key) => MC.levelsOf(theme).some((m) => m.key === key && has(m.id));
  const opened = new Set(store.get('gates', []) || []); let place = null, placeId = '', haz = null, atlas = null, atlasId = '', pick = null, pending = [], prize = null;
  // Rooms take a moment to build, so the last two are kept, and the one on the menu card is built in small steps while he looks at the menu or the map (prepare)
  const kept = new Map(), KEEP = 2; let work = null; // work: the room being built, { id, it, pal, place }
  const begin = (id) => { work = { id, it: MC.ROOMS[id].steps(R), pal: id, place: null }; };
  function step1() { // one step of the work, with this room's colours; everything else keeps its own
    const was = MC.paletteId(); MC.palette(work.pal); R.stage = work.id; try { const r = work.it.next(); if (r.done) work.place = r.value; } finally { work.pal = MC.paletteId(); R.stage = null; MC.palette(was); }
  }
  function drop() { const w = work; work = null; if (!w) return; if (w.place) w.place.dispose(R); else { try { w.it.return(); } catch { /* nothing to undo */ } R.scrap(w.id); } }
  // work on room id for about ms milliseconds of this frame. true: it is ready
  function prepare(id, ms) {
    if (kept.has(id)) return true; if (!MC.ROOMS[id].steps) return false; if (work && work.id !== id) drop(); if (!work) begin(id);
    const t0 = performance.now(); while (!work.place && performance.now() - t0 < ms) step1(); const left = R.pump(ms > 4 ? 3e6 : 1.2e6, id); if (!work.place || left) return false; if (R.cam && work.place.gates) { const k = [R.queue, R.sprites, R.glows]; R.queue = []; R.sprites = []; R.glows = []; MC.drawGates(R, work.place.gates, t, () => false); [R.queue, R.sprites, R.glows] = k; } /* the shapes of its gates as well */ keep(id, work.place); work = null; return true;
  }
  function keep(id, p) { R.made = []; kept.delete(id); kept.set(id, p); for (const [k, q] of kept) { if (kept.size <= KEEP) break; if (k !== id && k !== placeId) { q.dispose(R); kept.delete(k); } } }
  function room(id) {
    if (placeId !== id) {
      if (!kept.has(id)) { // not ready: the rest of it now
        if (work && work.id === id) { while (!work.place) step1(); R.settle(id); keep(id, work.place); work = null; } else { R.stage = id; try { keep(id, MC.ROOMS[id].create(R)); } finally { R.stage = null; } }
      }
      place = kept.get(id); placeId = id; keep(id, place); MC.palette(id);
    } R.turnTo(id);
    for (const g of place.gates || []) if (opened.has(id + ':' + g.id)) { g.open = true; g.k = 1; place.collider.open(g.id); } return place;
  }
  let coached = store.get('coached', false), sound = store.get('sound', true);

  // ---------- setup ----------
  const canvas = $('view');
  let R; MC.quality = { high: 2, medium: 1, low: 0 }[store.get('gfx', 'high')] ?? 2;
  try { R = new MC.Renderer(canvas); } catch (e) { console.warn(e); $('loading')?.remove(); if ($('nogl')) $('nogl').hidden = false; return; }
  if (!store.get('rolliko', 0)) { const l = store.get('look', null); store.set('rolliko', 1); if (l) store.set('look', { wheel: l.wheel }); } // his makeover: everyone meets the new Rolliko once, whatever they wore before
  { const l = store.get('look', null); if (l && l.wheel && !MC.WHEELS.some((w) => w.id === l.wheel)) store.set('look', { ...l, wheel: 'cheddar' }); } // he rode a wheel that is no longer there
  const actor = MC.createMouse(R, store.get('look', {}) || {}, true), audio = MC.createAudio();
  audio.mute(!sound);
  // The loading screen goes when the picture of the menu is there. If the browser will not let the song play before the first touch, it turns into the title: Rolliko, the logo and "Tap to start!", so that song and menu begin together
  // the opening story (js/story.js): the first time somebody opens the game, right after the loading screen or its "Tap to start!"; later when he is tapped on the menu. Once it is up it counts as seen
  const story = MC.createStory({ sound: (n) => audio.play(n), done: () => { document.body.classList.remove('titled'); } }), test = /[#&]test/.test(location.hash) && !/story/.test(location.hash); let fresher = !store.get('story', 0) && !test; if (fresher) story.ready().catch(() => {});
  const tell = async (how) => { const ok = await story.open(how).catch(() => false); if (ok) store.set('story', 1); return ok; };
  let titled = false, since = 0, later = 0; function untitle() { const tapped = titled; titled = false; if (fresher) { fresher = false; const L = $('loading'); if (L) L.style.pointerEvents = 'none'; if (tapped) L?.remove(); return void tell({ wipe: tapped }).then(() => { document.body.classList.remove('titled'); $('loading')?.remove(); }); } document.body.classList.remove('titled'); $('loading')?.remove(); }
  function loaded() {
    const L = $('loading'); if (!L || titled || story.on || story.busy) return; since = since || performance.now(); if (audio.waits && sound && performance.now() - since < 700) { later = later || setTimeout(() => { later = 0; loaded(); }, 100); return; } /* an app that may play needs a moment to get going */ if (!sound || !audio.waits || (/[#&]test/.test(location.hash) && !/title/.test(location.hash))) return untitle();
    titled = true; document.body.classList.add('titled'); L.classList.add('title'); L.querySelector('p').textContent = 'Tap to start!'; L.setAttribute('role', 'button'); L.tabIndex = 0; L.focus({ preventScroll: true });
    const go = () => { if (!titled) return; audio.unlock(); audio.play('tap'); untitle(); }; L.addEventListener('click', go); addEventListener('keydown', (e) => { if (titled) { e.stopPropagation(); e.preventDefault(); go(); } }, true);
  }
  audio.early(() => { if (titled) untitle(); });

  // ---------- menu and customize screen: he stands in front of a picture of the room (js/back.js). He is always at the same spot; only the picture changes ----------
  const backs = MC.createBacks(R), layers = []; let wanted = ''; // layers: the pictures on show, the newest last and fading in; wanted: the room that should be seen
  const stand = { phase: 'ready', phaseT: 0, phaseLen: 0, x: 0, y: 0, z: 0, h: 0, speed: 0, vy: 0, roll: 0, lean: 0, crouch: 0, charge: 0, charging: false, air: false, airT: 0, landT: 10, tip: 0, tipDir: 1, invuln: 0, s: 0, d: 0, time: 0, falls: 0, progress: 0, nx: 0, ny: 1, nz: 0, got: 0, mouse: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, spin: 0 }, wheel: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, spin: 0 } };
  const front = () => mode === 'menu' || mode === 'custom', me = () => (front() || !sim ? stand : sim.st);
  function leave() { if (world && world !== place) world.dispose(R); world = roam = course = haz = map = sim = null; dots.length = 0; press = look = null; ui.pad(null); ui.foot(false); ui.act(null); R.turnTo('menu'); } // out of the race or the room
  function scenery(dt) {
    const e = backs.want(wanted), top = layers[layers.length - 1]; backs.tick([wanted, ...layers.map((q) => q.e.id)]);
    if (e.ready && top?.e !== e) { const i = layers.findIndex((q) => q.e === e); if (i >= 0) layers.splice(i, 1); layers.push({ e, k: 0 }); if (layers.length === 1) layers[0].k = 1; loaded(); }
    if (e.failed) loaded(); const q = layers[layers.length - 1]; if (q && layers.length > 1) { q.t = (q.t || 0) + dt; const k = Math.min(1, q.t / 0.32); q.k = k * k * (3 - 2 * k); if (k >= 1) layers.splice(0, layers.length - 1); } if (layers[0]) layers[0].k = 1;
    if (e.ready || e.failed) { const L = allThemes().map((q) => q.id), i = L.indexOf(wanted); for (const id of [L[i + 1], L[i - 1]]) if (id && !backs.all.has(id)) { backs.want(id); break; } } // the neighbours' pictures as well
  }
  let roam = null; // the Free Roam place, or null in the races
  const again = new Set(store.get('again', []) || []); // crumbs that got a new place (c.moved in js/roam-<room>.js) and were taken there. Found before that they count, but may be taken once more
  const found = new Set(store.get('crumbs', []) || []); let here = ''; // crumbs picked up so far, and the area he is in
  let map, course, world, sim, mode = 'menu', t = 0, acc = 0, modeT = 0, countN = 0, hintName = null, held = 0, steered = 0, jumped = 0;
  const dots = []; // particles

  function load(id) {
    if (map && id === map.at) return reset(); // still standing from last time
    if (world && world !== place) world.dispose(R); roam = course = haz = null; prize = null;
    if (id.startsWith('roam:')) { const q = MC.ROOMS[id.slice(5)] || MC.ROOMS.bedroom; map = { ...q, at: 'roam:' + q.id }; world = roam = room(q.id); return reset(); }
    map = MC.maps.find((m) => m.id === id) || MC.levelsOf('bedroom')[0] || MC.maps[0]; map.at = map.id; const T = themeOf(map);
    store.set('map', map.id); course = MC.buildCourse(map); course.map = map; if (T) room(T.id); if (T || map.hazards) haz = MC.createHazards(course, map.hazards || []);
    world = MC.createWorld(R, course, T ? place : null, haz); reset();
  }
  function reset() {
    here = '';
    if (roam) { sim = MC.createRoamSim(roam); for (const c of roam.crumbs) if (found.has(c.id) && (!c.moved || again.has(c.id))) sim.collected.add(c.id); } else sim = MC.createSim(course, haz, themeOf(map) ? Object.assign((x, z, y) => { const g = place.collider.ground(x, z, y); return g ? g.y : -99; }, { near: (...a) => place.collider.near(...a) }) : null);
    dots.length = 0; acc = 0; cam.ready = false; press = null; ui?.meter(null); ui?.pad(null); ui?.foot(false); ui?.act(null); look = null;
  }

  // ---------- touch: a thumbstick. Press the circle to roll, sideways to lean, up to crouch and charge, down to reverse ----------
  let orbit = null; // turning the mouse round on the customize screen
  let press = null; // { id, x0, y0, x, y, up }
  let poke = null; // a finger on him on the menu: his story. He himself, from his feet to his ears, a little forgiving round the edge
  const onHim = (x, y) => { if (!R.vp) return false; const a = R.project(0, 1.7, 0), b = R.project(0, 3.05, 0), h = a.y - b.y; return Math.abs(x - (a.x + b.x) / 2) < h * 0.5 + 12 && y > b.y - 14 && y < a.y + 12; };
  const reach = () => clamp(Math.min(innerWidth, innerHeight) * 0.27, 80, 150); // drag length for lean = 1
  const UP_ON = 52, UP_OFF = 34; // px of upward slide that starts and ends the crouch
  const BACK_ON = 26, BACK_OFF = 14; // px of downward slide that starts and ends reversing
  function down(e) {
    if (mode === 'custom') { orbit = { id: e.pointerId, x: e.clientX }; return; }
    poke = mode === 'menu' && !e.button && onHim(e.clientX, e.clientY) ? { id: e.pointerId, x: e.clientX, y: e.clientY } : null;
    if (mode !== 'race' && mode !== 'count') return;
    if ((press && !afoot() && (!roam || look)) || (press && look) || (e.pointerType === 'mouse' && e.button)) return;
    e.preventDefault(); audio.unlock();
    const b = ui.padBox(), foot = afoot(); if (Math.hypot(e.clientX - b.x, e.clientY - b.y) > b.r + (foot ? 34 : 20) && (foot || Math.hypot(e.clientX - b.x, e.clientY - b.y + 66) > 40)) { if ((foot || roam) && !look) { look = { id: e.pointerId, x: e.clientX, y: e.clientY, far: 0 }; try { canvas.setPointerCapture(e.pointerId); } catch { /* gone */ } } return; } if (press && !foot) return; // a little forgiving round the rim; elsewhere a drag looks round (in Free Roam on the wheel too)
    if (foot) { press = { id: e.pointerId, foot: true, cx: b.x, cy: b.y, x: e.clientX, y: e.clientY, r: b.r }; try { canvas.setPointerCapture(e.pointerId); } catch { /* gone */ } knob(); return; }
    press = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, up: false, back: 0, r: b.r }; knob();
    try { canvas.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
  }
  function move(e) {
    if (orbit && e.pointerId === orbit.id) { cam.turn -= (e.clientX - orbit.x) * 0.011; orbit.x = e.clientX; return; }
    if (look && e.pointerId === look.id) { // left and right all the way round; up and down as far as roamCamera lets it
      const x = e.clientX - look.x, y = e.clientY - look.y; if (!look.far && Math.hypot(x, y) < 8) return; look.far = 1; look.x = e.clientX; look.y = e.clientY; cam.hold = 1.5; // a thumb that only rests there moves nothing
      look.w = lerp(look.w ?? Math.abs(x), Math.abs(x), 0.25); look.v = lerp(look.v ?? Math.abs(y), Math.abs(y), 0.25); const flat = clamp((look.v / (look.w + 0.01) - 0.2) / 0.4, 0, 1), dx = x * 0.005, dy = y * 0.0038 * flat; // a swipe to the side stays level
      if (roam) { cam.goH = (cam.goH || 0) + dx; cam.goV = (cam.goV || 0) + dy; } else cam.h += dx; return; } // roamCamera glides there
    if (!press || e.pointerId !== press.id) return;
    if (press.foot) { press.x = e.clientX; press.y = e.clientY; knob(); return; }
    press.x = e.clientX; press.y = e.clientY;
    const lim = reach() * 1.25, dx = press.x - press.x0;
    if (Math.abs(dx) > lim) press.x0 = press.x - Math.sign(dx) * lim; // the anchor follows, so turning back is quick
    const rise = press.y0 - press.y;
    if (!press.up && rise > UP_ON) press.up = true; else if (press.up && rise < UP_OFF) press.up = false;
    if (press.up && rise > 130) press.y0 = press.y + 130;
    // reversing needs a clear downward slide, so a thumb that swings low while leaning does not set it off
    const drop = -rise; if (!press.back ? drop > BACK_ON && drop > Math.abs(press.x - press.x0) * 0.7 : drop > BACK_OFF) press.back = clamp((drop - BACK_OFF) / 40, 0.35, 1); else press.back = 0;
    if (drop > 80) press.y0 = press.y - 80;
    knob();
  }
  const afoot = () => /walk|climb|stun/.test(sim.st.phase) || !!(map && map.foot && (mode === 'race' || mode === 'count')); let look = null;
  // on foot the stick is an ordinary one: from the middle of the circle, any direction, further is faster
  const stick = () => { const k = press.r * 0.72; if (course?.drums || course?.party?.side) return [clamp((press.x - press.cx) / k, -1, 1), 0]; /* left and right only */ let x = (press.x - press.cx) / k, y = (press.cy - press.y) / k; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } return [x, y]; };
  // the drop round the stick turns red as he leans towards toppling, and blinks twice just before he goes over
  let red = 0, tipWas = 0; function balance(st, dt) {
    const riding = mode === 'race' && st.phase === 'ride', a = Math.abs(sim.input.lean || 0), near = clamp((a - 0.35) / 0.45, 0, 1), want = st.phase === 'tip' ? 1 : riding ? Math.max(near * 0.55, st.tip > 0 ? 0.55 + 0.45 * clamp(st.tip / 0.3, 0, 1) : 0) : 0;
    red += (want - red) * (1 - Math.exp(-(want > red ? 12 : 7) * dt)); const k = st.tip >= 0.3 && st.tip > tipWas && riding ? Math.floor(((st.tip - 0.3) / 0.7) * 4) : 1; if (dt > 0) tipWas = st.tip; ui.tipping(red < 0.02 ? 0 : red, k === 0 || k === 2);
  }
  function knob() { if (!press) return ui.pad(null); if (press.foot) { const [x, y] = stick(); return ui.pad({ x: x * (press.r - 16), y: -y * (press.r - 16) }); } let x = press.x - press.x0, y = press.y - press.y0; /* the knob stays inside the drop: a circle that narrows towards its tip */ const k = clamp(-y / 66, 0, 1), cy = -66 * k, m = lerp(press.r - 14, 12, k), l = Math.hypot(x, y - cy); if (l > m) { x *= m / l; y = cy + ((y - cy) * m) / l; } ui.pad({ x, y, back: press.back > 0 }); }
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const lift = (e) => { if (poke && e.pointerId === poke.id) { const q = poke; poke = null; if (mode === 'menu' && !titled && Math.hypot(e.clientX - q.x, e.clientY - q.y) < 14) tell(); } if (orbit && e.pointerId === orbit.id) orbit = null; if (look && e.pointerId === look.id) look = null; if (press && e.pointerId === press.id) { press = null; knob(); } };
  const cancel = (e) => { orbit = poke = null; if (look && e.pointerId === look.id) look = null; if (press && e.pointerId === press.id) { press.up = false; writeInput(); sim.step(STEP); press = null; knob(); } }; // a system gesture must not fire a jump
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', lift);
  canvas.addEventListener('pointercancel', cancel);
  for (const n of ['touchstart', 'touchmove']) canvas.addEventListener(n, (e) => e.cancelable && e.preventDefault(), { passive: false });
  addEventListener('contextmenu', (e) => e.preventDefault());
  // keyboard, for playing on a computer: arrows to lean, Up or W to roll, Space to charge
  const keys = new Set(); let kLean = 0, kUp = false;
  addEventListener('keydown', (e) => { if (mode !== 'race' && mode !== 'count') return; if (/^(Arrow|Space|Key[WASD])/.test(e.code)) { keys.add(e.code); e.preventDefault(); } if (e.code === 'Escape' && mode === 'race') pause(); if (roam && mode === 'race' && !e.repeat) { if (e.code === 'KeyE') sim.tap('act'); if (e.code === 'Space' && afoot()) sim.tap('jump'); } if (map?.foot && mode === 'race' && !e.repeat && e.code === 'Space') sim.tap('jump'); });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());

  function writeInput() {
    const inp = sim.input; if (MC.test?.pilot) return MC.test.pilot(sim);
    inp.mx = inp.my = 0; inp.cam = cam.h;
    if (afoot()) {
      inp.hold = inp.up = false; inp.lean = inp.back = 0; if (press?.foot) [inp.mx, inp.my] = stick();
      else { inp.mx = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0); inp.my = (keys.has('ArrowUp') || keys.has('KeyW') ? 1 : 0) - (keys.has('ArrowDown') || keys.has('KeyS') ? 1 : 0); }
      return;
    }
    if (press) {
      let v = (press.x - press.x0) / reach(); const dead = 0.05; v = Math.abs(v) < dead ? 0 : v - Math.sign(v) * dead;
      inp.hold = true; inp.lean = clamp(v, -1.25, 1.25); inp.up = press.up; inp.back = press.back; return;
    }
    const L = keys.has('ArrowLeft') || keys.has('KeyA'), Rt = keys.has('ArrowRight') || keys.has('KeyD'), up = keys.has('Space'), rev = !up && (keys.has('ArrowDown') || keys.has('KeyS'));
    kLean = damp(kLean, (Rt ? 0.72 : 0) - (L ? 0.72 : 0), 9, STEP);
    inp.hold = !(kUp && !up) && (up || rev || keys.has('ArrowUp') || keys.has('KeyW')); kUp = up; inp.up = up; inp.back = rev ? 1 : 0; /* letting go of Space jumps even with Up held */ inp.lean = inp.hold || L || Rt ? kLean : 0;
  }

  // ---------- race flow ----------
  function go(name) { mode = name; modeT = 0; }
  // Full screen hides every bar around the game. Browsers allow it only from a tap, so it starts with START (or its own button).
  const canFull = () => !!document.fullscreenEnabled && !matchMedia('(display-mode: fullscreen)').matches || !!document.fullscreenElement;
  function full(on) { try { if (on && !document.fullscreenElement) document.documentElement.requestFullscreen({ navigationUI: 'hide' })?.catch(() => {}); else if (!on && document.fullscreenElement) document.exitFullscreen()?.catch(() => {}); } catch { /* not allowed here */ } }
  document.addEventListener('fullscreenchange', () => { R.resize(); redraw(); ui.setFull(!!document.fullscreenElement); if (!document.fullscreenElement && (mode === 'race' || mode === 'count')) pause(); });
  // a key race has a song of its own (MC.SONGS under its level id); every other race, the map and Free Roam share the room's song
  const songOf = (m) => (MC.SONGS[m.id] ? m.id : m.theme);
  function start(id, brief = false) { // brief: a side race first says how it is won
    audio.unlock(); actor.work(1e9); backs.rest(); tiles.rest(); layers.length = 0; load(id); prize = null;
    ui.hint(null); hintName = null; held = steered = jumped = 0;
    if (roam) { ui.hearts(null); ui.tag(null); /* left over from the race before */ sim.go(); go('race'); ui.screen('race'); audio.play('go'); audio.music(String(map.id).replace('roam:', ''), 'calm'); /* Free Roam: the song of the map goes on, with fewer and softer players */ ui.tally(count(), roam.crumbs.length); return; }
    audio.music(songOf(map), 1, !!MC.SONGS[map.id]); ui.hearts(null); ui.tag(null); if (brief && map.how) { go('brief'); ui.screen('brief'); ui.brief({ name: map.name, key: map.key, ...map.how }); return; }
    set();
  }
  const set = () => { go('count'); countN = 4; if (map.foot) ui.foot(true, !!(map.drums || course.party?.side), !course.party?.side, map.party?.button); ui.screen('count'); };
  const count = (id = placeId) => [...found].filter((q) => q.startsWith(id + ':')).length;
  // ---------- the map of a theme ----------
  function openAtlas(id, at) {
    at = at || (pending[0] ? map.id : atlas && atlasId === id ? (atlas.open(pick) ? pick : atlas.cur).m.id : nextOf(id).id); /* back on the same map: where he was; after another map or a new start of the app: nextOf */ leave(); show(); const T = MC.themes.find((q) => q.id === id); if (!atlas || atlasId !== id) { atlas?.dispose(); atlas = MC.createAtlas(T, has, { pick: (q) => { audio.unlock(); choose(q); }, look: () => MC.FURS.find((f) => f.id === actor.look.fur) || MC.FURS[0] }); atlasId = id; }
    atlas.place(at); if (pending.length) atlas.reveal(pending); pending = []; pick = atlas.cur; prize = null; cam.ready = false; go('atlas'); ui.mount(atlas.el); atlas.choose(pick); atlas.paint(); ui.meter(null); ui.hint(null); ui.screen('atlas'); showPick(); audio.music(id, 0); setTimeout(() => audio.ready([...MC.levelsOf(id)].filter((q) => isOpen(q)).map((q) => q.id)), 2500); audio.roll(0, false);
  }
  function showPick() {
    const m = pick.m, n = atlas.need(pick), L = MC.levelsOf(atlasId);
    ui.atlas({ title: MC.themes.find((q) => q.id === atlasId).name, done: L.filter((q) => has(q.id)).length, of: L.length, keys: L.filter((q) => q.key).map((q) => ({ id: q.key, have: has(q.id) })), map: m, best: best[m.id] ?? null, crumbs: m.roam ? `${count(atlasId)} / ${MC.ROOMS[atlasId].crumbs}` : null, lock: atlas.open(pick) ? null : `Finish ${n.m.name} first`, i: pick.i, count: atlas.nodes.length });
  }
  function choose(q) { if (!q) return; audio.play('tap'); pick = q; atlas.choose(q); if (atlas.open(q)) atlas.go(q); else atlas.seek(q); showPick(); }
  function back() { const T = themeOf(map); if (mode === 'atlas' || mode === 'custom' || !(T || roam)) menu(); else openAtlas(T ? T.id : map.id, roam ? map.at : map.id); } // from a race or Free Roam to the map of its room, standing where he was
  const show = () => { wanted = picked().slice(6); }; // the room on the card in the middle
  function menu() { if (mode !== 'custom') { leave(); show(); } cam.a = cam.show = 2.6; go('menu'); ui.meter(null); ui.hint(null); ui.screen('menu'); audio.music('menu'); audio.roll(0, false); }
  // customize screen: the camera shows off the part being changed
  let tab = ''; function custom(k) { tab = k; if (mode !== 'custom') go('custom'); cam.turn = 0; cam.show = k === 'wheel' ? 1.75 : k === 'trail' ? 1.05 : 2.6; ui.screen('custom'); }
  const keepLook = () => { const { fur, acc, wheel, trail = 'plain' } = actor.look; store.set('look', { fur, acc, wheel, trail }); }, putTrail = (id) => { actor.look.trail = id; tail.set(id); keepLook(); };
  // gold in every main race of a room wins its trail; key races have no stars, only their key
  const starred = (id) => MC.levelsOf(id).filter((m) => !m.key && m.medals), golds = (id) => starred(id).filter((m) => has(m.id) && best[m.id] <= m.medals.gold).length;
  function goldShut(id) { const T = MC.themes.find((q) => q.id === id); if (!T) return null; const of = starred(id).length, have = golds(id); return have >= of ? null : { have, of, room: T.name, gold: true }; }
  function showGift() { const g = gift; gift = null; ui.reward(g); ui.screen('reward'); audio.play('unlock'); }
  function dress(part, id) { if (part === 'trail') { putTrail(id); tail.clear(); return custom(part); } // made little by little (actor.work in tick), with sparkles when he has it on
    actor.change({ [part]: id }, () => { for (let i = 0; i < 10; i++) { const st = me(); spark(st.x, st.y + (part === 'wheel' ? 0.9 : 2.3), st.z, 2.6, ['#ffffff', '#fff2a8', '#ffd23f'], 1); } });
    keepLook(); custom(part);
  }
  // The small pictures of the picker are ready-made (js/tiles.js, made by tools/tiles.js). Only for something new that has no picture yet, one is taken here, one per frame, by a second renderer that is thrown away afterwards
  let studio = null;
  function snap(part, id, cv, dark, fur = actor.look.fur, px = 144, rank = 1) {
    if (!studio) { const c = document.createElement('canvas'), r = new MC.Renderer(c, true); r.resize = () => {}; studio = { c, r, a: MC.createMouse(r) }; }
    if (studio.c.width !== px) studio.c.width = studio.c.height = px; const { c, r, a } = studio, st = { ...stand, x: 0, y: 0, z: 0, h: 0, speed: 0, vy: 0, lean: 0, crouch: 0, charge: 0, tip: 0, roll: 0.35, air: false, phase: 'ready', phaseT: 0, phaseLen: 0, landT: 9 };
    a.setLook({ fur, acc: part === 'fur' ? 'star' : 'none', wheel: 'cheddar', [part === 'trail' ? 'none' : part]: id, rank, dark: dark && part !== 'trail' });
    const bg = '#cdeeff', env = { sun: [-0.6, 1, -0.8], sunColor: '#8a7f66', ambientSky: '#aab4c6', ambientGround: '#8d8598', fog: bg, fogNear: 90, fogFar: 99, skyTop: bg, skyMid: bg, skyBottom: bg };
    const view = part === 'trail' ? { eye: [-4.1, 1.9, 2.3], at: [0, 0.66, 0.72], fov: 0.74 } : part === 'wheel' ? { eye: [-3.1, 1.25, -1.5], at: [0, 0.85, 0], fov: 0.6 } : part === 'fur' ? { eye: [-0.85, 2.7, -2.25], at: [0, 2.52, 0], fov: 0.56 } : { eye: [-0.9, 2.55, -2.95], at: [0, 2.36 + (/tophat|soldier/.test(id) ? 0.12 : /none|cape/.test(id) ? -0.05 : 0), 0], fov: /tophat|soldier/.test(id) ? 0.6 : 0.52 }; // hat and body piece both in the picture
    const q = part === 'trail' && MC.createTrail(r, id, dark); if (q) for (let i = 0; i < 130; i++) q.step(st, 1 / 40, true, 6);
    r.begin(view, env); a.draw(r, st, 0.4, 0, { menu: true, speedMax: 12 }); if (q) q.draw(1.3, 0); r.end(); if (q) q.set('plain');
    cv.width = cv.height = px; cv.getContext('2d').drawImage(c, 0, 0);
  }
  const jobs = [], tiles = MC.createTiles();
  function snapNext() { if (jobs.length) { const j = jobs.shift(); try { snap(...j); } catch (e) { console.warn(e); jobs.length = 0; } } else if (studio) { studio.r.gl.getExtension('WEBGL_lose_context')?.loseContext(); studio = null; } }
  function pause() { if (mode !== 'race' && mode !== 'count') return; pausedFrom = mode; go('pause'); press = null; ui.pad(null); keys.clear(); ui.meter(null); audio.roll(0, false); ui.screen('pause'); }
  let pausedFrom = 'race';
  function resume() { if (mode !== 'pause') return; backs.rest(); layers.length = 0; if (pausedFrom === 'count') { countN = 4; go('count'); ui.screen('count'); } else { go('race'); ui.screen('race'); } }
  const picked = () => { /* the room whose card is in the middle */ const p = store.get('pick', ''), L = allThemes().map((q) => 'theme:' + q.id); return L.includes(p) ? p : L[0]; };
  const ui = MC.createUI({
    gfx: store.get('gfx', 'high'), fps: store.get('fps', 60), onFps: (n) => { audio.play('tap'); store.set('fps', n); smooth = n > 60; },
    onGfx: (k) => { redraw(); audio.play('tap'); store.set('gfx', k); store.set('gfxSet', true); setGfx(k); R.scale = 1; MC.worldDetail = 1; },
    view: store.get('view', 'normal'), onView: (k) => { redraw(); audio.play('tap'); store.set('view', k); view = k; cam.ready = false; }, // shows at once behind the sheet
    side: store.get('side', 'right'), onSide: (k) => { audio.play('tap'); store.set('side', k); },
    maps: [...allThemes().map((q) => ({ ...q, id: 'theme:' + q.id, tally: () => { const L = MC.levelsOf(q.id); return { crumbs: `${count(q.id)} / ${MC.ROOMS[q.id].crumbs}`, n: L.filter((m) => has(m.id)).length, of: L.length, keys: L.filter((m) => m.key).map((m) => ({ id: m.key, have: has(m.id) })) }; } })), ...(MC.SOON && !MC.themes.some((q) => q.id === MC.SOON.id) ? [{ ...MC.SOON, id: 'soon', soon: MC.soonDate() }] : [])],
    onSoon: () => { audio.unlock(); audio.play('locked'); },
    sound, rooms: Object.values(MC.ROOMS), room: () => placeId, crumbs: count, where: () => (roam ? 'roam' : themeOf(map) ? 'theme' : 'race'),
    keys: (id) => MC.levelsOf(id).filter((m) => m.key).map((m) => ({ id: m.key, have: has(m.id) })),
    onReady: () => { audio.play('tap'); if (mode === 'brief') set(); },
    onStep: (d) => { audio.unlock(); choose(atlas.nodes[(pick.i + d + atlas.nodes.length) % atlas.nodes.length]); }, onPlay: () => { if (!atlas.open(pick) || atlas.busy && pick !== atlas.cur && !atlas.open(pick)) return; audio.unlock(); audio.play('tap'); start(pick.m.id, true); }, onHome: () => { audio.play('tap'); menu(); },
    selected: picked(),
    onSelect: (id) => { audio.unlock(); audio.play('tap'); store.set('pick', id); show(); if (mode === 'menu') audio.music('menu'); },
    onStart: (id) => { audio.unlock(); audio.play('tap'); if (canFull() && store.get('full', matchMedia('(pointer: coarse)').matches)) full(true); if (id.startsWith('theme:')) openAtlas(id.slice(6)); else start(id); },
    canFull: canFull(), onFull: () => { const on = !document.fullscreenElement; audio.unlock(); audio.play('tap'); store.set('full', on); full(on); },
    onGo: () => { if (mode === 'race') { audio.unlock(); audio.play('go'); buzz(20); sim.tap('go'); } },
    onJump: () => { if ((roam || map.foot) && mode === 'race') sim.tap('jump'); }, onAct: () => { if (roam && mode === 'race') sim.tap('act'); },
    onPause: pause, onReset: () => { audio.play('tap'); start(map.at); }, onResume: () => { audio.play('tap'); if (mode === 'finish') return ui.screen('results'); resume(); }, onRestart: () => { audio.play('tap'); if (gift && gift.trail) return showGift(); start(map.at); },
    look: actor.look, onCustom: (tab) => { audio.unlock(); audio.play('tap'); custom(tab); }, onDress: (part, id) => { audio.play('mount'); dress(part, id); }, onSnap: (part, id, cv, dark) => tiles.put(part, id, cv, dark, actor.look.fur, () => jobs.push([part, id, cv, dark])),
    // a room's reward (unlock: its id) stays shut until all its crumbs are found
    locked: (q) => (q.gold ? goldShut(q.gold) : shut(q.unlock)), onWear: (won) => { audio.play('mount'); if (won.trail) { putTrail(won.trail.id); ui.screen('results'); return; } actor.setLook({ acc: won.acc ? won.acc.id : actor.look.acc, wheel: won.wheel ? won.wheel.id : actor.look.wheel }); keepLook(); resume(); const st = sim.st; for (let i = 0; i < 24; i++) spark(st.x, st.y + 1.6, st.z, 3.4, ['#ffffff', '#fff2a8', '#ffd23f'], 1); },
    onMenu: () => { audio.play('tap'); if (gift && gift.trail && mode === 'finish') return showGift(); back(); },
    onSound: (on) => { sound = on; store.set('sound', on); audio.unlock(); audio.mute(!on); if (on && mode === 'menu') audio.music('menu'); },
  });
  document.addEventListener('visibilitychange', () => { redraw(); if (document.hidden) { if (mode === 'race' || mode === 'count') pause(); } });

  const songs = []; // notes to be played, collected in one tick
  const buzz = (ms) => { try { if (sound) navigator.vibrate?.(ms); } catch { /* not allowed here */ } };
  function handle(ev) {
    const st = sim.st;
    if (ev.type !== 'go') audio.play(ev.type, ev.type === 'crumb' ? combo++ : ev.power ?? ev.impact);
    switch (ev.type) {
      case 'jump': puff(st, 8, 1.6); jumped++; buzz(12); break;
      case 'land': puff(st, 4 + Math.round(6 * clamp((ev.impact || 0) / 8, 0, 1)), 2); buzz(8); break;
      case 'bump': puff(st, 5, 1.2); buzz(15); break;
      case 'tip': buzz([20, 60, 30]); break;
      case 'foot': press = null; look = null; ui.pad(null); ui.foot(true); cam.hold = 0; break;
      case 'grab': audio.play('mount'); buzz(8); break;
      case 'lift': press = null; look = null; ui.pad(null); ui.foot(false); cam.calm = 2.2; break;
      case 'mount': puff(st, 6, 1.2); break;
      case 'thud': audio.play('land', ev.impact); puff(ev, 6, 1.8); buzz(8); break;
      case 'stun': audio.play('dizzy'); puff(st, 14, 2.4); buzz([30, 50, 40]); break;
      case 'fall': buzz(40); break;
      case 'respawn': if (roam && !afoot()) ui.foot(false); cam.ready = false; for (let i = 0; i < 14; i++) spark(st.x, st.y + 1, st.z, 3, ['#ffffff', '#fff2a8'], 1); break;
      case 'door': press = null; if (!afoot()) ui.foot(false); cam.ready = false; ui.blink(); if (ev.song) audio.music(ev.song, ev.song === placeId ? 'calm' : 1); break; // into another room, under a short veil
      case 'rescue': for (let i = 0; i < 8; i++) spark(st.x, st.y + 1, st.z, 2, ['#ffffff', '#c8f4ff'], 1); break;
      case 'crumb': grab(ev); break;
      case 'bounce': puff(st, 10, 2.2); buzz(14); break;
      case 'hit': for (let i = 0; i < 9; i++) spark(ev.x, ev.y + 1.6, ev.z, 5, ['#ffffff', '#ffe25a', '#ff7a5c'], 1); break;
      case 'knock': { const k = Math.min(1, ev.impact / 8); for (let i = 0; i < 3 + 5 * k; i++) spark(ev.x, ev.y + 1.2, ev.z, 3 + 2 * k, ['#ffffff', '#ffe25a'], 1); puff(st, 4, 1); buzz(12 + 14 * k); cam.shake = 0.7 * k; break; }
      case 'caught': lose({ why: 'The vacuum caught you!' }); break;
      case 'beaten': lose({ why: `The ${ev.name} marble got there first!`, place: ev.place }); break;
      case 'song': songs.push(ev); break;
      case 'boom': cam.shake = Math.max(cam.shake || 0, ev.all ? 0.8 : 0.3); if (ev.all) buzz(10); break;
      case 'ouch': audio.play('bump'); buzz([30, 30, 60]); break;
      case 'gameover': lose({ why: ev.why, place: ev.place }); break;
      case 'flop': lose({ why: `The drums got you! You made it through ${ev.part}% of the song.` }); break;
      case 'thump': cam.shake = 1; break;
      case 'star': for (let i = 0; i < 12; i++) spark(ev.x, ev.y, ev.z, 4, ['#ffe25a', '#ffffff', '#ffb52e'], 1); buzz(8); break;
      case 'unlock': audio.play('respawn'); break; // (the door itself shows that it is open)
      case 'finish': finish(ev.time); break;
    }
  }
  // ---------- crumbs ----------
  let combo = 0, comboT = 0, crumbMesh = null;
  let gift = null; // a reward waiting to be handed over
  function shut(id) { const Q = MC.ROOMS[id]; if (!Q) return null; const have = count(id); return have >= Q.crumbs ? null : { have, of: Q.crumbs, room: Q.name }; }
  function grab(ev) {
    const c0 = roam.crumbs.find((q) => q.id === ev.id), old = found.has(ev.id); if (c0 && c0.moved) { again.add(ev.id); store.set('again', [...again]); }
    comboT = 2.5; found.add(ev.id); store.set('crumbs', [...found]); const c = roam.crumbs.find((q) => q.id === ev.id), n = count(), all = roam.crumbs.length; ui.tally(n, all, true); buzz(8);
    if (c) for (let i = 0; i < 12; i++) spark(c.x, c.y, c.z, 3.2, ['#ffe25a', '#ffffff', '#ffb52e'], 1);
    if (old) return; if (n >= all) { audio.play('best'); ui.cheer(true); const w = (L) => L.find((q) => q.unlock === placeId), won = { acc: w(MC.ACCESSORIES), wheel: w(MC.WHEELS), of: all, room: MC.ROOMS[placeId].name }; if (won.acc || won.wheel) gift = { ...won, at: performance.now() + 2600 }; return; }
    const mine = c && roam.crumbs.filter((q) => q.area === c.area); if (mine && mine.every((q) => found.has(q.id))) audio.play('respawn'); // (the checkmark by the area's name shows it)
  }
  function crumbGeom() {
    const G = MC.G, sh = [[-0.42, -0.24], [0.4, -0.3], [0.5, 0.1], [0.24, 0.34], [-0.1, 0.3]], side = '#ffc02e', g = G.extrude(sh, 0.44, [1, 0.87, 0.3, 0.3], [1, 0.76, 0.2, 0.25]);
    for (const [x, y, r] of [[-0.12, -0.03, 0.1], [0.22, 0.08, 0.075], [0.16, -0.17, 0.06]]) for (const z of [0.222, -0.222]) G.into(g, G.xf(G.disc(r, '#e8920f', 10), M.mul(M.t(x, y, z), M.rx(z > 0 ? Math.PI / 2 : -Math.PI / 2)))); return G.xf(g, M.s(1.15));
  }
  const CRUMB = { gloss: 0.4, shine: 40, rim: 0.6, cast: false, noShadow: true };
  function crumbs(st) {
    if (!roam) return; crumbMesh = crumbMesh || R.mesh(crumbGeom()); const e = cam.eye;
    for (let i = 0; i < roam.crumbs.length; i++) {
      const c = roam.crumbs[i]; if (c.hidden || sim.collected.has(c.id)) continue; const dx = c.x - e[0], dy = c.y - e[1], dz = c.z - e[2], d2 = dx * dx + dy * dy + dz * dz; if (d2 > 14000 || (dx * R.fwd[0] + dy * R.fwd[1] + dz * R.fwd[2] < -2)) continue;
      const y = c.y + Math.sin(t * 2.2 + i) * 0.14; R.draw(crumbMesh, M.mul(M.t(c.x, y, c.z), M.ry(t * 1.6 + i), M.rz(0.25)), CRUMB); if (d2 < 1600) R.light(c.x, y, c.z, 7, '#ffd45a', 1.3 + 0.2 * Math.sin(t * 3 + i)); R.sprite(c.x, y, c.z, 1.15 + 0.12 * Math.sin(t * 3 + i), '#ffe88a', 0.34, 0);
      const tw = (t * 0.7 + i * 0.37) % 1; if (d2 < 3000 && tw < 0.35) R.sprite(c.x + Math.sin(i * 7 + Math.floor(t * 0.7 + i * 0.37) * 3) * 0.6, y + 0.35, c.z, 0.24 * Math.sin((tw / 0.35) * Math.PI), '#ffffff', 1, 1, t);
    }
  }
  // ---------- gates ----------
  let gateT = 0;
  function gates(dt) {
    gateT -= dt; const st = sim.st; for (const g of place.gates) {
      if (g.open) { if (g.k < 1) g.k = Math.min(1, g.k + dt / 1.1); continue; } if (mode !== 'race' || /fall|respawn/.test(st.phase)) continue;
      const dx = st.x - g.x, dz = st.z - g.z, c = Math.cos(g.h), s = Math.sin(g.h), across = dx * c + dz * s, along = dx * s - dz * c; if (Math.abs(across) > g.w / 2 + 1 || Math.abs(along) > 2.3 || st.y < g.y - 2 || st.y > g.y + g.tall) continue;
      if (hasKey(placeId, g.id)) {
        for (const q of place.gates) if (q.id === g.id) q.open = true; opened.add(placeId + ':' + g.id); store.set('gates', [...opened]); place.collider.open(g.id); audio.play('gate'); buzz([30, 40, 80]); ui.cheer(true);
        for (let i = 0; i < 46; i++) { const u = (Math.random() - 0.5) * g.w; spark(g.x + c * u, g.y + Math.random() * g.tall, g.z + s * u, 6, [MC.KEYS[g.id].c, '#ffffff', '#ffe25a'], i % 3 ? 1 : 4); }
      } else if (gateT < 0) { gateT = 2; audio.play('locked'); buzz(20); ui.wantKey(g.id); } // the key he needs hops in the row of keys, in its colour
    }
  }
  // on foot: a bobbing ring over the wheel he left, and a glint at the foot of every ladder and rope nearby
  function markers(st) {
    if (!roam || !afoot()) return; const r = st.rest, b = Math.sin(t * 4) * 0.15;
    if (r && !r.fall) { const d = Math.hypot(r.cx - st.x, r.y - st.y, r.cz - st.z); const e = Math.hypot(r.cx - cam.eye[0], r.y + 2 - cam.eye[1], r.cz - cam.eye[2]); if (d > 5 && e > 9) { const k = clamp(d / 22, 1, 4); R.sprite(r.cx, r.y + 1.7 + k * 0.5 + b, r.cz, 0.5 * k, '#ffd23f', 0.95, 2); R.sprite(r.cx, r.y + 1.7 + k * 0.5 + b, r.cz, 0.24 * k, '#ff7a35', 0.95, 3); } }
    for (const c of roam.climbs || []) { const d = Math.hypot(c.x - st.x, c.y0 - st.y, c.z - st.z); if (d < 45 && d > 1.2) R.sprite(c.x, c.y0 + 2.4 + b, c.z, 0.34 + 0.05 * Math.sin(t * 6), '#8ff0ff', 0.9 * clamp((45 - d) / 15, 0, 1), 1, t); }
  }
  function whereami(st) { const a = roam.areas.find((q) => st.x >= q.min[0] && st.x <= q.max[0] && st.y >= q.min[1] && st.y <= q.max[1] && st.z >= q.min[2] && st.z <= q.max[2]); if (a && a.id !== here && !st.air) { here = a.id; const its = roam.crumbs.filter((q) => q.area === a.id); ui.place(a.name, its.length > 0 && its.every((q) => found.has(q.id))); } }

  function finish(time) {
    const renew = map.fresh && store.get('fresh', {})?.[map.id] !== map.fresh; if (renew) store.set('fresh', { ...store.get('fresh', {}), [map.id]: map.fresh }); /* another game under the same number: its first win counts afresh, a key already won stays */
    const old = renew ? null : best[map.id] ?? null, isBest = old === null || time < old, falls = sim.st.falls;
    const first = !has(map.id), T = themeOf(map), had = T ? golds(T.id) : 0; if (first && T) { pending = MC.levelsOf(T.id).filter((m) => !isOpen(m)); }
    if (isBest) { best[map.id] = time; store.set('best', best); }
    if (first && T) pending = pending.filter(isOpen).map((m) => m.id); else pending = pending.length && T ? pending : [];
    coached = true; store.set('coached', true);
    ui.hint(null); ui.meter(null); audio.roll(0, false); if (isBest) audio.play('best');
    go('finish'); ui.over(); const m = map.medals || {}, medal = time <= m.gold ? 'gold' : time <= m.silver ? 'silver' : time <= m.bronze ? 'bronze' : null;
    result = { map, time, note: sim.note, best: Math.min(time, old ?? time), isBest, falls, medal, key: first ? map.key : null, opens: pending.length, all: T && first && MC.levelsOf(T.id).every((m) => has(m.id)) }; { const n = T ? golds(T.id) : 0, w = T && MC.TRAILS.find((q) => q.gold === T.id); if (n > had) { result.golds = { n, of: starred(T.id).length, trail: w && w.name }; if (w && n >= result.golds.of) gift = { trail: w, of: n, room: T.name, at: performance.now() + 5200 }; } } prize = result.key; if (prize) { audio.play('key'); } audio.music(map.theme, 0);
    const a = course.at(course.finishS + 5);
    for (let i = 0; i < 90; i++) dots.push({ x: a.x + (Math.random() - 0.5) * 9, y: a.y + 5 + Math.random() * 5, z: a.z + (Math.random() - 0.5) * 9, vx: (Math.random() - 0.5) * 2, vy: 1.5 * Math.random(), vz: (Math.random() - 0.5) * 2, g: 1.6, life: 4, max: 4, size: 0.13, color: PARTY[i % PARTY.length], shape: 4, rot: Math.random() * 6, spin: (Math.random() - 0.5) * 9 });
  }
  // a race that can be lost (the vacuum caught him, a marble was first): it ends here and now, he is sad, and only a new start helps
  function lose(q) { if (mode !== 'race') return; ui.hint(null); ui.meter(null); audio.roll(0, false); buzz([40, 40, 90]); go('finish'); ui.over(); audio.play('lose'); audio.music(null); prize = null; result = { map, lost: true, ...q }; }
  let result = null;
  const PARTY = ['#ff5a5f', '#ffd23f', '#3ddc97', '#3fa7ff', '#ff8fd0', '#ffffff'];

  // ---------- particles ----------
  function puff(st, n, sp) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = sp * (0.4 + Math.random() * 0.8); dots.push({ x: st.x + Math.cos(a) * 0.4, y: st.y + 0.12, z: st.z + Math.sin(a) * 0.4, vx: Math.cos(a) * v, vy: 0.5 + Math.random() * 0.8, vz: Math.sin(a) * v, g: 0.6, life: 0.5, max: 0.5, size: 0.2 + Math.random() * 0.14, grow: 0.7, color: '#ffffff', shape: 0, rot: 0, spin: 0, a: 0.75 }); } }
  function spark(x, y, z, sp, cols, shape) { const a = Math.random() * 6.28, b = Math.random() * 3 - 1, v = sp * (0.4 + Math.random() * 0.6); dots.push({ x, y, z, vx: Math.cos(a) * v, vy: b * v * 0.6 + 1, vz: Math.sin(a) * v, g: 3, life: 0.8, max: 0.8, size: 0.16, color: cols[(Math.random() * cols.length) | 0], shape, rot: a, spin: 4 }); }
  let trail = 0; const tail = MC.createTrail(R, (store.get('look', {}) || {}).trail); // what the wheel leaves behind (js/trails.js)
  function particles(dt) {
    const st = me();
    if (st.phase === 'ride' && !st.air && mode === 'race') {
      trail += dt * st.speed * (0.5 + Math.abs(st.lean));
      while (trail > 1.3) { trail -= 1.3; const s = Math.sin(st.h), c = Math.cos(st.h); dots.push({ x: st.x - s * 0.7 + (Math.random() - 0.5) * 0.4, y: st.y + 0.1, z: st.z + c * 0.7 + (Math.random() - 0.5) * 0.4, vx: (Math.random() - 0.5) * 0.6, vy: 0.5, vz: (Math.random() - 0.5) * 0.6, g: 0, life: 0.45, max: 0.45, size: 0.13, grow: 0.5, color: '#ffffff', shape: 0, rot: 0, spin: 0, a: 0.55 }); }
    }
    { const show = mode === 'custom' && tab === 'trail'; if (show) tail.step(stand, dt, true, 8.5); else if (mode === 'race' || mode === 'finish') tail.step(st, dt, st.phase === 'ride' && !st.air || (mode === 'finish' && st.phase === 'finish' && !map.foot && !st.air)); if (show || !front()) tail.draw(t, dt); else if (tail.points.length) tail.clear(); }
    for (let i = dots.length - 1; i >= 0; i--) {
      const p = dots[i]; p.life -= dt; if (p.life <= 0) { dots.splice(i, 1); continue; }
      p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rot += p.spin * dt; if (p.grow) p.size += p.grow * dt;
      R.sprite(p.x, p.y, p.z, p.size, p.color, (p.a ?? 1) * clamp((p.life / p.max) * (p.shape === 4 ? 4 : 1.3), 0, 1), p.shape, p.rot);
    }
  }

  // ---------- camera: fixed behind the mouse, who sits in the lower third ----------
  const cam = { ready: false, foot: 0, hold: 0, calm: 0, turn: 0, show: 2.6, a: 2.6, y: 0, h: 0, x: 0, z: 0, spin: 0, eye: [0, 5, 0], at: [0, 0, 0], fov: 1.1 };
  const VIEWS = { close: [0.82, 0.88, -0.09], normal: [1, 1, 0], far: [1.28, 1.2, 0.05] }; // how far back, how high, how much wider
  let view = store.get('view', 'normal'); if (!VIEWS[view]) view = 'normal';
  // in front of him in a crowded room: how far to turn the camera so that nothing stands between it and the mouse
  let swung = { k: '', v: 0 }; function swing(st, a, r) {
    const k = mode + map.at + Math.round(st.x / 4) + ',' + Math.round(st.z / 4); if (!place || !(roam || themeOf(map))) return 0; if (swung.k === k) return swung.v; let top = -1, v = 0;
    for (const e of [0, 0.5, -0.5, 1, -1, 1.6, -1.6]) { let f = 1; for (const w of [-0.4, 0, 0.4]) { const x = -Math.sin(a + e + w), z = Math.cos(a + e + w), q = place.collider.ray(st.x, st.y + 2, st.z, x, 0.05, z, r + 2); f = Math.min(f, q / (r + 2)); } if (Math.min(1, f) - Math.abs(e) * 0.05 > top) { top = Math.min(1, f) - Math.abs(e) * 0.05; v = e; } } swung = { k, v }; return v;
  }
  function camera(dt) {
    const st = me(), asp = canvas.clientWidth / Math.max(1, canvas.clientHeight), tall = clamp((1.15 - asp) / 0.65, 0, 1); // 1 on a portrait phone, 0 in landscape
    const fov = lerp(0.9, 1.16, tall);
    if (mode === 'custom') { // he is on a turntable and sits above the picker (or left of it on a wide screen): he turns, the room stays
      cam.a = damp(cam.a ?? 2.6, cam.show + cam.turn, 6, dt); st.h = 2.6 - cam.a; const a = 2.6 + Math.sin(t * 0.6) * 0.1, squat = clamp((asp - 0.46) / 0.1, 0, 1) * tall, r = lerp(5.6, 7.6 + 2.9 * squat, tall), dx = Math.cos(a), dz = Math.sin(a), side = lerp(1.5, 0, tall);
      const px = st.x + dx * side, pz = st.z + dz * side, eyeY = st.y + 2.5;
      cam.eye = [px - Math.sin(a) * r, eyeY, pz + Math.cos(a) * r]; cam.at = [px, st.y + lerp(1.3, 0.35 - 1.25 * squat, tall), pz]; cam.fov = fov * 0.86; cam.ready = false; return;
    }
    if (mode === 'menu' || (mode === 'finish' && modeT > 1.4)) { // in front of the mouse, swaying gently from side to side
      cam.spin += dt * 0.25; const menu = mode === 'menu'; if (menu) { const w = -Math.sin(cam.spin) * 0.17; st.h = w + damp(Math.atan2(Math.sin(st.h - w), Math.cos(st.h - w)), 0, 5, dt); } /* part of it is his own turning: the less the camera moves, the truer the picture behind him */ let a = (menu ? 0 : st.h) + (menu ? 2.6 + Math.sin(cam.spin) * 0.38 : Math.PI + Math.sin(cam.spin + 0.6) * (map?.foot ? 0.16 : 0.4)), squat = clamp((asp - 0.46) / 0.1, 0, 1) * tall, r = menu ? lerp(5.9, 5.65 + 1.65 * squat, tall) : lerp(4.4, 6.4, tall), around = menu || course?.drums || course?.party ? 0 : swing(st, a, r), b0 = a; a = b0 + around; const low = map?.foot && !menu; if (low) r *= 0.68;
      cam.eye = [st.x - Math.sin(a) * r, st.y + (low ? 1.5 : 2.3), st.z + Math.cos(a) * r];
      cam.at = [st.x, st.y + (menu ? lerp(1.4, 1.92 - 0.05 * squat, tall) : lerp(0.9, -0.05, tall)), st.z]; cam.fov = fov * 0.86; cam.ready = false; if (!menu && tall < 1) { const q = (low ? 1.15 : 1.7) * (1 - tall), x = Math.cos(a) * q, z = Math.sin(a) * q; cam.eye[0] += x; cam.eye[2] += z; cam.at[0] += x; cam.at[2] += z; } /* phone on its side: he stands beside the card, not behind it */ return;
    }
    if (course?.drums || course?.party?.view) { const q = (course.drums || course.party).view(st, asp, dt, !cam.ready); cam.eye = q.eye; cam.at = q.at; cam.fov = q.fov; cam.h = 0; cam.ready = true; if (cam.shake > 0.01) { cam.shake *= Math.exp(-9 * dt); cam.eye[1] += Math.sin(t * 70) * 0.09 * cam.shake; } return; } // a beat race: the whole stage from behind
    const wide = fov + lerp(0.12, 0.1, tall) + VIEWS[view][2]; // Free Roam sits further back with a wider lens; races keep a closer view
    if (roam) return roamCamera(st, dt, wide, tall);
    const falling = st.phase === 'fall';
    const first = !cam.ready; if (first) { cam.h = st.h; cam.y = st.y; cam.x = st.x; cam.z = st.z; cam.ready = true; cam.dy = cam.side = 0; }
    cam.side = damp(cam.side, /tip|dizzy|lift/.test(st.phase) ? st.tipDir : 0, 5, dt); // toppled: shift a little so he stays in view
    if (!falling) { cam.x = st.x; cam.z = st.z; if (map.foot) { const h = course.at(Math.min(st.s + 2.5, course.length)).h, q = Math.atan2(Math.sin(h - cam.h), Math.cos(h - cam.h)); cam.h += q * (first ? 1 : 1 - Math.exp(-5 * dt)); } /* on foot the view follows the road, not where he turns */ else cam.h = st.h; cam.y = damp(cam.y, st.y, st.air ? 9 : 14, dt); }
    const own = map.cam, s = Math.sin(cam.h), c = Math.cos(cam.h); let back = (own ? own.back : lerp(6.3, 7, tall)) + Math.abs(cam.side) * 0.7, up = own ? own.up : lerp(3.3, 4.05, tall); const off = cam.side * 0.75 * tall;
    if (own && place) { // a race with a view of its own: come closer where the furniture would be in the way
      const l = Math.hypot(back, up - 2); let k = 1; for (const w of [-0.12, 0, 0.12]) { const a = cam.h + w, q = place.collider.ray(cam.x, cam.y + 2, cam.z, (-Math.sin(a) * back) / l, (up - 2) / l, (Math.cos(a) * back) / l, l + 1.5); k = Math.min(k, Math.max(0.36, (q - 1.5) / l)); }
      cam.near = cam.near === undefined ? k : damp(cam.near, k, k < cam.near ? 9 : 2, dt); back *= cam.near; up = 2 + (up - 2) * cam.near;
    }
    const eye = [cam.x - s * back + c * off, cam.y + up, cam.z + c * back + s * off];
    // tilt so that the mouse's middle (1.35 m up) lands in the lower third of the screen
    const want = own ? own.want ?? 0.3 : lerp(0.46, 0.52, tall), toMouse = Math.atan2(up - 1.35, back), tilt = toMouse - Math.atan(want * Math.tan((fov + (own?.wide || 0)) / 2));
    const look = [s * Math.cos(tilt), -Math.sin(tilt), -c * Math.cos(tilt)];
    let at = [eye[0] + look[0] * 10, eye[1] + look[1] * 10, eye[2] + look[2] * 10];
    if (falling && st.mouse) { cam.dy = damp(cam.dy, 1, 3, dt); const q = clamp(cam.dy, 0, 1) * 0.55; at = [lerp(at[0], st.mouse.x, q), lerp(at[1], st.mouse.y, q), lerp(at[2], st.mouse.z, q)]; }
    if (cam.shake > 0.01) { cam.shake *= Math.exp(-7 * dt); eye[1] += Math.sin(t * 60) * 0.12 * cam.shake; at[1] += Math.sin(t * 60) * 0.12 * cam.shake; }
    cam.eye = eye; cam.at = at; cam.fov = fov + (own?.wide || 0) + 0.05 * clamp(st.speed / 12, 0, 1);
  }

  // Free Roam: the same place behind him, but it tips with the ramps and never goes through a wall
  const WIDE = [0, 0.45, -0.45], MID = [0], LIFTS = [0, 0.3, 0.6, 0.95, -0.2];
  // How open is it around him, 0..1? Free air up behind him where a high camera would be, overhead and to both sides.
  function roomy(st, C, far) {
    const H = (cam.h ?? st.h) + (cam.yaw || 0), s = Math.sin(H), c = Math.cos(H), y = st.y + 2.2; let f = 1; for (const a of [-0.4, 0, 0.4]) { const S = Math.sin(H + a), K = Math.cos(H + a); for (const e of [0.35, 0.6]) f = Math.min(f, C.ray(st.x, y, st.z, -S * Math.cos(e), Math.sin(e), K * Math.cos(e), far + 2) / far); }
    const up = C.ray(st.x, y, st.z, 0, 1, 0, 18), l = C.ray(st.x, y + 1.5, st.z, -c, 0, -s, 14), r = C.ray(st.x, y + 1.5, st.z, c, 0, s, 14), q = (v, a, b) => clamp((v - a) / (b - a), 0, 1);
    return q(f, 0.7, 1) * q(up, 9, 15) * (0.25 + 0.75 * (q(l, 4, 11) + q(r, 4, 11)) / 2);
  }
  function roamCamera(st, dt, fov, tall) {
    const falling = st.phase === 'fall', C = roam.collider;
    if (!cam.ready) { cam.h = st.h; cam.y = st.y; cam.x = st.x; cam.z = st.z; cam.ready = true; cam.dy = cam.side = cam.pitch = cam.gaze = 0; cam.zoom = 1; cam.lift = cam.close = 0; cam.foot = afoot() ? 1 : 0; cam.hold = cam.calm = cam.yaw = cam.up = cam.min = cam.goH = cam.goV = 0; cam.near = 0.2; cam.tiltOk = false; cam.open = cam.roomy = roomy(st, C, 14); cam.look = 0; }
    if (!falling) { cam.x = st.x; cam.z = st.z; if (!look) cam.hold = Math.max(0, cam.hold - dt); cam.calm = Math.max(0, cam.calm - dt); { // Where he has turned the camera to: yaw from behind the wheel, up from the usual height. It stays while he holds it and as long as Rolliko stands; once he rolls or walks it comes home by itself
      { const k = 1 - Math.exp(-7 * dt), h = cam.goH * k, v = cam.goV * k; cam.goH -= h; cam.goV -= v; cam.yaw = wrap(cam.yaw + h); const u = cam.up + v; if (v) { cam.up = clamp(u, Math.min(cam.up, cam.lo ?? -2), Math.max(cam.up, cam.hi ?? 2)); if (cam.up !== u) cam.goV = 0; } } // the camera follows the finger with a short, soft glide
      if (/walk|stun/.test(st.phase)) { cam.h += cam.yaw; cam.yaw = 0; } const home = cam.hold ? 0 : /lift|mount/.test(st.phase) ? 3 : /climb/.test(st.phase) ? 1.6 : 1.7 * clamp((Math.abs(st.speed) - 1) / 5, 0, 1); cam.yaw *= Math.exp(-home * dt); cam.up *= Math.exp(-home * dt);
      const q = Math.atan2(Math.sin(st.h - cam.h), Math.cos(st.h - cam.h)); if (st.phase === 'walk') { if (!cam.hold) cam.h += Math.sin(q) * 1.9 * clamp(st.speed / 7, 0, 1) * dt; } else cam.h += q * (1 - Math.exp(-(st.phase === 'climb' ? 4 : /lift|mount/.test(st.phase) || cam.calm > 0 ? lerp(16, 2.6, clamp(cam.calm / 1, 0, 1)) : 16) * dt)); } cam.y = damp(cam.y, st.y, Math.abs(st.y - cam.y) > 4 ? 16 : st.air ? 10 : 14, dt); }
    cam.side = damp(cam.side, /tip|dizzy|lift/.test(st.phase) ? st.tipDir : 0, 5, dt);
    const down = !!(st.rest && st.rest.fall && st.air), foot = afoot() && !down; cam.foot = damp(cam.foot, foot ? 1 : 0, 4, dt); cam.plunge = damp(cam.plunge || 0, down ? 1 : 0, down ? 7 : 3, dt); const hd = lerp(2.3, 1.25, cam.foot), near = lerp(1, 0.68, cam.foot) * (1 + 0.3 * cam.plunge); // on foot he is small: closer and lower
    const s = Math.sin(cam.h + cam.yaw), c = Math.cos(cam.h + cam.yaw), turned = clamp((Math.abs(cam.yaw) + Math.abs(cam.up)) * 4, 0, 1), slope = st.air ? clamp(st.vy * 0.03, -0.5, 0.4) : -((st.nx || 0) * s - (st.nz || 0) * c) / Math.max(0.35, st.ny ?? 1); // rise per unit forward
    cam.pitch = damp(cam.pitch, clamp(Math.atan(slope) * 0.55, -0.6, 0.6), 4, dt);
    if (!falling && !(cam.hold && turned) && --cam.look <= 0) { cam.look = 6; cam.roomy = roomy(st, C, 14); } cam.open = damp(cam.open, st.phase === 'climb' || down ? 0 : cam.roomy, cam.roomy > cam.open ? 1.1 : 2.4, dt); const O = cam.open * cam.open * (3 - 2 * cam.open); // out in the open he is seen from higher up
    const back = near * lerp(lerp(7.4, 8.1, tall), lerp(11.2, 12.4, tall), O) * VIEWS[view][0] + Math.abs(cam.side) * 0.7 + clamp(Math.abs(st.speed) - 12, 0, 8) * 0.12, up = near * lerp(lerp(3.6, 4.4, tall), lerp(7.6, 8.8, tall), O) * VIEWS[view][1], off = cam.side * 0.75 * tall, cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch), hx = st.x, hy = cam.y + hd, hz = st.z;
    // Where he wants the camera: a distance and a height angle behind his head. If something is in the way, look for a
    // clearer angle, usually higher, over his head; only then come closer.
    const H = back * cp + (up - hd) * sp, V = (up - hd) * cp - back * sp, L = Math.hypot(H, V), el0 = Math.atan2(V, H);
    const feel = (el, wide) => { let f = 1; const ce = Math.cos(el) * L, se = Math.sin(el) * L; for (const a of wide) { const ex = -s * ce + c * (off + a), ez = c * ce + s * (off + a), l = Math.hypot(ex, se, ez), q = C.ray(hx, hy, hz, ex / l, se / l, ez / l, l + 0.45); if (q < l + 0.45) f = Math.min(f, (q - 0.45) / l); } return Math.max(0, f); };
    // The floor he stands on is a plane, tilted with a ramp: the lens always stays above it (0.5 on the wheel, 0.35 on foot)
    const rise = st.air ? 0 : clamp(-((st.nx || 0) * s - (st.nz || 0) * c) / Math.max(0.35, st.ny ?? 1), -1.2, 1.2), low = Math.asin(clamp(-(hd - lerp(0.5, 0.35, cam.foot)) / (L * Math.hypot(1, rise)), -1, 1)) - Math.atan(rise);
    cam.min = low > cam.min ? damp(cam.min, low, 16, dt) : damp(cam.min, low, 6, dt); cam.lo = Math.min(0, Math.max(low, cam.min) - el0); cam.hi = 1.38 - el0; if (cam.hold) cam.up = clamp(cam.up, cam.lo, cam.hi);
    let lift = 0; if (turned < 0.5 && feel(el0, WIDE) < 0.8) { let top = -9; for (const e of LIFTS) { const v = feel(clamp(el0 + e, -0.3, 1.25), MID) - Math.abs(e) * 0.32; if (v > top) { top = v; lift = e; } } }
    cam.lift = damp(cam.lift, lift, lift > cam.lift ? 6 : 2.2, dt); const el = clamp(clamp(el0 + cam.lift, -0.3, 1.25) + cam.up, Math.min(el0, Math.max(low, cam.min)), 1.38), free = feel(el, WIDE), least = lerp(3.3, 2.6, cam.foot) / L;
    cam.zoom = free < cam.zoom ? damp(cam.zoom, free, 20, dt) : damp(cam.zoom, free, 2.5, dt); cam.zoom = clamp(Math.min(cam.zoom, free + 0.1), least, 1); const k = cam.zoom, ce = Math.cos(el) * L * k, se = Math.sin(el) * L * k;
    const eye = [hx - s * ce + c * off, hy + se, hz + c * ce + s * off];
    cam.near = damp(cam.near, k > free ? (k - free) * L + 0.35 : 0.2, k > free ? 18 : 8, dt); // still in a wall? cut away just the part in front of the lens
    const want = lerp(lerp(0.46, 0.52, tall), lerp(0.28, 0.32, tall), O) * lerp(0.35, 1, clamp((k - 0.4) / 0.5, 0, 1)) * lerp(1, 0.5, cam.foot), tilt = Math.atan2(eye[1] - (cam.y + lerp(1.5, 0.75, cam.foot)), Math.max(0.6, ce)) - Math.atan(want * Math.tan(fov / 2)) - Math.min(cam.pitch, 0) * 0.35 + Math.max(cam.pitch, 0) * 0.12;
    cam.tilt = cam.tiltOk ? damp(cam.tilt, tilt, 12, dt) : tilt; cam.tiltOk = true; cam.close = damp(cam.close, 1 - k, 6, dt);
    let at = [eye[0] + s * Math.cos(cam.tilt) * 10, eye[1] - Math.sin(cam.tilt) * 10, eye[2] - c * Math.cos(cam.tilt) * 10];
    if (falling && st.mouse) { cam.dy = damp(cam.dy, 1, 3, dt); const q = clamp(cam.dy, 0, 1) * 0.55; at = [lerp(at[0], st.mouse.x, q), lerp(at[1], st.mouse.y, q), lerp(at[2], st.mouse.z, q)]; }
    if (cam.plunge > 0.01 && st.rest) { const q = cam.plunge * 0.6, w = st.rest, y = Math.max(st.y - 7, lerp(st.y + 0.8, w.y + 0.8, 0.5)); at = [lerp(at[0], lerp(st.x, w.cx, 0.4), q), lerp(at[1], y, q), lerp(at[2], lerp(st.z, w.cz, 0.4), q)]; } // both of them on the way down
    cam.eye = eye; cam.at = at; cam.fov = fov + 0.06 * clamp(Math.abs(st.speed) / 14, 0, 1.4) + 0.3 * cam.close;
    const Z = !cam.hold && roam.gaze && roam.gaze(st); if (Z) cam.sight = Z; cam.gaze = damp(cam.gaze || 0, Z ? 1 : 0, 2.6, dt); if (cam.gaze > 0.004 && cam.sight) { const k = MC.smooth(cam.gaze), Q = cam.sight; for (let i = 0; i < 3; i++) { cam.eye[i] = lerp(cam.eye[i], Q.eye[i], k); cam.at[i] = lerp(cam.at[i], Q.at[i], k); } cam.fov = lerp(cam.fov, Math.max(cam.fov, Math.min(1.35, Q.fov)), k); } // something high up is worth a look: the room says from where (gaze in js/roam-<room>.js)
  }

  // ---------- coaching on the very first race ----------
  function coach(dt) { if (map.foot) return;
    if (coached) return; const st = sim.st; if (sim.input.hold) held += dt; if (Math.abs(sim.input.lean) > 0.25) steered += dt;
    if (roam) { const h = held < 0.8 ? 'hold' : steered < 0.8 && modeT < 12 && modeT > 1.5 ? 'steer' : jumped < 1 && modeT > 8 && modeT < 26 ? 'jump' : null; if (h !== hintName) { hintName = h; ui.hint(h); } if (modeT > 30 && !coached) { coached = true; store.set('coached', true); } return; }
    let h = null; const ahead = [...course.steps.filter((q) => q.y1 > q.y0).map((q) => q.s), ...course.gaps.map((q) => q.s0)].filter((q) => q > st.s)[0];
    if (held < 0.8) h = 'hold'; else if (steered < 0.8 && modeT < 9 && modeT > 1.5) h = 'steer'; else if (jumped < 2 && ahead !== undefined && ahead - st.s < 24) h = 'jump';
    if (h !== hintName) { hintName = h; ui.hint(h); }
  }

  // ---------- frame ----------
  function setGfx(k) { MC.quality = { high: 2, medium: 1, low: 0 }[k] ?? 2; R.setQuality(MC.quality); slow = frames = strain = 0; }
  let last = 0, slow = 0, frames = 0, strain = 0, fresh = 3; const redraw = () => { fresh = 3; };
  // Screens that refresh 120 times a second ask for twice the work of 60, and that is mostly heat: every second picture is left out, unless he chooses 120 in the settings
  let smooth = store.get('fps', 60) > 60, beat = 0, tickAt = 0, turn = 0; const gaps = [];
  const skip = (now) => { const g = now - beat; beat = now; if (g > 2 && g < 40) { gaps.push(g); if (gaps.length > 21) gaps.shift(); } if (smooth || gaps.length < 21) return false; if (!(++tickAt % 60) || !turn) turn = Math.max(1, Math.floor(17.2 / [...gaps].sort((a, b) => a - b)[7])); return tickAt % turn !== 0; };
  function frame(now) {
    requestAnimationFrame(frame); if (skip(now)) return;
    const raw = (now - last) / 1000; last = now; tick(clamp(raw, 0, 0.05));
    // quietly lower the resolution on phones that cannot keep up
    if (mode === 'race' && raw < 0.2) { frames++; if (raw > 0.0215) slow++; if (frames >= 90) { if (slow <= 45) strain = 0; else if (++strain > 1) { if (R.q > 1 && R.scale <= 0.85 && !store.get('gfxSet', false)) { store.set('gfx', 'medium'); setGfx('medium'); ui.gfx('medium'); R.scale = 1; } else if (R.scale > 0.85) R.scale = 0.8; else if (R.q === 1 && R.scale <= 0.7 && !store.get('gfxSet', false)) { store.set('gfx', 'low'); setGfx('low'); ui.gfx('low'); R.scale = 1; } else if ((MC.worldDetail ?? 1) >= R.scale && (MC.worldDetail ?? 1) > 0.55) MC.worldDetail = (MC.worldDetail ?? 1) - 0.15; else if (R.scale > 0.55) R.scale = Math.max(0.55, R.scale - 0.15); } frames = slow = 0; } }
  }
  function tick(dt) {
    t += dt;
    if (mode === 'atlas') { atlas.tick(dt, (type, x) => { if (type === 'ready') { choose(atlas.nodes.find((q) => !q.side && !q.roam && atlas.open(q) && !atlas.has(q)) || x); return; } audio.play(type === 'open' ? 'unlock' : type, x); if (type === 'open') { buzz(15); pick = x; atlas.choose(x); showPick(); } }); }
    ahead(dt);
    if (mode !== 'pause') modeT += dt;
    if (mode === 'count' && map.party?.ask) { sim.go(); go('race'); ui.screen('race'); } // no countdown: he starts with the big Go! button
    ui.asks((mode === 'race' || mode === 'pause') && course?.live?.mode === 'wait');
    if (mode === 'count') { const n = 3 - Math.floor(modeT / 0.85); if (n < countN && n >= 0) { countN = n; ui.count(n); audio.play(n ? 'count' : 'go'); if (!n) { sim.go(); go('race'); ui.screen('race'); if (press) { press.x0 = press.x; press.y0 = press.y; press.up = false; press.back = 0; knob(); } } } }
    actor.work(); if (mode === 'custom' || studio || jobs.length) snapNext(); if (gift && gift.trail && mode === 'finish' && !result && performance.now() > gift.at) showGift(); if (gift && !gift.trail && mode === 'race' && sim.st.phase !== 'fall' && performance.now() > gift.at) { const g = gift; gift = null; pause(); if (mode === 'pause') { ui.reward(g); ui.screen('reward'); audio.play('unlock'); } }
    const st = me();
    if (mode !== 'pause' && mode !== 'menu' && mode !== 'custom' && mode !== 'atlas') {
      acc = Math.min(acc + dt, 0.1);
      while (acc >= STEP) { acc -= STEP; writeInput(); sim.step(STEP); for (const e of sim.events.splice(0)) handle(e); }
      if (songs.length) { for (const e of songs.splice(0)) if (mode === 'race') audio.band(e, e.at - sim.T - acc); }
    }
    if (roam?.gates) gates(mode === 'pause' ? 0 : dt);
    if (roam && mode === 'race') { actor.mood(roam.moods?.(st) || null); ui.act(st.can); whereami(st); comboT -= dt; if (comboT < 0) combo = 0; audio.roll(clamp(Math.abs(st.speed) / 12, 0, 1), !st.air && st.phase === 'ride'); coach(dt); }
    else if (mode === 'race') { if (haz) { let k = 0; for (const h of haz.things) { const q = h.chaser?.(); if (q !== null && q !== undefined) k = Math.max(k, clamp(1 - (st.s - q - 4) / 12, 0.12, 1)); } ui.danger(k); const m = haz.things.find((h) => h.rank); ui.rank(m ? m.rank(st) : 0, m ? m.race.length + 1 : 0); } ui.hearts(st.hearts ?? null, course.drums?.hearts); ui.tag(sim.tag ?? null); ui.hud({ time: st.time, progress: st.progress, speed: st.speed, falls: st.falls }); audio.roll(clamp(st.speed / 12, 0, 1), !st.air && st.phase === 'ride'); coach(dt); }
    if (mode === 'finish' && modeT > 2.6 && result) { ui.results(result); ui.screen('results'); result = null; }
    if (mode !== 'pause') fresh = 3; else if (fresh > 0) fresh--; else return; // paused: nothing moves, so the picture stays as it is and the phone rests
    draw(mode === 'pause' ? 0 : dt);
  }
  // the room itself is built while there is time for it: quietly on the menu once he rests on a card, faster while he looks at its map, never during a race
  let idle = 0, idleAt = '';
  function ahead(dt) {
    if (mode === 'atlas') { scenery(dt); prepare(atlasId, 7); return; } if (mode === 'pause' || mode === 'finish') scenery(dt); /* he may go to the menu from here */ if (mode !== 'menu') { idle = 0; return; }
    if (idleAt !== wanted) { idleAt = wanted; idle = 0; } idle += dt; if (idle > 0.4 && layers.length) tiles.ready(actor.look.fur); /* the pictures of the Customize screen, before he opens it */ if (idle > 1.2 && layers.length === 1 && [...backs.all.values()].every((e) => e.ready || e.failed)) prepare(wanted, 2.5);
  }
  // a race with night: true sees the room by moonlight
  const NIGHT = { dapple: 0, sunGain: 1, ambientGain: 0.55, reflectTop: [0.3, 0.38, 0.75, 0], sunColor: [0.13, 0.19, 0.32], ambientSky: [0.38, 0.50, 0.86], ambientGround: [0.40, 0.34, 0.52], fog: [0.09, 0.14, 0.35, 0], fogNear: 30, fogFar: 260, skyTop: [0.05, 0.07, 0.22, 0], skyMid: [0.12, 0.14, 0.36, 0], skyBottom: [0.1, 0.1, 0.28, 0] };
  let moonlit = null; const dusk = (env) => (map.night ? Object.assign(moonlit = moonlit || {}, env, place?.NIGHT || NIGHT) : env);
  // the menu: a picture, Rolliko, his shadow and a little dust in the light
  const SKY = { sun: [-0.5, 1, 0.34], sunGain: 1.45, sunColor: [0.5, 0.44, 0.31], ambientSky: [0.57, 0.62, 0.75], ambientGround: [0.6, 0.6, 0.62], fog: '#c4ecff', fogNear: 150, fogFar: 640, skyTop: '#1f8dff', skyMid: '#c9f0ff', skyBottom: '#fff3e2' };
  let drawn = 0;
  function drawFront(dt) {
    scenery(dt); if (story.covers && drawn > 40) return; /* nothing of it shows; the first pictures are drawn all the same, so that the menu is there at once when the star opens */ drawn++; camera(dt); const st = stand, dry = MC.test?.nodraw; if (!dry) R.begin({ eye: cam.eye, at: cam.at, fov: cam.fov, near: 0.2, far: 420, focus: [0, 0, 0], shadowSize: 54 }, SKY);
    if (!dry && layers.length) { R.scene = layers; R.env = backs.light(layers); }
    const rolls = mode === 'custom' && tab === 'trail'; if (rolls) stand.roll += (8.5 * dt) / 0.85; if (mode === 'menu') ui.dance(audio.beat(), t, dt); actor.draw(R, rolls ? { ...st, phase: 'ride', speed: 8.5 } : st, t, dt, { menu: true, speedMax: 12, flash: 0 }); if (dry) { R.queue.length = R.sprites.length = 0; return; }
    for (let i = 0; i < 16; i++) { const a = i * 2.4 + Math.sin(t * 0.07 + i) * 0.4, r = 2.5 + ((i * 37) % 11), y = 0.6 + ((i * 1.7 + t * 0.09) % 5.5); R.sprite(Math.sin(a) * r, y, Math.cos(a) * r, 0.05 + 0.02 * (i % 3), '#fff6dc', 0.5 * Math.sin((y / 6.1) * Math.PI) ** 2, 0); }
    particles(dt); R.end();
  }
  function draw(dt) {
    if (front()) return drawFront(dt); if (mode === 'atlas') return; /* the race map is a drawing: nothing to render */ const st = sim.st; if (dt > 0 || !cam.ready) camera(dt); if (MC.test?.nodraw) { actor.draw(R, st, t, dt, { menu: false, speedMax: 12, flash: 0 }); R.queue.length = R.sprites.length = 0; return; }
    const themed = place && world !== place && !!themeOf(map);
    R.begin({ eye: cam.eye, at: cam.at, fov: cam.fov, near: roam ? cam.near : 0.45, far: roam || themed ? 420 : 1000, focus: [st.x + Math.sin(cam.h + (roam ? cam.yaw || 0 : 0)) * 9, st.y, st.z - Math.cos(cam.h + (roam ? cam.yaw || 0 : 0)) * 9], shadowSize: roam ? 46 : 34 }, roam?.ambient ? roam.ambient(st) || world.env : themed ? dusk(place.ambient?.(st) || place.env) : world.env);
    if (themed) place.draw(R, t, st); world.draw(R, t, st); crumbs(st); markers(st); if (roam?.gates) { MC.drawGates(R, roam.gates, t, (k) => hasKey(placeId, k)); }
    if (prize && mode === 'finish' && modeT > 0.5) { const k = Math.min(1, (modeT - 0.5) / 0.5); MC.drawKey(R, prize, st.x, st.y + (map.foot ? 2.7 : 4.1) + Math.sin(t * 3) * 0.12, st.z, t * 2.2, 0.95 * k * (1 + 0.4 * Math.sin(k * Math.PI))); }
    const blink = st.invuln > 0 ? (Math.sin(st.invuln * Math.PI * (st.invuln < 1.2 ? 9 : 6)) > 0 ? 0.8 : 0) : 0;
    actor.draw(R, st, t, dt, { menu: false, speedMax: 12, flash: blink }); balance(st, dt);
    particles(dt); R.end();
    if (mode === 'race') {
      if (st.charging && st.phase === 'ride') { const h = actor.head(st), side = lerp(1.25, 1.25, 0), p = R.project(h[0] + Math.cos(st.h) * side, h[1] + 0.25, h[2] + Math.sin(st.h) * side); ui.meter({ x: clamp(p.x, 44, innerWidth - 44), y: p.y, charge: st.charge }); } else ui.meter(null);
    }
  }

  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (mode === 'race' || mode === 'count') pause(); });
  canvas.addEventListener('webglcontextrestored', () => location.reload());

  // ---------- go ----------
  setTimeout(() => audio.ready(['menu', ...MC.themes.map((q) => q.id)]), 400);
  show(); R.turnTo('menu'); ui.screen('menu'); audio.music('menu'); setTimeout(loaded, 6000); // it goes as soon as the picture is there
  addEventListener('resize', () => { R.resize(); redraw(); });
  if (/[#&]test/.test(location.hash)) MC.test = { story, onHim, snap, tiles, ui, audio, best, opened, openAtlas, choose, back, get atlas() { return atlas; }, kept, prepare, backs, layers, stand, get wanted() { return wanted; }, get work() { return work; }, get place() { return place; }, get haz() { return haz; }, tick, start, menu, R, get sim() { return sim; }, get course() { return course; }, get roam() { return roam; }, found, cam, get mode() { return mode; }, actor, custom, dress, get world() { return world; }, set coached(v) { coached = v; } };
  else { last = performance.now(); requestAnimationFrame(frame); }
})();
