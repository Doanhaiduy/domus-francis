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

export const PLACE_CATEGORY_LABEL: Record<PlaceCategory, { label: string; emoji: string }> = {
  church: { label: "Nhà thờ & Giờ lễ", emoji: "⛪" },
  food: { label: "Quán ăn sinh viên", emoji: "🍜" },
  repair: { label: "Sửa xe & Kỹ thuật", emoji: "🔧" },
  print: { label: "Photo & In ấn", emoji: "🖨️" },
  medical: { label: "Y tế & Nhà thuốc", emoji: "💊" },
  market: { label: "Chợ & Siêu thị", emoji: "🛒" },
  sport: { label: "Thể thao & Giải trí", emoji: "⚽" },
  other: { label: "Tiện ích khác", emoji: "📍" },
};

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
