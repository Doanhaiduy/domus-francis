-- =====================================================================
-- 1057 — GIAO DIỆN THEO MÙA (Mùa Vọng, Giáng Sinh, Tết, Mùa Chay, Phục Sinh, Bổn mạng…). Chạy SAU 1056. Idempotent.
--   • Quyền mới ui.season.manage — CHỈ Admin (Trưởng nhà không có): bật/tắt, chọn mùa thủ công, mức hiệu ứng, lời chúc.
--   • Khóa cấu hình ui.season (json) — sửa ở Quản trị hệ thống → Giao diện theo mùa (không hiện ở Cài đặt → Cấu hình chung).
--     Ngày bắt đầu/kết thúc của từng mùa KHÔNG lưu ở đây: ứng dụng tự tính mỗi năm từ lịch phụng vụ + âm lịch (src/lib/seasons/resolve.ts).
--   • app.fn_public_ui_season(): đọc cấu hình + ngày/tên Bổn mạng cho người CHƯA đăng nhập (trang đăng nhập, trang công khai)
--     — chỉ trả đúng các khóa này, không mở quyền đọc bảng settings.
-- =====================================================================
BEGIN;

INSERT INTO public.permissions (code, module, description, is_sensitive)
VALUES ('ui.season.manage', 'system', 'Cấu hình giao diện theo mùa cho toàn bộ ứng dụng (trang trí, hiệu ứng, lời chúc) — chỉ Admin', false)
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_code)
SELECT r.id, 'ui.season.manage' FROM public.roles r WHERE r.code = 'admin'
ON CONFLICT DO NOTHING;

INSERT INTO public.settings (key, value, value_type, description, is_public, write_permission, default_value) VALUES
  ('ui.season',
   '{"mode":"auto","manual":null,"seasons":{},"christmasFx":"both","fxScope":"all","showOnPublic":true,"showOnLogin":true}'::jsonb,
   'json',
   'Giao diện theo mùa: chế độ (tự động theo lịch / thủ công / tắt), bật-tắt và mức hiệu ứng từng mùa, lời chúc. Sửa ở Quản trị hệ thống → Giao diện theo mùa.',
   false, 'ui.season.manage',
   '{"mode":"auto","manual":null,"seasons":{},"christmasFx":"both","fxScope":"all","showOnPublic":true,"showOnLogin":true}'::jsonb)
ON CONFLICT (key) DO NOTHING;

CREATE OR REPLACE FUNCTION app.fn_public_ui_season()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, app, pg_temp
AS $$
  SELECT jsonb_build_object(
    'config',      (SELECT s.value FROM public.settings s WHERE s.key = 'ui.season'),
    'patronFeast', (SELECT s.value FROM public.settings s WHERE s.key = 'org.patron_feast'),
    'patronName',  (SELECT s.value FROM public.settings s WHERE s.key = 'org.patron_name')
  )
$$;
COMMENT ON FUNCTION app.fn_public_ui_season() IS
  'Cấu hình giao diện theo mùa (ui.season) + ngày/tên Bổn mạng cho mọi trang kể cả khi chưa đăng nhập. Chỉ đọc, chỉ 3 khóa.';

ALTER FUNCTION app.fn_public_ui_season() OWNER TO luuxa_definer;
REVOKE ALL ON FUNCTION app.fn_public_ui_season() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.fn_public_ui_season() TO luuxa_app, luuxa_worker, luuxa_definer, luuxa_owner;

COMMIT;
