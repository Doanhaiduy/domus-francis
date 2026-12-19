import { api } from "@/server/http";
import { forbidden } from "@/server/errors";
import { runMassMorningReminder } from "@/server/liturgy/notices";
import { postToZaloGroup, renderZaloEvent } from "@/server/integrations/zalo";
import { dispatchOutbox } from "@/server/outbox";

/** POST /api/v1/liturgy/checkins/remind — người quản lý gửi nhắc check-in đi lễ hôm nay (in-app + Web Push + Zalo). */
export const POST = api({}, async (ctx) => {
  const ok = await ctx.db(async (tx) => {
    const r = await tx.query<{ ok: boolean }>("SELECT app.has_permission('liturgy.calendar.manage') AS ok");
    return !!r.rows[0]?.ok;
  });
  if (!ok) throw forbidden("Chỉ Trưởng nhà, Ban Phụng vụ hoặc Admin mới gửi được lời nhắc check-in đi lễ.");
  const r = await runMassMorningReminder({ force: true });
  let zaloSent = false;
  let zaloReason: string | null = null;
  for (const p of r.posts) {
    const text = await renderZaloEvent(ctx, p.event, p.vars);
    const zr = await postToZaloGroup(ctx, p.event, text);
    zaloSent = zaloSent || zr.sent;
    if (!zr.sent && zr.reason) zaloReason = zr.reason;
  }
  if (r.sent > 0) {
    await dispatchOutbox(10_000).catch(() => {});
  }
  return Response.json({ sent: r.sent, isMassDay: r.isMassDay, zaloSent, zaloReason });
});
