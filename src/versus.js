// Versus: a fight in the sandbox's own meadow, with its own spells, against a rival who has the same ones.
// A trial of one rule (only where the address says ?versus): nothing is instant, and what is gathered can be broken.
//
//   - Every spell is gathered before it is let go, the quickest for half a second, and what it throws flies: it can
//     be seen coming, stepped out of, or stopped.
//   - Small and big are the same spell: held a little, a small one; held long, a great one.
//   - Whoever is struck while gathering loses what they had gathered. So the small one, which is ready first, breaks
//     the great one; a ward stops the small one; and the great one goes through a ward.
//
// Both have a hundred. At none, one is down, and after a breath both stand again where they began, whole, and the
// count goes up. The rival is the game's own (`mind` below): he is given nothing a player has not got. He sees what
// they do a moment late, as a person would; he gathers for as long as they must; his aim is off by a little.
import * as THREE from 'three';
import { Walker } from './player.js';
import { createWard } from './ward.js';
import { createEarth } from './earth.js';
import { createDuelHud } from './duel-hud.js';
import { createDashMeter } from './dash-meter.js';
import { createConstellation } from './constellation.js';
import { createVermilion } from './vermilion.js';
import { createSmite } from './smite.js';
import { createGaze } from './gaze.js';
import { RULES } from './duel.js';
import { ARENA } from './structures.js';

export const FIGHT = {
  // a match is won by the first to win `rounds` rounds (best of three); each round begins `ready` seconds after both stand
  hp: 100, back: 3.2, rounds: 2, ready: 1.6,
  // fire: held `least` before there is anything to throw, then `full` more to be as big as it gets; what it takes at
  // the middle of its burst, small to big, and how wide that is; at the edge, `edge` of it; of whoever threw it, `self`
  fire: { least: 0.5, full: 1.1, damage: [14, 36], wide: [1.8, 4.2], edge: 0.3, self: 0.5, throw: [5, 11] },
  // struck while gathering: what was gathered is lost, and nothing can be begun for `broken`; a blow under `shrug` breaks nothing
  broken: 0.6, shrug: 2,
  // the dash is the duel's (RULES.dash: as far, as fast, upward with a jump held), with no wait after it, and a glide
  // as it ends (pmar's): `glide` seconds, sinking slowly, carried on along the way it went. The rival's use of the air:
  // how many dashes in a row before he comes down, how long he then keeps to the ground, how often he goes up (a second)
  dash: { glide: 1.4, chain: 3, ground: [1.5, 4], goes: 0.3 },
  body: { r: 0.5, low: 0.15, high: 1.85 },
  // a ward: fire under `through` big bursts on it and takes a patch of it (`patch` m across); fire that big or more
  // leaves a hole in it and flies on; how long the rival waits before he draws another
  ward: { through: 0.5, patch: 0.8, every: 4 },
  // the Cleave: drawn for `least` at the least, its instant `pace` times as fast as the staff's own; what it takes;
  // how thick its sheet is to a body (m either side); how hard it throws; the wait after one; how far to either side
  // of them the rival draws his (m)
  // Constellation: what each shot takes, and the great one; how near a shot must pass, and the beam; how long the rival
  // draws his, and how long before another
  constellation: { shot: 2, great: 30, near: 0.9, wide: 2.2, draws: [0.8, 1.5], every: 2.2 },
  // the Explosion: how wide it reaches (m), what it takes at its middle and at its edge, of whoever cast it `self`
  // of that, how hard it throws. Zenith: what it takes at its middle by how great it was (so much, and so much more
  // for each metre of its might, no more than `most`), how much of its reach it harms over, and at its edge so much
  // (let go after `least` seconds it goes off part gathered: from `small` of its reach and of what it takes, up to all)
  blast: { wide: 11, damage: [60, 22], self: 0.5, throw: 13, least: 0.6, small: [0.4, 0.25], takes: 2.8 },
  sun: { base: 16, each: 6.5, most: 75, over: 0.75, edge: 0.3, self: 0.5, throw: 12 },
  // (the Cleave was the whole fight: it reached across the arena, took a third, and was ready again in under a second.
  // Now it reaches `reach` m, takes less, and waits longer: spells.js's wait, and the rival's `every`)
  // A Cleave is a sheet through the whole arena. Its line and angle still decide the hit; distance does not.
  cleave: { least: 0.5, pace: 2.5, damage: 28, thick: 0.22, throw: 7, every: 1.6, span: 4.5, reach: 1e6 },
  // the flying slash (pmar's numbers): what it takes from the rival and from them, how near its edge must pass each,
  // how hard it throws each; how long the rival's crystal burns before he throws one, and how long before another
  slash: { damage: [16, 14], near: [1.4, 1.2], throw: [11, 8], tell: 0.35, every: 6.5 },
  // Earth (pmar's numbers): what each pillar that strikes takes; how many circles the rival writes, over how long,
  // and how long before he writes again
  earth: { damage: 8, circles: 4, writes: 0.75, every: 6 },
  // Vermilion (the boss's, 4 a shot there): eleven small homing shots, so each takes little, and the eleventh more; how
  // near a shot must pass. A ward stops each.
  vermilion: { shot: 2, last: 6, near: 0.85 },
  // Zeus's Spear: thrown into the other wizard it sticks in him (aimed at him, within `grow` m of his edge), and what it
  // takes as it goes in and what the sky brings down it are his, by how far it was gathered; missed, the sky strikes the
  // ground where it stands, over `wide` m by how far it was gathered, so much at its middle, less to its edge, and of
  // whoever threw it `self`. (Against the boss it cannot miss; here the throw must be true, and is paid for.)
  spear: { grow: 0.35, into: [5, 12], strike: [16, 36], wide: [2.5, 6], ground: [8, 24], edge: 0.4, self: 0.5 },
  // the Gaze: what its opening blow takes, and each beat after it, from whoever stands under it; how much slower they
  // go there at its full weight; how long it can be held (the boss's: 10, 20 a beat, held nine seconds)
  gaze: { wake: 5, pulse: 7, slows: 0.3, last: 4 },
};

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const R = Math.random, rnd = (a = 1) => (R() - 0.5) * 2 * a, between = (a, b) => a + (b - a) * R();

/** How near the stretch from a to b comes to the upright stretch of a body standing at feet. */
function nearBody(a, b, feet, B) {
  let best = 1e9;
  for (let k = 0; k <= 6; k++) {
    const t = k / 6, x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t, z = a.z + (b.z - a.z) * t;
    const dy = y < feet.y + B.low ? feet.y + B.low - y : y > feet.y + B.high ? y - feet.y - B.high : 0;
    best = Math.min(best, Math.hypot(x - feet.x, z - feet.z, dy));
  }
  return best;
}

export function createVersus({ air = null, fire = null, vermilion = null, smite = null, gaze = null, world, fx, scene, camera, walker, spells, ruin, other, ward = null, cleave = null, foeCleave = null, constellation = null, blast = null, zenith = null, heard, parent = document.body, skill = 1, mode = 'fight', pads = true, slashes = null, earth = null, restore = null, dashes = null, dash = null }) {
  const F = FIGHT;
  // (each has a ward of their own to draw: theirs is spells.js's to hold, his is his mind's)
  const foeWard = ward ? createWard({ scene, camera, fx, heard, tint: [1, 0.5, 0.95], brushDot: false }) : null;
  const wardOf = (who) => (who === 'you' ? ward : foeWard);
  const foeConstellation = constellation ? createConstellation({ scene, camera, world, ruin, fx, heard, tint: [1, 0.55, 0.9], brushDot: false }) : null;
  // ---- the two ----
  const start = { x: world.start.x, z: world.start.z, yaw: world.start.yaw };
  // (thirty metres on would stand him in the stream)
  const apart = ARENA ? 26 : 22, home = { x: start.x + Math.sin(start.yaw) * apart, z: start.z + Math.cos(start.yaw) * apart };
  const you = { who: 'you', hp: F.hp, dead: false, feet: walker.feet, knock: V(), struck: 0 };
  const foe = { who: 'foe', hp: F.hp, dead: false, w: new Walker(world), knock: V(), struck: 0, hold: -1, kick: 0, cool: 1.5, stun: 0, dashT: 0, dashWait: 0, dashDir: V(), dashUp: 0, dashFar: 0, glide: 0, chain: 0, air: 2, draws: null, wardWait: 0 };
  // (both move as wizards in a duel do: a jump as high as it is held, and one more in the air)
  walker.kit = RULES.move; foe.w.kit = RULES.move;
  foe.feet = foe.w.feet; foe.w.place(home.x, home.z, start.yaw + Math.PI);
  foe.dashes = dashes?.most ?? 0; foe.dashRest = 0;
  // (`mode`: fight; train, where they lose nothing; dummy, where he stands and is counted)
  const MODES = ['fight', 'train', 'dummy'], NAMES = { fight: '', train: 'Training', dummy: 'Dummy' };
  // (the first round is made ready as the page opens, as every round after it is: `again`)
  const game = { phase: mode === 'fight' || !MODES.includes(mode) ? 'ready' : 'fight', round: 1, mode: MODES.includes(mode) ? mode : 'fight', t: 0, won: { you: 0, foe: 0 }, heard: [], shake: 0, hurt: 0, dealt: 0, last: 0, since: 9 };
  let clock = 0;
  // (another player in the rival's place, while there is one: versus-net.js; all of it is further down)
  let net = null;
  const their = { s: null, at: 0, lock: false, zb: false, blast: false, sun: false, smite: false, gaze: false }, cuts = [];
  const was = { constellation: 'idle', blast: 'idle', sun: 'idle', smite: 'idle', gaze: 'idle' }, mineAt = { blast: 0, sun: 0 };
  const say = (what) => { game.heard.push(`${clock.toFixed(2)} ${what}`); if (game.heard.length > 80) game.heard.shift(); };

  // ---- what is seen of it: two bars and the count ----
  const css = document.createElement('style');
  css.textContent = `
    #versus { position: fixed; inset: 0; pointer-events: none; z-index: 20; font: 600 12px/1 Georgia, serif; letter-spacing: .14em; color: #f4ecd8; text-transform: uppercase; }
    body.shot #versus { display: none; }
    #versus .bar { position: absolute; left: 50%; transform: translateX(-50%); width: min(340px, 60vw); }
    #versus .you { bottom: 64px; } #versus .foe { top: 24px; }
    #versus .name { display: flex; justify-content: space-between; margin-bottom: 6px; text-shadow: 0 1px 3px #000a; }
    #versus .well { position: relative; height: 12px; border-radius: 7px; background: #0008; box-shadow: 0 0 0 1px #f4ecd855, 0 2px 8px #0007; overflow: hidden; }
    #versus .lost, #versus .left { position: absolute; left: 0; top: 0; bottom: 0; border-radius: 7px; }
    #versus .lost { background: #fff5; transition: width .6s .25s ease-out; }
    #versus .you .left { background: linear-gradient(#7fe0ff, #2f8fd1); transition: width .12s; }
    #versus .foe .left { background: linear-gradient(#ff7a6a, #b8241c); transition: width .12s; }
    #versus .hurt { position: absolute; inset: 0; box-shadow: inset 0 0 120px 30px #c0101a; opacity: 0; }
    #versus .call { position: absolute; left: 0; right: 0; top: 38%; text-align: center; font-size: 26px; letter-spacing: .3em; text-shadow: 0 2px 8px #000; opacity: 0; transition: opacity .4s; }
    #versus .mode { position: absolute; left: 0; right: 0; top: 64px; text-align: center; font-size: 11px; text-shadow: 0 1px 3px #000c; }
    #versus .mode b { color: #ffd27a; font-weight: 600; }
    #versus .broke { position: absolute; left: 0; right: 0; top: 60%; text-align: center; font-size: 13px; text-shadow: 0 1px 4px #000; opacity: 0; transition: opacity .25s; }
  `;
  document.head.appendChild(css);
  const el = document.createElement('div'); el.id = 'versus';
  el.innerHTML = `<div class="hurt"></div>
    <div class="bar foe"><div class="name"><span>Rival</span><span class="n"></span></div><div class="well"><div class="lost"></div><div class="left"></div></div></div>
    <div class="bar you"><div class="name"><span>You</span><span class="n"></span></div><div class="well"><div class="lost"></div><div class="left"></div></div></div>
    <div class="mode"></div><div class="call"></div><div class="broke">Broken</div>`;
  parent.appendChild(el);
  // (the duel's UI shows the lives, the count and the words now: of this, only the line that says the mode is kept, under the round's seal)
  css.textContent += '#versus .bar, #versus .call, #versus .broke, #versus .hurt { display: none; } #versus .mode { top: calc(clamp(0.8px, 0.115vh, 1.6px) * 122); }';
  const $ = (q) => el.querySelector(q), saidEl = $('.call'), hurtEl = $('.hurt'), brokeEl = $('.broke');
  let brokeT = 0;
  const modeEl = $('.mode');
  function label() { if (net) { modeEl.innerHTML = ''; return; } const m = game.mode; modeEl.innerHTML = `${m === 'fight' ? '' : `<b>${NAMES[m]}</b> &nbsp; `}${m === 'dummy' && game.dealt ? `last ${game.last.toFixed(0)} &nbsp; total ${game.dealt.toFixed(0)} &nbsp; ` : ''}T: mode`; }
  function bars() {
    for (const w of [you, foe]) {
      const pc = `${Math.max(0, (w.hp / F.hp) * 100)}%`;
      $(`.${w.who} .left`).style.width = pc; $(`.${w.who} .lost`).style.width = pc; $(`.${w.who} .n`).textContent = String(game.won[w.who]);
    }
  }
  bars(); label();

  // ---- what is seen of it now: the live duel's UI (duel-hud.js), with this fight's spells in its sockets ----
  // Each spell as it is carried, and after it what its other button does; what calls it (the number it is carried
  // on, or the other button: the right one, a pad's left trigger).
  const OTHER = { key: 'R', pad: 'l2' };
  const BAR = [
    { k: 'cleave', art: '9', c: '#fff1c9', key: '1', alt: slashes ? OTHER : null }, { k: 'ward', art: 'ward', c: '#7fd8ff', key: '2', alt: OTHER },
    { k: 'constellation', art: 'constellation', c: '#c9a8ff', key: '3', alt: OTHER }, { k: 'explosion', art: '5', c: '#ff6a2a', key: '4' },
    { k: 'zenith', art: '11', c: '#ffb42a', key: '5' }, { k: 'earth', art: '10', c: '#d9933f', key: '6' },
    { k: 'vermilion', art: 'vermilion', c: '#ff3b2f', key: '7' }, { k: 'smite', art: 'smite', c: '#3a9cff', key: '8' }, { k: 'gaze', art: 'gaze', c: '#ff3d3d', key: '9' },
  ].filter((b) => ({ ward: ward, constellation: constellation, explosion: blast, zenith: zenith, earth: earth, cleave: cleave, vermilion, smite, gaze }[b.k]));
  const INKS = { cleave: 'cleave', slash: 'cleave', constellation: 'constellation', 'great constellation': 'constellation', earth: 'earth', fire: 'fire', blast: 'blast', explosion: 'blast', sun: 'sun', zenith: 'sun', vermilion: 'red', spear: 'spear', gaze: 'red' };
  /** How a spell stands: how long before it can be cast (its own wait, or the wait a great spell leaves on all of
   *  them; the Explosion and the sun are shut while the rival's is out), whether it is being cast, how far gathered. */
  const stateOf = (k) => {
    const cdw = spells.waits, all = spells.cooldown ?? 0, sel = spells.cast?.key === k;
    if (k === 'cleave') return { left: Math.max(all, cdw.cleave), sel, on: sel && cleave.phase !== 'idle', g: cleave.charge ?? 0, alt: { left: cdw.slash } };
    if (k === 'ward') return { left: Math.max(all, cdw.ward), sel, on: sel && ward.phase === 'draw', g: ward.charge ?? 0, alt: { left: cdw.orb } };
    if (k === 'constellation') return { left: Math.max(all, cdw.constellation), sel, on: sel && constellation.phase === 'draw', g: Math.min(1, (constellation.written ?? 0) / 24), alt: { left: Math.max(all, cdw.great) } };
    if (k === 'explosion') return { left: own.blast === 'foe' ? Math.max(all, cdw.explosion, 1) : Math.max(all, cdw.explosion), sel, on: own.blast === 'you', g: blast.charge ?? 0 };
    if (k === 'zenith') return { left: own.sun === 'foe' ? Math.max(all, cdw.zenith, 1) : Math.max(all, cdw.zenith), sel, on: own.sun === 'you' && sel, g: zenith.heat ?? 0 };
    if (k === 'earth') return { left: Math.max(all, cdw.earth), sel, on: Boolean(earth?.drawing), g: earth?.charge ?? 0 };
    if (k === 'vermilion') return { left: Math.max(all, vermilion.wait), sel, on: false, g: 1 - vermilion.left / vermilion.clip };
    if (k === 'smite') return { left: Math.max(all, cdw.smite ?? 0), sel, on: sel && smite.phase === 'charge', g: smite.heat ?? 0 };
    if (k === 'gaze') return { left: Math.max(all, cdw.gaze ?? 0), sel, on: sel && gaze.phase === 'open', g: gaze.strength ?? 0 };
    return { left: 0, sel };
  };
  const hud = createDuelHud({ rules: { health: F.hp, spark: { on: false }, rounds: F.rounds }, camera, spells: BAR, state: stateOf });
  // (your bar of dashes under your life, as against the boss: `dashes` is main.js's DASHES, `dash()` how yours stand)
  const pips = dashes && dash ? createDashMeter({ dashes: dashes.most, dash }) : null;
  if (pips) { hud.el.appendChild(pips.el); hud.el.classList.add('dashed'); }
  const hudAt = V();

  // ---- where he is: a mark over him, seen through anything, the plainer the further off he is ----
  const mark = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 0.5, 0.42), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false }));
  mark.frustumCulled = false; mark.renderOrder = 41; scene.add(mark);
  function showMark() {
    const far = camera.position.distanceTo(foe.feet), k = clamp((far - 14) / 22, 0, 1);
    mark.visible = k > 0.01 && !foe.dead && game.mode !== 'dummy';
    if (!mark.visible) return;
    mark.position.set(foe.feet.x, foe.feet.y + 2.7 + far * 0.012, foe.feet.z); mark.quaternion.copy(camera.quaternion); mark.rotateZ(Math.PI / 4);
    mark.scale.setScalar(clamp(far * 0.011, 0.16, 1.1)); mark.material.opacity = 0.85 * k;
  }

  // ---- blows ----
  const chest = (w, out) => out.set(w.feet.x, w.feet.y + 1.15, w.feet.z);
  const gathering = (w) => (w === you ? Boolean(spells.gathering) : foe.hold >= 0);
  function sparks(p, colour, n, speed) { for (let i = 0; i < n; i++) fx.spawn({ kind: 1, x: p.x, y: p.y, z: p.z, vx: rnd(speed), vy: rnd(speed) + speed * 0.3, vz: rnd(speed), life: 0.3 + 0.4 * R(), size: [0.05, 0.014], colour, grav: -7, drag: 1.5 }); }
  /** Something takes `n` from w, and throws them `push` (m/s) if it has any. What they were gathering is lost. */
  function hurt(w, n, by, kind, push = null) {
    if (w.dead || game.phase !== 'fight' || n <= 0) return;
    // (another player's wizard: what a spell does to him his own page judges, and says: `toldHurt`)
    if (net && w === foe) return;
    let broke = false;
    // (in training they lose nothing; the dummy is counted, and never goes down)
    if (w === you && game.mode !== 'fight') w.hp = F.hp;
    else if (w === foe && game.mode === 'dummy') { w.hp = Math.max(1, w.hp - n); game.dealt += n; game.last = n; game.since = 0; label(); }
    else w.hp = Math.max(0, w.hp - n);
    w.struck = 1;
    say(`${w.who} -${n.toFixed(0)} ${kind}`);
    hud.harm({ who: w.who, amount: n, kind: INKS[kind] ?? 'fire', at: chest(w, hudAt), mine: by === 'you', slain: w.hp <= 0 && !(w === foe && game.mode === 'dummy') && !(w === you && game.mode !== 'fight') });
    if (push) { w.knock.set(push.x, 0, push.z); const up = Math.max(0, push.y); if (w === you) { if (up > 0) { walker.vel.y = Math.max(walker.vel.y, up); walker.grounded = false; } } else if (up > 0) { foe.w.vel.y = Math.max(foe.w.vel.y, up); foe.w.grounded = false; } }
    if (w === you) { game.hurt = 1; game.shake = Math.max(game.shake, 0.25 + n * 0.012); }
    if (n >= F.shrug && gathering(w)) {
      say(`${w.who} broken`); broke = true;
      { const bp = chest(w, V()); bp.y += 0.5; hud.word('Broken', bp); }
      const p = chest(w, V()); p.y += 0.6; sparks(p, [1, 0.9, 0.6], 26, 5);
      if (w === you) { spells.broken(F.broken); brokeT = 0.9; } else { foeConstellation?.drop(); foeLose(); foe.hold = -1; foe.plan = null; foe.cool = Math.max(foe.cool, F.broken); foe.stun = 0.35; }
    }
    if (w === foe && foe.draws) foeSet();
    if (w.hp <= 0) {
      w.dead = true; game.phase = 'down'; game.t = 0; game.won[w === you ? 'foe' : 'you']++;
      if (net) net.overAt = net.overAt > net.fightAt ? Math.min(net.overAt, net.now()) : net.now();
      say(`${w.who} down`);
      saidEl.textContent = w === you ? 'Down' : 'Rival down'; saidEl.style.opacity = 1;
      if (w === you) spells.broken(F.back); else { foe.hold = -1; foe.plan = null; }
    }
    bars();
    if (net && w === you) net.send({ k: 'h', n: Math.round(n * 10) / 10, kind, hp: you.hp, dead: you.dead ? 1 : 0, br: broke ? 1 : 0, by: by === 'foe' ? 1 : 0, at: net.overAt });
  }
  /** Both stand again where they began, whole. */
  let restoring = false;
  function again() {
    // (two players: the meadow whole again on both pages, so that what differs between them never builds up; `restore` comes back here)
    if (net && restore && !restoring) { restoring = true; try { restore(); } finally { restoring = false; } return; }
    you.hp = foe.hp = F.hp; you.dead = foe.dead = false; game.phase = 'fight'; game.t = 0; game.round = game.won.you + game.won.foe + 1;
    if (net?.side === 1) { walker.place(home.x, home.z, start.yaw + Math.PI); foe.w.place(start.x, start.z, start.yaw); }
    else { walker.place(start.x, start.z, start.yaw); foe.w.place(home.x, home.z, start.yaw + Math.PI); }
    if (net) {
      // (it begins a moment after both are stood: until then nothing can be cast, and nothing harms)
      if (net.overAt > 0) net.fightAt = net.overAt + F.back * 1000 + 1600;
      net.overAt = 0; game.phase = 'ready'; game.round = game.won.you + game.won.foe + 1;
      spells.broken(Math.max(0.1, (net.fightAt - net.now()) / 1000));
      Object.assign(their, { s: null, zb: false, blast: false, sun: false }); cuts.length = 0; heldB.length = heldS.length = 0; was.constellation = was.blast = was.sun = 'idle';
    }
    you.knock.set(0, 0, 0); foe.knock.set(0, 0, 0);
    Object.assign(foe, { hold: -1, kick: 0, cool: 1.5, stun: 0, dashT: 0, dashWait: 0, dashUp: 0, glide: 0, chain: 0, air: 2, plan: null, draws: null, wardWait: 0 }); foe.w.hang = false;
    cleave?.clear(); foeCleave?.clear(); constellation?.clear(); foeConstellation?.clear(); spells.rested();
    if (own.blast === 'foe') blast.cancel(); if (own.sun === 'foe') zenith.clear(); own.blast = own.sun = null;
    ward?.clear(); foeWard?.clear(); slashes?.clear(); foe.slashWait = 0; earth?.clear(); foeEarth?.clear(); foe.earthWait = 0;
    vermilion?.clear(); foeVermilion?.clear(); smite?.clear(); foeSmite?.clear(); gaze?.clear(); foeGaze?.clear(); foeBody.pinned = null; their.smite = their.gaze = false; was.smite = was.gaze = 'idle';
    mind.forget(); saidEl.style.opacity = 0; game.dealt = 0; game.last = 0; bars(); label();
    if (dashes) { foe.dashes = dashes.most; foe.dashRest = 0; } api.onStand?.();
    // (against the game's own rival a round is made ready too, but not in training or with the dummy)
    if (!net && game.mode === 'fight') { game.phase = 'ready'; spells.broken(F.ready); }
  }
  /** To the next way of being here (or to one asked for): and both begin again. */
  function turn(to = null) { if (net) return; game.mode = MODES.includes(to) ? to : MODES[(MODES.indexOf(game.mode) + 1) % MODES.length]; game.won.you = game.won.foe = 0; say(`mode ${game.mode}`); again(); }
  // ---- the match: best of three, then (against another player) another only if both ask for it ----
  // (`want`: who has asked for a rematch; `called`: the announcer's last line, so each is said once)
  const want = { me: false, them: false, sent: false };
  let called = '';
  /** Whether the match is decided: someone has won its rounds (both down at the last makes it go on). */
  const decided = () => game.mode === 'fight' && Math.max(game.won.you, game.won.foe) >= F.rounds && game.won.you !== game.won.foe;
  function done() { game.phase = 'done'; game.t = 0; Object.assign(want, { me: false, them: false, sent: false }); say(`match ${game.won.you}-${game.won.foe}`); api.onWant?.(); }
  /** Another match against the same player, beginning at `at` by the room's clock: both pages are told the same moment. */
  function rematch(at) {
    if (!net) return;
    game.won.you = game.won.foe = 0; net.overAt = 0; net.fightAt = at; dealt = {};
    Object.assign(want, { me: false, them: false, sent: false });
    again(); api.onWant?.();
  }
  addEventListener('keydown', (e) => { if (e.code === 'KeyT' && !e.repeat && document.pointerLockElement) turn(); });
  let padUp = false;

  // ---- fire: what spells.js asks of a fight ----
  const a0 = V(), tmp = V(), tmp2 = V();
  const fight = {
    /** How long fire must be held before there is anything to throw, and how much longer to be as big as it gets. */
    least: F.fire.least, full: F.fire.full,
    /** Whether a bolt, having flown this frame from `from` to where it is, has met someone (not whoever threw it): then it bursts there. */
    stops(b, from) {
      // (the other's ward in its way: a small one bursts on it and takes a patch of it; a great one leaves a hole and flies on)
      const wd = wardOf(b.by === 'you' ? 'foe' : 'you'), cell = wd ? wd.between(from, b.p) : -1;
      if (cell >= 0) {
        if (b.big < F.ward.through) { wd.ball(wd.where(cell, tmp), F.ward.patch); say(`${b.by} fire stopped by a ward`); return true; }
        wd.ball(b.p, 1.2 + 1.4 * b.big); say(`${b.by} fire through a ward`);
      }
      for (const w of [you, foe]) if (w.who !== b.by && !w.dead && nearBody(from, b.p, w.feet, F.body) < F.body.r + 0.15 + 0.2 * b.big) return true;
      return false;
    },
    /** A bolt has burst at p: who it reaches, and what it takes from each. */
    burst(p, big, by) {
      const wide = lerp(F.fire.wide[0], F.fire.wide[1], big), most = lerp(F.fire.damage[0], F.fire.damage[1], big);
      for (const w of [you, foe]) {
        const d = Math.max(0, nearBody(p, p, w.feet, F.body) - F.body.r);
        if (d > wide) continue;
        // (their ward between the burst and them: it takes it)
        if (w.who !== by && big < F.ward.through && wardOf(w.who)?.between(p, chest(w, tmp2), 3) >= 0) { say(`${w.who} warded`); continue; }
        const k = lerp(1, F.fire.edge, d / wide), away = tmp.copy(chest(w, tmp2)).sub(p).setY(0);
        if (away.lengthSq() < 1e-4) away.set(rnd(1), 0, rnd(1));
        away.normalize().multiplyScalar(lerp(F.fire.throw[0], F.fire.throw[1], big) * k); away.y = 2 + 3 * big * k;
        hurt(w, most * k * (w.who === by ? F.fire.self : 1), by, 'fire', away);
      }
    },
  };

  // ---- the Cleave: whom a cut reaches ----
  const cp = V(), cd = V();
  /** Whether a cut (from its eye, in its sheet, between its two ends, so far) passes through whoever stands at feet. */
  function crosses(c, feet) {
    const span = c.e1.angleTo(c.e2);
    for (let k = 0; k <= 8; k++) {
      cp.set(feet.x, feet.y + lerp(F.body.low, F.body.high, k / 8), feet.z).sub(c.eye);
      const off = cp.dot(c.n);
      if (Math.abs(off) > F.cleave.thick + 0.11) continue;
      cd.copy(cp).addScaledVector(c.n, -off).normalize();
      if (cd.angleTo(c.e1) + cd.angleTo(c.e2) < span + 0.1) return true;
    }
    return false;
  }
  function cutBy(c, by) {
    // (a flying slash of the other side's in its way is cut in two)
    slashes?.cutBy({ ...c, by: by === 'you' ? 'me' : 'rival' });
    const w = by === 'you' ? foe : you;
    say(`${by} cleave`);
    if (w.dead || !crosses(c, w.feet)) return;
    const wd = wardOf(w.who), at = chest(w, V());
    // (their ward across it: it takes the cut, and is gone)
    if (wd && wd.between(c.eye, at) >= 0) { wd.ball(at, 9); say(`${w.who} warded a cleave`); hud.word('Warded', at); if (net && w === you) net.send({ k: 'wd', p: r3(at) }); return; }
    const away = tmp.copy(at).sub(c.eye).setY(0).normalize().multiplyScalar(F.cleave.throw); away.y = 3.5;
    hurt(w, F.cleave.damage, by, 'cleave', away);
  }
  if (cleave) cleave.onCut = (c) => { cutBy(c, 'you'); if (net) net.send({ k: 'cut', eye: r3(c.eye), a: r3(c.e1), b: r3(tmp.copy(c.e1).multiplyScalar(Math.cos(c.theta)).addScaledVector(c.e2, Math.sin(c.theta))) }); };
  // ---- Earth: theirs goes after the rival, the rival's after them; a ward in a pillar's way takes its blow ----
  const foeEarth = earth ? createEarth({ scene, world, ruin, fx, camera, heard }) : null;
  if (earth) {
    const after = (w, by) => { const kn = V(); return { get present() { return !w.dead && game.phase === 'fight'; }, get feet() { return w.feet; }, knock(v) { kn.copy(v); }, warded(n) { hurt(w, n === undefined ? F.earth.damage : n, by, 'earth', kn.clone()); } }; };
    earth.rival = after(foe, 'you'); earth.block = (a, b) => (foeWard ? foeWard.between(a, b, 2) >= 0 : false);
    foeEarth.rival = after(you, 'foe'); foeEarth.block = (a, b) => (ward ? ward.between(a, b, 2) >= 0 : false);
  }
  // ---- the flying slashes: theirs strike the rival, the rival's strike them; a ward in the way takes it ----
  if (slashes) {
    const sa = V(), sb = V(), sc = V();
    const segD = (p, a, b) => { sa.copy(b).sub(a); const t = clamp(sb.copy(p).sub(a).dot(sa) / Math.max(1e-6, sa.lengthSq()), 0, 1); return sb.copy(a).addScaledVector(sa, t).distanceTo(p); };
    slashes.hit = (owner, a, b, sl) => {
      const mine = owner === 'me', w = mine ? foe : you, k = mine ? 0 : 1;
      if (w.dead || game.phase !== 'fight') return false;
      const c = chest(w, sc);
      if (segD(c, a, b) >= F.slash.near[k]) return false;
      const wd = wardOf(w.who);
      if (wd && wd.between(V().copy(c).addScaledVector(sl.dir, -7), c, 2) >= 0) { say(`${w.who} warded a slash`); sparks(c, [1, 0.9, 0.6], 14, 4); hud.word('Warded', c); if (net && w === you) net.send({ k: 'wd', p: r3(c) }); return true; }
      const push = V().copy(sl.dir).setY(0).normalize().multiplyScalar(F.slash.throw[k]); push.y = 3;
      hurt(w, F.slash.damage[k], mine ? 'you' : 'foe', 'slash', push);
      return true;
    };
    slashes.clash = (at) => { sparks(at, [1, 0.92, 0.6], 40, 9); game.shake = Math.max(game.shake, 0.3); heard?.('blocked', { p: at }); say('slashes clash'); };
    slashes.cutSeen = (at) => { sparks(at, [1, 0.92, 0.6], 30, 7); heard?.('blocked', { p: at }); say('a slash cut'); };
  }
  if (foeCleave) foeCleave.onCut = (c) => cutBy(c, 'foe');
  // (his line, as he draws it: a stroke of light in the air across them, seen through anything, growing from one end)
  const tellGeo = new THREE.BufferGeometry(); tellGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3)); tellGeo.setIndex([0, 1, 2, 0, 2, 3]);
  const tell = new THREE.Mesh(tellGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 0.55, 0.4), transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, side: THREE.DoubleSide }));
  tell.frustumCulled = false; tell.visible = false; tell.renderOrder = 40; scene.add(tell);
  const tA = V(), tB = V(), tS = V();
  function showTell(p0, p1) {
    tA.copy(p0).add(p1).multiplyScalar(0.5);
    const wide = clamp(tA.distanceTo(camera.position) * 0.006, 0.03, 0.11);
    tS.copy(p1).sub(p0).cross(tB.copy(camera.position).sub(tA)).normalize().multiplyScalar(wide);
    tellGeo.attributes.position.array.set([p0.x - tS.x, p0.y - tS.y, p0.z - tS.z, p0.x + tS.x, p0.y + tS.y, p0.z + tS.z, p1.x + tS.x, p1.y + tS.y, p1.z + tS.z, p1.x - tS.x, p1.y - tS.y, p1.z - tS.z]);
    tellGeo.attributes.position.needsUpdate = true; tell.visible = true;
  }
  // ---- Constellation: whose ward is in a shot's way, whom a shot or the beam reaches, what each goes after ----
  const tgtBeam = V();
  const cellOf = (wd, a, b) => { const i = wd ? wd.between(a, b, 1) : -1; return i >= 0 ? { at: wd.where(i, V()), n: wd.normal(i, V()) } : null; };
  function shot(w, by, a, b, great, sh) {
    // (the beam is long: how near it passes is measured to the whole of it, not at a few places along it)
    if (w.dead || sh?.hit) return;
    if (great) { const c = chest(w, tgtBeam), ab = tmp.copy(b).sub(a), t = clamp(tmp2.copy(c).sub(a).dot(ab) / Math.max(1e-6, ab.lengthSq()), 0, 1); if (tmp2.copy(a).addScaledVector(ab, t).distanceTo(c) > F.constellation.wide) return; }
    else if (nearBody(a, b, w.feet, F.body) > F.constellation.near) return;
    if (sh) sh.hit = true;
    const away = great ? tmp.copy(b).sub(a).setY(0).normalize().multiplyScalar(9).setY(4) : null;
    hurt(w, great ? F.constellation.great : F.constellation.shot, by, great ? 'great constellation' : 'constellation', away);
  }
  const lookAt = V(), aimAt = V(), tgtYou = V(), tgtFoe = V();
  if (constellation) {
    constellation.block = (a, b) => cellOf(foeWard, a, b); constellation.pierce = (c, r) => foeWard?.ball(c, r);
    constellation.passed = (a, b, great, sh) => shot(foe, 'you', a, b, great, sh);
    // (theirs go after him if he is near the middle of their look, and else after what the look rests on)
    constellation.target = () => (!foe.dead && camera.getWorldDirection(lookAt).angleTo(aimAt.copy(chest(foe, tgtFoe)).sub(camera.position)) < 0.5 ? tgtFoe : null);
    foeConstellation.block = (a, b) => cellOf(ward, a, b); foeConstellation.pierce = (c, r) => ward?.ball(c, r);
    foeConstellation.passed = (a, b, great, sh) => shot(you, 'foe', a, b, great, sh);
    foeConstellation.target = () => (you.dead || (net && !their.lock) ? null : chest(you, tgtYou));
  }
  // ---- the Explosion and Zenith: one of each in the meadow, whoever's; whom each reaches where it comes down ----
  // (`own`: whose the Explosion being gathered is, and the sun: the rival's while he gathers his, and else theirs)
  const own = { blast: null, sun: null };
  let forced = null;
  function wide(c, r, most, least, self, by, kind, push) {
    for (const w of [you, foe]) {
      const d = Math.hypot(w.feet.x - c.x, w.feet.z - c.z);
      if (d > r || w.dead) continue;
      wardOf(w.who)?.ball(chest(w, tmp2), 8);
      const away = tmp.set(w.feet.x - c.x, 0, w.feet.z - c.z); if (away.lengthSq() < 1e-4) away.set(rnd(1), 0, rnd(1));
      away.normalize().multiplyScalar(push * (1 - 0.6 * d / r)); away.y = 5;
      hurt(w, lerp(most, least, d / r) * (w.who === by ? self : 1), by, kind, away);
    }
  }
  if (blast) blast.onImpact = (c, might = 1) => { const by = own.blast ?? 'you', r = lerp(F.blast.small[0], 1, might), d = lerp(F.blast.small[1], 1, might); own.blast = null; say(`${by} explosion ${might.toFixed(2)}`); wide(c, F.blast.wide * r, F.blast.damage[0] * d, F.blast.damage[1] * d, F.blast.self, by, 'explosion', F.blast.throw * (0.5 + 0.5 * might)); };
  if (zenith) zenith.onLand = ({ at, might, reach }) => { const by = own.sun ?? 'you', most = Math.min(F.sun.most, F.sun.base + F.sun.each * might); own.sun = null; say(`${by} sun ${might.toFixed(1)}`); wide(at, reach * F.sun.over, most, most * F.sun.edge, F.sun.self, by, 'sun', F.sun.throw); };
  // (what spells.js asks: whose each is just now)
  fight.blastBy = () => own.blast; fight.sunBy = () => own.sun;

  // ---- Vermilion, Zeus's Spear and the Gaze: theirs strike the rival, his (another player's, shown here) strike them ----
  // (each has a copy of its own for the other player, as the Constellation and the Cleave have: driven by what their page says)
  const foeVermilion = vermilion ? createVermilion({ air, world, fx, ruin, scene, heard }) : null;
  const foeSmite = smite ? createSmite({ air, world, fx, fire, ruin, scene, heard: (what, o) => { heard?.(what, o); smiteSaid(o, 'foe'); } }) : null;
  const foeGaze = gaze ? createGaze({ air, world, fx, fire, ruin, scene, heard: (what, o) => { heard?.(what, o); gazeSaid(o, 'foe'); } }) : null;
  if (foeGaze) foeGaze.last = F.gaze.last;
  /** A wizard as a thing to aim at (the Spear sticks in him, as in the boss): his upright body, where his feet are. */
  function bodyOf(w) {
    const B = F.body, h = { dist: 0, point: V(), normal: V(), part: { name: 'body' }, near: false }, p = V();
    const off = (ro, rd, t) => { p.copy(ro).addScaledVector(rd, t); const y = clamp(p.y, w.feet.y + B.low, w.feet.y + B.high); return Math.hypot(p.x - w.feet.x, p.y - y, p.z - w.feet.z); };
    const body = {
      tall: B.high, pinned: null,
      ray(ro, rd, far = 160, grow = 0) {
        if (w.dead) return null;
        const hh = rd.x * rd.x + rd.z * rd.z, t0 = hh > 1e-6 ? ((w.feet.x - ro.x) * rd.x + (w.feet.z - ro.z) * rd.z) / hh : 0;
        let best = 1e9, bt = -1;
        for (let t = Math.max(0, t0 - 3); t <= Math.min(far, t0 + 3); t += 0.1) { const d = off(ro, rd, t); if (d < best) { best = d; bt = t; } }
        if (bt < 0 || best > B.r + Math.max(grow, F.spear.grow)) return null;
        h.dist = bt; h.point.copy(ro).addScaledVector(rd, bt); h.near = best > B.r; h.normal.set(h.point.x - w.feet.x, 0, h.point.z - w.feet.z).normalize();
        return h;
      },
      /** A place on him, kept as he moves. (Remembered: the side that threw it says where it went in.) */
      pin(hit) {
        const local = V().copy(hit.point).sub(w.feet);
        body.pinned = { local, at: clock };
        return { part: 'body', at: (out) => out.copy(w.feet).add(local), keep() {}, way: (out) => out, ray: (ro, rd, far) => body.ray(ro, rd, far)?.dist ?? null };
      },
      mark() {},
    };
    return body;
  }
  const foeBody = bodyOf(foe), youBody = bodyOf(you);
  // (Vermilion: the shot's way from a to b past a wizard, or into a ward in front of him: then it bursts there, and takes nothing)
  let vWarded = false;
  function vHits(w, wd, a, b) {
    vWarded = false;
    if (w.dead || game.phase !== 'fight') return null;
    // (a ward stops what is small, and is not worn by it: a burst that took a patch of it let the rest of a volley through the hole)
    const cell = wd ? wd.between(a, b) : -1;
    if (cell >= 0) { vWarded = true; return wd.where(cell, V()); }
    return nearBody(a, b, w.feet, F.body) < F.vermilion.near ? chest(w, V()) : null;
  }
  function vImpact(w, by, p, on, s) {
    if (!on) return;
    if (vWarded) { sparks(p, [1, 0.35, 0.3], 6, 2.5); say(`${w.who} warded vermilion`); return; }
    hurt(w, s?.last ? F.vermilion.last : F.vermilion.shot, by, 'vermilion');
  }
  if (vermilion) {
    vermilion.spare = true;
    vermilion.target = () => (!foe.dead && camera.getWorldDirection(lookAt).angleTo(aimAt.copy(chest(foe, tgtFoe)).sub(camera.position)) < 0.5 ? tgtFoe : null);
    vermilion.hits = (a, b) => vHits(foe, foeWard, a, b);
    vermilion.impact = (p, on, s) => vImpact(foe, 'you', p, on, s);
    vermilion.onShot = (from, v, lock, last, n, told) => { if (net && !told) net.send({ k: 'vs', p: r3(from), d: r3(v), l: last ? 1 : 0, n }); };
  }
  if (foeVermilion) {
    foeVermilion.spare = true;
    foeVermilion.target = () => (you.dead || (net && !their.lock) ? null : chest(you, tgtYou));
    foeVermilion.hits = (a, b) => vHits(you, ward, a, b);
    foeVermilion.impact = (p, on, s) => vImpact(you, 'foe', p, on, s);
  }
  /** What a Spear has told (`by` whom it was thrown): planted, it takes as it goes in; the sky's answer takes the rest. */
  function smiteSaid(o, by = 'you') {
    if (!o || (o.what !== 'plant' && o.what !== 'strike')) return;
    say(`${by} spear ${o.what}${o.onHim ? ' in him' : ''} ${o.might?.toFixed?.(2)}`);
    const w = by === 'you' ? foe : you, S = F.spear, k = clamp((o.might - 0.2) / 0.8, 0, 1);
    if (o.what === 'plant') { if (o.onHim) hurt(w, lerp(S.into[0], S.into[1], k), by, 'spear'); return; }
    if (o.onHim) { hurt(w, lerp(S.strike[0], S.strike[1], k), by, 'spear', V(0, 6, 0)); return; }
    // (missed: the ground where it stands, and whoever is near it, the thrower too)
    const wide = lerp(S.wide[0], S.wide[1], o.might), most = lerp(S.ground[0], S.ground[1], k);
    for (const v of [you, foe]) {
      const d = Math.hypot(v.feet.x - o.p.x, v.feet.z - o.p.z);
      if (d > wide || v.dead) continue;
      const away = tmp.set(v.feet.x - o.p.x, 0, v.feet.z - o.p.z); if (away.lengthSq() < 1e-4) away.set(rnd(1), 0, rnd(1));
      away.normalize().multiplyScalar(9 * (1 - 0.6 * d / wide)); away.y = 5;
      hurt(v, most * lerp(1, S.edge, d / wide) * (v.who === by ? S.self : 1), by, 'spear', away.clone());
    }
  }
  /** What a Gaze has told: its opening blow and each beat take from whoever stands under it. */
  function gazeSaid(o, by = 'you') {
    if (!o || (o.what !== 'wake' && o.what !== 'pulse')) return;
    const g = by === 'you' ? gaze : foeGaze, w = by === 'you' ? foe : you;
    if (!g || w.dead || Math.hypot(w.feet.x - o.p.x, w.feet.z - o.p.z) > g.foot) return;
    hurt(w, o.what === 'wake' ? F.gaze.wake : F.gaze.pulse, by, 'gaze');
  }
  /** How much slower someone goes, standing under the other's Gaze (1: not at all). */
  const slowUnder = (g, w) => (g && g.phase === 'open' && g.foot > 1 && !w.dead && Math.hypot(w.feet.x - g.ground.x, w.feet.z - g.ground.z) < g.foot ? 1 - F.gaze.slows * Math.min(1, g.strength * 1.15) : 1);
  const smTip = V(), smGrip = V();
  // (how far the Explosion must be gathered, of the whole, before letting go makes anything of it)
  fight.blastLeast = F.blast.least / F.blast.takes;
  // ---- the rival's own doing ----
  const tip = (out) => { const w = foe.w; return out.set(w.feet.x + Math.sin(w.yaw) * 0.5, w.feet.y + 1.9, w.feet.z + Math.cos(w.yaw) * 0.5); };
  /** He lets go what he has gathered, at a place: it is thrown as theirs is. */
  function foeThrow(at) {
    const big = clamp((foe.hold - F.fire.least) / F.fire.full, 0, 1), from = tip(V()), speed = 36 - 12 * big;
    const to = tmp.copy(at).sub(from), far = to.length(), v = to.normalize().multiplyScalar(speed); v.y += (far / speed) * 1.6;
    spells.bolt(from, v, big, 'foe');
    foe.hold = -1; foe.kick = 0.6 + 0.6 * big; foe.cool = 0.25; say(`foe fire ${big.toFixed(2)}`);
  }
  // (his ward: drawn from his eye, across the way of whatever it is for, for so long; then set)
  const eye = V(), look = new THREE.Quaternion(), lookM = new THREE.Matrix4(), UP = V(0, 1, 0);
  function foeDraw(at, secs) {
    if (!foeWard || foe.draws || foe.wardWait > 0) return false;
    eye.set(foe.feet.x, foe.feet.y + 1.6, foe.feet.z); look.setFromRotationMatrix(lookM.lookAt(eye, at, UP));
    foe.draws = { t: 0, T: secs }; foe.wardWait = F.ward.every; foe.hold = -1; foe.plan = null; say(`foe ward ${secs.toFixed(2)}`);
    return true;
  }
  function foeSet() { if (!foe.draws) return; foeWard.hold(false, 0, { eye, quat: look }); foe.draws = null; foe.cool = Math.max(foe.cool, 0.3); }
  /** He begins a Cleave across them, as he last saw them and a little ahead of where they were going: mostly lying flat, now and then steep. */
  function foeCut(s, lead, err) {
    const w = foe.w, cx = s.x + s.vx * lead + rnd(err), cz = s.z + s.vz * lead + rnd(err), cy = s.y + between(0.75, 1.35);
    const ax = cx - w.feet.x, az = cz - w.feet.z, l = Math.hypot(ax, az) || 1, rx = az / l, rz = -ax / l;
    const tilt = R() < 0.6 ? rnd(0.3) : rnd(1.15), L = F.cleave.span, c = Math.cos(tilt) * L * (R() < 0.5 ? 1 : -1), up = Math.sin(tilt) * L;
    foe.plan = { kind: 'cleave', until: F.cleave.least + between(0.03, 0.28), p0: V(cx + rx * c, cy + up, cz + rz * c), p1: V(cx - rx * c, cy - up, cz - rz * c) };
    foe.hold = 0; say('foe draws a cleave');
  }
  /** And lets it go: it cuts. */
  function foeStrike() {
    const p = foe.plan; eye.set(foe.feet.x, foe.feet.y + 1.66, foe.feet.z);
    foeCleave.strike(eye, tmp.copy(p.p0).sub(eye), tmp2.copy(p.p1).sub(eye), { stops: false, after: false, pace: F.cleave.pace, hold: false, circle: false, shove: 5 });
    foe.hold = -1; foe.plan = null; foe.kick = 1.3; foe.cool = F.cleave.every;
  }
  /** He writes Earth's circles on the ground before him, toward them, one after another; then they open. */
  function foeGround() { foe.plan = { kind: 'earth', until: F.earth.writes, n: 0 }; foe.hold = 0; foe.earthWait = F.earth.every; say('foe writes earth'); }
  function foeWrite(s) {
    const pl = foe.plan, n = Math.min(F.earth.circles, Math.floor(foe.hold / 0.15) + 1), fx0 = s.x - foe.feet.x, fz0 = s.z - foe.feet.z, l = Math.hypot(fx0, fz0) || 1, ax = fx0 / l, az = fz0 / l;
    for (; pl.n < n; pl.n++) { const side = (pl.n % 2 ? 1 : -1) * (1.5 + 1.5 * R()), out = 3 + 2.6 * pl.n; foeEarth.circleAt(tmp.set(foe.feet.x + ax * out - az * side, 0, foe.feet.z + az * out + ax * side)); }
  }
  /** He throws a flying slash: his crystal burns a moment, then it goes at where they are going. */
  function foeSlash() { foe.plan = { kind: 'slash', until: F.slash.tell }; foe.hold = 0; foe.slashWait = F.slash.every; say('foe gathers a slash'); }
  function foeThrow(s) {
    eye.set(foe.feet.x, foe.feet.y + 1.66, foe.feet.z);
    const d = tmp.set(s.x + s.vx * 0.3, s.y + 1.1, s.z + s.vz * 0.3).sub(eye).normalize();
    slashes.fire(V().copy(eye).addScaledVector(d, 1.5), d.clone(), rnd(0.7), 'rival');
    foe.hold = -1; foe.plan = null; foe.kick = 1; foe.cool = 0.4;
  }
  /** He begins a Constellation: circles drawn before him for so long, then loosed at them. */
  function foeVolley() {
    eye.set(foe.feet.x, foe.feet.y + 1.66, foe.feet.z); look.setFromRotationMatrix(lookM.lookAt(eye, chest(you, tmp), UP));
    foe.plan = { kind: 'constellation', until: between(F.constellation.draws[0], F.constellation.draws[1]) }; foe.hold = 0; say('foe draws a constellation');
  }
  const zFrame = { eye, quat: look };
  function foeLoose() { foeConstellation.hold(false, 0, zFrame, chest(you, tmp)); foe.hold = -1; foe.plan = null; foe.kick = 1.2; foe.cool = F.constellation.every; say('foe constellation'); }
  /** He dashes: along the ground a way, or (`up`) upward, with half as much of the way. No wait after it but its own length. */
  /** He begins an Explosion over where they are (never nearer himself than it is wide and half as much again). */
  function foeBlast(s) {
    const at = V(s.x + s.vx * 0.6, 0, s.z + s.vz * 0.6); at.y = Math.max(world.ground(at.x, at.z), world.water);
    forced = null; own.blast = 'foe'; blast.begin(at); foe.plan = { kind: 'blast', until: R() < 0.5 ? between(0.9, 1.7) : 9 }; foe.hold = 0; say('foe gathers an explosion');
  }
  /** He begins a sun: let go small from the ground, or carried up with it and let go great. */
  function foeSun() {
    forced = null; own.sun = 'foe'; zenith.begin(foe.w); foe.plan = { kind: 'sun', until: R() < 0.4 ? between(1.2, 2.4) : between(5.6, 7.2) }; foe.hold = 0; say('foe gathers a sun');
  }
  /** What he was gathering of these two is lost. */
  function foeLose() {
    if (foe.plan?.kind === 'earth') foeEarth?.drop();
    if (foe.plan?.kind === 'blast' && own.blast === 'foe') { blast.cancel(); own.blast = null; }
    if (foe.plan?.kind === 'sun' && own.sun === 'foe') { zenith.drop(); own.sun = null; }
  }
  function foeDash(dx, dz, up = false) {
    // (he has the same bar of dashes they have, and waits for it as they must)
    if (dashes) { if (foe.dashes < 1) return; foe.dashes -= 1; foe.dashRest = dashes.rest; }
    const D = RULES.dash, l = Math.hypot(dx, dz);
    if (up) { foe.dashUp = l > 0.1 ? 0.87 : 1; foe.dashDir.set(l > 0.1 ? (dx / l) * 0.5 : 0, 0, l > 0.1 ? (dz / l) * 0.5 : 0); foe.dashFar = D.up; }
    else { foe.dashUp = 0; foe.dashDir.set(l > 0.1 ? dx / l : Math.sin(foe.w.yaw), 0, l > 0.1 ? dz / l : Math.cos(foe.w.yaw)); foe.dashFar = D.far; }
    foe.dashT = D.takes; foe.dashWait = D.takes + 0.04; foe.glide = 0; say(up ? 'foe dash up' : 'foe dash');
    const f = foe.feet; for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; fx.spawn({ kind: 7, x: f.x + Math.cos(a) * 0.7, y: f.y + 0.25, z: f.z + Math.sin(a) * 0.7, vx: Math.cos(a) * 1.5, vy: 0.8, vz: Math.sin(a) * 1.5, life: 0.5, size: [0.2, 0.3], colour: [1, 0.75, 0.95] }); }
  }

  // ---- his mind ----
  // What he knows of them is what was so `react` seconds ago. He keeps a distance, never stands still for long, and
  // chooses by what he sees: they gather, so a small fire now to break it; something is coming, so out of its way;
  // nothing is, so a great one, gathered on the move.
  const mind = (() => {
    const seen = [], REACT = lerp(0.42, 0.24, skill), ERR = lerp(2.2, 0.55, skill);
    let strafe = 1, strafeT = 0, range = 18, rangeT = 0, rest = 1.2, dodged = new WeakSet(), noticed = new WeakSet(), jumpT = 0, answered = false, evadeAt = 0, jumpAgain = 0, volleyed = false, fleeing = false, dangerAt = 0;
    const flee = V();
    const inp = { look: { x: 0, y: 0 }, move: { x: 0, y: 0 }, sprint: false, jump: false, jumpHeld: false };
    /** Where a bolt will come down, and how long until it does. */
    function landing(b) {
      const p = a0.copy(b.p), v = tmp2.copy(b.v);
      for (let t = 0; t < 2.2; t += 0.05) { v.y -= 3.2 * 0.05; p.addScaledVector(v, 0.05); if (p.y <= Math.max(world.ground(p.x, p.z), world.water) + 0.15 || nearBody(p, p, foe.feet, F.body) < 1) return { x: p.x, y: p.y, z: p.z, t }; }
      return null;
    }
    return {
      forget() { seen.length = 0; rest = 1.2; strafeT = 0; answered = false; evadeAt = 0; jumpAgain = 0; },
      get inp() { return inp; },
      think(dt) {
        const w = foe.w;
        // what he sees, kept, and read late
        seen.push({ t: clock, x: you.feet.x, y: you.feet.y, z: you.feet.z, vx: walker.vel.x, vz: walker.vel.z, gathers: Boolean(spells.gathering), charge: spells.cast.charge, key: spells.cast.key });
        while (seen.length > 2 && seen[1].t <= clock - REACT) seen.shift();
        const s = seen[0], dx = s.x - w.feet.x, dz = s.z - w.feet.z, far = Math.hypot(dx, dz) || 1;
        // he faces them (his eye, and his feet with it)
        let turn = Math.atan2(dx, dz) - w.yaw; turn -= Math.round(turn / (Math.PI * 2)) * Math.PI * 2; w.yaw += turn * (1 - Math.exp(-dt * 9));
        inp.move.x = 0; inp.move.y = 0; inp.sprint = false; inp.jump = false;
        if (foe.dead || you.dead || game.phase !== 'fight') return;
        if (game.mode === 'dummy') { foe.hold = -1; foe.plan = null; return; }
        if (foe.stun > 0) return;
        // ---- what is coming at him: out of its way, if he sees it in time ----
        for (const b of spells.bolts) {
          if (b.by === 'foe' || dodged.has(b)) continue;
          if (!noticed.has(b)) { noticed.add(b); b.seenAt = clock + REACT * between(0.8, 1.4); }
          if (clock < b.seenAt) continue;
          const l = landing(b); if (!l) { dodged.add(b); continue; }
          const reach = lerp(F.fire.wide[0], F.fire.wide[1], b.big) + 0.6, d = Math.hypot(l.x - w.feet.x, l.z - w.feet.z);
          dodged.add(b);
          if (d > reach) continue;
          // (now and then he reads it wrong, and stands)
          if (R() > lerp(0.6, 0.93, skill)) { say('foe misread'); continue; }
          // (time enough, and he would sooner stand: a ward across its way, if it is one a ward stops)
          if (b.big < F.ward.through && l.t > 0.4 && (foe.dashWait > 0 || R() < 0.45) && foeDraw(tmp.copy(b.p), clamp(l.t - 0.12, 0.28, 0.55))) continue;
          if (foe.dashWait <= 0) {
            // across its way, to whichever side is the shorter way out; a great one, away from where it lands
            const side = (l.x - w.feet.x) * b.v.z - (l.z - w.feet.z) * b.v.x > 0 ? 1 : -1, bl = Math.hypot(b.v.x, b.v.z) || 1;
            if (d < 0.8) foeDash(side * (-b.v.z / bl), side * (b.v.x / bl)); else foeDash(w.feet.x - l.x, w.feet.z - l.z);
            if (foe.hold >= 0 && foe.hold < F.fire.least) { foe.hold = -1; foe.plan = null; }
          } else { strafe = (l.x - w.feet.x) * Math.cos(w.yaw) - (l.z - w.feet.z) * Math.sin(w.yaw) > 0 ? 1 : -1; strafeT = 0.7; inp.sprint = true; }
        }
        // ---- their Explosion gathering over him, their sun aimed at him: out from under it ----
        fleeing = false;
        {
          const zb = blast && own.blast !== 'foe' && (blast.phase === 'gather' || blast.phase === 'fall') ? blast.centre : null, zs = zenith && own.sun !== 'foe' && zenith.who && (zenith.aiming || zenith.phase === 'flight') ? (zenith.phase === 'flight' ? zenith.ground : zenith.aim) : null;
          const zc = zb ?? zs, zr = zb ? F.blast.wide + 2 : zs ? zenith.reach * F.sun.over + 2 : 0;
          if (!zc) dangerAt = 0; else if (!dangerAt) dangerAt = clock + REACT * between(1.2, 2.2);
          if (zc && clock >= dangerAt) {
            const ex = w.feet.x - zc.x, ez = w.feet.z - zc.z, ed = Math.hypot(ex, ez) || 1;
            if (ed < zr) {
              // (straight away from its middle, as fast as he can go; a dash that way when he has one)
              fleeing = true; flee.set(ex / ed, 0, ez / ed);
              if (foe.dashWait <= 0 && foe.hold < 0 && !foe.draws && R() < 6 * dt) foeDash(flee.x, flee.z);
            }
          }
        }
        // ---- where he stands: at his distance, never still ----
        rangeT -= dt; if (rangeT <= 0) { range = between(13, 24); rangeT = between(2.5, 5); }
        strafeT -= dt; if (strafeT <= 0) { strafe = R() < 0.5 ? -1 : 1; strafeT = between(0.7, 2.1); if (R() < 0.18) strafe = 0; }
        const gathers = foe.hold >= 0;
        inp.move.y = clamp((far - range) / 5, -1, 1) * (gathers ? 0.5 : 1);
        inp.move.x = strafe * (gathers ? 0.6 : 1);
        if (fleeing) { const sy = Math.sin(w.yaw), cy = Math.cos(w.yaw); inp.move.y = flee.x * sy + flee.z * cy; inp.move.x = -flee.x * cy + flee.z * sy; inp.sprint = true; }
        jumpT -= dt; if (jumpT <= 0 && w.grounded && R() < 0.2 * dt) { inp.jump = true; jumpT = 2; }
        // (the air: now and then up on a dash, to glide and cast from there; again before he is down, a few times; then the ground a while)
        if (w.grounded && foe.dashT <= 0) { if (foe.chain > 0) { foe.chain = 0; foe.air = between(F.dash.ground[0], F.dash.ground[1]); } foe.air -= dt; }
        if (foe.hold < 0 && !foe.draws && foe.dashWait <= 0 && !fleeing) {
          const sx = Math.cos(w.yaw) * strafe, sz = -Math.sin(w.yaw) * strafe;
          if (w.grounded && foe.air <= 0 && R() < F.dash.goes * dt * 4) { foeDash(sx, sz, true); foe.chain = 1; }
          else if (!w.grounded && foe.chain > 0 && foe.chain < F.dash.chain && foe.glide > 0 && foe.glide < 0.5 && R() < 5 * dt) { foeDash(sx, sz, R() < 0.6); foe.chain++; }
        }
        // ---- what they draw at him ----
        if (!s.gathers) answered = false;
        else if (s.key === 'cleave' && !answered) {
          answered = true;
          // (a Cleave being drawn: a ward across it, if he has one to draw and none stands there; else he means to be out of its sheet when it is let go; now and then he reads it wrong, and does neither)
          if (R() > lerp(0.55, 0.92, skill)) say('foe misread');
          else if (!(foeWard && foeWard.between(tmp.set(s.x, s.y + 1.66, s.z), chest(foe, a0)) >= 0) && !foeDraw(tmp.set(s.x, s.y + 1.5, s.z), between(0.26, 0.36))) evadeAt = clock + between(0.1, 0.28);
        }
        // (he cannot read a stroke that is not yet drawn: he waits for some of it, or for them to put the brush away)
        if (evadeAt > 0 && clock >= evadeAt && cleave && (cleave.phase !== 'draw' || cleave.drawT < 0.1)) { if (!spells.gathering) evadeAt = 0; }
        else if (evadeAt > 0 && clock >= evadeAt && cleave) {
          evadeAt = 0;
          // (out of its sheet, as it lies now: over it if it lies flat, and aside, to the nearer side, if it stands)
          const st = cleave.stroke, n = tmp.copy(st.from).cross(st.to);
          // (with no wait on his dash he could always be out of it: he is not always quick enough to be)
          if (n.lengthSq() > 1e-5 && R() < lerp(0.35, 0.65, skill)) {
            n.normalize();
            if (Math.abs(n.y) > 0.75) { if (foe.dashWait <= 0) { foeDash(rnd(1), rnd(1), true); foe.chain = 1; if (foe.hold >= 0) { foe.hold = -1; foe.plan = null; } } else { inp.jump = true; jumpAgain = clock + 0.28; } say('foe goes over it'); }
            else if (foe.dashWait <= 0) { const sd = Math.sign(chest(foe, a0).sub(st.eye).dot(n)) || 1; foeDash(n.x * sd, n.z * sd); if (foe.hold >= 0) { foe.hold = -1; foe.plan = null; } }
          }
        }
        if (jumpAgain > 0 && clock >= jumpAgain) { jumpAgain = 0; inp.jump = true; }
        // (their Constellation let loose: a ward across it, if he has one to draw)
        if (constellation?.phase !== 'fire') volleyed = false; else if (!volleyed) { volleyed = true; if (R() < lerp(0.5, 0.85, skill)) foeDraw(tmp.set(you.feet.x, you.feet.y + 1.5, you.feet.z), between(0.26, 0.4)); }
        inp.jumpHeld = !w.grounded;
        // ---- what he casts ----
        foe.cool = Math.max(0, foe.cool - dt);
        if (foe.draws) { inp.move.x *= 0.4; inp.move.y *= 0.4; return; }
        if (foe.hold >= 0) {
          foe.hold += dt;
          // (a Cleave is drawn standing still, as theirs is; a Constellation, walking)
          if (foe.plan.kind === 'blast') {
            // (gathered walking; it goes by itself when it is ready)
            inp.move.x *= 0.5; inp.move.y *= 0.5;
            if (blast.gather(dt) || foe.hold >= foe.plan.until) { blast.fire(); foe.hold = -1; foe.plan = null; foe.kick = 1.6; foe.cool = 2.5; rest = between(0.6, 1.4); }
          } else if (foe.plan.kind === 'sun') {
            // (he looks at them the while: where he looks is where it goes; held as long as he means to, then thrown)
            inp.move.x = 0; inp.move.y = 0;
            w.pitch = Math.atan2(w.feet.y + 1.66 - s.y, far);
            if (zenith.hold(dt) || foe.hold >= foe.plan.until) { zenith.release(); foe.hold = -1; foe.plan = null; foe.kick = 1.7; foe.cool = 3; rest = between(0.8, 1.6); }
          } else if (foe.plan.kind === 'constellation') { inp.move.x *= 0.5; inp.move.y *= 0.5; if (foe.hold >= foe.plan.until) { foeLoose(); rest = between(0.5, 1.2); } }
          else if (foe.plan.kind === 'earth') { inp.move.x = 0; inp.move.y = 0; foeWrite(s); if (foe.hold >= foe.plan.until) { foeEarth.loose(); foe.hold = -1; foe.plan = null; foe.kick = 1; foe.cool = 0.5; rest = between(0.5, 1.2); } }
          else if (foe.plan.kind === 'slash') { if (foe.hold >= foe.plan.until) { foeThrow(s); rest = between(0.3, 0.9); } }
          else { inp.move.x = 0; inp.move.y = 0; if (foe.hold >= foe.plan.until && !foeCleave.busy) { foeStrike(); rest = between(0.3, 1.1); } }
        } else if (foe.cool <= 0 && foeCleave) {
          rest -= dt;
          // (they draw: he does not wait)
          if (s.gathers && rest > 0.2) rest = 0.2;
          if (rest <= 0) {
            // (they are not drawing, and he has no ward standing: he may draw one first, to stand behind)
            if (!s.gathers && foeWard && foeWard.standing < 12 && far > 8 && R() < 0.22 && foeDraw(tmp.set(s.x, s.y + 1.3, s.z), between(0.45, 0.7))) { rest = 0.05; return; }
            // (from far off, and they are not drawing: now and then a Constellation; else a Cleave)
            // (they are far off and not drawing: now and then one of the two great ones, if it is free)
            // (`forced`: asked for from outside, for a check: the next thing he casts is that)
            const pick = forced === 'blast' ? 0 : forced === 'sun' ? 1 : R(), must = Boolean(forced);
            if ((must || (!s.gathers && far > 18)) && w.grounded && pick < 0.16 && blast && blast.phase !== 'gather' && !blast.busy && own.blast === null) foeBlast(s);
            else if ((must || (!s.gathers && far > 14)) && w.grounded && pick > 0.86 && zenith && !zenith.busy && own.sun === null) foeSun();
            else if (foeEarth && !(foe.earthWait > 0) && far < 55 && R() < (far < 40 ? 0.3 : 0.18)) foeGround();
            else if (slashes && !(foe.slashWait > 0) && far < 70 && R() < 0.3) foeSlash();
            else if (foeConstellation && !s.gathers && far > 12 && R() < 0.3) foeVolley(); else foeCut(s, 0.3 * lerp(0.4, 1, skill), ERR * 0.5);
          }
        }
      },
    };
  })();

  // ---- another player in the rival's place (versus-net.js) ----
  // `net`: { side, now() the room's clock (ms), send(event), fightAt, rival, lag() }, while there is one.
  const gLook = V();
  const rFrame = { eye: V(), quat: new THREE.Quaternion() }, exact = { eye: V(), quat: new THREE.Quaternion() }, rq = new THREE.Quaternion(), rv = V(), FWD = V(0, 0, -1);
  const r3 = (v) => [Math.round(v.x * 1000) / 1000, Math.round(v.y * 1000) / 1000, Math.round(v.z * 1000) / 1000], r2 = (v) => Math.round(v * 100) / 100;
  const myLock = () => Boolean(constellation && !foe.dead && camera.getWorldDirection(lookAt).angleTo(aimAt.copy(chest(foe, tgtFoe)).sub(camera.position)) < 0.5);
  /** How this page's own wizard is, said many times a second. */
  function stateOut() {
    const w = walker, st = cleave?.phase === 'draw' ? cleave.stroke : null;
    return { p: [r2(w.feet.x), r2(w.feet.y), r2(w.feet.z)], v: [r2(w.vel.x), r2(w.vel.z)], y: r2(w.yaw), q: camera.quaternion.toArray().map((x) => Math.round(x * 1000) / 1000), g: w.grounded ? 1 : 0, hp: r2(you.hp),
      hand: spells.cast?.key ?? '', ch: r2(spells.cast?.charge ?? 0), lk: myLock() ? 1 : 0, m: constellation?.phase === 'draw' ? r3(constellation.mark) : null,
      c: st ? [...r3(st.eye), ...r3(st.from), ...r3(st.to)] : null, away: document.hidden ? 1 : 0,
      sm: smite?.phase === 'charge' ? r3(smite.centre) : null, gd: gaze?.phase === 'open' ? r3(camera.getWorldDirection(gLook)) : null };
  }
  /** How the other player's wizard is, as his page last said. */
  function stateIn(m) { if (!net || !m) return; m.at = clock; their.s = m; their.lock = m.lk === 1; }
  /** The other player's wizard, shown as he was last said to be: moved on a little by how he was going, and eased to. */
  function showRemote(dt) {
    const w = foe.w, m = their.s;
    if (!m) return;
    const age = Math.min(0.2, clock - m.at), tx = m.p[0] + m.v[0] * age, tz = m.p[2] + m.v[1] * age, far = Math.hypot(tx - w.feet.x, tz - w.feet.z, m.p[1] - w.feet.y);
    const k = far > 9 ? 1 : 1 - Math.exp(-dt * 18);
    w.feet.x += (tx - w.feet.x) * k; w.feet.z += (tz - w.feet.z) * k; w.feet.y += (m.p[1] - w.feet.y) * (far > 9 ? 1 : 1 - Math.exp(-dt * 22));
    w.vel.set(m.v[0], 0, m.v[1]); w.grounded = m.g === 1;
    let turn = m.y - w.yaw; turn -= Math.round(turn / (Math.PI * 2)) * Math.PI * 2; w.yaw += turn * (1 - Math.exp(-dt * 20));
    rq.fromArray(m.q); rFrame.quat.slerp(rq, 1 - Math.exp(-dt * 25)); rFrame.eye.set(w.feet.x, w.feet.y + 1.66, w.feet.z);
    w.pitch = -Math.asin(clamp(rv.copy(FWD).applyQuaternion(rFrame.quat).y, -1, 1));
    if (!foe.dead && game.phase === 'fight') foe.hp = Math.min(foe.hp, m.hp);
  }
  /** What is his, going on here from frame to frame: the line of his Cleave, his circles, what he gathers. */
  function driveRemote(dt) {
    const m = their.s;
    if (m?.c && !foe.dead) { const e0 = V(m.c[0], m.c[1], m.c[2]), far = Math.max(4, chest(you, tmp).distanceTo(e0)); showTell(V(m.c[3], m.c[4], m.c[5]).multiplyScalar(far).add(e0), V(m.c[6], m.c[7], m.c[8]).multiplyScalar(far).add(e0)); } else tell.visible = false;
    if (their.zb && foeConstellation) { if (m?.m) foeConstellation.aim(tmp.set(m.m[0], m.m[1], m.m[2])); foeConstellation.hold(true, dt, rFrame, foeConstellation.mark); }
    if (their.blast && own.blast === 'foe' && blast.phase === 'gather') blast.gather(dt);
    if (their.sun && own.sun === 'foe') zenith.hold(dt);
    foeWard?.sphereAt(chest(foe, tmp));
    if (their.smite && foeSmite && m?.sm) foeSmite.hold(dt, tmp.set(m.sm[0], m.sm[1], m.sm[2]));
    if (their.gaze && foeGaze) { if (m?.gd) foeGaze.aim(tmp.set(m.gd[0], m.gd[1], m.gd[2])); foeGaze.hold(dt); }
    if (cuts.length && foeCleave && !foeCleave.busy) { const c = cuts.shift(); foeCleave.strike(V(...c.eye), V(...c.a), V(...c.b), { stops: false, after: false, pace: F.cleave.pace, hold: false, circle: false, shove: 5 }); foe.kick = 1.3; }
  }
  /** What this page's own wizard has done since the last frame, said to the other page (what has no hook of its own). */
  function sayMine() {
    if (constellation) { const ph = constellation.phase;
      if (ph !== was.constellation) { if (ph === 'draw') net.send({ k: 'zb', m: r3(constellation.mark) }); else if (was.constellation === 'draw') net.send({ k: ph === 'fire' ? 'zf' : 'zd' }); if (ph === 'great') net.send({ k: 'zg' }); was.constellation = ph; } }
    if (blast) { const ph = own.blast === 'foe' ? 'idle' : blast.phase;
      if (ph !== was.blast) { if (ph === 'gather') { mineAt.blast = net.now(); net.send({ k: 'bb', p: r3(blast.centre) }); } else if (was.blast === 'gather') net.send(ph === 'fall' ? { k: 'bf', m: r2(blast.might) } : { k: 'bc' }); was.blast = ph; } }
    if (smite) { const ph = smite.phase === 'charge' ? 'charge' : smite.phase === 'idle' ? 'idle' : 'out';
      if (ph !== was.smite) {
        if (ph === 'charge') net.send({ k: 'mb' });
        else if (was.smite === 'charge') {
          // (thrown: where, and, if it went into him, where in him, from his feet)
          const pin = foeBody.pinned && clock - foeBody.pinned.at < 0.25 ? r3(foeBody.pinned.local) : null; foeBody.pinned = null;
          net.send(ph === 'out' ? { k: 'mr', at: r3(smite.centre), pin } : { k: 'mc' });
        }
        was.smite = ph; } }
    if (gaze) { const ph = gaze.phase === 'open' ? 'open' : 'idle';
      if (ph !== was.gaze) { if (ph === 'open') net.send({ k: 'gb', c: r3(gaze.centre), e: r3(camera.position), d: r3(camera.getWorldDirection(gLook)) }); else net.send({ k: 'gx' }); was.gaze = ph; } }
    if (zenith) { const zp = own.sun === 'foe' ? 'idle' : zenith.phase, ph = zp === 'form' || zp === 'rise' || zp === 'aloft' ? 'held' : zp === 'flight' ? 'flight' : 'idle';
      if (ph !== was.sun) { if (ph === 'held') { mineAt.sun = net.now(); net.send({ k: 'sb' }); } else if (was.sun === 'held') net.send(ph === 'flight' ? { k: 'sr', aim: r3(zenith.ground), g: zenith.grown.map(r2) } : { k: 'sd' }); was.sun = ph; } }
  }
  /** Of the one Explosion and the one sun: both begun at once, whose stands (the earlier by the room's clock; side 0 if the same). */
  const theirsFirst = (mine, at) => at < mine || (at === mine && net.side === 1);
  // (his Explosion or sun begun while this page's own was still on its way: what he said of it, kept until it can be)
  const heldB = [], heldS = [];
  const sunHeld = () => zenith.phase === 'flight' || (zenith.phase === 'after' && own.sun !== 'foe' && walker.aloft != null);
  // (what each kind of spell of yours took from the other player, as their page said, over the whole duel: for the game's numbers)
  let dealt = {};
  /** What a spell did to the other player's wizard, as his page judged it. */
  function toldHurt(m) {
    if (foe.dead) return;
    if (m.by === 1 && m.n > 0) dealt[m.kind] = (dealt[m.kind] ?? 0) + m.n;
    foe.hp = m.hp; foe.struck = 1;
    say(`foe -${m.n} ${m.kind}`);
    hud.harm({ who: 'foe', amount: m.n, kind: INKS[m.kind] ?? 'fire', at: chest(foe, hudAt), mine: m.by === 1, slain: m.dead === 1 });
    if (m.br) { const bp = chest(foe, V()); bp.y += 0.5; hud.word('Broken', bp); sparks(bp, [1, 0.9, 0.6], 26, 5); }
    if (m.dead) { foe.dead = true; game.phase = 'down'; game.t = 0; game.won.you++; net.overAt = net.overAt > net.fightAt ? Math.min(net.overAt, m.at) : m.at; say('foe down'); }
    bars();
  }
  /** Something the other player's page has said (in the order he said it; `late`: how long ago, ms). */
  function told(m, late = 0) {
    if (!net || !m) return;
    const k = m.k, lateS = Math.min(0.25, late / 1000);
    if (k === 'h') toldHurt(m);
    else if (k === 'again') { if (game.phase === 'done' && !want.them) { want.them = true; api.onWant?.(); } }
    else if (k === 're') rematch(m.at);
    else if (k === 'cut') cuts.push(m);
    else if (k === 'sl' && slashes) { const sl = slashes.fire(V(...m.p), V(...m.d), m.r, 'rival'); slashes.hurry(sl, lateS); foe.kick = 1; }
    else if (k === 'ws') foeWard?.adopt(m.cells, m.more === 1);
    else if (k === 'wo') foeWard?.sphere(chest(foe, V()));
    else if (k === 'wx') foeWard?.breakAt(m.p);
    else if (k === 'wd') hud.word('Warded', V(...m.p));
    else if (k === 'zb' && foeConstellation) { their.zb = true; foeConstellation.hold(true, 0, rFrame, V(...m.m)); }
    else if (k === 'zw') foeConstellation?.writeAt(m.x, m.y);
    else if (k === 'zf' && foeConstellation) { foeConstellation.hold(false, 0, rFrame); their.zb = false; foe.kick = 1.2; }
    else if (k === 'zd') { foeConstellation?.drop(); their.zb = false; }
    else if (k === 'zg') foeConstellation?.great(rFrame, true);
    else if (k === 'zG' && foeConstellation) { exact.eye.set(...m.eye); exact.quat.setFromUnitVectors(FWD, rv.set(...m.d).normalize()); foeConstellation.looseGreat(exact); foe.kick = 1.4; }
    else if (k === 'bb' && blast) {
      // (his Explosion begins. If this page's own is being gathered too, the earlier stands, and the other comes to nothing: both pages find the same)
      const mineOn = own.blast !== 'foe' && blast.phase === 'gather';
      if (mineOn && !theirsFirst(mineAt.blast, m.t)) return;
      if (mineOn) { spells.broken(0.3); was.blast = 'idle'; }
      // (this page's own still falling: his waits until it has landed, then begins. One that has landed is put out for his.)
      if (blast.phase === 'fall') { heldB.push(m); return; }
      own.blast = 'foe'; their.blast = true; blast.begin(V(...m.p));
    }
    else if ((k === 'bf' || k === 'bc') && heldB.length) heldB.push(m);
    else if (k === 'bf') { if (their.blast && own.blast === 'foe') { blast.fire(m.m); foe.kick = 1.6; } their.blast = false; }
    else if (k === 'bc') { if (their.blast && own.blast === 'foe') { blast.cancel(); own.blast = null; } their.blast = false; }
    else if (k === 'sb' && zenith) {
      const mineOn = own.sun !== 'foe' && zenith.phase !== 'idle' && zenith.phase !== 'flight' && zenith.phase !== 'after';
      if (mineOn && !theirsFirst(mineAt.sun, m.t)) return;
      if (mineOn) { spells.broken(0.3); was.sun = 'idle'; }
      // (the same of the sun: this page's own in flight, or its caster still held up after it, and his waits; else it is put out for his)
      if (sunHeld()) { heldS.push(m); return; }
      if (zenith.busy) zenith.clear();
      own.sun = 'foe'; their.sun = true; zenith.begin(foe.w);
    }
    else if ((k === 'sr' || k === 'sd') && heldS.length) heldS.push(m);
    else if (k === 'sr') { if (their.sun && own.sun === 'foe') { zenith.grown = m.g; zenith.aim.set(...m.aim); zenith.release(); foe.kick = 1.7; } their.sun = false; }
    else if (k === 'sd') { if (their.sun && own.sun === 'foe') { zenith.drop(); own.sun = null; } their.sun = false; }
    else if (k === 'vs' && foeVermilion) { foeVermilion.shoot(V(...m.p), V(...m.d), { last: m.l === 1, n: m.n }); foe.kick = Math.max(foe.kick, 0.6); }
    else if (k === 'mb' && foeSmite) { foeSmite.clear(); foeSmite.begin(); their.smite = true; }
    else if (k === 'mr' && foeSmite) {
      their.smite = false; foe.kick = 1.6;
      const pin = m.pin && !you.dead ? youBody.pin({ point: V(you.feet.x + m.pin[0], you.feet.y + m.pin[1], you.feet.z + m.pin[2]) }) : null;
      foeSmite.release(pin ? pin.at(V()) : V(...m.at), smTip, pin);
    }
    else if (k === 'mc') { foeSmite?.clear(); their.smite = false; }
    else if (k === 'gb' && foeGaze) { foeGaze.clear(); foeGaze.begin(V(...m.c), V(...m.e), V(...m.d)); their.gaze = true; }
    else if (k === 'gx') { foeGaze?.release(); their.gaze = false; }
    else if (k === 'ec') foeEarth?.circleAt({ x: m.x, z: m.z });
    else if (k === 'el') { foeEarth?.loose(); foe.kick = 1; }
    else if (k === 'ed') foeEarth?.drop();
  }
  // (what this page's own spells say of themselves as they happen)
  if (ward) { ward.onSet = (cells) => { if (!net) return; const all = cells.map((c) => c.map((v) => v.map((x) => Math.round(x * 1000) / 1000))); for (let i = 0; i < all.length; i += 20) net.send({ k: 'ws', cells: all.slice(i, i + 20), more: i ? 1 : 0 }); }; ward.onOrb = () => net?.send({ k: 'wo' }); ward.onBroke = (c) => net?.send({ k: 'wx', p: r3(c) }); }
  if (constellation) { constellation.wrote = (c, x, y) => net?.send({ k: 'zw', x: Math.round(x * 1000) / 1000, y: Math.round(y * 1000) / 1000 }); constellation.loosed = (e, d) => net?.send({ k: 'zG', eye: r3(e), d: r3(d) }); }
  if (earth) { earth.wrote = (p) => net?.send({ k: 'ec', x: r2(p.x), z: r2(p.z) }); earth.loosed = () => net?.send({ k: 'el' }); earth.dropped = () => net?.send({ k: 'ed' }); }
  if (slashes) slashes.fired = (sl, roll) => { if (net && sl.owner === 'me') net.send({ k: 'sl', p: r3(sl.p), d: r3(sl.dir), r: r2(roll) }); };

  // ---- each frame ----
  const api = {
    /** Another player takes the rival's place: link is { side (0: first in the room), now(), send(event), fightAt, rival, lag() }. */
    online(link) {
      net = { ...link, overAt: 0 }; dealt = {};
      game.mode = 'fight'; game.won.you = game.won.foe = 0; game.rival = link.rival ?? 'Rival';
      if (foeWard) foeWard.passive = true;
      label(); again();
    },
    /** The other player has gone: the rival is the game's own again. */
    offline() {
      if (!net) return;
      net = null; game.rival = null; game.won.you = game.won.foe = 0;
      if (foeWard) foeWard.passive = false;
      Object.assign(their, { s: null, zb: false, blast: false, sun: false }); tell.visible = false;
      again();
    },
    get net() { return net; }, get dealt() { return dealt; }, stateOut, stateIn, told,
    /** The other wizard, as the Spear aims at him (spells.js `foeBody`); and what this page's own Gaze and Spear tell. */
    foeBody, gazeSaid: (o) => gazeSaid(o, 'you'), smiteSaid: (o) => smiteSaid(o, 'you'), foeVermilion, foeSmite, foeGaze,
    /** How much slower this page's own wizard goes just now (under the other's Gaze). */
    get slowYou() { return slowUnder(foeGaze, you); },
    /** Who has asked for another match, once one is decided. */
    get want() { return want; },
    /** This player asks for another match against the same one (the other is told). */
    rematch() { if (!net || game.phase !== 'done' || want.me) return; want.me = true; net.send({ k: 'again' }); api.onWant?.(); },
    /** Told when who wants a rematch changes, and when a match is decided or begun again (versus-net.js). */
    onWant: null,
    /** Told as both stand again for a round (main.js fills the bar of dashes). */
    onStand: null,
    fight, game, you, foe, rules: F, foeWard, foeCleave, foeConstellation, foeEarth, own,
    get shake() { return game.shake + (constellation?.shake ?? 0) + (foeConstellation?.shake ?? 0) * 0.5 + (earth?.shake ?? 0) + (foeEarth?.shake ?? 0) * 0.5; },
    /** The meadow is put back (R): the fight begins again with it, the count kept. */
    reset() { again(); },
    /** The way of being here: fight, train or dummy. */
    get mode() { return game.mode; }, set mode(m) { turn(m); },
    /** What is in hand to play with (keys, or a pad of some make): the spells' sockets say what calls each by it. */
    set device(v) { hud.device = v; }, hud,
    /** Zenith has let go of the rival, his sun thrown: he glides from there, as his dash ends. */
    freed(w) { if (w === foe.w) { foe.dashDir.set(0, 0, 0); foe.glide = F.dash.glide; foe.chain = Math.max(foe.chain, 1); w.hang = false; } },
    /** For a check: this page's own wizard takes `n`, as if the rival's fire had struck. */
    strike(n) { hurt(you, n, 'foe', 'fire'); },
    /** For a check: the next thing the rival casts is this ('blast' or 'sun'), wherever they are. */
    set next(k) { forced = k; },
    update(dt, realDt = dt) {
      clock += dt; game.t += dt;
      game.shake = Math.max(0, game.shake - realDt * 2.2); game.hurt = Math.max(0, game.hurt - realDt * 2.4);
      hurtEl.style.opacity = (game.hurt * 0.8).toFixed(3);
      { const m = game.mode, down = game.phase === 'down';
        hud.update(realDt, { you, foe, mind: {}, biting: false, game: { won: game.won, hurt: game.hurt, phase: down ? 'fight' : game.phase, round: game.round ?? 1,
          rival: net ? game.rival : m === 'dummy' ? 'Dummy' : 'Rival', say: down ? (you.dead && foe.dead ? 'Both down' : you.dead ? 'Down' : 'Rival down') : game.phase === 'ready' || game.phase === 'done' ? undefined : '',
          rules: net ? '' : m === 'fight' ? 'T: mode' : m === 'train' ? 'Training · T: mode' : game.dealt ? `Dummy · last ${game.last.toFixed(0)} · total ${game.dealt.toFixed(0)}` : 'Dummy · T: mode' } }); }
      brokeT = Math.max(0, brokeT - realDt); brokeEl.style.opacity = brokeT > 0 ? 1 : 0;
      if (net) {
        if (game.phase === 'ready' && net.now() >= net.fightAt) { game.phase = 'fight'; game.t = 0; }
        if (game.phase === 'down' && net.overAt > 0 && net.now() >= net.overAt + F.back * 1000) { if (decided()) done(); else again(); }
        // (both have asked for another: whoever was in the room first says when it begins, for both)
        if (game.phase === 'done' && want.me && want.them && net.side === 0 && !want.sent) { want.sent = true; const at = net.now() + 3500; net.send({ k: 're', at }); rematch(at); }
        if (net && heldB.length && blast.phase !== 'fall') for (const m of heldB.splice(0)) told(m);
        if (net && heldS.length && !sunHeld()) for (const m of heldS.splice(0)) told(m);
        if (net) sayMine();
      } else if (game.phase === 'ready' && game.t > F.ready) { game.phase = 'fight'; game.t = 0; }
      else if (game.phase === 'down' && game.t > F.back) { if (decided()) done(); else again(); }
      // (against the game's own rival a decided match is shown a while, and another begins)
      else if (game.phase === 'done' && game.t > 4.5) { game.won.you = game.won.foe = 0; again(); }
      // (the announcer: the round as it is made ready, the call as it begins, and who won as the match is decided)
      { const call = game.mode !== 'fight' ? '' : game.phase === 'ready' ? `ready ${game.round}` : game.phase === 'fight' ? `fight ${game.round}` : game.phase === 'done' ? 'done' : '';
        if (call !== called) {
          called = call;
          const last = game.won.you === F.rounds - 1 && game.won.foe === F.rounds - 1;
          const line = game.phase === 'ready' ? (last && game.round > 1 ? 'final-round' : game.round <= 3 ? `round-${game.round}` : null) : game.phase === 'fight' && call ? 'fight' : game.phase === 'done' ? (game.won.you > game.won.foe ? 'you-win' : 'you-lose') : null;
          if (line) heard?.('announce', { say: line });
        } }
      { const pad = pads && !net ? [...(navigator.getGamepads?.() ?? [])].find(Boolean) : null, up = Boolean(pad?.buttons[12]?.pressed); if (up && !padUp) turn(); padUp = up; }
      if (game.mode === 'dummy') { game.since += dt; if (game.since > 2 && foe.hp < F.hp) { foe.hp = F.hp; bars(); } }
      // thrown about: both, by what struck them
      for (const w of [you, foe]) {
        if (w.knock.lengthSq() > 0.01) { (w === you ? walker : foe.w).shove(w.knock.x * dt, w.knock.z * dt); w.knock.multiplyScalar(Math.exp(-dt * 4.5)); }
        w.struck = Math.max(0, w.struck - dt * 3);
      }
      // the rival: his mind, his feet, his figure
      const w = foe.w;
      foe.stun = Math.max(0, foe.stun - dt); foe.dashWait = Math.max(0, foe.dashWait - dt); foe.kick = Math.max(0, foe.kick - dt * 2.5);
      pips?.update(realDt);
      if (dashes) { foe.dashRest = Math.max(0, (foe.dashRest ?? 0) - dt); if (foe.dashT <= 0 && foe.dashRest <= 0) foe.dashes = Math.min(dashes.most, (foe.dashes ?? dashes.most) + (dashes.most / (foe.w.grounded ? dashes.fill : dashes.air)) * dt); }
      if (net) { showRemote(dt); driveRemote(dt); } else mind.think(dt);
      if (foe.draws) {
        const d = foe.draws, u = Math.min(1, d.t / d.T); d.t += dt;
        eye.set(foe.feet.x, foe.feet.y + 1.6, foe.feet.z);
        foeWard.brushTo(Math.sin(u * Math.PI * 4) * 0.3, lerp(-0.2, 0.24, u)); foeWard.hold(true, dt, { eye, quat: look });
        if (d.t >= d.T) foeSet();
      }
      foe.wardWait = Math.max(0, foe.wardWait - dt); foe.slashWait = Math.max(0, (foe.slashWait ?? 0) - dt); foe.earthWait = Math.max(0, (foe.earthWait ?? 0) - dt); foeWard?.update(dt, realDt); foeEarth?.update(dt, realDt);
      // (he gave up the Explosion or the sun he was gathering, to get out of something's way: it comes to nothing)
      if (!net && own.blast === 'foe' && foe.plan?.kind !== 'blast' && blast.phase === 'gather') { blast.cancel(); own.blast = null; }
      if (!net && own.sun === 'foe' && foe.plan?.kind !== 'sun' && (zenith.phase === 'form' || zenith.phase === 'rise' || zenith.phase === 'aloft')) { zenith.drop(); own.sun = null; }
      foeCleave?.update(realDt);
      foeVermilion?.update(dt, realDt, camera.position);
      if (foeSmite) { if (foeSmite.busy) { const y = foe.w.yaw; smTip.set(foe.feet.x + Math.sin(y) * 0.35, foe.feet.y + 2.4, foe.feet.z + Math.cos(y) * 0.35); smGrip.set(foe.feet.x + Math.sin(y) * 0.3, foe.feet.y + 1.6, foe.feet.z + Math.cos(y) * 0.3); foeSmite.who(foe.feet, smTip, smGrip); } foeSmite.update(dt, realDt); }
      if (foeGaze) { if (foeGaze.busy) foeGaze.who(foe.feet); foeGaze.update(dt, realDt, camera, true); }
      if (!net && gaze) { const k = slowUnder(gaze, foe); if (k < 1) { mind.inp.move.x *= k; mind.inp.move.y *= k; } }
      if (foe.hold >= 0 && foe.plan?.kind === 'constellation') { const u = foe.hold / foe.plan.until; eye.set(foe.feet.x, foe.feet.y + 1.66, foe.feet.z); foeConstellation.brushTo(Math.sin(u * Math.PI * 3) * 0.45, Math.cos(u * Math.PI * 2.3) * 0.28); foeConstellation.hold(true, dt, zFrame, chest(you, tmp)); }
      // (he gave up what he was drawing, to get out of something's way: its circles go out)
      if (!net && foe.hold < 0 && foeConstellation?.phase === 'draw') foeConstellation.drop();
      foeConstellation?.update(realDt);
      if (foe.hold >= 0 && foe.plan?.kind === 'cleave') { const pl = foe.plan, u = Math.min(1, foe.hold / F.cleave.least); tB.copy(pl.p0).lerp(pl.p1, u); showTell(pl.p0, tB.clone()); if (R() < 40 * dt) sparks(tB, [1, 0.5, 0.4], 2, 1.5); } else if (!net) tell.visible = false;
      // (his dash, and the glide it leaves him in: as theirs, main.js `gustOn`)
      if (foe.dashT > 0) {
        const D = RULES.dash, sp = (foe.dashFar / D.takes) * 3 * (foe.dashT / D.takes) ** 2, f = w.feet;
        w.shove(foe.dashDir.x * sp * dt, foe.dashDir.z * sp * dt); f.y += foe.dashUp * sp * dt; w.vel.y = 0; w.hang = true;
        if (foe.dashUp > 0) w.grounded = false;
        for (let q = Math.max(2, sp * dt * 5); q > 0; q--) fx.spawn({ kind: 3, x: f.x + rnd(0.25), y: f.y + 0.25 + 1.5 * R(), z: f.z + rnd(0.25), vx: foe.dashDir.x * 2 + rnd(0.6), vy: rnd(0.6), vz: foe.dashDir.z * 2 + rnd(0.6), life: 0.45 + 0.4 * R(), size: [0.14, 0.03], colour: [1, 0.75, 0.95] });
        foe.dashT -= dt;
        if (foe.dashT <= 0) { w.vel.x += foe.dashDir.x * D.carry; w.vel.z += foe.dashDir.z * D.carry; w.vel.y = foe.dashUp > 0 ? 2.2 : 1.8; w.grounded = false; w.hang = false; foe.glide = F.dash.glide; }
      }
      if (foe.glide > 0) {
        foe.glide = Math.max(0, foe.glide - dt);
        if (w.grounded && foe.glide < F.dash.glide - 0.15) foe.glide = 0;
        else { const k = foe.glide / F.dash.glide; w.vel.y = Math.max(w.vel.y, -1.4 - 1.2 * (1 - k)); w.shove(foe.dashDir.x * 7 * k * dt, foe.dashDir.z * 7 * k * dt); }
      }
      if (!net) w.update(dt, mind.inp);
      const rs = net ? their.s : null, rCast = Boolean(rs && (rs.c || their.zb || their.blast || their.sun || rs.ch > 0.02));
      const charge = net ? (rCast ? Math.max(0.3, rs.ch ?? 0) : 0) : foe.hold >= 0 ? clamp(foe.hold / F.cleave.least, 0, 1) : 0;
      other.body.visible = true; showMark();
      other.drive({ x: w.feet.x, y: w.feet.y, z: w.feet.z, yaw: w.yaw, vx: w.vel.x, vz: w.vel.z, grounded: w.grounded, circle: foe.draws ? 0.6 : foe.hold >= 0 || rCast ? 0.25 + 0.75 * charge : 0, kick: foe.kick, pour: false, colour: foe.draws ? '#ff8ae6' : foe.plan?.kind === 'constellation' || their.zb ? '#e9a8ff' : '#fff1c9', power: foe.hold >= 0 || rCast ? 1.2 + 1.4 * charge : 0.6, struck: foe.struck, dead: foe.dead ? 1 : 0 });
    },
  };
  return api;
}
