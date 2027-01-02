// The Acoustic Seascape on the home page: a speech bubble the size of a building standing in a mirror-flat sea, with sound
// bars glowing inside it. The camera travels sideways along the water as you move between the six stops.
// Loaded only on "/", after the words and buttons already work (stage.tsx), and everything it makes is thrown away in
// dispose(). Nothing here is needed to use the page: without WebGL the still picture (still.tsx) stays instead.
import {
  BufferAttribute, BufferGeometry, CapsuleGeometry, CustomBlending, DoubleSide, ExtrudeGeometry, InstancedBufferAttribute, InstancedMesh,
  LinearFilter, LinearSRGBColorSpace, Matrix4, Mesh, OneFactor, OneMinusSrcAlphaFactor, Path, PerspectiveCamera, PlaneGeometry, Points, Scene, ShaderMaterial,
  Shape, SphereGeometry, TorusGeometry, Vector2, Vector3, Vector4, WebGLRenderer, WebGLRenderTarget, type IUniform, type Object3D,
} from "three";
import { moodsFor, type Mood } from "@/components/home/sea/scene/moods";
import * as glsl from "@/components/home/sea/scene/shaders";

export type SeaWorld = {
  travel: (progress: number) => void;       // 0 to 5, from lib/home/walk.ts
  theme: (dark: boolean) => void;
  pointer: (x: number, y: number) => void;  // px on the canvas
  leave: () => void;
  touch: (x: number, y: number) => void;    // a click: a splash where it landed
  excite: (amount: number) => void;         // typing, or a new card
  card: (box: { x: number; y: number; width: number; height: number } | null, gather: number) => void;
  run: (on: boolean) => void;
  dispose: () => void;
};

const LIFT = 3.72; // high enough to stand on its tail, like the logo
const STEP = 24; // how far apart the stops' scenes stand
type Shot = [px: number, py: number, pz: number, tx: number, ty: number];
// where the camera stands and looks at each stop: wide screens leave the left side to the words, tall ones the lower part
const WIDE: Shot[] = [
  [-3.1, 1.75, 15.5, -4, 2.95], [STEP - 1, 2.1, 14, STEP, 2.4], [STEP * 2 - 2, 1.7, 14, STEP * 2 - 1, 2.9],
  [STEP * 3 - 1.5, 2, 15, STEP * 3 - 2.6, 1.5], [STEP * 4 + 0.4, 1.9, 15, STEP * 4 + 0.2, 3.3], [STEP * 5 - 0.6, 1.5, 15, STEP * 5 - 0.5, 3.7],
];
const TALL: Shot[] = [
  [-0.4, 2.1, 25, -0.2, -0.9], [STEP, 2.4, 20, STEP, 0.4], [STEP * 2, 2.1, 20, STEP * 2, 0.2],
  [STEP * 3, 2.4, 21, STEP * 3, 0.6], [STEP * 4, 2.1, 23, STEP * 4, -0.4], [STEP * 5, 1.9, 24, STEP * 5, -0.3],
];

const rgb = (hex: string) => { const n = parseInt(hex.slice(1), 16); return new Vector3((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255); };
const TEAL = rgb("#3fb9c2"), DEEP_TEAL = rgb("#12717d"), EMBER = rgb("#f0763a");
// the same "random" every visit, so the coast never changes shape
const random = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

// the logo's outline: a rounded box with its tail at the lower left
function outline<T extends Path>(into: T, w: number, h: number, r: number, tail: boolean): T {
  const x = -w / 2, y = -h / 2;
  into.moveTo(x + r, y);
  if (tail) { into.lineTo(x + w * 0.33, y); into.lineTo(x + w * 0.33, y - h * 0.2); into.lineTo(x + w * 0.47, y); }
  into.lineTo(x + w - r, y);
  into.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  into.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  into.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  into.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return into;
}
function bubble(w: number, h: number, wall: number, depth: number, smooth: number) {
  const shape = outline(new Shape(), w, h, Math.min(w, h) * 0.36, true);
  shape.holes.push(outline(new Path(), w - wall * 2, h - wall * 2, Math.min(w, h) * 0.36 - wall * 0.8, false));
  const geometry = new ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: wall * 0.3, bevelThickness: wall * 0.3, bevelSegments: smooth > 20 ? 5 : 2, curveSegments: smooth });
  geometry.translate(0, 0, -depth / 2);
  return geometry;
}
function star(outer: number, inner: number, depth: number) {
  const shape = new Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? inner : outer;
    shape[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r);
  }
  const geometry = new ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.14, bevelSegments: 2 });
  geometry.translate(0, 0, -depth / 2);
  return geometry;
}

// Throws when the browser can't do WebGL 2; the caller keeps the still picture
export function createSea(canvas: HTMLCanvasElement, options: { dark: boolean; progress: number; onReady: () => void; onLost: () => void }): SeaWorld {
  const small = Math.min(window.innerWidth, window.innerHeight) < 600 || (navigator.hardwareConcurrency ?? 8) <= 4;
  const renderer = new WebGLRenderer({ canvas, antialias: !small, powerPreference: "high-performance", stencil: false });
  renderer.outputColorSpace = LinearSRGBColorSpace; // the shaders already write screen colours
  renderer.autoClear = true;

  const moods = { now: moodsFor(options.dark) };
  const u = {
    uZenith: { value: new Vector3() }, uHorizon: { value: new Vector3() }, uGlow: { value: new Vector3() }, uDeep: { value: new Vector3() }, uDust: { value: new Vector3() }, uStone: { value: new Vector3() },
    uGlowDir: { value: new Vector3(0.1, 0.13, -1).normalize() },
    uGlowPower: { value: 0 }, uStars: { value: 0 }, uMist: { value: 0 }, uShafts: { value: 0 }, uLamp: { value: 1 }, uDustSolid: { value: 0 },
    uTime: { value: 0 }, uEye: { value: new Vector3() }, uClip: { value: 0 }, uPulse: { value: 0 }, uExcite: { value: 0 },
    uMirror: { value: null as unknown }, uMirrorMatrix: { value: new Matrix4() }, uRipples: { value: Array.from({ length: 8 }, () => new Vector4(0, 0, -99, 0)) },
    uGather: { value: 0 }, uCard: { value: new Vector4(0, 0, 0.4, 0.4) }, uPointer: { value: new Vector3(0, 0, 0) }, uSize: { value: 4 }, uAspect: { value: 1 }, uCamX: { value: 0 },
  };

  const scene = new Scene();
  const trash: { dispose: () => void }[] = [];
  const keep = <T extends { dispose: () => void }>(thing: T) => { trash.push(thing); return thing; };
  const material = (vertexShader: string, fragmentShader: string, extra: Record<string, unknown> = {}, more: Record<string, IUniform> = {}) =>
    keep(new ShaderMaterial({ vertexShader, fragmentShader, uniforms: { ...u, ...more }, ...extra }));
  const add = <T extends Object3D>(thing: T, order = 0) => { thing.frustumCulled = false; thing.renderOrder = order; scene.add(thing); return thing; };

  // sky and sea
  const skyBall = add(new Mesh(keep(new SphereGeometry(1, 32, 24)), material(glsl.skyVert, glsl.skyFrag, { side: DoubleSide, depthWrite: false })), -10);
  const seaShape = keep(new PlaneGeometry(700, 500)).rotateX(-Math.PI / 2);
  const sea = add(new Mesh(seaShape, material(glsl.seaVert, glsl.seaFrag)), 1);

  // the monument: the bubble, with two echoes of it standing behind
  const stone = (inner: number, warm = 0) => material(glsl.stoneVert, glsl.stoneFrag, { side: DoubleSide }, { uInner: { value: inner }, uWarm: { value: warm } });
  const smooth = small ? 20 : 40;
  const bubbleMaterial = stone(1);
  const main = add(new Mesh(keep(bubble(8.8, 5.5, 0.6, 1.1, smooth)), bubbleMaterial));
  main.position.set(0, LIFT, 0);
  const echoMaterial = stone(0.5);
  const echoes = [[11.4, 7.4, -2.4, 4.75], [14.2, 9.4, -5, 5.75]].map(([w, h, z, y]) => {
    const echo = add(new Mesh(keep(bubble(w, h, 0.3, 0.4, smooth)), echoMaterial));
    echo.position.set(0, y, z);
    return echo;
  });
  // practice modes: six small bubbles, like doors standing in the water
  const gateShape = keep(bubble(2.5, 2.1, 0.16, 0.26, small ? 10 : 18));
  const gates = Array.from({ length: 6 }, (_, i) => {
    const gate = add(new Mesh(gateShape, i === 0 ? stone(1, 1) : echoMaterial));
    gate.position.set(STEP * 3 - 3 + i * 3.1, 2.3, -i * 2.2);
    gate.scale.setScalar(1.6);
    gate.rotation.y = -0.35;
    return gate;
  });
  // the award: a star in rings of sound
  const prize = add(new Mesh(keep(star(1.5, 0.66, 0.4)), stone(13, 1)));
  prize.position.set(STEP * 4, 4.1, -3);

  // every sound bar in the world, in one draw
  const roll = random(77);
  const bars: number[][] = [];
  const bar = (x: number, y: number, z: number, radius: number, height: number, move: number, colour: Vector3, glow: number) => bars.push([x, y, z, radius, height, move, roll() * 6.28, colour.x, colour.y, colour.z, glow]);
  [0.9, 2.2, 3.4, 4.2, 3, 1.8, 0.8].forEach((h, i) => bar((i - 3) * 0.98, LIFT - 1.55 + Math.max(0, Math.abs(i - 3) - 1.5) * 0.28, 0, 0.25, h * 0.76, 0.32, i === 4 ? EMBER : TEAL, 1));
  // the three things we measure, as monoliths
  [[-5.6, 6.2, TEAL], [0.6, 3.6, EMBER], [6.4, 4.9, TEAL]].forEach(([x, h, c], g) => {
    const at = STEP * 2 + (x as number), colour = c as Vector3;
    bar(at, -0.3, -3 - g * 0.8, 0.62, h as number, 0.1, colour, 0.9);
    bar(at - 1.25, -0.2, -3.4 - g * 0.8, 0.3, (h as number) * 0.55, 0.3, DEEP_TEAL, 0.6);
    bar(at + 1.25, -0.2, -3.4 - g * 0.8, 0.3, (h as number) * 0.4, 0.3, DEEP_TEAL, 0.6);
  });
  // the beacon: one tall bar above the rest, ringed with sound
  bar(STEP * 5, -0.3, -2, 0.42, 7.6, 0.03, EMBER, 1.5);
  [-3, -2, -1, 1, 2, 3].forEach((i) => bar(STEP * 5 + i * 1.05, -0.2, -2 - Math.abs(i) * 0.25, 0.24, 4.4 - Math.abs(i) * 1.15, 0.28, TEAL, 0.9));
  // the far coast: a whole speech drawn along the horizon
  for (let x = -40; x < STEP * 5 + 44; x += 1.35) {
    const swell = Math.abs(Math.sin(x * 0.19) * Math.sin(x * 0.053 + 1)) ** 0.8;
    bar(x + roll() * 0.3, -0.2, -24 - roll() * 7, 0.2 + roll() * 0.12, 0.3 + swell * 4.6 * (0.5 + roll() * 0.5), 0.2, roll() > 0.93 ? EMBER : DEEP_TEAL, 0.5);
  }
  const barMesh = new InstancedMesh(keep(new CapsuleGeometry(1, 0.001, small ? 5 : 8, small ? 12 : 20)), material(glsl.barVert, glsl.barFrag), bars.length);
  const column = (from: number, size: number) => new InstancedBufferAttribute(new Float32Array(bars.flatMap((b) => b.slice(from, from + size))), size);
  barMesh.geometry.setAttribute("aPos", column(0, 3));
  barMesh.geometry.setAttribute("aSize", column(3, 4));
  barMesh.geometry.setAttribute("aLook", column(7, 4));
  add(keep(barMesh));

  // rings of sound
  const ringList: { at: Matrix4; look: number[] }[] = [];
  const ring = (x: number, y: number, z: number, size: number, flat: boolean, colour: Vector3, turn = 0) => {
    const at = new Matrix4().makeTranslation(x, y, z).multiply(flat ? new Matrix4().makeRotationX(Math.PI / 2) : new Matrix4().makeRotationY(turn)).scale(new Vector3(size, size, size));
    ringList.push({ at, look: [colour.x, colour.y, colour.z, ringList.length % 9] });
  };
  for (let i = 0; i < 5; i++) ring(STEP + 3.2 + i * 0.5, 2.7, -4 - i * 2.6, 2.1 + i * 0.75, false, i % 2 ? DEEP_TEAL : TEAL, -0.25);
  for (let i = 0; i < 7; i++) ring(STEP * 0.5 + (i % 3) * 3.4 - 2, 1 + roll() * 3.6, -7 - roll() * 9, 0.3 + roll() * 0.6, i % 2 === 0, TEAL);
  for (let i = 0; i < 4; i++) ring(STEP * 4, 4.1, -3 - i * 0.7, 2.35 + i * 0.62, false, i === 1 ? EMBER : TEAL);
  for (let i = 0; i < 6; i++) ring(STEP * 5, 1.6 + i * 1.15, -2, 1.5 + Math.sin(i * 1.1) * 0.5 + i * 0.16, true, i % 2 ? TEAL : EMBER);
  for (let i = 0; i < 6; i++) ring(STEP * (1.5 + i * 0.6), 0.9 + roll() * 4, -9 - roll() * 8, 0.35 + roll() * 0.7, i % 3 === 0, i % 2 ? TEAL : EMBER);
  const rings = new InstancedMesh(keep(new TorusGeometry(1, 0.022, small ? 5 : 8, small ? 48 : 90)), material(glsl.ringVert, glsl.ringFrag), ringList.length);
  ringList.forEach((r, i) => rings.setMatrixAt(i, r.at));
  rings.geometry.setAttribute("aRing", new InstancedBufferAttribute(new Float32Array(ringList.flatMap((r) => r.look)), 4));
  add(keep(rings));

  // see-through things: added light by night, paint by day
  const clear = { transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor };
  const SHAFTS = 12;
  const shafts = new InstancedMesh(keep(new PlaneGeometry(1, 1)), material(glsl.shaftVert, glsl.shaftFrag, { ...clear, side: DoubleSide }), SHAFTS);
  const seeds = new Float32Array(SHAFTS);
  for (let i = 0; i < SHAFTS; i++) {
    seeds[i] = roll();
    const lean = new Matrix4().makeRotationZ(-0.34 - roll() * 0.14);
    shafts.setMatrixAt(i, new Matrix4().makeTranslation((i / SHAFTS) * STEP * 5.6 - 5 + roll() * 5, 7, -8 - roll() * 6).multiply(lean).scale(new Vector3(2.4 + roll() * 3.4, 24, 1)));
  }
  shafts.geometry.setAttribute("aSeed", new InstancedBufferAttribute(seeds, 1));
  add(keep(shafts), 5);

  const COUNT = small ? 2600 : 6500;
  const seed = new Float32Array(COUNT * 4), spot = new Float32Array(COUNT * 2);
  for (let i = 0; i < COUNT; i++) {
    for (let k = 0; k < 4; k++) seed[i * 4 + k] = roll();
    let x: number, y: number;
    const part = roll();
    if (part < 0.5) { // the card's edge, a hair outside it so it shimmers around the real card
      const side = roll() * 4, along = roll() * 2 - 1, out = 1 + roll() * 0.035;
      [x, y] = side < 1 ? [along, out] : side < 2 ? [along, -out] : side < 3 ? [out, along] : [-out, along];
      const corner = Math.max(0, Math.abs(x) + Math.abs(y) - 1.9); // rounds the corners off
      x -= Math.sign(x) * corner * 0.6; y -= Math.sign(y) * corner * 0.6;
    } else if (part < 0.8) { // a voice, as bars, inside
      const slot = Math.floor(roll() * 34);
      x = -0.86 + (slot / 33) * 1.72;
      y = (roll() * 2 - 1) * (0.1 + 0.34 * Math.abs(Math.sin(slot * 0.9) * Math.cos(slot * 0.37)));
    } else { // lines of writing
      x = -0.86 + roll() * (roll() > 0.5 ? 1.5 : 1.1);
      y = [0.76, 0.62, -0.62, -0.76][Math.floor(roll() * 4)] + (roll() - 0.5) * 0.03;
    }
    spot[i * 2] = x; spot[i * 2 + 1] = y;
  }
  const dustShape = keep(new BufferGeometry());
  dustShape.setAttribute("position", new BufferAttribute(new Float32Array(COUNT * 3), 3));
  dustShape.setAttribute("aSeed", new BufferAttribute(seed, 4));
  dustShape.setAttribute("aCard", new BufferAttribute(spot, 2));
  const dust = add(new Points(dustShape, material(glsl.dustVert, glsl.dustFrag, clear)), 6);

  // cameras: the visitor's, and its reflection under the water
  const camera = new PerspectiveCamera(40, 1, 0.1, 400), under = new PerspectiveCamera(40, 1, 0.1, 400);
  const mirror = keep(new WebGLRenderTarget(4, 4, { minFilter: LinearFilter, magFilter: LinearFilter, samples: 0 }));
  u.uMirror.value = mirror.texture;
  const toTexture = new Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);

  // size, and how sharp to draw: starts modest, then follows how long a frame really takes
  const CAP = Math.min(window.devicePixelRatio || 1, small ? 1.5 : 1.75);
  let sharp = Math.min(CAP, 1.25), width = 1, height = 1;
  function resize() {
    width = Math.max(1, canvas.clientWidth); height = Math.max(1, canvas.clientHeight);
    renderer.setPixelRatio(sharp);
    renderer.setSize(width, height, false);
    mirror.setSize(Math.max(64, Math.round(width * sharp * 0.5)), Math.max(64, Math.round(height * sharp * 0.5)));
    camera.aspect = under.aspect = u.uAspect.value = width / height;
    u.uSize.value = sharp * (small ? 3.4 : 3.9);
    ask();
  }
  const watcher = new ResizeObserver(resize);

  let goal = options.progress, at = options.progress;
  const lean = new Vector2(), leanGoal = new Vector2();
  let pointerOn = 0, excite = 0, gatherGoal = 0, ripple = 0, lastRipple = 0;
  const mix = { ...blank() };
  function blank() { return { zenith: new Vector3(), horizon: new Vector3(), glow: new Vector3(), deep: new Vector3(), dust: new Vector3(), stone: new Vector3() }; }
  const A = new Vector3(), B = new Vector3();

  function light(p: number, soak: number) { // soak: how fast to move to the new light (1 = at once)
    const i = Math.min(moods.now.length - 2, Math.floor(p)), t = Math.min(1, Math.max(0, p - i));
    const k = t * t * (3 - 2 * t), from: Mood = moods.now[i], to: Mood = moods.now[i + 1];
    const colour = (name: keyof typeof mix, target: { value: Vector3 }) => { mix[name].copy(rgbOf(from[name], A)).lerp(rgbOf(to[name], B), k); target.value.lerp(mix[name], soak); };
    const number = (name: "glowPower" | "stars" | "mist" | "shafts" | "lamp" | "dustSolid", target: { value: number }) => { target.value += (from[name] + (to[name] - from[name]) * k - target.value) * soak; };
    colour("zenith", u.uZenith); colour("horizon", u.uHorizon); colour("glow", u.uGlow); colour("deep", u.uDeep); colour("dust", u.uDust); colour("stone", u.uStone);
    number("glowPower", u.uGlowPower); number("stars", u.uStars); number("mist", u.uMist); number("shafts", u.uShafts); number("lamp", u.uLamp); number("dustSolid", u.uDustSolid);
  }
  const palette = new Map<string, Vector3>();
  function rgbOf(hex: string, into: Vector3) { let c = palette.get(hex); if (!c) palette.set(hex, c = rgb(hex)); return into.copy(c); }

  const look = new Vector3();
  function aim(p: number) {
    const shots = camera.aspect < 0.95 ? TALL : WIDE;
    const i = Math.min(shots.length - 2, Math.floor(p)), t = Math.min(1, Math.max(0, p - i));
    const k = t * t * (3 - 2 * t), s = shots[i].map((v, n) => v + (shots[i + 1][n] - v) * k);
    const swing = Math.sin(t * Math.PI); // between stops the camera dips toward the water and pulls back a little
    // narrower than 16:9, step back so the subject keeps its place
    const back = camera.aspect < 0.95 ? Math.max(1, 0.56 / camera.aspect) : Math.max(1, 1.62 / camera.aspect);
    camera.position.set(s[0] + lean.x * 0.9, s[1] - swing * 0.5 + lean.y * 0.35, s[2] * back + swing * 1.6);
    look.set(s[3] + lean.x * 0.25, s[4] + lean.y * 0.1, 0);
    camera.lookAt(look);
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    under.position.set(camera.position.x, -camera.position.y, camera.position.z);
    look.y = -look.y; under.lookAt(look);
    under.updateProjectionMatrix(); under.updateMatrixWorld();
    u.uMirrorMatrix.value.copy(toTexture).multiply(under.projectionMatrix).multiply(under.matrixWorldInverse);
    u.uCamX.value = camera.position.x;
    sea.position.x = camera.position.x; skyBall.position.set(0, 0, 0);
  }

  let frame = 0, last = 0, on = true, dead = false, first = true, slow = 0, counted = 0;
  function ask() { if (!frame && !dead) frame = requestAnimationFrame(draw); }
  function draw(now: number) {
    frame = 0;
    if (dead) return;
    const gap = now - last, dt = Math.min(0.05, gap / 1000); last = now;
    const moving = Math.abs(goal - at) > 0.0005;
    if (on) u.uTime.value += dt;
    at += (goal - at) * (1 - Math.exp(-dt * 11)); if (!moving) at = goal;
    lean.lerp(leanGoal, 1 - Math.exp(-dt * 2.4));
    excite *= Math.exp(-dt * 2.6); u.uExcite.value = excite;
    u.uGather.value += (gatherGoal - u.uGather.value) * (1 - Math.exp(-dt * 3.4));
    u.uPointer.value.z += (pointerOn - u.uPointer.value.z) * (1 - Math.exp(-dt * 6));
    u.uPulse.value = 0.5 + 0.5 * Math.sin(u.uTime.value * 1.7);
    light(at, first ? 1 : 1 - Math.exp(-dt * 6));
    aim(at);
    const t = u.uTime.value;
    main.position.y = LIFT + Math.sin(t * 0.5) * 0.03;
    echoes.forEach((e, i) => { e.position.y = (i ? 5.75 : 4.75) + Math.sin(t * 0.5 - 0.7 * (i + 1)) * 0.09; });
    gates.forEach((g, i) => { g.position.y = 2.3 + Math.sin(t * 0.7 + i) * 0.05; });
    prize.rotation.y = Math.sin(t * 0.4) * 0.5;

    // the reflection first, at half size and without the things that are only light
    sea.visible = shafts.visible = dust.visible = false;
    u.uClip.value = 1; u.uEye.value.copy(under.position);
    renderer.setRenderTarget(mirror); renderer.render(scene, under);
    sea.visible = dust.visible = true; shafts.visible = u.uShafts.value > 0.02;
    u.uClip.value = 0; u.uEye.value.copy(camera.position);
    renderer.setRenderTarget(null); renderer.render(scene, camera);

    if (first) { first = false; options.onReady(); }
    // 45 frames at a time: too slow, draw less sharply; easily fast enough, sharper again
    if (gap < 250) { slow += gap; counted++; }
    if (counted >= 45) {
      const mean = slow / counted; slow = counted = 0;
      const next = mean > 20 ? Math.max(0.6, sharp * 0.84) : mean < 17.3 && sharp < CAP && !moving ? Math.min(CAP, sharp * 1.07) : sharp;
      if (mean > 20 || on) { if (Math.abs(next - sharp) > 0.02 && tries < 12) { sharp = next; tries++; resize(); } }
    }
    if (on || moving || excite > 0.01 || Math.abs(gatherGoal - u.uGather.value) > 0.002 || u.uMist.value === 0) ask();
  }
  let tries = 0; // it settles after a few goes, so the picture never keeps changing size

  const spotOnWater = new Vector3();
  function splash(x: number, y: number, strength: number) {
    spotOnWater.set((x / width) * 2 - 1, 1 - (y / height) * 2, 0.5).unproject(camera).sub(camera.position).normalize();
    if (spotOnWater.y > -0.01) return;
    const far = -camera.position.y / spotOnWater.y;
    if (far > 60) return;
    u.uRipples.value[ripple++ % 8].set(camera.position.x + spotOnWater.x * far, camera.position.z + spotOnWater.z * far, u.uTime.value, strength);
  }
  const lost = (e: Event) => { e.preventDefault(); options.onLost(); };
  canvas.addEventListener("webglcontextlost", lost);
  watcher.observe(canvas);
  resize();

  return {
    travel(progress) { goal = progress; ask(); },
    theme(dark) { moods.now = moodsFor(dark); first = first || !on; ask(); },
    pointer(x, y) {
      pointerOn = 1;
      u.uPointer.value.x = (x / width) * 2 - 1; u.uPointer.value.y = 1 - (y / height) * 2;
      leanGoal.set(u.uPointer.value.x, u.uPointer.value.y);
      if (on && performance.now() - lastRipple > 130) { lastRipple = performance.now(); splash(x, y, 0.28); }
      ask();
    },
    leave() { pointerOn = 0; leanGoal.set(0, 0); ask(); },
    touch(x, y) { if (on) splash(x, y, 1.1); excite = Math.min(1, excite + 0.35); ask(); },
    excite(amount) { excite = Math.min(1, excite + amount); ask(); },
    card(box, gather) {
      if (box) u.uCard.value.set(((box.x + box.width / 2) / width) * 2 - 1, 1 - ((box.y + box.height / 2) / height) * 2, box.width / width, box.height / height);
      if (gatherGoal !== gather) { gatherGoal = gather; ask(); }
    },
    run(next) { on = next; last = performance.now(); slow = counted = 0; if (next) ask(); },
    dispose() {
      dead = true;
      cancelAnimationFrame(frame);
      watcher.disconnect();
      canvas.removeEventListener("webglcontextlost", lost);
      scene.clear();
      trash.forEach((thing) => thing.dispose());
      renderer.dispose();
      renderer.forceContextLoss(); // browsers allow only a few 3D canvases, so hand this one back now
    },
  };
}
