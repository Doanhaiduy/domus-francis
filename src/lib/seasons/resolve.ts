// Bộ tính "đang là mùa nào" cho giao diện theo mùa — thuần TypeScript, chỉ dựa vào lịch phụng vụ + âm lịch có sẵn.
// Gọi ở MÁY CHỦ (GET /api/v1/public/season, trang Quản trị) để trình duyệt không phải tải cả bộ tính lịch phụng vụ.
//
// Thứ tự ưu tiên (cao → thấp):
//   1. Tam Nhật Vượt Qua (Thứ Năm Tuần Thánh 18:00 → Thứ Bảy Tuần Thánh 17:59): KHÓA trang nghiêm — Admin không mở được hiệu ứng/nhạc.
//   2. Cấu hình Admin: Tắt toàn bộ / Thủ công (còn hạn).
//   3. Ngày đặc biệt: Giao thừa Dương lịch (31/12 18:00 → hết 01/01), ngày Bổn mạng (org.patron_feast).
//   4. Tết: 23 tháng Chạp → mồng 4, CẮT trước ngày cử hành Lễ Tro (ashRite — Lễ Tro trùng mồng 1–3 đã dời sang mồng 4).
//      Tết rơi hẳn vào Mùa Chay (vd. 2018) ⇒ 28 tháng Chạp → mồng 3, trang trí tiết chế.
//   5. Giáng Sinh (24/12 17:00 → Chúa Giêsu chịu phép rửa) · Phục Sinh (Canh thức 18:00 → trước Hiện Xuống) · Hiện Xuống.
//   6. Tuần Thánh (Lễ Lá → Thứ Năm 17:59) · Mùa Chay · Mùa Vọng (từ 17/12: "cận Giáng Sinh").
//   7. Tháng Hoa (ngày tháng Năm ngoài Mùa Phục Sinh) · 8. Thường Niên (mặc định an toàn).
import { addDaysIso, liturgicalDay, yearAnchors, type LitColor } from "@/lib/liturgy/engine";
import { solarToLunar, tetDate } from "@/lib/liturgy/lunar";
import { DEFAULT_INTENSITY, DEFAULT_SEASON_CONFIG, INTENSITIES, SEASON_IDS, type Intensity, type PatronStyle, type SeasonConfig, type SeasonId, type SeasonSpan, type SeasonState } from "./types";

const VN_MS = 7 * 3600_000;
const pad = (n: number) => String(n).padStart(2, "0");

function vnNow(now: Date): { today: string; min: number } {
  const v = new Date(now.getTime() + VN_MS);
  return { today: v.toISOString().slice(0, 10), min: v.getUTCHours() * 60 + v.getUTCMinutes() };
}
const vnAt = (date: string, hh: number) => new Date(`${date}T${pad(hh)}:00:00+07:00`);
const diffDays = (a: string, b: string) => Math.round((Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10)) - Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10))) / 86_400_000);

/** "12-08" hoặc "8/12" ⇒ ngày trong năm y (YYYY-MM-DD); sai định dạng ⇒ null. */
export function patronDate(year: number, raw: string | null): string | null {
  if (!raw) return null;
  const s = raw.trim();
  let m = /^(\d{1,2})-(\d{1,2})$/.exec(s);
  let mm: number, dd: number;
  if (m) [mm, dd] = [+m[1], +m[2]];
  else if ((m = /^(\d{1,2})\/(\d{1,2})$/.exec(s))) [dd, mm] = [+m[1], +m[2]];
  else return null;
  if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return null;
  return `${year}-${pad(mm)}-${pad(dd)}`;
}

export function patronStyle(name: string | null): PatronStyle {
  const n = (name ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase();
  if (/\b(me|maria|duc ba|trinh nu|mary)\b/.test(n)) return "marian";
  if (/phanxic|francis|assisi/.test(n)) return "franciscan";
  return "generic";
}

interface TetWindow { start: string; eve: string; tet: string; end: string; restrained: boolean }
const tetCache = new Map<number, TetWindow | null>();
/** Khoảng trang trí Tết của năm dương y (Tết luôn rơi 21/01–20/02). */
export function tetWindow(y: number): TetWindow | null {
  if (tetCache.has(y)) return tetCache.get(y)!;
  const tet = tetDate(y);
  let out: TetWindow | null = null;
  if (tet) {
    let start = addDaysIso(tet, -7);
    for (let k = 6; k <= 9; k++) {
      const d = addDaysIso(tet, -k);
      const l = solarToLunar(+d.slice(8, 10), +d.slice(5, 7), +d.slice(0, 4));
      if (l.month === 12 && l.day === 23) {
        start = d;
        break;
      }
    }
    const { ashRite } = yearAnchors(y);
    if (ashRite > tet) {
      let end = addDaysIso(tet, 3); // mồng 4
      if (end >= ashRite) end = addDaysIso(ashRite, -1);
      out = { start, eve: addDaysIso(tet, -1), tet, end, restrained: false };
    } else {
      // Tết rơi sau Lễ Tro: vẫn mừng Tết nhưng tiết chế, ngắn hơn
      out = { start: addDaysIso(tet, -2), eve: addDaysIso(tet, -1), tet, end: addDaysIso(tet, 2), restrained: true };
    }
  }
  tetCache.set(y, out);
  return out;
}

export interface NaturalSeason { id: SeasonId; variant: string | null; late: boolean; solemn: boolean; restrained: boolean }

/** Mùa "tự nhiên" theo lịch (chưa áp cấu hình Admin). */
export function naturalSeason(now: Date, patronFeast: string | null): NaturalSeason {
  const { today, min } = vnNow(now);
  const y = +today.slice(0, 4);
  const A = yearAnchors(y);
  const L = liturgicalDay(today);
  const base = { variant: null, late: false, solemn: false, restrained: false };
  const easter = A.easter;
  const palm = addDaysIso(easter, -7), thu = addDaysIso(easter, -3), fri = addDaysIso(easter, -2), sat = addDaysIso(easter, -1);

  // 1. Tam Nhật Vượt Qua — khóa trang nghiêm
  if ((today === thu && min >= 18 * 60) || today === fri || (today === sat && min < 18 * 60))
    return { ...base, id: "holyweek", variant: today === thu ? "thu" : today === fri ? "fri" : "sat", solemn: true };

  // 3. Ngày đặc biệt
  const md = today.slice(5);
  if ((md === "12-31" && min >= 18 * 60) || md === "01-01") return { ...base, id: "newyear" };
  if (patronDate(y, patronFeast) === today) return { ...base, id: "patron" };

  // 4. Tết
  const T = tetWindow(y);
  if (T && today >= T.start && today <= T.end) {
    const variant = today < T.eve ? "pre" : today === T.eve ? "eve" : `d${diffDays(today, T.tet) + 1}`;
    return { ...base, id: "tet", variant, restrained: T.restrained };
  }

  // 5. Giáng Sinh · Hiện Xuống · Phục Sinh
  if ((md === "12-24" && min >= 17 * 60) || L.season === "christmas") return { ...base, id: "christmas" };
  const pent = A.pentecost;
  if (today === pent || (today === addDaysIso(pent, -1) && min >= 18 * 60)) return { ...base, id: "pentecost" };
  if ((today === sat && min >= 18 * 60) || (today >= easter && today < pent)) return { ...base, id: "easter", variant: today <= addDaysIso(easter, 7) ? "octave" : null };

  // 6. Tuần Thánh (trước Tam Nhật) · Mùa Chay · Mùa Vọng
  if (today >= palm && today <= thu) return { ...base, id: "holyweek", variant: today === palm ? "palm" : today === thu ? "thu" : "week" };
  if (L.season === "lent") return { ...base, id: "lent", variant: L.week === 4 && L.isSunday ? "laetare" : null };
  if (L.season === "advent") return { ...base, id: "advent", variant: String(Math.min(4, Math.max(1, L.week ?? 1))), late: md >= "12-17" };

  // 7. Tháng Hoa
  if (today.slice(5, 7) === "05") return { ...base, id: "mary" };
  return { ...base, id: "ordinary" };
}

const LIT_HEX: Record<LitColor, string> = { white: "#efe6cf", red: "#dc2626", green: "#16a34a", violet: "#7b4bb0", rose: "#e690b8", black: "#3f3f46" };

/** Nhãn mùa phụng vụ cho chip trên thanh tiêu đề. */
export function litChip(today: string): SeasonState["lit"] {
  const L = liturgicalDay(today);
  const color = LIT_HEX[L.color] ?? "#16a34a";
  if (L.tet) return { label: `Mồng ${["", "Một", "Hai", "Ba"][L.tet]} Tết ${L.lunar.yearName}`, short: "Tết", color };
  const season = L.seasonLabel;
  const short = season.replace(/^Mùa Thường Niên$/, "Thường Niên");
  if (!L.weekLabel) return { label: season, short, color };
  const label = /Mùa|Thường Niên|Tuần Thánh/.test(L.weekLabel) ? L.weekLabel : `${season} · ${L.weekLabel}`;
  return { label, short: L.weekLabel === "Tuần Thánh" ? "Tuần Thánh" : short, color };
}

/** Đọc cấu hình đã lưu một cách khoan dung (khóa thiếu/sai ⇒ mặc định). */
export function normalizeSeasonConfig(raw: unknown): SeasonConfig {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const isId = (v: unknown): v is SeasonId => typeof v === "string" && (SEASON_IDS as readonly string[]).includes(v);
  const isInt = (v: unknown): v is Intensity => typeof v === "string" && (INTENSITIES as readonly string[]).includes(v);
  const seasons: SeasonConfig["seasons"] = {};
  if (r.seasons && typeof r.seasons === "object")
    for (const [k, v] of Object.entries(r.seasons as Record<string, unknown>)) {
      if (!isId(k) || !v || typeof v !== "object") continue;
      const o = v as Record<string, unknown>;
      seasons[k] = {
        enabled: typeof o.enabled === "boolean" ? o.enabled : undefined,
        intensity: isInt(o.intensity) ? o.intensity : undefined,
        music: typeof o.music === "boolean" ? o.music : undefined,
        greeting: typeof o.greeting === "string" && o.greeting.trim() ? o.greeting.trim().slice(0, 200) : null,
      };
    }
  const m = r.manual as Record<string, unknown> | null | undefined;
  return {
    mode: r.mode === "manual" || r.mode === "off" ? r.mode : "auto",
    manual: m && isId(m.season) && typeof m.until === "string" && /^\d{4}-\d{2}-\d{2}$/.test(m.until) ? { season: m.season, until: m.until } : null,
    seasons,
    bgLevel: r.bgLevel === "off" || r.bgLevel === "dam" ? r.bgLevel : DEFAULT_SEASON_CONFIG.bgLevel,
    christmasFx: r.christmasFx === "snow" || r.christmasFx === "stars" ? r.christmasFx : DEFAULT_SEASON_CONFIG.christmasFx,
    fxScope: r.fxScope === "emotional" ? "emotional" : "all",
    showOnPublic: r.showOnPublic !== false,
    showOnLogin: r.showOnLogin !== false,
  };
}

/** Biến thể mặc định khi Admin chọn THỦ CÔNG một mùa (không đúng ngày của mùa đó). */
function manualVariant(id: SeasonId, nat: NaturalSeason): string | null {
  if (nat.id === id) return nat.variant;
  return ({ advent: "4", tet: "d1", holyweek: "palm", easter: "octave" } as Partial<Record<SeasonId, string>>)[id] ?? null;
}

const RANK: Record<Intensity, number> = { off: 0, nhe: 1, vua: 2, nhieu: 3 };

export interface SeasonInputs { config: unknown; patronFeast: string | null; patronName: string | null }

export function resolveSeason(now: Date, input: SeasonInputs): SeasonState {
  const cfg = normalizeSeasonConfig(input.config);
  const { today } = vnNow(now);
  const nat = naturalSeason(now, input.patronFeast);
  let { id, variant } = nat;
  let restrained = nat.restrained;

  if (!nat.solemn) {
    if (cfg.mode === "off") [id, variant] = ["ordinary", null];
    else if (cfg.mode === "manual" && cfg.manual && cfg.manual.until >= today) {
      id = cfg.manual.season;
      variant = manualVariant(id, nat);
      restrained = false;
    }
  }
  const ov = cfg.seasons[id] ?? {};
  if (id !== "ordinary" && ov.enabled === false) [id, variant] = ["ordinary", null];

  let intensity: Intensity = id === "ordinary" ? "off" : (cfg.seasons[id]?.intensity ?? DEFAULT_INTENSITY[id]);
  // Phục Sinh: Tuần Bát Nhật rực rỡ nhất, sau đó tự hạ xuống "Nhẹ" (trừ khi Admin đã chọn mức riêng)
  if (id === "easter" && variant !== "octave" && !cfg.seasons.easter?.intensity && RANK[intensity] > RANK.nhe) intensity = "nhe";
  if (restrained && RANK[intensity] > RANK.nhe) intensity = "nhe";
  if (nat.solemn || id === "holyweek") intensity = "off";

  // Hết hiệu lực ở mốc gần nhất (17:00, 18:00 hoặc nửa đêm giờ VN) — đủ cho mọi ranh giới của bộ tính
  const cand = [vnAt(today, 17), vnAt(today, 18), vnAt(addDaysIso(today, 1), 0)].filter((d) => d.getTime() > now.getTime());
  const endsAt = new Date(Math.min(...cand.map((d) => d.getTime()))).toISOString();

  const y = +today.slice(0, 4);
  let countdown: SeasonState["countdown"] = null;
  if (id === "advent") countdown = { days: Math.max(0, diffDays(`${y}-12-24`, today)), to: "christmas" };
  else if (id === "lent" || (id === "holyweek" && !nat.solemn)) countdown = { days: Math.max(0, diffDays(yearAnchors(y).easter, today)), to: "easter" };
  else if (id === "tet" && (variant === "pre" || variant === "eve")) {
    const T = tetWindow(y);
    if (T) countdown = { days: Math.max(0, diffDays(T.tet, today)), to: "tet" };
  }

  return {
    id,
    variant,
    countdown,
    late: id === "advent" && nat.id === "advent" ? nat.late : false,
    today,
    endsAt,
    solemn: nat.solemn,
    restrained,
    intensity,
    christmasFx: cfg.christmasFx,
    bgLevel: cfg.bgLevel,
    fxScope: cfg.fxScope,
    showOnPublic: cfg.showOnPublic,
    showOnLogin: cfg.showOnLogin,
    greeting: cfg.seasons[id]?.greeting ?? null,
    music: null,
    lit: litChip(today),
    patron: { name: input.patronName, feast: input.patronFeast, style: patronStyle(input.patronName) },
    mode: cfg.mode,
  };
}

/** Dải lịch cho trang Quản trị: mùa tự nhiên mỗi ngày (lúc 12:00) từ `from`, gộp các ngày liền nhau cùng mùa. */
export function seasonTimeline(from: string, days: number, patronFeast: string | null): SeasonSpan[] {
  const out: SeasonSpan[] = [];
  for (let i = 0; i < days; i++) {
    const d = addDaysIso(from, i);
    const id = naturalSeason(vnAt(d, 12), patronFeast).id;
    const last = out[out.length - 1];
    if (last && last.id === id) last.to = d;
    else out.push({ id, from: d, to: d });
  }
  return out;
}
