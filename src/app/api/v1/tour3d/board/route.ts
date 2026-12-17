import { api } from "@/server/http";
import { getTour3dBoard } from "@/server/modules/tour3d";

export const GET = api({}, (ctx) => ctx.db((tx) => getTour3dBoard(tx)));
