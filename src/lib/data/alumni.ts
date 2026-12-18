"use client";
// Hook dữ liệu + thao tác mạng lưới cựu thành viên & cơ hội thực tập/việc làm (SWR)
import useSWR, { mutate as globalMutate } from "swr";
import { api, swrFetcher } from "../api";
import type { AlumniInput, AlumniListDto, AlumniOpportunityDto, AlumniOpportunityInput } from "../types/alumni";

export const ALUMNI_KEY = "/api/v1/alumni";
export const ALUMNI_OPP_KEY = "/api/v1/alumni/opportunities";

export function useAlumni(enabled = true) {
  const { data, error, isLoading } = useSWR<AlumniListDto>(enabled ? ALUMNI_KEY : null, swrFetcher, { keepPreviousData: true, revalidateOnFocus: false });
  return { items: data?.items ?? [], canManage: data?.canManage ?? false, error, isLoading: isLoading && !data };
}

export function useAlumniOpportunities(enabled = true) {
  const { data, error, isLoading } = useSWR<{ items: AlumniOpportunityDto[]; canManage: boolean }>(enabled ? ALUMNI_OPP_KEY : null, swrFetcher, {
    keepPreviousData: true,
    revalidateOnFocus: false,
  });
  return { items: data?.items ?? [], canManage: data?.canManage ?? false, error, isLoading: isLoading && !data };
}

export const alumniApi = {
  save: async (memberId: string, b: AlumniInput) => {
    await api.put(`${ALUMNI_KEY}/${memberId}`, b);
    await globalMutate(ALUMNI_KEY);
  },
};

export const alumniOppApi = {
  create: async (b: AlumniOpportunityInput) => {
    const r = await api.post<{ id: string }>(ALUMNI_OPP_KEY, b);
    await globalMutate(ALUMNI_OPP_KEY);
    return r;
  },
  update: async (id: string, b: AlumniOpportunityInput) => {
    await api.patch(`${ALUMNI_OPP_KEY}/${id}`, b);
    await globalMutate(ALUMNI_OPP_KEY);
  },
  remove: async (id: string) => {
    await api.del(`${ALUMNI_OPP_KEY}/${id}`);
    await globalMutate(ALUMNI_OPP_KEY);
  },
};
