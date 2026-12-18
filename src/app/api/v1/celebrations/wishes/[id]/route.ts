import { api, uuidParam } from "@/server/http";
import { deleteCelebrationWish } from "@/server/modules/celebrations";

export const DELETE = api({}, async (ctx) => {
  await ctx.db((tx) => deleteCelebrationWish(tx, uuidParam(ctx, "id")));
  return { ok: true };
});
