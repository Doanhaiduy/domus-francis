"use client";

/**
 * Bắn pháo giấy ăn mừng nhẹ bằng `canvas-confetti`.
 * Tự động tôn trọng `prefers-reduced-motion` và Tam Nhật Vượt Qua (`data-season-solemn="1"`).
 */
function canCelebrate(): boolean {
  if (typeof window === "undefined") return false;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return false;
  const ds = document.documentElement.dataset;
  if (ds.seasonSolemn === "1") return false;
  return true;
}

export async function fireCelebration(colors?: string[]): Promise<void> {
  if (!canCelebrate()) return;
  try {
    const confetti = (await import("canvas-confetti")).default;
    const palette = colors ?? ["#5f3add", "#f59e0b", "#10b981", "#ec4899"];
    void confetti({
      particleCount: 70,
      spread: 72,
      origin: { y: 0.65 },
      colors: palette,
      disableForReducedMotion: true,
    });
  } catch {
    /* bỏ qua nếu trình duyệt không hỗ trợ canvas */
  }
}

export async function fireMiniPop(): Promise<void> {
  if (!canCelebrate()) return;
  try {
    const confetti = (await import("canvas-confetti")).default;
    void confetti({
      particleCount: 32,
      spread: 50,
      startVelocity: 28,
      origin: { y: 0.72 },
      colors: ["#5f3add", "#10b981", "#fbbf24"],
      disableForReducedMotion: true,
    });
  } catch {
    /* bỏ qua */
  }
}
