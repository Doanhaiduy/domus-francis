import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { sx, sz, Y_F1, Y_F2, Y_GROUND } from "./layout";

export interface HuntSpot {
  code: string;
  label: string;
  x: number;
  y: number;
  z: number;
}

export const HUNT_SPOTS: HuntSpot[] = [
  { code: "san_truoc", label: "Sân trước cổng", x: sx(210), y: Y_GROUND + 0.65, z: sz(380) },
  { code: "vuon_xoai", label: "Góc cây xoài sân trước", x: sx(115), y: Y_GROUND + 0.65, z: sz(305) },
  { code: "san_phai", label: "Sân bên phải", x: sx(495), y: Y_GROUND + 0.65, z: sz(240) },
  { code: "sanh_t1", label: "Sảnh chung Tầng 1", x: sx(260), y: Y_F1 + 0.75, z: sz(232) },
  { code: "cau_thang", label: "Chiếu nghỉ cầu thang", x: sx(176), y: Y_F1 + 1.85, z: sz(240) },
  { code: "sanh_t2", label: "Hành lang Tầng 2", x: sx(290), y: Y_F2 + 0.75, z: sz(210) },
];

export interface HuntItemMesh {
  code: string;
  label: string;
  baseY: number;
  group: THREE.Group;
  found: boolean;
}

export interface SeasonalHuntRig {
  seasonKey: string;
  title: string;
  icon: string;
  root: THREE.Group;
  items: HuntItemMesh[];
}

function seasonVisual(seasonId: string): { title: string; icon: string; color: string; emissive: string } {
  switch (seasonId) {
    case "christmas":
    case "advent":
      return { title: "Săn Ngôi Sao Bêlem", icon: "⭐", color: "#fbbf24", emissive: "#f59e0b" };
    case "tet":
      return { title: "Tìm Bao Lì Xì Đầu Xuân", icon: "🧧", color: "#ef4444", emissive: "#dc2626" };
    case "easter":
      return { title: "Truy Tìm Trứng Phục Sinh", icon: "🥚", color: "#ec4899", emissive: "#db2777" };
    default:
      return { title: "Tìm Dấu Ấn Bình An", icon: "🕊️", color: "#38bdf8", emissive: "#0284c7" };
  }
}

export function createSeasonalHunt(scene: THREE.Scene, seasonId: string, seasonKey: string, foundCodes: string[]): SeasonalHuntRig {
  const vis = seasonVisual(seasonId);
  const root = new THREE.Group();
  const foundSet = new Set(foundCodes);

  const items: HuntItemMesh[] = HUNT_SPOTS.map((spot, idx) => {
    const g = new THREE.Group();
    g.position.set(spot.x, spot.y, spot.z);

    const mat = new THREE.MeshStandardMaterial({
      color: vis.color,
      emissive: vis.emissive,
      emissiveIntensity: 0.75,
      roughness: 0.25,
      metalness: 0.35,
    });

    let core: THREE.Mesh;
    if (seasonId === "tet") {
      core = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.34, 0.05, 2, 0.015), mat);
    } else if (seasonId === "easter") {
      core = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 14), mat);
      core.scale.set(0.85, 1.25, 0.85);
    } else {
      core = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), mat);
    }
    core.castShadow = true;
    core.userData.huntCode = spot.code;

    const halo = new THREE.Mesh(
      new THREE.RingGeometry(0.22, 0.28, 24),
      new THREE.MeshBasicMaterial({ color: "#fde68a", side: THREE.DoubleSide, transparent: true, opacity: 0.7 })
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.y = -0.22;
    halo.userData.huntCode = spot.code;

    g.add(core, halo);
    g.userData.huntCode = spot.code;
    const isFound = foundSet.has(spot.code);
    g.visible = !isFound;
    root.add(g);

    return { code: spot.code, label: spot.label, baseY: spot.y + (idx % 2) * 0.04, group: g, found: isFound };
  });

  scene.add(root);
  return { seasonKey, title: vis.title, icon: vis.icon, root, items };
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
  });
}

export function disposeSeasonalHunt(rig: SeasonalHuntRig): void {
  rig.root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
      else obj.material.dispose();
    }
  });
  rig.root.parent?.remove(rig.root);
}
