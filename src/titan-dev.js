// The Titan's bench: what Ashen Vigil's dev mode had, for him. Any of his attacks done again at once; him put to
// rest (he stands and does nothing, so one thing can be looked at) or let fight; everything of his slowed to be
// looked at; the eye taken off to one side, to his front, or far back, while you stay where you are; both lives
// filled; and a practice setting in which nothing takes from your life.
//
// On a pad: the d-pad's left, right and up do the swipe, the crack and the throw again, left held the run, up held the
// clap and right held the supernova (left, right or up struck twice quickly: the combo that blow opens); down slows him or lets him go, and held rests him or lets him fight. On the keys: Z the swipe,
// X the crack, T the throw, Y the clap, J the supernova, L the run, C rest, B slow, N the next view, G fill.
// (The walk's own sliders, which are settled, are behind "Walk": they have the keys they had, and no pad.)
const STORE = 'small-magic.titan-dev';
const SLOW = [1, 0.5, 0.25], VIEWS = ['Yours', 'Side', 'Front', 'Far'];

export function createTitanDev({ titan, fight, hud, walker, camera, trial, pads = true, THREE }) {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORE) ?? '{}') ?? {}; } catch { saved = {}; }
  let slow = 0, view = 0, practice = Boolean(saved.practice), walkOpen = false;
  const keep = () => { try { localStorage.setItem(STORE, JSON.stringify({ practice })); } catch { /* not kept, then */ } };

  const style = document.createElement('style');
  style.textContent = `
    #tdev { position: fixed; right: 2.2vh; top: 15vh; z-index: 56; width: 30vh; display: flex; flex-direction: column; gap: .9vh; padding: 1.4vh 1.6vh; border-radius: 1.4vh;
      background: rgba(17,12,34,.8); box-shadow: inset 0 0 0 1px rgba(241,217,164,.35); color: #f1d9a4; font-size: 1.6vh; letter-spacing: .03em; user-select: none; }
    body.shot #tdev { display: none; }
    #tdev .row { display: flex; gap: .6vh; flex-wrap: wrap; align-items: center; }
    #tdev .row > span { width: 7vh; opacity: .7; font-size: 1.35vh; text-transform: uppercase; letter-spacing: .12em; }
    #tdev button { font: inherit; color: inherit; background: none; border: 0; border-radius: .7vh; padding: .45vh .95vh; cursor: pointer; box-shadow: inset 0 0 0 1px rgba(241,217,164,.3); opacity: .8; }
    #tdev button.on { background: rgba(241,217,164,.9); color: #1a1230; opacity: 1; }
    #tdev button:active { background: rgba(241,217,164,.5); }
    #tdev .keys { font-size: 1.25vh; opacity: .6; line-height: 1.5; }
    #twalk { top: auto; bottom: 16vh; }
    #twalk.shut { display: none; }`;
  document.head.appendChild(style);
  const box = document.createElement('div'); box.id = 'tdev';
  box.innerHTML = `
    <div class="row"><span>Again</span><button data-do="swipe">Swipe</button><button data-do="crack">Crack</button><button data-do="throw">Throw</button><button data-do="clap">Clap</button><button data-do="nova">Nova</button><button data-do="run">Run</button></div>
    <div class="row"><span>Combo</span><button data-do="combo1">Swipes</button><button data-do="combo3">Crack, clap</button><button data-do="combo2">Clap, throw</button></div>
    <div class="row"><span>Boss</span><button data-do="fight">Fights</button><button data-do="rest">Rests</button></div>
    <div class="row"><span>Speed</span>${SLOW.map((v, i) => `<button data-slow="${i}">${v}×</button>`).join('')}</div>
    <div class="row"><span>View</span>${VIEWS.map((v, i) => `<button data-view="${i}">${v}</button>`).join('')}</div>
    <div class="row"><span>Life</span><button data-do="fill">Fill</button><button data-do="practice">Practice</button></div>
    <div class="row"><span>More</span><button data-do="walk">Walk</button></div>
    <div class="keys">Z swipe &middot; X crack &middot; T throw &middot; Y clap &middot; J nova &middot; L run &middot; C rest &middot; B slow &middot; N view &middot; G fill<br>Shift with Z, X, Y: that blow&#39;s combo<br>D-pad: left swipe (held: run), right crack (held: nova), up throw (held: clap), down slow (held: rest)<br>D-pad twice: left, right, up for the combos</div>`;
  document.body.appendChild(box);
  for (const ev of ['mousedown', 'mouseup', 'click', 'wheel']) box.addEventListener(ev, (e) => e.stopPropagation());
  trial.box.classList.add('shut');
  const draw = () => {
    for (const b of box.querySelectorAll('button')) {
      const d = b.dataset;
      b.classList.toggle('on', (d.do === 'fight' && fight.active) || (d.do === 'rest' && !fight.active) || (d.slow !== undefined && Number(d.slow) === slow) || (d.view !== undefined && Number(d.view) === view) || (d.do === 'practice' && practice) || (d.do === 'walk' && walkOpen));
    }
  };
  const act = (what) => {
    if (what === 'swipe' || what === 'crack' || what === 'throw' || what === 'clap' || what === 'nova' || what === 'run' || what === 'combo1' || what === 'combo2' || what === 'combo3') fight.again(what);
    else if (what === 'fight') fight.active = true; else if (what === 'rest') fight.active = false; else if (what === 'toggle') fight.active = !fight.active;
    else if (what === 'fill') hud.reset();
    else if (what === 'practice') { practice = !practice; hud.practice = practice; keep(); }
    else if (what === 'walk') { walkOpen = !walkOpen; trial.box.classList.toggle('shut', !walkOpen); }
    else if (what === 'slow') slow = (slow + 1) % SLOW.length;
    else if (what === 'view') view = (view + 1) % VIEWS.length;
    draw();
  };
  box.addEventListener('click', (e) => { const d = e.target.closest('button')?.dataset; if (!d) return; if (d.do) act(d.do); else if (d.slow !== undefined) { slow = Number(d.slow); draw(); } else if (d.view !== undefined) { view = Number(d.view); draw(); } });
  addEventListener('keydown', (e) => {
    if (e.repeat) return;
    const k = { KeyZ: 'swipe', KeyX: 'crack', KeyT: 'throw', KeyY: 'clap', KeyJ: 'nova', KeyL: 'run', KeyC: 'toggle', KeyB: 'slow', KeyN: 'view', KeyG: 'fill' }[e.code];
    if (k) act(e.shiftKey ? ({ swipe: 'combo1', crack: 'combo3', clap: 'combo2' }[k] ?? k) : k);
  });
  hud.practice = practice;
  draw();

  // ---- the eye taken off to look at him (main.js blends to it as it does to a spell's far view) ----
  const eye = { k: 0, eye: new THREE.Vector3(), target: new THREE.Vector3() };
  const TWICE = 0.3, due = { left: -1, right: -1, up: -1 };
  const tap = (way, single, combo) => { if (due[way] >= 0) { due[way] = -1; act(combo); } else due[way] = 0; due[`${way}Do`] = single; };
  const was = [false, false, false, false]; let downFor = 0, downDone = false, upFor = 0, upDone = false, rightFor = 0, rightDone = false, leftFor = 0, leftDone = false;
  return {
    box, view: eye,
    /** How fast everything of his goes now (1, a half, a quarter). */
    get rate() { return SLOW[slow]; },
    do: act, get state() { return { slow: SLOW[slow], view: VIEWS[view], practice, active: fight.active }; },
    update(dt) {
      const p = pads ? [...(navigator.getGamepads?.() ?? [])].find(Boolean) : null, on = [12, 13, 14, 15].map((i) => Boolean(p?.buttons[i]?.pressed));
      // (left: let go soon, the swipe; held, the run)
      if (on[2]) { leftFor += dt; if (leftFor >= 0.45 && !leftDone) { leftDone = true; act('run'); } } else { if (was[2] && !leftDone) tap('left', 'swipe', 'combo1'); leftFor = 0; leftDone = false; }
      // (right: let go soon, the crack; held, the supernova)
      if (on[3]) { rightFor += dt; if (rightFor >= 0.45 && !rightDone) { rightDone = true; act('nova'); } } else { if (was[3] && !rightDone) tap('right', 'crack', 'combo3'); rightFor = 0; rightDone = false; }
      // (up: let go soon, the throw; held, the clap)
      if (on[0]) { upFor += dt; if (upFor >= 0.45 && !upDone) { upDone = true; act('clap'); } } else { if (was[0] && !upDone) tap('up', 'throw', 'combo2'); upFor = 0; upDone = false; }
      for (const way of ['left', 'right', 'up']) if (due[way] >= 0) { due[way] += dt; if (due[way] >= TWICE) { due[way] = -1; act(due[`${way}Do`]); } }
      // (down: let go soon, he is slowed; held, he rests or fights)
      if (on[1]) { downFor += dt; if (downFor >= 0.45 && !downDone) { downDone = true; act('toggle'); } } else { if (was[1] && !downDone) act('slow'); downFor = 0; downDone = false; }
      for (let i = 0; i < 4; i++) was[i] = on[i];
      // (the views: from his side, from in front of him, from far back behind you; all look at the middle of him)
      const want = view === 0 ? 0 : 1; eye.k += (want - eye.k) * Math.min(1, dt * 5); if (eye.k < 0.004 && !want) eye.k = 0;
      if (view > 0) {
        const t = titan, h = t.tall, c = Math.cos(t.at.yaw), s = Math.sin(t.at.yaw), f = walker.feet, y = t.body.position.y;
        eye.target.set(t.at.x + s * h * 0.25, y + h * 0.5, t.at.z + c * h * 0.25);
        if (view === 1) eye.eye.set(t.at.x + c * h * 2.1 + s * h * 0.3, y + h * 0.45, t.at.z - s * h * 2.1 + c * h * 0.3);
        else if (view === 2) eye.eye.set(t.at.x + s * h * 2.3 + c * h * 0.5, y + h * 0.4, t.at.z + c * h * 2.3 - s * h * 0.5);
        else { const dx = f.x - t.at.x, dz = f.z - t.at.z, d = Math.hypot(dx, dz) || 1; eye.eye.set(f.x + (dx / d) * h * 1.4, y + h * 0.9, f.z + (dz / d) * h * 1.4); eye.target.set((f.x + t.at.x) / 2, y + h * 0.3, (f.z + t.at.z) / 2); }
      }
    },
  };
}
