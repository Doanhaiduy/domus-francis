"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ChevronLeft,
  ChevronRight,
  FastForward,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  SkipForward,
  X,
} from "lucide-react";
import confetti from "canvas-confetti";
import { fileUrl } from "@/lib/api";
import { cn } from "@/lib/utils";
import { AnimatedNumber } from "@/components/ui/AnimatedNumber";
import type { WrappedBadgeDto, WrappedPhotoDto } from "@/lib/types/community-fun";

export interface CinemaSlideDef {
  id: string;
  eye: string;
  title: string;
  mainValue?: number;
  mainSuffix?: string;
  mainText?: string;
  sub: string;
  extra?: React.ReactNode;
  badge: string;
  bg: string;
  /** Thời lượng mặc định (ms): 6500 hoặc 8500 cho slide biểu đồ / ảnh / huy hiệu */
  durationMs?: number;
  /** true nếu slide không có dữ liệu nổi bật (Smart-Skip sẽ tự bỏ qua khi bật) */
  isEmpty?: boolean;
  /** Bắn pháo giấy khi tới slide này */
  celebrate?: boolean;
  /** Lưới ảnh kỷ niệm thật từ Storage */
  photos?: WrappedPhotoDto[];
  /** Lưới huy hiệu thành tích */
  badges?: WrappedBadgeDto[];
}

interface Props {
  open: boolean;
  onClose: () => void;
  slides: CinemaSlideDef[];
  initialIndex?: number;
  title: string;
}

function PhotoCollage({ photos }: { photos: WrappedPhotoDto[] }) {
  const [failed, setFailed] = useState<Record<string, boolean>>({});
  const valid = photos.filter((p) => !failed[p.fileId] && fileUrl(p.fileId, "medium")).slice(0, 6);
  if (!valid.length) return null;
  const cols = valid.length === 1 ? "grid-cols-1" : valid.length <= 4 ? "grid-cols-2" : "grid-cols-3";
  return (
    <div className={cn("grid gap-2 max-w-md mx-auto w-full pt-2", cols)}>
      {valid.map((p, i) => {
        const src = fileUrl(p.fileId, "medium")!;
        return (
          <div
            key={p.fileId}
            className={cn(
              "relative rounded-2xl overflow-hidden border border-[#ffffff]/25 shadow-lg bg-[#000000]/30 aspect-square",
              i === 0 && valid.length === 3 && "col-span-2 aspect-[16/10]"
            )}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src}
              alt={p.caption ?? p.albumTitle}
              onError={() => setFailed((prev) => ({ ...prev, [p.fileId]: true }))}
              className="w-full h-full object-cover"
              loading="eager"
            />
            {p.likesCount > 0 && (
              <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded-full bg-[#000000]/55 text-[#ffffff] text-[10px] font-bold backdrop-blur-xs">
                ♥ {p.likesCount}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

function BadgesGrid({ badges }: { badges: WrappedBadgeDto[] }) {
  return (
    <div className="grid grid-cols-2 gap-2.5 max-w-lg mx-auto w-full pt-2 text-left">
      {badges.slice(0, 6).map((b) => (
        <div
          key={b.id}
          className="rounded-2xl p-3 bg-[#ffffff]/15 backdrop-blur-xs border border-[#ffffff]/20 flex items-start gap-2.5"
        >
          <span className="text-2xl leading-none shrink-0">{b.emoji}</span>
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-[#ffffff] leading-snug">{b.title}</p>
            <p className="text-[10px] text-[#e9d5ff] leading-tight mt-0.5">{b.desc}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function WrappedCinemaPlayer({ open, onClose, slides, initialIndex = 0, title }: Props) {
  const [mounted, setMounted] = useState(false);
  const [smartSkip, setSmartSkip] = useState(true);
  const [playing, setPlaying] = useState(true);
  const [holdPaused, setHoldPaused] = useState(false);
  const [speed, setSpeed] = useState<1 | 1.5>(1);
  const [progress, setProgress] = useState(0); // 0..1
  const [isFullscreen, setIsFullscreen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  const visibleSlides = useMemo(() => {
    if (!smartSkip) return slides;
    const filtered = slides.filter((s) => !s.isEmpty);
    return filtered.length > 0 ? filtered : slides;
  }, [slides, smartSkip]);

  const [index, setIndex] = useState(() => Math.min(initialIndex, Math.max(0, visibleSlides.length - 1)));
  const elapsedRef = useRef(0);
  const lastFrameRef = useRef<number | null>(null);
  const pointerDownAtRef = useRef<number>(0);
  const touchStartXRef = useRef<number | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const didHoldRef = useRef(false);
  const celebratedRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (open) {
      const targetSlide = slides[initialIndex];
      const nextIdx = targetSlide ? visibleSlides.findIndex((s) => s.id === targetSlide.id) : 0;
      setIndex(nextIdx >= 0 ? nextIdx : 0);
      elapsedRef.current = 0;
      setProgress(0);
      setPlaying(true);
      setHoldPaused(false);
      celebratedRef.current.clear();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialIndex]);

  useEffect(() => {
    if (index >= visibleSlides.length) {
      setIndex(Math.max(0, visibleSlides.length - 1));
      elapsedRef.current = 0;
      setProgress(0);
    }
  }, [visibleSlides.length, index]);

  // Khoá cuộn trang nền khi mở cinema player
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  // Theo dõi trạng thái Fullscreen native
  useEffect(() => {
    const onFs = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  const cur = visibleSlides[Math.min(index, Math.max(0, visibleSlides.length - 1))];
  const duration = cur?.durationMs ?? 6500;

  const goNext = useCallback(() => {
    elapsedRef.current = 0;
    setProgress(0);
    setIndex((i) => {
      if (i + 1 >= visibleSlides.length) {
        setPlaying(false);
        return i;
      }
      return i + 1;
    });
  }, [visibleSlides.length]);

  const goPrev = useCallback(() => {
    elapsedRef.current = 0;
    setProgress(0);
    setIndex((i) => Math.max(0, i - 1));
  }, []);

  const handleClose = useCallback(() => {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
    onClose();
  }, [onClose]);

  const toggleFullscreen = useCallback(() => {
    const el = rootRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      el.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  // Bắn pháo giấy khi vào slide nổi bật
  useEffect(() => {
    if (!open || !cur?.celebrate) return;
    if (celebratedRef.current.has(cur.id)) return;
    const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;
    celebratedRef.current.add(cur.id);
    confetti({
      particleCount: 70,
      spread: 75,
      origin: { y: 0.62 },
      colors: ["#fde68a", "#ffffff", "#a78bfa", "#f472b6", "#34d399"],
      zIndex: 90,
    });
  }, [open, cur]);

  // Vòng lặp requestAnimationFrame mượt cho thanh tiến trình
  useEffect(() => {
    if (!open || !playing || holdPaused) {
      lastFrameRef.current = null;
      return;
    }
    let rafId = 0;
    const tick = (now: number) => {
      if (lastFrameRef.current === null) lastFrameRef.current = now;
      const dt = Math.min(now - lastFrameRef.current, 120);
      lastFrameRef.current = now;
      elapsedRef.current += dt * speed;
      const ratio = Math.min(elapsedRef.current / duration, 1);
      setProgress(ratio);
      if (ratio >= 1) {
        if (index + 1 >= visibleSlides.length) {
          setPlaying(false);
          return;
        }
        elapsedRef.current = 0;
        setProgress(0);
        setIndex((i) => Math.min(visibleSlides.length - 1, i + 1));
        lastFrameRef.current = now;
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [open, playing, holdPaused, speed, duration, index, visibleSlides.length]);

  // Phím tắt
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        handleClose();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        goNext();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        goPrev();
      } else if (e.key === " " || e.code === "Space") {
        e.preventDefault();
        if (index === visibleSlides.length - 1 && progress >= 0.99) {
          elapsedRef.current = 0;
          setProgress(0);
          setIndex(0);
          setPlaying(true);
        } else {
          setPlaying((p) => !p);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, handleClose, goNext, goPrev, index, visibleSlides.length, progress]);

  const onStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button")) return;
    pointerDownAtRef.current = Date.now();
    didHoldRef.current = false;
    touchStartXRef.current = e.clientX;
    touchStartYRef.current = e.clientY;
    if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
    holdTimerRef.current = setTimeout(() => {
      didHoldRef.current = true;
      setHoldPaused(true);
    }, 220);
  };

  const onStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (didHoldRef.current) {
      setHoldPaused(false);
      didHoldRef.current = false;
      return;
    }
    if ((e.target as HTMLElement).closest("button")) return;
    const startX = touchStartXRef.current;
    const startY = touchStartYRef.current;
    if (startX !== null && startY !== null) {
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy)) {
        if (dx < 0) goNext();
        else goPrev();
        touchStartXRef.current = null;
        touchStartYRef.current = null;
        return;
      }
    }
    const elapsed = Date.now() - pointerDownAtRef.current;
    if (elapsed < 220) {
      const rect = e.currentTarget.getBoundingClientRect();
      const relX = (e.clientX - rect.left) / Math.max(rect.width, 1);
      if (relX < 0.3) goPrev();
      else goNext();
    }
    touchStartXRef.current = null;
    touchStartYRef.current = null;
  };

  const onStagePointerCancel = () => {
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    setHoldPaused(false);
    didHoldRef.current = false;
  };

  if (!open || !mounted || !cur) return null;

  const isAtEnd = index === visibleSlides.length - 1 && progress >= 0.99 && !playing;

  return createPortal(
    <div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label={`Trình chiếu toàn màn hình ${title}`}
      className="fixed inset-0 z-[70] flex items-center justify-center bg-[#090714] select-none overflow-hidden"
    >
      {/* Nền gradient theo slide */}
      <div
        className="absolute inset-0 transition-all duration-700 ease-out"
        style={{ background: cur.bg }}
      />
      {/* Ánh sáng trang trí nhẹ */}
      <div className="pointer-events-none absolute -top-32 -left-32 w-96 h-96 rounded-full bg-[#ffffff]/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -right-32 w-96 h-96 rounded-full bg-[#fde68a]/15 blur-3xl" />

      {/* Khung chính */}
      <div
        className="relative z-10 w-full h-full max-w-3xl mx-auto flex flex-col justify-between p-4 sm:p-7 touch-pan-y"
        onPointerDown={onStagePointerDown}
        onPointerUp={onStagePointerUp}
        onPointerCancel={onStagePointerCancel}
        onPointerLeave={onStagePointerCancel}
      >
        {/* Top bar: thanh tiến trình + nút điều khiển */}
        <div className="space-y-3">
          <div className="flex gap-1.5">
            {visibleSlides.map((s, idx) => {
              const fill = idx < index ? 100 : idx === index ? Math.round(progress * 1000) / 10 : 0;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setIndex(idx);
                    elapsedRef.current = 0;
                    setProgress(0);
                  }}
                  aria-label={`Chuyển tới trang ${idx + 1}: ${s.title}`}
                  className="h-1.5 flex-1 rounded-full bg-[#ffffff]/25 overflow-hidden hover:bg-[#ffffff]/35 transition"
                >
                  <div
                    className="h-full bg-[#ffffff] rounded-full"
                    style={{ width: `${fill}%` }}
                  />
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-extrabold text-[#fde68a] tracking-wider truncate uppercase">
                {title}
              </p>
              <p className="text-[10px] text-[#e9d5ff]/85 font-semibold">
                {index + 1} / {visibleSlides.length}
                {holdPaused ? " · Đang giữ để tạm dừng" : !playing ? " · Tạm dừng" : ""}
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setSmartSkip((v) => !v)}
                className={cn(
                  "inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[10px] font-bold transition border",
                  smartSkip
                    ? "bg-[#ffffff]/20 text-[#fde68a] border-[#fde68a]/40"
                    : "bg-[#000000]/25 text-[#ffffff]/75 border-[#ffffff]/15"
                )}
                title="Tự động bỏ qua trang không có dữ liệu"
              >
                <SkipForward className="w-3 h-3" />
                <span className="hidden sm:inline">Bỏ qua trống</span>
              </button>

              <button
                type="button"
                onClick={() => setSpeed((s) => (s === 1 ? 1.5 : 1))}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#000000]/25 hover:bg-[#000000]/40 text-[#ffffff] border border-[#ffffff]/20 text-[10px] font-bold transition"
                title="Tốc độ chuyển trang"
              >
                <FastForward className="w-3 h-3" />
                {speed}x
              </button>

              <button
                type="button"
                onClick={() => {
                  if (isAtEnd) {
                    elapsedRef.current = 0;
                    setProgress(0);
                    setIndex(0);
                    setPlaying(true);
                  } else {
                    setPlaying((p) => !p);
                  }
                }}
                className="p-2 rounded-xl bg-[#ffffff]/20 hover:bg-[#ffffff]/30 text-[#ffffff] transition"
                aria-label={playing ? "Tạm dừng" : "Tự chạy"}
              >
                {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={toggleFullscreen}
                className="hidden sm:inline-flex p-2 rounded-xl bg-[#ffffff]/15 hover:bg-[#ffffff]/25 text-[#ffffff] transition"
                aria-label={isFullscreen ? "Thu nhỏ toàn màn hình" : "Mở toàn màn hình trình duyệt"}
                title={isFullscreen ? "Thoát toàn màn hình" : "Toàn màn hình"}
              >
                {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={handleClose}
                className="p-2 rounded-xl bg-[#ffffff]/15 hover:bg-[#ffffff]/30 text-[#ffffff] transition"
                aria-label="Đóng trình chiếu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Nội dung slide */}
        <div
          key={cur.id}
          className="my-auto py-4 sm:py-6 flex flex-col items-center justify-center text-center space-y-4 overflow-y-auto max-h-[75vh]"
        >
          <span className="inline-block px-3 py-1 rounded-full bg-[#ffffff]/15 border border-[#ffffff]/20 text-[11px] font-extrabold uppercase tracking-widest text-[#fde68a]">
            {cur.eye}
          </span>
          <h2 className="text-2xl sm:text-4xl font-black text-[#ffffff] leading-tight max-w-2xl">
            {cur.title}
          </h2>
          {cur.mainValue !== undefined && (
            <div className="text-6xl sm:text-7xl font-black text-[#ffffff] tracking-tight drop-shadow-sm">
              <AnimatedNumber value={cur.mainValue} suffix={cur.mainSuffix} />
            </div>
          )}
          {cur.mainText && (
            <div className="text-4xl sm:text-6xl font-black text-[#ffffff] tracking-tight drop-shadow-sm">
              {cur.mainText}
            </div>
          )}
          <p className="text-sm sm:text-base text-[#f3e8ff] leading-relaxed max-w-xl">
            {cur.sub}
          </p>
          {cur.extra}
          {cur.photos && cur.photos.length > 0 && <PhotoCollage photos={cur.photos} />}
          {cur.badges && cur.badges.length > 0 && <BadgesGrid badges={cur.badges} />}
        </div>

        {/* Bottom bar */}
        <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#ffffff]/15">
          <button
            type="button"
            disabled={index === 0}
            onClick={goPrev}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#ffffff]/15 hover:bg-[#ffffff]/25 text-[#ffffff] text-xs font-bold disabled:opacity-30 transition"
          >
            <ChevronLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Trước</span>
          </button>

          <span className="text-[11px] font-bold text-[#fde68a] text-center truncate px-2">
            {cur.badge}
          </span>

          {isAtEnd ? (
            <button
              type="button"
              onClick={() => {
                elapsedRef.current = 0;
                setProgress(0);
                setIndex(0);
                setPlaying(true);
              }}
              className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[#fde68a] text-[#1e1b4b] text-xs font-black hover:bg-[#fef3c7] transition"
            >
              <Play className="w-3.5 h-3.5" /> Xem lại
            </button>
          ) : (
            <button
              type="button"
              disabled={index >= visibleSlides.length - 1}
              onClick={goNext}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#ffffff]/15 hover:bg-[#ffffff]/25 text-[#ffffff] text-xs font-bold disabled:opacity-30 transition"
            >
              <span className="hidden sm:inline">Tiếp</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
