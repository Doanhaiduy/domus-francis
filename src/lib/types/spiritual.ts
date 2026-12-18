export type SpiritualLogKind = "scripture_draw" | "rosary" | "examen";

export interface SpiritualLogDto {
  id: string;
  logDate: string;
  kind: SpiritualLogKind;
  verseRef: string | null;
  verseText: string | null;
  reflectionNote: string | null;
  decadesCount: number;
  createdAt: string;
}

export interface SpiritualCommunityProgressDto {
  month: string;
  scriptureCount: number;
  rosaryDecades: number;
  examenCount: number;
  prayerIntentionsCount: number;
  activeParticipants: number;
  rosaryGoal: number;
  scriptureGoal: number;
}

export interface SpiritualToolsOverviewDto {
  todayIso: string;
  todayLogs: Partial<Record<SpiritualLogKind, SpiritualLogDto>>;
  recentLogs: SpiritualLogDto[];
  community: SpiritualCommunityProgressDto;
}
