// Your dashes, where a fight gives you so many (the boss fight's, the arena's): one bar under your life, a part of it
// for each dash. What was just spent is seen a moment, white, and runs down to what is left; asked for with none
// left, the bar shakes red. Laid into the duel's painted life (duel-hud.js), whose sizes it is drawn in.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const CSS = `
  /* your dashes: one bar under your life, a part of it for each dash; what was just spent is seen a moment, white */
  #duel .dashes { position: absolute; left: calc(var(--u) * 14 + var(--lw) * .03); top: calc(var(--u) * 8 + var(--lw) * .32); width: calc(var(--lw) * .6); height: calc(var(--lw) * .032); border-radius: calc(var(--lw) * .016); background: linear-gradient(#fff8dc, #f3d58c 35%, #c99a45 65%, #7d5a22); box-shadow: 0 0 0 calc(var(--u) * 1) #2a1a08, 0 calc(var(--u) * 1) calc(var(--u) * 4) rgba(6,4,16,.85); }
  #duel .dashes .in { position: absolute; inset: calc(var(--lw) * .006); border-radius: calc(var(--lw) * .01); overflow: hidden; background: linear-gradient(#05030c, #1b1235 62%, #140d29); box-shadow: inset 0 calc(var(--u) * 2) calc(var(--u) * 3) rgba(0,0,0,.85); transition: background .2s; }
  #duel .dashes .in > i { position: absolute; top: 0; bottom: 0; left: 0; }
  #duel .dashes .lost { background: #fff; opacity: .7; }
  #duel .dashes .left { background: linear-gradient(#f4fdff, #a9e4f7 40%, #4fa3c6 85%, #2f6f8e); }
  #duel .dashes.low .left { background: linear-gradient(#c3ced3, #7f97a2 40%, #4b6470 85%, #33464f); }
  #duel .dashes .in > i.tick { width: calc(var(--u) * 1.4); margin-left: calc(var(--u) * -.7); background: rgba(11,7,22,.75); }
  #duel .dashes.full { box-shadow: 0 0 0 calc(var(--u) * 1) #2a1a08, 0 0 calc(var(--u) * 6) rgba(150,225,255,.6); }
  #duel .dashes.no { animation: dash-no .35s; }
  #duel .dashes.no .in { background: #7a1616; transition: none; }
  @keyframes dash-no { 0%, 100% { transform: none; } 20% { transform: translateX(calc(var(--u) * -4)); } 50% { transform: translateX(calc(var(--u) * 4)); } 80% { transform: translateX(calc(var(--u) * -2)); } }
`;

/** `dashes`: how many a full bar is; `dash()`: { left: how many are had, no: over nought while one was asked for and there was none }. */
export function createDashMeter({ dashes, dash }) {
  const el = document.createElement('div'); el.className = 'dashes';
  el.innerHTML = `<style>${CSS}</style><div class="in"><i class="lost"></i><i class="left"></i>${Array.from({ length: Math.max(0, dashes - 1) }, (_, i) => `<i class="tick" style="left:${(100 * (i + 1) / dashes).toFixed(3)}%"></i>`).join('')}</div>`;
  const meter = { left: el.querySelector('.left'), lost: el.querySelector('.lost'), had: -1, shown: dashes, hold: 0, w: '', lw: '' };
  return {
    el,
    update(dt) {
      const d = dash();
      // (what was spent stays white a moment, then runs down to what is left)
      if (meter.had >= 0 && d.left < meter.had - 0.5) meter.hold = 0.3;
      meter.had = d.left; meter.hold -= dt;
      if (d.left >= meter.shown) meter.shown = d.left; else if (meter.hold <= 0) meter.shown = Math.max(d.left, meter.shown - dashes * 1.5 * dt);
      const w = `${(100 * clamp(d.left / dashes, 0, 1)).toFixed(1)}%`, lw = `${(100 * clamp(meter.shown / dashes, 0, 1)).toFixed(1)}%`;
      if (w !== meter.w) { meter.w = w; meter.left.style.width = w; }
      if (lw !== meter.lw) { meter.lw = lw; meter.lost.style.width = lw; }
      el.classList.toggle('low', d.left < 1); el.classList.toggle('full', d.left >= dashes - 1e-3);
      el.classList.toggle('no', d.no > 0);
    },
  };
}
