"use client";

import React from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Footprints,
  MapPin,
  Navigation,
  Pencil,
  Phone,
  Route,
  Share2,
  ThumbsUp,
  Trash2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { MobileDrawer } from "@/components/ui/MobileDrawer";
import { buildDirectionsUrl, distanceFromDorm, formatTravelBadge, verifiedLabel } from "@/lib/local-guide-geo";
import { PLACE_CATEGORY_LABEL, type LocalGuidePlaceDto } from "@/lib/types/local-guide";

export default function PlaceDetailDrawer({
  place,
  onClose,
  onToggleVote,
  onVerify,
  onShowRoute,
  onCopyAddress,
  onShareZalo,
  onEdit,
  onDelete,
  verifying = false,
}: {
  place: LocalGuidePlaceDto | null;
  onClose: () => void;
  onToggleVote: (p: LocalGuidePlaceDto) => void;
  onVerify: (p: LocalGuidePlaceDto) => void;
  onShowRoute: (p: LocalGuidePlaceDto, profile: "foot" | "driving") => void;
  onCopyAddress: (text: string) => void;
  onShareZalo: (p: LocalGuidePlaceDto) => void;
  onEdit: (p: LocalGuidePlaceDto) => void;
  onDelete: (p: LocalGuidePlaceDto) => void;
  verifying?: boolean;
}) {
  if (!place) {
    return null;
  }
  const meta = PLACE_CATEGORY_LABEL[place.category];
  const distM = distanceFromDorm(place.lat, place.lng);
  const vBadge = verifiedLabel(place.verifiedAt);
  const dirUrl = buildDirectionsUrl(place.lat, place.lng, place.address || place.name);
  const ms = place.massSchedule;

  return (
    <MobileDrawer
      open={!!place}
      onOpenChange={(o) => !o && onClose()}
      title={place.name}
      subtitle={`${meta.emoji} ${meta.label}${distM != null ? ` · ${formatTravelBadge(distM)}` : place.distanceNote ? ` · ${place.distanceNote}` : ""}`}
      maxWidthClass="sm:max-w-lg"
    >
      <div className="space-y-4">
        {/* Badge kiểm chứng + khoảng cách */}
        <div className="flex flex-wrap items-center gap-2">
          <span
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold"
            style={{ backgroundColor: meta.bg, color: meta.color }}
          >
            {meta.emoji} {meta.label}
          </span>
          {distM != null && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold">
              <Navigation className="w-3 h-3" /> {formatTravelBadge(distM)}
            </span>
          )}
          {vBadge && (
            <span
              className={cn(
                "inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold",
                vBadge.stale ? "bg-amber-50 text-amber-700" : "bg-sky-50 text-sky-700"
              )}
            >
              <CheckCircle2 className="w-3 h-3" /> {vBadge.text}
            </span>
          )}
        </div>

        {/* Thông tin cơ bản */}
        <div className="rounded-2xl bg-surface-container-low/70 p-3.5 space-y-2 text-xs text-gray-700">
          {place.address && (
            <div className="flex items-start justify-between gap-2">
              <p className="flex items-start gap-1.5 min-w-0">
                <MapPin className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" />
                <span className="break-words">{place.address}</span>
              </p>
              <button
                type="button"
                onClick={() => onCopyAddress(place.address!)}
                className="shrink-0 p-1 rounded-lg text-gray-400 hover:text-primary hover:bg-white"
                title="Sao chép địa chỉ"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
          {place.phone && (
            <p className="flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-primary shrink-0" />
              <a href={`tel:${place.phone.replace(/\s+/g, "")}`} className="font-bold text-primary hover:underline">
                {place.phone}
              </a>
            </p>
          )}
          {place.hoursNote && !ms && (
            <p className="flex items-start gap-1.5">
              <Clock className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" />
              <span className="break-words">{place.hoursNote}</span>
            </p>
          )}
          {place.priceNote && <p>💰 Mức giá: <b>{place.priceNote}</b></p>}
        </div>

        {/* Lịch giờ lễ có cấu trúc (cho Nhà thờ) */}
        {ms && (
          <div className="rounded-2xl border border-purple-100 bg-purple-50/40 p-3.5 space-y-2.5 text-xs">
            <h4 className="font-extrabold text-primary">⛪ Lịch Thánh Lễ chi tiết</h4>
            {ms.weekday.length > 0 && (
              <div>
                <span className="text-[11px] font-bold text-gray-500">Ngày thường (T2–T6):</span>
                <div className="flex flex-wrap gap-1.5 mt-1">
                  {ms.weekday.map((s, i) => (
                    <span key={i} className="px-2 py-0.5 rounded-lg bg-white border border-purple-100 font-bold text-gray-800 tabular-nums">
                      {s.time}
                      {s.note ? <span className="font-normal text-gray-500"> · {s.note}</span> : ""}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {ms.saturday.length > 0 && (
              <div>
                <span className="text-[11px] font-bold text-gray-500">Thứ Bảy:</span>
                <div className="flex flex-wrap gap-1.5 mt-1">
                  {ms.saturday.map((s, i) => (
                    <span
                      key={i}
                      className={cn(
                        "px-2 py-0.5 rounded-lg border font-bold tabular-nums",
                        s.vigil ? "bg-amber-50 border-amber-200 text-amber-800" : "bg-white border-purple-100 text-gray-800"
                      )}
                    >
                      {s.time}
                      {s.vigil ? " · Thay CN" : s.note ? ` · ${s.note}` : ""}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {ms.sunday.length > 0 && (
              <div>
                <span className="text-[11px] font-bold text-gray-500">Chúa Nhật &amp; Lễ Trọng:</span>
                <div className="flex flex-wrap gap-1.5 mt-1">
                  {ms.sunday.map((s, i) => (
                    <span
                      key={i}
                      className={cn(
                        "px-2 py-0.5 rounded-lg border font-bold tabular-nums",
                        s.lang === "en" ? "bg-sky-50 border-sky-200 text-sky-800" : "bg-primary/10 border-primary/20 text-primary"
                      )}
                    >
                      {s.time}
                      {s.note ? <span className="font-medium"> · {s.note}</span> : ""}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {ms.specials && ms.specials.length > 0 && (
              <div className="pt-2 border-t border-purple-100 space-y-1.5">
                {ms.specials.map((sp, i) => (
                  <div key={i} className="rounded-xl bg-amber-50 border border-amber-200 p-2.5">
                    <div className="font-extrabold text-amber-900">✨ {sp.title}</div>
                    {sp.entries.map((line, j) => (
                      <div key={j} className="text-[11px] text-amber-800 mt-0.5">
                        {line}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}
            {ms.notes && <p className="text-[11px] text-gray-500 italic">{ms.notes}</p>}
            <Link
              href="/phung-vu?tab=checkin"
              className="inline-flex items-center gap-1.5 text-[11px] font-bold text-primary hover:underline pt-1"
            >
              Chuyển sang Check-in đi lễ →
            </Link>
          </div>
        )}

        {/* Kinh nghiệm / Ghi chú */}
        {place.tips && (
          <div className="rounded-2xl bg-surface-container-low p-3.5 text-xs text-gray-700 leading-relaxed italic">
            “{place.tips}”
          </div>
        )}

        {/* Cụm nút chỉ đường & tuyến đường */}
        <div className="grid grid-cols-2 gap-2">
          <a
            href={dirUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-primary hover:bg-primary-container text-white text-xs font-bold shadow-xs transition"
          >
            <ExternalLink className="w-3.5 h-3.5" /> Chỉ đường từ Lưu Xá
          </a>
          {place.lat != null && place.lng != null && (
            <button
              type="button"
              onClick={() => {
                onShowRoute(place, distM != null && distM <= 800 ? "foot" : "driving");
                onClose();
              }}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-purple-200 bg-purple-50/70 text-primary text-xs font-bold hover:bg-purple-100 transition"
            >
              {distM != null && distM <= 800 ? <Footprints className="w-3.5 h-3.5" /> : <Route className="w-3.5 h-3.5" />}
              Vẽ đường trên bản đồ
            </button>
          )}
        </div>

        {/* Nút tương tác cộng đoàn */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-gray-100">
          <button
            type="button"
            onClick={() => onToggleVote(place)}
            className={cn(
              "inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition",
              place.votedByMe ? "bg-primary text-white" : "bg-surface-container-low text-gray-700 hover:bg-purple-50 hover:text-primary"
            )}
          >
            <ThumbsUp className="w-3.5 h-3.5" /> Hữu ích ({place.helpfulCount})
          </button>

          <button
            type="button"
            onClick={() => onVerify(place)}
            disabled={verifying}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold hover:bg-emerald-100 transition disabled:opacity-60"
          >
            <CheckCircle2 className="w-3.5 h-3.5" /> Vẫn mở · Giá chuẩn
          </button>

          <button
            type="button"
            onClick={() => onShareZalo(place)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 text-gray-700 text-xs font-bold hover:bg-gray-50 transition"
          >
            <Share2 className="w-3.5 h-3.5" /> Chép gửi Zalo
          </button>
        </div>

        <div className="flex items-center justify-between text-[11px] text-gray-400 pt-1">
          <span>
            {place.verifiedByName ? `Kiểm chứng gần nhất bởi ${place.verifiedByName}` : place.createdByName ? `Chia sẻ bởi ${place.createdByName}` : "Dữ liệu Cẩm nang Lưu Xá"}
          </span>
          <div className="flex items-center gap-1">
            {place.canEdit && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEdit(place);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-gray-600 font-bold hover:bg-purple-50 hover:text-primary"
              >
                <Pencil className="w-3.5 h-3.5" /> Sửa / Chỉnh ghim
              </button>
            )}
            {place.canDelete && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onDelete(place);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-rose-600 font-bold hover:bg-rose-50"
              >
                <Trash2 className="w-3.5 h-3.5" /> Xóa
              </button>
            )}
          </div>
        </div>
      </div>
    </MobileDrawer>
  );
}
