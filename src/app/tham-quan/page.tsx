"use client";

import React from "react";
import Link from "next/link";
import useSWR from "swr";
import { Boxes, Building2, ExternalLink, Globe, Lock, Settings2 } from "lucide-react";
import { useSession } from "@/lib/session";
import { swrFetcher } from "@/lib/api";
import { refreshSettings, settingsApi, useOrgSettings } from "@/lib/data/settings";
import { DormTour3DLoader } from "@/components/tour3d/DormTour3DLoader";
import type { TourBoardData } from "@/components/tour3d/boardData";
import type { DogNames } from "@/components/tour3d/dogs";
import type { FurnitureItem } from "@/components/tour3d/furnitureData";

export default function ThamQuanNoiBoPage() {
  const { can } = useSession();
  const { org } = useOrgSettings();
  const canManage = can("setting.write");
  const canReadBoard = can("member.read");
  const { data: boardData } = useSWR<TourBoardData>(canReadBoard ? "/api/v1/tour3d/board" : null, swrFetcher, {
    revalidateOnFocus: false,
  });
  const isPublic = org.values?.["org.tour_3d_public"] === true;
  const savedFurniture = org.values?.["org.tour_3d_furniture"];
  const savedDogNames = org.values?.["org.tour_3d_dogs"];
  const savedShowGrotto = org.values?.["org.tour_3d_show_grotto"] !== false;

  const handleSaveFurniture = async (items: FurnitureItem[]) => {
    await settingsApi.save([{ key: "org.tour_3d_furniture", value: items }]);
    await refreshSettings();
  };

  const handleSaveDogNames = async (names: DogNames) => {
    await settingsApi.save([{ key: "org.tour_3d_dogs", value: names }]);
    await refreshSettings();
  };

  const handleSaveShowGrotto = async (show: boolean) => {
    await settingsApi.save([{ key: "org.tour_3d_show_grotto", value: show }]);
    await refreshSettings();
  };

  return (
    <div className="flex flex-col w-full gap-4 pb-8">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white p-4 sm:p-5 rounded-3xl border border-purple-50 shadow-xs">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-2xl bg-purple-100 text-primary flex items-center justify-center shrink-0">
            <Boxes className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight">Tham Quan Lưu Xá 3D</h1>
              {isPublic ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <Globe className="w-3 h-3" /> Đang công khai
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-purple-50 text-primary border border-purple-200">
                  <Lock className="w-3 h-3" /> Chỉ nội bộ
                </span>
              )}
            </div>
            <p className="text-xs text-gray-500 mt-0.5">
              Đi bộ khám phá khuôn viên, hang đá Đức Mẹ, nhà để xe, phòng ở Tầng 1 &amp; Tầng 2 theo sơ đồ thực tế.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/so-do-nha"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-purple-200 text-xs font-bold text-primary hover:bg-purple-50 transition"
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>Sơ đồ 2D</span>
          </Link>
          {isPublic && (
            <Link
              href="/tham-quan-nha"
              target="_blank"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-emerald-200 bg-emerald-50 text-xs font-bold text-emerald-700 hover:bg-emerald-100 transition"
            >
              <span>Xem bản công khai</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          )}
          {canManage && (
            <Link
              href="/quan-tri?tab=modules"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-purple-50 text-xs font-bold text-gray-700 hover:bg-purple-100 transition"
              title="Bật hoặc tắt chế độ công khai trang Tham quan 3D"
            >
              <Settings2 className="w-3.5 h-3.5 text-primary" />
              <span>Cài đặt công khai</span>
            </Link>
          )}
        </div>
      </div>

      <DormTour3DLoader
        houseName={org.houseName || "Lưu Xá Phanxicô"}
        initialFurniture={savedFurniture}
        initialDogNames={savedDogNames}
        initialShowGrotto={savedShowGrotto}
        boardData={boardData}
        canEditLayout={canManage}
        onSaveFurniture={canManage ? handleSaveFurniture : undefined}
        onSaveDogNames={canManage ? handleSaveDogNames : undefined}
        onSaveShowGrotto={canManage ? handleSaveShowGrotto : undefined}
        className="h-[62dvh] min-h-[420px] sm:h-[calc(100vh-13.5rem)] sm:min-h-[540px]"
      />
    </div>
  );
}
