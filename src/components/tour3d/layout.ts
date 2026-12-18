// Hệ tọa độ 3D chuẩn quy đổi trực tiếp từ bản vẽ SVG 2D (viewBox 680 x 420) trong src/components/FloorplanCanvas.tsx.
// Quy ước: trục X = Đông/Tây (trái/phải SVG), trục Z = Bắc/Nam (trên/dưới SVG), trục Y = cao độ (mét).

export const SVG_W = 680;
export const SVG_H = 420;
export const SCALE = 0.05; // 1 px SVG = 0.05 m (lô đất 650x395 px => 32.5m x 19.75m)
export const ORIGIN_X = 340;
export const ORIGIN_Y = 210;

export const sx = (svgX: number): number => (svgX - ORIGIN_X) * SCALE;
export const sz = (svgY: number): number => (svgY - ORIGIN_Y) * SCALE;
export const sm = (svgLen: number): number => svgLen * SCALE;

// Cao độ chuẩn (mét)
export const Y_GROUND = 0;
export const GATE_ELEVATION = 1.35; // Mặt đường & cổng kéo cao hơn sân nhà 1.35m (khớp ảnh thực tế truoccong*.jpg)
export const Y_F1 = 0.16; // Nền Tầng 1 cao hơn sân 16cm (1 bậc thềm)
export const Y_F2 = 3.5; // Mặt sàn Tầng 2
export const F1_CLEAR_H = 3.16; // Chiều cao thông thủy Tầng 1
export const SLAB_T = Y_F2 - (Y_F1 + F1_CLEAR_H); // Độ dày sàn Tầng 2 (~0.18m)
export const F2_WALL_H = 3.2; // Chiều cao tường Tầng 2
export const Y_ROOF = Y_F2 + F2_WALL_H; // 6.7m

export const WALL_THICK = 0.16;

// Ranh giới lô đất (SVG: x=20..670, y=10..525 — kéo dài sân trước khớp khoảng cách thật ra cổng)
export const LOT = {
  minX: sx(20),
  maxX: sx(670),
  minZ: sz(10),
  maxZ: sz(525),
};

// Cổng kéo phía trước nhích trái để mép trái thẳng với mép tường Nhà xe (x = sx(167))
export const MAIN_GATE = {
  centerX: sx(207), // gateLeft ≈ sx(169), gateRight ≈ sx(245)
  z: LOT.maxZ,
  width: 3.8,
};

// Dốc lối vào lát gạch con sâu từ sân nhà (Y=0) lên mặt cổng/đường (Y=1.35)
export const DRIVEWAY_SLOPE = {
  minX: sx(167),
  maxX: sx(247),
  yardZ: sz(355),
  gateZ: LOT.maxZ,
  topY: GATE_ELEVATION,
};

// Cầu thang 2 khúc chữ L bên trong Sảnh chung T1 (tuyệt đối không thò sang P.1):
// Khúc 1: áp sát tường mặt tiền (z=249), đi sang Tây (-X) từ sx(207) lên chiếu nghỉ góc SW.
// Chiếu nghỉ: góc Tây-Nam (x: sx(167)..sx(185), z: sz(231)..sz(249), cao độ Y_F1 + 1.04 = 1.20m).
// Khúc 2: bẻ thẳng hướng Bắc (-Z) dọc tường Tây x=sx(167) từ sz(231) lên sz(198)+0.08 (Y_F2 = 3.50m).
export const STAIR = {
  f1MinX: sx(185),
  f1MaxX: sx(207),
  f1MinZ: sz(231),
  f1MaxZ: sz(249),
  steps1: 4,
  landMinX: sx(167),
  landMaxX: sx(185),
  landMinZ: sz(231),
  landMaxZ: sz(249),
  landY: Y_F1 + 1.04, // 1.20m
  f2MinX: sx(167),
  f2MaxX: sx(185),
  f2TopZ: sz(198) + 0.08,
  f2BotZ: sz(231),
  steps2: 8,
};

export interface ColliderBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY: number;
  maxY: number;
}

export type ZoneId =
  | "SAN_TRUOC"
  | "HANG_DA"
  | "SAN_PHAI"
  | "SAN_TRAI"
  | "SAN_SAU"
  | "P.XE"
  | "P.SANH1"
  | "P.1"
  | "P.2"
  | "P.WC_P2"
  | "P.3"
  | "P.WC_NGOAI"
  | "CAU_THANG"
  | "P.SANH2"
  | "P.4"
  | "P.WC_P4"
  | "P.5"
  | "P.WC_P5";

export interface TourZone {
  id: ZoneId;
  name: string;
  floor: 0 | 1 | 2;
  tag: string;
  description: string;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
}

export interface TeleportPoint {
  id: ZoneId;
  label: string;
  group: "Khuôn viên" | "Tầng 1" | "Tầng 2";
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export const TOUR_ZONES: TourZone[] = [
  {
    id: "HANG_DA",
    name: "Hang đá Đức Mẹ",
    floor: 0,
    tag: "Điểm nhấn",
    description: "Hang đá Đức Mẹ đặt trang trọng bên trái cửa chính với chậu cây xanh và ánh đèn vàng ấm buổi tối.",
    bounds: { minX: sx(195), maxX: sx(252), minZ: sz(249), maxZ: sz(295) },
  },
  {
    id: "P.XE",
    name: "Nhà để xe",
    floor: 1,
    tag: "Tầng 1",
    description: "Khu vực để xe máy của anh em sinh viên với tường gạch đỏ mộc, nền gạch bông, kệ đồ và lối thông vào sảnh.",
    bounds: { minX: sx(107), maxX: sx(167), minZ: sz(99), maxZ: sz(249) },
  },
  {
    id: "P.1",
    name: "Phòng 1",
    floor: 1,
    tag: "Phòng ở · Tầng 1",
    description: "Phòng sinh viên tầng 1 có cửa sổ thoáng, giường, bàn học và lối ra sân hông.",
    bounds: { minX: sx(167), maxX: sx(243), minZ: sz(67), maxZ: sz(198) },
  },
  {
    id: "P.WC_P2",
    name: "NVS + Tắm Phòng 2",
    floor: 1,
    tag: "Vệ sinh · Tầng 1",
    description: "Khu vệ sinh và phòng tắm khép kín phục vụ Phòng 2.",
    bounds: { minX: sx(376), maxX: sx(448), minZ: sz(67), maxZ: sz(108) },
  },
  {
    id: "P.2",
    name: "Phòng 2",
    floor: 1,
    tag: "Phòng ở · Tầng 1",
    description: "Phòng ở tầng 1 có giường tầng, giường đơn, bàn học cạnh cửa sổ và khu vệ sinh riêng.",
    bounds: { minX: sx(243), maxX: sx(376), minZ: sz(67), maxZ: sz(198) },
  },
  {
    id: "P.3",
    name: "Phòng 3",
    floor: 1,
    tag: "Phòng ở · Tầng 1",
    description: "Phòng ngủ tầng 1 hướng ra mái hiên sân phải, thoáng mát và nhiều ánh sáng.",
    bounds: { minX: sx(376), maxX: sx(448), minZ: sz(108), maxZ: sz(273) },
  },
  {
    id: "P.SANH1",
    name: "Sảnh chung Tầng 1",
    floor: 1,
    tag: "Sinh hoạt chung · Tầng 1",
    description: "Không gian sinh hoạt chung, đọc kinh tối ngày thường với bàn thờ, bảng thông báo và ghế ngồi.",
    bounds: { minX: sx(167), maxX: sx(376), minZ: sz(198), maxZ: sz(249) },
  },
  {
    id: "P.WC_NGOAI",
    name: "Khu WC & Giặt ngoài",
    floor: 1,
    tag: "Tiện ích · Sân sau",
    description: "Dãy nhà vệ sinh, nhà tắm chung và phòng giặt đồ có mái che ngoài sân sau bên phải.",
    bounds: { minX: sx(496), maxX: sx(662), minZ: sz(12), maxZ: sz(128) },
  },
  {
    id: "P.4",
    name: "Phòng 4",
    floor: 2,
    tag: "Phòng ở · Tầng 2",
    description: "Phòng ngủ rộng trên tầng 2 với nhiều cửa sổ đón gió, giá treo đồ và khu vệ sinh riêng.",
    bounds: { minX: sx(167), maxX: sx(376), minZ: sz(67), maxZ: sz(145) },
  },
  {
    id: "P.WC_P4",
    name: "NVS + Tắm Phòng 4",
    floor: 2,
    tag: "Vệ sinh · Tầng 2",
    description: "Khu vệ sinh và phòng tắm riêng của Phòng 4 trên tầng 2.",
    bounds: { minX: sx(376), maxX: sx(448), minZ: sz(67), maxZ: sz(104) },
  },
  {
    id: "P.WC_P5",
    name: "NVS Phòng 5",
    floor: 2,
    tag: "Vệ sinh · Tầng 2",
    description: "Nhà vệ sinh riêng của Phòng 5 trên tầng 2.",
    bounds: { minX: sx(376), maxX: sx(448), minZ: sz(104), maxZ: sz(137) },
  },
  {
    id: "P.5",
    name: "Phòng 5",
    floor: 2,
    tag: "Phòng ở · Tầng 2",
    description: "Phòng ở tầng 2 thoáng đãng nhìn ra sân phải và sân trước.",
    bounds: { minX: sx(376), maxX: sx(448), minZ: sz(137), maxZ: sz(278) },
  },
  {
    id: "P.SANH2",
    name: "Sảnh nguyện Tầng 2",
    floor: 2,
    tag: "Nhà nguyện · Tầng 2",
    description: "Sảnh cầu nguyện chung ấm cúng trên tầng 2 với bàn thờ gỗ, bàn học chung và lan can cầu thang.",
    bounds: { minX: sx(167), maxX: sx(376), minZ: sz(145), maxZ: sz(249) },
  },
  {
    id: "SAN_PHAI",
    name: "Sân phải & Mái hiên",
    floor: 0,
    tag: "Khuôn viên",
    description: "Khoảng sân bên phải nhà có mái hiên tôn mát mẻ, giàn phơi đồ, cây cổ thụ và lối đi ra khu vệ sinh ngoài.",
    bounds: { minX: sx(448), maxX: LOT.maxX, minZ: sz(130), maxZ: sz(310) },
  },
  {
    id: "SAN_TRAI",
    name: "Sân trái",
    floor: 0,
    tag: "Khuôn viên",
    description: "Lối đi hông bên trái có mái tôn che và tường đá chẻ thoáng trống.",
    bounds: { minX: LOT.minX, maxX: sx(107), minZ: sz(67), maxZ: sz(275) },
  },
  {
    id: "SAN_SAU",
    name: "Sân sau",
    floor: 0,
    tag: "Khuôn viên",
    description: "Hành lang bê tông phía sau nhà có mái tôn che, thông ra khu giặt đồ và vệ sinh ngoài.",
    bounds: { minX: LOT.minX, maxX: sx(500), minZ: LOT.minZ, maxZ: sz(67) },
  },
  {
    id: "SAN_TRUOC",
    name: "Cổng kéo & Sân trước",
    floor: 0,
    tag: "Khuôn viên",
    description: "Cổng kéo lưới sắt trên mặt đường dốc xuống sân gạch con sâu, hướng thẳng vào mặt tiền xanh pastel của lưu xá.",
    bounds: { minX: LOT.minX, maxX: LOT.maxX, minZ: sz(249), maxZ: LOT.maxZ },
  },
];

export const TELEPORT_POINTS: TeleportPoint[] = [
  { id: "SAN_TRUOC", label: "Cổng kéo & Dốc lối vào", group: "Khuôn viên", x: MAIN_GATE.centerX, y: 1.25, z: sz(512), yaw: 0 },
  { id: "HANG_DA", label: "Hang đá Giáng sinh", group: "Khuôn viên", x: sx(226), y: Y_GROUND, z: sz(295), yaw: 0 },
  { id: "SAN_PHAI", label: "Sân phải & Mái hiên", group: "Khuôn viên", x: sx(530), y: Y_GROUND, z: sz(220), yaw: Math.PI / 2 },
  { id: "P.WC_NGOAI", label: "Khu WC & Giặt ngoài", group: "Khuôn viên", x: sx(580), y: Y_GROUND, z: sz(118), yaw: 0 },
  { id: "SAN_SAU", label: "Sân sau", group: "Khuôn viên", x: sx(285), y: Y_GROUND, z: sz(40), yaw: Math.PI },
  { id: "SAN_TRAI", label: "Sân trái", group: "Khuôn viên", x: sx(74), y: Y_GROUND, z: sz(225), yaw: -Math.PI / 2 },
  { id: "P.SANH1", label: "Sảnh chung Tầng 1", group: "Tầng 1", x: sx(274), y: Y_F1, z: sz(226), yaw: 0 },
  { id: "P.XE", label: "Nhà để xe", group: "Tầng 1", x: sx(137), y: Y_F1 - 0.04, z: sz(220), yaw: 0 },
  { id: "P.1", label: "Phòng 1", group: "Tầng 1", x: sx(205), y: Y_F1, z: sz(148), yaw: 0 },
  { id: "P.2", label: "Phòng 2", group: "Tầng 1", x: sx(310), y: Y_F1, z: sz(148), yaw: 0 },
  { id: "P.3", label: "Phòng 3", group: "Tầng 1", x: sx(412), y: Y_F1, z: sz(195), yaw: 0 },
  { id: "P.SANH2", label: "Sảnh nguyện Tầng 2", group: "Tầng 2", x: sx(268), y: Y_F2, z: sz(196), yaw: -Math.PI / 2 },
  { id: "P.4", label: "Phòng 4", group: "Tầng 2", x: sx(268), y: Y_F2, z: sz(108), yaw: 0 },
  { id: "P.5", label: "Phòng 5", group: "Tầng 2", x: sx(412), y: Y_F2, z: sz(205), yaw: 0 },
];

export function detectZone(x: number, y: number, z: number): TourZone {
  const inStairFootprint =
    (x >= STAIR.f1MinX - 0.15 && x <= STAIR.f1MaxX + 0.15 && z >= STAIR.f1MinZ - 0.1 && z <= STAIR.f1MaxZ + 0.1) ||
    (x >= STAIR.landMinX - 0.1 && x <= STAIR.f2MaxX + 0.12 && z >= STAIR.f2TopZ - 0.1 && z <= STAIR.landMaxZ + 0.1);
  if (inStairFootprint && y > Y_F1 + 0.35 && y < Y_F2 - 0.25) {
    return {
      id: "CAU_THANG",
      name: "Cầu thang lên Tầng 2",
      floor: 1,
      tag: "Kết nối 2 tầng",
      description: "Cầu thang 2 khúc chữ L dọc góc Tây-Nam Sảnh chung nối Tầng 1 lên Sảnh nguyện Tầng 2.",
      bounds: { minX: STAIR.landMinX, maxX: STAIR.f1MaxX, minZ: STAIR.f2TopZ, maxZ: STAIR.landMaxZ },
    };
  }
  const floor: 0 | 1 | 2 = y >= Y_F2 - 0.4 ? 2 : x >= sx(107) && x <= sx(448) && z >= sz(67) && z <= sz(278) ? 1 : 0;

  for (const zItem of TOUR_ZONES) {
    const matchFloor = zItem.floor === floor || (floor === 0 && zItem.id === "P.WC_NGOAI");
    if (!matchFloor) continue;
    const b = zItem.bounds;
    if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ) return zItem;
  }
  if (floor === 2) return TOUR_ZONES.find((t) => t.id === "P.SANH2")!;
  if (floor === 1) return TOUR_ZONES.find((t) => t.id === "P.SANH1")!;
  return TOUR_ZONES.find((t) => t.id === "SAN_TRUOC")!;
}
