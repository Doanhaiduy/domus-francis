import { api } from "@/server/http";
import { getSpiritualToolsOverview } from "@/server/modules/spiritual-tools";

export const GET = api({}, (ctx) => ctx.db(getSpiritualToolsOverview));
