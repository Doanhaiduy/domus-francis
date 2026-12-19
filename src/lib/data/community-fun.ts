"use client";

import useSWR, { mutate as globalMutate } from "swr";
import { api, swrFetcher } from "@/lib/api";
import type {
  QuizCategory,
  QuizDetailDto,
  QuizSummaryDto,
  SecretSantaRoundDto,
  SecretSantaStateDto,
  SecretSantaStatus,
  WrappedConfigDto,
  WrappedDto,
} from "@/lib/types/community-fun";

const SANTA_LIST = "/api/v1/secret-santa";
const QUIZ_LIST = "/api/v1/quizzes";

export function useSecretSantaList(enabled = true) {
  return useSWR<{ items: SecretSantaRoundDto[]; canManage: boolean }>(enabled ? SANTA_LIST : null, swrFetcher, { revalidateOnFocus: false });
}

export function useSecretSantaState(id: string | null) {
  return useSWR<SecretSantaStateDto>(id ? `${SANTA_LIST}/${id}` : null, swrFetcher, { revalidateOnFocus: false });
}

export const refreshSecretSanta = (id?: string | null) =>
  Promise.all([globalMutate(SANTA_LIST), id ? globalMutate(`${SANTA_LIST}/${id}`) : Promise.resolve()]);

export const secretSantaApi = {
  createRound: (b: { title: string; seasonLabel?: string | null; description?: string | null; budgetHint?: string | null }) =>
    api.post<{ id: string }>(SANTA_LIST, b),
  updateRound: (id: string, b: { title?: string; status?: SecretSantaStatus }) => api.patch<{ ok: boolean }>(`${SANTA_LIST}/${id}`, b),
  deleteRound: (id: string) => api.del<{ ok: boolean }>(`${SANTA_LIST}/${id}`),
  join: (id: string, wishlist?: string | null) => api.post<{ ok: boolean }>(`${SANTA_LIST}/${id}/join`, { wishlist: wishlist || null }),
  leave: (id: string) => api.del<{ ok: boolean }>(`${SANTA_LIST}/${id}/join`),
  draw: (id: string) => api.post<{ count: number }>(`${SANTA_LIST}/${id}/draw`, {}),
  sendMessage: (id: string, direction: "angel_to_child" | "child_to_angel", content: string) =>
    api.post<{ id: string }>(`${SANTA_LIST}/${id}/messages`, { direction, content }),
};

export function useQuizList(enabled = true) {
  return useSWR<{ items: QuizSummaryDto[]; canManage: boolean }>(enabled ? QUIZ_LIST : null, swrFetcher, { revalidateOnFocus: false });
}

export function useQuizDetail(id: string | null) {
  return useSWR<QuizDetailDto>(id ? `${QUIZ_LIST}/${id}` : null, swrFetcher, { revalidateOnFocus: false });
}

export const refreshQuizzes = (id?: string | null) =>
  Promise.all([globalMutate(QUIZ_LIST), id ? globalMutate(`${QUIZ_LIST}/${id}`) : Promise.resolve()]);

export const quizApi = {
  create: (b: {
    title: string;
    category: QuizCategory;
    description?: string | null;
    timeLimitSec: number;
    status: "draft" | "open" | "closed";
    questions: { question: string; options: string[]; correctIndex: number; explanation?: string | null }[];
  }) => api.post<{ id: string }>(QUIZ_LIST, b),
  update: (id: string, b: { status?: "draft" | "open" | "closed"; title?: string }) => api.patch<{ ok: boolean }>(`${QUIZ_LIST}/${id}`, b),
  remove: (id: string) => api.del<{ ok: boolean }>(`${QUIZ_LIST}/${id}`),
  submit: (id: string, answers: Record<string, number>, durationSec: number) =>
    api.post<QuizDetailDto>(`${QUIZ_LIST}/${id}/submit`, { answers, durationSec }),
};

export function useWrapped(year: number, enabled = true) {
  return useSWR<WrappedDto>(enabled ? `/api/v1/wrapped?year=${year}` : null, swrFetcher, { revalidateOnFocus: false });
}

export const WRAPPED_CONFIG_KEY = "/api/v1/wrapped/config";

export function useWrappedConfig(enabled = true) {
  return useSWR<WrappedConfigDto>(enabled ? WRAPPED_CONFIG_KEY : null, swrFetcher, { revalidateOnFocus: false, dedupingInterval: 15_000 });
}

export const wrappedApi = {
  saveConfig: async (body: { enabled: boolean; year: number; message?: string; sendNotification?: boolean; sendZalo?: boolean }) => {
    const res = await api.put<{ config: WrappedConfigDto; notifiedCount: number; zaloSent: boolean; zaloReason?: string | null }>(WRAPPED_CONFIG_KEY, body);
    await Promise.all([
      globalMutate(WRAPPED_CONFIG_KEY, res.config, false),
      globalMutate((k) => typeof k === "string" && k.startsWith("/api/v1/wrapped?")),
    ]);
    return res;
  },
};
