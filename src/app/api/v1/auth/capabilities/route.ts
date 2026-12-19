import { api } from "@/server/http";
import { emailConfigured } from "@/server/email";
import { registrationOpen } from "@/server/auth/session";
import { turnstileSiteKey } from "@/server/turnstile";

/** Tính năng xác thực đang bật (trang đăng nhập / quên mật khẩu dùng để ẩn/hiện "Quên mật khẩu", "Đăng ký tài khoản", Turnstile). */
export const GET = api({ auth: "public" }, async (ctx) => ({
  passwordReset: emailConfigured(),
  registrationOpen: await ctx.dbAs("luuxa_auth", registrationOpen),
  turnstileSiteKey: turnstileSiteKey(),
}));
