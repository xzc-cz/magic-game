// The title's music: one piece, played round and round while the title is up, faded out as a game is gone into and
// in again on coming back. It is a plain <audio>, not the game's own sound: a piece is minutes long, and is better
// played as it arrives than held whole in memory. A page may make no sound until a key or a click: until then it
// waits (`wake`).
// The pieces are by Kevin MacLeod (incompetech.com), CC BY 4.0, from Patch's library; see CREDITS.md.
//   level   how loud each is played, so that they are about as loud as one another
export const PIECES = [
  { id: 'achaidh', name: 'Achaidh Cheide', file: 'achaidh-cheide.ogg', level: 0.5 },
  { id: 'valley', name: 'Enchanted Valley', file: 'enchanted-valley.ogg', level: 0.58 },
  { id: 'evening', name: 'Evening Fall', file: 'evening-fall.ogg', level: 0.75 },
];

export function createMusic({ base = 'music/' } = {}) {
  const a = new Audio();
  a.loop = true; a.preload = 'none'; a.volume = 0;
  let piece = PIECES[0], want = false, off = false, quiet = false, hidden = false, waiting = false, unlocked = false, master = 1, last = performance.now();
  const should = () => want && !off && !quiet && !hidden;
  const begin = () => { if (!unlocked) return; if (!a.getAttribute('src')) load(); waiting = false; a.play().catch(() => { waiting = true; }); };
  // (in and out over a second or two, never cut; stopped once it is silent)
  setInterval(() => {
    const now = performance.now(), dt = Math.min(0.2, (now - last) / 1000); last = now;
    const to = unlocked && should() ? piece.level * master : 0, v = a.volume;
    if (to > v) { if (a.paused && !waiting) begin(); a.volume = Math.min(to, v + dt / 1.6 * piece.level); }
    else if (to < v) a.volume = Math.max(to, v - dt / 1.1 * piece.level);
    else if (to === 0 && !a.paused) a.pause();
  }, 40);
  const load = () => { a.src = base + piece.file; a.currentTime = 0; };
  return {
    pieces: PIECES,
    get piece() { return piece.id; },
    /** Which piece: it begins again from its beginning. */
    set piece(id) { const p = PIECES.find((x) => x.id === id) ?? PIECES[0]; if (p === piece) return; piece = p; a.pause(); a.volume = 0; if (a.getAttribute('src')) load(); },
    /** Whether it should be playing (the title is up). */
    get on() { return want; }, set on(v) { want = Boolean(v); },
    /** Turned off in the settings; and silenced with all other sound. */
    set off(v) { off = Boolean(v); }, set quiet(v) { quiet = Boolean(v); },
    set hidden(v) { hidden = Boolean(v); },
    /** How loud, of how loud it was made (0 to 1): the player's own setting. Heard at once, not faded to. */
    set master(v) { const k = Math.min(1, Math.max(0, Number(v) || 0)); if (master > 0 && a.volume > 0) a.volume = Math.min(1, a.volume * k / master); master = k; },
    /** A key or a click has been made: a page may now make sound. */
    wake() { unlocked = true; if (should() && a.paused) begin(); },
    get playing() { return !a.paused; },
    /** For the checks: what is playing, how far in, and how loud. */
    get state() { return { file: a.src.split('/').pop(), at: a.currentTime, volume: a.volume, paused: a.paused }; },
  };
}

/**
 * Gather's music (gather.js): a choir and an organ, begun where the piece begins to climb, so that it is at its
 * height about when the ball is at its biggest. It plays while the spell is held and is cut off the instant it is
 * let go: the stillness before the ball falls is silence. ("Agnus Dei X" by Kevin MacLeod, CC BY 4.0: CREDITS.md.)
 * `ctx`: the game's sound card, if it has one (asked for when the piece is first played). Through it the piece is
 * played `boost` times as loud as it was recorded, which a page's own player cannot do, under a ceiling that keeps
 * its loudest moments from breaking up. Without it, it is played as loud as the player goes.
 */
export function createHymn({ base = 'music/', file = 'agnus-dei-x.ogg', from = 40, level = 1, boost = 2.6, ctx = null } = {}) {
  const a = new Audio();
  a.preload = 'none'; a.src = base + file; a.volume = 0; a.loop = true;
  let off = false, was = 'idle', v = 0, got = false, gain = null, tried = false, master = 1;
  const wire = () => {
    if (tried) return;
    tried = true;
    try {
      const c = ctx?.();
      if (!c || !c.createMediaElementSource) return;
      const src = c.createMediaElementSource(a), g = c.createGain(), lid = c.createDynamicsCompressor();
      g.gain.value = 0;
      Object.assign(lid.threshold, { value: -5 }); Object.assign(lid.knee, { value: 5 }); Object.assign(lid.ratio, { value: 14 }); Object.assign(lid.attack, { value: 0.004 }); Object.assign(lid.release, { value: 0.25 });
      src.connect(g); g.connect(lid); lid.connect(c.destination);
      gain = g; a.volume = 1;
    } catch { gain = null; }
  };
  return {
    /** Turned off with the rest of the music, in the settings. */
    set off(x) { off = Boolean(x); },
    /** How loud, of how loud it was made (0 to 1): the player's own setting. */
    set master(x) { master = Math.min(1, Math.max(0, Number(x) || 0)); },
    /** The spell has been taken up: the piece is fetched, so that it is there when it is cast. */
    ready() { if (!got) { got = true; a.preload = 'auto'; a.load(); } },
    /** Each frame: what Gather is doing, and whether all sound is silenced. */
    drive(g, quiet, dt) {
      const ph = g.phase;
      if (ph === 'rise' && was !== 'rise') { got = true; wire(); try { a.currentTime = from; } catch { /* from its beginning, then */ } a.play().catch(() => {}); }
      was = ph;
      // (it does not stop when the spell is let go: it is sung through the stillness and the fall, and over what the ball has done it dies away)
      const to = off || quiet ? 0 : ph === 'rise' ? 0.6 * level : ph === 'gather' ? level * (0.8 + 0.2 * g.heat) : ph === 'hush' || ph === 'fall' ? level : ph === 'after' ? level * 1.5 * Math.min(1, Math.max(0, (10 - g.landed) / 5)) : 0;
      // (in over a second or so; out in a tenth of one, if it is called off)
      v += (to - v) * Math.min(1, dt * (ph === 'after' ? 9 : to > v ? 1.3 : 12));
      if (gain) gain.gain.value = Math.max(0, v) * boost * (g.loud ?? 1) * master; else a.volume = Math.max(0, Math.min(1, v * master));
      if (v < 0.004 && to === 0 && !a.paused) a.pause();
    },
    /** For the checks: what is playing, how far in, and how loud. */
    get state() { return { file: a.src.split('/').pop(), at: a.currentTime, volume: gain ? gain.gain.value : a.volume, wired: Boolean(gain), paused: a.paused }; },
  };
}

/**
 * Zenith's music (zenith.js): the closing passage of "Fate and Fortune" by Scott Buckley (CC BY 4.0: CREDITS.md), cut
 * so that it gathers while the sun grows over the staff and its theme comes in as whoever cast it leaves the ground
 * (3.2 s after it is begun: tools are not needed to cut it again, but `from` and that 3.2 s must agree). It plays
 * through the swelling, the throw and the landing, and over what the landing does it dies away. Let go before
 * anything has come of it, it is cut off.
 * `ctx`: the game's sound card, as for Gather's choir: through it the piece is held under a ceiling, and is played
 * `boost` times as loud as it was cut.
 */
export function createAnthem({ base = 'music/', file = 'fate-and-fortune.ogg', from = 0.5, boost = 1.25, ctx = null } = {}) {
  const piece = { file, name: 'Fate and Fortune', boost };
  const a = new Audio();
  a.preload = 'none'; a.src = base + piece.file; a.volume = 0;
  let off = false, was = 'idle', v = 0, got = false, gain = null, tried = false, master = 1;
  const wire = () => {
    if (tried) return;
    tried = true;
    try {
      const c = ctx?.();
      if (!c || !c.createMediaElementSource) return;
      const src = c.createMediaElementSource(a), g = c.createGain(), lid = c.createDynamicsCompressor();
      g.gain.value = 0;
      Object.assign(lid.threshold, { value: -4 }); Object.assign(lid.knee, { value: 4 }); Object.assign(lid.ratio, { value: 12 }); Object.assign(lid.attack, { value: 0.004 }); Object.assign(lid.release, { value: 0.25 });
      src.connect(g); g.connect(lid); lid.connect(c.destination);
      gain = g; a.volume = 1;
    } catch { gain = null; }
  };
  return {
    get piece() { return piece.name; },
    /** Turned off with the rest of the music, in the settings. */
    set off(x) { off = Boolean(x); },
    /** How loud, of how loud it was made (0 to 1): the player's own setting. */
    set master(x) { master = Math.min(1, Math.max(0, Number(x) || 0)); },
    /** The spell has been taken up: the piece is fetched, so that it is there when it is cast. */
    ready() { if (!got) { got = true; a.preload = 'auto'; a.load(); } },
    /** Each frame: what Zenith is doing, and whether all sound is silenced. */
    drive(z, quiet, dt) {
      const ph = z.phase;
      if (ph === 'form' && was !== 'form') { got = true; wire(); try { a.currentTime = from; } catch { /* from its beginning, then */ } a.play().catch(() => {}); }
      was = ph;
      // (quiet while it gathers; full from the leap to the landing and through its shock; then it dies away over some seconds)
      const to = off || quiet ? 0 : ph === 'form' ? 0.62 : ph === 'rise' || ph === 'aloft' || ph === 'flight' ? 1 : ph === 'after' ? (z.landed < 0.45 ? 0.55 : 1.1) * Math.min(1, Math.max(0, (10.5 - z.landed) / 5.5)) : 0;
      // (it steps back under the blow of the landing for the instant of it, at once, and comes back as the frames let go)
      v += (to - v) * Math.min(1, dt * (ph === 'after' && z.landed < 0.45 ? 30 : to > v ? 3 : ph === 'idle' ? 9 : 1.6));
      if (gain) gain.gain.value = Math.max(0, v) * piece.boost * master; else a.volume = Math.max(0, Math.min(1, v * master));
      if (v < 0.004 && to === 0 && !a.paused) a.pause();
    },
    /** For the checks: what is playing, how far in, and how loud. */
    get state() { return { file: a.src.split('/').pop(), at: a.currentTime, volume: gain ? gain.gain.value : a.volume, wired: Boolean(gain), paused: a.paused }; },
  };
}

/**
 * Nadir's music (nadir.js): a cue of its own, made with a music model. It is begun as it is gathered, at such a place
 * in it that its blow falls as they leave the ground (`drop`: where in the piece that blow is, s; `form`: how long it
 * is gathered, s): low while it is gathered, full from the leap to the end of the fall, and cut dead in the stillness
 * before they land. As the frames of the landing let go, its last chord (`end`: where in the piece that is, s), left
 * to ring.
 */
export function createDescent({ base = 'music/', file = 'nadir.ogg', drop = 3.55, form = 3.0, end = 20.42, boost = 1.25, ctx = null } = {}) {
  const a = new Audio();
  a.preload = 'none'; a.src = base + file; a.volume = 0;
  // (part: 0, none of it; 1, its body; 2, held at its last chord; 3, that chord)
  let off = false, was = 'idle', v = 0, got = false, gain = null, tried = false, master = 1, part = 0, rung = 0;
  const wire = () => {
    if (tried) return;
    tried = true;
    try {
      const c = ctx?.();
      if (!c || !c.createMediaElementSource) return;
      const src = c.createMediaElementSource(a), g = c.createGain(), lid = c.createDynamicsCompressor();
      g.gain.value = 0;
      Object.assign(lid.threshold, { value: -4 }); Object.assign(lid.knee, { value: 4 }); Object.assign(lid.ratio, { value: 12 }); Object.assign(lid.attack, { value: 0.004 }); Object.assign(lid.release, { value: 0.25 });
      src.connect(g); g.connect(lid); lid.connect(c.destination);
      gain = g; a.volume = 1;
    } catch { gain = null; }
  };
  const seek = (s) => { try { a.currentTime = s; } catch { /* where it is, then */ } };
  const put = () => { if (gain) gain.gain.value = Math.max(0, v) * boost * master; else a.volume = Math.max(0, Math.min(1, v * master)); };
  return {
    get piece() { return 'Nadir'; },
    /** Turned off with the rest of the music, in the settings. */
    set off(x) { off = Boolean(x); },
    /** How loud, of how loud it was made (0 to 1): the player's own setting. */
    set master(x) { master = Math.min(1, Math.max(0, Number(x) || 0)); },
    /** The spell has been taken up: the piece is fetched, so that it is there when it is cast. */
    ready() { if (!got) { got = true; a.preload = 'auto'; a.load(); } },
    /** Each frame: what Nadir is doing, whether all sound is silenced, and how long the frame was by the clock on the wall. */
    drive(n, quiet, dt) {
      const ph = n.phase;
      if (ph === 'form' && was !== 'form') { got = true; wire(); seek(Math.max(0, drop - form)); a.play().catch(() => {}); part = 1; }
      // (let go early: the piece is brought to its blow as they leave the ground)
      if (ph === 'rise' && was === 'form' && part === 1 && Math.abs(a.currentTime - drop) > 0.3) seek(drop - 0.04);
      // (the stillness before they land: cut dead, and held at its last chord)
      if (part === 1 && (n.still || ph === 'after')) { part = 2; v = 0; put(); a.pause(); seek(end); }
      // (the frames of the landing let go: that chord)
      if (part === 2 && n.since >= 0) { part = 3; rung = performance.now(); if (!(off || quiet)) a.play().catch(() => {}); }
      if (part === 2 && ph === 'idle') part = 0;
      was = ph;
      const since = part === 3 ? (performance.now() - rung) / 1000 : 0, strong = 0.6 + 0.4 * Math.min(1, (n.might ?? 10.5) / 10.5);
      if (part === 3 && since > 12) { part = 0; a.pause(); }
      const to = off || quiet ? 0 : part === 1 ? (ph === 'form' ? 0.62 : ph === 'rise' || ph === 'aloft' || ph === 'dive' ? 1 : 0) : part === 3 ? strong * Math.min(1, Math.max(0, (12 - since) / 4)) : 0;
      v += (to - v) * Math.min(1, dt * (part === 3 ? 40 : to > v ? 3 : ph === 'idle' ? 9 : 1.6));
      put();
      if (part === 1 && v < 0.004 && to === 0 && !a.paused) { a.pause(); part = 0; }
    },
    /** For the checks: what is playing, how far in, and how loud. */
    get state() { return { file: a.src.split('/').pop(), at: a.currentTime, volume: gain ? gain.gain.value : a.volume, wired: Boolean(gain), paused: a.paused, part }; },
  };
}

/**
 * The Gaze's music (gaze.js) is not a piece played through: it is its beats. A piece was made for it with a music
 * model (ElevenLabs Music v2.5, through fal: LICENCE-NOTES.md) that turned out to be four great blasts of a growling
 * synthesizer, each with a long tail, and nothing between them; and those blasts are what the Gaze's beats should
 * sound like. So the four were cut apart (public/music/gaze-brr-0..3.ogg), and one is struck each time the Gaze
 * beats: as the eyes open, at each step of the weight coming on, and every second after. Each is a little lower than
 * the last; and when one is struck, what is still ringing of the one before steps back under it.
 * `ctx`: the game's sound card (the blasts are played through it, under a ceiling, at times on its own clock).
 */
export function createGazeBeats({ base = 'music/', files = [0, 1, 2, 3].map((i) => `gaze-brr-${i}.ogg`), boost = 1.45, ctx = null, into = null } = {}) {
  let off = false, master = 1, got = false, out = null, was = false;
  const bufs = [], ringing = [];
  let done = null;
  const whenReady = new Promise((r) => { done = r; });
  const wire = () => {
    if (out) return out;
    const c = ctx?.();
    if (!c) return null;
    // (`into`: the game's own way in for them, where it has one: pressed with everything else. Else under a ceiling of their own.)
    const way = into?.();
    out = c.createGain();
    if (way) out.connect(way);
    else { const lid = c.createDynamicsCompressor(); Object.assign(lid.threshold, { value: -4 }); Object.assign(lid.knee, { value: 4 }); Object.assign(lid.ratio, { value: 12 }); Object.assign(lid.attack, { value: 0.004 }); Object.assign(lid.release, { value: 0.25 }); out.connect(lid); lid.connect(c.destination); }
    return out;
  };
  const fetchAll = () => {
    if (got) return;
    const c = ctx?.();
    if (!c) return;
    got = true;
    Promise.all(files.map((f, i) => fetch(base + f).then((r) => r.arrayBuffer()).then((b) => c.decodeAudioData(b)).then((b) => { bufs[i] = b; }).catch(() => {}))).then(() => done(bufs.filter(Boolean).length));
  };
  return {
    get piece() { return 'The Gaze'; },
    set off(x) { off = Boolean(x); },
    set master(x) { master = Math.min(1, Math.max(0, Number(x) || 0)); },
    /** The spell has been taken up: the blasts are fetched, so that they are there when it is cast. */
    ready() { fetchAll(); },
    /** Whether they are there to be struck; and a promise of it. */
    get loaded() { return bufs.filter(Boolean).length > 0; }, whenReady,
    /** A beat of the Gaze: its `n`th (0 as the eyes open). `quiet`: all sound is silenced. Says whether a blast was struck. */
    hit(n = 0, quiet = false) {
      fetchAll();
      const c = ctx?.(), to = wire(), list = bufs.filter(Boolean);
      if (off || quiet || !c || !to || !list.length) return false;
      const at = c.currentTime + 0.02, src = c.createBufferSource(), g = c.createGain();
      src.buffer = list[n % list.length]; src.playbackRate.value = 1 - 0.025 * Math.min(n, 6);
      g.gain.value = boost * master * (n === 0 ? 0.85 : 1);
      src.connect(g); g.connect(to); src.start(at);
      // (what was ringing steps back under it)
      for (const r of ringing) { r.gain.cancelScheduledValues(at); r.gain.setTargetAtTime(r.gain.value * 0.3, at, 0.08); }
      ringing.length = 0; ringing.push(g);
      return true;
    },
    /** Each frame: when the eyes have shut, what is ringing dies away. */
    drive(g, quiet, dt) {
      const open = g.phase === 'open', c = ctx?.();
      if (was && !open && c) { for (const r of ringing) r.gain.setTargetAtTime(0, c.currentTime + 0.4, 0.7); ringing.length = 0; }
      was = open;
    },
    get state() { return { files: files.length, loaded: bufs.filter(Boolean).length, ringing: ringing.length }; },
  };
}

/**
 * Doom's music (doom.js): a cue of its own. It is begun with the word, at such a place in it that its blow falls as
 * the hole opens (`hit`: where in the piece that blow is, s; `opens`: how long after the word the hole opens, s): low
 * under what is said, full while it pulls, and cut dead as they go into it.
 */
export function createDirge({ base = 'music/', file = 'doom.ogg', hit = 5, opens = 5, boost = 1.2, ctx = null } = {}) {
  const a = new Audio();
  a.preload = 'none'; a.src = base + file; a.volume = 0;
  let off = false, was = 'idle', v = 0, got = false, gain = null, tried = false, master = 1, wait = -1;
  const wire = () => {
    if (tried) return;
    tried = true;
    try {
      const c = ctx?.();
      if (!c || !c.createMediaElementSource) return;
      const src = c.createMediaElementSource(a), g = c.createGain(), lid = c.createDynamicsCompressor();
      g.gain.value = 0;
      Object.assign(lid.threshold, { value: -4 }); Object.assign(lid.knee, { value: 4 }); Object.assign(lid.ratio, { value: 12 }); Object.assign(lid.attack, { value: 0.004 }); Object.assign(lid.release, { value: 0.25 });
      src.connect(g); g.connect(lid); lid.connect(c.destination);
      gain = g; a.volume = 1;
    } catch { gain = null; }
  };
  return {
    set off(x) { off = Boolean(x); },
    set master(x) { master = Math.min(1, Math.max(0, Number(x) || 0)); },
    /** The spell has been taken up: the piece is fetched, so that it is there when it is cast. */
    ready() { if (!got) { got = true; a.preload = 'auto'; a.load(); } },
    /** Each frame: what Doom is doing, and whether all sound is silenced. */
    drive(d, quiet, dt) {
      const ph = d.phase;
      // (the piece's blow is sooner in it than the hole is after the word: then it is begun that much late)
      if (ph === 'say' && was !== 'say' && opens > hit) { got = true; wire(); a.pause(); try { a.currentTime = 0; } catch { /* as it is */ } wait = opens - hit; }
      else if (wait >= 0 && ph !== 'idle') { wait -= dt; if (wait <= 0) { wait = -1; a.play().catch(() => {}); } }
      if (ph === 'idle' || ph === 'in') wait = -1;
      if (ph === 'say' && was !== 'say' && opens <= hit) {
        got = true; wire();
        // (begun part of the way in; and if the piece is not here yet, it is put where it should by then be as soon as it is)
        const t0 = performance.now(), seek = () => { try { a.currentTime = Math.max(0, hit - opens) + (performance.now() - t0) / 1000; } catch { /* from its beginning, then */ } };
        if (a.readyState >= 1) seek(); else a.addEventListener('loadedmetadata', seek, { once: true });
        a.play().catch(() => {});
      }
      was = ph;
      const to = off || quiet ? 0 : ph === 'say' ? 0.7 : ph === 'ask' ? 0.8 : ph === 'pull' ? 1.15 : 0;
      v += (to - v) * Math.min(1, dt * (to > v ? 6 : ph === 'in' ? 22 : 9));
      if (gain) gain.gain.value = Math.max(0, v) * boost * master; else a.volume = Math.max(0, Math.min(1, v * master));
      if (v < 0.004 && to === 0 && !a.paused) a.pause();
    },
    get state() { return { file: a.src.split('/').pop(), at: a.currentTime, volume: gain ? gain.gain.value : a.volume, wired: Boolean(gain), paused: a.paused }; },
  };
}

/**
 * The Shrine's music (domain.js): one piece, begun at the instant the dome is called and played while it stands,
 * faded as it falls. (Made with a music model: its first beat is its blow. It is always played from its beginning.)
 */
export function createChant({ base = 'music/', file = 'shrine.ogg', boost = 1.3, ctx = null } = {}) {
  const a = new Audio();
  a.preload = 'none'; a.src = base + file; a.volume = 0;
  let off = false, was = 'idle', v = 0, got = false, gain = null, tried = false, master = 1;
  const wire = () => {
    if (tried) return;
    tried = true;
    try {
      const c = ctx?.();
      if (!c || !c.createMediaElementSource) return;
      const src = c.createMediaElementSource(a), g = c.createGain(), lid = c.createDynamicsCompressor();
      g.gain.value = 0;
      Object.assign(lid.threshold, { value: -4 }); Object.assign(lid.knee, { value: 4 }); Object.assign(lid.ratio, { value: 12 }); Object.assign(lid.attack, { value: 0.004 }); Object.assign(lid.release, { value: 0.25 });
      src.connect(g); g.connect(lid); lid.connect(c.destination);
      gain = g; a.volume = 1;
    } catch { gain = null; }
  };
  const fetched = () => { if (!got) { got = true; a.preload = 'auto'; a.load(); } };
  return {
    set off(x) { off = Boolean(x); },
    set master(x) { master = Math.min(1, Math.max(0, Number(x) || 0)); },
    /** The spell has been taken up: the piece is fetched, so that it is there when it is cast. */
    ready: fetched,
    /** Each frame: what the Shrine is doing, and whether all sound is silenced. */
    drive(d, quiet, dt) {
      const ph = d.phase;
      if (ph === 'hush' && was !== 'hush') { fetched(); wire(); a.pause(); try { a.currentTime = 0; } catch { /* as it is */ } }
      if (ph === 'rise' && was !== 'rise') { try { a.currentTime = 0; } catch { /* as it is */ } a.play().catch(() => {}); }
      was = ph;
      const to = off || quiet ? 0 : ph === 'rise' || ph === 'live' || ph === 'finale' ? 1 : 0;
      v += (to - v) * Math.min(1, dt * (to > v ? 40 : 2.4));
      if (gain) gain.gain.value = Math.max(0, v) * boost * master; else a.volume = Math.max(0, Math.min(1, v * master));
      if (v < 0.004 && to === 0 && !a.paused) a.pause();
    },
    get state() { return { file: a.src.split('/').pop(), at: a.currentTime, volume: gain ? gain.gain.value : a.volume, wired: Boolean(gain), paused: a.paused }; },
  };
}

/**
 * The boss's music (the Sun That Walks): "The Last Warder", one piece that builds, heard in parts. A part is gone
 * round for as long as the fight stays where it is, and the next begun at a bar line when the fight moves on; at a
 * part's own end the piece simply plays on into the next, as it was made. His end is the piece's own, begun on the
 * instant.
 * The piece quickens a little all the way through, so its bar lines are not reckoned but told: each is where its
 * drum falls (measured), and a cut is made a twentieth of a second before one, so that the drum covers the join.
 *   from    where the part begins in the file (s)
 *   till    where it ends: there it goes round again, or the piece plays on
 *   again   where it goes round to (the part's beginning, if not told)
 *   exits   the bar lines in it at which the piece may go to a later part
 *   0  asleep: her voice alone over a drone                 1  the band comes in under her
 *   2  the long middle                                       3  the band falls away, she climbs alone, and all of it comes back at its greatest
 *   4  his end: the last blows, and her voice alone going down into silence
 */
const DRUM = 0.05, bars = (...at) => at.map((t) => +(t - DRUM).toFixed(3));
export const SUN = {
  file: 'sun.ogg',
  parts: [
    { from: 0, till: 20.2, again: 3, over: 1.5 },
    { from: 20.2, till: 60.2, again: 26.54, exits: bars(28.85, 31.1, 33.36, 35.61, 37.87, 40.12, 42.38, 44.61, 46.85, 49.09, 51.32, 53.56, 55.79, 58.02) },
    { from: 60.2, till: 119.62, exits: bars(62.46, 64.68, 66.9, 69.11, 71.33, 73.55, 75.76, 77.97, 80.18, 82.39, 84.6, 86.81, 89.01, 91.22, 93.43, 95.62, 97.81, 100, 102.19, 104.38, 106.56, 108.75, 110.93, 113.12, 115.29, 117.48) },
    { from: 119.62, till: 176.43, again: 139.39 },
    { from: 181.31, till: Infinity },
  ],
};
export function createBossTheme({ base = 'music/', piece = SUN, boost = 0.85, more = 0.6, ctx = null } = {}) {
  // (X: how long one part is joined to the next over, s: both are heard across the bar line, on the same beat, one
  //  going as the other comes, and together as loud as either. LOOK: how long before a join it must be begun.)
  const P = piece.parts, END = P.length - 1, X = 1.2, LOOK = X / 2 + 0.1;
  const RISE = Float32Array.from({ length: 33 }, (_, i) => Math.sin((i / 32) * Math.PI / 2)), FALL = Float32Array.from({ length: 33 }, (_, i) => Math.cos((i / 32) * Math.PI / 2));
  // How it is bent (`bend`). It can be heard through a held-back copy of itself: holding that back further as it plays
  // lowers it, as a record does that is being stopped. `still` (time is stopped): it grinds down, is heard dull as
  // through thick glass, and wavers a little. `hole` (his sun is a black hole, which has Singularity's own sound): it
  // is only pressed far down and dulled, under that. Let go, it is never let catch up (which would raise it): the
  // copy fades out and the piece itself fades in under it, clear again.
  // (held: how far back, s; low: what is let through; level; wow, rate: how far and how fast it wavers; over, out: how long going in and coming out, s)
  const BEND = {
    none: { held: 0, low: 20000, level: 1, wow: 0, rate: 0.23, over: 0.5, out: 0.5 },
    still: { held: 0.3, low: 420, level: 0.62, wow: 0.012, rate: 0.23, over: 0.45, out: 0.7 },
    hole: { held: 0, low: 520, level: 0.38, wow: 0, rate: 0.23, over: 0.8, out: 1.6 },
  };
  let warp = null, bendWant = 'none', bendIs = 'none';
  const bendTo = (a, kind) => {
    const B = BEND[kind], over = kind === 'none' ? BEND[bendIs].out : B.over, at = a.currentTime + 0.01;
    const go = (param, to, lasts, even) => { const v = param.value; param.cancelScheduledValues(at); param.setValueAtTime(even ? v : Math.max(v, 1e-3), at); if (even) param.linearRampToValueAtTime(to, at + lasts); else param.exponentialRampToValueAtTime(to, at + lasts); };
    go(warp.low.frequency, B.low, over, false); go(warp.level.gain, B.level, over, true);
    if (B.held > 0) {
      // (onto the copy at once: until it is held back it is the same sound; then it is held back, and falls)
      go(warp.wet.gain, 1, 0.03, true); go(warp.dry.gain, 0, 0.03, true);
      go(warp.held.delayTime, B.held, over, true); go(warp.wow.gain, B.wow, over * 2, true); warp.turn.frequency.setValueAtTime(B.rate, at);
    } else {
      // (off the copy by fading; and only once it is silent is it let catch up)
      go(warp.wet.gain, 0, over, true); go(warp.dry.gain, 1, over, true); go(warp.wow.gain, 0, over, true);
      const d = warp.held.delayTime; d.cancelScheduledValues(at); d.setValueAtTime(d.value, at); d.setValueAtTime(0, at + over + 0.05);
    }
    bendIs = kind;
  };
  let buf = null, asked = false, out = null, off = false, quiet = false, master = 1, live = false, duck = 0, swell = 0, sw = 0, want = 0;
  // (cur: the part playing; t0, p0: when its sound was begun and where in the file; since: when the part was come to)
  let cur = -1, t0 = 0, p0 = 0, since = 0, node = null, v = 0, done = false, last = performance.now();
  const fetched = () => {
    const a = ctx?.();
    if (asked || !a) return;
    asked = true;
    fetch(base + piece.file).then((r) => r.arrayBuffer()).then((b) => a.decodeAudioData(b)).then((b) => { buf = b; }).catch(() => { /* none: the fight is fought without it */ });
  };
  const wire = (a) => {
    if (out) return;
    const lid = a.createDynamicsCompressor();
    out = a.createGain(); out.gain.value = 0;
    Object.assign(lid.threshold, { value: -6 }); Object.assign(lid.knee, { value: 6 }); Object.assign(lid.ratio, { value: 8 }); Object.assign(lid.attack, { value: 0.005 }); Object.assign(lid.release, { value: 0.25 });
    const held = a.createDelay(1.5), low = a.createBiquadFilter(), level = a.createGain(), turn = a.createOscillator(), wow = a.createGain(), dry = a.createGain(), wet = a.createGain();
    low.type = 'lowpass'; low.frequency.value = 20000; wow.gain.value = 0; wet.gain.value = 0; turn.frequency.value = 0.23; turn.connect(wow); wow.connect(held.delayTime); turn.start();
    out.connect(dry); dry.connect(low); out.connect(held); held.connect(wet); wet.connect(low); low.connect(level); level.connect(lid); lid.connect(a.destination);
    warp = { held, low, level, turn, wow, dry, wet };
  };
  const hush = (a, o, at, over) => {
    try {
      const v = o.g.gain.value; o.g.gain.cancelScheduledValues(at);
      try { if (over < 0.3) throw 0; o.g.gain.setValueCurveAtTime(FALL.map((x) => x * v), at, over); } catch { o.g.gain.setValueAtTime(v, at); o.g.gain.linearRampToValueAtTime(0, at + over); }
      o.src.stop(at + over + 0.03);
    } catch { /* gone already */ }
  };
  /** The file from `pos`, so that it is at `pos` at the time `when`: in over `over` s about that time, and what was playing out over the same. */
  const play = (a, p, pos, when, over) => {
    const at = Math.max(when - over / 2, a.currentTime + 0.005), lead = Math.min(pos, Math.max(0, when - at));
    const src = a.createBufferSource(), g = a.createGain();
    src.buffer = buf; src.connect(g); g.connect(out);
    g.gain.value = 0;
    try { if (over < 0.3) throw 0; g.gain.setValueCurveAtTime(RISE, at, over); } catch { g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(1, at + over); }
    src.start(at, pos - lead);
    if (node) hush(a, node, at, over);
    if (p !== cur) since = at;
    node = { src, g }; cur = p; t0 = at; p0 = pos - lead; done = false;
  };
  setInterval(() => {
    const a = ctx?.() ?? null, now = performance.now(), dt = Math.min(0.2, (now - last) / 1000); last = now;
    if (!a) return;
    if (live) fetched();
    const should = live && !off && !quiet && Boolean(buf);
    const to = should ? 1 - 0.7 * duck : 0;
    v += (to - v) * Math.min(1, dt * (to > v ? 2.5 : 1.8));
    // (it swells for a great moment of yours, over a second or so, and settles again more slowly)
    sw += (swell - sw) * Math.min(1, dt * (swell > sw ? 1.1 : 0.5));
    if (out) out.gain.value = Math.max(0, v) * (1 + more * sw) * boost * master;
    if (warp && bendWant !== bendIs) bendTo(a, bendWant);
    if (!should) { if (v < 0.01 && node) { hush(a, node, a.currentTime, 0.05); node = null; cur = -1; } return; }
    wire(a);
    const t = a.currentTime, w = Math.max(0, Math.min(END, want));
    if (done) { if (w < END) done = false; else return; }
    if (cur < 0) { if (w < END) play(a, w, P[w].from, t + 0.3, 0.5); return; }
    const pos = p0 + (t - t0);
    if (cur === END) {
      // (his end is heard out, though the fight is made ready again meanwhile; a blow of the new fight begins the piece again)
      if (w > 0 && w < END) play(a, w, P[w].from, t + 0.3, 0.5);
      else if (pos > buf.duration + 0.3) { node = null; cur = -1; done = w === END; }
      return;
    }
    if (w === END) { play(a, END, P[END].from, t + 0.03, 0.04); return; }
    if (w < cur) { play(a, w, P[w].from, t + 0.3, 0.5); return; }
    const C = P[cur];
    if (w > cur && cur === 0) { play(a, w, P[w].from, t + 0.2, 0.3); return; }
    if (w > cur && t - since > 8 && C.exits) {
      // (the fight has moved on: on to its part at the coming bar line, if this part has still long to run)
      const exit = C.exits.find((e) => e > pos + 0.1);
      if (exit !== undefined && C.till - exit > 4 && exit - pos < LOOK) { play(a, w, P[w].from, t + (exit - pos), X); return; }
    }
    if (C.till - pos < LOOK) {
      // (the part's end: the piece plays on into the next if that is wanted and follows it; or this part is gone round again)
      if (w === cur + 1 && P[w].from === C.till) { cur = w; since = t + (C.till - pos); }
      else if (w > cur) play(a, w, P[w].from, t + (C.till - pos), X);
      else play(a, cur, C.again ?? C.from, t + (C.till - pos), C.over ?? X);
    }
  }, 40);
  return {
    /** Where the fight is: 0 no blow yet, 1 begun, 2 and 3 as his life falls, 4 he is ended. */
    set stage(n) { want = n | 0; }, get stage() { return want; },
    /** Whether it should be heard at all (in the fight, the menu down, you alive). */
    set live(x) { live = Boolean(x); },
    /** How far it is pressed down under a spell's own music (0 to 1). */
    set duck(x) { duck = Math.min(1, Math.max(0, Number(x) || 0)); },
    /** How far it is lifted for a great moment (0 to 1: at 1 it is `more` louder again). */
    set swell(x) { swell = Math.min(1, Math.max(0, Number(x) || 0)); },
    /** How it is bent: 'none', 'still' (time is stopped) or 'hole' (his sun is a black hole). */
    set bend(kind) { bendWant = BEND[kind] ? kind : 'none'; }, get bend() { return bendIs; },
    set off(x) { off = Boolean(x); }, set quiet(x) { quiet = Boolean(x); },
    set master(x) { master = Math.min(1, Math.max(0, Number(x) || 0)); },
    /** For the checks: which part is playing, where in the file, how loud, and whether the piece is had. */
    get state() { const a = ctx?.(); return { part: cur, want, at: a && cur >= 0 ? +(p0 + a.currentTime - t0).toFixed(2) : 0, level: +(v * (1 + more * sw)).toFixed(3), had: Boolean(buf), done }; },
  };
}
