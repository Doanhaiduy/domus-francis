import { api } from "@/server/http";
import { getLocalGuide } from "@/server/modules/local-guide";

export const GET = api({}, (ctx) => ctx.db(getLocalGuide));
