import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import {
  DRIVEWAY_SLOPE,
  F1_CLEAR_H,
  F2_WALL_H,
  GATE_ELEVATION,
  LOT,
  MAIN_GATE,
  SLAB_T,
  STAIR,
  WALL_THICK,
  Y_F1,
  Y_F2,
  Y_GROUND,
  Y_ROOF,
  sm,
  sx,
  sz,
  type ColliderBox,
} from "./layout";
import type { TourTextures } from "./textures";

export interface AnimatedDoor {
  pivot: THREE.Group;
  worldPos: THREE.Vector3;
  closedAngle: number;
  openAngle: number;
  currentAngle: number;
  floor: 1 | 2;
}

export interface SlidingGate {
  group: THREE.Group;
  closedX: number;
  openX: number;
  currentX: number;
  worldPos: THREE.Vector3;
}

export interface ArchitectureResult {
  colliders: ColliderBox[];
  doors: AnimatedDoor[];
  slidingGates: SlidingGate[];
  floor1Group: THREE.Group;
  floor2Group: THREE.Group;
  roofGroup: THREE.Group;
  nightLights: THREE.Light[];
  emissiveBulbs: THREE.MeshStandardMaterial[];
}

interface WallOpening {
  kind: "door" | "window";
  start: number;
  end: number;
  height?: number;
  sill?: number;
  doorStyle?: "doubleBlue" | "louverWhite" | "wood" | "wcBlue" | "panelGrey";
  swingDir?: 1 | -1;
}

function addBox(
  parent: THREE.Object3D,
  x1: number,
  x2: number,
  y1: number,
  y2: number,
  z1: number,
  z2: number,
  mat: THREE.Material,
  colliders?: ColliderBox[],
  castShadow = true,
  receiveShadow = true
) {
  const minX = Math.min(x1, x2);
  const maxX = Math.max(x1, x2);
  const minY = Math.min(y1, y2);
  const maxY = Math.max(y1, y2);
  const minZ = Math.min(z1, z2);
  const maxZ = Math.max(z1, z2);
  const w = maxX - minX;
  const h = maxY - minY;
  const d = maxZ - minZ;
  if (w < 0.005 || h < 0.005 || d < 0.005) return null;
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set((minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  parent.add(mesh);
  if (colliders) colliders.push({ minX, maxX, minY, maxY, minZ, maxZ });
  return mesh;
}

function buildWallWithOpenings(opts: {
  parent: THREE.Object3D;
  axis: "x" | "z";
  fixed: number;
  start: number;
  end: number;
  yBase: number;
  height: number;
  thickness?: number;
  mat: THREE.Material;
  colliders: ColliderBox[];
  openings?: WallOpening[];
  doors: AnimatedDoor[];
  textures: TourTextures;
  floor: 1 | 2;
  trimMat: THREE.Material;
  breezeVent?: boolean;
}) {
  const {
    parent,
    axis,
    fixed,
    start,
    end,
    yBase,
    height,
    thickness = WALL_THICK,
    mat,
    colliders,
    openings = [],
    doors,
    textures,
    floor,
    trimMat,
    breezeVent = false,
  } = opts;

  const sorted = [...openings].sort((a, b) => a.start - b.start);
  const halfT = thickness / 2;

  const placeSlab = (s: number, e: number, y1: number, y2: number, withCollider: boolean) => {
    if (e - s < 0.02 || y2 - y1 < 0.02) return;
    if (axis === "x") {
      addBox(parent, s, e, y1, y2, fixed - halfT, fixed + halfT, mat, withCollider ? colliders : undefined);
    } else {
      addBox(parent, fixed - halfT, fixed + halfT, y1, y2, s, e, mat, withCollider ? colliders : undefined);
    }
  };

  let cursor = start;
  const frameMat = new THREE.MeshStandardMaterial({ color: "#cbd5e1", roughness: 0.45, metalness: 0.15 });
  const sillMat = new THREE.MeshStandardMaterial({ color: "#dbe2ec", roughness: 0.6 });
  const breezeMat = new THREE.MeshStandardMaterial({ map: textures.breezeBlockRed, roughness: 0.82 });
  const barMat = new THREE.MeshStandardMaterial({ color: "#475569", roughness: 0.4, metalness: 0.55 });
  const handleMat = new THREE.MeshStandardMaterial({ color: "#cbd5e1", roughness: 0.25, metalness: 0.85 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: "#bae6fd",
    transparent: true,
    opacity: 0.42,
    roughness: 0.08,
    metalness: 0.15,
  });
  const woodLeafMat = new THREE.MeshStandardMaterial({ map: textures.woodDoor, bumpMap: textures.woodBump, bumpScale: 0.015, roughness: 0.42 });
  const blueLeafMat = new THREE.MeshStandardMaterial({ map: textures.louverDoorBlue, bumpMap: textures.louverBump, bumpScale: 0.018, roughness: 0.48 });
  const whiteLeafMat = new THREE.MeshStandardMaterial({ map: textures.louverDoorWhite, bumpMap: textures.louverBump, bumpScale: 0.018, roughness: 0.52 });
  const greyPanelLeafMat = new THREE.MeshStandardMaterial({ map: textures.panelDoorGrey, bumpMap: textures.woodBump, bumpScale: 0.015, roughness: 0.48 });

  if (axis === "x") addBox(parent, start, end, yBase, yBase + 0.1, fixed - halfT - 0.006, fixed + halfT + 0.006, trimMat, undefined, false, true);
  else addBox(parent, fixed - halfT - 0.006, fixed + halfT + 0.006, yBase, yBase + 0.1, start, end, trimMat, undefined, false, true);

  for (const op of sorted) {
    if (op.start > cursor) placeSlab(cursor, op.start, yBase, yBase + height, true);

    if (op.kind === "window") {
      const sill = op.sill ?? 0.96;
      const winH = op.height ?? 1.18;
      placeSlab(op.start, op.end, yBase, yBase + sill, true);
      placeSlab(op.start, op.end, yBase + sill + winH, yBase + height, true);

      const wLen = op.end - op.start;
      const mid = (op.start + op.end) / 2;
      const winGroup = new THREE.Group();
      if (axis === "x") winGroup.position.set(mid, yBase + sill + winH / 2, fixed);
      else {
        winGroup.position.set(fixed, yBase + sill + winH / 2, mid);
        winGroup.rotation.y = Math.PI / 2;
      }

      const sillMesh = new THREE.Mesh(new RoundedBoxGeometry(wLen + 0.08, 0.05, thickness + 0.07, 2, 0.012), sillMat);
      sillMesh.position.y = -winH / 2 + 0.01;
      const topF = new THREE.Mesh(new THREE.BoxGeometry(wLen + 0.04, 0.05, thickness + 0.03), frameMat);
      topF.position.y = winH / 2 - 0.025;
      const leftF = new THREE.Mesh(new THREE.BoxGeometry(0.05, winH, thickness + 0.03), frameMat);
      leftF.position.x = -wLen / 2 + 0.025;
      const rightF = leftF.clone();
      rightF.position.x = wLen / 2 - 0.025;
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.035, winH - 0.08, thickness + 0.01), frameMat);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(wLen - 0.1, winH - 0.1, 0.02), glassMat);
      winGroup.add(sillMesh, topF, leftF, rightF, mullion, glass);

      for (let i = 1; i <= 4; i++) {
        const yOff = -winH / 2 + (i * winH) / 5;
        const hBar = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, wLen - 0.08, 6), barMat);
        hBar.rotation.z = Math.PI / 2;
        hBar.position.y = yOff;
        winGroup.add(hBar);
      }
      for (let sxOff = -wLen * 0.25; sxOff <= wLen * 0.26; sxOff += wLen * 0.25) {
        const vBar = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, winH - 0.08, 6), barMat);
        vBar.position.x = sxOff;
        winGroup.add(vBar);
      }

      // Ô gạch bông gió đỏ đất nung phía trên cửa sổ mặt tiền (00:04, 00:09, 00:17)
      if (breezeVent && yBase + sill + winH + 0.36 < yBase + height) {
        const vent = new THREE.Mesh(new THREE.BoxGeometry(wLen * 0.88, 0.2, thickness + 0.02), breezeMat);
        vent.position.y = winH / 2 + 0.24;
        winGroup.add(vent);
      }

      parent.add(winGroup);
    } else {
      const doorH = op.height ?? 2.15;
      placeSlab(op.start, op.end, yBase + doorH, yBase + height, false);

      const dLen = op.end - op.start;
      const mid = (op.start + op.end) / 2;

      const jambGroup = new THREE.Group();
      if (axis === "x") jambGroup.position.set(mid, yBase, fixed);
      else {
        jambGroup.position.set(fixed, yBase, mid);
        jambGroup.rotation.y = Math.PI / 2;
      }
      const jL = new THREE.Mesh(new THREE.BoxGeometry(0.05, doorH, thickness + 0.03), frameMat);
      jL.position.set(-dLen / 2 + 0.02, doorH / 2, 0);
      const jR = jL.clone();
      jR.position.x = dLen / 2 - 0.02;
      const jTop = new THREE.Mesh(new THREE.BoxGeometry(dLen, 0.05, thickness + 0.03), frameMat);
      jTop.position.set(0, doorH - 0.02, 0);
      jambGroup.add(jL, jR, jTop);

      if (height - doorH > 0.35) {
        if (op.doorStyle === "doubleBlue" && breezeVent) {
          // Ô bông gió gạch đỏ phía trên cửa chính (00:09, 00:17)
          const vent = new THREE.Mesh(new THREE.BoxGeometry(dLen * 0.82, 0.22, thickness + 0.025), breezeMat);
          vent.position.set(0, doorH + 0.24, 0);
          jambGroup.add(vent);
        } else {
          const transFrame = new THREE.Mesh(new THREE.BoxGeometry(dLen - 0.04, 0.34, thickness + 0.015), frameMat);
          transFrame.position.set(0, doorH + 0.22, 0);
          const tGlass = new THREE.Mesh(new THREE.BoxGeometry(dLen - 0.1, 0.26, 0.02), glassMat);
          tGlass.position.set(0, doorH + 0.22, 0);
          jambGroup.add(transFrame, tGlass);
          for (let b = -dLen * 0.28; b <= dLen * 0.29; b += dLen * 0.28) {
            const vb = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.28, 6), barMat);
            vb.position.set(b, doorH + 0.22, 0);
            jambGroup.add(vb);
          }
        }
      }
      parent.add(jambGroup);

      const style = op.doorStyle ?? "louverWhite";
      const leafMat =
        style === "doubleBlue"
          ? blueLeafMat
          : style === "wood"
            ? woodLeafMat
            : style === "panelGrey"
              ? greyPanelLeafMat
              : style === "wcBlue"
                ? blueLeafMat
                : whiteLeafMat;
      const swing = op.swingDir ?? 1;

      if (style === "doubleBlue") {
        const halfW = dLen / 2 - 0.03;
        for (const side of [-1, 1] as const) {
          const pivot = new THREE.Group();
          const hingeCoord = side === -1 ? op.start + 0.03 : op.end - 0.03;
          if (axis === "x") pivot.position.set(hingeCoord, yBase, fixed);
          else pivot.position.set(fixed, yBase, hingeCoord);

          const leaf = new THREE.Mesh(new RoundedBoxGeometry(halfW, doorH - 0.04, 0.048, 2, 0.008), leafMat);
          leaf.position.set(side === -1 ? halfW / 2 : -halfW / 2, doorH / 2, 0);
          leaf.castShadow = true;
          const handle = new THREE.Mesh(new RoundedBoxGeometry(0.025, 0.14, 0.09, 2, 0.006), handleMat);
          handle.position.set(side === -1 ? halfW - 0.09 : -(halfW - 0.09), 1.0, 0);
          if (axis === "z") pivot.rotation.y = Math.PI / 2;
          pivot.add(leaf, handle);
          parent.add(pivot);

          const closed = axis === "x" ? 0 : Math.PI / 2;
          const open = closed + (side === -1 ? -1.42 : 1.42) * swing;
          doors.push({
            pivot,
            worldPos: new THREE.Vector3(axis === "x" ? mid : fixed, yBase + 1, axis === "x" ? fixed : mid),
            closedAngle: closed,
            openAngle: open,
            currentAngle: closed,
            floor,
          });
        }
      } else {
        const pivot = new THREE.Group();
        const leafW = dLen - 0.06;
        if (axis === "x") pivot.position.set(op.start + 0.03, yBase, fixed);
        else pivot.position.set(fixed, yBase, op.start + 0.03);

        const leaf = new THREE.Mesh(new RoundedBoxGeometry(leafW, doorH - 0.04, 0.045, 2, 0.008), leafMat);
        leaf.position.set(leafW / 2, doorH / 2, 0);
        leaf.castShadow = true;
        const handle = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 10), handleMat);
        handle.position.set(leafW - 0.1, 1.0, 0.04);
        const handleB = handle.clone();
        handleB.position.z = -0.04;
        pivot.add(leaf, handle, handleB);
        parent.add(pivot);

        const closed = axis === "x" ? 0 : -Math.PI / 2;
        pivot.rotation.y = closed;
        doors.push({
          pivot,
          worldPos: new THREE.Vector3(axis === "x" ? mid : fixed, yBase + 1, axis === "x" ? fixed : mid),
          closedAngle: closed,
          openAngle: closed + 1.42 * swing,
          currentAngle: closed,
          floor,
        });
      }
    }

    cursor = Math.max(cursor, op.end);
  }

  if (cursor < end) placeSlab(cursor, end, yBase, yBase + height, true);
}

export function buildArchitecture(scene: THREE.Scene, textures: TourTextures): ArchitectureResult {
  const colliders: ColliderBox[] = [];
  const doors: AnimatedDoor[] = [];
  const slidingGates: SlidingGate[] = [];
  const nightLights: THREE.Light[] = [];
  const emissiveBulbs: THREE.MeshStandardMaterial[] = [];

  const floor1Group = new THREE.Group();
  const floor2Group = new THREE.Group();
  const roofGroup = new THREE.Group();
  scene.add(floor1Group, floor2Group, roofGroup);

  const mintFloorMat = new THREE.MeshStandardMaterial({ map: textures.mintTile, bumpMap: textures.mintTileBump, bumpScale: 0.008, roughness: 0.25, metalness: 0.06 });
  const garageFloorMat = new THREE.MeshStandardMaterial({ map: textures.garageFloorTile, roughness: 0.55 });
  const f1WallMat = new THREE.MeshStandardMaterial({ map: textures.pastelBlueWall, bumpMap: textures.plasterBump, bumpScale: 0.014, roughness: 0.85 });
  const f2WallMat = new THREE.MeshStandardMaterial({ map: textures.softWhiteWall, bumpMap: textures.plasterBump, bumpScale: 0.012, roughness: 0.84 });
  const garagePlasterMat = new THREE.MeshStandardMaterial({ color: "#b8b6af", bumpMap: textures.concreteBump, bumpScale: 0.025, roughness: 0.92 });
  const brickMat = new THREE.MeshStandardMaterial({ map: textures.redBrick, bumpMap: textures.redBrickBump, bumpScale: 0.036, roughness: 0.88 });
  const stoneFenceMat = new THREE.MeshStandardMaterial({ map: textures.splitStoneWall, bumpMap: textures.splitStoneBump, bumpScale: 0.03, roughness: 0.9 });
  const wcWallMat = new THREE.MeshStandardMaterial({ map: textures.wcTile, bumpMap: textures.wcTileBump, bumpScale: 0.01, roughness: 0.22, metalness: 0.05 });
  const roofMat = new THREE.MeshStandardMaterial({ map: textures.corrugatedRoof, bumpMap: textures.corrugatedBump, bumpScale: 0.03, roughness: 0.36, metalness: 0.52, side: THREE.DoubleSide });
  const fenceMetalMat = new THREE.MeshStandardMaterial({ map: textures.corrugatedFence, bumpMap: textures.corrugatedBump, bumpScale: 0.025, roughness: 0.48, metalness: 0.38, side: THREE.DoubleSide });
  const greenFenceMat = new THREE.MeshStandardMaterial({ map: textures.greenMetalFence, bumpMap: textures.corrugatedBump, bumpScale: 0.025, roughness: 0.52, metalness: 0.22, side: THREE.DoubleSide });
  const concreteMat = new THREE.MeshStandardMaterial({ map: textures.concreteYard, bumpMap: textures.concreteBump, bumpScale: 0.02, roughness: 0.88 });
  const rawConcrete = new THREE.MeshStandardMaterial({ color: "#9c988f", bumpMap: textures.concreteBump, bumpScale: 0.025, roughness: 0.9 });
  const paverMat = new THREE.MeshStandardMaterial({ map: textures.paverWalkway, bumpMap: textures.concreteBump, bumpScale: 0.016, roughness: 0.8 });
  const grassMat = new THREE.MeshStandardMaterial({ map: textures.grass, bumpMap: textures.grassBump, bumpScale: 0.028, roughness: 0.94 });
  const ironMat = new THREE.MeshStandardMaterial({ color: "#43281f", roughness: 0.45, metalness: 0.58 });
  const rustGateMat = new THREE.MeshStandardMaterial({ color: "#76695d", roughness: 0.65, metalness: 0.55 });
  const b40SteelMat = new THREE.MeshStandardMaterial({ color: "#8c96a3", roughness: 0.45, metalness: 0.58 });
  const chainMeshMat = new THREE.MeshStandardMaterial({ map: textures.chainLinkGate, transparent: true, alphaTest: 0.25, roughness: 0.5, metalness: 0.6, side: THREE.DoubleSide });
  const woodRailMat = new THREE.MeshStandardMaterial({ map: textures.woodDoor, roughness: 0.42 });
  const plinthMat = new THREE.MeshStandardMaterial({ color: "#64748b", roughness: 0.82 });
  const interiorTrimMat = new THREE.MeshStandardMaterial({ color: "#6982ad", roughness: 0.72 });
  const corniceMat = new THREE.MeshStandardMaterial({ color: "#dce4f2", roughness: 0.7 });

  // =========================================================================
  // 1. NỀN ĐẤT, DỐC LỐI VÀO GẠCH CON SÂU (1.35m) & ĐƯỜNG PHỐ + NHÀ ĐỐI DIỆN (truoccong*.jpg)
  // =========================================================================
  const outerGround = new THREE.Mesh(new THREE.PlaneGeometry(125, 115), grassMat);
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.set(0, Y_GROUND - 0.025, 2);
  outerGround.receiveShadow = true;
  scene.add(outerGround);

  // Mặt đường & vỉa hè ngoài cổng cao bằng mặt cổng (GATE_ELEVATION = 1.35m)
  const asphaltMat = new THREE.MeshStandardMaterial({ color: "#3b4252", roughness: 0.9 });
  const road = new THREE.Mesh(new THREE.BoxGeometry(100, 0.2, 6.6), asphaltMat);
  road.position.set(0, GATE_ELEVATION - 0.1, LOT.maxZ + 4.3);
  road.receiveShadow = true;
  scene.add(road);

  const sidewalk = new THREE.Mesh(new THREE.BoxGeometry(LOT.maxX - LOT.minX + 28, GATE_ELEVATION + 0.02, 1.5), concreteMat);
  sidewalk.position.set((LOT.minX + LOT.maxX) / 2, (GATE_ELEVATION - 0.02) / 2, LOT.maxZ + 0.78);
  sidewalk.receiveShadow = true;
  scene.add(sidewalk);

  // Nhà hàng xóm đối diện bên kia đường (khớp góc nhìn qua cổng kéo)
  const oppWall = new THREE.MeshStandardMaterial({ color: "#dfd3c5", roughness: 0.85 });
  const oppTrim = new THREE.MeshStandardMaterial({ color: "#d6a47c", roughness: 0.75 });
  const oppGlass = new THREE.MeshStandardMaterial({ color: "#a5c8e4", emissive: "#fde68a", emissiveIntensity: 0.08, roughness: 0.3 });
  for (const ox of [MAIN_GATE.centerX - 7.5, MAIN_GATE.centerX + 0.6, MAIN_GATE.centerX + 8.5]) {
    const hBody = new THREE.Mesh(new THREE.BoxGeometry(6.8, 6.4, 6.0), oppWall);
    hBody.position.set(ox, GATE_ELEVATION + 3.2, LOT.maxZ + 11.2);
    const hBalcony = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.28, 0.8), oppTrim);
    hBalcony.position.set(ox, GATE_ELEVATION + 3.3, LOT.maxZ + 8.1);
    const hWin = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.2), oppGlass);
    hWin.rotation.y = Math.PI;
    hWin.position.set(ox, GATE_ELEVATION + 4.5, LOT.maxZ + 8.18);
    const hDoor = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.3), oppGlass);
    hDoor.rotation.y = Math.PI;
    hDoor.position.set(ox, GATE_ELEVATION + 1.2, LOT.maxZ + 8.18);
    scene.add(hBody, hBalcony, hWin, hDoor);
  }

  // Nhà tôn hàng xóm sát bên phải lối vào & sân phải (truoccong.jpg & Street View)
  const neighborWall = new THREE.MeshStandardMaterial({ color: "#dcd8cf", roughness: 0.9 });
  const neighborMetalWall = new THREE.MeshStandardMaterial({ map: textures.corrugatedFence, roughness: 0.55, metalness: 0.3 });
  const rightShedWall = new THREE.Mesh(new THREE.BoxGeometry(4.8, 3.6, 17.0), neighborMetalWall);
  rightShedWall.position.set(LOT.maxX + 2.4, 1.8, sz(365));
  const rightShedRoof = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.08, 17.4), greenFenceMat);
  rightShedRoof.position.set(LOT.maxX + 2.4, 3.72, sz(365));
  rightShedRoof.rotation.z = -0.1;
  scene.add(rightShedWall, rightShedRoof);

  for (const [nx, nz, nw, nh, nd] of [
    [LOT.minX - 6.2, -1.5, 7.5, 6.2, 11.0],
    [LOT.maxX + 7.5, -1.0, 7.5, 5.8, 10.5],
    [-2.5, LOT.minZ - 7.5, 12.0, 6.4, 7.0],
  ]) {
    const nb = new THREE.Mesh(new THREE.BoxGeometry(nw, nh, nd), neighborWall);
    nb.position.set(nx, nh / 2, nz);
    const nr = new THREE.Mesh(new THREE.BoxGeometry(nw + 0.5, 0.2, nd + 0.5), roofMat);
    nr.position.set(nx, nh + 0.1, nz);
    scene.add(nb, nr);
  }

  // Sân xi măng bên trong lô đất + Lối đi lát gạch con sâu phẳng nối vào chân dốc
  const yardMain = new THREE.Mesh(new THREE.BoxGeometry(LOT.maxX - LOT.minX, 0.025, LOT.maxZ - LOT.minZ), concreteMat);
  yardMain.position.set((LOT.minX + LOT.maxX) / 2, Y_GROUND, (LOT.minZ + LOT.maxZ) / 2);
  yardMain.receiveShadow = true;
  scene.add(yardMain);

  // Hành lang gạch bông caro xanh-trắng trước Sảnh 1 & dọc hiên phải (khớp ben phai nha.jpg & hangda.jpg)
  const porchTileMat = new THREE.MeshStandardMaterial({ map: textures.porchDiamondTile, bumpMap: textures.mintTileBump, bumpScale: 0.008, roughness: 0.35 });
  addBox(floor1Group, sx(167), sx(376), Y_GROUND, 0.025, sz(249), sz(295), porchTileMat, undefined, false, true);
  addBox(floor1Group, sx(448), sx(488), Y_GROUND, 0.025, sz(135), sz(295), porchTileMat, undefined, false, true);
  // Tấm dốc bê tông nhỏ trước cửa Nhà để xe bên phải (khớp cửa panel xám mới sx(138)..sx(163))
  const garRamp = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.06, 1.1), concreteMat);
  garRamp.position.set(sx(150.5), 0.03, sz(258));
  garRamp.rotation.x = -0.05;
  garRamp.receiveShadow = true;
  floor1Group.add(garRamp);

  // Sân lát đá chẻ / gạch con sâu phủ sân trước Nhà xe & cửa chính + chân dốc cổng
  addBox(floor1Group, sx(85), sx(256), Y_GROUND, 0.03, sz(249), sz(356), paverMat, undefined, false, true);
  addBox(floor1Group, sx(247), sx(356), Y_GROUND, 0.03, sz(295), sz(352), paverMat, undefined, false, true);

  // LỐI ĐI SÂN BÊN TRÁI (gạch xi măng sáng + 1 bậc bước ở giữa + bậc thềm rêu dọc tường Nhà xe, mở thông ra sân sau)
  const sideWalkMat = new THREE.MeshStandardMaterial({ map: textures.garageFloorTile, color: "#cbd5e1", roughness: 0.78 });
  const mossCapMat = new THREE.MeshStandardMaterial({ color: "#4b5842", bumpMap: textures.concreteBump, bumpScale: 0.02, roughness: 0.92 });
  addBox(floor1Group, sx(54), sx(94), Y_GROUND, 0.02, sz(60), sz(260), sideWalkMat, undefined, false, true);
  // Bậc thềm dọc tường trái Nhà xe (0..0.42m: thân đá chẻ + mặt trên xi măng rêu)
  addBox(floor1Group, sx(94), sx(107), Y_GROUND, 0.36, sz(98), sz(249), stoneFenceMat, undefined, true, true);
  addBox(floor1Group, sx(94), sx(107), 0.36, 0.42, sz(98), sz(249), mossCapMat, undefined, true, true);
  colliders.push({ minX: sx(94), maxX: sx(107), minZ: sz(98), maxZ: sz(249), minY: 0, maxY: 0.41 });
  // 1 bậc bước lên giữa sân trái (0..0.20m)
  addBox(floor1Group, sx(86), sx(94), Y_GROUND, 0.2, sz(156), sz(206), mossCapMat, undefined, true, true);
  // Đá hộc bước nối đầu lối đi sân trái
  for (const [bx, bz] of [
    [sx(66), sz(262)],
    [sx(78), sz(265)],
    [sx(72), sz(271)],
  ]) {
    addBox(floor1Group, bx - 0.18, bx + 0.18, Y_GROUND, 0.08, bz - 0.16, bz + 0.16, stoneFenceMat, undefined, true, true);
  }

  // Đoạn DỐC LỐI VÀO lát gạch con sâu (từ sz(355), Y=0 lên đến cổng LOT.maxZ, Y=1.35m)
  const slopeRun = DRIVEWAY_SLOPE.gateZ - DRIVEWAY_SLOPE.yardZ;
  const slopeLen = Math.hypot(slopeRun, GATE_ELEVATION);
  const slopeAng = Math.atan2(GATE_ELEVATION, slopeRun);
  const slopeSlab = new THREE.Mesh(new THREE.BoxGeometry(DRIVEWAY_SLOPE.maxX - DRIVEWAY_SLOPE.minX, 0.12, slopeLen + 0.16), paverMat);
  slopeSlab.position.set(MAIN_GATE.centerX, GATE_ELEVATION / 2 - 0.03, (DRIVEWAY_SLOPE.yardZ + DRIVEWAY_SLOPE.gateZ) / 2);
  slopeSlab.rotation.x = -slopeAng;
  slopeSlab.receiveShadow = true;
  scene.add(slopeSlab);

  // Thành vỉa dốc 2 bên
  for (const cx of [DRIVEWAY_SLOPE.minX - 0.1, DRIVEWAY_SLOPE.maxX + 0.1]) {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.9, slopeLen), concreteMat);
    curb.position.set(cx, GATE_ELEVATION / 2 - 0.36, (DRIVEWAY_SLOPE.yardZ + DRIVEWAY_SLOPE.gateZ) / 2);
    curb.rotation.x = -slopeAng;
    scene.add(curb);
  }

  // =========================================================================
  // HÀNG RÀO LƯỚI B40 BÊN TRÁI 3 KHÚC THEO ĐÚNG VIỀN ĐỎ ẢNH THỰC TẾ
  // (1) Chéo xuống từ cổng -> (2) Bẻ ngang sang trái qua bụi chuối -> (3) Chạy thẳng dọc hông sân trái
  // =========================================================================
  const vineLeafMat = new THREE.MeshStandardMaterial({ color: "#2d6a38", roughness: 0.85, flatShading: true });
  const buildChainFenceSegment = (
    x1: number,
    y1: number,
    z1: number,
    x2: number,
    y2: number,
    z2: number,
    height: number,
    withVine = false,
    withBottomMetal = false
  ) => {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dz = z2 - z1;
    const horizLen = Math.hypot(dx, dz);
    const totalLen = Math.hypot(horizLen, dy);
    const yaw = Math.atan2(dx, dz);
    const pitch = Math.atan2(dy, horizLen);
    const segGroup = new THREE.Group();
    segGroup.position.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2);
    segGroup.rotation.order = "YXZ";
    segGroup.rotation.y = yaw;
    segGroup.rotation.x = -pitch;

    const meshPlane = new THREE.Mesh(new THREE.PlaneGeometry(totalLen, height), chainMeshMat);
    meshPlane.rotation.y = Math.PI / 2;
    meshPlane.position.y = height / 2;
    segGroup.add(meshPlane);

    for (const barY of [0.06, height * 0.5, height - 0.03]) {
      const hBar = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.04, totalLen), b40SteelMat);
      hBar.position.y = barY;
      segGroup.add(hBar);
    }

    if (withBottomMetal) {
      const lowMetal = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.48, totalLen * 0.65), fenceMetalMat);
      lowMetal.position.set(0, 0.24, totalLen * 0.14);
      segGroup.add(lowMetal);
    }

    const postCount = Math.max(2, Math.round(totalLen / 1.85) + 1);
    for (let i = 0; i < postCount; i++) {
      const frac = i / (postCount - 1) - 0.5;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.055, height + 0.12, 0.055), b40SteelMat);
      post.position.set(0, height / 2, frac * totalLen);
      segGroup.add(post);
    }

    if (withVine) {
      for (let i = 0; i < 6; i++) {
        const vz = (i / 5 - 0.5) * totalLen * 0.85;
        const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16 + (i % 2) * 0.06, 0), vineLeafMat);
        leaf.scale.set(0.65, 1.15, 1.25);
        leaf.position.set(-0.04, height * (0.65 + (i % 3) * 0.12), vz);
        segGroup.add(leaf);
      }
    }

    floor1Group.add(segGroup);

    // Dải collider dọc đoạn rào
    const colSteps = Math.max(3, Math.ceil(horizLen / 0.85));
    for (let i = 0; i < colSteps; i++) {
      const t = (i + 0.5) / colSteps;
      const cx = x1 + dx * t;
      const cy = y1 + dy * t;
      const cz = z1 + dz * t;
      colliders.push({ minX: cx - 0.18, maxX: cx + 0.18, minZ: cz - 0.18, maxZ: cz + 0.18, minY: cy - 0.2, maxY: cy + height });
    }
  };

  // Khúc 1: Chéo theo dốc bên trái từ cổng (sx(164), sz(518)) xuống chân dốc (sx(164), sz(365)) + mảng tường gạch cũ sát trụ cổng
  buildChainFenceSegment(sx(164), GATE_ELEVATION * 0.92, sz(518), sx(164), 0.02, sz(365), 1.38, true, false);
  addBox(floor1Group, sx(154), sx(163), Y_GROUND, GATE_ELEVATION + 0.75, sz(492), sz(518), rawConcrete, colliders, true, true);
  // Khúc 2: Bẻ ngang sang TRÁI ngăn vườn bên kia (từ sx(164), sz(365) sang sx(52), sz(336))
  buildChainFenceSegment(sx(164), 0, sz(365), sx(52), 0, sz(336), 1.55, false, true);
  // Khúc 3: Chạy thẳng về sau dọc hông sân trái (từ sx(52), sz(336) tới sx(52), sz(95))
  buildChainFenceSegment(sx(52), 0, sz(336), sx(52), 0, sz(95), 1.65, false, false);

  // =========================================================================
  // MÉP PHẢI SÂN TRƯỚC (Bồn đất trồng cây + Tường rào chữ L: Đá chẻ -> Tôn xanh -> Song sắt & Mái hàng xóm)
  // =========================================================================
  const soilMat = new THREE.MeshStandardMaterial({ color: "#4b4036", bumpMap: textures.grassBump, bumpScale: 0.025, roughness: 0.95 });
  const rBedX1 = DRIVEWAY_SLOPE.maxX + 0.16;
  const rBedX2 = sx(354);
  const rBedZ1 = sz(352);
  const rBedZ2 = LOT.maxZ - 0.5;
  addBox(floor1Group, rBedX1 - 0.08, rBedX2 + 0.08, Y_GROUND, 0.14, rBedZ1 - 0.08, rBedZ2 + 0.08, rawConcrete, undefined, true, true);
  addBox(floor1Group, rBedX1, rBedX2, Y_GROUND + 0.06, 0.15, rBedZ1, rBedZ2, soilMat, undefined, false, true);
  // Đoạn đá lát trước bồn đất đặt 3 thùng xốp
  addBox(floor1Group, DRIVEWAY_SLOPE.maxX + 0.1, sx(356), Y_GROUND, 0.03, sz(330), sz(352), paverMat, undefined, false, true);

  const buildRightYardWall = (x1: number, x2: number, z1: number, z2: number) => {
    addBox(floor1Group, x1, x2, Y_GROUND, 1.15, z1, z2, stoneFenceMat, colliders, true, true);
    addBox(floor1Group, x1, x2, 1.15, 1.95, z1, z2, greenFenceMat, colliders, true, true);
    // Hàng song sắt đứng phía trên (1.95..3.25m)
    const isAlongZ = Math.abs(z2 - z1) > Math.abs(x2 - x1);
    const barCount = Math.max(4, Math.floor((isAlongZ ? z2 - z1 : x2 - x1) / 0.18));
    for (let i = 0; i <= barCount; i++) {
      const f = i / barCount;
      const bx = isAlongZ ? (x1 + x2) / 2 : x1 + (x2 - x1) * f;
      const bz = isAlongZ ? z1 + (z2 - z1) * f : (z1 + z2) / 2;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.025, 1.3, 0.025), corniceMat);
      bar.position.set(bx, 2.6, bz);
      floor1Group.add(bar);
    }
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(isAlongZ ? 0.06 : x2 - x1, 0.05, isAlongZ ? z2 - z1 : 0.06), corniceMat);
    topRail.position.set((x1 + x2) / 2, 3.25, (z1 + z2) / 2);
    floor1Group.add(topRail);
  };
  buildRightYardWall(sx(356), sx(360), sz(330), LOT.maxZ);
  buildRightYardWall(sx(356), LOT.maxX, sz(328), sz(332));

  // Mái tôn nhà xưởng hàng xóm mép phải + ánh đèn vàng hắt qua song sắt buổi tối
  const rightNeighborRoof = new THREE.Mesh(new THREE.BoxGeometry(LOT.maxX - sx(356) + 2.2, 0.06, LOT.maxZ - sz(328) + 0.6), roofMat);
  rightNeighborRoof.position.set((sx(356) + LOT.maxX) / 2 + 1.0, 3.48, (sz(330) + LOT.maxZ) / 2);
  rightNeighborRoof.rotation.z = -0.14;
  rightNeighborRoof.castShadow = true;
  floor1Group.add(rightNeighborRoof);
  const rightNeighborLight = new THREE.PointLight("#fef08a", 0.35, 10, 1.5);
  rightNeighborLight.position.set(sx(372), 2.55, sz(385));
  floor1Group.add(rightNeighborLight);
  nightLights.push(rightNeighborLight);

  // Nền gạch men xanh ngọc Tầng 1 & nền gạch bông Nhà để xe (02:32)
  addBox(floor1Group, sx(167), sx(376), Y_GROUND, Y_F1, sz(67), sz(249), mintFloorMat, undefined, false, true);
  addBox(floor1Group, sx(376), sx(448), Y_GROUND, Y_F1, sz(67), sz(273), mintFloorMat, undefined, false, true);
  addBox(floor1Group, sx(107), sx(167), Y_GROUND, Y_F1 - 0.04, sz(99), sz(249), garageFloorMat, undefined, false, true);
  addBox(floor1Group, sx(248), sx(302), Y_GROUND, Y_F1 * 0.55, sz(249), sz(264), concreteMat, undefined, false, true);

  // Chân tường ngoài nhà (plinth)
  addBox(floor1Group, sx(166), sx(377), Y_GROUND, Y_F1 + 0.16, sz(249), sz(250.2), plinthMat, undefined, false, true);
  addBox(floor1Group, sx(376), sx(449), Y_GROUND, Y_F1 + 0.16, sz(273), sz(274.2), plinthMat, undefined, false, true);

  // =========================================================================
  // 2. HÀNG RÀO ĐÁ CHẺ + TÔN XANH LÁ & CỔNG KÉO LƯỚI B40 + CỘT ĐIỆN (ảnh Street View)
  // =========================================================================
  const buildSideFence = (x1: number, x2: number, z1: number, z2: number, metalMat: THREE.Material, baseY = Y_GROUND) => {
    addBox(floor1Group, x1, x2, baseY, baseY + 0.92, z1, z2, stoneFenceMat, colliders);
    addBox(floor1Group, x1, x2, baseY + 0.92, baseY + 2.08, z1, z2, metalMat, undefined);
  };
  buildSideFence(LOT.minX, LOT.maxX, LOT.minZ - 0.1, LOT.minZ + 0.1, fenceMetalMat);
  // Chỉ giữ tường đá chẻ ngắn ở góc sau bên trái (sz(10)..sz(95)); phần phía trước mở thông nhìn qua hàng rào B40 3 khúc
  buildSideFence(LOT.minX - 0.1, LOT.minX + 0.1, LOT.minZ, sz(95), stoneFenceMat);
  buildSideFence(LOT.maxX - 0.1, LOT.maxX + 0.1, LOT.minZ, LOT.maxZ, greenFenceMat);

  // Mặt tiền hàng rào Nam: bên trái cổng dùng đá chẻ + tôn xanh lá đậm (y hệt Street View!)
  const gateLeft = MAIN_GATE.centerX - MAIN_GATE.width / 2;
  const gateRight = MAIN_GATE.centerX + MAIN_GATE.width / 2;
  buildSideFence(LOT.minX, gateLeft, LOT.maxZ - 0.1, LOT.maxZ + 0.1, greenFenceMat, GATE_ELEVATION * 0.45);
  // Bên phải cổng: tường rào sắt thấp + hàng cây/tôn nối tiếp nhà hàng xóm
  buildSideFence(gateRight, LOT.maxX, LOT.maxZ - 0.1, LOT.maxZ + 0.1, greenFenceMat, GATE_ELEVATION * 0.45);

  // Hai trụ cổng bê tông thô cũ (không mái che)
  for (const px of [gateLeft - 0.24, gateRight + 0.24]) {
    addBox(floor1Group, px - 0.24, px + 0.24, Y_GROUND, GATE_ELEVATION + 2.18, LOT.maxZ - 0.24, LOT.maxZ + 0.24, rawConcrete, colliders);
    addBox(floor1Group, px - 0.28, px + 0.28, GATE_ELEVATION + 2.12, GATE_ELEVATION + 2.24, LOT.maxZ - 0.28, LOT.maxZ + 0.28, corniceMat, undefined);
  }

  // CỘT ĐIỆN BÊ TÔNG + 3 HỘP CÔNG-TƠ ĐIỆN ngay sát sau trụ cổng trái (khớp 00:00 & Street View!)
  const poleX = gateLeft - 0.52;
  const poleZ = LOT.maxZ - 0.48;
  const utilPole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 6.2, 12), rawConcrete);
  utilPole.position.set(poleX, GATE_ELEVATION + 2.5, poleZ);
  utilPole.castShadow = true;
  floor1Group.add(utilPole);
  const meterMat = new THREE.MeshStandardMaterial({ color: "#e2e0d8", roughness: 0.6 });
  for (const my of [1.45, 2.05, 2.65]) {
    const box = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.38, 0.22, 2, 0.02), meterMat);
    box.position.set(poleX + 0.12, GATE_ELEVATION + my, poleZ + 0.1);
    floor1Group.add(box);
  }

  // Thanh ray thép dưới đất & CỔNG KÉO LƯỚI B40 TỰ ĐỘNG TRƯỢT MỞ SANG TRÁI (hướng +X khi nhìn từ trong sân ra, né cột điện)
  const track = new THREE.Mesh(new THREE.BoxGeometry(MAIN_GATE.width * 2.1, 0.03, 0.06), rustGateMat);
  track.position.set(MAIN_GATE.centerX + MAIN_GATE.width * 0.45, GATE_ELEVATION + 0.015, LOT.maxZ);
  floor1Group.add(track);

  const gateGroup = new THREE.Group();
  const gateH = 1.72;
  const gateW = MAIN_GATE.width - 0.08;
  gateGroup.position.set(MAIN_GATE.centerX, GATE_ELEVATION + 0.04, LOT.maxZ);

  // Khung thép cổng kéo + thanh chia ô + lưới B40 + hàng chông U trên đỉnh
  for (const fy of [0.04, gateH * 0.5, gateH - 0.04]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(gateW, 0.055, 0.045), rustGateMat);
    bar.position.y = fy;
    gateGroup.add(bar);
  }
  for (let i = 0; i <= 3; i++) {
    const fx = -gateW / 2 + (i * gateW) / 3;
    const vbar = new THREE.Mesh(new THREE.BoxGeometry(0.055, gateH, 0.045), rustGateMat);
    vbar.position.set(fx, gateH / 2, 0);
    gateGroup.add(vbar);
  }
  const meshPlane = new THREE.Mesh(new THREE.PlaneGeometry(gateW - 0.06, gateH - 0.1), chainMeshMat);
  meshPlane.position.y = gateH / 2;
  gateGroup.add(meshPlane);
  for (let sxOff = -gateW / 2 + 0.1; sxOff <= gateW / 2 - 0.08; sxOff += 0.16) {
    const spike = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.16, 6), rustGateMat);
    spike.position.set(sxOff, gateH + 0.07, 0);
    gateGroup.add(spike);
  }
  // Bảng giấy A5 cảnh báo không dựng xe dán 2 mặt trên cổng kéo
  const signBackMat = new THREE.MeshStandardMaterial({ color: "#e2e8f0", roughness: 0.5 });
  const signFaceMat = new THREE.MeshStandardMaterial({ map: textures.gateNoticeA5, roughness: 0.35 });
  const signPlate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.32, 0.012), signBackMat);
  signPlate.position.set(0, 1.26, 0);
  const signFront = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.3), signFaceMat);
  signFront.position.set(0, 1.26, 0.008);
  const signRear = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.3), signFaceMat);
  signRear.rotation.y = Math.PI;
  signRear.position.set(0, 1.26, -0.008);
  gateGroup.add(signPlate, signFront, signRear);

  floor1Group.add(gateGroup);
  slidingGates.push({
    group: gateGroup,
    closedX: MAIN_GATE.centerX,
    openX: MAIN_GATE.centerX + gateW * 0.88,
    currentX: MAIN_GATE.centerX,
    worldPos: new THREE.Vector3(MAIN_GATE.centerX, GATE_ELEVATION + 1, LOT.maxZ),
  });

  // =========================================================================
  // 3. TƯỜNG TẦNG 1 (THEO ĐÚNG SƠ ĐỒ & VẬT LIỆU THẬT)
  // =========================================================================
  buildWallWithOpenings({ parent: floor1Group, axis: "z", fixed: sx(107), start: sz(99), end: sz(249), yBase: Y_F1 - 0.04, height: 2.85, mat: garagePlasterMat, colliders, doors, textures, floor: 1, trimMat: garagePlasterMat });
  buildWallWithOpenings({ parent: floor1Group, axis: "x", fixed: sz(99), start: sx(107), end: sx(167), yBase: Y_F1 - 0.04, height: 2.85, mat: garagePlasterMat, colliders, doors, textures, floor: 1, trimMat: garagePlasterMat });
  // 3 ô gạch bông gió đất nung trên cao tường trái Nhà để xe (khớp sân bên trái.jpg)
  const garVentMat = new THREE.MeshStandardMaterial({ map: textures.breezeBlockRed, roughness: 0.85 });
  for (const vz of [sz(135), sz(175), sz(215)]) {
    const gv = new THREE.Mesh(new THREE.BoxGeometry(WALL_THICK + 0.025, 0.22, 0.72), garVentMat);
    gv.position.set(sx(107), Y_F1 + 2.25, vz);
    floor1Group.add(gv);
  }
  // Tấm tôn sóng nửa dưới bên trong vách Tây nhà để xe (02:36) + vách tôn xanh đậm phía trên mái nhà xe
  const garageHalfMetal = new THREE.Mesh(new THREE.PlaneGeometry(sm(146), 1.35), fenceMetalMat);
  garageHalfMetal.rotation.y = Math.PI / 2;
  garageHalfMetal.position.set(sx(107) + 0.095, Y_F1 + 0.65, sz(174));
  floor1Group.add(garageHalfMetal);

  const upperGarageMetal = new THREE.Mesh(new THREE.BoxGeometry(sm(54), Y_F2 + 2.2 - (Y_F1 + 2.75), 0.06), greenFenceMat);
  upperGarageMetal.position.set(sx(139), (Y_F1 + 2.75 + Y_F2 + 2.2) / 2, sz(145));
  upperGarageMetal.castShadow = true;
  floor2Group.add(upperGarageMetal);

  buildWallWithOpenings({
    parent: floor1Group,
    axis: "x",
    fixed: sz(249),
    start: sx(107),
    end: sx(167),
    yBase: Y_F1 - 0.04,
    height: 2.85,
    mat: garagePlasterMat,
    colliders,
    openings: [{ kind: "door", start: sx(138), end: sx(163), height: 2.25, doorStyle: "panelGrey", swingDir: 1 }],
    doors,
    textures,
    floor: 1,
    trimMat: garagePlasterMat,
  });

  // Tường Bắc Tầng 1: cửa sổ P.2 + CỬA SAU P.2 (màu xám, khớp media_1797517281006 & sân sau.jpg)
  buildWallWithOpenings({
    parent: floor1Group,
    axis: "x",
    fixed: sz(67),
    start: sx(167),
    end: sx(448),
    yBase: Y_F1,
    height: F1_CLEAR_H,
    mat: f1WallMat,
    colliders,
    openings: [
      { kind: "window", start: sx(303), end: sx(330) },
      { kind: "door", start: sx(348), end: sx(372), height: 2.1, doorStyle: "panelGrey", swingDir: 1 },
    ],
    doors,
    textures,
    floor: 1,
    trimMat: interiorTrimMat,
  });

  // Tường Tây nhà chính (chỉ còn 1 cửa P.1 <-> Xe và 1 cửa Sảnh 1 <-> Xe gọn dưới gầm cầu thang Khúc 2)
  buildWallWithOpenings({
    parent: floor1Group,
    axis: "z",
    fixed: sx(167),
    start: sz(67),
    end: sz(249),
    yBase: Y_F1,
    height: F1_CLEAR_H,
    mat: f1WallMat,
    colliders,
    openings: [
      { kind: "door", start: sz(72), end: sz(94), doorStyle: "louverWhite", swingDir: -1 },
      { kind: "door", start: sz(200), end: sz(215), height: 1.9, doorStyle: "wood", swingDir: -1 },
    ],
    doors,
    textures,
    floor: 1,
    trimMat: interiorTrimMat,
  });

  buildWallWithOpenings({ parent: floor1Group, axis: "z", fixed: sx(243), start: sz(67), end: sz(198), yBase: Y_F1, height: F1_CLEAR_H, mat: f1WallMat, colliders, doors, textures, floor: 1, trimMat: interiorTrimMat });

  // Vách ngăn P.1+P.2 với Sảnh chung: XÂY KÍN TOÀN BỘ CHIỀU CAO từ sx(167)..sx(376) để cầu thang KHÔNG BAO GIỜ thò sang P.1!
  buildWallWithOpenings({
    parent: floor1Group,
    axis: "x",
    fixed: sz(198),
    start: sx(167),
    end: sx(376),
    yBase: Y_F1,
    height: F1_CLEAR_H,
    mat: f1WallMat,
    colliders,
    openings: [
      { kind: "door", start: sx(213), end: sx(239), doorStyle: "louverWhite", swingDir: 1 },
      { kind: "door", start: sx(346), end: sx(372), doorStyle: "louverWhite", swingDir: -1 },
    ],
    doors,
    textures,
    floor: 1,
    trimMat: interiorTrimMat,
  });

  // Mặt tiền Sảnh chung T1 (cửa chính đôi xanh dương + 2 cửa sổ + ô bông gió đỏ)
  buildWallWithOpenings({
    parent: floor1Group,
    axis: "x",
    fixed: sz(249),
    start: sx(167),
    end: sx(376),
    yBase: Y_F1,
    height: F1_CLEAR_H,
    mat: f1WallMat,
    colliders,
    openings: [
      { kind: "window", start: sx(199), end: sx(221) },
      { kind: "door", start: sx(256), end: sx(292), height: 2.25, doorStyle: "doubleBlue", swingDir: 1 },
      { kind: "window", start: sx(318), end: sx(336) },
    ],
    doors,
    textures,
    floor: 1,
    trimMat: interiorTrimMat,
    breezeVent: true,
  });

  // Thanh kéo xà đơn gắn ngang khung trên cửa chính Sảnh 1 (khớp thanh kéo xà (ở cửa trước).jpg)
  const pullupSteelMat = new THREE.MeshStandardMaterial({ color: "#1e293b", metalness: 0.72, roughness: 0.35 });
  const pullupGripMat = new THREE.MeshStandardMaterial({ color: "#0f172a", roughness: 0.85 });
  const pullupCapMat = new THREE.MeshStandardMaterial({ color: "#b91c1c", roughness: 0.45 });
  const puY = Y_F1 + 2.02;
  const puZ = sz(249) - 0.03;
  const puLen = sx(292) - sx(256) - 0.08;
  const puBar = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, puLen, 10), pullupSteelMat);
  puBar.rotation.z = Math.PI / 2;
  puBar.position.set(sx(274), puY, puZ);
  floor1Group.add(puBar);
  for (const side of [-1, 1] as const) {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.24, 10), pullupGripMat);
    grip.rotation.z = Math.PI / 2;
    grip.position.set(sx(274) + side * 0.28, puY, puZ);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.04, 10), pullupCapMat);
    pad.rotation.z = Math.PI / 2;
    pad.position.set(sx(274) + side * (puLen / 2 - 0.015), puY, puZ);
    floor1Group.add(grip, pad);
  }

  // Cửa WC P.2 dời SÁT VÁCH tường Bắc (sz(69)..sz(88), không còn khoảng trống ở góc!)
  buildWallWithOpenings({
    parent: floor1Group,
    axis: "z",
    fixed: sx(376),
    start: sz(67),
    end: sz(249),
    yBase: Y_F1,
    height: F1_CLEAR_H,
    mat: f1WallMat,
    colliders,
    openings: [
      { kind: "door", start: sz(69), end: sz(88), height: 2.05, doorStyle: "wcBlue", swingDir: 1 },
      { kind: "door", start: sz(225), end: sz(247), doorStyle: "louverWhite", swingDir: -1 },
    ],
    doors,
    textures,
    floor: 1,
    trimMat: interiorTrimMat,
  });

  buildWallWithOpenings({ parent: floor1Group, axis: "x", fixed: sz(108), start: sx(376), end: sx(448), yBase: Y_F1, height: F1_CLEAR_H, mat: wcWallMat, colliders, doors, textures, floor: 1, trimMat: interiorTrimMat });
  buildWallWithOpenings({
    parent: floor1Group,
    axis: "z",
    fixed: sx(448),
    start: sz(67),
    end: sz(273),
    yBase: Y_F1,
    height: F1_CLEAR_H,
    mat: f1WallMat,
    colliders,
    openings: [
      { kind: "door", start: sz(126), end: sz(146), doorStyle: "louverWhite", swingDir: 1 },
      { kind: "window", start: sz(206), end: sz(228) },
      { kind: "door", start: sz(246), end: sz(266), doorStyle: "louverWhite", swingDir: -1 },
    ],
    doors,
    textures,
    floor: 1,
    trimMat: interiorTrimMat,
    breezeVent: true,
  });

  buildWallWithOpenings({
    parent: floor1Group,
    axis: "x",
    fixed: sz(273),
    start: sx(376),
    end: sx(448),
    yBase: Y_F1,
    height: F1_CLEAR_H,
    mat: f1WallMat,
    colliders,
    openings: [{ kind: "window", start: sx(401), end: sx(423) }],
    doors,
    textures,
    floor: 1,
    trimMat: interiorTrimMat,
    breezeVent: true,
  });

  buildWallWithOpenings({ parent: floor1Group, axis: "z", fixed: sx(376), start: sz(249), end: sz(273), yBase: Y_F1, height: F1_CLEAR_H, mat: f1WallMat, colliders, doors, textures, floor: 1, trimMat: interiorTrimMat });

  // Họa tiết THÁNH GIÁ gạch đỏ viền trắng gắn sát vách tường P.3 ngay cạnh bộ bàn hiên trước (bỏ tường nhô ra cũ)
  const crossWallGroup = new THREE.Group();
  const cpx = sx(376) - 0.095;
  const cpz = sz(261);
  const crossBrickMat = new THREE.MeshStandardMaterial({ map: textures.breezeBlockRed, roughness: 0.85 });
  const crossBorderMat = new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.5 });
  const cFrameV = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.04, 0.34), crossBorderMat);
  cFrameV.position.set(cpx, 1.52, cpz);
  const cFrameH = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.32, 0.72), crossBorderMat);
  cFrameH.position.set(cpx, 1.72, cpz);
  const cInV = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.94, 0.24), crossBrickMat);
  cInV.position.set(cpx - 0.005, 1.52, cpz);
  const cInH = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.62), crossBrickMat);
  cInH.position.set(cpx - 0.005, 1.72, cpz);
  crossWallGroup.add(cFrameV, cFrameH, cInV, cInH);
  floor1Group.add(crossWallGroup);

  // Chỉ tầng & ống thoát nước góc nhà
  addBox(floor1Group, sx(165), sx(378), Y_F2 - 0.14, Y_F2 - 0.02, sz(248.6), sz(250.6), corniceMat, undefined, true, true);
  addBox(floor1Group, sx(375), sx(450), Y_F2 - 0.14, Y_F2 - 0.02, sz(272.6), sz(274.6), corniceMat, undefined, true, true);

  // Mái tôn che lối đi hông sân trái (01:43) & Mái tôn che hành lang sân sau + ánh đèn cửa sau P.2 (san phai.jpg & sân sau.jpg)
  const alleyRoof = new THREE.Mesh(new THREE.BoxGeometry(sx(107) - LOT.minX, 0.04, sz(210) - sz(68)), roofMat);
  alleyRoof.position.set((LOT.minX + sx(107)) / 2, 2.55, sz(138));
  alleyRoof.rotation.z = -0.1;
  floor1Group.add(alleyRoof);

  const backYardRoof = new THREE.Mesh(new THREE.BoxGeometry(sx(462) - sx(167), 0.04, sz(67) - LOT.minZ), roofMat);
  backYardRoof.position.set(sx(314.5), 2.82, (LOT.minZ + sz(67)) / 2);
  backYardRoof.rotation.x = -0.14;
  floor1Group.add(backYardRoof);

  const backDoorBulbMat = new THREE.MeshStandardMaterial({ color: "#fef9c3", emissive: "#fde047", emissiveIntensity: 0.7 });
  emissiveBulbs.push(backDoorBulbMat);
  const backDoorLamp = new THREE.Mesh(new RoundedBoxGeometry(0.45, 0.06, 0.08, 2, 0.015), backDoorBulbMat);
  backDoorLamp.position.set(sx(360), Y_F1 + 2.25, sz(67) - 0.12);
  floor1Group.add(backDoorLamp);
  const backDoorLight = new THREE.PointLight("#fef3c7", 0.35, 8, 1.5);
  backDoorLight.position.set(sx(360), Y_F1 + 2.15, sz(67) - 0.45);
  floor1Group.add(backDoorLight);
  nightLights.push(backDoorLight);

  // =========================================================================
  // 4. KHU WC NGOÀI + TIỀN SẢNH CÓ MÁI CHE (khớp frame 01:13!)
  // =========================================================================
  const wcH = 2.65;
  addBox(floor1Group, sx(498), sx(661), Y_GROUND, 0.1, sz(13), sz(128), mintFloorMat, undefined, false, true);
  buildWallWithOpenings({ parent: floor1Group, axis: "x", fixed: sz(15), start: sx(500), end: sx(659), yBase: 0.1, height: wcH, mat: wcWallMat, colliders, doors, textures, floor: 1, trimMat: interiorTrimMat });
  buildWallWithOpenings({ parent: floor1Group, axis: "z", fixed: sx(500), start: sz(15), end: sz(92), yBase: 0.1, height: wcH, mat: f1WallMat, colliders, doors, textures, floor: 1, trimMat: interiorTrimMat });
  buildWallWithOpenings({ parent: floor1Group, axis: "z", fixed: sx(553), start: sz(15), end: sz(92), yBase: 0.1, height: wcH, mat: wcWallMat, colliders, doors, textures, floor: 1, trimMat: interiorTrimMat });
  buildWallWithOpenings({ parent: floor1Group, axis: "z", fixed: sx(606), start: sz(15), end: sz(92), yBase: 0.1, height: wcH, mat: wcWallMat, colliders, doors, textures, floor: 1, trimMat: interiorTrimMat });
  buildWallWithOpenings({ parent: floor1Group, axis: "z", fixed: sx(659), start: sz(15), end: sz(126), yBase: 0.1, height: wcH, mat: wcWallMat, colliders, doors, textures, floor: 1, trimMat: interiorTrimMat });
  buildWallWithOpenings({
    parent: floor1Group,
    axis: "x",
    fixed: sz(92),
    start: sx(500),
    end: sx(659),
    yBase: 0.1,
    height: wcH,
    mat: f1WallMat,
    colliders,
    openings: [
      { kind: "door", start: sx(512), end: sx(536), height: 2.05, doorStyle: "wcBlue", swingDir: 1 },
      { kind: "door", start: sx(565), end: sx(589), height: 2.05, doorStyle: "wcBlue", swingDir: 1 },
      { kind: "door", start: sx(618), end: sx(642), height: 2.05, doorStyle: "wcBlue", swingDir: 1 },
    ],
    doors,
    textures,
    floor: 1,
    trimMat: interiorTrimMat,
  });
  const wcRoof = new THREE.Mesh(new THREE.BoxGeometry(sm(170), 0.06, sm(122)), roofMat);
  wcRoof.position.set(sx(580), 0.1 + wcH + 0.12, sz(70));
  wcRoof.rotation.x = 0.08;
  wcRoof.castShadow = true;
  floor1Group.add(wcRoof);

  // =========================================================================
  // 5. CẦU THANG 2 KHÚC CHỮ L (KHỚP ẢNH THẬT media_1797516922700 — KHÔNG THÒ SANG P.1)
  // =========================================================================
  const stairGroup = new THREE.Group();
  const stairConcreteMat = new THREE.MeshStandardMaterial({ color: "#707782", roughness: 0.8 });
  const stairNosingsMat = new THREE.MeshStandardMaterial({ color: "#cbd5e1", roughness: 0.5 });

  // Khúc 1: 4 bậc đi từ Đông sang Tây dọc tường cửa sổ mặt tiền (z: f1MinZ..f1MaxZ, x: f1MaxX -> f1MinX)
  const rise1 = STAIR.landY - Y_F1;
  const run1 = STAIR.f1MaxX - STAIR.f1MinX;
  const stepRise1 = rise1 / STAIR.steps1;
  const stepRun1 = run1 / STAIR.steps1;
  for (let i = 0; i < STAIR.steps1; i++) {
    const xRight = STAIR.f1MaxX - i * stepRun1;
    const xLeft = STAIR.f1MaxX - (i + 1) * stepRun1;
    const stepTop = Y_F1 + (i + 1) * stepRise1;
    addBox(stairGroup, xLeft, xRight, Y_F1, stepTop, STAIR.f1MinZ, STAIR.f1MaxZ, stairConcreteMat, undefined, true, true);
    addBox(stairGroup, xRight - 0.04, xRight, stepTop - 0.025, stepTop + 0.004, STAIR.f1MinZ, STAIR.f1MaxZ, stairNosingsMat, undefined, false, true);
  }
  // Chiếu nghỉ góc Tây-Nam (đặc trát xanh pastel phía dưới, mặt bậc bê tông trên)
  addBox(stairGroup, STAIR.landMinX, STAIR.landMaxX, Y_F1, STAIR.landY - 0.06, STAIR.landMinZ, STAIR.landMaxZ, f1WallMat, colliders, true, true);
  addBox(stairGroup, STAIR.landMinX, STAIR.landMaxX, STAIR.landY - 0.06, STAIR.landY, STAIR.landMinZ, STAIR.landMaxZ, stairConcreteMat, undefined, true, true);

  // Chặn va chạm gầm Khúc 1 & mặt dưới Khúc 2 (chỉ giữ gầm phía trên cao 1.65m đi vào cửa Nhà xe & đặt bình nước)
  colliders.push({ minX: STAIR.f1MinX, maxX: STAIR.f1MaxX, minZ: STAIR.f1MinZ - 0.05, maxZ: STAIR.f1MinZ + 0.04, minY: Y_F1, maxY: STAIR.landY });

  // Khúc 2: 8 bậc bẻ thẳng lên hướng Bắc (z: f2BotZ -> f2TopZ, y: landY -> Y_F2)
  const rise2 = Y_F2 - STAIR.landY;
  const run2 = STAIR.f2BotZ - STAIR.f2TopZ;
  const stepRise2 = rise2 / STAIR.steps2;
  const stepRun2 = run2 / STAIR.steps2;
  for (let i = 0; i < STAIR.steps2; i++) {
    const zFront = STAIR.f2BotZ - i * stepRun2;
    const zBack = STAIR.f2BotZ - (i + 1) * stepRun2;
    const stepTop = STAIR.landY + (i + 1) * stepRise2;
    const soffitBottom = stepTop - stepRise2 - 0.16;
    addBox(stairGroup, STAIR.f2MinX, STAIR.f2MaxX, soffitBottom, stepTop, zBack, zFront, stairConcreteMat, undefined, true, true);
    addBox(stairGroup, STAIR.f2MinX, STAIR.f2MaxX, stepTop - 0.025, stepTop + 0.004, zFront - 0.04, zFront + 0.005, stairNosingsMat, undefined, false, true);
  }

  // Mảng tường xiên gầm cầu thang sơn xanh pastel bên sườn Khúc 2 (chừa khoảng tam giác mở dưới gầm đặt bình nước & cửa P.XE!)
  const skirtShape = new THREE.Shape();
  skirtShape.moveTo(0, STAIR.landY - Y_F1);
  skirtShape.lineTo(0, 0);
  skirtShape.lineTo(0.24, 0); // Chân đứng ngắn tạo vòm chừa cửa xe & bình nước giống ảnh
  skirtShape.lineTo(run2, rise2 + (STAIR.landY - Y_F1) - 0.18);
  skirtShape.lineTo(run2, rise2 + (STAIR.landY - Y_F1));
  for (let i = STAIR.steps2 - 1; i >= 0; i--) {
    skirtShape.lineTo(i * stepRun2, STAIR.landY - Y_F1 + (i + 1) * stepRise2);
    skirtShape.lineTo(i * stepRun2, STAIR.landY - Y_F1 + i * stepRise2);
  }
  skirtShape.closePath();
  const skirtGeo = new THREE.ExtrudeGeometry(skirtShape, { depth: 0.06, bevelEnabled: false });
  const skirtMesh = new THREE.Mesh(skirtGeo, f1WallMat);
  skirtMesh.rotation.y = Math.PI / 2;
  skirtMesh.position.set(STAIR.f2MaxX - 0.03, Y_F1, STAIR.f2BotZ);
  skirtMesh.castShadow = true;
  skirtMesh.receiveShadow = true;
  stairGroup.add(skirtMesh);

  // Tay vịn gỗ nâu đậm uốn cong góc chữ L + trụ gỗ & hoa văn sắt dọc Khúc 2 (khớp media_1797516922700!)
  const railCornerX = STAIR.f2MaxX;
  const cornerVert = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.034, 1.92, 10), woodRailMat);
  cornerVert.position.set(railCornerX, Y_F1 + 0.96, STAIR.f2BotZ - 0.02);
  const f1DiagLen = Math.hypot(run1 * 0.72, rise1);
  const f1DiagAng = Math.atan2(rise1, run1 * 0.72);
  const f1Rail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, f1DiagLen, 10), woodRailMat);
  f1Rail.position.set((STAIR.f1MinX + STAIR.f1MaxX) / 2, Y_F1 + rise1 * 0.5 + 0.88, STAIR.f1MinZ);
  f1Rail.rotation.z = Math.PI / 2 - f1DiagAng;

  const slope2Len = Math.hypot(run2, rise2);
  const slope2Ang = Math.atan2(rise2, run2);
  const f2Rail = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, slope2Len + 0.14, 10), woodRailMat);
  f2Rail.position.set(railCornerX, (STAIR.landY + Y_F2) / 2 + 0.88, (STAIR.f2BotZ + STAIR.f2TopZ) / 2);
  f2Rail.rotation.x = slope2Ang - Math.PI / 2;
  stairGroup.add(cornerVert, f1Rail, f2Rail);

  for (let i = 1; i <= 3; i++) {
    const frac = i / 4;
    const pz = STAIR.f2BotZ - frac * run2;
    const py = STAIR.landY + frac * rise2;
    const bal = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.88, 8), woodRailMat);
    bal.position.set(railCornerX, py + 0.44, pz);
    const scroll = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.01, 6, 16), ironMat);
    scroll.rotation.y = Math.PI / 2;
    scroll.position.set(railCornerX, py + 0.48, pz + run2 / 8);
    stairGroup.add(bal, scroll);
  }
  floor1Group.add(stairGroup);

  // Trần nhựa trắng kẻ sọc Sảnh chung T1 (khớp media_1797516922700 — chừa đúng lỗ cầu thang sx(167)..sx(186), sz(198)..sz(249))
  const s1CeilMat = new THREE.MeshStandardMaterial({ map: textures.whiteCeilingRib, roughness: 0.72, side: THREE.DoubleSide });
  const s1Ceil = new THREE.Mesh(new THREE.PlaneGeometry(sx(376) - STAIR.landMaxX, sz(249) - sz(198)), s1CeilMat);
  s1Ceil.rotation.x = Math.PI / 2;
  s1Ceil.position.set((STAIR.landMaxX + sx(376)) / 2, Y_F2 - SLAB_T - 0.01, sz(223.5));
  floor1Group.add(s1Ceil);

  // Lan can T2 chạy dọc cạnh Đông lỗ cầu thang (x = STAIR.f2MaxX, z: sz(198)..sz(249)), mở cạnh Bắc bước lên T2
  const railZ1 = STAIR.f2TopZ;
  const railZ2 = sz(247);
  const railX = STAIR.f2MaxX + 0.02;
  const railLen = railZ2 - railZ1;
  const topHandrail = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, railLen + 0.14, 12), woodRailMat);
  topHandrail.rotation.x = Math.PI / 2;
  topHandrail.position.set(railX, Y_F2 + 0.93, (railZ1 + railZ2) / 2);
  topHandrail.castShadow = true;
  floor2Group.add(topHandrail);

  const posts = 5;
  for (let i = 0; i <= posts; i++) {
    const pz = railZ1 + (i * railLen) / posts;
    const isWood = i === 0 || i === posts || i === 2;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(isWood ? 0.032 : 0.014, isWood ? 0.032 : 0.014, 0.93, 10), isWood ? woodRailMat : ironMat);
    post.position.set(railX, Y_F2 + 0.465, pz);
    floor2Group.add(post);
    if (i < posts) {
      const segMid = pz + railLen / posts / 2;
      const scroll = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.012, 8, 18), ironMat);
      scroll.rotation.y = Math.PI / 2;
      scroll.position.set(railX, Y_F2 + 0.54, segMid);
      floor2Group.add(scroll);
    }
  }
  const lowBar = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.035, railLen), ironMat);
  lowBar.position.set(railX, Y_F2 + 0.22, (railZ1 + railZ2) / 2);
  floor2Group.add(lowBar);
  colliders.push({ minX: railX - 0.08, maxX: railX + 0.08, minZ: railZ1 + 0.05, maxZ: railZ2, minY: Y_F2, maxY: Y_F2 + 1.4 });

  // =========================================================================
  // 6. SÀN TẦNG 2 & TƯỜNG TẦNG 2 (ĐẬY KÍN ĐẾN MÉP LỖ THANG + ỐP VÁCH GỖ SẢNH NGUYỆN)
  // =========================================================================
  addBox(floor2Group, sx(167), sx(376), Y_F2 - SLAB_T, Y_F2, sz(67), sz(198), mintFloorMat, undefined, true, true);
  addBox(floor2Group, STAIR.landMaxX, sx(376), Y_F2 - SLAB_T, Y_F2, sz(198), sz(249), mintFloorMat, undefined, true, true);
  addBox(floor2Group, sx(376), sx(448), Y_F2 - SLAB_T, Y_F2, sz(67), sz(278), mintFloorMat, undefined, true, true);

  buildWallWithOpenings({
    parent: floor2Group,
    axis: "x",
    fixed: sz(67),
    start: sx(167),
    end: sx(448),
    yBase: Y_F2,
    height: F2_WALL_H,
    mat: f1WallMat,
    colliders,
    openings: [
      { kind: "window", start: sx(206), end: sx(242) },
      { kind: "window", start: sx(304), end: sx(329) },
    ],
    doors,
    textures,
    floor: 2,
    trimMat: interiorTrimMat,
  });

  buildWallWithOpenings({
    parent: floor2Group,
    axis: "z",
    fixed: sx(167),
    start: sz(67),
    end: sz(249),
    yBase: Y_F2,
    height: F2_WALL_H,
    mat: f1WallMat,
    colliders,
    doors,
    textures,
    floor: 2,
    trimMat: interiorTrimMat,
  });

  // Cột ô bông gió gạch đỏ ở góc cầu thang Tầng 2 (khớp 03:55!)
  const ventCol = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.55, 0.42), new THREE.MeshStandardMaterial({ map: textures.breezeBlockRed, roughness: 0.85 }));
  ventCol.position.set(sx(168), Y_F2 + 1.15, sz(186));
  floor2Group.add(ventCol);

  buildWallWithOpenings({
    parent: floor2Group,
    axis: "x",
    fixed: sz(145),
    start: sx(167),
    end: sx(376),
    yBase: Y_F2,
    height: F2_WALL_H,
    mat: f2WallMat,
    colliders,
    openings: [
      { kind: "door", start: sx(172), end: sx(198), doorStyle: "wood", swingDir: 1 },
      { kind: "window", start: sx(214), end: sx(242) },
      { kind: "window", start: sx(303), end: sx(330) },
    ],
    doors,
    textures,
    floor: 2,
    trimMat: interiorTrimMat,
  });

  // Vách ốp gỗ ép vàng ấm mặt Nam tường P.4 + 6 khung ảnh kỷ niệm thật trong Sảnh nguyện T2
  const plyMat = new THREE.MeshStandardMaterial({ map: textures.plywoodWall, bumpMap: textures.woodBump, bumpScale: 0.008, roughness: 0.65 });
  const picFrameMat = new THREE.MeshStandardMaterial({ color: "#8a5a36", roughness: 0.5 });
  for (const [px1, px2] of [
    [sx(199), sx(213)],
    [sx(243), sx(302)],
    [sx(331), sx(375)],
  ]) {
    addBox(floor2Group, px1, px2, Y_F2 + 0.08, Y_ROOF - 0.04, sz(145) + 0.082, sz(145) + 0.1, plyMat, undefined, false, true);
  }
  const memCoords: [number, number][] = [
    [sx(254), Y_F2 + 2.08],
    [sx(271), Y_F2 + 1.88],
    [sx(289), Y_F2 + 2.1],
    [sx(256), Y_F2 + 1.5],
    [sx(273), Y_F2 + 1.46],
    [sx(290), Y_F2 + 1.66],
  ];
  memCoords.forEach(([fx, fy], idx) => {
    const fr = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.25, 0.025, 2, 0.006), picFrameMat);
    fr.position.set(fx, fy, sz(145) + 0.115);
    const picMat = new THREE.MeshStandardMaterial({
      map: textures.t2MemoryPhotos[idx % textures.t2MemoryPhotos.length],
      roughness: 0.42,
    });
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.195), picMat);
    pic.position.set(fx, fy, sz(145) + 0.13);
    floor2Group.add(fr, pic);
  });

  // Tường Đông Sảnh nguyện T2 dùng sơn xanh pastel nhạt khớp media_1797517379077
  buildWallWithOpenings({
    parent: floor2Group,
    axis: "x",
    fixed: sz(249),
    start: sx(167),
    end: sx(376),
    yBase: Y_F2,
    height: F2_WALL_H,
    mat: f1WallMat,
    colliders,
    openings: [
      { kind: "window", start: sx(198), end: sx(221) },
      { kind: "window", start: sx(260), end: sx(286) },
      { kind: "window", start: sx(316), end: sx(339) },
    ],
    doors,
    textures,
    floor: 2,
    trimMat: interiorTrimMat,
    breezeVent: true,
  });

  buildWallWithOpenings({
    parent: floor2Group,
    axis: "z",
    fixed: sx(376),
    start: sz(67),
    end: sz(249),
    yBase: Y_F2,
    height: F2_WALL_H,
    mat: f1WallMat,
    colliders,
    openings: [
      { kind: "door", start: sz(71), end: sz(92), height: 2.05, doorStyle: "wcBlue", swingDir: 1 },
      { kind: "door", start: sz(222), end: sz(244), doorStyle: "panelGrey", swingDir: -1 },
    ],
    doors,
    textures,
    floor: 2,
    trimMat: interiorTrimMat,
  });

  buildWallWithOpenings({ parent: floor2Group, axis: "x", fixed: sz(104), start: sx(376), end: sx(448), yBase: Y_F2, height: F2_WALL_H, mat: wcWallMat, colliders, doors, textures, floor: 2, trimMat: interiorTrimMat });
  buildWallWithOpenings({
    parent: floor2Group,
    axis: "x",
    fixed: sz(137),
    start: sx(376),
    end: sx(448),
    yBase: Y_F2,
    height: F2_WALL_H,
    mat: wcWallMat,
    colliders,
    openings: [{ kind: "door", start: sx(380), end: sx(404), height: 2.05, doorStyle: "wcBlue", swingDir: 1 }],
    doors,
    textures,
    floor: 2,
    trimMat: interiorTrimMat,
  });

  buildWallWithOpenings({
    parent: floor2Group,
    axis: "z",
    fixed: sx(448),
    start: sz(67),
    end: sz(278),
    yBase: Y_F2,
    height: F2_WALL_H,
    mat: f1WallMat,
    colliders,
    openings: [
      { kind: "window", start: sz(161), end: sz(187) },
      { kind: "window", start: sz(234), end: sz(265) },
    ],
    doors,
    textures,
    floor: 2,
    trimMat: interiorTrimMat,
  });

  buildWallWithOpenings({
    parent: floor2Group,
    axis: "x",
    fixed: sz(278),
    start: sx(376),
    end: sx(448),
    yBase: Y_F2,
    height: F2_WALL_H,
    mat: f1WallMat,
    colliders,
    openings: [{ kind: "window", start: sx(401), end: sx(423) }],
    doors,
    textures,
    floor: 2,
    trimMat: interiorTrimMat,
  });
  buildWallWithOpenings({ parent: floor2Group, axis: "z", fixed: sx(376), start: sz(249), end: sz(278), yBase: Y_F2, height: F2_WALL_H, mat: f1WallMat, colliders, doors, textures, floor: 2, trimMat: interiorTrimMat });

  // =========================================================================
  // 7. MÁI TÔN NHÀ CHÍNH + MÁI NHÀ XE + MÁI HIÊN SÂN PHẢI (00:04, 00:17)
  // =========================================================================
  const mainRoof = new THREE.Mesh(new THREE.BoxGeometry(sm(316), 0.06, sm(245)), roofMat);
  mainRoof.position.set(sx(308), Y_ROOF + 0.28, sz(168));
  mainRoof.rotation.x = 0.095;
  mainRoof.castShadow = true;
  roofGroup.add(mainRoof);

  const fascia = new THREE.Mesh(new THREE.BoxGeometry(sm(316), 0.14, 0.08), corniceMat);
  fascia.position.set(sx(308), Y_ROOF - 0.3, sz(288));
  roofGroup.add(fascia);

  const ceiling2 = new THREE.Mesh(new THREE.PlaneGeometry(sm(281), sm(184)), new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.9, side: THREE.DoubleSide }));
  ceiling2.rotation.x = Math.PI / 2;
  ceiling2.position.set(sx(307.5), Y_ROOF - 0.02, sz(158));
  roofGroup.add(ceiling2);

  const garageRoof = new THREE.Mesh(new THREE.BoxGeometry(sm(70), 0.06, sm(160)), roofMat);
  garageRoof.position.set(sx(137), Y_F1 + 2.88, sz(174));
  garageRoof.rotation.z = 0.08;
  garageRoof.castShadow = true;
  floor1Group.add(garageRoof);

  // Mái hiên tôn khung sắt nâu đỏ che mặt trước phải & hành lang P.3 (khớp ben phai nha.jpg)
  const porchGroup = new THREE.Group();
  const porchX1 = sx(315);
  const porchX2 = sx(542);
  const porchZ1 = sz(249);
  const porchZ2 = sz(312);
  const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(porchX2 - porchX1, 0.04, porchZ2 - porchZ1), roofMat);
  porchRoof.position.set((porchX1 + porchX2) / 2, 2.75, (porchZ1 + porchZ2) / 2);
  porchRoof.rotation.x = 0.14;
  porchRoof.castShadow = true;
  porchGroup.add(porchRoof);

  for (let pz = porchZ1 + 0.4; pz <= porchZ2 - 0.25; pz += 0.85) {
    const t = pz - (porchZ1 + porchZ2) / 2;
    const purlin = new THREE.Mesh(new THREE.BoxGeometry(porchX2 - porchX1, 0.045, 0.045), ironMat);
    purlin.position.set((porchX1 + porchX2) / 2, 2.71 - Math.sin(0.14) * t, pz);
    porchGroup.add(purlin);
  }
  for (const cx of [porchX1 + 0.25, (porchX1 + porchX2) / 2, porchX2 - 0.25]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.075, 2.52, 0.075), ironMat);
    col.position.set(cx, 1.26, porchZ2 - 0.15);
    col.castShadow = true;
    const basePlate = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.18), ironMat);
    basePlate.position.set(cx, 0.02, porchZ2 - 0.15);
    const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.075, porchZ2 - porchZ1), ironMat);
    rafter.position.set(cx, 2.68, (porchZ1 + porchZ2) / 2);
    rafter.rotation.x = 0.14;
    porchGroup.add(col, basePlate, rafter);
    colliders.push({ minX: cx - 0.08, maxX: cx + 0.08, minZ: porchZ2 - 0.23, maxZ: porchZ2 - 0.07, minY: 0, maxY: 2.5 });
  }
  floor1Group.add(porchGroup);

  return { colliders, doors, slidingGates, floor1Group, floor2Group, roofGroup, nightLights, emissiveBulbs };
}
