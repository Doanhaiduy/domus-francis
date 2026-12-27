import { api } from "@/server/http";
import { deleteRoom, getHouse, updateRoom } from "@/server/modules/house";
import { RoomSchema } from "@/server/modules/house-schema";
import { invalidateCache } from "@/server/ttl-cache";

const code = (p: Record<string, string>) => decodeURIComponent(p.code ?? "");

export const PATCH = api({}, async (ctx) => {
  const b = await ctx.body(RoomSchema);
  const house = await ctx.db(async (tx) => {
    await updateRoom(tx, code(ctx.params), b);
    return getHouse(tx);
  });
  invalidateCache("house:layout");
  return house;
});

export const DELETE = api({}, async (ctx) => {
  const house = await ctx.db(async (tx) => {
    await deleteRoom(tx, code(ctx.params));
    return getHouse(tx);
  });
  invalidateCache("house:layout");
  return house;
});
