import { api } from "@/server/http";
import { getRoutePreview } from "@/server/modules/local-guide-external";

export const GET = api({}, async (ctx) => {
  const sp = ctx.req.nextUrl.searchParams;
  const lat = Number(sp.get("lat"));
  const lng = Number(sp.get("lng"));
  const profile = sp.get("profile") === "foot" ? "foot" : "driving";
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return { profile, distanceM: 0, durationMin: 0, coords: [], fallback: true };
  }
  return getRoutePreview(lat, lng, profile);
});
