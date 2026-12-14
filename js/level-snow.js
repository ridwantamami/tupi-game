/* TUPI — World 4: Snow Mountain */
(() => {
'use strict';
/* =====================================================================
   MOUNTAIN SHAPE: camp -> frozen lake -> snowball gully -> windy ridge
                   -> crevasse -> Ice Gate -> summit
   ===================================================================== */
const LAKE = { x: 1, z: 26, rx: 17, rz: 15 };
const ISLE = { x: -7, z: 27 };
const RING = 6.6;                                   // open water ring around the island
const HOLES = [[5, 36, 2.0], [1.5, 30.5, 1.6], [8.5, 28, 2.1], [4, 20, 1.9], [9.5, 16.5, 1.6], [-2, 18, 1.8], [12, 33, 1.5]];
const ALCOVES = [[-1, 1], [-9, -1], [-17, 1]];      // gully hiding spots [z, side]
const RIDGE0 = -31, RIDGE1 = -57.5;
const ridgeK = (z) => smoothstep(-29.5, -33, z) * smoothstep(-58, -54.5, z);
const px = (z) => Math.sin(z * 0.045) * 4 + ridgeK(z) * Math.sin((z + 31) * 0.24) * 1.6;
const alt = (z) => 12 * smoothstep(8, -25, z) + 2 * smoothstep(-30, -34, z) + 2 * smoothstep(-77.5, -79.6, z) + 6 * smoothstep(-89, -102, z);
const crev = (z) => smoothstep(-60.6, -61.6, z) * smoothstep(-79.6, -78.6, z);
const SPUR = { z: -44 }; SPUR.x = px(SPUR.z) - 8;
function halfW(z) {
  let w = 15;
  w = lerp(w, 22, smoothstep(46, 40, z));
  w = lerp(w, 3.8, smoothstep(12, 6, z));
  w = lerp(w, 7, smoothstep(-23, -26, z));
  w = lerp(w, 6, smoothstep(-55, -57, z));
  w = lerp(w, 9, smoothstep(-60, -61.5, z));
  w = lerp(w, 7, smoothstep(-79, -81, z));
  w = lerp(w, 11, smoothstep(-92, -100, z));
  return w;
}
function sideW(z, side) {
  let w = halfW(z);
  for (const [az, s] of ALCOVES) if (s === side) w += 3.2 * (1 - smoothstep(1.6, 2.8, Math.abs(z - az)));
  return w;
}
const lakeN = (x, z) => ((x - LAKE.x) / LAKE.rx) ** 2 + ((z - LAKE.z) / LAKE.rz) ** 2;
function inHole(x, z, pad = 0) { for (const [hx, hz, r] of HOLES) if (Math.hypot(x - hx, z - hz) < r + pad) return true; const dI = Math.hypot(x - ISLE.x, z - ISLE.z); return dI > 3.6 - pad && dI < RING + pad; }
function normalH(x, z) {
  const c = px(z), d = x - c, ad = Math.abs(d), w = sideW(z, d < 0 ? -1 : 1);
  let h = alt(z) + fbm(x * 0.06, z * 0.06) * 0.7 * smoothstep(1.5, 5, ad);
  const k = smoothstep(w, w + 6, ad);
  h += k * k * 24 + k * (fbm(x * 0.11 + 3, z * 0.11) + 0.6) * 6;
  const far = smoothstep(w + 14, w + 50, ad); h += far * far * 45;
  const back = smoothstep(74, 92, z); h += back * back * 30;
  const end = smoothstep(-110, -122, z); h += end * end * 34;
  // the crevasse
  const cv = crev(z);
  if (cv > 0) h = lerp(h, -30 + fbm(x * 0.2, z * 0.2) * 2, cv * (1 - smoothstep(w + 0.5, w + 4, ad)));
  return h;
}
function ridgeH(x, z) {
  const c = px(z), ad = Math.abs(x - c);
  const sx0 = px(SPUR.z);
  const dSeg = (x <= sx0 && x >= SPUR.x) ? Math.abs(z - SPUR.z) : Math.min(Math.hypot(x - sx0, z - SPUR.z), Math.hypot(x - SPUR.x, z - SPUR.z));
  const e = Math.min(ad - 2.0, dSeg - 1.3, Math.hypot(x - SPUR.x, z - SPUR.z) - 2.3);
  const drop = smoothstep(0, 4.5, e);
  let h = alt(z) + vnoise(x * 0.4, z * 0.4) * 0.12 - drop * 42;
  const far = smoothstep(26, 60, ad); h += far * far * 80;
  return h;
}
function lakeH(x, z) {
  const dI = Math.hypot(x - ISLE.x, z - ISLE.z);
  if (dI < 3.0) return 0.4 + smoothstep(3.0, 0, dI) * 0.35;
  if (dI < 3.62) return lerp(0.4, 0.08, smoothstep(3.0, 3.6, dI));
  if (dI < RING) return lerp(0.08, -4, smoothstep(3.62, 3.8, dI));
  for (const [hx, hz, r] of HOLES) if (Math.hypot(x - hx, z - hz) < r) return -4;
  return 0;
}
function snowHeight(x, z) {
  const n = lakeN(x, z);
  if (n < 1) return lakeH(x, z);
  let h = normalH(x, z);
  if (n < 1.6) h = Math.max(h, 0) + 0.35 * (1 - smoothstep(1.0, 1.6, n));
  const rk = ridgeK(z);
  if (rk > 0) h = lerp(h, ridgeH(x, z), rk);
  return h;
}
function visHeight(x, z) {
  const n = lakeN(x, z);
  if (n < 1.03 && Math.hypot(x - ISLE.x, z - ISLE.z) > 3.9) return -3.2;
  return snowHeight(x, z);
}
const isIce = (x, z) => lakeN(x, z) < 1 && Math.hypot(x - ISLE.x, z - ISLE.z) > RING - 0.05;

setLevel({
  id: 'snow', title: 'Gunung Salju', worldName: 'Snow Mountain', height: snowHeight, killY: -8,
  bounds: { minX: -60, maxX: 60, minZ: -118, maxZ: 80 },
  env: { sky: true, shadows: true, fog: ['#dfe9f3', 70, 320], skyTop: '#3d7cd0', skyMid: '#bcd8ef', hemi: ["#eaf3ff", "#9aa8bd", 1.3], sun: 2.3, sunColor: '#fff1dc', exposure: 0.98, motes: '#ffffff' },
  dust: '#ffffff', splash: '#dff6ff', crumbleColor: '#e8f8ff', exitColor: '#cfefff', startYaw: 0,
  enemyName: 'Musuh Salju', allEnemiesMsg: ['Semua musuh salju kalah!', 'Gunung kembali tenang ⭐'],
  intro: ['Snow Mountain', 'Nyalakan 3 Suar Api — dan jaga Tupi tetap hangat!'],
  desc: 'Tupi mendaki <b>Gunung Salju</b>! Meluncur di danau beku, hindari bola salju raksasa, bertahan dari angin kencang di punggung bukit, dan lompati jurang es. Nyalakan 3 Suar Api untuk mencairkan Gerbang Es — tapi awas, Tupi bisa kedinginan!',
  next: 'temple', winTitle: 'Snow Mountain Selesai!', winText: 'Tupi berdiri di puncak gunung! Petualangan terakhir — <b>Ancient Temple</b> — segera hadir.',
  audio: { bpm: 84, prog: [[50, 53, 57], [46, 50, 53], [48, 52, 55], [45, 49, 52]], mel: [74, 0, 77, 0, 76, 74, 72, 0, 69, 0, 72, 74, 0, 0, 72, 0, 70, 0, 74, 0, 72, 70, 69, 0, 67, 0, 69, 72, 69, 0, 0, 0], lead: 'sine', leadVol: 0.06, echo: 0.2, echoTime: 0.36 },
});
LV.ice = isIce;

/* =====================================================================
   TERRAIN
   ===================================================================== */
{
  const X0 = -75, X1 = 75, Z0 = -128, Z1 = 92;
  const geo = new THREE.PlaneGeometry(X1 - X0, Z1 - Z0, 190, 280);
  geo.rotateX(-Math.PI / 2); geo.translate((X0 + X1) / 2, 0, (Z0 + Z1) / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, visHeight(p.getX(i), p.getZ(i)));
  geo.computeVertexNormals();
  const n = geo.attributes.normal, cols = new Float32Array(p.count * 3);
  const cSnow = new THREE.Color('#f3f7fc'), cSnow2 = new THREE.Color('#dce7f3'), cPath = new THREE.Color('#d3d9e2'), cPath2 = new THREE.Color('#c4ccd7');
  const cRock = new THREE.Color('#7e8896'), cRock2 = new THREE.Color('#646e7c'), cIce = new THREE.Color('#9fd2ec'), cDeep = new THREE.Color('#5d7f9e');
  const c = new THREE.Color(), t = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ny = n.getY(i);
    const nn = vnoise(x * 0.11, z * 0.11) * 0.5 + 0.5;
    c.copy(cSnow).lerp(cSnow2, nn * 0.7);
    const dp = Math.abs(x - px(z));
    let pm = 1 - smoothstep(1.1, 2.0 + vnoise(x * 0.5, z * 0.5) * 0.5, dp);
    if (lakeN(x, z) < 1.15 || z > 72 || crev(z) > 0.5) pm = 0;
    if (pm > 0) { t.copy(cPath).lerp(cPath2, vnoise(x * 1.7, z * 1.7) * 0.5 + 0.5); c.lerp(t, pm * 0.85); }
    const rm = smoothstep(0.72, 0.5, ny);
    if (rm > 0) { t.copy(cRock).lerp(cRock2, Math.sin(y * 1.8 + vnoise(x * .3, z * .3) * 2) * 0.5 + 0.5); c.lerp(t, rm); }
    if (crev(z) > 0.3 && y < 12) c.lerp(cIce, 0.6 * smoothstep(12, 0, y));
    if (y < -6) c.lerp(cDeep, smoothstep(-6, -24, y) * 0.8);
    cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  const terrain = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }));
  terrain.receiveShadow = true; scene.add(terrain);
}

/* =====================================================================
   FROZEN LAKE: ice sheet with holes, cold water below
   ===================================================================== */
const iceTex = (() => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(190,225,245,${rand() * 0.25})`; g.beginPath(); g.arc(rand() * 256, rand() * 256, rr(10, 50), 0, 7); g.fill(); }
  g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 1.4;
  for (let i = 0; i < 18; i++) {
    let x = rand() * 256, y = rand() * 256; g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 6; k++) { x += rr(-30, 30); y += rr(-30, 30); g.lineTo(x, y); }
    g.stroke();
  }
  const tx = new THREE.CanvasTexture(cv); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.colorSpace = THREE.SRGBColorSpace; return tx;
})();
{
  const sh = new THREE.Shape();
  sh.absellipse(LAKE.x, -LAKE.z, LAKE.rx * 1.02, LAKE.rz * 1.02, 0, Math.PI * 2, false);
  for (const [hx, hz, r] of HOLES) { const h = new THREE.Path(); h.absarc(hx, -hz, r, 0, Math.PI * 2, true); sh.holes.push(h); }
  { const h = new THREE.Path(); h.absarc(ISLE.x, -ISLE.z, RING, 0, Math.PI * 2, true); sh.holes.push(h); }
  const geo = new THREE.ShapeGeometry(sh, 48); geo.rotateX(-Math.PI / 2); geo.translate(0, 0.02, 0);
  const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 9, uv.getY(i) / 9);
  const ice = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#cfeefc', map: iceTex, roughness: 0.12, metalness: 0.08, transparent: true, opacity: 0.93 }));
  ice.receiveShadow = true; scene.add(ice);
  const wgeo = new THREE.CircleGeometry(1, 48); wgeo.rotateX(-Math.PI / 2);
  const wt = waterTex.clone(); wt.needsUpdate = true; wt.repeat.set(5, 5);
  const water = new THREE.Mesh(wgeo, new THREE.MeshStandardMaterial({ color: '#2f6f93', map: wt, roughness: 0.08, metalness: 0.2 }));
  water.scale.set(LAKE.rx * 1.05, 1, LAKE.rz * 1.05); water.position.set(LAKE.x, -0.35, LAKE.z); scene.add(water);
  // snowy rims around the holes so they read clearly
  const rimM = new THREE.MeshStandardMaterial({ color: '#f7fbff', roughness: 0.9 });
  for (const [hx, hz, r] of HOLES) { const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.13, 6, 30), rimM); m.rotation.x = Math.PI / 2; m.position.set(hx, 0.03, hz); m.scale.z = 0.5; scene.add(m); }
  const m = new THREE.Mesh(new THREE.TorusGeometry(RING, 0.15, 6, 48), rimM); m.rotation.x = Math.PI / 2; m.position.set(ISLE.x, 0.03, ISLE.z); m.scale.z = 0.5; scene.add(m);
}

/* =====================================================================
   DISTANT PEAKS + CLOUDS
   ===================================================================== */
{
  const rockM = new THREE.MeshStandardMaterial({ color: '#7d8aa0', roughness: 0.95, flatShading: true, fog: true });
  const capM = new THREE.MeshStandardMaterial({ color: '#f4f8ff', roughness: 0.8, flatShading: true });
  for (let i = 0; i < 26; i++) {
    const a = i / 26 * Math.PI * 2 + rr(-0.08, 0.08), r = rr(150, 215), R = rr(35, 65), H = rr(70, 130);
    const x = Math.sin(a) * r, z = -20 + Math.cos(a) * r;
    const g = new THREE.ConeGeometry(R, H, 7, 1); const m = new THREE.Mesh(g, rockM); m.position.set(x, H / 2 - 25, z); m.rotation.y = rand() * 6; scene.add(m);
    const cg = new THREE.ConeGeometry(R * 0.42, H * 0.42, 7, 1); const cm = new THREE.Mesh(cg, capM); cm.position.set(x, H - 25 - H * 0.21 + 0.5, z); cm.rotation.y = m.rotation.y; scene.add(cm);
  }
}
const clouds = [];
{
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, emissive: '#c7d9ea', emissiveIntensity: 0.3 });
  for (let i = 0; i < 12; i++) {
    const parts = [], k = 5 + Math.floor(rand() * 4);
    for (let j = 0; j < k; j++) { const g = new THREE.SphereGeometry(rr(3, 6), 12, 8); g.translate(j * 4 - k * 2 + rr(-1, 1), rr(-1, 1.5), rr(-2, 2)); parts.push(g); }
    const m = new THREE.Mesh(mergeGeometries(parts), mat);
    m.position.set(rr(-180, 180), rr(70, 100), rr(-220, 80)); m.scale.y = 0.6; scene.add(m); clouds.push(m);
  }
}

/* =====================================================================
   HAND-PLACED STRUCTURES
   ===================================================================== */
const START = new V3(px(66), 0, 66); START.y = baseHeight(START.x, START.z);
reserve(START.x, START.z, 4);
const wood = ['#8a5a30', '#9b6a3a', '#7a4b2a'];
const SNOWC = '#f4f8ff';

// --- Log cabin at the camp
const CABIN = (() => {
  const x = px(60) - 9, z = 60, y = baseHeight(x, z) - 0.2;
  for (let i = 0; i < 6; i++) {
    addGeo(G.cyl, wood[i % 3], x, y + 0.25 + i * 0.48, z - 2, 0.26, 5.4, 0.26, 0, 0, Math.PI / 2);
    addGeo(G.cyl, wood[(i + 1) % 3], x, y + 0.25 + i * 0.48, z + 2, 0.26, 5.4, 0.26, 0, 0, Math.PI / 2);
    addGeo(G.cyl, wood[(i + 2) % 3], x - 2.5, y + 0.49 + i * 0.48, z, 0.26, 4.4, 0.26, Math.PI / 2, 0, 0);
    addGeo(G.cyl, wood[i % 3], x + 2.5, y + 0.49 + i * 0.48, z, 0.26, 4.4, 0.26, Math.PI / 2, 0, 0);
  }
  addGeo(G.box, '#6b4426', x, y + 3.0, z, 5.0, 0.2, 4.0);
  for (const s of [-1, 1]) {
    addGeo(G.box, '#6b3a22', x, y + 3.95, z + s * 1.25, 6.0, 0.22, 2.9, s * 0.62, 0, 0);
    addGeo(G.box, SNOWC, x, y + 4.12, z + s * 1.2, 6.2, 0.3, 2.95, s * 0.62, 0, 0);
    addGeo(G.box, '#7a4b2a', x + s * 2.5, y + 3.6, z, 0.25, 1.2, 3.6);
  }
  addGeo(G.box, '#5f6670', x + 1.5, y + 4.6, z + 0.6, 0.6, 1.8, 0.6);
  addGeo(G.box, SNOWC, x + 1.5, y + 5.55, z + 0.6, 0.72, 0.16, 0.72);
  addGeo(G.box, '#5a3820', x + 2.62, y + 1.05, z + 0.4, 0.08, 1.9, 1.1);
  addGeo(G.box, '#ffd27a', x + 2.62, y + 1.8, z - 1.15, 0.06, 0.8, 0.9);
  addBoxCol(x, y, z, 5.4, 4.2, 4.4);
  reserve(x, z, 6);
  return { chimney: new V3(x + 1.5, y + 5.6, z + 0.6) };
})();
// --- Sign at the start
{
  const sx = px(63) + 3.2, sz = 63, sy = baseHeight(sx, sz);
  addGeo(G.box, '#8a5a30', sx, sy + 0.8, sz, 0.18, 1.6, 0.18);
  addGeo(G.box, '#b98048', sx, sy + 1.45, sz, 1.3, 0.55, 0.12, 0, 0.3, 0);
  addGeo(G.box, SNOWC, sx, sy + 1.76, sz, 1.35, 0.1, 0.2, 0, 0.3, 0);
  addGeo(G.box, '#4fa8d8', sx + 0.02, sy + 1.45, sz + 0.07, 0.8, 0.14, 0.04, 0, 0.3, 0);
  addCylCol(sx, sz, 0.25, sy, sy + 1.7); reserve(sx, sz, 1.5);
}
// --- Sled leaning near the cabin
{
  const x = px(57) - 5.5, z = 57.5, y = baseHeight(x, z);
  for (const s of [-0.35, 0.35]) addGeo(G.box, '#c43b2b', x + s, y + 0.12, z, 0.08, 0.08, 2.0);
  for (let i = 0; i < 4; i++) addGeo(G.box, wood[i % 3], x, y + 0.32, z - 0.7 + i * 0.45, 0.9, 0.06, 0.32);
  reserve(x, z, 1.6);
}
// --- Ice fishing spot on the lake
{
  const [hx, hz] = HOLES[6];
  addGeo(G.cyl, '#7a4b2a', hx + 1.9, 0.3, hz + 0.6, 0.3, 0.6, 0.3);
  addGeo(G.cyl, '#5a3820', hx + 1.2, 0.75, hz + 0.3, 0.025, 1.9, 0.025, 0, 0, 0.9);
  addGeo(G.box, '#c43b2b', hx + 2.4, 0.2, hz + 1.3, 0.5, 0.4, 0.4);
  addCylCol(hx + 1.9, hz + 0.6, 0.35, 0, 0.6);
}
// --- Fires (campfires at checkpoints) + beacon braziers
const FIRES = [];
const fireGlowM = { map: softTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
function makeFlames(x, y, z, s) {
  const fl = [];
  for (let i = 0; i < 3; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ ...fireGlowM, color: ['#ff7a1a', '#ffb347', '#fff0a0'][i], opacity: 0.9 }));
    sp.position.set(x, y + (0.35 + i * 0.12) * s, z); sp.scale.set(1.3 * s * (1 - i * 0.25), 1.8 * s * (1 - i * 0.2), 1); scene.add(sp); fl.push(sp);
  }
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ ...fireGlowM, color: '#ff9a3a', opacity: 0.35 }));
  halo.position.set(x, y + 0.6 * s, z); halo.scale.setScalar(4.5 * s); scene.add(halo); fl.push(halo);
  return fl;
}
function addCampfire(x, z) {
  const y = baseHeight(x, z);
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28; addGeo(G.rock, '#8a8f98', x + Math.sin(a) * 0.75, y + 0.1, z + Math.cos(a) * 0.75, 0.22, 0.18, 0.22); }
  for (let i = 0; i < 3; i++) addGeo(G.cyl, wood[i], x, y + 0.2, z, 0.1, 1.2, 0.1, Math.PI / 2, i * 1.05, 0.25);
  for (const s of [-1, 1]) addGeo(G.cyl, '#7a4b2a', x + s * 2.0, y + 0.25, z + 0.4, 0.22, 1.6, 0.22, Math.PI / 2, 0.3, 0);
  addCylCol(x, z, 0.75, y, y + 0.5);
  reserve(x, z, 2.5);
  const f = { x, y, z, s: 1, lit: true, fl: makeFlames(x, y, z, 1) };
  FIRES.push(f); return f;
}
function addBrazier(x, z, y) {
  addGeo(G.cyl6, '#8d96a3', x, y + 0.6, z, 0.55, 1.2, 0.55);
  addGeo(G.cyl6, '#7a838f', x, y + 0.08, z, 0.8, 0.16, 0.8);
  addGeo(G.cyl, '#3f3a38', x, y + 1.35, z, 0.7, 0.3, 0.7);
  addGeo(G.cyl, '#2a2625', x, y + 1.52, z, 0.6, 0.06, 0.6);
  addGeo(G.box, SNOWC, x, y + 1.6, z, 0.9, 0.08, 0.9);
  addCylCol(x, z, 0.62, y, y + 1.55);
  const f = { x, y: y + 1.45, z, s: 1.5, lit: false, fl: null };
  FIRES.push(f); return f;
}
// --- Windbreak rocks on the ridge (windward = -x side)
const WINDROCKS = [-36, -41.2, -48, -52.8].map(z => {
  const x = px(z) - 2.5, y = alt(z);
  addGeo(lumpy(1, rand() * 30, 0.22, 10, 8), '#7a8492', x, y + 0.9, z, 1.6, 1.9, 1.7, 0, rand() * 6, 0, 0.08);
  addGeo(lumpy(1, rand() * 30, 0.3, 8, 6), SNOWC, x - 0.15, y + 2.4, z, 1.25, 0.45, 1.3);
  addCylCol(x, z, 1.35, y - 2, y + 2.6);
  return { x, z };
});
// wind flags show the gusts
const FLAGS = [];
for (const z of [-30.5, -50.5]) {
  const x = px(z) + 2.6 + (z < -40 ? -0.8 : 0), y = baseHeight(x, z);
  addGeo(G.cyl, '#6b4426', x, y + 1.6, z, 0.07, 3.2, 0.07); addCylCol(x, z, 0.12, y, y + 3.2);
  const g = new THREE.Group(); g.position.set(x, y + 2.9, z); scene.add(g);
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.55, 6, 1).translate(0.6, 0, 0), new THREE.MeshStandardMaterial({ color: '#e3352b', side: THREE.DoubleSide, roughness: 0.8 }));
  cloth.castShadow = true; g.add(cloth); FLAGS.push({ g, cloth, base: cloth.geometry.attributes.position.array.slice() });
}
// --- Ice Gate (melts once 3 beacons are lit)
const GATE = (() => {
  const z = -88.5, x = px(z), y = alt(z);
  const g = new THREE.Group(); g.position.set(x, y, z); scene.add(g);
  const im = new THREE.MeshStandardMaterial({ color: '#a8dcf5', roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.85, emissive: '#2a6f9a', emissiveIntensity: 0.25 });
  const im2 = new THREE.MeshStandardMaterial({ color: '#d4f1ff', roughness: 0.05, transparent: true, opacity: 0.9, emissive: '#4f9ac4', emissiveIntensity: 0.3 });
  for (let i = 0; i < 9; i++) {
    const w = rr(2.2, 3.0), h = rr(5.5, 7.5);
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, rr(1.4, 2.0)), i % 2 ? im : im2);
    b.position.set(-10 + i * 2.5, h / 2 - 0.5, rr(-0.2, 0.2)); b.rotation.z = rr(-0.05, 0.05); b.castShadow = true; g.add(b);
    const sp = new THREE.Mesh(new THREE.ConeGeometry(rr(0.5, 0.9), rr(1.5, 2.8), 5), im2); sp.position.set(b.position.x + rr(-0.4, 0.4), h - 0.5 + 0.8, 0); g.add(sp);
  }
  const lamps = [];
  for (let i = 0; i < 3; i++) {
    const holder = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.2, 0.35, 8), new THREE.MeshStandardMaterial({ color: '#3f3a38' }));
    holder.position.set(-2.4 + i * 2.4, 3.2, 1.1); g.add(holder);
    const fl = new THREE.Sprite(new THREE.SpriteMaterial({ ...fireGlowM, color: '#ffb347', opacity: 0 }));
    fl.position.set(-2.4 + i * 2.4, 3.7, 1.15); fl.scale.set(0.9, 1.3, 1); g.add(fl); lamps.push(fl);
  }
  const col = addBoxCol(x, y - 1, z, 23, 10, 1.8);
  reserve(x, z, 8);
  return { g, col, lamps, x, z, y, state: 'frozen', t: 0, warnT: 0 };
})();
// --- Summit: flag + frost portal
const SUMMIT = (() => {
  const z = -107.5, x = px(z), y = baseHeight(x, z);
  const im = '#bfe6f8';
  for (const s of [-1, 1]) {
    addGeo(G.cyl6, im, x + s * 2.0, y + 2.2, z, 0.55, 4.6, 0.55, 0, 0.3, 0, 0.06);
    addGeo(G.cone, '#e4f6ff', x + s * 2.0, y + 5.0, z, 0.55, 1.2, 0.55);
    addCylCol(x + s * 2.0, z, 0.55, y - 0.5, y + 5.4);
  }
  addGeo(G.box, '#a8d6ee', x, y + 4.7, z, 4.8, 0.55, 0.9);
  addGeo(G.box, SNOWC, x, y + 5.05, z, 5.0, 0.2, 1.0);
  const portal = new THREE.Mesh(new THREE.CircleGeometry(1.6, 48), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: timeU },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform float uTime; varying vec2 vUv;
      void main(){ vec2 p=vUv*2.-1.; float r=length(p); float a=atan(p.y,p.x);
        float sw = sin(a*3. + r*14. - uTime*3.)*.5+.5; float sw2 = sin(a*6. - r*8. + uTime*2.)*.5+.5;
        vec3 col = mix(vec3(.35,.6,.95), vec3(.92,.98,1.), sw*.7+sw2*.3);
        col += vec3(1.)*smoothstep(.3,0.,r);
        float edge = smoothstep(1.,.86,r); float ring = smoothstep(.8,.95,r)*edge;
        gl_FragColor = vec4(col*1.25 + ring*vec3(.6,.85,1.), edge*(.6+.4*sw)); }`
  }));
  portal.position.set(x, y + 2.3, z); scene.add(portal);
  // flag
  const fx = x + 4.2, fz = z + 3.5, fy = baseHeight(fx, fz);
  addGeo(G.cyl, '#d9dde3', fx, fy + 2.5, fz, 0.07, 5, 0.07); addCylCol(fx, fz, 0.12, fy, fy + 5);
  addGeo(G.sph, '#ffd24a', fx, fy + 5.05, fz, 0.14, 0.14, 0.14);
  const g = new THREE.Group(); g.position.set(fx, fy + 4.55, fz); scene.add(g);
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.0, 8, 1).translate(0.9, 0, 0), new THREE.MeshStandardMaterial({ color: '#ff8a1f', side: THREE.DoubleSide, roughness: 0.8 }));
  cloth.castShadow = true; g.add(cloth); FLAGS.push({ g, cloth, base: cloth.geometry.attributes.position.array.slice(), calm: true });
  reserve(x, z, 6); reserve(fx, fz, 2);
  return { portal, pos: new V3(x, y + 0.2, z) };
})();

/* =====================================================================
   CREVASSE PLATFORMS + THIN ICE
   ===================================================================== */
const iceMat = new THREE.MeshStandardMaterial({ color: '#a6d8f0', roughness: 0.2, metalness: 0.05 });
const snowTopM = new THREE.MeshStandardMaterial({ color: '#f4f8ff', roughness: 0.9 });
const iceUnderM = new THREE.MeshStandardMaterial({ color: '#7fbfe0', roughness: 0.25 });
const plat = (d) => addPlatform({ size: 2.4, mats: { stone: iceMat, moss: snowTopM, under: iceUnderM }, ...d });
const CPL = [
  plat({ x: px(-63.6), z: -63.6, top: 14.2 }),
  plat({ x: px(-67.2), z: -67.2, top: 14.8, mode: 'x', amp: 2.2, sp: 1.1, phase: 0 }),
  plat({ x: px(-70.8), z: -70.8, top: 15.2, crumble: true }),
  plat({ x: px(-74.4), z: -74.4, top: 15.6, size: 2.8 }),
  plat({ x: px(-77.6), z: -77.6, top: 15.4, mode: 'y', amp: 1.0, sp: 1.3, phase: 1 }),
  plat({ x: px(-74.4) - 3.7, z: -74.4, top: 15.6, mode: 'y', amp: 1.7, sp: 1.0, phase: 2, size: 2.2 }),
];
const LEDGE3 = { x: px(-74.4) - 7.6, z: -74.4, top: 17.0 };
addStoneBlock(LEDGE3.x, -30, LEDGE3.z, 3.2, LEDGE3.top + 30 - 0.1, 3.2, false, '#8a96a6');
addGeo(G.box, SNOWC, LEDGE3.x, LEDGE3.top + 0.0, LEDGE3.z, 3.3, 0.2, 3.3);
reserve(LEDGE3.x, LEDGE3.z, 3);
// thin ice tiles across the open-water ring to the island
const thinIce = new THREE.MeshStandardMaterial({ color: '#d9f3ff', roughness: 0.1, transparent: true, opacity: 0.9 });
const TILES = [4.35, 5.85].map(r => {
  const p = addPlatform({ x: ISLE.x + r, z: ISLE.z, top: 0.05, size: 1.5, crumble: true, mats: { stone: thinIce } });
  p.thick = 0.3; p.col.ice = true;
  p.grp.children[0].scale.y = 0.35; p.grp.children[0].position.y = -0.1;
  return p;
});

/* =====================================================================
   BEACONS (3 fire beacons) + COCOA
   ===================================================================== */
function addBeacon(x, z, y, fx, fz) {
  const br = addBrazier(x, z, y);
  const food = addFood('beacon', fx, fz, y);
  food.brazier = br;
  return food;
}
const BEACONS = [
  addBeacon(ISLE.x - 0.6, ISLE.z, lakeH(ISLE.x - 0.6, ISLE.z), ISLE.x + 1.6, ISLE.z),
  addBeacon(SPUR.x - 0.6, SPUR.z, alt(SPUR.z), SPUR.x + 1.3, SPUR.z),
  addBeacon(LEDGE3.x - 0.7, LEDGE3.z, LEDGE3.top, LEDGE3.x + 0.9, LEDGE3.z + 0.3),
];
const COCOA = [
  addFood('cocoa', px(-9) - 5.6, -9),
  addFood('cocoa', SPUR.x + 0.4, SPUR.z + 1.5, alt(SPUR.z)),
  addFood('cocoa', px(-74.4) + 0.6, -74.4 + 0.7, 15.6),
];
// campfires next to the checkpoints
const CPS = [[px(62), 62], [px(8), 8], [px(-27.5), -27.5], [px(-58.5), -58.5], [px(-83), -83]];
for (const [x, z] of CPS) addCheckpoint(x + 2.6, z, x, z);
for (const [x, z] of CPS) addCampfire(x - 3.2, z - 0.5);

/* =====================================================================
   RANDOM SCENERY: snowy pines, rocks, drifts, ice crystals
   ===================================================================== */
const PINEC = ['#2f5d3a', '#356b42', '#2a5235', '#3b7348'];
function addSnowPine(x, z, s = 1, collide = true) {
  const y = baseHeight(x, z) - 0.2, col = PINEC[Math.floor(rand() * PINEC.length)];
  addGeo(G.cyl6, '#5a3c26', x, y + 0.8 * s, z, 0.26 * s, 1.6 * s, 0.26 * s);
  for (let i = 0; i < 4; i++) {
    const r = (1.9 - i * 0.4) * s, h = (2.1 - i * 0.2) * s, yy = y + (1.5 + i * 1.2) * s + h / 2, ry = rand() * 6;
    addGeo(G.cone, col, x, yy, z, r, h, r, 0, ry, 0, 0.08);
    addGeo(G.cone, SNOWC, x, yy + h * 0.22, z, r * 0.78, h * 0.62, r * 0.78, 0, ry, 0, 0.03);
  }
  if (collide) addCylCol(x, z, 0.4 * s, y, y + 7 * s);
}
function addSnowRock(x, z, s = 1, collide = true) {
  const y = baseHeight(x, z), sy = s * rr(0.55, 0.85), ry = rand() * 6;
  addGeo(lumpy(1, rand() * 40, 0.25, 8, 6), ['#7e8896', '#8c95a2', '#6f7987'][Math.floor(rand() * 3)], x, y + sy * 0.35, z, s * 1.15, sy, s, 0, ry, 0, 0.1);
  addGeo(lumpy(1, rand() * 40, 0.3, 8, 6), SNOWC, x, y + sy * 0.72, z, s * 0.95, sy * 0.35, s * 0.8, 0, ry, 0, 0.03);
  if (collide && s > 0.6) addCylCol(x, z, s * 0.9, y, y + sy * 0.9);
}
const crystalBatch = [];
function addCrystals(x, z, y) {
  useBatch(crystalBatch);
  for (let i = 0; i < 4; i++) { const a = rand() * 6, h = rr(0.6, 1.4); addGeo(G.cyl6, ['#9fe3ff', '#c9f1ff', '#7fd0f5'][i % 3], x + Math.sin(a) * 0.35, y + h * 0.4, z + Math.cos(a) * 0.35, 0.13, h, 0.13, Math.sin(a) * 0.4, 0, Math.cos(a) * 0.4); }
  useBatch(batch);
}
function canPlace(x, z, margin = 3.2) {
  if (z > 78 || z < -116) return false;
  if (lakeN(x, z) < 1.35) return false;
  if (Math.abs(x - px(z)) < margin) return false;
  if (z < 12 && z > -34 && Math.abs(x - px(z)) < sideW(z, x < px(z) ? -1 : 1) + 3) return false;   // keep the gully + alcoves clear
  if (ridgeK(z) > 0.01 || crev(z) > 0.01 || (z < -58 && z > -82)) return false;
  if (Math.abs(z - GATE.z) < 3) return false;
  for (const r of reserved) if ((x - r.x) ** 2 + (z - r.z) ** 2 < r.r * r.r) return false;
  const h = baseHeight(x, z);
  return slopeAt(x, z) < 0.75 && h > alt(z) - 1.5 && h < alt(z) + 14;
}
{
  let n = 0;
  for (let i = 0; i < 1400 && n < 150; i++) {
    const z = rr(-114, 78), x = px(z) + rr(-34, 34);
    if (!canPlace(x, z, 4)) continue;
    addSnowPine(x, z, rr(0.75, 1.35), true); n++;
  }
  n = 0;
  for (let i = 0; i < 900 && n < 70; i++) {
    const z = rr(-114, 78), x = px(z) + rr(-30, 30);
    if (!canPlace(x, z, 2.6)) continue;
    addSnowRock(x, z, rr(0.4, 1.4), true); n++;
  }
  // drifts (soft mounds)
  n = 0;
  for (let i = 0; i < 600 && n < 60; i++) {
    const z = rr(-114, 78), x = px(z) + rr(-26, 26);
    if (!canPlace(x, z, 2.2)) continue;
    addGeo(G.sph, SNOWC, x, baseHeight(x, z) - 0.1, z, rr(0.8, 1.8), rr(0.3, 0.6), rr(0.8, 1.8), 0, rand() * 6, 0); n++;
  }
  n = 0;
  for (let i = 0; i < 500 && n < 26; i++) {
    const z = rr(-114, 78), x = px(z) + rr(-18, 18);
    if (!canPlace(x, z, 2.4)) continue;
    addCrystals(x, z, baseHeight(x, z)); n++;
  }
  // crystals in the crevasse walls (decor)
  for (let i = 0; i < 16; i++) { const z = rr(-62, -78), s = rand() < 0.5 ? -1 : 1, x = px(z) + s * rr(9.6, 10.6); addCrystals(x, z, baseHeight(x, z)); }
  // pines on the island + shore pines framing the lake
  addSnowPine(ISLE.x - 1.6, ISLE.z - 1.6, 0.8, true);
  addSnowPine(ISLE.x - 1.2, ISLE.z + 1.9, 0.65, true);
}
flushBatch();
flushBatch(crystalBatch, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.1, metalness: 0.1, emissive: '#3a8fc0', emissiveIntensity: 0.35, transparent: true, opacity: 0.92 }));

/* =====================================================================
   PICKUPS, ENEMIES
   ===================================================================== */
addFood('berry', px(52) - 5, 52);
addFood('berry', px(-29) + 4.5, -29.5);
addFood('berry', px(-82) - 4, -82);
{
  const okAt = (x, z) => !inHole(x, z, 0.6);
  for (let z = 58; z > 44; z -= 3.2) acornAtGround(px(z) + Math.sin(z * 0.7) * 1.0, z);
  // slalom across the ice
  for (let z = 41; z > 12; z -= 2.6) { let x = px(z) + Math.sin(z * 0.5) * 2.2; if (!okAt(x, z)) x += 3.2; if (okAt(x, z)) addAcorn(x, 0.55, z); }
  for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28; addAcorn(ISLE.x + Math.sin(a) * 2.2, lakeH(ISLE.x + Math.sin(a) * 2.2, ISLE.z + Math.cos(a) * 2.2) + 0.55, ISLE.z + Math.cos(a) * 2.2); }
  for (const p of TILES) addAcorn(p.x, 0.9, p.z);
  for (let z = 6; z > -24; z -= 3) acornAtGround(px(z) + Math.sin(z * 0.4) * 1.5, z);
  for (const [az, s] of ALCOVES) for (let k = 0; k < 3; k++) acornAtGround(px(az) + s * (5.0 + k * 0.7), az - 0.8 + k * 0.8);
  for (let z = -33; z > -56; z -= 2.6) acornAtGround(px(z), z);
  for (let k = 1; k <= 3; k++) acornAtGround(px(SPUR.z) - k * 2.0, SPUR.z);
  for (const p of CPL) addAcorn(p.x, p.top + 0.9 + (p.mode === 'y' ? 0.6 : 0), p.z);
  addAcorn(LEDGE3.x + 0.8, LEDGE3.top + 0.8, LEDGE3.z - 0.9); addAcorn(LEDGE3.x - 0.6, LEDGE3.top + 0.8, LEDGE3.z - 1.0);
  for (let z = -81; z > -87; z -= 2.2) acornAtGround(px(z) + 1.5, z);
  for (let z = -91; z > -104; z -= 2.4) acornAtGround(px(z) + Math.sin(z * 0.6) * 2.0, z);
}
flushBatch();
// Enemies
[[px(56) + 6, 56], [px(48) - 7, 48], [px(-26) + 4.5, -26], [px(-84) + 4, -84.5], [px(-97) - 5, -97]].forEach(([x, z]) => addEnemy(x, z, 'beetle', 'snow'));
[[10, 23], [-1, 35], [px(-29.5) - 5, -29.5], [px(-59.5) + 4, -59.8], [px(-103) + 5.5, -103]].forEach(([x, z]) => addEnemy(x, z, 'snowman'));
[[px(54) + 3, 54], [px(10) - 6, 11], [px(-85) - 4, -86], [px(-98) + 4, -98]].forEach(([x, z]) => addEnemy(x, z, 'bat', 'owl'));
flushBatch();

/* =====================================================================
   HUD: warmth meter + frost overlay
   ===================================================================== */
const style = document.createElement('style');
style.textContent = `#warm{display:flex;align-items:center;gap:8px;background:rgba(20,40,70,.32);padding:5px 12px 5px 9px;border-radius:30px;width:max-content}
#warm .wi{font-size:20px;line-height:1;filter:drop-shadow(0 1px 1px rgba(0,0,0,.4))}
#warm .wb{width:128px;height:12px;border-radius:10px;background:rgba(0,0,0,.35);overflow:hidden;border:2px solid rgba(255,255,255,.55)}
#warm .wb i{display:block;height:100%;width:100%;border-radius:8px;background:linear-gradient(90deg,#5fc8ff,#ffd166 55%,#ff7a2a);transition:width .15s}
#warm.cold .wb{animation:wpulse .6s infinite alternate}@keyframes wpulse{to{border-color:#7fd8ff;box-shadow:0 0 10px #7fd8ff}}
#frost{position:fixed;inset:0;pointer-events:none;opacity:0;z-index:4;background:radial-gradient(ellipse at center,rgba(255,255,255,0) 48%,rgba(205,235,255,.55) 75%,rgba(235,248,255,.95) 100%);transition:opacity .3s}`;
document.head.appendChild(style);
const warmEl = document.createElement('div'); warmEl.id = 'warm'; warmEl.innerHTML = '<span class="wi">🔥</span><div class="wb"><i></i></div>';
document.getElementById('hearts').after(warmEl);
const warmBar = warmEl.querySelector('i'), warmIcon = warmEl.querySelector('.wi');
const frostEl = document.createElement('div'); frostEl.id = 'frost'; document.body.appendChild(frostEl);

/* =====================================================================
   SNOWFALL
   ===================================================================== */
const SNOW = (() => {
  const N = 1500, g = new THREE.BufferGeometry(), arr = new Float32Array(N * 3), sp = new Float32Array(N);
  for (let i = 0; i < N; i++) { arr[i * 3] = START.x + rr(-35, 35); arr[i * 3 + 1] = START.y + rr(-6, 28); arr[i * 3 + 2] = START.z + rr(-35, 35); sp[i] = rr(1.0, 2.2); }
  g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  const m = new THREE.Points(g, new THREE.PointsMaterial({ map: softTex, color: '#ffffff', size: 0.2, transparent: true, opacity: 0.9, depthWrite: false }));
  m.frustumCulled = false; scene.add(m);
  return { m, arr, sp, N };
})();

/* =====================================================================
   MOUNTAIN LOGIC
   ===================================================================== */
let lit = 0, warmth = 100, coldHintT = 0, ridgeHint = false, gustNow = 0, gustWarn = 0, lastGust = false;
const fireLight = new THREE.PointLight('#ffa040', 0, 12, 1.5); scene.add(fireLight);
const gateOpen = () => GATE.state !== 'frozen';
const onRidge = (x, y, z) => z < RIDGE0 + 1 && z > RIDGE1 && y > 9;
function sheltered(x, z) { for (const r of WINDROCKS) if (x > r.x && x < r.x + 5 && Math.abs(z - r.z) < 1.9) return true; return false; }
LV.wind = (x, y, z) => {
  if (gustNow <= 0 || !onRidge(x, y, z)) return [0, 0];
  return [gustNow * (sheltered(x, z) ? 0.5 : 6.0), 0];
};
// Snowballs rolling down the gully
const BALLS = [];
const ballGeo = new THREE.SphereGeometry(1, 18, 14), ballMat = new THREE.MeshStandardMaterial({ color: '#f6faff', roughness: 0.85 });
let ballT = 1.0, ballLane = 0;
const BALL_Z0 = -24.5, BALL_Z1 = 9;
function spawnBall() {
  let b = BALLS.find(q => !q.alive);
  if (!b) { b = { m: new THREE.Mesh(ballGeo, ballMat), alive: false }; b.m.castShadow = true; scene.add(b.m); BALLS.push(b); }
  const lanes = [-2.2, 1.2, -0.4, 2.3, -1.6, 0.6];
  b.off = lanes[ballLane++ % lanes.length] + rr(-0.3, 0.3);
  b.z = BALL_Z0; b.v = 3; b.r = 0.8; b.rot = 0; b.alive = true; b.m.visible = true;
  if (Math.abs(P.pos.z - (BALL_Z0 + BALL_Z1) / 2) < 26) Sfx.noise(0.7, 0.07, 160, 'lowpass', 0, 90);
}
function updateBalls(dt, t) {
  ballT -= dt;
  if (ballT <= 0) { spawnBall(); ballT = 2.8; }
  for (const b of BALLS) {
    if (!b.alive) continue;
    b.v = Math.min(10, b.v + dt * 4.5); b.z += b.v * dt;
    b.r = lerp(0.8, 1.25, smoothstep(BALL_Z0, BALL_Z1, b.z));
    const x = px(b.z) + b.off, y = baseHeight(x, b.z) + b.r;
    b.rot += b.v * dt / b.r;
    b.m.position.set(x, y, b.z); b.m.scale.setScalar(b.r); b.m.rotation.set(b.rot, 0, 0);
    if (Math.random() < dt * 20) emit(new V3(x + rr(-0.5, 0.5), y - b.r + 0.1, b.z - b.r * 0.6), { color: '#ffffff', vel: [0, 0.8, -1], spread: 0.6, life: 0.5, size: 0.35, grow: 1, opacity: 0.7 });
    if (state === 'playing' && !P.respawning) {
      const dx = P.pos.x - x, dy = P.pos.y + 0.6 - y, dz = P.pos.z - b.z;
      if (dx * dx + dy * dy + dz * dz < (b.r + 0.45) ** 2) { hurtPlayer(x + (dx >= 0 ? -1.2 : 1.2), P.pos.z - 0.6); cam.shake = 0.45; }
    }
    if (b.z > BALL_Z1) {
      b.alive = false; b.m.visible = false;
      burst(new V3(x, y, b.z), 22, { color: '#ffffff', vel: [0, 3, 2], spread: 2.6, grav: 12, life: 0.8, size: 0.5 });
      if (Math.abs(P.pos.z - b.z) < 20) Sfx.noise(0.35, 0.12, 900, 'lowpass', 0, 200);
    }
  }
}
function updateWind(dt, t) {
  const ph = ((t % 4.6) + 4.6) % 4.6;
  gustWarn = ph > 2.0 && ph < 3.0 ? 1 : 0;
  gustNow = smoothstep(3.0, 3.25, ph) * smoothstep(4.6, 4.35, ph);
  const near = P.pos.z < RIDGE0 + 6 && P.pos.z > RIDGE1 - 4;
  const g = gustNow > 0.1;
  if (g && !lastGust && near) Sfx.noise(1.6, 0.13, 350, 'bandpass', 0, 1400);
  lastGust = g;
  if (near) {
    const rate = gustNow > 0.1 ? 70 : gustWarn ? 14 : 2;
    for (let k = 0; k < 4; k++) if (Math.random() < dt * rate / 4) {
      emit(new V3(P.pos.x - rr(6, 12), P.pos.y + rr(-1, 4), P.pos.z + rr(-10, 8)), { color: '#ffffff', vel: [gustNow > 0.1 ? 18 : 9, rr(-0.5, 0.5), 0], spread: 0.3, life: 0.9, size: rr(0.18, 0.35), opacity: 0.8 });
    }
  }
  for (const f of FLAGS) {
    const a = f.cloth.geometry.attributes.position, s = f.calm ? 0.35 : 0.25 + gustNow * 1.2 + gustWarn * 0.3;
    for (let i = 0; i < a.count; i++) { const u = f.base[i * 3]; a.setZ(i, Math.sin(t * (6 + s * 6) - u * 4) * u * 0.15 * (1 + s)); }
    a.needsUpdate = true;
    if (!f.calm) f.g.rotation.y = lerp(0.9, 0, Math.min(1, gustNow + gustWarn * 0.3));
  }
}
function lightBeacon(f) {
  const br = f.brazier; br.lit = true; br.fl = makeFlames(br.x, br.y, br.z, br.s);
  lit++;
  Sfx.power(); cam.shake = Math.max(cam.shake, 0.15);
  burst(new V3(br.x, br.y + 0.8, br.z), 30, { color: '#ffb347', vel: [0, 4, 0], spread: 2.2, life: 0.9, size: 0.4, additive: true });
  const l = GATE.lamps[lit - 1]; if (l) l.material.opacity = 0.95;
  toast(`Suar Api menyala! (${lit}/3)`, lit < 3 ? 'Suar menghangatkan Tupi — cari suar berikutnya' : 'Semua suar menyala! Gerbang Es mulai mencair', 3200);
}
function updateFires(dt, t) {
  let best = null, bd = 400;
  for (const f of FIRES) {
    if (!f.lit || !f.fl) continue;
    const d2 = (P.pos.x - f.x) ** 2 + (P.pos.z - f.z) ** 2;
    if (d2 < bd) { bd = d2; best = f; }
    if (d2 > 3600) continue;
    for (let i = 0; i < 3; i++) { const sp = f.fl[i]; const k = 1 + Math.sin(t * (11 + i * 3) + f.x) * 0.12 + Math.sin(t * 23 + i) * 0.06; sp.scale.set(1.3 * f.s * (1 - i * 0.25) * k, 1.8 * f.s * (1 - i * 0.2) * (2 - k), 1); }
    if (Math.random() < dt * 6) emit(new V3(f.x + rr(-0.3, 0.3), f.y + 0.6 * f.s, f.z + rr(-0.3, 0.3)), { color: '#ffb347', vel: [0, 2.2, 0], spread: 0.4, life: 0.9, size: 0.12, additive: true });
    if (Math.random() < dt * 3) emit(new V3(f.x, f.y + 1.6 * f.s, f.z), { color: '#9aa3ad', vel: [0, 1.4, 0], spread: 0.3, life: 2.0, size: 0.6, grow: 2, opacity: 0.35 });
  }
  if (best) { fireLight.position.set(best.x, best.y + 1.2 * best.s, best.z); fireLight.intensity = 7 + Math.sin(t * 17) * 1.2 + Math.sin(t * 7.3) * 0.8; }
  else fireLight.intensity = 0;
  // chimney smoke + cocoa steam
  if (Math.random() < dt * 4) emit(CABIN.chimney.clone(), { color: '#c9d1da', vel: [0.4, 1.6, 0], spread: 0.3, life: 3, size: 0.8, grow: 2.5, opacity: 0.45 });
  for (const c of COCOA) if (!c.taken && Math.random() < dt * 2.5 && c.pos.distanceToSquared(P.pos) < 900) emit(c.pos.clone().setY(c.pos.y + 0.85), { color: '#ffffff', vel: [0, 0.8, 0], spread: 0.1, life: 1.2, size: 0.25, grow: 1.5, opacity: 0.5 });
  for (const b of BEACONS) if (!b.taken && Math.random() < dt * 10) emit(b.g.userData.spin.getWorldPosition(new V3()).add(new V3(-0.14, 0.55, 0)), { color: '#ffb347', vel: [0, 1.4, 0], spread: 0.15, life: 0.5, size: 0.16, additive: true });
}
function updateWarmth(dt) {
  if (state !== 'playing' || P.respawning) return;
  let heat = false;
  for (const f of FIRES) if (f.lit && (P.pos.x - f.x) ** 2 + (P.pos.z - f.z) ** 2 < 30 && Math.abs(P.pos.y - f.y) < 4) { heat = true; break; }
  if (heat) warmth = Math.min(100, warmth + 35 * dt);
  else warmth -= dt * (100 / 90) * (onRidge(P.pos.x, P.pos.y, P.pos.z) ? 2 : 1);
  coldHintT -= dt;
  if (warmth < 30 && coldHintT <= 0 && !heat) { toast('Brrr... Tupi mulai kedinginan!', 'Dekati api unggun atau minum Cokelat Panas', 2600); coldHintT = 18; }
  if (warmth <= 0) {
    warmth = 45; P.hearts--; renderHearts(P.hearts); Sfx.hurt(); cam.shake = 0.3;
    $('dmg').classList.add('on'); setTimeout(() => $('dmg').classList.remove('on'), 250);
    toast('Tupi kedinginan! ❄️', 'Kehilangan 1 nyawa — cari api untuk menghangatkan diri', 2800);
    if (P.hearts <= 0) gameOver();
  }
  warmBar.style.width = warmth.toFixed(1) + '%';
  warmIcon.textContent = heat ? '🔥' : warmth < 30 ? '🥶' : '🔥';
  warmEl.classList.toggle('cold', warmth < 30);
  frostEl.style.opacity = clamp((40 - warmth) / 40, 0, 1) * 0.9;
}
function updateGate(dt, t) {
  const d = Math.hypot(P.pos.x - GATE.x, P.pos.z - GATE.z);
  GATE.warnT -= dt;
  for (let i = 0; i < 3; i++) { const l = GATE.lamps[i]; if (i < lit) l.scale.set(0.9 + Math.sin(t * 13 + i) * 0.1, 1.3 + Math.sin(t * 9 + i) * 0.15, 1); }
  if (GATE.state === 'frozen' && d < 7.5 && state === 'playing') {
    if (lit >= 3) { GATE.state = 'melting'; GATE.t = 0; Sfx.gate(); cam.shake = 0.4; toast('Gerbang Es mencair!', 'Jalan menuju puncak terbuka', 2800); updateMission(); }
    else if (GATE.warnT <= 0) { toast('Gerbang Es membeku', `Nyalakan 3 Suar Api untuk mencairkannya (${lit}/3)`, 2400); GATE.warnT = 5; }
  }
  if (GATE.state === 'melting') {
    GATE.t = Math.min(1, GATE.t + dt * 0.35);
    const k = smoothstep(0, 1, GATE.t);
    GATE.g.scale.set(1 - k * 0.15, Math.max(0.01, 1 - k), 1 - k * 0.3);
    GATE.g.position.x = GATE.x + Math.sin(t * 35) * 0.04 * (1 - k);
    if (GATE.t > 0.55) GATE.col.active = false;
    if (Math.random() < 0.7) emit(new V3(GATE.x + rr(-10, 10), GATE.y + rr(0, 5) * (1 - k), GATE.z + rr(-1, 1)), { color: '#ffffff', vel: [0, 2, 0], spread: 1, life: 1.4, size: 1.1, grow: 1.5, opacity: 0.55 });
    if (GATE.t >= 1) { GATE.state = 'open'; GATE.g.visible = false; }
  }
}
function updateSnowfall(dt, t) {
  const a = SNOW.arr, w = gustNow * 9;
  for (let i = 0; i < SNOW.N; i++) {
    let x = a[i * 3], y = a[i * 3 + 1], z = a[i * 3 + 2];
    y -= SNOW.sp[i] * dt; x += (Math.sin(t * 0.8 + i) * 0.4 + (onRidge(x, P.pos.y, z) ? w : 0)) * dt; z += Math.cos(t * 0.6 + i * 1.3) * 0.3 * dt;
    if (y < P.pos.y - 6) y += 34; else if (y > P.pos.y + 28) y -= 34;
    if (x < P.pos.x - 35) x += 70; else if (x > P.pos.x + 35) x -= 70;
    if (z < P.pos.z - 35) z += 70; else if (z > P.pos.z + 35) z -= 70;
    a[i * 3] = x; a[i * 3 + 1] = y; a[i * 3 + 2] = z;
  }
  SNOW.m.geometry.attributes.position.needsUpdate = true;
}
Object.assign(LV, {
  start: START.clone(),
  exitPos: SUMMIT.portal.position,
  mission() {
    if (lit < 3) return { text: `Nyalakan 3 Suar Api (${lit}/3)`, frac: lit / 3 };
    if (!gateOpen()) return { text: 'Cairkan Gerbang Es', frac: 1 };
    return { text: 'Capai puncak & masuki portal es', frac: 1 };
  },
  objective() {
    if (lit < 3) { const b = BEACONS.find(f => !f.taken); if (b) return { x: b.pos.x, z: b.pos.z, name: 'Suar Api' }; }
    if (!gateOpen()) return { x: GATE.x, z: GATE.z + 2, name: 'Gerbang Es' };
    return { x: SUMMIT.pos.x, z: SUMMIT.pos.z, name: 'Puncak' };
  },
  onFood(f) {
    if (f.type === 'beacon') lightBeacon(f);
    else if (f.type === 'cocoa') { warmth = 100; Sfx.power(); toast('Cokelat Panas! ☕', 'Tupi hangat kembali', 2200); }
  },
  playerUpdate(dt) {
    // freezing lake water
    const inLake = lakeN(P.pos.x, P.pos.z) < 1.05;
    LV.waterY = inLake ? -0.3 : undefined;
    if (inLake && P.pos.y < -0.7 && !P.respawning) fallInWater();
    if (!ridgeHint && P.pos.z < RIDGE0 + 1 && P.pos.y > 9) { ridgeHint = true; toast('Angin kencang!', 'Saat salju beterbangan, berhenti atau berlindung di balik batu', 3400); }
    const sp = SUMMIT.pos;
    if (Math.hypot(P.pos.x - sp.x, P.pos.z - sp.z) < 1.6 && Math.abs(P.pos.y - sp.y) < 1.5) winGame();
  },
  update(dt, t) {
    updateBalls(dt, t);
    updateWind(dt, t);
    updateFires(dt, t);
    updateWarmth(dt);
    updateGate(dt, t);
    updateSnowfall(dt, t);
    for (const c of clouds) { c.position.x += dt * 1.5; if (c.position.x > 200) c.position.x = -200; }
    if (Math.abs(P.pos.z - SUMMIT.pos.z) < 40 && Math.random() < dt * 10) emit(SUMMIT.portal.position.clone().add(new V3(rr(-1.3, 1.3), rr(-1.3, 1.3), 0.2)), { color: '#dff4ff', spread: 0.4, vel: [0, 0.6, 0.4], life: 1, size: 0.22, additive: true });
  },
});
})();
