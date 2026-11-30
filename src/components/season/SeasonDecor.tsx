"use client";

// Các mảnh trang trí theo mùa — đều là lớp phủ (pointer-events-none, aria-hidden), không đổi bố cục của trang:
//   SeasonLogoOrnament (góc logo) · SeasonGarland (cạnh dưới thanh tiêu đề) · SeasonSidebarCorner · SeasonChip (+ tùy chọn của người dùng)
//   SeasonBanner (lời chúc ở Tổng quan) · SeasonPreviewBar (Admin đang xem thử).
import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { X, Settings2, Eye, Music2, Pause } from "lucide-react";
import { cn } from "@/lib/utils";
import { useSession } from "@/lib/session";
import { artSvg, cornerSvg, lanternSVG, lightsSvg, ornSvg, patternSvg } from "./art";
import { greetingSuffix, seasonBanner, seasonCorner, seasonGarland, seasonLogo, SEASON_NAMES } from "./catalog";
import { setSeasonPreview, useSeason, type DecorPref } from "./SeasonProvider";

const svgHtml = (html: string) => ({ __html: html });

/** Trang trí nhỏ ở góc logo (logo cha phải có `relative`). */
export function SeasonLogoOrnament({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const { active, state } = useSeason();
  const k = active && state ? seasonLogo(state) : null;
  if (!k) return null;
  const cls = size === "sm" ? "w-[17px] h-[17px] -top-2 -right-2" : size === "lg" ? "w-7 h-7 -top-3 -right-3" : "w-5 h-5 -top-2.5 -right-2.5";
  return <span aria-hidden className={cn("season-orn absolute pointer-events-none [&>svg]:w-full [&>svg]:h-full [&>svg]:overflow-visible", cls)} dangerouslySetInnerHTML={svgHtml(ornSvg(k))} />;
}

/** Dải trang trí dưới thanh tiêu đề. Vật treo (đèn lồng) chỉ ở Tổng quan để không che nút ở trang làm việc. */
export function SeasonGarland() {
  const { active, state } = useSeason();
  const pathname = usePathname();
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  const g = active && state ? seasonGarland(state) : null;
  const lights = g?.t === "lights";
  useEffect(() => {
    if (!lights || !ref.current) return;
    const el = ref.current;
    const ro = new ResizeObserver(() => setW(Math.round(el.clientWidth)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [lights]);
  if (!g) return null;
  const base = "absolute left-0 right-0 top-full pointer-events-none -mt-px";
  if (g.t === "lights")
    return <div ref={ref} aria-hidden className={cn(base, "h-7 overflow-hidden")} dangerouslySetInnerHTML={svgHtml(w ? lightsSvg(w, w < 640 ? 16 : 22) : "")} />;
  if (g.t === "rope")
    return (
      <div aria-hidden className={cn(base, "h-[5px]")} style={{ background: "repeating-linear-gradient(-45deg,#8a5a33 0 3px,#b88550 3px 6px)" }}>
        {[40, 58, 76].map((x) => (
          <i key={x} className="absolute -top-[3px] w-[11px] h-[11px] rounded-full bg-[#7a4a26]" style={{ left: x }} />
        ))}
      </div>
    );
  if (g.t === "dots") return <div aria-hidden className={cn(base, "h-2")} style={{ background: `radial-gradient(circle at 7px 4px, ${g.c} 2.6px, transparent 3.2px) 0 0/16px 8px repeat-x` }} />;
  if (g.t === "lanterns") {
    const line = <div aria-hidden className={cn(base, "h-[3px]")} style={{ background: "linear-gradient(90deg,transparent,#c8102e 10%,#f2c230 50%,#c8102e 90%,transparent)" }} />;
    if (pathname !== "/") return line;
    return (
      <>
        {line}
        {/* Điện thoại: một chiếc ở góc phải. 640–1279px: không treo (sẽ đè lên ô ngày giờ). ≥ 1280px: hai chiếc ở khoảng trống giữa lời chào và ô ngày giờ. */}
        <div aria-hidden className="absolute top-full right-3 sm:hidden xl:flex xl:right-auto xl:left-1/2 flex gap-4 pointer-events-none">
          <span className="s-lan block origin-top w-5 xl:w-7 [&>svg]:w-full [&>svg]:h-auto" dangerouslySetInnerHTML={svgHtml(lanternSVG(28))} />
          <span className="s-lan hidden xl:block origin-top w-[22px] -mt-0.5 [animation-delay:-1.2s] [&>svg]:w-full [&>svg]:h-auto" dangerouslySetInnerHTML={svgHtml(lanternSVG(22))} />
        </div>
      </>
    );
  }
  return <div aria-hidden className={cn(base, g.shim && "season-shim")} style={{ background: g.bg, height: g.h ?? 3, backgroundSize: g.shim ? "200% 100%" : undefined }} />;
}

/** Cành trang trí cuối danh sách điều hướng (chỉ thanh bên máy tính). */
export function SeasonSidebarCorner() {
  const { active, state } = useSeason();
  const k = active && state ? seasonCorner(state) : null;
  if (!k) return null;
  return <div aria-hidden className="mt-4 -mx-2 w-40 pointer-events-none select-none [&>svg]:w-full [&>svg]:h-auto" dangerouslySetInnerHTML={svgHtml(cornerSvg(k))} />;
}

const DECOR_OPTS: { v: DecorPref; label: string }[] = [
  { v: "full", label: "Đầy đủ" },
  { v: "static", label: "Tĩnh" },
  { v: "off", label: "Tắt" },
];

/** Lựa chọn Đầy đủ / Tĩnh / Tắt (dùng ở chip mùa và Cài đặt → Hồ sơ → Giao diện). */
export function SeasonDecorSegmented({ className }: { className?: string }) {
  const { decor, setDecor } = useSeason();
  return (
    <div role="radiogroup" aria-label="Trang trí theo mùa" className={cn("inline-flex p-1 rounded-xl bg-surface-container-low border border-purple-50 gap-1", className)}>
      {DECOR_OPTS.map((o) => (
        <button
          key={o.v}
          type="button"
          role="radio"
          aria-checked={decor === o.v}
          onClick={() => setDecor(o.v)}
          className={cn("flex-1 px-3 py-1.5 rounded-lg text-xs font-bold transition", decor === o.v ? "bg-white text-primary shadow-xs" : "text-gray-500 hover:text-gray-800")}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Chip mùa phụng vụ trên thanh tiêu đề + bảng chọn trang trí (= nút tạm dừng chuyển động theo WCAG 2.2.2). */
export function SeasonChip() {
  const { state, active } = useSeason();
  const { can } = useSession();
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false);
    };
    const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", h);
    document.addEventListener("keydown", k);
    return () => {
      document.removeEventListener("mousedown", h);
      document.removeEventListener("keydown", k);
    };
  }, [open]);
  if (!state) return null;
  const themed = active && state.id !== "ordinary";
  return (
    <div ref={wrap} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="dialog"
        title={`${state.lit.label} — tùy chọn trang trí theo mùa`}
        className={cn(
          "inline-flex items-center justify-center gap-1.5 h-8 min-w-8 px-2.5 max-[419px]:px-0 max-[419px]:w-8 rounded-full border text-[11px] font-bold whitespace-nowrap transition max-w-[46vw] sm:max-w-none",
          themed ? "season-chip" : "bg-surface-container-low border-purple-50 text-gray-600 hover:border-purple-200",
        )}
      >
        <span className="w-2 h-2 rounded-full shrink-0 ring-2 ring-black/5" style={{ background: state.lit.color }} />
        <span className="hidden md:inline truncate">{state.lit.label}</span>
        {/* Điện thoại hẹp: chỉ chấm màu (chừa chỗ cho chuông thông báo) */}
        <span className="md:hidden max-[419px]:hidden truncate">{state.lit.short}</span>
      </button>
      {open && (
        <div role="dialog" aria-label="Trang trí theo mùa" className="absolute right-0 top-[calc(100%+10px)] z-50 w-[min(19rem,calc(100vw-1.5rem))] p-4 rounded-2xl bg-white border border-purple-100 shadow-xl">
          <div className="text-sm font-bold text-gray-900">{state.lit.label}</div>
          <div className="text-[11px] text-gray-500 mt-0.5">
            {state.mode === "off" ? "Admin đang tắt giao diện theo mùa." : state.id === "ordinary" ? "Hôm nay không có trang trí theo mùa." : `Giao diện: ${SEASON_NAMES[state.id]}`}
          </div>
          <div className="mt-3 text-[11px] font-bold text-gray-600">Trang trí trên máy này</div>
          <SeasonDecorSegmented className="mt-1.5 w-full" />
          <p className="mt-2 text-[11px] text-gray-500 leading-relaxed">
            <b>Tĩnh</b>: giữ trang trí, tắt mọi chuyển động. <b>Tắt</b>: giao diện mặc định. Máy bật “Giảm chuyển động” sẽ tự tắt hiệu ứng.
          </p>
          {can("ui.season.manage") && (
            <Link href="/quan-tri?tab=season" onClick={() => setOpen(false)} className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline">
              <Settings2 className="w-3.5 h-3.5" /> Cấu hình cho cả nhà
            </Link>
          )}
        </div>
      )}
    </div>
  );
}

/** Nút ♪ nhạc nền (Giáng Sinh, Tết): mặc định tắt, chỉ phát khi bấm; bấm lần nữa để dừng. Tự ẩn khi mùa không có nhạc. */
export function SeasonMusicButton() {
  const { music, musicPlaying, toggleMusic } = useSeason();
  if (!music) return null;
  return (
    <button
      type="button"
      onClick={toggleMusic}
      aria-pressed={musicPlaying}
      aria-label={musicPlaying ? `Tắt nhạc nền: ${music.title}` : `Bật nhạc nền: ${music.title}`}
      title={musicPlaying ? `Đang phát: ${music.title} — bấm để tắt` : `Bật nhạc nền: ${music.title}`}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 h-8 min-w-8 px-2 rounded-full border text-[11px] font-bold transition shrink-0",
        musicPlaying ? "season-chip" : "bg-surface-container-low border-purple-50 text-gray-600 hover:border-purple-200",
      )}
    >
      {musicPlaying ? (
        <>
          <span aria-hidden className="season-eq">
            <i />
            <i />
            <i />
          </span>
          <Pause className="w-3.5 h-3.5" aria-hidden />
        </>
      ) : (
        <Music2 className="w-4 h-4" aria-hidden />
      )}
      <span className="hidden lg:inline">{musicPlaying ? "Đang phát" : "Nhạc"}</span>
    </button>
  );
}

/** Hậu tố lời chào ở Tổng quan theo mùa (null = dùng câu mặc định). */
export function useSeasonGreeting(): string | null {
  const { active, state } = useSeason();
  return active && state ? greetingSuffix(state) : null;
}

const bannerKey = "luuxa-season-banner";

/** Banner lời chúc theo mùa ở Tổng quan — "Ẩn hôm nay" nhớ đến hết ngày. */
export function SeasonBanner() {
  const { active, state, fireworks, burst } = useSeason();
  const [hidden, setHidden] = useState<string | null>(null);
  useEffect(() => {
    try {
      setHidden(localStorage.getItem(bannerKey));
    } catch {
      /* bỏ qua */
    }
  }, []);
  if (!active || !state) return null;
  const b = seasonBanner(state);
  if (!b) return null;
  const dayKey = `${state.id}:${state.today}`;
  if (hidden === dayKey) return null;
  const hide = () => {
    setHidden(dayKey);
    try {
      localStorage.setItem(bannerKey, dayKey);
    } catch {
      /* bỏ qua */
    }
  };
  return (
    <section aria-label="Lời chúc theo mùa" className="season-banner relative overflow-hidden rounded-3xl flex flex-col-reverse sm:flex-row animate-in fade-in duration-300">
      {b.pattern && <div aria-hidden className={cn("absolute inset-0 pointer-events-none", b.pattern === "stars" ? "opacity-40" : "opacity-[.13]")} dangerouslySetInnerHTML={svgHtml(patternSvg(b.pattern))} />}
      <button type="button" onClick={hide} title="Ẩn lời chúc đến hết hôm nay" className="season-ghost absolute top-2.5 right-2.5 z-10 inline-flex items-center gap-1 h-7 px-2.5 rounded-full text-[11px] font-bold">
        <X className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Ẩn hôm nay</span>
      </button>
      <div className="relative z-[1] flex-1 min-w-0 flex flex-col justify-center gap-2 px-5 pb-5 pt-1 sm:p-6 sm:pr-4">
        <span className="season-ghost self-start inline-flex px-2.5 py-1 rounded-full text-[10.5px] font-extrabold uppercase tracking-wider whitespace-normal">{b.eye}</span>
        <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight leading-tight">{b.title}</h2>
        <p className="season-sub text-[13px] sm:text-sm leading-relaxed max-w-xl">{b.sub}</p>
        {b.meta.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {b.meta.map((m) => (
              <span key={m} className="season-ghost px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-normal">
                {m}
              </span>
            ))}
          </div>
        )}
        <div className="flex flex-wrap gap-2 mt-1">
          {b.ctas.map((c, i) => {
            const cls = cn("inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition active:scale-95", i === 0 ? "season-btn" : "season-ghost");
            if (c.href)
              return (
                <Link key={c.label} href={c.href} className={cls}>
                  {c.label}
                </Link>
              );
            return (
              <button key={c.label} type="button" className={cls} onClick={() => (c.action === "fireworks" ? fireworks(6) : burst())}>
                {c.label}
              </button>
            );
          })}
        </div>
      </div>
      <div aria-hidden className="relative z-0 self-center sm:self-end w-full max-w-[220px] sm:max-w-none sm:w-[300px] shrink-0 px-6 pt-4 sm:p-0 sm:pr-5 [&>svg]:w-full [&>svg]:h-auto [&>svg]:max-h-[190px]" dangerouslySetInnerHTML={svgHtml(artSvg(b.art, b.artOpts))} />
    </section>
  );
}

/** Lời chúc ngắn ở trang đăng nhập (chip màu mùa). */
export function SeasonLoginGreeting() {
  const { active, state } = useSeason();
  const b = active && state ? seasonBanner(state) : null;
  if (!b) return null;
  return (
    <span className="season-chip mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[11px] font-bold">
      <span className="w-2 h-2 rounded-full" style={{ background: state!.lit.color }} />
      {b.title}
    </span>
  );
}

/** Vầng sáng màu mùa phủ nhẹ toàn màn hình (lớp phủ không nhận chuột, nằm dưới hiệu ứng rơi và hộp thoại). Chỉ màu — không đổi chữ/nền thẻ. */
export function SeasonWash() {
  const { active, state } = useSeason();
  if (!active || !state || state.bgLevel === "off") return null;
  return <div aria-hidden className="season-wash" data-level={state.bgLevel} />;
}

/** Nền trang đăng nhập: vầng sáng màu mùa + hình minh họa ở góc dưới (chỉ màn hình rộng). Logo cha cần `isolate`. */
export function SeasonLoginBackdrop() {
  const { active, state } = useSeason();
  const b = active && state ? seasonBanner(state) : null;
  if (!b || !state || state.bgLevel === "off") return null;
  return (
    <div aria-hidden className="season-login-bg absolute inset-0 -z-10 overflow-hidden pointer-events-none" data-level={state.bgLevel}>
      <div className="hidden md:block absolute right-[3%] bottom-[2%] w-[340px] max-w-[30vw] opacity-90 [&>svg]:w-full [&>svg]:h-auto" dangerouslySetInnerHTML={svgHtml(artSvg(b.art, b.artOpts))} />
    </div>
  );
}

/** Thanh nhỏ báo "đang xem thử" (chỉ máy Admin bật xem thử). */
export function SeasonPreviewBar() {
  const { previewAt, state } = useSeason();
  if (!previewAt) return null;
  const d = new Date(previewAt);
  const label = Number.isNaN(d.getTime()) ? previewAt : d.toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
  return (
    <div className="fixed left-1/2 -translate-x-1/2 bottom-[88px] lg:bottom-5 z-[60] flex items-center gap-2 pl-3.5 pr-1.5 py-1.5 rounded-full bg-gray-900/95 text-white text-xs font-semibold shadow-xl max-w-[calc(100vw-1.5rem)]">
      <Eye className="w-3.5 h-3.5 shrink-0" />
      <span className="truncate">
        Đang xem thử: {state ? SEASON_NAMES[state.id] : "…"} · {label}
      </span>
      <button type="button" onClick={() => setSeasonPreview(null)} className="shrink-0 px-2.5 py-1 rounded-full bg-white/15 hover:bg-white/25 font-bold">
        Thoát
      </button>
    </div>
  );
}
