-- =====================================================================
-- 1061 — DỮ LIỆU BẢNG ĐỌC KINH TẦNG 1 & BẢNG MÃ QR ANH EM (3D VIRTUAL TOUR).
--   • Chạy SAU 1060. Idempotent.
--   • app.fn_tour_3d_board(): trả jsonb chứa:
--       - houseHead: Trưởng nhà hiện tại (full_name / display_name)
--       - members: danh sách tên thành viên đang sinh hoạt (active, on_leave)
--       - dutyMembers / dutyWeekStart: anh em trực tuần hiện tại (hoặc tuần gần nhất)
--       - absences: đơn vắng nhà đang hiệu lực hôm nay (không kèm năm, định dạng DD/MM)
--       - memberQrs: tài khoản & mã QR của các thành viên (member_payment_accounts)
-- =====================================================================
BEGIN;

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
        )
      )
    )
  END
$$;

COMMENT ON FUNCTION app.fn_tour_3d_board() IS
  'Đọc dữ liệu bảng đọc kinh Sảnh T1 (Trưởng nhà, Thành viên, Trực tuần, Vắng, Bảng mã QR anh em) cho người dùng đã đăng nhập có quyền member.read.';

ALTER FUNCTION app.fn_tour_3d_board() OWNER TO luuxa_definer;
REVOKE ALL ON FUNCTION app.fn_tour_3d_board() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.fn_tour_3d_board() TO luuxa_app, luuxa_worker, luuxa_definer, luuxa_owner;

COMMIT;
