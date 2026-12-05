// A short film of the Gaze cast from the air (shots/gaze-jump.mp4, silent): he jumps, the mark is taken out (the
// world all but stops and he hangs), the mark is carried to the building, the eyes are opened there and held, the
// ball is widened, and it is let go.   node tools/gaze-jump.mjs [keep|cottage|mill|abbey] [--from=x,z]
// Runs dist/ as served at http://127.0.0.1:5550/ (the sandbox), headless and muted, with the clock stepped by hand.
import { mkdirSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const args = process.argv.slice(2), flag = (k, d) => { const a = args.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const site = args.find((a) => !a.startsWith('--')) ?? 'keep';
const SITES = { keep: [-22, 17], cottage: [-10, 30], mill: [22.5, 20.5], abbey: [27, 42] };
const dir = 'shots/film-jump';
rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--enable-unsafe-webgpu'] });
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message.slice(0, 300)));
  await p.goto('http://127.0.0.1:5550/?sandbox&capture&nopad&nomusic');
  await p.waitForFunction(() => window.lab?.ready, null, { timeout: 180000 });
  await p.evaluate(({ site, SITES, from }) => {
    const L = window.lab, [sx, sz] = SITES[site];
    for (const id of ['hint', 'title', 'note', 'reset-tip']) { const e = document.getElementById(id); if (e) e.style.display = 'none'; }
    const [fx, fz] = from ? from.split(',').map(Number) : [sx + 20, sz - 24];
    L.teleport(fx, fz, sx, sz); L.step(1 / 60, 30); L.spells.select(13); L.step(1 / 60, 10);
    // (he begins looking a good way to one side of the building, and down at the ground nearer by)
    L.walker.yaw -= 0.5; L.walker.pitch -= 0.1; L.step(1 / 60, 2);
  }, { site, SITES, from: flag('from', null) });
  let n = 0;
  const frames = async (count) => { for (let i = 0; i < count; i++) { await p.evaluate(() => window.lab.step(1 / 60, 2)); await p.screenshot({ path: `${dir}/${String(n++).padStart(4, '0')}.jpg`, quality: 90 }); } };
  const said = (what) => p.evaluate((what) => { const L = window.lab, w = L.walker.feet; return `${what}: up ${(w.y - L.ground(w.x, w.z)).toFixed(2)} m, mark ${L.spells.spotting}, gaze ${L.spells.gaze.phase}`; }, what).then((t) => console.log(t));
  await frames(10);
  // a jump, and another in the air
  await p.evaluate(() => { const L = window.lab; L.walker.vel.y = 9.5; L.walker.grounded = false; });
  await frames(9);
  // a click: the mark is out
  await p.evaluate(() => window.lab.spells.press()); await frames(2); await p.evaluate(() => window.lab.spells.release());
  await said('mark out');
  // the mark is carried across to the building
  for (let i = 0; i < 40; i++) { await p.evaluate(() => { const L = window.lab; L.walker.yaw += 0.5 / 40; L.walker.pitch += 0.1 / 40; }); await frames(1); }
  await frames(8); await said('before the cast');
  // pressed and held: the eyes open there
  await p.evaluate(() => window.lab.spells.press());
  await frames(30); await said('held 1 s');
  // widened, by turning the look aside
  for (let i = 0; i < 30; i++) { await p.evaluate(() => { window.lab.walker.yaw += 0.2 / 30; }); await frames(1); }
  await frames(60); await said('held 4 s');
  await p.evaluate(() => window.lab.spells.release());
  await frames(60); await said('let go');
  console.log(errors.length ? `errors: ${errors.join(' | ')}` : 'no errors');
} finally { await b.close(); }
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-i', `${dir}/%04d.jpg`, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '24', '-an', 'shots/gaze-jump.mp4']);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', 'shots/gaze-jump.mp4', '-vf', "select='eq(n,24)+eq(n,45)+eq(n,66)+eq(n,95)+eq(n,150)+eq(n,215)',scale=640:-1,tile=3x2", '-frames:v', '1', 'shots/gaze-jump-sheet.jpg']);
rmSync(dir, { recursive: true, force: true });
