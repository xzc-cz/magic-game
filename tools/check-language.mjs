// Run after `npm run build` and `npm run serve` to exercise both languages.
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const root = process.env.MAGIC_URL ?? 'http://127.0.0.1:5550/';
const browser = await chromium.launch({
  executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
  args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=metal', '--enable-gpu'],
});
const folder = resolve('shots/work/language');
mkdirSync(folder, { recursive: true });
const errors = [];
const ready = async (page) => {
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  await page.waitForFunction(() => window.lab?.ready || document.querySelector('#loading.failed'), null, { timeout: 90000 });
  if (await page.locator('#loading.failed').count()) throw new Error(await page.locator('#loading.failed').textContent());
};
const expect = (value, message) => { if (!value) throw new Error(message); };
const audit = async (page, label) => {
  if (!process.env.MAGIC_AUDIT) return;
  const words = await page.evaluate(() => {
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const found = new Set();
    while (walk.nextNode()) {
      const n = walk.currentNode, s = n.nodeValue.trim();
      if (!s || !/[A-Za-z]/.test(s) || !n.parentElement || /^(STYLE|SCRIPT)$/.test(n.parentElement.tagName)) continue;
      if (getComputedStyle(n.parentElement).display !== 'none' && getComputedStyle(n.parentElement).visibility !== 'hidden') found.add(s);
    }
    return [...found];
  });
  console.log(label, JSON.stringify(words));
};
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  await page.goto(root);
  await ready(page);
  expect(await page.getByText('Settings', { exact: true }).count(), 'English menu missing');
  await page.getByText('Settings', { exact: true }).click();
  expect(await page.locator('button[data-do="language"]').innerText() === 'LanguageEnglish', 'English language setting missing');
  await page.locator('button[data-do="language"]').click();
  expect(await page.locator('html').getAttribute('lang') === 'zh-CN', 'Chinese document language missing');
  expect((await page.locator('button[data-do="language"]').innerText()).includes('语言'), 'Chinese language setting missing');
  await audit(page, 'settings');
  await page.screenshot({ path: `${folder}/settings-zh.png` });
  await page.reload();
  await ready(page);
  expect(await page.getByText('设置', { exact: true }).count(), 'Chinese choice not saved after reload');
  await audit(page, 'main');
  await page.locator('#lobby button[data-do="bosses"]').click();
  expect(await page.locator('#bosses .head').innerText() === '首领战', 'Chinese boss page missing');
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${folder}/bosses-zh.png` });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(350);
  await page.locator('#lobby button[data-do="controls"]').click();
  expect((await page.locator('#lobby .keys').innerText()).includes('移动'), 'Chinese controls missing');
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${folder}/controls-zh.png` });
  await page.keyboard.press('Escape');
  await page.getByText('设置', { exact: true }).click();
  await page.locator('button[data-do="language"]').click();
  expect(await page.locator('html').getAttribute('lang') === 'en', 'English document language not restored');
  expect((await page.locator('button[data-do="language"]').innerText()).includes('Language'), 'English setting not restored');
  await page.close();

  const context = await browser.newContext({ viewport: { width: 1600, height: 900 } });
  await context.addInitScript(() => localStorage.setItem('small-magic.settings', JSON.stringify({ language: 'zh-CN' })));
  const sandbox = await context.newPage();
  await sandbox.goto(`${root}?sandbox&challenge`);
  await ready(sandbox);
  expect(await sandbox.getByText('奥术试炼', { exact: true }).count(), 'Chinese trial title missing');
  expect((await sandbox.locator('#challenge .goal').innerText()).includes('击中'), 'Chinese trial goal missing');
  await sandbox.locator('#begin').click();
  await sandbox.waitForTimeout(600);
  await audit(sandbox, 'challenge');
  await sandbox.screenshot({ path: `${folder}/challenge-zh.png` });
  await sandbox.keyboard.press('Tab');
  await sandbox.waitForTimeout(200);
  expect(await sandbox.locator('#book .pg.l .h').innerText() === '法术', 'Chinese spellbook heading missing');
  await sandbox.screenshot({ path: `${folder}/book-zh.png` });
  const noteText = await sandbox.evaluate(() => {
    window.lab.book.show(0, true);
    return document.querySelector('#book .pg.r').innerText;
  });
  expect(noteText.includes('丢失的帽子'), `Chinese spellbook notes missing: ${noteText.slice(0, 300)}`);
  await sandbox.close();

  const duel = await context.newPage();
  await duel.goto(root);
  await ready(duel);
  await duel.getByText('练习', { exact: true }).click();
  await duel.waitForTimeout(900);
  expect((await duel.locator('#duel .round small').innerText()).includes('回合'), 'Chinese duel HUD missing');
  await audit(duel, 'duel');
  await duel.screenshot({ path: `${folder}/duel-zh.png` });
  await duel.keyboard.press('KeyP');
  await duel.waitForTimeout(200);
  expect(await duel.getByText('继续', { exact: true }).count(), 'Chinese pause menu missing');
  await duel.close();
  await context.close();
  expect(errors.length === 0, `Browser errors: ${errors.join('; ')}`);
  console.log('Language switch, persistence, sandbox trial, duel HUD, and pause menu passed.');
} finally {
  await browser.close();
}
