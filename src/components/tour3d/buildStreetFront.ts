import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { buildMotorbike } from "./buildExterior";
import { GATE_ELEVATION, LOT, MAIN_GATE, type ColliderBox } from "./layout";
import type { TourTextures } from "./textures";

function makeSignTexture(
  textures: TourTextures,
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  textures.all.push(tex);
  return tex;
}

function addColliderBox(colliders: ColliderBox[], x: number, z: number, halfW: number, halfD: number, minY: number, maxY: number) {
  colliders.push({
    minX: x - halfW,
    maxX: x + halfW,
    minZ: z - halfD,
    maxZ: z + halfD,
    minY,
    maxY,
  });
}

function buildStreetTree(x: number, y: number, z: number, height: number, spread: number, seed = 1): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const trunkMat = new THREE.MeshStandardMaterial({ color: "#5c4534", roughness: 0.92 });
  const leafColors = ["#1e4b27", "#2d6a38", "#3f7d42", "#4e8f48"];
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, height * 0.58, 9), trunkMat);
  trunk.position.y = height * 0.29;
  trunk.castShadow = true;
  g.add(trunk);

  const offsets: [number, number, number, number][] = [
    [0, height * 0.72, 0, spread * 0.92],
    [-spread * 0.58, height * 0.65, spread * 0.22, spread * 0.72],
    [spread * 0.62, height * 0.66, -spread * 0.25, spread * 0.68],
    [spread * 0.25, height * 0.82, spread * 0.3, spread * 0.62],
    [-spread * 0.3, height * 0.78, -spread * 0.35, spread * 0.6],
  ];
  offsets.forEach(([ox, oy, oz, rad], idx) => {
    const m = new THREE.Mesh(
      new THREE.DodecahedronGeometry(rad, 1),
      new THREE.MeshStandardMaterial({ color: leafColors[(idx + seed) % leafColors.length], roughness: 0.86, flatShading: true })
    );
    m.scale.set(1.28, 0.62, 1.15);
    m.position.set(ox, oy, oz);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
  });
  return g;
}

function buildVineCluster(x: number, y: number, z: number, width: number, height: number, depth: number, withFlowers = true): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const leafDark = new THREE.MeshStandardMaterial({ color: "#1f5e2c", roughness: 0.85, flatShading: true });
  const leafLight = new THREE.MeshStandardMaterial({ color: "#3d8b40", roughness: 0.82, flatShading: true });
  const flowerMat = new THREE.MeshStandardMaterial({ color: "#e11d48", roughness: 0.55 });

  const count = Math.max(8, Math.round(width * 7));
  for (let i = 0; i < count; i++) {
    const t = i / Math.max(1, count - 1) - 0.5;
    const lx = t * width;
    const ly = Math.sin(i * 1.9) * height * 0.35;
    const lz = Math.cos(i * 2.3) * depth * 0.35;
    const r = 0.2 + (i % 3) * 0.08;
    const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), i % 2 === 0 ? leafDark : leafLight);
    leaf.scale.set(1.2, 0.9, 0.85);
    leaf.position.set(lx, ly, lz);
    leaf.castShadow = true;
    g.add(leaf);

    if (withFlowers && i % 3 === 1) {
      const fl = new THREE.Mesh(new THREE.SphereGeometry(0.048, 6, 6), flowerMat);
      fl.position.set(lx + 0.06, ly - 0.08, lz + depth * 0.38);
      g.add(fl);
    }
  }
  return g;
}

function buildParkedCar(color: string, x: number, y: number, z: number, rotY: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  const bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.4 });
  const glassMat = new THREE.MeshStandardMaterial({ color: "#1e293b", roughness: 0.15, metalness: 0.6 });
  const tireMat = new THREE.MeshStandardMaterial({ color: "#111827", roughness: 0.9 });

  const lower = new THREE.Mesh(new RoundedBoxGeometry(1.72, 0.58, 3.85, 2, 0.08), bodyMat);
  lower.position.y = 0.54;
  lower.castShadow = true;
  const cabin = new THREE.Mesh(new RoundedBoxGeometry(1.48, 0.54, 1.95, 2, 0.08), bodyMat);
  cabin.position.set(0, 1.05, -0.1);
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.4, 2.02), glassMat);
  windshield.position.set(0, 1.04, -0.1);
  g.add(lower, cabin, windshield);

  for (const [wx, wz] of [
    [-0.82, -1.18],
    [0.82, -1.18],
    [-0.82, 1.18],
    [0.82, 1.18],
  ]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.2, 12), tireMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(wx, 0.28, wz);
    g.add(wheel);
  }
  return g;
}

/**
 * Dựng toàn bộ khung cảnh mặt đường & các nhà hàng xóm đối diện cổng Lưu xá
 * dựa trên bộ ảnh thực tế `video/update/truoc_cong`.
 */
export function buildStreetFront(
  scene: THREE.Scene,
  colliders: ColliderBox[],
  textures: TourTextures,
  nightLights: THREE.Light[]
): void {
  const g = new THREE.Group();
  const baseY = GATE_ELEVATION;
  const gateLeft = MAIN_GATE.centerX - MAIN_GATE.width / 2;
  const gateRight = MAIN_GATE.centerX + MAIN_GATE.width / 2;
  const oppFrontZ = LOT.maxZ + 8.6;

  // Vật liệu chung
  const darkAwningMat = new THREE.MeshStandardMaterial({ color: "#334155", roughness: 0.52, metalness: 0.35, side: THREE.DoubleSide });
  const steelPostMat = new THREE.MeshStandardMaterial({ color: "#1e293b", roughness: 0.45, metalness: 0.6 });
  const pinkWallMat = new THREE.MeshStandardMaterial({ color: "#d8a7b1", roughness: 0.86 });
  const pinkGroundTileMat = new THREE.MeshStandardMaterial({ color: "#cfd8e3", roughness: 0.78 });
  const creamWallMat = new THREE.MeshStandardMaterial({ color: "#ece7c8", roughness: 0.85 });
  const graySideMat = new THREE.MeshStandardMaterial({ color: "#a8a29e", roughness: 0.88 });
  const glassDarkMat = new THREE.MeshStandardMaterial({ color: "#1e293b", emissive: "#fde68a", emissiveIntensity: 0.08, roughness: 0.2, metalness: 0.45 });
  const greenDoorMat = new THREE.MeshStandardMaterial({ color: "#166534", roughness: 0.52, metalness: 0.25 });
  const shutterMat = new THREE.MeshStandardMaterial({ map: textures.corrugatedFence, color: "#d6d3c9", roughness: 0.55, metalness: 0.35 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.6 });
  const brickMat = new THREE.MeshStandardMaterial({ map: textures.redBrick, roughness: 0.9 });
  const concreteMat = new THREE.MeshStandardMaterial({ color: "#9ca3af", roughness: 0.9 });
  const dirtMat = new THREE.MeshStandardMaterial({ color: "#cbbba0", bumpMap: textures.concreteBump, bumpScale: 0.025, roughness: 0.96 });
  const cableMat = new THREE.MeshStandardMaterial({ color: "#111827", roughness: 0.8 });

  // =========================================================================
  // 1. CHI TIẾT NGAY CẠNH CỔNG (PHÍA LƯU XÁ)
  // =========================================================================
  // Giàn dây leo sử quân tử rủ xanh mướt trên trụ phải cổng & hàng rào đông
  g.add(buildVineCluster(gateRight + 1.15, baseY + 2.45, LOT.maxZ + 0.32, 2.8, 0.95, 0.72, true));
  g.add(buildVineCluster(gateRight + 0.28, baseY + 1.85, LOT.maxZ + 0.3, 1.1, 1.1, 0.5, true));
  // Hộp đèn thực đơn dọc viền đỏ ngay bên phải cổng
  const foodBoxTex = makeSignTexture(textures, 192, 512, (ctx, w, h) => {
    ctx.fillStyle = "#dc2626";
    ctx.fillRect(0, 0, w, h);
    const items = [
      ["#fde047", "#ea580c"],
      ["#fca5a5", "#991b1b"],
      ["#fef08a", "#16a34a"],
      ["#fed7aa", "#b45309"],
      ["#fde68a", "#92400e"],
    ];
    const slotH = (h - 36) / items.length;
    items.forEach(([bg, fg], i) => {
      const y0 = 14 + i * slotH;
      ctx.fillStyle = "#fff7ed";
      ctx.fillRect(14, y0, w - 28, slotH - 12);
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.ellipse(w / 2, y0 + (slotH - 12) / 2, 58, 32, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.ellipse(w / 2, y0 + (slotH - 12) / 2, 42, 20, 0, 0, Math.PI * 2);
      ctx.fill();
    });
  });
  const foodLightbox = new THREE.Mesh(
    new THREE.BoxGeometry(0.48, 1.48, 0.16),
    [
      new THREE.MeshStandardMaterial({ color: "#b91c1c", roughness: 0.45 }),
      new THREE.MeshStandardMaterial({ color: "#b91c1c", roughness: 0.45 }),
      new THREE.MeshStandardMaterial({ color: "#b91c1c", roughness: 0.45 }),
      new THREE.MeshStandardMaterial({ color: "#b91c1c", roughness: 0.45 }),
      new THREE.MeshStandardMaterial({ map: foodBoxTex, emissive: "#fff7ed", emissiveIntensity: 0.18, roughness: 0.35 }),
      new THREE.MeshStandardMaterial({ map: foodBoxTex, roughness: 0.4 }),
    ]
  );
  foodLightbox.position.set(gateRight + 0.65, baseY + 0.92, LOT.maxZ + 0.25);
  foodLightbox.castShadow = true;
  g.add(foodLightbox);

  // Cột sắt xanh nhỏ + tờ rơi cạnh cổng phải
  const greenPole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.9, 8), new THREE.MeshStandardMaterial({ color: "#15803d", roughness: 0.5 }));
  greenPole.position.set(gateRight + 1.15, baseY + 1.45, LOT.maxZ + 0.32);
  g.add(greenPole);

  // 2 xe máy đậu dọc lề đường bên phải cổng (hướng ra đường chính)
  const gateBikeE1 = buildMotorbike("#111827", textures.contactShadow);
  gateBikeE1.position.set(gateRight + 2.25, baseY, LOT.maxZ + 0.95);
  gateBikeE1.rotation.y = Math.PI * 0.42;
  const gateBikeE2 = buildMotorbike("#991b1b", textures.contactShadow);
  gateBikeE2.position.set(gateRight + 4.15, baseY, LOT.maxZ + 0.98);
  gateBikeE2.rotation.y = Math.PI * 0.46;
  g.add(gateBikeE1, gateBikeE2);
  addColliderBox(colliders, gateRight + 2.25, LOT.maxZ + 0.95, 0.85, 0.4, baseY, baseY + 1.2);
  addColliderBox(colliders, gateRight + 4.15, LOT.maxZ + 0.98, 0.85, 0.4, baseY, baseY + 1.2);

  // Bên trái cổng: tờ rơi quảng cáo dán ngoài hàng rào tôn xanh + 2 xe máy đậu sát rào
  const flyerColors = ["#f8fafc", "#fef08a", "#bae6fd", "#fecaca", "#bbf7d0"];
  for (let i = 0; i < 8; i++) {
    const fl = new THREE.Mesh(
      new THREE.PlaneGeometry(0.28 + (i % 2) * 0.08, 0.38),
      new THREE.MeshStandardMaterial({ color: flyerColors[i % flyerColors.length], roughness: 0.78 })
    );
    fl.position.set(gateLeft - 1.2 - i * 0.78, baseY + 1.25 + (i % 3) * 0.24, LOT.maxZ + 0.13);
    g.add(fl);
  }
  const gateBikeW1 = buildMotorbike("#1e293b", textures.contactShadow);
  gateBikeW1.position.set(gateLeft - 1.8, baseY, LOT.maxZ + 0.95);
  gateBikeW1.rotation.y = -Math.PI * 0.48;
  const gateBikeW2 = buildMotorbike("#b91c1c", textures.contactShadow);
  gateBikeW2.position.set(gateLeft - 3.6, baseY, LOT.maxZ + 0.98);
  gateBikeW2.rotation.y = -Math.PI * 0.52;
  g.add(gateBikeW1, gateBikeW2);
  addColliderBox(colliders, gateLeft - 1.8, LOT.maxZ + 0.95, 0.85, 0.4, baseY, baseY + 1.2);
  addColliderBox(colliders, gateLeft - 3.6, LOT.maxZ + 0.98, 0.85, 0.4, baseY, baseY + 1.2);

  // =========================================================================
  // 2. CHI TIẾT MẶT HẺM: NẮP CỐNG, SONG THOÁT NƯỚC & BÃI ĐẤT TRƯỚC NHÀ HỒNG
  // =========================================================================
  const drainGrate = new THREE.Mesh(
    new THREE.BoxGeometry(0.75, 0.03, 0.42),
    new THREE.MeshStandardMaterial({ color: "#1e293b", roughness: 0.75, metalness: 0.5 })
  );
  drainGrate.position.set(gateRight + 4.8, baseY + 0.008, LOT.maxZ + 4.2);
  const manhole = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.03, 18), concreteMat);
  manhole.position.set(gateRight + 6.4, baseY + 0.008, LOT.maxZ + 4.9);
  g.add(drainGrate, manhole);

  // Nền đất cát lổn nhổn trước mặt nhà màu hồng đối diện cổng
  const dirtApron = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.08, 3.2), dirtMat);
  dirtApron.position.set(MAIN_GATE.centerX - 1.4, baseY + 0.02, oppFrontZ - 1.2);
  dirtApron.receiveShadow = true;
  g.add(dirtApron);

  // =========================================================================
  // 3. ĐỐI DIỆN CỔNG — TÒA NHÀ MÀU HỒNG 3 TẦNG + CHUNG CƯ CAO TẦNG PHÍA SAU
  // =========================================================================
  const pinkX = MAIN_GATE.centerX - 1.5;
  const pinkW = 7.4;
  const pinkD = 6.2;
  const pinkZ = oppFrontZ + pinkD / 2;

  const pinkGround = new THREE.Mesh(new THREE.BoxGeometry(pinkW, 3.3, pinkD), pinkGroundTileMat);
  pinkGround.position.set(pinkX, baseY + 1.65, pinkZ);
  pinkGround.castShadow = true;
  pinkGround.receiveShadow = true;
  const pinkUpper = new THREE.Mesh(new THREE.BoxGeometry(pinkW, 6.4, pinkD), pinkWallMat);
  pinkUpper.position.set(pinkX, baseY + 3.3 + 3.2, pinkZ);
  pinkUpper.castShadow = true;
  g.add(pinkGround, pinkUpper);
  addColliderBox(colliders, pinkX, pinkZ, pinkW / 2, pinkD / 2, baseY, baseY + 9.5);

  // Ban công nhô ra tầng 2 & tầng 3 + dây leo rủ xanh
  for (const by of [3.35, 6.45]) {
    const bal = new THREE.Mesh(new THREE.BoxGeometry(pinkW + 0.16, 0.34, 0.9), pinkWallMat);
    bal.position.set(pinkX, baseY + by, oppFrontZ - 0.38);
    g.add(bal);
  }
  g.add(buildVineCluster(pinkX + 1.5, baseY + 3.85, oppFrontZ - 0.65, 2.2, 0.65, 0.45, false));

  // Cửa sắt tôn xanh lá đậm (bên đông / gần SNUS2GO) & cửa cuốn màu be (bên tây)
  const greenDoorBay = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 2.65), greenDoorMat);
  greenDoorBay.rotation.y = Math.PI;
  greenDoorBay.position.set(pinkX + 1.85, baseY + 1.38, oppFrontZ - 0.04);
  const shutterBay = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 2.55), shutterMat);
  shutterBay.rotation.y = Math.PI;
  shutterBay.position.set(pinkX - 1.55, baseY + 1.34, oppFrontZ - 0.04);
  g.add(greenDoorBay, shutterBay);

  // Cửa sổ tầng 2 & 3 mặt tiền nhà hồng
  for (const wx of [pinkX - 2.3, pinkX - 0.7, pinkX + 0.9, pinkX + 2.4]) {
    const w2 = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.32), wx === pinkX + 0.9 ? whiteMat : glassDarkMat);
    w2.rotation.y = Math.PI;
    w2.position.set(wx, baseY + 4.95, oppFrontZ - 0.04);
    g.add(w2);
  }
  for (const wx of [pinkX - 1.8, pinkX + 1.6]) {
    const w3 = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.25), glassDarkMat);
    w3.rotation.y = Math.PI;
    w3.position.set(wx, baseY + 7.9, oppFrontZ - 0.04);
    g.add(w3);
  }

  // 3 xe máy đậu trước bãi đất nhà hồng
  for (const [bx, bz, col, ry] of [
    [pinkX + 2.2, oppFrontZ - 1.6, "#7f1d1d", 0.2],
    [pinkX + 0.4, oppFrontZ - 1.5, "#111827", -0.15],
    [pinkX - 1.3, oppFrontZ - 1.45, "#e2e8f0", 0.1],
  ] as const) {
    const bk = buildMotorbike(col, textures.contactShadow);
    bk.position.set(bx, baseY + 0.04, bz);
    bk.rotation.y = ry;
    g.add(bk);
    addColliderBox(colliders, bx, bz, 0.45, 0.85, baseY, baseY + 1.2);
  }

  // Chung cư cao tầng ở xa phía sau tạo chiều sâu thành phố Nha Trang
  const highriseTex = makeSignTexture(textures, 256, 512, (ctx, w, h) => {
    ctx.fillStyle = "#f1e8dc";
    ctx.fillRect(0, 0, w, h);
    for (let r = 0; r < 14; r++) {
      for (let c = 0; c < 6; c++) {
        ctx.fillStyle = (r + c) % 5 === 0 ? "#94a3b8" : "#64748b";
        ctx.fillRect(14 + c * 39, 14 + r * 35, 24, 19);
      }
    }
  });
  const highrise = new THREE.Mesh(
    new THREE.BoxGeometry(15, 23, 8),
    new THREE.MeshStandardMaterial({ map: highriseTex, roughness: 0.85 })
  );
  highrise.position.set(MAIN_GATE.centerX + 2.5, baseY + 11.5, oppFrontZ + 17);
  g.add(highrise);

  // =========================================================================
  // 4. BÊN ĐÔNG (HƯỚNG RA ĐƯỜNG LỚN): SNUS2GO -> QUÁN 3 CHỊ EM -> DUY NGUYỄN
  // =========================================================================
  // 4a. Tòa nhà vàng kem SNUS2GO / S2G Nha Trang
  const s2gX = MAIN_GATE.centerX + 5.7;
  const s2gW = 5.4;
  const s2gD = 6.2;
  const s2gZ = oppFrontZ + s2gD / 2;

  const s2gUpper = new THREE.Mesh(new THREE.BoxGeometry(s2gW, 9.6, s2gD), creamWallMat);
  s2gUpper.position.set(s2gX, baseY + 4.8, s2gZ);
  s2gUpper.castShadow = true;
  g.add(s2gUpper);
  addColliderBox(colliders, s2gX, s2gZ, s2gW / 2, s2gD / 2, baseY, baseY + 9.6);

  // Hông xám + 2 cục nóng điều hòa quay về phía nhà hồng
  const s2gSide = new THREE.Mesh(new THREE.PlaneGeometry(s2gD, 9.6), graySideMat);
  s2gSide.rotation.y = -Math.PI / 2;
  s2gSide.position.set(s2gX - s2gW / 2 - 0.02, baseY + 4.8, s2gZ);
  g.add(s2gSide);
  for (const acY of [2.9, 5.2]) {
    const ac = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.56, 0.78), whiteMat);
    ac.position.set(s2gX - s2gW / 2 - 0.16, baseY + acY, oppFrontZ + 1.4);
    g.add(ac);
  }

  // Nền hiên cao, mặt tiền kính đen & biển hiệu SNUS2GO phát sáng
  const s2gPorch = new THREE.Mesh(new THREE.BoxGeometry(s2gW, 0.34, 1.8), concreteMat);
  s2gPorch.position.set(s2gX, baseY + 0.17, oppFrontZ - 0.9);
  const s2gBase = new THREE.Mesh(new THREE.BoxGeometry(s2gW, 2.85, 0.18), new THREE.MeshStandardMaterial({ color: "#0f172a", roughness: 0.35 }));
  s2gBase.position.set(s2gX, baseY + 1.65, oppFrontZ - 0.02);
  const s2gSignTex = makeSignTexture(textures, 512, 128, (ctx, w, h) => {
    ctx.fillStyle = "#090d16";
    ctx.fillRect(0, 0, w, h);
    ctx.font = "900 72px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#f8fafc";
    ctx.fillText("SNUS  GO", w / 2, h / 2 - 6);
    ctx.fillStyle = "#f97316";
    ctx.fillText("2", w / 2 + 24, h / 2 - 6);
    ctx.font = "700 18px system-ui, sans-serif";
    ctx.fillStyle = "#94a3b8";
    ctx.fillText("S2G · NHA TRANG", w / 2, h - 22);
  });
  const s2gSign = new THREE.Mesh(
    new THREE.PlaneGeometry(s2gW - 0.3, 0.92),
    new THREE.MeshStandardMaterial({ map: s2gSignTex, emissive: "#f8fafc", emissiveMap: s2gSignTex, emissiveIntensity: 0.65, roughness: 0.25 })
  );
  s2gSign.rotation.y = Math.PI;
  s2gSign.position.set(s2gX, baseY + 2.85, oppFrontZ - 0.15);
  const s2gCabinet = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.85, 0.68), whiteMat);
  s2gCabinet.position.set(s2gX + 0.9, baseY + 1.25, oppFrontZ - 0.85);
  g.add(s2gPorch, s2gBase, s2gSign, s2gCabinet);

  // Cửa sổ tầng 2-3 nhà vàng kem
  for (const wy of [4.8, 7.6]) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 1.45), glassDarkMat);
    win.rotation.y = Math.PI;
    win.position.set(s2gX - 0.8, baseY + wy, oppFrontZ - 0.04);
    g.add(win);
  }

  // Mái che tôn xám vươn dài qua SNUS2GO + Quán 3 Chị Em
  const eastAwning = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.08, 3.3), darkAwningMat);
  eastAwning.position.set(s2gX + 2.6, baseY + 3.25, oppFrontZ - 1.55);
  eastAwning.rotation.x = 0.14;
  eastAwning.castShadow = true;
  g.add(eastAwning);
  for (const px of [s2gX - 2.3, s2gX + 2.4, s2gX + 7.5]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 3.1, 8), steelPostMat);
    post.position.set(px, baseY + 1.55, oppFrontZ - 3.0);
    g.add(post);
  }
  const s2gLight = new THREE.PointLight("#e0f2fe", 0.35, 9, 1.5);
  s2gLight.position.set(s2gX, baseY + 2.7, oppFrontZ - 1.4);
  g.add(s2gLight);
  nightLights.push(s2gLight);

  // 4b. Quán 3 Chị Em (cơm, bún, bánh mì 20-25k)
  const q3X = s2gX + 5.2;
  const q3Body = new THREE.Mesh(new THREE.BoxGeometry(4.8, 9.2, 6.2), new THREE.MeshStandardMaterial({ color: "#e5e7eb", roughness: 0.86 }));
  q3Body.position.set(q3X, baseY + 4.6, oppFrontZ + 3.1);
  g.add(q3Body);
  addColliderBox(colliders, q3X, oppFrontZ + 3.1, 2.4, 3.1, baseY, baseY + 9.2);

  const q3MenuTex = makeSignTexture(textures, 256, 384, (ctx, w, h) => {
    ctx.fillStyle = "#facc15";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#dc2626";
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.fillStyle = "#991b1b";
    ctx.textAlign = "center";
    ctx.font = "900 30px system-ui, sans-serif";
    ctx.fillText("QUÁN 3 CHỊ EM", w / 2, 54);
    ctx.fillStyle = "#b91c1c";
    ctx.font = "900 44px system-ui, sans-serif";
    ctx.fillText("CƠM", w / 2, 118);
    ctx.fillText("BÚN", w / 2, 186);
    ctx.fillStyle = "#111827";
    ctx.font = "800 28px system-ui, sans-serif";
    ctx.fillText("BÁNH MÌ", w / 2, 246);
    ctx.fillStyle = "#dc2626";
    ctx.font = "900 36px system-ui, sans-serif";
    ctx.fillText("20 - 25K", w / 2, 316);
  });
  const q3Stand = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 1.48, 0.08),
    new THREE.MeshStandardMaterial({ map: q3MenuTex, roughness: 0.4 })
  );
  q3Stand.position.set(q3X - 1.5, baseY + 0.85, oppFrontZ - 2.75);
  q3Stand.rotation.y = Math.PI + 0.18;
  g.add(q3Stand);
  for (const bx of [q3X - 0.1, q3X + 1.3]) {
    const bk = buildMotorbike("#1f2937", textures.contactShadow);
    bk.position.set(bx, baseY, oppFrontZ - 1.9);
    bk.rotation.y = 0.35;
    g.add(bk);
  }

  // 4c. Tiệm cắt tóc Duy Nguyễn + Cây bàng lớn + Tòa nhà vàng xa ngoài đường chính
  const hairX = q3X + 4.8;
  const hairBody = new THREE.Mesh(new THREE.BoxGeometry(4.6, 8.8, 6.2), new THREE.MeshStandardMaterial({ color: "#cbd5e1", roughness: 0.86 }));
  hairBody.position.set(hairX, baseY + 4.4, oppFrontZ + 3.1);
  g.add(hairBody);

  const hairSignTex = makeSignTexture(textures, 512, 128, (ctx, w, h) => {
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, w - 12, h - 12);
    ctx.fillStyle = "#ef4444";
    ctx.textAlign = "center";
    ctx.font = "900 44px system-ui, sans-serif";
    ctx.fillText("DUY NGUYỄN", w / 2, 58);
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "700 22px system-ui, sans-serif";
    ctx.fillText("CẮT TÓC NAM · NỮ", w / 2, 98);
  });
  const hairSign = new THREE.Mesh(
    new THREE.PlaneGeometry(3.6, 0.9),
    new THREE.MeshStandardMaterial({ map: hairSignTex, roughness: 0.4 })
  );
  hairSign.rotation.y = Math.PI;
  hairSign.position.set(hairX, baseY + 3.05, oppFrontZ - 0.08);
  g.add(hairSign);

  // Cây bàng xanh tán rộng phía đông hẻm
  g.add(buildStreetTree(gateRight + 13.5, baseY, LOT.maxZ + 1.5, 8.2, 3.2, 2));

  // Tòa nhà giảng đường màu vàng xa ngoài đầu đường + 2 ô tô đậu
  const uniBuilding = new THREE.Mesh(
    new THREE.BoxGeometry(8.5, 11.5, 18),
    new THREE.MeshStandardMaterial({ color: "#f6eb9f", roughness: 0.85 })
  );
  uniBuilding.position.set(MAIN_GATE.centerX + 30, baseY + 5.75, LOT.maxZ + 4.5);
  g.add(uniBuilding);
  g.add(buildParkedCar("#475569", MAIN_GATE.centerX + 22.8, baseY, LOT.maxZ + 1.4, Math.PI / 2));
  g.add(buildParkedCar("#e2e8f0", MAIN_GATE.centerX + 23.2, baseY, LOT.maxZ + 5.2, Math.PI / 2));

  // =========================================================================
  // 5. BÊN TÂY (SÂU TRONG HẺM): TƯỜNG GẠCH -> QUÁN ỐC 38 & CƠM HIỀN -> NHÀ TÔN XANH
  // =========================================================================
  // 5a. Tường gạch đỏ lửng + trụ gạch + biển nâu đỏ (Cơm · Mì Quảng · Bún Riêu)
  const cornerBrickX = pinkX - 4.7;
  const lowBrickWall = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.35, 0.3), brickMat);
  lowBrickWall.position.set(cornerBrickX, baseY + 0.68, oppFrontZ - 0.25);
  const brickPillar = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.25, 0.45), brickMat);
  brickPillar.position.set(cornerBrickX - 1.15, baseY + 1.12, oppFrontZ - 0.25);
  const maroonTex = makeSignTexture(textures, 256, 320, (ctx, w, h) => {
    ctx.fillStyle = "#9a3412";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#fff7ed";
    ctx.textAlign = "center";
    ctx.font = "900 44px system-ui, sans-serif";
    ctx.fillText("CƠM", w / 2, 58);
    ctx.font = "700 24px system-ui, sans-serif";
    ctx.fillText("MÌ QUẢNG", w / 2, 118);
    ctx.fillText("MÌ GÀ", w / 2, 162);
    ctx.fillText("BÚN RIÊU CHẢ", w / 2, 206);
    ctx.fillStyle = "#fde047";
    ctx.font = "800 28px system-ui, sans-serif";
    ctx.fillText("20 - 22 - 25K", w / 2, 266);
  });
  const maroonSign = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.18, 0.08), new THREE.MeshStandardMaterial({ map: maroonTex, roughness: 0.45 }));
  maroonSign.position.set(cornerBrickX - 1.15, baseY + 2.4, oppFrontZ - 0.25);
  g.add(lowBrickWall, brickPillar, maroonSign);

  // 5b. Quán Ốc 38 & Quán Cơm Hiền (nhà 1 tầng mái tôn, bảng vàng, xe cơm, bồn nước xanh trên mái)
  const qOcX = cornerBrickX - 5.2;
  const qOcW = 7.6;
  const qOcBody = new THREE.Mesh(new THREE.BoxGeometry(qOcW, 3.6, 5.8), new THREE.MeshStandardMaterial({ color: "#e2e8f0", roughness: 0.85 }));
  qOcBody.position.set(qOcX, baseY + 1.8, oppFrontZ + 2.9);
  const qOcRoof = new THREE.Mesh(new THREE.BoxGeometry(qOcW + 0.6, 0.1, 7.6), shutterMat);
  qOcRoof.position.set(qOcX, baseY + 3.45, oppFrontZ + 1.6);
  qOcRoof.rotation.x = 0.12;
  const waterTank = new THREE.Mesh(
    new THREE.CylinderGeometry(0.52, 0.52, 1.25, 14),
    new THREE.MeshStandardMaterial({ color: "#0284c7", roughness: 0.35 })
  );
  waterTank.rotation.z = Math.PI / 2;
  waterTank.position.set(qOcX - 1.0, baseY + 4.35, oppFrontZ + 2.4);
  g.add(qOcBody, qOcRoof, waterTank);
  addColliderBox(colliders, qOcX, oppFrontZ + 2.9, qOcW / 2, 2.9, baseY, baseY + 4.5);

  const qOcSignTex = makeSignTexture(textures, 512, 256, (ctx, w, h) => {
    ctx.fillStyle = "#fef08a";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#16a34a";
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.fillStyle = "#166534";
    ctx.textAlign = "center";
    ctx.font = "900 58px system-ui, sans-serif";
    ctx.fillText("QUÁN ỐC 38", w / 2, 74);
    ctx.fillStyle = "#1e293b";
    ctx.font = "700 28px system-ui, sans-serif";
    ctx.fillText("Hải sản · Ốc · Ăn vặt bình dân", w / 2, 140);
    ctx.fillStyle = "#dc2626";
    ctx.font = "800 32px system-ui, sans-serif";
    ctx.fillText("CƠM HIỀN · THẬP CẨM", w / 2, 206);
  });
  const qOcSign = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.6), new THREE.MeshStandardMaterial({ map: qOcSignTex, roughness: 0.45 }));
  qOcSign.rotation.y = Math.PI;
  qOcSign.position.set(qOcX + 1.2, baseY + 1.55, oppFrontZ - 0.05);
  const foodCart = new THREE.Mesh(
    new THREE.BoxGeometry(1.35, 1.68, 0.72),
    new THREE.MeshStandardMaterial({ color: "#facc15", roughness: 0.45 })
  );
  foodCart.position.set(qOcX - 1.3, baseY + 0.84, oppFrontZ - 0.75);
  const qOcBike = buildMotorbike("#111827", textures.contactShadow);
  qOcBike.position.set(qOcX + 2.1, baseY, oppFrontZ - 1.45);
  qOcBike.rotation.y = -0.25;
  g.add(qOcSign, foodCart, qOcBike);

  // 5c. Nhà 2 tầng vách tôn xanh lá đậm sâu trong hẻm + băng rôn đỏ
  const farW = qOcX - 6.8;
  const farHouse = new THREE.Mesh(
    new THREE.BoxGeometry(5.6, 5.8, 6.2),
    new THREE.MeshStandardMaterial({ map: textures.greenMetalFence, roughness: 0.55, metalness: 0.25 })
  );
  farHouse.position.set(farW, baseY + 2.9, oppFrontZ + 3.0);
  const redBanner = new THREE.Mesh(
    new THREE.PlaneGeometry(1.9, 1.35),
    new THREE.MeshStandardMaterial({ color: "#dc2626", roughness: 0.55 })
  );
  redBanner.rotation.y = Math.PI;
  redBanner.position.set(farW + 1.2, baseY + 2.2, oppFrontZ - 0.14);
  g.add(farHouse, redBanner);

  // =========================================================================
  // 6. BÓ DÂY ĐIỆN CHẰNG CHỊT TRÊN CAO VƯỢT QUA HẺM (ĐẶC TRƯNG ẢNH THỰC TẾ)
  // =========================================================================
  const poleTop = new THREE.Vector3(gateLeft - 0.52, baseY + 5.2, LOT.maxZ - 0.48);
  const cableTargets: [THREE.Vector3, number][] = [
    [new THREE.Vector3(pinkX + 2.5, baseY + 3.9, oppFrontZ - 0.2), 0.055],
    [new THREE.Vector3(s2gX - 1.4, baseY + 3.55, oppFrontZ - 0.25), 0.042],
    [new THREE.Vector3(s2gX + 2.0, baseY + 4.9, oppFrontZ - 0.1), 0.025],
    [new THREE.Vector3(pinkX - 2.6, baseY + 6.8, oppFrontZ - 0.2), 0.02],
    [new THREE.Vector3(qOcX + 1.0, baseY + 4.6, oppFrontZ - 0.1), 0.018],
  ];
  for (const [end, radius] of cableTargets) {
    const mid = poleTop.clone().lerp(end, 0.5);
    mid.y -= 0.48;
    const curve = new THREE.CatmullRomCurve3([poleTop, mid, end]);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, radius, 6, false), cableMat);
    g.add(tube);
  }

  scene.add(g);
}
