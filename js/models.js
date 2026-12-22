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
// なめらかな形：背骨の点にそって、だ円の輪をつないだ面（毎コマ形を変えられる）
const V = (x, y, z) => new THREE.Vector3(x, y, z);
function gloss(color, rough, metal = 0, extra) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, envMapIntensity: .6, ...extra });
  // 夕日の ふちどり光
  m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight += vec3(1.,.55,.28)*pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.)*.28;\n#include <opaque_fragment>'); };
  return m;
}
const spl = (a, t) => { const n = a.length - 1, i = Math.min(n - 1, Math.floor(t * n)), u = t * n - i, p0 = a[Math.max(0, i - 1)], p1 = a[i], p2 = a[i + 1], p3 = a[Math.min(n, i + 2)]; return .5 * (2 * p1 + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (3 * p1 - p0 - 3 * p2 + p3) * u * u * u); };
function gridGeo(NA, NR) {
  const g = new THREE.BufferGeometry(), idx = [];
  for (let i = 0; i < NA; i++) for (let j = 0; j < NR; j++) { const a = i * NR + j, b = i * NR + (j + 1) % NR, c = a + NR, d = b + NR; idx.push(a, b, c, b, d, c); }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((NA + 1) * NR * 3), 3)); g.setIndex(idx); return g;
}
// rx=横の太さ, ry=厚み（どちらも根元→先の並び）, paint=位置ごとの色
function tube(parent, rx, ry, mat, paint, NA = 18, NR = 16) {
  const g = gridGeo(NA, NR), m = new THREE.Mesh(g, mat); m.frustumCulled = false; parent.add(m);
  if (paint) { const col = new Float32Array((NA + 1) * NR * 3); for (let i = 0; i <= NA; i++) for (let j = 0; j < NR; j++) paint(i / NA, j / NR * Math.PI * 2).toArray(col, (i * NR + j) * 3); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); }
  const P = g.attributes.position, curve = new THREE.CatmullRomCurve3([V(0, 0, 0), V(0, 1, 0), V(0, 2, 0)], false, 'centripetal'), c = V(0, 0, 0), t = V(0, 0, 0), u = V(0, 0, 0), w = V(0, 0, 0), X = V(1, 0, 0);
  return pts => {
    curve.points = pts; curve.updateArcLengths();
    for (let i = 0; i <= NA; i++) {
      const k = i / NA; curve.getPoint(k, c); curve.getTangent(k, t); u.copy(X).addScaledVector(t, -t.dot(X)).normalize(); w.crossVectors(t, u).normalize();
      const end = Math.sqrt(Math.max(0, Math.min(1, Math.min(k, 1 - k) * NA / 1.6))) * .75 + .25, a = spl(rx, k) * end, b = spl(ry, k) * end;
      for (let j = 0; j < NR; j++) { const th = j / NR * Math.PI * 2, cs = Math.cos(th) * a, sn = Math.sin(th) * b; P.setXYZ(i * NR + j, c.x + u.x * cs + w.x * sn, c.y + u.y * cs + w.y * sn, c.z + u.z * cs + w.z * sn); }
    }
    P.needsUpdate = true; g.computeVertexNormals();
  };
}
// 船体：S=[z, はば, 上の高さ, 下の高さ] をなめらかに補間
function hull(S, mat, paint, NA = 40, NR = 36) {
  const g = gridGeo(NA, NR), P = g.attributes.position, col = new Float32Array(P.count * 3), cols = [0, 1, 2, 3].map(k => S.map(s => s[k]));
  const RX = [0, .5, .88, 1, .93, .6, 0], RY = [1.12, 1.06, .92, .66, .42, .12, 0];
  for (let i = 0; i <= NA; i++) {
    const k = i / NA, [z, w, t, b] = cols.map(c => spl(c, k));
    for (let j = 0; j < NR; j++) {
      const h = j / NR * 2, side = h <= 1 ? 1 : -1, q = h <= 1 ? h : 2 - h, x = spl(RX, q) * w * side, y = b + (t - b) * spl(RY, q);
      P.setXYZ(i * NR + j, x, y, z); paint(q, k).toArray(col, (i * NR + j) * 3);
    }
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
  const o = new THREE.Group(); o.add(new THREE.Mesh(g, mat));
  for (const i of [0, NA]) { const pos = [], c = [], mid = V(0, (spl(cols[2], i / NA) + spl(cols[3], i / NA)) / 2, spl(cols[0], i / NA)); for (let j = 0; j < NR; j++) for (const v of [mid, V().fromBufferAttribute(P, i * NR + j), V().fromBufferAttribute(P, i * NR + (j + 1) % NR)]) { pos.push(v.x, v.y, v.z); c.push(.05, .06, .08); } const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); cg.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); cg.computeVertexNormals(); o.add(new THREE.Mesh(cg, mat)); }
  return o;
}
const UP = V(0, 1, 0), J = ['hip', 'chest', 'head', 'elb', 'hand', 'knee', 'foot'];
// 姿勢ごとの関節の位置（右半身。左は反転）
const POSE = {
  ride: [V(0, 1.2, .72), V(0, 1.76, .3), V(0, 2.2, .1), V(.54, 1.46, .1), V(.42, 1.34, -.42), V(.44, 1.04, .12), V(.38, .56, .52)],
  low: [V(0, 1.06, .9), V(0, 1.4, .34), V(0, 1.76, .02), V(.6, 1.24, .2), V(.42, 1.34, -.42), V(.54, 1.02, .2), V(.38, .56, .52)],
  air: [V(0, 1.55, .82), V(0, 2.0, .36), V(0, 2.42, .14), V(.56, 1.72, .05), V(.42, 1.34, -.42), V(.42, 1.14, .38), V(.38, .6, .56)],
  banzai: [V(0, 1.45, .7), V(0, 1.98, .34), V(0, 2.43, .18), V(.66, 2.3, .22), V(.86, 2.82, .02), V(.42, 1.1, .25), V(.38, .57, .54)], // 右手だけ上げる
  super: [V(0, 1.78, 1.05), V(0, 1.86, .34), V(0, 2.16, -.02), V(.5, 1.62, -.02), V(.42, 1.34, -.42), V(.24, 1.82, 1.65), V(.3, 1.95, 2.2)]
};
export function buildJet(main, accent, suit, helmet) {
  const g = new THREE.Group(), body = new THREE.Group(), rider = new THREE.Group(); g.add(body); body.add(rider); body.scale.setScalar(1.3);
  const C = c => new THREE.Color(c), cm = C(main), ca = C(accent), cs = C(suit), dk = C(0x14171d), sk = C(0xe0a078);
  const paintM = gloss(0xffffff, .16, .15, { vertexColors: true, side: THREE.DoubleSide }), dark = gloss(0x14171d, .45), black = gloss(0x0c0e12, .08, .6);
  body.add(hull([[1.82, .5, .5, -.02], [1.3, .64, .56, -.12], [.3, .68, .62, -.16], [-.6, .63, .7, -.14], [-1.3, .44, .74, .02], [-1.75, .22, .74, .22], [-2.02, .02, .7, .5]], paintM, (q, k) => q < .26 ? (q < .09 ? ca : cm) : q < .44 ? cm : q < .53 ? ca : q < .6 ? cm : dk));
  body.add(hull([[.2, .2, .82, .5], [-.3, .4, 1.1, .5], [-.85, .42, 1.1, .5], [-1.3, .28, .92, .5], [-1.72, .03, .74, .6]], paintM, q => q < .2 ? ca : q < .25 ? dk : cm));
  body.add(hull([[1.68, .2, .72, .4], [1.35, .28, .92, .4], [.75, .27, .96, .4], [.2, .2, .88, .4], [-.1, .14, .84, .4]], paintM, q => q > .34 && q < .42 ? ca : dk));
  const bar = new THREE.Group(); bar.position.set(0, 1.14, -.42); body.add(bar);
  const rod = (p, r, l, x, y, z, rz, m) => { const o = add(p, new THREE.CapsuleGeometry(r, l, 4, 12), m, x, y, z); o.rotation.z = rz; return o; };
  rod(bar, .04, .82, 0, .2, 0, Math.PI / 2, dark); rod(bar, .07, .24, 0, .08, 0, 0, dark); for (const s of [-1, 1]) { rod(bar, .065, .2, s * .42, .2, 0, Math.PI / 2, black); rod(body, .075, 1.0, s * .48, .6, .75, 0, dark).rotation.x = Math.PI / 2; const mi = add(body, new THREE.SphereGeometry(.1, 16, 10), gloss(cm, .15, .2), s * .5, 1.02, -.8); mi.scale.set(1.3, .7, .8); }
  add(body, new THREE.CylinderGeometry(.13, .19, .34, 20), black, 0, .15, 1.88).rotation.x = Math.PI / 2;
  // 乗り手
  const skin = gloss(sk, .6), hm = gloss(helmet, .12, .25), cloth = gloss(0xffffff, .42, 0, { vertexColors: true }), vis = gloss(0x1a2a3a, .02, 1);
  const torso = tube(rider, [.22, .24, .215, .28, .35, .34, .13], [.18, .185, .165, .23, .25, .2, .1], cloth, (t, th) => t < .34 ? (t > .28 ? dk : cs) : t < .88 ? (Math.abs(Math.sin(th)) < .2 ? dk : t > .7 && t < .77 ? C(0xf4f1ea) : ca) : cs, 24, 22);
  const neck = tube(rider, [.12, .11, .11], [.12, .11, .11], skin, null, 6, 12);
  const head = new THREE.Group(); rider.add(head);
  const shell = add(head, new THREE.SphereGeometry(.25, 28, 20), hm); shell.scale.set(1, 1.02, 1.12);
  add(head, new THREE.SphereGeometry(.256, 28, 12, Math.PI * 1.13, Math.PI * .74, Math.PI * .36, Math.PI * .24), vis).scale.set(1.02, 1.02, 1.14);
  const chin = add(head, new THREE.TorusGeometry(.17, .055, 10, 20, Math.PI), hm, 0, -.11, -.1); chin.rotation.x = -Math.PI / 2;
  add(head, new THREE.TorusGeometry(.253, .022, 8, 24, Math.PI), gloss(accent, .2), 0, .005, 0).rotation.y = Math.PI / 2;
  const limbPaint = (t) => t > .9 ? dk : t > .47 && t < .55 ? ca : cs;
  const L = [-1, 1].map(s => ({ s, arm: tube(rider, [.15, .135, .11, .115, .075], [.15, .135, .11, .115, .075], cloth, limbPaint), leg: tube(rider, [.19, .165, .125, .12, .075], [.19, .17, .13, .125, .08], cloth, limbPaint), h: add(rider, new THREE.SphereGeometry(.088, 14, 10), dark), f: add(rider, new THREE.CapsuleGeometry(.082, .2, 4, 12), dark), sh: add(rider, new THREE.SphereGeometry(.165, 18, 12), gloss(suit, .42)) }));
  const P = J.map((_, i) => POSE.ride[i].clone()); g.rotation.order = 'YXZ';
  const ske = [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)];
  return {
    g, body, rider,
    pose(kind, lean, k) { // lean: 体のかたむき（右が正）
      const T = POSE[kind]; P.forEach((p, i) => p.lerp(T[i], k)); const [hip, chest, hd, elb, hand, knee, foot] = P, sh = (v, f) => { const o = v.clone(); o.x += lean * f; return o; };
      const H = sh(hip, .16), Ch = sh(chest, .34), He = sh(hd, .42), back = ske[0].subVectors(Ch, H).normalize();
      const butt = H.clone().addScaledVector(back, -.14), waist = H.clone().lerp(Ch, .45); waist.z += .05; const top = Ch.clone().addScaledVector(back, .2);
      torso([butt, waist, Ch.clone(), top]); const nk = He.clone().lerp(top, .35); neck([top.clone().addScaledVector(back, -.06), nk, He.clone()]);
      head.position.copy(He); head.rotation.set(0, -lean * .4, -lean * .25); bar.rotation.y = -lean * .4;
      for (const l of L) {
        const s = l.s, S = V(Ch.x + s * .29, Ch.y, Ch.z), grip = kind === 'banzai' && s < 0; // 左手はハンドル
        l.p ??= [elb.clone(), hand.clone()]; l.p[0].lerp(grip ? POSE.air[3] : POSE[kind][3], k); l.p[1].lerp(grip ? POSE.air[4] : POSE[kind][4], k);
        const [el, ha] = l.p, E = V(el.x * s + lean * .2, el.y, el.z), N = V(ha.x * s, ha.y, ha.z + s * lean * .14), Hp = V(H.x + s * .14, H.y - .02, H.z), K = V(knee.x * s + lean * .1, knee.y, knee.z), F = V(foot.x * s, foot.y, foot.z);
        l.arm([S, S.clone().lerp(E, .5), E, E.clone().lerp(N, .45), N]); l.leg([Hp, Hp.clone().lerp(K, .5), K, K.clone().lerp(F, .45), F]); l.sh.position.copy(S); l.h.position.copy(N); l.f.position.set(F.x, F.y - .04, F.z - .1); l.f.rotation.x = kind === 'super' ? .2 : Math.PI / 2;
      }
    }
  };
}
// くぐるゲート（空気でふくらんだアーチ）
export function buildGate(r, a, b, goal) {
  const g = new THREE.Group(), ge = new THREE.TorusGeometry(r, goal ? 1.7 : 1.15, 20, 72, Math.PI), n = ge.attributes.position.count, col = new Float32Array(n * 3), A = new THREE.Color(a), B = new THREE.Color(b);
  for (let i = 0; i < n; i++) { const k = Math.floor((i % 73) / 72 * 8.99) % 2 ? A : B; col.set([k.r, k.g, k.b], i * 3); } ge.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x553322 }), t = add(g, ge, m); t.scale.y = goal ? 1.15 : 1.05;
  for (const s of [-1, 1]) { add(g, cyl(2, 2.3, 3, 10), M(a), s * r, -.3, 0); const l = glow(goal ? 0xffe28a : 0xffb347, goal ? 12 : 8); l.position.set(s * r, 2.4, 0); g.add(l); }
  g.userData.m = m; return g;
}
// でこぼこ（場所で決まるので、つなぎ目がずれない）
const bump = (x, y, z) => Math.sin(x * 2.1 + z * 1.3) * Math.sin(y * 2.7 - x * .8) * .5 + Math.sin(x * 5.3 - y * 3.1) * Math.sin(z * 4.7 + y) * .28 + Math.sin(x * 11 + z * 9) * Math.sin(y * 13 - z * 7) * .14;
function craggy(ge, amt, freq, seed, base = 0x4a4350, top = 0x6b5c62) {
  const p = ge.attributes.position, n = ge.attributes.normal, col = new Float32Array(p.count * 3), A = new THREE.Color(base), B = new THREE.Color(top), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), d = bump(x * freq + seed, y * freq, z * freq - seed) * amt;
    p.setXYZ(i, x + n.getX(i) * d, y + n.getY(i) * d, z + n.getZ(i) * d);
    c.lerpColors(A, B, Math.max(0, Math.min(1, .5 + d / amt * .7 + Math.sin(y * freq * 9 + seed) * .18))).toArray(col, i * 3);
  }
  ge.setAttribute('color', new THREE.BufferAttribute(col, 3)); ge.computeVertexNormals(); return ge;
}
const stoneM = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72, metalness: 0, envMapIntensity: .45 });
export function rockArch() {
  const g = new THREE.Group(), ge = new THREE.TorusGeometry(19, 6, 36, 110, Math.PI); ge.scale(1, 1.05, 1.35);
  add(g, craggy(ge, 2.4, .22, 3), Object.assign(stoneM(), { side: THREE.DoubleSide }), 0, -2, 0); for (const q of [-1, 1]) { const b = rock(q * .1 + .3); b.scale.set(.75, .5, .75); b.position.set(q * 25, -2, 3); g.add(b); } return g;
}
// 背骨にそって だ円の輪をつなぐ。S=[z, 横, 高さ, 中心の高さ]
function loft(S, paint, mat, NA = 56, NR = 32) {
  const ge = gridGeo(NA, NR), P = ge.attributes.position, col = new Float32Array(P.count * 3), cols = [0, 1, 2, 3].map(k => S.map(v => v[k]));
  for (let i = 0; i <= NA; i++) { const [z, a, b, cy] = cols.map(c => spl(c, i / NA)); for (let j = 0; j < NR; j++) { const th = j / NR * Math.PI * 2; P.setXYZ(i * NR + j, Math.cos(th) * Math.max(0, a), cy + Math.sin(th) * Math.max(0, b), z); paint(Math.sin(th), i / NA).toArray(col, (i * NR + j) * 3); } }
  ge.setAttribute('color', new THREE.BufferAttribute(col, 3)); ge.computeVertexNormals(); return new THREE.Mesh(ge, mat);
}
// ひれ：ふちの丸い板
function fin(pts, thick, mat) {
  const sh = new THREE.Shape(); sh.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i += 2) sh.quadraticCurveTo(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
  const ge = new THREE.ExtrudeGeometry(sh, { depth: thick * .2, bevelEnabled: true, bevelThickness: thick * .5, bevelSize: thick * .5, bevelSegments: 5, curveSegments: 20 }); ge.translate(0, 0, -thick * .1); return new THREE.Mesh(ge, mat);
}
const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), Math.max(0, Math.min(1, t)));
export const WH = { rx: 9, ry: 12, rz: 27, cy: -5 };
export function buildWhale() {
  const g = new THREE.Group(), skin = gloss(0xffffff, .34, 0, { vertexColors: true }), dk = gloss(0x22465f, .34);
  const ge = new THREE.SphereGeometry(1, 96, 64), p = ge.attributes.position, col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), belly = (-.1 - y) * 6 + bump(x * 4, y * 4, z * 9) * .7, groove = y < -.1 && Math.sin(x * 46) > .55 ? .5 : 0; mix(mix(0x1f4560, 0x3a6a86, bump(x * 7, y * 7, z * 12) + .3), mix(0xcfdcdc, 0x8fa6ac, groove), belly).toArray(col, i * 3); }
  ge.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const b = add(g, ge, skin, 0, WH.cy, 0); b.scale.set(WH.rx, WH.ry, WH.rz);
  for (const s of [-1, 1]) {
    const f = fin([[0, 0], [6, 2.6], [12, -1], [7, -1.8], [0, -3.4]], .9, dk); f.rotation.set(-Math.PI / 2, 0, -.45); const fw = new THREE.Group(); fw.add(f); fw.position.set(s * 7.6, -.8, -10); fw.scale.x = s; fw.rotation.z = s * -.18; g.add(fw);
    add(g, new THREE.SphereGeometry(.55, 20, 14), gloss(0x0a0f16, .1), s * 8.15, .7, -13);
    const lid = add(g, new THREE.TorusGeometry(.75, .2, 10, 24), dk, s * 8.1, .75, -13); lid.rotation.y = Math.PI / 2;
  }
  const neck = loft([[21, 3.6, 4, -3], [27, 1.8, 2.6, -1], [31, 1.1, 1.5, 1], [34, .8, .7, 2.4], [35.5, 0, 0, 2.8]], () => new THREE.Color(0x22465f), skin); g.add(neck);
  const fluke = fin([[0, 1], [4, 2.5], [10, -3.5], [4.5, -2], [0, -3.2], [-4.5, -2], [-10, -3.5], [-4, 2.5], [0, 1]], .8, dk); fluke.rotation.x = -Math.PI / 2 - .2; fluke.position.set(0, 2.8, 35); g.add(fluke);
  for (let i = 0; i < 26; i++) { const q = add(g, new THREE.SphereGeometry(.2 + (i % 4) * .07, 10, 8), gloss(0x9fb8c0, .6), (i * 37 % 11 - 5) * .65, 0, -20 + (i * 23 % 17) * 1.1), r2 = (q.position.x / WH.rx) ** 2 + (q.position.z / WH.rz) ** 2; q.position.y = WH.cy + WH.ry * Math.sqrt(1 - r2); q.scale.y = .45; }
  return g;
}
export function buildDolphin() {
  const g = new THREE.Group(), skin = gloss(0xffffff, .24, 0, { vertexColors: true }), dk = gloss(0x355f7e, .24);
  g.add(loft([[-2.45, 0, 0, -.14], [-2.3, .07, .06, -.14], [-1.9, .13, .12, -.12], [-1.62, .25, .3, -.02], [-1.2, .42, .47, .02], [-.4, .53, .6, 0], [.4, .46, .52, 0], [1.15, .25, .3, .02], [1.75, .1, .15, .05], [2.05, .05, .07, .06]], v => mix(0xdbe8ea, mix(0x4d7f9f, 0x2b5070, v), (v + .35) * 3), skin));
  const d = fin([[0, 0], [.1, .85], [.85, 1.05], [.5, .55], [.8, 0]], .09, dk); d.rotation.y = -Math.PI / 2; d.position.set(0, .5, -.35); g.add(d);
  for (const s of [-1, 1]) {
    const f = fin([[0, 0], [.7, .05], [1.15, -.65], [.55, -.4], [0, -.45]], .08, dk), w = new THREE.Group(); f.rotation.x = -Math.PI / 2; w.add(f); w.position.set(s * .36, -.25, -.85); w.scale.x = s; w.rotation.z = s * -.45; g.add(w);
    add(g, new THREE.SphereGeometry(.065, 12, 10), gloss(0x05080c, .05), s * .36, .09, -1.5);
  }
  const t = fin([[0, .25], [.35, .2], [1, -.5], [.4, -.25], [0, -.35], [-.4, -.25], [-1, -.5], [-.35, .2], [0, .25]], .08, dk); t.rotation.x = -Math.PI / 2; t.position.set(0, .06, 2.1); g.add(t);
  return g;
}
export function rock(seed) {
  const g = new THREE.Group(), mat = stoneM(); let s = seed * 999 + 1; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 4; i++) {
    const sc = i ? [4 + r() * 2, 9 + r() * 4, 4 + r() * 2] : [6, 17, 6], ge = new THREE.SphereGeometry(1, 48, 36); ge.scale(...sc);
    const m = add(g, craggy(ge, sc[0] * .34, 2.4 / sc[0], seed * 40 + i), mat, i ? (r() - .5) * 13 : 0, i ? -2 : 0, i ? (r() - .5) * 11 : 0); m.rotation.y = r() * 6;
  }
  return g;
}
export function buildHarbor() {
  const g = new THREE.Group(), stone = M(0x6d6470), grass = M(0x5c7a4b), white = M(0xfff3e0), red = M(0xc8372c);
  const hill = (R, h, seed, a, b, x, y, z) => add(g, craggy(new THREE.ConeGeometry(R, h, 96, 24), R * .06, 7 / R, seed, a, b), stoneM(), x, y, z);
  hill(120, 46, 1, 0x5a505e, 0x766874, 100, 2, -170); hill(84, 32, 2, 0x45603c, 0x6d8a52, 100, 13.5, -170);
  hill(150, 60, 3, 0x5a505e, 0x766874, -150, 4, -260); hill(110, 44, 4, 0x45603c, 0x6d8a52, -150, 16, -260);
  add(g, new THREE.IcosahedronGeometry(17, 3), stone, 42, 0, -52); add(g, cyl(12, 15, 6, 9), stone, 42, 11, -52);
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
