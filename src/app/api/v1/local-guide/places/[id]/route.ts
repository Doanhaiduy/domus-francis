import { api, uuidParam } from "@/server/http";
import { PlaceInputSchema, deleteLocalPlace, updateLocalPlace } from "@/server/modules/local-guide";

export const PATCH = api({}, async (ctx) => {
  const id = uuidParam(ctx, "id");
  const b = await ctx.body(PlaceInputSchema);
  await ctx.db((tx) => updateLocalPlace(tx, id, b));
  return { ok: true };
});

export const DELETE = api({}, async (ctx) => {
  await ctx.db((tx) => deleteLocalPlace(tx, uuidParam(ctx, "id")));
  return { ok: true };
});
