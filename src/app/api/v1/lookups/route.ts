import { NextResponse } from "next/server";
import { api } from "@/server/http";
import { batch } from "@/server/db";
import { getOrLoad } from "@/server/ttl-cache";
import type { LookupDto } from "@/lib/types/members";

export const GET = api({}, async (ctx) => {
  const data = await getOrLoad<LookupDto>("lookups", 5 * 60_000, () =>
    ctx.db(async (tx) => {
      const [unis, dios] = await batch(tx, [
        ["SELECT id, code, name FROM universities WHERE deleted_at IS NULL ORDER BY name"],
        ["SELECT id, code, name FROM dioceses ORDER BY sort_order"],
      ]);
      return {
        universities: unis.rows as LookupDto["universities"],
        dioceses: dios.rows as LookupDto["dioceses"],
      };
    })
  );
  return NextResponse.json(data, { headers: { "cache-control": "private, max-age=300" } });
});
