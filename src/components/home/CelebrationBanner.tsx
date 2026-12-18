"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Cake, Gift, Sparkles } from "lucide-react";
import { useSession } from "@/lib/session";
import { useCelebrations } from "@/lib/data/celebrations";
import type { CelebrationItemDto } from "@/lib/types/celebrations";
import { CelebrationCardModal } from "@/components/celebrations/CelebrationCardModal";

export function CelebrationBanner() {
  const { session } = useSession();
  const { data } = useCelebrations(!!session?.member);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const soon = (data?.items ?? []).filter((i) => i.daysUntil >= 0 && i.daysUntil <= 3);
  if (soon.length === 0) return null;

  const activeItem: CelebrationItemDto | null = selectedKey ? data?.items.find((i) => i.key === selectedKey) ?? null : null;

  return (
    <>
      <div className="rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-50 via-white to-pink-50 p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-pink-500 to-amber-500 text-white flex items-center justify-center shrink-0 shadow-xs">
            <Gift className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-amber-800 uppercase tracking-wider flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" /> Dịp vui cộng đoàn
            </p>
            <div className="flex flex-wrap gap-1.5 mt-1.5">
              {soon.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => setSelectedKey(c.key)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white border border-amber-200 hover:border-primary text-xs font-bold text-gray-900 shadow-2xs transition"
                >
                  {c.occasion === "birthday" ? <Cake className="w-3.5 h-3.5 text-pink-500" /> : <span>✝️</span>}
                  <span>{c.displayName}</span>
                  <span className="text-[11px] font-semibold text-amber-700">
                    {c.occasion === "birthday" ? "Sinh nhật" : `Bổn mạng (${c.holyName})`} · {c.daysUntil === 0 ? "Hôm nay!" : `còn ${c.daysUntil} ngày`}
                  </span>
                  {c.wishes.length > 0 && (
                    <span className="px-1.5 py-0.2 rounded-full bg-pink-100 text-pink-700 text-[10px] font-extrabold">{c.wishes.length}</span>
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>
        <Link href="/goc-vui?tab=chuc-mung" className="text-xs font-bold text-primary hover:underline shrink-0 self-end sm:self-center">
          Xem tất cả thiệp →
        </Link>
      </div>

      <CelebrationCardModal item={activeItem} meId={data?.meId ?? null} onClose={() => setSelectedKey(null)} />
    </>
  );
}
