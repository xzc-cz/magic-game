// Every screen the stats, badges and crowns work touches, as players see it, at three window sizes: for looking at.
// Runs against `pch dev` (window.patch in the sandbox, ?test=1 and ?test=2 as test players). Headless and muted;
// writes shots/all/<screen>-<width>.png.
//   pch dev <project> dist --port 5894 (in another terminal), then: node tools/all-screens.mjs [http://localhost:5894/]
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const here = resolve(fileURLToPath(import.meta.url), '..', '..'), out = resolve(here, 'shots/all');
const url = process.argv.find((a) => a.startsWith('http')) ?? 'http://localhost:5894/';
const SIZES = [[1920, 1080], [1280, 720], [960, 600]];
const only = process.env.ONLY?.split(',');
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const problems = [];
const log = (...a) => console.log(...a);

// Patch's periods, as badges.js has them
const DAY = 864e5, dayAt = (t) => new Date(t).toISOString().slice(0, 10);
function weekAt(t) {
  const d = new Date(t); d.setUTCHours(0, 0, 0, 0); d.setUTCDate(d.getUTCDate() + 3 - ((d.getUTCDay() + 6) % 7));
  const y = d.getUTCFullYear(), w = 1 + Math.round((d - Date.UTC(y, 0, 4)) / 864e5 / 7 - 3 + ((new Date(Date.UTC(y, 0, 4)).getUTCDay() + 6) % 7) / 7);
  return `${y}-W${String(w).padStart(2, '0')}`;
}

async function open(n, query = '', init = null) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  if (init) await ctx.addInitScript(init.fn, init.arg);
  const p = await ctx.newPage(), name = `test ${n}${query}`;
  p.on('pageerror', (e) => problems.push(`${name}: pageerror: ${e.message.slice(0, 300)}`));
  p.on('console', (m) => { if (m.type() === 'error' && !/404|GPU stall|Failed to load resource/.test(m.text())) problems.push(`${name}: ${m.text().slice(0, 300)}`); });
  await p.goto(`${url}?test=${n}&nopad${query}`);
  await p.waitForFunction(() => window.lab?.ready, null, { timeout: 120000 });
  return p;
}
/** One still at each size, then back to the first. */
async function shoot(p, name, settle = 450) {
  for (const [w, h] of SIZES) {
    await p.setViewportSize({ width: w, height: h });
    await sleep(settle);
    await p.screenshot({ path: resolve(out, `${name}-${w}.png`) });
  }
  await p.setViewportSize({ width: 1280, height: 720 });
  log('shot', name);
}
const until = async (p, fn, ms = 15000, arg = null) => { try { await p.waitForFunction(fn, arg, { timeout: ms }); return true; } catch { return false; } };
const want = (k) => !only || only.includes(k);

try {
  // ---- a duel, to its end: the winner's and the loser's screens
  let ids = {};
  if (want('duel')) {
    const [A, B] = await Promise.all([open(1), open(2)]);
    ids = { a: await A.evaluate(async () => (await window.patch.getPlayer()).id), b: await B.evaluate(async () => (await window.patch.getPlayer()).id) };
    await A.evaluate(() => window.lab.net.friend());
    await until(A, () => window.lab.net.state.phase === 'waiting', 20000);
    const code = await A.evaluate(() => window.lab.net.state.code);
    await B.evaluate((c) => window.lab.net.join(c), code);
    await until(A, () => window.lab.net.state.phase === 'playing', 20000); await until(B, () => window.lab.net.state.phase === 'playing', 20000);
    for (const x of [A, B]) await x.evaluate(() => {
      const L = window.lab, D = L.duel;
      L.setInput(() => ({ move: { x: 0, y: 0 }, walk: false, sprint: false, strafe: false, jump: false, jumpHeld: false, look: { x: 0, y: 0 }, zoom: 0, device: 'keyboard', cast: null, spell: 0, pause: false, any: false }));
      window.face = (down = 0) => { const y = D.you.feet, f = D.foe.feet, dx = f.x - y.x, dz = f.z - y.z, d = Math.hypot(dx, dz); L.walker.yaw = Math.atan2(dx, dz); L.walker.pitch = Math.atan2(0.5 + (y.y - f.y), d) + 0.05 + down; };
    });
    for (let round = 1; round <= 3; round++) {
      await until(A, (n) => window.lab.duel.game.phase === 'fight' && window.lab.duel.game.round === n, 20000, round);
      await until(B, (n) => window.lab.duel.game.phase === 'fight' && window.lab.duel.game.round === n, 20000, round);
      await B.evaluate(() => { window.lab.duel.you.hp = 14; });
      for (let k = 0; k < 12; k++) {
        if (await A.evaluate(() => window.lab.duel.game.phase !== 'fight')) break;
        await A.evaluate(() => { window.face(); window.lab.duel.press('bolt', true); });
        await sleep(60); await A.evaluate(() => window.lab.duel.press('bolt', false)); await sleep(1250);
      }
      await until(A, (n) => window.lab.duel.game.won.you === n, 6000, round);
      if (round === 2) await shoot(A, 'duel-round');
    }
    await until(A, () => document.querySelector('#duel .rated.on'), 15000);
    // (an online match's end stays four seconds, then the next match begins: both sides shot at once, quickly)
    await sleep(500); await Promise.all([shoot(A, 'duel-win-rating', 120), shoot(B, 'duel-lose-rating', 120)]);
    await until(A, () => document.querySelector('#duel .rated.ranked.on'), 3000);
    await sleep(800); await Promise.all([shoot(A, 'duel-win-ranked', 120), shoot(B, 'duel-lose-ranked', 120)]);
    log('A rated', await A.evaluate(() => document.querySelector('#duel .rated')?.innerText.replace(/\s+/g, ' ')), '| B', await B.evaluate(() => document.querySelector('#duel .rated')?.innerText.replace(/\s+/g, ' ')));
    await A.context().close(); await B.context().close();
  }

  // ---- the title and the Stats page, with crowns from closed boards (made up: the sandbox has no past days) and
  // the badges forgotten on this device (but not the memory that they were counted), so they come back as just won
  const t = Date.now(), days = Array.from({ length: 7 }, (_, i) => dayAt(t - (i + 1) * DAY)), week = weekAt(t - 7 * DAY);
  const ida = ids.a ?? '6346ac86-405b-4f04-9d28-b7fd0c0ebfda', idb = ids.b ?? null;
  const crowns = Object.fromEntries([...days.map((d, i) => [d, { easy: i < 4 ? ida : idb, normal: i < 2 ? idb : null, hard: null }]), [week, { easy: ida, normal: idb, hard: null, duel: ida }]]);
  const init = { fn: ([c, id]) => { try { localStorage.setItem('small-magic.crowns', JSON.stringify(c)); if (!sessionStorage.getItem('forgot')) { localStorage.setItem(`small-magic.badges.${id}`, '{}'); sessionStorage.setItem('forgot', '1'); } } catch { /* no storage */ } }, arg: [crowns, ida] };
  if (want('stats')) {
    const C = await open(1, '', init);
    await until(C, () => document.querySelector('#lobby button[data-do=stats]') && !document.querySelector('#lobby').hidden, 15000);
    await sleep(1500); await shoot(C, 'title');
    await C.evaluate(() => document.querySelector('#lobby button[data-do=stats]').click());
    const settled = async () => { await until(C, () => !/Reading/.test(document.querySelector('#standings .view')?.textContent ?? 'Reading'), 15000); await sleep(1100); };
    await settled();
    if (await until(C, () => document.querySelector('#badge-won'), 6000)) {
      await sleep(600); await shoot(C, 'badge-won-early', 150);
      await sleep(1200); await shoot(C, 'badge-won', 150);
      log('badges won at once:', await C.evaluate(() => document.querySelector('#badge-won .name')?.textContent));
      for (let k = 0; k < 60 && await C.evaluate(() => Boolean(document.querySelector('#badge-won'))); k++) await sleep(1000);
    }
    const tab = (name) => C.evaluate((n) => [...document.querySelectorAll('#standings button.t')].find((b) => b.textContent.trim() === n)?.click(), name);
    await shoot(C, 'stats-you');
    for (const [file, clicks] of [['stats-badges', ['Badges']], ['stats-ranked', ['Ranked']], ['stats-wins', ['Wins']], ['stats-wins-week', ['This week']], ['stats-boss-today', ['Hyperion', 'Easy', 'Today']], ['stats-boss-week', ['This week']], ['stats-boss-all', ['All time']], ['stats-boss-hard', ['Hard']]]) {
      for (const c of clicks) await tab(c);
      await settled(); await shoot(C, file);
    }
    await C.context().close();
  }

  // ---- the boss beaten: first today on Hard (the crown line, and Sunbreaker won over it), then second today on Easy
  if (want('boss')) {
    const win = async (p, s) => p.evaluate((sec) => { const L = window.lab; L.begin(); L.bossHud.meet(); L.fought = sec; L.bossHud.hit(1e6, 'constellation', new L.THREE.Vector3()); L.step(1 / 60, 2); }, s);
    const D = await open(1, '&sandbox&boss&level=hard', init);
    await sleep(2500); await win(D, 95.3);
    await until(D, () => document.querySelector('#duel .took.on'), 10000);
    await sleep(2200); await shoot(D, 'boss-hard-first');
    await sleep(2500); await shoot(D, 'boss-hard-choices');
    if (await until(D, () => document.querySelector('#badge-won'), 12000)) { await sleep(1800); await shoot(D, 'boss-hard-badge', 150); }
    log('boss hard said:', await D.evaluate(() => document.querySelector('#duel .took')?.innerText.replace(/\s+/g, ' ')));
    await D.context().close();
    const E = await open(2, '&sandbox&boss&level=easy');
    await sleep(2500); await win(E, 61.8);
    await until(E, () => document.querySelector('#duel .took.on'), 10000);
    await sleep(5000); await shoot(E, 'boss-easy-second');
    log('boss easy said:', await E.evaluate(() => document.querySelector('#duel .took')?.innerText.replace(/\s+/g, ' ')));
    await E.context().close();
  }
} finally {
  await browser.close();
  console.log(problems.length ? `problems:\n${problems.join('\n')}` : 'no errors');
}
