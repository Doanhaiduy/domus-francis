-- =====================================================================
-- 1069 — LƯU XÁ WRAPPED v2 (CÁ NHÂN TOÀN DIỆN + SO SÁNH ẨN DANH CSDL + RECAP CHUNG TOÀN LƯU XÁ) + AI PHÂN TÍCH.
--   • Chạy SAU 1068. Idempotent.
--   • Bỏ hoàn toàn số liệu suất cơm (mealsServed/mealsRegistered) vì tính năng chưa đưa vào vận hành.
--   • Bổ sung đầy đủ: đi lễ, chuyên cần, trực nhật, đóng quỹ đúng/trễ hạn, ủng hộ, học tập, đơn xin phép, kỷ luật,
--     điểm thi đua, đời sống tinh thần & cộng đoàn, so sánh ẩn danh (chỉ trả trung bình khi >= 3 người có dữ liệu),
--     và bức tranh thu/chi toàn Lưu Xá (loại quỹ sự kiện fund_type = 'event', bù trừ reversal).
--   • Thêm tác vụ AI community.wrapped_insight (mặc định tắt — bật ở Quản trị → Trợ lý AI).
-- =====================================================================
BEGIN;

INSERT INTO public.ai_task_types (
  code, name_vi, description, technique, model_tier, data_class,
  required_consent_purpose, human_review_required, external_call_allowed,
  monthly_budget_vnd, is_enabled
)
VALUES (
  'community.wrapped_insight',
  'Phân tích & viết lời nhận xét Lưu Xá Wrapped',
  'Phân tích số liệu ẩn danh 1 năm (đi lễ, trực nhật, quỹ, chuyên cần, học tập) so với mặt bằng chung của nhà để viết danh hiệu năm, điểm sáng và gợi ý nhẹ nhàng.',
  'llm',
  'small',
  'internal_ok',
  NULL,
  false,
  true,
  NULL,
  false
)
ON CONFLICT (code) DO NOTHING;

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
  -- Tháng hoạt động năng nổ nhất của bản thân
  my_month_activity AS (
    SELECT m_num, count(*)::int AS c
      FROM (
        SELECT EXTRACT(MONTH FROM mc.day_date)::int AS m_num
          FROM public.mass_checkins mc, yr, me
         WHERE mc.member_id = me.id AND mc.status <> 'rejected' AND EXTRACT(YEAR FROM mc.day_date)::int = yr.y
        UNION ALL
        SELECT EXTRACT(MONTH FROM (e.starts_at AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int AS m_num
          FROM public.attendance_records ar
          JOIN public.events e ON e.id = ar.event_id
          CROSS JOIN yr, me
         WHERE ar.member_id = me.id AND ar.status IN ('present', 'late')
           AND EXTRACT(YEAR FROM (e.starts_at AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int = yr.y
        UNION ALL
        SELECT EXTRACT(MONTH FROM sl.log_date)::int AS m_num
          FROM public.spiritual_daily_logs sl, yr, me
         WHERE sl.member_id = me.id AND EXTRACT(YEAR FROM sl.log_date)::int = yr.y
      ) t
     GROUP BY m_num
     ORDER BY c DESC, m_num ASC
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
          'mass', jsonb_build_object(
            'checkedIn', mr.mass_cnt,
            'approved', mr.mass_approved,
            'withPhoto', mr.mass_photo,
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
            'redoCount', mr.duty_redo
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
            'photosUploaded', (
              SELECT count(*)::int FROM public.album_photos ap, me
               WHERE ap.uploaded_by_member_id = me.id AND ap.deleted_at IS NULL
                 AND EXTRACT(YEAR FROM (ap.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int = yr.y
            ),
            'forumPosts', (
              SELECT count(*)::int FROM public.forum_posts fp, me
               WHERE fp.author_member_id = me.id AND fp.deleted_at IS NULL
                 AND EXTRACT(YEAR FROM (fp.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int = yr.y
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
            'mostActiveMonth', (SELECT m_num FROM my_month_activity)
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
          'celebrationWishes', (
            SELECT count(*)::int FROM public.celebration_wishes cw
             WHERE cw.occasion_year = yr.y
          ),
          'quizAttempts', (
            SELECT count(*)::int FROM public.quiz_attempts qa
             WHERE EXTRACT(YEAR FROM (qa.submitted_at AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int = yr.y
          ),
          'dogsInteractions', COALESCE((
            SELECT sum(d.pet_count + d.treat_count)::int FROM public.tour3d_dog_interactions d
          ), 0)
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
