// Made of ../film-gl.js by "go run ./cmd/words launcher": change that file, not this one.
// Draws the pictures of a film on the graphics card: layers with their place and look, the
// passages from one part to the next and the effects over everything. The editor shows a film
// with it and writes the finished file with the same code, so both are the same picture.
//
// Every texture has its first row at the top, those drawn here as well; only the last step
// turns the picture over for the screen.
(() => {
  'use strict';
  const HEAD = `#version 300 es
precision highp float;
precision highp int;
`;
  // No other shader here may have a value of this name: a phone does not link two of one name.
  const QUAD = `${HEAD}in vec2 quad;
uniform mat3 place;
uniform vec4 crop;
out vec2 uv;
out vec2 at;
void main() {
  at = quad;
  uv = crop.xy + quad * crop.zw;
  gl_Position = vec4((place * vec3(quad, 1.)).xy, 0., 1.);
}`;
  const COMMON = `
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
}
float grey(vec3 c) { return dot(c, vec3(.2126, .7152, .0722)); }
vec2 turned(vec2 v, float a) { float s = sin(a), c = cos(a); return vec2(c * v.x - s * v.y, s * v.x + c * v.y); }
`;

  // One layer: a picture of a film, a file of the player, words or a banner. Colours are changed
  // here and not in a pass of their own, so a layer costs one draw whatever is done to it.
  const LAYER = `${HEAD}in vec2 uv;
in vec2 at;
uniform sampler2D img, img2;
uniform float blend, alpha, corner, soft, gone, power;
uniform vec4 light, tone;
uniform vec3 dark, bright;
uniform vec4 key;
uniform vec2 size, dot1;
uniform bool plain;
out vec4 o;
${COMMON}
vec4 take(vec2 u) { return blend > 0. ? mix(texture(img, u), texture(img2, u), blend) : texture(img, u); }
void main() {
  vec4 c = take(uv);
  if (plain) { o = c * alpha; return; }
  if (c.a > 0.) c.rgb /= c.a;
  if (key.a > 0.) {
    // Colour alone decides, so shadows on a green wall go with it.
    vec2 d = vec2(c.b - grey(c.rgb), c.r - grey(c.rgb)) - vec2(key.b - grey(key.rgb), key.r - grey(key.rgb));
    float keep = smoothstep(key.a, key.a + soft + .001, length(d));
    float spill = max(0., dot(normalize(key.rgb + .001), c.rgb) - grey(c.rgb)) * (1. - keep);
    c.rgb = mix(c.rgb, vec3(grey(c.rgb)), min(1., spill * 4.));
    c.a *= keep;
  }
  if (tone.w != 0.) {
    vec3 near = (take(uv + vec2(dot1.x, 0)).rgb + take(uv - vec2(dot1.x, 0)).rgb + take(uv + vec2(0, dot1.y)).rgb + take(uv - vec2(0, dot1.y)).rgb) * .25;
    c.rgb += (c.rgb - near) * tone.w * 1.6;
  }
  c.rgb *= exp2(light.x);
  c.rgb *= vec3(1. + .2 * tone.x + .08 * tone.y, 1. + .03 * tone.x - .08 * tone.y, 1. - .22 * tone.x + .08 * tone.y);
  c.rgb = (c.rgb - .5) * (1. + light.y) + .5;
  float g = grey(c.rgb);
  c.rgb = mix(vec3(g), c.rgb, 1. + light.z);
  c.rgb += dark * (1. - smoothstep(0., .6, g)) + bright * smoothstep(.4, 1., g);
  c.rgb = mix(c.rgb, c.rgb * .8 + .14, light.w);
  c.rgb = clamp(c.rgb, 0., 1.);
  if (tone.z > 0.) c.rgb *= 1. - tone.z * smoothstep(.35, .85, length((at - .5) * vec2(1., 1.1)));
  vec2 q = abs(at - .5) * size - size * .5 + corner;
  if (corner > 0.) c.a *= 1. - smoothstep(-.7, .7, length(max(q, 0.)) - corner);
  // It crumbles into blocks.
  if (gone > 0.) c.a *= step(gone, hash(floor(at * size / max(6., min(size.x, size.y) / 14.)) + 3.) * .98 + .01);
  o = vec4(c.rgb * c.a, c.a) * alpha;
}`;
  // A video is made of brightness for each dot and two colours for each four of them (NV12, BT.709, the
  // usual narrow range). Programs differ in how they do that for a canvas, and some players show such a
  // film pale, so it is done here: the colours of a file are the same whatever made it. Four numbers go
  // into one dot; the colours stand with the left dots, as players expect.
  const NUMBERS = `${HEAD}uniform sampler2D img;
uniform vec2 full;
out vec4 o;
vec3 dot3(float x, float y) { return texture(img, vec2(x, y) / full).rgb; }
float bright(vec3 c) { return dot(c, vec3(.2126, .7152, .0722)); }
vec2 colour(float x, float y) {
  vec3 c = (dot3(x * 2., y * 2. + 1.) + dot3(x * 2. + 1., y * 2. + 1.)) * .5;
  float l = bright(c);
  return vec2((c.b - l) / 1.8556, (c.r - l) / 1.5748) * 224. / 255. + 128. / 255.;
}
void main() {
  vec2 p = floor(gl_FragCoord.xy);
  if (p.y < full.y) {
    float x = p.x * 4. + .5, y = p.y + .5;
    o = vec4(bright(dot3(x, y)), bright(dot3(x + 1., y)), bright(dot3(x + 2., y)), bright(dot3(x + 3., y))) * 219. / 255. + 16. / 255.;
  } else o = vec4(colour(p.x * 2., p.y - full.y), colour(p.x * 2. + 1., p.y - full.y));
}`;
  const BLUR = `${HEAD}in vec2 uv;
in vec2 at;
uniform sampler2D img;
uniform vec2 dot1;
out vec4 o;
void main() {
  vec4 s = texture(img, uv) * .1964;
  s += (texture(img, uv + dot1 * 1.411) + texture(img, uv - dot1 * 1.411)) * .2969;
  s += (texture(img, uv + dot1 * 3.294) + texture(img, uv - dot1 * 3.294)) * .0945;
  s += (texture(img, uv + dot1 * 5.176) + texture(img, uv - dot1 * 5.176)) * .0104;
  o = s;
}`;
  const PASS = body => `${HEAD}in vec2 uv;
in vec2 at;
uniform sampler2D a, b;
uniform float p, t, k, wide;
uniform vec2 dir, dot1;
uniform vec3 tint;
out vec4 o;
${COMMON}
vec4 A(vec2 u) { return texture(a, u); }
vec4 B(vec2 u) { return texture(b, u); }
float soft(float x) { return x * x * (3. - 2. * x); }
// Centre of the picture and even in both directions.
vec2 mid(vec2 u) { return (u - .5) * vec2(wide, 1.); }
vec2 back(vec2 v) { return v / vec2(wide, 1.) + .5; }
// A small thing that falls or rises: one in each cell of a grid.
float bits(vec2 u, float cells, vec2 go, float r, float many) {
  vec2 g = vec2(u.x * wide, u.y) * cells - go * t, i = floor(g), f = fract(g) - .5;
  float h = hash(i);
  if (h > many) return 0.;
  vec2 d = abs(f - (vec2(hash(i + 7.), hash(i + 13.)) - .5) * .6);
  return step(max(d.x, d.y), r * (.5 + .5 * hash(i + 21.)));
}
${body}`;
  const main = line => `void main() { ${line} o.a = 1.; }`;
  const trail = (f, n = 12) => `vec4 s = vec4(0); for (int i = 0; i < ${n}; i++) { float q = (float(i) + hash(uv * 900. + t)) / ${n}. - .5; s += ${f}; } o = s / ${n}.;`;

  // From one part to the next: a is the one that goes, b the one that comes, p runs from 0 to 1.
  const PASSAGES = {
    fade: ['Dissolving', main('o = mix(A(uv), B(uv), soft(p));')],
    dip: ['Through a color', main('o = p < .5 ? mix(A(uv), vec4(tint, 1), soft(p * 2.)) : mix(vec4(tint, 1), B(uv), soft(p * 2. - 1.));'), { tint: '#000000' }],
    flash: ['Flash', main('o = mix(A(uv), B(uv), step(.5, p)) + vec4(vec3(exp(-pow((p - .5) * 5., 2.))), 0) * 1.1;')],
    slide: ['Dolly', main('float e = 1. - pow(1. - p, 3.); vec2 u = uv + dir * (1. - e); bool in1 = all(greaterThanEqual(u, vec2(0))) && all(lessThanEqual(u, vec2(1))); o = in1 ? B(u) : A(uv + dir * -.25 * e) * (1. - .5 * e);'), { dir: 'left' }],
    push: ['Slide', main('float e = soft(p); vec2 u = uv - dir * e; bool in1 = all(greaterThanEqual(u, vec2(0))) && all(lessThanEqual(u, vec2(1))); o = in1 ? A(u) : B(u + dir);'), { dir: 'left' }],
    wipe: ['Wipe', main('float x = dot(uv - .5, -dir) + .5, e = p * 1.1 - .05; o = mix(B(uv), A(uv), smoothstep(e - .03, e + .03, x));'), { dir: 'left' }],
    doors: ['Doors', main('float e = soft(p) * .5; vec2 n = abs(dir); float x = dot(uv - .5, n); vec2 u = uv - n * sign(x) * e; o = abs(x) < e ? B(uv) * (.5 + .5 * soft(p)) : A(u) * (1. - .55 * p * step(abs(x), e + .012));'), { dir: 'left' }],
    whip: ['Lunge', main(`float e = soft(p), v = 1.6 * p * (1. - p); ${trail('p < .5 ? A(uv - dir * (e + q * v)) : B(uv - dir * (e - 1. + q * v))', 16)}`), { dir: 'left' }],
    zoom: ['Zoom', main(`float e = p < .5 ? p * p * 2. : 1. - 2. * (1. - p) * (1. - p), v = .5 * p * (1. - p); ${trail('p < .5 ? A((uv - .5) * (1. - e * .9 + q * v) + .5) : B((uv - .5) * (1.9 - e * .9 + q * v) + .5)', 14)}`)],
    spin: ['Rotation', main(`float e = p < .5 ? p * p * 2. : 1. - 2. * (1. - p) * (1. - p), v = 1.4 * p * (1. - p); ${trail('p < .5 ? A(back(turned(mid(uv), (e + q * v) * 2.4) * (1. - e * .5))) : B(back(turned(mid(uv), (e - 1. + q * v) * 2.4) * (1. - (1. - e) * .5)))', 14)}`)],
    blocks: ['Blocks', main('vec2 n = vec2(floor(9. * max(wide, 1.)), floor(9. / min(wide, 1.))), i = floor(uv * n), f = fract(uv * n) - .5; float h = hash(i) * .6 + .4 * (1. - (i.y + .5) / n.y), s = clamp((p * 1.35 - h) / .3, 0., 1.), r = .5 * (1. - pow(1. - s, 3.)); float m = max(abs(f.x), abs(f.y)); o = m < r ? B(uv) * (1. + (s < 1. ? .35 * step(r - .07, m) * sign(-f.x - f.y) : 0.)) : A(uv);')],
    pixel: ['Pixels', main('float s = 1. - abs(p - .5) * 2., n = mix(400., 14., pow(s, .5)); vec2 g = vec2(n * wide, n), u = (floor(uv * g) + .5) / g; u = s < .03 ? uv : u; o = mix(A(u), B(u), smoothstep(.42, .58, p));')],
    portal: ['Portal', main('vec2 m = mid(uv); float d = length(m), s = sin(p * 3.14159), w = s * s * 5. * exp(-d * 2.2); vec2 u = back(turned(m, w) * (1. - .25 * s)); vec3 v = vec3(.42, .1, .85) * s * (.35 + .65 * noise(turned(m, w * 2.) * 9. + t * 2.)); o = mix(A(u), B(u), smoothstep(.35, .65, p + (noise(m * 6.) - .5) * .3)); o.rgb = o.rgb * (1. - .45 * s) + v;')],
    pearl: ['Circle', main('float cell = 26.; vec2 m = mid((floor(uv * vec2(cell * wide, cell)) + .5) / vec2(cell * wide, cell)); float r = pow(p, 1.6) * .62 * length(vec2(wide, 1.)) , d = length(m) - r; o = d < 0. ? B(uv) : A(uv); o.rgb += tint * smoothstep(.05, 0., abs(d)) * (1. - p);'), { tint: '#46e0c8' }],
    glitch: ['Glitch', main('float s = 1. - abs(p - .5) * 2., q = floor(t * 24.), y = floor(uv.y * mix(6., 26., hash(vec2(q, 1.)))); float j = (hash(vec2(y, q)) - .5) * .35 * s * step(.45, hash(vec2(y + 9., q))); vec2 u = uv + vec2(j, 0), c = vec2(.025 * s, 0); o = p < .5 ? vec4(A(u + c).r, A(u).g, A(u - c).b, 1) : vec4(B(u + c).r, B(u).g, B(u - c).b, 1); o.rgb += (hash(uv * 700. + q) - .5) * .25 * s;')],
    burn: ['Lava', main('float n = noise(mid(uv) * 6.) * .6 + noise(mid(uv) * 17.) * .3 + noise(mid(uv) * 40.) * .1, e = p * 1.3 - .15, d = n - e; o = d < 0. ? B(uv) : A(uv) * (1. - .8 * smoothstep(.16, .03, d)); o.rgb += vec3(1., .42, .06) * smoothstep(.07, .0, abs(d - .02)) * 1.5 * step(.001, p) * step(p, .999);')],
  };
  // Over everything below: t is the time since its beginning in seconds, p how much of it has passed, k its power.
  const EFFECTS = {
    shake: ['Shaking', main('vec2 d = vec2(noise(vec2(t * 17., 1.)), noise(vec2(9., t * 19.))) - .5; float r = (noise(vec2(t * 13., 5.)) - .5) * .07 * k; o = A(back(turned(mid(uv), r) * (1. - .1 * k)) + d * .09 * k);')],
    punch: ['Push', main('float e = exp(-t * 6.) * k; vec2 u = (uv - .5) * (1. - .28 * e) + .5; vec2 c = (uv - .5) * .03 * e; o = vec4(A(u + c).r, A(u).g, A(u - c).b, 1);')],
    near: ['Smoothly closer', main('o = A((uv - .5) * (1. - .45 * k * p) + .5);')],
    flash: ['Flash', main('o = A(uv) + vec4(vec3(exp(-t * 7.) * k * 1.4), 0);')],
    lines: ['Speed', main('vec2 m = mid(uv); float a1 = atan(m.y, m.x), d = length(m), n = noise(vec2(a1 * 26., floor(t * 18.) * 7.)); float s = smoothstep(.62, .8, n) * smoothstep(.62 - .3 * k, .95 - .25 * k, d / (.5 * length(vec2(wide, 1.)))); o = mix(A(uv), vec4(1), s * .85);')],
    rgb: ['Color shift', main('vec2 c = (uv - .5) * .05 * k; o = vec4(A(uv + c).r, A(uv).g, A(uv - c).b, 1);')],
    glitch: ['Glitch', main('float q = floor(t * 14.), y = floor(uv.y * mix(5., 30., hash(vec2(q, 1.)))), on = step(.55, hash(vec2(q, 3.))); float j = (hash(vec2(y, q)) - .5) * .22 * k * on * step(.6, hash(vec2(y + 9., q))); vec2 u = uv + vec2(j, 0), c = vec2(.012 * k * (.4 + on), 0); o = vec4(A(u + c).r, A(u).g, A(u - c).b, 1); o.rgb += (hash(uv * 700. + q) - .5) * .1 * k;')],
    pixel: ['Pixels', main('float n = mix(220., 22., sqrt(k)); vec2 g = vec2(floor(n * wide), floor(n)); o = A((floor(uv * g) + .5) / g);')],
    blur: ['Blur', main('vec4 s = vec4(0); float w = 0.; for (int i = 0; i < 48; i++) { float r = sqrt((float(i) + .5) / 48.), g = float(i) * 2.39996 + hash(uv * 500.) * 6.283; s += A(uv + vec2(cos(g) / wide, sin(g)) * r * .05 * k); w += 1.; } o = s / w;')],
    focus: ['Focus', main('float f = smoothstep(.18, .75, length(mid(uv) / vec2(max(wide, 1.), 1. / min(wide, 1.)))) * k; vec4 s = vec4(0); for (int i = 0; i < 32; i++) { float r = sqrt((float(i) + .5) / 32.), g = float(i) * 2.39996 + hash(uv * 500.) * 6.283; s += A(uv + vec2(cos(g) / wide, sin(g)) * r * .045 * f); } o = s / 32. * (1. - .35 * f);')],
    grey: ['No color', main('vec4 c = A(uv); o = vec4(mix(c.rgb, vec3(grey(c.rgb)), k), 1);')],
    invert: ['Negative', main('vec4 c = A(uv); o = vec4(mix(c.rgb, 1. - c.rgb, k), 1);')],
    edges: ['Dark edges', main('o = A(uv) * (1. - k * smoothstep(.3, .85, length(uv - .5)));')],
    bars: ['Movies', main('float h = .13 * k * min(1., min(t, max(0., (1. - p)) * t / max(p, .001)) * 3.); o = A(uv) * step(h, uv.y) * step(uv.y, 1. - h);')],
    tape: ['Cassette', main('float q = floor(t * 30.); vec2 u = uv; u.x += (noise(vec2(uv.y * 40., q)) - .5) * .008 * k + (noise(vec2(uv.y * 3., t * 2.)) - .5) * .012 * k; float bar = smoothstep(.06, 0., abs(uv.y - fract(1.1 - t * .22))); u.x += bar * .03 * k * (hash(vec2(floor(uv.y * 240.), q)) - .3); vec2 c = vec2(.006 * k, 0); vec3 v = vec3(A(u + c).r, A(u).g, A(u - c).b); v = mix(v, vec3(grey(v)) * .4 + v * .62 + vec3(.02, .01, .05), k); v += (hash(uv * 800. + q) - .5) * .12 * k + bar * .1 * k; v *= 1. - .12 * k * step(.5, fract(uv.y * 240.)); o = vec4(v, 1);')],
    rewind: ['Seek', main('float q = floor(t * 25.); float b1 = step(.72, noise(vec2(uv.y * 7. + t * 9., q * .3))); vec2 u = uv + vec2((hash(vec2(floor(uv.y * 160.), q)) - .5) * .16 * b1 * k + (noise(vec2(uv.y * 5., t * 8.)) - .5) * .03 * k, 0); vec3 v = vec3(A(u + vec2(.01 * k, 0)).r, A(u).g, A(u - vec2(.01 * k, 0)).b); v = mix(v, vec3(grey(v)), .45 * k) + b1 * .22 * k * hash(uv * 600. + q); o = vec4(v, 1);')],
    old: ['Old film', main('float q = floor(t * 16.); vec2 u = uv + (vec2(hash(vec2(q, 1.)), hash(vec2(q, 2.))) - .5) * .006 * k; vec3 c = A(u).rgb; vec3 s = vec3(grey(c)) * vec3(1.08, .94, .72); float line = smoothstep(.0016, 0., abs(uv.x - hash(vec2(floor(q / 5.), 4.)))) * step(.5, hash(vec2(q, 5.))); c = mix(c, s * (.93 + .14 * hash(vec2(q, 3.))) + (hash(uv * 500. + q) - .5) * .16 + line * .3, k); o = vec4(c * (1. - .5 * k * smoothstep(.35, .8, length(uv - .5))), 1);')],
    portal: ['Portal', main('vec2 m = mid(uv), w = vec2(noise(m * 5. + vec2(t * .9, 0)), noise(m * 5. + vec2(4., t * .8))) - .5; vec4 c = A(uv + w * .06 * k); float n = noise(m * 7. + w * 5. + vec2(0, t)); o = vec4(mix(c.rgb, c.rgb * vec3(.75, .45, 1.15) + vec3(.32, .05, .6) * n, .75 * k), 1);')],
    water: ['Underwater', main('vec2 w = vec2(sin(uv.y * 16. + t * 2.6), cos(uv.x * 13. + t * 2.1)); vec3 c = A(uv + w * .009 * k).rgb; vec2 m = mid(uv) * 5.; float s = pow(1. - abs(noise(m + t * .7) - noise(m * 1.3 - t * .6)), 9.); o = vec4(mix(c, c * vec3(.45, .75, 1.05) + vec3(.06, .16, .22) * s, k), 1);')],
    snow: ['Snow', main('vec3 c = A(uv).rgb; vec2 u = uv + vec2(sin(t * .8 + uv.y * 5.) * .012, 0); float s = bits(u, 9., vec2(.4, 2.2), .09, .55 * k) * .95 + bits(u + 3., 16., vec2(-.3, 2.6), .1, .55 * k) * .7 + bits(u + 9., 27., vec2(.2, 3.1), .1, .5 * k) * .45; o = vec4(mix(c, vec3(.96, .98, 1), min(s, 1.)), 1);')],
    embers: ['Sparks', main('vec3 c = A(uv).rgb * (1. - .12 * k); vec2 u = uv + vec2(sin(t * 1.7 + uv.y * 9.) * .012, 0); float s = bits(u, 11., vec2(.3, -2.4), .07, .5 * k) + bits(u + 5., 19., vec2(-.5, -3.6), .09, .5 * k) + bits(u + 11., 31., vec2(.4, -5.), .11, .45 * k) * .8; o = vec4(mix(c, vec3(1., .62, .16) * (.8 + .35 * sin(t * 20. + uv.x * 40.)), min(s, 1.) * smoothstep(-.25, .45, uv.y)), 1);')],
    rain: ['Rain', main('vec3 c = A(uv).rgb * mix(vec3(1), vec3(.78, .84, .94), k); vec2 g = vec2(uv.x * wide * 46. + uv.y * 3., uv.y * 3.2 - t * 6. - hash(vec2(floor(uv.x * wide * 46. + uv.y * 3.), 2.)) * 9.); float h = hash(floor(g)), l = step(abs(fract(g.x) - .5), .07) * step(fract(g.y), .45) * step(h, .5 * k); o = vec4(c + vec3(.5, .62, .8) * l * .55, 1);')],
    night: ['Night Vision', main('vec3 c = A(uv).rgb; float g = pow(grey(c), .62) * 1.25; vec3 n = vec3(.25, .85, 1.) * g + (hash(uv * 600. + floor(t * 24.)) - .5) * .12; n *= .9 + .1 * step(.5, fract(uv.y * 200.)); o = vec4(mix(c, n * (1. - .6 * smoothstep(.3, .62, length(mid(uv)) / max(wide, 1.))), k), 1);')],
    mirror: ['Mirror', main('o = A(vec2(uv.x < .5 ? uv.x : 1. - uv.x, uv.y)) * k + A(uv) * (1. - k);')],
  };
  // Looks of a part: numbers that are added to those the player sets.
  const FILTERS = {
    lush: ['Rich', { colour: 0.38, contrast: 0.1, light: 0.05 }],
    cinema: ['Movies', { contrast: 0.16, colour: -0.05, dark: [-0.03, 0.02, 0.07], bright: [0.08, 0.03, -0.06], vignette: 0.3 }],
    warm: ['Sunset', { warm: 0.45, colour: 0.15, bright: [0.07, 0.02, -0.04], light: 0.03 }],
    cold: ['Winter', { warm: -0.45, colour: -0.08, light: 0.08, bright: [0, 0.02, 0.05] }],
    nether: ['The Nether', { warm: 0.55, contrast: 0.22, colour: 0.12, dark: [0.08, -0.01, -0.03], vignette: 0.4 }],
    end: ['The End', { tint: 0.6, warm: -0.15, contrast: 0.12, dark: [0.05, 0, 0.09], vignette: 0.35 }],
    night: ['Night', { light: -0.45, warm: -0.35, colour: -0.2, contrast: 0.08, dark: [0, 0.01, 0.06] }],
    soft: ['Soft', { fade: 0.55, colour: -0.12, contrast: -0.08, warm: 0.1 }],
    clear: ['Crisp', { sharp: 0.55, contrast: 0.14, colour: 0.12 }],
    grey: ['B&W', { colour: -1, contrast: 0.22, vignette: 0.25 }],
    old: ['Sepia', { colour: -0.8, dark: [0.07, 0.03, -0.02], bright: [0.09, 0.02, -0.12], fade: 0.3, vignette: 0.35 }],
    acid: ['Acid', { colour: 0.95, contrast: 0.24, tint: -0.25 }],
  };
  const LOOKS = ['light', 'contrast', 'colour', 'warm', 'tint', 'sharp', 'vignette', 'fade'];
  const DIRS = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
  const rgb = text => [1, 3, 5].map(i => parseInt(String(text || '#000000').slice(i, i + 2), 16) / 255 || 0);

  /** All that changes the colours of a part, as numbers: its filter and what the player has set by hand. */
  function look(part) {
    const set = part.look || {}, filter = FILTERS[set.filter]?.[1], power = set.power ?? 1, out = { dark: [0, 0, 0], bright: [0, 0, 0] };
    for (const name of LOOKS) out[name] = (set[name] || 0) + (filter?.[name] || 0) * power;
    for (const name of ['dark', 'bright']) if (filter?.[name]) out[name] = filter[name].map(x => x * power);
    return out;
  }

  class Painter {
    constructor(canvas) {
      this.canvas = canvas;
      const gl = this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: true, powerPreference: 'high-performance' });
      if (!gl) throw Error('The graphics card cannot do what the editor needs: update its driver');
      this.programs = new Map();
      this.textures = new Map();
      this.w = this.h = 0;
      this.setUp();
      canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; });
      canvas.addEventListener('webglcontextrestored', () => {
        this.lost = false;
        this.programs.clear();
        this.textures.clear();
        this.setUp();
        this.w = 0;
        this.onBack?.();
      });
    }
    setUp() {
      const gl = this.gl;
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      this.targets = null;
      this.small = null;
      this.sheet = null;
    }
    program(name, text) {
      let p = this.programs.get(name);
      if (p) return p;
      const gl = this.gl, made = gl.createProgram();
      for (const [kind, code] of [[gl.VERTEX_SHADER, QUAD], [gl.FRAGMENT_SHADER, text]]) {
        const shader = gl.createShader(kind);
        gl.shaderSource(shader, code);
        gl.compileShader(shader);
        gl.attachShader(made, shader);
        gl.deleteShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) throw Error(`${name}: ${gl.getShaderInfoLog(shader)}`);
      }
      gl.bindAttribLocation(made, 0, 'quad');
      gl.linkProgram(made);
      if (!gl.getProgramParameter(made, gl.LINK_STATUS) && !gl.isContextLost()) throw Error(`${name}: ${gl.getProgramInfoLog(made)}`);
      p = { made, at: new Map() };
      const n = gl.getProgramParameter(made, gl.ACTIVE_UNIFORMS) || 0;
      for (let i = 0; i < n; i++) {
        const u = gl.getActiveUniform(made, i);
        p.at.set(u.name, [gl.getUniformLocation(made, u.name), u.type]);
      }
      this.programs.set(name, p);
      return p;
    }
    use(name, text, values) {
      const gl = this.gl, p = this.program(name, text);
      gl.useProgram(p.made);
      let unit = 0;
      for (const [key, [where, type]] of p.at) {
        const v = values[key];
        if (type === gl.SAMPLER_2D) {
          gl.activeTexture(gl.TEXTURE0 + unit);
          gl.bindTexture(gl.TEXTURE_2D, v || this.none());
          gl.uniform1i(where, unit++);
        } else if (type === gl.FLOAT) gl.uniform1f(where, v ?? 0);
        else if (type === gl.BOOL || type === gl.INT) gl.uniform1i(where, v ? Number(v) : 0);
        else if (type === gl.FLOAT_VEC2) gl.uniform2fv(where, v || [0, 0]);
        else if (type === gl.FLOAT_VEC3) gl.uniform3fv(where, v || [0, 0, 0]);
        else if (type === gl.FLOAT_VEC4) gl.uniform4fv(where, v || [0, 0, 0, 0]);
        else gl.uniformMatrix3fv(where, false, v);
      }
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    none() {
      return this.nothing && this.gl.isTexture(this.nothing) ? this.nothing : (this.nothing = this.fresh(1, 1, new Uint8Array(4)));
    }
    fresh(w, h, data = null) {
      const gl = this.gl, texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
      for (const [name, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, name, v);
      return texture;
    }
    target(w, h) {
      const gl = this.gl, texture = this.fresh(w, h), frame = gl.createFramebuffer();
      // What a shake or a turn brings in from beyond the edge is the picture itself again, and no stripes.
      for (const name of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, name, gl.MIRRORED_REPEAT);
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
      return { texture, frame, w, h };
    }
    drop(target) {
      this.gl.deleteFramebuffer(target.frame);
      this.gl.deleteTexture(target.texture);
    }
    onto(target) {
      this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, target?.frame || null);
      this.gl.viewport(0, 0, target?.w || this.w, target?.h || this.h);
    }
    /** The picture is so big from now on. */
    size(w, h) {
      if (this.w === w && this.h === h && this.targets) return;
      Object.assign(this.canvas, { width: w, height: h });
      this.w = w;
      this.h = h;
      this.targets?.forEach(t => this.drop(t));
      this.small?.forEach(t => this.drop(t));
      this.targets = [0, 1, 2].map(() => this.target(w, h));
      const s = 10;
      this.small = [0, 1].map(() => this.target(Math.max(8, Math.round(w / s)), Math.max(8, Math.round(h / s))));
    }
    /** A picture as a texture. It is taken again only when it is another one than before. */
    texture(key, image, of = image) {
      const gl = this.gl;
      let t = this.textures.get(key);
      if (!t) this.textures.set(key, t = { texture: this.fresh(1, 1), of: null });
      t.used = this.turn;
      if (t.of !== of) {
        gl.bindTexture(gl.TEXTURE_2D, t.texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
        t.of = of;
      }
      return t.texture;
    }
    has(key, of) { return this.textures.get(key)?.of === of; }
    /** Begins a picture of the film. */
    begin(back) {
      this.turn = (this.turn || 0) + 1;
      this.at = 0;
      this.clear(0, back);
      this.gl.disable(this.gl.BLEND);
    }
    clear(i, back) {
      this.onto(this.targets[i]);
      this.gl.clearColor(...rgb(back), 1);
      this.gl.clear(this.gl.COLOR_BUFFER_BIT);
    }
    // From a square of 1 by 1 to where it stands: its middle, its size and its turn, in dots of the film.
    place({ x, y, w, h, turn = 0, flip = false, tilt = 0 }, target) {
      const s = Math.sin(turn), c = Math.cos(turn), W = 2 / (target?.w || this.w), H = 2 / (target?.h || this.h), f = flip ? -1 : 1;
      const ax = w * f * c, ay = w * f * s, bx = -h * s + h * tilt * c, by = h * c;
      return [ax * W, ay * H, 0, bx * W, by * H, 0, (x - (ax + bx) / 2) * W - 1, (y - (ay + by) / 2) * H - 1, 1];
    }
    /** Draws a layer: `of` are its texture, where it stands and how it looks. */
    layer(of, onto = this.at) {
      const gl = this.gl, l = of.look || {}, target = typeof onto === 'number' ? this.targets[onto] : onto;
      this.onto(target);
      gl.enable(gl.BLEND);
      this.use('layer', LAYER, {
        img: of.texture, img2: of.next, blend: of.next ? of.blend : 0, plain: !!of.plain, place: this.place(of, target), crop: of.crop || [0, 0, 1, 1], alpha: of.alpha ?? 1,
        light: [l.light || 0, l.contrast || 0, l.colour || 0, l.fade || 0], tone: [l.warm || 0, l.tint || 0, l.vignette || 0, l.sharp || 0], dark: l.dark, bright: l.bright,
        key: of.key ? [...rgb(of.key.colour), of.key.near ?? 0.18] : null, soft: of.key?.soft ?? 0.12, size: [Math.abs(of.w), Math.abs(of.h)], corner: of.corner || 0, gone: of.gone || 0,
        dot1: of.dot,
      });
      gl.disable(gl.BLEND);
    }
    /** The same picture over all of the film, out of focus and darker: what stands behind one that does not fill it. */
    behind(of, onto = this.at) {
      const [a, b] = this.small, gl = this.gl;
      this.layer({ ...of, x: a.w / 2, y: a.h / 2, w: a.w * of.over[0], h: a.h * of.over[1], turn: 0, corner: 0, alpha: 1, gone: 0 }, a);
      for (let i = 0; i < 3; i++) {
        for (const [from, to, dot1] of [[a, b, [1 / a.w, 0]], [b, a, [0, 1 / a.h]]]) {
          this.onto(to);
          this.use('blur', BLUR, { img: from.texture, dot1, place: this.place({ x: to.w / 2, y: to.h / 2, w: to.w, h: to.h }, to), crop: [0, 0, 1, 1] });
        }
      }
      const target = this.targets[onto];
      this.onto(target);
      gl.disable(gl.BLEND);
      this.use('layer', LAYER, { img: a.texture, place: this.place({ x: this.w / 2, y: this.h / 2, w: this.w, h: this.h }, target), crop: [0, 0, 1, 1], alpha: 1, light: [-0.55, 0, 0.1, 0], tone: [0, 0, 0, 0], size: [1, 1] });
    }
    whole(name, text, values) {
      const to = this.at === 2 ? 0 : 2;
      this.onto(this.targets[to]);
      this.use(name, text, { crop: [0, 0, 1, 1], place: this.place({ x: this.w / 2, y: this.h / 2, w: this.w, h: this.h }, this.targets[to]), wide: this.w / this.h, dot1: [1 / this.w, 1 / this.h], ...values });
      this.at = to;
    }
    /** Goes from the picture in the first place to that in the second. */
    pass(of, p, t) {
      const known = PASSAGES[of.kind] || PASSAGES.fade, usual = known[2] || {};
      this.at = 0;
      this.whole(`pass-${PASSAGES[of.kind] ? of.kind : 'fade'}`, PASS(known[1]), { a: this.targets[0].texture, b: this.targets[1].texture, p, t, k: 1, dir: DIRS[of.dir || usual.dir] || [0, 0], tint: rgb(of.tint || usual.tint) });
    }
    /** Changes the colours of all that is drawn so far. */
    tint(look) {
      const to = this.at === 2 ? 0 : 2;
      this.layer({ texture: this.targets[this.at].texture, x: this.w / 2, y: this.h / 2, w: this.w, h: this.h, look, dot: [1 / this.w, 1 / this.h] }, to);
      this.at = to;
    }
    effect(kind, t, p, k) {
      if (EFFECTS[kind] && k > 0) this.whole(`fx-${kind}`, PASS(EFFECTS[kind][1]), { a: this.targets[this.at].texture, p, t, k });
    }
    /** Shows what was drawn, and lets go of pictures nobody has asked for in a while. */
    end(show = true) {
      const gl = this.gl;
      if (show) {
        this.onto(null);
        const m = this.place({ x: this.w / 2, y: this.h / 2, w: this.w, h: this.h });
        this.use('layer', LAYER, { img: this.targets[this.at].texture, plain: true, alpha: 1, crop: [0, 0, 1, 1], place: [m[0], -m[1], 0, m[3], -m[4], 0, m[6], -m[7], 1] });
      }
      for (const [key, t] of this.textures) {
        if (this.turn - t.used > 90) {
          gl.deleteTexture(t.texture);
          this.textures.delete(key);
        }
      }
    }
    /**
     * What is drawn as the numbers of a video. A card gives them back a little later, so nobody waits for
     * them: this gives those of the picture before the last one, or null. `rest` gives those that are left.
     */
    take() {
      const gl = this.gl, wide = Math.ceil(this.w / 4), high = this.h * 1.5;
      if (this.sheet?.w !== wide || this.sheet?.h !== high) {
        if (this.sheet) this.drop(this.sheet);
        this.sheet = this.target(wide, high);
        this.waits = [];
        this.spare = [];
      }
      this.onto(this.sheet);
      gl.disable(gl.BLEND);
      this.use('numbers', NUMBERS, { img: this.targets[this.at].texture, full: [this.w, this.h], place: [2, 0, 0, 0, 2, 0, -1, -1, 1] });
      const buffer = this.spare.pop() || gl.createBuffer();
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buffer);
      gl.bufferData(gl.PIXEL_PACK_BUFFER, wide * high * 4, gl.STREAM_READ);
      gl.readPixels(0, 0, wide, high, gl.RGBA, gl.UNSIGNED_BYTE, 0);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      gl.flush();
      this.waits.push(buffer);
      return this.waits.length > 2 ? this.given() : null;
    }
    given() {
      const gl = this.gl, buffer = this.waits.shift(), stride = this.sheet.w * 4, data = new Uint8Array(stride * this.sheet.h);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buffer);
      gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, data);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      this.spare.push(buffer);
      return { data, layout: [{ offset: 0, stride }, { offset: stride * this.h, stride }] };
    }
    rest() { return this.waits?.length ? this.given() : null; }
    close() {
      this.gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  }

  window.filmGL = { Painter, PASSAGES, EFFECTS, FILTERS, LOOKS, look, rgb };
})();
