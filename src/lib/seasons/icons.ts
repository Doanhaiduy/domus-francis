import type { SeasonId } from "./types";

export interface SeasonIconTheme {
  from: string;
  to: string;
  themeColor: string;
  accent: string;
  crossColor?: string;
}

/** Bảng màu biểu tượng ứng dụng & manifest đồng bộ theo từng mùa (khớp src/components/season/catalog.ts). */
export const SEASON_ICON_THEME: Record<SeasonId, SeasonIconTheme> = {
  ordinary: { from: "#5f3add", to: "#7857f8", themeColor: "#5f3add", accent: "#a5b4fc" },
  advent: { from: "#3b1c63", to: "#6b3fa0", themeColor: "#5b2a86", accent: "#e9d5ff" },
  christmas: { from: "#991b1b", to: "#14532d", themeColor: "#991b1b", accent: "#fef08a" },
  newyear: { from: "#1e1b4b", to: "#4338ca", themeColor: "#1e1b4b", accent: "#fde68a" },
  tet: { from: "#991b1b", to: "#dc2626", themeColor: "#b91c1c", accent: "#ffd23f", crossColor: "#fef08a" },
  lent: { from: "#3b3446", to: "#6b5b7b", themeColor: "#4a4058", accent: "#ddd6fe" },
  holyweek: { from: "#450a0a", to: "#7f1d1d", themeColor: "#5c1111", accent: "#fca5a5" },
  easter: { from: "#b45309", to: "#eab308", themeColor: "#b45309", accent: "#fef9c3" },
  pentecost: { from: "#991b1b", to: "#ea580c", themeColor: "#c2410c", accent: "#fed7aa" },
  mary: { from: "#1e3a8a", to: "#2563eb", themeColor: "#1d4ed8", accent: "#dbeafe" },
  patron: { from: "#5c3a1e", to: "#7a5230", themeColor: "#6b4423", accent: "#fde68a" },
};

export interface SeasonIconUrls {
  icon192: string;
  icon512: string;
  maskable512: string;
  apple180: string;
  favicon: string;
}

export function seasonIconUrls(id: SeasonId): SeasonIconUrls {
  if (id === "ordinary") {
    return {
      icon192: "/icons/icon-192.png",
      icon512: "/icons/icon-512.png",
      maskable512: "/icons/icon-maskable-512.png",
      apple180: "/apple-icon.png",
      favicon: "/icons/icon-192.png",
    };
  }
  return {
    icon192: `/icons/seasons/${id}-192.png`,
    icon512: `/icons/seasons/${id}-512.png`,
    maskable512: `/icons/seasons/${id}-maskable-512.png`,
    apple180: `/icons/seasons/${id}-apple-180.png`,
    favicon: `/icons/seasons/${id}-192.png`,
  };
}
