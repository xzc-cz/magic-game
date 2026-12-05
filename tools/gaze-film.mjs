// A short film of the Gaze over a building (shots/gaze-film-<site>.mp4, silent): frames taken with the clock stepped
// by hand, put together with ffmpeg.   node tools/gaze-film.mjs [keep|cottage|mill|abbey] [--from=x,z] [--wide=metres]
// Runs dist/ as served at http://127.0.0.1:5550/ (the sandbox), headless and muted.
import { mkdirSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const args = process.argv.slice(2), flag = (k, d) => { const a = args.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const site = args.find((a) => !a.startsWith('--')) ?? 'keep', wide = Number(flag('wide', '0')), W = 1280, H = 720;
const SITES = { keep: [-22, 17], cottage: [-10, 30], mill: [22.5, 20.5], abbey: [27, 42], tower: [-60, 58] };
// (--at=x,z: any other place to point at; the film is then named `ground`)
if (flag('at', null)) SITES[site] = flag('at', null).split(',').map(Number);
const dir = `shots/film-${site}`;
rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--enable-unsafe-webgpu'] });
try {
  const p = await b.newPage({ viewport: { width: W, height: H } });
  await p.goto('http://127.0.0.1:5550/?sandbox&capture&nopad&nomusic');
  await p.waitForFunction(() => window.lab?.ready, null, { timeout: 180000 });
  await p.evaluate(({ site, SITES, from, up }) => {
    const L = window.lab, [sx, sz] = SITES[site];
    for (const id of ['hint', 'title', 'note', 'reset-tip']) { const e = document.getElementById(id); if (e) e.style.display = 'none'; }
    const [fx, fz] = from ? from.split(',').map(Number) : [sx + 20, sz - 24];
    L.teleport(fx, fz, sx, sz); L.step(1 / 60, 30); L.spells.select(13); L.step(1 / 60, 10);
    const T = L.THREE, dir = new T.Vector3(), d2 = new T.Vector3();
    for (let k = 0; k < 12; k++) { L.step(1 / 600, 1); const want = new T.Vector3(sx, L.ground(sx, sz) + up, sz).sub(L.camera.position).normalize().y; L.camera.getWorldDirection(dir); const e = want - dir.y; L.walker.pitch += 0.05; L.step(1 / 600, 1); L.camera.getWorldDirection(d2); const g = (d2.y - dir.y) / 0.05; L.walker.pitch -= 0.05; if (Math.abs(g) > 1e-4) L.walker.pitch += e / g; }
  }, { site, SITES, from: flag('from', null), up: Number(flag('up', '5')) });
  let n = 0;
  const frames = async (count) => { for (let i = 0; i < count; i++) { await p.evaluate(() => window.lab.step(1 / 60, 2)); await p.screenshot({ path: `${dir}/${String(n++).padStart(4, '0')}.jpg`, quality: 90 }); } };
  await frames(15);
  await p.evaluate(() => window.lab.spells.press(true));
  await frames(22);
  // (dragged: the look is turned aside, slowly, and the ball widens with it; then brought half-way back)
  const turn = (by) => p.evaluate(({ site, SITES, by }) => { const L = window.lab, [sx, sz] = SITES[site], c = L.camera.position; L.walker.yaw += Math.atan(by / Math.hypot(sx - c.x, sz - c.z)); }, { site, SITES, by });
  if (wide) { for (let i = 0; i < 36; i++) { await turn(wide / 36); await frames(1); } await frames(20); for (let i = 0; i < 18; i++) { await turn(-wide / 36); await frames(1); } }
  await frames((wide ? 60 : 123) + Math.round(Number(flag('hold', '0')) * 30));
  await p.evaluate(() => window.lab.spells.release());
  await frames(75);
} finally { await b.close(); }
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-i', `${dir}/%04d.jpg`, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-an', `shots/gaze-film-${site}.mp4`]);
rmSync(dir, { recursive: true, force: true });
console.log(`shots/gaze-film-${site}.mp4`);
