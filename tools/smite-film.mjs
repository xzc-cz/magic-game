// A film of Smite (shots/smite-<name>.mp4, silent) and a sheet of the moments about its strike (shots/smite-<name>.jpg):
// held so long, facing a place, and let go; seen as the player sees it, from behind the wizard.
//   node tools/smite-film.mjs [name] [--at=x,z] [--from=x,z] [--hold=2.4] [--up=3]
// Runs dist/ as served at http://127.0.0.1:5550/ (the sandbox), headless and muted, the clock stepped by hand.
import { mkdirSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const args = process.argv.slice(2), flag = (k, d) => { const a = args.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const name = args.find((a) => !a.startsWith('--')) ?? 'tower', [sx, sz] = flag('at', '-60,58').split(',').map(Number), [fx, fz] = flag('from', '-36,30').split(',').map(Number), hold = Number(flag('hold', '2.4')), up = Number(flag('up', '3')), W = 1280, H = 720;
const dir = `shots/film-smite-${name}`;
rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--enable-unsafe-webgpu'] });
const errors = [];
try {
  const p = await b.newPage({ viewport: { width: W, height: H } });
  p.on('pageerror', (e) => errors.push(e.message.slice(0, 300)));
  await p.goto('http://127.0.0.1:5550/?sandbox&capture&nopad&nomusic');
  await p.waitForFunction(() => window.lab?.ready, null, { timeout: 180000 });
  await p.evaluate(({ sx, sz, fx, fz, up }) => {
    const L = window.lab;
    for (const id of ['hint', 'title', 'note', 'reset-tip']) { const e = document.getElementById(id); if (e) e.style.display = 'none'; }
    L.teleport(fx, fz, sx, sz); L.step(1 / 60, 30);
    L.spells.select(L.SPELLS ? L.SPELLS.findIndex((s) => s.key === 'smite') : 14); L.step(1 / 60, 10);
    const T = L.THREE, d1 = new T.Vector3(), d2 = new T.Vector3();
    for (let k = 0; k < 12; k++) { L.step(1 / 600, 1); const want = new T.Vector3(sx, L.ground(sx, sz) + up, sz).sub(L.camera.position).normalize().y; L.camera.getWorldDirection(d1); const e = want - d1.y; L.walker.pitch += 0.05; L.step(1 / 600, 1); L.camera.getWorldDirection(d2); const g = (d2.y - d1.y) / 0.05; L.walker.pitch -= 0.05; if (Math.abs(g) > 1e-4) L.walker.pitch += e / g; }
  }, { sx, sz, fx, fz, up });
  let n = 0;
  // (--chest, with --near and --direct: looking at him himself, not at the place, so that how he stands can be judged)
  // (--near: seen from close by his right side and a little behind, still looking at the place, so that his throw can be judged)
  const near = args.includes('--near'), side = Number(flag('beside', '4.5'));
  const frames = async (count) => { for (let i = 0; i < count; i++) { await p.evaluate(({ near, side, sx, sz, chest }) => { const L = window.lab; if (near) { const f = L.walker.feet, dx = sx - f.x, dz = sz - f.z, d = Math.hypot(dx, dz) || 1, g = L.ground(sx, sz); L.view([f.x - dx / d * 2.2 - dz / d * side, f.y + 1.6, f.z - dz / d * 2.2 + dx / d * side], chest ? [f.x, f.y + 1.1, f.z] : [f.x + dx / d * 6, f.y - 0.9, f.z + dz / d * 6]); } L.step(1 / 60, 2); }, { near, side, sx, sz, chest: args.includes('--chest') }); await p.screenshot({ path: `${dir}/${String(n++).padStart(4, '0')}.jpg`, quality: 90 }); } };
  await frames(12);
  // (--side: seen from one side, looking at the place it is thrown at, so that the angles of the spear can be judged)
  if (args.includes('--side')) await p.evaluate(({ sx, sz, fx, fz }) => { const L = window.lab, dx = sx - fx, dz = sz - fz, d = Math.hypot(dx, dz), g = L.ground(sx, sz); L.view([(sx + fx) / 2 - dz / d * 30, g + 9, (sz + fz) / 2 + dx / d * 30], [sx - dx * 0.35, g + 5, sz - dz * 0.35]); }, { sx, sz, fx, fz });
  // (--direct=h: not aimed by the eye; it is told the place itself, h metres up over --at, so that a cast at a wall can be tried)
  const direct = flag('direct', null);
  if (direct === null) { await p.evaluate(() => window.lab.spells.press()); await frames(Math.round(hold * 30)); }
  else { await p.evaluate(() => window.lab.spells.smite.begin()); for (let i = 0; i < Math.round(hold * 30); i++) { await p.evaluate(({ sx, sz, h }) => { const L = window.lab; L.spells.smite.hold(1 / 30, new L.THREE.Vector3(sx, L.ground(sx, sz) + h, sz)); }, { sx, sz, h: Number(direct) }); await frames(1); } }
  const let0 = n;
  console.log('held', JSON.stringify(await p.evaluate(() => window.lab.spells.smite.lies)));
  if (direct === null) await p.evaluate(() => window.lab.spells.release()); else await p.evaluate(({ sx, sz, h }) => { const L = window.lab; L.spells.smite.release(new L.THREE.Vector3(sx, L.ground(sx, sz) + h, sz)); }, { sx, sz, h: Number(direct) });
  await frames(40); console.log('planted', JSON.stringify(await p.evaluate(() => window.lab.spells.smite.lies))); await frames(150);
  console.log(JSON.stringify(await p.evaluate(() => { const L = window.lab, s = L.spells.smite; return { phase: s?.phase, might: s && +s.might.toFixed(2), fallen: L.ruin?.fallen, broken: L.ruin?.broken }; })), `let go at frame ${let0}`);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-i', `${dir}/%04d.jpg`, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-an', `shots/smite-${name}.mp4`]);
  // (the sheet: a little before it is let go, to a second and a half after)
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-start_number', String(Math.max(0, let0 - 6)), '-framerate', '30', '-i', `${dir}/%04d.jpg`, '-vf', "select='not(mod(n,7))',scale=480:-1,tile=6x4", '-frames:v', '1', `shots/smite-${name}.jpg`]);
} finally { await b.close(); }
rmSync(dir, { recursive: true, force: true });
console.log(errors.length ? `errors: ${errors.join(' | ')}` : 'no errors', `shots/smite-${name}.mp4`);
