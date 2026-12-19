-- =====================================================================
-- 1071 — CÔNG TẮC BẬT/TẮT LƯU XÁ WRAPPED CUỐI NĂM + THÔNG BÁO MỜI XEM LẠI 1 NĂM.
--   • Chạy SAU 1070. Idempotent.
--   • Mặc định TẮT trong năm; khi Admin bật ở Quản trị → Phân hệ thì hiện thanh nổi bật
--     trên Trang chủ, mở tab Wrapped ở /goc-vui và (tùy chọn) gửi thông báo mời cả nhà.
-- =====================================================================
BEGIN;

INSERT INTO public.settings (
  key, value, value_type, description, min_value, max_value,
  is_public, write_permission, default_value
) VALUES
  (
    'community.wrapped.enabled',
    'false'::jsonb,
    'boolean',
    'Bật/tắt Lưu Xá Wrapped cuối năm (khi bật sẽ hiện thanh nổi bật ở Trang chủ và mở tab Wrapped cho cả nhà). Chỉ Admin thay đổi.',
    NULL, NULL, true, 'setting.write', 'false'::jsonb
  ),
  (
    'community.wrapped.year',
    to_jsonb(EXTRACT(YEAR FROM app.local_today())::int),
    'integer',
    'Năm tổng kết đang mở trên Lưu Xá Wrapped.',
    2020, 2100, true, 'setting.write', '2026'::jsonb
  ),
  (
    'community.wrapped.message',
    '"Cùng nhìn lại hành trình một năm đáng nhớ dưới mái nhà Lưu Xá Phanxicô!"'::jsonb,
    'string',
    'Lời nhắn nổi bật trên thanh banner Trang chủ và thông báo mở Lưu Xá Wrapped.',
    NULL, NULL, true, 'setting.write', '"Cùng nhìn lại hành trình một năm đáng nhớ dưới mái nhà Lưu Xá Phanxicô!"'::jsonb
  )
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.notification_types (code, category, name_vi, default_channels, priority, requires_ack, is_mandatory)
VALUES (
  'community.wrapped_opened',
  'social',
  'Lưu Xá Wrapped cuối năm đã mở',
  ARRAY['in_app', 'web_push']::notification_channel_t[],
  'normal',
  false,
  false
)
ON CONFLICT (code) DO NOTHING;

COMMIT;
