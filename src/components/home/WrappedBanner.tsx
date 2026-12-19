"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
import { useSession } from "@/lib/session";
import { useWrappedConfig } from "@/lib/data/community-fun";

/** Thanh nổi bật trên Trang chủ khi Admin bật Lưu Xá Wrapped cuối năm. */
export function WrappedBanner() {
  const { session } = useSession();
  const { data: cfg } = useWrappedConfig(!!session?.member);

  if (!cfg?.enabled) return null;

  return (
    <Link
      href="/goc-vui?tab=wrapped"
      className="block rounded-3xl p-4 sm:p-5 shadow-md hover:shadow-lg transition-all relative overflow-hidden group"
      style={{ background: "linear-gradient(135deg,#1e1b4b 0%,#5f3add 55%,#be185d 100%)" }}
    >
      <div className="pointer-events-none absolute -right-10 -top-10 w-44 h-44 rounded-full bg-[#fde68a]/20 blur-2xl group-hover:scale-110 transition-transform" />
      <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#fde68a]">
            <Sparkles className="w-3.5 h-3.5" /> Lưu Xá Wrapped {cfg.year}
          </span>
          <h2 className="text-base sm:text-lg font-extrabold text-[#ffffff] leading-snug">
            Cùng nhìn lại 1 năm qua của bạn &amp; Lưu Xá!
          </h2>
          <p className="text-xs text-[#e9d5ff] line-clamp-2">{cfg.message}</p>
        </div>
        <span className="shrink-0 self-start sm:self-center inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-[#ffffff] text-[#4c1d95] text-xs font-extrabold shadow-xs group-hover:translate-x-0.5 transition-transform">
          Xem ngay <ArrowRight className="w-3.5 h-3.5" />
        </span>
      </div>
    </Link>
  );
}
