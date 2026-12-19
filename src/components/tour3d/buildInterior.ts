import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { buildJesusStatue, buildMaryStatue, buildMotorbike } from "./buildExterior";
import { computeFurnitureCollider, type FurnitureItem } from "./furnitureData";
import { Y_F1, Y_F2, sx, sz, type ColliderBox } from "./layout";
import { tryAttachGltfReplacement } from "./modelLoader";
import type { TourTextures } from "./textures";

export interface InteriorFX {
  nightLights: THREE.Light[];
  emissiveBulbs: THREE.MeshStandardMaterial[];
  qrBoardGroup: THREE.Group;
}

export interface DynamicFurnitureResult {
  group: THREE.Group;
  colliders: ColliderBox[];
  fanBlades: THREE.Object3D[];
  itemGroups: Map<string, THREE.Group>;
}

function addShadow(parent: THREE.Object3D, tex: THREE.Texture, w: number, d: number, y = 0.01) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, d),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.6, depthWrite: false })
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = y;
  parent.add(m);
}

function addRoundedBox(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  colliders?: ColliderBox[],
  radius = 0.022
) {
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(radius, w * 0.25, h * 0.25, d * 0.25)), mat);
  m.position.set(x, y + h / 2, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  if (colliders) {
    colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, minY: y, maxY: y + h });
  }
  return m;
}

function buildBed(x: number, y: number, z: number, rotY: number, textures: TourTextures, blanketColor = "#475569"): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  addShadow(g, textures.contactShadow, 1.1, 2.1, 0.012);

  const metalMat = new THREE.MeshStandardMaterial({ color: "#94a3b8", metalness: 0.6, roughness: 0.38 });
  const reedMaterial = new THREE.MeshStandardMaterial({ map: textures.reedMat, roughness: 0.85 });
  const pillowMat = new THREE.MeshStandardMaterial({ color: "#e8e6e0", roughness: 0.78 });
  const blanketMat = new THREE.MeshStandardMaterial({ color: blanketColor, roughness: 0.82 });

  const frame = new THREE.Mesh(new RoundedBoxGeometry(0.92, 0.06, 1.92, 3, 0.02), metalMat);
  frame.position.y = 0.42;
  frame.castShadow = true;
  g.add(frame);

  for (const [lx, lz] of [
    [-0.43, -0.93],
    [0.43, -0.93],
    [-0.43, 0.93],
    [0.43, 0.93],
  ]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.45, 10), metalMat);
    leg.position.set(lx, 0.225, lz);
    g.add(leg);
  }
  for (const lx of [-0.43, -0.15, 0.15, 0.43]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.44, 10), metalMat);
    post.position.set(lx, 0.66, -0.93);
    g.add(post);
  }
  const headRail = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.9, 10), metalMat);
  headRail.rotation.z = Math.PI / 2;
  headRail.position.set(0, 0.87, -0.93);
  g.add(headRail);

  const mattress = new THREE.Mesh(new RoundedBoxGeometry(0.86, 0.075, 1.84, 3, 0.025), reedMaterial);
  mattress.position.y = 0.485;
  mattress.castShadow = true;
  const pillow = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), pillowMat);
  pillow.scale.set(1.15, 0.28, 0.72);
  pillow.position.set(0, 0.56, -0.68);
  const blanket = new THREE.Mesh(new RoundedBoxGeometry(0.76, 0.12, 0.5, 4, 0.045), blanketMat);
  blanket.position.set(0, 0.57, 0.58);
  g.add(mattress, pillow, blanket);

  return g;
}

/** Giường tầng khung sắt xám (khớp frame 02:08 trong Phòng 2). */
function buildBunkBed(x: number, y: number, z: number, rotY: number, textures: TourTextures, blanketColor = "#5b728c"): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  addShadow(g, textures.contactShadow, 1.15, 2.15, 0.012);

  const metalMat = new THREE.MeshStandardMaterial({ color: "#9ca3af", metalness: 0.55, roughness: 0.4 });
  const reedMaterial = new THREE.MeshStandardMaterial({ map: textures.reedMat, roughness: 0.85 });
  const pillowMat = new THREE.MeshStandardMaterial({ color: "#e8e6e0", roughness: 0.78 });
  const blanketMat = new THREE.MeshStandardMaterial({ color: blanketColor, roughness: 0.82 });

  for (const [lx, lz] of [
    [-0.44, -0.94],
    [0.44, -0.94],
    [-0.44, 0.94],
    [0.44, 0.94],
  ]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 1.72, 10), metalMat);
    post.position.set(lx, 0.86, lz);
    post.castShadow = true;
    g.add(post);
  }
  for (const by of [0.42, 1.38]) {
    const frame = new THREE.Mesh(new RoundedBoxGeometry(0.92, 0.06, 1.92, 3, 0.02), metalMat);
    frame.position.y = by;
    frame.castShadow = true;
    const mat = new THREE.Mesh(new RoundedBoxGeometry(0.86, 0.065, 1.84, 3, 0.02), reedMaterial);
    mat.position.y = by + 0.06;
    const pil = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), pillowMat);
    pil.scale.set(1.1, 0.28, 0.7);
    pil.position.set(0, by + 0.13, -0.68);
    const blk = new THREE.Mesh(new RoundedBoxGeometry(0.74, 0.1, 0.45, 3, 0.04), blanketMat);
    blk.position.set(0, by + 0.14, 0.58);
    g.add(frame, mat, pil, blk);
  }
  for (const szOff of [0.35, 0.7]) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1.45, 8), metalMat);
    rail.position.set(0.46, 0.725, szOff);
    g.add(rail);
  }
  for (const ry of [0.35, 0.68, 1.02, 1.32]) {
    const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.35, 8), metalMat);
    rung.rotation.x = Math.PI / 2;
    rung.position.set(0.46, ry, 0.525);
    g.add(rung);
  }

  return g;
}

/** Bàn học có Laptop mở + chuột không dây + sách vở. */
function buildDeskWithPC(x: number, y: number, z: number, rotY: number, textures: TourTextures): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  addShadow(g, textures.contactShadow, 1.25, 0.75, 0.012);

  const topMat = new THREE.MeshStandardMaterial({ color: "#2d323b", roughness: 0.48 });
  const legMat = new THREE.MeshStandardMaterial({ color: "#3b424f", metalness: 0.55, roughness: 0.4 });
  const laptopBodyMat = new THREE.MeshStandardMaterial({ color: "#94a3b8", metalness: 0.72, roughness: 0.28 });
  const bezelMat = new THREE.MeshStandardMaterial({ color: "#1e293b", metalness: 0.35, roughness: 0.36 });
  const screenMat = new THREE.MeshStandardMaterial({ color: "#0f172a", emissive: "#38bdf8", emissiveIntensity: 0.42, roughness: 0.12 });
  const padMat = new THREE.MeshStandardMaterial({ color: "#64748b", metalness: 0.45, roughness: 0.42 });
  const periMat = new THREE.MeshStandardMaterial({ color: "#0f172a", roughness: 0.42 });
  const mousepadMat = new THREE.MeshStandardMaterial({ color: "#1e293b", roughness: 0.85 });

  const deskBase = new THREE.Group();
  g.add(deskBase);

  const top = new THREE.Mesh(new RoundedBoxGeometry(1.08, 0.038, 0.58, 3, 0.014), topMat);
  top.position.y = 0.74;
  top.castShadow = true;
  deskBase.add(top);

  for (const [lx, lz] of [
    [-0.49, -0.24],
    [0.49, -0.24],
    [-0.49, 0.24],
    [0.49, 0.24],
  ]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.73, 10), legMat);
    leg.position.set(lx, 0.365, lz);
    deskBase.add(leg);
  }
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.96, 8), legMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 0.22, -0.24);
  deskBase.add(bar);

  // Laptop hiện đại đặt trên mặt bàn (x = -0.08, z = 0.03, quay mặt về +Z)
  const laptopBase = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.014, 0.24, 3, 0.005), laptopBodyMat);
  laptopBase.position.set(-0.08, 0.752, 0.03);
  laptopBase.castShadow = true;
  laptopBase.receiveShadow = true;

  const laptopKeys = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.003, 0.105), bezelMat);
  laptopKeys.position.set(-0.08, 0.76, -0.002);

  const laptopTrackpad = new THREE.Mesh(new THREE.PlaneGeometry(0.095, 0.06), padMat);
  laptopTrackpad.rotation.x = -Math.PI / 2;
  laptopTrackpad.position.set(-0.08, 0.76, 0.095);

  const laptopHinge = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.24, 8), bezelMat);
  laptopHinge.rotation.z = Math.PI / 2;
  laptopHinge.position.set(-0.08, 0.755, -0.088);

  const lidPivot = new THREE.Group();
  lidPivot.position.set(-0.08, 0.755, -0.088);
  lidPivot.rotation.x = -0.22;

  const lidBack = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.23, 0.008, 2, 0.003), laptopBodyMat);
  lidBack.position.set(0, 0.115, 0);
  lidBack.castShadow = true;
  const lidBezel = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 0.22), bezelMat);
  lidBezel.position.set(0, 0.115, 0.0045);
  const lidScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.332, 0.198), screenMat);
  lidScreen.position.set(0, 0.118, 0.0052);
  const lidLogo = new THREE.Mesh(new THREE.CircleGeometry(0.014, 16), padMat);
  lidLogo.rotation.y = Math.PI;
  lidLogo.position.set(0, 0.118, -0.0045);
  lidPivot.add(lidBack, lidBezel, lidScreen, lidLogo);

  // Lót chuột & chuột không dây bên phải laptop
  const mousepad = new THREE.Mesh(new RoundedBoxGeometry(0.18, 0.004, 0.2, 2, 0.002), mousepadMat);
  mousepad.position.set(0.19, 0.746, 0.06);
  const mouse = new THREE.Mesh(new RoundedBoxGeometry(0.055, 0.02, 0.088, 2, 0.009), periMat);
  mouse.position.set(0.19, 0.758, 0.06);
  mouse.castShadow = true;

  // Sách vở bên phải
  const book1 = new THREE.Mesh(new RoundedBoxGeometry(0.18, 0.032, 0.24, 2, 0.006), new THREE.MeshStandardMaterial({ color: "#466fa3", roughness: 0.75 }));
  book1.position.set(0.36, 0.761, -0.04);
  const book2 = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.028, 0.22, 2, 0.006), new THREE.MeshStandardMaterial({ color: "#b58b35", roughness: 0.75 }));
  book2.position.set(0.36, 0.791, -0.04);
  book2.rotation.y = 0.14;

  g.add(laptopBase, laptopKeys, laptopTrackpad, laptopHinge, lidPivot, mousepad, mouse, book1, book2);
  tryAttachGltfReplacement(deskBase, "desk", 0.74, Math.PI, [1.12, 0.74, 0.6], { wood: "#1f242c", metal: "#94a3b8" });
  return g;
}

/** Bàn đứng làm việc 2 màn hình trên tay arm (Standing Desk GLB, giữ song song với bàn học cũ). */
function buildStandingDesk(x: number, y: number, z: number, rotY: number, textures: TourTextures): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  addShadow(g, textures.contactShadow, 1.4, 0.96, 0.012);

  const topMat = new THREE.MeshStandardMaterial({ color: "#334155", roughness: 0.48 });
  const legMat = new THREE.MeshStandardMaterial({ color: "#1e293b", metalness: 0.5, roughness: 0.4 });
  const screenMat = new THREE.MeshStandardMaterial({ color: "#0f172a", emissive: "#38bdf8", emissiveIntensity: 0.35, roughness: 0.16 });

  const top = new THREE.Mesh(new RoundedBoxGeometry(1.28, 0.04, 0.72, 3, 0.014), topMat);
  top.position.y = 0.76;
  top.castShadow = true;
  g.add(top);

  for (const lx of [-0.56, 0.56]) {
    const leg = new THREE.Mesh(new RoundedBoxGeometry(0.06, 0.74, 0.48, 2, 0.01), legMat);
    leg.position.set(lx, 0.37, 0);
    g.add(leg);
  }
  for (const mx of [-0.26, 0.26]) {
    const mon = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.28, 0.025, 2, 0.006), screenMat);
    mon.position.set(mx, 0.98, -0.18);
    g.add(mon);
  }

  tryAttachGltfReplacement(g, "standing_desk", 1.32, Math.PI, [1.34, 1.32, 0.88]);
  return g;
}

/** Bàn tròn gỗ nhỏ đa năng (Table Round Small GLB). */
function buildRoundTable(x: number, y: number, z: number, rotY: number, textures: TourTextures): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  addShadow(g, textures.contactShadow, 1.05, 1.05, 0.012);

  const woodMat = new THREE.MeshStandardMaterial({ map: textures.woodDoor, roughness: 0.55 });
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.04, 24), woodMat);
  top.position.y = 0.56;
  top.castShadow = true;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.08, 0.54, 14), woodMat);
  stem.position.y = 0.27;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.04, 18), woodMat);
  base.position.y = 0.02;
  g.add(top, stem, base);

  tryAttachGltfReplacement(g, "round_table", 0.58, 0);
  return g;
}

function buildPlasticChair(color: string, x: number, y: number, z: number, rotY = 0): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.45 });
  const seat = new THREE.Mesh(new RoundedBoxGeometry(0.38, 0.038, 0.38, 3, 0.016), mat);
  seat.position.y = 0.44;
  seat.castShadow = true;
  const back = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.38, 0.035, 3, 0.014), mat);
  back.position.set(0, 0.64, -0.17);
  back.rotation.x = -0.1;
  g.add(seat, back);
  for (const [lx, lz] of [
    [-0.15, -0.15],
    [0.15, -0.15],
    [-0.15, 0.15],
    [0.15, 0.15],
  ]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.014, 0.45, 8), mat);
    leg.position.set(lx * 1.05, 0.22, lz * 1.05);
    leg.rotation.z = lx < 0 ? -0.06 : 0.06;
    leg.rotation.x = lz < 0 ? 0.06 : -0.06;
    g.add(leg);
  }
  tryAttachGltfReplacement(g, "chair", 0.86, 0);
  return g;
}

function buildWardrobe(x: number, y: number, z: number, rotY: number, textures: TourTextures): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  const woodMat = new THREE.MeshStandardMaterial({ map: textures.woodDoor, roughness: 0.52 });
  const body = new THREE.Mesh(new RoundedBoxGeometry(1.1, 1.38, 0.42, 3, 0.02), woodMat);
  body.position.y = 0.69;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);
  return g;
}

function buildStandingFan(x: number, y: number, z: number, rotY = 0, bladeColor = "#d97742"): { group: THREE.Group; blades: THREE.Object3D } {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  const baseMat = new THREE.MeshStandardMaterial({ color: "#334155", roughness: 0.45 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: "#cbd5e1", metalness: 0.75, roughness: 0.25 });
  const bladeMat = new THREE.MeshStandardMaterial({ color: bladeColor, roughness: 0.4 });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.21, 0.05, 18), baseMat);
  base.position.y = 0.025;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.026, 0.92, 12), chromeMat);
  pole.position.y = 0.48;
  const motor = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.09, 6, 12), baseMat);
  motor.rotation.x = Math.PI / 2;
  motor.position.y = 0.96;

  const blades = new THREE.Group();
  blades.position.set(0, 0.96, 0.08);
  const hub = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 10), baseMat);
  blades.add(hub);
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Mesh(new RoundedBoxGeometry(0.065, 0.16, 0.01, 2, 0.004), bladeMat);
    const a = (i * Math.PI * 2) / 3;
    b.position.set(Math.cos(a) * 0.095, Math.sin(a) * 0.095, 0);
    b.rotation.z = a;
    b.rotation.y = 0.35;
    blades.add(b);
  }
  const outerRing = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.008, 8, 28), chromeMat);
  outerRing.position.set(0, 0.96, 0.08);
  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.006, 6, 20), chromeMat);
  innerRing.position.set(0, 0.96, 0.11);

  g.add(base, pole, motor, blades, outerRing, innerRing);
  return { group: g, blades };
}

function buildWaterDispenser(x: number, y: number, z: number, stoolMode = false): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const standMat = new THREE.MeshStandardMaterial({ color: stoolMode ? "#4b5563" : "#cbd5e1", metalness: stoolMode ? 0.15 : 0.65, roughness: 0.45 });
  const jugMat = new THREE.MeshStandardMaterial({ color: "#2563eb", transparent: true, opacity: 0.78, roughness: 0.12 });
  const capMat = new THREE.MeshStandardMaterial({ color: "#1d4ed8", roughness: 0.4 });

  if (stoolMode) {
    // Ghế đẩu nhựa 4 chân xám đặt dưới gầm cầu thang (khớp media_1797516922700!)
    const seat = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.04, 0.32, 2, 0.015), standMat);
    seat.position.y = 0.48;
    g.add(seat);
    for (const [lx, lz] of [
      [-0.12, -0.12],
      [0.12, -0.12],
      [-0.12, 0.12],
      [0.12, 0.12],
    ]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.012, 0.48, 8), standMat);
      leg.position.set(lx * 1.1, 0.24, lz * 1.1);
      g.add(leg);
    }
  } else {
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.52, 8), standMat);
      leg.position.set(Math.cos(a) * 0.14, 0.26, Math.sin(a) * 0.14);
      g.add(leg);
    }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.012, 8, 20), standMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.5;
    g.add(ring);
  }

  const jugPts = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(0.14, 0),
    new THREE.Vector2(0.145, 0.12),
    new THREE.Vector2(0.135, 0.16),
    new THREE.Vector2(0.145, 0.28),
    new THREE.Vector2(0.135, 0.36),
    new THREE.Vector2(0.055, 0.43),
    new THREE.Vector2(0.045, 0.48),
  ];
  const jug = new THREE.Mesh(new THREE.LatheGeometry(jugPts, 20), jugMat);
  jug.position.y = 0.5;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 14), capMat);
  cap.position.y = 0.99;
  g.add(jug, cap);
  return g;
}

function buildGymBench(x: number, y: number, z: number, rotY = 0): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  const gFrameMat = new THREE.MeshStandardMaterial({ color: "#111827", metalness: 0.5, roughness: 0.45 });
  const gPadMat = new THREE.MeshStandardMaterial({ color: "#991b1b", roughness: 0.52 });

  const gymBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.0, 10), gFrameMat);
  gymBeam.rotation.x = Math.PI / 2;
  gymBeam.position.y = 0.24;
  gymBeam.castShadow = true;

  for (const lz of [-0.42, 0.42]) {
    const foot = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.04, 0.05, 2, 0.01), gFrameMat);
    foot.position.set(0, 0.02, lz);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.28, 8), gFrameMat);
    post.position.set(0, 0.14, lz);
    g.add(foot, post);
  }

  const gymPad = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.08, 0.92, 4, 0.03), gPadMat);
  gymPad.position.set(0, 0.46, -0.04);
  gymPad.rotation.x = 0.42;
  gymPad.castShadow = true;
  g.add(gymBeam, gymPad);
  return g;
}

function buildPrayerTable(x: number, y: number, z: number, rotY: number, textures: TourTextures): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  addShadow(g, textures.contactShadow, 2.75, 0.9, 0.012);

  const altarWoodMat = new THREE.MeshStandardMaterial({ map: textures.woodDoor, roughness: 0.46 });
  const tblTop = new THREE.Mesh(new RoundedBoxGeometry(2.65, 0.045, 0.7, 2, 0.01), altarWoodMat);
  tblTop.position.set(0, 0.74, 0);
  tblTop.castShadow = true;
  tblTop.receiveShadow = true;
  g.add(tblTop);

  for (const [lx, lz] of [
    [-1.24, -0.29],
    [1.24, -0.29],
    [-1.24, 0.29],
    [1.24, 0.29],
  ]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.74, 0.05), altarWoodMat);
    leg.position.set(lx, 0.37, lz);
    leg.castShadow = true;
    g.add(leg);
  }
  const longStretch = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.035, 0.035), altarWoodMat);
  longStretch.position.set(0, 0.16, 0);
  g.add(longStretch);
  for (const sxEnd of [-1.24, 1.24]) {
    const endStretch = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, 0.58), altarWoodMat);
    endStretch.position.set(sxEnd, 0.16, 0);
    g.add(endStretch);
  }

  // Khối đá nghệ thuật & đế gỗ lũa trên góc bàn
  const woodRoot = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.14, 0.18, 3, 0.04), new THREE.MeshStandardMaterial({ color: "#b9773f", roughness: 0.6 }));
  woodRoot.position.set(0.92, 0.83, 0);
  const artStone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.15, 1), new THREE.MeshStandardMaterial({ color: "#64748b", roughness: 0.55 }));
  artStone.scale.set(1.0, 1.35, 0.68);
  artStone.position.set(0.92, 0.98, 0);
  g.add(woodRoot, artStone);
  return g;
}

function buildAltarT1(x: number, y: number, z: number, rotY: number, textures: TourTextures): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  addShadow(g, textures.contactShadow, 1.95, 0.7, 0.012);

  const altarClothMat = new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.68 });
  const woodMat = new THREE.MeshStandardMaterial({ map: textures.woodDoor, roughness: 0.5 });
  const candleMat = new THREE.MeshStandardMaterial({ color: "#fef3c7", emissive: "#f59e0b", emissiveIntensity: 0.65 });

  const body = new THREE.Mesh(new RoundedBoxGeometry(1.85, 0.86, 0.52, 3, 0.03), altarClothMat);
  body.position.set(0, 0.43, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const jesus = buildJesusStatue(0.4);
  jesus.position.set(-0.2, 0.86, 0);
  const mary = buildMaryStatue(0.38);
  mary.position.set(0.2, 0.86, 0);
  g.add(jesus, mary);

  for (const cx of [-0.42, 0.42]) {
    const baseC = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.14, 10), woodMat);
    baseC.position.set(cx, 0.93, 0);
    const bulbC = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), candleMat);
    bulbC.position.set(cx, 1.02, 0);
    g.add(baseC, bulbC);
  }

  // Khung ảnh Cha Thánh Don Bosco bên phải & chồng sách kinh bên trái (khớp ảnh bàn thờ T1 thật)
  const dbGroup = new THREE.Group();
  dbGroup.position.set(0.56, 0.86 + 0.14, 0.06);
  dbGroup.rotation.y = -0.18;
  dbGroup.rotation.x = -0.12;
  const dbBack = new THREE.Mesh(new RoundedBoxGeometry(0.21, 0.29, 0.016, 2, 0.004), woodMat);
  const dbFace = new THREE.Mesh(new THREE.PlaneGeometry(0.195, 0.275), new THREE.MeshStandardMaterial({ map: textures.t1DonBosco, roughness: 0.38 }));
  dbFace.position.z = 0.009;
  dbGroup.add(dbBack, dbFace);
  g.add(dbGroup);

  for (const [bi, col] of ["#7f1d1d", "#1e3a8a", "#064e3b"].entries()) {
    const bk = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.032, 0.17, 2, 0.005), new THREE.MeshStandardMaterial({ color: col, roughness: 0.72 }));
    bk.position.set(-0.62, 0.876 + bi * 0.034, 0.02);
    bk.rotation.y = bi * 0.06;
    g.add(bk);
  }
  return g;
}

function buildAltarT2(x: number, y: number, z: number, rotY: number, textures: TourTextures): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  addShadow(g, textures.contactShadow, 0.56, 0.64, 0.012);

  const altarWoodMat = new THREE.MeshStandardMaterial({ map: textures.woodDoor, roughness: 0.46 });
  const basePlate = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.06, 0.42, 2, 0.01), altarWoodMat);
  basePlate.position.set(0, 0.03, 0);
  basePlate.castShadow = true;
  const pedBody = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.13, 1.22, 4), altarWoodMat);
  pedBody.rotation.y = Math.PI / 4;
  pedBody.position.set(0, 0.06 + 0.61, 0);
  pedBody.castShadow = true;
  const topShelf = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.035, 0.56, 2, 0.008), altarWoodMat);
  topShelf.position.set(0, 1.298, 0);

  const jesus = buildJesusStatue(0.4);
  jesus.position.set(0.04, 1.315, -0.13);
  jesus.rotation.y = -Math.PI / 2;
  const mary = buildMaryStatue(0.38);
  mary.position.set(0.04, 1.315, 0.12);
  mary.rotation.y = -Math.PI / 2;

  // Khung ảnh Thánh Tổng lãnh Thiên thần Micae & nến Phục Sinh trắng có thập giá đỏ (khớp ảnh bàn thờ T2 thật)
  const smGroup = new THREE.Group();
  smGroup.position.set(0.05, 1.315 + 0.105, -0.22);
  smGroup.rotation.y = -Math.PI / 2 + 0.16;
  smGroup.rotation.z = 0.08;
  const smBack = new THREE.Mesh(new RoundedBoxGeometry(0.015, 0.21, 0.15, 2, 0.004), altarWoodMat);
  const smFace = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.2), new THREE.MeshStandardMaterial({ map: textures.t2StMichael, roughness: 0.4 }));
  smFace.rotation.y = Math.PI / 2;
  smFace.position.x = -0.009;
  smGroup.add(smBack, smFace);

  const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.045, 0.014, 14), new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.25 }));
  saucer.position.set(-0.08, 1.322, 0.02);
  const paschalCandle = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.11, 14), new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.45 }));
  paschalCandle.position.set(-0.08, 1.384, 0.02);
  const redCrossMat = new THREE.MeshStandardMaterial({ color: "#b91c1c", roughness: 0.35 });
  const pcV = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.068, 0.01), redCrossMat);
  pcV.position.set(-0.116, 1.384, 0.02);
  const pcH = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.01, 0.04), redCrossMat);
  pcH.position.set(-0.116, 1.4, 0.02);

  g.add(basePlate, pedBody, topShelf, jesus, mary, smGroup, saucer, paschalCandle, pcV, pcH);
  return g;
}

/** Bồn cầu đặt chính giữa buồng vệ sinh (mặt hướng theo rotY, +Z cục bộ là phía trước). */
function buildToilet(parent: THREE.Object3D, x: number, y: number, z: number, rotY = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  const ceramic = new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.15 });

  const bowlPts = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(0.12, 0),
    new THREE.Vector2(0.11, 0.18),
    new THREE.Vector2(0.19, 0.36),
    new THREE.Vector2(0.16, 0.4),
    new THREE.Vector2(0.01, 0.34),
  ];
  const bowl = new THREE.Mesh(new THREE.LatheGeometry(bowlPts, 18), ceramic);
  bowl.position.set(0, 0, 0.08);
  bowl.castShadow = true;
  const tank = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.36, 0.17, 3, 0.025), ceramic);
  tank.position.set(0, 0.54, -0.14);
  tank.castShadow = true;
  g.add(bowl, tank);
  parent.add(g);
}

/** Giá treo quần áo inox kèm móc áo, túi đeo & tai nghe (khớp giá treo đồ và quần áo.jpg). */
function buildClothesRack(x: number, y: number, z: number, rotY = 0): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  const chromeMat = new THREE.MeshStandardMaterial({ color: "#cbd5e1", metalness: 0.8, roughness: 0.22 });
  const darkMat = new THREE.MeshStandardMaterial({ color: "#1e293b", roughness: 0.55 });

  for (const lz of [-0.68, 0.68]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.54, 8), chromeMat);
    leg.position.set(0, 0.77, lz);
    leg.castShadow = true;
    const footBar = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 8), chromeMat);
    footBar.rotation.z = Math.PI / 2;
    footBar.position.set(0, 0.02, lz);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), chromeMat);
    knob.position.set(0, 1.54, lz);
    g.add(leg, footBar, knob);
  }
  const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.48, 8), chromeMat);
  topBar.rotation.x = Math.PI / 2;
  topBar.position.set(0, 1.53, 0);
  const lowBar = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 1.36, 8), chromeMat);
  lowBar.rotation.x = Math.PI / 2;
  lowBar.position.set(0, 0.14, 0);
  g.add(topBar, lowBar);

  const garmentPalette = ["#334155", "#f8fafc", "#f1f5f9", "#5b728c", "#1e293b", "#d6ccb8", "#f8fafc", "#475569", "#e2e8f0"];
  garmentPalette.forEach((col, i) => {
    const gz = -0.52 + i * 0.13;
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.004, 6, 12), chromeMat);
    hook.position.set(0, 1.49, gz);
    const shirt = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.56 + (i % 2) * 0.08, 0.075, 2, 0.015), new THREE.MeshStandardMaterial({ color: col, roughness: 0.84 }));
    shirt.position.set(0, 1.16, gz);
    shirt.castShadow = true;
    g.add(hook, shirt);
  });

  // Túi đeo chéo & tai nghe treo đầu thanh inox
  const bagStrap = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.45, 0.02), darkMat);
  bagStrap.position.set(0, 1.32, -0.64);
  const bag = new THREE.Mesh(new RoundedBoxGeometry(0.12, 0.24, 0.18, 2, 0.02), darkMat);
  bag.position.set(0, 1.02, -0.64);
  const headphones = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.012, 6, 12), darkMat);
  headphones.position.set(0, 1.46, 0.62);
  g.add(bagStrap, bag, headphones);
  return g;
}

/** Vòi tắm truyền thống đơn giản đi ống dọc sát tường bên phải lên trên cùng 1 nắm vòi sen + xô nước. */
function buildSimpleWallShower(parent: THREE.Object3D, x: number, y: number, z: number, rotY = 0, bucketColor = "#2563eb") {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  const pipeMat = new THREE.MeshStandardMaterial({ color: "#cbd5e1", metalness: 0.65, roughness: 0.28 });
  const valveMat = new THREE.MeshStandardMaterial({ color: "#94a3b8", metalness: 0.72, roughness: 0.25 });
  const bucketMat = new THREE.MeshStandardMaterial({ color: bucketColor, roughness: 0.45 });

  // Ống nước đứng đi sát tường (từ van khóa lên cao 2.0m)
  const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 1.35, 8), pipeMat);
  riser.position.set(0, 1.325, 0.025);
  for (const cy of [0.95, 1.55]) {
    const clip = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.022, 0.04), pipeMat);
    clip.position.set(0, cy, 0.015);
    g.add(clip);
  }

  // Van vặn nước đơn giản & vòi xả thấp xuống xô
  const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.055, 8), valveMat);
  valve.rotation.x = Math.PI / 2;
  valve.position.set(0, 0.92, 0.045);
  const lowTap = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.11, 8), pipeMat);
  lowTap.rotation.x = Math.PI / 2;
  lowTap.position.set(0, 0.68, 0.075);

  // Đoạn ống vươn ngắn & 1 nắm vòi sen đơn giản
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.14, 8), pipeMat);
  neck.rotation.x = Math.PI / 2 + 0.35;
  neck.position.set(0, 1.98, 0.09);
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.014, 0.055, 12), valveMat);
  head.rotation.x = 0.45;
  head.position.set(0, 1.94, 0.16);

  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.105, 0.26, 14), bucketMat);
  bucket.position.set(0, 0.13, 0.22);

  g.add(riser, valve, lowTap, neck, head, bucket);
  parent.add(g);
}

/** Dựng nhóm nội thất có thể sắp xếp (Admin edit) cho từng tầng và đồng bộ collider. */
export function buildMovableFurnitureGroup(items: FurnitureItem[], floor: 1 | 2, textures: TourTextures): DynamicFurnitureResult {
  const group = new THREE.Group();
  const colliders: ColliderBox[] = [];
  const fanBlades: THREE.Object3D[] = [];
  const itemGroups = new Map<string, THREE.Group>();
  const baseY = floor === 2 ? Y_F2 : Y_F1;

  for (const item of items) {
    if (item.floor !== floor) continue;
    let obj: THREE.Group;
    if (item.kind === "bed") {
      obj = buildBed(item.x, baseY, item.z, item.rotY, textures, item.color || "#475569");
    } else if (item.kind === "bunk_bed") {
      obj = buildBunkBed(item.x, baseY, item.z, item.rotY, textures, item.color || "#5b728c");
    } else if (item.kind === "desk_pc") {
      obj = buildDeskWithPC(item.x, baseY, item.z, item.rotY, textures);
    } else if (item.kind === "standing_desk") {
      obj = buildStandingDesk(item.x, baseY, item.z, item.rotY, textures);
    } else if (item.kind === "round_table") {
      obj = buildRoundTable(item.x, baseY, item.z, item.rotY, textures);
    } else if (item.kind === "chair") {
      obj = buildPlasticChair(item.color || "#b94a48", item.x, baseY, item.z, item.rotY);
    } else if (item.kind === "wardrobe") {
      obj = buildWardrobe(item.x, baseY, item.z, item.rotY, textures);
    } else if (item.kind === "fan") {
      const f = buildStandingFan(item.x, baseY, item.z, item.rotY, item.color || "#d97742");
      obj = f.group;
      fanBlades.push(f.blades);
    } else if (item.kind === "gym_bench") {
      obj = buildGymBench(item.x, baseY, item.z, item.rotY);
    } else if (item.kind === "prayer_table") {
      obj = buildPrayerTable(item.x, baseY, item.z, item.rotY, textures);
    } else if (item.kind === "altar_t1") {
      obj = buildAltarT1(item.x, baseY, item.z, item.rotY, textures);
    } else if (item.kind === "altar_t2") {
      obj = buildAltarT2(item.x, baseY, item.z, item.rotY, textures);
    } else if (item.kind === "clothes_rack") {
      obj = buildClothesRack(item.x, baseY, item.z, item.rotY);
    } else {
      obj = buildWaterDispenser(item.x, baseY, item.z, item.id === "s1-jug-stair");
    }

    obj.userData.furnitureId = item.id;
    obj.traverse((child) => {
      child.userData.furnitureId = item.id;
    });
    group.add(obj);
    itemGroups.set(item.id, obj);
    colliders.push(computeFurnitureCollider(item));
  }

  return { group, colliders, fanBlades, itemGroups };
}

/** Biển tên phòng 3D gắn ngay cạnh cửa từng phòng ngủ (P.1 – P.5). */
function buildRoomDoorplate(code: string): THREE.Group {
  const g = new THREE.Group();
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 112;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#1e1b4b";
  ctx.fillRect(0, 0, 256, 112);
  ctx.strokeStyle = "#a78bfa";
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 240, 96);
  ctx.fillStyle = "#f8fafc";
  ctx.font = "800 54px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(code, 128, 58);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const plate = new THREE.Mesh(
    new RoundedBoxGeometry(0.32, 0.14, 0.02, 2, 0.006),
    new THREE.MeshStandardMaterial({ color: "#312e81", roughness: 0.4 })
  );
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(0.3, 0.125),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.3 })
  );
  face.position.z = 0.012;
  g.add(plate, face);
  return g;
}

/** Xây dựng các hạng mục nội thất cố định (nhà xe, sảnh sinh hoạt, bàn thờ, WC, đèn trần). */
export function buildInterior(
  floor1Group: THREE.Group,
  floor2Group: THREE.Group,
  colliders: ColliderBox[],
  textures: TourTextures
): InteriorFX {
  const nightLights: THREE.Light[] = [];
  const emissiveBulbs: THREE.MeshStandardMaterial[] = [];

  const addCeilingLight = (parent: THREE.Object3D, x: number, y: number, z: number, color = "#ffe6c2", dist = 9.5) => {
    const mat = new THREE.MeshStandardMaterial({ color: "#f8fafc", emissive: color, emissiveIntensity: 0.25, roughness: 0.25 });
    emissiveBulbs.push(mat);
    const housing = new THREE.Mesh(new RoundedBoxGeometry(0.92, 0.03, 0.1, 2, 0.008), new THREE.MeshStandardMaterial({ color: "#cbd5e1", metalness: 0.5 }));
    housing.position.set(x, y + 0.02, z);
    const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.85, 10), mat);
    bulb.rotation.z = Math.PI / 2;
    bulb.position.set(x, y - 0.01, z);
    parent.add(housing, bulb);
    const light = new THREE.PointLight(color, 0.45, dist, 1.55);
    light.position.set(x, y - 0.2, z);
    parent.add(light);
    nightLights.push(light);
  };

  // =========================================================================
  // 1. NHÀ ĐỂ XE (P.XE — khớp 02:32, 02:36)
  // =========================================================================
  const bike1 = buildMotorbike("#111827", textures.contactShadow);
  bike1.position.set(sx(128), Y_F1 - 0.04, sz(160));
  bike1.rotation.y = Math.PI / 2;
  const bike2 = buildMotorbike("#334155", textures.contactShadow);
  bike2.position.set(sx(130), Y_F1 - 0.04, sz(186));
  bike2.rotation.y = Math.PI / 2 - 0.15;
  const bike3 = buildMotorbike("#7f1d1d", textures.contactShadow);
  bike3.position.set(sx(130), Y_F1 - 0.04, sz(212));
  bike3.rotation.y = Math.PI / 2 + 0.1;
  floor1Group.add(bike1, bike2, bike3);

  const steelMat = new THREE.MeshStandardMaterial({ color: "#cbd5e1", metalness: 0.6, roughness: 0.35 });
  const brickBase = new THREE.MeshStandardMaterial({ map: textures.redBrick, roughness: 0.88 });
  const woodBenchMat = new THREE.MeshStandardMaterial({ map: textures.woodDoor, roughness: 0.52 });
  addRoundedBox(floor1Group, sx(137), Y_F1 - 0.04, sz(112), 2.1, 0.58, 0.58, brickBase, colliders, 0.01);
  for (const sy of [0.6, 1.15, 1.7]) {
    addRoundedBox(floor1Group, sx(137), Y_F1 - 0.04 + sy, sz(112), 2.1, 0.035, 0.58, steelMat, undefined, 0.008);
  }
  addRoundedBox(floor1Group, sx(131), Y_F1 + 0.58, sz(112), 0.52, 0.34, 0.42, new THREE.MeshStandardMaterial({ color: "#c29b38", roughness: 0.65 }));
  addRoundedBox(floor1Group, sx(144), Y_F1 + 0.58, sz(112), 0.48, 0.32, 0.4, new THREE.MeshStandardMaterial({ color: "#508060", roughness: 0.65 }));

  addRoundedBox(floor1Group, sx(153), Y_F1 - 0.04, sz(138), 0.36, 0.42, 1.2, woodBenchMat, colliders);
  const sprayer = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.38, 14), new THREE.MeshStandardMaterial({ color: "#d96629", roughness: 0.42 }));
  sprayer.position.set(sx(153), Y_F1 + 0.57, sz(142));
  floor1Group.add(sprayer);

  // =========================================================================
  // 2. SẢNH CHUNG TẦNG 1 (hạng mục gắn tường cố định; bàn thờ, ghế, ghế gym & bình nước cho Admin sửa)
  // =========================================================================
  const altarWoodMat = new THREE.MeshStandardMaterial({ map: textures.woodDoor, roughness: 0.46 });
  const plaque = new THREE.Mesh(
    new THREE.PlaneGeometry(0.24, 0.74),
    new THREE.MeshStandardMaterial({ map: textures.t1JosPlaque, transparent: true, alphaTest: 0.25, roughness: 0.42 })
  );
  plaque.position.set(sx(277), Y_F1 + 2.08, sz(199) + 0.092);
  const wallCrossV = new THREE.Mesh(new RoundedBoxGeometry(0.05, 0.36, 0.03, 2, 0.008), altarWoodMat);
  wallCrossV.position.set(sx(277), Y_F1 + 1.54, sz(199) + 0.09);
  const wallCrossH = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.05, 0.03, 2, 0.008), altarWoodMat);
  wallCrossH.position.set(sx(277), Y_F1 + 1.62, sz(199) + 0.09);
  floor1Group.add(plaque, wallCrossV, wallCrossH);

  // Bảng đọc kinh Sảnh chung T1 (chữ viết tay từ DB) + khay bút lông bảng & Bảng mã QR anh em (click để mở chi tiết)
  const boardZ = sz(199) + 0.095;
  const wbGroup = new THREE.Group();
  wbGroup.position.set(sx(311), Y_F1 + 1.55, boardZ);
  const wbFrame = new THREE.Mesh(
    new RoundedBoxGeometry(1.48, 0.84, 0.028, 2, 0.008),
    new THREE.MeshStandardMaterial({ color: "#94a3b8", metalness: 0.55, roughness: 0.35 })
  );
  wbFrame.castShadow = true;
  const wbFace = new THREE.Mesh(
    new THREE.PlaneGeometry(1.42, 0.78),
    new THREE.MeshStandardMaterial({ map: textures.whiteboard, roughness: 0.28 })
  );
  wbFace.position.z = 0.016;
  const tray = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.02, 0.055),
    new THREE.MeshStandardMaterial({ color: "#64748b", metalness: 0.5, roughness: 0.35 })
  );
  tray.position.set(0, -0.43, 0.028);
  const blueMarker = new THREE.Mesh(
    new THREE.CylinderGeometry(0.008, 0.008, 0.11, 8),
    new THREE.MeshStandardMaterial({ color: "#1d4ed8", roughness: 0.4 })
  );
  blueMarker.rotation.z = Math.PI / 2;
  blueMarker.position.set(-0.08, -0.41, 0.036);
  const redMarker = new THREE.Mesh(
    new THREE.CylinderGeometry(0.008, 0.008, 0.11, 8),
    new THREE.MeshStandardMaterial({ color: "#b91c1c", roughness: 0.4 })
  );
  redMarker.rotation.z = Math.PI / 2;
  redMarker.position.set(0.06, -0.41, 0.036);
  const eraser = new THREE.Mesh(
    new RoundedBoxGeometry(0.09, 0.024, 0.038, 2, 0.005),
    new THREE.MeshStandardMaterial({ color: "#1e293b", roughness: 0.7 })
  );
  eraser.position.set(-0.19, -0.405, 0.034);
  wbGroup.add(wbFrame, wbFace, tray, blueMarker, redMarker, eraser);
  floor1Group.add(wbGroup);

  const qrBoardGroup = new THREE.Group();
  qrBoardGroup.position.set(sx(335.5), Y_F1 + 1.55, boardZ);
  const qrFrame = new THREE.Mesh(
    new RoundedBoxGeometry(0.68, 0.84, 0.028, 2, 0.008),
    new THREE.MeshStandardMaterial({ color: "#475569", metalness: 0.35, roughness: 0.42 })
  );
  qrFrame.castShadow = true;
  const qrFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.62, 0.78),
    new THREE.MeshStandardMaterial({ map: textures.qrBoard, roughness: 0.3 })
  );
  qrFace.position.z = 0.016;
  qrBoardGroup.add(qrFrame, qrFace);
  qrBoardGroup.traverse((obj) => {
    obj.userData.interactiveBoard = "qr";
  });
  floor1Group.add(qrBoardGroup);

  addCeilingLight(floor1Group, sx(274), Y_F1 + 3.05, sz(224), "#ffe6c2", 10);

  // Đèn trần phòng P.1, P.2, P.3 & Thiết bị WC / Phòng giặt thau cố định
  addCeilingLight(floor1Group, sx(205), Y_F1 + 3.05, sz(132));
  addCeilingLight(floor1Group, sx(310), Y_F1 + 3.05, sz(132));
  addCeilingLight(floor1Group, sx(412), Y_F1 + 3.05, sz(190));

  // Biển tên phòng P.1, P.2, P.3 trên Tầng 1
  const plateP1 = buildRoomDoorplate("P.1");
  plateP1.position.set(sx(206), Y_F1 + 1.85, sz(198) + 0.092);
  const plateP2 = buildRoomDoorplate("P.2");
  plateP2.position.set(sx(359), Y_F1 + 2.66, sz(198) + 0.092);
  const plateP3In = buildRoomDoorplate("P.3");
  plateP3In.position.set(sx(376) - 0.092, Y_F1 + 1.85, sz(216));
  plateP3In.rotation.y = -Math.PI / 2;
  const plateP3Porch = buildRoomDoorplate("P.3");
  plateP3Porch.position.set(sx(448) + 0.092, Y_F1 + 1.85, sz(238));
  plateP3Porch.rotation.y = Math.PI / 2;
  floor1Group.add(plateP1, plateP2, plateP3In, plateP3Porch);

  // WC P.2 (cửa phía Tây): bồn cầu giữa tường Đông, ống vòi sen sát tường phải (Nam) + xô ĐỎ
  buildToilet(floor1Group, sx(448) - 0.36, Y_F1, sz(87.5), -Math.PI / 2);
  buildSimpleWallShower(floor1Group, sx(418), Y_F1, sz(108) - 0.09, Math.PI, "#dc2626");

  // Hai phòng WC ngoài (cửa phía Nam): bồn cầu giữa tường Bắc, ống vòi sen sát tường phải (Đông) + xô ĐỎ
  buildToilet(floor1Group, sx(526.5), 0.1, sz(15) + 0.36, 0);
  buildSimpleWallShower(floor1Group, sx(553) - 0.09, 0.1, sz(52), -Math.PI / 2, "#dc2626");
  buildToilet(floor1Group, sx(579.5), 0.1, sz(15) + 0.36, 0);
  buildSimpleWallShower(floor1Group, sx(606) - 0.09, 0.1, sz(52), -Math.PI / 2, "#dc2626");

  // Phòng giặt đồ (ô Đông P.WC_NGOAI): có thêm 1 bồn cầu giữa tường Bắc + thau giặt tay bên tường Tây
  buildToilet(floor1Group, sx(632.5), 0.1, sz(15) + 0.36, 0);
  colliders.push({ minX: sx(632.5) - 0.24, maxX: sx(632.5) + 0.24, minZ: sz(15), maxZ: sz(15) + 0.72, minY: 0.1, maxY: 1.0 });

  const soapWaterMat = new THREE.MeshStandardMaterial({ color: "#bae6fd", transparent: true, opacity: 0.78, roughness: 0.1 });
  const washCurbMat = new THREE.MeshStandardMaterial({ color: "#cbd5e1", roughness: 0.65 });
  addRoundedBox(floor1Group, sx(615), 0.1, sz(56), 0.62, 0.08, 2.15, washCurbMat, undefined, 0.01);

  for (const [bx, bz, rTop, col, filled] of [
    [sx(616), sz(42), 0.26, "#2563eb", true],
    [sx(616), sz(56), 0.25, "#ea580c", true],
    [sx(616), sz(70), 0.24, "#cbd5e1", false],
  ] as const) {
    const basinPts = [
      new THREE.Vector2(0.01, 0),
      new THREE.Vector2(rTop * 0.72, 0),
      new THREE.Vector2(rTop, 0.22),
      new THREE.Vector2(rTop + 0.03, 0.24),
      new THREE.Vector2(rTop - 0.01, 0.22),
      new THREE.Vector2(rTop * 0.68, 0.03),
      new THREE.Vector2(0.01, 0.03),
    ];
    const bMat = new THREE.MeshStandardMaterial({ color: col, roughness: col === "#cbd5e1" ? 0.25 : 0.48, metalness: col === "#cbd5e1" ? 0.75 : 0.05 });
    const basinMesh = new THREE.Mesh(new THREE.LatheGeometry(basinPts, 20), bMat);
    basinMesh.position.set(bx, 0.18, bz);
    basinMesh.castShadow = true;
    floor1Group.add(basinMesh);
    if (filled) {
      const wat = new THREE.Mesh(new THREE.CircleGeometry(rTop * 0.88, 18), soapWaterMat);
      wat.rotation.x = -Math.PI / 2;
      wat.position.set(bx, 0.34, bz);
      floor1Group.add(wat);
    }
    colliders.push({ minX: bx - rTop, maxX: bx + rTop, minZ: bz - rTop, maxZ: bz + rTop, minY: 0.1, maxY: 0.45 });
  }
  for (const fz of [sz(46), sz(66)]) {
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.16, 8), steelMat);
    spout.rotation.z = Math.PI / 2;
    spout.position.set(sx(608), 0.68, fz);
    floor1Group.add(spout);
  }
  addRoundedBox(floor1Group, sx(636), 0.1, sz(58), 0.28, 0.22, 0.28, new THREE.MeshStandardMaterial({ color: "#1d4ed8", roughness: 0.5 }), undefined, 0.02);
  const detBottle = new THREE.Mesh(new RoundedBoxGeometry(0.09, 0.26, 0.14, 2, 0.02), new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.4 }));
  detBottle.position.set(sx(614), 0.31, sz(34));
  floor1Group.add(detBottle);

  // =========================================================================
  // 3. SẢNH NGUYỆN TẦNG 2 (Ảnh Chúa Phục Sinh & Lòng Chúa Thương Xót gắn tường thật)
  // =========================================================================
  const pedX = sx(376);
  const pedZ = sz(186);
  const iconBack = new THREE.Mesh(new RoundedBoxGeometry(0.02, 0.36, 0.24, 2, 0.005), altarWoodMat);
  iconBack.position.set(pedX - 0.092, Y_F2 + 1.88, pedZ);
  const iconFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.22, 0.34),
    new THREE.MeshStandardMaterial({ map: textures.t2DivineMercy, roughness: 0.38 })
  );
  iconFace.rotation.y = -Math.PI / 2;
  iconFace.position.set(pedX - 0.104, Y_F2 + 1.88, pedZ);
  const risenChrist = new THREE.Mesh(
    new THREE.PlaneGeometry(0.46, 0.68),
    new THREE.MeshStandardMaterial({ map: textures.t2RisenChrist, transparent: true, alphaTest: 0.25, roughness: 0.4 })
  );
  risenChrist.rotation.y = -Math.PI / 2;
  risenChrist.position.set(pedX - 0.102, Y_F2 + 2.48, pedZ);
  floor2Group.add(iconBack, iconFace, risenChrist);

  addCeilingLight(floor2Group, sx(280), Y_F2 + 3.05, sz(198), "#ffe6c2", 10);

  // Giá treo quần áo inox chi tiết góc Đông P.4 + Đèn trần P.4, P.5 & Thiết bị WC T2 (xô XANH DƯƠNG)
  floor2Group.add(buildClothesRack(sx(371), Y_F2, sz(119), 0));

  // Biển tên phòng P.4, P.5 trên Tầng 2
  const plateP4 = buildRoomDoorplate("P.4");
  plateP4.position.set(sx(185), Y_F2 + 2.66, sz(145) + 0.092);
  const plateP5 = buildRoomDoorplate("P.5");
  plateP5.position.set(sx(376) - 0.092, Y_F2 + 1.85, sz(214));
  plateP5.rotation.y = -Math.PI / 2;
  floor2Group.add(plateP4, plateP5);

  addCeilingLight(floor2Group, sx(270), Y_F2 + 3.05, sz(106));
  // WC P.4 (cửa phía Tây): bồn cầu giữa tường Đông, ống vòi sen sát tường phải (Nam) + xô XANH
  buildToilet(floor2Group, sx(448) - 0.36, Y_F2, sz(85.5), -Math.PI / 2);
  buildSimpleWallShower(floor2Group, sx(418), Y_F2, sz(104) - 0.09, Math.PI, "#2563eb");
  // WC P.5 (đã hoán đổi vị trí): bồn cầu sang tường Đông, vòi sen + xô XANH sang tường Bắc
  buildToilet(floor2Group, sx(448) - 0.36, Y_F2, sz(120.5), -Math.PI / 2);
  buildSimpleWallShower(floor2Group, sx(412), Y_F2, sz(104) + 0.09, 0, "#2563eb");
  addCeilingLight(floor2Group, sx(412), Y_F2 + 3.05, sz(206));

  return { nightLights, emissiveBulbs, qrBoardGroup };
}
