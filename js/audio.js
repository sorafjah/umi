// 音はすべてその場で合成（音声ファイルなし）
let ac, out, mus, sfx, wind, sea, nb, on = true, step = 0, next = 0, mood = 0, timer;
const hz = n => 440 * 2 ** ((n - 69) / 12);
// 6/8拍子のオリジナル曲（ニ短調）。1小節=6つ
const CH = [[38, 62, 65, 69], [36, 60, 64, 67], [34, 58, 62, 65], [33, 57, 61, 64], [38, 62, 65, 69], [41, 60, 65, 69], [31, 58, 62, 67], [33, 57, 61, 64]];
const ME = [74, 0, 77, 76, 0, 74, 72, 0, 76, 79, 0, 0, 77, 0, 74, 70, 0, 74, 73, 0, 76, 69, 0, 0, 74, 0, 77, 81, 0, 79, 77, 0, 76, 77, 0, 72, 70, 0, 74, 79, 0, 77, 76, 0, 73, 69, 0, 0];
const CG = [[38, 62, 66, 69], [43, 59, 62, 67], [45, 61, 64, 69], [38, 62, 66, 69]], MG = [78, 0, 81, 86, 0, 83, 83, 0, 79, 74, 0, 79, 81, 0, 76, 85, 0, 81, 86, 0, 0, 81, 0, 0];

function tone(f, t, d, type, v, dst = mus, slide) {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .012); g.gain.exponentialRampToValueAtTime(.0006, t + d); o.connect(g).connect(dst); o.start(t); o.stop(t + d + .02);
}
function noise(t, d, f0, f1, v, dst = sfx, type = 'lowpass', at = .01) {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; s.loop = true; f.type = type; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + d);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + at); g.gain.exponentialRampToValueAtTime(.0006, t + d); s.connect(f).connect(g).connect(dst); s.start(t, Math.random()); s.stop(t + d + .02);
}
function loop(f, type) { const s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; s.loop = true; q.type = type; q.frequency.value = f; q.Q.value = .8; g.gain.value = 0; s.connect(q).connect(g).connect(sfx); s.start(); return { q, g }; }
function sched() {
  if (!on || ac.state !== 'running') return;
  if (next < ac.currentTime) next = ac.currentTime + .05;
  while (next < ac.currentTime + .25) {
    const T = next, joy = mood === 3, C = joy ? CG : CH, m = joy ? MG : ME, b = Math.floor(step / 6) % C.length, i = step % 6, c = C[b], e = 60 / (mood >= 2 ? 196 : 176);
    if (i === 0) { tone(hz(c[0]), T, .8, 'triangle', .3); if (mood > 0) c.slice(1).forEach(n => tone(hz(n), T, e * 6.4, 'sawtooth', .018)); }
    if (i === 3) tone(hz(c[0] + 7), T, .5, 'triangle', .2);
    tone(hz(c[1 + [0, 1, 2, 1, 2, 1][i]]), T, .22, 'triangle', .055);
    if (mood >= 1) { if (i === 0) tone(110, T, .22, 'sine', .4, mus, 42); if (i === 3 || (mood === 2 && i === 5)) noise(T, .12, 1800, 700, .09, mus); if (mood >= 2) noise(T, .04, 7000, 6000, .03, mus, 'highpass'); }
    const n = m[step % m.length]; if (n && (mood > 0 || Math.floor(step / 48) % 2)) { tone(hz(n), T, .42, 'square', .036); tone(hz(n - 12), T, .5, 'triangle', .085); }
    step++; next += e;
  }
}
export const audio = {
  start() {
    if (ac) { ac.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A(); ac.resume();
    const cp = ac.createDynamicsCompressor(); out = ac.createGain(); out.gain.value = on ? .8 : 0; out.connect(cp).connect(ac.destination);
    mus = ac.createGain(); mus.gain.value = .75; mus.connect(out); sfx = ac.createGain(); sfx.gain.value = .9; sfx.connect(out);
    nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    wind = loop(500, 'bandpass'); sea = loop(260, 'lowpass'); timer = setInterval(sched, 60);
  },
  set(v) { on = v; if (ac) out.gain.setTargetAtTime(v ? .8 : 0, ac.currentTime, .05); },
  pause(p) { if (ac) p ? ac.suspend() : ac.resume(); },
  mood(m) { if (m !== mood) { mood = m; if (m === 3) step = 0; } },
  tick(speed, gust, storm, calm) {
    if (!ac) return; const t = ac.currentTime;
    wind.g.gain.setTargetAtTime(.03 + speed * .0035 + gust * .3 + storm * .05, t, .2); wind.q.frequency.setTargetAtTime(380 + speed * 14 + gust * 700, t, .2); sea.g.gain.setTargetAtTime(calm ? .1 : .16 + speed * .006, t, .3);
  },
  fx(n, v = 1) {
    if (!ac || ac.state !== 'running') return; const t = ac.currentTime;
    ({
      splash() { noise(t, .9, 2600, 300, .5 * v); tone(80, t, .3, 'sine', .35 * v, sfx, 38); },
      furl() { noise(t, .16, 900, 2600, .16, sfx, 'bandpass'); },
      open() { noise(t, .22, 1500, 300, .5); tone(120, t, .16, 'sine', .3, sfx, 60); },
      boost() { [62, 69, 74, 78].forEach((k, i) => tone(hz(k), t + i * .055, .4, 'triangle', .2, sfx)); noise(t, .9, 500, 3500, .22, sfx, 'bandpass', .15); },
      get() { [81, 86, 90].forEach((k, i) => tone(hz(k), t + i * .07, .35, 'triangle', .22, sfx)); },
      lose() { tone(190, t, .35, 'square', .12, sfx, 70); noise(t, .3, 900, 200, .4); },
      hit() { noise(t, .6, 700, 90, .9); tone(90, t, .5, 'sine', .7, sfx, 30); },
      warn() { [0, .2].forEach(d => { tone(hz(81), t + d, .16, 'square', .09, sfx); tone(hz(76), t + d, .16, 'square', .07, sfx); }); },
      thunder() { noise(t + .25, 2.8, 420, 50, .9 * v, sfx, 'lowpass', .06); },
      rumble() { noise(t, 6, 60, 170, .9, sfx, 'lowpass', 3); },
      bell() { [0, .7].forEach(d => [587, 1410, 2380].forEach((f, i) => tone(f, t + d, 1.6 - i * .4, 'sine', .2 / (i + 1), sfx))); }
    })[n]();
  }
};
