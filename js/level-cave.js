/* TUPI — World 2: Dark Cave */
(() => {
'use strict';
/* =====================================================================
   CAVE SHAPE (floor + ceiling functions shared by meshes and physics)
   ===================================================================== */
// rooms: [center z, half length, half width]
const ROOMS = [[52, 8, 11], [17, 7, 10.5], [-14, 9, 12], [-66, 10, 15], [-94, 5, 8]];
const CORR = 4;                               // corridor half width
const CHASM = { z: -14, half: 5.5 };
const SPIKE_Z0 = 21, SPIKE_ROWS = 6, SPIKE_HALF = 10;
const CRUSH_Z = [-34, -40, -46];
const DOOR_Z = -83.5;
const KILL_Y = -8;
function cpath(z) { return Math.sin(z * 0.045) * 6 + Math.sin(z * 0.017 + 2) * 5; }
function roomK(z) { let k = 0; for (const [zc, hl] of ROOMS) k = Math.max(k, 1 - smoothstep(hl, hl + 6, Math.abs(z - zc))); return k; }
function widthAt(z) { let w = CORR; for (const [zc, hl, wd] of ROOMS) w = Math.max(w, lerp(CORR, wd, 1 - smoothstep(hl, hl + 6, Math.abs(z - zc)))); return w; }
function baseAt(z) { return -smoothstep(34, 26, z) * 1.5 - smoothstep(-24, -30, z) * 1.0 - smoothstep(-52, -60, z) * 1.0 + smoothstep(-86, -98, z) * 2.5; }
const inSpikeHall = (z) => z < SPIKE_Z0 + 1.6 && z > SPIKE_Z0 - SPIKE_ROWS * 2 + 0.4;
function caveHeight(x, z) {
  const b = baseAt(z), w = widthAt(z);
  const dp = Math.abs(x - cpath(z));
  const flat = inSpikeHall(z) ? 0 : 1;
  let h = b + fbm(x * 0.16, z * 0.16) * 0.45 * smoothstep(1.2, 4, dp) * flat;
  const wn = vnoise(x * 0.25 + 9, z * 0.25) * 0.8 + vnoise(x * 0.7, z * 0.7) * 0.25;
  const wall = smoothstep(w, w + 2.5, dp + wn);
  h += wall * (14 + fbm(x * 0.2, z * 0.2) * 2);
  const cd = Math.abs(z - CHASM.z);
  if (cd < CHASM.half + 1.5) h = lerp(h, -14, (1 - smoothstep(CHASM.half, CHASM.half + 1.5, cd)) * (1 - wall));
  // entrance / exit tunnels: end walls with a narrow passage toward the daylight
  const tun = smoothstep(1.4, 3.2, dp);
  h += smoothstep(62, 67, z) * 14 * tun + smoothstep(-98, -102, z) * 14 * tun;
  return h;
}
function caveCeil(x, z) {
  const b = baseAt(z), w = widthAt(z), rk = roomK(z);
  const dp = Math.abs(x - cpath(z));
  let c = b + 6.2 + rk * 4.5;
  c -= smoothstep(w * 0.4, w + 1.5, dp) * (1.8 + rk * 2.5);
  const doorK = 1 - smoothstep(2, 6, Math.abs(z - DOOR_Z));
  c += doorK * 1.6;
  c -= Math.max(0, vnoise(x * 0.55 + 7, z * 0.55 - 3)) * 1.1 * (1 - doorK);
  c -= smoothstep(60, 67, z) * 2.6 + smoothstep(-95, -101, z) * 2.4;
  return c;
}
setLevel({
  id: 'cave', title: 'Gua Gelap', worldName: 'Dark Cave', height: caveHeight, ceil: caveCeil, killY: KILL_Y,
  bounds: { minX: -30, maxX: 30, minZ: -100, maxZ: 64.5 },
  env: { sky: false, fog: ['#0d0a15', 9, 46], hemi: ['#8a7cc0', '#241d30', 0.62], sun: 0, shadows: false, exposure: 1.2, motes: '#8ff3ff' },
  dust: '#8a7f99', exitColor: '#fff1c4', startYaw: 0,
  enemyName: 'Musuh Gua', allEnemiesMsg: ['Semua musuh gua kalah!', 'Gua jadi lebih aman ⭐'],
  intro: ['Dark Cave', 'Temukan 3 Kristal Cahaya untuk membuka Pintu Gua!'],
  desc: 'Tupi masuk ke <b>Gua Gelap</b>! Waspadai stalaktit jatuh, lantai berduri, pijakan rapuh, dan batu penghancur. Temukan 3 Kristal Cahaya untuk membuka Pintu Gua lalu keluar menuju cahaya.',
  next: 'river', winTitle: 'Dark Cave Selesai!', winText: 'Tupi berhasil keluar dari gua! Petualangan berikutnya — <b>River Valley</b> — segera hadir.',
  audio: { bpm: 84, prog: [[57, 60, 64], [53, 57, 60], [50, 53, 57], [52, 56, 59]], mel: [76, 0, 0, 72, 0, 0, 74, 0, 72, 0, 0, 69, 0, 0, 0, 0, 69, 0, 72, 0, 74, 0, 76, 0, 74, 0, 0, 71, 0, 0, 68, 0], lead: 'triangle', leadVol: 0.06, echo: 0.32, echoTime: 0.33 },
});
const S = (z, off) => cpath(z) + Math.sign(off) * Math.min(Math.abs(off), widthAt(z) - 1.6);   // point beside the path, kept inside the cave

/* =====================================================================
   FLOOR + CEILING MESHES (glowing moss via a custom attribute)
   ===================================================================== */
const caveMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
caveMat.onBeforeCompile = (sh) => {
  sh.uniforms.uTime = timeU;
  sh.vertexShader = 'attribute float aGlow;\nvarying float vGlow;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow;');
  sh.fragmentShader = 'uniform float uTime;\nvarying float vGlow;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>',
    '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(0.12, 0.85, 0.72) * vGlow * (0.8 + 0.2 * sin(uTime * 1.3 + vGlow * 14.0));');
};
{
  const X0 = -34, X1 = 34, Z0 = -106, Z1 = 72;
  // floor
  const geo = new THREE.PlaneGeometry(X1 - X0, Z1 - Z0, 136, 356);
  geo.rotateX(-Math.PI / 2); geo.translate((X0 + X1) / 2, 0, (Z0 + Z1) / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, caveHeight(p.getX(i), p.getZ(i)));
  geo.computeVertexNormals();
  const n = geo.attributes.normal, cols = new Float32Array(p.count * 3), glow = new Float32Array(p.count);
  const cA = new THREE.Color('#4a4258'), cB = new THREE.Color('#5d536b'), cPath = new THREE.Color('#6f6259'), cPath2 = new THREE.Color('#605449');
  const cW = new THREE.Color('#3d3549'), cW2 = new THREE.Color('#5a4f66'), cDeep = new THREE.Color('#120f18'), cMoss = new THREE.Color('#2c5f57');
  const c = new THREE.Color(), t = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ny = n.getY(i), b = baseAt(z);
    c.copy(cA).lerp(cB, vnoise(x * 0.3, z * 0.3) * 0.5 + 0.5).multiplyScalar(0.9 + vnoise(x * 0.9, z * 0.9) * 0.1);
    const dp = Math.abs(x - cpath(z));
    const pm = 1 - smoothstep(1.3, 2.3 + vnoise(x * 0.5, z * 0.5) * 0.5, dp);
    if (pm > 0) { t.copy(cPath).lerp(cPath2, vnoise(x * 1.4, z * 1.4) * 0.5 + 0.5); c.lerp(t, pm * 0.85); }
    const rm = smoothstep(0.8, 0.5, ny);
    if (rm > 0) { t.copy(cW).lerp(cW2, Math.sin(y * 2.6 + vnoise(x * .3, z * .3) * 2) * 0.5 + 0.5); c.lerp(t, rm); }
    if (y < b - 1) c.lerp(cDeep, smoothstep(b - 1, -11, y));
    let g = smoothstep(0.3, 0.75, vnoise(x * 0.3 + 4, z * 0.3 - 2)) * (1 - pm) * smoothstep(0.55, 0.85, ny) * (y < b + 1.2 ? 1 : 0);
    g *= 0.35 + 0.65 * smoothstep(widthAt(z) * 0.4, widthAt(z), dp);
    if (inSpikeHall(z) && dp < SPIKE_HALF + 0.5) g = 0;
    if (g > 0) c.lerp(cMoss, g * 0.8);
    glow[i] = g * 0.55;
    cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  geo.setAttribute('aGlow', new THREE.BufferAttribute(glow, 1));
  scene.add(new THREE.Mesh(geo, caveMat));

  // ceiling (faces down)
  const cg = new THREE.PlaneGeometry(X1 - X0, Z1 - Z0, 113, 296);
  cg.rotateX(Math.PI / 2); cg.translate((X0 + X1) / 2, 0, (Z0 + Z1) / 2);
  const cp = cg.attributes.position;
  for (let i = 0; i < cp.count; i++) cp.setY(i, caveCeil(cp.getX(i), cp.getZ(i)));
  cg.computeVertexNormals();
  const cc = new Float32Array(cp.count * 3), cgl = new Float32Array(cp.count);
  const k1 = new THREE.Color('#2b2534'), k2 = new THREE.Color('#41384d'), kv = new THREE.Color('#3f5f7a');
  for (let i = 0; i < cp.count; i++) {
    const x = cp.getX(i), z = cp.getZ(i);
    c.copy(k1).lerp(k2, vnoise(x * 0.35 + 2, z * 0.35) * 0.5 + 0.5);
    const vein = smoothstep(0.82, 0.95, 1 - Math.abs(vnoise(x * 0.18 + 1, z * 0.18 + 6)));
    if (vein > 0) c.lerp(kv, vein * 0.6);
    cgl[i] = vein * 0.35;
    cc[i * 3] = c.r; cc[i * 3 + 1] = c.g; cc[i * 3 + 2] = c.b;
  }
  cg.setAttribute('color', new THREE.BufferAttribute(cc, 3));
  cg.setAttribute('aGlow', new THREE.BufferAttribute(cgl, 1));
  scene.add(new THREE.Mesh(cg, caveMat));
}

/* =====================================================================
   PROP HELPERS
   ===================================================================== */
const glowBatch = [];
const LIGHTS = [];         // light sources picked by the dynamic light pool
const addLight = (x, y, z, color, int) => { const s = { pos: new V3(x, y, z), color: new THREE.Color(color), int, off: false }; LIGHTS.push(s); return s; };
const glowSprites = [];
function addGlowSprite(x, y, z, color, size, op = 0.5) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending }));
  s.position.set(x, y, z); s.scale.setScalar(size); scene.add(s); glowSprites.push({ s, op, ph: rand() * 6 }); return s;
}
const ROCK = ['#4b4357', '#564d63', '#40394b', '#5e5470'];
const CONE6 = new THREE.ConeGeometry(1, 1, 6);
const rockC = () => ROCK[Math.floor(rand() * ROCK.length)];
function addStalagmite(x, z, s, collide = true) {
  const y = baseHeight(x, z) - 0.15, col = rockC();
  addGeo(G.cone, col, x, y + 0.8 * s, z, 0.5 * s, 1.6 * s, 0.5 * s, rr(-0.06, 0.06), rand() * 3, rr(-0.06, 0.06), 0.08);
  addGeo(G.cone, col, x + 0.35 * s, y + 0.42 * s, z + 0.2 * s, 0.28 * s, 0.84 * s, 0.28 * s, 0, 0, 0, 0.08);
  if (collide) addCylCol(x, z, 0.42 * s, y, y + 1.4 * s);
}
function addStalactite(x, z, len, r) {
  const c = ceilAt(x, z) + 0.3;
  addGeo(G.cone, rockC(), x, c - len / 2, z, r, len, r, Math.PI, rand() * 3, 0, 0.08);
}
const CRY = [['#7ff6ff', '#2bc4e6'], ['#c9a2ff', '#8a5cf0'], ['#ff8fe0', '#d457b5'], ['#8dffcf', '#36cf92']];
function addCrystalCluster(x, z, s, pal, light = false, y0, collide = false) {
  const y = (y0 ?? baseHeight(x, z)) - 0.1, [c1, c2] = CRY[pal];
  useBatch(glowBatch);
  const k = 3 + Math.floor(rand() * 3);
  for (let i = 0; i < k; i++) {
    const a = rand() * 6.28, tilt = i === 0 ? rr(0, 0.15) : rr(0.25, 0.7), h = (i === 0 ? 1.5 : rr(0.6, 1.2)) * s, r = (i === 0 ? 0.2 : rr(0.09, 0.15)) * s;
    const dx = Math.sin(a) * Math.sin(tilt), dy = Math.cos(tilt), dz = Math.cos(a) * Math.sin(tilt);
    const ox = x + Math.sin(a) * 0.18 * s, oz = z + Math.cos(a) * 0.18 * s;
    const rx = Math.cos(a) * tilt, rz = -Math.sin(a) * tilt;
    addGeo(G.cyl6, i % 2 ? c1 : c2, ox + dx * h / 2, y + dy * h / 2, oz + dz * h / 2, r, h, r, rx, 0, rz, 0.06);
    addGeo(CONE6, c1, ox + dx * (h + r * 0.8), y + dy * (h + r * 0.8), oz + dz * (h + r * 0.8), r, r * 1.6, r, rx, 0, rz, 0.04);
  }
  useBatch(batch);
  addGlowSprite(x, y + 0.8 * s, z, c1, 2.6 * s, 0.38);
  if (light) addLight(x, y + 1.0 * s, z, c1, 9 * s);
  if (collide) addCylCol(x, z, 0.4 * s, y, y + 1.3 * s);
}
function addShroomPatch(x, z, s = 1) {
  const pals = ['#ff8ae0', '#8af7ff', '#c79bff'], col = pals[Math.floor(rand() * 3)];
  for (let k = 0; k < 3; k++) {
    const xx = x + rr(-0.5, 0.5), zz = z + rr(-0.5, 0.5), y = baseHeight(xx, zz), sc = s * rr(0.6, 1.1);
    addGeo(G.cyl, '#d9d1ea', xx, y + 0.18 * sc, zz, 0.05 * sc, 0.36 * sc, 0.05 * sc);
    useBatch(glowBatch);
    addGeo(G.sph, col, xx, y + 0.38 * sc, zz, 0.22 * sc, 0.1 * sc, 0.22 * sc, 0, 0, 0, 0.1);
    useBatch(batch);
  }
  addGlowSprite(x, baseHeight(x, z) + 0.5, z, col, 1.4 * s, 0.35);
}
function addPillar(x, z, r, top, mossy = true) {
  const b = baseHeight(x, z) - 0.6;
  addGeo(G.cyl6, rockC(), x, (top + b) / 2, z, r, top - b, r, 0, rand(), 0, 0.1);
  if (mossy) { useBatch(glowBatch); addGeo(G.cyl6, '#2f8c7a', x, top + 0.03, z, r * 1.03, 0.08, r * 1.03, 0, rand(), 0, 0.05); useBatch(batch); }
  return addCylCol(x, z, r, b, top + 0.06);
}
const rockMat = new THREE.MeshStandardMaterial({ color: '#6a6078', roughness: 0.95, flatShading: true });
const ironMat = new THREE.MeshStandardMaterial({ color: '#3d3a44', roughness: 0.45, metalness: 0.7 });

/* =====================================================================
   HAND-PLACED STRUCTURES
   ===================================================================== */
const START = new V3(cpath(59), 0, 59); START.y = baseHeight(START.x, START.z);
reserve(START.x, START.z, 4);

// --- Daylight openings (entrance behind, exit ahead)
const OPENINGS = [];
function addOpening(z, dir, color, int) {
  const x = cpath(z), y = baseAt(z);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(6, 5), new THREE.MeshBasicMaterial({ color, fog: false }));
  m.position.set(x, y + 2.2, z); m.rotation.y = dir > 0 ? Math.PI : 0; scene.add(m);
  const glowS = addGlowSprite(x, y + 1.8, z + dir * -1.5, color, 9, 0.55);
  const l = new THREE.PointLight(color, int, 26, 1.2); l.position.set(x, y + 2.2, z - dir * 4); scene.add(l);
  OPENINGS.push({ m, glowS, l, base: int });
  return m;
}
addOpening(70, 1, '#d6ecff', 32);
const EXIT = addOpening(-104, -1, '#fff1c4', 40);

// --- Entrance hall: mine cart + rails + sign
{
  const z0 = 50, cx = S(z0, -6.5), cy = baseHeight(cx, z0);
  for (let z = 43; z < 60; z += 0.9) { const x = S(z, -6.5), y = baseHeight(x, z); addGeo(G.box, '#5b4330', x, y + 0.05, z, 1.6, 0.1, 0.25); }
  for (const s of [-0.55, 0.55]) for (let z = 43; z < 60; z += 2) { const x = S(z + 1, -6.5) + s, y = baseHeight(x, z + 1); addGeo(G.box, '#77727f', x, y + 0.16, z + 1, 0.08, 0.08, 2.02); }
  addGeo(G.box, '#6b4a2e', cx, cy + 0.85, z0, 1.6, 0.9, 2.3);
  addGeo(G.box, '#4a3322', cx, cy + 1.27, z0, 1.42, 0.06, 2.1);
  for (const dz of [-0.8, 0.8]) addGeo(G.box, '#3d3a44', cx, cy + 0.85, z0 + dz, 1.66, 0.95, 0.12);
  for (const sx of [-0.8, 0.8]) for (const dz of [-0.7, 0.7]) addGeo(G.cyl, '#2d2a33', cx + sx, cy + 0.3, z0 + dz, 0.26, 0.12, 0.26, 0, 0, Math.PI / 2);
  // crystal load in the cart
  addCrystalCluster(cx, z0, 0.55, 1, false, cy + 1.25);
  addBoxCol(cx, cy - 0.2, z0, 1.6, 1.5, 2.3);
  reserve(cx, z0, 3);
  // warning sign
  const sx = S(56, 3.4), sz = 56, sy = baseHeight(sx, sz);
  addGeo(G.box, '#6b4a2e', sx, sy + 0.8, sz, 0.16, 1.6, 0.16);
  addGeo(G.box, '#8a6a42', sx, sy + 1.45, sz, 1.1, 0.7, 0.1, 0, -0.3, 0);
  addGeo(new THREE.ConeGeometry(0.28, 0.42, 3), '#ffcf3a', sx - 0.02, sy + 1.45, sz + 0.06, 1, 1, 0.3, 0, -0.3, 0);
  addCylCol(sx, sz, 0.2, sy, sy + 1.7); reserve(sx, sz, 1.5);
}

// --- Crystal 1: stepping pillars on the side of the entrance hall
const CRYSTALS = [];
{
  const steps = [[4.6, 50.2, 1.0], [6.6, 47.4, 2.0], [8.7, 49.6, 3.0]];
  const g0 = baseAt(49);
  steps.forEach(([off, z, lvl], i) => {
    const x = cpath(z) + off, top = g0 + lvl;
    addPillar(x, z, i === 2 ? 1.15 : 0.85, top);
    if (i === 2) CRYSTALS.push({ x, z, y: top + 0.08 });
    reserve(x, z, 2);
  });
}
// --- Crystal 2: island inside the chasm
const ISLAND = { x: cpath(CHASM.z) + 7.5, z: CHASM.z };
{
  const top = baseAt(CHASM.z) + 0.15;
  addPillar(ISLAND.x, ISLAND.z, 1.45, top);
  // rock skirt to make it look like a spire rising from the abyss
  addGeo(G.cone, '#3d3549', ISLAND.x, top - 6, ISLAND.z, 1.9, 12, 1.9, Math.PI, 0.4, 0, 0.1);
  CRYSTALS.push({ x: ISLAND.x, z: ISLAND.z, y: top + 0.08 });
}
// --- Crystal 3: spiral pillars + dais in the crystal hall
const DAIS = { x: S(-66, -7.5), z: -66 };
{
  const g0 = baseHeight(DAIS.x, DAIS.z), top = g0 + 3.4;
  addPillar(DAIS.x, DAIS.z, 2.0, top);
  const toPath = Math.atan2(cpath(-66) - DAIS.x, 0.0001);
  [0.9, 1.8, 2.7].forEach((lvl, i) => {
    const a = toPath + 0.15 + (i - 0) * -0.9 - 0.4;
    const x = DAIS.x + Math.sin(a) * 4.3, z = DAIS.z + Math.cos(a) * 4.3;
    addPillar(x, z, 0.85, g0 + lvl);
    DAIS['p' + i] = new V3(x, g0 + lvl, z);
  });
  CRYSTALS.push({ x: DAIS.x, z: DAIS.z, y: top + 0.08 });
  for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28 + 0.3, r = rr(5.6, 7); const x = DAIS.x + Math.sin(a) * r, z = DAIS.z + Math.cos(a) * r; if (Math.abs(x - cpath(z)) < 3) continue; addCrystalCluster(x, z, rr(0.7, 1.1), i % 4, i % 2 === 0); }
  reserve(DAIS.x, DAIS.z, 8);
}

// --- Mine support beams with lanterns (corridors)
const LANTERNS = [];
for (const z of [41, 1.5, -28.5, -54.5]) {
  const px = cpath(z), y = baseAt(z);
  for (const s of [-1, 1]) {
    const x = px + s * 3.3, gy = baseHeight(x, z) - 0.3;
    addGeo(G.box, '#6b4a2e', x, (gy + y + 4.3) / 2, z, 0.34, y + 4.3 - gy, 0.34, 0, 0, s * 0.04);
    addCylCol(x, z, 0.24, gy, y + 4.3);
  }
  addGeo(G.box, '#7a5634', px, y + 4.45, z, 7.6, 0.34, 0.4);
  for (const s of [-1, 1]) addGeo(G.box, '#5f4329', px + s * 2.7, y + 4.0, z, 0.22, 1.1, 0.22, 0, 0, s * 0.75);
  const lx = px + 1.5, ly = y + 3.85;
  addGeo(G.cyl6, '#26232c', lx, ly + 0.42, z, 0.02, 0.5, 0.02);
  addGeo(G.box, '#2e2a33', lx, ly, z, 0.26, 0.34, 0.26);
  useBatch(glowBatch); addGeo(G.box, '#ffc65a', lx, ly, z, 0.2, 0.26, 0.2, 0, 0, 0, 0.02); useBatch(batch);
  LANTERNS.push(addGlowSprite(lx, ly, z, '#ffb347', 1.6, 0.65));
  addLight(lx, ly - 0.2, z, '#ffb347', 11);
  reserve(px, z, 4.5);
}

// --- Falling stalactite traps (corridor after the entrance hall)
const STAL_GEO = new THREE.ConeGeometry(0.5, 2.4, 7); STAL_GEO.rotateX(Math.PI); STAL_GEO.translate(0, -1.2, 0);
const decalMat = () => new THREE.MeshBasicMaterial({ map: softTex, color: '#000000', transparent: true, opacity: 0, depthWrite: false });
const FALLERS = [];
for (const [z, off] of [[39.5, -1.1], [36.5, 1.0], [33.5, -0.5], [30.5, 1.3]]) {
  const x = cpath(z) + off, fy = baseHeight(x, z), top = ceilAt(x, z) + 0.25;
  const g = new THREE.Group();
  const m = new THREE.Mesh(STAL_GEO, rockMat); g.add(m);
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.3, 9), rockMat); ring.position.y = -0.1; g.add(ring);
  g.position.set(x, top, z); scene.add(g);
  const decal = new THREE.Mesh(new THREE.CircleGeometry(1.2, 20), decalMat()); decal.rotation.x = -Math.PI / 2; decal.position.set(x, fy + 0.05, z); scene.add(decal);
  FALLERS.push({ g, x, z, fy, top, y: top, v: 0, state: 'idle', st: 0, decal });
  reserve(x, z, 1.5);
}

// --- Spike tile hall
const SPK = (() => {
  const cols = 10, offs = [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5], [0, 0]];
  const geo = new THREE.ConeGeometry(0.11, 0.62, 6); geo.translate(0, 0.31, 0);
  const im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: '#d2cde0', metalness: 0.75, roughness: 0.3 }), SPIKE_ROWS * cols * offs.length);
  im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const rows = [];
  for (let r = 0; r < SPIKE_ROWS; r++) {
    const z = SPIKE_Z0 - r * 2, px = cpath(z), y = baseAt(z);
    rows.push({ z, px, y, h: 0, up: false });
    for (let c = 0; c < cols; c++) {
      const x = px - SPIKE_HALF + 1 + c * 2;
      addGeo(G.box, (r + c) % 2 ? '#4a4452' : '#57515f', x, y + 0.04, z, 1.94, 0.1, 1.94, 0, 0, 0, 0.03);
      for (const o of offs) addGeo(G.cyl, '#17141c', x + o[0], y + 0.093, z + o[1], 0.13, 0.02, 0.13);
    }
    // warning stripes at the hall entrance
    if (r === 0) for (let c = 0; c < 10; c++) addGeo(G.box, c % 2 ? '#e8b31f' : '#2a2630', px - 9.5 + c * 2.1 + 0.5, y + 0.03, z + 1.25, 1.0, 0.06, 0.4);
  }
  scene.add(im);
  reserve(cpath(SPIKE_Z0 - 5), SPIKE_Z0 - 5, 12);
  return { rows, cols, offs, im, M: new THREE.Matrix4(), T: 2.6, sfxT: 0 };
})();

// --- Chasm platforms (crumbling + one sliding)
{
  const top = baseAt(CHASM.z), px = cpath(CHASM.z);
  const stone = new THREE.MeshStandardMaterial({ color: '#5e5470', roughness: 0.9, flatShading: true });
  const moss = new THREE.MeshStandardMaterial({ color: '#3b9c8a', emissive: '#1d6b60', emissiveIntensity: 0.7, roughness: 0.8 });
  const under = new THREE.MeshStandardMaterial({ color: '#40384e', roughness: 0.95, flatShading: true });
  const mats = { stone, moss, under };
  addPlatform({ x: cpath(CHASM.z + 4.2), z: CHASM.z + 4.2, top, mats });
  addPlatform({ x: px, z: CHASM.z, top, mode: 'x', amp: 2.6, sp: 1.2, phase: 0, mats });
  addPlatform({ x: cpath(CHASM.z - 4.2), z: CHASM.z - 4.2, top, crumble: true, mats });
  addPlatform({ x: ISLAND.x - 0.6, z: CHASM.z - 4.2, top, size: 2.2, mats });          // stepping stone from the island to the far side
  reserve(px, CHASM.z, 10);
  // glow crystals deep in the abyss
  for (let i = 0, n = 0; i < 200 && n < 9; i++) { const z = CHASM.z + rr(-4.5, 4.5), x = px + rr(-9, 9); if (baseHeight(x, z) > -10) continue; addCrystalCluster(x, z, rr(1, 1.8), Math.floor(rand() * 4), false); n++; }
}

// --- Crushers (stone blocks slamming down in the corridor)
const CRUSHERS = [];
{
  const blockG = new THREE.BoxGeometry(10, 2.5, 2.6);
  const stoneM = new THREE.MeshStandardMaterial({ color: '#6c6378', roughness: 0.9, flatShading: true });
  const spikeG = new THREE.ConeGeometry(0.18, 0.5, 6); spikeG.rotateX(Math.PI);
  CRUSH_Z.forEach((z, i) => {
    const x = cpath(z), fy = baseAt(z);
    const g = new THREE.Group();
    const b = new THREE.Mesh(blockG, stoneM); b.position.y = 1.25; g.add(b);
    for (const by of [0.45, 2.05]) { const band = new THREE.Mesh(new THREE.BoxGeometry(10.05, 0.22, 2.66), ironMat); band.position.y = by; g.add(band); }
    for (let k = 0; k < 9; k++) for (const dz of [-0.75, 0.75]) { const s = new THREE.Mesh(spikeG, ironMat); s.position.set(-4 + k, -0.22, dz); g.add(s); }
    for (const cx of [-3, 3]) { const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 6, 6), ironMat); ch.position.set(cx, 5.5, 0); g.add(ch); }
    g.position.set(x, fy + 3.4, z); scene.add(g);
    // hazard plate on the floor
    for (let k = 0; k < 8; k++) addGeo(G.box, k % 2 ? '#e8b31f' : '#2a2630', x - 3.5 + k, fy + 0.03, z + 1.6, 1.0, 0.06, 0.3);
    for (let k = 0; k < 8; k++) addGeo(G.box, k % 2 ? '#2a2630' : '#e8b31f', x - 3.5 + k, fy + 0.03, z - 1.6, 1.0, 0.06, 0.3);
    addGeo(G.box, '#36313e', x, fy + 0.02, z, 8, 0.05, 2.8);
    const col = addBoxCol(x, fy + 3.4, z, 10, 2.5, 2.6); col.noCam = true;
    { const lx = x + (i % 2 ? -3.4 : 3.4), lz = z + 2.0; addGeo(G.cyl6, '#2e2a33', lx, fy + 2.75, lz, 0.1, 0.4, 0.1); useBatch(glowBatch); addGeo(G.sph, '#ff8a4a', lx, fy + 3.05, lz, 0.15, 0.2, 0.15, 0, 0, 0, 0.02); useBatch(batch); addGlowSprite(lx, fy + 3.1, lz, '#ff7a3a', 1.6, 0.7); addLight(lx, fy + 3.0, lz + 0.4, '#ff9a5a', 12); }
    CRUSHERS.push({ g, x, z, fy, col, off: i * 1.0, bottom: fy + 3.4, phase: 0, prev: 0, state: 'up' });
    reserve(x, z, 5);
  });
}

// --- Cave door (rolling stone with 3 crystal sockets)
const DOOR = (() => {
  const x = cpath(DOOR_Z), z = DOOR_Z, y = baseAt(z);
  for (const s of [-1, 1]) addStoneBlock(x + s * 4.4, y - 1, z, 1.8, 8.5, 2.2, false, '#5a5266');
  addStoneBlock(x, y + 6.1, z, 10.6, 1.3, 2.4, false, '#625a6e', false);
  const g = new THREE.Group();
  const disk = new THREE.Mesh(new THREE.CylinderGeometry(3.05, 3.05, 1.0, 36), new THREE.MeshStandardMaterial({ color: '#756b82', roughness: 0.85, flatShading: true }));
  disk.rotation.x = Math.PI / 2; g.add(disk);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(2.85, 0.14, 8, 40), ironMat); rim.position.z = 0.52; g.add(rim);
  const sockets = [];
  const gemOff = new THREE.MeshStandardMaterial({ color: '#2b3a45', emissive: '#000000', roughness: 0.3 });
  for (const [sx, sy] of [[-1.15, 0.65], [1.15, 0.65], [0, -1.0]]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.09, 8, 20), ironMat); ring.position.set(sx, sy, 0.55); g.add(ring);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0), gemOff.clone()); gem.position.set(sx, sy, 0.6); gem.scale.y = 1.4; g.add(gem);
    sockets.push(gem);
  }
  // carved spiral
  const sp = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.06, 6, 40, Math.PI * 1.5), new THREE.MeshStandardMaterial({ color: '#4f465c' })); sp.position.z = 0.51; g.add(sp);
  g.position.set(x, y + 2.95, z); scene.add(g);
  for (const s of [-1, 1]) { const tx = x + s * 4.4, tz = z + 1.25; addGeo(G.cyl6, '#2e2a33', tx, y + 3.4, tz, 0.12, 0.5, 0.12); useBatch(glowBatch); addGeo(G.sph, '#ffb347', tx, y + 3.75, tz, 0.16, 0.22, 0.16, 0, 0, 0, 0.02); useBatch(batch); addGlowSprite(tx, y + 3.8, tz, '#ff9a3a', 1.8, 0.7); addLight(tx, y + 3.9, tz + 0.6, '#ffb347', 10); }
  const col = addBoxCol(x, y - 1, z, 7.2, 9, 1.1);
  reserve(x, z, 6);
  return { g, x, z, y, col, sockets, filled: 0, state: 'locked', t: 0, warnT: 0 };
})();

/* =====================================================================
   RANDOM SCENERY
   ===================================================================== */
function canPlace(x, z, margin = 2.6) {
  if (z > 61 || z < -99) return false;
  const dp = Math.abs(x - cpath(z)), w = widthAt(z);
  if (dp < margin || dp > w - 1.0) return false;
  if (Math.abs(z - CHASM.z) < CHASM.half + 2.5) return false;
  if (inSpikeHall(z + 1) || inSpikeHall(z - 1)) return false;
  if (z < -30 && z > -50) return false;
  for (const r of reserved) if ((x - r.x) ** 2 + (z - r.z) ** 2 < r.r * r.r) return false;
  if (slopeAt(x, z) > 0.6) return false;
  return true;
}
// stalagmites inside rooms
for (let i = 0, placed = 0; i < 3000 && placed < 46; i++) {
  const z = rr(-99, 61), x = cpath(z) + rr(-15, 15);
  if (!canPlace(x, z, 3)) continue;
  addStalagmite(x, z, rr(0.7, 1.5)); reserve(x, z, 1.2); placed++;
}
// big stalagmites hugging the walls (decor)
for (let i = 0, placed = 0; i < 4000 && placed < 110; i++) {
  const z = rr(-99, 62), w = widthAt(z), s = rand() < 0.5 ? -1 : 1, x = cpath(z) + s * rr(w - 0.3, w + 1.6);
  if (Math.abs(z - CHASM.z) < CHASM.half + 1) continue;
  if (reserved.some(r => (x - r.x) ** 2 + (z - r.z) ** 2 < r.r * r.r * 0.5)) continue;
  addStalagmite(x, z, rr(1, 2.4), false); placed++;
}
// hanging stalactites (kept above head height)
for (let i = 0, placed = 0; i < 6000 && placed < 230; i++) {
  const z = rr(-99, 64), x = cpath(z) + rr(-16, 16);
  const c = ceilAt(x, z), f = baseHeight(x, z), room = c - f;
  if (room < 3.2) continue;
  const maxLen = Math.abs(x - cpath(z)) < widthAt(z) - 0.5 ? Math.min(2.6, room - 3.4) : 2.6;
  if (maxLen < 0.5) continue;
  if (Math.abs(z - DOOR_Z) < 4 || CRUSH_Z.some(cz => Math.abs(z - cz) < 2.2)) continue;
  addStalactite(x, z, rr(0.5, maxLen), rr(0.18, 0.45)); placed++;
}
// crystal clusters along the walls (some cast light)
for (let i = 0, placed = 0; i < 4000 && placed < 44; i++) {
  const z = rr(-99, 61), w = widthAt(z), s = rand() < 0.5 ? -1 : 1, x = cpath(z) + s * rr(w - 1.6, w - 0.6);
  if (Math.abs(z - CHASM.z) < CHASM.half + 1.5 || inSpikeHall(z)) continue;
  if (reserved.some(r => (x - r.x) ** 2 + (z - r.z) ** 2 < r.r * r.r * 0.6)) continue;
  if (slopeAt(x, z) > 1.2) continue;
  addCrystalCluster(x, z, rr(0.6, 1.3), Math.floor(rand() * 4), placed % 3 === 0, undefined, true); reserve(x, z, 1.5); placed++;
}
// glowing mushroom patches
for (let i = 0, placed = 0; i < 3000 && placed < 30; i++) {
  const z = rr(-99, 61), x = cpath(z) + rr(-14, 14);
  if (!canPlace(x, z, 2.2)) continue;
  addShroomPatch(x, z, rr(0.8, 1.3)); reserve(x, z, 1); placed++;
}
// rubble rocks
for (let i = 0, placed = 0; i < 2000 && placed < 40; i++) {
  const z = rr(-99, 61), x = cpath(z) + rr(-14, 14);
  if (!canPlace(x, z, 2.4)) continue;
  addRock(x, z, rr(0.35, 0.9), rand() < 0.5, rockC()); placed++;
}
// fixed accent lights in the big rooms
addLight(S(52, -2), baseAt(52) + 5, 52, '#8a7dff', 14);
addLight(S(-66, 4), baseAt(-66) + 6, -66, '#7ff6ff', 16);
addLight(cpath(CHASM.z), -9, CHASM.z, '#b58cff', 18);
flushBatch(glowBatch, glowMat, false);
flushBatch();

/* =====================================================================
   PICKUPS, ENEMIES, CHECKPOINTS
   ===================================================================== */
// Kristal Cahaya
for (const c of CRYSTALS) {
  const f = addFood('crystal', c.x, c.z, c.y);
  c.food = f; c.light = addLight(c.x, c.y + 1.2, c.z, '#5fefff', 16);
}
// Healing glow mushrooms
addFood('glowshroom', S(29, -2.8), 29);
addFood('glowshroom', S(-1, 3), -1);
addFood('glowshroom', S(-55, 5), -55);
addFood('glowshroom', S(-78, -2.8), -78);

// Acorns
{
  for (let z = 57; z > 40; z -= 3.2) acornAtGround(cpath(z) + Math.sin(z * 0.6) * 1.0, z);
  for (const c of CRYSTALS.slice(0, 1)) for (const [off, z, lvl] of [[4.6, 50.2, 1.0], [6.6, 47.4, 2.0]]) addAcorn(cpath(z) + off, baseAt(49) + lvl + 0.85, z);
  { const cx = S(50, -6.5); for (const dz of [-0.6, 0, 0.6]) addAcorn(cx, baseHeight(cx, 50) + 2.1, 50 + dz); }
  for (const f of FALLERS) acornAtGround(f.x, f.z, 0.8);
  for (const r of SPK.rows) { acornAtGround(r.px, r.z, 0.8); }
  acornAtGround(SPK.rows[2].px - 6, SPK.rows[2].z, 0.8); acornAtGround(SPK.rows[3].px + 6, SPK.rows[3].z, 0.8);
  for (const z of [8, 5, 2, -3]) acornAtGround(cpath(z), z);
  for (const p of platforms) addAcorn(p.x, p.top + 0.9, p.z);
  addAcorn(ISLAND.x + 0.7, baseAt(CHASM.z) + 1.0, ISLAND.z + 0.7); addAcorn(ISLAND.x - 0.7, baseAt(CHASM.z) + 1.0, ISLAND.z - 0.7);
  for (const z of [-24, -27, -30]) acornAtGround(cpath(z), z);
  for (const c of CRUSHERS) addAcorn(c.x, c.fy + 0.8, c.z);
  for (const z of [-37, -43]) acornAtGround(cpath(z), z);
  for (let z = -52; z > -82; z -= 3.6) acornAtGround(cpath(z) + Math.sin(z * 0.5) * 1.2, z);
  for (let i = 0; i < 3; i++) { const p = DAIS['p' + i]; addAcorn(p.x, p.y + 0.85, p.z); }
  for (const [cx, cz] of [[S(-60, 9), -60], [S(-72, 8), -72], [S(26.5, 5.5), 26.5]]) for (let i = 0; i < 4; i++) { const a = i / 4 * 6.28; acornAtGround(cx + Math.sin(a) * 1.3, cz + Math.cos(a) * 1.3); }
  for (const z of [-88, -91, -94]) acornAtGround(cpath(z), z);
}
flushBatch();

// Enemies
[[S(45, 3), 45], [S(6, -2.5), 6], [S(-2, 4), -2], [S(-27, -2), -27], [S(-60, 6), -60], [S(-73, -4), -73]].forEach(([x, z]) => addEnemy(x, z, 'beetle', 'cave'));
[[S(48, 6), 48], [cpath(30), 30], [S(-1, -4), -1], [S(-62, -5), -62], [S(-71, 4), -71], [cpath(-92), -92]].forEach(([x, z]) => {
  const e = addEnemy(x, z, 'bat');
  const hy = Math.min(baseAt(z) + 2.8, ceilAt(x, z) - 1.0); e.pos.y = e.home.y = hy;
});
// Checkpoints
for (const z of [58, 26, 5, -25, -51, -79]) addCheckpoint(cpath(z) + 2.6, z, cpath(z), z);
flushBatch();

/* =====================================================================
   DYNAMIC LIGHTS + FIREFLY COMPANION
   ===================================================================== */
const POOL = [];
for (let i = 0; i < 6; i++) { const l = new THREE.PointLight('#ffffff', 0, 13, 1.5); scene.add(l); POOL.push(l); }
const fly = (() => {
  const g = new THREE.Group();
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: '#fffbe0' })); g.add(core);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: '#ffe27a', transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending })); halo.scale.setScalar(0.9); g.add(halo);
  scene.add(g);
  const light = new THREE.PointLight('#ffd98a', 7, 16, 1.0); scene.add(light);
  g.position.copy(START).y += 2;
  return { g, halo, light };
})();
let poolTick = 0, chosen = [];

/* =====================================================================
   CAVE LOGIC
   ===================================================================== */
let got = 0;
function doorOpen() { return DOOR.state === 'open' || DOOR.state === 'rolling'; }
const hdist = (x, z) => Math.hypot(P.pos.x - x, P.pos.z - z);

function updateFallers(dt, t) {
  for (const f of FALLERS) {
    const d = hdist(f.x, f.z);
    if (f.state === 'idle') {
      if (d < 2.7 && state === 'playing' && !P.respawning) {
        f.state = 'shake'; f.st = 0.5; Sfx.crack();
        burst(new V3(f.x, f.top - 0.3, f.z), 6, { color: '#9a8fa8', vel: [0, -2, 0], spread: 0.5, life: 0.6, size: 0.25 });
      }
    } else if (f.state === 'shake') {
      f.st -= dt; f.g.position.x = f.x + Math.sin(t * 70) * 0.06;
      f.decal.material.opacity = 0.65 * (1 - f.st / 0.5);
      if (Math.random() < 0.4) emit(new V3(f.x + rr(-0.3, 0.3), f.top - 0.2, f.z + rr(-0.3, 0.3)), { color: '#9a8fa8', vel: [0, -3, 0], spread: 0.2, life: 0.5, size: 0.15, grav: 10 });
      if (f.st <= 0) { f.state = 'fall'; f.v = 0; f.g.position.x = f.x; }
    } else if (f.state === 'fall') {
      f.v += 34 * dt; f.y -= f.v * dt; f.g.position.y = f.y;
      const tip = f.y - 2.4;
      if (d < 0.95 && tip < P.pos.y + 1.3 && f.y > P.pos.y + 0.4) { hurtPlayer(f.x, f.z); shatter(f, d); }
      else if (tip <= f.fy) shatter(f, d);
    } else if (f.state === 'broken') {
      f.st += dt;
      if (f.st > 3 && d > 7) { f.state = 'idle'; f.y = f.top; f.g.position.y = f.top; f.g.visible = true; f.g.scale.setScalar(0.05); }
    }
    if (f.g.scale.x < 1) f.g.scale.setScalar(Math.min(1, f.g.scale.x + dt * 2));
  }
}
function shatter(f, d) {
  f.state = 'broken'; f.st = 0; f.g.visible = false; f.decal.material.opacity = 0;
  const p = new V3(f.x, f.fy + 0.3, f.z);
  burst(p, 18, { color: '#7a6f88', vel: [0, 4, 0], spread: 3, grav: 18, life: 0.8, size: 0.32, drag: 0.4 });
  burst(p, 8, { color: '#b8aec6', spread: 1.5, life: 0.7, size: 0.9, grow: 1.5, opacity: 0.5 });
  if (d < 26) Sfx.slam();
  if (d < 10) cam.shake = Math.max(cam.shake, 0.3 * (1 - d / 10) + 0.08);
  if (d < 1.5 && P.pos.y < f.fy + 1.4) hurtPlayer(f.x, f.z);
}

function updateSpikes(dt, t) {
  const { rows, cols, offs, im, M, T } = SPK;
  const near = Math.abs(P.pos.z - (SPIKE_Z0 - 5)) < 16;
  SPK.sfxT -= dt;
  let idx = 0;
  rows.forEach((row, r) => {
    const ph = ((((t - r * 0.32) % T) + T) % T) / T;
    const target = ph < 0.12 ? 0.22 : ph < 0.45 ? 1 : 0;
    row.h += (target - row.h) * Math.min(1, dt * (target > row.h ? 28 : 7));
    const up = target === 1;
    if (up && !row.up && near && SPK.sfxT <= 0) { Sfx.spike(); SPK.sfxT = 0.15; }
    row.up = up;
    for (let c = 0; c < cols; c++) {
      const x = row.px - SPIKE_HALF + 1 + c * 2;
      for (const o of offs) { M.makeTranslation(x + o[0], row.y - 0.52 + 0.62 * row.h, row.z + o[1]); im.setMatrixAt(idx++, M); }
    }
  });
  im.instanceMatrix.needsUpdate = true;
}

function updateCrushers(dt, t) {
  for (const c of CRUSHERS) {
    const ph = ((t + c.off) % 3.0 + 3.0) % 3.0;
    const d = hdist(c.x, c.z);
    let bottom, st;
    if (ph < 1.5) { bottom = c.fy + 3.4; st = 'up'; }
    else if (ph < 1.62) { const k = (ph - 1.5) / 0.12; bottom = c.fy + 3.4 * (1 - k * k); st = 'drop'; }
    else if (ph < 2.1) { bottom = c.fy; st = 'down'; }
    else { const k = (ph - 2.1) / 0.9; bottom = c.fy + 3.4 * smoothstep(0, 1, k); st = 'rise'; }
    const wrapped = ph < c.prev;
    if (!wrapped && c.prev < 1.62 && ph >= 1.62) {
      if (d < 24) Sfx.slam();
      if (d < 9) cam.shake = Math.max(cam.shake, 0.32 * (1 - d / 9) + 0.06);
      for (let k = 0; k < 10; k++) emit(new V3(c.x + rr(-4.5, 4.5), c.fy + 0.2, c.z + (k % 2 ? 1.5 : -1.5)), { color: '#a99fb6', vel: [0, 1, (k % 2 ? 2 : -2)], spread: 0.8, life: 0.8, size: 0.7, grow: 1.4, opacity: 0.6 });
    }
    if (!wrapped && c.prev < 1.15 && ph >= 1.15 && d < 14) Sfx.rumble();
    c.prev = ph; c.state = st; c.bottom = bottom; c.phase = ph;
    c.g.position.y = bottom;
    c.g.position.x = c.x + (st === 'up' && ph > 1.15 ? Math.sin(t * 60) * 0.05 : 0);
    if (st === 'up' && ph > 1.15 && d < 14 && Math.random() < 0.35) emit(new V3(c.x + rr(-4.5, 4.5), bottom, c.z + rr(-1.2, 1.2)), { color: '#9a8fa8', vel: [0, -2.5, 0], spread: 0.2, life: 0.6, size: 0.14, grav: 8 });
    c.col.minY = bottom; c.col.maxY = bottom + 2.5;
    // squash check here (before the collider pushes Tupi out next frame)
    if ((st === 'drop' || (st === 'down' && ph < 1.75)) && !P.respawning && Math.abs(P.pos.x - c.x) < 5.2 && Math.abs(P.pos.z - c.z) < 1.3 + 0.3 && bottom < P.pos.y + 1.25) {
      hurtPlayer(P.pos.x, P.pos.z < c.z ? P.pos.z + 1 : P.pos.z - 1);
      if (P.knock > 0) burst(P.pos.clone().setY(P.pos.y + 0.5), 10, { color: '#ffe2b0', spread: 2, life: 0.4, size: 0.3 });
    }
  }
}

function updateDoor(dt, t) {
  const d = hdist(DOOR.x, DOOR.z);
  DOOR.warnT -= dt;
  if (DOOR.state === 'locked' && d < 6.5 && state === 'playing') {
    if (got >= 3) { DOOR.state = 'filling'; DOOR.t = 0; }
    else if (DOOR.warnT <= 0) { toast('Pintu Gua terkunci', `Butuh 3 Kristal Cahaya (${got}/3)`, 2200); DOOR.warnT = 5; }
  }
  if (DOOR.state === 'filling') {
    DOOR.t += dt;
    const want = Math.min(3, Math.floor(DOOR.t / 0.5) + 1);
    while (DOOR.filled < want) {
      const gem = DOOR.sockets[DOOR.filled++];
      gem.material.color.set('#c8fbff'); gem.material.emissive.set('#3fe0ff'); gem.material.emissiveIntensity = 1.6;
      Sfx.coin(DOOR.filled * 4);
      const wp = gem.getWorldPosition(new V3()); burst(wp, 14, { color: '#9ff4ff', spread: 1.6, life: 0.6, size: 0.3, additive: true });
    }
    if (DOOR.t > 1.9) { DOOR.state = 'rolling'; DOOR.t = 0; Sfx.door(); cam.shake = 0.7; toast('Pintu Gua terbuka!', 'Ikuti cahaya menuju jalan keluar', 2800); updateMission(); }
  }
  if (DOOR.state === 'rolling') {
    DOOR.t = Math.min(1, DOOR.t + dt * 0.45);
    const k = smoothstep(0, 1, DOOR.t), dx = k * 6.4;
    DOOR.g.position.x = DOOR.x + dx; DOOR.g.rotation.z = -dx / 3.05;
    if (DOOR.t > 0.55) DOOR.col.active = false;
    if (Math.random() < 0.7) emit(new V3(DOOR.x + dx + rr(-2.5, 0), DOOR.y + 0.2, DOOR.z + 0.8), { color: '#a99fb6', spread: 1, vel: [0, 1.2, 0], life: 0.9, size: 0.9, grow: 1, opacity: 0.6 });
    if (DOOR.t >= 1) DOOR.state = 'open';
  }
  for (const g of DOOR.sockets) if (g.material.emissiveIntensity > 0.5) g.material.emissiveIntensity = 1.4 + Math.sin(t * 4) * 0.3;
}

function updateLights(dt, t) {
  // firefly companion
  const k = t * 1.25;
  const want = _fw.set(P.pos.x + Math.sin(k) * 1.3, P.pos.y + 2.3 + Math.sin(t * 2.3) * 0.22, P.pos.z + Math.cos(k) * 1.3);
  fly.g.position.lerp(want, 1 - Math.exp(-dt * 5));
  fly.halo.scale.setScalar(0.85 + Math.sin(t * 9) * 0.08);
  fly.light.position.copy(fly.g.position);
  fly.light.intensity = 7 + Math.sin(t * 7) * 0.5;
  if (Math.random() < dt * 6) emit(fly.g.position, { color: '#ffe27a', spread: 0.15, life: 0.6, size: 0.12, additive: true, vel: [0, -0.2, 0] });
  // pick the nearest light sources for the pool
  if (--poolTick <= 0) {
    poolTick = 6;
    chosen = LIGHTS.filter(s => !s.off).map(s => [s, s.pos.distanceToSquared(P.pos)]).sort((a, b) => a[1] - b[1]).slice(0, POOL.length);
  }
  for (let i = 0; i < POOL.length; i++) {
    const l = POOL[i], c = chosen[i];
    if (!c) { l.intensity = 0; continue; }
    const s = c[0], d = s.pos.distanceTo(P.pos);
    l.position.copy(s.pos); l.color.copy(s.color);
    l.intensity = s.int * (1 - smoothstep(15, 25, d)) * (0.92 + Math.sin(t * 3 + i * 1.7) * 0.08);
  }
  for (const g of glowSprites) g.s.material.opacity = g.op * (0.85 + Math.sin(t * 1.7 + g.ph) * 0.15);
  for (const o of OPENINGS) o.l.intensity = o.base * (0.95 + Math.sin(t * 0.7) * 0.05);
}
const _fw = new V3();

function updateAmbient(dt, t) {
  // water drips from the ceiling
  if (Math.random() < dt * 5) {
    const x = P.pos.x + rr(-9, 9), z = P.pos.z + rr(-9, 9), c = ceilAt(x, z), f = baseHeight(x, z);
    if (c - f > 2.5 && c - f < 14) emit(new V3(x, c - 0.2, z), { color: '#9fe8ff', vel: [0, -1, 0], spread: 0.03, grav: 22, life: Math.min(1.2, Math.sqrt(2 * (c - f) / 22) + 0.05), size: 0.09, grow: 0, additive: true, drag: 0 });
  }
  if (Math.random() < dt * 0.35 && state === 'playing') Sfx.drip();
  // sparkles drifting up from the abyss
  if (Math.abs(P.pos.z - CHASM.z) < 22 && Math.random() < dt * 8) emit(new V3(cpath(CHASM.z) + rr(-10, 10), -12, CHASM.z + rr(-5, 5)), { color: Math.random() < 0.5 ? '#b58cff' : '#7ff6ff', vel: [0, 2.2, 0], spread: 0.3, life: 2.4, size: 0.18, additive: true, drag: 0 });
  // dust in the daylight shafts
  for (const o of OPENINGS) if (o.m.position.distanceToSquared(P.pos) < 900 && Math.random() < dt * 4) emit(o.m.position.clone().add(new V3(rr(-2, 2), rr(-1.5, 1.5), (o.m.position.z > 0 ? -1 : 1) * rr(1, 6))), { color: '#fff6d8', vel: [0, 0.15, 0], spread: 0.1, life: 2.5, size: 0.1, additive: true, drag: 0 });
}

function trapDamage() {
  if (P.respawning || state !== 'playing') return;
  // spikes
  if (inSpikeHall(P.pos.z)) {
    const r = clamp(Math.round((SPIKE_Z0 - P.pos.z) / 2), 0, SPIKE_ROWS - 1), row = SPK.rows[r];
    if (Math.abs(P.pos.z - row.z) < 1.15 && Math.abs(P.pos.x - row.px) < SPIKE_HALF && row.h > 0.6 && P.pos.y < row.y + 0.5) hurtPlayer(P.pos.x, P.pos.z - 1);
  }
}

Object.assign(LV, {
  start: START.clone(),
  exitPos: EXIT.position,
  mission() {
    if (got < 3) return { text: `Temukan 3 Kristal Cahaya (${got}/3)`, frac: got / 3 };
    if (!doorOpen()) return { text: 'Bawa 3 Kristal Cahaya ke Pintu Gua', frac: 1 };
    return { text: 'Pintu Gua terbuka — keluar menuju cahaya!', frac: 1 };
  },
  objective() {
    if (got < 3) {
      let best = null, bd = 1e9;
      for (const c of CRYSTALS) { if (c.food.taken) continue; const d = hdist(c.x, c.z); if (d < bd) { bd = d; best = c; } }
      if (best) return { x: best.x, z: best.z, name: 'Kristal Cahaya' };
    }
    if (!doorOpen()) return { x: DOOR.x, z: DOOR.z + 2, name: 'Pintu Gua' };
    return { x: EXIT.position.x, z: EXIT.position.z + 4, name: 'Jalan Keluar' };
  },
  onFood(f) {
    if (f.type !== 'crystal') return;
    got++;
    const c = CRYSTALS.find(c => c.food === f); if (c) c.light.off = true;
    Sfx.power(); cam.shake = Math.max(cam.shake, 0.15);
    toast(`Kristal Cahaya! (${got}/3)`, got < 3 ? 'Cari kristal berikutnya — ikuti kompas' : 'Semua kristal terkumpul! Bawa ke Pintu Gua', 3000);
  },
  playerUpdate() {
    trapDamage();
    if (doorOpen() && P.pos.z < -97.5) winGame();
  },
  update(dt, t) {
    updateFallers(dt, t);
    updateSpikes(dt, t);
    updateCrushers(dt, t);
    updateDoor(dt, t);
    updateLights(dt, t);
    updateAmbient(dt, t);
  },
});
})();
