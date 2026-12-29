// mats.js: what things are made of. No image files: every texture is painted by the graphics chip when the game starts.
//   MC.MAT.WOOD ...        numbers for the materials
//   MC.as(id, colour)      a colour that also says what the surface is made of (kept in the 4th entry as a negative number)
//   MC.tag(prop, id)       make every part of a prop without a material of its own out of `id`
//   MC.refine(g)           round off coarse curved shapes: splits the triangles along curved edges, without cracks
//   MC.paintMaterials(gl, size)  -> texture array. rg normal, b light and dark, a roughness (or how tall a hair grows there)
(function () {
  const MC = globalThis.MC;
  const L = { PLASTIC: 0, WOOD: 1, WEAVE: 2, KNIT: 3, FELT: 4, PAPER: 5, BRUSHED: 6, CHEESE: 7, PLASTER: 8, LEATHER: 9, LEAF: 10, STONE: 11, CARPET: 12, FUR: 13, CRUMB: 14, DAPPLE: 15, GRASS: 16, QUILT: 17 }, LAYERS = 18;
  // material: [layer, tiles per inch, bump, roughness, metal, soft sheen at the edges, how much the light and dark shows, own light, sideways grain]
  const LIST = [
    ['PLASTIC', L.PLASTIC, 0.22, 0.1, 0.27, 0, 0, 0.08, 0],
    ['WOOD', L.WOOD, 0.055, 0.14, 0.42, 0, 0.05, 0.22, 0],
    ['WOODV', L.WOOD, 0.055, 0.14, 0.42, 0, 0.05, 0.22, 0, 1],
    ['FLOOR', L.WOOD, 0.05, 0.12, 0.26, 0, 0, 0.26, 0],
    ['FABRIC', L.WEAVE, 0.5, 0.55, 0.88, 0, 0.5, 0.4, 0],
    ['KNIT', L.KNIT, 0.38, 1.3, 0.92, 0, 0.45, 0.8, 0],
    ['FELT', L.FELT, 0.4, 0.4, 0.95, 0, 0.6, 0.35, 0],
    ['PAPER', L.PAPER, 0.3, 0.2, 0.75, 0, 0.08, 0.25, 0],
    ['STEEL', L.BRUSHED, 0.3, 0.35, 0.3, 1, 0, 0.5, 0],
    ['CHEESE', L.CHEESE, 0.55, 0.3, 0.42, 0, 0.12, 0.4, 0],
    ['WALL', L.PLASTER, 0.16, 0.2, 0.85, 0, 0.05, 0.12, 0.4],
    ['LEATHER', L.LEATHER, 0.55, 0.4, 0.42, 0, 0.12, 0.35, 0],
    ['LEAF', L.LEAF, 0.2, 0.2, 0.42, 0, 0.3, 0.3, 0],
    ['STONE', L.STONE, 0.2, 0.4, 0.85, 0, 0.05, 0.45, 0],
    ['CARPET', L.CARPET, 0.3, 1.2, 0.98, 0, 0.4, 1, 0],
    ['FUR', L.FUR, 1.5, 0.2, 0.85, 0, 0.6, 0.2, 0],
    ['CRUMB', L.CRUMB, 0.28, 0.8, 0.85, 0, 0.12, 0.7, 0],
    ['GRASS', L.GRASS, 0.13, 1.2, 0.85, 0, 0.35, 1.2, 0],
    ['QUILT', L.QUILT, 0.25, 1.2, 0.9, 0, 0.4, 0.9, 0],
    ['CHINA', L.PLASTIC, 0.12, 0.05, 0.12, 0, 0, 0.05, 0],
    ['RUBBER', L.PLASTER, 0.6, 0.2, 0.55, 0, 0.12, 0.15, 0],
    ['PAINT', L.WOOD, 0.17, 0.05, 0.3, 0, 0.03, 0.05, 0],
    ['PAINTV', L.WOOD, 0.17, 0.05, 0.3, 0, 0.03, 0.05, 0.14, 1],
    // the wheels, each with a skin of its own
    ['CHEDDAR', L.PLASTER, 0.42, 0.2, 0.36, 0, 0.08, 0.22, 0], // waxed cloth: faint dimples
    ['SWISS', L.PLASTIC, 0.3, 0.25, 0.4, 0, 0.1, 0.3, 0], // smooth and satiny
    ['WAX', L.PLASTIC, 0.55, 0.3, 0.17, 0, 0, 0.15, 0], // shiny red wax
    ['BLUE', L.CRUMB, 0.4, 0.28, 0.62, 0, 0.1, 0.4, 0], // crumbly
    ['BRIE', L.FELT, 0.45, 0.22, 0.92, 0, 0.3, 0.3, 0], // powdery bloom
    ['COIN', L.PLASTIC, 0.7, 0.12, 0.27, 0.92, 0, 0.18, 0], // polished, a little handled
    ['TIN', L.PLASTIC, 0.5, 0.1, 0.2, 0.25, 0, 0.12, 0], // painted tin
    ['FURS', L.FUR, 1.5, 0.2, 0.85, 0, 0.6, 0.2, 0],
    ['PLUSH', L.FUR, 0.3, 0.6, 0.9, 0, 0.6, 0.6, 0],
    ['MATTE', L.PLASTIC, 0.3, 0.35, 0.6, 0, 0.05, 0.25, 0],
    ['TOYSHINE', L.PLASTIC, 0.08, 0, 0.1, 0, 0, 0, 0, 0, 1], // new, shiny plastic: perfectly smooth, one even colour
    ['ROCK', L.PLASTER, 0.3, 0.1, 0.72, 0, 0.08, 0.06, 0], // cartoon stone: smooth, nearly even, dull (the stone wheel)
    ['JACKET', L.LEATHER, 2.4, 0.16, 0.3, 0, 0.1, 0.12, 0], // soft leather of a jacket: a fine grain, a satin shine
    ['FLEECE', L.FELT, 0.4, 0.13, 0.95, 0, 0.55, 0.12, 0], // felt, but nearly smooth (the dino suit)
    ['CHROME', L.PLASTIC, 0.08, 0, 0.07, 1, 0, 0, 0], // mirror-bright metal: only what it reflects
  ];
  const MAT = (MC.MAT = {}); MC.MATN = 32; const A = new Float32Array(40 * 4), B = new Float32Array(40 * 4), C = new Float32Array(40 * 4);
  LIST.forEach((m, k) => { const i = k + 1; MAT[m[0]] = i; A.set([m[1], m[2], m[3], m[4]], i * 4); B.set([m[5], m[6], m[7], m[8]], i * 4); C.set([m[9] || 0, m[10] || 0, /^(FUR|FURS|PLUSH|COIN|CARPET)$/.test(m[0]) ? 0.08 : 0.34, 0], i * 4); });
  MC.MATDATA = { A, B, C };
  MC.as = (id, c) => { c = MC.col(c); return [c[0], c[1], c[2], -(typeof id === 'string' ? MAT[id] : id)]; };
  MC.tagGeom = (g, id, only) => { const c = g && g.c; if (!c) return g; for (let i = 3; i < c.length; i += 4) if (!c[i] && (!only || only(c[i - 3], c[i - 2], c[i - 1]))) c[i] = -id; return g; };
  // wood shows its grain where it is wood-coloured and is painted elsewhere
  const raw = (r, g, b) => r > g * 1.08 && g > b * 1.12 && r - b > 0.12 && b > 0.16 && g / r > 0.55;
  MC.tagWood = (g, up) => { MC.tagGeom(g, up ? MAT.WOODV : MAT.WOOD, raw); return MC.tagGeom(g, up ? MAT.PAINTV : MAT.PAINT); };
  MC.tag = (p, id, fin) => { for (const f of fin || ['matte', 'gloss']) if (p[f]) MC.tagGeom(p[f], id); return p; };

  // ---------- which props are made of what: [matte parts, glossy parts] ----------
  const W = 'WOOD', V = 'WOODV', F = 'FABRIC', K = 'KNIT', PA = 'PAPER', CH = 'CHINA', LE = 'LEATHER', LF = 'LEAF', ST = 'STONE', CR = 'CRUMB', RU = 'RUBBER', FE = 'FELT';
  const T = {
    ruler: [W, W], yardstick: [W, W], miniRamp: [W, W], halfPipe: [W, W], plank: [W, W], dresser: [W, W], nightstand: [W, W], desk: [W, W], bookshelf: [W, W], chair: [V, V], stool: [V, V], toyChest: [W, W], bookcase: [W, W], cupboard: [W, 0], drawers: [W, 0], table: [W, W], libraryLadder: [V, V], ladder: [V, V], fence: [V, V], rollingPin: [W, W], utensilRail: [W, 0], birdhouse: [W, W], domino: [W, 0], letterBlock: [W, W], spool: [W, W], pencil: [W, 0], chess: [W, W], chessSet: [W, W], grandfatherClock: [V, V], gramophone: [W, 0], picture: [W, W], deckchair: [F, W], sceptre: [W, W], xylophone: [W, 0], guitar: [W, W], trowel: [W, 0], racket: [W, 0], shelf: [W, W], hourglass: [W, W], globe: [W, 0], bigGlobe: [W, 0],
    rug: ['CARPET', 'CARPET'], beanBag: [F, F], pillow: [F, F], cushion: [F, F], curtain: [F, F], bed: [F, W], backpack: [F, F], cap: [F, F], sock: [K, K], teddy: ['PLUSH', 0], sneaker: [F, RU], flipflop: [RU, RU], hamper: [F, F], sack: [F, F], washing: [F, F], parasol: [F, 0], towelRoll: [F, F], glove: [F, F], armchair: [LE, W], deskChair: [F, 0], catBody: ['PLUSH', 0], catHead: ['PLUSH', 0], catTail: ['PLUSH', 0], lampShade: [F, F], shuttlecock: [FE, 0],
    book: [PA, LE], bookOpen: [PA, LE], openBook: [PA, LE], bigBook: [PA, LE], books: [LE, LE], bookPile: [LE, LE], magazine: [PA, PA], cardBox: [PA, PA], shoeBox: [PA, PA], cereal: [PA, PA], paperTube: [PA, PA], cards: [PA, PA], letter: [PA, PA], scroll: [PA, PA], mapSheet: [PA, PA], recipe: [PA, PA], seedSign: [W, W],
    ball: [LE, LE], drum: [LE, 0], headphones: [LE, 0], eraser: [RU, RU], dino: [RU, 0], hose: [RU, RU],
    plant: [LF, 0], potPlant: [LF, 0], flowerClump: [LF, 0], bush: [LF, LF], sunflower: [LF, 0], daisy: [LF, 0], tulip: [LF, 0], dandelion: [LF, 0], tuft: ['GRASS', 0], tree: [LF, 0], strawberry: [LE, LE], toadstool: [FE, 0], fruit: [LE, LE], fruitBowl: [LE, 0], melonSlice: [CR, 0], pot: [ST, 0], stone: [ST, ST], houseWall: [ST, 0], fireplace: [ST, ST], snail: [ST, 0], bird: ['FUR', 0], bee: ['FUR', 0],
    bowl: [CH, CH], plate: [CH, CH], plates: [CH, CH], mug: [CH, CH], cup: [CH, CH], teapot: [CH, CH], jug: [CH, CH], mixBowl: [CH, CH], crock: [CH, CH], basin: [CH, CH], cakeStand: [CH, CH], tierStand: [CH, CH], gnome: [0, CH],
    cookie: [CR, CR], donut: [CR, CH], gingerbread: [CR, 0], cupcake: [CR, 0], sandwich: [CR, 0], dough: [CR, CR], chocolate: [0, 0], butter: ['CHEESE', 'CHEESE'], candle: ['CHEESE', 'CHEESE'], candelabra: ['CHEESE', 0], sugarCube: [CR, CR],
  };
  MC.dress = (name, p) => { const q = T[name]; if (q && p) ['matte', 'gloss'].forEach((f, i) => { if (q[i] && p[f]) q[i] === 'WOOD' || q[i] === 'WOODV' ? MC.tagWood(p[f], q[i] === 'WOODV') : MC.tagGeom(p[f], MAT[q[i]]); }); return p; };

  // props with a real pile or fur: [material, length, layers]
  MC.PILE = { rug: ['CARPET', 0.34, 9], teddy: ['PLUSH', 0.3, 10], catBody: ['PLUSH', 0.4, 9], catHead: ['PLUSH', 0.4, 9] };

  // ---------- rounder shapes ----------
  MC.refine = function (g, minLen = 0.22, turn = 0.982) {
    const N = g.p.length / 3, TN = N / 3; if (N < 9 || N > 1.6e6) return g; const p = g.p, n = g.n, c = g.c;
    let bits = 10; while (1 << bits < N * 1.5) bits++; const mask = (1 << bits) - 1, head = new Int32Array(1 << bits).fill(-1), vid = new Int32Array(N), qx = new Int32Array(N), qy = new Int32Array(N), qz = new Int32Array(N);
    for (let i = 0; i < N; i++) { const x = (qx[i] = Math.round(p[i * 3] * 400)), y = (qy[i] = Math.round(p[i * 3 + 1] * 400)), z = (qz[i] = Math.round(p[i * 3 + 2] * 400)); let h = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) & mask; for (;;) { const j = head[h]; if (j < 0) { head[h] = i; vid[i] = i; break; } if (qx[j] === x && qy[j] === y && qz[j] === z) { vid[i] = j; break; } h = (h + 1) & mask; } }
    // edges that bend: their middle moves out onto the curve
    let cap = 0; const min2 = minLen * minLen, ea = [], eh = new Int32Array(1 << bits).fill(-1), E1 = [], E2 = [], X = [], Y = [], Z = [], K = [];
    const find = (a, b, make) => { if (a > b) { const t = a; a = b; b = t; } let h = (Math.imul(a, 92837111) ^ Math.imul(b, 689287499)) & mask; for (;;) { const j = eh[h]; if (j < 0) { if (!make) return -1; if (cap > (mask >> 1)) return -1; eh[h] = cap; E1.push(a); E2.push(b); X.push(0); Y.push(0); Z.push(0); K.push(0); return cap++; } if (E1[j] === a && E2[j] === b) return j; h = (h + 1) & mask; } };
    for (let t = 0; t < TN; t++) for (let k = 0; k < 3; k++) {
      const a = (t * 3 + k) * 3, b = (t * 3 + ((k + 1) % 3)) * 3, d = n[a] * n[b] + n[a + 1] * n[b + 1] + n[a + 2] * n[b + 2]; if (d > turn || d < -0.05) continue;
      const dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2]; if (dx * dx + dy * dy + dz * dz < min2) continue; const e = find(vid[a / 3], vid[b / 3], true); if (e < 0) continue;
      const da = (dx * n[a] + dy * n[a + 1] + dz * n[a + 2]) * 0.5, db = -(dx * n[b] + dy * n[b + 1] + dz * n[b + 2]) * 0.5, q = 0.36; // distance of the middle from the plane of each end
      X[e] += p[a] + dx / 2 - (da * n[a] + db * n[b]) * q; Y[e] += p[a + 1] + dy / 2 - (da * n[a + 1] + db * n[b + 1]) * q; Z[e] += p[a + 2] + dz / 2 - (da * n[a + 2] + db * n[b + 2]) * q; K[e]++;
    }
    if (!cap) return g; const P = new Float32Array(N * 12), Q = new Float32Array(N * 12), C2 = new Float32Array(N * 16); let o = 0; const mp = new Float32Array(9), mn = new Float32Array(9), mc = new Float32Array(12), me = [0, 0, 0];
    const v = (i, k) => { if (k < 0) { P[o * 3] = p[i * 3]; P[o * 3 + 1] = p[i * 3 + 1]; P[o * 3 + 2] = p[i * 3 + 2]; Q[o * 3] = n[i * 3]; Q[o * 3 + 1] = n[i * 3 + 1]; Q[o * 3 + 2] = n[i * 3 + 2]; for (let q = 0; q < 4; q++) C2[o * 4 + q] = c[i * 4 + q]; } else { for (let q = 0; q < 3; q++) { P[o * 3 + q] = mp[k * 3 + q]; Q[o * 3 + q] = mn[k * 3 + q]; } for (let q = 0; q < 4; q++) C2[o * 4 + q] = mc[k * 4 + q]; } o++; };
    for (let t = 0; t < TN; t++) {
      const i = t * 3; let m = 0;
      for (let k = 0; k < 3; k++) {
        const a = i + k, b = i + ((k + 1) % 3), e = vid[a] === vid[b] ? -1 : find(vid[a], vid[b], false); me[k] = e; if (e < 0) continue; m |= 1 << k; mp[k * 3] = X[e] / K[e]; mp[k * 3 + 1] = Y[e] / K[e]; mp[k * 3 + 2] = Z[e] / K[e];
        let x = n[a * 3] + n[b * 3], y = n[a * 3 + 1] + n[b * 3 + 1], z = n[a * 3 + 2] + n[b * 3 + 2]; const l = Math.hypot(x, y, z) || 1; mn[k * 3] = x / l; mn[k * 3 + 1] = y / l; mn[k * 3 + 2] = z / l; for (let q = 0; q < 3; q++) mc[k * 4 + q] = (c[a * 4 + q] + c[b * 4 + q]) / 2; const u = c[a * 4 + 3], w = c[b * 4 + 3]; mc[k * 4 + 3] = u === w || u < 0 || w < 0 ? u : (u + w) / 2;
      }
      const a = i, b = i + 1, d = i + 2; // mids: 0 = ab, 1 = bd, 2 = da
      if (m === 0) { v(a, -1); v(b, -1); v(d, -1); } else if (m === 7) { v(a, -1); v(0, 0); v(0, 2); v(0, 0); v(b, -1); v(0, 1); v(0, 2); v(0, 1); v(d, -1); v(0, 0); v(0, 1); v(0, 2); } else if (m === 1) { v(a, -1); v(0, 0); v(d, -1); v(0, 0); v(b, -1); v(d, -1); } else if (m === 2) { v(b, -1); v(0, 1); v(a, -1); v(0, 1); v(d, -1); v(a, -1); } else if (m === 4) { v(d, -1); v(0, 2); v(b, -1); v(0, 2); v(a, -1); v(b, -1); } else if (m === 3) { v(0, 0); v(b, -1); v(0, 1); v(a, -1); v(0, 0); v(0, 1); v(a, -1); v(0, 1); v(d, -1); } else if (m === 6) { v(0, 1); v(d, -1); v(0, 2); v(b, -1); v(0, 1); v(0, 2); v(b, -1); v(0, 2); v(a, -1); } else { v(0, 2); v(a, -1); v(0, 0); v(d, -1); v(0, 2); v(0, 0); v(d, -1); v(0, 0); v(b, -1); }
    }
    return { p: P.subarray(0, o * 3), n: Q.subarray(0, o * 3), c: C2.subarray(0, o * 4) };
  };

  // ---------- the textures ----------
  const VS = `#version 300 es
  out vec2 v; void main(){ v=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(v*2.-1.,0.,1.); }`;
  const FS = `#version 300 es
  precision highp float; precision highp int; in vec2 v; out vec4 o; uniform int K; uniform float E;
  float h1(ivec2 p,int s){ uint n=uint(p.x)*1597334677u^uint(p.y)*3812015801u^uint(s)*2798796415u; n=(n^(n>>15))*2246822519u; n^=n>>13; n*=3266489917u; n^=n>>16; return float(n)*(1./4294967295.); }
  ivec2 wr(ivec2 p,ivec2 m){ return ivec2(((p.x%m.x)+m.x)%m.x,((p.y%m.y)+m.y)%m.y); }
  float vn(vec2 p,ivec2 m,int s){ vec2 q=p*vec2(m); ivec2 i=ivec2(floor(q)); vec2 f=fract(q); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h1(wr(i,m),s),h1(wr(i+ivec2(1,0),m),s),f.x),mix(h1(wr(i+ivec2(0,1),m),s),h1(wr(i+ivec2(1),m),s),f.x),f.y); }
  float fb(vec2 p,ivec2 m,int s){ float a=.5,r=0.; for(int i=0;i<5;i++){ r+=a*vn(p,m,s+i); a*=.5; m*=2; } return r; }
  vec3 wo(vec2 p,ivec2 m,int s){ vec2 q=p*vec2(m); ivec2 i=ivec2(floor(q)); vec2 f=fract(q); float a=9.,b=9.,id=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ ivec2 c=ivec2(x,y),w=wr(i+c,m); vec2 d=vec2(c)+vec2(h1(w,s),h1(w,s+7))*.8+.1-f; float l=dot(d,d); if(l<a){ b=a; a=l; id=h1(w,s+13); } else if(l<b) b=l; } return vec3(sqrt(a),sqrt(b),id); }
  const float PI=3.14159265;
  // x height, y light and dark (.5 is neutral), z roughness change or hair length
  vec3 H(vec2 p){
    if(K==0){ float a=fb(p,ivec2(6),1),b=vn(p,ivec2(90),3); return vec3(a*.55+b*.05,.5+(a-.5)*.35,.5+(a-.5)*.8); }
    if(K==1){ // toy wood: a few broad soft bands and here and there a round eye, as if painted with a wide brush
      float w=fb(p,ivec2(2,3),1); vec3 e=wo(p*vec2(1.,1.)+vec2(0.,w*.05),ivec2(2,5),4); float kn=e.z>.62?smoothstep(.42,.0,e.x):0.; float y=p.y*5.+w*1.9+kn*.9; float g=.5+.5*sin(y*2.*PI),s=smoothstep(.62,.94,g),q=smoothstep(.80,.97,.5+.5*sin((p.y*10.+w*3.1)*2.*PI))*smoothstep(.35,.65,vn(p,ivec2(5,20),7)); return vec3(.2*g,.56-.24*s-.13*q+(vn(p,ivec2(2,5),9)-.5)*.16,.5+s*.12); }
    if(K==2){ vec2 q=p*40.; vec2 j=vec2(vn(p,ivec2(10),1),vn(p,ivec2(10),2))-.5; q+=j*.5; vec2 c=fract(q)-.5; float e=mod(floor(q.x)+floor(q.y),2.); vec2 u=e<.5?c:c.yx; float h=cos(u.y*PI*.96)*(.55+.45*cos(u.x*PI*.9)); float n=vn(p,ivec2(160),5); h=sqrt(max(h,0.)); return vec3(h+n*.14,.26+h*.28+(n-.5)*.12+(fb(p,ivec2(4),6)-.5)*.12,.5+(1.-h)*.2); }
    if(K==3){ vec2 q=p*vec2(14.,18.); float x=fract(q.x)-.5,s=abs(x),y=fract(q.y+s*1.5)-.5,a=(s-.25)*4.; float h=sqrt(max(0.,1.-a*a*.92))*sqrt(max(0.,1.-y*y*3.6)); float f=vn(p,ivec2(180,90),3); return vec3(h+f*.16,.2+h*.34+(f-.5)*.14,.5); }
    if(K==4){ float a=fb(p,ivec2(24),1),b=vn(p+vec2(vn(p,ivec2(20),8)*.05,0.),ivec2(160,40),3),c=vn(p+vec2(0.,vn(p,ivec2(20),9)*.05),ivec2(40,160),4); float h=a*.8+max(b,c)*.4; return vec3(h,.32+h*.24,.5); }
    if(K==5){ float a=fb(p,ivec2(12),1),b=vn(p+vec2(0.,a*.04),ivec2(50,190),3); float s=smoothstep(.86,.97,vn(p,ivec2(80,60),5)); return vec3(a*.7+b*.35,.5+(a-.5)*.3+(b-.5)*.14-s*.1,.5); }
    if(K==6){ float a=vn(p,ivec2(5,256),1)*.6+vn(p,ivec2(9,120),2)*.4,b=fb(p,ivec2(4),4); return vec3(a,.5+(a-.5)*.3+(b-.5)*.3,.5+(a-.5)*.5+(b-.5)*.7); }
    if(K==7){ float a=fb(p,ivec2(5),1); vec3 w=wo(p,ivec2(16),2); float r=.12+.3*w.z*w.z,pit=1.-smoothstep(r*.55,r,w.x); if(w.z<.55) pit=0.; float f=fb(p,ivec2(34),5); return vec3(a*.6+f*.25-pit*.45,.5+(a-.5)*.42-pit*.07+(f-.5)*.12,.5+(a-.5)*.4+pit*.3); }
    if(K==8){ float a=fb(p,ivec2(30),1),b=fb(p,ivec2(5),3); return vec3(a+b*.3,.5+(b-.5)*.28+(a-.5)*.12,.5); }
    if(K==9){ vec3 w=wo(p,ivec2(34),1); float c=smoothstep(.02,.3,w.y-w.x),f=fb(p,ivec2(8),4); return vec3(c*(.7+.3*w.z)+f*.3,.34+c*.15+(f-.5)*.3,.5+(1.-c)*.35); }
    if(K==10){ float y=abs(fract(p.y*3.)-.5)*2.,m=smoothstep(.0,.1,y),s=abs(fract(p.x*9.+y*1.3)-.5)*2.; float r=smoothstep(.0,.2,s),f=fb(p,ivec2(26),3),q=mod(floor(p.x*9.+y*1.3+.5),2.); return vec3(min(m,r*.55+.45)*.9+f*.25+q*.05,.37+.1*min(m,r)+(f-.5)*.24,.5); }
    if(K==11){ float a=fb(p,ivec2(9),1); vec3 w=wo(p,ivec2(26),3); float pit=w.z>.6?1.-smoothstep(.05,.24,w.x):0.; float s=vn(p,ivec2(150),6); return vec3(a*1.1-pit*.4+s*.12,.5+(a-.5)*.5-pit*.14+(s-.5)*.2,.5); }
    if(K==12){ vec3 w=wo(p,ivec2(44),1); float h=sqrt(max(0.,1.-w.x*w.x*2.2)); float a=fb(p,ivec2(5),3); return vec3(h*(.6+.4*w.z),.22+.34*h+(a-.5)*.25+(w.z-.5)*.12,h*(.45+.55*w.z)); }
    if(K==13){ float t=fb(p,ivec2(7),6)-.5; vec3 w=wo(p+t*.03,ivec2(56),1); float h=1.-smoothstep(.12,.5,w.x),f=vn(p+vec2(t*.1,0.),ivec2(120,26),3),a=fb(p,ivec2(6),4); return vec3(f*.6+h*.3,.5+(f-.5)*.2+(a-.5)*.22,h*(.4+.6*w.z)); }
    if(K==14){ float a=fb(p,ivec2(10),1); vec3 w=wo(p,ivec2(14),3); float pit=(1.-smoothstep(.1,.36,w.x))*step(.45,w.z),f=fb(p,ivec2(44),5); return vec3(a*.9+f*.45-pit*.6,.5+(a-.5)*.45+(f-.5)*.25-pit*.16,.5); }
    if(K==15){ float d=0.; for(int i=0;i<3;i++){ vec3 w=wo(p+float(i)*.37,ivec2(5+i*3),20+i); d+=smoothstep(.62,.12,w.x)*(.55-.12*float(i)); } float c=fb(p,ivec2(3),9); return vec3(c,clamp(d*.8+(c-.35)*.9,0.,1.),c); }
    if(K==16){ float a=0.,b=0.; for(int i=0;i<4;i++){ vec2 q=p+vec2(fb(p.yx,ivec2(5),i)*.09,0.); float n=vn(q,ivec2(120+i*17,14+i*4),10+i); a=max(a,n*(.7+.1*float(i))); } b=fb(p,ivec2(5),3); vec3 w=wo(p,ivec2(60),6); float h=1.-smoothstep(.1,.5,w.x); return vec3(a*1.2,.18+a*.36+(b-.5)*.4,h*(.35+.65*w.z)); }
    vec2 q=p*vec2(4.); vec2 c=abs(fract(q)-.5)*2.; float e=1.-max(c.x,c.y),puff=pow(clamp(e*1.05,0.,1.),.45),st=smoothstep(.07,.03,abs(e-.1))*step(.4,fract((c.x>c.y?q.y:q.x)*7.)); vec2 g=fract(p*96.)-.5; float th=cos(g.x*PI)*cos(g.y*PI),wk=fb(p,ivec2(9),4); return vec3(puff*1.6+st*.1+th*.05+wk*.35,.42+puff*.1+st*.2+(th-.4)*.06+(wk-.5)*.2,.5);
  }
  uniform float U;
  void main(){ vec2 p=fract(v); vec3 a=H(p); float x=H(p+vec2(E,0.)).x-H(p-vec2(E,0.)).x,y=H(p+vec2(0.,E)).x-H(p-vec2(0.,E)).x; vec2 n=-vec2(x,y)/(2.*E)*U; n=n/sqrt(1.+dot(n,n)); o=vec4(n*.5+.5,clamp(a.y,0.,1.),clamp(a.z,0.,1.)); }`;
  // how steep each texture's slopes are taken
  const STEEP = [0.05, 0.018, 0.011, 0.02, 0.022, 0.018, 0.006, 0.05, 0.026, 0.02, 0.03, 0.032, 0.012, 0.014, 0.035, 0.05, 0.012, 0.06];
  MC.paintMaterials = function (gl, prog, size) {
    const P = prog(VS, FS), tex = gl.createTexture(), lv = Math.floor(Math.log2(size)) + 1; gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, lv, gl.RGBA8, size, size, LAYERS);
    const fb = gl.createFramebuffer(), vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, size, size); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.useProgram(P.p); gl.uniform1f(P.u.E, 1 / size);
    for (let i = 0; i < LAYERS; i++) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, tex, 0, i); gl.uniform1i(P.u.K, i); gl.uniform1f(P.u.U, STEEP[i]); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); gl.bindVertexArray(null); gl.deleteVertexArray(vao); gl.deleteProgram(P.p);
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
    const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D_ARRAY, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(6, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    return tex;
  };
  MC.LAYER = L; MC.SHELL = { CARPET: L.CARPET, FUR: L.FUR, GRASS: L.GRASS };
})();
