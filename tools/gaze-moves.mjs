// A film of the Gaze's three ways on the great tower (shots/gaze-moves.mp4, silent): three taps, each one blow;
// then, the meadow put back, held and turned aside (the tower falls that way); then, put back again, held and turned
// up (it falls into the sky) and let go.   node tools/gaze-moves.mjs [taps|aside|up|all]
// Runs dist/ as served at http://127.0.0.1:5550/ (the sandbox), headless and muted, with the clock stepped by hand.
import { mkdirSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const which = process.argv[2] ?? 'all', SITE = [-60, 58], FROM = [-36, 30];
const dir = 'shots/film-moves';
rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--enable-unsafe-webgpu'] });
const marks = [];
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message.slice(0, 300)));
  await p.goto('http://127.0.0.1:5550/?sandbox&capture&nopad&nomusic');
  await p.waitForFunction(() => window.lab?.ready, null, { timeout: 180000 });
  const stand = () => p.evaluate(({ SITE, FROM }) => {
    const L = window.lab, [sx, sz] = SITE;
    for (const id of ['hint', 'title', 'note', 'reset-tip']) { const e = document.getElementById(id); if (e) e.style.display = 'none'; }
    L.teleport(FROM[0], FROM[1], sx, sz); L.step(1 / 60, 20); L.spells.select(13); L.step(1 / 60, 6);
    const T = L.THREE, d1 = new T.Vector3(), d2 = new T.Vector3();
    for (let k = 0; k < 12; k++) { L.step(1 / 600, 1); const want = new T.Vector3(sx, L.ground(sx, sz) + 7, sz).sub(L.camera.position).normalize().y; L.camera.getWorldDirection(d1); const e = want - d1.y; L.walker.pitch += 0.05; L.step(1 / 600, 1); L.camera.getWorldDirection(d2); const g = (d2.y - d1.y) / 0.05; L.walker.pitch -= 0.05; if (Math.abs(g) > 1e-4) L.walker.pitch += e / g; }
  }, { SITE, FROM });
  let n = 0;
  const frames = async (count) => { for (let i = 0; i < count; i++) { await p.evaluate(() => window.lab.step(1 / 60, 2)); await p.screenshot({ path: `${dir}/${String(n++).padStart(4, '0')}.jpg`, quality: 90 }); } };
  const press = () => p.evaluate(() => window.lab.spells.press()), release = () => p.evaluate(() => window.lab.spells.release());
  const said = (what) => p.evaluate((what) => { const L = window.lab, g = L.spells.gaze; return `${what}: gaze ${g.phase}, mark ${L.spells.spotting}, way ${[g.way.x, g.way.y, g.way.z].map((v) => v.toFixed(2))}, fallen ${L.ruin.fallen}`; }, what).then((t) => console.log(t));
  const turn = async (yaw, pitch, over) => { for (let i = 0; i < over; i++) { await p.evaluate(({ yaw, pitch, over }) => { const L = window.lab; L.walker.yaw += yaw / over; L.walker.pitch += pitch / over; }, { yaw, pitch, over }); await frames(1); } };
  // which way the walker counts pitch: found by trying
  const upSign = await p.evaluate(() => { const L = window.lab, T = L.THREE, a = new T.Vector3(), c = new T.Vector3(); L.step(1 / 600, 1); L.camera.getWorldDirection(a); L.walker.pitch += 0.05; L.step(1 / 600, 1); L.camera.getWorldDirection(c); L.walker.pitch -= 0.05; L.step(1 / 600, 1); return c.y > a.y ? 1 : -1; });

  if (which === 'all' || which === 'taps') {
    await stand(); await frames(12);
    await press(); await frames(2); await release(); await frames(14); await said('mark out');
    for (let k = 0; k < 3; k++) { marks.push(n); await press(); await frames(2); await release(); await frames(34); await said(`tap ${k + 1}`); }
    await frames(40);
  }
  if (which === 'all' || which === 'aside') {
    await p.evaluate(() => { window.lab.spells.cancelSpot(); window.lab.reset(); window.lab.step(1 / 60, 40); });
    await stand(); await frames(10);
    await p.evaluate(() => window.lab.spells.press(true)); await frames(24); marks.push(n);
    await turn(0.34, 0, 24); await frames(70); await said('aside');
    await release(); await frames(70);
  }
  if (which === 'all' || which === 'up') {
    await p.evaluate(() => { window.lab.spells.cancelSpot(); window.lab.reset(); window.lab.step(1 / 60, 40); });
    await stand(); await frames(10);
    await p.evaluate(() => window.lab.spells.press(true)); await frames(24); marks.push(n);
    const y0 = await p.evaluate(() => { const L = window.lab, d = new L.THREE.Vector3(); L.camera.getWorldDirection(d); return d.y; });
    await turn(0, 0.2 * upSign, 12);
    const y1 = await p.evaluate(() => { const L = window.lab, d = new L.THREE.Vector3(); L.camera.getWorldDirection(d); return d.y; });
    // (whichever way that went, on up from there)
    await turn(0, (y1 > y0 ? 0.25 : -0.65) * upSign, 16); await frames(60); await said('up');
    await release(); await frames(90); await said('let go');
  }
  console.log(errors.length ? `errors: ${errors.join(' | ')}` : 'no errors');
} finally { await b.close(); }
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-i', `${dir}/%04d.jpg`, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '26', '-preset', 'slow', '-an', 'shots/gaze-moves.mp4']);
console.log('marks', marks.join(','));
rmSync(dir, { recursive: true, force: true });
