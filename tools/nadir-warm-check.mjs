// Checks that Nadir is ready before its first cast: the page is loaded as a player loads it (real time, not a film),
// then Nadir is cast once from the sandbox, and every shader program and texture the card makes during the cast is
// listed. None should be: what it draws is built while the page loads (`warmMagic`), not the first time it is cast.
//   node tools/nadir-warm-check.mjs [--query "q=low"] [--path click|hold] [--root dist]
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const here = resolve(fileURLToPath(import.meta.url), '..', '..');
const args = process.argv.slice(2);
const flag = (name, fallback) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : fallback; };
const root = resolve(here, flag('root', 'dist')), path = flag('path', 'click');
const types = { '.webp': 'image/webp', '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm', '.ogg': 'audio/ogg' };
const server = createServer((req, res) => {
  let file = normalize(join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!file.startsWith(root) || !existsSync(file)) return void res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
  createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', `--use-angle=${process.env.ANGLE ?? 'd3d11'}`, '--enable-gpu', '--enable-unsafe-webgpu'] });
let failed = false;
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
  const problems = [];
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  await page.goto(`http://127.0.0.1:${server.address().port}/?sandbox&hand=nadir&nopad&nomusic&${flag('query', '')}`);
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 120000 });
  await page.waitForTimeout(2500);
  // (a click begins it, as a player's does)
  await page.mouse.click(800, 450); await page.waitForTimeout(1500);
  const begun = await page.evaluate(() => { const t = document.getElementById('title'); return !t || t.hidden || t.classList.contains('gone'); });
  if (!begun) throw new Error('a click did not begin it');
  // what the card holds: programs by name and key, and how many textures
  const held = () => page.evaluate(() => {
    const r = window.lab.renderer;
    return { programs: r.info.programs.map((p) => `${p.name} #${p.id}`), keys: r.info.programs.map((p) => p.cacheKey), textures: r.info.memory.textures };
  });
  const before = await held();
  const slot = await page.evaluate(() => window.lab.spells?.selected ?? -1);
  const into = await page.evaluate(() => window.lab.nadir ? window.lab.nadir.phase : 'no nadir');
  console.log(`load: ${before.programs.length} programs, ${before.textures} textures; Nadir in hand at ${slot}; phase ${into}`);
  // cast with the mouse: hold through the gather; the click path lets go on the way up and clicks again at the top
  const m = page.mouse;
  await m.move(800, 420); await m.down();
  if (path === 'hold') { await page.waitForTimeout(7300); await m.up(); }
  else { await page.waitForTimeout(3400); await m.up(); await page.waitForTimeout(3700); await m.down(); await page.waitForTimeout(150); await m.up(); }
  const phases = new Set();
  for (let i = 0; i < 70; i++) { phases.add(await page.evaluate(() => window.lab.nadir?.phase)); await page.waitForTimeout(200); }
  const after = await held();
  const fresh = after.keys.map((k, i) => [k, after.programs[i]]).filter(([k]) => !before.keys.includes(k)).map(([, p]) => p);
  console.log(`phases seen: ${[...phases].join(' → ')}`);
  console.log(`after the cast: ${after.programs.length} programs, ${after.textures} textures`);
  if (fresh.length) console.log(`NOT READY: ${fresh.length} programs built during the cast:\n  ${fresh.join('\n  ')}`);
  if (after.textures > before.textures) console.log(`NOT READY: ${after.textures - before.textures} textures made during the cast`);
  if (!fresh.length && after.textures <= before.textures) console.log('ok    nothing was built during the first cast');
  if (problems.length) console.log('problems:\n' + problems.join('\n'));
  failed = fresh.length > 0 || problems.length > 0;
} catch (e) {
  failed = true;
  console.log('FAILED:', e.message.slice(0, 400));
} finally {
  await browser.close();
  server.close();
}
process.exit(failed ? 1 : 0);
