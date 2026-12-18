export const DAILY_STATUS_PRESETS = [
  { key: "study", emoji: "📚", label: "Đang ôn thi (xin giữ yên lặng)", defaultHours: 3 },
  { key: "home", emoji: "🏠", label: "Đang ở Lưu Xá", defaultHours: 4 },
  { key: "sport", emoji: "⚽", label: "Rủ đá bóng / cầu lông", defaultHours: 2 },
  { key: "coffee", emoji: "☕", label: "Đang học bài / cà phê", defaultHours: 3 },
  { key: "out", emoji: "🛵", label: "Đang đi học / đi làm", defaultHours: 4 },
  { key: "prayer", emoji: "🙏", label: "Đang cầu nguyện / đi lễ", defaultHours: 2 },
] as const;

export interface DailyStatusDto {
  memberId: string;
  preset: string;
  emoji: string;
  message: string;
  expiresAt: string;
  updatedAt: string;
}
