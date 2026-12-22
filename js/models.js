// ジェットスキー・ゲート・岩・クジラ・港などの形
import * as THREE from 'three';
const M = (c, o) => new THREE.MeshLambertMaterial({ color: c, flatShading: true, ...o });
const add = (p, g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); p.add(o); return o; };
const box = (a, b, c) => new THREE.BoxGeometry(a, b, c), cyl = (a, b, h, n = 8) => new THREE.CylinderGeometry(a, b, h, n);

export function glow(color, size) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.2, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), color, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); s.scale.setScalar(size); return s;
}
// 断面をつないで船体の形を作る。S=[z, はば, 上の高さ, 下の高さ]
function loft(S, cols) {
  const pos = [], col = [], ring = ([z, w, t, b]) => [[0, t + w * .12], [w * .62, t], [w, t - (t - b) * .32], [w * .93, t - (t - b) * .52], [w * .55, b + (t - b) * .14], [0, b]].map(([x, y]) => [x, y, z]), C = cols.map(c => new THREE.Color(c));
  const quad = (a, b, c, d, k) => { pos.push(...a, ...b, ...c, ...a, ...c, ...d); for (let i = 0; i < 6; i++) col.push(k.r, k.g, k.b); }, F = v => [-v[0], v[1], v[2]];
  S.forEach((s, i) => { if (!i) return; const A = ring(S[i - 1]), B = ring(s); for (let j = 0; j < 5; j++) { quad(A[j], A[j + 1], B[j + 1], B[j], C[j]); quad(F(A[j]), F(B[j]), F(B[j + 1]), F(A[j + 1]), C[j]); } });
  const T = ring(S[0]); for (let j = 0; j < 5; j++) quad(T[j], F(T[j]), F(T[j + 1]), T[j + 1], C[j]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), tv = V(0, 0, 0), J = ['hip', 'chest', 'head', 'elb', 'hand', 'knee', 'foot'];
// 姿勢ごとの関節の位置（右半身。左は反転）
const POSE = {
  ride: [V(0, 1.2, .72), V(0, 1.78, .3), V(0, 2.16, .12), V(.5, 1.45, .12), V(.4, 1.34, -.42), V(.44, 1.02, .16), V(.36, .5, .5)],
  low: [V(0, 1.06, .9), V(0, 1.42, .34), V(0, 1.72, .02), V(.56, 1.24, .22), V(.4, 1.34, -.42), V(.52, 1.0, .22), V(.36, .5, .5)],
  air: [V(0, 1.55, .85), V(0, 2.0, .36), V(0, 2.36, .16), V(.52, 1.7, .05), V(.4, 1.34, -.42), V(.42, 1.12, .42), V(.36, .55, .55)],
  tuck: [V(0, 1.18, .62), V(0, 1.62, .16), V(0, 1.9, -.08), V(.52, 1.4, 0), V(.4, 1.34, -.42), V(.4, 1.25, .1), V(.36, .55, .5)],
  super: [V(0, 1.75, 1.05), V(0, 1.85, .36), V(0, 2.1, .02), V(.44, 1.62, -.02), V(.4, 1.34, -.42), V(.24, 1.8, 1.6), V(.3, 1.95, 2.15)]
};
export function buildJet(main, accent, suit, helmet) {
  const g = new THREE.Group(), body = new THREE.Group(), rider = new THREE.Group(); g.add(body); body.add(rider); body.scale.setScalar(1.3);
  add(body, loft([[1.75, .56, .52, -.05], [1.2, .64, .56, -.12], [.2, .68, .62, -.16], [-.7, .62, .7, -.14], [-1.4, .4, .74, .02], [-1.95, .05, .72, .42]], [main, main, accent, 0x22262e, 0x22262e]), M(0xffffff, { vertexColors: true, side: THREE.DoubleSide }));
  add(body, loft([[.05, .3, 1.02, .5], [-.35, .4, 1.12, .5], [-.95, .36, .98, .5], [-1.6, .08, .74, .5]], [main, accent, main, main, main]), M(0xffffff, { vertexColors: true, side: THREE.DoubleSide }));
  add(body, loft([[1.6, .24, .78, .4], [.9, .27, .92, .4], [.1, .22, .9, .4]], [0x22262e, 0x22262e, accent, 0x22262e, 0x22262e]), M(0xffffff, { vertexColors: true, side: THREE.DoubleSide }));
  const dark = M(0x22262e), bar = new THREE.Group(); bar.position.set(0, 1.14, -.42); body.add(bar); const b1 = add(bar, cyl(.045, .045, 1.0, 6), dark, 0, .2, 0); b1.rotation.z = Math.PI / 2; add(bar, cyl(.05, .07, .3, 6), dark, 0, .08, 0);
  for (const s of [-1, 1]) { add(body, box(.26, .1, 1.1), dark, s * .46, .58, .75); }
  add(body, cyl(.14, .18, .3, 8), dark, 0, .15, 1.8).rotation.x = Math.PI / 2;
  // 乗り手
  const sm = M(suit), vest = M(accent), skin = M(0xf0b98c), hm = M(helmet), seg = (r1, r2, m) => add(rider, cyl(r1, r2, 1, 7), m);
  const torso = seg(.25, .2, vest), hips = add(rider, new THREE.IcosahedronGeometry(.23, 1), sm), neck = seg(.08, .1, skin), head = new THREE.Group(); rider.add(head); add(head, new THREE.IcosahedronGeometry(.24, 1), hm); add(head, box(.36, .13, .16), M(0x101820), 0, 0, -.16); add(head, box(.06, .1, .42), vest, 0, .21, 0);
  const L = [-1, 1].map(s => ({ s, a: seg(.1, .085, sm), b: seg(.08, .06, sm), t: seg(.13, .1, sm), c: seg(.1, .075, sm), h: add(rider, new THREE.IcosahedronGeometry(.085, 0), dark), f: add(rider, box(.15, .12, .32), dark), sh: add(rider, new THREE.IcosahedronGeometry(.13, 0), vest), k: add(rider, new THREE.IcosahedronGeometry(.115, 0), sm) }));
  const link = (m, a, b) => { tv.subVectors(b, a); const l = tv.length(); m.position.addVectors(a, b).multiplyScalar(.5); m.scale.y = l; m.quaternion.setFromUnitVectors(UP, tv.divideScalar(l)); };
  const P = J.map((_, i) => POSE.ride[i].clone()), A = V(0, 0, 0), B = V(0, 0, 0), C = V(0, 0, 0), D = V(0, 0, 0); g.rotation.order = 'YXZ';
  return {
    g, body, rider,
    pose(kind, lean, k) { // lean: 体のかたむき（右が正）
      const T = POSE[kind]; P.forEach((p, i) => p.lerp(T[i], k)); const [hip, chest, hd, elb, hand, knee, foot] = P, sh = (v, f) => v.x += lean * f;
      const H = A.copy(hip), Ch = B.copy(chest), He = C.copy(hd); sh(H, .16); sh(Ch, .34); sh(He, .42); hips.position.copy(H); link(torso, H, Ch); link(neck, Ch, He); head.position.copy(He); head.rotation.set(0, -lean * .4, -lean * .25); bar.rotation.y = -lean * .4;
      const c = Ch.clone(), h = H.clone();
      for (const l of L) { const s = l.s, S = V(c.x + s * .28, c.y - .05, c.z), E = V(elb.x * s + lean * .2, elb.y, elb.z), N = V(hand.x * s, hand.y, hand.z + s * lean * .14), Hp = V(h.x + s * .14, h.y, h.z), K = V(knee.x * s + lean * .1, knee.y, knee.z), F = V(foot.x * s, foot.y, foot.z); link(l.a, S, E); link(l.b, E, N); link(l.t, Hp, K); link(l.c, K, F); l.sh.position.copy(S); l.h.position.copy(N); l.f.position.copy(F); l.k.position.copy(K); }
    }
  };
}
// くぐるゲート（空気でふくらんだアーチ）
export function buildGate(r, a, b, goal) {
  const g = new THREE.Group(), ge = new THREE.TorusGeometry(r, goal ? 1.7 : 1.15, 10, 36, Math.PI), n = ge.attributes.position.count, col = new Float32Array(n * 3), A = new THREE.Color(a), B = new THREE.Color(b);
  for (let i = 0; i < n; i++) { const k = Math.floor((i % 37) / 36 * 8.99) % 2 ? A : B; col.set([k.r, k.g, k.b], i * 3); } ge.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x553322 }), t = add(g, ge, m); t.scale.y = goal ? 1.15 : 1.05;
  for (const s of [-1, 1]) { add(g, cyl(2, 2.3, 3, 10), M(a), s * r, -.3, 0); const l = glow(goal ? 0xffe28a : 0xffb347, goal ? 12 : 8); l.position.set(s * r, 2.4, 0); g.add(l); }
  g.userData.m = m; return g;
}
export function rockArch() {
  const g = new THREE.Group(), ge = new THREE.TorusGeometry(19, 6, 7, 18, Math.PI), p = ge.attributes.position, mp = {}; let s = 77; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(1)).join(), o = mp[k] ??= [(r() - .5) * 3.4, (r() - .5) * 3.4, (r() - .5) * 4]; p.setXYZ(i, p.getX(i) + o[0], p.getY(i) * 1.05 + o[1], p.getZ(i) * 1.35 + o[2]); } ge.computeVertexNormals();
  add(g, ge, M(0x51495a, { side: THREE.DoubleSide }), 0, -2, 0); for (const q of [-1, 1]) { const b = rock(q * .1 + .3); b.scale.set(.75, .5, .75); b.position.set(q * 25, -2, 3); g.add(b); } return g;
}
export const WH = { rx: 9, ry: 12, rz: 27, cy: -5 };
export function buildWhale() {
  const g = new THREE.Group(), ge = new THREE.SphereGeometry(1, 28, 20), p = ge.attributes.position, col = new Float32Array(p.count * 3), A = new THREE.Color(0x2e5877), B = new THREE.Color(0xcfe0e2);
  for (let i = 0; i < p.count; i++) { const k = p.getY(i) < -.12 ? B : A; col.set([k.r, k.g, k.b], i * 3); } ge.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const b = add(g, ge, M(0xffffff, { vertexColors: true, flatShading: false }), 0, WH.cy, 0); b.scale.set(WH.rx, WH.ry, WH.rz); const dk = M(0x264b66);
  for (const s of [-1, 1]) { const f = add(g, new THREE.SphereGeometry(1, 10, 8), dk, s * 13, -.6, -9); f.scale.set(7, .6, 2.6); f.rotation.set(0, s * -.5, s * .16); const t = add(g, new THREE.SphereGeometry(1, 10, 8), dk, s * 4.6, 2.2, 33); t.scale.set(5.6, .6, 2.6); t.rotation.set(-.2, s * -.5, s * .25); add(g, new THREE.IcosahedronGeometry(.5, 1), M(0x101820), s * 8.2, .6, -13); }
  add(g, cyl(1.2, 3.4, 11, 8), dk, 0, -.8, 28).rotation.x = 1.25; for (let i = 0; i < 9; i++) { const q = add(g, new THREE.IcosahedronGeometry(.42, 0), M(0xb9d0d6), (i * 37 % 9 - 4) * .8, 0, -16 + (i * 23 % 13) * 1.5), r2 = (q.position.x / WH.rx) ** 2 + (q.position.z / WH.rz) ** 2; q.position.y = WH.cy + WH.ry * Math.sqrt(1 - r2); q.scale.y = .4; } return g;
}
export function buildDolphin() {
  const g = new THREE.Group(), m = M(0x5d8fae, { flatShading: false }), b = add(g, new THREE.SphereGeometry(1, 12, 10), m); b.scale.set(.5, .55, 1.7); const n = add(g, new THREE.ConeGeometry(.2, .9, 7), m, 0, -.1, -1.9); n.rotation.x = -Math.PI / 2; const f = add(g, new THREE.ConeGeometry(.32, .9, 4), m, 0, .7, .15); f.rotation.x = .5; const t = add(g, box(1.5, .12, .5), m, 0, 0, 1.8); return g;
}
export function rock(seed) {
  const g = new THREE.Group(); let s = seed * 999 + 1; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 4; i++) {
    const ge = new THREE.IcosahedronGeometry(1, 1), p = ge.attributes.position, mp = {};
    for (let j = 0; j < p.count; j++) { const k = [p.getX(j), p.getY(j), p.getZ(j)].map(v => v.toFixed(2)).join(), f = mp[k] ??= .78 + r() * .45; p.setXYZ(j, p.getX(j) * f, p.getY(j) * f, p.getZ(j) * f); } ge.computeVertexNormals();
    const m = add(g, ge, M(i % 2 ? 0x4c4653 : 0x3b3744), i ? (r() - .5) * 13 : 0, i ? -2 : 0, i ? (r() - .5) * 11 : 0); i ? m.scale.set(4 + r() * 2, 9 + r() * 4, 4 + r() * 2) : m.scale.set(6, 17, 6); m.rotation.y = r() * 6;
  }
  return g;
}
export function buildHarbor() {
  const g = new THREE.Group(), stone = M(0x6d6470), grass = M(0x5c7a4b), white = M(0xfff3e0), red = M(0xc8372c);
  const isl = add(g, new THREE.ConeGeometry(120, 46, 14), stone, 100, 2, -170); isl.rotation.y = .4; add(g, new THREE.ConeGeometry(84, 32, 12), grass, 100, 13.5, -170);
  add(g, new THREE.ConeGeometry(150, 60, 12), stone, -150, 4, -260); add(g, new THREE.ConeGeometry(110, 44, 12), grass, -150, 16, -260);
  add(g, new THREE.IcosahedronGeometry(17, 0), stone, 42, 0, -52); add(g, cyl(12, 15, 6, 9), stone, 42, 11, -52);
  for (let i = 0; i < 5; i++) add(g, cyl(4.4 - i * .4, 4.8 - i * .4, 7, 12), i % 2 ? red : white, 42, 17 + i * 7, -52);
  add(g, cyl(4.2, 4.2, .8, 12), M(0x2e3340), 42, 49, -52); add(g, cyl(2, 2, 4, 10), new THREE.MeshBasicMaterial({ color: 0xffe9a8, fog: false }), 42, 51.5, -52); add(g, new THREE.ConeGeometry(3.4, 3, 12), red, 42, 55, -52);
  const lamp = new THREE.Group(); lamp.position.set(42, 51.5, -52); g.add(lamp); lamp.add(glow(0xffd070, 46));
  const bm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying float a; void main(){ a=uv.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float a; void main(){ gl_FragColor=vec4(vec3(1.,.82,.5)*.36*a*a,1.); }' });
  const cg = new THREE.ConeGeometry(17, 260, 16, 1, true); cg.translate(0, -130, 0); cg.rotateX(Math.PI / 2); const beam = new THREE.Group(); lamp.add(beam); add(beam, cg, bm).rotation.y = 0; add(beam, cg, bm).rotation.y = Math.PI;
  // 桟橋と家
  add(g, box(9, 3, 120), stone, 24, 1.2, -45); add(g, box(9, 3, 120), stone, -24, 1.2, -45);
  for (const s of [-1, 1]) { add(g, cyl(1, 1.4, 8), s < 0 ? red : M(0x3f8f6b), s * 24, 6, 14); const l = glow(s < 0 ? 0xff5a40 : 0x5affa0, 16); l.position.set(s * 24, 11, 14); g.add(l); }
  const win = new THREE.MeshBasicMaterial({ color: 0xffcf6b });
  for (let i = 0; i < 16; i++) { const x = -70 + i * 9.5, z = -118 - (i * 37 % 26), y = 6 + (i * 13 % 9); add(g, box(7.5, 9, 7), i % 3 ? white : M(0xe8b98a), x, y, z); const rf = add(g, new THREE.ConeGeometry(6.6, 5, 4), i % 2 ? red : M(0x35597a), x, y + 7, z); rf.rotation.y = Math.PI / 4; for (const s of [-1.8, 1.8]) add(g, box(1.6, 2, .2), win, x + s, y + .5, z + 3.6); }
  add(g, box(190, 5, 40), stone, 0, 1, -125);
  return { harbor: g, beam };
}
