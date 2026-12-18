import "server-only";
import { z } from "zod";
import { batch, type Tx } from "../db";
import { forbidden, notFound } from "../errors";
import { permissions } from "./community-shared";
import { QUIZ_CATEGORIES, type QuizCategory, type QuizDetailDto, type QuizSummaryDto } from "@/lib/types/community-fun";

export const QuizQuestionInputSchema = z.object({
  question: z.string().trim().min(3, "Câu hỏi tối thiểu 3 ký tự.").max(500),
  options: z.array(z.string().trim().min(1).max(200)).min(2).max(4),
  correctIndex: z.number().int().min(0).max(3),
  explanation: z.string().trim().max(600).nullable().optional().transform((v) => v || null),
});

export const QuizCreateSchema = z.object({
  title: z.string().trim().min(3, "Tiêu đề tối thiểu 3 ký tự.").max(160),
  category: z.enum(QUIZ_CATEGORIES).default("mixed"),
  description: z.string().trim().max(500).nullable().optional().transform((v) => v || null),
  timeLimitSec: z.number().int().min(30).max(3600).default(300),
  status: z.enum(["draft", "open", "closed"]).default("open"),
  questions: z.array(QuizQuestionInputSchema).min(1, "Cần ít nhất 1 câu hỏi.").max(30),
});

export const QuizPatchSchema = z.object({
  title: z.string().trim().min(3).max(160).optional(),
  category: z.enum(QUIZ_CATEGORIES).optional(),
  description: z.string().trim().max(500).nullable().optional().transform((v) => v || null),
  timeLimitSec: z.number().int().min(30).max(3600).optional(),
  status: z.enum(["draft", "open", "closed"]).optional(),
});

export const QuizSubmitSchema = z.object({
  answers: z.record(z.string(), z.number().int().min(0).max(3)),
  durationSec: z.number().int().min(0).max(7200).default(0),
});

/* eslint-disable @typescript-eslint/no-explicit-any */
export async function listQuizzes(tx: Tx): Promise<{ items: QuizSummaryDto[]; canManage: boolean }> {
  const [rowsR, perm] = await batch(tx, [
    [
      `SELECT q.id, q.title, q.category, q.description, q.time_limit_sec, q.status, q.created_at,
              (SELECT count(*)::int FROM quiz_questions qq WHERE qq.quiz_id = q.id) AS question_count,
              (SELECT count(*)::int FROM quiz_attempts qa WHERE qa.quiz_id = q.id) AS attempt_count,
              (SELECT qa.score FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.member_id = app.current_member_id()) AS my_score
         FROM quiz_sets q
        ORDER BY (q.status = 'open') DESC, q.created_at DESC`,
    ],
    [`SELECT app.has_permission('community.activity.manage') AS ok`],
  ]);

  const canManage = !!(perm.rows[0] as { ok: boolean } | undefined)?.ok;
  const items: QuizSummaryDto[] = (rowsR.rows as any[]).map((r) => ({
    id: r.id,
    title: r.title,
    category: r.category as QuizCategory,
    description: r.description,
    timeLimitSec: Number(r.time_limit_sec) || 300,
    status: r.status,
    questionCount: Number(r.question_count) || 0,
    attemptCount: Number(r.attempt_count) || 0,
    myScore: r.my_score === null || r.my_score === undefined ? null : Number(r.my_score),
    createdAt: new Date(r.created_at).toISOString(),
  }));

  return { items, canManage };
}

export async function getQuizDetail(tx: Tx, quizId: string): Promise<QuizDetailDto> {
  const [r, perm] = await batch(tx, [
    [`SELECT app.fn_quiz_get($1) AS data`, [quizId]],
    [`SELECT app.has_permission('community.activity.manage') AS ok`],
  ]);
  const raw = r.rows[0]?.data as any;
  if (!raw) throw notFound("Không tìm thấy bộ đố vui.");
  const canManage = !!(perm.rows[0] as { ok: boolean } | undefined)?.ok;
  return { ...raw, canManage };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export async function createQuiz(tx: Tx, b: z.infer<typeof QuizCreateSchema>): Promise<{ id: string }> {
  const perm = await permissions(tx, ["community.activity.manage"] as const);
  if (!perm["community.activity.manage"]) throw forbidden("Chỉ người quản lý sinh hoạt mới tạo được bộ đố vui.");
  const ins = await tx.query<{ id: string }>(
    `INSERT INTO quiz_sets (title, category, description, time_limit_sec, status)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id`,
    [b.title, b.category, b.description ?? null, b.timeLimitSec, b.status]
  );
  const quizId = ins.rows[0].id;
  for (let i = 0; i < b.questions.length; i++) {
    const q = b.questions[i];
    const idx = Math.min(q.correctIndex, q.options.length - 1);
    await tx.query(
      `INSERT INTO quiz_questions (quiz_id, sort_order, question, options, correct_index, explanation)
       VALUES ($1, $2, $3, $4::jsonb, $5, $6)`,
      [quizId, i, q.question, JSON.stringify(q.options), idx, q.explanation ?? null]
    );
  }
  return { id: quizId };
}

export async function updateQuiz(tx: Tx, quizId: string, b: z.infer<typeof QuizPatchSchema>): Promise<void> {
  const perm = await permissions(tx, ["community.activity.manage"] as const);
  if (!perm["community.activity.manage"]) throw forbidden("Chỉ người quản lý sinh hoạt mới sửa được.");
  const r = await tx.query(
    `UPDATE quiz_sets
        SET title = COALESCE($2, title),
            category = COALESCE($3, category),
            description = COALESCE($4, description),
            time_limit_sec = COALESCE($5, time_limit_sec),
            status = COALESCE($6, status)
      WHERE id = $1`,
    [quizId, b.title ?? null, b.category ?? null, b.description ?? null, b.timeLimitSec ?? null, b.status ?? null]
  );
  if (!r.rowCount) throw notFound("Không tìm thấy bộ đố vui.");
}

export async function deleteQuiz(tx: Tx, quizId: string): Promise<void> {
  const r = await tx.query(`DELETE FROM quiz_sets WHERE id = $1`, [quizId]);
  if (!r.rowCount) throw notFound("Không tìm thấy bộ đố vui (hoặc bạn không có quyền xóa).");
}

export async function submitQuiz(tx: Tx, quizId: string, b: z.infer<typeof QuizSubmitSchema>): Promise<QuizDetailDto> {
  const [r, perm] = await batch(tx, [
    [`SELECT app.fn_quiz_submit($1, $2::jsonb, $3) AS data`, [quizId, JSON.stringify(b.answers), b.durationSec]],
    [`SELECT app.has_permission('community.activity.manage') AS ok`],
  ]);
  const raw = r.rows[0]?.data as QuizDetailDto | null;
  if (!raw) throw notFound("Không tìm thấy bộ đố vui.");
  return { ...raw, canManage: !!(perm.rows[0] as { ok: boolean } | undefined)?.ok };
}
