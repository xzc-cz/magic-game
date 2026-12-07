// The title's Stats page: you, and the boards, as Patch keeps them. A page of the title's menu that draws itself
// (menu.js `own`), laid like the boss fights' page: in the middle of the view over the darkened meadow.
//
// Five tabs along the top:
//   You       your rating and where it stands, the badges you have won, your record in duels, your best time against
//             the boss at each level (and where it stands), and your throws with each spell: how many landed, and what
//             they took;
//   Badges    every badge (src/badges.js): those won lit, with the day, the rest dimmed, with how far along you are;
//   Ranked    the board of ratings;
//   Wins      the board of wins, of all time or this week;
//   <boss>    the board of the quickest wins over him, at a level, of today, this week or all time.
// A board is its first ten, and you under them when you are not among them. Each wizard on it has the numeral of the
// rank their rating has reached, and how many daily crowns they won this week; whoever is first on today's or this
// week's board holds its crown while it lasts. Left and right move along the row that
// is lit (the tabs, or a board's choices); up and down light another row; Esc goes back. Everything can be clicked.
// Each board is read from Patch when it is first shown, and again once a match has been kept (`stale`).
import { MEDAL_CSS, medal, emblem, rankOf, crownsOf, crownCounts, standingOf, progressOf, wonOf, showWon, prime } from './badges.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const n = (v) => Math.round(v ?? 0).toLocaleString('en');
/** A time as the boss's clock shows it, to a tenth. */
export const timeOf = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;

/** The duel's spells as the Stats page shows them: their key in the stats, their name, medallion and colour. */
const SPELLS = [
  { k: 'fire', name: 'Fire', art: '1', c: '#ff9a3c' },
  { k: 'spark', name: 'Lightning', art: 'lightning', c: '#9fc6ff' },
  { k: 'blast', name: 'Explosion', art: '5', c: '#ff6a2a' },
  { k: 'frost', name: 'Frost', art: '2', c: '#9fe6ff' },
];
const WHEN = { all: 'All time', week: 'This week', day: 'Today' };

/**
 * Once a match is kept: where your rating puts you on the Ranked board, and how many places it moved you (`by`, up
 * when more than 0), counted from the wizards around you whose ratings lie between where yours was and where it is.
 */
export async function rankMoved(was, now) {
  const b = await window.patch?.leaderboard?.('rating', { around: 'me', limit: 25 }).catch(() => null), me = b?.me;
  if (!me?.rank) return null;
  const lo = Math.min(was, now), hi = Math.max(was, now);
  const passed = (b.entries ?? []).filter((e) => e.player?.id !== me.player?.id && e.value > lo && e.value < hi).length;
  return { rank: me.rank, by: now >= was ? passed : -passed };
}

const CSS = `
  #standings { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: flex-start; padding-top: 11vh; box-sizing: border-box; opacity: 0; pointer-events: none; transition: opacity .5s ease; --u: min(1vh, .62vw); --gold: #f1d9a4; --pale: #f6e3b4; --deep: rgba(10,7,22,.86); }
  #standings::before { content: ''; position: absolute; inset: 0; background: radial-gradient(ellipse at 50% 46%, rgba(10,7,22,.55), rgba(10,7,22,.9) 78%); }
  #standings.on { opacity: 1; pointer-events: auto; }
  #standings > * { position: relative; }
  #standings .head { margin-bottom: calc(var(--u) * 2.4); font-size: calc(var(--u) * 2); letter-spacing: .42em; text-indent: .42em; text-transform: uppercase; color: var(--gold); opacity: .8; text-shadow: 0 .2vh 1.2vh rgba(10,7,22,.9); }
  #standings .rowc { display: flex; gap: calc(var(--u) * 4.2); justify-content: center; padding: calc(var(--u) * .6) calc(var(--u) * 1.6); border-radius: 99px; transition: background .25s; }
  #standings .rowc.lit { background: rgba(241,217,164,.06); }
  #lobby #standings button.t { all: unset; cursor: pointer; padding: calc(var(--u) * .5) calc(var(--u) * .3); font-size: calc(var(--u) * 2.2); letter-spacing: .28em; text-indent: .28em; text-transform: uppercase; color: var(--gold); opacity: .42; border-bottom: .2vh solid transparent; text-shadow: 0 .2vh 1.2vh rgba(10,7,22,.9); transition: opacity .2s, border-color .2s; white-space: nowrap; }
  #lobby #standings button.t::before { display: none; }
  #lobby #standings button.t:hover { opacity: .75; }
  #lobby #standings button.t.at { opacity: 1; border-bottom-color: var(--gold); }
  #standings .opts { display: flex; flex-direction: column; align-items: center; gap: calc(var(--u) * .4); margin-top: calc(var(--u) * 1.2); min-height: calc(var(--u) * 7.4); }
  #lobby #standings .opts button.t { font-size: calc(var(--u) * 1.6); letter-spacing: .3em; }
  #standings .view { width: min(92vw, calc(var(--u) * 108)); height: calc(var(--u) * 56); margin-top: calc(var(--u) * 1); }
  #standings .quiet { height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: calc(var(--u) * 2.4); font-size: calc(var(--u) * 2.2); font-style: italic; color: var(--pale); opacity: .8; }
  #lobby #standings button.go { all: unset; cursor: pointer; font-style: normal; padding: calc(var(--u) * .9) calc(var(--u) * 3.4); border: 1px solid rgba(241,217,164,.55); border-radius: 99px; font-size: calc(var(--u) * 1.8); letter-spacing: .3em; text-indent: .3em; text-transform: uppercase; color: var(--pale); }
  #lobby #standings button.go::before { display: none; }
  #lobby #standings button.go:hover, #lobby #standings button.go.at { background: rgba(241,217,164,.14); border-color: var(--gold); }
  @keyframes st-in { from { opacity: 0; translate: 0 calc(var(--u) * 1.2); } to { opacity: 1; translate: 0; } }
  #standings .in { animation: st-in .42s cubic-bezier(.2,.7,.2,1) both; animation-delay: calc(var(--i, 0) * 45ms); }

  /* You: the rating and its place, the record, and the two halves under them */
  #standings .you { height: 100%; display: grid; grid-template-rows: auto auto 1fr; gap: calc(var(--u) * 3); }
  #standings .hero { display: flex; align-items: flex-end; justify-content: center; gap: calc(var(--u) * 7); }
  #standings .hero .big { display: flex; flex-direction: column; align-items: center; }
  #standings .hero b { font-weight: 400; line-height: .9; font-variant-numeric: tabular-nums; background: linear-gradient(180deg, #fff8dc 0%, #f3d58c 38%, #c99a45 72%, #8a6426 100%); -webkit-background-clip: text; background-clip: text; color: transparent; filter: drop-shadow(0 .3vh 1.2vh rgba(6,4,16,.85)); }
  #standings .hero .rating b { font-size: calc(var(--u) * 11); letter-spacing: .02em; }
  #standings .hero .rank b { font-size: calc(var(--u) * 6.6); }
  #standings .hero small, #standings .tile small, #standings h3 { font-size: calc(var(--u) * 1.5); letter-spacing: .34em; text-indent: .34em; text-transform: uppercase; color: var(--gold); opacity: .7; font-weight: 400; margin: calc(var(--u) * 1) 0 0; }
  #standings .record { display: flex; justify-content: center; gap: calc(var(--u) * 1.6); }
  #standings .tile { min-width: calc(var(--u) * 15); padding: calc(var(--u) * 1.5) calc(var(--u) * 2) calc(var(--u) * 1.2); text-align: center; border: 1px solid rgba(241,217,164,.18); border-radius: calc(var(--u) * 1); background: linear-gradient(180deg, rgba(241,217,164,.07), rgba(241,217,164,.015)); }
  #standings .tile b { display: block; font-weight: 400; font-size: calc(var(--u) * 3.6); color: var(--pale); font-variant-numeric: tabular-nums; }
  #standings .halves { display: grid; grid-template-columns: 1fr 1.45fr; gap: calc(var(--u) * 3.4); min-height: 0; }
  #standings h3 { margin: 0 0 calc(var(--u) * 1.2); text-align: left; text-indent: 0; }
  #standings .best { display: grid; grid-template-columns: 1fr auto auto; align-items: baseline; gap: calc(var(--u) * 1.6); padding: calc(var(--u) * 1.15) 0; border-bottom: 1px solid rgba(241,217,164,.12); font-size: calc(var(--u) * 2.1); color: var(--pale); }
  #standings .best span { letter-spacing: .14em; text-transform: uppercase; font-size: calc(var(--u) * 1.7); color: var(--gold); }
  #standings .best b { font-weight: 400; font-size: calc(var(--u) * 2.8); font-variant-numeric: tabular-nums; }
  #standings .best i { font-style: normal; min-width: calc(var(--u) * 5); text-align: right; font-size: calc(var(--u) * 1.7); color: var(--gold); opacity: .75; font-variant-numeric: tabular-nums; }
  #standings .best.none b { opacity: .3; }
  #standings .spell { display: grid; grid-template-columns: calc(var(--u) * 4.6) calc(var(--u) * 13) 1fr calc(var(--u) * 9); align-items: center; gap: calc(var(--u) * 1.6); padding: calc(var(--u) * .7) 0; font-size: calc(var(--u) * 1.9); color: var(--pale); }
  #standings .spell img { width: 100%; aspect-ratio: 1; object-fit: contain; filter: drop-shadow(0 .2vh .6vh rgba(6,4,16,.8)); }
  #standings .spell .acc { position: relative; height: calc(var(--u) * 1.1); border-radius: 99px; background: rgba(241,217,164,.1); overflow: hidden; }
  #standings .spell .acc i { position: absolute; inset: 0 auto 0 0; border-radius: 99px; background: linear-gradient(90deg, color-mix(in srgb, var(--c) 55%, #000), var(--c)); box-shadow: 0 0 calc(var(--u) * 1.2) color-mix(in srgb, var(--c) 60%, transparent); transition: width .9s cubic-bezier(.2,.7,.2,1); }
  #standings .spell .of { display: flex; justify-content: space-between; margin-top: calc(var(--u) * .5); font-size: calc(var(--u) * 1.45); letter-spacing: .08em; color: var(--gold); opacity: .75; font-variant-numeric: tabular-nums; }
  #standings .spell .dmg { text-align: right; font-variant-numeric: tabular-nums; }
  #standings .spell .dmg small { display: block; font-size: calc(var(--u) * 1.3); letter-spacing: .24em; text-transform: uppercase; color: var(--gold); opacity: .6; }

  /* Badges: won lit, with the day; the rest dimmed, with the menu's slider for how far along */
  ${MEDAL_CSS.replaceAll('.smm', '#standings .smm')}
  #standings .hero .won .row { display: flex; gap: calc(var(--u) * .8); }
  #standings .hero .won .smm { width: calc(var(--u) * 6.4); --num: calc(var(--u) * 1.8); }
  #standings .badges { height: 100%; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); grid-template-rows: repeat(2, auto); align-content: center; gap: calc(var(--u) * 3.4) calc(var(--u) * 5); }
  #standings .sec h3 { display: flex; align-items: baseline; gap: calc(var(--u) * 1.6); margin-bottom: calc(var(--u) * 1.6); }
  #standings .sec h3 i { font-size: calc(var(--u) * 1.5); font-style: italic; letter-spacing: .05em; text-transform: none; color: #f6ead0; opacity: .6; }
  #standings .sec .three { display: grid; grid-template-columns: repeat(3, 1fr); gap: calc(var(--u) * 1.6); }
  #standings .b { display: flex; flex-direction: column; align-items: center; gap: calc(var(--u) * .7); text-align: center; }
  #standings .b .smm { width: calc(var(--u) * 8.6); --num: calc(var(--u) * 2.4); }
  #standings .b h4 { margin: calc(var(--u) * .3) 0 0; font-size: calc(var(--u) * 1.9); font-weight: 400; letter-spacing: .04em; color: var(--pale); }
  #standings .b p { margin: 0; font-size: calc(var(--u) * 1.4); font-style: italic; line-height: 1.3; color: #f6ead0; opacity: .72; }
  #standings .b .on { margin-top: calc(var(--u) * .3); font-size: calc(var(--u) * 1.2); letter-spacing: .3em; text-transform: uppercase; color: #ffe2a0; text-shadow: 0 0 1.2vh rgba(255,200,110,.5); }
  #standings .b .prog { width: 78%; margin-top: calc(var(--u) * .6); display: flex; flex-direction: column; gap: calc(var(--u) * .7); }
  #standings .b .prog span { font-size: calc(var(--u) * 1.25); letter-spacing: .08em; color: var(--gold); opacity: .75; font-variant-numeric: tabular-nums; }
  #standings .b.locked h4 { color: #f6ead0; opacity: .55; }
  #standings .bar { position: relative; height: calc(var(--u) * .35); border-radius: 2px; background: rgba(246,234,208,.3); box-shadow: 0 2px 10px rgba(10,7,22,.8); }
  #standings .bar i { position: absolute; left: 0; top: 0; bottom: 0; border-radius: 2px; background: #ffe2a0; box-shadow: 0 0 10px rgba(255,200,110,.55); transition: width .9s cubic-bezier(.2,.7,.2,1); }
  #standings .bar i::after { content: ''; position: absolute; right: calc(var(--u) * -.55); top: 50%; width: calc(var(--u) * 1.1); height: calc(var(--u) * 1.1); margin-top: calc(var(--u) * -.55); transform: rotate(45deg); background: #ffe2a0; box-shadow: 0 0 14px 3px rgba(255,200,110,.75); }

  /* A board: its first ten, the first three in gold, silver and bronze rings, and you lit */
  #standings ol { list-style: none; margin: 0 auto; padding: 0; width: min(100%, calc(var(--u) * 74)); }
  #standings li { display: grid; grid-template-columns: calc(var(--u) * 5) calc(var(--u) * 4) 1fr auto; align-items: center; gap: calc(var(--u) * 1.6); height: calc(var(--u) * 4.7); padding: 0 calc(var(--u) * 1.8); border-radius: calc(var(--u) * .8); font-size: calc(var(--u) * 2.1); color: var(--pale); }
  #standings li:nth-child(odd):not(.me) { background: rgba(241,217,164,.035); }
  #standings li .pos { display: grid; place-items: center; width: calc(var(--u) * 3.6); height: calc(var(--u) * 3.6); border-radius: 50%; font-size: calc(var(--u) * 1.8); color: var(--gold); font-variant-numeric: tabular-nums; }
  #standings li.r1 .pos, #standings li.r2 .pos, #standings li.r3 .pos { color: #1a1206; font-weight: 700; box-shadow: 0 0 0 calc(var(--u) * .25) rgba(10,7,22,.9), 0 .3vh 1vh rgba(0,0,0,.5); }
  #standings li.r1 .pos { background: radial-gradient(circle at 35% 30%, #fff6cf, #f3d58c 40%, #b8862f); box-shadow: 0 0 0 calc(var(--u) * .25) rgba(10,7,22,.9), 0 0 calc(var(--u) * 2) rgba(243,213,140,.55); }
  #standings li.r2 .pos { background: radial-gradient(circle at 35% 30%, #ffffff, #cfd6de 45%, #7d8794); }
  #standings li.r3 .pos { background: radial-gradient(circle at 35% 30%, #ffe0c2, #d69a64 45%, #7c4a22); }
  #standings li .face { width: calc(var(--u) * 3.6); height: calc(var(--u) * 3.6); border-radius: 50%; overflow: hidden; display: grid; place-items: center; font-size: calc(var(--u) * 1.7); color: #fff; background: hsl(var(--h) 42% 36%); box-shadow: inset 0 0 0 1px rgba(255,255,255,.18); }
  #standings li .face img { width: 100%; height: 100%; object-fit: cover; }
  #standings li .who { letter-spacing: .03em; }
  #standings li .val { font-size: calc(var(--u) * 2.4); font-variant-numeric: tabular-nums; color: #fff3d6; }
  #standings li.me { background: linear-gradient(90deg, rgba(241,217,164,.2), rgba(241,217,164,.07)); box-shadow: inset 0 0 0 1px rgba(241,217,164,.5); }
  #standings li.me .who::after { content: 'You'; margin-left: calc(var(--u) * 1.2); padding: calc(var(--u) * .2) calc(var(--u) * .8); border-radius: 99px; font-size: calc(var(--u) * 1.2); letter-spacing: .2em; text-transform: uppercase; color: #1a1206; background: var(--gold); vertical-align: middle; }
  #standings li .who { display: flex; align-items: center; gap: calc(var(--u) * 1.1); min-width: 0; overflow: visible; }
  #standings li .nm { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  #standings li .held { flex: none; width: calc(var(--u) * 2.6); height: calc(var(--u) * 2.6); overflow: visible; filter: drop-shadow(0 0 .6vh rgba(255,200,110,.6)); }
  #standings li .tier { flex: none; font-size: calc(var(--u) * 1.5); font-weight: 700; letter-spacing: .06em; color: var(--gold); opacity: .8; }
  #standings li .crowns { flex: none; display: flex; align-items: center; gap: calc(var(--u) * .3); font-size: calc(var(--u) * 1.5); color: var(--gold); opacity: .7; font-variant-numeric: tabular-nums; }
  #standings li .crowns svg { width: calc(var(--u) * 1.8); height: calc(var(--u) * 1.8); overflow: visible; }
  #standings li.me .who::after { margin-left: 0; }
  #standings li.gap { height: calc(var(--u) * 2.6); background: none !important; justify-content: center; display: flex; color: var(--gold); opacity: .5; letter-spacing: .4em; }
`;

/**
 * `root`: the title's menu. `boss`: the boss's name; `levels`: [[id, name]], and `level` the one shown first.
 * `back()`: the page is left. `hear(what)`: 'move', 'choose', 'back'.
 */
export function createStandings({ root, boss, levels, level, back, hear = () => {} }) {
  const el = document.createElement('div'); el.id = 'standings';
  el.innerHTML = `<style>${CSS}</style><div class="head">Stats</div><div class="rowc tabs"></div><div class="opts"></div><div class="view"></div>`;
  root.appendChild(el);
  const $ = (s) => el.querySelector(s);
  const TABS = [['you', 'You'], ['badges', 'Badges'], ['rating', 'Ranked'], ['wins', 'Wins'], ['boss', boss]];
  const state = { tab: 'you', when: { wins: 'all', boss: 'day' }, level: levels.some(([l]) => l === level) ? level : levels[0][0], lit: 0, shown: false };
  const data = { player: undefined, mine: null, boards: {}, reading: null, crowns: null, tiers: null, wait: 0.4 };
  const lvls = levels.map(([l]) => l);

  const keyOf = (tab = state.tab) => tab === 'rating' ? 'rating' : tab === 'wins' ? (state.when.wins === 'week' ? 'wins-week' : 'wins') : `boss-${state.level}${state.when.boss === 'all' ? '' : `-${state.when.boss}`}`;
  const valueOf = (key, v) => (key.startsWith('boss-') ? timeOf(v) : n(v));
  /** The rows of choices on the page now: the tabs, then the board's own. */
  const rows = () => state.tab === 'wins' ? ['tabs', 'when'] : state.tab === 'boss' ? ['tabs', 'level', 'when'] : ['tabs'];
  const choicesOf = (row) => row === 'tabs' ? TABS : row === 'level' ? levels : (state.tab === 'wins' ? ['all', 'week'] : ['day', 'week', 'all']).map((w) => [w, WHEN[w]]);
  const chosen = (row) => row === 'tabs' ? state.tab : row === 'level' ? state.level : state.when[state.tab];

  // Reading: who you are and your numbers (once, and again when stale), and each board once.
  const patch = () => window.patch;
  async function readMe() {
    const p = patch();
    if (!p?.leaderboard) { data.player = null; return; }
    data.player = await p.getPlayer().catch(() => null);
    if (!data.player) { data.mine = null; return; }
    const ranks = (k) => p.leaderboard(k, { around: 'me', limit: 1 }).then((b) => b.me ?? null, () => null);
    const [values, rank, crowns, ...bests] = await Promise.all([p.stats().catch(() => ({})), ranks('rating'), crownsOf(lvls).catch(() => null), ...levels.map(([l]) => ranks(`boss-${l}`))]);
    data.crowns = crowns;
    const standing = standingOf({ boss, player: data.player, values: values ?? {}, crowns });
    data.mine = { values: values ?? {}, rank: rank?.rank ?? null, bests: Object.fromEntries(levels.map(([l], i) => [l, bests[i]])), standing };
    // (a badge won since they were last counted lights over whatever is on screen)
    showWon(standing.fresh, { wait: data.wait }); data.wait = 0.4;
  }
  function readBoard(key) {
    const p = patch();
    if (key in data.boards || !p?.leaderboard) return;
    data.boards[key] = null;
    // (the numerals of everyone's rank, from the first hundred ratings, once for every board)
    data.tiers ??= key === 'rating' ? null : p.leaderboard('rating', { limit: 100 }).then((b) => new Map((b?.entries ?? []).map((e) => [e.player?.id, rankOf(e.value)])), () => new Map());
    Promise.all([p.leaderboard(key, { limit: 10 }), Promise.all([data.reading, data.tiers]).then(([, tiers]) => { if (tiers) data.tiersNow = tiers; return data.player ? p.leaderboard(key, { around: 'me', limit: 1 }).catch(() => null) : null; })])
      .then(([top, me]) => { data.boards[key] = { entries: top?.entries ?? [], me: me?.me ?? null }; }, () => { data.boards[key] = { entries: [], me: null }; })
      .finally(() => { if (state.shown && keyOf() === key) drawView(); });
  }
  function read() {
    data.reading ??= readMe().catch(() => { data.player = null; }).finally(() => { if (state.shown) drawView(); });
    if (state.tab !== 'you' && state.tab !== 'badges') readBoard(keyOf());
  }

  // Drawing.
  function drawRows() {
    const r = rows();
    state.lit = clamp(state.lit, 0, r.length - 1);
    const strip = (row, i) => `<div class="rowc${state.lit === i ? ' lit' : ''}" data-row="${row}">${choicesOf(row).map(([id, name]) => `<button class="t${chosen(row) === id ? ' at' : ''}" data-id="${id}">${esc(name)}</button>`).join('')}</div>`;
    $('.tabs').outerHTML = strip('tabs', 0).replace('class="rowc', 'class="rowc tabs');
    $('.opts').innerHTML = r.slice(1).map((row, i) => strip(row, i + 1)).join('');
  }
  const face = (p) => {
    const name = p?.name ?? p?.handle ?? '?', h = [...name].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7);
    return `<span class="face" style="--h:${h}">${p?.picture ? `<img src="${esc(p.picture)}" alt="">` : esc(name.trim()[0]?.toUpperCase() ?? '?')}</span>`;
  };
  /** The crown that whoever is first on a board holds while it lasts: today's or this week's quickest, this week's most wins. */
  const heldOf = (key) => (/^boss-.*-day$/.test(key) ? ['dayCrown', 'Crown held today'] : /^boss-.*-week$/.test(key) ? ['weekCrown', 'Crown held this week'] : key === 'wins-week' ? ['duelCrown', 'Crown held this week'] : null);
  const entry = (e, key, i, me, counts) => {
    const id = e.player?.id, held = e.rank === 1 ? heldOf(key) : null, tier = key === 'rating' ? rankOf(e.value) : data.tiersNow?.get(id), crowns = counts?.get(id) ?? 0;
    return `<li class="in${e.rank <= 3 ? ` r${e.rank}` : ''}${me ? ' me' : ''}" style="--i:${i}"><span class="pos">${e.rank}</span>${face(e.player)}<span class="who">${held ? emblem(held[0], { cls: 'held', width: 1.6, label: held[1] }) : ''}<span class="nm">${esc(e.player?.name ?? e.player?.handle ?? 'A wizard')}</span>${tier ? `<span class="tier" title="Rank">${tier}</span>` : ''}${crowns ? `<span class="crowns" title="Daily crowns this week">${emblem('dayCrown', { width: 2 })}×${crowns}</span>` : ''}</span><span class="val">${valueOf(key, e.value)}</span></li>`;
  };
  function drawBoard(view) {
    const key = keyOf(), b = data.boards[key];
    if (!b) { view.innerHTML = '<div class="quiet">Reading</div>'; return; }
    if (!b.entries.length) { view.innerHTML = '<div class="quiet">Nobody yet</div>'; return; }
    const myId = b.me?.player?.id ?? null, inTop = b.entries.some((e) => e.player?.id === myId);
    const counts = crownCounts(data.crowns);
    view.innerHTML = `<ol>${b.entries.map((e, i) => entry(e, key, i, e.player?.id === myId, counts)).join('')}${b.me && !inTop ? `<li class="gap in" style="--i:10">&middot; &middot; &middot;</li>${entry(b.me, key, 11, true, counts)}` : ''}</ol>`;
  }
  function drawYou(view) {
    if (data.player === undefined) { view.innerHTML = '<div class="quiet">Reading</div>'; return; }
    if (!data.player) { view.innerHTML = '<div class="quiet">Sign in and your duels are kept<button class="go at" data-act="signin">Sign in</button></div>'; return; }
    const v = data.mine?.values ?? {}, won = v.matches > 0 ? `${Math.round((100 * (v.wins ?? 0)) / v.matches)}%` : '-';
    const earned = data.mine?.standing?.earned ?? [];
    const tile = (big, small, i) => `<div class="tile in" style="--i:${i}"><b>${big}</b><small>${small}</small></div>`;
    view.innerHTML = `<div class="you">
      <div class="hero in"><div class="big rating"><b data-count="${v.rating ?? ''}">${v.rating != null ? n(v.rating) : '-'}</b><small>Rating</small></div>${data.mine?.rank ? `<div class="big rank"><b>#${data.mine.rank}</b><small>Ranked</small></div>` : ''}${earned.length ? `<div class="big won"><div class="row">${earned.slice(0, 5).map((b) => medal(b)).join('')}</div><small>Badges &middot; ${earned.length} of ${data.mine.standing.total}</small></div>` : ''}</div>
      <div class="record">${tile(n(v.wins), 'Wins', 1)}${tile(n(v.matches), 'Matches', 2)}${tile(won, 'Won', 3)}${tile(n(v.kills), 'Kills', 4)}${tile(n(v.damage), 'Damage', 5)}</div>
      <div class="halves">
        <section class="in" style="--i:6"><h3>${esc(boss)}</h3>${levels.map(([l, name]) => { const t = v[`boss-${l}`], r = data.mine?.bests?.[l]?.rank; return `<div class="best${t == null ? ' none' : ''}"><span>${esc(name)}</span><b>${t != null ? timeOf(t) : '-:--.-'}</b><i>${r ? `#${r}` : ''}</i></div>`; }).join('')}</section>
        <section class="in" style="--i:7"><h3>Spells</h3>${SPELLS.map((s) => { const thrown = v[`${s.k}-thrown`] ?? 0, hits = Math.min(thrown, v[`${s.k}-hits`] ?? 0), acc = thrown > 0 ? hits / thrown : 0; return `<div class="spell" style="--c:${s.c}"><img src="ui/${s.art}.webp" alt=""><span>${s.name}</span><div><div class="acc"><i style="width:0" data-w="${(100 * acc).toFixed(1)}%"></i></div><div class="of"><span>${thrown > 0 ? `${Math.round(100 * acc)}%` : '-'}</span><span>${n(hits)} / ${n(thrown)}</span></div></div><div class="dmg">${n(v[`${s.k}-damage`])}<small>Damage</small></div></div>`; }).join('')}</section>
      </div></div>`;
    // (the bars run out to their measure, and the rating counts up to itself)
    requestAnimationFrame(() => { for (const i of view.querySelectorAll('.acc i')) i.style.width = i.dataset.w; });
    const big = view.querySelector('[data-count]'), to = Number(big?.dataset.count);
    if (big && to > 0) { const from = Math.max(0, to - 60), t0 = performance.now(); const tick = (now) => { const k = Math.min(1, (now - t0) / 900), e = 1 - (1 - k) ** 3; big.textContent = n(from + (to - from) * e); if (k < 1 && big.isConnected) requestAnimationFrame(tick); }; requestAnimationFrame(tick); }
  }
  function drawBadges(view) {
    if (data.player === undefined) { view.innerHTML = '<div class="quiet">Reading</div>'; return; }
    if (!data.player || !data.mine?.standing) { view.innerHTML = '<div class="quiet">Sign in and your badges are kept<button class="go at" data-act="signin">Sign in</button></div>'; return; }
    const one = (b) => `<div class="b${b.won ? '' : ' locked'}">${medal(b, b.won ? '' : 'dim')}<h4>${esc(b.name)}</h4><p>${esc(b.rule)}</p>${b.won ? `<span class="on">${esc(wonOf(b))}</span>` : `<div class="prog"><div class="bar"><i style="width:0" data-w="${b.need ? Math.min(100, (100 * b.have) / b.need).toFixed(1) : 0}%"></i></div><span>${esc(progressOf(b))}</span></div>`}</div>`;
    view.innerHTML = `<div class="badges">${data.mine.standing.sections.map((sec, i) => `<section class="sec in" style="--i:${i}"><h3>${esc(sec.name)}<i>${esc(sec.note)}</i></h3><div class="three">${sec.badges.map(one).join('')}</div></section>`).join('')}</div>`;
    // (the sliders run out to how far along you are)
    requestAnimationFrame(() => { for (const i of view.querySelectorAll('.bar i')) i.style.width = i.dataset.w; });
  }
  function drawView() { const view = $('.view'); if (state.tab === 'you') drawYou(view); else if (state.tab === 'badges') drawBadges(view); else drawBoard(view); }
  function draw() { drawRows(); drawView(); }

  // Moving about.
  function pick(row, id) {
    if (row === 'tabs') { if (state.tab === id) return; state.tab = id; }
    else if (row === 'level') { if (state.level === id) return; state.level = id; }
    else { if (state.when[state.tab] === id) return; state.when[state.tab] = id; }
    hear('move'); read(); draw();
  }
  function step(by) { const row = rows()[state.lit], list = choicesOf(row).map(([id]) => id), i = list.indexOf(chosen(row)); pick(row, list[(i + by + list.length) % list.length]); }
  function signIn() { hear('choose'); patch()?.getPlayer({ signIn: true }).then(() => { data.reading = null; data.boards = {}; read(); }, () => {}); }
  el.addEventListener('click', (e) => {
    const b = e.target.closest?.('button'); if (!b) return;
    e.stopPropagation();
    if (b.dataset.act === 'signin') { signIn(); return; }
    const row = b.closest('.rowc')?.dataset.row; if (!row) return;
    state.lit = rows().indexOf(row); pick(row, b.dataset.id); drawRows();
  });

  return {
    el,
    get shown() { return state.shown; },
    /** Shows it; `tab` opens it on one. */
    show(tab) { if (tab) state.tab = tab; if (state.shown) return; state.shown = true; state.lit = 0; read(); draw(); void el.offsetWidth; el.classList.add('on'); },
    hide() { if (!state.shown) return; state.shown = false; el.classList.remove('on'); },
    /** What Patch keeps has changed (a match was kept, a time was posted): read again when next shown. */
    stale() { data.reading = null; data.boards = {}; data.tiers = null; if (state.shown) { read(); drawView(); } },
    /** As the game loads: badges counted, quietly, on a device that never has (badges.js, `prime`). */
    prime() { prime(boss, lvls).catch(() => {}); },
    /** After a match or a time is kept: reads what you have again, and lights any badge won by it after `wait` seconds. */
    check(wait = 0.4) { data.wait = wait; data.reading = null; data.boards = {}; data.tiers = null; read(); },
    /** A key (or a pad's, as one): true if it was taken. */
    key(e) {
      if (!state.shown) return false;
      const c = e.code;
      if (c === 'ArrowLeft' || c === 'KeyA') step(-1);
      else if (c === 'ArrowRight' || c === 'KeyD') step(1);
      else if (c === 'ArrowUp' || c === 'KeyW') { state.lit = clamp(state.lit - 1, 0, rows().length - 1); hear('move'); drawRows(); }
      else if (c === 'ArrowDown' || c === 'KeyS') { state.lit = clamp(state.lit + 1, 0, rows().length - 1); hear('move'); drawRows(); }
      else if (c === 'Enter' || c === 'NumpadEnter' || c === 'Space') { if (!e.repeat && (state.tab === 'you' || state.tab === 'badges') && data.player === null) signIn(); }
      else if (c === 'Escape' || c === 'Backspace') { if (!e.repeat) { hear('back'); back(); } }
      else return false;
      return true;
    },
  };
}
