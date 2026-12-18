import { api } from "@/server/http";
import { PlaceInputSchema, createLocalPlace } from "@/server/modules/local-guide";

export const POST = api({}, async (ctx) => {
  const b = await ctx.body(PlaceInputSchema);
  return ctx.db((tx) => createLocalPlace(tx, b));
});
