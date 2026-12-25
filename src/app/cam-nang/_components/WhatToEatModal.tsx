"use client";

import React, { useMemo, useState } from "react";
import { Dices, ExternalLink, MapPin } from "lucide-react";
import { MobileDrawer } from "@/components/ui/MobileDrawer";
import { cn } from "@/lib/utils";
import { buildDirectionsUrl, distanceFromDorm, formatTravelBadge, stripDiacritics } from "@/lib/local-guide-geo";
import { PLACE_CATEGORY_LABEL, type LocalGuidePlaceDto } from "@/lib/types/local-guide";

type PresetId = "cheap-lunch" | "study-cafe" | "sport" | "snack" | "any";

const PRESETS: { id: PresetId; label: string; emoji: string; filter: (p: LocalGuidePlaceDto) => boolean }[] = [
  {
    id: "cheap-lunch",
    label: "Cơm ≤ 35k đi bộ được",
    emoji: "🍚",
    filter: (p) => {
      if (p.category !== "food") return false;
      const d = distanceFromDorm(p.lat, p.lng);
      const t = stripDiacritics(`${p.name} ${p.tips ?? ""}`);
      return (d == null || d <= 900) && (t.includes("com") || t.includes("bun"));
    },
  },
  {
    id: "study-cafe",
    label: "Cà phê học bài",
    emoji: "☕",
    filter: (p) => {
      if (p.category !== "food") return false;
      const t = stripDiacritics(`${p.name} ${p.tips ?? ""}`);
      return t.includes("coffee") || t.includes("hoc") || t.includes("tea") || t.includes("ca phe");
    },
  },
  {
    id: "snack",
    label: "Ăn vặt / lai rai chiều",
    emoji: "🍟",
    filter: (p) => {
      if (p.category !== "food") return false;
      const t = stripDiacritics(`${p.name} ${p.tips ?? ""}`);
      return t.includes("banh trang") || t.includes("nuong") || t.includes("an vat") || t.includes("ga ran");
    },
  },
  {
    id: "sport",
    label: "Kèo thể thao hôm nay",
    emoji: "⚽",
    filter: (p) => p.category === "sport",
  },
  {
    id: "any",
    label: "Bất kỳ chỗ nào quanh nhà",
    emoji: "🎲",
    filter: (p) => p.category !== "church",
  },
];

export default function WhatToEatModal({
  open,
  onOpenChange,
  places,
  onPickFocus,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  places: LocalGuidePlaceDto[];
  onPickFocus: (p: LocalGuidePlaceDto) => void;
}) {
  const [preset, setPreset] = useState<PresetId>("cheap-lunch");
  const [picked, setPicked] = useState<LocalGuidePlaceDto | null>(null);
  const [spinning, setSpinning] = useState(false);

  const pool = useMemo(() => {
    const def = PRESETS.find((x) => x.id === preset)!;
    const list = places.filter(def.filter);
    return list.length > 0 ? list : places.filter((p) => p.category === "food");
  }, [places, preset]);

  const spin = () => {
    if (pool.length === 0 || spinning) return;
    setSpinning(true);
    let ticks = 0;
    const timer = window.setInterval(() => {
      ticks += 1;
      const next = pool[Math.floor(Math.random() * pool.length)];
      setPicked(next);
      if (ticks >= 10) {
        window.clearInterval(timer);
        setSpinning(false);
      }
    }, 65);
  };

  const distM = picked ? distanceFromDorm(picked.lat, picked.lng) : null;

  return (
    <MobileDrawer
      open={open}
      onOpenChange={onOpenChange}
      title="Hôm nay ăn gì / đi đâu?"
      subtitle="Chọn ngữ cảnh để Lưu Xá quay nhanh 1 gợi ý hợp lý nhất quanh nhà."
      maxWidthClass="sm:max-w-md"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((pr) => (
            <button
              key={pr.id}
              type="button"
              onClick={() => {
                setPreset(pr.id);
                setPicked(null);
              }}
              className={cn(
                "px-3 py-1.5 rounded-xl text-xs font-bold border transition",
                preset === pr.id
                  ? "bg-primary text-white border-primary shadow-xs"
                  : "bg-white border-purple-100 text-gray-700 hover:bg-purple-50"
              )}
            >
              {pr.emoji} {pr.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={spin}
          disabled={spinning || pool.length === 0}
          className="w-full py-3 rounded-2xl bg-primary hover:bg-primary-container text-white text-sm font-extrabold shadow-md shadow-primary/20 inline-flex items-center justify-center gap-2 transition disabled:opacity-60"
        >
          <Dices className={cn("w-4 h-4", spinning && "animate-spin")} />
          <span>{spinning ? "Đang quay…" : `Quay gợi ý (${pool.length} lựa chọn)`}</span>
        </button>

        {picked && (
          <div className="rounded-3xl border-2 border-purple-200 bg-purple-50/50 p-4 space-y-2.5 animate-in fade-in duration-150">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[10px] font-bold text-primary">
                  {PLACE_CATEGORY_LABEL[picked.category].emoji} {PLACE_CATEGORY_LABEL[picked.category].label}
                </span>
                <h3 className="text-base font-extrabold text-gray-900 mt-0.5">{picked.name}</h3>
              </div>
              {distM != null && (
                <span className="shrink-0 text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-100 px-2 py-0.5 rounded-lg">
                  {formatTravelBadge(distM)}
                </span>
              )}
            </div>
            {picked.address && <p className="text-xs text-gray-600">📍 {picked.address}</p>}
            {picked.priceNote && <p className="text-xs text-gray-600">💰 {picked.priceNote}</p>}
            {picked.tips && <p className="text-xs text-gray-700 italic">“{picked.tips}”</p>}
            <div className="flex flex-wrap gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  onOpenChange(false);
                  onPickFocus(picked);
                }}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-purple-200 text-primary text-xs font-bold hover:bg-purple-50"
              >
                <MapPin className="w-3.5 h-3.5" /> Xem trên bản đồ
              </button>
              <a
                href={buildDirectionsUrl(picked.lat, picked.lng, picked.address || picked.name)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary-container"
              >
                <ExternalLink className="w-3.5 h-3.5" /> Chỉ đường
              </a>
            </div>
          </div>
        )}
      </div>
    </MobileDrawer>
  );
}
