import "server-only";
import { withTx } from "../db";
import { liturgicalDay, WEEKDAY_LABEL } from "@/lib/liturgy/engine";
import { loadLiturgyConf, requirementFor, upcomingFrom } from "../modules/liturgy-calendar";

// ---------------------------------------------------------------------
// Nhắc lễ (job nền, luuxa_worker): lễ trọng / Tết / lễ Bổn mạng / ngày đặc biệt của nhà
//   • trước N ngày (cấu hình liturgy.notify_days_before, mặc định 7 — một lần) và hôm trước (liturgy.notify_day_before)
//   • tối ngày lễ bắt buộc (liturgy.checkin_reminder_time): nhắc riêng người chưa check-in đi lễ
// Chỉ gửi từ 07:00 (giờ VN); app.fn_liturgy_notice ghi nhật ký nên chạy lại nhiều lần không gửi trùng.
// ---------------------------------------------------------------------
const vnNow = () => new Date(Date.now() + 7 * 3600e3);
const dm = (iso: string) => `${+iso.slice(8)}/${+iso.slice(5, 7)}`;

export interface LiturgyNoticePost {
  event: "liturgy" | "mass_checkin_reminder";
  vars: Record<string, string>;
}

/**
 * Trả về số thông báo đã tạo và các tin MỚI gửi để đăng thêm vào nhóm Zalo.
 * • Lượt sáng (~09:00 VN): ngoài báo trước lễ trọng/Bổn mạng, nếu HÔM NAY là ngày lễ bắt buộc (Chúa Nhật, Lễ trọng,
 *   Bổn mạng, ngày đặc biệt có bật check-in) thì gửi nhắc check-in (in-app + Web Push + Zalo).
 * • `eveningSlot`: lượt tối (19:00–19:59 VN) nhắc riêng người chưa check-in.
 */
export async function runLiturgyNotices(opts: { eveningSlot?: boolean; forceMorning?: boolean } = {}): Promise<{ sent: number; posts: LiturgyNoticePost[] }> {
  const now = vnNow();
  const hm = now.toISOString().slice(11, 16);
  if (!opts.forceMorning && hm < "07:00") return { sent: 0, posts: [] };
  const posts: LiturgyNoticePost[] = [];
  const sent = await withTx({ requestId: crypto.randomUUID() }, "luuxa_worker", async (tx) => {
    const conf = await loadLiturgyConf(tx);
    const s = (
      await tx.query(
        `SELECT app.setting_json('liturgy.notify_days_before') AS before, app.setting_json('liturgy.notify_day_before') AS day_before,
                app.setting_json('liturgy.checkin_reminder_time') AS remind_at`
      )
    ).rows[0];
    const before = typeof s.before === "number" ? s.before : 7;
    const dayBefore = s.day_before !== false;
    const remindAt = typeof s.remind_at === "string" ? s.remind_at : "19:00";
    let sent = 0;
    const send = async (
      day: string,
      occasion: string,
      kind: string,
      title: string,
      body: string,
      onlyMissing = false,
      forGroup = false,
      link = `/lich-su-kien?date=${day}`
    ) => {
      const n = (
        await tx.query<{ n: number }>("SELECT app.fn_liturgy_notice($1, $2, $3, $4, $5, $6::jsonb, $7) AS n", [
          day,
          occasion,
          kind,
          title.slice(0, 200),
          body,
          JSON.stringify({ link, date: day }),
          onlyMissing,
        ])
      ).rows[0].n;
      sent += n;
      if (n > 0 && forGroup) posts.push({ event: "liturgy", vars: { title, body, link } });
      return n;
    };

    for (const u of upcomingFrom(conf, Math.max(before, 1))) {
      if (u.kind === "special" && !u.notify) continue;
      const occasion = u.kind === "special" ? `special:${u.specialId}` : u.kind;
      const when = `${WEEKDAY_LABEL[new Date(`${u.date}T00:00:00Z`).getUTCDay()]} ${dm(u.date)}`;
      const tail = u.requiresCheckin ? " Anh em nhớ tham dự Thánh lễ và check-in trên ứng dụng (không bắt buộc ảnh)." : "";
      if (before > 1 && u.daysLeft <= before && u.daysLeft >= 2)
        await send(u.date, occasion, "week_before", `Còn ${u.daysLeft} ngày: ${u.title}`, `${u.title} vào ${when}.${tail}`, false, true);
      if (dayBefore && u.daysLeft === 1) await send(u.date, occasion, "day_before", `Ngày mai: ${u.title}`, `${u.title} — ${when}.${tail}`, false, true);
    }

    const today = conf.today;
    const req = requirementFor(conf, liturgicalDay(today));
    if (req) {
      const d = liturgicalDay(today);
      // Nhắc check-in buổi sáng (~9h VN) trong ngày Chúa Nhật / Lễ trọng / Bổn mạng / ngày đặc biệt
      if (!opts.eveningSlot || opts.forceMorning) {
        const morningTitle = `Check-in đi lễ hôm nay (${req.label})`;
        const morningBody = `${d.title}. Dự Thánh lễ xong anh em nhớ bấm check-in nhé (không bắt buộc ảnh). Hạn: ${dm(req.deadline)}.`;
        const n = await send(today, "checkin", "checkin_morning", morningTitle, morningBody, true, false, "/phung-vu?tab=checkin");
        if (n > 0) {
          posts.push({
            event: "mass_checkin_reminder",
            vars: { title: d.title, occasion: req.label, date: dm(today), deadline: dm(req.deadline), link: "/phung-vu?tab=checkin" },
          });
        }
      }
      // Nhắc check-in tối ngày lễ bắt buộc cho người còn thiếu
      if (hm >= remindAt || opts.eveningSlot) {
        await send(
          today,
          "checkin",
          "checkin_reminder",
          `Bạn chưa check-in đi lễ hôm nay (${req.label})`,
          `${d.title}. Vào bấm check-in nhé (không bắt buộc ảnh). Hạn check-in: ${dm(req.deadline)}.`,
          true,
          false,
          "/phung-vu?tab=checkin"
        );
      }
    }
    return sent;
  });
  return { sent, posts };
}

/** Gửi nhắc check-in đi lễ sáng nay (dùng cho ?only=mass-morning hoặc nút nhắc tay của người quản lý). */
export async function runMassMorningReminder(opts: { force?: boolean } = {}): Promise<{ sent: number; isMassDay: boolean; posts: LiturgyNoticePost[]; label?: string; title?: string }> {
  const posts: LiturgyNoticePost[] = [];
  const res = await withTx({ requestId: crypto.randomUUID() }, "luuxa_worker", async (tx) => {
    const conf = await loadLiturgyConf(tx);
    const today = conf.today;
    const d = liturgicalDay(today);
    const req = requirementFor(conf, d);
    if (!req) return { sent: 0, isMassDay: false };

    let sent = 0;
    if (opts.force) {
      // Nhắc tay: bỏ qua khóa đã gửi sáng nay, gửi trực tiếp cho ai chưa check-in
      const rows = (
        await tx.query<{ id: string }>(
          `SELECT m.id FROM public.members m
            WHERE m.deleted_at IS NULL AND m.status = 'active'
              AND NOT EXISTS (SELECT 1 FROM public.mass_checkins c WHERE c.member_id = m.id AND c.day_date = $1 AND c.status <> 'rejected')`,
          [today]
        )
      ).rows;
      for (const r of rows) {
        await tx.query(
          "SELECT app.fn_notify($1, 'liturgy.checkin_reminder', $2, $3, $4::jsonb)",
          [
            r.id,
            `Nhắc check-in đi lễ hôm nay (${req.label})`,
            `${d.title}. Dự Thánh lễ xong anh em vào bấm check-in nhé (không bắt buộc ảnh). Hạn: ${dm(req.deadline)}.`,
            JSON.stringify({ link: "/phung-vu?tab=checkin", date: today }),
          ]
        );
        sent++;
      }
    } else {
      sent = (
        await tx.query<{ n: number }>("SELECT app.fn_liturgy_notice($1, 'checkin', 'checkin_morning', $2, $3, $4::jsonb, true) AS n", [
          today,
          `Check-in đi lễ hôm nay (${req.label})`,
          `${d.title}. Dự Thánh lễ xong anh em nhớ bấm check-in nhé (không bắt buộc ảnh). Hạn: ${dm(req.deadline)}.`,
          JSON.stringify({ link: "/phung-vu?tab=checkin", date: today }),
        ])
      ).rows[0].n;
    }

    if (sent > 0 || opts.force) {
      posts.push({
        event: "mass_checkin_reminder",
        vars: { title: d.title, occasion: req.label, date: dm(today), deadline: dm(req.deadline), link: "/phung-vu?tab=checkin" },
      });
    }
    return { sent, isMassDay: true, label: req.label, title: d.title };
  });
  return { ...res, posts };
}
