"use client";

import useSWR, { mutate as globalMutate } from "swr";
import { api, swrFetcher } from "@/lib/api";
import type { LocalGuideDto, PlaceCategory, WifiEncryption } from "@/lib/types/local-guide";

const KEY = "/api/v1/local-guide";

export function useLocalGuide(enabled = true) {
  return useSWR<LocalGuideDto>(enabled ? KEY : null, swrFetcher, { revalidateOnFocus: false });
}

export const refreshLocalGuide = () => globalMutate(KEY);

export interface WifiInput {
  label: string;
  floorLabel?: string | null;
  ssid: string;
  password?: string | null;
  encryption: WifiEncryption;
  note?: string | null;
  sortOrder?: number;
  isActive?: boolean;
}

export interface PlaceInput {
  category: PlaceCategory;
  name: string;
  address?: string | null;
  distanceNote?: string | null;
  hoursNote?: string | null;
  priceNote?: string | null;
  mapsUrl?: string | null;
  tips?: string | null;
}

export const localGuideApi = {
  createWifi: (b: WifiInput) => api.post<{ id: string }>("/api/v1/local-guide/wifi", b),
  updateWifi: (id: string, b: WifiInput) => api.patch<{ ok: boolean }>(`/api/v1/local-guide/wifi/${id}`, b),
  deleteWifi: (id: string) => api.del<{ ok: boolean }>(`/api/v1/local-guide/wifi/${id}`),
  createPlace: (b: PlaceInput) => api.post<{ id: string }>("/api/v1/local-guide/places", b),
  updatePlace: (id: string, b: PlaceInput) => api.patch<{ ok: boolean }>(`/api/v1/local-guide/places/${id}`, b),
  deletePlace: (id: string) => api.del<{ ok: boolean }>(`/api/v1/local-guide/places/${id}`),
  toggleVote: (id: string) => api.post<{ voted: boolean; helpfulCount: number }>(`/api/v1/local-guide/places/${id}/vote`, {}),
};
