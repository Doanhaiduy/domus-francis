import { api } from "@/server/http";
import { QuizCreateSchema, createQuiz, listQuizzes } from "@/server/modules/quiz";

export const GET = api({}, (ctx) => ctx.db(listQuizzes));

export const POST = api({}, async (ctx) => {
  const b = await ctx.body(QuizCreateSchema);
  return ctx.db((tx) => createQuiz(tx, b));
});
