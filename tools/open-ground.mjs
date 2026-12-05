// Finds open ground in the sandbox: places with no tree and no building within so many metres, not in water and
// not steep, and a place to stand 26 m off that is clear too. Prints the best few.   node tools/open-ground.mjs [clear metres]
// Runs dist/ as served at http://127.0.0.1:5550/ (the sandbox), headless.
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const clear = Number(process.argv[2] ?? 26);
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--enable-unsafe-webgpu'] });
try {
  const p = await b.newPage({ viewport: { width: 640, height: 360 } });
  await p.goto('http://127.0.0.1:5550/?sandbox&capture&nopad&nomusic');
  await p.waitForFunction(() => window.lab?.ready, null, { timeout: 180000 });
  const found = await p.evaluate((clear) => {
    const L = window.lab, W = L.world, trees = W.trees.filter(Boolean).map((t) => [t.x, t.z]), pos = L.ruin?.memory.pos ?? [], things = [];
    for (let k = 0; k < pos.length; k += 3) things.push([pos[k], -pos[k + 1]]);
    const near = (x, z, list) => { let m = 1e9; for (const [a, c] of list) m = Math.min(m, Math.hypot(a - x, c - z)); return m; };
    const out = [];
    for (let x = -72; x <= 72; x += 4) for (let z = -72; z <= 72; z += 4) {
      const g = W.ground(x, z);
      if (g < W.water + 0.5) continue;
      const steep = Math.max(Math.abs(W.ground(x + 8, z) - g), Math.abs(W.ground(x - 8, z) - g), Math.abs(W.ground(x, z + 8) - g), Math.abs(W.ground(x, z - 8) - g));
      const t = near(x, z, trees), s = near(x, z, things);
      if (t < clear || s < clear || steep > 1.6) continue;
      // (somewhere to stand, 26 m off, itself clear of trees by 8 m and level with it or a little above)
      let best = null;
      for (let a = 0; a < 6.28; a += 0.4) { const sx = x + Math.cos(a) * 26, sz = z + Math.sin(a) * 26, sg = W.ground(sx, sz); if (sg < W.water + 0.3 || near(sx, sz, trees) < 8 || near(sx, sz, things) < 10) continue; const lift = sg - g; if (!best || lift > best.lift) best = { sx: +sx.toFixed(0), sz: +sz.toFixed(0), lift: +lift.toFixed(1) }; }
      if (best) out.push({ x, z, trees: +t.toFixed(0), buildings: +s.toFixed(0), steep: +steep.toFixed(1), ...best });
    }
    return out.sort((a, b) => Math.min(b.trees, b.buildings) - Math.min(a.trees, a.buildings)).slice(0, 6);
  }, clear);
  for (const f of found) console.log(JSON.stringify(f));
  if (!found.length) console.log('none that clear');
} finally { await b.close(); }
