-- =====================================================================
-- 1065 — HÁI LỘC LỜI CHÚA & CÔNG CỤ CẦU NGUYỆN HẰNG NGÀY.
--   • Chạy SAU 1064. Idempotent.
--   • spiritual_daily_logs: nhật ký riêng tư từng thành viên (Hái lộc Lời Chúa, Chuỗi Mân Côi, Xét mình cuối ngày).
--     FORCE RLS: CHỈ chính chủ (app.is_self(member_id)) xem/ghi/xóa.
--   • app.fn_spiritual_community_progress(p_month text): tổng hợp ẩn danh mục tiêu thiêng liêng hợp tác của cả nhà.
--   • Cấu hình mục tiêu tháng: spiritual.monthly_rosary_goal, spiritual.monthly_scripture_goal.
-- =====================================================================
BEGIN;

INSERT INTO public.settings (key, value, value_type, description, min_value, max_value, is_public, write_permission, default_value)
VALUES
  ('spiritual.monthly_rosary_goal', '150'::jsonb, 'integer', 'Mục tiêu số chục Kinh Mân Côi hợp tác hằng tháng của cộng đoàn.', 10, 5000, false, 'setting.write', '150'::jsonb),
  ('spiritual.monthly_scripture_goal', '200'::jsonb, 'integer', 'Mục tiêu số lượt rút Lộc Lời Chúa hằng tháng của cộng đoàn.', 10, 5000, false, 'setting.write', '200'::jsonb)
ON CONFLICT (key) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.spiritual_daily_logs (
  id               uuid        PRIMARY KEY DEFAULT app.uuid_v7(),
  member_id        uuid        NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  log_date         date        NOT NULL DEFAULT app.local_today(),
  kind             text        NOT NULL,
  verse_ref        text,
  verse_text       text,
  reflection_note  text,
  decades_count    smallint    NOT NULL DEFAULT 5,
  created_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ux_spiritual_daily_logs__unique UNIQUE (member_id, log_date, kind),
  CONSTRAINT ck_spiritual_daily_logs__kind    CHECK (kind IN ('scripture_draw', 'rosary', 'examen')),
  CONSTRAINT ck_spiritual_daily_logs__ref     CHECK (verse_ref IS NULL OR char_length(verse_ref) <= 100),
  CONSTRAINT ck_spiritual_daily_logs__verse   CHECK (verse_text IS NULL OR char_length(verse_text) <= 800),
  CONSTRAINT ck_spiritual_daily_logs__note    CHECK (reflection_note IS NULL OR char_length(reflection_note) <= 1000),
  CONSTRAINT ck_spiritual_daily_logs__decades CHECK (decades_count BETWEEN 1 AND 20)
);
CREATE INDEX IF NOT EXISTS ix_spiritual_daily_logs__date ON public.spiritual_daily_logs (log_date, kind);

CREATE OR REPLACE FUNCTION app.tg_spiritual_daily_logs_stamp()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.member_id := COALESCE(app.current_member_id(), NEW.member_id);
    NEW.log_date := COALESCE(NEW.log_date, app.local_today());
    NEW.created_at := now();
  ELSE
    NEW.member_id := OLD.member_id;
    NEW.log_date := OLD.log_date;
    NEW.kind := OLD.kind;
    NEW.created_at := OLD.created_at;
  END IF;
  RETURN NEW;
END
$$;

DROP TRIGGER IF EXISTS trg_spiritual_daily_logs__stamp ON public.spiritual_daily_logs;
CREATE TRIGGER trg_spiritual_daily_logs__stamp BEFORE INSERT OR UPDATE ON public.spiritual_daily_logs
  FOR EACH ROW EXECUTE FUNCTION app.tg_spiritual_daily_logs_stamp();

DROP TRIGGER IF EXISTS trg_spiritual_daily_logs__audit ON public.spiritual_daily_logs;
CREATE TRIGGER trg_spiritual_daily_logs__audit AFTER INSERT OR UPDATE OR DELETE ON public.spiritual_daily_logs
  FOR EACH ROW EXECUTE FUNCTION app.tg_audit('id', 'kind,log_date');

ALTER TABLE public.spiritual_daily_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spiritual_daily_logs FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS spiritual_daily_logs__select ON public.spiritual_daily_logs;
CREATE POLICY spiritual_daily_logs__select ON public.spiritual_daily_logs FOR SELECT TO luuxa_app
  USING ((SELECT app.is_self(member_id)));
DROP POLICY IF EXISTS spiritual_daily_logs__insert ON public.spiritual_daily_logs;
CREATE POLICY spiritual_daily_logs__insert ON public.spiritual_daily_logs FOR INSERT TO luuxa_app
  WITH CHECK ((SELECT app.is_self(member_id)));
DROP POLICY IF EXISTS spiritual_daily_logs__update ON public.spiritual_daily_logs;
CREATE POLICY spiritual_daily_logs__update ON public.spiritual_daily_logs FOR UPDATE TO luuxa_app
  USING ((SELECT app.is_self(member_id))) WITH CHECK ((SELECT app.is_self(member_id)));
DROP POLICY IF EXISTS spiritual_daily_logs__delete ON public.spiritual_daily_logs;
CREATE POLICY spiritual_daily_logs__delete ON public.spiritual_daily_logs FOR DELETE TO luuxa_app
  USING ((SELECT app.is_self(member_id)));

ALTER TABLE public.spiritual_daily_logs OWNER TO luuxa_owner;
REVOKE ALL ON public.spiritual_daily_logs FROM luuxa_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.spiritual_daily_logs TO luuxa_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.spiritual_daily_logs TO luuxa_worker, luuxa_definer;

-- Hàm tổng hợp ẩn danh cho mục tiêu thiêng liêng cộng đoàn (không lộ danh tính cá nhân)
CREATE OR REPLACE FUNCTION app.fn_spiritual_community_progress(p_month text DEFAULT NULL)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, app, pg_temp
AS $$
  WITH m AS (
    SELECT CASE
      WHEN p_month ~ '^\d{4}-\d{2}$' THEN p_month
      ELSE to_char(app.local_today(), 'YYYY-MM')
    END AS ym
  ),
  bounds AS (
    SELECT ym, to_date(ym || '-01', 'YYYY-MM-DD') AS d_from,
           (to_date(ym || '-01', 'YYYY-MM-DD') + interval '1 month')::date AS d_to
      FROM m
  )
  SELECT CASE
    WHEN NOT app.is_authenticated() THEN NULL
    ELSE (
      SELECT jsonb_build_object(
        'month', b.ym,
        'scriptureCount', (SELECT count(*)::int FROM public.spiritual_daily_logs l WHERE l.kind = 'scripture_draw' AND l.log_date >= b.d_from AND l.log_date < b.d_to),
        'rosaryDecades', COALESCE((SELECT sum(l.decades_count)::int FROM public.spiritual_daily_logs l WHERE l.kind = 'rosary' AND l.log_date >= b.d_from AND l.log_date < b.d_to), 0),
        'examenCount', (SELECT count(*)::int FROM public.spiritual_daily_logs l WHERE l.kind = 'examen' AND l.log_date >= b.d_from AND l.log_date < b.d_to),
        'prayerIntentionsCount', (SELECT count(*)::int FROM public.prayer_intentions pi WHERE (pi.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date >= b.d_from AND (pi.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date < b.d_to),
        'activeParticipants', (SELECT count(DISTINCT l.member_id)::int FROM public.spiritual_daily_logs l WHERE l.log_date >= b.d_from AND l.log_date < b.d_to),
        'rosaryGoal', COALESCE((SELECT (value #>> '{}')::int FROM public.settings WHERE key = 'spiritual.monthly_rosary_goal'), 150),
        'scriptureGoal', COALESCE((SELECT (value #>> '{}')::int FROM public.settings WHERE key = 'spiritual.monthly_scripture_goal'), 200)
      )
      FROM bounds b
    )
  END
$$;

ALTER FUNCTION app.fn_spiritual_community_progress(text) OWNER TO luuxa_definer;
REVOKE ALL ON FUNCTION app.fn_spiritual_community_progress(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.fn_spiritual_community_progress(text) TO luuxa_app, luuxa_worker, luuxa_definer, luuxa_owner;

COMMIT;
