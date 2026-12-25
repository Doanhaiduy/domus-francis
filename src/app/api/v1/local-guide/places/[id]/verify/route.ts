import { api, uuidParam } from "@/server/http";
import { verifyLocalPlace } from "@/server/modules/local-guide";

export const POST = api({}, async (ctx) => {
  const id = uuidParam(ctx, "id");
  return ctx.db((tx) => verifyLocalPlace(tx, id));
});
