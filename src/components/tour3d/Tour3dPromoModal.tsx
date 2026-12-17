"use client";

import React, { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Sparkles, Compass, Eye, Maximize2, ArrowRight, X } from "lucide-react";

export interface Tour3dPromoModalProps {
  href: "/tham-quan" | "/tham-quan-nha";
  enabled?: boolean;
  userScope?: string;
}

export const Tour3dPromoModal: React.FC<Tour3dPromoModalProps> = ({
  href,
  enabled = true,
  userScope,
}) => {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const storageKey = `luuxa-promo-tour3d-v1:${userScope || "guest"}`;

  const markSeen = () => {
    try {
      window.localStorage.setItem(storageKey, "1");
    } catch {
      // Bỏ qua nếu trình duyệt chặn localStorage (chế độ riêng tư)
    }
  };

  useEffect(() => {
    if (!enabled) return;

    const alreadyOnTour = pathname === href || pathname?.startsWith(`${href}/`);
    if (alreadyOnTour) {
      markSeen();
      return;
    }

    try {
      if (window.localStorage.getItem(storageKey) === "1") {
        return;
      }
    } catch {
      return;
    }

    const timer = window.setTimeout(() => {
      markSeen();
      setOpen(true);
    }, 700);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, href, pathname, storageKey]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        markSeen();
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, storageKey]);

  if (!open) return null;

  const handleClose = () => {
    markSeen();
    setOpen(false);
  };

  const handleExplore = () => {
    markSeen();
    setOpen(false);
    router.push(href);
  };

  return (
    <div
      className="fixed inset-0 z-[55] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tour3d-promo-title"
      onClick={handleClose}
    >
      <div
        className="relative w-full max-w-md rounded-2xl bg-white text-gray-900 border border-gray-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header gradient cố định tương phản cao */}
        <div className="relative bg-gradient-to-br from-[#4d2dbf] via-[#5f3add] to-[#7c3aed] px-6 pt-6 pb-5 text-[#ffffff]">
          <button
            type="button"
            onClick={handleClose}
            aria-label="Đóng thông báo"
            className="absolute top-3.5 right-3.5 p-1.5 rounded-full bg-white/15 hover:bg-white/25 text-[#ffffff] transition"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/20 text-[#ffffff] text-[11px] font-bold uppercase tracking-wider mb-3">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Tính năng mới</span>
          </div>

          <h2 id="tour3d-promo-title" className="text-xl font-extrabold leading-snug text-[#ffffff]">
            Tham quan Lưu xá 3D trực quan
          </h2>
          <p className="mt-1.5 text-sm text-[#ede9fe] leading-relaxed">
            Trải nghiệm dạo bước quanh khuôn viên, nhà nguyện và từng phòng ở của Lưu xá Phanxicô ngay trên web.
          </p>
        </div>

        {/* Nội dung nổi bật */}
        <div className="p-6 space-y-4">
          <ul className="space-y-3 text-sm text-gray-700">
            <li className="flex items-start gap-3">
              <span className="mt-0.5 p-1.5 rounded-lg bg-violet-100 text-violet-700 shrink-0">
                <Compass className="w-4 h-4" />
              </span>
              <span>
                Điều khiển nhân vật đi tự do với góc nhìn thứ 1, thứ 3 hoặc thu phóng tổng quan toàn ngôi nhà.
              </span>
            </li>
            <li className="flex items-start gap-3">
              <span className="mt-0.5 p-1.5 rounded-lg bg-amber-100 text-amber-700 shrink-0">
                <Eye className="w-4 h-4" />
              </span>
              <span>
                Chuyển nhanh ánh sáng Ban ngày / Buổi tối và dịch chuyển tức thì đến từng phòng, nhà nguyện.
              </span>
            </li>
            <li className="flex items-start gap-3">
              <span className="mt-0.5 p-1.5 rounded-lg bg-sky-100 text-sky-700 shrink-0">
                <Maximize2 className="w-4 h-4" />
              </span>
              <span>
                Hỗ trợ xoay nhìn cảm ứng và phóng to toàn màn hình mượt mà trên cả điện thoại lẫn máy tính.
              </span>
            </li>
          </ul>

          <div className="pt-2 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2.5 rounded-xl text-sm font-semibold text-gray-600 hover:bg-gray-100 transition"
            >
              Để sau
            </button>
            <button
              type="button"
              onClick={handleExplore}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold bg-[#5f3add] hover:bg-[#4d2dbf] text-[#ffffff] shadow-md transition"
            >
              <span>Khám phá ngay</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
