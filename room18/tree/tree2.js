/* 圣诞树（冷杉）—— 针叶用「针叶卡片」而不是光滑锥面 */
import * as THREE from './three.module.js';

function needleTexture() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.clearRect(0, 0, S, S);
  const cx = S / 2, cy = S * 0.97, N = 90;
  for (let i = 0; i < N; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.5;
    const len = S * (0.42 + Math.random() * 0.5);
    const x2 = cx + Math.cos(a) * len, y2 = cy + Math.sin(a) * len;
    const dark = 12 + Math.random() * 22, grn = 46 + Math.random() * 70;
    const r = Math.round(dark * 0.55), gch = Math.round(grn), b = Math.round(dark * 0.75);
    const grad = g.createLinearGradient(cx, cy, x2, y2);
    grad.addColorStop(0, `rgba(${r},${Math.round(gch * 0.55)},${b},0.95)`);
    grad.addColorStop(0.7, `rgba(${r},${gch},${b},0.9)`);
    grad.addColorStop(1, `rgba(${Math.round(r + 10)},${Math.round(gch * 1.25)},${b},0.15)`);
    g.strokeStyle = grad;
    g.lineWidth = 0.9 + Math.random() * 1.5;
    g.beginPath();
    g.moveTo(cx + (Math.random() - 0.5) * 6, cy);
    g.quadraticCurveTo(cx + Math.cos(a) * len * 0.55 + (Math.random() - 0.5) * 8, cy + Math.sin(a) * len * 0.55, x2, y2);
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createTree() {
  const group = new THREE.Group();

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.09, 1.55, 10),
    new THREE.MeshStandardMaterial({ color: 0x33210f, roughness: 0.96 })
  );
  trunk.position.y = 0.78;
  trunk.castShadow = true;
  group.add(trunk);

  /* 连续的内芯：从底到顶一整根暗锥，层次之间永远不会透出背景 */
  const core = new THREE.Mesh(
    new THREE.ConeGeometry(0.6, 1.95, 14, 1),
    new THREE.MeshStandardMaterial({ color: 0x030704, roughness: 1 })
  );
  core.position.y = 1.42;
  group.add(core);

  const N = 13;
  const rings = [];
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1);
    rings.push({ y: 0.62 + t * 2.26, r: 0.95 * (1 - t) ** 0.8 + 0.08, t });
  }

  for (let i = 0; i < N; i++) {
    const ring = rings[i];
    const h = Math.min(1.05 * (1 - ring.t * 0.28), ring.r * 2.0 + 0.06);
    const back = new THREE.Mesh(
      new THREE.ConeGeometry(ring.r * 0.6, h, 12, 1),
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(0x040a06).lerp(new THREE.Color(0x0a1a10), ring.t),
        roughness: 1
      })
    );
    back.position.y = ring.y + h * 0.18;
    back.castShadow = true;
    group.add(back);
  }

  const cardGeo = new THREE.PlaneGeometry(1, 1);
  cardGeo.translate(0, 0.5, 0);
  const needleMat = new THREE.MeshStandardMaterial({
    map: needleTexture(),
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.88,
    metalness: 0.02
  });

  const perRing = [];
  let total = 0;
  for (let i = 0; i < N; i++) {
    const n = Math.max(26, Math.round(300 * (1 - rings[i].t * 0.5)));
    perRing.push(n);
    total += n * 2;
  }
  const cards = new THREE.InstancedMesh(cardGeo, needleMat, total);
  const dummy = new THREE.Object3D();
  let ci = 0;
  for (let i = 0; i < N; i++) {
    const ring = rings[i], n = perRing[i];
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + i * 0.55 + Math.random() * 0.1;
      const rr = ring.r * (0.42 + Math.random() * 0.64);
      const y = ring.y - 0.07 + Math.random() * 0.2;
      const w = (0.10 + Math.random() * 0.07) * (1 - ring.t * 0.2);
      const h = w * (1.7 + Math.random() * 0.5);
      for (let d = 0; d < 2; d++) {
        dummy.position.set(Math.cos(a) * rr, y, Math.sin(a) * rr);
        dummy.rotation.set(1.12 + Math.random() * 0.3, -a + (d * Math.PI) / 2, 0, 'YXZ');
        dummy.scale.set(w, h, 1);
        dummy.updateMatrix();
        cards.setMatrixAt(ci++, dummy.matrix);
      }
    }
  }
  cards.count = ci;
  cards.castShadow = true;
  cards.receiveShadow = true;
  group.add(cards);

  const glowTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const rad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    rad.addColorStop(0, 'rgba(255,240,196,1)');
    rad.addColorStop(0.35, 'rgba(255,198,116,0.5)');
    rad.addColorStop(1, 'rgba(255,170,80,0)');
    g.fillStyle = rad;
    g.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();

  const LightCount = 170;
  const lights = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.0125, 5, 4),
    new THREE.MeshBasicMaterial({ color: 0xfff2cc, toneMapped: false }),
    LightCount
  );
  for (let i = 0; i < LightCount; i++) {
    const t = i / LightCount;
    const y = 0.66 + t * 2.2;
    const k = (y - 0.62) / 2.34;
    const r = (0.95 * (1 - k) ** 0.8 + 0.1) * 0.92;
    const a = t * Math.PI * 2 * 7.4;
    dummy.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(0.85 + Math.random() * 0.5);
    dummy.updateMatrix();
    lights.setMatrixAt(i, dummy.matrix);
  }
  group.add(lights);

  const glows = new THREE.Group();
  for (let i = 0; i < 52; i++) {
    const t = i / 52;
    const y = 0.66 + t * 2.2;
    const k = (y - 0.62) / 2.34;
    const r = (0.95 * (1 - k) ** 0.8 + 0.1) * 0.98;
    const a = t * Math.PI * 2 * 7.4 + 0.3;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex, color: 0xffcf8a, transparent: true, opacity: 0.5,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    s.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
    s.scale.setScalar(0.2 + Math.random() * 0.1);
    glows.add(s);
  }
  group.add(glows);

  const ornColors = [0xd8382f, 0xe8b64c, 0xd9d6cf, 0xb8202a, 0xf0d08a];
  const ornCount = 40;
  const orns = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.046, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.18, metalness: 0.6 }),
    ornCount
  );
  for (let i = 0; i < ornCount; i++) {
    const t = Math.random() * 0.9;
    const y = 0.66 + t * 2.16;
    const k = (y - 0.62) / 2.34;
    const r = (0.95 * (1 - k) ** 0.8 + 0.1) * (0.86 + Math.random() * 0.12);
    const a = Math.random() * Math.PI * 2;
    dummy.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(0.9 + Math.random() * 0.5);
    dummy.updateMatrix();
    orns.setMatrixAt(i, dummy.matrix);
    orns.setColorAt(i, new THREE.Color(ornColors[i % ornColors.length]));
  }
  orns.castShadow = true;
  group.add(orns);

  const shape = new THREE.Shape();
  const spikes = 5, outer = 0.16, inner = 0.066;
  for (let i = 0; i < spikes * 2; i++) {
    const rr = i % 2 === 0 ? outer : inner;
    const a = (i / (spikes * 2)) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(a) * rr, y = Math.sin(a) * rr;
    if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
  }
  shape.closePath();
  const star = new THREE.Mesh(
    new THREE.ExtrudeGeometry(shape, { depth: 0.028, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.005, bevelSegments: 1 }),
    new THREE.MeshStandardMaterial({ color: 0xf3c96a, emissive: 0xffb347, emissiveIntensity: 1.15, roughness: 0.28, metalness: 0.7 })
  );
  star.position.y = 2.96;
  group.add(star);

  const starGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, color: 0xffd489, transparent: true, opacity: 0.8,
    blending: THREE.AdditiveBlending, depthWrite: false
  }));
  starGlow.position.y = 2.96;
  starGlow.scale.setScalar(0.95);
  group.add(starGlow);

  const pool = new THREE.Mesh(
    new THREE.CircleGeometry(1.15, 40),
    new THREE.MeshBasicMaterial({ map: glowTex, color: 0xffb877, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.012;
  group.add(pool);

  let t0 = 0;
  group.userData.update = (dt) => {
    t0 += dt;
    for (let i = 0; i < glows.children.length; i++) {
      glows.children[i].material.opacity = 0.4 + 0.22 * Math.sin(t0 * 1.7 + i * 0.63);
    }
    starGlow.material.opacity = 0.7 + 0.2 * Math.sin(t0 * 2.1);
    star.rotation.y = Math.sin(t0 * 0.5) * 0.14;
    pool.material.opacity = 0.24 + 0.07 * Math.sin(t0 * 1.1);
  };

  return group;
}
