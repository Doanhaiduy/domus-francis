"use client";

import dynamic from "next/dynamic";
import React from "react";
import { Compass } from "lucide-react";
import type { DormTour3DProps } from "./DormTour3D";

const DormTour3DDynamic = dynamic(() => import("./DormTour3D").then((m) => m.DormTour3D), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full min-h-[540px] rounded-3xl bg-gradient-to-br from-purple-950 via-slate-900 to-indigo-950 border border-purple-200/30 flex flex-col items-center justify-center gap-3 text-white p-6">
      <div className="w-12 h-12 rounded-2xl bg-white/10 flex items-center justify-center animate-spin">
        <Compass className="w-6 h-6 text-amber-300" />
      </div>
      <p className="text-sm font-bold">Đang dựng mô hình 3D nhà lưu xá...</p>
      <p className="text-xs text-purple-200/80">Vui lòng chờ một lát để tải xong khung cảnh</p>
    </div>
  ),
});

export const DormTour3DLoader: React.FC<DormTour3DProps> = (props) => {
  return <DormTour3DDynamic {...props} />;
};
