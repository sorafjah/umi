import * as THREE from 'three';
import { sea, env, buildSea } from './sea.js';
import { buildJet, buildGate, rockArch, rock, buildWhale, buildDolphin, buildHarbor, WH } from './models.js';
import { audio } from './audio.js';

const $ = i => document.getElementById(i), cl = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, ease = (r, dt) => 1 - Math.exp(-r * dt), TAU = Math.PI * 2;
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('zabuun-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('zabuun-' + k, JSON.stringify(v)); } catch { } } };

// ───────── 画面の準備
const R = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' });
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(66, 1, .3, 1500); scene.fog = new THREE.FogExp2(0xc9966f, .0016);
let ratio = Math.min(devicePixelRatio || 1, 2);
function size() { R.setPixelRatio(ratio); R.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }
addEventListener('resize', size); size();
const hemi = new THREE.HemisphereLight(0x9f9ac0, 0x123440, 1.5), sun = new THREE.DirectionalLight(0xffb070, 2.6), fill = new THREE.DirectionalLight(0xb8c4e0, .7); sun.position.set(50, 60, -200); fill.position.set(-60, 90, 120); scene.add(hemi, sun, fill);
{ // 船体やヘルメットに映りこむ夕空
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256);
  [[0, '#22385c'], [.3, '#6a5c82'], [.45, '#e08a68'], [.5, '#ffd49a'], [.52, '#245060'], [1, '#08202c']].forEach(a => g.addColorStop(...a)); x.fillStyle = g; x.fillRect(0, 0, 512, 256);
  for (const [px, py, rr, col] of [[384, 116, 46, 'rgba(255,224,160,1)'], [110, 60, 70, 'rgba(255,255,255,.55)'], [250, 40, 40, 'rgba(220,235,255,.5)']]) { const q = x.createRadialGradient(px, py, 0, px, py, rr); q.addColorStop(0, col); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(px - rr, py - rr, rr * 2, rr * 2); }
  const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; scene.environment = new THREE.PMREMGenerator(R).fromEquirectangular(t).texture;
}
const updateSea = buildSea(scene), { harbor, beam } = buildHarbor(); scene.add(harbor);
const ME = buildJet(0xf4f1ea, 0xff5a2b, 0x1d3f63, 0xffc53d); scene.add(ME.g);
const RV = [[0x2fa8d8, 0xfff1d6, 0x20303c, 0xffffff], [0x8a5bd6, 0xffd34d, 0x2b2140, 0x8a5bd6], [0x3fb56b, 0x173a28, 0x1c2a22, 0x3fb56b]].map(c => { const m = buildJet(...c); scene.add(m.g); return { m }; });
// 水ぎわ：影と泡を波の形にそわせて、海と船体をつなぐ
const skirtTex = (() => {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256; const x = c.getContext('2d');
  const sh = x.createRadialGradient(64, 64, 4, 64, 64, 60); sh.addColorStop(0, 'rgba(4,20,28,.75)'); sh.addColorStop(.6, 'rgba(4,20,28,.4)'); sh.addColorStop(1, 'rgba(4,20,28,0)');
  x.save(); x.translate(0, 0); x.scale(1, 1.7); x.fillStyle = sh; x.fillRect(0, 0, 128, 150); x.restore();
  let n = 7; const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 900; i++) { // 船べりから後ろへ広がる泡
    const k = rnd(), y = 24 + k * 224, w = 22 + Math.max(0, k - .45) * 66, side = rnd() < .5 ? -1 : 1, px = 64 + side * (w + (rnd() - .5) * (10 + k * 18)), a = (.2 + rnd() * .5) * Math.min(1, k * 6) * (1 - k * k);
    x.fillStyle = `rgba(255,246,232,${a})`; x.beginPath(); x.ellipse(px, y, 1 + rnd() * 3.4, 1.5 + rnd() * 5, side * .25, 0, TAU); x.fill();
  }
  for (let i = 0; i < 420; i++) { const k = rnd(), y = 165 + k * 88; x.fillStyle = `rgba(255,246,232,${(.2 + rnd() * .45) * (1 - k)})`; x.beginPath(); x.arc(64 + (rnd() - .5) * (30 + k * 60), y, 1 + rnd() * 4, 0, TAU); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
function skirt() {
  const ge = new THREE.PlaneGeometry(1, 1, 16, 32), m = new THREE.Mesh(ge, new THREE.MeshBasicMaterial({ map: skirtTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }));
  const uv = ge.attributes.uv, P = ge.attributes.position; m.frustumCulled = false; scene.add(m);
  return (x, z, yaw, k) => {
    m.visible = k > .02; if (!m.visible) return; m.material.opacity = k; const s = Math.sin(yaw), c = Math.cos(yaw);
    for (let i = 0; i < P.count; i++) { const a = (uv.getX(i) - .5) * 5.4, b = (1 - uv.getY(i)) * 11.5 - 3.6, px = x + c * a - s * b, pz = z + s * a + c * b; P.setXYZ(i, px, floor(px, pz) + .07, pz); }
    P.needsUpdate = true;
  };
}
ME.skirt = skirt(); RV.forEach(r => r.m.skirt = skirt());
const DOL = [0, 1, 2].map(i => { const m = buildDolphin(); m.visible = false; m.scale.setScalar(1.5); scene.add(m); return m; });

// しぶき
const NP = 1100, pp = new Float32Array(NP * 3), ps = new Float32Array(NP * 2), pv = Array.from({ length: NP }, () => ({ l: 0, m: 1, x: 0, y: 0, z: 0, s: 1 })); let pi = 0;
const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3)); pg.setAttribute('q', new THREE.BufferAttribute(ps, 2));
const pm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { h: { value: 400 }, c: { value: new THREE.Color() } }, vertexShader: 'attribute vec2 q; varying float a; uniform float h; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); a=q.y*smoothstep(2.5,6.5,-p.z); gl_PointSize=min(q.x*h/-p.z,h*.08); gl_Position=projectionMatrix*p; }', fragmentShader: 'varying float a; uniform vec3 c; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(c,a*smoothstep(1.,.2,d)); }' });
const pts = new THREE.Points(pg, pm); pts.frustumCulled = false; scene.add(pts);
function drop(x, y, z, vx, vy, vz, s, m) { const k = pi = (pi + 1) % NP; pp[k * 3] = x; pp[k * 3 + 1] = y; pp[k * 3 + 2] = z; const p = pv[k]; p.l = 1; p.m = m; p.x = vx; p.y = vy; p.z = vz; p.s = s; }
function spray(x, y, z, n, sp, up, size = 1, vx = 0, vz = 0) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, r = (.3 + Math.random() * .7) * sp; drop(x + Math.cos(a) * .5, y, z + Math.sin(a) * .5, Math.cos(a) * r + vx, up * (.3 + Math.random() * .9), Math.sin(a) * r + vz, size * (.5 + Math.random()), .5 + Math.random() * .7); } }

// 雨と、スピードのすじ
const lines = (n, c) => { const g = new THREE.BufferGeometry(), a = new Float32Array(n * 6); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: 0, fog: false, depthWrite: false })); l.frustumCulled = false; scene.add(l); return { l, a, g }; };
const NR = 420, rain = lines(NR, 0xcfe0e6), rs = Array.from({ length: NR }, () => [Math.random() * 60 - 30, Math.random() * 36, Math.random() * 60 - 50]);
const NW = 54, wnd = lines(NW, 0xffffff), ws = Array.from({ length: NW }, () => { const a = Math.random() * TAU, r = 4 + Math.random() * 11; return [Math.cos(a) * r, Math.abs(Math.sin(a) * r) + .5, Math.random() * 70 - 60]; });
// 航跡
const NK = 60, kg = new THREE.BufferGeometry(), kp = new Float32Array(NK * 9), kc = new Float32Array(NK * 12), ki = []; let trail = [];
for (let i = 0; i < NK - 1; i++) for (let j = 0; j < 2; j++) { const a = i * 3 + j; ki.push(a, a + 3, a + 1, a + 1, a + 3, a + 4); }
kg.setAttribute('position', new THREE.BufferAttribute(kp, 3)); kg.setAttribute('color', new THREE.BufferAttribute(kc, 4)); kg.setIndex(ki);
const wake = new THREE.Mesh(kg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); wake.frustumCulled = false; scene.add(wake);

// ───────── コース。W=通り道 [きょり, よこ, 種類]
const GOAL = 5600, W = [
  [0, 0], [260, 0, 'g'], [420, 18, 'g'], [580, -10, 'g'], [740, -26, 'g'], [900, 8, 'g'], [1060, 28, 'g'], [1220, 0, 'g'], [1370, -24, 'g'], [1520, 6, 'g'],
  [1720, 10, 'a'], [1880, -22, 'g'], [2040, 16, 'g'], [2300, 0, 'w'], [2480, 24, 'g'], [2640, -8, 'g'], [2820, -18, 'w'], [3000, 14, 'g'], [3150, 30, 'g'], [3300, -4, 'g'],
  [3460, -24, 'a'], [3620, 10, 'g'], [3780, 28, 'g'], [3960, 0, 'a'], [4110, -20, 'g'], [4270, 0, 'g'], [5000, 0, 'g'], [5140, 22, 'g'], [5280, -14, 'g'], [5420, 0, 'g'], [GOAL, 0, 'f']
], ROCK = [[1140, -8], [1295, 8], [1300, -44], [1445, -34], [1450, 34], [1620, -22], [1625, 38], [1800, 24], [1960, 22], [1965, -34], [2560, -16], [2565, 38], [2730, 14], [2910, 20], [2915, -36], [3075, -4], [3225, -14], [3230, 42], [3380, 14], [3540, 16], [3545, -40], [3700, -12], [3870, -14], [3875, 44], [4035, 24], [4040, -38], [4190, 14]];
const EV = [[60, 'tip', 'スティックを 左右へ。アーチを くぐって 進もう'], [330, 'tip', '波を のぼるとき ジャンプボタンを おしつづけ、てっぺんで はなす！'], [690, 'tip', '空中で 左右は スピン、上下は ポーズ！　着水のまえに はなそう'], [1010, 'mid', 0, 11], [1560, 'mid', 1, 12], [2110, 'whale'], [2230, 'mid', 1, 11], [2950, 'mid', 0, 13], [3420, 'mid', 1, 13], [3700, 'mid', 0, 14], [4240, 'big'], [5060, 'dolphin']];
const path = d => { for (let i = 1; i < W.length; i++) if (d < W[i][0]) { const a = W[i - 1], b = W[i], t = (d - a[0]) / (b[0] - a[0]); return lerp(a[1], b[1], t * t * (3 - 2 * t)); } return 0; };
const objs = [];
for (const [d, x, k] of W) if (k) { const m = k === 'g' ? buildGate(12, 0xff6a2b, 0xfff1d6) : k === 'f' ? buildGate(19, 0x20262e, 0xffffff, true) : k === 'a' ? rockArch() : buildWhale(); m.visible = false; scene.add(m); objs.push({ k, d, x, m }); }
ROCK.forEach(([d, x], i) => { const m = rock(.1 + i * .031); m.scale.setScalar(.9); m.rotation.y = i * 1.7; m.visible = false; scene.add(m); objs.push({ k: 'r', d, x, m }); });
const whales = objs.filter(o => o.k === 'w');

let G, mode = 'title', time = 0, slow = 1, calm = store.get('calm', false), snd = store.get('snd', true), flash = 0, nextFlash = 6, shake = 0, flung = null;
const inp = { x: 0, y: 0, hold: false, boost: false };
function reset() {
  objs.forEach(o => { o.done = false; o.m.visible = false; o.up = 0; }); trail = []; sea.ev.forEach(e => e.on = false); flung = null; ME.rider.visible = true; DOL.forEach(d => d.visible = false);
  sea.t = 14; G = { x: 0, z: 0, y: sea.at(0, 0).h, vy: 0, yaw: 0, v: mode === 'title' ? 32 : 0, pitch: 0, roll: 0, sp: 0, ws: 0, fp: 0, ft: 0, bigJump: false, style: null, styles: {}, nj: 0, spin: 0, air: 0, jumped: false, arm: false, held: 0, was: false, low: 0, gauge: 0, bt: 0, crash: 0, safe: 0, score: 0, streak: 0, tricks: 0, best: 0, bestName: 'なし', crashes: 0, i: 0, time: 0, storm: .08, count: 3.2, cn: 4, bigOn: false, bigDone: false, sun: 0, rank: 4, end: 0, dol: 0, C: { to: 9, since: 9 }, gy: 0, tipB: false };
  RV.forEach((r, i) => Object.assign(r, { d: -2 + i * 3, x: [-7, 7, -14][i], off: [-4, 4.5, 0][i], y: 0, vy: 0, v: G.v, base: [38.5, 40, 41.5][i], fp: 0, sp: 0, yaw: 0, fin: 0, hop: 0 })); showScore();
}
const dist = () => -G.z;

// ───────── 文字
let sayT = 0, tipT = 0; function say(t, sub = '', kind = '', d = 1.6) { $('say').className = 'on ' + kind; $('sayT').textContent = t; $('sayS').textContent = sub; sayT = d; }
function tip(t, d = 6) { $('tip').textContent = t; $('tip').classList.add('on'); tipT = d; }
function showScore() { $('score').textContent = G.score.toLocaleString(); }
function point(n) { if (mode !== 'play') return; G.score += n; showScore(); }
function charge(v) { const a = Math.floor(G.gauge + 1e-6); G.gauge = cl(G.gauge + v, 0, 3); if (Math.floor(G.gauge + 1e-6) > a && mode === 'play') { audio.fx('full'); if (!G.tipB) { G.tipB = true; tip('ブーストが たまった！　黄色いボタンで 一気に 加速！', 5); } } }

function event([, k, a, b]) {
  if (k === 'tip') tip(a, 6.5);
  if (k === 'whale') { audio.fx('whale'); say('クジラだ！', '背中を ジャンプ台にして とぼう', 'warn', 3); }
  if (k === 'dolphin') G.dol = .01;
  if (k === 'mid' || k === 'big') {
    const big = k === 'big'; Object.assign(sea.ev[big ? 2 : a], { on: true, dx: 0, dz: 1, off: G.z - (big ? 430 : 260), A: big ? 27 : b, s: big ? 34 : 19, sp: big ? 13 : 12, big, done: false });
    if (big) { G.bigOn = true; audio.fx('rumble'); audio.mood(2); say('とんでもない 大波だ！！', 'てっぺんから とべ！', 'warn', 4.5); }
  }
}
// 足もとの高さ（海とクジラの背中）
function floor(x, z) { let h = sea.at(x, z).h; for (const w of whales) if (w.up > .5) { const a = (x - w.x) / WH.rx, b = (z + w.d) / WH.rz, r = a * a + b * b; if (r < 1) h = Math.max(h, w.m.position.y + WH.cy + WH.ry * Math.sqrt(1 - r)); } return h; }
// つぎの「てっぺん」まで／から何秒か
function crest() {
  const v = Math.max(8, G.v); for (const w of whales) { const q = G.z + w.d + 6; if (w.up > .5 && Math.abs(G.x - w.x) < 9 && q < 90 && q > -20) return { to: q > 0 ? q / v : 9, since: q > 0 ? 9 : -q / v, k: 'w' }; }
  for (const e of [sea.ev[2], sea.ev[0], sea.ev[1]]) if (e.on) { const s = G.z - e.off, r = v + e.sp; if (s < (e.big ? 190 : 85) && s > -30) return { to: s > 0 ? s / r : 9, since: s > 0 ? 9 : -s / r, k: e.big ? 'big' : 'mid' }; }
  return sea.crest(G.x, G.z, Math.sin(G.yaw) * v, -Math.cos(G.yaw) * v);
}
const off = a => Math.abs(a - Math.round(a / TAU) * TAU);
function crash(why, sub) {
  if (G.crash > 0 || G.safe > 0) return; G.crash = 1.5; G.crashes++; G.bt = 0; G.streak = 0; G.jumped = false; G.sp = G.ws = 0; G.fp = G.ft = 0; G.bigJump = false; G.style = null; G.styles = {}; G.v *= .3; G.gauge = Math.max(0, G.gauge - .5); shake = 1.2; audio.fx('hit'); audio.fx('splash'); spray(G.x, G.y + .6, G.z, 70, 9, 11, .9); if (mode === 'play') say(why, sub, 'bad', 2);
  ME.rider.visible = false; const c = ME.rider.clone(); c.visible = true; c.scale.setScalar(1.3); c.position.set(G.x, G.y, G.z); scene.add(c); if (flung) scene.remove(flung.m); flung = { m: c, vx: (Math.random() - .5) * 8, vy: 13, vz: -9, t: 0 };
}
const STYLE = { super: 'スーパーマン', banzai: 'かたてあげ' };
function land() {
  const hard = cl(G.air / 1.4, .3, 1.5), n = Math.abs(Math.round(G.sp / TAU)), late = off(G.fp) > 1.1, bad = off(G.sp) > 1.3 || late, holding = G.style, flips = Math.round(G.fp / TAU);
  spray(G.x, G.gy + .3, G.z, 34 * hard | 0, 7 + 4 * hard, 7 * hard + 2, .8, Math.sin(G.yaw) * G.v * .75, -Math.cos(G.yaw) * G.v * .75); audio.fx('splash', cl(hard, .3, 1)); shake = Math.max(shake, .45 * hard);
  if (bad || holding) return crash('ドボーン！', late ? 'バックフリップは とんだら すぐに！' : '着水のまえに スティックを はなそう');
  if (flips) { point(3000); G.tricks++; if (3000 > G.best) { G.best = 3000; G.bestName = 'バックフリップ'; } charge(1); G.v += 9; audio.fx('trick'); if (mode === 'play') say('バックフリップ！！', '＋3000', 'good', 2.2); }
  const st = Object.keys(G.styles);
  if (n || st.length) { const t = [...st.map(k => STYLE[k]), n ? n * 360 + 'スピン' : ''].filter(Boolean).join('＋'), c = n + st.length, p = 200 + n * n * 300 + st.reduce((a, k) => a + 400 + Math.round(G.styles[k] * 5) * 100, 0) + (c > 1 ? 500 : 0); point(p); G.tricks += c; if (p > G.best) { G.best = p; G.bestName = t; } charge(.4 * c); G.v += 5 + 2 * c; audio.fx('trick'); if (mode === 'play') say(t + '！', '＋' + p, 'good', 1.5); }
  G.sp = G.ws = 0; G.spin = 0; G.styles = {}; G.fp = G.ft = 0; G.bigJump = false;
}
// 自動操縦（タイトル画面と動作確認で使う）
function auto() { const d = dist(), t = path(d + 45); inp.x = cl((t - G.x) / 22 - G.yaw * .5, -1, 1); inp.y = 0; const c = G.C; inp.hold = c.to < .9 && c.to > .05 || G.air > .2 && false; if (G.jumped && G.air > .1) { inp.x = 0; const k = G.nj % 3; if (G.vy > -5 && G.air > .22) { if (G.bigJump) inp.y = 1; else if (k === 0) inp.x = 1; else inp.y = k === 1 ? -1 : 1; } } inp.boost = G.gauge >= 1 && G.air < .05; }

// ───────── 1コマ進める
function step(dt) {
  const play = mode === 'play', title = mode === 'title'; sea.t += dt; time += dt; if (title) { auto(); if (dist() > 900) { G.z += 700; trail = []; RV.forEach(r => r.d -= 700); } }
  const d = dist(), fx = Math.sin(G.yaw), fz = -Math.cos(G.yaw); let go = true;
  if (play) {
    if (G.count > -1) { G.count -= dt; const n = Math.ceil(G.count); if (n !== G.cn && n >= 0 && n < 4) { G.cn = n; n ? (say(String(n), '', 'cnt', .9), audio.fx('count')) : (say('ゴー！', '', 'good cnt', 1), audio.fx('go')); } }
    go = G.count <= 0; if (go) G.time += dt; while (G.i < EV.length && d >= EV[G.i][0]) event(EV[G.i++]);
  }
  const act = play && go || title;
  // 海のあれ方
  const wa = title ? .72 : d > GOAL - 120 ? .2 : G.bigOn && !G.bigDone ? .5 : G.bigDone ? .62 : lerp(.6, 1.08, cl(d / 2600, 0, 1)); sea.amp += (wa - sea.amp) * ease(.7, dt);
  const wst = title ? .12 : G.bigDone ? 0 : cl((d - 1300) / 1900, .05, 1); G.storm += (wst - G.storm) * ease(G.bigDone ? .7 : .8, dt);
  for (const e of sea.ev) if (e.on) { e.off += e.sp * dt; e.s0 = G.z - e.off; if (e.big && e.s0 < 0 && !e.done) { e.done = true; G.bigDone = true; G.sun = 3; } if (e.s0 < -300) e.on = false; }
  if (G.sun > 0 && (G.sun -= dt) <= 0 && play) { audio.mood(3); say('ゴールが 見えた！', 'ラストスパート！', 'good', 2.6); }
  // しゃがむ → はなしてジャンプ
  const C = G.C = crest(), hold = act && inp.hold && G.crash <= 0, inAir = G.air > .12;
  G.low += ((hold && !inAir ? 1 : 0) - G.low) * ease(hold ? 12 : 18, dt);
  if (hold) { if (!G.was) audio.fx('low'); if (!inAir) G.held += dt; }
  else if (G.was && act && G.crash <= 0) {
    if (!inAir && G.held > .06) { const e = Math.min(C.to, C.since), big = C.k === 'big' && e < .8, p = e < .19, g = e < .45, up = big ? (p ? 27 : 23) : (p ? 17.5 : g ? 14.5 : 9.5) + (C.k ? 3 : 0); G.vy = up; G.y += .3; G.air = .13; G.jumped = true; G.arm = false; G.sp = G.ws = 0; G.fp = G.ft = 0; G.bigJump = big; G.styles = {}; G.nj++; audio.fx('jump', big ? 1.3 : 1); spray(G.x, G.y, G.z, p || big ? 34 : 14, 6, 8, .7, fx * G.v * .6, fz * G.v * .6); if (big) { G.slowT = 1.1; if (play) { say('いっけえええ！！', 'スティックを 下で バックフリップ！', 'good', 1.8); point(500); } } else if (p) { G.v += 4; charge(.12); point(100); if (play) say('さいこうの ジャンプ！', '', 'good small', .9); } else if (!g && play) say(C.to < C.since ? 'はやい！' : 'おそい！', '波の てっぺんで はなそう', 'small', .9); }
    G.held = 0;
  }
  G.was = hold;
  // ブースト
  if (inp.boost && act && G.gauge >= 1 && G.bt <= .3 && G.crash <= 0) { G.gauge -= 1; G.bt = 2.3; G.v += 9; audio.fx('boost'); if (play && !inAir) spray(G.x, G.y + .5, G.z + 2, 30, 8, 6, .9); } inp.boost = false; G.bt = Math.max(0, G.bt - dt);
  // 向き
  let want = act ? inp.x * .8 : 0; if (Math.abs(G.x) > 62) want = cl(want - Math.sign(G.x) * .5, -.8, .8); if (mode === 'end') want = cl(-G.x / 60, -.4, .4);
  const tr = G.jumped && G.air > .13; if (G.crash > 0) want = 0; const dy = (want - G.yaw) * ease(inAir ? (tr ? .5 : 1.4) : 4.2, dt); G.yaw += dy; const turn = dy / dt;
  // 前後の速さ
  const L = 1.7, a1 = floor(G.x + fx * L, G.z + fz * L), a2 = floor(G.x - fx * L, G.z - fz * L), mid = floor(G.x, G.z), slope = (a1 - a2) / (2 * L), gr = Math.max(mid, (a1 + a2) / 2), w = sea.at(G.x, G.z), side = w.gx * Math.cos(G.yaw) + w.gz * Math.sin(G.yaw);
  const top = mode === 'end' ? 5 : !act ? 0 : G.crash > 0 ? 9 : G.bt > 0 ? 60 : 38 - G.low * 2 - Math.abs(turn) * 1.5; G.v += ((top - G.v) * (mode === 'end' ? .9 : G.bt > 0 ? 1.8 : G.v < top ? 1.1 : .55) - (inAir ? 0 : slope * 7)) * dt; G.v = cl(G.v, 0, 70);
  G.x += fx * G.v * dt; G.z += fz * G.v * dt; if (play && dist() >= GOAL) finish();
  // 上下：速く波を越えると、しぜんに浮く
  G.vy -= 20 * dt; G.y += G.vy * dt; const gv = (gr - G.gy) / dt; G.gy = gr;
  if (hold && G.air < .25 && !G.jumped && G.y - gr < 3) { G.y = gr; G.vy = 0; }
  if (G.y <= gr) { if (G.air > .3) land(); G.y = lerp(G.y, gr, ease(30, dt)); if (gr - G.y > 1) G.y = gr - 1; G.vy = cl(gv, -22, 10); G.air = 0; G.jumped = false; } else if (G.y > gr + .12) G.air += dt;
  // 空中のわざ：左右＝よこスピン、上＝スーパーマン、下＝かたてあげ（大波のジャンプだけ バックフリップ）
  const rate = 9;
  if (G.air > .12) {
    if (Math.abs(inp.x) < .35) G.arm = true; const can = act && G.crash <= 0 && (G.jumped || G.y - gr > 2.5), vert = can && Math.abs(inp.y) > .5 && Math.abs(inp.y) >= Math.abs(inp.x), flipDown = vert && inp.y > 0 && G.bigJump;
    if (flipDown && !G.ft) { G.ft = TAU; audio.fx('spin'); } if (G.ft) G.fp = Math.min(G.ft, G.fp + 4.8 * dt);
    const flipping = G.fp < G.ft, tx = can && !vert && !flipping && G.arm && G.jumped && Math.abs(inp.x) > .6 ? Math.sign(inp.x) : 0;
    if (tx) G.ws += (tx * rate - G.ws) * ease(14, dt); else { const g = Math.round((G.sp + G.ws * .1) / TAU) * TAU; G.ws += (cl((g - G.sp) * 9, -rate, rate) - G.ws) * ease(16, dt); } G.sp += G.ws * dt;
    G.style = vert && !flipDown && !flipping ? (inp.y < 0 ? 'super' : 'banzai') : null; if (G.style) { if (!G.styles[G.style]) audio.fx('spin'); G.styles[G.style] = Math.min(1.2, (G.styles[G.style] || 0) + dt); }
    const n = Math.floor(Math.abs(G.sp) / TAU + .5); if (n > G.spin) audio.fx('spin'); G.spin = n;
  } else G.style = null;
  G.pitch += ((inAir ? cl(G.vy * .022, -.4, .42) : Math.atan(slope) + (G.v > 45 ? .08 : 0) + .05) - G.pitch) * ease(inAir ? 4 : 13, dt); G.roll += ((inAir ? 0 : cl(Math.atan(side) * .8, -.5, .5)) - (tr ? 0 : cl(turn * .24 + (inAir ? 0 : inp.x * (act ? .22 : 0)), -.6, .6)) - G.roll) * ease(8, dt);
  G.safe = Math.max(0, G.safe - dt); if (G.crash > 0 && (G.crash -= dt) <= 0) { G.safe = 2; ME.rider.visible = true; G.v = Math.max(G.v, 20); }
  // 水しぶき
  if (!inAir && G.v > 8) {
    const n = G.v / 38, bx = G.x - fx * 2.4, bz = G.z - fz * 2.4, b = G.bt > 0 ? 1.7 : 1; for (let i = 0; i < 3 * n * dt * 60 * (.4 + Math.random()); i++) drop(bx, G.y + .1, bz, fx * G.v * .3 + (Math.random() - .5) * 5 * b, (1.6 + Math.random() * 2.6) * n * b, fz * G.v * .3, .3 * b, .25 + Math.random() * .25);
    for (const s of [-1, 1]) { const t = Math.max(.25, 1 - s * inp.x * 1.3) * n; if (Math.random() < t * dt * 48) drop(G.x + fx * .9 - fz * s * .9, G.y + .3, G.z + fz * .9 + fx * s * .9, fx * G.v * .6 - fz * s * (4 + Math.random() * 4) * t, 2 + Math.random() * 3 * t, fz * G.v * .6 + fx * s * 4 * t, .55, .4 + Math.random() * .35); }
  }
  // ゲート・岩・クジラ
  for (const o of objs) {
    const q = o.d - d; o.m.visible = q < 620 && q > -70 && !title; if (!o.m.visible) continue; const h = sea.at(o.x, -o.d).h;
    if (o.k === 'g' || o.k === 'f') { o.m.position.set(o.x, h * .8 - .5, -o.d); o.m.rotation.z = Math.sin(time + o.d) * .03; o.m.userData.m.emissiveIntensity = q > 0 && q < 170 ? 1.6 + Math.sin(time * 9) : .6; if (!o.done && q < 0 && play) { o.done = true; if (o.k === 'g') { if (Math.abs(G.x - o.x) < 14) { G.streak++; point(100 * Math.min(G.streak, 5)); charge(.1); G.v += 2; audio.fx('gate', G.streak); if (G.streak > 1 && sayT < .4) say(`アーチ ${G.streak}れんぞく！`, '', 'small good', .8); } else { G.streak = 0; if (sayT < .4) say('アーチを はずした', '', 'small', .8); } } } }
    else if (o.k === 'w') { if (q < 330 && play) o.up += (1 - o.up) * ease(.9, dt); o.m.position.set(o.x, -22 * (1 - o.up) + Math.sin(time * .9) * .5, -o.d); if (o.up > .6 && q > 20 && Math.sin(time * 1.6) > .55) for (let i = 0; i < 3; i++) drop(o.x, o.m.position.y + 6.5, -o.d - 14, (Math.random() - .5) * 4, 16 + Math.random() * 5, (Math.random() - .5) * 4, 1.6, 1); if (o.up > .7 && !o.done && q < 0 && Math.abs(G.x - o.x) < 11) { o.done = true; point(300); } }
    else { o.m.position.set(o.x, 0, -o.d); if (Math.random() < dt * 16 && q < 300) { const s = o.k === 'a' ? (Math.random() < .5 ? -19 : 19) : 0; spray(o.x + s + (Math.random() - .5) * 11, h + .4, -o.d + 5, 3, 4, 8, 1.5); } const ax = Math.abs(G.x - o.x), near = Math.abs(q) < (o.k === 'a' ? 7 : 7.5); if (near && act) { if (o.k === 'r' ? ax < 7 && Math.hypot(ax, q) < 7.6 && G.y < 11 : Math.abs(ax - 19) < 6.2 && G.y < 14) { if (G.safe <= 0 && G.crash <= 0) { crash('岩に ドーン！', 'スティックで よけよう'); } G.x += Math.sign((o.k === 'a' ? 19 * Math.sign(G.x - o.x) - (G.x - o.x) : G.x - o.x) * (o.k === 'a' ? -1 : 1) || 1) * 22 * dt; } } if (o.k === 'a' && !o.done && q < 0) { o.done = true; if (ax < 13) { point(300); charge(.15); G.streak++; audio.fx('gate', 8); if (play && sayT < .4) say('岩のアーチ くぐった！', '＋300', 'good small', 1.1); } } }
  }
  // ライバル
  let rk = 1; for (const r of RV) {
    const lead = d - r.d, tv = !act && mode !== 'end' ? 0 : r.d > GOAL + 30 ? 8 : r.base + cl(lead * .07, -8, 7) + Math.sin(time * .5 + r.base * 9) * 1.5; r.v += (tv - r.v) * ease(1.1, dt); const px = r.x, s0 = r.d < 90 ? r.x : path(r.d + 22) + r.off; r.x += cl((s0 - r.x) * 1.6, -20, 20) * dt; r.d += r.v * dt; r.yaw += (cl((r.x - px) / dt / 40, -.6, .6) - r.yaw) * ease(6, dt);
    const h = floor(r.x, -r.d), c = sea.crest(r.x, -r.d, 0, -r.v); r.hop -= dt; r.vy -= 20 * dt; r.y += r.vy * dt; if (r.y <= h) { if (r.vy < -9 && Math.abs(lead) < 60) spray(r.x, h + .3, -r.d, 14, 7, 7, .8, 0, -r.v * .7); r.y = h; r.vy = 0; r.air = 0; r.fp = 0; r.sp = 0; if (c.to < .06 && r.hop < 0 && r.v > 20) { r.hop = 5 + Math.random() * 5; r.vy = 13; r.sp = Math.random() < .5 ? 5.2 : 0; } } else { r.air += dt; if (r.sp) r.fp = Math.min(TAU, r.fp + r.sp * dt); }
    const sl = (floor(r.x, -r.d - 1.6) - floor(r.x, -r.d + 1.6)) / 3.2; r.pt = lerp(r.pt || 0, r.air > .15 ? cl(r.vy * .02, -.3, .3) : Math.atan(sl) + .05, ease(10, dt)); if (r.air < .1 && r.v > 8 && Math.abs(lead) < 90) for (let i = 0; i < 2; i++) if (Math.random() < dt * 40) drop(r.x, r.y + .3, -r.d + 2.4, (Math.random() - .5) * 3, 4 + Math.random() * 4, -r.v * .45, .5, .5);
    if (Math.abs(lead) < 3.4 && Math.abs(r.x - G.x) < 2 && Math.abs(r.y - G.y) < 2 && act) { const s = Math.sign(G.x - r.x) || 1; G.x += s * 9 * dt; r.x -= s * 9 * dt; if ((r.bmp || 0) < time) { r.bmp = time + .5; audio.fx('bump'); spray(G.x - s, G.y + .5, G.z, 8, 5, 4, .6); } }
    if (r.d > d) rk++; if (r.d >= GOAL && !r.fin) r.fin = 1;
  } if (play) { if (rk !== G.rank && G.count < -.5 && time > (G.rkT || 0)) { const up = rk < G.rank; G.rkT = time + 1.2; $('rank').classList.remove('up', 'dn'); void $('rank').offsetWidth; $('rank').classList.add(up ? 'up' : 'dn'); if (rk === 1 && sayT < .3) say('トップだ！', '', 'good small', 1.1); G.rank = rk; } }
  // イルカ
  if (G.dol) { G.dol += dt; DOL.forEach((m, i) => { const t = (G.dol * .62 + i * .33) % 1, x = G.x + [-9, 10, -14][i], z = G.z - 16 - i * 5 + t * 6, a = t * Math.PI; m.visible = true; m.position.set(x, sea.at(x, z).h - 2 + Math.sin(a) * 6.5, z); m.rotation.x = Math.cos(a) * .95; if (t < .05 || t > .93) spray(x, sea.at(x, z).h + .2, z, 2, 4, 5, .8, 0, -G.v * .5); }); if (G.dol > 11) { G.dol = 0; DOL.forEach(m => m.visible = false); } }
  if (flung) { const f = flung, p = f.m.position; f.t += dt; f.vy -= 20 * dt; p.x += f.vx * dt; p.y += f.vy * dt; p.z += f.vz * dt; f.m.rotation.x += dt * 8; const h = sea.at(p.x, p.z).h; if (p.y < h - 1 && !f.wet) { f.wet = 1; spray(p.x, h, p.z, 26, 5, 8, .8); audio.fx('splash', .6); f.m.visible = false; } if (f.t > 1.5) { scene.remove(f.m); flung = null; } }
  flash = Math.max(0, flash - dt * 3.2); if ((nextFlash -= dt) < 0) { nextFlash = 4 + Math.random() * 5; if (G.storm > .55) { flash = .85; audio.fx('thunder'); } } shake = Math.max(0, shake - dt * 2.6);
  for (let i = 0; i < NP; i++) { const q = pv[i]; if (q.l > 0) { q.l -= dt / q.m; q.y -= 15 * dt; pp[i * 3] += q.x * dt; pp[i * 3 + 1] += q.y * dt; pp[i * 3 + 2] += q.z * dt; } ps[i * 2] = q.s * (1.5 - q.l * .8); ps[i * 2 + 1] = Math.max(0, q.l) * .7; }
  if (!trail.length || Math.hypot(trail[0][0] - G.x, trail[0][1] - G.z) > 1.5) { trail.unshift([G.x, G.z, fx, fz, inAir ? 0 : .5 + Math.random() * .7]); trail.length = Math.min(trail.length, NK); }
  if (mode === 'end') G.end += dt; if (G.slowT > 0) G.slowT -= dt;
  audio.tick(G.v, inAir, G.low, G.bt > 0 ? 1 : 0, title ? .25 : mode === 'end' ? .4 : 1);
}

// ───────── カメラ
const cp = new THREE.Vector3(), ct = new THREE.Vector3(), tp = new THREE.Vector3(), tt = new THREE.Vector3(); let cYaw = 0, cy = 0, back = 8, fov = 66, cut = true;
function camera(dt) {
  const port = innerWidth < innerHeight, air = G.air > .2; cYaw += (G.yaw * .8 - cYaw) * ease(5, dt); cy += (G.y - cy) * ease(air ? 5 : calm ? 7 : 13, dt); const wb = (port ? 8.6 : 7) + (G.bt > 0 ? .9 : 0) + (G.bigJump ? -1.2 : G.slowT > 0 ? 2.6 : air && G.jumped ? 1 : 0); back += (wb - back) * ease(3, dt); if (cut) { cy = G.y; cYaw = G.yaw; back = wb; }
  const s = Math.sin(cYaw), c = -Math.cos(cYaw);
  if (mode === 'title') { const a = .75 + Math.sin(time * .16) * .35, r = port ? 12 : 8.5; tp.set(G.x + Math.sin(a) * r, cy + 2.2, G.z + Math.cos(a) * r); tt.set(G.x - (port ? 0 : 3.2), cy + (port ? .4 : 1.7), G.z - 2.4); }
  else if (mode === 'end') { const a = .5 + G.end * .16; tp.set(G.x + Math.sin(a) * 10, cy + 3, G.z + Math.cos(a) * 10); tt.set(G.x + 1, cy + 2.4, G.z - 3); }
  else { tp.set(G.x - s * back, cy + (port ? 3.9 : 3.2), G.z - c * back); tt.set(G.x + s * 9, lerp(cy, G.y, .6) + .45 + (air ? 0 : G.pitch * (calm ? 1 : 3.5)), G.z + c * 9); }
  cp.copy(tp); if (cut || mode !== 'play') { ct.copy(tt); cut = false; } else { ct.x = tt.x; ct.z = tt.z; ct.y += (tt.y - ct.y) * ease(12, dt); }
  cam.position.copy(cp); const h = floor(cp.x, cp.z) + 1.35; if (cam.position.y < h) cam.position.y = h; if (!calm && shake > 0) { cam.position.x += Math.sin(time * 61) * shake * .14; cam.position.y += Math.sin(time * 73) * shake * .14; }
  cam.lookAt(ct); if (!calm && mode === 'play') cam.rotateZ(-G.yaw * .16 - G.roll * .1); const wf = (port ? 76 : 66) + (calm ? 0 : cl((G.v - 34) * .8, 0, 20)); fov += (wf - fov) * ease(4.5, dt); if (Math.abs(cam.fov - fov) > .02) { cam.fov = fov; cam.updateProjectionMatrix(); }
}
const fogA = new THREE.Color(0xb98a78), fogB = new THREE.Color(0x55686f); let lean = 0;
function draw(dt) {
  camera(dt); updateSea(G.x, G.z, cam); env.storm.value = G.storm; env.flash.value = flash * (calm ? .35 : 1);
  scene.fog.color.lerpColors(fogA, fogB, G.storm); scene.fog.density = lerp(.0016, .0021, G.storm); hemi.intensity = lerp(1.6, 1.25, G.storm) + flash * 2; sun.intensity = lerp(2.8, .7, G.storm); fill.intensity = lerp(.75, .6, G.storm); scene.environmentIntensity = lerp(1, .6, G.storm);
  lean += (inp.x * (G.air > .2 && G.jumped ? .2 : 1) - lean) * ease(9, dt); const wet = 1 - cl((G.air - .05) / .3, 0, 1); G.sink = lerp(G.sink ?? wet, wet, ease(14, dt)); ME.g.position.set(G.x, G.y - .12 - .3 * G.sink, G.z); ME.skirt(G.x, G.z, G.yaw, ME.g.visible ? wet * .95 : 0); ME.g.rotation.set(G.pitch, -G.yaw, G.roll); ME.body.position.set(0, 1.2 * (1 - Math.cos(G.fp)) - G.low * .22, -1.2 * Math.sin(G.fp)); ME.body.rotation.set(G.fp, -G.sp, 0); // 体の中心で回る ME.g.visible = !(G.safe > 0 && Math.sin(time * 30) > .3);
  ME.pose(G.style || (G.fp > 0 && G.fp < G.ft ? 'low' : 0) || (G.air > .25 ? 'air' : G.low > .3 || G.bt > 0 ? 'low' : 'ride'), lean, ease(13, dt));
  for (const r of RV) { const v = mode !== 'title' && Math.abs(r.d - dist()) < 400 && Math.hypot(r.x - cam.position.x, -r.d - cam.position.z) > 3.6; r.m.g.visible = v; if (!v) { r.m.skirt(0, 0, 0, 0); continue; } const rw = r.air > .2 ? 0 : 1; r.m.skirt(r.x, -r.d, r.yaw, rw * .85); r.m.g.position.set(r.x, r.y - .12 - .3 * rw, -r.d); r.m.g.rotation.set(r.pt || 0, -r.yaw, -r.yaw * .6); r.m.body.rotation.y = -r.fp; r.m.pose(r.air > .2 ? 'air' : 'ride', cl(r.yaw * 2, -1, 1), ease(10, dt)); }
  pg.attributes.position.needsUpdate = pg.attributes.q.needsUpdate = true; pm.uniforms.h.value = innerHeight * ratio * .9; pm.uniforms.c.value.setRGB(lerp(1, .84, G.storm), lerp(.94, .9, G.storm), lerp(.87, .92, G.storm));
  const T = [[G.x, G.z, Math.sin(G.yaw), -Math.cos(G.yaw), G.air > .12 ? 0 : .7], ...trail];
  for (let i = 0; i < NK; i++) { const p = T[Math.min(i, T.length - 1)], w = .45 + i * .075, f = Math.min(1, i / 5 + .15) * Math.max(0, 1 - i / NK) * (i < T.length ? 1 : 0) * p[4]; for (let j = 0; j < 3; j++) { const o = (j - 1) * w, x = p[0] - p[3] * o, z = p[1] + p[2] * o, k = i * 3 + j; kp[k * 3] = x; kp[k * 3 + 1] = sea.at(x, z).h + .1; kp[k * 3 + 2] = z; kc.set([1, .96, .9, f * (j === 1 ? .1 : .5)], k * 4); } } kg.attributes.position.needsUpdate = kg.attributes.color.needsUpdate = true;
  rain.l.material.opacity = cl(G.storm - .35, 0, .6) * .55; if (rain.l.visible = rain.l.material.opacity > .01) { rs.forEach((r, i) => { r[1] -= dt * 46; r[2] += dt * 40; if (r[1] < -12) { r[1] += 36; r[2] = Math.random() * 60 - 55; } if (r[2] > 10) r[2] -= 60; const x = cam.position.x + r[0], y = cam.position.y + r[1] - 6, z = cam.position.z + r[2]; rain.a.set([x, y, z, x, y + 1.2, z - 1.1], i * 6); }); rain.g.attributes.position.needsUpdate = true; }
  const wo = mode === 'play' ? cl((G.v - 40) / 22, 0, .6) : 0; wnd.l.material.opacity = wo; if (wnd.l.visible = wo > .02) { ws.forEach((r, i) => { r[2] += dt * 150; if (r[2] > 8) r[2] -= 70; const x = G.x + r[0], y = G.y + r[1], z = G.z + r[2]; wnd.a.set([x, y, z, x, y, z - 6], i * 6); }); wnd.g.attributes.position.needsUpdate = true; }
  const hz = -GOAL - 260, dx = -cam.position.x, dz = hz - cam.position.z, D = Math.hypot(dx, dz), k = Math.min(1, 900 / D); harbor.visible = mode !== 'title' && (G.bigDone || G.storm < .3); harbor.scale.setScalar(k); harbor.position.set(cam.position.x + dx * k, 0, cam.position.z + dz * k); beam.rotation.y = time * .9;
  R.render(scene, cam); hud(dt);
}
let H = {}; const put = (k, v, f) => { if (H[k] !== v) { H[k] = v; f(v); } };
function hud(dt) {
  if ((sayT -= dt) < 0) put('say', $('say').className = '', () => { }); if ((tipT -= dt) < 0) $('tip').classList.remove('on'); if (mode !== 'play') return;
  const pr = v => cl(v / GOAL, 0, 1) * 100 + '%'; $('bar').style.transform = `scaleX(${cl(dist() / GOAL, 0, 1)})`; $('d0').style.left = pr(dist()); RV.forEach((r, i) => $('d' + (i + 1)).style.left = pr(r.d)); put('rank', G.rank, v => $('rankN').textContent = v);
  const C = G.C, near = Math.min(C.to, C.since), air = G.air > .12, now = !air && inp.hold && near < .19, up = !air && !inp.hold && C.to > .5 && C.to < 1.3; put('jc', (inp.hold ? 'hold ' : '') + (now ? 'now ' : up ? 'up ' : ''), v => $('jump').className = v); put('jt', now ? 'はなせ！' : air ? '空中' : inp.hold ? 'ためて…' : 'おす', v => $('jumpT').textContent = v);
  const r = !air && inp.hold && C.to < 1.4 ? 1 + C.to * .75 : 0; $('ring').style.cssText = r ? `transform:scale(${r});opacity:${cl(1.2 - C.to * .5, .3, 1)}` : 'opacity:0';
  for (let i = 0; i < 3; i++) $('g' + i).style.transform = `scaleX(${cl(G.gauge - i, 0, 1)})`; put('bc', G.gauge >= 1 ? 'on' : '', v => $('boost').className = v);
}
function finish() {
  mode = 'end'; audio.fx('goal'); audio.mood(3); inp.hold = false; document.body.dataset.mode = 'end'; tipT = 0; $('tip').classList.remove('on'); let rk = 1; for (const r of RV) if (r.d > dist()) rk++; say(rk === 1 ? '1位で ゴール！！' : `${rk}位で ゴール！`, '', 'good cnt', 2.4);
  const st = [['ゴールした', true], ['1位に なった', rk === 1], ['25000点 こえ', G.score >= 25000]], b = store.get('best', 0), rec = G.score > b; if (rec) store.set('best', G.score); if (rk < store.get('rank', 9)) store.set('rank', rk);
  $('stars').innerHTML = st.map(([t, y], i) => `<div class="${y ? 'y' : ''}"><svg viewBox="0 0 24 24" style="animation-delay:${.3 + i * .3}s"><path d="M12 1.8l3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.9l-6.4 3.5 1.4-7.1-5.3-5 7.2-.9z"/></svg><span>${t}</span></div>`).join('');
  $('rH').textContent = rk === 1 ? '1位で ゴール！' : `${rk}位で ゴール`; $('rN').textContent = G.score.toLocaleString(); $('rR').textContent = G.tricks; $('rC').textContent = G.bestName; const m = Math.floor(G.time); $('rT').textContent = `${m / 60 | 0}分${String(m % 60).padStart(2, '0')}秒`;
  $('rM').textContent = rec && b ? '新記録！' : rk > 1 ? 'わざを きめて ブーストを ためると 追いぬける！' : G.score < 25000 ? 'つぎは わざで 25000点を ねらおう！' : 'かんぺきな 走り！'; setTimeout(() => { if (mode === 'end') { $('result').classList.add('on'); sayT = 0; } }, 2800);
}

// ───────── 操作
const stick = $('stick'), nub = $('nub'); let sid = null, sx = 0, sy = 0; const keys = {};
const rest = () => { sid = null; inp.x = inp.y = 0; nub.style.transform = ''; stick.classList.remove('on'); stick.style.left = stick.style.top = ''; };
$('left').addEventListener('pointerdown', e => { if (sid !== null) return; e.preventDefault(); sid = e.pointerId; sx = e.clientX; sy = e.clientY; try { $('left').setPointerCapture(sid); } catch { } stick.style.left = sx + 'px'; stick.style.top = sy + 'px'; stick.classList.add('on'); });
$('left').addEventListener('pointermove', e => { if (e.pointerId !== sid) return; let x = (e.clientX - sx) / 50, y = (e.clientY - sy) / 50; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } inp.x = Math.abs(x) < .1 ? 0 : x; inp.y = Math.abs(y) < .1 ? 0 : y; nub.style.transform = `translate(${x * 34}px,${y * 34}px)`; });
for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) $('left').addEventListener(n, e => e.pointerId === sid && rest());
let bid = null; $('right').addEventListener('pointerdown', e => { if (bid !== null) return; e.preventDefault(); bid = e.pointerId; inp.hold = true; try { $('right').setPointerCapture(bid); } catch { } }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) $('right').addEventListener(n, e => { if (e.pointerId === bid) { bid = null; inp.hold = false; } });
$('boost').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); inp.boost = true; });
const kx = () => { inp.x = (keys.ArrowRight || keys.d ? 1 : 0) - (keys.ArrowLeft || keys.a ? 1 : 0); inp.y = (keys.ArrowDown || keys.s ? 1 : 0) - (keys.ArrowUp || keys.w ? 1 : 0); };
addEventListener('keydown', e => { if (mode !== 'play') return; if (e.key === ' ') { e.preventDefault(); inp.hold = true; } if (/^Arrow|^[wasd]$/.test(e.key)) { e.preventDefault(); keys[e.key] = 1; kx(); } if ((e.key === 'Shift' || e.key === 'x') && !e.repeat) inp.boost = true; if (e.key === 'Escape') pause(!paused); });
addEventListener('keyup', e => { if (e.key === ' ') inp.hold = false; if (keys[e.key]) { keys[e.key] = 0; kx(); } });
for (const n of ['contextmenu', 'dblclick', 'gesturestart']) document.addEventListener(n, e => e.preventDefault()); document.addEventListener('touchmove', e => e.preventDefault(), { passive: false });

let paused = false; function release() { rest(); inp.hold = inp.boost = false; bid = null; for (const k in keys) keys[k] = 0; }
function pause(p) { if (mode !== 'play') return; paused = p; release(); G.was = false; G.held = 0; $('pause').classList.toggle('on', p); audio.pause(p); }
function begin(md) { if (flung) scene.remove(flung.m); release(); $('result').classList.remove('on'); $('pause').classList.remove('on'); paused = false; mode = md; reset(); cut = true; document.body.dataset.mode = md; sayT = tipT = 0; H = {}; }
function start() { audio.start(); audio.pause(false); audio.mood(1); begin('play'); }
function title() { audio.pause(false); audio.mood(0); begin('title'); best(); }
const best = () => { const b = store.get('best', 0); $('best').textContent = b ? `さいこう記録　${b.toLocaleString()}点　${store.get('rank', 4)}位` : ''; };
$('go').onclick = () => { $('howto').classList.add('on'); $('howto').scrollTop = 0; }; $('ok').onclick = () => { $('howto').classList.remove('on'); start(); }; $('back').onclick = () => $('howto').classList.remove('on'); $('again').onclick = $('retry').onclick = start; $('home').onclick = $('home2').onclick = title; $('pz').onclick = () => pause(true); $('res').onclick = () => pause(false);
function opts() { document.querySelectorAll('.oCalm').forEach(b => { b.setAttribute('aria-pressed', calm); b.lastChild.textContent = calm ? 'ゆれ 少なめ' : 'ゆれ ふつう'; }); document.querySelectorAll('.oSnd').forEach(b => { b.setAttribute('aria-pressed', snd); b.lastChild.textContent = snd ? '音 あり' : '音 なし'; }); audio.set(snd); }
document.querySelectorAll('.oCalm').forEach(b => b.onclick = () => { calm = !calm; store.set('calm', calm); opts(); }); document.querySelectorAll('.oSnd').forEach(b => b.onclick = () => { snd = !snd; store.set('snd', snd); opts(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { mode === 'play' ? pause(true) : audio.pause(true); } else if (!paused) audio.pause(false); });

// ───────── くり返し
let last = 0, acc = 0, cnt = 0;
function advance(dt) { slow += ((G.slowT > 0 ? .55 : 1) - slow) * ease(8, dt); let r = dt * slow; while (r > 1e-5) { const h = Math.min(r, 1 / 60); step(h); r -= h; } }
function frame(n) { requestAnimationFrame(frame); const raw = (n - last) / 1000, dt = cl(raw, .001, .05); last = n; if (paused) return; advance(dt); draw(dt); if (raw < .2) { acc += raw; if (++cnt === 90) { if (acc / 90 > .024 && ratio > .8) { ratio = Math.max(.8, ratio - .3); size(); } acc = cnt = 0; } } }
reset(); opts(); best(); document.body.dataset.mode = 'title'; $('load').remove();
if (window.__test) window.__g = { view(o, k) { ME.g.visible = true; cam.fov = k; cam.updateProjectionMatrix(); cam.position.set(G.x + o[0], G.y + o[1], G.z + o[2]); cam.lookAt(G.x + o[3], G.y + o[4], G.z + o[5]); R.render(scene, cam); }, scene, DOL, buildWhale, advance, draw, look(kind, ang, h, r) { ME.g.position.set(G.x, G.y + 1, G.z); ME.g.rotation.set(0, 0, 0); ME.body.position.set(0, 0, 0); ME.body.rotation.set(0, 0, 0); ME.g.visible = true; ME.pose(kind, 0, 1); updateSea(G.x, G.z, cam); cam.fov = 34; cam.updateProjectionMatrix(); cam.position.set(G.x + Math.sin(ang) * r, G.y + 1 + h, G.z + Math.cos(ang) * r); cam.lookAt(G.x, G.y + 2.4, G.z); R.render(scene, cam); }, inp, sea, start, auto, objs, RV, cam(dt) { camera(dt); hud(dt); }, get G() { return G; }, get mode() { return mode; } }; else requestAnimationFrame(frame);
