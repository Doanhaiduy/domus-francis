import { api } from "@/server/http";
import { DailyStatusInputSchema, clearMyDailyStatus, getMyDailyStatus, setMyDailyStatus } from "@/server/modules/daily-status";

export const GET = api({}, (ctx) => ctx.db(getMyDailyStatus));

export const PUT = api({}, async (ctx) => {
  const b = await ctx.body(DailyStatusInputSchema);
  return ctx.db((tx) => setMyDailyStatus(tx, b));
});

export const DELETE = api({}, async (ctx) => {
  await ctx.db(clearMyDailyStatus);
  return { ok: true };
});
