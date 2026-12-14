/* TUPI — World 3: River Valley */
(() => {
'use strict';
/* =====================================================================
   VALLEY SHAPE: a river that climbs in steps (falls) toward a big waterfall
   ===================================================================== */
const W1 = 0, W2 = 2.6, W3 = 6.0, W5 = 19.3;          // water surface of each river step
const FALL1 = 19, FALL2 = -43, FALL3 = -101;           // z of the falls between steps
const TRIB_Z = -27, DAM_Z = -84;
function surf(z) { return z > FALL1 ? W1 : z > FALL2 ? W2 : z > FALL3 ? W3 : W5; }
function rx(z) { return 4 + Math.sin(z * 0.035) * 6; }
const bump = (z, c, half, amp, soft = 5) => amp * (1 - smoothstep(half, half + soft, Math.abs(z - c)));
function rw(z) {
  if (z < FALL3) return 3.5;
  return 6.5 + bump(z, 6, 5, 2.5) - bump(z, -16, 12, 1.2) + bump(z, -64, 11, 6.5) + bump(z, -94, 4, 2.0, 4);
}
const lx = (z) => rx(z) - rw(z) - 4;                   // path on the left bank (start)
const rpx = (z) => rx(z) + rw(z) + 4;                  // path on the right bank
const pathX = (z) => z > 3 ? lx(z) : rpx(z);
function bankLevel(z) { return 0.7 + smoothstep(28, 19.5, z) * 2.6 + smoothstep(-34, -42.5, z) * 3.4 + smoothstep(-100, -102.5, z) * 13.3; }
const ISLE1 = { x: rx(46) + 1, z: 46, top: 1.0, r: 1.8 };
const ISLE3 = { x: rx(-64) + 3, z: -64, top: 6.9, r: 2.1 };
function riverHeight(x, z) {
  const W = surf(z), w = rw(z), dx = x - rx(z), dr = Math.abs(dx), dl = -dx;
  const dp = Math.abs(x - pathX(z));
  let bank = bankLevel(z) + fbm(x * 0.05 + 2.3, z * 0.05 - 1.1) * 1.1 * smoothstep(2, 7, dp) * smoothstep(w + 2, w + 6, dr);
  // left cliffs force the crossing to the right bank
  bank += smoothstep(1, -7, z) * smoothstep(w + 1.2, w + 3.5, dl) * (9 + fbm(x * 0.15, z * 0.15) * 2);
  // valley walls
  const side = Math.max(smoothstep(w + 16, w + 34, dr) * (dx > 0 ? 1 : 1.1), 0);
  bank += side * side * 32 + side * (fbm(x * 0.07, z * 0.07) + 0.5) * 8;
  const back = smoothstep(76, 104, z); bank += back * back * 30;
  const far = smoothstep(-112, -132, z); bank += far * far * 26;
  // river channel
  const bed = W - 2.0 + vnoise(x * 0.3, z * 0.3) * 0.25;
  const t = 1 - smoothstep(w - 2.2, w + 1.6, dr);
  let h = lerp(bank, Math.min(bank, bed), t);
  // tributary stream crossing the right bank
  const tb = (1 - smoothstep(1.6, 3.0, Math.abs(z - TRIB_Z))) * smoothstep(w - 2, w + 1, dx) * (1 - smoothstep(w + 15, w + 17, dx));
  if (tb > 0) h = Math.min(h, lerp(h, W2 - 1.8, tb));
  // islands
  for (const I of [ISLE1, ISLE3]) { const d = Math.hypot(x - I.x, z - I.z); if (d < I.r + 1.8) h = lerp(h, I.top, 1 - smoothstep(I.r, I.r + 1.8, d)); }
  return h;
}
function flow(x, z) {
  const dx = x - rx(z), w = rw(z);
  if (Math.abs(z - TRIB_Z) < 2.8 && dx > w - 1.5) return [-4.2, 0];
  if (Math.abs(dx) > w + 1) return [0, 0];
  let s = 0.9;
  if (z < FALL1 && z > FALL2) s = 1.2 + bump(z, -16, 13, 3.8, 3);
  else if (z < FALL2 && z > FALL3) s = 0.5 + bump(z, -96, 5, 1.6, 3);
  else if (z < FALL3) s = 1.2;
  return [(rx(z + 0.5) - rx(z - 0.5)) * s, s];
}
setLevel({
  id: 'river', title: 'Lembah Sungai', worldName: 'River Valley', height: riverHeight, water: (x, z) => surf(z), flow, killY: -8,
  bounds: { minX: -45, maxX: 60, minZ: -118, maxZ: 72 },
  env: { sky: true, shadows: true, fog: ['#c4e6f7', 60, 260] },
  dust: '#e8d3b0', exitColor: '#9ff0ff', startYaw: 0,
  enemyName: 'Musuh Sungai', allEnemiesMsg: ['Semua musuh sungai kalah!', 'Sungai kembali damai ⭐'],
  intro: ['River Valley', 'Kumpulkan 3 Mutiara Sungai — Tupi kini bisa berenang!'],
  desc: 'Tupi tiba di <b>Lembah Sungai</b>! Berenang melawan arus, lompati daun teratai yang tenggelam, tumpangi rakit kayu, dan naik semburan air. Kumpulkan 3 Mutiara Sungai untuk membuka Gerbang Bendungan, lalu daki air terjun menuju Mata Air.',
  next: 'snow', winTitle: 'River Valley Selesai!', winText: 'Tupi sampai di Mata Air di puncak air terjun! Petualangan berikutnya — <b>Snow Mountain</b> — segera hadir.',
  audio: { bpm: 100, prog: [[53, 57, 60], [48, 52, 55], [50, 53, 57], [46, 50, 53]], mel: [72, 0, 74, 76, 77, 0, 76, 74, 72, 0, 69, 0, 72, 74, 72, 0, 70, 0, 72, 74, 76, 0, 74, 72, 74, 0, 72, 0, 69, 0, 0, 0], lead: 'triangle', leadVol: 0.055, echo: 0.1, echoTime: 0.28 },
});

/* =====================================================================
   TERRAIN
   ===================================================================== */
{
  const X0 = -70, X1 = 80, Z0 = -138, Z1 = 100;
  const geo = new THREE.PlaneGeometry(X1 - X0, Z1 - Z0, 200, 330);
  geo.rotateX(-Math.PI / 2); geo.translate((X0 + X1) / 2, 0, (Z0 + Z1) / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, riverHeight(p.getX(i), p.getZ(i)));
  geo.computeVertexNormals();
  const n = geo.attributes.normal, cols = new Float32Array(p.count * 3);
  const cA = new THREE.Color('#5fb236'), cB = new THREE.Color('#93cf4a'), cDirt = new THREE.Color('#c89257'), cDirt2 = new THREE.Color('#b57d47');
  const cSand = new THREE.Color('#dcc68e'), cBed = new THREE.Color('#6f8a6a'), cBed2 = new THREE.Color('#4f6a5c');
  const cRock = new THREE.Color('#a49282'), cRock2 = new THREE.Color('#8a7b70'), cSnow = new THREE.Color('#f4f8ff');
  const c = new THREE.Color(), t = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ny = n.getY(i), W = surf(z);
    const nn = vnoise(x * 0.13, z * 0.13) * 0.5 + 0.5;
    c.copy(cA).lerp(cB, nn).multiplyScalar(0.9 + vnoise(x * 0.6, z * 0.6) * 0.08);
    const dp = Math.abs(x - pathX(z));
    let pm = 1 - smoothstep(1.5, 2.5 + vnoise(x * 0.5, z * 0.5) * 0.6, dp);
    if (z > 70 || (z < 9 && z > 2)) pm = 0;
    if (pm > 0) { t.copy(cDirt).lerp(cDirt2, vnoise(x * 1.3, z * 1.3) * 0.5 + 0.5); c.lerp(t, pm); }
    const sand = smoothstep(W + 1.1, W + 0.35, y);
    if (sand > 0) c.lerp(cSand, sand * 0.9);
    if (y < W - 0.15) { t.copy(cBed).lerp(cBed2, smoothstep(W - 0.2, W - 2, y)); c.lerp(t, smoothstep(W - 0.15, W - 0.6, y)); }
    const rm = smoothstep(0.8, 0.58, ny);
    if (rm > 0) { t.copy(cRock).lerp(cRock2, Math.sin(y * 2.2 + vnoise(x * .3, z * .3) * 2) * 0.5 + 0.5); c.lerp(t, rm); }
    const sm = smoothstep(27, 33, y + nn * 4) * (ny > 0.55 ? 1 : 0.45);
    if (sm > 0) c.lerp(cSnow, sm);
    cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  const terrain = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96 }));
  terrain.receiveShadow = true; scene.add(terrain);
}

/* =====================================================================
   WATER: one flat sheet per river step, texture scrolls with the current
   ===================================================================== */
const waterMat = new THREE.MeshStandardMaterial({ map: waterTex, color: '#8fdcf2', vertexColors: true, roughness: 0.12, metalness: 0.15, transparent: true, opacity: 0.86 });
waterMat.onBeforeCompile = (sh) => {
  sh.uniforms.uTime = timeU;
  sh.vertexShader = 'uniform float uTime;\nattribute vec2 aFlowV;\n' + sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv -= aFlowV * uTime * 0.2;');
};
function addWaterSheet(z0, z1, y, xa = -42, xb = 56) {
  const geo = new THREE.PlaneGeometry(xb - xa, z0 - z1, Math.ceil((xb - xa) / 1.2), Math.ceil((z0 - z1) / 1.2));
  geo.rotateX(-Math.PI / 2); geo.translate((xa + xb) / 2, y, (z0 + z1) / 2);
  const p = geo.attributes.position, uv = geo.attributes.uv, fl = new Float32Array(p.count * 2), col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    uv.setXY(i, x / 6, z / 6);
    const f = flow(x, z); fl[i * 2] = f[0] / 6 * 5; fl[i * 2 + 1] = f[1] / 6 * 5;
    const foam = smoothstep(2.5, 5, Math.hypot(f[0], f[1])) * 0.55;
    col[i * 3] = lerp(1, 1.9, foam); col[i * 3 + 1] = lerp(1, 1.6, foam); col[i * 3 + 2] = lerp(1, 1.35, foam);
  }
  geo.setAttribute('aFlowV', new THREE.BufferAttribute(fl, 2));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.Mesh(geo, waterMat); m.receiveShadow = true; scene.add(m); return m;
}
addWaterSheet(100, FALL1, W1);
addWaterSheet(FALL1, FALL2, W2);
addWaterSheet(FALL2, FALL3, W3);
addWaterSheet(FALL3, -138, W5);

// Waterfalls (strips with scrolling texture)
const falls = [];
function addFall({ cx, cz, width, yTop, yBot, axis = 'z', out = 1, bulge = 0.7 }) {
  const N = 16, pos = [], uv = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, y = lerp(yTop, yBot, t), o = out * (Math.sin(t * Math.PI * 0.5) * bulge + 0.08);
    for (const s of [-0.5, 0.5]) {
      if (axis === 'z') pos.push(cx + s * width, y, cz + o); else pos.push(cx + o, y, cz + s * width);
      uv.push(s + 0.5, t * Math.abs(yTop - yBot) / 3);
    }
    if (i < N) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  const tex = fallTex.clone(); tex.needsUpdate = true; tex.repeat.set(Math.max(1, width / 3), 1);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
  m.renderOrder = 2; scene.add(m);
  const foot = axis === 'z' ? new V3(cx, yBot + 0.15, cz + out * (bulge + 0.5)) : new V3(cx + out * (bulge + 0.5), yBot + 0.15, cz);
  const f = { tex, speed: 1.5 + Math.abs(yTop - yBot) * 0.05, foot, width, axis };
  falls.push(f); return f;
}
addFall({ cx: rx(FALL1), cz: FALL1, width: rw(FALL1) * 2 + 1, yTop: W2, yBot: W1, out: 1 });
addFall({ cx: rx(FALL2), cz: FALL2, width: rw(FALL2) * 2 + 1, yTop: W3, yBot: W2, out: 1 });
const BIGFALL = addFall({ cx: rx(FALL3), cz: FALL3, width: 7.4, yTop: W5, yBot: W3, out: 1, bulge: 1.4 });
{ const x = rx(TRIB_Z) + rw(TRIB_Z) + 15.5; addFall({ cx: x, cz: TRIB_Z, width: 4, yTop: W2 + 4.5, yBot: W2, axis: 'x', out: -1, bulge: 0.6 }); }
// Rainbow in the mist of the big waterfall
{
  const g = new THREE.RingGeometry(7.5, 9.5, 64, 6, 0, Math.PI);
  const p = g.attributes.position, cc = new Float32Array(p.count * 3), col = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getY(i)); col.setHSL(0.83 * (1 - (r - 7.5) / 2), 0.9, 0.6); cc[i * 3] = col.r; cc[i * 3 + 1] = col.g; cc[i * 3 + 2] = col.b; }
  g.setAttribute('color', new THREE.BufferAttribute(cc, 3));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  m.position.set(rx(-95), W3 + 0.2, -94); scene.add(m);
}

/* =====================================================================
   HAND-PLACED STRUCTURES
   ===================================================================== */
const START = new V3(lx(64), 0, 64); START.y = baseHeight(START.x, START.z);
reserve(START.x, START.z, 4);
const wood = ['#a8743f', '#b98048', '#9b6a3a'];

// --- Wooden dock at the start
{
  const z = 58, x0 = rx(z) - rw(z) - 1.5, y = W1 + 0.55;
  for (let i = 0; i < 6; i++) addGeo(G.box, wood[i % 3], x0 + i * 0.9 - 0.5, y, z, 0.82, 0.14, 2.4, 0, rr(-0.03, 0.03), 0);
  addBoxCol(x0 + 1.75, y - 0.5, z, 5.4, 0.57, 2.4);
  for (const dx of [0.5, 4.1]) for (const dz of [-1.1, 1.1]) { addGeo(G.cyl, '#7a4b2a', x0 + dx - 0.5, y - 0.8, z + dz, 0.12, 2.2, 0.12); }
  addGeo(G.cyl, '#7a4b2a', x0 + 3.6, y + 0.5, z + 1.1, 0.1, 1.0, 0.1); addCylCol(x0 + 3.6, z + 1.1, 0.12, y, y + 1);
  reserve(x0 + 1.5, z, 4);
}
// --- Sign near start
{
  const sx = lx(60) - 2.6, sz = 60, sy = baseHeight(sx, sz);
  addGeo(G.box, '#8a5a30', sx, sy + 0.8, sz, 0.18, 1.6, 0.18);
  addGeo(G.box, '#b98048', sx, sy + 1.45, sz, 1.3, 0.55, 0.12, 0, -0.4, 0);
  addGeo(G.box, '#4fa8d8', sx + 0.05, sy + 1.45, sz + 0.07, 0.8, 0.14, 0.04, 0, -0.4, 0);
  addCylCol(sx, sz, 0.25, sy, sy + 1.7); reserve(sx, sz, 1.5);
}
// --- Broken rope bridge at the crossing (decor: why Tupi must use the lily pads)
{
  const z = 2.5;
  for (const side of [-1, 1]) {
    const x = rx(z) + side * (rw(z) + 1.6), y = baseHeight(x, z);
    for (const dz of [-1.2, 1.2]) { addGeo(G.cyl, '#7a4b2a', x, y + 0.7, z + dz, 0.15, 1.6, 0.15); addCylCol(x, z + dz, 0.18, y, y + 1.5); }
    for (let i = 0; i < 3; i++) addGeo(G.box, wood[i % 3], x - side * (0.6 + i * 0.8), y - 0.2 - i * 0.55, z + rr(-0.2, 0.2), 0.7, 0.1, 2.2, rr(-0.3, 0.3), 0, side * (0.35 + i * 0.15));
    reserve(x, z, 2.5);
  }
}
// --- Rock column with Pearl 2 (reached with a water spout)
const COL2 = { x: rpx(-12) + 4.6, z: -12 };
{
  const b = baseHeight(COL2.x, COL2.z) - 0.5, top = bankLevel(-12) + 4.4;
  addGeo(G.cyl6, '#a39d90', COL2.x, (top + b) / 2, COL2.z, 1.55, top - b, 1.55, 0, 0.3, 0, 0.1);
  addGeo(G.cyl6, '#5f9e37', COL2.x, top + 0.04, COL2.z, 1.6, 0.1, 1.6, 0, 0.3, 0, 0.1);
  addCylCol(COL2.x, COL2.z, 1.5, b, top + 0.08);
  COL2.top = top + 0.08;
  reserve(COL2.x, COL2.z, 4);
}
// --- Dam with a lifting gate (needs 3 pearls)
const DAM = (() => {
  const z = DAM_Z, W = W3, x0 = rx(z) - rw(z) - 3, x1 = rx(z) + rw(z) + 18, gx = rpx(z);
  const bot = W - 2.4, top = bankLevel(z) + 4.5;
  const segs = [[x0, gx - 2.4], [gx + 2.4, x1]];
  for (const [a, b] of segs) {
    for (let x = a; x < b; x += 1.0) addGeo(G.box, wood[Math.floor(rand() * 3)], x + 0.5, (bot + top) / 2, z, 0.95, top - bot, 0.9, 0, 0, 0, 0.06);
    addGeo(G.box, '#7a4b2a', (a + b) / 2, top - 0.6, z + 0.5, b - a, 0.3, 0.2);
    addGeo(G.box, '#7a4b2a', (a + b) / 2, W + 0.8, z + 0.5, b - a, 0.3, 0.2);
    addBoxCol((a + b) / 2, bot, z, b - a, top - bot, 1.0);
  }
  for (const s of [-1, 1]) addStoneBlock(gx + s * 2.9, bot, z, 1.2, top - bot + 1.4, 1.6, true, '#a39d90');
  addStoneBlock(gx, top + 1.4, z, 7.2, 0.8, 1.8, true, '#9d978a', false);
  const g = new THREE.Group();
  const wm = new THREE.MeshStandardMaterial({ color: '#8a5a30', roughness: 0.85 }), wm2 = new THREE.MeshStandardMaterial({ color: '#9b6a3a', roughness: 0.85 });
  const iron = new THREE.MeshStandardMaterial({ color: '#4d4a48', roughness: 0.5, metalness: 0.6 });
  for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.92, 5.2, 0.5), i % 2 ? wm : wm2); m.position.set(-1.85 + i * 0.92, 2.6, 0); m.castShadow = m.receiveShadow = true; g.add(m); }
  for (const y of [1.0, 4.2]) { const b = new THREE.Mesh(new THREE.BoxGeometry(4.7, 0.3, 0.6), iron); b.position.y = y; g.add(b); }
  const sockets = [];
  for (let i = 0; i < 3; i++) {
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#f2a9c4', roughness: 0.5 }));
    shell.rotation.x = Math.PI / 2; shell.position.set(-1.2 + i * 1.2, 2.7, 0.3); g.add(shell);
    const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10), new THREE.MeshStandardMaterial({ color: '#fff6fb', emissive: '#c9a8ff', emissiveIntensity: 0.6, roughness: 0.15 }));
    pearl.position.set(-1.2 + i * 1.2, 2.7, 0.42); pearl.visible = false; g.add(pearl); sockets.push(pearl);
  }
  g.position.set(gx, bankLevel(z) - 0.3, z); scene.add(g);
  const col = addBoxCol(gx, bot, z, 4.8, top - bot + 1, 1.0);
  // water wheel on the dam
  const wheel = new THREE.Group();
  const rim = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.14, 8, 28), wm); wheel.add(rim);
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; const pd = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.9, 1.0), wm2); pd.position.set(Math.cos(a) * 2.2, Math.sin(a) * 2.2, 0); pd.rotation.z = a; wheel.add(pd); }
  for (let i = 0; i < 6; i++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.12, 0.12), wm); sp.rotation.z = i / 6 * Math.PI; wheel.add(sp); }
  wheel.rotation.y = Math.PI / 2; wheel.position.set(rx(z) - 1.5, W + 1.1, z + 1.4); scene.add(wheel);
  reserve(gx, z, 6);
  return { g, col, sockets, gx, z, y0: g.position.y, state: 'locked', t: 0, filled: 0, wheel, warnT: 0 };
})();
// --- Waterfall ledges + clifftop spring shrine
const XF = rx(FALL3);
const LEDGES = [
  { x: XF + 12, z: -95.5, sx: 3.6, sz: 3.0, top: bankLevel(-90) + 4.5 },
  { x: XF + 15.6, z: -99.8, sx: 3.2, sz: 3.0, top: bankLevel(-90) + 8.9 },
];
for (const L of LEDGES) {
  const b = W3 - 1;
  addStoneBlock(L.x, b, L.z, L.sx, L.top - b - 0.08, L.sz, true, '#a39d90');
  reserve(L.x, L.z, 3);
}
const SHRINE = (() => {
  const z = -110, x = rx(z) + 8, y = baseHeight(x, z);
  addStoneBlock(x, y - 0.4, z, 6.5, 0.6, 5, true, '#b3ad9f');
  for (const s of [-1, 1]) addStoneBlock(x + s * 2.1, y + 0.2, z - 1, 1.0, 4.2, 1.0, false, '#b3ad9f');
  addStoneBlock(x, y + 4.4, z - 1, 5.4, 0.8, 1.3, true, '#a39d90');
  const portal = new THREE.Mesh(new THREE.CircleGeometry(1.6, 48), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: timeU },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform float uTime; varying vec2 vUv;
      void main(){ vec2 p=vUv*2.-1.; float r=length(p); float a=atan(p.y,p.x);
        float sw = sin(a*3. + r*14. - uTime*4.)*.5+.5; float sw2 = sin(a*5. - r*9. + uTime*2.5)*.5+.5;
        vec3 col = mix(vec3(.05,.55,.75), vec3(.6,1.,.95), sw*.7+sw2*.3);
        col += vec3(.8,1.,1.)*smoothstep(.25,0.,r);
        float edge = smoothstep(1.,.86,r); float ring = smoothstep(.8,.95,r)*edge;
        gl_FragColor = vec4(col*1.4 + ring*vec3(.5,.9,1.), edge*(.55+.45*sw)); }`
  }));
  portal.position.set(x, y + 2.3, z - 1); scene.add(portal);
  reserve(x, z, 6);
  return { portal, pos: new V3(x, y + 0.2, z - 1) };
})();

/* =====================================================================
   RANDOM SCENERY
   ===================================================================== */
function canPlace(x, z, margin = 3.2) {
  if (z > 74 || z < -116) return false;
  const dr = Math.abs(x - rx(z));
  if (dr < rw(z) + 2.5) return false;
  if (Math.abs(x - pathX(z)) < margin && !(z < 9 && z > 2)) return false;
  if (Math.abs(z - TRIB_Z) < 4.5 && x > rx(z)) return false;
  if (Math.abs(z - DAM_Z) < 3) return false;
  for (const r of reserved) if ((x - r.x) ** 2 + (z - r.z) ** 2 < r.r * r.r) return false;
  if (slopeAt(x, z) > 0.5) return false;
  if (baseHeight(x, z) < surf(z) + 0.6) return false;
  return true;
}
const trees = [];
const farFromTrees = (x, z, d) => trees.every(t => (t[0] - x) ** 2 + (t[1] - z) ** 2 >= d * d);
{ const x = lx(54) - 6, z = 54; addOak(x, z, 1.7); trees.push([x, z]); reserve(x, z, 4); }
for (let i = 0, placed = 0; i < 4000 && placed < 90; i++) {
  const z = rr(-114, 72), x = rx(z) + (rand() < 0.5 ? -1 : 1) * rr(rw(z) + 3, rw(z) + 22);
  if (!canPlace(x, z, 5) || !farFromTrees(x, z, 4.2)) continue;
  if (rand() < 0.45) addPine(x, z, rr(0.85, 1.35)); else addOak(x, z, rr(0.8, 1.2));
  trees.push([x, z]); placed++;
}
for (let i = 0, placed = 0; i < 4000 && placed < 170; i++) {
  const z = rr(-130, 96), x = rx(z) + (rand() < 0.5 ? -1 : 1) * rr(rw(z) + 20, rw(z) + 48);
  const h = baseHeight(x, z); if (h > 30 || slopeAt(x, z) > 1.6) continue;
  addPine(x, z, rr(0.9, 1.6), false); placed++;
}
for (let i = 0, placed = 0; i < 3000 && placed < 70; i++) {
  const z = rr(-114, 72), x = rx(z) + (rand() < 0.5 ? -1 : 1) * rr(rw(z) + 3, rw(z) + 20);
  if (!canPlace(x, z, 2.8) || !farFromTrees(x, z, 1.8)) continue;
  if (rand() < 0.6) addBush(x, z, rr(0.7, 1.2)); else addRock(x, z, rr(0.5, 1.2));
  trees.push([x, z]); placed++;
}
for (let i = 0, placed = 0; i < 4000 && placed < 380; i++) {
  const z = rr(-114, 72), x = rx(z) + (rand() < 0.5 ? -1 : 1) * rr(rw(z) + 3, rw(z) + 20);
  if (!canPlace(x, z, 2.2)) continue;
  addFlower(x, z); placed++;
}
for (let i = 0, placed = 0; i < 1500 && placed < 24; i++) {
  const z = rr(-114, 72), x = rx(z) + (rand() < 0.5 ? -1 : 1) * rr(rw(z) + 3, rw(z) + 18);
  if (!canPlace(x, z, 2.5)) continue;
  for (let k = 0; k < 3; k++) addMushroom(x + rr(-0.6, 0.6), z + rr(-0.6, 0.6), rr(0.6, 1.1));
  placed++;
}
// Reeds & cattails along the shores
for (let i = 0, placed = 0; i < 6000 && placed < 140; i++) {
  const z = rr(-114, 74), s = rand() < 0.5 ? -1 : 1, x = rx(z) + s * rr(rw(z) - 0.6, rw(z) + 1.6);
  const y = baseHeight(x, z), W = surf(z);
  if (y < W - 0.5 || y > W + 0.7) continue;
  if (Math.abs(z - TRIB_Z) < 4 || (z < 9 && z > 1) || Math.abs(z - DAM_Z) < 3 || reserved.some(r => (x - r.x) ** 2 + (z - r.z) ** 2 < r.r * r.r)) continue;
  for (let k = 0; k < 4; k++) {
    const xx = x + rr(-0.4, 0.4), zz = z + rr(-0.4, 0.4), hh = rr(0.9, 1.6);
    addGeo(G.cyl6, '#5f9a3a', xx, y + hh / 2, zz, 0.03, hh, 0.03, rr(-0.12, 0.12), 0, rr(-0.12, 0.12));
    if (k % 2 === 0) addGeo(G.cyl6, '#7a4b2a', xx, y + hh - 0.15, zz, 0.07, 0.35, 0.07);
  }
  placed++;
}
// Decorative lily pads + rocks in the river
for (let i = 0, placed = 0; i < 3000 && placed < 60; i++) {
  const z = rr(-90, 70), x = rx(z) + rr(-rw(z) + 1, rw(z) - 1), W = surf(z);
  const f = flow(x, z); if (Math.hypot(f[0], f[1]) > 1.3 || baseHeight(x, z) > W - 0.3) continue;
  if (Math.abs(z - FALL1) < 3 || Math.abs(z - FALL2) < 3) continue;
  addGeo(G.cyl, rand() < 0.5 ? '#4f9e2e' : '#5cb336', x, W + 0.03, z, rr(0.35, 0.6), 0.03, rr(0.35, 0.6), 0, rand() * 6, 0, 0.1);
  if (rand() < 0.25) addGeo(G.sph, '#ff9ec7', x + 0.1, W + 0.12, z, 0.12, 0.08, 0.12);
  placed++;
}
for (let i = 0, placed = 0; i < 2000 && placed < 22; i++) {
  const z = rr(-30, -2), x = rx(z) + rr(-rw(z) + 1, rw(z) - 1);
  addRock(x, z, rr(0.5, 1.0), false, '#8c8a84'); placed++;
}
flushBatch();
// Grass
{
  const pos = [], col = [], nor = [];
  const base = new THREE.Color('#3e7f24'), tip = new THREE.Color('#a8d95a');
  for (let b = 0; b < 6; b++) {
    const a = (b / 6) * Math.PI * 2 + Math.random(), r = 0.1, h = 0.32 + Math.random() * 0.25, w = 0.05;
    const cx = Math.sin(a) * r, cz = Math.cos(a) * r, gx = Math.sin(a) * 0.12, gz = Math.cos(a) * 0.12;
    const px = Math.cos(a) * w, pz = -Math.sin(a) * w;
    pos.push(cx - px, 0, cz - pz, cx + px, 0, cz + pz, cx + gx, h, cz + gz);
    col.push(base.r, base.g, base.b, base.r, base.g, base.b, tip.r, tip.g, tip.b);
    nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 1 });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = timeU;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec4 wp = instanceMatrix * vec4(0.,0.,0.,1.);
      float sw = sin(uTime*1.7 + wp.x*0.33 + wp.z*0.21)*0.6 + sin(uTime*2.9 + wp.x*0.8)*0.25;
      transformed.x += sw * position.y * 0.35; transformed.z += sw * position.y * 0.18;`);
  };
  const COUNT = isTouch ? 6000 : 14000;
  const im = new THREE.InstancedMesh(g, mat, COUNT);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Sc = new V3(), Ps = new V3(), C = new THREE.Color(), up = new V3(0, 1, 0);
  let n = 0;
  for (let i = 0; i < COUNT * 4 && n < COUNT; i++) {
    const z = rr(-116, 74), x = rx(z) + (rand() < 0.5 ? -1 : 1) * rr(rw(z) + 1.5, rw(z) + 22);
    if (Math.abs(x - pathX(z)) < 2.2) continue;
    const h = baseHeight(x, z);
    if (h < surf(z) + 0.7 || h > 24 || slopeAt(x, z) > 0.75) continue;
    Q.setFromAxisAngle(up, rand() * 6.28);
    const s = rr(0.5, 1.0);
    M.compose(Ps.set(x, h - 0.02, z), Q, Sc.set(s, s * rr(0.7, 1.2), s));
    im.setMatrixAt(n, M);
    const v = rr(0.75, 1.05); C.setRGB(v * rr(0.9, 1.08), v, v * rr(0.85, 1));
    im.setColorAt(n, C); n++;
  }
  im.count = n; im.receiveShadow = true; im.userData.full = n; grassMesh = im; scene.add(im);
}
// Clouds
const clouds = [];
{
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#dfefff', emissiveIntensity: 0.35, roughness: 1 });
  for (let i = 0; i < 14; i++) {
    const parts = [], k = 5 + Math.floor(rand() * 4);
    for (let j = 0; j < k; j++) { const g = new THREE.SphereGeometry(rr(3, 6), 12, 8); g.translate(j * 4 - k * 2 + rr(-1, 1), rr(-1, 1.5), rr(-2, 2)); parts.push(g); }
    const m = new THREE.Mesh(mergeGeometries(parts), mat);
    m.position.set(rr(-180, 180), rr(60, 90), rr(-220, 80)); m.scale.y = 0.6; scene.add(m); clouds.push(m);
  }
}

/* =====================================================================
   RIVER MECHANICS: lily pads, rafts, water spouts
   ===================================================================== */
const padMat = new THREE.MeshStandardMaterial({ color: '#4faa34', roughness: 0.7 });
const padMat2 = new THREE.MeshStandardMaterial({ color: '#3e8a2a', roughness: 0.7 });
const flowerMat = new THREE.MeshStandardMaterial({ color: '#ff9ec7', roughness: 0.5, emissive: '#5a1030', emissiveIntensity: 0.2 });
const PADS = [];
function addLily(x, z, W) {
  const p = addPlatform({ x, z, top: W + 0.06, size: 2.0, mats: { stone: padMat } });
  p.thick = 0.3; p.grp.children[0].visible = false;
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.1, 24, 1, false, 0.35, Math.PI * 2 - 0.35), padMat); disc.position.y = -0.05; disc.castShadow = disc.receiveShadow = true; p.grp.add(disc);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.06, 6, 24), padMat2); rim.rotation.x = Math.PI / 2; p.grp.add(rim);
  if (rand() < 0.6) { const fl = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), flowerMat); fl.position.set(0.55, 0.1, -0.3); fl.scale.y = 0.7; p.grp.add(fl); }
  p.grp.rotation.y = rand() * 6;
  p.load = 0; p.sink = 0;
  p.move = (pp, t, dt) => {
    const on = P.onGround && P.groundCol === pp.col;
    pp.load = on ? pp.load + dt : Math.max(0, pp.load - dt * 1.5);
    const target = on ? clamp((pp.load - 0.45) * 1.2, 0, 1.05) : 0;
    pp.sink += clamp(target - pp.sink, -dt * 0.6, dt * 0.9);
    pp.pos.y = pp.base - pp.sink + Math.sin(t * 1.6 + pp.phase) * 0.025;
    if (on && pp.sink > 0.05 && Math.random() < dt * 8) emit(new V3(pp.pos.x + rr(-1, 1), W + 0.05, pp.pos.z + rr(-1, 1)), { color: '#ffffff', spread: 0.2, life: 0.6, size: 0.3, grow: 1.5, opacity: 0.5 });
  };
  PADS.push(p); return p;
}
// crossing pads (left bank -> right bank)
[[-6.5, 8.6], [-3.9, 7.4], [-1.3, 8.2], [1.3, 6.6], [3.9, 5.6], [6.5, 4.6]].forEach(([o, z]) => addLily(rx(z) + o, z, W2));
// lake pads to the islet
[[11.0, -63], [8.4, -65.2], [6.0, -63.4]].forEach(([o, z]) => addLily(rx(-64) + o, z, W3));
// Rafts drifting down the tributary
const RAFTS = [];
{
  const xs = rx(TRIB_Z) + rw(TRIB_Z) + 13.5, xe = rx(TRIB_Z) + rw(TRIB_Z) - 2.5, L = xs - xe;
  const logM = new THREE.MeshStandardMaterial({ color: '#8a5a30', roughness: 0.85 }), endM = new THREE.MeshStandardMaterial({ color: '#d9b07a', roughness: 0.8 });
  for (let i = 0; i < 3; i++) {
    const p = addPlatform({ x: xs, z: TRIB_Z, top: W2 + 0.32, size: 2.6, mats: { stone: logM } });
    p.thick = 0.5; p.grp.children[0].visible = false;
    for (let k = 0; k < 4; k++) {
      const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 2.6, 10), logM); lg.rotation.x = Math.PI / 2; lg.position.set(-0.96 + k * 0.64, -0.25, 0); lg.castShadow = true; p.grp.add(lg);
      for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.CircleGeometry(0.28, 10), endM); e.position.set(-0.96 + k * 0.64, -0.25, s * 1.301); e.rotation.y = s > 0 ? 0 : Math.PI; p.grp.add(e); }
    }
    for (const s of [-0.8, 0.8]) { const b = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.08, 0.16), endM); b.position.set(0, 0.04, s); p.grp.add(b); }
    p.off = i * L / 3;
    p.move = (pp, t) => {
      const d = (t * 2.0 + pp.off) % L, x = xs - d;
      const k = smoothstep(0, 1.2, d) * smoothstep(L, L - 1.6, d);
      pp.pos.set(x, W2 + 0.32 - (1 - k) * 0.9 + Math.sin(t * 2 + pp.off) * 0.04, TRIB_Z);
      pp.col.active = k > 0.6;
    };
    RAFTS.push(p);
  }
}
// Water spouts (geysers that launch Tupi upward)
const SPOUTS = [];
function addSpout(x, z, y, off = 0) {
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28; addRock(x + Math.sin(a) * 1.05, z + Math.cos(a) * 1.05, 0.32, false, '#8c8a84'); }
  addGeo(G.cyl, '#5f7f8a', x, y + 0.02, z, 0.8, 0.05, 0.8);
  const tex = fallTex.clone(); tex.needsUpdate = true; tex.repeat.set(2, 1);
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.75, 1, 16, 1, true), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, color: '#dff6ff' }));
  col.position.set(x, y, z); col.visible = false; scene.add(col);
  const cap = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: '#ffffff', transparent: true, opacity: 0.8, depthWrite: false })); cap.scale.setScalar(1.8); cap.visible = false; scene.add(cap);
  reserve(x, z, 1.8);
  const s = { x, z, y, off, col, cap, tex, h: 0, active: false };
  SPOUTS.push(s); return s;
}
addSpout(rpx(-12) + 2.3, -12, bankLevel(-12), 0);
addSpout(LEDGES[0].x, -92.6, bankLevel(-92), 0.3);
addSpout(LEDGES[0].x + 1.0, -96.3, LEDGES[0].top, 1.2);
addSpout(LEDGES[1].x, -100.5, LEDGES[1].top, 2.1);
flushBatch();

/* =====================================================================
   PICKUPS, ENEMIES, CHECKPOINTS
   ===================================================================== */
const PEARLS = [
  addFood('pearl', ISLE1.x, ISLE1.z, ISLE1.top),
  addFood('pearl', COL2.x, COL2.z, COL2.top),
  addFood('pearl', ISLE3.x, ISLE3.z, ISLE3.top),
];
addFood('berry', lx(40) - 4, 40);
addFood('berry', rpx(-20) + 3, -20);
addFood('berry', rpx(-58) + 5, -58);
addFood('berry', XF + 9, -89);
// Acorns
{
  for (let z = 62; z > 10; z -= 3.6) acornAtGround(lx(z) + Math.sin(z * 0.6) * 1.1, z);
  { const z = 58, x0 = rx(z) - rw(z) - 1.5; for (let i = 0; i < 3; i++) addAcorn(x0 + 1 + i * 1.3, W1 + 1.4, z); }
  for (let i = 0; i < 4; i++) { const a = i / 4 * 6.28 + 0.4; acornAtGround(ISLE1.x + Math.sin(a) * 1.3, ISLE1.z + Math.cos(a) * 1.3); }
  for (const p of PADS) addAcorn(p.x, p.top + 0.9, p.z);
  for (let z = 1; z > -23; z -= 3.6) acornAtGround(rpx(z) + Math.sin(z) * 0.8, z);
  for (let k = 0; k < 3; k++) addAcorn(rpx(-12) + 2.3 + k * 0.9, bankLevel(-12) + 2.5 + k * 1.4, -12);
  for (const dz of [-1.3, 1.3]) addAcorn(rpx(TRIB_Z), W2 + 2.2, TRIB_Z + dz);
  for (let z = -32; z > -50; z -= 3.6) acornAtGround(rpx(z), z);
  for (let i = 0; i < 4; i++) { const a = i / 4 * 6.28 + 0.4; acornAtGround(ISLE3.x + Math.sin(a) * 1.2, ISLE3.z + Math.cos(a) * 1.2); }
  for (let z = -52; z > -82; z -= 3.8) acornAtGround(rpx(z) + Math.sin(z * 0.5) * 1.2, z);
  for (let z = -87; z > -93; z -= 2.5) acornAtGround(rpx(z), z);
  for (const L of LEDGES) { addAcorn(L.x - 0.8, L.top + 0.8, L.z + 0.6); addAcorn(L.x + 0.8, L.top + 0.8, L.z + 0.6); }
  for (let z = -104; z > -109; z -= 2.2) acornAtGround(rx(z) + 6, z);
}
flushBatch();
// Enemies
[[rx(52), 52, 1.8], [rx(36) + 1, 36, 2.0], [rx(6) - 1.5, 6, 2.2], [rx(-56) + 4, -56, 2.4], [rx(-70) - 1, -70, 2.4], [rx(-92) - 1, -92, 2.0]].forEach(([x, z, r]) => addEnemy(x, z, 'fish', r));
[[lx(54) - 1.5, 54], [lx(30), 30], [rpx(-4) + 1, -4], [rpx(-38), -38], [rpx(-58) + 2, -58], [rpx(-76), -76]].forEach(([x, z]) => addEnemy(x, z));
// Checkpoints
for (const [x, z] of [[lx(62), 62], [lx(14), 14], [rpx(0), 0], [rpx(-33), -33], [rpx(-50), -50], [rpx(-89), -89], [rx(-105) + 6, -105]]) addCheckpoint(x + 2.6, z, x, z);
flushBatch();

/* =====================================================================
   RIVER LOGIC
   ===================================================================== */
let got = 0;
const damOpen = () => DAM.state === 'open' || DAM.state === 'lifting';
function updateSpouts(dt, t) {
  for (const s of SPOUTS) {
    const ph = ((t + s.off) % 2.8 + 2.8) % 2.8;
    const active = ph > 1.5, warn = ph > 1.05 && !active;
    const tgt = active ? (ph < 2.6 ? 5.6 : 5.6 * (2.8 - ph) / 0.2) : warn ? 0.35 : 0;
    s.h += (tgt - s.h) * Math.min(1, dt * (tgt > s.h ? 14 : 8));
    s.col.visible = s.h > 0.05; s.col.scale.set(1, Math.max(0.01, s.h), 1); s.col.position.y = s.y + s.h / 2;
    s.cap.visible = s.h > 0.2; s.cap.position.set(s.x, s.y + s.h, s.z); s.cap.scale.setScalar(1.4 + Math.sin(t * 20) * 0.15);
    s.tex.offset.y = -t * 3;
    const near = Math.abs(P.pos.z - s.z) < 30 && Math.abs(P.pos.x - s.x) < 30;
    if (near && (warn || active) && Math.random() < dt * (active ? 30 : 10)) emit(new V3(s.x + rr(-0.4, 0.4), s.y + (active ? s.h : 0.2), s.z + rr(-0.4, 0.4)), { color: '#ffffff', vel: [0, active ? 2 : 1.5, 0], spread: active ? 1.4 : 0.4, grav: 9, life: 0.7, size: 0.3, opacity: 0.8 });
    if (active && !s.active && Math.hypot(P.pos.x - s.x, P.pos.z - s.z) < 14) Sfx.spout();
    s.active = active;
    if (active && s.h > 1 && state === 'playing' && !P.respawning && Math.hypot(P.pos.x - s.x, P.pos.z - s.z) < 0.95 && P.pos.y < s.y + 1.2 && P.pos.y > s.y - 0.5 && P.vel.y < 12) {
      P.vel.y = 17.5; P.boost = 0.6; P.onGround = false; P.jumps = 1; P.coyote = 0;
      burst(P.pos.clone(), 12, { color: '#e8f8ff', vel: [0, 5, 0], spread: 1.2, grav: 12, life: 0.6, size: 0.35 });
    }
  }
}
function updateDam(dt, t) {
  const d = Math.hypot(P.pos.x - DAM.gx, P.pos.z - DAM.z);
  DAM.warnT -= dt;
  DAM.wheel.rotation.x = t * 0.6;
  if (DAM.state === 'locked' && d < 6.5 && state === 'playing') {
    if (got >= 3) { DAM.state = 'filling'; DAM.t = 0; }
    else if (DAM.warnT <= 0) { toast('Gerbang Bendungan terkunci', `Butuh 3 Mutiara Sungai (${got}/3)`, 2200); DAM.warnT = 5; }
  }
  if (DAM.state === 'filling') {
    DAM.t += dt;
    const want = Math.min(3, Math.floor(DAM.t / 0.5) + 1);
    while (DAM.filled < want) {
      const pr = DAM.sockets[DAM.filled++]; pr.visible = true; Sfx.coin(DAM.filled * 4);
      burst(pr.getWorldPosition(new V3()), 14, { color: '#ffe6f6', spread: 1.6, life: 0.6, size: 0.3, additive: true });
    }
    if (DAM.t > 1.9) { DAM.state = 'lifting'; DAM.t = 0; Sfx.gate(); cam.shake = 0.5; toast('Gerbang Bendungan terbuka!', 'Daki air terjun dengan semburan air', 2800); updateMission(); }
  }
  if (DAM.state === 'lifting') {
    DAM.t = Math.min(1, DAM.t + dt * 0.4);
    DAM.g.position.y = DAM.y0 + smoothstep(0, 1, DAM.t) * 5.6;
    DAM.g.position.x = DAM.gx + Math.sin(t * 40) * 0.03 * (1 - DAM.t);
    if (DAM.t > 0.5) DAM.col.active = false;
    if (Math.random() < 0.5) emit(new V3(DAM.gx + rr(-2, 2), bankLevel(DAM_Z) + 0.2, DAM.z + 0.8), { color: '#cdb89a', spread: 1, vel: [0, 1.2, 0], life: 0.9, size: 0.9, grow: 1, opacity: 0.6 });
    if (DAM.t >= 1) DAM.state = 'open';
  }
}
function updateWaterFx(dt, t) {
  for (const f of falls) {
    f.tex.offset.y = -t * f.speed;
    if (f.foot.distanceToSquared(P.pos) < 3600 && Math.random() < dt * (f === BIGFALL ? 40 : 14)) {
      const o = f.axis === 'z' ? new V3(rr(-f.width / 2, f.width / 2), 0, 0) : new V3(0, 0, rr(-f.width / 2, f.width / 2));
      emit(f.foot.clone().add(o), { color: '#ffffff', vel: [0, f === BIGFALL ? 2.6 : 1.6, f.axis === 'z' ? 0.6 : 0], spread: f === BIGFALL ? 1.2 : 0.7, life: 1.1, size: f === BIGFALL ? 1.4 : 0.9, grow: 1.6, opacity: 0.5, drag: 1 });
    }
  }
  // white water in the rapids
  if (Math.abs(P.pos.z + 16) < 30 && Math.random() < dt * 22) {
    const z = rr(-29, -3), x = rx(z) + rr(-rw(z) + 0.5, rw(z) - 0.5);
    emit(new V3(x, W2 + 0.08, z), { color: '#ffffff', vel: [0, 0.6, 4.5], spread: 0.4, life: 0.8, size: 0.45, grow: 1.4, opacity: 0.6, drag: 0.3 });
  }
  if (Math.abs(P.pos.z - TRIB_Z) < 25 && Math.random() < dt * 8) {
    const x = rx(TRIB_Z) + rw(TRIB_Z) + rr(0, 13);
    emit(new V3(x, W2 + 0.08, TRIB_Z + rr(-1.5, 1.5)), { color: '#ffffff', vel: [-4, 0.4, 0], spread: 0.3, life: 0.8, size: 0.4, grow: 1.4, opacity: 0.55, drag: 0.3 });
  }
  for (const c of clouds) { c.position.x += dt * 1.2; if (c.position.x > 200) c.position.x = -200; }
  // shrine
  if (Math.abs(P.pos.z - SHRINE.pos.z) < 40 && Math.random() < dt * 10) emit(SHRINE.portal.position.clone().add(new V3(rr(-1.3, 1.3), rr(-1.3, 1.3), 0.2)), { color: '#9ff0ff', spread: 0.4, vel: [0, 0.6, 0.4], life: 1, size: 0.22, additive: true });
  // clam lids gently open/close
  for (const f of PEARLS) if (!f.taken) f.g.userData.hinge.rotation.x = -0.75 - Math.sin(t * 1.4) * 0.15;
}
Object.assign(LV, {
  start: START.clone(),
  exitPos: SHRINE.portal.position,
  mission() {
    if (got < 3) return { text: `Kumpulkan 3 Mutiara Sungai (${got}/3)`, frac: got / 3 };
    if (!damOpen()) return { text: 'Bawa 3 Mutiara ke Gerbang Bendungan', frac: 1 };
    return { text: 'Daki air terjun & masuki portal Mata Air', frac: 1 };
  },
  objective() {
    if (got < 3) {
      let best = null, bd = 1e9;
      for (const f of PEARLS) { if (f.taken) continue; const d = Math.hypot(P.pos.x - f.pos.x, P.pos.z - f.pos.z); if (d < bd) { bd = d; best = f; } }
      if (best) return { x: best.pos.x, z: best.pos.z, name: 'Mutiara Sungai' };
    }
    if (!damOpen()) return { x: DAM.gx, z: DAM.z + 2, name: 'Gerbang Bendungan' };
    return { x: SHRINE.pos.x, z: SHRINE.pos.z, name: 'Mata Air' };
  },
  onFood(f) {
    if (f.type !== 'pearl') return;
    got++;
    f.g.userData.hinge.rotation.x = -1.3;
    Sfx.power(); cam.shake = Math.max(cam.shake, 0.12);
    toast(`Mutiara Sungai! (${got}/3)`, got < 3 ? 'Cari mutiara berikutnya — ikuti kompas' : 'Semua mutiara terkumpul! Bawa ke Gerbang Bendungan', 3000);
  },
  playerUpdate() {
    const sp = SHRINE.pos;
    if (Math.hypot(P.pos.x - sp.x, P.pos.z - sp.z) < 1.6 && Math.abs(P.pos.y - sp.y) < 1.5) winGame();
  },
  update(dt, t) {
    updateSpouts(dt, t);
    updateDam(dt, t);
    updateWaterFx(dt, t);
  },
});
})();
