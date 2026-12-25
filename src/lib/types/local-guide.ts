export type WifiEncryption = "WPA" | "WEP" | "nopass";

export interface WifiNetworkDto {
  id: string;
  label: string;
  floorLabel: string | null;
  ssid: string;
  password: string | null;
  encryption: WifiEncryption;
  note: string | null;
  sortOrder: number;
  isActive: boolean;
}

export const PLACE_CATEGORIES = ["church", "food", "repair", "print", "medical", "market", "sport", "other"] as const;
export type PlaceCategory = (typeof PLACE_CATEGORIES)[number];

export const PLACE_CATEGORY_LABEL: Record<PlaceCategory, { label: string; emoji: string; color: string; bg: string }> = {
  church: { label: "Nhà thờ & Giờ lễ", emoji: "⛪", color: "#6d28d9", bg: "#f5f3ff" },
  food: { label: "Quán ăn sinh viên", emoji: "🍜", color: "#ea580c", bg: "#fff7ed" },
  repair: { label: "Sửa xe & Kỹ thuật", emoji: "🔧", color: "#475569", bg: "#f1f5f9" },
  print: { label: "Photo & In ấn", emoji: "🖨️", color: "#0284c7", bg: "#f0f9ff" },
  medical: { label: "Y tế & Nhà thuốc", emoji: "💊", color: "#dc2626", bg: "#fef2f2" },
  market: { label: "Chợ & Siêu thị", emoji: "🛒", color: "#059669", bg: "#ecfdf5" },
  sport: { label: "Thể thao & Giải trí", emoji: "⚽", color: "#0891b2", bg: "#ecfeff" },
  other: { label: "Tiện ích khác", emoji: "📍", color: "#7c3aed", bg: "#faf5ff" },
};

export interface MassSlot {
  /** Định dạng "HH:MM" (24h) */
  time: string;
  /** Ghi chú ngắn: "Thiếu nhi", "T3, T4, T6", "Tiếng Anh", "Lễ tối muộn"… */
  note?: string;
  /** Lễ chiều Thứ Bảy thay Chúa Nhật */
  vigil?: boolean;
  /** "vi" | "en" | "fr"… */
  lang?: string;
}

export interface SpecialMassItem {
  /** Tên dịp lễ: "Giáng Sinh", "Phục Sinh", "Tết Nguyên Đán"… */
  title: string;
  /** Tùy chọn dạng "MM-DD" để tự nổi bật khi gần tới dịp */
  dateFrom?: string;
  dateTo?: string;
  entries: string[];
}

export interface MassScheduleDto {
  weekday: MassSlot[];
  saturday: MassSlot[];
  sunday: MassSlot[];
  specials?: SpecialMassItem[];
  notes?: string;
}

export interface LocalGuidePlaceDto {
  id: string;
  category: PlaceCategory;
  name: string;
  address: string | null;
  distanceNote: string | null;
  hoursNote: string | null;
  priceNote: string | null;
  mapsUrl: string | null;
  tips: string | null;
  lat: number | null;
  lng: number | null;
  phone: string | null;
  massSchedule: MassScheduleDto | null;
  verifiedAt: string | null;
  verifiedByName: string | null;
  helpfulCount: number;
  votedByMe: boolean;
  createdByMemberId: string | null;
  createdByName: string | null;
  canEdit: boolean;
  canDelete: boolean;
  createdAt: string;
}

export interface LocalGuideDto {
  wifis: WifiNetworkDto[];
  places: LocalGuidePlaceDto[];
  canManageWifi: boolean;
  canModeratePlaces: boolean;
}

/** Điểm quét thêm từ OpenStreetMap Overpass API (chưa lưu vào Cẩm nang nội bộ) */
export interface DiscoverPlaceDto {
  osmId: string;
  category: PlaceCategory;
  name: string;
  address: string | null;
  hoursNote: string | null;
  phone: string | null;
  lat: number;
  lng: number;
  distanceM: number;
  subtitle: string;
}

/** Kết quả tìm kiếm địa điểm / đường phố toàn Nha Trang (Photon / Nominatim) */
export interface GeocodeResultDto {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  distanceM: number;
}

/** Tuyến đường xem trước từ Lưu Xá (OSRM hoặc đường thẳng dự phòng) */
export interface RoutePreviewDto {
  profile: "foot" | "driving";
  distanceM: number;
  durationMin: number;
  coords: [number, number][];
  fallback: boolean;
}

/** Danh mục giáo phận / tỉnh thành từ dữ liệu nhà thờ toàn quốc */
export interface VnChurchTermDto {
  id: number;
  name: string;
  count: number;
  parent?: number;
}

export interface VnChurchMetaDto {
  dioceses: VnChurchTermDto[];
  provinces: VnChurchTermDto[];
  totalChurches: number;
}

export interface VnChurchSummaryDto {
  id: number;
  name: string;
  url: string;
  image?: string | null;
  diocese?: string | null;
  deanery?: string | null;
  province?: string | null;
  address?: string | null;
  distanceKm?: number | null;
  lat?: number | null;
  lng?: number | null;
}

export interface VnChurchDetailDto {
  name: string;
  url: string;
  address: string | null;
  phone: string | null;
  lat: number | null;
  lng: number | null;
  massSchedule: MassScheduleDto | null;
  hoursNote: string | null;
  rawSections: { cls: string; text: string }[];
}
