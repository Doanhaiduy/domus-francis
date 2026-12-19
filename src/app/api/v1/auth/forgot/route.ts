import { z } from "zod";
import { api } from "@/server/http";
import { ApiError } from "@/server/errors";
import { appOrigin, requestPasswordReset } from "@/server/auth/reset";
import { verifyTurnstile } from "@/server/turnstile";

const Body = z.object({
  identifier: z.string().trim().min(3, "Nhập email hoặc số điện thoại.").max(200),
  turnstileToken: z.string().max(4096).optional(),
});

/** Yêu cầu email đặt lại mật khẩu. Luôn trả { ok: true } (không lộ tài khoản có tồn tại hay không). */
export const POST = api({ auth: "public" }, async (ctx) => {
  const b = await ctx.body(Body);
  if (!(await verifyTurnstile(b.turnstileToken, ctx.ip, { action: "forgot_password" }))) {
    throw new ApiError(400, "CAPTCHA_FAILED", "Không xác minh được bạn là người thật. Hãy thử lại.");
  }
  await requestPasswordReset(b.identifier, { ip: ctx.ip, userAgent: ctx.req.headers.get("user-agent"), requestId: ctx.requestId }, appOrigin(ctx.req));
  return { ok: true };
});
