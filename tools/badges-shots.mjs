// Stills of a badge being won (src/badges.js) and of the Badges tab, as a test player: for looking at them. The
// player's badges are forgotten on this device first, but for the memory itself, so that what they have comes back as
// just won. Headless and muted; writes shots/badges/*.png.
//   npm run build; node tools/serve.mjs dist 5893 (in another terminal)
//   GAME=<the game's id> T1=<a test player's token> PLAYER=<their id> node tools/badges-shots.mjs
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const here = resolve(fileURLToPath(import.meta.url), '..', '..'), out = resolve(here, 'shots/badges');
const { GAME, T1, PLAYER, SDK_URL = 'https://cdn.patch.gg/sdk/v1/patch.js' } = process.env, url = process.argv.find((a) => a.startsWith('http')) ?? 'http://localhost:5893/';
if (!GAME || !T1 || !PLAYER) throw new Error('GAME, T1 and PLAYER are needed');
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu'] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const problems = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await ctx.addInitScript(([game, t, id]) => { try { sessionStorage.setItem(`patch:sdk:${game}:test`, JSON.stringify({ token: t })); if (!sessionStorage.getItem('forgot')) { localStorage.setItem(`small-magic.badges.${id}`, '{}'); sessionStorage.setItem('forgot', '1'); } } catch { /* no storage */ } }, [GAME, T1, PLAYER]);
  const p = await ctx.newPage();
  await p.route((u) => u.origin === new URL(url).origin && (u.pathname === '/' || u.pathname.endsWith('index.html')), async (route) => {
    const r = await route.fetch(), html = (await r.text()).replace('<head>', `<head><script src="${SDK_URL}" data-game="${GAME}"></script>`);
    await route.fulfill({ response: r, body: html });
  });
  p.on('pageerror', (e) => problems.push(`pageerror: ${e.message.slice(0, 300)}`));
  p.on('console', (m) => { if (m.type() === 'error' && !/404|GPU stall/.test(m.text())) problems.push(m.text().slice(0, 300)); });
  await p.goto(`${url}?nopad`);
  await p.waitForFunction(() => window.lab?.ready && document.querySelector('#lobby button[data-do=stats]'), null, { timeout: 120000 });
  await sleep(1500);
  await p.evaluate(() => document.querySelector('#lobby button[data-do=stats]').click());
  await p.waitForSelector('#badge-won', { timeout: 20000 });
  for (const [at, file] of [[700, '1-lighting'], [1500, '2-named'], [1500, '3-new']]) { await sleep(at); await p.screenshot({ path: resolve(out, `${file}.png`) }); }
  console.log('won:', await p.evaluate(() => document.querySelector('#badge-won .name')?.textContent));
  await p.waitForSelector('#badge-won', { state: 'detached', timeout: 30000 });
  await p.evaluate(() => [...document.querySelectorAll('#standings button.t')].find((b) => b.textContent.trim() === 'Badges')?.click());
  await sleep(1500); await p.screenshot({ path: resolve(out, '4-badges.png') });
} finally { await browser.close(); }
console.log(problems.length ? `errors: ${problems.slice(0, 4).join(' || ')}` : 'no errors');
