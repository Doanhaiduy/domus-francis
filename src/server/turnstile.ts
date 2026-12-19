import "server-only";

// ---------------------------------------------------------------------
// Xác minh Cloudflare Turnstile phía máy chủ (dùng chung cho biểu mẫu công khai và xác thực).
// - Thiếu TURNSTILE_SECRET_KEY ⇒ coi như chưa bật CAPTCHA (trả true, các lớp chống spam khác vẫn chạy).
// - Có TURNSTILE_SECRET_KEY ⇒ bắt buộc token hợp lệ (fail-closed khi lỗi mạng / HTTP != 200 / sai action / sai hostname).
// - TURNSTILE_TEST_BASE_URL (chỉ loopback 127.0.0.1/localhost): dùng cho kiểm thử tự động không gọi ra ngoài.
// ---------------------------------------------------------------------

const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "[::1]"]);

function siteverifyUrl(): string {
  const raw = process.env.TURNSTILE_TEST_BASE_URL?.trim();
  if (raw) {
    try {
      const u = new URL(raw);
      if (LOOPBACK_HOSTS.has(u.hostname)) return `${raw.replace(/\/+$/, "")}/turnstile/v0/siteverify`;
    } catch {
      /* bỏ qua URL không hợp lệ */
    }
  }
  return "https://challenges.cloudflare.com/turnstile/v0/siteverify";
}

/** Khóa công khai Turnstile (chỉ trả về khi CẢ site key và secret key đều đã cấu hình). */
export function turnstileSiteKey(): string | null {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim();
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (!siteKey || !secret) return null;
  return siteKey;
}

export function turnstileConfigured(): boolean {
  return Boolean(turnstileSiteKey());
}

function allowedHostnames(): Set<string> | null {
  const raw = process.env.TURNSTILE_HOSTNAMES?.trim();
  if (!raw) return null;
  const list = raw
    .split(",")
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean);
  return list.length > 0 ? new Set(list) : null;
}

interface SiteverifyResult {
  success?: boolean;
  action?: string;
  hostname?: string;
}

/** true nếu chưa bật CAPTCHA (thiếu TURNSTILE_SECRET_KEY) hoặc mã xác minh hợp lệ (khớp action + hostname nếu cấu hình). */
export async function verifyTurnstile(token: string | undefined, ip: string | null, opts?: { action?: string }): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (!secret) return true;
  if (typeof token !== "string" || token.length === 0 || token.length > 2048) return false;
  try {
    const body = new URLSearchParams({ secret, response: token });
    if (ip) body.set("remoteip", ip);
    const res = await fetch(siteverifyUrl(), {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body,
      signal: AbortSignal.timeout(8_000),
      cache: "no-store",
    });
    if (!res.ok) return false;
    const result = (await res.json()) as SiteverifyResult;
    if (result.success !== true) return false;
    if (opts?.action && result.action && result.action !== opts.action) return false;
    const allow = allowedHostnames();
    if (allow && (!result.hostname || !allow.has(result.hostname.toLowerCase()))) return false;
    return true;
  } catch {
    return false;
  }
}
