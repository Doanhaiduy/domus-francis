import { api, uuidParam } from "@/server/http";
import { WifiInputSchema, deleteWifiNetwork, updateWifiNetwork } from "@/server/modules/local-guide";

export const PATCH = api({}, async (ctx) => {
  const id = uuidParam(ctx, "id");
  const b = await ctx.body(WifiInputSchema);
  await ctx.db((tx) => updateWifiNetwork(tx, id, b));
  return { ok: true };
});

export const DELETE = api({}, async (ctx) => {
  await ctx.db((tx) => deleteWifiNetwork(tx, uuidParam(ctx, "id")));
  return { ok: true };
});
