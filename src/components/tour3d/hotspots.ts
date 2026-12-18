import { Y_F1, sx, sz } from "./layout";

export type HotspotKind = "whiteboard" | "qr";

export interface TourHotspot {
  id: string;
  title: string;
  subtitle: string;
  actionLabel: string;
  kind: HotspotKind;
  x: number;
  y: number;
  z: number;
  radius: number;
  requiresAuthBoard?: boolean;
}

export const TOUR_HOTSPOTS: TourHotspot[] = [
  {
    id: "whiteboard",
    title: "Bảng đọc kinh & Trực tuần",
    subtitle: "Cập nhật trực tiếp Trưởng nhà, thành viên, lịch trực tuần và anh em vắng mặt.",
    actionLabel: "Đọc bảng tin & trực tuần",
    kind: "whiteboard",
    x: sx(311),
    y: Y_F1,
    z: sz(208),
    radius: 2.4,
  },
  {
    id: "qr_board",
    title: "Bảng mã QR anh em",
    subtitle: "Chạm để mở danh sách tài khoản ngân hàng & mã VietQR của từng thành viên.",
    actionLabel: "Mở bảng mã QR",
    kind: "qr",
    x: sx(336),
    y: Y_F1,
    z: sz(208),
    radius: 2.1,
    requiresAuthBoard: true,
  },
];

export function findNearestHotspot(
  px: number,
  py: number,
  pz: number,
  _showGrotto: boolean,
  hasAuthBoard: boolean
): TourHotspot | null {
  let best: TourHotspot | null = null;
  let bestDist = Infinity;

  for (const hs of TOUR_HOTSPOTS) {
    if (hs.requiresAuthBoard && !hasAuthBoard) continue;
    if (Math.abs(py - hs.y) > 1.75) continue;
    const d = Math.hypot(px - hs.x, pz - hs.z);
    if (d <= hs.radius && d < bestDist) {
      bestDist = d;
      best = hs;
    }
  }
  return best;
}
