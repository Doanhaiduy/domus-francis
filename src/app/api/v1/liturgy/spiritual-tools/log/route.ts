import { api } from "@/server/http";
import { SpiritualLogInputSchema, logSpiritualAction } from "@/server/modules/spiritual-tools";

export const POST = api({}, async (ctx) => {
  const b = await ctx.body(SpiritualLogInputSchema);
  return ctx.db((tx) => logSpiritualAction(tx, b));
});
