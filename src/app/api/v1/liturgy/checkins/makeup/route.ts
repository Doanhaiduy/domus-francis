import { api } from "@/server/http";
import { MakeupCheckinSchema, makeupCheckins } from "@/server/modules/liturgy-calendar";

/** POST /api/v1/liturgy/checkins/makeup — Admin / Trưởng nhà check-in bù các tuần trước cho thành viên. */
export const POST = api({}, async (ctx) => {
  const b = await ctx.body(MakeupCheckinSchema);
  const res = await ctx.db((tx) => makeupCheckins(tx, b));
  return Response.json(res, { status: 200 });
});
