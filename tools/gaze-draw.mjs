// What is drawn while the Gaze is held over a place, and what each part of it costs: draw calls and triangles a
// frame, then the frame's cost with one thing after another switched off.   node tools/gaze-draw.mjs [stand x,z] [face x,z]
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';
guard(chromium);
const [fx, fz] = (process.argv[2] ?? '-36,30').split(',').map(Number), [tx, tz] = (process.argv[3] ?? '-60,58').split(',').map(Number);
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--enable-unsafe-webgpu'] });
try {
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  await p.goto('http://127.0.0.1:5550/?sandbox&capture&nopad&nomusic');
  await p.waitForFunction(() => window.lab?.ready, null, { timeout: 180000 });
  console.log(JSON.stringify(await p.evaluate(({ fx, fz, tx, tz }) => {
    const L = window.lab, gl = L.renderer.getContext(), px = new Uint8Array(4), info = L.renderer.info;
    info.autoReset = false;
    const frame = () => { info.reset(); const t = performance.now(); L.step(1 / 60, 1); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return performance.now() - t; };
    const avg = (n) => { let s = 0; for (let i = 0; i < n; i++) s += frame(); return +(s / n).toFixed(1); };
    L.teleport(fx, fz, tx, tz); L.step(1 / 60, 60);
    const out = { idle: { ms: avg(60), calls: info.render.calls, tris: info.render.triangles } };
    L.spells.select(13); L.step(1 / 60, 10); L.spells.press(true);
    for (let i = 0; i < 200; i++) { L.spells.gaze.hold?.(0); frame(); }
    out.held = { ms: avg(40), calls: info.render.calls, tris: info.render.triangles, fx: L.fx.count ?? L.fx.alive ?? null };
    // one thing off at a time, the Gaze still held
    const kinds = {};
    L.scene.traverse((o) => { if ((o.isMesh || o.isPoints || o.isLine) && o.visible) { const k = o.name || o.material?.name || o.type + (o.isInstancedMesh ? ':inst' + o.count : '') + ':' + (o.material?.type ?? ''); (kinds[k] ??= []).push(o); } });
    out.kinds = Object.entries(kinds).map(([k, v]) => [k, v.length]).sort((a, b) => b[1] - a[1]).slice(0, 14);
    const without = (name, off, on) => { off(); const ms = avg(25); on(); out['without ' + name] = ms; };
    const sm = L.renderer.shadowMap;
    without('shadows', () => { sm.enabled = false; }, () => { sm.enabled = true; });
    const spawn = L.fx.spawn; without('new particles', () => { L.fx.spawn = () => {}; for (let i = 0; i < 90; i++) frame(); }, () => { L.fx.spawn = spawn; });
    const hide = (test) => { const got = []; L.scene.traverse((o) => { if (o.visible && test(o)) { got.push(o); } }); return [() => got.forEach((o) => { o.visible = false; }), () => got.forEach((o) => { o.visible = true; })]; };
    { const [off, on] = hide((o) => o.isInstancedMesh && o.count > 1000); without('the pieces drawn', off, on); }
    { const [off, on] = hide((o) => o.material?.uniforms?.uOpen || o.material?.uniforms?.uWritten); without('the eyes', off, on); }
    { const d = L.post.dust; without('dust pass', () => { L.post.dust = () => {}; L.post.dust = (c) => d.call(L.post, c, null); }, () => { L.post.dust = d; }); }
    { const u = L.ruin.update; without('physics', () => { L.ruin.update = () => {}; }, () => { L.ruin.update = u; }); }
    out.again = avg(25);
    return out;
  }, { fx, fz, tx, tz })).replace(/},/g, '},\n'));
} finally { await b.close(); }
