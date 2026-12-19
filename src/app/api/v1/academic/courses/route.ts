import { z } from "zod";
import { api, zUuid } from "@/server/http";
import { searchCourses } from "@/server/modules/academic";

const QuerySchema = z.object({
  universityId: zUuid,
  q: z.string().trim().max(100).optional().default(""),
});

/** Gợi ý môn học theo trường (autocomplete khi nhập điểm). */
export const GET = api({}, async (ctx) => {
  const url = new URL(ctx.req.url);
  const parsed = QuerySchema.safeParse({
    universityId: url.searchParams.get("universityId"),
    q: url.searchParams.get("q") ?? "",
  });
  if (!parsed.success) {
    return Response.json({ error: { code: "BAD_REQUEST", message: "Thiếu mã trường hợp lệ." } }, { status: 400 });
  }
  const items = await ctx.db((tx) => searchCourses(tx, parsed.data.universityId, parsed.data.q));
  return Response.json(items);
});
