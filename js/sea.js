// 海と空：同じ波の式を、見た目（シェーダー）と乗り物の動き（JS）の両方で使う
import * as THREE from 'three';

// 基本の波 [向きx, 向きz, 波長, 高さ, 速さ]（手前=+z へ進んでくる）
const BASE = [[.1, 1, 120, 5, 9], [-.35, .94, 67, 1.5, 8], [.6, .8, 37, .62, 7], [-.8, .6, 21, .3, 5], [.3, .95, 12, .13, 4]]
  .map(([x, z, L, A, c]) => { const n = Math.hypot(x, z), k = 2 * Math.PI / L; return { kx: x / n * k, kz: z / n * k, A, w: c * k, k }; });

export const sea = {
  t: 0, amp: 1,
  ev: [0, 1, 2].map(() => ({ on: false, dx: 0, dz: 1, off: 0, A: 0, s: 20 })), // 大きめの波・大波
  at(x, z) { // 高さと傾き
    let h = 0, gx = 0, gz = 0;
    BASE.forEach((b, i) => {
      const th = b.kx * x + b.kz * z - b.w * this.t, A = b.A * this.amp, c = Math.cos(th), s = Math.sin(th);
      let d;
      if (i < 2) { const e = 2 * Math.exp(s - 1); h += A * (e - 1); d = A * c * e; } else { h += A * s; d = A * c; }
      gx += d * b.kx; gz += d * b.kz;
    });
    for (const e of this.ev) if (e.on) {
      const s = x * e.dx + z * e.dz - e.off, g = e.A * Math.exp(-s * s / (2 * e.s * e.s)), d = -s / (e.s * e.s) * g;
      h += g; gx += d * e.dx; gz += d * e.dz;
    }
    return { h, gx, gz };
  },
  crest(x, z, vx, vz) { // いちばん大きな波のてっぺんまで／てっぺんから、の秒数
    const b = BASE[0], T = 2 * Math.PI, th = b.kx * x + b.kz * z - b.w * this.t;
    const r = Math.max(.3, b.w - (b.kx * vx + b.kz * vz)), a = (((th - Math.PI / 2) % T) + T) % T;
    return { to: a / r, since: (T - a) / r };
  }
};

function noiseTex() { // くり返せるノイズ（RG=こまかい波の傾き, B=あわ, A=雲）
  const N = 256, grid = (p, seed) => {
    let s = seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, g = Array.from({ length: p * p }, r);
    return (x, y) => {
      const X = x * p / N, Y = y * p / N, i = Math.floor(X), j = Math.floor(Y), f = t => t * t * (3 - 2 * t), u = f(X - i), v = f(Y - j);
      const q = (a, b) => g[(b % p) * p + a % p];
      return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v;
    };
  };
  const fbm = (base, seed) => { const o = [0, 1, 2, 3, 4].map(i => grid(base << i, seed + i * 97)); return (x, y) => o.reduce((a, f, i) => a + f(x, y) * .5 ** (i + 1), 0) / .97; };
  const a = fbm(8, 11), c = fbm(4, 77), H = new Float32Array(N * N), D = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) H[y * N + x] = a(x, y);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, dx = H[y * N + (x + 1) % N] - H[y * N + (x + N - 1) % N], dy = H[((y + 1) % N) * N + x] - H[((y + N - 1) % N) * N + x];
    D[i * 4] = 128 + dx * 900; D[i * 4 + 1] = 128 + dy * 900; D[i * 4 + 2] = H[i] * 255; D[i * 4 + 3] = c(x, y) * 255;
  }
  for (let i = 0; i < D.length; i++) D[i] = Math.max(0, Math.min(255, D[i]));
  const t = new THREE.DataTexture(D, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}

const U = {
  W: { value: BASE.map(() => new THREE.Vector4()) }, E: { value: [0, 1, 2].map(() => new THREE.Vector4()) }, Es: { value: [20, 20, 20] },
  org: { value: new THREE.Vector2() }, nz: { value: noiseTex() }, t: { value: 0 }, storm: { value: 0 }, flash: { value: 0 }, amp: { value: 1 },
  cam: { value: new THREE.Vector3() }, tile: { value: new THREE.Vector2() }
};
export const env = U;

const SKY = `
uniform float storm, flash;
vec3 sky(vec3 d){
  float y=max(d.y,0.), s=max(dot(normalize(vec3(d.x,.0001,d.z)),normalize(vec3(.16,0.,-1.))),0.);
  float az=s*s*s;
  vec3 hor=mix(vec3(.55,.45,.52),vec3(1.,.67,.34),az), mid=mix(vec3(.31,.33,.45),vec3(.74,.41,.38),az*.8), top=vec3(.10,.17,.28);
  vec3 h2=mix(vec3(.30,.38,.42),vec3(.66,.60,.48),az), m2=vec3(.17,.23,.28), t2=vec3(.05,.08,.12);
  hor=mix(hor,h2,storm); mid=mix(mid,m2,storm); top=mix(top,t2,storm);
  vec3 c=mix(hor,mid,smoothstep(0.,.2,y)); c=mix(c,top,smoothstep(.12,.62,y));
  c+=vec3(1.,.55,.2)*pow(s,40.)*exp(-y*16.)*.55*(1.-storm*.8);
  return c+flash*vec3(.45,.5,.6);
}`;

const WAVE = `
uniform vec4 W[5]; uniform vec4 E[3]; uniform float Es[3];
vec3 wave(vec2 p){
  vec3 r=vec3(0.);
  for(int i=0;i<5;i++){ float th=dot(W[i].xy,p)+W[i].z, c=cos(th), s=sin(th), d;
    if(i<2){ float e=2.*exp(s-1.); r.x+=W[i].w*(e-1.); d=W[i].w*c*e; } else { r.x+=W[i].w*s; d=W[i].w*c; }
    r.yz+=d*W[i].xy; }
  for(int i=0;i<3;i++){ float s=dot(E[i].xy,p)-E[i].z, g=E[i].w*exp(-s*s/(2.*Es[i]*Es[i])); r.x+=g; r.yz-=s/(Es[i]*Es[i])*g*E[i].xy; }
  return r;
}`;

export function buildSea(scene) {
  // 船の近くほど細かい網目
  const N = 210, R = 1000, g = new THREE.PlaneGeometry(2, 2, N, N), p = g.attributes.position, f = u => Math.sign(u) * (Math.abs(u) ** 2.3 * .97 + Math.abs(u) * .03) * R;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, f(p.getX(i)), 0, f(-p.getY(i)));
  const water = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: WAVE + `varying vec2 vp; varying float vh; uniform vec2 org;
      void main(){ vp=position.xz; vec3 w=wave(vp); vh=w.x; gl_Position=projectionMatrix*viewMatrix*vec4(vp.x+org.x,w.x,vp.y+org.y,1.); }`,
    fragmentShader: 'precision highp float;' + WAVE + SKY + `
      varying vec2 vp; varying float vh; uniform vec2 org,tile; uniform vec3 cam; uniform sampler2D nz; uniform float t,amp;
      void main(){
        vec3 w=wave(vp); vec3 P=vec3(vp.x+org.x,w.x,vp.y+org.y); vec3 V=cam-P; float D=length(V); V/=D;
        vec2 q=(vp+tile)/512.;
        vec4 a=texture2D(nz,q*18.+vec2(t*.05,t*.09)), b=texture2D(nz,q*7.+vec2(-t*.02,t*.035)), c=texture2D(nz,q*46.+vec2(.0,t*.16));
        float near=exp(-D*.012);
        vec2 dn=((a.rg-.502)*.55+(b.rg-.502)*.6)*(.35+.65*near)+(c.rg-.502)*.35*near;
        vec3 N=normalize(vec3(-w.y-dn.x,1.,-w.z-dn.y));
        float nv=max(dot(N,V),0.), fr=.03+.72*pow(1.-nv,4.);
        vec3 Rf=reflect(-V,N); Rf.y=abs(Rf.y);
        vec3 sun=normalize(vec3(.16,.17,-1.));
        float hh=clamp((w.x/(5.*amp+.5)+.35)*.75,0.,1.);
        vec3 deep=mix(vec3(.035,.17,.23),vec3(.03,.11,.15),storm), lit=mix(vec3(.10,.50,.47),vec3(.12,.40,.40),storm);
        float back=pow(max(dot(-V,normalize(vec3(sun.x,0.,sun.z))),0.),2.);
        vec3 col=mix(deep,lit,hh*hh*(.35+.6*back)*(.45+.55*max(0.,w.z*2.2+.35)));
        col=mix(col,sky(Rf),fr);
        float sp=pow(max(dot(Rf,sun),0.),70.); col+=vec3(1.,.72,.42)*sp*(1.1-storm*.85);
        // 白波：てっぺん付近と、流れるすじ
        float n=b.b*.55+a.b*.45, st=length(w.yz);
        float cr=smoothstep(.56,1.05,hh+(n-.5)*1.15+st*.35-.12);
        float streak=smoothstep(.60,.74,texture2D(nz,vec2(q.x*16.,q.y*5.)+vec2(0.,t*.02)).b)*.28*smoothstep(.1,.7,hh);
        float bw=0.; for(int i=0;i<3;i++){ float s=dot(E[i].xy,vp)-E[i].z; bw+=step(4.,E[i].w)*smoothstep(-Es[i]*.12,Es[i]*.08,s+(n-.5)*Es[i]*.5)*(1.-smoothstep(Es[i]*.08,Es[i]*.62,s+(a.b-.5)*Es[i]*1.3)); }
        float foam=clamp(max(cr*.85,bw*.68)+streak,0.,1.)*(.55+.45*a.b+.15);
        vec3 fc=mix(vec3(1.,.90,.80),vec3(.80,.87,.88),storm*.8+.1);
        col=mix(col,fc,clamp(foam,0.,.95));
        col+=flash*vec3(.12,.15,.2);
        vec3 hz=sky(normalize(vec3(-V.x,.015,-V.z)));
        col=mix(col,hz,1.-exp(-pow(D*mix(.0021,.0027,storm),1.6)));
        gl_FragColor=vec4(col,1.);
      }`
  }));
  water.frustumCulled = false; scene.add(water);

  const dome = new THREE.Mesh(new THREE.SphereGeometry(1300, 32, 20), new THREE.ShaderMaterial({
    uniforms: U, side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'precision highp float;' + SKY + `varying vec3 d; uniform sampler2D nz; uniform float t;
      void main(){ vec3 v=normalize(d); vec3 c=sky(v);
        vec2 q=v.xz/(max(v.y,0.)+.16);
        float n=texture2D(nz,q*.055+t*.0015).a*.62+texture2D(nz,q*.16+t*.003).a*.38;
        float s=max(dot(normalize(v.xz),normalize(vec2(.16,-1.))),0.);
        float cl=smoothstep(mix(.47,.33,storm),mix(.70,.6,storm),n)*smoothstep(.02,.16,v.y);
        float edge=smoothstep(.75,.45,n);
        vec3 dark=mix(vec3(.17,.17,.26),vec3(.06,.085,.115),storm), rim=mix(vec3(.98,.55,.36),vec3(.30,.36,.38),storm)*(.35+.65*s*s);
        vec3 cc=mix(dark,rim,edge*(1.-smoothstep(.1,.6,v.y)*.75))+flash*vec3(.5,.55,.7)*(.4+n);
        gl_FragColor=vec4(mix(c,cc,cl*.9),1.); }`
  }));
  dome.frustumCulled = false; dome.renderOrder = -1; scene.add(dome);

  return (x, z, cam) => {
    BASE.forEach((b, i) => U.W.value[i].set(b.kx, b.kz, (b.kx * x + b.kz * z - b.w * sea.t) % (2 * Math.PI), b.A * sea.amp));
    sea.ev.forEach((e, i) => { U.E.value[i].set(e.dx, e.dz, e.off - (x * e.dx + z * e.dz), e.on ? e.A : 0); U.Es.value[i] = e.s; });
    U.org.value.set(x, z); U.tile.value.set(((x % 512) + 512) % 512, ((z % 512) + 512) % 512);
    U.t.value = sea.t % 2000; U.amp.value = sea.amp; U.cam.value.copy(cam.position); dome.position.copy(cam.position);
  };
}
