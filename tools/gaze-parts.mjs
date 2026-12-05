// The Gaze held over a place, with one part of it left out each time, and what a frame costs while it is held and
// after it is let go: to find which part the frames go on.   node tools/gaze-parts.mjs [stand x,z] [face x,z]
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';
guard(chromium);
const [fx, fz] = (process.argv[2] ?? '-36,30').split(',').map(Number), [tx, tz] = (process.argv[3] ?? '-60,58').split(',').map(Number);
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--enable-unsafe-webgpu'] });
try {
  for (const part of (process.env.PARTS ?? 'all,no heave,no dig,no press,no particles,no physics').split(',')) {
    const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
    await p.goto('http://127.0.0.1:5550/?sandbox&capture&nopad&nomusic');
    await p.waitForFunction(() => window.lab?.ready, null, { timeout: 180000 });
    const told = await p.evaluate(({ fx, fz, tx, tz, part }) => {
      const L = window.lab, gl = L.renderer.getContext(), px = new Uint8Array(4);
      const frame = () => { const t = performance.now(); L.step(1 / 60, 1); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return performance.now() - t; };
      const med = (n) => { const a = []; for (let i = 0; i < n; i++) a.push(frame()); a.sort((x, y) => x - y); return +a[a.length >> 1].toFixed(1); };
      if (part === 'no heave') L.ruin.heave = () => {};
      if (part === 'no dig') { L.world.dig = () => 0; L.world.gash = () => 0; L.world.scour = () => {}; }
      if (part === 'no press') L.ruin.press = () => 0;
      if (part === 'no particles') L.fx.spawn = () => {};
      L.teleport(fx, fz, tx, tz); L.step(1 / 60, 200);
      const out = { idle: med(60) };
      if (part === 'no physics') L.ruin.update = () => {};
      L.spells.select(13); L.step(1 / 60, 10); L.spells.press(true);
      out.s1 = med(120); out.s3 = med(120); out.s5 = med(120); out.s7 = med(60);
      L.spells.release();
      out.after1 = med(120); out.after4 = med(180); out.after8 = med(240);
      return out;
    }, { fx, fz, tx, tz, part });
    console.log(part.padEnd(13), JSON.stringify(told));
    await p.close();
  }
} finally { await b.close(); }
