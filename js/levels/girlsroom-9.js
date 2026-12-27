// Key race 9 (green): Butterfly Flight. Three flights from a ribbon runway to targets in the air (js/party.js, 'glide').
// Inspired by the target landing of Super Monkey Ball; ours because of the wings, a flight like a paper aeroplane's, the hula hoops that carry him further and the soft toys in the way.
MC.level({
  id: 'girlsroom-9', theme: 'girlsroom', n: 9, side: true, after: 4, key: 'green', level: 4, width: 8, par: 60, foot: { run: 8 }, cheer: 'What a landing!',
  name: 'Butterfly Flight', blurb: 'Three flights. Land where the points are!',
  how: { win: 'Score 250 points in three flights and the key is yours. The middle of a target counts most!', twist: 'You fly like a paper plane: dive to speed up, rise to slow down. Too slow and you tip over!' },
  party: { kind: 'glide', button: 'Drop', ask: true, at: [0, 0, 0], from: [-107, 74, 38], lip: [-66, 74, 38], need: 250, plan: [1, 2, 2], wind: [0, 2.2, -2.8],
    solid: [[115.4, 24, 11, 119, 88, 21.5], [115.4, 24, 72.5, 119, 88, 84], [118.6, 26, 20, 122, 96, 75], [115.6, 86.5, 5, 119, 90, 90],
      [73, 25, -24, 75, 69, -15], [73, 25, -89, 75, 69, -80], [106, 25, -15, 115, 69, -13], [72, 65, -93, 73.4, 71, -13], [72, 65, -12.6, 118, 71, -11], [12, 44, 6, 32, 51, 26, 1], [-44, 58, 57, -24, 65, 77, 1], [-45, 75, -26, -22, 86, -13, 1], [-84, 77, 7, -56, 90, 21, 1], [59, 80, 25, 81, 91, 42, 1],
      [-29, 53, 91.4, -19, 62, 94], [-22, 38, -82.5, -4, 49, -79], [-15, 46, -67, -10, 52, -62], [-43, 0, 92, -5, 83, 95], [48.4, 0, 78.9, 60.4, 13, 91.7], [59.2, 0, 73.3, 65.8, 7.5, 80], [-93, 6, -92.6, -91.9, 52.5, -60], [0, 9, 88, 5, 18, 94], [66, 0, 79, 77, 19, 90], [59, 10, 1, 63, 17, 5], [-111, 69, -87, -105, 75, -83], [-110, 19, -47, -104, 28, -42]], // window with its curtains, bed curtains, clouds, a few toys: drawn, but not in the room's collider (tools/clip.js finds them)
    targets: [{ at: [-4, 34, 46], r: 9, points: [10, 20, 40] }, { at: [44, 31, 33], r: 7, points: [20, 40, 70], go: [0, 8], every: 7 }, { at: [89, 34, 42], r: 5, points: [50, 75, 100], go: [0, 4], every: 5 }],
    hoops: [[[-42, 71, 38], [-12, 64, 43], [16, 54, 38]], [[-42, 71, 44], [-10, 65, 34], [26, 57, 42], [58, 47, 38]], [[-44, 71, 32], [-12, 65, 46], [26, 57, 33], [60, 47, 44]]],
    obs: [
      [{ t: 'pom', at: [-27, 68, 36], go: [0, 3], every: 4.4 }, { t: 'star', at: [2, 60, 39], go: [7, 0], every: 5 }, { t: 'pom', at: [31, 46, 41], go: [0, 4], every: 4 }],
      [{ t: 'star', at: [-26, 68, 40], go: [7, 0], every: 4.4 }, { t: 'lamp', at: [7, 61, 41], go: [0, 5], every: 3.8 }, { t: 'pom', at: [10, 62, 31], go: [0, 3], every: 4.6, phase: 0.4 }, { t: 'star', at: [42, 52, 40], go: [6, 0], every: 4 }, { t: 'pom', at: [73, 42, 37], go: [0, 4], every: 3.6 }],
      [{ t: 'pom', at: [-28, 69, 37], go: [0, 5], every: 3.6 }, { t: 'star', at: [-22, 67, 45], go: [6, 0], every: 4 }, { t: 'lamp', at: [4, 61, 41], go: [7, 0], every: 4.2 }, { t: 'pom', at: [14, 60, 47], go: [0, 4], every: 3.8, phase: 0.3 }, { t: 'star', at: [43, 52, 38], go: [8, 0], every: 4 }, { t: 'lamp', at: [51, 50, 46], go: [0, 5], every: 3.6 }, { t: 'pom', at: [74, 42, 42], go: [5, 0], every: 4 }]] },
  hazards: [MC.glideShow()], decor(k) { MC.glideStage(k); }, bot: (sim) => MC.glidePilot(sim),
}).medals = { gold: 150, silver: 200, bronze: 250 }; // 400 minus his points
