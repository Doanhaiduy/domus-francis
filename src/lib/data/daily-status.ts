"use client";

import { useMemo } from "react";
import useSWR, { mutate as globalMutate } from "swr";
import { api, swrFetcher } from "@/lib/api";
import type { DailyStatusDto } from "@/lib/types/daily-status";

const MY_KEY = "/api/v1/me/status";
const ALL_KEY = "/api/v1/members/statuses";

export function useMyDailyStatus(enabled = true) {
  return useSWR<DailyStatusDto | null>(enabled ? MY_KEY : null, swrFetcher, { revalidateOnFocus: false });
}

export function useMemberDailyStatuses(enabled = true) {
  const q = useSWR<{ items: DailyStatusDto[] }>(enabled ? ALL_KEY : null, swrFetcher, {
    revalidateOnFocus: false,
    refreshInterval: 180_000,
  });
  const byMemberId = useMemo(() => {
    const map = new Map<string, DailyStatusDto>();
    for (const s of q.data?.items ?? []) map.set(s.memberId, s);
    return map;
  }, [q.data]);
  return { ...q, byMemberId };
}

export const refreshDailyStatuses = () => Promise.all([globalMutate(MY_KEY), globalMutate(ALL_KEY)]);

export const dailyStatusApi = {
  setMine: (b: { preset: string; emoji: string; message: string; hours: number }) => api.put<DailyStatusDto>(MY_KEY, b),
  clearMine: () => api.del<{ ok: boolean }>(MY_KEY),
};
