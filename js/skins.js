// skins.js: the wheels as Nintendo would make them: a plain round shape, all the detail in two pictures (colour; relief with its slopes), painted once by the graphics chip (R.skin in gfx.js).
// soft: the outline follows a blurred picture of the bulges, so steep creases do not make it jagged. fast: slopes from three looks instead of nine, for costly patterns.
// polish (0 to 0.5): bright soft reflections, as on a new coin.
// A skin is { id, prof (outline of the rolling side), deep (how deep the relief can be), lift (how far the outline is pushed out), glsl }.
// glsl gives two functions for a point p of the wheel (x along the axle), k: 0 rolling side, 1 and 2 the faces, 3 inside of a ring; q: on a face right and up as seen from outside, on the
// rolling side angle and way across; a: angle; r: distance from the axle:
//   vec2 H(p,k,q,a,r)  x: 0 or below, how deep; y: 0 or above, how far the outline bulges
//   vec4 C(p,k,q,a,r,h,in2)  colour, and shine (1 as in `look`, less is duller) or, for ice, how solid. in2: what shines through from inside the ice
(function () {
  const MC = globalThis.MC, { sin, cos, PI, max, min, abs, hypot, sign } = Math, T = PI * 2, R = MC.WHEEL_R || 0.85, NP = 32, KD = 0.2778;
  const rgb = (h) => `vec3(${[1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255).toFixed(4)).join(',')})`, f = (x) => { const s = String(+x.toFixed(4)); return /[.e]/.test(s) ? s : s + '.'; }, GL = (s, ...v) => s.map((q, i) => q + (i < v.length ? (typeof v[i] === 'string' ? (v[i][0] === '#' ? rgb(v[i]) : v[i]) : f(v[i])) : '')).join('');
  // the outline: half: half its thickness, edge: how round the corners are (as wide, as high), crown: how much the middle stands out
  function outline(half, top, ew, eh = ew, crown = 0, pw = 2) {
    const P = [], n = 60, flat = half - ew; for (let i = 0; i <= n; i++) { const t = (i / n) * PI / 2; P.push([flat + ew * max(0, cos(t)) ** (2 / pw), top - eh + eh * max(0, sin(t)) ** (2 / pw)]); } for (let i = 1; i < n / 2; i++) P.push([flat * (1 - i / (n / 2)), top]);
    const all = [...P, [0, top], ...P.slice().reverse().map(([x, r]) => [-x, r])].map(([x, r]) => [x, r - crown * (x / half) ** 2]), L = [0]; for (let i = 1; i < all.length; i++) L.push(L[i - 1] + hypot(all[i][0] - all[i - 1][0], all[i][1] - all[i - 1][1]));
    const len = L[L.length - 1], prof = []; for (let i = 0, j = 0; i <= NP; i++) { const w = (i / NP) * len; while (j < L.length - 2 && L[j + 1] < w) j++; const t = (w - L[j]) / (L[j + 1] - L[j] || 1); prof.push([0, 1].map((k) => all[j][k] + (all[j + 1][k] - all[j][k]) * t)); }
    return { prof, W: len / 2, half, disc: prof[0][1] };
  }
  const at = (S, s) => { const q = max(0, min(NP - 1e-6, (s / S.W * 0.5 + 0.5) * NP)), i = Math.floor(q), t = q - i, a = S.prof[max(0, i - 1)], b = S.prof[i], c = S.prof[i + 1], d = S.prof[min(NP, i + 2)]; return [0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3)); };
  // the shape: n corners round, m rows across the rolling side, rings on each face (one is enough where the outline stays smooth)
  function shape(S, n = 64, m = 12, rings = 1) {
    const FV = S.fv || 0.5, KV = FV / 1.8, g = { p: [], n: [], c: [], uv: [], dv: [], i: [], skin: S }, all = [...new Set([...Array(n + 1).keys()].map((i) => i / n * T).filter((a) => !(S.cuts || []).some((c) => abs(c - a) < 0.03)).concat(S.cuts || []))].sort((a, b) => a - b), put = (p, nn, u, v, du = u, dv = v) => { /* du, dv: where it reads how far it bulges; corners that lie on one another read the same spot, so no gap can open */ g.p.push(...p); g.n.push(...nn); g.c.push(1, 1, 1, 0); g.uv.push(u, v); g.dv.push(du, dv); return g.p.length / 3 - 1; }, quad = (a, b, c, d) => g.i.push(a, b, c, a, c, d);
    for (let row = 0; row < 2; row++) { const A2 = all.filter((a) => a >= row * PI - 1e-6 && a <= (row + 1) * PI + 1e-6), h = A2.length - 1, id = []; for (let i = 0; i <= h; i++) for (let j = 0; j <= m; j++) { const a = A2[i], s = (j / m * 2 - 1) * S.W, [x, r] = at(S, s), A = at(S, s - 0.004), B = at(S, s + 0.004), l = hypot(B[0] - A[0], B[1] - A[1]) || 1, end = j % m === 0, nx = end ? (j ? -1 : 1) : (B[1] - A[1]) / l, nr = end ? 0 : -(B[0] - A[0]) / l; /* where it meets the face it faces the same way as the face: no seam */ id.push(put([x, r * cos(a), r * sin(a)], [nx, nr * cos(a), nr * sin(a)], 0.02 + 0.96 * (a / PI - row), FV + (1 - FV) * (row ? 0.75 : 0.25) + s / S.W * 0.23 * (1 - FV), ...(end && !S.hole ? [(j ? 0.75 : 0.25) + (j ? 1 : -1) * r * sin(a) * KD, FV / 2 + r * cos(a) * KV] : row && (i === 0 || i === h) ? [i ? 0.02 : 0.98, FV + (1 - FV) * 0.25 + s / S.W * 0.23 * (1 - FV)] : []))); }
      for (let i = 0; i < h; i++) for (let j = 0; j < m; j++) { const o = i * (m + 1) + j; quad(id[o], id[o + 1], id[o + m + 2], id[o + m + 1]); } }
    if (S.hole) { // a ring: its smooth inside
      const E = S.prof[0], mi = 8, id = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= mi; j++) { const a = (i / n) * T, t = j / mi * 2 - 1, x = -t * E[0], r = E[1] - S.hole * (1 - t ** 6) ** 0.5; const d = 3 * S.hole * t ** 5 / max(0.25, (1 - t ** 6) ** 0.5) / E[0], l = hypot(1, d); id.push(put([x, r * cos(a), r * sin(a)], [-d / l, -cos(a) / l, -sin(a) / l], 0.05 + 0.4 * abs(((i / n) * 8) % 2 - 1), 0.25 + 0.2 * t)); }
      for (let i = 0; i < n; i++) for (let j = 0; j < mi; j++) { const o = i * (mi + 1) + j; quad(id[o], id[o + 1], id[o + mi + 2], id[o + mi + 1]); }
    } else for (const sd of [1, -1]) { const id = []; const nn = all.length - 1; for (let k = 0; k <= rings; k++) for (let i = 0; i <= nn; i++) { const a = all[i], r = S.disc * k / rings, y = r * cos(a), z = r * sin(a); id.push(put([sd * S.half, y, z], [sd, 0, 0], (sd > 0 ? 0.25 : 0.75) - sd * z * KD, FV / 2 + y * KV)); }
      for (let k = 0; k < rings; k++) for (let i = 0; i < nn; i++) { const o = k * (nn + 1) + i; sd > 0 ? quad(id[o], id[o + nn + 1], id[o + nn + 2], id[o + 1]) : quad(id[o], id[o + 1], id[o + nn + 2], id[o + nn + 1]); } }
    // blades that stick out: four corners each, in a colour from the unused corners of the first face's picture
    if (S.tufts) { let q = 7; const rnd = () => ((q = (q * 16807) % 2147483647) / 2147483647); for (let i = 0; i < S.tufts; i++) {
      const s = (i % 3 ? (rnd() < 0.5 ? -1 : 1) * (0.55 + 0.4 * rnd()) : rnd() * 1.2 - 0.6) * S.W, a = rnd() * T, [x, r] = at(S, s), up = 0.035 + 0.05 * rnd(), l = 0.09 + 0.08 * rnd(), w = 0.0085 + 0.0035 * rnd(), side = rnd() < 0.5 ? -1 : 1, out = Math.sign(x) * (abs(s) > S.W * 0.5 ? 0.6 : 0.1), N = [out, cos(a), sin(a)], D = MC.V.norm([(rnd() - 0.5) * 0.9 + out * 0.5, 0, 0].map((v, k) => v + side * [0, -sin(a), cos(a)][k])), P = [x, (r - 0.01) * cos(a), (r - 0.01) * sin(a)], W = MC.V.norm(MC.V.cross(D, N)), cu = i % 2 ? 0.25 + 0.21 * (i % 4 < 2 ? 1 : -1) : 0.25 + 0.21 * (i % 4 ? 1 : -1), cv = FV / 2 + 0.42 * FV * (i % 3 ? 1 : -1);
      const pt = (t, sd) => put(P.map((v, k) => v + D[k] * l * t + N[k] * up * t * t + W[k] * w * sd * (1 - 0.6 * t)), MC.V.norm(N), cu, cv), c = [pt(0, -1), pt(0, 1), pt(1, 1), pt(1, -1)]; quad(...c); } }
    // corners in the order that faces outwards
    for (let i = 0; i < g.i.length; i += 3) { const [a, b, c] = [g.i[i], g.i[i + 1], g.i[i + 2]], P = (q) => g.p.slice(q * 3, q * 3 + 3), A = P(a), B = P(b), D = P(c), N = MC.V.cross(MC.V.sub(B, A), MC.V.sub(D, A)); if (MC.V.dot(N, g.n.slice(a * 3, a * 3 + 3)) + MC.V.dot(N, g.n.slice(b * 3, b * 3 + 3)) < 0) { g.i[i + 1] = c; g.i[i + 2] = b; } }
    g.i = new (g.p.length / 3 > 65535 ? Uint32Array : Uint16Array)(g.i); return g;
  }
  MC.SKIN_VS = '#version 300 es\nout vec2 vQ; void main(){ vQ=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(vQ*2.-1.,0.,1.); }';
  MC.skinShader = (S) => `#version 300 es
  precision highp float; precision highp int; uniform vec2 uPr[${NP + 1}]; uniform vec4 uW; uniform sampler2D uInk; uniform vec2 uPx; in vec2 vQ; layout(location=0) out vec4 oC; layout(location=1) out vec4 oR;
  const float PI=3.14159265,KD=${KD},FV=${f(S.fv || 0.5)},KV=${f((S.fv || 0.5) / 1.8)};
  float h1(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
  vec3 h3(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
  float vn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z); }
  vec3 vo(vec3 p,out vec3 id){ vec3 i=floor(p),f=fract(p),b=vec3(0.); float d1=9.,d2=9.; for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){ vec3 g=vec3(x,y,z),o=g+.12+.76*h3(i+g)-f; float d=dot(o,o); if(d<d1){ d2=d1; d1=d; b=i+g; }else if(d<d2) d2=d; } id=b; d1=sqrt(d1); d2=sqrt(d2); return vec3(d1,d2,d2-d1); }
  // lumps: how far from the crease to the neighbours (x), all corners rounded off by k; y: which lump
  // the same, but measured along a surface that faces N: so a crease is as narrow everywhere, however it runs through below
  vec2 lumpOn(vec3 p,vec3 N,float k){ vec3 i=floor(p),f=fract(p),mg=vec3(0.),mr=vec3(0.); float d1=9.; for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){ vec3 g=vec3(x,y,z),o=g+.12+.76*h3(i+g)-f; float d=dot(o,o); if(d<d1){ d1=d; mr=o; mg=g; } }
    float s=0.; for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){ vec3 g=mg+vec3(x,y,z),o=g+.12+.76*h3(i+g)-f,e=o-mr; float l=dot(e,e); if(l>1e-5){ e*=inversesqrt(l); float t=dot(e,N); s+=exp(-dot(.5*(mr+o),e)/max(sqrt(1.-min(1.,t*t)),.12)/k); } } return vec2(max(0.,-k*log(s)),h1(i+mg)); }
  vec2 lump(vec3 p,float k){ vec3 i=floor(p),f=fract(p),mg=vec3(0.),mr=vec3(0.); float d1=9.; for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){ vec3 g=vec3(x,y,z),o=g+.12+.76*h3(i+g)-f; float d=dot(o,o); if(d<d1){ d1=d; mr=o; mg=g; } }
    float s=0.; for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){ vec3 g=mg+vec3(x,y,z),o=g+.12+.76*h3(i+g)-f,e=o-mr; float l=dot(e,e); if(l>1e-5) s+=exp(-dot(.5*(mr+o),e)*inversesqrt(l)/k); } return vec2(max(0.,-k*log(s)),h1(i+mg)); }
  vec2 pr(float s){ float q=clamp((s/uW.x*.5+.5)*${NP}.,0.,${NP}.-1e-3); int i=int(q); float t=q-float(i); vec2 a=uPr[max(i-1,0)],b=uPr[i],c=uPr[i+1],d=uPr[min(i+2,${NP})]; return .5*(2.*b+(c-a)*t+(2.*a-5.*b+4.*c-d)*t*t+(3.*b-a-3.*c+d)*t*t*t); }
  #define DEEP ${f(S.deep)}
  #define LIFT ${f(S.lift || 0)}
  #define HALF uW.y
  #define DISC uW.z
  // the way from the middle of face 1, over the rolling side, to the middle of face 2: what runs along it has no seam
  float path(int k,vec2 q,float r){ return k==1?r:k==0?DISC+uW.x+q.y:2.*(DISC+uW.x)-r; }
  ${S.glsl}
  void place(vec2 u,out vec3 p,out int k,out vec2 q,out float a,out float r,out vec2 st){
    if(u.y<FV){ k=${S.hole ? '3' : 'u.x<.5?1:2'}; q=(u-vec2(u.x<.5?.25:.75,FV*.5))/vec2(KD,KV); p=u.x<.5?vec3(HALF,q.y,-q.x):vec3(-HALF,q.y,q.x); r=length(q); a=atan(p.z,p.y); st=1./vec2(KD,KV); }
    else { k=0; float w=u.y<FV+(1.-FV)*.5?0.:1.; a=((u.x-.02)/.96+w)*PI; float s=(u.y-FV-(1.-FV)*(w>.5?.75:.25))/(.23*(1.-FV))*uW.x; vec2 e=pr(s); r=e.y; p=vec3(e.x,r*cos(a),r*sin(a)); q=vec2(a,s); st=vec2(PI/.96*r,uW.x/(.23*(1.-FV))); } }
  float tall(vec2 u){ vec3 p; int k; vec2 q,st; float a,r; place(u,p,k,q,a,r,st); vec2 h=H(p,k,q,a,r); return clamp(h.x,-DEEP,0.)+clamp(h.y,0.,LIFT); }
  // a step sideways that does not leave the piece of the picture it is in
  vec2 stay(vec2 u,vec2 d){ vec2 v=u+d; float md=FV+(1.-FV)*.5,lo=u.y<FV?0.:u.y<md?FV:md,hi=u.y<FV?FV:u.y<md?md:1.; return vec2(v.x,clamp(v.y,lo+1e-5,hi-1e-5)); }
  void main(){ vec2 u=vQ; vec3 p; int k; vec2 q,st; float a,r; place(u,p,k,q,a,r,st); vec2 h=H(p,k,q,a,r); h=vec2(clamp(h.x,-DEEP,0.),clamp(h.y,0.,LIFT)); ${S.fast ? `vec2 e=1.2/uPx; float t9=h.x+h.y,sx=(tall(stay(u,vec2(e.x,0.)))-t9)/(e.x*st.x),sy=(tall(stay(u,vec2(0.,e.y)))-t9)/(e.y*st.y); vec3 n=normalize(vec3(-clamp(sx,-3.,3.),-clamp(sy,-3.,3.),1.));` : `vec2 e=1.1/uPx,dx=vec2(e.x,0.),dy=vec2(0.,e.y);
    float sx=(tall(stay(u,dx))-tall(stay(u,-dx)))/(2.*e.x*st.x),sy=(tall(stay(u,dy))-tall(stay(u,-dy)))/(2.*e.y*st.y); vec3 n=normalize(vec3(-sx,-sy,1.));`}
    // corners and hollows are a little darker, ridges a little lighter: soft, like painted
    vec2 w=${f(S.wide || 0.035)}/st; float t0=h.x+h.y,m=${S.fast ? 't0' : `.25*(tall(stay(u,vec2(w.x,0.)))+tall(stay(u,vec2(-w.x,0.)))+tall(stay(u,vec2(0.,w.y)))+tall(stay(u,vec2(0.,-w.y))))`},ao=clamp((t0-m)/${f(S.wide || 0.035)},-1.,1.);
    float in2=0.; vec4 c=C(p,k,q,a,r,h,in2); c.rgb=ao<0.?mix(c.rgb,c.rgb*c.rgb*${S.shade || 'vec3(.82,.66,.62)'},min(.85,-ao*1.5)):mix(c.rgb,1.-(1.-c.rgb)*(1.-c.rgb),min(.35,ao*.6));
    oC=clamp(c,0.,1.); oR=vec4(n.xy*.5+.5,1.+h.x/DEEP,${S.lift ? 'h.y/LIFT' : '0.'}); }`;
  const topOf = (S) => { const lift = (S.lift || 0) * 0.45; return (x, a = 0) => { x = min(abs(x), S.half - 0.004); const dip = S.dip ? S.dip(a) : 0; let b = S.disc; for (let i = 0; i < NP; i++) { const p = S.prof[i], q = S.prof[i + 1]; if (p[0] >= x && q[0] <= x) { b = p[1] + (q[1] - p[1]) * (p[0] - x) / (p[0] - q[0] || 1); break; } } return b + lift - dip; }; };
  MC.SKINS = {}; const add = (id, name, S, look, mesh = []) => { S.id = id; S.lift = S.lift || 0; MC.SKINS[id] = { id, name, skin: S, half: S.half, top: topOf(S), geom: () => shape(S, ...mesh), look: { gloss: 0.3, shine: 40, rim: 0.3, mat: 0, ...look } }; };

  // ---- a classic wheel of cheese: yellow, with holes ----
  { const S = outline(0.35, R, 0.13), P = [], hole = (x, a, r, s) => P.push([x, r * cos(a), r * sin(a), s]);
    for (const [a, r, s] of [[0.5, 0.34, 0.19], [2.35, 0.4, 0.13], [3.75, 0.36, 0.2], [5.2, 0.5, 0.115], [1.45, 0.58, 0.075], [4.5, 0.1, 0.075], [5.85, 0.2, 0.055], [2.95, 0.63, 0.06], [2.6, 0.12, 0.05]]) hole(0.38, a, r, s);
    for (const [a, r, s] of [[0.2, 0.42, 0.17], [1.7, 0.3, 0.2], [3.1, 0.48, 0.12], [4.25, 0.32, 0.17], [5.4, 0.47, 0.15], [2.5, 0.6, 0.065], [0.9, 0.62, 0.07], [3.6, 0.13, 0.055], [4.8, 0.62, 0.055]]) hole(-0.38, a, r, s);
    for (const [a, x, s] of [[0.15, 0.1, 0.16], [0.72, -0.17, 0.1], [1.2, 0.15, 0.075], [1.62, -0.06, 0.17], [2.3, 0.2, 0.12], [2.62, -0.2, 0.075], [3.12, 0.02, 0.17], [3.72, -0.18, 0.13], [4.05, 0.17, 0.085], [4.6, 0.08, 0.17], [5.05, -0.2, 0.07], [5.5, -0.08, 0.13], [5.85, 0.2, 0.085]]) hole(x, a, R + 0.02, s);
    add('cheddar', 'Cheese', { ...S, deep: 0.1, wide: 0.04, shade: 'vec3(1.,.93,.6)', glsl: `const vec4 HO[${P.length}]=vec4[](${P.map((q) => `vec4(${q.map(f).join(',')})`).join(',')});
  float dig(vec3 p,out float lip){ float d=0.; lip=0.; for(int i=0;i<${P.length};i++){ float t=1.-length(p-HO[i].xyz)/HO[i].w; d=max(d,min(DEEP,HO[i].w*.62)*smoothstep(-.03,.42,t)*(.86+.14*t)); lip=max(lip,smoothstep(-.22,-.04,t)*smoothstep(.1,-.04,t)); } return d; }
  vec2 H(vec3 p,int k,vec2 q,float a,float r){ float l; return vec2(-dig(p,l),0.); }
  vec4 C(vec3 p,int k,vec2 q,float a,float r,vec2 h,out float in2){ float l; dig(p,l); float ed=smoothstep(.13,.02,length(vec2(HALF-abs(p.x),${f(R)}-r))); ` + GL`vec3 c=mix(${'#ffd21c'},${'#ffe766'},clamp(ed*.8+l*.75,0.,1.)); c=mix(c,${'#ffc41a'},smoothstep(.01,.075,-h.x)); return vec4(c,1.); }` }, { gloss: 0.5, shine: 50, rim: 0.3 }, [64, 14]); }

  // ---- ice, after his reference: carved by melting into smooth hollows, thin glowing ridges between them, a deep clear blue, wet ----
  add('ice', 'Ice', { ...outline(0.33, R - 0.028, 0.1), deep: 0.03, lift: 0.075, soft: 1.5, fast: true, ice: true, shade: 'vec3(.62,.86,1.)', glsl: `
  vec3 flow(vec3 p){ return p+.30*(vec3(vn(p*2.1),vn(p*2.1+7.),vn(p*2.1+13.))-.5)+.07*(vec3(vn(p*6.5),vn(p*6.5+7.),vn(p*6.5+13.))-.5); }
  // x: how high between the bottom of a hollow (0) and its ridge (1); y: the ridge itself; z: small ripples
  vec3 melt(vec3 p){ vec3 g=flow(p)*vec3(1.,.72,1.25); vec2 a=lump(g*2.3+vec2(1.7,5.2).xyx,.014),b=lump(g*5.2+vec2(3.1,8.4).xyx,.03); float w=vn(p*2.8+3.); return vec3(1.-smoothstep(0.,.40,a.x),smoothstep(.03,.004,a.x)*smoothstep(.3,.6,w)+smoothstep(.05,.0,b.x)*smoothstep(.62,.8,w)*.5,1.-smoothstep(0.,.38,b.x)); }
  vec2 H(vec3 p,int k,vec2 q,float a,float r){ vec3 m=melt(p); return vec2(0.,LIFT*(.12+.60*m.x*m.x*(1.4-.4*m.x)+.20*m.z*m.z*(1.-.5*m.x)+.08*vn(p*3.))); }
  vec4 C(vec3 p,int k,vec2 q,float a,float r,vec2 h,out float in2){ in2=0.; vec3 m=melt(p); float ed=smoothstep(.17,.03,length(vec2(max(0.,HALF-abs(p.x)),${f(R - 0.028)}-r))),glow=smoothstep(.52,.78,vn(p*2.4+4.)),line=m.y*(.55+.45*vn(p*4.+2.)); ` + GL`vec3 c=mix(${'#0f6fd8'},${'#2f9cf2'},clamp(m.x*.75+m.z*.35,0.,1.)); c=mix(c,${'#3fc4ff'},glow*(.3+.5*m.z)); c=mix(c,${'#5fcbff'},ed*.45); c=mix(c,${'#a8efff'},clamp(line*1.05+ed*m.x*.12,0.,1.)); return vec4(c,clamp(.6+.14*m.x+.12*glow+ed*.16+line*.3,0.,1.)); }` }, { gloss: 0.95, shine: 160, rim: 0.7, alpha: 0.999 }, [88, 18, 11]);

  // ---- blue cheese: big soft pillows of curd pressed together, narrow creases between them, pockets of blue ----
  add('blue', 'Blue cheese', { ...outline(0.33, R - 0.06, 0.14), deep: 0.045, lift: 0.085, soft: 2.4, fast: true, shade: 'vec3(1.,.93,.78)', glsl: `
  vec3 warp(vec3 p){ return p+.17*(vec3(vn(p*2.3),vn(p*2.3+7.),vn(p*2.3+13.))-.5)+.035*(vec3(vn(p*7.),vn(p*7.+7.),vn(p*7.+13.))-.5); }
  // one pillow, round on all sides. x: how full, y: which one, z: how near the crease
  vec3 pillow(vec3 p,int k,float a){ float o=length(p.yz),fr=smoothstep(DISC-.12,DISC+.12,o); vec3 N=normalize(vec3(sign(p.x)*smoothstep(.45,1.,abs(p.x)/HALF),fr*p.yz/max(o,.01))+vec3(1e-4,0.,0.)),g=warp(p); /* outwards, the same from face and rolling side where they meet */ vec2 l=lumpOn(g*2.45+vec2(2.3,.7).xyx,N,.06); float d=1.-min(l.x/.36,1.); return vec3(sqrt(1.-d*d),l.y,smoothstep(0.,.06,l.x)); }
  // blue: a few round pockets, and veins that run along some of the creases
  float mould(vec3 p,float cr){ vec3 i2,g=p+.09*(vec3(vn(p*5.+3.),vn(p*5.+17.),vn(p*5.+29.))-.5); vec3 b=vo(g*2.7+vec3(5.3,1.7,8.1),i2); float s=.15+.2*h1(i2+1.)+.13*(vn(p*11.)-.5); return max(smoothstep(s+.07,s-.03,b.x)*step(.5,h1(i2+4.)),(1.-smoothstep(.1,.75,cr))*smoothstep(.42,.58,vn(p*2.6+11.))); }
  vec2 H(vec3 p,int k,vec2 q,float a,float r){ vec3 l=pillow(p,k,a); float m=mould(p,l.z); return vec2(-.012*(1.-l.z)-.02*smoothstep(.1,.9,m),LIFT*l.x*(.8+.2*l.y)); }
  vec4 C(vec3 p,int k,vec2 q,float a,float r,vec2 h,out float in2){ vec3 l=pillow(p,k,a); float m=mould(p,l.z); in2=0.; ` + GL`vec3 c=mix(${'#ffe9b4'},${'#fff8e3'},smoothstep(.1,.7,l.x)); c*=mix(vec3(.98,.90,.72),vec3(1.),smoothstep(.0,.5,l.x)); c=mix(c,${'#c4e2ea'},smoothstep(.02,.3,m)*.85); c=mix(c,mix(${'#6ba3e2'},${'#3a6cc6'},smoothstep(.45,1.,m)),smoothstep(.3,.55,m)); return vec4(c,1.); }` }, { gloss: 0.36, shine: 36, rim: 0.3 }, [92, 20, 12]);

  // ---- a round bale of hay: hundreds of thin straight blades lying over one another, wound up on the faces; two red strings round it ----
  add('hay', 'Hay bale', { ...outline(0.37, R - 0.024, 0.1), deep: 0.05, lift: 0.034, wide: 0.02, fast: true, tufts: 150, shade: 'vec3(1.)', glsl: `
  // blades strewn in layers, the last on top. P: place; n: cells round the wheel (0: a face, where they lie round the middle). Gives height, a number of its own, how far from its middle line
  vec3 strew(vec2 P,float n,float c,float sd){ vec3 o=vec3(0.,.5,1.); for(int l=0;l<10;l++){ float L=float(l); vec2 g=P/c+vec2(L*.37,L*.61),i=floor(g); for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){ vec2 j=i+vec2(x,y),jj=n>0.?vec2(mod(j.x-floor(L*.37),n)+fract(L*.37),j.y):j; vec3 r=h3(vec3(jj*1.7,L*3.1+1.+sd)),r2=h3(vec3(jj*1.3+9.,L*5.7+2.+sd)); vec2 m=(j+.15+.7*r.xy-vec2(L*.37,L*.61))*c,d=P-m; float an=n>0.?(r.z-.5)*(r2.x>.8?2.6:1.1):atan(m.y,m.x)+1.5708+(r.z-.5)*(r2.x>.85?1.7:.75); vec2 e=vec2(cos(an),sin(an)); float t=dot(d,e)/(c*(.62+.36*r2.y)),v=dot(d,vec2(-e.y,e.x))+.006*(t*t-.3)*(r2.z-.5)*4.,w=(.0088+.0042*r2.z)*(1.-.75*t*t*t*t); if(abs(t)<1.&&abs(v)<w){ float z=(L+.6+.4*r.x)/10.6; if(z>o.x) o=vec3(z,r2.x,v/w); } } } return o; }
  vec3 hay(vec3 p,int k,vec2 q,float a,float r){ float C=.112; if(k==0){ float n=floor(6.2832*${f(R)}/C); return strew(vec2(a/6.2832*n*C,q.y),n,C,0.); } return strew(q,0.,C,k==2?40.:20.); }
  float cord(int k,vec2 q,float a,out float tw){ tw=0.; if(k!=0) return 9.; float s=abs(q.y)-.175; tw=a*${f(R)}/.05+s*10.; return abs(s); }
  vec2 H(vec3 p,int k,vec2 q,float a,float r){ if(k!=0&&r>.98) return vec2(0.); float tw,d=cord(k,q,a,tw); vec3 s=hay(p,k,q,a,r); float in1=smoothstep(.12,.02,d),c=sqrt(max(0.,1.-d*d/.0010)),h=-.036*(1.-s.x)+.005*sqrt(max(0.,1.-s.z*s.z))-.005; if(c>0.&&d<.0316) h=max(h,-.026+.026*c+.004*sin(tw*6.2832)*c); return vec2(h,LIFT*(1.-in1)*(.5+.5*vn(p*4.))); }
  vec4 C(vec3 p,int k,vec2 q,float a,float r,vec2 h,out float in2){ in2=0.; ` + GL`if(k!=0&&r>.98) return vec4(q.x*q.y>0.?${'#efd98b'}:${'#d3b65a'},.8); float tw,d=cord(k,q,a,tw); vec3 s=hay(p,k,q,a,r); vec3 c=s.y<.3?${'#f3dc92'}:s.y<.55?${'#e3c873'}:s.y<.8?${'#fdf0c0'}:s.y<.92?${'#cfc06a'}:${'#d0aa58'}; c*=mix(.86,1.08,sqrt(max(0.,1.-s.z*s.z))); c=mix(${'#94743a'},c,smoothstep(.12,.88,s.x)); if(k!=0) c*=mix(.86,1.05,smoothstep(-.7,.5,sin(6.2832*(r/.125-(k==1?-a:a)/6.2832)))); c*=mix(.62,1.,smoothstep(.028,.07,d)); float cd=smoothstep(.033,.029,d); c=mix(c,mix(${'#c4142a'},${'#ff4a48'},.5+.5*sin(tw*6.2832)),cd); return vec4(c,mix(.85,1.3,cd)); }` }, { gloss: 0.2, shine: 24, rim: 0.3 }, [84, 16, 6]);

  // ---- brie: clean white coat; one wide slice of it is cut away, on the left face, over the edge and on the right face alike, down to the cream ----
  { const A = 0.75, W = 0.56, w = 0.014, S = outline(0.235, R - 0.062, 0.1, 0.1, 0.01, 2.2);
    add('brie', 'Brie', { ...S, deep: 0.02, lift: 0.062, wide: 0.04, shade: 'vec3(1.,.93,.78)', cuts: [A - W - w, A - W + w, A + W - w, A + W + w], dip: (a) => { const d = abs(((a - A) % T + T * 1.5) % T - PI); return d < W ? 0.036 : -0.026; }, glsl: `
  // how far inside the slice (below 0): its sides point at the middle, its tip is round
  float slice(float a,float r){ float d=(abs(mod(a-${f(A)}+PI,2.*PI)-PI)-${f(W)})*max(r,.02); return max(d,.07-r); }
  vec2 H(vec3 p,int k,vec2 q,float a,float r){ float d=slice(a,r),cut=smoothstep(.013,-.013,d); vec3 id,v=vo(p*4.2+3.,id); float ho=step(.55,h1(id))*smoothstep(.27,.14,v.x)*smoothstep(-.05,-.11,d); return vec2(-.0015-.016*ho*cut-.002*(1.-cut)*smoothstep(-.3,-1.,sin(p.y*58.+sin(p.z*4.)*.6))*(k==0?0.:smoothstep(.76,.5,r)),LIFT*((1.-cut)*(.93+.07*vn(p*2.6+3.))+cut*.12*vn(p*3.+9.))); }
  vec4 C(vec3 p,int k,vec2 q,float a,float r,vec2 h,out float in2){ in2=0.; float d=slice(a,r),cut=smoothstep(.004,-.004,d),ed=smoothstep(.17,.02,length(vec2(max(0.,HALF-abs(p.x)),${f(R - 0.062)}-r))+(vn(p*5.)-.5)*.1); ` + GL`vec3 c=mix(${'#fffdf6'},${'#ffeccb'},ed*.7); vec3 cr=mix(${'#ffe38c'},${'#fff3bd'},smoothstep(-.015,-.1,d)); return vec4(mix(c,cr,cut),mix(.8,1.5,cut)); }` }, { gloss: 0.34, shine: 34, rim: 0.35 }, [72, 14, 7]); }

  // ---- a golden finger ring with silver on the outside ----
  { const S = outline(0.3, R, 0.085, 0.085, 0.0), n = 10; S.hole = 0.075;
    add('ring', 'Royal ring', { ...S, deep: 0.04, wide: 0.022, shade: 'vec3(.85,.72,.5)', glsl: `
  float box2(vec2 g,vec2 b,float r){ vec2 d=abs(g)-b; return length(max(d,0.))+min(max(d.x,d.y),0.)-r; }
  float seg(vec2 g,vec2 a,vec2 b){ vec2 e=b-a; return length(g-a-e*clamp(dot(g-a,e)/dot(e,e),0.,1.)); }
  float um(float a,float b,float k){ float h=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }
  // silver: below 0 inside. A crown, a round jewel, a crown ... upright when the ring stands
  float deco(float a,float y){ float w=6.2832*${f(R)}/${n}.,t=a/6.2832*${n}.,Y=(fract(t)-.5)*w*(mod(floor(t),2.)<.5?1.:-1.); /* every other one the other way up: right from the front and from behind */ vec2 g=vec2(abs(y),Y); float d=box2(g-vec2(0.,-.07),vec2(.088,.011),.011);
    d=um(d,box2(g-vec2(0.,-.03),vec2(.062,.022),.02),.02); d=um(d,seg(g,vec2(0.,-.03),vec2(0.,.07))-.022,.026); d=um(d,seg(g,vec2(.05,-.03),vec2(.084,.052))-.02,.026); d=min(d,length(g-vec2(0.,.092))-.027); d=min(d,length(g-vec2(.09,.072))-.025);
    float o=w*.5-abs(Y); vec2 j=vec2(y,o); d=min(d,abs(length(j)-.04)-.0105); d=min(d,length(j)-.017); d=min(d,length(vec2(g.x-.082,o))-.017); return d; }
  float pearl(float a,float y){ float m=64.,w=6.2832*${f(R)}/m; return length(vec2((fract(a/6.2832*m)-.5)*w,abs(y)-.168))-.034; }
  vec2 H(vec3 p,int k,vec2 q,float a,float r){ if(k!=0) return vec2(0.); float y=p.x,bed=smoothstep(.212,.198,abs(y)),d=deco(a,y),e=pearl(a,y); float h=-.036*bed; h=max(h,-.036+.032*smoothstep(.004,-.009,d)); h=max(h,e<0.?-.036+.034*sqrt(1.-pow((e+.034)/.034,2.)):-1.); return vec2(h,0.); }
  vec4 C(vec3 p,int k,vec2 q,float a,float r,vec2 h,out float in2){ in2=0.; ` + GL`vec3 g=${'#ffd136'}; if(k!=0) return vec4(g,1.); float y=p.x; g=mix(g,${'#fff3b0'},smoothstep(.03,.0,abs(abs(y)-.25))*.8); float si=max(smoothstep(.004,-.003,deco(a,y)),smoothstep(.002,-.004,pearl(a,y))),bed=smoothstep(.212,.198,abs(y)); g=mix(g,${'#eda31c'},bed*.85); return vec4(mix(g,${'#f6f9ff'},si),1.-.25*bed*(1.-si)); }` }, { gloss: 0.84, shine: 110, rim: 0.7, metal: 0.62 }, [72, 14]); }

  // ---- the candy of a big swirl lollipop ----
  add('lolly', 'Swirl lollipop', { ...outline(0.27, R, 0.2, 0.2, 0, 2.2), deep: 0.045, wide: 0.03, shade: 'vec3(.86,.62,.72)', glsl: `
  float turnOf(vec3 p,int k,vec2 q,float a,float r){ float way=path(k,q,r); return 4.*(way/.62-a/6.2832); }
  vec2 H(vec3 p,int k,vec2 q,float a,float r){ float f=fract(turnOf(p,k,q,a,r))*2.-1.,c=smoothstep(0.,.07,k==0?1.:r); f*=f; return vec2(-.034*f*f*(.6+.4*f)*c,0.); }
  vec4 C(vec3 p,int k,vec2 q,float a,float r,vec2 h,out float in2){ in2=0.; float t=turnOf(p,k,q,a,r); int i=int(mod(floor(t),4.)); ` + GL`vec3 c=i==0?${'#ff3b4e'}:i==1?${'#ffd52e'}:i==2?${'#2fa4ff'}:${'#fff8ee'}; float f=fract(t)*2.-1.; c=mix(c,1.-(1.-c)*.55,smoothstep(.42,.12,abs(f+.25))*.45); c=mix(c,c*c*vec3(.8,.62,.72),smoothstep(.86,.98,abs(f))*.75); return vec4(c,1.); }` }, { gloss: 0.8, shine: 100, rim: 0.45 }, [72, 16]);

  // ---- a quarter, both sides sculpted after the real coin (tools/quarter.py makes js/skins-quarter.js, fetched when the wheel is put on) ----
  const art = (name) => { let im = null, ask = null; return { of: name + ' 2', get: () => im, start: () => ask || (ask = new Promise((ok) => { const go = () => { const i = new Image(); i.onload = () => { im = i; ok(); }; i.onerror = ok; i.src = MC.SKINPIC[name]; }; if (MC.SKINPIC?.[name]) return go(); const e = document.createElement('script'); e.src = 'js/skins-' + name + '.js'; e.onload = () => { e.remove(); MC.SKINPIC?.[name] ? go() : ok(); }; e.onerror = ok; document.head.append(e); })) }; };
  add('quarter', 'Quarter', { ...outline(0.19, R, 0.035), deep: 0.05, wide: 0.018, polish: 0.5, fv: 0.75, size: [1536, 1024], pic: art('quarter'), shade: 'vec3(.86,.88,.93)', glsl: `
  // the picture: fine detail of both faces above (0.8 of its height), the big soft shapes small below it
  float relief(vec2 q,int k){ vec2 g=q/1.8+.5; g=clamp(g,.002,.998); vec2 u=vec2((g.x+(k==1?0.:1.))*.5,.2+.8*g.y),b=vec2((g.x+(k==1?0.:1.))*.125,.2*g.y); float s=0.; for(int i=0;i<12;i++){ float t=float(i)*1.0472+(i>5?.52:0.); s+=textureLod(uInk,u+vec2(cos(t)/1536.,sin(t)/960.)*(i>5?1.7:.75),0.).r; } return textureLod(uInk,b,0.).r+(s/12.-.5)*.9; }
  vec2 H(vec3 p,int k,vec2 q,float a,float r){ if(k==0){ float mid=smoothstep(.168,.15,abs(p.x)); return vec2(-.014*mid*smoothstep(-.6,.7,-cos(a*110.)),0.); }
    float h=-.043+.043*smoothstep(.777,.79,r)+.004*(1.-r*r); if(r<.785) h+=.052*max(0.,relief(q,k)); return vec2(min(h,0.),0.); }
  vec4 C(vec3 p,int k,vec2 q,float a,float r,vec2 h,out float in2){ in2=0.; ` + GL`vec3 c=${'#e4eaf4'}; if(k==0){ c=mix(c,${'#d98a55'},smoothstep(.059,.047,abs(p.x))*.9); return vec4(c,.9); } return vec4(c,1.); }` }, { gloss: 0.84, shine: 110, rim: 0.6, metal: 0.25 }, [72, 8]);
})();
