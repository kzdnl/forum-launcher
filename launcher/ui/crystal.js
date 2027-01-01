// The crystal, the site's currency, is a cut gem turning in real 3D. A hidden WebGL
// canvas films half a turn of it once, the browser keeps the film, and every small
// crystal plays it: the film slides behind its window on the graphics card, so a page
// full of crystals costs its scripts and its paint nothing. Large ones copy the frame
// of the hidden canvas as it is drawn. The wallet's large crystal has its own canvas,
// wider than its place, so the sparkles circling it are never cut off at a square
// edge, and it turns under the pointer.
// Heaps of crystals (.crystal-pile, data-pile = how many stones) grow with the
// amount they stand for; one more hidden canvas draws every heap. Heaps with the
// same data-pile-fit are seen from the same distance, standing on the same floor,
// so a small heap looks small next to a large one. Until a stone is
// drawn it is a soft glow; without WebGL the drawn crystal (the SVG) shows. With
// reduced motion the stones turn slower.
// The same stones mark statuses, each in its own cut and light (data-gem on the
// element): an emerald for partners, a golden star for Premium and an amethyst point
// for Elite.
(() => {
  'use strict';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const ratio = () => Math.min(window.devicePixelRatio || 1, 3);

  // Facets are flat, so each triangle carries its facet's normal and barycentric
  // coordinates for the facet outline. Every stone is cut around its middle, so a
  // facet faces away from it; lift then moves the stone to where the camera looks.
  function mesh(faces, lift = 0) {
    const sub = (u, v) => [u[0] - v[0], u[1] - v[1], u[2] - v[2]];
    const cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const pos = [], nor = [], bar = [];
    for (let f of faces) {
      const mid = f.reduce((s, v) => s.map((x, i) => x + v[i] / f.length), [0, 0, 0]);
      let n = cross(sub(f[1], f[0]), sub(f[2], f[0]));
      const len = Math.hypot(...n);
      n = n.map(x => x / len);
      if (n[0] * mid[0] + n[1] * mid[1] + n[2] * mid[2] < 0) { f = f.slice().reverse(); n = n.map(x => -x); }
      for (let i = 1; i < f.length - 1; i++) {
        // A triangle's edge is part of the outline only where it is an edge of the facet.
        const outer = [true, i + 1 === f.length - 1, i === 1];
        [f[0], f[i], f[i + 1]].forEach((v, t) => {
          pos.push(v[0], v[1] + lift, v[2]); nor.push(...n);
          bar.push(...[0, 1, 2].map(axis => outer[axis] ? +(axis === t) : 1));
        });
      }
    }
    return { pos: new Float32Array(pos), nor: new Float32Array(nor), bar: new Float32Array(bar), count: pos.length / 3 };
  }
  // A round brilliant: table, stars, kites and upper girdle facets on the crown,
  // mains and lower girdle facets on the pavilion.
  function brilliant() {
    const step = Math.PI / 8, rt = .56, hc = .34, g = .018, hp = .86, rb = .8, rh = .74;
    const at = (r, a, y) => [r * Math.cos(a), y, r * Math.sin(a)];
    // The kites' side corners lie on the line from table corner to girdle, which keeps every kite flat.
    const yb = hc + (rb * Math.cos(step) - rt) / (1 - rt) * (g - hc);
    const yh = -hp + rh * Math.cos(step) * (hp - g);
    const T = [], G = [], L = [], B = [], H = [], C = [0, -hp, 0];
    for (let k = 0; k < 8; k++) {
      T.push(at(rt, 2 * k * step, hc));
      B.push(at(rb, (2 * k + 1) * step, yb));
      H.push(at(rh, (2 * k + 1) * step, yh));
    }
    for (let j = 0; j < 16; j++) { G.push(at(1, j * step, g)); L.push(at(1, j * step, -g)); }
    const faces = [T.slice()];
    for (let k = 0; k < 8; k++) {
      const n = (k + 1) % 8, p = (k + 7) % 8, a = 2 * k, b = 2 * k + 1, c = (2 * k + 2) % 16;
      faces.push([T[k], T[n], B[k]], [T[k], B[p], G[a], B[k]], [B[k], G[a], G[b]], [B[k], G[b], G[c]]);
      faces.push([C, H[p], L[a], H[k]], [H[k], L[a], L[b]], [H[k], L[b], L[c]]);
    }
    for (let j = 0; j < 16; j++) faces.push([G[j], G[(j + 1) % 16], L[(j + 1) % 16], L[j]]);
    return mesh(faces);
  }
  // An emerald cut: an elongated octagon in steps, a wide table on top and a short
  // keel below, so the light runs along it in bands as it turns.
  function emerald() {
    const ring = (s, y) => {
      const a = .9 * s, b = .65 * s, c = .24 * s;
      return [[a, y, b - c], [a - c, y, b], [c - a, y, b], [-a, y, b - c], [-a, y, c - b], [c - a, y, -b], [a - c, y, -b], [a, y, c - b]];
    };
    const rings = [ring(.6, .32), ring(.82, .2), ring(1, .04), ring(1, -.04), ring(.78, -.3), ring(.5, -.5), ring(.16, -.64)];
    const faces = [rings[0], rings.at(-1)];
    for (let k = 0; k + 1 < rings.length; k++) {
      for (let i = 0; i < 8; i++) faces.push([rings[k][i], rings[k][(i + 1) % 8], rings[k + 1][(i + 1) % 8], rings[k + 1][i]]);
    }
    return mesh(faces, -.08);
  }
  // A five-pointed star standing upright, a ridge down every point on both sides: it
  // turns like a medal, its faces flashing gold.
  function star() {
    const ring = [], front = [0, 0, .3], back = [0, 0, -.3], faces = [];
    for (let k = 0; k < 10; k++) {
      const a = Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? .4 : .92;
      ring.push([r * Math.cos(a), r * Math.sin(a), 0]);
    }
    for (let k = 0; k < 10; k++) faces.push([front, ring[k], ring[(k + 1) % 10]], [back, ring[(k + 1) % 10], ring[k]]);
    return mesh(faces, -.24);
  }
  // An amethyst point: a hexagonal prism between two pyramids, standing upright.
  function point() {
    const r = .5, h = .3, tip = .84, top = [0, tip, 0], bottom = [0, -tip, 0], up = [], down = [], faces = [];
    for (let k = 0; k < 6; k++) {
      const a = (k + .5) * Math.PI / 3;
      up.push([r * Math.cos(a), h, r * Math.sin(a)]);
      down.push([r * Math.cos(a), -h, r * Math.sin(a)]);
    }
    for (let k = 0; k < 6; k++) {
      const n = (k + 1) % 6;
      faces.push([up[k], up[n], down[n], down[k]], [top, up[n], up[k]], [bottom, down[k], down[n]]);
    }
    return mesh(faces, -.24);
  }
  // Each stone: its cut, the studio's sky, three coloured fills, the tint of the stone,
  // its facet outline, the colours of the sparkles around it and its glow on film: the
  // colours and how far each reaches, in points of the page.
  const KINDS = {
    coin: { cut: brilliant, sky: [[.02, .03, .1], [.16, .46, 1]], fill: [[.35, .82, 1], [.92, .4, 1], [.4, 1, .88]], tint: [[.38, .74, 1], [.64, .48, 1]], edge: [.75, .93, 1], sparks: [[.55, .86, 1], [.86, .66, 1]], glow: [['rgb(86 170 255 / .75)', 2.6], ['rgb(180 140 255 / .6)', .64]] },
    partner: { cut: emerald, sky: [[.01, .06, .04], [.1, .78, .46]], fill: [[.45, 1, .72], [.3, .85, 1], [.8, 1, .36]], tint: [[.3, .96, .6], [.06, .7, .52]], edge: [.78, 1, .88], sparks: [[.52, 1, .74], [.84, 1, .5]], glow: [['rgb(40 220 150 / .75)', 2.6], ['rgb(170 255 120 / .6)', .64]] },
    premium: { cut: star, sky: [[.1, .05, .01], [1, .68, .2]], fill: [[1, .92, .72], [1, .55, .16], [1, .76, .45]], tint: [[1, .85, .38], [.96, .56, .14]], edge: [1, .95, .76], sparks: [[1, .87, .46], [1, .66, .3]], glow: [['rgb(255 196 70 / .8)', 2.6], ['rgb(255 140 60 / .6)', .64]] },
    elite: { cut: point, sky: [[.05, .01, .1], [.62, .3, 1]], fill: [[1, .48, .92], [.62, .42, 1], [.42, .52, 1]], tint: [[.82, .54, 1], [.55, .28, 1]], edge: [.92, .82, 1], sparks: [[.86, .6, 1], [1, .62, .92]], glow: [['rgb(176 100 255 / .8)', 2.6], ['rgb(255 110 220 / .6)', .64]] },
  };
  const kindOf = el => KINDS[el.dataset.gem] ? el.dataset.gem : 'coin';
  // Tests read the cuts without a page.
  if (typeof module === 'object' && module?.exports) module.exports.cut = kind => KINDS[kind].cut();
  const cuts = {};
  const cutOf = kind => cuts[kind] || (cuts[kind] = KINDS[kind].cut());
  // The light of a kind goes into the stone's program before it is drawn.
  function light(gl, u, kind) {
    const k = KINDS[kind];
    gl.uniform3fv(u('uSkyLo'), k.sky[0]); gl.uniform3fv(u('uSkyHi'), k.sky[1]);
    gl.uniform3fv(u('uFill1'), k.fill[0]); gl.uniform3fv(u('uFill2'), k.fill[1]); gl.uniform3fv(u('uFill3'), k.fill[2]);
    gl.uniform3fv(u('uTintA'), k.tint[0]); gl.uniform3fv(u('uTintB'), k.tint[1]); gl.uniform3fv(u('uEdgeC'), k.edge);
  }

  const GEM_VS = `attribute vec3 aP,aN,aB;uniform mat3 uR;uniform mat4 uVP;uniform vec3 uT;uniform float uS;varying vec3 vN,vP,vB,vM;
void main(){vec3 w=uR*aP*uS+uT;vP=w;vN=uR*aN;vM=aN;vB=aB;gl_Position=uVP*vec4(w,1.);}`;
  // Light comes from a studio: an ice-blue sky, a white softbox that circles the stone
  // and two coloured fills. Inside, light refracts in, bounces off the pavilion and
  // comes back out, a little apart for red, green and blue: the stone's fire. Facets
  // half a turn apart bend the light alike, so a film of half a turn has no seam.
  const GEM_FS = `precision highp float;varying vec3 vN,vP,vB,vM;uniform vec3 uEye,uSkyLo,uSkyHi,uFill1,uFill2,uFill3,uTintA,uTintB,uEdgeC;uniform float uSoft,uGlint,uEdge;
vec3 env(vec3 d){d=normalize(d);float y=d.y;vec3 c=mix(uSkyLo,uSkyHi,smoothstep(-.3,1.,y));
float a=uSoft;c+=vec3(1.)*pow(max(dot(d,normalize(vec3(cos(a),.8,sin(a)))),0.),30.)*4.2;
c+=vec3(1.,.98,.95)*pow(max(dot(d,normalize(vec3(-.8,.5,.3))),0.),40.)*3.2;
c+=uFill1*pow(max(dot(d,normalize(vec3(.2,.3,.95))),0.),14.)*2.2;
c+=uFill2*pow(max(dot(d,normalize(vec3(.6,-.2,-.8))),0.),10.)*2.;
c+=uFill3*pow(max(dot(d,normalize(vec3(-.5,-.3,-.8))),0.),12.)*1.3;return c;}
vec3 turn(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(c*v.x+s*v.z,v.y,c*v.z-s*v.x);}
void main(){vec3 N=normalize(vN),V=normalize(uEye-vP);float ndv=clamp(dot(N,V),0.,1.);vec3 R=reflect(-V,N);
float facet=atan(vM.z,vM.x)*4.+vM.y*7.;vec3 fire;
vec3 t=refract(-V,N,1./2.3);fire.r=env(turn(vec3(t.x,-t.y,t.z),facet)).r;
t=refract(-V,N,1./2.42);fire.g=env(turn(vec3(t.x,-t.y,t.z),facet+.07)).g;
t=refract(-V,N,1./2.56);fire.b=env(turn(vec3(t.x,-t.y,t.z),facet+.14)).b;
vec3 tint=mix(uTintA,uTintB,smoothstep(.15,-.6,vM.y));
vec3 col=fire*mix(tint,vec3(1.),.3)*1.4+tint*.16;col=mix(col,env(turn(R,facet*.25)),.04+.96*pow(1.-ndv,5.));
float e=min(min(vB.x,vB.y),vB.z);col+=uEdgeC*(1.-smoothstep(uEdge*.35,uEdge,e))*.3;
col+=pow(max(dot(R,normalize(vec3(sin(uGlint),.85,cos(uGlint)))),0.),260.)*6.;
col=col/(1.+col*.18);gl_FragColor=vec4(pow(col,vec3(.9)),1.);}`;
  const SPARK_VS = `attribute vec4 aO,aL;uniform mat4 uVP;uniform vec3 uSparkA,uSparkB;uniform float uTime,uScale,uBoost,uOrbit,uLift;varying vec3 vC;varying float vA;
void main(){float a=aO.z+uTime*aO.w*(1.+uBoost*2.5);vec3 p=vec3(cos(a)*aO.x,aL.w,sin(a)*aO.x)*uOrbit;
float c=cos(aO.y),s=sin(aO.y);p=vec3(p.x,p.y*c-p.z*s,p.y*s+p.z*c);p.y+=uLift;gl_Position=uVP*vec4(p,1.);
float tw=.5+.5*sin(uTime*2.7+aL.z);vA=(.2+.8*tw*tw)*(1.+uBoost);vC=mix(uSparkA,uSparkB,aL.y);
gl_PointSize=aL.x*uScale*(.55+.65*tw)/gl_Position.w;}`;
  const SPARK_FS = `precision mediump float;varying vec3 vC;varying float vA;
void main(){vec2 p=gl_PointCoord*2.-1.;float core=exp(-dot(p,p)*9.);
float rays=exp(-abs(p.x)*16.)*exp(-abs(p.y)*2.2)+exp(-abs(p.y)*16.)*exp(-abs(p.x)*2.2);
float a=clamp((core+rays*.55)*vA,0.,1.);gl_FragColor=vec4(mix(vC,vec3(1.),core)*a,a);}`;

  const vec = {
    sub: (u, v) => [u[0] - v[0], u[1] - v[1], u[2] - v[2]],
    dot: (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2],
    cross: (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
    unit: u => { const l = Math.hypot(...u); return u.map(x => x / l); },
  };
  // Matrices are column-major, as WebGL reads them.
  function viewProjection(eye, target, fov, aspect = 1) {
    const z = vec.unit(vec.sub(eye, target)), x = vec.unit(vec.cross([0, 1, 0], z)), y = vec.cross(z, x);
    const v = [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -vec.dot(x, eye), -vec.dot(y, eye), -vec.dot(z, eye), 1];
    const f = 1 / Math.tan(fov / 2), n = .1, far = 60, nf = 1 / (n - far);
    const p = [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + n) * nf, -1, 0, 0, 2 * far * n * nf, 0];
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += p[k * 4 + r] * v[c * 4 + k];
      o[c * 4 + r] = s;
    }
    return o;
  }
  function rotation(yaw, pitch) {
    const c = Math.cos(yaw), s = Math.sin(yaw), cb = Math.cos(pitch), sb = Math.sin(pitch);
    return new Float32Array([c, sb * s, -cb * s, 0, cb, sb, s, -sb * c, cb * c]);
  }
  // Turns about the vertical and the side axis, and their product (column-major 3x3).
  const turnY = a => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 1, 0, s, 0, c]; };
  const turnX = a => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, c, s, 0, -s, c]; };
  function times(A, B) {
    const o = new Float32Array(9);
    for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) o[c * 3 + r] = A[r] * B[c * 3] + A[3 + r] * B[c * 3 + 1] + A[6 + r] * B[c * 3 + 2];
    return o;
  }
  function program(gl, vs, fs) {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return p;
  }
  // Uniform locations are looked up once per program.
  function uniforms(gl, prog) {
    const at = {};
    return name => at[name] ?? (at[name] = gl.getUniformLocation(prog, name));
  }
  // Sparkles: where each circles (radius, tilt, start, speed) and how it looks
  // (size, colour, twinkle phase, height), at radii from near to near + spread.
  function sparkles(n, near, spread) {
    const orbit = new Float32Array(n * 4), look = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      orbit.set([near + Math.random() * spread, (Math.random() - .5) * 1.4, Math.random() * 6.283, (.2 + Math.random() * .45) * (Math.random() < .5 ? -1 : 1)], i * 4);
      look.set([.6 + Math.random() * 1.6, Math.random(), Math.random() * 6.283, (Math.random() - .5) * .5], i * 4);
    }
    return { orbit, look };
  }
  function attribute(gl, prog, name, data, size) {
    const loc = gl.getAttribLocation(prog, name);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const bind = () => { gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0); };
    bind.off = () => gl.disableVertexAttribArray(loc);
    return bind;
  }

  const shape = cutOf('coin');
  // The large stone's canvas is ROOM times as wide as its place (see .crystal-stage
  // in the CSS) and sees as much wider, so the stone keeps its size in the middle.
  const ROOM = 1.84;
  // One stone on one canvas. The large one keeps its distance so sparkles fit around it;
  // the small canvas draws every kind of stone in turn for the small stones to copy.
  class Stone {
    constructor(canvas, large, kind = 'coin') {
      const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true });
      if (!gl) throw new Error('no WebGL');
      this.gl = gl; this.canvas = canvas; this.large = large; this.room = large ? ROOM : 1; this.kind = kind;
      this.gem = program(gl, GEM_VS, GEM_FS);
      this.gemU = uniforms(gl, this.gem);
      this.cuts = {};
      const distance = large ? 5.6 : 3.9, rise = large ? .17 : .2;
      this.eye = [0, -.24 + distance * Math.sin(rise), distance * Math.cos(rise)];
      this.vp = viewProjection(this.eye, [0, -.24, 0], 2 * Math.atan(Math.tan(Math.PI / 12) * this.room));
      if (large) {
        this.spark = program(gl, SPARK_VS, SPARK_FS);
        this.sparkU = uniforms(gl, this.spark);
        const { orbit, look } = sparkles(110, 1.22, 1);
        this.sparks = 110;
        this.sparkAttrs = [attribute(gl, this.spark, 'aO', orbit, 4), attribute(gl, this.spark, 'aL', look, 4)];
      }
    }
    // The buffers of a cut, made the first time the canvas draws it.
    cut(kind) {
      const gl = this.gl, s = cutOf(kind);
      return this.cuts[kind] || (this.cuts[kind] = { count: s.count, attrs: [attribute(gl, this.gem, 'aP', s.pos, 3), attribute(gl, this.gem, 'aN', s.nor, 3), attribute(gl, this.gem, 'aB', s.bar, 3)] });
    }
    // Clears the canvas and lights it for one kind of stone.
    stage(kind) {
      const gl = this.gl, u = this.gemU, cut = this.cut(kind);
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      // Depth is cleared only while depth writes are on; the sparkles turn them off.
      gl.depthMask(true);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.useProgram(this.gem);
      cut.attrs.forEach(bind => bind());
      light(gl, u, kind);
      gl.uniformMatrix4fv(u('uVP'), false, this.vp);
      gl.uniform3fv(u('uEye'), this.eye);
      gl.uniform3fv(u('uT'), [0, 0, 0]);
      gl.uniform1f(u('uS'), 1);
      gl.uniform1f(u('uEdge'), this.large ? .018 : .04);
      return cut;
    }
    pose(cut, yaw, pitch, soft, glint) {
      const gl = this.gl, u = this.gemU;
      gl.uniformMatrix3fv(u('uR'), false, rotation(yaw, pitch));
      gl.uniform1f(u('uSoft'), soft);
      gl.uniform1f(u('uGlint'), glint);
      gl.drawArrays(gl.TRIANGLES, 0, cut.count);
    }
    // Half a turn side by side: `count` pictures from number `from` of `of`, each `cell` wide with the stone `size` wide in its middle.
    row(kind, from, count, of, size, cell) {
      const gl = this.gl, c = this.canvas, edge = (cell - size) / 2;
      if (c.width !== cell * count || c.height !== cell) { c.width = cell * count; c.height = cell; }
      const cut = this.stage(kind);
      for (let i = 0; i < count; i++) {
        const round = (from + i) / of * 2 * Math.PI;
        gl.viewport(i * cell + edge, edge, size, size);
        this.pose(cut, round / 2, .06 * Math.sin(round), 1.1, round);
      }
      cut.attrs.forEach(bind => bind.off());
    }
    draw(time, yaw, pitch, boost, kind = this.kind) {
      const gl = this.gl, c = this.canvas, cut = this.stage(kind);
      this.pose(cut, yaw, pitch, time * .35, time * 1.1);
      cut.attrs.forEach(bind => bind.off());
      if (!this.spark) return;
      const s = this.sparkU;
      gl.useProgram(this.spark);
      this.sparkAttrs.forEach(bind => bind());
      gl.uniform3fv(s('uSparkA'), KINDS[kind].sparks[0]);
      gl.uniform3fv(s('uSparkB'), KINDS[kind].sparks[1]);
      gl.depthMask(false);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniformMatrix4fv(s('uVP'), false, this.vp);
      gl.uniform1f(s('uTime'), time);
      gl.uniform1f(s('uScale'), c.height * .55 / this.room);
      gl.uniform1f(s('uBoost'), boost);
      gl.uniform1f(s('uOrbit'), 1);
      gl.uniform1f(s('uLift'), -.24);
      gl.drawArrays(gl.POINTS, 0, this.sparks);
      this.sparkAttrs.forEach(bind => bind.off());
    }
  }

  // A heap grows outward like a sunflower: stone i lies at the same place in a heap
  // of any size, so a growing heap only gains stones at its foot and the stones
  // already there stay. The middle stone stands upright on top; the rest lie
  // tilted, smaller and lower the further out they are.
  const GOLDEN = Math.PI * (3 - Math.sqrt(5));
  function stoneAt(i) {
    let seed = i * 7919 + 101;
    const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    rnd();
    const r = .66 * Math.sqrt(i), a = i * GOLDEN;
    return {
      p: [r * Math.cos(a), -.4 * Math.sqrt(i), r * Math.sin(a)],
      s: Math.max(.56, .96 - .085 * Math.sqrt(i)) * (i ? .9 + .2 * rnd() : 1),
      dir: rnd() * 6.283, tilt: i ? (rnd() - .5) * 1.3 : 0,
      spin: rnd() * 6.283, speed: (.2 + rnd() * .3) * (rnd() < .5 ? -1 : 1),
    };
  }
  // How far a heap of n stones reaches out, where its middle is and how tall it is.
  function reachOf(n) {
    const k = Math.sqrt(Math.max(0, n - 1));
    return { reach: .66 * k + 1.02, mid: (.42 - .4 * k - .95) / 2, tall: .42 + .4 * k + .95 };
  }
  const settle = x => { const c = 1.70158, y = x - 1; return 1 + (c + 1) * y * y * y + c * y * y; };
  // How big a stone is now: it grows in with a little overshoot and shrinks away.
  function grown(stone, real) {
    const age = real - stone.born;
    let k = age <= 0 ? 0 : age >= .5 ? 1 : settle(age / .5);
    if (stone.gone) k *= Math.max(0, 1 - (real - stone.gone) / .3);
    return k;
  }
  class Heaps {
    constructor() {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true });
      if (!gl) throw new Error('no WebGL');
      this.gl = gl; this.canvas = canvas;
      this.gem = program(gl, GEM_VS, GEM_FS);
      this.gemU = uniforms(gl, this.gem);
      this.gemAttrs = [attribute(gl, this.gem, 'aP', shape.pos, 3), attribute(gl, this.gem, 'aN', shape.nor, 3), attribute(gl, this.gem, 'aB', shape.bar, 3)];
      this.spark = program(gl, SPARK_VS, SPARK_FS);
      this.sparkU = uniforms(gl, this.spark);
      const { orbit, look } = sparkles(64, .92, .5);
      this.sparks = 64;
      this.sparkAttrs = [attribute(gl, this.spark, 'aO', orbit, 4), attribute(gl, this.spark, 'aL', look, 4)];
    }
    // Draws one heap into the lower left w x h of the hidden canvas.
    draw(w, h, heap, t, real) {
      const gl = this.gl, c = this.canvas, u = this.gemU, s = this.sparkU;
      if (c.width < w || c.height < h) { c.width = Math.max(c.width, w); c.height = Math.max(c.height, h); }
      gl.viewport(0, 0, w, h);
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(0, 0, w, h);
      gl.depthMask(true);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      // The camera looks down a little and backs off until the heap it frames fits:
      // this one, or a larger one it is compared with.
      const aspect = w / h, fov = Math.PI / 6, rise = .42;
      const span = Math.max(heap.reach / Math.min(aspect, 1.6), heap.tall * .5 * Math.cos(rise) + heap.reach * Math.sin(rise));
      const d = span / Math.tan(fov / 2) + heap.reach * .35;
      const target = [0, heap.mid, 0], eye = [0, heap.mid + d * Math.sin(rise), d * Math.cos(rise)];
      const vp = viewProjection(eye, target, fov, aspect);
      gl.useProgram(this.gem);
      this.gemAttrs.forEach(bind => bind());
      light(gl, u, 'coin');
      gl.uniformMatrix4fv(u('uVP'), false, vp);
      gl.uniform3fv(u('uEye'), eye);
      gl.uniform1f(u('uSoft'), t * .35);
      gl.uniform1f(u('uGlint'), t * 1.1);
      gl.uniform1f(u('uEdge'), .03);
      const turn = t * .22 + heap.phase, cos = Math.cos(turn), sin = Math.sin(turn);
      for (const stone of heap.stones) {
        const k = grown(stone, real);
        if (k < .002) continue;
        const [x, y, z] = stone.p, drop = (1 - Math.min(1, Math.max(0, (real - stone.born) / .5))) * .9;
        gl.uniformMatrix3fv(u('uR'), false, times(turnY(turn + stone.dir), times(turnX(stone.tilt), turnY(stone.spin + t * stone.speed))));
        gl.uniform3fv(u('uT'), [cos * x + sin * z, y + drop + heap.lift, -sin * x + cos * z]);
        gl.uniform1f(u('uS'), stone.s * k);
        gl.drawArrays(gl.TRIANGLES, 0, shape.count);
      }
      this.gemAttrs.forEach(bind => bind.off());
      gl.useProgram(this.spark);
      this.sparkAttrs.forEach(bind => bind());
      gl.uniform3fv(s('uSparkA'), KINDS.coin.sparks[0]);
      gl.uniform3fv(s('uSparkB'), KINDS.coin.sparks[1]);
      gl.depthMask(false);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniformMatrix4fv(s('uVP'), false, vp);
      gl.uniform1f(s('uTime'), t);
      gl.uniform1f(s('uScale'), h * .5);
      gl.uniform1f(s('uBoost'), 0);
      gl.uniform1f(s('uOrbit'), heap.own * .95);
      gl.uniform1f(s('uLift'), heap.ownMid + heap.lift + .15);
      gl.drawArrays(gl.POINTS, 0, this.sparks);
      this.sparkAttrs.forEach(bind => bind.off());
      gl.disable(gl.SCISSOR_TEST);
    }
  }

  let shared, heaps = null, raf = 0;
  // The stones of the page: all of them, those drawn as they turn, the wallet's large ones and the heaps.
  const stones = new Map(), live = new Set(), heroes = [], piles = new Map(), shownPiles = new Set();
  // A window over the page covers its stones (motion.js): they stand until it closes.
  const covered = el => document.documentElement.classList.contains('is-covered') && !el.closest('dialog');
  // Getting the graphics stops the page for a moment, so the first stones wait until it has been shown.
  let awake = false;
  const painted = new Promise(done => (window.requestIdleCallback || setTimeout)(done, { timeout: 700 }));
  painted.then(() => {
    awake = true;
    for (const s of stones.values()) if (s.seen) dress(s);
    wake();
  });
  // The hidden canvas is made for the first stone that needs it; where WebGL is missing there is none.
  function camera() {
    if (shared === undefined) try { shared = new Stone(document.createElement('canvas'), false); } catch { shared = null; }
    if (!shared) throw new Error('no WebGL');
    return shared;
  }
  // Without WebGL the drawn picture of the stone shows, and only then does it shine (layout.css).
  function flat(el) {
    el.classList.add('is-flat');
    document.documentElement.classList.add('flat-coins');
  }
  const ready = el => { if (!el.classList.contains('is-ready')) el.classList.add('is-ready'); };
  function measure(el, canvas) {
    const box = el.getBoundingClientRect();
    const size = Math.max(16, Math.round(Math.max(box.width, box.height) * ratio()));
    if (canvas.width !== size) canvas.width = canvas.height = size;
    return size;
  }
  // A stone's own canvas takes the frame of the hidden one.
  function canvasOf(s) {
    if (!s.canvas) {
      s.canvas = document.createElement('canvas');
      s.pen = s.canvas.getContext('2d');
      s.el.prepend(s.canvas);
    }
    const wide = s.canvas.width;
    if (measure(s.el, s.canvas) !== wide) s.drawn = false;
  }
  function copy(s) {
    const { width, height } = s.canvas;
    s.pen.clearRect(0, 0, width, height);
    s.pen.drawImage(shared.canvas, 0, 0, width, height);
    s.drawn = true;
    ready(s.el);
  }

  // A film is half a turn of a stone together with its glow: FRAMES pictures in rows of WIDE, each
  // ROOMY times as wide as the stone. It is shot once, row by row, and the browser keeps it, so the
  // next page plays it at once. SIZES are the widths of stones, in points of the page, that have a
  // film; a larger stone is drawn as it turns.
  const FRAMES = 80, WIDE = 10, ROOMY = 1.5, TURN = 3490, SIZES = [20, 36], KEPT = 'mcdev-stones-1';
  const REEL = Array.from({ length: FRAMES + 1 }, (_, i) => {
    const at = Math.min(i, FRAMES - 1);
    return { offset: i / FRAMES, easing: 'steps(1, end)', transform: `translate(${-(at % WIDE) * 100 / WIDE}%, ${-Math.floor(at / WIDE) * 100 * WIDE / FRAMES}%)` };
  });
  async function shoot(kind, most, size, bare) {
    await painted;
    const stone = camera(), cell = Math.round(size * ROOMY), film = document.createElement('canvas');
    film.width = cell * WIDE;
    film.height = cell * FRAMES / WIDE;
    const pen = film.getContext('2d'), far = film.width * 2;
    pen.imageSmoothingQuality = 'high';
    // A slow machine gets its page back between the rows.
    let since = performance.now();
    const breath = async () => {
      if (performance.now() - since < 8) return;
      await new Promise(done => setTimeout(done));
      since = performance.now();
    };
    for (let i = 0; i < FRAMES; i += WIDE) {
      await breath();
      stone.row(kind, i, WIDE, FRAMES, size * 2, cell * 2);
      pen.drawImage(stone.canvas, 0, i / WIDE * cell, film.width, cell);
    }
    // The glow alone goes behind the stones: the picture itself stays outside, its shadow falls back in.
    pen.globalCompositeOperation = 'destination-over';
    for (const [colour, reach] of bare ? [] : KINDS[kind].glow) {
      await breath();
      pen.shadowColor = colour;
      pen.shadowBlur = size / most * reach * 2;
      pen.shadowOffsetX = far;
      pen.drawImage(film, -far, 0);
    }
    return film;
  }
  // Where the browser keeps nothing, every page shoots its own.
  async function kept(key) {
    try { return await (await (await caches.open(KEPT)).match('/film/' + key))?.blob(); } catch { return null; }
  }
  async function keep(key, blob) {
    try {
      await (await caches.open(KEPT)).put('/film/' + key, new Response(blob));
      for (const name of await caches.keys()) if (name.startsWith('mcdev-stones-') && name !== KEPT) caches.delete(name);
    } catch {}
  }
  // The rule of a film goes into the page's own sheet: another site's would not let it in.
  const films = new Map(), own = [...document.styleSheets].find(sheet => { try { return sheet.cssRules; } catch { return false; } });
  let busy = Promise.resolve();
  // The name of the class that puts the film on a reel.
  function filmOf(kind, most, size, bare) {
    const key = `${kind}-${most}-${size}${bare ? '-bare' : ''}`;
    if (!films.has(key)) films.set(key, (async () => {
      let blob = await kept(key);
      if (!blob) {
        const film = await (busy = busy.catch(() => {}).then(() => shoot(kind, most, size, bare)));
        blob = await new Promise(done => film.toBlob(done, 'image/webp', .92));
        keep(key, blob);
      }
      const reader = new FileReader();
      await new Promise((done, failed) => { reader.onload = done; reader.onerror = failed; reader.readAsDataURL(blob); });
      const picture = new Image();
      picture.src = reader.result;
      await picture.decode();
      own.insertRule(`.film-${key} > stone-reel { background-image: url(${reader.result}) }`, own.cssRules.length);
      return 'film-' + key;
    })());
    return films.get(key);
  }
  // All reels keep one time, which stands while a window covers the page, so the stones turn together.
  let stood = 0, since = 0;
  const pace = () => reduce.matches ? .6 : 1;
  function play(s) {
    if (!s.turn) return;
    s.box.hidden = !s.seen;
    if (!s.seen || covered(s.el)) s.turn.pause();
    else if (s.turn.playState !== 'running') { s.turn.playbackRate = pace(); s.turn.startTime = stood; }
  }
  async function film(s, wide) {
    // A picture takes whole pixels of the screen, or every second one would be a blur.
    const scale = window.devicePixelRatio || 1, cell = Math.round(wide * ROOMY * scale) / scale;
    const most = SIZES.find(most => wide <= most + .5), size = Math.round(most * Math.min(2, scale)), ask = size + ' ' + cell;
    if (s.ask === ask) return;
    s.ask = ask;
    // While its film is being shot a stone stands still.
    const late = setTimeout(async () => {
      await painted;
      if (s.ask !== ask || s.box) return;
      canvasOf(s);
      const stone = camera();
      stone.canvas.width = stone.canvas.height = s.canvas.width * 2;
      stone.draw(3, 0, 0, 0, s.kind);
      copy(s);
    }, 150);
    // The button «Заработать» gives its stone a glow of its own.
    const name = await filmOf(s.kind, most, size, !!s.el.closest('.earn-button'));
    clearTimeout(late);
    if (s.ask !== ask) return;
    s.canvas?.remove();
    s.canvas = null;
    if (!s.box) {
      s.box = document.createElement('stone-film');
      s.box.append(s.reel = document.createElement('stone-reel'));
      s.el.prepend(s.box);
      s.turn = s.reel.animate(REEL, { duration: TURN, iterations: Infinity });
      s.turn.pause();
    }
    s.box.className = name;
    s.box.style.width = s.box.style.height = cell + 'px';
    s.box.style.left = s.box.style.top = (wide - cell) / 2 + 'px';
    s.reel.style.width = cell * WIDE + 'px';
    s.reel.style.height = cell * FRAMES / WIDE + 'px';
    s.el.classList.add('is-film');
    play(s);
    ready(s.el);
  }
  // A stone goes on film or gets a canvas of its own, by how wide it is now.
  function dress(s) {
    const box = s.el.getBoundingClientRect(), wide = Math.max(box.width, box.height);
    if (wide <= SIZES.at(-1) + .5) {
      live.delete(s);
      film(s, wide).catch(() => flat(s.el));
      play(s);
      return;
    }
    if (!awake) return;
    try { camera(); } catch { flat(s.el); return; }
    canvasOf(s);
    live.add(s);
  }

  // The large stones share one angle and copy the frame of the hidden canvas. Thirty pictures a second
  // are enough for a stone that nobody holds, in one frame with all that draws by itself
  // (frontend/beat.mjs); the wallet's own gets every frame while the machine keeps up.
  let drawn = 0, before = 0, gap = 16;
  // Where the processor draws for the graphics card, each picture of a large stone takes a fifth of a
  // second away from the page. After five late ones in a row the stones stand and try again later: until
  // then only what somebody turns, what grows and what has no picture yet is drawn.
  let slow = 0, tired = false, rest = 20000;
  const turns = {
    stone: s => !covered(s.el) && !(tired && s.drawn),
    heap: el => !covered(el) && !(tired && piles.get(el).until < performance.now()),
    hero: h => h.visible && !covered(h.el) && !(tired && h.drawn && !h.drag && Math.abs(h.speed - .7) < .05),
  };
  function weigh(late) {
    slow = late > 30 ? slow + 1 : 0;
    if (tired || slow < 5) return;
    tired = true;
    setTimeout(() => { tired = false; slow = 0; wake(); }, rest);
    rest *= 3;
  }
  function paint(now) {
    raf = 0;
    const t = now / 1000 * pace(), last = window.mcBeat || 0, due = now <= last || now - last > 26, passed = now - before, start = performance.now();
    if (passed < 200) gap += (passed - gap) * .05;
    before = now;
    if (due) {
      const dt = Math.min(.1, (now - drawn) / 1000), kinds = new Map();
      window.mcBeat = drawn = now;
      for (const s of live) if (turns.stone(s)) kinds.set(s.kind, [...kinds.get(s.kind) || [], s]);
      for (const [kind, list] of kinds) {
        const stone = camera(), size = Math.min(320, Math.max(...list.map(s => s.canvas.width)) * 2);
        if (stone.canvas.width !== size) stone.canvas.width = stone.canvas.height = size;
        stone.draw(t, t * .9, .1 * Math.sin(t * .8), 0, kind);
        list.forEach(copy);
      }
      for (const el of shownPiles) if (turns.heap(el)) framePile(el, piles.get(el), t, now / 1000, dt);
    }
    for (const h of heroes) if (turns.hero(h) && (due || quick(h))) h.frame(t);
    if (due) weigh(Math.max(performance.now() - start, passed < 2000 ? passed - 50 : 0));
    wake(!due);
  }
  const quick = h => h.drag || gap < 24;
  function wake(missed) {
    if (raf) return;
    const shown = heroes.filter(turns.hero);
    if (shown.some(quick)) raf = requestAnimationFrame(paint);
    else if (shown.length || [...live].some(turns.stone) || [...shownPiles].some(turns.heap))
      raf = missed ? requestAnimationFrame(paint) : setTimeout(() => requestAnimationFrame(paint), 21);
  }
  const watch = new IntersectionObserver(entries => {
    for (const { target, isIntersecting, boundingClientRect: { width } } of entries) {
      const s = stones.get(target);
      if (!s) continue;
      s.seen = isIntersecting && width > 0;
      if (s.seen) dress(s);
      else { live.delete(s); play(s); }
    }
    wake();
  }, { rootMargin: '60px' });
  document.addEventListener('coverchange', () => {
    const now = document.timeline.currentTime;
    if (document.documentElement.classList.contains('is-covered')) since = now;
    else stood += now - since;
    for (const s of stones.values()) play(s);
    wake();
  });

  async function hero(el) {
    const canvas = document.createElement('canvas'), stage = el.closest('.crystal-stage') || el;
    stage.classList.add('is-3d');
    el.classList.add('is-3d');
    await painted;
    let stone;
    try { stone = new Stone(canvas, true, kindOf(el)); } catch {
      stage.classList.remove('is-3d');
      el.classList.remove('is-3d');
      flat(el);
      return;
    }
    const h = { el, visible: false, yaw: 0, pitch: 0, speed: .7, drag: null, boost: 0, last: 0 };
    h.frame = t => {
      const dt = Math.min(.05, t - (h.last || t));
      h.last = t;
      measure(canvas, canvas);
      if (!h.drag) { h.speed += (.7 - h.speed) * Math.min(1, dt * 1.6); h.yaw += h.speed * dt; h.pitch *= 1 - Math.min(1, dt * 2); }
      h.boost = Math.max(0, h.boost - dt * 1.3);
      stone.draw(t, h.yaw, h.pitch + .08 * Math.sin(t * .7), h.boost);
      h.drawn = true;
      ready(el);
    };
    // Dragging turns the stone; letting go keeps the spin and slows it back down.
    stage.addEventListener('pointerdown', e => {
      h.drag = { x: e.clientX, y: e.clientY, t: performance.now() };
      h.boost = 1;
      stage.setPointerCapture(e.pointerId);
    });
    stage.addEventListener('pointermove', e => {
      if (!h.drag) return;
      const now = performance.now(), dx = e.clientX - h.drag.x, dy = e.clientY - h.drag.y;
      h.yaw += dx * .014;
      h.pitch = Math.max(-.6, Math.min(.6, h.pitch + dy * .01));
      h.speed = dx * .014 / Math.max(.008, (now - h.drag.t) / 1000);
      h.drag = { x: e.clientX, y: e.clientY, t: now };
      wake();
    });
    const release = () => { h.drag = null; h.speed = Math.max(-14, Math.min(14, h.speed)); };
    stage.addEventListener('pointerup', release);
    stage.addEventListener('pointercancel', release);
    el.prepend(canvas);
    heroes.push(h);
    new IntersectionObserver(([e]) => { h.visible = e.isIntersecting; wake(); }).observe(stage);
  }

  // A heap follows its data-pile: stones grow in at the foot or shrink away.
  function setPile(el, heap, first) {
    const n = Math.max(1, Math.min(24, parseInt(el.dataset.pile, 10) || 1)), real = performance.now() / 1000;
    for (let i = 0; i < Math.max(n, heap.stones.length); i++) {
      const stone = heap.stones[i];
      if (i < n) {
        if (!stone) heap.stones[i] = { ...stoneAt(i), born: first ? -9 : real + Math.max(0, i - heap.count) * .06, gone: 0 };
        else if (stone.gone) { stone.gone = 0; stone.born = real; }
      } else if (stone && !stone.gone) stone.gone = real;
    }
    heap.count = n;
    heap.fit = Math.max(0, Math.min(24, parseInt(el.dataset.pileFit, 10) || 0));
    heap.until = performance.now() + 2500;
    wake();
  }
  function framePile(el, heap, t, real, dt) {
    const box = el.getBoundingClientRect(), w = Math.min(960, Math.round(box.width * ratio())), h = Math.min(960, Math.round(box.height * ratio()));
    if (w < 2 || h < 2) return;
    if (heap.canvas.width !== w || heap.canvas.height !== h) { heap.canvas.width = w; heap.canvas.height = h; }
    // The camera frames the larger of this heap and the one it is compared with; a
    // smaller heap is lowered to stand on the larger one's floor.
    const own = reachOf(heap.count), view = reachOf(Math.max(heap.count, heap.fit)), k = heap.seen ? Math.min(1, dt * 5) : 1;
    const goal = { reach: view.reach, mid: view.mid, tall: view.tall, own: own.reach, ownMid: own.mid, lift: view.mid - view.tall / 2 - (own.mid - own.tall / 2) };
    for (const key in goal) heap[key] += (goal[key] - heap[key]) * k;
    if (heaps === null) try { heaps = new Heaps(); } catch { heaps = false; }
    if (!heaps) {
      shownPiles.delete(el);
      heap.canvas.remove();
      el.classList.remove('is-3d');
      flat(el);
      return;
    }
    heap.seen = true;
    while (heap.stones.length > heap.count && heap.stones.at(-1).gone && real - heap.stones.at(-1).gone > .3) heap.stones.pop();
    heaps.draw(w, h, heap, t, real);
    heap.ctx.clearRect(0, 0, w, h);
    heap.ctx.drawImage(heaps.canvas, 0, heaps.canvas.height - h, w, h, 0, 0, w, h);
    ready(el);
  }
  const watchPiles = new IntersectionObserver(entries => {
    for (const e of entries) if (e.isIntersecting && e.boundingClientRect.width > 0) {
      shownPiles.add(e.target);
      const heap = piles.get(e.target);
      if (!heap.seen) heap.until = performance.now() + 2500;
    } else shownPiles.delete(e.target);
    wake();
  });
  function attachPile(el) {
    if (piles.has(el) || el.classList.contains('is-flat')) return;
    if (heaps === false) { flat(el); return; }
    const canvas = document.createElement('canvas');
    el.prepend(canvas);
    el.classList.add('is-3d');
    const heap = { canvas, ctx: canvas.getContext('2d'), stones: [], count: 0, fit: 0, seen: false, reach: 0, mid: 0, tall: 0, own: 0, ownMid: 0, lift: 0, phase: piles.size * 1.9 };
    piles.set(el, heap);
    setPile(el, heap, true);
    watchPiles.observe(el);
    new MutationObserver(() => setPile(el, heap, false)).observe(el, { attributes: true, attributeFilter: ['data-pile', 'data-pile-fit'] });
  }

  function attach(el) {
    if (stones.has(el) || el.classList.contains('is-3d') || el.classList.contains('is-flat')) return;
    if (el.closest('.crystal-stage')) { hero(el); return; }
    const s = { el, kind: kindOf(el), seen: false };
    el.classList.add('is-3d');
    stones.set(el, s);
    watch.observe(el);
    // Pointing at a balance spins its crystal quickly for a moment.
    el.closest('a,button')?.addEventListener('pointerenter', () => {
      if (s.turn?.playState !== 'running') return;
      s.turn.updatePlaybackRate(6.5);
      clearTimeout(s.calm);
      s.calm = setTimeout(() => s.turn.updatePlaybackRate(pace()), 900);
    });
  }
  const scan = root => {
    root.querySelectorAll?.('.coin:not(.is-3d):not(.is-flat)').forEach(attach);
    root.querySelectorAll?.('.crystal-pile:not(.is-3d):not(.is-flat)').forEach(attachPile);
  };
  scan(document);
  new MutationObserver(records => {
    for (const r of records) for (const n of r.addedNodes) {
      if (n.nodeType !== 1) continue;
      if (n.matches('.coin')) attach(n); else if (n.matches('.crystal-pile')) attachPile(n); else scan(n);
    }
  }).observe(document.body, { childList: true, subtree: true });
  reduce.addEventListener?.('change', () => { for (const s of stones.values()) if (s.turn) s.turn.updatePlaybackRate(pace()); wake(); });
  addEventListener('resize', () => {
    for (const s of stones.values()) if (s.seen) dress(s);
    for (const h of heroes) h.drawn = false;
    for (const heap of piles.values()) heap.until = performance.now() + 300;
    wake();
  });
})();
