// The Cleave drawn with a hand held up to the camera: Settings' Hand casting (or ?hands in the address).
// The camera's picture never leaves the page: the joints of a hand are found in it here (MediaPipe's hand landmarker,
// Apache 2.0, its files under hands/). It is played through their own eyes, with their own hand in view where the
// staff was, and the Cleave's brush is on the tip of its finger.
//   pointing            the brush is out and time stops, as with the mouse; it goes where the fingertip goes
//   pinch, and drag     draws the cut; let the pinch go and it cuts (the line is laid, as the mouse lays it, and
//                       cut at once: one line a stroke)
//   an open hand        puts the brush away
// A fist, or a hand at rest, is nothing: only a finger held out straight with the others folded is pointing.
import * as THREE from 'three';
import { shadowed } from './air.js';
import { onLanguageChange, translate } from './i18n.js';

// (each finger: its knuckle, its two joints, its tip)
const FINGERS = [[5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]];
const BONES = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]];
const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, (a.z ?? 0) - (b.z ?? 0));

/**
 * What a hand is doing, from its 21 joints (as the camera has them, or as they are in the hand: either). A finger is
 * out if it is straight, from knuckle to tip as long as its three bones; folded if it is well short of that. That
 * holds whichever way the hand is turned, where "its tip is further from the wrist than its joint" did not, and it
 * is what tells a fist from a pinch: in a fist the thumb lies by a finger that is folded, in a pinch by one that is not.
 * Gives { doing: 'point' | 'pinch' | 'open' | 'fist' | 'rest', nip: how nearly pinched (0 to 1), span: how long the
 * palm is in the picture (wrist to middle knuckle), at: [x, y], palm: [x, y] }, mirrored.
 */
export function read(lm, was, shape = lm, keep = 0.6) {
  const straight = FINGERS.map(([a, b, c, d]) => far(shape[a], shape[d]) / (far(shape[a], shape[b]) + far(shape[b], shape[c]) + far(shape[c], shape[d]) || 1e-3));
  const out = straight.map((s) => s > 0.9), folded = straight.map((s) => s < 0.78);
  const size = far(shape[0], shape[9]) || 1e-3, gap = far(shape[4], shape[8]) / size;
  const nip = THREE.MathUtils.clamp((0.75 - gap) / 0.45, 0, 1);
  // (a pinch: thumb and finger together, and the finger not folded away as it is in a fist. Easier to keep than to begin)
  // (a flat hand with its thumb laid along it has thumb and fingertip close too: with the first finger straight and two
  // more out with it, that is an open hand, and no pinch)
  const flat = out[0] && out.slice(1).filter(Boolean).length >= 2;
  // (once pinched it stays so until finger and thumb are well apart: the other tests are for beginning one, and mid-stroke,
  // with the hand turning and half hidden, they fail of themselves)
  const pinch = was === 'pinch' ? gap < keep : gap < 0.3 && straight[0] > 0.62 && !flat;
  const point = out[0] && folded[1] && folded[2] && !out[3];
  const open = flat || out.filter(Boolean).length >= 3;
  const doing = pinch ? 'pinch' : point ? 'point' : open ? 'open' : (was === 'point' && straight[0] > 0.84 && !out[1]) ? 'point' : folded.every(Boolean) ? 'fist' : 'rest';
  // (the brush is at the fingertip; as the pinch closes it goes to between finger and thumb, where the pinch is, without a jump)
  const tx = lm[8].x + (lm[4].x - lm[8].x) * 0.5 * nip, ty = lm[8].y + (lm[4].y - lm[8].y) * 0.5 * nip;
  const palm = [0, 5, 9, 13, 17].reduce((s, k) => [s[0] + lm[k].x / 5, s[1] + lm[k].y / 5], [0, 0]);
  // (how it is tilted, by the line from its wrist to its middle knuckle: leaned to a side as the mirror shows it,
  // and tipped forward, toward the camera. In radians; upright is neither)
  const ux = shape[9].x - shape[0].x, uy = shape[9].y - shape[0].y, uz = (shape[9].z ?? 0) - (shape[0].z ?? 0);
  // (two fingers: the first and the middle held out straight, the other two folded away. One finger is pointing, three an open hand)
  const two = out[0] && out[1] && folded[2] && folded[3] && !pinch;
  return { doing, two, nip, gap, straight, mid: far(shape[4], shape[12]) / size, lean: Math.atan2(-ux, -uy), tip: Math.atan2(-uz, Math.hypot(ux, uy)), span: Math.hypot(lm[0].x - lm[9].x, lm[0].y - lm[9].y), at: [1 - tx, ty], palm: [1 - palm[0], palm[1]] };
}

// ---- the tracker, made ready before it is needed ----
// Its program and its two models are fetched (about 10 MB) and it is run on a picture of a hand (warm.webp: a made
// picture, nobody's hand). The first read of each of its parts takes many times what the rest do, and so does the
// face finder's: begun while the cover is up, all of that is over before play. `cost` has what each took (ms), and
// `saw` whether the hand in the picture was found, which is to say whether both parts were run.
let warmed = null, stampAt = 0;
const stamp = () => (stampAt = Math.max(performance.now(), stampAt + 1));
export function warmHands(base = './hands/', cpu = false) {
  if (warmed) return warmed;
  const mine = warmed = (async () => {
    const t0 = performance.now(), cost = {};
    const { FilesetResolver, HandLandmarker, FaceDetector } = await import('@mediapipe/tasks-vision');
    const files = await FilesetResolver.forVisionTasks(base + 'wasm');
    const make = (delegate) => HandLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: base + 'hand_landmarker.task', delegate }, runningMode: 'VIDEO', numHands: 1, minHandDetectionConfidence: 0.3, minHandPresenceConfidence: 0.3, minTrackingConfidence: 0.3 });
    // (on the card if it can be; `on` says where it ended up)
    let on = cpu ? 'processor' : 'card';
    const tracker = cpu ? await make('CPU') : await make('GPU').catch(() => { on = 'processor'; return make('CPU'); });
    cost.on = on;
    // (and where they are themselves: their face is found now and then, with a model a thirtieth the size of the
    // hand's, and the middle of them is taken to be under it. Without it the game cannot tell their right from the
    // picture's middle: a right hand held out to the right came into view on the left)
    const finder = await FaceDetector.createFromOptions(files, { baseOptions: { modelAssetPath: base + 'blaze_face_short_range.tflite', delegate: cpu ? 'CPU' : 'GPU' }, runningMode: 'VIDEO', minDetectionConfidence: 0.4 }).catch(() => null);
    cost.load = performance.now() - t0;
    let saw = false;
    try {
      const img = new Image(); img.src = base + 'warm.webp'; await img.decode();
      for (const k of ['first', 'second']) { const t = performance.now(); saw = (tracker.detectForVideo(img, stamp()).landmarks?.length ?? 0) > 0; cost[k] = performance.now() - t; }
      if (finder) { const t = performance.now(); finder.detectForVideo(img, stamp()); cost.face = performance.now() - t; }
    } catch (e) { console.warn('hands: not warmed', e); }
    return { tracker, finder, cost, saw };
  })();
  // (a load that failed can be tried again)
  mine.catch(() => { if (warmed === mine) warmed = null; });
  return mine;
}

export async function createHands({ camera, spells, cleave, scene = null, air = null, first = null, limb = null, base = './hands/', fake = false, cpu = false, cam = '', cleaveAt = 8, smiteAt = -1, blastAt = -1, sunAt = -1, redAt = -1, gazeAt = -1, gaze = null, walker = null, ground = null, behind = null, log = false }) {
  // ---- the picture in the corner: what the camera sees, mirrored, with the hand drawn on it ----
  // It is large, for someone watching to see whose hand does what: over a third of the screen's width, in the bottom
  // left, where the wizard's right arm does not come up. `cam` can say `small` (a corner picture, with what the
  // tracker made of the face and the hand's room drawn on it) and `right` (the other side).
  const big = !/small/.test(cam), at = /right/.test(cam) || !big ? 'right' : 'left', VW = big ? 640 : 240, wide = big ? 'var(--hands-w, 36vw)' : '240px', edge = big ? '1.6vw' : '18px';
  let VH = Math.round((VW * 9) / 16);
  const view = document.createElement('canvas'); view.width = VW; view.height = VH; view.id = 'hands-view';
  view.style.cssText = `position:fixed;${at}:${edge};bottom:${edge};width:${wide};aspect-ratio:${VW}/${VH};border-radius:${big ? '1vw' : '10px'};border:${big ? '0.18vw solid rgba(241,217,164,.85)' : '1px solid rgba(241,217,164,.55)'};background:#110c22;z-index:6;opacity:${big ? 1 : 0.92};box-shadow:0 0.4vw 1.6vw rgba(0,0,0,.45)`;
  const word = document.createElement('div'); word.id = 'hands-word';
  word.style.cssText = `position:fixed;${at}:${edge};width:${wide};text-align:center;font:italic ${big ? 'calc(var(--hands-w, 36vw) * 0.047)' : '15px'} Palatino,"Book Antiqua",serif;color:#f1d9a4;text-shadow:0 1px 4px #000,0 0 12px rgba(0,0,0,.6);z-index:6`;
  // (the words sit on top of the picture, whatever shape it has. A wide camera's picture is shown taller than it is, three
  // high to four wide, by leaving off its sides: `part` of its width is shown, about wherever they are in it (`centre`,
  // as the mirror shows it), which is where the hand's room is, so the hand is not what is left off)
  let part = 1, centre = 0.5;
  const fit = (shape) => { const ratio = big ? Math.max(shape, 0.75) : shape; part = shape / ratio; VH = Math.round(VW * ratio); view.height = VH; view.style.aspectRatio = `${VW}/${VH}`; word.style.bottom = big ? `calc(${edge} + var(--hands-w, 36vw) * ${ratio} + 0.9vw)` : `${VH + 24}px`; };
  fit(9 / 16);
  // (the Cleave's own line of what to do is for a mouse or a pad: here the words over the corner picture say it)
  const hush = document.createElement('style'); hush.textContent = '#cut-tip{display:none!important}#spells .spell i{display:none}#spells .spell[data-move]::after{content:attr(data-move);position:absolute;left:50%;top:100%;transform:translateX(-50%);margin-top:calc(var(--s)*0.12);width:calc(var(--s)*1.1);text-align:center;color:#f6ead0;font:calc(var(--s)*0.19)/1.12 Palatino Linotype,Book Antiqua,Palatino,Georgia,serif;letter-spacing:0.06em;text-transform:uppercase;text-shadow:0 0 0.5vh rgba(8,5,20,0.95),0 0.1vh 0.2vh rgba(8,5,20,0.9)}#spells .spell.on[data-move]::after{color:#fff6dc;text-shadow:0 0 0.9vh var(--c),0 0 0.5vh rgba(8,5,20,0.9)}#spells .name{margin-top:calc(var(--s)*0.82)}body.menued #hands-view,body.menued #hands-word,body.titled #hands-view,body.titled #hands-word,body.booked #hands-view,body.booked #hands-word,body.waiting #hands-view,body.waiting #hands-word{visibility:hidden}';
  // (and the line of controls stands beside the picture, not under it)
  if (big && at === 'left') hush.textContent += '#hint{left:auto;right:3vh;transform:none;text-align:right;max-width:calc(100vw - var(--hands-w, 36vw) - 10vh)}';
  document.body.append(view, word); document.head.append(hush);
  const pen = view.getContext('2d');
  const say = (t) => { if (word.textContent !== t) word.textContent = t; };
  say('Asking for the camera');

  let tracker = null, video = null, finder = null, stream = null, gpu = null;
  // (for the game's numbers, said by main.js when the hands are put away: what was cast by hand, how many begun were
  // put away instead, and how long they were on (s, while the game ran: a hidden page's time is not in it))
  const tally = { cleave: 0, smite: 0, explosion: 0, zenith: 0, vermilion: 0, gaze: 0, put_away: 0 };
  let onFor = 0, ranAt = 0;
  // (under each spell on the bar, the move that begins it)
  const MOVES = { [cleaveAt]: 'Point', [smiteAt]: 'Fist up', [blastAt]: 'Fist low', [sunAt]: 'Open hand up', [redAt]: 'Flick', [gazeAt]: 'Two fingers' };
  const moves = (on) => { document.querySelectorAll('#spells .row .spell').forEach((it, slot) => { const m = on ? MOVES[spells.bar?.[slot]] : null; if (m) it.dataset.move = translate(m); else delete it.dataset.move; }); };
  const unlistenLanguage = onLanguageChange(() => moves(true));
  moves(true);
  const gone = () => { unlistenLanguage(); view.remove(); word.remove(); hush.remove(); moves(false); };
  if (!fake) try {
    // (the camera is asked for at once, and the tracker, begun with the page, is waited for with it)
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('no camera here'), { name: 'NotFoundError' });
    // (the camera's whole picture, as wide as it has: asked for a small one, many cameras give the middle of their view,
    // and a hand then has to be held up by the face to be in it. And zoomed all the way out, where it can be)
    const [got, warm] = await Promise.allSettled([navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 60 }, facingMode: 'user', resizeMode: 'none' }, audio: false }), warmHands(base, cpu)]);
    if (got.status === 'fulfilled') stream = got.value; else throw got.reason;
    if (warm.status === 'rejected') throw Object.assign(warm.reason instanceof Error ? warm.reason : new Error(String(warm.reason)), { hands: 'tracker' });
    ({ tracker, finder } = warm.value); gpu = warm.value.cost?.on === 'card';
    try { const track = stream.getVideoTracks()[0], can = track.getCapabilities?.(); if (can?.zoom) await track.applyConstraints({ advanced: [{ zoom: can.zoom.min }] }); } catch { /* as it is, then */ }
    video = document.createElement('video'); video.srcObject = stream; video.muted = true; video.playsInline = true;
    await video.play();
    if (video.videoWidth) fit(video.videoHeight / video.videoWidth);
    // (and one read of the camera's own picture, so that the first is not in play)
    try { tracker.detectForVideo(video, stamp()); } catch { /* its first frame was not there yet */ }
  } catch (e) {
    // (no hands: nothing of them is left on the screen, and why is given: `refused`, `none`, `busy`, `tracker` or `failed`)
    stream?.getTracks().forEach((t) => t.stop()); gone();
    const err = e instanceof Error ? e : new Error(String(e));
    err.hands ??= { NotAllowedError: 'refused', SecurityError: 'refused', NotFoundError: 'none', OverconstrainedError: 'none', NotReadableError: 'busy', AbortError: 'busy' }[err.name] ?? 'failed';
    throw err;
  }
  say('Hold a hand up');

  // ---- the hand, as the game has it ----
  const hand = { seen: false, doing: 'rest', nip: 0, u: 0, v: 0, pu: 0, pv: 0, side: 1, right: true, body: null, lost: 9, cost: 0, runs: 0, found: 0, two: false };
  let joints = null, shape = null, lastRun = 0, lastTime = -1, want = 'rest', wantAt = 0, forced = null, sure = 0, twoWant = false, twoAt = 0;
  // (where the brush and the palm are to be: the camera says, some thirty times a second; they are brought there every frame)
  const goal = { u: 0, v: 0, pu: 0, pv: 0 };
  // (a filter for where the brush is, of the kind made for pointing with a shaky hand: it follows a slow value slowly
  // and a quick one at once. `rest` is how freely it follows at rest, `quick` how much more for each unit of speed)
  const euro = (rest = 1.5, quick = 8) => {
    let x = null, dx = 0, t = 0;
    const part = (cut, dt) => { const r = 2 * Math.PI * cut * dt; return r / (r + 1); };
    return (to, now) => { if (x === null) { x = to; t = now; return x; } const dt = Math.max(1e-3, (now - t) / 1000); t = now; dx += ((to - x) / dt - dx) * part(1, dt); x += (to - x) * part(rest + quick * Math.abs(dx), dt); return x; };
  };
  let fu = euro(), fv = euro(), held = null, back = null, speed = 0, lastTake = 0, rawPalm = null, cockN = 0, cockAt = -1e9, cockReady = false;
  const trail = [], vel = [0, 0];
  // (for tuning this to a real hand: what the camera made of each look, as numbers only, never the picture, sent to a
  // collector on this same computer if one is running there (shots/work/hands/collect.mjs). Nothing leaves the machine)
  // (a recorder of looks, for tuning: only where the game is made, never in a release)
  const rows = null;
  // (the hand works about wherever it was first held up, not about the middle of the camera's picture: low by the desk
  // is as good as up by the face. A hand's width or so each way is the whole view; and if it goes further, the place
  // it works about goes with it, so there is no edge to run out at)
  const REACH = [0.15, 0.26];
  let home = null, body = null, lastFace = -1e9, odd = 0;
  const onView = (x, y) => [THREE.MathUtils.clamp((x - home[0]) / REACH[0], -1, 1), THREE.MathUtils.clamp(-(y - home[1]) / REACH[1], -1, 1)];
  const take = (r) => {
    if (body) {
      // (they are found: the hand is placed from the middle of them, at the height of their chest, and the whole view is
      // as far as an arm goes comfortably each way, measured in widths of their own face so that it holds however far
      // from the camera they sit. Their right is the view's right. If their chest is below the camera's picture, the
      // room is moved up until all of it is in the picture)
      REACH[0] = 2.3 * body.w; REACH[1] = 1.4 * body.h;
      home = [body.x, Math.min(body.y + 1.4 * body.h, 1 - REACH[1])];
      hand.side = r.palm[0] >= body.x ? 1 : -1;
    } else {
      if (!hand.seen || !home) home = [r.palm[0], r.palm[1] - 0.06];
      home[0] = THREE.MathUtils.clamp(home[0], r.palm[0] - REACH[0] * 1.15, r.palm[0] + REACH[0] * 1.15); home[1] = THREE.MathUtils.clamp(home[1], r.palm[1] - REACH[1] * 1.15, r.palm[1] + REACH[1] * 1.15);
    }
    // (a hand has to be seen doing a thing some looks running before it is taken to be doing it: pointing, which stops
    // time, most of all; letting a pinch go, which cuts, more than beginning one)
    // (by the clock, not by looks, which come unevenly: pointing 160 ms; a pinch begun 70; a pinch let go, which cuts,
    // 200: a finger and thumb that the camera loses hold of for a look or two are still pinched)
    const now = performance.now(), was = hand.doing, since = Math.max(1e-3, (now - lastTake) / 1000);
    const [pu, pv] = onView(r.palm[0], r.palm[1]), raw = onView(r.at[0], r.at[1]);
    // (how fast the palm is going in the camera's own picture, in heights of their face a second, and how big the
    // hand is there: a throw is told by these)
    hand.quick = hand.seen && since < 0.3 && rawPalm ? Math.hypot(r.palm[0] - rawPalm[0], r.palm[1] - rawPalm[1]) / (body?.h ?? 0.2) / since : 0;
    // (and how fast it is going down the picture, of that: a throw goes down it, a fist raised goes up)
    hand.fall = hand.quick > 0 ? (r.palm[1] - rawPalm[1]) / (body?.h ?? 0.2) / since : 0; hand.takes = (hand.takes ?? 0) + 1;
    rawPalm = [r.palm[0], r.palm[1]]; hand.span = r.span ?? hand.span ?? 0; hand.raw = r.doing;
    hand.lean = r.lean ?? 0; hand.tip = r.tip ?? 0;
    const two = Boolean(r.two);
    if (two !== twoWant) { twoWant = two; twoAt = now; }
    if (now - twoAt >= (two ? 150 : 120)) hand.two = twoWant;
    // (a flick: the middle finger curled, its tip by the thumb's, and two of the other three fingers not folded
    // away, is one drawn back; seen so twice, and the finger then straight and well off the thumb within a third
    // of a second, it is flicked)
    { const st = r.straight ?? [], loose = [st[0], st[2], st[3]].filter((x) => x > 0.78).length;
      hand.cocked = r.mid != null && r.mid < 0.5 && st[1] < 0.8 && loose >= 2 && r.mid <= (r.gap ?? 9) + 0.05;
      if (hand.cocked) { cockN++; cockAt = now; if (cockN >= 2) cockReady = true; }
      else { cockN = 0; if (cockReady && now - cockAt > 330) cockReady = false; if (cockReady && st[1] > 0.88 && r.mid > 0.9) { cockReady = false; hand.flicks = (hand.flicks ?? 0) + 1; } } }
    // (how fast the hand is going, by its palm, in views a second)
    if (hand.seen && since < 0.3) speed += (Math.hypot(pu - goal.pu, pv - goal.pv) / since - speed) * 0.5; else speed = 0;
    // (a hand that is MOVING and pinched is hard for the camera: the fingers blur, and it says the pinch is open when it is
    // not. That was the stroke stuttering, stopping and being let go. So while the hand is going at any pace, a pinch that
    // only looks somewhat open is still a pinch, and the brush goes on with it. It is let go when it looks open and the
    // hand has slowed, which is how a stroke is ended; or when it is wide open, which cannot be mistaken, at any pace)
    const wide = (r.gap ?? 0) > 0.95, doing = was === 'pinch' && r.doing !== 'pinch' && speed > 0.5 && !wide ? 'pinch' : r.doing;
    if (doing !== want) { want = doing; wantAt = now; }
    if (now - wantAt >= (was === 'pinch' ? (wide ? 110 : 200) : want === 'pinch' ? 70 : want === 'point' ? 160 : 100)) hand.doing = want;
    hand.nip = r.nip; hand.gap = r.gap; hand.straight = r.straight; hand.speed = speed;
    if (rows) rows.push([Math.round(now), 1, r.doing[1], hand.doing[1], +(r.gap ?? 0).toFixed(2), +(r.straight?.[0] ?? 0).toFixed(2), +raw[0].toFixed(3), +raw[1].toFixed(3), +speed.toFixed(2), cleave?.phase?.[0] ?? '-']);
    // (the brush is where the pinch is, between finger and thumb: that is what a hand feels it is drawing with. Moving it
    // by the palm instead was steadier but went less far than the hand did and stopped short. What steadies it is a
    // filter that is heavy on a hand held still and all but absent on one that is moving, so a quick stroke is not behind)
    if (!hand.seen) { fu = euro(); fv = euro(); trail.length = 0; }
    const u = fu(raw[0], now), v = fv(raw[1], now);
    if (was === 'pinch' && hand.doing !== 'pinch') {
      // (the pinch is let go, and known to be only now, a fifth of a second after it began to open: in that time the
      // finger sprang up. The stroke ends where the brush was just before it began to open)
      const end = back ?? { u: goal.u, v: goal.v };
      goal.u = hand.u = end.u; goal.v = hand.v = end.v; hand.ended = [end.u, end.v]; held = back = null; trail.length = 0;
    } else if (hand.doing === 'pinch') {
      if (doing === 'pinch') { held = back = null; vel[0] += ((u - goal.u) / since - vel[0]) * 0.5; vel[1] += ((v - goal.v) / since - vel[1]) * 0.5; goal.u = u; goal.v = v; if (r.doing === 'pinch') trail.push([now, u, v, r.gap ?? 0]); while (trail.length && now - trail[0][0] > 500) trail.shift(); }
      // (it may be letting go, or the camera may have lost hold of it for a look: the brush waits where it is to find out)
      else if (!held) { held = { u: goal.u, v: goal.v }; back = trail.length ? (() => {
        // (where it was when finger and thumb were last close together, the opening being what moves it: no more than a
        // quarter of a second back, and at the least 130 ms)
        let s = null; for (const q of trail) if (q[0] >= now - 250 && q[0] <= now - 60 && q[3] < 0.36) s = q;
        if (!s) { s = trail[0]; for (const q of trail) if (q[0] <= now - 130) s = q; }
        return { u: s[1], v: s[2] };
      })() : held; }
    } else { held = back = null; trail.length = 0; goal.u = u; goal.v = v; }
    goal.pu = pu; goal.pv = pv; lastTake = now;
    if (!hand.seen) { hand.u = goal.u; hand.v = goal.v; hand.pu = pu; hand.pv = pv; }
    hand.seen = true; hand.lost = 0;
  };
  const look = (now) => {
    if (forced) { take(forced); return; }
    if (!tracker || video.readyState < 2 || video.currentTime === lastTime || now - lastRun < 18) return;
    lastRun = now; lastTime = video.currentTime;
    const t = performance.now(), res = tracker.detectForVideo(video, now);
    hand.cost = hand.cost * 0.9 + (performance.now() - t) * 0.1; hand.runs++;
    joints = res.landmarks?.[0] ?? null; shape = res.worldLandmarks?.[0] ?? null;
    // (which hand it is: what the tracker calls it. That was once taken the other way round, on the word of its
    // notes about mirrored pictures, and his right hand was given the wizard's left arm, palm for back. His own hand,
    // as the recorder kept it, says otherwise: by the way its fingers close, 3,573 looks of 3,585 are the hand the
    // tracker says. It is not changed for one stray look: a hand newly seen is what it is called, and after that it
    // takes three looks more one way than the other to change it)
    if (joints) { const says = (res.handedness?.[0]?.[0]?.categoryName ?? 'Right') === 'Right'; sure = hand.seen ? THREE.MathUtils.clamp(sure + (says ? 1 : -1), -3, 3) : says ? 3 : -3; if (Math.abs(sure) === 3) hand.right = sure > 0; }
    // (and where its joints are, tenths of a millimetre, for trying the arm on a hand as a camera really gives it)
    if (rows && shape) rows.push([Math.round(now), 2, hand.right ? 1 : 0, ...shape.flatMap((p) => [Math.round(p.x * 1e4), Math.round(p.y * 1e4), Math.round(p.z * 1e4)])]);
    if (!joints && rows) rows.push([Math.round(now), 0]);
    // Where they are is what the brush is placed from, so it must not move under a stroke. A hand passing before the
    // face hides it, and the face is then found somewhere else or as another size, and the line jumped with it. So
    // they are not looked for while a stroke is being drawn, nor while the hand is before the face; and a face found
    // well away from where they were, or much bigger or smaller, is believed only the third time running.
    const before = body && joints && Math.abs(1 - joints[9].x - body.x) < body.w * 0.9 && Math.abs(joints[9].y - body.y) < body.h * 0.9;
    if (finder && cleave?.phase !== 'draw' && !before && now - lastFace > 350) {
      lastFace = now;
      const f = finder.detectForVideo(video, now).detections?.[0]?.boundingBox;
      if (f) {
        const W = video.videoWidth || 1, H = video.videoHeight || 1, b = { x: 1 - (f.originX + f.width / 2) / W, y: (f.originY + f.height / 2) / H, w: f.width / W, h: f.height / H };
        const far = body && (Math.abs(b.x - body.x) > body.w * 0.5 || Math.abs(b.y - body.y) > body.h * 0.5 || b.w > body.w * 1.4 || b.w < body.w * 0.7);
        odd = far ? odd + 1 : 0;
        if (rows) rows.push([Math.round(now), 3, +b.x.toFixed(3), +b.y.toFixed(3), +b.w.toFixed(3), +b.h.toFixed(3), far ? 1 : 0]);
        if (!far || odd >= 3) body = hand.body = body ? { x: body.x + (b.x - body.x) * 0.35, y: body.y + (b.y - body.y) * 0.35, w: body.w + (b.w - body.w) * 0.35, h: body.h + (b.h - body.h) * 0.35 } : b;
      }
    }
    // (some hold a pinch tight and some loosely: it is let go when finger and thumb are a third of a palm further apart
    // than this hand has been holding them in this stroke, and never less than 0.6 of a palm)
    let keep = 0.6; if (trail.length > 3) { let g = 0; for (const q of trail) g += q[3]; keep = THREE.MathUtils.clamp(g / trail.length + 0.33, 0.6, 0.9); }
    if (joints) { hand.found++; take(read(joints, hand.doing, shape ?? joints, keep)); }
  };
  const draw = () => {
    const k = VW / 240;
    // (across the picture: from a place in the camera's own picture, 0 to 1, to where that is drawn, mirrored)
    { const to = THREE.MathUtils.clamp(body?.x ?? 0.5, part / 2, 1 - part / 2); centre += (to - centre) * 0.08; }
    const X = (x) => ((1 - x - (centre - part / 2)) / part) * VW;
    pen.save(); pen.clearRect(0, 0, VW, VH);
    if (video) { const vw = video.videoWidth || 1; pen.globalAlpha = big ? 1 : 0.55; pen.translate(VW, 0); pen.scale(-1, 1); pen.drawImage(video, (1 - centre - part / 2) * vw, 0, part * vw, video.videoHeight || 1, 0, 0, VW, VH); pen.setTransform(1, 0, 0, 1, 0, 0); pen.globalAlpha = 1; }
    if (joints && hand.seen) {
      const bones = () => { pen.beginPath(); for (const [a, b] of BONES) { pen.moveTo(X(joints[a].x), joints[a].y * VH); pen.lineTo(X(joints[b].x), joints[b].y * VH); } pen.stroke(); };
      pen.lineCap = pen.lineJoin = 'round';
      // (over the camera's own picture at its full brightness the lines have a dark edge, or they are lost on a pale wall)
      if (big) { pen.strokeStyle = 'rgba(17,12,34,.55)'; pen.lineWidth = 3.4 * k; bones(); }
      pen.strokeStyle = hand.doing === 'pinch' ? '#fff' : hand.doing === 'point' ? '#ffe9a8' : big ? 'rgba(241,217,164,.85)' : 'rgba(241,217,164,.6)'; pen.lineWidth = 2 * k; bones();
      // (what the cut is drawn with: the fingertip, or the place between finger and thumb when they are closed, which is ringed)
      const n = hand.doing === 'pinch' ? 0.5 : 0, px = X(joints[8].x + (joints[4].x - joints[8].x) * n), py = (joints[8].y + (joints[4].y - joints[8].y) * n) * VH;
      pen.fillStyle = '#fff'; pen.beginPath(); pen.arc(px, py, 4 * k, 0, 7); pen.fill();
      if (big && hand.doing === 'pinch') { pen.strokeStyle = '#fff'; pen.lineWidth = 1.2 * k; pen.beginPath(); pen.arc(px, py, 9 * k, 0, 7); pen.stroke(); }
    }
    if (body && !big) { pen.strokeStyle = 'rgba(159,230,255,.7)'; pen.lineWidth = 1; pen.strokeRect((body.x - body.w / 2) * VW, (body.y - body.h / 2) * VH, body.w * VW, body.h * VH); }
    // (the room the hand has: the whole view is this much of the camera's picture)
    if (home && hand.seen && !big) { pen.strokeStyle = 'rgba(241,217,164,.5)'; pen.lineWidth = 1; pen.strokeRect((home[0] - REACH[0]) * VW, (home[1] - REACH[1]) * VH, REACH[0] * 2 * VW, REACH[1] * 2 * VH); }
    pen.restore();
  };

  // ---- their own hand, seen through their own eyes: every joint the camera finds, where it is in their hand ----
  // The camera looks at the hand from in front, they see it from behind: a half turn about the way they look, which
  // keeps a right hand a right hand. It is made of balls at the joints and rods between them, in the meadow's light.
  // It is put so that the tip of its finger is exactly where the Cleave's brush is: the cut is drawn with that finger.
  const SKIN = 'vec3(0.8, 0.55, 0.42)';
  const skin = air ? shadowed(air, {
    key: 'hand', vertexPars: 'varying vec3 vWorld; varying vec3 vNw;',
    vertex: '#include <begin_vertex>\n  #ifdef USE_INSTANCING\n  vWorld = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz; vNw = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);\n  #else\n  vWorld = (modelMatrix * vec4(transformed, 1.0)).xyz; vNw = normalize(mat3(modelMatrix) * normal);\n  #endif',
    fragmentPars: 'varying vec3 vWorld; varying vec3 vNw;',
    fragment: `
  vec3 hN = normalize(vNw), hV = normalize(cameraPosition - vWorld);
  float hFace = clamp(dot(hN, hV), 0.0, 1.0), hEdge = pow(1.0 - hFace, 2.4);
  // (the back of a hand held up before the eye is mostly turned from the sun: it is given light from the eye's side too, or it is a dark shape)
  float hSun = clamp(smoothstep(-0.25, 0.75, dot(hN, uSun)) * (0.35 + 0.65 * outgoingLight.g) + 0.62 * hFace, 0.0, 1.0);
  vec3 hCol = mix(${SKIN}, ${SKIN} * vec3(0.55, 0.4, 0.38), hEdge * 0.7);
  gl_FragColor = vec4(air(lit(hCol, hSun, 0.3 + 0.4 * hN.y), vWorld), 1.0);`,
  }) : new THREE.MeshBasicMaterial({ color: 0xd69a76 });
  const RODS = [...BONES, [5, 9], [9, 13], [13, 17], [0, 9], [0, 13], [1, 5], [2, 5]];
  const balls = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), skin, 21), rods = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 12, 1), skin, RODS.length + 1);
  const rig = new THREE.Group(); rig.matrixAutoUpdate = false; rig.visible = false; rig.add(balls, rods);
  for (const m of [balls, rods]) { m.frustumCulled = false; m.castShadow = false; m.receiveShadow = false; }
  scene?.add(rig);
  // (how thick each joint is, metres: the wrist and the heel of the hand most, a fingertip least)
  const FAT = [0.017, 0.014, 0.012, 0.0105, 0.0095, 0.0125, 0.0105, 0.0095, 0.0085, 0.0125, 0.0105, 0.0095, 0.0085, 0.012, 0.01, 0.009, 0.008, 0.0115, 0.0095, 0.0085, 0.0075].map((r) => r * 1.18);
  const at3 = Array.from({ length: 21 }, () => new THREE.Vector3()), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), mid = new THREE.Vector3(), way = new THREE.Vector3();
  let shown = false;
  const AWAY = 0.52, SIZE = 1.25;
  // (the middle of their palm, as the eye has it: where a thing held in the fist is. Kept while the hand is lost)
  const gripC = new THREE.Vector3(0.2, 0.12, -0.5); let gripped = false;
  const pose = () => {
    if (hand.seen) {
      const half = (camera.fov * Math.PI) / 360, wide = Math.atan(Math.tan(half) * camera.aspect);
      if (shape && shown) { gripC.set(0, 0, 0); for (const k of [0, 5, 9, 13, 17]) gripC.addScaledVector(at3[k], 0.2); }
      else gripC.set(Math.tan(hand.pu * wide * 0.86) * AWAY, Math.tan(hand.pv * half * 0.8) * AWAY, -AWAY);
      gripped = true;
    }
    if (!scene) return;
    // (the Gaze is cast from behind him, well up in the air: no hand of theirs is before the eye then)
    if (!shape || !hand.seen || stare.step !== 'idle' || stare.falling) { rig.visible = false; shown = false; limb?.hide(); return; }
    camera.updateMatrixWorld(); rig.matrix.copy(camera.matrixWorld); rig.matrixWorldNeedsUpdate = true;
    // (where the brush is on the view: the fingertip, or between finger and thumb as they close, is put on that line of sight)
    const half = (camera.fov * Math.PI) / 360, wide = Math.atan(Math.tan(half) * camera.aspect), k = 0.5 * hand.nip;
    const ax = shape[8].x + (shape[4].x - shape[8].x) * k, ay = shape[8].y + (shape[4].y - shape[8].y) * k, az = shape[8].z + (shape[4].z - shape[8].z) * k;
    const deep = AWAY - az * SIZE, cx = Math.tan(hand.u * wide * 0.86) * deep + ax * SIZE, cy = Math.tan(hand.v * half * 0.8) * deep + ay * SIZE;
    for (let i = 0; i < 21; i++) { const w = shape[i]; S.set(cx - w.x * SIZE, cy - w.y * SIZE, -AWAY + w.z * SIZE); if (shown) at3[i].lerp(S, 0.6); else at3[i].copy(S); }
    shown = true;
    // (the wizard's own arm, where there is a wizard: reached to where their hand is, its fingers bent as theirs are.
    // The hand of balls and rods is what a copy of the game without him has)
    if (limb?.set(camera, at3, hand.right)) { rig.visible = false; return; }
    rig.visible = true;
    for (let i = 0; i < 21; i++) { S.setScalar(FAT[i]); balls.setMatrixAt(i, M.compose(at3[i], Q.identity(), S)); }
    RODS.forEach(([a, b], n) => { way.subVectors(at3[b], at3[a]); const l = way.length() || 1e-4, r = Math.min(FAT[a], FAT[b]) * (n >= BONES.length ? 1.15 : 0.96); mid.addVectors(at3[a], at3[b]).multiplyScalar(0.5); Q.setFromUnitVectors(UP, way.divideScalar(l)); S.set(r, l, r); rods.setMatrixAt(n, M.compose(mid, Q, S)); });
    // (the forearm: on from the wrist toward where that arm's elbow would be, low and to its own side, and out of the view)
    way.set(hand.side * 0.3, -0.45, -0.22).sub(at3[0]).normalize(); mid.copy(at3[0]).addScaledVector(way, 0.2); Q.setFromUnitVectors(UP, way); S.set(FAT[0] * 1.45, 0.42, FAT[0] * 1.45); rods.setMatrixAt(RODS.length, M.compose(mid, Q, S));
    balls.instanceMatrix.needsUpdate = true; rods.instanceMatrix.needsUpdate = true;
  };

  // ---- Zeus's Spear: a fist raised by the head grows it, and the arm thrown forward throws it ----
  // `up`, `low`: how high the palm is for the fist to be raised, and to be lowered again (of the hand's room: 1 is
  // by the face, 0 the chest). `fast`: heights of their face a second. `grown`: how much bigger than it was held.
  // `turn`, `reach`: how far the aim goes for the fist's lean and its tip (of the fist's own angle), and `side`,
  // `rise`: the most it goes (rad). `level`: how long the fist is watched for how it is held (s). `before`: how
  // long before the throw is told the aim is taken from (ms).
  const SPEAR = { up: 0.5, low: 0.2, fast: 6, sure: 9, grown: 1.25, drop: 0.5, turn: 1.2, reach: 0.6, side: 0.6, rise: 0.3, level: 0.25, before: 180 };
  const spear = { held: false, sun: false, spent: false, up: 0, letAt: -1e9, fastAt: -1e9, falls: 0, take: 0, lean0: 0, tip0: 0, level: 0, yaw: 0, pitch: 0, aiming: false, was: [], base: 0, top: 0, slack: 0, why: '' };
  const aimDir = new THREE.Vector3();
  /** The Spear is aimed so far to the side of where they look, and so far above it (rad). */
  const steer = (yaw, pitch) => { camera.updateMatrixWorld(); spells.aimAt(aimDir.set(Math.tan(yaw), Math.tan(pitch), -1).normalize().transformDirection(camera.matrixWorld)); spear.aiming = true; };
  const throwing = (dt) => {
    const now = performance.now(), g = hand.seen ? hand.doing : 'none', seen = hand.seen && hand.lost < 0.07;
    // (the tilt of the fist: how it is held at first is level, and after that the change from it steers. Not while
    // the hand goes fast: that is the throw, or the camera's guess at a blur)
    if (!spear.sun && seen && (hand.quick ?? 0) < SPEAR.fast * 0.5) {
      if (spear.level < SPEAR.level) { const k = spear.level ? Math.min(1, dt / SPEAR.level * 2) : 1; spear.lean0 += (hand.lean - spear.lean0) * k; spear.tip0 += (hand.tip - spear.tip0) * k; spear.level += dt; }
      else {
        const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x)), cl = THREE.MathUtils.clamp;
        spear.yaw += (cl(wrap(hand.lean - spear.lean0) * SPEAR.turn, -SPEAR.side, SPEAR.side) - spear.yaw) * Math.min(1, dt * 10);
        spear.pitch += (cl((hand.tip - spear.tip0) * SPEAR.reach, -SPEAR.rise, SPEAR.rise) - spear.pitch) * Math.min(1, dt * 5);
      }
    }
    spear.was.push([now, spear.yaw, spear.pitch]); while (spear.was.length > 2 && now - spear.was[1][0] > SPEAR.before) spear.was.shift();
    if (!spear.sun) steer(spear.yaw, spear.pitch);
    if (seen && (hand.quick ?? 0) > SPEAR.fast) spear.fastAt = now;
    // (readings in a row in which it went fast down the picture: counted once a reading)
    if (hand.takes !== spear.take) { spear.take = hand.takes; spear.falls = seen && hand.quick > SPEAR.fast && hand.fall > 0.5 * hand.quick ? spear.falls + 1 : 0; }
    const flung = spear.falls >= 2 || (spear.falls === 1 && hand.quick > SPEAR.sure);
    const fast = now - spear.fastAt < 300, grown = seen && spear.base > 0 && hand.span > spear.base * SPEAR.grown;
    const open = !spear.sun && seen && g === 'open', dropped = seen && hand.pv < spear.top - SPEAR.drop;
    // (how big the hand is while it is held: followed slowly, so that leaning in is not a throw)
    if (seen && !fast && hand.span > 0) spear.base += (hand.span - spear.base) * (spear.base ? Math.min(1, dt * 1.5) : 1);
    if (seen && !fast) spear.top = Math.max(spear.top - dt * 0.5, hand.pv);
    const votes = (fast ? 1 : 0) + (grown ? 1 : 0) + (open ? 1 : 0) + (dropped ? 1 : 0);
    if (flung || (votes >= 2 && (fast || grown))) {
      spear.why = [flung && 'flung', fast && 'fast', grown && 'bigger', open && 'open', dropped && 'dropped', !seen && 'gone'].filter(Boolean).join(' ');
      // (thrown where it was aimed before the arm came through)
      if (!spear.sun) steer(spear.was[0][1], spear.was[0][2]);
      tally[spear.sun ? 'zenith' : 'smite']++;
      spells.release(); spear.held = false; spear.spent = true; fistSpent = true; sunSpent = true; spear.letAt = performance.now(); say('Thrown'); return;
    }
    // (put away: lowered, opened or gone, with no throw in it)
    spear.slack = (!hand.seen || hand.pv < SPEAR.low || (!spear.sun && g === 'open')) && !fast ? spear.slack + dt : 0;
    if (spear.slack > (spear.sun ? 0.6 : 0.4)) { tally.put_away++; spells.broken(0.2); spells.aimAt(null); spear.aiming = false; spear.held = false; spear.spent = true; fistSpent = true; sunSpent = true; spear.why = 'put away'; say('Put away'); return; }
    say(spear.sun ? 'Look where it goes, then throw' : 'Tilt to aim, then throw');
  };

  // ---- the Explosion: a fist held before the chest gathers it, and the hand opened lets it go ----
  // `low`: under this the fist is before the chest (of the hand's room). `still`: it is held, not passing (heights
  // of their face a second). `wait`: for so long, before it begins (s). `least`: under this it is nothing yet.
  const BLAST = { low: 0.3, still: 2.5, wait: 0.3, least: 0.2 };
  const burst = { held: false, down: 0, slack: 0, why: '' };
  spells.byHand = true;
  const gathering = (dt) => {
    const g = hand.seen ? hand.doing : 'none', c = spells.blast?.charge ?? 0;
    // (the hand opened: it goes, as great as it has grown; before it is anything, it comes to nothing)
    if (hand.seen && g === 'open') { tally[c >= BLAST.least ? 'explosion' : 'put_away']++; spells.release(); burst.held = false; burst.why = c >= BLAST.least ? 'let go' : 'nothing'; say(c >= BLAST.least ? 'Let go' : 'Put away'); return; }
    // (raised to the head while it is still nothing: it was the Spear that was meant)
    if (g === 'fist' && hand.pv > SPEAR.up && c < BLAST.least) { spells.broken(0); burst.held = false; burst.why = 'raised'; return; }
    // (the fist undone with no opening in it, or gone: put away)
    burst.slack = g !== 'fist' ? burst.slack + dt : 0;
    if (burst.slack > 0.5) { tally.put_away++; spells.broken(0.2); burst.held = false; fistSpent = true; burst.why = 'put away'; say('Put away'); return; }
    say(c >= 1 ? 'Open your hand' : 'Hold, then open your hand');
  };

  // ---- the Gaze: two fingers held up lift him, the hand moved aims it, a fist bears down ----
  // Two fingers held up a moment (the first and the middle, as one says "I am watching you"): he rises and hangs in
  // the air, seen from behind, the Gaze's mark out on the ground before him. The hand moved, two fingers or open,
  // moves the mark: to a side with it, further off as it is raised and nearer as it is lowered, from where the hand
  // was when it began. Closed to a fist, the eyes open over the mark and bear down for as long as the fist is held.
  // Opened again they shut, and he hangs there still, to aim again. The hand let down, or gone from the picture,
  // and he comes down. No other spell begins with two fingers, so it is told from them by the hand's shape alone.
  // `wait`: two fingers held so long, before it begins (s). `leap`, `rise`: how high over where he stood he hangs
  // (m), and how long he takes to get there (s). `tip`: how far the view is tipped down at the ground as he rises
  // (rad). `side`, `near`, `far`: where the mark can lie before him (m). `reach`: how much of the hand's room,
  // across and up, takes the mark all the way. `back`: the mark stays where it was this long before the hand began
  // to close (ms), the closing being what moves the middle of it. `none`: a hand that is neither held out nor a
  // fist for so long is let down (s).
  const GAZE = { wait: 0.4, leap: 14, rise: 0.7, tip: 0.4, side: 26, near: 14, far: 50, reach: [0.42, 0.31], back: 200, none: 1.2 };
  const stare = { step: 'idle', t: 0, up: 0, from: 0, k: 0, over: 0, view: 0, zero: null, kept: false, tu: 0, tv: 0, u: 0, v: 0, slack: 0, none: 0, pitch: 0, spell: null, falling: false, cast: false, why: '', was: [] };
  const gF = new THREE.Vector3(), gR = new THREE.Vector3(), gTo = new THREE.Vector3();
  const hang = () => { walker.aloft = stare.from + GAZE.leap * (1 - (1 - stare.k) ** 3) + stare.over + 0.07 * Math.sin(performance.now() / 770); };
  const letDown = (why) => {
    if (stare.step === 'crush') spells.release();
    if (!stare.cast) tally.put_away++;
    spells.aimAt(null); walker.aloft = null; walker.pitch = stare.pitch; stare.step = 'idle';
    // (and the spell that was in hand before it is in hand again: the Gaze's mark does not lie about the meadow after)
    if (spells.selected === gazeAt && stare.spell != null && stare.spell !== gazeAt) spells.select(stare.spell); stare.falling = true; stare.why = why; say('Put away');
  };
  const gazing = (dt) => {
    // (held out: two fingers, or the whole hand open; either aims it)
    const now = performance.now(), g = hand.seen ? hand.doing : 'none', fist = g === 'fist', open = hand.seen && !fist && (g === 'open' || hand.two);
    stare.t += dt; stare.none = open || fist ? 0 : stare.none + dt;
    if (stare.step === 'aim') {
      // (where the hand held out is, from where it was when it began; taken up again after a fist, from where the mark is)
      if (open) {
        if (!stare.zero || stare.kept) { stare.zero = [hand.pu - stare.tu * GAZE.reach[0], hand.pv - stare.tv * GAZE.reach[1]]; stare.kept = false; stare.was.length = 0; }
        stare.tu = THREE.MathUtils.clamp((hand.pu - stare.zero[0]) / GAZE.reach[0], -1, 1); stare.tv = THREE.MathUtils.clamp((hand.pv - stare.zero[1]) / GAZE.reach[1], -1, 1);
        stare.was.push([now, stare.tu, stare.tv]); while (stare.was.length > 1 && now - stare.was[0][0] > 400) stare.was.shift();
      } else if (!stare.kept) {
        let w = stare.was[0]; for (const q of stare.was) if (now - q[0] >= GAZE.back) w = q;
        if (w) { stare.tu = w[1]; stare.tv = w[2]; }
        stare.kept = true;
      }
      // (heavy on a hand held still, light on one that is moving)
      { const d = Math.hypot(stare.tu - stare.u, stare.tv - stare.v), k = Math.min(1, dt * (2.2 + 22 * Math.min(1, d * 2.2) ** 1.5)); stare.u += (stare.tu - stare.u) * k; stare.v += (stare.tv - stare.v) * k; }
      // (he rises, and the view tips down at the ground as he does; after that it is turned as they turn it)
      if (stare.k < 1) walker.pitch += (GAZE.tip - walker.pitch) * Math.min(1, dt * 5);
      stare.k = Math.min(1, stare.k + dt / GAZE.rise); stare.over *= Math.exp(-dt * 3); hang();
      if (!hand.seen || stare.none > GAZE.none) { letDown('let down'); return; }
      if (spells.selected !== gazeAt) spells.select(gazeAt);
      // (a place on the ground before him, and the staff pointed at it from where the eye is)
      camera.updateMatrixWorld(); camera.getWorldDirection(gF); gF.y = 0; gF.normalize(); gR.crossVectors(gF, camera.up).normalize();
      const w = walker.feet, side = GAZE.side * stare.u, dist = (GAZE.near + GAZE.far) / 2 + ((GAZE.far - GAZE.near) / 2) * stare.v, x = w.x + gF.x * dist + gR.x * side, z = w.z + gF.z * dist + gR.z * side;
      spells.aimAt(gTo.set(x, ground ? ground(x, z) : w.y, z).sub(camera.position).normalize());
      if (fist && gaze.marking && stare.t > 0.6) { tally.gaze++; stare.cast = true; spells.press(); stare.step = 'crush'; stare.t = 0; stare.slack = 0; say('Open your hand to stop'); }
      else say('Move your hand to aim, then make a fist');
    } else if (stare.step === 'crush') {
      // (for as long as the fist is held, which can only be so long: the game shuts them itself then)
      stare.slack = fist ? 0 : stare.slack + dt;
      if (stare.slack > 0.2 || (stare.t > 0.4 && gaze.phase !== 'open')) { spells.release(); stare.over = walker.feet.y - (stare.from + GAZE.leap); stare.step = 'after'; stare.t = 0; }
    } else {
      // (let go: he hangs where he is. The hand open, and it is aimed again from the air; let down, and he comes down)
      stare.over *= Math.exp(-dt * 3); hang();
      if (open) { stare.step = 'aim'; stare.t = 0; }
      else if (!fist && stare.t > 0.5 && (!hand.seen || stare.none > 0.3)) letDown('let down');
      else say('Open your hand to aim again, or lower it');
    }
  };

  // ---- what the hand does to the game: the Cleave, the Spear and the Explosion ----
  let tap = 0, away = 0, spent = false, cutNext = false, fistSpent = false, sunSpent = false, sunUp = 0, flicked = 0, shownAt = -1e9;
  const drive = (dt) => {
    const g = hand.seen ? hand.doing : 'none', ph = cleave?.phase ?? 'idle';
    // (a flick counts only if nothing else is in hand when it is made)
    const flick = (hand.flicks ?? 0) !== flicked; flicked = hand.flicks ?? 0;
    // (a thrown Spear has left: what is aimed is where they look again)
    if (spear.aiming && !spear.held && performance.now() - spear.letAt > 150) { spells.aimAt(null); spear.aiming = false; }
    // (a tap, as the Cleave's brush is taken out by one: pressed, and let go two frames on)
    if (stare.step !== 'idle') { gazing(dt); return; }
    if (tap > 0) { tap--; if (tap === 0) spells.release(); return; }
    if (spear.held) { throwing(dt); return; }
    if (burst.held) { gathering(dt); return; }
    if (ph !== 'aim' && ph !== 'draw') cutNext = false;
    if (ph === 'aim' || ph === 'draw') {
      cleave.place(hand.u, hand.v);
      // (the line just let go lies there, as the mouse leaves it: a tap cuts it, and the hand gives that tap itself)
      if (ph === 'aim' && cutNext) { cutNext = false; if (cleave.laid > 0) { tally.cleave++; spells.press(); tap = 2; return; } }
      if (ph === 'aim') {
        if (g === 'pinch') { spells.press(); away = 0; say('Drag, and let go to cut'); }
        // (an open hand puts it away at once; a hand at rest, or gone from the picture, after a moment)
        else { away = g === 'open' ? away + dt * 2.5 : g === 'point' ? 0 : away + dt; if (away > 1) { tally.put_away++; cleave.cancel(); away = 0; say('Point to bring out the cut'); } else say('Pinch to draw the cut'); }
      } else if (g !== 'pinch') { spells.release(); spent = true; cutNext = true; }
      return;
    }
    if (ph !== 'idle') return;
    // (Vermilion: a flick, and one light leaves, at where they look)
    if (flick && redAt >= 0) { tally.vermilion++; if (spells.selected !== redAt) spells.select(redAt); spells.press(); tap = 2; say('Flick again'); return; }
    // (the Spear: a fist held up by the head a moment. After a throw, not again until the fist has been let down or opened)
    if (!(g === 'fist' && hand.pv > SPEAR.up)) { spear.spent = false; spear.up = 0; }
    else if (!spear.spent && smiteAt >= 0) {
      spear.up += dt;
      if (spear.up > 0.15) { if (spells.selected !== smiteAt) spells.select(smiteAt); spells.press(); spear.held = true; spear.sun = false; spear.up = 0; spear.falls = 0; spear.level = 0; spear.lean0 = hand.lean ?? 0; spear.tip0 = hand.tip ?? 0; spear.yaw = 0; spear.pitch = 0; spear.was.length = 0; spear.base = hand.span || 0; spear.top = hand.pv; spear.slack = 0; spear.fastAt = -1e9; spear.why = ''; say('Throw it'); }
      return;
    }
    // (Zenith: an open hand held still up by the head a moment. After a throw, not again until it has been let down
    // or closed; and not in the moment after a Spear has left the hand, which ends open and high)
    if (!(g === 'open' && hand.pv > SPEAR.up)) { sunSpent = false; sunUp = 0; }
    else if (!sunSpent && sunAt >= 0 && (hand.quick ?? 0) < BLAST.still && performance.now() - spear.letAt > 1000 && !spells.zenith?.busy) {
      sunUp += dt;
      if (sunUp > 0.4) { if (spells.selected !== sunAt) spells.select(sunAt); spells.press(); spear.held = true; spear.sun = true; sunUp = 0; spear.falls = 0; spear.was.length = 0; spear.base = hand.span || 0; spear.top = hand.pv; spear.slack = 0; spear.fastAt = -1e9; spear.why = ''; say('Look where it goes, then throw'); }
      return;
    }
    // (the Gaze: two fingers held up a moment, with nothing else in hand)
    if (hand.seen && hand.two && g !== 'point' && g !== 'pinch' && gazeAt >= 0 && gaze && walker && !gaze.busy) {
      stare.up += dt;
      if (stare.up > GAZE.wait) { Object.assign(stare, { step: 'aim', t: 0, up: 0, from: walker.feet.y, k: 0, over: 0, zero: null, kept: false, tu: 0, tv: 0, u: 0, v: 0, slack: 0, none: 0, pitch: walker.pitch, spell: spells.selected, falling: false, cast: false, why: '' }); if (spells.selected !== gazeAt) spells.select(gazeAt); stare.was.length = 0; say('Move your hand to aim, then make a fist'); }
      return;
    } else stare.up = 0;
    // (the Explosion: a fist held still before the chest a moment. After any fist's spell, not until the fist has been undone)
    if (g !== 'fist') fistSpent = false;
    if (g === 'fist' && hand.pv < BLAST.low && !fistSpent && blastAt >= 0 && (hand.quick ?? 0) < BLAST.still) {
      burst.down += dt;
      if (burst.down > BLAST.wait && !spells.blast?.busy) { if (spells.selected !== blastAt) spells.select(blastAt); spells.press(); burst.held = true; burst.down = 0; burst.slack = 0; burst.why = ''; say('Hold, then open your hand'); }
      return;
    } else burst.down = 0;
    // (after a cut the brush does not come out again until the hand has stopped pointing: or time would stop again at once)
    if (g !== 'point' && g !== 'pinch') spent = false;
    if (g === 'point' && !spent && !hand.cocked) { if (spells.selected !== cleaveAt) spells.select(cleaveAt); spells.press(); tap = 2; away = 0; }
    else say(g === 'none' ? 'Hold a hand up' : hand.cocked && redAt >= 0 ? 'Flick' : redAt >= 0 ? (gazeAt >= 0 ? 'Point, two fingers, fist, open hand or flick' : 'Point, fist, open hand or flick') : sunAt >= 0 ? 'Point: cut. Fist up: spear. Fist low: explosion. Open hand up: sun' : blastAt >= 0 ? 'Point: cut. Fist up: spear. Fist low: explosion' : smiteAt >= 0 ? 'Point to cut. Raise a fist for the spear' : 'Point to bring out the cut');
  };

  return {
    hand, limb, spear, burst, stare, tally,
    /** Whether the tracker runs on the graphics card (null with no camera, as ?hands=fake has it). */
    gpu,
    /** How long the hands have been on (s). */
    get seconds() { return onFor; },
    /** Whether the hand has a spell begun, or had one two seconds ago: the bar names it for so long, and none otherwise. */
    get showing() { return performance.now() - shownAt < 2000; },
    /** Where the fist that holds the Spear is, in the meadow (into `out`); null when no spear is held by a hand. */
    grip(out) { if (!gripped || !(spear.held || performance.now() - spear.letAt < 900)) return null; camera.updateMatrixWorld(); return out.copy(gripC).applyMatrix4(camera.matrixWorld); },
    /** For trying it with no camera: the hand is said to be doing this, here (in the camera's picture, 0 to 1, as the player sees it); null gives it back. */
    force(doing, x = 0.5, y = 0.5, gap = undefined, tipY = y, span = 0.1, lean = 0, tip = 0, more = null) { forced = doing ? { doing, nip: doing === 'pinch' ? 1 : 0, gap, span, lean, tip, at: [x, tipY], palm: [x, y], ...(more ?? {}) } : null; if (!doing) { hand.seen = false; hand.doing = 'rest'; hand.two = twoWant = false; } },
    /** For trying the arm with no camera: the 21 joints of a hand, as the tracker gives them (metres, about the hand's middle), and which hand it is. */
    wear(j, right = true) { shape = j; hand.right = right; },
    update(dt) {
      { const now = performance.now(); if (ranAt) onFor += Math.min(0.25, (now - ranAt) / 1000); ranAt = now; }
      look(performance.now());
      hand.lost += dt;
      // (a hand gone from the picture is gone after a moment; in the middle of a stroke, when a quick hand is a blur the
      // camera cannot read, it is waited for a second, the brush where it was, before the stroke is taken to be over)
      if (hand.lost > (cleave?.phase === 'draw' ? 1.0 : 0.45) && !forced) { hand.seen = false; hand.doing = 'rest'; hand.two = twoWant = false; joints = null; shape = null; }
      // (the brush is brought to where the hand is every frame, not only when the camera has looked: at the camera's
      // thirty a second it went in steps. Quicker the further it has to go: a still hand is steady, a quick one not left behind)
      // (the camera missed a look or two, as it does of a quick hand: the brush goes on as it was going for a fifth of a
      // second, and does not stop dead)
      { const gone = performance.now() - lastTake; if (hand.seen && !forced && !held && cleave?.phase === 'draw' && gone > 60 && gone < 220) { goal.u = THREE.MathUtils.clamp(goal.u + vel[0] * dt, -1, 1); goal.v = THREE.MathUtils.clamp(goal.v + vel[1] * dt, -1, 1); } }
      if (hand.seen) for (const k of ['u', 'v', 'pu', 'pv']) { const d = goal[k] - hand[k]; hand[k] += d * (1 - Math.exp(-dt * 32 * (1 + 6 * Math.abs(d)))); }
      // (this is played through their own eyes only, with their own hand where the staff was)
      // (but for the Gaze, which is cast from behind him, up in the air, and until he has come down from it)
      if (stare.falling && (walker?.grounded ?? true)) stare.falling = false;
      if (stare.step !== 'idle' || stare.falling) behind?.(); else first?.();
      drive(dt);
      // (while it is aimed, the Gaze's own view: the eye drawn back behind him and a little up)
      { const want = stare.step === 'aim' || stare.step === 'after' ? 1 : 0; stare.view += (want - stare.view) * Math.min(1, dt * (want > stare.view ? 3.2 : 1.6)); if (gaze && stare.view > 0.01) gaze.view.k = Math.max(gaze.view.k, stare.view); }
      if (spear.held || burst.held || tap > 0 || stare.step !== 'idle' || (cleave?.phase ?? 'idle') !== 'idle') shownAt = performance.now();
      draw();
    },
    /** Their hand put where it is for this frame's eye: called when the eye has been placed, just before the picture is made. */
    late() { pose(); },
    /** Put away: the camera let go, and nothing of it left on the page or in the meadow. */
    stop() { spells.byHand = false; if (stare.step !== 'idle') { letDown('stopped'); stare.falling = false; } if (burst.held) { spells.broken(0); burst.held = false; } if (spear.aiming) { spells.aimAt(null); spear.aiming = false; } if (spear.held) { spells.broken(0); spear.held = false; } if (cleave?.phase === 'aim' || cleave?.phase === 'draw') cleave.cancel(); stream?.getTracks().forEach((t) => t.stop()); if (video) video.srcObject = null; try { tracker?.close(); finder?.close(); } catch { /* gone already */ } gone(); rig.removeFromParent(); limb?.hide(); },
  };
}
