// His thrown sun, cut by Cleave: it comes apart as the lines went through it, each piece what the cuts left of the
// ball, and where it was cut the inside of a star laid open; the pieces part, swell white in an instant, and go off one after another in the air. (Whether a line met it, and what
// becomes of his throw, is the fight's: titan-fight.js. This is only what is seen.)
import * as THREE from 'three';
import { makeSun } from './zenith.js';

/** How long after the last cut the pieces part before they swell (s), how long they swell, how long between one going
 *  off and the next, how far they part (its radii), how much they swell, how many there can be. */
const PART = 0.36, SWELL = 0.26, EACH = 0.04, APART = 1.15, GROWS = 0.8, MOST = 8;

// (how much of the way round toward the eye a piece's cut faces come, the most it turns, and how much its faces vent a second)
const TURNS = 0.6, MOSTTURN = 0.75, VENT = 150;
// (the beat: for this long after it is first cut it hangs where it was, whole, a line of light along the cut; then it opens)
const HOLD = 0.085;
// (before the blow its pieces are drawn back in this much of the way to its heart; and once the first has gone off the rest are blown outward this fast, in its radii a second)
const DRAWN = 0.5, BLOWN = 13;
export function createSunCut({ scene, air, fx, slam = null, camera = null }) {
  // (each piece is his sun's own ball, kept to its side of each cut: the same fire on its skin, boiling as it did,
  //  and a whole face where each cut went through it.)
  const whole = makeSun(air).ball, geo = whole.geometry;
  const make = () => {
    const mat = whole.material.clone();
    mat.side = THREE.FrontSide;
    mat.uniforms.uP = { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] }; mat.uniforms.uN = { value: 0 }; mat.uniforms.uHot = { value: 1 }; mat.uniforms.uC = { value: new THREE.Vector3() }; mat.uniforms.uS = { value: 1 }; mat.uniforms.uR = { value: new THREE.Matrix3() }; mat.uniforms.uLine = { value: 0 };
    let f = mat.fragmentShader; const at = f.indexOf('void main() {'), end = f.lastIndexOf('}');
    f = f.slice(0, end) + `
  if (cutFace > 0.5) {
    vec3 pc = cutO + cutD * cutIn; float r = min(length(pc), 1.0), now = uNow;
    // (the cut's face is the inside of a star laid open, in layers about its heart. What is the same all along a line
    //  out from the heart stands in columns; what goes out along it flows.)
    vec3 out3 = pc / max(r, 1e-3);
    float fib = 0.6 * aNoise3(out3 * 9.0 + 3.0) + 0.4 * aNoise3(out3 * 23.0 + 11.0);
    float flow = aNoise3(out3 * 7.0 + vec3(0.0, 0.0, r * 5.0 - now * 1.6));
    float soft = aNoise3(pc * 2.6 + now * 0.35);
    // (the layers' edges are not ruled: they follow the columns a little)
    float rr = r + (fib - 0.5) * 0.07;
    float deep = smoothstep(0.2, 0.62, rr), boil = smoothstep(0.6, 0.64, rr);
    // (the deep: smooth, gold near the heart to orange, with rays going out from the heart)
    vec3 k = mix(vec3(2.0, 1.7, 0.9), vec3(1.45, 0.6, 0.07), pow(deep, 0.8)) * (0.9 + 0.2 * soft);
    k *= 0.8 + 0.4 * smoothstep(0.3, 0.75, fib * 0.7 + flow * 0.3);
    // (where it boils: columns of fire standing out to the skin, fire flowing out along them, darker between them toward the skin)
    float col = smoothstep(0.35, 0.65, fib * 0.65 + flow * 0.35);
    vec3 kc = mix(vec3(0.95, 0.26, 0.03), vec3(1.55, 0.72, 0.1), col);
    kc *= 1.0 - 0.35 * smoothstep(0.64, 0.92, rr) * (1.0 - col);
    k = mix(k, kc, boil);
    // (a thin dark crust under its skin, and a ring of light where the boiling begins)
    k = mix(k, vec3(0.5, 0.07, 0.01), smoothstep(0.915, 0.935, rr));
    k += vec3(2.2, 1.6, 0.6) * (1.0 - smoothstep(0.0, 0.012, abs(rr - 0.62)));
    k += vec3(1.4, 1.1, 0.5) * (1.0 - smoothstep(0.0, 0.009, abs(rr - 0.38)));
    // (its heart: white, and it glows from within the piece: the nearer the eye's line passes it inside, the more)
    k = mix(k, vec3(3.2, 3.1, 2.7), 1.0 - smoothstep(0.1, 0.26, rr));
    vec3 pn = cutO + cutD * clamp(-dot(cutO, cutD), cutIn, cutOut);
    k += vec3(2.4, 2.0, 1.2) * 0.55 * exp(-dot(pn, pn) / 0.05);
    // (its fresh edge, where the cut meets its skin, and the seam where two cuts meet, are white-hot)
    k += vec3(2.6, 1.9, 0.8) * smoothstep(0.955, 0.995, r);
    float seam = 1.0;
    for (int i = 0; i < 3; i++) { if (i < uN) { float dd = abs(dot(pc, uP[i].xyz) - uP[i].w); if (dd > 0.003) seam = min(seam, dd); } }
    k += vec3(2.6, 2.1, 1.1) * (1.0 - smoothstep(0.0, 0.035, seam));
    gl_FragColor.rgb = k;
  } else if (uLine > 0.001) {
    // (on its skin, along each cut: a line of white light, full while it hangs whole, fading as it opens)
    float nearCut = 1.0;
    for (int i = 0; i < 3; i++) { if (i < uN) nearCut = min(nearCut, abs(dot(vO, uP[i].xyz) - uP[i].w)); }
    gl_FragColor.rgb += vec3(3.0, 2.7, 1.9) * uLine * (1.0 - smoothstep(0.0, 0.06, nearCut));
  }
  gl_FragColor.rgb *= uHot;
}` + f.slice(end + 1);
    f = f.slice(0, at) + `uniform vec4 uP[3]; uniform int uN; uniform float uHot; uniform vec3 uC; uniform float uS; uniform mat3 uR; uniform float uLine;
void main() {
  // (the piece is a solid: the ball, kept to its side of each cut. The eye's line is followed through it: where it
  //  goes in by the ball's skin it sees the skin, where it goes in by a cut it sees that cut's face, and where it
  //  misses the piece there is nothing.)
  // (the piece may have turned: uR turns the world's directions back into the ball's own)
  vec3 cutO = uR * ((cameraPosition - uC) / uS), cutD = uR * normalize(vW - cameraPosition);
  float cutB = dot(cutO, cutD), cutQ = cutB * cutB - dot(cutO, cutO) + 1.0, cutIn = -1e9, cutOut = 1e9, cutFace = 0.0;
  if (cutQ > 0.0) {
    float cutR = sqrt(cutQ), cutT = -cutB - cutR; cutIn = cutT; cutOut = -cutB + cutR;
    for (int i = 0; i < 3; i++) { if (i < uN) {
      float dn = dot(cutD, uP[i].xyz), f = uP[i].w - dot(cutO, uP[i].xyz);
      if (dn > 1e-5) cutIn = max(cutIn, f / dn); else if (dn < -1e-5) cutOut = min(cutOut, f / dn); else if (f > 0.0) discard;
    } }
    if (cutIn > cutOut) discard;
    cutFace = step(cutT + 1e-4, cutIn);
  } else {
    for (int i = 0; i < 3; i++) { if (i < uN && dot(vO, uP[i].xyz) - uP[i].w < 0.0) discard; }
  }` + f.slice(at + 'void main() {'.length);
    mat.fragmentShader = f;
    const m = new THREE.Mesh(geo, mat);
    air.share(mat); m.visible = false; m.frustumCulled = false; scene.add(m); return m;
  };
  const meshes = Array.from({ length: MOST }, make);
  // (points all through a ball, to tell which pieces a cut leaves and where the middle of each is)
  const pts = []; while (pts.length < 600) { const p = new THREE.Vector3(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1); if (p.lengthSq() < 1) pts.push(p); }
  const inside = (planes, p) => planes.every((q) => q.s * (p.dot(q.n) - q.d) > 0);
  const centre = new THREE.Vector3(), vel = new THREE.Vector3(), mid = new THREE.Vector3();
  let pieces = [], on = false, t = 0, since = 0, rad = 1, spark = 0, went = 0, onBurst = null, warming = 0, vent = 0, rush = 0, blown = -1, was = 0;
  const at = new THREE.Vector3(), su = new THREE.Vector3(), sv = new THREE.Vector3();
  const tA = new THREE.Vector3(), tB = new THREE.Vector3(), tC = new THREE.Vector3(), qt = new THREE.Quaternion(), m4 = new THREE.Matrix4();
  const settle = () => {
    for (const pc of pieces) { mid.set(0, 0, 0); let n = 0; for (const p of pts) if (inside(pc.planes, p)) { mid.add(p); n++; } if (n) mid.multiplyScalar(1 / n); pc.far = mid.length(); if (pc.far > 0.02) pc.dir.copy(mid).normalize(); else pc.dir.set(Math.random() - 0.5, 0.4, Math.random() - 0.5).normalize();
      // (a new piece: the way it parts, and the way its cut faces look (in the ball's own directions), are fixed now)
      if (!pc.D) { pc.D = pc.dir.clone().applyQuaternion(pc.q); pc.F = new THREE.Vector3(); for (const k of pc.planes) pc.F.addScaledVector(k.n, -k.s); if (pc.F.lengthSq() > 1e-6) pc.F.normalize(); else pc.F = null; } }
  };
  return {
    get on() { return on; }, get t() { return t; }, get centre() { return centre; }, get rad() { return rad; }, get pieces() { return pieces.length; },
    /** Whether it can still be cut again (its pieces have not begun to swell). */
    get open() { return on && since < PART; },
    /** Told when the first piece goes off: where its middle is, and how big it was. */
    set onBurst(f) { onBurst = f; },
    /** As the game loads: a piece is drawn for a few frames, small, at this place, so that the first cut does not wait on the card. */
    warm(p) {
      if (on) return;
      const m = meshes[0], U = m.material.uniforms; warming = 3;
      m.position.copy(p); m.scale.setScalar(0.05); m.visible = true; U.uN.value = 1; U.uP.value[0].set(0, 1, 0, 0.2); U.uC.value.copy(p); U.uS.value = 0.05; U.uHot.value = 1;
    },
    /** His sun is cut for the first time: where it is, how big, how it was going. */
    begin(C, r, v) { centre.copy(C); vel.copy(v); rad = r; t = 0; since = 0; went = 0; on = true; spark = 0; vent = 0; rush = 0; blown = -1; was = 0; pieces = [{ planes: [], dir: new THREE.Vector3(0, 1, 0), far: 0, q: new THREE.Quaternion(), q0: new THREE.Quaternion(), born: 0, D: new THREE.Vector3(0, 1, 0), F: null, pos: new THREE.Vector3().copy(C) }]; },
    /** A cut through it: the sheet's normal, and how far along that normal from its middle the sheet lies (its radii). Says how many pieces there are now. */
    cut(n, d) {
      if (!on) return 0;
      const next = [];
      for (const pc of pieces) {
        // (the piece may have turned: the cut, in the ball's own directions)
        let a = 0, b = 0; tA.copy(n).applyQuaternion(qt.copy(pc.q).invert());
        for (const p of pts) if (inside(pc.planes, p)) { if (p.dot(tA) - d > 0) a++; else b++; }
        if (a >= 3 && b >= 3 && pc.planes.length < 3 && next.length + 2 <= MOST) { for (const s of [1, -1]) next.push({ planes: [...pc.planes, { n: tA.clone(), d, s }], dir: new THREE.Vector3(), far: 0, q: pc.q.clone(), q0: pc.q.clone(), born: t, D: null, F: null, pos: pc.pos.clone() }); } else next.push(pc);
      }
      pieces = next; settle(); since = 0;
      fx.spawn({ kind: 6, x: centre.x, y: centre.y, z: centre.z, life: 0.25, size: [rad * 3, rad * 9], colour: [1, 0.92, 0.7], alpha: 1.2 });
      // (and where the cut went, a star of light glints)
      fx.spawn({ kind: 3, x: centre.x + n.x * d * rad, y: centre.y + n.y * d * rad, z: centre.z + n.z * d * rad, life: 0.32, size: [rad * 3.2, rad * 0.8], colour: [1, 0.97, 0.85], alpha: 1.2 });
      // (its sparks are thrown out along the cut itself, from all across its face: a sheet of them, the way the blade went)
      su.set(n.y, -n.x, 0); if (su.lengthSq() < 1e-4) su.set(0, n.z, -n.y); su.normalize(); sv.crossVectors(n, su);
      const wide = rad * Math.sqrt(Math.max(0.05, 1 - d * d));
      for (let i = 0; i < 120; i++) {
        const a = Math.random() * 6.283, ca = Math.cos(a), sa = Math.sin(a), from = wide * Math.sqrt(Math.random()), sp = 14 + 46 * Math.random(), j = (Math.random() - 0.5) * 0.14 * sp;
        const dx = su.x * ca + sv.x * sa, dy = su.y * ca + sv.y * sa, dz = su.z * ca + sv.z * sa;
        fx.spawn({ kind: 1, x: centre.x + n.x * d * rad + dx * from, y: centre.y + n.y * d * rad + dy * from, z: centre.z + n.z * d * rad + dz * from, vx: dx * sp + n.x * j, vy: dy * sp + n.y * j, vz: dz * sp + n.z * j, life: 0.45 + 0.9 * Math.random(), size: [0.2, 0.045], colour: [1, 0.78 + 0.2 * Math.random(), 0.4], grav: -6, drag: 0.8 });
      }
      return pieces.length;
    },
    update(dt) {
      if (!on) { if (warming > 0 && --warming === 0) meshes[0].visible = false; return; }
      t += dt; since += dt;
      // (it goes on a little the way it was going, slowing; its pieces part, then swell white, shaking, and go off in turn)
      // (the beat first: it hangs where it was cut, whole, a line of light along the cut; then it opens)
      const open = Math.max(0, t - HOLD), line = open > 0 ? Math.exp(-open * 7) : 1;
      if (open > 0) { centre.addScaledVector(vel, dt); vel.multiplyScalar(Math.exp(-3.5 * dt)); }
      const part = APART * rad * (1 - Math.exp(-open * 8)), w = Math.min(1, Math.max(0, (since - PART) / SWELL)), big = 1 + 0.3 * GROWS * w * w;
      // (the breath before the blow: its pieces are drawn back in toward its heart; and after the first has gone off, the rest are blown outward)
      const drawn = 1 - DRAWN * w * w * (3 - 2 * w), blow = blown >= 0 ? BLOWN * rad * (since - blown) : 0;
      // (as it opens: lines of speed fly out along each cut)
      if (open > 0 && was <= 0) for (const pc of pieces) for (const k of pc.planes) for (let j = 0; j < 7; j++) {
        tA.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5); tC.copy(k.n).applyQuaternion(pc.q); tA.addScaledVector(tC, -tA.dot(tC)).normalize(); const sp = 50 + 60 * Math.random();
        fx.spawn({ kind: 5, x: centre.x + tA.x * rad * 0.6, y: centre.y + tA.y * rad * 0.6, z: centre.z + tA.z * rad * 0.6, vx: tA.x * sp, vy: tA.y * sp, vz: tA.z * sp, life: 0.2 + 0.15 * Math.random(), size: [0.08, 0.02], colour: [1, 0.95, 0.75], alpha: 0.9, rot: 50 + 40 * Math.random(), drag: 1.5 });
      }
      was = open;
      let left = 0;
      meshes.forEach((m, i) => {
        const pc = pieces[i]; m.visible = Boolean(pc) && !pc.gone;
        if (!m.visible) return;
        const out = part * (0.35 + pc.far) * drawn + blow, size = rad * big * (1 + 0.09 * w * Math.sin(t * 95 + i * 2.1));
        // (each piece turns as it parts, the way a thing cut open falls open: its cut faces come round toward whoever
        //  cut it. It turns about its own middle, which goes straight out the way it was parting.)
        tB.copy(centre).addScaledVector(pc.D, out + pc.far * size);
        if (camera && pc.F) {
          tA.copy(pc.F).applyQuaternion(pc.q0); tC.copy(camera.position).sub(tB).normalize();
          const turn = Math.min(tA.angleTo(tC) * TURNS, MOSTTURN) * (1 - Math.exp(-Math.max(0, t - Math.max(pc.born, HOLD)) * 6));
          tA.cross(tC); if (tA.lengthSq() > 1e-8) pc.q.setFromAxisAngle(tA.normalize(), turn).multiply(pc.q0);
        }
        m.quaternion.copy(pc.q); m.position.copy(pc.dir).multiplyScalar(-pc.far * size).applyQuaternion(pc.q).add(tB); m.scale.setScalar(size); pc.pos.copy(m.position);
        if (since >= PART + SWELL + i * EACH) {
          // ---- it goes off: fire and embers thrown out the way it was parting, a blink of light, smoke, and a ball of fire ----
          pc.gone = true; m.visible = false; at.copy(tB);
          const x = at.x, y = at.y, z = at.z, R = rad * (0.5 + 0.5 * (1 - pc.far));
          if (went++ === 0) {
            slam?.frames?.(centre.x, centre.y - 1, centre.z, rad * 2.2); onBurst?.(centre, rad); blown = since;
            // (the blow: a great star of light, a light with no edge, and lines of speed thrown out every way)
            fx.spawn({ kind: 3, x: centre.x, y: centre.y, z: centre.z, life: 0.4, size: [rad * 7, rad * 2.5], colour: [1, 0.97, 0.85], alpha: 1.3 });
            fx.spawn({ kind: 6, x: centre.x, y: centre.y, z: centre.z, life: 0.3, size: [rad * 4, rad * 9], colour: [1, 0.9, 0.6], alpha: 0.8 });
            for (let j = 0; j < 90; j++) {
              tA.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(); const sp = 60 + 90 * Math.random(), from = rad * (0.3 + 0.9 * Math.random());
              fx.spawn({ kind: 5, x: centre.x + tA.x * from, y: centre.y + tA.y * from, z: centre.z + tA.z * from, vx: tA.x * sp, vy: tA.y * sp, vz: tA.z * sp, life: 0.22 + 0.25 * Math.random(), size: [0.1, 0.03], colour: [1, 0.92 + 0.08 * Math.random(), 0.65], alpha: 0.9, rot: 60 + 50 * Math.random(), drag: 1.2 });
            }
          }
          if (i < 5) slam?.burst(x, y, z, rad * 6, 55, R * 1.5, { frames: false, much: 0.2, scorch: false });
          fx.spawn({ kind: 6, x, y, z, life: 0.3, size: [R * 3, R * 10], colour: [1, 0.9, 0.62], alpha: 1.2 });
          for (let j = 0; j < 22; j++) { const a = Math.random() * 6.283, el = (Math.random() - 0.5) * 3, c = Math.cos(el), sp = 5 + 16 * Math.random(); fx.spawn({ kind: 0, x, y, z, vx: Math.cos(a) * c * sp + pc.D.x * 9, vy: Math.sin(el) * sp + pc.D.y * 9, vz: Math.sin(a) * c * sp + pc.D.z * 9, life: 0.4 + 0.5 * Math.random(), size: [1 + R * 0.5, 0.3], drag: 1.7 }); }
          for (let j = 0; j < 46; j++) { const a = Math.random() * 6.283, el = (Math.random() - 0.5) * 3, c = Math.cos(el), sp = 12 + 34 * Math.random(); fx.spawn({ kind: 1, x, y, z, vx: Math.cos(a) * c * sp + pc.D.x * 12, vy: Math.sin(el) * sp + pc.D.y * 12, vz: Math.sin(a) * c * sp + pc.D.z * 12, life: 0.8 + 1.3 * Math.random(), size: [0.14, 0.03], colour: [1, 0.62 + 0.3 * Math.random(), 0.22], grav: -12, drag: 0.6 }); }
          for (let j = 0; j < 6; j++) { const a = Math.random() * 6.283, sp = 2 + 5 * Math.random(); fx.spawn({ kind: 2, x: x + (Math.random() - 0.5) * R, y: y + (Math.random() - 0.5) * R, z: z + (Math.random() - 0.5) * R, vx: Math.cos(a) * sp, vy: 1 + 3 * Math.random(), vz: Math.sin(a) * sp, life: 1.6 + 1.6 * Math.random(), size: [2, 5 + R], colour: [0.22, 0.19, 0.17], alpha: 0.4, drag: 1.2 }); }
          return;
        }
        left++;
        const U = m.material.uniforms; U.uN.value = pc.planes.length; U.uC.value.copy(m.position); U.uS.value = size; U.uHot.value = 1.15 + 2.4 * w * w; U.uLine.value = line; U.uR.value.setFromMatrix4(m4.makeRotationFromQuaternion(qt.copy(pc.q).invert()));
        pc.planes.forEach((q, j) => U.uP.value[j].set(q.n.x * q.s, q.n.y * q.s, q.n.z * q.s, q.d * q.s));
      });
      if (!left) { on = false; return; }
      // (and its cut faces vent: fire and sparks go out of them the way they face, for as long as the pieces hang)
      if (open > 0) vent += dt * VENT * (1 - w);
      for (; vent >= 1; vent -= 1) {
        const pc = pieces[Math.floor(Math.random() * pieces.length)]; if (!pc || pc.gone || !pc.planes.length) continue;
        const k = pc.planes[Math.floor(Math.random() * pc.planes.length)], p = pts[Math.floor(Math.random() * pts.length)]; if (!inside(pc.planes, p)) continue;
        const sp = 5 + 13 * Math.random();
        tA.copy(p).addScaledVector(k.n, -(p.dot(k.n) - k.d)).multiplyScalar(rad * big).applyQuaternion(pc.q).add(pc.pos); tC.copy(k.n).multiplyScalar(-k.s).applyQuaternion(pc.q);
        const vx = tC.x * sp + pc.D.x * 4, vy = tC.y * sp + pc.D.y * 4 + 1, vz = tC.z * sp + pc.D.z * 4;
        if (Math.random() < 0.45) fx.spawn({ kind: 0, x: tA.x, y: tA.y, z: tA.z, vx, vy, vz, life: 0.18 + 0.25 * Math.random(), size: [0.9, 0.15], drag: 2.4 });
        else fx.spawn({ kind: 1, x: tA.x, y: tA.y, z: tA.z, vx: vx * 1.6, vy: vy * 1.6, vz: vz * 1.6, life: 0.25 + 0.4 * Math.random(), size: [0.2, 0.04], colour: [1, 0.82 + 0.15 * Math.random(), 0.45], grav: -4, drag: 1.4 });
      }
      // (the breath before the blow: lines of light rush in toward its heart from all round, and a light gathers there)
      if (w > 0) {
        rush += dt * 260 * w;
        for (; rush >= 1; rush -= 1) {
          tA.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(); const from = rad * (2.6 + 2.4 * Math.random()), sp = 55 + 50 * Math.random();
          fx.spawn({ kind: 5, x: centre.x + tA.x * from, y: centre.y + tA.y * from, z: centre.z + tA.z * from, vx: -tA.x * sp, vy: -tA.y * sp, vz: -tA.z * sp, life: 0.1 + 0.08 * Math.random(), size: [0.09, 0.03], colour: [1, 0.93, 0.7], alpha: 1, rot: 40 + 40 * Math.random() });
        }
        fx.spawn({ kind: 6, x: centre.x, y: centre.y, z: centre.z, life: 0.07, size: [rad * (1.5 + 3.5 * w), rad * (1.5 + 3.5 * w)], colour: [1, 0.95, 0.8], alpha: 0.5 * w });
      }
      spark += dt * 70;
      for (; spark >= 1; spark -= 1) { const pc = pieces[Math.floor(Math.random() * pieces.length)]; if (!pc || pc.gone) continue; const o = part * (0.35 + pc.far), x = centre.x + pc.D.x * o, y = centre.y + pc.D.y * o, z = centre.z + pc.D.z * o; fx.spawn({ kind: Math.random() < 0.7 ? 1 : 0, x: x + (Math.random() - 0.5) * rad, y: y + (Math.random() - 0.5) * rad, z: z + (Math.random() - 0.5) * rad, vx: pc.D.x * 3, vy: 1 + 3 * Math.random(), vz: pc.D.z * 3, life: 0.4 + 0.5 * Math.random(), size: [0.5, 0.08], colour: [1, 0.7, 0.3], grav: -3, drag: 1 }); }
    },
  };
}
