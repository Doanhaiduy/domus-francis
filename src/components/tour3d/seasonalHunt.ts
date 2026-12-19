import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { STAIR, sx, sz, Y_F1, Y_F2, Y_GROUND } from "./layout";

export interface HuntSpot {
  code: string;
  label: string;
  x: number;
  y: number;
  z: number;
}

export const HUNT_SPOTS: HuntSpot[] = [
  { code: "san_truoc", label: "Chân dốc sân trước", x: sx(210), y: Y_GROUND + 0.95, z: sz(342) },
  { code: "vuon_xoai", label: "Gốc cây xoài sân trước", x: sx(330), y: Y_GROUND + 0.95, z: sz(316) },
  { code: "san_phai", label: "Sân bên phải", x: sx(495), y: Y_GROUND + 0.95, z: sz(240) },
  { code: "sanh_t1", label: "Sảnh chung Tầng 1", x: sx(260), y: Y_F1 + 1.0, z: sz(230) },
  { code: "cau_thang", label: "Chiếu nghỉ cầu thang", x: sx(176), y: STAIR.landY + 0.9, z: sz(240) },
  { code: "sanh_t2", label: "Sảnh nguyện Tầng 2", x: sx(290), y: Y_F2 + 1.0, z: sz(205) },
];

export interface HuntItemMesh {
  code: string;
  label: string;
  baseY: number;
  group: THREE.Group;
  found: boolean;
}

export interface SeasonalHuntRig {
  seasonId: string;
  seasonKey: string;
  title: string;
  icon: string;
  root: THREE.Group;
  items: HuntItemMesh[];
}

export interface SeasonHuntMeta {
  title: string;
  icon: string;
  color: string;
  emissive: string;
  description: string;
}

export function getSeasonHuntMeta(seasonId: string): SeasonHuntMeta {
  switch (seasonId) {
    case "christmas":
    case "advent":
      return {
        title: "Săn Ngôi Sao Bêlem",
        icon: "⭐",
        color: "#fbbf24",
        emissive: "#f59e0b",
        description: "Trò chơi nhỏ khi tham quan 3D: đi lại gần hoặc chạm vào 6 ngôi sao phát sáng ẩn quanh khuôn viên Lưu Xá để thu thập đủ bộ.",
      };
    case "tet":
      return {
        title: "Tìm Bao Lì Xì Đầu Xuân",
        icon: "🧧",
        color: "#ef4444",
        emissive: "#dc2626",
        description: "Trò chơi nhỏ khi tham quan 3D: đi lại gần hoặc chạm vào 6 bao lì xì phát sáng ẩn quanh khuôn viên Lưu Xá để thu thập đủ bộ.",
      };
    case "easter":
      return {
        title: "Truy Tìm Trứng Phục Sinh",
        icon: "🥚",
        color: "#ec4899",
        emissive: "#db2777",
        description: "Trò chơi nhỏ khi tham quan 3D: đi lại gần hoặc chạm vào 6 quả trứng Phục Sinh ẩn quanh khuôn viên Lưu Xá để thu thập đủ bộ.",
      };
    default:
      return {
        title: "Săn Ngôi Sao Lưu Xá",
        icon: "⭐",
        color: "#fbbf24",
        emissive: "#38bdf8",
        description: "Trò chơi nhỏ khi tham quan 3D: đi lại gần hoặc chạm vào 6 ngôi sao phát sáng ẩn quanh khuôn viên Lưu Xá để thu thập đủ bộ.",
      };
  }
}

function createStarGeometry(outerR = 0.17, innerR = 0.075, depth = 0.055): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const points = 5;
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / points + Math.PI / 2;
    const px = Math.cos(angle) * r;
    const py = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(px, py);
    else shape.lineTo(px, py);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

function buildHuntItemsInto(root: THREE.Group, seasonId: string, foundCodes: string[]): HuntItemMesh[] {
  const vis = getSeasonHuntMeta(seasonId);
  const foundSet = new Set(foundCodes);
  const starGeo = seasonId !== "tet" && seasonId !== "easter" ? createStarGeometry(0.17, 0.075, 0.05) : null;

  return HUNT_SPOTS.map((spot, idx) => {
    const g = new THREE.Group();
    g.position.set(spot.x, spot.y, spot.z);

    const mat = new THREE.MeshStandardMaterial({
      color: vis.color,
      emissive: vis.emissive,
      emissiveIntensity: 0.95,
      roughness: 0.22,
      metalness: 0.4,
    });

    let core: THREE.Mesh;
    if (seasonId === "tet") {
      core = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.34, 0.05, 2, 0.015), mat);
    } else if (seasonId === "easter") {
      core = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 14), mat);
      core.scale.set(0.85, 1.25, 0.85);
    } else {
      core = new THREE.Mesh(starGeo ? starGeo.clone() : new THREE.OctahedronGeometry(0.2, 0), mat);
    }
    core.castShadow = true;
    core.userData.huntCode = spot.code;

    // Cột sáng mềm giúp dễ nhận ra vật phẩm từ xa
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.24, 1.35, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: vis.color,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    beam.position.y = -0.2;
    beam.userData.huntCode = spot.code;

    const halo = new THREE.Mesh(
      new THREE.RingGeometry(0.28, 0.36, 28),
      new THREE.MeshBasicMaterial({ color: "#fde68a", side: THREE.DoubleSide, transparent: true, opacity: 0.82 })
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.y = -0.78;
    halo.userData.huntCode = spot.code;
    halo.name = "huntHalo";

    g.add(core, beam, halo);
    g.userData.huntCode = spot.code;
    const isFound = foundSet.has(spot.code);
    g.visible = !isFound;
    root.add(g);

    return { code: spot.code, label: spot.label, baseY: spot.y + (idx % 2) * 0.04, group: g, found: isFound };
  });
}

function disposeGroupChildren(root: THREE.Group): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
      else obj.material.dispose();
    }
  });
  root.clear();
}

export function createSeasonalHunt(scene: THREE.Scene, seasonId: string, seasonKey: string, foundCodes: string[]): SeasonalHuntRig {
  const vis = getSeasonHuntMeta(seasonId);
  const root = new THREE.Group();
  const items = buildHuntItemsInto(root, seasonId, foundCodes);
  scene.add(root);
  return { seasonId, seasonKey, title: vis.title, icon: vis.icon, root, items };
}

export function updateSeasonalHuntSeason(rig: SeasonalHuntRig, seasonId: string, seasonKey: string, foundCodes: string[]): void {
  if (rig.seasonId === seasonId && rig.seasonKey === seasonKey) {
    syncSeasonalHuntFound(rig, foundCodes);
    return;
  }
  const vis = getSeasonHuntMeta(seasonId);
  disposeGroupChildren(rig.root);
  rig.seasonId = seasonId;
  rig.seasonKey = seasonKey;
  rig.title = vis.title;
  rig.icon = vis.icon;
  rig.items = buildHuntItemsInto(rig.root, seasonId, foundCodes);
}

export function syncSeasonalHuntFound(rig: SeasonalHuntRig, foundCodes: string[]): void {
  const s = new Set(foundCodes);
  for (const it of rig.items) {
    it.found = s.has(it.code);
    it.group.visible = !it.found;
  }
}

export function updateSeasonalHunt(rig: SeasonalHuntRig, timeSec: number): void {
  rig.items.forEach((it, idx) => {
    if (it.found) return;
    it.group.position.y = it.baseY + Math.sin(timeSec * 2.4 + idx) * 0.08;
    it.group.rotation.y = timeSec * 1.4 + idx * 0.7;
    const halo = it.group.getObjectByName("huntHalo");
    if (halo) {
      const pulse = 0.92 + Math.sin(timeSec * 3.5 + idx) * 0.14;
      halo.scale.set(pulse, pulse, 1);
    }
  });
}

export function disposeSeasonalHunt(rig: SeasonalHuntRig): void {
  disposeGroupChildren(rig.root);
  rig.root.parent?.remove(rig.root);
}
