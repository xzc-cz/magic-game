// The Gaze's well on the ground as the weight comes on, seen from above and behind whoever cast it
// (shots/gaze-ground.jpg: six moments, tiled).   node tools/gaze-ground.mjs [x,z of where to stand] [x,z to face]
// Runs dist/ as served at http://127.0.0.1:5550/ (the sandbox), headless and muted, with the clock stepped by hand.
import { mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
mkdirSync('shots', { recursive: true });
const [fx, fz] = (process.argv[2] ?? '-6,-8').split(',').map(Number), [tx, tz] = (process.argv[3] ?? '-22,17').split(',').map(Number);
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--enable-unsafe-webgpu'] });
try {
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message.slice(0, 300)));
  await p.goto('http://127.0.0.1:5550/?sandbox&capture&nopad&nomusic');
  await p.waitForFunction(() => window.lab?.ready, null, { timeout: 180000 });
  await p.evaluate(({ fx, fz, tx, tz }) => {
    const L = window.lab;
    for (const id of ['hint', 'title', 'note', 'reset-tip', 'spells']) { const e = document.getElementById(id); if (e) e.style.display = 'none'; }
    L.teleport(fx, fz, tx, tz); L.step(1 / 60, 30); L.spells.select(13); L.step(1 / 60, 10); L.spells.press(true); L.step(1 / 60, 2);
    const g = L.spells.gaze.ground, w = L.walker.feet, dx = w.x - g.x, dz = w.z - g.z, d = Math.hypot(dx, dz) || 1;
    L.view([g.x + (dx / d) * 34, g.y + 24, g.z + (dz / d) * 34], [g.x, g.y + 3, g.z]);
  }, { fx, fz, tx, tz });
  const names = [];
  for (const [i, n] of [[0, 28], [1, 45], [2, 40], [3, 40], [4, 30], [5, 60]]) { await p.evaluate((n) => window.lab.step(1 / 60, n), n); names.push(`shots/gaze-ground-${i}.jpg`); await p.screenshot({ path: names[i], quality: 90 }); }
  console.log(errors.length ? `errors: ${errors.join(' | ')}` : 'no errors');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...names.flatMap((n) => ['-i', n]), '-filter_complex', 'xstack=inputs=6:layout=0_0|w0_0|w0+w1_0|0_h0|w0_h0|w0+w1_h0', 'shots/gaze-ground.jpg']);
} finally { await b.close(); }
