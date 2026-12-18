"use client";

import React, { useEffect, useState } from "react";
import { ChevronDown, Sparkles, X } from "lucide-react";
import { useApp } from "@/lib/store";
import { useSession } from "@/lib/session";
import { errorMessage } from "@/lib/api";
import { cn } from "@/lib/utils";
import { dailyStatusApi, refreshDailyStatuses, useMemberDailyStatuses, useMyDailyStatus } from "@/lib/data/daily-status";
import { DAILY_STATUS_PRESETS } from "@/lib/types/daily-status";
import { CustomInput, CustomSelect, type SelectOption } from "@/components/ui/FormControls";

const HOUR_OPTIONS: SelectOption<number>[] = [
  { value: 2, label: "2 giờ" },
  { value: 4, label: "4 giờ" },
  { value: 8, label: "8 giờ" },
  { value: 14, label: "Hết hôm nay" },
];

export function DailyStatusBar() {
  const { showToast, members } = useApp();
  const { session } = useSession();
  const signedIn = !!session?.member;
  const { data: mine } = useMyDailyStatus(signedIn);
  const { data: allData } = useMemberDailyStatuses(signedIn);
  const [editing, setEditing] = useState(false);
  const [customText, setCustomText] = useState("");
  const [customEmoji, setCustomEmoji] = useState("✨");
  const [hours, setHours] = useState<number>(4);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const onCmd = () => setEditing(true);
    window.addEventListener("luuxa:daily-status", onCmd);
    return () => window.removeEventListener("luuxa:daily-status", onCmd);
  }, []);

  if (!signedIn) return null;

  const activeOthers = (allData?.items ?? []).filter((s) => s.memberId !== session?.member?.id).slice(0, 6);
  const nameOf = new Map(members.map((m) => [m.id, m.name || m.fullName]));

  const applyStatus = async (preset: string, emoji: string, message: string, h = hours) => {
    if (busy) return;
    setBusy(true);
    try {
      await dailyStatusApi.setMine({ preset, emoji, message, hours: h });
      await refreshDailyStatuses();
      setEditing(false);
      setCustomText("");
      showToast("success", `Đã cập nhật trạng thái: ${emoji} ${message}`);
    } catch (e) {
      showToast("error", errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const clearMine = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await dailyStatusApi.clearMine();
      await refreshDailyStatuses();
      showToast("info", "Đã xóa trạng thái nhanh.");
    } catch (e) {
      showToast("error", errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl bg-white border border-purple-50 shadow-xs px-4 py-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider text-primary">
            <Sparkles className="w-3.5 h-3.5" /> Trạng thái hôm nay
          </span>
          {mine ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-purple-50 text-primary text-xs font-bold border border-purple-100">
              <span>{mine.emoji}</span>
              <span className="truncate max-w-[220px] sm:max-w-none">{mine.message}</span>
              <button
                type="button"
                onClick={clearMine}
                disabled={busy}
                aria-label="Xóa trạng thái"
                className="p-0.5 rounded-full hover:bg-purple-100 text-purple-600"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ) : (
            <span className="text-xs text-gray-500">Cho anh em biết bạn đang làm gì (tự xóa sau vài giờ)</span>
          )}
        </div>

        <button
          type="button"
          onClick={() => setEditing((v) => !v)}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-surface-container-low hover:bg-purple-50 text-xs font-bold text-primary transition shrink-0"
        >
          {mine ? "Đổi trạng thái" : "Đặt trạng thái"}
          <ChevronDown className={cn("w-3.5 h-3.5 transition", editing && "rotate-180")} />
        </button>
      </div>

      {editing && (
        <div className="pt-2 border-t border-gray-100 space-y-2.5">
          <div className="flex flex-wrap gap-1.5">
            {DAILY_STATUS_PRESETS.map((p) => (
              <button
                key={p.key}
                type="button"
                disabled={busy}
                onClick={() => void applyStatus(p.key, p.emoji, p.label, p.defaultHours)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-purple-100 bg-surface-container-low/60 hover:bg-purple-50 text-xs font-semibold text-gray-800 transition"
              >
                <span>{p.emoji}</span>
                <span>{p.label}</span>
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const msg = customText.trim();
              if (!msg) return;
              void applyStatus("custom", customEmoji.trim() || "✨", msg, hours);
            }}
            className="flex flex-col sm:flex-row gap-2"
          >
            <div className="w-20 shrink-0">
              <CustomInput value={customEmoji} onChange={(e) => setCustomEmoji(e.target.value)} maxLength={8} aria-label="Biểu tượng" />
            </div>
            <div className="flex-1 min-w-0">
              <CustomInput
                value={customText}
                onChange={(e) => setCustomText(e.target.value)}
                maxLength={80}
                placeholder="Hoặc nhập trạng thái riêng (VD: 18h15 đi lễ, trống 1 yên xe)…"
              />
            </div>
            <div className="w-full sm:w-36 shrink-0">
              <CustomSelect value={hours} onChange={setHours} options={HOUR_OPTIONS} />
            </div>
            <button
              type="submit"
              disabled={busy || !customText.trim()}
              className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold disabled:opacity-50 shrink-0"
            >
              Lưu
            </button>
          </form>
        </div>
      )}

      {activeOthers.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-gray-100/80 text-[11px]">
          <span className="text-gray-400 font-semibold mr-1">Anh em lúc này:</span>
          {activeOthers.map((s) => (
            <span
              key={s.memberId}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-surface-container-low text-gray-700 border border-gray-100 max-w-[230px]"
              title={`${nameOf.get(s.memberId) ?? "Thành viên"}: ${s.message}`}
            >
              <span>{s.emoji}</span>
              <b className="text-gray-900 shrink-0">{nameOf.get(s.memberId) ?? "Bạn"}:</b>
              <span className="truncate">{s.message}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
