-- =====================================================================
-- 1060 — TÊN 2 CHÚ CHÓ SÂN TRƯỚC & NỘI THẤT KHU ĐỌC KINH / PHÒNG NGUYỆN 3D. Chạy SAU 1059. Idempotent.
--   • Khóa cấu hình org.tour_3d_dogs (jsonb object {"binh":"a Bính","long":"a Long"}).
--   • app.fn_public_tour_3d_dogs(): đọc tên 2 chú chó cho trang Tham quan 3D công khai.
--   • Bổ sung an toàn 8 vật dụng Sảnh 1 / Sảnh nguyện T2 vào org.tour_3d_furniture hiện có
--     nếu chưa tồn tại (KHÔNG ghi đè hay reset các món đồ phòng ngủ đã lưu).
-- =====================================================================
BEGIN;

INSERT INTO public.settings (key, value, value_type, description, min_value, max_value, is_public, write_permission, default_value)
VALUES (
  'org.tour_3d_dogs',
  '{"binh":"a Bính","long":"a Long"}'::jsonb,
  'json',
  'Tên hiển thị 2 chú chó sân trước (đực đen / cái vàng) trên trang Tham quan 3D.',
  NULL,
  NULL,
  true,
  'setting.write',
  '{"binh":"a Bính","long":"a Long"}'::jsonb
)
ON CONFLICT (key) DO NOTHING;

UPDATE public.settings
   SET value = '{"binh":"a Bính","long":"a Long"}'::jsonb,
       default_value = '{"binh":"a Bính","long":"a Long"}'::jsonb
 WHERE key = 'org.tour_3d_dogs'
   AND (jsonb_typeof(value) <> 'object' OR default_value IS NULL OR jsonb_typeof(default_value) <> 'object');

UPDATE public.settings
   SET value = value || '[
     {"id":"s1-altar-1","kind":"altar_t1","floor":1,"x":-3.15,"z":-0.2,"rotY":0},
     {"id":"s1-chair-1","kind":"chair","floor":1,"x":-1.75,"z":0.2,"rotY":0.1,"color":"#4ca968"},
     {"id":"s1-chair-2","kind":"chair","floor":1,"x":-1.2,"z":0.2,"rotY":-0.05,"color":"#c86d44"},
     {"id":"s1-chair-3","kind":"chair","floor":1,"x":-0.65,"z":0.2,"rotY":0.05,"color":"#b94a48"},
     {"id":"s1-gym-1","kind":"gym_bench","floor":1,"x":0.2,"z":1.6,"rotY":1.571},
     {"id":"s1-jug-stair","kind":"water_jug","floor":1,"x":-8.2,"z":0.6,"rotY":0},
     {"id":"s2-altar-1","kind":"altar_t2","floor":2,"x":1.52,"z":-1.2,"rotY":0},
     {"id":"s2-table-1","kind":"prayer_table","floor":2,"x":-3.4,"z":1.35,"rotY":0}
   ]'::jsonb
 WHERE key = 'org.tour_3d_furniture'
   AND jsonb_typeof(value) = 'array'
   AND jsonb_array_length(value) > 0
   AND NOT EXISTS (
     SELECT 1
       FROM jsonb_array_elements(value) AS elem
      WHERE elem->>'id' IN ('s1-altar-1', 's1-gym-1', 's2-altar-1', 's2-table-1')
   );

CREATE OR REPLACE FUNCTION app.fn_public_tour_3d_dogs()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, app, pg_temp
AS $$
  SELECT COALESCE(
    (SELECT value FROM public.settings WHERE key = 'org.tour_3d_dogs'),
    '{"binh":"a Bính","long":"a Long"}'::jsonb
  )
$$;
COMMENT ON FUNCTION app.fn_public_tour_3d_dogs() IS
  'Đọc tên hiển thị 2 chú chó (org.tour_3d_dogs) cho trang Tham quan 3D công khai.';

ALTER FUNCTION app.fn_public_tour_3d_dogs() OWNER TO luuxa_definer;
REVOKE ALL ON FUNCTION app.fn_public_tour_3d_dogs() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.fn_public_tour_3d_dogs() TO luuxa_app, luuxa_worker, luuxa_definer, luuxa_owner;

COMMIT;
