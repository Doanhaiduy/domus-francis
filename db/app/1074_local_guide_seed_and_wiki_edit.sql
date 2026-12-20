-- =====================================================================
-- 1074 — CẨM NANG QUANH LƯU XÁ: MỞ RỘNG GIỜ LỄ, CHO PHÉP CỘNG ĐOÀN CÙNG SỬA (WIKI),
--        VÀ NẠP SẴN 42 ĐỊA ĐIỂM THỰC TẾ QUANH LƯU XÁ PHANXICÔ (12.2704229, 109.2016607).
--   • Chạy SAU 1073. Idempotent (an toàn khi chạy lại nhiều lần, không tạo trùng).
--   • Mở rộng hours_note từ 120 → 260 ký tự để ghi đầy đủ giờ lễ ngày thường & Chúa Nhật.
--   • RLS UPDATE: cho phép mọi thành viên có quyền member.read cùng chỉnh sửa/cập nhật
--     giờ lễ, giá cả, ghi chú. DELETE giữ nguyên chỉ tác giả / Admin / Moderator.
-- =====================================================================
BEGIN;

-- 1. Nới giới hạn hours_note để ghi chi tiết giờ Thánh lễ
ALTER TABLE public.local_guide_places DROP CONSTRAINT IF EXISTS ck_local_guide__hours;
ALTER TABLE public.local_guide_places
  ADD CONSTRAINT ck_local_guide__hours CHECK (hours_note IS NULL OR char_length(hours_note) <= 260);

-- 2. Cho phép mọi thành viên đã đăng nhập (member.read) cùng sửa thông tin (wiki-style)
DROP POLICY IF EXISTS local_guide_places__update ON public.local_guide_places;
CREATE POLICY local_guide_places__update ON public.local_guide_places FOR UPDATE TO luuxa_app
  USING ((SELECT app.has_permission('member.read')))
  WITH CHECK ((SELECT app.has_permission('member.read')));

-- 3. Nạp sẵn 42 địa điểm thực tế quanh Lưu Xá Phanxicô (12.2704229, 109.2016607 — Bắc Nha Trang)
INSERT INTO public.local_guide_places (
  category, name, address, distance_note, hours_note, price_note, maps_url, tips
)
SELECT v.category, v.name, v.address, v.distance_note, v.hours_note, v.price_note, v.maps_url, v.tips
FROM (VALUES
  -- ===================== NHÀ THỜ & GIỜ LỄ (12 giáo xứ) =====================
  (
    'church',
    'Giáo xứ An Tôn Vĩnh Phước (Nhà thờ Vĩnh Phước)',
    '120 Đường 2/4, phường Vĩnh Phước, Nha Trang',
    '~1,3 km · 4–5 phút xe',
    'Ngày thường: 04:30, 17:00 (hoặc 17:30 tùy mùa) · Thứ Bảy: 04:30, 17:00 · Chúa Nhật: 05:00, 08:15, 17:00',
    NULL,
    'https://www.google.com/maps/search/?api=1&query=Nha+tho+Vinh+Phuoc+120+Duong+2%2F4+Nha+Trang',
    'Nhà thờ rất gần khu vực Lưu Xá và Tháp Bà Ponagar. Lịch lễ có thể thay đổi vào các dịp lễ trọng — anh em kiểm tra lại bảng tin giáo xứ khi cần.'
  ),
  (
    'church',
    'Giáo xứ Thanh Hải',
    '33–35 Bắc Sơn, phường Vĩnh Hải, Nha Trang',
    '~1,1 km · 4 phút xe',
    'Ngày thường (T2–T7): 04:45, 18:00 (hoặc 18:15 tùy mùa) · Chúa Nhật: 05:00, 08:00, 17:00',
    NULL,
    'https://www.google.com/maps/search/?api=1&query=Nha+tho+Thanh+Hai+33+Bac+Son+Vinh+Hai+Nha+Trang',
    'Giáo xứ ngay khu vực Vĩnh Hải / gần Hòn Chồng, rất thuận tiện cho anh em đi lễ sáng và lễ chiều.'
  ),
  (
    'church',
    'Giáo xứ Ba Làng',
    '01–05 Dương Hiến Quyền, phường Vĩnh Hòa, Nha Trang',
    '~1,4 km · 5 phút xe',
    'Ngày thường: 04:45, 18:15 · Chúa Nhật: 05:00, 16:45',
    NULL,
    'https://www.google.com/maps/search/?api=1&query=12.282777,109.201754',
    'Gần khu vực Hòn Chồng – phía Bắc Nha Trang. Không gian thoáng, có lễ chiều muộn 18:15 ngày thường rất hợp lịch học.'
  ),
  (
    'church',
    'Giáo xứ Núi Sạn',
    '87–89 Nguyễn Khuyến, phường Vĩnh Hải, Nha Trang',
    '~1,8 km · 6 phút xe',
    'Ngày thường (T2–T7): 05:00, 18:00 · Chúa Nhật: 06:00, 09:00, 17:30',
    NULL,
    'https://www.google.com/maps/search/?api=1&query=Nha+tho+Nui+San+89+Nguyen+Khuyen+Vinh+Hai+Nha+Trang',
    'Gần khu chợ Vĩnh Hải, thuận tiện ghé đi chợ sau lễ sáng Chúa Nhật.'
  ),
  (
    'church',
    'Giáo xứ Ngọc Thanh',
    '230 Đường 2/4, khu vực Xóm Bóng, Nha Trang',
    '~1,6 km · 5–6 phút xe',
    'Thứ Hai – Thứ Sáu: 17:30 (hoặc 17:45) · Thứ Bảy: 16:30 · Chúa Nhật: 07:00, 16:00',
    NULL,
    'https://www.google.com/maps/search/?api=1&query=Giao+xu+Ngoc+Thanh+230+Duong+2%2F4+Nha+Trang',
    'Nằm dọc trục đường 2/4 qua khu Xóm Bóng.'
  ),
  (
    'church',
    'Giáo xứ Hòa Thuận (Nhà thờ Fatima)',
    '49 Nguyễn Bỉnh Khiêm, phường Xương Huân, Nha Trang',
    '~1,7 km · 6 phút xe',
    'Ngày thường (T2–T7): 17:30 · Chúa Nhật: 05:00, 07:00, 16:30',
    NULL,
    'https://www.google.com/maps/search/?api=1&query=12.257353,109.193463',
    'Nằm ngay qua cầu Trần Phú / khu Xương Huân, kiến trúc đẹp và yên tĩnh.'
  ),
  (
    'church',
    'Giáo xứ Ngọc Thủy',
    'Tổ 14 Ngọc Thảo, phường Ngọc Hiệp, Nha Trang',
    '~2,3 km · 8 phút xe',
    'Ngày thường: 18:00 (Thứ Bảy có lễ 04:45) · Chúa Nhật: 05:30, 16:00',
    NULL,
    'https://www.google.com/maps/search/?api=1&query=12.26378,109.182111',
    'Trên đảo Ngọc Thảo bên bờ sông Cái — cảnh quan yên bình.'
  ),
  (
    'church',
    'Nhà thờ Chánh Tòa Nha Trang (Nhà thờ Núi)',
    '01 Thái Nguyên, phường Phước Tân, Nha Trang',
    '~3,0 km · 10 phút xe',
    'Ngày thường: 04:45, 17:00 · Chúa Nhật: 05:00, 07:00, 08:30, 09:50 (tiếng Anh), 16:30, 18:30',
    NULL,
    'https://www.google.com/maps/search/?api=1&query=12.246733,109.188137',
    'Nhà thờ Chánh Tòa Giáo phận Nha Trang (khu Ngã Sáu). Có nhiều giờ lễ Chúa Nhật kể cả 18:30 tối và lễ tiếng Anh 09:50.'
  ),
  (
    'church',
    'Giáo xứ Bắc Thành',
    '38 Lê Thánh Tôn, TP. Nha Trang',
    '~3,5 km · 11 phút xe',
    'Ngày thường: 05:00, 17:00 · Chúa Nhật: 05:00, 07:00, 16:00',
    NULL,
    'https://www.google.com/maps/search/?api=1&query=Nha+tho+Bac+Thanh+38+Le+Thanh+Ton+Nha+Trang',
    'Nằm ở trung tâm thành phố, dễ kết hợp khi đi công việc hoặc sinh hoạt ở trung tâm.'
  ),
  (
    'church',
    'Giáo xứ Chợ Mới',
    '296 Lương Định Của, xã Vĩnh Ngọc, Nha Trang',
    '~4,5 km · 13 phút xe',
    'Ngày thường: 04:45, 17:45 · Chúa Nhật: 05:00, 07:00, 17:30',
    NULL,
    'https://www.google.com/maps/search/?api=1&query=Nha+tho+Cho+Moi+296+Luong+Dinh+Cua+Nha+Trang',
    'Giáo xứ lâu đời phía Tây Nha Trang, khuôn viên rộng rãi.'
  ),
  (
    'church',
    'Giáo xứ Phù Sa',
    'Thôn Xuân Ngọc, xã Vĩnh Ngọc, Nha Trang',
    '~4,2 km · 12 phút xe',
    'Ngày thường: 04:45, 17:45 (Thứ Bảy chiều 18:00) · Chúa Nhật: 05:00, 07:00',
    NULL,
    'https://www.google.com/maps/search/?api=1&query=Giao+xu+Phu+Sa+Xuan+Ngoc+Vinh+Ngoc+Nha+Trang',
    'Khu vực phía Tây sông Cái — lưu ý nên kiểm tra lại giờ lễ dịp lễ trọng.'
  ),
  (
    'church',
    'Giáo xứ Phước Hòa',
    '80 Lê Hồng Phong, TP. Nha Trang',
    '~4,8 km · 14 phút xe',
    'Ngày thường: 04:45, 17:45 · Chúa Nhật: 05:00, 07:00, 15:30, 19:00',
    NULL,
    'https://www.google.com/maps/search/?api=1&query=Nha+tho+Phuoc+Hoa+80+Le+Hong+Phong+Nha+Trang',
    'Có lễ tối Chúa Nhật lúc 19:00 — rất hữu ích nếu anh em lỡ các lễ sáng và chiều.'
  ),

  -- ===================== QUÁN ĂN SINH VIÊN (5 địa điểm) =====================
  (
    'food',
    'Cơm Tấm Phúc',
    '02B Nguyễn Đình Chiểu, phường Vĩnh Thọ, Nha Trang',
    '~300–500 m · đi bộ 5 phút',
    'Sáng – Tối (anh em cập nhật giờ cụ thể khi ghé nhé)',
    '25k – 35k',
    'https://www.google.com/maps/search/?api=1&query=Com+Tam+Phuc+02B+Nguyen+Dinh+Chieu+Nha+Trang',
    'Quán cơm tấm sườn, bì, chả, ba rọi nướng quen thuộc của sinh viên ĐH Nha Trang.'
  ),
  (
    'food',
    'Quán Cơm Quỳnh',
    '2B Nguyễn Đình Chiểu, phường Vĩnh Phước, Nha Trang',
    '~300–500 m · đi bộ 5 phút',
    'Trưa – Tối',
    '20k – 35k',
    'https://www.google.com/maps/search/?api=1&query=Quan+Com+Quynh+2B+Nguyen+Dinh+Chieu+Nha+Trang',
    'Cơm phần bình dân ngay sát khu ĐH Nha Trang, tiện ăn nhanh giữa giờ học.'
  ),
  (
    'food',
    'Cơm bình dân Cô Hương',
    '12 Nguyễn Đình Chiểu, phường Vĩnh Phước, Nha Trang',
    '~400–600 m · đi bộ 6–8 phút',
    'Trưa – Tối',
    '20k – 30k',
    'https://www.google.com/maps/search/?api=1&query=Com+binh+dan+Co+Huong+12+Nguyen+Dinh+Chieu+Nha+Trang',
    'Quán quen của nhiều thế hệ sinh viên ĐH Nha Trang, đồ ăn mặn mà, giá rất mềm.'
  ),
  (
    'food',
    'Bún cá Ninh Hòa',
    '38 Nguyễn Biểu, phường Vĩnh Hải, Nha Trang',
    '~1,3 km · 5 phút xe',
    'Sáng – Trưa (đặc sản địa phương)',
    '25k – 40k',
    'https://www.google.com/maps/search/?api=1&query=12.280888,109.195869',
    'Quán bún cá nổi tiếng khu Vĩnh Hải, đổi gió cuối tuần rất ngon.'
  ),
  (
    'food',
    'Bún Cá Năm Beo',
    'B2 Phan Bội Châu, Nha Trang',
    '~2,0 km · 7 phút xe',
    '06:00 – 21:00',
    '30k – 50k',
    'https://www.google.com/maps/search/?api=1&query=12.254174,109.192979',
    'Quán bún cá đặc sản nổi tiếng gần khu vực chợ Đầm, thích hợp đãi anh em hoặc khách.'
  ),

  -- ===================== PHOTO & IN ẤN (3 địa điểm) =====================
  (
    'print',
    'Photocopy Thời Đại',
    '11 Nguyễn Đình Chiểu, phường Vĩnh Phước, Nha Trang',
    '~400–600 m · đi bộ 6 phút',
    'Mở cửa ban ngày (cao điểm mùa thi)',
    'Giá sinh viên',
    'https://www.google.com/maps/search/?api=1&query=Photocopy+Thoi+Dai+11+Nguyen+Dinh+Chieu+Nha+Trang',
    'Chuyên in tài liệu, giáo trình, hồ sơ, bản vẽ A4–A0 ngay gần ĐH Nha Trang.'
  ),
  (
    'print',
    'Cụm tiệm Photocopy & VPP cổng ĐH Nha Trang',
    'Dọc đường Nguyễn Đình Chiểu – Đoàn Trần Nghiệp, Vĩnh Phước',
    '~300–700 m · đi bộ 5–8 phút',
    '07:00 – 20:00 (tùy tiệm)',
    'Giá sinh viên',
    'https://www.google.com/maps/search/?api=1&query=photocopy+gan+Dai+hoc+Nha+Trang+Nguyen+Dinh+Chieu',
    'Có nhiều tiệm nhận đóng sách, in màu, làm bìa cứng đồ án. Anh em ghé tiệm ưng ý thì bấm Sửa để cập nhật tên nhé.'
  ),
  (
    'print',
    'Tiệm Photocopy khu Lý Tự Trọng',
    'Đường Lý Tự Trọng, trung tâm Nha Trang',
    '~2,7 km · 9 phút xe',
    'Giờ hành chính',
    'Theo bảng giá',
    'https://www.google.com/maps/search/?api=1&query=12.247583,109.192002',
    'Dự phòng khi cần in ấn số lượng lớn hoặc khổ đặc biệt gần khu trung tâm.'
  ),

  -- ===================== SỬA XE & KỸ THUẬT (3 địa điểm) =====================
  (
    'repair',
    'Tiệm sửa xe máy dọc Đoàn Trần Nghiệp & Nguyễn Đình Chiểu',
    'Khu vực Đoàn Trần Nghiệp – Nguyễn Đình Chiểu, Vĩnh Phước',
    '~300–700 m · đi bộ 5 phút',
    'Sáng – Tối',
    'Giá sinh viên (nên hỏi trước)',
    'https://www.google.com/maps/search/?api=1&query=sua+xe+may+Doan+Tran+Nghiep+Nguyen+Dinh+Chieu+Nha+Trang',
    'Tiện vá vỏ, thay nhớt, sửa nhanh. Mẹo: ai tìm được bác thợ ruột uy tín thì bấm Sửa ghi rõ số nhà và SĐT cho cả nhà nhé!'
  ),
  (
    'repair',
    'Cứu hộ xe máy lưu động Nha Trang 24/7',
    'Hỗ trợ khu vực Hòn Chồng – Vĩnh Phước – Phạm Văn Đồng',
    'Lưu động tận nơi',
    '24/7',
    'Hỏi giá trước khi gọi',
    'https://www.google.com/maps/search/?api=1&query=cuu+ho+xe+may+24%2F7+Vinh+Phuoc+Nha+Trang',
    'Phòng khi xe thủng lốp, hết bình hoặc đứt sên ban đêm không dắt kịp về tiệm.'
  ),
  (
    'repair',
    'HEAD Honda & Bảo dưỡng xe trục đường 2 Tháng 4',
    'Trục đường 2 Tháng 4, khu vực Vĩnh Phước – Vĩnh Hải',
    '~1,5 km · 6 phút xe',
    '07:30 – 17:30',
    'Theo bảng giá hãng',
    'https://www.google.com/maps/search/?api=1&query=HEAD+Honda+Duong+2+Thang+4+Nha+Trang',
    'Nên ghé khi cần bảo dưỡng lớn, kiểm tra FI hoặc thay phụ tùng chính hãng.'
  ),

  -- ===================== Y TẾ & NHÀ THUỐC (5 địa điểm) =====================
  (
    'medical',
    'Nhà thuốc FPT Long Châu — 6A Đường 2/4',
    '6A Đường 2/4 (khu Hòn Chồng), phường Vĩnh Hải, Nha Trang',
    '~1,0 km · 4 phút xe',
    'Thường mở 06:30 – 22:00',
    'Theo giá niêm yết',
    'https://www.google.com/maps/search/?api=1&query=Nha+thuoc+FPT+Long+Chau+6A+Duong+2%2F4+Nha+Trang',
    'Gần khu Hòn Chồng / Thế Giới Di Động, dễ tìm và đầy đủ thuốc thông dụng.'
  ),
  (
    'medical',
    'Nhà thuốc FPT Long Châu — 727 Đường 2/4',
    '727 Đường 2/4 (đối diện Tháp Bà Ponagar), Vĩnh Thọ, Nha Trang',
    '~1,4 km · 5 phút xe',
    'Thường mở 06:30 – 22:00',
    'Theo giá niêm yết',
    'https://www.google.com/maps/search/?api=1&query=Nha+thuoc+FPT+Long+Chau+727+Duong+2%2F4+Nha+Trang',
    'Đối diện Tháp Bà Ponagar, tiện ghé khi đi từ trung tâm về lưu xá.'
  ),
  (
    'medical',
    'Nhà thuốc Pharmacity — Mường Thanh Viễn Triều',
    'Kios 28, tầng 1, tòa OC1A, khu Bãi Dương, Vĩnh Phước, Nha Trang',
    '~700 m · đi bộ 8 phút',
    '06:00 – 23:30 (tùy ngày)',
    'Theo giá niêm yết',
    'https://www.google.com/maps/search/?api=1&query=Pharmacity+OC1A+Muong+Thanh+Vien+Trieu+Nha+Trang',
    'Rất gần lưu xá, tiện mua thuốc cảm sốt, băng cá nhân khi tối muộn.'
  ),
  (
    'medical',
    'Trạm Y tế phường Vĩnh Phước',
    '13 Ngô Đến, phường Vĩnh Phước, Nha Trang',
    '~1,5 km · 6 phút xe',
    'Giờ hành chính (trực sơ cấp cứu)',
    'Công lập / BHYT',
    'https://www.google.com/maps/search/?api=1&query=Tram+Y+te+phuong+Vinh+Phuoc+13+Ngo+Den+Nha+Trang',
    'Sơ cấp cứu ban đầu, tiêm chủng và tư vấn y tế cơ sở.'
  ),
  (
    'medical',
    'Bệnh viện Đa khoa Khánh Hòa',
    '19 Yersin, phường Lộc Thọ, TP. Nha Trang',
    '~3,2 km · 10 phút xe',
    'Cấp cứu 24/7 · Khám giờ hành chính',
    'Công lập / BHYT',
    'https://www.google.com/maps/search/?api=1&query=Benh+vien+Da+khoa+Khanh+Hoa+19+Yersin+Nha+Trang',
    'Bệnh viện tuyến tỉnh lớn nhất Nha Trang — lưu sẵn địa chỉ phòng trường hợp khẩn cấp.'
  ),

  -- ===================== CHỢ & SIÊU THỊ (5 địa điểm) =====================
  (
    'market',
    'WinMart+ — 30 Hòn Chồng',
    '30 Hòn Chồng, phường Vĩnh Hải, Nha Trang',
    '~470 m · đi bộ 6 phút',
    '06:30 – 22:00',
    'Theo giá niêm yết',
    'https://www.google.com/maps/search/?api=1&query=12.274526,109.200614',
    'Cửa hàng tiện lợi rất gần lưu xá để mua sữa, mì, đồ ăn nhanh và nhu yếu phẩm.'
  ),
  (
    'market',
    'WinMart+ — 511 Đường 2/4',
    '511 Đường 2/4, phường Vĩnh Phước, Nha Trang',
    '~1,2 km · 4 phút xe',
    '06:30 – 22:00',
    'Theo giá niêm yết',
    'https://www.google.com/maps/search/?api=1&query=WinMart%2B+511+Duong+2%2F4+Vinh+Phuoc+Nha+Trang',
    'Nằm dọc trục đường 2/4, dễ ghé trên đường đi chợ hoặc đi lễ về.'
  ),
  (
    'market',
    'Bách hóa XANH — Đường 2 Tháng 4',
    'Trục Đường 2/4, khu vực Vĩnh Phước – Vĩnh Hải, Nha Trang',
    '~1,5–1,6 km · 5–6 phút xe',
    '06:30 – 21:30',
    'Bình dân',
    'https://www.google.com/maps/search/?api=1&query=12.261152,109.190344',
    'Mua rau củ, thịt cá, gia vị đi chợ bếp chung rất tiện, thường có khuyến mãi chiều tối.'
  ),
  (
    'market',
    'Chợ Vĩnh Thọ (Chợ Bàu)',
    'Phường Vĩnh Thọ, dưới chân đồi La San (gần Tháp Bà Ponagar)',
    '~1,1 km · 4 phút xe',
    'Họp đông nhất 05:30 – 11:00',
    'Giá chợ dân sinh',
    'https://www.google.com/maps/search/?api=1&query=Cho+Vinh+Tho+Nha+Trang',
    'Chợ dân sinh gần lưu xá nhất để mua thực phẩm tươi sống mỗi sáng.'
  ),
  (
    'market',
    'Chợ Vĩnh Hải',
    'Góc đường 2 Tháng 4 giao Nguyễn Khuyến, Vĩnh Hải, Nha Trang',
    '~1,9 km · 7 phút xe',
    '05:00 – 18:00 (đông nhất buổi sáng)',
    'Giá chợ đầu mối',
    'https://www.google.com/maps/search/?api=1&query=Cho+Vinh+Hai+Duong+2%2F4+Nguyen+Khuyen+Nha+Trang',
    'Chợ lớn nhất phía Bắc Nha Trang — nguồn hải sản tươi sống, rau củ và đồ nấu ăn số lượng lớn giá tốt.'
  ),

  -- ===================== THỂ THAO & GIẢI TRÍ (5 địa điểm) =====================
  (
    'sport',
    'Sân bóng đá nhân tạo Trường ĐH Nha Trang',
    '02 Nguyễn Đình Chiểu, phường Vĩnh Thọ, Nha Trang',
    '~300–500 m · đi bộ 5 phút',
    'Chiều – Tối (nên đặt sân trước)',
    'Theo giờ thuê sân',
    'https://www.google.com/maps/search/?api=1&query=San+bong+da+Dai+hoc+Nha+Trang+02+Nguyen+Dinh+Chieu',
    'Sân ngay gần lưu xá, cực tiện cho anh em rủ nhau đá bóng giao lưu chiều thứ Bảy.'
  ),
  (
    'sport',
    'Sân cầu lông Phương Nam',
    '43/26 Đoàn Trần Nghiệp, phường Vĩnh Phước, Nha Trang',
    '~600–800 m · 3 phút xe',
    'Sáng – Tối',
    'Theo giờ thuê sân',
    'https://www.google.com/maps/search/?api=1&query=San+cau+long+Phuong+Nam+43%2F26+Doan+Tran+Nghiep+Nha+Trang',
    'Sân cầu lông gần lưu xá nhất để anh em vận động nhẹ buổi tối.'
  ),
  (
    'sport',
    'CLB Cầu lông Phú Đức',
    '08 Phú Đức, phường Vĩnh Hải, Nha Trang',
    '~1,6 km · 6 phút xe',
    'Sáng – Tối',
    'Theo giờ thuê sân',
    'https://www.google.com/maps/search/?api=1&query=CLB+Cau+long+Phu+Duc+8+Phu+Duc+Vinh+Hai+Nha+Trang',
    'Không gian rộng, nhiều sân — hợp tổ chức giải nhỏ nội bộ lưu xá.'
  ),
  (
    'sport',
    'Gym Phong Vũ',
    '56 Hòn Chồng, khu vực Vĩnh Phước – Vĩnh Hải, Nha Trang',
    '~700 m · đi bộ 8–10 phút',
    'Sáng – Tối',
    'Gói tháng sinh viên',
    'https://www.google.com/maps/search/?api=1&query=Gym+Phong+Vu+56+Hon+Chong+Nha+Trang',
    'Phòng tập gần nhà, tiết kiệm thời gian di chuyển.'
  ),
  (
    'sport',
    'Song Huy Gym',
    '02 Đoàn Trần Nghiệp, phường Vĩnh Phước, Nha Trang',
    '~600 m · đi bộ 7 phút',
    'Sáng – Tối',
    'Gói tháng sinh viên',
    'https://www.google.com/maps/search/?api=1&query=Song+Huy+Gym+02+Doan+Tran+Nghiep+Nha+Trang',
    'Ngay đầu đường Đoàn Trần Nghiệp, tiện tập trước hoặc sau giờ học.'
  ),

  -- ===================== TIỆN ÍCH KHÁC (4 địa điểm) =====================
  (
    'other',
    'ATM Vietcombank — Trường ĐH Nha Trang',
    '02 Nguyễn Đình Chiểu, phường Vĩnh Thọ, Nha Trang',
    '~300–500 m · đi bộ 5 phút',
    '24/7',
    'Rút tiền / Chuyển khoản',
    'https://www.google.com/maps/search/?api=1&query=ATM+Vietcombank+Dai+hoc+Nha+Trang',
    'Cây ATM ngay khu vực khuôn viên ĐH Nha Trang.'
  ),
  (
    'other',
    'Vietcombank & ATM khu Vĩnh Hải',
    '58B / 108 Đường 2/4, phường Vĩnh Hải, Nha Trang',
    '~1,5 km · 5 phút xe',
    'ATM 24/7 · Quầy giờ hành chính',
    NULL,
    'https://www.google.com/maps/search/?api=1&query=Vietcombank+Vinh+Hai+Duong+2%2F4+Nha+Trang',
    'Tiện khi cần giao dịch tại quầy gần chợ Vĩnh Hải.'
  ),
  (
    'other',
    'BIDV PGD Vĩnh Hải & ATM',
    '24B1 Đường 2/4, phường Vĩnh Hải, Nha Trang',
    '~1,6 km · 6 phút xe',
    'ATM 24/7 · Quầy giờ hành chính',
    NULL,
    'https://www.google.com/maps/search/?api=1&query=BIDV+PGD+Vinh+Hai+24B1+Duong+2%2F4+Nha+Trang',
    'Phòng giao dịch và ATM BIDV gần khu vực Bắc Vĩnh Hải.'
  ),
  (
    'other',
    'Danh thắng & Bãi biển Hòn Chồng',
    'Đường Phạm Văn Đồng, Bắc Nha Trang',
    '~400–600 m · đi bộ 5–7 phút',
    'Mở cửa cả ngày',
    'Dạo biển miễn phí',
    'https://www.google.com/maps/search/?api=1&query=Hon+Chong+Pham+Van+Dong+Nha+Trang',
    'Điểm hóng gió biển, chạy bộ sáng sớm hoặc sinh hoạt dã ngoại cực gần lưu xá!'
  )
) AS v(category, name, address, distance_note, hours_note, price_note, maps_url, tips)
WHERE NOT EXISTS (
  SELECT 1 FROM public.local_guide_places p
   WHERE lower(btrim(p.name)) = lower(btrim(v.name))
);

COMMIT;
