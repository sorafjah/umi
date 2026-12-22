// 音はすべてその場で合成（音声ファイルなし）
let ac, out, mus, sfx, wind, eng, nb, on = true, step = 0, next = 0, mood = 0;
const hz = n => 440 * 2 ** ((n - 69) / 12);
// 4/4拍子のオリジナル曲。1小節=16こ
const CH = [[38, 62, 65, 69], [34, 58, 62, 65], [36, 60, 64, 67], [38, 62, 65, 69], [34, 58, 62, 65], [36, 60, 64, 67], [41, 60, 65, 69], [33, 57, 61, 64]];
const m = s => s.trim().split(/\s+/).map(v => v === '.' ? 0 : +v);
const ME = m(`74 . . 77 . . 81 . . . 79 77 . . 76 . 77 . . 74 . . 70 . . . . . 74 . 76 . 76 . . 79 . . 84 . . . 82 81 . . 79 . 81 . . . . . 77 . 74 . . . 72 . 74 .
 74 . . 77 . . 82 . . . 81 79 . . 77 . 79 . . 76 . . 84 . . . 82 81 . . 79 . 81 . . 77 . . 72 . . . 81 . . . 84 . 81 . . . 76 . 73 . 69 . . . 73 . 76 .`);
const CG = [[41, 60, 65, 69], [36, 60, 64, 67], [38, 62, 65, 69], [34, 58, 62, 65]], MG = m(`81 . . 84 . . 89 . . . 88 86 . . 84 . 88 . . 84 . . 79 . . . 84 . 86 . 88 . 89 . . 86 . . 81 . . . 86 . 88 . 89 . 86 . . 82 . . 77 . . . 82 . 84 . 86 .`);
function tone(f, t, d, type, v, dst = mus, slide) {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0006, t + d); o.connect(g).connect(dst); o.start(t); o.stop(t + d + .02);
}
function noise(t, d, f0, f1, v, dst = sfx, type = 'lowpass', at = .006) {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; s.loop = true; f.type = type; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + d);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + at); g.gain.exponentialRampToValueAtTime(.0006, t + d); s.connect(f).connect(g).connect(dst); s.start(t, Math.random()); s.stop(t + d + .02);
}
function sched() {
  if (!on || ac.state !== 'running') return; if (next < ac.currentTime) next = ac.currentTime + .05;
  while (next < ac.currentTime + .22) {
    const T = next, joy = mood === 3, C = joy ? CG : CH, M = joy ? MG : ME, c = C[Math.floor(step / 16) % C.length], i = step % 16, e = 60 / (mood === 0 ? 118 : mood === 2 ? 156 : 148) / 4;
    if (i % 2 === 0) tone(hz(c[0] + (i % 8 === 6 ? 12 : 0)), T, e * 1.8, 'sawtooth', mood ? .1 : .05);
    if (i === 0) c.slice(1).forEach(n => tone(hz(n), T, e * 15, 'triangle', .035));
    if ([0, 3, 6, 10, 12].includes(i)) c.slice(1).forEach(n => tone(hz(n), T, e * 1.7, 'sawtooth', .02));
    tone(hz(c[1 + (i * 2 + (i >> 2)) % 3] + 12), T, e * 1.4, 'triangle', .035);
    if (mood) { if (i % 4 === 0) tone(150, T, .16, 'sine', .5, mus, 42); if (i % 8 === 4) { noise(T, .16, 5200, 1400, .2, mus); tone(210, T, .08, 'triangle', .14, mus, 130); } noise(T, i % 4 === 2 ? .09 : .03, 9000, 8000, i % 4 === 2 ? .07 : .035, mus, 'highpass'); if (mood === 2 && i >= 12) tone(120 - (i - 12) * 14, T, .12, 'sine', .3, mus, 50); }
    const n = M[step % M.length]; if (n) { tone(hz(n), T, e * 3.4, 'square', mood ? .04 : .022); tone(hz(n) * 1.005, T, e * 3.4, 'sawtooth', mood ? .028 : .012); }
    step++; next += e;
  }
}
export const audio = {
  start() {
    if (ac) { ac.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A(); ac.resume();
    const cp = ac.createDynamicsCompressor(); out = ac.createGain(); out.gain.value = on ? .75 : 0; out.connect(cp).connect(ac.destination); mus = ac.createGain(); mus.gain.value = .7; mus.connect(out); sfx = ac.createGain(); sfx.gain.value = .9; sfx.connect(out);
    nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; s.loop = true; q.type = 'bandpass'; q.frequency.value = 600; g.gain.value = 0; s.connect(q).connect(g).connect(sfx); s.start(); wind = { q, g };
    const f = ac.createBiquadFilter(), eg = ac.createGain(), o = [1, 1.5, .5].map(r => { const x = ac.createOscillator(); x.type = 'sawtooth'; x.frequency.value = 60 * r; x.connect(f); x.start(); return [x, r]; }); f.type = 'lowpass'; f.frequency.value = 500; eg.gain.value = 0; f.connect(eg).connect(sfx); eng = { o, f, g: eg }; setInterval(sched, 60);
  },
  set(v) { on = v; if (ac) out.gain.setTargetAtTime(v ? .75 : 0, ac.currentTime, .05); },
  pause(p) { if (ac) p ? ac.suspend() : ac.resume(); },
  mood(v) { if (v !== mood) { mood = v; step = 0; } },
  tick(v, air, low, boost, vol) {
    if (!ac) return; const t = ac.currentTime, f = 48 + v * 1.5 + (air ? 46 : 0) - low * 14 + boost * 26; eng.o.forEach(([o, r]) => o.frequency.setTargetAtTime(f * r, t, .07)); eng.f.frequency.setTargetAtTime(320 + v * 11 + boost * 700, t, .1); eng.g.gain.setTargetAtTime(vol * (air ? .035 : .06), t, .08);
    wind.g.gain.setTargetAtTime(vol * (.03 + v * .0022 + (air ? .05 : 0)), t, .12); wind.q.frequency.setTargetAtTime(400 + v * 22, t, .15);
  },
  fx(n, v = 1) {
    if (!ac || ac.state !== 'running') return; const t = ac.currentTime;
    ({
      splash() { noise(t, .8, 3200, 260, .55 * v); tone(95, t, .28, 'sine', .4 * v, sfx, 36); }, low() { noise(t, .12, 500, 1500, .14, sfx, 'bandpass'); },
      jump() { noise(t, .5, 500, 4200, .3 * v, sfx, 'bandpass', .05); tone(170, t, .4, 'triangle', .2 * v, sfx, 640); }, spin() { noise(t, .22, 900, 2600, .2, sfx, 'bandpass', .08); },
      trick() { [74, 81, 86, 93].forEach((k, i) => tone(hz(k), t + i * .05, .4, 'square', .075, sfx)); }, gate() { tone(hz(76 + Math.min(v, 10) * 2), t, .3, 'triangle', .26, sfx); tone(hz(83 + Math.min(v, 10) * 2), t + .07, .35, 'triangle', .22, sfx); },
      boost() { noise(t, 1.3, 300, 5200, .4, sfx, 'bandpass', .1); tone(90, t, .8, 'sawtooth', .16, sfx, 420); }, full() { [86, 93].forEach((k, i) => tone(hz(k), t + i * .09, .3, 'sine', .2, sfx)); },
      hit() { noise(t, .7, 900, 90, .9); tone(110, t, .5, 'sine', .7, sfx, 30); }, bump() { tone(140, t, .14, 'square', .13, sfx, 70); }, count() { tone(hz(69), t, .3, 'square', .13, sfx); }, go() { tone(hz(81), t, .8, 'square', .15, sfx); },
      thunder() { noise(t + .25, 2.8, 420, 50, .8, sfx, 'lowpass', .06); }, rumble() { noise(t, 6, 60, 190, .9, sfx, 'lowpass', 3); }, whale() { tone(190, t, 1.6, 'sine', .3, sfx, 420); tone(285, t + .3, 1.5, 'sine', .12, sfx, 150); }, goal() { [77, 81, 84, 89, 84, 89].forEach((k, i) => { tone(hz(k), t + i * .11, .5, 'square', .08, sfx); tone(hz(k - 12), t + i * .11, .5, 'triangle', .16, sfx); }); }
    })[n]();
  }
};
