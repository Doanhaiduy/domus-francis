// Giao diện theo mùa — kiểu dùng chung máy chủ + trình duyệt.
// Cấu hình (Admin, khóa settings `ui.season`) chỉ chứa lựa chọn; NGÀY của từng mùa tự tính mỗi năm (resolve.ts, chỉ chạy ở máy chủ).

export const SEASON_IDS = ["ordinary", "advent", "christmas", "newyear", "tet", "lent", "holyweek", "easter", "pentecost", "mary", "patron"] as const;
export type SeasonId = (typeof SEASON_IDS)[number];

/** Mức hiệu ứng: "nhe" = chạy 20 giây mỗi lần mở trang rồi tự dừng; "vua"/"nhieu" = liên tục. */
export const INTENSITIES = ["off", "nhe", "vua", "nhieu"] as const;
export type Intensity = (typeof INTENSITIES)[number];

/** Nền theo mùa: vầng sáng màu mùa phủ nhẹ lên cả ứng dụng ("nhe"/"dam"), "off" = không phủ. */
export type BgLevel = "off" | "nhe" | "dam";

/** Giáng Sinh: tuyết rơi, sao lấp lánh hay cả hai. */
export type ChristmasFx = "snow" | "stars" | "both";

export interface SeasonOverride {
  enabled?: boolean;
  intensity?: Intensity;
  /** Lời chúc thay cho câu mặc định trên banner (null/rỗng = dùng mặc định). */
  greeting?: string | null;
  /** Cho phép nút nhạc nền (chỉ có nghĩa với Giáng Sinh, Tết; mặc định bật — thành viên vẫn phải tự bấm mới phát). */
  music?: boolean;
}

/** Nhạc nền của mùa (chỉ Giáng Sinh + Tết). `src` là địa chỉ phát; `key` đổi khi đổi bài. */
export interface SeasonMusic {
  key: string;
  title: string;
  src: string;
}

export interface SeasonConfig {
  mode: "auto" | "manual" | "off";
  /** Thủ công: hiện một mùa đến hết ngày `until` (YYYY-MM-DD, giờ Việt Nam) rồi tự quay về Tự động. */
  manual: { season: SeasonId; until: string } | null;
  seasons: Partial<Record<SeasonId, SeasonOverride>>;
  christmasFx: ChristmasFx;
  bgLevel: BgLevel;
  /** "all": hiệu ứng ở mọi trang (trang làm việc tự giảm mật độ); "emotional": chỉ Tổng quan, đăng nhập, trang công khai. */
  fxScope: "all" | "emotional";
  showOnPublic: boolean;
  showOnLogin: boolean;
}

export const DEFAULT_SEASON_CONFIG: SeasonConfig = {
  mode: "auto",
  manual: null,
  seasons: {},
  christmasFx: "both",
  bgLevel: "nhe",
  fxScope: "all",
  showOnPublic: true,
  showOnLogin: true,
};

/** Mức hiệu ứng mặc định của từng mùa (Admin chỉnh được, trừ Tuần Thánh). */
export const DEFAULT_INTENSITY: Record<SeasonId, Intensity> = {
  ordinary: "off",
  advent: "vua",
  christmas: "vua",
  newyear: "vua",
  tet: "vua",
  lent: "off",
  holyweek: "off",
  easter: "vua",
  pentecost: "nhe",
  mary: "nhe",
  patron: "vua",
};

/** Kiểu trang trí ngày Bổn mạng — tự chọn theo tên vị thánh trong cấu hình (org.patron_name). */
export type PatronStyle = "marian" | "franciscan" | "generic";

/** Trạng thái mùa đã tính cho một thời điểm — trả về từ GET /api/v1/public/season. */
export interface SeasonState {
  /** Giao diện đang áp dụng ("ordinary" = không trang trí). */
  id: SeasonId;
  /** Advent: "1".."4" · Tết: "pre" | "eve" | "d1".."d4" · Tuần Thánh: "palm" | "week" | "thu" | "fri" | "sat". */
  variant: string | null;
  /** Mùa Vọng từ 17/12: thêm dây đèn + nhấn mạnh đếm ngược. */
  late: boolean;
  /** Ngày hôm nay theo giờ Việt Nam (YYYY-MM-DD) và giờ:phút. */
  today: string;
  /** Hết hiệu lực lúc nào (ISO) — trình duyệt bỏ bản nhớ đệm sau mốc này để không bao giờ hiện mùa đã qua. */
  endsAt: string;
  /** Tam Nhật Vượt Qua: KHÓA hiệu ứng + nhạc, ẩn đồ trang trí vui. */
  solemn: boolean;
  /** Tết rơi vào Mùa Chay: trang trí tiết chế (hiệu ứng tối đa "Nhẹ"). */
  restrained: boolean;
  intensity: Intensity;
  christmasFx: ChristmasFx;
  bgLevel: BgLevel;
  fxScope: "all" | "emotional";
  showOnPublic: boolean;
  showOnLogin: boolean;
  /** Lời chúc do Admin đặt (null = mặc định trong catalog). */
  greeting: string | null;
  /** Nhạc nền có thể bật (null = không có nhạc ở mùa này / Admin tắt / Tam Nhật). Máy chủ điền ở GET /api/v1/public/season. */
  music: SeasonMusic | null;
  /** Đếm ngược tới mốc chính của mùa (Đêm Giáng Sinh, Tết, Phục Sinh) — null nếu không có. */
  countdown: { days: number; to: "christmas" | "tet" | "easter" } | null;
  /** Nhãn mùa phụng vụ cho chip trên thanh tiêu đề (luôn có, kể cả khi Admin tắt trang trí). */
  lit: { label: string; short: string; color: string };
  patron: { name: string | null; feast: string | null; style: PatronStyle };
  /** Tự động / thủ công / tắt — để trang Quản trị hiển thị. */
  mode: SeasonConfig["mode"];
}

/** Một đoạn trên dải lịch 12 tháng của trang Quản trị. */
export interface SeasonSpan {
  id: SeasonId;
  from: string;
  to: string;
}

export interface SeasonAdminDto {
  config: SeasonConfig;
  canManage: boolean;
  now: SeasonState;
  timeline: SeasonSpan[];
}
