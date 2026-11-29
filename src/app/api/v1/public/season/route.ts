import { NextResponse } from "next/server";
import { api } from "@/server/http";
import { getSeasonState, parseAt } from "@/server/modules/season";

export const runtime = "nodejs";

/**
 * Giao diện theo mùa đang áp dụng — mọi trang gọi (kể cả chưa đăng nhập: trang đăng nhập, trang công khai).
 *   GET /api/v1/public/season[?at=<ISO>]  →  SeasonState (src/lib/seasons/types.ts)
 * Ngày của từng mùa tự tính từ lịch phụng vụ + âm lịch (src/lib/seasons/resolve.ts); cấu hình Admin ở khóa settings ui.season.
 * Không có `at`: CDN nhớ 5 phút (Admin đổi cấu hình ⇒ mọi máy nhận trong ≤ 5 phút). Có `at` (Admin "xem thử", kiểm thử): không nhớ.
 */
export const GET = api({ auth: "public" }, async (ctx) => {
  const atRaw = ctx.query.get("at");
  const state = await ctx.db((tx) => getSeasonState(tx, parseAt(atRaw)));
  return NextResponse.json(state, {
    headers: { "cache-control": atRaw ? "no-store" : "public, max-age=60, s-maxage=300, stale-while-revalidate=60" },
  });
});
