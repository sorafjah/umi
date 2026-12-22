// 船・荷物・岩・灯台などの形
import * as THREE from 'three';
const M = (c, o) => new THREE.MeshLambertMaterial({ color: c, flatShading: true, ...o });
const add = (p, g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); p.add(o); return o; };
const box = (a, b, c) => new THREE.BoxGeometry(a, b, c), cyl = (a, b, h, n = 8) => new THREE.CylinderGeometry(a, b, h, n);

export function glow(color, size) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.2, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), color, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); s.scale.setScalar(size); return s;
}
export function crate(s = .82) {
  const g = new THREE.Group(), w = M(0xc98a45), d = M(0x7d4a20); add(g, box(s, s, s), w);
  const t = s * .14, h = s / 2;
  for (const a of [-1, 1]) for (const b of [-1, 1]) { add(g, box(s * 1.06, t, t), d, 0, a * h, b * h); add(g, box(t, s * 1.06, t), d, a * h, 0, b * h); add(g, box(t, t, s * 1.06), d, a * h, b * h, 0); }
  return g;
}
export function buildShip() {
  const ship = new THREE.Group();
  // 船体：前後の断面をつないで作る（前は -z）
  const S = [[6.2, 1.75, 2.75], [4.6, 2.15, 2.3], [2, 2.4, 1.95], [-1, 2.35, 1.9], [-3.6, 1.9, 2.15], [-5.6, 1.1, 2.65], [-7.3, .08, 3.3]];
  const ring = ([z, w, top]) => [[w * 1.04, top], [w * 1.02, top - .5], [w, .75], [w * .86, -.2], [w * .45, -1.1], [0, -1.5]].map(([x, y]) => [x, y, z + (z < -5 && y < 1 ? (1 - y) * .55 : 0)]);
  const cols = [0xf3e2c0, 0xb8322a, 0x6b3a1e, 0x54301b, 0x3f2616].map(c => new THREE.Color(c)), pos = [], col = [];
  const quad = (a, b, c, d, k) => { pos.push(...a, ...b, ...c, ...a, ...c, ...d); for (let i = 0; i < 6; i++) col.push(k.r, k.g, k.b); };
  const flip = v => [-v[0], v[1], v[2]];
  for (let i = 0; i < S.length - 1; i++) { const A = ring(S[i]), B = ring(S[i + 1]); for (let j = 0; j < 5; j++) { quad(A[j], A[j + 1], B[j + 1], B[j], cols[j]); quad(flip(A[j]), flip(B[j]), flip(B[j + 1]), flip(A[j + 1]), cols[j]); } }
  const T = ring(S[0]); for (let j = 0; j < 5; j++) quad(T[j], flip(T[j]), flip(T[j + 1]), T[j + 1], cols[j]);
  const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); hg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); hg.computeVertexNormals();
  add(ship, hg, M(0xffffff, { vertexColors: true, side: THREE.DoubleSide }));
  const ds = new THREE.Shape(); S.forEach(([z, w], i) => ds[i ? 'lineTo' : 'moveTo'](w, z)); [...S].reverse().forEach(([z, w]) => ds.lineTo(-w, z));
  const dk = add(ship, new THREE.ShapeGeometry(ds), M(0xc79a63, { side: THREE.DoubleSide }), 0, 1.35); dk.rotation.x = Math.PI / 2;
  for (let x = -2; x <= 2; x += .5) add(ship, box(.04, .02, 8), M(0x8d6236), x * .85, 1.37, .5);
  const wood = M(0x5d3a20);
  add(ship, cyl(.16, .24, 8, 7), wood, 0, 4.6, -1.4); const yard = add(ship, cyl(.1, .1, 6.2, 6), wood, 0, 7.6, -1.5); yard.rotation.z = Math.PI / 2;
  const bs = add(ship, cyl(.08, .15, 4.2, 6), wood, 0, 3.7, -8.4); bs.rotation.x = -1.2;
  // 帆（しま模様）
  const cv = document.createElement('canvas'); cv.width = 224; cv.height = 64; const x2 = cv.getContext('2d'); for (let i = 0; i < 7; i++) { x2.fillStyle = i % 2 ? '#c8372c' : '#fff1d6'; x2.fillRect(i * 32, 0, 32, 64); }
  const st = new THREE.CanvasTexture(cv); st.colorSpace = THREE.SRGBColorSpace;
  const sg = new THREE.PlaneGeometry(5.6, 4.7, 12, 8), sail = add(ship, sg, new THREE.MeshLambertMaterial({ map: st, side: THREE.DoubleSide, emissive: 0x40261a }), 0, 0, -1.6), base = sg.attributes.position.array.slice();
  const flag = add(ship, new THREE.PlaneGeometry(1.5, .7, 6, 1), new THREE.MeshLambertMaterial({ color: 0xffc53d, side: THREE.DoubleSide, emissive: 0x553300 }), 0, 8.9, -1.4), fb = flag.geometry.attributes.position.array.slice();
  // 船長
  const cap = new THREE.Group(); cap.position.set(0, 1.35, 5.1); ship.add(cap);
  add(cap, cyl(.3, .42, 1, 8), M(0x23466e), 0, .6); add(cap, new THREE.IcosahedronGeometry(.34, 1), M(0xf2bd91), 0, 1.36); add(cap, cyl(.52, .46, .16, 10), M(0xfff4df), 0, 1.62); add(cap, cyl(.36, .4, .24, 10), M(0xfff4df), 0, 1.76);
  const wheel = add(ship, new THREE.TorusGeometry(.48, .07, 6, 12), wood, 0, 2.3, 4.45); for (let i = 0; i < 3; i++) add(wheel, box(1.25, .07, .07), wood).rotation.z = i * Math.PI / 3; add(ship, box(.16, 1, .16), wood, 0, 1.8, 4.35);
  // ランタン
  for (const s of [-1, 1]) { add(ship, cyl(.05, .05, 1), wood, s * 1.6, 3.1, 6); add(ship, box(.3, .4, .3), new THREE.MeshBasicMaterial({ color: 0xffd98a }), s * 1.6, 3.75, 6); const g = glow(0xff9c3a, 2.6); g.position.set(s * 1.6, 3.75, 6); ship.add(g); }
  const crates = []; for (let k = 0; k < 12; k++) { const c = crate(); c.position.set(((k % 4) - 1.5) * .95, 1.78, 3.35 - Math.floor(k / 4) * .98); c.rotation.y = (k * 7 % 5 - 2) * .04; ship.add(c); crates.push(c); }
  ship.rotation.order = 'YXZ';
  return {
    ship, crates, wheel,
    pose(t, fold, gust, lean) {
      const p = sg.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const X = base[i * 3], v = .5 - base[i * 3 + 1] / 4.7, u = X / 5.6, open = 1 - fold;
        p.setXYZ(i, X * (1 - .1 * v * open), 7.5 - v * (4.7 * open + .45), -Math.cos(u * Math.PI) * Math.sin(Math.min(1, v * 1.15) * Math.PI * .85) * (1.5 * open + .25) + Math.sin(t * 17 + v * 7 + u * 5) * (.05 + gust * .28) * v * open);
      }
      p.needsUpdate = true; sg.computeVertexNormals();
      const q = flag.geometry.attributes.position; for (let i = 0; i < q.count; i++) { const a = fb[i * 3] + .75; q.setXYZ(i, Math.sin(t * 9 - a * 3) * .2 * a, fb[i * 3 + 1], -a); } q.needsUpdate = true;
      wheel.rotation.z = -lean * 2.5; cap.rotation.z = -lean * .25;
    }
  };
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
export function floatCrate() {
  const g = new THREE.Group(), c = crate(1.9); g.add(c);
  const b = add(g, cyl(.35, .9, 22, 10), new THREE.MeshBasicMaterial({ color: 0xffc94d, transparent: true, opacity: .34, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), 0, 11); b.geometry.deleteAttribute('uv');
  const s = glow(0xffb52e, 9); s.position.y = 1; g.add(s); g.userData.box = c; return g;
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
