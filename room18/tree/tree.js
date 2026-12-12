/* 圣诞树：锥形层叠针叶 + 枝桠圆盘 + 暖色灯串 + 挂饰 + 顶部金星
   面向手机，灯/挂饰用 InstancedMesh，整体 ~20 个 draw call 以内。 */
import * as THREE from './three.module.js';

const GREEN_DARK = 0x14361f;
const GREEN_MID = 0x1d4a2a;
const GREEN_LIT = 0x2c6b39;

function jitterGeo(geo, amount, seed = 1) {
  const p = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = Math.sin((v.x * 12.9898 + v.y * 78.233 + v.z * 37.719 + seed) * 0.37) * 43758.5453;
    const r = (n - Math.floor(n)) - 0.5;
    const len = Math.hypot(v.x, v.z) || 1;
    v.x += (v.x / len) * r * amount;
    v.z += (v.z / len) * r * amount;
    v.y += r * amount * 0.35;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

/* 一层枝：扁平圆锥，底半径 r，高度 h，向下斜 */
function tier(r, h, y) {
  const geo = jitterGeo(new THREE.ConeGeometry(r, h, 14, 1, false), r * 0.06, y * 7.3);
  geo.translate(0, y, 0);
  return geo;
}

export function createTree() {
  const group = new THREE.Group();

  /* 树干 */
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.085, 1.5, 10),
    new THREE.MeshStandardMaterial({ color: 0x3a2618, roughness: 0.95 })
  );
  trunk.position.y = 0.75;
  trunk.castShadow = true;
  group.add(trunk);

  /* 针叶：11 层，越往上越小、越亮 */
  const tiers = [];
  const N = 11;
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1);
    const y = 0.62 + t * 2.28;
    const r = 0.92 * (1 - t) ** 0.82 + 0.07;
    const h = 0.5 * (1 - t * 0.55);
    const geo = tier(r, h, y);
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(GREEN_DARK).lerp(new THREE.Color(GREEN_LIT), t * 0.75),
      roughness: 0.92,
      metalness: 0.02
    });
    const m = new THREE.Mesh(geo, mat);
    m.rotation.y = i * 0.9;
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
    tiers.push({ y, r });
  }

  /* 枝桠小圆盘：让它不像一坨锥子 */
  const branchGeo = jitterGeo(new THREE.SphereGeometry(1, 7, 5), 0.08, 3);
  const branchCount = 260;
  const branches = new THREE.InstancedMesh(branchGeo, new THREE.MeshStandardMaterial({ color: GREEN_MID, roughness: 0.95 }), branchCount);
  const dummy = new THREE.Object3D();
  let bi = 0;
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1);
    const ring = tiers[i];
    const n = Math.max(3, Math.round(26 * (1 - t * 0.6)));
    for (let k = 0; k < n && bi < branchCount; k++) {
      const a = (k / n) * Math.PI * 2 + i * 0.7 + Math.random() * 0.16;
      const rr = ring.r * (0.82 + Math.random() * 0.2);
      dummy.position.set(Math.cos(a) * rr, ring.y - 0.02 + Math.random() * 0.05, Math.sin(a) * rr);
      dummy.scale.set(0.085 + Math.random() * 0.04, 0.028 + Math.random() * 0.014, 0.085 + Math.random() * 0.04);
      dummy.rotation.set(0, -a, 0.12 + Math.random() * 0.1);
      dummy.updateMatrix();
      branches.setMatrixAt(bi++, dummy.matrix);
    }
  }
  branches.count = bi;
  branches.castShadow = true;
  group.add(branches);

  /* 灯串：沿螺旋线缠绕，暖白 + 少量金色 */
  const lightCount = 150;
  const lightGeo = new THREE.SphereGeometry(0.017, 6, 5);
  const lightMat = new THREE.MeshBasicMaterial({ color: 0xfff0c0, toneMapped: false });
  const lights = new THREE.InstancedMesh(lightGeo, lightMat, lightCount);
  for (let i = 0; i < lightCount; i++) {
    const t = i / lightCount;
    const y = 0.66 + t * 2.22;
    const r = (0.9 * (1 - ((y - 0.62) / 2.34)) ** 0.82 + 0.1) * 0.96;
    const a = t * Math.PI * 2 * 7.2;
    dummy.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
    dummy.scale.setScalar(0.8 + Math.random() * 0.7);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    lights.setMatrixAt(i, dummy.matrix);
  }
  lights.instanceColor = null;
  group.add(lights);

  /* 灯的光晕 */
  const glowTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const rad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    rad.addColorStop(0, 'rgba(255,238,190,0.95)');
    rad.addColorStop(0.35, 'rgba(255,196,110,0.45)');
    rad.addColorStop(1, 'rgba(255,170,80,0)');
    g.fillStyle = rad;
    g.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const glows = new THREE.Group();
  for (let i = 0; i < 46; i++) {
    const t = i / 46;
    const y = 0.66 + t * 2.22;
    const r = (0.9 * (1 - ((y - 0.62) / 2.34)) ** 0.82 + 0.1) * 1.02;
    const a = t * Math.PI * 2 * 7.2 + 0.4;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex, color: 0xffcf8a, transparent: true, opacity: 0.5,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    s.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
    s.scale.setScalar(0.26 + Math.random() * 0.12);
    glows.add(s);
  }
  group.add(glows);

  /* 挂饰：红 / 金 / 银球 */
  const ornColors = [0xd8382f, 0xe8b64c, 0xd9d6cf, 0xb8202a, 0xf0d08a];
  const ornGeo = new THREE.SphereGeometry(0.052, 12, 10);
  const ornMats = ornColors.map((c) => new THREE.MeshStandardMaterial({
    color: c, roughness: 0.22, metalness: 0.55, envMapIntensity: 0.6
  }));
  const ornCount = 42;
  const orns = new THREE.InstancedMesh(ornGeo, ornMats[0], ornCount);
  for (let i = 0; i < ornCount; i++) {
    const t = Math.random() * 0.92;
    const y = 0.66 + t * 2.2;
    const r = (0.9 * (1 - ((y - 0.62) / 2.34)) ** 0.82 + 0.1) * (0.9 + Math.random() * 0.08);
    const a = Math.random() * Math.PI * 2;
    dummy.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
    dummy.scale.setScalar(0.9 + Math.random() * 0.5);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    orns.setMatrixAt(i, dummy.matrix);
    orns.setColorAt(i, new THREE.Color(ornColors[i % ornColors.length]));
  }
  orns.castShadow = true;
  group.add(orns);

  /* 顶部金星 */
  const starShape = new THREE.Shape();
  const spikes = 5, outer = 0.19, inner = 0.078;
  for (let i = 0; i < spikes * 2; i++) {
    const rr = i % 2 === 0 ? outer : inner;
    const a = (i / (spikes * 2)) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(a) * rr, y = Math.sin(a) * rr;
    if (i === 0) starShape.moveTo(x, y); else starShape.lineTo(x, y);
  }
  starShape.closePath();
  const star = new THREE.Mesh(
    new THREE.ExtrudeGeometry(starShape, { depth: 0.03, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 1 }),
    new THREE.MeshStandardMaterial({ color: 0xf1c25a, emissive: 0xffb347, emissiveIntensity: 1.1, roughness: 0.3, metalness: 0.7 })
  );
  star.position.y = 2.98;
  group.add(star);

  const starGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, color: 0xffd489, transparent: true, opacity: 0.85,
    blending: THREE.AdditiveBlending, depthWrite: false
  }));
  starGlow.position.y = 2.98;
  starGlow.scale.setScalar(1.15);
  group.add(starGlow);

  /* 树下的光池 */
  const pool = new THREE.Mesh(
    new THREE.CircleGeometry(1.15, 40),
    new THREE.MeshBasicMaterial({ map: glowTex, color: 0xffb877, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.012;
  group.add(pool);

  /* 轻微呼吸：灯与星星闪烁 */
  let t0 = 0;
  group.userData.update = (dt) => {
    t0 += dt;
    glows.children.forEach((s, i) => {
      const k = 0.42 + 0.22 * Math.sin(t0 * 1.6 + i * 0.7);
      s.material.opacity = k;
    });
    starGlow.material.opacity = 0.72 + 0.18 * Math.sin(t0 * 2.1);
    star.rotation.y = Math.sin(t0 * 0.5) * 0.12;
    pool.material.opacity = 0.26 + 0.06 * Math.sin(t0 * 1.1);
  };

  return group;
}
