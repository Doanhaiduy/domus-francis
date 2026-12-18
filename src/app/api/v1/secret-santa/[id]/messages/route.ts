import { api, uuidParam } from "@/server/http";
import { SendSantaMessageSchema, sendSecretSantaMessage } from "@/server/modules/secret-santa";

export const POST = api({}, async (ctx) => {
  const id = uuidParam(ctx, "id");
  const b = await ctx.body(SendSantaMessageSchema);
  return ctx.db((tx) => sendSecretSantaMessage(tx, id, b));
});
