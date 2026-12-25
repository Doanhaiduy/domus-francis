"use client";

import React, { useState } from "react";
import { cn } from "@/lib/utils";
import type { Room } from "@/lib/types/members";

interface ZoneBox {
  value: string;
  label: string;
  short: string;
  x: number;
  y: number;
  w: number;
  h: number;
  kind: "bedroom" | "facility" | "wc";
}

const FLOOR_1_ZONES: ZoneBox[] = [
  { value: "room:P.XE", label: "Nhà để xe", short: "Nhà xe", x: 18, y: 24, w: 66, h: 120, kind: "facility" },
  { value: "room:P.1", label: "Phòng 1", short: "P.1", x: 88, y: 12, w: 72, h: 92, kind: "bedroom" },
  { value: "room:P.2", label: "Phòng 2", short: "P.2", x: 164, y: 12, w: 106, h: 92, kind: "bedroom" },
  { value: "room:P.WC_P2", label: "NVS Phòng 2", short: "WC P2", x: 274, y: 12, w: 86, h: 36, kind: "wc" },
  { value: "room:P.3", label: "Phòng 3", short: "P.3", x: 274, y: 52, w: 86, h: 106, kind: "bedroom" },
  { value: "room:P.SANH1", label: "Sảnh chung T1", short: "Sảnh T1", x: 88, y: 108, w: 182, h: 36, kind: "facility" },
  { value: "room:P.WC_NGOAI", label: "WC Ngoài", short: "WC ngoài", x: 374, y: 12, w: 76, h: 58, kind: "wc" },
];

const FLOOR_2_ZONES: ZoneBox[] = [
  { value: "room:P.4", label: "Phòng 4", short: "P.4", x: 88, y: 12, w: 182, h: 66, kind: "bedroom" },
  { value: "room:P.WC_P4", label: "NVS Phòng 4", short: "WC P4", x: 274, y: 12, w: 86, h: 34, kind: "wc" },
  { value: "room:P.WC_P5", label: "NVS Phòng 5", short: "WC P5", x: 274, y: 50, w: 86, h: 30, kind: "wc" },
  { value: "room:P.5", label: "Phòng 5", short: "P.5", x: 274, y: 84, w: 86, h: 80, kind: "bedroom" },
  { value: "room:P.SANH2", label: "Sảnh nguyện T2", short: "Sảnh nguyện", x: 88, y: 82, w: 182, h: 72, kind: "facility" },
];

export interface MiniFloorplanPickerProps {
  value: string;
  onChange: (val: string) => void;
  rooms: Room[];
  areas: { code: string; name: string; icon: string }[];
  openIssueCountByValue: Record<string, number>;
}

export default function MiniFloorplanPicker({
  value,
  onChange,
  rooms,
  areas,
  openIssueCountByValue,
}: MiniFloorplanPickerProps) {
  const [floor, setFloor] = useState<1 | 2>(1);
  const zones = floor === 1 ? FLOOR_1_ZONES : FLOOR_2_ZONES;

  const knownCodes = new Set([...FLOOR_1_ZONES, ...FLOOR_2_ZONES].map((z) => z.value.slice(5)));
  const extraRooms = rooms.filter((r) => !knownCodes.has(r.id) && r.floor === floor);

  return (
    <div className="rounded-2xl border border-purple-100 bg-purple-50/35 p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-extrabold text-primary">Chạm trực tiếp phòng / khu vực hỏng trên sơ đồ mini</span>
        <div className="inline-flex p-0.5 rounded-lg bg-white border border-purple-100 gap-0.5">
          {([1, 2] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFloor(f)}
              className={cn(
                "px-2.5 py-1 rounded-md text-[10px] font-bold transition",
                floor === f ? "bg-primary text-white" : "text-gray-600 hover:bg-purple-50"
              )}
            >
              Tầng {f}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-xl bg-white border border-purple-100 p-1.5 overflow-hidden">
        <svg viewBox="0 0 468 176" className="w-full h-auto select-none">
          <rect x="6" y="4" width="456" height="168" rx="10" fill="#faf9fc" stroke="#e9d5ff" strokeWidth="1" />
          {zones.map((z) => {
            const active = value === z.value;
            const count = openIssueCountByValue[z.value] ?? 0;
            const fill = active
              ? "#6d28d9"
              : z.kind === "bedroom"
                ? "#e6f7f1"
                : z.kind === "wc"
                  ? "#eef2ff"
                  : "#f5f3ff";
            const stroke = active ? "#4c1d95" : z.kind === "bedroom" ? "#0d9488" : z.kind === "wc" ? "#6366f1" : "#8b5cf6";
            return (
              <g key={z.value} className="cursor-pointer" onClick={() => onChange(z.value)}>
                <rect
                  x={z.x}
                  y={z.y}
                  width={z.w}
                  height={z.h}
                  rx="6"
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={active ? "2.4" : "1.4"}
                />
                <text
                  x={z.x + z.w / 2}
                  y={z.y + z.h / 2}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={active ? "#ffffff" : "#1f2937"}
                  fontSize="10.5"
                  fontWeight="800"
                >
                  {z.short}
                </text>
                {count > 0 && (
                  <g transform={`translate(${z.x + z.w - 18}, ${z.y + 3})`}>
                    <rect width="15" height="13" rx="6.5" fill="#e11d48" />
                    <text x="7.5" y="7" textAnchor="middle" dominantBaseline="central" fill="#ffffff" fontSize="8" fontWeight="800">
                      {count}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
          <text x="234" y="166" textAnchor="middle" fill="#9ca3af" fontSize="8.5" fontWeight="600">
            Chấm đỏ = số sự cố đang mở tại vị trí đó (tránh báo trùng)
          </text>
        </svg>
      </div>

      {extraRooms.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {extraRooms.map((r) => {
            const val = `room:${r.id}`;
            const count = openIssueCountByValue[val] ?? 0;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => onChange(val)}
                className={cn(
                  "px-2.5 py-1 rounded-lg text-[10px] font-bold border transition",
                  value === val ? "bg-primary text-white border-primary" : "bg-white border-purple-100 text-gray-700 hover:bg-purple-50"
                )}
              >
                {r.name} {count > 0 && <span className="ml-1 text-rose-500">({count})</span>}
              </button>
            );
          })}
        </div>
      )}

      {areas.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-0.5">
          {areas.map((a) => {
            const val = `area:${a.name}`;
            const count = openIssueCountByValue[val] ?? 0;
            return (
              <button
                key={a.code}
                type="button"
                onClick={() => onChange(val)}
                className={cn(
                  "px-2.5 py-1 rounded-lg text-[10px] font-bold border transition",
                  value === val ? "bg-primary text-white border-primary" : "bg-white border-purple-100 text-gray-700 hover:bg-purple-50"
                )}
              >
                {a.icon} {a.name}
                {count > 0 && <span className={cn("ml-1", value === val ? "text-amber-200" : "text-rose-600")}>• {count}</span>}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
