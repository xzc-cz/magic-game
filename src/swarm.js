// Swarm mode: small, fragile targets arriving in timed waves around the player.
// The mode is deliberately self contained so it can share the sandbox's spells and meadow.
import * as THREE from 'three';
import { translate, onLanguageChange } from './i18n.js';

const RULES = {
  firstWaveDelay: 2,
  waveInterval: 8,
  enemySpeed: 1.8,
  attackRange: 1.55,
  attackCooldown: 1.15,
  attackDamage: 8,
  spawnRadius: 22,
  enemyRadius: 0.55,
  enemyHp: 1,
};

const distanceToSegment = (p, a, b, scratch) => {
  scratch.copy(b).sub(a);
  const t = THREE.MathUtils.clamp(p.clone().sub(a).dot(scratch) / Math.max(1e-6, scratch.lengthSq()), 0, 1);
  return p.distanceTo(scratch.copy(a).addScaledVector(scratch, t));
};

export function createSwarm({ scene, world, walker, fx = null }) {
  const enemies = [];
  const root = document.createElement('div');
  root.id = 'swarm-hud';
  root.innerHTML = '<div class="swarm-title"></div><div class="swarm-line"><span class="swarm-wave"></span><span class="swarm-kills"></span></div><div class="swarm-line swarm-next"></div><div class="swarm-bar"><i></i></div>';
  document.body.appendChild(root);
  const title = root.querySelector('.swarm-title');
  const waveText = root.querySelector('.swarm-wave');
  const killsText = root.querySelector('.swarm-kills');
  const nextText = root.querySelector('.swarm-next');
  const bar = root.querySelector('.swarm-bar i');

  const geo = new THREE.IcosahedronGeometry(0.58, 1);
  const core = new THREE.MeshStandardMaterial({ color: '#8c173d', emissive: '#ff335d', emissiveIntensity: 2.4, roughness: 0.55, metalness: 0.05 });
  const ringGeo = new THREE.TorusGeometry(0.78, 0.055, 6, 18);
  const ringMat = new THREE.MeshBasicMaterial({ color: '#ffbd74', transparent: true, opacity: 0.85 });
  const scratch = new THREE.Vector3();
  const from = new THREE.Vector3();
  let wave = 0, kills = 0, hp = 100, next = RULES.firstWaveDelay, sinceHit = 0, active = true, ended = false, banner = 0;

  const updateHud = () => {
    title.textContent = translate(ended ? 'You fell' : 'Swarm mode');
    waveText.textContent = `${translate('Wave')} ${wave}`;
    killsText.textContent = `${translate('Kills')} ${kills}`;
    const upcoming = enemies.length ? translate('Enemies') : (wave ? translate('Next wave') : translate('Prepare'));
    nextText.textContent = enemies.length ? `${upcoming}: ${enemies.length}` : `${upcoming}: ${Math.max(0, next).toFixed(1)}s`;
    bar.style.width = `${Math.max(0, Math.min(1, hp / 100)) * 100}%`;
    root.classList.toggle('ended', ended);
    root.classList.toggle('banner', banner > 0);
  };
  const unsubscribeLanguage = onLanguageChange(updateHud);

  const removeEnemy = (enemy, count = true) => {
    if (!enemy.alive) return;
    enemy.alive = false;
    scene.remove(enemy.group);
    if (count) { kills++; banner = 0.45; }
  };

  const spawn = (x, z) => {
    const group = new THREE.Group();
    const mesh = new THREE.Mesh(geo, core);
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    group.add(mesh, ring);
    group.position.set(x, world.ground(x, z) + 0.72, z);
    group.scale.setScalar(0.72 + Math.random() * 0.18);
    group.castShadow = true;
    scene.add(group);
    enemies.push({ group, ring, alive: true, hp: RULES.enemyHp, attack: 0, phase: Math.random() * Math.PI * 2 });
  };

  const spawnWave = () => {
    wave++;
    const count = Math.min(30, 4 + wave * 2);
    const centre = walker.feet;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.35;
      const radius = RULES.spawnRadius + (Math.random() - 0.5) * 4;
      spawn(centre.x + Math.cos(a) * radius, centre.z + Math.sin(a) * radius);
    }
    next = RULES.waveInterval;
    banner = 1.4;
  };

  const killAt = (p, radius = 1.4) => {
    if (!p) return 0;
    let hit = 0;
    for (const enemy of enemies) if (enemy.alive && enemy.group.position.distanceTo(p) <= radius + RULES.enemyRadius) { removeEnemy(enemy); hit++; }
    return hit;
  };

  const hitPoint = (p, radius = 1.4) => killAt(p, radius);
  const hitSegment = (a, b, radius = 0.85) => {
    let hit = 0;
    for (const enemy of enemies) if (enemy.alive && distanceToSegment(enemy.group.position, a, b, scratch) <= radius + RULES.enemyRadius) { removeEnemy(enemy); hit++; }
    return hit;
  };
  const hitCleave = (cut) => {
    if (!cut?.eye || !cut?.n) return 0;
    let hit = 0;
    // The cut is intentionally unbounded in swarm mode, matching the long range Cleave change.
    for (const enemy of enemies) if (enemy.alive) {
      const d = Math.abs(scratch.copy(enemy.group.position).sub(cut.eye).dot(cut.n));
      if (d <= 0.9) { removeEnemy(enemy); hit++; }
    }
    return hit;
  };

  const api = {
    get wave() { return wave; },
    get kills() { return kills; },
    get alive() { return enemies.length; },
    get health() { return hp; },
    get ended() { return ended; },
    point: hitPoint,
    segment: hitSegment,
    cleave: hitCleave,
    update(dt, enabled = true) {
      active = enabled && !ended;
      if (!active) { updateHud(); return; }
      dt = Math.min(0.05, Math.max(0, dt));
      next = Math.max(0, next - dt);
      banner = Math.max(0, banner - dt);
      sinceHit = Math.max(0, sinceHit - dt);
      if (next <= 0 && enemies.every((enemy) => !enemy.alive)) spawnWave();
      const target = walker.feet;
      for (const enemy of enemies) {
        if (!enemy.alive) continue;
        const p = enemy.group.position;
        from.set(target.x - p.x, 0, target.z - p.z);
        const dist = from.length();
        if (dist > RULES.attackRange) {
          from.multiplyScalar(1 / Math.max(0.001, dist));
          p.x += from.x * (RULES.enemySpeed + wave * 0.08) * dt;
          p.z += from.z * (RULES.enemySpeed + wave * 0.08) * dt;
          p.y = world.ground(p.x, p.z) + 0.72;
        } else {
          enemy.attack -= dt;
          if (enemy.attack <= 0) { enemy.attack = RULES.attackCooldown; hp = Math.max(0, hp - RULES.attackDamage); if (hp <= 0) ended = true; }
        }
        enemy.phase += dt * 4;
        enemy.ring.rotation.z = enemy.phase;
        enemy.ring.position.y = Math.sin(enemy.phase * 0.8) * 0.08;
        enemy.group.position.y += Math.sin(enemy.phase) * 0.001;
      }
      for (let i = enemies.length - 1; i >= 0; i--) if (!enemies[i].alive) enemies.splice(i, 1);
      updateHud();
    },
    dispose() {
      for (const enemy of enemies) scene.remove(enemy.group);
      enemies.length = 0;
      root.remove();
      unsubscribeLanguage();
    },
  };
  const style = document.createElement('style');
  style.textContent = `#swarm-hud{position:fixed;right:3.4vh;top:3.5vh;z-index:4;min-width:18vh;color:#f6ead0;font:1.55vh/1.45 'Palatino Linotype','Book Antiqua',Palatino,Georgia,serif;letter-spacing:.13em;text-transform:uppercase;text-shadow:0 0 .8vh #110c22;pointer-events:none;transition:opacity .25s}#swarm-hud.ended{color:#ff9ca7}#swarm-hud.banner .swarm-title{color:#fff3cf;text-shadow:0 0 1.2vh #ffad58}.swarm-title{font-size:2.1vh;color:#f1d9a4;margin-bottom:.35vh}.swarm-line{display:flex;justify-content:space-between;gap:1.8vh}.swarm-next{opacity:.8}.swarm-bar{height:.45vh;margin-top:.75vh;background:rgba(15,9,25,.75);border:1px solid rgba(241,217,164,.4)}.swarm-bar i{display:block;height:100%;width:100%;background:linear-gradient(90deg,#d93e64,#ffcf78);transition:width .18s}`;
  document.head.appendChild(style);
  updateHud();
  return api;
}

export { RULES as SWARM_RULES };
