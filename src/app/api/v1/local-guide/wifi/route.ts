import { api } from "@/server/http";
import { WifiInputSchema, createWifiNetwork } from "@/server/modules/local-guide";

export const POST = api({}, async (ctx) => {
  const b = await ctx.body(WifiInputSchema);
  return ctx.db((tx) => createWifiNetwork(tx, b));
});
