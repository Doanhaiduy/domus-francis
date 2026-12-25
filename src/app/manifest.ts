import type { MetadataRoute } from "next";
import { publicDb } from "@/server/public";
import { getSeasonState } from "@/server/modules/season";
import { resolveSeason } from "@/lib/seasons/resolve";
import { SEASON_ICON_THEME, seasonIconUrls } from "@/lib/seasons/icons";
import type { SeasonId } from "@/lib/seasons/types";

export const dynamic = "force-dynamic";

// Web App Manifest: cho phép "Cài đặt ứng dụng / Thêm vào màn hình chính" (Android, iOS 16.4+, máy tính) và nhận thông báo đẩy.
// Biểu tượng & theme_color tự động đổi theo mùa phụng vụ / lễ hội hiện hành (Android Chrome & máy tính cập nhật sau vài ngày; iOS ăn khi cài mới).
const shortcutIcons = (name: string) => [
  { src: `/icons/shortcut-${name}.png`, sizes: "96x96", type: "image/png" },
  { src: `/icons/shortcut-${name}-192.png`, sizes: "192x192", type: "image/png" },
];

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  let seasonId: SeasonId = "ordinary";
  try {
    const st = await publicDb((tx) => getSeasonState(tx, new Date()));
    seasonId = st.id;
  } catch {
    seasonId = resolveSeason(new Date(), { config: null, patronFeast: null, patronName: null }).id;
  }
  const icons = seasonIconUrls(seasonId);
  const theme = SEASON_ICON_THEME[seasonId];

  return {
    name: "Lưu Xá Phanxicô",
    short_name: "Lưu Xá",
    description: "Ứng dụng quản lý cộng đoàn sinh viên Công giáo Lưu Xá Phanxicô",
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    lang: "vi",
    dir: "ltr",
    categories: ["lifestyle", "productivity"],
    background_color: "#faf8ff",
    theme_color: theme.themeColor,
    icons: [
      { src: icons.icon192, sizes: "192x192", type: "image/png" },
      { src: icons.icon512, sizes: "512x512", type: "image/png" },
      { src: icons.maskable512, sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Đăng ký cơm hôm nay", short_name: "Đăng ký cơm", description: "Báo ăn / không ăn bữa trưa, bữa tối", url: "/bep-com", icons: shortcutIcons("meal") },
      { name: "Viết đơn xin phép", short_name: "Xin phép", description: "Xin vắng, về muộn, ngủ ngoài, về quê", url: "/xin-phep", icons: shortcutIcons("leave") },
      { name: "Check-in đi lễ", short_name: "Check-in lễ", description: "Xác nhận đã tham dự Thánh lễ hôm nay", url: "/?viec=check-in-le", icons: shortcutIcons("mass") },
      { name: "Thu chi & nộp quỹ", short_name: "Thu chi", description: "Khoản quỹ chưa đóng, mã QR nộp quỹ, sổ quỹ", url: "/thu-chi", icons: shortcutIcons("finance") },
    ],
  };
}
