-- =====================================================================
-- 1080 — HIỆU CHỈNH TOÀN BỘ TỌA ĐỘ CẨM NANG QUANH LƯU XÁ & NHA TRANG.
--   • Chạy SAU 1079. Idempotent (an toàn khi chạy lại nhiều lần).
--   • Đối chiếu 3 nguồn thực địa: OpenStreetMap Overpass, Apple Maps và
--     hiệu chuẩn pixel theo ảnh người dùng khoanh đỏ (Lưu Xá Phanxicô:
--     12.270336, 109.201863; Cơm Tấm Phúc: 12.270410, 109.198180).
--   • Gỡ ghim giả cho dịch vụ lưu động không có địa chỉ cố định
--     (Cứu hộ xe máy lưu động Nha Trang 24/7).
--   • Cập nhật lat, lng, maps_url, distance_note chuẩn theo DORM_COORDS
--     mới và verified_at = now() cho toàn bộ 28 địa điểm bị lệch.
-- =====================================================================
BEGIN;

-- 1. Gỡ ghim giả cho dịch vụ lưu động 24/7 (giữ nguyên trong danh sách & thanh Khẩn cấp)
UPDATE public.local_guide_places
   SET lat           = NULL,
       lng           = NULL,
       distance_note = 'Lưu động khu vực Nha Trang',
       verified_at   = now()
 WHERE lower(btrim(name)) = lower('Cứu hộ xe máy lưu động Nha Trang 24/7');

-- 2. Cập nhật tọa độ chuẩn, địa chỉ rõ hơn, khoảng cách & maps_url cho 28 địa điểm bị lệch
UPDATE public.local_guide_places AS p
   SET lat           = v.lat,
       lng           = v.lng,
       address       = COALESCE(v.address, p.address),
       distance_note = v.distance_note,
       maps_url      = 'https://www.google.com/maps/search/?api=1&query=' || v.lat::text || ',' || v.lng::text,
       verified_at   = now()
  FROM (VALUES
    -- ===== QUÁN ĂN, CÀ PHÊ & IN ẤN (trục Nguyễn Đình Chiểu / 2/4 / Nguyễn Biểu) =====
    (
      'Cơm Tấm Phúc',
      12.270410::double precision, 109.198180::double precision,
      '02B Nguyễn Đình Chiểu (gần góc Đường 2/4), phường Vĩnh Thọ, Nha Trang'::text,
      '~400 m · đi bộ 6 phút'
    ),
    (
      'Photocopy Thời Đại',
      12.269166, 109.199821,
      NULL::text,
      '~260 m · đi bộ 4 phút'
    ),
    (
      'KHỂNH 42 (Ăn vặt cạnh Napoleon)',
      12.269497, 109.201079,
      NULL::text,
      '~130 m · đi bộ 2 phút'
    ),
    (
      'Alo Tea (Trà sữa & học nhóm)',
      12.269920, 109.202450,
      NULL::text,
      '~80 m · đi bộ 1 phút'
    ),
    (
      'BOOM Bánh Tráng',
      12.270350, 109.203550,
      NULL::text,
      '~180 m · đi bộ 3 phút'
    ),
    (
      'Quán Cơm Quỳnh',
      12.270720, 109.204650,
      NULL::text,
      '~310 m · đi bộ 5 phút'
    ),
    (
      'Nướng Ngói SUBO',
      12.273858, 109.197715,
      '634 Đường 2/4 — Khu A6 Chung cư Vĩnh Phước, Nha Trang'::text,
      '~600 m · đi bộ 10 phút'
    ),
    (
      'Bún cá Ninh Hòa',
      12.280619, 109.195568,
      NULL::text,
      '~1,3 km · 4 phút xe'
    ),

    -- ===== SỬA XE & BẢO DƯỠNG =====
    (
      'Tâm Moto Nha Trang (Sửa xe & bảo dưỡng)',
      12.272561, 109.198200,
      NULL::text,
      '~470 m · đi bộ 7 phút'
    ),
    (
      'HEAD Honda Huy Tân',
      12.255029, 109.189061,
      NULL::text,
      '~2,2 km · 7 phút xe'
    ),
    (
      'HEAD Honda Thuận Phát',
      12.275020, 109.198060,
      NULL::text,
      '~660 m · đi bộ 11 phút'
    ),

    -- ===== Y TẾ & NHÀ THUỐC =====
    (
      'Nhà thuốc FPT Long Châu — 6A Đường 2/4',
      12.275158, 109.198106,
      NULL::text,
      '~670 m · đi bộ 11 phút'
    ),
    (
      'Nhà thuốc FPT Long Châu — 727 Đường 2/4',
      12.266230, 109.196474,
      NULL::text,
      '~740 m · đi bộ 12 phút'
    ),
    (
      'Nhà thuốc Pharmacity — Mường Thanh Viễn Triều',
      12.272318, 109.203656,
      NULL::text,
      '~290 m · đi bộ 5 phút'
    ),
    (
      'Trạm Y tế phường Vĩnh Phước',
      12.266464, 109.195700,
      NULL::text,
      '~800 m · 2 phút xe'
    ),

    -- ===== CHỢ & SIÊU THỊ =====
    (
      'WinMart+ — 511 Đường 2/4',
      12.275620, 109.197872,
      NULL::text,
      '~730 m · đi bộ 12 phút'
    ),
    (
      'Chợ Vĩnh Thọ (Chợ Bàu)',
      12.267150, 109.197350,
      NULL::text,
      '~600 m · đi bộ 10 phút'
    ),
    (
      'Chợ Vĩnh Hải',
      12.278647, 109.194030,
      NULL::text,
      '~1,3 km · 4 phút xe'
    ),

    -- ===== THỂ THAO & GIẢI TRÍ =====
    (
      'Sân bóng đá nhân tạo Trường ĐH Nha Trang',
      12.268493, 109.202370,
      NULL::text,
      '~210 m · đi bộ 3 phút'
    ),
    (
      'Sân cầu lông Phương Nam',
      12.272120, 109.201520,
      NULL::text,
      '~200 m · đi bộ 3 phút'
    ),
    (
      'CLB Cầu lông Phú Đức',
      12.283316, 109.195729,
      NULL::text,
      '~1,6 km · 5 phút xe'
    ),
    (
      'Gym Phong Vũ',
      12.274326, 109.200102,
      NULL::text,
      '~480 m · đi bộ 8 phút'
    ),
    (
      'K Gym & Yoga',
      12.278038, 109.200688,
      NULL::text,
      '~870 m · 3 phút xe'
    ),
    (
      'CLB Thể hình Queen Sport',
      12.286857, 109.187994,
      NULL::text,
      '~2,4 km · 7 phút xe'
    ),
    (
      'Sân Cầu lông Khánh Việt',
      12.277159, 109.194017,
      NULL::text,
      '~1,1 km · 3 phút xe'
    ),
    (
      'Sân Pickleball Điện Biên Phủ',
      12.288431, 109.197610,
      NULL::text,
      '~2,1 km · 6 phút xe'
    ),
    (
      'Sân Pickleball Banuri',
      12.268620, 109.190950,
      NULL::text,
      '~1,2 km · 4 phút xe'
    ),
    (
      'Sân Pickleball TT2D',
      12.273350, 109.197920,
      NULL::text,
      '~540 m · đi bộ 9 phút'
    )
  ) AS v(name, lat, lng, address, distance_note)
 WHERE lower(btrim(p.name)) = lower(btrim(v.name));

COMMIT;
