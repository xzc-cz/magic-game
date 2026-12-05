// Nadir: whoever casts it is the thing that falls.
//
// Held, power is drawn in to them out of the meadow. The day goes dark and blue; light leaves the grass all round
// and runs in to the staff, in beats that come faster; lightning walks over the ground to them, a pillar of light
// stands up round them, stones lift, the ground cracks under their feet and clouds gather in a ring overhead.
// Held on, they go: three flat frames, and then straight up through the clouds, rings of pressed air left behind
// them in the sky. Up there they hang and look down. Circles are written in the air between them and the ground,
// one after another, each wider than the last: where they look is where the circles point, and a circle on the
// ground marks where they will land. Let go, and they come down through the circles, each breaking as they pass it
// and each making them faster. A little above the ground everything stops; the eye is taken out to one side, and
// from there it is seen: the frames of the instant, a dome of light, a pillar of it into the sky, lightning coming
// down all round, the fire, and a wall of dust that goes over the eye. Then the eye is theirs again, and they are
// standing in the bottom of the hollow they made.
//
// Let go sooner, while it is still being gathered, it is a leap and a smaller blow.
//
// Its landing is made as Zenith's is (the frames of its instant, a first thin front of pressed air, then a wall of
// dust and the grass laid flat), in its own colours.
import * as THREE from 'three';
import { AIR, SUN } from './air.js';
import { SIGIL } from './sigil.js';
import { createBillows } from './billows.js';

/** On the ground: how long it is gathered before they go up (s). The leap of one let go early, and the height of one held (m). */
const FORM = 3.0, LOW = 14, HIGH = 110;
/** How long the whole climb takes (s): a lower one takes less. Aloft: how long it still gathers (s), and how long it can be held before they go by themselves. */
const LIFT = 1.9, SWELL = 2.4, LAST = 12;
/** How strong it is, as Zenith's is (the radius of a sun that would do as much, m): at first, when they leave the ground, and at most. */
const M0 = 2.2, M1 = 5.2, MIGHT = 10.5;
/** How wide the circle written under them is as it is gathered (m, to its rim). */
const PAD = 3.2;
/** The fall: how fast at first and at last (m/s), and how long it takes to come to that (s). After it lands: how long before it is over (s). */
const V0 = 26, V1 = 170, RAMP = 1.5, AFTER = 13;
/** The stillness before they land: how far above the ground it comes (m), how long it is by the clock on the wall (s), and how far into it the eye is taken out to one side. */
const BRINK = 8, HOLD = 0.7, CUT = 0.26;
/** The circles written in the air between them and the ground: how far along the way each is, and the corners of its figure. */
// (five circles on the one line down to where they will land, one inside another as the blast's are over its place:
// the first the biggest and each after it smaller, down to the least over the ground; each with its own figure, and lines only. They are seen from far above and down
// the line, not from the side as the blast's are, so how wide each is goes by how wide it looks from where they
// hang. PLACE: how far down the line; WIDE: how wide it looks (its width over its distance); SIDES: its corners.
// The first is the one nearest them.)
const PLACE = [0.36, 0.48, 0.6, 0.72, 0.84], WIDE = [0.85, 0.3, 0.17, 0.105, 0.068], SIDES = [3, 4, 5, 6, 8], WIDEST = 45;
// (all on the one line, so that seen from where they hang they sit one inside another, about one heart)
/** After it has been seen from outside, the eye is held on them standing in what they made, so long (s), before it is theirs again. */
const HERO = 2.6, CRANE = 1.5;
/** The clouds they go up through: how far above where they stood (m). */
const DECK = 62;
/** The landing's frames, its first front and its wind, as Zenith's. */
const FR = 1 / 30, BEATS = 12, CRACK = 230, GALE = 58, LAG = 0.16;
/** How many pieces a stroke of lightning is drawn in. */
const SEG = 14;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const out3 = (t) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;
/** Its light: a pale blue, and the white of it. */
const PALE = [0.55, 0.82, 1.0], WHITE = [0.9, 0.97, 1.0];

export function createNadir({ air, world, fx, ruin, scene, fire = null, heard = null, cuts = 0, quality = () => 1 }) {
  const U = air.uniforms, rnd = fx.rnd;
  const say = (what, o) => heard?.(what, o);
  const UP = V(0, 1, 0), DOWN = V(0, -1, 0), Z = V(0, 0, 1);
  /** Everything of its own that is drawn (for building it before it is cast, and for measuring it). */
  const parts = [], put = (m) => { parts.push(m); scene.add(m); };
  // ---- How much of it a machine is given. Its great shapes (the circles, the pillar, the dome, the fire) are what it
  // is, and are always all there; what there can be fewer of is its marks (sparks, motes, dust, smoke), the earth it
  // throws up and the cracks it leaves. `quality()` is the game's own measure of the machine (main.js); and, as Gather
  // does, it watches its own frames: where they are long while it is cast it makes fewer, and comes back when there
  // is room. A film's frames are of a set length, so a film has all of it. ----
  let given = 1, own = 1, frameMs = 16.7, rest = 16.7; // (`rest`: how long its frames are when nothing of this is there. A screen of thirty frames a second is not a slow machine)
  function govern(realDt) {
    frameMs += (Math.min(60, realDt * 1000) - frameMs) * Math.min(1, realDt / 0.8);
    if (phase === 'idle') rest += (Math.min(34, frameMs) - rest) * Math.min(1, realDt / 2);
    const most = Math.max(26, rest * 1.35);
    if (phase !== 'idle' && frameMs > most) own = Math.max(0.3, own - realDt * 0.35 * Math.min(2, (frameMs - most + 2) / 8));
    else if (frameMs < Math.max(21, rest * 1.15)) own = Math.min(1, own + realDt * 0.1);
    given = Math.min(own, Math.min(1, Math.max(0.3, quality())));
  }
  /** A mark of its own (fx.js): fewer of them where the machine is given less; never the single great flashes. */
  const spawn = (o) => { if (given < 1 && o.kind !== 6 && Math.random() > given) return; fx.spawn(o); };
  /** Earth thrown up (ruin.js `heave`): fewer pieces of it where the machine is given less. */
  const heave = (x, z, r, o) => ruin?.heave?.(x, z, r, given < 1 ? { ...o, sods: Math.round(o.sods * given), clods: Math.max(1, Math.round(o.clods * given)) } : o);
  /** What is to be done in the frames that follow, one thing a frame: digging, cracking, breaking and burning all in
   *  the one frame was a long frame on a slow machine, and a frame apart they are seen as one. */
  const soon = [];
  /** The hollow they leave when they go up, worked out as it is gathered (meadow `digPlan`). */
  let lift = null;

  // ---- the air pressed about them as they fall: a ball of it, open ahead and behind, streaming back. From inside
  // it is a rim of light all round the edge of the view; from outside, a collar of light about whoever falls. ----
  const collar = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uOn: { value: 0 }, uFall: { value: V(0, -1, 0) }, uFast: { value: 0 } },
    vertexShader: /* glsl */ `varying vec3 vL; void main() { vL = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: AIR + /* glsl */ `
      uniform float uOn; uniform vec3 uFall; uniform float uFast; varying vec3 vL;
      void main() {
        vec3 n = normalize(vL); float c = dot(n, uFall);
        // (none of it straight ahead, where they are going; most to the sides; thinning away behind)
        float band = smoothstep(0.95, 0.45, c) * smoothstep(-0.9, 0.05, c);
        // streaks of it running back: read at a place across the way they fall, carried along that way
        vec3 q = (n - uFall * c) * 5.0 + uFall * (c * 1.2 + uNow * (9.0 + 14.0 * uFast));
        float s1 = aNoise3(q), s2 = aNoise3(q * vec3(2.6) + 7.0 + uFall * uNow * 8.0);
        float st = smoothstep(0.4, 0.74, s1 * 0.62 + s2 * 0.5);
        float al = band * (0.12 + 1.5 * st) * uOn;
        if (al < 0.004) discard;
        vec3 col = mix(vec3(0.12, 0.38, 1.0), vec3(0.88, 0.97, 1.0), st);
        gl_FragColor = vec4(col * al * 1.5, 1.0);
      }`,
  }));
  // ---- seen from outside: a soft pale light all round them, and a tail of white fire streaming back the way they came ----
  const flatGeo = new THREE.PlaneGeometry(2, 2);
  const halo = new THREE.Mesh(flatGeo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uOn: { value: 0 } },
    vertexShader: /* glsl */ `varying vec2 vC; void main() { vC = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec2 vC; uniform float uOn;
      void main() {
        float r = length(vC) * 6.0, h = max(r - 0.5, 0.0);
        float a = (exp(-h * 0.9) * 0.5 + exp(-h * 4.5) * 1.1) * (1.0 - smoothstep(4.4, 6.0, r)) * uOn;
        if (a < 0.004) discard;
        gl_FragColor = vec4(mix(vec3(0.5, 0.8, 1.0), vec3(1.0), exp(-h * 3.0)) * a, 1.0);
      }`,
  }));
  const tailGeo = new THREE.PlaneGeometry(2, 1); tailGeo.translate(0, 0.5, 0);
  const tail = new THREE.Mesh(tailGeo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uHot: { value: 0 }, uLen: { value: 4 }, uSeed: { value: 0 } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: AIR + /* glsl */ `
      varying vec2 vUv; uniform float uHot; uniform float uLen; uniform float uSeed;
      float fbm(vec2 p) { float f = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { f += a * aNoise(p); p = p * 2.03 + vec2(17.0, 9.0); a *= 0.5; } return f; }
      void main() {
        float x = (vUv.x * 2.0 - 1.0) * 1.6, y = vUv.y * uLen, t = uNow;
        float along = clamp(y / max(uLen, 0.01), 0.0, 1.0);
        float xs = x - (aNoise(vec2(y * 0.7 - t * 2.5, uSeed)) - 0.5) * 0.8 * along;
        float w = mix(0.9, 0.08, pow(along, 0.8)), e = 1.0 - abs(xs) / w;
        vec2 q = vec2(xs * 2.5, y * 1.2 - t * 9.0);
        float n = fbm(q + uSeed), n2 = fbm(q * 2.7 + 7.0 - vec2(0.0, t * 3.0));
        float body = e * 0.9 + (n - 0.5) * 1.5 + (n2 - 0.5) * 0.4 - along * 0.35;
        float mask = smoothstep(0.03, 0.25, body) * (1.0 - smoothstep(0.8, 1.0, along)) * smoothstep(0.0, 0.1, along);
        float heat = clamp(body * 0.95 + (n2 - 0.5) * 1.2 + 0.15, 0.0, 1.4) * (1.0 - 0.5 * along);
        vec3 col = mix(vec3(0.1, 0.2, 0.85), vec3(0.3, 0.62, 1.0), smoothstep(0.08, 0.4, heat));
        col = mix(col, vec3(0.7, 0.92, 1.0), smoothstep(0.4, 0.75, heat));
        col = mix(col, vec3(1.0), smoothstep(0.85, 1.15, heat));
        float a = mask * uHot;
        if (a < 0.01) discard;
        gl_FragColor = vec4(col * a * 1.5, 1.0);
      }`,
  }));
  // ---- its shock's first front (as Zenith's): a thin ball of pressed air, pale ----
  const shell = new THREE.Mesh(new THREE.SphereGeometry(1, 72, 36), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uOn: { value: 0 }, uFloor: { value: 0 }, uWide: { value: 1 } },
    vertexShader: /* glsl */ `varying vec3 vW; varying vec3 vN; void main() { vN = normalize(mat3(modelMatrix) * position); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: AIR + /* glsl */ `
      uniform float uOn; uniform float uFloor; uniform float uWide; varying vec3 vW; varying vec3 vN;
      void main() {
        vec3 n = normalize(vN); float nv = abs(dot(n, normalize(cameraPosition - vW)));
        float torn = 0.75 + 0.5 * aNoise(vec2(atan(n.z, n.x) * 7.0, n.y * 9.0 - uNow * 2.0));
        float nf = max(1.0 - nv, 0.0), a = (0.04 + 0.9 * nf * nf * nf) * torn + 1.3 * pow(nf, 11.0);
        a += 0.9 * exp(-max(vW.y - uFloor, 0.0) / (1.0 + uWide * 0.03)) * torn;
        a *= uOn;
        if (a < 0.004 || vW.y < uFloor - 2.0) discard;
        gl_FragColor = vec4(vec3(0.86, 0.95, 1.0) * 1.25, min(a, 0.92));
      }`,
  }));
  // ---- the dome of light over where they land: it grows out over everything near, and is gone ----
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uOn: { value: 0 }, uFloor: { value: 0 } },
    vertexShader: /* glsl */ `varying vec3 vW; varying vec3 vN; void main() { vN = normalize(mat3(modelMatrix) * position); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: AIR + /* glsl */ `
      uniform float uOn; uniform float uFloor; varying vec3 vW; varying vec3 vN;
      void main() {
        if (vW.y < uFloor - 1.5) discard;
        vec3 n = normalize(vN); float nv = abs(dot(n, normalize(cameraPosition - vW)));
        float nf = max(1.0 - nv, 0.0), rim = nf * nf, n1 = aNoise3(n * 4.0 + vec3(0.0, -uNow * 1.2, 0.0)), n2 = aNoise3(n * 11.0 + vec3(uNow * 0.8));
        float al = (0.2 + 1.6 * rim + 0.5 * rim * n1 + 0.25 * smoothstep(0.55, 0.8, n2)) * uOn;
        if (al < 0.004) discard;
        vec3 col = mix(vec3(0.14, 0.42, 1.0), vec3(0.9, 0.98, 1.0), clamp(rim * 1.2 + 0.25 * n1, 0.0, 1.0));
        gl_FragColor = vec4(col * al, 1.0);
      }`,
  }));
  for (const m of [collar, tail, shell, dome]) air.share(m.material);
  for (const m of [collar, halo, tail, shell, dome]) { m.visible = false; m.frustumCulled = false; put(m); }
  collar.renderOrder = 9; tail.renderOrder = 7; halo.renderOrder = 6; shell.renderOrder = 6; dome.renderOrder = 6;

  // ---- a pillar of light: streams of it going up. One stands round them as it is gathered; two, one inside the other, go up into the sky from where they land. ----
  const tubeGeo = new THREE.CylinderGeometry(1, 1, 1, 48, 1, true); tubeGeo.translate(0, 0.5, 0);
  const tube = () => {
    const m = new THREE.Mesh(tubeGeo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { uOn: { value: 0 }, uTall: { value: 100 }, uCore: { value: 0 }, uFine: { value: 3.2 }, uSeed: { value: Math.random() * 20 } },
      vertexShader: /* glsl */ `varying vec3 vL; void main() { vL = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: AIR + /* glsl */ `
        varying vec3 vL; uniform float uOn; uniform float uTall; uniform float uCore; uniform float uFine; uniform float uSeed;
        void main() {
          float y = vL.y * uTall;
          vec3 q = vec3(vL.x * uFine, y * 0.22 - uNow * 11.0, vL.z * uFine) + uSeed;
          float n1 = aNoise3(q), n2 = aNoise3(q * vec3(2.7, 2.1, 2.7) + 9.0 - vec3(0.0, uNow * 9.0, 0.0));
          float st = smoothstep(0.46, 0.82, n1 * 0.62 + n2 * 0.5);
          float fade = (1.0 - smoothstep(0.45, 1.0, vL.y)) * smoothstep(0.0, 0.01, vL.y);
          float al = mix(0.025 + 1.35 * st * st, 1.0, uCore) * fade * uOn;
          if (al < 0.004) discard;
          vec3 col = mix(vec3(0.18, 0.5, 1.0), vec3(0.92, 0.98, 1.0), max(st, uCore));
          gl_FragColor = vec4(col * al, 1.0);
        }`,
    }));
    air.share(m.material); m.visible = false; m.frustumCulled = false; m.renderOrder = 7; put(m);
    return m;
  };
  const aura = tube(), beam = tube(), core = tube(), trail = tube(), spot = tube();
  core.material.uniforms.uCore.value = 1; trail.material.uniforms.uCore.value = 0.5; aura.material.uniforms.uFine.value = 9;
  // (and one, thin, on the place where they will land: it is seen from anywhere)
  spot.material.uniforms.uCore.value = 0.4; spot.material.uniforms.uFine.value = 5;

  // ---- the circles written in the air between them and the ground (sigil.js: the one design every spell writes itself in) ----
  const gates = PLACE.map((f, i) => {
    const mesh = new THREE.Mesh(flatGeo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { uNow: U.uNow, tRunes: U.tRunes, uOn: { value: 0 }, uSides: { value: SIDES[i] }, uTurn: { value: (i % 2 ? -1 : 1) * (0.3 + 0.06 * i) }, uWhite: { value: 0 }, uWritten: { value: 0 }, uHeart: { value: i === PLACE.length - 1 ? 1 : 0 }, uSpin: { value: 0 }, uPow: { value: 0 }, uFig: { value: 1 } },
      vertexShader: /* glsl */ `varying vec2 vC; void main() { vC = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        varying vec2 vC; uniform sampler2D tRunes; uniform float uNow; uniform float uOn; uniform float uSides; uniform float uTurn; uniform float uWhite; uniform float uWritten; uniform float uHeart; uniform float uSpin; uniform float uPow; uniform float uFig;
        ` + SIGIL + /* glsl */ `
        void main() {
          float r = length(vC);
          if (r > 1.0) discard;
          // (sigil.js's circle in its heavier hand: the rim with its dial, the band of runes, the figure with a rune in
          // a roundel at each corner, the heart. Light runs round its rim, it has a light of its own about it and
          // across it, and its heart burns as it is charged. Gone through, only its rim is left, going out.)
          float px = length(fwidth(vC)), a = atan(vC.y, vC.x);
          float I = uFig > 0.5 ? sigilBold(vC, uSides, uSpin, uWritten, px) : sgLine(abs(r - 0.955), 0.03, px) * 1.3;
          I *= mix(1.0, 0.8 + 0.35 * sin(a * 3.0 + uNow * (5.0 + 6.0 * uPow) * sign(uTurn)), smoothstep(0.9, 0.925, r));
          float lit = smoothstep(0.0, 0.22, uWritten);
          float glow = exp(-abs(r - 0.955) * 15.0) * (0.2 + 0.3 * uPow) * (1.0 - smoothstep(0.975, 1.0, r)) * lit;
          float fill = 0.0;
          float heart = (exp(-r * r * 110.0) * 0.9 + exp(-r * 9.0) * 0.07) * uPow * smoothstep(0.78, 1.0, uWritten) * uHeart;
          vec3 hue = mix(vec3(0.3, 1.1, 3.0), vec3(3.0, 3.1, 3.3), uWhite);
          vec3 col = hue * (min(I, 1.6) + glow + fill + heart) + vec3(0.9, 1.2, 1.5) * max(I - 0.9, 0.0);
          gl_FragColor = vec4(col * uOn, 1.0);
        }`,
    }));
    mesh.visible = false; mesh.frustumCulled = false; mesh.renderOrder = 8; put(mesh);
    return { mesh, d: 0, r: 1, left: 0, written: 0, flash: 0, passed: false, burst: 0, turn: i * 1.3 };
  });

  // ---- rings of pressed air: left in the sky as they go up, and thrown off each circle as they go through it ----
  const rings = Array.from({ length: 14 }, () => {
    const mesh = new THREE.Mesh(flatGeo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uOn: { value: 0 }, uThin: { value: 0.06 }, uSeed: { value: Math.random() * 30 } },
      vertexShader: /* glsl */ `varying vec2 vC; void main() { vC = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: AIR + /* glsl */ `
        varying vec2 vC; uniform float uOn; uniform float uThin; uniform float uSeed;
        void main() {
          float r = length(vC);
          if (r > 1.0) discard;
          float a = atan(vC.y, vC.x), n = aNoise(vec2(cos(a), sin(a)) * 3.0 + uSeed + uNow * 0.7);
          float e = (r - 0.88) / uThin, rim = exp(-e * e), mist = smoothstep(0.35, 0.88, r) * (1.0 - smoothstep(0.88, 1.0, r)) * 0.25;
          float al = (rim * (0.55 + 0.75 * n) + mist * n) * uOn;
          if (al < 0.004) discard;
          gl_FragColor = vec4(mix(vec3(0.45, 0.78, 1.0), vec3(1.0), rim * 0.8) * al, 1.0);
        }`,
    }));
    air.share(mesh.material); mesh.visible = false; mesh.frustumCulled = false; mesh.renderOrder = 7; put(mesh);
    return { mesh, t: 0, life: 0, r0: 1, r1: 2, power: 1 };
  });

  // ---- lightning: a broken line of light between two places, there for an instant ----
  const bolts = Array.from({ length: 18 }, () => {
    const g = new THREE.BufferGeometry(), n = SEG + 1, pos = new Float32Array(n * 2 * 3), side = new Float32Array(n * 2), idx = [];
    for (let i = 0; i < n; i++) { side[i * 2] = -1; side[i * 2 + 1] = 1; }
    for (let i = 0; i < SEG; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSide', new THREE.BufferAttribute(side, 1)); g.setIndex(idx);
    const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uOn: { value: 0 } },
      vertexShader: /* glsl */ `attribute float aSide; varying float vS; void main() { vS = aSide; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        varying float vS; uniform float uOn;
        void main() {
          float c = min(abs(vS), 1.0), heart = 1.0 - smoothstep(0.05, 0.22, c), glow = pow(max(1.0 - c, 0.0), 2.5);
          gl_FragColor = vec4((vec3(1.0) * heart * 2.8 + vec3(0.28, 0.6, 1.0) * glow * 1.4) * uOn, 1.0);
        }`,
    }));
    mesh.visible = false; mesh.frustumCulled = false; mesh.renderOrder = 9; put(mesh);
    return { mesh, pos, t: 0, life: 0 };
  });
  // ---- the fire it makes where they land (billows.js, as an explosion has) ----
  const cloud = createBillows(air, scene);

  /** Its light on the place (spells.js sets the lamp from it). */
  const light = { x: 0, y: -999, z: 0, r: 30, c: [1.3, 2.0, 2.9], power: 0 };
  /** For the page: the air wavering about them as they fall (page.js `sear`; none of its noon). */
  const sear = { on: false, C: V(), R: 1, power: 0, noon: 0 };
  /** For the page: the frames of an instant (page.js `nova`), in its own colours (`cold`). */
  const nova = { on: false, mode: 0, k: 0, frame: 0, at: new THREE.Vector2(0.5, 0.5), r: 0.1, cold: 1 };
  /** For the page: the dust its wind carries (page.js `dust`). */
  const dust = { on: false, C: V(), R: 0, T: 10, power: 0, floor: 0, tall: 8 };
  /** The eye, taken out to one side to see them land (main.js: as Zenith's `view`). */
  const view = { k: 0, eye: V(), target: V() };

  let phase = 'idle', t = 0, who = null, base = 0, top = HIGH, high = 0, big = 0, W = 0, auto = false, climb = LIFT;
  let shake = 0, white = 0, fov = 0, kick = 0, dark = 0, pace = 1, speed = 0, stall = -1, braced = false, cut = false, real = 0, t0 = -1, cracked = false;
  let beat = 0, pulse = 0, cracks = 0, coil = 0, coiled = false, padW = 0, gripOn = false, deckY = 0, burst = -1, sonic = 0, pierced = false, zap = 0, passed = 0, span = 1, galed = false, backAt = 99, camFar = 80;
  let sky = 0, flick = 0, crawl = 0, fallen = 0, grand = false, ahead = 0, far0 = 1, settled = false, returned = false, shotFov = null, snap = false, turn0 = 0;
  /** The shot the eye has (with `cuts`): its name, and how long it has had it (s, by the clock on the wall). */
  /** How long the eye is kept from them once the blow is over (s): on them in the hollow, in a film's shots; over the hollow, by the eye that goes with them. */
  const hold = cuts === 3 ? CRANE : cuts ? HERO : 0;
  const shot = { name: null, age: 0 }, rig = { eye: V(), to: V(), on: false }, camAt = V(), camTo = V(), wideEye = V(), wideTo = V(), wantE = V(), wantT = V();
  const banks = [], tD = V(); let banked = 34;
  let shockR = 0, shockP = 0, hollow = null, planned = null, sounding = false, pin = null, seed = 0, blowK = 0, blowW = 0.6, bump = 0, lean = 0, ringNext = 0, boltNext = 0;
  const later = [], pools = [], storm = [];
  const P = V(), G = V(), aim = V(0, -999, 0), head = V(), look = V(0, 0, 1), flat = V(0, 0, 1), fall = V(0, -1, 0), want = V(), under = V(), heart = V(), line = V(0, -1, 0), sideA = V(1, 0, 0), sideB = V(0, 0, 1), eyeAt = V(), eyeDir = V(0, 0, -1);
  const tA = V(), tB = V(), tC = V(), toEye = V(), tailY = V(), tailX = V(), tailM = new THREE.Matrix4(), walk = new Float32Array((SEG + 1) * 3);

  // ---- (`warm`) each thing of its own shown small at a place for a frame or two, then put away as it was ----
  let odd = false, warming = 0, carried = false; const warmAt = V(), warmed = [];
  function warmStep() {
    if (!warmed.length) {
      for (const m of parts) { warmed.push([m, m.visible, m.position.clone(), m.scale.clone()]); m.visible = true; m.position.copy(warmAt); m.scale.setScalar(0.02); }
      cloud.set(warmAt, 0.02, 0.02, 3);
    }
    if (--warming > 0) return;
    for (const [m, shown, at, size] of warmed) { m.visible = shown; m.position.copy(at); m.scale.copy(size); }
    warmed.length = 0; cloud.hide();
  }
  /** How strong it is now. */
  const might = () => (phase === 'form' ? M0 + (M1 - M0) * Math.min(1, t / FORM) : W);
  const many = (m) => Math.floor(m) + (Math.random() < m % 1 ? 1 : 0);
  const floor = (x, z) => Math.max(world.ground(x, z), world.water);

  /** A ring of pressed air: where, facing which way, from how wide to how wide, for how long. */
  function ring(p, axis, r0, r1, life, power = 1, thin = 0.06) {
    const r = rings[ringNext++ % rings.length];
    r.t = 0; r.life = life; r.r0 = r0; r.r1 = r1; r.power = power;
    r.mesh.position.copy(p); r.mesh.quaternion.setFromUnitVectors(Z, tC.copy(axis).normalize()); r.mesh.scale.setScalar(r0);
    r.mesh.material.uniforms.uThin.value = thin; r.mesh.material.uniforms.uOn.value = power; r.mesh.visible = true;
  }
  /** A stroke of lightning from one place to another: how wide its light is (m), how long it is there (s), how broken its line is,
   *  and how broad it may be for how far off it is (a hair of a line near the eye is a ruled line: one meant to be seen near is let be broad). */
  function strike(ax, ay, az, bx, by, bz, width, life, jag = 0.14, cap = 0.02) {
    const b = bolts[boltNext++ % bolts.length], Q = b.pos, len = Math.hypot(bx - ax, by - ay, bz - az), step = len * jag * 0.5;
    // (its line: a walk to either side of the straight way, brought back to it at the far end)
    let wx = 0, wy = 0, wz = 0;
    for (let i = 0; i <= SEG; i++) { walk[i * 3] = wx; walk[i * 3 + 1] = wy; walk[i * 3 + 2] = wz; wx += rnd(step); wy += rnd(step * 0.7); wz += rnd(step); }
    const ex = walk[SEG * 3], ey = walk[SEG * 3 + 1], ez = walk[SEG * 3 + 2];
    for (let i = 0; i <= SEG; i++) { const f = i / SEG; walk[i * 3] = ax + (bx - ax) * f + walk[i * 3] - ex * f; walk[i * 3 + 1] = ay + (by - ay) * f + walk[i * 3 + 1] - ey * f; walk[i * 3 + 2] = az + (bz - az) * f + walk[i * 3 + 2] - ez * f; }
    // (drawn as a band turned to the eye, narrowing to its far end)
    for (let i = 0; i <= SEG; i++) {
      const a = Math.max(0, i - 1) * 3, c = Math.min(SEG, i + 1) * 3, o = i * 3;
      tA.set(walk[c] - walk[a], walk[c + 1] - walk[a + 1], walk[c + 2] - walk[a + 2]);
      tB.set(eyeAt.x - walk[o], eyeAt.y - walk[o + 1], eyeAt.z - walk[o + 2]);
      const seen = tB.length(); tA.cross(tB); const l = tA.length() || 1, w = Math.min(width * (1 - 0.55 * (i / SEG)), cap * seen) / l;
      Q[i * 6] = walk[o] - tA.x * w; Q[i * 6 + 1] = walk[o + 1] - tA.y * w; Q[i * 6 + 2] = walk[o + 2] - tA.z * w;
      Q[i * 6 + 3] = walk[o] + tA.x * w; Q[i * 6 + 4] = walk[o + 1] + tA.y * w; Q[i * 6 + 5] = walk[o + 2] + tA.z * w;
    }
    b.mesh.geometry.attributes.position.needsUpdate = true;
    b.t = 0; b.life = life; b.mesh.material.uniforms.uOn.value = 1; b.mesh.visible = true;
  }
  /** What is drawn for an instant is carried on, and put out when its time is up: by the spell's own clock, so that it stands still when the world does. */
  function draw(dt, realDt) {
    for (const r of rings) {
      if (!r.mesh.visible) continue;
      r.t += dt; const k = r.t / r.life;
      if (k >= 1) { r.mesh.visible = false; continue; }
      r.mesh.scale.setScalar(r.r0 + (r.r1 - r.r0) * out3(k)); r.mesh.material.uniforms.uOn.value = r.power * (1 - k) ** 1.5;
    }
    for (const b of bolts) {
      if (!b.mesh.visible) continue;
      b.t += dt; const k = b.t / b.life;
      if (k >= 1) { b.mesh.visible = false; continue; }
      b.mesh.material.uniforms.uOn.value = (1 - k * k) * (0.55 + 0.45 * Math.sin(b.t * 190 + b.life * 40));
    }
    for (const g of gates) {
      if (!g.mesh.visible) continue;
      g.flash = Math.max(0, g.flash - realDt * 2.6);
      const u = g.mesh.material.uniforms;
      if (g.passed) {
        g.burst += Math.max(dt, realDt * 0.85); const k = g.burst / 0.36;
        if (k >= 1) { g.mesh.visible = false; continue; }
        g.mesh.scale.setScalar(g.r * (1 + 1.2 * out3(k))); u.uOn.value = 2.4 * (1 - k) ** 2; u.uWhite.value = 1; u.uWritten.value = 1; u.uPow.value = 1; u.uFig.value = 0;
      } else {
        const pw = phase === 'aloft' ? big : 1;
        g.mesh.scale.setScalar(g.r * (1 + 0.09 * g.flash)); u.uOn.value = (0.62 + 0.3 * pw + 0.5 * g.flash) * Math.min(1, g.written * 5); u.uWhite.value = 0.1 + 0.6 * g.flash; u.uWritten.value = g.written; u.uPow.value = 0.35 + 0.65 * pw; u.uFig.value = 1;
        g.turn += realDt * u.uTurn.value * (1.2 + 2.6 * pw); u.uSpin.value = g.turn;
      }
    }
  }

  /** Lightning in the clouds they gathered: a flash in one of them, and a stroke from it to another, or down to the ground. */
  function flicker() {
    if (!banks.length || sky > 20) return;
    const b = banks[Math.floor(Math.random() * banks.length)], x = b[0] + b[3] * sky, z = b[2] + b[4] * sky, y = b[1];
    spawn({ kind: 6, x, y, z, life: 0.16 + 0.1 * Math.random(), size: [b[5] * 1.4, b[5] * 2.8], colour: WHITE, alpha: 0.6 });
    say('nadirRumble', { x, y, z });
    if (Math.random() < 0.55) {
      const c = banks[Math.floor(Math.random() * banks.length)], x2 = c[0] + c[3] * sky, z2 = c[2] + c[4] * sky;
      if (c !== b && Math.hypot(x2 - x, z2 - z) < 130) strike(x, y, z, x2, c[1], z2, 1.0, 0.14 + 0.1 * Math.random(), 0.16);
    } else {
      const gx = x + rnd(30), gz = z + rnd(30), gy = floor(gx, gz);
      strike(x, y, z, gx, gy, gz, 0.9, 0.16 + 0.08 * Math.random(), 0.12);
      spawn({ kind: 6, x: gx, y: gy + 1, z: gz, life: 0.22, size: [3, 13], colour: WHITE, alpha: 0.85 });
    }
  }
  /** Where they look, as a way; and where on the ground that falls. */
  function sight() {
    const cp = Math.cos(who.pitch);
    look.set(Math.sin(who.yaw) * cp, -Math.sin(who.pitch), Math.cos(who.yaw) * cp);
    flat.set(Math.sin(who.yaw), 0, Math.cos(who.yaw));
    head.copy(who.feet).setY(who.feet.y + 1.66);
    const hit = world.aim(head, look, 380);
    if (hit.none) tA.copy(head).addScaledVector(flat, 70); else tA.copy(hit.point);
    // (never off the meadow: they could not stand where they landed)
    const dx = tA.x - world.home[0], dz = tA.z - world.home[1], e = Math.hypot(dx, dz), most = world.edge - 4;
    if (e > most) { tA.x = world.home[0] + (dx / e) * most; tA.z = world.home[1] + (dz / e) * most; }
    tA.y = floor(tA.x, tA.z);
    if (aim.y < -900) aim.copy(tA); else aim.lerp(tA, 0.35);
  }
  /** The way from their head to where they will land, and two ways across it. */
  function along() {
    head.copy(who.feet).setY(who.feet.y + 1.66);
    line.copy(aim).sub(head); span = line.length() || 1; line.divideScalar(span);
    sideA.crossVectors(line, UP); if (sideA.lengthSq() < 1e-4) sideA.set(1, 0, 0); sideA.normalize(); sideB.crossVectors(sideA, line).normalize();
  }
  /** Where one of the circles is: so far down the line. */
  const place = (g, i) => { g.mesh.position.copy(head).addScaledVector(line, g.d); g.mesh.quaternion.setFromUnitVectors(Z, line); };
  /** A place on the rim of one of the circles. */
  const rim = (g, a, out) => out.copy(g.mesh.position).addScaledVector(sideA, Math.cos(a) * g.r * 0.9).addScaledVector(sideB, Math.sin(a) * g.r * 0.9);

  /** They leave the ground. */
  function launch(height, early) {
    phase = 'rise'; t = 0; top = height; auto = early; grand = height >= HIGH; climb = LIFT * (0.5 + 0.5 * (height / HIGH));
    base = who.feet.y; who.aloft = base; who.ghost = true; carried = true; high = 0; shake = 2.2; kick = 1; burst = 0; sonic = 0; ahead = 0; pierced = false; zap = 0;
    under.copy(who.feet);
    U.uPush.value[3].set(under.x, under.z, 18 + W, 1.0);
    say('nadirRise', { x: under.x, y: base, z: under.z, big: grand ? 1 : 0.6 });
    // (the ground they left: a hollow, cracks running out from it, earth thrown up, dust and torn grass thrown out in a ring)
    { const ux = under.x, uz = under.z, uy = base;
      if (world.digs && world.ground(ux, uz) > world.water + 0.05) {
        // (the hollow: worked out as it was gathered, if it was gathered to the full where they stand, and then only written down)
        const r = 2.6 + 0.3 * W, deep = 0.5 + 0.08 * W, mine = lift && lift.r === r && lift.depth === deep && Math.hypot(lift.x - ux, lift.z - uz) < 0.3;
        world.dig(mine ? lift.x : ux, mine ? lift.z : uz, r, deep, { rays: 1, later: true, plan: mine ? lift : null });
        // (the physics is told in the same frame, to lay it a little at a time: what is left untold, Gather has laid all at once)
        world.tellDug?.(Infinity, 2, true);
        soon.push(() => {
          if (world.gash) for (let i = 0, n = Math.round((6 + Math.floor(Math.random() * 3)) * (0.5 + 0.5 * given)); i < n; i++) {
            const a = (i / n) * 6.283 + rnd(0.3), pts = []; let x = ux + Math.cos(a) * 2.2, z = uz + Math.sin(a) * 2.2, b = a;
            for (let s = 0, m = 4 + Math.floor(Math.random() * 3); s < m; s++) { pts.push([x, z]); b += rnd(0.5); x += Math.cos(b) * (1.4 + 1.6 * Math.random()); z += Math.sin(b) * (1.4 + 1.6 * Math.random()); }
            world.gash(pts, 0.35 + 0.3 * Math.random(), 0.3 + 0.35 * Math.random(), { later: true });
          }
          world.tellDug?.(Infinity, 2, true);
        }, () => { heave(ux, uz, 3.2, { sods: 14, clods: 26, power: 1.1 }); ruin?.blast(tA.set(ux, uy + 0.6, uz), 5.5, 2); });
      } else soon.push(() => ruin?.blast(tA.set(ux, uy + 0.6, uz), 5.5, 2));
      lift = null; }
    ring(tA.set(under.x, base + 0.5, under.z), UP, 2, 38 + 3 * W, 0.9, 1.7, 0.05);
    for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283 + rnd(0.4), d = 8 + 10 * Math.random(), x = under.x + Math.cos(a) * d, z = under.z + Math.sin(a) * d; strike(under.x, base + 1.2, under.z, x, floor(x, z) + 0.2, z, 0.3, 0.22 + 0.1 * Math.random(), 0.2); }
    for (let i = 0; i < 90; i++) { const a = (i / 90) * 6.283 + rnd(0.1), sp = 8 + 16 * Math.random(); spawn({ kind: 2, x: under.x + Math.cos(a) * 0.9, y: base + 0.3, z: under.z + Math.sin(a) * 0.9, vx: Math.cos(a) * sp, vy: 0.6 + 2.6 * Math.random(), vz: Math.sin(a) * sp, life: 1.4 + 1.2 * Math.random(), size: [0.9, 4 + 4 * Math.random()], colour: [0.56, 0.47, 0.34], alpha: 0.42, drag: 2 }); }
    for (let i = 0; i < 110; i++) { const a = Math.random() * 6.283, sp = 4 + 14 * Math.random(); spawn({ kind: 4, x: under.x + Math.cos(a), y: base + 0.3, z: under.z + Math.sin(a), vx: Math.cos(a) * sp, vy: 4 + 12 * Math.random(), vz: Math.sin(a) * sp, life: 1.6 + 1.6 * Math.random(), size: [0.05, 0.05], colour: Math.random() < 0.6 ? [0.3, 0.55, 0.14] : [0.4, 0.32, 0.2], grav: -9, drag: 0.8 }); }
    for (let i = 0; i < 70; i++) { const a = Math.random() * 6.283, sp = 6 + 22 * Math.random(); spawn({ kind: 1, x: under.x, y: base + 0.6, z: under.z, vx: Math.cos(a) * sp, vy: 3 + 14 * Math.random(), vz: Math.sin(a) * sp, life: 0.7 + 0.8 * Math.random(), size: [0.08, 0.03], colour: PALE, grav: -6, drag: 0.6 }); }
    spawn({ kind: 6, x: under.x, y: base + 1, z: under.z, life: 0.45, size: [6, 22], colour: WHITE, alpha: 1.0 });
    if (grand) for (let i = 0; i < 30; i++) { const a = Math.random() * 6.283, d = 36 * Math.sqrt(Math.random()), s0 = 11 + 5 * Math.random(); spawn({ kind: 2, x: under.x + Math.cos(a) * d, y: base + DECK + rnd(2), z: under.z + Math.sin(a) * d, vx: 0, vy: 0, vz: 0, life: 0.66, size: [s0, s0 * 1.15], colour: [0.4, 0.44, 0.6], alpha: 0.9, drag: 0, grav: 0, wind: 0, rot: Math.random() * 6.283 }); }
  }

  /** They come down. */
  function dive() {
    phase = 'dive'; t = 0; speed = V0; stall = -1; braced = false; cut = false; kick = 1; auto = false; passed = 0; bump = 0; fallen = 0;
    P.copy(who.feet);
    fall.copy(aim).sub(P); if (fall.y > -0.3 * fall.length()) fall.y = -0.3 * Math.hypot(fall.x, fall.z) - 0.01; fall.normalize();
    // (the circles: any not yet written are written at once; from now each is so far from where they will land)
    along(); far0 = span;
    let late = false;
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      { g.d = PLACE[i] * Math.max(20, span - 6); g.r = Math.min(WIDEST, g.d * WIDE[i]); } g.left = span - g.d;
      if (g.written < 1) { g.written = 1; g.flash = 1; late = true; }
      g.passed = false; g.burst = 0; place(g, i); g.mesh.visible = true;
    }
    if (late) say('nadirGate', { i: 4 });
    aura.visible = false; U.uShock.value.w = 0;
    // (the hollow it will dig is worked out in the stillness before they land: only then is it known where that is, since they steer as they fall)
    planned = null; hollow = null;
    say('nadirDive', { x: P.x, y: P.y, z: P.z });
  }

  /** They go through one of the circles: it breaks, and they are faster for it. */
  function through(g, i) {
    g.passed = true; g.burst = 0; passed++; white = Math.max(white, 0.12); kick = 1; bump = 1; shake = Math.max(shake, 1.8);
    if (gates[i + 1] && !gates[i + 1].passed) gates[i + 1].flash = 1;
    // (a ring of pressed air off it, and another thrown on ahead of them, which they overtake)
    const gr = Math.min(g.r, 14); // (what goes off it is sized as for one no wider than this: the first is far wider)
    ring(g.mesh.position, line, g.r * 0.9, g.r + gr * 2.6, 0.6, 1.6, 0.05);
    ring(tA.copy(head).addScaledVector(fall, 5 + speed * 0.09), fall, 0.8, 7 + gr, 0.3, 1.5, 0.08);
    for (let q = 0; q < 30; q++) { const a = Math.random() * 6.283, sp = 10 + 24 * Math.random(); rim(g, a, tA); tB.copy(sideA).multiplyScalar(Math.cos(a)).addScaledVector(sideB, Math.sin(a)); spawn({ kind: 3, x: tA.x, y: tA.y, z: tA.z, vx: tB.x * sp, vy: tB.y * sp, vz: tB.z * sp, life: 0.4 + 0.4 * Math.random(), size: [0.3 + 0.3 * Math.random(), 0.05], colour: Math.random() < 0.4 ? WHITE : PALE }); }
    for (let q = 0; q < 2; q++) { rim(g, Math.random() * 6.283, tC); strike(tC.x, tC.y, tC.z, head.x + fall.x * 6, head.y + fall.y * 6, head.z + fall.z * 6, 0.12 + 0.03 * gr, 0.14, 0.18); }
    say('nadirThrough', { i });
  }

  /** The eye is taken out to one side, to where the whole of it can be seen: clear of trees and of what is built, if such a place is to be had. */
  function frame(at) {
    const ax = at.x, ay = at.y, az = at.z, hl = Math.hypot(fall.x, fall.z) || 1, bx = -fall.x / hl, bz = -fall.z / hl;
    let best = null;
    for (const [ang, far, up] of [[1.2, 80, 5], [-1.2, 80, 5], [0.65, 84, 6], [-0.65, 84, 6], [1.2, 84, 15], [-1.2, 84, 15], [0, 88, 14], [2.2, 84, 12], [-2.2, 84, 12]]) {
      const c = Math.cos(ang), s = Math.sin(ang), dx = bx * c - bz * s, dz = bx * s + bz * c, ex = ax + dx * far, ez = az + dz * far;
      if (Math.hypot(ex - world.home[0], ez - world.home[1]) > world.edge + 24) continue;
      const ey = floor(ex, ez) + up;
      if (!best) best = [ex, ey, ez, far];
      tA.set(ex, ey, ez); tB.set(ax, ay + 7, az).sub(tA); const d = tB.length(); tB.divideScalar(d);
      const hit = world.aim(tA, tB, d);
      if (!hit.none && hit.dist < d - 8) continue;
      if (ruin?.ray && ruin.ray(tA, tB, d - 14) != null) continue;
      best = [ex, ey, ez, far]; break;
    }
    if (!best) best = [ax + bx * 80, floor(ax + bx * 80, az + bz * 80) + 14, az + bz * 80, 80];
    view.eye.set(best[0], best[1], best[2]); view.target.set(ax, ay + 6, az); view.k = 1; camFar = best[3]; wideEye.copy(view.eye); wideTo.copy(view.target); cut = true;
  }

  function land() {
    spot.visible = false; phase = 'after'; t = 0; real = 0; t0 = -1; cracked = false; galed = false; shockR = 0; shockP = 0; white = 0; shake = 3 + 0.2 * W; kick = 1; pace = 0.02; bump = 0; stall = -1; zap = 0;
    // (on the very place they meant to land, if they came down there: the hollow worked out as they fell is of that place and no other)
    const meant = Boolean(planned && hollow && Math.hypot(planned.x - P.x, planned.z - P.z) < 1.5);
    if (meant) G.set(planned.x, 0, planned.z); else G.set(P.x, 0, P.z);
    const g = world.ground(G.x, G.z), wet = g < world.water && (world.boiled?.(G.x, G.z) ?? 0) < 0.5, y = wet ? world.water : g;
    G.y = y;
    for (const q of gates) if (!q.passed && q.mesh.visible) { q.passed = true; q.burst = 0; }
    // (on water: all of it within what they burn goes up as steam, as under Zenith)
    pools.length = 0;
    if (wet) {
      const far = 2.5 + W * 2.9;
      for (let i = 0; i < 130; i++) { const a = Math.random() * 6.283, d = far * Math.sqrt(Math.random()), x = G.x + Math.cos(a) * d, z = G.z + Math.sin(a) * d, bed = world.ground(x, z); if (bed < world.water - 0.04 && (world.boiled?.(x, z) ?? 0) < 0.5) pools.push([x, z, bed]); }
      if (!pools.length) pools.push([G.x, G.z, g]);
      world.boil?.(G.x, G.z, far * 1.06);
    } else if (world.digs && W > 0.8) world.boil?.(G.x, G.z, W * 2.2 + 3.5); // (no water comes into the hollow they stand in)
    say('nadirImpact', { x: G.x, y, z: G.z, R: W });
    // (the hollow: the one worked out as they fell, if they landed where they meant to; else worked out now, in the stillness of its frames)
    if (world.digs && !wet && W > 0.8) {
      world.dig(G.x, G.z, meant ? hollow.r : W * 2.2 + 1.5, meant ? hollow.depth : Math.min(8.5, 0.6 + W * 0.75), { rays: 1, later: true, plan: meant ? hollow : null });
      world.tellDug?.(Infinity, 2, true);
    }
    hollow = null; planned = null;
    // (and they are standing in it)
    carried = false; who.aloft = null; who.ghost = false; who.feet.set(G.x, world.ground(G.x, G.z), G.z); who.vel.set(0, 0, 0); who.grounded = true; who.landed = 6;
    U.uPush.value[3].w = 0;
    // (the eye, if it was never taken out: the fall was too short for its stillness)
    if (!cut && grand && W > 3) frame(G);
    backAt = cut ? Math.max(3.4, (camFar - 3) / GALE + LAG + 2.3) : 0.3;
    later.length = 0;
    // (what it does to the place, one thing a frame through the frames of its instant: what is built is broken; earth is thrown
    // up; the ground is burnt; fire is set; cracks run out from its rim, further the harder they landed)
    const crack = (half) => {
      if (!world.gash || wet || W <= 3) return;
      const r0 = W * 2.2 + 1.2;
      for (let i = half, n = Math.round((7 + Math.floor(W * 0.6)) * (0.5 + 0.5 * given)); i < n; i += 2) {
        const a = (i / n) * 6.283 + rnd(0.35), pts = []; let x = G.x + Math.cos(a) * r0, z = G.z + Math.sin(a) * r0, b = a;
        for (let s = 0, m = 5 + Math.floor(Math.random() * 5); s < m; s++) { pts.push([x, z]); b += rnd(0.45); const d = 2.4 + 3 * Math.random(); x += Math.cos(b) * d; z += Math.sin(b) * d; }
        world.gash(pts, 0.6 + 0.7 * Math.random(), 0.7 + 1.0 * Math.random(), { later: true });
      }
      world.tellDug?.(Infinity, 2, true);
    };
    later.push(() => {
      ruin?.blast(tA.set(G.x, y + 1, G.z), 5 + W * 4.2, 3 + 0.3 * W);
    }, () => {
      if (world.digs && !wet && W > 0.8) heave(G.x, G.z, W * 1.5, { sods: 22, clods: 56, power: 1.4 });
    }, () => {
      if (!wet) { fire?.scorch(G.x, G.z, 2.5 + W * 2.9); world.mark(G.x, G.z, 4 + W * 3.6, 0, 1); world.mark(G.x, G.z, 4 + W * 3.6, 3, -1); }
    }, () => {
      if (fire) for (let n = 0; n < (8 + W * 2.4) * (0.4 + 0.6 * given); n++) { const a = Math.random() * 6.283, d = (2.5 + W * 2.9) * (1 + 0.7 * Math.random()); fire.ignite(G.x + Math.cos(a) * d, G.z + Math.sin(a) * d, 2 + 2 * Math.random(), 1); }
      if (fire) for (let i = 1; i < world.trees.length; i++) { const tr = world.trees[i]; if (tr && tr.burnt < 0.9 && Math.hypot(tr.x - G.x, tr.z - G.z) < 8 + W * 5.5) fire.kindle(tr); }
    }, () => crack(0), () => crack(1));
    // (lightning, for some seconds after: first all round, seen from where the eye is; then on the rim of the hollow, about whoever stands in it)
    storm.length = 0;
    if (W > 3) {
      for (let i = 0; i < 14; i++) storm.push({ at: 0.05 + 0.25 * i + 0.08 * Math.random(), far: (2.5 + W * 2.9) * (0.5 + 1.5 * Math.random()), wide: 1.7 });
      for (let i = 0; i < 8; i++) storm.push({ at: backAt + 0.25 + 0.42 * i + 0.2 * Math.random(), far: (W * 2.2 + 1.5) * (1.0 + 0.5 * Math.random()), wide: 1.0, front: true });
    }
    const N = 0.3 + 0.7 * Math.min(1, W / MIGHT);
    // fire thrown up and out, embers far, and smoke (over water: steam)
    for (let i = 0; i < 150 * N; i++) { const a = Math.random() * 6.283, sp = 6 + 26 * Math.random(), r0 = W * 1.2 * Math.random(); spawn({ kind: 0, x: G.x + Math.cos(a) * r0, y: y + 0.5 + W * 0.6 * Math.random(), z: G.z + Math.sin(a) * r0, vx: Math.cos(a) * sp, vy: 4 + 20 * Math.random(), vz: Math.sin(a) * sp, life: 0.7 + 0.9 * Math.random(), size: [1.6 + W * 0.25, 0.4], drag: 1.6 }); }
    for (let i = 0; i < 320 * N; i++) { const a = Math.random() * 6.283, sp = 10 + 52 * Math.random(); spawn({ kind: 1, x: G.x + Math.cos(a) * W * 0.6, y: y + 0.6, z: G.z + Math.sin(a) * W * 0.6, vx: Math.cos(a) * sp, vy: 8 + 40 * Math.random(), vz: Math.sin(a) * sp, life: 1.4 + 2.2 * Math.random(), size: [0.12, 0.04], colour: Math.random() < 0.55 ? [0.7, 0.9, 1] : [1, 0.6 + 0.3 * Math.random(), 0.2], grav: -12, drag: 0.5 }); }
    for (let i = 0; i < 130 * N; i++) { const a = Math.random() * 6.283, sp = 8 + 26 * Math.random(), r0 = W * (0.5 + 1.2 * Math.random()); spawn({ kind: 2, x: G.x + Math.cos(a) * r0, y: y + 0.6 + 1.5 * Math.random(), z: G.z + Math.sin(a) * r0, vx: Math.cos(a) * sp, vy: 1 + 6 * Math.random(), vz: Math.sin(a) * sp, life: 3 + 3 * Math.random(), size: [2.5, 9 + 6 * Math.random()], colour: wet ? [0.93, 0.96, 1] : [0.2, 0.16, 0.13], alpha: wet ? 0.5 : 0.42, drag: 1.2 }); }
    if (wet) for (let i = 0; i < 260 * N; i++) spawn({ kind: 2, x: G.x + rnd(W * 1.4), y: y + 0.5 + W * Math.random(), z: G.z + rnd(W * 1.4), vx: rnd(5), vy: 8 + 22 * Math.random(), vz: rnd(5), life: 4 + 4 * Math.random(), size: [4, 15 + 10 * Math.random()], colour: [0.95, 0.97, 1], alpha: 0.55, drag: 0.5 });
    spawn({ kind: 6, x: G.x, y: y + 3, z: G.z, life: 0.55, size: [14 + W * 2, 60 + W * 9], colour: WHITE, alpha: 1.2 });
  }

  /** With `cuts`: which shot the eye has now, of those `direct` knows; null, their own eyes. */
  function plan() {
    const tau = t0 < 0 ? -1 : t - t0, on = fallen / far0;
    if (phase === 'form') return cuts === 3 ? 'rig' : cuts === 2 ? (t < 1.15 ? 'orbit' : t < 1.8 ? 'back' : t < 2.5 ? 'face' : 'low') : t > FORM - 0.5 ? 'low' : null;
    if (!grand) return null;
    if (phase === 'rise') return cuts === 3 ? 'rig' : t < 0.3 ? 'launch' : cuts === 2 ? 'apex' : null;
    if (phase === 'aloft') return cuts === 3 ? 'rig' : cuts === 2 ? (t < 1.1 ? 'sun' : 'shoulder') : null;
    if (phase === 'dive') return cuts === 3 ? 'rig' : cut ? 'wide' : cuts === 2 ? (on < 0.27 ? 'front' : on < 0.56 ? 'side' : 'chase') : null;
    if (phase === 'after' && cut && !returned) return cuts === 3 ? 'rig' : tau > backAt ? 'hero' : cuts === 2 && tau > 0.85 && tau < 2.2 ? 'aerial' : 'wide';
    return null;
  }
  /** Where in the hollow the eye can stand and see them, with none of its broken floor between: which way from them (`heroA`), and how far off the ground (`heroUp`). */
  let heroA = 0, heroUp = 0.9, seated = false; const NEAR = 3.7;
  function seat() {
    const B = who.feet; let best = -99;
    // (each place it might stand is tried for how clear the way is to them, and to either side of them)
    for (const off of [0.45, -0.45, 1.0, -1.0, 1.7, -1.7, 2.5, -2.5, 3.14]) {
      for (const up of [0.65, 1.0, 1.4]) {
        const a = who.yaw + off, ex = B.x + Math.sin(a) * NEAR, ez = B.z + Math.cos(a) * NEAR, ey = floor(ex, ez) + up; let least = 1.5;
        for (const side of [0, -2.4, 2.4]) {
          const tx = B.x + Math.cos(a) * side, tz = B.z - Math.sin(a) * side, ty = B.y + (side ? 0.7 : 1.25);
          for (let i = 1; i < 12; i++) { const f = i / 12; least = Math.min(least, ey + (ty - ey) * f - floor(ex + (tx - ex) * f, ez + (tz - ez) * f)); }
        }
        const score = Math.min(least, 0.7) - 0.14 * Math.abs(off) - 0.05 * up;
        if (score > best) { best = score; heroA = a; heroUp = up + Math.max(0, 0.4 - least); }
      }
    }
  }
  /** With `cuts`: the eye is given its shot. Each is a place to see from and a thing to look at; `shotFov` is how much wider (or narrower) it sees. */
  function direct(realDt) {
    const name = plan(), B = who.feet, ax = Math.sin(who.yaw), az = Math.cos(who.yaw), sx = -az, sz = ax, tau = t0 < 0 ? -1 : t - t0;
    const fresh = name !== shot.name;
    if (fresh) {
      shot.name = name; shot.age = 0; snap = true;
      if (name === 'orbit') turn0 = who.yaw + 2.4;
      if (name === 'hero') seat();
      if (name === 'low') { camAt.set(B.x + ax * 2.1 + sx * 0.9, 0, B.z + az * 2.1 + sz * 0.9); camAt.y = Math.max(floor(camAt.x, camAt.z), B.y) + 0.35; camTo.set(B.x, B.y + 1.5, B.z); }
      if (name === 'launch') { camAt.set(under.x + ax * 11 + sx * 5, 0, under.z + az * 11 + sz * 5); camAt.y = Math.max(floor(camAt.x, camAt.z), base) + 0.6; camTo.set(under.x, base + 1.4, under.z); }
      if (name === 'apex') { camAt.set(under.x + sx * 3.0 + ax * 2.6, base + top + 4.2, under.z + sz * 3.0 + az * 2.6); camTo.set(B.x, B.y + 1.2, B.z); }
      if (name === 'aerial') {
        // (from high and far, over the meadow: toward its middle if they landed near its edge)
        let dx = world.home[0] - G.x, dz = world.home[1] - G.z; const l = Math.hypot(dx, dz);
        if (l > 30) { dx /= l; dz /= l; } else { dx = wideEye.x - G.x; dz = wideEye.z - G.z; const m = Math.hypot(dx, dz) || 1; dx /= m; dz /= m; const c = Math.cos(0.8), q = Math.sin(0.8), rx = dx * c - dz * q; dz = dx * q + dz * c; dx = rx; }
        camAt.set(G.x + dx * 118, G.y + 78, G.z + dz * 118); camTo.set(G.x, G.y + 10, G.z);
      }
      if (name === 'front') camAt.copy(head).addScaledVector(line, 0.2 * far0 + 16).addScaledVector(sideA, 2.6).addScaledVector(sideB, -1.2);
    } else shot.age += realDt;
    if (name == null) {
      // (let go of early, the eye that went with them goes back to their own: it is not cut back)
      if (rig.on && view.k > 0 && phase !== 'after' && phase !== 'idle') { view.k = Math.max(0, view.k - realDt * 4.5); if (view.k > 0) return; }
      view.k = 0; rig.on = false; seated = false; return;
    }
    view.k = 1;
    const age = shot.age, E = view.eye, T = view.target;
    if (name === 'low') {
      // from the grass before them, looking up: they stand over the eye; and when they go, it goes up after them
      E.copy(camAt); camTo.lerp(tA.set(B.x, B.y + 1.5, B.z), Math.min(1, realDt * 20)); T.copy(camTo); shotFov = 8;
    } else if (name === 'launch') {
      // from off in the grass: the ground breaks under them, and they are gone up their pillar
      E.copy(camAt); camTo.lerp(tA.set(B.x, B.y + 1.0, B.z), Math.min(1, realDt * 14)); T.copy(camTo); shotFov = 10;
    } else if (name === 'back') {
      // from behind them, low: over their shoulder the day goes dark, and the clouds come in
      E.set(B.x - ax * 3.1 + sx * 1.25, B.y + 0.8, B.z - az * 3.1 + sz * 1.25); T.set(B.x + ax * 10, B.y + 6.2, B.z + az * 10); shotFov = 10;
    } else if (name === 'chase') {
      // after them, at their back: the last of the circles, and the ground
      E.copy(P).addScaledVector(fall, -5.5).addScaledVector(sideB, 1.6).addScaledVector(sideA, 0.5); T.copy(P).addScaledVector(fall, 40); shotFov = 10;
    } else if (name === 'aerial') {
      // from high over the meadow: its dust going out over the ground in a ring
      E.copy(camAt); E.y += 4 * age; T.copy(camTo); shotFov = -6;
    } else if (name === 'orbit') {
      // going round them, close and low, as it begins
      const a = turn0 + 0.7 * age, r = 2.7 - 0.25 * age; E.set(B.x + Math.sin(a) * r, 0, B.z + Math.cos(a) * r); E.y = Math.max(floor(E.x, E.z), B.y) + 0.95 + 0.25 * age; T.set(B.x, B.y + 1.3, B.z); shotFov = 6 - 5 * pulse;
    } else if (name === 'face') {
      // their face, from a little under it
      E.set(B.x + ax * 2.0 + sx * 0.6, B.y + 1.2, B.z + az * 2.0 + sz * 0.6); T.set(B.x, B.y + 1.6, B.z); shotFov = -24 - 3 * pulse;
    } else if (name === 'apex') {
      // from where they are going, looking down their pillar: they come up at the eye through the clouds, and stop under it
      E.copy(camAt); camTo.lerp(tA.set(B.x, B.y + 1.2, B.z), Math.min(1, realDt * 22)); T.copy(camTo); shotFov = -12;
    } else if (name === 'sun') {
      // from under them, the sun behind them
      const d = 8.5 - 0.6 * Math.min(2, age); T.set(B.x, B.y + 1.3, B.z); E.copy(T).addScaledVector(SUN, -d); shotFov = -22;
    } else if (name === 'shoulder') {
      // over their shoulder, down the way they will fall
      E.copy(head).addScaledVector(line, -3.4).addScaledVector(sideB, 0.9).addScaledVector(sideA, 1.25); if (age <= 0) camTo.copy(aim); camTo.lerp(aim, Math.min(1, realDt * 5)); T.copy(camTo); shotFov = 4;
    } else if (name === 'front') {
      // on the way they fall, a little to one side of it: they come at the eye
      E.copy(camAt); T.set(B.x, B.y + 1.2, B.z); shotFov = -8;
    } else if (name === 'side') {
      // ahead of them and to one side, kept there: they are seen coming, and going through a circle
      E.copy(P).addScaledVector(sideA, 15).addScaledVector(fall, 22).addScaledVector(sideB, 3); T.set(P.x, P.y + 1.2, P.z); shotFov = 6;
    } else if (name === 'hero') {
      // in the hollow before them, low: they stand in what they made
      const d = NEAR - 0.22 * age; E.set(B.x + Math.sin(heroA) * d, 0, B.z + Math.cos(heroA) * d); E.y = floor(E.x, E.z) + heroUp; T.set(B.x, B.y + 1.25, B.z); shotFov = -4;
    } else if (name === 'rig') {
      // one eye for all of it, which goes with them: behind them as it is gathered, left behind as they go up and
      // coming after, at their shoulder in the sky, after them as they fall, round them in the stillness, thrown
      // back from the blow, and down into the hollow
      let rate = 6;
      // (as it is gathered: round to their side and in to them, and down, so that they stand up against the sky they are going into)
      if (phase === 'form') { const k = Math.min(1, t / FORM), a = who.yaw + Math.PI + 0.5 + 0.42 * t, r = 5.4 - 2.0 * k - 0.3 * coil; rate = 2.6 + 3.4 * Math.min(1, t / 0.9); wantE.set(B.x + Math.sin(a) * r, B.y + 1.8 - 0.9 * k, B.z + Math.cos(a) * r); wantT.set(B.x, B.y + 1.25 + 0.3 * k - 0.12 * coil, B.z); }
      else if (phase === 'rise') {
        wantE.set(B.x - ax * 7 + sx * 3, B.y - 2.5, B.z - az * 7 + sz * 3); wantT.set(B.x, B.y + 2, B.z); rate = 4.2;
        // (until it is above the trees it goes up close by the way they went, which is clear: not across to where it will ride, through a tree's leaves)
        const low = 1 - sstep(16, 30, rig.eye.y - floor(rig.eye.x, rig.eye.z));
        if (low > 0) { const dx = rig.eye.x - under.x, dz = rig.eye.z - under.z, d = Math.hypot(dx, dz) || 1, near = Math.min(d, 2.6); wantE.x += (under.x + (dx / d) * near - wantE.x) * low; wantE.z += (under.z + (dz / d) * near - wantE.z) * low; }
      }
      else if (phase === 'aloft') { wantE.copy(head).addScaledVector(line, -7).addScaledVector(sideB, 2.4).addScaledVector(sideA, 1.8); wantT.copy(aim); rate = 3; }
      else if (phase === 'dive' && stall < 0) { wantE.copy(P).addScaledVector(fall, -8).addScaledVector(sideB, 2.2).addScaledVector(sideA, 0.8); wantT.copy(P).addScaledVector(fall, 40); rate = 9; }
      else if (phase === 'dive') { wantE.copy(P).addScaledVector(sideA, 10).addScaledVector(sideB, 2.5).addScaledVector(fall, -2); wantT.set(P.x, P.y + 1.2, P.z); rate = 4.5; }
      else {
        // (thrown back from the blow; and when it is over, up over the hollow it made: that is what is looked at last, not them)
        const hl = Math.hypot(fall.x, fall.z), bx = hl > 1e-3 ? -fall.x / hl : -ax, bz = hl > 1e-3 ? -fall.z / hl : -az, c = Math.cos(0.7), q = Math.sin(0.7), dx = bx * c - bz * q, dz = bx * q + bz * c;
        if (tau <= backAt) { wantE.set(G.x + dx * 56, 0, G.z + dz * 56); wantE.y = floor(wantE.x, wantE.z) + 17; wantT.set(G.x, G.y + 6 + Math.min(20, Math.max(0, tau) * 9), G.z); rate = 3.2; }
        else { wantE.set(G.x + dx * 44, G.y + 40, G.z + dz * 44); wantT.set(G.x, G.y - 2, G.z); rate = 1.7; }
      }
      // (as it begins it sets out from where their own eye was, and draws off from there)
      if (!rig.on) { rig.on = true; if (phase === 'form' && t < 0.3) { rig.eye.copy(eyeAt); rig.to.copy(eyeAt).addScaledVector(eyeDir, 8); } else { rig.eye.copy(wantE); rig.to.copy(wantT); } }
      rig.eye.lerp(wantE, 1 - Math.exp(-realDt * rate)); rig.to.lerp(wantT, 1 - Math.exp(-realDt * rate * 1.6));
      rig.eye.y = Math.max(rig.eye.y, floor(rig.eye.x, rig.eye.z) + 0.4);
      // (and it does not go through a tree's leaves: out of any clump of them it would be in, the short way)
      if (world.trees) for (let i = 1; i < world.trees.length; i++) {
        const tr = world.trees[i]; if (!tr || tr.gone || !tr.clumps || Math.abs(tr.x - rig.eye.x) > 16 || Math.abs(tr.z - rig.eye.z) > 16) continue;
        for (const c of tr.clumps) { const dx = rig.eye.x - c[0], dy = rig.eye.y - c[1], dz = rig.eye.z - c[2], d = Math.hypot(dx, dy, dz), far = c[3] + 0.8; if (d < far) { const f = far / (d || 1); rig.eye.set(c[0] + dx * f, c[1] + dy * f, c[2] + dz * f); } }
      }
      E.copy(rig.eye); T.copy(rig.to); shotFov = phase === 'form' ? -2 : 0;
    }
  }

  function show(camera) {
    const falling = phase === 'dive', flying = falling || phase === 'rise';
    head.copy(who ? who.feet : P).setY((who ? who.feet.y : P.y) + 1.2);
    const far = camera.position.distanceTo(tA.copy(head).setY(head.y + 0.46)), outside = far > 1.4, grow = outside ? 1 + Math.min(2.4, far / 40) : 1;
    // (seen from outside while it is gathered, on the ground or in the sky: a flame of its light stands up about them)
    const hero = cuts > 0 && phase === 'after' && cut && settled && !returned;
    const standing = outside && (phase === 'form' || phase === 'aloft' || hero), on = flying || standing;
    const k = falling ? Math.min(1, t / 0.2) * Math.min(1, speed / V1) ** 0.5 * (1 + 0.6 * bump) : phase === 'rise' ? 0.85 * (1 - t / climb) : standing ? (phase === 'form' ? 0.2 + 0.5 * Math.min(1, t / FORM) + 0.3 * pulse : hero ? 0.55 : 0.55 + 0.35 * big) : 0;
    collar.visible = flying && k > 0.01 && !outside;
    if (collar.visible) {
      collar.position.copy(camera.position); collar.scale.setScalar(1.5);
      collar.material.uniforms.uOn.value = k; collar.material.uniforms.uFast.value = Math.min(1.5, speed / V1);
      collar.material.uniforms.uFall.value.copy(falling ? fall : UP);
    }
    tA.copy(camera.position).sub(head); const behind = -tA.dot(fall); tA.addScaledVector(fall, behind);
    const clear = behind > 0 ? sstep(3, 9, tA.length()) : 1;
    trail.visible = falling && outside && k > 0.01 && fallen > 6 && clear > 0.02;
    if (trail.visible) {
      const len = Math.min(280, fallen), wide = 0.5 * grow;
      trail.position.copy(head); trail.quaternion.setFromUnitVectors(UP, tC.copy(fall).negate()); trail.scale.set(wide, len, wide);
      trail.material.uniforms.uOn.value = 2.2 * Math.min(1, k) * clear; trail.material.uniforms.uTall.value = len;
    }
    halo.visible = tail.visible = on && outside;
    if (halo.visible) {
      const way = falling ? fall : phase === 'rise' ? UP : DOWN;
      toEye.copy(camera.position).sub(head).normalize();
      tailY.copy(way).negate(); tailY.addScaledVector(toEye, -tailY.dot(toEye));
      const seen = tailY.length();
      if (seen < 0.05) tailY.copy(camera.up).addScaledVector(toEye, -camera.up.dot(toEye));
      tailY.normalize(); tailX.crossVectors(tailY, toEye).normalize();
      // (as it is gathered the flame about them grows over them, wide and high; and is drawn down into them at the last)
      const forming = standing && phase === 'form', ef = forming ? 1 - (1 - Math.min(1, t / FORM)) ** 2 : 0;
      const len = forming ? (2.6 + 3.4 * ef + 0.7 * pulse) * (1 - 0.5 * coil) : standing ? 2.5 + 1.3 * k : (3 + 14 * Math.min(1.5, speed / V1) * Math.max(0.3, seen)) * grow;
      tail.quaternion.setFromRotationMatrix(tailM.makeBasis(tailX, tailY, toEye)); tail.position.copy(head); if (standing) { tail.position.y -= 1.25; tail.position.addScaledVector(toEye, -0.6); }
      tail.scale.set((forming ? (1.5 + 0.9 * ef) * (1 - 0.35 * coil) : standing ? 1.5 : 1.6) * grow, 1.2 * len, 1);
      tail.material.uniforms.uHot.value = forming ? (0.4 + 0.35 * ef + 0.2 * pulse + 0.1 * coil) * (1 - sstep(0.3, 0.55, toEye.y)) : standing ? (0.3 + 0.6 * k) * (1 - sstep(0.3, 0.55, toEye.y)) : Math.min(1.4, k * 1.2); tail.material.uniforms.uLen.value = len; tail.material.uniforms.uSeed.value = seed;
      halo.position.copy(head); if (standing) halo.position.addScaledVector(toEye, -0.7); halo.scale.setScalar((forming ? 4.4 - 1.4 * coil : standing ? 4 : falling ? 8 : 5.5) * grow); halo.quaternion.copy(camera.quaternion); halo.material.uniforms.uOn.value = forming ? 0.18 + 0.2 * ef + 0.15 * pulse + 0.25 * coil : (standing ? 0.22 : 0.7) * Math.min(1.2, k);
    }
  }

  return {
    get phase() { return phase; },
    get busy() { return phase !== 'idle' && !(phase === 'after' && t > 2.4 && view.k < 0.02); },
    /** While they are carried by it they do not walk, jump or change spell (and for a moment after they land, and while the eye is not theirs). */
    get locked() { return phase === 'rise' || phase === 'aloft' || phase === 'dive' || (phase === 'after' && (real < 0.55 || view.k > 0)); },
    /** How far gathered, 0 to 1. */
    get heat() { return phase === 'form' ? 0.35 * Math.min(1, t / FORM) : phase === 'rise' ? 0.35 + 0.65 * big : phase === 'aloft' ? 0.35 + 0.65 * big : phase === 'dive' ? 1 : 0; },
    get aim() { return aim; }, get under() { return under; }, get ground() { return G; },
    /** Whether its circle is on the ground where they will land (else, while it is gathered, it is under their feet). */
    get aiming() { return phase === 'rise' || phase === 'aloft' || phase === 'dive'; },
    /** How wide the mark is on the ground where they will land (m): small, a thing to aim by. */
    get mark() { return 2.4 + might() * 0.6; },
    get might() { return might(); },
    get shake() { return shake; }, get white() { return white; }, get fov() { return fov; }, get kick() { return kick; }, get pace() { return pace; },
    /** How dark and blue the day is with it. */
    get dark() { return dark; },
    /** How fast the air is going by them, 0 to 1.5: for the sound of it. */
    get rush() { return stall >= 0 ? 0 : phase === 'dive' ? Math.min(1.5, speed / V1) : phase === 'rise' ? Math.min(1.5, speed / 120) : 0; },
    get shockR() { return shockR; }, get shockP() { return phase === 'after' ? shockP : 0; }, get shockAt() { return G; },
    /** How red the whole view is with it (the page's `blaze`): only as they land. */
    get blaze() { return phase === 'after' && t0 >= 0 ? 0.4 * Math.exp(-(t - t0) * 1.5) * (0.3 + 0.7 * Math.min(1, W / MIGHT)) : 0; },
    /** How far their figure is tipped (forward, to its left), for wizard.js `drive`: head first, as they fall. */
    get lean() { return [lean, 0]; },
    /** Told each frame whether the button is down. And what is asked of whoever casts it, for the words shown them: to go
     *  on holding while it is gathered ('hold'); in the sky, to let go ('let go') or, having let go on the way up, to press again ('again'). */
    grip(on) { gripOn = on; },
    get ask() { return phase === 'form' ? 'hold' : phase === 'aloft' ? (gripOn ? 'let go' : 'again') : null; },
    /** For their figure (wizard.js `drive`): how far sunk to spring, how much of its light is on them, and how far their arms are up with it. */
    get crouch() { return phase === 'form' ? coil : 0; },
    get glow() { return phase === 'form' ? Math.min(1.7, 0.3 + 0.7 * Math.min(1, t / FORM) + 0.35 * pulse + 0.6 * coil) : phase === 'rise' || phase === 'dive' ? 1.2 : phase === 'aloft' ? 0.5 + 0.4 * big : 0; },
    get reach() { return 0.3 + 0.7 * sstep(0, 0.75, t / FORM); },
    /** The circle under them as it is gathered: how wide (m), how bright, and how much of it is written. */
    get pad() { return PAD; }, get padOn() { return phase === 'form' ? 0.55 + 0.45 * Math.min(1, t / FORM) + 0.45 * pulse + 0.7 * coil : 0; }, get padWritten() { return phase === 'form' || phase === 'idle' ? padW : 1; },
    light, sear, nova, dust, view, cuts,
    /** Whether it is being shown as a film is cut, with nothing drawn over it. */
    get staged() { return cuts === 2 ? phase !== 'idle' && !(phase === 'after' && (returned || !cut)) : cuts > 0 && view.k > 0.03; },
    /** For its music: whether it is one held to the full (the great one), whether the world is stopped for it (the stillness before they land, and the frames of the instant), and how long since its blow went out (s; -1, not yet). */
    get grand() { return grand; }, get still() { return stall >= 0 || (phase === 'after' && t0 < 0); }, get since() { return phase === 'after' && t0 >= 0 ? t - t0 : -1; }, get clock() { return t; },
    /** The shot the eye has, with `cuts` (null: their own eyes). */
    get shot() { return shot.name; },
    /** Everything of its own that is drawn, as a list (tools/nadir-perf.mjs). */
    get drawn() { return [...parts, cloud.mesh]; },
    parts: { collar, halo, tail, shell, dome, aura, beam, core, trail, spot, gates, rings, bolts, cloud: cloud.mesh },
    /** How long since they landed (s, by the clock on the wall), or -1. */
    get landed() { return phase === 'after' ? real : -1; },
    /** For looking at its landing a frame at a time: held on that beat of it (null: let go). */
    set beat(v) { pin = v == null ? null : Number(v); },
    get state() { return { phase, t: +t.toFixed(2), W: +might().toFixed(2), big: +big.toFixed(2), high: +high.toFixed(1), speed: +speed.toFixed(0), passed, view: +view.k.toFixed(2), aloft: who?.aloft ?? null, feet: who ? who.feet.toArray().map((v) => +v.toFixed(1)) : null, aim: aim.toArray().map((v) => +v.toFixed(1)), eye: view.eye.toArray().map((v) => +v.toFixed(1)) }; },

    /** How much of it this machine is being given, 0.3 to 1 (see `govern`). */
    get given() { return given; },
    /** Everything it draws is drawn once, small, at a place (main.js, in the first frames: so that the card has built all of it before it is first cast). */
    warm(p) { if (phase === 'idle') { warmAt.copy(p); warming = 2; } },
    /** (and put away again, before the machine is measured) */
    unwarm() { if (warming > 0) { warming = 1; warmStep(); } },
    /** Taken up: by whom (their feet, and the way they look). */
    begin(walker) {
      if (warming > 0) { warming = 1; warmStep(); }
      who = walker; phase = 'form'; t = 0; big = 0; W = M0; aim.set(0, -999, 0); seed = Math.random() * 40; auto = false; high = 0; speed = 0; lean = 0;
      under.copy(walker.feet); cloud.hide(); later.length = 0; soon.length = 0; lift = null; storm.length = 0; beat = 0.55; pulse = 0; cracks = 0; coil = 0; coiled = false; padW = 0; zap = 0; passed = 0; view.k = 0; burst = -1; backAt = 99; sky = 0; flick = 0; crawl = 0; banks.length = 0; grand = false; cut = false; settled = false; returned = false; shot.name = null; shot.age = 0; rig.on = false;
      // (begun again while the last landing is still settling: what it left on screen goes)
      shake = 0; white = 0; fov = 0; kick = 0; dark = 0; pace = 1; shockP = 0; stall = -1; bump = 0; light.power = 0; light.c[0] = 1.3; light.c[1] = 2.0; light.c[2] = 2.9; sear.on = false; sear.power = 0; nova.on = false; dust.on = false; U.uShock.value.w = 0;
      shell.visible = dome.visible = beam.visible = core.visible = trail.visible = spot.visible = false; for (const r of rings) r.mesh.visible = false; for (const b of bolts) b.mesh.visible = false;
      for (const g of gates) { g.written = 0; g.flash = 0; g.passed = false; g.burst = 0; g.mesh.visible = false; }
      // (clouds gather in a ring high over the place, turning about it: by the time they go up there is a floor of them to go through)
      deckY = walker.feet.y + DECK;
      banked = 0;
      say('nadirForm', { x: under.x, y: under.y + 1.4, z: under.z, T: FORM }); sounding = true;
    },
    /** Held on for another frame. Says true when it has been held as long as it can be, and they go by themselves. */
    hold() { return phase === 'aloft' && t > LAST; },
    /** Let go: they come down where they look. (Let go while it is gathered: a leap, and a smaller blow. Before it is anything: nothing.) */
    release() {
      if (phase === 'form') {
        if (t < 0.45) { phase = 'idle'; light.power = 0; for (const m of parts) m.visible = false; cloud.hide(); sounding = false; U.uPush.value[3].w = 0; U.uShock.value.w = 0; say('nadirOut', {}); return; }
        const k = Math.min(1, t / FORM); W = M0 + (M1 - M0) * k; sight(); launch(LOW + 22 * k, true);
      } else if (phase === 'rise') auto = true;
      else if (phase === 'aloft') dive();
    },
    /** All of it gone at once (the meadow is being put back, or time wound back). */
    clear() {
      if (phase !== 'idle' || sounding) { sounding = false; say('nadirClear', {}); }
      // (only if it is what holds them up: another spell may be)
      if (who && carried) { carried = false; who.ghost = false; if (who.aloft != null) { who.aloft = null; who.feet.y = world.ground(who.feet.x, who.feet.z); who.vel.y = 0; who.grounded = true; } }
      phase = 'idle'; t = 0; W = 0; big = 0; shake = 0; white = 0; fov = 0; kick = 0; dark = 0; pace = 1; shockP = 0; speed = 0; stall = -1; lean = 0; bump = 0; view.k = 0; burst = -1;
      light.power = 0; light.c[0] = 1.3; light.c[1] = 2.0; light.c[2] = 2.9; sear.on = false; sear.power = 0; nova.on = false; dust.on = false; later.length = 0; soon.length = 0; lift = null; pools.length = 0; storm.length = 0; hollow = null; planned = null;
      collar.visible = halo.visible = tail.visible = shell.visible = dome.visible = aura.visible = beam.visible = core.visible = trail.visible = spot.visible = false; cloud.hide(); banks.length = 0; U.uShock.value.w = 0; U.uPush.value[3].w = 0;
      for (const g of gates) g.mesh.visible = false;
      for (const r of rings) r.mesh.visible = false;
      for (const b of bolts) b.mesh.visible = false;
      if (blowK > 0) { blowK = 0; world.blow?.(UP, 0, 0); }
    },

    update(dt, realDt, camera, tip = null) {
      eyeAt.copy(camera.position); camera.getWorldDirection(eyeDir);
      kick = Math.max(0, kick - realDt * 2.5); white = Math.max(0, white - realDt * 3.2); bump = Math.max(0, bump - realDt * 2.6);
      if (!warmed.length) draw(dt, realDt);
      govern(realDt);
      if (soon.length) soon.shift()();
      if (phase === 'idle') {
        if (warming > 0) warmStep();
        shake = Math.max(0, shake - realDt * 3); fov += (0 - fov) * Math.min(1, realDt * 4); dark = Math.max(0, dark - realDt * 1.2); light.power = Math.max(0, light.power - realDt * 3);
        sear.power = Math.max(0, sear.power - realDt * 2); sear.on = sear.power > 0.003; lean = 0; view.k = 0;
        if (aura.visible) { const u = aura.material.uniforms.uOn; u.value -= realDt * 2; if (u.value <= 0) aura.visible = false; }
        if (blowK > 0) { blowK = Math.max(0, blowK - realDt * 0.12); world.blow?.(UP, blowW, blowK); }
        return;
      }
      t += dt; sky += dt;
      if (tip) heart.copy(tip); else heart.copy(who.feet).setY(who.feet.y + 1.45);
      let wantFov = 0, wantShake = 0, wantSear = 0, wantDark = 0, wantLean = 0;
      if (phase === 'form') {
        const k = Math.min(1, t / FORM), x = who.feet.x, z = who.feet.z, y = who.feet.y;
        under.copy(who.feet); W = M0 + (M1 - M0) * k;
        // (the clouds come only once it is more than a tap, a few a frame)
        if (t > 0.45 && banked < 34) {
          for (let i = 0; i < 4 && banked < 34; i++, banked++) {
            const a = Math.random() * 6.283, d = 38 + 150 * Math.sqrt(Math.random()), cx = under.x + Math.cos(a) * d, cz = under.z + Math.sin(a) * d, cy = deckY + rnd(7) - 0.04 * d, s0 = 10 + 10 * Math.random(), turn = 2.4 + 0.02 * d;
            for (let j = 0, n = 3 + Math.floor(Math.random() * 3); j < n; j++) spawn({ kind: 2, x: cx - Math.sin(a) * turn * sky + rnd(s0 * 0.8), y: cy + rnd(1.6), z: cz + Math.cos(a) * turn * sky + rnd(s0 * 0.8), vx: -Math.sin(a) * turn, vy: 0, vz: Math.cos(a) * turn, life: 22 + 5 * Math.random(), size: [s0 * (0.7 + 0.4 * Math.random()), s0 * (1.0 + 0.5 * Math.random())], colour: [0.3, 0.33, 0.46], alpha: 0.93, drag: 0, grav: 0, wind: 0, rot: Math.random() * 6.283 });
            banks.push([cx, cy, cz, -Math.sin(a) * turn, Math.cos(a) * turn, s0]);
          }
        }
        // (the hollow they will leave when they go: worked out a little each frame, once it is plain they mean to gather it)
        if (!lift && t > 0.6 && world.digs && world.digPlan) lift = world.digPlan(x, z, 2.6 + 0.3 * M1, 0.5 + 0.08 * M1, { rays: 1 });
        if (lift && !lift.done) lift.work(0.5);
        // It comes in beats, each sooner after the last: at each the grass is thrown flat in a ring going out from them,
        // its light jumps, lightning comes in over the ground and earth is thrown up
        beat += dt * (0.9 + 4.2 * k * k);
        if (beat >= 1) {
          beat -= 1; pulse = 1; kick = Math.max(kick, 0.35 + 0.4 * k); white = Math.max(white, 0.04 + 0.1 * k); say('nadirBeat', { k });
          spawn({ kind: 6, x: heart.x, y: heart.y, z: heart.z, life: 0.3, size: cuts === 3 ? [0.3, 0.7 + 0.6 * k] : [0.3, 1.0 + 1.3 * k], colour: WHITE, alpha: cuts === 3 ? 0.22 + 0.12 * k : 0.35 + 0.25 * k });
          if (k > 0.3) flicker();
          ring(tA.set(x, y + 0.35, z), UP, 1, 9 + 16 * k, 0.45, 0.5 + 0.7 * k, 0.05);
          for (let i = 0, n = 12 + Math.round(26 * k); i < n; i++) { const a = (i / n) * 6.283 + rnd(0.2), d = 10 + 18 * k, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, py = floor(px, pz) + 0.25, life = 0.34 + 0.1 * Math.random(); spawn({ kind: 5, x: px, y: py, z: pz, vx: (heart.x - px) / life, vy: (heart.y - py) / life, vz: (heart.z - pz) / life, life, size: [0.035, 0.035], colour: PALE, alpha: 0.75, rot: 60 + 60 * Math.random() }); }
          for (let i = 0, n = 1 + Math.round((cuts > 1 ? 2 : 3) * k); i < n; i++) { const a = cuts > 1 ? Math.atan2(z - eyeAt.z, x - eyeAt.x) + rnd(1.9) : Math.random() * 6.283, d = cuts > 1 ? 2.5 + 4.5 * Math.random() : 4 + 12 * Math.random(), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; strike(px, floor(px, pz) + 0.1, pz, heart.x, heart.y, heart.z, cuts > 1 ? 0.2 : 0.1 + 0.1 * k, 0.12 + 0.08 * Math.random(), cuts > 1 ? 0.16 : 0.2, cuts > 1 ? 0.045 : 0.02); }
          if (k > 0.3 && world.digs && world.ground(x, z) > world.water + 0.05) {
            // (seen from outside and near, no slabs of turf: they pass the eye as dark boxes. Clods, beyond them from the eye and going straight up, not out at it.)
            // (and from the eye that goes round them close, none at all: what is thrown up comes down where it will be)
            if (cuts === 3) { /* none */ }
            else if (cuts > 1) { const ex = x - eyeAt.x, ez = z - eyeAt.z, el = Math.hypot(ex, ez) || 1, hx = x + ex / el * 6, hz = z + ez / el * 6; if (world.ground(hx, hz) > world.water + 0.05) heave(hx, hz, 3.5, { sods: 0, clods: 1 + Math.round(2 * k), power: 0.14 + 0.08 * k, up: 5 }); }
            else heave(x, z, 4 + 5 * k, { sods: 1 + Math.round(2 * k), clods: 3 + Math.round(5 * k), power: 0.3 + 0.2 * k, up: 1.8 });
          }
        }
        pulse = Math.max(0, pulse - realDt * 3.2);
        wantShake = (0.05 + 0.34 * k * k + 0.5 * pulse * k) * (cuts === 3 ? 0.4 : 1); wantFov = -6 * k - 3 * pulse * k; wantDark = 0.86 * sstep(0, 0.6, k);
        // (between the beats the grass leans in to them, from further off the longer it is held)
        U.uPush.value[3].set(x, z, 9 + 18 * k, -(0.5 + 0.5 * (1 - pulse)) * (0.25 + 0.75 * k));
        U.uShock.value.set(x, z, 1 + (10 + 18 * k) * (1 - pulse), pulse > 0.02 ? 4 * pulse * k : 0);
        light.x = heart.x; light.y = heart.y; light.z = heart.z; light.r = 12 + 12 * k; light.power = 0.15 + 0.4 * k + 0.45 * pulse * k;
        blowK = Math.max(blowK, 0.9 * k); blowW = 0.35 + 0.45 * k; world.blow?.(UP, blowW, blowK);
        // (a pillar of light stands up round them, higher and brighter as it is gathered)
        // (seen from outside and near, it is a column about them and no wider, drawn in on them at the last: the way they will go)
        const wide = cuts === 3 ? 1.3 + 0.5 * k + 0.25 * pulse - 0.55 * coil : 3.0 + 0.8 * k + 0.4 * pulse;
        aura.visible = true; aura.position.set(x, y - 0.4, z); aura.scale.set(wide, 30 + 150 * k, wide);
        aura.material.uniforms.uOn.value = cuts === 3 ? 0.15 + 0.3 * k + 0.25 * pulse * k + 0.15 * coil : (0.1 + 0.45 * k + 0.45 * pulse * k) * (Math.hypot(camera.position.x - x, camera.position.z - z) > aura.scale.x ? 0.45 : 1); aura.material.uniforms.uTall.value = 30 + 150 * k;
        // motes of light out of the grass all round, running in to it: few and near at first, then from everywhere
        let m = dt * (40 + 380 * k * k);
        for (let q = many(m); q > 0; q--) {
          const a = Math.random() * 6.283, d = 2.5 + (4 + 24 * k) * Math.random(), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, py = floor(px, pz) + 0.15 + 0.6 * Math.random(), life = 0.45 + 0.4 * Math.random();
          if (Math.random() < 0.35) spawn({ kind: 5, x: px, y: py, z: pz, vx: (heart.x - px) / life, vy: (heart.y - py) / life + 0.8, vz: (heart.z - pz) / life, life, size: [0.018, 0.018], colour: PALE, alpha: 0.65, rot: 24 + 30 * Math.random() });
          else spawn({ kind: 3, x: px, y: py, z: pz, vx: (heart.x - px) / life, vy: (heart.y - py) / life + 1.2, vz: (heart.z - pz) / life, life, size: [0.07 + 0.08 * Math.random(), 0.02], colour: Math.random() < 0.3 ? WHITE : PALE, grav: -2.4 });
        }
        // small stones and torn grass lifting off the ground about them, and hanging
        m = dt * (12 + 90 * k);
        for (let q = many(m); q > 0; q--) {
          const a = Math.random() * 6.283, d = 1.6 + 9 * Math.random(), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
          spawn({ kind: 4, x: px, y: floor(px, pz) + 0.1, z: pz, vx: rnd(0.3), vy: 0.6 + 3.4 * Math.random() * (0.4 + k), vz: rnd(0.3), life: 1 + 1.2 * Math.random(), size: [0.025 + 0.035 * Math.random(), 0.025 + 0.03 * Math.random()], colour: Math.random() < 0.55 ? [0.33, 0.29, 0.25] : [0.3, 0.52, 0.15], grav: 0.6, drag: 0.9, rot: Math.random() * 6.283, spin: rnd(5) });
        }
        // and lines of it going up past them, close: more as it is nearly gathered
        m = dt * (24 + 240 * k * k);
        for (let q = many(m); q > 0; q--) { const a = Math.random() * 6.283, d = 0.8 + 2.6 * Math.random(); spawn({ kind: 5, x: x + Math.cos(a) * d, y: y + 2.6 * Math.random(), z: z + Math.sin(a) * d, vx: 0, vy: 18 + 14 * Math.random(), vz: 0, life: 0.2 + 0.15 * Math.random(), size: [0.024, 0.024], colour: Math.random() < 0.25 ? WHITE : PALE, alpha: 0.7, rot: 24 + 34 * Math.random() }); }
        // (and the ground gives under them: cracks out from their feet, three times before they go)
        if (cracks < 3 && t > [0.9, 1.7, 2.4][cracks] && world.gash && world.digs && world.ground(x, z) > world.water + 0.05) {
          cracks++; say('nadirGround', {});
          // (one a frame, and only seen: told of them, the physics wakes, and that is a frame that is felt, here where all is quiet)
          for (let i = 0, n = 3 + cracks; i < n; i++) { const a0 = Math.random() * 6.283, pts = []; let cx = x + Math.cos(a0) * 0.9, cz = z + Math.sin(a0) * 0.9, b = a0; for (let q = 0, mm = 3 + cracks; q < mm; q++) { pts.push([cx, cz]); b += rnd(0.55); const d = 0.9 + 1.3 * Math.random(); cx += Math.cos(b) * d; cz += Math.sin(b) * d; } soon.push(() => { world.gash(pts, 0.16 + 0.14 * Math.random(), 0.14 + 0.16 * Math.random(), { relay: false }); }); }
          shake = Math.max(shake, 0.8); for (let i = 0; i < 18; i++) { const a = Math.random() * 6.283; spawn({ kind: 2, x: x + Math.cos(a) * 1.4, y: y + 0.2, z: z + Math.sin(a) * 1.4, vx: Math.cos(a) * 2.5, vy: 0.6 + Math.random(), vz: Math.sin(a) * 2.5, life: 0.8 + 0.5 * Math.random(), size: [0.2, 0.7 + 0.5 * Math.random()], colour: [0.56, 0.47, 0.34], alpha: 0.28, drag: 2 }); }
        }
        // (its circle is written under them while it is gathered, and is whole well before they go)
        padW = Math.min(1, t / (FORM * 0.6));
        // (the last of it: all of it is drawn in to them at once, and they sink under it to spring)
        coil = sstep(FORM - 0.6, FORM - 0.12, t);
        if (!coiled && t > FORM - 0.6) {
          coiled = true; kick = Math.max(kick, 0.5);
          for (let i = 0; i < 32; i++) { const a = Math.random() * 6.283, d = 5 + 9 * Math.random(), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, py = floor(px, pz) + 0.2 + 2.5 * Math.random(), life = 0.26 + 0.12 * Math.random(); spawn({ kind: 5, x: px, y: py, z: pz, vx: (heart.x - px) / life, vy: (heart.y - py) / life, vz: (heart.z - pz) / life, life, size: [0.02, 0.02], colour: PALE, alpha: 0.6, rot: 40 + 40 * Math.random() }); }
        }
        // (and it is in them and on them: short strokes of it about them, more as it is gathered; and sparks going up off the rim of the circle under them)
        zap += dt * (2 + 9 * k * k + 8 * coil);
        while (zap >= 1) {
          zap -= 1; const a = Math.random() * 6.283, b = a + (0.5 + Math.random()) * (Math.random() < 0.5 ? -1 : 1), d = 0.4 + 0.45 * Math.random(), d2 = 0.4 + 0.6 * Math.random();
          strike(x + Math.cos(a) * d, y + 0.15 + 1.8 * Math.random(), z + Math.sin(a) * d, x + Math.cos(b) * d2, y + 0.15 + 2.0 * Math.random(), z + Math.sin(b) * d2, 0.15, 0.07 + 0.06 * Math.random(), 0.22, 0.05);
        }
        m = dt * (26 + 150 * k) * (1 - 0.6 * coil);
        for (let q = many(m); q > 0; q--) { const a = Math.random() * 6.283, d = PAD * (0.9 + 0.12 * Math.random()), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; spawn({ kind: 3, x: px, y: floor(px, pz) + 0.15, z: pz, vx: 0, vy: 2.5 + 5 * Math.random(), vz: 0, life: 0.5 + 0.5 * Math.random(), size: [0.06 + 0.07 * Math.random(), 0.02], colour: Math.random() < 0.3 ? WHITE : PALE, grav: -3 }); }
        if (t >= FORM) { W = M1; launch(HIGH, false); }
      } else if (phase === 'rise') {
        // Its first instant, in three flat frames: then they are gone
        if (burst >= 0) {
          burst += realDt; const f = Math.floor(burst / FR);
          if (f < 3) {
            pace = 0.02; nova.on = true; nova.frame = 40 + f; nova.mode = f === 0 ? 1 : f === 1 ? 3 : 4; nova.k = 0.5;
            // (seen from their own eyes it is at their feet; seen from outside, where they stood)
            tA.set(under.x, base + 0.8, under.z); const d = camera.position.distanceTo(tA);
            if (d > 3) { tA.project(camera); nova.at.set(tA.x * 0.5 + 0.5, tA.y * 0.5 + 0.5); nova.r = Math.min(0.42, Math.max(0.12, 6 / (2 * Math.tan((camera.fov * Math.PI) / 360) * d))); } else { nova.at.set(0.5, 0.04); nova.r = 0.36; }
          }
          else { burst = -1; pace = 1; nova.on = false; white = Math.max(white, 0.6); }
        }
        const k = Math.min(1, t / climb);
        high = top * out3(k); who.aloft = base + high; speed = (top / climb) * 3 * (1 - k) ** 2;
        // (they look up, at where they are going: the eye of the storm over them, and the open sky through it. Near
        // the top they tip over, and the meadow is under them.)
        { const to = k < 0.6 ? -1.22 : 0.92; who.pitch += (to - who.pitch) * Math.min(1, realDt * (k < 0.6 ? 10 : 4.2)); }
        sight();
        // rings of pressed air: left in the sky behind them, and one after another ahead of them, which they go up through
        while (sonic < 4 && k > [0.05, 0.14, 0.3, 0.52][sonic]) { ring(tA.set(under.x, who.aloft - 1, under.z), UP, 2.5, 20 + 9 * sonic, 0.9 + 0.25 * sonic, 1.3, 0.05); sonic++; }
        while (ahead < 6 && k > [0.0, 0.05, 0.11, 0.18, 0.27, 0.38][ahead]) { ring(tA.set(under.x, who.aloft + 14 + speed * 0.16, under.z), UP, 1.4, 10 + 2 * ahead, 0.45, 1.3, 0.07); ahead++; }
        // (the clouds, as they come to them: wisps of them going by, close)
        if (top > DECK + 15 && Math.abs(who.aloft - deckY) < 18) { for (let q = many(dt * 240); q > 0; q--) { const a = Math.random() * 6.283, d = 5 + 15 * Math.random(); spawn({ kind: 2, x: under.x + Math.cos(a) * d, y: who.aloft + 4 + 30 * Math.random(), z: under.z + Math.sin(a) * d, vx: Math.cos(a) * 9, vy: -10, vz: Math.sin(a) * 9, life: 0.5 + 0.3 * Math.random(), size: [5, 11 + 6 * Math.random()], colour: [0.42, 0.46, 0.62], alpha: 0.5, drag: 0, grav: 0, wind: 0 }); } }
        // through the clouds: white for an instant, and the nearest of them thrown back
        if (!pierced && top > DECK + 15 && who.aloft > deckY - 3) {
          pierced = true; white = Math.max(white, 0.45); say('nadirPierce', {}); ring(tA.set(under.x, deckY, under.z), UP, 6, 80, 1.6, 1.0, 0.1); ring(tA.set(under.x, deckY + 5, under.z), UP, 3, 42, 0.9, 1.5, 0.05);
          for (let i = 0; i < 70; i++) { const a = Math.random() * 6.283, d = 4 + 30 * Math.sqrt(Math.random()), sp = 18 + 24 * Math.random(); spawn({ kind: 2, x: under.x + Math.cos(a) * d, y: deckY + rnd(3), z: under.z + Math.sin(a) * d, vx: Math.cos(a) * sp, vy: 3 + 6 * Math.random(), vz: Math.sin(a) * sp, life: 1.6 + 0.9 * Math.random(), size: [9, 16 + 10 * Math.random()], colour: [0.5, 0.55, 0.75], alpha: 0.85, drag: 0.7, grav: 0, wind: 0 }); }
        }
        // (the pillar they stood in, now a column from the ground up to them, going out)
        aura.visible = true; aura.position.set(under.x, base - 0.5, under.z); aura.scale.set(3.6 - 1.8 * k, high + 14, 3.6 - 1.8 * k);
        aura.material.uniforms.uOn.value = 1.9 * (1 - k) + 0.25; aura.material.uniforms.uTall.value = high + 14;
        U.uShock.value.set(under.x, under.z, 4 + 60 * t, 6 * (1 - sstep(0.3, 1.0, t)));
        wantFov = 20 * (1 - k) + 5; wantShake = 1.0 * (1 - k) + 0.1; wantDark = 0.7; wantLean = -0.3 * (1 - k);
        blowK = 1; blowW = 0.8 + 0.3 * k; world.blow?.(UP, blowW, blowK);
        flick += dt * 3; while (flick >= 1) { flick -= 1; flicker(); }
        light.x = who.feet.x; light.y = who.feet.y + 1.5; light.z = who.feet.z; light.r = 30; light.power = 1.2;
        // the air going by them, downward
        const m = dt * 200 * (1 - k * 0.7);
        for (let q = many(m * 1.4); q > 0; q--) { const a = Math.random() * 6.283, d = 2.2 + 7 * Math.random(); spawn({ kind: 5, x: who.feet.x + Math.cos(a) * d, y: who.feet.y + 6 + 30 * Math.random(), z: who.feet.z + Math.sin(a) * d, vx: 0, vy: -8, vz: 0, life: 0.35 + 0.25 * Math.random(), size: [0.022, 0.022], colour: WHITE, alpha: 0.5, rot: 40 + 50 * Math.random() }); }
        if (t >= climb) { U.uShock.value.w = 0; if (auto) { sight(); dive(); } else { phase = 'aloft'; t = 0; beat = 0.7; ring(tA.copy(who.feet).setY(who.feet.y + 1), UP, 2, 30, 1.0, 0.9, 0.04); } }
      } else if (phase === 'aloft') {
        high = top + 0.35 * Math.sin(t * 1.3); who.aloft = base + high; speed = 0;
        big = out3(t / SWELL); W = M1 + (MIGHT - M1) * big;
        sight(); along();
        // The circles: written one after another as it gathers, each further on and wider; they point where they look
        for (let i = 0; i < gates.length; i++) {
          const g = gates[i], was = g.written;
          { g.d = PLACE[i] * Math.max(20, span - 6); g.r = Math.min(WIDEST, g.d * WIDE[i]); }
          g.written = Math.max(g.written, sstep(i / (gates.length + 1), i / (gates.length + 1) + 0.32, big));
          place(g, i); g.mesh.visible = g.written > 0.01;
          if (g.written >= 1 && was < 1) { g.flash = 1; white = Math.max(white, 0.07); kick = Math.max(kick, 0.5); say('nadirGate', { i }); for (let q = 0; q < 3; q++) { const a = Math.random() * 6.283; rim(g, a, tC); rim(g, a + (0.4 + 0.5 * Math.random()) * Math.min(1, 9 / g.r), tD); strike(tC.x, tC.y, tC.z, tD.x, tD.y, tD.z, 0.035 + 0.008 * Math.min(g.r, 14), 0.16, 0.24); } }
        }
        // It beats, faster as it gathers: at each the circles flare, and a ring of light closes on the place below
        beat += dt * (1.5 + 1.9 * big);
        if (beat >= 1) {
          beat -= 1; pulse = 1; kick = Math.max(kick, 0.3 + 0.3 * big); say('nadirPulse', { k: big });
          for (const g of gates) if (g.written > 0.9) g.flash = Math.max(g.flash, 0.55 + 0.3 * big);
          const mr = 2.4 + W * 0.6; ring(tA.set(aim.x, aim.y + 0.4, aim.z), UP, mr * 2.6, mr * 0.35, 0.55, 0.9 + 0.7 * big, 0.07);
        }
        pulse = Math.max(0, pulse - realDt * 3.2);
        // light running down through the circles, from them to the place
        { const sm = dt * (24 + 170 * big);
          for (let q = many(sm); q > 0; q--) { const a = Math.random() * 6.283, d = 0.7 + 3.2 * Math.random(), s0 = 4 + 0.4 * span * Math.random(), sp = 110 + 90 * Math.random(), c = Math.cos(a) * d, e = Math.sin(a) * d; spawn({ kind: 5, x: head.x + line.x * s0 + sideA.x * c + sideB.x * e, y: head.y + line.y * s0 + sideA.y * c + sideB.y * e, z: head.z + line.z * s0 + sideA.z * c + sideB.z * e, vx: line.x * sp, vy: line.y * sp, vz: line.z * sp, life: 0.28 + 0.22 * Math.random(), size: [0.03, 0.03], colour: Math.random() < 0.35 ? WHITE : PALE, alpha: 0.4 + 0.3 * big, rot: 60 + 80 * Math.random() }); } }
        // (the pillar on the place)
        { const tall = 40 + 50 * big, wide = 0.4 + 0.35 * big + 0.3 * pulse; spot.visible = true; spot.position.set(aim.x, aim.y - 0.5, aim.z); spot.scale.set(wide, tall, wide); spot.material.uniforms.uOn.value = Math.min(1, t / 0.4) * (0.5 + 0.9 * big + 0.8 * pulse); spot.material.uniforms.uTall.value = tall; }
        // (the column under them goes out)
        if (aura.visible) { const a = 0.25 * (1 - t / 0.9); if (a <= 0) aura.visible = false; else aura.material.uniforms.uOn.value = a; }
        // (where it will land, the grass is thrown flat in rings going out, over and over)
        U.uShock.value.set(aim.x, aim.z, (1.5 + W * 1.2) * (0.2 + 0.8 * ((t * 0.95) % 1)), 2.2 * big);
        // lightning between them and the circles
        zap += dt * (0.5 + 2.5 * big);
        while (zap >= 1) {
          zap -= 1; const g = gates[Math.floor(Math.random() * gates.length)];
          say('nadirZap', { k: big });
          // (along the rim of one of the circles; or off the staff, into the air about them)
          if (g.written > 0.6 && Math.random() < 0.6) { const a = Math.random() * 6.283; rim(g, a, tC); rim(g, a + (0.35 + 0.5 * Math.random()) * Math.min(1, 9 / g.r) * (Math.random() < 0.5 ? -1 : 1), tD); strike(tC.x, tC.y, tC.z, tD.x, tD.y, tD.z, 0.035 + 0.008 * Math.min(g.r, 14), 0.1 + 0.1 * Math.random(), 0.24); }
          else { tA.set(rnd(1), rnd(1), rnd(1)).normalize(); const d = 1.6 + 2.6 * Math.random(); strike(heart.x, heart.y, heart.z, heart.x + tA.x * d, heart.y + tA.y * d, heart.z + tA.z * d, 0.05, 0.09 + 0.07 * Math.random(), 0.34); }
        }
        flick += dt * (3 + 5 * big); while (flick >= 1) { flick -= 1; flicker(); }
        wantFov = 5 + 4 * big; wantShake = 0.06 + 0.24 * big + 0.3 * sstep(LAST - 3, LAST, t); wantDark = 0.66 + 0.08 * big;
        blowK = 1; world.blow?.(UP, blowW, blowK);
        light.x = who.feet.x; light.y = who.feet.y + 1.5; light.z = who.feet.z; light.r = 30; light.power = 0.9 + 0.6 * big;
        // (up here it goes on gathering: motes out of the empty air, from all round)
        const m = dt * (40 + 90 * big);
        for (let q = many(m); q > 0; q--) { tA.set(rnd(1), rnd(1), rnd(1)).normalize(); const d = 7 + 12 * Math.random(), life = 0.5 + 0.3 * Math.random(); spawn({ kind: 3, x: heart.x + tA.x * d, y: heart.y + tA.y * d, z: heart.z + tA.z * d, vx: -tA.x * d / life, vy: -tA.y * d / life, vz: -tA.z * d / life, life, size: [0.06 + 0.05 * Math.random(), 0.02], colour: Math.random() < 0.3 ? WHITE : PALE }); }
      } else if (phase === 'dive') {
        sight();
        // (where they look is where they go: the way they fall is turned toward it, never level and never upward)
        want.copy(aim).sub(P); if (want.y > -0.3 * want.length()) want.y = -0.3 * Math.hypot(want.x, want.z) - 0.01; want.normalize();
        fall.lerp(want, Math.min(1, dt * 5)).normalize();
        speed = (V0 + (V1 - V0) * Math.min(1, t / RAMP) ** 1.5) * (1 + 0.1 * passed);
        const sp = Math.min(1, speed / V1), g0 = floor(P.x, P.z), alt0 = P.y - g0;
        // The stillness: a little above the ground the world all but stops, once. Part way into it the eye is taken out to one side, and they are seen hanging over what they are about to strike.
        if (!braced && alt0 < BRINK + speed * dt && alt0 > 0.5) {
          braced = true; stall = 0; white = Math.max(white, 0.25); say('nadirBrink', { lasts: HOLD });
          // (the hollow it will dig, where the way they fall meets the ground: begun now, and worked out through the stillness, which has the time for it)
          if (world.digs && world.digPlan && W > 0.8) { let far = 0; while (far < 60 && P.y + fall.y * far - floor(P.x + fall.x * far, P.z + fall.z * far) > 0.25) far += 0.25; const hx = P.x + fall.x * far, hz = P.z + fall.z * far; planned = { x: hx, z: hz, plan: world.digPlan(hx, hz, W * 2.2 + 1.5, Math.min(8.5, 0.6 + W * 0.75), { rays: 1 }) }; hollow = planned.plan; }
        }
        if (stall >= 0) {
          stall += realDt; pace = 0.012;
          if (!cut && grand && stall > CUT) { const far = alt0 / Math.max(0.2, -fall.y); frame(tC.set(P.x + fall.x * far, g0, P.z + fall.z * far)); white = Math.max(white, 0.3); }
          if (stall >= HOLD) { stall = -1; pace = 1; }
        }
        P.addScaledVector(fall, speed * dt); fallen += speed * dt;
        // (kept on the meadow)
        { const dx = P.x - world.home[0], dz = P.z - world.home[1], e = Math.hypot(dx, dz), most = world.edge - 1; if (e > most) { P.x = world.home[0] + (dx / e) * most; P.z = world.home[1] + (dz / e) * most; } }
        const g = floor(P.x, P.z), alt = P.y - g;
        who.feet.x = P.x; who.feet.z = P.z; who.aloft = Math.max(g, P.y); who.vel.set(0, 0, 0);
        if (hollow && !hollow.done) hollow.work(6);
        // The circles: those still ahead keep to the way they fall; each is broken as they come to it
        head.copy(P).setY(P.y + 1.66); line.copy(aim).sub(head); const rest = line.length() || 1; line.divideScalar(rest);
        sideA.crossVectors(line, UP); if (sideA.lengthSq() < 1e-4) sideA.set(1, 0, 0); sideA.normalize(); sideB.crossVectors(sideA, line).normalize();
        for (let i = 0; i < gates.length; i++) {
          const q = gates[i];
          if (q.passed) continue;
          if (rest <= q.left + speed * dt) through(q, i);
          else { q.mesh.position.copy(aim).addScaledVector(line, -q.left); q.mesh.quaternion.setFromUnitVectors(Z, line); if (rest - q.left < speed * 0.16) q.flash = Math.max(q.flash, 0.8); }
        }
        // what is built and in their way is gone through
        if (alt < 34 && stall < 0) { tA.copy(P).addScaledVector(fall, 1.5); ruin?.blast(tA, 3.4, 2.8); }
        if (spot.visible) { spot.position.set(aim.x, aim.y - 0.5, aim.z); spot.material.uniforms.uOn.value = 1.5 + 0.8 * bump; }
        wantFov = 8 + 28 * sp + 9 * bump - (stall >= 0 ? 32 : 0); wantShake = stall >= 0 ? 0.05 : 0.4 + 1.2 * sp + 1.2 * bump; wantSear = stall >= 0 || cut ? 0 : 0.35 + 0.65 * sp; wantDark = 0.72; wantLean = 1.2;
        flick += dt * 6; while (flick >= 1) { flick -= 1; flicker(); }
        light.x = P.x; light.y = P.y + 1.4; light.z = P.z; light.r = 34 + W * 4; light.power = 1.2 + 0.9 * sp;
        sear.C.copy(P).setY(P.y + 1.6).addScaledVector(fall, 3.2); sear.R = 2.6;
        // the air coming at them: lines of it ahead, which they pass through; sparks let go behind; lightning off them
        let m = dt * (160 + 700 * sp);
        for (let q = many(m); q > 0; q--) {
          const a = Math.random() * 6.283, d = 1.6 + 10 * Math.random(), ahead = speed * (0.18 + 0.4 * Math.random());
          tA.copy(sideA).multiplyScalar(Math.cos(a)).addScaledVector(sideB, Math.sin(a));
          spawn({ kind: 5, x: P.x + fall.x * ahead + tA.x * d, y: P.y + 1.6 + fall.y * ahead + tA.y * d, z: P.z + fall.z * ahead + tA.z * d, vx: -fall.x * 12, vy: -fall.y * 12, vz: -fall.z * 12, life: 0.35 + 0.3 * Math.random(), size: [0.026, 0.026], colour: Math.random() < 0.4 ? WHITE : PALE, alpha: 0.5 + 0.3 * sp, rot: 60 + 110 * Math.random() });
        }
        m = dt * 140;
        for (let q = many(m); q > 0; q--) spawn({ kind: 1, x: P.x + rnd(0.6) - fall.x * 2, y: P.y + 1.2 + rnd(0.6) - fall.y * 2, z: P.z + rnd(0.6) - fall.z * 2, vx: rnd(4), vy: rnd(4), vz: rnd(4), life: 0.5 + 0.7 * Math.random(), size: [0.09, 0.03], colour: PALE, grav: -2, drag: 1 });
        zap += dt * 14;
        while (zap >= 1) { zap -= 1; const a = Math.random() * 6.283, d = 4 + 7 * Math.random(); tC.copy(head).addScaledVector(sideA, Math.cos(a) * d).addScaledVector(sideB, Math.sin(a) * d).addScaledVector(fall, -6 - 10 * Math.random()); strike(head.x, head.y - 0.4, head.z, tC.x, tC.y, tC.z, 0.16, 0.1, 0.2); }
        if (alt <= 0.25 || t > 7) { pace = 1; land(); }
      } else if (phase === 'after') {
        real += realDt;
        if (later.length && (odd = !odd)) later.shift()(); // (every other frame: the game has its own work to do on what the last one dug)
        if (pin !== null) real = (pin + 0.5) * FR;
        const strong = 0.35 + 0.65 * Math.min(1, W / MIGHT), eye = camera.position, near = eye.distanceTo(G), far = Math.max(0.45, 1 - near / 220);
        // ---- The instant, in frames of a thirtieth of a second, the world all but stopped for them (the page's `nova`, cold) ----
        const f = Math.floor(real / FR), framed = f < BEATS;
        pace = framed ? 0.02 : 1;
        nova.on = framed; nova.frame = f;
        if (f < 2) { nova.mode = 1; nova.k = f; }
        else if (f < 3) { nova.mode = 2; nova.k = 0; }
        else if (f < 7) { nova.mode = 3; nova.k = (f - 3) / 4; }
        else if (f < 8) { nova.mode = 4; nova.k = 0; }
        else if (f < 9) { nova.mode = 2; nova.k = 1; }
        else if (f < 10) { nova.mode = 3; nova.k = 1; }
        else { nova.mode = 5; nova.k = f === 10 ? 0.3 : 0.7; }
        if (framed) {
          tA.set(G.x, G.y + 0.4, G.z).project(camera);
          // (seen from their own eyes it is under them, at the foot of the view)
          if (near > 6 && tA.z < 1 && tA.z > -1) { nova.at.set(tA.x * 0.5 + 0.5, tA.y * 0.5 + 0.5); nova.r = Math.min(0.3, Math.max(0.06, (W * 1.5) / (2 * Math.tan((camera.fov * Math.PI) / 360) * Math.max(near, 1)))); }
          else { nova.at.set(0.5, 0.36); nova.r = 0.26; }
        }
        if (!framed && t0 < 0) {
          t0 = t; white = 1.0; say('nadirShock', { x: G.x, y: G.y, z: G.z, near: far });
          ring(tA.set(G.x, G.y + 0.6, G.z), UP, 4, (2.5 + W * 2.9) * 5, 1.5, 1.8, 0.035);
          ring(tA.set(G.x, G.y + 30, G.z), UP, 6, 90 + 8 * W, 1.9, 1.1, 0.05);
          ring(tA.set(G.x, G.y + 75, G.z), UP, 6, 60 + 6 * W, 2.3, 0.9, 0.06);
          blowK = 1; blowW = 1.75;
        }
        const tau = t0 < 0 ? 0 : t - t0;
        world.blow?.(UP, blowW, blowK);
        // ---- The dome of light over them, and the pillar of it into the sky ----
        const reach = 2.5 + W * 2.9, dOn = tau > 0 ? 1.7 * strong * Math.min(1, tau / 0.05) * (1 - sstep(0.55, 1.3, tau)) : 0;
        dome.visible = dOn > 0.01;
        if (dome.visible) { dome.position.set(G.x, G.y, G.z); dome.scale.setScalar(2 + reach * 2.1 * out3(tau / 1.0)); dome.material.uniforms.uOn.value = dOn; dome.material.uniforms.uFloor.value = G.y - (pools.length ? 2 : 9); }
        const bOn = tau > 0 ? strong * Math.min(1, tau / 0.04) * (1 - sstep(1.3, 2.7, tau)) : 0;
        beam.visible = core.visible = bOn > 0.01;
        if (beam.visible) {
          const br = W * (0.35 + 0.75 * out3(tau / 0.22)) * (1 - 0.75 * sstep(0.7, 2.6, tau));
          beam.position.set(G.x, G.y - 6, G.z); beam.scale.set(br, 640, br); beam.material.uniforms.uOn.value = 2.6 * bOn; beam.material.uniforms.uTall.value = 640;
          core.position.set(G.x, G.y - 6, G.z); core.scale.set(br * 0.36, 640, br * 0.36); core.material.uniforms.uOn.value = 1.5 * bOn; core.material.uniforms.uTall.value = 640;
        }
        // ---- Lightning comes down all round: each stroke from high over the place, forked, with fire where it lands ----
        for (const s of storm) {
          if (s.done || tau < s.at) continue;
          s.done = true;
          // (while the eye is close on them in the hollow, or rides over it, it comes down beyond the place and far off: a stroke near the eye is a ruled line)
          const near = shot.name === 'hero' || (cuts === 3 && rig.on && !returned), far = near ? Math.max(s.far, 38) : s.far;
          const a = near ? Math.atan2(G.z - eyeAt.z, G.x - eyeAt.x) + rnd(0.7) : s.front ? Math.atan2(Math.cos(who.yaw), Math.sin(who.yaw)) + (returned ? 0 : Math.PI) + rnd(0.95) : Math.random() * 6.283, x = G.x + Math.cos(a) * far, z = G.z + Math.sin(a) * far, y = floor(x, z), tx = x + rnd(near ? 16 : 50), tz = z + rnd(near ? 16 : 50);
          strike(tx, y + 260, tz, x, y, z, s.wide, 0.2 + 0.1 * Math.random(), 0.09);
          strike(x + (tx - x) * 0.35 + rnd(8), y + 91, z + (tz - z) * 0.35 + rnd(8), x + rnd(26), y + 18 + 30 * Math.random(), z + rnd(26), s.wide * 0.45, 0.16, 0.2);
          spawn({ kind: 6, x, y: y + 1.5, z, life: 0.3, size: [5, 20], colour: WHITE, alpha: 1.0 });
          for (let q = 0; q < 22; q++) { const b = Math.random() * 6.283, sp = 6 + 18 * Math.random(); spawn({ kind: 1, x, y: y + 0.4, z, vx: Math.cos(b) * sp, vy: 5 + 16 * Math.random(), vz: Math.sin(b) * sp, life: 0.6 + 0.8 * Math.random(), size: [0.1, 0.03], colour: PALE, grav: -12, drag: 0.5 }); }
          if (y > world.water + 0.05) fire?.ignite(x, z, 2.2, 1);
          bump = Math.max(bump, 0.55); white = Math.max(white, 0.1); say('nadirStrike', { x, y, z });
        }
        // the fireball over them, and the light of it dying
        const damp = 1 - 0.68 * Math.min(1, pools.length / 50), rb = ((1.2 + W * 2.6) * (1 - Math.exp(-t * 2.4)) + 0.5 * t) * damp;
        if (t < AFTER - 0.5 && !settled) cloud.set(tA.set(G.x, G.y, G.z), rb, rb * 0.55 + (1 + W * 0.55) * Math.max(t - 0.35, 0) ** 1.15, t); else cloud.hide();
        light.x = G.x; light.y = G.y + 4 + W; light.z = G.z; light.r = 40 + W * 12; light.power = framed ? 0 : 2 * Math.exp(-tau * 1.1) * strong; light.c[0] = 2.0; light.c[1] = 2.2; light.c[2] = 2.6;
        // steam, where they landed on water
        if (pools.length && tau > 0 && tau < 6.5) {
          const much = Math.min(1, 0.35 + pools.length / 45), m = dt * (230 * Math.exp(-tau * 0.6) + 40) * much * (1 - sstep(4.5, 6.5, tau));
          for (let q = many(m); q > 0; q--) { const [x, z] = pools[Math.floor(Math.random() * pools.length)]; spawn({ kind: 2, x: x + rnd(1.5), y: world.water + 0.2 + Math.random(), z: z + rnd(1.5), vx: rnd(3.5), vy: 10 + 18 * Math.random(), vz: rnd(3.5), life: 5 + 4 * Math.random(), size: [2.5, 7 + 9 * Math.random()], colour: Math.random() < 0.72 ? [1.12, 1.13, 1.17] : [0.84, 0.87, 0.93], alpha: 0.82, drag: 0.45 }); }
        }
        // ---- Its shock: first a thin ball of pressed air, far faster than anything else of it ----
        const Rs = tau > 0 ? 5 + CRACK * tau : 0, sOn = tau > 0 ? Math.min(1, tau / 0.03) * (1 - sstep(140, 330, Rs)) : 0;
        shell.visible = sOn > 0.01;
        if (shell.visible) { shell.position.set(G.x, G.y, G.z); shell.scale.setScalar(Rs); shell.material.uniforms.uOn.value = sOn * 0.75 * strong; shell.material.uniforms.uFloor.value = G.y; shell.material.uniforms.uWide.value = Rs; }
        shockR = Rs; shockP = sOn * 2.4 * strong;
        if (!cracked && tau > 0) { cracked = true; bump = 1; say('nadirFront', { near: far }); }
        // ---- Then the wind: a wall of dust going out from them over the ground, the grass laid flat under its front ----
        const Rw = tau > LAG ? 3 + GALE * (tau - LAG) : 0;
        dust.on = Rw > 4 && Rw < 300; dust.C.set(G.x, G.y + 2, G.z); dust.R = Rw; dust.T = 12 + 0.15 * Rw; dust.floor = G.y - (pools.length ? 1.6 : 0); dust.tall = 6 + 0.12 * Rw;
        dust.power = 0.38 * strong * Math.min(1, (Rw - 3) / 12) * (1 - sstep(110, 300, Rw)) * (shot.name === 'aerial' ? 0.28 : 1);
        U.uShock.value.set(G.x, G.z, Rw, Rw > 0 ? 7 * (1 - sstep(70, 210, Rw)) : 0);
        if (Rw > 3 && Rw < 150) {
          const nn = Math.round((5 + 8 * strong) * (1 - Rw / 190));
          for (let i = 0; i < nn; i++) {
            const a = Math.random() * 6.283, x = G.x + Math.cos(a) * Rw, z = G.z + Math.sin(a) * Rw;
            if (Math.abs(x) > 125 || Math.abs(z) > 125) continue;
            const y = floor(x, z), sp = GALE * (0.5 + 0.3 * Math.random());
            if (Math.random() < 0.6) spawn({ kind: 2, x, y: y + 0.6 + 2.5 * Math.random(), z, vx: Math.cos(a) * sp, vy: 1 + 5 * Math.random(), vz: Math.sin(a) * sp, life: 1.3 + 1.3 * Math.random(), size: [2, 7 + 6 * Math.random()], colour: [0.62, 0.52, 0.38], alpha: 0.42, drag: 1.3 });
            else spawn({ kind: 4, x, y: y + 0.3, z, vx: Math.cos(a) * sp * 0.7 + rnd(3), vy: 4 + 9 * Math.random(), vz: Math.sin(a) * sp * 0.7 + rnd(3), life: 1.5 + 1.5 * Math.random(), size: [0.1 + 0.12 * Math.random(), 0.1], colour: Math.random() < 0.5 ? [0.3, 0.55, 0.14] : [0.34, 0.24, 0.13], grav: -5, drag: 0.5, rot: Math.random() * 6.283, spin: rnd(12) });
          }
        }
        // ---- The eye: out to one side for all of that, the wind going over it; then theirs again, in the bottom of the hollow, looking up ----
        if (grand && !settled && tau > backAt) {
          // (what it did has been seen from outside: the fire over them is put out of the way, and smoke stands where it was)
          settled = true; who.pitch = Math.min(who.pitch, -0.3);
          for (let i = 0; i < 40; i++) { const a = Math.random() * 6.283, d = (W * 2.0) * Math.sqrt(Math.random()); spawn({ kind: 2, x: G.x + Math.cos(a) * d, y: G.y + 6 + 40 * Math.random(), z: G.z + Math.sin(a) * d, vx: rnd(1.5), vy: 2 + 4 * Math.random(), vz: rnd(1.5), life: 4 + 3 * Math.random(), size: [8, 16 + 8 * Math.random()], colour: [0.17, 0.15, 0.14], alpha: 0.55, drag: 0.3, grav: 0, wind: 0 }); }
        }
        if (cut && !returned) {
          if (who.pitch > -0.28) who.pitch += (-0.32 - who.pitch) * Math.min(1, realDt * 3);
          wideTo.y += (G.y + 6 + Math.min(20, tau * 9) - wideTo.y) * Math.min(1, realDt * 2.5);
          view.k = 1; view.eye.copy(wideEye); view.target.copy(wideTo);
          if (!galed && Rw > wideEye.distanceTo(G) - 4) {
            galed = true; say('nadirGale', { near: far, lasts: 2.2 });
            tB.copy(eye).sub(G).setY(0).normalize();
            // (seen from high over it, it does not come over the eye)
            if (shot.name !== 'aerial') { bump = 1; white = Math.max(white, 0.3); }
            for (let i = 0; i < (shot.name === 'aerial' ? 0 : 70); i++) spawn({ kind: Math.random() < 0.5 ? 2 : 4, x: eye.x - tB.x * (2 + 9 * Math.random()) + rnd(9), y: eye.y + rnd(4), z: eye.z - tB.z * (2 + 9 * Math.random()) + rnd(9), vx: tB.x * GALE * (0.5 + 0.4 * Math.random()), vy: rnd(3), vz: tB.z * GALE * (0.5 + 0.4 * Math.random()), life: 0.7 + 0.6 * Math.random(), size: [0.5, 2 + 3 * Math.random()], colour: [0.62, 0.52, 0.38], alpha: 0.45, drag: 0.6, rot: Math.random() * 6.283, spin: rnd(10) });
          }
          // (with `cuts`, the eye is not theirs at once: first it is held on them, standing in what they made)
          if (tau > backAt + hold) { returned = true; view.k = 0; white = Math.max(white, 0.6); who.landed = 5.5; say('nadirBack', {}); }
        } else if (!grand && real < 1.2 && who.pitch > -0.1) who.pitch += (-0.14 - who.pitch) * Math.min(1, realDt * 3);
        // ---- And about whoever stands in the hollow: earth coming back down, smoke off its floor, embers going up, the last of the lightning at the staff ----
        if (tau > 0.5 && tau < backAt + 7) {
          const k = (1 - sstep(backAt + 3, backAt + 7, tau)) * strong, m = dt * 100 * k;
          for (let q = many(m); q > 0; q--) { const a = Math.random() * 6.283, d = (1.5 + W * 2.4) * Math.sqrt(Math.random()); spawn({ kind: 4, x: G.x + Math.cos(a) * d, y: who.feet.y + 9 + 14 * Math.random(), z: G.z + Math.sin(a) * d, vx: rnd(1.5), vy: -6 - 9 * Math.random(), vz: rnd(1.5), life: 1.6 + 1.2 * Math.random(), size: [0.06 + 0.12 * Math.random(), 0.06 + 0.1 * Math.random()], colour: Math.random() < 0.7 ? [0.26, 0.19, 0.12] : [0.3, 0.5, 0.15], grav: -9, drag: 0.2, rot: Math.random() * 6.283, spin: rnd(10) }); }
          const s = dt * 9 * k;
          for (let q = many(s); q > 0; q--) { const a = Math.random() * 6.283, d = (1 + W * 1.8) * Math.sqrt(Math.random()), x = G.x + Math.cos(a) * d, z = G.z + Math.sin(a) * d; spawn({ kind: 2, x, y: floor(x, z) + 0.3, z, vx: rnd(0.5), vy: 1.2 + 2 * Math.random(), vz: rnd(0.5), life: 3 + 2.5 * Math.random(), size: [1, 4 + 3 * Math.random()], colour: pools.length ? [0.95, 0.97, 1] : [0.2, 0.17, 0.15], alpha: 0.4, drag: 0.5 }); }
          const e = dt * 70 * k;
          for (let q = many(e); q > 0; q--) { const a = Math.random() * 6.283, d = (1 + W * 2.1) * Math.sqrt(Math.random()), x = G.x + Math.cos(a) * d, z = G.z + Math.sin(a) * d; spawn({ kind: 1, x, y: floor(x, z) + 0.2, z, vx: rnd(0.8), vy: 2 + 5 * Math.random(), vz: rnd(0.8), life: 1.4 + 1.8 * Math.random(), size: [0.07, 0.02], colour: Math.random() < 0.6 ? PALE : [1, 0.7, 0.3], grav: 1.2, drag: 0.4 }); }
          if (tau > backAt && tau < backAt + 3.2 + hold) { zap += dt * (returned ? 9 : 6) * (1 - (tau - backAt) / (3.2 + hold)); while (zap >= 1) { zap -= 1; const a = Math.random() * 6.283, d = returned ? 1.5 + 4 * Math.random() : 0.6 + 1.0 * Math.random(), x = who.feet.x + Math.cos(a) * d, z = who.feet.z + Math.sin(a) * d; strike(heart.x, heart.y, heart.z, x, floor(x, z) + 0.1, z, returned ? 0.07 : 0.1, 0.1, returned ? 0.22 : 0.3); } }
          // (what is left of it in the hollow: its light on the walls, motes of it going up, and the last of it running over the ground)
          if (tau > backAt) {
            const live = Math.exp(-Math.max(0, tau - backAt - hold) * 0.5) * strong;
            light.x = who.feet.x; light.y = who.feet.y + 1.8; light.z = who.feet.z; light.r = 34; light.c[0] = 1.3; light.c[1] = 2.0; light.c[2] = 2.9; light.power = (returned ? 1.6 : 0.85) * live * (0.8 + 0.2 * Math.sin(t * 31));
            const mm = dt * 130 * live;
            for (let q = many(mm); q > 0; q--) { const a = Math.random() * 6.283, d = (1 + W * 2.0) * Math.sqrt(Math.random()), x = G.x + Math.cos(a) * d, z = G.z + Math.sin(a) * d; spawn({ kind: 3, x, y: floor(x, z) + 0.1, z, vx: rnd(0.3), vy: 1.2 + 3 * Math.random(), vz: rnd(0.3), life: 1.8 + 1.6 * Math.random(), size: [0.1 + 0.14 * Math.random(), 0.02], colour: Math.random() < 0.35 ? WHITE : PALE, grav: 0.8 }); }
            aura.visible = live > 0.03; aura.position.set(G.x, floor(G.x, G.z) - 0.5, G.z); aura.scale.set(4.2, 220, 4.2); aura.material.uniforms.uOn.value = (returned ? 0.7 : 0.35) * live; aura.material.uniforms.uTall.value = 220;
            const rr = W * 2.2 + 1.5, rm = dt * (returned ? 20 : 30) * live;
            for (let q = many(rm); q > 0; q--) { const a = Math.random() * 6.283, d = rr * (0.9 + 0.25 * Math.random()), x = G.x + Math.cos(a) * d, z = G.z + Math.sin(a) * d; spawn({ kind: 5, x, y: floor(x, z) + 0.2, z, vx: 0, vy: 9 + 12 * Math.random(), vz: 0, life: 0.5 + 0.4 * Math.random(), size: [0.05, 0.05], colour: Math.random() < 0.3 ? WHITE : PALE, alpha: returned ? 0.3 : 0.42, rot: 40 + 60 * Math.random() }); }
            crawl += returned || !cuts ? dt * 8 * live : 0;
            while (crawl >= 1) { crawl -= 1; const a = Math.random() * 6.283, d = 3 + 12 * Math.random(), x = who.feet.x + Math.cos(a) * d, z = who.feet.z + Math.sin(a) * d, b = a + rnd(1.6), l = 0.9 + 1.7 * Math.random(), x2 = x + Math.cos(b) * l, z2 = z + Math.sin(b) * l; strike(x, floor(x, z) + 0.12, z, x2, floor(x2, z2) + 0.12, z2, 0.09, 0.08 + 0.08 * Math.random(), 0.3); }
          }
        }
        wantShake = framed ? 0.5 : (2.6 * Math.exp(-tau * 1.3) + 3 * bump * bump) * strong;
        wantFov = framed ? -4 : 9 * bump + 5 * Math.exp(-tau * 1.2);
        wantDark = framed ? 0.6 : 0.6 * (1 - sstep(0.2, 3.2, tau));
        if (t > AFTER) { phase = 'idle'; cloud.hide(); shockP = 0; shell.visible = dome.visible = beam.visible = core.visible = false; dust.on = false; nova.on = false; view.k = 0; U.uShock.value.w = 0; light.c[0] = 1.3; light.c[1] = 2.0; light.c[2] = 2.9; }
      }
      if (cuts) { shotFov = null; direct(realDt); if (shotFov != null) wantFov += shotFov; }
      if (snap) { fov = wantFov; snap = false; }
      fov += (wantFov - fov) * Math.min(1, realDt * (phase === 'after' || stall >= 0 ? 12 : 4.5));
      shake += (wantShake - shake) * Math.min(1, realDt * (wantShake > shake ? 14 : 3));
      dark += (wantDark - dark) * Math.min(1, realDt * 2.4);
      lean += (wantLean - lean) * Math.min(1, realDt * 7);
      sear.power += (wantSear - sear.power) * Math.min(1, realDt * 5); sear.on = sear.power > 0.003;
      show(camera);
    },
  };
}
