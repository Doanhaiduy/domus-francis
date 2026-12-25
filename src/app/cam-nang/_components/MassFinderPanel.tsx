"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Calendar,
  Clock,
  ExternalLink,
  Globe2,
  Loader2,
  MapPin,
  Plus,
  Search,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useApp } from "@/lib/store";
import { errorMessage } from "@/lib/api";
import { liturgicalDay, addDaysIso } from "@/lib/liturgy/engine";
import { CustomDatePicker, CustomInput, CustomSelect, CustomTimeInput } from "@/components/ui/FormControls";
import { MobileDrawer } from "@/components/ui/MobileDrawer";
import { localGuideApi } from "@/lib/data/local-guide";
import { buildDirectionsUrl, formatDistance } from "@/lib/local-guide-geo";
import {
  buildMassTimeline,
  formatCountdown,
  nextHighlightLitDay,
  nextSundayIso,
  recommendMasses,
  timeToMinutes,
  vnNowMinutes,
  vnTodayIso,
  type MassSlotFilter,
} from "@/lib/mass-finder";
import type {
  LocalGuidePlaceDto,
  VnChurchDetailDto,
  VnChurchMetaDto,
  VnChurchSummaryDto,
} from "@/lib/types/local-guide";

const SLOT_CHIPS: { key: MassSlotFilter; label: string }[] = [
  { key: "all", label: "Tất cả giờ" },
  { key: "soon", label: "⚡ Sắp có lễ (2,5g)" },
  { key: "early", label: "🌅 Sáng sớm (<6g)" },
  { key: "morning", label: "☀️ Sáng (6g–11g30)" },
  { key: "afternoon", label: "🌆 Chiều (14g–18g)" },
  { key: "evening", label: "🌙 Tối muộn (≥18g)" },
];

export default function MassFinderPanel({
  churches,
  onSelectChurch,
  onImportVnChurch,
}: {
  churches: LocalGuidePlaceDto[];
  onSelectChurch: (p: LocalGuidePlaceDto) => void;
  onImportVnChurch: (detail: VnChurchDetailDto) => void;
}) {
  const { showToast } = useApp();
  const todayIso = useMemo(() => vnTodayIso(), []);
  const nextSunIso = useMemo(() => nextSundayIso(todayIso), [todayIso]);
  const highlightFeast = useMemo(() => nextHighlightLitDay(todayIso), [todayIso]);
  const [nowMin] = useState(() => vnNowMinutes());

  // Chế độ phạm vi: Nha Trang (mặc định) vs Toàn quốc (4.100+ nhà thờ VN)
  const [scope, setScope] = useState<"nhatrang" | "nationwide">("nhatrang");

  // Smart Mass Finder (Nha Trang)
  const [selectedDate, setSelectedDate] = useState(todayIso);
  const [slotFilter, setSlotFilter] = useState<MassSlotFilter>("all");
  const [freeAfter, setFreeAfter] = useState("");
  const [vigilOnly, setVigilOnly] = useState(false);
  const [englishOnly, setEnglishOnly] = useState(false);
  const [view, setView] = useState<"recommend" | "timeline">("recommend");

  const lit = useMemo(() => liturgicalDay(selectedDate), [selectedDate]);
  const isToday = selectedDate === todayIso;
  const freeAfterMin = useMemo(() => (freeAfter ? timeToMinutes(freeAfter) : null), [freeAfter]);

  const recs = useMemo(
    () =>
      recommendMasses(churches, {
        isoDate: selectedDate,
        slotFilter,
        freeAfterMinutes: freeAfterMin,
        vigilOnly,
        englishOnly,
        maxDistanceM: null,
        nowMinutes: nowMin,
        isToday,
      }),
    [churches, selectedDate, slotFilter, freeAfterMin, vigilOnly, englishOnly, nowMin, isToday]
  );

  const timeline = useMemo(
    () => buildMassTimeline(churches, selectedDate, { vigilOnly, englishOnly, maxDistanceM: null }),
    [churches, selectedDate, vigilOnly, englishOnly]
  );

  // Nationwide Vietnam churches state
  const [vnMeta, setVnMeta] = useState<VnChurchMetaDto | null>(null);
  const [vnQuery, setVnQuery] = useState("");
  const [vnDioceseId, setVnDioceseId] = useState<string>("");
  const [vnProvinceId, setVnProvinceId] = useState<string>("");
  const [vnItems, setVnItems] = useState<VnChurchSummaryDto[]>([]);
  const [vnTotal, setVnTotal] = useState(0);
  const [vnPage, setVnPage] = useState(1);
  const [vnTotalPages, setVnTotalPages] = useState(1);
  const [vnLoading, setVnLoading] = useState(false);
  const [vnDetail, setVnDetail] = useState<VnChurchDetailDto | null>(null);
  const [vnDetailLoading, setVnDetailLoading] = useState(false);

  useEffect(() => {
    if (scope !== "nationwide" || vnMeta) return;
    localGuideApi
      .vnChurchMeta()
      .then((m) => setVnMeta(m))
      .catch(() => showToast("error", "Không tải được danh mục Giáo phận toàn quốc."));
  }, [scope, vnMeta, showToast]);

  const runVnSearch = async (page = 1) => {
    setVnLoading(true);
    try {
      const r = await localGuideApi.vnChurchSearch({
        q: vnQuery,
        dioceseId: vnDioceseId ? Number(vnDioceseId) : null,
        provinceId: vnProvinceId ? Number(vnProvinceId) : null,
        page,
      });
      setVnItems(r.items);
      setVnTotal(r.total);
      setVnTotalPages(r.totalPages || 1);
      setVnPage(page);
    } catch (e) {
      showToast("error", errorMessage(e));
    } finally {
      setVnLoading(false);
    }
  };

  useEffect(() => {
    if (scope === "nationwide" && vnItems.length === 0 && !vnLoading) {
      void runVnSearch(1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope]);

  const openVnDetail = async (item: VnChurchSummaryDto) => {
    setVnDetailLoading(true);
    try {
      const d = await localGuideApi.vnChurchDetail(item.url);
      setVnDetail(d);
    } catch (e) {
      showToast("error", errorMessage(e));
    } finally {
      setVnDetailLoading(false);
    }
  };

  return (
    <div className="rounded-3xl bg-white border border-purple-100 p-4 sm:p-5 shadow-xs space-y-4">
      {/* Thanh đầu: chuyển đổi Nha Trang (mặc định) ↔ Toàn quốc */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-sm sm:text-base font-extrabold text-gray-900 flex items-center gap-1.5">
            <span>⛪ Trợ lý tìm giờ Thánh lễ</span>
            <span className="px-2 py-0.5 rounded-full bg-purple-50 text-primary text-[10px] font-bold">
              {scope === "nhatrang" ? `Nha Trang (${churches.length}/21)` : `Toàn quốc (${vnMeta?.totalChurches ? vnMeta.totalChurches.toLocaleString("vi-VN") : "4.192+"})`}
            </span>
          </h3>
          <p className="text-[11px] text-gray-500 mt-0.5">
            Tự động đối chiếu Lịch Phụng Vụ Việt Nam và tính thời gian di chuyển từ Lưu Xá.
          </p>
        </div>

        <div className="inline-flex p-1 rounded-xl bg-gray-100 gap-1 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setScope("nhatrang")}
            className={cn(
              "px-3 py-1.5 rounded-lg text-xs font-bold transition",
              scope === "nhatrang" ? "bg-white text-primary shadow-xs" : "text-gray-600 hover:text-gray-900"
            )}
          >
            📍 Nha Trang
          </button>
          <button
            type="button"
            onClick={() => setScope("nationwide")}
            className={cn(
              "inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold transition",
              scope === "nationwide" ? "bg-white text-primary shadow-xs" : "text-gray-600 hover:text-gray-900"
            )}
          >
            <Globe2 className="w-3.5 h-3.5" /> Toàn quốc (VN)
          </button>
        </div>
      </div>

      {scope === "nhatrang" ? (
        <div className="space-y-4">
          {/* Banner ngữ cảnh Phụng Vụ */}
          <div
            className={cn(
              "rounded-2xl border p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs",
              lit.isSolemnity || lit.isObligation || lit.tet > 0
                ? "bg-amber-50 border-amber-200 text-amber-900"
                : "bg-purple-50/70 border-purple-100 text-gray-800"
            )}
          >
            <div className="space-y-0.5 min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-primary shrink-0" />
                <span className="font-extrabold">
                  {lit.weekdayLabel} ({selectedDate.slice(8, 10)}/{selectedDate.slice(5, 7)}): {lit.title}
                </span>
                {lit.isObligation && (
                  <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[9px] font-extrabold uppercase">Lễ buộc</span>
                )}
                {lit.isSolemnity && !lit.isObligation && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-600 text-white text-[9px] font-extrabold uppercase">Lễ trọng</span>
                )}
              </div>
              <p className="text-[11px] opacity-80">
                {lit.seasonLabel}
                {lit.isSunday || lit.isObligation || lit.isSolemnity || lit.tet > 0
                  ? " · Đang ưu tiên lịch lễ Chúa Nhật / Lễ Trọng (kiểm tra thêm bảng tin giáo xứ dịp lễ lớn)."
                  : lit.weekday === 6
                    ? " · Thứ Bảy: có hiện thêm các giáo xứ có Lễ chiều thay Chúa Nhật."
                    : " · Đang lọc theo lịch lễ ngày thường."}
              </p>
            </div>
            <Link
              href="/phung-vu?tab=checkin"
              className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-purple-200 text-primary text-[11px] font-bold hover:bg-purple-50"
            >
              Check-in đi lễ →
            </Link>
          </div>

          {/* Chọn ngày nhanh + Tôi rảnh từ HH:MM */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-3 items-end">
            <div className="xl:col-span-6 flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedDate(todayIso)}
                className={cn(
                  "px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition",
                  selectedDate === todayIso ? "bg-primary text-white border-primary" : "bg-white border-gray-200 text-gray-700 hover:bg-purple-50"
                )}
              >
                Hôm nay
              </button>
              <button
                type="button"
                onClick={() => setSelectedDate(addDaysIso(todayIso, 1))}
                className={cn(
                  "px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition",
                  selectedDate === addDaysIso(todayIso, 1) ? "bg-primary text-white border-primary" : "bg-white border-gray-200 text-gray-700 hover:bg-purple-50"
                )}
              >
                Ngày mai
              </button>
              <button
                type="button"
                onClick={() => setSelectedDate(nextSunIso)}
                className={cn(
                  "px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition",
                  selectedDate === nextSunIso ? "bg-primary text-white border-primary" : "bg-white border-gray-200 text-gray-700 hover:bg-purple-50"
                )}
              >
                Chúa Nhật ({nextSunIso.slice(8, 10)}/{nextSunIso.slice(5, 7)})
              </button>
              {highlightFeast && highlightFeast.date !== todayIso && highlightFeast.date !== nextSunIso && (
                <button
                  type="button"
                  onClick={() => setSelectedDate(highlightFeast.date)}
                  className={cn(
                    "px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition",
                    selectedDate === highlightFeast.date
                      ? "bg-amber-600 text-white border-amber-600"
                      : "bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100"
                  )}
                >
                  ✨ {highlightFeast.title.slice(0, 26)} ({highlightFeast.date.slice(8, 10)}/{highlightFeast.date.slice(5, 7)})
                </button>
              )}
            </div>

            <div className="xl:col-span-3">
              <CustomDatePicker label="Ngày khác" value={selectedDate} onChange={(v) => v && setSelectedDate(v)} format="DD/MM/YYYY" />
            </div>
            <div className="xl:col-span-3">
              <CustomTimeInput label="Tôi rảnh từ giờ" value={freeAfter} onChange={setFreeAfter} placeholder="VD: 17:15" minuteStep={15} />
            </div>
          </div>

          {/* Chip khung giờ + cờ phụ + đổi chế độ xem */}
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2">
            <div className="flex gap-1.5 overflow-x-auto pb-1 custom-scroll">
              {SLOT_CHIPS.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => setSlotFilter(c.key)}
                  className={cn(
                    "px-2.5 py-1 rounded-xl text-[11px] font-bold whitespace-nowrap border transition shrink-0",
                    slotFilter === c.key ? "bg-primary text-white border-primary" : "bg-surface-container-low/70 border-transparent text-gray-700 hover:bg-purple-50"
                  )}
                >
                  {c.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setVigilOnly((v) => !v)}
                className={cn(
                  "px-2.5 py-1 rounded-xl text-[11px] font-bold whitespace-nowrap border transition shrink-0",
                  vigilOnly ? "bg-amber-600 text-white border-amber-600" : "bg-amber-50/70 border-amber-200 text-amber-800"
                )}
              >
                Thay CN (T7)
              </button>
              <button
                type="button"
                onClick={() => setEnglishOnly((v) => !v)}
                className={cn(
                  "px-2.5 py-1 rounded-xl text-[11px] font-bold whitespace-nowrap border transition shrink-0",
                  englishOnly ? "bg-sky-600 text-white border-sky-600" : "bg-sky-50/70 border-sky-200 text-sky-800"
                )}
              >
                Tiếng Anh
              </button>
              {freeAfter && (
                <button
                  type="button"
                  onClick={() => setFreeAfter("")}
                  className="px-2.5 py-1 rounded-xl text-[11px] font-bold text-rose-600 hover:bg-rose-50 shrink-0"
                >
                  Xóa mốc {freeAfter}
                </button>
              )}
            </div>

            <div className="inline-flex p-0.5 rounded-xl bg-gray-100 gap-0.5 self-start shrink-0">
              <button
                type="button"
                onClick={() => setView("recommend")}
                className={cn("px-2.5 py-1 rounded-lg text-[11px] font-bold", view === "recommend" ? "bg-white text-primary shadow-xs" : "text-gray-600")}
              >
                Gợi ý phù hợp ({recs.length})
              </button>
              <button
                type="button"
                onClick={() => setView("timeline")}
                className={cn("px-2.5 py-1 rounded-lg text-[11px] font-bold", view === "timeline" ? "bg-white text-primary shadow-xs" : "text-gray-600")}
              >
                <Clock className="w-3 h-3 inline mr-1" /> Dòng thời gian
              </button>
            </div>
          </div>

          {view === "recommend" ? (
            recs.length === 0 ? (
              <div className="rounded-2xl bg-surface-container-low/60 p-4 text-center text-xs text-gray-500">
                Không có suất lễ nào kịp giờ với bộ lọc hiện tại. Thử chọn ngày mai, xóa mốc giờ rảnh hoặc bật lọc “Tất cả giờ”.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                {recs.slice(0, 6).map((r, idx) => (
                  <div
                    key={`${r.place.id}-${r.slot.time}`}
                    className={cn(
                      "rounded-2xl border p-3.5 flex flex-col gap-2 transition cursor-pointer hover:border-primary",
                      idx === 0 ? "border-primary bg-purple-50/40" : "border-purple-100 bg-white"
                    )}
                    onClick={() => onSelectChurch(r.place)}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-baseline gap-2">
                        <span className="text-lg font-black text-primary tabular-nums">{r.slot.time}</span>
                        {idx === 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-primary text-white text-[9px] font-extrabold">GỢI Ý SỐ 1</span>
                        )}
                      </div>
                      <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md shrink-0">
                        {isToday || freeAfterMin != null ? formatCountdown(r.minutesUntil) : `~${r.travelMin}p đi`}
                      </span>
                    </div>
                    <div className="font-bold text-xs text-gray-900 leading-snug">{r.place.name}</div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-gray-500">
                      {r.distanceM != null && <span>{formatDistance(r.distanceM)} · ~{r.travelMin} phút</span>}
                      {r.slot.vigil && <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">Thay CN</span>}
                      {r.slot.note && !r.slot.vigil && <span className="px-1.5 py-0.5 rounded bg-purple-50 text-primary font-bold">{r.slot.note}</span>}
                    </div>
                    <div className="flex items-center justify-end gap-2 pt-1 mt-auto border-t border-purple-50">
                      <a
                        href={buildDirectionsUrl(r.place.lat, r.place.lng, r.place.address || r.place.name)}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-primary hover:underline"
                      >
                        Chỉ đường <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : (
            <div className="space-y-2 max-h-96 overflow-y-auto pr-1 custom-scroll">
              {timeline.length === 0 ? (
                <div className="text-xs text-gray-500 text-center py-6">Chưa có giờ lễ cho ngày này.</div>
              ) : (
                timeline.map((row) => (
                  <div key={row.time} className="flex gap-3 items-start rounded-2xl bg-surface-container-low/50 p-2.5">
                    <div className="w-14 shrink-0 text-sm font-black text-primary tabular-nums pt-0.5">{row.time}</div>
                    <div className="flex flex-wrap gap-1.5 min-w-0">
                      {row.items.map((it) => (
                        <button
                          key={`${row.time}-${it.place.id}`}
                          type="button"
                          onClick={() => onSelectChurch(it.place)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white border border-purple-100 text-[11px] font-semibold text-gray-800 hover:border-primary hover:text-primary transition"
                        >
                          <span className="truncate max-w-[200px]">{it.place.name.replace("Giáo xứ ", "Gx. ").replace("Nhà thờ ", "NT. ")}</span>
                          {it.distanceM != null && <span className="text-[10px] text-emerald-700 font-bold">({formatDistance(it.distanceM)})</span>}
                          {it.slot.vigil && <span className="text-[9px] px-1 rounded bg-amber-100 text-amber-800 font-bold">T7</span>}
                        </button>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      ) : (
        /* ================= CHẾ ĐỘ TOÀN QUỐC VIỆT NAM ================= */
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
            <div className="sm:col-span-4">
              <CustomInput
                label="Tìm tên nhà thờ / giáo xứ"
                value={vnQuery}
                onChange={(e) => setVnQuery(e.target.value)}
                placeholder="VD: Đức Bà, Kỳ Đồng, Phú Cam…"
                leftIcon={<Search className="w-4 h-4" />}
              />
            </div>
            <div className="sm:col-span-3">
              <CustomSelect
                label="Giáo phận (27)"
                value={vnDioceseId}
                onChange={setVnDioceseId}
                options={[
                  { value: "", label: "Tất cả giáo phận" },
                  ...(vnMeta?.dioceses ?? []).map((d) => ({ value: String(d.id), label: `${d.name} (${d.count})` })),
                ]}
              />
            </div>
            <div className="sm:col-span-3">
              <CustomSelect
                label="Tỉnh / Thành phố"
                value={vnProvinceId}
                onChange={setVnProvinceId}
                options={[
                  { value: "", label: "Tất cả tỉnh thành" },
                  ...(vnMeta?.provinces ?? []).map((p) => ({ value: String(p.id), label: `${p.name} (${p.count})` })),
                ]}
              />
            </div>
            <div className="sm:col-span-2">
              <button
                type="button"
                onClick={() => void runVnSearch(1)}
                disabled={vnLoading}
                className="w-full h-10 rounded-xl bg-primary hover:bg-primary-container text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
              >
                {vnLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />} Tìm
              </button>
            </div>
          </div>

          <div className="text-[11px] text-gray-500 flex items-center justify-between">
            <span>Nguồn dữ liệu trực tuyến từ <b>giothanhle.net</b> · Tìm thấy <b>{vnTotal.toLocaleString("vi-VN")}</b> nhà thờ.</span>
            <span>Trang {vnPage}/{vnTotalPages}</span>
          </div>

          {vnLoading && vnItems.length === 0 ? (
            <div className="py-8 text-center text-xs text-gray-400">
              <Loader2 className="w-4 h-4 animate-spin inline mr-1.5" /> Đang tải danh sách nhà thờ toàn quốc…
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
              {vnItems.map((it) => (
                <button
                  key={it.id}
                  type="button"
                  onClick={() => void openVnDetail(it)}
                  className="text-left rounded-2xl border border-purple-100 bg-surface-container-low/40 hover:bg-purple-50/60 hover:border-primary p-3 transition flex items-start justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-gray-900 truncate">⛪ {it.name}</div>
                    {it.address && <div className="text-[11px] text-gray-500 truncate mt-0.5">{it.address}</div>}
                    <div className="text-[10px] text-primary font-bold mt-1">Bấm xem giờ lễ &amp; tọa độ →</div>
                  </div>
                </button>
              ))}
            </div>
          )}

          {vnTotalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                type="button"
                disabled={vnPage <= 1 || vnLoading}
                onClick={() => void runVnSearch(vnPage - 1)}
                className="px-3 py-1.5 rounded-xl border border-gray-200 text-xs font-bold disabled:opacity-40"
              >
                ← Trước
              </button>
              <span className="text-xs text-gray-500 font-bold">
                {vnPage} / {vnTotalPages}
              </span>
              <button
                type="button"
                disabled={vnPage >= vnTotalPages || vnLoading}
                onClick={() => void runVnSearch(vnPage + 1)}
                className="px-3 py-1.5 rounded-xl border border-gray-200 text-xs font-bold disabled:opacity-40"
              >
                Sau →
              </button>
            </div>
          )}
        </div>
      )}

      {/* Drawer chi tiết nhà thờ toàn quốc */}
      <MobileDrawer
        open={!!vnDetail || vnDetailLoading}
        onOpenChange={(o) => !o && setVnDetail(null)}
        title={vnDetail?.name || "Đang tải thông tin nhà thờ…"}
        subtitle={vnDetail?.address || undefined}
        maxWidthClass="sm:max-w-lg"
      >
        {vnDetailLoading ? (
          <div className="py-10 text-center text-xs text-gray-500">
            <Loader2 className="w-5 h-5 animate-spin inline mr-2" /> Đang tải giờ lễ &amp; tọa độ…
          </div>
        ) : vnDetail ? (
          <div className="space-y-4 text-xs">
            {vnDetail.address && (
              <p className="flex items-start gap-1.5 text-gray-700">
                <MapPin className="w-4 h-4 text-primary shrink-0 mt-0.5" /> {vnDetail.address}
              </p>
            )}
            {vnDetail.phone && <p className="text-gray-700">📞 SĐT: <b>{vnDetail.phone}</b></p>}
            {vnDetail.hoursNote && (
              <div className="rounded-2xl bg-purple-50/70 border border-purple-100 p-3 space-y-1">
                <div className="font-extrabold text-primary flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" /> Giờ Thánh lễ thường kỳ
                </div>
                <p className="text-gray-800 leading-relaxed">{vnDetail.hoursNote}</p>
              </div>
            )}
            {vnDetail.massSchedule?.specials?.map((sp, i) => (
              <div key={i} className="rounded-2xl bg-amber-50 border border-amber-200 p-3 space-y-1">
                <div className="font-extrabold text-amber-900">✨ {sp.title}</div>
                {sp.entries.map((line, j) => (
                  <p key={j} className="text-amber-800 text-[11px]">
                    {line}
                  </p>
                ))}
              </div>
            ))}
            <div className="flex flex-wrap gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  onImportVnChurch(vnDetail);
                  setVnDetail(null);
                }}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary-container"
              >
                <Plus className="w-3.5 h-3.5" /> Lưu vào Cẩm nang Lưu Xá
              </button>
              <a
                href={buildDirectionsUrl(vnDetail.lat, vnDetail.lng, vnDetail.address || vnDetail.name)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-purple-200 text-primary text-xs font-bold hover:bg-purple-50"
              >
                Chỉ đường <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        ) : null}
      </MobileDrawer>
    </div>
  );
}
