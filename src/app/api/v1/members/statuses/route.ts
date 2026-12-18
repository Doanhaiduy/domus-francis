import { api } from "@/server/http";
import { listMemberDailyStatuses } from "@/server/modules/daily-status";

export const GET = api({}, (ctx) => ctx.db(listMemberDailyStatuses));
