import "server-only";
import { z } from "zod";
import { batch, type Tx } from "../db";
import { badRequest } from "../errors";
import { SCRIPTURE_LUCK_CARDS } from "@/lib/spiritual-content";
import type { SpiritualCommunityProgressDto, SpiritualLogDto, SpiritualLogKind, SpiritualToolsOverviewDto } from "@/lib/types/spiritual";

export const SpiritualLogInputSchema = z.object({
  kind: z.enum(["scripture_draw", "rosary", "examen"]),
  verseRef: z.string().trim().max(100).nullable().optional(),
  verseText: z.string().trim().max(800).nullable().optional(),
  reflectionNote: z.string().trim().max(1000).nullable().optional(),
  decadesCount: z.number().int().min(1).max(20).optional().default(5),
});

interface LogRow {
  id: string;
  log_date: Date | string;
  kind: string;
  verse_ref: string | null;
  verse_text: string | null;
  reflection_note: string | null;
  decades_count: number;
  created_at: Date;
}

const isoDate = (v: Date | string) => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v).slice(0, 10));

const toDto = (r: LogRow): SpiritualLogDto => ({
  id: r.id,
  logDate: isoDate(r.log_date),
  kind: r.kind as SpiritualLogKind,
  verseRef: r.verse_ref,
  verseText: r.verse_text,
  reflectionNote: r.reflection_note,
  decadesCount: Number(r.decades_count) || 5,
  createdAt: new Date(r.created_at).toISOString(),
});

export async function getSpiritualToolsOverview(tx: Tx): Promise<SpiritualToolsOverviewDto> {
  const todayIso = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Ho_Chi_Minh" });
  const [logsR, progR] = await batch(tx, [
    [
      `SELECT id, log_date, kind, verse_ref, verse_text, reflection_note, decades_count, created_at
         FROM spiritual_daily_logs
        WHERE member_id = app.current_member_id()
        ORDER BY log_date DESC, created_at DESC
        LIMIT 30`,
    ],
    [`SELECT app.fn_spiritual_community_progress(NULL) AS p`],
  ]);

  const recentLogs = (logsR.rows as LogRow[]).map(toDto);
  const todayLogs: Partial<Record<SpiritualLogKind, SpiritualLogDto>> = {};
  for (const l of recentLogs) {
    if (l.logDate === todayIso && !todayLogs[l.kind]) todayLogs[l.kind] = l;
  }

  const p = (progR.rows[0] as { p: SpiritualCommunityProgressDto | null } | undefined)?.p;
  const community: SpiritualCommunityProgressDto = p ?? {
    month: todayIso.slice(0, 7),
    scriptureCount: 0,
    rosaryDecades: 0,
    examenCount: 0,
    prayerIntentionsCount: 0,
    activeParticipants: 0,
    rosaryGoal: 150,
    scriptureGoal: 200,
  };

  return { todayIso, todayLogs, recentLogs, community };
}

export async function logSpiritualAction(tx: Tx, input: z.infer<typeof SpiritualLogInputSchema>): Promise<SpiritualLogDto> {
  const me = (await tx.query<{ id: string | null }>("SELECT app.current_member_id() AS id")).rows[0]?.id;
  if (!me) throw badRequest("Tài khoản chưa gắn hồ sơ thành viên.");

  const todayIso = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Ho_Chi_Minh" });

  // Nếu là Hái lộc và hôm nay đã rút rồi thì giữ nguyên câu đã rút (không đổi giữa ngày), trừ khi cập nhật ghi chú
  if (input.kind === "scripture_draw") {
    const existing = await tx.query<LogRow>(
      `SELECT id, log_date, kind, verse_ref, verse_text, reflection_note, decades_count, created_at
         FROM spiritual_daily_logs
        WHERE member_id = $1 AND log_date = $2::date AND kind = 'scripture_draw'`,
      [me, todayIso]
    );
    if (existing.rows[0]) {
      if (input.reflectionNote !== undefined) {
        const upd = await tx.query<LogRow>(
          `UPDATE spiritual_daily_logs SET reflection_note = $2 WHERE id = $1
           RETURNING id, log_date, kind, verse_ref, verse_text, reflection_note, decades_count, created_at`,
          [existing.rows[0].id, input.reflectionNote ?? null]
        );
        return toDto(upd.rows[0]);
      }
      return toDto(existing.rows[0]);
    }
  }

  let verseRef = input.verseRef ?? null;
  let verseText = input.verseText ?? null;
  let reflectionNote = input.reflectionNote ?? null;

  if (input.kind === "scripture_draw" && (!verseRef || !verseText)) {
    const picked = SCRIPTURE_LUCK_CARDS[Math.floor(Math.random() * SCRIPTURE_LUCK_CARDS.length)];
    verseRef = picked.ref;
    verseText = picked.text;
    reflectionNote = reflectionNote ?? picked.practice;
  }

  const r = await tx.query<LogRow>(
    `INSERT INTO spiritual_daily_logs (member_id, log_date, kind, verse_ref, verse_text, reflection_note, decades_count)
     VALUES ($1, $2::date, $3, $4, $5, $6, $7)
     ON CONFLICT (member_id, log_date, kind) DO UPDATE
       SET verse_ref = COALESCE(EXCLUDED.verse_ref, spiritual_daily_logs.verse_ref),
           verse_text = COALESCE(EXCLUDED.verse_text, spiritual_daily_logs.verse_text),
           reflection_note = COALESCE(EXCLUDED.reflection_note, spiritual_daily_logs.reflection_note),
           decades_count = EXCLUDED.decades_count
     RETURNING id, log_date, kind, verse_ref, verse_text, reflection_note, decades_count, created_at`,
    [me, todayIso, input.kind, verseRef, verseText, reflectionNote, input.decadesCount]
  );

  return toDto(r.rows[0]);
}
