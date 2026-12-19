"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Download, EyeOff, Home, Loader2, Sparkles, TrendingDown, TrendingUp, User, Wand2 } from "lucide-react";
import { useSession } from "@/lib/session";
import { useApp } from "@/lib/store";
import { errorMessage } from "@/lib/api";
import { cn } from "@/lib/utils";
import { AnimatedNumber } from "@/components/ui/AnimatedNumber";
import { CustomSelect, type SelectOption } from "@/components/ui/FormControls";
import { useWrapped, useWrappedConfig } from "@/lib/data/community-fun";
import { aiApi, useAiTask } from "@/lib/data/ai";
import { buildCommunityStory, buildPersonalStory, fmtVnd } from "@/lib/wrapped-story";
import type { WrappedDto } from "@/lib/types/community-fun";
import type { WrappedInsightOutput } from "@/lib/types/ai";

type Scope = "personal" | "community";

interface SlideDef {
  eye: string;
  title: string;
  mainValue?: number;
  mainSuffix?: string;
  mainText?: string;
  sub: string;
  extra?: React.ReactNode;
  badge: string;
  bg: string;
}

function downloadWrappedPng(d: WrappedDto, scope: Scope, personaTitle?: string) {
  const w = 1080;
  const h = 1350;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return;

  const grad = ctx.createLinearGradient(0, 0, w, h);
  if (scope === "personal") {
    grad.addColorStop(0, "#1e1b4b");
    grad.addColorStop(0.55, "#5f3add");
    grad.addColorStop(1, "#be185d");
  } else {
    grad.addColorStop(0, "#0f172a");
    grad.addColorStop(0.5, "#1d4ed8");
    grad.addColorStop(1, "#047857");
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = "#fde68a";
  ctx.font = "bold 28px 'Be Vietnam Pro', sans-serif";
  ctx.fillText(scope === "personal" ? `LƯU XÁ WRAPPED ${d.year} · CÁ NHÂN` : `BÁO CÁO NĂM ${d.year} · TOÀN LƯU XÁ`, 70, 92);

  ctx.fillStyle = "#ffffff";
  ctx.font = "800 48px 'Be Vietnam Pro', sans-serif";
  ctx.fillText(scope === "personal" ? `Hành trình của ${d.memberName}` : "Toàn cảnh Lưu Xá Phanxicô", 70, 155);

  if (personaTitle) {
    ctx.fillStyle = "#e9d5ff";
    ctx.font = "700 28px 'Be Vietnam Pro', sans-serif";
    ctx.fillText(personaTitle, 70, 205);
  }

  const cards =
    scope === "personal"
      ? [
          {
            label: "Đi lễ & Phụng vụ",
            value: `${d.me.mass.checkedIn} Thánh lễ`,
            sub: d.comparison.massAvg !== null ? `TB nhà: ${d.comparison.massAvg} lễ` : d.me.mass.topChurch ?? "Hiệp thông mỗi Chúa Nhật",
          },
          {
            label: "Chuyên cần sự kiện",
            value: d.me.attendance.ratePct !== null ? `${d.me.attendance.ratePct}%` : "Chưa có",
            sub: `${d.me.attendance.present} đúng giờ · ${d.me.attendance.late} muộn · ${d.me.attendance.absent} vắng`,
          },
          {
            label: "Trực nhật vệ sinh",
            value: `${d.me.duty.weeks} tuần`,
            sub: d.me.duty.avgScore !== null ? `Điểm TB: ${d.me.duty.avgScore}/10` : "Chưa có điểm đánh giá",
          },
          {
            label: "Quỹ & Ủng hộ",
            value: fmtVnd(d.me.finance.duesPaidVnd),
            sub: `Đúng hạn: ${d.me.finance.paidOnTimeCount} · Trễ: ${d.me.finance.paidLateCount}${d.me.finance.donationsTotalVnd > 0 ? ` · Ủng hộ ${fmtVnd(d.me.finance.donationsTotalVnd)}` : ""}`,
          },
          {
            label: "Học tập",
            value: d.me.academic.gpa4 !== null ? `${d.me.academic.gpa4.toFixed(2)}/4` : "Chưa cập nhật",
            sub: `${d.me.academic.creditsPassed} tín chỉ đạt${d.me.academic.hasScholarship ? " · Học bổng" : ""}`,
          },
          {
            label: "Tinh thần & Gắn kết",
            value: `${d.me.spiritCommunity.spiritualLogs} ngày`,
            sub: `${d.me.spiritCommunity.wishesSent} lời chúc gửi · ${d.me.spiritCommunity.photosUploaded} ảnh`,
          },
        ]
      : [
          { label: "Tổng Thu quỹ nhà", value: fmtVnd(d.community.finance.totalInVnd), sub: `Thu quỹ: ${fmtVnd(d.community.finance.duesCollectedVnd)}` },
          { label: "Tổng Chi quỹ nhà", value: fmtVnd(d.community.finance.totalOutVnd), sub: `Chênh lệch: ${fmtVnd(d.community.finance.netVnd)}` },
          { label: "Thánh lễ & Cầu nguyện", value: `${d.community.massCheckins.toLocaleString("vi-VN")} lượt`, sub: `${d.community.prayerAmens.toLocaleString("vi-VN")} hiệp thông · ${d.community.rosaryDecades} chục kinh` },
          { label: "Sự kiện & Trực nhật", value: `${d.community.eventsCompleted} sự kiện`, sub: `${d.community.dutyWeeks} tuần trực · ${d.community.eventAttendances.toLocaleString("vi-VN")} lượt tham dự` },
          { label: "Thành tích học tập", value: d.community.avgGpa4 !== null ? `TB ${d.community.avgGpa4.toFixed(2)}/4` : `${d.community.academicRecordsCount} bảng điểm`, sub: `${d.community.scholarshipCount} lượt đạt học bổng` },
          { label: "Khoảnh khắc & Gắn kết", value: `${d.community.photosCount.toLocaleString("vi-VN")} ảnh`, sub: `${d.community.albumsCount} album · ${d.community.celebrationWishes} lời chúc` },
        ];

  cards.forEach((card, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = 70 + col * 485;
    const y = 250 + row * 310;
    ctx.fillStyle = "rgba(255,255,255,0.14)";
    ctx.beginPath();
    ctx.roundRect(x, y, 455, 275, 32);
    ctx.fill();

    ctx.fillStyle = "#fde68a";
    ctx.font = "bold 24px 'Be Vietnam Pro', sans-serif";
    ctx.fillText(card.label, x + 32, y + 62);

    ctx.fillStyle = "#ffffff";
    ctx.font = "800 40px 'Be Vietnam Pro', sans-serif";
    ctx.fillText(card.value, x + 32, y + 145);

    ctx.fillStyle = "#e9d5ff";
    ctx.font = "500 20px 'Be Vietnam Pro', sans-serif";
    ctx.fillText(card.sub.slice(0, 38), x + 32, y + 218);
  });

  ctx.fillStyle = "rgba(255,255,255,0.78)";
  ctx.font = "600 24px 'Be Vietnam Pro', sans-serif";
  ctx.fillText("Lưu Xá Phanxicô · Pax et Bonum", 70, h - 52);

  const link = document.createElement("a");
  link.download = `luu-xa-wrapped-${d.year}-${scope}.png`;
  link.href = c.toDataURL("image/png");
  link.click();
}

function DeltaPill({ value, suffix = "", label = "so với TB nhà" }: { value: number | null; suffix?: string; label?: string }) {
  if (value === null) return null;
  const up = value >= 0;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold",
        up ? "bg-emerald-500/20 text-[#d1fae5]" : "bg-amber-500/25 text-[#fef3c7]"
      )}
    >
      {up ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
      {up ? "+" : ""}
      {value}
      {suffix} {label}
    </span>
  );
}

function CompareRow({ label, mine, avg, delta }: { label: string; mine: string; avg: string | null; delta?: number | null }) {
  return (
    <div className="flex items-center justify-between gap-2 py-2.5 border-b border-gray-100 last:border-b-0 text-xs">
      <span className="font-semibold text-gray-700">{label}</span>
      <div className="flex items-center gap-2 text-right">
        <span className="font-black text-gray-900 font-mono">{mine}</span>
        {avg && <span className="text-[11px] text-gray-400">TB nhà: {avg}</span>}
        {delta !== null && delta !== undefined && (
          <span className={cn("text-[10px] font-bold px-1.5 py-0.5 rounded-md", delta >= 0 ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700")}>
            {delta >= 0 ? "+" : ""}
            {delta}
          </span>
        )}
      </div>
    </div>
  );
}

export default function WrappedTab() {
  const { session } = useSession();
  const { showToast } = useApp();
  const currentYear = new Date().getFullYear();
  const { data: wrappedCfg } = useWrappedConfig(!!session?.member);
  const [year, setYear] = useState(currentYear);
  const [scope, setScope] = useState<Scope>("personal");

  useEffect(() => {
    if (wrappedCfg?.year) setYear(wrappedCfg.year);
  }, [wrappedCfg?.year]);

  const { data, isLoading } = useWrapped(year, !!session?.member && (!!wrappedCfg?.enabled || !!wrappedCfg?.canManage));
  const [slide, setSlide] = useState(0);
  const aiTask = useAiTask("community.wrapped_insight");
  const [aiBusy, setAiBusy] = useState(false);
  const [aiMap, setAiMap] = useState<Record<string, WrappedInsightOutput>>({});

  const aiKey = `${year}:${scope}`;
  const aiInsight = aiMap[aiKey] ?? null;

  const yearOptions: SelectOption<number>[] = [currentYear, currentYear - 1, currentYear - 2].map((y) => ({
    value: y,
    label: `Năm ${y}`,
  }));

  const personalStory = useMemo(() => (data ? buildPersonalStory(data) : null), [data]);
  const communityStory = useMemo(() => (data ? buildCommunityStory(data) : null), [data]);

  const slides: SlideDef[] = useMemo(() => {
    if (!data || !personalStory || !communityStory) return [];
    if (scope === "personal") {
      const { me, comparison: c } = data;
      return [
        {
          eye: `LƯU XÁ WRAPPED ${data.year} · CÁ NHÂN`,
          title: `${personalStory.persona.emoji} ${personalStory.persona.title}`,
          mainText: data.memberName,
          sub: personalStory.persona.tagline,
          badge: "Bấm mũi tên hoặc thanh tiến trình để khám phá →",
          bg: `linear-gradient(135deg,#1e1b4b 0%,${personalStory.persona.color} 60%,#be185d 100%)`,
        },
        {
          eye: "ĐỨC TIN & ĐI LỄ",
          title: "Những lần bước qua thềm nhà thờ",
          mainValue: me.mass.checkedIn,
          mainSuffix: " lễ",
          sub: personalStory.massCopy,
          extra: c.massPercentile !== null && me.mass.checkedIn > 0 ? (
            <div className="flex justify-center">
              <span className="px-3 py-1 rounded-full bg-[#ffffff]/20 text-[#fef3c7] text-xs font-bold">
                Top {Math.max(1, 100 - c.massPercentile)}% thành viên chăm đi lễ nhất nhà
              </span>
            </div>
          ) : null,
          badge: me.mass.topChurch ? `⛪ Quen thuộc nhất: ${me.mass.topChurch}` : "⛪ Hiệp thông mỗi Chúa Nhật",
          bg: "linear-gradient(135deg,#1e3a8a 0%,#3730a3 55%,#6366f1 100%)",
        },
        {
          eye: "CHUYÊN CẦN & SINH HOẠT",
          title: "Dấu chân của bạn trong các buổi gặp mặt",
          mainValue: me.attendance.ratePct ?? 0,
          mainSuffix: "%",
          sub: personalStory.attendanceCopy,
          extra: (
            <div className="flex flex-wrap justify-center gap-2">
              <DeltaPill value={c.attendanceDeltaPct} suffix="%" />
              {me.attendance.total > 0 && (
                <span className="px-2.5 py-1 rounded-full bg-[#ffffff]/15 text-[#ffffff] text-[11px] font-semibold">
                  {me.attendance.present} đúng giờ · {me.attendance.late} muộn · {me.attendance.excused} phép · {me.attendance.absent} vắng
                </span>
              )}
            </div>
          ),
          badge: `📋 ${me.conduct.leaveTotal} đơn xin phép đã gửi trong năm`,
          bg: "linear-gradient(135deg,#7c2d12 0%,#ea580c 55%,#f59e0b 100%)",
        },
        {
          eye: "TRỰC NHẬT & PHỤC VỤ",
          title: "Giữ gìn mái nhà sạch đẹp",
          mainValue: me.duty.weeks,
          mainSuffix: " tuần",
          sub: personalStory.dutyCopy,
          extra: <div className="flex justify-center"><DeltaPill value={c.dutyDelta} suffix=" điểm" /></div>,
          badge: me.duty.bestScore !== null ? `🧹 Điểm cao nhất: ${me.duty.bestScore}/10` : "🧹 Cảm ơn bạn đã chung tay giữ nhà",
          bg: "linear-gradient(135deg,#064e3b 0%,#047857 55%,#10b981 100%)",
        },
        {
          eye: "QUỸ SINH HOẠT & ỦNG HỘ",
          title: "Góp sức xây dựng nhà chung",
          mainText: fmtVnd(me.finance.duesPaidVnd),
          sub: personalStory.financeCopy,
          extra: (
            <div className="flex flex-wrap justify-center gap-2 text-[11px] font-bold">
              <span className="px-2.5 py-1 rounded-full bg-emerald-500/25 text-[#d1fae5]">{me.finance.paidOnTimeCount} kỳ đúng hạn</span>
              <span className="px-2.5 py-1 rounded-full bg-amber-500/25 text-[#fef3c7]">{me.finance.paidLateCount} kỳ trễ hạn</span>
              {me.finance.donationsTotalVnd > 0 && (
                <span className="px-2.5 py-1 rounded-full bg-pink-500/25 text-[#fce7f3]">Ủng hộ {fmtVnd(me.finance.donationsTotalVnd)}</span>
              )}
            </div>
          ),
          badge: me.finance.duesOwedVnd > 0 ? `Còn cần hoàn tất ${fmtVnd(me.finance.duesOwedVnd)}` : "💚 Quỹ gọn gàng, cả nhà an tâm",
          bg: "linear-gradient(135deg,#422006 0%,#a16207 55%,#ca8a04 100%)",
        },
        {
          eye: "HỌC TẬP & NỖ LỰC",
          title: "Thành quả trên giảng đường",
          mainText: me.academic.gpa4 !== null ? `${me.academic.gpa4.toFixed(2)} / 4` : "Chưa có điểm",
          sub: personalStory.academicCopy,
          extra: (
            <div className="flex flex-wrap justify-center gap-2">
              <DeltaPill value={c.gpa4Delta} />
              {me.academic.hasScholarship && (
                <span className="px-2.5 py-1 rounded-full bg-amber-400/30 text-[#fef3c7] text-[11px] font-bold">🎓 Đạt học bổng</span>
              )}
            </div>
          ),
          badge: me.academic.creditsPassed > 0 ? `📚 Đạt ${me.academic.creditsPassed} tín chỉ` : "📚 Đừng quên cập nhật điểm học kỳ",
          bg: "linear-gradient(135deg,#312e81 0%,#4f46e5 55%,#0284c7 100%)",
        },
        {
          eye: "GẮN KẾT & KỶ LUẬT",
          title: "Hành trình sống tình huynh đệ",
          mainValue: me.spiritCommunity.spiritualLogs + me.spiritCommunity.wishesSent + me.spiritCommunity.photosUploaded,
          mainSuffix: " dấu ấn",
          sub: personalStory.spiritCopy,
          extra: (
            <div className="flex flex-wrap justify-center gap-2 text-[11px] font-semibold">
              <span className="px-2.5 py-1 rounded-full bg-[#ffffff]/15 text-[#ffffff]">Thi đua: {me.conduct.meritPoints >= 0 ? "+" : ""}{me.conduct.meritPoints}</span>
              <span className="px-2.5 py-1 rounded-full bg-[#ffffff]/15 text-[#ffffff]">Vi phạm: {me.conduct.disciplineCount}</span>
              {me.spiritCommunity.mostActiveMonth && (
                <span className="px-2.5 py-1 rounded-full bg-pink-400/25 text-[#fce7f3]">Đỉnh cao: Tháng {me.spiritCommunity.mostActiveMonth}</span>
              )}
            </div>
          ),
          badge: "📸 Thanh xuân Lưu Xá không thể phai mờ",
          bg: "linear-gradient(135deg,#831843 0%,#be185d 55%,#ec4899 100%)",
        },
        {
          eye: `TỔNG KẾT ${data.year}`,
          title: `Cảm ơn ${data.memberName} vì đã đồng hành!`,
          sub: aiInsight?.blessing ?? "Chúc bạn một năm mới bình an, học tốt, đức tin vững vàng và luôn tràn đầy niềm vui dưới mái nhà Phanxicô.",
          badge: "✨ Kéo xuống dưới để xem phân tích chi tiết & AI",
          bg: "linear-gradient(135deg,#0f172a 0%,#312e81 55%,#5f3add 100%)",
        },
      ];
    }

    // Chế độ TOÀN CẢNH LƯU XÁ (7 slide)
    const { community: cm } = data;
    const f = cm.finance;
    const maxMonth = Math.max(1, ...f.monthlyFlow.map((x) => Math.max(x.inVnd, x.outVnd)));
    return [
      {
        eye: `TOÀN CẢNH LƯU XÁ ${data.year}`,
        title: "Một năm cùng lớn lên dưới mái nhà chung",
        mainValue: cm.activeMembers,
        mainSuffix: " anh em",
        sub: communityStory.headline,
        extra: cm.busiestMonth ? (
          <div className="flex justify-center">
            <span className="px-3 py-1 rounded-full bg-[#ffffff]/20 text-[#fef3c7] text-xs font-bold">
              Tháng sôi nổi nhất năm: Tháng {cm.busiestMonth}
            </span>
          </div>
        ) : null,
        badge: `Cựu thành viên kết nối: ${cm.alumniCount} người`,
        bg: "linear-gradient(135deg,#0f172a 0%,#1d4ed8 55%,#047857 100%)",
      },
      {
        eye: "TÀI CHÍNH MINH BẠCH",
        title: "Tổng thu – chi quỹ nhà cả năm",
        mainText: fmtVnd(f.totalInVnd),
        sub: communityStory.financeCopy,
        extra: (
          <div className="max-w-sm mx-auto space-y-2 pt-1">
            <div className="flex items-end gap-1 h-16 px-2">
              {f.monthlyFlow.map((m) => (
                <div key={m.month} className="flex-1 flex flex-col items-center gap-0.5 h-full justify-end" title={`T${m.month}: Thu ${fmtVnd(m.inVnd)} · Chi ${fmtVnd(m.outVnd)}`}>
                  <div className="w-full flex items-end gap-px h-12">
                    <div className="flex-1 bg-emerald-300/90 rounded-t-xs" style={{ height: `${Math.max(m.inVnd > 0 ? 8 : 0, Math.round((m.inVnd / maxMonth) * 100))}%` }} />
                    <div className="flex-1 bg-rose-300/90 rounded-t-xs" style={{ height: `${Math.max(m.outVnd > 0 ? 8 : 0, Math.round((m.outVnd / maxMonth) * 100))}%` }} />
                  </div>
                  <span className="text-[9px] text-[#ffffff]/70">{m.month}</span>
                </div>
              ))}
            </div>
            <div className="flex justify-center gap-3 text-[10px] font-bold">
              <span className="text-[#a7f3d0]">● Thu: {fmtVnd(f.totalInVnd)}</span>
              <span className="text-[#fecdd3]">● Chi: {fmtVnd(f.totalOutVnd)}</span>
            </div>
          </div>
        ),
        badge: f.topExpenseCategories[0] ? `Khoản chi lớn nhất: ${f.topExpenseCategories[0].name}` : "Quỹ chung Lưu Xá (không gộp quỹ sự kiện)",
        bg: "linear-gradient(135deg,#064e3b 0%,#0f766e 55%,#0284c7 100%)",
      },
      {
        eye: "ĐỨC TIN & HIỆP THÔNG",
        title: "Nhịp sống cầu nguyện của cả cộng đoàn",
        mainValue: cm.massCheckins,
        mainSuffix: " lượt lễ",
        sub: communityStory.faithCopy,
        badge: `🙏 ${cm.spiritualLogs} ngày nhật ký Hái Lộc / Mân Côi / Xét mình`,
        bg: "linear-gradient(135deg,#1e3a8a 0%,#4338ca 55%,#7c3aed 100%)",
      },
      {
        eye: "SINH HOẠT & PHỤC VỤ",
        title: "Sự kiện & những tuần trực giữ nhà",
        mainValue: cm.eventsCompleted,
        mainSuffix: " sự kiện",
        sub: communityStory.communityCopy,
        badge: `🧹 ${cm.dutyWeeks} tuần trực sân nhà`,
        bg: "linear-gradient(135deg,#7c2d12 0%,#c2410c 55%,#f59e0b 100%)",
      },
      {
        eye: "HỌC TẬP TOÀN NHÀ",
        title: "Nỗ lực vươn lên trên giảng đường",
        mainText: cm.avgGpa4 !== null ? `TB ${cm.avgGpa4.toFixed(2)}/4` : `${cm.academicRecordsCount} bảng điểm`,
        sub: communityStory.academicCopy,
        badge: `🎓 ${cm.scholarshipCount} lượt đạt học bổng`,
        bg: "linear-gradient(135deg,#312e81 0%,#4f46e5 55%,#2563eb 100%)",
      },
      {
        eye: "KHOẢNH KHẮC & NIỀM VUI",
        title: "Những kỷ niệm được lưu giữ mãi",
        mainValue: cm.photosCount,
        mainSuffix: " ảnh",
        sub: cm.topAlbum
          ? `Album nổi bật: “${cm.topAlbum.title}” (${cm.topAlbum.photosCount} ảnh · ${cm.topAlbum.likesCount} tim).`
          : `Trong tổng cộng ${cm.albumsCount} album cộng đoàn.`,
        badge: `🐶 ${cm.dogsInteractions.toLocaleString("vi-VN")} lượt cưng a Bính & a Long`,
        bg: "linear-gradient(135deg,#831843 0%,#be185d 55%,#ec4899 100%)",
      },
      {
        eye: `TRI ÂN NĂM ${data.year}`,
        title: "Cảm ơn mỗi anh em đã góp nên Lưu Xá!",
        sub: "Mỗi sự hiện diện, mỗi lời cầu nguyện, mỗi lần trực nhật đều làm nên hơi ấm của gia đình Phanxicô.",
        badge: "Pax et Bonum · Hẹn gặp nhau trong năm mới!",
        bg: "linear-gradient(135deg,#0f172a 0%,#312e81 55%,#5f3add 100%)",
      },
    ];
  }, [data, scope, personalStory, communityStory, aiInsight]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") setSlide((s) => Math.min(slides.length - 1, s + 1));
      if (e.key === "ArrowLeft") setSlide((s) => Math.max(0, s - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [slides.length]);

  const runAi = async (force = false) => {
    if (!data) return;
    setAiBusy(true);
    try {
      const res = await aiApi.run("community.wrapped_insight", { year, scope }, { force });
      setAiMap((m) => ({ ...m, [aiKey]: res.output }));
      showToast("success", res.cached ? "Đã tải nhận xét AI đã lưu." : "AI đã hoàn thành phân tích năm qua!");
    } catch (e) {
      showToast("error", errorMessage(e));
    } finally {
      setAiBusy(false);
    }
  };

  if (isLoading || !data || !personalStory || !communityStory) {
    return <div className="shimmer-box h-[460px] rounded-3xl" />;
  }

  const cur = slides[Math.min(slide, slides.length - 1)];

  return (
    <div className="space-y-6">
      {wrappedCfg && !wrappedCfg.enabled && wrappedCfg.canManage && (
        <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
          <span className="inline-flex items-center gap-2 font-semibold">
            <EyeOff className="w-4 h-4 shrink-0" />
            Bạn đang xem trước với quyền Admin — Lưu Xá Wrapped hiện <b>đang ẩn</b> với thành viên.
          </span>
          <Link href="/quan-tri?tab=modules" className="font-bold text-primary hover:underline">
            Mở ở Quản trị → Phân hệ →
          </Link>
        </div>
      )}
      {/* Thanh điều khiển */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-2xl bg-purple-50 border border-purple-100 gap-1">
          <button
            type="button"
            onClick={() => {
              setScope("personal");
              setSlide(0);
            }}
            className={cn(
              "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition",
              scope === "personal" ? "bg-primary text-white shadow-xs" : "text-gray-600 hover:bg-white/70"
            )}
          >
            <User className="w-3.5 h-3.5" /> Hành trình của tôi
          </button>
          <button
            type="button"
            onClick={() => {
              setScope("community");
              setSlide(0);
            }}
            className={cn(
              "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition",
              scope === "community" ? "bg-primary text-white shadow-xs" : "text-gray-600 hover:bg-white/70"
            )}
          >
            <Home className="w-3.5 h-3.5" /> Toàn cảnh Lưu Xá
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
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
            onClick={() => downloadWrappedPng(data, scope, scope === "personal" ? (aiInsight?.personaTitle ?? personalStory.persona.title) : undefined)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary-container transition"
          >
            <Download className="w-3.5 h-3.5" /> Tải ảnh Recap PNG
          </button>
        </div>
      </div>

      {/* Story Card */}
      <div className="max-w-2xl mx-auto">
        <div
          className="relative rounded-3xl p-6 sm:p-8 min-h-[430px] flex flex-col justify-between shadow-xl overflow-hidden select-none"
          style={{ background: cur.bg }}
        >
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

          <div className="my-auto py-7 space-y-3.5 relative z-10 text-center">
            <span className="inline-block text-[11px] font-extrabold uppercase tracking-widest text-[#fde68a]">{cur.eye}</span>
            <h3 className="text-xl sm:text-2xl font-extrabold text-[#ffffff] leading-snug">{cur.title}</h3>
            {cur.mainValue !== undefined && (
              <div className="text-5xl sm:text-6xl font-black text-[#ffffff] tracking-tight">
                <AnimatedNumber value={cur.mainValue} suffix={cur.mainSuffix} />
              </div>
            )}
            {cur.mainText && <div className="text-3xl sm:text-5xl font-black text-[#ffffff] tracking-tight">{cur.mainText}</div>}
            <p className="text-sm text-[#e9d5ff] leading-relaxed max-w-lg mx-auto">{cur.sub}</p>
            {cur.extra}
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

      {/* Khối Phân tích & So sánh CSDL + AI Insight */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-7 bg-white rounded-3xl p-5 border border-purple-50 shadow-xs space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h4 className="text-sm font-black text-gray-900 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-primary" />
                {scope === "personal" ? "Phân tích hành trình & so sánh với mặt bằng nhà" : "Đọc nhanh bức tranh toàn Lưu Xá"}
              </h4>
              <p className="text-[11px] text-gray-500">Số liệu ẩn danh từ CSDL (chỉ tính trung bình nhà khi có từ 3 thành viên trở lên).</p>
            </div>
            {aiTask.available ? (
              <button
                type="button"
                disabled={aiBusy}
                onClick={() => runAi(!!aiInsight)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-50 text-primary border border-purple-200 text-xs font-bold hover:bg-purple-100 disabled:opacity-60 transition"
              >
                {aiBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wand2 className="w-3.5 h-3.5" />}
                {aiInsight ? "AI phân tích lại" : "AI phân tích sâu"}
              </button>
            ) : (
              aiTask.reason && <span className="text-[10px] text-gray-400">Gợi ý: bật tác vụ AI trong Quản trị để có lời bình AI.</span>
            )}
          </div>

          {aiInsight && (
            <div className="p-4 rounded-2xl bg-purple-50/70 border border-purple-100 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-primary text-white text-[10px] font-bold">{aiInsight.personaTitle}</span>
                <span className="text-xs font-extrabold text-purple-900">{aiInsight.headline}</span>
              </div>
              <p className="text-xs text-gray-700 leading-relaxed">{aiInsight.storySummary}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
                <div>
                  <p className="font-bold text-emerald-700 mb-1">Điểm sáng</p>
                  <ul className="space-y-0.5 text-gray-700">
                    {aiInsight.strengths.map((x, i) => (
                      <li key={i}>• {x}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="font-bold text-amber-700 mb-1">Gợi ý năm tới</p>
                  <ul className="space-y-0.5 text-gray-700">
                    {aiInsight.gentleSuggestions.map((x, i) => (
                      <li key={i}>• {x}</li>
                    ))}
                  </ul>
                </div>
              </div>
              <p className="text-[11px] italic text-purple-800 border-t border-purple-200/60 pt-2">“{aiInsight.blessing}”</p>
            </div>
          )}

          {scope === "personal" ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-3.5 rounded-2xl bg-emerald-50/60 border border-emerald-100 space-y-1.5">
                <p className="font-bold text-emerald-800">Điểm sáng của bạn</p>
                {personalStory.highlights.map((h, i) => (
                  <p key={i} className="text-emerald-900/90">• {h}</p>
                ))}
              </div>
              <div className="p-3.5 rounded-2xl bg-amber-50/60 border border-amber-100 space-y-1.5">
                <p className="font-bold text-amber-800">Gợi ý nhỏ cho năm tới</p>
                {personalStory.nudges.map((h, i) => (
                  <p key={i} className="text-amber-900/90">• {h}</p>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-2 text-xs text-gray-700">
              {communityStory.highlights.map((h, i) => (
                <div key={i} className="p-2.5 rounded-xl bg-gray-50 border border-gray-100">• {h}</div>
              ))}
              {data.community.finance.topExpenseCategories.length > 0 && (
                <div className="pt-2 space-y-1.5">
                  <p className="font-bold text-gray-800">Top nhóm chi quỹ nhà trong năm</p>
                  {data.community.finance.topExpenseCategories.map((cat) => {
                    const pct = data.community.finance.totalOutVnd > 0 ? Math.round((cat.totalVnd / data.community.finance.totalOutVnd) * 100) : 0;
                    return (
                      <div key={cat.name} className="space-y-0.5">
                        <div className="flex justify-between text-[11px]">
                          <span className="font-semibold text-gray-700">{cat.name} ({cat.count} phiếu)</span>
                          <span className="font-mono font-bold text-gray-900">{fmtVnd(cat.totalVnd)} ({pct}%)</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-gray-100 overflow-hidden">
                          <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(4, pct)}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Cột phải: Bảng thông số tóm tắt */}
        <div className="xl:col-span-5 bg-white rounded-3xl p-5 border border-purple-50 shadow-xs">
          <h4 className="text-sm font-black text-gray-900 mb-3">
            {scope === "personal" ? "Chỉ số của bạn vs cả nhà" : "Số liệu tổng hợp năm " + data.year}
          </h4>
          {scope === "personal" ? (
            <div>
              <CompareRow
                label="Check-in đi lễ"
                mine={`${data.me.mass.checkedIn} lễ`}
                avg={data.comparison.massAvg !== null ? `${data.comparison.massAvg} lễ` : null}
                delta={data.comparison.massAvg !== null ? Math.round((data.me.mass.checkedIn - data.comparison.massAvg) * 10) / 10 : null}
              />
              <CompareRow
                label="Chuyên cần sự kiện"
                mine={data.me.attendance.ratePct !== null ? `${data.me.attendance.ratePct}%` : "—"}
                avg={data.comparison.attendanceAvgPct !== null ? `${data.comparison.attendanceAvgPct}%` : null}
                delta={data.comparison.attendanceDeltaPct}
              />
              <CompareRow
                label="Điểm trực nhật"
                mine={data.me.duty.avgScore !== null ? `${data.me.duty.avgScore}/10` : `${data.me.duty.weeks} tuần`}
                avg={data.comparison.dutyAvgScore !== null ? `${data.comparison.dutyAvgScore}/10` : null}
                delta={data.comparison.dutyDelta}
              />
              <CompareRow
                label="Đóng quỹ đúng hạn"
                mine={data.comparison.myDuesOnTimePct !== null ? `${data.comparison.myDuesOnTimePct}%` : "—"}
                avg={data.comparison.duesOnTimeAvgPct !== null ? `${data.comparison.duesOnTimeAvgPct}%` : null}
              />
              <CompareRow
                label="Học tập (GPA hệ 4)"
                mine={data.me.academic.gpa4 !== null ? data.me.academic.gpa4.toFixed(2) : "—"}
                avg={data.comparison.gpa4Avg !== null ? data.comparison.gpa4Avg.toFixed(2) : null}
                delta={data.comparison.gpa4Delta}
              />
              <CompareRow label="Ủng hộ cộng đoàn" mine={fmtVnd(data.me.finance.donationsTotalVnd)} avg={null} />
              <CompareRow label="Điểm thi đua" mine={`${data.me.conduct.meritPoints >= 0 ? "+" : ""}${data.me.conduct.meritPoints}`} avg={null} />
              <CompareRow label="Nhật ký cầu nguyện" mine={`${data.me.spiritCommunity.spiritualLogs} ngày`} avg={data.comparison.spiritualAvg !== null ? `${data.comparison.spiritualAvg}` : null} />
            </div>
          ) : (
            <div>
              <CompareRow label="Tổng Thu quỹ nhà" mine={fmtVnd(data.community.finance.totalInVnd)} avg={null} />
              <CompareRow label="Tổng Chi quỹ nhà" mine={fmtVnd(data.community.finance.totalOutVnd)} avg={null} />
              <CompareRow label="Chênh lệch ròng" mine={fmtVnd(data.community.finance.netVnd)} avg={null} />
              <CompareRow label="Thu quỹ sinh hoạt" mine={fmtVnd(data.community.finance.duesCollectedVnd)} avg={null} />
              <CompareRow label="Ủng hộ xác nhận" mine={`${fmtVnd(data.community.finance.donationsVnd)} (${data.community.finance.donationsCount})`} avg={null} />
              <CompareRow label="Lượt đi lễ" mine={`${data.community.massCheckins.toLocaleString("vi-VN")}`} avg={null} />
              <CompareRow label="Sự kiện hoàn tất" mine={`${data.community.eventsCompleted}`} avg={null} />
              <CompareRow label="Tuần trực sân nhà" mine={`${data.community.dutyWeeks}`} avg={null} />
              <CompareRow label="Ảnh khoảnh khắc" mine={`${data.community.photosCount.toLocaleString("vi-VN")}`} avg={null} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
