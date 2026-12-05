// Checks the game's numbers (src/events.js): with a stand-in for Patch's `patch.track` that writes down what it is
// told, plays each moment that says one and counts what was said: the title's ways in, a boss fight won, one fallen
// and one left, and the quality chosen by the player and found by the game. (Quick matches and duels need rooms:
// tools/rig.mjs, and tools/events-rig-check.mjs.)
//   node tools/events-check.mjs [only]     only: title, won, fell, left, quality (all of them if none)
// Runs dist/ as served at http://127.0.0.1:5550/ (npm run serve), headless and muted.
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const BASE = 'http://127.0.0.1:5550/';
const only = process.argv[2] ?? null;
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu'] });
let bad = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'}  ${what}`); if (!ok) bad++; };
const STUB = () => { window.patch = { track: (n, p) => console.log(`TRACK ${n} ${JSON.stringify(p)}`) }; };

/** A page with the stand-in, and what it is told, kept across its loads. */
async function open(url) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } });
  await ctx.addInitScript(STUB);
  const p = await ctx.newPage();
  const said = [], errors = [];
  p.on('console', (m) => { const t = m.text(); if (t.startsWith('TRACK ')) { const [, name, ...rest] = t.split(' '); said.push({ name, props: JSON.parse(rest.join(' ')) }); } else if (m.type() === 'error') errors.push(t); });
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(url);
  await p.waitForFunction(() => window.lab?.ready, null, { timeout: 120000 });
  return { ctx, p, said, errors, of: (n) => said.filter((e) => e.name === n) };
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const click = (p, sel) => p.evaluate((sel) => document.querySelector(sel).click(), sel);

async function title() {
  // each way in from the title: one mode_chosen with its name (sandbox and the boss load another page)
  for (const mode of ['practise', 'sandbox', 'boss']) {
    const t = await open(BASE);
    await wait(500);
    if (mode === 'boss') {
      await click(t.p, '[data-do="bosses"]'); await wait(400);
      await t.p.keyboard.press('Enter'); await wait(2500);
    } else { await click(t.p, `[data-do="${mode}"]`); await wait(2500); }
    const m = t.of('mode_chosen');
    check(m.length === 1 && m[0].props.mode === mode, `${mode}: one mode_chosen ${JSON.stringify(m.map((e) => e.props))}`);
    check(!t.errors.length, `${mode}: no console errors ${t.errors.slice(0, 2).join(' | ')}`);
    await t.ctx.close();
  }
}

/** Into the boss fight (life: what he has), begun as a player begins it: a click. */
async function boss(life) {
  const t = await open(`${BASE}?sandbox&boss${life ? `&life=${life}` : ''}`);
  await t.p.mouse.click(640, 360); await wait(1000);
  check(t.of('boss_started').length === 1, `boss_started once as play begins ${JSON.stringify(t.of('boss_started').map((e) => e.props))}`);
  return t;
}
// (blows of his spells, as harm() gives them: through the HUD's hit, as every spell's does)
const strike = (p, blows) => p.evaluate((blows) => { const L = window.lab; for (const [n, kind] of blows) L.bossHud.hit(n, kind, new L.THREE.Vector3(L.titan.at.x, (L.titan.at.y ?? 0) + 10, L.titan.at.z)); }, blows);

async function won() {
  const t = await boss(120);
  await strike(t.p, [[30, 'blast'], [10, 'constellation'], [45, 'constellation'], [20, 'cleave'], [5, 'red'], [40, 'sun']]);
  await wait(1500);
  const e = t.of('boss_ended');
  check(e.length === 1, `won: one boss_ended (${e.length})`);
  const x = e[0]?.props ?? {};
  check(x.result === 'won' && x.boss === 'hyperion' && x.boss_life_left === 0 && x.your_life_left === 100 && !('killed_by' in x), `won: props ${JSON.stringify(x)}`);
  check(x.top_spells === 'constellation,blast,cleave', `won: top_spells by what each took (constellation 55, blast 30, cleave 20; sun only the 15 left): ${x.top_spells}`);
  // the fight had again, after the time it takes to be asked: a second fight, begun once and not ended
  await t.p.keyboard.press('KeyR'); await wait(5000);
  check(t.of('boss_started').length === 2 && t.of('boss_ended').length === 1, `won, then fought again: started ${t.of('boss_started').length}, ended ${t.of('boss_ended').length}`);
  check(!t.errors.length, `won: no console errors ${t.errors.slice(0, 2).join(' | ')}`);
  await t.ctx.close();
}

async function fell() {
  const t = await boss(0);
  await strike(t.p, [[12, 'earth'], [25, 'spear']]);
  // stood still where he is, as he comes: his blows, as they land, until you fall
  const t0 = Date.now();
  while (Date.now() - t0 < 240000) { const you = await t.p.evaluate(() => window.lab.bossHud.you); if (you <= 0) break; await t.p.evaluate(() => { const L = window.lab, a = L.titan.at; L.walker.place(a.x + 6, a.z + 6, 0); }); await wait(1500); }
  await wait(800);
  const e = t.of('boss_ended'), x = e[0]?.props ?? {};
  check(e.length === 1 && x.result === 'fell' && x.your_life_left === 0 && x.boss_life_left === 96, `fell: one boss_ended ${JSON.stringify(x)}`);
  check(['blow', 'crack', 'throw', 'clap', 'nova', 'run'].includes(x.killed_by), `fell: killed_by is one of his moves: ${x.killed_by}`);
  check(x.top_spells === 'spear,earth', `fell: top_spells ${x.top_spells}`);
  // fight again (a jump, fallen): a new fight begins
  await wait(2500); await t.p.keyboard.press('Space'); await wait(4000);
  check(t.of('boss_started').length === 2 && t.of('boss_ended').length === 1, `fell, then fought again: started ${t.of('boss_started').length}, ended ${t.of('boss_ended').length}`);
  check(!t.errors.length, `fell: no console errors ${t.errors.slice(0, 2).join(' | ')}`);
  await t.ctx.close();
}

async function left() {
  // left by the menu: Esc, then Leave to the title
  {
    const t = await boss(0);
    await strike(t.p, [[100, 'blast']]); await wait(1500);
    await t.p.keyboard.press('KeyP'); await wait(600);
    await click(t.p, '[data-do="leave"]'); await wait(4000);
    const e = t.of('boss_ended'), x = e[0]?.props ?? {};
    check(e.length === 1 && x.result === 'left' && x.boss_life_left === 90 && x.top_spells === 'blast' && !('killed_by' in x), `left by the menu: one boss_ended ${JSON.stringify(x)}`);
    await t.ctx.close();
  }
  // left by shutting the page
  {
    const t = await boss(0);
    await wait(1500);
    await t.p.close({ runBeforeUnload: true }); await wait(800);
    const e = t.of('boss_ended'), x = e[0]?.props ?? {};
    check(e.length === 1 && x.result === 'left' && x.top_spells === '', `left by the page shut: one boss_ended ${JSON.stringify(x)}`);
    await t.ctx.close();
  }
}

async function quality() {
  // found by the game, once a visit, as its looking ends
  {
    const t = await open(BASE);
    const t0 = Date.now();
    while (Date.now() - t0 < 120000 && !t.of('quality_picked').length) await wait(1000);
    const e = t.of('quality_picked');
    check(e.length === 1 && e[0].props.auto === true && ['high', 'medium', 'low', 'lowest'].includes(e[0].props.quality), `auto: one quality_picked ${JSON.stringify(e.map((x) => x.props))} after ${Math.round((Date.now() - t0) / 1000)} s`);
    await t.ctx.close();
  }
  // chosen by the player: three presses (auto, low, medium, high), said once, as it stands
  {
    const t = await open(`${BASE}?q=`);
    await t.p.evaluate(() => { localStorage.removeItem('small-magic.settings'); });
    await click(t.p, '[data-do="settings"]'); await wait(300);
    const before = t.of('quality_picked').length;
    for (let i = 0; i < 3; i++) { await click(t.p, '[data-do="quality"]'); await wait(250); }
    await wait(1000);
    check(t.of('quality_picked').length === before, 'chosen: nothing said while still pressing');
    await wait(3000);
    const e = t.of('quality_picked').slice(before);
    check(e.length === 1 && e[0].props.auto === false && e[0].props.quality === 'high', `chosen: one quality_picked ${JSON.stringify(e.map((x) => x.props))}`);
    check(!t.errors.length, `quality: no console errors ${t.errors.slice(0, 2).join(' | ')}`);
    await t.ctx.close();
  }
}

try {
  for (const [name, fn] of Object.entries({ title, won, fell, left, quality })) if (!only || only === name) { console.log(`-- ${name}`); await fn(); }
} finally { await b.close(); }
console.log(bad ? `${bad} failed` : 'all ok');
process.exit(bad ? 1 : 0);
