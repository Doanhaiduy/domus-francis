import "server-only";
// Proxy có cache TTL + allow-list SSRF chặt chẽ cho:
//   1. Bóc tọa độ link Google Maps rút gọn (maps.app.goo.gl)
//   2. Quét thêm địa điểm quanh vùng bản đồ từ OpenStreetMap Overpass API
//   3. Tìm kiếm địa điểm / đường phố toàn Nha Trang (Photon Komoot)
//   4. Ước lượng tuyến đường thực tế từ Lưu Xá (OSRM, fallback đường thẳng)
//   5. Nhà thờ & Giờ lễ toàn quốc (4.192+ nhà thờ qua giothanhle.net)
import { DORM_COORDS, estimateTravelMinutes, extractCoordsFromUrl, haversineMeters } from "@/lib/local-guide-geo";
import { badRequest } from "../errors";
import type {
  DiscoverPlaceDto,
  GeocodeResultDto,
  MassScheduleDto,
  MassSlot,
  PlaceCategory,
  RoutePreviewDto,
  SpecialMassItem,
  VnChurchDetailDto,
  VnChurchMetaDto,
  VnChurchSummaryDto,
} from "@/lib/types/local-guide";

const UA = "LuuXaPhanxico/1.21 (Student Community Guide)";

// ---------------------------------------------------------------------
// Bộ đệm bộ nhớ đơn giản có TTL
// ---------------------------------------------------------------------
const cache = new Map<string, { expires: number; data: unknown }>();
function getCache<T>(key: string): T | null {
  const hit = cache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expires) {
    cache.delete(key);
    return null;
  }
  return hit.data as T;
}
function setCache(key: string, data: unknown, ttlMs: number) {
  if (cache.size > 400) {
    const firstKey = cache.keys().next().value;
    if (firstKey) cache.delete(firstKey);
  }
  cache.set(key, { expires: Date.now() + ttlMs, data });
}

function decodeHtml(s: string): string {
  return s
    .replace(/&#8211;|&ndash;/g, "–")
    .replace(/&#8212;|&mdash;/g, "—")
    .replace(/&#8217;/g, "’")
    .replace(/&#8220;|&#8221;/g, '"')
    .replace(/&#038;|&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

// ---------------------------------------------------------------------
// 1. Giải mã link Google Maps rút gọn (chống SSRF bằng allow-list domain)
// ---------------------------------------------------------------------
const ALLOWED_MAPS_HOSTS = new Set(["maps.app.goo.gl", "goo.gl", "google.com", "www.google.com", "maps.google.com"]);

function assertGoogleMapsUrl(raw: string): URL {
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    throw badRequest("Liên kết Google Maps không hợp lệ.");
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") {
    throw badRequest("Liên kết phải bắt đầu bằng http:// hoặc https://");
  }
  if (!ALLOWED_MAPS_HOSTS.has(u.hostname.toLowerCase())) {
    throw badRequest("Chỉ hỗ trợ liên kết từ Google Maps (maps.app.goo.gl / google.com/maps).");
  }
  return u;
}

export async function resolveGoogleMapsLink(rawUrl: string): Promise<{ lat: number; lng: number; resolvedUrl: string }> {
  const direct = extractCoordsFromUrl(rawUrl);
  if (direct) return { ...direct, resolvedUrl: rawUrl };

  let current = assertGoogleMapsUrl(rawUrl);
  for (let i = 0; i < 6; i++) {
    const res = await fetch(current.toString(), {
      method: "GET",
      redirect: "manual",
      headers: { "User-Agent": UA },
      signal: AbortSignal.timeout(5000),
    });
    const loc = res.headers.get("location");
    if (!loc) {
      const html = await res.text().catch(() => "");
      const inBody = extractCoordsFromUrl(html);
      if (inBody) return { ...inBody, resolvedUrl: current.toString() };
      break;
    }
    const nextUrl = new URL(loc, current);
    const coords = extractCoordsFromUrl(nextUrl.toString());
    if (coords) return { ...coords, resolvedUrl: nextUrl.toString() };
    if (!ALLOWED_MAPS_HOSTS.has(nextUrl.hostname.toLowerCase())) break;
    current = nextUrl;
  }
  throw badRequest("Không trích xuất được tọa độ từ liên kết này. Bạn có thể bấm thẳng lên bản đồ mini để ghim vị trí nhé.");
}

// ---------------------------------------------------------------------
// 2. Quét địa điểm quanh vùng bản đồ từ OpenStreetMap Overpass API
// ---------------------------------------------------------------------
const OVERPASS_TAGS: Record<PlaceCategory | "all", string[]> = {
  all: [
    '["amenity"~"restaurant|cafe|pharmacy|hospital|clinic|atm|bank|fuel|place_of_worship"]',
    '["shop"~"supermarket|convenience|copyshop|motorcycle_repair"]',
    '["leisure"~"fitness_centre|sports_centre|pitch"]',
  ],
  church: ['["amenity"="place_of_worship"]["religion"="christian"]'],
  food: ['["amenity"~"restaurant|cafe|fast_food"]'],
  repair: ['["shop"~"motorcycle_repair|car_repair|bicycle"]', '["craft"="electronics_repair"]'],
  print: ['["shop"~"copyshop|stationery|print"]'],
  medical: ['["amenity"~"pharmacy|hospital|clinic|doctors"]'],
  market: ['["shop"~"supermarket|convenience|marketplace"]', '["amenity"="marketplace"]'],
  sport: ['["leisure"~"fitness_centre|sports_centre|pitch|stadium"]'],
  other: ['["amenity"~"atm|bank|fuel|post_office|bus_station"]'],
};

function guessCategoryFromOsm(tags: Record<string, string>): PlaceCategory {
  if (tags.amenity === "place_of_worship") return "church";
  if (["restaurant", "cafe", "fast_food"].includes(tags.amenity ?? "")) return "food";
  if (["pharmacy", "hospital", "clinic", "doctors"].includes(tags.amenity ?? "")) return "medical";
  if (["supermarket", "convenience", "marketplace"].includes(tags.shop ?? "") || tags.amenity === "marketplace") return "market";
  if (["copyshop", "stationery", "print"].includes(tags.shop ?? "")) return "print";
  if (["motorcycle_repair", "car_repair", "bicycle"].includes(tags.shop ?? "") || tags.craft === "electronics_repair") return "repair";
  if (["fitness_centre", "sports_centre", "pitch", "stadium"].includes(tags.leisure ?? "")) return "sport";
  return "other";
}

function subtitleFromOsm(tags: Record<string, string>): string {
  const map: Record<string, string> = {
    restaurant: "Quán ăn",
    cafe: "Cà phê",
    fast_food: "Ăn nhanh",
    pharmacy: "Nhà thuốc",
    hospital: "Bệnh viện",
    clinic: "Phòng khám",
    atm: "ATM",
    bank: "Ngân hàng",
    fuel: "Cây xăng",
    place_of_worship: "Nhà thờ",
    supermarket: "Siêu thị",
    convenience: "Cửa hàng tiện lợi",
    copyshop: "Photocopy / In ấn",
    stationery: "Văn phòng phẩm",
    motorcycle_repair: "Sửa xe máy",
    fitness_centre: "Phòng Gym",
    sports_centre: "Trung tâm thể thao",
    pitch: "Sân thể thao",
    marketplace: "Chợ",
  };
  return map[tags.amenity ?? ""] || map[tags.shop ?? ""] || map[tags.leisure ?? ""] || "Địa điểm OpenStreetMap";
}

export async function discoverOsmPlaces(params: {
  lat: number;
  lng: number;
  radiusM: number;
  category: PlaceCategory | "all";
}): Promise<DiscoverPlaceDto[]> {
  const r = Math.min(Math.max(Math.round(params.radiusM), 250), 3000);
  const latKey = params.lat.toFixed(3);
  const lngKey = params.lng.toFixed(3);
  const key = `osm:${params.category}:${latKey}:${lngKey}:${r}`;
  const cached = getCache<DiscoverPlaceDto[]>(key);
  if (cached) return cached;

  const filters = OVERPASS_TAGS[params.category] ?? OVERPASS_TAGS.all;
  const lines = filters.flatMap((f) => [
    `node${f}(around:${r},${params.lat},${params.lng});`,
    `way${f}(around:${r},${params.lat},${params.lng});`,
  ]);
  const query = `[out:json][timeout:12];(\n${lines.join("\n")}\n);out center 60;`;

  const res = await fetch("https://overpass-api.de/api/interpreter", {
    method: "POST",
    body: "data=" + encodeURIComponent(query),
    headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": UA },
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) throw badRequest("OpenStreetMap đang bận, thử lại sau ít giây nhé.");

  const json = (await res.json()) as {
    elements?: { id: number; type: string; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> }[];
  };
  const seen = new Set<string>();
  const out: DiscoverPlaceDto[] = [];
  for (const el of json.elements ?? []) {
    const tags = el.tags ?? {};
    const name = tags.name?.trim();
    if (!name) continue;
    const lat = el.lat ?? el.center?.lat;
    const lng = el.lon ?? el.center?.lon;
    if (typeof lat !== "number" || typeof lng !== "number") continue;
    const dedupKey = `${name.toLowerCase()}:${lat.toFixed(3)}:${lng.toFixed(3)}`;
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);
    const addrParts = [tags["addr:housenumber"], tags["addr:street"], tags["addr:suburb"] || tags["addr:district"]].filter(Boolean);
    out.push({
      osmId: `${el.type}/${el.id}`,
      category: params.category === "all" ? guessCategoryFromOsm(tags) : params.category,
      name,
      address: addrParts.length > 0 ? addrParts.join(", ") : null,
      hoursNote: tags.opening_hours ?? null,
      phone: tags.phone || tags["contact:phone"] || null,
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
      distanceM: Math.round(haversineMeters(DORM_COORDS.lat, DORM_COORDS.lng, lat, lng)),
      subtitle: subtitleFromOsm(tags),
    });
  }
  out.sort((a, b) => a.distanceM - b.distanceM);
  const final = out.slice(0, 40);
  setCache(key, final, 30 * 60_000);
  return final;
}

// ---------------------------------------------------------------------
// 3. Tìm kiếm địa điểm / đường phố toàn Nha Trang (Photon OSM)
// ---------------------------------------------------------------------
export async function geocodeNhaTrang(q: string): Promise<GeocodeResultDto[]> {
  const clean = q.trim();
  if (clean.length < 2) return [];
  const key = `geo:${clean.toLowerCase()}`;
  const cached = getCache<GeocodeResultDto[]>(key);
  if (cached) return cached;

  let out: GeocodeResultDto[] = [];

  // 1. Ưu tiên Photon OSM (timeout 4s)
  try {
    const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(clean)}&lat=${DORM_COORDS.lat}&lon=${DORM_COORDS.lng}&bbox=108.85,11.95,109.45,12.75&limit=8`;
    const res = await fetch(url, {
      headers: { "User-Agent": UA },
      signal: AbortSignal.timeout(4000),
    });
    if (res.ok) {
      const json = (await res.json()) as {
        features?: {
          geometry: { coordinates: [number, number] };
          properties: { osm_id?: number; name?: string; housenumber?: string; street?: string; district?: string; city?: string; state?: string };
        }[];
      };
      out = (json.features ?? []).map((f, idx) => {
        const [lng, lat] = f.geometry.coordinates;
        const p = f.properties;
        const addr = [p.housenumber, p.street, p.district, p.city, p.state].filter(Boolean).join(", ");
        return {
          id: `${p.osm_id ?? idx}:${lat.toFixed(5)}`,
          name: p.name || p.street || clean,
          address: addr || "Nha Trang, Khánh Hòa",
          lat: Number(lat.toFixed(6)),
          lng: Number(lng.toFixed(6)),
          distanceM: Math.round(haversineMeters(DORM_COORDS.lat, DORM_COORDS.lng, lat, lng)),
        };
      });
    }
  } catch {
    /* Photon chậm/lỗi → chuyển sang Nominatim dự phòng */
  }

  // 2. Fallback Nominatim OSM khi Photon lỗi hoặc không có kết quả
  if (out.length === 0) {
    try {
      const nUrl = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(clean)}&viewbox=108.85,12.75,109.45,11.95&bounded=1&limit=8&accept-language=vi`;
      const nRes = await fetch(nUrl, {
        headers: { "User-Agent": UA },
        signal: AbortSignal.timeout(5000),
      });
      if (nRes.ok) {
        const rows = (await nRes.json()) as {
          place_id?: number;
          display_name?: string;
          name?: string;
          lat: string;
          lon: string;
        }[];
        out = (Array.isArray(rows) ? rows : [])
          .map((r, idx) => {
            const lat = Number(r.lat);
            const lng = Number(r.lon);
            if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
            const display = r.display_name || clean;
            return {
              id: `nom-${r.place_id ?? idx}:${lat.toFixed(5)}`,
              name: r.name?.trim() || display.split(",")[0]?.trim() || clean,
              address: display,
              lat: Number(lat.toFixed(6)),
              lng: Number(lng.toFixed(6)),
              distanceM: Math.round(haversineMeters(DORM_COORDS.lat, DORM_COORDS.lng, lat, lng)),
            };
          })
          .filter((x): x is GeocodeResultDto => x !== null);
      }
    } catch {
      /* Trả mảng rỗng nếu cả hai nguồn đều lỗi */
    }
  }

  if (out.length > 0) setCache(key, out, 30 * 60_000);
  return out;
}

// ---------------------------------------------------------------------
// 4. Tuyến đường xem trước từ Lưu Xá (OSRM công khai, lỗi tự rơi về đường thẳng)
// ---------------------------------------------------------------------
export async function getRoutePreview(lat: number, lng: number, profile: "foot" | "driving"): Promise<RoutePreviewDto> {
  const key = `route:${profile}:${lat.toFixed(5)}:${lng.toFixed(5)}`;
  const cached = getCache<RoutePreviewDto>(key);
  if (cached) return cached;

  const fallback = (): RoutePreviewDto => {
    const dist = Math.round(haversineMeters(DORM_COORDS.lat, DORM_COORDS.lng, lat, lng));
    return {
      profile,
      distanceM: dist,
      durationMin: estimateTravelMinutes(dist, profile === "foot" ? "walk" : "bike"),
      coords: [
        [DORM_COORDS.lat, DORM_COORDS.lng],
        [lat, lng],
      ],
      fallback: true,
    };
  };

  try {
    const url = `https://router.project-osrm.org/route/v1/${profile}/${DORM_COORDS.lng},${DORM_COORDS.lat};${lng},${lat}?overview=full&geometries=geojson`;
    const res = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(4500) });
    if (!res.ok) return fallback();
    const json = (await res.json()) as {
      routes?: { distance: number; duration: number; geometry: { coordinates: [number, number][] } }[];
    };
    const route = json.routes?.[0];
    if (!route?.geometry?.coordinates?.length) return fallback();
    const out: RoutePreviewDto = {
      profile,
      distanceM: Math.round(route.distance),
      durationMin: Math.max(1, Math.round(route.duration / 60)),
      coords: route.geometry.coordinates.map(([lo, la]) => [la, lo]),
      fallback: false,
    };
    setCache(key, out, 6 * 3600_000);
    return out;
  } catch {
    return fallback();
  }
}

// ---------------------------------------------------------------------
// 5. Nhà thờ & Giờ lễ toàn quốc (giothanhle.net — 4.192+ nhà thờ, 27 giáo phận)
// ---------------------------------------------------------------------
const GTL_BASE = "https://giothanhle.net";

function assertGtlUrl(rawUrl: string): URL {
  let u: URL;
  try {
    u = new URL(rawUrl);
  } catch {
    throw badRequest("Đường dẫn nhà thờ không hợp lệ.");
  }
  if (u.protocol !== "https:" || u.hostname !== "giothanhle.net" || !u.pathname.startsWith("/gio-le/")) {
    throw badRequest("Nguồn thông tin nhà thờ không được hỗ trợ.");
  }
  return u;
}

export async function getVnChurchMeta(): Promise<VnChurchMetaDto> {
  const key = "gtl:meta";
  const cached = getCache<VnChurchMetaDto>(key);
  if (cached) return cached;

  const [rootsR, provR] = await Promise.all([
    fetch(`${GTL_BASE}/wp-json/wp/v2/giao-hat?parent=0&per_page=10&_fields=id,name`, {
      headers: { "User-Agent": UA },
      signal: AbortSignal.timeout(8000),
    }),
    fetch(`${GTL_BASE}/wp-json/wp/v2/khu-vuc?parent=0&per_page=50&_fields=id,name,count`, {
      headers: { "User-Agent": UA },
      signal: AbortSignal.timeout(8000),
    }),
  ]);

  const roots = (await rootsR.json()) as { id: number; name: string }[];
  const provsRaw = (await provR.json()) as { id: number; name: string; count: number }[];

  const dioceseGroups = await Promise.all(
    (Array.isArray(roots) ? roots : []).map(async (r) => {
      const dr = await fetch(`${GTL_BASE}/wp-json/wp/v2/giao-hat?parent=${r.id}&per_page=30&_fields=id,name,count,parent`, {
        headers: { "User-Agent": UA },
        signal: AbortSignal.timeout(8000),
      });
      return (await dr.json()) as { id: number; name: string; count: number; parent: number }[];
    })
  );

  const dioceses = dioceseGroups
    .flat()
    .map((d) => ({ id: d.id, name: decodeHtml(d.name), count: d.count, parent: d.parent }))
    .sort((a, b) => a.name.localeCompare(b.name, "vi"));

  const provinces = (Array.isArray(provsRaw) ? provsRaw : [])
    .map((p) => ({ id: p.id, name: decodeHtml(p.name), count: p.count }))
    .sort((a, b) => a.name.localeCompare(b.name, "vi"));

  const totalChurches = provinces.reduce((s, p) => s + (p.count || 0), 0) || dioceses.reduce((s, d) => s + (d.count || 0), 0);
  const out: VnChurchMetaDto = { dioceses, provinces, totalChurches };
  setCache(key, out, 6 * 3600_000);
  return out;
}

export async function searchVnChurches(params: {
  q?: string;
  dioceseId?: number;
  provinceId?: number;
  page?: number;
}): Promise<{ items: VnChurchSummaryDto[]; total: number; totalPages: number }> {
  const page = Math.max(1, Math.min(200, params.page ?? 1));
  const qs = new URLSearchParams({
    per_page: "24",
    page: String(page),
    _fields: "id,title,link",
  });
  if (params.q?.trim()) qs.set("search", params.q.trim());
  if (params.dioceseId) qs.set("giao-hat", String(params.dioceseId));
  if (params.provinceId) qs.set("khu-vuc", String(params.provinceId));

  const key = `gtl:search:${qs.toString()}`;
  const cached = getCache<{ items: VnChurchSummaryDto[]; total: number; totalPages: number }>(key);
  if (cached) return cached;

  const res = await fetch(`${GTL_BASE}/wp-json/wp/v2/nha-tho?${qs.toString()}`, {
    headers: { "User-Agent": UA },
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) return { items: [], total: 0, totalPages: 0 };

  const total = Number(res.headers.get("x-wp-total") ?? 0);
  const totalPages = Number(res.headers.get("x-wp-totalpages") ?? 0);
  const rows = (await res.json()) as { id: number; title?: { rendered?: string }; link: string }[];
  const out = {
    items: (Array.isArray(rows) ? rows : []).map((r) => ({
      id: r.id,
      name: decodeHtml(r.title?.rendered ?? "Nhà thờ"),
      url: r.link,
    })),
    total,
    totalPages,
  };
  setCache(key, out, 30 * 60_000);
  return out;
}

export async function nearbyVnChurches(params: { lat: number; lng: number; radiusKm: number }): Promise<VnChurchSummaryDto[]> {
  const radius = Math.min(Math.max(Math.round(params.radiusKm), 1), 100);
  const key = `gtl:near:${params.lat.toFixed(2)}:${params.lng.toFixed(2)}:${radius}`;
  const cached = getCache<VnChurchSummaryDto[]>(key);
  if (cached) return cached;

  const url = `${GTL_BASE}/wp-json/giothanhle/v1/nha-tho-gan-toi?lat=${params.lat}&lng=${params.lng}&ban_kinh=${radius}`;
  const res = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(10000) });
  if (!res.ok) return [];
  const json = (await res.json()) as {
    nha_tho?: {
      id: number;
      ten: string;
      url: string;
      anh?: string;
      giao_phan?: string;
      giao_hat?: string;
      tinh_moi?: string;
      dc?: string;
      khoang_cach?: number;
    }[];
  };
  const out: VnChurchSummaryDto[] = (json.nha_tho ?? []).map((c) => ({
    id: c.id,
    name: decodeHtml(c.ten),
    url: c.url,
    image: c.anh ?? null,
    diocese: c.giao_phan ? decodeHtml(c.giao_phan) : null,
    deanery: c.giao_hat ? decodeHtml(c.giao_hat) : null,
    province: c.tinh_moi ? decodeHtml(c.tinh_moi) : null,
    address: c.dc ? decodeHtml(c.dc) : null,
    distanceKm: typeof c.khoang_cach === "number" ? c.khoang_cach : null,
  }));
  setCache(key, out, 30 * 60_000);
  return out;
}

function parseGtlScheduleText(text: string): { schedule: MassScheduleDto; hoursNote: string } {
  const schedule: MassScheduleDto = { weekday: [], saturday: [], sunday: [] };
  const extract = (seg: string): MassSlot[] => {
    const out: MassSlot[] = [];
    const seen = new Set<string>();
    for (const m of seg.matchAll(/(\d{1,2})[:hg](\d{2})(?:\s*\(([^)]{1,40})\))?/gi)) {
      const hh = Number(m[1]);
      const mm = Number(m[2]);
      if (hh < 0 || hh > 23 || mm < 0 || mm > 59) continue;
      const time = `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
      if (seen.has(time)) continue;
      seen.add(time);
      const note = m[3]?.trim();
      const lang = note && /tiếng anh|english/i.test(note) ? "en" : undefined;
      out.push({ time, ...(note ? { note } : {}), ...(lang ? { lang } : {}) });
    }
    return out;
  };

  const cnMatch = /Chúa nhật\s*([\s\S]*?)(?=Thứ Bảy|Ngày thường|$)/i.exec(text);
  const t7Match = /Thứ Bảy\s*([\s\S]*?)(?=Ngày thường|Chúa nhật|$)/i.exec(text);
  const ntMatch = /Ngày thường\s*([\s\S]*?)(?=Chúa nhật|Thứ Bảy|$)/i.exec(text);

  if (cnMatch && !/chờ cung cấp/i.test(cnMatch[1])) schedule.sunday = extract(cnMatch[1]);
  if (t7Match && !/chờ cung cấp/i.test(t7Match[1])) schedule.saturday = extract(t7Match[1]);
  if (ntMatch && !/chờ cung cấp/i.test(ntMatch[1])) schedule.weekday = extract(ntMatch[1]);
  if (schedule.saturday.length === 0 && schedule.weekday.length > 0) {
    schedule.saturday = [...schedule.weekday];
  }

  const parts: string[] = [];
  if (schedule.weekday.length) parts.push(`Ngày thường: ${schedule.weekday.map((s) => s.time).join(", ")}`);
  if (schedule.saturday.length && JSON.stringify(schedule.saturday) !== JSON.stringify(schedule.weekday)) {
    parts.push(`Thứ Bảy: ${schedule.saturday.map((s) => s.time).join(", ")}`);
  }
  if (schedule.sunday.length) parts.push(`Chúa Nhật: ${schedule.sunday.map((s) => (s.note ? `${s.time} (${s.note})` : s.time)).join(", ")}`);

  return { schedule, hoursNote: parts.join(" · ") || text.slice(0, 240) };
}

export async function getVnChurchDetail(rawUrl: string): Promise<VnChurchDetailDto> {
  const safeUrl = assertGtlUrl(rawUrl).toString();
  const key = `gtl:detail:${safeUrl}`;
  const cached = getCache<VnChurchDetailDto>(key);
  if (cached) return cached;

  const res = await fetch(safeUrl, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw badRequest("Không tải được chi tiết nhà thờ lúc này.");
  const html = await res.text();

  let lat: number | null = null;
  let lng: number | null = null;
  let address: string | null = null;
  let phone: string | null = null;
  let name = "Nhà thờ";

  for (const m of html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) {
    try {
      const parsed = JSON.parse(m[1]);
      const graph = parsed["@graph"] || [parsed];
      for (const node of graph) {
        if (node["@type"] === "Church" || node.geo) {
          if (node.geo?.latitude != null && node.geo?.longitude != null) {
            lat = Number(Number(node.geo.latitude).toFixed(6));
            lng = Number(Number(node.geo.longitude).toFixed(6));
          }
          if (node.address?.streetAddress) address = decodeHtml(String(node.address.streetAddress));
          if (node.telephone) phone = decodeHtml(String(node.telephone));
          if (node.name) name = decodeHtml(String(node.name));
        }
      }
    } catch {
      /* bỏ qua block JSON-LD lỗi */
    }
  }

  const body = html.slice(html.indexOf("<main") >= 0 ? html.indexOf("<main") : 0);
  const rawSections: { cls: string; text: string }[] = [];
  let schedule: MassScheduleDto | null = null;
  let hoursNote: string | null = null;
  const specials: SpecialMassItem[] = [];

  for (const m of body.matchAll(/<section[^>]*class="([^"]*gio-le[^"]*)"[^>]*>([\s\S]*?)<\/section>/g)) {
    const cls = m[1];
    const text = decodeHtml(m[2].replace(/<[^>]+>/g, " "));
    rawSections.push({ cls, text });
    if (cls.includes("bang-gio-le")) {
      const parsed = parseGtlScheduleText(text);
      schedule = parsed.schedule;
      hoursNote = parsed.hoursNote;
    } else if (cls.includes("gio-le-dac-biet")) {
      const titleMatch = /<h3[^>]*>([\s\S]*?)<\/h3>/i.exec(m[2]);
      const title = titleMatch ? decodeHtml(titleMatch[1].replace(/<[^>]+>/g, "")) : "Dịp lễ đặc biệt";
      const lines = m[2]
        .replace(/<h3[^>]*>[\s\S]*?<\/h3>/gi, "")
        .split(/<\/p>|<br\s*\/?>/i)
        .map((s) => decodeHtml(s.replace(/<[^>]+>/g, "")))
        .filter(Boolean);
      if (lines.length > 0) specials.push({ title, entries: lines.slice(0, 12) });
    }
  }

  if (schedule && specials.length > 0) schedule.specials = specials;

  const out: VnChurchDetailDto = { name, url: safeUrl, address, phone, lat, lng, massSchedule: schedule, hoursNote, rawSections };
  setCache(key, out, 6 * 3600_000);
  return out;
}
