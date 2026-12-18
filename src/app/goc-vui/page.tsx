"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Cake, Dices, HelpCircle, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import CelebrationsTab from "./_components/CelebrationsTab";
import WheelAndSantaTab from "./_components/WheelAndSantaTab";
import QuizTab from "./_components/QuizTab";
import WrappedTab from "./_components/WrappedTab";

type Tab = "chuc-mung" | "vong-quay" | "do-vui" | "wrapped";

const TABS: { key: Tab; label: string; icon: React.ReactNode }[] = [
  { key: "chuc-mung", label: "Sinh nhật & Bổn mạng", icon: <Cake className="w-3.5 h-3.5" /> },
  { key: "vong-quay", label: "Vòng quay & Thiên Thần", icon: <Dices className="w-3.5 h-3.5" /> },
  { key: "do-vui", label: "Đố vui cuối tuần", icon: <HelpCircle className="w-3.5 h-3.5" /> },
  { key: "wrapped", label: "Lưu Xá Wrapped", icon: <Sparkles className="w-3.5 h-3.5" /> },
];

function GocVuiContent() {
  const sp = useSearchParams();
  const [tab, setTab] = useState<Tab>("chuc-mung");

  useEffect(() => {
    const t = sp.get("tab");
    if (t === "chuc-mung" || t === "vong-quay" || t === "do-vui" || t === "wrapped") setTab(t);
  }, [sp]);

  const switchTab = (next: Tab) => {
    setTab(next);
    try {
      window.history.replaceState(null, "", `/goc-vui?tab=${next}`);
    } catch {
      /* bỏ qua */
    }
  };

  return (
    <div className="flex flex-col w-full gap-6">
      <div className="page-head bg-white p-5 sm:p-6 rounded-3xl border border-purple-50 shadow-xs">
        <div>
          <div className="text-xs text-primary font-bold uppercase tracking-wider mb-1 flex items-center gap-1.5">
            <Sparkles className="w-4 h-4" />
            <span>Gắn kết &amp; Giải trí lành mạnh · Lưu Xá Phanxicô</span>
          </div>
          <h1 className="text-2xl lg:text-3xl font-extrabold text-gray-900 tracking-tight">Góc Sinh Hoạt</h1>
          <p className="text-sm text-gray-500 mt-1">
            Gửi thiệp chúc mừng anh em, quay vòng may mắn, bốc thăm Thiên Thần Hộ Mệnh, đố vui cuối tuần và nhìn lại 1 năm Lưu Xá Wrapped.
          </p>
        </div>
      </div>

      <div role="tablist" className="flex flex-wrap p-1 rounded-xl bg-gray-100 gap-1 self-start">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => switchTab(t.key)}
            className={cn(
              "inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition",
              tab === t.key ? "bg-white text-primary shadow-sm" : "text-gray-500 hover:text-gray-800"
            )}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>

      {tab === "chuc-mung" && <CelebrationsTab />}
      {tab === "vong-quay" && <WheelAndSantaTab />}
      {tab === "do-vui" && <QuizTab />}
      {tab === "wrapped" && <WrappedTab />}
    </div>
  );
}

export default function GocVuiPage() {
  return (
    <Suspense fallback={<div className="shimmer-box h-64 rounded-3xl" />}>
      <GocVuiContent />
    </Suspense>
  );
}
