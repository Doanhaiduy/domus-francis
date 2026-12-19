// Kiểm thử v1.14.0:
//   1. Học tập: ô tích noEvidence (nộp không cần ảnh), 3 cột QT/GK/CK + % trọng số riêng từng môn, không bắt buộc QT/GK.
//   2. Wrapped v2: cấu trúc cá nhân đầy đủ + comparison + community.finance + bỏ suất cơm.
//   3. Check-in đi lễ: bỏ bắt buộc EVD; Admin & Trưởng nhà check-in bù tuần trước; thành viên & Ban Phụng vụ bị 403; API nhắc check-in.
import pg from "pg";

export async function run({ as, test, eq, ok, section, pgConfig }) {
  section("v1.14.0 — Điểm QT/GK/CK + không ảnh, Wrapped v2, Check-in đi lễ nhanh & check-in bù");

  const sql = async (text, params) => {
    const db = new pg.Client(pgConfig());
    await db.connect();
    try {
      return await db.query(text, params);
    } finally {
      await db.end();
    }
  };

  const member = await as("tuan.nguyen@luuxa.local");
  const lead = await as("phong.dang@luuxa.local"); // Trưởng ban Phụng vụ (không có quyền check-in bù)
  const head = await as("duc.tran@luuxa.local"); // Trưởng nhà
  const admin = await as("viet.vu@luuxa.local");

  await test("Học tập: nhập QT/GK/CK + % trọng số riêng (20/30/50), môn không QT/GK, nộp với noEvidence=true", async () => {
    const meta = (await member.get("/api/v1/academic/meta")).json;
    const sem = meta.semesters.find((s) => s.isCurrent) ?? meta.semesters[0];
    const uni = meta.universities[0];
    ok(sem && uni, "cần có học kỳ và trường đại học");

    // Xóa bảng điểm cũ của member ở học kỳ này nếu có (tránh trùng 409)
    const meId = (await member.get("/api/v1/auth/me")).json.member.id;
    await sql("DELETE FROM academic_records WHERE member_id = $1 AND semester_id = $2", [meId, sem.id]);

    const bodyBase = {
      semesterId: sem.id,
      universityId: uni.id,
      major: "Công nghệ thông tin",
      studentCode: "SV114",
      subjects: [
        {
          name: "Lập trình Web v114",
          credits: 3,
          processScore: 8,
          midtermScore: 7,
          finalScore: 9,
          processWeightPct: 20,
          midtermWeightPct: 30,
          finalWeightPct: 50,
        },
        {
          name: "Thực tập đồ án v114",
          credits: 2,
          finalScore: 8.5,
        },
      ],
    };

    // Chưa tích noEvidence và không có ảnh ⇒ bị chặn khi nộp (submitError)
    const rFail = await member.post("/api/v1/academic/records", { ...bodyBase, noEvidence: false, submit: true });
    eq(rFail.status, 201, JSON.stringify(rFail.json));
    ok(!!rFail.json.submitError, "không có ảnh và chưa tích noEvidence phải báo lỗi khi nộp");
    const recId = rFail.json.record.id;

    // Kiểm tra tổng kết tính đúng: 8*0.2 + 7*0.3 + 9*0.5 = 1.6 + 2.1 + 4.5 = 8.2
    const web = rFail.json.record.subjects.find((x) => x.name === "Lập trình Web v114");
    eq(web.totalScore, 8.2, "tổng kết 20/30/50 phải bằng 8.2");
    eq(web.midtermScore, 7);
    eq(web.midtermWeightPct, 30);

    // Môn không QT/GK chỉ có CK 8.5 ⇒ tổng kết 8.5
    const proj = rFail.json.record.subjects.find((x) => x.name === "Thực tập đồ án v114");
    eq(proj.totalScore, 8.5, "môn chỉ có điểm cuối kỳ phải bằng 8.5");

    // Tích noEvidence=true và nộp lại ⇒ thành công (status = submitted)
    const rOk = await member.patch(`/api/v1/academic/records/${recId}`, { ...bodyBase, noEvidence: true, submit: true });
    eq(rOk.status, 200, JSON.stringify(rOk.json));
    eq(rOk.json.submitError, undefined, "noEvidence=true phải cho phép nộp không ảnh");
    eq(rOk.json.record.status, "submitted");
    eq(rOk.json.record.noEvidence, true);

    // Dọn dẹp
    await member.post(`/api/v1/academic/records/${recId}/withdraw`, {});
    await member.del(`/api/v1/academic/records/${recId}`);
  });

  await test("Wrapped v2: mặc định ẩn với thành viên; Admin bật + gửi thông báo; trả đủ me, comparison, community.finance và bỏ suất cơm", async () => {
    const curYear = new Date().getFullYear();
    // Mặc định tắt ⇒ thành viên thường bị 403, Admin vẫn xem trước được
    const cfg0 = await member.get("/api/v1/wrapped/config");
    eq(cfg0.status, 200);
    eq(cfg0.json.enabled, false, "mặc định Wrapped phải tắt");
    eq((await member.get("/api/v1/wrapped")).status, 403, "thành viên thường không xem được khi chưa mở");
    eq((await member.req("PUT", "/api/v1/wrapped/config", { enabled: true, year: curYear })).status, 403, "thành viên không được bật");
    eq((await head.req("PUT", "/api/v1/wrapped/config", { enabled: true, year: curYear })).status, 403, "chỉ Admin mới được bật");
    eq((await admin.get("/api/v1/wrapped")).status, 200, "Admin xem trước được khi đang tắt");

    // Admin bật & gửi thông báo cho cả nhà
    const openRes = await admin.req("PUT", "/api/v1/wrapped/config", {
      enabled: true,
      year: curYear,
      message: "Mời anh em cùng nhìn lại hành trình năm qua!",
      sendNotification: true,
      sendZalo: false,
    });
    eq(openRes.status, 200, JSON.stringify(openRes.json));
    eq(openRes.json.config.enabled, true);
    ok(openRes.json.notifiedCount >= 1, "phải gửi thông báo tới ít nhất 1 thành viên");

    const wr = await member.get("/api/v1/wrapped");
    eq(wr.status, 200, JSON.stringify(wr.json));
    const d = wr.json;
    ok(d.me?.mass && d.me?.attendance && d.me?.duty && d.me?.finance && d.me?.academic && d.me?.conduct && d.me?.spiritCommunity, "thiếu nhóm dữ liệu me");
    ok(d.comparison && typeof d.comparison.activeMembersCount === "number", "thiếu comparison");
    ok(d.community?.finance && Array.isArray(d.community.finance.monthlyFlow) && d.community.finance.monthlyFlow.length === 12, "thiếu monthlyFlow 12 tháng");
    ok(!("mealsServed" in d.community) && !("mealsRegistered" in d.me), "đã loại bỏ suất cơm");

    // Trả lại trạng thái mặc định (tắt)
    eq((await admin.req("PUT", "/api/v1/wrapped/config", { enabled: false, year: curYear, sendNotification: false })).status, 200);
  });

  await test("Check-in đi lễ: Admin & Trưởng nhà check-in bù tuần trước; thành viên & Ban Phụng vụ bị 403; API nhắc hoạt động", async () => {
    const meId = (await member.get("/api/v1/auth/me")).json.member.id;
    const today = (await member.get("/api/v1/liturgy/calendar?from=2026-01-01&to=2026-01-02")).json.today;
    // Tìm Chúa Nhật gần nhất trước hôm nay
    const dt = new Date(`${today}T00:00:00Z`);
    const back = dt.getUTCDay() === 0 ? 7 : dt.getUTCDay();
    dt.setUTCDate(dt.getUTCDate() - back);
    const lastSunday = dt.toISOString().slice(0, 10);

    await sql("DELETE FROM mass_checkins WHERE member_id = $1 AND day_date = $2", [meId, lastSunday]);

    eq((await member.post("/api/v1/liturgy/checkins/makeup", { date: lastSunday, memberIds: [meId] })).status, 403, "thành viên không được check-in bù");
    eq((await lead.post("/api/v1/liturgy/checkins/makeup", { date: lastSunday, memberIds: [meId] })).status, 403, "Ban Phụng vụ không được check-in bù");

    const rHead = await head.post("/api/v1/liturgy/checkins/makeup", { date: lastSunday, memberIds: [meId], note: "Xác nhận đi lễ tuần trước" });
    eq(rHead.status, 200, JSON.stringify(rHead.json));
    eq(rHead.json.count, 1);

    const row = (await sql("SELECT status, auto_approved, review_note FROM mass_checkins WHERE member_id = $1 AND day_date = $2", [meId, lastSunday])).rows[0];
    eq(row.status, "approved");
    eq(row.auto_approved, false);

    // Admin cũng check-in bù được
    const rAdmin = await admin.post("/api/v1/liturgy/checkins/makeup", { date: lastSunday, memberIds: [meId], note: "Admin xác nhận" });
    eq(rAdmin.status, 200, JSON.stringify(rAdmin.json));

    // Thành viên thường không gọi được API nhắc check-in
    eq((await member.post("/api/v1/liturgy/checkins/remind", {})).status, 403);

    // Dọn dẹp
    await sql("DELETE FROM mass_checkins WHERE member_id = $1 AND day_date = $2", [meId, lastSunday]);
  });
}
