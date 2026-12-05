// The Gaze cast over a building, with stills (shots/gaze-*.jpg): the eyes opening, each third of the way to the
// full weight, the full weight held, and after they shut. Prints how much fell at each, and any error.
//   node tools/gaze-look.mjs [keep|cottage|mill|abbey|field] [width] [--wide=metres] [--from=x,z] [--up=metres] [--eyes]
// --up: how far up the building the staff is pointed (the middle of the ball).
// --wide: how far aside of the middle the look is turned while it is held (the circle's radius). --eyes: looks up at them.
// Runs dist/ as served at http://127.0.0.1:5550/ (the sandbox), headless and muted, with the clock stepped by hand.
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
mkdirSync('shots', { recursive: true });
const args = process.argv.slice(2), flag = (k, d) => { const a = args.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const plain = args.filter((a) => !a.startsWith('--'));
const site = plain[0] ?? 'cottage', W = Number(plain[1] ?? 1600), H = Math.round(W * 9 / 16), wide = Number(flag('wide', '0')), eyes = args.includes('--eyes');
const SITES = { keep: [-22, 17], cottage: [-10, 30], mill: [22.5, 20.5], abbey: [27, 42], field: [0, -30], tower: [-60, 58] };
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--enable-unsafe-webgpu'] });
try {
  const p = await b.newPage({ viewport: { width: W, height: H } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message.slice(0, 300)));
  p.on('console', (m) => { if (m.type() === 'error' && !/404|GPU stall/.test(m.text())) errors.push(m.text().slice(0, 200)); });
  await p.goto(`http://127.0.0.1:5550/?sandbox&capture&nopad&nomusic${process.env.QUERY ?? ''}`);
  await p.waitForFunction(() => window.lab?.ready, null, { timeout: 180000 });
  const ready = await p.evaluate(({ site, SITES, from, up }) => {
    const L = window.lab, [sx, sz] = SITES[site];
    for (const id of ['hint', 'title', 'note', 'reset-tip']) { const e = document.getElementById(id); if (e) e.style.display = 'none'; }
    const [fx, fz] = from ? from.split(',').map(Number) : [sx + 20, sz - 24];
    L.teleport(fx, fz, sx, sz);
    L.step(1 / 60, 30);
    L.spells.select(13);
    L.step(1 / 60, 10);
    // the pitch that puts a point in the middle of the view (found by trying, whichever way the walker counts it)
    window.__look = (x, y, z) => {
      const T = L.THREE, target = new T.Vector3(x, y, z), dir = new T.Vector3(), d2 = new T.Vector3();
      for (let k = 0; k < 12; k++) { L.step(1 / 600, 1); const want = target.clone().sub(L.camera.position).normalize().y; L.camera.getWorldDirection(dir); const e = want - dir.y; L.walker.pitch += 0.05; L.step(1 / 600, 1); L.camera.getWorldDirection(d2); const g = (d2.y - dir.y) / 0.05; L.walker.pitch -= 0.05; if (Math.abs(g) > 1e-4) L.walker.pitch += e / g; }
    };
    window.__look(sx, L.ground(sx, sz) + up, sz);
    L.step(1 / 60, 2);
    return { has: Boolean(L.spells.gaze), ruin: Boolean(L.ruin), pieces: L.ruin?.count ?? 0 };
  }, { site, SITES, from: flag('from', null), up: Number(flag('up', '1')) });
  console.log('ready', JSON.stringify(ready));
  const shot = (name) => p.screenshot({ path: `shots/gaze-${site}${wide ? `-w${wide}` : ''}${eyes ? '-eyes' : ''}-${name}.jpg`, quality: 88 });
  const step = (n) => p.evaluate((n) => window.lab.step(1 / 60, n), n);
  const said = () => p.evaluate(() => { const L = window.lab, g = L.spells.gaze; return { phase: g.phase, r: +g.radius.toFixed(1), strength: +g.strength.toFixed(2), stage: g.stage, bore: g.bore, fallen: L.ruin?.fallen ?? 0, broken: L.ruin?.broken ?? 0 }; });
  await shot('0-before');
  await p.evaluate(() => window.lab.spells.press(true));
  await step(9); await shot('1-opening');
  await step(18);
  // (carried away from the middle: the circle is as wide as that; or up, to look them in the eye)
  if (wide) await p.evaluate(({ site, SITES, wide }) => { const L = window.lab, [sx, sz] = SITES[site], c = L.camera.position; L.walker.yaw += Math.atan(wide / Math.hypot(sx - c.x, sz - c.z)); }, { site, SITES, wide });
  await step(8);
  if (eyes) await p.evaluate(({ site, SITES }) => { const L = window.lab, [sx, sz] = SITES[site], g = L.spells.gaze; window.__look(sx, L.ground(sx, sz) + 9.5 + 0.5 * g.radius, sz); }, { site, SITES });
  await step(10); await shot('2-early'); console.log('0.75s', JSON.stringify(await said()));
  await step(30); await shot('3-first'); console.log('1.25s', JSON.stringify(await said()));
  await step(45); await shot('4-second'); console.log('2.0s', JSON.stringify(await said()));
  await step(45); await shot('5-nearly'); console.log('2.75s', JSON.stringify(await said()));
  await step(20); await shot('6-full'); console.log('3.1s', JSON.stringify(await said()));
  await step(70); await shot('7-held'); console.log('4.3s', JSON.stringify(await said()));
  await p.evaluate(() => window.lab.spells.release());
  await step(4); await shot('8-shut');
  await step(40); await shot('9-after'); console.log('after', JSON.stringify(await said()));
  await step(150); await shot('10-settled'); console.log('settled', JSON.stringify(await said()));
  const ms = await p.evaluate(() => { const t0 = performance.now(); window.lab.step(1 / 60, 30); return (performance.now() - t0) / 30; });
  console.log('ms a frame after', ms.toFixed(1));
  console.log(errors.length ? `errors: ${errors.join(' | ')}` : 'no errors');
} finally { await b.close(); }
