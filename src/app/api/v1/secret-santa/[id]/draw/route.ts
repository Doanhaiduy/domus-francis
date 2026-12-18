import { api, uuidParam } from "@/server/http";
import { drawSecretSanta } from "@/server/modules/secret-santa";

export const POST = api({}, (ctx) => ctx.db((tx) => drawSecretSanta(tx, uuidParam(ctx, "id"))));
