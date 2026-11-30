"use client";

// Quản trị → Giao diện theo mùa (chỉ Admin — quyền ui.season.manage).
// Ngày của từng mùa KHÔNG nhập ở đây: tự tính mỗi năm từ lịch phụng vụ + âm lịch. Admin chỉ chọn chế độ, bật/tắt, mức hiệu ứng, lời chúc.
import React, { useEffect, useMemo, useState } from "react";
import { CalendarRange, Eye, Lock, Palette, Save, Sparkles, Undo2 } from "lucide-react";
import { useApp } from "@/lib/store";
import { errorMessage } from "@/lib/api";
import { cn } from "@/lib/utils";
import { seasonApi, useSeasonAdmin } from "@/lib/data/season";
import { sameSettingValue } from "@/lib/types/settings";
import { DEFAULT_INTENSITY, type Intensity, type SeasonConfig, type SeasonId } from "@/lib/seasons/types";
import { CustomDatePicker, CustomInput, CustomSelect, CustomToggle } from "@/components/ui/FormControls";
import { FormCardsSkeleton } from "@/components/settings/TabSkeletons";
import { SEASON_NAMES, SEASON_SWATCH } from "@/components/season/catalog";
import { setSeasonPreview, useSeason } from "@/components/season/SeasonProvider";

const CONFIGURABLE: SeasonId[] = ["advent", "christmas", "newyear", "tet", "lent", "holyweek", "easter", "pentecost", "mary", "patron"];
const LEVELS: { v: Intensity; label: string }[] = [
  { v: "off", label: "Tắt" },
  { v: "nhe", label: "Nhẹ" },
  { v: "vua", label: "Vừa" },
  { v: "nhieu", label: "Nhiều" },
];
const HINT: Partial<Record<SeasonId, string>> = {
  advent: "Vòng nến tự thắp theo tuần; từ 17/12 thêm dây đèn và đếm ngược",
  christmas: "24/12 lúc 17:00 → Lễ Chúa Giêsu chịu phép rửa",
  newyear: "31/12 18:00 → hết 01/01 · pháo hoa lúc 00:00",
  tet: "23 tháng Chạp → mồng 4, dừng trước Lễ Tro",
  lent: "Lễ Tro → trước Lễ Lá · mặc định không hiệu ứng",
  holyweek: "Lễ Lá → Thứ Bảy Tuần Thánh · Tam Nhật luôn khóa hiệu ứng",
  easter: "Canh thức Phục Sinh → trước Hiện Xuống · sau Bát Nhật tự giảm",
  pentecost: "Chúa Nhật Hiện Xuống (+ tối hôm trước)",
  mary: "Những ngày tháng Năm sau Mùa Phục Sinh",
  patron: "Ngày Bổn mạng trong Cài đặt → Cấu hình chung",
};
const vnDate = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
const card = "bg-white rounded-3xl p-4 sm:p-6 border border-purple-50 shadow-xs flex flex-col gap-4";

function Segmented<T extends string>({ value, options, onChange, disabled, nowrap }: { value: T; options: { v: T; label: string }[]; onChange: (v: T) => void; disabled?: boolean; nowrap?: boolean }) {
  return (
    <div role="radiogroup" className={cn("inline-flex p-1 rounded-xl bg-surface-container-low border border-purple-50 gap-1 self-start", nowrap ? "flex-nowrap shrink-0" : "flex-wrap")}>
      {options.map((o) => (
        <button
          key={o.v}
          type="button"
          role="radio"
          aria-checked={value === o.v}
          disabled={disabled}
          onClick={() => onChange(o.v)}
          className={cn("px-3 py-1.5 rounded-lg text-xs font-bold transition disabled:opacity-50", value === o.v ? "bg-white text-primary shadow-xs" : "text-gray-500 hover:text-gray-800")}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export default function SeasonTab() {
  const { showToast } = useApp();
  const { data, error, isLoading } = useSeasonAdmin();
  const { previewAt } = useSeason();
  const [draft, setDraft] = useState<SeasonConfig | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (data) setDraft(data.config);
  }, [data]);
  const dirty = useMemo(() => !!data && !!draft && !sameSettingValue(draft, data.config), [draft, data]);

  if (isLoading || (!draft && !error)) return <FormCardsSkeleton cards={3} />;
  if (error || !data || !draft) return <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-800">Không tải được cấu hình: {errorMessage(error)}</div>;

  const set = (patch: Partial<SeasonConfig>) => setDraft((d) => (d ? { ...d, ...patch } : d));
  const setSeason = (id: SeasonId, patch: SeasonConfig["seasons"][SeasonId]) => setDraft((d) => (d ? { ...d, seasons: { ...d.seasons, [id]: { ...d.seasons[id], ...patch } } } : d));
  const now = data.now;
  const tl = data.timeline;
  const first = tl[0]?.from ?? now.today;
  const last = tl[tl.length - 1]?.to ?? now.today;
  const span = Math.max(1, (Date.parse(last) - Date.parse(first)) / 86_400_000 + 1);
  const pos = (iso: string) => ((Date.parse(iso) - Date.parse(first)) / 86_400_000 / span) * 100;
  const preview = (iso: string) => {
    setSeasonPreview(`${iso}T12:00:00+07:00`);
    showToast("info", `Đang xem thử ngày ${vnDate(iso)} trên máy này. Bấm “Thoát” ở cuối màn hình để quay lại.`);
  };

  const save = async () => {
    setSaving(true);
    try {
      await seasonApi.save(draft);
      showToast("success", "Đã lưu — mọi máy nhận giao diện mới trong khoảng 5 phút.");
    } catch (e) {
      showToast("error", errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const months: { label: string; left: number }[] = [];
  for (let d = new Date(`${first.slice(0, 7)}-01T00:00:00Z`); d.toISOString().slice(0, 10) <= last; d.setUTCMonth(d.getUTCMonth() + 1)) {
    const iso = d.toISOString().slice(0, 10);
    if (iso >= first) months.push({ label: `T${d.getUTCMonth() + 1}`, left: pos(iso) });
  }

  return (
    <div className="flex flex-col gap-5 animate-in fade-in duration-200">
      {/* ĐANG ÁP DỤNG */}
      <div className={card}>
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-purple-100 text-primary flex items-center justify-center shrink-0">
            <Palette className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="font-bold text-gray-900 text-sm">Giao diện theo mùa</h3>
            <p className="text-[11px] text-gray-500 leading-relaxed">
              Trang trí, hiệu ứng và lời chúc cho <b>toàn bộ</b> ứng dụng (kể cả trang đăng nhập và trang công khai). Ngày của từng mùa tự tính mỗi năm từ lịch phụng vụ và âm lịch — không cần nhập. Mỗi thành viên vẫn tự chọn Đầy đủ / Tĩnh / Tắt trên máy mình.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold text-gray-600">Hôm nay ({vnDate(now.today)}):</span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-container-low border border-purple-50 font-bold text-gray-800">
            <span className="w-2.5 h-2.5 rounded-full" style={{ background: SEASON_SWATCH[now.id] }} />
            {SEASON_NAMES[now.id]}
          </span>
          <span className="text-gray-500">· {now.lit.label}</span>
          {now.solemn && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 font-bold">
              <Lock className="w-3 h-3" /> Tam Nhật: khóa hiệu ứng
            </span>
          )}
          {previewAt && (
            <button type="button" onClick={() => setSeasonPreview(null)} className="ml-auto inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-gray-900 text-white font-bold">
              <Eye className="w-3.5 h-3.5" /> Thoát xem thử
            </button>
          )}
        </div>
      </div>

      {/* CHẾ ĐỘ */}
      <div className={card}>
        <h3 className="font-bold text-gray-900 text-sm">Chế độ</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          {(
            [
              ["auto", "Tự động theo lịch", "Tự đổi theo lịch phụng vụ + âm lịch mỗi năm (khuyến nghị)."],
              ["manual", "Thủ công", "Hiện một giao diện đến ngày chọn, sau đó tự quay về Tự động."],
              ["off", "Tắt toàn bộ", "Mọi người thấy giao diện mặc định."],
            ] as const
          ).map(([k, t, d]) => (
            <button
              key={k}
              type="button"
              onClick={() => set({ mode: k, manual: k === "manual" ? (draft.manual ?? { season: "christmas", until: now.today }) : draft.manual })}
              className={cn("text-left rounded-2xl border p-3.5 transition", draft.mode === k ? "border-primary bg-purple-50/60 ring-1 ring-primary/30" : "border-purple-100 hover:border-purple-200")}
            >
              <div className="text-xs font-bold text-gray-900">{t}</div>
              <div className="text-[11px] text-gray-500 mt-0.5 leading-snug">{d}</div>
            </button>
          ))}
        </div>
        {draft.mode === "manual" && draft.manual && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <CustomSelect<SeasonId>
              label="Giao diện"
              value={draft.manual.season}
              onChange={(v) => set({ manual: { ...draft.manual!, season: v } })}
              options={CONFIGURABLE.map((id) => ({ value: id, label: SEASON_NAMES[id] }))}
            />
            <CustomDatePicker label="Đến hết ngày" format="YYYY-MM-DD" value={draft.manual.until} onChange={(v) => set({ manual: { ...draft.manual!, until: v } })} />
            <p className="sm:col-span-2 text-[11px] text-gray-500">Tam Nhật Vượt Qua (Thứ Năm 18:00 → Thứ Bảy Tuần Thánh) luôn tự tắt hiệu ứng và trang trí vui, kể cả khi chọn thủ công.</p>
          </div>
        )}
      </div>

      {/* DẢI LỊCH */}
      <div className={card}>
        <div className="flex items-center gap-2">
          <CalendarRange className="w-4 h-4 text-primary" />
          <h3 className="font-bold text-gray-900 text-sm">
            Lịch tự động {vnDate(first)} → {vnDate(last)}
          </h3>
        </div>
        <div>
          <div className="relative h-7 rounded-lg overflow-hidden bg-surface-container-low">
            {tl.map((s) => (
              <button
                key={`${s.id}-${s.from}`}
                type="button"
                title={`${SEASON_NAMES[s.id]}: ${vnDate(s.from)} – ${vnDate(s.to)} · bấm để xem thử`}
                onClick={() => preview(s.from)}
                className="absolute top-0 bottom-0 hover:brightness-110"
                style={{ left: `${pos(s.from)}%`, width: `max(5px, ${((Date.parse(s.to) - Date.parse(s.from)) / 86_400_000 + 1) / span * 100}%)`, background: SEASON_SWATCH[s.id] }}
              />
            ))}
          </div>
          <div className="relative h-4 mt-1 text-[10px] text-gray-500">
            {months.map((m) => (
              <span key={m.label + m.left} className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${m.left}%` }}>
                {m.label}
              </span>
            ))}
          </div>
        </div>
        <div className="flex flex-col divide-y divide-gray-100 -my-1">
          {tl
            .filter((s) => s.id !== "ordinary")
            .map((s) => (
              <div key={`${s.id}-${s.from}-row`} className="py-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: SEASON_SWATCH[s.id] }} />
                <span className="font-bold text-gray-900 min-w-[8.5rem]">{SEASON_NAMES[s.id]}</span>
                <span className="text-gray-500 flex-1 min-w-[10rem]">{s.from === s.to ? vnDate(s.from) : `${vnDate(s.from)} – ${vnDate(s.to)}`}</span>
                <button type="button" onClick={() => preview(s.from)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold text-primary hover:bg-purple-50">
                  <Eye className="w-3.5 h-3.5" /> Xem thử
                </button>
              </div>
            ))}
        </div>
        <p className="text-[11px] text-gray-500 leading-relaxed">“Xem thử” chỉ đổi giao diện trên máy của bạn (lưu trên trình duyệt) — người khác không thấy.</p>
      </div>

      {/* CÁC MÙA */}
      <div className={card}>
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-primary" />
          <h3 className="font-bold text-gray-900 text-sm">Các mùa</h3>
        </div>
        <div className="flex flex-col divide-y divide-gray-100">
          {CONFIGURABLE.map((id) => {
            const o = draft.seasons[id] ?? {};
            const enabled = o.enabled !== false;
            const locked = id === "holyweek";
            return (
              <div key={id} className="py-3 flex flex-col gap-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex items-start gap-2.5">
                    <span className="w-3 h-3 rounded-full mt-1 shrink-0" style={{ background: SEASON_SWATCH[id] }} />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-gray-900">{SEASON_NAMES[id]}</div>
                      <div className="text-[11px] text-gray-500">{HINT[id]}</div>
                    </div>
                  </div>
                  <CustomToggle checked={enabled} onChange={(v) => setSeason(id, { enabled: v })} />
                </div>
                {enabled && (
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 pl-5">
                    {locked ? (
                      <span className="inline-flex items-center gap-1.5 self-start px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 text-[11px] font-bold">
                        <Lock className="w-3 h-3" /> Luôn không hiệu ứng
                      </span>
                    ) : (
                      <Segmented nowrap value={o.intensity ?? DEFAULT_INTENSITY[id]} options={LEVELS} onChange={(v) => setSeason(id, { intensity: v })} />
                    )}
                    {(id === "christmas" || id === "tet") && (
                      <CustomToggle checked={o.music !== false} onChange={(v) => setSeason(id, { music: v })} label="Nút nhạc nền" />
                    )}
                    <CustomInput
                      value={o.greeting ?? ""}
                      onChange={(e) => setSeason(id, { greeting: e.target.value })}
                      maxLength={200}
                      placeholder="Lời chúc riêng trên banner (để trống = câu mặc định)"
                      aria-label={`Lời chúc ${SEASON_NAMES[id]}`}
                      className="flex-1"
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <p className="text-[11px] text-gray-500 leading-relaxed">
          <b>Nhẹ</b>: hiệu ứng chạy 20 giây mỗi lần mở trang rồi tự dừng · <b>Vừa</b>/<b>Nhiều</b>: liên tục (vẫn tự dừng khi ẩn tab). Ở các trang làm việc (Thu chi, biểu mẫu…) mật độ tự giảm một nửa.
        </p>
      </div>

      {/* TÙY CHỌN CHUNG */}
      <div className={card}>
        <h3 className="font-bold text-gray-900 text-sm">Tùy chọn chung</h3>
        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] font-bold text-gray-600">Hiệu ứng Giáng Sinh</span>
          <Segmented
            value={draft.christmasFx}
            onChange={(v) => set({ christmasFx: v })}
            options={[
              { v: "both", label: "Tuyết + sao" },
              { v: "snow", label: "Chỉ tuyết" },
              { v: "stars", label: "Chỉ sao lấp lánh" },
            ]}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] font-bold text-gray-600">Nền theo mùa (vầng sáng màu mùa phủ nhẹ lên cả ứng dụng, trang đăng nhập và đầu trang công khai)</span>
          <Segmented
            value={draft.bgLevel}
            onChange={(v) => set({ bgLevel: v })}
            options={[
              { v: "off", label: "Tắt" },
              { v: "nhe", label: "Nhẹ" },
              { v: "dam", label: "Đậm" },
            ]}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] font-bold text-gray-600">Hiệu ứng hiện ở</span>
          <Segmented
            value={draft.fxScope}
            onChange={(v) => set({ fxScope: v })}
            options={[
              { v: "all", label: "Mọi trang" },
              { v: "emotional", label: "Chỉ Tổng quan, đăng nhập, trang công khai" },
            ]}
          />
        </div>
        <CustomToggle checked={draft.showOnPublic} onChange={(v) => set({ showOnPublic: v })} label="Trang trí trang công khai" description="Tin tức, Giới thiệu, Hỏi đáp… (người ngoài xem)" />
        <CustomToggle checked={draft.showOnLogin} onChange={(v) => set({ showOnLogin: v })} label="Trang trí trang đăng nhập" />
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2">
        {dirty && (
          <button type="button" onClick={() => setDraft(data.config)} disabled={saving} className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-bold text-gray-600 hover:bg-gray-100">
            <Undo2 className="w-3.5 h-3.5" /> Hủy thay đổi
          </button>
        )}
        <button
          type="button"
          onClick={save}
          disabled={saving || !dirty}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary hover:bg-[#4d2dbf] text-white font-bold text-xs shadow-md shadow-purple-200 disabled:opacity-50"
        >
          <Save className="w-4 h-4" /> {saving ? "Đang lưu…" : "Lưu & áp dụng"}
        </button>
      </div>
    </div>
  );
}
