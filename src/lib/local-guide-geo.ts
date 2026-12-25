// Tiện ích địa lý cho Cẩm nang & Bản đồ quanh Lưu Xá Phanxicô (thuần TS, dùng cả client/server).

export const DORM_COORDS = {
  lat: 12.2704229,
  lng: 109.2016607,
  name: "Lưu Xá Phanxicô",
  address: "Khu Hòn Chồng – ĐH Nha Trang, Bắc Nha Trang",
} as const;

export interface AreaPreset {
  id: string;
  label: string;
  lat: number;
  lng: number;
  zoom: number;
}

export const AREA_PRESETS: AreaPreset[] = [
  { id: "dorm", label: "Quanh Lưu Xá (500m)", lat: 12.2704229, lng: 109.2016607, zoom: 16 },
  { id: "ntu", label: "ĐH Nha Trang", lat: 12.268215, lng: 109.201754, zoom: 16 },
  { id: "vinh-hai", label: "Vĩnh Hải", lat: 12.2815, lng: 109.1965, zoom: 15 },
  { id: "center", label: "Chợ Đầm / Trung tâm", lat: 12.2492, lng: 109.1912, zoom: 14 },
  { id: "city", label: "Toàn Nha Trang", lat: 12.256, lng: 109.188, zoom: 12 },
];

/** Khoảng cách đường chim bay (mét) theo công thức Haversine */
export function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6_371_000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function distanceFromDorm(lat: number | null | undefined, lng: number | null | undefined): number | null {
  if (typeof lat !== "number" || typeof lng !== "number" || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return haversineMeters(DORM_COORDS.lat, DORM_COORDS.lng, lat, lng);
}

/** Hiển thị khoảng cách gọn gàng (VD: "530 m", "1,4 km") */
export function formatDistance(meters: number | null | undefined): string {
  if (meters == null || !Number.isFinite(meters)) return "";
  if (meters < 1000) return `${Math.round(meters / 10) * 10} m`;
  return `${(meters / 1000).toFixed(1).replace(".", ",")} km`;
}

/** Ước lượng thời gian di chuyển (phút) có tính hệ số đường phố thực tế ~1.28x */
export function estimateTravelMinutes(meters: number, mode: "walk" | "bike"): number {
  const roadMeters = meters * 1.28;
  const speedMpm = mode === "walk" ? 80 : 420; // ~4.8 km/h đi bộ, ~25 km/h xe máy trong phố
  return Math.max(1, Math.round(roadMeters / speedMpm));
}

export function formatTravelBadge(meters: number): string {
  if (meters <= 750) return `${formatDistance(meters)} · đi bộ ~${estimateTravelMinutes(meters, "walk")} phút`;
  return `${formatDistance(meters)} · ~${estimateTravelMinutes(meters, "bike")} phút xe`;
}

/** Link chỉ đường Google Maps từ đúng tọa độ Lưu Xá Phanxicô */
export function buildDirectionsUrl(lat: number | null | undefined, lng: number | null | undefined, fallbackQuery?: string | null): string {
  const origin = `${DORM_COORDS.lat},${DORM_COORDS.lng}`;
  if (typeof lat === "number" && typeof lng === "number" && Number.isFinite(lat) && Number.isFinite(lng)) {
    return `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${lat},${lng}&travelmode=two-wheeler`;
  }
  const dest = encodeURIComponent(fallbackQuery || "Nha Trang");
  return `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${dest}`;
}

/** Bỏ dấu tiếng Việt để tìm kiếm không dấu */
export function stripDiacritics(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
}

/** Kiểm tra khoảng thời gian đã kiểm chứng còn mở cửa ("Hôm nay", "3 ngày trước", …) */
export function verifiedLabel(iso: string | null | undefined): { text: string; stale: boolean } | null {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return null;
  const days = Math.floor((Date.now() - t) / 86_400_000);
  if (days <= 0) return { text: "Đã kiểm chứng hôm nay", stale: false };
  if (days === 1) return { text: "Đã kiểm chứng hôm qua", stale: false };
  if (days < 30) return { text: `Đã kiểm chứng ${days} ngày trước`, stale: false };
  const months = Math.floor(days / 30);
  return { text: `Kiểm chứng ${months} tháng trước`, stale: months >= 6 };
}

/** Tách tọa độ nhanh từ chuỗi URL Google Maps phía client (link rút gọn cần gọi server /resolve-link) */
export function extractCoordsFromUrl(rawUrl: string): { lat: number; lng: number } | null {
  if (!rawUrl) return null;
  const patterns = [
    /@(-?\d{1,2}\.\d{3,}),(-?\d{1,3}\.\d{3,})/,
    /!3d(-?\d{1,2}\.\d{3,})!4d(-?\d{1,3}\.\d{3,})/,
    /[?&](?:q|query|ll|destination)=(-?\d{1,2}\.\d{3,})(?:%2C|,|\s+)(-?\d{1,3}\.\d{3,})/i,
  ];
  for (const re of patterns) {
    const m = re.exec(rawUrl);
    if (m) {
      const lat = Number(m[1]);
      const lng = Number(m[2]);
      if (Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
        return { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) };
      }
    }
  }
  return null;
}
