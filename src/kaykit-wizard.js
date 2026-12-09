// CC0 KayKit Mage fallback. The original Mixamo rig has its own, more detailed adapter in wizard.js.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneFigure } from 'three/addons/utils/SkeletonUtils.js';
import { createHeld, GRIP } from './staff.js';

const CLIPS = {
  idle: 'Idle_A', walk: 'Walking_A', back: 'Walking_Backwards', run: 'Running_A',
  left: 'Running_Strafe_Left', right: 'Running_Strafe_Right', jump: 'Jump_Idle',
  cast: 'Ranged_Magic_Spellcasting', shoot: 'Ranged_Magic_Shoot',
  block: 'Melee_Blocking', hit: 'Hit_A', death: 'Death_A',
};

export async function loadKaykitWizard({ air, world, scene }) {
  const gltf = await new GLTFLoader().loadAsync('./people/kaykit/Mage-play.glb');
  const clips = new Map(gltf.animations.map((clip) => [clip.name, clip]));
  if (!clips.has(CLIPS.idle) || !clips.has(CLIPS.walk)) throw new Error('KayKit Mage animations are incomplete');
  let filled = null;
  gltf.scene.traverse((o) => {
    if (!filled && o.isMesh) {
      filled = o.material.clone();
      filled.emissive = new THREE.Color('#ffffff');
      filled.emissiveMap = filled.map;
      filled.emissiveIntensity = 0.55;
    }
  });

  function make() {
    const body = new THREE.Group(), figure = cloneFigure(gltf.scene);
    body.add(figure);
    scene.add(body);
    const bones = {};
    figure.traverse((o) => {
      if (o.name) bones[o.name] = o;
      if (o.isMesh) { o.material = filled; o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; }
    });
    const hand = bones.handslotr ?? bones.handr;
    if (!hand) throw new Error('KayKit Mage has no right hand slot');
    const held = createHeld({ air, atlas: world.atlas });
    held.group.position.copy(GRIP).multiplyScalar(-1);
    hand.add(held.group);

    const mixer = new THREE.AnimationMixer(figure), actions = {};
    for (const [key, name] of Object.entries(CLIPS)) {
      const source = clips.get(name);
      if (!source) continue;
      // Movement is driven by the game. A clip may bend the hips, but cannot move the whole rig away.
      const clip = source.clone();
      clip.tracks = clip.tracks.filter((track) => !/^root\.position$/.test(track.name));
      const action = mixer.clipAction(clip);
      action.play();
      action.setEffectiveWeight(key === 'idle' ? 1 : 0);
      actions[key] = action;
    }
    const is = { vx: 0, vz: 0, grounded: true, circle: 0, kick: 0, pour: false, ward: false, struck: 0, dead: false, colour: new THREE.Color('#58d8ff'), power: 1 };
    let lastKick = 0, lastStruck = 0, shoot = 0, hurt = 0, death = 0;
    const put = (key, weight) => actions[key]?.setEffectiveWeight(Math.max(0, Math.min(1, weight)));
    return {
      body, figure, bones, held, mixer, actions, is,
      place(x, z, yaw) { body.position.set(x, world.ground(x, z), z); body.rotation.y = yaw; },
      drive(to) {
        if (to.x !== undefined) body.position.set(to.x, to.y ?? world.ground(to.x, to.z), to.z);
        if (to.yaw !== undefined) body.rotation.y = to.yaw;
        if (to.lean) { body.rotation.order = 'YXZ'; body.rotation.x = to.lean[0]; body.rotation.z = -to.lean[1]; }
        for (const key of ['vx', 'vz', 'grounded', 'circle', 'kick', 'pour', 'ward', 'struck', 'dead', 'power']) if (to[key] !== undefined) is[key] = to[key];
        if (to.colour) is.colour.set(to.colour);
      },
      show(name, time = 0) {
        const action = mixer.clipAction(clips.get(name) ?? clips.get(CLIPS.idle));
        for (const a of Object.values(actions)) a.setEffectiveWeight(0);
        action.play(); action.time = time; action.setEffectiveWeight(1);
      },
      names: [...clips.keys()].sort(), seconds: (name) => clips.get(name)?.duration ?? 0,
      update(dt, eye) {
        dt = Math.min(0.05, Math.max(0, dt));
        const sy = Math.sin(body.rotation.y), cy = Math.cos(body.rotation.y);
        const f = is.vx * sy + is.vz * cy, side = is.vx * cy - is.vz * sy;
        const speed = Math.hypot(f, side), moving = THREE.MathUtils.smoothstep(speed, 0.2, 1.8);
        const running = THREE.MathUtils.smoothstep(speed, 2.8, 5);
        const airborne = is.grounded ? 0 : 1;
        const casting = is.circle > 0.04 || is.pour ? 0.85 : 0;
        if (is.kick > lastKick + 0.25) shoot = 0.4;
        if (is.struck !== lastStruck) hurt = 0.35;
        lastKick = is.kick; lastStruck = is.struck;
        shoot = Math.max(0, shoot - dt); hurt = Math.max(0, hurt - dt);
        death += ((is.dead ? 1 : 0) - death) * Math.min(1, dt * 12);
        const fight = Math.max(casting, shoot > 0 ? 1 : 0, is.ward ? 0.9 : 0, hurt > 0 ? 0.9 : 0);
        const base = (1 - airborne) * (1 - fight) * (1 - death);
        put('idle', base * (1 - moving));
        put('walk', base * moving * (1 - running) * Math.max(0, f) / Math.max(0.1, speed));
        put('back', base * moving * (1 - running) * Math.max(0, -f) / Math.max(0.1, speed));
        put('run', base * moving * running * Math.max(0, f) / Math.max(0.1, speed));
        put('left', base * moving * Math.max(0, side) / Math.max(0.1, speed));
        put('right', base * moving * Math.max(0, -side) / Math.max(0.1, speed));
        put('jump', airborne * (1 - death));
        put('cast', casting * (1 - death));
        put('shoot', (shoot > 0 ? 1 : 0) * (1 - death));
        put('block', (is.ward ? 0.9 : 0) * (1 - death));
        put('hit', (hurt > 0 ? 0.9 : 0) * (1 - death));
        put('death', death);
        mixer.update(dt);
        body.updateMatrixWorld(true);
        held.cast(is.colour, is.power + is.circle, dt);
        held.update(dt, eye, world.sunAt?.(body.position) ?? 1);
      },
    };
  }
  return { make, moves: CLIPS };
}
