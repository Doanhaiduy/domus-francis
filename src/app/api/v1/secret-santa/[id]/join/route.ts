import { api, uuidParam } from "@/server/http";
import { JoinRoundSchema, joinSecretSanta, leaveSecretSanta } from "@/server/modules/secret-santa";

export const POST = api({}, async (ctx) => {
  const id = uuidParam(ctx, "id");
  const b = await ctx.body(JoinRoundSchema);
  await ctx.db((tx) => joinSecretSanta(tx, id, b));
  return { ok: true };
});

export const DELETE = api({}, async (ctx) => {
  await ctx.db((tx) => leaveSecretSanta(tx, uuidParam(ctx, "id")));
  return { ok: true };
});
