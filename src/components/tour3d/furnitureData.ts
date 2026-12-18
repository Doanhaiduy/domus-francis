import { Y_F1, Y_F2, sx, type ColliderBox } from "./layout";

export type FurnitureKind =
  | "bed"
  | "bunk_bed"
  | "desk_pc"
  | "standing_desk"
  | "round_table"
  | "chair"
  | "wardrobe"
  | "fan"
  | "water_jug"
  | "gym_bench"
  | "prayer_table"
  | "altar_t1"
  | "altar_t2"
  | "clothes_rack";

export interface FurnitureItem {
  id: string;
  kind: FurnitureKind;
  floor: 1 | 2;
  x: number;
  z: number;
  rotY: number;
  color?: string;
}

export interface FurnitureCatalogMeta {
  kind: FurnitureKind;
  label: string;
  halfW: number;
  halfD: number;
  height: number;
  defaultColor?: string;
}

export const FURNITURE_CATALOG: Record<FurnitureKind, FurnitureCatalogMeta> = {
  bed: { kind: "bed", label: "Giường đơn", halfW: 0.46, halfD: 0.96, height: 0.95, defaultColor: "#475569" },
  bunk_bed: { kind: "bunk_bed", label: "Giường tầng", halfW: 0.48, halfD: 0.98, height: 1.8, defaultColor: "#5b728c" },
  desk_pc: { kind: "desk_pc", label: "Bàn học + Máy tính", halfW: 0.54, halfD: 0.3, height: 1.1 },
  standing_desk: { kind: "standing_desk", label: "Bàn đứng 2 màn hình", halfW: 0.66, halfD: 0.47, height: 1.15 },
  round_table: { kind: "round_table", label: "Bàn tròn nhỏ", halfW: 0.49, halfD: 0.49, height: 0.58 },
  chair: { kind: "chair", label: "Ghế ngồi", halfW: 0.21, halfD: 0.21, height: 0.85, defaultColor: "#b94a48" },
  wardrobe: { kind: "wardrobe", label: "Tủ gỗ", halfW: 0.55, halfD: 0.22, height: 1.45 },
  fan: { kind: "fan", label: "Quạt đứng", halfW: 0.22, halfD: 0.22, height: 1.15, defaultColor: "#d97742" },
  water_jug: { kind: "water_jug", label: "Bình nước 20L", halfW: 0.18, halfD: 0.18, height: 1.05 },
  gym_bench: { kind: "gym_bench", label: "Ghế tập gym", halfW: 0.22, halfD: 0.52, height: 0.62 },
  prayer_table: { kind: "prayer_table", label: "Bàn phòng nguyện", halfW: 1.34, halfD: 0.36, height: 0.98 },
  altar_t1: { kind: "altar_t1", label: "Bàn thờ Tầng 1", halfW: 0.94, halfD: 0.28, height: 1.25 },
  altar_t2: { kind: "altar_t2", label: "Bục bàn thờ T2", halfW: 0.22, halfD: 0.3, height: 1.7 },
  clothes_rack: { kind: "clothes_rack", label: "Giá treo đồ", halfW: 0.24, halfD: 0.74, height: 1.58 },
};

export const FURNITURE_KIND_LIST: FurnitureCatalogMeta[] = Object.values(FURNITURE_CATALOG);

export function computeFurnitureCollider(item: FurnitureItem): ColliderBox {
  const meta = FURNITURE_CATALOG[item.kind];
  const baseY = item.floor === 2 ? Y_F2 : Y_F1;
  const c = Math.abs(Math.cos(item.rotY));
  const s = Math.abs(Math.sin(item.rotY));
  const hw = c * meta.halfW + s * meta.halfD;
  const hd = s * meta.halfW + c * meta.halfD;
  return {
    minX: item.x - hw,
    maxX: item.x + hw,
    minZ: item.z - hd,
    maxZ: item.z + hd,
    minY: baseY,
    maxY: baseY + meta.height,
  };
}

/** Bố cục mặc định được lưu trực tiếp theo sắp xếp thực tế của quản trị viên + đồ Sảnh 1 / Sảnh nguyện T2. */
export const DEFAULT_FURNITURE: FurnitureItem[] = [
  // --- PHÒNG 1 (Tầng 1) ---
  { id: "p1-bed-1", kind: "bed", floor: 1, x: -6.05, z: -5.5, rotY: -1.571, color: "#475569" },
  { id: "p1-desk-1", kind: "desk_pc", floor: 1, x: -5.35, z: -3.1, rotY: -1.571 },
  { id: "p1-chair-1", kind: "chair", floor: 1, x: -5.9, z: -3.15, rotY: 1.571, color: "#b94a48" },
  { id: "p1-fan-1", kind: "fan", floor: 1, x: -7.15, z: -3.3, rotY: 3.141, color: "#94a3b8" },

  // --- PHÒNG 2 (Tầng 1) ---
  { id: "p2-bunk-1", kind: "bunk_bed", floor: 1, x: -3.95, z: -2.15, rotY: 0, color: "#5b728c" },
  { id: "p2-bed-2", kind: "bed", floor: 1, x: -2.9, z: -3.75, rotY: -4.713, color: "#6f5e53" },
  { id: "p2-desk-1", kind: "desk_pc", floor: 1, x: -0.85, z: -1.2, rotY: -3.142 },
  { id: "p2-chair-1", kind: "chair", floor: 1, x: -0.75, z: -1.8, rotY: 0, color: "#b94a48" },
  { id: "p2-desk-2", kind: "desk_pc", floor: 1, x: -2.3, z: -1.2, rotY: 3.142 },
  { id: "p2-chair-2", kind: "chair", floor: 1, x: -1.7, z: -1.95, rotY: 0, color: "#466fa3" },
  { id: "p2-ward-1", kind: "wardrobe", floor: 1, x: -2.7, z: -6.65, rotY: 0 },
  { id: "p2-jug-1", kind: "water_jug", floor: 1, x: 1.25, z: -1.9, rotY: 0 },
  { id: "p2-fan-1", kind: "fan", floor: 1, x: -1.3, z: -3.75, rotY: -1.047, color: "#d97742" },
  { id: "desk_pc-mxrqiy5g-407", kind: "desk_pc", floor: 1, x: -3.75, z: -5.55, rotY: -4.713 },
  { id: "chair-mxrqj5uw-778", kind: "chair", floor: 1, x: -3, z: -5.4, rotY: -14.139, color: "#b94a48" },

  // --- PHÒNG 3 (Tầng 1) ---
  { id: "p3-bed-1", kind: "bed", floor: 1, x: 2.65, z: -3.3, rotY: 0, color: "#5b728c" },
  { id: "p3-bed-2", kind: "bed", floor: 1, x: 4.8, z: 0.95, rotY: 0, color: "#475569" },
  { id: "p3-desk-1", kind: "desk_pc", floor: 1, x: 2.25, z: -0.65, rotY: -4.713 },
  { id: "p3-chair-1", kind: "chair", floor: 1, x: 2.9, z: -0.6, rotY: -1.571, color: "#466fa3" },
  { id: "p3-desk-2", kind: "desk_pc", floor: 1, x: 2.35, z: 2.4, rotY: 1.571 },
  { id: "p3-chair-2", kind: "chair", floor: 1, x: 3.05, z: 2.2, rotY: -1.571, color: "#b94a48" },
  { id: "p3-fan-1", kind: "fan", floor: 1, x: 3.2, z: -1.75, rotY: -7.07, color: "#d97742" },
  { id: "water_jug-mxrr1asq-499", kind: "water_jug", floor: 1, x: 4.9, z: -1.95, rotY: 0 },

  // --- PHÒNG 4 (Tầng 2) ---
  { id: "p4-bed-1", kind: "bed", floor: 2, x: -8.05, z: -6, rotY: 0, color: "#5b728c" },
  { id: "p4-bed-2", kind: "bed", floor: 2, x: -5.5, z: -3.9, rotY: 1.57, color: "#6f5e53" },
  { id: "p4-bed-3", kind: "bed", floor: 2, x: -2.45, z: -4.1, rotY: -1.571, color: "#475569" },
  { id: "p4-desk-1", kind: "desk_pc", floor: 2, x: -4.8, z: -6.65, rotY: 0 },
  { id: "p4-chair-1", kind: "chair", floor: 2, x: -4.7, z: -6.1, rotY: 3.142, color: "#466fa3" },
  { id: "p4-desk-2", kind: "desk_pc", floor: 2, x: -2.5, z: -6.4, rotY: 0 },
  { id: "p4-chair-2", kind: "chair", floor: 2, x: -2.4, z: -5.75, rotY: 3.142, color: "#4ca968" },
  { id: "p4-fan-1", kind: "fan", floor: 2, x: -4.6, z: -4.85, rotY: -0.4, color: "#94a3b8" },

  // --- PHÒNG 5 (Tầng 2) ---
  { id: "p5-bed-1", kind: "bed", floor: 2, x: 4.45, z: -1.55, rotY: 0, color: "#475569" },
  { id: "p5-bed-2", kind: "bed", floor: 2, x: 4.65, z: 2.25, rotY: 0, color: "#5b728c" },
  { id: "p5-fan-1", kind: "fan", floor: 2, x: 3.6, z: -0.2, rotY: 1.571, color: "#d97742" },

  // --- SẢNH ĐỌC KINH (Tầng 1) & SẢNH NGUYỆN (Tầng 2) ---
  { id: "s1-altar-1", kind: "altar_t1", floor: 1, x: -3.15, z: -0.2, rotY: 0 },
  { id: "s1-chair-1", kind: "chair", floor: 1, x: -1.75, z: 0.2, rotY: 0.1, color: "#4ca968" },
  { id: "s1-chair-2", kind: "chair", floor: 1, x: -1.2, z: 0.2, rotY: -0.05, color: "#c86d44" },
  { id: "s1-chair-3", kind: "chair", floor: 1, x: -0.65, z: 0.2, rotY: 0.05, color: "#b94a48" },
  { id: "s1-gym-1", kind: "gym_bench", floor: 1, x: 0.2, z: 1.6, rotY: 1.571 },
  { id: "s1-jug-stair", kind: "water_jug", floor: 1, x: -8.2, z: 0.6, rotY: 0 },
  { id: "s2-altar-1", kind: "altar_t2", floor: 2, x: 1.52, z: -1.2, rotY: 0 },
  { id: "s2-table-1", kind: "prayer_table", floor: 2, x: -3.4, z: 1.35, rotY: 0 },
];

export function normalizeFurnitureList(raw: unknown): FurnitureItem[] {
  if (!Array.isArray(raw) || raw.length === 0) return DEFAULT_FURNITURE.map((x) => ({ ...x }));
  const out: FurnitureItem[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const o = item as Record<string, unknown>;
    const kind = o.kind as FurnitureKind;
    if (!kind || !(kind in FURNITURE_CATALOG)) continue;
    const floor = o.floor === 2 ? 2 : o.floor === 1 ? 1 : null;
    if (!floor) continue;
    if (typeof o.id !== "string" || !o.id.trim()) continue;
    if (typeof o.x !== "number" || !Number.isFinite(o.x) || typeof o.z !== "number" || !Number.isFinite(o.z)) continue;
    const rotY = typeof o.rotY === "number" && Number.isFinite(o.rotY) ? o.rotY : 0;
    const clampedX = o.x > sx(440) && o.x <= sx(480) ? sx(438) : o.x;
    out.push({
      id: o.id.slice(0, 64),
      kind,
      floor,
      x: Number(clampedX.toFixed(3)),
      z: Number(o.z.toFixed(3)),
      rotY: Number(rotY.toFixed(3)),
      color: typeof o.color === "string" ? o.color : FURNITURE_CATALOG[kind].defaultColor,
    });
  }
  return out.length > 0 ? out : DEFAULT_FURNITURE.map((x) => ({ ...x }));
}
