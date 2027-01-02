// The shaders behind the home page's sea (world.ts). Everything is drawn from maths: no pictures are downloaded.
// SKY is shared, so the water, the monument and the bars all reflect the very same sky the visitor sees.

export const SKY = /* glsl */ `
uniform vec3 uZenith, uHorizon, uGlow, uDeep, uDust, uStone, uGlowDir;
uniform float uGlowPower, uStars, uMist, uTime, uLamp, uShafts, uDustSolid;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
// soft: without stars, clouds or the small bright core, for blurry reflections
vec3 skyBase(vec3 d){
  float h = clamp(d.y, 0.0, 1.0);
  vec3 col = mix(uHorizon, uZenith, 1.0 - pow(1.0 - smoothstep(0.0, 0.75, h), 2.2));
  float g = max(dot(d, uGlowDir), 0.0);
  col += uGlow * uGlowPower * (pow(g, 8.0) * 0.22 + pow(g, 60.0) * 0.35);
  return col;
}
vec3 sky(vec3 d){
  vec3 col = skyBase(d);
  float h = max(d.y, 0.0);
  vec2 q = d.xz / (h + 0.18);
  float c = noise(q * vec2(0.7, 1.6) + vec2(uTime * 0.012, 0.0)) * 0.6 + noise(q * vec2(1.7, 3.4) - vec2(uTime * 0.02, 0.0)) * 0.4;
  float band = smoothstep(0.0, 0.1, h) * (1.0 - smoothstep(0.3, 0.75, h));
  col = mix(col, mix(uHorizon, uGlow, 0.4) * 1.03, smoothstep(0.46, 0.9, c) * band * 0.42);
  // the moon or the sun: a soft disc low over the water
  float g = max(dot(d, uGlowDir), 0.0);
  col += uGlow * uGlowPower * (smoothstep(0.9989, 0.99985, g) * 0.5 + pow(g, 420.0) * 0.28);
  if (uStars > 0.01) {
    vec2 s = vec2(atan(d.x, -d.z) * 46.0, d.y * 62.0);
    vec2 id = floor(s); float r = hash(id);
    vec2 o = fract(s) - 0.5 - (vec2(hash(id + 3.1), hash(id + 7.7)) - 0.5) * 0.7;
    float tw = 0.65 + 0.35 * sin(uTime * (0.6 + r * 1.8) + r * 40.0);
    col += vec3(0.85, 0.95, 1.0) * step(0.8, r) * smoothstep(0.11, 0.0, length(o)) * tw * uStars * smoothstep(0.04, 0.3, d.y) * (0.4 + r * 0.6);
  }
  return col;
}
vec3 haze(vec3 col, vec3 world, vec3 eye){
  vec3 v = world - eye; float d = length(v);
  float f = 1.0 - exp(-max(d - 12.0, 0.0) * (0.006 + 0.016 * uMist));
  return mix(col, skyBase(vec3(v.x / d, 0.02, v.z / d)), clamp(f, 0.0, 1.0));
}
float dither(vec2 p){ return (hash(p + fract(uTime)) - 0.5) / 200.0; }
`;

export const skyVert = /* glsl */ `
varying vec3 vDir;
void main(){ vDir = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }`;
export const skyFrag = SKY + /* glsl */ `
varying vec3 vDir;
void main(){ vec3 d = normalize(vDir); gl_FragColor = vec4(sky(vec3(d.x, abs(d.y), d.z)) + dither(gl_FragCoord.xy), 1.0); }`;

// The sea: a real mirror of the scene (uMirror), bent by waves, by rings coming off the monument and by the visitor's touches.
export const seaVert = /* glsl */ `
uniform mat4 uMirrorMatrix; varying vec3 vWorld; varying vec4 vMirror;
void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; vMirror = uMirrorMatrix * w; gl_Position = projectionMatrix * viewMatrix * w; }`;
export const seaFrag = SKY + /* glsl */ `
uniform sampler2D uMirror; uniform vec4 uRipples[8]; uniform vec3 uEye; uniform float uPulse;
varying vec3 vWorld; varying vec4 vMirror;
vec2 waves(vec2 p, float fade){
  float t = uTime; vec2 n = vec2(0.0);
  n += vec2(0.8, 0.6) * cos(dot(p, vec2(0.8, 0.6)) * 0.7 + t * 0.7) * 0.02;
  n += vec2(-0.5, 0.86) * cos(dot(p, vec2(-0.5, 0.86)) * 1.3 + t * 0.95) * 0.022;
  n += vec2(0.2, 0.98) * cos(dot(p, vec2(0.2, 0.98)) * 2.9 - t * 1.3) * 0.02 * fade;
  float e = 0.4; vec2 q = p * 1.7 + vec2(t * 0.22, t * 0.16); float a = noise(q);
  n += vec2(noise(q + vec2(e, 0.0)) - a, noise(q + vec2(0.0, e)) - a) / e * 0.045 * fade;
  vec2 q2 = p * 5.2 - vec2(t * 0.5, t * 0.3); float b = noise(q2);
  n += vec2(noise(q2 + vec2(e, 0.0)) - b, noise(q2 + vec2(0.0, e)) - b) / e * 0.022 * fade * fade;
  return n;
}
void main(){
  vec3 v = vWorld - uEye; float dist = length(v); v /= dist;
  float fade = exp(-dist * 0.035);
  vec2 n = waves(vWorld.xz, fade);
  float crest = 0.0;
  for (int i = 0; i < 8; i++) {
    vec4 r = uRipples[i]; float age = uTime - r.z;
    if (r.w <= 0.0 || age > 5.0) continue;
    vec2 to = vWorld.xz - r.xy; float d = length(to) + 0.001; float x = d - age * 2.3;
    float w = exp(-x * x * 1.6) * exp(-age * 0.9) * r.w;
    n += to / d * cos(x * 6.0) * w * 0.34; crest += max(sin(x * 6.0), 0.0) * w;
  }
  // sound rings leaving the monument, like a voice crossing the water
  vec2 m = vWorld.xz - vec2(0.0, 0.6); float md = length(m * vec2(1.0, 1.5));
  float ring = pow(max(cos(md * 1.25 - uTime * 1.5), 0.0), 26.0) * smoothstep(4.0, 6.0, md) * exp(-max(md - 5.0, 0.0) * 0.16);
  n += m / (md + 0.01) * ring * 0.1;
  vec3 N = normalize(vec3(-n.x, 1.0, -n.y));
  float f = 0.04 + 0.96 * pow(1.0 - max(dot(-v, N), 0.0), 4.0);
  vec2 uv = vMirror.xy / vMirror.w + vec2(n.x, n.y * 1.9) * (0.75 + 0.5 * fade);
  vec3 refl = texture2D(uMirror, clamp(uv, 0.002, 0.998)).rgb;
  vec3 col = mix(mix(uDeep, skyBase(vec3(0.0, 0.3, -1.0)), 0.16), refl, clamp(f * 1.25 + 0.16, 0.0, 0.96));
  vec3 R = reflect(v, N); R.y = abs(R.y);
  float sp = pow(max(dot(normalize(R), uGlowDir), 0.0), 380.0);
  col += uGlow * sp * uGlowPower * 1.3;
  col += mix(uGlow, uDust, 0.5) * (crest * 0.16 + ring * (0.16 + 0.24 * uPulse) * uLamp);
  col = haze(col, vWorld, uEye);
  gl_FragColor = vec4(col + dither(gl_FragCoord.xy), 1.0);
}`;

// Stone and glass: the speech bubble, its echoes, the small gates and the star. Polished, so it mirrors the sky.
export const stoneVert = /* glsl */ `
varying vec3 vWorld, vNormal2;
void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; vNormal2 = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;
export const stoneFrag = SKY + /* glsl */ `
uniform vec3 uEye; uniform float uClip, uPulse, uInner, uWarm;
varying vec3 vWorld, vNormal2;
void main(){
  if (uClip > 0.5 && vWorld.y < 0.0) discard;
  vec3 V = normalize(vWorld - uEye), N = normalize(vNormal2);
  if (dot(N, V) > 0.0) N = -N;
  vec3 R = reflect(V, N); R.y = abs(R.y * 0.85 + 0.06);
  float fres = pow(1.0 - max(dot(N, -V), 0.0), 3.0);
  float key = max(dot(N, normalize(vec3(-0.45, 0.75, 0.55))), 0.0), back = max(dot(N, uGlowDir), 0.0);
  vec3 body = uStone * (mix(uHorizon, uZenith, 0.45) * 0.62 + 0.14 + key * 0.34) + uGlow * back * 0.35 * uGlowPower;
  vec3 col = mix(body, skyBase(R) * 1.08, 0.34 + 0.5 * fres);
  // light from the bars inside, strongest near the water, breathing with them
  vec3 lamp = mix(uDust * mix(1.0, 0.55, uDustSolid) + uGlow * 0.3, vec3(1.0, 0.5, 0.22), uWarm);
  col += lamp * uInner * uLamp * (0.28 + 0.18 * uPulse) * exp(-max(vWorld.y, 0.0) * 0.28) * (0.45 + 0.55 * fres);
  // a thin wet line where it meets the sea
  col = mix(col, uDeep, 0.5 * exp(-max(vWorld.y, 0.0) * 9.0));
  gl_FragColor = vec4(haze(col, vWorld, uEye) + dither(gl_FragCoord.xy), 1.0);
}`;

// Sound bars, all drawn in one go: the ones in the monument, the monoliths, the far coast and the beacon.
// Each is a capsule stretched in the shader, so its ends stay round at any height.
export const barVert = /* glsl */ `
attribute vec3 aPos; attribute vec4 aSize; attribute vec4 aLook; // size: radius, height, how much it moves, its beat. look: colour, glow
uniform float uTime, uExcite; varying vec3 vWorld, vNormal2; varying vec4 vLook; varying float vUp;
void main(){
  float beat = 0.5 + 0.5 * sin(uTime * 1.7 + aSize.w) * sin(uTime * 0.83 + aSize.w * 1.7);
  float h = aSize.y * (1.0 - aSize.z * (0.55 - 0.55 * uExcite) * beat + aSize.z * 0.3 * uExcite * sin(uTime * 9.0 + aSize.w * 3.0));
  vec3 p = position * aSize.x; p.y += position.y > 0.0 ? h : 0.0;
  vUp = clamp(p.y / h, 0.0, 1.0); vWorld = p + aPos; vNormal2 = normal; vLook = aLook;
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}`;
export const barFrag = SKY + /* glsl */ `
uniform vec3 uEye; uniform float uClip, uPulse;
varying vec3 vWorld, vNormal2; varying vec4 vLook; varying float vUp;
void main(){
  if (uClip > 0.5 && vWorld.y < 0.0) discard;
  vec3 V = normalize(vWorld - uEye), N = normalize(vNormal2);
  vec3 R = reflect(V, N); R.y = abs(R.y);
  float face = max(dot(N, -V), 0.0), fres = pow(1.0 - face, 3.0);
  vec3 col = vLook.rgb * (0.3 + 0.2 * uDustSolid + 0.35 * max(dot(N, normalize(vec3(-0.4, 0.7, 0.6))), 0.0)) + skyBase(R) * (0.14 + 0.55 * fres);
  // lit from within: brightest through the middle of the glass
  float core = pow(face, 1.6) * (0.5 + 0.5 * vUp) * (0.8 + 0.3 * uPulse);
  col += vLook.rgb * vLook.a * uLamp * core * 1.15 + vec3(1.0, 0.92, 0.82) * vLook.a * uLamp * pow(face, 5.0) * 0.42;
  gl_FragColor = vec4(haze(col, vWorld, uEye) + dither(gl_FragCoord.xy), 1.0);
}`;

// Floating rings of sound: thin, glowing, bobbing on the air
export const ringVert = /* glsl */ `
attribute vec4 aRing; uniform float uTime; varying vec3 vWorld, vNormal2; varying vec4 vRing;
void main(){
  vec4 w = instanceMatrix * vec4(position, 1.0);
  w.y += sin(uTime * 0.6 + aRing.w * 5.0) * 0.14;
  vWorld = w.xyz; vRing = aRing; vNormal2 = normalize(mat3(instanceMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
export const ringFrag = SKY + /* glsl */ `
uniform vec3 uEye; uniform float uClip, uPulse; varying vec3 vWorld, vNormal2; varying vec4 vRing;
void main(){
  if (uClip > 0.5 && vWorld.y < 0.0) discard;
  vec3 V = normalize(vWorld - uEye); float face = abs(dot(normalize(vNormal2), V));
  float wave = 0.65 + 0.35 * sin(uTime * 1.4 - vRing.w * 2.2);
  vec3 col = vRing.rgb * (0.55 + 0.55 * uLamp * wave * face) + skyBase(reflect(V, normalize(vNormal2))) * 0.25;
  gl_FragColor = vec4(haze(col, vWorld, uEye), 1.0);
}`;

// Shafts of light leaning down through the mist
export const shaftVert = /* glsl */ `
attribute float aSeed; varying vec2 vUv; varying float vSeed;
void main(){ vUv = uv; vSeed = aSeed; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.0); }`;
export const shaftFrag = SKY + /* glsl */ `
varying vec2 vUv; varying float vSeed;
void main(){
  float side = smoothstep(0.0, 0.5, vUv.x) * smoothstep(1.0, 0.5, vUv.x);
  float a = side * side * smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.55, vUv.y);
  a *= 0.55 + 0.45 * sin(uTime * 0.22 + vSeed * 9.0); a *= 0.65 + 0.35 * noise(vec2(vUv.x * 7.0 + vSeed * 20.0, vUv.y * 2.0 - uTime * 0.05));
  a *= uShafts * 0.3;
  gl_FragColor = vec4(uGlow * a, a * 0.25);
}`;

// Thousands of sound particles. They drift in currents, part around the pointer, jump with a click or a keystroke, and
// gather into the sample card when uGather rises to 1 (uCard is the card's place on screen, so it fits every size).
export const dustVert = /* glsl */ `
attribute vec4 aSeed; attribute vec2 aCard;
uniform float uTime, uGather, uExcite, uSize, uAspect, uCamX; uniform vec4 uCard; uniform vec3 uPointer;
varying float vBright, vKind;
void main(){
  float s = aSeed.w; vec3 p; float span = 46.0;
  float x = aSeed.x * span + uTime * (0.25 + s * 0.5);
  p.x = mod(x - uCamX + span * 0.5, span) - span * 0.5 + uCamX;
  float swell = sin(p.x * 0.32 + uTime * 0.5) * 0.9 + sin(p.x * 0.83 - uTime * 0.7) * 0.35;
  if (s < 0.62) { // three currents, shaped like a voice
    float lane = floor(aSeed.y * 3.0);
    p.y = 2.0 + lane * 1.35 + swell * (0.7 + 0.3 * lane) + (aSeed.z - 0.5) * (0.25 + 0.9 * pow(fract(aSeed.y * 31.0), 3.0));
    p.z = -5.0 + lane * 3.0 + cos(p.x * 0.21 + lane * 2.0) * 2.6 + (fract(aSeed.z * 17.0) - 0.5) * 1.1;
  } else {
    p.y = 0.15 + pow(aSeed.y, 1.6) * 9.0 + sin(uTime * 0.4 + s * 30.0) * 0.25;
    p.z = -16.0 + aSeed.z * 24.0;
  }
  p += vec3(sin(s * 91.0), cos(s * 57.0), sin(s * 33.0)) * uExcite * 0.7;
  vec4 c = projectionMatrix * viewMatrix * vec4(p, 1.0);
  vec3 n = c.xyz / c.w; float depth = c.w;
  vec2 d = (n.xy - uPointer.xy) * vec2(uAspect, 1.0); float near = exp(-dot(d, d) * 14.0) * uPointer.z;
  n.xy += normalize(d + 0.0001) / vec2(uAspect, 1.0) * near * 0.16;
  // gather, each at its own moment, along a small curl
  float g = smoothstep(s * 0.45, 0.55 + s * 0.45, uGather);
  vec2 card = uCard.xy + aCard * uCard.zw + vec2(sin(uTime * 1.3 + s * 40.0), cos(uTime * 1.1 + s * 70.0)) * (0.003 + 0.02 * uExcite);
  vec2 path = mix(n.xy, card, g) + vec2(-(card.y - n.y), card.x - n.x) * sin(g * 3.1416) * 0.18;
  gl_Position = vec4(path, mix(n.z, -0.2, g), 1.0);
  vKind = fract(s * 13.0); vBright = (0.45 + 0.55 * sin(uTime * (0.8 + s * 2.0) + s * 60.0)) * mix(1.0, 1.25, g) + near * 0.8 + uExcite * 0.5;
  gl_PointSize = clamp(uSize * (0.6 + vKind * 1.3) * mix(13.0 / max(depth, 1.0), 0.8, g) * (1.0 + near * 0.6), 1.0, uSize * 3.2);
}`;
export const dustFrag = SKY + /* glsl */ `
varying float vBright, vKind;
void main(){
  float r = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.0, r); a = a * a * (0.45 + 0.55 * vBright);
  vec3 col = mix(uDust, mix(vec3(0.91, 0.47, 0.25), vec3(0.77, 0.32, 0.11), uDustSolid), step(0.86, vKind));
  gl_FragColor = vec4(col * a, a * mix(0.12, 1.0, uDustSolid));
}`;
