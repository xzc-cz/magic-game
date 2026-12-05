// The Titan's audition: he stands in the arena and does one move at a time, so that blendi can choose his moves and
// how fast each goes by watching them at their real size. (Ashen Vigil's boss was chosen this way: a move, and a
// speed for it, picked by eye at play speed.)
//
// A move that goes round is kept up; a walk is walked toward you until he is near, and taken up again when you are
// far; a move that ends is done, then he stands a moment, then does it again. Every move has its own speed, kept
// between visits. Moves are changed with [ and ] (or the d-pad's left and right), their speed with - and = (the
// d-pad's down and up), groups with , and . , and K keeps a move (a star): "Copy picks" puts the kept ones, with
// their speeds, where they can be pasted.
const STORE = 'small-magic.titan-moves', SPEED = 0.4, LEAST = 0.1, MOST = 1.5, STEP = 0.05;
/** How near he comes before he stops walking, and how much further you must be for him to walk again (m). How long he stands between two goes at a move that ends (s). */
const NEAR = 24, AGAIN = 9, REST = 1.3;

export function createAudition({ titan, moves, walker, parent = document.body, pads = true }) {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORE) ?? '{}') ?? {}; } catch { saved = {}; }
  const rates = saved.rates ?? {}, kept = new Set(saved.kept ?? []);
  const keep = () => { try { localStorage.setItem(STORE, JSON.stringify({ rates, kept: [...kept], at: sel })); } catch { /* not kept, then */ } };
  const order = moves.groups.flatMap((g) => g.moves.map((m) => m.id)), stand = moves.groups[0].moves[0].id;
  let sel = moves.all.has(saved.at) ? saved.at : order[0], rest = 0, close = false, asked = null;
  const rateOf = (id) => rates[id] ?? SPEED;

  // ---- the panel ----
  const style = document.createElement('style');
  style.textContent = `
    #tmoves { position: fixed; right: 2.2vh; top: 15vh; z-index: 55; width: 34vh; display: flex; flex-direction: column; gap: 1vh; padding: 1.6vh 1.8vh; border-radius: 1.4vh;
      background: rgba(17,12,34,.82); box-shadow: inset 0 0 0 1px rgba(241,217,164,.35); color: #f1d9a4; font-size: 1.7vh; letter-spacing: .03em; user-select: none; }
    body.shot #tmoves { display: none; }
    #tmoves .tabs { display: flex; flex-wrap: wrap; gap: .5vh; }
    #tmoves button { font: inherit; color: inherit; background: none; border: 0; border-radius: .7vh; padding: .45vh .9vh; cursor: pointer; text-align: left; }
    #tmoves .tabs button { box-shadow: inset 0 0 0 1px rgba(241,217,164,.3); opacity: .75; }
    #tmoves .tabs button.on { background: rgba(241,217,164,.9); color: #1a1230; opacity: 1; }
    #tmoves .list { display: flex; flex-direction: column; max-height: 44vh; overflow: auto; }
    #tmoves .list button.on { background: rgba(241,217,164,.18); color: #ffe9b0; }
    #tmoves .list button i { font-style: normal; color: #ffd27a; display: inline-block; width: 2vh; }
    #tmoves .list button small { float: right; opacity: .6; }
    #tmoves .speed { display: flex; align-items: center; gap: 1vh; }
    #tmoves .speed input { flex: 1; accent-color: #e7b85a; }
    #tmoves .speed b { width: 6vh; text-align: right; color: #ffd27a; }
    #tmoves .keys { font-size: 1.35vh; opacity: .65; line-height: 1.5; }
    #tmoves .copy { align-self: flex-start; box-shadow: inset 0 0 0 1px rgba(241,217,164,.55); }`;
  document.head.appendChild(style);
  const box = document.createElement('div'); box.id = 'tmoves';
  box.innerHTML = '<div class="tabs"></div><div class="list"></div><div class="speed"><span>Speed</span><input type="range"><b></b></div><div class="keys">[ ] move &middot; &minus; = speed &middot; , . group &middot; K keep<br>D-pad: move and speed</div><button class="copy">Copy picks</button>';
  parent.appendChild(box);
  const tabs = box.querySelector('.tabs'), listEl = box.querySelector('.list'), slider = box.querySelector('input'), shown = box.querySelector('.speed b'), copy = box.querySelector('.copy');
  slider.min = LEAST; slider.max = MOST; slider.step = STEP;
  // (a click here is not a click on the game: it neither takes the mouse nor begins anything)
  for (const ev of ['mousedown', 'mouseup', 'click', 'wheel']) box.addEventListener(ev, (e) => e.stopPropagation());
  const groupOf = (id) => moves.groups.findIndex((g) => g.moves.some((m) => m.id === id));
  const draw = () => {
    const gi = groupOf(sel);
    tabs.innerHTML = ''; listEl.innerHTML = '';
    moves.groups.forEach((g, i) => { const b = document.createElement('button'); b.textContent = g.name; if (i === gi) b.className = 'on'; b.onclick = () => choose(g.moves[0].id); tabs.appendChild(b); });
    for (const m of moves.groups[gi].moves) {
      const b = document.createElement('button'), star = document.createElement('i'), sp = document.createElement('small');
      star.textContent = kept.has(m.id) ? '★' : ''; sp.textContent = `${rateOf(m.id).toFixed(2)}×`;
      b.append(star, m.label, sp); if (m.id === sel) b.className = 'on'; b.onclick = () => choose(m.id); listEl.appendChild(b);
    }
    slider.value = rateOf(sel); shown.textContent = `${rateOf(sel).toFixed(2)}×`;
    listEl.querySelector('.on')?.scrollIntoView({ block: 'nearest' });
  };
  const choose = (id) => { if (!moves.all.has(id)) return; sel = id; rest = 0; close = false; keep(); draw(); };
  const step = (by) => choose(order[(order.indexOf(sel) + by + order.length) % order.length]);
  const group = (by) => { const n = moves.groups.length; choose(moves.groups[(groupOf(sel) + by + n) % n].moves[0].id); };
  const speed = (v) => { rates[sel] = Math.round(Math.min(MOST, Math.max(LEAST, v)) / STEP) * STEP; keep(); draw(); };
  const star = () => { if (kept.has(sel)) kept.delete(sel); else kept.add(sel); keep(); draw(); };
  /** The kept moves and their speeds, as text. */
  const picks = () => JSON.stringify(Object.fromEntries(order.filter((id) => kept.has(id)).map((id) => [`${moves.all.get(id).group}: ${moves.all.get(id).label}`, +rateOf(id).toFixed(2)])), null, 1);
  slider.oninput = () => speed(Number(slider.value));
  copy.onclick = () => { navigator.clipboard?.writeText(picks()).then(() => { copy.textContent = 'Copied'; setTimeout(() => { copy.textContent = 'Copy picks'; }, 1200); }).catch(() => {}); };
  addEventListener('keydown', (e) => {
    if (e.repeat && !/Minus|Equal/.test(e.code)) return;
    if (e.code === 'BracketRight') step(1); else if (e.code === 'BracketLeft') step(-1);
    else if (e.code === 'Equal') speed(rateOf(sel) + STEP); else if (e.code === 'Minus') speed(rateOf(sel) - STEP);
    else if (e.code === 'Period') group(1); else if (e.code === 'Comma') group(-1);
    else if (e.code === 'KeyK') star();
  });
  draw();

  // ---- the d-pad: left and right change the move, up and down its speed (held, it goes on) ----
  const was = [false, false, false, false]; let held = 0;
  const pad = (dt) => {
    const p = pads ? [...(navigator.getGamepads?.() ?? [])].find(Boolean) : null;
    const on = [12, 13, 14, 15].map((i) => Boolean(p?.buttons[i]?.pressed));
    if (on[2] && !was[2]) step(-1); if (on[3] && !was[3]) step(1);
    if (on[0] || on[1]) { const first = !(was[0] || was[1]); held = first ? 0 : held + dt; if (first || held > 0.4) { speed(rateOf(sel) + (on[0] ? STEP : -STEP)); if (!first) held = 0.28; } }
    for (let i = 0; i < 4; i++) was[i] = on[i];
  };

  /** Asks for a move: it plays once it is ready (it may have to be fetched first). */
  const ask = (id) => {
    if (moves.has(id)) { moves.play(id, rateOf(id)); return; }
    if (asked === id) return;
    asked = id;
    moves.ensure(id).catch((e) => console.warn('titan move:', e?.message ?? e)).finally(() => { if (asked === id) asked = null; });
  };

  return {
    get selected() { return sel; }, choose, speed, picks,
    /** A frame: which move he should be doing now, and that he is doing it. */
    update(dt) {
      pad(dt);
      const m = moves.all.get(sel), now = moves.now, feet = walker.feet, far = Math.hypot(feet.x - titan.at.x, feet.z - titan.at.z);
      let want = sel;
      if (m.walk) { close = far < (close ? NEAR + AGAIN : NEAR); if (close) want = stand; }
      else if (!m.loop) {
        if (now?.id === sel && now.done) rest = REST;
        if (rest > 0) { rest -= dt; want = stand; }
      }
      // (he turns to you while he stands or walks, not in the middle of a blow)
      titan.watch = !now || now.loop;
      if (now?.id !== want) ask(want); else moves.rate = rateOf(want);
    },
  };
}
