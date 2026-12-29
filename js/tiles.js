// tiles.js: the small pictures on the Customize screen. They are ready-made: js/tiles/<hair colour>.js holds every outfit on a mouse of that colour, js/tiles/things.js the hair
// colours, the wheels and the trails. Made by `node tools/tiles.js` from the real shapes; run it again whenever an outfit, a wheel or a hair colour is new or looks different.
// js/tiles/ranks.js holds only what changes on each outfit when he has a higher rank than the first (js/ranks.js); it is laid over the picture.
// Something without a picture, or whose recipe has changed since, is photographed while playing as before (slow: see snap() in js/main.js).
(function () {
  const MC = (globalThis.MC = globalThis.MC || {});
  const LISTS = { fur: () => MC.FURS, acc: () => MC.ACCESSORIES, wheel: () => MC.WHEELS, trail: () => MC.TRAILS };
  // a short number for how a thing is made: a picture that belongs to an older recipe is not used
  MC.tileSign = (part, id) => { const q = LISTS[part]().find((q) => q.id === id); let h = 5381; if (!q) return 0; for (const k of Object.keys(q).sort()) { if (k === 'name' || k === 'unlock' || k === 'gold') continue; const v = q[k], s = k + (typeof v === 'function' ? String(v) : JSON.stringify(v)); for (let i = 0; i < s.length; i++) h = (Math.imul(h, 33) ^ s.charCodeAt(i)) | 0; } return h; };
  MC.createTiles = function () {
    const sheets = new Map();
    const file = (n) => new Promise((ok, no) => { if (MC.TILES?.[n]) return ok(MC.TILES[n]); const e = document.createElement('script'); e.src = 'js/tiles/' + n + '.js'; e.onload = () => { e.remove(); MC.TILES?.[n] ? ok(MC.TILES[n]) : no(new Error('empty')); }; e.onerror = () => { e.remove(); no(new Error('no pictures ' + n)); }; document.head.append(e); });
    const sheet = (n) => { let p = sheets.get(n); if (!p) { p = file(n).then(async (q) => { const b = atob(q.img), a = new Uint8Array(b.length); for (let i = 0; i < a.length; i++) a[i] = b.charCodeAt(i); return { ...q, img: await createImageBitmap(new Blob([a], { type: 'image/webp' })) }; }); sheets.set(n, p); p.catch(() => sheets.delete(n)); for (const k of sheets.keys()) if (sheets.size > 3 && k !== n && k !== 'things' && k !== 'ranks') drop(k); } return p; };
    const drop = (n) => { const p = sheets.get(n); sheets.delete(n); p?.then((q) => q.img.close(), () => {}); };
    return {
      // get the sheets he will need, so that they are there when the screen opens
      ready(fur) { for (const n of ['things', fur]) if (!sheets.has(n)) sheet(n).catch(() => {}); },
      // draw one picture; none(): there is no good one
      put(part, id, cv, dark, fur, none, rank = 1) { // rank: of the scout, for the outfits
        const n = part === 'acc' ? fur : 'things', key = `${part} ${id}${dark ? ' dark' : ''}`, tag = (cv.tag = n + key + rank), over = part === 'acc' && rank > 1 && !dark ? sheet('ranks').catch(() => null) : null;
        Promise.all([sheet(n), over]).then(([q, o]) => { if (cv.tag !== tag) return; const at = q.at[key]; if (!at || at[1] !== MC.tileSign(part, id)) return none(); cv.width = cv.height = q.px; cv.getContext('2d').drawImage(q.img, (at[0] % q.row) * q.px, Math.floor(at[0] / q.row) * q.px, q.px, q.px, 0, 0, q.px, q.px); const s = o && o.at[`${id} ${rank}`]; if (s && s[6] === at[1]) cv.getContext('2d').drawImage(o.img, s[0], s[1], s[2], s[3], s[4], s[5], s[2], s[3]); }).catch(() => { if (cv.tag === tag) none(); });
      },
      rest() { for (const n of [...sheets.keys()]) drop(n); },
    };
  };
})();
