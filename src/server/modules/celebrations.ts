import "server-only";
import { z } from "zod";
import { batch, type Tx } from "../db";
import { badRequest, notFound } from "../errors";
import { feastMmddForHolyName } from "@/lib/saint-feast-days";
import type { CelebrationItemDto, CelebrationOccasion, CelebrationsOverviewDto, CelebrationWishDto } from "@/lib/types/celebrations";

const thumbUrl = (id: string | null | undefined) => (id ? `/api/v1/files/${id}?variant=thumb` : undefined);

export const WishInputSchema = z.object({
  targetMemberId: z.string().uuid(),
  occasion: z.enum(["birthday", "patron_feast"]),
  occasionYear: z.number().int().min(2020).max(2100),
  message: z.string().trim().min(2, "Lời chúc tối thiểu 2 ký tự.").max(400, "Lời chúc tối đa 400 ký tự."),
  sticker: z.string().trim().min(1).max(16).default("🎉"),
});

interface CandidateRow {
  memberId: string;
  displayName: string;
  fullName: string;
  avatarFileId: string | null;
  birthMmdd: string | null;
  holyName: string | null;
}

function vnTodayIso(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Ho_Chi_Minh" });
}

function daysBetweenIso(fromIso: string, toIso: string): number {
  const a = Date.parse(`${fromIso}T00:00:00Z`);
  const b = Date.parse(`${toIso}T00:00:00Z`);
  return Math.round((b - a) / 86_400_000);
}

/** Tìm lần xuất hiện gần nhất của ngày MM-DD quanh todayIso (từ -2 ngày đến +21 ngày). */
function resolveNearestDate(todayIso: string, mmdd: string): { dateIso: string; year: number; daysUntil: number } | null {
  const y = Number(todayIso.slice(0, 4));
  for (const yr of [y - 1, y, y + 1]) {
    // 29/02 ở năm không nhuận → tính vào 28/02
    const safeMmdd = mmdd === "02-29" && !((yr % 4 === 0 && yr % 100 !== 0) || yr % 400 === 0) ? "02-28" : mmdd;
    const candidate = `${yr}-${safeMmdd}`;
    const diff = daysBetweenIso(todayIso, candidate);
    if (diff >= -2 && diff <= 21) return { dateIso: candidate, year: yr, daysUntil: diff };
  }
  return null;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export async function getCelebrations(tx: Tx): Promise<CelebrationsOverviewDto> {
  const todayIso = vnTodayIso();
  const y = Number(todayIso.slice(0, 4));
  const [candR, wishesR, meR] = await batch(tx, [
    [`SELECT app.fn_celebration_candidates() AS list`],
    [
      `SELECT w.id, w.target_member_id, w.author_member_id, w.occasion, w.occasion_year, w.message, w.sticker, w.created_at,
              COALESCE(m.display_name, m.full_name) AS author_name, m.avatar_file_id AS author_avatar_file_id
         FROM celebration_wishes w
         JOIN members m ON m.id = w.author_member_id
        WHERE w.occasion_year BETWEEN $1 AND $2
        ORDER BY w.created_at ASC`,
      [y - 1, y + 1],
    ],
    [`SELECT app.current_member_id() AS id`],
  ]);

  const meId = (meR.rows[0] as { id: string | null } | undefined)?.id ?? null;
  const candidates = (candR.rows[0]?.list ?? []) as CandidateRow[];

  const wishesByKey = new Map<string, CelebrationWishDto[]>();
  for (const r of wishesR.rows as any[]) {
    const key = `${r.target_member_id}|${r.occasion}|${r.occasion_year}`;
    const list = wishesByKey.get(key) ?? [];
    list.push({
      id: r.id,
      targetMemberId: r.target_member_id,
      authorMemberId: r.author_member_id,
      authorName: r.author_name,
      authorAvatarUrl: thumbUrl(r.author_avatar_file_id),
      occasion: r.occasion as CelebrationOccasion,
      occasionYear: Number(r.occasion_year),
      message: r.message,
      sticker: r.sticker,
      createdAt: new Date(r.created_at).toISOString(),
      isMine: !!meId && r.author_member_id === meId,
    });
    wishesByKey.set(key, list);
  }

  const items: CelebrationItemDto[] = [];
  for (const c of candidates) {
    if (c.birthMmdd) {
      const hit = resolveNearestDate(todayIso, c.birthMmdd);
      if (hit) {
        const wKey = `${c.memberId}|birthday|${hit.year}`;
        const wishes = wishesByKey.get(wKey) ?? [];
        items.push({
          key: wKey,
          memberId: c.memberId,
          displayName: c.displayName,
          fullName: c.fullName,
          avatarUrl: thumbUrl(c.avatarFileId),
          occasion: "birthday",
          occasionYear: hit.year,
          mmdd: c.birthMmdd,
          dateIso: hit.dateIso,
          daysUntil: hit.daysUntil,
          holyName: c.holyName,
          feastTitle: null,
          wishes,
          myWishId: wishes.find((w) => w.isMine)?.id ?? null,
        });
      }
    }
    if (c.holyName) {
      const feast = feastMmddForHolyName(c.holyName);
      if (feast) {
        const hit = resolveNearestDate(todayIso, feast.mmdd);
        if (hit) {
          const wKey = `${c.memberId}|patron_feast|${hit.year}`;
          const wishes = wishesByKey.get(wKey) ?? [];
          items.push({
            key: wKey,
            memberId: c.memberId,
            displayName: c.displayName,
            fullName: c.fullName,
            avatarUrl: thumbUrl(c.avatarFileId),
            occasion: "patron_feast",
            occasionYear: hit.year,
            mmdd: feast.mmdd,
            dateIso: hit.dateIso,
            daysUntil: hit.daysUntil,
            holyName: c.holyName,
            feastTitle: feast.label,
            wishes,
            myWishId: wishes.find((w) => w.isMine)?.id ?? null,
          });
        }
      }
    }
  }

  // Hôm nay trước, rồi sắp tới gần nhất, rồi mới qua
  items.sort((a, b) => {
    const rank = (d: number) => (d === 0 ? 0 : d > 0 ? 1 : 2);
    const ra = rank(a.daysUntil);
    const rb = rank(b.daysUntil);
    if (ra !== rb) return ra - rb;
    if (ra === 1) return a.daysUntil - b.daysUntil || a.fullName.localeCompare(b.fullName, "vi");
    return b.daysUntil - a.daysUntil || a.fullName.localeCompare(b.fullName, "vi");
  });

  return { todayIso, meId, items };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export async function upsertCelebrationWish(tx: Tx, input: z.infer<typeof WishInputSchema>): Promise<{ id: string }> {
  const me = (await tx.query<{ id: string | null }>("SELECT app.current_member_id() AS id")).rows[0]?.id;
  if (!me) throw badRequest("Tài khoản chưa gắn hồ sơ thành viên.");
  if (me === input.targetMemberId) throw badRequest("Bạn không thể tự gửi lời chúc cho chính mình.");
  const r = await tx.query<{ id: string }>(
    `INSERT INTO celebration_wishes (target_member_id, author_member_id, occasion, occasion_year, message, sticker)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (target_member_id, author_member_id, occasion, occasion_year) DO UPDATE
       SET message = EXCLUDED.message,
           sticker = EXCLUDED.sticker,
           updated_at = now()
     RETURNING id`,
    [input.targetMemberId, me, input.occasion, input.occasionYear, input.message, input.sticker]
  );
  return { id: r.rows[0].id };
}

export async function deleteCelebrationWish(tx: Tx, id: string): Promise<void> {
  const r = await tx.query(`DELETE FROM celebration_wishes WHERE id = $1`, [id]);
  if (!r.rowCount) throw notFound("Không tìm thấy lời chúc.");
}
