// levels.js: the race routes. Each theme is a room of the house with ten races: six along the main route and four side races
// (much harder), each of which holds a coloured key for that room's gates in Free Roam. The races are in levels/<theme>-<n>.js.
//   MC.level({ id: 'bedroom-1', theme: 'bedroom', n: 1, name, blurb, level: 1..5, width, pts, gaps, steps, widths, hazards, skin, decor, bot, par })
//   side races: { ..., n: 7..10, side: true, after: 2 (opens once main race 2 is done), key: 'red' }
(function () {
  const MC = (globalThis.MC = globalThis.MC || {}), RUN_OUT = 22, half = (t) => Math.round(t * 2) / 2;
  MC.maps = MC.maps || [];
  const ART = { girlsroom: '<rect width="88" height="88" fill="#ffc9e3"/><path d="M0 0H88V9Q80 16 73.300 9 66 16 58.700 9 51 16 44 9 37 16 29.300 9 22 16 14.700 9 7 16 0 9Z" fill="#c79bff"/><rect y="70" width="88" height="18" fill="#e9a56b"/><path d="M0 76H88M0 82H88" stroke="#d48f55" stroke-width="1.600"/><ellipse cx="44" cy="77" rx="34" ry="6" fill="#ff8fc4"/><path d="M20 38 44 17 68 38Z" fill="#ff6fae" stroke="#4a2350" stroke-width="2.500" stroke-linejoin="round"/><rect x="24" y="38" width="40" height="38" fill="#fff6e6" stroke="#4a2350" stroke-width="2.500"/><path d="M24 57H64M44 38V57" stroke="#4a2350" stroke-width="2.200"/><rect x="29" y="43" width="10" height="9" rx="1.500" fill="#8fdcff"/><rect x="49" y="43" width="10" height="9" rx="1.500" fill="#ffd873"/><path d="M38 76V66Q38 61 44 61 50 61 50 66V76Z" fill="#a06bff" stroke="#4a2350" stroke-width="2.200"/><path d="M44 35C38 31 37 26 41 26 43 26 44 28 44 28 44 28 45 26 47 26 51 26 50 31 44 35Z" fill="#fff"/><circle cx="76" cy="66" r="6.500" fill="#ffd23f" stroke="#4a2350" stroke-width="2.200"/><path d="M12 76V62M12 62C5 62 6 53 12 55 18 53 19 62 12 62Z" fill="#ff9cc9" stroke="#4a2350" stroke-width="2"/>' };
  MC.themes = [
    // the race map of a room is drawn in js/drawn-<id>.js
    { id: 'bedroom', name: 'The Big Bedroom', room: true, blurb: 'Ten races, four keys and a whole room to explore!' },
    { id: 'girlsroom', name: "Girl's Bedroom", room: true, blurb: 'Tea, ribbons and a lamp that brings the night!', art: ART.girlsroom },
  ];
  // the next room, shown as a grey "coming soon" card after the last one; it only announces the room, nothing of it exists yet. date = the Saturday it is planned for
  // (once that day has passed the card shows the next Saturday). As soon as a room with this id is in MC.themes the card is gone: then put the following room here.
  MC.SOON = {
    id: 'bathroom', name: "Kids' Bathroom", date: '2027-01-02', blurb: 'Bubbles, ducks and a very big splash!',
    art: '<rect width="88" height="88" fill="#c9f2ee"/><path d="M0 14H88M0 32H88M0 50H88M16 0V60M38 0V60M60 0V60M82 0V60" stroke="#a5e0da" stroke-width="2"/><rect y="68" width="88" height="20" fill="#7fcfc9"/><path d="M10 44H78V52Q78 74 58 74H30Q10 74 10 52Z" fill="#ffffff" stroke="#2a4a50" stroke-width="2.500" stroke-linejoin="round"/><rect x="6" y="40" width="76" height="8" rx="4" fill="#ffffff" stroke="#2a4a50" stroke-width="2.500"/><path d="M22 74V80M66 74V80" stroke="#2a4a50" stroke-width="4" stroke-linecap="round"/><path d="M70 40V24Q70 16 62 16 54 16 54 24V27" fill="none" stroke="#2a4a50" stroke-width="7" stroke-linecap="round"/><path d="M70 40V24Q70 16 62 16 54 16 54 24V27" fill="none" stroke="#d6e2e4" stroke-width="3" stroke-linecap="round"/><circle cx="18" cy="37" r="6" fill="#fff" stroke="#2a4a50" stroke-width="2"/><circle cx="28" cy="33" r="8" fill="#fff" stroke="#2a4a50" stroke-width="2"/><circle cx="40" cy="37" r="6" fill="#fff" stroke="#2a4a50" stroke-width="2"/><path d="M24 26Q22 14 32 14 40 14 39 22L45 24 38 27Q38 32 31 32 24 32 24 26Z" fill="#ffd23f" stroke="#2a4a50" stroke-width="2.200" stroke-linejoin="round"/><circle cx="34" cy="20" r="1.700" fill="#2a4a50"/><circle cx="12" cy="18" r="4" fill="#fff" opacity=".8"/><circle cx="50" cy="8" r="3" fill="#fff" opacity=".8"/>',
  };
  MC.soonDate = (now = new Date()) => { const [y, m, d] = MC.SOON.date.split('-').map(Number), t = new Date(y, m - 1, d), day = new Date(now.getFullYear(), now.getMonth(), now.getDate()); if (t < day) t.setTime(new Date(day.getFullYear(), day.getMonth(), day.getDate() + ((6 - day.getDay() + 7) % 7)).getTime()); return t.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }); };
  MC.level = function (m) {
    const c = MC.buildCourse(m), gold = m.par || (c.length / 12) * 1.25; m.finishS = c.length - RUN_OUT; m.medals = { gold: half(gold), silver: half(gold * 1.3), bronze: half(gold * 1.7) }; m.length = c.length;
    const i = MC.maps.findIndex((q) => q.id === m.id); if (i < 0) MC.maps.push(m); else MC.maps[i] = m; return m;
  };
  MC.levelsOf = (theme) => { const T = MC.themes.find((q) => q.id === theme); return T.maps ? T.maps.map((id) => MC.maps.find((m) => m.id === id)) : MC.maps.filter((m) => m.theme === theme).sort((a, b) => a.n - b.n); };
})();
