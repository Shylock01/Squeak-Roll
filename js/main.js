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
  const best = store.get('best', {}) || {};
  let coached = store.get('coached', false), sound = store.get('sound', true);

  // ---------- setup ----------
  const canvas = $('view');
  let R; MC.quality = { high: 2, medium: 1, low: 0 }[store.get('gfx', 'high')] ?? 2;
  try { R = new MC.Renderer(canvas); } catch (e) { console.warn(e); $('loading')?.remove(); if ($('nogl')) $('nogl').hidden = false; return; }
  const actor = MC.createMouse(R, store.get('look', {}) || {}), audio = MC.createAudio();
  audio.mute(!sound);
  let roam = null; // the Free Roam place, or null in the races
  const found = new Set(store.get('crumbs', []) || []); let here = ''; // crumbs picked up so far, and the area he is in
  let map, course, world, sim, mode = 'menu', t = 0, acc = 0, modeT = 0, countN = 0, hintName = null, held = 0, steered = 0, jumped = 0;
  const dots = []; // particles

  function load(id) {
    if (id === 'roam' && roam) return reset(); // still standing from last time
    if (world) world.dispose(R); roam = course = null;
    if (id === 'roam' && MC.ROAM) { map = MC.ROAM; world = roam = MC.createRoam(R); return reset(); }
    map = MC.maps.find((m) => m.id === id) || MC.maps[0];
    store.set('map', map.id);
    course = MC.buildCourse(map); world = MC.createWorld(R, course); reset();
  }
  function reset() {
    here = '';
    if (roam) { sim = MC.createRoamSim(roam); for (const c of roam.crumbs) if (found.has(c.id)) sim.collected.add(c.id); } else sim = MC.createSim(course);
    dots.length = 0; acc = 0; cam.ready = false; press = null; ui?.meter(null); ui?.pad(null); ui?.foot(false); ui?.act(null); look = null;
  }

  // ---------- touch: a thumbstick. Press the circle to roll, sideways to lean, up to crouch and charge, down to reverse ----------
  let orbit = null; // turning the mouse round on the customize screen
  let press = null; // { id, x0, y0, x, y, up }
  const reach = () => clamp(Math.min(innerWidth, innerHeight) * 0.27, 80, 150); // drag length for lean = 1
  const UP_ON = 34, UP_OFF = 20; // px of upward slide that starts and ends the crouch
  const BACK_ON = 26, BACK_OFF = 14; // px of downward slide that starts and ends reversing
  function down(e) {
    if (mode === 'custom') { orbit = { id: e.pointerId, x: e.clientX }; return; }
    if (mode !== 'race' && mode !== 'count') return;
    if ((press && !afoot()) || (press && look) || (e.pointerType === 'mouse' && e.button)) return;
    e.preventDefault(); audio.unlock();
    const b = ui.padBox(), foot = afoot(); if (Math.hypot(e.clientX - b.x, e.clientY - b.y) > b.r + (foot ? 34 : 20)) { if (foot && !look) { look = { id: e.pointerId, x: e.clientX }; try { canvas.setPointerCapture(e.pointerId); } catch { /* gone */ } } return; } // a little forgiving round the rim; elsewhere, on foot, a drag looks round
    if (foot) { press = { id: e.pointerId, foot: true, cx: b.x, cy: b.y, x: e.clientX, y: e.clientY, r: b.r }; try { canvas.setPointerCapture(e.pointerId); } catch { /* gone */ } knob(); return; }
    press = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, up: false, back: 0, r: b.r }; knob();
    try { canvas.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
  }
  function move(e) {
    if (orbit && e.pointerId === orbit.id) { cam.turn -= (e.clientX - orbit.x) * 0.011; orbit.x = e.clientX; return; }
    if (look && e.pointerId === look.id) { cam.h += (e.clientX - look.x) * 0.0085; look.x = e.clientX; cam.hold = 1.2; return; }
    if (!press || e.pointerId !== press.id) return;
    if (press.foot) { press.x = e.clientX; press.y = e.clientY; knob(); return; }
    press.x = e.clientX; press.y = e.clientY;
    const lim = reach() * 1.25, dx = press.x - press.x0;
    if (Math.abs(dx) > lim) press.x0 = press.x - Math.sign(dx) * lim; // the anchor follows, so turning back is quick
    const rise = press.y0 - press.y;
    if (!press.up && rise > UP_ON) press.up = true; else if (press.up && rise < UP_OFF) press.up = false;
    if (press.up && rise > 120) press.y0 = press.y + 120;
    // reversing needs a clear downward slide, so a thumb that swings low while leaning does not set it off
    const drop = -rise; if (!press.back ? drop > BACK_ON && drop > Math.abs(press.x - press.x0) * 0.7 : drop > BACK_OFF) press.back = clamp((drop - BACK_OFF) / 40, 0.35, 1); else press.back = 0;
    if (drop > 80) press.y0 = press.y - 80;
    knob();
  }
  const afoot = () => !!roam && /walk|climb|stun/.test(sim.st.phase); let look = null;
  // on foot the stick is an ordinary one: from the middle of the circle, any direction, further is faster
  const stick = () => { const k = press.r * 0.72; let x = (press.x - press.cx) / k, y = (press.cy - press.y) / k; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } return [x, y]; };
  function knob() { if (!press) return ui.pad(null); if (press.foot) { const [x, y] = stick(); return ui.pad({ x: x * (press.r - 16), y: -y * (press.r - 16) }); } if (press.back) backed = true; let x = press.x - press.x0, y = press.y - press.y0; const l = Math.hypot(x, y), m = press.r - 14; if (l > m) { x *= m / l; y *= m / l; } ui.pad({ x, y, back: press.back > 0 }); }
  const lift = (e) => { if (orbit && e.pointerId === orbit.id) orbit = null; if (look && e.pointerId === look.id) look = null; if (press && e.pointerId === press.id) { press = null; knob(); } };
  const cancel = (e) => { orbit = null; if (look && e.pointerId === look.id) look = null; if (press && e.pointerId === press.id) { press.up = false; writeInput(); sim.step(STEP); press = null; knob(); } }; // a system gesture must not fire a jump
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', lift);
  canvas.addEventListener('pointercancel', cancel);
  for (const n of ['touchstart', 'touchmove']) canvas.addEventListener(n, (e) => e.cancelable && e.preventDefault(), { passive: false });
  addEventListener('contextmenu', (e) => e.preventDefault());
  // keyboard, for playing on a computer: arrows to lean, Up or W to roll, Space to charge
  const keys = new Set(); let kLean = 0, kUp = false;
  addEventListener('keydown', (e) => { if (mode !== 'race' && mode !== 'count') return; if (/^(Arrow|Space|Key[WASD])/.test(e.code)) { keys.add(e.code); e.preventDefault(); } if (e.code === 'Escape' && mode === 'race') pause(); if (roam && mode === 'race' && !e.repeat) { if (e.code === 'KeyE') sim.tap('act'); if (e.code === 'Space' && afoot()) sim.tap('jump'); } });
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
    inp.hold = !(kUp && !up) && (up || rev || keys.has('ArrowUp') || keys.has('KeyW')); kUp = up; inp.up = up; inp.back = rev ? 1 : 0; // letting go of Space jumps even with Up held inp.lean = inp.hold || L || Rt ? kLean : 0;
  }

  // ---------- race flow ----------
  function go(name) { mode = name; modeT = 0; }
  // Full screen hides every bar around the game. Browsers allow it only from a tap, so it starts with START (or its own button).
  const canFull = () => !!document.fullscreenEnabled && !matchMedia('(display-mode: fullscreen)').matches || !!document.fullscreenElement;
  function full(on) { try { if (on && !document.fullscreenElement) document.documentElement.requestFullscreen({ navigationUI: 'hide' })?.catch(() => {}); else if (!on && document.fullscreenElement) document.exitFullscreen()?.catch(() => {}); } catch { /* not allowed here */ } }
  document.addEventListener('fullscreenchange', () => { R.resize(); ui.setFull(!!document.fullscreenElement); if (!document.fullscreenElement && (mode === 'race' || mode === 'count')) pause(); });
  function start(id) {
    audio.unlock(); if (!map || id !== map.id) load(id); else reset();
    ui.hint(null); hintName = null; held = steered = jumped = 0;
    if (roam) { sim.go(); go('race'); ui.screen('race'); audio.play('go'); audio.music('race'); ui.tally(count(), roam.crumbs.length); return; }
    go('count'); countN = 4; ui.screen('count'); audio.music('race');
  }
  const count = () => MC.ROAM ? [...found].filter((id) => !roam || roam.crumbs.some((c) => c.id === id)).length : 0;
  function menu() { if (mode !== 'custom') reset(); cam.a = cam.show = 2.6; go('menu'); ui.meter(null); ui.hint(null); ui.screen('menu'); audio.music('menu'); audio.roll(0, false); }
  // customize screen: the camera shows off the part being changed
  function custom(tab) { if (mode !== 'custom') go('custom'); cam.turn = 0; cam.show = tab === 'wheel' ? 1.75 : tab === 'acc' && actor.look.acc === 'cape' ? 0.75 : 2.6; ui.screen('custom'); }
  function dress(part, id) { actor.setLook({ [part]: id }); store.set('look', { fur: actor.look.fur, acc: actor.look.acc, wheel: actor.look.wheel }); custom(part); for (let i = 0; i < 10; i++) { const st = sim.st; spark(st.x, st.y + (part === 'wheel' ? 0.9 : 2.3), st.z, 2.6, ['#ffffff', '#fff2a8', '#ffd23f'], 1); } }
  // small pictures for the picker, drawn by a second renderer that is thrown away afterwards, one per frame
  let studio = null;
  function snap(part, id, cv) {
    if (!studio) { const c = document.createElement('canvas'), r = new MC.Renderer(c, true); r.resize = () => {}; c.width = c.height = 144; studio = { c, r, a: MC.createMouse(r) }; }
    const { c, r, a } = studio, st = { ...sim.st, x: 0, y: 0, z: 0, h: 0, speed: 0, vy: 0, lean: 0, crouch: 0, charge: 0, tip: 0, roll: 0.35, air: false, phase: 'ready', phaseT: 0, phaseLen: 0, landT: 9 };
    a.setLook({ fur: actor.look.fur, acc: 'scarf', wheel: 'cheddar', [part]: id });
    const bg = '#cdeeff', env = { sun: [-0.6, 1, id === 'cape' ? 0.7 : -0.8], sunColor: '#8a7f66', ambientSky: '#aab4c6', ambientGround: '#8d8598', fog: bg, fogNear: 90, fogFar: 99, skyTop: bg, skyMid: bg, skyBottom: bg };
    const view = part === 'wheel' ? { eye: [-3.1, 1.25, -1.5], at: [0, 0.85, 0], fov: 0.6 } : id === 'cape' ? { eye: [-1.1, 2.7, 2.6], at: [0, 2.22, 0.1], fov: 0.5 } : { eye: [-0.85, 2.7, -2.25], at: [0, part === 'fur' ? 2.42 : 2.58, 0], fov: part === 'fur' ? 0.38 : 0.52 };
    r.begin(view, env); a.draw(r, st, 0.4, 0, { menu: true, speedMax: 12 }); r.end();
    cv.width = cv.height = 144; cv.getContext('2d').drawImage(c, 0, 0);
  }
  const jobs = [];
  function snapNext() { if (jobs.length) { const j = jobs.shift(); try { snap(...j); } catch (e) { console.warn(e); jobs.length = 0; } } else if (studio) { studio.r.gl.getExtension('WEBGL_lose_context')?.loseContext(); studio = null; } }
  function pause() { if (mode !== 'race' && mode !== 'count') return; pausedFrom = mode; go('pause'); press = null; ui.pad(null); keys.clear(); ui.meter(null); audio.roll(0, false); ui.screen('pause'); }
  let pausedFrom = 'race';
  let wanted = null; // map picked in the carousel, loaded on the next frame
  function resume() { if (mode !== 'pause') return; if (pausedFrom === 'count') { countN = 4; go('count'); ui.screen('count'); } else { go('race'); ui.screen('race'); } }
  const ui = MC.createUI({
    gfx: store.get('gfx', 'high'), onGfx: (k) => { audio.play('tap'); store.set('gfx', k); store.set('gfxSet', true); setGfx(k); R.scale = 1; MC.worldDetail = 1; },
    view: store.get('view', 'normal'), onView: (k) => { audio.play('tap'); store.set('view', k); view = k; cam.ready = false; }, // shows at once behind the sheet
    side: store.get('side', 'right'), onSide: (k) => { audio.play('tap'); store.set('side', k); },
    maps: MC.maps, sound, roam: MC.ROAM, mode: store.get('mode', 'race'), crumbs: count,
    onMode: (m, id) => { audio.unlock(); audio.play('tap'); store.set('mode', m); wanted = m === 'roam' ? 'roam' : id; if (wanted === map.id) wanted = null; if (mode === 'menu') audio.music('menu'); }, selected: store.get('map', 'meadow'), best: (id) => best[id] ?? null,
    onSelect: (id) => { audio.unlock(); audio.play('tap'); wanted = map && id !== map.id ? id : null; if (mode === 'menu') audio.music('menu'); },
    onStart: (id) => { audio.unlock(); audio.play('tap'); wanted = null; if (canFull() && store.get('full', matchMedia('(pointer: coarse)').matches)) full(true); start(id); },
    canFull: canFull(), onFull: () => { const on = !document.fullscreenElement; audio.unlock(); audio.play('tap'); store.set('full', on); full(on); },
    onJump: () => { if (roam && mode === 'race') sim.tap('jump'); }, onAct: () => { if (roam && mode === 'race') sim.tap('act'); },
    onPause: pause, onReset: () => { audio.play('tap'); start(map.id); }, onResume: () => { audio.play('tap'); resume(); }, onRestart: () => { audio.play('tap'); start(map.id); },
    look: actor.look, onCustom: (tab) => { audio.unlock(); audio.play('tap'); custom(tab); }, onDress: (part, id) => { audio.play('mount'); dress(part, id); }, onSnap: (part, id, cv) => jobs.push([part, id, cv]),
    onMenu: () => { audio.play('tap'); menu(); },
    onSound: (on) => { sound = on; store.set('sound', on); audio.unlock(); audio.mute(!on); if (on && mode === 'menu') audio.music('menu'); },
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (mode === 'race' || mode === 'count') pause(); } });

  const buzz = (ms) => { try { if (sound) navigator.vibrate?.(ms); } catch { /* not allowed here */ } };
  function handle(ev) {
    const st = sim.st;
    if (ev.type !== 'go') audio.play(ev.type, ev.type === 'crumb' ? combo++ : ev.power ?? ev.impact);
    switch (ev.type) {
      case 'jump': puff(st, 8, 1.6); jumped++; buzz(12); break;
      case 'land': puff(st, 4 + Math.round(6 * clamp((ev.impact || 0) / 8, 0, 1)), 2); buzz(8); break;
      case 'bump': puff(st, 5, 1.2); buzz(15); if (roam && !backed && bumps++ < 2) ui.toast('Slide down to reverse'); break;
      case 'tip': buzz([20, 60, 30]); break;
      case 'foot': press = null; look = null; ui.pad(null); ui.foot(true); cam.hold = 0; if (walks++ < 2) ui.toast('On foot! Get back on any time'); break;
      case 'grab': audio.play('mount'); buzz(8); break;
      case 'lift': press = null; look = null; ui.pad(null); ui.foot(false); cam.calm = 2.2; if (!roam) ui.toast('Up you get!'); break;
      case 'mount': puff(st, 6, 1.2); break;
      case 'thud': audio.play('land', ev.impact); puff(ev, 6, 1.8); buzz(8); break;
      case 'stun': audio.play('dizzy'); puff(st, 14, 2.4); buzz([30, 50, 40]); break;
      case 'fall': buzz(40); break;
      case 'respawn': if (roam && !afoot()) ui.foot(false); ui.toast('Try again!'); cam.ready = false; for (let i = 0; i < 14; i++) spark(st.x, st.y + 1, st.z, 3, ['#ffffff', '#fff2a8'], 1); break;
      case 'rescue': for (let i = 0; i < 8; i++) spark(st.x, st.y + 1, st.z, 2, ['#ffffff', '#c8f4ff'], 1); break;
      case 'crumb': grab(ev); break;
      case 'bounce': puff(st, 10, 2.2); buzz(14); break;
      case 'finish': finish(ev.time); break;
    }
  }
  // ---------- crumbs ----------
  let walks = 0, backed = false, bumps = 0; // has he been shown, or found, reverse yet?
  let combo = 0, comboT = 0, crumbMesh = null;
  function grab(ev) {
    comboT = 2.5; found.add(ev.id); store.set('crumbs', [...found]); const c = roam.crumbs.find((q) => q.id === ev.id), n = count(), all = roam.crumbs.length; ui.tally(n, all, true); buzz(8);
    if (c) for (let i = 0; i < 12; i++) spark(c.x, c.y, c.z, 3.2, ['#ffe25a', '#ffffff', '#ffb52e'], 1);
    if (n >= all) { audio.play('best'); ui.toast('Every last crumb!'); ui.cheer(true); return; }
    const mine = c && roam.crumbs.filter((q) => q.area === c.area); if (mine && mine.every((q) => found.has(q.id))) { const a = roam.areas.find((q) => q.id === c.area); ui.toast(a ? `${a.name}: all found!` : 'All found!'); audio.play('respawn'); }
  }
  function crumbGeom() {
    const G = MC.G, sh = [[-0.42, -0.24], [0.4, -0.3], [0.5, 0.1], [0.24, 0.34], [-0.1, 0.3]], side = '#ffc02e', g = G.extrude(sh, 0.44, [1, 0.87, 0.3, 0.3], [1, 0.76, 0.2, 0.25]);
    for (const [x, y, r] of [[-0.12, -0.03, 0.1], [0.22, 0.08, 0.075], [0.16, -0.17, 0.06]]) for (const z of [0.222, -0.222]) G.into(g, G.xf(G.disc(r, '#e8920f', 10), M.mul(M.t(x, y, z), M.rx(z > 0 ? Math.PI / 2 : -Math.PI / 2)))); return G.xf(g, M.s(1.15));
  }
  const CRUMB = { gloss: 0.4, shine: 40, rim: 0.6, cast: false, noShadow: true };
  function crumbs(st) {
    if (!roam) return; crumbMesh = crumbMesh || R.mesh(crumbGeom()); const e = cam.eye;
    for (let i = 0; i < roam.crumbs.length; i++) {
      const c = roam.crumbs[i]; if (sim.collected.has(c.id)) continue; const dx = c.x - e[0], dy = c.y - e[1], dz = c.z - e[2], d2 = dx * dx + dy * dy + dz * dz; if (d2 > 14000 || (dx * R.fwd[0] + dy * R.fwd[1] + dz * R.fwd[2] < -2)) continue;
      const y = c.y + Math.sin(t * 2.2 + i) * 0.14; R.draw(crumbMesh, M.mul(M.t(c.x, y, c.z), M.ry(t * 1.6 + i), M.rz(0.25)), CRUMB); if (d2 < 1600) R.light(c.x, y, c.z, 7, '#ffd45a', 1.3 + 0.2 * Math.sin(t * 3 + i)); R.sprite(c.x, y, c.z, 1.15 + 0.12 * Math.sin(t * 3 + i), '#ffe88a', 0.34, 0);
      const tw = (t * 0.7 + i * 0.37) % 1; if (d2 < 3000 && tw < 0.35) R.sprite(c.x + Math.sin(i * 7 + Math.floor(t * 0.7 + i * 0.37) * 3) * 0.6, y + 0.35, c.z, 0.24 * Math.sin((tw / 0.35) * Math.PI), '#ffffff', 1, 1, t);
    }
  }
  // on foot: a bobbing ring over the wheel he left, and a glint at the foot of every ladder and rope nearby
  function markers(st) {
    if (!roam || !afoot()) return; const r = st.rest, b = Math.sin(t * 4) * 0.15;
    if (r && !r.fall) { const d = Math.hypot(r.cx - st.x, r.y - st.y, r.cz - st.z); const e = Math.hypot(r.cx - cam.eye[0], r.y + 2 - cam.eye[1], r.cz - cam.eye[2]); if (d > 5 && e > 9) { const k = clamp(d / 22, 1, 4); R.sprite(r.cx, r.y + 1.7 + k * 0.5 + b, r.cz, 0.5 * k, '#ffd23f', 0.95, 2); R.sprite(r.cx, r.y + 1.7 + k * 0.5 + b, r.cz, 0.24 * k, '#ff7a35', 0.95, 3); } }
    for (const c of roam.climbs || []) { const d = Math.hypot(c.x - st.x, c.y0 - st.y, c.z - st.z); if (d < 45 && d > 1.2) R.sprite(c.x, c.y0 + 2.4 + b, c.z, 0.34 + 0.05 * Math.sin(t * 6), '#8ff0ff', 0.9 * clamp((45 - d) / 15, 0, 1), 1, t); }
  }
  function whereami(st) { const a = roam.areas.find((q) => st.x >= q.min[0] && st.x <= q.max[0] && st.y >= q.min[1] && st.y <= q.max[1] && st.z >= q.min[2] && st.z <= q.max[2]); if (a && a.id !== here && !st.air) { here = a.id; ui.place(a.name); } }

  function finish(time) {
    const old = best[map.id] ?? null, isBest = old === null || time < old, falls = sim.st.falls;
    if (isBest) { best[map.id] = time; store.set('best', best); }
    coached = true; store.set('coached', true);
    ui.hint(null); ui.meter(null); audio.roll(0, false); if (isBest) audio.play('best');
    go('finish'); const m = map.medals || {}, medal = time <= m.gold ? 'gold' : time <= m.silver ? 'silver' : time <= m.bronze ? 'bronze' : null;
    result = { time, best: Math.min(time, old ?? time), isBest, falls, medal };
    const a = course.at(course.finishS + 5);
    for (let i = 0; i < 90; i++) dots.push({ x: a.x + (Math.random() - 0.5) * 9, y: a.y + 5 + Math.random() * 5, z: a.z + (Math.random() - 0.5) * 9, vx: (Math.random() - 0.5) * 2, vy: 1.5 * Math.random(), vz: (Math.random() - 0.5) * 2, g: 1.6, life: 4, max: 4, size: 0.13, color: PARTY[i % PARTY.length], shape: 4, rot: Math.random() * 6, spin: (Math.random() - 0.5) * 9 });
  }
  let result = null;
  const PARTY = ['#ff5a5f', '#ffd23f', '#3ddc97', '#3fa7ff', '#ff8fd0', '#ffffff'];

  // ---------- particles ----------
  function puff(st, n, sp) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = sp * (0.4 + Math.random() * 0.8); dots.push({ x: st.x + Math.cos(a) * 0.4, y: st.y + 0.12, z: st.z + Math.sin(a) * 0.4, vx: Math.cos(a) * v, vy: 0.5 + Math.random() * 0.8, vz: Math.sin(a) * v, g: 0.6, life: 0.5, max: 0.5, size: 0.2 + Math.random() * 0.14, grow: 0.7, color: '#ffffff', shape: 0, rot: 0, spin: 0, a: 0.75 }); } }
  function spark(x, y, z, sp, cols, shape) { const a = Math.random() * 6.28, b = Math.random() * 3 - 1, v = sp * (0.4 + Math.random() * 0.6); dots.push({ x, y, z, vx: Math.cos(a) * v, vy: b * v * 0.6 + 1, vz: Math.sin(a) * v, g: 3, life: 0.8, max: 0.8, size: 0.16, color: cols[(Math.random() * cols.length) | 0], shape, rot: a, spin: 4 }); }
  let trail = 0;
  function particles(dt) {
    const st = sim.st;
    if (st.phase === 'ride' && !st.air && mode === 'race') {
      trail += dt * st.speed * (0.5 + Math.abs(st.lean));
      while (trail > 1.3) { trail -= 1.3; const s = Math.sin(st.h), c = Math.cos(st.h); dots.push({ x: st.x - s * 0.7 + (Math.random() - 0.5) * 0.4, y: st.y + 0.1, z: st.z + c * 0.7 + (Math.random() - 0.5) * 0.4, vx: (Math.random() - 0.5) * 0.6, vy: 0.5, vz: (Math.random() - 0.5) * 0.6, g: 0, life: 0.45, max: 0.45, size: 0.13, grow: 0.5, color: '#ffffff', shape: 0, rot: 0, spin: 0, a: 0.55 }); }
    }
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
  function camera(dt) {
    const st = sim.st, asp = canvas.clientWidth / Math.max(1, canvas.clientHeight), tall = clamp((1.15 - asp) / 0.65, 0, 1); // 1 on a portrait phone, 0 in landscape
    const fov = lerp(0.9, 1.16, tall);
    if (mode === 'custom') { // turntable: he sits above the picker (or left of it on a wide screen)
      cam.a = damp(cam.a ?? 2.6, cam.show + cam.turn, 6, dt); const a = st.h + cam.a + Math.sin(t * 0.6) * 0.1, squat = clamp((asp - 0.46) / 0.1, 0, 1) * tall, r = lerp(5.6, 7.6 + 2.9 * squat, tall), dx = Math.cos(a), dz = Math.sin(a), side = lerp(1.5, 0, tall);
      const px = st.x + dx * side, pz = st.z + dz * side, eyeY = st.y + 2.5;
      cam.eye = [px - Math.sin(a) * r, eyeY, pz + Math.cos(a) * r]; cam.at = [px, st.y + lerp(1.3, 0.35 - 1.25 * squat, tall), pz]; cam.fov = fov * 0.86; cam.ready = false; return;
    }
    if (mode === 'menu' || (mode === 'finish' && modeT > 1.4)) { // in front of the mouse, swaying gently from side to side
      cam.spin += dt * 0.25; const menu = mode === 'menu', a = st.h + (menu ? 2.6 + Math.sin(cam.spin) * 0.55 : Math.PI + Math.sin(cam.spin + 0.6) * 0.4), squat = clamp((asp - 0.46) / 0.1, 0, 1) * tall, r = menu ? lerp(6.6, 7.2 + 1.5 * squat, tall) : lerp(4.4, 6.4, tall);
      cam.eye = [st.x - Math.sin(a) * r, st.y + 2.3, st.z + Math.cos(a) * r];
      cam.at = [st.x, st.y + (menu ? lerp(1.35, 1.62 + 0.3 * squat, tall) : lerp(0.9, -0.05, tall)), st.z]; cam.fov = fov * 0.86; cam.ready = false; return;
    }
    const wide = fov + lerp(0.12, 0.1, tall) + VIEWS[view][2]; // Free Roam sits further back with a wider lens; races keep a closer view
    if (roam) return roamCamera(st, dt, wide, tall);
    const falling = st.phase === 'fall';
    if (!cam.ready) { cam.h = st.h; cam.y = st.y; cam.x = st.x; cam.z = st.z; cam.ready = true; cam.dy = cam.side = 0; }
    cam.side = damp(cam.side, /tip|dizzy|lift/.test(st.phase) ? st.tipDir : 0, 5, dt); // toppled: shift a little so he stays in view
    if (!falling) { cam.x = st.x; cam.z = st.z; cam.h = st.h; cam.y = damp(cam.y, st.y, st.air ? 9 : 14, dt); }
    const back = lerp(6.3, 7, tall) + Math.abs(cam.side) * 0.7, off = cam.side * 0.75 * tall, up = lerp(3.3, 4.05, tall), s = Math.sin(cam.h), c = Math.cos(cam.h);
    const eye = [cam.x - s * back + c * off, cam.y + up, cam.z + c * back + s * off];
    // tilt so that the mouse's middle (1.35 m up) lands in the lower third of the screen
    const want = lerp(0.46, 0.52, tall), toMouse = Math.atan2(up - 1.35, back), tilt = toMouse - Math.atan(want * Math.tan(fov / 2));
    const look = [s * Math.cos(tilt), -Math.sin(tilt), -c * Math.cos(tilt)];
    let at = [eye[0] + look[0] * 10, eye[1] + look[1] * 10, eye[2] + look[2] * 10];
    if (falling && st.mouse) { cam.dy = damp(cam.dy, 1, 3, dt); const q = clamp(cam.dy, 0, 1) * 0.55; at = [lerp(at[0], st.mouse.x, q), lerp(at[1], st.mouse.y, q), lerp(at[2], st.mouse.z, q)]; }
    cam.eye = eye; cam.at = at; cam.fov = fov + 0.05 * clamp(st.speed / 12, 0, 1);
  }

  // Free Roam: the same place behind him, but it tips with the ramps and never goes through a wall
  const WIDE = [0, 0.45, -0.45], MID = [0], LIFTS = [0, 0.3, 0.6, 0.95, -0.2];
  function roamCamera(st, dt, fov, tall) {
    const falling = st.phase === 'fall', C = roam.collider;
    if (!cam.ready) { cam.h = st.h; cam.y = st.y; cam.x = st.x; cam.z = st.z; cam.ready = true; cam.dy = cam.side = cam.pitch = 0; cam.zoom = 1; cam.lift = cam.close = 0; cam.foot = afoot() ? 1 : 0; cam.hold = cam.calm = 0; cam.near = 0.2; cam.tiltOk = false; }
    if (!falling) { cam.x = st.x; cam.z = st.z; cam.hold = Math.max(0, cam.hold - dt); cam.calm = Math.max(0, cam.calm - dt); { const q = Math.atan2(Math.sin(st.h - cam.h), Math.cos(st.h - cam.h)); if (st.phase === 'walk') { if (!cam.hold) cam.h += Math.sin(q) * 1.9 * clamp(st.speed / 7, 0, 1) * dt; } else cam.h += q * (1 - Math.exp(-(st.phase === 'climb' ? 4 : /lift|mount/.test(st.phase) || cam.calm > 0 ? lerp(16, 2.6, clamp(cam.calm / 1, 0, 1)) : 16) * dt)); } cam.y = damp(cam.y, st.y, Math.abs(st.y - cam.y) > 4 ? 16 : st.air ? 10 : 14, dt); }
    cam.side = damp(cam.side, /tip|dizzy|lift/.test(st.phase) ? st.tipDir : 0, 5, dt);
    const down = !!(st.rest && st.rest.fall && st.air), foot = afoot() && !down; cam.foot = damp(cam.foot, foot ? 1 : 0, 4, dt); cam.plunge = damp(cam.plunge || 0, down ? 1 : 0, down ? 7 : 3, dt); const hd = lerp(2.3, 1.25, cam.foot), near = lerp(1, 0.68, cam.foot) * (1 + 0.3 * cam.plunge); // on foot he is small: closer and lower
    const s = Math.sin(cam.h), c = Math.cos(cam.h), slope = st.air ? clamp(st.vy * 0.03, -0.5, 0.4) : -((st.nx || 0) * s - (st.nz || 0) * c) / Math.max(0.35, st.ny ?? 1); // rise per unit forward
    cam.pitch = damp(cam.pitch, clamp(Math.atan(slope) * 0.55, -0.6, 0.6), 4, dt);
    const back = near * lerp(7.4, 8.1, tall) * VIEWS[view][0] + Math.abs(cam.side) * 0.7 + clamp(Math.abs(st.speed) - 12, 0, 8) * 0.12, up = near * lerp(3.6, 4.4, tall) * VIEWS[view][1], off = cam.side * 0.75 * tall, cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch), hx = st.x, hy = cam.y + hd, hz = st.z;
    // Where he wants the camera: a distance and a height angle behind his head. If something is in the way, look for a
    // clearer angle, usually higher, over his head; only then come closer.
    const H = back * cp + (up - hd) * sp, V = (up - hd) * cp - back * sp, L = Math.hypot(H, V), el0 = Math.atan2(V, H);
    const feel = (el, wide) => { let f = 1; const ce = Math.cos(el) * L, se = Math.sin(el) * L; for (const a of wide) { const ex = -s * ce + c * (off + a), ez = c * ce + s * (off + a), l = Math.hypot(ex, se, ez), q = C.ray(hx, hy, hz, ex / l, se / l, ez / l, l + 0.45); if (q < l + 0.45) f = Math.min(f, (q - 0.45) / l); } return Math.max(0, f); };
    let lift = 0; if (feel(el0, WIDE) < 0.8) { let top = -9; for (const e of LIFTS) { const v = feel(clamp(el0 + e, -0.3, 1.25), MID) - Math.abs(e) * 0.32; if (v > top) { top = v; lift = e; } } }
    cam.lift = damp(cam.lift, lift, lift > cam.lift ? 6 : 2.2, dt); const el = clamp(el0 + cam.lift, -0.3, 1.25), free = feel(el, WIDE), least = lerp(3.3, 2.6, cam.foot) / L;
    cam.zoom = free < cam.zoom ? damp(cam.zoom, free, 20, dt) : damp(cam.zoom, free, 2.5, dt); cam.zoom = clamp(Math.min(cam.zoom, free + 0.1), least, 1); const k = cam.zoom, ce = Math.cos(el) * L * k, se = Math.sin(el) * L * k;
    const eye = [hx - s * ce + c * off, hy + se, hz + c * ce + s * off];
    cam.near = damp(cam.near, k > free ? (k - free) * L + 0.35 : 0.2, k > free ? 18 : 8, dt); // still in a wall? cut away just the part in front of the lens
    const want = lerp(0.46, 0.52, tall) * lerp(0.35, 1, clamp((k - 0.4) / 0.5, 0, 1)) * lerp(1, 0.5, cam.foot), tilt = Math.atan2(eye[1] - (cam.y + lerp(1.5, 0.75, cam.foot)), Math.max(0.6, ce)) - Math.atan(want * Math.tan(fov / 2)) - Math.min(cam.pitch, 0) * 0.35 + Math.max(cam.pitch, 0) * 0.12;
    cam.tilt = cam.tiltOk ? damp(cam.tilt, tilt, 12, dt) : tilt; cam.tiltOk = true; cam.close = damp(cam.close, 1 - k, 6, dt);
    let at = [eye[0] + s * Math.cos(cam.tilt) * 10, eye[1] - Math.sin(cam.tilt) * 10, eye[2] - c * Math.cos(cam.tilt) * 10];
    if (falling && st.mouse) { cam.dy = damp(cam.dy, 1, 3, dt); const q = clamp(cam.dy, 0, 1) * 0.55; at = [lerp(at[0], st.mouse.x, q), lerp(at[1], st.mouse.y, q), lerp(at[2], st.mouse.z, q)]; }
    if (cam.plunge > 0.01 && st.rest) { const q = cam.plunge * 0.6, w = st.rest, y = Math.max(st.y - 7, lerp(st.y + 0.8, w.y + 0.8, 0.5)); at = [lerp(at[0], lerp(st.x, w.cx, 0.4), q), lerp(at[1], y, q), lerp(at[2], lerp(st.z, w.cz, 0.4), q)]; } // both of them on the way down
    cam.eye = eye; cam.at = at; cam.fov = fov + 0.06 * clamp(Math.abs(st.speed) / 14, 0, 1.4) + 0.3 * cam.close;
  }

  // ---------- coaching on the very first race ----------
  function coach(dt) {
    if (coached) return; const st = sim.st; if (sim.input.hold) held += dt; if (Math.abs(sim.input.lean) > 0.25) steered += dt;
    if (roam) { const h = held < 0.8 ? 'hold' : steered < 0.8 && modeT < 12 && modeT > 1.5 ? 'steer' : jumped < 1 && modeT > 8 && modeT < 26 ? 'jump' : null; if (h !== hintName) { hintName = h; ui.hint(h); } if (modeT > 30 && !coached) { coached = true; store.set('coached', true); } return; }
    let h = null; const ahead = [...course.steps.filter((q) => q.y1 > q.y0).map((q) => q.s), ...course.gaps.map((q) => q.s0)].filter((q) => q > st.s)[0];
    if (held < 0.8) h = 'hold'; else if (steered < 0.8 && modeT < 9 && modeT > 1.5) h = 'steer'; else if (jumped < 2 && ahead !== undefined && ahead - st.s < 24) h = 'jump';
    if (h !== hintName) { hintName = h; ui.hint(h); }
  }

  // ---------- frame ----------
  function setGfx(k) { MC.quality = { high: 2, medium: 1, low: 0 }[k] ?? 2; R.setQuality(MC.quality); slow = frames = strain = 0; }
  let last = 0, slow = 0, frames = 0, strain = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const raw = (now - last) / 1000; last = now; tick(clamp(raw, 0, 0.05));
    // quietly lower the resolution on phones that cannot keep up
    if (mode === 'race' && raw < 0.2) { frames++; if (raw > 0.0215) slow++; if (frames >= 90) { if (slow <= 45) strain = 0; else if (++strain > 1) { if (R.q > 1 && R.scale <= 0.85 && !store.get('gfxSet', false)) { store.set('gfx', 'medium'); setGfx('medium'); ui.gfx('medium'); R.scale = 1; } else if (R.scale > 0.85) R.scale = 0.8; else if (R.q === 1 && R.scale <= 0.7 && !store.get('gfxSet', false)) { store.set('gfx', 'low'); setGfx('low'); ui.gfx('low'); R.scale = 1; } else if ((MC.worldDetail ?? 1) >= R.scale && (MC.worldDetail ?? 1) > 0.55) MC.worldDetail = (MC.worldDetail ?? 1) - 0.15; else if (R.scale > 0.55) R.scale = Math.max(0.55, R.scale - 0.15); } frames = slow = 0; } }
  }
  function tick(dt) {
    t += dt;
    if (wanted && mode === 'menu') { modeT = 0; const id = wanted; wanted = null; load(id); }
    if (mode !== 'pause') modeT += dt;
    if (mode === 'count') { const n = 3 - Math.floor(modeT / 0.85); if (n < countN && n >= 0) { countN = n; ui.count(n); audio.play(n ? 'count' : 'go'); if (!n) { sim.go(); go('race'); ui.screen('race'); if (press) { press.x0 = press.x; press.y0 = press.y; press.up = false; press.back = 0; knob(); } } } }
    if (mode === 'custom' || studio) snapNext();
    const st = sim.st;
    if (mode !== 'pause' && mode !== 'menu' && mode !== 'custom') {
      acc = Math.min(acc + dt, 0.1);
      while (acc >= STEP) { acc -= STEP; writeInput(); sim.step(STEP); for (const e of sim.events.splice(0)) handle(e); }
    }
    if (roam && mode === 'race') { ui.act(st.can); whereami(st); comboT -= dt; if (comboT < 0) combo = 0; audio.roll(clamp(Math.abs(st.speed) / 12, 0, 1), !st.air && st.phase === 'ride'); coach(dt); }
    else if (mode === 'race') { ui.hud({ time: st.time, progress: st.progress, speed: st.speed, falls: st.falls }); audio.roll(clamp(st.speed / 12, 0, 1), !st.air && st.phase === 'ride'); coach(dt); }
    if (mode === 'finish' && modeT > 2.6 && result) { ui.results(result); ui.screen('results'); result = null; }
    draw(mode === 'pause' ? 0 : dt);
  }
  function draw(dt) {
    const st = sim.st; if (dt > 0 || !cam.ready) camera(dt); if (MC.test?.nodraw) { actor.draw(R, st, t, dt, { menu: false, speedMax: 12, flash: 0 }); R.queue.length = R.sprites.length = 0; return; }
    R.begin({ eye: cam.eye, at: cam.at, fov: cam.fov, near: roam && mode !== 'menu' && mode !== 'custom' ? cam.near : mode === 'menu' || mode === 'custom' ? 0.2 : 0.45, far: roam ? 420 : 1000, focus: [st.x + Math.sin(cam.h) * 9, st.y, st.z - Math.cos(cam.h) * 9], shadowSize: roam ? 46 : 34 }, roam?.ambient ? roam.ambient(st) || world.env : world.env);
    world.draw(R, t, st); crumbs(st); markers(st);
    const blink = st.invuln > 0 ? (Math.sin(st.invuln * Math.PI * (st.invuln < 1.2 ? 9 : 6)) > 0 ? 0.8 : 0) : 0;
    actor.draw(R, st, t, dt, { menu: mode === 'menu' || mode === 'custom', speedMax: 12, flash: blink });
    particles(dt); R.end();
    if (mode === 'race') {
      if (st.charging && st.phase === 'ride') { const h = actor.head(st), side = lerp(1.25, 1.25, 0), p = R.project(h[0] + Math.cos(st.h) * side, h[1] + 0.25, h[2] + Math.sin(st.h) * side); ui.meter({ x: clamp(p.x, 44, innerWidth - 44), y: p.y, charge: st.charge }); } else ui.meter(null);
    }
  }

  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (mode === 'race' || mode === 'count') pause(); });
  canvas.addEventListener('webglcontextrestored', () => location.reload());

  // ---------- go ----------
  load(store.get('mode', 'race') === 'roam' && MC.ROAM ? 'roam' : store.get('map', 'meadow')); ui.screen('menu'); audio.music('menu'); $('loading')?.remove();
  addEventListener('resize', () => R.resize());
  if (/[#&]test/.test(location.hash)) MC.test = { tick, start, menu, R, get sim() { return sim; }, get course() { return course; }, get roam() { return roam; }, found, cam, get mode() { return mode; }, actor, custom, dress, get world() { return world; }, set coached(v) { coached = v; } };
  else { last = performance.now(); requestAnimationFrame(frame); }
})();
