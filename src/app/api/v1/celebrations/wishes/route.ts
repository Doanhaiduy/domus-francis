import { api } from "@/server/http";
import { WishInputSchema, upsertCelebrationWish } from "@/server/modules/celebrations";

export const POST = api({}, async (ctx) => {
  const b = await ctx.body(WishInputSchema);
  return ctx.db((tx) => upsertCelebrationWish(tx, b));
});
