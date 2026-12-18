import { api } from "@/server/http";
import { OpportunitySchema, createAlumniOpportunity, listAlumniOpportunities } from "@/server/modules/alumni";

export const GET = api({}, (ctx) => ctx.db(listAlumniOpportunities));

export const POST = api({}, async (ctx) => {
  const b = await ctx.body(OpportunitySchema);
  return ctx.db((tx) => createAlumniOpportunity(tx, b));
});
