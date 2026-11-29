"use client";
import useSWR, { mutate as globalMutate } from "swr";
import { api, swrFetcher } from "../api";
import type { SeasonAdminDto, SeasonConfig } from "../seasons/types";

export const SEASON_ADMIN_KEY = "/api/v1/ui/season";

/** Cấu hình giao diện theo mùa (chỉ Admin). */
export function useSeasonAdmin(enabled = true) {
  const { data, error, isLoading } = useSWR<SeasonAdminDto>(enabled ? SEASON_ADMIN_KEY : null, swrFetcher, { revalidateOnFocus: false });
  return { data, error, isLoading: isLoading && !data };
}

export const seasonApi = {
  save: async (config: SeasonConfig) => {
    const r = await api.put<{ config: SeasonConfig }>(SEASON_ADMIN_KEY, config);
    await globalMutate(SEASON_ADMIN_KEY);
    // Máy Admin thấy ngay (máy khác nhận trong ≤ 5 phút qua CDN)
    await globalMutate((k) => typeof k === "string" && k.startsWith("/api/v1/public/season"));
    return r;
  },
};
