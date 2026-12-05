// Trees under the Gaze (shots/gaze-trees.jpg: six moments, tiled): it is opened over a clump of them, seen from the side.
// Runs dist/ as served at http://127.0.0.1:5550/ (the sandbox), headless and muted.   node tools/gaze-trees.mjs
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
  const told = await p.evaluate(() => {
    const L = window.lab, T = L.world.trees.filter(Boolean), things = L.ruin.memory.pos, far = (x, z) => { let m = 1e9; for (let k = 0; k < things.length; k += 3) m = Math.min(m, Math.hypot(things[k] - x, -things[k + 1] - z)); return m; };
    for (const id of ['hint', 'title', 'note', 'reset-tip', 'spells']) { const e = document.getElementById(id); if (e) e.style.display = 'none'; }
    // (the tree with most others within seven metres of it, away from anything built)
    let best = null;
    for (const t of T) { const n = T.filter((o) => Math.hypot(o.x - t.x, o.z - t.z) < 7).length; if (!best || n > best.n) best = { t, n }; }
    const a = best.t, y = L.world.ground(a.x, a.z);
    L.teleport(a.x + 24, a.z + 6, a.x, a.z); L.step(1 / 60, 30); L.spells.select(13); L.step(1 / 60, 10);
    const g = L.spells.gaze; g.begin(new L.THREE.Vector3(a.x, y, a.z), L.camera.position, new L.THREE.Vector3(-1, 0, 0));
    window.keep = () => { g.hold(1 / 60); L.view([a.x + 15, y + 6, a.z + 13], [a.x, y + 3, a.z]); L.step(1 / 60, 1); };
    return { trees: best.n, at: [Math.round(a.x), Math.round(a.z)] };
  });
  const names = [];
  for (const [i, n] of [[0, 12], [1, 60], [2, 60], [3, 60], [4, 80]]) { await p.evaluate((n) => { for (let k = 0; k < n; k++) window.keep(); }, n); names.push(`shots/gaze-trees-${i}.jpg`); await p.screenshot({ path: names[i], quality: 90 }); }
  await p.evaluate(() => { const L = window.lab; L.spells.gaze.release(); for (let k = 0; k < 240; k++) { window.keep = null; L.step(1 / 60, 1); } });
  names.push('shots/gaze-trees-5.jpg'); await p.screenshot({ path: names[5], quality: 90 });
  console.log(JSON.stringify(told), errors.length ? `errors: ${errors.join(' | ')}` : 'no errors');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...names.flatMap((n) => ['-i', n]), '-filter_complex', 'xstack=inputs=6:layout=0_0|w0_0|w0+w1_0|0_h0|w0_h0|w0+w1_h0', 'shots/gaze-trees.jpg']);
} finally { await b.close(); }
