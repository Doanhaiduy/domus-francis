// Mẫu tin nhắn gửi nhóm Zalo (dùng chung client + server). Mỗi loại tin có mẫu mặc định + danh sách biến {tên};
// Trưởng nhà / Admin sửa mẫu ở Quản trị → Tích hợp Zalo (lưu ở settings.integration.zalo.templates).
// Dòng nào chỉ gồm biến rỗng sẽ tự bị bỏ, nên mẫu không để lại dòng trống khi thiếu dữ liệu (vd. không có ghi chú).
import type { ZaloEventKey } from "./types/settings";

export interface TemplatePlaceholder {
  name: string;
  desc: string;
  /** Giá trị minh họa cho bản xem trước */
  sample: string;
}

export interface TemplateDef {
  placeholders: TemplatePlaceholder[];
  default: string;
}

const HOUSE: TemplatePlaceholder = { name: "house", desc: "Tên lưu xá", sample: "Lưu Xá Sinh Viên Phanxicô Assisi" };

/**
 * Trang trong ứng dụng mà biến {link} trỏ tới theo từng loại tin (máy chủ tự gắn địa chỉ web phía trước — src/server/integrations/zalo.ts).
 * Nơi gửi có thể truyền liên kết cụ thể hơn (vd. đúng sự cố vừa báo, đúng ngày của sự kiện).
 */
export const ZALO_DEFAULT_LINK: Partial<Record<ZaloEventKey, string>> = {
  duty_week: "/hau-can?tab=truc-nhat",
  dues_reminder: "/thu-chi",
  facility_new: "/hau-can?tab=bao-hong",
  liturgy: "/lich-su-kien",
  mass_checkin_reminder: "/phung-vu?tab=checkin",
  announcement: "/thong-bao",
  event_new: "/lich-su-kien",
  event_reminder: "/lich-su-kien",
  reminder_schedule: "/lich-su-kien",
  room_change: "/so-do-nha",
  member_joined: "/thanh-vien",
  birthday: "/thanh-vien",
  leave_notice: "/xin-phep",
  leave_extension: "/xin-phep",
};

/** Biến {link}: liên kết mở thẳng trang tương ứng trong ứng dụng (anh em bấm từ nhóm Zalo). */
const LINK = (page: string, path: string): TemplatePlaceholder => ({ name: "link", desc: `Liên kết mở ${page} trên web Lưu Xá`, sample: `https://…${path}` });

export const ZALO_TEMPLATES: Record<ZaloEventKey, TemplateDef> = {
  duty_week: {
    placeholders: [
      HOUSE,
      { name: "week", desc: "Khoảng ngày của tuần", sample: "05/10 – 11/10/2026" },
      { name: "members", desc: "Người trực", sample: "Minh Tuấn & Văn Đức" },
      { name: "note", desc: "Ghi chú của Trưởng nhà (có thể trống)", sample: "Quét sân, đổ rác" },
      LINK("lịch trực (Hậu cần)", "/hau-can?tab=truc-nhat"),
    ],
    default: [
      "🧹 LỊCH TRỰC VỆ SINH SÂN NHÀ — {house}",
      "🗓️ Tuần {week}",
      "👥 Người trực: {members}",
      "📝 {note}",
      "Nhớ dọn dẹp sân nhà trong tuần này nhé. Cảm ơn anh em! 🕊️",
      "👉 Xem: {link}",
    ].join("\n"),
  },
  dues_reminder: {
    placeholders: [
      HOUSE,
      { name: "plan", desc: "Tên khoản thu", sample: "Quỹ kỳ T7–T12/2026" },
      { name: "due", desc: "Hạn nộp", sample: "15/10/2026" },
      { name: "status", desc: "Dòng tóm tắt số người chưa đóng", sample: "🔴 Còn 3 bạn chưa đóng:" },
      { name: "list", desc: "Danh sách người chưa đóng (nhiều dòng)", sample: "1. Hoàng Long (P.1) — 300.000đ\n2. Tuấn Kiệt (P.4) — 300.000đ" },
      { name: "account", desc: "Tài khoản nhận quỹ", sample: "Techcombank · 1903688889999 · TRAN VAN DUC" },
      { name: "transfer_note", desc: "Nội dung chuyển khoản", sample: "QUY-2026-07 <tên bạn>" },
      { name: "instruction", desc: "Hướng dẫn đóng tiền", sample: "Đóng tiền mặt cho Thủ quỹ hoặc chuyển khoản rồi bấm “Tôi đã đóng” trên web Lưu Xá nhé." },
      { name: "message", desc: "Lời nhắn thêm của người gửi (có thể trống)", sample: "Anh em sớm hoàn tất nhé" },
      LINK("trang Thu chi (mã QR, nút “Tôi đã đóng”)", "/thu-chi"),
    ],
    default: [
      "💰 NHẮC ĐÓNG QUỸ — {house}",
      "📌 {plan} · hạn {due}",
      "{status}",
      "{list}",
      "💳 Chuyển khoản: {account}",
      "📝 Nội dung: {transfer_note}",
      "{instruction}",
      "📣 {message}",
      "👉 Xem: {link}",
      "Pax et Bonum! 🕊️",
    ].join("\n"),
  },
  facility_new: {
    placeholders: [
      { name: "code", desc: "Mã sự cố", sample: "LOG-108" },
      { name: "title", desc: "Tiêu đề báo hỏng", sample: "Vòi nước tầng 2 bị rò" },
      { name: "urgency", desc: "Mức độ khẩn", sample: "Gấp (Trong ngày)" },
      { name: "location", desc: "Vị trí / phòng", sample: "Nhà vệ sinh tầng 2" },
      { name: "reporter", desc: "Người báo", sample: "Minh Tuấn" },
      LINK("đúng sự cố vừa báo (Hậu cần → Báo hỏng)", "/hau-can?tab=bao-hong"),
    ],
    default: ["🔧 BÁO HỎNG MỚI {code}", "• {title}", "• Mức độ: {urgency}", "• Vị trí: {location}", "Anh em Ban Hậu cần chú ý xử lý nhé.", "👉 Xem: {link}"].join("\n"),
  },
  liturgy: {
    placeholders: [
      { name: "title", desc: "Tên lễ / dịp", sample: "Còn 7 ngày: Lễ Các Thánh" },
      { name: "body", desc: "Nội dung nhắc", sample: "Lễ Các Thánh vào Thứ Bảy 1/11. Anh em nhớ tham dự Thánh lễ." },
      LINK("lịch (ngày lễ, check-in đi lễ)", "/lich-su-kien"),
    ],
    default: ["⛪ {title}", "{body}", "👉 Xem: {link}"].join("\n"),
  },
  mass_checkin_reminder: {
    placeholders: [
      { name: "title", desc: "Tên lễ hôm nay", sample: "Chúa Nhật IV Mùa Vọng" },
      { name: "occasion", desc: "Loại dịp", sample: "Chúa Nhật" },
      { name: "date", desc: "Ngày lễ", sample: "20/12" },
      { name: "deadline", desc: "Hạn check-in", sample: "22/12" },
      LINK("trang Check-in đi lễ", "/phung-vu?tab=checkin"),
    ],
    default: [
      "⛪ NHẮC CHECK-IN ĐI LỄ — {occasion} ({date})",
      "{title}",
      "Anh em dự Thánh lễ xong nhớ vào ứng dụng bấm check-in nhé (không bắt buộc chụp ảnh).",
      "⏳ Hạn check-in: hết ngày {deadline}",
      "👉 Check-in ngay: {link}",
    ].join("\n"),
  },
  announcement: {
    placeholders: [
      { name: "title", desc: "Tiêu đề thông báo", sample: "Lịch tĩnh tâm tháng 11" },
      { name: "content", desc: "Phần đầu nội dung (tối đa 400 ký tự)", sample: "Anh em đăng ký tham dự tĩnh tâm trước 30/10…" },
      LINK("bảng thông báo", "/thong-bao"),
    ],
    default: ["📣 THÔNG BÁO: {title}", "{content}", "👉 Xem chi tiết: {link}"].join("\n"),
  },
  event_new: {
    placeholders: [
      { name: "title", desc: "Tên sự kiện", sample: "Dã ngoại cộng đoàn" },
      { name: "when", desc: "Thời gian", sample: "07:00 ngày 12/10/2026" },
      { name: "location", desc: "Địa điểm", sample: "Hồ Đá Bàn" },
      { name: "description", desc: "Mô tả ngắn (có thể trống)", sample: "Mang theo nước và mũ nón" },
      LINK("lịch sự kiện", "/lich-su-kien"),
    ],
    default: [
      "📅 SỰ KIỆN MỚI: {title}",
      "🕒 {when}",
      "📍 {location}",
      "📝 {description}",
      "Anh em xem chi tiết và báo tham gia trên web Lưu Xá nhé.",
      "👉 Xem: {link}",
    ].join("\n"),
  },
  event_reminder: {
    placeholders: [
      { name: "day_label", desc: "HÔM NAY hoặc NGÀY MAI", sample: "HÔM NAY" },
      { name: "date", desc: "Thứ, ngày", sample: "Thứ Tư 08/10" },
      { name: "list", desc: "Danh sách sự kiện (nhiều dòng)", sample: "• 19:30 — Họp nhà @ Phòng sinh hoạt chung\n• 20:30 — Kinh Tối chung" },
      LINK("lịch sự kiện", "/lich-su-kien"),
    ],
    default: ["⏰ SỰ KIỆN {day_label} ({date})", "{list}", "Anh em sắp xếp thời gian tham gia nhé. 🕊️", "👉 Xem: {link}"].join("\n"),
  },
  reminder_schedule: {
    placeholders: [
      { name: "headline", desc: "Tiêu đề kèm giờ và 'hôm nay/tối nay'", sample: "Họp nhà — 21:00 tối (hôm nay)" },
      { name: "title", desc: "Tên lịch nhắc", sample: "Họp nhà" },
      { name: "time", desc: "Giờ diễn ra (có thể trống)", sample: "21:00 tối" },
      { name: "message", desc: "Nội dung thêm (có thể trống)", sample: "Tại phòng sinh hoạt chung" },
      LINK("lịch sự kiện", "/lich-su-kien"),
    ],
    default: ["📢 {headline}", "{message}"].join("\n"),
  },
  room_change: {
    placeholders: [
      { name: "member", desc: "Tên thành viên", sample: "Minh Tuấn" },
      { name: "room", desc: "Phòng mới", sample: "P.2" },
      LINK("sơ đồ nhà", "/so-do-nha"),
    ],
    default: "🚪 {member} chuyển sang {room}.",
  },
  member_joined: {
    placeholders: [
      { name: "member", desc: "Tên thành viên mới", sample: "Hoài An" },
      { name: "room_part", desc: "Phòng ở (vd. “, ở P.3”; có thể trống)", sample: ", ở P.3" },
      LINK("danh sách thành viên", "/thanh-vien"),
    ],
    default: "👋 Chào mừng {member} vào nhà{room_part}! Anh em giúp đỡ bạn làm quen nhé. 🕊️",
  },
  birthday: {
    placeholders: [
      { name: "names", desc: "Người sinh nhật hôm nay", sample: "Văn Đức" },
      { name: "them", desc: "“bạn” hoặc “các bạn”", sample: "bạn" },
      LINK("danh sách thành viên", "/thanh-vien"),
    ],
    default: ["🎂 Hôm nay sinh nhật {names}!", "Chúc {them} một ngày thật vui, bình an và luôn được Chúa gìn giữ. 🕊️"].join("\n"),
  },
  leave_notice: {
    placeholders: [
      HOUSE,
      { name: "kind", desc: "Loại đơn viết hoa: VỀ MUỘN, NGỦ NGOÀI, VỀ QUÊ, NGHỈ TẾT, NGHỈ HÈ…", sample: "VỀ MUỘN" },
      { name: "member", desc: "Người xin phép", sample: "Minh Tuấn" },
      { name: "when", desc: "Thời gian (giờ về dự kiến, hoặc từ ngày … đến ngày … với đơn nghỉ dài)", sample: "Dự kiến về lúc 23:30 hôm nay" },
      { name: "destination", desc: "Nơi đang ở / nơi đến (có thể trống)", sample: "Thư viện trường" },
      { name: "reason", desc: "Lý do", sample: "Thi xong lúc 21h, về trễ" },
      { name: "door", desc: "Người được nhờ để cửa (có thể trống)", sample: "Văn Đức" },
      LINK("trang Xin phép", "/xin-phep"),
    ],
    default: [
      "📣 {kind} — {member}",
      "🕒 {when}",
      "📍 {destination}",
      "📝 Lý do: {reason}",
      "🔑 Nhờ {door} để cửa giúp.",
      "Anh em chú ý giúp nhé. 🕊️",
      "👉 Xem: {link}",
    ].join("\n"),
  },
  leave_extension: {
    placeholders: [
      HOUSE,
      { name: "kind", desc: "Loại đơn: về muộn hoặc ngủ ngoài", sample: "về muộn" },
      { name: "member", desc: "Người xin thêm giờ", sample: "Minh Tuấn" },
      { name: "old_time", desc: "Giờ đã báo trước đó", sample: "23:30" },
      { name: "new_time", desc: "Giờ mới", sample: "00:30 (13/10)" },
      { name: "reason", desc: "Lý do xin thêm", sample: "Xe hỏng giữa đường, đang chờ sửa" },
      { name: "door", desc: "Người được nhờ để cửa (có thể trống)", sample: "Văn Đức" },
      LINK("trang Xin phép", "/xin-phep"),
    ],
    default: [
      "⏰ XIN THÊM GIỜ ({kind}) — {member}",
      "🕒 Đã báo về lúc {old_time}, nay xin về lúc {new_time}.",
      "📝 Lý do: {reason}",
      "🔑 {door} để cửa giúp nhé.",
      "Anh em chú ý giúp. 🕊️",
      "👉 Xem: {link}",
    ].join("\n"),
  },
};

const PH = /\{([a-z_]+)\}/g;

/** Thay {biến}; bỏ các dòng mà mọi biến đều rỗng; gộp dòng trống thừa. */
export function renderTemplate(tpl: string, vars: Record<string, string | undefined | null>): string {
  const lines = tpl.replace(/\r\n/g, "\n").split("\n");
  const out: string[] = [];
  for (const line of lines) {
    const names = [...line.matchAll(PH)].map((m) => m[1]);
    const rendered = line.replace(PH, (_, n: string) => (vars[n] ?? "").toString());
    if (names.length > 0 && names.every((n) => !(vars[n] ?? "").toString().trim())) continue; // dòng chỉ gồm biến rỗng
    out.push(rendered.replace(/[ \t]+$/g, ""));
  }
  return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

/** Mẫu đang dùng: bản người dùng đã sửa (nếu có và không rỗng) hoặc mặc định. */
export const templateFor = (templates: Record<string, string> | undefined | null, key: ZaloEventKey) => {
  const t = templates?.[key];
  return typeof t === "string" && t.trim() ? t : ZALO_TEMPLATES[key].default;
};

/** Kiểm mẫu: chỉ được dùng biến đã khai báo cho loại tin đó. Trả về thông báo lỗi hoặc null. */
export function validateTemplate(key: ZaloEventKey, tpl: string): string | null {
  const allowed = new Set(ZALO_TEMPLATES[key].placeholders.map((p) => p.name));
  for (const m of tpl.matchAll(PH)) if (!allowed.has(m[1])) return `Biến {${m[1]}} không dùng được cho loại tin này.`;
  if (tpl.length > 1500) return "Mẫu tối đa 1500 ký tự.";
  return null;
}

export const sampleVars = (key: ZaloEventKey) => Object.fromEntries(ZALO_TEMPLATES[key].placeholders.map((p) => [p.name, p.sample]));
