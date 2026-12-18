import "server-only";
import { z } from "zod";
import { batch, type Tx } from "../db";
import { badRequest, forbidden, notFound } from "../errors";
import { permissions } from "./community-shared";
import type { SecretSantaRoundDto, SecretSantaStateDto, SecretSantaStatus } from "@/lib/types/community-fun";

const opt = (max: number) => z.string().trim().max(max).nullable().optional().transform((v) => v || null);

export const RoundCreateSchema = z.object({
  title: z.string().trim().min(2, "Tên đợt tối thiểu 2 ký tự.").max(120),
  seasonLabel: opt(60),
  description: opt(500),
  budgetHint: opt(100),
});

export const RoundPatchSchema = z.object({
  title: z.string().trim().min(2).max(120).optional(),
  seasonLabel: opt(60),
  description: opt(500),
  budgetHint: opt(100),
  status: z.enum(["signup", "matched", "revealed", "closed"]).optional(),
});

export const JoinRoundSchema = z.object({
  wishlist: opt(400),
});

export const SendSantaMessageSchema = z.object({
  direction: z.enum(["angel_to_child", "child_to_angel"]),
  content: z.string().trim().min(1, "Nội dung tin nhắn không được trống.").max(500),
});

const thumbUrl = (id: string | null | undefined) => (id ? `/api/v1/files/${id}?variant=thumb` : undefined);

/* eslint-disable @typescript-eslint/no-explicit-any */
export async function listSecretSantaRounds(tx: Tx): Promise<{ items: SecretSantaRoundDto[]; canManage: boolean }> {
  const [rowsR, perm] = await batch(tx, [
    [
      `SELECT r.id, r.title, r.season_label, r.description, r.budget_hint, r.status, r.reveal_at, r.created_at,
              (SELECT count(*)::int FROM secret_santa_participants p WHERE p.round_id = r.id) AS participants_count,
              EXISTS (SELECT 1 FROM secret_santa_participants p WHERE p.round_id = r.id AND p.member_id = app.current_member_id()) AS joined
         FROM secret_santa_rounds r
        ORDER BY r.created_at DESC`,
    ],
    [`SELECT app.has_permission('community.activity.manage') AS ok`],
  ]);

  const canManage = !!(perm.rows[0] as { ok: boolean } | undefined)?.ok;
  const items: SecretSantaRoundDto[] = (rowsR.rows as any[]).map((r) => ({
    id: r.id,
    title: r.title,
    seasonLabel: r.season_label,
    description: r.description,
    budgetHint: r.budget_hint,
    status: r.status as SecretSantaStatus,
    revealAt: r.reveal_at ? new Date(r.reveal_at).toISOString() : null,
    participantsCount: Number(r.participants_count) || 0,
    joined: !!r.joined,
    createdAt: new Date(r.created_at).toISOString(),
  }));

  return { items, canManage };
}

export async function getSecretSantaState(tx: Tx, roundId: string): Promise<SecretSantaStateDto> {
  const [stateR, perm] = await batch(tx, [
    [`SELECT app.fn_secret_santa_state($1) AS data`, [roundId]],
    [`SELECT app.has_permission('community.activity.manage') AS ok`],
  ]);
  const raw = stateR.rows[0]?.data as any;
  if (!raw) throw notFound("Không tìm thấy đợt Thiên Thần Hộ Mệnh.");
  const canManage = !!(perm.rows[0] as { ok: boolean } | undefined)?.ok;

  const mapPerson = (p: any) => ({
    memberId: p.memberId,
    displayName: p.displayName,
    fullName: p.fullName,
    avatarUrl: thumbUrl(p.avatarFileId),
    wishlist: p.wishlist ?? null,
  });

  return {
    round: raw.round,
    joined: !!raw.joined,
    myWishlist: raw.myWishlist ?? null,
    participants: (raw.participants ?? []).map(mapPerson),
    myTarget: raw.myTarget ? mapPerson(raw.myTarget) : null,
    myAngel: raw.myAngel ? mapPerson(raw.myAngel) : null,
    reveals: raw.reveals ?? [],
    messages: raw.messages ?? [],
    canManage,
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export async function createSecretSantaRound(tx: Tx, b: z.infer<typeof RoundCreateSchema>): Promise<{ id: string }> {
  const perm = await permissions(tx, ["community.activity.manage"] as const);
  if (!perm["community.activity.manage"]) throw forbidden("Chỉ người quản lý sinh hoạt mới tạo được đợt mới.");
  const r = await tx.query<{ id: string }>(
    `INSERT INTO secret_santa_rounds (title, season_label, description, budget_hint)
     VALUES ($1, $2, $3, $4)
     RETURNING id`,
    [b.title, b.seasonLabel, b.description, b.budgetHint]
  );
  return { id: r.rows[0].id };
}

export async function updateSecretSantaRound(tx: Tx, roundId: string, b: z.infer<typeof RoundPatchSchema>): Promise<void> {
  const perm = await permissions(tx, ["community.activity.manage"] as const);
  if (!perm["community.activity.manage"]) throw forbidden("Chỉ người quản lý sinh hoạt mới cập nhật được.");
  const r = await tx.query(
    `UPDATE secret_santa_rounds
        SET title = COALESCE($2, title),
            season_label = COALESCE($3, season_label),
            description = COALESCE($4, description),
            budget_hint = COALESCE($5, budget_hint),
            status = COALESCE($6, status),
            reveal_at = CASE WHEN $6 = 'revealed' AND reveal_at IS NULL THEN now() ELSE reveal_at END
      WHERE id = $1`,
    [roundId, b.title ?? null, b.seasonLabel ?? null, b.description ?? null, b.budgetHint ?? null, b.status ?? null]
  );
  if (!r.rowCount) throw notFound("Không tìm thấy đợt Thiên Thần Hộ Mệnh.");
}

export async function deleteSecretSantaRound(tx: Tx, roundId: string): Promise<void> {
  const r = await tx.query(`DELETE FROM secret_santa_rounds WHERE id = $1`, [roundId]);
  if (!r.rowCount) throw notFound("Không tìm thấy đợt Thiên Thần Hộ Mệnh (hoặc bạn không có quyền xóa).");
}

export async function joinSecretSanta(tx: Tx, roundId: string, b: z.infer<typeof JoinRoundSchema>): Promise<void> {
  const me = (await tx.query<{ id: string | null }>("SELECT app.current_member_id() AS id")).rows[0]?.id;
  if (!me) throw badRequest("Tài khoản chưa gắn hồ sơ thành viên.");
  const cur = await tx.query(`SELECT status FROM secret_santa_rounds WHERE id = $1`, [roundId]);
  if (!cur.rows[0]) throw notFound("Không tìm thấy đợt Thiên Thần Hộ Mệnh.");
  const st = cur.rows[0].status as string;
  if (st === "signup") {
    await tx.query(
      `INSERT INTO secret_santa_participants (round_id, member_id, wishlist)
       VALUES ($1, $2, $3)
       ON CONFLICT (round_id, member_id) DO UPDATE SET wishlist = EXCLUDED.wishlist`,
      [roundId, me, b.wishlist]
    );
  } else {
    const upd = await tx.query(`UPDATE secret_santa_participants SET wishlist = $3 WHERE round_id = $1 AND member_id = $2`, [roundId, me, b.wishlist]);
    if (!upd.rowCount) throw badRequest("Đợt này đã khóa đăng ký.");
  }
}

export async function leaveSecretSanta(tx: Tx, roundId: string): Promise<void> {
  const r = await tx.query(`DELETE FROM secret_santa_participants WHERE round_id = $1 AND member_id = app.current_member_id()`, [roundId]);
  if (!r.rowCount) throw badRequest("Bạn chưa tham gia hoặc đợt đã khóa bốc thăm.");
}

export async function drawSecretSanta(tx: Tx, roundId: string): Promise<{ count: number }> {
  const r = await tx.query<{ n: number }>(`SELECT app.fn_secret_santa_draw($1) AS n`, [roundId]);
  return { count: Number(r.rows[0]?.n ?? 0) };
}

export async function sendSecretSantaMessage(tx: Tx, roundId: string, b: z.infer<typeof SendSantaMessageSchema>): Promise<{ id: string }> {
  const r = await tx.query<{ id: string }>(`SELECT app.fn_secret_santa_send_message($1, $2, $3) AS id`, [roundId, b.direction, b.content]);
  return { id: r.rows[0].id };
}
