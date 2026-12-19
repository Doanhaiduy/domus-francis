-- =====================================================================
-- 1070 — CHECK-IN ĐI LỄ: BỎ BẮT BUỘC ẢNH (EVD) + NHẮC BUỔI SÁNG (~9H) + ADMIN/TRƯỞNG NHÀ CHECK-IN BÙ.
--   • Chạy SAU 1069. Idempotent.
--   • app.fn_mass_checkin_needs_photo() → luôn false (ảnh minh chứng là tùy chọn).
--   • Mở rộng liturgy_notice_log.kind thêm 'checkin_morning' (nhắc sáng Chúa Nhật / Lễ trọng).
--   • app.tg_mass_checkins_rules() + app.fn_mass_checkin_makeup(): cho phép Admin / Trưởng nhà check-in bù
--     các tuần trước cho thành viên chưa check-in (approved, auto_approved = false, có ghi audit + thông báo).
-- =====================================================================
BEGIN;

-- 1. Không bắt buộc ảnh minh chứng cho mọi dịp lễ (vẫn cho phép gửi ảnh tùy chọn)
CREATE OR REPLACE FUNCTION app.fn_mass_checkin_needs_photo(p_occasion text, p_day date)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, app, pg_temp
AS $$
  SELECT false
$$;

ALTER FUNCTION app.fn_mass_checkin_needs_photo(text, date) OWNER TO luuxa_definer;
REVOKE ALL ON FUNCTION app.fn_mass_checkin_needs_photo(text, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.fn_mass_checkin_needs_photo(text, date) TO luuxa_app, luuxa_worker, luuxa_definer, luuxa_owner;

-- 2. Mở rộng nhật ký nhắc lễ để hỗ trợ nhắc check-in buổi sáng (~9h)
ALTER TABLE public.liturgy_notice_log DROP CONSTRAINT IF EXISTS ck_liturgy_notice_log__kind;
ALTER TABLE public.liturgy_notice_log
  ADD CONSTRAINT ck_liturgy_notice_log__kind
  CHECK (kind IN ('week_before', 'day_before', 'checkin_reminder', 'checkin_morning'));

CREATE OR REPLACE FUNCTION app.fn_liturgy_notice(
  p_day          date,
  p_occasion     text,
  p_kind         text,
  p_title        text,
  p_body         text,
  p_payload      jsonb   DEFAULT '{}'::jsonb,
  p_only_missing boolean DEFAULT false
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, app, pg_temp
AS $$
DECLARE
  v_member uuid;
  v_n      integer := 0;
  v_type   text := CASE WHEN p_kind IN ('checkin_reminder', 'checkin_morning') THEN 'liturgy.checkin_reminder' ELSE 'liturgy.feast_upcoming' END;
BEGIN
  INSERT INTO public.liturgy_notice_log (day_date, occasion, kind) VALUES (p_day, p_occasion, p_kind)
  ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN
    RETURN 0; -- đã gửi
  END IF;
  FOR v_member IN
    SELECT m.id FROM public.members m
     WHERE m.deleted_at IS NULL AND m.status = 'active'
       AND (NOT p_only_missing OR NOT EXISTS (
             SELECT 1 FROM public.mass_checkins c WHERE c.member_id = m.id AND c.day_date = p_day AND c.status <> 'rejected'))
  LOOP
    PERFORM app.fn_notify(v_member, v_type, p_title, p_body, COALESCE(p_payload, '{}'::jsonb));
    v_n := v_n + 1;
  END LOOP;
  UPDATE public.liturgy_notice_log SET recipients = v_n WHERE day_date = p_day AND occasion = p_occasion AND kind = p_kind;
  RETURN v_n;
END
$$;

ALTER FUNCTION app.fn_liturgy_notice(date, text, text, text, text, jsonb, boolean) OWNER TO luuxa_definer;
REVOKE ALL ON FUNCTION app.fn_liturgy_notice(date, text, text, text, text, jsonb, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.fn_liturgy_notice(date, text, text, text, text, jsonb, boolean) TO luuxa_worker;

-- 3. Cập nhật trigger quy tắc check-in: cho phép lối đặc quyền app.fn_mass_checkin_makeup (luuxa_definer + app.mass_makeup = 'on')
CREATE OR REPLACE FUNCTION app.tg_mass_checkins_rules()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_file    public.storage_files%ROWTYPE;
  v_manager boolean := app.has_permission('liturgy.calendar.manage');
  v_me      uuid    := app.current_member_id();
  v_auto    boolean := false;
  v_makeup  boolean := current_user = 'luuxa_definer' AND COALESCE(current_setting('app.mass_makeup', true), '') = 'on';
BEGIN
  NEW.church := NULLIF(btrim(COALESCE(NEW.church, '')), '');
  NEW.note   := NULLIF(btrim(COALESCE(NEW.note, '')), '');

  IF v_makeup THEN
    -- Lối check-in bù từ app.fn_mass_checkin_makeup (đã kiểm quyền Admin / Trưởng nhà)
    NEW.status := 'approved';
    NEW.auto_approved := false;
    NEW.reviewed_by := app.current_user_id();
    NEW.reviewed_at := now();
    NEW.review_note := COALESCE(NULLIF(btrim(COALESCE(NEW.review_note, '')), ''), 'Check-in bù bởi người quản lý');
    IF TG_OP = 'INSERT' THEN
      NEW.checked_in_at := COALESCE(NEW.checked_in_at, now());
      NEW.version := 1;
    ELSE
      NEW.day_date := OLD.day_date;
      NEW.member_id := OLD.member_id;
      NEW.created_at := OLD.created_at;
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF app.current_user_id() IS NOT NULL THEN
      NEW.member_id := v_me;
      IF v_me IS NULL THEN
        RAISE EXCEPTION 'Tài khoản chưa gắn với hồ sơ thành viên nên không check-in được.' USING ERRCODE = 'insufficient_privilege';
      END IF;
    END IF;
    IF NEW.day_date > app.local_today() + 1 THEN
      RAISE EXCEPTION 'Chưa đến ngày lễ này — chỉ check-in từ chiều hôm trước (lễ vọng) trở đi.' USING ERRCODE = 'check_violation';
    END IF;
    NEW.status := 'submitted'; NEW.reviewed_by := NULL; NEW.reviewed_at := NULL; NEW.review_note := NULL;
    NEW.auto_approved := false;
    NEW.checked_in_at := now();
    NEW.version := 1;
    v_auto := true;
  ELSE
    NEW.day_date  := OLD.day_date;
    NEW.member_id := OLD.member_id;
    NEW.created_at := OLD.created_at;
    IF app.current_user_id() IS NOT NULL AND NOT (v_manager AND OLD.member_id IS DISTINCT FROM v_me) THEN
      IF NEW.evidence_file_id IS DISTINCT FROM OLD.evidence_file_id OR NEW.church IS DISTINCT FROM OLD.church OR NEW.note IS DISTINCT FROM OLD.note THEN
        NEW.status := 'submitted'; NEW.reviewed_by := NULL; NEW.reviewed_at := NULL; NEW.review_note := NULL;
        NEW.auto_approved := false;
        NEW.checked_in_at := now();
        v_auto := OLD.status <> 'rejected';
      ELSE
        NEW.status := OLD.status; NEW.reviewed_by := OLD.reviewed_by; NEW.reviewed_at := OLD.reviewed_at; NEW.review_note := OLD.review_note;
        NEW.auto_approved := OLD.auto_approved;
      END IF;
    ELSE
      NEW.evidence_file_id := OLD.evidence_file_id; NEW.church := OLD.church; NEW.note := OLD.note; NEW.occasion := OLD.occasion;
      NEW.checked_in_at := OLD.checked_in_at;
      NEW.auto_approved := OLD.auto_approved;
      IF NEW.status IS DISTINCT FROM OLD.status OR NEW.review_note IS DISTINCT FROM OLD.review_note THEN
        IF NEW.status = 'submitted' THEN
          NEW.reviewed_by := NULL; NEW.reviewed_at := NULL; NEW.review_note := NULL;
        ELSE
          NEW.reviewed_by := app.current_user_id(); NEW.reviewed_at := now();
          NEW.review_note := NULLIF(btrim(COALESCE(NEW.review_note, '')), '');
        END IF;
        NEW.auto_approved := false;
      END IF;
    END IF;
  END IF;

  IF NEW.evidence_file_id IS NOT NULL AND (TG_OP = 'INSERT' OR NEW.evidence_file_id IS DISTINCT FROM OLD.evidence_file_id) THEN
    SELECT * INTO v_file FROM public.storage_files f WHERE f.id = NEW.evidence_file_id AND f.deleted_at IS NULL;
    IF NOT FOUND OR v_file.status NOT IN ('uploaded', 'processing', 'ready') THEN
      RAISE EXCEPTION 'Ảnh minh chứng không tồn tại (hoặc không phải ảnh của bạn), chưa tải lên xong hoặc đã bị xóa.' USING ERRCODE = 'check_violation';
    END IF;
    IF COALESCE(v_file.detected_mime, v_file.declared_mime, '') NOT LIKE 'image/%' THEN
      RAISE EXCEPTION 'Minh chứng đi lễ phải là ảnh (JPEG, PNG hoặc WebP).' USING ERRCODE = 'check_violation';
    END IF;
    IF app.current_user_id() IS NOT NULL AND v_file.uploaded_by IS DISTINCT FROM app.current_user_id() THEN
      RAISE EXCEPTION 'Chỉ được dùng ảnh do chính mình tải lên.' USING ERRCODE = 'insufficient_privilege';
    END IF;
  END IF;

  IF v_auto AND app.fn_mass_checkin_auto_ok(NEW.member_id, NEW.day_date, NEW.occasion, NEW.evidence_file_id) THEN
    NEW.status := 'approved';
    NEW.reviewed_by := NULL;
    NEW.reviewed_at := now();
    NEW.review_note := NULL;
    NEW.auto_approved := true;
  END IF;
  RETURN NEW;
END
$$;

ALTER FUNCTION app.tg_mass_checkins_rules() OWNER TO luuxa_owner;
REVOKE ALL ON FUNCTION app.tg_mass_checkins_rules() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.tg_mass_checkins_rules() TO luuxa_app, luuxa_worker, luuxa_definer, luuxa_owner;

-- 4. Hàm check-in bù dành cho Admin & Trưởng nhà
CREATE OR REPLACE FUNCTION app.fn_mass_checkin_makeup(
  p_day_date  date,
  p_member_id uuid,
  p_occasion  text,
  p_church    text DEFAULT NULL,
  p_note      text DEFAULT NULL
)
RETURNS public.mass_checkins
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, app, pg_temp
AS $$
DECLARE
  v_row public.mass_checkins%ROWTYPE;
  v_me  uuid := app.current_member_id();
  v_day text;
  v_clean_note text := COALESCE(NULLIF(btrim(COALESCE(p_note, '')), ''), 'Check-in bù bởi người quản lý');
BEGIN
  IF app.current_user_id() IS NULL OR NOT (app.has_role('admin') OR app.has_role('house_head')) THEN
    RAISE EXCEPTION 'Chỉ Admin hoặc Trưởng nhà mới được check-in bù cho thành viên.' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF p_day_date IS NULL OR p_day_date > app.local_today() THEN
    RAISE EXCEPTION 'Chỉ check-in bù cho các ngày lễ đã qua hoặc hôm nay.' USING ERRCODE = 'check_violation';
  END IF;
  IF p_occasion IS NULL OR p_occasion !~ '^(sunday|solemnity|patron|special:[0-9a-f-]{36})$' THEN
    RAISE EXCEPTION 'Loại ngày lễ không hợp lệ.' USING ERRCODE = 'check_violation';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.members m WHERE m.id = p_member_id AND m.deleted_at IS NULL) THEN
    RAISE EXCEPTION 'Không tìm thấy thành viên.' USING ERRCODE = 'no_data_found';
  END IF;

  PERFORM set_config('app.mass_makeup', 'on', true);

  INSERT INTO public.mass_checkins (day_date, member_id, occasion, church, note, review_note)
  VALUES (p_day_date, p_member_id, p_occasion, NULLIF(btrim(COALESCE(p_church, '')), ''), v_clean_note, v_clean_note)
  ON CONFLICT (day_date, member_id) DO UPDATE
     SET occasion    = EXCLUDED.occasion,
         church      = COALESCE(EXCLUDED.church, public.mass_checkins.church),
         note        = COALESCE(public.mass_checkins.note, EXCLUDED.note),
         review_note = EXCLUDED.review_note
  RETURNING * INTO v_row;

  IF p_member_id IS DISTINCT FROM v_me THEN
    v_day := to_char(p_day_date, 'DD/MM/YYYY');
    PERFORM app.fn_notify(
      p_member_id,
      'liturgy.checkin_reviewed',
      'Đã check-in bù đi lễ ngày ' || v_day,
      v_clean_note,
      jsonb_build_object('link', '/lich-su-kien?date=' || p_day_date::text, 'date', p_day_date::text),
      'mass_checkins',
      v_row.id
    );
  END IF;

  RETURN v_row;
END
$$;

ALTER FUNCTION app.fn_mass_checkin_makeup(date, uuid, text, text, text) OWNER TO luuxa_definer;
REVOKE ALL ON FUNCTION app.fn_mass_checkin_makeup(date, uuid, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.fn_mass_checkin_makeup(date, uuid, text, text, text) TO luuxa_app, luuxa_worker, luuxa_definer, luuxa_owner;

COMMIT;
