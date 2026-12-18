import { api, uuidParam } from "@/server/http";
import { QuizPatchSchema, deleteQuiz, getQuizDetail, updateQuiz } from "@/server/modules/quiz";

export const GET = api({}, (ctx) => ctx.db((tx) => getQuizDetail(tx, uuidParam(ctx, "id"))));

export const PATCH = api({}, async (ctx) => {
  const id = uuidParam(ctx, "id");
  const b = await ctx.body(QuizPatchSchema);
  await ctx.db((tx) => updateQuiz(tx, id, b));
  return { ok: true };
});

export const DELETE = api({}, async (ctx) => {
  await ctx.db((tx) => deleteQuiz(tx, uuidParam(ctx, "id")));
  return { ok: true };
});
