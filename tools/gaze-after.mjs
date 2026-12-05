// What the Gaze leaves of the ground: held so long, let go, and seen from above once the dust is gone
// (shots/gaze-after.jpg).   node tools/gaze-after.mjs [x,z to stand] [x,z to face] [seconds held]
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
mkdirSync('shots', { recursive: true });
const [fx, fz] = (process.argv[2] ?? '45,-80').split(',').map(Number), [tx, tz] = (process.argv[3] ?? '68,-68').split(',').map(Number), held = Number(process.argv[4] ?? 5);
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--enable-unsafe-webgpu'] });
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message.slice(0, 300)));
  await p.goto('http://127.0.0.1:5550/?sandbox&capture&nopad&nomusic');
  await p.waitForFunction(() => window.lab?.ready, null, { timeout: 180000 });
  const told = await p.evaluate(({ fx, fz, tx, tz, held }) => {
    const L = window.lab;
    for (const id of ['hint', 'title', 'note', 'reset-tip', 'spells']) { const e = document.getElementById(id); if (e) e.style.display = 'none'; }
    L.teleport(fx, fz, tx, tz); L.step(1 / 60, 30); L.spells.select(13); L.step(1 / 60, 10); L.spells.press(true); L.step(1 / 60, 2);
    const g = L.spells.gaze.ground, at = { x: g.x, y: g.y, z: g.z }, before = L.world.ground(at.x, at.z);
    L.step(1 / 60, Math.round(held * 60)); L.spells.release(); L.step(1 / 60, 300);
    const w = L.walker.feet, dx = w.x - at.x, dz = w.z - at.z, d = Math.hypot(dx, dz) || 1;
    L.view([at.x + (dx / d) * 30, at.y + 22, at.z + (dz / d) * 30], [at.x, at.y, at.z]); L.step(1 / 60, 2);
    return { before: +before.toFixed(2), after: +L.world.ground(at.x, at.z).toFixed(2) };
  }, { fx, fz, tx, tz, held });
  await p.screenshot({ path: 'shots/gaze-after.jpg', quality: 92 });
  console.log(JSON.stringify(told), errors.length ? `errors: ${errors.join(' | ')}` : 'no errors');
} finally { await b.close(); }
