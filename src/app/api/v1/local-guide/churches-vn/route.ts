import { api } from "@/server/http";
import { badRequest } from "@/server/errors";
import {
  getVnChurchDetail,
  getVnChurchMeta,
  nearbyVnChurches,
  searchVnChurches,
} from "@/server/modules/local-guide-external";

export const GET = api({}, async (ctx) => {
  const sp = ctx.req.nextUrl.searchParams;
  const mode = sp.get("mode") || "search";
  if (mode === "meta") return getVnChurchMeta();
  if (mode === "detail") {
    const url = sp.get("url") || "";
    if (!url) throw badRequest("Thiếu đường dẫn nhà thờ.");
    return getVnChurchDetail(url);
  }
  if (mode === "nearby") {
    const lat = Number(sp.get("lat"));
    const lng = Number(sp.get("lng"));
    const radiusKm = Number(sp.get("radiusKm") || "25");
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return { items: [] };
    return { items: await nearbyVnChurches({ lat, lng, radiusKm: Number.isFinite(radiusKm) ? radiusKm : 25 }) };
  }
  const q = sp.get("q") || undefined;
  const dioceseId = sp.get("dioceseId") ? Number(sp.get("dioceseId")) : undefined;
  const provinceId = sp.get("provinceId") ? Number(sp.get("provinceId")) : undefined;
  const page = sp.get("page") ? Number(sp.get("page")) : 1;
  return searchVnChurches({
    q,
    dioceseId: dioceseId && Number.isFinite(dioceseId) ? dioceseId : undefined,
    provinceId: provinceId && Number.isFinite(provinceId) ? provinceId : undefined,
    page: Number.isFinite(page) ? page : 1,
  });
});
