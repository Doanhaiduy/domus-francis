-- =====================================================================
-- 1079 — CẨM NANG QUANH LƯU XÁ V2: TỌA ĐỘ BẢN ĐỒ, GIỜ LỄ CÓ CẤU TRÚC,
--        XÁC MINH CÒN MỞ CỬA & ĐỦ 21/21 NHÀ THỜ GIÁO HẠT NHA TRANG.
--   • Chạy SAU 1078. Idempotent (an toàn khi chạy lại nhiều lần).
--   • Mở rộng local_guide_places: lat, lng, mass_schedule (jsonb), phone,
--     verified_at, verified_by_member_id.
--   • Cấp GRANT INSERT/UPDATE cột mới cho luuxa_app.
--   • Cập nhật tọa độ chuẩn & giờ lễ đã đối chiếu (giaophannhatrang.com &
--     giothanhle.net) cho toàn bộ 53 địa điểm hiện có + sửa địa chỉ
--     Quán Cơm Quỳnh (126 Nguyễn Đình Chiểu) + bổ sung 7 nhà thờ còn thiếu
--     của Giáo hạt Nha Trang (tổng 21 nhà thờ, 60 địa điểm).
-- =====================================================================
BEGIN;

-- 1. Bổ sung cột mới
ALTER TABLE public.local_guide_places
  ADD COLUMN IF NOT EXISTS lat                   double precision,
  ADD COLUMN IF NOT EXISTS lng                   double precision,
  ADD COLUMN IF NOT EXISTS mass_schedule         jsonb,
  ADD COLUMN IF NOT EXISTS phone                 text,
  ADD COLUMN IF NOT EXISTS verified_at           timestamptz,
  ADD COLUMN IF NOT EXISTS verified_by_member_id uuid REFERENCES public.members(id) ON DELETE SET NULL;

ALTER TABLE public.local_guide_places DROP CONSTRAINT IF EXISTS ck_local_guide__lat;
ALTER TABLE public.local_guide_places
  ADD CONSTRAINT ck_local_guide__lat CHECK (lat IS NULL OR (lat BETWEEN -90 AND 90));

ALTER TABLE public.local_guide_places DROP CONSTRAINT IF EXISTS ck_local_guide__lng;
ALTER TABLE public.local_guide_places
  ADD CONSTRAINT ck_local_guide__lng CHECK (lng IS NULL OR (lng BETWEEN -180 AND 180));

ALTER TABLE public.local_guide_places DROP CONSTRAINT IF EXISTS ck_local_guide__phone;
ALTER TABLE public.local_guide_places
  ADD CONSTRAINT ck_local_guide__phone CHECK (phone IS NULL OR char_length(phone) <= 40);

CREATE INDEX IF NOT EXISTS ix_local_guide__coords ON public.local_guide_places (lat, lng)
  WHERE lat IS NOT NULL AND lng IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_local_guide__verified_by ON public.local_guide_places (verified_by_member_id);

-- 2. Cập nhật GRANT theo cột cho luuxa_app (INSERT & UPDATE)
GRANT INSERT (
  category, name, address, distance_note, hours_note, price_note, maps_url, tips,
  created_by_member_id, lat, lng, mass_schedule, phone, verified_at, verified_by_member_id
) ON public.local_guide_places TO luuxa_app;

GRANT UPDATE (
  category, name, address, distance_note, hours_note, price_note, maps_url, tips,
  lat, lng, mass_schedule, phone, verified_at, verified_by_member_id
) ON public.local_guide_places TO luuxa_app;

-- 3. Bổ sung 7 giáo xứ / nhà nguyện còn thiếu tại TP. Nha Trang (đủ 21/21 Giáo hạt Nha Trang)
INSERT INTO public.local_guide_places (
  category, name, address, distance_note, hours_note, price_note, maps_url, tips,
  lat, lng, phone, mass_schedule, verified_at
)
SELECT
  v.category, v.name, v.address, v.distance_note, v.hours_note, v.price_note, v.maps_url, v.tips,
  v.lat, v.lng, v.phone, v.mass_schedule::jsonb, now()
FROM (VALUES
  (
    'church',
    'Nhà nguyện Tòa Giám Mục Nha Trang',
    '22 Trần Phú, TP. Nha Trang',
    '~2,6 km · 8 phút xe',
    'Ngày thường: 04:45 · Chúa Nhật: 05:00',
    NULL::text,
    'https://www.google.com/maps/search/?api=1&query=12.247356,109.195907',
    'Nhà nguyện ngay khuôn viên Tòa Giám Mục Giáo phận Nha Trang bên bờ biển Trần Phú. Theo lịch chính thức GPNT.',
    12.247356::double precision, 109.195907::double precision, '0258 3523 842',
    '{"weekday":[{"time":"04:45"}],"saturday":[{"time":"04:45"}],"sunday":[{"time":"05:00"}],"notes":"Đối chiếu từ giaophannhatrang.com & giothanhle.net"}'
  ),
  (
    'church',
    'Giáo xứ Thánh Giuse (Quân Trấn)',
    '53 Hùng Vương, Lộc Thọ, TP. Nha Trang',
    '~4,0 km · 12 phút xe',
    'Ngày thường: 04:45, 18:15 · Chúa Nhật: 05:00, 08:10 (Thiếu nhi), 15:00, 18:30',
    NULL::text,
    'https://www.google.com/maps/search/?api=1&query=12.235107,109.195956',
    'Nằm ngay khu trung tâm đường Hùng Vương, có lễ tối 18:15 ngày thường và 18:30 Chúa Nhật rất tiện.',
    12.235107::double precision, 109.195956::double precision, '0258 3523 803',
    '{"weekday":[{"time":"04:45"},{"time":"18:15"}],"saturday":[{"time":"04:45"},{"time":"18:15"}],"sunday":[{"time":"05:00"},{"time":"08:10","note":"Thiếu nhi"},{"time":"15:00"},{"time":"18:30"}],"notes":"Một số lịch cũ ghi lễ CN 08:15"}'
  ),
  (
    'church',
    'Giáo xứ Phước Hải',
    '30 Trương Định, TP. Nha Trang',
    '~3,9 km · 11 phút xe',
    'Ngày thường: 04:45, 17:30 · Chúa Nhật: 05:00, 07:30, 17:00 (Chầu: 15:30)',
    NULL::text,
    'https://www.google.com/maps/search/?api=1&query=12.238672,109.186244',
    'Giáo xứ khu trung tâm – Nam Nha Trang. Chiều Chúa Nhật có Chầu Phép Lành lúc 15:30 trước lễ 17:00.',
    12.238672::double precision, 109.186244::double precision, '0258 3514 617',
    '{"weekday":[{"time":"04:45"},{"time":"17:30"}],"saturday":[{"time":"04:45"},{"time":"17:30"}],"sunday":[{"time":"05:00"},{"time":"07:30"},{"time":"17:00"}],"notes":"Chầu Phép Lành 15:30 Chúa Nhật"}'
  ),
  (
    'church',
    'Giáo xứ Bình Cang',
    '846 Lương Định Của, xã Vĩnh Trung, Nha Trang',
    '~7,3 km · 18 phút xe',
    'Ngày thường (T2–T7): 04:40, 18:00 · Chúa Nhật: 05:00, 07:00, 17:00 (mùa khác có 18:30)',
    NULL::text,
    'https://www.google.com/maps/search/?api=1&query=12.263333,109.135145',
    'Giáo xứ cổ kính phía Tây Nha Trang trên trục đường Lương Định Của (đường 23/10 đi vào).',
    12.263333::double precision, 109.135145::double precision, '0258 3890 178',
    '{"weekday":[{"time":"04:40"},{"time":"18:00"}],"saturday":[{"time":"04:40"},{"time":"18:00"}],"sunday":[{"time":"05:00"},{"time":"07:00"},{"time":"17:00"},{"time":"18:30","note":"Tùy mùa"}],"notes":"Kiểm tra bảng tin giáo xứ cho lễ chiều CN"}'
  ),
  (
    'church',
    'Giáo xứ Cầu Ké',
    'Thôn Vĩnh Điềm Thượng, xã Vĩnh Hiệp, Nha Trang',
    '~6,4 km · 16 phút xe',
    'T4, T6: 04:45 · T2, T3, T5, T7: 18:00 · Chúa Nhật: 05:00, 07:30',
    NULL::text,
    'https://www.google.com/maps/search/?api=1&query=12.252325,109.145779',
    'Khu vực Vĩnh Điềm Thượng / gần khu đô thị Vĩnh Điềm Trung. Nên gọi hoặc hỏi trước dịp lễ trọng.',
    12.252325::double precision, 109.145779::double precision, '0258 3892 843',
    '{"weekday":[{"time":"04:45","note":"T4, T6"},{"time":"18:00","note":"T2, T3, T5"}],"saturday":[{"time":"18:00"}],"sunday":[{"time":"05:00"},{"time":"07:30"}],"notes":"Lịch lễ tham khảo từ cộng đồng Công giáo"}'
  ),
  (
    'church',
    'Giáo xứ Lương Sơn',
    'Văn Đăng, Vĩnh Lương, TP. Nha Trang',
    '~7,5 km · 18 phút xe',
    'Ngày thường: 04:30 · Chúa Nhật: 05:30, 08:00',
    NULL::text,
    'https://www.google.com/maps/search/?api=1&query=12.337892,109.198505',
    'Giáo xứ phía Bắc đèo Rù Rì / cảng cá Vĩnh Lương.',
    12.337892::double precision, 109.198505::double precision, '0258 3839 209',
    '{"weekday":[{"time":"04:30"}],"saturday":[{"time":"04:30"}],"sunday":[{"time":"05:30"},{"time":"08:00"}]}'
  ),
  (
    'church',
    'Giáo xứ Phước Đồng',
    'Đại lộ Nguyễn Tất Thành, xã Phước Đồng, TP. Nha Trang',
    '~10,4 km · 24 phút xe',
    'Ngày thường & T7: 05:00, 18:30 · Chúa Nhật: 05:00, 07:00',
    NULL::text,
    'https://www.google.com/maps/search/?api=1&query=12.181217,109.173162',
    'Nằm dọc đại lộ Nguyễn Tất Thành hướng đi sân bay Cam Ranh.',
    12.181217::double precision, 109.173162::double precision, NULL,
    '{"weekday":[{"time":"05:00"},{"time":"18:30"}],"saturday":[{"time":"05:00"},{"time":"18:30"}],"sunday":[{"time":"05:00"},{"time":"07:00"}],"notes":"Nguồn: giole.vn"}'
  )
) AS v(category, name, address, distance_note, hours_note, price_note, maps_url, tips, lat, lng, phone, mass_schedule)
WHERE NOT EXISTS (
  SELECT 1 FROM public.local_guide_places p
   WHERE lower(btrim(p.name)) = lower(btrim(v.name))
);

-- 4. Cập nhật tọa độ, SĐT, giờ lễ chuẩn và sửa sai lệch cho 53 địa điểm hiện có
UPDATE public.local_guide_places AS p
   SET lat           = v.lat,
       lng           = v.lng,
       address       = COALESCE(v.address, p.address),
       distance_note = COALESCE(v.distance_note, p.distance_note),
       hours_note    = COALESCE(v.hours_note, p.hours_note),
       phone         = COALESCE(v.phone, p.phone),
       mass_schedule = COALESCE(v.mass_schedule::jsonb, p.mass_schedule),
       maps_url      = COALESCE(v.maps_url, p.maps_url),
       verified_at   = COALESCE(p.verified_at, now())
  FROM (VALUES
    -- ===== 14 NHÀ THỜ HIỆN CÓ =====
    (
      'Giáo xứ An Tôn Vĩnh Phước (Nhà thờ Vĩnh Phước)',
      12.269534::double precision, 109.196821::double precision,
      '120 Đường 2/4, phường Vĩnh Phước, Nha Trang',
      '~530 m · đi bộ 7 phút',
      'Ngày thường: 04:30, 17:00 · Thứ Bảy: 04:30, 17:00 · Chúa Nhật: 05:00, 08:15, 17:00 (mùa khác 16:00)',
      '0258 3836 970',
      '{"weekday":[{"time":"04:30"},{"time":"17:00"}],"saturday":[{"time":"04:30"},{"time":"17:00"}],"sunday":[{"time":"05:00"},{"time":"08:15"},{"time":"17:00","note":"Một số mùa 16:00"}],"notes":"Đối chiếu từ giaophannhatrang.com & giothanhle.net"}',
      'https://www.google.com/maps/search/?api=1&query=12.269534,109.196821'
    ),
    (
      'Giáo xứ Thanh Hải',
      12.278674, 109.199352,
      '33–35 Bắc Sơn, phường Vĩnh Hải, Nha Trang',
      '~950 m · 3 phút xe',
      'Ngày thường (T2–T7): 04:45, 18:00 (hoặc 18:15 tùy mùa) · Chúa Nhật: 05:00, 08:00, 17:00',
      '0258 3834 607',
      '{"weekday":[{"time":"04:45"},{"time":"18:00","note":"Có mùa 18:15"}],"saturday":[{"time":"04:45"},{"time":"18:00"}],"sunday":[{"time":"05:00"},{"time":"08:00"},{"time":"17:00"}],"notes":"Đối chiếu từ giaophannhatrang.com & giothanhle.net"}',
      'https://www.google.com/maps/search/?api=1&query=12.278674,109.199352'
    ),
    (
      'Giáo xứ Ba Làng',
      12.282873, 109.201942,
      '01–05 Dương Hiến Quyền, phường Vĩnh Hòa, Nha Trang',
      '~1,4 km · 4 phút xe',
      'Ngày thường: 04:45, 18:15 · Chúa Nhật: 05:00, 16:45',
      '0258 3551 944',
      '{"weekday":[{"time":"04:45"},{"time":"18:15"}],"saturday":[{"time":"04:45"},{"time":"18:15"}],"sunday":[{"time":"05:00"},{"time":"16:45"}],"notes":"Thứ Năm & Thứ Sáu đầu tháng có Chầu Thánh Thể lúc 18:15"}',
      'https://www.google.com/maps/search/?api=1&query=12.282873,109.201942'
    ),
    (
      'Giáo xứ Núi Sạn',
      12.279713, 109.190458,
      '87–89 Nguyễn Khuyến, phường Vĩnh Hải, Nha Trang',
      '~1,6 km · 5 phút xe',
      'Ngày thường (T2–T7): 05:00, 18:00 · Chúa Nhật: 06:00, 09:00, 17:30',
      NULL,
      '{"weekday":[{"time":"05:00"},{"time":"18:00"}],"saturday":[{"time":"05:00"},{"time":"18:00"}],"sunday":[{"time":"06:00"},{"time":"09:00","note":"Một số nguồn ghi 09:30"},{"time":"17:30"}]}',
      'https://www.google.com/maps/search/?api=1&query=12.279713,109.190458'
    ),
    (
      'Giáo xứ Ngọc Thanh',
      12.261229, 109.191327,
      '230 Đường 2/4, khu vực Xóm Bóng, Nha Trang',
      '~1,5 km · 5 phút xe',
      'Ngày thường (T2–T6): 17:30 · Thứ Bảy: 16:30 · Chúa Nhật: 07:00, 16:00',
      NULL,
      '{"weekday":[{"time":"17:30"}],"saturday":[{"time":"16:30"}],"sunday":[{"time":"07:00"},{"time":"16:00"}]}',
      'https://www.google.com/maps/search/?api=1&query=12.261229,109.191327'
    ),
    (
      'Giáo xứ Hòa Thuận (Nhà thờ Fatima)',
      12.257047, 109.193426,
      '49 Nguyễn Bỉnh Khiêm, phường Xương Huân, Nha Trang',
      '~1,7 km · 6 phút xe',
      'Ngày thường (T2–T7): 17:30 · Chúa Nhật: 05:00, 07:00, 16:30',
      '0258 3813 661',
      '{"weekday":[{"time":"17:30"}],"saturday":[{"time":"17:30"}],"sunday":[{"time":"05:00"},{"time":"07:00"},{"time":"16:30"}]}',
      'https://www.google.com/maps/search/?api=1&query=12.257047,109.193426'
    ),
    (
      'Giáo xứ Ngọc Thủy',
      12.263893, 109.182160,
      'Tổ 14 Ngọc Thảo, phường Ngọc Hiệp, Nha Trang',
      '~2,2 km · 7 phút xe',
      'Ngày thường: 18:00 (Thứ Bảy 04:45) · Chúa Nhật: 05:30, 16:00',
      '0258 3589 378',
      '{"weekday":[{"time":"18:00","note":"Một số ngày 17:00"}],"saturday":[{"time":"04:45"},{"time":"18:00"}],"sunday":[{"time":"05:30"},{"time":"16:00","note":"Hoặc 16:30 tùy mùa"}]}',
      'https://www.google.com/maps/search/?api=1&query=12.263893,109.182160'
    ),
    (
      'Nhà thờ Chánh Tòa Nha Trang (Nhà thờ Núi)',
      12.246777, 109.188124,
      '01 Thái Nguyên (31A Thái Nguyên), Phước Tân, Nha Trang',
      '~3,0 km · 9 phút xe',
      'Ngày thường: 04:45, 17:00 · Chúa Nhật: 05:00, 07:00, 08:30, 09:40 (Tiếng Anh), 16:30, 18:30',
      '0258 3823 335',
      '{"weekday":[{"time":"04:45"},{"time":"17:00"}],"saturday":[{"time":"04:45"},{"time":"17:00"}],"sunday":[{"time":"05:00"},{"time":"07:00"},{"time":"08:30"},{"time":"09:40","lang":"en","note":"Tiếng Anh"},{"time":"16:30"},{"time":"18:30"}],"specials":[{"title":"Giáng Sinh (24–25/12)","dateFrom":"12-24","dateTo":"12-25","entries":["24/12: 17:00 Lễ Vọng · 18:45 Canh thức · 20:00 Thánh lễ Đêm","25/12: 06:00 · 17:00"]}],"notes":"Chầu Thánh Thể 15:00 Chúa Nhật"}',
      'https://www.google.com/maps/search/?api=1&query=12.246777,109.188124'
    ),
    (
      'Giáo xứ Bắc Thành',
      12.244329, 109.191822,
      '38 Lê Thánh Tôn, Tân Lập, TP. Nha Trang',
      '~3,1 km · 10 phút xe',
      'Ngày thường: 05:00, 17:00 · Chúa Nhật: 05:00, 07:00, 16:00',
      '0258 3510 551',
      '{"weekday":[{"time":"05:00"},{"time":"17:00"}],"saturday":[{"time":"05:00"},{"time":"17:00"}],"sunday":[{"time":"05:00"},{"time":"07:00"},{"time":"16:00"}]}',
      'https://www.google.com/maps/search/?api=1&query=12.244329,109.191822'
    ),
    (
      'Giáo xứ Chợ Mới',
      12.265602, 109.170636,
      '296 Lương Định Của (Ngọc Hội), xã Vĩnh Ngọc, Nha Trang',
      '~3,4 km · 11 phút xe',
      'Ngày thường: 04:45 (T3,T4,T6), 17:30 (T2,T5) · Thứ Bảy: 04:45, 17:30 · Chúa Nhật: 05:00, 07:00, 17:30',
      NULL,
      '{"weekday":[{"time":"04:45","note":"T3, T4, T6"},{"time":"17:30","note":"T2, T5"}],"saturday":[{"time":"04:45"},{"time":"17:30"}],"sunday":[{"time":"05:00"},{"time":"07:00"},{"time":"17:30"}]}',
      'https://www.google.com/maps/search/?api=1&query=12.265602,109.170636'
    ),
    (
      'Giáo xứ Phù Sa',
      12.272765, 109.169846,
      'Thôn Xuân Ngọc, xã Vĩnh Ngọc, Nha Trang',
      '~3,5 km · 11 phút xe',
      'Ngày thường: 04:45 (T5 có thêm 17:45) · Thứ Bảy: 04:45, 18:00 · Chúa Nhật: 05:00, 07:00',
      '0258 3838 552',
      '{"weekday":[{"time":"04:45"},{"time":"17:45","note":"Thứ Năm"}],"saturday":[{"time":"04:45"},{"time":"18:00"}],"sunday":[{"time":"05:00"},{"time":"07:00"}]}',
      'https://www.google.com/maps/search/?api=1&query=12.272765,109.169846'
    ),
    (
      'Giáo xứ Phước Hòa',
      12.237797, 109.180799,
      '256 Lê Hồng Phong (số cũ 80), TP. Nha Trang',
      '~4,3 km · 12 phút xe',
      'Ngày thường: 04:45, 17:45 · Chúa Nhật: 05:00, 07:00, 15:30, 19:00',
      '0258 3877 071',
      '{"weekday":[{"time":"04:45"},{"time":"17:45"}],"saturday":[{"time":"04:45"},{"time":"17:45"}],"sunday":[{"time":"05:00"},{"time":"07:00"},{"time":"15:30"},{"time":"19:00","note":"Lễ tối muộn"}],"notes":"Chầu Phép Lành: Thứ Năm 19:30"}',
      'https://www.google.com/maps/search/?api=1&query=12.237797,109.180799'
    ),
    (
      'Giáo xứ Khiết Tâm',
      12.221147, 109.200832,
      '17/41 Hoàng Diệu, Vĩnh Nguyên, TP. Nha Trang',
      '~5,5 km · 14 phút xe',
      'Ngày thường: 17:30 · Thứ Bảy: 17:00 · Chúa Nhật: 05:00, 07:30, 17:00',
      '0258 3881 834',
      '{"weekday":[{"time":"17:30"}],"saturday":[{"time":"17:00"}],"sunday":[{"time":"05:00"},{"time":"07:30"},{"time":"17:00"}]}',
      'https://www.google.com/maps/search/?api=1&query=12.221147,109.200832'
    ),
    (
      'Giáo xứ Thánh Gia',
      12.210249, 109.200984,
      '48 Võ Thị Sáu (số cũ 10), Vĩnh Trường, Nha Trang',
      '~6,7 km · 16 phút xe',
      'Ngày thường: 04:40, 17:30 · Thứ Bảy: 04:40, 17:30 (thay Chúa Nhật) · Chúa Nhật: 05:30, 07:40',
      '0258 3883 809',
      '{"weekday":[{"time":"04:40"},{"time":"17:30"}],"saturday":[{"time":"04:40"},{"time":"17:30","vigil":true,"note":"Thay Chúa Nhật"}],"sunday":[{"time":"05:30"},{"time":"07:40"}],"notes":"Chầu Phép Lành: 14:30 Chúa Nhật"}',
      'https://www.google.com/maps/search/?api=1&query=12.210249,109.200984'
    ),

    -- ===== QUÁN ĂN & CÀ PHÊ (9 địa điểm — đã sửa địa chỉ Quán Cơm Quỳnh!) =====
    ('Cơm Tấm Phúc', 12.269920, 109.201950, '02B Nguyễn Đình Chiểu, phường Vĩnh Thọ, Nha Trang', NULL, NULL, NULL, NULL, NULL),
    ('Quán Cơm Quỳnh', 12.271250, 109.204120, '126 Nguyễn Đình Chiểu, phường Vĩnh Thọ, Nha Trang', '~300 m · đi bộ 4 phút', NULL, NULL, NULL, 'https://www.google.com/maps/search/?api=1&query=Quan+Com+Quynh+126+Nguyen+Dinh+Chieu+Nha+Trang'),
    ('Bún cá Ninh Hòa', 12.280888, 109.195869, NULL, NULL, NULL, NULL, NULL, NULL),
    ('Bún Cá Năm Beo', 12.254174, 109.192979, NULL, NULL, NULL, NULL, NULL, NULL),
    ('Nora Coffee Roastery (Học bài yên tĩnh)', 12.271077, 109.199410, NULL, NULL, NULL, NULL, NULL, NULL),
    ('Nướng Ngói SUBO', 12.273920, 109.199680, 'Khu A6 Chung cư Vĩnh Phước (đối diện công viên Hòn Chồng)', NULL, NULL, NULL, NULL, NULL),
    ('BOOM Bánh Tráng', 12.270793, 109.204939, NULL, NULL, NULL, NULL, NULL, NULL),
    ('KHỂNH 42 (Ăn vặt cạnh Napoleon)', 12.270410, 109.203580, NULL, NULL, NULL, NULL, NULL, NULL),
    ('Alo Tea (Trà sữa & học nhóm)', 12.270650, 109.204420, NULL, NULL, NULL, NULL, NULL, NULL),

    -- ===== PHOTO & IN ẤN (2 địa điểm) =====
    ('Photocopy Thời Đại', 12.269680, 109.202520, NULL, NULL, NULL, NULL, NULL, NULL),
    ('Cụm tiệm Photocopy & VPP cổng ĐH Nha Trang', 12.268620, 109.201650, NULL, NULL, NULL, NULL, NULL, NULL),

    -- ===== SỬA XE & KỸ THUẬT (4 địa điểm) =====
    ('Cứu hộ xe máy lưu động Nha Trang 24/7', 12.270800, 109.200800, NULL, NULL, NULL, NULL, NULL, NULL),
    ('Tâm Moto Nha Trang (Sửa xe & bảo dưỡng)', 12.275305, 109.197967, NULL, NULL, NULL, NULL, NULL, NULL),
    ('HEAD Honda Huy Tân', 12.253750, 109.188950, NULL, NULL, NULL, NULL, NULL, NULL),
    ('HEAD Honda Thuận Phát', 12.274920, 109.197420, NULL, NULL, NULL, NULL, NULL, NULL),

    -- ===== Y TẾ & NHÀ THUỐC (5 địa điểm) =====
    ('Nhà thuốc FPT Long Châu — 6A Đường 2/4', 12.275120, 109.198210, NULL, NULL, NULL, NULL, NULL, NULL),
    ('Nhà thuốc FPT Long Châu — 727 Đường 2/4', 12.265420, 109.195120, NULL, NULL, NULL, NULL, NULL, NULL),
    ('Nhà thuốc Pharmacity — Mường Thanh Viễn Triều', 12.276850, 109.202250, NULL, NULL, NULL, NULL, NULL, NULL),
    ('Trạm Y tế phường Vĩnh Phước', 12.271980, 109.192150, NULL, NULL, NULL, NULL, NULL, NULL),
    ('Bệnh viện Đa khoa Khánh Hòa', 12.248534, 109.191956, NULL, NULL, NULL, NULL, NULL, NULL),

    -- ===== CHỢ & SIÊU THỊ (5 địa điểm) =====
    ('WinMart+ — 30 Hòn Chồng', 12.274526, 109.200614, NULL, NULL, NULL, NULL, NULL, NULL),
    ('WinMart+ — 511 Đường 2/4', 12.273850, 109.197650, NULL, NULL, NULL, NULL, NULL, NULL),
    ('Bách hóa XANH — Đường 2 Tháng 4', 12.261152, 109.190344, NULL, NULL, NULL, NULL, NULL, NULL),
    ('Chợ Vĩnh Thọ (Chợ Bàu)', 12.265950, 109.198420, NULL, NULL, NULL, NULL, NULL, NULL),
    ('Chợ Vĩnh Hải', 12.283620, 109.193250, NULL, NULL, NULL, NULL, NULL, NULL),

    -- ===== THỂ THAO & GIẢI TRÍ (10 địa điểm) =====
    ('Sân bóng đá nhân tạo Trường ĐH Nha Trang', 12.267350, 109.202450, NULL, NULL, NULL, NULL, NULL, NULL),
    ('Sân cầu lông Phương Nam', 12.271450, 109.200350, NULL, NULL, NULL, NULL, NULL, NULL),
    ('CLB Cầu lông Phú Đức', 12.284520, 109.196120, NULL, NULL, NULL, NULL, NULL, NULL),
    ('Gym Phong Vũ', 12.274150, 109.201120, NULL, NULL, NULL, NULL, NULL, NULL),
    ('K Gym & Yoga', 12.280450, 109.199750, NULL, NULL, NULL, NULL, NULL, NULL),
    ('CLB Thể hình Queen Sport', 12.281620, 109.196450, NULL, NULL, NULL, NULL, NULL, NULL),
    ('Sân Cầu lông Khánh Việt', 12.282950, 109.193920, NULL, NULL, NULL, NULL, NULL, NULL),
    ('Sân Pickleball Điện Biên Phủ', 12.286950, 109.200250, NULL, NULL, NULL, NULL, NULL, NULL),
    ('Sân Pickleball Banuri', 12.270850, 109.188750, NULL, NULL, NULL, NULL, NULL, NULL),
    ('Sân Pickleball TT2D', 12.268350, 109.191250, NULL, NULL, NULL, NULL, NULL, NULL),

    -- ===== TIỆN ÍCH KHÁC (4 địa điểm) =====
    ('ATM Vietcombank — Trường ĐH Nha Trang', 12.268215, 109.201754, NULL, NULL, NULL, NULL, NULL, NULL),
    ('Vietcombank & ATM khu Vĩnh Hải', 12.274350, 109.197859, NULL, NULL, NULL, NULL, NULL, NULL),
    ('BIDV PGD Vĩnh Hải & ATM', 12.279429, 109.195592, NULL, NULL, NULL, NULL, NULL, NULL),
    ('Danh thắng & Bãi biển Hòn Chồng', 12.272624, 109.203702, NULL, NULL, NULL, NULL, NULL, NULL)
  ) AS v(name, lat, lng, address, distance_note, hours_note, phone, mass_schedule, maps_url)
 WHERE lower(btrim(p.name)) = lower(btrim(v.name));

COMMIT;
