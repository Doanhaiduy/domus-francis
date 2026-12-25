// Trợ lý tìm giờ lễ thông minh (Smart Mass Finder) — gắn trực tiếp Lịch Phụng Vụ Việt Nam (src/lib/liturgy/engine.ts).
import { addDaysIso, liturgicalDay, type LitDay } from "@/lib/liturgy/engine";
import { distanceFromDorm, estimateTravelMinutes, stripDiacritics } from "@/lib/local-guide-geo";
import type { LocalGuidePlaceDto, MassScheduleDto, MassSlot } from "@/lib/types/local-guide";

export type MassSlotFilter = "all" | "soon" | "early" | "morning" | "afternoon" | "evening";

export interface ResolvedMassSlot extends MassSlot {
  minutes: number;
  /** Nhãn nhóm nguồn giờ lễ: "sunday" | "saturday" | "weekday" | "special" */
  source: "sunday" | "saturday" | "weekday" | "special";
}

export interface MassRecommendation {
  place: LocalGuidePlaceDto;
  slot: ResolvedMassSlot;
  distanceM: number | null;
  travelMin: number;
  /** Số phút còn lại tính từ mốc `refMinutes` */
  minutesUntil: number;
  /** Điểm ưu tiên càng thấp càng tốt */
  score: number;
}

export interface MassTimelineEntry {
  time: string;
  minutes: number;
  items: {
    place: LocalGuidePlaceDto;
    slot: ResolvedMassSlot;
    distanceM: number | null;
    travelMin: number;
  }[];
}

/** Ngày hôm nay theo giờ Việt Nam (YYYY-MM-DD) */
export function vnTodayIso(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());
}

/** Giờ hiện tại theo giờ Việt Nam (số phút tính từ 00:00) */
export function vnNowMinutes(): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date());
  const h = Number(parts.find((p) => p.type === "hour")?.value ?? 0) % 24;
  const m = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  return h * 60 + m;
}

export function timeToMinutes(t: string): number | null {
  const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(t.trim());
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

export function minutesToTime(mins: number): string {
  const clamped = ((Math.round(mins) % 1440) + 1440) % 1440;
  const h = String(Math.floor(clamped / 60)).padStart(2, "0");
  const m = String(clamped % 60).padStart(2, "0");
  return `${h}:${m}`;
}

export function formatCountdown(mins: number): string {
  if (mins < 0) return "Đã qua";
  if (mins < 60) return `Còn ${mins} phút`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m > 0 ? `Còn ${h}g${String(m).padStart(2, "0")}` : `Còn ${h} giờ`;
}

/** Chúa Nhật tiếp theo (kể cả hôm nay nếu hôm nay là CN) */
export function nextSundayIso(fromIso: string): string {
  const d = liturgicalDay(fromIso);
  if (d.weekday === 0) return fromIso;
  return addDaysIso(fromIso, 7 - d.weekday);
}

/** Tìm dịp lễ nổi bật gần nhất (Lễ trọng, Lễ buộc, Tết, Tam Nhật) trong 45 ngày tới */
export function nextHighlightLitDay(fromIso: string): LitDay | null {
  for (let i = 0; i <= 45; i++) {
    const iso = addDaysIso(fromIso, i);
    const d = liturgicalDay(iso);
    if (d.isSolemnity || d.isObligation || d.tet > 0 || d.rank === "triduum") {
      if (d.weekday === 0 && !d.isObligation && d.tet === 0 && d.season === "ordinary") continue;
      return d;
    }
  }
  return null;
}

/** Dự phòng: phân tích nhanh giờ lễ từ chuỗi `hoursNote` nếu nhà thờ chưa có `massSchedule` JSONB */
function parseFallbackSchedule(hoursNote: string | null): MassScheduleDto {
  const empty: MassScheduleDto = { weekday: [], saturday: [], sunday: [] };
  if (!hoursNote) return empty;
  const extractTimes = (seg: string): MassSlot[] => {
    const seen = new Set<string>();
    const out: MassSlot[] = [];
    for (const m of seg.matchAll(/(\d{1,2})[:hg](\d{2})/gi)) {
      const hh = Number(m[1]);
      const mm = Number(m[2]);
      if (hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59) {
        const key = `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
        if (!seen.has(key)) {
          seen.add(key);
          out.push({ time: key });
        }
      }
    }
    return out;
  };
  const parts = hoursNote.split("·").map((s) => s.trim());
  for (const part of parts) {
    const low = stripDiacritics(part);
    const times = extractTimes(part);
    if (times.length === 0) continue;
    if (low.includes("chua nhat") || low.includes("cn:")) {
      empty.sunday.push(...times);
    } else if (low.includes("thu bay") || low.includes("t7")) {
      const vigil = low.includes("thay");
      empty.saturday.push(...times.map((t) => (vigil && t.time >= "15:00" ? { ...t, vigil: true, note: "Thay Chúa Nhật" } : t)));
    } else {
      empty.weekday.push(...times);
    }
  }
  if (empty.saturday.length === 0) empty.saturday = [...empty.weekday];
  return empty;
}

/** Kiểm tra xem ngày YYYY-MM-DD có nằm trong khoảng dateFrom..dateTo (dạng MM-DD) hay không */
function matchesMmDdRange(isoDate: string, from?: string, to?: string): boolean {
  if (!from) return false;
  const mmdd = isoDate.slice(5, 10);
  const end = to || from;
  if (from <= end) return mmdd >= from && mmdd <= end;
  return mmdd >= from || mmdd <= end;
}

/** Kiểm tra ghi chú ngày trong tuần kiểu "T2, T5" hoặc "T3, T4, T6" */
function slotAppliesToWeekday(slot: MassSlot, weekday: number): boolean {
  if (!slot.note) return true;
  const norm = stripDiacritics(slot.note).toUpperCase();
  const hasDayMarker = /\bT[2-7]\b|\bCN\b/.test(norm);
  if (!hasDayMarker) return true;
  const marker = weekday === 0 ? "CN" : `T${weekday + 1}`;
  return new RegExp(`\\b${marker}\\b`).test(norm);
}

/** Lấy danh sách suất lễ áp dụng cho 1 nhà thờ trong 1 ngày cụ thể */
export function resolveMassSlotsForDate(
  schedule: MassScheduleDto | null | undefined,
  hoursNote: string | null,
  isoDate: string
): { slots: ResolvedMassSlot[]; specialTitle: string | null; isHolidayFallback: boolean } {
  const lit = liturgicalDay(isoDate);
  const sched = schedule && (schedule.weekday.length > 0 || schedule.saturday.length > 0 || schedule.sunday.length > 0)
    ? schedule
    : parseFallbackSchedule(hoursNote);

  let specialTitle: string | null = null;
  const specialMatch = (sched.specials ?? []).find((s) => matchesMmDdRange(isoDate, s.dateFrom, s.dateTo));
  if (specialMatch) specialTitle = specialMatch.title;

  let base: MassSlot[] = [];
  let source: ResolvedMassSlot["source"] = "weekday";
  let isHolidayFallback = false;

  if (lit.isSunday || lit.isObligation || lit.isSolemnity || lit.tet > 0) {
    base = sched.sunday.length > 0 ? sched.sunday : sched.weekday;
    source = "sunday";
    if (!lit.isSunday) isHolidayFallback = true;
  } else if (lit.weekday === 6) {
    base = sched.saturday.length > 0 ? sched.saturday : sched.weekday;
    source = "saturday";
  } else {
    base = sched.weekday;
    source = "weekday";
  }

  const slots: ResolvedMassSlot[] = base
    .filter((s) => source === "sunday" || slotAppliesToWeekday(s, lit.weekday))
    .map((s) => ({ ...s, minutes: timeToMinutes(s.time) ?? -1, source }))
    .filter((s) => s.minutes >= 0)
    .sort((a, b) => a.minutes - b.minutes);

  return { slots, specialTitle, isHolidayFallback };
}

export interface MassFilterOptions {
  isoDate: string;
  slotFilter: MassSlotFilter;
  /** "Tôi rảnh từ HH:MM" (số phút từ 00:00) */
  freeAfterMinutes: number | null;
  vigilOnly: boolean;
  englishOnly: boolean;
  maxDistanceM: number | null;
  nowMinutes: number;
  isToday: boolean;
}

function slotMatchesFilter(slot: ResolvedMassSlot, filter: MassSlotFilter, refMinutes: number): boolean {
  if (filter === "all") return true;
  if (filter === "soon") return slot.minutes >= refMinutes && slot.minutes <= refMinutes + 150;
  if (filter === "early") return slot.minutes < 6 * 60;
  if (filter === "morning") return slot.minutes >= 6 * 60 && slot.minutes < 11 * 60 + 30;
  if (filter === "afternoon") return slot.minutes >= 14 * 60 && slot.minutes < 18 * 60;
  if (filter === "evening") return slot.minutes >= 18 * 60;
  return true;
}

/** Tính danh sách gợi ý suất lễ phù hợp nhất, có tính thời gian di chuyển xe máy từ Lưu Xá */
export function recommendMasses(places: LocalGuidePlaceDto[], opts: MassFilterOptions): MassRecommendation[] {
  const refMinutes = opts.freeAfterMinutes ?? (opts.isToday ? opts.nowMinutes : 0);
  const recs: MassRecommendation[] = [];

  for (const place of places) {
    if (place.category !== "church") continue;
    const distanceM = distanceFromDorm(place.lat, place.lng);
    if (opts.maxDistanceM != null && (distanceM == null || distanceM > opts.maxDistanceM)) continue;

    const travelMin = distanceM != null ? (distanceM <= 750 ? estimateTravelMinutes(distanceM, "walk") : estimateTravelMinutes(distanceM, "bike")) : 10;
    const { slots } = resolveMassSlotsForDate(place.massSchedule, place.hoursNote, opts.isoDate);

    for (const slot of slots) {
      if (opts.vigilOnly && !slot.vigil) continue;
      if (opts.englishOnly && slot.lang !== "en" && !stripDiacritics(slot.note ?? "").includes("tieng anh")) continue;
      if (!slotMatchesFilter(slot, opts.slotFilter, refMinutes)) continue;

      const earliestArrival = refMinutes + travelMin;
      const checkTime = opts.freeAfterMinutes != null || opts.isToday;
      if (checkTime && slot.minutes < earliestArrival) continue;

      const waitMin = slot.minutes - refMinutes;
      const distKm = (distanceM ?? 3500) / 1000;
      const score = waitMin * 1.0 + distKm * 12;

      recs.push({ place, slot, distanceM, travelMin, minutesUntil: waitMin, score });
    }
  }

  return recs.sort((a, b) => a.score - b.score || a.slot.minutes - b.slot.minutes);
}

/** Gom toàn bộ suất lễ trong ngày thành dòng thời gian tăng dần theo giờ HH:MM */
export function buildMassTimeline(
  places: LocalGuidePlaceDto[],
  isoDate: string,
  opts?: Pick<MassFilterOptions, "vigilOnly" | "englishOnly" | "maxDistanceM">
): MassTimelineEntry[] {
  const map = new Map<string, MassTimelineEntry>();
  for (const place of places) {
    if (place.category !== "church") continue;
    const distanceM = distanceFromDorm(place.lat, place.lng);
    if (opts?.maxDistanceM != null && (distanceM == null || distanceM > opts.maxDistanceM)) continue;
    const travelMin = distanceM != null ? (distanceM <= 750 ? estimateTravelMinutes(distanceM, "walk") : estimateTravelMinutes(distanceM, "bike")) : 10;
    const { slots } = resolveMassSlotsForDate(place.massSchedule, place.hoursNote, isoDate);
    for (const slot of slots) {
      if (opts?.vigilOnly && !slot.vigil) continue;
      if (opts?.englishOnly && slot.lang !== "en" && !stripDiacritics(slot.note ?? "").includes("tieng anh")) continue;
      let entry = map.get(slot.time);
      if (!entry) {
        entry = { time: slot.time, minutes: slot.minutes, items: [] };
        map.set(slot.time, entry);
      }
      entry.items.push({ place, slot, distanceM, travelMin });
    }
  }
  return Array.from(map.values())
    .sort((a, b) => a.minutes - b.minutes)
    .map((e) => ({
      ...e,
      items: e.items.sort((a, b) => (a.distanceM ?? 99999) - (b.distanceM ?? 99999)),
    }));
}
