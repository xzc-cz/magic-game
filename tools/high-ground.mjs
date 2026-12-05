// Finds high open ground in the sandbox (a pit can only go a little below the water under the meadow, so a deep one
// needs height): no tree within 16 m, no building within 24, not steep. Prints the highest few.   node tools/high-ground.mjs
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--enable-unsafe-webgpu'] });
try {
  const p = await b.newPage({ viewport: { width: 640, height: 360 } });
  await p.goto('http://127.0.0.1:5550/?sandbox&capture&nopad&nomusic');
  await p.waitForFunction(() => window.lab?.ready, null, { timeout: 180000 });
  const found = await p.evaluate(() => {
    const L = window.lab, W = L.world, trees = W.trees.filter(Boolean).map((t) => [t.x, t.z]), pos = L.ruin?.memory.pos ?? [], things = [];
    for (let k = 0; k < pos.length; k += 3) things.push([pos[k], -pos[k + 1]]);
    const near = (x, z, list) => { let m = 1e9; for (const [a, c] of list) m = Math.min(m, Math.hypot(a - x, c - z)); return m; };
    const out = [];
    for (let x = -110; x <= 110; x += 4) for (let z = -110; z <= 110; z += 4) {
      const g = W.ground(x, z), steep = Math.max(Math.abs(W.ground(x + 8, z) - g), Math.abs(W.ground(x - 8, z) - g), Math.abs(W.ground(x, z + 8) - g), Math.abs(W.ground(x, z - 8) - g));
      if (near(x, z, trees) < 16 || near(x, z, things) < 24 || steep > 2) continue;
      out.push({ x, z, over: +(g - W.water).toFixed(1), steep: +steep.toFixed(1) });
    }
    return out.sort((a, b) => b.over - a.over).slice(0, 8);
  });
  for (const f of found) console.log(JSON.stringify(f));
} finally { await b.close(); }
