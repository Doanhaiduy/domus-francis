import { z } from "zod";
import { api } from "@/server/http";
import { resolveGoogleMapsLink } from "@/server/modules/local-guide-external";

const Schema = z.object({ url: z.string().trim().min(8).max(800) });

export const POST = api({}, async (ctx) => {
  const { url } = await ctx.body(Schema);
  return resolveGoogleMapsLink(url);
});
