-- =====================================================================
-- 1073 — HỌC TẬP v3: NĂM HỌC LỊCH SỬ, ĐH NHA TRANG (NTU), MÔN MIỄN/ĐẠT/ĐIỀU KIỆN,
--        THI LẦN 2 & KHỬ TRÙNG HỌC LẠI KHI TÍNH GPA TÍCH LŨY.
--   • Chạy SAU 1072. Idempotent.
--   • Seed năm học 2020-2021..2026-2027 (HK1, HK2, HE) — giữ nguyên is_current hiện có.
--   • Seed trường ĐH Nha Trang (NTU) + thang điểm NTU_10_LETTER (11 bậc +/−, 5 bậc xếp loại).
--   • Mở rộng grade_records: result_type ('graded'|'exempt'|'pass'|'fail'),
--     exclude_from_gpa (cho phép SV tự đánh dấu môn điều kiện GDTC/GDQP),
--     second_final_score (điểm thi lần 2).
--   • Nâng cấp fn_recompute_gpa(): khử trùng theo course_id ở GPA tích lũy
--     (ưu tiên Đạt → điểm hệ 4 cao nhất → điểm hệ 10 cao nhất → kỳ mới nhất).
-- =====================================================================
BEGIN;

-- 1. Năm học & học kỳ lịch sử (bảo toàn is_current của năm học hiện hành)
INSERT INTO public.academic_years (code, name, starts_on, ends_on, is_current) VALUES
  ('2020-2021', 'Năm học 2020 – 2021', DATE '2020-08-15', DATE '2021-08-14', false),
  ('2021-2022', 'Năm học 2021 – 2022', DATE '2021-08-15', DATE '2022-08-14', false),
  ('2022-2023', 'Năm học 2022 – 2023', DATE '2022-08-15', DATE '2023-08-14', false),
  ('2023-2024', 'Năm học 2023 – 2024', DATE '2023-08-15', DATE '2024-08-14', false),
  ('2024-2025', 'Năm học 2024 – 2025', DATE '2024-08-15', DATE '2025-08-14', false),
  ('2025-2026', 'Năm học 2025 – 2026', DATE '2025-08-15', DATE '2026-08-14', false),
  ('2026-2027', 'Năm học 2026 – 2027', DATE '2026-08-15', DATE '2027-08-14', false)
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.semesters (academic_year_id, code, name, ordinal, starts_on, ends_on)
SELECT ay.id, x.code, x.name, x.ordinal,
       make_date(split_part(ay.code, '-', 1)::int + x.start_yoff, x.start_m, x.start_d),
       make_date(split_part(ay.code, '-', 1)::int + x.end_yoff,   x.end_m,   x.end_d)
  FROM public.academic_years ay
  CROSS JOIN (VALUES
    ('HK1', 'Học kỳ 1',  1, 0, 9,  1, 1, 1, 15),
    ('HK2', 'Học kỳ 2',  2, 1, 2,  1, 1, 6, 15),
    ('HE',  'Học kỳ hè', 3, 1, 6, 16, 1, 8, 14)
  ) AS x(code, name, ordinal, start_yoff, start_m, start_d, end_yoff, end_m, end_d)
 WHERE ay.code IN ('2020-2021','2021-2022','2022-2023','2023-2024','2024-2025','2025-2026','2026-2027')
ON CONFLICT (academic_year_id, code) DO NOTHING;

-- 2. Seed Trường Đại học Nha Trang (NTU) & thang điểm NTU_10_LETTER
DO $$
DECLARE
  v_ntu_id   uuid;
  v_scale_id uuid;
BEGIN
  SELECT u.id INTO v_ntu_id
    FROM public.universities u
   WHERE u.deleted_at IS NULL
     AND (u.code = 'NTU' OR app.norm_text(u.name) LIKE '%nha trang%')
   ORDER BY (u.code = 'NTU') DESC
   LIMIT 1;

  IF v_ntu_id IS NULL THEN
    INSERT INTO public.universities (code, name, short_name, city, is_active)
    VALUES ('NTU', 'Trường Đại học Nha Trang', 'ĐH Nha Trang', 'Nha Trang', true)
    RETURNING id INTO v_ntu_id;
  END IF;

  SELECT s.id INTO v_scale_id
    FROM public.grade_scales s
   WHERE s.university_id = v_ntu_id
     AND s.is_active
   LIMIT 1;

  IF v_scale_id IS NULL THEN
    SELECT s.id INTO v_scale_id
      FROM public.grade_scales s
     WHERE s.code = 'NTU_10_LETTER'
     LIMIT 1;
  END IF;

  IF v_scale_id IS NULL THEN
    INSERT INTO public.grade_scales (
      university_id, code, name, max_score,
      process_weight_pct, final_weight_pct,
      round_decimals, rounding_mode,
      gpa_scale_max, gpa4_mode,
      effective_from, is_active
    )
    VALUES (
      v_ntu_id,
      'NTU_10_LETTER',
      'Thang điểm tín chỉ ĐH Nha Trang (A, A-, B+, B, B-, C+, C, C-, D+, D, F)',
      10,
      50, 50,
      1, 'half_up',
      4.0, 'from_letter',
      DATE '2000-01-01', true
    )
    RETURNING id INTO v_scale_id;

    INSERT INTO public.grade_scale_bands (scale_id, letter, min_score, gpa_points, is_pass, counts_in_gpa, sort_order) VALUES
      (v_scale_id, 'A',  9.0, 4.0, true,  true, 10),
      (v_scale_id, 'A-', 8.5, 3.7, true,  true, 20),
      (v_scale_id, 'B+', 8.0, 3.3, true,  true, 30),
      (v_scale_id, 'B',  7.0, 3.0, true,  true, 40),
      (v_scale_id, 'B-', 6.5, 2.7, true,  true, 50),
      (v_scale_id, 'C+', 6.0, 2.3, true,  true, 60),
      (v_scale_id, 'C',  5.5, 2.0, true,  true, 70),
      (v_scale_id, 'C-', 5.0, 1.7, true,  true, 80),
      (v_scale_id, 'D+', 4.5, 1.3, true,  true, 90),
      (v_scale_id, 'D',  4.0, 1.0, true,  true, 100),
      (v_scale_id, 'F',  0.0, 0.0, false, true, 110)
    ON CONFLICT DO NOTHING;

    INSERT INTO public.grade_rank_bands (scale_id, label_vi, min_gpa4, sort_order) VALUES
      (v_scale_id, 'Xuất sắc',    3.60, 10),
      (v_scale_id, 'Giỏi',        3.20, 20),
      (v_scale_id, 'Khá',         2.50, 30),
      (v_scale_id, 'Trung bình',  2.00, 40),
      (v_scale_id, 'Cần cố gắng', 0.00, 50)
    ON CONFLICT DO NOTHING;
  END IF;
END
$$;

-- 3. Mở rộng grade_records
ALTER TABLE public.grade_records
  ADD COLUMN IF NOT EXISTS result_type        text         NOT NULL DEFAULT 'graded',
  ADD COLUMN IF NOT EXISTS exclude_from_gpa   boolean      NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS second_final_score numeric(5,2);

COMMENT ON COLUMN public.grade_records.result_type IS
  'Loại kết quả môn: graded (chấm điểm số), exempt (Miễn học/Bảo lưu), pass (Đạt/P), fail (Không đạt/KĐ).';
COMMENT ON COLUMN public.grade_records.exclude_from_gpa IS
  'true = sinh viên đánh dấu môn điều kiện không tính vào GPA (VD: GDTC, GDQP).';
COMMENT ON COLUMN public.grade_records.second_final_score IS
  'Điểm thi kết thúc học phần lần 2 (nếu có); lấy GREATEST với lần 1 khi tính tổng kết.';

ALTER TABLE public.grade_records DROP CONSTRAINT IF EXISTS ck_grade_records__result_type;
ALTER TABLE public.grade_records
  ADD CONSTRAINT ck_grade_records__result_type CHECK (result_type IN ('graded', 'exempt', 'pass', 'fail'));

ALTER TABLE public.grade_records DROP CONSTRAINT IF EXISTS ck_grade_records__scores;
ALTER TABLE public.grade_records
  ADD CONSTRAINT ck_grade_records__scores CHECK (
    (process_score IS NULL OR process_score >= 0)
    AND (midterm_score IS NULL OR midterm_score >= 0)
    AND (final_score IS NULL OR final_score >= 0)
    AND (second_final_score IS NULL OR second_final_score >= 0)
    AND (official_total_score IS NULL OR official_total_score >= 0)
  );

ALTER TABLE public.grade_records DROP CONSTRAINT IF EXISTS ck_grade_records__has_score;
ALTER TABLE public.grade_records
  ADD CONSTRAINT ck_grade_records__has_score CHECK (
    result_type IN ('exempt', 'pass', 'fail')
    OR process_score IS NOT NULL
    OR midterm_score IS NOT NULL
    OR final_score IS NOT NULL
    OR second_final_score IS NOT NULL
    OR official_total_score IS NOT NULL
  );

-- 4. Trigger kiểm tra nộp bảng điểm: chỉ yêu cầu total_score cho môn chấm điểm số
CREATE OR REPLACE FUNCTION app.tg_academic_record_rules()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, app, pg_temp
AS $$
DECLARE
  v_n        integer;
  v_missing  integer;
  v_owner    uuid;
  v_dup      integer;
BEGIN
  IF NEW.status = OLD.status THEN
    RETURN NEW;
  END IF;
  IF NEW.status = 'submitted' THEN
    SELECT COUNT(*),
           COUNT(*) FILTER (WHERE g.result_type = 'graded' AND g.total_score IS NULL)
      INTO v_n, v_missing
      FROM public.grade_records g
     WHERE g.record_id = NEW.id;
    IF v_n = 0 THEN
      RAISE EXCEPTION 'BR-ACAD-04: bảng điểm phải có ít nhất một môn trước khi nộp.' USING ERRCODE = 'check_violation';
    END IF;
    IF v_missing > 0 THEN
      RAISE EXCEPTION 'BR-ACAD-04: còn % môn chưa đủ điểm tổng kết để nộp xác minh.', v_missing USING ERRCODE = 'check_violation';
    END IF;
    IF NOT COALESCE(NEW.no_evidence, false) THEN
      IF NOT EXISTS (
        SELECT 1 FROM public.media_attachments ma
         WHERE ma.entity_type = 'academic_record' AND ma.entity_id = NEW.id AND ma.purpose = 'transcript'
      ) THEN
        RAISE EXCEPTION 'BR-ACAD-04: phải đính kèm ảnh/bản chụp bảng điểm làm minh chứng trước khi nộp (hoặc tích xác nhận không có hình ảnh).' USING ERRCODE = 'check_violation';
      END IF;
    END IF;
    SELECT COUNT(*) INTO v_dup
      FROM public.media_attachments ma
      JOIN public.storage_files f ON f.id = ma.file_id
      JOIN public.media_attachments ma2 ON ma2.file_id <> ma.file_id AND ma2.entity_type = 'academic_record' AND ma2.entity_id <> NEW.id
      JOIN public.storage_files f2 ON f2.id = ma2.file_id AND f2.sha256 = f.sha256
      JOIN public.academic_records ar2 ON ar2.id = ma2.entity_id AND ar2.member_id <> NEW.member_id
     WHERE ma.entity_type = 'academic_record' AND ma.entity_id = NEW.id AND f.sha256 IS NOT NULL;
    IF v_dup > 0 THEN
      RAISE EXCEPTION 'BR-ACAD-05: minh chứng trùng hoàn toàn với minh chứng của thành viên khác.' USING ERRCODE = 'check_violation';
    END IF;
    NEW.submitted_at := now();
    NEW.reject_reason := NULL;
  ELSIF NEW.status = 'verified' THEN
    SELECT m.user_id INTO v_owner FROM public.members m WHERE m.id = NEW.member_id;
    IF app.current_user_id() IS NOT NULL THEN
      IF v_owner IS NOT DISTINCT FROM app.current_user_id() THEN
        RAISE EXCEPTION 'BR-ACAD-02: không được tự xác minh bảng điểm của chính mình.' USING ERRCODE = 'check_violation';
      END IF;
      IF NOT app.has_permission('academic.verify') THEN
        RAISE EXCEPTION 'Không có quyền xác minh bảng điểm.' USING ERRCODE = 'insufficient_privilege';
      END IF;
    END IF;
    NEW.verified_at := now();
    NEW.verified_by := COALESCE(app.current_user_id(), NEW.verified_by);
  ELSIF NEW.status = 'draft' THEN
    NEW.verified_at := NULL; NEW.verified_by := NULL; NEW.submitted_at := NULL;
  END IF;
  RETURN NEW;
END
$$;

ALTER FUNCTION app.tg_academic_record_rules() OWNER TO luuxa_definer;
REVOKE ALL ON FUNCTION app.tg_academic_record_rules() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.tg_academic_record_rules() TO luuxa_app, luuxa_worker, luuxa_definer, luuxa_owner;

-- 5. Trigger tính điểm tổng kết môn: hỗ trợ result_type, exclude_from_gpa, second_final_score
CREATE OR REPLACE FUNCTION app.tg_grade_record_compute()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, app, pg_temp
AS $$
DECLARE
  v_rec    public.academic_records%ROWTYPE;
  v_scale  public.grade_scales%ROWTYPE;
  v_band   public.grade_scale_bands%ROWTYPE;
  v_excl   boolean;
  v_final  numeric;
  v_total  numeric;
  v_w_sum  numeric;
BEGIN
  SELECT * INTO v_rec FROM public.academic_records ar WHERE ar.id = NEW.record_id;
  IF v_rec.status IN ('submitted', 'verified')
     AND NOT (app.is_system_caller() AND COALESCE(current_setting('app.academic_unlock', true), '') = 'on') THEN
    RAISE EXCEPTION 'BR-ACAD-03: bảng điểm đã nộp/xác minh — trả về bản nháp trước khi sửa (mọi thay đổi được ghi audit).' USING ERRCODE = 'check_violation';
  END IF;

  IF COALESCE(NEW.result_type, 'graded') IN ('exempt', 'pass', 'fail') THEN
    NEW.total_score   := NULL;
    NEW.letter_grade  := CASE NEW.result_type
                           WHEN 'exempt' THEN 'Miễn'
                           WHEN 'pass'   THEN 'P'
                           ELSE 'KĐ'
                         END;
    NEW.gpa_points    := NULL;
    NEW.is_pass       := (NEW.result_type <> 'fail');
    NEW.counts_in_gpa := false;
    NEW.updated_at    := now();
    RETURN NEW;
  END IF;

  SELECT * INTO v_scale FROM public.grade_scales s WHERE s.id = v_rec.scale_id;
  v_final := GREATEST(NEW.final_score, NEW.second_final_score);

  IF COALESCE(NEW.process_score, 0) > v_scale.max_score
     OR COALESCE(NEW.midterm_score, 0) > v_scale.max_score
     OR COALESCE(v_final, 0) > v_scale.max_score
     OR COALESCE(NEW.official_total_score, 0) > v_scale.max_score THEN
    RAISE EXCEPTION 'Điểm vượt thang tối đa % của thang "%".', v_scale.max_score, v_scale.name USING ERRCODE = 'check_violation';
  END IF;

  IF NEW.official_total_score IS NOT NULL THEN
    v_total := NEW.official_total_score;
  ELSIF NEW.process_weight_pct IS NOT NULL
        OR NEW.midterm_weight_pct IS NOT NULL
        OR NEW.final_weight_pct IS NOT NULL THEN
    v_w_sum := (CASE WHEN NEW.process_score IS NOT NULL THEN COALESCE(NEW.process_weight_pct, 0) ELSE 0 END)
             + (CASE WHEN NEW.midterm_score IS NOT NULL THEN COALESCE(NEW.midterm_weight_pct, 0) ELSE 0 END)
             + (CASE WHEN v_final IS NOT NULL THEN COALESCE(NEW.final_weight_pct, 0) ELSE 0 END);
    IF v_w_sum > 0 THEN
      v_total := (
          (CASE WHEN NEW.process_score IS NOT NULL THEN NEW.process_score * COALESCE(NEW.process_weight_pct, 0) ELSE 0 END)
        + (CASE WHEN NEW.midterm_score IS NOT NULL THEN NEW.midterm_score * COALESCE(NEW.midterm_weight_pct, 0) ELSE 0 END)
        + (CASE WHEN v_final IS NOT NULL THEN v_final * COALESCE(NEW.final_weight_pct, 0) ELSE 0 END)
      ) / v_w_sum;
    ELSIF v_final IS NOT NULL THEN
      v_total := v_final;
    ELSE
      v_total := NULL;
    END IF;
  ELSIF NEW.process_score IS NULL AND NEW.midterm_score IS NULL THEN
    v_total := v_final;
  ELSIF v_final IS NULL THEN
    v_total := NULL;
  ELSIF NEW.midterm_score IS NULL THEN
    v_total := (NEW.process_score * v_scale.process_weight_pct + v_final * v_scale.final_weight_pct) / 100.0;
  ELSIF NEW.process_score IS NULL THEN
    v_total := (NEW.midterm_score * v_scale.process_weight_pct + v_final * v_scale.final_weight_pct) / 100.0;
  ELSE
    v_total := (
      NEW.process_score * (v_scale.process_weight_pct / 2.0)
      + NEW.midterm_score * (v_scale.process_weight_pct / 2.0)
      + v_final * v_scale.final_weight_pct
    ) / 100.0;
  END IF;

  IF v_total IS NULL THEN
    NEW.total_score   := NULL;
    NEW.letter_grade  := NULL;
    NEW.gpa_points    := NULL;
    NEW.is_pass       := NULL;
    NEW.counts_in_gpa := false;
    NEW.updated_at    := now();
    RETURN NEW;
  END IF;

  v_total := CASE v_scale.rounding_mode
               WHEN 'truncate' THEN trunc(v_total, v_scale.round_decimals)
               ELSE round(v_total, v_scale.round_decimals)
             END;
  NEW.total_score := v_total;

  SELECT * INTO v_band
    FROM public.grade_scale_bands b
   WHERE b.scale_id = v_scale.id AND b.min_score <= v_total
   ORDER BY b.min_score DESC
   LIMIT 1;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Thang điểm "%" chưa có bậc điểm chữ phù hợp cho điểm %.', v_scale.name, v_total USING ERRCODE = 'no_data_found';
  END IF;
  SELECT c.excluded_from_gpa INTO v_excl FROM public.courses c WHERE c.id = NEW.course_id;
  NEW.letter_grade  := v_band.letter;
  NEW.gpa_points    := v_band.gpa_points;
  NEW.is_pass       := v_band.is_pass;
  NEW.counts_in_gpa := v_band.counts_in_gpa
                   AND NOT COALESCE(v_excl, false)
                   AND NOT COALESCE(NEW.exclude_from_gpa, false);
  NEW.updated_at    := now();
  RETURN NEW;
END
$$;

ALTER FUNCTION app.tg_grade_record_compute() OWNER TO luuxa_definer;
REVOKE ALL ON FUNCTION app.tg_grade_record_compute() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.tg_grade_record_compute() TO luuxa_app, luuxa_worker, luuxa_definer, luuxa_owner;

-- 6. Nâng cấp app.fn_recompute_gpa(): khử trùng theo course_id cho GPA tích lũy
CREATE OR REPLACE FUNCTION app.fn_recompute_gpa(p_member_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, app, pg_temp
AS $$
BEGIN
  DELETE FROM public.gpa_snapshots WHERE member_id = p_member_id;

  INSERT INTO public.gpa_snapshots (
    member_id, scope, as_of_semester_id,
    credits_attempted, credits_passed, failed_courses,
    gpa10, gpa4, rank_label, includes_unverified
  )
  WITH base AS (
    SELECT ar.semester_id,
           sem.starts_on,
           ar.scale_id,
           ar.status,
           gr.course_id,
           gr.credits,
           gr.total_score,
           gr.gpa_points,
           gr.is_pass,
           gr.counts_in_gpa,
           gs.gpa4_mode,
           gs.max_score
      FROM public.academic_records ar
      JOIN public.semesters sem    ON sem.id = ar.semester_id
      JOIN public.grade_records gr ON gr.record_id = ar.id
      JOIN public.grade_scales gs  ON gs.id = ar.scale_id
     WHERE ar.member_id = p_member_id
       AND ar.status IN ('submitted', 'verified')
  ),
  sems AS (
    SELECT DISTINCT semester_id, starts_on, scale_id
      FROM base
  ),
  per_sem AS (
    SELECT semester_id, starts_on, scale_id,
           COALESCE(SUM(credits) FILTER (WHERE counts_in_gpa), 0)                     AS cr_att,
           COALESCE(SUM(credits) FILTER (WHERE counts_in_gpa AND is_pass), 0)         AS cr_pass,
           COUNT(*) FILTER (WHERE NOT COALESCE(is_pass, true))                        AS failed,
           COALESCE(SUM(total_score * credits) FILTER (WHERE counts_in_gpa), 0)       AS w10,
           COALESCE(SUM((CASE WHEN gpa4_mode = 'linear' THEN total_score / max_score * 4 ELSE gpa_points END) * credits)
                    FILTER (WHERE counts_in_gpa), 0)                                  AS w4,
           bool_or(status <> 'verified')                                              AS unverified
      FROM base
     GROUP BY semester_id, starts_on, scale_id
  ),
  cum_dedup AS (
    SELECT s.semester_id AS as_of_semester_id,
           s.scale_id,
           d.credits,
           d.total_score,
           d.gpa_points,
           d.is_pass,
           d.counts_in_gpa,
           d.gpa4_mode,
           d.max_score
      FROM sems s
      CROSS JOIN LATERAL (
        SELECT DISTINCT ON (b.course_id)
               b.course_id,
               b.credits,
               b.total_score,
               b.gpa_points,
               b.is_pass,
               b.counts_in_gpa,
               b.gpa4_mode,
               b.max_score
          FROM base b
         WHERE b.starts_on <= s.starts_on
         ORDER BY b.course_id,
                  COALESCE(b.is_pass, false) DESC,
                  COALESCE(b.gpa_points, -1) DESC,
                  COALESCE(b.total_score, -1) DESC,
                  b.starts_on DESC
      ) d
  ),
  cum_agg AS (
    SELECT s.semester_id,
           s.scale_id,
           COALESCE(SUM(cd.credits) FILTER (WHERE cd.counts_in_gpa), 0)                     AS c_att,
           COALESCE(SUM(cd.credits) FILTER (WHERE cd.counts_in_gpa AND cd.is_pass), 0)      AS c_pass,
           COUNT(*) FILTER (WHERE NOT COALESCE(cd.is_pass, true))                           AS c_failed,
           COALESCE(SUM(cd.total_score * cd.credits) FILTER (WHERE cd.counts_in_gpa), 0)    AS c_w10,
           COALESCE(SUM((CASE WHEN cd.gpa4_mode = 'linear' THEN cd.total_score / cd.max_score * 4 ELSE cd.gpa_points END) * cd.credits)
                    FILTER (WHERE cd.counts_in_gpa), 0)                                     AS c_w4,
           COALESCE((SELECT bool_or(b2.status <> 'verified') FROM base b2 WHERE b2.starts_on <= s.starts_on), false) AS c_unverified
      FROM sems s
      LEFT JOIN cum_dedup cd ON cd.as_of_semester_id = s.semester_id
     GROUP BY s.semester_id, s.scale_id, s.starts_on
  ),
  flat AS (
    SELECT semester_id, scale_id, 'semester'::text AS scope, cr_att AS att, cr_pass AS pas, failed AS fl,
           CASE WHEN cr_att > 0 THEN round(w10 / cr_att, 2) END AS g10,
           CASE WHEN cr_att > 0 THEN round(w4 / cr_att, 2) END  AS g4,
           unverified AS unv
      FROM per_sem
    UNION ALL
    SELECT semester_id, scale_id, 'cumulative', c_att, c_pass, c_failed,
           CASE WHEN c_att > 0 THEN round(c_w10 / c_att, 2) END,
           CASE WHEN c_att > 0 THEN round(c_w4 / c_att, 2) END,
           c_unverified
      FROM cum_agg
  )
  SELECT p_member_id, f.scope, f.semester_id, f.att, f.pas, f.fl::integer, f.g10, f.g4,
         (SELECT rb.label_vi FROM public.grade_rank_bands rb
           WHERE rb.scale_id = f.scale_id AND f.g4 IS NOT NULL AND rb.min_gpa4 <= f.g4
           ORDER BY rb.min_gpa4 DESC LIMIT 1),
         f.unv
    FROM flat f;
END
$$;

ALTER FUNCTION app.fn_recompute_gpa(uuid) OWNER TO luuxa_definer;
REVOKE ALL ON FUNCTION app.fn_recompute_gpa(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.fn_recompute_gpa(uuid) TO luuxa_app, luuxa_worker, luuxa_definer, luuxa_owner;

-- 7. Tính lại gpa_snapshots cho toàn bộ thành viên hiện có bảng điểm
DO $$
DECLARE
  v_mid uuid;
BEGIN
  FOR v_mid IN SELECT DISTINCT ar.member_id FROM public.academic_records ar LOOP
    PERFORM app.fn_recompute_gpa(v_mid);
  END LOOP;
END
$$;

COMMIT;
