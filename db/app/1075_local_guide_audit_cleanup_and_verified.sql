-- =====================================================================
-- 1075 — CẨM NANG QUANH LƯU XÁ: RÀ SOÁT, XÓA ĐỊA ĐIỂM ĐÓNG CỬA / MƠ HỒ,
--        SỬA ĐỊA CHỈ & BỔ SUNG 16 ĐỊA ĐIỂM UY TÍN ĐANG HOẠT ĐỘNG (2025–2026)
--        TỪ DIỄN ĐÀN / REVIEW SINH VIÊN ĐH NHA TRANG & NHATRANGCLUB.
--   • Chạy SAU 1074. Idempotent.
-- =====================================================================
BEGIN;

-- 1. Xóa các địa điểm đã đóng vĩnh viễn / không còn xác minh được / mô tả quá chung chung
DELETE FROM public.local_guide_places
 WHERE name IN (
   'Song Huy Gym',
   'Cơm bình dân Cô Hương',
   'Tiệm Photocopy khu Lý Tự Trọng',
   'HEAD Honda & Bảo dưỡng xe trục đường 2 Tháng 4',
   'Tiệm sửa xe máy dọc Đoàn Trần Nghiệp & Nguyễn Đình Chiểu'
 );

-- 2. Sửa lại địa chỉ & link Maps chính xác của Gym Phong Vũ (đang mở cửa)
UPDATE public.local_guide_places
   SET address  = '19 Hòn Chồng, khu vực Vĩnh Phước – Bắc Nha Trang',
       maps_url = 'https://www.google.com/maps/search/?api=1&query=Gym+Phong+Vu+19+Hon+Chong+Nha+Trang',
       tips     = 'Phòng tập gần nhà, tiết kiệm thời gian di chuyển. Nên ghé xem trực tiếp giá vé tháng mới nhất.'
 WHERE name = 'Gym Phong Vũ';

-- 3. Bổ sung 16 địa điểm uy tín, đang hoạt động (tham khảo diễn đàn NhaTrangClub & review SV ĐH Nha Trang)
INSERT INTO public.local_guide_places (
  category, name, address, distance_note, hours_note, price_note, maps_url, tips
)
SELECT v.category, v.name, v.address, v.distance_note, v.hours_note, v.price_note, v.maps_url, v.tips
FROM (VALUES
  -- ===================== NHÀ THỜ & GIỜ LỄ (+2) =====================
  (
    'church',
    'Giáo xứ Thánh Gia',
    '10 Võ Thị Sáu, phường Vĩnh Trường, Nha Trang',
    '~6,0 km · 15 phút xe',
    'Ngày thường: 05:00, 17:30 · Thứ Bảy: 17:30 (thay Chúa Nhật) · Chúa Nhật: 05:30, 07:30, 17:30',
    NULL,
    'https://www.google.com/maps/search/?api=1&query=Nha+tho+Thanh+Gia+10+Vo+Thi+Sau+Nha+Trang',
    'Khu vực phía Nam Nha Trang (gần cảng Cầu Đá), có lễ chiều Thứ Bảy thay Chúa Nhật.'
  ),
  (
    'church',
    'Giáo xứ Khiết Tâm',
    '17/41 Hoàng Diệu, TP. Nha Trang',
    '~5,2 km · 14 phút xe',
    'Ngày thường: 17:30 · Thứ Bảy: 17:00 · Chúa Nhật: 05:00, 07:30, 17:00',
    NULL,
    'https://www.google.com/maps/search/?api=1&query=Nha+tho+Khiet+Tam+17%2F41+Hoang+Dieu+Nha+Trang',
    'Nằm trong hẻm yên tĩnh đường Hoàng Diệu. Lịch lễ có thể thay đổi dịp lễ trọng.'
  ),

  -- ===================== QUÁN ĂN & CÀ PHÊ HỌC BÀI (+5) =====================
  (
    'food',
    'Nora Coffee Roastery (Học bài yên tĩnh)',
    '85 Đoàn Trần Nghiệp, phường Vĩnh Phước, Nha Trang',
    '~500 m · đi bộ 6 phút',
    '07:00 – 22:00',
    '15k – 35k',
    'https://www.google.com/maps/search/?api=1&query=Nora+Coffee+Roastery+85+Doan+Tran+Nghiep+Nha+Trang',
    'Sân vườn xanh mát, yên tĩnh — rất hợp ngồi học bài, chạy deadline hoặc học nhóm gần ĐH Nha Trang.'
  ),
  (
    'food',
    'Nướng Ngói SUBO',
    'Khu Chung cư Vĩnh Phước / Đường 2/4 (đối diện công viên Hòn Chồng)',
    '~1,1 km · 4 phút xe',
    'Chiều – Tối',
    'Bình dân sinh viên',
    'https://www.google.com/maps/search/?api=1&query=Nuong+Ngoi+SUBO+Vinh+Phuoc+Nha+Trang',
    'Quán nướng ngói và lẩu Thái rất đông sinh viên dịp cuối tuần — đi sớm để có chỗ ngồi thoáng.'
  ),
  (
    'food',
    'BOOM Bánh Tráng',
    '87 Nguyễn Đình Chiểu (dốc ĐH Nha Trang), Vĩnh Thọ, Nha Trang',
    '~450 m · đi bộ 5 phút',
    '14:00 – 21:30',
    '15k – 25k',
    'https://www.google.com/maps/search/?api=1&query=BOOM+Banh+Trang+87+Nguyen+Dinh+Chieu+Nha+Trang',
    'Tọa độ ăn vặt ruột của sinh viên ĐH Nha Trang: bánh tráng trộn, bánh tráng cuốn bơ, trà tắc.'
  ),
  (
    'food',
    'KHỂNH 42 (Ăn vặt cạnh Napoleon)',
    '42/1 Nguyễn Đình Chiểu (cạnh chung cư Napoleon), Nha Trang',
    '~450 m · đi bộ 5 phút',
    'Chiều – Tối (khoảng 14:00 – 22:00)',
    '15k – 35k',
    'https://www.google.com/maps/search/?api=1&query=42%2F1+Nguyen+Dinh+Chieu+Nha+Trang',
    'Chuyên gà rán sốt Thái, khoai tây chiên, xúc xích phô mai — hợp lai rai cùng anh em.'
  ),
  (
    'food',
    'Alo Tea (Trà sữa & học nhóm)',
    '66 Nguyễn Đình Chiểu (gần ĐH Nha Trang), Nha Trang',
    '~500 m · đi bộ 6 phút',
    '07:30 – 22:00',
    '15k – 35k',
    'https://www.google.com/maps/search/?api=1&query=Alo+Tea+66+Nguyen+Dinh+Chieu+Nha+Trang',
    'Không gian trẻ trung, ấm cúng để trò chuyện hoặc học nhóm nhẹ nhàng sau giờ lên lớp.'
  ),

  -- ===================== SỬA XE UY TÍN TỪ NHATRANGCLUB (+3) =====================
  (
    'repair',
    'Tâm Moto Nha Trang (Sửa xe & bảo dưỡng)',
    '549 Đường 2/4, phường Vĩnh Phước, Nha Trang',
    '~1,3 km · 4–5 phút xe',
    'Sáng – Chiều (kiểm tra giờ nghỉ trưa)',
    'Minh bạch giá (hỏi trước)',
    'https://www.google.com/maps/search/?api=1&query=Tam+Moto+549+Duong+2%2F4+Nha+Trang',
    'Được cộng đồng NhaTrangClub đánh giá uy tín >10 năm. Chuyên xe tay ga, côn tay, nhớt nhập khẩu, lốp Michelin và lỗi Smartkey.'
  ),
  (
    'repair',
    'HEAD Honda Huy Tân',
    '1250 Đường 2/4, TP. Nha Trang',
    '~1,8 km · 6 phút xe',
    '07:30 – 17:30',
    'Theo bảng giá hãng Honda',
    'https://www.google.com/maps/search/?api=1&query=HEAD+Honda+Huy+Tan+1250+Duong+2%2F4+Nha+Trang',
    'Đại lý Honda chính hãng, phù hợp bảo dưỡng định kỳ, kiểm tra hệ thống FI và thay phụ tùng chuẩn.'
  ),
  (
    'repair',
    'HEAD Honda Thuận Phát',
    '4A Đường 2/4, Bắc Nha Trang',
    '~1,4 km · 5 phút xe',
    '07:30 – 17:30',
    'Theo bảng giá hãng Honda',
    'https://www.google.com/maps/search/?api=1&query=HEAD+Honda+Thuan+Phat+4A+Duong+2%2F4+Nha+Trang',
    'Trung tâm bảo hành & bảo dưỡng xe Honda chính hãng gần khu vực phía Bắc.'
  ),

  -- ===================== THỂ THAO: GYM, CẦU LÔNG, PICKLEBALL (+6) =====================
  (
    'sport',
    'K Gym & Yoga',
    '34 Sao Biển, phường Vĩnh Hải, Nha Trang',
    '~1,3 km · 5 phút xe',
    '05:30 – 21:00',
    'Gói tháng linh hoạt',
    'https://www.google.com/maps/search/?api=1&query=K+Gym+Yoga+34+Sao+Bien+Vinh+Hai+Nha+Trang',
    'Phòng tập sạch sẽ, đa dạng gói tập ngắn & dài hạn, được review ổn ở khu Vĩnh Hải.'
  ),
  (
    'sport',
    'CLB Thể hình Queen Sport',
    '56/6 Lương Văn Can, Tổ 21, Bắc Nha Trang',
    '~1,5 km · 5–6 phút xe',
    'Sáng – Tối',
    'Gói tháng sinh viên',
    'https://www.google.com/maps/search/?api=1&query=CLB+The+hinh+Queen+Sport+56%2F6+Luong+Van+Can+Nha+Trang',
    'Không gian rộng rãi, thoáng mát, máy móc hiện đại, nằm gần khu vực ĐH Nha Trang & chợ Vĩnh Hải.'
  ),
  (
    'sport',
    'Sân Cầu lông Khánh Việt',
    'Đường Đặng Lộ, phường Vĩnh Hải, Nha Trang',
    '~1,6 km · 6 phút xe',
    'Sáng – Tối',
    'Theo giờ thuê sân',
    'https://www.google.com/maps/search/?api=1&query=San+Cau+long+Khanh+Viet+Dang+Lo+Vinh+Hai+Nha+Trang',
    'Khoảng 4 sân thoáng mát, có khu nghỉ ngơi và bãi để xe rộng rãi.'
  ),
  (
    'sport',
    'Sân Pickleball Điện Biên Phủ',
    '260 Điện Biên Phủ, phường Vĩnh Hải, Nha Trang',
    '~1,9 km · 7 phút xe',
    'Sáng – Tối muộn',
    'Theo giờ thuê sân',
    'https://www.google.com/maps/search/?api=1&query=San+Pickleball+260+Dien+Bien+Phu+Vinh+Hai+Nha+Trang',
    'Cụm khoảng 6 sân trong nhà có mái che và đèn sáng, chơi tốt cả ngày mưa lẫn buổi tối.'
  ),
  (
    'sport',
    'Sân Pickleball Banuri',
    '199 Ngô Đến, Tháp Bà, phường Vĩnh Phước, Nha Trang',
    '~1,7 km · 6 phút xe',
    'Sáng – Tối',
    'Giá mềm cho sinh viên',
    'https://www.google.com/maps/search/?api=1&query=San+Pickleball+Banuri+199+Ngo+Den+Nha+Trang',
    'Khoảng 3 sân sạch đẹp khu Tháp Bà, giá dễ chịu để anh em rủ nhau đổi môn.'
  ),
  (
    'sport',
    'Sân Pickleball TT2D',
    '02 Lý Ông Trọng, phường Vĩnh Phước, Nha Trang',
    '~1,2 km · 4 phút xe',
    'Sáng – Tối muộn',
    'Theo giờ thuê sân',
    'https://www.google.com/maps/search/?api=1&query=San+Pickleball+TT2D+02+Ly+Ong+Trong+Vinh+Phuoc+Nha+Trang',
    'Sân sạch sẽ gần khu Vĩnh Phước, giờ mở cửa linh hoạt.'
  )
) AS v(category, name, address, distance_note, hours_note, price_note, maps_url, tips)
WHERE NOT EXISTS (
  SELECT 1 FROM public.local_guide_places p
   WHERE lower(btrim(p.name)) = lower(btrim(v.name))
);

COMMIT;
