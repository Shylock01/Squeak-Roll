// gfx.js: a tiny WebGL2 renderer plus geometry helpers. No dependencies.
// World axes: Y up, right-handed. Heading h: forward = (sin h, 0, -cos h), right = (cos h, 0, sin h).
// Models are built facing -Z with +X on their right; place them with M.ry(-h).
(function () {
  const MC = (globalThis.MC = globalThis.MC || {});

  // ---------- 4x4 matrices, column-major ----------
  const M = (MC.M = {
    id: () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
    mul2(a, b) {
      const o = new Float32Array(16);
      for (let c = 0; c < 4; c++)
        for (let r = 0; r < 4; r++)
          o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
      return o;
    },
    // M.mul(A, B, C) = A * B * C: C is applied to the point first
    mul(...m) { let o = m[0]; for (let i = 1; i < m.length; i++) o = M.mul2(o, m[i]); return o; },
    t: (x, y, z) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]),
    s: (x, y = x, z = x) => new Float32Array([x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1]),
    rx(a) { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); },
    ry(a) { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); },
    rz(a) { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); },
    pt(m, x, y, z) { return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]]; },
    dir(m, x, y, z) { return [m[0] * x + m[4] * y + m[8] * z, m[1] * x + m[5] * y + m[9] * z, m[2] * x + m[6] * y + m[10] * z]; },
    // inverse-transpose of the upper 3x3, for normals
    normal(m) {
      const a = m[0], b = m[1], c = m[2], d = m[4], e = m[5], f = m[6], g = m[8], h = m[9], i = m[10];
      const A = e * i - f * h, B = f * g - d * i, C = d * h - e * g;
      const det = a * A + b * B + c * C || 1e-9, q = 1 / det;
      return new Float32Array([A * q, B * q, C * q, (c * h - b * i) * q, (a * i - c * g) * q, (b * g - a * h) * q, (b * f - c * e) * q, (c * d - a * f) * q, (a * e - b * d) * q]);
    },
    persp(fov, asp, n, f) { const t = 1 / Math.tan(fov / 2), o = new Float32Array(16); o[0] = t / asp; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = (2 * f * n) / (n - f); return o; },
    ortho(w, h, n, f) { const o = M.id(); o[0] = 2 / w; o[5] = 2 / h; o[10] = -2 / (f - n); o[14] = -(f + n) / (f - n); return o; },
    look(eye, at, up = [0, 1, 0]) {
      const z = V.norm(V.sub(eye, at)), x = V.norm(V.cross(up, z)), y = V.cross(z, x);
      return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -V.dot(x, eye), -V.dot(y, eye), -V.dot(z, eye), 1]);
    },
  });
  const V = (MC.V = {
    add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
    sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    len: (a) => Math.hypot(a[0], a[1], a[2]),
    norm(a) { const l = V.len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  });
  // small maths helpers shared by every file
  MC.clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  MC.lerp = (a, b, t) => a + (b - a) * t;
  MC.smooth = (t) => { t = MC.clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  MC.damp = (a, b, rate, dt) => b + (a - b) * Math.exp(-rate * dt); // frame-rate independent easing
  MC.rng = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  // colour: '#rrggbb' or [r,g,b] in 0..1. A 4th array entry is glow (0..1): 1 ignores lighting.
  const cache = {};
  const col = (MC.col = (c) => {
    if (typeof c !== 'string') return c;
    return cache[c] || (cache[c] = [parseInt(c.slice(1, 3), 16) / 255, parseInt(c.slice(3, 5), 16) / 255, parseInt(c.slice(5, 7), 16) / 255, 0]);
  });
  MC.mix = (a, b, t) => { a = col(a); b = col(b); return [MC.lerp(a[0], b[0], t), MC.lerp(a[1], b[1], t), MC.lerp(a[2], b[2], t), (a[3] || 0) < 0 || (b[3] || 0) < 0 ? (t < 0.5 ? a[3] || b[3] || 0 : b[3] || a[3] || 0) : MC.lerp(a[3] || 0, b[3] || 0, t)]; };

  // ---------- geometry: { p:[xyz..], n:[xyz..], c:[rgbg..] } triangle soup ----------
  // Every `color` may be a colour or a function (x, y, z, nx, ny, nz) => colour, in the shape's own space.
  const mk = () => ({ p: [], n: [], c: [] });
  function vert(g, p, n, color) {
    g.p.push(p[0], p[1], p[2]); g.n.push(n[0], n[1], n[2]);
    const c = col(typeof color === 'function' ? color(p[0], p[1], p[2], n[0], n[1], n[2]) : color);
    g.c.push(c[0], c[1], c[2], c[3] || 0);
  }
  function grid(nu, nv, f, color) { // f(u, v) => [pos, normal]
    const g = mk(), rows = [];
    for (let j = 0; j <= nv; j++) { const r = []; for (let i = 0; i <= nu; i++) r.push(f(i / nu, j / nv)); rows.push(r); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = rows[j][i], b = rows[j][i + 1], c = rows[j + 1][i + 1], d = rows[j + 1][i];
      for (const q of [a, b, c, a, c, d]) vert(g, q[0], q[1], color);
    }
    return g;
  }
  const T = Math.PI * 2;
  const G = (MC.G = {
    empty: mk,
    vert,
    grid,
    tri(a, b, c, color) { const g = mk(), n = V.norm(V.cross(V.sub(b, a), V.sub(c, a))); for (const p of [a, b, c]) vert(g, p, n, color); return g; },
    // a b c d counter-clockwise seen from the lit side
    quad(a, b, c, d, color) { const g = mk(); let n = V.cross(V.sub(b, a), V.sub(c, a)); if (V.len(n) < 1e-9) n = V.cross(V.sub(c, a), V.sub(d, a)); n = V.norm(n); for (const p of [a, b, c, a, c, d]) vert(g, p, n, color); return g; },
    sphere: (r = 1, color = '#ffffff', seg = 20, rings = 14) => grid(seg, rings, (u, v) => { const a = u * T, b = v * Math.PI, s = Math.sin(b), n = [Math.cos(a) * s, Math.cos(b), -Math.sin(a) * s]; return [V.mul(n, r), n]; }, color),
    box(w, h, d, color) {
      const x = w / 2, y = h / 2, z = d / 2, q = G.quad;
      return G.merge(q([-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z], color), q([-x, -y, -z], [x, -y, -z], [x, -y, z], [-x, -y, z], color), q([-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z], color), q([x, -y, -z], [-x, -y, -z], [-x, y, -z], [x, y, -z], color), q([x, -y, z], [x, -y, -z], [x, y, -z], [x, y, z], color), q([-x, -y, -z], [-x, -y, z], [-x, y, z], [-x, y, -z], color));
    },
    // box with rounded edges of radius r
    rbox(w, h, d, r, color, seg = 6) {
      const hx = w / 2, hy = h / 2, hz = d / 2; r = Math.min(r, hx, hy, hz);
      const face = (o, U, W) => grid(seg, seg, (u, v) => {
        // spend the subdivisions on the rounded rim
        const e = (t, half) => { const k = t * 2 - 1, a = Math.abs(k); const m = half - r; return Math.sign(k) * (a > 0.5 ? m + (a - 0.5) * 2 * r : a * 2 * m); };
        const hu = Math.abs(U[0] * hx + U[1] * hy + U[2] * hz), hw = Math.abs(W[0] * hx + W[1] * hy + W[2] * hz), ho = Math.abs(o[0] * hx + o[1] * hy + o[2] * hz);
        const p = V.add(V.add(V.mul(U, e(u, hu)), V.mul(W, e(v, hw))), V.mul(o, ho));
        const q = [MC.clamp(p[0], r - hx, hx - r), MC.clamp(p[1], r - hy, hy - r), MC.clamp(p[2], r - hz, hz - r)];
        const n = V.norm(V.sub(p, q)); return [V.add(q, V.mul(n, r)), n];
      }, color);
      return G.merge(face([0, 1, 0], [1, 0, 0], [0, 0, -1]), face([0, -1, 0], [1, 0, 0], [0, 0, 1]), face([0, 0, 1], [1, 0, 0], [0, 1, 0]), face([0, 0, -1], [-1, 0, 0], [0, 1, 0]), face([1, 0, 0], [0, 0, -1], [0, 1, 0]), face([-1, 0, 0], [0, 0, 1], [0, 1, 0]));
    },
    // cylinder or cone along Y, centred on the origin
    cyl(rTop, rBot, h, color, seg = 24, caps = true) {
      const sl = (rBot - rTop) / h, k = 1 / Math.hypot(1, sl);
      const g = grid(seg, 1, (u, v) => { const a = u * T, r = MC.lerp(rTop, rBot, v), c = Math.cos(a), s = -Math.sin(a); return [[c * r, h / 2 - v * h, s * r], [c * k, sl * k, s * k]]; }, color);
      if (caps) { if (rTop > 0) G.into(g, G.xf(G.disc(rTop, color, seg), M.t(0, h / 2, 0))); if (rBot > 0) G.into(g, G.xf(G.disc(rBot, color, seg), M.mul(M.t(0, -h / 2, 0), M.rx(Math.PI)))); }
      return g;
    },
    disc(r, color, seg = 24) { const g = mk(); for (let i = 0; i < seg; i++) { const a = (i / seg) * T, b = ((i + 1) / seg) * T; vert(g, [0, 0, 0], [0, 1, 0], color); vert(g, [Math.cos(a) * r, 0, -Math.sin(a) * r], [0, 1, 0], color); vert(g, [Math.cos(b) * r, 0, -Math.sin(b) * r], [0, 1, 0], color); } return g; },
    // ring lying flat (axis Y); arc < 1 leaves it open
    torus: (R, r, color, seg = 32, tube = 12, arc = 1) => grid(seg, tube, (u, v) => { const a = u * T * arc, b = v * T, n = [Math.cos(a) * Math.cos(b), Math.sin(b), -Math.sin(a) * Math.cos(b)]; return [[Math.cos(a) * R + n[0] * r, n[1] * r, -Math.sin(a) * R + n[2] * r], n]; }, color),
    // capsule along Y; h is the length of the straight part
    capsule: (r, h, color, seg = 16, rings = 12) => grid(seg, rings, (u, v) => { const a = u * T, b = v * Math.PI, s = Math.sin(b), n = [Math.cos(a) * s, Math.cos(b), -Math.sin(a) * s]; return [[n[0] * r, n[1] * r + (v < 0.5 ? h / 2 : -h / 2), n[2] * r], n]; }, color),
    // spin a profile [[radius, y], ...] listed from top to bottom around Y
    lathe(pts, color, seg = 28) {
      const nr = pts.map((_, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dr = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dr, dy) || 1; return [-dy / l, dr / l]; });
      return grid(seg, pts.length - 1, (u, v) => { const i = Math.round(v * (pts.length - 1)), a = u * T, c = Math.cos(a), s = -Math.sin(a); return [[c * pts[i][0], pts[i][1], s * pts[i][0]], [c * nr[i][0], nr[i][1], s * nr[i][0]]]; }, color);
    },
    // round tube through points; radius is a number or t => number
    tube(pts, radius, color, seg = 10) {
      const rad = typeof radius === 'function' ? radius : () => radius, N = pts.length - 1; let up = [0, 1, 0];
      const fr = pts.map((p, i) => { const d = V.norm(V.sub(pts[Math.min(N, i + 1)], pts[Math.max(0, i - 1)])); if (Math.abs(V.dot(d, up)) > 0.95) up = [1, 0, 0]; const x = V.norm(V.cross(d, up)), y = V.cross(x, d); up = y; return [p, x, y]; });
      return grid(seg, N, (u, v) => { const i = Math.round(v * N), [p, x, y] = fr[i], a = u * T, n = V.add(V.mul(x, Math.cos(a)), V.mul(y, Math.sin(a))); return [V.add(p, V.mul(n, rad(i / N))), n]; }, color);
    },
    // extrude a 2D outline [[x,y]..] (counter-clockwise, star-shaped about its centre) along Z, centred
    extrude(shape, depth, color, side = color) {
      const g = mk(), z = depth / 2, n = shape.length, cx = shape.reduce((a, p) => a + p[0], 0) / n, cy = shape.reduce((a, p) => a + p[1], 0) / n;
      for (let i = 0; i < n; i++) { const a = shape[i], b = shape[(i + 1) % n]; G.into(g, G.tri([cx, cy, z], [a[0], a[1], z], [b[0], b[1], z], color)); G.into(g, G.tri([cx, cy, -z], [b[0], b[1], -z], [a[0], a[1], -z], color)); G.into(g, G.quad([a[0], a[1], -z], [b[0], b[1], -z], [b[0], b[1], z], [a[0], a[1], z], side)); }
      return g;
    },
    star: (R = 1, r = 0.5, n = 5) => Array.from({ length: n * 2 }, (_, i) => { const a = Math.PI / 2 + (i / (n * 2)) * T, q = i % 2 ? r : R; return [Math.cos(a) * q, Math.sin(a) * q]; }),
    into(g, h) { for (const k of ['p', 'n', 'c']) { const a = g[k], b = h[k]; for (let i = 0; i < b.length; i++) a.push(b[i]); } return g; },
    merge(...gs) { const g = mk(); for (const h of gs.flat()) G.into(g, h); return g; },
    // transformed copy
    xf(g, m) {
      const o = { p: new Array(g.p.length), n: new Array(g.n.length), c: g.c.slice() }, q = M.normal(m);
      for (let i = 0; i < g.p.length; i += 3) {
        const x = g.p[i], y = g.p[i + 1], z = g.p[i + 2], a = g.n[i], b = g.n[i + 1], c = g.n[i + 2];
        o.p[i] = m[0] * x + m[4] * y + m[8] * z + m[12]; o.p[i + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]; o.p[i + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
        const nx = q[0] * a + q[3] * b + q[6] * c, ny = q[1] * a + q[4] * b + q[7] * c, nz = q[2] * a + q[5] * b + q[8] * c, l = Math.hypot(nx, ny, nz) || 1;
        o.n[i] = nx / l; o.n[i + 1] = ny / l; o.n[i + 2] = nz / l;
      }
      return o;
    },
  });

  // ---------- shaders ----------
  // Light is added up in linear colour; the last pass turns it into screen colour. #define QL: 0 quick, 1 good, 2 best.
  const VS = `#version 300 es
  layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; layout(location=3) in vec2 aU;
  uniform mat4 uVP,uM,uS; uniform mat3 uN; uniform vec4 uFur; uniform int uDef;
  out vec3 vP,vN,vL,vM; out vec4 vC,vS; out vec2 vU; flat out int vI;
  void main(){ float a=floor(aC.a*255.+.5); int id=a<127.5?int(a):0; float gl=a<127.5?0.:(a-128.)/127.; if(id==0&&gl<.01) id=uDef; vI=id; vC=vec4(aC.rgb,gl);
    vec4 w=uM*vec4(aP,1.); vN=uN*aN; vec3 n=normalize(vN+1e-6); w.xyz+=(n-vec3(0.,.35*uFur.x,0.))*uFur.y*uFur.x; vP=w.xyz; vL=aP; vM=aN; vU=aU; vS=uS*vec4(w.xyz+n*.05,1.); gl_Position=uVP*w; }`;
  const FS = `#version 300 es
  #define QL @Q@
  precision highp float; precision highp int; precision highp sampler2DShadow; precision highp sampler2DArray;
  in vec3 vP,vN,vL,vM; in vec4 vC,vS; in vec2 vU; flat in int vI; out vec4 o;
  uniform vec3 uEye,uSun,uSunC,uAS,uAG,uFog,uRT,uRB; uniform vec2 uFogR; uniform vec4 uMat,uFlash,uFur; uniform float uAlpha,uSh,uTime,uGobo,uMetal;
  uniform sampler2DShadow uShadow; uniform sampler2D uTex; uniform sampler2DArray uMT; uniform float uHasTex;
  uniform vec4 uMA[40],uMB[40],uMC[40]; const int NL=QL>0?6:3; uniform vec4 uLP[6],uLC[6];
  float shade(){ if(uSh<.5) return 1.; vec3 p=vS.xyz*.5+.5; vec2 e=abs(p.xy-.5); float m=max(e.x,e.y); if(m>.495||p.z>1.) return 1.; float s=0.;
  #if QL>0
    const float t=1.35/2048.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++) s+=texture(uShadow,vec3(p.xy+vec2(x,y)*t,p.z))*(x==0&&y==0?.2:(x==0||y==0)?.12:.08);
  #else
    const float t=1./2048.; s+=texture(uShadow,vec3(p.xy+vec2(-.7,-.7)*t,p.z)); s+=texture(uShadow,vec3(p.xy+vec2(.7,-.7)*t,p.z)); s+=texture(uShadow,vec3(p.xy+vec2(-.7,.7)*t,p.z)); s+=texture(uShadow,vec3(p.xy+vec2(.7,.7)*t,p.z)); s*=.25;
  #endif
    return mix(s,1.,smoothstep(.40,.495,m)); }
  // a texture laid on from the three sides; g is how it tips the surface
  vec4 lay(float la,vec3 q,vec3 dx,vec3 dy,vec3 n,float r,out vec3 g){ vec3 w=abs(n);
  #if QL>0
    w=w*w; w=w*w; w/=w.x+w.y+w.z; w=max(w-.04,0.); w/=w.x+w.y+w.z;
  #else
    w=w.x>w.y&&w.x>w.z?vec3(1,0,0):w.y>w.z?vec3(0,1,0):vec3(0,0,1);
  #endif
    vec4 s=vec4(0.); g=vec3(0.);
    if(w.x>0.){ vec4 t=r>.5?textureGrad(uMT,vec3(q.yz,la),dx.yz,dy.yz):textureGrad(uMT,vec3(q.zy,la),dx.zy,dy.zy); vec2 b=t.xy*2.-1.; s+=t*w.x; g+=w.x*(r>.5?vec3(0.,b.x,b.y):vec3(0.,b.y,b.x)); }
    if(w.y>0.){ vec4 t=r>.5?textureGrad(uMT,vec3(q.xz,la),dx.xz,dy.xz):textureGrad(uMT,vec3(q.zx,la),dx.zx,dy.zx); vec2 b=t.xy*2.-1.; s+=t*w.y; g+=w.y*(r>.5?vec3(b.x,0.,b.y):vec3(b.y,0.,b.x)); }
    if(w.z>0.){ vec4 t=r>.5?textureGrad(uMT,vec3(q.yx,la),dx.yx,dy.yx):textureGrad(uMT,vec3(q.xy,la),dx.xy,dy.xy); vec2 b=t.xy*2.-1.; s+=t*w.z; g+=w.z*(r>.5?vec3(b.y,b.x,0.):vec3(b.x,b.y,0.)); }
    return s; }
  uniform mat3 uN;
  vec3 lin(vec3 c){ return c*(c*(c*.305306011+.682171111)+.012522878); }
  float ggx(float nh,float a){ float a2=a*a,d=nh*nh*(a2-1.)+1.; return a2/(3.1416*d*d+1e-5); }
  void main(){ vec4 b=vC; float a=uAlpha; int id=vI; if(uFur.x>0.&&id!=int(uFur.z)) discard; if(uHasTex>.5){ vec4 t=texture(uTex,vU); if(t.a<.02) discard; b.rgb=t.rgb; b.a=.4; a*=t.a; id=0; }
    vec3 n=normalize(vN+vec3(0.,1e-6,0.)),v=uEye-vP; float dist=length(v); v/=dist;
    float ro=clamp(.82-uMat.x*.95,.16,.85),me=uMetal,sh=0.,own=0.,cav=1.; vec3 alb=lin(b.rgb);
    if(id>0){ vec4 A=uMA[id],B=uMB[id]; vec3 q=vL*A.y,dx=dFdx(q),dy=dFdy(q),g; vec4 t=lay(A.x,q,dx,dy,vM,uMC[id].x,g);
      if(uFur.x>0.&&t.a<uFur.x+.04) discard;
      ro=clamp(A.w+(t.a-.5)*.5*(1.-uFur.w),.09,1.); me=max(me,B.x); sh=B.y; own=B.w; float mo=(t.b-.5)*2.*B.z; alb*=max(0.,1.+mo*1.25); cav=clamp(1.+mo*.7,.45,1.1);
  #if QL>1
      if(dist<16.&&uFur.x<=0.){ vec3 g2; vec4 t2=lay(A.x,q*4.3+.37,dx*4.3,dy*4.3,vM,uMC[id].x,g2); float k=.45*smoothstep(16.,5.,dist); g+=g2*k; alb*=1.+(t2.b-.5)*B.z*k*1.1; }
  #endif
      n=normalize(n*1.0001+uN*g*A.z*(uFur.x>0.?.35:1.)); if(uFur.w>.5) alb*=uFur.y<.02?mix(.94,1.06,uFur.x):mix(.72,1.22,uFur.x); }
    float mi=id>0?uMC[id].y:0.; if(mi>.5){ n=normalize(vN); ro=.1; } // like a mirror: no grain at all
    float nv=clamp(dot(n,v),.001,1.),d=dot(n,uSun),sd=mix(shade(),1.,uMat.w),l=clamp((d+.16)/1.16,0.,1.)*mix(1.,smoothstep(-.1,.25,dot(normalize(vN),uSun)),.7)*sd;
  #if QL>0
    if(uGobo>0.){ vec2 q=(vP.xz-uSun.xz/max(uSun.y,.2)*vP.y)*.0105; float s=textureLod(uMT,vec3(q+vec2(sin(uTime*.31)*.012+uTime*.0015,sin(uTime*.23)*.014),15.),1.).b*.6+textureLod(uMT,vec3(q*.63+vec2(sin(uTime*.47)*.02,uTime*.002),15.),1.).b*.4; l*=mix(1.,smoothstep(.12,.62,s)*1.18,uGobo); }
  #endif
    vec3 F0=mix(vec3(.04),alb,me),dif=alb*(1.-me); float hemi=n.y*.5+.5; vec3 amb=mix(uAG,uAS,hemi);
    vec3 c=dif*(amb*cav+uSunC*l),h=normalize(v+uSun); float al=max(ro*ro,.012); { vec3 nx=dFdx(n),ny=dFdy(n); al=sqrt(min(1.,al*al+min((dot(nx,nx)+dot(ny,ny))*.55,.3))); ro=max(ro,sqrt(al)*.9); }
    { float nh=clamp(dot(n,h),0.,1.); c+=uSunC*l*min(ggx(nh,al)*.25/max(.15,mix(nv,1.,.35)),14.)*(F0+(1.-F0)*pow(1.-clamp(dot(v,h),0.,1.),5.)); }
    // the room mirrored in the surface: a soft sky, a dim floor and the bright window
    { vec3 r=reflect(-v,n); float w=mix(.12,1.1,ro); vec3 e=mix(uRB,uRT,smoothstep(-w,w,r.y+.05)); float k=clamp(dot(r,uSun),0.,1.); e+=uSunC*(pow(k,mix(90.,3.,sqrt(ro)))*mix(1.5,.25,ro))*mix(.35,1.,sd); vec2 ab=vec2(-1.04,1.04)*(min((1.-ro)*(1.-ro),exp2(-9.28*nv))*(1.-ro)+(.0425-.0275*ro))+vec2(-.572*ro+1.04,.022*ro-.04)*vec2(1.,1.); float fr=pow(1.-nv,5.); vec3 F=F0+(max(vec3(1.-ro),F0)-F0)*fr; c+=e*F*mix(1.,1.9,me)*mix(.95,.3,smoothstep(.15,.75,ro))*cav*mix(.75,1.,sd);
      if(mi>.5&&r.y>.02){ vec2 p=r.xz/(r.y+.22), f=abs(fract(p*.42+vec2(.3,.12))-.5); float b=(1.-smoothstep(.17,.215,f.x))*(1.-smoothstep(.27,.315,f.y))*smoothstep(.012,.03,f.y)*smoothstep(.01,.024,f.x)*(1.-smoothstep(1.6,3.4,length(p))); c+=vec3(1.,.98,.95)*b*mix(.36,.95,fr)*mix(.6,1.,sd); } } // shiny plastic mirrors soft window panes
    for(int i=0;i<NL;i++){ vec4 P=uLP[i]; if(P.w<=0.) continue; vec3 L=P.xyz-vP; float d2=dot(L,L),x=d2/(P.w*P.w); if(x>=1.) continue; float at=(1.-x)*(1.-x)/(1.+d2*12./(P.w*P.w)); L*=inversesqrt(d2+1e-4); float nl=clamp((dot(n,L)+.25)/1.25,0.,1.); vec3 H=normalize(v+L); c+=uLC[i].rgb*at*nl*(dif+min(ggx(clamp(dot(n,H),0.,1.),max(al,.03))*.2,6.)*F0); }
    float rim=pow(1.-nv,3.)*(.4+.6*l); c+=amb*alb*rim*sh*2.4+uAS*rim*uMat.z*(id>0?.06:.16);
    vec3 base=lin(b.rgb); float gw=max(b.a,own); c=mix(c,(b.a>=own?base:alb),gw)+base*max(b.a-.6,0.)*1.1; c=mix(c,uFlash.rgb,uFlash.a);
    float f=smoothstep(uFogR.x,uFogR.y,dist); c=mix(c,uFog,f*(1.-.35*b.a));
  #if QL==0
    c=c/(1.+max(max(max(c.r,c.g),c.b)-.8,0.)*.8); c=pow(max(c,0.),vec3(1./2.2));
  #endif
    if(any(isnan(c))||any(isinf(c))) c=lin(vC.rgb)*.6; o=vec4(min(c,vec3(60.))*a,a); }`;
  const DVS = `#version 300 es
  layout(location=0) in vec3 aP; uniform mat4 uVP,uM; void main(){ gl_Position=uVP*uM*vec4(aP,1.); }`;
  const DFS = `#version 300 es
  precision mediump float; void main(){}`;
  const SVS = `#version 300 es
  out vec2 v; void main(){ v=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.; gl_Position=vec4(v,.99999,1.); }`;
  const SFS = `#version 300 es
  precision highp float; in vec2 v; out vec4 o; uniform vec3 uR,uU,uF,uT,uMd,uB,uSun,uSunC; uniform vec2 uTan; uniform float uLin;
  void main(){ vec3 d=normalize(uF+uR*v.x*uTan.x+uU*v.y*uTan.y); float y=d.y;
    vec3 c=y>0.?mix(uMd,uT,pow(clamp(y*1.5,0.,1.),.7)):mix(uMd,uB,pow(clamp(-y*1.8,0.,1.),.75));
    float s=max(dot(d,uSun),0.); c+=uSunC*(.22*pow(s,10.)+.35*pow(s,120.)); c=mix(c,vec3(1.,1.,.94)*(1.+uLin*.8),smoothstep(.9975,.9985,s)); if(uLin>.5) c=pow(max(c,0.),vec3(2.2)); o=vec4(c,1.); }`;
  const PVS = `#version 300 es
  layout(location=0) in vec4 aP; layout(location=1) in vec4 aC; layout(location=2) in vec4 aQ; uniform mat4 uVP; uniform vec3 uR,uU; out vec4 vC; out vec2 vQ; flat out float vK;
  void main(){ float c=cos(aQ.w),s=sin(aQ.w); vec2 q=mat2(c,s,-s,c)*aQ.xy; vQ=aQ.xy; vK=aQ.z; vC=aC; vec3 w=aP.xyz+(uR*q.x+uU*q.y)*aP.w; gl_Position=uVP*vec4(w,1.);
    if(aQ.z<.5&&aP.w>.6){ vec4 n=uVP*vec4(w+cross(uR,uU)*aP.w*.95,1.); if(n.w>1.) gl_Position.z=n.z/n.w*gl_Position.w; } }`; // a halo hangs in front of what is around its lamp, so nothing slices it
  const PFS = `#version 300 es
  precision highp float; in vec4 vC; in vec2 vQ; flat in float vK; out vec4 o; uniform float uLin;
  void main(){ float r=length(vQ),a; if(vK<.5) a=smoothstep(1.,.0,r); else if(vK<1.5){ float t=atan(vQ.x,vQ.y),k=.62+.36*cos(t*5.); a=smoothstep(k+.05,k-.05,r); } else if(vK<2.5) a=smoothstep(.12,.06,abs(r-.84)); else if(vK<3.5) a=smoothstep(1.,.9,r); else a=max(abs(vQ.x)*1.7,abs(vQ.y))<.95?1.:0.;
    if(a<.01) discard; a*=vC.a; vec3 c=uLin>.5?pow(vC.rgb,vec3(2.2))*(vK<.5?1.5:1.15):vC.rgb; o=vec4(c*a,a); }`;
  // ---- the picture after the scene is drawn ----
  const QVS = `#version 300 es
  out vec2 v; void main(){ v=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(v*2.-1.,0.,1.); }`;
  // corners and touching things get darker (from the depth picture, at half size)
  const AOFS = `#version 300 es
  precision highp float; in vec2 v; out vec4 o; uniform highp sampler2D uD; uniform vec2 uTan,uNF,uPx;
  float z(vec2 p){ float d=textureLod(uD,p,0.).r*2.-1.; return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-d*(uNF.y-uNF.x)); }
  vec3 P(vec2 p){ float k=z(p); return vec3((p*2.-1.)*uTan*k,k); }
  void main(){ vec3 p=P(v); if(p.z>uNF.y*.6){ o=vec4(1.,1.,0.,1.); return; }
    vec3 r=P(v+vec2(uPx.x,0.)),l=P(v-vec2(uPx.x,0.)),u=P(v+vec2(0.,uPx.y)),d=P(v-vec2(0.,uPx.y)); vec3 dx=abs(r.z-p.z)<abs(l.z-p.z)?r-p:p-l,dy=abs(u.z-p.z)<abs(d.z-p.z)?u-p:p-d,n=normalize(cross(dy,dx)); if(n.z>0.) n=-n;
    float R=.35+.085*p.z,sr=R/(p.z*uTan.y*2.),j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832,s=0.; 
    for(int i=0;i<9;i++){ float k=(float(i)+.6)/9.,t=j+float(i)*2.4; vec2 q=v+vec2(cos(t)*uTan.y/uTan.x,sin(t))*sr*k; vec3 e=P(q)-p; float dd=dot(e,e),w=max(0.,1.-dd/(R*R*1.6)); s+=w*max(0.,dot(e,n)-.012*p.z)/(sqrt(dd)+.02*p.z); }
    o=vec4(mix(clamp(1.-s/9.*2.6,0.,1.),1.,smoothstep(70.,190.,p.z)),1.,p.z/uNF.y,1.); }`;
  const BLFS = `#version 300 es
  precision highp float; in vec2 v; out vec4 o; uniform sampler2D uA; uniform vec2 uPx;
  void main(){ vec4 c=texture(uA,v); float s=c.r*1.5,w=1.5; for(int y=-1;y<=2;y++)for(int x=-1;x<=2;x++){ vec4 t=texture(uA,v+(vec2(x,y)-.5)*uPx); float k=1./(1.+abs(t.b-c.b)*1800./(1.+c.b*60.)); s+=t.r*k; w+=k; } o=vec4(s/w,0.,c.b,1.); }`;
  const DNFS = `#version 300 es
  precision highp float; in vec2 v; out vec4 o; uniform sampler2D uA; uniform vec2 uPx; uniform float uFirst;
  void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec3 t=texture(uA,v+(vec2(i&1,i>>1)*2.-1.)*uPx).rgb; if(uFirst>.5){ if(any(isnan(t))||any(isinf(t))) t=vec3(0.); float m=max(max(t.r,t.g),t.b); t=min(t,vec3(12.))*smoothstep(1.15,2.4,m); t/=1.+m*.15; } c+=t; } o=vec4(c*.25,1.); }`;
  const UPFS = `#version 300 es
  precision highp float; in vec2 v; out vec4 o; uniform sampler2D uA; uniform vec2 uPx;
  void main(){ vec3 c=texture(uA,v).rgb*4.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ if(x==0&&y==0) continue; c+=texture(uA,v+vec2(x,y)*uPx).rgb*((x==0||y==0)?2.:1.); } o=vec4(c/16.,1.); }`;
  const CFS = `#version 300 es
  precision highp float; in vec2 v; out vec4 o; uniform sampler2D uA,uB,uO; uniform float uHasO;
  void main(){ vec3 c=max(texture(uA,v).rgb,0.); if(uHasO>.5){ float a=texture(uO,v).r; float m=max(max(c.r,c.g),c.b); c*=mix(pow(vec3(a),vec3(.85,1.,1.05)),vec3(1.),smoothstep(1.1,2.2,m)); } c+=texture(uB,v).rgb*.2;
    float m=max(max(c.r,c.g),c.b); if(m>.72){ float k=.72+.28*(1.-exp(-(m-.72)/.42)); c=mix(c*k/m,vec3(k),smoothstep(1.2,6.,m)*.6); }
    c=pow(c,vec3(1./2.2)); float g=dot(c,vec3(.3,.55,.15)); c=mix(vec3(g),c,1.14); c=mix(c,c*c*(3.-2.*c),.34); vec2 q=v-.5; c*=1.-dot(q,q)*.3;
    c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.; o=vec4(c,1.); }`;

  // material number or glow, squeezed into one byte: 1..127 material, 128..255 glow
  const enc4 = (v) => (v < 0 ? Math.min(127, Math.round(-v)) : 128 + Math.round(Math.min(1, v) * 127)); MC.enc4 = enc4;
  const toLin = (c) => c.map((x) => Math.pow(Math.max(0, x), 2.2));
  MC.quality = MC.quality ?? 2;

  class Renderer {
    constructor(canvas, small) {
      const gl = (this.gl = canvas.getContext('webgl2', { antialias: MC.quality === 0, alpha: false, powerPreference: 'high-performance' }));
      if (!gl) throw new Error('webgl2-unavailable');
      this.canvas = canvas; this.scale = 1; this.maxDpr = 2; this.queue = []; this.sprites = []; this.glows = []; this.fade = 1; this.ease = new Map();
      this.prog = (v, f) => {
        const p = gl.createProgram();
        for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
        gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
        const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const k = gl.getActiveUniform(p, i).name; u[k.replace('[0]', '')] = gl.getUniformLocation(p, k); }
        return { p, u };
      };
      const prog = this.prog; this.mains = {}; this.depth = prog(DVS, DFS); this.sky = prog(SVS, SFS); this.part = prog(PVS, PFS); this.emptyVao = gl.createVertexArray();
      this.hdr = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('OES_texture_float_linear');
      this.setQuality(MC.quality);
      this.mats = MC.paintMaterials ? MC.paintMaterials(gl, prog, this.q > 0 && !small ? 512 : 256) : null;
      // shadow map
      this.SH = 2048; this.shTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.shTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, this.SH, this.SH, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      this.shFbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.shFbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shTex, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
      this.shadows = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      this.white = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.white); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
      // sprites
      this.pVao = gl.createVertexArray(); this.pBuf = gl.createBuffer(); gl.bindVertexArray(this.pVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.pBuf);
      for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16); }
      gl.bindVertexArray(null); this.t0 = performance.now(); this.resize();
    }
    // 0 quick: straight to the screen; 1 good: glow; 2 best: darker corners, fine detail, fur
    setQuality(q) {
      if (!this.hdr) q = 0; this.q = q;
      if (!this.mains[q]) { const m = (this.mains[q] = this.prog(VS, FS.replace('@Q@', q))), gl = this.gl, D = MC.MATDATA; gl.useProgram(m.p); if (D) { gl.uniform4fv(m.u.uMA, D.A.subarray(0, 160)); gl.uniform4fv(m.u.uMB, D.B.subarray(0, 160)); gl.uniform4fv(m.u.uMC, D.C.subarray(0, 160)); } }
      this.main = this.mains[q]; if (q > 0 && !this.post) { const p = this.prog; this.post = { ao: p(QVS, AOFS), bl: p(QVS, BLFS), dn: p(QVS, DNFS), up: p(QVS, UPFS), co: p(QVS, CFS) }; }
      if (q === 0) this.drop();
    }
    drop() { const gl = this.gl, T = this.tg; if (!T) return; for (const f of T.fbos) gl.deleteFramebuffer(f); for (const t of T.texs) gl.deleteTexture(t); for (const r of T.rbs) gl.deleteRenderbuffer(r); this.tg = null; }
    targets(w, h) {
      const gl = this.gl; if (this.tg && this.tg.w === w && this.tg.h === h) return this.tg; this.drop(); const T = (this.tg = { w, h, fbos: [], texs: [], rbs: [], bloom: [] });
      const tex = (w, h, i, f, t, lin) => { const x = gl.createTexture(); T.texs.push(x); gl.bindTexture(gl.TEXTURE_2D, x); gl.texImage2D(gl.TEXTURE_2D, 0, i, w, h, 0, f, t, null); const m = lin ? gl.LINEAR : gl.NEAREST; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, m); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, m); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return x; };
      const fbo = (...at) => { const f = gl.createFramebuffer(); T.fbos.push(f); gl.bindFramebuffer(gl.FRAMEBUFFER, f); for (const [a, x, rb] of at) rb ? gl.framebufferRenderbuffer(gl.FRAMEBUFFER, a, gl.RENDERBUFFER, x) : gl.framebufferTexture2D(gl.FRAMEBUFFER, a, gl.TEXTURE_2D, x, 0); return f; };
      const CA = gl.COLOR_ATTACHMENT0, DA = gl.DEPTH_ATTACHMENT, col = (w, h) => tex(w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, true); gl.activeTexture(gl.TEXTURE1);
      const n = Math.min(4, Math.max(0, ...(gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES) || [0]))), rb = (f) => { const r = gl.createRenderbuffer(); T.rbs.push(r); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, f, w, h); return r; };
      T.color = col(w, h); T.depth = tex(w, h, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, false); T.flat = fbo([CA, T.color], [DA, T.depth]); T.ms = n > 1 ? fbo([CA, rb(gl.RGBA16F), 1], [DA, rb(gl.DEPTH_COMPONENT24), 1]) : null;
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); this.hdr = false; this.setQuality(0); return null; }
      const hw = Math.max(1, w >> 1), hh = Math.max(1, h >> 1); T.ao = [0, 1].map(() => { const t = tex(hw, hh, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, true); return { t, f: fbo([CA, t]), w: hw, h: hh }; });
      for (let i = 0, x = hw, y = hh; i < 5 && x > 8 && y > 8; i++) { const t = col(x, y); T.bloom.push({ t, f: fbo([CA, t]), w: x, h: y }); x >>= 1; y >>= 1; } gl.bindFramebuffer(gl.FRAMEBUFFER, null); return T;
    }
    resize() {
      const c = this.canvas, d = Math.min(globalThis.devicePixelRatio || 1, this.maxDpr) * this.scale, w = Math.max(1, Math.round(c.clientWidth * d)), h = Math.max(1, Math.round(c.clientHeight * d));
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    }
    // upload a geometry; keep the handle and pass it to draw(). raw: leave the shape as it is
    mesh(g, uv, tex, raw) {
      if (!uv && !raw && this.q > 0 && MC.refine) g = MC.refine(g, typeof raw === 'number' ? raw : undefined);
      const gl = this.gl, n = g.p.length / 3, vao = gl.createVertexArray(), bufs = []; gl.bindVertexArray(vao);
      const put = (loc, data, size, type, norm) => { const b = gl.createBuffer(); bufs.push(b); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, type, norm, 0, 0); };
      put(0, new Float32Array(g.p), 3, gl.FLOAT, false); put(1, new Float32Array(g.n), 3, gl.FLOAT, false);
      const c = new Uint8Array(g.c.length); for (let i = 0; i < c.length; i++) c[i] = i % 4 === 3 ? enc4(g.c[i]) : Math.max(0, Math.min(255, Math.round(g.c[i] * 255))); put(2, c, 4, gl.UNSIGNED_BYTE, true);
      if (uv) put(3, new Float32Array(uv), 2, gl.FLOAT, false);
      gl.bindVertexArray(null);
      let a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (let i = 0; i < g.p.length; i += 3) for (let k = 0; k < 3; k++) { const q = g.p[i + k]; if (q < a[k]) a[k] = q; if (q > b[k]) b[k] = q; }
      const ctr = V.mul(V.add(a, b), 0.5); return { vao, n, bufs, tex: tex || null, ctr, rad: V.len(V.sub(b, ctr)) };
    }
    free(m) { const gl = this.gl; gl.deleteVertexArray(m.vao); m.bufs.forEach((b) => gl.deleteBuffer(b)); if (m.tex) gl.deleteTexture(m.tex); }
    // a flat picture w x h world units in the XY plane, readable from +Z, made from a 2D canvas (transparent pixels allowed)
    sign(cv, w, h) {
      const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const x = w / 2, y = h / 2;
      return this.mesh(G.quad([-x, -y, 0], [x, -y, 0], [x, y, 0], [-x, y, 0], '#ffffff'), [0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], t);
    }
    // cam: { eye, at, up?, fov (vertical, radians), near?, far?, focus (point the shadow map centres on) }
    begin(cam, env) {
      this.cam = cam; this.env = env; this.queue.length = 0; this.sprites.length = 0; this.glows.length = 0; this.fade = 1; this.resize();
      const asp = this.canvas.width / this.canvas.height; this.view = M.look(cam.eye, cam.at, cam.up); this.proj = M.persp(cam.fov, asp, cam.near || 0.2, cam.far || 420); this.vp = M.mul2(this.proj, this.view);
      const t = Math.tan(cam.fov / 2); this.tan = [t * asp, t]; const v = this.view; this.right = [v[0], v[4], v[8]]; this.up = [v[1], v[5], v[9]]; this.fwd = [-v[2], -v[6], -v[10]];
    }
    // opts: flash 0..1 (towards white), flashColor, alpha, gloss (0..1), shine (exponent), rim (0..1), cast, noShadow, mat (material number for parts without one), metal 0..1, fur: { mat, len, n }
    // this.fade (0..1) applies to everything drawn until it is set back to 1: things far away melt in instead of popping up
    draw(mesh, m, opts) { if (this.fade > 0.01) this.queue.push([mesh, this.pre ? M.mul(this.pre, m || ID) : m || ID, opts || NONE, this.fade]); }
    // a lamp for this frame: reaches `range`; only the six that matter most near the middle of the picture are lit
    light(x, y, z, range, color, power = 1, flicker = 1) { this.glows.push([x, y, z, range, col(color), power, flicker]); } // flicker only changes the brightness, never which lamps are chosen
    // shape: 0 soft dot, 1 star, 2 ring, 3 solid circle, 4 confetti slip
    sprite(x, y, z, size, color, alpha = 1, shape = 0, rot = 0) { this.sprites.push([x, y, z, size, col(color), alpha * this.fade, shape, rot]); }
    // world point -> CSS pixels
    project(x, y, z) { const m = this.vp, w = m[3] * x + m[7] * y + m[11] * z + m[15], c = this.canvas; return { x: ((m[0] * x + m[4] * y + m[8] * z + m[12]) / w * 0.5 + 0.5) * c.clientWidth, y: (0.5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w * 0.5) * c.clientHeight, vis: w > 0 }; }
    end() {
      const gl = this.gl, e = this.env, cam = this.cam, sun = V.norm(e.sun), W = this.canvas.width, Hh = this.canvas.height, T = this.q > 0 ? this.targets(W, Hh) : null, low = !T;
      const cull = (vp, [mesh, m]) => { const c = M.pt(m, ...mesh.ctr), s = Math.max(Math.hypot(m[0], m[1], m[2]), Math.hypot(m[4], m[5], m[6]), Math.hypot(m[8], m[9], m[10])), r = mesh.rad * s; const w = vp[3] * c[0] + vp[7] * c[1] + vp[11] * c[2] + vp[15]; for (let k = 0; k < 2; k++) { const l = [vp[k], vp[4 + k], vp[8 + k]], q = l[0] * c[0] + l[1] * c[1] + l[2] * c[2] + vp[12 + k]; for (const sg of [1, -1]) { const nx = vp[3] + sg * l[0], ny = vp[7] + sg * l[1], nz = vp[11] + sg * l[2]; if (w + sg * q < -r * Math.hypot(nx, ny, nz)) return true; } } return false; };
      let S = ID; const useSh = this.shadows && cam.focus;
      if (useSh) {
        const ext = cam.shadowSize || 40, f = cam.focus, tx = ext / this.SH; let sv = M.look(V.add(f, V.mul(sun, 60)), f, Math.abs(sun[1]) > 0.98 ? [0, 0, 1] : [0, 1, 0]);
        const o = [sv[12], sv[13]]; const rot = sv.slice(); rot[12] = rot[13] = 0; const pf = M.pt(rot, 0, 0, 0); sv[12] = Math.round((o[0] - pf[0]) / tx) * tx; sv[13] = Math.round((o[1] - pf[1]) / tx) * tx; // snap to texels: no shimmering
        S = M.mul2(M.ortho(ext, ext, 1, 130), sv);
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.shFbo); gl.viewport(0, 0, this.SH, this.SH); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.7, 2.5);
        gl.useProgram(this.depth.p); gl.uniformMatrix4fv(this.depth.u.uVP, false, S);
        for (const q of this.queue) { if (q[2].cast === false || (q[2].alpha ?? 1) < 0.6 || cull(S, q)) continue; gl.uniformMatrix4fv(this.depth.u.uM, false, q[1]); gl.bindVertexArray(q[0].vao); gl.drawArrays(gl.TRIANGLES, 0, q[0].n); }
        gl.disable(gl.POLYGON_OFFSET_FILL);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, T ? T.ms || T.flat : null); gl.viewport(0, 0, W, Hh); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const P = this.main, u = P.u; gl.useProgram(P.p); gl.uniformMatrix4fv(u.uVP, false, this.vp); gl.uniformMatrix4fv(u.uS, false, S); gl.uniform3fv(u.uEye, cam.eye); gl.uniform3fv(u.uSun, sun);
      const c3 = (loc, c) => { c = col(c); gl.uniform3f(loc, c[0], c[1], c[2]); };
      // the same balance of sun and shade as the colours were picked for, but added up in linear light and with more punch
      const as = col(e.ambientSky), ag = col(e.ambientGround), sc = col(e.sunColor), aS = toLin(as.slice(0, 3)), aG = toLin(ag.slice(0, 3)), mid = [0, 1, 2].map((k) => lerp3(ag[k], as[k], 0.8)), sL = [0, 1, 2].map((k) => (Math.pow(mid[k] + sc[k], 2.2) - Math.pow(mid[k], 2.2)) * (e.sunGain ?? 1.3)), am = e.ambientGain ?? 0.86;
      gl.uniform3fv(u.uSunC, sL); gl.uniform3fv(u.uAS, aS.map((x) => x * am)); gl.uniform3fv(u.uAG, aG.map((x) => x * am * 0.82)); gl.uniform3fv(u.uFog, toLin(col(e.fog).slice(0, 3)));
      const rt = toLin(col(e.reflectTop || as).slice(0, 3)), rb = toLin(col(e.reflectLow || ag).slice(0, 3)); gl.uniform3fv(u.uRT, rt.map((x) => x * 0.62)); gl.uniform3fv(u.uRB, rb.map((x) => x * 0.34));
      gl.uniform2f(u.uFogR, e.fogNear, e.fogFar); gl.uniform1f(u.uSh, useSh ? 1 : 0); gl.uniform1f(u.uTime, ((performance.now() - this.t0) / 1000) % 3600); gl.uniform1f(u.uGobo, e.dapple || 0);
      // lamps: the strongest near what he looks at; each fades out before another takes its place
      { const f = cam.focus || cam.at, now = performance.now(), dt = Math.min(0.1, (now - (this.lampT ?? now)) / 1000) || 0.016, E = this.ease; this.lampT = now;
        const all = this.glows.map((q) => { const d = Math.max(0, Math.hypot(q[0] - f[0], q[1] - f[1], q[2] - f[2]) - 10) / (q[3] * 1.2 + 14); return { q, s: d < 1 ? q[5] * (1 - d) * q[3] : 0, id: Math.round(q[0]) * 73856093 ^ Math.round(q[1]) * 19349663 ^ Math.round(q[2]) * 83492791 }; }).filter((g) => g.s > 0.001).sort((a, b) => b.s - a.s), cut = all[6] ? all[6].s : 0, fresh = E.size === 0;
        all.forEach((g, i) => { const want = i < 6 ? Math.min(1, (g.s - cut) / (0.35 * g.s + 1e-6)) * Math.min(1, g.s / (g.q[5] * g.q[3] * 0.25)) : 0, was = E.get(g.id)?.v ?? (fresh ? want : 0); g.v = was + (want - was) * Math.min(1, dt * 2.5); E.set(g.id, { v: g.v, now }); });
        for (const [k, q] of E) if (q.now < now - 1000) E.delete(k);
        const lp = new Float32Array(24), lc = new Float32Array(24); all.sort((a, b) => b.v * b.s - a.v * a.s).slice(0, 6).forEach((g, i) => { const q = g.q, k = g.v * q[5] * q[6], c = toLin(q[4].slice(0, 3)); lp.set([q[0], q[1], q[2], q[3]], i * 4); lc.set([c[0] * k, c[1] * k, c[2] * k, 0], i * 4); }); gl.uniform4fv(u.uLP, lp); gl.uniform4fv(u.uLC, lc); }
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.mats); gl.uniform1i(u.uMT, 2); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.white); gl.uniform1i(u.uTex, 1); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.shTex); gl.uniform1i(u.uShadow, 0);
      const put = (q, fur) => {
        const [mesh, m, o] = q, sl = fur || o.shell; gl.uniformMatrix4fv(u.uM, false, m); gl.uniformMatrix3fv(u.uN, false, M.normal(m)); gl.uniform4f(u.uMat, o.gloss ?? 0.12, o.shine ?? 40, o.rim ?? 0.25, o.noShadow ? 1 : 0); gl.uniform1f(u.uAlpha, (o.alpha ?? 1) * q[3]); gl.uniform1i(u.uDef, o.mat || 0); gl.uniform1f(u.uMetal, o.metal || 0);
        if (sl) gl.uniform4f(u.uFur, sl[0], sl[1], sl[2], 1); else gl.uniform4f(u.uFur, 0, 0, 0, 0);
        const f = o.flashColor ? col(o.flashColor) : [1, 1, 1]; gl.uniform4f(u.uFlash, f[0], f[1], f[2], o.flash || 0); gl.uniform1f(u.uHasTex, mesh.tex ? 1 : 0); if (mesh.tex) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, mesh.tex); }
        gl.bindVertexArray(mesh.vao); gl.drawArrays(gl.TRIANGLES, 0, mesh.n);
      };
      const late = [], hair = [], melt = [], flat = []; for (const q of this.queue) { if (cull(this.vp, q)) continue; const o = q[2]; if (q[0].tex) flat.push(q); else if ((o.alpha ?? 1) < 1) late.push(q); else if (q[3] < 1 && !(o.fur && o.fur.only)) melt.push(q); else { if (o.fur && this.q > 1) hair.push(q); if (!(o.fur && o.fur.only)) put(q); } }
      for (const q of hair) { const f = q[2].fur, n = f.n || 10; for (let i = 1; i <= n; i++) put(q[3] < 1 ? [q[0], q[1], q[2], 1] : q, [i / n, f.len * q[3], f.mat]); }
      // sky fills what is left
      const K = this.sky, k = K.u; gl.useProgram(K.p); gl.uniform1f(k.uLin, low ? 0 : 1); gl.uniform3fv(k.uR, this.right); gl.uniform3fv(k.uU, this.up); gl.uniform3fv(k.uF, this.fwd); gl.uniform2fv(k.uTan, this.tan); gl.uniform3fv(k.uSun, sun); c3(k.uSunC, e.sunColor); c3(k.uT, e.skyTop); c3(k.uMd, e.skyMid); c3(k.uB, e.skyBottom); gl.bindVertexArray(this.emptyVao); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      if (melt.length) { // first its depth alone, then its colour once: see-through as a whole, without its insides showing
        gl.useProgram(P.p); const ds = (q) => V.len(V.sub(M.pt(q[1], ...q[0].ctr), cam.eye)); melt.sort((a, b) => ds(b) - ds(a)); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -2);
        for (const q of melt) { gl.colorMask(false, false, false, false); put(q); gl.colorMask(true, true, true, true); put(q); } gl.disable(gl.POLYGON_OFFSET_FILL);
      }
      if (flat.length) { // pictures and soft shadows lie on things: a touch nearer than what is under them, always in the same order, never hiding one another
        gl.useProgram(P.p); gl.depthMask(false); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-3, -60); for (const q of flat) put(q); gl.disable(gl.POLYGON_OFFSET_FILL); gl.depthMask(true);
      }
      if (late.length) { gl.useProgram(P.p); const ds = (q) => V.len(V.sub(M.pt(q[1], ...q[0].ctr), cam.eye)); late.sort((a, b) => ds(b) - ds(a)); gl.depthMask(false); for (const q of late) put(q); }
      if (this.sprites.length) {
        gl.depthMask(false); const n = this.sprites.length, a = new Float32Array(n * 72); let i = 0;
        for (const [x, y, z, s, c, al, sh, r] of this.sprites) for (const [qx, qy] of QUAD) { a[i++] = x; a[i++] = y; a[i++] = z; a[i++] = s; a[i++] = c[0]; a[i++] = c[1]; a[i++] = c[2]; a[i++] = al; a[i++] = qx; a[i++] = qy; a[i++] = sh; a[i++] = r; }
        gl.useProgram(this.part.p); gl.uniform1f(this.part.u.uLin, low ? 0 : 1); gl.uniformMatrix4fv(this.part.u.uVP, false, this.vp); gl.uniform3fv(this.part.u.uR, this.right); gl.uniform3fv(this.part.u.uU, this.up); gl.bindVertexArray(this.pVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.pBuf); gl.bufferData(gl.ARRAY_BUFFER, a, gl.DYNAMIC_DRAW); gl.drawArrays(gl.TRIANGLES, 0, n * 6);
      }
      gl.depthMask(true); if (T) this.finish(T, cam); gl.bindVertexArray(null);
    }
    // from light to picture: corners darker, bright things glow, colours fitted to the screen
    finish(T, cam) {
      const gl = this.gl, A = this.post, { w, h } = T; gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(this.emptyVao);
      if (T.ms) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.flat); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT | (this.q > 1 ? gl.DEPTH_BUFFER_BIT : 0), gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]); }
      const pass = (P, to, src, px) => { gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.f : null); gl.viewport(0, 0, to ? to.w : w, to ? to.h : h); gl.useProgram(P.p); src.forEach(([n, t], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(P.u[n], i); }); if (px) gl.uniform2f(P.u.uPx, px[0], px[1]); }, go = () => gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (this.q > 1) { pass(A.ao, T.ao[0], [['uD', T.depth]], [1 / w, 1 / h]); gl.uniform2fv(A.ao.u.uTan, this.tan); gl.uniform2f(A.ao.u.uNF, cam.near || 0.2, cam.far || 420); go(); pass(A.bl, T.ao[1], [['uA', T.ao[0].t]], [1 / T.ao[0].w, 1 / T.ao[0].h]); go(); }
      let src = T.color, sw = w, sh = h; T.bloom.forEach((b, i) => { pass(A.dn, b, [['uA', src]], [1 / sw, 1 / sh]); gl.uniform1f(A.dn.u.uFirst, i ? 0 : 1); go(); src = b.t; sw = b.w; sh = b.h; });
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = T.bloom.length - 1; i > 0; i--) { const b = T.bloom[i]; pass(A.up, T.bloom[i - 1], [['uA', b.t]], [1 / b.w, 1 / b.h]); go(); } gl.disable(gl.BLEND);
      pass(A.co, null, [['uA', T.color], ['uB', T.bloom[0] ? T.bloom[0].t : this.white], ['uO', this.q > 1 ? T.ao[1].t : this.white]]); gl.uniform1f(A.co.u.uHasO, this.q > 1 ? 1 : 0); go(); gl.enable(gl.DEPTH_TEST);
    }
  }
  const lerp3 = (a, b, t) => a + (b - a) * t;
  const ID = M.id(), NONE = {}, QUAD = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
  MC.Renderer = Renderer;
})();
