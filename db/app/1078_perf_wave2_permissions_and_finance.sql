-- =====================================================================
-- 1078 — TỐI ƯU HIỆU NĂNG ĐỢT 2: CACHE has_any_permission/has_role & THU CHI
--   1. app.fn_init_tx_context(uuid):
--        Lưu thêm app._roles (chuỗi ",role1,role2,") vào GUC cục bộ theo transaction.
--   2. app.has_any_permission(text[]) & app.has_role(text):
--        Đọc nhanh từ bộ đệm transaction (app._is_admin / app._perms / app._roles);
--        nếu chưa init (hoặc đổi user giữa transaction) thì fallback truy vấn như cũ.
--   3. app.fn_finance_monthly_series(p_end date, p_months int DEFAULT 6):
--        Thay 6 lời gọi app.fn_finance_summary() lặp theo tháng bằng 1 lần quét
--        duy nhất public.ledger_entries + window sum, khớp tuyệt đối logic cũ.
--   Idempotent, chạy trong 1 transaction.
-- =====================================================================
BEGIN;

-- 1. Cập nhật fn_init_tx_context để lưu thêm danh sách vai trò app._roles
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
  PERFORM set_config('app._roles',
    CASE WHEN cardinality(v_role_codes) > 0 THEN ',' || array_to_string(v_role_codes, ',') || ',' ELSE '' END,
    true
  );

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

-- 2. Tối ưu app.has_any_permission(text[]) đọc nhanh từ bộ đệm transaction
CREATE OR REPLACE FUNCTION app.has_any_permission(p_permissions text[])
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, app, extensions, pg_temp
AS $$
DECLARE
  v_ctx   text := current_setting('app._ctx_uid', true);
  v_cur   text := current_setting('app.current_user_id', true);
  v_perms text;
BEGIN
  IF COALESCE(cardinality(p_permissions), 0) = 0 THEN
    RETURN false;
  END IF;

  IF v_ctx IS NOT NULL AND v_ctx <> '' AND v_ctx = v_cur THEN
    IF current_setting('app._is_admin', true) = '1' THEN
      RETURN true;
    END IF;
    v_perms := COALESCE(current_setting('app._perms', true), '');
    IF v_perms = '' THEN
      RETURN false;
    END IF;
    RETURN EXISTS (
      SELECT 1
        FROM unnest(p_permissions) AS p
       WHERE strpos(v_perms, ',' || p || ',') > 0
    );
  END IF;

  RETURN EXISTS (
    SELECT 1 FROM app.current_role_grants() g WHERE g.role_code = 'admin'
  ) OR EXISTS (
    SELECT 1
      FROM app.current_role_grants() g
      JOIN public.roles r             ON r.code = g.role_code
      JOIN public.role_permissions rp ON rp.role_id = r.id
     WHERE rp.permission_code = ANY (p_permissions)
       AND g.scope_type = 'global'
  );
END;
$$;

ALTER FUNCTION app.has_any_permission(text[]) OWNER TO luuxa_definer;
REVOKE ALL ON FUNCTION app.has_any_permission(text[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.has_any_permission(text[]) TO luuxa_app, luuxa_worker, luuxa_definer, luuxa_owner;

-- 3. Tối ưu app.has_role(text) đọc nhanh từ bộ đệm transaction (cả non-admin)
CREATE OR REPLACE FUNCTION app.has_role(p_role text)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, app, extensions, pg_temp
AS $$
DECLARE
  v_ctx   text := current_setting('app._ctx_uid', true);
  v_cur   text := current_setting('app.current_user_id', true);
  v_roles text;
BEGIN
  IF v_ctx IS NOT NULL AND v_ctx <> '' AND v_ctx = v_cur THEN
    IF current_setting('app._is_admin', true) = '1' THEN
      RETURN true;
    END IF;
    IF p_role = 'admin' THEN
      RETURN false;
    END IF;
    v_roles := current_setting('app._roles', true);
    IF v_roles IS NOT NULL THEN
      RETURN strpos(v_roles, ',' || p_role || ',') > 0;
    END IF;
  END IF;

  RETURN EXISTS (
    SELECT 1 FROM app.current_role_grants() g WHERE g.role_code = p_role OR g.role_code = 'admin'
  );
END;
$$;

ALTER FUNCTION app.has_role(text) OWNER TO luuxa_definer;
REVOKE ALL ON FUNCTION app.has_role(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.has_role(text) TO luuxa_app, luuxa_worker, luuxa_definer, luuxa_owner;

-- 4. Chuỗi thu/chi & số dư cuối tháng bằng 1 lần quét sổ cái (khớp tuyệt đối app.fn_finance_summary)
CREATE OR REPLACE FUNCTION app.fn_finance_monthly_series(p_end date, p_months integer DEFAULT 6)
RETURNS TABLE(
  month text,
  total_in_vnd bigint,
  total_out_vnd bigint,
  closing_balance_vnd bigint
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, app, extensions, pg_temp
AS $$
DECLARE
  v_end_month   date;
  v_start_month date;
  v_end_date    date;
BEGIN
  IF app.current_user_id() IS NULL OR NOT app.has_permission('finance.summary.read') THEN
    RAISE EXCEPTION 'Không có quyền xem tổng quan quỹ.' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF p_end IS NULL OR p_months IS NULL OR p_months < 1 OR p_months > 36 THEN
    RAISE EXCEPTION 'Khoảng thời gian không hợp lệ (1–36 tháng).' USING ERRCODE = 'invalid_parameter_value';
  END IF;

  v_end_month   := date_trunc('month', p_end)::date;
  v_start_month := (v_end_month - make_interval(months => p_months - 1))::date;
  v_end_date    := (v_end_month + interval '1 month' - interval '1 day')::date;

  RETURN QUERY
  WITH months AS (
    SELECT gs::date AS m
      FROM generate_series(v_start_month, v_end_month, interval '1 month') gs
  ),
  grouped AS (
    SELECT
      CASE WHEN le.entry_date < v_start_month THEN NULL::date ELSE date_trunc('month', le.entry_date)::date END AS m,
      COALESCE(SUM(CASE le.direction WHEN 'in' THEN le.amount_vnd ELSE -le.amount_vnd END), 0)::bigint AS net_all,
      COALESCE(SUM(CASE le.direction WHEN 'in' THEN le.amount_vnd ELSE -le.amount_vnd END)
               FILTER (WHERE le.source_type <> 'transfer'), 0)::bigint AS net_ex_transfer,
      (
        COALESCE(SUM(le.amount_vnd) FILTER (WHERE le.source_type NOT IN ('transfer', 'opening_balance') AND le.direction = 'in'  AND le.source_type <> 'reversal'), 0)
        - COALESCE(SUM(le.amount_vnd) FILTER (WHERE le.source_type NOT IN ('transfer', 'opening_balance') AND le.direction = 'out' AND le.source_type = 'reversal'), 0)
      )::bigint AS total_in_vnd,
      (
        COALESCE(SUM(le.amount_vnd) FILTER (WHERE le.source_type NOT IN ('transfer', 'opening_balance') AND le.direction = 'out' AND le.source_type <> 'reversal'), 0)
        - COALESCE(SUM(le.amount_vnd) FILTER (WHERE le.source_type NOT IN ('transfer', 'opening_balance') AND le.direction = 'in'  AND le.source_type = 'reversal'), 0)
      )::bigint AS total_out_vnd
      FROM public.ledger_entries le
      JOIN public.funds f ON f.id = le.fund_id AND f.fund_type <> 'event'
     WHERE le.entry_date <= v_end_date
     GROUP BY 1
  ),
  series AS (
    SELECT
      mo.m,
      COALESCE(mt.total_in_vnd, 0)::bigint AS total_in_vnd,
      COALESCE(mt.total_out_vnd, 0)::bigint AS total_out_vnd,
      COALESCE(mt.net_all, 0)::bigint AS net_all,
      COALESCE(mt.net_ex_transfer, 0)::bigint AS net_ex_transfer
      FROM months mo
      LEFT JOIN grouped mt ON mt.m = mo.m
  ),
  prior AS (
    SELECT COALESCE((SELECT g.net_all FROM grouped g WHERE g.m IS NULL), 0)::bigint AS prior_signed
  )
  SELECT
    to_char(s.m, 'YYYY-MM') AS month,
    s.total_in_vnd,
    s.total_out_vnd,
    (
      p.prior_signed
      + COALESCE(SUM(s.net_all) OVER (ORDER BY s.m ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING), 0)
      + s.net_ex_transfer
    )::bigint AS closing_balance_vnd
    FROM series s
    CROSS JOIN prior p
   ORDER BY s.m;
END;
$$;

ALTER FUNCTION app.fn_finance_monthly_series(date, integer) OWNER TO luuxa_definer;
REVOKE ALL ON FUNCTION app.fn_finance_monthly_series(date, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.fn_finance_monthly_series(date, integer) TO luuxa_app, luuxa_worker, luuxa_definer, luuxa_owner;

COMMIT;
