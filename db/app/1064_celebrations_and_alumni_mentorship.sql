-- =====================================================================
-- 1064 — THIỆP CHÚC MỪNG SINH NHẬT & LỄ BỔN MẠNG + MẠNG LƯỚI CỐ VẤN CỰU THÀNH VIÊN.
--   • Chạy SAU 1063. Idempotent.
--   • celebration_wishes: lời chúc sinh nhật / lễ Bổn mạng giữa anh em.
--   • app.fn_celebration_candidates(): trả tháng/ngày sinh (MM-DD, KHÔNG trả năm sinh) + Tên Thánh để tính dịp chúc mừng.
--   • Mở rộng alumni_profiles: willing_to_mentor, mentor_topics, cv_review_available, contact_link.
--   • alumni_opportunities: bảng tin thực tập, việc làm, học bổng, cố vấn do cựu thành viên / người quản lý đăng.
-- =====================================================================
BEGIN;

-- ---------------------------------------------------------------------
-- 1. Thiệp chúc mừng Sinh nhật & Lễ Bổn mạng
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.celebration_wishes (
  id                uuid        PRIMARY KEY DEFAULT app.uuid_v7(),
  target_member_id  uuid        NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  author_member_id  uuid        NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  occasion          text        NOT NULL,
  occasion_year     integer     NOT NULL,
  message           text        NOT NULL,
  sticker           text        NOT NULL DEFAULT '🎉',
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ux_celebration_wishes__unique UNIQUE (target_member_id, author_member_id, occasion, occasion_year),
  CONSTRAINT ck_celebration_wishes__not_self CHECK (target_member_id <> author_member_id),
  CONSTRAINT ck_celebration_wishes__occasion CHECK (occasion IN ('birthday', 'patron_feast')),
  CONSTRAINT ck_celebration_wishes__year     CHECK (occasion_year BETWEEN 2020 AND 2100),
  CONSTRAINT ck_celebration_wishes__message  CHECK (char_length(btrim(message)) BETWEEN 2 AND 400),
  CONSTRAINT ck_celebration_wishes__sticker  CHECK (char_length(btrim(sticker)) BETWEEN 1 AND 16)
);
CREATE INDEX IF NOT EXISTS ix_celebration_wishes__target ON public.celebration_wishes (occasion_year, occasion, target_member_id, created_at DESC);
CREATE INDEX IF NOT EXISTS ix_celebration_wishes__author ON public.celebration_wishes (author_member_id);

CREATE OR REPLACE FUNCTION app.tg_celebration_wishes_stamp()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.author_member_id := COALESCE(app.current_member_id(), NEW.author_member_id);
    NEW.created_at := now();
  ELSE
    NEW.target_member_id := OLD.target_member_id;
    NEW.author_member_id := OLD.author_member_id;
    NEW.occasion := OLD.occasion;
    NEW.occasion_year := OLD.occasion_year;
    NEW.created_at := OLD.created_at;
  END IF;
  NEW.message := btrim(NEW.message);
  NEW.sticker := COALESCE(NULLIF(btrim(NEW.sticker), ''), '🎉');
  NEW.updated_at := now();
  RETURN NEW;
END
$$;

DROP TRIGGER IF EXISTS trg_celebration_wishes__stamp ON public.celebration_wishes;
CREATE TRIGGER trg_celebration_wishes__stamp BEFORE INSERT OR UPDATE ON public.celebration_wishes
  FOR EACH ROW EXECUTE FUNCTION app.tg_celebration_wishes_stamp();

DROP TRIGGER IF EXISTS trg_celebration_wishes__audit ON public.celebration_wishes;
CREATE TRIGGER trg_celebration_wishes__audit AFTER INSERT OR UPDATE OR DELETE ON public.celebration_wishes
  FOR EACH ROW EXECUTE FUNCTION app.tg_audit('id', 'occasion,message');

ALTER TABLE public.celebration_wishes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.celebration_wishes FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS celebration_wishes__select ON public.celebration_wishes;
CREATE POLICY celebration_wishes__select ON public.celebration_wishes FOR SELECT TO luuxa_app
  USING ((SELECT app.has_permission('member.read')));
DROP POLICY IF EXISTS celebration_wishes__insert ON public.celebration_wishes;
CREATE POLICY celebration_wishes__insert ON public.celebration_wishes FOR INSERT TO luuxa_app
  WITH CHECK ((SELECT app.has_permission('member.read')) AND (SELECT app.is_self(author_member_id)));
DROP POLICY IF EXISTS celebration_wishes__update ON public.celebration_wishes;
CREATE POLICY celebration_wishes__update ON public.celebration_wishes FOR UPDATE TO luuxa_app
  USING ((SELECT app.is_self(author_member_id))) WITH CHECK ((SELECT app.is_self(author_member_id)));
DROP POLICY IF EXISTS celebration_wishes__delete ON public.celebration_wishes;
CREATE POLICY celebration_wishes__delete ON public.celebration_wishes FOR DELETE TO luuxa_app
  USING ((SELECT app.is_self(author_member_id)) OR (SELECT app.has_permission('forum.moderate')));

ALTER TABLE public.celebration_wishes OWNER TO luuxa_owner;
REVOKE ALL ON public.celebration_wishes FROM luuxa_app;
GRANT SELECT, DELETE ON public.celebration_wishes TO luuxa_app;
GRANT INSERT (target_member_id, author_member_id, occasion, occasion_year, message, sticker) ON public.celebration_wishes TO luuxa_app;
GRANT UPDATE (message, sticker) ON public.celebration_wishes TO luuxa_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.celebration_wishes TO luuxa_worker, luuxa_definer;

-- Hàm chỉ trả MM-DD sinh nhật (KHÔNG lộ năm sinh) + Tên Thánh của thành viên đang sinh hoạt
CREATE OR REPLACE FUNCTION app.fn_celebration_candidates()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, app, pg_temp
AS $$
  SELECT CASE
    WHEN NOT app.is_authenticated() OR NOT app.has_permission('member.read') THEN '[]'::jsonb
    ELSE COALESCE(
      (
        SELECT jsonb_agg(
          jsonb_build_object(
            'memberId', m.id,
            'displayName', COALESCE(m.display_name, m.full_name),
            'fullName', m.full_name,
            'avatarFileId', m.avatar_file_id,
            'birthMmdd', CASE WHEN mpd.birth_date IS NOT NULL THEN to_char(mpd.birth_date, 'MM-DD') ELSE NULL END,
            'holyName', cp.holy_name
          )
          ORDER BY m.member_no, m.display_name
        )
          FROM public.members m
          LEFT JOIN public.member_private_details mpd ON mpd.member_id = m.id
          LEFT JOIN public.catholic_profiles cp ON cp.member_id = m.id
         WHERE m.deleted_at IS NULL
           AND m.status IN ('active', 'on_leave')
           AND (mpd.birth_date IS NOT NULL OR cp.holy_name IS NOT NULL)
      ),
      '[]'::jsonb
    )
  END
$$;

ALTER FUNCTION app.fn_celebration_candidates() OWNER TO luuxa_definer;
REVOKE ALL ON FUNCTION app.fn_celebration_candidates() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.fn_celebration_candidates() TO luuxa_app, luuxa_worker, luuxa_definer, luuxa_owner;

-- ---------------------------------------------------------------------
-- 2. Nâng cấp Mạng lưới Cố vấn Cựu thành viên
-- ---------------------------------------------------------------------
ALTER TABLE public.alumni_profiles
  ADD COLUMN IF NOT EXISTS willing_to_mentor boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS mentor_topics text,
  ADD COLUMN IF NOT EXISTS cv_review_available boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS contact_link text;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ck_alumni_profiles__mentor_topics') THEN
    ALTER TABLE public.alumni_profiles
      ADD CONSTRAINT ck_alumni_profiles__mentor_topics CHECK (mentor_topics IS NULL OR char_length(mentor_topics) <= 300);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ck_alumni_profiles__contact_link') THEN
    ALTER TABLE public.alumni_profiles
      ADD CONSTRAINT ck_alumni_profiles__contact_link CHECK (contact_link IS NULL OR char_length(contact_link) <= 300);
  END IF;
END
$$;

GRANT INSERT (willing_to_mentor, mentor_topics, cv_review_available, contact_link) ON public.alumni_profiles TO luuxa_app;
GRANT UPDATE (willing_to_mentor, mentor_topics, cv_review_available, contact_link) ON public.alumni_profiles TO luuxa_app;

-- Bảng tin cơ hội thực tập / việc làm / học bổng / cố vấn từ cựu thành viên
CREATE TABLE IF NOT EXISTS public.alumni_opportunities (
  id                    uuid        PRIMARY KEY DEFAULT app.uuid_v7(),
  posted_by_member_id   uuid        NOT NULL REFERENCES public.members(id) ON DELETE RESTRICT,
  kind                  text        NOT NULL,
  title                 text        NOT NULL,
  company               text,
  location              text,
  major_tags            text,
  description           text        NOT NULL,
  apply_url             text,
  expires_on            date,
  is_closed             boolean     NOT NULL DEFAULT false,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ck_alumni_opp__kind        CHECK (kind IN ('internship', 'job', 'scholarship', 'mentorship')),
  CONSTRAINT ck_alumni_opp__title       CHECK (char_length(btrim(title)) BETWEEN 3 AND 160),
  CONSTRAINT ck_alumni_opp__company     CHECK (company IS NULL OR char_length(company) <= 120),
  CONSTRAINT ck_alumni_opp__location    CHECK (location IS NULL OR char_length(location) <= 120),
  CONSTRAINT ck_alumni_opp__major_tags  CHECK (major_tags IS NULL OR char_length(major_tags) <= 160),
  CONSTRAINT ck_alumni_opp__description CHECK (char_length(btrim(description)) BETWEEN 5 AND 1500),
  CONSTRAINT ck_alumni_opp__apply_url   CHECK (apply_url IS NULL OR char_length(apply_url) <= 500)
);
CREATE INDEX IF NOT EXISTS ix_alumni_opp__created ON public.alumni_opportunities (is_closed, created_at DESC);
CREATE INDEX IF NOT EXISTS ix_alumni_opp__poster ON public.alumni_opportunities (posted_by_member_id);

CREATE OR REPLACE FUNCTION app.tg_alumni_opp_stamp()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.posted_by_member_id := COALESCE(app.current_member_id(), NEW.posted_by_member_id);
    NEW.created_at := now();
  ELSE
    NEW.posted_by_member_id := OLD.posted_by_member_id;
    NEW.created_at := OLD.created_at;
  END IF;
  NEW.title := btrim(NEW.title);
  NEW.description := btrim(NEW.description);
  NEW.updated_at := now();
  RETURN NEW;
END
$$;

DROP TRIGGER IF EXISTS trg_alumni_opp__stamp ON public.alumni_opportunities;
CREATE TRIGGER trg_alumni_opp__stamp BEFORE INSERT OR UPDATE ON public.alumni_opportunities
  FOR EACH ROW EXECUTE FUNCTION app.tg_alumni_opp_stamp();

DROP TRIGGER IF EXISTS trg_alumni_opp__audit ON public.alumni_opportunities;
CREATE TRIGGER trg_alumni_opp__audit AFTER INSERT OR UPDATE OR DELETE ON public.alumni_opportunities
  FOR EACH ROW EXECUTE FUNCTION app.tg_audit('id', 'kind,title');

ALTER TABLE public.alumni_opportunities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alumni_opportunities FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS alumni_opp__select ON public.alumni_opportunities;
CREATE POLICY alumni_opp__select ON public.alumni_opportunities FOR SELECT TO luuxa_app
  USING ((SELECT app.has_permission('member.read')));
DROP POLICY IF EXISTS alumni_opp__insert ON public.alumni_opportunities;
CREATE POLICY alumni_opp__insert ON public.alumni_opportunities FOR INSERT TO luuxa_app
  WITH CHECK ((SELECT app.has_permission('member.read')) AND (SELECT app.is_self(posted_by_member_id)));
DROP POLICY IF EXISTS alumni_opp__update ON public.alumni_opportunities;
CREATE POLICY alumni_opp__update ON public.alumni_opportunities FOR UPDATE TO luuxa_app
  USING ((SELECT app.is_self(posted_by_member_id)) OR (SELECT app.has_permission('member.update')))
  WITH CHECK ((SELECT app.is_self(posted_by_member_id)) OR (SELECT app.has_permission('member.update')));
DROP POLICY IF EXISTS alumni_opp__delete ON public.alumni_opportunities;
CREATE POLICY alumni_opp__delete ON public.alumni_opportunities FOR DELETE TO luuxa_app
  USING ((SELECT app.is_self(posted_by_member_id)) OR (SELECT app.has_permission('member.update')));

ALTER TABLE public.alumni_opportunities OWNER TO luuxa_owner;
REVOKE ALL ON public.alumni_opportunities FROM luuxa_app;
GRANT SELECT, DELETE ON public.alumni_opportunities TO luuxa_app;
GRANT INSERT (posted_by_member_id, kind, title, company, location, major_tags, description, apply_url, expires_on, is_closed) ON public.alumni_opportunities TO luuxa_app;
GRANT UPDATE (kind, title, company, location, major_tags, description, apply_url, expires_on, is_closed) ON public.alumni_opportunities TO luuxa_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.alumni_opportunities TO luuxa_worker, luuxa_definer;

COMMIT;
