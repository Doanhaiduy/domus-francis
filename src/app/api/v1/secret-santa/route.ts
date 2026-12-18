import { api } from "@/server/http";
import { RoundCreateSchema, createSecretSantaRound, listSecretSantaRounds } from "@/server/modules/secret-santa";

export const GET = api({}, (ctx) => ctx.db(listSecretSantaRounds));

export const POST = api({}, async (ctx) => {
  const b = await ctx.body(RoundCreateSchema);
  return ctx.db((tx) => createSecretSantaRound(tx, b));
});
