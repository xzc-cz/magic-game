// Sound. Every sound here is built from layers at the moment it is wanted. The first spells, footsteps and the place
// have a part made in code: tones, noise shaped by filters, and the room they are heard in. Over those, where the
// files are there, go recordings (public/audio, cut by tools/sounds.mjs; a game without them still sounds, thinner).
// Menu and basic duel cues have small generated fallbacks when their recordings are absent.
//
// What everything passes through, in order: the world's sounds are mixed, hushed for the instant a blast lands,
// dulled as ears are after one, pressed so that nothing clips, and let out. Two rooms are sent to: the air round
// about (a short wide tail) and the hills (the same sound come back late and dull).
//
// Nothing here is timed by the page's clock. A sound is asked for at a time on the sound card's own clock, so that
// what belongs together lands together whatever the frame rate; and the same code can be run with no sound card at
// all, as fast as it will go, to write down what would have been heard (`offline`, for films of the game).
import { FALL, HEIGHTS } from './blast.js';
import { SHUT } from './hole.js';
import { BOB } from './player.js';
import { SITES } from './structures.js';

// The rate the sound is made at. A sound card may run at another (44.1 kHz is common, a headset on a call far lower):
// the browser is asked for this one all the same and converts, so it sounds as it was made. If it will not, the
// sound is made at whatever rate it gives: everything written by hand below is written at the context's own rate,
// which a convolver insists on.
const WANTED = 48000;
// the six notes the circles of a blast are written to, lowest circle first
const NOTES = [110.0, 130.81, 146.83, 164.81, 196.0, 220.0];
const RECORDINGS = 'audio/';


// The Cleave's cut is heard from this far into what it sounded like (s, from the moment it is let go): chosen by
// ear, by him, 1.82. By then the blade, the steel and the ring are over and the blow has landed: what is left is the
// long low sound of what was cut (`cuthit`, begun CUT_HIT in), and so that is what is played, from that far into
// itself, as the cut is let go. `&cutfrom=` in the address tries another; 0 is the whole of it, as it was.
const CUT_HIT = 0.35, CUT_FROM = (() => { const v = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('cutfrom') : null; return v === null || !Number.isFinite(Number(v)) ? 1.82 : Math.max(0, Number(v)); })();

export function createSound({ offline = 0 } = {}) {
  const AC = window.AudioContext ?? window.webkitAudioContext;
  let ctx;
  if (offline) ctx = new OfflineAudioContext(2, Math.ceil(offline * WANTED), WANTED);
  else { try { ctx = new AC({ latencyHint: 'interactive', sampleRate: WANTED }); } catch { ctx = new AC({ latencyHint: 'interactive' }); } }
  const RATE = ctx.sampleRate;
  const t = () => ctx.currentTime;
  const R = Math.random;
  const G = (v = 1) => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const F = (type, f, q = 0.7) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
  const O = (type, f) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; return o; };
  const P = (pan = 0) => { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); return p; };
  /** Joins them in a row; gives back the last. */
  const chain = (...nodes) => { for (let i = 0; i < nodes.length - 1; i++) nodes[i].connect(nodes[i + 1]); return nodes[nodes.length - 1]; };
  /** A value over time: [[seconds after `at`, value], ...], in straight lines, or falling away as sounds do (`curve`). */
  const env = (param, at, points, curve = false) => {
    param.cancelScheduledValues(at);
    param.setValueAtTime(points[0][1], at + points[0][0]);
    for (let i = 1; i < points.length; i++) {
      if (curve && points[i][1] > 0 && points[i - 1][1] > 0) param.exponentialRampToValueAtTime(points[i][1], at + points[i][0]);
      else param.linearRampToValueAtTime(points[i][1], at + points[i][0]);
    }
  };

  // ---- what everything passes through
  const mix = G(1), hush = G(1), ears = F('lowpass', 20000, 0.5), pre = G(0.5), press = ctx.createDynamicsCompressor(), soft = ctx.createWaveShaper(), out = G(0.9);
  Object.assign(press.threshold, { value: -6 }); Object.assign(press.knee, { value: 6 }); Object.assign(press.ratio, { value: 8 }); Object.assign(press.attack, { value: 0.003 }); Object.assign(press.release, { value: 0.3 });
  soft.curve = Float32Array.from({ length: 2049 }, (_, i) => Math.tanh(((i - 1024) / 1024) * 1.5) / Math.tanh(1.5));
  soft.oversample = '2x';
  chain(mix, hush, ears, pre, press, soft, out, ctx.destination);
  // (a way in for the Gaze's blasts (music.js): not hushed with the world, since they are what it is hushed for; pressed with everything else, so that the two together cannot clip)
  const blastIn = G(0.5); blastIn.connect(press);
  // (the ringing of ears is not dulled with the rest: it is inside the head)
  const ringing = G(1); ringing.connect(pre);
  // (what tells you a spell has landed is inside the head too, and louder things do not press it down; the world
  // steps back for the moment of it: `duck`)
  // (it has a squeeze of its own, so that its parts together never go over; and with the world stepped back, the two never do)
  const head = G(1), headPress = ctx.createDynamicsCompressor(), headSoft = ctx.createWaveShaper();
  Object.assign(headPress.threshold, { value: -10 }); Object.assign(headPress.knee, { value: 4 }); Object.assign(headPress.ratio, { value: 10 }); Object.assign(headPress.attack, { value: 0.002 }); Object.assign(headPress.release, { value: 0.15 });
  headSoft.curve = Float32Array.from({ length: 2049 }, (_, i) => Math.tanh(((i - 1024) / 1024) * 1.5) / Math.tanh(1.5));
  const headOut = G(0.6);
  chain(head, headPress, headSoft, headOut, ctx.destination);
  // (a menu's sounds are nobody's and nowhere: they are heard as they are, whatever the world is doing)
  const ui = G(1); ui.connect(ctx.destination);
  const duck = (at, to, lasts) => env(hush.gain, at, [[0, 1], [0.012, to], [lasts * 0.55, to], [lasts, 1]]);
  // (what is always there, wind and the like, steps back for what is loud)
  const beds = G(1); beds.connect(mix);

  // the air round about: a burst of noise dying away, duller as it dies, with a few early returns
  const room = ctx.createConvolver(), roomIn = G(1);
  {
    const n = Math.floor(RATE * 3.2), b = ctx.createBuffer(2, n, RATE);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c); let lp = 0;
      for (let i = 0; i < n; i++) { const s = i / RATE; lp += (0.03 + 0.55 * Math.exp(-s * 1.6)) * (R() * 2 - 1 - lp); d[i] = lp * Math.exp(-s * 2.1) * Math.min(1, s / 0.01); }
      for (let k = 0; k < 7; k++) { const at = Math.floor(RATE * (0.018 + 0.14 * R())); d[at] += (R() < 0.5 ? -1 : 1) * (0.9 - 0.08 * k); }
    }
    room.buffer = b;
  }
  chain(roomIn, room, G(0.8), mix);
  // the hills: it comes back, late and dull, and comes back again fainter
  const hillsIn = G(1), far = ctx.createDelay(2), farLow = F('lowpass', 1250, 0.5);
  far.delayTime.value = 0.71;
  chain(hillsIn, far, farLow, G(0.85), mix); chain(farLow, G(0.34), far);

  // ---- what sounds are made of
  const noises = {};
  for (const kind of ['white', 'pink', 'brown']) {
    const n = Math.floor(RATE * 3), b = ctx.createBuffer(2, n, RATE);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c); let b0 = 0, b1 = 0, b2 = 0, last = 0;
      for (let i = 0; i < n; i++) {
        const w = R() * 2 - 1;
        if (kind === 'white') d[i] = w;
        else if (kind === 'pink') { b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.24; }
        else { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2; }
      }
    }
    noises[kind] = b;
  }
  const noise = (kind, at, until) => { const s = ctx.createBufferSource(); s.buffer = noises[kind]; s.loop = true; s.start(at, R() * 2.5); if (until) s.stop(until); return s; };
  // a click with a little body: an ember, a grain of what falls
  const grain = ctx.createBuffer(1, Math.floor(RATE * 0.04), RATE);
  { const d = grain.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (R() * 2 - 1) * Math.exp(-i / (RATE * 0.006)); }
  /** A slow uneven swell on a level: so that what burns and what rumbles is never still. */
  const waver = (node, at, until, rates, depth) => { for (const r of rates) { const l = O('sine', r * (0.9 + 0.2 * R())); chain(l, G(depth / rates.length), node.gain); l.start(at); if (until) l.stop(until); } };
  /** Where a sound goes: the world, and how much of it to the air and to the hills. */
  const send = (node, { air = 0, hills = 0, to = mix } = {}) => { node.connect(to); if (air) chain(node, G(air), roomIn); if (hills) chain(node, G(hills), hillsIn); return node; };

  // ---- recordings
  const buffers = {};
  // Short cues for a fresh remix. They are intentionally small and local; recorded layers still take priority.
  function fillFallback(name, duration, pitch, hiss = 0.25, onset = 0) {
    if (buffers[name]) return;
    const b = ctx.createBuffer(1, Math.ceil(duration * RATE), RATE), data = b.getChannelData(0);
    let seed = [...name].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 19), low = 0;
    for (let i = 0; i < data.length; i++) {
      const s = i / RATE - onset;
      if (s < 0) continue;
      const fall = Math.exp(-s * (name === 'leaf' || name === 'glint' ? 7 : 12) / (duration - onset));
      seed = (1664525 * seed + 1013904223) >>> 0;
      low += (seed / 2147483648 - 1 - low) * 0.2;
      const tone = Math.sin(2 * Math.PI * (pitch * s + pitch * 0.16 * s * s));
      data[i] = (tone * (1 - hiss) + low * hiss) * fall * Math.min(1, s * 250) * 0.35;
    }
    buffers[name] = b;
  }
  let loaded = false, announcing = null;
  const ANNOUNCED = ['round-1', 'round-2', 'round-3', 'final-round', 'fight', 'you-win', 'you-lose'];
  const ready = (async () => {
    let names = [];
    // (?bare: as a copy of the repo sounds, with no recordings)
    if (!new URLSearchParams(location.search).has('bare')) try { const r = await fetch(`${RECORDINGS}manifest.json`); if (r.ok) names = await r.json(); } catch { /* none: all of it is made here */ }
    await Promise.all(names.map(async (name) => {
      try { const r = await fetch(`${RECORDINGS}${name}.ogg`); if (r.ok) buffers[name] = await ctx.decodeAudioData(await r.arrayBuffer()); } catch { /* that one is done without */ }
    }));
    // (Doom's spoken lines, public/voice: made for this game with a voice model, so they are its own and in its repo)
    await Promise.all(['doomword', 'doomsay-1', 'doomsay-2', 'doomsay-3', 'doomsay-5', 'doomsay-7', 'doomsay-8', ...[0, 1, 2, 3, 4, 5, 6, 7].map((k) => `doomyell-${k}`)].map(async (name) => { try { const r = await fetch(`voice/${name}.ogg`); if (r.ok) buffers[name] = await ctx.decodeAudioData(await r.arrayBuffer()); } catch { /* that line is not heard */ } }));
    // (the duel's announcer, public/voice: Kenney's Voiceover Pack: Fighter, CC0)
    await Promise.all(ANNOUNCED.map(async (name) => { try { const r = await fetch(`voice/announce-${name}.ogg`); if (r.ok) buffers[`announce-${name}`] = await ctx.decodeAudioData(await r.arrayBuffer()); } catch { /* that line is not heard */ } }));
    await Promise.all([1, 2, 3, 4, 5].map(async (i) => { try { const r = await fetch(`sfx/step${i}.ogg`); if (r.ok) buffers[`free${i}`] = await ctx.decodeAudioData(await r.arrayBuffer()); } catch { /* none */ } }));
    for (const [name, duration, pitch, hiss, onset] of [
      ['page', .18, 680, .85], ['leaf', .55, 370, .75], ['click', .09, 880, .45],
      ['bubbles', .38, 560, .3], ['balafon', .62, 392, .05],
      ['zap', .32, 210, .5], ['crack', .25, 155, .85], ['thunder', 1.1, 62, .9],
      ['snap', .13, 390, .7], ['hit', .34, 145, .7], ['thump', .5, 78, .7],
      ['slain', .9, 94, .6], ['struck', .52, 110, .75],
      ['wardup', .5, 420, .35], ['wardhit', .48, 200, .7], ['wardzap', .38, 320, .55],
      ['rockup', .75, 95, .85], ['rockhit', .45, 105, .85], ['rockbreak', .85, 88, .9],
      ['glint', 3.1, 660, .12], ['slash', .55, 350, .8], ['shing', .7, 920, .3],
      ['clang', .6, 540, .5], ['bladering', 1.6, 720, .25],
      ['cuthit', 2.6, 85, .78, 1.45], ['swoosh', .75, 180, .9],
      ['surge', 1.4, 125, .85], ['ice', .8, 750, .65], ['splash', .7, 210, .9],
    ]) fillFallback(name, duration, pitch, hiss, onset);
    // (turned round now, not in the middle of a spell)
    // (said once, where an agent or a person looking will see it; not an error)
    if (!names.length) console.info('Sound: using generated cues where available. MISSING_ASSETS.md describes optional recorded layers.');
    for (const name of ['slam', 'deep', 'boom', 'far', 'tail']) turned(name);
    loaded = true;
    bedsBegin();
  })();
  const back = {};
  /** A recording turned round, so that it swells to where it began. */
  const turned = (name) => {
    const b = buffers[name];
    if (!b) return null;
    if (!back[name]) { const r = ctx.createBuffer(b.numberOfChannels, b.length, b.sampleRate); for (let c = 0; c < b.numberOfChannels; c++) r.getChannelData(c).set(Float32Array.from(b.getChannelData(c)).reverse()); back[name] = r; }
    return back[name];
  };
  /** Plays a recording, if it is there. */
  function play(name, { at = t(), gain = 1, rate = 1, pan = 0, low = 0, air = 0, hills = 0, to = mix, loop = false, fadeIn = 0, shape = null, rev = false, from = 0, bend = null, high = 0 } = {}) {
    const b = rev ? turned(name) : buffers[name];
    if (!b) return null;
    const s = ctx.createBufferSource(), g = G(gain);
    s.buffer = b; s.playbackRate.value = rate; s.loop = loop;
    if (fadeIn) env(g.gain, at, [[0, 0], [fadeIn, gain]]);
    // (`shape`: how its level goes, as parts of `gain` over seconds, falling away as sounds do)
    if (shape) env(g.gain, at, shape.map(([s, v]) => [s, Math.max(v * gain, 0.0001)]), true);
    // (`low`: nothing above this is let through; `high`: nothing below)
    const cut = low ? chain(s, F('lowpass', low, 0.5)) : s;
    send(chain(high ? chain(cut, F('highpass', high, 0.5)) : cut, g, P(pan)), { air, hills, to });
    // (`bend`: [how many times slower it ends, over how many seconds]: as a record does when its power is cut)
    if (bend) env(s.playbackRate, at, [[0, rate], [bend[1], rate / bend[0]]], true);
    s.start(at, loop ? R() * b.duration : from);
    s.level = g;
    return s;
  }

  // ---- who hears
  const eye = { x: 0, y: 0, z: 0, rx: 1, rz: 0 };
  /** How a place is heard from where they stand: how far, how much to one side, and how near (1 beside them, 0 far off). */
  function hear(p) {
    const dx = p.x - eye.x, dz = p.z - eye.z, d = Math.hypot(dx, dz);
    return { d, pan: d > 0.5 ? ((dx * eye.rx + dz * eye.rz) / d) * Math.min(1, d / 8) : 0, near: Math.max(0, 1 - d / 110) };
  }

  // ---- what is always there: wind over open ground
  function bedsBegin() {
    const at = t(), low = F('lowpass', 420, 0.6), g = G(0.04);
    chain(noise('pink', at), low, g, beds);
    const l = O('sine', 0.07); chain(l, G(170), low.frequency); l.start(at);
    waver(g, at, undefined, [0.11, 0.23], 0.03);
    play('wind', { at, gain: 0.45, loop: true, to: beds, fadeIn: 2 });
  }

  // ---- the blast
  // While it is gathered: a low drone that climbs and opens and begins to shake and tear, the ground under it, a beat
  // that quickens, tones and hiss climbing, air drawn in, light gathering high up, and a stroke of magic as each
  // circle is written. As it falls: all of that snatched away, one falling line, the
  // circles ringing as the spark passes them. Then nothing at all, for as long as the picture is ink. Then the blast.
  let gathering = null;
  const shaper = (hard) => { const w = ctx.createWaveShaper(); w.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh(((i - 512) / 512) * hard)); return w; };
  /** A level that rises and falls with no edge to it: nothing at `at`, `peak` part-way, nothing again `lasts` later. */
  const swell = (param, at, lasts, peak, lean = 1) => param.setValueCurveAtTime(Float32Array.from({ length: 48 }, (_, i) => peak * Math.sin(Math.PI * (i / 47) ** lean) ** 2), at, lasts);
  /** A circle written: a swish of air drawn round in a ring, with a thin high note sliding up inside it and glints after. Nothing is struck. Each is bigger than the last. */
  function seal(i, at, scale = 1, plain = false) {
    const f = NOTES[i], k = 1 + 0.12 * i, lasts = 0.6 + 0.05 * i, big = (0.28 + 0.13 * i) * scale, side = i % 2 ? 1 : -1, bus = G(big), pan = P(0);
    // (it goes round: from one side across to the other)
    env(pan.pan, at, [[0, -0.75 * side], [lasts, 0.75 * side]]);
    send(chain(bus, pan), { air: 0.6 });
    // the swish: its pitch goes up and comes down as it passes, and it is doubled against itself a hair late, which is
    // what makes air sound swept and not merely blown
    const band = F('bandpass', 500 * k, 1.1), e = G(0), late = ctx.createDelay(0.02);
    env(band.frequency, at, [[0, 500 * k], [lasts * 0.55, 3800 * k], [lasts, 1500 * k]], true);
    env(late.delayTime, at, [[0, 0.006], [lasts * 0.6, 0.0012], [lasts, 0.004]]);
    swell(e.gain, at, lasts, 0.9, 0.8);
    chain(noise('white', at, at + lasts + 0.05), band, e, bus); chain(band, late, e);
    // the breath on top of it
    const airE = G(0);
    swell(airE.gain, at + 0.04, lasts, 0.3, 0.7);
    chain(noise('white', at, at + lasts + 0.1), F('highpass', 6000), airE, bus);
    // a note inside it, high and thin, sliding up: what makes it magic and not wind
    if (!plain) {
    const toneE = G(0);
    swell(toneE.gain, at, lasts * 1.5, 0.07, 0.6);
    for (const ratio of [8, 12.02, 16, 24.05]) { const o = O('sine', f * ratio); env(o.detune, at, [[0, -250], [lasts * 1.5, 150]]); chain(o, toneE); o.start(at); o.stop(at + lasts * 1.5 + 0.02); }
    chain(toneE, bus); chain(toneE, G(1.5), roomIn);
    // glints, climbing, scattered to either side
    for (let g = 0; g < 9; g++) {
      const when = at + lasts * (0.25 + 0.1 * g) + 0.02 * R(), o = O('sine', f * (16 + 3 * g)), pe = G(0);
      env(pe.gain, when, [[0, 0.0001], [0.004, 0.05 * big], [0.08, 0.0001]], true);
      send(chain(o, pe, P(R() * 1.6 - 0.8)), { air: 0.9 }); o.start(when); o.stop(when + 0.09);
    }
    }
    // and under it a swell too low to have an edge
    const lo = O('sine', 52), loE = G(0);
    env(lo.frequency, at, [[0, 52], [lasts, 74]], true); swell(loE.gain, at, lasts * 1.2, 0.25, 0.9);
    chain(lo, loE, bus); lo.start(at); lo.stop(at + lasts * 1.2 + 0.02);
  }
  /** One beat of what quickens under it. */
  function pulse(when, c, to) {
    const o = O('sine', 78), e = G(0);
    env(o.frequency, when, [[0, 78], [0.12, 38]], true); env(e.gain, when, [[0, 0.0001], [0.005, 0.1 + 1.15 * c], [0.16, 0.0001]], true);
    chain(o, e, to); o.start(when); o.stop(when + 0.18);
  }
  function begin() {
    if (gathering) stop(gathering, 0.05);
    const at = t(), bus = G(0), low = F('lowpass', 90, 2.5), shake = G(1), lfo = O('sine', 2.5), depth = G(0), stuff = [];
    const oscs = [['sawtooth', 41.2, 0.5], ['sawtooth', 41.5, 0.5], ['square', 82.1, 0.2], ['sine', 41.2, 0.9], ['sawtooth', 61.7, 0.22]].map(([type, f, level]) => { const o = O(type, f); chain(o, G(level), low); o.start(at); return o; });
    // (the drone is pushed harder and harder into something that tears it)
    const droneG = G(0.03), push = G(1);
    chain(low, shake, push, shaper(2), droneG, bus); chain(lfo, depth, shake.gain); lfo.start(at);
    // tones that climb two octaves while it gathers, and a hiss that climbs with them
    const riseF = F('bandpass', 300, 1.2), riseG = G(0);
    const rise = [[110, 0.5], [110.7, 0.5], [165.3, 0.3], [220.4, 0.25]].map(([f, level]) => { const o = O('sawtooth', f); chain(o, G(level), riseF); o.start(at); return o; });
    chain(riseF, riseG, bus);
    const whineG = G(0), whine = [['sine', 520, 0.6], ['sawtooth', 523, 0.1], ['sine', 782, 0.3]].map(([type, f, level]) => { const o = O(type, f); chain(o, G(level), whineG); o.start(at); return o; });
    chain(whineG, bus); chain(whineG, G(0.6), roomIn);
    const roarF = F('lowpass', 200, 0.7), roarG = G(0), roar = noise('pink', at);
    chain(roar, roarF, roarG, bus);
    const hissF = F('highpass', 1200), hissG = G(0), hiss = noise('white', at);
    chain(hiss, hissF, hissG, bus);
    const air = noise('pink', at), band = F('bandpass', 250, 0.9), airG = G(0);
    chain(air, band, airG, bus);
    // the ground under it
    const quakeG = G(0), quake = play('quake', { at, loop: true, low: 240, to: quakeG });
    quakeG.connect(bus);
    const high = G(0);
    for (const ratio of [1, 1.26, 1.5, 1.89, 2.52]) {
      const o = O('sine', 1568 * ratio * (1 + (R() - 0.5) * 0.01)), g = G(0.2), l = O('sine', 0.7 + 2.3 * R());
      chain(l, G(0.2), g.gain); chain(o, g, high); o.start(at); l.start(at); stuff.push(o, l);
    }
    chain(high, bus); chain(high, G(1.6), roomIn);
    send(bus, { air: 0.3 });
    bus.gain.setTargetAtTime(0.9, at, 0.08);
    gathering = { whine, whineG, roarF, roarG, bus, low, lfo, depth, band, airG, high, oscs, drone: shake, droneG, push, rise, riseF, riseG, hissF, hissG, quakeG, beat: at + 0.3, stuff: [...oscs, ...rise, ...whine, roar, lfo, air, hiss, ...(quake ? [quake] : []), ...stuff], written: 0 };
  }
  function stop(v, over) { const at = t(); v.bus.gain.cancelScheduledValues(at); v.bus.gain.setTargetAtTime(0, at, over / 3); for (const s of v.stuff) s.stop(at + over * 2 + 0.05); }
  function charge(c) {
    const v = gathering, at = t(), k = 0.06;
    for (const o of v.oscs) o.detune.setTargetAtTime(1200 * c ** 1.6, at, k);
    v.low.frequency.setTargetAtTime(90 + 2600 * c * c, at, k); v.droneG.gain.setTargetAtTime(0.03 + 0.44 * c ** 1.6, at, k); v.push.gain.setTargetAtTime(1 + 3 * c, at, k);
    v.lfo.frequency.setTargetAtTime(2.5 + 15 * c * c, at, k); v.depth.gain.setTargetAtTime(0.5 * c, at, k);
    for (const o of v.rise) o.detune.setTargetAtTime(2400 * c ** 1.5, at, k);
    v.riseF.frequency.setTargetAtTime(300 + 3400 * c ** 1.5, at, k); v.riseG.gain.setTargetAtTime(0.26 * c * c, at, k);
    v.hissF.frequency.setTargetAtTime(1200 + 5200 * c, at, k); v.hissG.gain.setTargetAtTime(0.13 * c ** 3, at, k);
    v.band.frequency.setTargetAtTime(250 + 3200 * c ** 1.5, at, k); v.airG.gain.setTargetAtTime(0.6 * c * c, at, k);
    v.quakeG.gain.setTargetAtTime(1.4 * c ** 2, at, k);
    for (const o of v.whine) o.detune.setTargetAtTime(3600 * c ** 1.3, at, k);
    v.whineG.gain.setTargetAtTime(0.11 * c ** 3, at, k);
    v.roarF.frequency.setTargetAtTime(200 + 5200 * c * c, at, k); v.roarG.gain.setTargetAtTime(0.6 * c * c, at, k);
    // (and in the last of it, all of it surges)
    v.bus.gain.setTargetAtTime(0.9 * (1 + 0.45 * c ** 8), at, k); pre.gain.setTargetAtTime(0.5 + 0.22 * c ** 6, at, k);
    v.high.gain.setTargetAtTime(0.08 * c, at, k);
    // (a beat under it, twice a second at first, a roll of fifteen a second when it is full)
    while (v.beat <= at + 0.03) { pulse(Math.max(v.beat, at), c, v.bus); v.beat += Math.max(0.065, 0.5 - 0.45 * c); }
    // (each circle is struck as it begins to be written: blast.js writes them by the same rule)
    while (v.written < NOTES.length && c * (HEIGHTS.length + 0.7) - v.written > 0.05) seal(v.written++, at);
    beds.gain.setTargetAtTime(1 - 0.85 * c, at, 0.2);
  }
  function cancel() {
    const v = gathering, at = t();
    if (!v) return;
    for (const o of v.oscs) o.detune.setTargetAtTime(-700, at, 0.15);
    stop(v, 0.4); gathering = null;
    pre.gain.setTargetAtTime(0.5, at, 0.1);
    beds.gain.setTargetAtTime(1, at, 0.6);
  }
  function fall() {
    const v = gathering, at = t();
    if (v) {
      v.drone.gain.cancelScheduledValues(at); v.drone.gain.setTargetAtTime(0, at, 0.012); v.depth.gain.setTargetAtTime(0, at, 0.01); v.high.gain.setTargetAtTime(0, at, 0.02);
      v.bus.gain.cancelScheduledValues(at); v.bus.gain.setTargetAtTime(0.9, at, 0.02); pre.gain.setTargetAtTime(0.5, at, 0.02); v.whineG.gain.setTargetAtTime(0, at, 0.015); v.roarG.gain.setTargetAtTime(0, at, 0.015);
      v.riseG.gain.setTargetAtTime(0, at, 0.015); v.quakeG.gain.setTargetAtTime(0, at, 0.02); v.hissG.gain.setTargetAtTime(0.3, at, 0.03);
      v.airG.gain.setTargetAtTime(0.95, at, 0.03); v.band.frequency.cancelScheduledValues(at); v.band.frequency.setTargetAtTime(7500, at, 0.09);
      for (const s of v.stuff) s.stop(at + FALL + 0.05);
      gathering = null;
    }
    // the spark coming down
    const zip = G(0); send(zip, { air: 0.4 });
    for (const [type, octave, level] of [['sine', 1, 0.2], ['triangle', 0.5, 0.1]]) { const o = O(type, 5200 * octave); env(o.frequency, at, [[0, 5200 * octave], [FALL, 230 * octave]], true); chain(o, G(level), zip); o.start(at); o.stop(at + FALL + 0.02); }
    env(zip.gain, at, [[0, 0.5], [FALL, 1.3], [FALL + 0.015, 0]]);
    // each circle rings like glass as it is passed, the highest first
    const top = HEIGHTS[HEIGHTS.length - 1];
    HEIGHTS.forEach((h, i) => {
      const when = at + (1 - h / top) * FALL, e = G(0);
      env(e.gain, when, [[0, 0.0001], [0.003, 0.2], [0.13, 0.0001]], true);
      for (const ratio of [4, 11.04]) { const o = O('sine', NOTES[i] * ratio); chain(o, e); o.start(when); o.stop(when + 0.15); }
      send(chain(e, P(i % 2 ? -0.3 : 0.3)), { air: 0.6 });
    });
  }
  function impact(place) {
    const at = t(), { d, pan, near } = hear(place), level = 0.3 + 0.7 * near;
    // (it is seen before it is heard, by as long as sound takes to come: and until it comes there is nothing)
    const tb = at + 0.14 + Math.min(d / 343, 0.2), recorded = Boolean(buffers.boom);
    env(hush.gain, at, [[0, 1], [0.006, 0], [tb - at - 0.004, 0], [tb - at, 1]]);
    // ears: open for the crack, then dulled, and a long while clearing; and they ring
    const dull = 20000 * (2000 / 20000) ** Math.min(1, near * 1.1);
    env(ears.frequency, tb, [[0, 20000], [0.1, 20000], [0.45, dull], [1.2, dull], [5, 20000]], true);
    const ring = G(0);
    for (const f of [5900, 6035]) { const o = O('sine', f); chain(o, ring); o.start(tb); o.stop(tb + 6.6); }
    env(ring.gain, tb, [[0, 0.0001], [0.4, 0.022 * near * near + 0.0001], [6.5, 0.0001]], true);
    ring.connect(ringing);
    env(beds.gain, tb, [[0, 0.08], [2.5, 0.08], [10, 1]]);

    // everything of the blast's body goes through this: its low end lifted
    const body = G(1), shelf = F('lowshelf', 130);
    shelf.gain.value = 10; chain(body, shelf, mix);
    // (for its first seconds everything is pushed past what the press will pass cleanly: as loud things are when they are too loud)
    env(pre.gain, tb, [[0, 0.5], [0.004, 0.95], [1.4, 0.95], [5.5, 0.5]]);
    // the crack: twice, a breath apart
    for (const [after, lasts, cut, amount] of [[0, 0.11, 1200, 1], [0.045, 0.17, 700, 0.6]]) {
      const e = G(0);
      env(e.gain, tb + after, [[0, amount * level], [lasts, 0.0001]], true);
      send(chain(noise('white', tb + after, tb + after + lasts + 0.02), F('highpass', cut), e, P(pan * 0.6)), { air: 0.35, hills: 0.6 });
    }
    // the body, made here: a roar of noise that closes down as it dies
    {
      const low = F('lowpass', 4200, 0.6), e = G(0);
      env(low.frequency, tb, [[0, 4200], [1.5, 170]], true); env(e.gain, tb, [[0, (recorded ? 0.5 : 1.15) * level], [3.6, 0.0001]], true);
      send(chain(noise('pink', tb, tb + 3.7), low, e), { air: 0.3, hills: 0.7, to: body });
    }
    // under it: a note that drops out of hearing, pushed hard enough to be heard on small speakers too; and a thump
    {
      const o = O('sine', 86), e = G(0);
      env(o.frequency, tb, [[0, 86], [0.5, 30]], true); env(e.gain, tb, [[0, 0.0001], [0.008, 1.5], [6, 0.0001]], true);
      chain(o, e, shaper(2.6), G(1.0 * level), mix); o.start(tb); o.stop(tb + 6.1);
      // (a second, lower and slower, that is felt more than heard)
      const o2 = O('sine', 52), e2 = G(0);
      env(o2.frequency, tb, [[0, 52], [1.4, 24]], true); env(e2.gain, tb, [[0, 0.0001], [0.02, 1.3], [7.5, 0.0001]], true);
      chain(o2, e2, shaper(2.2), G(0.9 * level), mix); o2.start(tb); o2.stop(tb + 7.6);
      const th = O('triangle', 140), te = G(0);
      env(th.frequency, tb, [[0, 140], [0.18, 48]], true); env(te.gain, tb, [[0, 1.0 * level], [0.36, 0.0001]], true);
      chain(th, te, mix); th.start(tb); th.stop(tb + 0.4);
      // (and a growl an octave up from the floor, shuddering, for speakers that have no floor)
      const growl = F('lowpass', 210, 1), ge = G(0), gw = G(1);
      waver(gw, tb, tb + 2.6, [11, 7.3], 0.9);
      env(ge.gain, tb, [[0, 0.0001], [0.01, 0.6 * level], [2.5, 0.0001]], true);
      for (const f of [55, 55.7, 82.4]) { const g = O('sawtooth', f); chain(g, growl); g.start(tb); g.stop(tb + 2.6); }
      chain(growl, gw, ge, mix);
    }
    // the ground going on shaking, and the fire's own roar: neither of them steady
    {
      const wob = G(1), e = G(0);
      waver(wob, tb, tb + 8.2, [2.7, 4.3, 0.8], 0.6);
      env(e.gain, tb, [[0, 0.0001], [0.1, 1.0 * level], [2.5, 0.42 * level], [5, 0.12 * level], [7.9, 0.012 * level], [8.15, 0.0001]], true);
      chain(noise('brown', tb, tb + 8.2), F('lowpass', 150, 0.7), wob, e, mix);
      const wob2 = G(1), e2 = G(0);
      waver(wob2, tb, tb + 6.2, [5.3, 0.9, 8.1], 0.55);
      env(e2.gain, tb, [[0, 0.0001], [0.25, 0.4 * level], [2.5, 0.06 * level], [6, 0.0001]], true);
      send(chain(noise('pink', tb, tb + 6.2), F('bandpass', 340, 0.6), wob2, e2, P(pan * 0.5)), { air: 0.3 });
    }
    // recordings over all that: the blast close, its weight, what rolls on, the fire, and the hills' answer
    play('boom', { at: tb, gain: 1.0 * level, rate: 0.8, pan: pan * 0.4, air: 0.35, hills: 0.5, to: body });
    play('deep', { at: tb, gain: 1.0 * level, rate: 0.66, to: body });
    play('dark', { at: tb, gain: 0.9 * level, rate: 0.7, to: body });
    play('slam', { at: tb, gain: 0.9 * level, rate: 0.5, air: 0.3, to: body });
    play('tail', { at: tb + 0.06, gain: 0.5 * level, rate: 0.78, air: 0.3, to: body, shape: [[0, 1], [2, 0.8], [5, 0.4], [9, 0.1], [15, 0.003]] });
    play('quake', { at: tb, gain: 1.2 * level, rate: 0.85, low: 260, shape: [[0, 1], [2, 0.8], [5, 0.4], [9, 0.06], [11.5, 0.001]] });
    // (it rolls: once more, lower, and once more again, as thunder does going away)
    play('deep', { at: tb + 1.15, gain: 0.75 * level, rate: 0.5, to: body, air: 0.3 });
    play('boom', { at: tb + 2.2, gain: 0.55 * level, rate: 0.55, low: 900, pan: -pan * 0.4, to: body, air: 0.4 });
    play('dark', { at: tb + 3.3, gain: 0.45 * level, rate: 0.55, low: 600, pan: pan * 0.4, to: body, air: 0.4 });
    play('fireball', { at: tb + 0.05, gain: 0.4 * level, pan: pan * 0.5, air: 0.2, shape: [[0, 1], [1.5, 0.4], [5, 0.07], [9.5, 0.002]] });
    play('far', { at: tb + 0.9, gain: 0.42 * level, rate: 0.9, low: 1500, pan: -pan * 0.5, shape: [[0, 1], [3, 0.5], [7, 0.02]] });
    // embers coming down: many small ticks, thinning out
    for (let k = 0; k < 70; k++) {
      const s = ctx.createBufferSource(), when = tb + 0.5 + 9.5 * R() ** 1.7;
      s.buffer = grain; s.playbackRate.value = 0.5 + 1.6 * R();
      send(chain(s, F('bandpass', 2200 + 4500 * R(), 2), G((0.05 + 0.2 * R()) * near), P(pan + R() - 0.5)), { air: 0.2 });
      s.start(when);
    }
  }
  /** The ring of air from it reaching them. */
  function gust(power, pan) {
    const at = t(), band = F('bandpass', 260, 0.8), e = G(0), p = P(pan * 0.8);
    env(band.frequency, at, [[0, 260], [0.25, 1500], [1.1, 380]], true); env(e.gain, at, [[0, 0.0001], [0.18, 0.75 * power + 0.0001], [1.6, 0.0001]], true);
    env(p.pan, at, [[0, pan * 0.8], [1.2, -pan * 0.6]]);
    send(chain(noise('pink', at, at + 1.7), band, e, p), { air: 0.25 });
    const b = G(0);
    env(b.gain, at, [[0, 0.0001], [0.08, 1.4 * power + 0.0001], [1.1, 0.0001]], true);
    chain(noise('brown', at, at + 1.2), F('lowpass', 140), b, mix);
  }
  /** What it broke coming down: `amount` 0 to 1. */
  function debris(amount, pan) {
    const at = t(), recorded = Boolean(buffers.rubble);
    play('bricks', { at, gain: 0.7 * amount, pan: pan * 0.6, air: 0.25 });
    play('rubble', { at: at + 0.25, gain: 0.8 * amount, rate: 0.9, pan: pan * 0.7, air: 0.25 });
    play('dust', { at: at + 1.3, gain: 0.7 * amount, pan: pan * 0.5, air: 0.2 });
    play('rubble', { at: at + 1.9, gain: 0.4 * amount, rate: 0.75, pan: pan * 0.4, air: 0.3 });
    for (let k = 0, n = 8 + 30 * amount; k < n; k++) {
      const when = at + 3.2 * R() ** 1.4, lasts = 0.07 + 0.25 * R(), e = G(0);
      env(e.gain, when, [[0, (0.15 + 0.5 * R()) * amount * (recorded ? 0.35 : 1)], [lasts, 0.0001]], true);
      send(chain(noise('brown', when, when + lasts + 0.02), F('lowpass', 260 + 1100 * R()), e, P(pan + (R() - 0.5) * 0.7)), { air: 0.2 });
    }
  }

  // ---- the singularity
  // Open: a tear, and a note that drops to the floor. Held: two low notes a hair apart, beating; a pitch that falls and
  // falls and never arrives; air drawn round and in, in sweeps; a slow heart; the ground; and the world itself gone
  // dull and far, as if its sound were being taken too. If it has hold of a building: timber groaning, stone grinding.
  // Shut: all of that faster and lower and louder, a breath drawn in to nothing. Then nothing. Then the ring.
  // (Its own sounds go round what dulls the world: it is the one thing heard clearly.)
  let pit = null;
  /** His sun as a black hole (titan-fight.js, his last): it is Singularity's own sound, opened harder, drawing harder the whole time it is there, and shut as Singularity shuts as he lets it go. (v: the pit that is his; age, T: how long it has been and will be there, s) */
  let starPit = null;
  /** The last `seconds` of a recording played backwards at `rate`: it swells and stops dead `seconds` after `at`. */
  const intake = (name, at, seconds, o) => { const b = buffers[name]; return b ? play(name, { ...o, rev: true, at, from: Math.max(0, b.duration - seconds * (o.rate ?? 1)) }) : null; };
  /** Something very heavy landing, made of noise (and never of a note that slides, which sounds like a machine). */
  function thud(at, level, lasts, to) {
    const low = F('lowpass', 260, 0.8), e = G(0);
    env(low.frequency, at, [[0, 260], [lasts * 0.6, 55]], true); env(e.gain, at, [[0, 0.0001], [0.006, level], [lasts, 0.0001]], true);
    chain(noise('brown', at, at + lasts + 0.05), low, e, shaper(3), to);
  }
  function pitOpen(place, more = 1) {
    if (pit) pitShut(pit);
    const at = t(), { pan, near } = hear(place), level = (0.45 + 0.55 * near) * more;
    // everything of it is pushed through something that tears it, and its low end lifted; and all of it growls: its level
    // is shaken some forty times a second, never quite evenly
    const bus = G(0), rough = G(1), post = G(0.15), shelf = F('lowshelf', 110), clear = G(level);
    shelf.gain.value = 7;
    // (how loud it is, is set after the tearing: before it, more level only tears it more)
    chain(bus, rough, G(0.75), shaper(3), post, shelf, clear, P(pan * 0.4), pre); chain(clear, G(0.4), roomIn);
    env(bus.gain, at, [[0, 0], [0.6, 1]]);
    const growl = O('sine', 39), growlDepth = G(0), drift = O('sine', 0.23);
    chain(growl, growlDepth, rough.gain); chain(drift, G(7), growl.frequency); growl.start(at); drift.start(at);
    // two notes at the floor of hearing a hair apart, one in each ear, and rough tones over them that do not agree
    const droneG = G(0), low = F('lowpass', 140, 1.2);
    const drone = [[31, 1, -0.8], [31.6, 1, 0.8], [62.3, 0.4, 0], [93.4, 0.25, 0], [43.8, 0.3, 0]].map(([f, lv, side]) => { const o = O(side ? 'sine' : 'sawtooth', f); chain(o, G(lv), side ? P(side) : low); if (side) o.connect(droneG); o.start(at); return o; });
    low.connect(droneG); droneG.connect(bus);
    // (and none of it holds its pitch: it sags and recovers, slowly)
    const sag = O('sine', 0.17), sagDepth = G(38);
    sag.connect(sagDepth); for (const o of drone) sagDepth.connect(o.detune); sag.start(at);
    // falling for ever: six rough notes an octave apart, low, all sliding down, each fading in at the top and out at the bottom
    const fallG = G(0), fallLow = F('lowpass', 700, 1);
    const fall = Array.from({ length: 6 }, () => { const o = O('sawtooth', 27.5), g = G(0); chain(o, g, fallLow); o.start(at); return { o, g }; });
    chain(fallLow, fallG, bus);
    // a howl: wind, slowed to a moan, heard only through three narrow gaps that sink and waver; mostly from far off
    const howlIn = G(6), howlG = G(0), wind = play('wind', { at, loop: true, rate: 0.4, to: howlIn }) ?? noise('pink', at);
    if (!buffers.wind) wind.connect(howlIn);
    const howls = [110, 155.6, 233.1].map((f, i) => { const band = F('bandpass', f, 16), l = O('sine', 0.11 + 0.07 * i); chain(l, G(f * 0.06), band.frequency); l.start(at); chain(howlIn, band, howlG); return { band, l, f }; });
    chain(howlG, bus); chain(howlG, G(1.5), roomIn);
    // and the same wind again far higher, thin and torn, a tritone stacked on itself: voices that are not voices
    const wailG = G(0), wailOut = G(0.5);
    const wails = [466.2, 659.3, 932.3].map((f, i) => { const band = F('bandpass', f, 22), l = O('sine', 0.19 + 0.11 * i); chain(l, G(f * 0.035), band.frequency); l.start(at); chain(howlIn, band, wailG); return { band, l, f }; });
    chain(wailG, shaper(2.5), wailOut, bus); chain(wailOut, G(2), roomIn);
    // timber and iron again, nearer their own pitch, wandering from ear to ear
    const creakG = G(0), creakPan = P(0), creakTurn = O('sine', 0.13), creak = play('stress', { at, loop: true, rate: 0.8, to: creakG });
    chain(creakTurn, G(0.9), creakPan.pan); creakTurn.start(at); chain(creakG, creakPan, bus);
    // air drawn round and in: each sweep falls in pitch as it goes, and it circles from ear to ear
    const band = F('bandpass', 700, 2.4), sweep = O('sawtooth', 0.6), round = O('sine', 0.3), suckPan = P(0), suckG = G(0), suck = noise('pink', at);
    chain(sweep, G(-480), band.frequency); chain(round, G(0.8), suckPan.pan); sweep.start(at); round.start(at);
    chain(suck, band, suckG, suckPan, bus);
    // the breath that is drawn at the end
    const inF = F('highpass', 2500), inG = G(0), breath = noise('white', at);
    chain(breath, inF, inG, bus);
    // recordings, far below their pitch: the ground, timber and iron groaning, stone grinding
    const quakeG = G(0), stressG = G(0), grindG = G(0), loops = [play('quake', { at, loop: true, rate: 0.55, low: 220, to: quakeG }), play('stress', { at, loop: true, rate: 0.42, to: stressG }), play('grind', { at, loop: true, rate: 0.5, to: grindG })].filter(Boolean);
    for (const g of [quakeG, stressG, grindG]) g.connect(bus);
    // the opening: a breath snatched in (something heavy, heard backwards), a tear from high to low, and then the weight of it arriving
    {
      const first = G(level * 0.6), lift = F('lowshelf', 120), hit = at + 0.3;
      lift.gain.value = 8;
      chain(first, lift, P(pan * 0.4), pre); chain(first, G(0.4), roomIn);
      intake('slam', at, 0.3, { rate: 0.8, gain: 0.8, to: first }); intake('deep', at, 0.3, { rate: 0.6, gain: 0.7, to: first });
      const rip = F('bandpass', 5000, 1.5), re = G(0);
      env(rip.frequency, at, [[0, 5000], [0.5, 140]], true); env(re.gain, at, [[0, 0.0001], [0.04, 0.5], [0.55, 0.0001]], true);
      chain(noise('white', at, at + 0.6), rip, re, first);
      play('dark', { at: hit, gain: 1.0, rate: 0.55, to: first, shape: [[0, 1], [1.5, 0.3], [3.5, 0.001]] });
      play('slam', { at: hit, gain: 1.0, rate: 0.4, to: first });
      play('deep', { at: hit, gain: 0.7, rate: 0.5, to: first, bend: [1.8, 2.5], shape: [[0, 1], [1.2, 0.3], [2.8, 0.001]] });
      thud(hit, buffers.slam ? 0.9 : 1.4, 1.1, first);
    }
    pit = { wails, wailG, creakG, gasp: at + 1.6, bus, post, growl, growlDepth, droneG, drone, fall, fallG, howls, howlG, sweep, round, suckG, inF, inG, quakeG, stressG, grindG, turn: 0, age: 0, beat: at + 1.0, had: 0, stuff: [...drone, ...fall.map((f) => f.o), ...howls.map((h) => h.l), ...wails.map((h) => h.l), sag, creakTurn, ...(creak ? [creak] : []), growl, drift, wind, sweep, round, suck, breath, ...loops] };
  }
  /** One beat of its slow heart: something huge, struck far below. */
  function thump(when, g, to) {
    if (!play('slam', { at: when, gain: 0.7 * g, rate: 0.3, low: 260, to })) thud(when, 0.5 * g, 0.45, to);
  }
  /** Each frame while it is there: how hard it draws, how far shut it is (0 to 1), and how many pieces of buildings it has. */
  function pitFeed(grip, k, held, dt) {
    const v = pit, at = t(), c = 0.08, g = Math.min(1.3, grip);
    v.had = held; v.age += dt;
    // (the fall: an octave every six seconds, and at the end an octave in a third of one)
    v.turn += (dt / 6) * (1 + 17 * k * k);
    v.fall.forEach(({ o, g: level }, i) => { const x = (((i - v.turn) % 6) + 6) % 6; o.frequency.setTargetAtTime(27.5 * 2 ** x, at, 0.02); level.gain.setTargetAtTime(0.3 * Math.sin((Math.PI * x) / 6) ** 2, at, 0.02); });
    v.post.gain.setTargetAtTime((0.06 + 0.2 * g ** 3) * (1 + 1.1 * k), at, c);
    v.fallG.gain.setTargetAtTime(0.5 * g, at, c);
    v.droneG.gain.setTargetAtTime(0.45 * g * (1 + k), at, c);
    for (const o of v.drone) o.detune.setTargetAtTime(-500 * k * k, at, 0.03);
    v.growlDepth.gain.setTargetAtTime(0.45 * g + 0.3 * k, at, c); v.growl.frequency.setTargetAtTime(39 + 22 * k, at, c);
    // (the howl sinks as it grows, and dives as it shuts)
    const sunk = (1 - 0.22 * Math.min(1, v.age / 8)) * (1 - 0.5 * k);
    for (const h of v.howls) h.band.frequency.setTargetAtTime(h.f * sunk, at, 0.1);
    v.howlG.gain.setTargetAtTime(0.9 * g * (1 + k), at, c);
    for (const h of v.wails) h.band.frequency.setTargetAtTime(h.f * sunk, at, 0.1);
    v.wailG.gain.setTargetAtTime(1.1 * g * g * (1 + k), at, c); v.creakG.gain.setTargetAtTime(0.22 * g, at, 0.3);
    // (and every couple of seconds it draws breath: a far blast heard backwards, swelling and cut off)
    while (k === 0 && v.gasp <= at) { intake(v.gasp % 2 < 1 ? 'far' : 'tail', at, 1.5, { rate: 0.6, gain: 0.9 * g, pan: R() * 1.2 - 0.6, to: v.bus }); v.gasp = at + 2 + 1.2 * R(); }
    v.sweep.frequency.setTargetAtTime(0.5 + 1.3 * g + 9 * k * k, at, c); v.round.frequency.setTargetAtTime(0.25 + 0.65 * g + 4.5 * k * k, at, c);
    v.suckG.gain.setTargetAtTime(0.3 * g * (1 + 2 * k), at, c);
    v.inF.frequency.setTargetAtTime(2500 + 6000 * k, at, 0.03); v.inG.gain.setTargetAtTime(0.04 * g + 0.45 * k * k, at, 0.03);
    const taken = Math.min(1, held / 50);
    v.quakeG.gain.setTargetAtTime(0.8 * g * (1 + k), at, c);
    v.stressG.gain.setTargetAtTime(0.35 * g + 0.6 * taken, at, 0.3); v.grindG.gain.setTargetAtTime(0.2 * g + 0.45 * taken, at, 0.3);
    while (v.beat <= at + 0.03) { thump(Math.max(v.beat, at), g, v.bus); v.beat += Math.max(0.2, 1.25 - 0.4 * Math.min(1, g) - 0.75 * k); }
    // the world, taken too: dull and far
    ears.frequency.setTargetAtTime(20000 * (1400 / 20000) ** Math.min(1, g * 0.8 + k), at, 0.15);
    beds.gain.setTargetAtTime(Math.max(0, 1 - 0.7 * g - k), at, 0.15);
    pre.gain.setTargetAtTime(0.5 + 0.1 * g + 0.4 * k ** 3, at, 0.03);
  }
  /** It begins to shut: two great sounds heard backwards, swelling to stop dead at the moment it is gone. */
  function pitClose() {
    const at = t();
    intake('deep', at, SHUT, { rate: 0.7, gain: 1.2, to: pit.bus });
    intake('boom', at, SHUT, { rate: 0.6, gain: 0.9, to: pit.bus });
    intake('tail', at, SHUT, { rate: 0.8, gain: 0.8, to: pit.bus });
  }
  /** The world's own sound let back in after a pit that did not burst as Singularity does. */
  function worldBack(at) { env(ears.frequency, at, [[0, 1400], [0.4, 1400], [3, 20000]], true); env(beds.gain, at, [[0, 0], [2, 0.15], [6, 1]]); env(pre.gain, at, [[0, 0.5], [0.004, 1], [2, 1], [5, 0.5]]); }
  function pitShut(v) { const at = t(); v.bus.gain.cancelScheduledValues(at); v.bus.gain.setTargetAtTime(0, at, 0.004); for (const s of v.stuff) s.stop(at + 0.08); pit = null; }
  /** It is gone: nothing, for as long as there is nothing to see; then all it took, given back at once. */
  function pitBurst(place, more = 1) {
    const at = t(), had = pit?.had ?? 0, { d, pan, near } = hear(place), level = (0.45 + 0.55 * near) * more, recorded = Boolean(buffers.boom);
    if (pit) pitShut(pit);
    const tb = at + 0.16 + Math.min(d / 343, 0.2);
    env(hush.gain, at, [[0, 1], [0.006, 0], [tb - at - 0.004, 0], [tb - at, 1]]);
    // (what is heard now is clear again at once; the world comes back more slowly)
    env(ears.frequency, tb, [[0, 1400], [0.6, 1400], [4, 20000]], true);
    env(beds.gain, tb, [[0, 0], [2, 0.15], [7, 1]]);
    // (and for its first seconds it is too loud for anything to pass cleanly)
    env(pre.gain, tb, [[0, 0.5], [0.004, 1.1], [2, 1.1], [6, 0.5]]);
    const clear = G(level), body = G(1), shelf = F('lowshelf', 120), shudder = G(1), shake = O('sine', 23), shakeDepth = G(0);
    shelf.gain.value = 10;
    // (its body shudders, hard at first: torn more than twenty times a second)
    chain(shake, shakeDepth, shudder.gain); env(shakeDepth.gain, tb, [[0, 0.65], [2.8, 0.0001]], true); env(shake.frequency, tb, [[0, 23], [2.8, 9]], true); shake.start(tb); shake.stop(tb + 3);
    chain(clear, P(pan * 0.3), pre); chain(clear, G(0.4), roomIn); chain(clear, G(0.5), hillsIn); chain(body, G(0.8), shudder, shaper(3), G(0.5), shelf, clear);
    // the weight of it: recordings far below their pitch, and slowing as they play, as if time itself were dragged
    play('boom', { at: tb, gain: 1.0, rate: 0.55, to: body, bend: [2.2, 3.5], shape: [[0, 1], [1.5, 0.5], [4, 0.1], [7, 0.002]] });
    play('deep', { at: tb, gain: 1.0, rate: 0.45, to: body, bend: [1.8, 4], shape: [[0, 1], [2, 0.5], [5, 0.1], [8, 0.002]] });
    play('dark', { at: tb, gain: 0.9, rate: 0.5, to: body, shape: [[0, 1], [1.5, 0.4], [4, 0.05], [7, 0.001]] });
    play('slam', { at: tb, gain: 1.0, rate: 0.35, to: body });
    play('tail', { at: tb + 0.05, gain: 0.6, rate: 0.6, to: body, bend: [2, 6], shape: [[0, 1], [2, 0.7], [5, 0.2], [9, 0.003]] });
    play('quake', { at: tb, gain: 1.1, rate: 0.7, low: 240, to: body, shape: [[0, 1], [2, 0.6], [5, 0.15], [8.5, 0.002]] });
    // (and once more, lower, a moment after)
    play('deep', { at: tb + 0.95, gain: 0.6, rate: 0.33, low: 500, to: body });
    play('boom', { at: tb + 2.0, gain: 0.5, rate: 0.3, low: 400, to: body });
    play('fireball', { at: tb, gain: 0.5, rate: 0.4, to: body, shape: [[0, 1], [2, 0.4], [6, 0.002]] });
    // (and the things it took, groaning far below their pitch as they are let go)
    play('stress', { at: tb + 0.1, gain: 0.8, rate: 0.3, to: body, bend: [1.6, 6], shape: [[0, 1], [3, 0.5], [7.5, 0.002]] });
    play('grind', { at: tb, gain: 0.5, rate: 0.35, to: body, shape: [[0, 1], [2, 0.4], [6, 0.002]] });
    // made here: a roar of noise that closes down, a floor that does not move, a dull crack
    {
      const low = F('lowpass', 3200, 0.6), e = G(0);
      env(low.frequency, tb, [[0, 3200], [2.2, 80]], true); env(e.gain, tb, [[0, (recorded ? 0.6 : 1.3)], [3.2, 0.0001]], true);
      chain(noise('pink', tb, tb + 3.3), low, e, body);
      thud(tb, recorded ? 1.0 : 1.5, 1.6, body);
      const floor = G(0);
      env(floor.gain, tb, [[0, 0.0001], [0.015, 1.2], [5, 0.0001]], true);
      for (const [f, side] of [[30, -0.7], [32.6, 0.7]]) { const o = O('sine', f); chain(o, P(side), floor); o.start(tb); o.stop(tb + 5.1); }
      chain(floor, shaper(2.4), clear);
      const ce = G(0);
      env(ce.gain, tb, [[0, 1.0], [0.16, 0.0001]], true);
      chain(noise('pink', tb, tb + 0.18), F('lowpass', 2400), ce, clear);
    }
    // the ring going out: air swept upward and away to both sides, doubled against itself
    for (const side of [-0.85, 0.85]) {
      const band = F('bandpass', 300, 1.6), e = G(0), late = ctx.createDelay(0.02);
      env(band.frequency, tb, [[0, 300], [1.0, 5200 + 400 * side]], true); env(late.delayTime, tb, [[0, 0.005], [1.0, 0.001]]);
      env(e.gain, tb, [[0, 0.0001], [0.03, 0.8], [1.15, 0.0001]], true);
      chain(noise('white', tb, tb + 1.2), band, e, shaper(3), G(0.5), P(side), clear); chain(band, late, e);
    }
    // What is left in the air is a wail: wind slowed, heard through four narrow gaps a tritone apart that start high and
    // sink more than an octave as it dies, each wavering; torn, and mostly from far off.
    {
      const wailIn = G(7), e = G(0), after = G(0.75), src = play('wind', { at: tb, loop: true, rate: 0.5, to: wailIn });
      if (src) src.stop(tb + 7.1); else noise('pink', tb, tb + 7.1).connect(wailIn);
      for (const f of [311.1, 440, 622.3, 880]) {
        const band = F('bandpass', f, 22), l = O('sine', 0.3 + 0.5 * R());
        env(band.frequency, tb, [[0, f * 1.3], [0.25, f], [6.8, f * 0.35]], true);
        chain(l, G(f * 0.03), band.frequency); l.start(tb); l.stop(tb + 7.1);
        chain(wailIn, band, e);
      }
      env(e.gain, tb, [[0, 0.0001], [0.05, 1], [3, 0.8], [6.8, 0.0001]], true);
      chain(e, shaper(4), after, clear); chain(after, G(1.8), roomIn);
    }
    play('far', { at: tb + 0.9, gain: 0.4, rate: 0.7, low: 1200, to: clear, shape: [[0, 1], [3, 0.4], [8, 0.01]] });
    // what it held, thrown: each piece goes by with a whip of air
    for (let n = Math.min(9, had > 3 ? 2 + had / 12 : 0), q = 0; q < n; q++) {
      const when = tb + 0.02 + 0.5 * R(), band = F('bandpass', 800, 3), e = G(0);
      env(band.frequency, when, [[0, 700 + 500 * R()], [0.1, 3200 + 1500 * R()], [0.24, 1000]], true); swell(e.gain, when, 0.24, 0.3, 0.7);
      chain(noise('white', when, when + 0.26), band, e, P(R() * 1.8 - 0.9), clear);
    }
  }

  // ---- the whirlwind
  let gale = null;
  /** Static: a scatter of sharp ticks, thick at first. */
  function crackle(at, lasts, level, to = mix) {
    for (let n = Math.floor(lasts * 90), q = 0; q < n; q++) {
      const s = ctx.createBufferSource(), when = at + lasts * R() ** 1.5;
      s.buffer = grain; s.playbackRate.value = 0.5 + 1.2 * R();
      chain(s, F('bandpass', 900 + 1600 * R(), 0.8), G(level * (0.3 + 0.7 * R())), P(R() * 1.6 - 0.8), to); s.start(when);
    }
  }
  /** Thunder a little way off: no crack, only its roll. */
  function mutter(level, pan) {
    const at = t();
    if (!play('far', { at, gain: 0.35 * level, rate: 0.75 + 0.4 * R(), low: 900, pan, air: 0.3, shape: [[0, 1], [1.5, 0.5], [5, 0.01]] })) {
      const e = G(0);
      env(e.gain, at, [[0, 0.0001], [0.08, 0.5 * level], [2.2, 0.0001]], true);
      send(chain(noise('brown', at, at + 2.3), F('lowpass', 220), e, P(pan)), { air: 0.3 });
    }
  }
  function galeBegin(place) {
    if (gale) galeEnd(gale, 0.1);
    const at = t(), h = hear(place), stuff = [];
    // all of its roar is driven a little and its low end lifted; how loud it is, is set after that
    const bus = G(0), post = G(0.05), shelf = F('lowshelf', 110), out = G(1), pan = P(h.pan * 0.7), rough = G(1), growl = O('sine', 27), growlDepth = G(0);
    shelf.gain.value = 11;
    chain(growl, growlDepth, rough.gain); growl.start(at);
    chain(bus, rough, G(1.0), shaper(3), post, shelf, out, pan, mix); chain(out, G(0.3), roomIn);
    // (a floor under it that does not turn with it: two notes at the bottom of hearing, a hair apart; these are not torn)
    const floorG = G(0), floor = [[33, -0.6], [35.2, 0.6]].map(([f, side]) => { const o = O('sine', f); chain(o, P(side), floorG); o.start(at); return o; });
    chain(floorG, shaper(2.2), G(0.3), out);
    env(bus.gain, at, [[0, 0], [0.25, 1]]);
    // recordings, each on its own level: hard gusts and the open wind slowed (its body), the ground, stone and timber
    // carried round, fire rumbling and rushing, a fast stream
    const loop = (name, rate, low = 0) => { const g = G(0), s = play(name, { at, loop: true, rate, low, to: g }); g.connect(bus); if (s) stuff.push(s); return { g, s, rate }; };
    const gusts = loop('gusts', 0.7), wind = loop('wind', 0.55), quake = loop('quake', 0.7, 200), quake2 = loop('quake', 0.42, 140), deepfire = loop('firetex', 0.35, 300), grind = loop('grind', 0.9), stress = loop('stress', 0.7), fireA = loop('firetex', 0.8), fireB = loop('firewind', 1), rush = loop('rush', 1);
    // made here: its roar, low, chopped by its own turning; its middle, going round from ear to ear; the hiss of what it carries
    const chop = G(1), roarG = G(0), turn = O('sine', 3.2), flutter = O('sine', 13.5), low = noise('brown', at);
    chain(turn, G(0.35), chop.gain); chain(flutter, G(0.2), chop.gain); turn.start(at); flutter.start(at);
    chain(low, F('lowpass', 200, 0.9), chop, roarG, bus);
    const midG = G(0), midPan = P(0), round = O('sine', 1.6), mid = noise('pink', at);
    chain(round, G(0.9), midPan.pan); round.start(at); chain(mid, F('bandpass', 520, 0.7), midG, midPan, bus);
    const hissG = G(0), hissPan = P(0), round2 = O('sine', 2.3), hiss = noise('white', at);
    chain(round2, G(-0.9), hissPan.pan); round2.start(at); chain(hiss, F('highpass', 3500), hissG, hissPan, bus);
    // its voice: wind whistling, heard through three narrow gaps that waver; this is not torn, and comes from far off too
    const howlIn = G(5), howlG = G(0), voice = play('whistle', { at, loop: true, to: howlIn }) ?? noise('pink', at);
    if (!buffers.whistle) voice.connect(howlIn);
    const howls = [392, 587.3, 784].map((f, i) => { const band = F('bandpass', f, 14), l = O('sine', 0.21 + 0.13 * i); chain(l, G(f * 0.05), band.frequency); l.start(at); chain(howlIn, band, howlG); return l; });
    chain(howlG, out); chain(howlG, G(1.2), roomIn);
    gale = { growlDepth, floorG, quake2, deepfire, bus, post, out, pan, gusts, wind, quake, grind, stress, fireA, fireB, rush, roarG, turn, midG, hissG, howlG, written: 0, stuff: [...stuff, growl, ...floor, turn, flutter, low, round, mid, round2, hiss, voice, ...howls] };
    // the air snatched in toward the place
    const band = F('bandpass', 300, 1.2), e = G(0);
    env(band.frequency, at, [[0, 300], [0.9, 2600]], true); swell(e.gain, at, 1.1, 0.5 * (0.4 + 0.6 * h.near), 1.6);
    send(chain(noise('pink', at, at + 1.15), band, e, P(h.pan * 0.6)), { air: 0.3 });
  }
  /** Each frame while it is there. `p`: how fully (0 to 1); and where, what it has taken up, and how many pieces of buildings. */
  function galeFeed(place, p, written, fire, frost, spout, held, lifting, dt) {
    const v = gale, at = t(), c = 0.1, h = hear(place), near = Math.max(0, 1 - h.d / 80), taken = Math.min(1, held / 40);
    v.pan.pan.setTargetAtTime(h.pan * 0.7, at, 0.1);
    v.post.gain.setTargetAtTime((0.03 + 0.2 * p * p) * (0.5 + 0.5 * near) * (1 + 0.35 * fire), at, c);
    v.growlDepth.gain.setTargetAtTime(0.4 * p, at, c); v.floorG.gain.setTargetAtTime(0.5 * p * p * (0.4 + 0.6 * near), at, c);
    v.quake2.g.gain.setTargetAtTime(1.3 * p * (0.5 + 0.5 * near), at, c); v.deepfire.g.gain.setTargetAtTime(0.7 * p, at, c);
    pre.gain.setTargetAtTime(0.5 + 0.2 * p * near, at, 0.2);
    // (as it draws back up, all of it runs down)
    const run = lifting ? 0.55 + 0.45 * p : 1;
    for (const l of [v.gusts, v.wind, v.quake, v.grind, v.fireA]) l.s?.playbackRate.setTargetAtTime(l.rate * run * (1 + 0.15 * p), at, c);
    v.gusts.g.gain.setTargetAtTime(2.2 * p, at, c); v.wind.g.gain.setTargetAtTime(1.4 * p, at, c); v.quake.g.gain.setTargetAtTime(1.5 * p * (0.5 + 0.5 * near), at, c);
    v.grind.g.gain.setTargetAtTime(0.25 * p + 0.5 * taken, at, 0.3); v.stress.g.gain.setTargetAtTime(0.5 * taken, at, 0.3);
    v.fireA.g.gain.setTargetAtTime(1.0 * fire, at, 0.2); v.fireB.g.gain.setTargetAtTime(0.6 * fire, at, 0.2); v.rush.g.gain.setTargetAtTime(0.8 * spout * p, at, 0.2);
    v.roarG.gain.setTargetAtTime(1.4 * p, at, c); v.midG.gain.setTargetAtTime(1.7 * p, at, c); v.hissG.gain.setTargetAtTime(0.22 * p + 0.2 * frost + 0.12 * spout, at, c);
    v.turn.frequency.setTargetAtTime((2.5 + 1.2 * p) * run, at, c);
    v.howlG.gain.setTargetAtTime(0.5 * p * (1 + frost) * (0.3 + 0.7 * near), at, c);
    // its three rings, each a swish as it is written
    while (v.written < 3 && written > [0.1, 0.4, 0.7][v.written]) seal(1 + 2 * v.written++, at, 0.6 * (0.4 + 0.6 * near), true);
    // fire in it spits; frost in it is broken ice, falling without end
    if (fire > 0.2 && R() < dt * 45 * fire) { const s = ctx.createBufferSource(); s.buffer = grain; s.playbackRate.value = 0.4 + 0.9 * R(); chain(s, F('bandpass', 900 + 2500 * R(), 1.5), G((0.2 + 0.5 * R()) * fire * near), P(h.pan + R() - 0.5), mix); s.start(at); }
    if (frost > 0.2 && R() < dt * 22 * frost && !play('ice', { at, gain: 0.3 * frost * near, rate: 0.8 + 1.5 * R(), pan: h.pan + R() - 0.5, air: 0.3 })) { const s = ctx.createBufferSource(); s.buffer = grain; s.playbackRate.value = 2 + 2 * R(); chain(s, F('highpass', 5000), G(0.3 * frost * near), P(h.pan + R() - 0.5), mix); s.start(at); }
    beds.gain.setTargetAtTime(1 - 0.75 * p, at, 0.3);
  }
  function galeEnd(v, over) { const at = t(); v.bus.gain.cancelScheduledValues(at); v.bus.gain.setTargetAtTime(0, at, over / 3); v.howlG.gain.setTargetAtTime(0, at, over / 3); for (const s of v.stuff) s.stop(at + over * 2 + 0.05); beds.gain.setTargetAtTime(1, at, 1.5); pre.gain.setTargetAtTime(0.5, at, 0.5); v.floorG.gain.setTargetAtTime(0, at, over / 3); if (gale === v) gale = null; }
  /** The stroke of lightning that brings it down: seen, then heard, as thunder is; and the funnel slammed to the ground after it. */
  function galeStrike(place) {
    const at = t(), { d, pan, near } = hear(place), level = 0.35 + 0.65 * near, tb = at + Math.min(d / 343, 0.25), recorded = Boolean(buffers.boom);
    const clap = G(level), lift = F('lowshelf', 120);
    lift.gain.value = 9;
    send(chain(clap, lift, P(pan * 0.5)), { air: 0.35, hills: 0.7 });
    play('deep', { at: tb, gain: 1.0, rate: 0.5, to: clap, shape: [[0, 1], [2, 0.5], [6, 0.01]] });
    play('quake', { at: tb, gain: 1.2, rate: 0.6, low: 220, to: clap, shape: [[0, 1], [1.5, 0.6], [5, 0.01]] });
    { const floor = G(0); env(floor.gain, tb, [[0, 0.0001], [0.015, 1.2], [4, 0.0001]], true); for (const [f, side] of [[30, -0.7], [32.6, 0.7]]) { const o = O('sine', f); chain(o, P(side), floor); o.start(tb); o.stop(tb + 4.1); } chain(floor, shaper(2.4), clap); }
    // the crack: the air torn, three times in a tenth of a second, each lower than the last
    for (const [after, lasts, cut, amount] of [[0, 0.07, 2200, 1.2], [0.035, 0.1, 1200, 0.9], [0.09, 0.2, 500, 0.8]]) {
      const e = G(0);
      env(e.gain, tb + after, [[0, amount], [lasts, 0.0001]], true);
      chain(noise('white', tb + after, tb + after + lasts + 0.02), F('highpass', cut), e, clap);
    }
    crackle(tb, 0.18, 0.5 * level);
    // its body, and then its roll, going away
    play('boom', { at: tb, gain: 1.0, rate: 1.2, to: clap });
    play('slam', { at: tb, gain: 0.9, rate: 0.7, to: clap });
    play('dark', { at: tb + 0.02, gain: 0.7, rate: 0.8, to: clap, shape: [[0, 1], [1.5, 0.3], [4, 0.001]] });
    play('far', { at: tb + 0.25, gain: 0.7, rate: 0.8, to: clap, shape: [[0, 1], [3, 0.5], [8, 0.01]] });
    play('tail', { at: tb + 0.1, gain: 0.5, rate: 0.7, to: clap, shape: [[0, 1], [2, 0.6], [6, 0.1], [12, 0.002]] });
    play('deep', { at: tb + 0.6, gain: 0.5, rate: 0.6, low: 700, pan: -pan, to: clap });
    thud(tb, recorded ? 1.2 : 1.6, 1.6, clap);
    if (!recorded) { const low = F('lowpass', 3000, 0.6), e = G(0); env(low.frequency, tb, [[0, 3000], [2.5, 120]], true); env(e.gain, tb, [[0, 1.1], [3.5, 0.0001]], true); chain(noise('pink', tb, tb + 3.6), low, e, clap); }
    // and the funnel comes down: drawn breath, then the ground struck
    const land = at + 0.3;
    intake('deep', at, 0.3, { rate: 0.7, gain: 0.7 * level });
    const ground = G(level), groundLift = F('lowshelf', 120);
    groundLift.gain.value = 9; chain(ground, groundLift, mix);
    thud(land, 1.5, 1.4, ground);
    play('slam', { at: land, gain: 1.0, rate: 0.4, to: ground });
    play('dark', { at: land, gain: 0.8, rate: 0.5, to: ground, shape: [[0, 1], [1.5, 0.3], [4, 0.001]] });
  }

  // ---- the four plain spells
  /** A sound that lasts as long as something is held: its own way out, its own place from side to side, and all that must stop with it. */
  const voice = (sends = { air: 0.2 }) => {
    const bus = G(0), out = P(0), stuff = [];
    send(chain(bus, out), sends);
    return {
      bus, out, stuff,
      /** A recording going round and round, on its own level. */
      loop(name, o = {}) { const g = G(0), s = play(name, { ...o, at: t(), loop: true, to: g }); g.connect(bus); if (s) stuff.push(s); return { g, s, rate: o.rate ?? 1 }; },
      /** Noise through whatever is given, on its own level. */
      noise(kind, ...through) { const n = noise(kind, t()), g = G(0); stuff.push(n); chain(n, ...through, g, bus); return g; },
      /** Something that swings a value to and fro. */
      swing(f, depth, param) { const o = O('sine', f); chain(o, G(depth), param); o.start(t()); stuff.push(o); return o; },
      place(p) { const h = hear(p); out.pan.setTargetAtTime(h.pan * 0.8, t(), 0.1); return h; },
      end(over = 0.3) { const at = t(); bus.gain.cancelScheduledValues(at); bus.gain.setTargetAtTime(0, at, over / 3); for (const s of stuff) s.stop(at + over * 2 + 0.05); },
    };
  };
  const to = (param, value, k = 0.08) => param.setTargetAtTime(value, t(), k);
  /** One short piece of a recording, somewhere, if it is there. */
  const shot = (names, o) => play(names[Math.floor(R() * names.length)], o);
  let flame = null, drawn = null, jet = null, bloom = null, blaze = null, blazeLook = 0, blazeAmount = 0, crack = 0, boom = 0, sprout = 0, jetAge = 0, bloomAge = 0;

  // Fire gathered at the staff: crackle close by, and under it a roar that grows as it is held.
  function flameFeed(c) {
    if (!flame) {
      const v = voice({ air: 0.15 });
      v.stove = v.loop('stove', { rate: 1.15 }); v.tex = v.loop('firetex', { rate: 0.7, low: 600 });
      v.roar = v.noise('pink', F('bandpass', 320, 0.6)); v.low = v.noise('brown', F('lowpass', 130));
      flame = v;
    }
    to(flame.stove.g.gain, 0.6 + 0.9 * c); to(flame.tex.g.gain, 1.0 * c); to(flame.roar.gain, 0.12 + 0.5 * c); to(flame.low.gain, 0.2 + 0.8 * c);
    to(flame.bus.gain, 0.3 + 0.5 * c);
  }
  // Wind gathered: the air round about drawn in to the staff, faster the longer it is held.
  function drawnFeed(c) {
    if (!drawn) {
      const v = voice({ air: 0.2 });
      v.gusts = v.loop('gusts', { rate: 0.9 }); v.band = F('bandpass', 500, 0.9); v.air = v.noise('pink', v.band); v.low = v.noise('brown', F('lowpass', 150));
      v.turn = v.swing(1.2, 0.7, v.out.pan);
      drawn = v;
    }
    to(drawn.gusts.g.gain, 1.0 + 1.6 * c); drawn.gusts.s?.playbackRate.setTargetAtTime(0.9 + 0.6 * c, t(), 0.08);
    to(drawn.band.frequency, 500 + 1300 * c); to(drawn.air.gain, 0.15 + 0.5 * c); to(drawn.low.gain, 0.15 + 0.7 * c); to(drawn.turn.frequency, 1.2 + 4 * c);
    to(drawn.bus.gain, 0.5 + 0.6 * c);
  }
  // Frost poured: a hard hissing jet from the staff with a cold wind in it and weight under it; and where it lands, ice
  // forming and breaking, heard from there. Over water the ice is thick, and booms.
  function jetFeed(c, dt) {
    if (!jet) {
      const v = voice({ air: 0.2 }), w = voice({ air: 0.35 });
      v.hiss = v.noise('white', F('bandpass', 4200, 0.6)); v.body = v.noise('pink', F('bandpass', 900, 0.7)); v.low = v.noise('brown', F('lowpass', 170));
      v.whistle = v.loop('whistle', { rate: 1.4 }); v.gusts = v.loop('gusts', { rate: 1.15 }); v.burn = v.loop('iceburn', {});
      v.there = w;
      // (it starts with a rush)
      const e = G(0), at = t(); swell(e.gain, at, 0.45, 0.6, 0.5); send(chain(noise('white', at, at + 0.5), F('highpass', 1800), e), { air: 0.2 });
      jet = v; jetAge = 0; crack = 0.15; boom = 0.6;
    }
    jetAge += dt;
    const v = jet, on = Math.min(1, jetAge / 0.25);
    to(v.hiss.gain, 0.42); to(v.body.gain, 0.4); to(v.low.gain, 0.85); to(v.whistle.g.gain, 0.7); to(v.gusts.g.gain, 0.9); to(v.burn.g.gain, 0.8);
    to(v.bus.gain, 0.75 * on);
    if (!c.target) return;
    const h = v.there.place(c.target), level = 0.35 + 0.65 * h.near, grown = Math.min(1, c.spread / 5.5);
    to(v.there.bus.gain, 1);
    crack -= dt; boom -= dt;
    // ice breaking as it forms, far below its own pitch so that it cracks and does not tinkle; more of it as it spreads
    if (crack <= 0) { crack = (0.14 + 0.3 * R()) / (0.6 + 0.8 * grown); shot(['ice', 'ice3', 'ice4', 'icescrape'], { gain: (0.3 + 0.5 * R()) * level, rate: 0.4 + 0.45 * R(), low: 5000, pan: h.pan + R() * 0.6 - 0.3, to: v.there.bus }); }
    if (boom <= 0) {
      boom = c.water ? 0.7 + 0.8 * R() : 1.5 + 1.5 * R();
      shot(['ice2'], { gain: (c.water ? 0.9 : 0.5) * level, rate: 0.28 + 0.2 * R(), low: 2500, pan: h.pan, to: v.there.bus });
      thud(t(), (c.water ? 0.7 : 0.35) * level, 0.5, v.there.bus);
    }
  }
  // Another's frost (a duel): the same sound, kept apart from your own, and quieter the further off they stand.
  const other = { jet: null, jetAge: 0, crack: 0, boom: 0 };
  function jetFeedTheirs(c, dt) {
    const mine = [jet, jetAge, crack, boom];
    [jet, jetAge, crack, boom] = [other.jet, other.jetAge, other.crack, other.boom];
    jetFeed(c, dt);
    if (c.from) to(jet.bus.gain, 0.75 * Math.min(1, jetAge / 0.25) * (0.25 + 0.75 * hear(c.from).near));
    [other.jet, other.jetAge, other.crack, other.boom] = [jet, jetAge, crack, boom];
    [jet, jetAge, crack, boom] = mine;
  }
  // Growth poured: the ground stirring, deep; grass, leaves and tree tops in a breeze that was not there; wood creaking as
  // it grows; and, the longer it is poured, birds. Heard from where it lands.
  function bloomFeed(c, dt) {
    if (!bloom) {
      const v = voice({ air: 0.3 });
      v.quake = v.loop('quake', { rate: 0.5, low: 130 }); v.low = v.noise('brown', F('lowpass', 95));
      v.band = F('bandpass', 1200, 0.8); v.airy = v.noise('pink', v.band); v.swing(0.7, 450, v.band.frequency);
      v.grass = v.loop('grassy', { rate: 1.1 }); v.trees = v.loop('treetops', { high: 300 }); v.birds = v.loop('birds', { high: 1100 }); v.creaks = v.loop('creaks', { rate: 0.8 });
      bloom = v; bloomAge = 0; sprout = 0.2;
      // (it lands with a soft rush of air and leaves)
      const at = t(), h = hear(c.target), e = G(0); swell(e.gain, at, 0.7, 0.35 * (0.4 + 0.6 * h.near), 0.6); send(chain(noise('pink', at, at + 0.75), F('bandpass', 900, 0.8), e, P(h.pan)), { air: 0.3 });
      play('leaves', { gain: 0.5 * (0.4 + 0.6 * h.near), rate: 1.1, pan: h.pan, air: 0.3 });
    }
    bloomAge += dt;
    const v = bloom, h = v.place(c.target), level = 0.4 + 0.6 * h.near, grown = Math.min(1, c.spread / 5.8), k = 0.4;
    to(v.quake.g.gain, 0.7 * grown, k); to(v.low.gain, 0.3 + 0.4 * grown, k); to(v.airy.gain, 0.16, k);
    to(v.grass.g.gain, 1.3, k); to(v.trees.g.gain, 0.9 * grown, k); to(v.creaks.g.gain, 0.9, k);
    // (the birds are not there at once: they come)
    to(v.birds.g.gain, 1.4 * Math.min(1, Math.max(0, bloomAge - 1) / 3.5), 0.6);
    to(v.bus.gain, 0.7 * level, 0.3);
    sprout -= dt;
    if (sprout <= 0) { sprout = 0.25 + 0.4 * R(); shot(['leaves'], { gain: (0.2 + 0.25 * R()) * level, rate: 1.1 + 0.6 * R(), pan: h.pan + R() - 0.5, air: 0.3 }); }
  }
  // Fire burning near them: crackle and a low roar, as much as there is of it within a stone's throw; and it spits.
  function blazeFeed(fire, dt) {
    blazeLook -= dt;
    if (blazeLook <= 0) { blazeLook = 0.25; blazeAmount = Math.min(1, (fire.near(eye.x, eye.z, 26) / 110) ** 0.6 + 0.2 * Math.min(1, fire.burning / 700)); }
    if (!blaze && loaded && blazeAmount > 0.01) {
      const v = voice({ air: 0.25 });
      v.stove = v.loop('stove', { rate: 0.9 }); v.stove2 = v.loop('stove', { rate: 0.62, low: 1800 }); v.tex = v.loop('firetex', { rate: 0.6, low: 700 });
      v.roar = v.noise('pink', F('bandpass', 280, 0.6)); v.low = v.noise('brown', F('lowpass', 140));
      // (nothing here swings a level to and fro: a roar that beats is a rotor, and a swing left running when its level has
      // gone to nothing is still heard)
      to(v.bus.gain, 1, 0.3);
      blaze = v;
    }
    if (!blaze) return;
    const a = blazeAmount, k = 0.5;
    to(blaze.stove.g.gain, 1.1 * a, k); to(blaze.stove2.g.gain, 0.9 * a, k); to(blaze.tex.g.gain, 0.9 * a * a, k); to(blaze.roar.gain, 0.22 * a, k); to(blaze.low.gain, 0.6 * a, k);
    // (and when there is none left, none of it is left)
    to(blaze.bus.gain, a > 0.004 ? 1 : 0, 0.3);
    if (a > 0.05 && R() < dt * 14 * a) { const s = ctx.createBufferSource(); s.buffer = grain; s.playbackRate.value = 0.35 + 0.8 * R(); chain(s, F('bandpass', 800 + 2200 * R(), 1.5), G((0.15 + 0.45 * R()) * a), P(R() * 1.6 - 0.8), mix); s.start(t()); }
  }
  /** Something that happens at an instant. */
  // ---- the Gaze
  // Its mark taken out: a page turned, and a glint; the world steps back.
  // Cast: nothing at all, for as long as the picture is red and black. Then a bell, struck once.
  // The eyes open: a low voice with no words, two notes a hair apart, and a shimmer of glass over it. It is not a
  // thing attacking: it is a thing waking. Under it, as the weight comes on, a note too low to be more than felt, the
  // air gone close and dull, and timber and stone complaining.
  // Its pulse: one great slow drum, lower and louder each time; everything else draws back an instant before it.
  // The ground giving: rock cracking, and earth torn.
  // A tap: the bell, half a beat of nothing, one blow with a long tail.
  // They shut: the voice bends down and is cut off; and the birds and the wind come back by themselves.
  let stare = null;
  /** A bell struck once: a few notes that are not in tune with one another, each dying at its own rate. */
  function bell(at, f, level, to = mix, air = 0.7) {
    const bus = G(level);
    send(bus, { air, to });
    for (const [ratio, lv, lasts] of [[1, 1, 3.2], [2.0, 0.5, 2.4], [2.76, 0.6, 2.0], [4.07, 0.25, 1.5], [5.4, 0.3, 1.1], [8.93, 0.14, 0.7]]) {
      const o = O('sine', f * ratio), e = G(0);
      env(e.gain, at, [[0, 0.0001], [0.004, lv * 0.22], [lasts, 0.0001]], true);
      chain(o, e, bus); o.start(at); o.stop(at + lasts + 0.05);
    }
    // (the stroke itself: a knock, short and bright)
    const k = G(0), kf = F('bandpass', f * 6, 1.2);
    env(k.gain, at, [[0, 0.0001], [0.002, 0.5], [0.06, 0.0001]], true);
    chain(noise('white', at, at + 0.08), kf, k, bus);
  }
  /** The great drum: a skin struck, a low note that falls, and the room after it. `n`: which beat it is (they grow). */
  function drum(at, n, level, pan) {
    const big = Math.min(1, 0.5 + 0.12 * n), bus = G(level * big), f0 = 62 - 4 * Math.min(n, 6);
    send(chain(bus, P(pan * 0.3)), { air: 0.45, hills: 0.3 });
    const o = O('sine', f0), e = G(0);
    env(o.frequency, at, [[0, f0 * 1.7], [0.05, f0], [1.2, f0 * 0.62]], true);
    env(e.gain, at, [[0, 0.0001], [0.008, 1.1], [0.35, 0.5], [1.5, 0.0001]], true);
    chain(o, shaper(1.6), e, bus); o.start(at); o.stop(at + 1.6);
    thud(at, 0.9, 0.7 + 0.08 * n, bus);
    play('thump', { at, gain: 0.8, rate: 0.62 - 0.03 * Math.min(n, 6), to: bus });
    play('deep', { at, gain: 0.5, rate: 0.5, to: bus, shape: [[0, 1], [0.9, 0.3], [2.0, 0.001]] });
  }
  // What is heard while the eyes are open, over the drum and the breaking (which every one of these keeps). Four to
  // choose among by ear (`?gs=` on the page's address: pressure, heart, choir, stone, stars; `bell` is what it first
  // was; `plain`, which is what is played unless another is asked for, is that with its bell and the high shimmer
  // over it taken away and nothing else changed: the voice, the low note, the drum on each beat, all as they were):
  //   pressure  no note at all: the air gone close and dull, a rumble felt more than heard that throbs slowly, and
  //             a stone struck once as they open
  //   heart     a slow double beat, quicker and deeper as the weight comes on; nothing held between the beats
  //   choir     men's voices very low, one note and the fifth over it, swelling on each beat; a deep gong as they open
  //   stone     one great breath drawn in as they open, then stone ground on stone, louder as the weight comes on
  //   stars     the weight of the stars coming down. Made of the game's recordings of great blows (a cinematic hit, a
  //             dark impact, a deep explosion, one far off in the hills), not of notes made here. As they open: all of
  //             them at once, and a note that falls two octaves and more. Held: the ground shaking, a long explosion's
  //             tail turned low, and a sound that is always falling and never arrives (four notes an octave apart,
  //             each going down, each fading in at the top and out at the bottom). Each beat: the blows again, lower
  //             every time, with the falling note; everything else is drawn right back for it.
  const gazeTheme = (() => { try { return new URLSearchParams(location.search).get('gs') || 'plain'; } catch { return 'plain'; } })();
  function gazeWakeAs(theme, place) {
    const at = t(), { pan, near } = hear(place), level = 0.42 + 0.58 * near;
    const bus = G(0), out = G(level * 0.8), stuff = [];
    chain(bus, out, P(pan * 0.35), mix); chain(out, G(0.5), roomIn);
    env(bus.gain, at, [[0, 0], [0.5, 1]]);
    const keep = (o) => { stuff.push(o); return o; };
    // under all of them: a note too low to be more than felt, a hair off from itself in each ear; and what is built, complaining
    const subG = G(0); [[41, -0.7], [41.5, 0.7]].forEach(([f, side]) => { const o = keep(O('sine', f)); chain(o, P(side), subG); o.start(at); }); subG.connect(bus);
    const stressG = G(0); for (const l of [play('stress', { at, loop: true, rate: 0.5, to: stressG }), play('grind', { at, loop: true, rate: 0.45, to: stressG }), play('quake', { at, loop: true, rate: 0.6, low: 240, to: stressG })]) if (l) keep(l);
    stressG.connect(bus);
    const under = (sv, bore, now) => { subG.gain.setTargetAtTime(0.16 + 0.26 * sv, now, 0.1); stressG.gain.setTargetAtTime(Math.min(1, bore / 80) * (0.18 + 0.3 * sv), now, 0.25); };
    const clack = () => { play('knock', { at, gain: 0.9 * level, rate: 0.42, air: 0.5 }); play('rockhit', { at, gain: 0.6 * level, rate: 0.55, air: 0.4 }); thud(at, 0.7 * level, 0.5, mix); };
    const v = { bus, pan, level, n: 0, stuff, feed: under, swell: null };
    if (theme === 'stars') {
      const fall = (when, from, to, lasts, lv) => { const o = O('triangle', from), e = G(0); env(o.frequency, when, [[0, from], [lasts, to]], true); env(e.gain, when, [[0, 0.0001], [0.02, lv], [lasts * 0.7, lv * 0.5], [lasts, 0.0001]], true); chain(o, shaper(2), e); send(e, { air: 0.5, hills: 0.3 }); o.start(when); o.stop(when + lasts + 0.05); };
      const blows = (when, n, lv) => {
        const low = Math.min(n, 6);
        play('cuthit', { at: when, gain: 0.95 * lv, rate: 0.8 - 0.04 * low, pan: pan * 0.3, air: 0.5, hills: 0.3 });
        play('dark', { at: when, gain: 0.8 * lv, rate: 0.75 - 0.03 * low, pan: pan * 0.3, air: 0.4 });
        play('deep', { at: when + 0.03, gain: 0.6 * lv, rate: 0.7, air: 0.3, hills: 0.3 });
        play('thunder', { at: when, gain: 0.5 * lv, rate: 0.7, pan: pan * 0.4, air: 0.5 });
        play('far', { at: when + 0.35, gain: 0.5 * lv, rate: 0.8, hills: 0.6 });
        fall(when, 190 - 12 * low, 34, 1.3 + 0.12 * low, 0.5 * lv);
      };
      blows(at, 0, level); play('slam', { at, gain: 0.8 * level, rate: 0.5, air: 0.4 });
      // held: the ground shaking, and a long explosion's tail, low
      const bedG = G(0); for (const l of [play('quake', { at, loop: true, rate: 0.85, to: bedG }), play('tail', { at, loop: true, rate: 0.5, to: bedG })]) if (l) keep(l);
      bedG.connect(bus);
      // and what is always falling: four notes an octave apart, each going down
      const N = 4, TOP = 440, TURN = 7, fallG = G(0), notes = [];
      for (let i = 0; i < N; i++) for (const off of [0, 5]) { const o = keep(O('triangle', TOP)), g = G(0); o.detune.value = off; chain(o, g, fallG); o.start(at); notes.push({ o, g, i }); }
      chain(fallG, shaper(1.5), F('lowpass', 1200, 0.7), bus); chain(fallG, G(0.8), roomIn);
      v.feed = (sv, bore, now) => {
        under(sv, bore, now);
        bedG.gain.setTargetAtTime(0.35 + 0.5 * sv, now, 0.2);
        fallG.gain.setTargetAtTime(now > at + 0.6 ? 0.2 + 0.3 * sv : 0, now, 0.3);
        for (const nt of notes) { const pos = (((now - at) / TURN + nt.i) % N) / N; nt.o.frequency.setTargetAtTime(TOP * 2 ** (-N * pos), now, 0.02); nt.g.gain.setTargetAtTime(Math.sin(Math.PI * pos) ** 2 * 0.5, now, 0.02); }
      };
      v.swell = (when) => { blows(when, v.n = (v.n ?? 0) + 1, level); bus.gain.cancelScheduledValues(when); bus.gain.setTargetAtTime(0.25, when, 0.01); bus.gain.setTargetAtTime(1, when + 0.3, 0.35); };
    } else if (theme === 'pressure') {
      clack();
      // the air gone close: noise kept very low, and a rumble under it that comes and goes slowly
      const airF = F('lowpass', 220, 0.7), airG = G(0), air = keep(noise('pink', at)); chain(air, airF, airG, bus);
      const rumF = F('lowpass', 70, 1.1), rumG = G(0), rum = keep(noise('brown', at)), throb = keep(O('sine', 0.45)), throbG = G(0); chain(rum, rumF, shaper(2), rumG, bus); chain(throb, throbG, rumG.gain); throb.start(at);
      v.feed = (sv, bore, now) => { under(sv, bore, now); airG.gain.setTargetAtTime(0.14 + 0.3 * sv, now, 0.1); airF.frequency.setTargetAtTime(220 - 110 * sv, now, 0.1); rumG.gain.setTargetAtTime(0.5 + 0.9 * sv, now, 0.15); throbG.gain.setTargetAtTime(0.2 + 0.35 * sv, now, 0.2); throb.frequency.setTargetAtTime(0.45 + 0.5 * sv, now, 0.3); };
    } else if (theme === 'heart') {
      play('thump', { at, gain: 0.8 * level, rate: 0.5, air: 0.3 });
      // a double beat, each a low note that falls: scheduled a beat ahead, quicker and deeper as the weight comes on
      let next = at + 0.5;
      const beat = (when, lv, f0) => { for (const [d, k] of [[0, 1], [0.16, 0.7]]) { const o = O('sine', f0), e = G(0); env(o.frequency, when + d, [[0, f0 * 1.6], [0.06, f0], [0.3, f0 * 0.7]], true); env(e.gain, when + d, [[0, 0.0001], [0.012, lv * k], [0.3, 0.0001]], true); chain(o, shaper(1.4), e, bus); o.start(when + d); o.stop(when + d + 0.4); } };
      v.feed = (sv, bore, now) => { under(sv, bore, now); if (now > next - 0.1) { beat(next, 0.9 + 0.9 * sv, 58 - 14 * sv); next += 1.15 - 0.6 * sv; } };
    } else if (theme === 'choir') {
      // a gong, only its low notes
      { const g = G(0.9 * level); send(g, { air: 0.8 }); for (const [ratio, lv, lasts] of [[1, 1, 5], [2.0, 0.45, 3.5], [2.76, 0.3, 2.4]]) { const o = O('sine', 55 * ratio), e = G(0); env(e.gain, at, [[0, 0.0001], [0.01, lv * 0.5], [lasts, 0.0001]], true); chain(o, e, g); o.start(at); o.stop(at + lasts + 0.05); } thud(at, 0.6 * level, 0.8, mix); }
      // men's voices, low: rough notes heard through the two gaps a mouth saying "oh" makes, nothing above them
      const src = G(1), voiceG = G(0), top = F('lowpass', 900, 0.7);
      [[65.4, 1], [65.9, 1], [64.9, 0.8], [98, 0.55], [98.5, 0.45], [130.8, 0.2]].forEach(([f, lv], i) => { const o = keep(O('sawtooth', f)), vib = keep(O('sine', 4.3 + 0.37 * i)), vg = G(f * 0.004); chain(vib, vg, o.frequency); vib.start(at); chain(o, G(lv), src); o.start(at); });
      for (const [f, q, lv] of [[330, 6, 1], [620, 7, 0.55]]) chain(src, F('bandpass', f, q), G(lv), top);
      chain(top, voiceG, bus); chain(voiceG, G(1.4), roomIn);
      env(voiceG.gain, at, [[0, 0], [1.2, 0.5]]);
      v.feed = (sv, bore, now) => { under(sv, bore, now); if (now > at + 1.3) voiceG.gain.setTargetAtTime(0.5 + 0.7 * sv, now, 0.25); };
      v.swell = (when) => { voiceG.gain.cancelScheduledValues(when); voiceG.gain.setTargetAtTime(2.0, when, 0.05); voiceG.gain.setTargetAtTime(0.9, when + 0.25, 0.4); };
    } else {
      // a breath drawn in: air through a narrowing gap, rising, and cut off
      { const f = F('bandpass', 300, 1.4), g = G(0), n1 = noise('pink', at, at + 1.0); env(f.frequency, at, [[0, 260], [0.85, 1500]], true); env(g.gain, at, [[0, 0.0001], [0.6, 1.3 * level], [0.85, 0.9 * level], [0.9, 0.0001]], true); chain(n1, f, g); send(g, { air: 0.5 }); }
      play('knock', { at: at + 0.9, gain: 0.8 * level, rate: 0.42, air: 0.5 }); play('rockhit', { at: at + 0.9, gain: 0.6 * level, rate: 0.55, air: 0.4 });
      // stone ground on stone
      const grindG = G(0); for (const l of [play('grind', { at: at + 0.9, loop: true, rate: 0.3, to: grindG }), play('icescrape', { at: at + 0.9, loop: true, rate: 0.28, low: 900, to: grindG }), play('creaks', { at: at + 0.9, loop: true, rate: 0.4, to: grindG })]) if (l) keep(l);
      chain(grindG, F('lowpass', 1400, 0.7), bus);
      v.feed = (sv, bore, now) => { under(sv, bore, now); grindG.gain.setTargetAtTime(now > at + 0.9 ? 0.35 + 0.8 * sv : 0, now, 0.2); };
    }
    stare = v;
  }
  function gazeWake(place) {
    if (stare) gazeEnd(0.05);
    if (gazeTheme !== 'bell' && gazeTheme !== 'plain') { gazeWakeAs(gazeTheme, place); return; }
    const bells = gazeTheme === 'bell';
    const at = t(), { pan, near } = hear(place), level = 0.42 + 0.58 * near;
    if (bells) { bell(at, 196, 0.9 * level); play('glint', { at, gain: 0.3 * level, rate: 0.7, air: 0.6 }); }
    // (without the bell, the eyes open on a single low blow)
    else { thud(at, 0.8 * level, 0.9, mix); play('thump', { at, gain: 0.7 * level, rate: 0.55, air: 0.3 }); }
    const bus = G(0), out = G(level * 0.7);
    chain(bus, out, P(pan * 0.35), mix); chain(out, G(0.8), roomIn);
    env(bus.gain, at, [[0, 0], [0.9, 1]]);
    // the voice: two rough notes a hair apart, heard only through the three gaps a mouth makes; they open as the weight comes on
    const voiceG = G(0.5), src = G(1), saws = [98, 98.6, 147.2].map((f, i) => { const o = O('sawtooth', f); chain(o, G(i === 2 ? 0.35 : 1), src); o.start(at); return o; });
    const gaps = [[360, 9, 1], [820, 11, 0.55], [2500, 14, 0.2]].map(([f, q, lv]) => { const band = F('bandpass', f, q); chain(src, band, G(lv), voiceG); return { band, f }; });
    const breath = O('sine', 0.13), breathG = G(0.12); chain(breath, breathG, voiceG.gain); breath.start(at);
    voiceG.connect(bus);
    // the shimmer over it: high thin notes that waver, mostly in the room
    const shimG = G(0), shim = [1568, 2093, 2794].map((f, i) => { const o = O('sine', f), g = G(0.3), l = O('sine', 0.21 + 0.13 * i); chain(l, G(0.3), g.gain); l.start(at); chain(o, g, shimG); o.start(at); return [o, l]; }).flat();
    if (bells) { chain(shimG, G(0.5), bus); chain(shimG, G(2.5), roomIn); }
    // under it: a note too low to be more than felt, a hair off from itself in each ear
    const subG = G(0), subs = [[41, -0.7], [41.5, 0.7]].map(([f, side]) => { const o = O('sine', f); chain(o, P(side), subG); o.start(at); return o; });
    subG.connect(bus);
    // the air gone close: noise, kept low
    const airF = F('lowpass', 260, 0.7), airG = G(0), air = noise('pink', at);
    chain(air, airF, airG, bus);
    // timber and stone under load (recordings, well below their pitch)
    const stressG = G(0), loops = [play('stress', { at, loop: true, rate: 0.5, to: stressG }), play('grind', { at, loop: true, rate: 0.45, to: stressG }), play('quake', { at, loop: true, rate: 0.6, low: 240, to: stressG })].filter(Boolean);
    stressG.connect(bus);
    stare = { bus, voiceG, saws, gaps, shimG, subG, airF, airG, stressG, pan, level, n: 0, stuff: [...saws, breath, ...shim, ...subs, air, ...loops] };
  }
  /** Each frame while they are open: how strong it is (0 to 1), and how many pieces of buildings it bears on. */
  function gazeFeed(s, bore) {
    const v = stare, at = t(), c = 0.1;
    if (v.feed) { v.feed(s, bore, at); return; }
    v.voiceG.gain.setTargetAtTime(0.5 + 0.6 * s, at, c);
    for (const g of v.gaps) g.band.frequency.setTargetAtTime(g.f * (1 + 0.35 * s), at, 0.2);
    for (const o of v.saws) o.detune.setTargetAtTime(-90 * s, at, 0.3);
    v.shimG.gain.setTargetAtTime(0.07 + 0.07 * s, at, c);
    v.subG.gain.setTargetAtTime(0.16 + 0.26 * s, at, c);
    v.airG.gain.setTargetAtTime(0.1 + 0.2 * s, at, c); v.airF.frequency.setTargetAtTime(260 - 120 * s, at, c);
    // (the strain: low between the beats, and up with each)
    { const k = v.hitAt ? Math.exp(-Math.max(0, at - v.hitAt) / 0.4) : 0; v.stressG.gain.setTargetAtTime(Math.min(1, bore / 80) * (0.18 + 0.3 * s) * (0.3 + 2.2 * k), at, 0.04); }
  }
  /** They shut: the voice bends down and is cut off. */
  function gazeEnd(fade = 0.45) {
    const v = stare, at = t();
    if (!v) return;
    for (const o of v.saws ?? []) { o.detune.cancelScheduledValues(at); o.detune.setTargetAtTime(-1400, at, fade / 2.5); }
    v.bus.gain.cancelScheduledValues(at); v.bus.gain.setTargetAtTime(0, at, fade / 3);
    for (const x of v.stuff) x.stop(at + fade * 2 + 0.1);
    stare = null;
  }
  function gazeCue(o) {
    const at = t();
    if (o.what === 'mark') { play('page', { at, gain: 0.5, to: head }); play('glint', { at: at + 0.05, gain: 0.16, rate: 1.3, air: 0.5 }); return; }
    // (cast: the world steps right back, and there is nothing, for as long as the picture is red and black)
    if (o.what === 'open') { duck(at, 0.04, 0.3); return; }
    if (o.what === 'end') { gazeEnd(0.3); return; }
    const { pan, near } = hear(o.p), level = 0.42 + 0.58 * near;
    if (o.what === 'wake') { gazeWake(o.p); return; }
    if (o.what === 'pulse') {
      // (everything else draws back an instant before it)
      const n = o.n ?? 1, when = at + 0.02;
      duck(at, 0.3, 0.22);
      // (where the Gaze's own blast is struck for the beat (music.js), the drum is not)
      if (!o.blast) drum(when, n, level, pan);
      stare?.swell?.(when);
      // What is under it is heard to be crushed on the beat itself, as much as there is of it: what is built (stone
      // and brick broken, and its timber), and trees (wood snapping, leaves). And the strain of it all, which is there
      // the whole time, surges with the beat and sinks back after it (`gazeFeed`).
      const built = Math.min(1, (o.bore ?? 0) / 400), spent = n > 5 ? 0.55 : 1;
      if (o.bore > 12) {
        play('bricks', { at: when, gain: (0.45 + 0.5 * built) * spent * level, rate: 0.85 - 0.03 * Math.min(n, 5), pan: pan * 0.4, air: 0.3 });
        play('rubble', { at: when + 0.03, gain: (0.4 + 0.4 * built) * spent * level, rate: 0.8, pan: pan * 0.4, air: 0.3 });
        play('creaks', { at: when, gain: (0.3 + 0.3 * built) * spent * level, rate: 0.7, pan: pan * 0.4, air: 0.3, shape: [[0, 1], [0.5, 0.5], [1.1, 0.001]] });
      }
      if (o.trees > 0) {
        play('snap', { at: when, gain: 0.7 * spent * level, rate: 0.7, pan: pan * 0.4, air: 0.3 });
        play('crack', { at: when + 0.04, gain: 0.5 * spent * level, rate: 0.6, pan: pan * 0.4, air: 0.3 });
        play('leaves', { at: when + 0.05, gain: 0.5 * spent * level, pan: pan * 0.4, air: 0.3, shape: [[0, 1], [0.6, 0.5], [1.4, 0.001]] });
      }
      if (stare) stare.hitAt = when;
      return;
    }
    if (o.what === 'crack') { play('crack', { at, gain: 0.35 * level, rate: 0.7 + 0.5 * R(), pan: pan * 0.5 + (R() - 0.5) * 0.6, air: 0.3 }) ?? play('rockhit', { at, gain: 0.3 * level, rate: 0.8, pan: pan * 0.5, air: 0.3 }); return; }
    if (o.what === 'ground') {
      const deep = Math.min(1, (o.depth ?? 1) / 1.6);
      play('rockbreak', { at, gain: (0.4 + 0.4 * deep) * level, rate: 0.8, pan: pan * 0.4, air: 0.3 });
      play('rockup', { at: at + 0.08, gain: (0.3 + 0.3 * deep) * level, rate: 0.7, pan: pan * 0.4, air: 0.3 });
      play('dust', { at: at + 0.5, gain: 0.4 * level, pan: pan * 0.3, air: 0.2 });
      return;
    }
    if (o.what === 'shut') {
      gazeEnd(o.stomp ? 0.2 : 0.45);
      const g = G(level); send(chain(g, P(pan * 0.4)), { air: 0.4, hills: 0.4 });
      if (o.stomp) {
        // one blow, half a beat after the bell, with a long tail
        const when = at + 0.12;
        duck(at, 0.25, 0.2);
        drum(when, 5, level, pan);
        play('slam', { at: when, gain: 0.9, rate: 0.5, to: g });
        play('boom', { at: when, gain: 0.5, rate: 0.6, low: 500, to: g, shape: [[0, 1], [1.4, 0.3], [3.2, 0.001]] });
        if (o.bore > 12) play('bricks', { at: when + 0.1, gain: 0.6, rate: 0.85, to: g });
      } else {
        thud(at, 1.0, 1.2, g);
        play('slam', { at, gain: 0.6, rate: 0.45, to: g });
        if (o.bore > 12) play('rubble', { at: at + 0.08, gain: 0.5, rate: 0.7, to: g });
      }
    }
  }
  // ---- Smite
  // Gathered: a crackle, nearer and quicker the longer it is held, over a low hum. Thrown: one sharp stroke. Then
  // nothing at all, for the length of a held breath. Then the sky's answer: thunder at the place, a blow with a long
  // tail, and it rolling back from the hills; and the forks after it, each a crack.
  // ---- Earth's dragons: recordings of wood and of beasts. Many go at once (eight dragons, three bursts each, and
  // hundreds of timbers), so every kind is thinned: the more of it just now, the quieter the next; and the small
  // ones (creaks, cracks, timbers landing) are let through only so often, each at its own pitch.
  const dg = { then: {}, crowd: {}, last: 0 };
  /** How many of this kind have just gone, fading over `lasts` s; this one is then counted too. */
  const crowd = (kind, at, lasts) => { const c = dg.crowd[kind] ?? (dg.crowd[kind] = { n: 0, at }); c.n *= Math.exp(-Math.max(0, at - c.at) / lasts); c.at = at; return c.n++; };
  /** Whether this kind may sound again yet: no nearer together than `every` s. */
  const due = (kind, at, every) => { if (at - (dg.then[kind] ?? -9) < every) return false; dg.then[kind] = at; return true; };
  /** Vermilion: pmar's sounds for it (a crack as it is loosed, a boom and broken rock where it bursts), made to bear eight a second. */
  function vermilionCue(o) {
    const at = t();
    if (o.what === 'shot') {
      // (one for each press: low and round, each a little higher than the one before, and the eighth the fullest)
      const n = o.n ?? 1, last = n >= 8;
      play('wardzap', { at, gain: last ? 0.36 : 0.2 + 0.012 * n, rate: 0.82 + 0.035 * n + 0.04 * (R() - 0.5), low: last ? 7000 : 4200, to: head, shape: [[0, 1], [0.12, 0.5], [0.4, 0.001]] })?.stop(at + 0.45);
      return;
    }
    // (vermilion.js also tells of the eighth coming and of the eight ready again: nothing is heard for those)
    if (o.what !== 'burst') return;
    // (its burst: fewer and lower the more of them have just gone, but for the last, which is whole)
    const { pan, near } = hear(o), c = crowd('vermilion', at, 0.5), k = (0.35 + 0.65 * near) / Math.sqrt(1 + 0.6 * c);
    play('boom', { at, gain: (o.last ? 0.8 : 0.5) * k, rate: (o.last ? 1 : 1.25) + 0.15 * (R() - 0.5), pan: pan * 0.5, air: 0.3 });
    if (o.last || due('redrock', at, 0.16)) play('rockbreak', { at, gain: (o.last ? 0.5 : 0.3) * k, rate: 0.9 + 0.3 * R(), pan: pan * 0.5, air: 0.3 });
  }
  function dragonCue(o) {
    const at = t(), { pan, near } = hear(o), lv = 0.4 + 0.6 * near;
    if (o.what === 'loose') {
      // one roar for all of them, deep, as the ground begins to go
      const many = Math.min(1, (o.n ?? 1) / 8);
      // (near its own pitch and with its bottom taken off, or it is one more rumble among the rest and no voice; and a
      // screech over it, which is what is heard of a roar from far off)
      play('dgroar', { at: at + 0.04, gain: 0.85 + 0.15 * many, rate: 0.95, high: 110, pan: pan * 0.3, air: 0.4, hills: 0.5, shape: [[0, 0.5], [0.1, 1], [0.5, 0.9], [0.85, 0.4], [1.6, 0.25], [3, 0.05]] });
      play('dgscreech', { at: at + 0.1, gain: 0.5 + 0.15 * many, rate: 0.62, low: 5000, pan: pan * 0.3, air: 0.5, hills: 0.5 });
      return;
    }
    if (o.what === 'rise') {
      // it breaks out: the weight of it, and heavy wood cracking over a rumble
      const k = 1 / Math.sqrt(1 + crowd('rise', at, 0.5));
      play('thump', { at, gain: 0.7 * lv * k, rate: 0.45 });
      play('dgcrack', { at, gain: 0.65 * lv * k, rate: 0.8 + 0.3 * R(), pan: pan * 0.6, air: 0.2, shape: [[0, 1], [0.2, 0.7], [0.5, 0.22], [1.2, 0.08], [2.4, 0.02]] });
      if (due('split', at, 0.22)) play('dgtear', { at: at + 0.03, gain: 0.22 * lv, rate: 0.45 + 0.15 * R(), pan, low: 3200, air: 0.3 });
      return;
    }
    if (o.what === 'coil') {
      // it gathers: air drawn in, ending on the burst; and now and then its wood creaking up to the snap
      const eta = Math.min(0.6, Math.max(0.1, o.eta ?? 0.3));
      if (due('draw', at, 0.1)) { const r = 0.9 + 0.25 * R(); play('dgrush', { at: at + Math.max(0, eta - 0.53 / r), from: Math.max(0, 0.53 - eta * r), rev: true, gain: 0.34 * lv, rate: r, pan }); }
      if (due('creak', at, 0.3)) { const r = 0.68 + 0.2 * R(); play('dgcreak', { at: at + Math.max(0, eta - 0.45 / r), from: Math.max(0, 0.45 - eta * r), gain: 0.4 * lv, rate: r, pan, low: 2800, air: 0.2 }); }
      return;
    }
    if (o.what === 'burst') {
      const kn = o.kn ?? 1, c = crowd('burst', at, 0.22), last = kn >= 3, big = o.big ?? 1;
      const g = G((lv * big) / Math.sqrt(1 + c)); send(chain(g, P(pan * 0.7)), { air: 0.35, hills: 0.45 });
      // the blow, at once and deeper each time (and a knock an octave up, for where the depth of it is not heard); its
      // ring of air clapping. When many burst together, only so many get these: the rest are air alone.
      if (due('blow', at, 0.1)) {
        const r = 0.98 - 0.07 * kn + 0.1 * R();
        play('dgpunch', { at, gain: 1.0, rate: r, to: g }); play('dgpunch', { at, gain: 0.4, rate: r * 1.9, to: g });
        play('dgclap', { at, from: 0.1, gain: 0.8, rate: 0.85 + 0.3 * R(), to: g, shape: [[0, 1], [0.22, 0.6], [0.5, 0.2], [1.3, 0.03]] });
      }
      // the air thrown aside, and it tearing away: longest and lowest on its last, into the dive
      play('dgrush', { at: at + 0.015, gain: 0.7, rate: 0.8 + 0.25 * R(), to: g });
      play('dgwhoosh', { at, gain: last ? 0.9 : 0.5, rate: last ? 0.78 + 0.1 * R() : 1.05 + 0.3 * R(), to: g, shape: last ? null : [[0, 1], [0.25, 0.7], [0.5, 0.15], [1.2, 0.02]] });
      // its roar with it, short: not every dragon's every time, when many go together
      if (due('bark', at, 0.22)) {
        play('dgbark', { at: at + 0.02, gain: 0.8 * lv * big, rate: 0.85 + 0.2 * R(), high: 120, pan: pan * 0.7, air: 0.4, hills: 0.4, shape: [[0, 1], [0.45, 0.85], [0.75, 0.25], [1.2, 0.02]] });
        play('dgshout', { at: at + 0.02, gain: 0.5 * lv * big, rate: 0.7 + 0.15 * R(), pan: pan * 0.7, air: 0.4 });
        // (and on its last, into the dive, it screams)
        if (last) play('dgscreech', { at: at + 0.03, gain: 0.55 * lv, rate: 0.72 + 0.1 * R(), low: 5000, pan: pan * 0.7, air: 0.5, hills: 0.4 });
        if (c < 0.5) play('dgsub', { at: at + 0.03, gain: 0.15 * lv, rate: 0.6 + 0.1 * R(), shape: [[0, 1], [0.3, 0.6], [0.55, 0.08], [1, 0.01]] });
      }
      return;
    }
    if (o.what === 'strike') {
      const k = 1 / Math.sqrt(1 + crowd('strike', at, 0.3));
      play('boom', { at, gain: k, rate: 0.75 }); play('slam', { at, gain: 0.9 * k, rate: 0.5 });
      // (wood driven in, where a pillar is stone breaking)
      play('dgsmash', { at, gain: 0.95 * k, rate: 0.68 + 0.15 * R(), pan: pan * 0.5, air: 0.4, hills: 0.3 });
      play('dgdebris', { at: at + 0.04, gain: 0.6 * k, rate: 0.75 + 0.2 * R(), pan: pan * 0.5, air: 0.3 });
      return;
    }
    if (o.what === 'crumble') {
      const k = lv / Math.sqrt(1 + crowd('crumble', at, 0.4));
      play('dgcrush', { at, gain: 0.45 * k, rate: 0.55 + 0.15 * R(), pan, low: 3600, air: 0.3 });
      play('dgtear', { at: at + 0.07 + 0.08 * R(), gain: 0.3 * k, rate: 0.45 + 0.15 * R(), pan, low: 3200, air: 0.3 });
      return;
    }
    if (o.what === 'land') {
      // a timber comes down: one of four heavy landings, never the same twice running, and lighter wood among them
      // (hundreds come down when eight dragons break: together they are a rumble under what is still going on, never over it)
      if (!due('land', at, 0.11)) return;
      const k = lv / (1 + 0.45 * crowd('land', at, 0.6));
      let n; do n = 1 + Math.floor(R() * 4); while (n === dg.last);
      dg.last = n;
      play(`dgland${n}`, { at, gain: 0.34 * k, rate: 0.9 + 0.5 * R(), pan, air: 0.25 });
      if (R() < 0.35) play('dgclatter', { at: at + 0.02, gain: 0.28 * k, rate: 0.6 + 0.3 * R(), pan, low: 4000 });
    }
  }

  let wrathHum = null;
  function smiteCue(o) {
    const at = t();
    if (o.what === 'gather') {
      if (wrathHum) return;
      const g = G(0); send(g, { air: 0.3 });
      env(g.gain, at, [[0, 0], [0.4, 0.5]]);
      const hum = play('wardhum', { at, loop: true, rate: 0.55, to: g }), buzz = play('shock', { at, loop: true, rate: 0.6, gain: 0.5, to: g });
      wrathHum = { g, stuff: [hum, buzz].filter(Boolean) };
      return;
    }
    if (o.what === 'crackle') { const h = o.heat ?? 0; play('zap', { at, gain: 0.25 + 0.4 * h, rate: 0.7 + 0.5 * R(), pan: R() - 0.5, air: 0.3 }); if (wrathHum) wrathHum.g.gain.setTargetAtTime(0.5 + 0.9 * h, at, 0.2); return; }
    const hum = () => { if (!wrathHum) return; const w = wrathHum; wrathHum = null; w.g.gain.cancelScheduledValues(at); w.g.gain.setTargetAtTime(0, at, 0.03); for (const x of w.stuff) x.stop(at + 0.3); };
    if (o.what === 'end') { hum(); return; }
    const { pan, near } = hear(o.p), level = 0.5 + 0.5 * near, m = o.might ?? 0.5;
    if (o.what === 'throw') {
      hum();
      play('zap', { at, gain: 1.0, rate: 0.85, to: head }); play('thunder', { at, gain: 0.7 * level, rate: 1.25, pan: pan * 0.4, air: 0.4 }); play('swoosh', { at, gain: 0.5, rate: 1.4, to: head });
      return;
    }
    if (o.what === 'plant') {
      // (it goes into the ground: a crack, and a blow under it)
      const g = G(level * (0.6 + 0.4 * m)); send(chain(g, P(pan * 0.3)), { air: 0.4 });
      play('thunder', { at, gain: 0.8, rate: 1.3, to: g }); play('slam', { at, gain: 0.7, rate: 0.7, to: g }); play('zap', { at, gain: 0.7, rate: 0.6, to: g });
      thud(at, 0.7, 0.8, g);
      return;
    }
    if (o.what === 'strike') {
      const g = G(level * (0.7 + 0.5 * m)); send(chain(g, P(pan * 0.3)), { air: 0.5, hills: 0.5 });
      play('thunder', { at, gain: 1.0, rate: 0.6 - 0.12 * m, to: g }); play('thunder', { at: at + 0.05, gain: 0.8, rate: 0.9, to: g });
      play('boom', { at, gain: 0.8 + 0.3 * m, rate: 0.7 - 0.15 * m, to: g }); play('deep', { at: at + 0.02, gain: 0.7 + 0.3 * m, rate: 0.75, to: g });
      play('slam', { at, gain: 0.8, rate: 0.5, to: g }); play('shock', { at, gain: 0.7, rate: 0.5, to: g });
      play('tail', { at: at + 0.1, gain: 0.5 + 0.4 * m, rate: 0.8, to: g, shape: [[0, 1], [2.5, 0.4], [6, 0.001]] });
      play('far', { at: at + 0.5, gain: 0.5 + 0.4 * m, rate: 0.75, hills: 0.7 });
      thud(at, 1.1, 1.3, g);
      if (m > 0.4) play('rubble', { at: at + 0.15, gain: 0.5 * m, rate: 0.8, to: g });
      return;
    }
    if (o.what === 'fork') { play('zap', { at, gain: 0.5 * level, rate: 0.55 + 0.5 * R(), pan: pan * 0.4 + (R() - 0.5) * 0.8, air: 0.4 }); if (R() < 0.5) play('thunder', { at, gain: 0.3 * level, rate: 1.1 + 0.5 * R(), pan: (R() - 0.5), air: 0.4 }); }
  }
  let bite = null;
  const wards = { you: null, foe: null };
  let cleaveDraw = null, domainHum = null, domainCut = 0, domainWater = null, domainPlash = 0;
  // ---- Gather: the ground groaning as it is pulled up, stone grinding in the air, the wind going up to the ball; slab
  // after slab tearing out of the meadow and striking it; then nothing at all; then it lands. All of it recordings
  // (the ones the hill and the Cleave have), none of it made here.
  let moon = null, moonTore = 0, moonStruck = 0, moonFell = 0;
  function moonShut(v, fade = 0.3) { const at = t(); v.bus.gain.cancelScheduledValues(at); v.bus.gain.setTargetAtTime(0, at, fade / 3); for (const s of v.stuff) s?.stop(at + fade * 2 + 0.1); moon = null; }
  // What of it sounds for long (its landing rolls on for a quarter of a minute) is kept count of, so that it can be
  // stopped: at once when the meadow is put back or time is wound back over it, and gently when another is begun.
  const moonVoices = [];
  const mp = (name, o) => { const v = play(name, o); if (v) { if (moonVoices.length > 240) moonVoices.splice(0, 120); moonVoices.push(v); } return v; };
  function moonHush(fade) {
    const at = t();
    for (const v of moonVoices) { try { v.level.gain.cancelScheduledValues(at); v.level.gain.setTargetAtTime(0, at, fade / 3); v.stop(at + fade + 0.05); } catch { /* it had ended */ } }
    moonVoices.length = 0;
  }
  function moonOpen() {
    moonHush(1.2);
    if (moon) moonShut(moon, 0.1);
    const at = t(), bus = G(1), stuff = [];
    chain(bus, pre); chain(bus, G(0.3), roomIn);
    const loop = (name, rate, low = 0) => { const g = G(0), s = play(name, { at, loop: true, rate, low, to: g }); g.connect(bus); if (s) stuff.push(s); return { g, s }; };
    moon = { bus, stuff, quake: loop('quake', 0.8, 300), grind: loop('grind', 0.5), wind: loop('wind', 0.55), stress: loop('stress', 0.42) };
    play('swoosh', { at, gain: 0.45, rate: 0.55 }); play('glint', { at, gain: 0.22, rate: 0.5, air: 0.3 });
  }
  function moonFeed(g) {
    const at = t(), ph = g.phase;
    if ((ph === 'rise' || ph === 'gather') && !moon) moonOpen();
    if (!moon) return;
    if (ph === 'idle' || ph === 'after' || ph === 'fade') { moonShut(moon, ph === 'after' ? 0.05 : 0.4); return; }
    // (louder and lower the bigger the ball; and when it is let go, all of it stops)
    const h = g.heat, still = ph === 'fall' ? 0 : 1 - g.quiet, c = ph === 'gather' ? 0.14 : 0.05;
    // (kept under the choir, which is what is to be heard: these are felt more than heard)
    moon.quake.g.gain.setTargetAtTime((0.16 + 0.62 * h) * still, at, c);
    moon.grind.g.gain.setTargetAtTime((0.03 + 0.34 * h) * still, at, c);
    moon.wind.g.gain.setTargetAtTime((0.12 + 0.4 * h) * still, at, c);
    moon.stress.g.gain.setTargetAtTime((0.06 + 0.3 * h + 0.5 * (g.tremble > 0.9 ? 1 : 0)) * still, at, c);
    if (moon.wind.s) moon.wind.s.playbackRate.setTargetAtTime(0.55 + 0.5 * h, at, 0.3);
  }
  function moonCue(what, o) {
    const at = t();
    if (what === 'gatherClear') { moonHush(0.18); return; }
    if (what === 'gatherTear') {
      // a slab comes out of the ground: rock cracking and lifting, lower the bigger it is (no more than ten a second are heard)
      if (at - moonTore < 0.1) return; moonTore = at;
      const { pan, near } = hear(o), big = Math.min(1, o.size / 6), name = ['rockup', 'rockbreak', 'crack'][Math.floor(Math.random() * 3)];
      mp(name, { at, gain: (0.22 + 0.5 * big) * (0.3 + 0.7 * near), rate: 1.15 - 0.5 * big + 0.12 * (Math.random() - 0.5), pan: pan * 0.8 });
    } else if (what === 'gatherDock') {
      // and strikes the ball, far up: a dull knock, late by the time it takes to come down
      if (at - moonStruck < 0.13) return; moonStruck = at;
      const big = Math.min(1, o.size / 6);
      mp(Math.random() < 0.5 ? 'rockhit' : 'thump', { at: at + 0.15, gain: 0.16 + 0.42 * big, rate: 0.78 - 0.3 * big + 0.1 * (Math.random() - 0.5), low: 1700 });
    } else if (what === 'gatherBeam') {
      // its beam strikes the ground: a crack of light, and the ground answering low
      const { pan, near } = hear(o), level = 0.5 + 0.5 * near;
      mp('zap', { at, gain: 0.5 * level, rate: 0.55, pan: pan * 0.5, air: 0.3 });
      mp('thunder', { at, gain: 0.55 * level, rate: 1.25, pan: pan * 0.4, air: 0.3, shape: [[0, 1], [1.2, 0.5], [2.6, 0.001]] })?.stop(at + 2.8);
      mp('slam', { at: at + 0.03, gain: 0.6 * level, rate: 0.6, air: 0.25 });
      mp('deep', { at: at + 0.05, gain: 0.5 * level, rate: 0.8 });
      mp('rockbreak', { at: at + 0.12, gain: 0.5 * level, rate: 0.7, pan: pan * 0.6 });
    } else if (what === 'gatherStrain') {
      // the ball strains against itself before it is crushed: stone under load, rising
      mp('stress', { at, gain: 0.7, rate: 0.7, shape: [[0, 0.05], [0.45, 0.8], [0.6, 1], [0.66, 0.001]] })?.stop(at + 0.72);
      mp('creaks', { at, gain: 0.45, rate: 0.6, shape: [[0, 0.1], [0.55, 1], [0.66, 0.001]] })?.stop(at + 0.72);
    } else if (what === 'gatherCrush') {
      // and is crushed: everything in it breaks at once, far up, and the blow of it comes down
      duck(at, 0.5, 0.5);
      mp('rockbreak', { at, gain: 1.0, rate: 0.52 - 0.05 * o.n, air: 0.2 });
      mp('crack', { at, gain: 0.95, rate: 0.6, air: 0.25 });
      mp('crack', { at: at + 0.06, gain: 0.7, rate: 0.9, air: 0.25 });
      mp('thunder', { at, gain: 0.6, rate: 1.5, air: 0.3, shape: [[0, 1], [0.5, 0.5], [1.1, 0.001]] })?.stop(at + 1.2);
      mp('boom', { at: at + 0.03, gain: 0.55, rate: 0.8, air: 0.3 });
      mp('slam', { at: at + 0.02, gain: 0.9, rate: 0.5, air: 0.25 });
      mp('deep', { at: at + 0.04, gain: 0.85, rate: 0.7 });
      mp('rubble', { at: at + 0.1, gain: 0.5, rate: 0.75, low: 2600, shape: [[0, 1], [0.8, 0.4], [1.6, 0.001]] })?.stop(at + 1.8);
      mp('shock', { at: at + 0.05, gain: 0.4, rate: 0.6, air: 0.3 });
    } else if (what === 'gatherWhoosh') {
      // The shock is heard coming and going by: a rush of air that swells to the instant it is there (`lead` s from
      // now) and tears away after it. It is inside the head, with what tells you a blow has landed: the roar of the
      // landing does not press it down.
      const tp = at + o.lead, v = 0.75 + 0.5 * o.near;
      mp('swoosh', { at: tp - 0.5, gain: 1.5 * v, rate: 0.55, to: head, shape: [[0, 0.05], [0.42, 0.7], [0.5, 1], [1.2, 0.5], [2.6, 0.001]] })?.stop(tp + 2.3);
      mp('swoosh', { at: tp - 0.22, gain: 1.1 * v, rate: 0.9, to: head });
      mp('rush', { at: Math.max(at, tp - 0.4), gain: 1.3 * v, rate: 1.0, to: head, shape: [[0, 0.05], [0.36, 0.8], [0.44, 1], [1.0, 0.45], [2.4, 0.001]] })?.stop(tp + 2.2);
      mp('gusts', { at: Math.max(at, tp - 0.3), gain: 1.0 * v, rate: 1.15, to: head, shape: [[0, 0.1], [0.3, 1], [1.2, 0.5], [3.2, 0.001]] })?.stop(tp + 3.1);
      mp('wind', { at: tp, gain: 0.8 * v, rate: 0.8, shape: [[0, 0.6], [0.2, 1], [2, 0.4], [4.5, 0.001]] })?.stop(tp + 4.7);
    } else if (what === 'gatherWave') {
      // the wall of air from where it landed reaches whoever cast it
      // (the blow of it on the body as it arrives; its rush is `gatherWhoosh`)
      mp('thump', { at, gain: 0.9 + 0.5 * o.near, rate: 0.55, to: head });
      mp('shock', { at, gain: 0.6 + 0.4 * o.near, rate: 0.7, to: head });
      mp('dust', { at: at + 0.1, gain: 0.7, rate: 0.9 });
      mp('leaves', { at: at + 0.15, gain: 0.4, rate: 0.9, shape: [[0, 1], [1.5, 0.5], [3, 0.001]] })?.stop(at + 3.2);
    } else if (what === 'gatherHush') {
      // let go: everything stops, and the stillness is all but silence
      duck(at, 0.05, 1.7);
      mp('glint', { at, gain: 0.18, rate: 0.4, rev: true, low: 2400, shape: [[0, 1], [0.5, 0.001]] })?.stop(at + 0.6);
    } else if (what === 'gatherFall') {
      // it comes down: the air it pushes, louder until it lands
      mp('rush', { at, gain: 0.7, rate: 0.5, shape: [[0, 0.03], [1.1, 0.5], [1.8, 1], [2.2, 0.001]] })?.stop(at + 2.4);
      // (and the fire it falls in: a roar that comes up under the choir)
      mp('fireball', { at: at + 0.1, gain: 0.6, rate: 0.6, shape: [[0, 0.05], [0.8, 0.6], [1.7, 1], [2.1, 0.001]] })?.stop(at + 2.3);
      mp('firewind', { at: at + 0.1, gain: 0.5, rate: 0.75, shape: [[0, 0.05], [1.0, 0.7], [1.8, 1], [2.1, 0.001]] })?.stop(at + 2.3);
    } else if (what === 'gatherImpact') {
      const { pan, near } = hear(o), level = 0.55 + 0.45 * near;
      mp('boom', { at, gain: 1.0 * level, rate: 0.6, pan: pan * 0.4, air: 0.35, hills: 0.5 });
      mp('boom', { at: at + 0.35, gain: 0.7 * level, rate: 0.42, pan: -pan * 0.3, air: 0.4, hills: 0.7 });
      mp('thunder', { at: at + 0.1, gain: 0.7 * level, rate: 0.7, air: 0.4, hills: 0.6 });
      // (and the fire of it: a ball of it going up, and the place burning after)
      mp('fireball', { at: at + 0.35, gain: 0.9 * level, rate: 0.45, air: 0.3 });
      mp('firewind', { at: at + 0.4, gain: 0.7 * level, rate: 0.6, shape: [[0, 1], [3, 0.7], [7, 0.3], [11, 0.001]] })?.stop(at + 11.5);
      mp('thunder', { at: at + 1.1, gain: 0.5 * level, rate: 0.5, air: 0.5, hills: 0.8 });
      mp('rockbreak', { at, gain: 0.9 * level, rate: 0.45, pan: pan * 0.5 });
      mp('slam', { at, gain: 0.95 * level, rate: 0.4, air: 0.3 });
      mp('deep', { at, gain: 1.0 * level, rate: 0.6 });
      mp('dark', { at: at + 0.4, gain: 0.7 * level, rate: 0.6 });
      mp('quake', { at, gain: 1.3 * level, rate: 0.8, low: 280, shape: [[0, 1], [2, 0.8], [5, 0.4], [9, 0.06], [11.5, 0.001]] })?.stop(at + 12);
      mp('rubble', { at: at + 0.25, gain: 0.9 * level, rate: 0.85, pan: pan * 0.7, air: 0.25 });
      mp('rubble', { at: at + 1.8, gain: 0.5 * level, rate: 0.7, pan: -pan * 0.4, air: 0.3 });
      mp('dust', { at: at + 1.2, gain: 0.7 * level, pan: pan * 0.5, air: 0.2 });
      mp('far', { at: at + 0.9, gain: 0.45 * level, rate: 0.8, low: 1500, pan: -pan * 0.5, shape: [[0, 1], [3, 0.5], [7, 0.02]] })?.stop(at + 8.5);
      mp('tail', { at: at + 0.06, gain: 0.5 * level, rate: 0.7, air: 0.3, shape: [[0, 1], [2, 0.8], [5, 0.4], [9, 0.1], [15, 0.003]] })?.stop(at + 16);
    } else if (what === 'gatherLand') {
      // a piece of it lands
      if (at - moonFell < 0.09) return; moonFell = at;
      const { pan, near } = hear(o), big = Math.min(1, o.size / 6);
      mp('rockhit', { at, gain: (0.25 + 0.5 * big) * (0.25 + 0.75 * near), rate: 0.95 - 0.4 * big, pan: pan * 0.8 });
    }
  }

  // ---- Zenith (zenith.js): a fire burning over the staff, louder and lower the bigger it is; the leap; the throw;
  // the landing. Recordings the other spells have, until it has its own. ----
  // (dulled with the world while time is stopped (timeFeed): what burns goes by `sunOut`, what is felt in the head by `sunHead`)
  const sunOut = G(1), sunEars = F('lowpass', 20000, 0.5), sunHead = G(1), sunHeadEars = F('lowpass', 20000, 0.5);
  chain(sunOut, sunEars, pre); chain(sunHead, sunHeadEars, head);
  let sun = null;
  function sunShut(fade = 0.3) { if (!sun) return; const at = t(), v = sun; v.bus.gain.cancelScheduledValues(at); v.bus.gain.setTargetAtTime(0, at, fade / 3); for (const s of v.stuff) s?.stop(at + fade * 2 + 0.1); sun = null; }
  function sunFeed(z) {
    const at = t(), ph = z.phase, on = ph === 'form' || ph === 'rise' || ph === 'aloft' || ph === 'flight';
    if (on && !sun) {
      const bus = G(1), stuff = [];
      chain(bus, sunOut); chain(bus, G(0.25), roomIn);
      const loop = (name, rate) => { const g = G(0), s = play(name, { at, loop: true, rate, to: g }); g.connect(bus); if (s) stuff.push(s); return { g, s }; };
      sun = { bus, stuff, fire: loop('firetex', 0.8), wind: loop('firewind', 0.7), stove: loop('stove', 0.9), low: loop('quake', 0.7) };
    }
    if (!sun) return;
    if (!on) { sunShut(0.12); return; }
    const k = Math.min(1, z.might / 9), c = 0.12;
    sun.fire.g.gain.setTargetAtTime(0.25 + 0.75 * k, at, c);
    sun.wind.g.gain.setTargetAtTime(0.1 + 0.8 * k, at, c);
    sun.stove.g.gain.setTargetAtTime(0.5 * (1 - k), at, c);
    sun.low.g.gain.setTargetAtTime(0.45 * k, at, c);
    if (sun.fire.s) sun.fire.s.playbackRate.setTargetAtTime(0.9 - 0.3 * k, at, 0.3);
  }
  // ---- the Sun That Walks's own sun, while it is off his neck or in his hands (thrown, clapped, crushed) ----
  // A moan of fire: the singularity's howl (a wind slowed, heard only through three narrow gaps that waver), made of a
  // fire's wind in place of the wind's. Under it coals, the fire itself, and the ground. Recordings only. It comes
  // from where his sun is: louder the nearer and the bigger it is, and lower, with iron groaning, once it is black.
  let tsun = null;
  function titanSunShut(fade = 0.6) { if (!tsun) return; const at = t(), v = tsun; v.bus.gain.cancelScheduledValues(at); v.bus.gain.setTargetAtTime(0, at, fade / 3); for (const s of v.stuff) { try { s?.stop(at + fade * 2 + 0.1); } catch { /* it had ended */ } } tsun = null; }
  function titanSunFeed(z) {
    const at = t();
    if (z?.on && !tsun) {
      const bus = G(0), pan = P(0), stuff = [];
      chain(bus, pan, sunOut); chain(bus, G(0.3), roomIn);
      const loop = (name, rate, low = 0) => { const g = G(0), s = play(name, { at, loop: true, rate, low, to: g }); g.connect(bus); if (s) stuff.push(s); return { g, s }; };
      const moanIn = G(7), moanG = G(0), src = play('firewind', { at, loop: true, rate: 0.45, to: moanIn });
      if (src) stuff.push(src);
      const bands = [110, 155.6, 233.1].map((f, i) => { const band = F('bandpass', f, 14), l = O('sine', 0.11 + 0.07 * i); chain(l, G(f * 0.06), band.frequency); l.start(at); stuff.push(l); chain(moanIn, band, moanG); return { band, f }; });
      moanG.connect(bus);
      tsun = { bus, pan, stuff, bands, moanG, coals: loop('stove', 0.8), fire: loop('firetex', 0.7), low: loop('quake', 0.55, 220), groan: loop('stress', 0.42) };
    }
    if (!tsun) return;
    if (!z?.on) { titanSunShut(0.6); return; }
    const h = hear(z), k = Math.min(1, Math.max(0, z.k)), dark = z.dark ? 1 : 0, c = 0.15;
    tsun.bus.gain.setTargetAtTime(0.2 + 0.8 * h.near * h.near, at, 0.2);
    tsun.pan.pan.setTargetAtTime(Math.max(-1, Math.min(1, h.pan * 0.8)), at, 0.1);
    tsun.moanG.gain.setTargetAtTime(0.5 + 0.7 * k, at, c);
    for (const b of tsun.bands) b.band.frequency.setTargetAtTime(b.f * (0.85 + 0.55 * k) * (1 - 0.35 * dark), at, 0.4);
    tsun.coals.g.gain.setTargetAtTime(0.5, at, c);
    tsun.fire.g.gain.setTargetAtTime(0.3 + 0.5 * k, at, c);
    tsun.low.g.gain.setTargetAtTime(0.4 * k + 0.3 * dark, at, c);
    tsun.groan.g.gain.setTargetAtTime(0.6 * dark, at, 0.3);
  }
  // ---- the body of the Sun That Walks: never silent. Coals, a low fire and the ground under him, from where he
  // stands, louder the nearer he is and the further he is worn down; and rock grinding while he moves hard.
  // Recordings only (what the fires and the falling rock of the meadow are already made of).
  let tbody = null;
  function titanBodyShut(fade = 0.8) { if (!tbody) return; const at = t(), v = tbody; v.bus.gain.cancelScheduledValues(at); v.bus.gain.setTargetAtTime(0, at, fade / 3); for (const s of v.stuff) { try { s?.stop(at + fade * 2 + 0.1); } catch { /* it had ended */ } } tbody = null; }
  function titanBodyFeed(z) {
    const at = t();
    if (z?.on && !tbody) {
      const bus = G(0), pan = P(0), stuff = [];
      chain(bus, pan, sunOut); chain(bus, G(0.25), roomIn);
      const loop = (name, rate, low = 0) => { const g = G(0), s = play(name, { at, loop: true, rate, low, to: g }); g.connect(bus); if (s) stuff.push(s); return { g, s }; };
      tbody = { bus, pan, stuff, coals: loop('stove', 0.7), fire: loop('firetex', 0.55, 520), low: loop('quake', 0.5, 170), grind: loop('grind', 0.42, 1800), roar: loop('firewind', 0.6), blast: loop('stove', 0.45) };
    }
    if (!tbody) return;
    if (!z?.on) { titanBodyShut(0.8); return; }
    const h = hear(z), k = Math.min(1, Math.max(0, z.heat ?? 0)), m = Math.min(1, Math.max(0, z.move ?? 0)), c = 0.2;
    // (in his last third he roars as a furnace does: a fire's wind, and coals blown on, over all the rest)
    const r = Math.min(1, Math.max(0, z.roar ?? 0));
    tbody.bus.gain.setTargetAtTime((0.06 + 0.94 * h.near * h.near) * (0.5 + 0.5 * k) * 0.6 * (1 + 0.7 * r), at, 0.25);
    tbody.roar.g.gain.setTargetAtTime(0.85 * r, at, 0.3); tbody.blast.g.gain.setTargetAtTime(0.5 * r, at, 0.3);
    tbody.pan.pan.setTargetAtTime(Math.max(-1, Math.min(1, h.pan * 0.7)), at, 0.12);
    tbody.coals.g.gain.setTargetAtTime(0.55, at, c);
    tbody.fire.g.gain.setTargetAtTime(0.15 + 0.5 * k, at, c);
    tbody.low.g.gain.setTargetAtTime(0.25 + 0.3 * k, at, c);
    tbody.grind.g.gain.setTargetAtTime(0.6 * m, at, 0.12);
  }
  /** A foot of his comes down (`k`: how hard, a walk's or a run's): rock on ground, the weight under it, and what it throws up. */
  let tstepAt = -9;
  function titanStep(o) {
    const at = t(); if (at - tstepAt < 0.14) return; tstepAt = at;
    // (the great rock blow a stone wall falls with, pitched down; a huge thing struck once; the low thud and the deep
    //  blast under them, which are felt; and gravel after. It carries: a far step is still a step.)
    const { pan, near } = hear(o), k = o.k ?? 1, lv = (0.3 + 0.7 * near) * k;
    play('rockbreak', { at, gain: 0.85 * lv, rate: 0.62 + 0.08 * R(), pan: pan * 0.5, air: 0.25, shape: [[0, 1], [0.7, 0.5], [1.5, 0.001]] })?.stop(at + 1.6);
    play('slam', { at, gain: 0.6 * lv, rate: 0.5 + 0.05 * R(), air: 0.3, shape: [[0, 1], [0.6, 0.4], [1.3, 0.001]] })?.stop(at + 1.4);
    play('thump', { at, gain: 1.0 * lv, rate: 0.62 + 0.08 * R(), pan: pan * 0.4 });
    play('deep', { at, gain: 0.6 * lv, rate: 0.85, shape: [[0, 1], [0.6, 0.45], [1.3, 0.001]] })?.stop(at + 1.4);
    play('bricks', { at: at + 0.03, gain: 0.35 * lv, rate: 0.7 + 0.15 * R(), pan: pan * 0.7, low: 3000, shape: [[0, 1], [0.5, 0.4], [1.2, 0.001]] })?.stop(at + 1.3);
    play('dust', { at: at + 0.08, gain: 0.35 * lv, pan: pan * 0.6 });
    if (k > 0.85) play('boom', { at, gain: 0.4 * lv, rate: 0.7, pan: pan * 0.3, hills: 0.3, shape: [[0, 1], [0.8, 0.4], [1.8, 0.001]] })?.stop(at + 2);
  }
  // Everything of it that sounds for long (its landing rolls on for a quarter of a minute) is kept count of, so that it
  // can be stopped: at once when the meadow is put back or time is wound back over it, and gently when another is begun.
  const sunVoices = [];
  const sp = (name, o) => { const v = play(name, o); if (v) { if (sunVoices.length > 160) sunVoices.splice(0, 80); sunVoices.push(v); } return v; };
  function sunHush(fade) {
    const at = t();
    for (const v of sunVoices) { try { v.level.gain.cancelScheduledValues(at); v.level.gain.setTargetAtTime(0, at, fade / 3); v.stop(at + fade + 0.05); } catch { /* it had ended */ } }
    sunVoices.length = 0;
  }
  function sunCue(what, o) {
    const at = t();
    if (what === 'sunClear') { sunHush(0.18); sunShut(0.12); return; }
    if (what === 'sunForm') sunHush(1.2);
    if (what === 'sunForm') {
      sp('fireball', { at, gain: 0.35, rate: 1.5, shape: [[0, 1], [0.5, 0.3], [1.2, 0.001]] })?.stop(at + 1.3);
      sp('glint', { at, gain: 0.2, rate: 0.7, air: 0.3 });
    } else if (what === 'sunOut') {
      sp('swoosh', { at, gain: 0.3, rate: 1.4 });
    } else if (what === 'sunRise') {
      // they leave the ground: a rush upward, and the thump of the leap
      sp('swoosh', { at, gain: 1.0, rate: 0.8, to: sunHead });
      sp('thump', { at, gain: 0.9, rate: 0.6, to: sunHead });
      sp('rush', { at, gain: 0.7, rate: 0.9, shape: [[0, 0.2], [0.3, 1], [0.9, 0.3], [1.4, 0.001]] })?.stop(at + 1.5);
      sp('dust', { at: at + 0.05, gain: 0.5 });
    } else if (what === 'sunSwell') {
      // it swells over them: fire taking, low and long
      sp('fireball', { at, gain: 0.95, rate: 0.5, air: 0.3, shape: [[0, 0.2], [1.2, 1], [2.6, 0.5], [4, 0.001]] })?.stop(at + 4.2);
      sp('deep', { at: at + 0.2, gain: 0.5, rate: 0.6 });
    } else if (what === 'sunThrow') {
      // thrown: the roar of it leaving, rising all the way down
      const T = o.T ?? 1;
      sp('swoosh', { at, gain: 1.3, rate: 0.6, to: sunHead });
      sp('rush', { at, gain: 1.0, rate: 0.6, shape: [[0, 0.3], [T * 0.7, 0.8], [T, 1], [T + 0.15, 0.001]] })?.stop(at + T + 0.3);
      sp('firewind', { at, gain: 0.9, rate: 0.9, shape: [[0, 0.3], [T, 1], [T + 0.1, 0.001]] })?.stop(at + T + 0.3);
    } else if (what === 'sunCut') {
      // his thrown sun cut apart in the air: the roar of its flight stops dead, a crack, and its fire let go
      sunHush(0.12);
      const { pan, near } = hear(o), v = 0.5 + 0.5 * near;
      sp('crack', { at, gain: 1.0 * v, rate: 1.1, pan: pan * 0.5 });
      sp('zap', { at, gain: 0.7 * v, rate: 0.8, pan: pan * 0.5 });
      sp('fireball', { at: at + 0.03, gain: 0.9 * v, rate: 1.1, pan: pan * 0.4, shape: [[0, 1], [0.5, 0.5], [1.4, 0.001]] })?.stop(at + 1.5);
      sp('firewind', { at: at + 0.1, gain: 0.5 * v, rate: 1.2, shape: [[0, 0.8], [0.6, 0.4], [1.5, 0.001]] })?.stop(at + 1.6);
    } else if (what === 'sunRoll') {
      // his fallen sun rolls after you: the ground under it, and fire in the wind of its going, for as long as it rolls
      const T = o.T ?? 3;
      sp('quake', { at: at + 0.4, gain: 0.8, rate: 0.9, low: 320, shape: [[0, 0.001], [0.5, 0.6], [T - 0.5, 1], [T - 0.3, 0.001]] })?.stop(at + T);
      sp('firewind', { at: at + 0.4, gain: 0.7, rate: 0.8, shape: [[0, 0.001], [0.6, 0.6], [T - 0.5, 1], [T - 0.3, 0.001]] })?.stop(at + T);
    } else if (what === 'sunRift') {
      // His fist goes into the ground and the sun comes up through it: the blow; a crack that runs out across the
      // meadow; then the light standing up out of it along its whole length (as Gather's beam strikes: the same
      // recordings), fire going up, and the ground it threw coming down.
      const { pan, near } = hear(o), level = 0.4 + 0.6 * near;
      sp('slam', { at, gain: 0.9 * level, rate: 0.5, air: 0.3 });
      sp('rockbreak', { at, gain: 0.8 * level, rate: 0.7, pan: pan * 0.4, air: 0.3 });
      sp('deep', { at, gain: 0.8 * level, rate: 0.7, shape: [[0, 1], [1.0, 0.5], [2.2, 0.001]] })?.stop(at + 2.4);
      sp('crack', { at: at + 0.03, gain: 0.8 * level, rate: 0.8, pan: pan * 0.3, air: 0.3 });
      sp('crack', { at: at + 0.12, gain: 0.6 * level, rate: 1.1, pan: -pan * 0.3, air: 0.35 });
      sp('zap', { at: at + 0.24, gain: 0.7 * level, rate: 0.5, pan: pan * 0.5, air: 0.3 });
      sp('thunder', { at: at + 0.24, gain: 0.8 * level, rate: 1.2, pan: pan * 0.4, air: 0.3, shape: [[0, 1], [1.4, 0.5], [3, 0.001]] })?.stop(at + 3.2);
      sp('fireball', { at: at + 0.3, gain: 0.9 * level, rate: 0.7, air: 0.3, shape: [[0, 1], [1.4, 0.5], [2.8, 0.001]] })?.stop(at + 3);
      sp('rockup', { at: at + 0.35, gain: 0.6 * level, rate: 0.7, pan: pan * 0.4, air: 0.3 });
      sp('rubble', { at: at + 0.9, gain: 0.55 * level, rate: 0.9, pan: pan * 0.6, air: 0.25, shape: [[0, 1], [1.8, 0.4], [3.5, 0.001]] })?.stop(at + 3.7);
      sp('dust', { at: at + 1.1, gain: 0.5 * level, pan: pan * 0.4, air: 0.2 });
    } else if (what === 'sunRiftBurst') {
      // ...and then its whole line bursts, from his fist outward: blast on blast, each a little higher, and the ground coming down after
      const { pan, near } = hear(o), level = 0.45 + 0.55 * near;
      for (let i = 0; i < 5; i++) sp('boom', { at: at + i * 0.16, gain: (0.85 - 0.08 * i) * level, rate: 0.75 + 0.07 * i, pan: (i % 2 ? -1 : 1) * 0.35, air: 0.3 + 0.05 * i, hills: 0.3, shape: [[0, 1], [1.0, 0.5], [2.2, 0.001]] })?.stop(at + i * 0.16 + 2.4);
      sp('fireball', { at, gain: 0.9 * level, rate: 0.8, air: 0.3, shape: [[0, 1], [1.2, 0.5], [2.6, 0.001]] })?.stop(at + 2.8);
      sp('fireball', { at: at + 0.4, gain: 0.7 * level, rate: 0.65, pan: -pan * 0.4, air: 0.35, shape: [[0, 1], [1.2, 0.5], [2.6, 0.001]] })?.stop(at + 3.2);
      sp('rockbreak', { at: at + 0.1, gain: 0.7 * level, rate: 0.6, pan: pan * 0.5 });
      sp('deep', { at, gain: 0.8 * level, rate: 0.6, shape: [[0, 1], [1.2, 0.5], [2.6, 0.001]] })?.stop(at + 2.8);
      sp('rubble', { at: at + 0.8, gain: 0.6 * level, rate: 0.85, pan: pan * 0.6, air: 0.25, shape: [[0, 1], [2, 0.4], [4, 0.001]] })?.stop(at + 4.2);
    } else if (what === 'sunFist') {
      // The fist of the Sun That Walks lands: a small one of the blow below (the same recordings, higher and far
      // shorter, with none of its long tails: he does it every few seconds).
      const { pan, near } = hear(o), level = 0.35 + 0.65 * near;
      sp('slam', { at, gain: 0.9 * level, rate: 0.55, air: 0.3 });
      sp('boom', { at, gain: 0.8 * level, rate: 0.8, pan: pan * 0.4, air: 0.35, hills: 0.4, shape: [[0, 1], [1.2, 0.5], [2.6, 0.001]] })?.stop(at + 2.8);
      sp('rockbreak', { at, gain: 0.7 * level, rate: 0.6, pan: pan * 0.5 });
      sp('fireball', { at: at + 0.04, gain: 0.8 * level, rate: 0.75, air: 0.3, shape: [[0, 1], [1.0, 0.5], [2.2, 0.001]] })?.stop(at + 2.4);
      sp('deep', { at, gain: 0.7 * level, rate: 0.8, shape: [[0, 1], [0.8, 0.5], [1.8, 0.001]] })?.stop(at + 2);
      sp('rubble', { at: at + 0.2, gain: 0.45 * level, rate: 1.0, pan: pan * 0.7, air: 0.25, shape: [[0, 1], [1.5, 0.4], [3, 0.001]] })?.stop(at + 3.2);
    } else if (what === 'sunImpact') {
      // It lands: the blow Gather's ball lands with (the same recordings, as loud), and the fire of a sun over it.
      // Nothing is hushed for it: it is the loudest thing there is. A small one, thrown from the ground, is less.
      const { pan, near } = hear(o), big = Math.min(1, (o.R ?? 9) / 9), level = (0.55 + 0.45 * near) * (0.4 + 0.6 * big);
      sp('boom', { at, gain: 1.0 * level, rate: 0.6, pan: pan * 0.4, air: 0.35, hills: 0.5 });
      sp('boom', { at: at + 0.35, gain: 0.7 * level, rate: 0.42, pan: -pan * 0.3, air: 0.4, hills: 0.7 });
      sp('thunder', { at: at + 0.1, gain: 0.7 * level, rate: 0.7, air: 0.4, hills: 0.6 });
      sp('thunder', { at: at + 1.1, gain: 0.5 * level, rate: 0.5, air: 0.5, hills: 0.8 });
      sp('rockbreak', { at, gain: 0.9 * level, rate: 0.45, pan: pan * 0.5 });
      sp('slam', { at, gain: 0.95 * level, rate: 0.4, air: 0.3 });
      sp('deep', { at, gain: 1.0 * level, rate: 0.6 });
      sp('dark', { at: at + 0.4, gain: 0.7 * level, rate: 0.6 });
      sp('quake', { at, gain: 1.3 * level, rate: 0.8, low: 280, shape: [[0, 1], [2, 0.8], [5, 0.4], [9, 0.06], [11.5, 0.001]] })?.stop(at + 12);
      sp('rubble', { at: at + 0.25, gain: 0.9 * level, rate: 0.85, pan: pan * 0.7, air: 0.25 });
      sp('rubble', { at: at + 1.8, gain: 0.5 * level, rate: 0.7, pan: -pan * 0.4, air: 0.3 });
      sp('dust', { at: at + 1.2, gain: 0.7 * level, pan: pan * 0.5, air: 0.2 });
      sp('far', { at: at + 0.9, gain: 0.45 * level, rate: 0.8, low: 1500, pan: -pan * 0.5, shape: [[0, 1], [3, 0.5], [7, 0.02]] })?.stop(at + 8.5);
      sp('tail', { at: at + 0.06, gain: 0.5 * level, rate: 0.7, air: 0.3, shape: [[0, 1], [2, 0.8], [5, 0.4], [9, 0.1], [15, 0.003]] })?.stop(at + 16);
      // (and the fire of it: a ball of it going up, and the place burning after)
      sp('fireball', { at: at + 0.05, gain: 1.0 * level, rate: 0.5, air: 0.3 });
      sp('fireball', { at: at + 0.4, gain: 0.8 * level, rate: 0.42, air: 0.3 });
      sp('firewind', { at: at + 0.4, gain: 0.75 * level, rate: 0.6, shape: [[0, 1], [3, 0.7], [7, 0.3], [11, 0.001]] })?.stop(at + 11.5);
    } else if (what === 'sunSteam') {
      // water gone to steam all at once: a great hiss, long, over the roar of it going up
      const { pan, near } = hear(o), v = (0.55 + 0.45 * near) * (0.4 + 0.6 * (o.amount ?? 1));
      sp('iceburn', { at, gain: 1.5 * v, rate: 0.75, loop: true, pan: pan * 0.5, air: 0.3, shape: [[0, 0.3], [0.25, 1], [2.5, 0.7], [5, 0.3], [7, 0.001]] })?.stop(at + 7.2);
      sp('iceburn', { at: at + 0.05, gain: 1.0 * v, rate: 1.2, loop: true, pan: -pan * 0.3, shape: [[0, 0.5], [0.2, 1], [3, 0.4], [5.5, 0.001]] })?.stop(at + 5.7);
      sp('rush', { at, gain: 1.1 * v, rate: 1.7, high: 900, pan: pan * 0.5, air: 0.3, shape: [[0, 0.2], [0.3, 1], [2.5, 0.6], [6, 0.001]] })?.stop(at + 6.2);
      sp('whistle', { at: at + 0.1, gain: 0.6 * v, rate: 1.5, shape: [[0, 0.2], [0.5, 1], [3, 0.4], [5, 0.001]] })?.stop(at + 5.2);
    } else if (what === 'novaStage') {
      // His last: his sun lives a star's whole life in his hands. Each stage is heard as it begins (o.T: how long it is, s).
      const T = Math.max(0.2, o.T ?? 1), { pan, near } = hear(o), v = 0.55 + 0.45 * near;
      if (o.what === 'blue') {
        // it swells over him, a blue giant: fire taking, higher and harder than his own
        sp('fireball', { at, gain: 1.0 * v, rate: 0.8, air: 0.3, shape: [[0, 0.2], [T * 0.8, 1], [T + 0.3, 0.001]] })?.stop(at + T + 0.4);
        sp('rush', { at, gain: 0.8 * v, rate: 1.3, shape: [[0, 0.05], [T, 1], [T + 0.2, 0.001]] })?.stop(at + T + 0.3);
        sp('braam', { at: at + T * 0.55, gain: 0.8 * v, rate: 1.2, shape: [[0, 1], [1.2, 0.5], [2.4, 0.001]] })?.stop(at + T * 0.55 + 2.5);
      } else if (o.what === 'red') {
        // a red giant, falling in on itself: everything drops
        sp('downer', { at, gain: 1.0 * v });
        sp('deep', { at, gain: 0.9 * v, rate: 0.5, shape: [[0, 1], [T, 0.6], [T + 0.4, 0.001]] })?.stop(at + T + 0.5);
        sp('fireball', { at, gain: 0.8 * v, rate: 0.4, air: 0.3, shape: [[0, 1], [T, 0.5], [T + 0.3, 0.001]] })?.stop(at + T + 0.4);
      } else if (o.what === 'white') {
        // a white dwarf: small, hard and cold; it rings
        sunHush(0.1);
        sp('glint', { at, gain: 1.0 * v, rate: 0.6, air: 0.3 }); sp('shing', { at, gain: 0.8 * v, rate: 0.7, pan: pan * 0.4 });
        sp('ice', { at: at + 0.02, gain: 0.7 * v, rate: 1.2 });
        sp('whistle', { at, gain: 0.5 * v, rate: 1.8, shape: [[0, 0.001], [0.1, 1], [T, 0.6], [T + 0.1, 0.001]] })?.stop(at + T + 0.2);
      } else if (o.what === 'neutron') {
        // a neutron star: it beats, faster and faster
        const n = Math.max(6, Math.round(T * 22));
        for (let i = 0; i < n; i++) sp('zap', { at: at + T * Math.pow(i / n, 0.75), gain: (0.35 + 0.45 * (i / n)) * v, rate: 1.5 + 1.2 * (i / n), pan: (i % 2 ? -1 : 1) * 0.3 });
        sp('shock', { at, gain: 0.7 * v, rate: 1.4, loop: true, shape: [[0, 0.3], [T, 1], [T + 0.05, 0.001]] })?.stop(at + T + 0.1);
      } else if (o.what === 'black') {
        // a black hole: all of it stops, and it is heard as Singularity is (`starPit`), until he lets it go
        sunHush(0.12);
        pitOpen(o, 1.15); starPit = { v: pit, age: 0, T, closed: false };
      }
    } else if (what === 'novaBurst') {
      // he lets it go: it bursts as Singularity does (a beat of nothing, then all of it at once), and harder
      sunHush(0.05);
      starPit = null; pitBurst(o, 1.3);
    } else if (what === 'sunDraw') {
      // his sun comes down into his hands: fire drawn in, rising until they meet
      const T = Math.max(0.3, o.T ?? 1.5);
      sp('firewind', { at, gain: 0.8, rate: 1.1, shape: [[0, 0.001], [T * 0.6, 0.5], [T, 1], [T + 0.04, 0.001]] })?.stop(at + T + 0.1);
      sp('rush', { at, gain: 0.7, rate: 0.8, shape: [[0, 0.001], [T * 0.7, 0.5], [T, 1], [T + 0.04, 0.001]] })?.stop(at + T + 0.1);
    } else if (what === 'sunClap') {
      // His hands meet: what was rising stops dead; a clap the size of him, the crack of two suns made one, thunder off
      // the hills. If you stand before him, the fire of it goes by you as its front gets there. (The crack on you and
      // the wind after are its shock's: 'sunCrack', 'sunWhoosh', 'sunGale'.)
      sunHush(0.08);
      const { pan, near, d } = hear(o), level = 0.5 + 0.5 * near, wait = Math.min(1.6, d / (o.speed ?? 88));
      sp('dgclap', { at, gain: 1.2 * level, rate: 0.5, pan: pan * 0.4, air: 0.3 });
      sp('crack', { at, gain: 1.0 * level, rate: 0.7, pan: pan * 0.3, air: 0.3 });
      sp('thunder', { at: at + 0.03, gain: 0.9 * level, rate: 0.9, air: 0.4, hills: 0.6, shape: [[0, 1], [1.5, 0.5], [3.5, 0.001]] })?.stop(at + 3.7);
      sp('boom', { at, gain: 0.9 * level, rate: 0.7, pan: pan * 0.4, air: 0.35, hills: 0.5 });
      sp('deep', { at, gain: 0.8 * level, rate: 0.7, shape: [[0, 1], [1.0, 0.5], [2.2, 0.001]] })?.stop(at + 2.4);
      sp('fireball', { at: at + 0.03, gain: 0.9 * level, rate: 0.9, air: 0.3, shape: [[0, 1], [0.9, 0.5], [2, 0.001]] })?.stop(at + 2.2);
      sp('rubble', { at: at + 0.5, gain: 0.5 * level, rate: 0.9, pan: pan * 0.6, air: 0.25, shape: [[0, 1], [1.8, 0.4], [3.5, 0.001]] })?.stop(at + 3.7);
      if (o.inside) {
        sp('fireball', { at: at + wait, gain: 1.0, rate: 1.2, shape: [[0, 1], [0.6, 0.5], [1.5, 0.001]] })?.stop(at + wait + 1.6);
        sp('firewind', { at: at + Math.max(0, wait - 0.15), gain: 0.9, rate: 1.0, shape: [[0, 0.001], [0.15, 1], [0.8, 0.4], [2, 0.001]] })?.stop(at + wait + 2.1);
      }
    } else if (what === 'sunShock') {
      // the frames let go, and its shock sets out: a crack over the place
      sp('crack', { at, gain: 0.9 * o.near, rate: 0.7, air: 0.3 });
      sp('thunder', { at, gain: 0.7 * o.near, rate: 1.3, air: 0.35, shape: [[0, 1], [0.6, 0.5], [1.4, 0.001]] })?.stop(at + 1.5);
    } else if (what === 'sunCrack') {
      // its first front is on them: one hard blow, in the head
      sp('snap', { at, gain: 1.0, rate: 0.8, to: sunHead });
      sp('thump', { at, gain: 1.0 + 0.4 * o.near, rate: 0.5, to: sunHead });
      sp('shock', { at, gain: 0.5 + 0.4 * o.near, rate: 0.75, to: sunHead });
    } else if (what === 'sunWhoosh') {
      // the wind is heard coming, and swells to the instant it is there
      const tp = at + o.lead, v = 0.7 + 0.5 * o.near;
      sp('swoosh', { at: Math.max(at, tp - 0.5), gain: 1.4 * v, rate: 0.5, to: sunHead, shape: [[0, 0.05], [0.42, 0.7], [0.5, 1], [1.3, 0.5], [2.8, 0.001]] })?.stop(tp + 2.6);
      sp('rush', { at: Math.max(at, tp - 0.4), gain: 1.2 * v, rate: 0.9, to: sunHead, shape: [[0, 0.05], [0.4, 1], [1.2, 0.5], [2.6, 0.001]] })?.stop(tp + 2.4);
    } else if (what === 'sunGale') {
      // and then it blows over them, howling, and dies away
      const L = o.lasts ?? 2.8, v = 0.75 + 0.5 * o.near;
      sp('gusts', { at, gain: 1.5 * v, rate: 1.3, to: sunHead, shape: [[0, 0.5], [0.25, 1], [L * 0.5, 0.7], [L, 0.25], [L + 1.4, 0.001]] })?.stop(at + L + 1.5);
      sp('whistle', { at, gain: 1.0 * v, rate: 1.25, to: sunHead, shape: [[0, 0.3], [0.4, 1], [L * 0.6, 0.6], [L + 1, 0.001]] })?.stop(at + L + 1.1);
      sp('wind', { at, gain: 1.1 * v, rate: 1.15, shape: [[0, 0.6], [0.3, 1], [L, 0.4], [L + 2.5, 0.001]] })?.stop(at + L + 2.6);
      sp('dust', { at: at + 0.1, gain: 0.8 * v, rate: 0.9 });
      sp('leaves', { at: at + 0.15, gain: 0.5 * v, rate: 0.9, shape: [[0, 1], [1.5, 0.5], [3, 0.001]] })?.stop(at + 3.2);
    }
  }
  // ---- Nadir (nadir.js): power drawn in (a glass singing that climbs, a riser timed to end as they leave the
  // ground, beats that quicken, lightning coming in); the leap; the wind up there, and each circle as it is written;
  // the fall through them; the stillness before they land, with the world hushed and the blow heard coming backwards;
  // and the landing. The game's own recordings, put together for it. ----
  let dive = null, nadirRiser = null, nadirZapped = 0, nadirStruck = 0, nadirRumbled = 0;
  const nadirVoices = [];
  /** How loud all of it is, of how loud each part of it was first made: so that it stands where Zenith and Gather stand (measured: tools/cast.mjs --sound). */
  const NV = 0.73;
  const np = (name, o) => { const v = play(name, { ...o, gain: (o.gain ?? 1) * NV }); if (v) { if (nadirVoices.length > 200) nadirVoices.splice(0, 100); nadirVoices.push(v); } return v; };
  const nadirCut = (v, at, fade = 0.03) => { if (!v) return; try { v.level.gain.cancelScheduledValues(at); v.level.gain.setTargetAtTime(0, at, fade / 3); v.stop(at + fade + 0.05); } catch { /* it had ended */ } };
  function nadirHush(fade) {
    const at = t();
    for (const v of nadirVoices) nadirCut(v, at, fade);
    nadirVoices.length = 0; nadirRiser = null;
  }
  function nadirShut(fade = 0.3) { if (!dive) return; const at = t(), v = dive; v.bus.gain.cancelScheduledValues(at); v.bus.gain.setTargetAtTime(0, at, fade / 3); for (const x of v.stuff) x?.stop(at + fade * 2 + 0.1); dive = null; }
  function nadirFeed(n) {
    const at = t(), ph = n.phase, on = ph === 'form' || ph === 'rise' || ph === 'aloft' || ph === 'dive';
    if (on && !dive) {
      // (into the world's mix, not past it: so that the hush before they land hushes these too)
      const bus = G(NV), stuff = [];
      chain(bus, mix); chain(bus, G(0.25), roomIn);
      const loop = (name, rate) => { const g = G(0), v = play(name, { at, loop: true, rate, to: g }); g.connect(bus); if (v) stuff.push(v); return { g, s: v }; };
      dive = { bus, stuff, hum: loop('wardhum', 0.55), low: loop('quake', 0.7), air: loop('rush', 0.6), fire: loop('firewind', 0.7), high: loop('whistle', 1.2) };
    }
    if (!dive) return;
    if (!on) { nadirShut(0.08); return; }
    hushed(12);
    const c = 0.09, rush = n.rush ?? 0, set = (l, gain, rate) => { l.g.gain.setTargetAtTime(gain, at, c); if (l.s && rate) l.s.playbackRate.setTargetAtTime(rate, at, 0.15); };
    if (ph === 'form') {
      const k = Math.min(1, n.heat / 0.35);
      set(dive.hum, 0.09 + 0.36 * k, 0.5 + 0.35 * k); set(dive.low, 0.1 + 0.5 * k * k, 0.6 + 0.3 * k); set(dive.air, 0.2 * k * k, 0.5 + 0.4 * k); set(dive.fire, 0); set(dive.high, 0.16 * k, 0.9 + 0.5 * k);
    } else if (ph === 'rise') {
      set(dive.hum, 0.45, 0.95); set(dive.low, 0.4 * rush); set(dive.air, Math.min(1.4, 0.4 + 1.2 * rush), 0.8 + 0.5 * rush); set(dive.fire, 0.5 * rush, 0.9); set(dive.high, 0.45, 1.3);
    } else if (ph === 'aloft') {
      const b = Math.max(0, (n.heat - 0.35) / 0.65);
      set(dive.hum, 0.16 + 0.3 * b, 0.9 + 0.55 * b); set(dive.low, 0.06 + 0.18 * b, 0.6); set(dive.air, 0.09, 0.5); set(dive.fire, 0); set(dive.high, 0.24 + 0.1 * b, 1.0 + 0.2 * b);
    } else {
      set(dive.hum, 0.5, 1.5 + 0.4 * rush); set(dive.low, 0.6 * rush, 0.9); set(dive.air, Math.min(1.6, 0.45 + 1.0 * rush), 0.7 + 0.8 * rush); set(dive.fire, 0.3 + 0.9 * rush, 0.7 + 0.5 * rush); set(dive.high, 0.5 + 0.45 * rush, 1.2 + 0.7 * rush);
    }
  }
  function nadirCue(what, o = {}) {
    const at = t();
    if (what === 'nadirClear') { nadirHush(0.18); nadirShut(0.12); hush.gain.cancelScheduledValues(at); hush.gain.setTargetAtTime(1, at, 0.05); return; }
    if (what === 'nadirForm') {
      nadirHush(1.0);
      // (a riser, played at the rate that brings it to its peak as they leave the ground)
      const b = buffers.riser;
      if (b) nadirRiser = np('riser', { at, gain: 0.42, rate: b.duration / ((o.T ?? 3) + 0.05), air: 0.3 });
      np('glint', { at, gain: 0.3, rate: 0.6, air: 0.4 });
      np('wardup', { at, gain: 0.36, rate: 0.7 });
    } else if (what === 'nadirBeat') {
      // one beat of it: a low thud, felt more than heard, and from part way on lightning coming in with it
      const k = o.k ?? 0;
      pulse(at, 0.2 + 0.45 * k, mix);
      np('thump', { at, gain: 0.22 + 0.36 * k, rate: 0.55 + 0.25 * k });
      if (k > 0.15) np('zap', { at: at + 0.02, gain: 0.1 + 0.28 * k, rate: 0.9 + 0.5 * R(), pan: R() * 1.6 - 0.8, air: 0.3, shape: [[0, 1], [0.25, 0.4], [0.5, 0.001]] })?.stop(at + 0.6);
      if (k > 0.5) np('rockhit', { at: at + 0.03, gain: 0.22 * k, rate: 0.7 + 0.3 * R(), pan: R() - 0.5 });
    } else if (what === 'nadirPulse') {
      // aloft: one beat of what is gathered there, in the circles
      const k = o.k ?? 0;
      pulse(at, 0.2 + 0.4 * k, mix);
      np('thump', { at, gain: 0.34 + 0.4 * k, rate: 0.8 + 0.3 * k });
      np('wardzap', { at, gain: 0.1 + 0.2 * k, rate: 0.7 + 0.5 * k, air: 0.4, shape: [[0, 1], [0.25, 0.4], [0.5, 0.001]] })?.stop(at + 0.6);
    } else if (what === 'nadirGround') {
      // the ground gives under them
      np('rockhit', { at, gain: 0.5, rate: 0.6 });
      np('dust', { at: at + 0.05, gain: 0.3, rate: 1.1 });
    } else if (what === 'nadirOut') {
      nadirCut(nadirRiser, at, 0.15); nadirRiser = null;
      np('swoosh', { at, gain: 0.3, rate: 1.4 });
    } else if (what === 'nadirRise') {
      // they leave the ground: the riser cut off at its peak, a blast of brass, the ground struck, and the rush upward
      const big = o.big ?? 1;
      nadirCut(nadirRiser, at, 0.04); nadirRiser = null;
      np('braam', { at, gain: 0.8 * big, air: 0.3, hills: 0.4 });
      np('boom', { at, gain: 0.75 * big, rate: 0.9, air: 0.3, hills: 0.5 });
      np('slam', { at, gain: 0.8 * big, rate: 0.6 });
      np('crack', { at, gain: 0.6 * big, rate: 0.9, air: 0.3 });
      duck(at, 0.6, 0.3);
      np('thump', { at, gain: 0.7, rate: 0.6, to: head });
      np('snap', { at, gain: 0.5, rate: 0.9, to: head });
      np('swoosh', { at: at + 0.08, gain: 0.9, rate: 0.75 });
      np('rockbreak', { at: at + 0.02, gain: 0.6 * big, rate: 0.7 });
      np('dust', { at: at + 0.2, gain: 0.5 });
    } else if (what === 'nadirPierce') {
      // through the clouds
      np('thunder', { at, gain: 0.6, rate: 1.2, air: 0.4, hills: 0.5, shape: [[0, 1], [0.8, 0.5], [2.2, 0.001]] })?.stop(at + 2.3);
      np('swoosh', { at, gain: 0.6, rate: 1.3 });
    } else if (what === 'nadirGate') {
      // a circle written in the air: the swish and the note a circle of the blast has, each higher than the last, and a weight under it
      const i = Math.max(0, Math.min(5, o.i ?? 0));
      seal(i, at, 0.85);
      np('slam', { at: at + 0.25, gain: 0.3 + 0.07 * i, rate: 0.75 - 0.05 * i, air: 0.4 });
      np('glint', { at, gain: 0.3, rate: 0.8 + 0.12 * i, air: 0.4 });
    } else if (what === 'nadirZap') {
      if (at - nadirZapped < 0.14) return; nadirZapped = at;
      np('zap', { at, gain: 0.08 + 0.16 * (o.k ?? 0.5), rate: 1.0 + 0.7 * R(), pan: R() * 1.6 - 0.8, air: 0.4, shape: [[0, 1], [0.2, 0.3], [0.4, 0.001]] })?.stop(at + 0.5);
    } else if (what === 'nadirRumble') {
      // lightning in the clouds they gathered: thunder, a way off
      if (at - nadirRumbled < 0.7) return; nadirRumbled = at;
      const { pan, near } = hear(o);
      np('thunder', { at: at + 0.1, gain: 0.16 + 0.22 * near, rate: 0.75 + 0.4 * R(), low: 1400, pan, air: 0.4, hills: 0.6, shape: [[0, 1], [1.2, 0.5], [3, 0.001]] })?.stop(at + 3.2);
    } else if (what === 'nadirDive') {
      // let go: a blade drawn, and the air torn
      duck(at, 0.6, 0.25);
      np('slash', { at, gain: 0.5, rate: 0.7, to: head });
      np('swoosh', { at, gain: 1.0, rate: 0.6 });
      np('crack', { at, gain: 0.4, rate: 1.2, air: 0.3 });
    } else if (what === 'nadirThrough') {
      // through a circle: it breaks, a burst of magic and a crack, each higher than the last
      const i = o.i ?? 0;
      duck(at, 0.6, 0.16);
      np('slain', { at, gain: 0.55, rate: 0.75 + 0.13 * i, to: head });
      np('wardzap', { at, gain: 0.62, rate: 0.8 + 0.1 * i, air: 0.3 });
      np('thump', { at, gain: 0.78, rate: 0.7 + 0.08 * i });
      np('shing', { at, gain: 0.22, rate: 0.8 + 0.1 * i, air: 0.4 });
    } else if (what === 'nadirBrink') {
      // Everything stops. The world is hushed; what is heard is in the head: one thin high note, and the blow to come, backwards, swelling up to the instant of it
      const L = o.lasts ?? 0.7;
      env(hush.gain, at, [[0, 1], [0.03, 0.03], [L - 0.04, 0.03], [L, 1]]);
      nadirHush(0.06);
      np('bladering', { at, gain: 0.1, rate: 1.2, to: head, shape: [[0, 0.6], [L * 0.8, 1], [L, 0.001]] })?.stop(at + L + 0.05);
      const b = buffers.boom;
      if (b) { const d = Math.min(L, b.duration); np('boom', { at: at + L - d, rev: true, from: b.duration - d, gain: 0.7, to: head, shape: [[0, 0.01], [d * 0.5, 0.06], [d * 0.85, 0.45], [d, 1]] }); }
    } else if (what === 'nadirImpact') {
      // They land: the blow Zenith's sun lands with, and over it a film's (a designed impact, brass, and the long fall after)
      hush.gain.cancelScheduledValues(at); hush.gain.setValueAtTime(1, at);
      const { pan, near } = hear(o), big = Math.min(1, (o.R ?? 9) / 9), level = 1.24 * (0.75 + 0.25 * near) * (0.4 + 0.6 * big);
      np('impact', { at, gain: 1.0 * level, rate: 0.85, air: 0.3, hills: 0.5 });
      np('cuthit', { at, gain: 0.8 * level, rate: 0.8, air: 0.3 });
      np('braam', { at: at + 0.05, gain: 0.7 * level, rate: 0.7, air: 0.3, hills: 0.5 });
      np('downer', { at: at + 0.4, gain: 0.55 * level, rate: 0.9, air: 0.3 });
      np('boom', { at, gain: 1.0 * level, rate: 0.6, pan: pan * 0.4, air: 0.35, hills: 0.5 });
      np('boom', { at: at + 0.35, gain: 0.7 * level, rate: 0.42, pan: -pan * 0.3, air: 0.4, hills: 0.7 });
      np('thunder', { at: at + 0.1, gain: 0.7 * level, rate: 0.7, air: 0.4, hills: 0.6 });
      np('thunder', { at: at + 1.1, gain: 0.5 * level, rate: 0.5, air: 0.5, hills: 0.8 });
      np('rockbreak', { at, gain: 0.9 * level, rate: 0.45, pan: pan * 0.5 });
      np('slam', { at, gain: 0.95 * level, rate: 0.4, air: 0.3 });
      np('deep', { at, gain: 1.0 * level, rate: 0.6 });
      np('dark', { at: at + 0.4, gain: 0.7 * level, rate: 0.6 });
      np('quake', { at, gain: 1.3 * level, rate: 0.8, low: 280, shape: [[0, 1], [2, 0.7], [4, 0.3], [7, 0.08], [10, 0.001]] })?.stop(at + 10.5);
      np('rubble', { at: at + 0.25, gain: 0.9 * level, rate: 0.85, pan: pan * 0.7, air: 0.25 });
      np('rubble', { at: at + 1.8, gain: 0.5 * level, rate: 0.7, pan: -pan * 0.4, air: 0.3 });
      np('dust', { at: at + 1.2, gain: 0.7 * level, pan: pan * 0.5, air: 0.2 });
      np('far', { at: at + 0.9, gain: 0.45 * level, rate: 0.8, low: 1500, pan: -pan * 0.5, shape: [[0, 1], [3, 0.5], [7, 0.02]] })?.stop(at + 8.5);
      np('tail', { at: at + 0.06, gain: 0.5 * level, rate: 0.7, air: 0.3, shape: [[0, 1], [2, 0.7], [4.5, 0.3], [8, 0.07], [13, 0.003]] })?.stop(at + 14);
      np('fireball', { at: at + 0.05, gain: 1.0 * level, rate: 0.5, air: 0.3 });
      np('fireball', { at: at + 0.4, gain: 0.8 * level, rate: 0.42, air: 0.3 });
      np('firewind', { at: at + 0.4, gain: 0.75 * level, rate: 0.6, shape: [[0, 1], [2.5, 0.6], [5.5, 0.22], [10, 0.001]] })?.stop(at + 10.5);
    } else if (what === 'nadirShock') {
      // the frames let go, and its shock sets out: a crack over the place
      np('crack', { at, gain: 0.9 * (0.5 + 0.5 * o.near), rate: 0.7, air: 0.3 });
      np('thunder', { at, gain: 0.7 * (0.5 + 0.5 * o.near), rate: 1.3, air: 0.35, shape: [[0, 1], [0.6, 0.5], [1.4, 0.001]] })?.stop(at + 1.5);
    } else if (what === 'nadirFront') {
      // its first front is on them: one hard blow, in the head
      duck(at, 0.55, 0.3);
      np('snap', { at, gain: 0.5, rate: 0.8, to: head });
      np('thump', { at, gain: 0.6, rate: 0.5, to: head });
      np('shock', { at, gain: 0.3, rate: 0.75 });
    } else if (what === 'nadirStrike') {
      // lightning comes down near where they landed
      if (at - nadirStruck < 0.1) return; nadirStruck = at;
      const { pan, near } = hear(o);
      np('crack', { at, gain: 0.24 + 0.42 * near, rate: 0.8 + 0.4 * R(), pan, air: 0.3 });
      np('thunder', { at: at + 0.04, gain: 0.22 + 0.32 * near, rate: 0.9 + 0.4 * R(), pan, air: 0.4, hills: 0.5, shape: [[0, 1], [0.9, 0.5], [2.4, 0.001]] })?.stop(at + 2.5);
    } else if (what === 'nadirGale') {
      // its wind goes over whoever is watching, howling, and dies away
      const L = o.lasts ?? 2.4, v = 0.9 * (0.75 + 0.5 * o.near);
      np('swoosh', { at, gain: 0.9 * v, rate: 0.5 });
      np('gusts', { at, gain: 1.2 * v, rate: 1.3, shape: [[0, 0.5], [0.25, 1], [L * 0.5, 0.7], [L, 0.25], [L + 1.4, 0.001]] })?.stop(at + L + 1.5);
      np('whistle', { at, gain: 0.8 * v, rate: 1.25, shape: [[0, 0.3], [0.4, 1], [L * 0.6, 0.6], [L + 1, 0.001]] })?.stop(at + L + 1.1);
      np('wind', { at, gain: 1.1 * v, rate: 1.15, shape: [[0, 0.6], [0.3, 1], [L, 0.4], [L + 2.5, 0.001]] })?.stop(at + L + 2.6);
      np('rush', { at, gain: 0.9 * v, rate: 0.8, shape: [[0, 0.5], [0.3, 1], [L, 0.3], [L + 1.2, 0.001]] })?.stop(at + L + 1.3);
      np('dust', { at: at + 0.1, gain: 0.8 * v, rate: 0.9 });
      np('leaves', { at: at + 0.15, gain: 0.5 * v, rate: 0.9, shape: [[0, 1], [1.5, 0.5], [3, 0.001]] })?.stop(at + 3.2);
    } else if (what === 'nadirBack') {
      // their own eyes again, in the bottom of the hollow: what is left of it singing, embers, and the last of the lightning
      np('wardup', { at, gain: 0.6, rate: 0.6 });
      np('wardhum', { at, gain: 0.34, rate: 0.6, loop: true, shape: [[0, 0.2], [0.4, 1], [3, 0.4], [6.5, 0.001]], bend: [1.6, 6.5] })?.stop(at + 6.7);
      np('stove', { at, gain: 0.5, rate: 0.9, loop: true, shape: [[0, 0.3], [0.5, 1], [4, 0.5], [8, 0.001]] })?.stop(at + 8.2);
      for (let i = 0; i < 4; i++) np('shock', { at: at + 0.3 + 0.7 * i + 0.3 * R(), gain: 0.3 - 0.05 * i, rate: 0.9 + 0.4 * R(), pan: R() * 1.4 - 0.7, shape: [[0, 1], [0.3, 0.4], [0.6, 0.001]] })?.stop(at + 2 + 0.7 * i + 1);
    }
  }
  // Doom (doom.js). A first pass, all of it the game's own recordings put together anew: everything hushed as it is
  // said; a crack and a long fall of thunder as it opens; wind that rises for as long as it pulls; the ground heard
  // tearing; and nothing at all once they are in it.
  const doomVoices = [];
  let doomSpoken = null, doomYelled = null, doomYellWas = -1, doomFalling = null, doomDragging = null;
  const doomCut = (v, at, fade = 0.03) => { if (!v) return; try { v.level.gain.cancelScheduledValues(at); v.level.gain.setTargetAtTime(0, at, fade / 3); v.stop(at + fade + 0.05); } catch { /* it had ended */ } };
  const dp = (name, o) => { const v = play(name, o); if (v) { if (doomVoices.length > 160) doomVoices.splice(0, 80); doomVoices.push(v); } return v; };
  function doomHush(fade) {
    const at = t();
    for (const v of doomVoices) { try { v.level.gain.cancelScheduledValues(at); v.level.gain.setTargetAtTime(0, at, fade / 3); v.stop(at + fade + 0.05); } catch { /* it had ended */ } }
    doomVoices.length = 0;
  }
  function doomCue(what, o) {
    const at = t();
    if (what === 'doomClear') { doomHush(0.18); return; }
    // what is said is heard plainly, whatever else there is: it is not stepped back with the world
    // (one shout of the word, of several: never the same twice running; each cuts the last one off, and they come quicker and higher)
    if (what === 'doomYell') {
      const have = [0, 1, 2, 3, 4, 5, 6, 7].filter((k) => buffers[`doomyell-${k}`]); if (!have.length) return;
      let k = have[Math.floor(Math.random() * have.length)]; if (k === doomYellWas && have.length > 1) k = have[(have.indexOf(k) + 1) % have.length]; doomYellWas = k;
      doomCut(doomYelled, at); doomYelled = dp(`doomyell-${k}`, { at, gain: 1.3 + 0.35 * (o?.m ?? 0), rate: o?.rate ?? 1, to: head });
      return;
    }
    // (he screams, and they are no small screams: once at the blow; without stopping while he is dragged; a shriek that
    // only climbs as he is carried up, cut off as he goes in; and all the way down, climbing too, cut off as he lands.
    // Each is several takes and recordings of real screams laid over one another and driven hard.)
    if (what === 'doomCry') { dp('doomscream-cry', { at, gain: 1.3, to: head }); return; }
    if (what === 'doomSoar') { doomCut(doomYelled, at, 0.05); doomCut(doomDragging, at, 0.25); doomDragging = null; doomYelled = dp('doomscream-soar', { at, gain: 1.4, bend: [0.74, 2.0], to: head }); return; }
    if (what === 'doomFallCry') { doomFalling = dp('doomscream-fall', { at, gain: 1.4, bend: [0.8, 3.4], to: head }); return; }
    // (the fall back: the air going by, faster; and each of them landing, hard)
    if (what === 'doomFall') { dp('gale', { at, gain: 1.3, rate: 1.2, loop: true, to: head, shape: [[0, 0.02], [1.2, 0.5], [3.2, 1], [3.45, 0.001]] })?.stop(at + 3.6); dp('swoosh', { at: at + 0.9, gain: 0.5, rate: 0.6, to: head }); return; }
    if (what === 'doomLand') { if (o?.his) { doomCut(doomFalling, at, 0.05); doomFalling = null; } play('thump', { at, gain: 1.1, rate: 0.7, to: head }); play('hit', { at, gain: 0.8, rate: 0.6, to: head }); play('dust', { at: at + 0.03, gain: 0.7, to: head }); play('rockhit', { at, gain: 0.5, rate: 0.6, to: head }); return; }
    // (the other wizard's two spells, before the word: each said, and heard: a small fire thrown and gone out, a breath of frost)
    if (what === 'doomFireball') { dp('doomsay-7', { at, gain: 1.1, to: head }); dp('fireball', { at: at + 0.05, gain: 0.4, rate: 1.9, shape: [[0, 1], [0.35, 0.3], [0.6, 0.001]] })?.stop(at + 0.7); dp('dust', { at: at + 0.6, gain: 0.3, rate: 1.7 }); return; }
    if (what === 'doomFreeze') { dp('doomsay-8', { at, gain: 1.1, to: head }); dp('frostbite', { at: at + 0.05, gain: 0.5, rate: 1.3, shape: [[0, 1], [0.5, 0.4], [0.9, 0.001]] })?.stop(at + 1.0); dp('ice', { at: at + 0.1, gain: 0.3, rate: 1.4 }); return; }
    if (what === 'doomLine') { const n = o?.n ?? 0; if (n === 5) doomCut(doomYelled, at, 0.05); doomSpoken = dp(n === 0 ? 'doomword' : `doomsay-${n}`, { at, gain: [1.0, 0.95, 1.2, 0.95, 1.5, 1.6, 0.9][n] ?? 1, to: head }); return; }
    const keep = (v) => { if (v) doomVoices.push(v); return v; };
    // (the word: everything hushed, and the staff's head crackling)
    if (what === 'doomSay') { duck(at, 0.25, 1.5); dp('zap', { at: at + 0.35, gain: 0.22, rate: 1.7 }); dp('zap', { at: at + 0.75, gain: 0.28, rate: 1.4 }); dp('zap', { at: at + 1.1, gain: 0.32, rate: 1.9 }); }
    // (it draws in to a tiny hole: a snap, and a low ring; let go, it goes up with a rush)
    else if (what === 'doomForm') { dp('snap', { at: at + 0.12, gain: 0.6, rate: 0.8 }); dp('glint', { at: at + 0.14, gain: 0.45, rate: 0.5, air: 0.35 }); dp('wardhum', { at: at + 0.15, gain: 0.4, rate: 0.6, shape: [[0, 0.2], [0.5, 1], [2.6, 0.5], [3.2, 0.001]] })?.stop(at + 3.3); }
    else if (what === 'doomRise') { dp('swoosh', { at, gain: 0.7, rate: 1.2 }); dp('whistle', { at: at + 0.2, gain: 0.35, rate: 1.6, shape: [[0, 0.1], [1.4, 1], [2.3, 0.001]] })?.stop(at + 2.4); }
    else if (what === 'doomAsk') {
      // (dread, coming up from under them: the ground's roll, a wind getting up, and at the last a riser and a swell
      // drawn backward, that end as the instant begins)
      const L = o?.lasts ?? 3.3;
      dp('quake', { at, gain: 0.85, rate: 0.6, low: 400, loop: true, shape: [[0, 0.04], [L * 0.6, 0.55], [L, 1], [L + 0.12, 0.001]] })?.stop(at + L + 0.2);
      dp('gale', { at: at + L * 0.45, gain: 0.9, rate: 0.85, loop: true, shape: [[0, 0.02], [L * 0.35, 0.3], [L * 0.55, 1], [L * 0.55 + 0.1, 0.001]] })?.stop(at + L + 0.2);
      dp('riser', { at: Math.max(at, at + L - 5.45), gain: 1.0, shape: [[0, 0.5], [4.6, 1], [5.4, 1], [5.5, 0.001]] })?.stop(at + L + 0.12);
      keep(intake('deep', at + L - 2.4, 2.4, { rate: 0.7, gain: 1.2 })); keep(intake('tail', at + L - 1.5, 1.5, { rate: 0.9, gain: 0.8 }));
    } else if (what === 'doomOpen') {
      // (nothing at all for the frames of ink. Then the blow: a designed impact, a blast of low brass and a long fall in
      // pitch, over an explosion's body and weight; and from it the storm, which only grows, with the buildings
      // groaning and grinding as they are pulled apart)
      const L = 11.5, h = at + 0.2;
      duck(at, 0.02, 0.26);
      dp('impact', { at: h, gain: 1.5 }); dp('braam', { at: h, gain: 1.25, shape: [[0, 1], [5, 0.7], [11, 0.001]] }); dp('downer', { at: h, gain: 1.2 });
      dp('boom', { at: h, gain: 1.2, rate: 0.6 }); dp('slam', { at: h, gain: 1.0, rate: 0.7 }); dp('dark', { at: h, gain: 1.0, rate: 0.8 });
      dp('crack', { at: h, gain: 1.0, rate: 0.6, air: 0.3 }); dp('thunder', { at: h + 0.03, gain: 1.0, rate: 0.7, air: 0.35 });
      dp('deep', { at: h, gain: 1.4, rate: 0.4, bend: [1.8, 4], shape: [[0, 1], [2, 0.6], [5, 0.15], [8, 0.002]] });
      dp('far', { at: h + 0.1, gain: 0.9, rate: 0.6 }); dp('tail', { at: h + 0.05, gain: 0.8, rate: 0.7 });
      dp('gale', { at: h, gain: 1.7, rate: 1.0, loop: true, shape: [[0, 0.45], [L * 0.5, 0.8], [L, 1], [L + 1.2, 0.001]] })?.stop(h + L + 1.3);
      dp('gusts', { at: h + 0.3, gain: 1.2, rate: 1.15, loop: true, shape: [[0, 0.3], [L * 0.6, 0.9], [L, 1], [L + 1, 0.001]] })?.stop(h + L + 1.1);
      dp('rush', { at: h + 0.2, gain: 1.3, rate: 0.8, loop: true, shape: [[0, 0.1], [L * 0.5, 0.6], [L, 1], [L + 1, 0.001]] })?.stop(h + L + 1.1);
      dp('whistle', { at: h + 1.0, gain: 0.8, rate: 0.9, loop: true, shape: [[0, 0.05], [L * 0.6, 0.6], [L, 1], [L + 0.5, 0.001]] })?.stop(h + L + 0.6);
      dp('quake', { at: h, gain: 1.0, rate: 0.7, low: 500, loop: true, shape: [[0, 1], [L * 0.5, 0.7], [L, 0.9], [L + 1, 0.001]] })?.stop(h + L + 1.1);
      dp('stress', { at: h + 0.6, gain: 0.9, rate: 0.9, loop: true, shape: [[0, 0.2], [2.5, 1], [L * 0.7, 0.8], [L, 0.001]] })?.stop(h + L + 0.1);
      dp('grind', { at: h + 1.0, gain: 0.6, rate: 0.8, loop: true, shape: [[0, 0.1], [3, 1], [L * 0.7, 0.7], [L, 0.001]] })?.stop(h + L + 0.1);
      dp('leaves', { at: h + 0.6, gain: 0.6, rate: 0.9, loop: true, shape: [[0, 0.3], [3, 1], [6, 0.5], [8, 0.001]] })?.stop(h + 8.2);
    } else if (what === 'doomTear') dp(Math.random() < 0.5 ? 'rockbreak' : 'rubble', { at, gain: 0.5 + 0.06 * (o?.size ?? 3), rate: 0.7 + 0.2 * Math.random(), low: 2600, shape: [[0, 1], [0.8, 0.4], [1.6, 0.001]] })?.stop(at + 1.8);
    // (a building coming apart: brick, stone and timber, one blow after another, harder as it pulls harder)
    else if (what === 'doomCrash') { const names = ['bricks', 'rubble', 'rockbreak', 'rockhit', 'crack', 'thump', 'rockup'], k = o?.s ?? 0.5; dp(names[Math.floor(Math.random() * names.length)], { at, gain: 0.35 + 0.6 * k, rate: 0.6 + 0.4 * Math.random(), pan: (Math.random() - 0.5) * 1.2, shape: [[0, 1], [0.9, 0.4], [1.8, 0.001]] })?.stop(at + 1.9); }
    else if (what === 'doomSlip') { dp('swoosh', { at, gain: 0.7, rate: 0.7 }); if (o?.whose === 'his') doomDragging = dp('doomscream-drag', { at: at + 0.1, gain: 0.9, to: head }); }
    // (gone into it: and whatever he was saying is cut off with him)
    else if (what === 'doomTake') { dp('swoosh', { at, gain: 0.7, rate: 1.5, shape: [[0, 1], [0.3, 0.001]] }); if (o?.whose === 'his') { doomCut(doomSpoken, at, 0.12); doomCut(doomYelled, at, 0.1); doomCut(doomDragging, at, 0.1); doomSpoken = null; doomYelled = null; doomDragging = null; } }
    // (and then nothing: only something very low, going away)
    else if (what === 'doomIn') { doomHush(0.07); duck(at, 0.02, 4.6); play('deep', { at: at + 0.05, gain: 0.5, rate: 0.3, low: 260, to: head, shape: [[0, 1], [1.2, 0.3], [2.2, 0.001]] })?.stop(at + 2.3); }
  }
  function cue(what, o) {
    // (the duel's announcer: who is in which round, the call to fight, and who won. One line at a time: a new one cuts the last)
    if (what === 'announce') { const at = t(); announcing?.stop(at + 0.04); announcing = play(`announce-${o.say}`, { at, gain: 0.85, to: head }); return; }
    if (what.startsWith('doom')) { doomCue(what, o); return; }
    if (what.startsWith('gather')) { moonCue(what, o); return; }
    // (his last's are his sun's too: 'novaStage', 'novaBurst'. They were never sent on, and so never heard, until 4 December)
    if (what.startsWith('sun') || what.startsWith('nova')) { sunCue(what, o); return; }
    if (what === 'titanStep') { titanStep(o); return; }
    if (what.startsWith('nadir')) { nadirCue(what, o); return; }
    const at = t();
    if (what === 'openSpell') {
      const h = o?.p ? hear(o.p) : { near: 1, pan: 0 };
      const gain = 0.3 + 0.7 * h.near, pan = h.pan * 0.7;
      if (o.what === 'cast') {
        play('glint', { at, gain: 0.2, rate: o.key === 'meteor' ? 0.7 : 1.35, to: head })?.stop(at + 0.24);
        if (o.key === 'radiant-lance') play('shing', { at, gain: 0.22, rate: 1.5, to: head })?.stop(at + 0.35);
      } else if (o.what === 'beam') {
        play('zap', { at, gain: 0.09, rate: 1.8 + 0.15 * R(), to: head })?.stop(at + 0.16);
      } else if (o.what === 'hit') {
        const heardAt = at + Math.min((o.p ? hear(o.p).d : 0) / 343, 0.12);
        if (o.key === 'thunderstrike') { play('crack', { at: heardAt, gain: 0.65 * gain, pan, air: 0.3 }); play('thunder', { at: heardAt + 0.04, gain: 0.55 * gain, rate: 0.8, pan, hills: 0.3 }); }
        else if (o.key === 'glacial-spike') { play('ice', { at: heardAt, gain: 0.65 * gain, pan, air: 0.45 }); play('crack', { at: heardAt + 0.04, gain: 0.22 * gain, rate: 1.4, pan }); }
        else if (o.key === 'meteor') { play('thump', { at: heardAt, gain: 0.9 * gain, rate: 0.65, pan, hills: 0.25 }); play('crack', { at: heardAt, gain: 0.55 * gain, rate: 0.8, pan }); }
        else if (o.key === 'toxic-bloom') { play('bubbles', { at: heardAt, gain: 0.55 * gain, rate: 0.75, pan, air: 0.3 }); }
        else if (o.key === 'arcane-barrage') { play('zap', { at: heardAt, gain: 0.18 * gain, rate: 1.35 + 0.25 * R(), pan, air: 0.25 }); }
      }
      return;
    }
    if (what === 'gaze') { gazeCue(o); return; }
    if (what === 'smite') { smiteCue(o); return; }
    if (what === 'dragon') { dragonCue(o); return; }
    if (what === 'vermilion') { vermilionCue(o); return; }
    // The Cleave: a soft glowing swoosh while the line is drawn; let go, a short ringing swoosh like a blade drawn,
    // and the world falls silent for the frozen instant; then the cut lands, a deep heavy hit, and stone grinds as
    // the halves begin to slide, with masonry breaking under it.
    // The meadow put back as it was: a soft rush of light, and leaves settling.
    // The Colossus: a stand-in made of what is already recorded here, until he has sounds of his own.
    if (what === 'giant') {
      if (o.what === 'rise') play('glint', { at, gain: 0.5, rate: 0.5 });
      else if (o.what === 'swing') play('slash', { at, gain: 0.6, rate: 0.45 });
      else { play('boom', { at, gain: 0.9, rate: 0.7 }); play('slam', { at, gain: 1.0, rate: 0.4 }); }
      return;
    }
    // The Shrine (domain.js): a low gathering while it waits; as it is called, a deep boom and a blade drawn; within
    // it, the hiss of its cuts, a few to the second, and stone breaking where they meet it; a breath out as it falls.
    if (what === 'domain') {
      if (o.what === 'gather') { domainHum?.stop(at + 0.05); domainHum = play('glint', { at, gain: 0.25, rate: 0.4, low: 1800, shape: [[0, 0.1], [1, 1], [8, 0.8]] }); return; }
      if (o.what === 'none') { domainHum?.stop(at + 0.1); domainHum = null; return; }
      // (the world goes out: everything else is hushed, and one breath drawn in to the instant it is called)
      if (o.what === 'hush') { domainHum?.stop(at + 0.05); domainHum = null; duck(at, 0.06, 0.78); play('glint', { at, gain: 0.3, rate: 0.7, rev: true, low: 2400, shape: [[0, 0.05], [0.68, 1], [0.75, 0.001]] })?.stop(at + 0.8); return; }
      if (o.what === 'expand') { domainHum?.stop(at + 0.05); domainHum = null; duck(at, 0.15, 1.2); play('boom', { at, gain: 1.0, rate: 0.6 }); play('slam', { at, gain: 0.7, rate: 0.5 }); play('shing', { at: at + 0.9, gain: 0.7, rate: 0.8, to: head }); return; }
      if (o.what === 'cut') { if (at - domainCut > 0.09) { domainCut = at; play('slash', { at, gain: 0.18 + 0.15 * Math.random(), rate: 1.2 + 0.6 * Math.random(), air: 0.2 }); } return; }
      // (its floor of black water: a rush as it runs out, and the dripping of a great room while it lies there; a
      // small splash where a cut runs into it; a great one where a Cleave comes down across it; and as the dome
      // breaks, its pieces coming down into it one on another, and the last of it running away)
      if (o.what === 'flood') { play('surge', { at, gain: 0.5, rate: 0.85, air: 0.3 }); domainWater?.stop(at + 0.05); domainWater = play('drips', { at: at + 0.25, loop: true, gain: 0.55, fadeIn: 1.2, air: 0.35 }); return; }
      if (o.what === 'plash') { if (at - domainPlash > 0.1) { domainPlash = at; const n = Math.floor(Math.random() * 6); play(n < 4 ? `plash${n + 1}` : n < 5 ? 'splashsmall' : 'splashdrop', { at, gain: 0.14 + 0.12 * Math.random(), rate: 0.9 + 0.5 * Math.random(), pan: o.p ? hear(o.p).pan : 0, air: 0.2 }); } return; }
      if (o.what === 'splash') { play('splash', { at, gain: Math.min(0.85, 0.4 * o.big), rate: 0.85 + 0.25 * Math.random(), pan: o.p ? hear(o.p).pan : 0, air: 0.3 }); if (o.big > 1.5) play('waterhit', { at, gain: 0.7, air: 0.3 }); return; }
      if (o.what === 'drain') {
        if (domainWater) { env(domainWater.level.gain, at, [[0, 0.55], [1.2, 0.0001]], true); domainWater.stop(at + 1.3); domainWater = null; }
        play('rocksplash', { at: at + 0.3, gain: 0.5, rate: 0.9, air: 0.3 });
        for (let k = 0; k < 9; k++) play(k % 3 === 0 ? 'splashdrop' : k % 3 === 1 ? 'splashsmall' : `plash${1 + (k % 4)}`, { at: at + 0.3 + 0.11 * k + 0.07 * Math.random(), gain: 0.2 + 0.2 * Math.random(), rate: 0.75 + 0.5 * Math.random(), pan: Math.random() - 0.5, air: 0.25 });
        play('rush', { at: at + 0.5, loop: true, gain: 0.3, low: 1800, shape: [[0, 0.01], [0.35, 1], [1.5, 0.001]] })?.stop(at + 2.1);
        return;
      }
      if (o.what === 'dry') { domainWater?.stop(at + 0.05); domainWater = null; return; }
      if (o.what === 'hit') { play('rockbreak', { at, gain: Math.min(0.6, 0.15 + o.n / 40), rate: 0.9 + 0.3 * Math.random() }); return; }
      // (it breaks: ice let go all at once, a crack, and a blade's ring dying away)
      if (o.what === 'shatter') { play('ice', { at, gain: 0.9, rate: 0.75, to: head }); play('crack', { at: at + 0.03, gain: 0.8, rate: 0.9 }); play('bladering', { at, gain: 0.4, air: 0.4, to: head, shape: [[0, 1], [1.4, 0.001]] })?.stop(at + 1.5); return; }
      if (o.what === 'end') { play('glint', { at, gain: 0.2, rate: 0.5, rev: true, low: 2000, shape: [[0, 1], [0.8, 0.001]] })?.stop(at + 1); return; }
      return;
    }
    // pmar's Constellation and ward (constellation.js, ward.js): his cues, made of what is already here.
    // Constellation: a small bright note as each circle is written; each shot a hard bright crack. The ward: a soft chime as
    // each pair of cells is laid; a clear ring as it is set; a hard crack where it is struck, glass where a cell breaks.
    if (what === 'constellation') {
      if (o.what === 'write') { play('glint', { at, gain: 0.07, rate: 2 + 0.3 * Math.random(), shape: [[0, 1], [0.2, 0.001]] })?.stop(at + 0.25); return; }
      if (o.what === 'begin') { play('glint', { at, gain: 0.25, rate: 1.4, rev: true, shape: [[0, 0.2], [0.25, 1], [0.5, 0.001]] })?.stop(at + 0.55); return; }
      if (o.what === 'fire') { play('wardzap', { at, gain: 0.3, rate: 1.6 + 0.3 * Math.random(), to: head }); play('snap', { at, gain: 0.18, rate: 1.8, to: head }); return; }
      if (o.what === 'gather') { play('glint', { at, gain: 0.4, rate: 0.9, rev: true, shape: [[0, 0.2], [0.5, 1], [0.6, 0.001]] })?.stop(at + 0.65); return; }
      if (o.what === 'great') { duck(at, 0.15, 0.8); play('boom', { at, gain: 1, rate: 1.1 }); play('wardzap', { at, gain: 0.8, rate: 0.55, to: head }); play('slash', { at, gain: 0.8, rate: 0.6, to: head }); play('rockbreak', { at: at + 0.1, gain: 0.6, rate: 0.8 }); return; }
      return;
    }
    if (what === 'golem') {
      if (o.what === 'step') { const lv = 0.35 + 0.65 * hear({ x: o.x, z: o.z }).near; play('thump', { at, gain: 0.7 * lv, rate: 0.45 }); play('boom', { at, gain: 0.35 * lv, rate: 0.5, low: 500 }); return; }
      if (o.what === 'slam') { duck(at, 0.25, 0.8); play('boom', { at, gain: 1.0, rate: 0.75 }); play('slam', { at, gain: 1.0, rate: 0.5 }); play('rockbreak', { at, gain: 0.6, rate: 0.8 }); return; }
      return;
    }
    if (what === 'barrier') {
      if (o.what === 'lay') { play('glint', { at, gain: 0.08, rate: 1.6 + 0.4 * Math.random(), shape: [[0, 1], [0.25, 0.001]] })?.stop(at + 0.3); return; }
      if (o.what === 'begin') { play('glint', { at, gain: 0.3, rate: 1.2, rev: true, shape: [[0, 0.2], [0.3, 1], [0.6, 0.001]] })?.stop(at + 0.7); return; }
      if (o.what === 'set') { play('wardzap', { at, gain: 0.5, rate: 1.3, to: head }); play('glint', { at, gain: 0.35, rate: 1.5 }); return; }
      if (o.what === 'hit') { play('wardhit', { at, gain: 0.55, rate: 1.2, to: head }); return; }
      if (o.what === 'break') { play('wardhit', { at, gain: 0.6, rate: 1.5, to: head }); play('snap', { at, gain: 0.45, rate: 1.6, to: head }); return; }
      return;
    }
    if (what === 'blocked') { duck(at, 0.4, 0.35); play('wardhit', { at, gain: 0.7, rate: 1.05, to: head, shape: [[0, 1], [0.5, 0.35], [1.1, 0.001]] }); play('thump', { at, gain: 0.35, rate: 0.8, to: head }); return; }
    if (what === 'cleave') {
      if (o.what === 'draw') { cleaveDraw?.stop(at + 0.05); cleaveDraw = play('glint', { at, gain: 0.3, rate: 1.05, air: 0.25, shape: [[0, 0.2], [0.25, 1], [1.4, 0.8], [2.8, 0.001]] }); return; }
      if (o.what === 'cancel') { cleaveDraw?.stop(at + 0.12); cleaveDraw = null; play('glint', { at, gain: 0.12, rate: 0.8, rev: true, low: 2500, shape: [[0, 1], [0.3, 0.001]] })?.stop(at + 0.35); return; }
      if (o.what === 'release') {
        cleaveDraw?.stop(at + 0.03); cleaveDraw = null;
        // (heard from part way in: the long low sound alone, at once; quieter for each of several before the last)
        if (CUT_FROM > 0) { if (!o.quick) duck(at, 0.08, 0.42); play('cuthit', { at, gain: o.quick ? 0.45 : 0.8, from: Math.max(0, CUT_FROM - CUT_HIT), fadeIn: 0.015, to: head }); return; }
        // (one of several, before the last: the blade through the air and steel struck as it cuts, as the last has
        // them, each a step higher than the one before; the blade's long ring and the hush are the last's alone)
        if (o.quick) { const up = 0.07 * (o.nth ?? 0), cutAt = at + (o.cutIn ?? 0.11); play('slash', { at, gain: 0.8, rate: 0.96 + up, air: 0.3, to: head }); play('shing', { at, gain: 0.7, rate: 0.95 + up, to: head })?.stop(cutAt + 0.25); play('clang', { at: cutAt - 0.04, gain: 0.5, rate: 0.95 + up, to: head }); return; }
        duck(at, 0.08, 0.42);
        play('slash', { at, gain: 0.85, rate: 1.0, air: 0.3, to: head });
        // The piercing part of it. Steel drawn hard across steel, begun as it is let go so that it is at its sharpest
        // just as the cut is made (a sixth of a second on: cleave.js, T.duo); there, steel struck once; and the blade
        // ringing on after, one high clear note, through the dark of the instant.
        // (the last of several is cut sooner after it is let go: `cutIn`)
        const cutAt = at + (o.cutIn ?? 0.167);
        play('shing', { at, gain: 0.85, rate: 1.05, to: head });
        play('clang', { at: cutAt - 0.04, gain: 0.5, rate: 1.1, to: head });
        play('bladering', { at: Math.max(at, cutAt - 0.14), gain: 0.36, air: 0.35, to: head, shape: [[0, 0.4], [0.14, 1], [0.95, 0.001]] })?.stop(cutAt + 0.9);
        return;
      }
      if (o.what === 'hit') {
        const much = Math.min(1, (o.welds ?? 0) / 40 + (o.trees ?? 0) * 0.3 + (o.ground ?? 0) / 200);
        // (heard from part way in, its long low sound is already going and its blow is past: what is left to say is what it went through)
        if (o.quick) { if (!CUT_FROM) play('cuthit', { at, gain: 0.7 + 0.25 * much, to: head }); return; }
        if (!CUT_FROM) { play('cuthit', { at, gain: 0.75 + 0.25 * much, to: head }); play('slam', { at, gain: 0.25 + 0.3 * much, rate: 0.7, air: 0.3 }); }
        if (o.welds > 0) {
          play('grind', { at: at + 0.25, gain: 0.35 + 0.4 * much, rate: 0.9, from: 3, air: 0.2, shape: [[0, 0.2], [0.4, 1], [1.6, 0.7], [2.6, 0.001]] })?.stop(at + 2.9);
          play('rockbreak', { at: at + 0.08, gain: 0.3 + 0.3 * much, rate: 0.95 });
        }
        if (o.trees > 0) play('creaks', { at: at + 0.3, gain: 0.5, rate: 1.4, from: 4, shape: [[0, 0.3], [0.3, 1], [1.4, 0.001]] })?.stop(at + 1.5);
        return;
      }
      return;
    }
    // A ward (a duel): heard going up; it sings, a crystal glass, for as long as it is held; and heard coming down.
    // Another's is the same, a little lower, and quieter the further off they stand.
    if (what === 'ward') {
      const level = o.who === 'you' ? 1 : 0.3 + 0.7 * hear(o.p).near;
      if (!wards[o.who] && buffers.wardhum) { const g = G(0); play('wardhum', { at, loop: true, rate: o.who === 'you' ? 1 : 0.89, to: g }); send(g, { air: 0.3 }); wards[o.who] = g; }
      if (o.on) play('wardup', { at, gain: 0.6 * level, rate: 1.2, air: 0.2, shape: [[0, 1], [0.35, 0.5], [0.75, 0.001]] });
      else play('wardup', { at, gain: 0.2 * level, rate: 0.8, rev: true, low: 3000 });
      if (wards[o.who]) to(wards[o.who].gain, o.on ? 2.9 * level : 0, o.on ? 0.02 : 0.1);
      return;
    }
    // A menu: quiet, and never sharp. Which sounds it has is theirs to choose (`o.set`):
    //   paper     a sheet slid as the choice moves, slid further as one is made, drawn back for going back, and a
    //             paper opened for going into a game
    //   clicks    one very small dull click to move, a brighter one to choose, a few bubbles for going into a game
    //   balafon   a small click to move, two notes on a balafon to choose, the same lower for going back
    if (what === 'menu') {
      const k = o?.what, set = o?.set ?? 'paper';
      if (set === 'paper') {
        if (k === 'move') play('page', { at, gain: 0.5, rate: 1.5 + 0.25 * R(), to: ui, shape: [[0, 1], [0.08, 0.7], [0.17, 0.001]] });
        else if (k === 'back') play('page', { at, gain: 0.55, rate: 0.85, rev: true, to: ui });
        else if (k === 'start') play('leaf', { at, gain: 0.8, to: ui });
        else play('page', { at, gain: 0.8, rate: 1.05, to: ui });
      } else if (set === 'clicks') {
        if (k === 'move') play('click', { at, gain: 0.3, rate: 0.85 + 0.1 * R(), low: 3200, to: ui });
        else if (k === 'back') play('click', { at, gain: 0.4, rate: 0.6, low: 2600, to: ui });
        else if (k === 'start') { play('click', { at, gain: 0.4, to: ui }); play('bubbles', { at: at + 0.02, gain: 0.4, to: ui }); }
        else play('click', { at, gain: 0.55, rate: 1.15, low: 6000, to: ui });
      } else if (set === 'balafon') {
        if (k === 'move') play('click', { at, gain: 0.22, rate: 0.8, low: 2600, to: ui });
        else if (k === 'back') play('balafon', { at, gain: 0.45, rate: 0.75, to: ui, shape: [[0, 1], [0.3, 0.5], [0.6, 0.001]] });
        else if (k === 'start') play('balafon', { at, gain: 0.7, rate: 1.12, to: ui });
        else play('balafon', { at, gain: 0.6, to: ui });
      }
      return;
    }
    // A duel: what tells you a spell has landed. It is heard in the head, not at the place, the same at any distance
    // and wherever the eye is. `o.hard`, 0 to 1: a graze is light and bright, a heavy hit lower and fuller.
    if (what === 'hit') {
      const h = o.hard;
      duck(at, 0.3 - 0.08 * h, 0.45 + 0.3 * h);
      play('snap', { at, gain: 0.7 + 0.3 * h, rate: 1.15 - 0.25 * h, to: head });
      play('hit', { at, gain: 0.8 + 0.4 * h, rate: 1.3 - 0.45 * h, to: head });
      if (h > 0.45) play('thump', { at, gain: 0.7 * h, rate: 0.9, to: head });
      return;
    }
    // (cold beginning to wear them down: one soft bright note; and for as long as it does, `bite`: a shimmer of ice,
    // held and even, that comes in as it starts and goes as it stops)
    if (what === 'hitSoft') { play('hit', { at, gain: 0.3, rate: 1.6, shape: [[0, 1], [0.14, 1], [0.5, 0.001]], to: head }); return; }
    if (what === 'bite') {
      if (!bite) { if (!buffers.frostbite) return; bite = G(0); play('frostbite', { at, loop: true, high: 400, to: bite }); bite.connect(head); }
      to(bite.gain, o.on ? 1.6 : 0, o.on ? 0.08 : 0.3);
      return;
    }
    // (stopped by their ward; and `turned`: sent back by it, at you, or by yours at them)
    if (what === 'blocked') { duck(at, 0.4, 0.35); play('wardhit', { at, gain: 0.7, rate: 1.05, to: head, shape: [[0, 1], [0.5, 0.35], [1.1, 0.001]] }); play('thump', { at, gain: 0.35, rate: 0.8, to: head }); return; }
    if (what === 'turned') { duck(at, 0.4, 0.35); play('wardzap', { at, gain: 0.7, rate: 1.1, to: head }); play('wardhit', { at, gain: 0.45, rate: 1.4, to: head, shape: [[0, 1], [0.4, 0.3], [0.9, 0.001]] }); play('snap', { at, gain: 0.35, rate: 1.4, to: head }); return; }
    // (the hit that wins the round)
    if (what === 'slain') { duck(at, 0.3, 1.1); play('slain', { at, gain: 0.6, rate: 0.85, to: head }); play('hit', { at, gain: 0.5, rate: 0.7, to: head }); play('thump', { at, gain: 0.6, rate: 0.7, to: head }); return; }
    // (and what lands on you: heavy and dull, with none of the brightness of your own; `fallen`: the one that ends you)
    if (what === 'struck') { const h = o.hard; duck(at, 0.45, 0.35); play('struck', { at, gain: 0.45 + 0.25 * h, rate: 0.95 - 0.2 * h, to: head }); play('thump', { at, gain: 0.3 + 0.35 * h, rate: 0.75, to: head }); return; }
    if (what === 'fallen') { duck(at, 0.3, 1.1); play('struck', { at, gain: 0.7, rate: 0.6, to: head }); play('thump', { at, gain: 0.7, rate: 0.55, to: head }); return; }
    // Lightning (a duel): the snap of the arc, the surge of it, and a short crack of thunder under them for its
    // weight, together and at once. Another's is heard from where they stand, and quieter the further off.
    if (what === 'spark') {
      const { pan, near } = o.mine ? { pan: 0, near: 1 } : hear(o.p), level = o.mine ? 1 : 0.35 + 0.65 * near;
      play('crack', { at, gain: 0.6 * level, pan: pan * 0.6 });
      play('zap', { at, gain: 0.44 * level, rate: 1.1, pan: pan * 0.6, air: 0.2 });
      play('thunder', { at, gain: 0.2 * level, rate: 1.2, pan: pan * 0.4, shape: [[0, 1], [0.2, 0.55], [0.7, 0.001]] });
      return;
    }
    // A wall of stone (a duel), heard from where it is, quieter the further off. Up: a great blow of rock as it breaks
    // the ground, a low thud under that, stone grinding as the slabs come, and loose rock settling after. Struck: one
    // stone knocked, and masonry breaking with it if it was struck hard. Going back down: the grinding, and what falls
    // from it. Knocked down: rock struck three times over, a slide of it, and the dust.
    if (what === 'wall') {
      const { pan, near } = hear(o.p), level = 0.3 + 0.7 * near, pn = pan * 0.7;
      if (o.what === 'up') {
        play('rockup', { at, gain: 0.7 * level, pan: pn });
        play('slam', { at, gain: 0.3 * level, rate: 0.8, pan: pn });
        play('grind', { at, gain: 0.5 * level, rate: 1.25, pan: pn, from: 2, shape: [[0, 0.3], [0.12, 1], [0.4, 0.5], [0.75, 0.001]] })?.stop(at + 0.85);
        play('rubble', { at: at + 0.15, gain: 0.22 * level, rate: 1.1, pan: pn, shape: [[0, 1], [0.5, 0.6], [1.6, 0.001]] });
      } else if (o.what === 'hit') {
        const h = o.hard ?? 0.5;
        play('rockhit', { at, gain: (0.6 + 0.4 * h) * level, rate: 1.05 - 0.2 * h, pan: pn });
        if (h > 0.45) play('bricks', { at, gain: 0.28 * h * level, rate: 1.1, pan: pn, shape: [[0, 1], [0.4, 0.5], [1.2, 0.001]] });
      } else if (o.what === 'down') {
        play('grind', { at, gain: 0.85 * level, pan: pn, from: 5, shape: [[0, 0.2], [0.2, 1], [0.7, 0.6], [1.1, 0.001]] })?.stop(at + 1.2);
        play('dust', { at: at + 0.2, gain: 0.55 * level, pan: pn });
      } else {
        play('rockbreak', { at, gain: 0.7 * level, pan: pn });
        play('rubble', { at: at + 0.1, gain: 0.5 * level, pan: pn, shape: [[0, 1], [1.2, 0.7], [3, 0.001]] });
        play('dust', { at: at + 0.5, gain: 0.4 * level, pan: pn });
      }
      return;
    }
    // (and whoever it struck: it buzzes over them for as long as it crawls)
    if (what === 'shocked') {
      const { pan, near } = o.mine ? { pan: 0, near: 1 } : hear(o.p), level = o.mine ? 1 : 0.4 + 0.6 * near;
      play('shock', { at: at + 0.03, gain: 0.4 * level, rate: 1.1, pan: pan * 0.7, shape: [[0, 1], [0.25, 0.7], [0.5, 0.001]] });
      return;
    }
    if (what === 'fireBurst') hushed(5 + 6 * o.big, 6 + 6 * o.big); else if (what === 'windThrow') hushed(3, 5);
    if (what === 'fireThrow') {
      // thrown: a rush of flame leaving, and the kick of it
      const c = o.charge, band = F('bandpass', 1800, 0.9), e = G(0);
      env(band.frequency, at, [[0, 1800], [0.5, 260]], true); env(e.gain, at, [[0, 0.0001], [0.03, 0.5 + 0.5 * c], [0.65, 0.0001]], true);
      send(chain(noise('pink', at, at + 0.7), band, e), { air: 0.25 });
      play('swoosh', { at, gain: 0.6 + 0.5 * c, rate: 1.15 - 0.25 * c, air: 0.25, shape: [[0, 1], [0.8, 0.25], [1.7, 0.001]] });
      thud(at, 0.35 + 0.7 * c, 0.5, mix);
    } else if (what === 'fireBurst') {
      // landed: a blow, a ball of fire taking, and the ground told of it; bigger for a bolt held longer
      // (`o.level`: how much of its loudness it has: a duel's bursts are held back a little, there are so many)
      const { d, pan, near } = hear(o.p), big = o.big, level = (0.35 + 0.65 * near) * (0.55 + 0.45 * big) * (o.level ?? 1), tb = at + Math.min(d / 343, 0.12);
      const hit = G(level), lift = F('lowshelf', 120);
      lift.gain.value = 7;
      send(chain(hit, lift, P(pan * 0.6)), { air: 0.3, hills: 0.4 });
      env(pre.gain, tb, [[0, 0.5], [0.004, 0.5 + 0.3 * big], [0.4, 0.5 + 0.3 * big], [1.5, 0.5]]);
      const ce = G(0); env(ce.gain, tb, [[0, 0.9], [0.09, 0.0001]], true); chain(noise('white', tb, tb + 0.1), F('highpass', 800), ce, hit);
      play('boom', { at: tb, gain: 0.8, rate: 1.2 - 0.3 * big, to: hit, shape: [[0, 1], [0.8, 0.3], [2.2, 0.001]] });
      play('fireball', { at: tb, gain: 0.7, rate: 1.1 - 0.2 * big, to: hit, shape: [[0, 1], [1, 0.3], [3, 0.001]] });
      play('deep', { at: tb, gain: 0.7 * big, rate: 0.8, to: hit, shape: [[0, 1], [1, 0.3], [3, 0.001]] });
      play('slam', { at: tb, gain: 0.5 + 0.4 * big, rate: 0.65, to: hit });
      thud(tb, 0.8 + 0.5 * big, 0.9, hit);
      const le = G(0), low = F('lowpass', 2600, 0.6); env(low.frequency, tb, [[0, 2600], [1.2, 160]], true); env(le.gain, tb, [[0, buffers.boom ? 0.4 : 1.0], [1.6, 0.0001]], true); chain(noise('pink', tb, tb + 1.7), low, le, hit);
      for (let k = 0; k < 24; k++) { const s = ctx.createBufferSource(); s.buffer = grain; s.playbackRate.value = 0.35 + 0.8 * R(); chain(s, F('bandpass', 900 + 2200 * R(), 1.5), G((0.15 + 0.4 * R()) * level), P(pan + R() - 0.5), mix); s.start(tb + 0.1 + 1.6 * R() ** 1.5); }
      // (on water it is put out at once: steam)
      if (o.water) { const e = G(0); swell(e.gain, tb, 1.4, 0.5 * level, 0.5); send(chain(noise('white', tb, tb + 1.5), F('highpass', 2200), e, P(pan)), { air: 0.3 }); }
    } else if (what === 'windThrow') {
      // thrown: one great push of air going away from them, low first, with the grass and leaves it takes
      const c = o.charge, push = G(0.6 + 0.6 * c), lift = F('lowshelf', 120);
      lift.gain.value = 8;
      send(chain(push, lift), { air: 0.3, hills: 0.3 });
      env(pre.gain, at, [[0, 0.5], [0.004, 0.5 + 0.3 * c], [0.5, 0.5 + 0.3 * c], [1.6, 0.5]]);
      thud(at, 0.9 + 0.6 * c, 0.8, push);
      play('deep', { at, gain: 0.5 * c, rate: 1.0, low: 320, to: push, shape: [[0, 1], [0.8, 0.3], [2, 0.001]] });
      play('slam', { at, gain: 0.3 + 0.4 * c, rate: 0.55, low: 500, to: push });
      const band = F('bandpass', 700, 0.7), e = G(0); env(band.frequency, at, [[0, 700], [1.0, 180]], true); env(e.gain, at, [[0, 0.0001], [0.05, 1.0], [1.3, 0.0001]], true); chain(noise('pink', at, at + 1.4), band, e, push);
      const he = G(0); env(he.gain, at, [[0, 0.0001], [0.04, 0.3], [0.6, 0.0001]], true); chain(noise('white', at, at + 0.65), F('highpass', 2500), he, push);
      const g = play('gusts', { at, loop: true, gain: 1.6, rate: 1.3, to: push, shape: [[0, 0.2], [0.12, 1], [1.8, 0.001]] }); g?.stop(at + 1.9);
      play('leaves', { at: at + 0.12, gain: 0.5, rate: 0.9, air: 0.3 });
    } else if (what === 'treeShake') {
      const h = hear(o), level = 0.35 + 0.65 * h.near;
      play('leaves', { at, gain: 0.7 * level, rate: 0.75 + 0.3 * R(), pan: h.pan, air: 0.3 });
      const g = play('treetops', { at, loop: true, gain: 1.2 * level, rate: 1.2, pan: h.pan, air: 0.3, shape: [[0, 0.1], [0.2, 1], [1.8, 0.001]] }); g?.stop(at + 1.9);
    }
  }

  // ---- their own footsteps
  const STEPS = { grass: 'grassstep', stone: 'stonestep', dirt: 'dirtstep', snow: 'snowstep', ash: 'ashstep', water: 'dirtstep', wade: 'wadestep' };
  // (with no recordings: the five steps on grass that come with the game, shaped to stand for the rest)
  const SHAPED = { grass: {}, dirt: { low: 2600, rate: 0.9 }, stone: { rate: 1.25 }, snow: { low: 3500, rate: 0.72 }, ash: { rate: 1.1 }, water: { low: 2600, rate: 0.9 }, wade: { low: 2600, rate: 0.9 } };
  const lastTake = {};
  let foot = 1, dipWas = null, groundedWas = true;
  /** What is under their feet: water, ground a spell froze or burnt, something built, the path, or grass. */
  function underfoot(world, walker) {
    const f = walker.feet, S = world.state, g = world.ground(f.x, f.z);
    // (the Shrine's floor of water: domain.js)
    if (world.flooded?.(f.x, f.z)) return 'wade';
    if (g < world.water - 0.02) return 'water';
    const i = Math.floor((f.x - S.x0) / S.cell), j = Math.floor((f.z - S.z0) / S.cell);
    if (i >= 0 && j >= 0 && i < S.N && j < S.N) { const k = (j * S.N + i) * 4; if (S.data[k + 1] > 110) return 'snow'; if (S.data[k] > 110) return 'ash'; }
    if (world.walk && world.walk(f.x, f.z) > g + 0.03) return 'stone';
    return world.pathAt(f.x, f.z) > 0.5 ? 'dirt' : 'grass';
  }
  /** One step. `hard`: 0 strolling to 1 at a run. Never the same recording twice running; each foot a little to its own side. */
  const stepsAt = [];
  function step(surface, hard, at = t()) {
    foot = -foot;
    // (for the measuring tools: when each was heard, and on what)
    if (stepsAt.length < 400) stepsAt.push([Math.round(at * 1000) / 1000, surface]);
    let take;
    do take = 1 + Math.floor(R() * 8); while (take === lastTake[surface]);
    lastTake[surface] = take;
    const o = { at, gain: (0.17 + 0.13 * hard) * (0.85 + 0.3 * R()), rate: 0.94 + 0.12 * R(), pan: 0.14 * foot, air: 0.08 };
    if (!play(STEPS[surface] + take, o)) play(`free${1 + Math.floor(R() * 5)}`, { ...o, ...SHAPED[surface], rate: o.rate * (SHAPED[surface].rate ?? 1) });
    if (surface === 'water') {
      const e = G(0);
      swell(e.gain, at, 0.32, 0.22 + 0.2 * hard, 0.45);
      send(chain(noise('white', at, at + 0.35), F('bandpass', 1400 + 900 * R(), 0.9), e, P(0.14 * foot)), { air: 0.1 });
      const s = play('rush', { at, loop: true, gain: 0.5, rate: 1.3, pan: 0.14 * foot, shape: [[0, 0.1], [0.05, 1], [0.35, 0.001]] });
      s?.stop(at + 0.4);
    }
  }
  function stepFeed(world, walker) {
    // (the eye is lowest three quarters of the way through each rise and fall: that is when a foot is down)
    const dip = Math.floor((walker.stride * BOB) / (2 * Math.PI) - 0.75), at = t();
    if (dipWas !== null && dip !== dipWas && walker.grounded && walker.speed > 0.8) step(underfoot(world, walker), Math.min(1, walker.speed / 6.6));
    dipWas = dip;
    if (walker.grounded && !groundedWas) {
      // down from a jump: both feet, a moment apart, and the weight of it
      const s = underfoot(world, walker);
      step(s, 1, at); step(s, 1, at + 0.035);
      if (s === 'stone') play(`landstep${1 + Math.floor(R() * 3)}`, { at, gain: 0.3, air: 0.1 });
      thud(at, 0.12 + 0.2 * walker.landed, 0.25, mix);
    } else if (!walker.grounded && groundedWas) {
      // up: cloth, and the air
      const e = G(0);
      swell(e.gain, at, 0.28, 0.07, 0.5);
      chain(noise('pink', at, at + 0.3), F('bandpass', 700, 0.8), e, mix);
    }
    groundedWas = walker.grounded;
  }

  // ---- the place, and how it answers
  let place = null, lookIn = 0, life = 1, quietFor = 0;
  const RING = [[0, 0], ...[5, 11, 18].flatMap((r) => Array.from({ length: 8 }, (_, i) => [Math.cos(i * 0.785) * r, Math.sin(i * 0.785) * r]))];
  /** Something has happened that birds fly from: they are not heard for so many seconds, and then come back slowly. */
  let backIn = 16;
  // (`back`: how long they take to return: a long while after anything great, a few seconds after a small thing)
  // ---- time, stopped and wound back. While it is stopped the world's own sound is dulled and set back, as through
  // thick glass; the spell's own is not. A deep stroke as it stops, with the world's sound drawn away downward; a
  // heavy clock, going slowly; wound back, the clock runs fast and breaths of noise grow and are cut off (sound
  // heard backward); let go, the world's sound is let in again on a rising breath.
  const timeBus = G(1); timeBus.connect(pre);
  let tockIn = 0, tockAlt = false, swellIn = 0;
  const tock = (at, alt, level) => {
    const body = F('bandpass', alt ? 420 : 540, 5), low = F('lowpass', 1500, 0.6), e = G(0);
    env(e.gain, at, [[0, 0.0001], [0.004, level], [0.09, level * 0.12], [0.3, 0.0001]], true);
    chain(noise('white', at, at + 0.35), body, low, e, timeBus);
    thud(at, level * 0.9, 0.3, timeBus);
  };
  const breath = (at, from, to, lasts, level, grows) => {
    const band = F('bandpass', from, 1.1), e = G(0);
    env(band.frequency, at, [[0, from], [lasts, to]], true);
    env(e.gain, at, grows ? [[0, 0.0001], [lasts * 0.93, level], [lasts, 0.0001]] : [[0, 0.0001], [0.02, level], [lasts, 0.0001]], true);
    chain(noise('white', at, at + lasts + 0.05), band, e, timeBus);
    if (!grows) return;
    const deep = F('lowpass', 140, 0.7), d = G(0);
    env(d.gain, at, [[0, 0.0001], [lasts * 0.95, level * 2.6], [lasts, 0.0001]], true);
    chain(noise('brown', at, at + lasts + 0.05), deep, d, shaper(2), timeBus);
  };
  // (to a value over so long, evenly to the ear, from wherever it now is)
  const glide = (param, to, at, over) => { const v = Math.max(1e-4, param.value); if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(at); else param.cancelScheduledValues(at); param.setValueAtTime(v, at); param.exponentialRampToValueAtTime(to, at + over); };
  const DULL = { low: 380, quiet: 0.3, into: 0.45, out: 0.5 };
  function timeFeed(time, dt) {
    const at = t();
    for (const what of time.heard()) {
      if (what === 'stop') {
        breath(at, 3200, 140, 0.28, 0.5, false); thud(at + 0.05, 1.5, 1.7, timeBus); thud(at + 0.05, 1.1, 0.5, timeBus);
        for (const f of [ears, sunEars, sunHeadEars]) glide(f.frequency, DULL.low, at, DULL.into);
        for (const g of [hush, sunOut, sunHead]) glide(g.gain, DULL.quiet, at, DULL.into);
        tockIn = 1;
      } else if (what === 'back') swellIn = 0;
      else if (what === 'go') {
        breath(at, 160, 3600, 0.32, 0.45, true); thud(at + 0.31, 1, 0.8, timeBus);
        for (const f of [ears, sunEars, sunHeadEars]) glide(f.frequency, 20000, at, DULL.out);
        for (const g of [hush, sunOut, sunHead]) glide(g.gain, 1, at, DULL.out);
      }
    }
    if (time.phase === 'idle') return;
    hushed(4);
    const back = time.back;
    if ((tockIn -= dt) <= 0) { tock(at, tockAlt, back > 0 ? 0.3 : 0.42); tockAlt = !tockAlt; tockIn = back > 0 ? Math.max(0.085, 0.34 / back) : 1; }
    if (back > 0 && (swellIn -= dt) <= 0) { const lasts = Math.max(0.36, 0.95 / (0.6 + 0.4 * back)); breath(at, 240 + 300 * R(), 900 + 1400 * R(), lasts, 0.34, true); swellIn = lasts * 0.84; }
  }

  const hushed = (seconds, back = 16) => { if (seconds >= quietFor) backIn = quietFor > 0 ? Math.max(backIn, back) : back; quietFor = Math.max(quietFor, seconds); };
  function placeFeed(world, walker, dt) {
    if (!loaded) return;
    if (!place) {
      const v = voice({ to: beds });
      v.birds = v.loop('birds', { high: 1100 }); v.trees = v.loop('treetops', { high: 300 }); v.grass = v.loop('grassy', {}); v.lake = v.loop('lake', {});
      v.cold = v.loop('whistle', { rate: 1.2 }); v.mill = v.loop('creaks', { rate: 0.6 });
      to(v.bus.gain, 0.55, 1);
      place = v;
    }
    // (gone in under a second; back over the better part of a minute)
    quietFor = Math.max(0, quietFor - dt);
    const want = quietFor > 0 || blazeAmount > 0.08 ? 0 : 1;
    life += (want - life) * Math.min(1, dt / (want > life ? backIn : 0.5));
    lookIn -= dt;
    if (lookIn > 0) return;
    lookIn = 0.25;
    // what is round about: how much of the ground near is burnt, frozen, overgrown, under water; how near a tree in leaf; the mill
    const f = walker.feet, S = world.state;
    let burnt = 0, frozen = 0, lush = 0, wet = 0, near = 0;
    for (let n = 0; n < RING.length; n++) {
      const x = f.x + RING[n][0], z = f.z + RING[n][1];
      if (world.ground(x, z) < world.water) wet++;
      if (n > 16) continue;
      const i = Math.floor((x - S.x0) / S.cell), j = Math.floor((z - S.z0) / S.cell);
      if (i < 0 || j < 0 || i >= S.N || j >= S.N) continue;
      const k = (j * S.N + i) * 4;
      if (S.data[k] > 110) burnt++; if (S.data[k + 1] > 110) frozen++; if (S.data[k + 3] > 110) lush++;
    }
    burnt /= 17; frozen /= 17; lush /= 17; wet /= RING.length;
    for (let i = 1; i < world.trees.length; i++) { const tr = world.trees[i]; if (tr.down || tr.burnt > 0.8 || !tr.clumps?.length) continue; near = Math.max(near, 1 - (Math.hypot(tr.x - f.x, tr.z - f.z) - (tr.r ?? 2) - 1) / 12); }
    near = Math.max(0, Math.min(1, near));
    const mill = SITES.mill ? Math.max(0, 1 - Math.hypot(SITES.mill[0] - f.x, SITES.mill[1] - f.z) / 22) : 0, k = 1.2;
    to(place.birds.g.gain, 2.4 * life * (1 - 0.85 * frozen) * (1 - 0.8 * burnt) * (1 + 0.5 * lush), k);
    to(place.trees.g.gain, 0.8 * near * (0.2 + 0.8 * life), k);
    to(place.grass.g.gain, 0.8 * world.grassAt(f.x, f.z) * (1 - burnt) * (1 - frozen), k);
    to(place.lake.g.gain, 1.0 * Math.min(1, wet * 2.5) ** 0.7, k);
    to(place.cold.g.gain, 0.45 * frozen, k);
    to(place.mill.g.gain, 0.7 * mill, k);
  }

  // ---- what is watched, each frame
  let keyWas = null;
  let pitWas = 'idle', pitGust = false, pitHeard = null, galeWas = 'idle', flashWas = 0;
  let was = 'idle', gustDue = false, brokeBefore = 0, debrisAt = 0, heard = null, volume = 1, quiet = false, master = 1, T = 0, rendering = null;
  // (what goes out: silenced, or as loud as it was made, times what the player has set in Settings)
  const level = () => { const at = t(); out.gain.setTargetAtTime(quiet ? 0 : 0.9 * volume * master, at, 0.03); headOut.gain.setTargetAtTime(quiet ? 0 : 0.6 * master, at, 0.03); ui.gain.setTargetAtTime(quiet ? 0 : master, at, 0.03); };
  return {
    ctx, ready,
    /** The sound card wakes at the first key or click: until then a page may make no sound. */
    /** For checks: how dulled the world and the sun now are, [the world's lowpass Hz, its gain, the sun's lowpass Hz, its gain]. */
    get dulled() { return [ears.frequency.value, hush.gain.value, sunEars.frequency.value, sunOut.gain.value]; },
    /** For the checks: his black hole's pit, if it is there (how long it has been, how long it will be, whether it is shutting), and whether any pit is. */
    get starPit() { return starPit ? { age: +starPit.age.toFixed(2), T: +starPit.T.toFixed(2), closed: starPit.closed, own: pit === starPit.v } : null; }, get pitOpen() { return Boolean(pit); },
    wake() { if (!offline && ctx.state === 'suspended') ctx.resume(); },
    sleep() { if (!offline && ctx.state === 'running') ctx.suspend(); },
    get volume() { return volume; }, set volume(v) { volume = v; level(); },
    get quiet() { return quiet; }, set quiet(v) { quiet = v; level(); },
    get blastIn() { return blastIn; },
    /** How loud all of it is, of how loud it was made (0 to 1): the player's own setting. */
    get master() { return master; }, set master(v) { master = Math.min(1, Math.max(0, Number(v) || 0)); level(); },
    /** The world's own sound turned well down (a pause, with a menu over it) and up again. */
    dull(v) { const at = t(); hush.gain.cancelScheduledValues(at); hush.gain.setTargetAtTime(v ? 0.16 : 1, at, 0.09); },
    cue, stepsAt,
    /** Whether a recording is there to be played. */
    has: (name) => Boolean(buffers[name]),
    update(dt, { blast, hole, twister, time, ruin, camera, fire, cast, theirs, world, walker, gather, zenith, nadir, gaze, titanSun = null, titanBody = null }) {
      if (time) timeFeed(time, dt);
      if (stare && gaze?.phase === 'open') gazeFeed(gaze.strength, gaze.bore);
      const m = camera.matrixWorld.elements;
      eye.x = camera.position.x; eye.y = camera.position.y; eye.z = camera.position.z; eye.rx = m[0]; eye.rz = m[2];
      if (world && walker) { stepFeed(world, walker); placeFeed(world, walker, dt); }
      // (the birds leave for anything violent, and for as long as it lasts)
      if (blast.phase === 'gather' || blast.phase === 'fall' || hole.phase !== 'idle' || twister.phase !== 'idle' || (gather && gather.phase !== 'idle') || gaze?.busy) hushed(10);
      if (gather) moonFeed(gather);
      if (zenith) sunFeed(zenith);
      titanSunFeed(titanSun); titanBodyFeed(titanBody);
      if (nadir) nadirFeed(nadir);
      if (cast?.pour === 'frost') hushed(3, 5);
      if (cast) {
        // a different spell taken up: a small swish, and no more
        if (keyWas && cast.key !== keyWas) seal(['fire', 'frost', 'wind', 'growth', 'explosion', 'singularity', 'tornado', 'time'].indexOf(cast.key) % 6, t(), 0.3, true);
        keyWas = cast.key;
        if (cast.key === 'fire' && cast.holding) flameFeed(cast.charge); else if (flame) { flame.end(0.12); flame = null; }
        if (cast.key === 'wind' && cast.holding) drawnFeed(cast.charge); else if (drawn) { drawn.end(0.12); drawn = null; }
        if (cast.pour === 'frost') jetFeed(cast, dt); else if (jet) { jet.end(0.35); jet.there.end(0.8); jet = null; }
        if (theirs?.pour === 'frost') jetFeedTheirs(theirs, dt); else if (other.jet) { other.jet.end(0.35); other.jet.there.end(0.8); other.jet = null; }
        if (cast.pour === 'growth' && cast.target) bloomFeed(cast, dt); else if (bloom) { bloom.end(2.2); bloom = null; }
      }
      if (fire) blazeFeed(fire, dt);
      const tw = twister.phase;
      if (tw !== galeWas) {
        if (tw === 'gather') galeBegin(twister.base);
        else if (tw === 'slam') galeStrike(twister.base);
        else if (tw === 'idle' && gale) galeEnd(gale, 0.4);
        galeWas = tw;
      }
      if (tw !== 'idle' && gale) {
        galeFeed(twister.base, twister.power, tw === 'gather' ? twister.power / 0.3 : 1, twister.fire, twister.frost, twister.spout, ruin?.held ?? 0, tw === 'lift', dt);
        // (its lightning, when it flickers: a tick of static, and a mutter after)
        if (twister.flash > 0.55 && flashWas <= 0.55 && tw !== 'slam') { const h = hear(twister.base); mutter((tw === 'gather' ? 0.6 : 1) * (0.3 + 0.7 * h.near), h.pan + R() - 0.5); }
      }
      flashWas = twister.flash;
      const at = hole.phase;
      if (at !== pitWas) {
        if (at === 'open') pitOpen(hole.centre);
        else if (at === 'shut' && pit) pitClose();
        else if (at === 'burst') { pitHeard = hear(hole.centre); pitBurst(hole.centre); pitGust = true; }
        else if (at === 'idle' && pit) pitShut(pit);
        pitWas = at;
      }
      if ((at === 'open' || at === 'shut') && pit) pitFeed(hole.grip, hole.closing, ruin?.held ?? 0, dt);
      if (starPit) {
        const z = starPit;
        if (pit !== z.v) starPit = null;
        else if (z.age > z.T + 1.5) { pitShut(pit); worldBack(t()); starPit = null; }
        else {
          z.age += dt;
          if (!z.closed && z.age >= z.T - SHUT) { z.closed = true; pitClose(); }
          pitFeed(1.05 + 0.25 * Math.min(1, z.age / Math.max(z.T, 0.1)), z.closed ? Math.min(1, (z.age - (z.T - SHUT)) / SHUT) : 0, 0, dt);
        }
      }
      if (at === 'burst' && pitGust && hole.shockR >= pitHeard.d) { pitGust = false; gust(0.7, pitHeard.pan); }
      const phase = blast.phase;
      if (phase !== was) {
        if (phase === 'gather') begin();
        else if (phase === 'fade') cancel();
        else if (phase === 'fall') fall();
        else if (phase === 'boom') { hushed(14); heard = hear(blast.centre); impact(blast.centre); gustDue = true; brokeBefore = ruin?.broken ?? 0; debrisAt = t() + 0.42; }
        was = phase;
      }
      if (phase === 'gather' && gathering) charge(blast.charge);
      if (phase === 'boom') {
        if (gustDue && blast.shockR >= heard.d) { gustDue = false; gust(Math.min(1, blast.shockP * 1.2), heard.pan); }
        if (debrisAt && t() >= debrisAt) { const n = (ruin?.broken ?? 0) - brokeBefore; debrisAt = 0; if (n > 4) debris(Math.min(1, 0.25 + n / 200), heard.pan); }
      }
    },
    /** With no sound card: lets `dt` of it be worked out, and waits until it has been. */
    async advance(dt) { T += dt; const there = ctx.suspend(T); if (rendering) ctx.resume(); else rendering = ctx.startRendering(); await there; },
    /** With no sound card: works out the rest and gives all of it back as a WAV file, in base64. */
    async finish() {
      ctx.resume();
      const b = await rendering, n = b.length, data = new DataView(new ArrayBuffer(44 + n * 4)), L = b.getChannelData(0), Rr = b.getChannelData(1);
      const text = (at, s) => { for (let i = 0; i < s.length; i++) data.setUint8(at + i, s.charCodeAt(i)); };
      text(0, 'RIFF'); data.setUint32(4, 36 + n * 4, true); text(8, 'WAVEfmt '); data.setUint32(16, 16, true); data.setUint16(20, 1, true); data.setUint16(22, 2, true);
      data.setUint32(24, RATE, true); data.setUint32(28, RATE * 4, true); data.setUint16(32, 4, true); data.setUint16(34, 16, true); text(36, 'data'); data.setUint32(40, n * 4, true);
      let peak = 0;
      for (let i = 0; i < n; i++) { peak = Math.max(peak, Math.abs(L[i]), Math.abs(Rr[i])); data.setInt16(44 + i * 4, Math.max(-1, Math.min(1, L[i])) * 32767, true); data.setInt16(46 + i * 4, Math.max(-1, Math.min(1, Rr[i])) * 32767, true); }
      const bytes = new Uint8Array(data.buffer); let s = '';
      for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
      return { wav: btoa(s), peak };
    },
  };
}
