// Six spells adapted for this meadow from Patch's MIT-licensed Elements toolbox
// (patch/elements, based on Ultra Elements by Humpalumps). The rendering and
// gameplay here use Small Magic's own particle, terrain and destruction systems.
import * as THREE from 'three';

export const OPEN_SPELL_KEYS = new Set([
  'thunderstrike', 'glacial-spike', 'meteor', 'toxic-bloom', 'arcane-barrage', 'radiant-lance',
]);

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const rand = (n = 1) => (Math.random() * 2 - 1) * n;

export function createOpenSpells({ world, fx, fire, ruin, hit, hear = () => {} }) {
  const casts = [];
  let beamVisual = 0.045;
  const ground = (p) => Math.max(world.ground(p.x, p.z), world.water);
  const mote = (p, colour, n, radius = 2, up = 3) => {
    for (let i = 0; i < n; i++) fx.spawn({
      kind: i % 5 === 0 ? 6 : 3, x: p.x + rand(radius), y: p.y + Math.random() * 0.8,
      z: p.z + rand(radius), vx: rand(2), vy: Math.random() * up, vz: rand(2),
      life: 0.35 + Math.random() * 0.65, size: i % 5 === 0 ? [0.35, 0.5] : [0.04, 0.08],
      colour, alpha: 0.8, grav: -2,
    });
  };
  const ring = (p, colour, radius, n = 32) => {
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2, x = Math.cos(a), z = Math.sin(a);
      fx.spawn({ kind: 5, x: p.x + x * radius, y: ground(p) + 0.12, z: p.z + z * radius,
        vx: x * 2.2, vy: 0.3, vz: z * 2.2, life: 0.4, size: [0.025, 0.025],
        colour, alpha: 0.85, rot: 12 });
    }
  };
  const line = (a, b, colour, n = 30, width = 0.13) => {
    for (let i = 0; i < n; i++) {
      const t = i / Math.max(1, n - 1), p = a.clone().lerp(b, t);
      fx.spawn({ kind: i % 5 ? 1 : 6, x: p.x + rand(width), y: p.y + rand(width), z: p.z + rand(width),
        vx: rand(0.9), vy: rand(0.9), vz: rand(0.9), life: 0.16 + Math.random() * 0.2,
        size: i % 5 ? [0.035, 0.075] : [0.18, 0.22], colour });
    }
  };
  const impact = (key, p, radius, colour, { burn = 0, frost = 0, blast = 0 } = {}) => {
    hit(key, p, radius);
    ring(p, colour, radius, 42);
    mote(p, colour, 65, radius * 0.72, 6);
    if (burn) { world.mark(p.x, p.z, radius, 0, burn); fire.ignite(p.x, p.z, radius * 0.55, 0.45); }
    if (frost) { world.mark(p.x, p.z, radius, 1, frost); fire.quench(p.x, p.z, radius); }
    if (blast) ruin?.blast(p, radius, blast);
  };
  const strike = (c) => {
    const p = c.point;
    hear('openSpell', { key: c.key, what: 'hit', p });
    if (c.key === 'thunderstrike') {
      const top = p.clone().add(V(0, 26, 0));
      line(top, p, [0.45, 0.72, 1], 95, 0.38);
      impact(c.key, p, 3.6, [0.55, 0.82, 1], { burn: 0.45, blast: 0.55 });
    } else if (c.key === 'glacial-spike') {
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4, q = p.clone().add(V(Math.cos(a) * 1.2, 0, Math.sin(a) * 1.2));
        line(q, q.clone().add(V(rand(0.5), 3 + Math.random() * 2.5, rand(0.5))), [0.63, 0.91, 1], 13, 0.08);
      }
      impact(c.key, p, 3.2, [0.62, 0.9, 1], { frost: 0.8 });
    } else if (c.key === 'meteor') {
      impact(c.key, p, 5.2, [1, 0.42, 0.12], { burn: 0.9, blast: 1.6 });
      for (let i = 0; i < 38; i++) fx.spawn({ kind: 0, x: p.x + rand(2), y: p.y + rand(0.5), z: p.z + rand(2),
        vx: rand(7), vy: 3 + Math.random() * 8, vz: rand(7), life: 0.55 + Math.random(),
        size: [0.15, 0.35], colour: [1, 0.7, 0.3], grav: -10 });
    } else if (c.key === 'arcane-barrage') {
      const at = p.clone().add(V(rand(2.4), 0, rand(2.4)));
      at.y = ground(at);
      line(c.origin, at, [1, 0.35, 0.9], 25, 0.1);
      hit(c.key, at, 1.15);
      mote(at, [0.9, 0.38, 1], 14, 0.65, 2);
    } else if (c.key === 'toxic-bloom') {
      impact(c.key, p, 2.8, [0.42, 1, 0.22]);
      c.time = 0; c.pulse = 0; c.stage = 'pool';
    }
  };
  const cast = (key, origin, point) => {
    if (!OPEN_SPELL_KEYS.has(key) || key === 'radiant-lance') return;
    const p = point.clone(); p.y = ground(p);
    const c = { key, origin: origin.clone(), point: p, time: 0, pulse: 0, stage: 'windup' };
    casts.push(c);
    hear('openSpell', { key, what: 'cast', p });
    ring(p, key === 'toxic-bloom' ? [0.42, 1, 0.22] : key === 'meteor' ? [1, 0.45, 0.15] :
      key === 'arcane-barrage' ? [0.9, 0.38, 1] : [0.55, 0.85, 1], key === 'meteor' ? 5.2 : 2.6, 24);
  };
  const beam = (origin, point, dt) => {
    const end = point.clone(), length = origin.distanceTo(end);
    beamVisual += dt;
    if (beamVisual >= 0.045) {
      beamVisual = 0;
      line(origin, end, [1, 0.91, 0.62], Math.min(28, Math.max(12, Math.ceil(length * 0.55))), 0.07);
      mote(end, [1, 0.88, 0.55], 8, 0.55, 2);
    }
    hit('radiant-lance', origin, end);
  };
  const update = (dt) => {
    dt = Math.max(0, Math.min(0.06, dt));
    for (let i = casts.length - 1; i >= 0; i--) {
      const c = casts[i]; c.time += dt;
      if (c.stage === 'windup') {
        if (c.key === 'meteor') {
          const h = 21 * (1 - c.time / 0.85);
          if (h > 0) mote(c.point.clone().add(V(0, h, 0)), [1, 0.5, 0.18], 5, 0.75, 1);
        } else if (Math.random() < dt * 20) mote(c.point, [0.7, 0.9, 1], 2, 1.3, 2);
        const delay = c.key === 'meteor' ? 0.85 : c.key === 'arcane-barrage' ? 0.08 : 0.28;
        if (c.time >= delay) {
          c.time = 0; strike(c);
          if (c.key === 'arcane-barrage') { c.shots = 1; c.stage = 'volley'; }
          else if (c.stage === 'windup') c.stage = 'done';
        }
      } else if (c.stage === 'volley') {
        if (c.time >= 0.09) {
          c.time = 0; strike(c); c.shots++;
          if (c.shots >= 8) c.stage = 'done';
        }
      } else if (c.stage === 'pool') {
        c.pulse += dt;
        if (c.pulse >= 0.38) { c.pulse = 0; hit(c.key, c.point, 3.2); ring(c.point, [0.35, 0.9, 0.17], 3.1, 16); }
        if (Math.random() < dt * 42) mote(c.point, [0.42, 0.9, 0.2], 3, 2.2, 1.6);
        if (c.time >= 4) c.stage = 'done';
      }
      if (c.stage === 'done') casts.splice(i, 1);
    }
  };
  return { cast, beam, update, clear: () => { casts.length = 0; beamVisual = 0.045; } };
}
