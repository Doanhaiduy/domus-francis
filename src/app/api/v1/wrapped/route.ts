import { api } from "@/server/http";
import { getLuuxaWrapped } from "@/server/modules/wrapped";

export const GET = api({}, (ctx) => {
  const raw = ctx.query.get("year");
  const year = raw && /^\d{4}$/.test(raw) ? Number(raw) : null;
  return ctx.db((tx) => getLuuxaWrapped(tx, year));
});
