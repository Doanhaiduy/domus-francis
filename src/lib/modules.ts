// Danh mục phân hệ Admin có thể tạm ẩn ("Đang bảo trì") — Tổng quan, Cài đặt, Hướng dẫn luôn mở.
// Cấu hình lưu ở settings.ui.disabled_modules: { "<href>": { message?: string; since?: string } }.

export const MODULE_SETTING_KEY = "ui.disabled_modules";
export const DEFAULT_MAINTENANCE_MESSAGE = "Phân hệ này đang tạm bảo trì. Anh em vui lòng quay lại sau nhé!";

export interface ModuleInfo {
  href: string;
  label: string;
  description: string;
}

export const TOGGLEABLE_MODULES: ModuleInfo[] = [
  { href: "/thong-bao", label: "Thông báo", description: "Bảng tin, thông báo của người quản lý" },
  { href: "/lich-su-kien", label: "Lịch & Sự kiện", description: "Lịch sinh hoạt, điểm danh, biểu quyết" },
  { href: "/thu-chi", label: "Thu Chi", description: "Quỹ, điện nước, phiếu chi, sổ quỹ, quỹ riêng cho chuyến đi / sự kiện" },
  { href: "/bep-com", label: "Bếp & Cơm", description: "Đăng ký suất ăn, thực đơn, kho bếp" },
  { href: "/hau-can", label: "Hậu Cần & Trực", description: "Trực nhật, báo hỏng, giặt đồ, tài sản" },
  { href: "/phung-vu", label: "Phụng Vụ", description: "Lịch phụng vụ, ý cầu nguyện, tài liệu" },
  { href: "/dien-dan", label: "Diễn Đàn", description: "Thảo luận, góp ý" },
  { href: "/xin-phep", label: "Xin phép", description: "Đơn xin vắng, về muộn, ngủ ngoài" },
  { href: "/thanh-vien", label: "Thành Viên", description: "Danh bạ, hồ sơ, đơn xin vào nhà" },
  { href: "/hoc-tap", label: "Học Tập", description: "Bảng điểm, minh chứng, phụ đạo" },
  { href: "/so-do-nha", label: "Sơ đồ nhà", description: "Phòng ở, xếp phòng" },
  { href: "/tham-quan", label: "Tham quan 3D", description: "Mô hình 3D tương tác tham quan khuôn viên & các phòng lưu xá" },
  { href: "/ky-luat", label: "Vi phạm & kỷ luật", description: "Luật phạt, ghi nhận vi phạm, hình phạt" },
  { href: "/khoanh-khac", label: "Khoảnh Khắc", description: "Album ảnh cộng đoàn" },
  { href: "/goc-vui", label: "Góc Sinh Hoạt", description: "Sinh nhật & Bổn mạng, Vòng quay, Thiên Thần Hộ Mệnh, Đố vui cuối tuần, Lưu Xá Wrapped" },
  { href: "/cam-nang", label: "Cẩm Nang & Wi-Fi", description: "QR Wi-Fi các tầng, giờ lễ nhà thờ Nha Trang và bản đồ tiện ích quanh lưu xá" },
];

export type DisabledModules = Record<string, { message?: string; since?: string }>;

export interface ModulesStateDto {
  disabled: DisabledModules;
  /** Người xem có quyền đổi cấu hình (setting.write) — vẫn vào được phân hệ đang ẩn để kiểm tra. */
  canManage: boolean;
}

/** Phân hệ chứa đường dẫn hiện tại (vd. /thu-chi/abc ⇒ /thu-chi). */
export function moduleOfPath(pathname: string): ModuleInfo | undefined {
  return TOGGLEABLE_MODULES.find((m) => pathname === m.href || pathname.startsWith(`${m.href}/`));
}
