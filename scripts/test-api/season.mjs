// Kiểm thử Giao diện theo mùa (db/app/1057, src/lib/seasons/resolve.ts, /api/v1/public/season, /api/v1/ui/season):
//   • GET công khai (chưa đăng nhập) trả mùa + header cache; ?at= không cache; at sai ⇒ 400
//   • Ca biên ngày tháng: 24/12 16:59 Mùa Vọng → 17:00 Giáng Sinh; Giao thừa DL; Tết 23 tháng Chạp → mồng 4 rồi Lễ Tro (2027: mồng 5);
//     Lễ Tro trùng Tết (2026, 2029) dời mồng 4; Tết rơi vào Mùa Chay (2018) ⇒ tiết chế; Tam Nhật khóa trang nghiêm; Phục Sinh từ Canh thức;
//     Hiện Xuống; Tháng Hoa; Thường Niên
//   • Chỉ Admin (ui.season.manage) đọc/sửa cấu hình — Trưởng nhà, thành viên bị chặn; Tắt toàn bộ / Thủ công / tắt từng mùa có hiệu lực;
//     Thủ công KHÔNG mở được Thứ Sáu Tuần Thánh. Cuối bài trả lại cấu hình cũ.
export async function run({ as, test, eq, ok, section, Client }) {
  section("Giao diện theo mùa");
  const anon = await new Client("anon").init();
  const admin = await as("viet.vu@luuxa.local");
  const head = await as("duc.tran@luuxa.local");
  const member = await as("tuan.nguyen@luuxa.local");
  const at = (iso) => anon.get(`/api/v1/public/season?at=${encodeURIComponent(iso)}`);
  const label = (s) => `${s.id}${s.variant ? ":" + s.variant : ""}${s.solemn ? " solemn" : ""}${s.restrained ? " restrained" : ""}`;

  await test("GET công khai khi chưa đăng nhập: có mùa, nhãn phụng vụ, CDN nhớ 5 phút", async () => {
    const r = await anon.get("/api/v1/public/season");
    eq(r.status, 200, JSON.stringify(r.json));
    ok(typeof r.json.id === "string" && r.json.lit?.label, "thiếu id/lit");
    ok(/s-maxage=300/.test(r.headers.get("cache-control") ?? ""), `cache-control: ${r.headers.get("cache-control")}`);
    ok(Date.parse(r.json.endsAt) > Date.now(), "endsAt phải ở tương lai");
  });

  await test("?at= không được nhớ đệm; at sai định dạng ⇒ 400", async () => {
    const r = await at("2026-12-25T09:00:00+07:00");
    eq(r.status, 200);
    eq(r.headers.get("cache-control"), "no-store");
    eq((await at("hôm-qua")).status, 400);
  });

  // Đảm bảo cấu hình đang ở Tự động để kiểm ca biên
  const before = await admin.get("/api/v1/ui/season");
  eq(before.status, 200, JSON.stringify(before.json));
  const original = before.json.config;
  const put = (c, cfg) => c.req("PUT", "/api/v1/ui/season", cfg);
  eq((await put(admin, { ...original, mode: "auto", manual: null, seasons: {} })).status, 200);

  const vectors = [
    ["2026-11-29T09:00:00+07:00", "advent:1"],
    ["2026-12-24T16:59:00+07:00", "advent:4"],
    ["2026-12-24T17:00:00+07:00", "christmas"],
    ["2026-12-31T18:00:00+07:00", "newyear"],
    ["2027-01-10T20:00:00+07:00", "christmas"],
    ["2027-01-11T09:00:00+07:00", "ordinary"],
    ["2027-01-30T09:00:00+07:00", "tet:pre"],
    ["2027-02-05T09:00:00+07:00", "tet:eve"],
    ["2027-02-06T09:00:00+07:00", "tet:d1"],
    ["2027-02-09T09:00:00+07:00", "tet:d4"],
    ["2027-02-10T09:00:00+07:00", "lent"],
    ["2026-02-19T09:00:00+07:00", "tet:d3"],
    ["2026-02-20T09:00:00+07:00", "lent"],
    ["2029-02-16T09:00:00+07:00", "lent"],
    ["2018-02-16T09:00:00+07:00", "tet:d1 restrained"],
    ["2027-03-21T09:00:00+07:00", "holyweek:palm"],
    ["2027-03-25T19:00:00+07:00", "holyweek:thu solemn"],
    ["2027-03-26T09:00:00+07:00", "holyweek:fri solemn"],
    ["2027-03-27T18:30:00+07:00", "easter:octave"],
    ["2027-05-16T09:00:00+07:00", "pentecost"],
    ["2027-05-20T09:00:00+07:00", "mary"],
    ["2027-06-02T09:00:00+07:00", "ordinary"],
  ];
  await test(`Ca biên ngày tháng (${vectors.length} mốc, giờ Việt Nam)`, async () => {
    // Ngày Bổn mạng của DB thử có thể trùng một mốc ⇒ bỏ qua mốc đó
    const feast = (await at("2027-06-02T09:00:00+07:00")).json.patron?.feast ?? "";
    const bad = [];
    for (const [iso, want] of vectors) {
      if (feast && iso.slice(5, 10) === feast.slice(0, 5)) continue;
      const s = (await at(iso)).json;
      if (label(s) !== want) bad.push(`${iso}: ${label(s)} ≠ ${want}`);
    }
    ok(!bad.length, bad.join("\n"));
  });

  await test("Tam Nhật: hiệu ứng tắt, có đếm ngược Mùa Chay/Tuần Thánh tới Phục Sinh", async () => {
    eq((await at("2027-03-26T09:00:00+07:00")).json.intensity, "off");
    const lent = (await at("2027-02-24T09:00:00+07:00")).json;
    eq(lent.countdown?.to, "easter");
    eq(lent.countdown?.days, 32);
    const adv = (await at("2026-11-29T09:00:00+07:00")).json;
    eq(adv.countdown?.days, 25);
  });

  await test("Chỉ Admin đọc/sửa cấu hình (Trưởng nhà, thành viên ⇒ 403)", async () => {
    eq((await head.get("/api/v1/ui/season")).status, 403);
    eq((await member.get("/api/v1/ui/season")).status, 403);
    eq((await put(head, { ...original, mode: "off" })).status, 403);
    eq((await put(member, { ...original, mode: "off" })).status, 403);
  });

  await test("Admin: Tắt toàn bộ ⇒ mọi ngày là Thường Niên (chip phụng vụ vẫn có)", async () => {
    eq((await put(admin, { ...original, mode: "off", manual: null, seasons: {} })).status, 200);
    const s = (await at("2026-12-25T09:00:00+07:00")).json;
    eq(s.id, "ordinary");
    eq(s.mode, "off");
    ok(/Giáng Sinh/.test(s.lit.label), s.lit.label);
  });

  await test("Admin: Thủ công hiện mùa đã chọn đến hết ngày; KHÔNG mở được Thứ Sáu Tuần Thánh", async () => {
    eq((await put(admin, { ...original, mode: "manual", manual: { season: "tet", until: "2027-12-31" }, seasons: {} })).status, 200);
    const s = (await at("2027-07-01T09:00:00+07:00")).json;
    eq(label(s), "tet:d1");
    const fri = (await at("2027-03-26T09:00:00+07:00")).json;
    eq(label(fri), "holyweek:fri solemn");
    eq(fri.intensity, "off");
    const after = (await at("2028-01-05T09:00:00+07:00")).json;
    eq(after.id, "christmas", "hết hạn thủ công ⇒ quay về Tự động");
  });

  await test("Admin: tắt riêng một mùa + đổi mức hiệu ứng + lời chúc riêng", async () => {
    eq((await put(admin, { ...original, mode: "auto", manual: null, seasons: { christmas: { enabled: false }, advent: { intensity: "nhieu", greeting: "Chúc anh em Mùa Vọng an lành!" } } })).status, 200);
    eq((await at("2026-12-25T09:00:00+07:00")).json.id, "ordinary");
    const adv = (await at("2026-12-01T09:00:00+07:00")).json;
    eq(adv.intensity, "nhieu");
    eq(adv.greeting, "Chúc anh em Mùa Vọng an lành!");
  });

  await test("Nền theo mùa: mặc định Nhẹ; Admin đổi Đậm/Tắt có hiệu lực; giá trị lạ ⇒ 400", async () => {
    eq((await at("2026-12-25T09:00:00+07:00")).json.bgLevel, "nhe");
    eq((await put(admin, { ...original, seasons: {}, bgLevel: "dam" })).status, 200);
    eq((await at("2026-12-25T09:00:00+07:00")).json.bgLevel, "dam");
    eq((await put(admin, { ...original, seasons: {}, bgLevel: "off" })).status, 200);
    eq((await at("2026-12-25T09:00:00+07:00")).json.bgLevel, "off");
    eq((await put(admin, { ...original, bgLevel: "rat-dam" })).status, 400);
  });

  await test("Nhạc nền: chỉ Giáng Sinh + Tết (nếu có Cloudinary); Tam Nhật/mùa khác không; Admin tắt được", async () => {
    eq((await put(admin, { ...original, mode: "auto", manual: null, seasons: {} })).status, 200);
    const xmas = (await at("2026-12-25T09:00:00+07:00")).json;
    const hasCloud = !!xmas.music;
    if (hasCloud) {
      eq(xmas.music.key, "giang-sinh");
      ok(/\/video\/upload\/luuxa\/seasons\/giang-sinh\.mp3$/.test(xmas.music.src), xmas.music.src);
      eq((await at("2027-02-06T09:00:00+07:00")).json.music?.key, "tet");
      eq((await put(admin, { ...original, seasons: { christmas: { music: false } } })).status, 200);
      eq((await at("2026-12-25T09:00:00+07:00")).json.music, null);
    }
    eq((await at("2026-12-01T09:00:00+07:00")).json.music, null, "Mùa Vọng không có nhạc");
    eq((await at("2027-03-26T09:00:00+07:00")).json.music, null, "Thứ Sáu Tuần Thánh không có nhạc");
    eq((await at("2027-03-28T09:00:00+07:00")).json.music, null, "Phục Sinh không có nhạc");
  });

  await test("Dữ liệu sai bị từ chối (chế độ lạ, mùa lạ, thủ công thiếu mùa)", async () => {
    eq((await put(admin, { ...original, mode: "party" })).status, 400);
    eq((await put(admin, { ...original, seasons: { halloween: { enabled: true } } })).status, 400);
    eq((await put(admin, { ...original, mode: "manual", manual: null })).status, 422);
  });

  await test("Trả lại cấu hình ban đầu", async () => {
    eq((await put(admin, original)).status, 200);
  });
}
