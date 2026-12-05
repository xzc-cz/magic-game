// The row of spells at the top left, as it is drawn (shots/hud.png), with one of them chosen.   node tools/hud-shot.mjs [spell number, from 0]
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';
guard(chromium);
mkdirSync('shots', { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--enable-unsafe-webgpu'] });
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
  await p.goto('http://127.0.0.1:5550/?sandbox&capture&nopad&nomusic');
  await p.waitForFunction(() => window.lab?.ready, null, { timeout: 180000 });
  await p.evaluate((n) => { const L = window.lab; L.step(1 / 60, 20); L.spells.select(n); L.step(1 / 60, 10); }, Number(process.argv[2] ?? 13));
  await p.waitForTimeout(600);
  await p.screenshot({ path: 'shots/hud.png', clip: { x: 0, y: 0, width: 700, height: 110 } });
  console.log('shots/hud.png');
} finally { await b.close(); }
