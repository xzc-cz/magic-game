// The wizard's body through a cast of the Gaze, seen from in front and a little to one side (shots/gaze-body.jpg:
// eight moments, tiled): the mark out, the eyes opening, the weight coming on, the full weight, let go.
// Runs dist/ as served at http://127.0.0.1:5550/ (the sandbox), headless and muted.   node tools/gaze-body.mjs
import { mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
mkdirSync('shots', { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--enable-unsafe-webgpu'] });
try {
  const p = await b.newPage({ viewport: { width: 640, height: 540 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message.slice(0, 300)));
  await p.goto('http://127.0.0.1:5550/?sandbox&capture&nopad&nomusic');
  await p.waitForFunction(() => window.lab?.ready, null, { timeout: 180000 });
  await p.evaluate(() => {
    const L = window.lab;
    for (const id of ['hint', 'title', 'note', 'reset-tip', 'spells']) { const e = document.getElementById(id); if (e) e.style.display = 'none'; }
    L.teleport(45, -80, 68, -68); L.step(1 / 60, 30); L.spells.select(13); L.step(1 / 60, 10);
    window.go = (n) => { for (let k = 0; k < n; k++) { const f = L.walker.feet, sy = Math.sin(L.walker.yaw), cy = Math.cos(L.walker.yaw); L.view([f.x + sy * 3.4 + cy * 2.2, f.y + 1.5, f.z + cy * 3.4 - sy * 2.2], [f.x, f.y + 1.15, f.z]); L.step(1 / 60, 1); } };
  });
  const names = [];
  const shot = async () => { names.push(`shots/gaze-body-${names.length}.jpg`); await p.screenshot({ path: names[names.length - 1], quality: 90 }); };
  await p.evaluate(() => { window.lab.spells.press(); window.go(3); window.lab.spells.release(); window.go(25); }); await shot();   // the mark out
  await p.evaluate(() => { window.lab.spells.press(); window.go(24); }); await shot();   // opening
  for (const n of [45, 60, 70, 90]) { await p.evaluate((n) => window.go(n), n); await shot(); }
  await p.evaluate(() => { window.lab.spells.release(); window.go(14); }); await shot();
  await p.evaluate(() => window.go(40)); await shot();
  console.log(errors.length ? `errors: ${errors.join(' | ')}` : 'no errors');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...names.flatMap((n) => ['-i', n]), '-filter_complex', 'xstack=inputs=8:layout=0_0|w0_0|w0+w1_0|w0+w1+w2_0|0_h0|w0_h0|w0+w1_h0|w0+w1+w2_h0', 'shots/gaze-body.jpg']);
} finally { await b.close(); }
