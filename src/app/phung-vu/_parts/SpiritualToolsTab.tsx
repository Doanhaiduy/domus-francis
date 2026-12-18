"use client";

import React, { useMemo, useState } from "react";
import { BookHeart, CheckCircle2, ChevronLeft, ChevronRight, Download, Flame, HeartHandshake, RotateCcw, Sparkles } from "lucide-react";
import { useApp } from "@/lib/store";
import { useSession } from "@/lib/session";
import { errorMessage } from "@/lib/api";
import { cn } from "@/lib/utils";
import { fireMiniPop } from "@/lib/confetti";
import { AnimatedNumber } from "@/components/ui/AnimatedNumber";
import { CustomSelect, CustomTextarea, type SelectOption } from "@/components/ui/FormControls";
import { spiritualApi, useSpiritualTools } from "@/lib/data/spiritual";
import {
  EXAMEN_STEPS,
  ROSARY_MYSTERIES,
  defaultMysteryForToday,
  type RosaryMysteryKey,
} from "@/lib/spiritual-content";

const MYSTERY_OPTIONS: SelectOption<RosaryMysteryKey>[] = [
  { value: "joyful", label: "Năm Sự Vui (Thứ Hai & Thứ Bảy)" },
  { value: "luminous", label: "Năm Sự Sáng (Thứ Năm)" },
  { value: "sorrowful", label: "Năm Sự Thương (Thứ Ba & Thứ Sáu)" },
  { value: "glorious", label: "Năm Sự Mừng (Thứ Tư & Chúa Nhật)" },
];

function downloadScriptureStory(verseRef: string, verseText: string, practice: string | null, dateIso: string) {
  const w = 1080;
  const h = 1920;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return;

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, "#1e1b4b");
  grad.addColorStop(0.5, "#4c1d95");
  grad.addColorStop(1, "#7c2d12");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = "rgba(255,255,255,0.08)";
  ctx.beginPath();
  ctx.arc(w / 2, 460, 320, 0, Math.PI * 2);
  ctx.fill();

  ctx.textAlign = "center";
  ctx.fillStyle = "#fde68a";
  ctx.font = "bold 36px 'Be Vietnam Pro', sans-serif";
  ctx.fillText("LỘC LỜI CHÚA HÔM NAY", w / 2, 260);

  ctx.fillStyle = "#e9d5ff";
  ctx.font = "600 28px 'Be Vietnam Pro', sans-serif";
  ctx.fillText(`${dateIso.slice(8, 10)}/${dateIso.slice(5, 7)}/${dateIso.slice(0, 4)} · Lưu Xá Phanxicô`, w / 2, 315);

  // Vẽ câu Lời Chúa xuống dòng tự động
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 52px 'Be Vietnam Pro', sans-serif";
  const words = `“${verseText}”`.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const word of words) {
    const test = cur ? `${cur} ${word}` : word;
    if (ctx.measureText(test).width > w - 180) {
      lines.push(cur);
      cur = word;
    } else {
      cur = test;
    }
  }
  if (cur) lines.push(cur);

  let y = 700;
  for (const line of lines) {
    ctx.fillText(line, w / 2, y);
    y += 76;
  }

  ctx.fillStyle = "#fde68a";
  ctx.font = "800 38px 'Be Vietnam Pro', sans-serif";
  ctx.fillText(`— ${verseRef} —`, w / 2, y + 40);

  if (practice) {
    ctx.fillStyle = "rgba(255,255,255,0.14)";
    ctx.beginPath();
    ctx.roundRect(100, y + 130, w - 200, 260, 36);
    ctx.fill();

    ctx.fillStyle = "#fde68a";
    ctx.font = "bold 28px 'Be Vietnam Pro', sans-serif";
    ctx.fillText("Gợi ý sống Lời Chúa hôm nay", w / 2, y + 190);

    ctx.fillStyle = "#ffffff";
    ctx.font = "500 32px 'Be Vietnam Pro', sans-serif";
    const pWords = practice.split(" ");
    const pLines: string[] = [];
    let pCur = "";
    for (const pw of pWords) {
      const test = pCur ? `${pCur} ${pw}` : pw;
      if (ctx.measureText(test).width > w - 280) {
        pLines.push(pCur);
        pCur = pw;
      } else {
        pCur = test;
      }
    }
    if (pCur) pLines.push(pCur);
    let py = y + 255;
    for (const pl of pLines.slice(0, 3)) {
      ctx.fillText(pl, w / 2, py);
      py += 46;
    }
  }

  ctx.fillStyle = "rgba(255,255,255,0.7)";
  ctx.font = "600 26px 'Be Vietnam Pro', sans-serif";
  ctx.fillText("Bình an và Thiện hảo · Pax et Bonum", w / 2, h - 120);

  const link = document.createElement("a");
  link.download = `loc-loi-chua-${dateIso}.png`;
  link.href = c.toDataURL("image/png");
  link.click();
}

export default function SpiritualToolsTab() {
  const { showToast } = useApp();
  const { session } = useSession();
  const { data, isLoading } = useSpiritualTools(!!session?.member);

  // Hái lộc
  const [flipping, setFlipping] = useState(false);
  const [busyDraw, setBusyDraw] = useState(false);

  // Chuỗi Mân Côi
  const [mysteryKey, setMysteryKey] = useState<RosaryMysteryKey>(defaultMysteryForToday);
  const [decadeIdx, setDecadeIdx] = useState(0); // 0..4
  const [beadIdx, setBeadIdx] = useState(0); // 0..10 (0=Kinh Lạy Cha, 1..10=Kinh Kính Mừng)
  const [completedDecades, setCompletedDecades] = useState<number[]>([]);
  const [busyRosary, setBusyRosary] = useState(false);

  // Xét mình cuối ngày
  const [examenStep, setExamenStep] = useState(0);
  const [examenNote, setExamenNote] = useState("");
  const [busyExamen, setBusyExamen] = useState(false);

  const scriptureToday = data?.todayLogs.scripture_draw ?? null;
  const rosaryToday = data?.todayLogs.rosary ?? null;
  const examenToday = data?.todayLogs.examen ?? null;
  const comm = data?.community;

  const mystery = ROSARY_MYSTERIES[mysteryKey];
  const currentDecade = mystery.decades[decadeIdx];

  const handleDrawScripture = async () => {
    if (busyDraw || scriptureToday) return;
    setBusyDraw(true);
    setFlipping(true);
    try {
      await spiritualApi.log({ kind: "scripture_draw" });
      void fireMiniPop();
      showToast("success", "Bạn đã nhận Lộc Lời Chúa hôm nay!");
    } catch (e) {
      showToast("error", errorMessage(e));
    } finally {
      setTimeout(() => setFlipping(false), 450);
      setBusyDraw(false);
    }
  };

  const tapNextBead = () => {
    try {
      navigator.vibrate?.(15);
    } catch {
      /* bỏ qua */
    }
    if (beadIdx < 10) {
      setBeadIdx((b) => b + 1);
      return;
    }
    // Hoàn thành 1 chục!
    setCompletedDecades((prev) => (prev.includes(decadeIdx) ? prev : [...prev, decadeIdx]));
    if (decadeIdx < 4) {
      setDecadeIdx((d) => d + 1);
      setBeadIdx(0);
      showToast("info", `Đã xong Chục ${decadeIdx + 1}/5! Sang ngắm thứ ${decadeIdx + 2}.`);
    } else {
      void fireMiniPop();
      showToast("success", "Bạn đã lần trọn 5 chục Kinh Mân Côi! Hãy bấm Ghi nhận.");
    }
  };

  const saveRosary = async (decadesCount: number) => {
    if (busyRosary) return;
    setBusyRosary(true);
    try {
      await spiritualApi.log({
        kind: "rosary",
        decadesCount,
        reflectionNote: `${mystery.title}`,
      });
      void fireMiniPop();
      showToast("success", `Đã ghi nhận ${decadesCount} chục Kinh Mân Côi hôm nay!`);
    } catch (e) {
      showToast("error", errorMessage(e));
    } finally {
      setBusyRosary(false);
    }
  };

  const saveExamen = async () => {
    if (busyExamen) return;
    setBusyExamen(true);
    try {
      await spiritualApi.log({
        kind: "examen",
        reflectionNote: examenNote.trim() || null,
      });
      void fireMiniPop();
      showToast("success", "Đã hoàn thành 5 phút Xét mình cuối ngày.");
    } catch (e) {
      showToast("error", errorMessage(e));
    } finally {
      setBusyExamen(false);
    }
  };

  const rosaryPct = useMemo(
    () => (comm && comm.rosaryGoal > 0 ? Math.min(100, Math.round((comm.rosaryDecades / comm.rosaryGoal) * 100)) : 0),
    [comm]
  );
  const scripturePct = useMemo(
    () => (comm && comm.scriptureGoal > 0 ? Math.min(100, Math.round((comm.scriptureCount / comm.scriptureGoal) * 100)) : 0),
    [comm]
  );

  return (
    <div className="space-y-6">
      {/* MỤC TIÊU THIÊNG LIÊNG HỢP TÁC CỦA CỘNG ĐOÀN */}
      <div className="rounded-3xl bg-white border border-purple-50 p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-gray-900 flex items-center gap-2">
              <HeartHandshake className="w-4 h-4 text-primary" /> Hành trình Thiêng liêng Cộng đoàn ({comm?.month ?? "Tháng này"})
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Cùng nhau góp từng lời cầu nguyện nhỏ — hoàn toàn riêng tư, chỉ hiển thị tổng cộng đoàn.
            </p>
          </div>
          {comm && (
            <span className="px-3 py-1 rounded-full bg-purple-50 text-primary text-xs font-bold">
              {comm.activeParticipants} anh em đã góp sức
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
          <div className="rounded-2xl bg-surface-container-low/70 p-3.5 border border-purple-50">
            <p className="text-[11px] font-semibold text-gray-500">Chục Mân Côi đã dâng</p>
            <div className="text-xl font-extrabold text-primary mt-1">
              <AnimatedNumber value={comm?.rosaryDecades ?? 0} /> <span className="text-xs text-gray-400 font-semibold">/ {comm?.rosaryGoal ?? 150}</span>
            </div>
            <div className="mt-2 h-1.5 rounded-full bg-purple-100 overflow-hidden">
              <div className="h-full bg-primary rounded-full transition-all duration-500" style={{ width: `${rosaryPct}%` }} />
            </div>
          </div>

          <div className="rounded-2xl bg-surface-container-low/70 p-3.5 border border-purple-50">
            <p className="text-[11px] font-semibold text-gray-500">Lộc Lời Chúa đã rút</p>
            <div className="text-xl font-extrabold text-amber-600 mt-1">
              <AnimatedNumber value={comm?.scriptureCount ?? 0} /> <span className="text-xs text-gray-400 font-semibold">/ {comm?.scriptureGoal ?? 200}</span>
            </div>
            <div className="mt-2 h-1.5 rounded-full bg-amber-100 overflow-hidden">
              <div className="h-full bg-amber-500 rounded-full transition-all duration-500" style={{ width: `${scripturePct}%` }} />
            </div>
          </div>

          <div className="rounded-2xl bg-surface-container-low/70 p-3.5 border border-purple-50">
            <p className="text-[11px] font-semibold text-gray-500">Lượt xét mình cuối ngày</p>
            <div className="text-xl font-extrabold text-indigo-600 mt-1">
              <AnimatedNumber value={comm?.examenCount ?? 0} /> <span className="text-xs text-gray-400 font-semibold">lượt</span>
            </div>
            <p className="text-[11px] text-gray-400 mt-1.5">5 phút bình an trước khi ngủ</p>
          </div>

          <div className="rounded-2xl bg-surface-container-low/70 p-3.5 border border-purple-50">
            <p className="text-[11px] font-semibold text-gray-500">Ý cầu nguyện tháng này</p>
            <div className="text-xl font-extrabold text-emerald-700 mt-1">
              <AnimatedNumber value={comm?.prayerIntentionsCount ?? 0} /> <span className="text-xs text-gray-400 font-semibold">ý chỉ</span>
            </div>
            <p className="text-[11px] text-gray-400 mt-1.5">Hiệp thông trên Bảng ý cầu nguyện</p>
          </div>
        </div>
      </div>

      {/* 1. HÁI LỘC LỜI CHÚA (3D FLIP) + 2. XÉT MÌNH CUỐI NGÀY */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* HÁI LỘC LỜI CHÚA */}
        <div className="xl:col-span-6 rounded-3xl bg-white border border-purple-50 p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-extrabold text-gray-900 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-500" /> Hái Lộc Lời Chúa hôm nay
              </h3>
              <p className="text-xs text-gray-500">Mỗi ngày rút một câu Lời Chúa làm kim chỉ nam sống đạo.</p>
            </div>
            {scriptureToday && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold">
                <CheckCircle2 className="w-3.5 h-3.5" /> Đã nhận hôm nay
              </span>
            )}
          </div>

          <div className="[perspective:1000px]">
            <div
              className={cn(
                "rounded-3xl p-6 min-h-[230px] flex flex-col justify-between transition-transform duration-500 shadow-lg",
                flipping && "[transform:rotateY(180deg)]"
              )}
              style={{
                background: scriptureToday
                  ? "linear-gradient(135deg,#2e1065 0%,#5b21b6 55%,#9a3412 100%)"
                  : "linear-gradient(135deg,#1e1b4b 0%,#4338ca 60%,#7c3aed 100%)",
              }}
            >
              {isLoading && !data ? (
                <p className="text-xs text-[#e9d5ff]">Đang tải…</p>
              ) : scriptureToday ? (
                <>
                  <div className="space-y-3">
                    <span className="inline-block text-[11px] font-extrabold uppercase tracking-widest text-[#fde68a]">
                      Lộc Lời Chúa · {scriptureToday.verseRef}
                    </span>
                    <blockquote className="text-lg sm:text-xl font-extrabold text-[#ffffff] leading-snug">
                      “{scriptureToday.verseText}”
                    </blockquote>
                    {scriptureToday.reflectionNote && (
                      <div className="rounded-2xl bg-[#ffffff]/10 px-3.5 py-2.5 text-xs text-[#f3e8ff] leading-relaxed">
                        <b className="text-[#fde68a]">Gợi ý sống hôm nay:</b> {scriptureToday.reflectionNote}
                      </div>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-4">
                    <span className="text-[11px] text-[#ddd6fe]">Pax et Bonum</span>
                    <button
                      type="button"
                      onClick={() =>
                        downloadScriptureStory(
                          scriptureToday.verseRef ?? "Lời Chúa",
                          scriptureToday.verseText ?? "",
                          scriptureToday.reflectionNote,
                          data?.todayIso ?? new Date().toISOString().slice(0, 10)
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#ffffff] text-[#4c1d95] text-xs font-extrabold shadow-xs hover:opacity-95 transition"
                    >
                      <Download className="w-3.5 h-3.5" /> Tải ảnh Story 9:16
                    </button>
                  </div>
                </>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-center gap-4 py-4">
                  <div className="w-14 h-14 rounded-2xl bg-[#ffffff]/15 text-[#fde68a] flex items-center justify-center text-2xl">
                    🕊️
                  </div>
                  <div>
                    <p className="text-base font-extrabold text-[#ffffff]">Thẻ Lời Chúa hôm nay đang chờ bạn</p>
                    <p className="text-xs text-[#ddd6fe] mt-1">Thinh lặng 5 giây rồi bấm rút thẻ để nhận câu Lời Chúa dành riêng cho hôm nay.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDrawScripture()}
                    disabled={busyDraw}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#ffffff] text-[#4c1d95] text-xs font-extrabold shadow-md hover:scale-[1.02] active:scale-95 transition disabled:opacity-60"
                  >
                    <Sparkles className="w-4 h-4" /> {busyDraw ? "Đang rút thẻ…" : "Rút Lộc Lời Chúa"}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* XÉT MÌNH CUỐI NGÀY (IGNATIAN EXAMEN) */}
        <div className="xl:col-span-6 rounded-3xl bg-white border border-purple-50 p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-extrabold text-gray-900 flex items-center gap-2">
                <BookHeart className="w-4 h-4 text-indigo-600" /> 5 phút Xét mình cuối ngày
              </h3>
              <p className="text-xs text-gray-500">Nhật ký riêng tư — chỉ một mình bạn xem được.</p>
            </div>
            {examenToday && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold">
                <CheckCircle2 className="w-3.5 h-3.5" /> Đã hoàn thành
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {EXAMEN_STEPS.map((st, idx) => (
              <button
                key={st.step}
                type="button"
                onClick={() => setExamenStep(idx)}
                className={cn(
                  "flex-1 h-2 rounded-full transition",
                  idx <= examenStep ? "bg-indigo-600" : "bg-gray-200"
                )}
                aria-label={`Bước ${st.step}: ${st.title}`}
              />
            ))}
          </div>

          <div className="rounded-2xl bg-indigo-50/50 border border-indigo-100 p-4 space-y-2 min-h-[124px]">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-700">
              Bước {EXAMEN_STEPS[examenStep].step}/5 · {EXAMEN_STEPS[examenStep].title}
            </p>
            <p className="text-sm text-gray-800 leading-relaxed">{EXAMEN_STEPS[examenStep].prompt}</p>
          </div>

          <CustomTextarea
            value={examenNote}
            onChange={(e) => setExamenNote(e.target.value)}
            rows={2}
            maxLength={1000}
            placeholder={examenToday?.reflectionNote ?? "Ghi nhanh 1 điều tạ ơn hoặc điều muốn sống tốt hơn ngày mai (tùy chọn)…"}
          />

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={examenStep === 0}
                onClick={() => setExamenStep((s) => Math.max(0, s - 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-gray-200 text-xs font-bold text-gray-700 disabled:opacity-40"
              >
                <ChevronLeft className="w-3.5 h-3.5" /> Trước
              </button>
              <button
                type="button"
                disabled={examenStep === EXAMEN_STEPS.length - 1}
                onClick={() => setExamenStep((s) => Math.min(EXAMEN_STEPS.length - 1, s + 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-gray-200 text-xs font-bold text-gray-700 disabled:opacity-40"
              >
                Tiếp <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => void saveExamen()}
              disabled={busyExamen}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition disabled:opacity-60"
            >
              <CheckCircle2 className="w-3.5 h-3.5" /> {busyExamen ? "Đang lưu…" : "Hoàn thành hôm nay"}
            </button>
          </div>
        </div>
      </div>

      {/* 3. CHUỖI MÂN CÔI TƯƠNG TÁC */}
      <div className="rounded-3xl bg-white border border-purple-50 p-5 sm:p-6 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-extrabold text-gray-900 flex items-center gap-2">
              <Flame className="w-4 h-4 text-primary" /> Chuỗi Mân Côi Tương Tác
            </h3>
            <p className="text-xs text-gray-500">Chạm từng hạt để lần chuỗi (có rung nhẹ trên điện thoại) và góp vào mục tiêu tháng của Lưu Xá.</p>
          </div>
          <div className="w-full sm:w-72">
            <CustomSelect
              value={mysteryKey}
              onChange={(v) => {
                setMysteryKey(v);
                setDecadeIdx(0);
                setBeadIdx(0);
              }}
              options={MYSTERY_OPTIONS}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
          {mystery.decades.map((d, idx) => {
            const done = completedDecades.includes(idx);
            const active = idx === decadeIdx;
            return (
              <button
                key={d.title}
                type="button"
                onClick={() => {
                  setDecadeIdx(idx);
                  setBeadIdx(0);
                }}
                className={cn(
                  "rounded-2xl p-3 text-left border transition text-xs",
                  active
                    ? "border-primary bg-purple-50 text-primary font-bold"
                    : done
                      ? "border-emerald-200 bg-emerald-50/50 text-emerald-800"
                      : "border-gray-100 bg-surface-container-low/50 text-gray-600 hover:border-purple-200"
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="font-extrabold">Chục {idx + 1}</span>
                  {done && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />}
                </div>
                <p className="text-[11px] line-clamp-2 mt-1 opacity-85">{d.title.replace(/^Thứ [^:]+:\s*/, "")}</p>
              </button>
            );
          })}
        </div>

        <div className="rounded-3xl bg-surface-container-low/60 border border-purple-100 p-5 flex flex-col items-center text-center gap-4">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-primary">{mystery.title} · {mystery.daysLabel}</p>
            <h4 className="text-base font-extrabold text-gray-900 mt-1">{currentDecade.title}</h4>
            <p className="text-xs text-gray-500 mt-0.5 italic">{currentDecade.fruit}</p>
          </div>

          {/* 1 hạt Lạy Cha + 10 hạt Kính Mừng */}
          <div className="flex flex-wrap items-center justify-center gap-2.5 max-w-md py-2">
            <button
              type="button"
              onClick={() => setBeadIdx(0)}
              title="Kinh Lạy Cha"
              className={cn(
                "w-9 h-9 rounded-full border-2 font-extrabold text-[11px] transition flex items-center justify-center",
                beadIdx >= 0 ? "bg-amber-500 border-amber-600 text-white shadow-xs" : "bg-white border-gray-300 text-gray-500"
              )}
            >
              ✝
            </button>
            {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => {
              const passed = beadIdx >= n;
              const current = beadIdx === n;
              return (
                <button
                  key={n}
                  type="button"
                  onClick={() => setBeadIdx(n)}
                  aria-label={`Hạt Kính Mừng thứ ${n}`}
                  className={cn(
                    "w-7 h-7 rounded-full border-2 text-[10px] font-bold transition",
                    current
                      ? "scale-125 bg-primary border-primary text-white shadow-md"
                      : passed
                        ? "bg-primary/80 border-primary text-white"
                        : "bg-white border-purple-200 text-gray-400 hover:border-primary"
                  )}
                >
                  {n}
                </button>
              );
            })}
          </div>

          <p className="text-xs font-semibold text-gray-600">
            {beadIdx === 0 ? "Kinh Lạy Cha (khởi đầu chục)" : `Kinh Kính Mừng ${beadIdx}/10`}
            {beadIdx === 10 ? " · Đọc Kinh Sáng Danh rồi chuyển chục tiếp" : ""}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={tapNextBead}
              className="px-6 py-3 rounded-2xl bg-primary hover:bg-primary-container text-white text-xs font-extrabold shadow-md shadow-primary/20 active:scale-95 transition"
            >
              {beadIdx < 10 ? "Lần hạt tiếp theo →" : decadeIdx < 4 ? "Xong chục này → Sang chục tiếp" : "Hoàn tất 5 chục!"}
            </button>
            <button
              type="button"
              onClick={() => {
                setBeadIdx(0);
                setDecadeIdx(0);
                setCompletedDecades([]);
              }}
              className="inline-flex items-center gap-1 px-3 py-2.5 rounded-2xl border border-gray-200 bg-white text-xs font-bold text-gray-600 hover:bg-gray-50"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Đặt lại
            </button>
            <button
              type="button"
              disabled={busyRosary}
              onClick={() => void saveRosary(Math.max(1, completedDecades.length || 1))}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition disabled:opacity-60"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              {rosaryToday ? `Đã ghi nhận (${rosaryToday.decadesCount} chục)` : `Ghi nhận ${Math.max(1, completedDecades.length || 1)} chục hôm nay`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
