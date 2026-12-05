// What the Gaze costs, a frame at a time, and where: a cast held so long on open ground (or wherever), each frame of
// the game's own stepping timed, and the ground's and the physics' doings timed inside it.
//   node tools/gaze-cost.mjs [x,z to stand] [x,z to face] [seconds held]
// Runs dist/ as served at http://127.0.0.1:5550/ (the sandbox), headless and muted. (No picture is drawn to a screen,
// so this is the cost of the game's own work, not of the graphics card's.)
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const [fx, fz] = (process.argv[2] ?? '26,52').split(',').map(Number), [tx, tz] = (process.argv[3] ?? '4,70').split(',').map(Number), held = Number(process.argv[4] ?? 7);
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--enable-unsafe-webgpu'] });
try {
  const p = await b.newPage({ viewport: { width: Number(process.env.W ?? 1280), height: Number(process.env.H ?? 720) } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message.slice(0, 300)));
  await p.goto(`http://127.0.0.1:5550/?sandbox&capture&nopad&nomusic${process.env.QUERY ?? ''}`);
  await p.waitForFunction(() => window.lab?.ready, null, { timeout: 180000 });
  const told = await p.evaluate(({ fx, fz, tx, tz, held }) => {
    const L = window.lab, cost = {}, calls = {};
    const wrap = (o, name, as) => { const f = o?.[name]; if (typeof f !== 'function') return; o[name] = function (...a) { const t = performance.now(); try { return f.apply(this, a); } finally { cost[as] = (cost[as] ?? 0) + performance.now() - t; calls[as] = (calls[as] ?? 0) + 1; } }; };
    for (const n of ['dig', 'gash', 'scour', 'tellDug', 'bare', 'mark']) wrap(L.world, n, `world.${n}`);
    for (const n of ['press', 'heave', 'update', 'step']) wrap(L.ruin, n, `ruin.${n}`);
    wrap(L.fx, 'spawn', 'fx.spawn');
    L.teleport(fx, fz, tx, tz); L.step(1 / 60, 60);
    const laps = [], px = new Uint8Array(4); let n = 0; const frame = () => { const was = { ...cost }; const t = performance.now(); L.step(1 / 60, 1); { const gl = L.renderer.getContext(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } const d = performance.now() - t; n++; if (d > 30) laps.push([n, +d.toFixed(0), Object.entries(cost).map(([k, v]) => [k, Math.round(v - (was[k] ?? 0))]).filter(([, v]) => v > 1).map(([k, v]) => `${k} ${v}`).join(', ')]); return d; };
    for (const n of ['render', 'dust', 'shock']) wrap(L.post, n, `post.${n}`);
    wrap(L.fx, 'update', 'fx.update'); wrap(L.spells, 'update', 'spells.update'); wrap(L.world, 'update', 'world.update'); wrap(L.fire, 'update', 'fire.update'); wrap(L.me, 'update', 'me.update');
    const stat = (a) => { const s = [...a].sort((x, y) => x - y); return { mean: +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(1), p95: +s[Math.floor(s.length * 0.95)].toFixed(1), worst: +s[s.length - 1].toFixed(1), over33: a.filter((v) => v > 33).length }; };
    const idle = []; for (let i = 0; i < 90; i++) idle.push(frame());
    for (const k in cost) { cost[k] = 0; calls[k] = 0; }
    L.spells.select(13); L.step(1 / 60, 10); L.spells.press(true);
    const cast = []; for (let i = 0; i < Math.round(held * 60); i++) cast.push(frame());
    L.spells.release();
    const after = []; for (let i = 0; i < 180; i++) after.push(frame());
    // (and again, somewhere else: what was only the first time's cost is gone from this one)
    laps.push('again'); L.teleport(45, -80, 68, -68); for (let i = 0; i < 60; i++) frame(); L.spells.press(true); const again = []; for (let i = 0; i < Math.round(held * 60); i++) again.push(frame()); L.spells.release(); for (let i = 0; i < 120; i++) frame();
    const spikes = cast.map((v, i) => [i, +v.toFixed(0)]).filter(([, v]) => v > 33).slice(0, 30);
    return {  idle: stat(idle), cast: stat(cast), after: stat(after), again: stat(again), cost: Object.fromEntries(Object.entries(cost).map(([k, v]) => [k, `${v.toFixed(0)} ms / ${calls[k]}`]).filter(([, v]) => !v.startsWith('0 ms / 0'))) };
  }, { fx, fz, tx, tz, held });
  console.log(JSON.stringify(told, null, 1));
  console.log(errors.length ? `errors: ${errors.join(' | ')}` : 'no errors');
} finally { await b.close(); }
