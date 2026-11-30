// Nội dung "Hướng dẫn sử dụng" — dùng chung cho trang /huong-dan và file docs/HUONG_DAN_SU_DUNG.md
// (xuất bằng: node --experimental-strip-types scripts/docs/export-guide.mjs). Không import gì để Node đọc trực tiếp được.
//
// Nội dung là danh sách KHỐI có kiểu (bước, ghi chú, đường dẫn, bảng, thẻ, minh họa giao diện…) để trang hiển thị trực quan.
// Chữ trong khối hỗ trợ **đậm**, `mã`, [liên kết](/duong-dan).

export type GuideAudience = "all" | "member" | "treasurer" | "house_head" | "admin" | "custom";

export type GuideIcon =
  | "start" | "bell" | "calendar" | "church" | "wallet" | "meal" | "wrench" | "rules" | "users" | "sparkles"
  | "shield" | "settings" | "zalo" | "help" | "school" | "activity" | "home" | "book" | "receipt";

/** Minh họa giao diện dựng bằng chính các thành phần của ứng dụng (xem GuideDemos.tsx). */
export type GuideDemo =
  | "login" | "layout-desktop" | "layout-mobile" | "rsvp" | "calendar-legend" | "pay-states" | "pay-qr" | "meal"
  | "duty-week" | "zalo-bubble" | "zalo-calendar" | "approval-flow" | "fund-preview" | "roles" | "activity-log"
  | "ai-card" | "shortcuts" | "expense-states";

export type CalloutTone = "tip" | "info" | "warn" | "danger";

export type GuideBlock =
  | { t: "md"; text: string }
  | { t: "heading"; text: string }
  | { t: "callout"; tone: CalloutTone; title?: string; text: string }
  | { t: "steps"; title?: string; items: { title: string; text?: string; path?: string[]; demo?: GuideDemo }[] }
  | { t: "path"; label?: string; items: string[] }
  | { t: "cards"; cols?: 2 | 3; items: { icon: GuideIcon; title: string; text: string }[] }
  | { t: "demo"; name: GuideDemo; caption?: string }
  | { t: "table"; head: string[]; rows: string[][] }
  | { t: "tabs"; tabs: { label: string; blocks: GuideBlock[] }[] }
  | { t: "accordion"; items: { title: string; blocks: GuideBlock[] }[] };

export interface GuideSection {
  id: string;
  title: string;
  summary: string;
  icon: GuideIcon;
  /** Ai cần đọc mục này (vai trò hệ thống; "custom" = vai trò tự tạo như Trưởng ban Phụng vụ/Ẩm thực). */
  audience: GuideAudience[];
  blocks: GuideBlock[];
}

export const GUIDE_AUDIENCE_LABEL: Record<GuideAudience, string> = {
  all: "Mọi người",
  member: "Thành viên",
  treasurer: "Thủ quỹ",
  house_head: "Trưởng nhà",
  admin: "Admin",
  custom: "Trưởng ban (vai trò tự tạo)",
};

export const GUIDE_INTRO = "Ứng dụng quản lý sinh hoạt của Lưu Xá Phanxicô. Mỗi người thấy và làm được những việc theo **vai trò** của mình. Một người có thể giữ nhiều vai trò (ví dụ Trưởng nhà + Thành viên).";

export const GUIDE_ROLES: { role: GuideAudience; title: string; text: string }[] = [
  { role: "member", title: "Thành viên", text: "Mọi anh em trong nhà: xem thông báo, lịch, đăng ký cơm, lịch trực vệ sinh, luật nhà, đóng quỹ, nhập bảng điểm…" },
  { role: "treasurer", title: "Thủ quỹ", text: "Giữ quỹ: lập kỳ thu quỹ, nhập tiền điện nước, ghi thu, lập/duyệt phiếu chi, sổ quỹ." },
  { role: "house_head", title: "Trưởng nhà", text: "Điều hành: duyệt đơn vào nhà, thành viên & phòng ở, trực nhật, đồng ký chi, thông báo, nhắc tự động qua Zalo, cấu hình chung." },
  { role: "admin", title: "Admin", text: "Quản trị hệ thống với **toàn quyền**: có mọi quyền của mọi vai trò (kể cả quyền được thêm về sau) — tài khoản, vai trò & quyền, phân hệ, danh mục, trợ lý AI, nhật ký hoạt động, và cả duyệt chi, duyệt đơn xin phép, ghi thu, đăng bài công khai… Chỉ các quy tắc **tách người** (không tự duyệt phiếu/đơn của chính mình) vẫn áp dụng cho mọi người." },
  { role: "custom", title: "Trưởng ban (vai trò tự tạo)", text: "Trưởng ban Phụng vụ, Ẩm thực, Truyền thông… do Admin tạo và chọn quyền." },
];

/** Lối tắt "Bắt đầu nhanh" ở đầu trang. */
export const GUIDE_QUICK: { icon: GuideIcon; title: string; text: string; target: string }[] = [
  { icon: "start", title: "Đăng nhập lần đầu", text: "Nhận mật khẩu tạm, đổi mật khẩu", target: "bat-dau" },
  { icon: "wallet", title: "Đóng quỹ bằng QR", text: "Quét mã, bấm “Tôi đã đóng”", target: "dong-quy" },
  { icon: "calendar", title: "Điểm danh sự kiện", text: "Chụp ảnh gửi lại là được", target: "lich-su-kien" },
  { icon: "meal", title: "Đăng ký cơm", text: "Trước giờ chốt 09:00 / 15:00", target: "bep-com" },
  { icon: "bell", title: "Cài app & bật thông báo", text: "Đưa ra màn hình chính, nhận thông báo đẩy", target: "cai-ung-dung" },
  { icon: "shield", title: "Bảo mật tài khoản", text: "Xác thực 2 bước, đổi email, mật khẩu, cỡ chữ", target: "bao-mat" },
];

export const GUIDE_SECTIONS: GuideSection[] = [
  // ---------------------------------------------------------------- Bắt đầu
  {
    id: "bat-dau",
    title: "Bắt đầu: đăng nhập & làm quen giao diện",
    summary: "Đăng nhập, đổi mật khẩu, nhận biết các khu vực trên màn hình và khai báo tài khoản nhận tiền.",
    icon: "start",
    audience: ["all"],
    blocks: [
      {
        t: "steps",
        title: "Đăng nhập lần đầu",
        items: [
          { title: "Nhận tài khoản", text: "Admin hoặc Trưởng nhà gửi cho bạn **email** và **mật khẩu tạm** (gửi riêng, không đăng lên nhóm)." },
          { title: "Đăng nhập", text: "Mở ứng dụng, nhập email và mật khẩu tạm.", demo: "login" },
          { title: "Đổi mật khẩu", text: "Lần đầu hệ thống bắt buộc đặt mật khẩu mới (chưa đổi thì chưa dùng được ứng dụng): **ít nhất 8 ký tự, có cả chữ và số**, không trùng email." },
        ],
      },
      { t: "callout", tone: "tip", title: "Quên mật khẩu?", text: "Ở trang đăng nhập bấm **Quên mật khẩu?**, nhập email — ứng dụng gửi đường dẫn đặt lại (có hiệu lực **30 phút**, dùng một lần). Nếu chưa nhận được thư hoặc nhà chưa cấu hình email, nhờ Admin/Trưởng nhà vào **Quản trị → Tài khoản → Đặt lại mật khẩu** để nhận mật khẩu tạm." },
      { t: "heading", text: "Làm quen giao diện" },
      {
        t: "tabs",
        tabs: [
          {
            label: "Máy tính",
            blocks: [
              { t: "demo", name: "layout-desktop", caption: "Giao diện trên máy tính" },
              { t: "md", text: "- **① Thanh bên trái** liệt kê các phân hệ. Vài mục **gộp chung** cho gọn (*Thông báo & Diễn đàn*, *Lịch & Xin phép*, *Thu Chi & Báo cáo*, *Thành Viên & Nhà*, *Cài Đặt & Hướng dẫn*) — trong trang có **thanh tab** để chuyển qua lại giữa các phần.\n- **② Tìm kiếm nhanh** (phím tắt `Ctrl + K`): mở trang, tìm anh em, tạo nhanh việc.\n- **③ Chuông**: thông báo dành cho bạn (ca trực, phiếu chi cần duyệt, phản hồi…).\n- **④ Tài khoản**: hồ sơ, đổi mật khẩu, đăng xuất." },
            ],
          },
          {
            label: "Điện thoại",
            blocks: [
              { t: "demo", name: "layout-mobile", caption: "Giao diện trên điện thoại" },
              { t: "md", text: "- **Thanh điều hướng dưới cùng**: các mục chính. Mục không có ở đó nằm trong nút **Thêm**.\n- Chạm vào một bài viết/thông báo/thành viên sẽ mở trang chi tiết; bấm **Quay lại** (hoặc nút Back của điện thoại) để trở về." },
              { t: "callout", tone: "tip", title: "Dùng như một ứng dụng", text: "Trong trình duyệt điện thoại chọn **Thêm vào màn hình chính** (iPhone: nút Chia sẻ → Thêm vào Màn hình chính) để mở ứng dụng nhanh như app cài sẵn và nhận **thông báo đẩy** — làm theo từng bước ở mục “Cài ứng dụng & bật thông báo” ngay bên dưới." },
            ],
          },
        ],
      },
      { t: "callout", tone: "tip", title: "Giao diện tối", text: "Bấm biểu tượng **mặt trăng/mặt trời** ở thanh trên cùng để đổi giữa giao diện sáng và tối. Muốn tự theo cài đặt của máy: **Cài đặt → Hồ sơ cá nhân → Giao diện → Hệ thống**. Ở đó cũng chọn được **cỡ chữ** (Vừa / Lớn / Rất lớn) cho dễ đọc. Lựa chọn nhớ riêng cho từng thiết bị." },
      { t: "callout", tone: "info", title: "Giao diện theo mùa", text: "Vào Mùa Vọng, Giáng Sinh, Tết, Phục Sinh, ngày Bổn mạng… ứng dụng tự đổi trang trí (vòng nến, dây đèn, hoa mai, tuyết…) và hiện lời chúc ở Tổng quan; ngày của từng mùa tự tính theo lịch phụng vụ và âm lịch. Bấm **chip mùa** (ví dụ “Tuần I Mùa Vọng”) trên thanh trên cùng để chọn **Đầy đủ / Tĩnh / Tắt** cho máy của mình — *Tĩnh* giữ trang trí nhưng tắt mọi chuyển động. Tam Nhật Vượt Qua (Thứ Năm → Thứ Bảy Tuần Thánh) ứng dụng tự tắt hiệu ứng. Giáng Sinh và Tết còn có nút **♪** trên thanh trên cùng để nghe nhạc nền — mặc định tắt, bấm mới phát, bấm lần nữa để tắt. Admin bật/tắt cho cả nhà ở **Quản trị → Giao diện theo mùa**." },
      { t: "callout", tone: "info", text: "Mục bị làm mờ với nhãn **Bảo trì**: Admin đang tạm ẩn phân hệ đó. Dữ liệu vẫn giữ nguyên, bật lại là dùng tiếp." },
      {
        t: "steps",
        title: "Khai báo tài khoản nhận tiền của tôi",
        items: [
          { title: "Mở hồ sơ cá nhân", path: ["Cài Đặt & Hướng dẫn", "Cài đặt", "Hồ sơ cá nhân"], text: "Kéo xuống thẻ **Tài khoản nhận tiền** (cũng có ở hồ sơ của bạn trong **Thành Viên & Nhà → Chính tôi**). Mỗi người **tự khai và tự sửa** tài khoản của mình — không cần nhờ Admin." },
          { title: "Khai báo tài khoản", path: ["Tài khoản nhận tiền", "Khai báo tài khoản"], text: "Chọn ngân hàng, nhập số tài khoản và tên chủ tài khoản (có thể tải ảnh QR của ngân hàng). Muốn đổi hoặc xóa thì bấm biểu tượng bút chì / thùng rác trên thẻ." },
          { title: "Xong", text: "Ứng dụng tự tạo mã **VietQR** để anh em hoặc Thủ quỹ chuyển khoản/hoàn ứng cho bạn nhanh và đúng." },
        ],
      },
      {
        t: "steps",
        title: "Góp ý về ứng dụng",
        items: [
          { title: "Mở trang Góp ý", path: ["Cài Đặt & Hướng dẫn", "Góp ý"], text: "Hoặc bấm **Góp ý** ở chân trang — hệ thống tự ghi nhận màn hình bạn đang xem." },
          { title: "Chọn loại và viết góp ý", text: "Chọn **Lỗi / không hoạt động**, **Đề xuất tính năng**, **Khó dùng / giao diện** hay **Góp ý khác**; mô tả ngắn gọn, có thể đính **ảnh chụp màn hình**. Bật **Ẩn tên khi gửi** nếu không muốn người quản lý thấy tên bạn." },
          { title: "Theo dõi", text: "Vào tab **Góp ý của tôi** xem trạng thái (Mới gửi → Đang xem xét → Đã xử lý / Chưa thực hiện) và câu trả lời của người quản lý (bạn nhận thông báo khi có trả lời). Góp ý còn ở trạng thái **Mới gửi** thì bạn **rút lại** được." },
        ],
      },
    ],
  },

  // ---------------------------------------------------------------- Cài ứng dụng & bật thông báo
  {
    id: "cai-ung-dung",
    title: "Cài ứng dụng & bật thông báo",
    summary: "Đưa ứng dụng ra màn hình chính điện thoại và bật thông báo đẩy — làm một lần cho mỗi thiết bị, có hướng dẫn riêng cho iPhone, Android và máy tính.",
    icon: "bell",
    audience: ["all"],
    blocks: [
      { t: "callout", tone: "info", title: "Để làm gì?", text: "Cài ứng dụng ra **màn hình chính** thì mở nhanh như app thường, toàn màn hình. Bật **thông báo đẩy** thì điện thoại báo ngay khi có thông báo mới (ca trực, sự kiện, kết quả đơn xin phép, phiếu cần duyệt…) **kể cả khi bạn không mở ứng dụng**. Chỉ cần làm **một lần cho mỗi thiết bị**." },
      { t: "callout", tone: "warn", title: "iPhone / iPad: bắt buộc cài ra màn hình chính trước", text: "iPhone chỉ nhận thông báo đẩy khi ứng dụng đã được **Thêm vào Màn hình chính** và bạn mở ứng dụng từ biểu tượng đó. Máy cần **iOS 16.4 trở lên** (xem ở Cài đặt → Cài đặt chung → Giới thiệu → Phiên bản iOS; thấp hơn thì vào Cài đặt chung → Cập nhật phần mềm)." },

      { t: "heading", text: "Bước 1 — Đưa ứng dụng ra màn hình chính" },
      {
        t: "tabs",
        tabs: [
          {
            label: "iPhone / iPad",
            blocks: [
              {
                t: "steps",
                items: [
                  { title: "Mở bằng Safari", text: "Mở ứng dụng **Safari** (biểu tượng la bàn xanh), vào địa chỉ ứng dụng của nhà rồi đăng nhập. Đừng mở từ trong Zalo, Messenger hay Facebook — trình duyệt nhúng trong các ứng dụng đó **không có** nút thêm vào màn hình chính." },
                  { title: "Bấm nút Chia sẻ", text: "Là biểu tượng **ô vuông có mũi tên hướng lên**: ở thanh dưới cùng (iPhone) hoặc góc trên bên phải (iPad)." },
                  { title: "Chọn “Thêm vào Màn hình chính”", text: "Vuốt danh sách hiện ra lên trên, tìm dòng **Thêm vào Màn hình chính** (biểu tượng dấu +) và bấm vào." },
                  { title: "Bấm “Thêm”", text: "Để nguyên tên gợi ý rồi bấm **Thêm** ở góc trên bên phải. Biểu tượng ứng dụng xuất hiện ở màn hình chính." },
                  { title: "Mở ứng dụng từ biểu tượng mới", text: "Từ giờ **luôn mở bằng biểu tượng này**, không mở lại bằng Safari. Làm Bước 2 ngay trong cửa sổ vừa mở." },
                ],
              },
            ],
          },
          {
            label: "Android",
            blocks: [
              {
                t: "steps",
                items: [
                  { title: "Mở bằng Chrome", text: "Vào địa chỉ ứng dụng của nhà bằng **Chrome** và đăng nhập." },
                  { title: "Cài ứng dụng", path: ["Cài Đặt & Hướng dẫn", "Cài đặt", "Thông báo"], text: "Ở thẻ **Cài ứng dụng lên màn hình chính** bấm **Cài ứng dụng**, rồi bấm **Cài đặt** khi Chrome hỏi." },
                  { title: "Hoặc cài bằng menu Chrome", text: "Nếu không thấy nút trên: bấm **dấu ba chấm ⋮** góc trên bên phải của Chrome → **Cài đặt ứng dụng** (hoặc **Thêm vào màn hình chính**) → xác nhận. Tên mục có thể hơi khác tùy máy." },
                  { title: "Mở từ biểu tượng mới", text: "Biểu tượng xuất hiện ở màn hình chính hoặc trong danh sách ứng dụng. Mở ứng dụng bằng biểu tượng đó rồi làm Bước 2." },
                ],
              },
            ],
          },
          {
            label: "Máy tính",
            blocks: [
              {
                t: "steps",
                items: [
                  { title: "Mở bằng Chrome hoặc Edge", text: "Vào địa chỉ ứng dụng và đăng nhập." },
                  { title: "Cài ứng dụng (không bắt buộc)", text: "Bấm biểu tượng **cài đặt** ở bên phải thanh địa chỉ (hình màn hình nhỏ có mũi tên), hoặc menu **⋮** → **Cài đặt ứng dụng**; hoặc bấm nút **Cài ứng dụng** ở Cài đặt → Thông báo. Ứng dụng sẽ mở thành cửa sổ riêng, có biểu tượng trên màn hình nền." },
                ],
              },
              { t: "callout", tone: "tip", text: "Trên máy tính **không cần cài** vẫn bật được thông báo ở Bước 2 — cài chỉ để mở cho tiện." },
            ],
          },
        ],
      },

      { t: "heading", text: "Bước 2 — Bật thông báo đẩy trên thiết bị này" },
      {
        t: "steps",
        items: [
          { title: "Mở ứng dụng và đăng nhập", text: "iPhone: mở bằng **biểu tượng ở màn hình chính** (Bước 1)." },
          { title: "Vào tab Thông báo", path: ["Cài Đặt & Hướng dẫn", "Cài đặt", "Thông báo"] },
          { title: "Bấm “Bật thông báo đẩy”", text: "Nút nằm ở thẻ **Thông báo đẩy trên thiết bị này**." },
          { title: "Bấm “Cho phép”", text: "Điện thoại/trình duyệt hiện hộp thoại hỏi quyền gửi thông báo — chọn **Cho phép** (Allow). Nếu lỡ bấm *Không cho phép*, xem mục “Gặp sự cố?” bên dưới." },
          { title: "Kiểm tra đã bật", text: "Thành công khi ứng dụng báo **Đã bật thông báo đẩy trên thiết bị này**, nút đổi thành **Tắt trên thiết bị này** và dòng “Bạn có N thiết bị đã đăng ký” tăng thêm 1." },
          { title: "Chọn loại muốn nhận (tùy chọn)", text: "Ở thẻ **Nhận thông báo đẩy về…** tắt nhóm không cần (Lịch & sự kiện, Trực nhật, Thu chi…) và đặt **giờ yên tĩnh** — trong giờ đó thông báo được giữ lại, gửi sau khi hết giờ (trừ thông báo khẩn). Thông báo bắt buộc luôn được gửi." },
        ],
      },
      { t: "heading", text: "Cần biết" },
      { t: "md", text: "- Mỗi thiết bị bật **riêng**: dùng cả điện thoại lẫn laptop thì bật trên cả hai.\n- Thông báo do **chính bạn** tạo (đăng thông báo, bình luận…) **không gửi ngược lại cho bạn**. Muốn thử, nhờ một người khác đăng thông báo hoặc gửi cho bạn.\n- Không bật thông báo đẩy thì bạn vẫn thấy mọi thông báo ở **chuông** trong ứng dụng." },

      { t: "heading", text: "Gặp sự cố?" },
      {
        t: "accordion",
        items: [
          {
            title: "Trang báo “Bạn đã chặn thông báo cho trang này”",
            blocks: [{ t: "md", text: "Bạn đã lỡ chọn không cho phép nên phải mở lại quyền:\n- **Chrome/Edge (máy tính, Android trong trình duyệt)**: bấm biểu tượng **ổ khóa** cạnh địa chỉ → **Thông báo** → **Cho phép**, rồi tải lại trang và bấm **Bật thông báo đẩy**.\n- **Android (đã cài ứng dụng)**: nhấn giữ biểu tượng ứng dụng → **Thông tin ứng dụng** → **Thông báo** → bật.\n- **iPhone**: **Cài đặt → Thông báo** → chọn ứng dụng trên màn hình chính → bật **Cho phép thông báo**." }],
          },
          {
            title: "iPhone báo “trình duyệt chưa hỗ trợ” hoặc không thấy nút bật",
            blocks: [{ t: "md", text: "Gần như luôn do **chưa mở từ biểu tượng ở màn hình chính**, hoặc máy dưới iOS 16.4. Làm lại Bước 1 bằng **Safari**, xóa biểu tượng cũ nếu đã thêm sai rồi thêm lại, và mở ứng dụng bằng biểu tượng mới." }],
          },
          {
            title: "Trang báo “Máy chủ chưa bật thông báo đẩy”",
            blocks: [{ t: "md", text: "Đây là cấu hình của hệ thống, bạn không tự sửa được — nhờ **Admin** kiểm tra cấu hình thông báo đẩy của hệ thống. Trong lúc chờ, bạn vẫn nhận thông báo ở chuông trong ứng dụng." }],
          },
          {
            title: "Đã bật nhưng không thấy thông báo hiện lên",
            blocks: [{ t: "md", text: "Kiểm tra lần lượt:\n- Có đang trong **giờ yên tĩnh** không (Cài đặt → Thông báo)? Thông báo được giữ lại tới hết giờ.\n- Nhóm thông báo đó có bị **tắt** ở thẻ **Nhận thông báo đẩy về…** không?\n- Điện thoại có đang bật **Không làm phiền / Tập trung / Tiết kiệm pin** không?\n- Thông báo có phải do **chính bạn** tạo không? (Không gửi ngược lại cho người tạo.)\n- Thông báo được tạo **trước khi** bạn bật thiết bị thì không đẩy lại — nhưng vẫn có trong chuông." }],
          },
          {
            title: "Đổi điện thoại, cài lại máy hoặc xóa ứng dụng",
            blocks: [{ t: "md", text: "Làm lại Bước 1 và Bước 2 trên thiết bị mới. Thiết bị cũ không còn dùng sẽ tự bị hệ thống bỏ khỏi danh sách khi gửi tới không được." }],
          },
        ],
      },
    ],
  },

  // ---------------------------------------------------------------- Thông báo, Lịch & Sự kiện
  {
    id: "lich-su-kien",
    title: "Thông báo, Lịch, Sự kiện & Xin phép",
    summary: "Đọc thông báo, báo tham dự, điểm danh bằng ảnh, biểu quyết và gửi đơn xin phép.",
    icon: "calendar",
    audience: ["member", "all"],
    blocks: [
      { t: "heading", text: "Thông báo & Diễn đàn" },
      { t: "path", label: "Mở ở", items: ["Thông báo & Diễn đàn"] },
      { t: "md", text: "Mục này có hai tab: **Thông báo** (bảng tin chính thức, luật nhà) và **Diễn đàn** (trao đổi, góp ý). Thông báo có nút **Xác nhận đã đọc** thì bấm để người quản lý biết bạn đã nắm. Chuông ở góc trên là **thông báo dành riêng cho bạn** (ca trực, phiếu cần duyệt, kết quả đơn xin phép…)." },
      { t: "heading", text: "Lịch & Sự kiện" },
      { t: "md", text: "Xem lịch tháng, bấm vào ngày để xem sự kiện. Chọn một trong ba trạng thái tham dự:" },
      { t: "demo", name: "rsvp", caption: "Thử bấm — đây chỉ là minh họa" },
      {
        t: "steps",
        title: "Điểm danh sự kiện",
        items: [
          { title: "Mở điểm danh", path: ["Lịch & Sự kiện", "Chụp ảnh điểm danh"], text: "Gần giờ bắt đầu sự kiện, bấm **Chụp ảnh điểm danh** ở thẻ sự kiện." },
          { title: "Chụp ảnh gửi lại", text: "Chụp (hoặc chọn) một tấm ảnh tại sự kiện rồi bấm **Gửi ảnh và điểm danh**. Giờ ghi nhận là giờ bạn gửi; ban tổ chức xem được ảnh để đối chiếu." },
        ],
      },
      { t: "callout", tone: "info", text: "Mỗi người chỉ điểm danh cho **chính mình** bằng ảnh của mình; giờ ghi nhận là giờ máy chủ. Gửi sau ân hạn thì ghi **đi muộn**; ngoài giờ mở điểm danh thì không gửi được." },
      { t: "heading", text: "Biểu quyết" },
      { t: "md", text: "Chọn phương án trong thẻ biểu quyết **trước hạn chót**. Với biểu quyết cho phép, bạn có thể đổi hoặc rút phiếu cho tới khi đóng. Biểu quyết ẩn danh không ai thấy bạn chọn gì." },
      { t: "heading", text: "Xin phép (vắng, về muộn, ngủ ngoài, đi xa)" },
      { t: "path", label: "Mở ở", items: ["Lịch & Xin phép", "Xin phép"] },
      {
        t: "steps",
        title: "Gửi đơn xin phép",
        items: [
          { title: "Bấm “Gửi đơn xin phép”", text: "Chọn **loại đơn**: vắng một sự kiện · về muộn quá giờ giới nghiêm · ngủ ngoài · **về quê** · **nghỉ Tết** · **nghỉ hè** · **nghỉ lễ** · tạm vắng nhiều ngày · lý do khác." },
          { title: "Điền thông tin", text: "Vắng sự kiện: chọn sự kiện (giờ lấy theo sự kiện). Các loại khác: chọn **từ — đến** (ngày + giờ; với đơn nghỉ dài là *ngày đi* và *ngày dự kiến quay lại*), ghi **lý do**; ngủ ngoài / về quê / nghỉ Tết / nghỉ hè / nghỉ lễ / tạm vắng cần cho biết **nơi đến** và nên để số liên lạc." },
          { title: "Nhờ người để cửa (về muộn / ngủ ngoài)", text: "Ở ô **“Nhờ ai để cửa giúp bạn?”** chọn một anh em trong nhà (tùy chọn). Người đó thấy việc của mình ở mục **“Anh em nhờ bạn để cửa”** ngay trên trang Xin phép (chỉ thấy giờ về, không thấy lý do riêng của bạn) và được nêu tên trong tin báo ở nhóm Zalo." },
          { title: "Tích “Gửi thông báo cho cả nhà” (tùy chọn)", text: "Khi tích, đơn được báo ngay vào **nhóm Zalo của nhà** (tên bạn, nơi đến, lý do, thời gian, người để cửa) **và** thông báo trong ứng dụng cho mọi anh em. Công tắc **mặc định bật** với đơn **về muộn / ngủ ngoài** và **tắt** với các loại khác — bạn đổi được trước khi gửi. Người quản lý luôn nhận được đơn dù không tích." },
          { title: "Chờ duyệt", text: "Trưởng nhà/người quản lý nhận thông báo và duyệt hoặc từ chối (kèm lý do). Bạn nhận thông báo kết quả; còn đang chờ thì bạn **sửa** (nút bút chì) hoặc **hủy đơn** được. **Admin** còn có tab **“Tất cả đơn”** xem toàn bộ đơn của cả nhà (lọc theo trạng thái, loại đơn, từ khóa) và sửa được mọi đơn." },
        ],
      },
      {
        t: "steps",
        title: "Đã xin về muộn nhưng có việc phát sinh — “Xin thêm giờ”",
        items: [
          { title: "Bấm “Xin thêm giờ”", path: ["Lịch & Xin phép", "Xin phép", "Đơn của tôi"], text: "Ở đơn về muộn / ngủ ngoài của bạn (chưa bị từ chối hay hủy), bấm **Xin thêm giờ**." },
          { title: "Báo giờ về mới + lý do", text: "Chọn **giờ về mới** (phải muộn hơn giờ đã báo, thêm tối đa 24 giờ mỗi lần) và ghi **lý do** (ví dụ xe hỏng, kẹt xe, việc đột xuất)." },
          { title: "Gửi lại vào nhóm Zalo", text: "Bấm gửi: giờ về mới được **báo lại vào nhóm Zalo** và cho người để cửa. Đơn lưu lịch sử các lần xin thêm; bạn xin thêm được tối đa 5 lần cho mỗi đơn, mỗi lần phải muộn hơn lần trước." },
        ],
      },
      { t: "md", text: "**Tối nay ai vắng / về muộn:** người duyệt đơn và người **được nhờ giữ cửa** thấy ở đầu trang Xin phép danh sách đơn đã duyệt có hiệu lực từ 18:00 tối nay đến 06:00 sáng mai (về muộn, ngủ ngoài, vắng nhiều ngày) — **chỉ tên, loại đơn và giờ**, không có lý do, nơi đến hay số điện thoại." },
      { t: "callout", tone: "tip", text: "Đơn **vắng sự kiện được duyệt** thì điểm danh sự kiện đó ghi **“có phép”** và không bị trừ điểm chuyên cần. Không ai tự duyệt được đơn của chính mình." },
    ],
  },

  // ---------------------------------------------------------------- Bảo mật & thông báo của tôi
  {
    id: "bao-mat",
    title: "Bảo mật & thông báo của tôi",
    summary: "Bật xác thực 2 bước, đổi email đăng nhập và mật khẩu, chỉnh quyền riêng tư và cỡ chữ. (Cài ứng dụng & thông báo đẩy có mục riêng.)",
    icon: "shield",
    audience: ["all"],
    blocks: [
      { t: "path", label: "Mở ở", items: ["Cài Đặt & Hướng dẫn", "Cài đặt", "Bảo mật / Thông báo / Hồ sơ cá nhân"] },
      {
        t: "steps",
        title: "Bật xác thực 2 bước (khuyến nghị — bắt buộc với vai trò quyền cao)",
        items: [
          { title: "Mở tab Bảo mật", text: "Bấm **Bật xác thực 2 bước**." },
          { title: "Quét mã QR", text: "Dùng ứng dụng như Google Authenticator, Microsoft Authenticator, Authy hoặc 1Password quét mã, rồi nhập **mã 6 số** đang hiển thị để xác nhận." },
          { title: "Lưu 8 mã khôi phục", text: "Các mã chỉ hiện **một lần**; mỗi mã dùng được một lần khi mất điện thoại. Hãy chép hoặc tải về cất nơi an toàn." },
        ],
      },
      { t: "callout", tone: "info", text: "Từ đó mỗi lần đăng nhập, sau mật khẩu bạn nhập thêm mã 6 số (hoặc một mã khôi phục). Mất cả điện thoại lẫn mã khôi phục: nhờ Admin **gỡ xác thực 2 bước** cho bạn ở Quản trị → Tài khoản (rồi bật lại)." },
      { t: "heading", text: "Tin cậy thiết bị này trong 30 ngày" },
      { t: "md", text: "Ở bước nhập mã khi đăng nhập có ô **“Tin cậy thiết bị này trong 30 ngày”**. Tick ô này thì **trong 30 ngày**, đăng nhập lại trên đúng thiết bị đó (vẫn nhập mật khẩu) **không bị hỏi mã 2 bước** nữa; hết 30 ngày sẽ hỏi lại.\n- Chỉ tick trên điện thoại / máy tính của **riêng bạn**, đừng tick ở máy dùng chung (quán net, máy trường…).\n- Xem và **thu hồi** từng thiết bị (hoặc tất cả) ở **Cài đặt → Bảo mật → Thiết bị tin cậy**. Bạn cũng được báo trong ứng dụng khi có thiết bị mới được tin cậy.\n- **Đổi hoặc đặt lại mật khẩu**, **tắt / gỡ xác thực 2 bước** sẽ tự thu hồi mọi thiết bị tin cậy.\n- Dùng trình duyệt khác, xóa cookie hoặc đăng nhập ở máy khác thì vẫn được hỏi mã như bình thường." },
      { t: "heading", text: "Email đăng nhập & mật khẩu" },
      {
        t: "steps",
        title: "Đổi email đăng nhập",
        items: [
          { title: "Mở tab Bảo mật", path: ["Cài Đặt & Hướng dẫn", "Cài đặt", "Bảo mật"], text: "Thẻ **Email đăng nhập** cho biết email bạn đang dùng để đăng nhập." },
          { title: "Bấm “Đổi email đăng nhập”", text: "Nhập **email mới** và **mật khẩu hiện tại** để xác nhận, rồi bấm **Đổi email**." },
          { title: "Đăng nhập lại bằng email mới", text: "Hệ thống **không gửi thư xác nhận**, nên hãy gõ cẩn thận. Từ lần sau chỉ đăng nhập được bằng email mới; email cũ không còn dùng được." },
        ],
      },
      { t: "callout", tone: "warn", title: "Email đăng nhập ≠ Email liên hệ", text: "Ô **Email liên hệ** trong Hồ sơ cá nhân chỉ để người quản lý liên lạc với bạn, **không dùng để đăng nhập**. Muốn đổi email đăng nhập phải làm ở tab **Bảo mật** như trên. Email phải chưa có ai dùng; nếu báo trùng, hãy chọn email khác hoặc nhờ Admin/Trưởng nhà kiểm tra." },
      { t: "md", text: "Đổi mật khẩu cũng ở tab **Bảo mật** (thẻ **Mật khẩu**); đổi xong mọi thiết bị khác bị đăng xuất." },
      { t: "heading", text: "Thông báo đẩy & cài ứng dụng" },
      { t: "callout", tone: "tip", title: "Có hướng dẫn riêng, từng bước", text: "Cách đưa ứng dụng ra màn hình chính (iPhone, Android, máy tính) và bật thông báo đẩy được viết chi tiết ở mục **Cài ứng dụng & bật thông báo**. Chọn nhóm thông báo muốn nhận và **giờ yên tĩnh** ở **Cài đặt → Thông báo**." },
      { t: "heading", text: "Quyền riêng tư & đồng ý" },
      { t: "md", text: "Ở tab **Bảo mật** có các công tắc đồng ý do **chính bạn** bật/tắt (mặc định tắt): lưu hồ sơ Công giáo, cho người quản lý xem hồ sơ Công giáo, chia sẻ bảng điểm, nhu cầu học tập, gắn thẻ tên vào ảnh, nhận thông báo qua kênh thứ ba… Rút đồng ý bất cứ lúc nào, hệ thống chặn việc dùng dữ liệu đó ngay. Văn bản đầy đủ — dữ liệu nào được thu thập, ai xem được, lưu bao lâu, các quyền của bạn (xem, sửa, xóa, hạn chế, phản đối) — nằm ở **Chính sách bảo mật** và **Điều khoản sử dụng** (liên kết ở chân trang mỗi màn hình). Muốn xóa dữ liệu hoặc gỡ ảnh của mình, báo người quản lý." },
      { t: "heading", text: "Giao diện & cỡ chữ" },
      { t: "md", text: "**Cài đặt → Hồ sơ cá nhân → Giao diện**: chọn Sáng / Tối / Theo hệ thống và **cỡ chữ** Vừa / Lớn / Rất lớn (phóng cả giao diện). Bàn phím: nhấn `Tab` rồi `Enter` ở liên kết **“Bỏ qua đến nội dung chính”** để nhảy thẳng tới nội dung." },
    ],
  },

  // ---------------------------------------------------------------- Phụng vụ
  {
    id: "phung-vu",
    title: "Phụng vụ & check-in đi lễ",
    summary: "Đọc lịch phụng vụ, Lời Chúa, check-in đi lễ và gửi ý cầu nguyện.",
    icon: "church",
    audience: ["member", "all"],
    blocks: [
      { t: "heading", text: "Đọc lịch phụng vụ ngay trên lịch" },
      { t: "demo", name: "calendar-legend", caption: "Ý nghĩa các ô ngày trên Lịch & Sự kiện" },
      { t: "md", text: "Bấm vào một ngày: khung **Phụng vụ** cho biết tên lễ, bậc lễ, mùa/tuần, năm A/B/C, ngày chay/kiêng thịt, **ý lễ** của nhà và ý cầu nguyện của Giáo hội, cùng **Lời Chúa** (bài đọc, đáp ca, Tin Mừng — bấm để đọc toàn văn; có liên kết bản chính thức của Nhóm Phiên Dịch CGKPV)." },
      { t: "heading", text: "Check-in đi lễ" },
      {
        t: "table",
        head: ["Ngày lễ", "Bạn cần làm", "Minh chứng"],
        rows: [
          ["Chúa Nhật", "Bấm **Tôi đã đi lễ**", "Không cần ảnh"],
          ["Lễ trọng, lễ Bổn mạng, ngày đặc biệt (ngoài Chúa Nhật)", "Bấm check-in", "**Ảnh** nhà thờ / Thánh lễ bạn dự"],
        ],
      },
      {
        t: "steps",
        items: [
          { title: "Tìm ngày có ⛪", text: "Tab **Điểm Danh & Check-in** liệt kê các ngày phải đi lễ trong tháng và trạng thái của bạn." },
          { title: "Check-in đúng hạn", text: "Được check-in từ **chiều hôm trước** (lễ vọng) đến hạn ghi trên thẻ (mặc định 2 ngày sau lễ)." },
          { title: "Chờ Ban Phụng vụ xác nhận", text: "Nếu **chưa hợp lệ** bạn nhận thông báo kèm lý do và gửi lại ảnh khác." },
        ],
      },
      { t: "callout", tone: "tip", text: "Ứng dụng **báo trước** khi sắp đến lễ trọng / Bổn mạng / ngày đặc biệt (mặc định trước 7 ngày và hôm trước) và nhắc buổi tối nếu bạn chưa check-in." },
      { t: "heading", text: "Việc khác ở Phụng Vụ" },
      {
        t: "cards",
        cols: 3,
        items: [
          { icon: "church", title: "Phân công", text: "Lịch phụng vụ tuần, phân công đọc sách/giúp lễ/hát; xác nhận nhiệm vụ của mình." },
          { icon: "shield", title: "Ý cầu nguyện", text: "Gửi công khai hoặc **ẩn danh** (thật sự ẩn danh — không ai xem được tác giả)." },
          { icon: "book", title: "Tài liệu phụng vụ", text: "Tab **Tài liệu phụng vụ** (tab thứ hai ở trang Phụng Vụ): tìm kinh, lời bài hát, PDF, YouTube (gõ không dấu cũng được)." },
        ],
      },
    ],
  },

  // ---------------------------------------------------------------- Đóng quỹ
  {
    id: "dong-quy",
    title: "Thu chi: đóng quỹ & tiền điện nước",
    summary: "Xem khoản phải đóng, nộp qua QR và báo “Tôi đã đóng”.",
    icon: "wallet",
    audience: ["member", "all"],
    blocks: [
      {
        t: "cards",
        cols: 2,
        items: [
          { icon: "wallet", title: "Quỹ sinh hoạt", text: "**600.000 đ/người/năm**, đóng **300.000 đ mỗi kỳ 6 tháng** (mức do người quản lý cấu hình)." },
          { icon: "home", title: "Điện nước", text: "Mỗi tháng **chia đều** cho người đang ở: một mức cố định mỗi người, hoặc tổng hóa đơn cả nhà chia ra." },
        ],
      },
      {
        t: "steps",
        title: "Đóng một khoản",
        items: [
          { title: "Chọn khoản", path: ["Thu Chi & Báo cáo", "Các khoản thu"], text: "Chọn chip khoản cần xem (“Quỹ T7–T12”, “ĐN T9”…) để biết bạn đã đóng hay chưa.", demo: "pay-states" },
          { title: "Nộp qua QR", text: "Khoản chưa đóng có nút **Nộp qua QR**: mã QR tài khoản nhận quỹ đã có sẵn **số tiền và nội dung chuyển khoản** — quét bằng app ngân hàng là xong.", demo: "pay-qr" },
          { title: "Bấm “Tôi đã đóng”", text: "Chuyển khoản hoặc đưa tiền mặt xong, bấm nút này để báo. Thủ quỹ/Trưởng nhà đối chiếu rồi **Xác nhận** (hoặc từ chối kèm lý do) — bạn nhận thông báo kết quả." },
        ],
      },
      { t: "callout", tone: "tip", text: "Có nút sao chép **số tài khoản / số tiền / nội dung** ngay trên cửa sổ QR. Giữ đúng nội dung chuyển khoản để Thủ quỹ đối chiếu nhanh." },
      { t: "md", text: "Tab **Ma trận đóng quỹ** cho thấy lịch sử các khoản của bạn theo từng kỳ/tháng." },
      { t: "heading", text: "Ủng hộ quỹ nhà" },
      {
        t: "steps",
        title: "Báo một khoản ủng hộ tự nguyện",
        items: [
          { title: "Mở tab Ủng hộ", path: ["Thu Chi & Báo cáo", "Thu chi", "Ủng hộ"], text: "Ngoài các khoản phải đóng định kỳ, bạn có thể ủng hộ thêm cho quỹ nhà bằng tiền mặt hoặc chuyển khoản (dùng mã QR ở trang Thu chi)." },
          { title: "Bấm “Tôi đã ủng hộ”", text: "Nhập **số tiền**, **ngày**, **hình thức**, mã giao dịch (nếu chuyển khoản) và lời nhắn. Bạn có thể **rút lại** khi Thủ quỹ chưa xác nhận." },
          { title: "Chờ Thủ quỹ xác nhận", text: "Khi tiền về, Thủ quỹ xác nhận và khoản được **ghi vào sổ quỹ**; bạn nhận thông báo. Nếu chưa thấy tiền, Thủ quỹ sẽ báo lại kèm lý do." },
        ],
      },
      { t: "callout", tone: "info", text: "Bạn chỉ thấy các khoản ủng hộ **của chính mình**." },
      { t: "heading", text: "Quỹ riêng của chuyến đi / sự kiện" },
      { t: "md", text: "Khi nhà đi hành hương hoặc tổ chức sự kiện chung với người ngoài, tiền được thu và chi trong một **quỹ riêng** (tách hẳn quỹ nhà). Nếu bạn có tên trong chuyến đi, vào **Thu Chi & Báo cáo → Thu chi → Quỹ riêng** để xem **phần của bạn**: mức phải đóng, đã đóng bao nhiêu và còn thiếu bao nhiêu. Bạn đưa tiền cho **người phụ trách quỹ** — họ ghi thu và bạn thấy cập nhật ngay. Khi chuyến đi kết thúc và quỹ được quyết toán, phần tiền dư được **hoàn lại theo tỷ lệ** hoặc chuyển về quỹ nhà; bạn nhận thông báo nếu được hoàn." },
      { t: "heading", text: "Tổng kết của riêng tôi" },
      { t: "md", text: "Vào **Thu Chi & Báo cáo → Báo cáo & tổng kết → Tổng kết của tôi**: chọn tháng/quý/năm để xem số buổi có mặt/vắng, xin phép, trực nhật, điểm thi đua, vi phạm, đóng quỹ, ủng hộ và GPA của **riêng bạn**; bấm **Tải PDF/Excel** để lưu lại." },
    ],
  },

  // ---------------------------------------------------------------- Bếp & Cơm
  {
    id: "bep-com",
    title: "Bếp & Cơm",
    summary: "Đăng ký hoặc nghỉ ăn trước giờ chốt và góp ý món ăn.",
    icon: "meal",
    audience: ["member", "all"],
    blocks: [
      { t: "demo", name: "meal", caption: "Bật/tắt từng bữa — minh họa" },
      {
        t: "table",
        head: ["Bữa", "Giờ chốt mặc định", "Sau giờ chốt"],
        rows: [
          ["Trưa", "**09:00**", "Chỉ Ban Ẩm thực sửa được"],
          ["Tối", "**15:00**", "Chỉ Ban Ẩm thực sửa được"],
        ],
      },
      { t: "md", text: "Bạn cũng có thể **chấm điểm, góp ý món ăn** và tham gia các khảo sát món do Ban Ẩm thực tạo." },
      { t: "md", text: "**Luôn ăn, trừ khi tôi báo vắng:** bật công tắc này ở đầu trang Bếp & Cơm thì bữa nào mở đăng ký cũng **tự ghi “ăn”** cho bạn — trừ khi bạn có **đơn xin phép vắng đã duyệt** (ngủ ngoài, về quê, nghỉ Tết/hè…) bao trùm bữa đó. Bạn vẫn bỏ được từng bữa. Hằng sáng hệ thống **nhắc** những ai chưa đăng ký bữa còn mở hôm nay (mỗi người một lần mỗi ngày). Ban Ẩm thực bấm “đăng ký cả nhà” cũng **bỏ qua người đang vắng**." },
    ],
  },

  // ---------------------------------------------------------------- Hậu cần & luật nhà
  {
    id: "hau-can",
    title: "Hậu cần, trực vệ sinh & luật nhà",
    summary: "Xem lịch trực dọn sân, báo hỏng và đọc nội quy.",
    icon: "wrench",
    audience: ["member", "all"],
    blocks: [
      { t: "heading", text: "Trực vệ sinh sân nhà" },
      { t: "md", text: "Mỗi tuần có **2 bạn** trực dọn dẹp sân nhà. Trưởng nhà xếp lịch và bạn nhận **thông báo** khi được xếp. Hết tuần Trưởng nhà chấm điểm (0–10), nhận xét và có thể yêu cầu trực lại." },
      { t: "demo", name: "duty-week", caption: "Thẻ lịch trực tuần" },
      {
        t: "steps",
        title: "Báo hỏng",
        items: [
          { title: "Mở Hậu Cần & Trực", path: ["Hậu Cần & Trực", "Báo hỏng"] },
          { title: "Mô tả sự cố", text: "Viết ngắn gọn, chọn **vị trí/phòng** và mức độ gấp." },
          { title: "Chụp ảnh và gửi", text: "Ảnh giúp Ban Hậu cần xử lý nhanh. Theo dõi trạng thái sửa chữa ngay trong thẻ sự cố." },
        ],
      },
      { t: "heading", text: "Luật nhà" },
      { t: "path", label: "Mở ở", items: ["Thông báo", "Luật nhà"] },
      { t: "md", text: "Nội quy chia theo mục (giờ giấc, vệ sinh, khách…), có bảng **giờ giấc chung**. Bấm **Tải PDF** để lưu hoặc in. Trưởng nhà/Admin soạn, sửa, sắp xếp từng mục. Điều có nhãn đỏ **LỖI ĐỎ** là vi phạm nghiêm trọng (bị mời ra khỏi Nhà Chung); mục **Xử lý vi phạm** ghi rõ cách xử lý lỗi đỏ và lỗi thường." },
    ],
  },

  // ---------------------------------------------------------------- Thành viên & nhà
  {
    id: "thanh-vien",
    title: "Thành viên, hồ sơ, sơ đồ nhà & cựu thành viên",
    summary: "Danh bạ, cập nhật hồ sơ của mình (ngành, niên khóa, ngày vào nhà), xem sơ đồ nhà và mạng lưới cựu.",
    icon: "users",
    audience: ["member", "all"],
    blocks: [
      { t: "path", label: "Mở ở", items: ["Thành Viên & Nhà"] },
      { t: "md", text: "Mục này có ba tab: **Thành viên** (danh bạ, đơn xin vào nhà, cựu thành viên), **Sơ đồ nhà** (phòng ở, ai ở phòng nào) và **Vi phạm & kỷ luật** (xem bên dưới)." },
      {
        t: "steps",
        title: "Cập nhật hồ sơ của tôi",
        items: [
          { title: "Mở hồ sơ", path: ["Cài Đặt & Hướng dẫn", "Cài đặt", "Hồ sơ cá nhân"], text: "Hoặc ở danh bạ chọn chính mình rồi bấm **Sửa hồ sơ**." },
          { title: "Học vụ & Tình trạng", text: "Chọn **trường**, **ngành học** (chọn trong danh sách ngành phổ biến — ngành khác thì chọn **Khác** rồi tự nhập), **khóa** (ví dụ K66), **niên khóa** (năm nhập học → năm dự kiến ra trường), mã sinh viên và tình trạng (đang học, đã tốt nghiệp, bảo lưu, thôi học)." },
          { title: "Thông tin riêng tư & Công giáo", text: "Ngày sinh, quê quán, phụ huynh… chỉ bạn và người quản lý xem được. **Hồ sơ Công giáo** (tên thánh, giáo xứ…) chỉ lưu khi bạn đã **đồng ý** ở tab Bảo mật. Ô **Tên Thánh** có sẵn danh sách tên thánh phổ biến: bấm vào ô rồi chọn, hoặc gõ để tìm (không cần dấu, ví dụ “phero” ra Phêrô); tên không có trong danh sách thì cứ **tự nhập**." },
        ],
      },
      { t: "callout", tone: "info", text: "**Tháng/năm vào nhà lưu xá** do người quản lý cập nhật (ảnh hưởng việc tính quỹ theo kỳ); bạn xem được ngay trong hồ sơ." },
      { t: "heading", text: "Cựu thành viên" },
      { t: "md", text: "Tab **Cựu thành viên** liệt kê anh em đã ra trường hoặc đã rời nhà: nghề nghiệp, nơi làm việc, thành phố. Bạn chỉ thấy thông tin của cựu **đã đồng ý chia sẻ** (có nhãn “Còn giữ liên lạc”). Cựu thành viên hoặc người quản lý sửa hồ sơ cựu bằng nút bút chì trên thẻ." },
      { t: "heading", text: "Vi phạm & kỷ luật" },
      { t: "path", label: "Mở ở", items: ["Thành Viên & Nhà", "Vi phạm & kỷ luật"] },
      { t: "md", text: "- Tab **Của tôi**: các lần bạn được người quản lý ghi nhận vi phạm theo luật nhà, kèm **hình phạt** (lần chuỗi, đi lễ, trực nhật…), **ngày bắt đầu – kết thúc** chấp hành và tình trạng (sắp tới, đang chấp hành, đã hoàn thành, được miễn). Có ghi nhận mới bạn sẽ nhận thông báo.\n- Tab **Luật & mức phạt**: danh mục các điều luật của nhà và mức phạt tương ứng — để anh em biết trước.\n- Chỉ **bạn và người quản lý** xem được mục của bạn; anh em khác không thấy." },
      { t: "callout", tone: "info", text: "Thắc mắc về một ghi nhận? Hãy trao đổi trực tiếp với Trưởng nhà — chỉ người quản lý mới sửa, miễn hoặc xóa được." },
    ],
  },

  // ---------------------------------------------------------------- Cộng đồng
  {
    id: "cong-dong",
    title: "Diễn đàn, Học tập, Khoảnh khắc & Trợ lý AI",
    summary: "Trao đổi (tab Diễn đàn), nhập bảng điểm, xem album ảnh và hỏi trợ lý AI.",
    icon: "users",
    audience: ["member", "all"],
    blocks: [
      {
        t: "cards",
        cols: 3,
        items: [
          { icon: "users", title: "Diễn đàn", text: "Tạo chủ đề, bình luận, thích; nội dung vi phạm có thể **báo cáo**." },
          { icon: "school", title: "Học tập", text: "Nhập bảng điểm từng học kỳ kèm ảnh minh chứng; người quản lý xác minh." },
          { icon: "home", title: "Khoảnh khắc", text: "Xem/tải album ảnh và **video** sinh hoạt của nhà; album chung **“Khoảnh khắc thường ngày”** ai cũng đăng ảnh / video được (thêm video: nút **“+ Thêm video”** trong album, MP4/MOV/WebM, tối đa 100 MB khi dùng Cloudinary, 50 MB khi dùng kho Supabase miễn phí)." },
        ],
      },
      { t: "heading", text: "AI nhận xét học tập" },
      { t: "demo", name: "ai-card", caption: "Thẻ AI nhận xét kết quả học tập" },
      { t: "callout", tone: "info", title: "Riêng tư", text: "AI so sánh năm học này với năm trước, cần bạn **đồng ý một lần**, và chỉ gửi số liệu đã ẩn danh — không tên, trường, mã sinh viên. Bạn có thể rút lại đồng ý bất cứ lúc nào." },
      { t: "heading", text: "Trợ lý AI" },
      { t: "md", text: "Nút **Trợ lý AI** (góc dưới bên phải) mở khung chat **Trợ lý Lưu Xá**. Bạn hỏi bằng tiếng Việt, ví dụ “làm sao bật thông báo đẩy trên iPhone?”, “đăng ký cơm chốt mấy giờ?”, “giờ giới nghiêm là mấy giờ?”.\n- Trợ lý **hướng dẫn thao tác từng bước** (dựa trên sách hướng dẫn này), tra **nội quy**, **thông báo** và **lịch** mà bạn được xem — luôn ghi **nguồn**.\n- Có **nút mở thẳng trang** liên quan (vd. “Cài đặt → Thông báo”) để bạn bấm sang làm ngay.\n- Nhớ vài câu trước đó nên bạn hỏi tiếp ngắn gọn được (“còn trên Android thì sao?”). Bấm biểu tượng ↻ để bắt đầu cuộc trò chuyện mới.\n- Trợ lý biết **vai trò** của bạn: việc cần quyền bạn chưa có thì nó nói rõ cần nhờ ai. Nó **không** tự thao tác thay bạn và không cho xem dữ liệu của người khác.\n- Máy tính: khung nổi ở góc, vẫn dùng được trang phía sau; bấm biểu tượng phóng to để mở rộng. Điện thoại: phủ kín màn hình. Enter để gửi, Shift+Enter để xuống dòng." },
      { t: "callout", tone: "warn", text: "AI chỉ **gợi ý**. Thông tin quan trọng hãy hỏi lại người quản lý." },
    ],
  },

  // ---------------------------------------------------------------- Thủ quỹ
  {
    id: "thu-quy",
    title: "Thủ quỹ: quỹ, điện nước, phiếu chi",
    summary: "Lập kỳ quỹ, nhập điện nước, ghi thu, duyệt phiếu chi và xem báo cáo.",
    icon: "receipt",
    audience: ["treasurer"],
    blocks: [
      {
        t: "accordion",
        items: [
          {
            title: "Tài khoản nhận quỹ (mã QR)",
            blocks: [
              { t: "path", items: ["Thu Chi", "Tài khoản nhận quỹ", "Khai báo tài khoản + mã QR"] },
              { t: "md", text: "Chọn ngân hàng, nhập số tài khoản, tên chủ tài khoản (có thể tải ảnh QR của ngân hàng). Thành viên sẽ thấy QR có sẵn số tiền + nội dung khi nộp." },
              { t: "callout", tone: "info", text: "Thủ quỹ, Trưởng nhà và Admin sửa được. Hãy đảm bảo tài khoản đứng tên pháp nhân/người quản lý (tránh tài khoản cá nhân) để minh bạch." },
            ],
          },
          {
            title: "Lập kỳ quỹ (6 tháng/lần)",
            blocks: [
              {
                t: "steps",
                items: [
                  { title: "Mở form lập kỳ", path: ["Thu Chi", "Các khoản thu", "Lập kỳ quỹ"], text: "Chọn kỳ (ví dụ T7–T12/2026). Mức mặc định 300.000 đ/người, hạn nộp mặc định ngày 15 tháng đầu kỳ. Tiền thu vào **quỹ chung** của nhà." },
                  { title: "Xem trước", text: "Hệ thống hiện “12 người × 300.000 đ = 3.600.000 đ”.", demo: "fund-preview" },
                  { title: "Lập kỳ quỹ", text: "Tạo khoản phải thu cho mọi thành viên đang ở. Mỗi kỳ chỉ lập **một lần**; kỳ chưa ai nộp thì **Hủy** được." },
                ],
              },
              { t: "callout", tone: "tip", text: "Mức quỹ, số tháng mỗi kỳ, tháng bắt đầu, hạn nộp do Trưởng nhà chỉnh ở **Cài Đặt → Cấu hình chung**." },
            ],
          },
          {
            title: "Tiền điện nước hằng tháng",
            blocks: [
              {
                t: "steps",
                items: [
                  { title: "Chọn cách nhập", text: "Bấm **Nhập tiền điện nước**, chọn tháng rồi chọn một trong hai: **Mỗi người đóng cố định** (ví dụ 120.000 đ — hệ thống tự tính tổng = mỗi người × số người đang ở, hợp khi tiền điện nước mỗi tháng gần như cố định) hoặc **Nhập tổng hóa đơn** (hệ thống chia đều cho số người đang ở, **làm tròn lên tới 1.000 đ**, ví dụ 12 người × 155.000 đ, dư 10.000 đ)." },
                  { title: "Chọn tài khoản nhận tiền (STK)", text: "Mặc định là **tài khoản quỹ Lưu Xá** (tài khoản nhận quỹ của nhà). Nếu một thành viên ứng tiền trả hóa đơn, chọn **tài khoản của người đó** (người ấy cần khai báo tài khoản nhận tiền ở Cài đặt → Hồ sơ cá nhân). Anh em bấm **Nộp quỹ / QR** sẽ thấy đúng tài khoản đã chọn." },
                  { title: "Tiền điện nước không đụng tới quỹ nhà", text: "Hệ thống **không tự trừ hóa đơn** vào quỹ nhà và tiền anh em đóng **không được cộng vào quỹ nhà** — chỉ ghi nhận **ai đã đóng**. Nếu quỹ nhà trả hóa đơn thì tự lập phiếu chi ở mục Chi." },
                  { title: "Xác nhận khi nhận được tiền", text: "Thủ quỹ, Trưởng nhà hoặc Admin bấm **Đã đóng** (ghi thay) hoặc **Xác nhận** khi thành viên báo “Tôi đã đóng”. Chuyển khoản không có mã giao dịch thì hệ thống ghi “xác nhận thủ công”." },
                ],
              },
              { t: "callout", tone: "tip", text: "Nhập nhầm? **Hủy** kế hoạch (khi chưa ai nộp) rồi nhập lại. Nếu đã có người nộp, **Hoàn tác** các phiếu thu trước." },
            ],
          },
          {
            title: "Ghi thu, hoàn tác & nhắc nợ",
            blocks: [
              { t: "demo", name: "pay-states", caption: "Các trạng thái của một khoản" },
              { t: "md", text: "- **Tôi đã đóng**: thành viên báo → bạn đối chiếu rồi **Xác nhận** hoặc từ chối kèm lý do.\n- Thủ quỹ, Trưởng nhà, Admin bấm **Đã đóng** ở dòng thành viên (tiền mặt/chuyển khoản) để ghi thay.\n- Nhầm hoặc chưa thu thật: **Hoàn tác** (có lý do — hệ thống ghi bút toán đảo, không xóa dữ liệu).\n- Đóng một phần/gộp nhiều khoản: **Chi tiết → Ghi thu**.\n- Nhiều người đã đóng từ trước (vd. trước khi dùng hệ thống): **Ghi thu hàng loạt** (xem mục riêng bên dưới).\n- **Nhắc nợ**: nút **Nhắc** ở từng người hoặc **Nhắc người chưa đóng** cho cả khoản — gửi thông báo trong ứng dụng và (tùy chọn) vào **nhóm Zalo**.\n- **Miễn/giảm** cần lý do và quyền của Trưởng nhà." },
            ],
          },
          {
            title: "Phiếu chi & duyệt",
            blocks: [
              { t: "md", text: "**Lập phiếu chi**: số tiền, hạng mục, người ứng/chi (mặc định **“Quỹ chi trực tiếp”**; chỉ chọn một anh em khi người đó ứng tiền túi để được hoàn ứng), ảnh hóa đơn (bắt buộc từ ngưỡng cấu hình)." },
              { t: "callout", tone: "tip", title: "Đi chợ nhiều món? Nhập từng món", text: "Ở form lập phiếu chi bấm **“Chi nhiều món? Nhập chi tiết từng món”**: mỗi món một thẻ gồm **tên · số lượng · đơn vị · đơn giá** → thành tiền tự tính, **tổng tự cộng** thành số tiền của phiếu (số lượng lẻ gõ dấu phẩy, vd. 1,5 kg). Gõ xong ô đơn giá bấm **Enter** để thêm món tiếp theo. Chi một khoản thì cứ nhập số tiền như cũ; muốn quay lại chi một khoản bấm **Bỏ chi tiết** (tổng được giữ lại). Phiếu có món hiện bảng **Chi tiết các món** khi duyệt/xem, nhãn **“N món”** ở danh sách, và báo cáo thu chi liệt kê từng món; nút **Excel chi tiết** ở báo cáo xuất bảng kê từng món, theo phiếu và tổng hợp theo món. Món chỉ sửa được khi phiếu còn **nháp** (sửa phiếu đã gửi duyệt thì phiếu tự rút về nháp như thường lệ)." },
              { t: "callout", tone: "tip", title: "Phiếu bị nhập sai? (Admin)", text: "Admin mở phiếu → **“Sửa người ứng / hình thức chi”** để đổi người ứng tiền và hình thức chi (tiền mặt / chuyển khoản / ví) kể cả khi phiếu **đã chi**, kèm lý do; mọi lần sửa được ghi nhật ký kiểm toán, sổ quỹ giữ nguyên. Phiếu **đã hủy** thì Admin có nút **Xóa** (thùng rác) để dọn; phiếu đã chi chỉ đảo bút toán, không xóa." },
              { t: "demo", name: "approval-flow", caption: "Luồng duyệt phiếu chi" },
              { t: "callout", tone: "warn", title: "Người lập không tự duyệt", text: "Người lập/người ứng tiền không bao giờ tự duyệt phiếu của mình. Nếu một trong hai người duyệt là người lập hoặc người ứng tiền thì **người còn lại ký một mình** (cấu hình “Nhà chỉ có Trưởng nhà + Thủ quỹ duyệt chi”)." },
              { t: "demo", name: "expense-states", caption: "Trạng thái phiếu chi" },
              { t: "md", text: "Phiếu đã duyệt có người ứng tiền: chi tiết phiếu hiện **mã QR hoàn ứng** của người đó (có sẵn số tiền + nội dung). Chi xong bấm **Đã chi**; sổ quỹ tự ghi." },
            ],
          },
          {
            title: "Giao dịch ngân hàng tự động (ghi thu nhanh)",
            blocks: [
              { t: "path", items: ["Thu Chi & Báo cáo", "Tổng quan", "Giao dịch ngân hàng"] },
              { t: "md", text: "Khi nhà đã kết nối SePay/Casso (Admin cấu hình — xem mục Admin), mỗi khoản **tiền vào** tài khoản hiện ở thẻ này kèm **gợi ý** khoản phải thu khớp (theo tên người nộp trong nội dung chuyển khoản, mã kỳ quỹ và đúng số tiền)." },
              {
                t: "steps",
                items: [
                  { title: "Xem gợi ý", text: "Nhãn **Khớp cao** = đúng tên + đúng số tiền; **Có thể** = khớp tên nhưng lệch số tiền; **Tham khảo** = chỉ đúng tiền + mã kỳ." },
                  { title: "Bấm Ghi thu", text: "Tạo phiếu thu thật cho khoản đó (đúng số tiền giao dịch). Giao dịch nhỏ hơn số còn nợ thì ghi thu **một phần**; lớn hơn thì ghi thủ công ở bảng quỹ." },
                  { title: "Hoặc Bỏ qua", text: "Tiền không phải quỹ (ủng hộ, hoàn tiền…): bỏ qua kèm lý do; khôi phục lại được." },
                ],
              },
              { t: "callout", tone: "info", text: "Hệ thống **không bao giờ tự ghi sổ** từ ngân hàng — luôn do Thủ quỹ bấm xác nhận. Bấm hai lần không ghi thu hai lần." },
            ],
          },
          {
            title: "Số dư quỹ khởi đầu (khi mới triển khai)",
            blocks: [
              { t: "path", items: ["Thu Chi & Báo cáo", "Tổng quan", "Nhập số dư đầu kỳ"] },
              { t: "md", text: "Nhà dùng **một quỹ chung** (tiền mặt Thủ quỹ giữ + tiền trong tài khoản ngân hàng gộp làm một). Khi mới bắt đầu dùng hệ thống, quỹ đã có sẵn tiền: **Trưởng nhà hoặc Admin** nhập số tiền đó **một lần** để tồn quỹ, biểu đồ và báo cáo tính đúng ngay từ đầu. Khi sổ quỹ còn trống, đầu trang **Tổng quan** có thẻ vàng **“Nhập số dư khởi đầu”**; sau này vẫn mở được bằng nút **Nhập số dư đầu kỳ** cạnh phần tồn quỹ." },
              {
                t: "steps",
                items: [
                  { title: "Tính số cần nhập", text: "**Số dư đầu kỳ = tiền quỹ thực tế hiện có − tổng tiền anh em đã đóng mà bạn sẽ ghi thu lại trong hệ thống.** Ví dụ quỹ đang có 10.000.000đ, trong đó 5 người đã đóng 500.000đ (2.500.000đ) và bạn sẽ ghi thu lại 5 người đó ⇒ nhập **7.500.000đ**. Nếu không ghi thu lại ai thì nhập đúng số tiền quỹ thực tế." },
                  { title: "Mở hộp thoại", text: "Bấm **Nhập số dư khởi đầu** (hoặc nút cạnh tồn quỹ)." },
                  { title: "Chọn ngày chốt số dư", text: "Đặt **trước ngày đóng sớm nhất** bạn sẽ ghi thu lại (mặc định hôm nay, **không chọn ngày tương lai**). Tháng đó phải còn mở sổ." },
                  { title: "Nhập số tiền, xem lại, xác nhận", text: "Có thể ghi chú nguồn số liệu (ví dụ “theo sổ tay Thủ quỹ cũ”). Kiểm tra số tiền rồi bấm **Xác nhận ghi sổ**." },
                  { title: "Ghi thu lại những người đã đóng", text: "Dùng **Ghi thu hàng loạt** (mục dưới) với ngày đóng thực tế. Các khoản chi đã xảy ra trước đó **không cần nhập lại** — số dư thực tế đã trừ rồi." },
                ],
              },
              { t: "callout", tone: "warn", text: "Chỉ nhập số dư đầu kỳ được **một lần** và phải là bút toán **đầu tiên** của sổ quỹ — hãy nhập **trước khi ghi thu hay chi bất cứ khoản nào** (cả ghi thử). Bút toán **không sửa, không xóa** (sổ quỹ bất biến); nhập sai thì dùng **Điều chỉnh sổ quỹ**. Số dư đầu kỳ **không tính vào tổng thu** trong kỳ. Đừng để anh em tự bấm “Tôi đã đóng” cho khoản đóng cũ — bạn xác nhận sẽ cộng thêm một lần nữa." },
            ],
          },
          {
            title: "Ghi thu hàng loạt (anh em đã đóng từ trước)",
            blocks: [
              { t: "path", items: ["Thu Chi & Báo cáo", "Tổng quan", "Các khoản thu", "Ghi thu hàng loạt"] },
              { t: "md", text: "Dùng khi nhiều người **đã đóng quỹ trước khi dùng hệ thống** (hoặc đóng cùng một ngày) và bạn muốn ghi một lượt thay vì từng người. Mỗi người được một **phiếu thu** và **cộng vào sổ quỹ** theo ngày đóng thực tế." },
              {
                t: "steps",
                items: [
                  { title: "Chọn khoản thu", text: "Bấm chip kỳ quỹ / điện nước cần ghi (ví dụ “Quỹ T7–T12”), rồi bấm **Ghi thu hàng loạt**." },
                  { title: "Đặt ngày và hình thức", text: "**Ngày đóng thực tế**, hình thức (tiền mặt / chuyển khoản…), ghi chú (mặc định “Đóng trước khi dùng hệ thống”). Chuyển khoản không có mã giao dịch thì để trống." },
                  { title: "Tick những người đã đóng", text: "Danh sách chỉ gồm người **chưa đóng đủ**. **Chọn tất cả** hoặc tick từng người; sửa số tiền nếu ai đóng một phần. Nếu mỗi người đóng một ngày khác nhau, ghi theo từng nhóm cùng ngày." },
                  { title: "Bấm Ghi thu", text: "Nút hiện sẵn số người và tổng tiền. **Tất cả hoặc không gì cả**: có một người sai thì không ai được ghi. Bấm lại do mất mạng **không ghi trùng**." },
                ],
              },
              { t: "callout", tone: "warn", text: "Nếu số dư đầu kỳ bạn đã nhập **gồm sẵn** các khoản này thì **đừng ghi lại** (quỹ bị cộng hai lần). Ghi nhầm: vào chi tiết khoản → **Hoàn tác** phiếu thu (có lý do, hệ thống ghi bút toán đảo). Người chưa đóng cứ để nguyên là còn nợ." },
            ],
          },
          {
            title: "Điều chỉnh sổ quỹ (sửa sai, lệch tiền)",
            blocks: [
              { t: "path", items: ["Thu Chi & Báo cáo", "Tổng quan", "Điều chỉnh sổ quỹ"] },
              { t: "md", text: "Sổ quỹ **bất biến** — không sửa hay xóa bút toán cũ. Khi nhập sai số dư đầu kỳ, hoặc tiền thực tế lệch sổ (thừa/thiếu, có khoản thu/chi ngoài hệ thống), **Trưởng nhà hoặc Admin** ghi thêm một **bút toán điều chỉnh**." },
              {
                t: "steps",
                items: [
                  { title: "Chọn chiều", text: "**Cộng vào quỹ** (tiền thực tế nhiều hơn sổ) hoặc **Trừ khỏi quỹ** (ít hơn sổ). Trừ không được vượt số dư hiện có." },
                  { title: "Nhập số tiền, ngày, lý do", text: "Ngày hạch toán (không ở tương lai, tháng phải còn mở). **Lý do bắt buộc, tối thiểu 10 ký tự** — ghi rõ vì sao để sau này đối chiếu." },
                  { title: "Xem lại và xác nhận", text: "Màn hình xác nhận hiện số dư **trước → sau**. Bút toán được lưu kèm người ghi và hiện ở **Bút toán ghi tay gần đây** ngay trong hộp thoại." },
                ],
              },
              { t: "callout", tone: "info", text: "Chưa nhập **số dư đầu kỳ** thì chưa điều chỉnh được (phải nhập số dư đầu kỳ trước). Điều chỉnh nhầm thì ghi thêm bút toán ngược lại — mọi bút toán đều có dấu vết kiểm toán." },
            ],
          },
          {
            title: "Ủng hộ / quyên góp vào quỹ",
            blocks: [
              { t: "path", items: ["Thu Chi & Báo cáo", "Thu chi", "Ủng hộ"] },
              { t: "md", text: "Dùng cho khoản ủng hộ **tự nguyện** (khác khoản phải đóng định kỳ), của thành viên trong nhà **hoặc người ngoài** (ân nhân, khách).\n- **Ghi nhận ủng hộ**: chọn thành viên hoặc nhập tên người ngoài (có thể ghi “Ẩn danh”), số tiền, ngày, hình thức. Chọn **Đã nhận tiền** ⇒ khoản được **ghi vào sổ quỹ ngay** (nguồn “quyên góp”, không sửa/xóa được — sai thì dùng bút toán đảo). Chọn **Ghi nhận trước, chưa nhận tiền** ⇒ chỉ ghi lại (trạng thái “Đã ghi nhận — chờ nhận tiền”), chưa vào quỹ.\n- Thành viên tự báo **“Tôi đã ủng hộ”** ⇒ bạn nhận thông báo, đối chiếu sao kê rồi **Đã nhận tiền** (ghi sổ) hoặc **Chưa nhận được** (kèm lý do, thành viên sẽ thấy). Khoản đã ghi nhận trước, khi nhận được tiền thì bấm **Đã nhận tiền** để ghi sổ.\n- Đầu tab có số liệu: tổng đã nhận, số người ủng hộ (trong nhà / ngoài), số khoản chờ xác nhận, số khoản chờ nhận tiền. Lọc theo thời gian, trạng thái, tìm theo tên hoặc mã giao dịch.\n- Tổng ủng hộ và số người ủng hộ cũng nằm trong **Tổng kết thành viên** theo tháng/quý/năm." },
              { t: "callout", tone: "info", text: "Thủ quỹ, Trưởng nhà và Admin thấy mọi khoản ủng hộ; thành viên thường chỉ thấy khoản của mình." },
            ],
          },
          {
            title: "Quỹ riêng cho chuyến đi / sự kiện (người ngoài lưu xá)",
            blocks: [
              { t: "path", items: ["Thu Chi & Báo cáo", "Thu chi", "Quỹ riêng"] },
              { t: "md", text: "Dùng cho hành hương, liên hoan chung với giáo xứ… khi cần **gom tiền riêng, chi riêng và quyết toán riêng** mà **không động tới quỹ nhà**. Mọi con số tổng của quỹ nhà (số dư, thu chi tháng, biểu đồ, báo cáo, trang minh bạch công khai) **không tính** quỹ riêng.\n- **Lập quỹ** (Trưởng nhà / Thủ quỹ): chọn sự kiện trong Lịch (hoặc tạo sự kiện mới), đặt 1–5 **người phụ trách** (vd. trưởng đoàn), mức đóng chung, thêm **thành viên** và **người ngoài** (họ tên, số điện thoại không bắt buộc — chỉ người phụ trách và người quản lý thấy số điện thoại).\n- **Người phụ trách** ghi thu, sửa danh sách tham gia, lập phiếu chi (kèm hóa đơn như quỹ nhà) và **ghi chi** khi giao tiền. Phiếu chi quỹ riêng chỉ cần **1 chữ ký** (Thủ quỹ ký khoản nhỏ, khoản lớn do Trưởng nhà ký; người lập không tự duyệt) — duyệt ở “Việc cần xử lý”.\n- **Thu nhầm**: hủy phiếu thu (bút toán đảo) rồi ghi lại. Quỹ không bao giờ âm: chi vượt thì thu thêm hoặc **Trưởng nhà bù từ quỹ nhà** (có lý do, ghi sổ cả hai quỹ).\n- **Đóng quỹ (quyết toán)**: xử lý hết phiếu chi chờ duyệt, rồi chọn **hoàn lại người đã đóng theo tỷ lệ** hoặc **chuyển phần dư về quỹ nhà** (ghi rõ nguồn). Quỹ đóng rồi không ghi thêm; **Xuất Excel** cho biên bản quyết toán (tổng kết, người đóng, phiếu thu, phiếu chi)." },
              { t: "callout", tone: "info", text: "Phiếu chi của quỹ riêng không hiện trong danh sách chi của quỹ nhà; xem và xử lý ở màn hình của quỹ đó (người duyệt vẫn nhận thông báo / việc cần xử lý như thường)." },
            ],
          },
          {
            title: "Báo cáo, thống kê & nhắc quỹ",
            blocks: [
              { t: "md", text: "- Mục **Báo cáo & tổng kết** (cạnh tab Thu chi): tab **Tổng kết thành viên** (từng người theo **tháng / quý / năm**, có cột đóng quỹ và ủng hộ; Thủ quỹ chỉ thấy các cột liên quan đến quỹ) và tab **Báo cáo hoạt động** (số liệu tổng hợp quý/năm, **Tải báo cáo PDF** để gửi Tỉnh Dòng, người quản lý hay phụ huynh). Xuất được **Excel/PDF**.\n- Tab **Thống kê & Xuất file**: thu – chi theo **tháng / quý / năm**, biểu đồ, cơ cấu chi; nút **Xuất Excel** và **Xuất PDF**.\n- **Gửi Zalo** để gửi nhóm; nút **Soạn tin nhắc quỹ** (AI) soạn lời nhắc không nêu tên ai.\n- Thẻ **AI nhận xét thu chi tháng** so sánh tháng này với tháng trước (khi Admin đã bật AI). Nhận xét lưu 1 giờ để khỏi tốn lượt AI; bấm **Tạo lại** khi muốn bản mới." },
            ],
          },
        ],
      },
    ],
  },

  // ---------------------------------------------------------------- Trưởng nhà
  {
    id: "truong-nha",
    title: "Trưởng nhà: điều hành nhà",
    summary: "Duyệt đơn, xếp phòng, xếp người trực, đăng thông báo và cấu hình chung.",
    icon: "home",
    audience: ["house_head"],
    blocks: [
      {
        t: "cards",
        cols: 3,
        items: [
          { icon: "users", title: "Thành viên & phòng", text: "Duyệt đơn xin vào nhà, thêm thành viên (cấp tài khoản ngay), xếp/chuyển phòng ở **Sơ đồ nhà**." },
          { icon: "wrench", title: "Trực & hậu cần", text: "Xếp 2 bạn trực mỗi tuần, nhắc, chấm điểm; tiếp nhận báo hỏng." },
          { icon: "receipt", title: "Tài chính", text: "Đồng ký phiếu chi lớn, xác nhận chốt sổ tháng, duyệt miễn/giảm quỹ." },
        ],
      },
      {
        t: "accordion",
        items: [
          {
            title: "Thành viên & phòng ở",
            blocks: [
              { t: "md", text: "- **Thành Viên & Nhà → Thành viên → Đơn chờ duyệt**: duyệt đơn xin vào nhà và xếp phòng.\n- **Thêm thành viên** (có thể cấp tài khoản ngay — mật khẩu tạm hiện **một lần**, hãy gửi riêng cho người đó). Nhớ chọn **tháng/năm vào nhà** — quỹ theo kỳ chỉ tính cho người đã vào nhà trước hạn nộp.\n- **Sửa hồ sơ** thành viên: trường, **ngành** (chọn trong danh sách hoặc tự nhập), **niên khóa**, **tháng/năm vào nhà**, tình trạng học tập.\n- **Sơ đồ nhà** (tab cạnh Thành viên): xếp/chuyển phòng (máy tính: kéo thả; điện thoại: danh sách thẻ), sửa cấu trúc phòng." },
            ],
          },
          {
            title: "Nhập nhiều thành viên từ Excel / CSV",
            blocks: [
              { t: "path", items: ["Thành Viên & Nhà", "Thành viên", "Nhập từ Excel"] },
              {
                t: "steps",
                items: [
                  { title: "Tải tệp mẫu", text: "Bấm **Tải tệp mẫu (.xlsx)**, điền mỗi người một dòng. Chỉ cột **Họ và tên** là bắt buộc; cột nào chưa có thông tin cứ để trống hoặc xóa cột. Tệp mẫu có 3 sheet: **Thanh vien** (các ô đã đặt dạng Text để Excel không làm mất số 0 đầu của SĐT/CCCD), **Huong dan** (giải thích từng cột kèm ví dụ) và **Danh muc** (trường, phòng, ngành, tình trạng hợp lệ của lưu xá)." },
                  { title: "Chọn tệp để kiểm tra", text: "Hệ thống kiểm tra **từng dòng** trước khi thêm: số điện thoại/email sai hoặc **trùng** (trong tệp hoặc với người đã có), **CCCD** sai hoặc trùng trong tệp (trùng với người đã có thì dòng đó báo lỗi lúc bấm thêm), ngày hoặc năm sai định dạng, năm ra trường trước năm nhập học, trường/phòng không có trong danh mục… Dòng lỗi bị bỏ qua, dòng có cảnh báo vẫn thêm được." },
                  { title: "Xác nhận thêm", text: "Bấm **Thêm N thành viên**. Tối đa 300 dòng mỗi lần." },
                ],
              },
              { t: "md", text: "**Nhập được 24 cột:** họ và tên, tên gọi, giới tính, số điện thoại, email, ẩn SĐT, ngày vào nhà (đủ ngày hoặc chỉ tháng/năm), phòng (theo mã hoặc tên), ngày sinh, số CCCD/CMND (lưu mã hóa), quê quán, địa chỉ thường trú, tình trạng học tập, trường, ngành, khóa, **năm nhập học, năm ra trường (niên khóa)**, mã sinh viên, họ tên và SĐT cha/mẹ, định mức quỹ riêng." },
              { t: "callout", tone: "info", text: "Nhập hàng loạt **không** gồm thông tin Công giáo (tên thánh, giáo phận, giáo xứ, bí tích — cần chính thành viên đồng ý, thành viên tự điền ở Cài đặt → Hồ sơ), **ảnh đại diện** và **tài khoản đăng nhập** (cấp riêng ở Quản trị → Tài khoản)." },
              { t: "callout", tone: "info", text: "Thông tin học vụ chỉ lưu khi dòng đó xác định được **Trường**. Cột riêng tư (ngày sinh, CCCD, quê quán, địa chỉ, cha/mẹ) cần quyền ghi thông tin riêng tư; ẩn SĐT, học vụ và định mức quỹ cần quyền sửa hồ sơ thành viên (Trưởng nhà và Admin có đủ) — thiếu quyền thì cột đó bị bỏ qua và hệ thống báo ngay ở màn hình kiểm tra." },
            ],
          },
          {
            title: "Cho thành viên rời nhà / kích hoạt lại",
            blocks: [
              { t: "path", items: ["Thành Viên & Nhà", "Thành viên", "(chọn người)", "Trạng thái"] },
              { t: "md", text: "Chọn **Đã rời lưu xá** hoặc **Cựu thành viên** rồi bấm **Tiếp tục**: hộp thoại liệt kê các **việc còn treo** của người đó — khoản quỹ chưa đóng (kèm tổng tiền), tuần trực vệ sinh sắp tới, hình phạt đang mở, đơn xin phép đang chờ. Với từng nhóm bạn chọn **Miễn / Gỡ khỏi tuần trực / Đóng đơn** hoặc **để nguyên** (vd. vẫn theo dõi khoản nợ), có thể tạo luôn **hồ sơ cựu thành viên**. Bấm **Xác nhận** một lần: mọi thay đổi được làm **cùng lúc, hoặc không gì cả** nếu có lỗi. Đã rời thì tài khoản bị khóa và phòng được trả. Bạn không tự cho mình rời được." },
              { t: "md", text: "Người đã rời quay lại: mở hồ sơ → **Kích hoạt lại** — một thao tác đưa về **Đang ở**, mở lại tài khoản và (tùy chọn) xếp phòng. Chi tiết thành viên có thêm mục **Lịch sử phòng ở**." },
            ],
          },
          {
            title: "Xuất danh bạ & danh sách tạm trú (Excel)",
            blocks: [
              { t: "path", items: ["Thành Viên & Nhà", "Thành viên", "Xuất danh bạ / Danh sách tạm trú"] },
              { t: "md", text: "**Xuất danh bạ:** mọi thành viên tải được danh bạ anh em đang ở (họ tên, phòng, SĐT — người ẩn SĐT hiện “Đã ẩn”, email liên hệ, trường/ngành/niên khóa); chỉ có cột bạn được phép xem.\n**Danh sách tạm trú** (chỉ người có quyền xem CCCD đầy đủ — Trưởng nhà, Admin): họ tên, ngày sinh, quê quán, địa chỉ thường trú, **số CCCD đầy đủ**, ngày vào ở, phòng — để khai báo tạm trú. **Bắt buộc ghi lý do**; mỗi CCCD được giải mã đều ghi vào **nhật ký kiểm toán**. Tệp chứa dữ liệu nhạy cảm: chỉ dùng đúng mục đích và xóa sau khi dùng." },
            ],
          },
          {
            title: "Ủy quyền vai trò tạm thời (khi đi vắng)",
            blocks: [
              { t: "path", items: ["Quản Trị Hệ Thống", "Phân quyền & Vai trò", "Ủy quyền tạm thời"] },
              { t: "md", text: "Trưởng nhà, Thủ quỹ hay trưởng ban đi vắng (về quê dịp Tết…) có thể **giao vai trò của mình** cho một thành viên có tài khoản: chọn **vai trò**, **người nhận**, **từ ngày – đến hết ngày** (tối đa **60 ngày**) và **lý do**. Người nhận được **thông báo** và có quyền của vai trò đó trong khoảng ngày; bạn vẫn giữ vai trò của mình. **Thu hồi sớm** bất cứ lúc nào (người có quyền gán vai trò cũng thu hồi hộ được). Không ủy quyền được vai trò **Admin**; bạn chỉ ủy quyền được vai trò mình **đang giữ**." },
            ],
          },
          {
            title: "Đơn xin phép của anh em",
            blocks: [
              { t: "path", items: ["Lịch & Xin phép", "Xin phép", "Chờ tôi duyệt"] },
              { t: "md", text: "Đơn mới gửi thông báo cho Trưởng nhà/Admin; số đơn chờ hiện ở thanh bên. Bấm **Duyệt** hoặc **Từ chối** (từ chối phải ghi lý do ≥ 5 ký tự, người xin sẽ thấy). Đơn **vắng sự kiện** được duyệt tự ghi điểm danh “có phép”. Bạn không duyệt được đơn của chính mình. Đơn về muộn / ngủ ngoài có ghi **người để cửa** và các lần **xin thêm giờ** (giờ về hiệu lực là giờ mới nhất); tin báo vào nhóm Zalo do hệ thống gửi — cần bật nhóm Zalo ở **Quản trị → Tích hợp Zalo** (có thể tắt hoặc sửa hai mẫu tin “Đơn xin phép về muộn / ngủ ngoài” và “Xin thêm giờ về muộn / ngủ ngoài” ở đó)." },
            ],
          },
          {
            title: "Góp ý của anh em về ứng dụng",
            blocks: [
              { t: "path", items: ["Cài Đặt & Hướng dẫn", "Góp ý", "Tất cả góp ý"] },
              { t: "md", text: "Trưởng nhà và Admin (quyền **feedback.manage**) thấy tab **Tất cả góp ý**, lọc theo trạng thái. Mở một góp ý để đổi trạng thái (**Đang xem xét / Đã xử lý / Chưa thực hiện**) và viết **câu trả lời** — người gửi nhận thông báo. Góp ý **ẩn tên** sẽ không hiện tên người gửi. Có thể xóa góp ý không phù hợp." },
            ],
          },
          {
            title: "Cựu thành viên",
            blocks: [
              { t: "path", items: ["Thành Viên & Nhà", "Thành viên", "Cựu thành viên"] },
              { t: "md", text: "Khi thành viên ra trường hoặc rời nhà, đổi **trạng thái** ở hồ sơ (Cựu thành viên / Đã rời). Ở tab **Cựu thành viên** bấm bút chì để ghi **năm ra trường, nghề nghiệp, nơi làm việc, thành phố**. Chỉ bật **“Còn giữ liên lạc & đồng ý chia sẻ”** sau khi đã hỏi ý kiến người đó — khi bật, các thành viên khác mới xem được. Có nút **Xuất Excel** danh sách cựu." },
            ],
          },
          {
            title: "Trực vệ sinh theo tuần",
            blocks: [
              {
                t: "steps",
                items: [
                  { title: "Xếp người trực", path: ["Hậu Cần & Trực", "Xếp người trực"], text: "Chọn 2 bạn cho mỗi tuần (có nút **Gợi ý luân phiên**). Hệ thống báo cho người được xếp." },
                  { title: "Nhắc / gửi Zalo", text: "Nhắc người trực hoặc gửi lịch vào nhóm Zalo bằng nút trên thẻ tuần." },
                  { title: "Đánh giá cuối tuần", text: "Chấm điểm 0–10, nhận xét, có thể **yêu cầu trực lại**." },
                ],
              },
              { t: "demo", name: "duty-week" },
            ],
          },
          {
            title: "Luật nhà",
            blocks: [
              { t: "path", items: ["Thông báo", "Luật nhà"] },
              { t: "md", text: "Soạn từng mục, thêm giờ giấc, sắp xếp thứ tự, tải PDF. Thành viên đọc và tải PDF ở cùng chỗ. Mỗi điều khoản có thể đánh dấu **Lỗi đỏ** (nổi bật nhãn và nền đỏ), **Điều con** (thụt vào dưới điều phía trên, dùng cho danh sách biện pháp) hoặc **Ghi chú** (giải thích, không phải điều để ghi vi phạm)." },
            ],
          },
          {
            title: "Trang công khai: bài viết, hỏi đáp, đăng ký tìm hiểu",
            blocks: [
              { t: "path", items: ["Trang công khai"] },
              { t: "md", text: "Người ngoài xem được (**không cần đăng nhập**): `/tin-tuc` (bản tin, tuyển sinh), `/gioi-thieu`, `/lien-he` (đăng ký tìm hiểu), `/hoi-dap`, `/thu-vien` (album), `/ung-ho`. Các liên kết chính cũng nằm ở chân trang. Mục **Trang công khai** ở thanh bên có ba tab: **Bài viết**, **Hỏi đáp**, **Đăng ký tìm hiểu**." },
              { t: "heading", text: "Bài viết" },
              {
                t: "steps",
                items: [
                  { title: "Soạn bài", path: ["Trang công khai", "Viết bài mới"], text: "Nhập tiêu đề, tóm tắt (hiện khi chia sẻ link), chọn chuyên mục (Tuyển sinh, Tin tức, Hoạt động, Chia sẻ, Thông báo), tải **ảnh bìa**, thêm **thẻ** (vd. “tuyển sinh 2026”). Thanh công cụ giúp in đậm, tạo tiêu đề, danh sách, trích dẫn và **chèn ảnh vào bài**; khung **Trợ lý AI** bên phải giúp gợi ý đề tài (dựa trên lễ, sự kiện sắp tới của nhà), **hỏi vài câu để bạn kể điều đã xảy ra**, **tra cứu tư liệu có nguồn**, viết nháp, chỉnh văn (khi Admin đã bật AI). Bản nháp luôn kèm mục **“AI cần bạn kiểm lại”** (ngày, giờ, số, số điện thoại AI nêu mà dữ kiện không có). **Ảnh bìa** có nút **Tạo bằng AI** (2 phương án, miễn phí, có giới hạn mỗi ngày; ảnh có nhãn “do AI tạo”) hoặc **Từ Khoảnh khắc**; trên thanh công cụ có nút **Ảnh minh họa AI** với hai lựa chọn: **Vẽ cho đoạn đang chọn** (đặt con trỏ vào một đoạn hoặc bôi đen vài câu, AI vẽ 2 phương án để bạn chọn) và **AI đề xuất chỗ chèn ảnh** (AI đọc cả bài, chỉ ra vài đoạn nên có ảnh; bạn tick đoạn nào thì AI vẽ đoạn đó, xem lại rồi chèn tất cả một lần), cùng nút AI gợi ý chú thích ảnh. Vẽ ảnh không bị giới hạn số lần mỗi giờ, chỉ có mức chung của cả nhà mỗi ngày. Khi tra cứu tư liệu, bạn tick những ý và nguồn đã mở đối chiếu — chỉ nguồn được tick mới ghi ở cuối bài; tư liệu có thể sai hoặc lạc đề nên hãy kiểm lại." },
                  { title: "Lưu nháp, đăng hoặc hẹn giờ", text: "**Lưu nháp** thì chỉ người quản lý thấy. **Đăng công khai** thì bài lên ngay. Bật **Hẹn giờ đăng** để bài tự hiện đúng ngày giờ đã chọn (hiện nhãn “Hẹn giờ” ở danh sách; chưa đến giờ thì người ngoài chưa thấy)." },
                  { title: "Lịch sử chỉnh sửa", text: "Nút **Lịch sử** ở trình soạn giữ 25 bản gần nhất; xem lại và **Khôi phục** khi lỡ sửa nhầm." },
                  { title: "Chia sẻ", text: "Ở danh sách bài, bấm biểu tượng **chép liên kết** rồi dán vào Zalo/Facebook — hình bìa và tóm tắt hiện đẹp khi chia sẻ." },
                ],
              },
              { t: "callout", tone: "warn", title: "Lưu ý", text: "Đừng đăng số điện thoại, địa chỉ cá nhân hay hình ảnh của người chưa đồng ý. Muốn bài hiện lớn đầu trang, bấm ngôi sao **Nổi bật**. Gỡ bài về bản nháp hoặc xóa bài thì link cũ không mở được nữa." },
              { t: "heading", text: "Hỏi đáp" },
              { t: "md", text: "Tab **Hỏi đáp**: thêm câu hỏi thường gặp (chi phí, điều kiện vào ở, giờ giấc…), sắp thứ tự bằng mũi tên, **ẩn** câu chưa cần hiện. Câu trả lời hỗ trợ **đậm**, danh sách, liên kết. Trang `/hoi-dap` giúp Google hiển thị câu trả lời trực tiếp." },
              { t: "heading", text: "Đăng ký tìm hiểu" },
              { t: "md", text: "Người ngoài điền biểu mẫu ở `/lien-he` → xuất hiện ở tab **Đăng ký tìm hiểu** (kèm thông báo và huy hiệu số đơn mới). Liên hệ rồi đổi trạng thái (Mới → Đã liên hệ → Đã đến thăm → Đã nhận / Không nhận / Rác) và ghi chú để cả nhóm theo dõi. Biểu mẫu có chống thư rác (ô bẫy, giới hạn 3 đơn/giờ mỗi địa chỉ). Quyền xử lý: `application.review`." },
              { t: "heading", text: "Giới thiệu, thư viện ảnh & ủng hộ" },
              { t: "md", text: "- **Giới thiệu**: viết ở **Cài đặt → Cấu hình chung → Nội dung trang công khai** (hỗ trợ ## tiêu đề, **đậm**, danh sách). Để trống thì dùng đoạn mặc định.\n- **Thư viện ảnh**: ở **Khoảnh Khắc → Sửa album** (người có quyền kiểm duyệt album) bật **“Hiện ở trang công khai”** — người ngoài xem được TOÀN BỘ ảnh album, nên chỉ bật khi những người trong ảnh đã đồng ý.\n- **Ủng hộ**: cũng ở Nội dung trang công khai — bật **Trang Ủng hộ** để hiện mã VietQR của tài khoản nhận quỹ (Thủ quỹ cài ở Thu chi) cùng lời nhắn." },
              { t: "md", text: "Quyền đăng bài (`article.manage`) mặc định có ở Trưởng nhà, Admin và Trưởng ban Truyền thông; Admin chỉnh được ở Quản trị → Phân quyền & Vai trò." },
            ],
          },
          {
            title: "Tổng kết từng thành viên & cả nhà (tháng / quý / năm)",
            blocks: [
              { t: "path", items: ["Thu Chi & Báo cáo", "Báo cáo & tổng kết", "Tổng kết thành viên"] },
              { t: "md", text: "Chọn **tháng, quý hoặc năm** để xem **mỗi thành viên một dòng**: số buổi có mặt / trễ / vắng, số đơn xin phép (về muộn, ngủ ngoài…), trực vệ sinh (số tuần, điểm trung bình), điểm thi đua, vi phạm và hình phạt, đóng quỹ (còn nợ), ủng hộ, GPA.\n- Phía trên là số liệu **cả nhà**: số sự kiện theo loại (**hành hương**, **lần chuỗi**…), tỉ lệ có mặt, tổng đơn xin phép, vi phạm, đóng quỹ, tổng ủng hộ và số người ủng hộ.\n- Sắp xếp theo vắng nhiều nhất, xin phép nhiều nhất, vi phạm nhiều nhất, nợ quỹ nhiều nhất, điểm thi đua; tìm theo tên/phòng.\n- **Tải Excel** (có thêm trang chi tiết **Vi phạm** và **Ủng hộ**) hoặc **Tải PDF** (khổ ngang, có khung chữ ký).\n- Mỗi cột chỉ hiện khi bạn có quyền xem mục đó; **GPA** chỉ có với thành viên đã đồng ý chia sẻ bảng điểm cho người quản lý." },
              { t: "callout", tone: "tip", text: "Cuối năm chọn **Theo năm** rồi tải Excel để tổng kết: ai vắng bao nhiêu lần, bị phạt gì, đóng góp ra sao. Muốn đếm đúng số buổi lần chuỗi / hành hương, hãy chọn đúng **loại sự kiện** (“Lần chuỗi & Kinh nguyện chung”, “Hành hương”) khi tạo sự kiện." },
            ],
          },
          {
            title: "Vi phạm & kỷ luật",
            blocks: [
              { t: "path", items: ["Thành Viên & Nhà", "Vi phạm & kỷ luật"] },
              {
                t: "steps",
                title: "Thiết lập và ghi nhận",
                items: [
                  { title: "Nhập danh mục luật phạt", path: ["Vi phạm & kỷ luật", "Luật & mức phạt"], text: "Bấm **Thêm điều luật** (mã, tên, mức phạt gợi ý: **lần chuỗi / đi lễ / trực nhật / khác** + số lượng). Điều nghiêm trọng thì bật **Lỗi đỏ** để hiện nhãn đỏ ở danh sách và khi ghi nhận. Đã có **Luật nhà** rồi thì bấm **Nhập từ Luật nhà** để lấy sẵn các điều khoản (bỏ qua điều con và ghi chú, giữ nhãn Lỗi đỏ). Điều không còn dùng thì **Ẩn** (lịch sử vẫn giữ)." },
                  { title: "Ghi vi phạm", path: ["Vi phạm & kỷ luật", "Cả nhà", "Ghi vi phạm"], text: "Chọn **thành viên**, **điều luật** (hoặc tự ghi tên điều vi phạm), **ngày vi phạm**, ghi chú. Mức phạt tự điền theo điều luật, bạn sửa được: **loại, số lượng**, **ngày bắt đầu – kết thúc** chấp hành. Thành viên nhận thông báo. Khi chọn thành viên và điều luật, form hiện **“Lần thứ N trong 12 tháng”** với cùng điều luật (và tổng vi phạm 12 tháng); điều luật bật **Tái phạm ⇒ Lỗi đỏ** (luật nhà L04–L09) sẽ **cảnh báo đỏ** từ lần thứ hai để bạn xử lý như Lỗi đỏ." },
                  { title: "Theo dõi & đóng việc", text: "Mỗi ghi nhận tự cho biết **sắp chấp hành / đang chấp hành / quá hạn chưa xong**. Khi đã làm xong bấm **Hoàn thành**; muốn bỏ hình phạt bấm **Miễn** (ghi lý do). **Mở lại**, **Sửa**, **Xóa** khi nhập nhầm." },
                ],
              },
              { t: "callout", tone: "info", text: "Chỉ Trưởng nhà và Admin ghi/sửa/xóa vi phạm (quyền `discipline.manage`); xem cả nhà cần `discipline.read`. Thành viên luôn xem được **của chính mình**. Vi phạm được cộng vào **Tổng kết thành viên** (số lần, tổng lần chuỗi / ngày đi lễ / ca trực nhật bị phạt, không tính khoản được miễn)." },
            ],
          },
          {
            title: "Báo cáo hoạt động quý / năm",
            blocks: [
              { t: "path", items: ["Thu Chi & Báo cáo", "Báo cáo & tổng kết", "Báo cáo hoạt động"] },
              { t: "md", text: "Chọn **theo quý** hoặc **theo năm**: xem nhanh sĩ số, vào/ra nhà, thu chi và tỉ lệ thu quỹ, số sự kiện và tỉ lệ có mặt, ca trực hoàn thành, báo hỏng. Bấm **Tải báo cáo PDF** để có bản in có khung chữ ký. Quyền xem: `report.read` (Trưởng nhà, Admin, Thủ quỹ). Báo cáo này **không có dữ liệu cá nhân** — muốn xem từng người, dùng tab **Tổng kết thành viên**." },
            ],
          },
          {
            title: "Thông báo, sự kiện, diễn đàn",
            blocks: [
              { t: "md", text: "Đăng thông báo (chọn đối tượng nhận, ghim, yêu cầu xác nhận), tạo sự kiện (bật điểm danh bằng ảnh), tạo biểu quyết, kiểm duyệt diễn đàn. Khi đăng thông báo hoặc tạo sự kiện có thể tick **đăng cả vào nhóm Zalo**." },
            ],
          },
          {
            title: "Lịch phụng vụ, lễ Bổn mạng & đi lễ",
            blocks: [
              { t: "path", items: ["Lịch & Sự kiện", "Cấu hình lịch phụng vụ"] },
              { t: "md", text: "- Đặt **ngày và tên Bổn mạng** của nhà (tô vàng ⭐, báo trước cho anh em, và — nếu bật — bắt buộc check-in kèm ảnh).\n- Thêm **ngày đặc biệt** (kỷ niệm thành lập, lễ tạ ơn, tĩnh tâm…), chọn số ngày báo trước, giờ nhắc check-in, nạp **Lời Chúa**.\n- Nhập **ý lễ** của nhà cho từng ngày; duyệt check-in và xem **Tổng hợp cả nhà** (ai vắng ngày nào) ở tab Điểm Danh & Check-in." },
            ],
          },
          {
            title: "Cấu hình chung",
            blocks: [
              { t: "md", text: "- **Cài Đặt → Cấu hình chung & Định mức**: thông tin nhà, mức quỹ mỗi kỳ, số tháng mỗi kỳ, hạn nộp, ngưỡng duyệt chi, giờ chốt cơm, giờ kinh tối…\n- **Cài Đặt → Danh mục học tập**: trường đại học, năm học kèm học kỳ, năm học hiện hành, nhiệm kỳ người quản lý. Mục đang có dữ liệu thì không xóa được (chỉ tạm ẩn)." },
            ],
          },
        ],
      },
    ],
  },

  // ---------------------------------------------------------------- Zalo & tự động
  {
    id: "zalo-tu-dong",
    title: "Nhắc tự động & nhóm Zalo",
    summary: "Cách bot Zalo gửi tin vào nhóm, lịch gửi mỗi ngày, mẫu tin và lịch sử gửi.",
    icon: "zalo",
    audience: ["house_head", "admin"],
    blocks: [
      { t: "demo", name: "zalo-bubble", caption: "Tin bot gửi vào nhóm: tự động có dấu 🤖, tin do người bấm ghi “Thao tác bởi …”" },
      { t: "path", label: "Mở ở", items: ["Quản Trị Hệ Thống", "Tích hợp Zalo"] },
      {
        t: "steps",
        title: "Thiết lập một lần",
        items: [
          { title: "Token bot", text: "Biến môi trường `ZALO_BOT_TOKEN` đặt trên Vercel (không lưu trong cơ sở dữ liệu). Trang cho biết token đã có chưa và tên bot." },
          { title: "Mã nhóm (chat_id)", text: "Thêm bot vào nhóm, nhắn một câu trong nhóm rồi bấm **Dò nhóm** để lấy mã; hoặc dán tay. Bấm **Gửi tin thử** để kiểm tra." },
          { title: "Bật công tắc", text: "Bật gửi tin nhóm và chọn **từng loại tin** được phép gửi." },
          { title: "Tác vụ hằng ngày", text: "Cần biến `CRON_SECRET` trên Vercel để cron chạy. Dùng **Xem trước buổi sáng/tối** để biết hôm nay sẽ gửi gì (không gửi thật)." },
        ],
      },
      { t: "heading", text: "Hệ thống tự gửi gì, lúc nào?" },
      {
        t: "table",
        head: ["Giờ", "Tin"],
        rows: [
          ["**~7:00 sáng**", "Nhắc lễ trọng/Bổn mạng · khoản quỹ sắp/quá hạn · sự kiện hôm nay + ngày mai (**gộp một tin**) · sinh nhật · lịch nhắc lặp buổi sáng · thứ Hai: lịch trực vệ sinh tuần"],
          ["**~19:00 tối**", "Nhắc check-in đi lễ · lịch nhắc lặp buổi tối"],
          ["**Khi có người thao tác**", "Sự kiện mới, thông báo, báo hỏng, đổi phòng, thành viên mới, nhắc quỹ… kèm “— Thao tác bởi <tên>”"],
        ],
      },
      { t: "callout", tone: "info", title: "Vì sao có thể lệch giờ?", text: "Gói miễn phí của Vercel chạy mỗi tác vụ **một lần/ngày** và có thể lệch tới ~1 giờ, nên tin “7:00” có khi đến lúc 7:40." },
      { t: "callout", tone: "tip", title: "Không bao giờ gửi lặp", text: "Mỗi tin tự động có một **khóa chống trùng** theo ngày: cron chạy lại hay bấm “Chạy thật ngay” nhiều lần thì tin đã gửi trong ngày vẫn chỉ gửi một lần." },
      { t: "heading", text: "Lịch & lịch sử tin gửi" },
      { t: "demo", name: "zalo-calendar", caption: "Lịch tháng trong Tích hợp Zalo" },
      { t: "md", text: "Mỗi ngày hiện số tin **đã gửi** (xanh), **gửi lỗi** (đỏ), **bỏ qua** (xám) và **dự kiến** (viền tím). Bấm một ngày để xem từng tin: tự động hay do ai bấm, kết quả, lý do lỗi và nội dung đầy đủ. Ngày sắp tới hiện tin dự kiến (sự kiện, sinh nhật, lịch trực, lịch nhắc lặp); nhắc quỹ và nhắc lễ trọng không dự báo trước được." },
      { t: "heading", text: "Mẫu tin & lịch nhắc lặp" },
      { t: "md", text: "- **Mẫu tin nhắn** (cùng trang): sửa nội dung từng loại tin, chèn biến như `{title}`, xem trước ngay, **Khôi phục mẫu mặc định** khi cần. Dòng chỉ có biến rỗng tự bị bỏ.\n- **Cài Đặt → Nhắc lịch**: tạo lịch nhắc lặp hằng tuần (vd. “Họp nhà tối thứ 4”), chọn nhắc 7:00 sáng hoặc 19:00 tối, trong ứng dụng và/hoặc nhóm Zalo." },
    ],
  },

  // ---------------------------------------------------------------- Admin
  {
    id: "admin",
    title: "Admin: tài khoản, vai trò, phân hệ, hệ thống",
    summary: "Quản lý tài khoản, vai trò & quyền, phân hệ, trợ lý AI và nhật ký hoạt động.",
    icon: "shield",
    audience: ["admin"],
    blocks: [
      { t: "demo", name: "roles", caption: "Vai trò hệ thống và vai trò tự tạo" },
      {
        t: "accordion",
        items: [
          {
            title: "Tài khoản",
            blocks: [
              { t: "path", items: ["Quản Trị Hệ Thống", "Tài khoản"] },
              { t: "md", text: "Danh sách anh em kèm trạng thái (Đang hoạt động / Bị khóa / Vô hiệu / Chưa có tài khoản), email, vai trò, lần đăng nhập cuối; lọc và tìm kiếm. Bấm **Quản lý** ở dòng của người đó:" },
              {
                t: "table",
                head: ["Việc", "Kết quả"],
                rows: [
                  ["**Cấp tài khoản**", "Nhập email → mật khẩu tạm hiện **một lần**, hãy gửi riêng cho người đó"],
                  ["**Đặt lại mật khẩu**", "Mật khẩu tạm mới; mọi phiên đăng nhập cũ bị đăng xuất; lần sau phải đổi mật khẩu"],
                  ["**Khóa / Mở khóa**, **Vô hiệu / Kích hoạt lại**", "Chặn hoặc cho phép đăng nhập"],
                  ["**Gỡ xác thực 2 bước**", "Khi người đó mất điện thoại và mã khôi phục: họ đăng nhập chỉ bằng mật khẩu, bị đăng xuất mọi thiết bị và cần bật lại 2 bước"],
                  ["**Vai trò**", "Đánh dấu các vai trò người đó giữ (hệ thống và tự tạo)"],
                ],
              },
              { t: "callout", tone: "info", text: "Không thao tác được trên **chính tài khoản của mình**. Muốn đổi mật khẩu của mình: menu tài khoản → Đổi mật khẩu." },
            ],
          },
          {
            title: "Vai trò & quyền",
            blocks: [
              { t: "path", items: ["Quản Trị Hệ Thống", "Phân quyền & Vai trò"] },
              { t: "md", text: "- Bốn vai trò hệ thống (Admin, Trưởng nhà, Thủ quỹ, Thành viên) không xóa được và bộ quyền cố định (**Admin luôn có toàn bộ quyền**).\n- **Thêm vai trò** cho các ban (ví dụ Trưởng ban Ẩm thực): đặt tên, mô tả, chọn quyền theo nhóm phân hệ (có ô tìm quyền), rồi gán cho người phụ trách ở tab Tài khoản.\n- **Sửa / Xóa** vai trò tự tạo. Vai trò còn lịch sử sẽ được lưu trữ, người đang giữ mất quyền ngay." },
              { t: "callout", tone: "warn", title: "Chống leo thang quyền", text: "Người đang giữ một vai trò chỉ được **bớt** quyền của vai trò đó, không tự thêm. Một số quyền quản trị (gán vai trò, quản lý tài khoản, xem CCCD, xem nhật ký hoạt động…) không cấp được cho vai trò tự tạo." },
            ],
          },
          {
            title: "Phân hệ (ẩn/bảo trì)",
            blocks: [
              { t: "md", text: "**Cài Đặt → Phân hệ**: tắt phân hệ chưa dùng (ví dụ Hậu cần & Trực, Thu Chi…) và nhập lời nhắn. Thành viên thấy mục bị làm mờ “Bảo trì”; dữ liệu giữ nguyên, bật lại là dùng tiếp." },
            ],
          },
          {
            title: "Danh mục & học tập",
            blocks: [
              { t: "md", text: "- **Danh mục**: hạng mục chi, loại sự kiện, chuyên mục thông báo/diễn đàn…\n- **Danh mục học tập**: trường đại học, năm học, học kỳ, nhiệm kỳ." },
            ],
          },
          {
            title: "Lịch phụng vụ",
            blocks: [
              { t: "md", text: "Lịch phụng vụ do ứng dụng tự tính cho mọi năm (theo luật phụng vụ và lịch riêng của Hội đồng Giám mục Việt Nam). **Lời Chúa** được nạp tự động từ dữ liệu mở trên GitHub khi máy chủ khởi động (chỉ tải về, không gửi dữ liệu của nhà ra ngoài); nạp lại ở **Lịch & Sự kiện → Cấu hình lịch phụng vụ → Lời Chúa**." },
            ],
          },
          {
            title: "Dọn dữ liệu rác (xóa vĩnh viễn)",
            blocks: [
              { t: "md", text: "Admin có thêm nút **Xóa** (biểu tượng thùng rác) để dọn các bản ghi không cần thiết — ví dụ dữ liệu thử:\n- **Đơn xin phép** (Lịch & Xin phép → Xin phép): xóa được ở mọi trạng thái.\n- **Phiếu chi đã hủy** (Thu Chi & Báo cáo → Phiếu chi): nút thùng rác ở dòng phiếu hoặc trong chi tiết phiếu (phiếu đã chi không xóa được — dùng “Đảo phiếu”).\n- **Báo hỏng / sự cố** (Hậu Cần & Trực → Báo hỏng): nút thùng rác cạnh ngày ở phần chi tiết.\n- **Ý cầu nguyện** (Phụng Vụ): nút **Xóa** ở mỗi ý.\n- **Đăng ký tìm hiểu** (Bài viết công khai → Đăng ký tìm hiểu).\n- **Đơn xin vào nhà đã xử lý** (Thành Viên → tab Đơn chờ duyệt, tích “Hiện cả đơn đã xử lý”); đơn đang chờ phải duyệt hoặc từ chối trước.\nXóa là **vĩnh viễn**, luôn hỏi xác nhận và vẫn để lại dấu vết ở nhật ký hoạt động. Dữ liệu **tài chính đã ghi sổ** (phiếu chi đã chi, khoản thu, sổ quỹ) **không xóa được** — dùng Hủy/Đảo/Hoàn tác để sổ quỹ luôn khớp. Quyền này tên là **data.purge**, chỉ Admin có." },
            ],
          },
          {
            title: "Trợ lý AI",
            blocks: [
              { t: "md", text: "**Cài Đặt → Trợ lý AI**: bật công tắc tổng và từng tính năng (hỏi đáp nội quy, soạn tin nhắc quỹ, phân loại sự cố, tóm tắt, soát nội dung, nhận xét thu chi, nhận xét học tập), đặt ngân sách tháng, xem nhật ký. Khóa API Groq/Cloudflare/Gemini đặt ở biến môi trường của máy chủ (`GROQ_API_KEY`, `CLOUDFLARE_ACCOUNT_ID` + `CLOUDFLARE_API_TOKEN`, `GEMINI_API_KEY` — trên Vercel). Cloudflare dùng cho ảnh AI, chú thích ảnh và làm dự phòng khi Groq lỗi; hạn mức miễn phí mỗi ngày làm mới lúc 07:00 sáng." },
            ],
          },
        ],
      },
      { t: "heading", text: "Nhật ký hoạt động (chỉ Admin)" },
      { t: "path", items: ["Quản Trị Hệ Thống", "Nhật ký hoạt động"] },
      { t: "demo", name: "activity-log", caption: "Mỗi thao tác: ai, làm gì, kết quả, giờ, thiết bị" },
      {
        t: "cards",
        cols: 3,
        items: [
          { icon: "activity", title: "Thao tác", text: "Mọi thao tác ghi (tạo, sửa, xóa, duyệt, gửi Zalo…). **Không lưu nội dung** người dùng nhập." },
          { icon: "shield", title: "Đăng nhập", text: "Đăng nhập thành công/thất bại, lý do, IP, thiết bị." },
          { icon: "book", title: "Thay đổi dữ liệu", text: "Giá trị **trước → sau** của từng bản ghi (bấm để mở)." },
        ],
      },
      { t: "md", text: "Lọc theo **người dùng**, khoảng thời gian, phân hệ, kết quả hoặc tìm theo từ khóa. Nhật ký giữ **180 ngày**. Hồ sơ cá nhân nhạy cảm và điểm học tập chỉ Trưởng nhà xem được nên không hiện ở đây." },
      { t: "heading", text: "Theo dõi dung lượng (chỉ Admin)" },
      { t: "path", items: ["Quản Trị Hệ Thống", "Dung lượng"] },
      {
        t: "md",
        text: "Xem **% đã dùng** của gói miễn phí để biết trước khi đầy: **CSDL** (Supabase Database), **Supabase Storage** (ảnh, PDF, video nhỏ — đếm thật qua Storage API, gồm cả bản thu nhỏ) và **Cloudinary** (credits của video). Mỗi thẻ có dự báo ngày đầy (cần vài ngày dữ liệu) và gợi ý việc cần làm khi chạm ngưỡng. Bên dưới là thống kê **tệp tải lên**: bao nhiêu ảnh / video / PDF, theo ngày (7–90 ngày) và theo tháng, theo mục dùng, người tải nhiều nhất, tệp lớn nhất, tệp kẹt có thể dọn, và các bảng CSDL lớn nhất.\n\nHệ thống tự ghi số liệu mỗi sáng và **báo cho Admin** khi một chỉ số chạm ngưỡng cảnh báo (mặc định 70%) hoặc nguy hiểm (90%) — mỗi chỉ số tối đa một lần mỗi tuần. **Hạn mức gói** (mặc định CSDL 500 MB, Storage 1 GB) và hai ngưỡng sửa ngay ở cuối tab; nâng gói thì nhớ đổi hạn mức. Chưa theo dõi được băng thông (egress) của Supabase và mức dùng Vercel — xem ở trang Usage của họ.",
      },
      { t: "heading", text: "Phiên bản & lịch sử cập nhật" },
      { t: "path", items: ["Quản Trị Hệ Thống", "Phiên bản & cập nhật"] },
      {
        t: "md",
        text: "Cho biết **phiên bản ứng dụng đang chạy** (dạng `1.7.0`), **thời điểm cập nhật** (giờ dựng bản này theo giờ Việt Nam), mã commit, môi trường (bản chính thức hay staging) và **lịch sử các lần cập nhật** — mới nhất ở trên, mỗi bản ghi rõ thêm gì, cải tiến gì, sửa lỗi gì.\n- Mỗi lần cập nhật ứng dụng đều **tăng số phiên bản**: sửa lỗi nhỏ tăng số cuối (1.7.**1**), thêm tính năng hoặc màn hình tăng số giữa (1.**8**.0), đổi lớn tăng số đầu (**2**.0.0).\n- Nếu máy chủ đã chạy bản mới hơn bản trình duyệt đang giữ, tab hiện nút **Tải lại trang** để dùng bản mới.",
      },
      { t: "callout", tone: "info", title: "Quản trị hệ thống là mục riêng", text: "Các việc quản trị (phân quyền, tài khoản, phân hệ, Zalo, Trợ lý AI, dung lượng, nhật ký, tình trạng hệ thống, phiên bản) nằm ở mục **Quản Trị Hệ Thống** trên thanh bên — chỉ người có quyền mới thấy. **Cài đặt** chỉ còn hồ sơ, bảo mật, thông báo của bạn và cấu hình của lưu xá (thông tin chung, định mức, danh mục, nhắc lịch). Liên kết cũ dạng Cài đặt → tab quản trị tự chuyển sang trang mới." },
      { t: "callout", tone: "info", title: "Admin có toàn quyền", text: "Admin có **mọi quyền** của hệ thống — và quyền thêm về sau cũng tự được cấp. Admin cũng được tính là Trưởng nhà + Thủ quỹ khi duyệt chi. Những điều vẫn giữ nguyên cho MỌI người, kể cả Admin: **không tự duyệt phiếu chi / đơn xin phép do chính mình lập** (cần người khác duyệt), và dữ liệu cần sự **đồng ý của thành viên** (hồ sơ Công giáo, chia sẻ bảng điểm…) chỉ xem được khi họ đã đồng ý. Mỗi lần xem CCCD đầy đủ đều phải nhập lý do và được ghi vào nhật ký." },
      {
        t: "accordion",
        items: [
          {
            title: "Bảo mật tài khoản: 2 bước, quên mật khẩu, thông báo đẩy, email",
            blocks: [
              { t: "md", text: "- **Xác thực 2 bước** (TOTP + 8 mã khôi phục) bắt buộc với vai trò quyền cao (Admin, Trưởng nhà, Thủ quỹ — cấu hình ở **Cài đặt → Cấu hình chung → Bảo mật đăng nhập**). Người dùng có thể tick **“Tin cậy thiết bị này trong 30 ngày”** ở bước nhập mã (bỏ qua mã trên đúng thiết bị đó; tự thu hồi khi đổi mật khẩu / tắt hoặc gỡ 2 bước). Người mất điện thoại và mã khôi phục: **Quản trị → Tài khoản → Quản lý → Gỡ xác thực 2 bước**.\n- **Quên mật khẩu** tự phục vụ qua email cần biến `RESEND_API_KEY` và `EMAIL_FROM` (tên miền đã xác minh ở Resend). Thiếu thì người dùng nhờ Admin đặt lại mật khẩu.\n- **Thông báo đẩy** cần `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (sinh bằng `pnpm env:keys`). Thiếu thì chỉ có thông báo trong ứng dụng.\n- Biến môi trường đặt ở **Vercel → Settings → Environment Variables** rồi **deploy lại**. Chi tiết và cách xoay khóa: file `VAN_HANH.md` trong mã nguồn." },
            ],
          },
          {
            title: "Giao dịch ngân hàng tự động (SePay / Casso)",
            blocks: [
              { t: "md", text: "Đặt biến `BANK_WEBHOOK_SECRET` (≥ 16 ký tự) rồi trong SePay/Casso tạo webhook tới `https://<tên miền>/api/v1/public/bank-webhook` với cùng khóa xác thực. Tiền vào tài khoản sẽ hiện ở **Thu Chi & Báo cáo → Tổng quan → Giao dịch ngân hàng** để Thủ quỹ xác nhận ghi thu (xem mục Thủ quỹ). Webhook chỉ **lưu** giao dịch, không tự ghi sổ." },
            ],
          },
        ],
      },
    ],
  },

  // ---------------------------------------------------------------- Trưởng ban
  {
    id: "truong-ban",
    title: "Trưởng ban (vai trò tự tạo)",
    summary: "Phạm vi làm việc tùy theo quyền Admin đã cấp cho vai trò của bạn.",
    icon: "sparkles",
    audience: ["custom"],
    blocks: [
      {
        t: "tabs",
        tabs: [
          {
            label: "Phụng vụ",
            blocks: [
              { t: "md", text: "Lịch phụng vụ tuần, phân công đọc sách/giúp lễ/hát, quản lý **Tài liệu phụng vụ** (kinh, lời bài hát, PDF, link YouTube), kiểm duyệt ý cầu nguyện." },
              {
                t: "steps",
                items: [
                  { title: "Nhập ý lễ", path: ["Lịch & Sự kiện", "Khung Phụng vụ", "Thêm ý lễ"], text: "Ý lễ của nhà cho từng ngày." },
                  { title: "Duyệt check-in đi lễ", text: "Xem ai đã check-in và bấm **Hợp lệ / Không hợp lệ** (ảnh trùng của người khác hoặc chụp sai ngày được cảnh báo). **Tổng hợp cả nhà** ở tab Điểm Danh." },
                  { title: "Cấu hình lịch phụng vụ", text: "Thêm **ngày đặc biệt** (lặp hằng năm hoặc một lần, chọn màu, bắt buộc check-in, cần ảnh), đổi **ngày & tên Bổn mạng**, số ngày báo trước, giờ nhắc, **nạp Lời Chúa**." },
                ],
              },
            ],
          },
          { label: "Ẩm thực", blocks: [{ t: "md", text: "Thực đơn tuần, chốt suất ăn, sửa đăng ký sau giờ chốt, kho thực phẩm, khảo sát món ăn." }] },
          { label: "Truyền thông", blocks: [{ t: "md", text: "Tạo/kiểm duyệt album Khoảnh khắc, đăng bản tin." }] },
        ],
      },
      { t: "callout", tone: "tip", title: "Không thấy nút cần dùng?", text: "Nhờ Admin kiểm tra quyền của vai trò ở **Cài Đặt → Phân quyền & Vai trò**." },
    ],
  },

  // ---------------------------------------------------------------- FAQ
  {
    id: "hoi-dap",
    title: "Câu hỏi thường gặp & phím tắt",
    summary: "Những tình huống hay gặp và cách xử lý nhanh.",
    icon: "help",
    audience: ["all"],
    blocks: [
      {
        t: "accordion",
        items: [
          { title: "Không thấy một mục trên thanh bên / mục bị mờ “Bảo trì”", blocks: [{ t: "md", text: "Admin đang tạm ẩn phân hệ đó, hoặc vai trò của bạn không có quyền. Lưu ý một số mục đã **gộp chung**: *Diễn đàn* nằm ở tab trong **Thông báo & Diễn đàn**, *Xin phép* trong **Lịch & Xin phép**, *Báo cáo* trong **Thu Chi & Báo cáo**, *Sơ đồ nhà* trong **Thành Viên & Nhà**, *Bắt đầu thiết lập* và *Hướng dẫn* trong **Cài Đặt & Hướng dẫn**." }] },
          { title: "Bấm nút báo “Không có quyền”", blocks: [{ t: "md", text: "Nhờ Admin kiểm tra vai trò của bạn ở Cài Đặt → Phân quyền & Vai trò." }] },
          { title: "Dữ liệu chưa cập nhật", blocks: [{ t: "md", text: "Tải lại trang (kéo xuống trên điện thoại hoặc `F5`)." }] },
          { title: "Quên mật khẩu", blocks: [{ t: "md", text: "Ở trang đăng nhập bấm **Quên mật khẩu?** để nhận email đặt lại (hiệu lực 30 phút). Chưa nhận được thư: kiểm tra mục Thư rác, hoặc nhờ Admin/Trưởng nhà đặt lại — bạn nhận mật khẩu tạm và đổi ngay khi đăng nhập." }] },
          { title: "Mất điện thoại đang dùng xác thực 2 bước", blocks: [{ t: "md", text: "Đăng nhập bằng một **mã khôi phục** (đã lưu lúc bật 2 bước). Hết mã: nhờ Admin **gỡ xác thực 2 bước** cho bạn ở Quản trị → Tài khoản, rồi bật lại và lưu bộ mã mới." }] },
          { title: "Không nhận được thông báo đẩy", blocks: [{ t: "md", text: "Vào **Cài đặt → Thông báo**: đã bật trên thiết bị này chưa, có đang trong giờ yên tĩnh không, nhóm thông báo có bị tắt không. iPhone cần **Thêm vào Màn hình chính** và mở ứng dụng từ biểu tượng đó. Thông báo do **chính bạn** tạo không gửi ngược lại cho bạn. Nếu trang báo máy chủ chưa bật thông báo đẩy thì nhờ Admin cấu hình. Xem đầy đủ ở mục **Cài ứng dụng & bật thông báo**." }] },
          { title: "Đổi email xong mà đăng nhập bằng email đó không được", blocks: [{ t: "md", text: "Rất có thể bạn đã sửa **Email liên hệ** trong Hồ sơ — email đó **không dùng để đăng nhập**. Hãy vẫn đăng nhập bằng email cũ, rồi vào **Cài đặt → Bảo mật → Đổi email đăng nhập** để đổi đúng email đăng nhập (cần mật khẩu hiện tại)." }] },
          { title: "Muốn dùng AI", blocks: [{ t: "md", text: "Admin bật trong Quản trị → Trợ lý AI; lần đầu dùng mỗi người cần bấm đồng ý." }] },
          { title: "Tin Zalo đến muộn hoặc có hai tin gần nhau", blocks: [{ t: "md", text: "Cron gói miễn phí có thể lệch tới ~1 giờ. Hai tin gần nhau thường là hai loại tin khác nhau (vd. sự kiện và lịch nhắc). Admin xem từng tin trong **Tích hợp Zalo → Lịch & lịch sử**." }] },
        ],
      },
      { t: "demo", name: "shortcuts", caption: "Phím tắt" },
    ],
  },
];
