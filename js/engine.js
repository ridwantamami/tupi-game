/* TUPI engine — shared systems for every world.
   Loaded as a classic script after index.html exposes THREE + mergeGeometries on window. */
'use strict';
/* =====================================================================
   UTILITIES
   ===================================================================== */
const V3 = THREE.Vector3;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
const wrapAngle = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const rand = mulberry32(20261213);
const rr = (a, b) => a + rand() * (b - a);
function hash2(x, z) { const h = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return h - Math.floor(h); }
function vnoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash2(xi, zi), b = hash2(xi + 1, zi), c = hash2(xi, zi + 1), d = hash2(xi + 1, zi + 1);
  return lerp(lerp(a, b, u), lerp(c, d, u), v) * 2 - 1;
}
const fbm = (x, z) => vnoise(x, z) * 0.6 + vnoise(x * 2.1 + 5.3, z * 2.1 + 3.1) * 0.28 + vnoise(x * 4.3 + 11.7, z * 4.3 + 7.2) * 0.12;
const isTouch = /[?&]touch=1/.test(location.search) || matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !matchMedia('(any-pointer: fine)').matches);

/* =====================================================================
   LEVEL HOOKS (each world file calls setLevel(...))
   ===================================================================== */
let LV = null;
function baseHeight(x, z) { return LV.height(x, z); }
function ceilAt(x, z) { return LV.ceil ? LV.ceil(x, z) : Infinity; }
function gradAt(x, z) {
  const e = 0.35;
  return [(baseHeight(x + e, z) - baseHeight(x - e, z)) / (2 * e), (baseHeight(x, z + e) - baseHeight(x, z - e)) / (2 * e)];
}
const slopeAt = (x, z) => { const g = gradAt(x, z); return Math.hypot(g[0], g[1]); };

/* =====================================================================
   RENDERER / SCENE
   ===================================================================== */
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
document.getElementById('game').appendChild(renderer.domElement);

const scene = new THREE.Scene();
const FOG_COLOR = new THREE.Color('#c4e6f7');
scene.fog = new THREE.Fog(FOG_COLOR, 75, 240);
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 700);
const timeU = { value: 0 };

// Sky dome
const SUN_DIR = new V3(-0.42, 0.78, 0.46).normalize();
const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 32, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color('#2f8fe8') }, mid: { value: new THREE.Color('#8ccbf6') }, bot: { value: FOG_COLOR }, sunDir: { value: SUN_DIR } },
  vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 bot; uniform vec3 sunDir; varying vec3 vDir;
    void main(){ float h = vDir.y; vec3 c = mix(mid, top, pow(clamp(h,0.,1.), .55)); c = mix(bot, c, smoothstep(-.02, .22, h));
      float s = max(dot(normalize(vDir), sunDir), 0.); c += vec3(1.,.92,.75)*pow(s,600.)*3. + vec3(1.,.85,.6)*pow(s,10.)*.22;
      gl_FragColor = vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
}));
sky.renderOrder = -1;
scene.add(sky);

const hemi = new THREE.HemisphereLight('#d6efff', '#5f7d35', 1.15);
scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff0d2', 2.7);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 160 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05;
scene.add(sun, sun.target);

/* =====================================================================
   TEXTURES (procedural)
   ===================================================================== */
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const softTex = canvasTex(64, 64, (g, w) => {
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, w);
});
const waterTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#38b4d6'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 160; i++) {
    g.strokeStyle = `rgba(255,255,255,${0.08 + Math.random() * 0.18})`; g.lineWidth = 1 + Math.random() * 2;
    const x = Math.random() * w, y = Math.random() * h, l = 10 + Math.random() * 30;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 4, x + l, y); g.stroke();
  }
});
waterTex.wrapS = waterTex.wrapT = THREE.RepeatWrapping; waterTex.repeat.set(60, 60);
const fallTex = canvasTex(128, 256, (g, w, h) => {
  g.fillStyle = 'rgba(170,225,250,0.78)'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i++) {
    g.fillStyle = `rgba(255,255,255,${0.25 + Math.random() * 0.6})`;
    g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 20 + Math.random() * 80);
  }
});
fallTex.wrapS = fallTex.wrapT = THREE.RepeatWrapping;
const alertTex = canvasTex(64, 64, (g) => {
  g.font = 'bold 56px Fredoka, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 8; g.strokeStyle = '#7a1d00'; g.strokeText('!', 32, 34); g.fillStyle = '#ffdd33'; g.fillText('!', 32, 34);
});

/* =====================================================================
   STATIC PROP BATCH (merged into one mesh)
   ===================================================================== */
const batch = [];
let curBatch = batch;
const useBatch = (arr) => { curBatch = arr; };
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new V3(), _p = new V3();
function addGeo(geo, color, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0, jitter = 0.07) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  _e.set(rx, ry, rz); _q.setFromEuler(_e);
  _m.compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz));
  g.applyMatrix4(_m);
  if (g.attributes.uv) g.deleteAttribute('uv');
  const cnt = g.attributes.position.count, arr = new Float32Array(cnt * 3), col = new THREE.Color(color);
  for (let i = 0; i < cnt; i += 3) {
    const j = 1 + (rand() - 0.5) * jitter * 2;
    for (let k = 0; k < 3 && i + k < cnt; k++) { arr[(i + k) * 3] = col.r * j; arr[(i + k) * 3 + 1] = col.g * j; arr[(i + k) * 3 + 2] = col.b * j; }
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  curBatch.push(g);
}
function lumpy(r, seed, amt = 0.2, ws = 9, hs = 7) {
  const g = new THREE.SphereGeometry(r, ws, hs), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 1 + (vnoise(x * 2.1 / r + seed, z * 2.1 / r) * 0.6 + vnoise(y * 2.3 / r + seed * 1.7, x * 1.9 / r) * 0.4) * amt;
    p.setXYZ(i, x * k, y * k, z * k);
  }
  g.computeVertexNormals(); return g;
}
const G = {
  cyl: new THREE.CylinderGeometry(1, 1, 1, 10), cyl6: new THREE.CylinderGeometry(1, 1, 1, 6),
  cone: new THREE.ConeGeometry(1, 1, 9), box: new THREE.BoxGeometry(1, 1, 1),
  sph: new THREE.SphereGeometry(1, 10, 8), sphS: new THREE.SphereGeometry(1, 6, 4),
  rock: new THREE.IcosahedronGeometry(1, 1),
};
const colliders = [];
const STEP = 0.45;
function addBoxCol(cx, minY, cz, sx, sy, sz) { const c = { type: 'box', minX: cx - sx / 2, maxX: cx + sx / 2, minY, maxY: minY + sy, minZ: cz - sz / 2, maxZ: cz + sz / 2, active: true }; colliders.push(c); return c; }
function addCylCol(x, z, r, minY, maxY) { const c = { type: 'cyl', x, z, r, minY, maxY, active: true }; colliders.push(c); return c; }
const reserved = [];   // circles where random props are not allowed
const reserve = (x, z, r) => reserved.push({ x, z, r });

const LEAF = ['#4f9e2e', '#5cb336', '#3f8a2a', '#6cc23c', '#7fcf45'];
const PINE = ['#2f7a45', '#2a6b3d', '#3a8a50', '#25603a'];
function addOak(x, z, s = 1, collide = true) {
  const y = baseHeight(x, z) - 0.2;
  const th = 3.2 * s;
  addGeo(G.cyl, '#7a4b2a', x, y + th / 2, z, 0.42 * s, th, 0.42 * s, 0, rand() * 6, 0, 0.05);
  addGeo(G.cyl, '#6d4225', x, y + 0.3, z, 0.62 * s, 0.6, 0.62 * s);
  // branches
  for (let b = 0; b < 3; b++) {
    const a = rand() * Math.PI * 2;
    addGeo(G.cyl, '#7a4b2a', x + Math.sin(a) * 0.6 * s, y + th * 0.82, z + Math.cos(a) * 0.6 * s, 0.13 * s, 1.6 * s, 0.13 * s, Math.cos(a) * 0.8, 0, -Math.sin(a) * 0.8);
  }
  const blobs = 5 + Math.floor(rand() * 3);
  for (let b = 0; b < blobs; b++) {
    const a = (b / blobs) * Math.PI * 2 + rand(), r = (b === 0 ? 0 : rr(1.1, 1.9)) * s;
    const bs = (b === 0 ? 2.2 : rr(1.3, 1.8)) * s;
    addGeo(lumpy(1, rand() * 50, 0.22), LEAF[Math.floor(rand() * LEAF.length)], x + Math.sin(a) * r, y + th + (b === 0 ? 1.0 : rr(-0.2, 0.9)) * s, z + Math.cos(a) * r, bs, bs * 0.85, bs, 0, 0, 0, 0.1);
  }
  if (collide) addCylCol(x, z, 0.5 * s, y, y + th + 2);
}
function addPine(x, z, s = 1, collide = true) {
  const y = baseHeight(x, z) - 0.2;
  addGeo(G.cyl6, '#6b4428', x, y + 0.8 * s, z, 0.28 * s, 1.6 * s, 0.28 * s);
  const col = PINE[Math.floor(rand() * PINE.length)];
  for (let i = 0; i < 4; i++) {
    const r = (2.0 - i * 0.42) * s, h = (2.2 - i * 0.2) * s;
    addGeo(G.cone, col, x, y + (1.6 + i * 1.25) * s + h / 2, z, r, h, r, 0, rand() * 6, 0, 0.1);
  }
  if (collide) addCylCol(x, z, 0.4 * s, y, y + 7 * s);
}
function addRock(x, z, s = 1, collide = true, color) {
  const y = baseHeight(x, z);
  const col = color || ['#9a948a', '#8a847a', '#a8a196', '#958c80'][Math.floor(rand() * 4)];
  const sy = s * rr(0.55, 0.85);
  addGeo(lumpy(1, rand() * 40, 0.25, 8, 6), col, x, y + sy * 0.35, z, s * rr(1, 1.3), sy, s, 0, rand() * 6, 0, 0.12);
  if (rand() < 0.6) addGeo(lumpy(1, rand() * 40, 0.3, 7, 5), '#6aa83a', x, y + sy * 0.95, z, s * 0.75, sy * 0.25, s * 0.7, 0, rand() * 6, 0, 0.1);
  if (collide) addCylCol(x, z, s * 0.95, y - 1, y + sy * 1.05);
}
function addBush(x, z, s = 1) {
  const y = baseHeight(x, z);
  for (let i = 0; i < 3; i++) {
    const a = rand() * 6.28;
    addGeo(lumpy(1, rand() * 30, 0.2, 8, 6), LEAF[Math.floor(rand() * LEAF.length)], x + Math.sin(a) * 0.5 * s, y + 0.45 * s, z + Math.cos(a) * 0.5 * s, 0.8 * s, 0.7 * s, 0.8 * s, 0, 0, 0, 0.1);
  }
}
function addFlower(x, z) {
  const y = baseHeight(x, z);
  const col = ['#ffffff', '#ffe14d', '#ff8fb8', '#c69cff', '#ff6b5a'][Math.floor(rand() * 5)];
  addGeo(G.cyl6, '#3f8a2a', x, y + 0.15, z, 0.02, 0.3, 0.02);
  addGeo(G.sphS, col, x, y + 0.32, z, 0.09, 0.06, 0.09);
  addGeo(G.sphS, '#ffcc33', x, y + 0.345, z, 0.035, 0.03, 0.035);
}
function addMushroom(x, z, s = 1) {
  const y = baseHeight(x, z);
  addGeo(G.cyl, '#f3e6cf', x, y + 0.18 * s, z, 0.07 * s, 0.36 * s, 0.07 * s);
  addGeo(G.sph, '#d9442f', x, y + 0.36 * s, z, 0.22 * s, 0.13 * s, 0.22 * s);
  for (let i = 0; i < 3; i++) { const a = rand() * 6.28; addGeo(G.sphS, '#ffffff', x + Math.sin(a) * 0.12 * s, y + 0.43 * s, z + Math.cos(a) * 0.12 * s, 0.035 * s, 0.02 * s, 0.035 * s); }
}
function addStump(x, z, r, top, bottom) {
  const h = top - bottom;
  addGeo(G.cyl, '#7a4b2a', x, bottom + h / 2, z, r, h, r, 0, 0, 0, 0.06);
  addGeo(G.cyl, '#d9b07a', x, top + 0.01, z, r * 0.88, 0.04, r * 0.88);
  addGeo(G.cyl, '#b98d5a', x, top + 0.025, z, r * 0.5, 0.03, r * 0.5);
  addGeo(lumpy(1, rand() * 9, 0.3, 7, 5), '#5fae35', x + r * 0.5, top + 0.05, z - r * 0.3, r * 0.35, 0.12, r * 0.3);
  return addCylCol(x, z, r, bottom, top);
}
function addStoneBlock(cx, minY, cz, sx, sy, sz, moss = true, color, collide = true) {
  const col = color || ['#b0aa9c', '#a39d90', '#968f83', '#bab4a6'][Math.floor(rand() * 4)];
  addGeo(G.box, col, cx, minY + sy / 2, cz, sx, sy, sz, 0, 0, 0, 0.08);
  if (moss) addGeo(G.box, '#5f9e37', cx, minY + sy + 0.04, cz, sx * 1.02, 0.1, sz * 1.02, 0, 0, 0, 0.12);
  return collide ? addBoxCol(cx, minY, cz, sx, sy + (moss ? 0.08 : 0), sz) : null;
}

const propMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 });
const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
function flushBatch(arr = batch, mat = propMat, shadows = true) {
  if (!arr.length) return null;
  const m = new THREE.Mesh(mergeGeometries(arr), mat);
  m.castShadow = m.receiveShadow = shadows; scene.add(m); arr.length = 0; return m;
}
let grassMesh = null;

/* =====================================================================
   PARTICLES
   ===================================================================== */
const particles = [];
for (let i = 0; i < 260; i++) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, transparent: true, depthWrite: false }));
  s.visible = false; scene.add(s);
  particles.push({ s, alive: false, vel: new V3(), life: 0, max: 1, size: 1, grow: 0, grav: 0, drag: 0 });
}
let pIdx = 0;
function emit(pos, { color = '#ffffff', vel = [0, 0, 0], spread = 1, life = 0.6, size = 0.4, grow = 0.5, grav = 0, additive = false, opacity = 1, drag = 1.5 } = {}) {
  const p = particles[pIdx]; pIdx = (pIdx + 1) % particles.length;
  p.alive = true; p.life = p.max = life * rr(0.75, 1.25); p.size = size * rr(0.8, 1.2); p.grow = grow; p.grav = grav; p.drag = drag; p.op = opacity;
  p.s.position.copy(pos);
  p.vel.set(vel[0] + rr(-1, 1) * spread, vel[1] + rr(-1, 1) * spread, vel[2] + rr(-1, 1) * spread);
  p.s.material.color.set(color);
  p.s.material.blending = additive ? THREE.AdditiveBlending : THREE.NormalBlending;
  p.s.visible = true; p.s.scale.setScalar(p.size);
}
function burst(pos, n, opts) { for (let i = 0; i < n; i++) emit(pos, opts); }
function updateParticles(dt) {
  for (const p of particles) {
    if (!p.alive) continue;
    p.life -= dt;
    if (p.life <= 0) { p.alive = false; p.s.visible = false; continue; }
    p.vel.y -= p.grav * dt;
    p.vel.multiplyScalar(Math.max(0, 1 - p.drag * dt));
    p.s.position.addScaledVector(p.vel, dt);
    const t = 1 - p.life / p.max;
    p.s.scale.setScalar(p.size * (1 + p.grow * t));
    p.s.material.opacity = p.op * (t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85);
  }
}
// floating light motes
const motes = (() => {
  const N = 180, g = new THREE.BufferGeometry(), arr = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { arr[i * 3] = rr(-25, 25); arr[i * 3 + 1] = rr(0, 8); arr[i * 3 + 2] = rr(-25, 25); }
  g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  const m = new THREE.Points(g, new THREE.PointsMaterial({ map: softTex, color: '#fff6b0', size: 0.22, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(m); return m;
})();

/* =====================================================================
   CHARACTER MODELS
   ===================================================================== */
function makeAcornMesh(scale = 1) {
  const m = new THREE.Mesh(ACORN_G, ACORN_M);
  m.scale.setScalar(scale);
  return m;
}
var ACORN_G, ACORN_M;
function initAcornAssets() {
  const part = (geo, color, x, y, z, sx, sy, sz) => {
    geo.scale(sx, sy, sz); geo.translate(x, y, z);
    const c = new THREE.Color(color), n = geo.attributes.position.count, arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
    geo.setAttribute('color', new THREE.BufferAttribute(arr, 3)); return geo;
  };
  ACORN_G = mergeGeometries([
    part(new THREE.SphereGeometry(0.2, 16, 12), '#f0a43a', 0, 0, 0, 0.9, 1.12, 0.9),
    part(new THREE.SphereGeometry(0.21, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), '#6b3c18', 0, 0.11, 0, 1.05, 0.62, 1.05),
    part(new THREE.CylinderGeometry(0.025, 0.03, 0.12, 6), '#6b3c18', 0, 0.27, 0, 1, 1, 1),
    part(new THREE.SphereGeometry(0.06, 8, 6), '#ffe7a8', -0.08, -0.02, 0.12, 0.5, 1, 0.4),
  ]);
  ACORN_M = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, emissive: '#8a4200', emissiveIntensity: 0.4 });
}

function makeSquirrel() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const fur = new THREE.MeshPhysicalMaterial({ color: '#e9762c', roughness: 0.78, sheen: 1, sheenColor: new THREE.Color('#ffc58a'), sheenRoughness: 0.45 });
  const cream = new THREE.MeshPhysicalMaterial({ color: '#f8dcae', roughness: 0.8, sheen: 1, sheenColor: new THREE.Color('#fff4de'), sheenRoughness: 0.5 });
  const dark = new THREE.MeshStandardMaterial({ color: '#6e3b1d', roughness: 0.7 });
  const red = new THREE.MeshStandardMaterial({ color: '#e3352b', roughness: 0.65 });
  const white = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.25 });
  const pupil = new THREE.MeshStandardMaterial({ color: '#2e1408', roughness: 0.15 });
  const pink = new THREE.MeshStandardMaterial({ color: '#f4a0a6', roughness: 0.7 });
  const mouthM = new THREE.MeshStandardMaterial({ color: '#8e2b2b', roughness: 0.6 });
  const S = (r, w = 22, h = 16) => new THREE.SphereGeometry(r, w, h);
  const mk = (geo, mat, parent, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; parent.add(m); return m; };
  // torso
  mk(S(0.32), fur, body, 0, 0.58, 0, 1, 1.12, 0.92);
  mk(S(0.26), cream, body, 0, 0.55, 0.13, 0.85, 1.0, 0.62);
  for (const s of [-1, 1]) mk(S(0.16), fur, body, s * 0.15, 0.36, -0.02, 1, 1, 1.1);
  // head
  const head = new THREE.Group(); head.position.set(0, 1.03, 0.03); body.add(head);
  mk(S(0.37, 28, 20), fur, head, 0, 0, 0, 1.06, 0.95, 0.95);
  mk(S(0.22), cream, head, 0, -0.09, 0.19, 1.38, 0.86, 0.86);
  for (const s of [-1, 1]) {
    mk(S(0.13), cream, head, s * 0.135, 0.05, 0.245, 1, 1.12, 0.6);
    mk(S(0.105), white, head, s * 0.135, 0.06, 0.29, 0.85, 1.1, 0.55);
    mk(S(0.062), pupil, head, s * 0.135, 0.06, 0.335, 1, 1.1, 0.5);
    mk(S(0.022), white, head, s * 0.115 + 0.01, 0.095, 0.362);
    const brow = mk(new THREE.TorusGeometry(0.075, 0.016, 6, 14, Math.PI * 0.62), dark, head, s * 0.14, 0.15, 0.315); brow.rotation.z = Math.PI * 0.19 - s * 0.12; brow.scale.set(1, 0.85, 1);
    const ear = mk(new THREE.ConeGeometry(0.11, 0.27, 12), fur, head, s * 0.22, 0.31, -0.03); ear.rotation.z = -s * 0.35;
    const inner = mk(new THREE.ConeGeometry(0.065, 0.17, 10), pink, head, s * 0.215, 0.29, 0.01); inner.rotation.z = -s * 0.35;
  }
  const tuft = mk(new THREE.ConeGeometry(0.05, 0.16, 6), fur, head, 0.02, 0.37, 0.06); tuft.rotation.z = -0.3; tuft.rotation.x = 0.4;
  const tuft2 = mk(new THREE.ConeGeometry(0.04, 0.13, 6), fur, head, -0.05, 0.355, 0.05); tuft2.rotation.z = 0.4; tuft2.rotation.x = 0.3;
  mk(S(0.045), dark, head, 0, -0.03, 0.39, 1.25, 0.9, 1);
  mk(S(0.075), mouthM, head, 0, -0.155, 0.345, 1.45, 0.62, 0.55);
  mk(new THREE.BoxGeometry(0.075, 0.06, 0.02), white, head, 0, -0.115, 0.385);
  // bandana
  const band = mk(new THREE.TorusGeometry(0.2, 0.055, 8, 22), red, body, 0, 0.82, 0.02, 1, 1, 1); band.rotation.x = Math.PI / 2;
  const tri = mk(new THREE.ConeGeometry(0.16, 0.27, 3), red, body, 0, 0.71, 0.2, 1, 1, 0.35); tri.rotation.x = Math.PI; tri.rotation.y = Math.PI;
  const knot = mk(S(0.06), red, body, 0.2, 0.84, -0.06);
  // arms
  const arms = [], legs = [];
  for (const s of [-1, 1]) {
    const a = new THREE.Group(); a.position.set(s * 0.27, 0.74, 0.06); body.add(a);
    mk(new THREE.CapsuleGeometry(0.07, 0.15, 4, 10), fur, a, 0, -0.13, 0);
    mk(S(0.075), dark, a, 0, -0.26, 0.02);
    arms.push(a);
    const l = new THREE.Group(); l.position.set(s * 0.15, 0.3, 0.0); body.add(l);
    mk(new THREE.CapsuleGeometry(0.09, 0.1, 4, 10), fur, l, 0, -0.1, 0);
    mk(S(0.1), dark, l, 0, -0.245, 0.07, 1, 0.55, 1.55);
    legs.push(l);
  }
  // tail: chain of spheres along a curl
  const tail = new THREE.Group(); tail.position.set(0, 0.42, -0.26); tail.scale.setScalar(0.9); body.add(tail);
  const curve = new THREE.CatmullRomCurve3([new V3(0, 0, 0), new V3(0, 0.1, -0.28), new V3(0, 0.45, -0.5), new V3(0, 0.88, -0.5), new V3(0, 1.15, -0.28), new V3(0, 1.2, 0.0), new V3(0, 1.04, 0.1)]);
  const center = new V3(0, 0.78, -0.18);
  {
    const SEG = 56, RAD = 20, frames = curve.computeFrenetFrames(SEG, false);
    const pos = [], col = [], idx = [];
    const cFur = new THREE.Color('#e9762c'), cCream = new THREE.Color('#fbe6c2'), tc = new THREE.Color();
    const rAt = (t) => t < 0.42 ? lerp(0.11, 0.31, Math.sin(t / 0.42 * Math.PI / 2)) : lerp(0.31, 0.2, (t - 0.42) / 0.58);
    for (let i = 0; i <= SEG; i++) {
      const t = i / SEG, p = curve.getPointAt(t), Nn = frames.normals[i], Bn = frames.binormals[i], r = rAt(t);
      const toC = center.clone().sub(p).normalize();
      for (let j = 0; j <= RAD; j++) {
        const a = j / RAD * Math.PI * 2;
        const dir = Nn.clone().multiplyScalar(Math.cos(a)).addScaledVector(Bn, Math.sin(a));
        const fl = 1 + 0.07 * Math.sin(a * 7 + t * 46) + 0.045 * Math.sin(a * 3 - t * 27);
        pos.push(p.x + dir.x * r * fl, p.y + dir.y * r * fl, p.z + dir.z * r * fl);
        const inner = smoothstep(0.05, 0.6, dir.dot(toC)) * smoothstep(0.22, 0.45, t);
        tc.copy(cFur).lerp(cCream, Math.max(inner, smoothstep(0.9, 1, t)));
        col.push(tc.r, tc.g, tc.b);
      }
    }
    for (let i = 0; i < SEG; i++) for (let j = 0; j < RAD; j++) {
      const a = i * (RAD + 1) + j, b = a + RAD + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    tg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    tg.setIndex(idx); tg.computeVertexNormals();
    const tailMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.82, sheen: 1, sheenColor: new THREE.Color('#ffd7a8'), sheenRoughness: 0.45 });
    mk(tg, tailMat, tail);
    const tip = curve.getPointAt(1);
    mk(S(0.2, 16, 12), cream, tail, tip.x, tip.y, tip.z);
  }
  return { root, body, head, arms, legs, tail };
}

function makeBeetle(variant) {
  const cave = variant === 'cave', snow = variant === 'snow';
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const brown = new THREE.MeshStandardMaterial({ color: cave ? '#5a3f78' : snow ? '#4f7fb8' : '#8b552a', roughness: 0.5 });
  const light = new THREE.MeshStandardMaterial({ color: cave ? '#8f74b0' : snow ? '#a9c8e8' : '#c98d52', roughness: 0.7 });
  const leaf = snow ? new THREE.MeshStandardMaterial({ color: '#f6faff', roughness: 0.9 }) : cave ? new THREE.MeshStandardMaterial({ color: '#36e0c8', emissive: '#18a894', emissiveIntensity: 0.9, roughness: 0.5 }) : new THREE.MeshStandardMaterial({ color: '#5aa83a', roughness: 0.7 });
  const dark = new THREE.MeshStandardMaterial({ color: '#3a2212', roughness: 0.6 });
  const white = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.3 });
  const mk = (geo, mat, parent, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; parent.add(m); return m; };
  mk(new THREE.SphereGeometry(0.46, 20, 16), brown, body, 0, 0.5, 0, 1, 0.95, 1);
  mk(new THREE.SphereGeometry(0.3, 16, 12), light, body, 0, 0.42, 0.22, 1.2, 0.8, 0.7);
  const cap = mk(new THREE.SphereGeometry(0.4, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), leaf, body, 0, 0.78, -0.02, 1.15, 0.6, 1.15); cap.rotation.x = -0.15;
  mk(new THREE.CylinderGeometry(0.03, 0.04, 0.16, 6), dark, body, 0, 1.03, -0.05);
  const lf = mk(new THREE.SphereGeometry(0.12, 8, 6), leaf, body, 0.12, 1.08, -0.05, 1.4, 0.25, 0.7); lf.rotation.z = -0.4;
  for (const s of [-1, 1]) {
    mk(new THREE.SphereGeometry(0.11, 12, 10), white, body, s * 0.15, 0.6, 0.38, 0.9, 1, 0.6);
    mk(new THREE.SphereGeometry(0.055, 8, 8), dark, body, s * 0.13, 0.58, 0.44);
    const br = mk(new THREE.BoxGeometry(0.2, 0.05, 0.05), dark, body, s * 0.15, 0.72, 0.42); br.rotation.z = s * -0.45;
  }
  const mouth = mk(new THREE.BoxGeometry(0.16, 0.03, 0.03), dark, body, 0, 0.42, 0.47); mouth.rotation.z = 0.08;
  const feet = [];
  for (const s of [-1, 1]) feet.push(mk(new THREE.SphereGeometry(0.13, 10, 8), dark, root, s * 0.2, 0.07, 0.05, 1, 0.55, 1.4));
  const alert = new THREE.Sprite(new THREE.SpriteMaterial({ map: alertTex, transparent: true, depthWrite: false }));
  alert.position.y = 1.55; alert.scale.setScalar(0.7); alert.visible = false; root.add(alert);
  return { root, body, feet, alert };
}

initAcornAssets();

function makeSnowman() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const snow = new THREE.MeshStandardMaterial({ color: '#f4f8ff', roughness: 0.9 });
  const coal = new THREE.MeshStandardMaterial({ color: '#1f1d22', roughness: 0.6 });
  const carrot = new THREE.MeshStandardMaterial({ color: '#ff8a1f', roughness: 0.6 });
  const stick = new THREE.MeshStandardMaterial({ color: '#6b4426', roughness: 0.9 });
  const scarf = new THREE.MeshStandardMaterial({ color: '#2f7fd8', roughness: 0.8 });
  const mk = (geo, mat, parent, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; parent.add(m); return m; };
  mk(new THREE.SphereGeometry(0.62, 18, 14), snow, body, 0, 0.55, 0);
  mk(new THREE.SphereGeometry(0.45, 18, 14), snow, body, 0, 1.3, 0);
  const head = new THREE.Group(); head.position.y = 1.92; body.add(head);
  mk(new THREE.SphereGeometry(0.34, 18, 14), snow, head);
  mk(new THREE.TorusGeometry(0.3, 0.08, 8, 18), scarf, body, 0, 1.64, 0, 1, 1, 1).rotation.x = Math.PI / 2;
  mk(new THREE.BoxGeometry(0.14, 0.4, 0.05), scarf, body, 0.18, 1.45, 0.3).rotation.z = 0.2;
  const nose = mk(new THREE.ConeGeometry(0.06, 0.32, 8), carrot, head, 0, 0, 0.4); nose.rotation.x = Math.PI / 2;
  for (const s of [-1, 1]) {
    mk(new THREE.SphereGeometry(0.05, 8, 6), coal, head, s * 0.12, 0.1, 0.3);
    const br = mk(new THREE.BoxGeometry(0.15, 0.035, 0.035), coal, head, s * 0.12, 0.2, 0.29); br.rotation.z = s * -0.45;
  }
  for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.28; mk(new THREE.SphereGeometry(0.03, 6, 4), coal, head, Math.sin(a) * 0.2, -0.13 - Math.cos(a * 2) * 0.03, 0.29); }
  for (let i = 0; i < 3; i++) mk(new THREE.SphereGeometry(0.05, 8, 6), coal, body, 0, 1.15 + i * 0.17, 0.43 - Math.abs(i - 1) * 0.02);
  const arms = [];
  for (const s of [-1, 1]) {
    const a = new THREE.Group(); a.position.set(s * 0.4, 1.4, 0); body.add(a);
    const st = mk(new THREE.CylinderGeometry(0.03, 0.035, 0.8, 5), stick, a, s * 0.35, 0.15, 0); st.rotation.z = -s * 1.1;
    arms.push(a);
  }
  const ball = mk(new THREE.SphereGeometry(0.22, 12, 10), snow, arms[1], 0.72, 0.42, 0); ball.visible = false;
  const alert = new THREE.Sprite(new THREE.SpriteMaterial({ map: alertTex, transparent: true, depthWrite: false }));
  alert.position.y = 2.65; alert.scale.setScalar(0.7); alert.visible = false; root.add(alert);
  return { root, body, head, arms, ball, alert, feet: [] };
}

function makeIdol() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const st = new THREE.MeshStandardMaterial({ color: '#a8977a', roughness: 0.9 });
  const st2 = new THREE.MeshStandardMaterial({ color: '#8a7a60', roughness: 0.9 });
  const moss = new THREE.MeshStandardMaterial({ color: '#5f8f3a', roughness: 1 });
  const eye = new THREE.MeshBasicMaterial({ color: '#ff7a1a' });
  const orbM = new THREE.MeshBasicMaterial({ color: '#ffb347' });
  const mk = (geo, mat, parent, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };
  mk(new THREE.BoxGeometry(1.3, 0.5, 1.3), st2, body, 0, 0.25, 0);
  mk(new THREE.BoxGeometry(1.0, 1.0, 0.8), st, body, 0, 1.0, 0);
  mk(new THREE.BoxGeometry(1.05, 0.12, 0.85), moss, body, 0, 1.52, 0);
  const head = new THREE.Group(); head.position.y = 1.95; body.add(head);
  mk(new THREE.BoxGeometry(0.95, 0.8, 0.8), st, head);
  for (const s of [-1, 1]) {
    const ear = mk(new THREE.CylinderGeometry(0.26, 0.26, 0.12, 12), st2, head, s * 0.6, 0.1, 0); ear.rotation.z = Math.PI / 2;
    mk(new THREE.BoxGeometry(0.2, 0.12, 0.05), eye, head, s * 0.22, 0.08, 0.41);
    const br = mk(new THREE.BoxGeometry(0.3, 0.08, 0.08), st2, head, s * 0.22, 0.24, 0.41); br.rotation.z = s * -0.3;
  }
  mk(new THREE.BoxGeometry(0.55, 0.32, 0.2), st2, head, 0, -0.2, 0.42);
  mk(new THREE.BoxGeometry(0.45, 0.06, 0.05), eye, head, 0, -0.24, 0.53);
  const arms = [];
  for (const s of [-1, 1]) {
    const a = new THREE.Group(); a.position.set(s * 0.62, 1.35, 0); body.add(a);
    const up = mk(new THREE.BoxGeometry(0.3, 0.8, 0.3), st2, a, s * 0.12, 0.3, 0); up.rotation.z = -s * 0.25;
    arms.push(a);
  }
  const ball = mk(new THREE.SphereGeometry(0.22, 12, 10), orbM, arms[1], 0.25, 0.85, 0); ball.visible = false;
  const alert = new THREE.Sprite(new THREE.SpriteMaterial({ map: alertTex, transparent: true, depthWrite: false }));
  alert.position.y = 2.9; alert.scale.setScalar(0.7); alert.visible = false; root.add(alert);
  return { root, body, head, arms, ball, alert, feet: [] };
}

function makeFish() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const skin = new THREE.MeshStandardMaterial({ color: '#ff6a3d', roughness: 0.45 });
  const belly = new THREE.MeshStandardMaterial({ color: '#ffd9a0', roughness: 0.6 });
  const fin = new THREE.MeshStandardMaterial({ color: '#d93d6b', roughness: 0.5, side: THREE.DoubleSide });
  const white = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.3 });
  const dark = new THREE.MeshStandardMaterial({ color: '#1d1420', roughness: 0.4 });
  const mk = (geo, mat, parent, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; parent.add(m); return m; };
  mk(new THREE.SphereGeometry(0.42, 18, 14), skin, body, 0, 0, 0, 0.75, 0.85, 1.15);
  mk(new THREE.SphereGeometry(0.3, 14, 10), belly, body, 0, -0.14, 0.1, 0.7, 0.6, 1.0);
  const tailG = new THREE.ConeGeometry(0.3, 0.45, 4); tailG.rotateX(-Math.PI / 2);
  const tail = new THREE.Group(); tail.position.z = -0.45; body.add(tail);
  mk(tailG, fin, tail, 0, 0, -0.2, 0.25, 1.2, 1);
  const dor = mk(new THREE.ConeGeometry(0.16, 0.4, 4), fin, body, 0, 0.38, -0.05, 0.3, 1, 1.4); dor.rotation.x = -0.4;
  for (const s of [-1, 1]) {
    const pf = mk(new THREE.ConeGeometry(0.1, 0.28, 4), fin, body, s * 0.3, -0.1, 0.05, 0.3, 1, 1); pf.rotation.z = s * 1.9;
    mk(new THREE.SphereGeometry(0.11, 12, 10), white, body, s * 0.2, 0.12, 0.3, 0.8, 1, 0.8);
    mk(new THREE.SphereGeometry(0.055, 8, 8), dark, body, s * 0.22, 0.12, 0.38);
    const br = mk(new THREE.BoxGeometry(0.16, 0.04, 0.04), dark, body, s * 0.17, 0.25, 0.34); br.rotation.z = s * -0.5;
  }
  for (let i = 0; i < 4; i++) { const tth = mk(new THREE.ConeGeometry(0.03, 0.07, 4), white, body, -0.09 + i * 0.06, -0.06, 0.46); tth.rotation.x = Math.PI; }
  const alert = new THREE.Sprite(new THREE.SpriteMaterial({ map: alertTex, transparent: true, depthWrite: false }));
  alert.position.y = 0.9; alert.scale.setScalar(0.6); alert.visible = false; root.add(alert);
  return { root, body, tail, alert, feet: [] };
}

function makeBat(variant) {
  const owl = variant === 'owl';
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const fur = new THREE.MeshStandardMaterial({ color: owl ? '#e9eef4' : '#4b3566', roughness: 0.7 });
  const belly = new THREE.MeshStandardMaterial({ color: owl ? '#c3cfdb' : '#7a5f99', roughness: 0.8 });
  const wingM = new THREE.MeshStandardMaterial({ color: owl ? '#9fb2c6' : '#2f2245', roughness: 0.6, side: THREE.DoubleSide });
  const eyeM = new THREE.MeshBasicMaterial({ color: '#ffe14a' });
  const white = new THREE.MeshStandardMaterial({ color: '#ffffff' });
  const mk = (geo, mat, parent, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); parent.add(m); return m; };
  mk(new THREE.SphereGeometry(0.3, 16, 12), fur, body, 0, 0, 0, 1, 0.95, 1);
  mk(new THREE.SphereGeometry(0.2, 12, 10), belly, body, 0, -0.05, 0.14, 1, 1, 0.7);
  for (const s of [-1, 1]) {
    const ear = mk(new THREE.ConeGeometry(0.09, 0.24, 6), fur, body, s * 0.14, 0.3, -0.02); ear.rotation.z = -s * 0.3;
    mk(new THREE.SphereGeometry(0.06, 8, 6), eyeM, body, s * 0.1, 0.07, 0.26, 1, 0.8, 0.5);
    const fang = mk(new THREE.ConeGeometry(0.022, 0.07, 4), white, body, s * 0.05, -0.08, 0.28); fang.rotation.x = Math.PI;
  }
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.05); shape.lineTo(0.55, 0.28); shape.lineTo(0.95, 0.12); shape.lineTo(0.8, -0.08);
  shape.lineTo(0.62, 0.0); shape.lineTo(0.45, -0.14); shape.lineTo(0.28, -0.02); shape.lineTo(0.12, -0.12); shape.lineTo(0, -0.08);
  const wg = new THREE.ShapeGeometry(shape); wg.rotateX(-Math.PI / 2);
  const wl = new THREE.Group(), wr = new THREE.Group();
  wl.position.set(0.18, 0.04, 0); wr.position.set(-0.18, 0.04, 0);
  mk(wg, wingM, wl); const r = mk(wg, wingM, wr); r.scale.x = -1;
  body.add(wl, wr);
  const alert = new THREE.Sprite(new THREE.SpriteMaterial({ map: alertTex, transparent: true, depthWrite: false }));
  alert.position.y = 0.75; alert.scale.setScalar(0.6); alert.visible = false; root.add(alert);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: '#ffd23f', transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending }));
  glow.position.set(0, 0.07, 0.3); glow.scale.setScalar(0.5); body.add(glow);
  return { root, body, wl, wr, alert, feet: [] };
}

/* =====================================================================
   GAME OBJECTS: player, acorns, enemies, food, checkpoints, platforms
   ===================================================================== */
const tupi = makeSquirrel();
scene.add(tupi.root);
const blob = new THREE.Mesh(new THREE.CircleGeometry(0.55, 24), new THREE.MeshBasicMaterial({ map: softTex, color: '#000000', transparent: true, opacity: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
blob.rotation.x = -Math.PI / 2; blob.renderOrder = 1; scene.add(blob);

const P = {
  pos: new V3(), vel: new V3(), facing: Math.PI, onGround: true, groundCol: null,
  hearts: 3, maxHearts: 3, invuln: 0, knock: 0, attackT: 0, attackCd: 0, hitSet: new Set(),
  combo: 0, comboT: 0, lastPh: 0,
  jumps: 0, coyote: 0, jumpBuf: 0, canDouble: false, speedMul: 1, jumpMul: 1,
  acorns: 0, kills: 0, squash: 0, flip: 0, respawning: false, stepDust: 0, animT: 0,
};

// Progress shared between worlds (unlocked worlds, abilities, best stars)
const PROGRESS = Object.assign({ unlocked: ['forest'], abilities: {}, stars: {} }, (() => { try { return JSON.parse(localStorage.getItem('tupi-progress')) || {}; } catch { return {}; } })());
const saveProgress = () => { try { localStorage.setItem('tupi-progress', JSON.stringify(PROGRESS)); } catch { } };

// Acorns
const acorns = [];
function groundAt(x, z, yRef = 1e9, rad = 0.22) {
  let h = baseHeight(x, z), col = null;
  for (const c of colliders) {
    if (!c.active || c.maxY > yRef + STEP || c.maxY < h) continue;
    if (c.type === 'cyl') { const dx = x - c.x, dz = z - c.z; if (dx * dx + dz * dz < (c.r + rad) ** 2) { h = c.maxY; col = c; } }
    else if (x > c.minX - rad && x < c.maxX + rad && z > c.minZ - rad && z < c.maxZ + rad) { h = c.maxY; col = c; }
  }
  return { h, col };
}
const glowMatBase = new THREE.SpriteMaterial({ map: softTex, color: '#ffc94a', transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending });
function addAcorn(x, y, z, opts = {}) {
  const g = new THREE.Group();
  const m = makeAcornMesh(1.25); g.add(m);
  const glow = new THREE.Sprite(glowMatBase); glow.scale.setScalar(1.25); g.add(glow);
  g.position.set(x, y, z); scene.add(g);
  const a = { g, m, base: new V3(x, y, z), taken: false, phase: rand() * 6, attract: false, vel: opts.vel ? new V3(...opts.vel) : null, delay: opts.delay || 0 };
  acorns.push(a); return a;
}
const acornAtGround = (x, z, lift = 0.75) => addAcorn(x, groundAt(x, z).h + lift, z);

// Food & pickups (E)
const FOOD_TYPES = {
  berry: { name: 'Beri Merah', desc: '+1 nyawa' },
  walnut: { name: 'Kenari Emas', desc: 'Lompat Ganda' },
  honey: { name: 'Madu Hutan', desc: 'Lari lebih cepat' },
  mushroom: { name: 'Jamur Biru', desc: 'Lompat lebih tinggi' },
  glowshroom: { name: 'Jamur Cahaya', desc: '+1 nyawa' },
  crystal: { name: 'Kristal Cahaya', desc: 'kunci Pintu Gua' },
  pearl: { name: 'Mutiara Sungai', desc: 'kunci Gerbang Bendungan' },
  beacon: { verb: 'Nyalakan', name: 'Suar Api', desc: 'hangatkan Tupi & cairkan Gerbang Es' },
  cocoa: { name: 'Cokelat Panas', desc: 'kehangatan penuh' },
  shard: { name: 'Kepingan Matahari', desc: 'kunci Pintu Kuil' },
  golden: { name: 'Biji Ek Emas', desc: 'harta legendaris kuil!' },
};
const foods = [];
function addFood(type, x, z, yOverride) {
  const y = yOverride ?? groundAt(x, z).h;
  const g = new THREE.Group(); g.position.set(x, y, z);
  let glowCol = '#ffd24a';
  if (type === 'berry') {
    for (let i = 0; i < 3; i++) { const a = rand() * 6.28; addGeo(lumpy(1, rand() * 9, 0.2, 8, 6), LEAF[i % 5], x + Math.sin(a) * 0.45, y + 0.45, z + Math.cos(a) * 0.45, 0.75, 0.65, 0.75); }
    const bm = new THREE.MeshStandardMaterial({ color: '#e0203a', roughness: 0.25, emissive: '#600010', emissiveIntensity: 0.3 });
    for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), bm); const a = i / 6 * 6.28; b.position.set(Math.sin(a) * 0.55, 0.55 + (i % 2) * 0.3, Math.cos(a) * 0.55); b.castShadow = true; g.add(b); }
  } else if (type === 'walnut') {
    const m = new THREE.Mesh(lumpy(0.3, 3, 0.25, 18, 14), new THREE.MeshStandardMaterial({ color: '#ffd24a', metalness: 0.8, roughness: 0.25, emissive: '#a86a00', emissiveIntensity: 0.5 }));
    m.position.y = 0.7; m.castShadow = true; g.add(m); g.userData.spin = m;
  } else if (type === 'honey') {
    const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.42, 16), new THREE.MeshPhysicalMaterial({ color: '#ffae1a', roughness: 0.15, transmission: 0.3, emissive: '#8a4a00', emissiveIntensity: 0.3 }));
    jar.position.y = 0.6; jar.castShadow = true; g.add(jar);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.1, 16), new THREE.MeshStandardMaterial({ color: '#a8733f' })); lid.position.y = 0.86; g.add(lid);
    const cloth = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.3, 0.06, 16), new THREE.MeshStandardMaterial({ color: '#e3352b' })); cloth.position.y = 0.82; g.add(cloth);
    g.userData.spin = jar;
  } else if (type === 'mushroom' || type === 'glowshroom') {
    const glowy = type === 'glowshroom';
    const capCol = glowy ? '#ff6ad5' : '#3a7bff';
    glowCol = glowy ? '#ff8ae0' : '#6aa8ff';
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.4, 10), new THREE.MeshStandardMaterial({ color: '#eef3ff' })); st.position.y = 0.2; g.add(st);
    const cp = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: capCol, emissive: capCol, emissiveIntensity: glowy ? 0.9 : 0.4, roughness: 0.4 }));
    cp.position.y = 0.38; cp.scale.y = 0.75; g.add(cp);
    for (let i = 0; i < 5; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), new THREE.MeshBasicMaterial({ color: '#ffffff' })); const a = i / 5 * 6.28; d.position.set(Math.sin(a) * 0.2, 0.55, Math.cos(a) * 0.2); g.add(d); }
    g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  } else if (type === 'beacon') {
    glowCol = '#ff9a3a';
    const torch = new THREE.Group(); g.add(torch);
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.7, 8), new THREE.MeshStandardMaterial({ color: '#6b4426' })); stick.rotation.z = 0.3; stick.castShadow = true; torch.add(stick);
    const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.09, 0.16, 8), new THREE.MeshStandardMaterial({ color: '#c9a36b' })); wrap.position.set(-0.1, 0.3, 0); wrap.rotation.z = 0.3; torch.add(wrap);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.34, 8), new THREE.MeshBasicMaterial({ color: '#ffb347' })); tip.position.set(-0.14, 0.5, 0); tip.rotation.z = 0.3; torch.add(tip);
    g.userData.spin = torch; g.userData.spinY = 0.6;
  } else if (type === 'cocoa') {
    glowCol = '#ffcf8a';
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.18, 0.36, 16), new THREE.MeshStandardMaterial({ color: '#e3352b', roughness: 0.4 })); mug.position.y = 0.55; g.add(mug);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.02, 16), new THREE.MeshStandardMaterial({ color: '#6b3a1f' })); top.position.y = 0.72; g.add(top);
    const cream = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), new THREE.MeshStandardMaterial({ color: '#fff8ee' })); cream.position.y = 0.76; cream.scale.y = 0.6; g.add(cream);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.03, 6, 12), mug.material); handle.position.set(0.22, 0.55, 0); g.add(handle);
    g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  } else if (type === 'shard') {
    glowCol = '#ffc83a';
    const gm = new THREE.MeshStandardMaterial({ color: '#ffcf4a', metalness: 0.85, roughness: 0.25, emissive: '#b86a00', emissiveIntensity: 0.55 });
    const sh = new THREE.Group();
    const wedge = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.12, 20, 1, false, -Math.PI / 3, Math.PI * 2 / 3), gm); wedge.rotation.x = Math.PI / 2; sh.add(wedge);
    for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.3, 4), gm); const a = -Math.PI / 3 + (i + 0.5) * Math.PI * 2 / 9; r.position.set(Math.sin(a) * 0.62, Math.cos(a) * 0.62, 0); r.rotation.z = -a; sh.add(r); }
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), new THREE.MeshBasicMaterial({ color: '#ff5a3a' })); gem.position.set(0, 0.3, 0.08); sh.add(gem);
    sh.traverse(o => { if (o.isMesh) o.castShadow = true; });
    sh.position.y = 0.8; g.add(sh); g.userData.spin = sh; g.userData.spinY = 0.8;
  } else if (type === 'golden') {
    glowCol = '#ffd84a';
    const gm = new THREE.MeshStandardMaterial({ color: '#ffd24a', metalness: 0.9, roughness: 0.18, emissive: '#c07a00', emissiveIntensity: 0.6, vertexColors: false });
    const ac = new THREE.Mesh(ACORN_G, gm); ac.scale.setScalar(3.2); ac.castShadow = true;
    const sp = new THREE.Group(); sp.add(ac); g.add(sp); g.userData.spin = sp; g.userData.spinY = 1.3;
  } else if (type === 'pearl') {
    glowCol = '#ffe6f6';
    const shellM = new THREE.MeshStandardMaterial({ color: '#f2a9c4', roughness: 0.5, side: THREE.DoubleSide, emissive: '#5a2038', emissiveIntensity: 0.2 });
    const lo = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), shellM); lo.scale.y = 0.45; lo.position.y = 0.25; g.add(lo);
    const hinge = new THREE.Group(); hinge.position.set(0, 0.25, -0.45); g.add(hinge);
    const up = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), shellM); up.scale.y = 0.45; up.position.z = 0.45; hinge.add(up);
    hinge.rotation.x = -0.85; g.userData.hinge = hinge;
    const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 16), new THREE.MeshStandardMaterial({ color: '#fff6fb', roughness: 0.12, metalness: 0.3, emissive: '#c9a8ff', emissiveIntensity: 0.35 }));
    pearl.position.y = 0.45; g.add(pearl); g.userData.spin = pearl; g.userData.spinY = 0.45;
    g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  } else if (type === 'crystal') {
    glowCol = '#7ff3ff';
    const cm = new THREE.MeshStandardMaterial({ color: '#bffaff', emissive: '#3fe0ff', emissiveIntensity: 1.4, roughness: 0.15, metalness: 0.1 });
    const c = new THREE.Group();
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), cm); core.scale.y = 1.7; c.add(core);
    for (let i = 0; i < 3; i++) { const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), cm); const a = i / 3 * 6.28; s.position.set(Math.sin(a) * 0.42, 0, Math.cos(a) * 0.42); s.scale.y = 1.6; c.add(s); }
    c.position.y = 0.9; g.add(c); g.userData.spin = c;
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 0.3, 6), new THREE.MeshStandardMaterial({ color: '#4d4458', roughness: 0.8 })); pedestal.position.y = 0.15; g.add(pedestal);
  }
  if (type !== 'berry') { const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: glowCol, transparent: true, opacity: type === 'crystal' ? 0.85 : type === 'pearl' ? 0.5 : 0.6, depthWrite: false, blending: THREE.AdditiveBlending })); gl.position.y = type === 'crystal' ? 0.9 : type === 'golden' ? 1.3 : type === 'shard' ? 0.8 : 0.65; gl.scale.setScalar(type === 'crystal' ? 2.6 : type === 'golden' ? 4 : 1.6); g.add(gl); }
  scene.add(g);
  reserve(x, z, 1.8);
  const f = { type, g, pos: new V3(x, y, z), taken: false };
  foods.push(f); return f;
}

// Hazards: { x, z, r, top } circles or { box:[minX,maxX,minZ,maxZ], top }, optional active:false
const hazards = [];

// Enemies (beetles walk, bats fly)
const enemies = [];
function addEnemy(x, z, kind = 'beetle', variant) {
  if (kind === 'snowman') {
    const m = variant === 'idol' ? makeIdol() : makeSnowman(); scene.add(m.root);
    const e = { kind, variant, m, pos: new V3(x, groundAt(x, z).h, z), home: new V3(x, 0, z), facing: rand() * 6, mode: 'idle', t: 0, cd: rr(1, 2.5), dead: false, deadT: 0, animT: rand() * 6, alertT: 0 };
    enemies.push(e); return e;
  }
  if (kind === 'fish') {
    const m = makeFish(); scene.add(m.root);
    const wy = LV.water ? LV.water(x, z) : 0;
    const e = { kind, m, pos: new V3(x, wy - 0.35, z), home: new V3(x, wy, z), vel: new V3(), facing: 0, mode: 'swim', t: 0, cd: rr(0.5, 2), dead: false, deadT: 0, animT: rand() * 6, alertT: 0, ph: rand() * 6, r: variant || 1.8 };
    enemies.push(e); return e;
  }
  if (kind === 'bat') {
    const m = makeBat(variant); scene.add(m.root);
    const gy = groundAt(x, z).h, hy = Math.min(gy + 2.8, ceilAt(x, z) - 1.0);
    const e = { kind, m, pos: new V3(x, hy, z), home: new V3(x, hy, z), facing: rand() * 6, mode: 'hover', t: 0, cd: rr(0, 1.5), dir: new V3(), dead: false, deadT: 0, animT: rand() * 6, alertT: 0, ph: rand() * 6 };
    enemies.push(e); return e;
  }
  const m = makeBeetle(variant); scene.add(m.root);
  const e = { kind, m, pos: new V3(x, baseHeight(x, z), z), home: new V3(x, 0, z), vel: new V3(), facing: rand() * 6, mode: 'patrol', target: null, wait: rr(0.5, 2), dead: false, deadT: 0, animT: rand() * 6, alertT: 0 };
  enemies.push(e); return e;
}

// Checkpoints (lantern posts)
const checkpoints = [];
function addCheckpoint(x, z, sx, sz) {
  const y = baseHeight(x, z);
  addGeo(G.box, '#6d4225', x, y + 0.9, z, 0.16, 1.8, 0.16);
  addGeo(G.box, '#6d4225', x - 0.25, y + 1.75, z, 0.5, 0.1, 0.1);
  addCylCol(x, z, 0.2, y, y + 1.8);
  const lampMat = new THREE.MeshStandardMaterial({ color: '#8a8a8a', emissive: '#000000', roughness: 0.4 });
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.3, 8), lampMat); lamp.position.set(x - 0.45, y + 1.48, z); scene.add(lamp);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: '#ffcc55', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  glow.position.copy(lamp.position); glow.scale.setScalar(1.8); scene.add(glow);
  checkpoints.push({ spawn: new V3(sx, 0, sz), lampMat, glow, active: false });
  reserve(x, z, 1.5);
}
let cpIndex = 0;

// Platforms: mode 'static' | 'x' | 'y'; crumble:true makes them fall shortly after Tupi lands
const platforms = [];
function addPlatform(d) {
  const size = d.size || 2.6;
  const mats = d.mats || {};
  const grp = new THREE.Group();
  const b = new THREE.Mesh(new THREE.BoxGeometry(size, 0.6, size), mats.stone || propMat); b.position.y = -0.3; b.castShadow = b.receiveShadow = true; grp.add(b);
  if (mats.moss) { const m = new THREE.Mesh(new THREE.BoxGeometry(size + 0.1, 0.12, size + 0.1), mats.moss); m.position.y = 0.02; m.receiveShadow = true; grp.add(m); }
  if (mats.under) { const u = new THREE.Mesh(new THREE.ConeGeometry(size / 2, 1.8, 5), mats.under); u.rotation.x = Math.PI; u.position.y = -1.5; u.castShadow = true; grp.add(u); }
  if (d.crumble) {
    const crack = new THREE.Mesh(new THREE.BoxGeometry(size * 0.9, 0.02, 0.08), new THREE.MeshBasicMaterial({ color: '#1a1420' }));
    crack.position.y = 0.09; crack.rotation.y = 0.6; grp.add(crack);
    const crack2 = crack.clone(); crack2.rotation.y = -0.9; crack2.scale.x = 0.6; grp.add(crack2);
  }
  grp.position.set(d.x, d.top, d.z);
  scene.add(grp);
  const col = addBoxCol(d.x, d.top - 0.6, d.z, size, 0.6, size);
  col.platform = true; col.dx = col.dy = col.dz = 0;
  const p = { mode: 'static', ...d, size, grp, col, phase: d.phase ?? rand() * 6, cx: d.x, base: d.top, pos: new V3(d.x, d.top, d.z), state: 'idle', st: 0, fallV: 0 };
  platforms.push(p); return p;
}

/* =====================================================================
   AUDIO (synthesized)
   ===================================================================== */
const SETTINGS = Object.assign({ sens: 1, invert: false, music: 0.8, sfx: 1, quality: 'high', vibrate: true }, (() => { try { return JSON.parse(localStorage.getItem('tupi-settings')) || {}; } catch { return {}; } })());
const saveSettings = () => { try { localStorage.setItem('tupi-settings', JSON.stringify(SETTINGS)); } catch { } };
const Sfx = {
  mus: { bpm: 112, prog: [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]], mel: [72, 74, 76, 79, 76, 74, 72, 69, 72, 0, 76, 74, 72, 74, 67, 0, 69, 72, 74, 76, 74, 72, 69, 67, 65, 67, 69, 72, 71, 0, 67, 0], lead: 'square', leadVol: 0.035 },
  setLevelAudio(a) { Object.assign(this.mus, a); },
  ctx: null, master: null, music: null, muted: false, nextNote: 0, seq: 0, timer: null,
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    this.ctx = new AC(); this.master = this.ctx.createGain(); this.master.gain.value = 0.55; this.master.connect(this.ctx.destination);
    this.music = this.ctx.createGain(); this.music.gain.value = 0.4 * SETTINGS.music; this.music.connect(this.master);
    this.sfx = this.ctx.createGain(); this.sfx.gain.value = SETTINGS.sfx; this.sfx.connect(this.master);
    // echo send (used by caves)
    this.delay = this.ctx.createDelay(1); this.delay.delayTime.value = this.mus.echoTime || 0.24;
    this.fb = this.ctx.createGain(); this.fb.gain.value = 0.38;
    const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800;
    this.echo = this.ctx.createGain(); this.echo.gain.value = this.mus.echo || 0;
    this.sfx.connect(this.echo); this.music.connect(this.echo); this.echo.connect(this.delay);
    this.delay.connect(lp); lp.connect(this.fb); this.fb.connect(this.delay); lp.connect(this.master);
    this.nextNote = this.ctx.currentTime + 0.2;
    this.timer = setInterval(() => this.schedule(), 90);
  },
  tone(f, dur, type = 'sine', vol = 0.2, slide = null, delay = 0, dest) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || this.sfx); o.start(t); o.stop(t + dur + 0.02);
  },
  noise(dur, vol = 0.2, freq = 1000, type = 'lowpass', delay = 0, sweep) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay, n = Math.floor(this.ctx.sampleRate * dur), buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const s = this.ctx.createBufferSource(); s.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, t + dur);
    const g = this.ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.sfx); s.start(t);
  },
  coin(semi = 0) { const k = Math.pow(2, semi / 12); this.tone(1046 * k, 0.08, 'square', 0.07); this.tone(1568 * k, 0.22, 'square', 0.07, null, 0.065); },
  screech() { this.tone(2400, 0.18, 'sawtooth', 0.04, 1500); this.tone(2900, 0.14, 'square', 0.025, 1800, 0.05); },
  crack() { this.noise(0.25, 0.25, 900, 'bandpass', 0, 200); this.tone(140, 0.2, 'square', 0.06, 70); },
  rumble() { this.noise(0.5, 0.25, 260, 'lowpass'); },
  slam() { this.noise(0.4, 0.45, 500, 'lowpass', 0, 80); this.tone(70, 0.35, 'square', 0.12, 40); },
  spike() { this.tone(900, 0.06, 'square', 0.03, 1400); this.noise(0.08, 0.08, 4000, 'highpass'); },
  drip() { const f = 1200 + Math.random() * 900; this.tone(f, 0.12, 'sine', 0.05, f * 1.6); },
  door() { this.noise(2.5, 0.35, 180, 'lowpass'); this.tone(55, 2.3, 'sawtooth', 0.05); this.power(); },
  step() { this.noise(0.05, 0.05, 900 + Math.random() * 500, 'bandpass'); },
  swim() { this.noise(0.22, 0.07, 1100 + Math.random() * 400, 'bandpass', 0, 400); },
  plop() { this.noise(0.3, 0.2, 1600, 'lowpass', 0, 250); this.tone(420, 0.14, 'sine', 0.07, 170); },
  spout() { this.noise(0.9, 0.22, 700, 'bandpass', 0, 2600); this.tone(160, 0.4, 'triangle', 0.06, 420); },
  applySettings() { if (!this.ctx) return; this.music.gain.value = 0.4 * SETTINGS.music; this.sfx.gain.value = SETTINGS.sfx; },
  jump() { this.tone(330, 0.16, 'square', 0.06, 700); },
  djump() { this.tone(520, 0.18, 'triangle', 0.12, 1200); this.noise(0.15, 0.08, 3000, 'highpass'); },
  land() { this.noise(0.12, 0.15, 400); },
  swish() { this.noise(0.28, 0.22, 600, 'bandpass', 0, 3500); },
  stomp() { this.tone(180, 0.18, 'square', 0.12, 60); this.noise(0.15, 0.2, 800); },
  poof() { this.noise(0.3, 0.2, 2000, 'bandpass', 0, 300); this.tone(600, 0.15, 'triangle', 0.08, 1200, 0.05); },
  hurt() { this.tone(420, 0.3, 'sawtooth', 0.1, 120); },
  splash() { this.noise(0.6, 0.35, 1500, 'lowpass', 0, 200); },
  eat() { [660, 880, 1100, 1320].forEach((f, i) => this.tone(f, 0.12, 'triangle', 0.12, null, i * 0.07)); },
  power() { [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.25, 'square', 0.06, null, i * 0.08)); },
  check() { this.tone(784, 0.15, 'triangle', 0.12); this.tone(1175, 0.35, 'triangle', 0.12, null, 0.12); },
  gate() { this.noise(2.2, 0.35, 200, 'lowpass'); this.tone(65, 2, 'sawtooth', 0.06); this.power(); },
  win() { [523, 659, 784, 659, 784, 1046].forEach((f, i) => this.tone(f, i === 5 ? 0.8 : 0.18, 'square', 0.08, null, i * 0.15)); },
  schedule() {
    if (!this.ctx) return;
    const bpm = this.mus.bpm, s16 = 60 / bpm / 2, prog = this.mus.prog, mel = this.mus.mel;
    while (this.nextNote < this.ctx.currentTime + 0.3) {
      const st = this.seq, t = this.nextNote - this.ctx.currentTime;
      const chord = prog[Math.floor(st / 8) % 4];
      const mf = (m) => 440 * Math.pow(2, (m - 69) / 12);
      if (st % 8 === 0) this.tone(mf(chord[0] - 12), s16 * 3.5, 'triangle', 0.22, null, Math.max(0, t), this.music);
      if (st % 8 === 4) this.tone(mf(chord[0] - 5), s16 * 1.5, 'triangle', 0.14, null, Math.max(0, t), this.music);
      if (st % 2 === 1) this.tone(mf(chord[(st >> 1) % 3] + 12), s16 * 0.8, 'sine', 0.05, null, Math.max(0, t), this.music);
      const m = mel[st % 32];
      if (m && (st % 64 < 32 || st % 4 === 0)) this.tone(mf(m), s16 * 1.6, this.mus.lead, this.mus.leadVol, null, Math.max(0, t), this.music);
      this.nextNote += s16; this.seq++;
    }
  },
  toggleMute() { this.muted = !this.muted; if (this.master) this.master.gain.value = this.muted ? 0 : 0.55; document.getElementById('btnMute').textContent = this.muted ? '✕' : '♪'; },
};

/* =====================================================================
   INPUT
   ===================================================================== */
const keys = {};
let jumpPressed = false, attackPressed = false, interactPressed = false, jumpHeld = false;
const touch = { x: 0, y: 0, run: false, jump: false };
const cam = { yaw: 0, pitch: 0.36, dist: 6, zoom: 6, target: new V3(), lastMouse: -10, shake: 0 };
let state = 'loading', locked = false, lockSupported = true, dragging = false, dragMoved = 0;
const canvas = renderer.domElement;

addEventListener('keydown', (e) => {
  if (e.repeat && (e.code === 'Space' || e.code === 'KeyE')) { if (e.code === 'Space') e.preventDefault(); return; }
  keys[e.code] = true;
  if (e.code === 'Space') { jumpPressed = true; jumpHeld = true; e.preventDefault(); }
  if (e.code === 'KeyE') interactPressed = true;
  if (e.code === 'KeyF') attackPressed = true;
  if (e.code === 'KeyM') Sfx.toggleMute();
  if (e.code === 'KeyP' || (e.code === 'Escape' && !locked)) { if (state === 'playing') pauseGame(); else if (state === 'paused') resumeGame(); }
});
addEventListener('keyup', (e) => { keys[e.code] = false; if (e.code === 'Space') jumpHeld = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

canvas.addEventListener('mousedown', (e) => {
  if (state !== 'playing' || isTouch) return;
  Sfx.init();
  if (locked) { if (e.button === 0) attackPressed = true; return; }
  if (lockSupported && e.button === 0) {
    try { const r = canvas.requestPointerLock(); if (r && r.catch) r.catch(() => { lockSupported = false; }); } catch { lockSupported = false; }
  }
  dragging = true; dragMoved = 0;
});
addEventListener('mouseup', (e) => {
  if (dragging && !locked && !lockSupported && dragMoved < 6 && e.button === 0 && state === 'playing') attackPressed = true;
  dragging = false;
});
addEventListener('mousemove', (e) => {
  if (state !== 'playing' && state !== 'menu') return;
  if (locked || (dragging && !isTouch)) {
    cam.yaw -= e.movementX * 0.0026 * SETTINGS.sens; cam.pitch = clamp(cam.pitch + e.movementY * 0.0022 * SETTINGS.sens * (SETTINGS.invert ? -1 : 1), -0.25, 1.15);
    dragMoved += Math.abs(e.movementX) + Math.abs(e.movementY);
    cam.lastMouse = simT;
  }
});
document.addEventListener('pointerlockchange', () => {
  const was = locked; locked = document.pointerLockElement === canvas;
  document.getElementById('hint').style.opacity = locked ? 0 : 0.85;
  if (was && !locked && state === 'playing') pauseGame();
});
document.addEventListener('pointerlockerror', () => { lockSupported = false; });
canvas.addEventListener('wheel', (e) => { cam.zoom = clamp(cam.zoom + e.deltaY * 0.004, 3.2, 9); e.preventDefault(); }, { passive: false });
canvas.addEventListener('contextmenu', e => e.preventDefault());

// Touch controls (phones / tablets): floating analog stick, thumb buttons, drag camera, pinch zoom
const haptic = (ms) => { if (!isTouch || SETTINGS.vibrate === false || !navigator.vibrate) return; try { navigator.vibrate(ms); } catch { } };
if (isTouch) {
  const byId = (id) => document.getElementById(id);
  document.body.classList.add('touch');
  byId('hint').textContent = 'Geser layar kanan = putar kamera • Cubit = zoom';
  byId('prompt').querySelector('kbd').textContent = '✋';
  const ctrl = document.querySelector('#screenStart table.ctrl');
  if (ctrl) ctrl.innerHTML = `
    <tr><td><span class="tk">🕹️</span></td><td>Analog kiri — bergerak (dorong penuh = lari)</td></tr>
    <tr><td><span class="tk">👆</span></td><td>Geser layar kanan — kamera • cubit = zoom</td></tr>
    <tr><td><span class="tk">⬆</span></td><td>Lompat (tahan = lebih tinggi)</td></tr>
    <tr><td><span class="tk">🌀</span></td><td>Serangan ekor berputar</td></tr>
    <tr><td><span class="tk">✋</span></td><td>Ambil / makan objek</td></tr>
    <tr><td><span class="tk">🏃</span></td><td>Lari terus • 🎥 kamera ke belakang</td></tr>`;
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('dblclick', (e) => e.preventDefault());

  // --- analog stick: appears where the left thumb lands ---
  const zone = byId('joyZone'), joy = byId('joy'), knob = byId('joyKnob');
  let joyId = null, jc = { x: 0, y: 0 };
  const joyHome = () => { joy.style.left = joy.style.top = joy.style.bottom = ''; joy.classList.remove('active', 'run'); knob.style.transform = ''; };
  const moveJoy = (e) => {
    if (e.pointerId !== joyId) return;
    const dx = e.clientX - jc.x, dy = e.clientY - jc.y, l = Math.hypot(dx, dy), r = joy.offsetWidth * 0.41;
    const k = l > r ? r / l : 1;
    knob.style.transform = `translate(${dx * k}px,${dy * k}px)`;
    const m = Math.min(1, l / r), mm = m < 0.14 ? 0 : (m - 0.14) / 0.86;
    touch.x = l ? dx / l * mm : 0; touch.y = l ? -dy / l * mm : 0;
    const run = l > r * 1.2;
    if (run !== !!touch.autoRun) { touch.autoRun = run; joy.classList.toggle('run', run); if (run) haptic(8); }
  };
  zone.addEventListener('pointerdown', (e) => {
    if (joyId !== null) return;
    e.preventDefault(); Sfx.init();
    joyId = e.pointerId; try { zone.setPointerCapture(e.pointerId); } catch { }
    const zr = zone.getBoundingClientRect(), hw = joy.offsetWidth / 2;
    const cx = clamp(e.clientX, zr.left + hw + 4, zr.right - hw - 4), cy = clamp(e.clientY, zr.top + hw + 4, zr.bottom - hw - 4);
    joy.style.left = (cx - zr.left - hw) + 'px'; joy.style.top = (cy - zr.top - hw) + 'px'; joy.style.bottom = 'auto';
    jc = { x: cx, y: cy }; joy.classList.add('active'); moveJoy(e);
  });
  zone.addEventListener('pointermove', moveJoy);
  const endJoy = (e) => { if (e.pointerId !== joyId) return; joyId = null; touch.x = touch.y = 0; touch.autoRun = false; joyHome(); };
  zone.addEventListener('pointerup', endJoy); zone.addEventListener('pointercancel', endJoy);
  window.__resetTouch = () => { joyId = null; touch.x = touch.y = 0; touch.autoRun = false; joyHome(); camPts.clear(); jumpHeld = false; document.querySelectorAll('.tBtn.press').forEach(b => b.classList.remove('press')); };

  // --- thumb buttons ---
  const btn = (id, down, up) => {
    const el = byId(id);
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); Sfx.init(); el.classList.add('press'); try { el.setPointerCapture(e.pointerId); } catch { } down(el); });
    const rel = () => { el.classList.remove('press'); if (up) up(el); };
    el.addEventListener('pointerup', rel); el.addEventListener('pointercancel', rel);
  };
  btn('tJump', () => { jumpPressed = true; jumpHeld = true; haptic(10); }, () => { jumpHeld = false; });
  btn('tAtk', () => { attackPressed = true; haptic(18); });
  btn('tUse', (el) => { interactPressed = true; if (el.classList.contains('ready')) haptic(12); });
  btn('tRun', (el) => { touch.run = !touch.run; el.classList.toggle('on', touch.run); haptic(8); });
  btn('tCam', () => { cam.yaw = P.facing + Math.PI; cam.pitch = 0.36; cam.lastMouse = -10; haptic(8); });

  // --- camera: drag anywhere else, two fingers pinch to zoom ---
  const camPts = new Map();
  canvas.addEventListener('pointerdown', (e) => { if (camPts.size >= 2) return; camPts.set(e.pointerId, { x: e.clientX, y: e.clientY }); Sfx.init(); });
  canvas.addEventListener('pointermove', (e) => {
    const p = camPts.get(e.pointerId); if (!p) return;
    if (state === 'playing') {
      if (camPts.size === 1) {
        const s = SETTINGS.sens;
        cam.yaw -= (e.clientX - p.x) * 0.0065 * s;
        cam.pitch = clamp(cam.pitch + (e.clientY - p.y) * 0.0045 * s * (SETTINGS.invert ? -1 : 1), -0.25, 1.15);
        cam.lastMouse = simT;
      } else {
        const [a, b] = [...camPts.values()], d0 = Math.hypot(a.x - b.x, a.y - b.y);
        const q = { x: e.clientX, y: e.clientY }, o = a === p ? b : a, d1 = Math.hypot(q.x - o.x, q.y - o.y);
        cam.zoom = clamp(cam.zoom - (d1 - d0) * 0.018, 3.2, 9);
      }
    }
    p.x = e.clientX; p.y = e.clientY;
  });
  const endCam = (e) => camPts.delete(e.pointerId);
  canvas.addEventListener('pointerup', endCam); canvas.addEventListener('pointercancel', endCam);
}

/* =====================================================================
   WORLDS / LEVEL SETUP
   ===================================================================== */
const WORLDS = [
  { id: 'forest', name: 'Green Forest', icon: '🌳', bg: '#4fae3a', ready: true },
  { id: 'cave', name: 'Dark Cave', icon: '🦇', bg: '#4a4060', ready: true },
  { id: 'river', name: 'River Valley', icon: '🌊', bg: '#2f8fbf', ready: true },
  { id: 'snow', name: 'Snow Mountain', icon: '🏔️', bg: '#8fb3cc', ready: true },
  { id: 'temple', name: 'Ancient Temple', icon: '🏛️', bg: '#a0773e', ready: true },
];
function setLevel(def) {
  LV = Object.assign({ killY: -20, bounds: { minX: -80, maxX: 80, minZ: -150, maxZ: 120 }, env: {}, splash: '#dff6ff' }, def);
  applyEnv(LV.env);
}
function applyEnv(env) {
  const skyOn = env.sky !== false;
  sky.visible = skyOn;
  if (env.fog) { scene.fog.color.set(env.fog[0]); scene.fog.near = env.fog[1]; scene.fog.far = env.fog[2]; }
  if (env.skyTop) sky.material.uniforms.top.value.set(env.skyTop);
  if (env.skyMid) sky.material.uniforms.mid.value.set(env.skyMid);
  if (env.sunColor) sun.color.set(env.sunColor);
  if (!skyOn) scene.background = scene.fog.color.clone();
  if (env.hemi) { hemi.color.set(env.hemi[0]); hemi.groundColor.set(env.hemi[1]); hemi.intensity = env.hemi[2]; }
  if (env.sun !== undefined) sun.intensity = env.sun;
  if (env.shadows === false) { sun.castShadow = false; renderer.shadowMap.enabled = false; }
  if (env.exposure) renderer.toneMappingExposure = env.exposure;
  if (env.motes) motes.material.color.set(env.motes);
}

/* =====================================================================
   HUD
   ===================================================================== */
const $ = (id) => document.getElementById(id);
const HEART = '<svg viewBox="0 0 24 24"><path fill="#ff3b4e" stroke="#7a0d18" stroke-width="1.4" d="M12 21s-7.5-4.6-10-9.3C.3 8.3 2.4 4 6.4 4c2.3 0 3.9 1.3 5.6 3.3C13.7 5.3 15.3 4 17.6 4c4 0 6.1 4.3 4.4 7.7C19.5 16.4 12 21 12 21z"/><ellipse cx="7.5" cy="8.5" rx="2.2" ry="1.4" fill="#fff" opacity=".6"/></svg>';
function renderHearts(pop = -1) {
  let h = ''; for (let i = 0; i < P.maxHearts; i++) h += HEART.replace('<svg', `<svg class="${i < P.hearts ? '' : 'empty'} ${i === pop ? 'pop' : ''}"`);
  $('hearts').innerHTML = h;
  if (pop >= 0) setTimeout(() => { const s = $('hearts').children[pop]; if (s) s.classList.remove('pop'); }, 220);
}
function updateMission() {
  const m = LV.mission();
  $('missionText').textContent = m.text;
  $('missionBar').style.width = (clamp(m.frac, 0, 1) * 100) + '%';
  $('enemyText').textContent = `${LV.enemyName} dikalahkan: ${P.kills}/${enemies.length}`;
}
function updateAcornHUD() {
  const el = $('acornNum'); el.textContent = P.acorns; el.classList.add('bump'); setTimeout(() => el.classList.remove('bump'), 140);
  updateMission();
}
let toastTimer = null;
function toast(title, sub = '', ms = 2400) {
  const el = $('toast'); el.innerHTML = title + (sub ? `<small>${sub}</small>` : ''); el.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), ms);
}
function addAbility(text) { const d = document.createElement('div'); d.className = 'ability'; d.textContent = text; $('abilities').appendChild(d); }
function showScreen(id) { for (const s of ['screenStart', 'screenPause', 'screenOver', 'screenWin']) $(s).classList.toggle('hidden', s !== id); }
function renderWorlds(el, clickable) {
  el.innerHTML = WORLDS.map(w => {
    const open = w.ready && PROGRESS.unlocked.includes(w.id);
    const cur = LV && w.id === LV.id;
    const stars = PROGRESS.stars[w.id] ? '⭐'.repeat(PROGRESS.stars[w.id]) : '';
    const lbl = !w.ready ? 'Segera' : (open ? (stars || (cur ? 'Sekarang' : 'Terbuka')) : '🔒');
    return `<div class="world ${open ? '' : 'lock'} ${cur ? 'cur' : ''} ${open && clickable && !cur ? 'go' : ''}" data-id="${w.id}" style="background:${w.bg}"><span>${w.icon}</span>${w.name}<em>${lbl}</em></div>`;
  }).join('');
  if (clickable) el.querySelectorAll('.world.go').forEach(d => d.onclick = () => gotoWorld(d.dataset.id));
}
function gotoWorld(id) { location.search = '?level=' + id; }
// On phones the game runs inside index.html (a fullscreen shell with an iframe). Fullscreen + landscape lock live on that
// shell page, so moving to another world only reloads the iframe and the phone stays fullscreen in landscape.
const hostWin = (() => { try { return window.parent !== window && window.parent.document ? window.parent : window; } catch { return window; } })();
const isFull = () => { const d = hostWin.document; return !!(d.fullscreenElement || d.webkitFullscreenElement); };
function lockLandscape() { try { const o = hostWin.screen.orientation; if (o && o.lock) o.lock('landscape').catch(() => { }); } catch { } }
function goFullscreen() {
  if (isFull()) { lockLandscape(); return; }
  const de = hostWin.document.documentElement, req = de.requestFullscreen || de.webkitRequestFullscreen;
  if (!req) return;
  try { const r = req.call(de, { navigationUI: 'hide' }); if (r && r.then) r.then(lockLandscape).catch(() => { }); else setTimeout(lockLandscape, 300); } catch { }
}
function exitFullscreen() { const d = hostWin.document, ex = d.exitFullscreen || d.webkitExitFullscreen; if (ex && isFull()) try { const r = ex.call(d); if (r && r.catch) r.catch(() => { }); } catch { } }

/* =====================================================================
   GAME FLOW
   ===================================================================== */
let playTime = 0, deaths = 0;
function startGame() {
  Sfx.init();
  showScreen(null);
  $('hud').classList.remove('hidden');
  if (isTouch) {
    $('touchUI').classList.remove('hidden');
    goFullscreen();
    setTimeout(() => { $('hint').style.opacity = 0; }, 7000);
  }
  state = 'playing';
  cam.yaw = LV.startYaw || 0; cam.pitch = 0.36;
  renderHearts(); updateMission();
  toast(LV.intro[0], LV.intro[1], 3200);
  if (!isTouch && lockSupported) { try { const r = canvas.requestPointerLock(); if (r && r.catch) r.catch(() => { }); } catch { } }
}
function pauseGame() { if (state !== 'playing') return; state = 'paused'; if (window.__resetTouch) __resetTouch(); showScreen('screenPause'); if (locked) document.exitPointerLock(); }
function resumeGame() {
  if (state !== 'paused') return; state = 'playing'; showScreen(null);
  if (!isTouch && lockSupported) { try { const r = canvas.requestPointerLock(); if (r && r.catch) r.catch(() => { }); } catch { } }
}
function gameOver() { state = 'over'; if (window.__resetTouch) __resetTouch(); if (locked) document.exitPointerLock(); setTimeout(() => showScreen('screenOver'), 500); }
let TOTAL_ACORNS = 0;
function winGame() {
  if (state === 'win') return;
  state = 'win'; Sfx.win(); if (locked) document.exitPointerLock(); if (window.__resetTouch) __resetTouch();
  if (LV.exitPos) burst(LV.exitPos, 40, { color: LV.exitColor || '#8fe0ff', spread: 4, life: 1.2, size: 0.6, additive: true });
  const stars = 1 + (P.acorns >= TOTAL_ACORNS * 0.75 ? 1 : 0) + (P.kills === enemies.length ? 1 : 0);
  PROGRESS.stars[LV.id] = Math.max(PROGRESS.stars[LV.id] || 0, stars);
  if (LV.next && !PROGRESS.unlocked.includes(LV.next)) PROGRESS.unlocked.push(LV.next);
  saveProgress();
  $('winTitle').textContent = LV.winTitle;
  $('winText').innerHTML = LV.winText;
  $('winStars').innerHTML = [0, 1, 2].map(i => `<span class="${i < stars ? '' : 'off'}">⭐</span>`).join('');
  $('wAcorn').textContent = `${P.acorns}/${TOTAL_ACORNS}`;
  $('wEnemy').textContent = `${P.kills}/${enemies.length}`;
  const t = Math.floor(playTime); $('wTime').textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
  renderWorlds($('winWorlds'), false);
  const nw = WORLDS.find(w => w.id === LV.next);
  const nb = $('btnNext');
  if (nw && nw.ready) { nb.classList.remove('hidden'); nb.textContent = `Lanjut ke ${nw.name} ➜`; nb.onclick = () => { if (isTouch) goFullscreen(); gotoWorld(nw.id); }; }
  else nb.classList.add('hidden');
  setTimeout(() => showScreen('screenWin'), 900);
}
const DYN = { scale: 1, acc: 0, n: 0, slow: 0, shadowCut: false };
// pixel ratio needed so the short side of the screen renders at least 720 px (HD), never above the screen's own density
function hdPixelRatio() { return Math.min(devicePixelRatio, Math.max(1, 720 / Math.max(1, Math.min(innerWidth, innerHeight)))); }
function basePixelRatio() {
  if (isTouch) return SETTINGS.quality === 'high' ? Math.min(devicePixelRatio, Math.max(2, hdPixelRatio())) : hdPixelRatio();
  return SETTINGS.quality === 'high' ? Math.min(devicePixelRatio, 1.75) : 1;
}
function applyPixelRatio() {
  const floor = isTouch ? hdPixelRatio() : 0.6;            // phones: never drop below HD
  const pr = Math.max(floor, basePixelRatio() * DYN.scale);
  if (Math.abs(renderer.getPixelRatio() - pr) > 0.01) renderer.setPixelRatio(pr);
}
// dynamic quality: average frame time every 2 s while playing. When slow, first trim the extra sharpness above HD,
// then make shadows/grass/particles lighter; when smooth again, restore sharpness.
function trackFps(raw) {
  if (state !== 'playing' || document.hidden || raw > 0.25) return;
  DYN.acc += raw; DYN.n++;
  if (DYN.acc < 2) return;
  const avg = DYN.acc / DYN.n; DYN.acc = DYN.n = 0;
  if (avg > 1 / 45) {
    const atFloor = basePixelRatio() * DYN.scale <= (isTouch ? hdPixelRatio() : 0.6) + 0.01;
    if (!atFloor && DYN.scale > 0.55) { DYN.scale = Math.max(0.55, DYN.scale - 0.1); applyPixelRatio(); }
    else if (!DYN.shadowCut) { DYN.shadowCut = true; sun.shadow.mapSize.set(1024, 1024); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } motes.visible = false; }
    else if (grassMesh && grassMesh.count > grassMesh.userData.full * 0.3) grassMesh.count = Math.floor(grassMesh.count * 0.7);
  } else if (avg < 1 / 57 && DYN.scale < 1) { DYN.scale = Math.min(1, DYN.scale + 0.05); applyPixelRatio(); }
}
function applyQuality() {
  const hi = SETTINGS.quality === 'high';
  applyPixelRatio();
  const ms = hi && !DYN.shadowCut ? 2048 : 1024;
  if (sun.shadow.mapSize.x !== ms) { sun.shadow.mapSize.set(ms, ms); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
  if (grassMesh) grassMesh.count = hi ? grassMesh.userData.full : Math.floor(grassMesh.userData.full * 0.45);
  motes.visible = hi;
}
{
  const bind = (id, key, prop = 'value', parse = parseFloat) => {
    const el = $(id); el[prop] = SETTINGS[key];
    el.addEventListener('input', () => { SETTINGS[key] = prop === 'checked' ? el.checked : (id === 'sQuality' ? el.value : parse(el.value)); saveSettings(); Sfx.applySettings(); if (key === 'quality') applyQuality(); });
  };
  bind('sSens', 'sens'); bind('sInvert', 'invert', 'checked'); bind('sMusic', 'music'); bind('sSfx', 'sfx'); bind('sQuality', 'quality', 'value', v => v); bind('sVibe', 'vibrate', 'checked');
  $('sQuality').addEventListener('change', () => { SETTINGS.quality = $('sQuality').value; saveSettings(); applyQuality(); });
}
$('btnStart').onclick = startGame;
document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'playing') pauseGame(); });
$('btnResume').onclick = resumeGame;
$('btnRetry').onclick = () => location.reload();
$('btnAgain').onclick = () => location.reload();
$('btnRestart1').onclick = () => location.reload();
$('btnPause').onclick = () => { if (state === 'playing') pauseGame(); else if (state === 'paused') resumeGame(); };
$('btnMute').onclick = () => { Sfx.init(); Sfx.toggleMute(); };
$('prompt').onclick = () => { interactPressed = true; };

function hurtPlayer(fx, fz) {
  if (P.invuln > 0 || state !== 'playing' || P.respawning) return;
  P.hearts--; P.invuln = 1.6; P.knock = 0.35;
  const dx = P.pos.x - fx, dz = P.pos.z - fz, l = Math.hypot(dx, dz) || 1;
  const kb = (P.onIce ? 3.5 : 9) * (LV.knockScale ? LV.knockScale(P.pos) : 1);
  P.vel.set(dx / l * kb, 7, dz / l * kb); P.onGround = false;
  cam.shake = 0.35; Sfx.hurt(); renderHearts(P.hearts); haptic(P.hearts <= 0 ? [80, 60, 140] : 70);
  $('dmg').classList.add('on'); setTimeout(() => $('dmg').classList.remove('on'), 250);
  burst(P.pos.clone().setY(P.pos.y + 0.8), 8, { color: '#ffffff', spread: 2.5, life: 0.4, size: 0.35 });
  if (P.hearts <= 0) gameOver();
}
function respawnAtCheckpoint() {
  const cp = checkpoints[cpIndex].spawn;
  P.pos.set(cp.x, groundAt(cp.x, cp.z).h + 0.1, cp.z); P.vel.set(0, 0, 0); P.invuln = 1.5;
  P.facing = Math.PI; cam.yaw = LV.startYaw || 0; cam.target.copy(P.pos).y += 1.1;
}
function fallInWater() {
  if (P.respawning) return;
  P.respawning = true; Sfx.splash();
  const sp = P.pos.clone(); sp.y = (LV.waterY ?? P.pos.y) + 0.2;
  if (LV.waterY !== undefined) burst(sp, 26, { color: LV.splash, vel: [0, 6, 0], spread: 2.5, grav: 14, life: 0.9, size: 0.45, drag: 0.5 });
  P.hearts--; deaths++; renderHearts(P.hearts);
  $('fade').classList.add('on');
  setTimeout(() => {
    if (P.hearts <= 0) { gameOver(); $('fade').classList.remove('on'); return; }
    respawnAtCheckpoint();
    $('fade').classList.remove('on'); P.respawning = false;
  }, 600);
}
function killEnemy(e, stomp) {
  if (e.dead) return;
  e.dead = true; e.deadT = 0; P.kills++; hitStop = 0.07; cam.shake = Math.max(cam.shake, 0.18);
  stomp ? Sfx.stomp() : Sfx.poof();
  const c = e.pos.clone(); if (e.kind !== 'bat') c.y += 0.5;
  burst(c, 16, { color: '#f5ecff', spread: 3, life: 0.6, size: 0.6, grow: 1 });
  burst(c, 10, { color: '#ffd24a', spread: 3, life: 0.5, size: 0.25, additive: true });
  for (let i = 0; i < 2; i++) { const a = rand() * 6.28; addAcorn(c.x, c.y + 0.3, c.z, { vel: [Math.sin(a) * 2.5, 7, Math.cos(a) * 2.5], delay: 0.4 }); }
  updateMission();
  if (P.kills === enemies.length) toast(LV.allEnemiesMsg[0], LV.allEnemiesMsg[1]);
}
const ABILITIES = {
  double: { label: '🌰 Lompat Ganda', apply: () => { P.canDouble = true; } },
  speed: { label: '🍯 Lari Cepat', apply: () => { P.speedMul = 1.25; } },
  jump: { label: '🍄 Lompat Tinggi', apply: () => { P.jumpMul = 1.13; } },
};
function grantAbility(key, silent) {
  const had = PROGRESS.abilities[key];
  ABILITIES[key].apply();
  if (!document.querySelector(`[data-ab="${key}"]`)) { addAbility(ABILITIES[key].label); $('abilities').lastChild.dataset.ab = key; }
  if (!had) { PROGRESS.abilities[key] = true; saveProgress(); }
  if (!silent) Sfx.power();
}
function eatFood(f) {
  if (f.type === 'berry' || f.type === 'glowshroom') {
    if (P.hearts >= P.maxHearts) { toast('Nyawa masih penuh', 'Simpan untuk nanti', 1600); return; }
    P.hearts++; renderHearts(P.hearts - 1); toast('Nyam! +1 Nyawa ❤️');
  } else if (f.type === 'walnut') { grantAbility('double'); toast('Kenari Emas!', 'Kemampuan baru: LOMPAT GANDA (Space di udara)', 3500); }
  else if (f.type === 'honey') { grantAbility('speed'); toast('Madu Hutan!', 'Tupi berlari 25% lebih cepat', 3000); }
  else if (f.type === 'mushroom') { grantAbility('jump'); toast('Jamur Biru!', 'Lompatan Tupi lebih tinggi', 3000); }
  else if (LV.onFood) LV.onFood(f);
  f.taken = true; f.g.visible = false; Sfx.eat();
  burst(f.pos.clone().setY(f.pos.y + 0.7), 18, { color: '#fff3a0', spread: 2.5, life: 0.7, size: 0.3, additive: true });
  updateMission();
}

/* =====================================================================
   PHYSICS HELPERS
   ===================================================================== */
function pushOut(pos, R, H) {
  for (const c of colliders) {
    if (!c.active || c.maxY <= pos.y + STEP || c.minY >= pos.y + H) continue;
    if (c.type === 'cyl') {
      const dx = pos.x - c.x, dz = pos.z - c.z, d2 = dx * dx + dz * dz, rr2 = c.r + R;
      if (d2 < rr2 * rr2) { const d = Math.sqrt(d2) || 0.001; pos.x = c.x + dx / d * rr2; pos.z = c.z + dz / d * rr2; }
    } else {
      const cx = clamp(pos.x, c.minX, c.maxX), cz = clamp(pos.z, c.minZ, c.maxZ);
      const dx = pos.x - cx, dz = pos.z - cz, d2 = dx * dx + dz * dz;
      if (d2 < R * R) {
        if (d2 > 1e-6) { const d = Math.sqrt(d2); pos.x = cx + dx / d * R; pos.z = cz + dz / d * R; }
        else {
          const l = pos.x - c.minX, r = c.maxX - pos.x, b = pos.z - c.minZ, f = c.maxZ - pos.z, m = Math.min(l, r, b, f);
          if (m === l) pos.x = c.minX - R; else if (m === r) pos.x = c.maxX + R; else if (m === b) pos.z = c.minZ - R; else pos.z = c.maxZ + R;
        }
      }
    }
  }
}
const blockedTerrain = (x, z, y) => baseHeight(x, z) > y + 0.3 && slopeAt(x, z) > 1.1;
function moveHoriz(pos, nx, nz) {
  if (blockedTerrain(nx, nz, pos.y)) {
    if (!blockedTerrain(nx, pos.z, pos.y)) nz = pos.z;
    else if (!blockedTerrain(pos.x, nz, pos.y)) nx = pos.x;
    else { nx = pos.x; nz = pos.z; }
  }
  const b = LV.bounds;
  pos.x = clamp(nx, b.minX, b.maxX); pos.z = clamp(nz, b.minZ, b.maxZ);
}

/* =====================================================================
   UPDATE: PLAYER
   ===================================================================== */
const GRAV = 28;
function updatePlayer(dt) {
  if (P.respawning) return;
  // ride moving platforms
  if (P.onGround && P.groundCol && P.groundCol.platform) { P.pos.x += P.groundCol.dx; P.pos.y += P.groundCol.dy; P.pos.z += P.groundCol.dz; }

  let ix = 0, iz = 0;
  if (keys.KeyW || keys.ArrowUp) iz += 1; if (keys.KeyS || keys.ArrowDown) iz -= 1;
  if (keys.KeyD || keys.ArrowRight) ix += 1; if (keys.KeyA || keys.ArrowLeft) ix -= 1;
  ix += touch.x; iz += touch.y;
  let mag = Math.hypot(ix, iz); if (mag > 1) { ix /= mag; iz /= mag; mag = 1; }
  const fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw), rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw);
  const mx = fx * iz + rx * ix, mz = fz * iz + rz * ix;
  const running = keys.ShiftLeft || keys.ShiftRight || touch.run || touch.autoRun;
  // water: wading slows Tupi down, deep water makes him swim (with current)
  const wsurf = LV.water ? LV.water(P.pos.x, P.pos.z) : -Infinity;
  const wasSwim = P.swim;
  P.swimCd = (P.swimCd || 0) - dt;
  if (wsurf > -1e8) {
    const bed = groundAt(P.pos.x, P.pos.z, P.pos.y).h;
    P.swim = P.swimCd <= 0 && wsurf - bed > 0.85 && P.pos.y < wsurf - 0.15;
    P.wade = !P.swim && P.pos.y < wsurf - 0.08 && P.pos.y > wsurf - 1.2;
  } else P.swim = P.wade = false;
  if (P.swim && !wasSwim) {
    if (P.vel.y < -4) { Sfx.splash(); burst(P.pos.clone().setY(wsurf + 0.1), 16, { color: '#e8f8ff', vel: [0, 4.5, 0], spread: 1.6, grav: 14, life: 0.7, size: 0.35, drag: 0.5 }); }
    P.vel.y *= 0.25; P.jumps = 0; P.flip = 0;
  }
  const speed = (P.swim ? (running ? 4.4 : 3.4) : (running ? 9 : 5) * (P.wade ? 0.72 : 1)) * P.speedMul;
  P.knock -= dt;
  let tvx = mx * speed, tvz = mz * speed;
  if (P.knock > 0) { tvx = P.vel.x; tvz = P.vel.z; }
  P.onIce = P.onGround && !!LV.ice && (P.groundCol ? !!P.groundCol.ice : LV.ice(P.pos.x, P.pos.z));
  const acc = (P.swim ? 14 : P.onIce ? 8 : P.onGround ? 50 : 20) * (P.knock > 0 ? 0.1 : 1);
  const dvx = tvx - P.vel.x, dvz = tvz - P.vel.z, dl = Math.hypot(dvx, dvz);
  if (dl > 0) { const st = Math.min(dl, acc * dt); P.vel.x += dvx / dl * st; P.vel.z += dvz / dl * st; }
  if (mag > 0.1 && P.knock <= 0) {
    const target = Math.atan2(mx, mz);
    P.facing += wrapAngle(target - P.facing) * Math.min(1, dt * 13);
  }
  P.moving = mag > 0.1;

  // jump
  if (jumpPressed) P.jumpBuf = 0.15; jumpPressed = false;
  P.jumpBuf -= dt; P.coyote = (P.onGround || P.swim) ? 0.12 : P.coyote - dt;
  if (P.jumpBuf > 0) {
    if (P.coyote > 0) {
      if (P.swim) { P.swim = false; P.swimCd = 0.35; Sfx.swim(); burst(P.pos.clone().setY(wsurf), 8, { color: '#e8f8ff', vel: [0, 3, 0], spread: 1, grav: 12, life: 0.5, size: 0.3 }); }
      P.vel.y = (wasSwim ? 9.2 : 10 * P.jumpMul); P.onGround = false; P.coyote = 0; P.jumpBuf = 0; P.jumps = 1; Sfx.jump();
      burst(P.pos, 5, { color: LV.dust || '#e8d3b0', spread: 1.2, life: 0.4, size: 0.35, vel: [0, 0.5, 0] });
    } else if (P.canDouble && P.jumps < 2) {
      P.vel.y = 9.2 * P.jumpMul; P.jumps = 2; P.jumpBuf = 0; P.flip = 1; Sfx.djump();
      burst(P.pos, 10, { color: '#fff1a8', spread: 2, life: 0.5, size: 0.3, additive: true });
    }
  }

  // attack
  P.attackCd -= dt;
  if (attackPressed && P.attackCd <= 0) { P.attackT = 0.42; P.attackCd = 0.55; P.hitSet.clear(); Sfx.swish(); }
  attackPressed = false;
  if (P.attackT > 0) {
    P.attackT -= dt;
    for (const e of enemies) {
      if (e.dead || P.hitSet.has(e)) continue;
      const dx = e.pos.x - P.pos.x, dz = e.pos.z - P.pos.z;
      const dy = e.kind === 'bat' ? e.pos.y - (P.pos.y + 0.6) : e.pos.y - P.pos.y;
      if (dx * dx + dz * dz < 2.2 * 2.2 && Math.abs(dy) < 1.6) { P.hitSet.add(e); killEnemy(e, false); }
    }
    if (Math.random() < 0.6) emit(P.pos.clone().add(new V3(Math.sin(P.animT * 20) * 0.9, 0.5, Math.cos(P.animT * 20) * 0.9)), { color: '#ffe2b0', spread: 0.4, life: 0.3, size: 0.3 });
  }

  // horizontal move + collisions
  let fx0 = 0, fz0 = 0;
  if ((P.swim || P.wade) && LV.flow) { const f = LV.flow(P.pos.x, P.pos.z); const k = P.swim ? 1 : 0.35; fx0 = f[0] * k; fz0 = f[1] * k; }
  if (LV.wind) { const w = LV.wind(P.pos.x, P.pos.y, P.pos.z); fx0 += w[0]; fz0 += w[1]; }
  moveHoriz(P.pos, P.pos.x + (P.vel.x + fx0) * dt, P.pos.z + (P.vel.z + fz0) * dt);
  pushOut(P.pos, 0.35, 1.15);

  // vertical
  const prevY = P.pos.y;
  if (P.swim) {
    P.vel.y += (wsurf - 0.55 - P.pos.y) * 38 * dt; P.vel.y *= Math.max(0, 1 - 6 * dt);
  } else {
    P.vel.y -= GRAV * dt * (P.vel.y < 0 ? 1.3 : 1);
    P.boost = (P.boost || 0) - dt;
    if (!jumpHeld && P.vel.y > 0 && P.knock <= 0 && P.boost <= 0) P.vel.y -= GRAV * dt * 1.4;
    P.vel.y = Math.max(P.vel.y, -32);
  }
  P.pos.y += P.vel.y * dt;
  // ceiling (caves)
  if (LV.ceil) { const c = LV.ceil(P.pos.x, P.pos.z) - 1.25; if (P.pos.y > c) { P.pos.y = c; if (P.vel.y > 0) P.vel.y = 0; } }
  const g = groundAt(P.pos.x, P.pos.z, Math.max(prevY, P.pos.y));
  const was = P.onGround;
  if (P.pos.y <= g.h) {
    if (!was && P.vel.y < -9) { P.squash = 1; Sfx.land(); burst(P.pos, 8, { color: LV.dust || '#e8d3b0', spread: 1.8, life: 0.45, size: 0.4, vel: [0, 0.6, 0] }); }
    P.pos.y = g.h; P.vel.y = 0; P.onGround = true; P.groundCol = g.col; P.jumps = 0; P.flip = 0;
  } else if (was && !P.swim && P.vel.y <= 0 && P.pos.y - g.h < 0.45) {
    P.pos.y = g.h; P.vel.y = 0; P.onGround = true; P.groundCol = g.col;
  } else {
    if (was && P.jumps === 0) P.jumps = 1;
    P.onGround = false; P.groundCol = null;
  }
  // slide on steep terrain
  if (P.onGround && !P.groundCol) {
    const gr = gradAt(P.pos.x, P.pos.z), s = Math.hypot(gr[0], gr[1]);
    if (s > 1.0) { P.vel.x -= gr[0] / s * 22 * dt; P.vel.z -= gr[1] / s * 22 * dt; }
  }

  // hazards
  for (const h of hazards) {
    if (h.active === false || P.pos.y >= h.top) continue;
    if (h.box) {
      const [x0, x1, z0, z1] = h.box;
      if (P.pos.x > x0 - 0.25 && P.pos.x < x1 + 0.25 && P.pos.z > z0 - 0.25 && P.pos.z < z1 + 0.25) hurtPlayer(h.fx ?? (x0 + x1) / 2, h.fz ?? (z0 + z1) / 2);
    } else {
      const dx = P.pos.x - h.x, dz = P.pos.z - h.z;
      if (dx * dx + dz * dz < (h.r + 0.3) ** 2) hurtPlayer(h.x, h.z);
    }
  }
  // falling into water / abyss
  if (P.pos.y < LV.killY) fallInWater();

  // running dust
  const hs = Math.hypot(P.vel.x, P.vel.z);
  P.stepDust -= dt;
  if (P.onGround && hs > 6 && P.stepDust <= 0) { P.stepDust = 0.09; emit(P.pos.clone().setY(P.pos.y + 0.1), { color: LV.dust || '#efe2c8', spread: 0.6, life: 0.5, size: 0.35, grow: 1.2, vel: [-P.vel.x * 0.08, 0.6, -P.vel.z * 0.08], opacity: 0.7 }); }
  P.invuln -= dt;

  // checkpoints
  for (let i = cpIndex + 1; i < checkpoints.length; i++) {
    const c = checkpoints[i];
    if (Math.abs(P.pos.z - c.spawn.z) < 3 && Math.abs(P.pos.x - c.spawn.x) < 6) {
      cpIndex = i; c.active = true; c.lampMat.emissive.set('#ffb733'); c.lampMat.emissiveIntensity = 2; c.glow.material.opacity = 0.8;
      Sfx.check(); toast('Checkpoint!', '', 1400);
      burst(c.glow.position, 14, { color: '#ffd66b', spread: 1.5, life: 0.7, size: 0.3, additive: true });
    }
  }

  if (LV.playerUpdate) LV.playerUpdate(dt);

  // interaction prompt
  let near = null, nd = 2.2;
  for (const f of foods) { if (f.taken) continue; const d = P.pos.distanceTo(f.pos); if (d < nd) { nd = d; near = f; } }
  const pr = $('prompt');
  if (near) {
    pr.classList.remove('hidden'); $('promptText').textContent = `${FOOD_TYPES[near.type].verb || 'Ambil'} ${FOOD_TYPES[near.type].name} — ${FOOD_TYPES[near.type].desc}`;
    if (isTouch) $('tUse').classList.add('ready');
    if (interactPressed) eatFood(near);
  } else { pr.classList.add('hidden'); if (isTouch) $('tUse').classList.remove('ready'); }
  interactPressed = false;
}

/* =====================================================================
   UPDATE: ENEMIES / ACORNS / WORLD
   ===================================================================== */
function enemyContact(e, dist, dy, bodyH) {
  if (state !== 'playing' || P.respawning) return;
  if (dist < 0.95 && dy > -0.8 && dy < bodyH) {
    if (P.vel.y < -1 && dy > bodyH * 0.38) { killEnemy(e, true); P.vel.y = 11; P.jumps = 1; }
    else if (P.attackT <= 0) hurtPlayer(e.pos.x, e.pos.z);
  }
}
function updateBat(e, dt, t) {
  const m = e.m;
  e.animT += dt;
  const flap = Math.sin(e.animT * (e.mode === 'swoop' ? 9 : 17)) * (e.mode === 'swoop' ? 0.35 : 0.85);
  m.wl.rotation.z = flap; m.wr.rotation.z = -flap;
  const tx = P.pos.x - e.pos.x, tz = P.pos.z - e.pos.z, dist = Math.hypot(tx, tz);
  const pHome = Math.hypot(P.pos.x - e.home.x, P.pos.z - e.home.z);
  const prev = _bt.copy(e.pos);
  e.cd -= dt;
  if (e.mode === 'hover') {
    const k = t * 0.7 + e.ph;
    const want = _bt2.set(e.home.x + Math.sin(k) * 1.6, e.home.y + Math.sin(t * 1.9 + e.ph) * 0.3, e.home.z + Math.cos(k * 0.8) * 1.6);
    e.pos.lerp(want, Math.min(1, dt * 2));
    if (state === 'playing' && !P.respawning && e.cd <= 0 && dist < 7.5 && pHome < 11 && Math.abs(P.pos.y - e.home.y) < 5) {
      e.mode = 'warn'; e.t = 0.6; e.alertT = 0.7; Sfx.screech();
    }
  } else if (e.mode === 'warn') {
    e.t -= dt; e.pos.x += Math.sin(t * 60) * 0.01;
    if (e.t <= 0) { e.mode = 'swoop'; e.t = 0; e.dir.set(P.pos.x - e.pos.x, P.pos.y + 0.6 - e.pos.y, P.pos.z - e.pos.z).normalize(); }
  } else if (e.mode === 'swoop') {
    e.t += dt; e.pos.addScaledVector(e.dir, 8.5 * dt);
    if (e.t > 0.95 || e.pos.y < groundAt(e.pos.x, e.pos.z).h + 0.35) { e.mode = 'return'; }
  } else if (e.mode === 'return') {
    const d = _bt2.copy(e.home).sub(e.pos); const l = d.length();
    if (l < 0.4) { e.mode = 'hover'; e.cd = rr(1.4, 2.4); } else e.pos.addScaledVector(d, Math.min(1, 4 * dt / l));
  }
  const gy = groundAt(e.pos.x, e.pos.z).h + 0.35, cy = ceilAt(e.pos.x, e.pos.z) - 0.4;
  e.pos.y = clamp(e.pos.y, gy, Math.max(gy, cy));
  const vx = e.pos.x - prev.x, vz = e.pos.z - prev.z;
  if (vx * vx + vz * vz > 1e-7) e.facing += wrapAngle(Math.atan2(vx, vz) - e.facing) * Math.min(1, dt * 8);
  if (e.mode === 'warn') e.facing = Math.atan2(tx, tz);
  m.root.position.copy(e.pos); m.root.rotation.y = e.facing;
  m.body.rotation.x = e.mode === 'swoop' ? 0.5 : 0;
  e.alertT -= dt; m.alert.visible = e.alertT > 0;
  const dy = (P.pos.y + 0.6) - e.pos.y;
  const d3 = Math.hypot(tx, tz);
  if (state === 'playing' && !P.respawning && d3 < 0.85 && Math.abs(dy) < 0.9) {
    if (P.vel.y < -1 && P.pos.y > e.pos.y - 0.2) { killEnemy(e, true); P.vel.y = 11; P.jumps = 1; }
    else if (P.attackT <= 0) hurtPlayer(e.pos.x, e.pos.z);
  }
}
const _bt = new V3(), _bt2 = new V3();
// Snowman: stands still and lobs snowballs at Tupi
const shots = [];
const shotGeo = new THREE.SphereGeometry(0.24, 12, 10), shotMat = new THREE.MeshStandardMaterial({ color: '#f4f8ff', roughness: 0.9 }), fireShotMat = new THREE.MeshBasicMaterial({ color: '#ffb347' });
function throwShot(from, tx, ty, tz, fire) {
  let s = shots.find(q => !q.alive);
  if (!s) { s = { m: new THREE.Mesh(shotGeo, shotMat), vel: new V3(), alive: false }; s.m.castShadow = true; scene.add(s.m); shots.push(s); }
  const d = Math.hypot(tx - from.x, tz - from.z), T = 0.45 + d / 13;
  s.m.position.copy(from); s.vel.set((tx - from.x) / T, (ty - from.y) / T + 0.5 * 20 * T, (tz - from.z) / T);
  s.alive = true; s.m.visible = true; s.life = 4; s.fire = !!fire; s.m.material = fire ? fireShotMat : shotMat; s.m.castShadow = !fire;
}
function updateShots(dt) {
  for (const s of shots) {
    if (!s.alive) continue;
    s.vel.y -= 20 * dt; s.m.position.addScaledVector(s.vel, dt); s.life -= dt;
    const p = s.m.position;
    if (s.fire && Math.random() < dt * 40) emit(p.clone(), { color: Math.random() < 0.5 ? '#ff7a1a' : '#ffd166', spread: 0.15, life: 0.35, size: 0.3, additive: true });
    const dx = p.x - P.pos.x, dy = p.y - (P.pos.y + 0.65), dz = p.z - P.pos.z;
    let hit = false;
    if (state === 'playing' && !P.respawning && dx * dx + dy * dy + dz * dz < 0.6 * 0.6) {
      if (P.attackT > 0) { Sfx.poof(); } else hurtPlayer(p.x - s.vel.x * 0.05, p.z - s.vel.z * 0.05);
      hit = true;
    }
    if (hit || p.y < groundAt(p.x, p.z, p.y + 0.3).h + 0.15 || s.life <= 0) {
      s.alive = false; s.m.visible = false;
      burst(p, 10, { color: s.fire ? '#ff9a3a' : '#ffffff', vel: [0, 2.5, 0], spread: 1.4, grav: 10, life: 0.5, size: 0.28, additive: s.fire });
    }
  }
}
function updateSnowman(e, dt, t) {
  const m = e.m;
  e.animT += dt;
  const tx = P.pos.x - e.pos.x, tz = P.pos.z - e.pos.z, dist = Math.hypot(tx, tz);
  const sees = state === 'playing' && !P.respawning && dist < 15 && Math.abs(P.pos.y - e.pos.y) < 6;
  if (sees) e.facing += wrapAngle(Math.atan2(tx, tz) - e.facing) * Math.min(1, dt * 4);
  e.cd -= dt;
  if (e.mode === 'idle') {
    m.arms[1].rotation.z = Math.sin(e.animT * 2) * 0.1; m.ball.visible = false;
    if (sees && e.cd <= 0 && dist > 2) { e.mode = 'wind'; e.t = 0.6; e.alertT = 0.6; m.ball.visible = true; }
  } else if (e.mode === 'wind') {
    e.t -= dt; m.arms[1].rotation.z = 1.6 * (1 - e.t / 0.6);
    if (e.t <= 0) {
      m.ball.visible = false; m.arms[1].rotation.z = -0.6; e.mode = 'idle'; e.cd = rr(1.8, 2.6);
      const lead = Math.min(0.6, dist / 14);
      throwShot(m.ball.getWorldPosition(_bt2), P.pos.x + P.vel.x * lead, P.pos.y + 0.6, P.pos.z + P.vel.z * lead, e.variant === 'idol'); Sfx.swish();
    }
  }
  m.body.rotation.z = Math.sin(e.animT * 3) * 0.03;
  m.head.rotation.y = Math.sin(e.animT * 1.3) * 0.15;
  e.pos.y = groundAt(e.pos.x, e.pos.z, e.pos.y + 0.3).h;
  m.root.position.copy(e.pos); m.root.rotation.y = e.facing;
  e.alertT -= dt; m.alert.visible = e.alertT > 0;
  enemyContact(e, dist, P.pos.y - e.pos.y, 2.2);
}
// Fish: circles under the surface, then leaps at Tupi in an arc
function leapTo(e, tx, ty, tz, T) { e.vel.set((tx - e.pos.x) / T, (ty - e.pos.y) / T + 0.5 * 20 * T, (tz - e.pos.z) / T); }
function updateFish(e, dt, t) {
  const m = e.m, wy = LV.water(e.home.x, e.home.z);
  e.animT += dt;
  const tx = P.pos.x - e.pos.x, tz = P.pos.z - e.pos.z, dist = Math.hypot(tx, tz);
  const pHome = Math.hypot(P.pos.x - e.home.x, P.pos.z - e.home.z);
  const prev = _bt.copy(e.pos);
  e.cd -= dt;
  if (e.mode === 'swim') {
    const k = t * 0.9 + e.ph;
    e.pos.lerp(_bt2.set(e.home.x + Math.sin(k) * e.r, wy - 0.32 + Math.sin(t * 3 + e.ph) * 0.05, e.home.z + Math.cos(k) * e.r), Math.min(1, dt * 3));
    if (state === 'playing' && !P.respawning && e.cd <= 0 && dist < 6.5 && pHome < 8 && P.pos.y < wy + 3.5 && P.pos.y > wy - 1.5) { e.mode = 'warn'; e.t = 0.55; e.alertT = 0.6; }
    if (Math.random() < dt * 2) emit(e.pos.clone().setY(wy + 0.05), { color: '#ffffff', spread: 0.3, life: 0.6, size: 0.18, grow: 1.5, opacity: 0.5 });
  } else if (e.mode === 'warn') {
    e.t -= dt; e.pos.y = wy - 0.15 + Math.sin(t * 40) * 0.04;
    if (Math.random() < 0.5) emit(e.pos.clone().setY(wy + 0.05), { color: '#ffffff', vel: [0, 1.2, 0], spread: 0.4, life: 0.4, size: 0.15 });
    if (e.t <= 0) { e.mode = 'leap'; e.t = 0; leapTo(e, P.pos.x + P.vel.x * 0.25, P.pos.y + 0.7, P.pos.z + P.vel.z * 0.25, 0.75); Sfx.plop(); burst(e.pos.clone().setY(wy), 10, { color: '#e8f8ff', vel: [0, 3, 0], spread: 1, grav: 12, life: 0.5, size: 0.3 }); }
  } else if (e.mode === 'leap' || e.mode === 'back') {
    e.t += dt; e.vel.y -= 20 * dt; e.pos.addScaledVector(e.vel, dt);
    const gy = groundAt(e.pos.x, e.pos.z).h, wsf = LV.water(e.pos.x, e.pos.z);
    if (e.vel.y < 0 && e.pos.y < wsf - 0.2 && wsf > gy + 0.5) { e.mode = 'swim'; e.cd = rr(1.6, 2.8); Sfx.plop(); burst(e.pos.clone().setY(wsf), 10, { color: '#e8f8ff', vel: [0, 3, 0], spread: 1, grav: 12, life: 0.5, size: 0.3 }); }
    else if (e.pos.y < gy + 0.2) {
      e.pos.y = gy + 0.2;
      if (e.mode === 'back' || e.t > 3) { e.pos.set(e.home.x, wy - 0.4, e.home.z); e.mode = 'swim'; e.cd = 2; }
      else { e.mode = 'back'; e.t = 0; leapTo(e, e.home.x, wy - 0.3, e.home.z, 0.9); }
    }
  }
  const vx = e.pos.x - prev.x, vz = e.pos.z - prev.z, vy = e.pos.y - prev.y;
  if (vx * vx + vz * vz > 1e-7) e.facing += wrapAngle(Math.atan2(vx, vz) - e.facing) * Math.min(1, dt * 10);
  if (e.mode === 'warn') e.facing = Math.atan2(tx, tz);
  m.root.position.copy(e.pos); m.root.rotation.y = e.facing;
  m.body.rotation.x = (e.mode === 'leap' || e.mode === 'back') ? -Math.atan2(vy, Math.hypot(vx, vz) + 1e-4) : 0;
  m.tail.rotation.y = Math.sin(e.animT * (e.mode === 'swim' ? 8 : 18)) * 0.5;
  e.alertT -= dt; m.alert.visible = e.alertT > 0;
  const dy = (P.pos.y + 0.6) - e.pos.y;
  if (state === 'playing' && !P.respawning && dist < 0.85 && Math.abs(dy) < 0.9 && e.mode !== 'swim') {
    if (P.vel.y < -1 && P.pos.y > e.pos.y - 0.2) { killEnemy(e, true); P.vel.y = 11; P.jumps = 1; }
    else if (P.attackT <= 0) hurtPlayer(e.pos.x, e.pos.z);
  }
}
function updateEnemies(dt, t) {
  updateShots(dt);
  for (const e of enemies) {
    const m = e.m;
    if (e.dead) {
      e.deadT += dt;
      if (e.kind === 'bat' || e.kind === 'fish') { e.pos.y -= dt * 6; m.root.position.copy(e.pos); m.root.rotation.z += dt * 12; }
      m.root.scale.set(1 + e.deadT * 2, Math.max(0.05, 1 - e.deadT * 4), 1 + e.deadT * 2);
      if (e.deadT > 0.3) m.root.visible = false;
      continue;
    }
    if (e.kind === 'bat') { updateBat(e, dt, t); continue; }
    if (e.kind === 'fish') { updateFish(e, dt, t); continue; }
    if (e.kind === 'snowman') { updateSnowman(e, dt, t); continue; }
    const dx = P.pos.x - e.pos.x, dz = P.pos.z - e.pos.z, dist = Math.hypot(dx, dz);
    const pHome = Math.hypot(P.pos.x - e.home.x, P.pos.z - e.home.z);
    const canChase = state === 'playing' && !P.respawning && dist < 8 && pHome < 10 && Math.abs(P.pos.y - e.pos.y) < 3;
    if (canChase && e.mode !== 'chase') { e.mode = 'chase'; e.alertT = 0.9; }
    if (!canChase && e.mode === 'chase') { e.mode = 'patrol'; e.target = null; e.wait = 1; }
    let vx = 0, vz = 0, sp = 0;
    if (e.mode === 'chase') { vx = dx / (dist || 1); vz = dz / (dist || 1); sp = 3.3; }
    else {
      if (!e.target) { e.wait -= dt; if (e.wait <= 0) { const a = rand() * 6.28, r = rr(1, 4.5); e.target = new V3(e.home.x + Math.sin(a) * r, 0, e.home.z + Math.cos(a) * r); } }
      else {
        const tx = e.target.x - e.pos.x, tz = e.target.z - e.pos.z, td = Math.hypot(tx, tz);
        if (td < 0.3) { e.target = null; e.wait = rr(0.8, 2.2); } else { vx = tx / td; vz = tz / td; sp = 1.5; }
      }
    }
    if (sp > 0) {
      const nx = e.pos.x + vx * sp * dt, nz = e.pos.z + vz * sp * dt;
      if (slopeAt(nx, nz) < 0.9 && baseHeight(nx, nz) > LV.killY + 3 && !(LV.water && LV.water(nx, nz) > baseHeight(nx, nz) - 0.1)) { e.pos.x = nx; e.pos.z = nz; }
      else e.target = null;
      pushOut(e.pos, 0.45, 1);
      e.facing += wrapAngle(Math.atan2(vx, vz) - e.facing) * Math.min(1, dt * 8);
    }
    e.pos.y = groundAt(e.pos.x, e.pos.z, e.pos.y + 0.2, 0.1).h;
    e.animT += dt * (sp > 0 ? sp * 3.2 : 2);
    m.root.position.copy(e.pos);
    m.root.rotation.y = e.facing;
    m.body.rotation.z = sp > 0 ? Math.sin(e.animT) * 0.14 : 0;
    m.body.position.y = sp > 0 ? Math.abs(Math.sin(e.animT)) * 0.08 : Math.sin(e.animT) * 0.02;
    m.feet[0].position.z = 0.05 + (sp > 0 ? Math.sin(e.animT) * 0.15 : 0);
    m.feet[1].position.z = 0.05 - (sp > 0 ? Math.sin(e.animT) * 0.15 : 0);
    e.alertT -= dt; m.alert.visible = e.alertT > 0; if (m.alert.visible) m.alert.position.y = 1.55 + Math.sin(e.alertT * 20) * 0.05;
    enemyContact(e, dist, P.pos.y - e.pos.y, 1.2);
  }
}
const ACORN_SVG = document.querySelector('#acornCount svg').outerHTML;
function flyAcorn(pos) {
  const v = pos.clone().project(camera);
  const x = (v.x * 0.5 + 0.5) * innerWidth, y = (-v.y * 0.5 + 0.5) * innerHeight;
  const el = document.createElement('div'); el.className = 'flyAcorn'; el.innerHTML = ACORN_SVG;
  el.style.transform = `translate(${x - 15}px,${y - 18}px) scale(1.2)`;
  document.body.appendChild(el);
  const tr = document.getElementById('acornNum').getBoundingClientRect();
  requestAnimationFrame(() => requestAnimationFrame(() => { el.style.transform = `translate(${tr.left - 40}px,${tr.top - 4}px) scale(.8)`; el.style.opacity = '0.6'; }));
  setTimeout(() => { el.remove(); updateAcornHUD(); }, 560);
}
function updateAcorns(dt, t) {
  P.comboT -= dt;
  const pc = P.pos.clone(); pc.y += 0.6;
  for (const a of acorns) {
    if (a.taken) continue;
    if (a.vel) { // dropped acorn physics
      a.delay -= dt; a.vel.y -= 20 * dt; a.base.addScaledVector(a.vel, dt);
      const gh = groundAt(a.base.x, a.base.z).h + 0.55;
      if (a.base.y < gh) { a.base.y = gh; a.vel.y *= -0.35; a.vel.x *= 0.6; a.vel.z *= 0.6; if (Math.abs(a.vel.y) < 0.5 && a.delay <= 0) a.vel = null; }
      a.g.position.copy(a.base);
    } else {
      a.g.position.set(a.base.x, a.base.y + Math.sin(t * 2.4 + a.phase) * 0.12, a.base.z);
    }
    a.m.rotation.y = t * 2.2 + a.phase;
    if (state !== 'playing' || P.respawning || a.delay > 0) continue;
    const d = a.g.position.distanceTo(pc);
    if (d < 2.4) a.attract = true;
    if (a.attract) { a.base.lerp(pc, Math.min(1, dt * 9)); a.vel = null; }
    if (d < 0.75) {
      a.taken = true; a.g.visible = false; P.acorns++;
      P.combo = P.comboT > 0 ? P.combo + 1 : 0; P.comboT = 1.1;
      Sfx.coin([0, 2, 4, 5, 7, 9, 11, 12][P.combo % 8]); flyAcorn(a.g.position);
      burst(a.g.position, 8, { color: '#ffd24a', spread: 2, life: 0.45, size: 0.28, additive: true });
      if (LV.onAcorn) LV.onAcorn();
    }
  }
}
function updatePlatforms(dt, t) {
  for (const p of platforms) {
    const ox = p.pos.x, oy = p.pos.y, oz = p.pos.z;
    if (p.move) p.move(p, t, dt);
    if (p.mode === 'x') p.pos.x = p.cx + Math.sin(t * p.sp + p.phase) * p.amp;
    if (p.mode === 'y') p.pos.y = p.base + (Math.sin(t * p.sp + p.phase) * 0.5 + 0.5) * p.amp;
    if (p.crumble) {
      const standing = P.onGround && P.groundCol === p.col;
      if (p.state === 'idle' && standing) { p.state = 'shake'; p.st = 0.65; Sfx.crack(); }
      if (p.state === 'shake') {
        p.st -= dt; p.grp.position.x = p.pos.x + Math.sin(t * 70) * 0.05;
        if (Math.random() < 0.4) emit(new V3(p.pos.x + rr(-1, 1), p.pos.y - 0.4, p.pos.z + rr(-1, 1)), { color: LV.dust || '#cdb89a', vel: [0, -1, 0], spread: 0.4, life: 0.6, size: 0.3, opacity: 0.7 });
        if (p.st <= 0) { p.state = 'fall'; p.fallV = 0; p.col.active = false; p.st = 3.6; }
      } else if (p.state === 'fall') {
        p.fallV += 22 * dt; p.pos.y -= p.fallV * dt; p.st -= dt;
        p.grp.visible = p.st > 2.4;
        if (p.st <= 0) { p.state = 'idle'; p.pos.y = p.base; p.col.active = true; p.grp.visible = true; p.grp.scale.setScalar(0.01); burst(p.pos, 10, { color: LV.crumbleColor || '#bba8ff', spread: 1.2, life: 0.5, size: 0.3, additive: true }); }
      }
      if (p.grp.scale.x < 1) p.grp.scale.setScalar(Math.min(1, p.grp.scale.x + dt * 3));
    }
    p.col.dx = p.pos.x - ox; p.col.dy = p.state === 'fall' ? 0 : p.pos.y - oy; p.col.dz = p.pos.z - oz;
    const hs = p.size / 2;
    p.col.minX = p.pos.x - hs; p.col.maxX = p.pos.x + hs; p.col.minZ = p.pos.z - hs; p.col.maxZ = p.pos.z + hs; p.col.maxY = p.pos.y; p.col.minY = p.pos.y - (p.thick || 0.6);
    if (p.state !== 'shake') p.grp.position.copy(p.pos); else { p.grp.position.y = p.pos.y; p.grp.position.z = p.pos.z; }
  }
}
const _ct = new V3(), _cp = new V3();
function camHitsCollider(x, y, z) {
  for (const c of colliders) {
    if (!c.active || c.noCam || y < c.minY - 0.2 || y > c.maxY + 0.2) continue;
    if (c.type === 'box') { if (x > c.minX - 0.2 && x < c.maxX + 0.2 && z > c.minZ - 0.2 && z < c.maxZ + 0.2) return true; }
    else if (c.r > 0.6) { const dx = x - c.x, dz = z - c.z; if (dx * dx + dz * dz < (c.r + 0.2) ** 2) return true; }
  }
  return false;
}
const compassEl = document.getElementById('compass'), cArrow = document.getElementById('cArrow'), cText = document.getElementById('cText');
function updateCompass() {
  const o = LV.objective && LV.objective();
  if (!o) { compassEl.style.opacity = 0; return; }
  const dx = o.x - P.pos.x, dz = o.z - P.pos.z, d = Math.hypot(dx, dz);
  const fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw), rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw);
  const ang = Math.atan2(dx * rx + dz * rz, dx * fx + dz * fz);
  cArrow.style.transform = `rotate(${ang}rad)`;
  cText.textContent = `${o.name} · ${Math.round(d)} m`;
  compassEl.style.opacity = d < 6 ? 0 : 1;
}
function updateCamera(dt, t) {
  const want = _ct.copy(P.pos); want.y += 1.15;
  if (state === 'menu') { cam.yaw += dt * 0.12; cam.zoom = 6.5; cam.pitch = lerp(cam.pitch, 0.18, dt); }
  cam.target.lerp(want, 1 - Math.exp(-dt * (P.respawning ? 30 : 9)));
  // auto-align behind Tupi while moving
  if (state === 'playing' && P.moving && t - cam.lastMouse > 1.3) {
    const desired = P.facing + Math.PI, diff = wrapAngle(desired - cam.yaw);
    if (Math.abs(diff) < 2.3) cam.yaw += diff * Math.min(1, dt * 1.4);
  }
  // collision with terrain / ceiling / structures: shorten boom
  let allowed = cam.zoom;
  const cp = Math.cos(cam.pitch), sx = Math.sin(cam.yaw) * cp, sy = Math.sin(cam.pitch), sz = Math.cos(cam.yaw) * cp;
  for (let i = 1; i <= 14; i++) {
    const d = cam.zoom * i / 14;
    const x = cam.target.x + sx * d, y = cam.target.y + sy * d, z = cam.target.z + sz * d;
    if (baseHeight(x, z) + 0.45 > y || (LV.ceil && LV.ceil(x, z) - 0.45 < y) || camHitsCollider(x, y, z)) { allowed = Math.max(1.2, d * 0.85); break; }
  }
  cam.dist = allowed < cam.dist ? lerp(cam.dist, allowed, Math.min(1, dt * 18)) : lerp(cam.dist, allowed, Math.min(1, dt * 3));
  _cp.set(cam.target.x + sx * cam.dist, cam.target.y + sy * cam.dist, cam.target.z + sz * cam.dist);
  const minY = baseHeight(_cp.x, _cp.z) + 0.4; if (_cp.y < minY) _cp.y = minY;
  if (LV.water) { const wy = LV.water(_cp.x, _cp.z) + 0.35; if (_cp.y < wy) _cp.y = wy; }
  if (LV.ceil) { const maxY = LV.ceil(_cp.x, _cp.z) - 0.35; if (_cp.y > maxY) _cp.y = Math.max(maxY, cam.target.y); }
  if (cam.shake > 0) { cam.shake -= dt; const k = cam.shake * 0.5; _cp.x += rr(-k, k); _cp.y += rr(-k, k); }
  camera.position.copy(_cp);
  camera.lookAt(cam.target.x, cam.target.y + 0.25, cam.target.z);
  const hsp = Math.hypot(P.vel.x, P.vel.z);
  const fov = 60 + (state === 'playing' ? clamp((hsp - 5.5) / 4, 0, 1) * 7 : 0);
  if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = lerp(camera.fov, fov, Math.min(1, dt * 5)); camera.updateProjectionMatrix(); }
  updateCompass();
  sky.position.copy(camera.position);
  sun.position.copy(P.pos).addScaledVector(SUN_DIR, 70); sun.target.position.copy(P.pos);
}
const _rp = new V3();
function animateTupi(dt, t) {
  const r = tupi;
  const hs = Math.hypot(P.vel.x, P.vel.z), run = clamp(hs / 9, 0, 1), move = clamp(hs / 3, 0, 1);
  P.animT += dt * (4 + hs * 1.55);
  const s = Math.sin(P.animT);
  r.root.position.copy(P.pos);
  // footsteps
  const ph = Math.sign(s);
  if (state === 'playing' && P.onGround && hs > 1.5 && ph !== P.lastPh) { if (P.wade) { Sfx.swim(); emit(P.pos.clone().setY(LV.water(P.pos.x, P.pos.z) + 0.05), { color: '#ffffff', vel: [0, 1.5, 0], spread: 0.5, life: 0.4, size: 0.25, grav: 8 }); } else Sfx.step(); }
  P.lastPh = ph;
  // blob shadow under Tupi
  const gb = groundAt(P.pos.x, P.pos.z, P.pos.y + 0.05);
  const hgt = Math.max(0, P.pos.y - gb.h);
  blob.position.set(P.pos.x, gb.h + 0.04, P.pos.z);
  blob.scale.setScalar(clamp(1 - hgt * 0.12, 0.45, 1));
  blob.material.opacity = clamp(0.42 - hgt * 0.05, 0.12, 0.42);
  blob.visible = !P.respawning && !P.swim;
  let spin = 0;
  if (P.attackT > 0) spin = (1 - P.attackT / 0.42) * Math.PI * 2;
  r.root.rotation.y = P.facing + spin;
  P.squash = Math.max(0, P.squash - dt * 5);
  const sq = P.squash;
  const st = !P.onGround && P.vel.y > 4 ? clamp((P.vel.y - 4) / 8, 0, 1) * 0.12 : 0;
  r.root.scale.set(1 + sq * 0.18 - st * 0.5, 1 - sq * 0.22 + st, 1 + sq * 0.18 - st * 0.5);
  if (P.swim) {
    const k = Math.sin(t * 7), k2 = Math.cos(t * 7);
    r.legs[0].rotation.x = k * 0.8; r.legs[1].rotation.x = -k * 0.8;
    r.arms[0].rotation.x = -1.3 + k2 * 0.9; r.arms[1].rotation.x = -1.3 - k2 * 0.9; r.arms[0].rotation.z = -0.4; r.arms[1].rotation.z = 0.4;
    r.body.rotation.x = 0.35 + move * 0.25; r.body.position.y = Math.sin(t * 3) * 0.04;
    r.tail.rotation.x = -0.75 + Math.sin(t * 3.5) * 0.12; r.head.rotation.x = -0.3;
    const wy = LV.water(P.pos.x, P.pos.z);
    P.rippleT = (P.rippleT || 0) - dt;
    if (P.rippleT <= 0) { P.rippleT = move > 0.3 ? 0.12 : 0.45; emit(_rp.set(P.pos.x, wy + 0.04, P.pos.z), { color: '#ffffff', spread: 0.15, life: 0.9, size: 0.6, grow: 2.2, opacity: 0.45, drag: 3 }); if (move > 0.3 && state === 'playing') Sfx.swim(); }
  } else if (P.onGround) {
    r.legs[0].rotation.x = s * 0.95 * move; r.legs[1].rotation.x = -s * 0.95 * move;
    r.arms[0].rotation.x = -s * 0.8 * move; r.arms[1].rotation.x = s * 0.8 * move;
    r.arms[0].rotation.z = -0.15; r.arms[1].rotation.z = 0.15;
    r.body.position.y = Math.abs(s) * 0.07 * move + Math.sin(t * 2.2) * 0.012 * (1 - move);
    r.body.rotation.x = run * 0.22;
    r.tail.rotation.x = -0.1 + Math.sin(P.animT * 0.5) * 0.14 * move + Math.sin(t * 1.8) * 0.05 - run * 0.35;
    r.head.rotation.x = -run * 0.15;
  } else {
    const up = P.vel.y > 0;
    r.legs[0].rotation.x = up ? -0.7 : 0.35; r.legs[1].rotation.x = up ? 0.4 : -0.25;
    r.arms[0].rotation.x = -2.4; r.arms[1].rotation.x = -2.4; r.arms[0].rotation.z = -0.5; r.arms[1].rotation.z = 0.5;
    r.body.rotation.x = up ? -0.1 : 0.15;
    r.tail.rotation.x = up ? -0.5 : 0.35;
    r.body.position.y = 0;
  }
  if (P.flip > 0) { P.flip = Math.min(1, P.flip); r.body.rotation.x = -(1 - P.flip) * Math.PI * 2; P.flip -= dt * 2.4; if (P.flip <= 0) P.flip = 0; }
  if (P.attackT > 0) { r.tail.rotation.x = -1.2; r.arms[0].rotation.z = -1.3; r.arms[1].rotation.z = 1.3; }
  r.tail.rotation.z = Math.sin(t * 1.3) * 0.06;
  r.root.visible = P.invuln > 0 && state === 'playing' ? Math.floor(t * 14) % 2 === 0 : true;
  if (state === 'menu') { // little idle wave
    r.arms[1].rotation.z = 2.4 + Math.sin(t * 6) * 0.4; r.arms[1].rotation.x = 0;
  }
}
function updateWorld(dt, t) {
  timeU.value = t;
  if (LV.update) LV.update(dt, t);
  // foods bob
  for (const f of foods) if (!f.taken && f.g.userData.spin) { f.g.userData.spin.rotation.y = t * 1.5; f.g.userData.spin.position.y = (f.g.userData.spinY ?? (f.type === 'crystal' ? 0.9 : 0.7)) + Math.sin(t * 2.5) * 0.1; }
  // motes follow player
  motes.position.set(Math.floor(P.pos.x / 50) * 50, P.pos.y, Math.floor(P.pos.z / 50) * 50);
  const mp = motes.geometry.attributes.position;
  for (let i = 0; i < mp.count; i++) { let y = mp.getY(i) + dt * 0.25; if (y > 8) y = 0; mp.setY(i, y); mp.setX(i, mp.getX(i) + Math.sin(t + i) * dt * 0.2); }
  mp.needsUpdate = true;
}

/* =====================================================================
   LOOP
   ===================================================================== */
const clock = new THREE.Clock();
let hitStop = 0;
let simT = 0;
function frame() {
  requestAnimationFrame(frame);
  const raw = clock.getDelta(); trackFps(raw);
  let dt = Math.min(raw, 1 / 30);
  if (hitStop > 0) { hitStop -= dt; dt *= 0.08; }
  step(dt);
}
function step(dt) {
  simT += dt;
  const t = simT;
  if (state === 'playing') {
    playTime += dt;
    updatePlatforms(dt, t);
    updatePlayer(dt);
  } else if (state !== 'paused') updatePlatforms(dt, t);
  if (state !== 'paused') {
    updateEnemies(state === 'playing' ? dt : dt * 0.6, t);
    updateAcorns(dt, t);
    updateWorld(dt, t);
    updateParticles(dt);
    animateTupi(dt, t);
  }
  updateCamera(state === 'paused' ? 0 : dt, t);
  renderer.render(scene, camera);
}
// debug helpers (used for automated testing)
const sim = (secs, fn) => { const n = Math.round(secs * 60); for (let i = 0; i < n; i++) { if (fn) fn(i); step(1 / 60); } };
const bench = (n = 30) => { const gl = renderer.getContext(); gl.finish(); const t0 = performance.now(); for (let i = 0; i < n; i++) step(1 / 60); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); return (performance.now() - t0) / n; };
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); applyPixelRatio(); renderer.setSize(innerWidth, innerHeight); });

/* =====================================================================
   BOOT (called after the world file has run)
   ===================================================================== */
function bootGame() {
  flushBatch();
  TOTAL_ACORNS = acorns.length + enemies.length * 2;
  P.pos.copy(LV.start);
  P.pos.y = groundAt(P.pos.x, P.pos.z).h;
  for (const k of Object.keys(PROGRESS.abilities)) if (PROGRESS.abilities[k] && ABILITIES[k]) grantAbility(k, true);
  cam.target.copy(P.pos).y += 1.15;
  cam.yaw = (LV.startYaw || 0) + 0.6;
  applyQuality();
  Sfx.setLevelAudio(LV.audio || {});
  document.title = `TUPI – ${LV.worldName}`;
  if (hostWin !== window) { try { hostWin.document.title = document.title; hostWin.history.replaceState(null, '', '?level=' + LV.id); } catch { } }
  if (isTouch) {
    const fb = $('btnFull'), sync = () => fb.classList.toggle('on', isFull());
    fb.onclick = () => { Sfx.init(); if (isFull()) exitFullscreen(); else goFullscreen(); setTimeout(sync, 400); };
    hostWin.document.addEventListener('fullscreenchange', sync); sync();
  }
  $('startSub').textContent = `${LV.worldName} — ${LV.title}`;
  $('startDesc').innerHTML = LV.desc;
  renderWorlds($('startWorlds'), true);
  state = 'menu';
  $('loading').classList.add('hidden');
  showScreen('screenStart');
  renderHearts(); updateMission();
  frame();
  window.__tupi = { sim, bench, keys, renderer, colliders, P, cam, enemies, acorns, platforms, hazards, foods, LV, scene, get state() { return state; }, set state(v) { state = v; } };
}
