// 全部聲音都即時合成，不需要音檔。
let ctx, out, noise, loops = {};
export const audio = {
  muted: false,
  start() {
    if (ctx) { ctx.resume?.(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    try { ctx = new A(); } catch { return; }
    out = ctx.createGain(); out.gain.value = this.muted ? 0 : .55; out.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.loop('room', 220, .4, .012); this.loop('wheel', 300, 1.2, 0); this.loop('rustle', 3600, .7, 0);
  },
  mute(m) { this.muted = m; if (out) out.gain.setTargetAtTime(m ? 0 : .55, ctx.currentTime, .05); },
  loop(n, f, q, g) { const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), v = ctx.createGain(); s.buffer = noise; s.loop = true; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; v.gain.value = g; s.connect(b).connect(v).connect(out); s.start(); loops[n] = { v, b }; },
  level(n, g, f) { if (!ctx) return; loops[n].v.gain.setTargetAtTime(g, ctx.currentTime, .06); if (f) loops[n].b.frequency.setTargetAtTime(f, ctx.currentTime, .08); },
  hiss(f, q, g, len, when = 0) { if (!ctx) return; const t = ctx.currentTime + when, s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), v = ctx.createGain(); s.buffer = noise; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(.0004, t + len); s.connect(b).connect(v).connect(out); s.start(t, Math.random()); s.stop(t + len); },
  tone(f0, f1, len, g = .1, type = 'sine', when = 0) { if (!ctx) return; const t = ctx.currentTime + when, o = ctx.createOscillator(), v = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); v.gain.setValueAtTime(.0004, t); v.gain.linearRampToValueAtTime(g, t + len * .2); v.gain.exponentialRampToValueAtTime(.0004, t + len); o.connect(v).connect(out); o.start(t); o.stop(t + len + .02); },
  step(soft) { this.hiss(soft ? 2600 : 1500, soft ? .8 : 3, soft ? .035 : .05, .05); },
  crunch() { this.hiss(2300 + Math.random() * 900, 4, .22, .05); this.hiss(4200, 3, .12, .03, .03); },
  sip() { this.tone(520, 900, .07, .07); },
  pop() { this.tone(300, 700, .07, .12); },
  thud() { this.tone(130, 50, .2, .3); this.hiss(700, .7, .2, .18); },
  human() { for (let i = 0; i < 6; i++) { this.hiss(120, 1.2, .5, .22, i * .62); } },
  click() { this.hiss(3000, 5, .3, .03); },
  squeak(v = 1) { if (v < .7) { this.tone(700, 1900, .32, .12, 'triangle'); this.tone(750, 2100, .36, .12, 'triangle', .36); } else { this.tone(2100 * v, 3000 * v, .07, .07); this.tone(2700 * v, 1900 * v, .09, .06, 'sine', .08); } },
  chime() { [660, 880, 1320].forEach((f, i) => this.tone(f, f, .35, .06, 'sine', i * .09)); },
};
