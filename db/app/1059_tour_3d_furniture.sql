-- =====================================================================
-- 1059 — BỐ CỤC NỘI THẤT THAM QUAN LƯU XÁ 3D. Chạy SAU 1058. Idempotent.
--   • Khóa cấu hình org.tour_3d_furniture (jsonb array 42 vật dụng chuẩn từ local,
--     value & default_value cùng jsonb_typeof = 'array' thỏa ck_settings__default_type).
--   • app.fn_public_tour_3d_furniture(): đọc bố cục đã lưu cho trang công khai /tham-quan-nha.
-- =====================================================================
BEGIN;

INSERT INTO public.settings (key, value, value_type, description, min_value, max_value, is_public, write_permission, default_value)
VALUES (
  'org.tour_3d_furniture',
  '[
    {"id":"p1-bed-1","kind":"bed","floor":1,"x":-6.05,"z":-5.5,"rotY":-1.571,"color":"#475569"},
    {"id":"p1-desk-1","kind":"desk_pc","floor":1,"x":-5.35,"z":-3.1,"rotY":-1.571},
    {"id":"p1-chair-1","kind":"chair","floor":1,"x":-5.9,"z":-3.15,"rotY":1.571,"color":"#b94a48"},
    {"id":"p1-fan-1","kind":"fan","floor":1,"x":-7.15,"z":-3.3,"rotY":3.141,"color":"#94a3b8"},
    {"id":"p2-bunk-1","kind":"bunk_bed","floor":1,"x":-3.95,"z":-2.15,"rotY":0,"color":"#5b728c"},
    {"id":"p2-bed-2","kind":"bed","floor":1,"x":-2.9,"z":-3.75,"rotY":-4.713,"color":"#6f5e53"},
    {"id":"p2-desk-1","kind":"desk_pc","floor":1,"x":-0.85,"z":-1.2,"rotY":-3.142},
    {"id":"p2-chair-1","kind":"chair","floor":1,"x":-0.75,"z":-1.8,"rotY":0,"color":"#b94a48"},
    {"id":"p2-desk-2","kind":"desk_pc","floor":1,"x":-2.3,"z":-1.2,"rotY":3.142},
    {"id":"p2-chair-2","kind":"chair","floor":1,"x":-1.7,"z":-1.95,"rotY":0,"color":"#466fa3"},
    {"id":"p2-ward-1","kind":"wardrobe","floor":1,"x":-2.7,"z":-6.65,"rotY":0},
    {"id":"p2-jug-1","kind":"water_jug","floor":1,"x":1.25,"z":-1.9,"rotY":0},
    {"id":"p2-fan-1","kind":"fan","floor":1,"x":-1.3,"z":-3.75,"rotY":-1.047,"color":"#d97742"},
    {"id":"desk_pc-mxrqiy5g-407","kind":"desk_pc","floor":1,"x":-3.75,"z":-5.55,"rotY":-4.713},
    {"id":"chair-mxrqj5uw-778","kind":"chair","floor":1,"x":-3,"z":-5.4,"rotY":-14.139,"color":"#b94a48"},
    {"id":"p3-bed-1","kind":"bed","floor":1,"x":2.65,"z":-3.3,"rotY":0,"color":"#5b728c"},
    {"id":"p3-bed-2","kind":"bed","floor":1,"x":4.8,"z":0.95,"rotY":0,"color":"#475569"},
    {"id":"p3-desk-1","kind":"desk_pc","floor":1,"x":2.25,"z":-0.65,"rotY":-4.713},
    {"id":"p3-chair-1","kind":"chair","floor":1,"x":2.9,"z":-0.6,"rotY":-1.571,"color":"#466fa3"},
    {"id":"p3-desk-2","kind":"desk_pc","floor":1,"x":2.35,"z":2.4,"rotY":1.571},
    {"id":"p3-chair-2","kind":"chair","floor":1,"x":3.05,"z":2.2,"rotY":-1.571,"color":"#b94a48"},
    {"id":"p3-fan-1","kind":"fan","floor":1,"x":3.2,"z":-1.75,"rotY":-7.07,"color":"#d97742"},
    {"id":"water_jug-mxrr1asq-499","kind":"water_jug","floor":1,"x":4.9,"z":-1.95,"rotY":0},
    {"id":"p4-bed-1","kind":"bed","floor":2,"x":-8.05,"z":-6,"rotY":0,"color":"#5b728c"},
    {"id":"p4-bed-2","kind":"bed","floor":2,"x":-5.5,"z":-3.9,"rotY":1.57,"color":"#6f5e53"},
    {"id":"p4-bed-3","kind":"bed","floor":2,"x":-2.45,"z":-4.1,"rotY":-1.571,"color":"#475569"},
    {"id":"p4-desk-1","kind":"desk_pc","floor":2,"x":-4.8,"z":-6.65,"rotY":0},
    {"id":"p4-chair-1","kind":"chair","floor":2,"x":-4.7,"z":-6.1,"rotY":3.142,"color":"#466fa3"},
    {"id":"p4-desk-2","kind":"desk_pc","floor":2,"x":-2.5,"z":-6.4,"rotY":0},
    {"id":"p4-chair-2","kind":"chair","floor":2,"x":-2.4,"z":-5.75,"rotY":3.142,"color":"#4ca968"},
    {"id":"p4-fan-1","kind":"fan","floor":2,"x":-4.6,"z":-4.85,"rotY":-0.4,"color":"#94a3b8"},
    {"id":"p5-bed-1","kind":"bed","floor":2,"x":4.45,"z":-1.55,"rotY":0,"color":"#475569"},
    {"id":"p5-bed-2","kind":"bed","floor":2,"x":4.65,"z":2.25,"rotY":0,"color":"#5b728c"},
    {"id":"p5-fan-1","kind":"fan","floor":2,"x":3.6,"z":-0.2,"rotY":1.571,"color":"#d97742"},
    {"id":"s1-altar-1","kind":"altar_t1","floor":1,"x":-3.15,"z":-0.2,"rotY":0},
    {"id":"s1-chair-1","kind":"chair","floor":1,"x":-1.75,"z":0.2,"rotY":0.1,"color":"#4ca968"},
    {"id":"s1-chair-2","kind":"chair","floor":1,"x":-1.2,"z":0.2,"rotY":-0.05,"color":"#c86d44"},
    {"id":"s1-chair-3","kind":"chair","floor":1,"x":-0.65,"z":0.2,"rotY":0.05,"color":"#b94a48"},
    {"id":"s1-gym-1","kind":"gym_bench","floor":1,"x":0.2,"z":1.6,"rotY":1.571},
    {"id":"s1-jug-stair","kind":"water_jug","floor":1,"x":-8.2,"z":0.6,"rotY":0},
    {"id":"s2-altar-1","kind":"altar_t2","floor":2,"x":1.52,"z":-1.2,"rotY":0},
    {"id":"s2-table-1","kind":"prayer_table","floor":2,"x":-3.4,"z":1.35,"rotY":0}
  ]'::jsonb,
  'json',
  'Bố cục nội thất 3D (giường, bàn học, ghế, tủ, quạt…) do quản trị viên sắp xếp cho trang Tham quan 3D.',
  NULL,
  NULL,
  true,
  'setting.write',
  '[
    {"id":"p1-bed-1","kind":"bed","floor":1,"x":-6.05,"z":-5.5,"rotY":-1.571,"color":"#475569"},
    {"id":"p1-desk-1","kind":"desk_pc","floor":1,"x":-5.35,"z":-3.1,"rotY":-1.571},
    {"id":"p1-chair-1","kind":"chair","floor":1,"x":-5.9,"z":-3.15,"rotY":1.571,"color":"#b94a48"},
    {"id":"p1-fan-1","kind":"fan","floor":1,"x":-7.15,"z":-3.3,"rotY":3.141,"color":"#94a3b8"},
    {"id":"p2-bunk-1","kind":"bunk_bed","floor":1,"x":-3.95,"z":-2.15,"rotY":0,"color":"#5b728c"},
    {"id":"p2-bed-2","kind":"bed","floor":1,"x":-2.9,"z":-3.75,"rotY":-4.713,"color":"#6f5e53"},
    {"id":"p2-desk-1","kind":"desk_pc","floor":1,"x":-0.85,"z":-1.2,"rotY":-3.142},
    {"id":"p2-chair-1","kind":"chair","floor":1,"x":-0.75,"z":-1.8,"rotY":0,"color":"#b94a48"},
    {"id":"p2-desk-2","kind":"desk_pc","floor":1,"x":-2.3,"z":-1.2,"rotY":3.142},
    {"id":"p2-chair-2","kind":"chair","floor":1,"x":-1.7,"z":-1.95,"rotY":0,"color":"#466fa3"},
    {"id":"p2-ward-1","kind":"wardrobe","floor":1,"x":-2.7,"z":-6.65,"rotY":0},
    {"id":"p2-jug-1","kind":"water_jug","floor":1,"x":1.25,"z":-1.9,"rotY":0},
    {"id":"p2-fan-1","kind":"fan","floor":1,"x":-1.3,"z":-3.75,"rotY":-1.047,"color":"#d97742"},
    {"id":"desk_pc-mxrqiy5g-407","kind":"desk_pc","floor":1,"x":-3.75,"z":-5.55,"rotY":-4.713},
    {"id":"chair-mxrqj5uw-778","kind":"chair","floor":1,"x":-3,"z":-5.4,"rotY":-14.139,"color":"#b94a48"},
    {"id":"p3-bed-1","kind":"bed","floor":1,"x":2.65,"z":-3.3,"rotY":0,"color":"#5b728c"},
    {"id":"p3-bed-2","kind":"bed","floor":1,"x":4.8,"z":0.95,"rotY":0,"color":"#475569"},
    {"id":"p3-desk-1","kind":"desk_pc","floor":1,"x":2.25,"z":-0.65,"rotY":-4.713},
    {"id":"p3-chair-1","kind":"chair","floor":1,"x":2.9,"z":-0.6,"rotY":-1.571,"color":"#466fa3"},
    {"id":"p3-desk-2","kind":"desk_pc","floor":1,"x":2.35,"z":2.4,"rotY":1.571},
    {"id":"p3-chair-2","kind":"chair","floor":1,"x":3.05,"z":2.2,"rotY":-1.571,"color":"#b94a48"},
    {"id":"p3-fan-1","kind":"fan","floor":1,"x":3.2,"z":-1.75,"rotY":-7.07,"color":"#d97742"},
    {"id":"water_jug-mxrr1asq-499","kind":"water_jug","floor":1,"x":4.9,"z":-1.95,"rotY":0},
    {"id":"p4-bed-1","kind":"bed","floor":2,"x":-8.05,"z":-6,"rotY":0,"color":"#5b728c"},
    {"id":"p4-bed-2","kind":"bed","floor":2,"x":-5.5,"z":-3.9,"rotY":1.57,"color":"#6f5e53"},
    {"id":"p4-bed-3","kind":"bed","floor":2,"x":-2.45,"z":-4.1,"rotY":-1.571,"color":"#475569"},
    {"id":"p4-desk-1","kind":"desk_pc","floor":2,"x":-4.8,"z":-6.65,"rotY":0},
    {"id":"p4-chair-1","kind":"chair","floor":2,"x":-4.7,"z":-6.1,"rotY":3.142,"color":"#466fa3"},
    {"id":"p4-desk-2","kind":"desk_pc","floor":2,"x":-2.5,"z":-6.4,"rotY":0},
    {"id":"p4-chair-2","kind":"chair","floor":2,"x":-2.4,"z":-5.75,"rotY":3.142,"color":"#4ca968"},
    {"id":"p4-fan-1","kind":"fan","floor":2,"x":-4.6,"z":-4.85,"rotY":-0.4,"color":"#94a3b8"},
    {"id":"p5-bed-1","kind":"bed","floor":2,"x":4.45,"z":-1.55,"rotY":0,"color":"#475569"},
    {"id":"p5-bed-2","kind":"bed","floor":2,"x":4.65,"z":2.25,"rotY":0,"color":"#5b728c"},
    {"id":"p5-fan-1","kind":"fan","floor":2,"x":3.6,"z":-0.2,"rotY":1.571,"color":"#d97742"},
    {"id":"s1-altar-1","kind":"altar_t1","floor":1,"x":-3.15,"z":-0.2,"rotY":0},
    {"id":"s1-chair-1","kind":"chair","floor":1,"x":-1.75,"z":0.2,"rotY":0.1,"color":"#4ca968"},
    {"id":"s1-chair-2","kind":"chair","floor":1,"x":-1.2,"z":0.2,"rotY":-0.05,"color":"#c86d44"},
    {"id":"s1-chair-3","kind":"chair","floor":1,"x":-0.65,"z":0.2,"rotY":0.05,"color":"#b94a48"},
    {"id":"s1-gym-1","kind":"gym_bench","floor":1,"x":0.2,"z":1.6,"rotY":1.571},
    {"id":"s1-jug-stair","kind":"water_jug","floor":1,"x":-8.2,"z":0.6,"rotY":0},
    {"id":"s2-altar-1","kind":"altar_t2","floor":2,"x":1.52,"z":-1.2,"rotY":0},
    {"id":"s2-table-1","kind":"prayer_table","floor":2,"x":-3.4,"z":1.35,"rotY":0}
  ]'::jsonb
)
ON CONFLICT (key) DO NOTHING;

UPDATE public.settings
   SET value = CASE
         WHEN jsonb_typeof(value) <> 'array' OR jsonb_array_length(value) = 0 THEN (
           '[
             {"id":"p1-bed-1","kind":"bed","floor":1,"x":-6.05,"z":-5.5,"rotY":-1.571,"color":"#475569"},
             {"id":"p1-desk-1","kind":"desk_pc","floor":1,"x":-5.35,"z":-3.1,"rotY":-1.571},
             {"id":"p1-chair-1","kind":"chair","floor":1,"x":-5.9,"z":-3.15,"rotY":1.571,"color":"#b94a48"},
             {"id":"p1-fan-1","kind":"fan","floor":1,"x":-7.15,"z":-3.3,"rotY":3.141,"color":"#94a3b8"},
             {"id":"p2-bunk-1","kind":"bunk_bed","floor":1,"x":-3.95,"z":-2.15,"rotY":0,"color":"#5b728c"},
             {"id":"p2-bed-2","kind":"bed","floor":1,"x":-2.9,"z":-3.75,"rotY":-4.713,"color":"#6f5e53"},
             {"id":"p2-desk-1","kind":"desk_pc","floor":1,"x":-0.85,"z":-1.2,"rotY":-3.142},
             {"id":"p2-chair-1","kind":"chair","floor":1,"x":-0.75,"z":-1.8,"rotY":0,"color":"#b94a48"},
             {"id":"p2-desk-2","kind":"desk_pc","floor":1,"x":-2.3,"z":-1.2,"rotY":3.142},
             {"id":"p2-chair-2","kind":"chair","floor":1,"x":-1.7,"z":-1.95,"rotY":0,"color":"#466fa3"},
             {"id":"p2-ward-1","kind":"wardrobe","floor":1,"x":-2.7,"z":-6.65,"rotY":0},
             {"id":"p2-jug-1","kind":"water_jug","floor":1,"x":1.25,"z":-1.9,"rotY":0},
             {"id":"p2-fan-1","kind":"fan","floor":1,"x":-1.3,"z":-3.75,"rotY":-1.047,"color":"#d97742"},
             {"id":"desk_pc-mxrqiy5g-407","kind":"desk_pc","floor":1,"x":-3.75,"z":-5.55,"rotY":-4.713},
             {"id":"chair-mxrqj5uw-778","kind":"chair","floor":1,"x":-3,"z":-5.4,"rotY":-14.139,"color":"#b94a48"},
             {"id":"p3-bed-1","kind":"bed","floor":1,"x":2.65,"z":-3.3,"rotY":0,"color":"#5b728c"},
             {"id":"p3-bed-2","kind":"bed","floor":1,"x":4.8,"z":0.95,"rotY":0,"color":"#475569"},
             {"id":"p3-desk-1","kind":"desk_pc","floor":1,"x":2.25,"z":-0.65,"rotY":-4.713},
             {"id":"p3-chair-1","kind":"chair","floor":1,"x":2.9,"z":-0.6,"rotY":-1.571,"color":"#466fa3"},
             {"id":"p3-desk-2","kind":"desk_pc","floor":1,"x":2.35,"z":2.4,"rotY":1.571},
             {"id":"p3-chair-2","kind":"chair","floor":1,"x":3.05,"z":2.2,"rotY":-1.571,"color":"#b94a48"},
             {"id":"p3-fan-1","kind":"fan","floor":1,"x":3.2,"z":-1.75,"rotY":-7.07,"color":"#d97742"},
             {"id":"water_jug-mxrr1asq-499","kind":"water_jug","floor":1,"x":4.9,"z":-1.95,"rotY":0},
             {"id":"p4-bed-1","kind":"bed","floor":2,"x":-8.05,"z":-6,"rotY":0,"color":"#5b728c"},
             {"id":"p4-bed-2","kind":"bed","floor":2,"x":-5.5,"z":-3.9,"rotY":1.57,"color":"#6f5e53"},
             {"id":"p4-bed-3","kind":"bed","floor":2,"x":-2.45,"z":-4.1,"rotY":-1.571,"color":"#475569"},
             {"id":"p4-desk-1","kind":"desk_pc","floor":2,"x":-4.8,"z":-6.65,"rotY":0},
             {"id":"p4-chair-1","kind":"chair","floor":2,"x":-4.7,"z":-6.1,"rotY":3.142,"color":"#466fa3"},
             {"id":"p4-desk-2","kind":"desk_pc","floor":2,"x":-2.5,"z":-6.4,"rotY":0},
             {"id":"p4-chair-2","kind":"chair","floor":2,"x":-2.4,"z":-5.75,"rotY":3.142,"color":"#4ca968"},
             {"id":"p4-fan-1","kind":"fan","floor":2,"x":-4.6,"z":-4.85,"rotY":-0.4,"color":"#94a3b8"},
             {"id":"p5-bed-1","kind":"bed","floor":2,"x":4.45,"z":-1.55,"rotY":0,"color":"#475569"},
             {"id":"p5-bed-2","kind":"bed","floor":2,"x":4.65,"z":2.25,"rotY":0,"color":"#5b728c"},
             {"id":"p5-fan-1","kind":"fan","floor":2,"x":3.6,"z":-0.2,"rotY":1.571,"color":"#d97742"},
             {"id":"s1-altar-1","kind":"altar_t1","floor":1,"x":-3.15,"z":-0.2,"rotY":0},
             {"id":"s1-chair-1","kind":"chair","floor":1,"x":-1.75,"z":0.2,"rotY":0.1,"color":"#4ca968"},
             {"id":"s1-chair-2","kind":"chair","floor":1,"x":-1.2,"z":0.2,"rotY":-0.05,"color":"#c86d44"},
             {"id":"s1-chair-3","kind":"chair","floor":1,"x":-0.65,"z":0.2,"rotY":0.05,"color":"#b94a48"},
             {"id":"s1-gym-1","kind":"gym_bench","floor":1,"x":0.2,"z":1.6,"rotY":1.571},
             {"id":"s1-jug-stair","kind":"water_jug","floor":1,"x":-8.2,"z":0.6,"rotY":0},
             {"id":"s2-altar-1","kind":"altar_t2","floor":2,"x":1.52,"z":-1.2,"rotY":0},
             {"id":"s2-table-1","kind":"prayer_table","floor":2,"x":-3.4,"z":1.35,"rotY":0}
           ]'::jsonb
         )
         ELSE value
       END,
       default_value = '[
         {"id":"p1-bed-1","kind":"bed","floor":1,"x":-6.05,"z":-5.5,"rotY":-1.571,"color":"#475569"},
         {"id":"p1-desk-1","kind":"desk_pc","floor":1,"x":-5.35,"z":-3.1,"rotY":-1.571},
         {"id":"p1-chair-1","kind":"chair","floor":1,"x":-5.9,"z":-3.15,"rotY":1.571,"color":"#b94a48"},
         {"id":"p1-fan-1","kind":"fan","floor":1,"x":-7.15,"z":-3.3,"rotY":3.141,"color":"#94a3b8"},
         {"id":"p2-bunk-1","kind":"bunk_bed","floor":1,"x":-3.95,"z":-2.15,"rotY":0,"color":"#5b728c"},
         {"id":"p2-bed-2","kind":"bed","floor":1,"x":-2.9,"z":-3.75,"rotY":-4.713,"color":"#6f5e53"},
         {"id":"p2-desk-1","kind":"desk_pc","floor":1,"x":-0.85,"z":-1.2,"rotY":-3.142},
         {"id":"p2-chair-1","kind":"chair","floor":1,"x":-0.75,"z":-1.8,"rotY":0,"color":"#b94a48"},
         {"id":"p2-desk-2","kind":"desk_pc","floor":1,"x":-2.3,"z":-1.2,"rotY":3.142},
         {"id":"p2-chair-2","kind":"chair","floor":1,"x":-1.7,"z":-1.95,"rotY":0,"color":"#466fa3"},
         {"id":"p2-ward-1","kind":"wardrobe","floor":1,"x":-2.7,"z":-6.65,"rotY":0},
         {"id":"p2-jug-1","kind":"water_jug","floor":1,"x":1.25,"z":-1.9,"rotY":0},
         {"id":"p2-fan-1","kind":"fan","floor":1,"x":-1.3,"z":-3.75,"rotY":-1.047,"color":"#d97742"},
         {"id":"desk_pc-mxrqiy5g-407","kind":"desk_pc","floor":1,"x":-3.75,"z":-5.55,"rotY":-4.713},
         {"id":"chair-mxrqj5uw-778","kind":"chair","floor":1,"x":-3,"z":-5.4,"rotY":-14.139,"color":"#b94a48"},
         {"id":"p3-bed-1","kind":"bed","floor":1,"x":2.65,"z":-3.3,"rotY":0,"color":"#5b728c"},
         {"id":"p3-bed-2","kind":"bed","floor":1,"x":4.8,"z":0.95,"rotY":0,"color":"#475569"},
         {"id":"p3-desk-1","kind":"desk_pc","floor":1,"x":2.25,"z":-0.65,"rotY":-4.713},
         {"id":"p3-chair-1","kind":"chair","floor":1,"x":2.9,"z":-0.6,"rotY":-1.571,"color":"#466fa3"},
         {"id":"p3-desk-2","kind":"desk_pc","floor":1,"x":2.35,"z":2.4,"rotY":1.571},
         {"id":"p3-chair-2","kind":"chair","floor":1,"x":3.05,"z":2.2,"rotY":-1.571,"color":"#b94a48"},
         {"id":"p3-fan-1","kind":"fan","floor":1,"x":3.2,"z":-1.75,"rotY":-7.07,"color":"#d97742"},
         {"id":"water_jug-mxrr1asq-499","kind":"water_jug","floor":1,"x":4.9,"z":-1.95,"rotY":0},
         {"id":"p4-bed-1","kind":"bed","floor":2,"x":-8.05,"z":-6,"rotY":0,"color":"#5b728c"},
         {"id":"p4-bed-2","kind":"bed","floor":2,"x":-5.5,"z":-3.9,"rotY":1.57,"color":"#6f5e53"},
         {"id":"p4-bed-3","kind":"bed","floor":2,"x":-2.45,"z":-4.1,"rotY":-1.571,"color":"#475569"},
         {"id":"p4-desk-1","kind":"desk_pc","floor":2,"x":-4.8,"z":-6.65,"rotY":0},
         {"id":"p4-chair-1","kind":"chair","floor":2,"x":-4.7,"z":-6.1,"rotY":3.142,"color":"#466fa3"},
         {"id":"p4-desk-2","kind":"desk_pc","floor":2,"x":-2.5,"z":-6.4,"rotY":0},
         {"id":"p4-chair-2","kind":"chair","floor":2,"x":-2.4,"z":-5.75,"rotY":3.142,"color":"#4ca968"},
         {"id":"p4-fan-1","kind":"fan","floor":2,"x":-4.6,"z":-4.85,"rotY":-0.4,"color":"#94a3b8"},
         {"id":"p5-bed-1","kind":"bed","floor":2,"x":4.45,"z":-1.55,"rotY":0,"color":"#475569"},
         {"id":"p5-bed-2","kind":"bed","floor":2,"x":4.65,"z":2.25,"rotY":0,"color":"#5b728c"},
         {"id":"p5-fan-1","kind":"fan","floor":2,"x":3.6,"z":-0.2,"rotY":1.571,"color":"#d97742"},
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
   AND (
     jsonb_typeof(value) <> 'array'
     OR default_value IS NULL
     OR jsonb_typeof(default_value) <> 'array'
     OR default_value = '[]'::jsonb
   );

CREATE OR REPLACE FUNCTION app.fn_public_tour_3d_furniture()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, app, pg_temp
AS $$
  SELECT COALESCE(
    (SELECT value FROM public.settings WHERE key = 'org.tour_3d_furniture'),
    '[]'::jsonb
  )
$$;
COMMENT ON FUNCTION app.fn_public_tour_3d_furniture() IS
  'Đọc bố cục nội thất 3D (org.tour_3d_furniture) cho trang Tham quan 3D công khai.';

ALTER FUNCTION app.fn_public_tour_3d_furniture() OWNER TO luuxa_definer;
REVOKE ALL ON FUNCTION app.fn_public_tour_3d_furniture() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.fn_public_tour_3d_furniture() TO luuxa_app, luuxa_worker, luuxa_definer, luuxa_owner;

COMMIT;
