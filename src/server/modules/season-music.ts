import "server-only";
import type { SeasonId, SeasonMusic } from "@/lib/seasons/types";

// Nhạc nền theo mùa — CHỈ Giáng Sinh (kèm Giao thừa Dương lịch, nằm trong mùa Giáng Sinh) và Tết. Tệp mp3 (96 kbps) nằm ở Cloudinary của
// từng môi trường, tải lên bằng scripts/ops/upload-season-music.mjs (KHÔNG đưa vào git: repo công khai, nhạc có bản quyền).
// Địa chỉ dựng từ CLOUDINARY_CLOUD_NAME; chưa cấu hình Cloudinary ⇒ không có nhạc (nút ♪ tự ẩn).
const TRACKS: Partial<Record<SeasonId, { key: string; title: string }>> = {
  christmas: { key: "giang-sinh", title: "Hang Bê-lem (Đêm Đông) — hợp xướng" },
  newyear: { key: "giang-sinh", title: "Hang Bê-lem (Đêm Đông) — hợp xướng" },
  tet: { key: "tet", title: "Tết Bình An (remix)" },
};

export const MUSIC_SEASONS: SeasonId[] = ["christmas", "tet"];

export function seasonMusic(id: SeasonId, solemn: boolean, allowed: boolean): SeasonMusic | null {
  const t = TRACKS[id];
  const cloud = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  if (!t || !cloud || solemn || !allowed) return null;
  return { key: t.key, title: t.title, src: `https://res.cloudinary.com/${encodeURIComponent(cloud)}/video/upload/luuxa/seasons/${t.key}.mp3` };
}
