"use client";

import useSWR, { mutate as globalMutate } from "swr";
import { api, swrFetcher } from "@/lib/api";
import type {
  DiscoverPlaceDto,
  GeocodeResultDto,
  LocalGuideDto,
  MassScheduleDto,
  PlaceCategory,
  RoutePreviewDto,
  VnChurchDetailDto,
  VnChurchMetaDto,
  VnChurchSummaryDto,
  WifiEncryption,
} from "@/lib/types/local-guide";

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
  phone?: string | null;
  lat?: number | null;
  lng?: number | null;
  massSchedule?: MassScheduleDto | null;
}

export const localGuideApi = {
  createWifi: (b: WifiInput) => api.post<{ id: string }>("/api/v1/local-guide/wifi", b),
  updateWifi: (id: string, b: WifiInput) => api.patch<{ ok: boolean }>(`/api/v1/local-guide/wifi/${id}`, b),
  deleteWifi: (id: string) => api.del<{ ok: boolean }>(`/api/v1/local-guide/wifi/${id}`),
  createPlace: (b: PlaceInput) => api.post<{ id: string }>("/api/v1/local-guide/places", b),
  updatePlace: (id: string, b: PlaceInput) => api.patch<{ ok: boolean }>(`/api/v1/local-guide/places/${id}`, b),
  deletePlace: (id: string) => api.del<{ ok: boolean }>(`/api/v1/local-guide/places/${id}`),
  toggleVote: (id: string) => api.post<{ voted: boolean; helpfulCount: number }>(`/api/v1/local-guide/places/${id}/vote`, {}),
  verifyPlace: (id: string) => api.post<{ verifiedAt: string; verifiedByName: string | null }>(`/api/v1/local-guide/places/${id}/verify`, {}),
  resolveLink: (url: string) => api.post<{ lat: number; lng: number; resolvedUrl: string }>("/api/v1/local-guide/resolve-link", { url }),
  discover: (params: { lat: number; lng: number; radiusM: number; category: PlaceCategory | "all" }) =>
    api.get<{ items: DiscoverPlaceDto[] }>(
      `/api/v1/local-guide/discover?lat=${params.lat}&lng=${params.lng}&radiusM=${params.radiusM}&category=${params.category}`
    ),
  geocode: (q: string) => api.get<{ items: GeocodeResultDto[] }>(`/api/v1/local-guide/geocode?q=${encodeURIComponent(q)}`),
  routePreview: (lat: number, lng: number, profile: "foot" | "driving") =>
    api.get<RoutePreviewDto>(`/api/v1/local-guide/route?lat=${lat}&lng=${lng}&profile=${profile}`),
  vnChurchMeta: () => api.get<VnChurchMetaDto>("/api/v1/local-guide/churches-vn?mode=meta"),
  vnChurchSearch: (p: { q?: string; dioceseId?: number | null; provinceId?: number | null; page?: number }) => {
    const qs = new URLSearchParams({ mode: "search", page: String(p.page ?? 1) });
    if (p.q?.trim()) qs.set("q", p.q.trim());
    if (p.dioceseId) qs.set("dioceseId", String(p.dioceseId));
    if (p.provinceId) qs.set("provinceId", String(p.provinceId));
    return api.get<{ items: VnChurchSummaryDto[]; total: number; totalPages: number }>(`/api/v1/local-guide/churches-vn?${qs.toString()}`);
  },
  vnChurchNearby: (lat: number, lng: number, radiusKm = 25) =>
    api.get<{ items: VnChurchSummaryDto[] }>(`/api/v1/local-guide/churches-vn?mode=nearby&lat=${lat}&lng=${lng}&radiusKm=${radiusKm}`),
  vnChurchDetail: (url: string) =>
    api.get<VnChurchDetailDto>(`/api/v1/local-guide/churches-vn?mode=detail&url=${encodeURIComponent(url)}`),
};
