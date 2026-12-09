// Two players in the new fight, on Patch: its rooms bring them together (an invite link, or a quick match) and pass
// their messages on; a direct link between the two, where there is one, carries them faster. The fight itself is
// versus.js: this finds the other player, says when the fight begins, and carries what the fight has to say.
//
// What the live duel's way of it taught (net.js): there, every event was a message of its own, said once: over the
// room's limit (30 a second) or on a link that drops, an event was simply lost, and a hit never landed. Here there
// is ONE packet a tick, and in it:
//   s   how this page's wizard is now (the newest wins; an old one is nothing)
//   e   every event not yet known to have arrived, each with its number: said again each tick until it is
//   a   the number of the last of THEIR events that arrived here, in order
// So events are certain and in their order over any way of sending, nothing is lost to the limit (one message a
// tick is far under it), and a tick lost costs a twentieth of a second. No packet for some seconds: the fight says
// so; for long: it is over.
//
// `window.patch` is only there when the game is played on Patch (or its stand-in, tools/rig.mjs): anywhere else
// there is no other player, and the fight is against the rival the game makes.
const GO_IN = 3500;                   // how long after the second player comes the fight begins (ms)
const EVERY = { room: 1 / 20, link: 1 / 30 };
const QUIET = 3500, GONE = 15000;     // no word for so long: said; for so long: over (ms)
const SEATS = 3;                      // a fight's rooms are made for three, though two fight: a quick match finds rooms of its own size only, and the old duel's are for two
const MOST = 40, ROOM = 11000;        // events to a packet at most, and how long they may be, written out (the room takes 16 KB)

import { track, topOf, secs } from './events.js';

export function createVersusNet({ versus, parent = document.body, onChange = () => {} }) {
  const patch = window.patch?.rooms ? window.patch : null;
  // off (no Patch), idle, joining, waiting (for the other player), playing
  const state = { phase: patch ? 'idle' : 'off', mode: null, code: null, rival: null, why: null, direct: false, lag: 0, quiet: false, copied: null, again: { me: false, them: false }, gone: false };
  // (the arena tells this side when who wants a rematch changes, and when a match is decided or begun again)
  versus.onWant = () => change({ again: { me: versus.want.me, them: versus.want.them } });
  let room = null, link = null, going = false;
  // (the packets: events waiting to be known to have arrived; the last of theirs that did; the newest state seen)
  let out = [], seq = 0, got = 0, pn = 0, lastN = 0, heardAt = 0, since = 0, saidAt = 0, lag = 0, sent = 0, late = 0;
  // (for checks: a bad line, made on purpose)
  const bad = (() => { try { const q = new URLSearchParams(location.search); return { lag: Number(q.get('netlag')) || 0, jit: Number(q.get('netjit')) || 0, loss: Number(q.get('netloss')) || 0 }; } catch { return { lag: 0, jit: 0, loss: 0 }; } })();
  const change = (next = {}) => { Object.assign(state, next); draw(); onChange(state); };
  // (whom the fight is with: the one it began with, while it goes on; before that, whoever else is in the room)
  let rivalId = null;
  // (for the game's numbers: when a quick match began looking, while it looks; when the duel began, while it goes on)
  let seekFrom = 0, duelFrom = 0;
  const sought = (result) => { if (!seekFrom) return; track('quick_match', { result, seconds: secs((performance.now() - seekFrom) / 1000) }); seekFrom = 0; };
  // (as this side saw it: left, if it was this player who went; otherwise by the rounds, a draw to whoever stayed)
  const duelled = (why) => {
    if (!duelFrom) return;
    const w = versus.game.won, result = why === null ? 'left' : w.you >= w.foe ? 'won' : 'lost';
    track('duel_ended', { result, seconds: secs((performance.now() - duelFrom) / 1000), top_spells: topOf(versus.dealt ?? {}) });
    duelFrom = 0;
  };
  const other = () => (going && rivalId ? room?.players.find((p) => p.id === rivalId) : room?.players.find((p) => p.id !== room.me.id)) ?? null;

  function post() {
    if (!room || !going) return;
    // (as many of the waiting events as fit: the oldest first, always one at least)
    const e = []; let long = 0;
    for (const it of out) { const l = (it.l ??= JSON.stringify(it).length); if (e.length && (e.length >= MOST || long + l > ROOM)) break; e.push([it[0], it[1]]); long += l; }
    const m = { k: 'p', n: ++pn, t: room.now(), a: got, s: versus.stateOut(), e };
    saidAt = performance.now(); sent++;
    const go = () => {
      if (!room || !going) return;
      try {
        if (link) link.send(m, { reliable: false });
        else { const to = other(); if (to) room.send(m, { to: to.id }); }
      } catch { late++; /* more than the way to them can carry just now: everything in it is said again next tick */ }
    };
    if (bad.loss && Math.random() < bad.loss) { late++; return; }
    if (bad.lag || bad.jit) setTimeout(go, Math.max(0, bad.lag + (Math.random() * 2 - 1) * bad.jit)); else go();
  }
  function hear(m) {
    if (!m || m.k !== 'p' || !going) return;
    heardAt = performance.now();
    if (state.quiet) change({ quiet: false });
    const now = room.now();
    lag += (Math.max(0, now - m.t) - lag) * 0.1;
    // (what of mine they have: no need to say it again)
    if (m.a > 0) out = out.filter(([q]) => q > m.a);
    if (m.n > lastN) { lastN = m.n; versus.stateIn(m.s, m.t); }
    // (theirs, in their order: one already had is nothing; none is ever passed over, for they say all from the first unheard)
    for (const [q, ev] of m.e ?? []) if (q === got + 1) { got = q; try { versus.told(ev, Math.max(0, now - (ev.t ?? now))); } catch (e) { console.error('versus told', ev?.k, e); } }
  }
  function use(l) {
    link = l; change({ direct: true });
    l.on('message', hear);
    l.on('close', () => { if (link === l) { link = null; change({ direct: false }); } });
  }
  function begin(at) {
    if (going || !room) return;
    const them = other();
    if (!them) return;
    sought('found'); duelFrom = performance.now();
    going = true; rivalId = them.id; out = []; seq = 0; got = 0; pn = 0; lastN = 0; heardAt = performance.now(); lag = 0;
    // (whoever was in the room first has the nearer end)
    const side = room.players.findIndex((p) => p.id === room.me.id) === 0 ? 0 : 1;
    versus.online({ side, now: () => room.now(), fightAt: at, rival: them.name, lag: () => lag, send: (ev) => { ev.t = room.now(); out.push([++seq, ev]); } });
    if (room.isHost) try { room.setListed(false); } catch { /* not the host's any more */ }
    change({ phase: 'playing', rival: them.name, why: null });
  }
  function end(why) {
    const r = room;
    room = null; link = null;
    const was = going; going = false; rivalId = null;
    if (was) duelled(why); else sought('gave_up');
    try { r?.leave(); } catch { /* gone already */ }
    if (was) versus.offline();
    change({ phase: patch ? 'idle' : 'off', mode: null, code: null, rival: null, why, direct: false, quiet: false, copied: null, again: { me: false, them: false }, gone: false });
  }
  function enter(joined) {
    room = joined; going = false;
    // (a `go` that is not a fight's: this is a room of the old duel's. Said, and left: nobody is kept waiting.)
    // (whoever comes is first asked whether they are in the arena (`hi`): an invite link opens the game at its title,
    // whose duel hears it and opens the arena with the same room (net.js). Only once they say so (`ready`) does it begin.)
    room.on('message', (m) => {
      if (m?.k === 'go') { if (m.v === 'fight') begin(m.at); else if (!going) end('old_duel'); }
      else if (m?.k === 'full') { if (!going) end('room_full'); }
      else if (m?.k === 'hi' && m.v === 'fight') { const to = other(); if (to) try { room.send({ k: 'ready', v: 'fight' }, { to: to.id }); } catch { /* gone already */ } }
      else if (m?.k === 'ready' && m.v === 'fight') {
        const to = other();
        if (going || !to || room.players.length < 2) return;
        const at = room.now() + GO_IN;
        room.send({ k: 'go', at, v: 'fight' }, { to: to.id });
        begin(at);
        room.link(to.id).then(use, () => {});
      } else hear(m);
    });
    room.on('join', (player) => {
      // (a third: the fight is two)
      if (going) { try { room.send({ k: 'full' }, { to: player.id }); } catch { /* gone already */ } return; }
      if (room.players.length < 2) return;
      try { room.send({ k: 'hi', v: 'fight' }, { to: player.id }); } catch { /* gone already */ }
    });
    room.on('link', use);
    room.on('leave', (player) => {
      if (!going || !(!player || player.id === rivalId || !other())) return;
      // (the rival gone once the match is decided: its end stays, and this player leaves it when they choose)
      if (versus.game.phase === 'done') { duelled('left_after'); going = false; link = null; change({ gone: true, direct: false }); return; }
      end('left');
    });
    room.on('close', (why) => { if (room === joined) end(why?.code === 'left' ? null : 'lost'); });
    change({ phase: 'waiting', code: room.code, why: null });
  }
  const attempt = async (make, quick = false) => {
    if (!patch || room) return;
    if (quick) seekFrom = performance.now();
    change({ phase: 'joining', mode: quick ? 'quick' : 'friend', why: null });
    // (a quick match that could not be had at all is neither found nor given up: nothing is said of it)
    try { enter(await make()); } catch (e) { seekFrom = 0; change({ phase: 'idle', why: e?.code ?? 'failed' }); }
  };
  const quick = () => attempt(() => patch.rooms.quickMatch({ max: SEATS }), true);
  // (the page shut while looking, or in a duel: given up, or left)
  addEventListener('pagehide', () => { if (going) duelled(null); else sought('gave_up'); });
  // (a page that is not drawing, hidden or paused, still says it is there: or the other would think it gone)
  setInterval(() => { if (going && performance.now() - saidAt > 400) post(); }, 250);

  // ---- what is seen of it: a small panel, when the mouse is free (or while waiting) ----
  const css = document.createElement('style');
  css.textContent = `
    #vnet { position: fixed; left: 50%; top: 21vh; transform: translateX(-50%); z-index: 60; display: none; flex-direction: column; align-items: center; gap: 1.1vh; padding: 1.8vh 2.6vh; border-radius: 1.4vh; background: rgba(17,12,34,.86); box-shadow: inset 0 0 0 1px rgba(241,217,164,.5), 0 .6vh 2.4vh rgba(6,4,16,.6); color: #f6ead0; font: 600 1.9vh/1.2 'Palatino Linotype', 'Book Antiqua', Palatino, Georgia, serif; text-align: center; }
    #vnet.show { display: flex; } body.shot #vnet { display: none; }
    #vnet .row { display: flex; gap: 1.2vh; }
    #vnet button { font: inherit; color: #1a1230; background: linear-gradient(#f8e0a0, #c8963f); border: 0; border-radius: .9vh; padding: .9vh 1.8vh; cursor: pointer; }
    #vnet button.plain { color: #f1d9a4; background: none; box-shadow: inset 0 0 0 1px rgba(241,217,164,.55); }
    #vnet small { font-size: 1.5vh; opacity: .8; font-weight: 400; letter-spacing: .04em; }
    #vnet b { color: #ffd27a; letter-spacing: .12em; }
    #vquiet { position: fixed; left: 0; right: 0; top: 34%; z-index: 59; text-align: center; color: #f1d9a4; font: 600 2.6vh/1 'Palatino Linotype', Georgia, serif; letter-spacing: .2em; text-transform: uppercase; text-shadow: 0 2px 10px rgba(6,4,16,.9); display: none; }
    #vquiet.show { display: block; }`;
  document.head.appendChild(css);
  const box = document.createElement('div'); box.id = 'vnet'; parent.appendChild(box);
  const quietEl = document.createElement('div'); quietEl.id = 'vquiet'; quietEl.textContent = 'Connection lost…'; parent.appendChild(quietEl);
  const WHY = { old_duel: 'That link is for the old duel', left: 'Your rival left', lost: 'Connection lost', room_full: 'That fight is full', not_found: 'No such fight', failed: 'Could not connect' };
  function draw() {
    const s = state, free = !document.pointerLockElement;
    quietEl.classList.toggle('show', s.phase === 'playing' && s.quiet);
    // (practice says nothing: the title's Arena page is where a match is found; only why one failed is shown)
    if (s.phase === 'off' || (s.phase === 'idle' && !s.why) || (s.phase === 'playing' && versus.game.phase === 'done')) { box.classList.remove('show'); return; }
    box.classList.toggle('show', s.phase === 'waiting' || s.phase === 'joining' || free);
    const why = s.why ? `<small>${WHY[s.why] ?? WHY.failed}</small>` : '';
    box.innerHTML = s.phase === 'idle' ? `${why}<div class="row"><button data-do="friend">Play a friend</button><button data-do="quick">Quick match</button></div>`
      : s.phase === 'joining' ? 'Joining…'
        : s.phase === 'waiting' ? `Waiting for a rival${s.code ? ` · <b>${s.code}</b>` : ''}<div class="row"><button data-do="copy">${s.copied ? 'Copied' : 'Copy link'}</button><button class="plain" data-do="leave">Leave</button></div>${s.copied && !s.copied.copied && s.copied.link ? `<small>${s.copied.link}</small>` : ''}`
          : `Against ${s.rival ?? 'a rival'}<small>${s.direct ? 'direct' : 'by the room'} · ${Math.round(s.lag)} ms</small><div class="row"><button class="plain" data-do="leave">Leave</button></div>`;
  }
  box.addEventListener('click', (e) => {
    const act = e.target?.dataset?.do;
    if (act === 'friend') attempt(() => patch.rooms.create({ max: SEATS }));
    else if (act === 'quick') quick();
    else if (act === 'copy') Promise.resolve(room?.invite()).then((r) => change({ copied: r ?? { copied: false } }), () => {});
    else if (act === 'leave') end(null);
    e.stopPropagation();
  });
  box.addEventListener('mousedown', (e) => e.stopPropagation());
  document.addEventListener('pointerlockchange', draw);
  draw();
  // (opened by an invite link: straight in)
  // (or opened from the title's "Play a friend" or "Quick match": that, at once)
  const asked = (() => { try { return new URLSearchParams(location.search).get('go'); } catch { return null; } })();
  // (or by the title, whose duel was opened with an arena's invite and handed its room on)
  const handed = (() => { try { const c = sessionStorage.getItem('arena-room'); sessionStorage.removeItem('arena-room'); return c; } catch { return null; } })();
  if (patch && handed) attempt(() => patch.rooms.join(handed));
  else if (patch) Promise.resolve(patch.getLaunch?.()).then((l) => { if (l?.room) attempt(() => patch.rooms.join(l.room)); else if (asked === 'friend') attempt(() => patch.rooms.create({ max: SEATS })); else if (asked === 'quick') quick(); }, () => {});

  return {
    state,
    get available() { return Boolean(patch); },
    get playing() { return going; },
    /** For checks: how the packets stand. */
    get stats() { return { sent, late, waiting: out.length, got, seq, lag: Math.round(lag) }; },
    friend: () => attempt(() => patch.rooms.create({ max: SEATS })),
    quick,
    join: (code) => attempt(() => patch.rooms.join(code)),
    leave: () => end(null),
    /** Another match against the same player: asked for, and begun once both have asked. */
    rematch: () => versus.rematch(),
    /** Each frame (by the clock on the wall): a packet when it is time for one; and whether they have gone quiet. */
    update(realDt) {
      if (!going) return;
      since += realDt;
      if (since >= (link ? EVERY.link : EVERY.room) - 0.004) { since = 0; post(); }
      const silent = performance.now() - heardAt;
      if (silent > GONE) { end('lost'); return; }
      if ((silent > QUIET) !== state.quiet) change({ quiet: silent > QUIET });
      if (Math.abs(lag - state.lag) > 15) { state.lag = lag; if (box.classList.contains('show')) draw(); }
    },
  };
}
