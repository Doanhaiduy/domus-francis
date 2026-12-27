// Lịch sử cập nhật của ứng dụng — hiện ở Quản trị hệ thống → Phiên bản & cập nhật.
//
// QUY TẮC (mỗi lần phát hành lên staging/production):
//   1. Tăng `version` trong package.json (node scripts/bump-version.mjs <patch|minor|major> "Tiêu đề bản phát hành" làm cả hai việc 2 và 3 một lượt)
//   2. Thêm một mục ĐẦU danh sách dưới đây (mới nhất ở trên), cùng số phiên bản và ngày phát hành (YYYY-MM-DD, giờ Việt Nam)
//   3. `pnpm build` chạy scripts/check-version.mjs: số phiên bản trong package.json phải TRÙNG mục đầu của danh sách này — lệch thì build hỏng.
// Số phiên bản: MAJOR.MINOR.PATCH — patch = sửa lỗi nhỏ; minor = thêm tính năng/màn hình; major = đổi lớn, không tương thích.
// Các bản trước 1.7.0 được dựng lại từ nhật ký phát triển (git) nên mốc ngày là gần đúng theo ngày làm.

export type ChangeKind = "feat" | "improve" | "fix" | "ops";

export interface ReleaseChange {
  kind: ChangeKind;
  text: string;
}

export interface Release {
  version: string;
  /** Ngày phát hành, YYYY-MM-DD (giờ Việt Nam). */
  date: string;
  title: string;
  changes: ReleaseChange[];
}

export const CHANGE_LABEL: Record<ChangeKind, string> = {
  feat: "Mới",
  improve: "Cải tiến",
  fix: "Sửa lỗi",
  ops: "Vận hành",
};

export const CHANGELOG: Release[] = [
  {
    version: "1.23.0",
    date: "2026-12-27",
    title: "Tối ưu hiệu năng toàn diện (Bundle, Runtime, DB Round-Trips & Cache)",
    changes: [
      { kind: "improve", text: "Nạp động (lazy-load) 10 modal toàn cục, hộp thoại Tìm kiếm nhanh (Ctrl+K) và trình xem ảnh — cắt mạnh JS ở Root Layout và bỏ hẳn 2 lời gọi API thừa khi chưa mở Ctrl+K." },
      { kind: "improve", text: "Tách gói (code-splitting) các tab và modal nặng tại /quan-tri, /cai-dat, /thanh-vien (kèm xuất Excel nạp khi bấm), /thu-chi và /goc-vui." },
      { kind: "improve", text: "Ổn định tham chiếu AppContext (useCallback/useMemo/useRef) và thu hẹp phạm vi MutationObserver ở SheetEnhancer & ModalGuard để giảm re-render và quét DOM thừa." },
      { kind: "improve", text: "Gộp batch() cho truy vấn thông báo, chưa đọc và sơ đồ nhà; bật TTL cache kèm hủy cache khi ghi cho settings/public, house và danh sách quyền Admin; thêm Cache-Control cho tài nguyên tĩnh (/icons/seasons, /fonts, /tour3d) và optimizePackageImports." },
    ],
  },
  {
    version: "1.22.1",
    date: "2026-12-26",
    title: "Rà soát & hiệu chỉnh toàn bộ tọa độ Lưu Xá và địa điểm Nha Trang",
    changes: [
      { kind: "fix", text: "Hiệu chỉnh tọa độ Lưu Xá Phanxicô (DORM_COORDS & bộ lọc 'Quanh Lưu Xá') sang 12.270336, 109.201863 theo vị trí nhà thực tế." },
      { kind: "fix", text: "Đối chiếu OpenStreetMap Overpass & Apple Maps để sửa tọa độ, khoảng cách và link Google Maps cho 28 địa điểm bị lệch tại Nha Trang (Cơm Tấm Phúc lệch ~415 m, Queen Sport ~1,1 km, TT2D ~920 m, Trạm Y tế Vĩnh Phước ~725 m, Khánh Việt ~650 m, Chợ Vĩnh Hải ~560 m, Pharmacity Viễn Triều ~525 m, cụm Nguyễn Đình Chiểu & Đường 2/4...)." },
      { kind: "fix", text: "Gỡ ghim giả cạnh Lưu Xá cho 'Cứu hộ xe máy lưu động Nha Trang 24/7' (giữ nguyên trong danh sách, tìm kiếm và thanh Khẩn cấp 24/7)." },
      { kind: "improve", text: "Làm rõ nhãn nút 'Sửa / Chỉnh ghim' trong khung chi tiết địa điểm để anh em có quyền quản trị kéo chỉnh lại vị trí trên bản đồ mini nhanh hơn." },
    ],
  },
  {
    version: "1.22.0",
    date: "2026-12-25",
    title: "Icon ứng dụng, Favicon, Brand Logo & PWA Manifest động theo mùa",
    changes: [
      { kind: "feat", text: "Sinh sẵn bộ 40 icon PNG theo 10 mùa phụng vụ & lễ hội (Mùa Vọng, Giáng Sinh, Giao thừa, Tết Nguyên Đán, Mùa Chay, Tuần Thánh, Phục Sinh, Hiện Xuống, Tháng Hoa, Bổn mạng) tại public/icons/seasons/." },
      { kind: "feat", text: "Chuyển Web App Manifest (/manifest.webmanifest) sang động để tự trả icon và theme_color đúng mùa hiện hành (Android Chrome & desktop PWA tự cập nhật sau vài ngày; iOS áp dụng khi cài mới)." },
      { kind: "feat", text: "Đồng bộ tức thì favicon, apple-touch-icon, meta theme-color (kể cả khi Admin bật Xem thử mùa) và màu nền logo thương hiệu (BrandMark) ở Sidebar, Header và trang Đăng nhập." },
    ],
  },
  {
    version: "1.21.1",
    date: "2026-12-25",
    title: "Chuyển nền bản đồ Cẩm nang sang OpenStreetMap & Vệ tinh Esri (miễn phí, không cần API key)",
    changes: [
      { kind: "fix", text: "Thay tile CartoDB (bị yêu cầu API key) bằng OpenStreetMap France (miễn phí, không cần tài khoản/key) cho cả bản đồ chính và bản đồ chọn ghim mini." },
      { kind: "feat", text: "Thêm nút chuyển nhanh chế độ Đường phố / Vệ tinh (Esri World Imagery) ngay trên bản đồ Cẩm nang; chế độ tối tự phủ bộ lọc dịu mắt lên lớp đường phố mà giữ nguyên màu ghim và popup." },
    ],
  },
  {
    version: "1.21.0",
    date: "2026-12-25",
    title: "Bản đồ tương tác Cẩm nang & Giờ lễ toàn quốc, Live Floorplan và Báo hỏng Timeline",
    changes: [
      { kind: "feat", text: "Nâng cấp mục Quanh Lưu Xá có gì? thành Bản đồ tương tác Leaflet (Sáng/Tối, vòng bán kính 500m/1km/2km, đồng bộ 2 chiều bản đồ ↔ danh sách, 3 chế độ xem, dải khẩn cấp 1 chạm, quét thêm điểm quanh vùng từ OpenStreetMap, tìm địa chỉ toàn Nha Trang, vẽ tuyến đường từ Lưu Xá và tự bóc tọa độ từ link Google Maps)." },
      { kind: "feat", text: "Rà soát & đối chiếu lại toàn bộ địa điểm/giờ lễ Nha Trang từ giaophannhatrang.com & giothanhle.net: sửa địa chỉ Quán Cơm Quỳnh (126 Nguyễn Đình Chiểu), nạp tọa độ chuẩn cho 60 địa điểm và bổ sung đủ 21/21 nhà thờ Giáo hạt Nha Trang." },
      { kind: "feat", text: "Thêm Trợ lý tìm giờ Thánh lễ (gắn Lịch Phụng Vụ Việt Nam, gợi ý theo giờ rảnh + thời gian di chuyển, dòng thời gian giờ lễ) và chế độ tra cứu toàn bộ 4.192+ nhà thờ Việt Nam theo Giáo phận/Tỉnh thành (mặc định hiển thị Nha Trang)." },
      { kind: "feat", text: "Thêm tiện ích Hôm nay ăn gì / đi đâu? và nút 1 chạm xác nhận Còn mở · Giá chuẩn để cộng đoàn cùng giữ dữ liệu sống." },
      { kind: "feat", text: "Nâng cấp Sơ đồ nhà thành Live Floorplan (phủ lớp trạng thái hằng ngày, vắng/muộn tối nay, trực tuần và cảnh báo sự cố đang mở từng phòng) kèm nút báo hỏng nhanh cho phòng." },
      { kind: "feat", text: "Nâng cấp Báo hỏng & Sự cố với sơ đồ mini chọn vị trí (tự cảnh báo chống báo trùng khi khu vực đang có sự cố mở), thanh tiến độ 4 chặng và dòng thời gian xử lý trực quan." },
    ],
  },
  {
    version: "1.20.0",
    date: "2026-12-24",
    title: "Tối ưu hiệu năng đợt 2: Thu chi, Bếp & Cơm, Phụng vụ và Báo cáo",
    changes: [
      { kind: "improve", text: "Mở rộng bộ đệm ngữ cảnh RLS cục bộ theo giao dịch (app._roles) cho app.has_any_permission và app.has_role — tăng tốc ~45–72× khi kiểm tra quyền và vai trò." },
      { kind: "improve", text: "Thêm hàm app.fn_finance_monthly_series quét sổ cái 1 lần thay cho 6 lời gọi fn_finance_summary lặp theo tháng trên biểu đồ Thu chi (giảm ~11× số trang bộ nhớ đọc)." },
      { kind: "improve", text: "Gộp truy vấn tuần Bếp & Cơm (getMealsWeek) từ 7 vòng DB tuần tự xuống còn 2 vòng gộp theo lô bằng batch()." },
      { kind: "improve", text: "Loại bỏ các vòng Promise.all(tx.query) tuần tự ngầm trên 1 kết nối ở 11 module (Báo cáo thành viên, Báo cáo hoạt động, Lịch phụng vụ, Sách Bài Đọc, Thông báo, Trực vệ sinh, Sự kiện định kỳ, Cựu thành viên, Wrapped, Cơ sở vật chất, Nhập thành viên) bằng batch()." },
      { kind: "improve", text: "Thay SELECT count(*) FROM liturgy_lectionary bằng EXISTS trên lịch phụng vụ (nhanh hơn ~440×, giảm từ 42 xuống 2 trang bộ nhớ)." },
    ],
  },
  {
    version: "1.19.0",
    date: "2026-12-24",
    title: "Tối ưu toàn hệ thống cho 100 người dùng đồng thời",
    changes: [
      { kind: "fix", text: "Cho phép Admin xem toàn bộ bảng điểm (gồm cả bản nháp/bị trả lại, không phụ thuộc công tắc đồng ý chia sẻ) và xác minh, trả lại hoặc mở lại bảng điểm của thành viên; sửa app.is_self không trả NULL cho tài khoản không có hồ sơ thành viên." },
      { kind: "improve", text: "Thêm bộ đệm ngữ cảnh RLS cục bộ theo giao dịch (app.fn_init_tx_context) giúp giảm ~690× chi phí kiểm tra quyền (has_permission), ~23× truy vấn thông báo chưa đọc và ~14× truy vấn storage_files." },
      { kind: "improve", text: "Tối ưu danh bạ thành viên (/api/v1/members) bằng hàm gộp theo lô app.fn_directory_member_meta thay vì gọi hàm SQL theo từng dòng, đồng thời sửa 3 RLS policy còn thiếu InitPlan." },
      { kind: "improve", text: "Thêm bộ đệm TTL gộp lời gọi đồng thời trên máy chủ cho /api/v1/lookups (5 phút), /api/v1/wrapped/config (60s), cấu hình phân hệ /api/v1/ui/modules (30s) và kéo dài cache phiên hợp lệ lên 60s." },
      { kind: "improve", text: "Giảm tần suất polling và tải lại nền ở giao diện (thông báo chưa đọc, hộp việc cần xử lý, trạng thái hằng ngày, phân hệ & AI) để giảm đáng kể lượng request khi đông người dùng." },
    ],
  },
  {
    version: "1.18.1",
    date: "2026-12-22",
    title: "Tối ưu hiệu năng Học tập, kết nối CSDL & chống bão tải lại",
    changes: [
      { kind: "improve", text: "Tối ưu truy vấn danh sách bảng điểm (/api/v1/academic/records) bằng cách tách các truy vấn phụ khỏi câu JOIN nhiều bảng có RLS, giảm mạnh tải CPU trên CSDL." },
      { kind: "improve", text: "Gom tra cứu/tạo môn học và lưu điểm theo lô thay vì chạy tuần tự từng môn, rút ngắn thời gian lưu và nhập bảng điểm." },
      { kind: "fix", text: "Nâng giới hạn pool kết nối trên Vercel (3 → 5), dùng waitUntil cho COMMIT nền của giao dịch chỉ đọc và thêm cấu hình SWR toàn cục để giãn tải lại khi chuyển tab & tránh bão retry khi máy chủ bận." },
    ],
  },
  {
    version: "1.18.0",
    date: "2026-12-21",
    title: "Định dạng thông báo (Markdown, liên kết, trình soạn & sửa thông báo)",
    changes: [
      { kind: "feat", text: "Thêm trình soạn thảo có thanh công cụ định dạng (tiêu đề, đậm, nghiêng, mã/phím tắt, chèn liên kết, danh sách, khung lưu ý, đường kẻ ngang), phím tắt Ctrl+B/I/K và tab Xem trước khi đăng hoặc sửa thông báo." },
      { kind: "feat", text: "Thêm API và nút Sửa thông báo (người đăng hoặc người có quyền ghim) trực tiếp trên trang Thông Báo." },
      { kind: "improve", text: "Hiển thị thông báo theo chuẩn Markdown an toàn, tự động nhận diện đường dẫn, hỗ trợ danh sách nhiều cấp, đồng thời rút gọn sạch ký tự Markdown ở bản xem trước danh sách và khi gửi Zalo (giữ nguyên URL)." },
    ],
  },
  {
    version: "1.17.1",
    date: "2026-12-20",
    title: "Rà soát & cập nhật địa điểm uy tín quanh Lưu Xá",
    changes: [
      { kind: "fix", text: "Xóa các địa điểm đã đóng vĩnh viễn / không còn xác minh được hoặc quá chung chung (Song Huy Gym, Cơm bình dân Cô Hương, mục sửa xe/photo mơ hồ) và sửa lại địa chỉ chính xác của Gym Phong Vũ (19 Hòn Chồng)." },
      { kind: "feat", text: "Bổ sung 16 địa điểm đang hoạt động (tham khảo diễn đàn NhaTrangClub & review sinh viên ĐH Nha Trang): 2 nhà thờ (Thánh Gia, Khiết Tâm), quán cà phê học bài & ăn vặt sinh viên (Nora Coffee, Nướng Ngói SUBO, BOOM, KHỂNH 42, Alo Tea), 3 tiệm sửa xe uy tín (Tâm Moto, HEAD Huy Tân, HEAD Thuận Phát), 6 phòng gym/cầu lông/pickleball (K Gym, Queen Sport, Khánh Việt, Pickleball Điện Biên Phủ/Banuri/TT2D)." },
    ],
  },
  {
    version: "1.17.0",
    date: "2026-12-20",
    title: "Cẩm Nang & Wi-Fi ra thanh bên, nạp giờ lễ Nha Trang & 42 địa điểm quanh Lưu Xá",
    changes: [
      { kind: "feat", text: "Đưa mục Cẩm Nang & Wi-Fi (/cam-nang) lên thanh bên chính ngay dưới Góc Sinh Hoạt để anh em dễ thấy (tách khỏi menu Cài đặt)." },
      { kind: "feat", text: "Nạp sẵn 42 địa điểm thực tế quanh Lưu Xá Phanxicô (Bắc Nha Trang / Hòn Chồng / ĐH Nha Trang) đủ cả 8 danh mục: 12 nhà thờ kèm giờ lễ chi tiết, quán ăn sinh viên, photocopy, sửa xe, nhà thuốc/bệnh viện, chợ/siêu thị, thể thao và ATM/tiện ích." },
      { kind: "improve", text: "Mọi thành viên đều có thể bấm Sửa để cùng cập nhật giờ lễ, giá cả, ghi chú (chỉ tác giả / Admin mới xóa được). Nới giới hạn ghi chú giờ lễ lên 260 ký tự và thêm nút mở Vị trí Lưu Xá trên Google Maps." },
    ],
  },
  {
    version: "1.16.2",
    date: "2026-12-19",
    title: "Hướng dẫn trực quan 4 bước tải & nhập bảng điểm NTU",
    changes: [
      { kind: "feat", text: "Thêm bộ hướng dẫn trực quan 4 bước kèm ảnh minh họa phóng to (cách mở cổng điểm NTU, nhấn Ctrl + S, chọn Webpage HTML Only và tải file lên Lưu Xá)." },
      { kind: "improve", text: "Tích hợp tab Hướng dẫn tải file NTU ngay trong hộp thoại Nhập bảng điểm và khung hướng dẫn thu gọn trên trang /hoc-tap." },
    ],
  },
  {
    version: "1.16.1",
    date: "2026-12-19",
    title: "Sửa lỗi tính GPA tích lũy khi nhập bảng điểm",
    changes: [
      { kind: "fix", text: "Sửa lỗi thiếu cột s.starts_on trong GROUP BY của hàm app.fn_recompute_gpa() gây lỗi hệ thống (42803) khi thêm môn hoặc nhập bảng điểm hàng loạt." },
      { kind: "improve", text: "Bổ sung ghi log máy chủ cho từng học kỳ bị lỗi trong API nhập bảng điểm hàng loạt." },
    ],
  },
  {
    version: "1.16.0",
    date: "2026-12-19",
    title: "Lưu Xá Wrapped v3 (Toàn màn hình & Ảnh kỷ niệm) + Học tập v3 & Nhập bảng điểm NTU",
    changes: [
      { kind: "feat", text: "Lưu Xá Wrapped v3: mở rộng dữ liệu hành trình gắn bó, chuỗi ngày đi lễ, vai trò phụng vụ, chiến hữu trực nhật, người giữ cửa, Thiên Thần Hộ Mệnh, săn báu vật 3D, bảo trì, video/ảnh kỷ niệm, địa điểm yêu thích và biểu đồ hoạt động 12 tháng." },
      { kind: "feat", text: "Trình chiếu Wrapped toàn màn hình tự chạy (Cinema Mode) với thanh tiến trình mượt, chạm/vuốt chuyển trang, giữ để tạm dừng, tốc độ 1x/1.5x, tự bỏ qua trang trống, pháo giấy chúc mừng và xuất ảnh Story 9:16." },
      { kind: "feat", text: "Học tập v3: bổ sung năm học lịch sử 2020–2027, trường ĐH Nha Trang (NTU) cùng thang điểm 11 bậc A/A-/B+/..., hỗ trợ môn Miễn/Đạt/Không đạt, môn điều kiện (GDTC/GDQP), điểm thi lần 2 và khử trùng môn học lại khi tính GPA tích lũy." },
      { kind: "feat", text: "Nhập nhanh bảng điểm hàng loạt từ file HTML cổng sinh viên NTU hoặc dán bảng Excel ngay trên trình duyệt, kèm chế độ nhập nhanh cuối kỳ và gợi ý môn học theo mã/tên." },
      { kind: "improve", text: "Ẩn danh hóa nghiêm ngặt dữ liệu gửi AI trong Wrapped (loại bỏ tên đồng đội, người để cửa và nội dung trạng thái cá nhân)." },
    ],
  },
  {
    version: "1.15.0",
    date: "2026-12-19",
    title: "Tích hợp Cloudflare AI Gateway, R2, Turnstile mở rộng và Worker giám sát",
    changes: [
      { kind: "feat", text: "Hỗ trợ Cloudflare R2 (API S3 SigV4 thuần Node, không thêm gói ngoài): tệp tải lên mới có thể lưu vào R2 (10 GB miễn phí, 0đ egress) kèm Presigned URL chuyển hướng 302 để trình duyệt tải thẳng, tự lùi về Supabase Storage cho tệp cũ; thêm đo dung lượng R2 ở Quản trị → Dung lượng." },
      { kind: "feat", text: "Hỗ trợ định tuyến Groq / Cloudflare Workers AI / Gemini qua Cloudflare AI Gateway (CLOUDFLARE_AI_GATEWAY_ID) để lưu đệm phản hồi lặp và theo dõi lỗi; gửi kèm cf-aig-collect-log-payload: false để không lưu nội dung prompt." },
      { kind: "feat", text: "Hỗ trợ CDN cho tài nguyên tĩnh Tour 3D (/tour3d/models, /tour3d/textures) qua biến NEXT_PUBLIC_ASSET_CDN_URL và script scripts/r2/upload-tour3d.mjs." },
      { kind: "improve", text: "Tách component TurnstileWidget dùng chung (tự nạp script một lần, tự đặt lại mã sau khi lỗi), khóa kiểm tra action + hostname phía máy chủ và mở rộng bảo vệ sang tab Đăng ký (/dang-nhap) và /quen-mat-khau." },
      { kind: "ops", text: "Thêm Cloudflare Worker giám sát luu-xa-health-monitor (ops/cf-monitor-worker/, cron 15 phút kiểm tra /api/health & ?deep=1), bước đồng bộ sao lưu tùy chọn lên R2 (ops/backup-repo/scripts/r2-upload.mjs), hỗ trợ TRUST_CLOUDFLARE_IP=1 khi bật Proxy và bổ sung cờ trạng thái Cloudflare trong Quản trị → Hệ thống." },
    ],
  },
  {
    version: "1.14.3",
    date: "2026-12-19",
    title: "Bỏ bảng Khoảnh khắc Lưu Xá vướng cửa trong Tham quan 3D",
    changes: [
      { kind: "fix", text: "Gỡ bỏ bảng ảnh “Khoảnh khắc Lưu Xá” đặt ngay lối cửa ở Sảnh chung Tầng 1 trong Tham quan 3D để không gian thông thoáng, không chắn cửa đi." },
    ],
  },
  {
    version: "1.14.2",
    date: "2026-12-19",
    title: "Sửa mô hình Tham quan 3D, tối ưu điện thoại dọc/ngang, cảm ứng zoom và mặt tiền trước cổng",
    changes: [
      { kind: "fix", text: "Sửa lỗi texture image/unknown trong standing_desk.glb để hiển thị đúng bàn đứng 2 màn hình và tránh dispose nhầm bộ nhớ GLTF dùng chung." },
      { kind: "improve", text: "Thay máy tính bàn đơn trên bàn học bằng laptop mở hiện đại kèm chuột không dây, và đưa sơ đồ 2D thu gọn lên góc trên bên trái." },
      { kind: "improve", text: "Nâng cấp trò chơi săn ngôi sao mùa (hình ngôi sao 5 cánh 3D kèm cột sáng, tự nhặt khi đi gần, modal giải thích rõ vị trí)." },
      { kind: "fix", text: "Tối ưu góc nhìn màn hình dọc (tự mở rộng FOV), thanh điều khiển gọn 1 hàng trên màn hình ngang, chống nhạy nhầm pinch-zoom và cho đi dạo ra mặt đường trước cổng." },
      { kind: "feat", text: "Dựng lại mặt tiền đường trước cổng theo ảnh thực tế (cổng xám sáng có ổ khóa đồng, dây leo, nhà hồng đối diện, SNUS2GO, Quán 3 Chị Em, Quán Ốc 38, Cơm Hiền, dây điện trên cao)." },
    ],
  },
  {
    version: "1.14.1",
    date: "2026-12-19",
    title: "Công tắc Admin bật/tắt Lưu Xá Wrapped cuối năm, thanh nổi bật Trang chủ và thông báo cả nhà",
    changes: [
      { kind: "feat", text: "Thêm công tắc bật/tắt Lưu Xá Wrapped cuối năm tại Quản trị → Phân hệ (chỉ Admin thay đổi, mặc định ẩn trong năm; Admin vẫn xem trước được)." },
      { kind: "feat", text: "Khi Admin bật Wrapped: hiện thanh banner nổi bật ở đầu Trang chủ, mở tab Lưu Xá Wrapped trong Góc Sinh Hoạt & CommandPalette, và tùy chọn gửi thông báo (App + Web Push, kèm nhóm Zalo) mời anh em cùng xem lại 1 năm qua." },
    ],
  },
  {
    version: "1.14.0",
    date: "2026-12-19",
    title: "Tối ưu nhập điểm QT/GK/CK, Lưu Xá Wrapped v2 (kèm AI & tài chính) và check-in đi lễ nhanh",
    changes: [
      { kind: "improve", text: "Điền Kết Quả Điểm Số linh hoạt: không bắt buộc ảnh minh chứng (thêm ô tích 'Không có hình ảnh minh chứng'), tách 3 cột QT, GK, Cuối kỳ kèm % trọng số riêng từng môn và tự tính tổng kết xem trước." },
      { kind: "feat", text: "Lưu Xá Wrapped v2: tách 2 chế độ Hành trình của tôi (8 slide: đi lễ, chuyên cần, trực nhật, quỹ & ủng hộ, học tập, kỷ luật & gắn kết, so sánh ẩn danh mặt bằng nhà, danh hiệu năm) và Toàn cảnh Lưu Xá (7 slide kèm thu–chi 12 tháng & top khoản chi), bỏ suất cơm và bổ sung AI phân tích sâu (community.wrapped_insight, mặc định tắt)." },
      { kind: "improve", text: "Check-in đi lễ: bỏ bắt buộc ảnh minh chứng (EVD) trên mọi ngày lễ, tự động nhắc ~9h sáng Chúa Nhật / Lễ trọng (in-app, Web Push & nhóm Zalo), thêm nút nhắc tay và quyền check-in bù các tuần trước cho Admin và Trưởng nhà." },
    ],
  },
  {
    version: "1.13.0",
    date: "2026-12-18",
    title: "Nâng cấp trải nghiệm cộng đoàn: Cẩm nang & Wi-Fi, Trạng thái, Sinh nhật, Cố vấn, Hái lộc, Góc Sinh Hoạt & 3D tương tác",
    changes: [
      { kind: "feat", text: "Cẩm nang Quanh Lưu Xá & QR Wi-Fi (/cam-nang): quét mã QR tự kết nối Wi-Fi các tầng và bản đồ nhà thờ, quán ăn, sửa xe, photo, nhà thuốc quanh lưu xá." },
      { kind: "feat", text: "Trạng thái nhanh trong ngày ('Hôm nay tôi đang…') trên Tổng quan, Danh bạ, Sơ đồ nhà và phòng 3D, tự hết hạn sau vài giờ." },
      { kind: "feat", text: "Thiệp chúc mừng Sinh nhật & Lễ Bổn mạng (gắn trên Tổng quan và Góc Sinh Hoạt), hỗ trợ gửi lời chúc, pháo giấy và tải Thiệp Kỷ Niệm PNG." },
      { kind: "feat", text: "Mạng lưới Cố vấn Cựu thành viên (Mentor, Review CV) và bảng tin Cơ hội Thực tập & Việc làm." },
      { kind: "feat", text: "Hái Lộc Lời Chúa (lật thẻ 3D + tải ảnh Story 9:16), Chuỗi Mân Côi tương tác, 5 phút Xét mình cuối ngày và Mục tiêu thiêng liêng cộng đoàn." },
      { kind: "feat", text: "Góc Sinh Hoạt (/goc-vui): Vòng quay may mắn & chia đội, Bốc thăm Thiên Thần Hộ Mệnh (nhắn tin ẩn danh 2 chiều), Đố vui cuối tuần (kèm gợi ý AI) và Lưu Xá Wrapped." },
      { kind: "improve", text: "Tham quan 3D thành sân chơi tương tác (vuốt ve / cho xương 2 chú chó, săn 6 vật phẩm mùa, Bảng Khoảnh Khắc Tầng 1) và thêm chế độ đồ họa Tự động / Nhẹ pin / Đẹp cho điện thoại." },
      { kind: "improve", text: "Nâng cấp UI/UX & PWA: thông báo Sonner, ngăn kéo Vaul trên điện thoại, số nhảy mượt NumberFlow, pháo giấy canvas-confetti, App Badging, cache tài sản tĩnh trong sw.js và Checklist vận hành/bảo mật (công tắc CSP_ENFORCE) ở Quản trị → Hệ thống." },
      { kind: "ops", text: "Migration 1063–1067: các bảng Wi-Fi, Cẩm nang, Trạng thái ngày, Thiệp chúc mừng, Cơ hội Cựu thành viên, Nhật ký thiêng liêng, Thiên Thần Hộ Mệnh, Đố vui, Sân chơi 3D & Lưu Xá Wrapped kèm RLS đầy đủ." },
    ],
  },
  {
    version: "1.12.0",
    date: "2026-12-18",
    title: "Nâng cấp Tham quan 3D: mô hình Poly Pizza, dẫn đường & chỉnh sửa bố cục",
    changes: [
      { kind: "feat", text: "Tích hợp chế độ Tự động tham quan toàn nhà (Guided Tour) có phụ đề từng điểm dừng và thẻ xem danh sách anh em theo từng phòng trực tiếp từ CSDL khi bấm vào giường." },
      { kind: "feat", text: "Đưa tùy chọn bật/tắt Hang đá Giáng sinh vào cấu hình Quản trị (org.tour_3d_show_grotto) áp dụng đồng bộ cho cả trang nội bộ và trang công khai." },
      { kind: "improve", text: "Nâng cấp cây cối sân vườn (cây xoài, cau cảnh, dừa, bụi chuối nhiều cây), xe máy và bàn học đen dùng mô hình 3D .glb từ Poly Pizza; bổ sung thêm Bàn đứng 2 màn hình và Bàn tròn nhỏ trong công cụ Sắp xếp nội thất." },
      { kind: "improve", text: "Tinh chỉnh sân trước & sân trái sát thực tế hơn (mở thông lối sân trái ra sân sau, rào B40 sắt xám, bỏ cửa sổ sảnh nguyện T2, kéo dài giàn/sào phơi đồ, hỗ trợ phóng to/thu nhỏ và chỉnh sửa nội thất gọn gàng trên điện thoại)." },
      { kind: "ops", text: "Migration 1062: thêm khóa org.tour_3d_show_grotto, mở rộng app.fn_tour_3d_board() trả danh sách thành viên theo phòng và sửa kiểm tra hợp lệ cho standing_desk, round_table, clothes_rack." },
    ],
  },
  {
    version: "1.11.2",
    date: "2026-12-18",
    title: "Quảng bá Tham quan 3D lần đầu & tối ưu thanh công cụ trên điện thoại",
    changes: [
      { kind: "feat", text: "Hiển thị thông báo giới thiệu tính năng Tham quan Lưu xá 3D ở lần đầu mở app (kèm nút Khám phá ngay cho thành viên và trang công khai nếu được bật)." },
      { kind: "improve", text: "Thêm nút Thu gọn / Công cụ cho thanh điều hướng 3D và tự thu gọn khi phóng to toàn màn hình trên điện thoại để giải phóng không gian quan sát." },
      { kind: "fix", text: "Sắp xếp lại bộ chọn lớp tầng (Cắt mái / Chỉ Tầng 1 / Cả mái nhà) ở góc nhìn Tổng quan vào luồng dọc bên dưới thanh công cụ để không đè lên các nút bên phải." },
    ],
  },
  {
    version: "1.11.1",
    date: "2026-12-18",
    title: "Hỗ trợ phóng to toàn màn hình 3D trên iPhone & điện thoại",
    changes: [
      { kind: "fix", text: "Sửa nút phóng to toàn màn hình trên trang Tham quan Lưu xá 3D cho iPhone / iOS Safari và trình duyệt điện thoại (bổ sung chế độ toàn màn hình khung nhìn 100dvh, khóa cuộn nền, tự co giãn khung WebGL khi xoay màn hình và né vùng tai thỏ / thanh Home)." },
    ],
  },
  {
    version: "1.11.0",
    date: "2026-12-17",
    title: "Tham quan Lưu xá 3D tương tác",
    changes: [
      { kind: "feat", text: "Trang Tham quan Lưu xá 3D nội bộ (/tham-quan) và tùy chọn công khai (/tham-quan-nha, bật/tắt tại Quản trị → Phân hệ, mặc định chỉ nội bộ)." },
      { kind: "feat", text: "Mô hình 3D bám sát khuôn viên thực tế: cổng kéo có bảng nhắc không để xe, dốc gạch con sâu, sân vườn cây xoài, hang đá Giáng sinh, nhà xe, 2 tầng phòng ở, cầu thang 2 khúc chữ L, nhà vệ sinh vòi sen đơn và phòng giặt thau cùng 2 chú chó sân trước biết đi tuần và sủa." },
      { kind: "feat", text: "Bảng đọc kinh Tầng 1 nét chữ viết tay cập nhật dữ liệu thật từ CSDL (Trưởng Nhà, Thành viên, Trực tuần, Vắng nhà) cùng Bảng mã QR anh em bấm để mở giao diện xem và quét mã từng thành viên." },
      { kind: "feat", text: "Công cụ Quản trị sắp xếp trực tiếp nội thất 3D (thêm, xóa, kéo thả, xoay giường, bàn học, tủ, quạt, đồ sảnh đọc kinh & phòng nguyện) và tùy chỉnh tên 2 chú chó sân trước." },
      { kind: "ops", text: "Migration 1058–1061: thêm cấu hình Tham quan 3D (giữ nguyên bố cục chuẩn 42 món làm mặc định), tên 2 chú chó và hàm đọc bảng đọc kinh / QR anh em." },
    ],
  },
  {
    version: "1.10.0",
    date: "2026-11-30",
    title: "Nhạc nền Giáng Sinh và Tết",
    changes: [
      { kind: "feat", text: "Nút ♪ trên thanh tiêu đề: vào mùa Giáng Sinh phát “Hang Bê-lem (Đêm Đông)”, vào Tết phát “Tết Bình An”. Mặc định KHÔNG có tiếng — chỉ phát khi bạn bấm, bấm lần nữa để tắt; nhạc tự dừng khi ẩn ứng dụng, khi sang trang đăng nhập/công khai hoặc khi bạn chọn Tắt trang trí. Các mùa khác không có nhạc; Tam Nhật Vượt Qua luôn tắt." },
      { kind: "feat", text: "Quản trị → Giao diện theo mùa: công tắc “Nút nhạc nền” riêng cho Giáng Sinh và Tết." },
    ],
  },
  {
    version: "1.9.1",
    date: "2026-11-30",
    title: "Giao diện theo mùa: nền theo mùa",
    changes: [
      { kind: "feat", text: "Nền theo mùa: vầng sáng màu mùa phủ nhẹ lên toàn ứng dụng (chỉ phủ màu, chữ và thẻ giữ nguyên độ tương phản), trang đăng nhập có nền màu mùa kèm hình minh họa ở góc, đầu các trang công khai (Tin tức, Giới thiệu, Hỏi đáp…) đổi sang gradient của mùa." },
      { kind: "feat", text: "Quản trị → Giao diện theo mùa có thêm tùy chọn “Nền theo mùa: Tắt / Nhẹ / Đậm” cho cả nhà; người dùng chọn “Tắt” ở chip mùa thì không thấy nền." },
    ],
  },
  {
    version: "1.9.0",
    date: "2026-11-29",
    title: "Giao diện theo mùa: Mùa Vọng, Giáng Sinh, Tết, Phục Sinh, Bổn mạng",
    changes: [
      { kind: "feat", text: "Ứng dụng tự đổi trang trí theo mùa phụng vụ và âm lịch — không cần nhập ngày mỗi năm: Mùa Vọng (vòng nến tự thắp theo tuần, từ 17/12 thêm dây đèn và đếm ngược), Giáng Sinh (dây đèn, sao Bêlem, tuyết + sao lấp lánh), Giao thừa Dương lịch (pháo hoa lúc 00:00), Tết (đèn lồng, hoa mai/đào), Mùa Chay, Tuần Thánh, Phục Sinh, Hiện Xuống, Tháng Hoa và ngày Bổn mạng của nhà (lấy từ Cài đặt)." },
      { kind: "feat", text: "Lời chúc theo mùa ở Tổng quan (ẩn được đến hết ngày), chip mùa phụng vụ trên thanh tiêu đề, trang trí ở trang đăng nhập và trang công khai." },
      { kind: "feat", text: "Mỗi thành viên tự chọn Đầy đủ / Tĩnh (giữ trang trí, tắt chuyển động) / Tắt — ở chip mùa hoặc Cài đặt → Hồ sơ → Giao diện. Máy bật “Giảm chuyển động” tự tắt hiệu ứng." },
      { kind: "feat", text: "Quản trị hệ thống → Giao diện theo mùa (chỉ Admin): Tự động / Thủ công / Tắt, bật-tắt và mức hiệu ứng từng mùa, lời chúc riêng, tuyết hay sao cho Giáng Sinh, dải lịch 12 tháng và “Xem thử” một ngày bất kỳ trên máy mình." },
      { kind: "improve", text: "Tam Nhật Vượt Qua (Thứ Năm 18:00 → Thứ Bảy Tuần Thánh) luôn tự tắt hiệu ứng và trang trí vui. Tết dừng trước Lễ Tro (năm 2027 Lễ Tro là mồng 5 Tết). Hiệu ứng nhẹ, tự dừng khi ẩn tab; ở trang làm việc mật độ giảm một nửa." },
    ],
  },
  {
    version: "1.8.1",
    date: "2026-10-22",
    title: "Sửa tiền điện nước: không đụng quỹ nhà, chọn STK, xác nhận không còn lỗi",
    changes: [
      { kind: "fix", text: "Tiền điện nước không còn tự trừ vào quỹ nhà (đã bỏ “Trừ quỹ ngay”) và tiền anh em đóng không được cộng vào quỹ nhà — hệ thống chỉ ghi nhận ai đã đóng. Số dư, thu chi và báo cáo của quỹ nhà không còn lẫn tiền điện nước." },
      { kind: "feat", text: "Khi nhập tiền điện nước hằng tháng có thể chọn tài khoản nhận tiền (STK): mặc định là tài khoản quỹ Lưu Xá, hoặc tài khoản của một thành viên đã khai báo (vd. người ứng tiền trả hóa đơn). Anh em bấm nộp sẽ thấy đúng STK / mã QR của kế hoạch đó." },
      { kind: "fix", text: "Thủ quỹ / Trưởng nhà / Admin xác nhận “Tôi đã đóng” được trở lại: trước đây thành viên báo chuyển khoản mà không ghi mã giao dịch thì lúc xác nhận hiện lỗi “Dữ liệu không thỏa ràng buộc nghiệp vụ”. Nay hệ thống tự ghi “xác nhận thủ công”." },
      { kind: "improve", text: "Ghi thu: tiền điện nước ghi thu riêng, không gộp chung phiếu với khoản thu khác — hộp thoại tự bỏ chọn các khoản khác loại thay vì để báo lỗi; mô tả “không vào sổ quỹ nhà” hiện ở mọi chỗ ghi thu điện nước." },
      { kind: "ops", text: "Nhật ký lỗi không còn ghi lỗi do trình duyệt trong Zalo tự chèn script vào trang đăng nhập (mã lỗi 5a4403dc, 35c9d42b) — đó không phải lỗi của ứng dụng." },
    ],
  },
  {
    version: "1.8.0",
    date: "2026-10-14",
    title: "Quỹ riêng cho chuyến đi / sự kiện và tin cậy thiết bị 30 ngày",
    changes: [
      { kind: "feat", text: "Quỹ riêng cho chuyến đi / sự kiện (Thu chi → tab Quỹ riêng): gom tiền, chi và quyết toán riêng cho một sự kiện — có cả người ngoài lưu xá — mà không động tới quỹ nhà. Mọi con số tổng của quỹ nhà (số dư, thu chi tháng, biểu đồ, báo cáo, trang minh bạch công khai) không tính quỹ riêng." },
      { kind: "feat", text: "Người phụ trách quỹ (trưởng đoàn) ghi thu, sửa danh sách tham gia, lập phiếu chi và ghi chi trong đúng quỹ của mình; phiếu chi quỹ riêng chỉ cần 1 chữ ký của Trưởng nhà / Thủ quỹ và vẫn kèm hóa đơn." },
      { kind: "feat", text: "Danh sách tham gia kèm mức phải đóng cho thành viên và người ngoài (họ tên, số điện thoại tùy chọn — chỉ người phụ trách và người quản lý thấy); thành viên có tên chỉ thấy phần của mình." },
      { kind: "feat", text: "Đóng quỹ (quyết toán): hoàn lại người đã đóng theo tỷ lệ hoặc chuyển phần dư về quỹ nhà (ghi rõ nguồn); Trưởng nhà có thể bù từ quỹ nhà khi thiếu; xuất Excel biên bản quyết toán." },
      { kind: "feat", text: "Xác thực 2 bước: ô “Tin cậy thiết bị này trong 30 ngày” ở bước nhập mã — đăng nhập lại trên đúng thiết bị đó (vẫn nhập mật khẩu) không hỏi mã nữa trong 30 ngày. Xem và thu hồi thiết bị tin cậy ở Cài đặt → Bảo mật; tự thu hồi khi đổi / đặt lại mật khẩu hoặc tắt / gỡ 2 bước; có thông báo khi thêm thiết bị tin cậy." },
      { kind: "ops", text: "Migration 1054 (quỹ riêng) và 1055 (thiết bị tin cậy): chỉ thêm bảng / hàm, không đổi dữ liệu cũ. Cập nhật Chính sách bảo mật: cookie thiết bị tin cậy và dữ liệu người ngoài tham gia quỹ riêng." },
    ],
  },
  {
    version: "1.7.0",
    date: "2026-10-14",
    title: "Trang Quản trị hệ thống riêng + phiên bản & lịch sử cập nhật",
    changes: [
      { kind: "feat", text: "Mục **Quản trị hệ thống** riêng trên thanh bên: Phân quyền, Tài khoản, Phân hệ, Tích hợp Zalo, Trợ lý AI, Dung lượng, Nhật ký hoạt động, Hệ thống. **Cài đặt** chỉ còn hồ sơ, bảo mật, thông báo của bạn và cấu hình của lưu xá (thông tin chung, danh mục, nhắc lịch)." },
      { kind: "feat", text: "Tab **Phiên bản & cập nhật**: số phiên bản đang chạy, thời điểm dựng, mã commit, môi trường và lịch sử các lần cập nhật." },
      { kind: "fix", text: "Số phiên bản hiển thị sai (từng gõ cứng \"v2.5.0\"): nay lấy từ phiên bản thật của ứng dụng; mỗi lần phát hành đều phải tăng số phiên bản." },
      { kind: "improve", text: "Tra cứu tư liệu viết bài: AI thẩm định từng tin Vatican News / Wikipedia có nói trực tiếp về đề tài không, so khớp từ khóa có dấu; nguồn tham khảo mặc định không tick, chỉ ghi nguồn bạn đã mở và đối chiếu." },
    ],
  },
  {
    version: "1.6.1",
    date: "2026-10-14",
    title: "Sửa gợi ý nguồn, chèn ảnh minh họa và chú thích ảnh AI",
    changes: [
      { kind: "fix", text: "Tra cứu Wikipedia chỉ lấy trang Công giáo, không còn ra trang đạo khác (vd. Cao Đài khi tìm \"Tòa Thánh\"); tin Vatican phải trùng đủ từ đặc trưng của đề tài." },
      { kind: "fix", text: "Ảnh minh họa chèn NGAY DƯỚI đoạn đang chọn thay vì rơi xuống cuối bài (bài xuống dòng một lần giữa các đoạn); \"AI đề xuất chỗ chèn ảnh\" cũng tách đoạn theo dòng." },
      { kind: "fix", text: "Chú thích ảnh AI gắn với nội dung bài thay vì chỉ tả ảnh, không còn bị cắt giữa chữ; nút gợi ý chú thích gửi kèm tiêu đề và đoạn văn gần ảnh." },
    ],
  },
  {
    version: "1.6.0",
    date: "2026-10-14",
    title: "AI đề xuất chỗ chèn ảnh minh họa",
    changes: [
      { kind: "feat", text: "Menu **Ảnh minh họa AI** trên thanh công cụ soạn bài: vẽ cho đoạn đang chọn, hoặc nhờ AI đọc cả bài, đề xuất 2–4 chỗ nên có ảnh để bạn tick, vẽ song song rồi chèn một lần." },
      { kind: "improve", text: "Bỏ giới hạn 6 lượt vẽ ảnh mỗi giờ (chỉ còn mức chung của cả nhà mỗi ngày)." },
      { kind: "improve", text: "Tinh chỉnh AI viết bài bớt \"lộ AI\": một ngôi kể, thông tin thiết thực lên trước, mỗi đoạn một ý; dò thêm lời chứng chung chung, cụm từ lặp, cấu trúc \"không… mà…\"." },
    ],
  },
  {
    version: "1.5.1",
    date: "2026-10-14",
    title: "Sửa lỗi tra cứu tư liệu",
    changes: [
      { kind: "fix", text: "Tra cứu trả tối đa 12 ghi chú và bản nháp nhận tới 20 ghi chú — hết lỗi \"Dữ liệu gửi cho AI không hợp lệ\"; loại trang Wikipedia lạc đề." },
    ],
  },
  {
    version: "1.5.0",
    date: "2026-10-14",
    title: "Trợ lý viết bài chân thực hơn + ảnh AI miễn phí",
    changes: [
      { kind: "feat", text: "AI viết bài dựa trên **bảng thông tin thật** (ngày, lễ phụng vụ, Bổn mạng, sự kiện sắp tới của nhà) thay vì tự suy diễn; dò ngày/giờ/số điện thoại/con số/câu trích AI tự thêm và nêu ở mục \"AI cần bạn kiểm lại\"." },
      { kind: "feat", text: "AI hỏi vài câu để bạn kể điều thật đã xảy ra; tra cứu tư liệu có nguồn (tìm kiếm Google, Vatican News, Wikipedia)." },
      { kind: "feat", text: "Tạo ảnh bìa và ảnh minh họa bằng AI (Cloudflare Workers AI, miễn phí) có nhãn \"Ảnh minh họa do AI tạo\"; AI gợi ý chú thích ảnh; chọn ảnh bìa từ Khoảnh khắc." },
      { kind: "ops", text: "Cloudflare làm văn bản dự phòng khi Groq/Gemini lỗi; thêm Turnstile chống spam cho biểu mẫu công khai; văn bản pháp lý lên 1.3 (hỏi đồng ý lại một lần)." },
    ],
  },
  {
    version: "1.4.1",
    date: "2026-10-13",
    title: "Rà soát giao diện và vận hành",
    changes: [
      { kind: "fix", text: "Rà soát bố cục điện thoại/máy tính: thanh bên chuyển ở màn hình lớn, hết tràn ngang ở nhiều trang (vd. Dung lượng)." },
      { kind: "fix", text: "Lịch sử sao lưu không còn hiện \"0 ms\"; đổi model Gemini dự phòng; sửa CI cho pnpm 11." },
    ],
  },
  {
    version: "1.4.0",
    date: "2026-10-13",
    title: "Đợt cải tiến 12/10 — vận hành, hộp việc, tài chính, riêng tư",
    changes: [
      { kind: "feat", text: "**Vận hành**: nhật ký tác vụ nền, nhật ký lỗi gộp, nhịp tim sao lưu, cảnh báo cho Admin; thu hồi quyền Data API không dùng." },
      { kind: "feat", text: "**Hộp việc cần xử lý** cho người quản lý và **Việc của tôi hôm nay** cho thành viên; thanh điều hướng dưới điện thoại; tắt thông báo theo từng loại." },
      { kind: "feat", text: "**Phụng vụ & Trực**: check-in đi lễ tự xác nhận, duyệt hàng loạt, xếp trực tự động nhiều tuần. **Sự kiện**: chuỗi lặp, tải .ics, lịch cá nhân theo mã bí mật." },
      { kind: "feat", text: "**Tài chính**: sổ cái băm nối chuỗi, kỳ kế toán, nhắc phiếu chi chưa duyệt. **Thành viên**: rời nhà có danh sách việc treo, kích hoạt lại, ủy quyền tạm thời, xuất Excel tạm trú." },
      { kind: "feat", text: "**Quyền riêng tư**: yêu cầu xem/xóa dữ liệu cá nhân, tự ẩn danh hồ sơ quá hạn. **Trang công khai**: tuyển sinh /vao-o, báo ủng hộ VietQR, minh bạch tài chính." },
      { kind: "improve", text: "Bếp & Cơm chỉ một công tắc, \"luôn ăn trừ khi báo vắng\", nhắc đăng ký cơm; kỷ luật cảnh báo tái phạm; xem tối nay ai vắng/về muộn." },
    ],
  },
  {
    version: "1.3.0",
    date: "2026-10-12",
    title: "Phiếu chi chi tiết từng món",
    changes: [
      { kind: "feat", text: "Phiếu chi ghi từng món (đi chợ nhiều món): tự tính thành tiền, tổng phiếu khớp tổng các món; báo cáo thu chi và Excel liệt kê từng món." },
      { kind: "improve", text: "Thay thành phần gốc của trình duyệt (danh sách gợi ý, ô chọn, ô ngày/giờ) bằng ô nhập/chọn dùng chung, đẹp hơn và có chế độ tối." },
    ],
  },
  {
    version: "1.2.0",
    date: "2026-10-11",
    title: "Khoảnh khắc video, hộp thoại kéo xuống, tải ảnh nhanh",
    changes: [
      { kind: "feat", text: "Khoảnh khắc: tải **video** (Cloudinary/Supabase) và album chung \"Khoảnh khắc thường ngày\"." },
      { kind: "improve", text: "Mọi hộp thoại thành tờ trượt từ đáy trên điện thoại, kéo xuống để đóng; bảo vệ khi đang tải/lưu/nhập dở; toast lớn rõ." },
      { kind: "improve", text: "Tải ảnh nhanh: thu nhỏ + nén ngay trên trình duyệt, có % tiến độ và nút hủy; trình xem ảnh dùng chung (phóng to, kéo, xoay, tải về); dán ảnh Ctrl+V vào bài viết." },
      { kind: "feat", text: "Admin theo dõi **dung lượng** CSDL/Storage/Cloudinary; sửa phiếu chi sai; xin phép nhiều loại (về quê, nghỉ Tết/hè…); danh sách nhà thờ Nha Trang khi check-in đi lễ." },
    ],
  },
  {
    version: "1.1.0",
    date: "2026-10-07",
    title: "Kỷ luật, ủng hộ quỹ, tổng kết và luật nhà chính thức",
    changes: [
      { kind: "feat", text: "**Vi phạm & kỷ luật** (Lỗi đỏ, hình phạt, theo dõi hoàn thành); **Luật nhà chính thức** của lưu xá; **Ủng hộ quỹ**; **Tổng kết thành viên** theo tháng/quý/năm (Excel/PDF)." },
      { kind: "feat", text: "Thu chi: quỹ chung duy nhất, số dư khởi đầu, ghi thu hàng loạt, điều chỉnh sổ quỹ, điện nước nhập theo mỗi người + trừ quỹ ngay." },
      { kind: "feat", text: "Xin phép có người để cửa + xin thêm giờ báo qua nhóm Zalo; điểm danh sự kiện bằng ảnh (bỏ QR); trang Góp ý; chọn Tên Thánh từ danh sách." },
      { kind: "ops", text: "Sao lưu tự động hằng ngày; Chính sách bảo mật và Điều khoản sử dụng công khai; Admin dọn dữ liệu rác; đổi email đăng nhập." },
    ],
  },
  {
    version: "1.0.0",
    date: "2026-10-06",
    title: "Phát hành chính thức — staging và production",
    changes: [
      { kind: "ops", text: "Tách môi trường staging/production (DB, khóa, Storage riêng); giám sát, CI, xác thực 2 lớp, quên mật khẩu, thông báo đẩy và cài ứng dụng (PWA), quản lý đồng ý dữ liệu." },
      { kind: "feat", text: "Trang công khai: tin tức, giới thiệu, liên hệ, hỏi đáp, thư viện, ủng hộ; trình soạn bài viết có Trợ lý AI; giao diện tối; chân trang bản quyền." },
      { kind: "feat", text: "Nhập thành viên từ Excel (24 cột), webhook ngân hàng, cựu thành viên, đơn xin phép, báo cáo; trang Hướng dẫn mới, PDF vector; nhật ký hoạt động người dùng." },
    ],
  },
  {
    version: "0.9.0",
    date: "2026-10-05",
    title: "Nền tảng đầy đủ trên PostgreSQL + Supabase",
    changes: [
      { kind: "feat", text: "Backend PostgreSQL (phân quyền theo hàng RLS) + Supabase; vai trò và phân quyền, đóng quỹ, QR thanh toán, phân hệ, tài liệu phụng vụ, danh mục học tập, thông tin chi tiết bằng AI." },
      { kind: "feat", text: "Lịch phụng vụ Công giáo, check-in đi lễ, bot Zalo gửi lịch trực/nhắc quỹ, tác vụ hằng ngày, luật nhà, trực vệ sinh theo tuần." },
    ],
  },
  {
    version: "0.1.0",
    date: "2026-10-02",
    title: "Khởi tạo dự án",
    changes: [
      { kind: "feat", text: "Khung ứng dụng Next.js: quản lý phòng ở có kiểm sức chứa, hộp thoại xác nhận và bộ ô nhập chuẩn hóa." },
    ],
  },
];
