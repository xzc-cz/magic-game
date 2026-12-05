// The great tower brought down by the game's own blast, and what a frame costs then (to set beside the Gaze's).   node tools/blast-cost.mjs
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';
guard(chromium);
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--enable-unsafe-webgpu'] });
try {
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  await p.goto('http://127.0.0.1:5550/?sandbox&capture&nopad&nomusic');
  await p.waitForFunction(() => window.lab?.ready, null, { timeout: 180000 });
  console.log(JSON.stringify(await p.evaluate(() => {
    const L = window.lab, gl = L.renderer.getContext(), px = new Uint8Array(4);
    const frame = () => { const t = performance.now(); L.step(1 / 60, 1); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return performance.now() - t; };
    const avg = (n) => { const a = []; for (let i = 0; i < n; i++) a.push(frame()); a.sort((x, y) => x - y); return +a[a.length >> 1].toFixed(1); };
    L.teleport(-36, 30, -60, 58); L.step(1 / 60, 200);
    const out = { asleep: L.ruin.asleep, idle: avg(60) };
    const at = new L.THREE.Vector3(-60, L.world.ground(-60, 58) + 3, 58);
    // (first only woken, nothing struck: a small blast far from anything built)
    L.ruin.blast(new L.THREE.Vector3(68, L.world.ground(68, -68) + 1, -68), 3, 0.2); out.wokenOnly = avg(90);
    L.ruin.blast(at, 16, 1.4); out.blast1 = avg(120); out.blast3 = avg(120); out.broken = L.ruin.broken;
    out.after6 = avg(240); out.after10 = avg(240); out.asleepAtEnd = L.ruin.asleep;
    return out;
  })));
} finally { await b.close(); }
