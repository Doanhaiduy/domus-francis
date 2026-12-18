import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { LOT, MAIN_GATE, Y_GROUND, sm, sx, sz, type ColliderBox } from "./layout";
import { tryAttachGltfReplacement } from "./modelLoader";
import type { TourTextures } from "./textures";

export interface ExteriorFX {
  nightLights: THREE.Light[];
  emissiveBulbs: THREE.MeshStandardMaterial[];
  grottoGroup: THREE.Group;
  grottoLights: THREE.Light[];
  grottoCollider: ColliderBox;
}

function addShadowBlob(parent: THREE.Object3D, tex: THREE.Texture, w: number, d: number, y = 0.016) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, d),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.72, depthWrite: false })
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = y;
  parent.add(m);
}

/** Xe máy kiểu Việt Nam (có hỗ trợ thay tự động bằng /tour3d/models/motorbike.glb). */
export function buildMotorbike(color = "#1e293b", shadowTex?: THREE.Texture): THREE.Group {
  const g = new THREE.Group();
  const tireMat = new THREE.MeshStandardMaterial({ color: "#14181f", roughness: 0.85 });
  const rimMat = new THREE.MeshStandardMaterial({ color: "#cbd5e1", roughness: 0.25, metalness: 0.82 });
  const bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.3, metalness: 0.35 });
  const seatMat = new THREE.MeshStandardMaterial({ color: "#1e222b", roughness: 0.72 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: "#e2e8f0", roughness: 0.16, metalness: 0.92 });
  const headGlass = new THREE.MeshStandardMaterial({ color: "#fef9c3", emissive: "#fde047", emissiveIntensity: 0.15, roughness: 0.1 });
  const tailGlass = new THREE.MeshStandardMaterial({ color: "#dc2626", emissive: "#991b1b", emissiveIntensity: 0.25, roughness: 0.2 });

  if (shadowTex) addShadowBlob(g, shadowTex, 0.9, 1.85, 0.015);

  for (const zOff of [-0.56, 0.56]) {
    const wheelG = new THREE.Group();
    wheelG.position.set(0, 0.26, zOff);
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.052, 12, 24), tireMat);
    tire.rotation.y = Math.PI / 2;
    tire.castShadow = true;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.016, 8, 20), rimMat);
    rim.rotation.y = Math.PI / 2;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.08, 12), rimMat);
    hub.rotation.z = Math.PI / 2;
    wheelG.add(tire, rim, hub);
    for (let s = 0; s < 5; s++) {
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.3, 6), rimMat);
      spoke.rotation.x = (s * Math.PI) / 5;
      wheelG.add(spoke);
    }
    g.add(wheelG);
  }

  for (const sxOff of [-0.065, 0.065]) {
    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.016, 0.62, 10), chromeMat);
    fork.position.set(sxOff, 0.54, -0.47);
    fork.rotation.x = 0.26;
    g.add(fork);
  }
  const fender = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.12, 14, 1, false, -0.9, 1.8), bodyMat);
  fender.rotation.z = Math.PI / 2;
  fender.position.set(0, 0.28, -0.56);
  g.add(fender);

  const engine = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.22, 0.34, 3, 0.04), rimMat);
  engine.position.set(0, 0.34, 0.05);
  const bodyRear = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.24, 0.72, 4, 0.06), bodyMat);
  bodyRear.position.set(0, 0.56, 0.28);
  bodyRear.castShadow = true;
  const frontApron = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.46, 0.16, 4, 0.05), bodyMat);
  frontApron.position.set(0, 0.66, -0.37);
  frontApron.rotation.x = 0.24;
  frontApron.castShadow = true;

  const seat = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.1, 0.62, 4, 0.04), seatMat);
  seat.position.set(0, 0.71, 0.22);
  seat.rotation.x = -0.05;
  seat.castShadow = true;

  const headUnit = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.14, 0.18, 4, 0.04), bodyMat);
  headUnit.position.set(0, 0.96, -0.44);
  const headlight = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 10), headGlass);
  headlight.scale.set(1.2, 0.85, 0.6);
  headlight.position.set(0, 0.95, -0.52);
  const tailLight = new THREE.Mesh(new RoundedBoxGeometry(0.11, 0.07, 0.05, 2, 0.015), tailGlass);
  tailLight.position.set(0, 0.62, 0.64);

  const handleBar = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.62, 10), chromeMat);
  handleBar.rotation.z = Math.PI / 2;
  handleBar.position.set(0, 0.96, -0.42);
  for (const gx of [-0.28, 0.28]) {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.11, 10), seatMat);
    grip.rotation.z = Math.PI / 2;
    grip.position.set(gx, 0.96, -0.42);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.13, 6), chromeMat);
    stem.position.set(gx * 0.78, 1.03, -0.42);
    stem.rotation.z = gx < 0 ? 0.25 : -0.25;
    const mirror = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.018, 12), seatMat);
    mirror.rotation.x = Math.PI / 2;
    mirror.position.set(gx * 0.88, 1.1, -0.42);
    g.add(grip, stem, mirror);
  }

  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.045, 0.68, 12), chromeMat);
  exhaust.rotation.x = Math.PI / 2 - 0.12;
  exhaust.position.set(0.15, 0.32, 0.34);

  g.add(engine, bodyRear, frontApron, seat, headUnit, headlight, tailLight, handleBar, exhaust);
  tryAttachGltfReplacement(g, "motorbike", 1.08, Math.PI);
  return g;
}

function createLeafClusterGeo(radius: number, seed: number): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(radius, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const len = Math.hypot(x, y, z) || 1;
    const nx = x / len;
    const ny = y / len;
    const nz = z / len;
    const n =
      Math.sin(nx * 3.7 + seed * 1.9) * Math.cos(ny * 3.3 - seed * 1.1) +
      0.5 * Math.sin(nz * 4.5 + seed * 2.7);
    const disp = 0.86 + n * 0.19;
    pos.setXYZ(i, x * disp, y * disp * 0.84, z * disp);
  }
  geo.computeVertexNormals();
  return geo;
}

function buildTaperedTube(
  points: THREE.Vector3[],
  rStart: number,
  rEnd: number,
  mat: THREE.Material,
  tubularSegs = 8,
  radialSegs = 7
): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, tubularSegs, 1, radialSegs, false);
  const pos = geo.attributes.position;
  const ringCount = radialSegs + 1;
  const center = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    curve.getPointAt(t, center);
    const r = rStart + (rEnd - rStart) * t;
    for (let j = 0; j < ringCount; j++) {
      const idx = i * ringCount + j;
      v.fromBufferAttribute(pos, idx);
      v.sub(center).normalize().multiplyScalar(r).add(center);
      pos.setXYZ(idx, v.x, v.y, v.z);
    }
  }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function buildTree(
  scale = 1,
  trunkHeight = 2.1,
  shadowTex?: THREE.Texture,
  textures?: TourTextures,
  seed = 1
): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({
    color: "#6b503c",
    map: textures?.treeBark ?? null,
    bumpMap: textures?.treeBarkBump ?? null,
    bumpScale: 0.035,
    roughness: 0.94,
  });
  const leafPalette = ["#1f4e2a", "#2d6a38", "#3e8544", "#559e4c"];
  const leafMats = leafPalette.map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.86, flatShading: true })
  );

  if (shadowTex) addShadowBlob(g, shadowTex, 2.8 * scale, 2.8 * scale, 0.02);

  // Thân chính uốn cong nhẹ & thu nhỏ lên trên
  const bendX = Math.sin(seed * 2.1) * 0.16 * scale;
  const bendZ = Math.cos(seed * 1.7) * 0.14 * scale;
  const trunk = buildTaperedTube(
    [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(bendX * 0.5, trunkHeight * 0.45, bendZ * 0.5),
      new THREE.Vector3(bendX, trunkHeight, bendZ),
    ],
    0.2 * scale,
    0.095 * scale,
    trunkMat,
    8,
    7
  );
  g.add(trunk);

  // 4 nhánh phụ phân tỏa tự nhiên & cụm tán đa diện nhiều sắc độ xanh
  const foliageGroup = new THREE.Group();
  const branchCount = 4;
  for (let i = 0; i < branchCount; i++) {
    const a = (i * Math.PI * 2) / branchCount + seed * 0.7;
    const reach = (0.72 + (i % 2) * 0.22) * scale;
    const topY = trunkHeight + (0.65 + (i % 3) * 0.18) * scale;
    const tip = new THREE.Vector3(bendX + Math.cos(a) * reach, topY, bendZ + Math.sin(a) * reach);
    const branch = buildTaperedTube(
      [
        new THREE.Vector3(bendX * 0.85, trunkHeight * 0.78, bendZ * 0.85),
        new THREE.Vector3(bendX + Math.cos(a) * reach * 0.45, trunkHeight + 0.3 * scale, bendZ + Math.sin(a) * reach * 0.45),
        tip,
      ],
      0.08 * scale,
      0.03 * scale,
      trunkMat,
      6,
      6
    );
    foliageGroup.add(branch);

    const clGeo = createLeafClusterGeo((0.68 + (i % 2) * 0.14) * scale, seed + i * 3.1);
    const cl = new THREE.Mesh(clGeo, leafMats[i % 2 === 0 ? 0 : 1]);
    cl.position.copy(tip).add(new THREE.Vector3(0, 0.18 * scale, 0));
    cl.castShadow = true;
    cl.receiveShadow = true;
    foliageGroup.add(cl);
  }

  // Các cụm tán tầng giữa & ngọn sáng màu hơn
  const extraCrowns: [number, number, number, number, number][] = [
    [bendX, trunkHeight + 1.05 * scale, bendZ, 0.82 * scale, 2],
    [bendX + 0.32 * scale, trunkHeight + 1.24 * scale, bendZ - 0.2 * scale, 0.62 * scale, 3],
    [bendX - 0.35 * scale, trunkHeight + 0.92 * scale, bendZ + 0.28 * scale, 0.66 * scale, 2],
    [bendX + 0.18 * scale, trunkHeight + 0.56 * scale, bendZ + 0.42 * scale, 0.6 * scale, 1],
    [bendX - 0.22 * scale, trunkHeight + 1.32 * scale, bendZ - 0.14 * scale, 0.54 * scale, 3],
  ];
  extraCrowns.forEach(([x, y, z, r, mIdx], idx) => {
    const cr = new THREE.Mesh(createLeafClusterGeo(r, seed * 2.3 + idx * 1.7), leafMats[mIdx]);
    cr.position.set(x, y, z);
    cr.castShadow = true;
    cr.receiveShadow = true;
    foliageGroup.add(cr);
  });

  foliageGroup.rotation.y = (seed * 1.618) % (Math.PI * 2);
  g.add(foliageGroup);
  tryAttachGltfReplacement(g, "tree", trunkHeight + 1.65 * scale, (seed * 1.618) % (Math.PI * 2));
  return g;
}

/** Cây xoài cổ thụ tán rộng nhiều tầng bên sân trước phải (khớp khung đỏ ảnh thực tế). */
function buildMangoTree(shadowTex?: THREE.Texture, textures?: TourTextures): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({
    color: "#574131",
    map: textures?.treeBark ?? null,
    bumpMap: textures?.treeBarkBump ?? null,
    bumpScale: 0.045,
    roughness: 0.95,
  });
  const leafMats = ["#1d4726", "#2b6334", "#3d7f41", "#5a9c48"].map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, flatShading: true })
  );
  const mangoMat = new THREE.MeshStandardMaterial({ color: "#a3c93a", roughness: 0.42 });

  if (shadowTex) addShadowBlob(g, shadowTex, 4.6, 4.6, 0.02);

  // Thân chính to, hơi nghiêng & rễ bạnh nhẹ
  const mainTrunk = buildTaperedTube(
    [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.12, 1.35, -0.08),
      new THREE.Vector3(0.06, 2.85, -0.04),
    ],
    0.34,
    0.16,
    trunkMat,
    10,
    8
  );
  g.add(mainTrunk);

  const limbs: [number, number, number, number][] = [
    [0, 3.65, 0.95, 1.15],
    [1.15, 3.85, 0.4, 1.05],
    [-1.05, 3.75, 0.35, 1.1],
    [0.65, 3.95, -0.95, 1.0],
    [-0.7, 3.9, -0.85, 0.95],
  ];
  limbs.forEach(([tx, ty, tz, rad], idx) => {
    const branch = buildTaperedTube(
      [
        new THREE.Vector3(0.06, 2.35, -0.04),
        new THREE.Vector3(tx * 0.52, ty - 0.5, tz * 0.52),
        new THREE.Vector3(tx, ty, tz),
      ],
      0.13,
      0.045,
      trunkMat,
      7,
      6
    );
    g.add(branch);

    const lowerCrown = new THREE.Mesh(createLeafClusterGeo(rad * 0.85, 11 + idx * 2.1), leafMats[idx % 2]);
    lowerCrown.position.set(tx, ty + 0.15, tz);
    lowerCrown.castShadow = true;
    lowerCrown.receiveShadow = true;
    g.add(lowerCrown);

    const upperCrown = new THREE.Mesh(createLeafClusterGeo(rad * 0.72, 23 + idx * 1.9), leafMats[2]);
    upperCrown.position.set(tx * 0.78, ty + 0.65, tz * 0.78);
    upperCrown.castShadow = true;
    upperCrown.receiveShadow = true;
    g.add(upperCrown);

    // Điểm vài trái xoài nhỏ treo dưới tán
    const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), mangoMat);
    fruit.scale.set(0.82, 1.35, 0.82);
    fruit.position.set(tx * 0.85, ty - 0.35, tz * 0.85);
    g.add(fruit);
  });

  // Đỉnh tán xòe sáng màu
  for (const [cx, cy, cz, cr, mIdx] of [
    [0, 4.7, 0, 1.05, 2],
    [0.55, 4.95, 0.25, 0.78, 3],
    [-0.5, 4.88, -0.22, 0.8, 3],
    [0.15, 5.18, -0.1, 0.66, 3],
  ] as const) {
    const crMesh = new THREE.Mesh(createLeafClusterGeo(cr, 37 + cx * 5), leafMats[mIdx]);
    crMesh.position.set(cx, cy, cz);
    crMesh.castShadow = true;
    crMesh.receiveShadow = true;
    g.add(crMesh);
  }
  tryAttachGltfReplacement(g, "mango_tree", 6.2, 0.4);
  return g;
}

function buildPottedPlant(scale = 1, withFlowers = false): THREE.Group {
  const g = new THREE.Group();
  const potMat = new THREE.MeshStandardMaterial({ color: "#8c573c", roughness: 0.75 });
  const soilMat = new THREE.MeshStandardMaterial({ color: "#3e2723", roughness: 0.95 });
  const leafMat1 = new THREE.MeshStandardMaterial({ color: "#2d6a38", roughness: 0.84, flatShading: true });
  const leafMat2 = new THREE.MeshStandardMaterial({ color: "#438a46", roughness: 0.82, flatShading: true });

  const pts = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(0.15 * scale, 0),
    new THREE.Vector2(0.22 * scale, 0.32 * scale),
    new THREE.Vector2(0.24 * scale, 0.36 * scale),
    new THREE.Vector2(0.19 * scale, 0.36 * scale),
    new THREE.Vector2(0.18 * scale, 0.28 * scale),
  ];
  const pot = new THREE.Mesh(new THREE.LatheGeometry(pts, 18), potMat);
  pot.castShadow = true;
  const soil = new THREE.Mesh(new THREE.CircleGeometry(0.19 * scale, 14), soilMat);
  soil.rotation.x = -Math.PI / 2;
  soil.position.y = 0.3 * scale;
  g.add(pot, soil);

  for (let i = 0; i < 6; i++) {
    const ang = (i * Math.PI * 2) / 6;
    const leaf = new THREE.Mesh(createLeafClusterGeo(0.16 * scale, 5 + i * 1.4), i % 2 === 0 ? leafMat1 : leafMat2);
    leaf.position.set(Math.cos(ang) * 0.14 * scale, 0.44 * scale + (i % 2) * 0.07, Math.sin(ang) * 0.14 * scale);
    leaf.castShadow = true;
    g.add(leaf);
  }
  const topLeaf = new THREE.Mesh(createLeafClusterGeo(0.18 * scale, 14), leafMat2);
  topLeaf.position.set(0, 0.58 * scale, 0);
  g.add(topLeaf);

  if (withFlowers) {
    const flMat = new THREE.MeshStandardMaterial({ color: "#db5a7a", roughness: 0.6 });
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05;
      const fl = new THREE.Mesh(new THREE.DodecahedronGeometry(0.038 * scale, 0), flMat);
      fl.position.set(Math.cos(a) * 0.19 * scale, (0.48 + (i % 3) * 0.07) * scale, Math.sin(a) * 0.19 * scale);
      g.add(fl);
    }
  }
  return g;
}

export function buildJesusStatue(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({ color: "#cbd5e1", roughness: 0.5 });
  const robeMat = new THREE.MeshStandardMaterial({ color: "#f5f3ee", roughness: 0.42 });
  const cloakMat = new THREE.MeshStandardMaterial({ color: "#9e2a2b", roughness: 0.52 });
  const hairMat = new THREE.MeshStandardMaterial({ color: "#4a3222", roughness: 0.72 });
  const skinMat = new THREE.MeshStandardMaterial({ color: "#f1c7a6", roughness: 0.58 });
  const heartMat = new THREE.MeshStandardMaterial({ color: "#dc2626", emissive: "#b91c1c", emissiveIntensity: 0.25, roughness: 0.35 });

  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.13 * scale, 0.15 * scale, 0.05 * scale, 16), baseMat);
  ped.position.y = 0.025 * scale;
  const pts = [
    new THREE.Vector2(0.01, 0.05 * scale),
    new THREE.Vector2(0.13 * scale, 0.05 * scale),
    new THREE.Vector2(0.11 * scale, 0.3 * scale),
    new THREE.Vector2(0.095 * scale, 0.56 * scale),
    new THREE.Vector2(0.115 * scale, 0.72 * scale),
    new THREE.Vector2(0.045 * scale, 0.8 * scale),
    new THREE.Vector2(0.01, 0.82 * scale),
  ];
  const robe = new THREE.Mesh(new THREE.LatheGeometry(pts, 18), robeMat);
  robe.castShadow = true;

  // Áo choàng đỏ vắt chéo ngực & vai + Thánh Tâm nhỏ
  const cloak = new THREE.Mesh(new THREE.CylinderGeometry(0.112 * scale, 0.105 * scale, 0.36 * scale, 16, 1, false, 0.4, Math.PI * 1.45), cloakMat);
  cloak.position.y = 0.56 * scale;
  const heart = new THREE.Mesh(new THREE.SphereGeometry(0.024 * scale, 8, 8), heartMat);
  heart.position.set(0, 0.63 * scale, 0.1 * scale);

  // Hai cánh tay mở nhẹ
  for (const side of [-1, 1] as const) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.024 * scale, 0.022 * scale, 0.22 * scale, 8), robeMat);
    arm.position.set(side * 0.14 * scale, 0.63 * scale, 0.05 * scale);
    arm.rotation.z = side * 0.58;
    arm.rotation.x = -0.35;
    g.add(arm);
  }

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.068 * scale, 14, 12), skinMat);
  head.position.y = 0.88 * scale;
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.075 * scale, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.66), hairMat);
  hair.position.set(0, 0.89 * scale, -0.01 * scale);
  hair.rotation.x = -0.2;
  const beard = new THREE.Mesh(new THREE.ConeGeometry(0.036 * scale, 0.055 * scale, 8), hairMat);
  beard.rotation.x = Math.PI;
  beard.position.set(0, 0.82 * scale, 0.052 * scale);

  g.add(ped, robe, cloak, heart, head, hair, beard);
  tryAttachGltfReplacement(g, "jesus_statue", 0.95 * scale);
  return g;
}

export function buildMaryStatue(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const robeMat = new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.38 });
  const sashMat = new THREE.MeshStandardMaterial({ color: "#2d5ea8", roughness: 0.45 });
  const skinMat = new THREE.MeshStandardMaterial({ color: "#f1c7a6", roughness: 0.6 });

  const pts = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(0.15 * scale, 0),
    new THREE.Vector2(0.12 * scale, 0.25 * scale),
    new THREE.Vector2(0.095 * scale, 0.52 * scale),
    new THREE.Vector2(0.11 * scale, 0.66 * scale),
    new THREE.Vector2(0.045 * scale, 0.75 * scale),
    new THREE.Vector2(0.01, 0.77 * scale),
  ];
  const robe = new THREE.Mesh(new THREE.LatheGeometry(pts, 18), robeMat);
  robe.castShadow = true;
  const sash = new THREE.Mesh(new THREE.CylinderGeometry(0.098 * scale, 0.115 * scale, 0.28 * scale, 16), sashMat);
  sash.position.y = 0.45 * scale;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.068 * scale, 16, 14), skinMat);
  head.position.y = 0.82 * scale;
  const veil = new THREE.Mesh(new THREE.SphereGeometry(0.076 * scale, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.65), robeMat);
  veil.position.set(0, 0.83 * scale, 0.01 * scale);
  veil.rotation.x = 0.25;
  g.add(robe, sash, head, veil);
  tryAttachGltfReplacement(g, "mary_statue", 0.9 * scale);
  return g;
}

export function buildExterior(scene: THREE.Scene, colliders: ColliderBox[], textures: TourTextures): ExteriorFX {
  const nightLights: THREE.Light[] = [];
  const emissiveBulbs: THREE.MeshStandardMaterial[] = [];

  const registerBulb = (color: string, intensity = 0): THREE.MeshStandardMaterial => {
    const m = new THREE.MeshStandardMaterial({ color: "#fef3c7", emissive: color, emissiveIntensity: intensity, roughness: 0.25 });
    emissiveBulbs.push(m);
    return m;
  };

  // =========================================================================
  // 1. ĐÈN CỬA CHÍNH MẶT TIỀN
  // =========================================================================
  const frontBulbMat = registerBulb("#fef08a", 0.25);
  const fixture = new THREE.Mesh(new RoundedBoxGeometry(0.45, 0.1, 0.12, 2, 0.02), new THREE.MeshStandardMaterial({ color: "#cbd5e1", metalness: 0.6 }));
  fixture.position.set(sx(274), 2.74, sz(249) + 0.12);
  const frontBulb = new THREE.Mesh(new RoundedBoxGeometry(0.38, 0.06, 0.08, 2, 0.02), frontBulbMat);
  frontBulb.position.set(sx(274), 2.71, sz(249) + 0.15);
  scene.add(fixture, frontBulb);
  const frontLight = new THREE.PointLight("#fde68a", 0, 10, 1.5);
  frontLight.position.set(sx(274), 2.55, sz(249) + 0.6);
  scene.add(frontLight);
  nightLights.push(frontLight);

  // =========================================================================
  // 2. HANG ĐÁ GIÁNG SINH CHI TIẾT TỐI ĐA (KHỚP ẢNH THẬT hangda.jpg!)
  // =========================================================================
  const grotto = new THREE.Group();
  const gx = sx(226);
  const gz = sz(264);
  grotto.position.set(gx, 0.025, gz);
  addShadowBlob(grotto, textures.contactShadow, 2.0, 1.5, 0.016);

  const rockMat = new THREE.MeshStandardMaterial({ color: "#4f4c49", roughness: 0.92, metalness: 0.08 });
  const rockDark = new THREE.MeshStandardMaterial({ color: "#2d2c2b", roughness: 0.95, metalness: 0.12 });
  const rockInner = new THREE.MeshStandardMaterial({ color: "#b6966b", roughness: 0.88 });
  const mossMat = new THREE.MeshStandardMaterial({ color: "#365f18", roughness: 0.9 });
  const stepStoneMat = new THREE.MeshStandardMaterial({ color: "#686e73", roughness: 0.86 });
  const strawMat = new THREE.MeshStandardMaterial({ color: "#dfb13b", roughness: 0.9 });
  const tinselMat = new THREE.MeshStandardMaterial({ color: "#94a3b8", metalness: 0.72, roughness: 0.35 });
  const starGoldMat = registerBulb("#facc15", 0.75);

  // Phông đen rộng phía sau + khung chữ nhỏ treo tường bên phải (khớp hangda.jpg)
  const backdrop = new THREE.Mesh(
    new RoundedBoxGeometry(1.64, 1.88, 0.05, 2, 0.01),
    new THREE.MeshStandardMaterial({ color: "#14191f", roughness: 0.88 })
  );
  backdrop.position.set(0, 1.1, -0.52);
  grotto.add(backdrop);

  const smallPlaque = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.2, 0.025, 2, 0.008), new THREE.MeshStandardMaterial({ color: "#1e293b", roughness: 0.5 }));
  smallPlaque.position.set(1.04, 1.78, -0.52);
  grotto.add(smallPlaque);

  // Cành cây khô trang trí xòe lên từ đỉnh hang + Ngôi sao Giáng sinh kim tuyến vàng đuôi cong góc trên phải
  const dryTwigMat = new THREE.MeshStandardMaterial({ color: "#785a3a", roughness: 0.9 });
  for (const [angZ, len, xOff] of [
    [-0.55, 0.78, -0.2],
    [-0.22, 0.92, -0.05],
    [0.18, 0.88, 0.08],
    [0.52, 0.82, 0.24],
    [0.72, 0.98, 0.35],
  ] as const) {
    const twig = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.02, len, 6), dryTwigMat);
    twig.position.set(xOff, 1.56, -0.45);
    twig.rotation.z = angZ;
    grotto.add(twig);
  }
  // Ngôi sao 5 cánh & đuôi sao chổi kim tuyến vàng
  const starGroup = new THREE.Group();
  starGroup.position.set(0.56, 1.76, -0.44);
  for (let i = 0; i < 5; i++) {
    const ray = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.14, 5), starGoldMat);
    const a = (i * Math.PI * 2) / 5;
    ray.position.set(Math.sin(a) * 0.07, Math.cos(a) * 0.07, 0);
    ray.rotation.z = -a;
    starGroup.add(ray);
  }
  for (let t = 0; t < 6; t++) {
    const tailDot = new THREE.Mesh(new THREE.SphereGeometry(0.022 - t * 0.002, 6, 6), starGoldMat);
    tailDot.position.set(-0.08 - t * 0.07, -0.06 - t * 0.085, 0.01);
    starGroup.add(tailDot);
  }
  grotto.add(starGroup);

  // 5 bậc thang đá xếp trước hang (khớp hangda.jpg!)
  const grottoBase = new THREE.Mesh(new RoundedBoxGeometry(1.48, 0.44, 1.06, 3, 0.03), rockDark);
  grottoBase.position.set(0, 0.22, -0.06);
  grottoBase.castShadow = true;
  grottoBase.receiveShadow = true;
  grotto.add(grottoBase);

  for (let s = 0; s < 5; s++) {
    const sw = 0.88 - s * 0.02;
    const step = new THREE.Mesh(new RoundedBoxGeometry(sw, 0.078, 0.13, 2, 0.015), stepStoneMat);
    step.position.set(0, 0.04 + s * 0.082, 0.62 - s * 0.09);
    step.castShadow = true;
    step.receiveShadow = true;
    grotto.add(step);
  }
  // Bậc đá nhỏ bên phải cầu thang
  for (const [rx, ry, rz] of [
    [0.52, 0.08, 0.56],
    [0.58, 0.15, 0.48],
    [0.54, 0.22, 0.42],
  ]) {
    const sideRock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.08, 0), stepStoneMat);
    sideRock.scale.set(1.4, 0.6, 1.1);
    sideRock.position.set(rx, ry, rz);
    grotto.add(sideRock);
  }

  // Vỏ vòm hang đá đa diện sần sùi nhọn đỉnh + vòm đá vàng cát bên trong
  const archRocks: [number, number, number, number, number, number][] = [
    [-0.56, 0.62, -0.06, 0.28, 1.1, 1.2],
    [0.56, 0.62, -0.06, 0.28, 1.1, 1.2],
    [-0.44, 0.96, -0.1, 0.25, 1.0, 1.1],
    [0.44, 0.96, -0.1, 0.25, 1.0, 1.1],
    [-0.25, 1.24, -0.14, 0.22, 1.0, 1.0],
    [0.25, 1.24, -0.14, 0.22, 1.0, 1.0],
    [0, 1.4, -0.16, 0.26, 1.2, 0.95],
    [-0.2, 0.9, -0.4, 0.36, 1.1, 1.3],
    [0.2, 0.9, -0.4, 0.36, 1.1, 1.3],
    [0, 1.15, -0.4, 0.42, 1.1, 1.1],
  ];
  archRocks.forEach(([rx, ry, rz, rr, sxS, syS], idx) => {
    const rMesh = new THREE.Mesh(new THREE.DodecahedronGeometry(rr, 1), idx % 2 === 0 ? rockDark : rockMat);
    rMesh.scale.set(sxS, syS, 0.85);
    rMesh.position.set(rx, ry, rz);
    rMesh.rotation.set(idx * 0.4, idx * 0.7, idx * 0.3);
    rMesh.castShadow = true;
    rMesh.receiveShadow = true;
    grotto.add(rMesh);
  });

  // Vòm hang trong màu đá vàng + phông ảnh lòng Hang đá Giáng sinh thật rọi sáng ấm
  const innerDome = new THREE.Mesh(new THREE.SphereGeometry(0.46, 14, 12, 0, Math.PI, 0, Math.PI * 0.8), rockInner);
  innerDome.scale.set(1.05, 1.35, 0.68);
  innerDome.position.set(0, 0.82, -0.28);
  const grottoBackPhoto = new THREE.Mesh(
    new THREE.PlaneGeometry(0.92, 1.16),
    new THREE.MeshStandardMaterial({
      map: textures.grottoInterior,
      emissiveMap: textures.grottoInterior,
      emissive: new THREE.Color("#fff4d6"),
      emissiveIntensity: 0.55,
      roughness: 0.68,
    })
  );
  grottoBackPhoto.position.set(0, 0.96, -0.2);
  grotto.add(innerDome, grottoBackPhoto);

  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const ang = t * Math.PI;
    const tx = Math.cos(ang) * 0.52;
    const ty = 0.52 + Math.sin(ang) * 0.78;
    const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(0.055, 0), tinselMat);
    puff.position.set(tx, ty, 0.14);
    grotto.add(puff);
  }

  // Rơm vàng + mảng rêu xanh bên trong hang
  const strawBed = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.52, 0.06, 16), strawMat);
  strawBed.scale.set(1.05, 1, 0.68);
  strawBed.position.set(0, 0.47, -0.04);
  const mossBed = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), mossMat);
  mossBed.scale.set(1.2, 0.35, 0.85);
  mossBed.position.set(0, 0.5, -0.02);
  grotto.add(strawBed, mossBed);

  // Máng cỏ Chúa Hài Đồng, Đức Mẹ bên trái, Thánh Giuse bên phải, Chiên/Bò nhỏ
  const babyMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.075, 6, 8), new THREE.MeshStandardMaterial({ color: "#fef3c7", roughness: 0.5 }));
  babyMesh.rotation.z = Math.PI / 2;
  babyMesh.position.set(0, 0.55, 0.01);
  grotto.add(babyMesh);

  const mary = buildMaryStatue(0.32);
  mary.position.set(-0.22, 0.48, 0.02);
  mary.rotation.y = 0.35;
  grotto.add(mary);

  const josephG = new THREE.Group();
  josephG.position.set(0.24, 0.48, -0.02);
  josephG.rotation.y = -0.35;
  const jRobe = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.068, 0.28, 12), new THREE.MeshStandardMaterial({ color: "#9a5b32", roughness: 0.65 }));
  jRobe.position.y = 0.14;
  const jHead = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 10), new THREE.MeshStandardMaterial({ color: "#f1c7a6", roughness: 0.6 }));
  jHead.position.y = 0.31;
  const jStaff = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.34, 6), dryTwigMat);
  jStaff.position.set(0.055, 0.17, 0.02);
  josephG.add(jRobe, jHead, jStaff);
  grotto.add(josephG);

  const sheepMat = new THREE.MeshStandardMaterial({ color: "#f1f5f9", roughness: 0.78 });
  for (const [sxO, szO] of [
    [-0.36, 0.08],
    [0.36, 0.07],
    [-0.12, 0.16],
  ]) {
    const sheep = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), sheepMat);
    sheep.scale.set(1.3, 0.85, 0.9);
    sheep.position.set(sxO, 0.52, szO);
    grotto.add(sheep);
  }
  const purpleFlMat = new THREE.MeshStandardMaterial({ color: "#7c3aed", roughness: 0.65 });
  const redFlMat = new THREE.MeshStandardMaterial({ color: "#dc2626", roughness: 0.65 });
  for (let i = 0; i < 6; i++) {
    const fl = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), i % 2 === 0 ? purpleFlMat : redFlMat);
    fl.position.set(-0.18 + i * 0.072, 0.52, -0.18 + (i % 2) * 0.06);
    grotto.add(fl);
  }

  // Đèn rọi vàng trong hang + Thanh đèn LED xanh lá trên đỉnh + Bóng đèn nháy xanh dương/lá
  const caveBulb = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 10), registerBulb("#fde047", 1.1));
  caveBulb.position.set(0, 1.14, -0.05);
  const greenBar = new THREE.Mesh(new RoundedBoxGeometry(0.14, 0.045, 0.05, 2, 0.01), registerBulb("#22c55e", 1.25));
  greenBar.position.set(0.24, 1.98, -0.45);
  grotto.add(caveBulb, greenBar);

  const blueDotMat = registerBulb("#3b82f6", 0.9);
  const greenDotMat = registerBulb("#22c55e", 0.9);
  for (const [bx, by, bz, isBlue] of [
    [-0.32, 1.62, -0.42, true],
    [-0.14, 1.48, -0.32, true],
    [0.06, 1.68, -0.42, false],
    [0.28, 1.54, -0.36, false],
    [0.44, 1.4, -0.28, false],
    [-0.25, 1.32, 0.1, true],
    [0.25, 1.32, 0.1, false],
  ] as const) {
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), isBlue ? blueDotMat : greenDotMat);
    dot.position.set(bx, by, bz);
    grotto.add(dot);
  }

  const grottoLight = new THREE.PointLight("#fbbf24", 0.95, 7.5, 1.5);
  grottoLight.position.set(gx, 1.12, gz + 0.35);
  const grottoTopLight = new THREE.PointLight("#22c55e", 0.45, 5.5, 1.5);
  grottoTopLight.position.set(gx + 0.15, 1.92, gz + 0.15);
  scene.add(grottoLight, grottoTopLight);
  scene.add(grotto);
  const grottoLights: THREE.Light[] = [grottoLight, grottoTopLight];
  const grottoCollider: ColliderBox = { minX: gx - 0.78, maxX: gx + 0.78, minZ: gz - 0.56, maxZ: gz + 0.66, minY: 0, maxY: 2.0 };

  // Chậu cây lá xanh đặt ngay bên phải hang đá (khớp hangda.jpg!)
  const potGrotto = buildPottedPlant(0.95, false);
  potGrotto.position.set(sx(247), 0.025, sz(264));
  scene.add(potGrotto);

  // =========================================================================
  // 3. BỆ ĐÁ + 3 THÙNG XỐP + NẮP GIẾNG TRƯỚC NHÀ XE + BỤI CHUỐI + CÂY XOÀI
  // =========================================================================
  const stoneMat = new THREE.MeshStandardMaterial({ color: "#78716c", roughness: 0.85 });
  const rawConcrete = new THREE.MeshStandardMaterial({ color: "#8f8b84", bumpMap: textures.concreteBump, bumpScale: 0.02, roughness: 0.9 });

  // Bệ chậu đá tròn đặt trong bồn đất mép phải dốc (khớp Trước sân nhà.jpg)
  const basinPts = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(0.36, 0),
    new THREE.Vector2(0.32, 0.12),
    new THREE.Vector2(0.18, 0.22),
    new THREE.Vector2(0.18, 0.52),
    new THREE.Vector2(0.54, 0.64),
    new THREE.Vector2(0.54, 0.72),
    new THREE.Vector2(0.2, 0.72),
    new THREE.Vector2(0.2, 0.86),
    new THREE.Vector2(0.01, 0.86),
  ];
  const basin = new THREE.Mesh(new THREE.LatheGeometry(basinPts, 24), stoneMat);
  basin.position.set(sx(288), 0.12, sz(378));
  basin.castShadow = true;
  scene.add(basin);
  colliders.push({ minX: sx(288) - 0.56, maxX: sx(288) + 0.56, minZ: sz(378) - 0.56, maxZ: sz(378) + 0.56, minY: 0, maxY: 1.1 });

  // 3 thùng xốp trên nền đá lát trước bồn đất phải (1 vàng sát dốc + 2 trắng xám cũ)
  for (const [bx, bz, bw, bd, bh, col] of [
    [sx(264), sz(342), 0.52, 0.38, 0.36, "#eab308"],
    [sx(288), sz(341), 0.44, 0.34, 0.32, "#dbe2e8"],
    [sx(301), sz(340), 0.42, 0.34, 0.31, "#cbd5e1"],
  ] as const) {
    const fBox = new THREE.Mesh(new RoundedBoxGeometry(bw, bh, bd, 2, 0.02), new THREE.MeshStandardMaterial({ color: col, roughness: 0.75 }));
    fBox.position.set(bx, bh / 2 + 0.02, bz);
    fBox.castShadow = true;
    scene.add(fBox);
    colliders.push({ minX: bx - bw / 2, maxX: bx + bw / 2, minZ: bz - bd / 2, maxZ: bz + bd / 2, minY: 0, maxY: bh + 0.05 });
  }

  // Nắp giếng bê tông tròn lớn trước cửa Nhà để xe (sx(138), sz(296) — khớp ảnh thực tế!)
  const wellGroup = new THREE.Group();
  wellGroup.position.set(sx(138), 0, sz(296));
  const wellBase = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.06, 0.18, 24), rawConcrete);
  wellBase.position.y = 0.09;
  wellBase.castShadow = true;
  wellBase.receiveShadow = true;
  const wellLid = new THREE.Mesh(new THREE.CylinderGeometry(0.98, 0.98, 0.1, 24), new THREE.MeshStandardMaterial({ color: "#6e6b65", bumpMap: textures.concreteBump, bumpScale: 0.02, roughness: 0.92 }));
  wellLid.position.y = 0.22;
  wellLid.castShadow = true;
  wellLid.receiveShadow = true;
  const wellHatch = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.25, 0.04, 16), new THREE.MeshStandardMaterial({ color: "#57534e", roughness: 0.9 }));
  wellHatch.position.y = 0.285;
  const wellHandle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, 0.02), new THREE.MeshStandardMaterial({ color: "#334155", metalness: 0.6 }));
  wellHandle.position.y = 0.315;
  wellGroup.add(wellBase, wellLid, wellHatch, wellHandle);
  scene.add(wellGroup);
  colliders.push({ minX: sx(138) - 1.0, maxX: sx(138) + 1.0, minZ: sz(296) - 1.0, maxZ: sz(296) + 1.0, minY: 0, maxY: 0.45 });

  // Đôn bê tông nhỏ kê sát mép trái mặt tiền Nhà xe
  const sidePlinth = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.22, 0.42, 2, 0.02), rawConcrete);
  sidePlinth.position.set(sx(120), 0.11, sz(256));
  sidePlinth.castShadow = true;
  scene.add(sidePlinth);

  // Bụi chuối nhiều cây rậm rạp góc Tây-Nam (trong góc B40 + ngoài vườn B40)
  const buildBananaClump = (cx: number, cz: number) => {
    const g = new THREE.Group();
    g.position.set(cx, 0, cz);
    const stemMat = new THREE.MeshStandardMaterial({ color: "#4d6b3c", roughness: 0.85 });
    const leafMat = new THREE.MeshStandardMaterial({ color: "#3b7d31", roughness: 0.72, side: THREE.DoubleSide });
    const clumpSpecs: [number, number, number, number][] = [
      [0, 0, 2.75, 0.2],
      [0.52, -0.34, 2.45, 1.5],
      [0.44, 0.42, 2.2, 2.9],
      [-0.22, -0.44, 2.0, 4.1],
      [0.14, 0.54, 1.78, 5.2],
    ];
    for (const [ox, oz, h, rotY] of clumpSpecs) {
      const stemGroup = new THREE.Group();
      stemGroup.position.set(ox, 0, oz);
      const st = buildTaperedTube(
        [new THREE.Vector3(0, 0, 0), new THREE.Vector3(ox * 0.05, h * 0.55, oz * 0.05), new THREE.Vector3(ox * 0.1, h, oz * 0.1)],
        0.11,
        0.065,
        stemMat,
        6,
        6
      );
      stemGroup.add(st);
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI * 2) / 6 + ox;
        // Lá chuối chia 2 đốt uốn võng tự nhiên thay vì khối phẳng
        const leafBase = new THREE.Mesh(new RoundedBoxGeometry(0.38, 0.015, 0.78, 2, 0.006), leafMat);
        leafBase.position.set(Math.cos(a) * 0.38, h + 0.14, Math.sin(a) * 0.38);
        leafBase.rotation.y = -a + Math.PI / 2;
        leafBase.rotation.x = 0.2;
        const leafTip = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.015, 0.65, 2, 0.006), leafMat);
        leafTip.position.set(Math.cos(a) * 0.94, h - 0.12, Math.sin(a) * 0.94);
        leafTip.rotation.y = -a + Math.PI / 2;
        leafTip.rotation.x = 0.72;
        leafBase.castShadow = true;
        leafTip.castShadow = true;
        stemGroup.add(leafBase, leafTip);
      }
      tryAttachGltfReplacement(stemGroup, "banana_clump", h, rotY);
      g.add(stemGroup);
    }
    scene.add(g);
  };
  buildBananaClump(sx(64), sz(308));
  buildBananaClump(sx(30), sz(352));
  colliders.push({ minX: sx(54), maxX: sx(78), minZ: sz(296), maxZ: sz(320), minY: 0, maxY: 2.5 });

  // Chồng gạch lát xám xếp thẳng cạnh bụi chuối & rào B40 (khớp bụi chuối.jpg)
  const tileStackMat = new THREE.MeshStandardMaterial({ color: "#cbd5e1", roughness: 0.78 });
  for (let i = 0; i < 10; i++) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.035, 0.24), tileStackMat);
    slab.position.set(sx(74), 0.02 + i * 0.04, sz(342));
    slab.rotation.y = 0.12;
    slab.castShadow = true;
    scene.add(slab);
  }
  colliders.push({ minX: sx(74) - 0.22, maxX: sx(74) + 0.22, minZ: sz(342) - 0.16, maxZ: sz(342) + 0.16, minY: 0, maxY: 0.5 });

  // Khung sắt và xe nâng tay màu cam gọn cuối lối đi sân trái (khớp sân bên trái.jpg)
  const leftFrameMat = new THREE.MeshStandardMaterial({ color: "#334155", metalness: 0.55, roughness: 0.45 });
  const jackMat = new THREE.MeshStandardMaterial({ color: "#d94e34", roughness: 0.48 });
  for (const [fx, fz] of [
    [sx(62), sz(124)],
    [sx(72), sz(124)],
    [sx(62), sz(138)],
    [sx(72), sz(138)],
  ]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.28, 0.03), leftFrameMat);
    leg.position.set(fx, 0.64, fz);
    scene.add(leg);
  }
  for (const barZ of [sz(124), sz(138)]) {
    const topB = new THREE.Mesh(new THREE.BoxGeometry(sm(10), 0.03, 0.03), leftFrameMat);
    topB.position.set(sx(67), 1.28, barZ);
    scene.add(topB);
  }
  const jackBody = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.34, 0.22, 2, 0.02), jackMat);
  jackBody.position.set(sx(66), 0.2, sz(113));
  const jackHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 0.85, 8), jackMat);
  jackHandle.position.set(sx(66), 0.72, sz(113));
  for (const forkX of [-0.11, 0.11]) {
    const fork = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.75), jackMat);
    fork.position.set(sx(66) + forkX, 0.05, sz(121));
    scene.add(fork);
  }
  scene.add(jackBody, jackHandle);
  colliders.push({ minX: sx(58), maxX: sx(76), minZ: sz(108), maxZ: sz(142), minY: 0, maxY: 1.3 });

  // Cây cau thân cong mảnh & bụi cau cảnh thấp dọc bồn đất phải + ngoài vườn B40 trái
  const buildPalmTree = (px: number, pz: number, height = 4.6, seed = 1) => {
    const g = new THREE.Group();
    g.position.set(px, 0, pz);
    const trunkMat = new THREE.MeshStandardMaterial({ color: "#78716c", map: textures.treeBark, roughness: 0.9 });
    const bend = Math.sin(seed * 1.9) * 0.22;
    const trunk = buildTaperedTube(
      [new THREE.Vector3(0, 0, 0), new THREE.Vector3(bend * 0.6, height * 0.5, 0.08), new THREE.Vector3(bend, height, 0)],
      0.095,
      0.05,
      trunkMat,
      8,
      7
    );
    const crownMat = new THREE.MeshStandardMaterial({ color: "#3b7a34", roughness: 0.78, flatShading: true });
    g.add(trunk);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI * 2) / 8 + seed * 0.3;
      const frondA = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.02, 0.85, 2, 0.008), crownMat);
      frondA.position.set(bend + Math.cos(a) * 0.42, height + 0.05, Math.sin(a) * 0.42);
      frondA.rotation.y = -a + Math.PI / 2;
      frondA.rotation.x = 0.22;
      const frondB = new THREE.Mesh(new RoundedBoxGeometry(0.18, 0.018, 0.72, 2, 0.008), crownMat);
      frondB.position.set(bend + Math.cos(a) * 1.02, height - 0.32, Math.sin(a) * 1.02);
      frondB.rotation.y = -a + Math.PI / 2;
      frondB.rotation.x = 0.78;
      frondA.castShadow = true;
      frondB.castShadow = true;
      g.add(frondA, frondB);
    }
    const palmModel = height >= 4.5 ? "coconut_palm" : "palm_tree";
    tryAttachGltfReplacement(g, palmModel, height + 0.55, seed * 1.1);
    scene.add(g);
  };
  for (const [idx, [px, pz, ph]] of (
    [
      [sx(328), sz(418), 4.6],
      [sx(322), sz(474), 5.0],
      [sx(144), sz(448), 3.6],
      [sx(118), sz(410), 4.2],
    ] as const
  ).entries()) {
    buildPalmTree(px, pz, ph, idx + 1);
    if (px > sx(160)) {
      colliders.push({ minX: px - 0.15, maxX: px + 0.15, minZ: pz - 0.15, maxZ: pz + 0.15, minY: 0, maxY: 2.5 });
    }
  }

  // 4 bụi cau cảnh lá xòe thấp quanh bệ đá trong bồn đất phải (khớp Trước sân nhà.jpg)
  const lowPalmMat = new THREE.MeshStandardMaterial({ color: "#2d6a38", roughness: 0.75, flatShading: true });
  for (const [lpx, lpz, sc] of [
    [sx(276), sz(408), 0.9],
    [sx(306), sz(400), 1.05],
    [sx(336), sz(372), 0.95],
    [sx(298), sz(448), 1.15],
  ] as const) {
    const lp = new THREE.Group();
    lp.position.set(lpx, 0.12, lpz);
    for (let i = 0; i < 7; i++) {
      const a = (i * Math.PI * 2) / 7;
      const frond = new THREE.Mesh(new RoundedBoxGeometry(0.18 * sc, 0.018, 0.78 * sc, 2, 0.006), lowPalmMat);
      frond.position.set(Math.cos(a) * 0.34 * sc, 0.42 * sc + (i % 2) * 0.14, Math.sin(a) * 0.34 * sc);
      frond.rotation.y = -a + Math.PI / 2;
      frond.rotation.x = 0.48;
      frond.castShadow = true;
      lp.add(frond);
    }
    scene.add(lp);
  }

  // CÂY XOÀI TO ĐẶT TẠI GÓC GIAO MÁI HIÊN & TƯỜNG MÉP PHẢI SÂN TRƯỚC
  const mangoTree = buildMangoTree(textures.contactShadow, textures);
  mangoTree.position.set(sx(348), 0, sz(318));
  scene.add(mangoTree);
  colliders.push({ minX: sx(348) - 0.34, maxX: sx(348) + 0.34, minZ: sz(318) - 0.34, maxZ: sz(318) + 0.34, minY: 0, maxY: 2.8 });

  // BỘ BÀN GÓC HIÊN TRƯỚC + 2 GHẾ ĐẨU ĐẶT TRÊN GẠCH BÔNG ngay cạnh bức tường họa tiết Thánh Giá
  const porchTableMat = new THREE.MeshStandardMaterial({ map: textures.woodDoor, roughness: 0.5 });
  const porchTableSteel = new THREE.MeshStandardMaterial({ color: "#334155", metalness: 0.55, roughness: 0.42 });
  const pTblX = sx(350);
  const pTblZ = sz(262);
  const pTblTop = new THREE.Mesh(new RoundedBoxGeometry(1.24, 0.04, 0.72, 2, 0.012), porchTableMat);
  pTblTop.position.set(pTblX, 0.75, pTblZ);
  pTblTop.castShadow = true;
  pTblTop.receiveShadow = true;
  scene.add(pTblTop);
  for (const [lx, lz] of [
    [-0.56, -0.3],
    [0.56, -0.3],
    [-0.56, 0.3],
    [0.56, 0.3],
  ]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.73, 8), porchTableSteel);
    leg.position.set(pTblX + lx, 0.39, pTblZ + lz);
    scene.add(leg);
  }
  for (const sxOff of [-0.32, 0.32]) {
    const stoolTop = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.035, 12), porchTableSteel);
    stoolTop.position.set(pTblX + sxOff, 0.48, pTblZ + 0.52);
    const stoolStem = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 0.45, 8), porchTableSteel);
    stoolStem.position.set(pTblX + sxOff, 0.25, pTblZ + 0.52);
    scene.add(stoolTop, stoolStem);
  }
  colliders.push({ minX: pTblX - 0.65, maxX: pTblX + 0.65, minZ: pTblZ - 0.38, maxZ: pTblZ + 0.56, minY: 0, maxY: 0.9 });

  // Cây cổ thụ thân to cạnh mái hiên phải (khớp ben phai nha truoc cong.jpg) + thau inox sát tường đá phải
  const bigTree = buildTree(1.48, 2.9, textures.contactShadow, textures, 9.2);
  bigTree.position.set(sx(536), 0, sz(308));
  scene.add(bigTree);
  colliders.push({ minX: sx(536) - 0.34, maxX: sx(536) + 0.34, minZ: sz(308) - 0.34, maxZ: sz(308) + 0.34, minY: 0, maxY: 2.5 });

  const basinSteel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.26, 0.2, 0.12, 16),
    new THREE.MeshStandardMaterial({ color: "#cbd5e1", metalness: 0.72, roughness: 0.25 })
  );
  basinSteel.position.set(sx(652), 0.08, sz(268));
  scene.add(basinSteel);

  // Hàng cây xanh ngoài rào B40 trái & sân phải (sân sau không có cây cối, sân trái thông thoáng)
  const treeCoords: [number, number, number][] = [
    [sx(55), sz(480), 1.15],
    [sx(128), sz(445), 1.05],
    [sx(40), sz(390), 1.05],
    [sx(36), sz(218), 1.2],
    [sx(630), sz(185), 0.95],
    [LOT.minX - 2.6, LOT.maxZ + 1.2, 1.15],
    [LOT.maxX + 2.6, LOT.maxZ + 1.2, 1.15],
  ];
  treeCoords.forEach(([tx, tz, sc], idx) => {
    const t = buildTree(sc, 1.85 * sc, textures.contactShadow, textures, idx + 2.4);
    t.position.set(tx, 0, tz);
    scene.add(t);
    if (tx > LOT.minX && tx < LOT.maxX && tz > LOT.minZ && tz < LOT.maxZ) {
      colliders.push({ minX: tx - 0.25, maxX: tx + 0.25, minZ: tz - 0.25, maxZ: tz + 0.25, minY: 0, maxY: 2.2 });
    }
  });

  const plantCoords: [number, number, number, boolean][] = [
    [MAIN_GATE.centerX - 2.2, sz(492), 0.95, true],
    [MAIN_GATE.centerX + 2.2, sz(492), 0.95, true],
    [sx(505), sz(145), 0.85, true],
  ];
  for (const [px, pz, sc, fl] of plantCoords) {
    const p = buildPottedPlant(sc, fl);
    p.position.set(px, 0, pz);
    scene.add(p);
  }

  // Giàn phơi đồ inox 2 thanh đặt bên SÂN PHẢI (bên sân trái để trống hoàn toàn)
  const poleMat = new THREE.MeshStandardMaterial({ color: "#94a3b8", metalness: 0.72, roughness: 0.25 });
  const rackZ1 = sz(140);
  const rackZ2 = sz(264);
  for (const [rx, shirtColors] of [
    [sx(530), ["#2c5282", "#e2e8f0", "#334155", "#5a7ea8", "#1e293b", "#94a3b8"]],
    [sx(570), ["#0f172a", "#cbd5e1", "#1e40af", "#64748b", "#334155", "#e2e8f0"]],
  ] as const) {
    for (const pz of [rackZ1, rackZ2]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 1.85, 10), poleMat);
      post.position.set(rx, 0.925, pz);
      post.castShadow = true;
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.05, 12), poleMat);
      base.position.set(rx, 0.025, pz);
      scene.add(post, base);
    }
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, rackZ2 - rackZ1 + 0.16, 8), poleMat);
    bar.rotation.x = Math.PI / 2;
    bar.position.set(rx, 1.82, (rackZ1 + rackZ2) / 2);
    scene.add(bar);
    shirtColors.forEach((col, i) => {
      const cloth = new THREE.Mesh(new RoundedBoxGeometry(0.04, 0.56, 0.36, 2, 0.01), new THREE.MeshStandardMaterial({ color: col, roughness: 0.88 }));
      cloth.position.set(rx, 1.5, rackZ1 + 0.65 + i * 0.95);
      cloth.castShadow = true;
      scene.add(cloth);
    });
  }
  colliders.push({ minX: sx(524), maxX: sx(576), minZ: rackZ1 - 0.15, maxZ: rackZ2 + 0.15, minY: 0, maxY: 1.9 });

  // Sào phơi đồ ngoài sân sau (sân sau.jpg)
  const backLine = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, sm(200), 6), poleMat);
  backLine.rotation.z = Math.PI / 2;
  backLine.position.set(sx(270), 1.95, sz(36));
  scene.add(backLine);
  ["#1e293b", "#f8fafc", "#1d4ed8", "#111827", "#475569"].forEach((col, i) => {
    const cMesh = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.54, 0.035, 2, 0.01), new THREE.MeshStandardMaterial({ color: col, roughness: 0.85 }));
    cMesh.position.set(sx(200 + i * 32), 1.66, sz(36));
    scene.add(cMesh);
  });

  // Cột điện đôi phía Tây-Nam bên ngoài hàng rào (truoccong2.jpg)
  for (const px of [sx(86), sx(108)]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 7.6, 10), rawConcrete);
    pole.position.set(px, 3.8, LOT.maxZ + 2.4);
    scene.add(pole);
  }
  const crossArm = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 0.08), rawConcrete);
  crossArm.position.set(sx(97), 7.2, LOT.maxZ + 2.4);
  scene.add(crossArm);

  // =========================================================================
  // 6. BỒN TIỂU NGOÀI GẮN TƯỜNG TIỀN SẢNH WC NGOÀI (KHỚP 01:13!) & ĐÈN WC
  // =========================================================================
  const ceramicMat = new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.16 });
  const uPts = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(0.11, 0.08),
    new THREE.Vector2(0.18, 0.26),
    new THREE.Vector2(0.16, 0.52),
    new THREE.Vector2(0.12, 0.52),
    new THREE.Vector2(0.12, 0.24),
    new THREE.Vector2(0.01, 0.16),
  ];
  const urinal = new THREE.Mesh(new THREE.LatheGeometry(uPts, 16), ceramicMat);
  urinal.position.set(sx(651), 0.62, sz(112));
  scene.add(urinal);

  const wcBulbMat = registerBulb("#fef9c3", 0.25);
  const wcBulb = new THREE.Mesh(new RoundedBoxGeometry(0.55, 0.05, 0.08, 2, 0.015), wcBulbMat);
  wcBulb.position.set(sx(580), 2.55, sz(102));
  scene.add(wcBulb);
  const wcLight = new THREE.PointLight("#fef3c7", 0, 10, 1.5);
  wcLight.position.set(sx(580), 2.45, sz(108));
  scene.add(wcLight);
  nightLights.push(wcLight);

  return { nightLights, emissiveBulbs, grottoGroup: grotto, grottoLights, grottoCollider };
}
