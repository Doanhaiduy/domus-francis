import "server-only";
import { z } from "zod";
import type { Tx } from "../db";
import { forbidden } from "../errors";
import type { WrappedConfigDto, WrappedDto } from "@/lib/types/community-fun";

export const DEFAULT_WRAPPED_MESSAGE = "Cùng nhìn lại hành trình một năm đáng nhớ dưới mái nhà Lưu Xá Phanxicô!";

export const WrappedConfigInputSchema = z.object({
  enabled: z.boolean(),
  year: z.number().int().min(2020).max(2100),
  message: z.string().trim().max(240, "Lời nhắn tối đa 240 ký tự.").optional(),
  sendNotification: z.boolean().optional().default(false),
  sendZalo: z.boolean().optional().default(false),
});

export type WrappedConfigInput = z.infer<typeof WrappedConfigInputSchema>;

function currentVnYear(): number {
  return Number(new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).slice(0, 4));
}

export async function getWrappedConfig(tx: Tx): Promise<Omit<WrappedConfigDto, "notifiedThisYear">> {
  const [sR, roleR] = await Promise.all([
    tx.query<{ key: string; value: unknown }>(
      `SELECT key, value FROM public.settings WHERE key IN ('community.wrapped.enabled', 'community.wrapped.year', 'community.wrapped.message')`
    ),
    tx.query<{ is_admin: boolean }>("SELECT app.has_role('admin') AS is_admin"),
  ]);
  const map = new Map(sR.rows.map((r) => [r.key, r.value]));
  const rawYear = Number(map.get("community.wrapped.year"));
  const rawMsg = map.get("community.wrapped.message");
  return {
    enabled: map.get("community.wrapped.enabled") === true,
    year: Number.isInteger(rawYear) && rawYear >= 2020 && rawYear <= 2100 ? rawYear : currentVnYear(),
    message: typeof rawMsg === "string" && rawMsg.trim() ? rawMsg.trim() : DEFAULT_WRAPPED_MESSAGE,
    canManage: !!roleR.rows[0]?.is_admin,
  };
}

export async function getLuuxaWrapped(tx: Tx, year?: number | null): Promise<WrappedDto> {
  const cfg = await getWrappedConfig(tx);
  if (!cfg.enabled && !cfg.canManage) {
    throw forbidden("Lưu Xá Wrapped cuối năm chưa mở — hẹn bạn vào dịp tổng kết cuối năm nhé!");
  }
  const y = year && Number.isInteger(year) && year >= 2020 && year <= 2100 ? year : cfg.year;
  const r = await tx.query<{ data: WrappedDto | null }>(`SELECT app.fn_luuxa_wrapped($1) AS data`, [y]);
  const d = r.rows[0]?.data;
  if (!d) throw forbidden("Bạn cần đăng nhập để xem Lưu Xá Wrapped.");
  return d;
}
