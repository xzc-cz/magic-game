// The Gaze with the rest of the sandbox: cast and let go early, changed away from while held, put back with R's
// reset, and wound back with the spell of time. Prints what each left, and any error.
//   node tools/gaze-check.mjs
// Runs dist/ as served at http://127.0.0.1:5550/ (the sandbox), headless and muted, with the clock stepped by hand.
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--enable-unsafe-webgpu'] });
try {
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message.slice(0, 300)));
  p.on('console', (m) => { if (m.type() === 'error' && !/404|GPU stall/.test(m.text())) errors.push(m.text().slice(0, 200)); });
  await p.goto('http://127.0.0.1:5550/?sandbox&capture&nopad&nomusic');
  await p.waitForFunction(() => window.lab?.ready, null, { timeout: 180000 });
  const out = await p.evaluate(() => {
    const L = window.lab, S = L.spells, g = S.gaze, say = {}, step = (n) => L.step(1 / 60, n);
    const state = () => ({ phase: g.phase, strength: +g.strength.toFixed(2), fallen: L.ruin?.fallen ?? 0, broken: L.ruin?.broken ?? 0 });
    L.teleport(10, 6, -10, 30); step(30);
    S.select(13); step(5);
    S.press(true); step(30); S.release(); step(60); say.tap = state();
    step(120);
    S.press(true); step(100); S.select(0); step(60); say.changedAway = state();
    S.select(13); step(80); S.press(true); step(200); say.held = state(); S.release(); step(90); say.letGo = state();
    S.reset(); L.ruin?.reset(); step(120); say.reset = state();
    S.select(13); step(10); S.press(true); step(600); say.heldToTheEnd = state(); S.release(); step(60);
    S.select(7); step(5); S.press(); step(3); S.release(); step(10); S.press(); step(200); S.release(); step(5); S.press(); step(3); S.release(); step(60); say.afterTime = { ...state(), time: L.time.phase };
    // called in the air: he hangs there while it is held, and falls when it is let go
    L.spells.select(13); step(30); const y0 = L.walker.feet.y; L.walker.vel.y = 9; L.walker.grounded = false; step(12); S.press(true); step(3); const y1 = L.walker.feet.y; step(120); const y2 = L.walker.feet.y; S.release(); step(90);
    say.hover = { rose: +(y1 - y0).toFixed(2), driftWhileHeld: +(y2 - y1).toFixed(2), afterLetGo: +(L.walker.feet.y - y0).toFixed(2), grounded: L.walker.grounded };
    return say;
  });
  for (const k in out) console.log(k, JSON.stringify(out[k]));
  console.log(errors.length ? `errors: ${errors.join(' | ')}` : 'no errors');
} finally { await b.close(); }
