"use client";

// Giao diện theo mùa — trạng thái dùng chung cho mọi trang (kể cả trang đăng nhập + trang công khai).
//  • Mùa do MÁY CHỦ tính (GET /api/v1/public/season, CDN nhớ 5 phút) ⇒ trình duyệt không phải tải bộ tính lịch phụng vụ.
//  • Nhớ bản gần nhất ở localStorage (`luuxa-season`) để lần mở sau hiện ngay; tự bỏ khi quá `endsAt` (không bao giờ hiện mùa đã qua).
//  • Lựa chọn của từng người (`luuxa-season-decor`): Đầy đủ / Tĩnh (giữ trang trí, tắt mọi chuyển động) / Tắt. Lưu trên thiết bị.
//  • Hiệu ứng canvas nạp lười (import động) chỉ khi: mùa có hiệu ứng, người dùng để "Đầy đủ", máy không bật Giảm chuyển động.
//  • Admin "Xem thử trên máy tôi" ⇒ `luuxa-season-preview-at` (một thời điểm) — chỉ máy đó thấy.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import useSWR from "swr";
import { swrFetcher } from "@/lib/api";
import { useTheme } from "@/lib/theme";
import { isPublicSitePath } from "@/lib/public-site";
import type { SeasonMusic, SeasonState } from "@/lib/seasons/types";
import { seasonFx, seasonTokens, type SeasonTokens } from "./catalog";
import { SEASON_ICON_THEME, seasonIconUrls } from "@/lib/seasons/icons";
import type { SeasonFx } from "./fx-engine";

export type DecorPref = "full" | "static" | "off";
const KEY_CACHE = "luuxa-season";
const KEY_DECOR = "luuxa-season-decor";
const KEY_PREVIEW = "luuxa-season-preview-at";
const PREVIEW_EVENT = "luuxa:season-preview";
const AUTH_PATHS = ["/dang-nhap", "/cho-phe-duyet", "/quen-mat-khau", "/dat-lai-mat-khau"];

const ls = {
  get(k: string): string | null {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set(k: string, v: string | null) {
    try {
      if (v === null) localStorage.removeItem(k);
      else localStorage.setItem(k, v);
    } catch {
      /* chế độ riêng tư / bị chặn — bỏ qua */
    }
  },
};

/** Bật/tắt xem thử từ trang Quản trị (thời điểm ISO; null = thoát xem thử). */
export function setSeasonPreview(at: string | null) {
  ls.set(KEY_PREVIEW, at);
  window.dispatchEvent(new CustomEvent(PREVIEW_EVENT));
}

interface SeasonCtx {
  /** Mùa đang áp dụng (null khi chưa tải). */
  state: SeasonState | null;
  /** Có trang trí ở trang hiện tại không (mùa ≠ Thường Niên, người dùng không tắt, Admin không tắt trang công khai/đăng nhập…). */
  active: boolean;
  /** Cho phép chuyển động (CSS + canvas). */
  motion: boolean;
  decor: DecorPref;
  setDecor: (d: DecorPref) => void;
  tokens: SeasonTokens | null;
  previewAt: string | null;
  fireworks: (sec?: number) => void;
  burst: () => void;
  /** Nhạc nền có thể bật ở trang này (null = ẩn nút ♪). KHÔNG BAO GIỜ tự phát — chỉ phát sau khi người dùng bấm. */
  music: SeasonMusic | null;
  musicPlaying: boolean;
  toggleMusic: () => void;
}

const Ctx = createContext<SeasonCtx | null>(null);
const NOOP_CTX: SeasonCtx = { state: null, active: false, motion: false, decor: "full", setDecor: () => {}, tokens: null, previewAt: null, fireworks: () => {}, burst: () => {}, music: null, musicPlaying: false, toggleMusic: () => {} };

export function useSeason(): SeasonCtx {
  return useContext(Ctx) ?? NOOP_CTX;
}

const VARS: (keyof SeasonTokens)[] = ["accent", "soft", "ink", "banner", "bink", "bsub", "btnbg", "btnfg"];

export function SeasonProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/";
  const { resolved } = useTheme();
  const dark = resolved === "dark";
  const [cached, setCached] = useState<SeasonState | null>(null);
  const [decor, setDecorState] = useState<DecorPref>("full");
  const [previewAt, setPreviewAt] = useState<string | null>(null);
  const [reduced, setReduced] = useState(false);

  // Đọc lựa chọn + bản nhớ (chỉ ở trình duyệt, sau khi gắn kết — tránh lệch HTML máy chủ)
  useEffect(() => {
    const d = ls.get(KEY_DECOR);
    if (d === "static" || d === "off") setDecorState(d);
    const readPreview = () => setPreviewAt(ls.get(KEY_PREVIEW));
    readPreview();
    window.addEventListener(PREVIEW_EVENT, readPreview);
    try {
      const c = JSON.parse(ls.get(KEY_CACHE) ?? "null") as SeasonState | null;
      if (c && c.endsAt && Date.parse(c.endsAt) > Date.now()) setCached(c);
    } catch {
      /* bản nhớ hỏng — bỏ qua */
    }
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onMq = () => setReduced(mq.matches);
    onMq();
    mq.addEventListener?.("change", onMq);
    return () => {
      window.removeEventListener(PREVIEW_EVENT, readPreview);
      mq.removeEventListener?.("change", onMq);
    };
  }, []);

  const key = `/api/v1/public/season${previewAt ? `?at=${encodeURIComponent(previewAt)}` : ""}`;
  const { data, mutate } = useSWR<SeasonState>(key, swrFetcher, { dedupingInterval: 300_000, revalidateOnFocus: true, shouldRetryOnError: false });

  useEffect(() => {
    if (data && !previewAt) ls.set(KEY_CACHE, JSON.stringify(data));
  }, [data, previewAt]);

  const state = data ?? (previewAt ? null : cached);

  // Đến mốc hết hiệu lực (17:00 / 18:00 / nửa đêm) ⇒ hỏi lại máy chủ (ứng dụng mở qua đêm Giáng Sinh vẫn đổi đúng giờ)
  useEffect(() => {
    if (!state?.endsAt || previewAt) return;
    let ms = Date.parse(state.endsAt) - Date.now() + 1500;
    if (ms <= 0) ms = 60_000; // CDN vừa trả bản cũ sát mốc ⇒ hỏi lại sau 1 phút
    if (ms > 86_400_000) return;
    const t = window.setTimeout(() => void mutate(), ms);
    return () => window.clearTimeout(t);
  }, [state?.endsAt, previewAt, mutate]);

  const setDecor = useCallback((d: DecorPref) => {
    setDecorState(d);
    ls.set(KEY_DECOR, d === "full" ? null : d);
  }, []);

  const isAuth = AUTH_PATHS.includes(pathname);
  const isPublic = isPublicSitePath(pathname);
  const allowedHere = !!state && (isAuth ? state.showOnLogin : isPublic ? state.showOnPublic : true);
  const active = !!state && state.id !== "ordinary" && decor !== "off" && allowedHere;
  const motion = active && decor === "full" && !reduced;
  const tokens = useMemo(() => (active && state ? seasonTokens(state, dark) : null), [active, state, dark]);

  // Biến màu + thuộc tính trên <html> (CSS dùng để tắt chuyển động khi "Tĩnh")
  useEffect(() => {
    const el = document.documentElement;
    if (tokens && state) {
      el.dataset.season = state.id;
      for (const k of VARS) el.style.setProperty(`--season-${k}`, tokens[k]);
    } else {
      delete el.dataset.season;
      for (const k of VARS) el.style.removeProperty(`--season-${k}`);
    }
    if (motion) delete el.dataset.seasonMotion;
    else el.dataset.seasonMotion = "off";
    if (state?.id === "holyweek" && state?.solemn) el.dataset.seasonSolemn = "1";
    else delete el.dataset.seasonSolemn;
  }, [tokens, state, motion]);

  // Đồng bộ tức thì favicon, apple-touch-icon & theme-color theo mùa (kể cả khi Admin xem thử)
  useEffect(() => {
    const seasonId = active && state ? state.id : "ordinary";
    const urls = seasonIconUrls(seasonId);
    const theme = SEASON_ICON_THEME[seasonId];

    // 1. Favicon tab trình duyệt
    const icons = Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"]'));
    for (const link of icons) {
      if (!link.dataset.defaultHref) link.dataset.defaultHref = link.getAttribute("href") ?? "";
      link.setAttribute("href", active ? urls.favicon : link.dataset.defaultHref);
    }

    // 2. apple-touch-icon (hữu ích khi người dùng iOS thêm mới vào MH chính trong mùa lễ)
    let apple = document.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]');
    if (apple) {
      if (!apple.dataset.defaultHref) apple.dataset.defaultHref = apple.getAttribute("href") ?? "";
      apple.setAttribute("href", active ? urls.apple180 : apple.dataset.defaultHref);
    } else if (active) {
      apple = document.createElement("link");
      apple.rel = "apple-touch-icon";
      apple.dataset.defaultHref = "/apple-icon.png";
      apple.href = urls.apple180;
      document.head.appendChild(apple);
    }

    // 3. theme-color thanh trình duyệt di động
    const metas = Array.from(document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]'));
    for (const m of metas) {
      if (!m.dataset.defaultColor) m.dataset.defaultColor = m.getAttribute("content") ?? "";
      const isDarkMeta = (m.getAttribute("media") ?? "").includes("dark");
      if (active) {
        m.setAttribute("content", isDarkMeta || dark ? "#12111a" : theme.themeColor);
      } else {
        m.setAttribute("content", m.dataset.defaultColor);
      }
    }
  }, [active, state, dark]);

  // Hiệu ứng canvas
  const fxRef = useRef<SeasonFx | null>(null);
  const fxKind = motion && state ? seasonFx(state) : "none";
  const emotional = pathname === "/" || isAuth || isPublic;
  const scopeOk = !state || state.fxScope === "all" || emotional;
  const want = fxKind !== "none" && scopeOk;
  const level = state && state.intensity !== "off" ? state.intensity : "vua";
  const density = emotional ? 1 : 0.5; // trang làm việc: nửa mật độ
  const palette = state?.id === "tet" ? ["#ffd21f", "#ff4d4d", "#ffffff", "#ff9ec7"] : undefined;

  useEffect(() => {
    let cancelled = false;
    if (!want) {
      fxRef.current?.configure({ kind: "none", level: "vua", dark, density });
      return;
    }
    void import("./fx-engine").then(({ createSeasonFx }) => {
      if (cancelled) return;
      if (!fxRef.current) fxRef.current = createSeasonFx();
      fxRef.current.configure({ kind: fxKind, level, dark, density, palette });
    });
    return () => {
      cancelled = true;
    };
  }, [want, fxKind, level, dark, density]); // eslint-disable-line react-hooks/exhaustive-deps

  // Gỡ canvas khi Provider bị gỡ (hot-reload / StrictMode gắn lại) — xóa tham chiếu để lần gắn sau tạo bản mới
  useEffect(
    () => () => {
      fxRef.current?.destroy();
      fxRef.current = null;
    },
    [],
  );

  const fireworks = useCallback(
    (sec = 6) => {
      if (!motion) return;
      void import("./fx-engine").then(({ createSeasonFx }) => {
        if (!fxRef.current) {
          fxRef.current = createSeasonFx();
          fxRef.current.configure({ kind: "none", level: "vua", dark, density: 1, palette });
        }
        fxRef.current.fireworks(sec);
      });
    },
    [motion, dark], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const burst = useCallback(() => {
    if (motion) fxRef.current?.burst();
  }, [motion]);

  // Giao thừa (Dương lịch / Âm lịch): đúng 00:00 giờ VN tự bắn pháo hoa 30 giây nếu đang mở ứng dụng
  useEffect(() => {
    if (!motion || !state || !(state.id === "newyear" || (state.id === "tet" && state.variant === "eve"))) return;
    const vnNow = new Date(Date.now() + 7 * 3600_000);
    const msToMidnight = Date.UTC(vnNow.getUTCFullYear(), vnNow.getUTCMonth(), vnNow.getUTCDate() + 1) - vnNow.getTime();
    if (msToMidnight > 12 * 3600_000) return; // 01/01 ban ngày: không hẹn
    const t = window.setTimeout(() => fireworks(30), msToMidnight + 200);
    return () => window.clearTimeout(t);
  }, [motion, state, fireworks]);

  // ---- Nhạc nền (chỉ Giáng Sinh + Tết; chỉ trong ứng dụng, không ở trang đăng nhập/công khai; người dùng "Tắt" trang trí thì không có) ----
  const music = active && !isPublic && !isAuth ? (state?.music ?? null) : null;
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const resumeRef = useRef(false);
  const [musicPlaying, setMusicPlaying] = useState(false);
  const stopMusic = useCallback(() => {
    audioRef.current?.pause();
    resumeRef.current = false;
    setMusicPlaying(false);
  }, []);
  const startMusic = useCallback(
    (m: SeasonMusic) => {
      let a = audioRef.current;
      if (!a) {
        a = new Audio();
        a.loop = true;
        a.preload = "none";
        a.volume = 0.35;
        a.addEventListener("error", () => setMusicPlaying(false));
        audioRef.current = a;
      }
      const el = a;
      if (el.dataset.key !== m.key) {
        el.src = m.src;
        el.dataset.key = m.key;
      }
      try {
        if ("mediaSession" in navigator) {
          navigator.mediaSession.metadata = new MediaMetadata({ title: m.title, artist: "Lưu Xá Phanxicô" });
          navigator.mediaSession.setActionHandler("pause", () => stopMusic());
          navigator.mediaSession.setActionHandler("play", () => void el.play().then(() => setMusicPlaying(true)).catch(() => {}));
        }
      } catch {
        /* trình duyệt không hỗ trợ — bỏ qua */
      }
      void el.play().then(() => setMusicPlaying(true)).catch(() => setMusicPlaying(false));
    },
    [stopMusic],
  );
  const toggleMusic = useCallback(() => {
    if (!music) return;
    if (audioRef.current && !audioRef.current.paused) stopMusic();
    else startMusic(music);
  }, [music, startMusic, stopMusic]);
  // Hết nhạc ở trang/mùa này (đổi mùa, Tam Nhật, người dùng tắt trang trí, sang trang công khai) ⇒ dừng; đổi bài khi đang phát ⇒ chuyển bài
  useEffect(() => {
    if (!music) {
      if (audioRef.current && !audioRef.current.paused) stopMusic();
      return;
    }
    if (audioRef.current && !audioRef.current.paused && audioRef.current.dataset.key !== music.key) startMusic(music);
  }, [music?.key, music?.src]); // eslint-disable-line react-hooks/exhaustive-deps
  // Ẩn tab/khóa màn hình ⇒ tạm dừng, quay lại thì tiếp tục (iOS/PWA hay treo âm thanh nền)
  useEffect(() => {
    const h = () => {
      const a = audioRef.current;
      if (!a) return;
      if (document.hidden && !a.paused) {
        resumeRef.current = true;
        a.pause();
      } else if (!document.hidden && resumeRef.current) {
        resumeRef.current = false;
        void a.play().catch(() => setMusicPlaying(false));
      }
    };
    document.addEventListener("visibilitychange", h);
    return () => document.removeEventListener("visibilitychange", h);
  }, []);
  useEffect(() => () => audioRef.current?.pause(), []);

  const value = useMemo<SeasonCtx>(
    () => ({ state, active, motion, decor, setDecor, tokens, previewAt, fireworks, burst, music, musicPlaying, toggleMusic }),
    [state, active, motion, decor, setDecor, tokens, previewAt, fireworks, burst, music, musicPlaying, toggleMusic],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
