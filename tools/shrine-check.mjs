// The Shrine, cast and looked over: that it is in hand as the staff is made; that held and let go it comes to nothing;
// that both of its kinds run from the hush to the day put back and leave nothing behind (no water, no dome, the grass
// up again); that the key that says which kind takes up no other spell; that R in the middle of it takes it all back;
// that another spell, and time stopped, in the middle of it break nothing; and that a pad says which kind by its
// shoulders and by its d-pad.
//   node tools/shrine-check.mjs
// Runs dist/ as served at http://127.0.0.1:5550/ (the sandbox), headless and muted, in real time: about two minutes.
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--enable-unsafe-webgpu'] });
let bad = 0;
const check = (ok, what, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'}  ${what}${detail ? `: ${detail}` : ''}`); if (!ok) bad++; };
const open = async (query, pad = false) => {
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  p.said = []; p.on('pageerror', (e) => p.said.push(e.message.slice(0, 240)));
  if (pad) await p.addInitScript(() => {
    const pad = { id: 'Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) };
    window.pretend = pad; navigator.getGamepads = () => [pad, null, null, null];
  });
  await p.goto(`http://127.0.0.1:5550/?sandbox&nomusic${pad ? '' : '&nopad'}${query}`);
  await p.waitForFunction(() => window.lab?.ready, null, { timeout: 180000 });
  if (!pad) await p.mouse.click(640, 360);
  await p.waitForTimeout(1500);
  return p;
};
const state = (p) => p.evaluate(() => { const L = window.lab, d = L.spells.domain, U = L.air.uniforms; return { phase: d.phase, kind: d.kind, hand: L.spells.cast.key, bar: L.spells.bar.join(' '), wet: d.wet, flood: U.uFlood.value.w, made: d.made, grade: d.grade, black: d.black, ring: U.uRing.value[0].w, cleave: L.spells.cleave.phase, tip: document.getElementById('cut-tip')?.hidden ? '' : document.getElementById('cut-tip')?.textContent ?? '', underfoot: L.world.flooded?.(L.walker.feet.x, L.walker.feet.z) ?? false }; });
const until = async (p, f, ms) => { const t0 = Date.now(); for (;;) { const s = await state(p); if (f(s)) return s; if (Date.now() - t0 > ms) return null; await p.waitForTimeout(100); } };
const whole = (s) => s && s.phase === 'idle' && !s.wet && s.flood === 0 && s.grade === 0 && s.black === 0 && s.ring === 0;
const B = { l1: 4, r1: 5, r2: 7, left: 14, right: 15 };
const hold = (p, name, down = true) => p.evaluate(([i, down]) => { const x = window.pretend.buttons[i]; x.pressed = down; x.touched = down; x.value = down ? 1 : 0; }, [B[name], down]);
const tap = async (p, name) => { await hold(p, name, true); await p.waitForTimeout(90); await hold(p, name, false); await p.waitForTimeout(90); };
try {
  // --- by the keys ---
  let p = await open('');
  let s = await state(p);
  check(s.hand === 'domain' && whole(s) && s.bar === '12 11 4 5 6 7 8 9 10', 'as the staff is made, the Shrine is on the first key and in hand (Fire is in the book), and nothing of it is there', JSON.stringify({ hand: s.hand, bar: s.bar, phase: s.phase }));
  await p.evaluate(() => { window.lab.teleport(-22, 35, -22, 17); });
  await p.mouse.down(); s = await until(p, (x) => x.phase === 'choose', 2000);
  check(Boolean(s) && /Slow/.test(s?.tip ?? '') && /Fast/.test(s?.tip ?? ''), 'held: it waits to be told which, and says how', s?.tip);
  await p.mouse.up(); await p.waitForTimeout(500); s = await state(p);
  check(whole(s), 'let go untold: it comes to nothing', s.phase);
  await p.mouse.down(); await until(p, (x) => x.phase === 'choose', 2000);
  await p.keyboard.press('Digit2'); s = await until(p, (x) => x.phase === 'live', 4000);
  check(Boolean(s) && s.kind === 'shrine' && s.hand === 'domain', 'told 2: the fast one stands, and the key took up no other spell', JSON.stringify(s && { kind: s.kind, hand: s.hand }));
  await p.mouse.up(); await p.waitForTimeout(1200); s = await state(p);
  check(s.wet && s.flood === 1 && s.underfoot && s.made > 800, 'while it stands: its floor of water lies there, whoever stands in it wades, and its cuts fall', JSON.stringify({ wet: s.wet, flood: s.flood, underfoot: s.underfoot, made: s.made }));
  s = await until(p, (x) => x.phase === 'finale', 9000); check(Boolean(s), 'it comes to its end: the fan');
  s = await until(p, (x) => x.phase === 'fall', 4000); check(Boolean(s), 'and it breaks');
  s = await until(p, (x) => x.phase === 'idle', 4000); await p.waitForTimeout(400); s = await state(p);
  check(whole(s), 'and nothing of it is left: no water, no dome, the grass up again', JSON.stringify(s));
  check(!p.said.length, 'with no error', p.said.join(' | '));
  // (the slow one; R in the middle of it; and it can be cast again)
  await p.keyboard.press('KeyR'); await p.waitForTimeout(2500);
  await p.mouse.down(); await until(p, (x) => x.phase === 'choose', 3000);
  await p.keyboard.press('Digit1'); s = await until(p, (x) => x.phase === 'live', 4000);
  check(Boolean(s) && s.kind === 'classic' && s.hand === 'domain', 'told 1: the slow one stands', JSON.stringify(s && { kind: s.kind, hand: s.hand }));
  await p.mouse.up();
  const struck = await until(p, (x) => x.cleave !== 'idle', 3000);
  check(Boolean(struck), 'and its great Cleaves fall');
  await p.waitForTimeout(1500); await p.keyboard.press('KeyR'); await p.waitForTimeout(1200); s = await state(p);
  check(whole(s), 'R in the middle of it: all of it is taken back', JSON.stringify(s));
  check(!p.said.length, 'with no error', p.said.join(' | '));
  // (another spell taken up in the middle of it, and cast; then time stopped)
  await p.waitForTimeout(1500);
  await p.mouse.down(); await until(p, (x) => x.phase === 'choose', 3000); await p.keyboard.press('Digit2'); await until(p, (x) => x.phase === 'live', 4000); await p.mouse.up();
  await p.waitForTimeout(800);
  await p.keyboard.press('Digit3'); await p.waitForTimeout(150); s = await state(p);
  check(s.hand !== 'domain' && s.phase === 'live', 'another spell is taken up while it stands, and it goes on', JSON.stringify({ hand: s.hand, phase: s.phase }));
  await p.mouse.down(); await p.waitForTimeout(700); await p.mouse.up(); await p.waitForTimeout(600);
  await p.evaluate(() => { const L = window.lab; for (let q = 0; q < 20; q++) { L.spells.select(q); if (L.spells.cast.key === 'time') break; } });
  await p.mouse.down(); await p.waitForTimeout(1500); await p.mouse.up();
  s = await until(p, (x) => x.phase === 'idle', 20000); await p.waitForTimeout(500); s = await state(p);
  check(whole(s), 'through another spell cast and time stopped in the middle of it, it ends whole', JSON.stringify(s));
  check(!p.said.length, 'with no error', p.said.join(' | '));
  await p.close();

  // --- by a pad ---
  p = await open('', true);
  await tap(p, 'left'); await p.waitForTimeout(300);
  await p.evaluate(() => { window.lab.teleport(-22, 35, -22, 17); });
  await hold(p, 'r2'); s = await until(p, (x) => x.phase === 'choose', 3000);
  check(Boolean(s) && /Slow/.test(s?.tip ?? '') && /^L1/.test(s?.tip ?? ''), 'a pad: the trigger held, it waits, and says how in the pad\'s own marks', s?.tip);
  await tap(p, 'l1'); s = await until(p, (x) => x.phase === 'live', 4000);
  check(Boolean(s) && s.kind === 'classic' && s.hand === 'domain', 'the left shoulder: the slow one, and the shoulder took up no other spell', JSON.stringify(s && { kind: s.kind, hand: s.hand }));
  await hold(p, 'r2', false); await p.evaluate(() => window.lab.spells.reset()); await p.waitForTimeout(2500);
  await hold(p, 'r2'); await until(p, (x) => x.phase === 'choose', 3000);
  await tap(p, 'r1'); s = await until(p, (x) => x.phase === 'live', 4000);
  check(Boolean(s) && s.kind === 'shrine' && s.hand === 'domain', 'the right shoulder: the fast one', JSON.stringify(s && { kind: s.kind, hand: s.hand }));
  await hold(p, 'r2', false); await p.evaluate(() => window.lab.spells.reset()); await p.waitForTimeout(2500);
  await hold(p, 'r2'); await until(p, (x) => x.phase === 'choose', 3000);
  await tap(p, 'left'); s = await until(p, (x) => x.phase === 'live', 4000);
  check(Boolean(s) && s.kind === 'classic', 'the d-pad, left: the slow one', s?.kind);
  await hold(p, 'r2', false); await p.evaluate(() => window.lab.spells.reset()); await p.waitForTimeout(2500);
  await hold(p, 'r2'); await until(p, (x) => x.phase === 'choose', 3000);
  await tap(p, 'right'); s = await until(p, (x) => x.phase === 'live', 4000);
  check(Boolean(s) && s.kind === 'shrine', 'the d-pad, right: the fast one', s?.kind);
  await hold(p, 'r2', false);
  s = await until(p, (x) => x.phase === 'idle', 14000); await p.waitForTimeout(400); s = await state(p);
  check(whole(s), 'and by a pad too it ends whole', JSON.stringify(s));
  check(!p.said.length, 'with no error', p.said.join(' | '));
  await p.close();
} finally { await b.close(); }
console.log(bad ? `\n${bad} FAILED` : '\nall ok');
process.exit(bad ? 1 : 0);
