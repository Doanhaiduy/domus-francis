import "server-only";
import { z } from "zod";
import type { Tx } from "../db";
import { badRequest } from "../errors";
import type { DailyStatusDto } from "@/lib/types/daily-status";

export const DailyStatusInputSchema = z.object({
  preset: z.string().trim().min(1).max(32).default("custom"),
  emoji: z.string().trim().min(1).max(16).default("✨"),
  message: z.string().trim().min(1, "Vui lòng nhập trạng thái.").max(80, "Trạng thái tối đa 80 ký tự."),
  hours: z.number().min(0.5).max(24).default(4),
});

interface Row {
  member_id: string;
  preset: string;
  emoji: string;
  message: string;
  expires_at: Date;
  updated_at: Date;
}

const toDto = (r: Row): DailyStatusDto => ({
  memberId: r.member_id,
  preset: r.preset,
  emoji: r.emoji,
  message: r.message,
  expiresAt: new Date(r.expires_at).toISOString(),
  updatedAt: new Date(r.updated_at).toISOString(),
});

export async function getMyDailyStatus(tx: Tx): Promise<DailyStatusDto | null> {
  const r = await tx.query<Row>(
    `SELECT member_id, preset, emoji, message, expires_at, updated_at
       FROM member_daily_statuses
      WHERE member_id = app.current_member_id()
        AND expires_at > now()`
  );
  return r.rows[0] ? toDto(r.rows[0]) : null;
}

export async function setMyDailyStatus(tx: Tx, input: z.infer<typeof DailyStatusInputSchema>): Promise<DailyStatusDto> {
  const me = (await tx.query<{ id: string | null }>("SELECT app.current_member_id() AS id")).rows[0]?.id;
  if (!me) throw badRequest("Tài khoản chưa gắn hồ sơ thành viên.");
  const r = await tx.query<Row>(
    `INSERT INTO member_daily_statuses (member_id, preset, emoji, message, expires_at, updated_at)
     VALUES ($1, $2, $3, $4, now() + ($5 || ' hours')::interval, now())
     ON CONFLICT (member_id) DO UPDATE
       SET preset = EXCLUDED.preset,
           emoji = EXCLUDED.emoji,
           message = EXCLUDED.message,
           expires_at = EXCLUDED.expires_at,
           updated_at = now()
     RETURNING member_id, preset, emoji, message, expires_at, updated_at`,
    [me, input.preset, input.emoji, input.message, String(input.hours)]
  );
  return toDto(r.rows[0]);
}

export async function clearMyDailyStatus(tx: Tx): Promise<void> {
  await tx.query(`DELETE FROM member_daily_statuses WHERE member_id = app.current_member_id()`);
}

export async function listMemberDailyStatuses(tx: Tx): Promise<{ items: DailyStatusDto[] }> {
  const r = await tx.query<Row>(
    `SELECT member_id, preset, emoji, message, expires_at, updated_at
       FROM member_daily_statuses
      WHERE expires_at > now()
      ORDER BY updated_at DESC`
  );
  return { items: r.rows.map(toDto) };
}
