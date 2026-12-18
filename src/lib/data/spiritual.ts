"use client";

import useSWR, { mutate as globalMutate } from "swr";
import { api, swrFetcher } from "@/lib/api";
import type { SpiritualLogDto, SpiritualLogKind, SpiritualToolsOverviewDto } from "@/lib/types/spiritual";

const KEY = "/api/v1/liturgy/spiritual-tools";

export function useSpiritualTools(enabled = true) {
  return useSWR<SpiritualToolsOverviewDto>(enabled ? KEY : null, swrFetcher, { revalidateOnFocus: false });
}

export const refreshSpiritualTools = () => globalMutate(KEY);

export const spiritualApi = {
  log: async (b: { kind: SpiritualLogKind; verseRef?: string | null; verseText?: string | null; reflectionNote?: string | null; decadesCount?: number }) => {
    const res = await api.post<SpiritualLogDto>(`${KEY}/log`, b);
    await globalMutate(KEY);
    return res;
  },
};
