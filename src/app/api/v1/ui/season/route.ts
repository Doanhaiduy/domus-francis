import { api } from "@/server/http";
import { getSeasonAdmin, saveSeasonConfig, SeasonConfigBody } from "@/server/modules/season";
import { invalidateCache } from "@/server/ttl-cache";

export const runtime = "nodejs";

/** Cấu hình giao diện theo mùa + mùa hiện tại + dải lịch 12 tháng (chỉ Admin — quyền ui.season.manage). */
export const GET = api({}, (ctx) => ctx.db((tx) => getSeasonAdmin(tx)));

/** Lưu cấu hình (chỉ Admin). Ghi qua RLS: settings.write_permission = ui.season.manage; thay đổi ghi nhật ký (audit). */
export const PUT = api({}, async (ctx) => {
  const b = await ctx.body(SeasonConfigBody);
  const config = await ctx.db((tx) => saveSeasonConfig(tx, b));
  invalidateCache("settings:public");
  return { config };
});
