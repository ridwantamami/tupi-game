/* TUPI — World 5: Ancient Temple (final world + boss) */
(() => {
'use strict';
/* =====================================================================
   LAYOUT: jungle path -> plaza (pool + 2 trap wings) -> Sun Door -> ruined hall
           (fire bars, collapsed floor) -> Sun Pyramid stairs -> boss arena
   ===================================================================== */
const px = (z) => z > 40 ? Math.sin(z * 0.07) * 3 : 0;
const RECTS = [[-10, 10, 38, 80], [-14.8, 14.8, 0.6, 41.3], [-42.5, -14, 17.5, 22.5], [14, 40.5, 13.5, 26.5], [-9.5, 9.5, -62, 0.6], [-34, 34, -122, -60]];
const sdRect = (x, z, [x0, x1, z0, z1]) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1));
const regionD = (x, z) => Math.min(...RECTS.map(r => sdRect(x, z, r)));
const POOL = { x: 0, z: 22, r: 7.6, w: -0.25 };
const PIT = { x0: -8.5, x1: 8.5, z0: -38, z1: -24 };
const inPit = (x, z) => x > PIT.x0 && x < PIT.x1 && z > PIT.z0 && z < PIT.z1;
// pyramid
const Z0 = -61, FL = 6.6, LAND = 3.0, TH = 4.5, NSTEP = 11;
const zs = (i) => Z0 - (FL + LAND) * i;            // flight i starts here
const zf = (i) => zs(i) - FL;                       // tier i front face
const TW = [25, 21, 17, 13];                        // tier half widths
const TOP = TH * 4, ARENA = { x: 0, z: -107.5, z0: zf(3), z1: -119, hw: 12.5 };
function templeHeight(x, z) {
  const d = regionD(x, z);
  let h = 0;
  if (d > 0) { const k = smoothstep(0.2, 6, d); h += k * k * 14 + k * (fbm(x * 0.07, z * 0.07) + 0.6) * 5 + smoothstep(12, 55, d) * 26; }
  if (z > 40 && d <= 0) h += fbm(x * 0.15, z * 0.15) * 0.35 * smoothstep(2, 5, Math.abs(x - px(z)));
  const dp = Math.hypot(x - POOL.x, z - POOL.z);
  if (dp < POOL.r + 0.3) h = lerp(h, -2.5, smoothstep(POOL.r + 0.2, POOL.r - 0.3, dp));
  if (inPit(x, z)) h = -22 + vnoise(x * 0.3, z * 0.3);
  return h;
}
setLevel({
  id: 'temple', title: 'Kuil Kuno', worldName: 'Ancient Temple', height: templeHeight, killY: -8,
  water: (x, z) => Math.hypot(x - POOL.x, z - POOL.z) < POOL.r ? POOL.w : -100,
  bounds: { minX: -46, maxX: 46, minZ: -121, maxZ: 80 },
  env: { sky: true, shadows: true, fog: ['#ead9b4', 70, 280], skyTop: '#4a7fc4', skyMid: '#f2d6a6', hemi: ['#fff1d6', '#6f7f3a', 1.15], sun: 2.6, sunColor: '#ffdca8', exposure: 1.02, motes: '#ffe7a0' },
  dust: '#d9c49a', splash: '#dff6ff', crumbleColor: '#d9c49a', exitColor: '#ffd84a', startYaw: 0,
  enemyName: 'Penjaga Kuil kecil', allEnemiesMsg: ['Semua penjaga kecil kalah!', 'Tinggal sang Penjaga Kuil ⭐'],
  intro: ['Ancient Temple', 'Kumpulkan 3 Kepingan Matahari untuk membuka Pintu Kuil'],
  desc: 'Petualangan terakhir! Tupi tiba di <b>Kuil Matahari</b> yang tersembunyi di hutan. Hindari panah jebakan dan tongkat api, seberangi aula runtuh, daki Piramida Matahari, lalu kalahkan <b>Penjaga Kuil</b> untuk merebut Biji Ek Emas!',
  winTitle: 'TAMAT! Tupi Sang Penjelajah', winText: 'Tupi menemukan <b>Biji Ek Emas</b> legendaris di puncak Kuil Matahari! Seluruh hutan bersorak — petualangan besar Tupi telah selesai. Terima kasih sudah bermain! 🌰✨',
  audio: { bpm: 96, prog: [[52, 55, 59], [53, 57, 60], [50, 53, 57], [52, 56, 59]], mel: [76, 0, 77, 76, 74, 0, 72, 0, 71, 72, 74, 0, 76, 0, 0, 0, 79, 0, 77, 76, 74, 0, 77, 76, 74, 72, 71, 0, 68, 0, 71, 0], lead: 'triangle', leadVol: 0.05, echo: 0.12, echoTime: 0.3 },
});
const CALM_AUDIO = { bpm: 96, prog: [[52, 55, 59], [53, 57, 60], [50, 53, 57], [52, 56, 59]], mel: [76, 0, 77, 76, 74, 0, 72, 0, 71, 72, 74, 0, 76, 0, 0, 0, 79, 0, 77, 76, 74, 0, 77, 76, 74, 72, 71, 0, 68, 0, 71, 0], lead: 'triangle', leadVol: 0.05 };
const BOSS_AUDIO = { bpm: 138, prog: [[45, 48, 52], [46, 50, 53], [45, 48, 52], [44, 47, 52]], mel: [69, 0, 72, 69, 75, 0, 74, 72, 69, 0, 72, 74, 76, 0, 74, 72, 77, 0, 76, 74, 72, 0, 71, 72, 74, 0, 72, 71, 68, 0, 69, 0], lead: 'sawtooth', leadVol: 0.028 };

/* =====================================================================
   TERRAIN + PAVING
   ===================================================================== */
{
  const X0 = -75, X1 = 75, Z0t = -135, Z1t = 95;
  const geo = new THREE.PlaneGeometry(X1 - X0, Z1t - Z0t, 190, 290);
  geo.rotateX(-Math.PI / 2); geo.translate((X0 + X1) / 2, 0, (Z0t + Z1t) / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, templeHeight(p.getX(i), p.getZ(i)));
  geo.computeVertexNormals();
  const n = geo.attributes.normal, cols = new Float32Array(p.count * 3);
  const cA = new THREE.Color('#4f9a2e'), cB = new THREE.Color('#7fbf3e'), cDirt = new THREE.Color('#b88a52'), cDirt2 = new THREE.Color('#a47544');
  const cRock = new THREE.Color('#8c7d66'), cRock2 = new THREE.Color('#6f6250'), cBed = new THREE.Color('#5d7a62'), cDeep = new THREE.Color('#3d3328');
  const c = new THREE.Color(), t = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ny = n.getY(i);
    const nn = vnoise(x * 0.12, z * 0.12) * 0.5 + 0.5;
    c.copy(cA).lerp(cB, nn).multiplyScalar(0.88 + vnoise(x * 0.7, z * 0.7) * 0.08);
    if (z > 38) { const pm = 1 - smoothstep(1.4, 2.4 + vnoise(x * 0.5, z * 0.5) * 0.6, Math.abs(x - px(z))); if (pm > 0) { t.copy(cDirt).lerp(cDirt2, vnoise(x * 1.3, z * 1.3) * 0.5 + 0.5); c.lerp(t, pm); } }
    const rm = smoothstep(0.75, 0.52, ny);
    if (rm > 0) { t.copy(cRock).lerp(cRock2, Math.sin(y * 2 + vnoise(x * .3, z * .3) * 2) * 0.5 + 0.5); c.lerp(t, rm); }
    if (y < -0.3) c.lerp(cBed, smoothstep(-0.3, -1.2, y));
    if (y < -4) c.lerp(cDeep, smoothstep(-4, -18, y));
    cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  const terrain = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
  terrain.receiveShadow = true; scene.add(terrain);
}
const paveTex = (() => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d');
  g.fillStyle = '#7d6b52'; g.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) {
    const x = k * 64 + (r % 2) * 32, y = r * 64, l = 62 + rand() * 30;
    g.fillStyle = `hsl(${36 + rand() * 8},${28 + rand() * 12}%,${l}%)`;
    for (const ox of [0, -256]) g.fillRect(x + 2 + ox, y + 2, 60, 60);
  }
  for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(80,130,50,${0.25 + rand() * 0.35})`; g.beginPath(); g.arc(rand() * 256, rand() * 256, rr(3, 12), 0, 7); g.fill(); }
  g.strokeStyle = 'rgba(60,45,30,.5)'; g.lineWidth = 1;
  for (let i = 0; i < 10; i++) { let x = rand() * 256, y = rand() * 256; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += rr(-14, 14); y += rr(-14, 14); g.lineTo(x, y); } g.stroke(); }
  const tx = new THREE.CanvasTexture(cv); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.colorSpace = THREE.SRGBColorSpace; return tx;
})();
const paveMat = new THREE.MeshStandardMaterial({ map: paveTex, roughness: 0.9 });
function addPaving(x0, x1, z0, z1, holes = []) {
  const sh = new THREE.Shape();
  sh.moveTo(x0, -z0); sh.lineTo(x1, -z0); sh.lineTo(x1, -z1); sh.lineTo(x0, -z1); sh.lineTo(x0, -z0);
  for (const [hx, hz, r] of holes) { const h = new THREE.Path(); h.absarc(hx, -hz, r, 0, Math.PI * 2, true); sh.holes.push(h); }
  const geo = new THREE.ShapeGeometry(sh, 40); geo.rotateX(-Math.PI / 2); geo.translate(0, 0.03, 0);
  const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 4, uv.getY(i) / 4);
  const m = new THREE.Mesh(geo, paveMat); m.receiveShadow = true; scene.add(m);
}
addPaving(-14, 14, 2, 40.5, [[POOL.x, POOL.z, POOL.r]]);
addPaving(-42.5, -14, 17.5, 22.5);
addPaving(14, 40.5, 13.5, 26.5);
addPaving(-8.5, 8.5, -24, 2);
addPaving(-8.5, 8.5, -61, -38);
// pool water
{
  const wt = waterTex.clone(); wt.needsUpdate = true; wt.repeat.set(3, 3);
  const g = new THREE.CircleGeometry(POOL.r, 48); g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#5fc8c0', map: wt, roughness: 0.1, metalness: 0.15, transparent: true, opacity: 0.85 }));
  m.position.set(POOL.x, POOL.w, POOL.z); scene.add(m);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(POOL.r + 0.1, 0.28, 6, 48), new THREE.MeshStandardMaterial({ color: '#b89d72', roughness: 0.9 }));
  rim.rotation.x = Math.PI / 2; rim.position.set(POOL.x, 0.05, POOL.z); rim.scale.z = 0.6; rim.receiveShadow = true; scene.add(rim);
  var poolTex = wt;
}

/* =====================================================================
   STONE HELPERS
   ===================================================================== */
const SAND = ['#c9a56a', '#bf9a60', '#d2ae74', '#b8925a'];
const sandC = () => SAND[Math.floor(rand() * SAND.length)];
function wall(x0, x1, z0, z1, h, y0 = 0, color, moss = true) {
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, sx = Math.abs(x1 - x0), sz = Math.abs(z1 - z0);
  addGeo(G.box, color || sandC(), cx, y0 + h / 2, cz, sx, h, sz, 0, 0, 0, 0.05);
  addGeo(G.box, '#a8854f', cx, y0 + h - 0.35, cz, sx + 0.12, 0.25, sz + 0.12);
  if (moss) for (let i = 0; i < Math.max(1, (sx + sz) / 5); i++) { const t = rand(); addGeo(G.box, '#5f9e37', x0 + (x1 - x0) * t, y0 + h + 0.03, z0 + (z1 - z0) * t, rr(0.6, 1.6), 0.12, rr(0.6, 1.2), 0, rand(), 0, 0.15); }
  return addBoxCol(cx, y0, cz, sx, h, sz);
}
const VINE = ['#3f7a2a', '#4d8f30', '#356b24'];
function vines(x0, x1, z, y, n, side = 1) {
  for (let i = 0; i < n; i++) {
    const x = rr(x0, x1), len = rr(1.2, 3.6), c = VINE[i % 3];
    addGeo(G.cyl, c, x, y - len / 2, z + side * 0.05, 0.04, len, 0.04);
    for (let k = 0; k < 4; k++) addGeo(G.sphS, '#5fa83a', x + rr(-0.15, 0.15), y - rr(0.2, len), z + side * 0.1, 0.16, 0.1, 0.16, rand(), rand(), 0);
  }
}
function vinesX(x, z0, z1, y, n, side = 1) {
  for (let i = 0; i < n; i++) {
    const z = rr(z0, z1), len = rr(1.2, 3.6);
    addGeo(G.cyl, VINE[i % 3], x + side * 0.05, y - len / 2, z, 0.04, len, 0.04);
    for (let k = 0; k < 4; k++) addGeo(G.sphS, '#5fa83a', x + side * 0.1, y - rr(0.2, len), z + rr(-0.15, 0.15), 0.1, 0.16, 0.16, rand(), rand(), 0);
  }
}
function column(x, z, h, y0 = 0, broken = false, collide = true) {
  addGeo(G.box, '#a8854f', x, y0 + 0.2, z, 1.3, 0.4, 1.3);
  addGeo(G.cyl, sandC(), x, y0 + h / 2, z, 0.48, h, 0.48);
  for (let k = 1; k < h / 1.2; k++) addGeo(G.cyl, '#b08d58', x, y0 + k * 1.2, z, 0.5, 0.06, 0.5);
  if (!broken) addGeo(G.box, '#a8854f', x, y0 + h + 0.15, z, 1.3, 0.3, 1.3);
  else addGeo(G.cyl6, sandC(), x, y0 + h + 0.1, z, 0.48, 0.3, 0.48, rr(-0.3, 0.3), 0, rr(-0.3, 0.3));
  if (collide) addCylCol(x, z, 0.55, y0, y0 + h + 0.3);
}
const FLAMES = [];
function flame(x, y, z, s = 1) {
  const fl = [];
  for (let i = 0; i < 3; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: ['#ff7a1a', '#ffb347', '#fff0a0'][i], transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
    sp.position.set(x, y + (0.3 + i * 0.1) * s, z); sp.scale.set(1.1 * s * (1 - i * 0.25), 1.6 * s * (1 - i * 0.2), 1); scene.add(sp); fl.push(sp);
  }
  const f = { x, y, z, s, fl }; FLAMES.push(f); return f;
}
function brazier(x, z, y0 = 0, collide = true) {
  addGeo(G.cyl6, '#8a7a60', x, y0 + 0.6, z, 0.35, 1.2, 0.35);
  addGeo(G.cyl, '#4a3f35', x, y0 + 1.3, z, 0.55, 0.3, 0.55);
  if (collide) addCylCol(x, z, 0.45, y0, y0 + 1.4);
  return flame(x, y0 + 1.3, z, 1);
}

/* =====================================================================
   JUNGLE APPROACH + PLAZA
   ===================================================================== */
const START = new V3(px(72), 0, 72); START.y = baseHeight(START.x, START.z);
reserve(START.x, START.z, 4);
// entrance arch
{
  for (const s of [-1, 1]) { column(s * 4.2, 42, 5.2, 0, false); vinesX(s * 4.2 - s * 0.5, 41.5, 42.5, 5.3, 3, -s); }
  addGeo(G.box, '#b8925a', 0, 5.75, 42, 10, 0.8, 1.4); addGeo(G.box, '#5f9e37', 0, 6.2, 42, 9.6, 0.12, 1.2);
  addGeo(G.cyl, '#ffcf4a', 0, 5.75, 42.72, 0.55, 0.06, 0.55, Math.PI / 2, 0, 0);
  reserve(0, 42, 6);
}
// sign
{
  const sx = px(66) + 3.2, sz = 66, sy = baseHeight(sx, sz);
  addGeo(G.box, '#8a5a30', sx, sy + 0.8, sz, 0.18, 1.6, 0.18);
  addGeo(G.box, '#b98048', sx, sy + 1.45, sz, 1.3, 0.55, 0.12, 0, 0.3, 0);
  addGeo(G.box, '#ffcf4a', sx + 0.02, sy + 1.45, sz + 0.07, 0.8, 0.14, 0.04, 0, 0.3, 0);
  addCylCol(sx, sz, 0.25, sy, sy + 1.7); reserve(sx, sz, 1.5);
}
// plaza perimeter walls
wall(-14.8, -14, 22.5, 40.5, 2.6); wall(-14.8, -14, 2, 17.5, 2.6);
wall(14, 14.8, 26.5, 40.5, 2.6); wall(14, 14.8, 2, 13.5, 2.6);
wall(-14.8, -4.2, 40.5, 41.3, 2.6); wall(4.2, 14.8, 40.5, 41.3, 2.6);
vines(-14, -5, 40.4, 2.6, 5, -1); vines(5, 14, 40.4, 2.6, 5, -1);
// plaza ruins: broken columns and statues
for (const [x, z, h, b] of [[-10, 36, 4.2, true], [10, 36, 3.1, true], [-10, 8, 4.8, false], [10, 8, 4.8, false], [-11, 22, 2.2, true], [11, 30, 2.6, true]]) column(x, z, h, 0, b);
for (const [x, z] of [[-12, 30], [12, 14]]) { addGeo(G.box, sandC(), x, 0.35, z, 1.6, 0.7, 1.2, 0, rand(), 0.2); addCylCol(x, z, 0.8, 0, 0.7); }
// --- West wing: dart corridor
wall(-42.5, -16, 22.5, 23.5, 4.2); wall(-42.5, -16, 16.5, 17.5, 4.2); wall(-43.5, -42.5, 16.5, 23.5, 4.2);
vines(-40, -18, 22.45, 4.2, 6, -1); vines(-40, -18, 17.55, 4.2, 6, 1);
const SHARD_W = { x: -40.3, z: 20 };
addStoneBlock(SHARD_W.x, 0, SHARD_W.z, 1.6, 0.5, 1.6, false, '#a8854f');
// --- East wing: fire-bar court
wall(16, 40.5, 26.5, 27.5, 3.4); wall(16, 40.5, 12.5, 13.5, 3.4); wall(40.5, 41.5, 12.5, 27.5, 3.4);
vines(18, 40, 26.45, 3.4, 6, -1); vines(18, 40, 13.55, 3.4, 6, 1);
const SHARD_E = { x: 38.2, z: 20 };
addStoneBlock(SHARD_E.x, 0, SHARD_E.z, 1.6, 0.5, 1.6, false, '#a8854f');
// --- Pool pillars (third shard on top)
const PILLARS = [[5.0, 20.5, 0.9, 1.4], [3.0, 18.2, 0.9, 2.7], [0.4, 18.0, 0.9, 4.0], [-3.4, 22.6, 1.0, 6.6], [-0.8, 25.0, 1.3, 7.6]];
for (const [x, z, r, top] of PILLARS) {
  addGeo(G.cyl6, sandC(), x, (top - 2.5) / 2, z, r, top + 2.5, r, 0, rand(), 0, 0.06);
  addGeo(G.cyl6, '#5f9e37', x, top + 0.03, z, r * 1.03, 0.08, r * 1.03, 0, rand(), 0);
  addCylCol(x, z, r, -2.5, top + 0.05);
}
const SHARD_P = { x: -0.8, z: 25.0, y: 7.65 };
const poolMover = addPlatform({ x: -2.3, z: 19.6, top: 4.0, size: 2.0, mode: 'y', amp: 1.6, sp: 1.1, phase: 0, mats: { stone: new THREE.MeshStandardMaterial({ color: '#bf9a60', roughness: 0.9 }), moss: new THREE.MeshStandardMaterial({ color: '#5f9e37' }) } });
{ const s = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 6, 8), new THREE.MeshStandardMaterial({ color: '#8a7a60' })); s.position.y = -3.3; poolMover.grp.add(s); }
// a big monkey statue overlooking the pool
{
  const x = 0, z = 30.5, y = 0;
  addGeo(G.box, '#a8854f', x, y + 0.5, z, 3.2, 1.0, 2.0);
  addGeo(G.box, sandC(), x, y + 2.0, z, 2.2, 2.0, 1.6);
  addGeo(G.box, sandC(), x, y + 3.7, z, 1.9, 1.5, 1.5);
  for (const s of [-1, 1]) { addGeo(G.cyl, '#b8925a', x + s * 1.15, y + 3.85, z, 0.42, 0.25, 0.42, 0, 0, Math.PI / 2); addGeo(G.box, '#ff7a1a', x + s * 0.4, y + 3.85, z + 0.76, 0.3, 0.15, 0.05); }
  addGeo(G.box, '#8a7a60', x, y + 3.25, z + 0.72, 1.0, 0.45, 0.3);
  addGeo(G.box, '#5f9e37', x, y + 4.5, z, 1.7, 0.15, 1.3);
  addBoxCol(x, y, z, 3.2, 4.5, 2.0);
  reserve(x, z, 3);
}

/* =====================================================================
   SUN DOOR (needs 3 shards)
   ===================================================================== */
wall(-21, -2.6, 0.6, 3.0, 9, 0, '#c9a56a'); wall(2.6, 21, 0.6, 3.0, 9, 0, '#c9a56a');
addGeo(G.box, '#bf9a60', 0, 8.0, 1.8, 5.4, 2.0, 2.4); addBoxCol(0, 7.0, 1.8, 5.4, 2.0, 2.4);
addGeo(G.box, '#a8854f', 0, 9.3, 1.8, 42.4, 0.6, 2.8);
for (let i = -6; i <= 6; i++) if (Math.abs(i) > 1) addGeo(G.box, '#8a7350', i * 2.1, 6.2, 3.05, 0.9, 0.9, 0.1);
vines(-14, -3, 3.05, 9, 8, 1); vines(3, 14, 3.05, 9, 8, 1);
const DOOR = (() => {
  const g = new THREE.Group(); g.position.set(0, 0, 1.8); scene.add(g);
  const sm = new THREE.MeshStandardMaterial({ color: '#9c8462', roughness: 0.9 });
  const d = new THREE.Mesh(new THREE.BoxGeometry(5.2, 7, 1.0), sm); d.position.y = 3.5; d.castShadow = d.receiveShadow = true; g.add(d);
  const gm = new THREE.MeshStandardMaterial({ color: '#ffcf4a', metalness: 0.85, roughness: 0.25, emissive: '#b86a00', emissiveIntensity: 0.4 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.12, 8, 36), new THREE.MeshStandardMaterial({ color: '#6f5d43' })); ring.position.set(0, 4.2, 0.55); g.add(ring);
  const slots = [];
  for (let i = 0; i < 3; i++) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 0.1, 20, 1, false, i * Math.PI * 2 / 3, Math.PI * 2 / 3 - 0.08), gm);
    w.rotation.x = Math.PI / 2; w.position.set(0, 4.2, 0.56); w.visible = false; g.add(w); slots.push(w);
  }
  const col = addBoxCol(0, 0, 1.8, 5.2, 7, 1.0);
  reserve(0, 3, 5);
  return { g, col, slots, state: 'locked', t: 0, filled: 0, warnT: 0 };
})();
brazier(-4, 5.2); brazier(4, 5.2);

/* =====================================================================
   RUINED HALL: fire bars + collapsed floor
   ===================================================================== */
wall(-9.5, -8.5, -62, 0.6, 7); wall(8.5, 9.5, -62, 0.6, 7);
vinesX(-8.45, -60, 0, 7, 14, 1); vinesX(8.45, -60, 0, 7, 14, -1);
for (const z of [-44, -50, -56]) for (const s of [-1, 1]) column(s * 7.2, z, 6.4, 0, rand() < 0.4);
// pit edges (stone lips)
for (const z of [PIT.z1, PIT.z0]) addGeo(G.box, '#8a7350', 0, -0.4, z, 17, 0.8, 0.35);
// broken floor chunks inside the pit (decor)
for (let i = 0; i < 10; i++) addGeo(G.box, sandC(), rr(-7, 7), rr(-21, -16), rr(-37, -25), rr(1, 2.5), rr(0.4, 0.8), rr(1, 2.5), rr(-0.4, 0.4), rand() * 3, rr(-0.4, 0.4));
const hallStone = new THREE.MeshStandardMaterial({ color: '#c09c62', roughness: 0.9 });
const hallMoss = new THREE.MeshStandardMaterial({ color: '#5f9e37', roughness: 1 });
const hallUnder = new THREE.MeshStandardMaterial({ color: '#8a7350', roughness: 0.9 });
const hp = (d) => addPlatform({ size: 2.6, mats: { stone: hallStone, moss: hallMoss, under: hallUnder }, ...d });
const PIT_PL = [
  hp({ x: 0, z: -26.5, top: 0 }),
  hp({ x: 0, z: -30, top: 0, mode: 'x', amp: 3.4, sp: 1.0, phase: 0 }),
  hp({ x: 0, z: -33.5, top: 0, crumble: true }),
  hp({ x: 0, z: -36.7, top: 0 }),
];

/* =====================================================================
   SUN PYRAMID
   ===================================================================== */
const DART_GAPS = [[2, -1], [5, 1], [9, -1]];   // [step index, side] on flight 2 where darts come through
for (let i = 0; i < 4; i++) {
  const H = TH * (i + 1), w = TW[i], f = zf(i), back = -120, cz = (f + back) / 2, d = f - back;
  addGeo(G.box, i % 2 ? '#c9a56a' : '#c19d63', 0, H / 2, cz, w * 2, H, d);
  addBoxCol(0, 0, cz, w * 2, H, d);
  addGeo(G.box, '#a8854f', 0, H - 0.3, f + 0.05, w * 2 + 0.2, 0.35, 0.3);
  addGeo(G.box, '#a8854f', 0, H - 2.6, f + 0.05, w * 2 + 0.1, 0.2, 0.2);
  for (let k = -Math.floor(w / 2.2); k <= Math.floor(w / 2.2); k++) if (Math.abs(k * 2.2) > 3.6) addGeo(G.box, '#8a7350', k * 2.2, H - 1.5, f + 0.06, 1.1, 1.1, 0.1);
  for (let k = 0; k < Math.floor(w / 1.6); k++) addGeo(G.box, '#5f9e37', rr(-w + 1, w - 1), H + 0.03, rr(back + 2, f - 0.5), rr(0.8, 2.2), 0.1, rr(0.6, 1.6), 0, rand(), 0, 0.15);
  vines(-w + 0.5, -3.5, f + 0.06, H, Math.floor(w / 2.5), 1); vines(3.5, w - 0.5, f + 0.06, H, Math.floor(w / 2.5), 1);
  // stair flight i (11 steps) + snake balustrades
  const y0 = TH * i;
  for (let k = 0; k < NSTEP; k++) {
    const top = y0 + (k + 1) * TH / NSTEP, z1 = zs(i) - k * (FL / NSTEP), z2 = z1 - FL / NSTEP;
    addGeo(G.box, k % 2 ? '#d2ae74' : '#c9a56a', 0, (y0 + top) / 2, (z1 + z2) / 2, 5, top - y0, FL / NSTEP + 0.02);
    addBoxCol(0, y0, (z1 + z2) / 2, 5, top - y0, FL / NSTEP + 0.02);
    for (const s of [-1, 1]) { if (i === 2 && DART_GAPS.some(([kk, ss]) => kk === k && ss === s)) continue; addGeo(G.box, '#a8854f', s * 2.85, (y0 + top + 1.2) / 2, (z1 + z2) / 2, 0.7, top + 1.2 - y0, FL / NSTEP + 0.02); addBoxCol(s * 2.85, y0, (z1 + z2) / 2, 0.7, top + 1.2 - y0, FL / NSTEP + 0.02); }
  }
  // serpent heads at the bottom of each flight
  for (const s of [-1, 1]) {
    addGeo(G.box, '#a8854f', s * 2.85, y0 + 0.6, zs(i) + 0.5, 0.9, 1.2, 1.0);
    addGeo(G.box, '#ff7a1a', s * 2.85 + s * 0.2, y0 + 0.9, zs(i) + 1.02, 0.2, 0.15, 0.05);
    addGeo(G.box, '#8a7350', s * 2.85, y0 + 0.35, zs(i) + 1.0, 0.75, 0.2, 0.15);
  }
}
// arena on top
wall(-ARENA.hw - 0.8, -ARENA.hw, ARENA.z1, ARENA.z0, 2.2, TOP); wall(ARENA.hw, ARENA.hw + 0.8, ARENA.z1, ARENA.z0, 2.2, TOP);
wall(-ARENA.hw - 0.8, ARENA.hw + 0.8, ARENA.z1 - 0.8, ARENA.z1, 2.2, TOP);
wall(-ARENA.hw - 0.8, -2.6, ARENA.z0, ARENA.z0 + 0.6, 2.2, TOP); wall(2.6, ARENA.hw + 0.8, ARENA.z0, ARENA.z0 + 0.6, 2.2, TOP);
for (const [x, z] of [[-10.5, ARENA.z0 - 2], [10.5, ARENA.z0 - 2], [-10.5, ARENA.z1 + 2], [10.5, ARENA.z1 + 2]]) { column(x, z, 3.4, TOP, false); brazier(x, z, TOP + 3.7, false); }
// altar + big sun disc
const ALTAR = { x: 0, z: ARENA.z1 + 2.8 };
addStoneBlock(ALTAR.x, TOP, ALTAR.z, 3.4, 1.0, 2.4, false, '#a8854f');
{
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 0.3, 32), new THREE.MeshStandardMaterial({ color: '#ffcf4a', metalness: 0.8, roughness: 0.3, emissive: '#a05a00', emissiveIntensity: 0.35 }));
  disc.rotation.x = Math.PI / 2; disc.position.set(0, TOP + 4.6, ARENA.z1 + 0.6); disc.castShadow = true; scene.add(disc);
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; const r = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.0, 4), disc.material); r.position.set(Math.sin(a) * 3.1, TOP + 4.6 + Math.cos(a) * 3.1, ARENA.z1 + 0.6); r.rotation.z = -a; scene.add(r); }
  addGeo(G.box, '#a8854f', 0, TOP + 2.1, ARENA.z1 + 0.6, 1.0, 4.2, 0.6);
}
// gate slab that seals the arena during the fight
const SLAB = (() => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(5.2, 4, 0.8), new THREE.MeshStandardMaterial({ color: '#9c8462', roughness: 0.9 }));
  m.position.set(0, TOP - 2.2, ARENA.z0 - 0.3); m.castShadow = true; m.visible = false; scene.add(m);
  const col = addBoxCol(0, TOP, ARENA.z0 - 0.3, 5.2, 4, 0.8); col.active = false;
  return { m, col, state: 'down', t: 0 };
})();

/* =====================================================================
   TRAPS: dart emitters + fire bars
   ===================================================================== */
const DARTS = [], EMIT = [];
const dartGeo = (() => {
  const parts = [];
  const shaft = new THREE.CylinderGeometry(0.035, 0.035, 0.7, 6); shaft.rotateX(Math.PI / 2); parts.push(shaft);
  const tip = new THREE.ConeGeometry(0.07, 0.18, 6); tip.rotateX(Math.PI / 2); tip.translate(0, 0, 0.44); parts.push(tip);
  const f = new THREE.BoxGeometry(0.18, 0.02, 0.16); f.translate(0, 0, -0.3); parts.push(f);
  return mergeGeometries(parts);
})();
const dartMat = new THREE.MeshStandardMaterial({ color: '#6b4426', roughness: 0.6 });
function addEmitter(x, y, z, dx, dz, period, phase, range) {
  const face = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.25), new THREE.MeshStandardMaterial({ color: '#9c8462', roughness: 0.9 }));
  face.position.set(x, y, z); face.lookAt(x + dx, y, z + dz); scene.add(face);
  const eye = new THREE.Mesh(new THREE.CircleGeometry(0.13, 12), new THREE.MeshBasicMaterial({ color: '#2a1a10' }));
  eye.position.set(x + dx * 0.14, y, z + dz * 0.14); eye.lookAt(x + dx * 2, y, z + dz * 2); scene.add(eye);
  EMIT.push({ x, y, z, dx, dz, period, phase, range, eye, fired: false });
}
function fireDart(e) {
  let d = DARTS.find(q => !q.alive);
  if (!d) { d = { m: new THREE.Mesh(dartGeo, dartMat), alive: false }; d.m.castShadow = true; scene.add(d.m); DARTS.push(d); }
  d.m.position.set(e.x + e.dx * 0.3, e.y, e.z + e.dz * 0.3); d.m.lookAt(d.m.position.x + e.dx, e.y, d.m.position.z + e.dz);
  d.dx = e.dx; d.dz = e.dz; d.left = e.range; d.alive = true; d.m.visible = true;
  if (Math.abs(P.pos.x - e.x) + Math.abs(P.pos.z - e.z) < 22) Sfx.noise(0.12, 0.12, 2400, 'highpass');
}
// west corridor: emitters alternate walls, the volley sweeps along the corridor
for (let k = 0; k < 6; k++) { const x = -19 - k * 3.8, north = k % 2 === 0; addEmitter(x, 0.95, north ? 22.4 : 17.6, 0, north ? -1 : 1, 2.6, k * 0.32, 4.6); }
// stair flight 2: darts across the stairs (from pillars beside the flight)
for (let k = 0; k < 3; k++) {
  const [si, s] = DART_GAPS[k], z = zs(2) - (si + 0.5) * FL / NSTEP, stepY = TH * 2 + (si + 1) * TH / NSTEP;
  addGeo(G.box, '#a8854f', s * 3.9, stepY + 0.4, z, 0.9, 2.4, 0.9); addBoxCol(s * 3.9, TH * 2, z, 0.9, stepY + 1.6 - TH * 2, 0.9);
  addEmitter(s * 3.42, stepY + 0.95, z, -s, 0, 2.2, k * 0.55, 7.2);
}
const BARS = [];
function addFireBar(x, z, len, arms, w, phase = 0) {
  addStoneBlock(x, 0, z, 1.0, 0.8, 1.0, false, '#8a7350');
  const fl = [];
  for (let a = 0; a < arms; a++) for (let k = 0; k <= Math.floor(len / 0.6); k++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: k % 2 ? '#ffb347' : '#ff7a1a', transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending }));
    sp.scale.setScalar(0.85); scene.add(sp); fl.push({ sp, a, r: 0.55 + k * 0.6 });
  }
  BARS.push({ x, z, y: 0.45, len: 0.55 + Math.floor(len / 0.6) * 0.6, arms, w, phase, fl, ang: phase });
  reserve(x, z, len + 1);
}
addFireBar(22.5, 20, 5.3, 2, 1.0, 0);
addFireBar(32.5, 20, 5.3, 1, -1.35, 1.5);
addFireBar(0, -6.5, 5.3, 2, 0.9, 0.4);
addFireBar(0, -16.5, 6.3, 1, -1.2, 2.0);
brazier(-6.6, -2.6); brazier(6.6, -2.6);
brazier(-6.6, -21.5); brazier(6.6, -21.5);
brazier(-4.5, Z0 + 2.2); brazier(4.5, Z0 + 2.2);

/* =====================================================================
   JUNGLE SCENERY
   ===================================================================== */
const LEAFJ = ['#2f7d2a', '#3c8f30', '#4aa23a', '#2a6a26'];
function addJungleTree(x, z, s = 1) {
  const y = baseHeight(x, z) - 0.2, h = rr(6, 9) * s;
  addGeo(G.cyl6, '#6b4a2e', x, y + h / 2, z, 0.35 * s, h, 0.35 * s);
  for (let i = 0; i < 3; i++) { const a = rand() * 6; addGeo(G.cyl6, '#5e4026', x + Math.sin(a) * 0.5 * s, y + 0.3, z + Math.cos(a) * 0.5 * s, 0.18 * s, 0.9 * s, 0.18 * s, Math.cos(a) * 0.6, 0, -Math.sin(a) * 0.6); }
  for (let i = 0; i < 4; i++) addGeo(G.sph, LEAFJ[Math.floor(rand() * 4)], x + rr(-1.6, 1.6) * s, y + h + rr(-0.5, 0.8) * s, z + rr(-1.6, 1.6) * s, rr(1.8, 2.6) * s, rr(0.9, 1.3) * s, rr(1.8, 2.6) * s, 0, rand() * 6, 0, 0.1);
  addCylCol(x, z, 0.45 * s, y, y + h);
}
function addPalm(x, z, s = 1) {
  const y = baseHeight(x, z) - 0.1, lean = rr(-0.25, 0.25), lz = rr(-0.25, 0.25);
  let cx = x, cy = y, cz = z;
  for (let i = 0; i < 6; i++) { addGeo(G.cyl6, i % 2 ? '#8a6a44' : '#7a5c3a', cx, cy + 0.5 * s, cz, 0.2 * s, 1.0 * s, 0.2 * s, lz * 0.5, 0, -lean * 0.5); cx += lean * 0.3 * s; cz += lz * 0.3 * s; cy += 0.95 * s; }
  for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28 + rand() * 0.3; addGeo(G.box, LEAFJ[i % 4], cx + Math.sin(a) * 1.1 * s, cy + 0.05, cz + Math.cos(a) * 1.1 * s, 0.5 * s, 0.06, 2.4 * s, 0.35, a, 0); }
  addGeo(G.sph, '#6b4a2e', cx, cy - 0.2, cz, 0.35 * s, 0.3 * s, 0.35 * s);
  addCylCol(x, z, 0.3 * s, y, y + 5 * s);
}
function addFern(x, z, s = 1) {
  const y = baseHeight(x, z);
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28 + rand(); addGeo(G.box, LEAFJ[i % 4], x + Math.sin(a) * 0.45 * s, y + 0.3 * s, z + Math.cos(a) * 0.45 * s, 0.22 * s, 0.04, 1.1 * s, -0.6, a, 0); }
}
function canPlace(x, z, margin = 2) {
  for (const r of reserved) if ((x - r.x) ** 2 + (z - r.z) ** 2 < r.r * r.r) return false;
  const d = regionD(x, z);
  if (z > 38 && d <= 0) return Math.abs(x - px(z)) > 3.2 && x * x < 81;
  if (z < -58 && Math.abs(x) > 26.5 && d <= 0) return true;
  return d > margin && baseHeight(x, z) < 22 && slopeAt(x, z) < 1.0;
}
{
  let n = 0;
  for (let i = 0; i < 2000 && n < 160; i++) { const x = rr(-62, 62), z = rr(-128, 88); if (!canPlace(x, z, 1.5)) continue; (rand() < 0.35 ? addPalm : addJungleTree)(x, z, rr(0.85, 1.3)); n++; }
  n = 0;
  for (let i = 0; i < 1500 && n < 220; i++) { const x = rr(-60, 60), z = rr(-126, 86); if (!canPlace(x, z, 0)) continue; if (rand() < 0.75) addFern(x, z, rr(0.7, 1.5)); else addBush(x, z, rr(0.6, 1.1)); n++; }
  n = 0;
  for (let i = 0; i < 600 && n < 60; i++) { const x = rr(-30, 30), z = rr(-126, 86); if (!canPlace(x, z, 0)) continue; addFlower(x, z); n++; }
  // a few overgrown plants in the plaza corners
  for (const [x, z] of [[-12.5, 38.5], [12.5, 38.5], [-12.5, 4], [12.5, 4], [-12.8, 26], [12.8, 18]]) addFern(x, z, 1.3);
}
flushBatch();

/* =====================================================================
   PICKUPS, ENEMIES, CHECKPOINTS
   ===================================================================== */
const SHARDS = [
  addFood('shard', SHARD_W.x, SHARD_W.z, 0.5),
  addFood('shard', SHARD_E.x, SHARD_E.z, 0.5),
  addFood('shard', SHARD_P.x, SHARD_P.z, SHARD_P.y),
];
addFood('berry', px(56) - 4.5, 56);
addFood('berry', -11.5, 12);
addFood('berry', 5.5, -45);
addFood('berry', -8, zf(1) - 1.4);
{
  for (let z = 68; z > 43; z -= 3) acornAtGround(px(z) + Math.sin(z * 0.5) * 1.1, z);
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.28; acornAtGround(POOL.x + Math.sin(a) * (POOL.r + 2.2), POOL.z + Math.cos(a) * (POOL.r + 2.2)); }
  for (const [x, z, , top] of PILLARS) addAcorn(x, top + 0.8, z);
  for (let x = -18; x > -39; x -= 2.6) addAcorn(x, 0.75, 20);
  for (let x = 17; x < 37; x += 2.5) addAcorn(x, 0.75, x < 27 ? 24.5 : 15.5);
  for (let z = -3; z > -22; z -= 2.6) addAcorn(Math.sin(z) * 4, 0.75, z);
  for (const p of PIT_PL) addAcorn(p.x, p.top + 0.9, p.z);
  for (let z = -40; z > -59; z -= 2.6) addAcorn(Math.sin(z * 0.7) * 3, 0.75, z);
  for (let i = 0; i < 4; i++) for (let k = 1; k < NSTEP; k += 3) { const z = zs(i) - (k + 0.5) * FL / NSTEP; addAcorn(0, TH * i + (k + 1) * TH / NSTEP + 0.75, z); }
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) for (let k = 0; k < 2; k++) addAcorn(s * (6 + k * 2), TH * (i + 1) + 0.75, zf(i) - 1.5);
}
flushBatch();
// Enemies
[[px(60) + 4, 60], [px(50) - 4, 50], [-9, 33], [9, 12], [-4, -52]].forEach(([x, z]) => addEnemy(x, z, 'beetle'));
[[3, -47], [-3, -56]].forEach(([x, z]) => addEnemy(x, z, 'bat', 'cave'));
[[10.5, 4.5], [6.5, zf(0) - 1.6], [-6.5, zf(1) - 1.6], [6.5, zf(2) - 1.6]].forEach(([x, z]) => addEnemy(x, z, 'snowman', 'idol'));
// Checkpoints (some on top of stone, so the post is placed by hand)
function addCheckpointY(x, z, sx, sz, y) {
  addGeo(G.box, '#6d4225', x, y + 0.9, z, 0.16, 1.8, 0.16);
  addGeo(G.box, '#6d4225', x - 0.25, y + 1.75, z, 0.5, 0.1, 0.1);
  addCylCol(x, z, 0.2, y, y + 1.8);
  const lampMat = new THREE.MeshStandardMaterial({ color: '#8a8a8a', emissive: '#000000', roughness: 0.4 });
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.3, 8), lampMat); lamp.position.set(x - 0.45, y + 1.48, z); scene.add(lamp);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: '#ffcc55', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  glow.position.copy(lamp.position); glow.scale.setScalar(1.8); scene.add(glow);
  checkpoints.push({ spawn: new V3(sx, 0, sz), lampMat, glow, active: false });
}
for (const [x, z] of [[px(66), 66], [0, 37.5], [0, 6], [-5.5, -22.8], [-3.5, -41.5]]) addCheckpoint(x + 2.6, z, x, z);
addCheckpointY(-6.4, zf(1) - 1.2, -8.5, zf(1) - 1.2, TH * 2);
addCheckpointY(2.6 + 1.2, ARENA.z0 - 2.4, 1.2, ARENA.z0 - 2.4, TOP);
flushBatch();

/* =====================================================================
   THE TEMPLE GUARDIAN (boss)
   ===================================================================== */
const BOSS = (() => {
  const root = new THREE.Group(); scene.add(root);
  const stoneM = new THREE.MeshStandardMaterial({ color: '#9c8f78', roughness: 0.9 });
  const darkM = new THREE.MeshStandardMaterial({ color: '#7c705c', roughness: 0.9 });
  const mossM = new THREE.MeshStandardMaterial({ color: '#5f8f3a', roughness: 1 });
  const glowM = new THREE.MeshBasicMaterial({ color: '#5ff3ff' });
  const coreM = new THREE.MeshStandardMaterial({ color: '#7ff6ff', emissive: '#22c8e0', emissiveIntensity: 1.2, roughness: 0.2 });
  const bx = (w, h, d, mat, parent, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };
  const legs = [];
  for (const s of [-1, 1]) {
    const l = new THREE.Group(); l.position.set(s * 0.65, 1.4, 0); root.add(l);
    bx(0.8, 1.3, 0.9, stoneM, l, 0, -0.62, 0); bx(1.0, 0.32, 1.2, darkM, l, 0, -1.24, 0.1); legs.push(l);
  }
  const hips = new THREE.Group(); hips.position.y = 1.4; root.add(hips);
  bx(1.7, 0.5, 1.1, darkM, hips, 0, 0.1, 0);
  const body = new THREE.Group(); hips.add(body);
  bx(2.4, 1.8, 1.5, stoneM, body, 0, 1.15, 0);
  bx(1.6, 1.0, 0.1, darkM, body, 0, 1.2, 0.78);
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), coreM); core.position.set(0, 1.25, 0.86); body.add(core);
  for (const s of [-1, 1]) bx(0.08, 0.9, 0.04, glowM, body, s * 0.6, 1.1, 0.79);
  const back = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), coreM); back.position.set(0, 1.3, -0.82); back.scale.set(1, 1.3, 0.6); body.add(back);
  for (const s of [-1, 1]) bx(0.95, 0.26, 0.95, mossM, body, s * 1.3, 2.12, 0);
  const head = new THREE.Group(); head.position.set(0, 2.45, 0.1); body.add(head);
  bx(1.15, 0.9, 1.05, stoneM, head, 0, 0, 0);
  bx(1.2, 0.2, 0.32, darkM, head, 0, 0.22, 0.45);
  const eyes = [-1, 1].map(s => bx(0.24, 0.11, 0.05, glowM, head, s * 0.26, 0.06, 0.53));
  bx(0.85, 0.2, 0.2, darkM, head, 0, -0.32, 0.47);
  bx(1.0, 0.15, 0.9, mossM, head, 0, 0.5, 0);
  const arms = [];
  for (const s of [-1, 1]) {
    const a = new THREE.Group(); a.position.set(s * 1.55, 1.85, 0); body.add(a);
    bx(0.75, 1.3, 0.75, stoneM, a, 0, -0.55, 0); bx(1.05, 0.95, 1.05, darkM, a, 0, -1.55, 0.05); arms.push(a);
  }
  const stars = [];
  for (let i = 0; i < 3; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: '#ffe46b', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); sp.scale.setScalar(0.5); sp.visible = false; scene.add(sp); stars.push(sp); }
  root.scale.setScalar(1.12);
  const pos = new V3(ARENA.x, TOP, ARENA.z - 3);
  root.position.copy(pos); root.rotation.y = 0;
  const col = addCylCol(pos.x, pos.z, 1.35, TOP, TOP + 4.6);
  return { root, hips, body, head, arms, legs, core, back, eyes, stars, mats: [stoneM, darkM], col, pos, facing: 0, state: 'sleep', t: 0, hp: 3, cd: 2, throwCd: 3, toThrow: 0, throwT: 0, animT: 0, flash: 0, hintT: 0, waves2: 0 };
})();
// sleeping pose
BOSS.body.rotation.x = 0.55; BOSS.head.rotation.x = 0.4; BOSS.arms.forEach(a => a.rotation.x = 0.3);
BOSS.eyes.forEach(e => e.visible = false);
// shockwave rings
const WAVES = [];
const waveMat = new THREE.MeshBasicMaterial({ color: '#ffe0a0', transparent: true, opacity: 0.85, depthWrite: false });
function spawnWave(x, z) {
  let w = WAVES.find(q => !q.alive);
  if (!w) { w = { m: new THREE.Mesh(new THREE.TorusGeometry(1, 0.16, 6, 48), waveMat.clone()), alive: false }; w.m.rotation.x = Math.PI / 2; scene.add(w.m); WAVES.push(w); }
  w.x = x; w.z = z; w.r = 1.2; w.alive = true; w.hit = false; w.m.visible = true;
}
// boulders
const ROCKS = [];
const rockGeo = new THREE.IcosahedronGeometry(0.6, 0), rockMat = new THREE.MeshStandardMaterial({ color: '#8c7d66', roughness: 0.9, flatShading: true });
function throwRock(from, tx, tz) {
  let r = ROCKS.find(q => !q.alive);
  if (!r) { r = { m: new THREE.Mesh(rockGeo, rockMat), vel: new V3(), alive: false }; r.m.castShadow = true; scene.add(r.m); ROCKS.push(r); }
  const d = Math.hypot(tx - from.x, tz - from.z), T = 0.65 + d / 16;
  r.m.position.copy(from); r.vel.set((tx - from.x) / T, (TOP + 0.6 - from.y) / T + 0.5 * 20 * T, (tz - from.z) / T);
  r.alive = true; r.m.visible = true; r.life = 4;
}
// boss HUD bar
const bossStyle = document.createElement('style');
bossStyle.textContent = `#bossbar{position:fixed;left:50%;bottom:64px;transform:translateX(-50%);width:min(440px,80vw);text-align:center;z-index:5;pointer-events:none;opacity:0;transition:opacity .4s}
#bossbar b{display:block;color:#ffe2a8;font-size:15px;letter-spacing:3px;text-shadow:0 2px 3px rgba(0,0,0,.6);margin-bottom:5px}
#bossbar .bb{height:16px;border-radius:10px;background:rgba(0,0,0,.45);border:2px solid rgba(255,220,150,.7);overflow:hidden}
#bossbar .bb i{display:block;height:100%;width:100%;background:linear-gradient(90deg,#ff5a3a,#ffb347);transition:width .4s}`;
document.head.appendChild(bossStyle);
const bossEl = document.createElement('div'); bossEl.id = 'bossbar'; bossEl.innerHTML = '<b>⚔ PENJAGA KUIL ⚔</b><div class="bb"><i></i></div>'; document.body.appendChild(bossEl);
const bossFill = bossEl.querySelector('i');

/* =====================================================================
   TEMPLE LOGIC
   ===================================================================== */
let got = 0, golden = null, celebrateT = -1, bossHint = false;
const _v = new V3();
const doorOpen = () => DOOR.state === 'open' || DOOR.state === 'sinking';
function updateTraps(dt, t) {
  for (const e of EMIT) {
    const ph = ((t + e.phase) % e.period + e.period) % e.period;
    const warn = ph > e.period - 0.6;
    e.eye.material.color.set(warn ? (Math.floor(t * 12) % 2 ? '#ff3a1a' : '#ffb347') : '#2a1a10');
    if (ph < 0.1 && !e.fired) { e.fired = true; fireDart(e); }
    if (ph > 0.5) e.fired = false;
  }
  for (const d of DARTS) {
    if (!d.alive) continue;
    const step = 16 * dt; d.m.position.x += d.dx * step; d.m.position.z += d.dz * step; d.left -= step;
    const p = d.m.position;
    if (state === 'playing' && !P.respawning && Math.hypot(p.x - P.pos.x, p.z - P.pos.z) < 0.5 && p.y > P.pos.y - 0.1 && p.y < P.pos.y + 1.3) { const inv = P.invuln; hurtPlayer(p.x - d.dx, p.z - d.dz); if (inv <= 0) { P.vel.x *= 0.3; P.vel.z *= 0.3; P.vel.y = 4; } d.left = 0; }
    if (d.left <= 0) { d.alive = false; d.m.visible = false; burst(p.clone(), 5, { color: '#d9c49a', spread: 0.6, life: 0.3, size: 0.2 }); }
  }
  for (const b of BARS) {
    b.ang += b.w * dt;
    for (const f of b.fl) { const a = b.ang + f.a * Math.PI * 2 / b.arms; f.sp.position.set(b.x + Math.sin(a) * f.r, b.y + Math.sin(t * 9 + f.r) * 0.05, b.z + Math.cos(a) * f.r); f.sp.scale.setScalar(0.8 + Math.sin(t * 14 + f.r * 3) * 0.12); }
    if (state !== 'playing' || P.respawning) continue;
    const dx = P.pos.x - b.x, dz = P.pos.z - b.z, pd = Math.hypot(dx, dz);
    if (pd > b.len + 0.6 || P.pos.y > b.y + 0.15 || P.pos.y + 1.2 < b.y) continue;
    for (let k = 0; k < b.arms; k++) {
      const a = b.ang + k * Math.PI * 2 / b.arms, ux = Math.sin(a), uz = Math.cos(a);
      const along = clamp(dx * ux + dz * uz, 0, b.len), qx = dx - ux * along, qz = dz - uz * along;
      if (qx * qx + qz * qz < 0.42 * 0.42) { hurtPlayer(b.x + ux * along - qx * 2, b.z + uz * along - qz * 2); break; }
    }
  }
}
function updateDoor(dt, t) {
  const d = Math.hypot(P.pos.x - DOOR.g.position.x, P.pos.z - (DOOR.g.position.z + 1.5));
  DOOR.warnT -= dt;
  if (DOOR.state === 'locked' && d < 5.5 && state === 'playing') {
    if (got >= 3) { DOOR.state = 'filling'; DOOR.t = 0; }
    else if (DOOR.warnT <= 0) { toast('Pintu Kuil terkunci', `Butuh 3 Kepingan Matahari (${got}/3)`, 2200); DOOR.warnT = 5; }
  }
  if (DOOR.state === 'filling') {
    DOOR.t += dt;
    const want = Math.min(3, Math.floor(DOOR.t / 0.5) + 1);
    while (DOOR.filled < want) { const s = DOOR.slots[DOOR.filled++]; s.visible = true; Sfx.coin(DOOR.filled * 4); burst(s.getWorldPosition(new V3()).add(new V3(0, 0, 0.3)), 16, { color: '#ffd84a', spread: 1.8, life: 0.6, size: 0.3, additive: true }); }
    if (DOOR.t > 1.9) { DOOR.state = 'sinking'; DOOR.t = 0; Sfx.gate(); cam.shake = 0.5; toast('Pintu Kuil terbuka!', 'Masuki aula kuno', 2600); updateMission(); }
  }
  if (DOOR.state === 'sinking') {
    DOOR.t = Math.min(1, DOOR.t + dt * 0.35);
    DOOR.g.position.y = -smoothstep(0, 1, DOOR.t) * 7.1;
    DOOR.g.position.x = Math.sin(t * 40) * 0.03 * (1 - DOOR.t);
    if (DOOR.t > 0.45) DOOR.col.active = false;
    if (Math.random() < 0.6) emit(new V3(rr(-2.5, 2.5), 0.2, 3), { color: '#d9c49a', spread: 1, vel: [0, 1.2, 0.5], life: 0.9, size: 0.9, grow: 1, opacity: 0.6 });
    if (DOOR.t >= 1) DOOR.state = 'open';
  }
}
function bossStart() {
  BOSS.state = 'wake'; BOSS.t = 1.6;
  SLAB.state = 'rising'; SLAB.t = 0; SLAB.m.visible = true;
  Sfx.noise(1.4, 0.25, 220, 'lowpass', 0, 60); Sfx.gate(); cam.shake = 0.6;
  toast('Penjaga Kuil bangkit!', 'Hindari gelombang kejut — serang saat ia terkapar', 3200);
  Sfx.setLevelAudio(BOSS_AUDIO);
  bossEl.style.opacity = 1; bossFill.style.width = '100%';
  updateMission();
}
function bossHit() {
  BOSS.hp--; BOSS.state = BOSS.hp > 0 ? 'hurt' : 'dying'; BOSS.t = BOSS.hp > 0 ? 1.0 : 0; BOSS.flash = 0.5;
  bossFill.style.width = (BOSS.hp / 3 * 100) + '%';
  hitStop = 0.12; cam.shake = 0.5; Sfx.stomp(); Sfx.noise(0.5, 0.2, 400, 'lowpass', 0, 90);
  _v.copy(BOSS.pos); _v.y += 2;
  burst(_v, 22, { color: '#d9c49a', spread: 3.5, life: 0.7, size: 0.5, grow: 1 });
  burst(_v, 14, { color: '#7ff6ff', spread: 3, life: 0.6, size: 0.3, additive: true });
  const dx = P.pos.x - BOSS.pos.x, dz = P.pos.z - BOSS.pos.z, l = Math.hypot(dx, dz) || 1;
  P.vel.set(dx / l * 6, 12, dz / l * 6); P.onGround = false; P.jumps = 1; P.invuln = Math.max(P.invuln, 1.2);
  if (BOSS.hp > 0) toast(`Kena! Penjaga Kuil (${BOSS.hp}/3)`, BOSS.hp === 2 ? 'Ia makin marah — gelombangnya jadi dua!' : 'Sekali lagi!', 2200);
  if (BOSS.hp === 1) { addFood('berry', -9, ARENA.z0 - 4); addFood('berry', 9, ARENA.z0 - 4); }
}
function bossDie() {
  BOSS.state = 'dead'; BOSS.col.active = false;
  const stoneDebris = [];
  BOSS.root.updateMatrixWorld(true);
  BOSS.root.traverse(o => { if (o.isMesh) stoneDebris.push(o); });
  for (const m of stoneDebris) {
    const wp = m.getWorldPosition(new V3()), wq = m.getWorldQuaternion(new THREE.Quaternion()), ws = m.getWorldScale(new V3());
    scene.add(m); m.position.copy(wp); m.quaternion.copy(wq); m.scale.copy(ws);
    m.userData.vel = new V3(rr(-5, 5), rr(4, 10), rr(-5, 5)); m.userData.spin = new V3(rr(-6, 6), rr(-6, 6), rr(-6, 6));
  }
  BOSS.debris = stoneDebris; BOSS.deadT = 0;
  BOSS.root.visible = false; BOSS.stars.forEach(s => s.visible = false);
  cam.shake = 0.9; Sfx.win();
  _v.copy(BOSS.pos); _v.y += 2;
  burst(_v, 40, { color: '#d9c49a', spread: 6, life: 1.2, size: 0.8, grow: 1.5 });
  burst(_v, 30, { color: '#7ff6ff', spread: 5, life: 1, size: 0.4, additive: true });
  toast('Penjaga Kuil kalah!', 'Biji Ek Emas muncul di altar!', 3500);
  bossEl.style.opacity = 0;
  Sfx.setLevelAudio(CALM_AUDIO);
  SLAB.state = 'lowering'; SLAB.t = 0;
  golden = addFood('golden', ALTAR.x, ALTAR.z + 0.75, TOP + 1.0);
  golden.g.scale.setScalar(0.01);
  updateMission();
}
function updateBoss(dt, t) {
  const B = BOSS;
  // slab
  if (SLAB.state === 'rising') { SLAB.t = Math.min(1, SLAB.t + dt * 1.6); SLAB.m.position.y = TOP - 2.2 + smoothstep(0, 1, SLAB.t) * 4.2; SLAB.col.active = SLAB.t > 0.3; if (SLAB.t >= 1) SLAB.state = 'up'; }
  if (SLAB.state === 'lowering') { SLAB.t = Math.min(1, SLAB.t + dt * 0.8); SLAB.m.position.y = TOP + 2 - smoothstep(0, 1, SLAB.t) * 4.2; if (SLAB.t > 0.5) SLAB.col.active = false; if (SLAB.t >= 1) { SLAB.state = 'down'; SLAB.m.visible = false; } }
  // projectiles
  for (const w of WAVES) {
    if (!w.alive) continue;
    w.r += 9 * dt; w.m.position.set(w.x, TOP + 0.12, w.z); w.m.scale.set(w.r, w.r, 1); w.m.material.opacity = 0.85 * (1 - smoothstep(10, 16, w.r));
    if (Math.random() < dt * 30) { const a = rand() * 6.28; emit(new V3(w.x + Math.sin(a) * w.r, TOP + 0.2, w.z + Math.cos(a) * w.r), { color: '#d9c49a', vel: [0, 1.5, 0], spread: 0.4, life: 0.5, size: 0.5, opacity: 0.7 }); }
    if (!w.hit && state === 'playing' && !P.respawning && P.pos.y < TOP + 0.5) {
      const pd = Math.hypot(P.pos.x - w.x, P.pos.z - w.z);
      if (Math.abs(pd - w.r) < 0.6) { w.hit = true; hurtPlayer(w.x, w.z); }
    }
    if (w.r > 16) { w.alive = false; w.m.visible = false; }
  }
  for (const r of ROCKS) {
    if (!r.alive) continue;
    r.vel.y -= 20 * dt; r.m.position.addScaledVector(r.vel, dt); r.m.rotation.x += dt * 6; r.m.rotation.z += dt * 4; r.life -= dt;
    const p = r.m.position;
    if (state === 'playing' && !P.respawning && p.distanceTo(_v.copy(P.pos).setY(P.pos.y + 0.6)) < 1.0) { hurtPlayer(p.x - r.vel.x * 0.1, p.z - r.vel.z * 0.1); r.life = 0; }
    if (p.y < groundAt(p.x, p.z, p.y + 0.5).h + 0.5 || r.life <= 0) {
      r.alive = false; r.m.visible = false; cam.shake = Math.max(cam.shake, 0.15);
      burst(p.clone(), 12, { color: '#8c7d66', vel: [0, 3, 0], spread: 2, grav: 14, life: 0.7, size: 0.35 });
      Sfx.noise(0.3, 0.12, 500, 'lowpass', 0, 120);
    }
  }
  if (B.state === 'sleep') {
    if (P.pos.z < ARENA.z0 - 2.5 && P.pos.y > TOP - 2 && state === 'playing') bossStart();
    return;
  }
  if (B.state === 'dead') {
    B.deadT += dt;
    for (const m of B.debris) {
      if (!m.visible) continue;
      m.userData.vel.y -= 22 * dt; m.position.addScaledVector(m.userData.vel, dt);
      m.rotation.x += m.userData.spin.x * dt; m.rotation.y += m.userData.spin.y * dt; m.rotation.z += m.userData.spin.z * dt;
      if (m.position.y < TOP + 0.3) { m.position.y = TOP + 0.3; m.userData.vel.multiplyScalar(0.4); m.userData.vel.y *= -0.5; m.userData.spin.multiplyScalar(0.5); }
      if (B.deadT > 3) { m.scale.multiplyScalar(1 - dt * 2); if (m.scale.x < 0.05) m.visible = false; }
    }
    if (golden && !golden.taken) {
      const k = smoothstep(0.8, 2.2, B.deadT); golden.g.scale.setScalar(Math.max(0.01, k));
      if (Math.random() < dt * 20) emit(golden.pos.clone().add(new V3(rr(-1, 1), 1.3 + rr(-1, 1), rr(-1, 1))), { color: '#ffe46b', spread: 0.3, vel: [0, 1, 0], life: 0.8, size: 0.25, additive: true });
    }
    return;
  }
  B.animT += dt; B.t -= dt; B.cd -= dt; B.throwCd -= dt; B.hintT -= dt;
  const phase = 3 - B.hp;
  const dx = P.pos.x - B.pos.x, dz = P.pos.z - B.pos.z, dist = Math.hypot(dx, dz);
  const targetFacing = Math.atan2(dx, dz);
  const lerpPose = (k) => Math.min(1, dt * k);
  let bodyX = 0, headX = 0, armX = [0, 0], armZ = [0, 0], low = false;
  if (B.state === 'wake') {
    bodyX = 0.55 * smoothstep(0, 1.6, B.t); headX = 0.4 * smoothstep(0, 1.6, B.t);
    if (B.t < 1.0) B.eyes.forEach(e => e.visible = true);
    if (B.t <= 0) { B.state = 'walk'; B.cd = 1.5; B.throwCd = 2; }
  } else if (B.state === 'walk') {
    B.facing += wrapAngle(targetFacing - B.facing) * Math.min(1, dt * 3);
    const sp = [1.9, 2.5, 3.1][phase];
    if (dist > 3) {
      const nx = B.pos.x + Math.sin(B.facing) * sp * dt, nz = B.pos.z + Math.cos(B.facing) * sp * dt;
      B.pos.x = clamp(nx, -ARENA.hw + 1.8, ARENA.hw - 1.8); B.pos.z = clamp(nz, ARENA.z1 + 4.6, ARENA.z0 - 1.8);
    }
    const sw = Math.sin(B.animT * sp * 2.2);
    B.legs[0].rotation.x = sw * 0.45; B.legs[1].rotation.x = -sw * 0.45; armX = [-sw * 0.35, sw * 0.35];
    if (Math.random() < dt * 3) cam.shake = Math.max(cam.shake, 0.05);
    if (dist < 5.8 && B.cd <= 0) { B.state = 'slamWind'; B.t = 0.95 - phase * 0.15; Sfx.noise(0.8, 0.12, 180, 'lowpass', 0, 600); }
    else if (dist > 8 && B.throwCd <= 0) { B.state = 'throwWind'; B.t = 0.7; B.toThrow = phase + 1; }
  } else if (B.state === 'slamWind') {
    B.facing += wrapAngle(targetFacing - B.facing) * Math.min(1, dt * 2);
    armX = [-2.9, -2.9]; bodyX = -0.25;
    B.eyes.forEach(e => e.scale.setScalar(1.6));
    if (Math.random() < 0.5) emit(new V3(B.pos.x + rr(-1.5, 1.5), TOP + 0.1, B.pos.z + rr(-1.5, 1.5)), { color: '#d9c49a', vel: [0, 1, 0], spread: 0.5, life: 0.5, size: 0.4, opacity: 0.6 });
    if (B.t <= 0) {
      const fx = B.pos.x + Math.sin(B.facing) * 1.8, fz = B.pos.z + Math.cos(B.facing) * 1.8;
      spawnWave(fx, fz); if (phase >= 1) B.waves2 = 0.5;
      cam.shake = 0.7; Sfx.stomp(); Sfx.noise(0.7, 0.25, 300, 'lowpass', 0, 60);
      burst(new V3(fx, TOP + 0.3, fz), 26, { color: '#d9c49a', vel: [0, 3, 0], spread: 3.5, grav: 10, life: 0.8, size: 0.6 });
      B.state = 'stun'; B.t = 2.7 - phase * 0.35; B.eyes.forEach(e => e.scale.setScalar(1));
      if (!bossHint) { bossHint = true; toast('Penjaga Kuil terkapar!', 'Lompat ke punggungnya atau serang dengan ekor!', 2600); }
    }
  } else if (B.state === 'stun') {
    bodyX = 1.3; headX = 0.3; armX = [0.4, 0.4]; armZ = [0.9, -0.9]; low = true;
    B.legs[0].rotation.x = B.legs[1].rotation.x = 0;
    B.stars.forEach((s, i) => { const a = t * 4 + i * 2.09; s.visible = true; s.position.set(B.pos.x + Math.sin(B.facing) * 2.4 + Math.sin(a) * 0.6, TOP + 1.7 + Math.sin(t * 6 + i) * 0.1, B.pos.z + Math.cos(B.facing) * 2.4 + Math.cos(a) * 0.6); });
    B.back.scale.setScalar(1 + Math.sin(t * 10) * 0.15);
    if (state === 'playing' && !P.respawning) {
      const onBack = P.onGround && P.groundCol === B.col;
      const stomp = P.vel.y < -1 && dist < 1.9 && P.pos.y > TOP + 0.9 && P.pos.y < TOP + 2.6;
      const tail = P.attackT > 0 && dist < 3.2 && Math.abs(P.pos.y - TOP) < 2;
      if (onBack || stomp || tail) { B.stars.forEach(s => s.visible = false); bossHit(); }
    }
    if (B.state === 'stun' && B.t <= 0) { B.state = 'rise'; B.t = 0.7; B.stars.forEach(s => s.visible = false); }
  } else if (B.state === 'hurt') {
    bodyX = 0.9 * smoothstep(0, 1, B.t); armZ = [0.6, -0.6]; low = B.t > 0.5;
    if (B.t <= 0) { B.state = 'walk'; B.cd = 1.6; B.throwCd = 1.0; }
  } else if (B.state === 'rise') {
    bodyX = 1.3 * smoothstep(0, 0.7, B.t); low = B.t > 0.35;
    if (B.t <= 0) { B.state = 'walk'; B.cd = 2.2 - phase * 0.4; }
  } else if (B.state === 'throwWind') {
    B.facing += wrapAngle(targetFacing - B.facing) * Math.min(1, dt * 4);
    armX = [0, -2.6];
    if (B.t <= 0) {
      const from = B.arms[1].localToWorld(new V3(0, -1.6, 0));
      const lead = Math.min(0.5, dist / 20);
      throwRock(from, P.pos.x + P.vel.x * lead, P.pos.z + P.vel.z * lead); Sfx.swish();
      B.toThrow--;
      if (B.toThrow > 0) B.t = 0.4; else { B.state = 'walk'; B.throwCd = 3.4 - phase * 0.5; B.cd = Math.max(B.cd, 0.6); }
    }
  } else if (B.state === 'dying') { bossDie(); return; }
  if (B.waves2 > 0) { B.waves2 -= dt; if (B.waves2 <= 0) { spawnWave(B.pos.x, B.pos.z); Sfx.noise(0.5, 0.18, 300, 'lowpass', 0, 60); } }
  // pose blending
  B.body.rotation.x += (bodyX - B.body.rotation.x) * lerpPose(8);
  B.head.rotation.x += (headX - B.head.rotation.x) * lerpPose(8);
  for (let i = 0; i < 2; i++) { B.arms[i].rotation.x += (armX[i] - B.arms[i].rotation.x) * lerpPose(10); B.arms[i].rotation.z += (armZ[i] - B.arms[i].rotation.z) * lerpPose(8); }
  B.hips.position.y += ((low ? 0.75 : 1.4) - B.hips.position.y) * lerpPose(8);
  for (const l of B.legs) l.position.y = B.hips.position.y;
  if (low) for (const l of B.legs) l.rotation.x += (-1.2 - l.rotation.x) * lerpPose(8);
  B.flash -= dt;
  for (const m of B.mats) m.emissive.setRGB(B.flash > 0 ? 0.8 : 0, B.flash > 0 ? 0.15 : 0, 0);
  B.core.rotation.y += dt * 2;
  B.root.position.copy(B.pos); B.root.rotation.y = B.facing;
  B.col.x = B.pos.x; B.col.z = B.pos.z; B.col.maxY = TOP + (low ? 1.5 : 4.6);
  // touching the guardian hurts unless it is knocked down
  if (state === 'playing' && !P.respawning && !low && B.state !== 'wake') {
    if (dist < 1.95 && P.pos.y < TOP + 4.2) hurtPlayer(B.pos.x, B.pos.z);
    else if (P.onGround && P.groundCol === B.col) hurtPlayer(B.pos.x, B.pos.z);
    if (P.attackT > 0 && dist < 3 && B.hintT <= 0) { B.hintT = 4; Sfx.noise(0.1, 0.15, 3000, 'highpass'); toast('Tidak mempan!', 'Tunggu sampai Penjaga terkapar setelah menghantam tanah', 2200); }
  }
}
function updateFx(dt, t) {
  for (const f of FLAMES) {
    if ((P.pos.x - f.x) ** 2 + (P.pos.z - f.z) ** 2 > 3600) continue;
    for (let i = 0; i < 3; i++) { const k = 1 + Math.sin(t * (11 + i * 3) + f.x) * 0.12; f.fl[i].scale.set(1.1 * f.s * (1 - i * 0.25) * k, 1.6 * f.s * (1 - i * 0.2) * (2 - k), 1); }
    if (Math.random() < dt * 4) emit(new V3(f.x + rr(-0.2, 0.2), f.y + 0.5, f.z + rr(-0.2, 0.2)), { color: '#ffb347', vel: [0, 2, 0], spread: 0.3, life: 0.8, size: 0.12, additive: true });
  }
  poolTex.offset.x = t * 0.02; poolTex.offset.y = t * 0.015;
  for (const f of SHARDS) if (!f.taken && Math.random() < dt * 6 && f.pos.distanceToSquared(P.pos) < 900) emit(f.pos.clone().add(new V3(rr(-0.5, 0.5), 0.8 + rr(-0.4, 0.4), rr(-0.5, 0.5))), { color: '#ffe46b', spread: 0.2, vel: [0, 0.6, 0], life: 0.8, size: 0.18, additive: true });
  if (celebrateT >= 0) {
    celebrateT += dt;
    if (Math.random() < dt * 9) { const c = new V3(rr(-10, 10), TOP + rr(6, 12), ARENA.z + rr(-8, 4)); burst(c, 24, { color: ['#ff5a7a', '#ffd84a', '#5ff3ff', '#9dff6b'][Math.floor(rand() * 4)], spread: 6, life: 1.1, size: 0.35, additive: true, grav: 2 }); Sfx.coin(Math.floor(rand() * 8)); }
    if (celebrateT > 1.8) { celebrateT = -1; winGame(); }
  }
}
Object.assign(LV, {
  start: START.clone(),
  exitPos: new V3(ALTAR.x, TOP + 2, ALTAR.z),
  mission() {
    if (got < 3) return { text: `Kumpulkan 3 Kepingan Matahari (${got}/3)`, frac: got / 3 };
    if (!doorOpen()) return { text: 'Pasang kepingan di Pintu Kuil', frac: 1 };
    if (BOSS.state === 'sleep') return { text: 'Daki Piramida Matahari', frac: 1 };
    if (BOSS.state !== 'dead') return { text: 'Kalahkan Penjaga Kuil!', frac: (3 - BOSS.hp) / 3 };
    return { text: 'Ambil Biji Ek Emas!', frac: 1 };
  },
  objective() {
    if (got < 3) {
      let best = null, bd = 1e9;
      for (const f of SHARDS) { if (f.taken) continue; const d = Math.hypot(P.pos.x - f.pos.x, P.pos.z - f.pos.z); if (d < bd) { bd = d; best = f; } }
      if (best) return { x: best.pos.x, z: best.pos.z, name: 'Kepingan Matahari' };
    }
    if (!doorOpen()) return { x: 0, z: 4, name: 'Pintu Kuil' };
    if (BOSS.state === 'sleep') return { x: 0, z: ARENA.z0 - 3, name: 'Puncak Piramida' };
    if (BOSS.state !== 'dead') return null;
    return { x: ALTAR.x, z: ALTAR.z, name: 'Biji Ek Emas' };
  },
  onFood(f) {
    if (f.type === 'shard') {
      got++; Sfx.power(); cam.shake = Math.max(cam.shake, 0.12);
      toast(`Kepingan Matahari! (${got}/3)`, got < 3 ? 'Cari kepingan berikutnya — ikuti kompas' : 'Semua kepingan terkumpul! Bawa ke Pintu Kuil', 3000);
    } else if (f.type === 'golden') {
      cam.shake = 0.4; toast('BIJI EK EMAS! 🌰✨', 'Tupi berhasil!', 3000);
      celebrateT = 0;
    }
  },
  knockScale: (p) => (Math.abs(p.x) < 3.2 && p.z < Z0 + 0.5 && p.z > zf(3) - 0.5) ? 0.3 : 1,   // don't knock Tupi off the stairs
  dbg: { BARS, EMIT, BOSS, DOOR, SLAB, SHARDS, PIT_PL },
  playerUpdate() {},
  update(dt, t) {
    updateTraps(dt, t);
    updateDoor(dt, t);
    updateBoss(dt, t);
    updateFx(dt, t);
  },
});
})();
