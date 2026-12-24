-- =====================================================================
-- 1076 — TỐI ƯU HIỆU NĂNG RLS & DANH BẠ CHO 100 NGƯỜI DÙNG ĐỒNG THỜI
--   1. app.fn_init_tx_context(p_session_id uuid DEFAULT NULL):
--        Gom đọc member_id + vai trò/ủy quyền + quyền hạn + kiểm tra phiên/MFA
--        thành 1 lần duy nhất đầu transaction và lưu vào GUC cục bộ theo transaction
--        (is_local = true — tự xóa khi COMMIT/ROLLBACK, an toàn với Supavisor transaction mode).
--   2. app.current_member_id() & app.has_permission(...):
--        Ưu tiên đọc GUC cục bộ nếu app._ctx_uid khớp app.current_user_id;
--        nếu chưa init (hoặc đổi user giữa transaction) thì fallback truy vấn như cũ.
--   3. app.fn_directory_member_meta(p_member_ids uuid[]):
--        Thay 2 hàm chạy từng dòng (fn_member_student_status, fn_member_dues_amount)
--        và fn_directory_study trong danh bạ thành viên bằng 1 lời gọi theo lô.
--   4. Bọc (SELECT app.has_permission(...)) cho 3 policy RLS còn thiếu InitPlan
--        (error_events__monitor_read/update, job_runs__monitor_read).
--   Idempotent, chạy trong 1 transaction.
-- =====================================================================
BEGIN;

-- 1. Khởi tạo bộ đệm ngữ cảnh RLS cục bộ theo transaction + kiểm tra phiên/MFA
CREATE OR REPLACE FUNCTION app.fn_init_tx_context(p_session_id uuid DEFAULT NULL::uuid)
RETURNS TABLE(ok boolean, must_change boolean, need_mfa boolean)
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public, app, extensions, pg_temp
AS $$
DECLARE
  v_uid               uuid := app.current_user_id();
  v_mid               uuid;
  v_role_codes        text[];
  v_global_role_codes text[];
  v_is_admin          boolean := false;
  v_has_scoped        boolean := false;
  v_perms             text := '';
  v_ok                boolean := true;
  v_must_change       boolean := false;
  v_need_mfa          boolean := false;
BEGIN
  IF v_uid IS NULL THEN
    PERFORM set_config('app._ctx_uid', '', true);
    RETURN QUERY SELECT false, false, false;
    RETURN;
  END IF;

  SELECT m.id
    INTO v_mid
    FROM public.members m
   WHERE m.user_id = v_uid AND m.deleted_at IS NULL
   LIMIT 1;

  WITH grants AS (
    SELECT r.code, ur.scope_type
      FROM public.user_roles ur
      JOIN public.roles r ON r.id = ur.role_id
     WHERE ur.user_id = v_uid
       AND ur.revoked_at IS NULL
       AND ur.valid_from <= now()
       AND (ur.valid_to IS NULL OR ur.valid_to > now())
    UNION
    SELECT r.code, d.scope_type
      FROM public.role_delegations d
      JOIN public.roles r ON r.id = d.role_id
     WHERE d.delegate_user_id = v_uid
       AND d.revoked_at IS NULL
       AND d.starts_at <= now()
       AND d.ends_at > now()
  )
  SELECT COALESCE(array_agg(DISTINCT g.code), ARRAY[]::text[]),
         COALESCE(array_agg(DISTINCT g.code) FILTER (WHERE g.scope_type = 'global'), ARRAY[]::text[]),
         COALESCE(bool_or(g.code = 'admin'), false),
         COALESCE(bool_or(g.scope_type <> 'global'), false)
    INTO v_role_codes, v_global_role_codes, v_is_admin, v_has_scoped
    FROM grants g;

  IF NOT v_is_admin AND cardinality(v_global_role_codes) > 0 THEN
    SELECT COALESCE(',' || string_agg(DISTINCT rp.permission_code, ',') || ',', '')
      INTO v_perms
      FROM public.role_permissions rp
      JOIN public.roles r ON r.id = rp.role_id
     WHERE r.code = ANY(v_global_role_codes);
  END IF;

  PERFORM set_config('app._ctx_uid', v_uid::text, true);
  PERFORM set_config('app._mid', COALESCE(v_mid::text, ''), true);
  PERFORM set_config('app._is_admin', CASE WHEN v_is_admin THEN '1' ELSE '0' END, true);
  PERFORM set_config('app._has_scoped', CASE WHEN v_has_scoped THEN '1' ELSE '0' END, true);
  PERFORM set_config('app._perms', v_perms, true);

  IF p_session_id IS NOT NULL THEN
    v_ok := EXISTS (
      SELECT 1
        FROM public.auth_sessions s
       WHERE s.id = p_session_id
         AND s.revoked_at IS NULL
         AND s.expires_at > now()
    );
    v_must_change := COALESCE((
      SELECT u.must_change_password
        FROM public.users u
       WHERE u.id = v_uid
    ), false);
    v_need_mfa := EXISTS (
      SELECT 1
        FROM public.settings st
       WHERE st.key = 'auth.mfa_required_roles'
         AND jsonb_typeof(st.value) = 'array'
         AND EXISTS (
           SELECT 1
             FROM jsonb_array_elements_text(st.value) req(code)
            WHERE req.code = ANY(v_role_codes)
         )
    ) AND NOT EXISTS (
      SELECT 1
        FROM public.user_mfa_factors f
       WHERE f.user_id = v_uid
         AND f.confirmed_at IS NOT NULL
    );
  END IF;

  RETURN QUERY SELECT v_ok, v_must_change, v_need_mfa;
END;
$$;

ALTER FUNCTION app.fn_init_tx_context(uuid) OWNER TO luuxa_definer;
REVOKE ALL ON FUNCTION app.fn_init_tx_context(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.fn_init_tx_context(uuid) TO luuxa_app, luuxa_worker, luuxa_definer, luuxa_owner;

-- 2. Tối ưu app.current_member_id() đọc nhanh từ bộ đệm transaction
CREATE OR REPLACE FUNCTION app.current_member_id()
RETURNS uuid
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, app, extensions, pg_temp
AS $$
DECLARE
  v_ctx text := current_setting('app._ctx_uid', true);
  v_cur text := current_setting('app.current_user_id', true);
BEGIN
  IF v_ctx IS NOT NULL AND v_ctx <> '' AND v_ctx = v_cur THEN
    RETURN NULLIF(current_setting('app._mid', true), '')::uuid;
  END IF;

  RETURN (
    SELECT m.id
      FROM public.members m
     WHERE m.user_id = app.current_user_id()
       AND m.deleted_at IS NULL
     LIMIT 1
  );
END;
$$;

ALTER FUNCTION app.current_member_id() OWNER TO luuxa_definer;

-- 3. Tối ưu app.has_permission(...) đọc nhanh từ bộ đệm transaction
CREATE OR REPLACE FUNCTION app.has_permission(
  p_permission text,
  p_scope_type scope_type_t DEFAULT 'global'::scope_type_t,
  p_scope_id uuid DEFAULT NULL::uuid
)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, app, extensions, pg_temp
AS $$
DECLARE
  v_ctx text := current_setting('app._ctx_uid', true);
  v_cur text := current_setting('app.current_user_id', true);
BEGIN
  IF v_ctx IS NOT NULL AND v_ctx <> '' AND v_ctx = v_cur THEN
    IF current_setting('app._is_admin', true) = '1' THEN
      RETURN true;
    END IF;
    IF strpos(COALESCE(current_setting('app._perms', true), ''), ',' || p_permission || ',') > 0 THEN
      RETURN true;
    END IF;
    IF current_setting('app._has_scoped', true) <> '1' OR p_scope_id IS NULL THEN
      RETURN false;
    END IF;
  END IF;

  RETURN EXISTS (
    SELECT 1 FROM app.current_role_grants() g WHERE g.role_code = 'admin'
  ) OR EXISTS (
    SELECT 1
      FROM app.current_role_grants() g
      JOIN public.roles r             ON r.code = g.role_code
      JOIN public.role_permissions rp ON rp.role_id = r.id
     WHERE rp.permission_code = p_permission
       AND (g.scope_type = 'global'
            OR (p_scope_id IS NOT NULL AND g.scope_type = p_scope_type AND g.scope_id = p_scope_id))
  );
END;
$$;

ALTER FUNCTION app.has_permission(text, scope_type_t, uuid) OWNER TO luuxa_definer;

-- 4. Gộp thông tin học vụ + trạng thái SV + định mức quỹ theo lô cho danh bạ thành viên
CREATE OR REPLACE FUNCTION app.fn_directory_member_meta(p_member_ids uuid[])
RETURNS TABLE(
  member_id uuid,
  university_id uuid,
  major text,
  cohort_label text,
  student_status text,
  effective_dues_vnd bigint
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, app, extensions, pg_temp
AS $$
  WITH cfg AS (
    SELECT
      app.setting_int('finance.dues_cycle_amount_vnd') AS base_amt,
      app.setting_int('finance.dues_cycle_graduated_amount_vnd') AS grad_amt
  ),
  sp_latest AS (
    SELECT DISTINCT ON (sp.member_id)
      sp.member_id,
      sp.university_id,
      sp.major,
      sp.cohort_label,
      sp.status::text AS status
    FROM public.student_profiles sp
    WHERE sp.is_current
      AND sp.deleted_at IS NULL
      AND sp.member_id = ANY(p_member_ids)
    ORDER BY sp.member_id, sp.updated_at DESC
  )
  SELECT
    m.id AS member_id,
    sp.university_id,
    sp.major,
    sp.cohort_label,
    COALESCE(sp.status, 'studying') AS student_status,
    COALESCE(
      m.custom_dues_vnd,
      CASE
        WHEN COALESCE(sp.status, 'studying') = 'graduated' AND cfg.grad_amt IS NOT NULL AND cfg.grad_amt > 0
          THEN cfg.grad_amt
        ELSE cfg.base_amt
      END,
      300000
    )::bigint AS effective_dues_vnd
  FROM public.members m
  CROSS JOIN cfg
  LEFT JOIN sp_latest sp ON sp.member_id = m.id
  WHERE app.has_permission('member.read')
    AND m.id = ANY(p_member_ids)
$$;

ALTER FUNCTION app.fn_directory_member_meta(uuid[]) OWNER TO luuxa_definer;
REVOKE ALL ON FUNCTION app.fn_directory_member_meta(uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.fn_directory_member_meta(uuid[]) TO luuxa_app, luuxa_worker, luuxa_definer, luuxa_owner;

-- 5. Sửa 3 RLS policy thiếu InitPlan (SELECT ...)
DROP POLICY IF EXISTS error_events__monitor_read ON public.error_events;
CREATE POLICY error_events__monitor_read ON public.error_events
  FOR SELECT TO luuxa_app
  USING ((SELECT app.has_permission('system.monitor'::text)));

DROP POLICY IF EXISTS error_events__monitor_update ON public.error_events;
CREATE POLICY error_events__monitor_update ON public.error_events
  FOR UPDATE TO luuxa_app
  USING ((SELECT app.has_permission('system.monitor'::text)))
  WITH CHECK ((SELECT app.has_permission('system.monitor'::text)));

DROP POLICY IF EXISTS job_runs__monitor_read ON public.job_runs;
CREATE POLICY job_runs__monitor_read ON public.job_runs
  FOR SELECT TO luuxa_app
  USING ((SELECT app.has_permission('system.monitor'::text)));

COMMIT;
