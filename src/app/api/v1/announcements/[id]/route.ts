import { api, uuidParam } from "@/server/http";
import { deleteAnnouncement, getAnnouncement, updateAnnouncement } from "@/server/modules/announcements";
import { UpdateAnnouncementSchema } from "@/server/modules/community-schema";

export const GET = api({}, (ctx) => ctx.db((tx) => getAnnouncement(tx, uuidParam(ctx, "id"))));

/** Sửa tiêu đề, chuyên mục, nội dung — người đăng hoặc announcement.pin (RLS announcements__update). */
export const PATCH = api({}, async (ctx) => {
  const b = await ctx.body(UpdateAnnouncementSchema);
  return ctx.db((tx) => updateAnnouncement(tx, uuidParam(ctx, "id"), b));
});

/** Xóa (ẩn mềm) — người đăng hoặc announcement.pin (RLS announcements__update). */
export const DELETE = api({}, async (ctx) => {
  await ctx.db((tx) => deleteAnnouncement(tx, uuidParam(ctx, "id")));
  return { ok: true };
});
