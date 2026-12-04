// Times the dive spell (Nadir) frame by frame in the built page (dist/), headless and muted, with the clock stepped by
// hand: what every frame costs (the game's own work, then the card's, waited for), phase by phase; how much of that is
// the spell's own (its update, and its meshes, its marks and what it asks of the page, found by drawing the frame again
// without each and taking the difference); and what the dearest frames were.
//   node tools/nadir-perf.mjs [--name perf] [--size 1920x1080] [--query "q=low"] [--throttle 4] [--path click|hold]
//                             [--ab 6] [--at "0,-40,0,20"] [--casts 1]
// --throttle: the processor slowed so many times (Chrome's own). --ab: the with-and-without drawing, every so many
// frames (0: never). --casts: cast so many times over (the second has nothing left to build).
// Writes shots/work/<name>.json (every frame) and says the sums of it.
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const here = resolve(fileURLToPath(import.meta.url), '..', '..');
const args = process.argv.slice(2);
const flag = (name, fallback) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : fallback; };
const out = resolve(here, 'shots/work');
const [width, height] = flag('size', '1920x1080').split('x').map(Number);
const name = flag('name', 'perf'), throttle = Number(flag('throttle', 1)), every = Number(flag('ab', 6)), casts = Number(flag('casts', 1));
const at = flag('at', '0,-40,0,20').split(',').map(Number), path = flag('path', 'click');
mkdirSync(out, { recursive: true });
const root = resolve(here, flag('root', 'dist')); // (--root: another build, to set beside this one)
const types = { '.webp': 'image/webp', '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm', '.ogg': 'audio/ogg' };
const server = createServer((req, res) => {
  let file = normalize(join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!file.startsWith(root) || !existsSync(file)) return void res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
  createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', `--use-angle=${process.env.ANGLE ?? 'd3d11'}`, '--enable-gpu', '--enable-unsafe-webgpu'] });
let failed = false;
try {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  const problems = [];
  page.on('console', (m) => { if (m.type() === 'error') problems.push(`${m.type()}: ${m.text().slice(0, 600)}`); });
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}\n${(e.stack ?? '').slice(0, 600)}`));
  await page.goto(`http://127.0.0.1:${server.address().port}/?capture&nopad&sandbox&nosound&${flag('query', '')}`);
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 180000 });
  if (throttle > 1) { const cdp = await page.context().newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle }); }
  const made = await page.evaluate(([at, probing, grouping]) => {
    const L = window.lab, R = L.renderer, gl = R.getContext(), px = new Uint8Array(4), N = L.nadir;
    L.teleport(...at);
    L.setInput(() => ({ move: { x: 0, y: 0 }, walk: false, sprint: false, strafe: false, jump: false, look: { x: 0, y: 0 }, zoom: 0, device: 'keyboard' }));
    L.step(1 / 60, 40);
    R.info.autoReset = false;
    const T = { nadir: 0, fx: 0, draw: 0, ruin: 0, fire: 0 };
    let last = null;
    const timed = (obj, what, key, keep) => { const f = obj[what]; obj[what] = function (...a) { if (keep) last = a; const t = performance.now(); try { return f.apply(this, a); } finally { T[key] += performance.now() - t; } }; };
    timed(N, 'update', 'nadir'); timed(L.fx, 'update', 'fx'); timed(L.post, 'render', 'draw', true);
    if (L.ruin) timed(L.ruin, 'update', 'ruin');
    timed(L.fire, 'step', 'fire');
    // (--probe: what the spell asks of the meadow, of what stands in it, of fire and of the marks, each timed and counted, frame by frame)
    let PR = {};
    const probe = (obj, of, names) => names.forEach((n) => { if (typeof obj?.[n] !== 'function') return; const f = obj[n], key = `${of}.${n}`; obj[n] = function (...a) { const t = performance.now(); try { return f.apply(this, a); } finally { const p = (PR[key] ??= [0, 0]); p[0] += performance.now() - t; p[1]++; } }; });
    if (probing) { probe(L.world, 'world', ['dig', 'gash', 'tellDug', 'boil', 'mark', 'blow', 'digPlan', 'aim']); probe(L.ruin, 'ruin', ['blast', 'heave', 'ray']); probe(L.fire, 'fire', ['ignite', 'scorch', 'kindle']); probe(L.fx, 'fx', ['spawn']); }
    // (the card is waited for: one point of the picture is read back)
    const wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const drawn = () => { let least = 1e9; for (let i = 0; i < 3; i++) { const t = performance.now(); L.post.render(...last); wait(); least = Math.min(least, performance.now() - t); } return least; };
    window.__perf = {
      frame(ab) {
        T.nadir = T.fx = T.draw = T.ruin = T.fire = 0; R.info.reset(); PR = {};
        const t0 = performance.now(); L.step(1 / 60, 1); const t1 = performance.now(); wait(); const t2 = performance.now();
        const row = { ph: N.phase + (N.still ? '*' : '') + (N.since >= 0 ? '+' : ''), total: t2 - t0, js: t1 - t0, nadir: T.nadir, fx: T.fx, draw: T.draw, ruin: T.ruin, fire: T.fire, calls: R.info.render.calls, tris: R.info.render.triangles, marks: L.fx.count };
        if (probing) { const keep = Object.entries(PR).filter(([, p]) => p[0] > 0.05 || p[1] > 20); if (keep.length) row.probe = Object.fromEntries(keep.map(([k, p]) => [k, [Math.round(p[0] * 100) / 100, p[1]]])); }
        if (ab) {
          // drawn again as it stands; then without the spell's own meshes; then without the marks; then without what it asks of the page
          const all = drawn(), own = N.drawn, was = own.map((m) => m.visible), fxWas = L.fx.group.visible;
          own.forEach((m) => (m.visible = false));
          const bare = drawn();
          L.fx.group.visible = false;
          const none = drawn();
          L.post.dust(L.camera, null); L.post.nova(null); L.post.sear(L.camera, null, 0);
          const plain = drawn();
          L.fx.group.visible = fxWas; own.forEach((m, i) => (m.visible = was[i]));
          row.ab = { all, meshes: all - bare, marks: bare - none, page: none - plain };
          // (--groups: and each kind of thing by itself: drawn again without only it)
          if (grouping) {
            const P = N.parts, kinds = { collar: [P.collar], halo: [P.halo], tail: [P.tail], shell: [P.shell], dome: [P.dome], aura: [P.aura], beam: [P.beam, P.core], trail: [P.trail], spot: [P.spot], gates: P.gates.map((g) => g.mesh), rings: P.rings.map((g) => g.mesh), bolts: P.bolts.map((g) => g.mesh), cloud: [P.cloud], soft: [L.fx.group.children[0]], gale: [L.fx.group.children[1]], light: [L.fx.group.children[2]] };
            const by = {};
            for (const [k, ms] of Object.entries(kinds)) {
              const on = ms.filter((m) => m.visible && (m.count === undefined || m.count > 0));
              if (!on.length) continue;
              on.forEach((m) => (m.visible = false)); const without = drawn(); on.forEach((m) => (m.visible = true));
              if (all - without > 0.15) by[k] = all - without;
            }
            row.by = by;
          }
        }
        const r3 = (o) => { for (const k in o) { if (typeof o[k] === 'number') o[k] = Math.round(o[k] * 1000) / 1000; else if (o[k] && typeof o[k] === 'object') r3(o[k]); } return o; };
        return r3(row);
      },
    };
    const s = R.getDrawingBufferSize(new L.THREE.Vector2());
    return { grade: L.grade.name, buffer: [s.x, s.y], parts: N.drawn.length, gl: gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER) };
  }, [at, args.includes('--probe'), args.includes('--groups')]);
  console.log(JSON.stringify(made), `throttle ${throttle}`);
  const rows = [];
  const run = async (frames, events, tag) => {
    let e = 0;
    for (let f = 0; f < frames; f++) {
      const now = f / 60;
      while (e < events.length && events[e][0] <= now + 1e-6) {
        const [, what] = events[e++];
        if (what === 'down') await page.evaluate(() => { window.lab.spells.select(13); window.lab.spells.press(); });
        else await page.evaluate(() => window.lab.spells.release());
      }
      const row = await page.evaluate((ab) => window.__perf.frame(ab), every > 0 && f % every === 0);
      rows.push({ tag, f, ...row });
    }
  };
  await run(120, [], 'idle');
  const events = path === 'hold' ? [[0, 'down'], [7.3, 'up']] : [[0, 'down'], [3.4, 'up'], [7.1, 'down'], [7.25, 'up']];
  for (let c = 1; c <= casts; c++) { await run(19 * 60, events, `cast${c}`); if (c < casts) await run(240, [], 'between'); }
  writeFileSync(join(out, `${name}.json`), JSON.stringify({ made, throttle, size: [width, height], rows }));
  // ---- the sums of it ----
  const sorted = (a) => a.slice().sort((x, y) => x - y), mid = (a) => (a.length ? sorted(a)[Math.floor(a.length / 2)] : 0), top = (a, p = 0.95) => (a.length ? sorted(a)[Math.min(a.length - 1, Math.floor(a.length * p))] : 0), most = (a) => (a.length ? Math.max(...a) : 0);
  const f1 = (v) => v.toFixed(1).padStart(5), f2 = (v) => v.toFixed(2).padStart(5);
  // (a part of the cast: by its phase, and the long aftermath by how far into it)
  let shockAt = null;
  const partOf = (r) => {
    if (r.tag === 'idle' || r.tag === 'between') return r.tag;
    if (r.ph === 'after+') { if (shockAt === null) shockAt = r.f; const s = (r.f - shockAt) / 60; return s < 1.2 ? 'after 0-1.2' : s < 3.6 ? 'after 1.2-3.6' : s < 5.3 ? 'after 3.6-5.3' : 'after, back'; }
    return r.ph;
  };
  for (let c = 1; c <= casts; c++) {
    shockAt = null;
    const mine = rows.filter((r) => r.tag === `cast${c}` || (c === 1 && r.tag === 'idle')), groups = new Map();
    for (const r of mine) { const k = partOf(r); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); }
    console.log(`\n== cast ${c}. ms a frame: all of it (middle, 95th, most) | the game's own work (middle/most), of it: drawing, the spell, ruin, fire, marks (most) | calls, triangles, marks (most) | drawn again (middle/most): all, the spell's meshes, its marks, the page`);
    for (const [k, g] of groups) {
      const col = (key) => g.map((r) => r[key]), ab = g.filter((r) => r.ab), cab = (key) => ab.map((r) => r.ab[key]);
      console.log(`${k.padEnd(14)}n${String(g.length).padStart(4)} | ${f1(mid(col('total')))} ${f1(top(col('total')))} ${f1(most(col('total')))} | js ${f1(mid(col('js')))}/${f1(most(col('js')))} draw ${f1(most(col('draw')))} nadir ${f1(most(col('nadir')))} ruin ${f1(most(col('ruin')))} fire ${f1(most(col('fire')))} fx ${f1(most(col('fx')))} | ${String(most(col('calls'))).padStart(3)} ${(most(col('tris')) / 1e6).toFixed(2)}M ${String(most(col('marks'))).padStart(5)}` + (ab.length ? ` | all ${f1(mid(cab('all')))}/${f1(most(cab('all')))} meshes ${f2(mid(cab('meshes')))}/${f2(most(cab('meshes')))} marks ${f2(mid(cab('marks')))}/${f2(most(cab('marks')))} page ${f2(mid(cab('page')))}/${f2(most(cab('page')))}` : ''));
    }
    const worst = rows.filter((r) => r.tag === `cast${c}`).sort((a, b) => b.total - a.total).slice(0, 12);
    console.log('dearest frames: ' + worst.map((r) => `${(r.f / 60).toFixed(2)}s ${r.ph} ${r.total.toFixed(1)} (js ${r.js.toFixed(1)}: draw ${r.draw.toFixed(1)} nadir ${r.nadir.toFixed(1)} ruin ${r.ruin.toFixed(1)} fire ${r.fire.toFixed(1)})`).join(' · '));
    if (args.includes('--probe')) for (const r of rows.filter((r) => r.tag === `cast${c}` && r.probe).sort((a, b) => b.nadir - a.nadir).slice(0, 14).sort((a, b) => a.f - b.f)) console.log(`  ${(r.f / 60).toFixed(2)}s ${r.ph.padEnd(7)} nadir ${r.nadir.toFixed(1).padStart(5)} js ${r.js.toFixed(1).padStart(5)} | ` + Object.entries(r.probe).map(([k, p]) => `${k} ${p[0]}ms x${p[1]}`).join(', '));
    if (args.includes('--groups')) {
      // (each kind of thing: the most it cost in any frame, when, and its middle cost over the frames it was there)
      const kinds = new Map();
      for (const r of rows.filter((r) => r.tag === `cast${c}` && r.by)) for (const [k, v] of Object.entries(r.by)) { if (!kinds.has(k)) kinds.set(k, []); kinds.get(k).push([v, r.f, r.ph]); }
      for (const [k, a] of [...kinds].sort((x, y) => Math.max(...y[1].map((v) => v[0])) - Math.max(...x[1].map((v) => v[0])))) { const m = a.slice().sort((x, y) => y[0] - x[0])[0]; console.log(`  ${k.padEnd(7)} most ${m[0].toFixed(2)} ms at ${(m[1] / 60).toFixed(2)}s (${m[2]}), middle ${mid(a.map((v) => v[0])).toFixed(2)} over ${a.length} looks, from ${(Math.min(...a.map((v) => v[1])) / 60).toFixed(1)}s to ${(Math.max(...a.map((v) => v[1])) / 60).toFixed(1)}s`); }
    }
    const all = rows.filter((r) => r.tag === `cast${c}`).map((r) => r.total), base = mid(rows.filter((r) => r.tag === 'idle').map((r) => r.total));
    console.log(`the cast: middle ${f1(mid(all))}, 95th ${f1(top(all))}, 99th ${f1(top(all, 0.99))}, most ${f1(most(all))}; frames over twice the idle frame (${base.toFixed(1)}): ${all.filter((v) => v > base * 2).length}`);
  }
  if (problems.length) console.log('problems:\n' + [...new Set(problems)].slice(0, 8).join('\n'));
} catch (e) {
  failed = true;
  console.log('FAILED:', e.message.slice(0, 600));
} finally {
  await browser.close();
  server.close();
}
process.exit(failed ? 1 : 0);
