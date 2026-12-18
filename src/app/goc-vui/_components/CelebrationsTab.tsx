"use client";

import React, { useState } from "react";
import { Cake, Gift, MessageCircleHeart, Sparkles } from "lucide-react";
import { useSession } from "@/lib/session";
import { cn } from "@/lib/utils";
import { useCelebrations } from "@/lib/data/celebrations";
import type { CelebrationItemDto } from "@/lib/types/celebrations";
import { CelebrationCardModal } from "@/components/celebrations/CelebrationCardModal";

const fmtDm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

export default function CelebrationsTab() {
  const { session } = useSession();
  const { data, isLoading } = useCelebrations(!!session?.member);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "birthday" | "patron_feast">("all");

  const items = (data?.items ?? []).filter((i) => filter === "all" || i.occasion === filter);
  const activeItem: CelebrationItemDto | null = selectedKey ? data?.items.find((i) => i.key === selectedKey) ?? null : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-extrabold text-gray-900 flex items-center gap-2">
            <Gift className="w-4 h-4 text-pink-500" /> Sinh nhật &amp; Lễ Bổn mạng sắp tới (21 ngày)
          </h2>
          <p className="text-xs text-gray-500 mt-0.5">Bấm vào từng thẻ để viết lời chúc, thả pháo giấy và tải Thiệp Kỷ Niệm PNG.</p>
        </div>
        <div className="flex gap-1.5">
          {(
            [
              ["all", "Tất cả"],
              ["birthday", "🎂 Sinh nhật"],
              ["patron_feast", "✝️ Bổn mạng"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setFilter(k)}
              className={cn("px-3 py-1.5 rounded-xl text-xs font-bold transition", filter === k ? "bg-primary text-white" : "bg-white border border-purple-100 text-gray-700 hover:bg-purple-50")}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {isLoading && !data ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {[0, 1, 2].map((i) => <div key={i} className="shimmer-box h-36 rounded-3xl" />)}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-3xl bg-white border border-dashed border-purple-200 p-10 text-center text-xs text-gray-500">
          Không có sinh nhật hay lễ Bổn mạng nào trong khoảng 3 tuần tới (hoặc thành viên chưa cập nhật ngày sinh / Tên Thánh trong Hồ sơ).
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {items.map((c) => {
            const isToday = c.daysUntil === 0;
            return (
              <button
                key={c.key}
                type="button"
                onClick={() => setSelectedKey(c.key)}
                className={cn(
                  "text-left rounded-3xl border p-5 shadow-xs hover:shadow-md transition flex flex-col gap-3 min-w-0",
                  isToday ? "bg-gradient-to-br from-amber-50 via-white to-pink-50 border-amber-300" : "bg-white border-purple-50"
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    {c.avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={c.avatarUrl} alt="" className="w-11 h-11 rounded-2xl object-cover shrink-0" />
                    ) : (
                      <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-purple-500 to-pink-500 text-white font-extrabold text-sm flex items-center justify-center shrink-0">
                        {c.displayName.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-gray-900 truncate">{c.fullName}</p>
                      <p className="text-xs text-gray-500 truncate">
                        {c.occasion === "birthday" ? `Sinh nhật · ${fmtDm(c.dateIso)}` : `${c.feastTitle ?? c.holyName} · ${fmtDm(c.dateIso)}`}
                      </p>
                    </div>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold",
                      isToday
                        ? "bg-pink-500 text-white"
                        : c.daysUntil > 0
                          ? "bg-purple-50 text-primary"
                          : "bg-gray-100 text-gray-600"
                    )}
                  >
                    {isToday ? "Hôm nay 🎉" : c.daysUntil > 0 ? `Còn ${c.daysUntil} ngày` : `${Math.abs(c.daysUntil)} ngày trước`}
                  </span>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-gray-100 text-xs mt-auto">
                  <span className="inline-flex items-center gap-1.5 text-gray-600 font-semibold">
                    {c.occasion === "birthday" ? <Cake className="w-3.5 h-3.5 text-pink-500" /> : <Sparkles className="w-3.5 h-3.5 text-amber-500" />}
                    {c.wishes.length} lời chúc
                  </span>
                  <span className="inline-flex items-center gap-1 text-primary font-bold">
                    <MessageCircleHeart className="w-3.5 h-3.5" />
                    {c.myWishId ? "Xem / Sửa lời chúc" : data?.meId === c.memberId ? "Mở thiệp của bạn" : "Gửi lời chúc →"}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      <CelebrationCardModal item={activeItem} meId={data?.meId ?? null} onClose={() => setSelectedKey(null)} />
    </div>
  );
}
