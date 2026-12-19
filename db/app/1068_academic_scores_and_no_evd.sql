-- =====================================================================
-- 1068 — HỌC TẬP: KHÔNG BẮT BUỘC ẢNH MINH CHỨNG (Ô TÍCH) + 3 CỘT QT, GK, CUỐI KỲ + % TRỌNG SỐ TỪNG MÔN.
--   • Chạy SAU 1067. Idempotent.
--   • academic_records.no_evidence: true = sinh viên xác nhận không có hình ảnh bảng điểm (cho phép nộp không cần ảnh).
--   • grade_records: thêm midterm_score, process_weight_pct, midterm_weight_pct, final_weight_pct.
--   • Cho phép môn chỉ có 1 cột điểm (QT/GK/CK/TK trường) và tự tính theo trọng số riêng của môn (hoặc thang mặc định).
-- =====================================================================
BEGIN;

-- 1. Cờ xác nhận không có ảnh minh chứng trên academic_records
ALTER TABLE public.academic_records
  ADD COLUMN IF NOT EXISTS no_evidence boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.academic_records.no_evidence IS
  'true = sinh viên xác nhận chưa/không có hình ảnh bảng điểm minh chứng (cho phép nộp không cần media_attachments).';

-- 2. Mở rộng grade_records: Giữa kỳ + % trọng số từng loại điểm
ALTER TABLE public.grade_records
  ADD COLUMN IF NOT EXISTS midterm_score      numeric(5,2),
  ADD COLUMN IF NOT EXISTS process_weight_pct numeric(5,2),
  ADD COLUMN IF NOT EXISTS midterm_weight_pct numeric(5,2),
  ADD COLUMN IF NOT EXISTS final_weight_pct   numeric(5,2);

ALTER TABLE public.grade_records DROP CONSTRAINT IF EXISTS ck_grade_records__scores;
ALTER TABLE public.grade_records
  ADD CONSTRAINT ck_grade_records__scores CHECK (
    (process_score IS NULL OR process_score >= 0)
    AND (midterm_score IS NULL OR midterm_score >= 0)
    AND (final_score IS NULL OR final_score >= 0)
    AND (official_total_score IS NULL OR official_total_score >= 0)
  );

ALTER TABLE public.grade_records DROP CONSTRAINT IF EXISTS ck_grade_records__has_score;
ALTER TABLE public.grade_records
  ADD CONSTRAINT ck_grade_records__has_score CHECK (
    process_score IS NOT NULL
    OR midterm_score IS NOT NULL
    OR final_score IS NOT NULL
    OR official_total_score IS NOT NULL
  );

ALTER TABLE public.grade_records DROP CONSTRAINT IF EXISTS ck_grade_records__weights;
ALTER TABLE public.grade_records
  ADD CONSTRAINT ck_grade_records__weights CHECK (
    (process_weight_pct IS NULL OR (process_weight_pct >= 0 AND process_weight_pct <= 100))
    AND (midterm_weight_pct IS NULL OR (midterm_weight_pct >= 0 AND midterm_weight_pct <= 100))
    AND (final_weight_pct IS NULL OR (final_weight_pct >= 0 AND final_weight_pct <= 100))
    AND (COALESCE(process_weight_pct, 0) + COALESCE(midterm_weight_pct, 0) + COALESCE(final_weight_pct, 0) <= 100)
  );

-- 3. Trigger kiểm tra nộp bảng điểm: chỉ bắt buộc ảnh khi NOT no_evidence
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
    SELECT COUNT(*), COUNT(*) FILTER (WHERE g.total_score IS NULL)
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

-- 4. Trigger tính điểm tổng kết môn: hỗ trợ QT + GK + CK + % trọng số từng môn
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
  v_total  numeric;
  v_w_sum  numeric;
BEGIN
  SELECT * INTO v_rec FROM public.academic_records ar WHERE ar.id = NEW.record_id;
  IF v_rec.status IN ('submitted', 'verified')
     AND NOT (app.is_system_caller() AND COALESCE(current_setting('app.academic_unlock', true), '') = 'on') THEN
    RAISE EXCEPTION 'BR-ACAD-03: bảng điểm đã nộp/xác minh — trả về bản nháp trước khi sửa (mọi thay đổi được ghi audit).' USING ERRCODE = 'check_violation';
  END IF;
  SELECT * INTO v_scale FROM public.grade_scales s WHERE s.id = v_rec.scale_id;
  IF COALESCE(NEW.process_score, 0) > v_scale.max_score
     OR COALESCE(NEW.midterm_score, 0) > v_scale.max_score
     OR COALESCE(NEW.final_score, 0) > v_scale.max_score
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
             + (CASE WHEN NEW.final_score IS NOT NULL THEN COALESCE(NEW.final_weight_pct, 0) ELSE 0 END);
    IF v_w_sum > 0 THEN
      v_total := (
          (CASE WHEN NEW.process_score IS NOT NULL THEN NEW.process_score * COALESCE(NEW.process_weight_pct, 0) ELSE 0 END)
        + (CASE WHEN NEW.midterm_score IS NOT NULL THEN NEW.midterm_score * COALESCE(NEW.midterm_weight_pct, 0) ELSE 0 END)
        + (CASE WHEN NEW.final_score IS NOT NULL THEN NEW.final_score * COALESCE(NEW.final_weight_pct, 0) ELSE 0 END)
      ) / v_w_sum;
    ELSIF NEW.final_score IS NOT NULL THEN
      v_total := NEW.final_score;
    ELSE
      v_total := NULL;
    END IF;
  ELSIF NEW.process_score IS NULL AND NEW.midterm_score IS NULL THEN
    v_total := NEW.final_score;
  ELSIF NEW.final_score IS NULL THEN
    v_total := NULL;
  ELSIF NEW.midterm_score IS NULL THEN
    v_total := (NEW.process_score * v_scale.process_weight_pct + NEW.final_score * v_scale.final_weight_pct) / 100.0;
  ELSIF NEW.process_score IS NULL THEN
    v_total := (NEW.midterm_score * v_scale.process_weight_pct + NEW.final_score * v_scale.final_weight_pct) / 100.0;
  ELSE
    v_total := (
      NEW.process_score * (v_scale.process_weight_pct / 2.0)
      + NEW.midterm_score * (v_scale.process_weight_pct / 2.0)
      + NEW.final_score * v_scale.final_weight_pct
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
  NEW.counts_in_gpa := v_band.counts_in_gpa AND NOT COALESCE(v_excl, false);
  NEW.updated_at    := now();
  RETURN NEW;
END
$$;

ALTER FUNCTION app.tg_grade_record_compute() OWNER TO luuxa_definer;
REVOKE ALL ON FUNCTION app.tg_grade_record_compute() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.tg_grade_record_compute() TO luuxa_app, luuxa_worker, luuxa_definer, luuxa_owner;

COMMIT;
