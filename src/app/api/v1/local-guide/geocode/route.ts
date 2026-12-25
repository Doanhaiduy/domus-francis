import { api } from "@/server/http";
import { geocodeNhaTrang } from "@/server/modules/local-guide-external";

export const GET = api({}, async (ctx) => {
  const q = ctx.req.nextUrl.searchParams.get("q") || "";
  const items = await geocodeNhaTrang(q);
  return { items };
});
