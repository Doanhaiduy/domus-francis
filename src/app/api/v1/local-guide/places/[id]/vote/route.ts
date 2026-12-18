import { api, uuidParam } from "@/server/http";
import { togglePlaceVote } from "@/server/modules/local-guide";

export const POST = api({}, (ctx) => ctx.db((tx) => togglePlaceVote(tx, uuidParam(ctx, "id"))));
