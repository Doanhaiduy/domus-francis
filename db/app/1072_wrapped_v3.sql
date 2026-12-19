-- =====================================================================
-- 1072 — LƯU XÁ WRAPPED v3 (HÀNH TRÌNH, ẢNH KỶ NIỆM, ĐỒNG ĐỘI, HOẠT ĐỘNG THEO THÁNG,
--        THIÊN THẦN HỘ MỆNH, SĂN BÁU VẬT 3D, PHỤNG VỤ, BẢO TRÌ, CẨM NANG).
--   • Chạy SAU 1071. Idempotent.
--   • Giữ nguyên TOÀN BỘ các key của 1069_wrapped_v2.sql để tương thích ngược.
--   • Vẫn giữ nguyên tắc: KHÔNG đưa suất cơm (meals), loại quỹ sự kiện khỏi sổ cái nhà,
--     chỉ trả trung bình ẩn danh khi >= 3 thành viên có dữ liệu.
-- =====================================================================
BEGIN;

CREATE OR REPLACE FUNCTION app.fn_luuxa_wrapped(p_year integer DEFAULT NULL)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, app, pg_temp
AS $$
  WITH yr AS (
    SELECT COALESCE(p_year, EXTRACT(YEAR FROM app.local_today())::int) AS y,
           make_date(COALESCE(p_year, EXTRACT(YEAR FROM app.local_today())::int), 1, 1) AS d_from,
           make_date(COALESCE(p_year, EXTRACT(YEAR FROM app.local_today())::int), 12, 31) AS d_to
  ),
  me AS (
    SELECT app.current_member_id() AS id
  ),
  -- Hành trình gắn bó dưới mái nhà Lưu Xá
  my_journey AS (
    SELECT m.joined_on,
           CASE WHEN m.joined_on IS NOT NULL
             THEN GREATEST((LEAST(app.local_today(), yr.d_to) - m.joined_on)::int + 1, 0)
             ELSE NULL END AS days_in_house,
           (
             SELECT r.name
               FROM public.room_assignments ra
               JOIN public.rooms r ON r.id = ra.room_id
              WHERE ra.member_id = m.id
                AND ra.ends_on IS NULL
              ORDER BY ra.starts_on DESC
              LIMIT 1
           ) AS current_room
      FROM public.members m
      CROSS JOIN yr
      CROSS JOIN me
     WHERE m.id = me.id
  ),
  -- Đi lễ theo từng thành viên trong năm (để tính trung bình & percentile ẩn danh)
  mass_by_m AS (
    SELECT mc.member_id,
           count(*)::int AS cnt,
           count(*) FILTER (WHERE mc.status = 'approved')::int AS approved_cnt,
           count(*) FILTER (WHERE mc.evidence_file_id IS NOT NULL)::int AS photo_cnt
      FROM public.mass_checkins mc, yr
     WHERE mc.status <> 'rejected'
       AND EXTRACT(YEAR FROM mc.day_date)::int = yr.y
     GROUP BY mc.member_id
  ),
  -- Chuỗi ngày đi lễ dài nhất của bản thân (gaps-and-islands)
  my_mass_days AS (
    SELECT DISTINCT mc.day_date
      FROM public.mass_checkins mc, yr, me
     WHERE mc.member_id = me.id
       AND mc.status <> 'rejected'
       AND EXTRACT(YEAR FROM mc.day_date)::int = yr.y
  ),
  my_mass_streaks AS (
    SELECT count(*)::int AS streak_len
      FROM (
        SELECT day_date,
               day_date - (row_number() OVER (ORDER BY day_date))::int AS grp
          FROM my_mass_days
      ) s
     GROUP BY grp
  ),
  my_top_church AS (
    SELECT mc.church, count(*)::int AS cnt
      FROM public.mass_checkins mc, yr, me
     WHERE mc.member_id = me.id
       AND mc.status <> 'rejected'
       AND EXTRACT(YEAR FROM mc.day_date)::int = yr.y
       AND mc.church IS NOT NULL AND btrim(mc.church) <> ''
     GROUP BY mc.church
     ORDER BY cnt DESC, mc.church ASC
     LIMIT 1
  ),
  -- Chuyên cần sự kiện theo thành viên
  att_by_m AS (
    SELECT ar.member_id,
           count(*) FILTER (WHERE ar.status = 'present')::int AS present_cnt,
           count(*) FILTER (WHERE ar.status = 'late')::int AS late_cnt,
           count(*) FILTER (WHERE ar.status = 'excused')::int AS excused_cnt,
           count(*) FILTER (WHERE ar.status = 'absent')::int AS absent_cnt,
           count(*)::int AS total_cnt,
           CASE WHEN count(*) > 0
             THEN round(((count(*) FILTER (WHERE ar.status IN ('present', 'late')))::numeric / count(*)::numeric) * 100, 1)
             ELSE NULL END AS rate_pct
      FROM public.attendance_records ar
      JOIN public.events e ON e.id = ar.event_id
      CROSS JOIN yr
     WHERE e.deleted_at IS NULL
       AND e.status = 'completed'
       AND EXTRACT(YEAR FROM (e.starts_at AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int = yr.y
     GROUP BY ar.member_id
  ),
  -- Trực nhật theo thành viên
  duty_by_m AS (
    SELECT wm.member_id,
           count(*)::int AS weeks_cnt,
           count(w.score)::int AS reviewed_cnt,
           round(avg(w.score)::numeric, 1) AS avg_score,
           max(w.score)::numeric AS best_score,
           count(*) FILTER (WHERE w.redo_required)::int AS redo_cnt
      FROM public.duty_week_members wm
      JOIN public.duty_weeks w ON w.id = wm.week_id
      CROSS JOIN yr
     WHERE EXTRACT(YEAR FROM w.week_start)::int = yr.y
     GROUP BY wm.member_id
  ),
  -- "Chiến hữu trực nhật" (người trực chung nhiều tuần nhất)
  my_best_partner AS (
    SELECT COALESCE(m.display_name, m.full_name) AS name,
           count(DISTINCT wm1.week_id)::int AS weeks
      FROM public.duty_week_members wm1
      JOIN public.duty_week_members wm2
        ON wm2.week_id = wm1.week_id
       AND wm2.member_id <> wm1.member_id
      JOIN public.duty_weeks w ON w.id = wm1.week_id
      JOIN public.members m ON m.id = wm2.member_id
      CROSS JOIN yr, me
     WHERE wm1.member_id = me.id
       AND m.deleted_at IS NULL
       AND EXTRACT(YEAR FROM w.week_start)::int = yr.y
     GROUP BY m.id, m.display_name, m.full_name
     ORDER BY weeks DESC, name ASC
     LIMIT 1
  ),
  -- "Người giữ cửa" (người được nhờ để cửa cho tôi nhiều nhất)
  my_door_buddy AS (
    SELECT COALESCE(m.display_name, m.full_name) AS name,
           count(*)::int AS cnt
      FROM public.leave_requests lr
      JOIN public.members m ON m.id = lr.door_member_id
      CROSS JOIN yr, me
     WHERE lr.member_id = me.id
       AND lr.door_member_id IS NOT NULL
       AND lr.door_member_id <> me.id
       AND lr.status <> 'cancelled'
       AND m.deleted_at IS NULL
       AND EXTRACT(YEAR FROM (lr.starts_at AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int = yr.y
     GROUP BY m.id, m.display_name, m.full_name
     ORDER BY cnt DESC, name ASC
     LIMIT 1
  ),
  -- Đóng quỹ từng thành viên (xác định đúng hạn / trễ hạn từ phiếu thu hợp lệ)
  dues_calc AS (
    SELECT ct.id,
           ct.member_id,
           ct.due_date,
           ct.status,
           GREATEST(ct.amount_due_vnd - ct.discount_vnd, 0) AS net_due_vnd,
           ct.paid_vnd,
           (
             SELECT max(cp.paid_on)
               FROM public.contribution_payment_allocations cpa
               JOIN public.contribution_payments cp ON cp.id = cpa.payment_id
              WHERE cpa.contribution_id = ct.id AND cp.voided_at IS NULL
           ) AS last_paid_on
      FROM public.contributions ct
      JOIN public.contribution_plans pl ON pl.id = ct.plan_id
      JOIN public.funds f ON f.id = pl.fund_id
      CROSS JOIN yr
     WHERE ct.status <> 'cancelled'
       AND f.fund_type <> 'event'
       AND EXTRACT(YEAR FROM ct.due_date)::int = yr.y
  ),
  dues_by_m AS (
    SELECT dc.member_id,
           count(*)::int AS dues_cnt,
           COALESCE(sum(dc.net_due_vnd), 0)::bigint AS due_vnd,
           COALESCE(sum(dc.paid_vnd), 0)::bigint AS paid_vnd,
           COALESCE(sum(GREATEST(dc.net_due_vnd - dc.paid_vnd, 0)) FILTER (WHERE dc.status IN ('unpaid', 'partial')), 0)::bigint AS owed_vnd,
           count(*) FILTER (
             WHERE dc.status IN ('paid', 'waived')
               AND (dc.last_paid_on IS NULL OR dc.last_paid_on <= dc.due_date)
           )::int AS on_time_cnt,
           count(*) FILTER (
             WHERE (dc.status = 'paid' AND dc.last_paid_on > dc.due_date)
                OR (dc.status IN ('unpaid', 'partial') AND dc.due_date < app.local_today())
           )::int AS late_cnt
      FROM dues_calc dc
     GROUP BY dc.member_id
  ),
  -- Học tập theo thành viên trong năm
  aca_sem AS (
    SELECT gs.member_id,
           s.starts_on,
           s.ends_on,
           gs.gpa4::numeric AS gpa4,
           gs.gpa10::numeric AS gpa10,
           gs.rank_label,
           gs.credits_passed::numeric AS credits_passed,
           gs.failed_courses::int AS failed_courses
      FROM public.gpa_snapshots gs
      JOIN public.semesters s ON s.id = gs.as_of_semester_id
      CROSS JOIN yr
     WHERE gs.scope = 'semester'
       AND s.starts_on <= yr.d_to
       AND s.ends_on >= yr.d_from
  ),
  aca_by_m AS (
    SELECT a.member_id,
           count(*)::int AS sem_cnt,
           round(avg(a.gpa4)::numeric, 2) AS avg_gpa4,
           round(avg(a.gpa10)::numeric, 2) AS avg_gpa10,
           COALESCE(sum(a.credits_passed), 0)::numeric AS credits_passed,
           COALESCE(sum(a.failed_courses), 0)::int AS failed_courses,
           (array_agg(a.rank_label ORDER BY a.ends_on DESC))[1] AS latest_rank,
           CASE WHEN count(*) >= 2 THEN
             round(
               ((array_agg(a.gpa4 ORDER BY a.ends_on DESC))[1] - (array_agg(a.gpa4 ORDER BY a.ends_on ASC))[1])::numeric,
               2
             )
           ELSE NULL END AS gpa_trend
      FROM aca_sem a
     GROUP BY a.member_id
  ),
  -- Tinh thần (Hái lộc / Mân Côi / Xét mình) theo thành viên
  spirit_by_m AS (
    SELECT sl.member_id,
           count(*)::int AS logs_cnt,
           COALESCE(sum(sl.decades_count) FILTER (WHERE sl.kind = 'rosary'), 0)::int AS rosary_decades
      FROM public.spiritual_daily_logs sl, yr
     WHERE EXTRACT(YEAR FROM sl.log_date)::int = yr.y
     GROUP BY sl.member_id
  ),
  -- Hoạt động theo 12 tháng của bản thân (đi lễ + sự kiện có mặt/trễ + tinh thần + ảnh tải lên)
  my_activity_events AS (
    SELECT EXTRACT(MONTH FROM mc.day_date)::int AS m_num
      FROM public.mass_checkins mc, yr, me
     WHERE mc.member_id = me.id AND mc.status <> 'rejected'
       AND EXTRACT(YEAR FROM mc.day_date)::int = yr.y
    UNION ALL
    SELECT EXTRACT(MONTH FROM (e.starts_at AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int AS m_num
      FROM public.attendance_records ar
      JOIN public.events e ON e.id = ar.event_id
      CROSS JOIN yr, me
     WHERE ar.member_id = me.id AND ar.status IN ('present', 'late')
       AND e.deleted_at IS NULL
       AND EXTRACT(YEAR FROM (e.starts_at AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int = yr.y
    UNION ALL
    SELECT EXTRACT(MONTH FROM sl.log_date)::int AS m_num
      FROM public.spiritual_daily_logs sl, yr, me
     WHERE sl.member_id = me.id
       AND EXTRACT(YEAR FROM sl.log_date)::int = yr.y
    UNION ALL
    SELECT EXTRACT(MONTH FROM (ap.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int AS m_num
      FROM public.album_photos ap, yr, me
     WHERE ap.uploaded_by_member_id = me.id AND ap.deleted_at IS NULL
       AND EXTRACT(YEAR FROM (ap.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int = yr.y
  ),
  my_month_activity AS (
    SELECT m_num, count(*)::int AS c
      FROM my_activity_events
     GROUP BY m_num
     ORDER BY c DESC, m_num ASC
     LIMIT 1
  ),
  -- Ảnh kỷ niệm nổi bật của bản thân (tự đăng hoặc được gắn thẻ đã chấp nhận trong album cộng đoàn)
  my_top_photos AS (
    SELECT DISTINCT ON (ap.file_id)
           ap.file_id,
           ap.caption,
           a.title AS album_title,
           ap.likes_count,
           ap.created_at
      FROM public.album_photos ap
      JOIN public.albums a ON a.id = ap.album_id
      LEFT JOIN public.album_member_tags amt
        ON amt.album_id = a.id AND amt.member_id = (SELECT id FROM me) AND amt.status = 'accepted'
      CROSS JOIN yr, me
     WHERE ap.deleted_at IS NULL
       AND ap.status = 'published'
       AND a.deleted_at IS NULL
       AND a.status = 'published'
       AND a.visibility = 'community'
       AND (ap.uploaded_by_member_id = me.id OR amt.member_id IS NOT NULL)
       AND EXTRACT(YEAR FROM (COALESCE(ap.taken_at, ap.created_at) AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int = yr.y
     ORDER BY ap.file_id, ap.likes_count DESC, ap.created_at DESC
  ),
  -- Ảnh kỷ niệm nổi bật toàn Lưu Xá
  comm_top_photos AS (
    SELECT ap.file_id,
           ap.caption,
           a.title AS album_title,
           ap.likes_count,
           ap.created_at
      FROM public.album_photos ap
      JOIN public.albums a ON a.id = ap.album_id
      CROSS JOIN yr
     WHERE ap.deleted_at IS NULL
       AND ap.status = 'published'
       AND a.deleted_at IS NULL
       AND a.status = 'published'
       AND a.visibility = 'community'
       AND EXTRACT(YEAR FROM (COALESCE(ap.taken_at, a.taken_on::timestamptz, ap.created_at) AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int = yr.y
     ORDER BY ap.likes_count DESC, ap.created_at DESC
     LIMIT 6
  ),
  -- Trạng thái hằng ngày hiện tại (nếu còn hiệu lực)
  my_daily_status AS (
    SELECT mds.emoji, mds.message, mds.preset
      FROM public.member_daily_statuses mds, me
     WHERE mds.member_id = me.id
       AND mds.expires_at > now()
     LIMIT 1
  ),
  -- Sổ cái quỹ nhà (loại trừ quỹ sự kiện fund_type='event', bỏ transfer & opening_balance, bù trừ reversal)
  ledger_clean AS (
    SELECT le.id,
           EXTRACT(MONTH FROM le.entry_date)::int AS m_num,
           le.direction,
           le.amount_vnd,
           le.source_type,
           orig.direction AS orig_direction,
           orig.source_type AS orig_source_type
      FROM public.ledger_entries le
      JOIN public.funds f ON f.id = le.fund_id
      LEFT JOIN public.ledger_entries orig ON orig.id = le.reversal_of_id
      CROSS JOIN yr
     WHERE f.fund_type <> 'event'
       AND EXTRACT(YEAR FROM le.entry_date)::int = yr.y
       AND le.source_type NOT IN ('transfer', 'opening_balance')
       AND (le.source_type <> 'reversal' OR orig.source_type NOT IN ('transfer', 'opening_balance'))
  ),
  ledger_signed AS (
    SELECT m_num,
           CASE WHEN source_type = 'reversal' THEN
             CASE WHEN orig_direction = 'in' THEN -amount_vnd ELSE 0 END
           ELSE
             CASE WHEN direction = 'in' THEN amount_vnd ELSE 0 END
           END AS in_vnd,
           CASE WHEN source_type = 'reversal' THEN
             CASE WHEN orig_direction = 'out' THEN -amount_vnd ELSE 0 END
           ELSE
             CASE WHEN direction = 'out' THEN amount_vnd ELSE 0 END
           END AS out_vnd,
           CASE WHEN source_type = 'contribution' AND direction = 'in' THEN amount_vnd
                WHEN source_type = 'reversal' AND orig_source_type = 'contribution' AND orig_direction = 'in' THEN -amount_vnd
                ELSE 0 END AS dues_vnd
      FROM ledger_clean
  ),
  comm_top_exp AS (
    SELECT c.name,
           COALESCE(sum(ev.amount_vnd), 0)::bigint AS total_vnd,
           count(*)::int AS cnt
      FROM public.expense_vouchers ev
      JOIN public.funds f ON f.id = ev.fund_id
      JOIN public.categories c ON c.id = ev.category_id
      CROSS JOIN yr
     WHERE f.fund_type <> 'event'
       AND ev.status = 'paid'
       AND EXTRACT(YEAR FROM ev.expense_date)::int = yr.y
     GROUP BY c.name
     ORDER BY total_vnd DESC
     LIMIT 5
  ),
  comm_busy_month AS (
    SELECT EXTRACT(MONTH FROM (e.starts_at AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int AS m_num,
           count(*)::int AS cnt
      FROM public.events e, yr
     WHERE e.deleted_at IS NULL
       AND e.status = 'completed'
       AND EXTRACT(YEAR FROM (e.starts_at AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int = yr.y
     GROUP BY 1
     ORDER BY cnt DESC, 1 ASC
     LIMIT 1
  ),
  comm_top_place AS (
    SELECT p.name, p.category, p.helpful_count
      FROM public.local_guide_places p
     WHERE p.helpful_count > 0
     ORDER BY p.helpful_count DESC, p.created_at DESC
     LIMIT 1
  ),
  -- Tổng hợp so sánh ẩn danh (chỉ trả avg khi >= 3 thành viên có dữ liệu)
  cmp AS (
    SELECT
      (SELECT count(*)::int FROM public.members m WHERE m.deleted_at IS NULL AND m.status IN ('active', 'on_leave')) AS active_members,
      (SELECT CASE WHEN count(*) >= 3 THEN round(avg(cnt)::numeric, 1) ELSE NULL END FROM mass_by_m) AS mass_avg,
      (SELECT CASE WHEN count(*) >= 3 THEN
                round(
                  (count(*) FILTER (WHERE cnt <= COALESCE((SELECT mb.cnt FROM mass_by_m mb, me WHERE mb.member_id = me.id), 0)))::numeric
                  / count(*)::numeric * 100
                )
              ELSE NULL END
         FROM mass_by_m) AS mass_pctile,
      (SELECT CASE WHEN count(*) >= 3 THEN round(avg(rate_pct)::numeric, 1) ELSE NULL END FROM att_by_m WHERE rate_pct IS NOT NULL) AS att_avg_pct,
      (SELECT CASE WHEN count(*) >= 3 THEN round(avg(avg_score)::numeric, 1) ELSE NULL END FROM duty_by_m WHERE avg_score IS NOT NULL) AS duty_avg,
      (SELECT CASE WHEN count(*) >= 3 THEN
                round(avg(
                  CASE WHEN dues_cnt > 0 THEN (on_time_cnt::numeric / dues_cnt::numeric) * 100 ELSE NULL END
                )::numeric, 1)
              ELSE NULL END FROM dues_by_m) AS dues_on_time_avg_pct,
      (SELECT CASE WHEN count(*) >= 3 THEN round(avg(avg_gpa4)::numeric, 2) ELSE NULL END FROM aca_by_m WHERE avg_gpa4 IS NOT NULL) AS gpa4_avg,
      (SELECT CASE WHEN count(*) >= 3 THEN round(avg(logs_cnt)::numeric, 1) ELSE NULL END FROM spirit_by_m) AS spiritual_avg
  ),
  my_row AS (
    SELECT
      COALESCE((SELECT mb.cnt FROM mass_by_m mb, me WHERE mb.member_id = me.id), 0) AS mass_cnt,
      COALESCE((SELECT mb.approved_cnt FROM mass_by_m mb, me WHERE mb.member_id = me.id), 0) AS mass_approved,
      COALESCE((SELECT mb.photo_cnt FROM mass_by_m mb, me WHERE mb.member_id = me.id), 0) AS mass_photo,
      COALESCE((SELECT max(streak_len) FROM my_mass_streaks), 0) AS mass_longest_streak,
      (SELECT ab.present_cnt FROM att_by_m ab, me WHERE ab.member_id = me.id) AS att_present,
      (SELECT ab.late_cnt FROM att_by_m ab, me WHERE ab.member_id = me.id) AS att_late,
      (SELECT ab.excused_cnt FROM att_by_m ab, me WHERE ab.member_id = me.id) AS att_excused,
      (SELECT ab.absent_cnt FROM att_by_m ab, me WHERE ab.member_id = me.id) AS att_absent,
      (SELECT ab.total_cnt FROM att_by_m ab, me WHERE ab.member_id = me.id) AS att_total,
      (SELECT ab.rate_pct FROM att_by_m ab, me WHERE ab.member_id = me.id) AS att_rate,
      COALESCE((SELECT db.weeks_cnt FROM duty_by_m db, me WHERE db.member_id = me.id), 0) AS duty_weeks,
      COALESCE((SELECT db.reviewed_cnt FROM duty_by_m db, me WHERE db.member_id = me.id), 0) AS duty_reviewed,
      (SELECT db.avg_score FROM duty_by_m db, me WHERE db.member_id = me.id) AS duty_avg,
      (SELECT db.best_score FROM duty_by_m db, me WHERE db.member_id = me.id) AS duty_best,
      COALESCE((SELECT db.redo_cnt FROM duty_by_m db, me WHERE db.member_id = me.id), 0) AS duty_redo,
      COALESCE((SELECT ub.dues_cnt FROM dues_by_m ub, me WHERE ub.member_id = me.id), 0) AS dues_cnt,
      COALESCE((SELECT ub.due_vnd FROM dues_by_m ub, me WHERE ub.member_id = me.id), 0) AS dues_due_vnd,
      COALESCE((SELECT ub.paid_vnd FROM dues_by_m ub, me WHERE ub.member_id = me.id), 0) AS dues_paid_vnd,
      COALESCE((SELECT ub.owed_vnd FROM dues_by_m ub, me WHERE ub.member_id = me.id), 0) AS dues_owed_vnd,
      COALESCE((SELECT ub.on_time_cnt FROM dues_by_m ub, me WHERE ub.member_id = me.id), 0) AS dues_on_time,
      COALESCE((SELECT ub.late_cnt FROM dues_by_m ub, me WHERE ub.member_id = me.id), 0) AS dues_late,
      COALESCE((SELECT ac.sem_cnt FROM aca_by_m ac, me WHERE ac.member_id = me.id), 0) AS aca_sem_cnt,
      (SELECT ac.avg_gpa4 FROM aca_by_m ac, me WHERE ac.member_id = me.id) AS aca_gpa4,
      (SELECT ac.avg_gpa10 FROM aca_by_m ac, me WHERE ac.member_id = me.id) AS aca_gpa10,
      (SELECT ac.latest_rank FROM aca_by_m ac, me WHERE ac.member_id = me.id) AS aca_rank,
      COALESCE((SELECT ac.credits_passed FROM aca_by_m ac, me WHERE ac.member_id = me.id), 0) AS aca_credits,
      COALESCE((SELECT ac.failed_courses FROM aca_by_m ac, me WHERE ac.member_id = me.id), 0) AS aca_failed,
      (SELECT ac.gpa_trend FROM aca_by_m ac, me WHERE ac.member_id = me.id) AS aca_trend,
      COALESCE((SELECT sp.logs_cnt FROM spirit_by_m sp, me WHERE sp.member_id = me.id), 0) AS sp_logs,
      COALESCE((SELECT sp.rosary_decades FROM spirit_by_m sp, me WHERE sp.member_id = me.id), 0) AS sp_rosary
  )
  SELECT CASE
    WHEN NOT app.is_authenticated() THEN NULL
    ELSE (
      SELECT jsonb_build_object(
        'year', yr.y,
        'memberName', COALESCE((SELECT COALESCE(m.display_name, m.full_name) FROM public.members m, me WHERE m.id = me.id), 'Thành viên'),
        'me', jsonb_build_object(
          'journey', jsonb_build_object(
            'joinedOn', (SELECT joined_on FROM my_journey),
            'daysInHouse', (SELECT days_in_house FROM my_journey),
            'currentRoom', (SELECT current_room FROM my_journey)
          ),
          'mass', jsonb_build_object(
            'checkedIn', mr.mass_cnt,
            'approved', mr.mass_approved,
            'withPhoto', mr.mass_photo,
            'longestStreak', mr.mass_longest_streak,
            'liturgyRoles', (
              SELECT count(*)::int
                FROM public.liturgy_assignments la
                JOIN public.events e ON e.id = la.event_id
                CROSS JOIN yr, me
               WHERE la.member_id = me.id
                 AND la.status <> 'declined'
                 AND e.deleted_at IS NULL
                 AND EXTRACT(YEAR FROM (e.starts_at AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int = yr.y
            ),
            'topChurch', (SELECT church FROM my_top_church),
            'topChurchCount', COALESCE((SELECT cnt FROM my_top_church), 0)
          ),
          'attendance', jsonb_build_object(
            'present', COALESCE(mr.att_present, 0),
            'late', COALESCE(mr.att_late, 0),
            'excused', COALESCE(mr.att_excused, 0),
            'absent', COALESCE(mr.att_absent, 0),
            'total', COALESCE(mr.att_total, 0),
            'ratePct', mr.att_rate::float,
            'punctualPct', CASE WHEN COALESCE(mr.att_present, 0) + COALESCE(mr.att_late, 0) > 0
              THEN round(COALESCE(mr.att_present, 0)::numeric / (COALESCE(mr.att_present, 0) + COALESCE(mr.att_late, 0))::numeric * 100, 1)::float
              ELSE NULL END
          ),
          'duty', jsonb_build_object(
            'weeks', mr.duty_weeks,
            'reviewed', mr.duty_reviewed,
            'avgScore', mr.duty_avg::float,
            'bestScore', mr.duty_best::float,
            'redoCount', mr.duty_redo,
            'bestPartner', (
              SELECT jsonb_build_object('name', name, 'weeks', weeks) FROM my_best_partner
            )
          ),
          'finance', jsonb_build_object(
            'duesCount', mr.dues_cnt,
            'duesDueVnd', mr.dues_due_vnd::bigint,
            'duesPaidVnd', mr.dues_paid_vnd::bigint,
            'duesOwedVnd', mr.dues_owed_vnd::bigint,
            'paidOnTimeCount', mr.dues_on_time,
            'paidLateCount', mr.dues_late,
            'donationsCount', (
              SELECT count(*)::int FROM public.donations d, me
               WHERE d.donor_member_id = me.id AND d.status = 'confirmed' AND EXTRACT(YEAR FROM d.donated_on)::int = yr.y
            ),
            'donationsTotalVnd', COALESCE((
              SELECT sum(d.amount_vnd)::bigint FROM public.donations d, me
               WHERE d.donor_member_id = me.id AND d.status = 'confirmed' AND EXTRACT(YEAR FROM d.donated_on)::int = yr.y
            ), 0)
          ),
          'academic', jsonb_build_object(
            'semestersCount', mr.aca_sem_cnt,
            'gpa4', mr.aca_gpa4::float,
            'gpa10', mr.aca_gpa10::float,
            'rankLabel', mr.aca_rank,
            'creditsPassed', mr.aca_credits::float,
            'failedCourses', mr.aca_failed,
            'hasScholarship', EXISTS (
              SELECT 1 FROM public.academic_records ar
                JOIN public.semesters s ON s.id = ar.semester_id
                CROSS JOIN me
               WHERE ar.member_id = me.id AND ar.has_scholarship
                 AND s.starts_on <= yr.d_to AND s.ends_on >= yr.d_from
            ),
            'gpaTrend', mr.aca_trend::float
          ),
          'conduct', jsonb_build_object(
            'leaveTotal', (
              SELECT count(*)::int FROM public.leave_requests lr, me
               WHERE lr.member_id = me.id AND lr.status <> 'cancelled'
                 AND EXTRACT(YEAR FROM (lr.starts_at AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int = yr.y
            ),
            'lateReturnCount', (
              SELECT count(*)::int FROM public.leave_requests lr, me
               WHERE lr.member_id = me.id AND lr.status <> 'cancelled' AND lr.kind = 'late_return'
                 AND EXTRACT(YEAR FROM (lr.starts_at AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int = yr.y
            ),
            'overnightCount', (
              SELECT count(*)::int FROM public.leave_requests lr, me
               WHERE lr.member_id = me.id AND lr.status <> 'cancelled' AND lr.kind = 'overnight_out'
                 AND EXTRACT(YEAR FROM (lr.starts_at AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int = yr.y
            ),
            'doorBuddy', (
              SELECT jsonb_build_object('name', name, 'count', cnt) FROM my_door_buddy
            ),
            'doorHelpedCount', (
              SELECT count(*)::int FROM public.leave_requests lr, me
               WHERE lr.door_member_id = me.id AND lr.status <> 'cancelled'
                 AND EXTRACT(YEAR FROM (lr.starts_at AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int = yr.y
            ),
            'extensionsCount', (
              SELECT count(*)::int FROM public.leave_extensions lx, me
               WHERE lx.member_id = me.id
                 AND EXTRACT(YEAR FROM (lx.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int = yr.y
            ),
            'disciplineCount', (
              SELECT count(*)::int FROM public.discipline_records dr, me
               WHERE dr.member_id = me.id AND dr.status <> 'waived'
                 AND EXTRACT(YEAR FROM dr.occurred_on)::int = yr.y
            ),
            'meritPoints', COALESCE((
              SELECT sum(me2.points)::int FROM public.merit_entries me2, me
               WHERE me2.member_id = me.id AND EXTRACT(YEAR FROM me2.occurred_on)::int = yr.y
            ), 0)
          ),
          'spiritCommunity', jsonb_build_object(
            'spiritualLogs', mr.sp_logs,
            'rosaryDecades', mr.sp_rosary,
            'prayersCreated', (
              SELECT count(*)::int FROM public.prayer_intentions pi, me
               WHERE pi.author_member_id = me.id
                 AND EXTRACT(YEAR FROM (pi.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int = yr.y
            ),
            'prayersAmened', (
              SELECT count(*)::int FROM public.prayer_responses pr, me
               WHERE pr.member_id = me.id
                 AND EXTRACT(YEAR FROM (pr.responded_at AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int = yr.y
            ),
            'photosUploaded', (
              SELECT count(*)::int FROM public.album_photos ap, me
               WHERE ap.uploaded_by_member_id = me.id AND ap.deleted_at IS NULL
                 AND EXTRACT(YEAR FROM (ap.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int = yr.y
            ),
            'videosUploaded', (
              SELECT count(*)::int FROM public.album_videos av, me
               WHERE av.uploaded_by_member_id = me.id AND av.deleted_at IS NULL
                 AND EXTRACT(YEAR FROM (av.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int = yr.y
            ),
            'forumPosts', (
              SELECT count(*)::int FROM public.forum_posts fp, me
               WHERE fp.author_member_id = me.id AND fp.deleted_at IS NULL
                 AND EXTRACT(YEAR FROM (fp.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int = yr.y
            ),
            'forumComments', (
              SELECT count(*)::int FROM public.forum_comments fc, me
               WHERE fc.author_member_id = me.id AND fc.deleted_at IS NULL
                 AND EXTRACT(YEAR FROM (fc.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int = yr.y
            ),
            'forumReactionsReceived', (
              SELECT count(*)::int
                FROM public.forum_reactions fr
                LEFT JOIN public.forum_posts fp ON fp.id = fr.post_id
                LEFT JOIN public.forum_comments fc ON fc.id = fr.comment_id
                CROSS JOIN yr, me
               WHERE fr.member_id <> me.id
                 AND (fp.author_member_id = me.id OR fc.author_member_id = me.id)
                 AND EXTRACT(YEAR FROM (fr.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int = yr.y
            ),
            'pollVotes', (
              SELECT count(DISTINCT pv.poll_id)::int FROM public.poll_votes pv, me
               WHERE pv.member_id = me.id
                 AND EXTRACT(YEAR FROM (pv.voted_at AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int = yr.y
            ),
            'wishesSent', (
              SELECT count(*)::int FROM public.celebration_wishes cw, me
               WHERE cw.author_member_id = me.id AND cw.occasion_year = yr.y
            ),
            'wishesReceived', (
              SELECT count(*)::int FROM public.celebration_wishes cw, me
               WHERE cw.target_member_id = me.id AND cw.occasion_year = yr.y
            ),
            'quizAttempts', (
              SELECT count(*)::int FROM public.quiz_attempts qa, me
               WHERE qa.member_id = me.id
                 AND EXTRACT(YEAR FROM (qa.submitted_at AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int = yr.y
            ),
            'quizBestPct', (
              SELECT round(max((qa.score::numeric / GREATEST(qa.total, 1)::numeric) * 100))::int
                FROM public.quiz_attempts qa, me
               WHERE qa.member_id = me.id
                 AND EXTRACT(YEAR FROM (qa.submitted_at AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int = yr.y
            ),
            'secretSantaRounds', (
              SELECT count(DISTINCT ssp.round_id)::int
                FROM public.secret_santa_participants ssp
                JOIN public.secret_santa_rounds ssr ON ssr.id = ssp.round_id
                CROSS JOIN yr, me
               WHERE ssp.member_id = me.id
                 AND EXTRACT(YEAR FROM (ssr.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int = yr.y
            ),
            'secretSantaMessages', (
              SELECT count(*)::int
                FROM public.secret_santa_messages ssm, me
               WHERE ssm.sender_member_id = me.id
                 AND EXTRACT(YEAR FROM (ssm.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int = yr.y
            ),
            'huntClaims', (
              SELECT count(*)::int
                FROM public.tour3d_hunt_claims thc, me
               WHERE thc.member_id = me.id
                 AND EXTRACT(YEAR FROM (thc.found_at AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int = yr.y
            ),
            'maintenanceCount', (
              SELECT count(DISTINCT mi.id)::int
                FROM public.maintenance_issues mi
                LEFT JOIN public.issue_assignments ia ON ia.issue_id = mi.id
                CROSS JOIN yr, me
               WHERE (mi.reporter_member_id = me.id OR ia.assignee_member_id = me.id)
                 AND EXTRACT(YEAR FROM (mi.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int = yr.y
            ),
            'eventTripsCount', (
              SELECT count(DISTINCT fp.fund_id)::int
                FROM public.fund_participants fp
                JOIN public.funds f ON f.id = fp.fund_id
                CROSS JOIN yr, me
               WHERE fp.member_id = me.id
                 AND fp.removed_at IS NULL
                 AND f.fund_type = 'event'
                 AND f.deleted_at IS NULL
                 AND EXTRACT(YEAR FROM (f.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int = yr.y
            ),
            'currentStatus', (
              SELECT jsonb_build_object('emoji', emoji, 'message', message, 'preset', preset) FROM my_daily_status
            ),
            'topPhotos', COALESCE((
              SELECT jsonb_agg(
                jsonb_build_object(
                  'fileId', tp.file_id,
                  'caption', tp.caption,
                  'albumTitle', tp.album_title,
                  'likesCount', tp.likes_count
                ) ORDER BY tp.likes_count DESC, tp.created_at DESC
              )
              FROM (SELECT * FROM my_top_photos ORDER BY likes_count DESC, created_at DESC LIMIT 6) tp
            ), '[]'::jsonb),
            'mostActiveMonth', (SELECT m_num FROM my_month_activity)
          ),
          'monthlyActivity', (
            SELECT jsonb_agg(
              jsonb_build_object(
                'month', gs.m,
                'count', COALESCE((SELECT count(*)::int FROM my_activity_events mae WHERE mae.m_num = gs.m), 0)
              ) ORDER BY gs.m
            )
              FROM generate_series(1, 12) AS gs(m)
          )
        ),
        'comparison', jsonb_build_object(
          'activeMembersCount', cmp.active_members,
          'massAvg', cmp.mass_avg::float,
          'massPercentile', cmp.mass_pctile::int,
          'attendanceAvgPct', cmp.att_avg_pct::float,
          'attendanceDeltaPct', CASE WHEN cmp.att_avg_pct IS NOT NULL AND mr.att_rate IS NOT NULL
            THEN round((mr.att_rate - cmp.att_avg_pct)::numeric, 1)::float ELSE NULL END,
          'dutyAvgScore', cmp.duty_avg::float,
          'dutyDelta', CASE WHEN cmp.duty_avg IS NOT NULL AND mr.duty_avg IS NOT NULL
            THEN round((mr.duty_avg - cmp.duty_avg)::numeric, 1)::float ELSE NULL END,
          'duesOnTimeAvgPct', cmp.dues_on_time_avg_pct::float,
          'myDuesOnTimePct', CASE WHEN mr.dues_cnt > 0
            THEN round((mr.dues_on_time::numeric / mr.dues_cnt::numeric) * 100, 1)::float ELSE NULL END,
          'gpa4Avg', cmp.gpa4_avg::float,
          'gpa4Delta', CASE WHEN cmp.gpa4_avg IS NOT NULL AND mr.aca_gpa4 IS NOT NULL
            THEN round((mr.aca_gpa4 - cmp.gpa4_avg)::numeric, 2)::float ELSE NULL END,
          'spiritualAvg', cmp.spiritual_avg::float
        ),
        'community', jsonb_build_object(
          'activeMembers', cmp.active_members,
          'newMembers', (
            SELECT count(*)::int FROM public.members m
             WHERE m.deleted_at IS NULL AND EXTRACT(YEAR FROM m.joined_on)::int = yr.y
          ),
          'alumniCount', (
            SELECT count(*)::int FROM public.members m
             WHERE m.deleted_at IS NULL AND m.status = 'alumni'
          ),
          'finance', jsonb_build_object(
            'totalInVnd', COALESCE((SELECT sum(in_vnd)::bigint FROM ledger_signed), 0),
            'totalOutVnd', COALESCE((SELECT sum(out_vnd)::bigint FROM ledger_signed), 0),
            'netVnd', COALESCE((SELECT (sum(in_vnd) - sum(out_vnd))::bigint FROM ledger_signed), 0),
            'duesCollectedVnd', COALESCE((SELECT sum(dues_vnd)::bigint FROM ledger_signed), 0),
            'donationsVnd', COALESCE((
              SELECT sum(d.amount_vnd)::bigint FROM public.donations d
               WHERE d.status = 'confirmed' AND EXTRACT(YEAR FROM d.donated_on)::int = yr.y
            ), 0),
            'donationsCount', (
              SELECT count(*)::int FROM public.donations d
               WHERE d.status = 'confirmed' AND EXTRACT(YEAR FROM d.donated_on)::int = yr.y
            ),
            'topExpenseCategories', COALESCE((
              SELECT jsonb_agg(jsonb_build_object('name', name, 'totalVnd', total_vnd::bigint, 'count', cnt) ORDER BY total_vnd DESC)
                FROM comm_top_exp
            ), '[]'::jsonb),
            'monthlyFlow', (
              SELECT jsonb_agg(
                jsonb_build_object(
                  'month', gs.m,
                  'inVnd', COALESCE((SELECT sum(ls.in_vnd)::bigint FROM ledger_signed ls WHERE ls.m_num = gs.m), 0),
                  'outVnd', COALESCE((SELECT sum(ls.out_vnd)::bigint FROM ledger_signed ls WHERE ls.m_num = gs.m), 0)
                ) ORDER BY gs.m
              )
                FROM generate_series(1, 12) AS gs(m)
            )
          ),
          'massCheckins', COALESCE((SELECT sum(cnt)::int FROM mass_by_m), 0),
          'liturgyAssignments', (
            SELECT count(*)::int
              FROM public.liturgy_assignments la
              JOIN public.events e ON e.id = la.event_id
              CROSS JOIN yr
             WHERE la.status <> 'declined'
               AND e.deleted_at IS NULL
               AND EXTRACT(YEAR FROM (e.starts_at AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int = yr.y
          ),
          'prayerIntentions', (
            SELECT count(*)::int FROM public.prayer_intentions pi
             WHERE EXTRACT(YEAR FROM (pi.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int = yr.y
          ),
          'prayerAmens', COALESCE((
            SELECT sum(pi.prayer_count)::int FROM public.prayer_intentions pi
             WHERE EXTRACT(YEAR FROM (pi.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int = yr.y
          ), 0),
          'spiritualLogs', COALESCE((SELECT sum(logs_cnt)::int FROM spirit_by_m), 0),
          'rosaryDecades', COALESCE((SELECT sum(rosary_decades)::int FROM spirit_by_m), 0),
          'eventsCompleted', (
            SELECT count(*)::int FROM public.events e
             WHERE e.deleted_at IS NULL AND e.status = 'completed'
               AND EXTRACT(YEAR FROM (e.starts_at AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int = yr.y
          ),
          'eventAttendances', (
            SELECT count(*)::int FROM public.attendance_records ar
              JOIN public.events e ON e.id = ar.event_id
             WHERE ar.status IN ('present', 'late') AND e.deleted_at IS NULL
               AND EXTRACT(YEAR FROM (e.starts_at AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int = yr.y
          ),
          'avgAttendanceRatePct', cmp.att_avg_pct::float,
          'dutyWeeks', (
            SELECT count(*)::int FROM public.duty_weeks dw
             WHERE EXTRACT(YEAR FROM dw.week_start)::int = yr.y
          ),
          'dutyAvgScore', cmp.duty_avg::float,
          'busiestMonth', (SELECT m_num FROM comm_busy_month),
          'academicRecordsCount', (
            SELECT count(*)::int FROM public.academic_records ar
              JOIN public.semesters s ON s.id = ar.semester_id
             WHERE s.starts_on <= yr.d_to AND s.ends_on >= yr.d_from
               AND ar.status IN ('submitted', 'verified')
          ),
          'avgGpa4', cmp.gpa4_avg::float,
          'scholarshipCount', (
            SELECT count(*)::int FROM public.academic_records ar
              JOIN public.semesters s ON s.id = ar.semester_id
             WHERE s.starts_on <= yr.d_to AND s.ends_on >= yr.d_from
               AND ar.has_scholarship
          ),
          'albumsCount', (
            SELECT count(*)::int FROM public.albums a
             WHERE a.deleted_at IS NULL AND a.status = 'published' AND a.visibility = 'community'
               AND EXTRACT(YEAR FROM a.taken_on)::int = yr.y
          ),
          'photosCount', (
            SELECT count(*)::int FROM public.album_photos ap
              JOIN public.albums a ON a.id = ap.album_id
             WHERE ap.deleted_at IS NULL AND ap.status = 'published'
               AND a.deleted_at IS NULL AND a.status = 'published' AND a.visibility = 'community'
               AND EXTRACT(YEAR FROM a.taken_on)::int = yr.y
          ),
          'videosCount', (
            SELECT count(*)::int FROM public.album_videos av
              JOIN public.albums a ON a.id = av.album_id
             WHERE av.deleted_at IS NULL
               AND a.deleted_at IS NULL AND a.status = 'published' AND a.visibility = 'community'
               AND EXTRACT(YEAR FROM (COALESCE(a.taken_on::timestamptz, av.created_at) AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int = yr.y
          ),
          'topPhotos', COALESCE((
            SELECT jsonb_agg(
              jsonb_build_object(
                'fileId', tp.file_id,
                'caption', tp.caption,
                'albumTitle', tp.album_title,
                'likesCount', tp.likes_count
              ) ORDER BY tp.likes_count DESC, tp.created_at DESC
            )
            FROM comm_top_photos tp
          ), '[]'::jsonb),
          'topAlbum', (
            SELECT jsonb_build_object('id', a.id, 'title', a.title, 'likesCount', a.likes_count, 'photosCount', a.photos_count)
              FROM public.albums a
             WHERE a.deleted_at IS NULL AND a.status = 'published' AND a.visibility = 'community'
               AND EXTRACT(YEAR FROM a.taken_on)::int = yr.y
             ORDER BY a.likes_count DESC, a.photos_count DESC
             LIMIT 1
          ),
          'articlesPublished', (
            SELECT count(*)::int FROM public.public_articles pa
             WHERE pa.deleted_at IS NULL AND pa.status = 'published'
               AND EXTRACT(YEAR FROM (COALESCE(pa.published_at, pa.created_at) AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int = yr.y
          ),
          'forumPosts', (
            SELECT count(*)::int FROM public.forum_posts fp
             WHERE fp.deleted_at IS NULL
               AND EXTRACT(YEAR FROM (fp.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int = yr.y
          ),
          'forumComments', (
            SELECT count(*)::int FROM public.forum_comments fc
             WHERE fc.deleted_at IS NULL
               AND EXTRACT(YEAR FROM (fc.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int = yr.y
          ),
          'pollVotes', (
            SELECT count(DISTINCT (pv.poll_id, pv.member_id))::int FROM public.poll_votes pv
             WHERE EXTRACT(YEAR FROM (pv.voted_at AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int = yr.y
          ),
          'celebrationWishes', (
            SELECT count(*)::int FROM public.celebration_wishes cw
             WHERE cw.occasion_year = yr.y
          ),
          'quizAttempts', (
            SELECT count(*)::int FROM public.quiz_attempts qa
             WHERE EXTRACT(YEAR FROM (qa.submitted_at AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int = yr.y
          ),
          'secretSantaRounds', (
            SELECT count(*)::int FROM public.secret_santa_rounds ssr
             WHERE EXTRACT(YEAR FROM (ssr.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int = yr.y
          ),
          'secretSantaMessages', (
            SELECT count(*)::int FROM public.secret_santa_messages ssm
             WHERE EXTRACT(YEAR FROM (ssm.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int = yr.y
          ),
          'eventTripsCount', (
            SELECT count(*)::int FROM public.funds f
             WHERE f.fund_type = 'event' AND f.deleted_at IS NULL
               AND EXTRACT(YEAR FROM (f.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int = yr.y
          ),
          'maintenanceResolved', (
            SELECT count(*)::int FROM public.maintenance_issues mi
             WHERE mi.status = 'done'
               AND EXTRACT(YEAR FROM (COALESCE(mi.resolved_at, mi.created_at) AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int = yr.y
          ),
          'huntClaims', (
            SELECT count(*)::int FROM public.tour3d_hunt_claims thc
             WHERE EXTRACT(YEAR FROM (thc.found_at AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int = yr.y
          ),
          'doorHelpedTotal', (
            SELECT count(*)::int FROM public.leave_requests lr
             WHERE lr.door_member_id IS NOT NULL AND lr.status <> 'cancelled'
               AND EXTRACT(YEAR FROM (lr.starts_at AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int = yr.y
          ),
          'dogsInteractions', COALESCE((
            SELECT sum(d.pet_count + d.treat_count)::int FROM public.tour3d_dog_interactions d
          ), 0),
          'topLocalPlace', (
            SELECT jsonb_build_object('name', name, 'category', category, 'helpfulCount', helpful_count) FROM comm_top_place
          )
        )
      )
      FROM yr, cmp, my_row mr
    )
  END
$$;

ALTER FUNCTION app.fn_luuxa_wrapped(integer) OWNER TO luuxa_definer;
REVOKE ALL ON FUNCTION app.fn_luuxa_wrapped(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.fn_luuxa_wrapped(integer) TO luuxa_app, luuxa_worker, luuxa_definer, luuxa_owner;

COMMIT;
