import "server-only";
import { z } from "zod";
import { batch, type Tx } from "../db";
import { ApiError, badRequest, conflict, forbidden, notFound } from "../errors";
import { addDaysIso, liturgicalDay, liturgicalRange, monthDevotion, type LitDay } from "@/lib/liturgy/engine";
import { feastToLabel } from "@/lib/types/settings";
import {
  SPECIAL_DAY_COLORS,
  type CalendarDayDetailDto,
  type CalendarDayDto,
  type CalendarMonthDto,
  type MassBulkReviewResultDto,
  type MassCheckinDto,
  type MassCheckinRowDto,
  type MassOccasion,
  type MassPendingDto,
  type MassPendingItemDto,
  type MassReportCell,
  type MassReportDto,
  type MassRequirementDto,
  type SpecialDayColor,
  type SpecialDayDto,
  type UpcomingFeastDto,
} from "@/lib/types/liturgy";
import { pickSets } from "./liturgy-lectionary";
import { iso } from "./community-shared";

// ---------------------------------------------------------------------
// Lịch phụng vụ trên trang Lịch sự kiện: lịch do src/lib/liturgy/engine.ts tính; phần này ghép thêm dữ liệu của nhà
// (ngày Bổn mạng, ngày đặc biệt, ý lễ, Lời Chúa đã nạp) và check-in đi lễ của anh em.
// ---------------------------------------------------------------------

type Row = Record<string, any>;

// (không import từ ../http: module này còn được job nền dùng, ngoài vòng đời request)
const zDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Ngày phải có dạng YYYY-MM-DD.");

interface Conf {
  today: string;
  patron: string | null;
  patronName: string | null;
  checkinSunday: boolean;
  checkinSolemnity: boolean;
  graceDays: number;
  /** liturgy.auto_approve_no_photo — check-in ngày không cần ảnh được tự xác nhận (trigger app.tg_mass_checkins_rules) */
  autoApproveNoPhoto: boolean;
  canManage: boolean;
  canMakeup: boolean;
  me: string | null;
  specials: SpecialDayDto[];
}

const toSpecial = (r: Row): SpecialDayDto => ({
  id: r.id,
  title: r.title,
  description: r.description ?? null,
  month: r.month,
  day: r.day,
  year: r.year ?? null,
  color: r.color as SpecialDayColor,
  requiresCheckin: r.requires_checkin,
  evidenceRequired: r.evidence_required,
  notify: r.notify,
  isActive: r.is_active,
  version: r.version,
});

const jsonText = (v: unknown) => (typeof v === "string" ? v : v == null ? null : String(v));

async function loadConf(tx: Tx): Promise<Conf> {
  const [base, specials] = await batch(tx, [
    [
      `SELECT app.local_today()::text AS today,
              app.setting_json('org.patron_feast') AS patron,
              app.setting_json('org.patron_name') AS patron_name,
              app.setting_json('liturgy.checkin_sunday') AS c_sun,
              app.setting_json('liturgy.checkin_solemnity') AS c_sol,
              app.setting_json('liturgy.checkin_grace_days') AS grace,
              (SELECT s.value FROM settings s WHERE s.key = 'liturgy.auto_approve_no_photo') AS auto_ok,
              app.has_permission('liturgy.calendar.manage') AS manage,
              (app.has_role('admin') OR app.has_role('house_head')) AS can_makeup,
              app.current_member_id() AS me`,
    ],
    [
      `SELECT id, title, description, month, day, year, color, requires_checkin, evidence_required, notify, is_active, version
         FROM liturgy_special_days WHERE deleted_at IS NULL ORDER BY month, day, title`,
    ],
  ]);
  const b = base.rows[0];
  const patron = jsonText(b.patron);
  return {
    today: b.today,
    patron: patron && /^\d{2}-\d{2}$/.test(patron) ? patron : null,
    patronName: jsonText(b.patron_name)?.trim() || null,
    checkinSunday: b.c_sun !== false,
    checkinSolemnity: b.c_sol !== false,
    graceDays: typeof b.grace === "number" ? b.grace : 2,
    // Khóa chưa có (CSDL chưa áp 1048) ⇒ coi như tắt, giống trigger
    autoApproveNoPhoto: b.auto_ok === true,
    canManage: !!b.manage,
    canMakeup: !!b.can_makeup,
    me: b.me ?? null,
    specials: specials.rows.map(toSpecial),
  };
}

const specialsOn = (c: Conf, date: string) =>
  c.specials.filter((s) => s.isActive && s.month === +date.slice(5, 7) && s.day === +date.slice(8, 10) && (s.year == null || s.year === +date.slice(0, 4)));

const isPatron = (c: Conf, date: string) => !!c.patron && date.slice(5) === c.patron;

/** Ngày này anh em có phải check-in đi lễ không, loại gì (từ v1.14.0 không bắt buộc ảnh minh chứng). */
export function requirementFor(c: Conf, d: LitDay): MassRequirementDto | null {
  const deadline = addDaysIso(d.date, c.graceDays);
  const special = specialsOn(c, d.date).find((s) => s.requiresCheckin);
  if (special) return { occasion: `special:${special.id}`, label: special.title, evidenceRequired: false, deadline };
  if (isPatron(c, d.date) && c.checkinSolemnity) return { occasion: "patron", label: "Lễ Bổn mạng của nhà", evidenceRequired: false, deadline };
  // Thứ Bảy Tuần Thánh không có Thánh lễ ban ngày (Đêm Canh Thức tính cho Chúa Nhật Phục Sinh)
  if (d.isSolemnity && c.checkinSolemnity && !d.title.startsWith("Thứ Bảy Tuần Thánh"))
    return { occasion: "solemnity", label: d.rank === "triduum" ? "Tam Nhật Vượt Qua" : "Lễ trọng", evidenceRequired: false, deadline };
  if (d.isSunday && c.checkinSunday) return { occasion: "sunday", label: "Chúa Nhật", evidenceRequired: false, deadline };
  return null;
}

/** Được check-in từ chiều hôm trước (lễ vọng) đến hết hạn; trả lý do nếu chưa/không được. */
function checkinWindow(c: Conf, req: MassRequirementDto | null, date: string): string | null {
  if (!req) return "Ngày này không bắt buộc check-in đi lễ.";
  if (!c.me) return "Tài khoản chưa gắn với hồ sơ thành viên.";
  if (c.today < addDaysIso(date, -1)) return "Chưa đến ngày lễ — mở check-in từ hôm trước (lễ vọng).";
  if (c.today > req.deadline) return `Đã quá hạn check-in (hạn ${+req.deadline.slice(8)}/${+req.deadline.slice(5, 7)}).`;
  return null;
}

function compactDay(c: Conf, d: LitDay, extra: { gospelRef: string | null; hasIntention: boolean; mine: Row | undefined }): CalendarDayDto {
  return {
    date: d.date,
    weekday: d.weekday,
    title: d.title,
    rank: d.rank,
    rankLabel: d.rankLabel,
    color: d.color,
    season: d.season,
    seasonLabel: d.seasonLabel,
    weekLabel: d.weekLabel,
    isSunday: d.isSunday,
    isSolemnity: d.isSolemnity,
    isObligation: d.isObligation,
    isHighlight: d.isHighlight || isPatron(c, d.date) || specialsOn(c, d.date).length > 0,
    tet: d.tet,
    lunarLabel: d.lunar.label,
    lunarDay: d.lunar.day,
    lunarMonth: d.lunar.month,
    fasting: d.fasting,
    isPatron: isPatron(c, d.date),
    special: specialsOn(c, d.date).map((s) => ({ id: s.id, title: s.title, color: s.color })),
    gospelRef: extra.gospelRef,
    hasIntention: extra.hasIntention,
    requirement: requirementFor(c, d),
    myCheckin: extra.mine ? { status: extra.mine.status, hasEvidence: !!extra.mine.evidence_file_id, autoApproved: !!extra.mine.auto_approved } : null,
  };
}

const RangeQuery = z.object({ from: zDate, to: zDate });

/** Lịch tháng (hoặc khoảng ≤ 62 ngày): tên lễ, màu, âm lịch, Bổn mạng, ngày đặc biệt, yêu cầu + trạng thái check-in của tôi. */
export async function getCalendar(tx: Tx, q: { from: string | null; to: string | null }): Promise<CalendarMonthDto> {
  const p = RangeQuery.safeParse(q);
  if (!p.success) throw badRequest("Cần from và to dạng YYYY-MM-DD.");
  const { from, to } = p.data;
  if (to < from || liturgicalRange(from, to).length > 62) throw badRequest("Khoảng ngày tối đa 62 ngày.");
  const c = await loadConf(tx);
  const days = liturgicalRange(from, to);
  const gospelRefList = days.map((d) => d.lectionary[0]).filter(Boolean);
  const gospelKeys = [...new Set(gospelRefList.map((r) => r.key))];
  const calItems: (readonly [string, readonly unknown[]])[] = [
    ["SELECT day_date::text AS d FROM liturgy_day_notes WHERE day_date BETWEEN $1::date AND $2::date AND intention IS NOT NULL", [from, to]],
    ["SELECT EXISTS (SELECT 1 FROM liturgy_lectionary) AS has_lect", []],
  ];
  const gIdx = gospelKeys.length ? calItems.length : -1;
  if (gospelKeys.length) {
    calItems.push([
      `SELECT l.key, l.cycle, (SELECT s->>'ref' FROM jsonb_array_elements(l.slots) s WHERE s->>'kind' = 'gospel' LIMIT 1) AS ref
         FROM liturgy_lectionary l WHERE l.key = ANY($1::text[])`,
      [gospelKeys],
    ]);
  }
  const mIdx = c.me ? calItems.length : -1;
  if (c.me) {
    calItems.push([
      "SELECT day_date::text AS d, status, evidence_file_id, auto_approved FROM mass_checkins WHERE member_id = $1::uuid AND day_date BETWEEN $2::date AND $3::date",
      [c.me, from, to],
    ]);
  }
  const calRes = await batch(tx, calItems);
  const notes = calRes[0];
  const hasLect = !!calRes[1].rows[0]?.has_lect;
  const refs = new Map<string, string>();
  if (gIdx >= 0) {
    const gRows = calRes[gIdx].rows as { key: string; cycle: string; ref: string | null }[];
    for (const ref of gospelRefList) {
      const same = gRows.filter((r) => r.key === ref.key);
      const hit = same.find((r) => r.cycle === ref.cycle) ?? same.find((r) => r.cycle === "") ?? same[0];
      if (hit?.ref) refs.set(`${ref.key}|${ref.cycle}`, hit.ref);
    }
  }
  const mineRows = mIdx >= 0 ? (calRes[mIdx].rows as Row[]) : [];
  const withIntention = new Set(notes.rows.map((r) => r.d));
  const mineBy = new Map(mineRows.map((r) => [r.d, r]));
  return {
    from,
    to,
    today: c.today,
    patron: c.patron ? { mmdd: c.patron, label: feastToLabel(c.patron), name: c.patronName } : null,
    lectionaryReady: hasLect,
    days: days.map((d) => {
      const l = d.lectionary[0];
      return compactDay(c, d, {
        gospelRef: l ? refs.get(`${l.key}|${l.cycle}`) ?? null : null,
        hasIntention: withIntention.has(d.date),
        mine: mineBy.get(d.date),
      });
    }),
  };
}

const toCheckin = (r: Row): MassCheckinDto => ({
  id: r.id,
  date: r.d ?? r.day_date,
  occasion: r.occasion as MassOccasion,
  church: r.church ?? null,
  note: r.note ?? null,
  evidenceFileId: r.evidence_file_id ?? null,
  checkedInAt: iso(r.checked_in_at),
  status: r.status,
  reviewNote: r.review_note ?? null,
  reviewedByName: r.reviewer_name ?? null,
  reviewedAt: r.reviewed_at ? iso(r.reviewed_at) : null,
  autoApproved: !!r.auto_approved,
  version: r.version,
});

/** pHash 64 bit: khoảng cách Hamming. */
function hamming(a: string, b: string): number {
  let x = BigInt.asUintN(64, BigInt(a) ^ BigInt(b));
  let n = 0;
  while (x) {
    x &= x - 1n;
    n++;
  }
  return n;
}

/** Ngưỡng pHash coi hai ảnh là "gần giống" — cùng ngưỡng với app.fn_mass_checkin_photo_flag (db/app/1048). */
const PHASH_MAX_DISTANCE = 6;

/**
 * Cảnh báo cho người duyệt trên các check-in CỦA CÙNG MỘT NGÀY lễ: ảnh gần giống ảnh của người khác (pHash), ảnh chụp không đúng dịp
 * (EXIF ngoài [hôm trước … hạn check-in]), thiếu ảnh khi ngày đó bắt buộc ảnh. `flagged` ⇒ "Duyệt tất cả" bỏ qua.
 * Luật trùng/sai ngày GIỮ ĐỒNG BỘ với app.fn_mass_checkin_photo_flag (tự xác nhận ở trigger).
 */
function photoFlags(
  rows: { member_id: string; name: string; phash: string | null; taken_at: Date | string | null; evidence_file_id: string | null }[],
  date: string,
  req: MassRequirementDto | null
): { duplicateOf: string | null; warning: string | null; flagged: boolean }[] {
  const out = rows.map(() => ({ duplicateOf: null as string | null, warning: null as string | null, flagged: false }));
  const withHash = rows.map((r, i) => ({ i, h: r.phash, name: r.name, m: r.member_id })).filter((x) => x.h);
  for (const a of withHash)
    for (const b of withHash)
      if (a.i !== b.i && a.m !== b.m && hamming(a.h!, b.h!) <= PHASH_MAX_DISTANCE) {
        out[a.i].duplicateOf = b.name;
        break;
      }
  const deadline = req?.deadline ?? date;
  rows.forEach((r, i) => {
    if (r.taken_at && r.evidence_file_id) {
      const taken = new Date(new Date(r.taken_at).getTime() + 7 * 3600e3).toISOString().slice(0, 10);
      if (taken < addDaysIso(date, -1) || taken > deadline) out[i].warning = `Ảnh chụp ngày ${+taken.slice(8)}/${+taken.slice(5, 7)}/${taken.slice(0, 4)}, không trùng dịp lễ.`;
    }
    if (req?.evidenceRequired && !r.evidence_file_id) out[i].warning = "Thiếu ảnh minh chứng (ngày này bắt buộc ảnh).";
    out[i].flagged = !!(out[i].duplicateOf || out[i].warning);
  });
  return out;
}

const ROOM_ON = (dateParam: string) => `(SELECT r.code FROM room_assignments ra JOIN rooms r ON r.id = ra.room_id
                WHERE ra.member_id = m.id AND ra.starts_on <= ${dateParam} AND (ra.ends_on IS NULL OR ra.ends_on > ${dateParam})
                ORDER BY ra.starts_on DESC LIMIT 1)`;

async function attendanceFor(tx: Tx, c: Conf, date: string, req: MassRequirementDto): Promise<CalendarDayDetailDto["attendance"]> {
  const rows = (
    await tx.query(
      `SELECT m.id AS member_id, m.status AS mstatus, COALESCE(m.display_name, m.full_name) AS name, m.avatar_file_id,
              ${ROOM_ON("$1::date")} AS room,
              c.id, c.day_date::text AS d, c.occasion, c.church, c.note, c.evidence_file_id, c.checked_in_at, c.status, c.review_note,
              c.reviewed_at, c.auto_approved, c.version, rv.display_name AS reviewer_name, f.phash::text AS phash, f.taken_at
         FROM members m
         LEFT JOIN mass_checkins c ON c.member_id = m.id AND c.day_date = $1::date
         LEFT JOIN members rv ON rv.user_id = c.reviewed_by AND rv.deleted_at IS NULL
         LEFT JOIN storage_files f ON f.id = c.evidence_file_id
        WHERE m.deleted_at IS NULL AND (m.status = 'active' OR c.id IS NOT NULL)
        ORDER BY (c.id IS NULL) DESC, COALESCE(m.display_name, m.full_name)`,
      [date]
    )
  ).rows;
  // Cờ chỉ có nghĩa với dòng đã check-in (người chưa check-in không có ảnh để so)
  const flags = photoFlags(rows as Parameters<typeof photoFlags>[0], date, req);
  const out: MassCheckinRowDto[] = rows.map((r, i) => ({
    memberId: r.member_id,
    name: r.name,
    room: r.room ?? null,
    avatarFileId: r.avatar_file_id ?? null,
    checkin: r.id ? toCheckin(r) : null,
    duplicateOf: r.id ? flags[i].duplicateOf : null,
    warning: r.id ? flags[i].warning : null,
    flagged: r.id ? flags[i].flagged : false,
    isMe: !!c.me && r.member_id === c.me,
  }));
  const expected = rows.filter((r) => r.mstatus === "active").length;
  return {
    expected,
    checkedIn: out.filter((r) => r.checkin && r.checkin.status !== "rejected").length,
    rejected: out.filter((r) => r.checkin?.status === "rejected").length,
    pending: out.filter((r) => r.checkin?.status === "submitted").length,
    rows: out,
  };
}

export async function getDay(tx: Tx, date: string): Promise<CalendarDayDetailDto> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw notFound();
  const d = liturgicalDay(date);
  const c = await loadConf(tx);
  const allLectKeys = [...new Set([...d.lectionary, ...d.altLectionary].map((r) => r.key))];
  const dayItems: (readonly [string, readonly unknown[]])[] = [
    [
      `SELECT n.intention, n.note, n.version, COALESCE(m.display_name, m.full_name) AS by_name
         FROM liturgy_day_notes n LEFT JOIN members m ON m.user_id = n.updated_by AND m.deleted_at IS NULL
        WHERE n.day_date = $1::date`,
      [date],
    ],
  ];
  const lIdx = allLectKeys.length ? dayItems.length : -1;
  if (allLectKeys.length) {
    dayItems.push(["SELECT key, cycle, variant, slots FROM liturgy_lectionary WHERE key = ANY($1::text[])", [allLectKeys]]);
  }
  const dmIdx = c.me ? dayItems.length : -1;
  if (c.me) {
    dayItems.push([
      `SELECT c.*, c.day_date::text AS d, rv.display_name AS reviewer_name
         FROM mass_checkins c LEFT JOIN members rv ON rv.user_id = c.reviewed_by AND rv.deleted_at IS NULL
        WHERE c.member_id = $1::uuid AND c.day_date = $2::date`,
      [c.me, date],
    ]);
  }
  const dayRes = await batch(tx, dayItems);
  const note = dayRes[0];
  const lectRows = lIdx >= 0 ? (dayRes[lIdx].rows as Parameters<typeof pickSets>[0]) : [];
  const readings = pickSets(lectRows, d.lectionary);
  const alt = pickSets(lectRows, d.altLectionary);
  const n = note.rows[0];
  const m = dmIdx >= 0 ? (dayRes[dmIdx].rows as Row[])[0] : undefined;
  const req = requirementFor(c, d);
  const blocked = checkinWindow(c, req, date);
  const withinDeadline = !!req && c.today <= req.deadline;
  const compact = compactDay(c, d, { gospelRef: readings[0]?.slots.find((s) => s.kind === "gospel")?.ref ?? null, hasIntention: !!n?.intention, mine: m });
  return {
    ...compact,
    sundayCycle: d.sundayCycle,
    weekdayCycle: d.weekdayCycle,
    psalterWeek: d.psalterWeek,
    optional: d.optional.map((o) => ({ title: o.title, color: o.color })),
    notes: d.notes,
    intentions: d.intentions,
    monthDevotion: monthDevotion(+date.slice(5, 7)),
    houseIntention: n?.intention ?? null,
    houseNote: n?.note ?? null,
    noteUpdatedBy: n?.by_name ?? null,
    noteVersion: n?.version ?? null,
    readings,
    altReadings: alt.filter((a) => !readings.some((r) => r.key === a.key)),
    officialReadingsUrl: `https://kpv.vn/liturgy/mass-readings?date=${date}`,
    myCheckin: m ? { ...toCheckin(m), hasEvidence: !!m.evidence_file_id } : null,
    canCheckin: !blocked && !(m && m.status === "approved"),
    canCancelCheckin: !!m && (m.status === "submitted" || (m.status === "approved" && !!m.auto_approved && withinDeadline)),
    autoApprove: !!req && c.autoApproveNoPhoto && !req.evidenceRequired,
    checkinBlockedReason: m?.status === "approved" ? null : blocked,
    canManage: c.canManage,
    canMakeup: c.canMakeup,
    attendance: c.canManage && req ? await attendanceFor(tx, c, date, req) : null,
    specialDetails: specialsOn(c, date),
  };
}

// ---------------------------------------------------------------------
// Ý lễ / ghi chú theo ngày
// ---------------------------------------------------------------------
export const DayNoteSchema = z.object({
  intention: z.string().trim().max(1000, "Ý lễ tối đa 1.000 ký tự.").nullable().optional(),
  note: z.string().trim().max(2000, "Ghi chú tối đa 2.000 ký tự.").nullable().optional(),
  version: z.number().int().positive().nullable().optional(),
});

export async function saveDayNote(tx: Tx, date: string, b: z.infer<typeof DayNoteSchema>) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw notFound();
  const ok = (await tx.query<{ ok: boolean }>("SELECT app.has_permission('liturgy.calendar.manage') AS ok")).rows[0]?.ok;
  if (!ok) throw forbidden("Chỉ Trưởng nhà, Ban Phụng vụ hoặc Admin được sửa ý lễ.");
  const intention = b.intention?.trim() || null;
  const note = b.note?.trim() || null;
  const cur = (await tx.query<{ version: number }>("SELECT version FROM liturgy_day_notes WHERE day_date = $1", [date])).rows[0];
  if (cur && b.version && cur.version !== b.version) throw conflict("Ý lễ ngày này vừa được người khác sửa — tải lại để xem bản mới.", "STALE_VERSION");
  if (!intention && !note) {
    await tx.query("DELETE FROM liturgy_day_notes WHERE day_date = $1", [date]);
    return { ok: true };
  }
  await tx.query(
    `INSERT INTO liturgy_day_notes (day_date, intention, note) VALUES ($1, $2, $3)
     ON CONFLICT (day_date) DO UPDATE SET intention = EXCLUDED.intention, note = EXCLUDED.note`,
    [date, intention, note]
  );
  return { ok: true };
}

// ---------------------------------------------------------------------
// Ngày đặc biệt của nhà
// ---------------------------------------------------------------------
const DAYS_IN_MONTH = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
export const SpecialDaySchema = z
  .object({
    title: z.string().trim().min(3, "Tên ngày tối thiểu 3 ký tự.").max(160, "Tên ngày tối đa 160 ký tự."),
    description: z.string().trim().max(2000, "Mô tả tối đa 2.000 ký tự.").nullable().optional(),
    month: z.number().int().min(1).max(12),
    day: z.number().int().min(1).max(31),
    year: z.number().int().min(2000).max(2100).nullable().optional(),
    color: z.enum(SPECIAL_DAY_COLORS).optional(),
    requiresCheckin: z.boolean().optional(),
    evidenceRequired: z.boolean().optional(),
    notify: z.boolean().optional(),
    isActive: z.boolean().optional(),
    version: z.number().int().positive().optional(),
  })
  .refine((v) => v.day <= DAYS_IN_MONTH[v.month - 1], { message: "Ngày không tồn tại trong tháng đã chọn.", path: ["day"] });

async function assertManage(tx: Tx, msg = "Chỉ Trưởng nhà, Ban Phụng vụ hoặc Admin được cấu hình ngày đặc biệt.") {
  const ok = (await tx.query<{ ok: boolean }>("SELECT app.has_permission('liturgy.calendar.manage') AS ok")).rows[0]?.ok;
  if (!ok) throw forbidden(msg);
}

export async function listSpecialDays(tx: Tx): Promise<{ items: SpecialDayDto[]; patron: CalendarMonthDto["patron"]; canManage: boolean }> {
  const c = await loadConf(tx);
  return { items: c.specials, patron: c.patron ? { mmdd: c.patron, label: feastToLabel(c.patron), name: c.patronName } : null, canManage: c.canManage };
}

export async function createSpecialDay(tx: Tx, b: z.infer<typeof SpecialDaySchema>): Promise<SpecialDayDto> {
  await assertManage(tx);
  const r = (
    await tx.query(
      `INSERT INTO liturgy_special_days (title, description, month, day, year, color, requires_checkin, evidence_required, notify, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING *`,
      [b.title, b.description ?? null, b.month, b.day, b.year ?? null, b.color ?? "gold", b.requiresCheckin ?? false, b.evidenceRequired ?? true, b.notify ?? true, b.isActive ?? true]
    )
  ).rows[0];
  return toSpecial(r);
}

export async function updateSpecialDay(tx: Tx, id: string, b: z.infer<typeof SpecialDaySchema>): Promise<SpecialDayDto> {
  await assertManage(tx);
  const r = (
    await tx.query(
      `UPDATE liturgy_special_days
          SET title = $2, description = $3, month = $4, day = $5, year = $6, color = $7, requires_checkin = $8, evidence_required = $9,
              notify = $10, is_active = $11
        WHERE id = $1 AND deleted_at IS NULL AND ($12::int IS NULL OR version = $12)
        RETURNING *`,
      [id, b.title, b.description ?? null, b.month, b.day, b.year ?? null, b.color ?? "gold", b.requiresCheckin ?? false, b.evidenceRequired ?? true, b.notify ?? true, b.isActive ?? true, b.version ?? null]
    )
  ).rows[0];
  if (!r) {
    const exists = (await tx.query("SELECT 1 FROM liturgy_special_days WHERE id = $1 AND deleted_at IS NULL", [id])).rowCount;
    if (!exists) throw notFound("Không tìm thấy ngày đặc biệt.");
    throw conflict("Ngày đặc biệt này vừa được người khác sửa — tải lại rồi thử lại.", "STALE_VERSION");
  }
  return toSpecial(r);
}

export async function deleteSpecialDay(tx: Tx, id: string) {
  await assertManage(tx);
  const r = await tx.query("UPDATE liturgy_special_days SET deleted_at = now() WHERE id = $1 AND deleted_at IS NULL", [id]);
  if (!r.rowCount) throw notFound("Không tìm thấy ngày đặc biệt.");
}

// ---------------------------------------------------------------------
// Check-in đi lễ
// ---------------------------------------------------------------------
export const CheckinSchema = z.object({
  date: zDate,
  church: z.string().trim().max(160, "Tên nhà thờ tối đa 160 ký tự.").nullable().optional(),
  note: z.string().trim().max(500, "Ghi chú tối đa 500 ký tự.").nullable().optional(),
  evidenceFileId: z.string().uuid("Ảnh minh chứng không hợp lệ.").nullable().optional(),
});

export async function submitCheckin(tx: Tx, b: z.infer<typeof CheckinSchema>): Promise<MassCheckinDto> {
  const c = await loadConf(tx);
  const d = liturgicalDay(b.date);
  const req = requirementFor(c, d);
  const blocked = checkinWindow(c, req, b.date);
  if (blocked) throw new ApiError(422, "CHECKIN_NOT_ALLOWED", blocked);
  const church = b.church?.trim() || null;
  if (church && church.length < 2) throw badRequest("Tên nhà thờ tối thiểu 2 ký tự.");
  const existing = (await tx.query("SELECT id, status, evidence_file_id, church, note FROM mass_checkins WHERE member_id = $1 AND day_date = $2", [c.me, b.date])).rows[0];
  const evidence = b.evidenceFileId === undefined ? existing?.evidence_file_id ?? null : b.evidenceFileId;
  if (existing?.status === "approved") throw conflict("Check-in ngày này đã được duyệt, không cần gửi lại.");
  if (existing?.status === "rejected" && existing.evidence_file_id === evidence && (existing.church ?? null) === church && (existing.note ?? null) === (b.note?.trim() || null))
    throw new ApiError(422, "NOTHING_CHANGED", "Check-in này chưa hợp lệ — hãy chọn ảnh minh chứng khác hoặc bổ sung ghi chú rồi gửi lại.");
  const sql = existing
    ? `UPDATE mass_checkins SET church = $2, note = $3, evidence_file_id = $4 WHERE id = $1 RETURNING *, day_date::text AS d`
    : `INSERT INTO mass_checkins (day_date, occasion, church, note, evidence_file_id) VALUES ($1, $5, $2, $3, $4)
       RETURNING *, day_date::text AS d`;
  const params = existing ? [existing.id, church, b.note?.trim() || null, evidence] : [b.date, church, b.note?.trim() || null, evidence, req!.occasion];
  try {
    return toCheckin((await tx.query(sql, params)).rows[0]);
  } catch (e) {
    if ((e as { code?: string }).code === "23505") throw conflict("Bạn đã check-in ngày này rồi — tải lại trang để xem.");
    throw e;
  }
}

/** Hủy check-in của chính mình: bản đang chờ duyệt, hoặc bản hệ thống tự xác nhận (bấm nhầm) khi còn trong hạn check-in. */
export async function deleteCheckin(tx: Tx, id: string) {
  const cur = (
    await tx.query<{ d: string; status: string; auto_approved: boolean; mine: boolean }>(
      "SELECT c.day_date::text AS d, c.status, c.auto_approved, c.member_id = app.current_member_id() AS mine FROM mass_checkins c WHERE c.id = $1",
      [id]
    )
  ).rows[0];
  const cannot = () => new ApiError(409, "CANNOT_DELETE", "Chỉ hủy được check-in của chính mình khi chưa được duyệt.");
  if (!cur || !cur.mine) throw cannot();
  if (cur.status === "approved" && cur.auto_approved) {
    const c = await loadConf(tx);
    const req = requirementFor(c, liturgicalDay(cur.d));
    if (!req || c.today > req.deadline) throw new ApiError(409, "CANNOT_DELETE", "Đã quá hạn check-in ngày này — không hủy được nữa.");
  } else if (cur.status !== "submitted") {
    throw cannot();
  }
  const r = await tx.query(
    "DELETE FROM mass_checkins WHERE id = $1 AND member_id = app.current_member_id() AND (status = 'submitted' OR (status = 'approved' AND auto_approved))",
    [id]
  );
  if (!r.rowCount) throw cannot();
}

export const ReviewSchema = z.object({
  status: z.enum(["approved", "rejected", "submitted"]),
  note: z.string().trim().max(500).nullable().optional(),
});

/** Kết quả duyệt của một check-in — dữ liệu để gửi thông báo cho người check-in. */
export interface ReviewedCheckin {
  id: string;
  memberId: string;
  date: string;
  status: string;
  note: string | null;
  label: string;
}

/** Tên dịp hiện trong thông báo: ngày đặc biệt / Bổn mạng ⇒ tên dịp, còn lại ⇒ tên lễ của ngày. */
function occasionTitle(c: Conf, date: string): string {
  const d = liturgicalDay(date);
  const req = requirementFor(c, d);
  return req && (req.occasion === "patron" || req.occasion.startsWith("special:")) ? req.label : d.title;
}

/** Người duyệt đánh dấu hợp lệ / không hợp lệ; trả về thông tin để gửi thông báo cho người check-in (bước tin cậy). */
export async function reviewCheckin(tx: Tx, id: string, b: z.infer<typeof ReviewSchema>): Promise<ReviewedCheckin> {
  await assertManage(tx, "Chỉ Trưởng nhà, Ban Phụng vụ hoặc Admin được duyệt check-in đi lễ.");
  if (b.status === "rejected" && (b.note?.trim().length ?? 0) < 3) throw badRequest("Nêu lý do không hợp lệ (tối thiểu 3 ký tự) để anh em biết bổ sung.");
  const me = (await tx.query<{ id: string | null }>("SELECT app.current_member_id() AS id")).rows[0]?.id;
  const cur = (await tx.query("SELECT member_id FROM mass_checkins WHERE id = $1", [id])).rows[0];
  if (!cur) throw notFound("Không tìm thấy check-in.");
  if (cur.member_id === me) throw forbidden("Không tự duyệt check-in của chính mình.");
  const r = (
    await tx.query("UPDATE mass_checkins SET status = $2, review_note = $3 WHERE id = $1 RETURNING id, member_id, day_date::text AS d, status, review_note", [
      id,
      b.status,
      b.status === "submitted" ? null : b.note?.trim() || null,
    ])
  ).rows[0];
  return { id: r.id, memberId: r.member_id, date: r.d, status: r.status, note: r.review_note ?? null, label: occasionTitle(await loadConf(tx), r.d) };
}

/** Thông báo kết quả duyệt (chạy với vai trò luuxa_worker — luuxa_app không gọi được app.fn_notify). Liên kết mở thẳng ngày lễ trên Lịch. */
export async function notifyReviewed(tx: Tx, r: ReviewedCheckin) {
  if (r.status === "submitted") return;
  const when = `${+r.date.slice(8)}/${+r.date.slice(5, 7)}`;
  await tx.query("SELECT app.fn_notify($1, 'liturgy.checkin_reviewed', $2, $3, $4::jsonb, 'mass_checkins', $5::uuid)", [
    r.memberId,
    r.status === "approved" ? `Check-in đi lễ ngày ${when} đã được xác nhận` : `Check-in đi lễ ngày ${when} chưa hợp lệ`,
    r.status === "approved" ? r.label : `${r.label}. Lý do: ${r.note ?? "—"}. Bạn có thể gửi lại ảnh minh chứng.`,
    JSON.stringify({ link: `/lich-su-kien?date=${r.date}`, date: r.date }),
    r.id,
  ]);
}

// ---------------------------------------------------------------------
// Hàng đợi chờ duyệt nhiều ngày + duyệt hàng loạt (người duyệt: liturgy.calendar.manage)
// ---------------------------------------------------------------------
/** Tối đa số ngày lễ (mới → cũ) có bản chờ duyệt được nạp vào hàng đợi, và số dòng trả về. */
const PENDING_MAX_DAYS = 60;
const PENDING_MAX_ITEMS = 300;

export async function listPendingCheckins(tx: Tx): Promise<MassPendingDto> {
  await assertManage(tx, "Chỉ Trưởng nhà, Ban Phụng vụ hoặc Admin xem được check-in chờ duyệt.");
  const c = await loadConf(tx);
  const [rows, total] = await batch(tx, [
    // Mọi check-in của các ngày đang có bản chờ duyệt (kể cả bản đã duyệt) — để so ảnh trùng giữa người với người trong cùng ngày
    [
      `WITH pend AS (SELECT DISTINCT day_date FROM mass_checkins WHERE status = 'submitted' ORDER BY day_date DESC LIMIT ${PENDING_MAX_DAYS})
       SELECT c.*, c.day_date::text AS d, COALESCE(m.display_name, m.full_name) AS name, m.avatar_file_id, ${ROOM_ON("c.day_date")} AS room,
              f.phash::text AS phash, f.taken_at
         FROM mass_checkins c
         JOIN members m ON m.id = c.member_id
         LEFT JOIN storage_files f ON f.id = c.evidence_file_id
        WHERE c.day_date IN (SELECT day_date FROM pend)
        ORDER BY c.day_date DESC, c.checked_in_at`,
    ],
    ["SELECT count(*)::int AS n FROM mass_checkins WHERE status = 'submitted'"],
  ]);
  const byDay = new Map<string, Row[]>();
  for (const r of rows.rows) byDay.set(r.d, [...(byDay.get(r.d) ?? []), r]);
  const items: MassPendingItemDto[] = [];
  for (const [date, list] of byDay) {
    const d = liturgicalDay(date);
    const req = requirementFor(c, d);
    const flags = photoFlags(list as Parameters<typeof photoFlags>[0], date, req);
    list.forEach((r, i) => {
      if (r.status !== "submitted" || items.length >= PENDING_MAX_ITEMS) return;
      items.push({
        checkin: toCheckin(r),
        memberId: r.member_id,
        name: r.name,
        room: r.room ?? null,
        avatarFileId: r.avatar_file_id ?? null,
        dayTitle: d.title,
        label: req?.label ?? "Ngày không còn bắt buộc",
        evidenceRequired: !!req?.evidenceRequired,
        duplicateOf: flags[i].duplicateOf,
        warning: flags[i].warning,
        flagged: flags[i].flagged,
        isMe: !!c.me && r.member_id === c.me,
      });
    });
  }
  return { items, total: total.rows[0].n, approvable: items.filter((x) => !x.flagged && !x.isMe).length, autoApproveNoPhoto: c.autoApproveNoPhoto };
}

export const BulkReviewSchema = z
  .object({
    ids: z.array(z.string().uuid("Mã check-in không hợp lệ.")).min(1, "Chưa chọn check-in nào.").max(PENDING_MAX_ITEMS, `Mỗi lần duyệt tối đa ${PENDING_MAX_ITEMS} check-in.`).optional(),
    date: zDate.optional(),
    status: z.enum(["approved", "rejected"]),
    note: z.string().trim().max(500, "Lý do tối đa 500 ký tự.").nullable().optional(),
  })
  .refine((v) => !!v.ids !== !!v.date, { message: "Chọn các check-in cần duyệt hoặc một ngày lễ." })
  .refine((v) => !v.date || v.status === "approved", { message: "“Duyệt tất cả” của một ngày chỉ dùng để xác nhận hợp lệ." });

/**
 * Duyệt nhiều check-in một lượt (một giao dịch):
 *   • `date`: "Duyệt tất cả" bản chờ duyệt của một ngày — BỎ QUA bản có cảnh báo (ảnh trùng / sai ngày / thiếu ảnh bắt buộc) và bản của chính mình;
 *   • `ids`: các bản người duyệt đã chọn trong hàng đợi (hợp lệ hoặc không hợp lệ kèm lý do) — bỏ qua bản đã xử lý và bản của chính mình.
 * Trả về kết quả + danh sách để gửi thông báo (bước tin cậy, luuxa_worker).
 */
export async function reviewBulk(tx: Tx, b: z.infer<typeof BulkReviewSchema>): Promise<{ result: MassBulkReviewResultDto; reviewed: ReviewedCheckin[] }> {
  await assertManage(tx, "Chỉ Trưởng nhà, Ban Phụng vụ hoặc Admin được duyệt check-in đi lễ.");
  const note = b.note?.trim() || null;
  if (b.status === "rejected" && (note?.length ?? 0) < 3) throw badRequest("Nêu lý do không hợp lệ (tối thiểu 3 ký tự) để anh em biết bổ sung.");
  const c = await loadConf(tx);
  const skipped: MassBulkReviewResultDto["skipped"] = [];
  const ids: string[] = [];
  const SELF = "Check-in của chính bạn — để người khác duyệt.";
  if (b.date) {
    const req = requirementFor(c, liturgicalDay(b.date));
    const rows = (
      await tx.query(
        `SELECT c.id, c.member_id, c.status, c.evidence_file_id, COALESCE(m.display_name, m.full_name) AS name, f.phash::text AS phash, f.taken_at
           FROM mass_checkins c JOIN members m ON m.id = c.member_id LEFT JOIN storage_files f ON f.id = c.evidence_file_id
          WHERE c.day_date = $1::date`,
        [b.date]
      )
    ).rows;
    const flags = photoFlags(rows as Parameters<typeof photoFlags>[0], b.date, req);
    rows.forEach((r, i) => {
      if (r.status !== "submitted") return;
      if (r.member_id === c.me) skipped.push({ id: r.id, name: r.name, reason: SELF });
      else if (flags[i].flagged) skipped.push({ id: r.id, name: r.name, reason: flags[i].duplicateOf ? `Ảnh giống ảnh của ${flags[i].duplicateOf}.` : flags[i].warning ?? "Có cảnh báo." });
      else ids.push(r.id);
    });
  } else {
    const want = [...new Set(b.ids ?? [])];
    const rows = (
      await tx.query(
        "SELECT c.id, c.member_id, c.status, COALESCE(m.display_name, m.full_name) AS name FROM mass_checkins c JOIN members m ON m.id = c.member_id WHERE c.id = ANY($1::uuid[])",
        [want]
      )
    ).rows;
    const found = new Map(rows.map((r) => [r.id as string, r]));
    for (const id of want) {
      const r = found.get(id);
      if (!r) skipped.push({ id, name: "—", reason: "Không tìm thấy check-in." });
      else if (r.status !== "submitted") skipped.push({ id, name: r.name, reason: "Đã được xử lý trước đó." });
      else if (r.member_id === c.me) skipped.push({ id, name: r.name, reason: SELF });
      else ids.push(id);
    }
  }
  const updated = ids.length
    ? (
        await tx.query(
          "UPDATE mass_checkins SET status = $2, review_note = $3 WHERE id = ANY($1::uuid[]) AND status = 'submitted' RETURNING id, member_id, day_date::text AS d, status, review_note",
          [ids, b.status, note]
        )
      ).rows
    : [];
  const titles = new Map<string, string>();
  const title = (d: string) => titles.get(d) ?? (titles.set(d, occasionTitle(c, d)), titles.get(d)!);
  return {
    result: { reviewed: updated.length, skipped },
    reviewed: updated.map((r) => ({ id: r.id, memberId: r.member_id, date: r.d, status: r.status, note: r.review_note ?? null, label: title(r.d) })),
  };
}

// ---------------------------------------------------------------------
// Sắp tới (dải nhắc trên đầu trang, trang chủ) + báo cáo đi lễ
// ---------------------------------------------------------------------
export async function upcomingFeasts(tx: Tx, horizon = 45): Promise<UpcomingFeastDto[]> {
  const c = await loadConf(tx);
  return upcomingFrom(c, Math.min(Math.max(horizon, 1), 120));
}

export function upcomingFrom(c: Conf, horizon: number): UpcomingFeastDto[] {
  const out: UpcomingFeastDto[] = [];
  for (const d of liturgicalRange(c.today, addDaysIso(c.today, horizon))) {
    const daysLeft = Math.round((Date.parse(d.date) - Date.parse(c.today)) / 86_400_000);
    const req = requirementFor(c, d);
    for (const s of specialsOn(c, d.date))
      out.push({ date: d.date, title: s.title, kind: "special", color: s.color, daysLeft, requiresCheckin: s.requiresCheckin, specialId: s.id, notify: s.notify });
    if (isPatron(c, d.date))
      out.push({ date: d.date, title: `Lễ Bổn mạng${c.patronName ? `: ${c.patronName}` : " của nhà"}`, kind: "patron", color: "gold", daysLeft, requiresCheckin: !!req });
    if (d.tet === 1) out.push({ date: d.date, title: d.title, kind: "tet", color: "red", daysLeft, requiresCheckin: false });
    else if (d.isSolemnity && !(d.isSunday && d.rank !== "triduum" && /^Chúa Nhật [IVX]+ /.test(d.title)))
      out.push({ date: d.date, title: d.title, kind: d.rank === "triduum" ? "triduum" : "solemnity", color: d.color, daysLeft, requiresCheckin: !!req && req.occasion === "solemnity" });
  }
  return out;
}

/** Các ngày bắt buộc check-in trong [from, to] đã đến (≤ hôm nay) theo cấu hình HIỆN TẠI (lịch phụng vụ + ngày đặc biệt). */
export function requiredMassDays(c: Conf, from: string, to: string): { d: LitDay; req: MassRequirementDto }[] {
  const end = to < c.today ? to : c.today;
  if (end < from) return [];
  return liturgicalRange(from, end)
    .map((d) => ({ d, req: requirementFor(c, d) }))
    .filter((x): x is { d: LitDay; req: MassRequirementDto } => !!x.req);
}

export interface MassTally {
  cells: MassReportCell[];
  /** Số lễ phải tính: đã check-in (xác nhận / chờ) + vắng. Ngày còn hạn mà chưa check-in KHÔNG tính. */
  required: number;
  attended: number;
  approved: number;
  pending: number;
  missed: number;
  missing: string[];
}

/**
 * Đếm đi lễ của MỘT thành viên trên các ngày bắt buộc: ngoài thời gian ở nhà [joined, left] ⇒ "na" (không tính); chưa check-in mà còn hạn
 * ⇒ "open" (chưa tính); quá hạn chưa check-in hoặc bị đánh dấu chưa hợp lệ ⇒ vắng.
 */
export function tallyMass(
  today: string,
  days: { d: LitDay; req: MassRequirementDto }[],
  win: { from: string | null; to: string | null },
  statusOf: (date: string) => string | undefined
): MassTally {
  const t: MassTally = { cells: [], required: 0, attended: 0, approved: 0, pending: 0, missed: 0, missing: [] };
  for (const { d, req } of days) {
    let cell: MassReportCell;
    if ((win.from && d.date < win.from) || (win.to && d.date > win.to)) cell = "na";
    else {
      const s = statusOf(d.date);
      cell = s === "approved" || s === "submitted" || s === "rejected" ? s : today <= req.deadline ? "open" : "none";
    }
    if (cell === "approved") t.approved++;
    else if (cell === "submitted") t.pending++;
    else if (cell === "rejected" || cell === "none") {
      t.missed++;
      t.missing.push(d.date);
    }
    t.cells.push(cell);
  }
  t.attended = t.approved + t.pending;
  t.required = t.attended + t.missed;
  return t;
}

/** Số ngày giữa hai mốc YYYY-MM-DD (tính cả hai đầu). */
const spanDays = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1;
const MAX_REPORT_DAYS = 366;

/**
 * Báo cáo đi lễ của cả nhà trong một khoảng ngày (≤ 366 ngày): các ngày bắt buộc đã đến + từng thành viên × từng ngày.
 * Thành viên: đang ở (kể cả tạm vắng) hoặc đã rời nhà trong khoảng; chỉ tính các ngày trong thời gian ở nhà.
 */
export async function massReport(tx: Tx, q: { from: string | null; to: string | null }): Promise<MassReportDto> {
  await assertManage(tx, "Chỉ Trưởng nhà, Ban Phụng vụ hoặc Admin xem được báo cáo đi lễ của cả nhà.");
  const p = RangeQuery.safeParse(q);
  if (!p.success) throw badRequest("Cần from và to dạng YYYY-MM-DD.");
  const { from, to } = p.data;
  if (to < from || spanDays(from, to) > MAX_REPORT_DAYS) throw badRequest(`Khoảng ngày tối đa ${MAX_REPORT_DAYS} ngày.`);
  const c = await loadConf(tx);
  const reqDays = requiredMassDays(c, from, to);
  const [members, checks] = await batch(tx, [
    [
      `SELECT m.id, COALESCE(m.display_name, m.full_name) AS name, m.full_name, m.joined_on::text AS joined, m.left_on::text AS left_on,
              ${ROOM_ON("app.local_today()")} AS room
         FROM members m
        WHERE m.deleted_at IS NULL AND m.joined_on <= $2::date
          AND (m.status IN ('active', 'on_leave') OR (m.left_on IS NOT NULL AND m.left_on >= $1::date))
        ORDER BY COALESCE(m.display_name, m.full_name)`,
      [from, to],
    ],
    ["SELECT member_id, day_date::text AS d, status FROM mass_checkins WHERE day_date BETWEEN $1::date AND $2::date", [from, to]],
  ]);
  const st = new Map(checks.rows.map((r) => [`${r.member_id}|${r.d}`, r.status as string]));
  const rows = members.rows.map((m) => ({
    m,
    t: tallyMass(c.today, reqDays, { from: m.joined, to: m.left_on ?? null }, (date) => st.get(`${m.id}|${date}`)),
  }));
  return {
    from,
    to,
    today: c.today,
    days: reqDays.map(({ d, req }, i) => {
      const cells = rows.map((r) => r.t.cells[i]);
      return {
        date: d.date,
        title: req.occasion.startsWith("special:") || req.occasion === "patron" ? req.label : d.title,
        label: req.label,
        evidenceRequired: req.evidenceRequired,
        deadline: req.deadline,
        expected: cells.filter((x) => x !== "na").length,
        checkedIn: cells.filter((x) => x === "approved" || x === "submitted").length,
        pending: cells.filter((x) => x === "submitted").length,
      };
    }),
    members: rows.map(({ m, t }) => ({
      memberId: m.id,
      name: m.name,
      fullName: m.full_name,
      room: m.room ?? null,
      required: t.required,
      attended: t.attended,
      approved: t.approved,
      pending: t.pending,
      missed: t.missed,
      missing: t.missing,
      cells: t.cells,
    })),
  };
}

export const MakeupCheckinSchema = z.object({
  date: zDate,
  memberIds: z.array(z.string().uuid("Mã thành viên không hợp lệ.")).min(1, "Chọn ít nhất 1 thành viên.").max(100, "Tối đa 100 thành viên mỗi lượt."),
  church: z.string().trim().max(160, "Tên nhà thờ tối đa 160 ký tự.").nullable().optional(),
  note: z.string().trim().max(500, "Ghi chú tối đa 500 ký tự.").nullable().optional(),
});

/** Admin / Trưởng nhà check-in bù các tuần trước cho danh sách thành viên chưa check-in. */
export async function makeupCheckins(tx: Tx, b: z.infer<typeof MakeupCheckinSchema>): Promise<{ count: number; date: string }> {
  const c = await loadConf(tx);
  if (!c.canMakeup) throw forbidden("Chỉ Admin hoặc Trưởng nhà mới được check-in bù cho thành viên.");
  if (b.date > c.today) throw badRequest("Chỉ check-in bù cho các ngày lễ đã qua hoặc hôm nay.");
  const req = requirementFor(c, liturgicalDay(b.date));
  if (!req) throw badRequest("Ngày đã chọn không phải là ngày lễ bắt buộc check-in.");
  const church = b.church?.trim() || null;
  const note = b.note?.trim() || null;
  const uniqueIds = [...new Set(b.memberIds)];
  for (const memberId of uniqueIds) {
    await tx.query("SELECT app.fn_mass_checkin_makeup($1::date, $2::uuid, $3, $4, $5)", [b.date, memberId, req.occasion, church, note]);
  }
  return { count: uniqueIds.length, date: b.date };
}

export { loadConf as loadLiturgyConf };
export type { Conf as LiturgyConf };
