// The wizard as he casts the Gaze, seen from in front and to one side of him (shots/gaze-pose-*.jpg): standing, and
// called in the air.   node tools/gaze-pose.mjs
// Runs dist/ as served at http://127.0.0.1:5550/ (the sandbox), headless and muted, with the clock stepped by hand.
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
mkdirSync('shots', { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--enable-unsafe-webgpu'] });
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message.slice(0, 300)));
  await p.goto('http://127.0.0.1:5550/?sandbox&capture&nopad&nomusic');
  await p.waitForFunction(() => window.lab?.ready, null, { timeout: 180000 });
  const see = (name, side) => p.evaluate(({ side }) => {
    const L = window.lab, f = L.walker.feet, sy = Math.sin(L.walker.yaw), cy = Math.cos(L.walker.yaw);
    // (from ahead of him and off to one side, at the height of his chest)
    L.view([f.x + sy * 2.6 + cy * 2.4 * side, f.y + 1.7, f.z + cy * 2.6 - sy * 2.4 * side], [f.x, f.y + 1.3, f.z]);
    L.step(1 / 600, 1);
  }, { side }).then(() => p.screenshot({ path: `shots/gaze-pose-${name}.jpg`, quality: 90 })).then(() => p.evaluate(() => { window.lab.view(null); }));
  await p.evaluate(() => {
    const L = window.lab;
    for (const id of ['hint', 'title', 'note', 'reset-tip', 'spells']) { const e = document.getElementById(id); if (e) e.style.display = 'none'; }
    L.teleport(-2, -10, -22, 17); L.step(1 / 60, 30); L.spells.select(13); L.step(1 / 60, 10);
    L.spells.press(true); L.step(1 / 60, 80);
  });
  await see('stand-left', 1); await see('stand-right', -1);
  await p.evaluate(() => { const L = window.lab; L.spells.release(); L.step(1 / 60, 150); L.walker.vel.y = 9; L.walker.grounded = false; L.step(1 / 60, 14); L.spells.press(true); L.step(1 / 60, 80); });
  await see('air', 1);
  console.log(await p.evaluate(() => { const L = window.lab; return JSON.stringify({ me: Boolean(L.me), third: L.third, up: +(L.walker.feet.y - L.ground(L.walker.feet.x, L.walker.feet.z)).toFixed(2) }); }));
  console.log(errors.length ? `errors: ${errors.join(' | ')}` : 'no errors');
} finally { await b.close(); }
