export async function run({ as, test, eq, ok, section }) {
  section("v1.13.0 — Cẩm nang & Wi-Fi, Trạng thái, Sinh nhật, Cố vấn, Hái lộc, Secret Santa, Đố vui, Wrapped & 3D");

  const member = await as("tuan.nguyen@luuxa.local");
  const member2 = await as("hieu.bui@luuxa.local");
  const head = await as("duc.tran@luuxa.local");
  const admin = await as("viet.vu@luuxa.local");

  await test("Local Guide: thành viên xem được; thêm Wi-Fi bị 400/403; Admin thêm/xóa Wi-Fi; thành viên thêm địa điểm & vote", async () => {
    const g0 = await member.get("/api/v1/local-guide");
    eq(g0.status, 200);

    const denyWifi = await member.post("/api/v1/local-guide/wifi", { label: "Test", ssid: "Test", encryption: "WPA" });
    ok(denyWifi.status === 400 || denyWifi.status === 403, "thành viên không được thêm Wi-Fi");

    const w = await admin.post("/api/v1/local-guide/wifi", {
      label: "Wi-Fi Tầng 1",
      floorLabel: "Tầng 1",
      ssid: "LuuXa_T1",
      password: "paxetbonum",
      encryption: "WPA",
    });
    eq(w.status, 200, JSON.stringify(w.json));

    const p = await member.post("/api/v1/local-guide/places", {
      category: "food",
      name: "Quán cơm Sinh Viên",
      address: "12 Đường A",
      tips: "Rẻ và sạch",
    });
    eq(p.status, 200, JSON.stringify(p.json));

    const v1 = await member2.post(`/api/v1/local-guide/places/${p.json.id}/vote`, {});
    eq(v1.status, 200);
    eq(v1.json.voted, true);
    eq(v1.json.helpfulCount, 1);

    eq((await member.del(`/api/v1/local-guide/places/${p.json.id}`)).status, 200);
    eq((await admin.del(`/api/v1/local-guide/wifi/${w.json.id}`)).status, 200);
  });

  await test("Daily Status: đặt, xem danh sách, xóa trạng thái nhanh", async () => {
    const s = await member.req("PUT", "/api/v1/me/status", { preset: "study", emoji: "📚", message: "Đang ôn thi cuối kỳ", hours: 3 });
    eq(s.status, 200);
    const list = await member2.get("/api/v1/members/statuses");
    eq(list.status, 200);
    ok(list.json.items.some((x) => x.message === "Đang ôn thi cuối kỳ"), "phải thấy trạng thái của thành viên khác");
    eq((await member.del("/api/v1/me/status")).status, 200);
  });

  await test("Celebrations & Alumni Opportunities: tải lịch chúc mừng + đăng/xóa cơ hội thực tập", async () => {
    const cel = await member.get("/api/v1/celebrations");
    eq(cel.status, 200);
    ok(Array.isArray(cel.json.items));

    const opp = await member.post("/api/v1/alumni/opportunities", {
      kind: "internship",
      title: "Thực tập sinh Frontend Next.js",
      company: "Công ty XYZ",
      description: "Hỗ trợ anh em lưu xá năm 3-4 thực tập.",
    });
    eq(opp.status, 200);
    const oppList = await member2.get("/api/v1/alumni/opportunities");
    eq(oppList.status, 200);
    ok(oppList.json.items.some((x) => x.id === opp.json.id));
    eq((await member.del(`/api/v1/alumni/opportunities/${opp.json.id}`)).status, 200);
  });

  await test("Spiritual Tools: Hái Lộc cố định trong ngày + Mân Côi + Xét mình + tiến trình cộng đoàn", async () => {
    const draw1 = await member.post("/api/v1/liturgy/spiritual-tools/log", { kind: "scripture_draw" });
    eq(draw1.status, 200);
    const draw2 = await member.post("/api/v1/liturgy/spiritual-tools/log", { kind: "scripture_draw" });
    eq(draw2.status, 200);
    eq(draw1.json.verseRef, draw2.json.verseRef, "rút lại trong cùng ngày phải giữ nguyên lộc");

    eq((await member.post("/api/v1/liturgy/spiritual-tools/log", { kind: "rosary", decadesCount: 5 })).status, 200);
    eq((await member.post("/api/v1/liturgy/spiritual-tools/log", { kind: "examen", reflectionNote: "Tạ ơn Chúa hôm nay" })).status, 200);

    const ov = await member2.get("/api/v1/liturgy/spiritual-tools");
    eq(ov.status, 200);
    ok(ov.json.community.rosaryDecades >= 5);
    ok(!ov.json.todayLogs.examen, "nhật ký xét mình của member1 không được rò sang member2");
  });

  await test("Secret Santa: ghép cặp không trùng chính mình, không lộ Thiên Thần trước reveal, nhắn tin 2 chiều", async () => {
    const rnd = await head.post("/api/v1/secret-santa", { title: "Giáng Sinh Test", budgetHint: "50k" });
    eq(rnd.status, 200, JSON.stringify(rnd.json));
    const rid = rnd.json.id;

    eq((await member.post(`/api/v1/secret-santa/${rid}/join`, { wishlist: "Sách" })).status, 200);
    eq((await member2.post(`/api/v1/secret-santa/${rid}/join`, { wishlist: "Cà phê" })).status, 200);

    const denyDraw = await member.post(`/api/v1/secret-santa/${rid}/draw`, {});
    ok(denyDraw.status === 403 || denyDraw.status === 400);

    const draw = await head.post(`/api/v1/secret-santa/${rid}/draw`, {});
    eq(draw.status, 200);
    eq(draw.json.count, 2);

    const st1 = await member.get(`/api/v1/secret-santa/${rid}`);
    eq(st1.status, 200);
    ok(st1.json.myTarget, "phải thấy người mình được giao");
    eq(st1.json.myAngel, null, "chưa mở khóa thì KHÔNG được lộ Thiên Thần của mình");
    eq(st1.json.reveals.length, 0, "chưa mở khóa thì bảng công bố phải rỗng");

    eq((await member.post(`/api/v1/secret-santa/${rid}/messages`, { direction: "angel_to_child", content: "Chúc bạn Giáng Sinh vui!" })).status, 200);
    const st2 = await member2.get(`/api/v1/secret-santa/${rid}`);
    ok(st2.json.messages.some((m) => m.content === "Chúc bạn Giáng Sinh vui!" && !m.isFromMe), "người nhận phải đọc được tin nhắn ẩn danh");

    eq((await head.patch(`/api/v1/secret-santa/${rid}`, { status: "revealed" })).status, 200);
    const st1After = await member.get(`/api/v1/secret-santa/${rid}`);
    ok(st1After.json.myAngel && st1After.json.reveals.length === 2, "sau reveal phải thấy đủ bảng ghép cặp");

    eq((await head.del(`/api/v1/secret-santa/${rid}`)).status, 200);
  });

  await test("Weekly Quiz: ẩn đáp án trước khi nộp bài, chấm điểm trên máy chủ và xếp hạng", async () => {
    const qz = await head.post("/api/v1/quizzes", {
      title: "Đố vui Test",
      category: "dorm",
      timeLimitSec: 120,
      status: "open",
      questions: [
        { question: "Giờ đóng cổng Lưu Xá?", options: ["21:00", "22:00", "23:00", "24:00"], correctIndex: 1, explanation: "22:00" },
        { question: "Lễ Thánh Phanxicô Assisi?", options: ["04/10", "13/06", "19/03", "24/11"], correctIndex: 0, explanation: "04/10" },
      ],
    });
    eq(qz.status, 200, JSON.stringify(qz.json));
    const qid = qz.json.id;

    const before = await member.get(`/api/v1/quizzes/${qid}`);
    eq(before.status, 200);
    eq(before.json.questions[0].correctIndex, null, "chưa nộp bài thì tuyệt đối không lộ correctIndex");

    const q1 = before.json.questions[0].id;
    const q2 = before.json.questions[1].id;
    const sub = await member.post(`/api/v1/quizzes/${qid}/submit`, { answers: { [q1]: 1, [q2]: 2 }, durationSec: 25 });
    eq(sub.status, 200, JSON.stringify(sub.json));
    eq(sub.json.myAttempt.score, 1);
    eq(sub.json.myAttempt.total, 2);
    eq(sub.json.questions[0].correctIndex, 1, "sau khi nộp bài phải thấy đáp án đúng");

    eq((await head.del(`/api/v1/quizzes/${qid}`)).status, 200);
  });

  await test("Wrapped & Tour 3D Playground: tải thống kê năm + vuốt ve chó + săn vật phẩm", async () => {
    const curYear = new Date().getFullYear();
    eq((await admin.req("PUT", "/api/v1/wrapped/config", { enabled: true, year: curYear, sendNotification: false })).status, 200);
    const wr = await member.get("/api/v1/wrapped");
    eq(wr.status, 200);
    ok(typeof wr.json.me?.mass?.checkedIn === "number" && typeof wr.json.community?.finance?.totalInVnd === "number");
    ok(!("mealsServed" in wr.json.community) && !("mealsRegistered" in wr.json.me), "đã bỏ suất cơm khỏi Wrapped");
    eq((await admin.req("PUT", "/api/v1/wrapped/config", { enabled: false, year: curYear, sendNotification: false })).status, 200);

    const dog = await member.post("/api/v1/tour3d/playground", { action: "dog", dogId: "binh", kind: "pet" });
    eq(dog.status, 200);
    ok(dog.json.dog.petCount >= 1);

    const hunt = await member.post("/api/v1/tour3d/playground", { action: "hunt", seasonKey: "christmas-2026", itemCode: "san_truoc" });
    eq(hunt.status, 200);
    ok(hunt.json.foundCodes.includes("san_truoc"));
  });
}
