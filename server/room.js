// The duel's scorekeeper, run by Patch in every room (room code). The two pages fight the duel themselves and each
// says, as a round ends, how the match stands as it saw it (duel.js, `report`). This hears both (`overhear`: it
// changes nothing of what passes between them) and, when a match is decided and the two tell the same story of it,
// records it: who won, and what each did. Where they tell different stories nothing is recorded, so a page that lies
// can spoil a match's record and cannot better its own.
//
// Kept for each player (stats.json): wins, matches, kills (rounds won), hits, damage, reflects (fire sent back), and
// for each spell how many were thrown, how many landed and what they took. And the rating: Patch moves it from 1000 by
// who won each match recorded here (`keep: "rating"`), a forfeit too, so it is never written. A player who is not signed in to Patch
// has no stats (Patch leaves a guest out of a record): the other player's are kept all the same.

/** The spells, in the order a page counts them (duel.js, SPELLS): three numbers each, thrown, landed, damage. */
const SPELLS = ['fire', 'spark', 'blast', 'frost'], PARTS = ['thrown', 'hits', 'damage'];
/** The most a match can honestly hold: rounds to win it, a wizard's life, and so the most of any one number. */
const ROUNDS = 3, LIFE = 100, MOST_ROUNDS = ROUNDS * 2 - 1, MOST = [2000, 400, LIFE * MOST_ROUNDS * 2];
const whole = (v, most) => Math.min(most, Math.max(0, Math.round(Number(v) || 0)));
const counts = (list) => Array.from({ length: SPELLS.length * 3 }, (_, i) => whole(list?.[i], MOST[i % 3]));
/** What a page said, kept to what could be so. */
const read = (m) => ({
  id: whole(m.id, 1e6), n: whole(m.n, MOST_ROUNDS), done: m.done ? 1 : 0, set: typeof m.set === 'string' ? m.set.slice(0, 24) : '',
  won: [whole(m.won?.[0], ROUNDS), whole(m.won?.[1], ROUNDS)], me: counts(m.me), took: counts(m.took), rf: [whole(m.rf?.[0], 200), whole(m.rf?.[1], 200)],
});
/** Whether two pages tell the same story of the match so far: the same match, and each one's rounds the other's lost. */
const agree = (a, b) => a.id === b.id && a.won[0] === b.won[1] && a.won[1] === b.won[0];
/** What a player did, by what they say and what the other says was done to them: the lesser, so neither can add to it alone. */
const did = (mine, theirs) => ({ n: mine.me.map((v, i) => Math.min(v, theirs.took[i])), reflects: Math.min(mine.rf[0], theirs.rf[1]) });

async function keep(room, a, b, ra, rb, forfeit = false) {
  // (a: the winner, b: the loser; `forfeit`: the loser left before it was decided)
  const stats = { wins: { [a.id]: 1 }, 'wins-week': { [a.id]: 1 }, matches: {}, kills: {}, hits: {}, damage: {}, reflects: {} };
  for (const s of SPELLS) for (const p of PARTS) stats[`${s}-${p}`] = {};
  const players = [[a, ra, rb, 1], [b, rb, ra, 2]].map(([p, mine, theirs, place]) => {
    const d = did(mine, theirs), sum = (part) => SPELLS.reduce((t, _, i) => t + d.n[i * 3 + part], 0);
    stats.matches[p.id] = 1; stats.kills[p.id] = mine.won[0]; stats.hits[p.id] = sum(1); stats.damage[p.id] = sum(2); stats.reflects[p.id] = d.reflects;
    SPELLS.forEach((s, i) => PARTS.forEach((part, k) => { stats[`${s}-${part}`][p.id] = d.n[i * 3 + k]; }));
    return { id: p.id, place, data: { rounds: mine.won[0], spells: d.n, reflects: d.reflects } };
  });
  try {
    const result = await room.record({ stats, match: { players, data: { set: ra.set, rounds: [ra.won[0], rb.won[0]], forfeit: forfeit ? 1 : 0 } } });
    console.log('recorded', result?.match, `${a.name} ${ra.won[0]}-${rb.won[0]} ${b.name}`, forfeit ? 'forfeit' : '');
    // (each player's rating as Patch moved it, and by how much: theirs to see under who won)
    const rated = Object.fromEntries((result?.stats ?? []).filter((s) => s.key === 'rating').map((s) => [s.player, [s.value, s.change ?? 0]]));
    room.send({ k: 'rec', winner: a.id, rounds: [ra.won[0], rb.won[0]], forfeit: forfeit ? 1 : 0, rated });
  } catch (e) { console.log('not recorded', e?.code ?? '', e?.message ?? String(e)); }
}

/** @type {import("@patchgg/game").RoomCode} */
export default {
  async overhear(room, player, m) {
    if (!m || m.k !== 'R') return;
    const said = (await room.store.get('said')) ?? {};
    const r = read(m);
    // (a match already recorded is not recorded again, whatever is said of it after)
    if (said.kept === r.id) return;
    said[player.id] = r;
    const other = room.players.find((p) => p.id !== player.id), theirs = other ? said[other.id] : null;
    if (other && theirs && r.done && theirs.done && agree(r, theirs) && Math.max(r.won[0], r.won[1]) >= ROUNDS && r.won[0] !== r.won[1]) {
      const [a, b, ra, rb] = r.won[0] > r.won[1] ? [player, other, r, theirs] : [other, player, theirs, r];
      await room.store.set('said', { kept: r.id });
      await keep(room, a, b, ra, rb);
      return;
    }
    await room.store.set('said', said);
  },
  // Leaving a match that has begun in earnest (a round of it fought, as both say) loses it.
  async leave(room, player) {
    const said = (await room.store.get('said')) ?? {};
    const stayed = room.players.find((p) => p.id !== player.id), rs = stayed ? said[stayed.id] : null, rl = said[player.id];
    await room.store.set('said', {});
    if (!stayed || !rs || !rl || said.kept === rs.id || !agree(rs, rl) || rs.n < 1 || rs.done) return;
    await keep(room, stayed, player, rs, rl, true);
  },
};
