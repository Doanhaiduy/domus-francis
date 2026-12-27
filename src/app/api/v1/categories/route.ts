import { NextResponse } from "next/server";
import { api } from "@/server/http";
import { badRequest } from "@/server/errors";
import { createCategory, listCategories } from "@/server/modules/categories";
import { CategoryCreateSchema } from "@/server/modules/settings-schema";
import { CATEGORY_KINDS, type CategoryKind } from "@/lib/types/settings";

/** Danh mục chưa xóa; ?kind=expense lọc theo phân hệ, ?active=1 chỉ lấy danh mục đang hoạt động (cho form tạo mới). */
// Không dùng TTL cache chung server vì usage_count tính theo RLS của từng người gọi; chỉ cache phía trình duyệt từng người.
export const GET = api({}, async (ctx) => {
  const kind = ctx.query.get("kind");
  if (kind && !(CATEGORY_KINDS as readonly string[]).includes(kind)) throw badRequest("Phân hệ danh mục không hợp lệ.");
  const activeOnly = ctx.query.get("active") === "1";
  const data = await ctx.db((tx) => listCategories(tx, { kind: (kind as CategoryKind) || null, activeOnly }));
  return NextResponse.json(data, { headers: { "cache-control": "private, max-age=30" } });
});

/** Thêm danh mục (category.manage — RLS + kiểm tra trong module). */
export const POST = api({}, async (ctx) => {
  const b = await ctx.body(CategoryCreateSchema);
  return ctx.db((tx) => createCategory(tx, b));
});
