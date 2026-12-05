// What a hole costs the frame it is dug in, and the frame the physics is told of it: each apart.   node tools/dig-cost.mjs
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';
guard(chromium);
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--enable-unsafe-webgpu'] });
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  await p.goto('http://127.0.0.1:5550/?sandbox&capture&nopad&nomusic');
  await p.waitForFunction(() => window.lab?.ready, null, { timeout: 180000 });
  console.log(JSON.stringify(await p.evaluate(() => {
    const L = window.lab, W = L.world, gl = L.renderer.getContext();
    L.teleport(26, 52, 4, 70); L.step(1 / 60, 60);
    const frame = () => { const t = performance.now(); L.step(1 / 60, 1); gl.finish(); return +(performance.now() - t).toFixed(0); };
    const out = {};
    const run = (name, f) => { for (let i = 0; i < 20; i++) frame(); const t = performance.now(); f(); const call = +(performance.now() - t).toFixed(0); out[name] = { call, frames: [frame(), frame(), frame()] }; };
    run('nothing', () => {});
    run('dig r8 later', () => W.dig(4, 70, 8, 0.5, { lip: 0, rays: 0, spread: 1.04, later: true }));
    run('tell it', () => W.tellDug(1));
    run('dig r3 later', () => W.dig(4, 70, 3, 0.8, { lip: 0, rays: 0, spread: 1.05, later: true }));
    run('tell it slowly', () => W.tellDug(1, 2, true));
    run('gash later', () => W.gash([[4, 70], [8, 74], [12, 80], [15, 86]], 0.5, 1, { lip: 0.1, later: true }));
    run('tell it coarse 4', () => W.tellDug(1, 4));
    run('scour', () => W.scour(4, 70, 0, 9, 9.2));
    run('heave', () => L.ruin.heave(4, 70, 7, { sods: 16, clods: 28, power: 0.2, up: 0.22 }));
    return out;
  })));
} finally { await b.close(); }
