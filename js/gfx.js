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
  MC.mix = (a, b, t) => { a = col(a); b = col(b); return [MC.lerp(a[0], b[0], t), MC.lerp(a[1], b[1], t), MC.lerp(a[2], b[2], t), MC.lerp(a[3] || 0, b[3] || 0, t)]; };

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
  const VS = `#version 300 es
  layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; layout(location=3) in vec2 aU;
  uniform mat4 uVP,uM,uS; uniform mat3 uN; out vec3 vP,vN; out vec4 vC,vS; out vec2 vU;
  void main(){ vec4 w=uM*vec4(aP,1.); vP=w.xyz; vN=uN*aN; vC=aC; vU=aU; vS=uS*vec4(w.xyz+normalize(vN)*.06,1.); gl_Position=uVP*w; }`;
  const FS = `#version 300 es
  precision highp float; precision highp sampler2DShadow;
  in vec3 vP,vN; in vec4 vC,vS; in vec2 vU; out vec4 o;
  uniform vec3 uEye,uSun,uSunC,uAS,uAG,uFog; uniform vec2 uFogR; uniform vec4 uMat; uniform float uAlpha,uSh; uniform vec4 uFlash;
  uniform sampler2DShadow uShadow; uniform sampler2D uTex; uniform float uHasTex;
  float shade(){ if(uSh<.5) return 1.; vec3 p=vS.xyz*.5+.5; vec2 e=abs(p.xy-.5); if(max(e.x,e.y)>.495||p.z>1.) return 1.;
    float t=1./1536., s=0.; s+=texture(uShadow,vec3(p.xy+vec2(-.7,-.7)*t,p.z)); s+=texture(uShadow,vec3(p.xy+vec2(.7,-.7)*t,p.z)); s+=texture(uShadow,vec3(p.xy+vec2(-.7,.7)*t,p.z)); s+=texture(uShadow,vec3(p.xy+vec2(.7,.7)*t,p.z));
    return mix(s*.25,1.,smoothstep(.40,.495,max(e.x,e.y))); }
  void main(){ vec4 b=vC; float a=uAlpha; if(uHasTex>.5){ vec4 t=texture(uTex,vU); if(t.a<.02) discard; b.rgb=t.rgb; b.a=.55; a*=t.a; }
    vec3 n=normalize(vN), v=normalize(uEye-vP); float d=dot(n,uSun);
    float l=smoothstep(-.12,.62,d)*mix(shade(),1.,uMat.w);
    vec3 c=b.rgb*(mix(uAG,uAS,n.y*.5+.5)+uSunC*l);
    vec3 h=normalize(v+uSun); c+=uSunC*uMat.x*pow(max(dot(n,h),0.),uMat.y)*l;
    c+=uAS*uMat.z*pow(1.-max(dot(n,v),0.),3.)*(.35+.65*l);
    c=mix(c,b.rgb,b.a); c=mix(c,uFlash.rgb,uFlash.a);
    float f=smoothstep(uFogR.x,uFogR.y,distance(uEye,vP)); c=mix(c,uFog,f*(1.-.35*b.a)); o=vec4(c*a,a); }`;
  const DVS = `#version 300 es
  layout(location=0) in vec3 aP; uniform mat4 uVP,uM; void main(){ gl_Position=uVP*uM*vec4(aP,1.); }`;
  const DFS = `#version 300 es
  precision mediump float; void main(){}`;
  const SVS = `#version 300 es
  out vec2 v; void main(){ v=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.; gl_Position=vec4(v,.99999,1.); }`;
  const SFS = `#version 300 es
  precision highp float; in vec2 v; out vec4 o; uniform vec3 uR,uU,uF,uT,uMd,uB,uSun,uSunC; uniform vec2 uTan;
  void main(){ vec3 d=normalize(uF+uR*v.x*uTan.x+uU*v.y*uTan.y); float y=d.y;
    vec3 c=y>0.?mix(uMd,uT,pow(clamp(y*1.5,0.,1.),.7)):mix(uMd,uB,pow(clamp(-y*1.8,0.,1.),.75));
    float s=max(dot(d,uSun),0.); c+=uSunC*(.22*pow(s,10.)+.35*pow(s,120.)); c=mix(c,vec3(1.,1.,.94),smoothstep(.9975,.9985,s)); o=vec4(c,1.); }`;
  const PVS = `#version 300 es
  layout(location=0) in vec4 aP; layout(location=1) in vec4 aC; layout(location=2) in vec4 aQ; uniform mat4 uVP; uniform vec3 uR,uU; out vec4 vC; out vec2 vQ; flat out float vK;
  void main(){ float c=cos(aQ.w),s=sin(aQ.w); vec2 q=mat2(c,s,-s,c)*aQ.xy; vQ=aQ.xy; vK=aQ.z; vC=aC; gl_Position=uVP*vec4(aP.xyz+(uR*q.x+uU*q.y)*aP.w,1.); }`;
  const PFS = `#version 300 es
  precision highp float; in vec4 vC; in vec2 vQ; flat in float vK; out vec4 o;
  void main(){ float r=length(vQ),a; if(vK<.5) a=smoothstep(1.,.0,r); else if(vK<1.5){ float t=atan(vQ.x,vQ.y),k=.62+.36*cos(t*5.); a=smoothstep(k+.05,k-.05,r); } else if(vK<2.5) a=smoothstep(.12,.06,abs(r-.84)); else if(vK<3.5) a=smoothstep(1.,.9,r); else a=max(abs(vQ.x)*1.7,abs(vQ.y))<.95?1.:0.;
    if(a<.01) discard; a*=vC.a; o=vec4(vC.rgb*a,a); }`;

  class Renderer {
    constructor(canvas) {
      const gl = (this.gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' }));
      if (!gl) throw new Error('webgl2-unavailable');
      this.canvas = canvas; this.scale = 1; this.maxDpr = 2; this.queue = []; this.sprites = [];
      const prog = (v, f) => {
        const p = gl.createProgram();
        for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
        gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
        const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const k = gl.getActiveUniform(p, i).name; u[k] = gl.getUniformLocation(p, k); }
        return { p, u };
      };
      this.main = prog(VS, FS); this.depth = prog(DVS, DFS); this.sky = prog(SVS, SFS); this.part = prog(PVS, PFS);
      this.emptyVao = gl.createVertexArray();
      // shadow map
      this.SH = 1536; this.shTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.shTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, this.SH, this.SH, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      this.shFbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.shFbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shTex, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
      this.shadows = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      this.white = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.white); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
      // sprites
      this.pVao = gl.createVertexArray(); this.pBuf = gl.createBuffer(); gl.bindVertexArray(this.pVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.pBuf);
      for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16); }
      gl.bindVertexArray(null); this.resize();
    }
    resize() {
      const c = this.canvas, d = Math.min(globalThis.devicePixelRatio || 1, this.maxDpr) * this.scale, w = Math.max(1, Math.round(c.clientWidth * d)), h = Math.max(1, Math.round(c.clientHeight * d));
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    }
    // upload a geometry; keep the handle and pass it to draw()
    mesh(g, uv, tex) {
      const gl = this.gl, n = g.p.length / 3, vao = gl.createVertexArray(), bufs = []; gl.bindVertexArray(vao);
      const put = (loc, data, size, type, norm) => { const b = gl.createBuffer(); bufs.push(b); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, type, norm, 0, 0); };
      put(0, new Float32Array(g.p), 3, gl.FLOAT, false); put(1, new Float32Array(g.n), 3, gl.FLOAT, false);
      const c = new Uint8Array(g.c.length); for (let i = 0; i < c.length; i++) c[i] = Math.max(0, Math.min(255, Math.round(g.c[i] * 255))); put(2, c, 4, gl.UNSIGNED_BYTE, true);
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
      this.cam = cam; this.env = env; this.queue.length = 0; this.sprites.length = 0; this.resize();
      const asp = this.canvas.width / this.canvas.height; this.view = M.look(cam.eye, cam.at, cam.up); this.proj = M.persp(cam.fov, asp, cam.near || 0.2, cam.far || 420); this.vp = M.mul2(this.proj, this.view);
      const t = Math.tan(cam.fov / 2); this.tan = [t * asp, t]; const v = this.view; this.right = [v[0], v[4], v[8]]; this.up = [v[1], v[5], v[9]]; this.fwd = [-v[2], -v[6], -v[10]];
    }
    // opts: flash 0..1 (towards white), flashColor, alpha, gloss (0..1), shine (exponent), rim (0..1), cast, noShadow
    draw(mesh, m, opts) { this.queue.push([mesh, m || ID, opts || NONE]); }
    // shape: 0 soft dot, 1 star, 2 ring, 3 solid circle, 4 confetti slip
    sprite(x, y, z, size, color, alpha = 1, shape = 0, rot = 0) { this.sprites.push([x, y, z, size, col(color), alpha, shape, rot]); }
    // world point -> CSS pixels
    project(x, y, z) { const m = this.vp, w = m[3] * x + m[7] * y + m[11] * z + m[15], c = this.canvas; return { x: ((m[0] * x + m[4] * y + m[8] * z + m[12]) / w * 0.5 + 0.5) * c.clientWidth, y: (0.5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w * 0.5) * c.clientHeight, vis: w > 0 }; }
    end() {
      const gl = this.gl, e = this.env, cam = this.cam, sun = V.norm(e.sun);
      const cull = (vp, [mesh, m]) => { const c = M.pt(m, ...mesh.ctr), s = Math.max(Math.hypot(m[0], m[1], m[2]), Math.hypot(m[4], m[5], m[6]), Math.hypot(m[8], m[9], m[10])), r = mesh.rad * s; const w = vp[3] * c[0] + vp[7] * c[1] + vp[11] * c[2] + vp[15]; for (let k = 0; k < 2; k++) { const l = [vp[k], vp[4 + k], vp[8 + k]], q = l[0] * c[0] + l[1] * c[1] + l[2] * c[2] + vp[12 + k]; for (const sg of [1, -1]) { const nx = vp[3] + sg * l[0], ny = vp[7] + sg * l[1], nz = vp[11] + sg * l[2]; if (w + sg * q < -r * Math.hypot(nx, ny, nz)) return true; } } return false; };
      let S = ID; const useSh = this.shadows && cam.focus;
      if (useSh) {
        const ext = cam.shadowSize || 40, f = cam.focus, tx = ext / this.SH; let sv = M.look(V.add(f, V.mul(sun, 60)), f, Math.abs(sun[1]) > 0.98 ? [0, 0, 1] : [0, 1, 0]);
        const o = [sv[12], sv[13]]; const rot = sv.slice(); rot[12] = rot[13] = 0; const pf = M.pt(rot, 0, 0, 0); sv[12] = Math.round((o[0] - pf[0]) / tx) * tx; sv[13] = Math.round((o[1] - pf[1]) / tx) * tx; // snap to texels: no shimmering
        S = M.mul2(M.ortho(ext, ext, 1, 130), sv);
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.shFbo); gl.viewport(0, 0, this.SH, this.SH); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2);
        gl.useProgram(this.depth.p); gl.uniformMatrix4fv(this.depth.u.uVP, false, S);
        for (const q of this.queue) { if (q[2].cast === false || (q[2].alpha ?? 1) < 0.6 || cull(S, q)) continue; gl.uniformMatrix4fv(this.depth.u.uM, false, q[1]); gl.bindVertexArray(q[0].vao); gl.drawArrays(gl.TRIANGLES, 0, q[0].n); }
        gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      }
      gl.viewport(0, 0, this.canvas.width, this.canvas.height); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const P = this.main, u = P.u; gl.useProgram(P.p); gl.uniformMatrix4fv(u.uVP, false, this.vp); gl.uniformMatrix4fv(u.uS, false, S); gl.uniform3fv(u.uEye, cam.eye); gl.uniform3fv(u.uSun, sun);
      const c3 = (loc, c) => { c = col(c); gl.uniform3f(loc, c[0], c[1], c[2]); };
      c3(u.uSunC, e.sunColor); c3(u.uAS, e.ambientSky); c3(u.uAG, e.ambientGround); c3(u.uFog, e.fog); gl.uniform2f(u.uFogR, e.fogNear, e.fogFar); gl.uniform1f(u.uSh, useSh ? 1 : 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.white); gl.uniform1i(u.uTex, 1); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.shTex); gl.uniform1i(u.uShadow, 0);
      const put = (q) => {
        const [mesh, m, o] = q; gl.uniformMatrix4fv(u.uM, false, m); gl.uniformMatrix3fv(u.uN, false, M.normal(m)); gl.uniform4f(u.uMat, o.gloss ?? 0.12, o.shine ?? 40, o.rim ?? 0.25, o.noShadow ? 1 : 0); gl.uniform1f(u.uAlpha, o.alpha ?? 1);
        const f = o.flashColor ? col(o.flashColor) : [1, 1, 1]; gl.uniform4f(u.uFlash, f[0], f[1], f[2], o.flash || 0); gl.uniform1f(u.uHasTex, mesh.tex ? 1 : 0); if (mesh.tex) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, mesh.tex); }
        gl.bindVertexArray(mesh.vao); gl.drawArrays(gl.TRIANGLES, 0, mesh.n);
      };
      const late = []; for (const q of this.queue) { if (cull(this.vp, q)) continue; if ((q[2].alpha ?? 1) < 1 || q[0].tex) late.push(q); else put(q); }
      // sky fills what is left
      const K = this.sky, k = K.u; gl.useProgram(K.p); gl.uniform3fv(k.uR, this.right); gl.uniform3fv(k.uU, this.up); gl.uniform3fv(k.uF, this.fwd); gl.uniform2fv(k.uTan, this.tan); gl.uniform3fv(k.uSun, sun); c3(k.uSunC, e.sunColor); c3(k.uT, e.skyTop); c3(k.uMd, e.skyMid); c3(k.uB, e.skyBottom); gl.bindVertexArray(this.emptyVao); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      if (late.length) { gl.useProgram(P.p); const ds = (q) => V.len(V.sub(M.pt(q[1], ...q[0].ctr), cam.eye)); late.sort((a, b) => ds(b) - ds(a)); for (const q of late) { gl.depthMask(!!q[0].tex); put(q); } }
      if (this.sprites.length) {
        gl.depthMask(false); const n = this.sprites.length, a = new Float32Array(n * 72); let i = 0;
        for (const [x, y, z, s, c, al, sh, r] of this.sprites) for (const [qx, qy] of QUAD) { a[i++] = x; a[i++] = y; a[i++] = z; a[i++] = s; a[i++] = c[0]; a[i++] = c[1]; a[i++] = c[2]; a[i++] = al; a[i++] = qx; a[i++] = qy; a[i++] = sh; a[i++] = r; }
        gl.useProgram(this.part.p); gl.uniformMatrix4fv(this.part.u.uVP, false, this.vp); gl.uniform3fv(this.part.u.uR, this.right); gl.uniform3fv(this.part.u.uU, this.up); gl.bindVertexArray(this.pVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.pBuf); gl.bufferData(gl.ARRAY_BUFFER, a, gl.DYNAMIC_DRAW); gl.drawArrays(gl.TRIANGLES, 0, n * 6);
      }
      gl.depthMask(true); gl.bindVertexArray(null);
    }
  }
  const ID = M.id(), NONE = {}, QUAD = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
  MC.Renderer = Renderer;
})();
