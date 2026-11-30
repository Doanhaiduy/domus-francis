import "server-only";
import { z } from "zod";
import type { Tx } from "@/server/db";
import { ApiError, forbidden } from "@/server/errors";
import { seasonMusic } from "./season-music";
import { normalizeSeasonConfig, resolveSeason, seasonTimeline } from "@/lib/seasons/resolve";
import { INTENSITIES, SEASON_IDS, type SeasonAdminDto, type SeasonConfig, type SeasonState } from "@/lib/seasons/types";

export const SEASON_SETTING_KEY = "ui.season";
const jsonText = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);

/** Cấu hình + Bổn mạng (đọc được cả khi chưa đăng nhập — hàm SECURITY DEFINER chỉ trả 3 khóa). */
export async function loadSeasonInputs(tx: Tx) {
  const r = (await tx.query("SELECT app.fn_public_ui_season() AS s")).rows[0]?.s ?? {};
  return { config: r.config ?? null, patronFeast: jsonText(r.patronFeast), patronName: jsonText(r.patronName) };
}

/** `at` (ISO) để xem thử một thời điểm khác; sai định dạng ⇒ 400. Không có ⇒ bây giờ. */
export function parseAt(raw: string | null): Date {
  if (!raw) return new Date();
  const t = Date.parse(raw);
  if (Number.isNaN(t)) throw new ApiError(400, "BAD_AT", "Thời điểm xem thử không hợp lệ (cần ISO 8601, vd. 2026-12-24T19:00:00+07:00).");
  const d = new Date(t);
  const y = d.getUTCFullYear();
  if (y < 2000 || y > 2100) throw new ApiError(400, "BAD_AT", "Chỉ xem thử được trong khoảng năm 2000–2100.");
  return d;
}

export async function getSeasonState(tx: Tx, at: Date): Promise<SeasonState> {
  const inputs = await loadSeasonInputs(tx);
  const st = resolveSeason(at, inputs);
  const allowed = normalizeSeasonConfig(inputs.config).seasons[st.id]?.music !== false;
  return { ...st, music: seasonMusic(st.id, st.solemn, allowed) };
}

const Intensity = z.enum(INTENSITIES);
const SeasonId = z.enum(SEASON_IDS);
export const SeasonConfigBody = z.object({
  mode: z.enum(["auto", "manual", "off"]),
  manual: z
    .object({ season: SeasonId, until: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Ngày kết thúc phải có dạng YYYY-MM-DD.") })
    .nullable()
    .default(null),
  seasons: z
    .record(
      z.string().refine((k) => (SEASON_IDS as readonly string[]).includes(k), "Mùa không hợp lệ."),
      z.object({
        enabled: z.boolean().optional(),
        intensity: Intensity.optional(),
        greeting: z.string().trim().max(200, "Lời chúc tối đa 200 ký tự.").nullable().optional(),
        music: z.boolean().optional(),
      }),
    )
    .default({}),
  christmasFx: z.enum(["snow", "stars", "both"]).default("both"),
  bgLevel: z.enum(["off", "nhe", "dam"]).default("nhe"),
  fxScope: z.enum(["all", "emotional"]).default("all"),
  showOnPublic: z.boolean().default(true),
  showOnLogin: z.boolean().default(true),
});

export async function getSeasonAdmin(tx: Tx, now = new Date()): Promise<SeasonAdminDto> {
  const inputs = await loadSeasonInputs(tx);
  const ok = (await tx.query("SELECT app.has_permission('ui.season.manage') AS ok")).rows[0]?.ok === true;
  if (!ok) throw forbidden("Chỉ Admin mới cấu hình được giao diện theo mùa.");
  const st = resolveSeason(now, inputs);
  return { config: normalizeSeasonConfig(inputs.config), canManage: ok, now: st, timeline: seasonTimeline(st.today, 366, inputs.patronFeast) };
}

export async function saveSeasonConfig(tx: Tx, body: z.infer<typeof SeasonConfigBody>): Promise<SeasonConfig> {
  if (body.mode === "manual" && !body.manual) throw new ApiError(422, "MANUAL_REQUIRED", "Chế độ thủ công cần chọn mùa và ngày kết thúc.");
  const cfg = normalizeSeasonConfig(body);
  // Kiểm quyền TRƯỚC: người không có quyền không thấy dòng cấu hình (RLS) ⇒ nếu đọc trước sẽ tưởng nhầm là "chưa migrate"
  if ((await tx.query("SELECT app.has_permission('ui.season.manage') AS ok")).rows[0]?.ok !== true) throw forbidden("Chỉ Admin mới cấu hình được giao diện theo mùa.");
  const cur = (await tx.query("SELECT app.has_permission(write_permission) AS ok FROM settings WHERE key = $1", [SEASON_SETTING_KEY])).rows[0];
  if (!cur) throw new ApiError(409, "NOT_MIGRATED", "Thiếu cấu hình ui.season — hãy chạy pnpm db:migrate.");
  if (!cur.ok) throw forbidden("Chỉ Admin mới cấu hình được giao diện theo mùa.");
  await tx.query("UPDATE settings SET value = $2::jsonb, updated_by = app.current_user_id(), updated_at = now(), version = version + 1 WHERE key = $1", [SEASON_SETTING_KEY, JSON.stringify(cfg)]);
  return cfg;
}
