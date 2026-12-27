import { NextResponse } from "next/server";
import { api } from "@/server/http";
import { getPublicSettings } from "@/server/modules/settings";
import { getOrLoad } from "@/server/ttl-cache";

/** Cấu hình công khai (is_public) cho mọi thành viên đã đăng nhập: tên nhà, khẩu hiệu, địa chỉ, bổn mạng, mức quỹ… */
export const GET = api({}, async (ctx) => {
  const data = await getOrLoad("settings:public", 60_000, () => ctx.db(getPublicSettings));
  return NextResponse.json(data, { headers: { "cache-control": "private, max-age=60" } });
});
