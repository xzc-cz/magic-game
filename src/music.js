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
  let piece = PIECES[0], want = false, off = false, quiet = false, hidden = false, waiting = false, master = 1, last = performance.now();
  const should = () => want && !off && !quiet && !hidden;
  const begin = () => { waiting = false; a.play().catch(() => { waiting = true; }); };
  // (in and out over a second or two, never cut; stopped once it is silent)
  setInterval(() => {
    const now = performance.now(), dt = Math.min(0.2, (now - last) / 1000); last = now;
    const to = should() ? piece.level * master : 0, v = a.volume;
    if (to > v) { if (a.paused && !waiting) begin(); a.volume = Math.min(to, v + dt / 1.6 * piece.level); }
    else if (to < v) a.volume = Math.max(to, v - dt / 1.1 * piece.level);
    else if (to === 0 && !a.paused) a.pause();
  }, 40);
  const load = () => { a.src = base + piece.file; a.currentTime = 0; };
  load();
  return {
    pieces: PIECES,
    get piece() { return piece.id; },
    /** Which piece: it begins again from its beginning. */
    set piece(id) { const p = PIECES.find((x) => x.id === id) ?? PIECES[0]; if (p === piece) return; piece = p; a.pause(); a.volume = 0; load(); },
    /** Whether it should be playing (the title is up). */
    get on() { return want; }, set on(v) { want = Boolean(v); },
    /** Turned off in the settings; and silenced with all other sound. */
    set off(v) { off = Boolean(v); }, set quiet(v) { quiet = Boolean(v); },
    set hidden(v) { hidden = Boolean(v); },
    /** How loud, of how loud it was made (0 to 1): the player's own setting. Heard at once, not faded to. */
    set master(v) { const k = Math.min(1, Math.max(0, Number(v) || 0)); if (master > 0 && a.volume > 0) a.volume = Math.min(1, a.volume * k / master); master = k; },
    /** A key or a click has been made: a page may now make sound. */
    wake() { if (waiting && should()) begin(); },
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
