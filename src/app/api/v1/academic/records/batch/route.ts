import { api } from "@/server/http";
import { errorMessageOf } from "@/server/modules/academic-http";
import { importOneSemester } from "@/server/modules/academic";
import { BatchImportSchema } from "@/server/modules/academic-schema";
import type { BatchImportResult, BatchImportSemesterResult } from "@/lib/types/academic";

/** Nhập hàng loạt nhiều học kỳ từ HTML cổng trường (NTU) hoặc dán bảng điểm.
 *  Mỗi học kỳ chạy trong một transaction riêng để lỗi 1 kỳ không làm hỏng các kỳ khác. */
export const POST = api({}, async (ctx) => {
  const b = await ctx.body(BatchImportSchema);
  const results: BatchImportSemesterResult[] = [];
  let created = 0;
  let updated = 0;
  let skipped = 0;
  let errors = 0;

  for (const semItem of b.semesters) {
    try {
      const r = await ctx.db((tx) => importOneSemester(tx, b, semItem));
      results.push({
        semesterId: semItem.semesterId,
        label: r.label,
        status: r.status,
        recordId: r.recordId,
        message: r.message,
      });
      if (r.status === "created") created += 1;
      else if (r.status === "updated") updated += 1;
      else skipped += 1;
    } catch (e) {
      console.error("[academic/batch]", semItem.semesterId, e);
      errors += 1;
      results.push({
        semesterId: semItem.semesterId,
        label: semItem.semesterId,
        status: "error",
        message: errorMessageOf(e),
      });
    }
  }

  return Response.json({ created, updated, skipped, errors, results } satisfies BatchImportResult, { status: 200 });
});
