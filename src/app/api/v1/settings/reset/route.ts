import { api } from "@/server/http";
import { listSettings, resetSettings } from "@/server/modules/settings";
import { SettingsResetSchema } from "@/server/modules/settings-schema";
import { invalidateCache } from "@/server/ttl-cache";

/** Khôi phục nhiều khóa về mặc định trong một transaction. */
export const POST = api({}, async (ctx) => {
  const b = await ctx.body(SettingsResetSchema);
  const res = await ctx.db(async (tx) => {
    const r = await resetSettings(tx, b.keys);
    return { ...r, ...(await listSettings(tx)) };
  });
  invalidateCache("settings:public");
  return res;
});
