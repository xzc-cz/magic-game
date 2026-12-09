// A short, replayable target drill in the sandbox. Hits come from its existing practice wizard.
import * as THREE from 'three';

export function createChallenge({ drill, spells, spellIndex, track, target, scene, world }) {
  const el = document.createElement('aside');
  el.id = 'challenge';
  el.innerHTML = '<strong>Arcane Trial</strong><span class="goal">Hit the moving mage six times</span><span class="score"></span><span class="result"></span>';
  document.body.append(el);
  const style = document.createElement('style');
  style.textContent = '#challenge{position:fixed;z-index:4;top:13vh;right:3vh;width:17rem;max-width:35vw;padding:.8rem 1.2rem;text-align:center;color:#f6ead0;background:linear-gradient(110deg,rgba(15,10,30,.88),rgba(37,22,48,.85));border:1px solid rgba(244,220,166,.6);box-shadow:0 1rem 2rem rgba(5,3,12,.4);font:1rem Georgia,serif;pointer-events:none}#challenge strong{display:block;color:#f4dca6;font-size:1.2rem;letter-spacing:.12em;text-transform:uppercase}#challenge span{display:block;margin-top:.35rem}#challenge .score{font-size:1.3rem}#challenge .result{color:#ffe2a0}body.menued #challenge,body.titled #challenge,body.booked #challenge{display:none}@media(max-width:600px){#challenge{top:12vh;right:2vw;width:54vw;max-width:none;padding:.5rem .7rem;font-size:.8rem}}';
  document.head.append(style);
  const gold = new THREE.MeshBasicMaterial({ color: '#ffe1a0', transparent: true, opacity: 0.75, depthWrite: false });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.035, 6, 48).rotateX(Math.PI / 2), gold);
  const mark = new THREE.Mesh(new THREE.OctahedronGeometry(0.17), gold);
  scene.add(ring, mark);
  const score = el.querySelector('.score'), result = el.querySelector('.result');
  const TARGET = 6, LIMIT = 60;
  let hits = 0, left = LIMIT, started = false, done = false;
  const oldHit = drill.hit.bind(drill);
  drill.hit = (n = 1) => {
    const wasDown = drill.down;
    oldHit(n);
    if (!started || done || wasDown) return;
    hits++;
    if (hits >= TARGET) finish(true);
    draw();
  };
  function draw() { score.textContent = `${hits}/${TARGET} hits · ${Math.ceil(left)} s`; }
  function finish(won) {
    if (done) return;
    done = true;
    result.textContent = won ? 'Trial complete! Press R to try again.' : 'Time is up. Press R to retry.';
    track?.('challenge_ended', { won, hits, seconds: Math.round(LIMIT - left) });
  }
  function reset() {
    hits = 0; left = LIMIT; started = false; done = false;
    result.textContent = 'Aim at the mage. Cast Vermilion with the left button.';
    if (spellIndex >= 0) spells.select(spellIndex);
    draw();
  }
  reset();
  return {
    reset,
    update(dt, active) {
      const p = target.body.position;
      ring.position.set(p.x, world.ground(p.x, p.z) + 0.08, p.z);
      mark.position.set(p.x, p.y + 2.35 + Math.sin(performance.now() * 0.003) * 0.1, p.z);
      mark.rotation.y += dt;
      if (!active || done) return;
      if (!started) { started = true; track?.('challenge_started', {}); }
      left = Math.max(0, left - dt);
      if (left <= 0) finish(false);
      draw();
    },
    get state() { return { hits, left, started, done }; },
  };
}
