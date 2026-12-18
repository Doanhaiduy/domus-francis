-- =====================================================================
-- 1066 — THIÊN THẦN HỘ MỆNH (SECRET SANTA) + ĐỐ VUI CUỐI TUẦN + AI GỢI Ý CÂU HỎI.
--   • Chạy SAU 1065. Idempotent.
--   • Quyền community.activity.manage (admin, house_head, vice_head, liturgy_lead, media_lead).
--   • secret_santa_rounds / secret_santa_participants / secret_santa_messages:
--       - luuxa_app KHÔNG đọc cột recipient_member_id và KHÔNG đọc trực tiếp secret_santa_messages
--         (để tuyệt đối không lộ Thiên Thần Hộ Mệnh trước khi mở khóa!).
--       - Ghép cặp vòng tròn (derangement) + xem trạng thái + gửi tin ẩn danh qua hàm SECURITY DEFINER.
--   • quiz_sets / quiz_questions / quiz_attempts:
--       - luuxa_app KHÔNG đọc cột correct_index/explanation trực tiếp (đọc & chấm qua hàm definer).
--   • Thêm tác vụ AI community.quiz_generate vào ai_task_types (mặc định tắt — bật ở Quản trị → Trợ lý AI).
-- =====================================================================
BEGIN;

INSERT INTO public.permissions (code, module, description, is_sensitive)
VALUES ('community.activity.manage', 'community', 'Tạo và điều hành Thiên Thần Hộ Mệnh, Đố vui cuối tuần và hoạt động sinh hoạt', false)
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_code)
SELECT r.id, 'community.activity.manage'
  FROM public.roles r
 WHERE r.code IN ('admin', 'house_head', 'vice_head', 'liturgy_lead', 'media_lead')
ON CONFLICT DO NOTHING;

INSERT INTO public.ai_task_types (code, name_vi, description, technique, model_tier, data_class, required_consent_purpose, human_review_required, external_call_allowed, monthly_budget_vnd)
VALUES (
  'community.quiz_generate',
  'Gợi ý câu hỏi Đố vui cuối tuần',
  'Gợi ý 5–8 câu hỏi trắc nghiệm tiếng Việt theo chủ đề Kinh Thánh, Giáo lý, Thánh Phanxicô hoặc sinh hoạt cộng đoàn. Người tạo bộ đề kiểm tra lại trước khi mở cho cả nhà.',
  'llm',
  'small',
  'internal_ok',
  NULL,
  true,
  true,
  NULL
)
ON CONFLICT (code) DO NOTHING;

-- ---------------------------------------------------------------------
-- 1. Thiên Thần Hộ Mệnh (Secret Santa)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.secret_santa_rounds (
  id           uuid        PRIMARY KEY DEFAULT app.uuid_v7(),
  title        text        NOT NULL,
  season_label text,
  description  text,
  budget_hint  text,
  status       text        NOT NULL DEFAULT 'signup',
  reveal_at    timestamptz,
  created_by   uuid        REFERENCES public.users(id) ON DELETE SET NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ck_ss_rounds__title  CHECK (char_length(btrim(title)) BETWEEN 2 AND 120),
  CONSTRAINT ck_ss_rounds__season CHECK (season_label IS NULL OR char_length(season_label) <= 60),
  CONSTRAINT ck_ss_rounds__desc   CHECK (description IS NULL OR char_length(description) <= 500),
  CONSTRAINT ck_ss_rounds__budget CHECK (budget_hint IS NULL OR char_length(budget_hint) <= 100),
  CONSTRAINT ck_ss_rounds__status CHECK (status IN ('signup', 'matched', 'revealed', 'closed'))
);
CREATE INDEX IF NOT EXISTS ix_ss_rounds__created ON public.secret_santa_rounds (created_at DESC);
CREATE INDEX IF NOT EXISTS ix_ss_rounds__created_by ON public.secret_santa_rounds (created_by) WHERE created_by IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.secret_santa_participants (
  round_id             uuid        NOT NULL REFERENCES public.secret_santa_rounds(id) ON DELETE CASCADE,
  member_id            uuid        NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  wishlist             text,
  recipient_member_id  uuid        REFERENCES public.members(id) ON DELETE SET NULL,
  joined_at            timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (round_id, member_id),
  CONSTRAINT ck_ss_part__not_self CHECK (recipient_member_id IS NULL OR recipient_member_id <> member_id),
  CONSTRAINT ck_ss_part__wishlist CHECK (wishlist IS NULL OR char_length(wishlist) <= 400)
);
CREATE INDEX IF NOT EXISTS ix_ss_part__recipient ON public.secret_santa_participants (round_id, recipient_member_id);
CREATE INDEX IF NOT EXISTS ix_ss_part__member ON public.secret_santa_participants (member_id);
CREATE INDEX IF NOT EXISTS ix_ss_part__recipient_member ON public.secret_santa_participants (recipient_member_id) WHERE recipient_member_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.secret_santa_messages (
  id                   uuid        PRIMARY KEY DEFAULT app.uuid_v7(),
  round_id             uuid        NOT NULL REFERENCES public.secret_santa_rounds(id) ON DELETE CASCADE,
  sender_member_id     uuid        NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  recipient_member_id  uuid        NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  direction            text        NOT NULL,
  content              text        NOT NULL,
  created_at           timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ck_ss_msg__dir     CHECK (direction IN ('angel_to_child', 'child_to_angel')),
  CONSTRAINT ck_ss_msg__content CHECK (char_length(btrim(content)) BETWEEN 1 AND 500)
);
CREATE INDEX IF NOT EXISTS ix_ss_msg__round ON public.secret_santa_messages (round_id, created_at ASC);
CREATE INDEX IF NOT EXISTS ix_ss_msg__sender ON public.secret_santa_messages (sender_member_id);
CREATE INDEX IF NOT EXISTS ix_ss_msg__recipient ON public.secret_santa_messages (recipient_member_id);

CREATE OR REPLACE FUNCTION app.tg_ss_rounds_stamp()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.created_by := COALESCE(app.current_user_id(), NEW.created_by);
    NEW.created_at := now();
  END IF;
  NEW.title := btrim(NEW.title);
  NEW.updated_at := now();
  RETURN NEW;
END
$$;

DROP TRIGGER IF EXISTS trg_ss_rounds__stamp ON public.secret_santa_rounds;
CREATE TRIGGER trg_ss_rounds__stamp BEFORE INSERT OR UPDATE ON public.secret_santa_rounds
  FOR EACH ROW EXECUTE FUNCTION app.tg_ss_rounds_stamp();

DROP TRIGGER IF EXISTS trg_ss_rounds__audit ON public.secret_santa_rounds;
CREATE TRIGGER trg_ss_rounds__audit AFTER INSERT OR UPDATE OR DELETE ON public.secret_santa_rounds
  FOR EACH ROW EXECUTE FUNCTION app.tg_audit('id', 'title,status');

ALTER TABLE public.secret_santa_rounds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.secret_santa_rounds FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS ss_rounds__select ON public.secret_santa_rounds;
CREATE POLICY ss_rounds__select ON public.secret_santa_rounds FOR SELECT TO luuxa_app
  USING ((SELECT app.has_permission('member.read')));
DROP POLICY IF EXISTS ss_rounds__manage ON public.secret_santa_rounds;
CREATE POLICY ss_rounds__manage ON public.secret_santa_rounds FOR ALL TO luuxa_app
  USING ((SELECT app.has_permission('community.activity.manage')))
  WITH CHECK ((SELECT app.has_permission('community.activity.manage')));

ALTER TABLE public.secret_santa_rounds OWNER TO luuxa_owner;
REVOKE ALL ON public.secret_santa_rounds FROM luuxa_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.secret_santa_rounds TO luuxa_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.secret_santa_rounds TO luuxa_worker, luuxa_definer;

ALTER TABLE public.secret_santa_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.secret_santa_participants FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS ss_part__select ON public.secret_santa_participants;
CREATE POLICY ss_part__select ON public.secret_santa_participants FOR SELECT TO luuxa_app
  USING ((SELECT app.has_permission('member.read')));
DROP POLICY IF EXISTS ss_part__insert ON public.secret_santa_participants;
CREATE POLICY ss_part__insert ON public.secret_santa_participants FOR INSERT TO luuxa_app
  WITH CHECK ((SELECT app.is_self(member_id)) AND EXISTS (SELECT 1 FROM public.secret_santa_rounds r WHERE r.id = round_id AND r.status = 'signup'));
DROP POLICY IF EXISTS ss_part__update ON public.secret_santa_participants;
CREATE POLICY ss_part__update ON public.secret_santa_participants FOR UPDATE TO luuxa_app
  USING ((SELECT app.is_self(member_id))) WITH CHECK ((SELECT app.is_self(member_id)));
DROP POLICY IF EXISTS ss_part__delete ON public.secret_santa_participants;
CREATE POLICY ss_part__delete ON public.secret_santa_participants FOR DELETE TO luuxa_app
  USING (((SELECT app.is_self(member_id)) OR (SELECT app.has_permission('community.activity.manage')))
         AND EXISTS (SELECT 1 FROM public.secret_santa_rounds r WHERE r.id = round_id AND r.status = 'signup'));

ALTER TABLE public.secret_santa_participants OWNER TO luuxa_owner;
REVOKE ALL ON public.secret_santa_participants FROM luuxa_app;
-- TUYỆT ĐỐI KHÔNG cấp SELECT cột recipient_member_id cho luuxa_app!
GRANT SELECT (round_id, member_id, wishlist, joined_at) ON public.secret_santa_participants TO luuxa_app;
GRANT INSERT (round_id, member_id, wishlist) ON public.secret_santa_participants TO luuxa_app;
GRANT UPDATE (wishlist) ON public.secret_santa_participants TO luuxa_app;
GRANT DELETE ON public.secret_santa_participants TO luuxa_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.secret_santa_participants TO luuxa_worker, luuxa_definer;

ALTER TABLE public.secret_santa_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.secret_santa_messages FORCE ROW LEVEL SECURITY;
ALTER TABLE public.secret_santa_messages OWNER TO luuxa_owner;
REVOKE ALL ON public.secret_santa_messages FROM luuxa_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.secret_santa_messages TO luuxa_worker, luuxa_definer;

-- Bốc thăm ghép cặp vòng tròn ngẫu nhiên (đảm bảo 100% không tự bốc trúng mình)
CREATE OR REPLACE FUNCTION app.fn_secret_santa_draw(p_round_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, app, pg_temp
AS $$
DECLARE
  v_status text;
  v_ids uuid[];
  v_n integer;
  i integer;
BEGIN
  IF NOT app.has_permission('community.activity.manage') THEN
    RAISE EXCEPTION 'Chỉ người quản lý sinh hoạt mới bốc thăm ghép cặp được.' USING ERRCODE = 'insufficient_privilege';
  END IF;

  SELECT status INTO v_status FROM public.secret_santa_rounds WHERE id = p_round_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Không tìm thấy đợt Thiên Thần Hộ Mệnh.' USING ERRCODE = 'no_data_found';
  END IF;
  IF v_status NOT IN ('signup', 'matched') THEN
    RAISE EXCEPTION 'Đợt này đã mở khóa hoặc đã đóng — không thể bốc thăm lại.' USING ERRCODE = 'check_violation';
  END IF;

  SELECT array_agg(member_id ORDER BY random()) INTO v_ids
    FROM public.secret_santa_participants
   WHERE round_id = p_round_id;

  v_n := COALESCE(array_length(v_ids, 1), 0);
  IF v_n < 2 THEN
    RAISE EXCEPTION 'Cần ít nhất 2 thành viên tham gia để bốc thăm.' USING ERRCODE = 'check_violation';
  END IF;

  FOR i IN 1..v_n LOOP
    UPDATE public.secret_santa_participants
       SET recipient_member_id = v_ids[CASE WHEN i = v_n THEN 1 ELSE i + 1 END]
     WHERE round_id = p_round_id AND member_id = v_ids[i];
  END LOOP;

  UPDATE public.secret_santa_rounds SET status = 'matched', updated_at = now() WHERE id = p_round_id;
  RETURN v_n;
END
$$;

ALTER FUNCTION app.fn_secret_santa_draw(uuid) OWNER TO luuxa_definer;
REVOKE ALL ON FUNCTION app.fn_secret_santa_draw(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.fn_secret_santa_draw(uuid) TO luuxa_app, luuxa_worker, luuxa_definer, luuxa_owner;

-- Đọc trạng thái vòng Thiên Thần Hộ Mệnh (che giấu danh tính Thiên Thần cho tới khi revealed)
CREATE OR REPLACE FUNCTION app.fn_secret_santa_state(p_round_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, app, pg_temp
AS $$
  WITH me AS (SELECT app.current_member_id() AS id),
  rnd AS (SELECT * FROM public.secret_santa_rounds WHERE id = p_round_id),
  my_part AS (SELECT p.* FROM public.secret_santa_participants p, me WHERE p.round_id = p_round_id AND p.member_id = me.id)
  SELECT CASE
    WHEN NOT app.is_authenticated() OR NOT app.has_permission('member.read') THEN NULL
    WHEN NOT EXISTS (SELECT 1 FROM rnd) THEN NULL
    ELSE (
      SELECT jsonb_build_object(
        'round', jsonb_build_object(
          'id', r.id,
          'title', r.title,
          'seasonLabel', r.season_label,
          'description', r.description,
          'budgetHint', r.budget_hint,
          'status', r.status,
          'revealAt', r.reveal_at,
          'createdAt', r.created_at
        ),
        'joined', EXISTS (SELECT 1 FROM my_part),
        'myWishlist', (SELECT mp.wishlist FROM my_part mp),
        'participants', COALESCE(
          (
            SELECT jsonb_agg(
              jsonb_build_object(
                'memberId', p.member_id,
                'displayName', COALESCE(m.display_name, m.full_name),
                'fullName', m.full_name,
                'avatarFileId', m.avatar_file_id,
                'wishlist', p.wishlist
              )
              ORDER BY COALESCE(m.display_name, m.full_name)
            )
              FROM public.secret_santa_participants p
              JOIN public.members m ON m.id = p.member_id
             WHERE p.round_id = p_round_id
          ),
          '[]'::jsonb
        ),
        'myTarget', (
          SELECT CASE
            WHEN mp.recipient_member_id IS NULL THEN NULL
            ELSE (
              SELECT jsonb_build_object(
                'memberId', tm.id,
                'displayName', COALESCE(tm.display_name, tm.full_name),
                'fullName', tm.full_name,
                'avatarFileId', tm.avatar_file_id,
                'wishlist', tp.wishlist
              )
                FROM public.members tm
                LEFT JOIN public.secret_santa_participants tp ON tp.round_id = p_round_id AND tp.member_id = tm.id
               WHERE tm.id = mp.recipient_member_id
            )
          END
          FROM my_part mp
        ),
        'myAngel', CASE
          WHEN r.status IN ('revealed', 'closed') THEN (
            SELECT jsonb_build_object(
              'memberId', am.id,
              'displayName', COALESCE(am.display_name, am.full_name),
              'fullName', am.full_name,
              'avatarFileId', am.avatar_file_id
            )
              FROM public.secret_santa_participants ap
              JOIN public.members am ON am.id = ap.member_id
              CROSS JOIN me
             WHERE ap.round_id = p_round_id AND ap.recipient_member_id = me.id
             LIMIT 1
          )
          ELSE NULL
        END,
        'reveals', CASE
          WHEN r.status IN ('revealed', 'closed') THEN COALESCE(
            (
              SELECT jsonb_agg(
                jsonb_build_object(
                  'angelId', p.member_id,
                  'angelName', COALESCE(am.display_name, am.full_name),
                  'childId', p.recipient_member_id,
                  'childName', COALESCE(cm.display_name, cm.full_name)
                )
                ORDER BY COALESCE(am.display_name, am.full_name)
              )
                FROM public.secret_santa_participants p
                JOIN public.members am ON am.id = p.member_id
                LEFT JOIN public.members cm ON cm.id = p.recipient_member_id
               WHERE p.round_id = p_round_id
            ),
            '[]'::jsonb
          )
          ELSE '[]'::jsonb
        END,
        'messages', COALESCE(
          (
            SELECT jsonb_agg(
              jsonb_build_object(
                'id', msg.id,
                'direction', msg.direction,
                'isFromMe', (msg.sender_member_id = me.id),
                'content', msg.content,
                'createdAt', msg.created_at
              )
              ORDER BY msg.created_at ASC
            )
              FROM public.secret_santa_messages msg
              CROSS JOIN me
             WHERE msg.round_id = p_round_id
               AND (msg.sender_member_id = me.id OR msg.recipient_member_id = me.id)
          ),
          '[]'::jsonb
        )
      )
      FROM rnd r
    )
  END
$$;

ALTER FUNCTION app.fn_secret_santa_state(uuid) OWNER TO luuxa_definer;
REVOKE ALL ON FUNCTION app.fn_secret_santa_state(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.fn_secret_santa_state(uuid) TO luuxa_app, luuxa_worker, luuxa_definer, luuxa_owner;

-- Gửi lời nhắn ẩn danh 2 chiều (Thiên thần ⇄ Người được bảo trợ)
CREATE OR REPLACE FUNCTION app.fn_secret_santa_send_message(p_round_id uuid, p_direction text, p_content text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, app, pg_temp
AS $$
DECLARE
  v_me uuid := app.current_member_id();
  v_status text;
  v_other uuid;
  v_id uuid;
BEGIN
  IF v_me IS NULL THEN
    RAISE EXCEPTION 'Tài khoản chưa gắn hồ sơ thành viên.' USING ERRCODE = 'insufficient_privilege';
  END IF;
  SELECT status INTO v_status FROM public.secret_santa_rounds WHERE id = p_round_id;
  IF NOT FOUND OR v_status NOT IN ('matched', 'revealed') THEN
    RAISE EXCEPTION 'Chỉ gửi nhắn tin khi vòng đã ghép cặp.' USING ERRCODE = 'check_violation';
  END IF;

  IF p_direction = 'angel_to_child' THEN
    SELECT recipient_member_id INTO v_other
      FROM public.secret_santa_participants
     WHERE round_id = p_round_id AND member_id = v_me;
  ELSIF p_direction = 'child_to_angel' THEN
    SELECT member_id INTO v_other
      FROM public.secret_santa_participants
     WHERE round_id = p_round_id AND recipient_member_id = v_me;
  ELSE
    RAISE EXCEPTION 'Hướng nhắn không hợp lệ.' USING ERRCODE = 'check_violation';
  END IF;

  IF v_other IS NULL THEN
    RAISE EXCEPTION 'Bạn chưa được ghép cặp trong vòng này.' USING ERRCODE = 'check_violation';
  END IF;

  INSERT INTO public.secret_santa_messages (round_id, sender_member_id, recipient_member_id, direction, content)
  VALUES (p_round_id, v_me, v_other, p_direction, btrim(p_content))
  RETURNING id INTO v_id;
  RETURN v_id;
END
$$;

ALTER FUNCTION app.fn_secret_santa_send_message(uuid, text, text) OWNER TO luuxa_definer;
REVOKE ALL ON FUNCTION app.fn_secret_santa_send_message(uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.fn_secret_santa_send_message(uuid, text, text) TO luuxa_app, luuxa_worker, luuxa_definer, luuxa_owner;

-- ---------------------------------------------------------------------
-- 2. Đố vui cuối tuần (Weekly Quiz)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.quiz_sets (
  id              uuid        PRIMARY KEY DEFAULT app.uuid_v7(),
  title           text        NOT NULL,
  category        text        NOT NULL DEFAULT 'mixed',
  description     text,
  time_limit_sec  integer     NOT NULL DEFAULT 300,
  status          text        NOT NULL DEFAULT 'open',
  created_by      uuid        REFERENCES public.users(id) ON DELETE SET NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ck_quiz_sets__title  CHECK (char_length(btrim(title)) BETWEEN 3 AND 160),
  CONSTRAINT ck_quiz_sets__cat    CHECK (category IN ('bible', 'catechism', 'dorm', 'saint', 'mixed')),
  CONSTRAINT ck_quiz_sets__desc   CHECK (description IS NULL OR char_length(description) <= 500),
  CONSTRAINT ck_quiz_sets__limit  CHECK (time_limit_sec BETWEEN 30 AND 3600),
  CONSTRAINT ck_quiz_sets__status CHECK (status IN ('draft', 'open', 'closed'))
);
CREATE INDEX IF NOT EXISTS ix_quiz_sets__status ON public.quiz_sets (status, created_at DESC);
CREATE INDEX IF NOT EXISTS ix_quiz_sets__created_by ON public.quiz_sets (created_by) WHERE created_by IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.quiz_questions (
  id             uuid     PRIMARY KEY DEFAULT app.uuid_v7(),
  quiz_id        uuid     NOT NULL REFERENCES public.quiz_sets(id) ON DELETE CASCADE,
  sort_order     integer  NOT NULL DEFAULT 0,
  question       text     NOT NULL,
  options        jsonb    NOT NULL,
  correct_index  smallint NOT NULL,
  explanation    text,
  CONSTRAINT ck_quiz_q__question CHECK (char_length(btrim(question)) BETWEEN 3 AND 500),
  CONSTRAINT ck_quiz_q__options  CHECK (jsonb_typeof(options) = 'array' AND jsonb_array_length(options) BETWEEN 2 AND 4),
  CONSTRAINT ck_quiz_q__correct  CHECK (correct_index BETWEEN 0 AND 3),
  CONSTRAINT ck_quiz_q__explain  CHECK (explanation IS NULL OR char_length(explanation) <= 600)
);
CREATE INDEX IF NOT EXISTS ix_quiz_q__quiz ON public.quiz_questions (quiz_id, sort_order);

CREATE TABLE IF NOT EXISTS public.quiz_attempts (
  id            uuid        PRIMARY KEY DEFAULT app.uuid_v7(),
  quiz_id       uuid        NOT NULL REFERENCES public.quiz_sets(id) ON DELETE CASCADE,
  member_id     uuid        NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  answers       jsonb       NOT NULL,
  score         integer     NOT NULL,
  total         integer     NOT NULL,
  duration_sec  integer     NOT NULL DEFAULT 0,
  submitted_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ux_quiz_attempts__unique UNIQUE (quiz_id, member_id),
  CONSTRAINT ck_quiz_attempts__score CHECK (score >= 0 AND total > 0 AND score <= total)
);
CREATE INDEX IF NOT EXISTS ix_quiz_attempts__board ON public.quiz_attempts (quiz_id, score DESC, duration_sec ASC);
CREATE INDEX IF NOT EXISTS ix_quiz_attempts__member ON public.quiz_attempts (member_id);

CREATE OR REPLACE FUNCTION app.tg_quiz_sets_stamp()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.created_by := COALESCE(app.current_user_id(), NEW.created_by);
    NEW.created_at := now();
  END IF;
  NEW.title := btrim(NEW.title);
  NEW.updated_at := now();
  RETURN NEW;
END
$$;

DROP TRIGGER IF EXISTS trg_quiz_sets__stamp ON public.quiz_sets;
CREATE TRIGGER trg_quiz_sets__stamp BEFORE INSERT OR UPDATE ON public.quiz_sets
  FOR EACH ROW EXECUTE FUNCTION app.tg_quiz_sets_stamp();

DROP TRIGGER IF EXISTS trg_quiz_sets__audit ON public.quiz_sets;
CREATE TRIGGER trg_quiz_sets__audit AFTER INSERT OR UPDATE OR DELETE ON public.quiz_sets
  FOR EACH ROW EXECUTE FUNCTION app.tg_audit('id', 'title,status');

ALTER TABLE public.quiz_sets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_sets FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS quiz_sets__select ON public.quiz_sets;
CREATE POLICY quiz_sets__select ON public.quiz_sets FOR SELECT TO luuxa_app
  USING ((SELECT app.has_permission('member.read')) AND (status <> 'draft' OR (SELECT app.has_permission('community.activity.manage'))));
DROP POLICY IF EXISTS quiz_sets__manage ON public.quiz_sets;
CREATE POLICY quiz_sets__manage ON public.quiz_sets FOR ALL TO luuxa_app
  USING ((SELECT app.has_permission('community.activity.manage')))
  WITH CHECK ((SELECT app.has_permission('community.activity.manage')));

ALTER TABLE public.quiz_sets OWNER TO luuxa_owner;
REVOKE ALL ON public.quiz_sets FROM luuxa_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.quiz_sets TO luuxa_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.quiz_sets TO luuxa_worker, luuxa_definer;

ALTER TABLE public.quiz_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_questions FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS quiz_questions__select ON public.quiz_questions;
CREATE POLICY quiz_questions__select ON public.quiz_questions FOR SELECT TO luuxa_app
  USING ((SELECT app.has_permission('community.activity.manage')));
DROP POLICY IF EXISTS quiz_questions__manage ON public.quiz_questions;
CREATE POLICY quiz_questions__manage ON public.quiz_questions FOR ALL TO luuxa_app
  USING ((SELECT app.has_permission('community.activity.manage')))
  WITH CHECK ((SELECT app.has_permission('community.activity.manage')));

ALTER TABLE public.quiz_questions OWNER TO luuxa_owner;
REVOKE ALL ON public.quiz_questions FROM luuxa_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.quiz_questions TO luuxa_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.quiz_questions TO luuxa_worker, luuxa_definer;

ALTER TABLE public.quiz_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_attempts FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS quiz_attempts__select ON public.quiz_attempts;
CREATE POLICY quiz_attempts__select ON public.quiz_attempts FOR SELECT TO luuxa_app
  USING ((SELECT app.has_permission('member.read')));
ALTER TABLE public.quiz_attempts OWNER TO luuxa_owner;
REVOKE ALL ON public.quiz_attempts FROM luuxa_app;
GRANT SELECT ON public.quiz_attempts TO luuxa_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.quiz_attempts TO luuxa_worker, luuxa_definer;

-- Đọc chi tiết bộ đề (ẩn đáp án nếu chưa nộp và không phải người quản lý)
CREATE OR REPLACE FUNCTION app.fn_quiz_get(p_quiz_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, app, pg_temp
AS $$
  WITH me AS (SELECT app.current_member_id() AS id),
  qs AS (SELECT * FROM public.quiz_sets WHERE id = p_quiz_id),
  att AS (SELECT a.* FROM public.quiz_attempts a, me WHERE a.quiz_id = p_quiz_id AND a.member_id = me.id),
  flags AS (
    SELECT
      app.has_permission('community.activity.manage') AS is_mgr,
      EXISTS (SELECT 1 FROM att) AS has_done
  )
  SELECT CASE
    WHEN NOT app.is_authenticated() OR NOT app.has_permission('member.read') THEN NULL
    WHEN NOT EXISTS (SELECT 1 FROM qs) THEN NULL
    WHEN (SELECT status FROM qs) = 'draft' AND NOT (SELECT is_mgr FROM flags) THEN NULL
    ELSE (
      SELECT jsonb_build_object(
        'quiz', jsonb_build_object(
          'id', q.id,
          'title', q.title,
          'category', q.category,
          'description', q.description,
          'timeLimitSec', q.time_limit_sec,
          'status', q.status,
          'createdAt', q.created_at
        ),
        'questions', COALESCE(
          (
            SELECT jsonb_agg(
              jsonb_build_object(
                'id', qq.id,
                'sortOrder', qq.sort_order,
                'question', qq.question,
                'options', qq.options,
                'correctIndex', CASE WHEN (f.has_done OR f.is_mgr OR q.status = 'closed') THEN qq.correct_index ELSE NULL END,
                'explanation', CASE WHEN (f.has_done OR f.is_mgr OR q.status = 'closed') THEN qq.explanation ELSE NULL END
              )
              ORDER BY qq.sort_order ASC
            )
              FROM public.quiz_questions qq
              CROSS JOIN flags f
             WHERE qq.quiz_id = p_quiz_id
          ),
          '[]'::jsonb
        ),
        'myAttempt', (
          SELECT jsonb_build_object(
            'score', a.score,
            'total', a.total,
            'durationSec', a.duration_sec,
            'answers', a.answers,
            'submittedAt', a.submitted_at
          )
            FROM att a
        ),
        'leaderboard', COALESCE(
          (
            SELECT jsonb_agg(
              jsonb_build_object(
                'memberId', lb.member_id,
                'displayName', COALESCE(m.display_name, m.full_name),
                'score', lb.score,
                'total', lb.total,
                'durationSec', lb.duration_sec,
                'submittedAt', lb.submitted_at
              )
              ORDER BY lb.score DESC, lb.duration_sec ASC, lb.submitted_at ASC
            )
              FROM (
                SELECT member_id, score, total, duration_sec, submitted_at
                  FROM public.quiz_attempts
                 WHERE quiz_id = p_quiz_id
                 ORDER BY score DESC, duration_sec ASC, submitted_at ASC
                 LIMIT 15
              ) lb
              JOIN public.members m ON m.id = lb.member_id
          ),
          '[]'::jsonb
        )
      )
      FROM qs q
    )
  END
$$;

ALTER FUNCTION app.fn_quiz_get(uuid) OWNER TO luuxa_definer;
REVOKE ALL ON FUNCTION app.fn_quiz_get(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.fn_quiz_get(uuid) TO luuxa_app, luuxa_worker, luuxa_definer, luuxa_owner;

-- Chấm điểm trên máy chủ
CREATE OR REPLACE FUNCTION app.fn_quiz_submit(p_quiz_id uuid, p_answers jsonb, p_duration_sec integer)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, app, pg_temp
AS $$
DECLARE
  v_me uuid := app.current_member_id();
  v_status text;
  v_score integer := 0;
  v_total integer := 0;
  v_dur integer := GREATEST(0, COALESCE(p_duration_sec, 0));
  rec record;
  v_ans integer;
BEGIN
  IF v_me IS NULL THEN
    RAISE EXCEPTION 'Tài khoản chưa gắn hồ sơ thành viên.' USING ERRCODE = 'insufficient_privilege';
  END IF;
  SELECT status INTO v_status FROM public.quiz_sets WHERE id = p_quiz_id;
  IF NOT FOUND OR v_status <> 'open' THEN
    RAISE EXCEPTION 'Bộ câu hỏi chưa mở hoặc đã đóng.' USING ERRCODE = 'check_violation';
  END IF;
  IF EXISTS (SELECT 1 FROM public.quiz_attempts WHERE quiz_id = p_quiz_id AND member_id = v_me) THEN
    RAISE EXCEPTION 'Bạn đã nộp bài cho bộ đố vui này rồi.' USING ERRCODE = 'unique_violation';
  END IF;

  FOR rec IN SELECT id, correct_index FROM public.quiz_questions WHERE quiz_id = p_quiz_id ORDER BY sort_order ASC LOOP
    v_total := v_total + 1;
    v_ans := CASE WHEN (p_answers ->> rec.id::text) ~ '^[0-3]$' THEN (p_answers ->> rec.id::text)::int ELSE -1 END;
    IF v_ans = rec.correct_index THEN
      v_score := v_score + 1;
    END IF;
  END LOOP;

  IF v_total = 0 THEN
    RAISE EXCEPTION 'Bộ đề chưa có câu hỏi nào.' USING ERRCODE = 'check_violation';
  END IF;

  INSERT INTO public.quiz_attempts (quiz_id, member_id, answers, score, total, duration_sec)
  VALUES (p_quiz_id, v_me, COALESCE(p_answers, '{}'::jsonb), v_score, v_total, v_dur);

  RETURN app.fn_quiz_get(p_quiz_id);
END
$$;

ALTER FUNCTION app.fn_quiz_submit(uuid, jsonb, integer) OWNER TO luuxa_definer;
REVOKE ALL ON FUNCTION app.fn_quiz_submit(uuid, jsonb, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.fn_quiz_submit(uuid, jsonb, integer) TO luuxa_app, luuxa_worker, luuxa_definer, luuxa_owner;

COMMIT;
