"use client";

import useSWR, { mutate as globalMutate } from "swr";
import { api, swrFetcher } from "@/lib/api";
import type { CelebrationOccasion, CelebrationsOverviewDto } from "@/lib/types/celebrations";

const KEY = "/api/v1/celebrations";

export function useCelebrations(enabled = true) {
  return useSWR<CelebrationsOverviewDto>(enabled ? KEY : null, swrFetcher, { revalidateOnFocus: false });
}

export const refreshCelebrations = () => globalMutate(KEY);

export const celebrationsApi = {
  sendWish: (b: { targetMemberId: string; occasion: CelebrationOccasion; occasionYear: number; message: string; sticker: string }) =>
    api.post<{ id: string }>("/api/v1/celebrations/wishes", b),
  deleteWish: (id: string) => api.del<{ ok: boolean }>(`/api/v1/celebrations/wishes/${id}`),
};
