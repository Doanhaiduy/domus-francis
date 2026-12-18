import { z } from "zod";
import { api } from "@/server/http";
import { badRequest } from "@/server/errors";

const PostSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("dog"),
    dogId: z.enum(["binh", "long"]),
    kind: z.enum(["pet", "treat"]),
  }),
  z.object({
    action: z.literal("hunt"),
    seasonKey: z.string().trim().min(2).max(40),
    itemCode: z.string().trim().min(2).max(40),
  }),
]);

export const GET = api({}, async (ctx) => {
  const seasonKey = ctx.query.get("seasonKey")?.trim().slice(0, 40) || "default";
  return ctx.db(async (tx) => {
    const [dogsR, huntR] = await Promise.all([
      tx.query<{ dog_id: string; pet_count: number; treat_count: number }>(
        `SELECT dog_id, pet_count, treat_count FROM tour3d_dog_interactions`
      ),
      tx.query<{ item_code: string }>(
        `SELECT item_code FROM tour3d_hunt_claims WHERE member_id = app.current_member_id() AND season_key = $1`,
        [seasonKey]
      ),
    ]);
    const dogs: Record<"binh" | "long", { petCount: number; treatCount: number }> = {
      binh: { petCount: 0, treatCount: 0 },
      long: { petCount: 0, treatCount: 0 },
    };
    for (const d of dogsR.rows) {
      if (d.dog_id === "binh" || d.dog_id === "long") {
        dogs[d.dog_id] = { petCount: Number(d.pet_count) || 0, treatCount: Number(d.treat_count) || 0 };
      }
    }
    return {
      dogs,
      hunt: {
        seasonKey,
        foundCodes: huntR.rows.map((r) => r.item_code),
      },
    };
  });
});

export const POST = api({}, async (ctx) => {
  const b = await ctx.body(PostSchema);
  return ctx.db(async (tx) => {
    if (b.action === "dog") {
      const r = await tx.query<{ data: { dogId: string; petCount: number; treatCount: number } }>(
        `SELECT app.fn_tour3d_dog_interact($1, $2) AS data`,
        [b.dogId, b.kind]
      );
      return { ok: true, dog: r.rows[0].data };
    }
    const me = (await tx.query<{ id: string | null }>("SELECT app.current_member_id() AS id")).rows[0]?.id;
    if (!me) throw badRequest("Tài khoản chưa gắn hồ sơ thành viên.");
    await tx.query(
      `INSERT INTO tour3d_hunt_claims (member_id, season_key, item_code) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
      [me, b.seasonKey, b.itemCode]
    );
    const list = await tx.query<{ item_code: string }>(
      `SELECT item_code FROM tour3d_hunt_claims WHERE member_id = $1 AND season_key = $2`,
      [me, b.seasonKey]
    );
    return { ok: true, foundCodes: list.rows.map((r) => r.item_code) };
  });
});
