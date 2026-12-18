import { api, uuidParam } from "@/server/http";
import { RoundPatchSchema, deleteSecretSantaRound, getSecretSantaState, updateSecretSantaRound } from "@/server/modules/secret-santa";

export const GET = api({}, (ctx) => ctx.db((tx) => getSecretSantaState(tx, uuidParam(ctx, "id"))));

export const PATCH = api({}, async (ctx) => {
  const id = uuidParam(ctx, "id");
  const b = await ctx.body(RoundPatchSchema);
  await ctx.db((tx) => updateSecretSantaRound(tx, id, b));
  return { ok: true };
});

export const DELETE = api({}, async (ctx) => {
  await ctx.db((tx) => deleteSecretSantaRound(tx, uuidParam(ctx, "id")));
  return { ok: true };
});
