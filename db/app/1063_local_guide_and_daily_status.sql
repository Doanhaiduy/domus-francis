-- =====================================================================
-- 1063 — CẨM NANG QUANH LƯU XÁ & QR WI-FI + TRẠNG THÁI NHANH TRONG NGÀY.
--   • Chạy SAU 1062. Idempotent.
--   • house_wifi_networks: danh sách mạng Wi-Fi nội bộ để tạo mã QR quét kết nối nhanh.
--   • local_guide_places + local_guide_votes: cẩm nang địa điểm quanh lưu xá (nhà thờ, quán ăn, sửa xe, photo, y tế…).
--   • member_daily_statuses: trạng thái nhanh trong ngày ("Hôm nay tôi đang…") tự hết hạn.
--   • Cập nhật app.fn_tour_3d_board(): thêm dailyStatus vào thành viên từng phòng và galleryPhotos (tối đa 6 ảnh cộng đoàn).
-- =====================================================================
BEGIN;

-- ---------------------------------------------------------------------
-- 1. Mạng Wi-Fi của Lưu Xá
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.house_wifi_networks (
  id           uuid        PRIMARY KEY DEFAULT app.uuid_v7(),
  label        text        NOT NULL,
  floor_label  text,
  ssid         text        NOT NULL,
  password     text,
  encryption   text        NOT NULL DEFAULT 'WPA',
  note         text,
  sort_order   integer     NOT NULL DEFAULT 0,
  is_active    boolean     NOT NULL DEFAULT true,
  created_by   uuid        REFERENCES public.users(id) ON DELETE SET NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ck_house_wifi__label      CHECK (char_length(btrim(label)) BETWEEN 2 AND 80),
  CONSTRAINT ck_house_wifi__floor      CHECK (floor_label IS NULL OR char_length(floor_label) <= 40),
  CONSTRAINT ck_house_wifi__ssid       CHECK (char_length(btrim(ssid)) BETWEEN 1 AND 64),
  CONSTRAINT ck_house_wifi__password   CHECK (password IS NULL OR char_length(password) <= 128),
  CONSTRAINT ck_house_wifi__encryption CHECK (encryption IN ('WPA', 'WEP', 'nopass')),
  CONSTRAINT ck_house_wifi__note       CHECK (note IS NULL OR char_length(note) <= 300)
);
CREATE INDEX IF NOT EXISTS ix_house_wifi__sort ON public.house_wifi_networks (sort_order, label);
CREATE INDEX IF NOT EXISTS ix_house_wifi__created_by ON public.house_wifi_networks (created_by);

CREATE OR REPLACE FUNCTION app.tg_house_wifi_stamp()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.created_by := COALESCE(app.current_user_id(), NEW.created_by);
    NEW.created_at := now();
  END IF;
  NEW.label := btrim(NEW.label);
  NEW.ssid := btrim(NEW.ssid);
  NEW.updated_at := now();
  RETURN NEW;
END
$$;

DROP TRIGGER IF EXISTS trg_house_wifi__stamp ON public.house_wifi_networks;
CREATE TRIGGER trg_house_wifi__stamp BEFORE INSERT OR UPDATE ON public.house_wifi_networks
  FOR EACH ROW EXECUTE FUNCTION app.tg_house_wifi_stamp();

DROP TRIGGER IF EXISTS trg_house_wifi__audit ON public.house_wifi_networks;
CREATE TRIGGER trg_house_wifi__audit AFTER INSERT OR UPDATE OR DELETE ON public.house_wifi_networks
  FOR EACH ROW EXECUTE FUNCTION app.tg_audit('id', 'label,ssid');

ALTER TABLE public.house_wifi_networks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.house_wifi_networks FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS house_wifi__select ON public.house_wifi_networks;
CREATE POLICY house_wifi__select ON public.house_wifi_networks FOR SELECT TO luuxa_app
  USING ((SELECT app.has_permission('member.read')) AND (is_active OR (SELECT app.has_permission('setting.write'))));
DROP POLICY IF EXISTS house_wifi__insert ON public.house_wifi_networks;
CREATE POLICY house_wifi__insert ON public.house_wifi_networks FOR INSERT TO luuxa_app
  WITH CHECK ((SELECT app.has_permission('setting.write')));
DROP POLICY IF EXISTS house_wifi__update ON public.house_wifi_networks;
CREATE POLICY house_wifi__update ON public.house_wifi_networks FOR UPDATE TO luuxa_app
  USING ((SELECT app.has_permission('setting.write'))) WITH CHECK ((SELECT app.has_permission('setting.write')));
DROP POLICY IF EXISTS house_wifi__delete ON public.house_wifi_networks;
CREATE POLICY house_wifi__delete ON public.house_wifi_networks FOR DELETE TO luuxa_app
  USING ((SELECT app.has_permission('setting.write')));

ALTER TABLE public.house_wifi_networks OWNER TO luuxa_owner;
REVOKE ALL ON public.house_wifi_networks FROM luuxa_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.house_wifi_networks TO luuxa_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.house_wifi_networks TO luuxa_worker, luuxa_definer;

-- ---------------------------------------------------------------------
-- 2. Cẩm nang địa điểm quanh Lưu Xá
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.local_guide_places (
  id                    uuid        PRIMARY KEY DEFAULT app.uuid_v7(),
  category              text        NOT NULL,
  name                  text        NOT NULL,
  address               text,
  distance_note         text,
  hours_note            text,
  price_note            text,
  maps_url              text,
  tips                  text,
  helpful_count         integer     NOT NULL DEFAULT 0,
  created_by_member_id  uuid        REFERENCES public.members(id) ON DELETE SET NULL,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ck_local_guide__cat      CHECK (category IN ('church', 'food', 'repair', 'print', 'medical', 'market', 'sport', 'other')),
  CONSTRAINT ck_local_guide__name     CHECK (char_length(btrim(name)) BETWEEN 2 AND 120),
  CONSTRAINT ck_local_guide__address  CHECK (address IS NULL OR char_length(address) <= 250),
  CONSTRAINT ck_local_guide__distance CHECK (distance_note IS NULL OR char_length(distance_note) <= 80),
  CONSTRAINT ck_local_guide__hours    CHECK (hours_note IS NULL OR char_length(hours_note) <= 120),
  CONSTRAINT ck_local_guide__price    CHECK (price_note IS NULL OR char_length(price_note) <= 100),
  CONSTRAINT ck_local_guide__maps     CHECK (maps_url IS NULL OR char_length(maps_url) <= 500),
  CONSTRAINT ck_local_guide__tips     CHECK (tips IS NULL OR char_length(tips) <= 500),
  CONSTRAINT ck_local_guide__helpful  CHECK (helpful_count >= 0)
);
CREATE INDEX IF NOT EXISTS ix_local_guide__cat ON public.local_guide_places (category, helpful_count DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS ix_local_guide__creator ON public.local_guide_places (created_by_member_id);

CREATE TABLE IF NOT EXISTS public.local_guide_votes (
  place_id    uuid        NOT NULL REFERENCES public.local_guide_places(id) ON DELETE CASCADE,
  member_id   uuid        NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (place_id, member_id)
);
CREATE INDEX IF NOT EXISTS ix_local_guide_votes__member ON public.local_guide_votes (member_id);

CREATE OR REPLACE FUNCTION app.tg_local_guide_place_stamp()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.created_by_member_id := COALESCE(app.current_member_id(), NEW.created_by_member_id);
    NEW.helpful_count := 0;
    NEW.created_at := now();
  ELSE
    NEW.created_by_member_id := OLD.created_by_member_id;
    NEW.created_at := OLD.created_at;
    IF current_user = 'luuxa_app' THEN
      NEW.helpful_count := OLD.helpful_count;
    END IF;
  END IF;
  NEW.name := btrim(NEW.name);
  NEW.updated_at := now();
  RETURN NEW;
END
$$;

DROP TRIGGER IF EXISTS trg_local_guide_places__stamp ON public.local_guide_places;
CREATE TRIGGER trg_local_guide_places__stamp BEFORE INSERT OR UPDATE ON public.local_guide_places
  FOR EACH ROW EXECUTE FUNCTION app.tg_local_guide_place_stamp();

DROP TRIGGER IF EXISTS trg_local_guide_places__audit ON public.local_guide_places;
CREATE TRIGGER trg_local_guide_places__audit AFTER INSERT OR UPDATE OR DELETE ON public.local_guide_places
  FOR EACH ROW EXECUTE FUNCTION app.tg_audit('id', 'name,category');

CREATE OR REPLACE FUNCTION app.tg_local_guide_vote_sync()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, app, pg_temp
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.local_guide_places
       SET helpful_count = (SELECT count(*)::int FROM public.local_guide_votes WHERE place_id = NEW.place_id)
     WHERE id = NEW.place_id;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.local_guide_places
       SET helpful_count = (SELECT count(*)::int FROM public.local_guide_votes WHERE place_id = OLD.place_id)
     WHERE id = OLD.place_id;
    RETURN OLD;
  END IF;
  RETURN NULL;
END
$$;

ALTER FUNCTION app.tg_local_guide_vote_sync() OWNER TO luuxa_definer;
REVOKE ALL ON FUNCTION app.tg_local_guide_vote_sync() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.tg_local_guide_vote_sync() TO luuxa_app, luuxa_worker, luuxa_definer, luuxa_owner;

DROP TRIGGER IF EXISTS trg_local_guide_votes__sync ON public.local_guide_votes;
CREATE TRIGGER trg_local_guide_votes__sync AFTER INSERT OR DELETE ON public.local_guide_votes
  FOR EACH ROW EXECUTE FUNCTION app.tg_local_guide_vote_sync();

ALTER TABLE public.local_guide_places ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.local_guide_places FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS local_guide_places__select ON public.local_guide_places;
CREATE POLICY local_guide_places__select ON public.local_guide_places FOR SELECT TO luuxa_app
  USING ((SELECT app.has_permission('member.read')));
DROP POLICY IF EXISTS local_guide_places__insert ON public.local_guide_places;
CREATE POLICY local_guide_places__insert ON public.local_guide_places FOR INSERT TO luuxa_app
  WITH CHECK ((SELECT app.has_permission('member.read')) AND (created_by_member_id IS NULL OR (SELECT app.is_self(created_by_member_id))));
DROP POLICY IF EXISTS local_guide_places__update ON public.local_guide_places;
CREATE POLICY local_guide_places__update ON public.local_guide_places FOR UPDATE TO luuxa_app
  USING ((SELECT app.is_self(created_by_member_id)) OR (SELECT app.has_permission('setting.write')) OR (SELECT app.has_permission('forum.moderate')))
  WITH CHECK ((SELECT app.is_self(created_by_member_id)) OR (SELECT app.has_permission('setting.write')) OR (SELECT app.has_permission('forum.moderate')));
DROP POLICY IF EXISTS local_guide_places__delete ON public.local_guide_places;
CREATE POLICY local_guide_places__delete ON public.local_guide_places FOR DELETE TO luuxa_app
  USING ((SELECT app.is_self(created_by_member_id)) OR (SELECT app.has_permission('setting.write')) OR (SELECT app.has_permission('forum.moderate')));

ALTER TABLE public.local_guide_places OWNER TO luuxa_owner;
REVOKE ALL ON public.local_guide_places FROM luuxa_app;
GRANT SELECT, DELETE ON public.local_guide_places TO luuxa_app;
GRANT INSERT (category, name, address, distance_note, hours_note, price_note, maps_url, tips, created_by_member_id) ON public.local_guide_places TO luuxa_app;
GRANT UPDATE (category, name, address, distance_note, hours_note, price_note, maps_url, tips) ON public.local_guide_places TO luuxa_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.local_guide_places TO luuxa_worker, luuxa_definer;

ALTER TABLE public.local_guide_votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.local_guide_votes FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS local_guide_votes__select ON public.local_guide_votes;
CREATE POLICY local_guide_votes__select ON public.local_guide_votes FOR SELECT TO luuxa_app
  USING ((SELECT app.has_permission('member.read')));
DROP POLICY IF EXISTS local_guide_votes__insert ON public.local_guide_votes;
CREATE POLICY local_guide_votes__insert ON public.local_guide_votes FOR INSERT TO luuxa_app
  WITH CHECK ((SELECT app.is_self(member_id)));
DROP POLICY IF EXISTS local_guide_votes__delete ON public.local_guide_votes;
CREATE POLICY local_guide_votes__delete ON public.local_guide_votes FOR DELETE TO luuxa_app
  USING ((SELECT app.is_self(member_id)));

ALTER TABLE public.local_guide_votes OWNER TO luuxa_owner;
REVOKE ALL ON public.local_guide_votes FROM luuxa_app;
GRANT SELECT, INSERT, DELETE ON public.local_guide_votes TO luuxa_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.local_guide_votes TO luuxa_worker, luuxa_definer;

-- ---------------------------------------------------------------------
-- 3. Trạng thái nhanh trong ngày ("Hôm nay tôi đang…")
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.member_daily_statuses (
  member_id   uuid        PRIMARY KEY REFERENCES public.members(id) ON DELETE CASCADE,
  preset      text        NOT NULL DEFAULT 'custom',
  emoji       text        NOT NULL DEFAULT '✨',
  message     text        NOT NULL,
  expires_at  timestamptz NOT NULL,
  updated_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ck_member_daily_statuses__preset  CHECK (char_length(btrim(preset)) BETWEEN 1 AND 32),
  CONSTRAINT ck_member_daily_statuses__emoji   CHECK (char_length(btrim(emoji)) BETWEEN 1 AND 16),
  CONSTRAINT ck_member_daily_statuses__message CHECK (char_length(btrim(message)) BETWEEN 1 AND 80)
);
CREATE INDEX IF NOT EXISTS ix_member_daily_statuses__exp ON public.member_daily_statuses (expires_at);

DROP TRIGGER IF EXISTS trg_member_daily_statuses__audit ON public.member_daily_statuses;
CREATE TRIGGER trg_member_daily_statuses__audit AFTER INSERT OR UPDATE OR DELETE ON public.member_daily_statuses
  FOR EACH ROW EXECUTE FUNCTION app.tg_audit('member_id', 'preset,message');

ALTER TABLE public.member_daily_statuses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.member_daily_statuses FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS member_daily_statuses__select ON public.member_daily_statuses;
CREATE POLICY member_daily_statuses__select ON public.member_daily_statuses FOR SELECT TO luuxa_app
  USING ((SELECT app.has_permission('member.read')) AND (expires_at > now() OR (SELECT app.is_self(member_id))));
DROP POLICY IF EXISTS member_daily_statuses__insert ON public.member_daily_statuses;
CREATE POLICY member_daily_statuses__insert ON public.member_daily_statuses FOR INSERT TO luuxa_app
  WITH CHECK ((SELECT app.is_self(member_id)));
DROP POLICY IF EXISTS member_daily_statuses__update ON public.member_daily_statuses;
CREATE POLICY member_daily_statuses__update ON public.member_daily_statuses FOR UPDATE TO luuxa_app
  USING ((SELECT app.is_self(member_id))) WITH CHECK ((SELECT app.is_self(member_id)));
DROP POLICY IF EXISTS member_daily_statuses__delete ON public.member_daily_statuses;
CREATE POLICY member_daily_statuses__delete ON public.member_daily_statuses FOR DELETE TO luuxa_app
  USING ((SELECT app.is_self(member_id)));

ALTER TABLE public.member_daily_statuses OWNER TO luuxa_owner;
REVOKE ALL ON public.member_daily_statuses FROM luuxa_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.member_daily_statuses TO luuxa_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.member_daily_statuses TO luuxa_worker, luuxa_definer;

-- ---------------------------------------------------------------------
-- 4. Cập nhật app.fn_tour_3d_board(): thêm dailyStatus theo phòng + galleryPhotos
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app.fn_tour_3d_board()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, app, extensions, pg_temp
AS $$
  SELECT CASE
    WHEN NOT app.is_authenticated() OR NOT app.has_permission('member.read') THEN NULL
    ELSE (
      WITH today_info AS (
        SELECT
          app.local_today() AS d,
          date_trunc('week', app.local_today())::date AS ws,
          (app.local_today()::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh') AS day_start,
          ((app.local_today() + 1)::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh') AS day_end
      ),
      chosen_week AS (
        SELECT w.id, w.week_start
          FROM public.duty_weeks w, today_info t
         ORDER BY
           (w.week_start = t.ws) DESC,
           (w.week_start <= t.ws) DESC,
           abs(w.week_start - t.ws) ASC,
           w.week_start DESC
         LIMIT 1
      )
      SELECT jsonb_build_object(
        'houseHead', COALESCE(
          (
            SELECT COALESCE(m.full_name, m.display_name)
              FROM public.member_positions mp
              JOIN public.positions p ON p.id = mp.position_id
              JOIN public.members m ON m.id = mp.member_id
             WHERE p.code = 'house_head'
               AND mp.starts_on <= app.local_today()
               AND (mp.ends_on IS NULL OR mp.ends_on >= app.local_today())
               AND m.deleted_at IS NULL
               AND m.status IN ('active', 'on_leave')
             ORDER BY m.member_no
             LIMIT 1
          ),
          (
            SELECT COALESCE(m.full_name, m.display_name)
              FROM public.user_roles ur
              JOIN public.roles r ON r.id = ur.role_id
              JOIN public.members m ON m.user_id = ur.user_id
             WHERE r.code = 'house_head'
               AND ur.revoked_at IS NULL
               AND (ur.valid_to IS NULL OR ur.valid_to > now())
               AND m.deleted_at IS NULL
               AND m.status IN ('active', 'on_leave')
             ORDER BY m.member_no
             LIMIT 1
          ),
          ''
        ),
        'members', COALESCE(
          (
            SELECT jsonb_agg(COALESCE(m.display_name, m.full_name) ORDER BY m.member_no, m.display_name)
              FROM public.members m
             WHERE m.deleted_at IS NULL
               AND m.status IN ('active', 'on_leave')
          ),
          '[]'::jsonb
        ),
        'dutyWeekStart', (SELECT cw.week_start::text FROM chosen_week cw),
        'dutyMembers', COALESCE(
          (
            SELECT jsonb_agg(COALESCE(m.display_name, m.full_name) ORDER BY m.display_name)
              FROM chosen_week cw
              JOIN public.duty_week_members wm ON wm.week_id = cw.id
              JOIN public.members m ON m.id = wm.member_id
             WHERE m.deleted_at IS NULL
               AND m.status IN ('active', 'on_leave')
          ),
          '[]'::jsonb
        ),
        'absences', COALESCE(
          (
            SELECT jsonb_agg(
              jsonb_build_object(
                'memberId', a.member_id,
                'name', a.member_name,
                'startsOn', a.starts_on,
                'endsOn', a.ends_on
              )
              ORDER BY a.starts_at, a.member_name
            )
              FROM (
                SELECT
                  l.member_id,
                  COALESCE(m.display_name, m.full_name) AS member_name,
                  l.starts_at,
                  to_char(l.starts_at AT TIME ZONE 'Asia/Ho_Chi_Minh', 'DD/MM') AS starts_on,
                  to_char(
                    GREATEST(
                      l.ends_at,
                      COALESCE((SELECT max(x.new_ends_at) FROM public.leave_extensions x WHERE x.leave_request_id = l.id), l.ends_at)
                    ) AT TIME ZONE 'Asia/Ho_Chi_Minh',
                    'DD/MM'
                  ) AS ends_on
                  FROM public.leave_requests l
                  JOIN public.members m ON m.id = l.member_id
                  CROSS JOIN today_info t
                 WHERE l.status = 'approved'
                   AND m.deleted_at IS NULL
                   AND m.status IN ('active', 'on_leave')
                   AND l.kind::text IN ('overnight_out', 'long_leave', 'home_visit', 'tet_break', 'summer_break', 'holiday_break', 'other')
                   AND l.starts_at < t.day_end
                   AND GREATEST(
                     l.ends_at,
                     COALESCE((SELECT max(x.new_ends_at) FROM public.leave_extensions x WHERE x.leave_request_id = l.id), l.ends_at)
                   ) >= t.day_start
              ) a
          ),
          '[]'::jsonb
        ),
        'memberQrs', COALESCE(
          (
            SELECT jsonb_agg(
              jsonb_build_object(
                'memberId', m.id,
                'displayName', COALESCE(m.display_name, m.full_name),
                'fullName', m.full_name,
                'roomCode', r.room_code,
                'bankBin', pa.bank_bin,
                'bankName', pa.bank_name,
                'accountNo', pa.account_no,
                'accountName', pa.account_name,
                'qrFileId', pa.qr_file_id,
                'note', pa.note
              )
              ORDER BY m.member_no, m.display_name
            )
              FROM public.member_payment_accounts pa
              JOIN public.members m ON m.id = pa.member_id
              LEFT JOIN public.v_member_current_room r ON r.member_id = m.id
             WHERE m.deleted_at IS NULL
               AND m.status IN ('active', 'on_leave')
          ),
          '[]'::jsonb
        ),
        'rooms', COALESCE(
          (
            SELECT jsonb_agg(
              jsonb_build_object(
                'roomCode', rm.code,
                'roomName', rm.name,
                'capacity', rm.capacity,
                'members', COALESCE(
                  (
                    SELECT jsonb_agg(
                      jsonb_build_object(
                        'memberId', m.id,
                        'displayName', COALESCE(m.display_name, m.full_name),
                        'fullName', m.full_name,
                        'status', m.status::text,
                        'dailyStatus', CASE
                          WHEN ds.member_id IS NOT NULL AND ds.expires_at > now() THEN jsonb_build_object(
                            'preset', ds.preset,
                            'emoji', ds.emoji,
                            'message', ds.message
                          )
                          ELSE NULL
                        END
                      )
                      ORDER BY m.member_no, m.display_name
                    )
                      FROM public.v_member_current_room v
                      JOIN public.members m ON m.id = v.member_id
                      LEFT JOIN public.member_daily_statuses ds ON ds.member_id = m.id
                     WHERE v.room_id = rm.id
                       AND m.deleted_at IS NULL
                       AND m.status IN ('active', 'on_leave')
                  ),
                  '[]'::jsonb
                )
              )
              ORDER BY rm.code
            )
              FROM public.rooms rm
             WHERE rm.deleted_at IS NULL
               AND rm.room_type = 'bedroom'
          ),
          '[]'::jsonb
        ),
        'galleryPhotos', COALESCE(
          (
            SELECT jsonb_agg(
              jsonb_build_object(
                'photoId', g.id,
                'fileId', g.file_id,
                'caption', g.caption,
                'albumId', g.album_id,
                'albumTitle', g.album_title
              )
            )
              FROM (
                SELECT ap.id, ap.file_id, ap.caption, a.id AS album_id, a.title AS album_title
                  FROM public.album_photos ap
                  JOIN public.albums a ON a.id = ap.album_id
                 WHERE ap.deleted_at IS NULL
                   AND ap.status = 'published'
                   AND a.deleted_at IS NULL
                   AND a.status = 'published'
                   AND a.visibility = 'community'
                 ORDER BY a.is_featured DESC, ap.likes_count DESC, ap.created_at DESC
                 LIMIT 6
              ) g
          ),
          '[]'::jsonb
        )
      )
    )
  END
$$;

ALTER FUNCTION app.fn_tour_3d_board() OWNER TO luuxa_definer;
REVOKE ALL ON FUNCTION app.fn_tour_3d_board() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.fn_tour_3d_board() TO luuxa_app, luuxa_worker, luuxa_definer, luuxa_owner;

COMMIT;
