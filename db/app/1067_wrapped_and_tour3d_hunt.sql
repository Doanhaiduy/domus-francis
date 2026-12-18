-- =====================================================================
-- 1067 — LƯU XÁ WRAPPED (NHÌN LẠI 1 NĂM) + SÂN CHƠI TƯƠNG TÁC 3D TOUR.
--   • Chạy SAU 1066. Idempotent.
--   • tour3d_hunt_claims: lưu vật phẩm theo mùa thành viên đã tìm thấy trong 3D Tour.
--   • tour3d_dog_interactions + app.fn_tour3d_dog_interact(): đếm lượt vuốt ve / cho xương a Bính & a Long.
--   • app.fn_luuxa_wrapped(p_year int): tổng hợp số liệu sinh hoạt cộng đoàn & cá nhân theo năm (không chạm tài chính/kỷ luật nhạy cảm).
-- =====================================================================
BEGIN;

-- ---------------------------------------------------------------------
-- 1. Sân chơi tương tác 3D Tour: Săn vật phẩm theo mùa & Tương tác chó
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.tour3d_hunt_claims (
  member_id   uuid        NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  season_key  text        NOT NULL,
  item_code   text        NOT NULL,
  found_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (member_id, season_key, item_code),
  CONSTRAINT ck_tour3d_hunt__season CHECK (char_length(btrim(season_key)) BETWEEN 2 AND 40),
  CONSTRAINT ck_tour3d_hunt__code   CHECK (char_length(btrim(item_code)) BETWEEN 2 AND 40)
);

ALTER TABLE public.tour3d_hunt_claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tour3d_hunt_claims FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tour3d_hunt__select ON public.tour3d_hunt_claims;
CREATE POLICY tour3d_hunt__select ON public.tour3d_hunt_claims FOR SELECT TO luuxa_app
  USING ((SELECT app.is_self(member_id)));
DROP POLICY IF EXISTS tour3d_hunt__insert ON public.tour3d_hunt_claims;
CREATE POLICY tour3d_hunt__insert ON public.tour3d_hunt_claims FOR INSERT TO luuxa_app
  WITH CHECK ((SELECT app.is_self(member_id)));
DROP POLICY IF EXISTS tour3d_hunt__delete ON public.tour3d_hunt_claims;
CREATE POLICY tour3d_hunt__delete ON public.tour3d_hunt_claims FOR DELETE TO luuxa_app
  USING ((SELECT app.is_self(member_id)));

ALTER TABLE public.tour3d_hunt_claims OWNER TO luuxa_owner;
REVOKE ALL ON public.tour3d_hunt_claims FROM luuxa_app;
GRANT SELECT, INSERT, DELETE ON public.tour3d_hunt_claims TO luuxa_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tour3d_hunt_claims TO luuxa_worker, luuxa_definer;

CREATE TABLE IF NOT EXISTS public.tour3d_dog_interactions (
  dog_id              text        PRIMARY KEY,
  pet_count           integer     NOT NULL DEFAULT 0,
  treat_count         integer     NOT NULL DEFAULT 0,
  last_interacted_at  timestamptz,
  CONSTRAINT ck_tour3d_dogs__id CHECK (dog_id IN ('binh', 'long'))
);

INSERT INTO public.tour3d_dog_interactions (dog_id) VALUES ('binh'), ('long')
ON CONFLICT (dog_id) DO NOTHING;

ALTER TABLE public.tour3d_dog_interactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tour3d_dog_interactions FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tour3d_dogs__select ON public.tour3d_dog_interactions;
CREATE POLICY tour3d_dogs__select ON public.tour3d_dog_interactions FOR SELECT TO luuxa_app
  USING ((SELECT app.is_authenticated()));

ALTER TABLE public.tour3d_dog_interactions OWNER TO luuxa_owner;
REVOKE ALL ON public.tour3d_dog_interactions FROM luuxa_app;
GRANT SELECT ON public.tour3d_dog_interactions TO luuxa_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tour3d_dog_interactions TO luuxa_worker, luuxa_definer;

CREATE OR REPLACE FUNCTION app.fn_tour3d_dog_interact(p_dog_id text, p_action text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, app, pg_temp
AS $$
DECLARE
  v_row public.tour3d_dog_interactions%ROWTYPE;
BEGIN
  IF NOT app.is_authenticated() THEN
    RAISE EXCEPTION 'Bạn cần đăng nhập để tương tác.' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF p_dog_id NOT IN ('binh', 'long') OR p_action NOT IN ('pet', 'treat') THEN
    RAISE EXCEPTION 'Tham số tương tác không hợp lệ.' USING ERRCODE = 'check_violation';
  END IF;

  INSERT INTO public.tour3d_dog_interactions (dog_id) VALUES (p_dog_id) ON CONFLICT (dog_id) DO NOTHING;

  UPDATE public.tour3d_dog_interactions
     SET pet_count = pet_count + CASE WHEN p_action = 'pet' THEN 1 ELSE 0 END,
         treat_count = treat_count + CASE WHEN p_action = 'treat' THEN 1 ELSE 0 END,
         last_interacted_at = now()
   WHERE dog_id = p_dog_id
  RETURNING * INTO v_row;

  RETURN jsonb_build_object(
    'dogId', v_row.dog_id,
    'petCount', v_row.pet_count,
    'treatCount', v_row.treat_count,
    'lastInteractedAt', v_row.last_interacted_at
  );
END
$$;

ALTER FUNCTION app.fn_tour3d_dog_interact(text, text) OWNER TO luuxa_definer;
REVOKE ALL ON FUNCTION app.fn_tour3d_dog_interact(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.fn_tour3d_dog_interact(text, text) TO luuxa_app, luuxa_worker, luuxa_definer, luuxa_owner;

-- ---------------------------------------------------------------------
-- 2. Lưu Xá Wrapped: tổng hợp 1 năm sinh hoạt cộng đoàn & cá nhân
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app.fn_luuxa_wrapped(p_year integer DEFAULT NULL)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, app, pg_temp
AS $$
  WITH yr AS (
    SELECT COALESCE(p_year, EXTRACT(YEAR FROM app.local_today())::int) AS y
  ),
  me AS (
    SELECT app.current_member_id() AS id
  )
  SELECT CASE
    WHEN NOT app.is_authenticated() THEN NULL
    ELSE (
      SELECT jsonb_build_object(
        'year', yr.y,
        'memberName', COALESCE((SELECT COALESCE(m.display_name, m.full_name) FROM public.members m, me WHERE m.id = me.id), 'Thành viên'),
        'community', jsonb_build_object(
          'mealsServed', (
            SELECT count(*)::int
              FROM public.meal_registrations mr
              JOIN public.meal_menus mm ON mm.id = mr.menu_id
             WHERE mr.will_eat = true AND EXTRACT(YEAR FROM mm.menu_date)::int = yr.y
          ),
          'massCheckins', (
            SELECT count(*)::int
              FROM public.mass_checkins mc
             WHERE mc.status <> 'rejected' AND EXTRACT(YEAR FROM mc.day_date)::int = yr.y
          ),
          'eventAttendances', (
            SELECT count(*)::int
              FROM public.attendance_records ar
             WHERE ar.status IN ('present', 'late')
               AND EXTRACT(YEAR FROM (ar.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int = yr.y
          ),
          'albumsCount', (
            SELECT count(*)::int
              FROM public.albums a
             WHERE a.deleted_at IS NULL AND a.status = 'published' AND a.visibility = 'community'
               AND EXTRACT(YEAR FROM a.taken_on)::int = yr.y
          ),
          'photosCount', (
            SELECT count(*)::int
              FROM public.album_photos ap
              JOIN public.albums a ON a.id = ap.album_id
             WHERE ap.deleted_at IS NULL AND ap.status = 'published'
               AND a.deleted_at IS NULL AND a.status = 'published' AND a.visibility = 'community'
               AND EXTRACT(YEAR FROM a.taken_on)::int = yr.y
          ),
          'topAlbum', (
            SELECT jsonb_build_object('id', a.id, 'title', a.title, 'likesCount', a.likes_count, 'photosCount', a.photos_count)
              FROM public.albums a
             WHERE a.deleted_at IS NULL AND a.status = 'published' AND a.visibility = 'community'
               AND EXTRACT(YEAR FROM a.taken_on)::int = yr.y
             ORDER BY a.likes_count DESC, a.photos_count DESC
             LIMIT 1
          ),
          'prayerIntentions', (
            SELECT count(*)::int
              FROM public.prayer_intentions pi
             WHERE EXTRACT(YEAR FROM (pi.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int = yr.y
          ),
          'prayerAmens', COALESCE((
            SELECT sum(pi.prayer_count)::int
              FROM public.prayer_intentions pi
             WHERE EXTRACT(YEAR FROM (pi.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int = yr.y
          ), 0),
          'dutyWeeks', (
            SELECT count(*)::int
              FROM public.duty_weeks dw
             WHERE EXTRACT(YEAR FROM dw.week_start)::int = yr.y
          ),
          'celebrationWishes', (
            SELECT count(*)::int
              FROM public.celebration_wishes cw
             WHERE cw.occasion_year = yr.y
          ),
          'quizAttempts', (
            SELECT count(*)::int
              FROM public.quiz_attempts qa
             WHERE EXTRACT(YEAR FROM (qa.submitted_at AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int = yr.y
          )
        ),
        'me', jsonb_build_object(
          'mealsRegistered', (
            SELECT count(*)::int
              FROM public.meal_registrations mr
              JOIN public.meal_menus mm ON mm.id = mr.menu_id
              CROSS JOIN me
             WHERE mr.member_id = me.id AND mr.will_eat = true AND EXTRACT(YEAR FROM mm.menu_date)::int = yr.y
          ),
          'massCheckins', (
            SELECT count(*)::int
              FROM public.mass_checkins mc, me
             WHERE mc.member_id = me.id AND mc.status <> 'rejected' AND EXTRACT(YEAR FROM mc.day_date)::int = yr.y
          ),
          'eventAttendances', (
            SELECT count(*)::int
              FROM public.attendance_records ar, me
             WHERE ar.member_id = me.id AND ar.status IN ('present', 'late')
               AND EXTRACT(YEAR FROM (ar.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int = yr.y
          ),
          'dutyWeeks', (
            SELECT count(*)::int
              FROM public.duty_week_members dwm
              JOIN public.duty_weeks dw ON dw.id = dwm.week_id
              CROSS JOIN me
             WHERE dwm.member_id = me.id AND EXTRACT(YEAR FROM dw.week_start)::int = yr.y
          ),
          'wishesSent', (
            SELECT count(*)::int
              FROM public.celebration_wishes cw, me
             WHERE cw.author_member_id = me.id AND cw.occasion_year = yr.y
          ),
          'spiritualLogs', (
            SELECT count(*)::int
              FROM public.spiritual_daily_logs sdl, me
             WHERE sdl.member_id = me.id AND EXTRACT(YEAR FROM sdl.log_date)::int = yr.y
          ),
          'quizAttempts', (
            SELECT count(*)::int
              FROM public.quiz_attempts qa, me
             WHERE qa.member_id = me.id AND EXTRACT(YEAR FROM (qa.submitted_at AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int = yr.y
          )
        )
      )
      FROM yr
    )
  END
$$;

ALTER FUNCTION app.fn_luuxa_wrapped(integer) OWNER TO luuxa_definer;
REVOKE ALL ON FUNCTION app.fn_luuxa_wrapped(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.fn_luuxa_wrapped(integer) TO luuxa_app, luuxa_worker, luuxa_definer, luuxa_owner;

COMMIT;
