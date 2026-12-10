// Check hand casting transitions without requiring a webcam. Serve dist on port 5550 first.
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--enable-gpu'] });
const errors = [];
let failed = 0;
const check = (ok, label, detail) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}: ${JSON.stringify(detail)}`);
  if (!ok) failed++;
};

try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 810 } });
  await context.addInitScript(() => localStorage.setItem('small-magic.settings', JSON.stringify({ language: 'zh-CN' })));
  const page = await context.newPage();
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto('http://127.0.0.1:5550/?sandbox&hands=fake&nopad&nomusic');
  await page.waitForFunction(() => window.lab?.ready && window.lab?.hands, null, { timeout: 90000 });
  await page.mouse.click(720, 405);
  const force = (pose, ms = 0) => page.evaluate((pose) => window.lab.hands.force(...pose), pose).then(async () => { if (ms) await page.waitForTimeout(ms); });
  const state = () => page.evaluate(() => {
    const L = window.lab, h = L.hands;
    return { doing: h.hand.doing, two: h.hand.two, burst: h.burst.held, spear: h.spear.held, gaze: h.stare.step, word: document.querySelector('#hands-word')?.textContent, labels: [...document.querySelectorAll('#spells .spell[data-move]')].map((el) => el.dataset.move) };
  });

  const start = await state();
  check(start.word === '请举起手' && start.labels.includes('食指指向') && start.labels.includes('胸前握拳'), 'Chinese hand prompts and spell labels', start);
  await force(['fist', 0.5, 0.7], 750);
  const charging = await state();
  check(charging.burst && charging.doing === 'fist', 'stable low fist starts Explosion', charging);
  await force(['open', 0.5, 0.7], 40);
  const blink = await state();
  check(blink.burst, 'one mistaken open frame keeps Explosion charging', blink);
  await force(['fist', 0.5, 0.7], 220);
  await force(['open', 0.5, 0.7], 260);
  const released = await state();
  check(!released.burst && released.doing === 'open', 'stable open hand releases Explosion', released);

  await force(['rest', 0.5, 0.6], 320);
  await force(['fist', 0.5, 0.42], 500);
  const spear = await state();
  check(spear.spear, 'stable raised fist starts Spear', spear);
  await force(['open', 0.5, 0.42], 40);
  const spearBlink = await state();
  check(spearBlink.spear, 'one mistaken open frame keeps Spear charging', spearBlink);
  await force([null], 700);
  const putAway = await state();
  check(!putAway.spear, 'lost hand cancels Spear without throwing', putAway);

  const two = ['rest', 0.5, 0.65, undefined, 0.65, 0.1, 0, 0, { two: true }];
  await force(two, 80);
  await force(['rest', 0.5, 0.65], 500);
  const twoBlink = await state();
  check(twoBlink.gaze === 'idle', 'brief two finger false positive does not start Gaze', twoBlink);
  await force(two, 900);
  const gaze = await state();
  check(gaze.gaze === 'aim', 'stable two fingers start Gaze', gaze);
  await page.screenshot({ path: '/tmp/small-magic-hands-zh.jpg', quality: 85 });
  await force([null], 1500);
  const gazeEnd = await state();
  check(gazeEnd.gaze === 'idle', 'lost hand ends Gaze', gazeEnd);

  await page.keyboard.press('p');
  await page.locator('#lobby button[data-do="settings"]').click();
  await page.locator('#lobby button[data-do="language"]').click();
  const english = await state();
  check(english.labels.includes('Point') && english.labels.includes('Fist low'), 'hand labels update when language changes', english.labels);

  await page.evaluate(() => localStorage.setItem('small-magic.settings', JSON.stringify({ language: 'zh-CN' })));
  const cover = await context.newPage();
  cover.on('pageerror', (error) => errors.push(error.message));
  await cover.goto('http://127.0.0.1:5550/?sandbox&hands&nopad&nomusic');
  await cover.waitForFunction(() => window.lab?.ready && document.querySelector('#hands-first'), null, { timeout: 90000 });
  const coverText = await cover.locator('#hands-first').innerText();
  check(coverText.includes('摄像头画面只在这台设备上处理') && coverText.includes('胸前握拳') && !coverText.includes('camera'), 'Chinese hand casting cover', coverText);
  await cover.close();

  check(errors.length === 0, 'no browser errors', errors.slice(0, 4));
} finally {
  await browser.close();
}
process.exit(failed ? 1 : 0);
