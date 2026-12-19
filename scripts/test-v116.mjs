// Kiểm thử đơn vị cho v1.16.0: parser bảng điểm NTU/Excel & logic huy hiệu/story Wrapped v3.
// Dữ liệu hoàn toàn tổng hợp (không chứa PII, không gọi mạng).
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import ts from "typescript";

const require = createRequire(import.meta.url);
const root = process.cwd();

function loadTsModule(relPath) {
  const full = path.join(root, relPath);
  const src = fs.readFileSync(full, "utf8");
  const { outputText } = ts.transpileModule(src, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
    fileName: full,
  });
  const mod = { exports: {} };
  const fn = new Function("exports", "require", "module", "__filename", "__dirname", outputText);
  fn(mod.exports, require, mod, full, path.dirname(full));
  return mod.exports;
}

const { parseNtuHtml, parseTabularText, parseTranscriptInput } = loadTsModule("src/lib/academic-import.ts");
const { buildPersonalBadges, buildCommunityBadges, buildPersonalStory, buildCommunityStory } = loadTsModule("src/lib/wrapped-story.ts");

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

// 1. Parser NTU HTML (synthetic 2 semesters + 0-credit + exempt + conditional + second attempt + retake + summary table)
const sampleNtuHtml = `
<html><body>
  <table><tr><td>Học kỳ: 1 - Năm học: 2022 - 2023</td></tr></table>
  <table>
    <tr><th>Stt</th><th>Mã HP</th><th>Tên học phần</th><th>Nhóm</th><th>ĐVHT</th><th>Điểm HP hệ 10</th><th>Điểm HP hệ 4</th><th>N</th><th>Chi tiết</th></tr>
    <tr><th>Lần 1</th><th>Lần 2</th><th>Lần 1</th><th>Lần 2</th></tr>
    <tr><td>1</td><td>SH1</td><td>Sinh hoạt Cuối tuần</td><td>01</td><td>0</td><td></td><td></td><td></td><td></td><td></td><td></td></tr>
    <tr><td>2</td><td>FLS310</td><td>Tiếng Anh 1</td><td>01</td><td>4</td><td>Miễn</td><td></td><td>Miễn</td><td></td><td></td><td>*(BL)</td></tr>
    <tr><td>3</td><td>85065</td><td>Giáo dục thể chất 1</td><td>01</td><td>1</td><td>7.5</td><td></td><td>B</td><td></td><td>*</td><td></td></tr>
    <tr><td>4</td><td>SOT310</td><td>Lập trình C</td><td>01</td><td>3</td><td>3.2</td><td>6.5</td><td>F</td><td>B-</td><td></td><td></td></tr>
    <tr><td>5</td><td>SOT311</td><td>Toán rời rạc</td><td>01</td><td>3</td><td>3.0</td><td></td><td>F</td><td></td><td></td><td></td></tr>
  </table>
  <table>
    <tr><td>Tổng số tín chỉ học kỳ</td><td>11</td><td>Số tín chỉ tích lũy</td><td>7</td></tr>
    <tr><td>Điểm trung bình học kỳ hệ 10</td><td>4.75</td><td>Điểm trung bình học kỳ hệ 4</td><td>1.35</td></tr>
    <tr><td>Điểm trung bình tích lũy hệ 10</td><td>4.75</td><td>Điểm trung bình tích lũy hệ 4</td><td>1.35</td></tr>
    <tr><td>Điểm rèn luyện</td><td>85</td><td>Điểm rèn luyện tích lũy</td><td>85</td></tr>
  </table>

  <table><tr><td>Học kỳ: 3 - Năm học: 2022 - 2023</td></tr></table>
  <table>
    <tr><td>1</td><td>SOT311</td><td>Toán rời rạc</td><td>01</td><td>3</td><td>8.0</td><td></td><td>B+</td><td></td><td></td><td></td></tr>
    <tr><td>2</td><td>QPAD011</td><td>Giáo dục Quốc phòng - An ninh 1</td><td>01</td><td>3</td><td>7.8</td><td></td><td>B</td><td></td><td>*</td><td></td></tr>
  </table>
</body></html>
`;

test("NTU HTML parses semesters, HK3->HE, skips 0-credit, detects exempt/conditional/L2/retake", () => {
  const res = parseNtuHtml(sampleNtuHtml);
  assert.equal(res.source, "ntu_html");
  assert.equal(res.skippedZeroCredits, 1);
  assert.equal(res.semesters.length, 2);

  const hk1 = res.semesters[0];
  assert.equal(hk1.yearCode, "2022-2023");
  assert.equal(hk1.semesterCode, "HK1");
  assert.equal(hk1.courses.length, 4);
  assert.equal(hk1.reported?.semesterGpa4, 1.35);
  assert.equal(hk1.reported?.semesterGpa10, 4.75);
  assert.equal(hk1.reported?.trainingScore, 85);

  const eng = hk1.courses.find((c) => c.code === "FLS310");
  assert.equal(eng.resultType, "exempt");
  assert.equal(eng.excludeFromGpa, true);
  assert.equal(eng.officialTotalScore, null);

  const pe = hk1.courses.find((c) => c.code === "85065");
  assert.equal(pe.resultType, "graded");
  assert.equal(pe.excludeFromGpa, true);
  assert.equal(pe.officialTotalScore, 7.5);

  const prog = hk1.courses.find((c) => c.code === "SOT310");
  assert.equal(prog.secondFinalScore, 6.5);
  assert.equal(prog.officialTotalScore, 6.5);
  assert.equal(prog.isRetake, false);

  const he = res.semesters[1];
  assert.equal(he.semesterCode, "HE");
  const discRetake = he.courses.find((c) => c.code === "SOT311");
  assert.equal(discRetake.isRetake, true);
  const def = he.courses.find((c) => c.code === "QPAD011");
  assert.equal(def.excludeFromGpa, true);
});

test("Tabular copy-paste parser handles Excel rows, commas, Miễn/Đạt, and headings", () => {
  const txt = [
    "Học kỳ: 2 - Năm học: 2024 - 2025",
    "Lập trình Web\t3\t8,5",
    "Giải tích 1\t3\t6,5\t7,5",
    "Giáo dục thể chất 2\t1\tĐạt",
    "Tiếng Anh 2\t4\tMiễn",
  ].join("\n");
  const res = parseTabularText(txt);
  assert.equal(res.semesters.length, 1);
  assert.equal(res.semesters[0].semesterCode, "HK2");
  assert.equal(res.semesters[0].courses.length, 4);
  assert.equal(res.semesters[0].courses[0].officialTotalScore, 8.5);
  assert.equal(res.semesters[0].courses[1].processScore, 6.5);
  assert.equal(res.semesters[0].courses[1].finalScore, 7.5);
  assert.equal(res.semesters[0].courses[2].resultType, "pass");
  assert.equal(res.semesters[0].courses[3].resultType, "exempt");
});

test("parseTranscriptInput auto-detects HTML vs tabular text", () => {
  assert.equal(parseTranscriptInput(sampleNtuHtml).source, "ntu_html");
  assert.equal(parseTranscriptInput("Môn A\t3\t8.0").source, "tabular_text");
});

// 2. Wrapped v3 badges & story (including v2 backward compatibility with missing optional fields)
const sampleWrapped = {
  year: 2026,
  memberName: "Thành viên Mẫu",
  me: {
    journey: { joinedOn: "2024-09-01", daysInHouse: 840, currentRoom: "Phòng 2" },
    mass: { checkedIn: 32, approved: 30, withPhoto: 10, longestStreak: 6, liturgyRoles: 4, topChurch: "Nhà thờ Núi", topChurchCount: 20 },
    attendance: { present: 18, late: 2, excused: 1, absent: 0, total: 21, ratePct: 95.2, punctualPct: 90 },
    duty: { weeks: 5, reviewed: 5, avgScore: 9.2, bestScore: 10, redoCount: 0, bestPartner: { name: "Bạn A", weeks: 3 } },
    finance: { duesCount: 12, duesDueVnd: 1200000, duesPaidVnd: 1200000, duesOwedVnd: 0, paidOnTimeCount: 12, paidLateCount: 0, donationsCount: 1, donationsTotalVnd: 200000 },
    academic: { semestersCount: 2, gpa4: 3.65, gpa10: 8.7, rankLabel: "Xuất sắc", creditsPassed: 34, failedCourses: 0, hasScholarship: true, gpaTrend: 0.25 },
    conduct: { leaveTotal: 3, lateReturnCount: 2, overnightCount: 1, doorBuddy: { name: "Bạn B", count: 2 }, doorHelpedCount: 3, extensionsCount: 1, disciplineCount: 0, meritPoints: 25 },
    spiritCommunity: {
      spiritualLogs: 40,
      rosaryDecades: 25,
      prayersCreated: 3,
      prayersAmened: 15,
      photosUploaded: 12,
      videosUploaded: 2,
      forumPosts: 4,
      forumComments: 18,
      forumReactionsReceived: 30,
      pollVotes: 5,
      wishesSent: 8,
      wishesReceived: 7,
      quizAttempts: 3,
      quizBestPct: 100,
      secretSantaRounds: 1,
      secretSantaMessages: 6,
      huntClaims: 4,
      maintenanceCount: 2,
      eventTripsCount: 2,
      currentStatus: null,
      topPhotos: [],
      mostActiveMonth: 10,
    },
    monthlyActivity: Array.from({ length: 12 }, (_, i) => ({ month: i + 1, count: i === 9 ? 15 : 4 })),
  },
  comparison: {
    activeMembersCount: 14,
    massAvg: 20,
    massPercentile: 90,
    attendanceAvgPct: 82,
    attendanceDeltaPct: 13.2,
    dutyAvgScore: 8.1,
    dutyDelta: 1.1,
    duesOnTimeAvgPct: 80,
    myDuesOnTimePct: 100,
    gpa4Avg: 3.1,
    gpa4Delta: 0.55,
    spiritualAvg: 15,
  },
  community: {
    activeMembers: 14,
    newMembers: 3,
    alumniCount: 20,
    finance: { totalInVnd: 20000000, totalOutVnd: 16000000, netVnd: 4000000, duesCollectedVnd: 15000000, donationsVnd: 5000000, donationsCount: 6, topExpenseCategories: [], monthlyFlow: [] },
    massCheckins: 280,
    liturgyAssignments: 40,
    prayerIntentions: 30,
    prayerAmens: 150,
    spiritualLogs: 200,
    rosaryDecades: 120,
    eventsCompleted: 18,
    eventAttendances: 220,
    avgAttendanceRatePct: 84,
    dutyWeeks: 40,
    dutyAvgScore: 8.2,
    busiestMonth: 10,
    academicRecordsCount: 24,
    avgGpa4: 3.15,
    scholarshipCount: 5,
    albumsCount: 6,
    photosCount: 180,
    videosCount: 8,
    topPhotos: [],
    topAlbum: { id: "a1", title: "Lễ Bổn Mạng", likesCount: 42, photosCount: 35 },
    articlesPublished: 10,
    forumPosts: 25,
    forumComments: 90,
    pollVotes: 70,
    celebrationWishes: 55,
    quizAttempts: 30,
    secretSantaRounds: 1,
    secretSantaMessages: 40,
    eventTripsCount: 3,
    maintenanceResolved: 12,
    huntClaims: 25,
    doorHelpedTotal: 14,
    dogsInteractions: 300,
    topLocalPlace: { name: "Quán Phở Đầu Ngõ", category: "food", helpfulCount: 9 },
  },
};

test("Wrapped v3 builds personal & community badges and stories", () => {
  const pb = buildPersonalBadges(sampleWrapped);
  assert.ok(pb.length >= 6 && pb.length <= 8);
  assert.ok(pb.some((b) => b.id === "veteran"));
  assert.ok(pb.some((b) => b.id === "mass_streak"));
  assert.ok(pb.some((b) => b.id === "scholarship"));

  const cb = buildCommunityBadges(sampleWrapped);
  assert.ok(cb.length >= 6);

  const ps = buildPersonalStory(sampleWrapped);
  assert.equal(ps.persona.title, "Học bá Lưu Xá");
  assert.ok(ps.massCopy.includes("Chuỗi dài nhất: 6 ngày"));
  assert.ok(ps.dutyCopy.includes("Bạn A"));

  const cs = buildCommunityStory(sampleWrapped);
  assert.ok(cs.highlights.some((h) => h.includes("Quán Phở Đầu Ngõ")));
});

test("Wrapped v3 story handles legacy v2 payload (missing optional v3 fields)", () => {
  const legacy = structuredClone(sampleWrapped);
  delete legacy.me.journey;
  delete legacy.me.monthlyActivity;
  delete legacy.me.mass.longestStreak;
  delete legacy.me.duty.bestPartner;
  delete legacy.me.conduct.doorBuddy;
  delete legacy.community.topLocalPlace;
  const pb = buildPersonalBadges(legacy);
  const cs = buildCommunityStory(legacy);
  assert.ok(pb.length > 0);
  assert.ok(cs.highlights.length > 0);
});

console.log(`\nALL ${passed} TESTS PASSED!`);
