import { api } from "@/server/http";
import { getCelebrations } from "@/server/modules/celebrations";

export const GET = api({}, (ctx) => ctx.db(getCelebrations));
