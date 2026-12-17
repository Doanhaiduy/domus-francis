-- =====================================================================
-- 1058 — THAM QUAN LƯU XÁ 3D (chế độ công khai / nội bộ). Chạy SAU 1057. Idempotent.
--   • Khóa cấu hình org.tour_3d_public (boolean, mặc định false):
--       - false (mặc định): chỉ thành viên đã đăng nhập xem được ở /tham-quan.
--       - true: mở trang công khai /tham-quan-nha trên website cho khách tìm hiểu lưu xá.
--   • app.fn_public_tour_3d_enabled(): kiểm tra trạng thái bật/tắt cho người chưa đăng nhập.
-- =====================================================================
BEGIN;

INSERT INTO public.settings (key, value, value_type, description, min_value, max_value, is_public, write_permission, default_value)
VALUES (
  'org.tour_3d_public',
  'false'::jsonb,
  'boolean',
  'Bật trang công khai /tham-quan-nha (tham quan nhà lưu xá 3D) cho người chưa đăng nhập. Khi tắt, chỉ thành viên đã đăng nhập mới xem được ở /tham-quan.',
  NULL,
  NULL,
  true,
  'setting.write',
  'false'::jsonb
)
ON CONFLICT (key) DO NOTHING;

CREATE OR REPLACE FUNCTION app.fn_public_tour_3d_enabled()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, app, pg_temp
AS $$
  SELECT COALESCE(
    (SELECT value = 'true'::jsonb FROM public.settings WHERE key = 'org.tour_3d_public'),
    false
  )
$$;
COMMENT ON FUNCTION app.fn_public_tour_3d_enabled() IS
  'Kiểm tra xem trang Tham quan 3D công khai (/tham-quan-nha) có đang bật không. Chỉ đọc một khóa org.tour_3d_public.';

ALTER FUNCTION app.fn_public_tour_3d_enabled() OWNER TO luuxa_definer;
REVOKE ALL ON FUNCTION app.fn_public_tour_3d_enabled() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.fn_public_tour_3d_enabled() TO luuxa_app, luuxa_worker, luuxa_definer, luuxa_owner;

COMMIT;
