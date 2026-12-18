import "server-only";
import { z } from "zod";
import type { Tx } from "../db";
import { notFound } from "../errors";
import { permissions } from "./community-shared";
import { listMembers } from "./members";
import {
  OPPORTUNITY_KINDS,
  type AlumniDto,
  type AlumniInput,
  type AlumniListDto,
  type AlumniOpportunityDto,
  type AlumniOpportunityInput,
  type AlumniOpportunityKind,
} from "@/lib/types/alumni";

// Mạng lưới cựu thành viên & Cố vấn nghề nghiệp (alumni_profiles + alumni_opportunities — RLS quyết định ai thấy gì).

const opt = (max: number) => z.string().trim().max(max).nullable().optional().transform((v) => v || null);
export const AlumniSchema = z.object({
  graduationYear: z.number().int().min(1980, "Năm ra trường không hợp lệ.").max(2100, "Năm ra trường không hợp lệ.").nullable().optional().transform((v) => v ?? null),
  occupation: opt(120),
  workplace: opt(200),
  city: opt(100),
  keepsContact: z.boolean().optional().transform((v) => !!v),
  note: opt(500),
  willingToMentor: z.boolean().optional().transform((v) => !!v),
  mentorTopics: opt(300),
  cvReviewAvailable: z.boolean().optional().transform((v) => !!v),
  contactLink: opt(300),
});

export const OpportunitySchema = z.object({
  kind: z.enum(OPPORTUNITY_KINDS),
  title: z.string().trim().min(3, "Tiêu đề tối thiểu 3 ký tự.").max(160),
  company: opt(120),
  location: opt(120),
  majorTags: opt(160),
  description: z.string().trim().min(5, "Mô tả tối thiểu 5 ký tự.").max(1500),
  applyUrl: opt(500).refine((v) => !v || /^https?:\/\//i.test(v), "Liên kết ứng tuyển phải bắt đầu bằng http:// hoặc https://"),
  expiresOn: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Hạn nộp không hợp lệ.")
    .nullable()
    .optional()
    .transform((v) => v || null),
  isClosed: z.boolean().optional().default(false),
});

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const iso = (v: unknown): string | null => (v == null ? null : v instanceof Date ? v.toISOString().slice(0, 10) : String(v).slice(0, 10));

export async function listAlumni(tx: Tx): Promise<AlumniListDto> {
  const [members, extra, perm, meRow] = await Promise.all([
    listMembers(tx, { includeFormer: true }),
    tx
      .query(
        `SELECT m.id, m.left_on, m.left_reason, ap.graduation_year, ap.occupation, ap.workplace, ap.city, ap.keeps_contact, ap.note,
                ap.willing_to_mentor, ap.mentor_topics, ap.cv_review_available, ap.contact_link
           FROM members m LEFT JOIN alumni_profiles ap ON ap.member_id = m.id
          WHERE m.deleted_at IS NULL AND m.status IN ('alumni', 'left')`
      )
      .then((r) => new Map(r.rows.map((x: Row) => [x.id as string, x]))),
    permissions(tx, ["member.update"] as const),
    tx.query<{ id: string | null }>("SELECT app.current_member_id() AS id").then((r) => r.rows[0]?.id ?? null),
  ]);
  const canManage = !!perm["member.update"];
  const items: AlumniDto[] = members
    .filter((m) => m.status === "alumni" || m.status === "left")
    .map((m) => {
      const x = extra.get(m.id) ?? {};
      return {
        id: m.id,
        name: m.name,
        fullName: m.fullName,
        status: m.status as "alumni" | "left",
        avatarUrl: m.avatarUrl,
        leftOn: iso(x.left_on),
        leftReason: canManage ? (x.left_reason ?? null) : null,
        joinedOn: m.joinedOn,
        university: m.university ?? null,
        major: m.major ?? null,
        phone: m.phone,
        email: m.email ?? null,
        graduationYear: x.graduation_year ?? null,
        occupation: x.occupation ?? null,
        workplace: x.workplace ?? null,
        city: x.city ?? null,
        keepsContact: !!x.keeps_contact,
        note: x.note ?? null,
        willingToMentor: !!x.willing_to_mentor,
        mentorTopics: x.mentor_topics ?? null,
        cvReviewAvailable: !!x.cv_review_available,
        contactLink: x.contact_link ?? null,
        canEdit: canManage || meRow === m.id,
      };
    })
    // Cựu mới rời/ra trường trước; chưa có ngày ⇒ cuối
    .sort((a, b) => (b.leftOn ?? "").localeCompare(a.leftOn ?? "") || a.fullName.localeCompare(b.fullName, "vi"));
  return { items, canManage };
}

export async function saveAlumni(tx: Tx, memberId: string, b: AlumniInput): Promise<void> {
  const m = (await tx.query<{ status: string }>("SELECT status::text AS status FROM members WHERE id = $1 AND deleted_at IS NULL", [memberId])).rows[0];
  if (!m) throw notFound("Không tìm thấy thành viên.");
  const r = await tx.query(
    `INSERT INTO alumni_profiles (member_id, graduation_year, occupation, workplace, city, keeps_contact, note, willing_to_mentor, mentor_topics, cv_review_available, contact_link)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
     ON CONFLICT (member_id) DO UPDATE
       SET graduation_year = EXCLUDED.graduation_year,
           occupation = EXCLUDED.occupation,
           workplace = EXCLUDED.workplace,
           city = EXCLUDED.city,
           keeps_contact = EXCLUDED.keeps_contact,
           note = EXCLUDED.note,
           willing_to_mentor = EXCLUDED.willing_to_mentor,
           mentor_topics = EXCLUDED.mentor_topics,
           cv_review_available = EXCLUDED.cv_review_available,
           contact_link = EXCLUDED.contact_link`,
    [
      memberId,
      b.graduationYear,
      b.occupation,
      b.workplace,
      b.city,
      b.keepsContact,
      b.note,
      !!b.willingToMentor,
      b.mentorTopics ?? null,
      !!b.cvReviewAvailable,
      b.contactLink ?? null,
    ]
  );
  if (!r.rowCount) throw notFound("Không có quyền sửa hồ sơ cựu này.");
}

export async function listAlumniOpportunities(tx: Tx): Promise<{ items: AlumniOpportunityDto[]; canManage: boolean }> {
  const [rowsR, perm, meRow] = await Promise.all([
    tx.query<Row>(
      `SELECT o.id, o.posted_by_member_id, o.kind, o.title, o.company, o.location, o.major_tags, o.description,
              o.apply_url, o.expires_on, o.is_closed, o.created_at,
              COALESCE(m.display_name, m.full_name) AS poster_name
         FROM alumni_opportunities o
         JOIN members m ON m.id = o.posted_by_member_id
        ORDER BY o.is_closed ASC, o.created_at DESC`
    ),
    permissions(tx, ["member.update"] as const),
    tx.query<{ id: string | null }>("SELECT app.current_member_id() AS id").then((r) => r.rows[0]?.id ?? null),
  ]);
  const canManage = !!perm["member.update"];
  const items: AlumniOpportunityDto[] = rowsR.rows.map((r) => ({
    id: r.id,
    postedByMemberId: r.posted_by_member_id,
    postedByName: r.poster_name,
    kind: r.kind as AlumniOpportunityKind,
    title: r.title,
    company: r.company,
    location: r.location,
    majorTags: r.major_tags,
    description: r.description,
    applyUrl: r.apply_url,
    expiresOn: iso(r.expires_on),
    isClosed: !!r.is_closed,
    canEdit: canManage || (!!meRow && r.posted_by_member_id === meRow),
    createdAt: new Date(r.created_at).toISOString(),
  }));
  return { items, canManage };
}

export async function createAlumniOpportunity(tx: Tx, b: AlumniOpportunityInput): Promise<{ id: string }> {
  const r = await tx.query<{ id: string }>(
    `INSERT INTO alumni_opportunities (kind, title, company, location, major_tags, description, apply_url, expires_on, is_closed)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING id`,
    [b.kind, b.title, b.company ?? null, b.location ?? null, b.majorTags ?? null, b.description, b.applyUrl ?? null, b.expiresOn ?? null, !!b.isClosed]
  );
  return { id: r.rows[0].id };
}

export async function updateAlumniOpportunity(tx: Tx, id: string, b: AlumniOpportunityInput): Promise<void> {
  const r = await tx.query(
    `UPDATE alumni_opportunities
        SET kind = $2, title = $3, company = $4, location = $5, major_tags = $6, description = $7, apply_url = $8, expires_on = $9, is_closed = $10
      WHERE id = $1`,
    [id, b.kind, b.title, b.company ?? null, b.location ?? null, b.majorTags ?? null, b.description, b.applyUrl ?? null, b.expiresOn ?? null, !!b.isClosed]
  );
  if (!r.rowCount) throw notFound("Không tìm thấy tin cơ hội (hoặc bạn không có quyền sửa).");
}

export async function deleteAlumniOpportunity(tx: Tx, id: string): Promise<void> {
  const r = await tx.query(`DELETE FROM alumni_opportunities WHERE id = $1`, [id]);
  if (!r.rowCount) throw notFound("Không tìm thấy tin cơ hội (hoặc bạn không có quyền xóa).");
}
