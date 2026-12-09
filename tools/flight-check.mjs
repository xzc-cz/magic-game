// Browser check for sandbox flight. Serve dist on port 5550 before running.
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--enable-gpu'] });
const errors = [];
let failed = 0;
const check = (ok, label, value) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}: ${JSON.stringify(value)}`);
  if (!ok) failed++;
};

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto('http://127.0.0.1:5550/?sandbox&capture&nopad&nomusic');
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 90000 });
  const run = (input, frames = 1) => page.evaluate(({ input, frames }) => {
    const L = window.lab;
    L.setInput(() => ({
      move: { x: 0, y: 0 }, look: { x: 0, y: 0 },
      jump: false, jumpHeld: false, fly: false, descend: false, drop: false,
      sprint: false, dash: false, view: false, pause: false,
      cast: null, spell: 0, zoom: 0, device: 'keyboard',
      ...input,
    }));
    L.step(1 / 60, frames);
    const w = L.walker, g = L.world.ground(w.feet.x, w.feet.z);
    return { x: w.feet.x, y: w.feet.y, z: w.feet.z, ground: g, flying: w.flying, grounded: w.grounded, dash: L.hop.t, dropping: L.dropping, canFly: w.canFly };
  }, { input, frames });

  const start = await run({});
  check(start.canFly && start.grounded, 'sandbox starts with flight available', start);
  const takeoff = await run({ fly: true });
  const climb = await run({ jumpHeld: true }, 90);
  check(takeoff.flying && climb.flying && climb.y - climb.ground > 5, 'G takes off and Space climbs', { takeoff, climb });
  await page.screenshot({ path: '/tmp/small-magic-flight.jpg', quality: 85 });

  const move = await run({ move: { x: 1, y: 1 }, sprint: true }, 50);
  check(Math.hypot(move.x - climb.x, move.z - climb.z) > 4, 'flight sprint and diagonal movement', move);
  const ceiling = await run({ jumpHeld: true }, 300);
  check(ceiling.y - ceiling.ground <= 24.02 && ceiling.y - ceiling.ground > 22, 'flight ceiling', ceiling);
  const descend = await run({ descend: true }, 330);
  check(descend.grounded && !descend.flying, 'Ctrl descends and lands', descend);

  const jump = await run({ jump: true, jumpHeld: true });
  const air = await run({}, 8);
  const second = await run({ jump: true, jumpHeld: true });
  check(!jump.grounded && !air.grounded && second.flying, 'second jump starts flight', { jump, air, second });
  const dash = await run({ dash: true, move: { x: 0, y: 1 } });
  check(dash.dash > 0 && dash.flying, 'dash works in flight', dash);
  await run({}, 40);
  const dive = await run({ drop: true });
  const landed = await run({}, 100);
  check(dive.dropping && !dive.flying && landed.grounded, 'Q dives and lands', { dive, landed });

  const chinese = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  chinese.on('pageerror', (error) => errors.push(error.message));
  await chinese.addInitScript(() => localStorage.setItem('small-magic.settings', JSON.stringify({ language: 'zh-CN' })));
  await chinese.goto('http://127.0.0.1:5550/?sandbox&nopad&nomusic');
  await chinese.waitForFunction(() => window.lab?.ready, null, { timeout: 90000 });
  const hint = await chinese.locator('#hint').innerText();
  check(hint.includes('G 切换飞行') && hint.includes('空格上升'), 'Chinese flight hint', hint);
  await chinese.mouse.click(640, 360);
  await chinese.keyboard.press('g');
  await chinese.waitForFunction(() => window.lab.walker.flying, null, { timeout: 5000 });
  const keyboard = await chinese.evaluate(() => ({ flying: window.lab.walker.flying, height: window.lab.walker.feet.y - window.lab.world.ground(window.lab.walker.feet.x, window.lab.walker.feet.z) }));
  check(keyboard.flying, 'quick G tap enables flight during play', keyboard);
  await chinese.goto('http://127.0.0.1:5550/?sandbox&boss&nopad&nomusic');
  await chinese.waitForFunction(() => window.lab?.ready, null, { timeout: 90000 });
  const boss = await chinese.evaluate(() => ({ canFly: window.lab.walker.canFly, hint: document.querySelector('#hint').innerText }));
  check(!boss.canFly && !boss.hint.includes('切换飞行'), 'boss mode keeps its own movement rules and hint', boss);
  await chinese.close();
  check(errors.length === 0, 'no browser errors', errors.slice(0, 5));
} finally {
  await browser.close();
}
process.exit(failed ? 1 : 0);
