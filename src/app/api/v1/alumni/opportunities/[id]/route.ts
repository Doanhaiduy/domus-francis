import { api, uuidParam } from "@/server/http";
import { OpportunitySchema, deleteAlumniOpportunity, updateAlumniOpportunity } from "@/server/modules/alumni";

export const PATCH = api({}, async (ctx) => {
  const id = uuidParam(ctx, "id");
  const b = await ctx.body(OpportunitySchema);
  await ctx.db((tx) => updateAlumniOpportunity(tx, id, b));
  return { ok: true };
});

export const DELETE = api({}, async (ctx) => {
  await ctx.db((tx) => deleteAlumniOpportunity(tx, uuidParam(ctx, "id")));
  return { ok: true };
});
