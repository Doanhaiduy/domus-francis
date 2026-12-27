import { NextResponse } from "next/server";
import { api } from "@/server/http";
import { getHouse } from "@/server/modules/house";
import { getOrLoad } from "@/server/ttl-cache";

export const GET = api({}, async (ctx) => {
  const data = await getOrLoad("house:layout", 60_000, () => ctx.db(getHouse));
  return NextResponse.json(data, { headers: { "cache-control": "private, max-age=60" } });
});
