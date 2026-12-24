import { NextResponse } from "next/server";
import { api } from "@/server/http";
import { forbidden } from "@/server/errors";
import { DEFAULT_WRAPPED_MESSAGE, getWrappedConfig, WrappedConfigInputSchema } from "@/server/modules/wrapped";
import { postToZaloGroup, renderZaloEvent } from "@/server/integrations/zalo";
import { dispatchOutbox } from "@/server/outbox";
import { getOrLoad, invalidateCache } from "@/server/ttl-cache";
import type { WrappedConfigDto } from "@/lib/types/community-fun";

/** GET /api/v1/wrapped/config — trạng thái bật/tắt Lưu Xá Wrapped cuối năm (cache 60s). */
export const GET = api({}, async (ctx) => {
  const dto = await getOrLoad<WrappedConfigDto>("wrapped:config", 60_000, async () => {
    const base = await ctx.db((tx) => getWrappedConfig(tx));
    const notifiedThisYear = await ctx.dbAs("luuxa_worker", async (tx) => {
      const r = await tx.query("SELECT 1 FROM public.system_post_log WHERE key = $1", [`wrapped-open:${base.year}`]);
      return (r.rowCount ?? 0) > 0;
    });
    return { ...base, notifiedThisYear };
  });
  return NextResponse.json(dto, { headers: { "cache-control": "private, max-age=60" } });
});

/** PUT /api/v1/wrapped/config — Chỉ Admin bật/tắt Lưu Xá Wrapped và gửi thông báo mời cả nhà xem lại 1 năm qua. */
export const PUT = api({}, async (ctx) => {
  const b = await ctx.body(WrappedConfigInputSchema);
  const isAdmin = await ctx.db(async (tx) => {
    const r = await tx.query<{ is_admin: boolean }>("SELECT app.has_role('admin') AS is_admin");
    return !!r.rows[0]?.is_admin;
  });
  if (!isAdmin) throw forbidden("Chỉ Admin mới bật/tắt Lưu Xá Wrapped cuối năm.");

  const message = b.message?.trim() || DEFAULT_WRAPPED_MESSAGE;

  // Cập nhật 3 khóa cấu hình (qua luuxa_worker sau khi đã kiểm quyền Admin để luôn đồng bộ sạch)
  await ctx.dbAs("luuxa_worker", async (tx) => {
    await tx.query(
      `UPDATE public.settings
          SET value = CASE key
            WHEN 'community.wrapped.enabled' THEN to_jsonb($1::boolean)
            WHEN 'community.wrapped.year'    THEN to_jsonb($2::int)
            WHEN 'community.wrapped.message' THEN to_jsonb($3::text)
            ELSE value
          END,
          updated_at = now()
        WHERE key IN ('community.wrapped.enabled', 'community.wrapped.year', 'community.wrapped.message')`,
      [b.enabled, b.year, message]
    );
  });
  invalidateCache("wrapped:config");

  let notifiedCount = 0;
  let zaloSent = false;
  let zaloReason: string | null = null;
  const title = `✨ Lưu Xá Wrapped ${b.year} đã mở — Cùng nhìn lại 1 năm qua!`;

  if (b.enabled && b.sendNotification) {
    notifiedCount = await ctx.dbAs("luuxa_worker", async (tx) => {
      const r = await tx.query<{ n: number }>(
        "SELECT app.fn_system_notify_all('community.wrapped_opened', $1, $2, '/goc-vui?tab=wrapped') AS n",
        [title, message]
      );
      await tx.query(
        "INSERT INTO public.system_post_log (key, kind) VALUES ($1, 'manual') ON CONFLICT (key) DO NOTHING",
        [`wrapped-open:${b.year}`]
      );
      return Number(r.rows[0]?.n ?? 0);
    });
    if (notifiedCount > 0) {
      await dispatchOutbox(10_000).catch(() => {});
    }
  }

  if (b.enabled && b.sendZalo) {
    const text = await renderZaloEvent(ctx, "announcement", {
      title,
      content: `${message} Mở ngay Góc Sinh Hoạt → Lưu Xá Wrapped để xem hành trình cá nhân & tổng kết cả nhà năm ${b.year}!`,
      link: "/goc-vui?tab=wrapped",
    });
    const zr = await postToZaloGroup(ctx, "announcement", text);
    zaloSent = zr.sent;
    zaloReason = zr.reason ?? null;
  }

  const notifiedThisYear = await ctx.dbAs("luuxa_worker", async (tx) => {
    const r = await tx.query("SELECT 1 FROM public.system_post_log WHERE key = $1", [`wrapped-open:${b.year}`]);
    return (r.rowCount ?? 0) > 0;
  });

  const config: WrappedConfigDto = {
    enabled: b.enabled,
    year: b.year,
    message,
    notifiedThisYear,
    canManage: true,
  };

  return Response.json({ config, notifiedCount, zaloSent, zaloReason });
});
