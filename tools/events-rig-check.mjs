// Checks the game's numbers that need rooms (src/events.js): the title's Play a friend and Quick match, a quick
// match found and one given up, and a duel's end as each side saw it. Runs on tools/rig.mjs (Patch's game host and
// the stand-in play page), with a stand-in for `patch.track` put on what the game host gives the game.
//   node tools/rig.mjs, then: node tools/events-rig-check.mjs [play page, http://localhost:5551/duel/]
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const PAGE = process.argv[2] ?? 'http://localhost:5551/duel/';
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu'] });
let bad = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'}  ${what}`); if (!ok) bad++; };
// (in the game's frame: whatever `window.patch` the game host puts there gets the stand-in's track)
const STUB = () => {
  if (!location.hostname.includes('games.')) return;
  // (and kept, for what is said as the page goes, which the console may not live to pass on)
  const track = (n, p) => { console.log(`TRACK ${n} ${JSON.stringify(p)}`); try { localStorage.setItem('events-said', JSON.stringify([...JSON.parse(localStorage.getItem('events-said') ?? '[]'), { name: n, props: p }])); } catch { /* none */ } };
  let v;
  Object.defineProperty(window, 'patch', { configurable: true, get: () => v, set: (x) => { v = x; try { if (x) Object.defineProperty(x, 'track', { configurable: true, get: () => track, set: () => {} }); } catch { /* frozen */ } } });
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function open(query) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } });
  await ctx.addInitScript(STUB);
  const p = await ctx.newPage();
  const said = [], errors = [];
  p.on('console', (m) => { const t = m.text(); if (t.startsWith('TRACK ')) { const [, name, ...rest] = t.split(' '); said.push({ name, props: JSON.parse(rest.join(' ')) }); } else if (m.type() === 'error' && !t.includes("directive 'webrtc'") && !t.startsWith('Failed to load resource')) errors.push(t); });
  p.on('pageerror', (e) => errors.push(e.message));
  // (the stand-in game host's own: its CSP has a directive Chrome does not know, and what it 404s is said by url)
  p.on('response', (r) => { if (r.status() === 404) errors.push(`404 ${r.url()}`); });
  await p.goto(PAGE + query);
  const game = () => p.frames().find((f) => f.url().includes('games.'));
  for (let i = 0; i < 240 && !(await game()?.evaluate(() => Boolean(window.lab?.ready)).catch(() => false)); i++) await wait(500);
  return { ctx, p, said, errors, game, of: (n) => said.filter((e) => e.name === n) };
}
const phase = (t) => t.game().evaluate(() => window.lab.versusNet?.state.phase);
async function until(t, want, ms = 40000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if ((await phase(t).catch(() => null)) === want) return true; await wait(300); } return false; }

try {
  // the title, with rooms: Play a friend and Quick match, each one mode_chosen
  for (const mode of ['friend', 'quick']) {
    const t = await open('');
    await wait(800);
    await t.game().evaluate((m) => document.querySelector(`[data-do="${m}"]`).click(), mode);
    await wait(3000);
    const m = t.of('mode_chosen');
    check(m.length === 1 && m[0].props.mode === mode, `title ${mode}: one mode_chosen ${JSON.stringify(m.map((e) => e.props))}`);
    await t.ctx.close();
  }

  // a quick match given up: looking, then Leave
  {
    const t = await open('?sandbox&versus&go=quick');
    check(await until(t, 'waiting'), 'gave up: looking');
    await wait(2000);
    await t.game().evaluate(() => document.querySelector('#vnet [data-do="leave"]').click());
    await wait(800);
    const e = t.of('quick_match');
    check(e.length === 1 && e[0].props.result === 'gave_up' && e[0].props.seconds >= 2, `gave up: one quick_match ${JSON.stringify(e.map((x) => x.props))}`);
    check(!t.of('duel_ended').length, 'gave up: no duel_ended');
    await t.ctx.close();
  }

  // a quick match found by two, a round won by A (as B's page tells it), and B leaves: A won, B left
  {
    const A = await open('?sandbox&versus&go=quick');
    check(await until(A, 'waiting'), 'found: A looking');
    const B = await open('?sandbox&versus&go=quick');
    check(await until(A, 'playing') && await until(B, 'playing'), 'found: both playing');
    await wait(5000);
    for (const t of [A, B]) { const e = t.of('quick_match'); check(e.length === 1 && e[0].props.result === 'found', `found: one quick_match on each ${JSON.stringify(e.map((x) => x.props))}`); }
    // (what B's page says of A's spells on B: as `told` hears it from the room)
    await A.game().evaluate(() => { const v = window.lab.versus; v.told({ k: 'h', n: 30, kind: 'constellation', hp: 70, dead: 0, br: 0, by: 1, at: 0 }); v.told({ k: 'h', n: 12, kind: 'fire', hp: 58, dead: 0, br: 0, by: 1, at: 0 }); v.told({ k: 'h', n: 58, kind: 'blast', hp: 0, dead: 1, br: 0, by: 1, at: 0 }); });
    await wait(500);
    await B.game().evaluate(() => document.querySelector('#vnet [data-do="leave"]').click());
    await wait(3000);
    const a = A.of('duel_ended'), bb = B.of('duel_ended');
    check(a.length === 1 && a[0].props.result === 'won' && a[0].props.top_spells === 'blast,constellation,fire' && a[0].props.seconds > 5, `A: one duel_ended ${JSON.stringify(a.map((x) => x.props))}`);
    check(bb.length === 1 && bb[0].props.result === 'left', `B: one duel_ended ${JSON.stringify(bb.map((x) => x.props))}`);
    for (const [n, t] of [['A', A], ['B', B]]) check(!t.errors.length, `${n}: no console errors ${t.errors.slice(0, 3).join(' | ')}`);
    await A.ctx.close(); await B.ctx.close();
  }

  // a duel left by shutting the page: that side says left, the other (the rounds even) won
  {
    const A = await open('?sandbox&versus&go=quick');
    await until(A, 'waiting');
    const B = await open('?sandbox&versus&go=quick');
    await until(B, 'playing'); await wait(3000);
    const origin = new URL(B.game().url()).origin;
    await B.p.close({ runBeforeUnload: true });
    await wait(4000);
    // (what B's page said as it went, from where the stand-in kept it)
    const look = await B.ctx.newPage(); await look.goto(`${origin}/LICENSE.txt`);
    const kept = (await look.evaluate(() => JSON.parse(localStorage.getItem('events-said') ?? '[]'))).filter((e) => e.name === 'duel_ended');
    check(kept.length === 1 && kept[0].props.result === 'left', `page shut: B ${JSON.stringify(kept.map((x) => x.props))}`);
    check(A.of('duel_ended').length === 1 && A.of('duel_ended')[0].props.result === 'won', `page shut: A ${JSON.stringify(A.of('duel_ended').map((x) => x.props))}`);
    await A.ctx.close(); await B.ctx.close();
  }
} finally { await b.close(); }
console.log(bad ? `${bad} failed` : 'all ok');
process.exit(bad ? 1 : 0);
