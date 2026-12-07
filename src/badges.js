// Badges: what the Stats page lights, and the moment one is won. Patch keeps stats, not badges, so the game decides
// them here, from what Patch keeps:
//   ranks, spells and milestones   from your stats (patch.stats): a rating past a line, so many hits with a spell;
//   crowns                         from the first place on boards that have closed: each of the last seven days'
//                                  boards of the quickest wins over the boss, last week's, and last week's of wins.
// A closed board never changes, so each is read once and its first kept on this device. What you have won is kept on
// this device too, with the day it was first seen: a badge stays lit (a rating can fall back under a rank's line), and
// is shown being won once. The first time badges are counted on a device they are kept without being shown, and
// that is done as the game loads (`prime`), so whatever is won in play after that is shown, Stats opened or not.
//
// The medallions are the spells' own (public/ui), or the plain one (ui/medal.webp) with a numeral or an emblem drawn
// over it in the HUD's line work.

const dot = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
const CROWN = 'M-8.4 4.6L-9.6 -5.4L-4.4 -1L0 -7.8L4.4 -1L9.6 -5.4L8.4 4.6Z M-8.4 7.6H8.4';
/** Emblems for the plain medallion: line work and dots in a square of 28 with its middle at 0, 0. */
export const EMBLEMS = {
  dayCrown: { line: CROWN, fill: dot(0, -11, 1.4) },
  weekCrown: { line: CROWN, fill: [-6, -4, -2, 0, 2, 4, 6].map((x) => dot(x, 11, 0.8)).join('') },
  duelCrown: { line: `${CROWN} M-11 -11L-6.6 -6.6 M11 -11L6.6 -6.6`, fill: dot(-11.4, -11.4, 1.2) + dot(11.4, -11.4, 1.2) },
  staves: { line: 'M-8.6 8.6L8.6 -8.6 M8.6 8.6L-8.6 -8.6 M-10.4 6.8L-6.8 10.4 M10.4 6.8L6.8 10.4', fill: dot(9.6, -9.6, 1.7) + dot(-9.6, -9.6, 1.7) },
};
/** An emblem as a little drawing of its own (a crown beside a name, under a time). */
export const emblem = (k, { cls = '', width = 1.3, label = '' } = {}) => `<svg class="${cls}" viewBox="-14 -14 28 28" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}><path d="${EMBLEMS[k].line}" fill="none" stroke="#f4dca6" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"/><path d="${EMBLEMS[k].fill}" fill="#f4dca6"/></svg>`;

/** The ranks a rating reaches, as the rounds are written: [from, numeral, name]. */
export const RANKS = [[-Infinity, 'I', 'Apprentice'], [1000, 'II', 'Adept'], [1150, 'III', 'Magus'], [1300, 'IV', 'Archmage']];
export const rankOf = (rating) => (rating == null ? null : RANKS.filter(([at]) => rating >= at).pop()[1]);

const n = (v) => Math.round(v ?? 0).toLocaleString('en');
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** A day kept as 2026-12-06, as it is written: Dec 6. */
export const dayOf = (iso) => { const [, m, d] = String(iso).split('-').map(Number); return m && d ? `${MONTHS[m - 1]} ${d}` : ''; };
/** Patch's periods are UTC's: a day as 2026-12-06, a week as 2026-W49 (ISO). */
const dayAt = (t) => new Date(t).toISOString().slice(0, 10);
function weekAt(t) {
  const d = new Date(t); d.setUTCHours(0, 0, 0, 0); d.setUTCDate(d.getUTCDate() + 3 - ((d.getUTCDay() + 6) % 7));
  const y = d.getUTCFullYear(), w = 1 + Math.round((d - Date.UTC(y, 0, 4)) / 864e5 / 7 - 3 + ((new Date(Date.UTC(y, 0, 4)).getUTCDay() + 6) % 7) / 7);
  return `${y}-W${String(w).padStart(2, '0')}`;
}
const DAY = 864e5, LOOK = 7;

/**
 * The badges, by section. Each says how it is won: `stat` and `need` (a stat reaching a number), `have(values)` for
 * anything else, or `crown` (a first place on closed boards). `art` is a spell's medallion, else the plain one with
 * `num` or `emblem`.
 */
export function badgesOf(boss) {
  return [
    { name: 'Crowns', note: 'first when the day or week ends', badges: [
      { key: 'day-crown', name: 'Daily Crown', rule: `Fastest over ${boss}, on a day.`, emblem: 'dayCrown', crown: 'day' },
      { key: 'week-crown', name: 'Weekly Crown', rule: `Fastest over ${boss}, in a week.`, emblem: 'weekCrown', crown: 'week' },
      { key: 'duel-crown', name: 'Duel Crown', rule: 'Most duels won in a week.', emblem: 'duelCrown', crown: 'duel' },
    ] },
    { name: 'Ranks', note: 'the highest your rating has reached', badges: [
      { key: 'adept', name: 'Adept', rule: 'A rating of 1,000.', num: 'II', stat: 'rating', from: 900, need: 1000 },
      { key: 'magus', name: 'Magus', rule: 'A rating of 1,150.', num: 'III', stat: 'rating', from: 1000, need: 1150 },
      { key: 'archmage', name: 'Archmage', rule: 'A rating of 1,300.', num: 'IV', stat: 'rating', from: 1150, need: 1300 },
    ] },
    { name: 'Spells', note: 'throws that landed', badges: [
      { key: 'storm-caller', name: 'Storm Caller', rule: '500 lightning hits.', art: 'lightning', stat: 'spark-hits', need: 500 },
      { key: 'pyromancer', name: 'Pyromancer', rule: '300 fire hits.', art: '1', stat: 'fire-hits', need: 300 },
      { key: 'frostbinder', name: 'Frostbinder', rule: '300 frost hits.', art: '2', stat: 'frost-hits', need: 300 },
    ] },
    { name: `${boss} and duels`, note: 'firsts and milestones', badges: [
      { key: 'sunbreaker', name: 'Sunbreaker', rule: `Beat ${boss} on Hard.`, art: '11', have: (v) => v['boss-hard'] != null },
      { key: 'duelist', name: 'Duelist', rule: '50 duels won.', emblem: 'staves', stat: 'wins', need: 50 },
      { key: 'mirror-mage', name: 'Mirror Mage', rule: 'Fire sent back 100 times.', art: 'ward', stat: 'reflects', need: 100 },
    ] },
  ];
}

/** A medallion: the spell's, or the plain one with its numeral or emblem. */
export const medal = (b, cls = '') => `<span class="smm${cls ? ` ${cls}` : ''}"><img src="ui/${b.art ?? 'medal'}.webp" alt="">${b.emblem ? emblem(b.emblem) : ''}${b.num ? `<span class="num">${b.num}</span>` : ''}</span>`;
/** How a medallion sits, wherever it is drawn: its width is the element's, a numeral's size is `--num`. */
export const MEDAL_CSS = `
  .smm { position: relative; display: inline-block; flex: none; aspect-ratio: 1; }
  .smm img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; filter: drop-shadow(0 .3vh .8vh rgba(6,4,16,.8)); }
  .smm svg { position: absolute; left: 22%; top: 23.6%; width: 56%; height: 56%; overflow: visible; filter: drop-shadow(0 0 .5vh rgba(255,200,110,.55)); }
  .smm .num { position: absolute; left: 22%; top: 23.6%; width: 56%; height: 56%; display: flex; align-items: center; justify-content: center; font-size: var(--num, 2vh); font-weight: 700; letter-spacing: .04em; color: #f1d9a4; text-shadow: 0 0 1vh rgba(255,200,110,.45); }
  .smm.dim { opacity: .5; filter: grayscale(.85) brightness(.7); }
`;

// Kept on this device.
const read = (k, or) => { try { return JSON.parse(localStorage.getItem(k) ?? 'null') ?? or; } catch { return or; } };
const keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* nowhere to keep it */ } };
const CROWNS_AT = 'small-magic.crowns', WON_AT = (id) => `small-magic.badges.${id}`, UNSEEN_AT = (id) => `small-magic.unseen.${id}`;

/**
 * Who was first on the boards that have closed: `{ days: { '2026-12-05': { easy: id, ... } }, week: { easy, ..., duel } }`
 * for the last seven days and last week. Read from Patch once each, as a guest (one copy for everyone), and kept.
 */
export async function crownsOf(levels, now = Date.now()) {
  const p = window.patch;
  const kept = read(CROWNS_AT, {}), days = Array.from({ length: LOOK }, (_, i) => dayAt(now - (i + 1) * DAY)), week = weekAt(now - LOOK * DAY);
  const first = (key, period) => p.leaderboard(key, { period, limit: 1 }).then((b) => b?.entries?.[0]?.player?.id ?? null);
  const want = [...days.map((d) => [d, levels.map((l) => [l, `boss-${l}-day`])]), [week, [...levels.map((l) => [l, `boss-${l}-week`]), ['duel', 'wins-week']]]];
  await Promise.all(want.filter(([period]) => !kept[period]).map(async ([period, keys]) => {
    try { kept[period] = Object.fromEntries(await Promise.all(keys.map(async ([k, key]) => [k, await first(key, period)]))); } catch { /* read again next time */ }
  }));
  const held = Object.fromEntries([...days, week].filter((k) => kept[k]).map((k) => [k, kept[k]]));
  keep(CROWNS_AT, held);
  return { days: Object.fromEntries(days.filter((d) => held[d]).map((d) => [d, held[d]])), week: held[week] ?? null };
}
/** How many daily crowns each player won in the last seven days, by id. */
export function crownCounts(crowns) {
  const by = new Map();
  for (const day of Object.values(crowns?.days ?? {})) for (const id of new Set(Object.values(day))) if (id) by.set(id, (by.get(id) ?? 0) + 1);
  return by;
}

/** Badges won but not yet shown being won (the page was left first), as `standingOf` gives them. */
function unseenOf(boss, id) {
  const won = read(WON_AT(id), {}), keys = read(UNSEEN_AT(id), []);
  return badgesOf(boss).flatMap((s) => s.badges).filter((b) => keys.includes(b.key) && won[b.key]).map((b) => ({ ...b, won: won[b.key], owner: id }));
}

/**
 * Counts a signed-in player's badges once on a device that has never counted them, as the game loads, keeping
 * what they already have without showing it: then a badge won in play is shown even if Stats was never opened.
 * A device that has counted them already reads nothing.
 */
export async function prime(boss, levels) {
  const p = window.patch, player = await p?.getPlayer?.().catch(() => null);
  if (!player?.id) return;
  if (read(WON_AT(player.id), null) !== null) { showWon(unseenOf(boss, player.id), { wait: 1.5 }); return; }
  const [values, crowns] = await Promise.all([p.stats().catch(() => null), crownsOf(levels).catch(() => null)]);
  if (values) standingOf({ boss, player, values, crowns });
}

/**
 * Your badges as they stand: each of `badgesOf` with `won` (the day, or false), `have`/`need` for how far along, and
 * `count` for crowns. `fresh`: those won since badges were last counted on this device, and any won before that have
 * not been shown yet (they stay unseen until their moment has been shown).
 */
export function standingOf({ boss, player, values = {}, crowns = null, now = Date.now() }) {
  // (the day a badge was won is the player's own, not UTC's)
  const at = WON_AT(player.id), first = read(at, null) === null, won = read(at, {}), today = new Date(now).toLocaleDateString('en-CA'), fresh = [];
  const counts = {
    day: Object.values(crowns?.days ?? {}).filter((d) => Object.values(d).includes(player.id)).length,
    week: Object.entries(crowns?.week ?? {}).some(([k, id]) => k !== 'duel' && id === player.id) ? 1 : 0,
    duel: crowns?.week?.duel === player.id ? 1 : 0,
  };
  const sections = badgesOf(boss).map((s) => ({
    ...s,
    badges: s.badges.map((b) => {
      const have = b.stat ? values[b.stat] ?? 0 : 0, count = b.crown ? counts[b.crown] : 0;
      const met = b.crown ? count > 0 : b.have ? b.have(values) : have >= b.need;
      if (met && !won[b.key]) { won[b.key] = today; if (!first) fresh.push(b.key); }
      return { ...b, won: won[b.key] ?? false, have, count };
    }),
  }));
  keep(at, won);
  const unseen = [...new Set([...read(UNSEEN_AT(player.id), []), ...fresh])].filter((k) => won[k]);
  keep(UNSEEN_AT(player.id), unseen);
  const all = sections.flatMap((s) => s.badges);
  return { sections, earned: all.filter((b) => b.won).sort((a, b) => (a.won < b.won ? 1 : -1)), total: all.length, fresh: all.filter((b) => unseen.includes(b.key)).map((b) => ({ ...b, owner: player.id })) };
}
/** How far along a badge is, 0 to 1: a rank from the rank before it. */
export const shareOf = (b) => (b.need ? Math.max(0, Math.min(1, ((b.have ?? 0) - (b.from ?? 0)) / (b.need - (b.from ?? 0)))) : 0);
/** What a badge still wants, written under its slider. */
export const progressOf = (b) => (b.need ? `${n(Math.min(b.have, b.need))} / ${n(b.need)}` : 'Not yet');
/** What is written under a won badge: the day, and for crowns how many this week. */
export const wonOf = (b) => (b.crown === 'day' && b.count > 1 ? `×${b.count} this week` : dayOf(b.won));

// A badge won: its medallion lights over whatever is on screen, its name and why come up under it, then NEW, and it
// goes. Several won at once come up together, side by side. It takes no input, so play goes on under it. A badge
// stays unseen until its moment has been shown, so a page left first shows it next time (`prime`).
const WON_CSS = `
  #badge-won { position: fixed; inset: 0; z-index: 60; pointer-events: none; font-family: 'Palatino Linotype', 'Book Antiqua', Palatino, Georgia, serif; --u: min(1vh, .62vw); animation: bw-out .6s ease 6.4s both; }
  #badge-won .veil { position: absolute; inset: 0; background: radial-gradient(ellipse at 50% 46%, rgba(10,7,22,.8), rgba(10,7,22,.94) 78%); animation: bw-fade .9s ease both; }
  #badge-won .glow { position: absolute; left: 50%; top: 38%; width: calc(var(--u) * 56); height: calc(var(--u) * 56); margin: calc(var(--u) * -28) 0 0 calc(var(--u) * -28); border-radius: 50%; background: radial-gradient(circle, rgba(255,210,130,.32), rgba(255,200,110,0) 62%); animation: bw-fade 1.2s ease .4s both, bw-breathe 3.2s ease-in-out 1.6s infinite; }
  #badge-won .smm { position: absolute; left: 50%; top: 38%; width: calc(var(--u) * 32); margin: calc(var(--u) * -16) 0 0 calc(var(--u) * -16); --num: calc(var(--u) * 9); animation: bw-medal 1.2s cubic-bezier(.2,.7,.2,1) .4s both; }
  #badge-won .name, #badge-won .why, #badge-won .fresh { position: absolute; left: 0; right: 0; text-align: center; text-transform: uppercase; text-shadow: 0 2px 14px rgba(6,4,16,.85); }
  #badge-won .name { top: 62%; font-size: calc(var(--u) * 6.6); letter-spacing: .2em; text-indent: .2em; color: #f1d9a4; animation: bw-rise .6s cubic-bezier(.2,.7,.2,1) 1.3s both; }
  #badge-won .why { top: 73%; font-size: calc(var(--u) * 2.6); letter-spacing: .3em; text-indent: .3em; color: #f6ead0; opacity: .8; animation: bw-rise .6s cubic-bezier(.2,.7,.2,1) 1.7s both; }
  #badge-won .fresh { top: 81%; animation: bw-fade .5s ease 2.3s both; }
  #badge-won .row { position: absolute; left: 0; right: 0; top: 24%; display: flex; justify-content: center; gap: calc(var(--u) * 5); }
  #badge-won .row figure { margin: 0; width: calc(var(--u) * 22); display: flex; flex-direction: column; align-items: center; gap: calc(var(--u) * 2); }
  #badge-won .row .smm { position: relative; left: auto; top: auto; width: calc(var(--u) * 22); margin: 0; --num: calc(var(--u) * 6.2); }
  #badge-won .row figure:nth-child(2) .smm { animation-delay: .6s; } #badge-won .row figure:nth-child(3) .smm { animation-delay: .8s; } #badge-won .row figure:nth-child(4) .smm { animation-delay: 1s; }
  #badge-won .row figcaption { font-size: calc(var(--u) * 2.5); letter-spacing: .22em; text-indent: .22em; text-transform: uppercase; text-align: center; color: #f6ead0; text-shadow: 0 2px 12px rgba(6,4,16,.85); animation: bw-rise .6s cubic-bezier(.2,.7,.2,1) 1.4s both; }
  #badge-won.many .glow { top: 34%; width: calc(var(--u) * 100); margin-left: calc(var(--u) * -50); background: radial-gradient(closest-side, rgba(255,210,130,.26), rgba(255,200,110,0)); }
  #badge-won .fresh em { display: inline-block; position: relative; padding-left: calc(var(--u) * 3); font-style: normal; font-size: calc(var(--u) * 2.2); letter-spacing: .36em; color: #ffe2a0; text-shadow: 0 0 14px rgba(255,200,110,.55), 0 2px 12px rgba(10,7,22,.9); animation: bw-breathe 3.2s ease-in-out 2.8s infinite; }
  #badge-won .fresh em::before { content: ''; position: absolute; left: 0; top: 50%; width: calc(var(--u) * 1.1); height: calc(var(--u) * 1.1); margin-top: calc(var(--u) * -.7); transform: rotate(45deg); background: #ffe2a0; box-shadow: 0 0 11px 3px rgba(255,200,110,.8); }
  @keyframes bw-fade { from { opacity: 0; } }
  @keyframes bw-out { to { opacity: 0; } }
  @keyframes bw-medal { from { opacity: 0; scale: .92; } 58% { opacity: 1; } }
  @keyframes bw-rise { from { opacity: 0; translate: 0 calc(var(--u) * 2.2); } }
  @keyframes bw-breathe { 50% { opacity: .55; } }
  ${MEDAL_CSS.replaceAll('.smm', '#badge-won .smm')}
`;
const queue = [], WORDS = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];
let showing = null;
/** Shows badges just won, after `wait` seconds (the match's end has its say first). One already on its way is left. */
export function showWon(list, { wait = 0 } = {}) {
  const had = new Set([...queue, ...(showing ?? [])].map((b) => b.key));
  for (const b of list ?? []) if (!had.has(b.key)) { queue.push(b); had.add(b.key); }
  if (!showing && queue.length) { showing = []; setTimeout(next, wait * 1000); }
}
function next() {
  // (all that is waiting, together: up to four side by side)
  const now = queue.splice(0, 4);
  if (!now.length) { showing = null; return; }
  showing = now;
  for (const id of new Set(now.map((b) => b.owner).filter(Boolean))) keep(UNSEEN_AT(id), read(UNSEEN_AT(id), []).filter((k) => !now.some((b) => b.key === k)));
  const el = document.createElement('div'); el.id = 'badge-won';
  const b = now[0], one = now.length === 1;
  if (!one) el.className = 'many';
  el.innerHTML = `<style>${WON_CSS}</style><div class="veil"></div><div class="glow"></div>${one
    ? `${medal(b)}<div class="name">${b.name}</div><div class="why">${b.rule.replace(/\.$/, '')} &middot; ${dayOf(b.won)}</div>`
    : `<div class="row">${now.map((x) => `<figure>${medal(x)}<figcaption>${x.name}</figcaption></figure>`).join('')}</div><div class="name">${WORDS[now.length]} badges</div>`}<div class="fresh"><em>New on your stats</em></div>`;
  document.body.appendChild(el);
  setTimeout(() => { el.remove(); next(); }, 7100);
}
