// The other wizard under the Gaze (shots/gaze-rival.jpg: six moments, tiled): it is opened over where he stands.
// Runs dist/ as served at http://127.0.0.1:5550/ (the sandbox), headless and muted.   node tools/gaze-rival.mjs
import { mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
mkdirSync('shots', { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--enable-unsafe-webgpu'] });
try {
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message.slice(0, 300)));
  await p.goto('http://127.0.0.1:5550/?sandbox&capture&nopad&nomusic');
  await p.waitForFunction(() => window.lab?.ready, null, { timeout: 180000 });
  await p.evaluate(() => {
    const L = window.lab, a = L.drill.at, f = L.walker.feet, dx = f.x - a.x, dz = f.z - a.z, d = Math.hypot(dx, dz) || 1;
    for (const id of ['hint', 'title', 'note', 'reset-tip', 'spells']) { const e = document.getElementById(id); if (e) e.style.display = 'none'; }
    L.teleport(a.x + (dx / d) * 22, a.z + (dz / d) * 22, a.x, a.z); L.step(1 / 60, 30); L.spells.select(13); L.step(1 / 60, 10);
    const g = L.spells.gaze; g.begin(new L.THREE.Vector3(a.x, L.world.ground(a.x, a.z), a.z), L.camera.position, new L.THREE.Vector3(-dx / d, 0, -dz / d));
    const y0 = L.world.ground(a.x, a.z); window.view9 = () => { const at = L.drill.at; L.view([at.x + (dx / d) * 5 + (dz / d) * 2, y0 + 7, at.z + (dz / d) * 5 - (dx / d) * 2], [at.x, L.world.ground(at.x, at.z) + 0.8, at.z]); };
    window.keep = () => { g.hold(1 / 60); const at = L.drill.at; L.view([at.x + (dx / d) * 5 + (dz / d) * 2, y0 + 7, at.z + (dz / d) * 5 - (dx / d) * 2], [at.x, L.world.ground(at.x, at.z) + 0.8, at.z]); L.step(1 / 60, 1); };
  });
  const names = [];
  for (const [i, n] of [[0, 40], [1, 50], [2, 60], [3, 70], [4, 90]]) { await p.evaluate((n) => { for (let k = 0; k < n; k++) window.keep(); }, n); names.push(`shots/gaze-rival-${i}.jpg`); await p.screenshot({ path: names[i], quality: 90 }); }
  await p.evaluate(() => { const L = window.lab; L.spells.gaze.release(); for (let k = 0; k < 100; k++) { window.view9(); L.step(1 / 60, 1); } });
  names.push('shots/gaze-rival-5.jpg'); await p.screenshot({ path: names[5], quality: 90 });
  console.log(errors.length ? `errors: ${errors.join(' | ')}` : 'no errors');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...names.flatMap((n) => ['-i', n]), '-filter_complex', 'xstack=inputs=6:layout=0_0|w0_0|w0+w1_0|0_h0|w0_h0|w0+w1_h0', 'shots/gaze-rival.jpg']);
} finally { await b.close(); }
