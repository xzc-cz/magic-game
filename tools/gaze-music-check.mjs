// Whether the Gaze's music plays: the page run with its sound on (muted at the machine), the Gaze held, and what
// the piece says of itself.   node tools/gaze-music-check.mjs
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';
guard(chromium);
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--enable-unsafe-webgpu'] });
try {
  const p = await b.newPage({ viewport: { width: 640, height: 360 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message.slice(0, 200)));
  await p.goto('http://127.0.0.1:5550/?sandbox&capture&nopad&sound=30');
  await p.waitForFunction(() => window.lab?.ready, null, { timeout: 180000 });
  const told = await p.evaluate(async () => {
    const L = window.lab, out = { dirge: Boolean(L.dirge) };
    if (!L.dirge) return out;
    L.spells.select(13); L.step(1 / 60, 10); L.spells.press(true);
    for (let i = 0; i < 40; i++) { L.step(1 / 60, 3); await new Promise((r) => setTimeout(r, 50)); }
    out.held = L.dirge.state; L.spells.release();
    for (let i = 0; i < 80; i++) { L.step(1 / 60, 6); await new Promise((r) => setTimeout(r, 25)); }
    out.after = L.dirge.state;
    return out;
  });
  console.log(JSON.stringify(told), errors.length ? errors.join(' | ') : 'no errors');
} finally { await b.close(); }
