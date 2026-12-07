// The Gaze cast by hand (src/hands.js), with no camera: the hand is said to be doing each thing in turn
// (?hands=fake, lab.hands.force). It must begin from two fingers held up and from nothing else, hang him in the
// air while it is aimed, bear down for a fist, stay up when the fist is opened, and come down when the hand goes.
//   node tools/serve.mjs dist 5571 &   CHROME=<chrome> node tools/hands-gaze-check.mjs [shots] [address]
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';
guard(chromium);
const out = process.argv[2] ?? 'shots', url = process.argv[3] ?? 'http://127.0.0.1:5571/';
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu'] });
const p = await (await b.newContext({ viewport: { width: 1600, height: 900 } })).newPage(); const errs = [], bad = [];
p.on('pageerror', (e) => errs.push(e.message.slice(0, 200))); p.on('console', (m) => { if (m.type() === 'error') errs.push('c: ' + m.text().slice(0, 160)); });
await p.goto(url + '?sandbox&hands=fake&nopad&nomusic');
await p.waitForFunction(() => window.lab?.ready && window.lab.hands, null, { timeout: 180000 });
await p.mouse.click(800, 450); await p.waitForTimeout(3000);
const at = async (name, hand, ms, want = {}) => {
  await p.evaluate((h) => window.lab.hands.force(...(h ?? [null])), hand); await p.waitForTimeout(ms);
  const s = await p.evaluate(() => { const L = window.lab, h = L.hands; return { step: h.stare.step, key: L.spells.cast.key, phase: L.gaze.phase, strength: +L.gaze.strength.toFixed(2), marking: L.gaze.marking, y: +L.walker.feet.y.toFixed(1), third: L.third, sun: L.zenith?.phase, blast: h.burst.held, tally: h.tally.gaze, away: h.tally.put_away, word: document.getElementById('hands-word')?.textContent }; });
  for (const [k, v] of Object.entries(want)) if (typeof v === 'function' ? !v(s[k]) : s[k] !== v) bad.push(`${name}: ${k} is ${s[k]}`);
  console.log(name, JSON.stringify(s)); await p.screenshot({ path: `${out}/hands-gaze-${name}.jpg`, quality: 85 });
  return s;
};
const two = (x, y) => ['rest', x, y, undefined, y, 0.1, 0, 0, { two: true }];
const g0 = (await at('0-nothing', null, 600, { step: 'idle' })).y;
await at('1-two-fingers', two(0.5, 0.7), 2200, { step: 'aim', key: 'gaze', marking: true, third: true, y: (y) => y > g0 + 12 });
await at('2-moved', two(0.56, 0.66), 1500, { step: 'aim', marking: true });
await at('3-fist', ['fist', 0.56, 0.67], 1200, { step: 'crush', phase: 'open', tally: 1 });
await at('4-held', ['fist', 0.56, 0.67], 2500, { step: 'crush', strength: (v) => v > 0.5 });
await at('5-opened', ['open', 0.45, 0.68], 2500, { step: 'aim', phase: 'idle', marking: true, y: (y) => y > g0 + 12 });
await at('6-fist-again', ['fist', 0.45, 0.69], 1500, { step: 'crush', tally: 2 });
await at('7-gone', null, 1200, { step: 'idle' });
await at('8-landed', null, 3000, { step: 'idle', third: false, marking: false, y: (y) => y < g0 + 0.5, away: 0 });
// (the spells of an open hand and of a fist are as they were, at any height, and do not begin it)
await at('9-fist-low', ['fist', 0.5, 0.7], 1500, { blast: true, step: 'idle' });
await at('10-opened', ['open', 0.5, 0.7], 2500, { blast: false, step: 'idle' });
await at('11-open-low', ['open', 0.5, 0.7], 1500, { step: 'idle' });
await at('12-open-high', ['open', 0.5, 0.44], 1500, { step: 'idle', key: 'zenith', sun: 'form' });
await at('13-gone', null, 1500, { step: 'idle' });
// (begun and let down with no fist: put away)
const was = (await at('14-two-fingers', two(0.5, 0.7), 2000, { step: 'aim' })).away;
await at('15-rest', ['rest', 0.5, 0.75], 2000, { step: 'idle', away: was + 1 });
console.log(bad.length || errs.length ? `FAILED\n${[...bad, ...errs].join('\n')}` : 'hands-gaze-check: passed');
await b.close(); process.exit(bad.length || errs.length ? 1 : 0);
