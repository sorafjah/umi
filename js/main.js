import * as THREE from 'three';
import { sea, env, buildSea } from './sea.js';
import { buildShip, crate, floatCrate, rock, buildHarbor } from './models.js';
import { audio } from './audio.js';

const $ = i => document.getElementById(i), cl = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, ease = (r, dt) => 1 - Math.exp(-r * dt);
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('arashi-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('arashi-' + k, JSON.stringify(v)); } catch { } } };

// ───────── 画面の準備
const R = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' });
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(60, 1, .5, 1500); scene.fog = new THREE.FogExp2(0xc9966f, .0016);
let ratio = Math.min(devicePixelRatio || 1, 2);
function size() { R.setPixelRatio(ratio); R.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }
addEventListener('resize', size); size();
const hemi = new THREE.HemisphereLight(0xb9b4d6, 0x2a4a55, 2.1), sun = new THREE.DirectionalLight(0xffb070, 2.6), fill = new THREE.DirectionalLight(0xffd9b8, 1.1); sun.position.set(50, 60, -200); fill.position.set(-60, 80, 120); scene.add(hemi, sun, fill);
const updateSea = buildSea(scene), S = buildShip(), { harbor, beam } = buildHarbor(); scene.add(S.ship, harbor);

// しぶき
const NP = 520, pp = new Float32Array(NP * 3), ps = new Float32Array(NP * 2), pv = Array.from({ length: NP }, () => ({ l: 0, m: 1, x: 0, y: 0, z: 0, s: 1 })); let pi = 0;
const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3)); pg.setAttribute('q', new THREE.BufferAttribute(ps, 2));
const pm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { h: { value: 400 }, c: { value: new THREE.Color() } }, vertexShader: 'attribute vec2 q; varying float a; uniform float h; void main(){ a=q.y; vec4 p=modelViewMatrix*vec4(position,1.); gl_PointSize=min(q.x*h/-p.z,h*.3); gl_Position=projectionMatrix*p; }', fragmentShader: 'varying float a; uniform vec3 c; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(c,a*smoothstep(1.,.15,d)); }' });
const pts = new THREE.Points(pg, pm); pts.frustumCulled = false; scene.add(pts);
function spray(x, y, z, n, sp, up, size = 1, vx = 0, vz = 0) { for (let i = 0; i < n; i++) { const k = pi = (pi + 1) % NP, a = Math.random() * 6.28, r = Math.random() * sp; pp[k * 3] = x + Math.cos(a) * r * .1; pp[k * 3 + 1] = y; pp[k * 3 + 2] = z + Math.sin(a) * r * .1; Object.assign(pv[k], { l: 1, m: .6 + Math.random() * .8, x: Math.cos(a) * r + vx, y: up * (.4 + Math.random() * .8), z: Math.sin(a) * r + vz, s: size * (.6 + Math.random()) }); } }

// 雨と風のすじ
const NR = 420, rg = new THREE.BufferGeometry(), ra = new Float32Array(NR * 6), rs = Array.from({ length: NR }, () => [Math.random() * 70 - 35, Math.random() * 40, Math.random() * 70 - 50]); rg.setAttribute('position', new THREE.BufferAttribute(ra, 3));
const rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0xcfe0e6, transparent: true, opacity: 0, fog: false, depthWrite: false })); rain.frustumCulled = false; scene.add(rain);
const NW = 46, wg = new THREE.BufferGeometry(), wa = new Float32Array(NW * 6), ws = Array.from({ length: NW }, () => [Math.random() * 44 - 22, Math.random() * 16, Math.random() * 80 - 60]); wg.setAttribute('position', new THREE.BufferAttribute(wa, 3));
const streaks = new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, fog: false, depthWrite: false })); streaks.frustumCulled = false; scene.add(streaks);

// 船のあとに残る白い波
const NK = 44, kg = new THREE.BufferGeometry(), kp = new Float32Array(NK * 9), kc = new Float32Array(NK * 12), ki = []; let trail = [];
for (let i = 0; i < NK - 1; i++) for (let j = 0; j < 2; j++) { const a = i * 3 + j; ki.push(a, a + 3, a + 1, a + 1, a + 3, a + 4); }
kg.setAttribute('position', new THREE.BufferAttribute(kp, 3)); kg.setAttribute('color', new THREE.BufferAttribute(kc, 4)); kg.setIndex(ki);
const wake = new THREE.Mesh(kg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); wake.frustumCulled = false; scene.add(wake);

// ───────── コース（きょり, できごと）
const GOAL = 3000, COURSE = [
  [30, 'tip', 'steer'], [130, 'tip', 'sail'], [60, 'box', -10], [150, 'box', 14], [330, 'box', -4],
  [470, 'gust', 4], [560, 'box', 16], [700, 'side', 62], [900, 'rock', 6], [960, 'box', -12], [1010, 'rock', -26], [1010, 'rock', 24],
  [1180, 'gust', 4.5], [1330, 'side', -66], [1500, 'box', 12], [1500, 'rock', -4], [1580, 'rock', 30], [1610, 'box', -14],
  [1700, 'side', 58], [1800, 'gust', 5], [1880, 'box', 0], [2000, 'side', -60], [2130, 'rock', -8], [2150, 'box', 16], [2330, 'big', 26]
];
let G, mode = 'title', time = 0, slow = 1, calm = store.get('calm', false), snd = store.get('snd', true), flash = 0, nextFlash = 6, shake = 0, objs = [], flung = [], harborX = 0;
const inp = { x: 0, hold: false };
function reset() {
  for (const o of objs) scene.remove(o.m); for (const f of flung) scene.remove(f.m); objs = []; flung = []; trail = []; sea.ev.forEach(e => e.on = false);
  sea.t = 14; G = { x: 0, z: 0, y: sea.at(0, 0).h, vy: 0, yaw: 0, v: 9, pitch: 0, roll: 0, fold: 0, held: 0, was: false, cargo: 8, i: 0, gust: 0, gustT: 0, gustW: 0, gustHurt: 0, gustOk: true, boost: 0, rides: 0, combo: 0, best: 0, inv: 0, air: 0, time: 0, storm: .1, bigDone: false, bigOn: false, end: 0, lost: 0, tipT: 0, slopeWas: 0 };
  harborX = 0; showCargo(); cargoMesh();
}
const dist = () => -G.z;

// ───────── 画面の文字
let sayT = 0; function say(t, sub = '', kind = '', d = 2.2) { $('say').className = 'on ' + kind; $('sayT').textContent = t; $('sayS').textContent = sub; sayT = d; }
let tipT = 0; function tip(t, d = 6) { $('tip').textContent = t; $('tip').classList.add('on'); tipT = d; }
function showCargo(c) { $('n').textContent = G.cargo; if (c) { const e = $('cargo'); e.classList.remove('up', 'down'); void e.offsetWidth; e.classList.add(c); } }
function cargoMesh() { S.crates.forEach((c, i) => c.visible = i < G.cargo); }
function lose(n, why, sub) {
  if (G.inv > 0) return; G.inv = 2.2; n = Math.min(n, G.cargo - 1); G.lost += n; G.combo = 0;
  for (let i = 0; i < n; i++) { G.cargo--; const m = crate(), p = new THREE.Vector3(); S.crates[G.cargo].getWorldPosition(p); m.position.copy(p); scene.add(m); flung.push({ m, vx: (Math.random() - .5) * 14 + Math.sign(G.roll) * -6, vy: 9 + Math.random() * 4, vz: 2 + Math.random() * 4, t: 0 }); }
  cargoMesh(); showCargo('down'); audio.fx('lose'); shake = 1; say(why, n ? `荷物が ${n}こ 落ちた！　${sub}` : sub, 'bad', 2.6);
}
function boost(v, name, sub, kind = 'good') { G.boost = 2; G.v += v + Math.min(G.combo, 5) * .5; G.rides++; G.combo++; G.best = Math.max(G.best, G.combo); audio.fx('boost'); say(name, sub ?? (G.combo > 1 ? `${G.combo}回れんぞく` : ''), kind, 1.3); }

// ───────── できごと
function event([, k, a]) {
  const f = 300, px = G.x + a, pz = G.z - f;
  if (k === 'tip') a === 'steer' ? tip('左のスティックで 船の向きを かえよう。金色の光は ひろえる荷物') : tip('波を のぼるとき 帆ボタンを おしつづけ、てっぺんで はなすと ビュンと進む！', 11);
  if (k === 'box' || k === 'rock') { const m = k === 'box' ? floatCrate() : rock(Math.abs(a) * .013 + G.i * .021 + .1); m.position.set(px, -40, pz); scene.add(m); objs.push({ k, m, t: 0, x: px, z: pz }); }
  if (k === 'gust') { G.gustW = 2; G.gustD = a; audio.fx('warn'); say('突風が くる！', '帆ボタンを おしつづけて 帆をたたもう', 'warn', 2.6); }
  if (k === 'side' || k === 'big') {
    const big = k === 'big', r = a * Math.PI / 180, dx = -Math.sin(r), dz = Math.cos(r), e = sea.ev[big ? 2 : a > 0 ? 0 : 1], D = big ? 400 : 175;
    Object.assign(e, { on: true, dx, dz, off: G.x * dx + G.z * dz - D, A: big ? 27 : 8.5, s: big ? 34 : 17, sp: big ? 13 : 15, ang: r, big, done: false }); 
    if (big) { G.bigOn = true; audio.fx('rumble'); audio.mood(2); say('大波だ！！', 'まっすぐ 大波のほうへ 船を向けろ！', 'warn', 5); } else { audio.fx('warn'); say(`${a > 0 ? '右' : '左'}から 横波！`, `船を ${a > 0 ? '右' : '左'}へ むけて のりこえよう`, 'warn', 3.4); }
  }
}

// ───────── 1コマ進める
function step(dt) {
  const play = mode === 'play'; sea.t += dt; time += dt;
  const fx = Math.sin(G.yaw), fz = -Math.cos(G.yaw), d = dist();
  if (play) { G.time += dt; while (G.i < COURSE.length && d >= COURSE[G.i][0]) event(COURSE[G.i++]); }
  // 海のあれ方
  const wantAmp = mode === 'title' ? .75 : d > 2790 ? .16 : G.bigOn && !G.bigDone ? .6 : lerp(.62, 1.2, cl(d / 1500, 0, 1)); sea.amp += (wantAmp - sea.amp) * ease(.5, dt);
  const wantStorm = mode === 'title' ? .18 : G.bigDone ? 0 : cl((d - 500) / 1300, .08, 1); G.storm += (wantStorm - G.storm) * ease(G.bigDone ? .55 : .8, dt);
  for (const e of sea.ev) if (e.on) {
    e.off += e.sp * dt; const s = G.x * e.dx + G.z * e.dz - e.off, al = -(fx * e.dx + fz * e.dz);
    e.al = al; e.s0 = s;
    if (!e.done && s < 2) {
      e.done = true; spray(G.x, G.y + 2, G.z, e.big ? 90 : 45, 14, 12, 1.5, fx * G.v, fz * G.v); audio.fx('splash', 1);
      if (e.big) { G.bigDone = true; if (al > .82) { boost(15, 'のりこえた！！', '大波を まっすぐ のりこえた！'); G.big = true; } else lose(3, '大波を かぶった！', '船を 波へ 向けると のりこえられる'); G.lightT = 2.4; }
      else if (al > .8) boost(8, '横波クリア！'); else if (al > .6) say('あぶない！', 'もう少し 波のほうへ 向けよう', '', 1.6); else lose(2, '横波を うけた！', '矢印のほうへ 船を向けよう');
    }
    if (s < -260) e.on = false;
  }
  if (G.lightT > 0 && (G.lightT -= dt) <= 0) { audio.mood(3); audio.fx('bell'); say('灯台だ！', '港まで あと少し！', 'good', 3); }
  // 帆とかじ
  const hold = play && inp.hold, C = sea.crest(G.x, G.z, fx * G.v, fz * G.v); G.C = C;
  G.fold += ((hold ? 1 : 0) - G.fold) * ease(hold ? 9 : 14, dt);
  if (hold) { if (!G.was) audio.fx('furl'); G.held += dt; }
  else if (G.was) {
    audio.fx('open'); const e = Math.min(C.to, C.since);
    if (G.gust > .5) { } else if (G.held > .5 && sea.amp > .4) { if (e < .3) boost(13, 'さいこうの 波のり！', undefined, 'good small'); else if (e < .65) boost(8, 'ナイス 波のり！', undefined, 'good small'); else { G.combo = 0; say(C.to < C.since ? 'ちょっと はやい' : 'ちょっと おそい', '波の てっぺんで はなそう', 'small', 1.1); } }
    G.held = 0;
  }
  G.was = hold;
  let want = play ? inp.x * 1.3 : 0; if (Math.abs(G.x - harborX) > 110) want = cl(want - Math.sign(G.x - harborX) * .6, -1.3, 1.3);
  if (mode === 'end' || d > 2800) want = cl((harborX - G.x) / 60, -.6, .6) + (mode === 'play' ? inp.x * .3 : 0);
  const dy = (want - G.yaw) * ease(2.3, dt); G.yaw += dy; const turn = dy / dt;
  // 突風
  if (G.gustW > 0 && (G.gustW -= dt) <= 0) { G.gustT = G.gustD; G.gustHurt = 0; G.gustOk = true; }
  const gOn = G.gustT > 0; G.gust += ((gOn ? 1 : 0) - G.gust) * ease(4, dt);
  if (gOn) { G.gustT -= dt; if (G.fold < .5) { if ((G.gustHurt += dt) > 1.1) { G.gustHurt = 0; G.gustOk = false; lose(1, '帆が あおられた！', '突風のときは 帆をたたもう'); } } else G.gustHurt = Math.max(0, G.gustHurt - dt); if (G.gustT <= 0) { G.gust = .4; if (G.gustOk) { G.held = 0; boost(6, '突風クリア！'); } } }
  // 船の動き
  const w = sea.at(G.x, G.z), L = 5, a1 = sea.at(G.x + fx * L, G.z + fz * L), a2 = sea.at(G.x - fx * L, G.z - fz * L), slope = (a1.h - a2.h) / (2 * L), side = w.gx * Math.cos(G.yaw) + w.gz * Math.sin(G.yaw), ground = (w.h + a1.h + a2.h) / 3;
  const cruise = mode === 'title' ? 8 : mode === 'end' ? 3 : lerp(16.5, 13, G.fold); G.boost = Math.max(0, G.boost - dt);
  G.v += ((cruise - G.v) * (G.boost ? .25 : .6) - (G.air > .1 ? 0 : slope * 13)) * dt; G.v = cl(G.v, mode === 'end' ? 0 : 6.5, 36);
  G.x += (fx * G.v) * dt; G.z += fz * G.v * dt; if (play && d > GOAL) finish();
  G.vy -= 15 * dt; G.y += G.vy * dt;
  if (G.y < ground) {
    const hd = (ground - (G.gy ?? ground)) / dt; if (G.air > .35) { const p = cl(G.air, .4, 1.4); spray(G.x + fx * 4, ground + .5, G.z + fz * 4, 26 * p | 0, 9 * p, 9 * p, 1.3, fx * G.v * .7, fz * G.v * .7); audio.fx('splash', cl(p * .8, .3, 1)); shake = Math.max(shake, .5 * p); }
    G.y = lerp(G.y, ground, ease(14, dt)); G.vy = lerp(G.vy, cl(hd, -16, 16), ease(16, dt)); G.air = 0;
  } else if (G.y > ground + .6) G.air += dt;
  G.gy = ground;
  const heel = gOn || G.gust > .2 ? G.gust * (1 - G.fold) * (.42 + Math.sin(time * 7) * .12) : 0;
  G.pitch += ((G.air > .25 ? cl(G.vy * .025, -.35, .3) : Math.atan(slope) * 1.05) - G.pitch) * ease(6, dt); G.roll += (cl(Math.atan(side) * 1.15, -.75, .75) - turn * .22 + heel - G.roll) * ease(4.5, dt);
  G.inv = Math.max(0, G.inv - dt);
  // 船首のしぶき
  if (slope - G.slopeWas > .012 && slope > -.05 && G.v > 10 && G.air === 0) spray(G.x + fx * 6.5, G.y + 1.6, G.z + fz * 6.5, 3, 7, 6, .9, fx * G.v * .8, fz * G.v * .8); G.slopeWas = slope;
  if (G.air === 0 && Math.random() < G.v * dt * 1.6) { const s = Math.random() < .5 ? -1 : 1; spray(G.x + fx * 4 - fz * s * 2, G.y + .5, G.z + fz * 4 + fx * s * 2, 1, 3, 2.6, .6, fx * G.v * .4, fz * G.v * .4); }
  // 荷物と岩
  for (const o of objs) {
    o.t += dt; const h = sea.at(o.x, o.z), q = Math.hypot(o.x - G.x, o.z - G.z), up = cl(o.t / 2, 0, 1);
    if (o.k === 'box') { o.m.position.set(o.x, h.h + .3 - (1 - up) * 20, o.z); const b = o.m.userData.box; b.rotation.set(Math.atan(h.gz), o.t * .5, -Math.atan(h.gx)); if (q < 6.8 && !o.off && G.y < h.h + 7) { o.off = true; G.cargo = Math.min(12, G.cargo + 1); cargoMesh(); showCargo('up'); audio.fx('get'); say('荷物を ひろった！', '', 'good', 1); spray(o.x, h.h + 1, o.z, 14, 6, 7, .8); } }
    else { o.m.position.set(o.x, -(1 - up) * 30, o.z); if (Math.random() < dt * 14) spray(o.x + (Math.random() - .5) * 14, h.h + .5, o.z + (Math.random() - .5) * 12, 2, 5, 7, 1.6); if (q < 10.5 && !o.hit) { o.hit = true; const s = Math.sign(G.x - o.x) || 1; G.x += s * 3; G.v = 6.5; G.yaw = s * .7; audio.fx('hit'); lose(1, '岩に ぶつかった！', 'スティックで よけよう'); } }
    if (o.z > G.z + 50 || o.off) { scene.remove(o.m); o.dead = true; }
  }
  objs = objs.filter(o => !o.dead);
  for (const f of flung) { f.t += dt; f.vy -= 18 * dt; const p = f.m.position; p.x += f.vx * dt; p.z += (f.vz + fz * G.v * .3) * dt; p.y += f.vy * dt; const h = sea.at(p.x, p.z).h; if (p.y < h) { if (!f.wet) { f.wet = true; spray(p.x, h, p.z, 8, 4, 5, .8); } p.y = h; f.vy = 0; f.vx *= .95; f.vz *= .95; } f.m.rotation.x += dt * 3; f.m.rotation.z += dt * 2; if (f.t > 5) scene.remove(f.m); } flung = flung.filter(f => f.t < 5);
  if (d < 2450) harborX = G.x;
  // かみなり
  flash = Math.max(0, flash - dt * 3.2); if ((nextFlash -= dt) < 0) { nextFlash = 5 + Math.random() * 6; if (G.storm > .5) { flash = .85; audio.fx('thunder', .7); } }
  shake = Math.max(0, shake - dt * 2.2);
  for (let i = 0; i < NP; i++) { const q = pv[i]; if (q.l > 0) { q.l -= dt / q.m; q.y -= 14 * dt; pp[i * 3] += q.x * dt; pp[i * 3 + 1] += q.y * dt; pp[i * 3 + 2] += q.z * dt; } ps[i * 2] = q.s * (1.6 - q.l * .7); ps[i * 2 + 1] = Math.max(0, q.l) * .75; }
  if (!trail.length || Math.hypot(trail[0][0] - G.x, trail[0][1] - G.z) > 1.8) { trail.unshift([G.x, G.z, fx, fz, G.air ? 0 : .45 + Math.random() * .75]); trail.length = Math.min(trail.length, NK); }
  if (mode === 'end') G.end += dt;
  audio.tick(G.v, G.gust, G.storm, d > 2800);
}

// ───────── カメラ
const cp = new THREE.Vector3(0, 12, 26), ct = new THREE.Vector3(), tp = new THREE.Vector3(), tt = new THREE.Vector3(); let cYaw = 0, cy = 0, fov = 60, cut = true;
function camera(dt) {
  const port = innerWidth < innerHeight, big = sea.ev[2], bigNear = big.on && !big.done; cYaw += (G.yaw * .72 - cYaw) * ease(2.4, dt); cy += (G.y - cy) * ease(calm ? 1.7 : 4, dt); if (cut) { cy = G.y; cYaw = G.yaw; }
  const s = Math.sin(cYaw), c = -Math.cos(cYaw);
  if (mode === 'title') { const a = .62 + Math.sin(time * .1) * .2; tp.set(G.x + Math.sin(a) * (port ? 34 : 22), G.y * .4 + 5.2, G.z + Math.cos(a) * (port ? 34 : 22)); tt.set(G.x - (port ? 0 : 6.5), G.y * .5 + (port ? 1 : 4.2), G.z - 6); }
  else if (mode === 'end') { const a = .5 + G.end * .07; tp.set(G.x + Math.sin(a) * 30, 9 + G.end * .4, G.z + Math.cos(a) * 30); tt.set(G.x + 6, 7, G.z - 20); }
  else { const B = port ? 27 : 20; tp.set(G.x - s * B, cy + (port ? 13 : 9.6), G.z - c * B); tt.set(G.x + s * 24, cy + (bigNear ? 6 : 3.4) + G.pitch * (calm ? 0 : 9), G.z + c * 24); }
  if (cut) { cp.copy(tp); ct.copy(tt); cut = false; } else if (mode === 'play') { cp.copy(tp); ct.lerp(tt, ease(9, dt)); } else { cp.lerp(tp, ease(2.5, dt)); ct.lerp(tt, ease(2.5, dt)); }
  cam.position.copy(cp); const h = sea.at(cp.x, cp.z).h + 2.6; if (cam.position.y < h) cam.position.y = h;
  if (!calm && shake > 0) { cam.position.x += Math.sin(time * 61) * shake * .35; cam.position.y += Math.sin(time * 73) * shake * .35; }
  cam.lookAt(ct); if (!calm && mode === 'play') cam.rotateZ(-G.roll * .13);
  const wf = (port ? 74 : 60) + (calm ? 0 : cl((G.v - 17) * .75, 0, 13)); fov += (wf - fov) * ease(4, dt); if (Math.abs(cam.fov - fov) > .02) { cam.fov = fov; cam.updateProjectionMatrix(); }
}

const fogA = new THREE.Color(0xb98a78), fogB = new THREE.Color(0x55686f), sp = new THREE.Vector3();
function draw(dt) {
  camera(dt); updateSea(G.x, G.z, cam); env.storm.value = G.storm; env.flash.value = flash * (calm ? .35 : 1);
  scene.fog.color.lerpColors(fogA, fogB, G.storm); scene.fog.density = lerp(.0016, .0021, G.storm); hemi.intensity = lerp(2.1, 1.7, G.storm) + flash * 2; sun.intensity = lerp(2.6, .7, G.storm); fill.intensity = lerp(1.2, .9, G.storm);
  S.ship.position.set(G.x, G.y - .15, G.z); S.ship.rotation.set(G.pitch, -G.yaw, G.roll); S.pose(time, G.fold, G.gust, inp.x);
  pg.attributes.position.needsUpdate = pg.attributes.q.needsUpdate = true; pm.uniforms.h.value = innerHeight * ratio * .95; pm.uniforms.c.value.setRGB(lerp(1, .84, G.storm), lerp(.94, .9, G.storm), lerp(.87, .92, G.storm));
  // 航跡
  const T = [[G.x, G.z, Math.sin(G.yaw), -Math.cos(G.yaw), G.air ? 0 : .7], ...trail];
  for (let i = 0; i < NK; i++) { const p = T[Math.min(i, T.length - 1)], w = 1.5 + i * .16, f = Math.max(0, 1 - i / NK) * (i < T.length ? 1 : 0) * p[4]; for (let j = 0; j < 3; j++) { const o = (j - 1) * w, x = p[0] - p[3] * o, z = p[1] + p[2] * o, k = i * 3 + j; kp[k * 3] = x; kp[k * 3 + 1] = sea.at(x, z).h + .22; kp[k * 3 + 2] = z; kc.set([1, .96, .9, f * f * (j === 1 ? .1 : .5)], k * 4); } }
  kg.attributes.position.needsUpdate = kg.attributes.color.needsUpdate = true;
  // 雨・風
  rain.material.opacity = cl(G.storm - .3, 0, .6) * .55; if (rain.visible = rain.material.opacity > .01) { rs.forEach((r, i) => { r[1] -= dt * 46; r[2] += dt * 18; if (r[1] < -14) { r[1] += 40; r[2] = Math.random() * 70 - 55; } const x = cam.position.x + r[0], y = cam.position.y + r[1] - 6, z = cam.position.z + r[2]; ra.set([x, y, z, x, y + 1.5, z - .6], i * 6); }); rg.attributes.position.needsUpdate = true; }
  const wo = Math.max(G.gust * .55, cl(G.boost, 0, 1) * .5) * (mode === 'play' ? 1 : 0); streaks.material.opacity = wo; if (streaks.visible = wo > .02) { const sx = G.gust > .3 ? 60 : 0, sz = G.gust > .3 ? 12 : 85; ws.forEach((r, i) => { r[0] += dt * sx; r[2] += dt * sz; if (r[0] > 24) r[0] -= 48; if (r[2] > 14) r[2] -= 80; const x = G.x + r[0], y = G.y + r[1] - 1, z = G.z + r[2]; wa.set([x, y, z, x - sx * .07, y, z - sz * .07], i * 6); }); wg.attributes.position.needsUpdate = true; }
  // 灯台：遠いときは見かけの大きさを保って近くに描く
  const hz = -GOAL - 70, dx = harborX - cam.position.x, dz = hz - cam.position.z, D = Math.hypot(dx, dz), k = Math.min(1, 780 / D); harbor.visible = mode !== 'title' && (G.bigDone || G.storm < .3) ; harbor.scale.setScalar(k); harbor.position.set(cam.position.x + dx * k, 0, cam.position.z + dz * k); beam.rotation.y = time * .9;
  R.render(scene, cam); hud(dt);
}

function hud(dt) {
  if ((sayT -= dt) < 0) $('say').className = ''; if ((tipT -= dt) < 0) $('tip').classList.remove('on'); if (mode !== 'play') return;
  $('bar').style.transform = `scaleX(${cl(dist() / GOAL, 0, 1)})`; $('dot').style.left = cl(dist() / GOAL, 0, 1) * 100 + '%';
  const b = $('sail'), C = G.C || { to: 9, since: 9 }, gu = G.gustW > 0 || G.gustT > 0, near = Math.min(C.to, C.since), wave = sea.amp > .4 && !G.bigOn;
  const now = !gu && wave && inp.hold && G.held > .5 && near < .3, up = !gu && wave && !inp.hold && C.to > .9 && C.to < 2.4;
  b.className = (inp.hold ? 'hold ' : '') + (gu ? 'gust ' : now ? 'now ' : up ? 'up ' : ''); $('sailT').textContent = gu ? (inp.hold ? 'そのまま！' : 'おして たたむ') : now ? 'はなせ！' : inp.hold ? 'たたみ中' : 'おして たたむ';
  const r = !gu && wave && inp.hold && C.to < 2.4 ? 1 + C.to * .42 : 0; $('ring').style.cssText = r ? `transform:scale(${r});opacity:${cl(1.2 - C.to * .4, .25, 1)}` : 'opacity:0';
  // 波の方向の矢印
  const e = sea.ev.find(e => e.on && !e.done), A = $('arrow'); A.classList.toggle('on', !!e); if (e) { const rel = e.ang - cYaw; $('arrowR').style.transform = `rotate(${rel}rad)`; A.classList.toggle('ok', e.al > .8); $('arrowT').textContent = e.al > .8 ? 'よし！' : ''; }
}
function finish() {
  mode = 'end'; audio.fx('bell'); inp.hold = false; document.body.dataset.mode = 'end'; tipT = 0; sayT = 0; const s = G.cargo >= 11 ? 3 : G.cargo >= 7 ? 2 : 1, b = store.get('best', 0); store.set('best', Math.max(b, G.cargo));
  $('stars').innerHTML = [1, 2, 3].map(i => `<svg viewBox="0 0 24 24" class="${i <= s ? 'y' : ''}" style="animation-delay:${.5 + i * .3}s"><path d="M12 1.8l3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.900l-6.400 3.500 1.400-7.100-5.300-5 7.200-.9z"/></svg>`).join('');
  $('stars').setAttribute('aria-label', `星 ${s}こ`); $('rN').textContent = G.cargo; $('rR').textContent = G.rides; $('rC').textContent = G.best; const m = Math.floor(G.time); $('rT').textContent = `${m / 60 | 0}分${String(m % 60).padStart(2, '0')}秒`;
  $('rM').textContent = G.cargo > b && b ? '新記録！ いままでで いちばん多く とどけた！' : s === 3 ? 'みごとな航海！ 港じゅうが 大よろこび！' : s === 2 ? '荷物 11こで 星3つ。波のりで もっと速く！' : '横波には 正面から。つぎは もっと とどけられる！';
  setTimeout(() => { if (mode === 'end') $('result').classList.add('on'); }, 2600);
}

// ───────── 操作
const stick = $('stick'), nub = $('nub'); let sid = null, sx = 0; const keys = {};
$('left').addEventListener('pointerdown', e => { if (sid !== null) return; e.preventDefault(); sid = e.pointerId; sx = e.clientX; try { $('left').setPointerCapture(sid); } catch { } stick.style.left = e.clientX + 'px'; stick.style.top = e.clientY + 'px'; stick.classList.add('on'); });
$('left').addEventListener('pointermove', e => { if (e.pointerId !== sid) return; const d = cl((e.clientX - sx) / 52, -1, 1); inp.x = Math.abs(d) < .08 ? 0 : d; nub.style.transform = `translateX(${d * 40}px)`; });
const upS = e => { if (e.pointerId !== sid) return; sid = null; inp.x = 0; nub.style.transform = ''; stick.classList.remove('on'); stick.style.left = stick.style.top = ''; }; for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) $('left').addEventListener(n, upS);
let bid = null; $('right').addEventListener('pointerdown', e => { if (bid !== null) return; e.preventDefault(); bid = e.pointerId; inp.hold = true; try { $('right').setPointerCapture(bid); } catch { } }); const upB = e => { if (e.pointerId === bid) { bid = null; inp.hold = false; } }; for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) $('right').addEventListener(n, upB);
const kx = () => inp.x = (keys.ArrowRight || keys.d ? 1 : 0) - (keys.ArrowLeft || keys.a ? 1 : 0);
addEventListener('keydown', e => { if (mode !== 'play') return; if (e.key === ' ') { e.preventDefault(); inp.hold = true; } if (/^Arrow|^[ad]$/.test(e.key)) { keys[e.key] = 1; kx(); } if (e.key === 'Escape') pause(true); });
addEventListener('keyup', e => { if (e.key === ' ') inp.hold = false; if (keys[e.key]) { keys[e.key] = 0; kx(); } });
for (const n of ['contextmenu', 'dblclick', 'gesturestart']) document.addEventListener(n, e => e.preventDefault()); document.addEventListener('touchmove', e => e.preventDefault(), { passive: false });

let paused = false; function release() { inp.x = 0; inp.hold = false; sid = bid = null; for (const k in keys) keys[k] = 0; nub.style.transform = ''; stick.classList.remove('on'); stick.style.left = stick.style.top = ''; }
function pause(p) { if (mode !== 'play') return; paused = p; release(); G.was = false; G.held = 0; $('pause').classList.toggle('on', p); audio.pause(p); }
function start() { audio.start(); audio.pause(false); audio.mood(1); $('result').classList.remove('on'); $('pause').classList.remove('on'); paused = false; release(); mode = 'play'; reset(); cut = true; document.body.dataset.mode = 'play'; say('出航！', '灯台の港まで 荷物を とどけよう', '', 2.6); audio.fx('bell'); }
function title() { release(); $('result').classList.remove('on'); $('pause').classList.remove('on'); paused = false; audio.pause(false); audio.mood(0); mode = 'title'; reset(); cut = true; document.body.dataset.mode = 'title'; best(); }
const best = () => { const b = store.get('best', 0); $('best').textContent = b ? `さいこう記録　荷物 ${b}こ` : ''; };
$('go').onclick = start; $('again').onclick = start; $('retry').onclick = start; $('home').onclick = $('home2').onclick = title; $('pz').onclick = () => pause(true); $('res').onclick = () => pause(false);
function opts() { document.querySelectorAll('.oCalm').forEach(b => { b.setAttribute('aria-pressed', calm); b.lastChild.textContent = calm ? 'ゆれ 少なめ' : 'ゆれ ふつう'; }); document.querySelectorAll('.oSnd').forEach(b => { b.setAttribute('aria-pressed', snd); b.lastChild.textContent = snd ? '音 あり' : '音 なし'; }); audio.set(snd); }
document.querySelectorAll('.oCalm').forEach(b => b.onclick = () => { calm = !calm; store.set('calm', calm); opts(); }); document.querySelectorAll('.oSnd').forEach(b => b.onclick = () => { snd = !snd; store.set('snd', snd); opts(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { mode === 'play' ? pause(true) : audio.pause(true); } else if (!paused) audio.pause(false); });

// ───────── くり返し
let last = 0, acc = 0, cnt = 0;
function advance(dt) { const e = sea.ev[2], ws = mode === 'play' && e.on && Math.abs(e.s0 ?? 99) < 26 ? .55 : 1; slow += (ws - slow) * ease(5, dt); let r = dt * slow; while (r > 1e-5) { const h = Math.min(r, 1 / 60); step(h); r -= h; } }
function frame(n) {
  requestAnimationFrame(frame); const raw = (n - last) / 1000, dt = cl(raw, .001, .05); last = n; if (paused) return; advance(dt); draw(dt);
  if (raw < .2) { acc += raw; if (++cnt === 90) { if (acc / 90 > .024 && ratio > .8) { ratio = Math.max(.8, ratio - .3); size(); } acc = cnt = 0; } }
}
reset(); opts(); best(); document.body.dataset.mode = 'title'; $('load').remove();
if (window.__test) window.__g = { advance, draw, cam(dt) { camera(dt); hud(dt); }, inp, sea, start, get G() { return G; }, get mode() { return mode; }, get arrow() { return sea.ev.find(e => e.on && !e.done); }, get objs() { return objs; } }; else requestAnimationFrame(frame);
