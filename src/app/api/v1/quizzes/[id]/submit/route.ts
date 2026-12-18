import { api, uuidParam } from "@/server/http";
import { QuizSubmitSchema, submitQuiz } from "@/server/modules/quiz";

export const POST = api({}, async (ctx) => {
  const id = uuidParam(ctx, "id");
  const b = await ctx.body(QuizSubmitSchema);
  return ctx.db((tx) => submitQuiz(tx, id, b));
});
