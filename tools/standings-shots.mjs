// Stills of the Stats page (src/standings.js), each tab and each board's choices, taken as a test player: for
// looking at it. Headless and muted; writes shots/standings/*.png.
//   npm run build; node tools/serve.mjs dist 5893 (in another terminal)
//   GAME=<the game's id> T1=<a test player's token> [SDK=<a local build of Patch's page script> | SDK_URL=<Patch's script>] node tools/standings-shots.mjs
import { mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const here = resolve(fileURLToPath(import.meta.url), '..', '..'), out = resolve(here, 'shots/standings');
const { GAME, T1, SDK, SDK_URL = 'https://cdn.patch.gg/sdk/v1/patch.js' } = process.env, url = process.argv.find((a) => a.startsWith('http')) ?? 'http://localhost:5893/';
if (!GAME || !T1) throw new Error('GAME and T1 are needed');
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', ...(SDK ? ['--disable-features=LocalNetworkAccessChecks,BlockInsecurePrivateNetworkRequests'] : [])] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const problems = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await ctx.addInitScript(([game, t]) => { try { sessionStorage.setItem(`patch:sdk:${game}:test`, JSON.stringify({ token: t })); } catch { /* no storage */ } }, [GAME, T1]);
  const p = await ctx.newPage();
  await p.route((u) => u.origin === new URL(url).origin && (u.pathname === '/' || u.pathname.endsWith('index.html')), async (route) => {
    const r = await route.fetch(), html = (await r.text()).replace('<head>', `<head><script src="${SDK ? '/__patch.js' : SDK_URL}" data-game="${GAME}"></script>`);
    await route.fulfill({ response: r, body: html });
  });
  if (SDK) await p.route((u) => u.pathname === '/__patch.js', (route) => route.fulfill({ contentType: 'text/javascript', body: readFileSync(SDK, 'utf8') }));
  p.on('pageerror', (e) => problems.push(`pageerror: ${e.message.slice(0, 300)}`));
  p.on('console', (m) => { if (m.type() === 'error' && !/404|GPU stall/.test(m.text())) problems.push(m.text().slice(0, 300)); });
  await p.goto(`${url}?nopad`);
  await p.waitForFunction(() => window.lab?.ready && document.querySelector('#lobby button[data-do=stats]'), null, { timeout: 120000 });
  await sleep(1500);
  await p.screenshot({ path: resolve(out, '0-title.png') });
  await p.evaluate(() => document.querySelector('#lobby button[data-do=stats]').click());
  const settled = async () => { await p.waitForFunction(() => !/Reading/.test(document.querySelector('#standings .view')?.textContent ?? 'Reading'), null, { timeout: 15000 }); await sleep(1200); };
  const tab = (name) => p.evaluate((n) => [...document.querySelectorAll('#standings button.t')].find((b) => b.textContent.trim() === n)?.click(), name);
  await settled(); await p.screenshot({ path: resolve(out, '1-you.png') });
  for (const [file, clicks] of [['1b-badges', ['Badges']], ['2-ranked', ['Ranked']], ['3-wins', ['Wins']], ['4-wins-week', ['This week']], ['5-boss-today', ['Hyperion', 'Easy', 'Today']], ['6-boss-week', ['This week']], ['7-boss-all', ['All time']], ['8-boss-normal', ['Normal']], ['9-boss-hard', ['Hard']]]) {
    for (const c of clicks) await tab(c);
    await settled(); await p.screenshot({ path: resolve(out, `${file}.png`) });
    console.log(file, (await p.evaluate(() => document.querySelector('#standings .view').innerText.replace(/\s+/g, ' '))).slice(0, 140));
  }
} finally { await browser.close(); }
console.log(problems.length ? `errors: ${problems.slice(0, 4).join(' || ')}` : 'no errors');
