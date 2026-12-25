import { api } from "@/server/http";
import { PLACE_CATEGORIES, type PlaceCategory } from "@/lib/types/local-guide";
import { discoverOsmPlaces } from "@/server/modules/local-guide-external";

export const GET = api({}, async (ctx) => {
  const sp = ctx.req.nextUrl.searchParams;
  const lat = Number(sp.get("lat"));
  const lng = Number(sp.get("lng"));
  const radiusM = Number(sp.get("radiusM") || "1200");
  const rawCat = sp.get("category") || "all";
  const category = (PLACE_CATEGORIES as readonly string[]).includes(rawCat) ? (rawCat as PlaceCategory) : "all";
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return { items: [] };
  }
  const items = await discoverOsmPlaces({ lat, lng, radiusM: Number.isFinite(radiusM) ? radiusM : 1200, category });
  return { items };
});
