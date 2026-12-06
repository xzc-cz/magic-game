// Two players fight a whole match through Patch's rooms and its sandbox, and what the room's scorekeeper
// (server/room.js) kept of it is read back: the match, each one's wins, kills, hits and damage, their ratings, and the
// Stats and Leaderboard pages. Then A beats Hyperion, and the time is on the boss's boards.
//   npm run build; node tools/serve.mjs dist 5893 (in another terminal)
//   GAME=<the game's id> T1=<a test player's token> T2=<another's> node tools/stats-check.mjs
// The tokens are test players' (pch game sandbox players 2, or make_test_players): they last 15 minutes. The game's
// sandbox must have stats.json as its stats and server/ pushed to it. Headless and muted.
import { mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const here = resolve(fileURLToPath(import.meta.url), '..', '..'), out = resolve(here, 'shots/work');
// (SDK: a file of Patch's page script to use in place of Patch's own, for a local Patch: built by its game host's
// scripts/sdk-cdn.mjs --out; SDK_URL: Patch's own from elsewhere, https://cdn-staging.patch.gg/sdk/v1/patch.js for staging)
const { GAME, T1, T2, SDK, SDK_URL = 'https://cdn.patch.gg/sdk/v1/patch.js' } = process.env, url = process.argv.find((a) => a.startsWith('http')) ?? 'http://localhost:5893/';
if (!GAME || !T1 || !T2) throw new Error('GAME, T1 and T2 are needed');
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
  // (a page on one localhost port calling a local Patch on another needs Chrome's local network permission, which headless can't give)
  ...(SDK ? ['--disable-features=LocalNetworkAccessChecks,BlockInsecurePrivateNetworkRequests'] : [])] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`); };
try {
  const open = async (token, query = '?nopad&dev') => {
    const ctx = await browser.newContext({ viewport: { width: 960, height: 600 } });
    await ctx.addInitScript(([game, t]) => { try { sessionStorage.setItem(`patch:sdk:${game}:test`, JSON.stringify({ token: t })); } catch { /* no storage */ } }, [GAME, token]);
    const p = await ctx.newPage(), problems = [];
    // (Patch's script first, as Patch's own page has it: off Patch the game is told which game it is)
    await p.route((u) => u.origin === new URL(url).origin && (u.pathname === '/' || u.pathname.endsWith('index.html')), async (route) => {
      const r = await route.fetch(), html = (await r.text()).replace('<head>', `<head><script src="${SDK ? '/__patch.js' : SDK_URL}" data-game="${GAME}"></script>`);
      await route.fulfill({ response: r, body: html });
    });
    if (SDK) await p.route((u) => u.pathname === '/__patch.js', (route) => route.fulfill({ contentType: 'text/javascript', body: readFileSync(SDK, 'utf8') }));
    p.on('pageerror', (e) => problems.push('pageerror: ' + e.message.slice(0, 300)));
    p.on('console', (m) => { if (m.type() === 'error' && !/404|GPU stall/.test(m.text())) problems.push(m.text().slice(0, 300)); });
    await p.goto(`${url}${query}`);
    await p.waitForFunction(() => window.lab?.ready, null, { timeout: 120000 });
    return { p, f: p, problems };
  };
  const [A, B] = await Promise.all([open(T1), open(T2)]);
  const until = async (x, fn, ms = 15000, arg = null) => { try { await x.f.waitForFunction(fn, arg, { timeout: ms }); return true; } catch { return false; } };
  check('Patch is here, with rooms', await A.f.evaluate(() => Boolean(window.patch?.rooms) && window.lab.net.available));
  const before = await A.f.evaluate(async () => Object.fromEntries(await Promise.all(['wins', 'matches', 'kills', 'hits', 'damage', 'spark-thrown', 'spark-hits', 'spark-damage'].map(async (k) => [k, (await window.patch.leaderboard(k, { around: 'me', limit: 1 })).me?.value ?? 0]))));
  console.log('A before:', JSON.stringify(before));
  await A.f.evaluate(() => window.lab.net.friend());
  check('A is waiting in a room', await until(A, () => window.lab.net.state.phase === 'waiting', 20000));
  const code = await A.f.evaluate(() => window.lab.net.state.code);
  await B.f.evaluate((c) => window.lab.net.join(c), code);
  check('both are in the duel', (await until(A, () => window.lab.net.state.phase === 'playing', 20000)) && (await until(B, () => window.lab.net.state.phase === 'playing', 20000)));
  for (const x of [A, B]) await x.f.evaluate(() => {
    const L = window.lab, D = L.duel;
    L.setInput(() => ({ move: { x: 0, y: 0 }, walk: false, sprint: false, strafe: false, jump: false, jumpHeld: false, look: { x: 0, y: 0 }, zoom: 0, device: 'keyboard', cast: null, spell: 0, pause: false, any: false }));
    window.face = (down = 0) => { const y = D.you.feet, f = D.foe.feet, dx = f.x - y.x, dz = f.z - y.z, d = Math.hypot(dx, dz); L.walker.yaw = Math.atan2(dx, dz); L.walker.pitch = Math.atan2(0.5 + (y.y - f.y), d) + 0.05 + down; };
  });
  // Three rounds, all A's: B is brought low at the start of each, and A's lightning finishes it (a tap, again until it lands)
  // (FORFEIT=1: one round, then B leaves, and the match is A's by forfeit: rated as any other)
  for (let round = 1; round <= (process.env.FORFEIT ? 1 : 3); round++) {
    check(`round ${round} begins on both`, (await until(A, (n) => window.lab.duel.game.phase === 'fight' && window.lab.duel.game.round === n, 20000, round)) && (await until(B, (n) => window.lab.duel.game.phase === 'fight' && window.lab.duel.game.round === n, 20000, round)));
    await B.f.evaluate(() => { window.lab.duel.you.hp = 14; });
    for (let k = 0; k < 12; k++) {
      if (await A.f.evaluate(() => window.lab.duel.game.phase !== 'fight')) break;
      await A.f.evaluate(() => { window.face(); window.lab.duel.press('bolt', true); });
      await sleep(60);
      await A.f.evaluate(() => window.lab.duel.press('bolt', false));
      await sleep(1250);
    }
    check(`round ${round} is A's, on both`, (await until(A, (n) => window.lab.duel.game.won.you === n, 6000, round)) && (await until(B, (n) => window.lab.duel.game.won.foe === n, 6000, round)));
  }
  if (process.env.FORFEIT) {
    // (A's page leaves the room as its rival does, so the scorekeeper's word reaches nobody: the record is read from
    // A's stats, once Patch has given up B's seat, up to half a minute for a tab shut without a word)
    const was = await A.f.evaluate(() => window.patch.stats());
    await sleep(1500);
    await B.p.context().close();
    let now = was;
    for (let k = 0; k < 20 && (now.wins ?? 0) === (was.wins ?? 0); k++) { await sleep(3000); now = await A.f.evaluate(() => window.patch.stats()); }
    check("B left mid-match: the match is A's by forfeit", now.wins === (was.wins ?? 0) + 1 && now.matches === (was.matches ?? 0) + 1, `wins ${was.wins ?? 0} → ${now.wins}`);
    check("A's rating went up for it", now.rating > (was.rating ?? 1000), `${was.rating ?? 1000} → ${now.rating}`);
    check('no errors on A', A.problems.length === 0, A.problems.slice(0, 4).join(' || '));
    await browser.close();
    console.log(fails ? `${fails} failed` : 'all passed');
    process.exit(fails ? 1 : 0);
  }
  check('the scorekeeper says it kept the match, to both', (await until(A, () => window.lab.kept, 15000)) && (await until(B, () => window.lab.kept, 15000)), JSON.stringify(await A.f.evaluate(() => window.lab.kept ?? null)));
  // (their ratings as Patch moved them: A's up as B's down, by the same, and said under who won)
  const rated = await A.f.evaluate(() => { const r = window.lab.kept?.rated ?? {}, me = window.lab.net.room?.me?.id ?? Object.keys(r)[0]; return { mine: r[me] ?? null, all: Object.values(r), said: window.lab.duel.game.rated }; });
  const [ra, rb] = rated.all.sort((x, y) => y[0] - x[0]);
  check("A's rating went up as much as B's went down", Boolean(ra && rb && ra[1] > 0 && ra[1] === -rb[1] && rated.mine?.[1] === ra[1]), JSON.stringify(rated.all));
  check('the match end says the rating', /^Rating \d+ \(\+\d+\)$/.test(rated.said ?? ''), rated.said);
  if (await until(A, () => window.lab.duel.game.phase === 'done', 6000)) { await sleep(400); await A.p.screenshot({ path: resolve(out, 'rated.png') }); }
  // (a board can be 15 seconds behind)
  let after = before;
  for (let k = 0; k < 10 && after.matches === before.matches; k++) {
    await sleep(3000);
    after = await A.f.evaluate(async () => Object.fromEntries(await Promise.all(['wins', 'matches', 'kills', 'hits', 'damage', 'spark-thrown', 'spark-hits', 'spark-damage'].map(async (key) => [key, (await window.patch.leaderboard(key, { around: 'me', limit: 1 })).me?.value ?? 0]))));
  }
  console.log('A after: ', JSON.stringify(after));
  check('A has a win, a match and three kills more', after.wins === before.wins + 1 && after.matches === before.matches + 1 && after.kills === before.kills + 3);
  check('A has hits and damage more', after.hits >= before.hits + 3 && after.damage >= before.damage + 24, `hits +${after.hits - before.hits}, damage +${after.damage - before.damage}`);
  check("A's lightning: as many hits as all hits, no more hits than thrown, and its damage all the damage", after['spark-hits'] - before['spark-hits'] === after.hits - before.hits && after['spark-thrown'] - before['spark-thrown'] >= after['spark-hits'] - before['spark-hits'] && after['spark-damage'] - before['spark-damage'] === after.damage - before.damage, `thrown +${after['spark-thrown'] - before['spark-thrown']}, hits +${after['spark-hits'] - before['spark-hits']}, damage +${after['spark-damage'] - before['spark-damage']}`);
  // the Stats page, back at the title
  // (a tab of its own: this one, opened again, would go back into the room it was in)
  const problemsA = A.problems;
  await A.p.context().close(); await B.p.context().close();
  const C = await open(T1);
  check('the title offers Stats', await until(C, () => document.querySelector('#lobby button[data-do=stats]') && !document.querySelector('#lobby').hidden, 8000));
  await C.f.evaluate(() => document.querySelector('#lobby button[data-do=stats]').click());
  check('the Stats page shows them', await until(C, () => /Accuracy/.test(document.querySelector('#lobby .body')?.textContent ?? ''), 15000), await C.f.evaluate(() => document.querySelector('#lobby .body')?.innerText.replace(/\s+/g, ' ').slice(0, 420)));
  await sleep(600); await C.p.screenshot({ path: resolve(out, 'stats.png') });
  await C.f.evaluate(() => document.querySelector('#lobby button[data-do=board]').click());
  check('the Leaderboard has A on it', await until(C, () => /Test 1/.test(document.querySelector('#lobby .body')?.textContent ?? ''), 15000), await C.f.evaluate(() => document.querySelector('#lobby .body')?.innerText.replace(/\s+/g, ' ').slice(0, 200)));
  await sleep(600); await C.p.screenshot({ path: resolve(out, 'board.png') });
  check('the Stats page has the rating and rank', await C.f.evaluate(() => true) && (await (async () => { await C.f.evaluate(() => document.querySelector('#lobby button[data-do=stats]')?.click()); return until(C, () => /Rating/.test(document.querySelector('#lobby .body')?.textContent ?? '') && /Ranked/.test(document.querySelector('#lobby .body')?.textContent ?? ''), 8000); })()), await C.f.evaluate(() => document.querySelector('#lobby .body')?.innerText.replace(/\s+/g, ' ').slice(0, 120)));
  // A beats Hyperion on Easy, fairly: the fight begun, the clock at 83.4 s, and one blow to end him
  const problemsC = C.problems;
  await C.p.context().close();
  const D = await open(T1, '?sandbox&boss&level=easy&nopad&dev');
  await D.f.evaluate(() => { const L = window.lab; L.begin(); L.bossHud.meet(); L.fought = 83.4; L.bossHud.hit(1e6, 'constellation', new L.THREE.Vector3()); L.step(1 / 60, 2); });
  check('he is beaten, in 1:23', await until(D, () => window.lab.wonIn > 83 && window.lab.wonIn < 84, 8000), String(await D.f.evaluate(() => window.lab.wonIn)));
  let times = {};
  for (let k = 0; k < 10 && !times['boss-easy-day']; k++) { await sleep(800); times = await D.f.evaluate(async () => window.patch.stats()); }
  check('the time is kept for today, this week and all time', times['boss-easy'] === 83.4 && times['boss-easy-week'] === 83.4 && times['boss-easy-day'] === 83.4, JSON.stringify(Object.fromEntries(Object.entries(times).filter(([k]) => k.startsWith('boss')))));
  await D.p.context().close();
  // ...and on the boss's board, at the title
  const E = await open(T1);
  await until(E, () => document.querySelector('#lobby button[data-do=stats]'), 8000);
  await E.f.evaluate(() => document.querySelector('#lobby button[data-do=stats]').click());
  check('the Stats page has the best time', await until(E, () => /1:23\.4/.test(document.querySelector('#lobby .body')?.textContent ?? ''), 15000), await E.f.evaluate(() => document.querySelector('#lobby .body')?.innerText.replace(/\s+/g, ' ').slice(0, 160)));
  await sleep(500); await E.p.screenshot({ path: resolve(out, 'stats-boss.png') });
  await E.f.evaluate(() => document.querySelector('#lobby button[data-do=board]').click());
  const press = (what) => E.f.evaluate((w) => document.querySelector(`#lobby button[data-do=${w}]`).click(), what);
  const body = () => E.f.evaluate(() => document.querySelector('#lobby').innerText.replace(/\s+/g, ' '));
  for (let k = 0; k < 3 && !/Board\s*Hyperion/.test(await body()); k++) await press('boardkind');
  for (let k = 0; k < 3 && !/Level\s*Easy/.test(await body()); k++) await press('boardlevel');
  check("Hyperion's board for today has the time", await until(E, () => /Test 1 · 1:23\.4/.test(document.querySelector('#lobby .body')?.textContent ?? ''), 10000), (await body()).slice(0, 200));
  await sleep(500); await E.p.screenshot({ path: resolve(out, 'board-boss.png') });
  for (const w of ['This week', 'All time']) {
    await press('boardwhen');
    check(`and ${w.toLowerCase()}'s`, new RegExp(`When\\s*${w}`).test(await body()) && (await until(E, () => /Test 1 · 1:23\.4/.test(document.querySelector('#lobby .body')?.textContent ?? ''), 10000)), (await body()).slice(0, 160));
  }
  for (const [n, x] of [['A', { problems: problemsA }], ['B', B], ['A at the title', { problems: problemsC }], ['the boss', D], ['the boss boards', E]]) check(`no errors on ${n}`, x.problems.length === 0, x.problems.slice(0, 4).join(' || '));
} finally { await browser.close(); }
console.log(fails ? `${fails} failed` : 'all passed');
process.exit(fails ? 1 : 0);
