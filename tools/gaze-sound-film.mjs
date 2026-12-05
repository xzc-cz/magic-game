// A film of the Gaze with its sound (shots/gaze-sound.mp4): the picture taken frame by frame with the clock stepped by
// hand, and the sound worked out alongside by tools/hear.mjs over the very same presses, then the two put together.
//   node tools/gaze-sound-film.mjs        (run tools/hear.mjs first: it writes shots/work/gaze.wav)
// The presses (in sixtieths of a second): 30 the mark, 34 let go, 70 pressed and held, 430 let go; eleven seconds in all.
import { mkdirSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const dir = 'shots/film-sound';
rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--enable-unsafe-webgpu'] });
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  await p.goto('http://127.0.0.1:5550/?sandbox&capture&nopad&nomusic');
  await p.waitForFunction(() => window.lab?.ready, null, { timeout: 180000 });
  await p.evaluate(() => { const L = window.lab; for (const id of ['hint', 'title', 'note', 'reset-tip']) { const e = document.getElementById(id); if (e) e.style.display = 'none'; } L.teleport(-36, 30, -60, 58); L.step(1 / 60, 20); });
  for (let f = 0, n = 0; f < 660; f++) {
    await p.evaluate((f) => { const L = window.lab; if (f === 30) { L.spells.select(13); L.spells.press(); } if (f === 34) L.spells.release(); if (f === 70) L.spells.press(); if (f === 430) L.spells.release(); L.step(1 / 60, 1); }, f);
    if (f % 2 === 1) await p.screenshot({ path: `${dir}/${String(n++).padStart(4, '0')}.jpg`, quality: 90 });
  }
} finally { await b.close(); }
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-i', `${dir}/%04d.jpg`, '-i', 'shots/work/gaze.wav', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '25', '-preset', 'slow', '-c:a', 'aac', '-b:a', '192k', '-shortest', 'shots/gaze-sound.mp4']);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', 'shots/gaze-sound.mp4', '-an', '-c:v', 'copy', 'shots/gaze-sound-silent.mp4']);
rmSync(dir, { recursive: true, force: true });
console.log('shots/gaze-sound.mp4');
