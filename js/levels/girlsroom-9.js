// Key race 9 (green): Butterfly Flight. Three flights from a ribbon runway to targets in the air (js/party.js, 'glide').
// Inspired by the target landing of Super Monkey Ball; ours because of the wings, a flight like a paper aeroplane's, the hula hoops that carry him further and the soft toys in the way.
MC.level({
  id: 'girlsroom-9', theme: 'girlsroom', n: 9, side: true, after: 4, key: 'green', level: 4, width: 8, par: 60, foot: { run: 8 }, cheer: 'What a landing!',
  name: 'Butterfly Flight', blurb: 'Three flights. Land where the points are!',
  how: { win: 'Score 150 points in three flights. Land on the targets: the middle counts most.', twist: 'You fly like a paper plane: dive to speed up, rise to slow down. Too slow and you tip over!' },
  party: { kind: 'glide', button: 'Drop', ask: true, at: [0, 0, 0], from: [-107, 74, 38], lip: [-66, 74, 38], need: 150, plan: [1, 2, 2], wind: [0, 2.2, -2.8],
    targets: [{ at: [-4, 34, 46], r: 9, points: [10, 20, 40] }, { at: [44, 31, 33], r: 7, points: [20, 40, 70], go: [0, 8], every: 7 }, { at: [89, 34, 42], r: 5, points: [50, 75, 100], go: [0, 4], every: 5 }],
    hoops: [[[-42, 71, 38], [-12, 64, 43], [16, 54, 38]], [[-42, 71, 44], [-10, 65, 34], [26, 57, 42], [58, 47, 38]], [[-44, 71, 32], [-12, 65, 46], [26, 57, 33], [60, 47, 44]]],
    obs: [
      [{ t: 'pom', at: [-27, 68, 36], go: [0, 3], every: 4.4 }, { t: 'star', at: [2, 60, 39], go: [7, 0], every: 5 }, { t: 'pom', at: [31, 46, 41], go: [0, 4], every: 4 }],
      [{ t: 'star', at: [-26, 68, 40], go: [7, 0], every: 4.4 }, { t: 'lamp', at: [7, 61, 41], go: [0, 5], every: 3.8 }, { t: 'pom', at: [10, 62, 31], go: [0, 3], every: 4.6, phase: 0.4 }, { t: 'star', at: [42, 52, 40], go: [6, 0], every: 4 }, { t: 'pom', at: [73, 42, 37], go: [0, 4], every: 3.6 }],
      [{ t: 'pom', at: [-28, 69, 37], go: [0, 5], every: 3.6 }, { t: 'star', at: [-22, 67, 45], go: [6, 0], every: 4 }, { t: 'lamp', at: [4, 61, 41], go: [7, 0], every: 4.2 }, { t: 'pom', at: [14, 60, 47], go: [0, 4], every: 3.8, phase: 0.3 }, { t: 'star', at: [43, 52, 38], go: [8, 0], every: 4 }, { t: 'lamp', at: [51, 50, 46], go: [0, 5], every: 3.6 }, { t: 'pom', at: [74, 42, 42], go: [5, 0], every: 4 }]] },
  hazards: [MC.glideShow()], decor(k) { MC.glideStage(k); }, bot: (sim) => MC.glidePilot(sim),
}).medals = { gold: 150, silver: 200, bronze: 250 }; // 400 minus his points
