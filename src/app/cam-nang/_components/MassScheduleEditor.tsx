"use client";

import React, { useState } from "react";
import { Plus, X } from "lucide-react";
import { CustomInput, CustomTimeInput, CustomToggle } from "@/components/ui/FormControls";
import type { MassScheduleDto, MassSlot } from "@/lib/types/local-guide";

type DayKey = "weekday" | "saturday" | "sunday";

const DAY_LABELS: { key: DayKey; label: string }[] = [
  { key: "weekday", label: "Ngày thường (T2–T6)" },
  { key: "saturday", label: "Thứ Bảy" },
  { key: "sunday", label: "Chúa Nhật" },
];

export function formatMassScheduleSummary(sched: MassScheduleDto | null | undefined): string {
  if (!sched) return "";
  const fmt = (arr: MassSlot[]) => arr.map((s) => (s.note ? `${s.time} (${s.note})` : s.time)).join(", ");
  const parts: string[] = [];
  if (sched.weekday.length) parts.push(`Ngày thường: ${fmt(sched.weekday)}`);
  if (sched.saturday.length && JSON.stringify(sched.saturday) !== JSON.stringify(sched.weekday)) {
    parts.push(`Thứ Bảy: ${fmt(sched.saturday)}`);
  }
  if (sched.sunday.length) parts.push(`Chúa Nhật: ${fmt(sched.sunday)}`);
  return parts.join(" · ");
}

export default function MassScheduleEditor({
  value,
  onChange,
}: {
  value: MassScheduleDto;
  onChange: (next: MassScheduleDto) => void;
}) {
  const [activeDay, setActiveDay] = useState<DayKey>("sunday");
  const [newTime, setNewTime] = useState("17:30");
  const [newNote, setNewNote] = useState("");
  const [newVigil, setNewVigil] = useState(false);

  const addSlot = () => {
    if (!/^([01]?\d|2[0-3]):([0-5]\d)$/.test(newTime.trim())) return;
    const slot: MassSlot = {
      time: newTime.trim(),
      ...(newNote.trim() ? { note: newNote.trim() } : {}),
      ...(activeDay === "saturday" && newVigil ? { vigil: true } : {}),
      ...(/tiếng anh|english/i.test(newNote) ? { lang: "en" } : {}),
    };
    const nextList = [...value[activeDay], slot].sort((a, b) => a.time.localeCompare(b.time));
    onChange({ ...value, [activeDay]: nextList });
    setNewNote("");
    setNewVigil(false);
  };

  const removeSlot = (day: DayKey, idx: number) => {
    onChange({ ...value, [day]: value[day].filter((_, i) => i !== idx) });
  };

  return (
    <div className="rounded-2xl border border-purple-100 bg-purple-50/40 p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold text-primary">⛪ Lịch giờ lễ có cấu trúc</span>
        <div className="flex gap-1 p-0.5 rounded-xl bg-white border border-purple-100">
          {DAY_LABELS.map((d) => (
            <button
              key={d.key}
              type="button"
              onClick={() => setActiveDay(d.key)}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition ${
                activeDay === d.key ? "bg-primary text-white" : "text-gray-600 hover:bg-purple-50"
              }`}
            >
              {d.label} ({value[d.key].length})
            </button>
          ))}
        </div>
      </div>

      {/* Các chip giờ lễ của ngày đang chọn */}
      <div className="flex flex-wrap gap-1.5 min-h-[28px]">
        {value[activeDay].length === 0 ? (
          <span className="text-[11px] text-gray-400">Chưa có giờ lễ cho mục này. Thêm bên dưới.</span>
        ) : (
          value[activeDay].map((s, i) => (
            <span
              key={`${s.time}-${i}`}
              className="inline-flex items-center gap-1 rounded-xl bg-white border border-purple-200 px-2.5 py-1 text-[11px] font-bold text-gray-800"
            >
              <span className="tabular-nums text-primary">{s.time}</span>
              {s.vigil && <span className="px-1 rounded bg-amber-100 text-amber-800 text-[9px]">Thay CN</span>}
              {s.note && <span className="text-gray-500 font-medium">({s.note})</span>}
              <button
                type="button"
                onClick={() => removeSlot(activeDay, i)}
                className="text-gray-400 hover:text-rose-600 ml-0.5"
                title="Xóa suất lễ"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))
        )}
      </div>

      {/* Thêm suất lễ mới */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end pt-1 border-t border-purple-100">
        <div className="sm:col-span-4">
          <CustomTimeInput label="Giờ lễ (24h)" value={newTime} onChange={setNewTime} minuteStep={5} />
        </div>
        <div className="sm:col-span-5">
          <CustomInput
            label="Ghi chú (tùy chọn)"
            value={newNote}
            onChange={(e) => setNewNote(e.target.value)}
            placeholder="VD: Tiếng Anh, Thiếu nhi, T3/T5…"
          />
        </div>
        <div className="sm:col-span-3">
          <button
            type="button"
            onClick={addSlot}
            className="w-full h-10 inline-flex items-center justify-center gap-1 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary-container transition"
          >
            <Plus className="w-3.5 h-3.5" /> Thêm
          </button>
        </div>
      </div>

      {activeDay === "saturday" && (
        <div className="flex items-center justify-between text-[11px] text-gray-700 pt-0.5">
          <span>Đánh dấu suất này là lễ chiều Thứ Bảy thay Chúa Nhật</span>
          <CustomToggle checked={newVigil} onChange={setNewVigil} />
        </div>
      )}

      <div>
        <CustomInput
          label="Ghi chú phụng vụ thêm (Chầu Thánh Thể, mùa…)"
          value={value.notes ?? ""}
          onChange={(e) => onChange({ ...value, notes: e.target.value || undefined })}
          placeholder="VD: Chầu Phép Lành 15:00 Chúa Nhật"
        />
      </div>
    </div>
  );
}
