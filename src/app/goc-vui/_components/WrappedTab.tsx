"use client";

import React, { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Download, Sparkles } from "lucide-react";
import { useSession } from "@/lib/session";
import { cn } from "@/lib/utils";
import { AnimatedNumber } from "@/components/ui/AnimatedNumber";
import { CustomSelect, type SelectOption } from "@/components/ui/FormControls";
import { useWrapped } from "@/lib/data/community-fun";
import type { WrappedDto } from "@/lib/types/community-fun";

function downloadWrappedSummary(d: WrappedDto) {
  const w = 1080;
  const h = 1350;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return;

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, "#1e1b4b");
  grad.addColorStop(0.5, "#5f3add");
  grad.addColorStop(1, "#be185d");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = "#fde68a";
  ctx.font = "bold 30px 'Be Vietnam Pro', sans-serif";
  ctx.fillText(`LƯU XÁ WRAPPED ${d.year}`, 70, 96);

  ctx.fillStyle = "#ffffff";
  ctx.font = "800 50px 'Be Vietnam Pro', sans-serif";
  ctx.fillText(`Hành trình của ${d.memberName}`, 70, 160);

  const cards: { label: string; value: string; sub: string }[] = [
    { label: "Bữa cơm sum vầy", value: `${d.community.mealsServed.toLocaleString("vi-VN")} suất`, sub: `Bạn đã góp mặt ${d.me.mealsRegistered} bữa` },
    { label: "Thánh lễ & Phụng vụ", value: `${d.community.massCheckins.toLocaleString("vi-VN")} lượt`, sub: `Bạn check-in ${d.me.massCheckins} Thánh lễ` },
    { label: "Hiệp thông cầu nguyện", value: `${d.community.prayerAmens.toLocaleString("vi-VN")} lượt`, sub: `${d.community.prayerIntentions} ý chỉ đã dâng` },
    { label: "Khoảnh khắc lưu giữ", value: `${d.community.photosCount.toLocaleString("vi-VN")} ảnh`, sub: `${d.community.albumsCount} album cộng đoàn` },
    { label: "Trực nhật & Phục vụ", value: `${d.community.dutyWeeks} tuần`, sub: `Bạn đã trực ${d.me.dutyWeeks} tuần · ${d.me.eventAttendances} sự kiện` },
    { label: "Gắn kết & Niềm vui", value: `${d.community.celebrationWishes} lời chúc`, sub: `${d.community.quizAttempts} lượt đố vui · ${d.me.spiritualLogs} ngày cầu nguyện` },
  ];

  cards.forEach((card, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = 70 + col * 485;
    const y = 240 + row * 310;
    ctx.fillStyle = "rgba(255,255,255,0.14)";
    ctx.beginPath();
    ctx.roundRect(x, y, 455, 275, 32);
    ctx.fill();

    ctx.fillStyle = "#fde68a";
    ctx.font = "bold 24px 'Be Vietnam Pro', sans-serif";
    ctx.fillText(card.label, x + 32, y + 62);

    ctx.fillStyle = "#ffffff";
    ctx.font = "800 44px 'Be Vietnam Pro', sans-serif";
    ctx.fillText(card.value, x + 32, y + 145);

    ctx.fillStyle = "#e9d5ff";
    ctx.font = "500 22px 'Be Vietnam Pro', sans-serif";
    ctx.fillText(card.sub, x + 32, y + 218);
  });

  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.font = "600 24px 'Be Vietnam Pro', sans-serif";
  ctx.fillText("Lưu Xá Phanxicô · Pax et Bonum", 70, h - 56);

  const link = document.createElement("a");
  link.download = `luu-xa-wrapped-${d.year}.png`;
  link.href = c.toDataURL("image/png");
  link.click();
}

export default function WrappedTab() {
  const { session } = useSession();
  const currentYear = new Date().getFullYear();
  const [year, setYear] = useState(currentYear);
  const { data, isLoading } = useWrapped(year, !!session?.member);
  const [slide, setSlide] = useState(0);

  const yearOptions: SelectOption<number>[] = [currentYear, currentYear - 1, currentYear - 2].map((y) => ({
    value: y,
    label: `Năm ${y}`,
  }));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") setSlide((s) => Math.min(6, s + 1));
      if (e.key === "ArrowLeft") setSlide((s) => Math.max(0, s - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (isLoading || !data) {
    return <div className="shimmer-box h-[420px] rounded-3xl" />;
  }

  const slides: {
    eye: string;
    title: string;
    mainValue?: number;
    mainSuffix?: string;
    sub: string;
    badge: string;
    bg: string;
  }[] = [
    {
      eye: `LƯU XÁ WRAPPED ${data.year}`,
      title: `Chào ${data.memberName}, cùng nhìn lại một năm bên nhau`,
      sub: `Năm ${data.year} là hành trình của học tập, bữa cơm nhà chung, giờ kinh tối và biết bao kỷ niệm đáng nhớ.`,
      badge: "Bấm mũi tên hoặc chạm hai bên để xem tiếp →",
      bg: "linear-gradient(135deg,#1e1b4b 0%,#4c1d95 55%,#7c3aed 100%)",
    },
    {
      eye: "BỮA CƠM NHÀ CHUNG",
      title: "Tổng suất cơm cả nhà đã quây quần",
      mainValue: data.community.mealsServed,
      mainSuffix: " suất",
      sub: `Riêng bạn đã đăng ký dùng cơm ${data.me.mealsRegistered.toLocaleString("vi-VN")} bữa cùng anh em trong năm ${data.year}.`,
      badge: "🍲 Cảm ơn Ban Ẩm thực và những người giữ bếp!",
      bg: "linear-gradient(135deg,#7c2d12 0%,#c2410c 55%,#f59e0b 100%)",
    },
    {
      eye: "ĐỨC TIN & HIỆP THÔNG",
      title: "Lượt Thánh lễ anh em đã check-in",
      mainValue: data.community.massCheckins,
      mainSuffix: " lượt",
      sub: `Bạn đã tham dự ${data.me.massCheckins} Thánh lễ · Cả nhà cùng dâng ${data.community.prayerIntentions} ý cầu nguyện với ${data.community.prayerAmens} lượt hiệp thông.`,
      badge: `🙏 Bạn có ${data.me.spiritualLogs} ngày ghi nhật ký Hái Lộc / Mân Côi / Xét mình`,
      bg: "linear-gradient(135deg,#1e3a8a 0%,#3730a3 55%,#6366f1 100%)",
    },
    {
      eye: "PHỤC VỤ & GÓP SỨC",
      title: "Tuần trực vệ sinh giữ nhà sạch đẹp",
      mainValue: data.community.dutyWeeks,
      mainSuffix: " tuần",
      sub: `Bạn đã trực ${data.me.dutyWeeks} tuần và điểm danh tham gia ${data.me.eventAttendances} sự kiện cộng đoàn.`,
      badge: `📅 Tổng ${data.community.eventAttendances.toLocaleString("vi-VN")} lượt anh em tham gia sự kiện`,
      bg: "linear-gradient(135deg,#064e3b 0%,#047857 55%,#10b981 100%)",
    },
    {
      eye: "KHOẢNH KHẮC LƯU GIỮ",
      title: "Tấm ảnh đã chụp lại thanh xuân",
      mainValue: data.community.photosCount,
      mainSuffix: " ảnh",
      sub: data.community.topAlbum
        ? `Album nổi bật nhất năm: “${data.community.topAlbum.title}” (${data.community.topAlbum.photosCount} ảnh · ${data.community.topAlbum.likesCount} tim).`
        : `Trong tổng cộng ${data.community.albumsCount} album của cả nhà.`,
      badge: "📸 Thanh xuân Lưu Xá không thể phai mờ",
      bg: "linear-gradient(135deg,#831843 0%,#be185d 55%,#ec4899 100%)",
    },
    {
      eye: "NIỀM VUI & TRI ÂN",
      title: "Lời chúc sinh nhật & Bổn mạng đã trao",
      mainValue: data.community.celebrationWishes,
      mainSuffix: " lời chúc",
      sub: `Bạn đã gửi ${data.me.wishesSent} lời chúc tới anh em và tham gia ${data.me.quizAttempts} lượt Đố vui cuối tuần.`,
      badge: "🎉 Sống trong tình huynh đệ Phanxicô",
      bg: "linear-gradient(135deg,#4c1d95 0%,#9333ea 55%,#db2777 100%)",
    },
    {
      eye: `TỔNG KẾT ${data.year}`,
      title: `Cảm ơn ${data.memberName} vì đã là một phần của Lưu Xá!`,
      sub: "Chúc bạn luôn giữ được ngọn lửa nhiệt huyết, đức tin vững vàng và tình anh em gắn bó.",
      badge: "✨ Bấm nút bên dưới để tải ảnh tổng kết kỷ niệm",
      bg: "linear-gradient(135deg,#0f172a 0%,#312e81 55%,#5f3add 100%)",
    },
  ];

  const cur = slides[slide];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-extrabold text-gray-900 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-primary" /> Lưu Xá Wrapped — Nhìn lại 1 năm
          </h2>
          <p className="text-xs text-gray-500">Tổng hợp từ dữ liệu sinh hoạt thật của bạn và cộng đoàn.</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-32">
            <CustomSelect
              value={year}
              onChange={(y) => {
                setYear(y);
                setSlide(0);
              }}
              options={yearOptions}
            />
          </div>
          <button
            type="button"
            onClick={() => downloadWrappedSummary(data)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary-container transition"
          >
            <Download className="w-3.5 h-3.5" /> Tải ảnh tổng kết
          </button>
        </div>
      </div>

      {/* STORY CARD */}
      <div className="max-w-xl mx-auto">
        <div
          className="relative rounded-3xl p-6 sm:p-8 min-h-[420px] flex flex-col justify-between shadow-xl overflow-hidden select-none"
          style={{ background: cur.bg }}
        >
          {/* Progress bars */}
          <div className="flex gap-1.5 relative z-10">
            {slides.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setSlide(idx)}
                aria-label={`Slide ${idx + 1}`}
                className={cn("h-1.5 flex-1 rounded-full transition", idx <= slide ? "bg-[#ffffff]" : "bg-[#ffffff]/30")}
              />
            ))}
          </div>

          <div className="my-auto py-8 space-y-4 relative z-10 text-center">
            <span className="inline-block text-xs font-extrabold uppercase tracking-widest text-[#fde68a]">{cur.eye}</span>
            <h3 className="text-xl sm:text-2xl font-extrabold text-[#ffffff] leading-snug">{cur.title}</h3>
            {cur.mainValue !== undefined && (
              <div className="text-5xl sm:text-6xl font-black text-[#ffffff] tracking-tight">
                <AnimatedNumber value={cur.mainValue} suffix={cur.mainSuffix} />
              </div>
            )}
            <p className="text-sm text-[#e9d5ff] leading-relaxed max-w-md mx-auto">{cur.sub}</p>
          </div>

          <div className="relative z-10 flex items-center justify-between gap-2 pt-3 border-t border-[#ffffff]/15">
            <button
              type="button"
              disabled={slide === 0}
              onClick={() => setSlide((s) => Math.max(0, s - 1))}
              className="p-2 rounded-xl bg-[#ffffff]/15 text-[#ffffff] hover:bg-[#ffffff]/25 disabled:opacity-30 transition"
              aria-label="Slide trước"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-[11px] font-bold text-[#fde68a] text-center truncate px-2">{cur.badge}</span>
            <button
              type="button"
              disabled={slide === slides.length - 1}
              onClick={() => setSlide((s) => Math.min(slides.length - 1, s + 1))}
              className="p-2 rounded-xl bg-[#ffffff]/15 text-[#ffffff] hover:bg-[#ffffff]/25 disabled:opacity-30 transition"
              aria-label="Slide tiếp"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
