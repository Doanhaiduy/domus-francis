import "server-only";
import type { Tx } from "../db";
import { forbidden } from "../errors";
import type { WrappedDto } from "@/lib/types/community-fun";

export async function getLuuxaWrapped(tx: Tx, year?: number | null): Promise<WrappedDto> {
  const y = year && Number.isInteger(year) && year >= 2020 && year <= 2100 ? year : null;
  const r = await tx.query<{ data: WrappedDto | null }>(`SELECT app.fn_luuxa_wrapped($1) AS data`, [y]);
  const d = r.rows[0]?.data;
  if (!d) throw forbidden("Bạn cần đăng nhập để xem Lưu Xá Wrapped.");
  return d;
}
