/* TUPI — World 1: Green Forest */
(() => {
'use strict';
/* =====================================================================
   WORLD SHAPE (height function shared by mesh + physics)
   ===================================================================== */
const WATER_Y = -4.2;
const CANYONS = [{ z: 6, half: 4.2 }, { z: -66, half: 5 }];
const GATE_Z = -50;
function pathX(z) { return Math.sin(z * 0.035) * 7 + Math.sin(z * 0.011 + 1) * 4; }
function forestHeight(x, z) {
  const dp = Math.abs(x - pathX(z));
  const pf = 1 - smoothstep(2.5, 8, dp);
  let h = fbm(x * 0.035 + 3.1, z * 0.035 - 1.7) * 2.4 * (1 - 0.75 * pf);
  h += smoothstep(-2, -16, z) * 3.5;          // Upper forest plateau
  h += smoothstep(-70, -77, z) * 3.0;         // Temple plateau
  const ridge = 1 - smoothstep(3, 7, Math.abs(z - GATE_Z));
  if (ridge > 0) h += ridge * smoothstep(4.5, 7.5, dp) * 12;  // Rock ridge with a pass for the gate
  const bx = smoothstep(36, 64, Math.abs(x));
  if (bx > 0) h += bx * bx * 34 + (fbm(x * 0.07, z * 0.07) + 0.5) * bx * 8;
  const bn = smoothstep(-98, -128, z); h += bn * bn * 40;
  const bs = smoothstep(80, 135, z); h += bs * bs * 30;
  for (const c of CANYONS) {
    const d = Math.abs(z - c.z);
    if (d < c.half + 2.4) h = lerp(h, -9, 1 - smoothstep(c.half, c.half + 2.4, d));
  }
  return h;
}
setLevel({
  id: 'forest', title: 'Hutan Hijau', worldName: 'Green Forest', height: forestHeight, killY: WATER_Y - 0.5, waterY: WATER_Y,
  bounds: { minX: -66, maxX: 66, minZ: -124, maxZ: 96 },
  env: { sky: true, shadows: true },
  enemyName: 'Kumbang Galak', allEnemiesMsg: ['Semua Kumbang Galak kalah!', 'Hutan kembali tenang ⭐'],
  intro: ['Hutan Hijau', 'Kumpulkan biji ek & temukan Gerbang Batu!'],
  desc: 'Bantu Tupi menjelajahi <b>Hutan Hijau</b>! Kumpulkan biji ek untuk membuka Gerbang Batu, seberangi jurang, kalahkan Kumbang Galak, dan temukan portal di Kuil Kuno.',
  next: 'cave', winTitle: 'Hutan Hijau Selesai!', winText: 'Portal membawa Tupi ke <b>Dark Cave</b> — gua gelap penuh jebakan!',
});
/* =====================================================================
   TERRAIN
   ===================================================================== */
{
  const W = 260, D = 310;
  const geo = new THREE.PlaneGeometry(W, D, 300, 360);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0, -15);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, baseHeight(p.getX(i), p.getZ(i)));
  geo.computeVertexNormals();
  const n = geo.attributes.normal;
  const cols = new Float32Array(p.count * 3);
  const cA = new THREE.Color('#5fb236'), cB = new THREE.Color('#93cf4a'), cDirt = new THREE.Color('#c89257'), cDirt2 = new THREE.Color('#b57d47');
  const cRock = new THREE.Color('#a98270'), cRock2 = new THREE.Color('#8c7466'), cWet = new THREE.Color('#5d5a52'), cSnow = new THREE.Color('#f4f8ff');
  const c = new THREE.Color(), t = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ny = n.getY(i);
    const nn = vnoise(x * 0.13, z * 0.13) * 0.5 + 0.5;
    c.copy(cA).lerp(cB, nn);
    c.multiplyScalar(0.9 + vnoise(x * 0.6, z * 0.6) * 0.08);
    // dirt path
    const dp = Math.abs(x - pathX(z));
    let pm = (1 - smoothstep(1.7, 2.7 + vnoise(x * 0.5, z * 0.5) * 0.7, dp));
    if (z > 76 || z < -98) pm = 0;
    if (pm > 0) { t.copy(cDirt).lerp(cDirt2, vnoise(x * 1.3, z * 1.3) * 0.5 + 0.5); c.lerp(t, pm); }
    // rock on steep faces
    const rm = smoothstep(0.82, 0.62, ny);
    if (rm > 0) { t.copy(cRock).lerp(cRock2, Math.sin(y * 2.2 + vnoise(x * .3, z * .3) * 2) * 0.5 + 0.5); c.lerp(t, rm); }
    if (y < WATER_Y + 0.6) c.lerp(cWet, smoothstep(WATER_Y + 0.6, WATER_Y - 1, y));
    const sm = smoothstep(19, 25, y + nn * 4) * (ny > 0.55 ? 1 : 0.45);
    if (sm > 0) c.lerp(cSnow, sm);
    cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  const terrain = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0 }));
  terrain.receiveShadow = true;
  scene.add(terrain);

  const water = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), new THREE.MeshStandardMaterial({ map: waterTex, color: '#9fe6ff', roughness: 0.12, metalness: 0.15, transparent: true, opacity: 0.88 }));
  water.rotation.x = -Math.PI / 2; water.position.set(0, WATER_Y, -15);
  scene.add(water);
}

/* =====================================================================
   HAND-PLACED STRUCTURES
   ===================================================================== */
const START = new V3(pathX(64), 0, 64); START.y = baseHeight(START.x, START.z);
reserve(START.x, START.z, 4);

// --- Wooden fence + sign near start
{
  const segs = [];
  for (let z = 72; z > 48; z -= 2.4) segs.push([pathX(z) - 4.2, z]);
  for (let i = 0; i < segs.length; i++) {
    const [x, z] = segs[i], y = baseHeight(x, z);
    addGeo(G.box, '#a8743f', x, y + 0.55, z, 0.22, 1.1, 0.22);
    addCylCol(x, z, 0.2, y, y + 1.1);
    if (i < segs.length - 1) {
      const [x2, z2] = segs[i + 1], y2 = baseHeight(x2, z2);
      const mx = (x + x2) / 2, mz = (z + z2) / 2, my = (y + y2) / 2, len = Math.hypot(x2 - x, z2 - z), ang = Math.atan2(x2 - x, z2 - z);
      addGeo(G.box, '#b98048', mx, my + 0.8, mz, 0.12, 0.16, len, Math.atan2(y - y2, len) * 0, ang, 0);
      addGeo(G.box, '#b98048', mx, my + 0.4, mz, 0.12, 0.16, len, 0, ang, 0);
    }
    reserve(x, z, 1.5);
  }
  const sx = pathX(56) + 3.2, sz = 56, sy = baseHeight(sx, sz);
  addGeo(G.box, '#8a5a30', sx, sy + 0.8, sz, 0.18, 1.6, 0.18);
  addGeo(G.box, '#b98048', sx, sy + 1.45, sz, 1.3, 0.55, 0.12, 0, 0.3, 0);
  addGeo(G.box, '#f5efe0', sx - 0.1, sy + 1.45, sz + 0.07, 0.6, 0.14, 0.04, 0, 0.3, 0);
  addGeo(new THREE.ConeGeometry(0.16, 0.3, 3), '#f5efe0', sx - 0.1 - 0.38 * Math.cos(0.3) * -1, sy + 1.45, sz + 0.07 - 0.38 * Math.sin(0.3), 1, 1, 0.3, 0, 0.3, -Math.PI / 2);
  addCylCol(sx, sz, 0.25, sy, sy + 1.7); reserve(sx, sz, 1.5);
}
// --- Fallen logs across the path (obstacles to jump over)
const LOGS = [38, 18, -30];
for (const lz of LOGS) {
  const lx = pathX(lz), ly = baseHeight(lx, lz);
  addGeo(G.cyl, '#7a4b2a', lx, ly + 0.42, lz, 0.45, 5.2, 0.45, 0, 0, Math.PI / 2, 0.05);
  addGeo(G.cyl, '#d9b07a', lx - 2.61, ly + 0.42, lz, 0.4, 0.03, 0.4, 0, 0, Math.PI / 2);
  addGeo(G.cyl, '#d9b07a', lx + 2.61, ly + 0.42, lz, 0.4, 0.03, 0.4, 0, 0, Math.PI / 2);
  addGeo(lumpy(1, lz, 0.3, 7, 5), '#5fae35', lx + 0.8, ly + 0.85, lz, 0.6, 0.12, 0.4);
  addBoxCol(lx, ly - 0.5, lz, 5.2, 1.37, 0.85);
  reserve(lx, lz, 4);
}

// --- Bridge over canyon 1
const BRIDGE = (() => {
  const c = CANYONS[0], px = pathX(c.z);
  const zS = c.z + c.half + 3.0, zN = c.z - c.half - 3.0;
  const hS = baseHeight(pathX(zS), zS), hN = baseHeight(pathX(zN), zN);
  const N = 22, pl = (zS - zN) / N;
  const topAt = (t) => lerp(hS, hN, t) - Math.sin(t * Math.PI) * 0.45 + 0.04;
  for (let i = 0; i < N; i++) {
    const t = (i + 0.5) / N, z = lerp(zS, zN, t), x = pathX(z), top = topAt(t);
    addGeo(G.box, i % 2 ? '#b98048' : '#a8733f', x + rr(-0.04, 0.04), top - 0.08, z, 2.6, 0.16, pl * 0.86, rr(-0.03, 0.03), rr(-0.03, 0.03), 0);
    addBoxCol(x, top - 0.4, z, 2.6, 0.4, pl + 0.02);
    for (const side of [-1, 1]) addBoxCol(x + side * 1.45, top - 2, z, 0.2, 3.1, pl + 0.02).noCam = true;  // invisible rope guard
  }
  for (const side of [-1, 1]) {
    for (const [z, h] of [[zS, hS], [zN, hN]]) {
      const x = pathX(z) + side * 1.45;
      addGeo(G.cyl, '#7a4b2a', x, h + 0.2, z, 0.14, 2.0, 0.14);
      addCylCol(x, z, 0.18, h - 1, h + 1.2);
    }
    const M = 14;
    for (let i = 0; i < M; i++) {
      const t0 = i / M, t1 = (i + 1) / M;
      const za = lerp(zS, zN, t0), zb = lerp(zS, zN, t1), xa = pathX(za) + side * 1.45, xb = pathX(zb) + side * 1.45;
      const ya = topAt(t0) + 0.95 + Math.sin(t0 * Math.PI) * 0.15, yb = topAt(t1) + 0.95 + Math.sin(t1 * Math.PI) * 0.15;
      const a = new V3(xa, ya, za), bb = new V3(xb, yb, zb), mid = a.clone().add(bb).multiplyScalar(0.5), dir = bb.clone().sub(a);
      const q = new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), dir.clone().normalize());
      const e = new THREE.Euler().setFromQuaternion(q);
      addGeo(G.cyl6, '#d8c08a', mid.x, mid.y, mid.z, 0.04, dir.length(), 0.04, e.x, e.y, e.z);
      if (i % 2 === 0) addGeo(G.cyl6, '#d8c08a', xa, ya - 0.5, za, 0.025, 1.0, 0.025);
    }
  }
  reserve(pathX(zS), zS + 1, 4); reserve(pathX(zN), zN - 1, 4);
  return { px, zS, zN, hS, hN };
})();

// --- Stepping stumps (secret route across canyon 1)
const STEP_STUMPS = [];
{
  const c = CANYONS[0], px = pathX(c.z) + 13;
  const hS = baseHeight(px, c.z + c.half + 2.6), hN = baseHeight(px, c.z - c.half - 2.6);
  const zs = [c.z + 3.6, c.z + 0.2, c.z - 3.2];
  zs.forEach((z, i) => {
    const top = lerp(hS, hN, (i + 1) / 4) - 0.25;
    addStump(px + (i % 2 ? 0.6 : -0.4), z, 0.95, top, -9.5);
    STEP_STUMPS.push(new V3(px + (i % 2 ? 0.6 : -0.4), top, z));
  });
}

// --- Waterfalls (strips following the terrain surface)
const waterfalls = [];
function addWaterfall(x, z0, z1, width, dirToOpen) {
  // strip runs along z from z0 (top) to z1 (bottom). dirToOpen: +1/-1 offset toward the open side in z
  const N = 26, pos = [], uv = [], idx = [];
  const len = Math.abs(z1 - z0);
  let acc = 0, prev = null;
  for (let i = 0; i <= N; i++) {
    const t = i / N, z = lerp(z0, z1, t);
    let y = Math.max(baseHeight(x, z), WATER_Y - 0.1);
    const zz = z + dirToOpen * 0.35;
    if (prev) acc += Math.hypot(zz - prev[0], y - prev[1]);
    prev = [zz, y];
    pos.push(x - width / 2, y + 0.3, zz, x + width / 2, y + 0.3, zz);
    uv.push(0, acc / 4, 1, acc / 4);
    if (i < N) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  const tex = fallTex.clone(); tex.needsUpdate = true; tex.repeat.set(width / 3, 1);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: true }));
  m.renderOrder = 2;
  scene.add(m);
  waterfalls.push({ tex, speed: 1.6 + rand() * 0.5, foot: new V3(x, WATER_Y + 0.2, z1 + dirToOpen * 0.8), width });
}
{
  const c = CANYONS[0];
  for (const ox of [-17, 24]) {
    const x = pathX(c.z) + ox;
    addWaterfall(x, c.z - c.half - 6, c.z - c.half + 0.4, 3.2, +1);
    reserve(x, c.z - c.half - 4, 3);
  }
  const c2 = CANYONS[1];
  addWaterfall(pathX(c2.z) + 15, c2.z - c2.half - 6, c2.z - c2.half + 0.4, 3.6, +1);
  addWaterfall(pathX(c2.z) - 20, c2.z + c2.half + 6, c2.z + c2.half - 0.4, 3.0, -1);
  // big background waterfalls on the northern mountains
  addWaterfall(-24, -128, -104, 5, +1);
  addWaterfall(30, -132, -106, 4, +1);
}

// --- Stump staircase to the Golden Walnut (upper forest)
const WALNUT_POS = new V3();
{
  const bx = pathX(-26) + 9, bz = -26, g0 = baseHeight(bx, bz);
  const steps = [[0, 0, 1.1], [2.3, -1.4, 2.2], [4.3, 0.2, 3.3], [5.4, 2.6, 4.4], [7.6, 3.6, 5.6]];
  steps.forEach(([dx, dz, lvl], i) => {
    const x = bx + dx, z = bz + dz;
    const top = g0 + lvl;
    if (i < steps.length - 1) addStump(x, z, 0.9, top, baseHeight(x, z) - 0.5);
    else {
      const b = baseHeight(x, z) - 0.5;
      addGeo(G.cyl6, '#a39d90', x, (top + b) / 2, z, 1.25, top - b, 1.25, 0, 0.3, 0, 0.1);
      addGeo(G.cyl6, '#5f9e37', x, top + 0.04, z, 1.3, 0.1, 1.3, 0, 0.3, 0, 0.1);
      addCylCol(x, z, 1.2, b, top + 0.08);
      WALNUT_POS.set(x, top + 0.08, z);
    }
    reserve(x, z, 2.2);
  });
  reserve(bx + 4, bz + 1, 6);
}

// --- Stone Gate
const GATE = (() => {
  const gx = pathX(GATE_Z), gz = GATE_Z, gy = baseHeight(gx, gz);
  for (const side of [-1, 1]) {
    const x = gx + side * 6.4;
    addStoneBlock(x, gy - 2, gz, 2.4, 10, 2.4, true);
    addStoneBlock(x, gy + 8.1, gz, 2.9, 0.7, 2.9, false, '#8f897d', false);
  }
  addStoneBlock(gx, gy + 6.6, gz, 15.5, 1.5, 2.2, true, '#a39d90');
  const door = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: '#8a5a30', roughness: 0.85 });
  const wood2 = new THREE.MeshStandardMaterial({ color: '#9b6a3a', roughness: 0.85 });
  const iron = new THREE.MeshStandardMaterial({ color: '#4d4a48', roughness: 0.5, metalness: 0.6 });
  for (let i = 0; i < 9; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1.15, 6.6, 0.5), i % 2 ? wood : wood2);
    m.position.set(-4.6 + i * 1.15, 3.3, 0); m.castShadow = m.receiveShadow = true; door.add(m);
  }
  for (const y of [1.2, 5.2]) { const b = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.35, 0.62), iron); b.position.y = y; b.castShadow = true; door.add(b); }
  const emb = new THREE.Mesh(new THREE.CircleGeometry(1.05, 32), new THREE.MeshStandardMaterial({ color: '#ffcf4a', emissive: '#ff9a1f', emissiveIntensity: 0.25, metalness: 0.5, roughness: 0.4 }));
  emb.position.set(0, 3.3, 0.27); door.add(emb);
  const embA = makeAcornMesh(1.6); embA.position.set(0, 3.25, 0.3); embA.scale.z = 0.4; door.add(embA);
  door.position.set(gx, gy - 0.6, gz);
  scene.add(door);
  const col = addBoxCol(gx, gy - 1, gz, 11, 9, 1.0);
  reserve(gx, gz, 10);
  return { door, col, y0: gy - 0.6, open: false, t: 0, emb, x: gx, z: gz, gy };
})();

// --- Floating platforms over canyon 2
{
  const c = CANYONS[1], px = pathX(c.z);
  const hA = baseHeight(pathX(c.z + 7.8), c.z + 7.8), hB = baseHeight(pathX(c.z - 7.8), c.z - 7.8);
  const defs = [
    { z: c.z + 4.6, x: px, top: hA - 0.1, mode: 'static' },
    { z: c.z + 0.4, x: px, top: hA + 0.4, mode: 'x', amp: 3.2, sp: 0.9 },
    { z: c.z - 3.8, x: px, top: hA + 0.6, mode: 'y', amp: (hB - hA) + 0.6, sp: 0.8 },
  ];
  const stone = new THREE.MeshStandardMaterial({ color: '#a9a295', roughness: 0.9 });
  const moss = new THREE.MeshStandardMaterial({ color: '#62a53a', roughness: 0.95 });
  const under = new THREE.MeshStandardMaterial({ color: '#8c7466', roughness: 0.95 });
  for (const d of defs) addPlatform({ ...d, mats: { stone, moss, under } });
  reserve(px, c.z + 8, 4); reserve(px, c.z - 8, 4);
}

// --- Ancient Temple
const TEMPLE = (() => {
  const tz = -92, tx = pathX(tz), hT = baseHeight(tx, tz + 5);
  let y = hT - 1.2;
  const tiers = [[17, 13], [14.6, 11], [12.2, 9], [9.8, 7]];
  tiers.forEach(([w, d], i) => {
    const h = i === 0 ? 1.2 + 0.33 : 0.33;
    addStoneBlock(tx, y, tz, w, h, d, i === tiers.length - 1, i % 2 ? '#aaa497' : '#9d978a');
    y += h;
  });
  const floor = y + 0.08;
  // arch with portal
  for (const s of [-1, 1]) {
    addStoneBlock(tx + s * 2.7, floor, tz - 1.2, 1.4, 5.2, 1.4, false, '#b3ad9f');
  }
  addStoneBlock(tx, floor + 5.2, tz - 1.2, 7.6, 1.2, 1.8, true, '#a39d90');
  addStoneBlock(tx, floor + 6.48, tz - 1.2, 3, 0.8, 1.4, true, '#9d978a');
  // back wall + side ruins
  addStoneBlock(tx, floor, tz - 3.0, 9.6, 4.2, 1.2, true, '#9a9488');
  for (const s of [-1, 1]) {
    addStoneBlock(tx + s * 4.6, floor, tz - 1.5, 1.0, rr(2.2, 3.6), 3.6, true);
    for (const dz of [1.8, -1.6]) {
      addStoneBlock(tx + s * 7.5, hT - 1.2, tz + dz * 2.5, 1.3, rr(3.5, 6.5), 1.3, true, '#b3ad9f');
    }
    addStoneBlock(tx + s * 3.6, floor, tz + 2.6, 0.9, 0.9, 0.9, true);
  }
  // braziers
  const fires = [];
  for (const s of [-1, 1]) {
    const bx = tx + s * 3.4, bz = tz + 4.6, by = baseHeight(bx, bz);
    addGeo(G.cyl6, '#7d776b', bx, by + 0.6, bz, 0.25, 1.2, 0.25);
    addGeo(G.cyl, '#5c5650', bx, by + 1.3, bz, 0.45, 0.25, 0.45);
    addCylCol(bx, bz, 0.4, by, by + 1.45);
    fires.push(new V3(bx, by + 1.5, bz));
  }
  // fallen blocks scattered
  for (let i = 0; i < 12; i++) {
    const a = rand() * 6.28, r = rr(9, 15), x = tx + Math.sin(a) * r, z = tz + Math.cos(a) * r * 0.7;
    if (Math.abs(x - pathX(z)) < 2.5 && z > tz) continue;
    const s = rr(0.6, 1.2), by = baseHeight(x, z) - 0.2;
    addGeo(G.box, '#a39d90', x, by + s / 2, z, s * 1.2, s, s, rr(-0.2, 0.2), rand() * 3, rr(-0.2, 0.2));
    addBoxCol(x, by - 0.5, z, s * 1.1, s + 0.45, s * 0.95);
  }
  // portal
  const portal = new THREE.Mesh(new THREE.CircleGeometry(2.0, 48), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: timeU },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform float uTime; varying vec2 vUv;
      void main(){ vec2 p=vUv*2.-1.; float r=length(p); float a=atan(p.y,p.x);
        float sw = sin(a*3. + r*14. - uTime*4.)*.5+.5; float sw2 = sin(a*5. - r*9. + uTime*2.5)*.5+.5;
        vec3 col = mix(vec3(.08,.35,1.), vec3(.55,.95,1.), sw*.7+sw2*.3);
        col += vec3(.8,1.,1.)*smoothstep(.25,0.,r);
        float edge = smoothstep(1.,.86,r); float ring = smoothstep(.8,.95,r)*edge;
        gl_FragColor = vec4(col*1.4 + ring*vec3(.5,.9,1.), edge*(.55+.45*sw)); }`
  }));
  portal.position.set(tx, floor + 2.55, tz - 1.2);
  scene.add(portal);
  const pl = new THREE.PointLight('#5fc8ff', 30, 14, 1.6); pl.position.set(tx, floor + 2.6, tz + 0.5); scene.add(pl);
  // stone path tiles from canyon to temple
  for (let z = tz + 7; z < -74; z += 1.6) addGeo(G.box, rand() < 0.5 ? '#b8b2a4' : '#a7a194', pathX(z) + rr(-0.3, 0.3), baseHeight(pathX(z), z) + 0.02, z, rr(1.6, 2.2), 0.12, 1.3, 0, rr(-0.15, 0.15), 0);
  reserve(tx, tz, 16);
  return { portal, light: pl, pos: new V3(tx, floor, tz - 1.2), fires, floor, tx, tz };
})();

/* =====================================================================
   RANDOM SCENERY
   ===================================================================== */
function canPlace(x, z, margin = 3.6) {
  if (Math.abs(x) > 44 || z > 76 || z < -100) return false;
  if (Math.abs(x - pathX(z)) < margin) return false;
  for (const c of CANYONS) if (Math.abs(z - c.z) < c.half + 3.4) return false;
  if (Math.abs(z - GATE_Z) < 7.5) return false;
  for (const r of reserved) if ((x - r.x) ** 2 + (z - r.z) ** 2 < r.r * r.r) return false;
  if (slopeAt(x, z) > 0.55) return false;
  return true;
}
const trees = [];
function farFromTrees(x, z, d) { for (const t of trees) if ((t[0] - x) ** 2 + (t[1] - z) ** 2 < d * d) return false; return true; }
// hero tree near start
{ const x = START.x - 8.5, z = 59; addOak(x, z, 1.9); trees.push([x, z]); reserve(x, z, 4.5); }
for (let i = 0, placed = 0; i < 3000 && placed < 85; i++) {
  const x = rr(-44, 44), z = rr(-98, 74);
  if (!canPlace(x, z, 5) || !farFromTrees(x, z, 4.2)) continue;
  const edge = Math.abs(x) > 22;
  if (rand() < (edge ? 0.55 : 0.35)) addPine(x, z, rr(0.85, 1.35)); else addOak(x, z, rr(0.8, 1.25));
  trees.push([x, z]); placed++;
}
// mountain pines (decor, no collisions needed but cheap)
for (let i = 0, placed = 0; i < 4000 && placed < 190; i++) {
  const side = rand() < 0.5 ? -1 : 1;
  const x = side * rr(42, 80), z = rr(-125, 95);
  const h = baseHeight(x, z);
  if (h > 22 || slopeAt(x, z) > 1.6) continue;
  if (CANYONS.some(c => Math.abs(z - c.z) < c.half + 3)) continue;
  addPine(x, z, rr(0.9, 1.6), false); placed++;
}
for (let i = 0, placed = 0; i < 1500 && placed < 60; i++) {
  const x = rr(-40, 40), z = rr(-120, -96);
  if (baseHeight(x, z) > 22 || slopeAt(x, z) > 1.5) continue;
  addPine(x, z, rr(1, 1.6), false); placed++;
}
for (let i = 0, placed = 0; i < 2000 && placed < 55; i++) {
  const x = rr(-44, 44), z = rr(-98, 74);
  if (!canPlace(x, z, 3.2) || !farFromTrees(x, z, 2.2)) continue;
  addRock(x, z, rr(0.5, 1.4)); placed++; trees.push([x, z]);
}
for (let i = 0, placed = 0; i < 2000 && placed < 80; i++) {
  const x = rr(-44, 44), z = rr(-98, 74);
  if (!canPlace(x, z, 2.8) || !farFromTrees(x, z, 1.8)) continue;
  addBush(x, z, rr(0.7, 1.2)); placed++;
}
for (let i = 0, placed = 0; i < 3000 && placed < 420; i++) {
  const x = rr(-44, 44), z = rr(-98, 74);
  if (!canPlace(x, z, 2.2)) continue;
  addFlower(x, z); placed++;
}
for (let i = 0, placed = 0; i < 1500 && placed < 40; i++) {
  const x = rr(-44, 44), z = rr(-98, 74);
  if (!canPlace(x, z, 2.5)) continue;
  for (let k = 0; k < 3; k++) addMushroom(x + rr(-0.6, 0.6), z + rr(-0.6, 0.6), rr(0.6, 1.2));
  placed++;
}
// rocks lining canyon edges
for (const c of CANYONS) for (let x = -40; x < 40; x += rr(3, 7)) {
  for (const s of [-1, 1]) {
    const z = c.z + s * (c.half + rr(3.2, 4.5));
    if (Math.abs(x - pathX(z)) < 4 || reserved.some(r => (x - r.x) ** 2 + (z - r.z) ** 2 < r.r * r.r)) continue;
    addRock(x, z, rr(0.5, 1.1));
  }
}

// boulders on the ridge slopes around the gate (cliff detail)
for (let x = -42; x < 42; x += rr(2.5, 5)) {
  const z = GATE_Z + rr(-6, 6);
  if (Math.abs(x - pathX(z)) < 8.5) continue;
  addRock(x, z, rr(0.8, 1.8), false, ['#a98270', '#9a7a68', '#8c7466'][Math.floor(rand() * 3)]);
}
// Build merged prop mesh
flushBatch();

// Grass (instanced, wind-animated)
{
  const pos = [], col = [], nor = [];
  const base = new THREE.Color('#3e7f24'), tip = new THREE.Color('#a8d95a');
  for (let b = 0; b < 6; b++) {
    const a = (b / 6) * Math.PI * 2 + Math.random(), r = 0.1, h = 0.32 + Math.random() * 0.25, w = 0.05;
    const cx = Math.sin(a) * r, cz = Math.cos(a) * r, lx = Math.sin(a) * 0.12, lz = Math.cos(a) * 0.12;
    const px = Math.cos(a) * w, pz = -Math.sin(a) * w;
    pos.push(cx - px, 0, cz - pz, cx + px, 0, cz + pz, cx + lx, h, cz + lz);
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
  const COUNT = isTouch ? 7000 : 16000;
  const im = new THREE.InstancedMesh(g, mat, COUNT);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new V3(), P = new V3(), C = new THREE.Color(), up = new V3(0, 1, 0);
  let n = 0;
  for (let i = 0; i < COUNT * 4 && n < COUNT; i++) {
    const x = rr(-46, 46), z = rr(-100, 76);
    const dp = Math.abs(x - pathX(z));
    if (dp < 2.3) continue;
    const h = baseHeight(x, z);
    if (h < WATER_Y + 0.8 || h > 14) continue;
    if (slopeAt(x, z) > 0.75) continue;
    if (Math.abs(z - TEMPLE.tz) < 8 && Math.abs(x - TEMPLE.tx) < 10) continue;
    Q.setFromAxisAngle(up, rand() * 6.28);
    const s = rr(0.5, 1.0);
    M.compose(P.set(x, h - 0.02, z), Q, S.set(s, s * rr(0.7, 1.2), s));
    im.setMatrixAt(n, M);
    const v = rr(0.75, 1.05); C.setRGB(v * rr(0.9, 1.08), v, v * rr(0.85, 1));
    im.setColorAt(n, C);
    n++;
  }
  im.count = n; im.receiveShadow = true; im.userData.full = n; grassMesh = im;
  scene.add(im);
}

// Clouds
const clouds = [];
{
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#dfefff', emissiveIntensity: 0.35, roughness: 1 });
  for (let i = 0; i < 16; i++) {
    const parts = [];
    const k = 5 + Math.floor(rand() * 4);
    for (let j = 0; j < k; j++) {
      const g = new THREE.SphereGeometry(rr(3, 6), 12, 8);
      g.translate(j * 4 - k * 2 + rr(-1, 1), rr(-1, 1.5), rr(-2, 2));
      parts.push(g);
    }
    const m = new THREE.Mesh(mergeGeometries(parts), mat);
    m.position.set(rr(-180, 180), rr(55, 85), rr(-220, 80));
    m.scale.y = 0.6;
    scene.add(m); clouds.push(m);
  }
}

/* =====================================================================
   FOREST OBJECTS
   ===================================================================== */
// Butterflies
const butterflies = [];
{
  const wingG = new THREE.PlaneGeometry(0.26, 0.2); wingG.translate(0.13, 0, 0);
  const cols = ['#ffd23f', '#ffffff', '#ff9f43', '#6fc3ff', '#ff7eb6', '#c49bff'];
  const mats = cols.map(c => new THREE.MeshStandardMaterial({ color: c, side: THREE.DoubleSide, roughness: 0.6, emissive: c, emissiveIntensity: 0.15 }));
  for (let i = 0, made = 0; i < 400 && made < 26; i++) {
    const x = rr(-40, 40), z = rr(-95, 70);
    if (!canPlace(x, z, 2)) continue;
    const g = new THREE.Group(), m = mats[Math.floor(rand() * mats.length)];
    const wl = new THREE.Mesh(wingG, m), wr = new THREE.Mesh(wingG, m); wr.scale.x = -1;
    const bd = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.12, 2, 4), new THREE.MeshStandardMaterial({ color: '#3a2a1a' })); bd.rotation.x = Math.PI / 2;
    g.add(wl, wr, bd); scene.add(g);
    butterflies.push({ g, wl, wr, c: new V3(x, baseHeight(x, z), z), ph: rand() * 20, sp: rr(0.4, 0.8), last: new V3() });
    made++;
  }
}

// Acorns
{
  for (let z = 60; z > 14; z -= 3.6) acornAtGround(pathX(z) + Math.sin(z * 0.7) * 1.2, z);
  for (const lz of LOGS) for (let k = -1; k <= 1; k++) { const x = pathX(lz); acornAtGround(x, lz + k * 1.1, 1.3 + (1 - Math.abs(k)) * 0.6); }
  { const t = [0.3, 0.5, 0.7]; for (const k of t) { const z = lerp(BRIDGE.zS, BRIDGE.zN, k); acornAtGround(pathX(z), z, 0.8); } }
  for (const s of STEP_STUMPS) addAcorn(s.x, s.y + 0.8, s.z);
  for (let z = -4; z > -46; z -= 3.8) acornAtGround(pathX(z) + Math.sin(z * 0.5) * 1.3, z);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; acornAtGround(START.x - 8.5 + Math.sin(a) * 3, 59 + Math.cos(a) * 3); }
  const clusters = [[pathX(46) + 16, 46], [pathX(28) - 18, 28], [pathX(-12) - 15, -12], [pathX(-40) + 17, -40], [pathX(-20) - 22, -22]];
  for (const [cx, cz] of clusters) for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2; acornAtGround(cx + Math.sin(a) * 1.5, cz + Math.cos(a) * 1.5); }
  acornAtGround(pathX(-26) + 9, -26, 0.8); acornAtGround(pathX(-26) + 11.3, -27.4, 0.8); acornAtGround(pathX(-26) + 13.3, -25.8, 0.8); acornAtGround(pathX(-26) + 14.4, -23.4, 0.8);
  for (const p of platforms) addAcorn(p.x, p.top + 0.9, p.z);
  for (let z = -76; z > -86; z -= 2.2) acornAtGround(pathX(z), z);
}

// Food
addFood('berry', pathX(48) + 5, 48);
addFood('berry', pathX(22) - 6, 22);
addFood('berry', pathX(-8) + 6, -8);
addFood('berry', pathX(-42) - 5, -42);
addFood('berry', pathX(-80) + 7, -80);
addFood('walnut', WALNUT_POS.x, WALNUT_POS.z, WALNUT_POS.y);
addFood('honey', pathX(34) + 20, 34);
addFood('mushroom', pathX(16) - 14, 16);
flushBatch();

// Thorn bramble hazards
{
  const mat = new THREE.MeshStandardMaterial({ color: '#5b3a6e', roughness: 0.6 });
  const spots = [[pathX(-17) + 2.4, -17], [pathX(-38) - 2.2, -38], [pathX(30) + 2.6, 30]];
  for (const [x, z] of spots) {
    const y = baseHeight(x, z), g = new THREE.Group();
    for (let i = 0; i < 16; i++) {
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.08, rr(0.5, 0.9), 5), mat);
      const a = rand() * 6.28, r = rr(0, 0.9);
      c.position.set(Math.sin(a) * r, 0.25, Math.cos(a) * r); c.rotation.set(rr(-0.5, 0.5), 0, rr(-0.5, 0.5)); c.castShadow = true; g.add(c);
    }
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.9, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#3f5a2a', roughness: 0.9 }));
    b.scale.y = 0.4; g.add(b);
    g.position.set(x, y, z); scene.add(g);
    hazards.push({ x, z, r: 1.0, top: y + 0.7 });
  }
}

// Enemies
[[pathX(44) + 2, 44], [pathX(26) - 3, 26], [pathX(-14) + 3, -14], [pathX(-24) - 4, -24], [pathX(-36) + 2, -36], [pathX(-82) + 4, -82], [pathX(-85) - 4, -85]].forEach(([x, z]) => addEnemy(x, z));
const GATE_REQ = 40;

// Checkpoints
for (const z of [64, -4, -44, -77]) addCheckpoint(pathX(z) + 2.6, z, pathX(z), z);
flushBatch();

/* =====================================================================
   FOREST LOGIC HOOKS
   ===================================================================== */
function openGate() {
  if (GATE.open) return;
  GATE.open = true; GATE.col.active = false; Sfx.gate(); cam.shake = 0.6;
  toast('Gerbang Batu terbuka!', 'Lanjutkan ke Kuil Kuno di utara');
  updateMission();
}
Object.assign(LV, {
  start: START.clone(),
  exitPos: TEMPLE.portal.position,
  mission() {
    if (!GATE.open) return { text: `Kumpulkan ${GATE_REQ} biji ek untuk membuka Gerbang Batu (${Math.min(P.acorns, GATE_REQ)}/${GATE_REQ})`, frac: Math.min(P.acorns, GATE_REQ) / GATE_REQ };
    return { text: 'Seberangi jurang & masuki portal di Kuil Kuno', frac: 1 };
  },
  objective() {
    if (!GATE.open) return { x: GATE.x, z: GATE.z + 2, name: P.acorns >= GATE_REQ ? 'Gerbang Batu' : `Gerbang Batu (butuh ${GATE_REQ} biji ek)` };
    return { x: TEMPLE.pos.x, z: TEMPLE.pos.z, name: 'Portal Kuil Kuno' };
  },
  onAcorn() { if (!GATE.open && P.acorns >= GATE_REQ) openGate(); },
  playerUpdate() {
    const tp = TEMPLE.pos;
    if (Math.hypot(P.pos.x - tp.x, P.pos.z - tp.z) < 1.7 && Math.abs(P.pos.y - tp.y) < 1.2) winGame();
  },
  update(dt, t) {
    waterTex.offset.x = t * 0.02; waterTex.offset.y = t * 0.008;
    for (const w of waterfalls) {
      w.tex.offset.y = -t * w.speed;
      if (w.foot.distanceToSquared(P.pos) < 3600 && Math.random() < dt * 14) emit(w.foot.clone().add(new V3(rr(-w.width / 2, w.width / 2), 0, 0)), { color: '#ffffff', vel: [0, 1.8, 0], spread: 0.7, life: 1, size: 0.9, grow: 1.5, opacity: 0.55, drag: 1 });
    }
    for (const c of clouds) { c.position.x += dt * 1.2; if (c.position.x > 200) c.position.x = -200; }
    if (GATE.open && GATE.t < 1) {
      GATE.t = Math.min(1, GATE.t + dt * 0.4);
      GATE.door.position.y = GATE.y0 - GATE.t * 7.2;
      GATE.door.position.x = GATE.x + Math.sin(t * 40) * 0.04 * (1 - GATE.t);
      if (Math.random() < 0.6) emit(new V3(GATE.x + rr(-5, 5), GATE.gy + 0.2, GATE.z + 0.8), { color: '#cdb89a', spread: 1, vel: [0, 1.2, 0], life: 0.9, size: 0.9, grow: 1, opacity: 0.6 });
    }
    GATE.emb.material.emissiveIntensity = 0.25 + (P.acorns / GATE_REQ) * 0.8 + Math.sin(t * 3) * 0.1;
    TEMPLE.light.intensity = 26 + Math.sin(t * 3) * 6;
    const nearTemple = Math.abs(P.pos.z - TEMPLE.tz) < 55;
    for (const f of TEMPLE.fires) if (nearTemple && Math.random() < dt * 30) emit(f.clone().add(new V3(rr(-0.2, 0.2), 0, rr(-0.2, 0.2))), { color: Math.random() < 0.5 ? '#ffb02e' : '#ff6a1a', vel: [0, 2.2, 0], spread: 0.25, life: 0.6, size: 0.5, grow: -0.6, additive: true, drag: 0.5 });
    if (nearTemple && Math.random() < dt * 10) emit(TEMPLE.portal.position.clone().add(new V3(rr(-1.6, 1.6), rr(-1.6, 1.6), 0.2)), { color: '#9fe8ff', spread: 0.4, vel: [0, 0.6, 0.4], life: 1, size: 0.22, additive: true });
    for (const b of butterflies) {
      const near = Math.abs(b.c.x - P.pos.x) < 45 && Math.abs(b.c.z - P.pos.z) < 45;
      b.g.visible = near; if (!near) continue;
      const k = t * b.sp + b.ph;
      b.last.copy(b.g.position);
      b.g.position.set(b.c.x + Math.sin(k) * 2.4 + Math.sin(k * 2.3) * 0.6, b.c.y + 0.9 + Math.sin(k * 3.1) * 0.35, b.c.z + Math.cos(k * 0.8) * 2.4);
      const dx = b.g.position.x - b.last.x, dz = b.g.position.z - b.last.z;
      if (dx * dx + dz * dz > 1e-6) b.g.rotation.y = Math.atan2(dx, dz);
      const f = Math.sin(t * 22 + b.ph) * 1.1;
      b.wl.rotation.z = f; b.wr.rotation.z = -f;
    }
  },
});
})();
