import type { WrappedDto } from "./types/community-fun";

export interface WrappedPersona {
  emoji: string;
  title: string;
  tagline: string;
  color: string;
}

export interface WrappedStoryResult {
  persona: WrappedPersona;
  massCopy: string;
  attendanceCopy: string;
  dutyCopy: string;
  financeCopy: string;
  academicCopy: string;
  spiritCopy: string;
  highlights: string[];
  nudges: string[];
}

export interface CommunityStoryResult {
  headline: string;
  financeCopy: string;
  faithCopy: string;
  communityCopy: string;
  academicCopy: string;
  highlights: string[];
}

export const fmtVnd = (n: number) => `${Math.round(n || 0).toLocaleString("vi-VN")}đ`;

export function buildPersonalStory(d: WrappedDto): WrappedStoryResult {
  const { me, comparison: c } = d;

  // Chọn "Danh hiệu năm" dựa trên điểm mạnh thật sự nổi bật trong CSDL
  let persona: WrappedPersona = {
    emoji: "🕊️",
    title: "Người bạn đồng hành âm thầm",
    tagline: "Hiện diện giản dị, giữ bình an và sẻ chia trong mái nhà Phanxicô.",
    color: "#5f3add",
  };

  if (me.academic.hasScholarship || (me.academic.gpa4 !== null && me.academic.gpa4 >= 3.6)) {
    persona = {
      emoji: "🏆",
      title: "Học bá Lưu Xá",
      tagline: "Vừa chăm lo sinh hoạt cộng đoàn, vừa giữ phong độ bảng điểm cực đỉnh.",
      color: "#d97706",
    };
  } else if (me.finance.donationsTotalVnd > 0 && me.finance.paidLateCount === 0 && me.finance.duesCount > 0) {
    persona = {
      emoji: "💛",
      title: "Tấm lòng vàng của nhà",
      tagline: "Quỹ đóng gọn gàng đúng hẹn, còn sẵn sàng sẻ chia thêm cho anh em.",
      color: "#ca8a04",
    };
  } else if (me.mass.checkedIn >= 30 || (c.massPercentile !== null && c.massPercentile >= 80 && me.mass.checkedIn > 0)) {
    persona = {
      emoji: "⛪",
      title: "Cây nến bền bỉ trên cung thánh",
      tagline: "Chúa Nhật và lễ trọng đều thấy dấu chân bạn nơi nhà thờ.",
      color: "#2563eb",
    };
  } else if (me.duty.avgScore !== null && me.duty.avgScore >= 8.5 && me.duty.weeks >= 2) {
    persona = {
      emoji: "✨",
      title: "Chiến thần trực nhật",
      tagline: "Tới lượt bạn cầm chổi là sân nhà sạch bóng không tì vết.",
      color: "#059669",
    };
  } else if (me.attendance.ratePct !== null && me.attendance.ratePct >= 90 && me.attendance.total >= 3) {
    persona = {
      emoji: "🔥",
      title: "Trụ cột đúng giờ của cộng đoàn",
      tagline: "Sự kiện lớn nhỏ hiếm khi vắng mặt — anh em thấy bạn là yên tâm!",
      color: "#ea580c",
    };
  } else if (me.spiritCommunity.photosUploaded >= 5 || me.spiritCommunity.wishesSent >= 5) {
    persona = {
      emoji: "📸",
      title: "Người giữ lửa kỷ niệm",
      tagline: "Nhờ bạn mà những khoảnh khắc và lời chúc trong nhà luôn ấm áp.",
      color: "#db2777",
    };
  }

  // Lời dẫn từng mảng (tự nhiên, có so sánh ẩn danh với CSDL)
  const massParts: string[] = [];
  if (me.mass.checkedIn === 0) {
    massParts.push("Năm nay bạn chưa ghi nhận lượt check-in đi lễ nào trên hệ thống — năm tới nhớ check-in ngay sau lễ nhé!");
  } else {
    massParts.push(`Bạn đã check-in ${me.mass.checkedIn} Thánh lễ trong năm ${d.year}.`);
    if (me.mass.topChurch) massParts.push(`Ngôi nhà thờ gắn bó nhất: ${me.mass.topChurch} (${me.mass.topChurchCount} lần).`);
    if (c.massAvg !== null) {
      const diff = Math.round((me.mass.checkedIn - c.massAvg) * 10) / 10;
      massParts.push(
        diff >= 0
          ? `Cao hơn trung bình cả nhà (+${diff} lễ${c.massPercentile !== null ? `, thuộc top ${Math.max(1, 100 - c.massPercentile)}% chăm đi lễ` : ""}).`
          : `Trung bình cả nhà là ${c.massAvg} lễ — chỉ cần thêm vài Chúa Nhật nữa là bắt kịp nhịp chung!`
      );
    }
  }

  let attendanceCopy = "Chưa có buổi sinh hoạt hoàn tất nào ghi nhận điểm danh của bạn.";
  if (me.attendance.total > 0) {
    attendanceCopy = `Tỷ lệ có mặt đạt ${me.attendance.ratePct ?? 0}% (${me.attendance.present} đúng giờ, ${me.attendance.late} đi muộn, ${me.attendance.excused} có phép, ${me.attendance.absent} vắng).`;
    if (c.attendanceDeltaPct !== null) {
      attendanceCopy +=
        c.attendanceDeltaPct >= 0
          ? ` Bạn cao hơn mặt bằng nhà +${c.attendanceDeltaPct}% — rất đáng khen!`
          : ` Mặt bằng chung là ${c.attendanceAvgPct}% (bạn lệch ${c.attendanceDeltaPct}%).`;
    }
  }

  let dutyCopy = "Năm nay bạn chưa được xếp ca trực sân nhà nào.";
  if (me.duty.weeks > 0) {
    dutyCopy = `Bạn đã góp sức ${me.duty.weeks} tuần trực vệ sinh`;
    if (me.duty.avgScore !== null) {
      dutyCopy += `, điểm trung bình ${me.duty.avgScore}/10 (cao nhất ${me.duty.bestScore ?? me.duty.avgScore}/10).`;
      if (c.dutyDelta !== null) {
        dutyCopy += c.dutyDelta >= 0 ? ` Vượt trung bình cả nhà +${c.dutyDelta} điểm!` : ` Trung bình cả nhà là ${c.dutyAvgScore}/10.`;
      }
    } else {
      dutyCopy += ".";
    }
    if (me.duty.redoCount === 0 && me.duty.reviewed > 0) dutyCopy += " Không phải trực lại lần nào — quá gọn!";
    else if (me.duty.redoCount > 0) dutyCopy += ` Có ${me.duty.redoCount} lần được nhắc trực lại để giữ nhà sạch hơn.`;
  }

  let financeCopy = "Năm nay chưa có khoản quỹ sinh hoạt nào đến hạn của bạn.";
  if (me.finance.duesCount > 0 || me.finance.donationsTotalVnd > 0) {
    const bits: string[] = [];
    if (me.finance.duesCount > 0) {
      bits.push(`Đã đóng ${fmtVnd(me.finance.duesPaidVnd)} / ${fmtVnd(me.finance.duesDueVnd)} quỹ sinh hoạt.`);
      if (me.finance.paidLateCount === 0 && me.finance.duesOwedVnd === 0) {
        bits.push("Đóng đủ 100% và đúng hạn — Thủ quỹ rất thích điều này!");
      } else if (me.finance.paidLateCount > 0) {
        bits.push(`Có ${me.finance.paidOnTimeCount} kỳ đúng hạn và ${me.finance.paidLateCount} kỳ trễ hạn.`);
      }
      if (me.finance.duesOwedVnd > 0) bits.push(`Hiện còn ${fmtVnd(me.finance.duesOwedVnd)} cần hoàn tất.`);
      if (c.duesOnTimeAvgPct !== null && c.myDuesOnTimePct !== null) {
        bits.push(`Tỷ lệ đúng hạn của bạn: ${c.myDuesOnTimePct}% (trung bình nhà ${c.duesOnTimeAvgPct}%).`);
      }
    }
    if (me.finance.donationsTotalVnd > 0) {
      bits.push(`Cảm ơn tấm lòng ủng hộ thêm ${fmtVnd(me.finance.donationsTotalVnd)} (${me.finance.donationsCount} lượt) cho cộng đoàn!`);
    }
    financeCopy = bits.join(" ");
  }

  let academicCopy = "Chưa có bảng điểm nào được ghi nhận trong năm nay — nhớ cập nhật ở mục Học tập để theo dõi tiến độ nhé!";
  if (me.academic.semestersCount > 0 && me.academic.gpa4 !== null) {
    academicCopy = `Điểm trung bình ${me.academic.gpa4.toFixed(2)}/4 (${me.academic.gpa10?.toFixed(2) ?? "—"}/10), đạt ${me.academic.creditsPassed} tín chỉ`;
    if (me.academic.rankLabel) academicCopy += ` — xếp loại ${me.academic.rankLabel}`;
    academicCopy += ".";
    if (me.academic.gpaTrend !== null && me.academic.gpaTrend !== 0) {
      academicCopy += me.academic.gpaTrend > 0 ? ` Phong độ đi lên +${me.academic.gpaTrend.toFixed(2)} so với đầu năm!` : ` Giảm nhẹ ${me.academic.gpaTrend.toFixed(2)} so với đầu năm.`;
    }
    if (me.academic.hasScholarship) academicCopy += " Chúc mừng bạn đã đạt học bổng!";
    if (c.gpa4Delta !== null && c.gpa4Avg !== null) {
      academicCopy += c.gpa4Delta >= 0 ? ` Cao hơn trung bình nhà (+${c.gpa4Delta.toFixed(2)}).` : ` Mặt bằng cả nhà là ${c.gpa4Avg.toFixed(2)}/4.`;
    }
  }

  const sp = me.spiritCommunity;
  const spiritBits: string[] = [];
  if (sp.spiritualLogs > 0) spiritBits.push(`${sp.spiritualLogs} ngày ghi nhật ký Hái Lộc / Mân Côi / Xét mình`);
  if (sp.rosaryDecades > 0) spiritBits.push(`${sp.rosaryDecades} chục kinh Mân Côi`);
  if (sp.photosUploaded > 0) spiritBits.push(`${sp.photosUploaded} tấm ảnh khoảnh khắc`);
  if (sp.forumPosts > 0) spiritBits.push(`${sp.forumPosts} bài diễn đàn`);
  if (sp.wishesSent > 0 || sp.wishesReceived > 0) spiritBits.push(`gửi ${sp.wishesSent} / nhận ${sp.wishesReceived} lời chúc`);
  if (sp.quizAttempts > 0) spiritBits.push(`${sp.quizAttempts} lượt đố vui${sp.quizBestPct !== null ? ` (cao nhất ${sp.quizBestPct}%)` : ""}`);
  const spiritCopy = spiritBits.length
    ? `Bạn đã đóng góp: ${spiritBits.join(" · ")}.${sp.mostActiveMonth ? ` Tháng năng nổ nhất của bạn là tháng ${sp.mostActiveMonth}.` : ""}`
    : "Chưa có nhiều hoạt động cộng đoàn được ghi nhận — năm mới thử tham gia Hái Lộc, Đố vui hay đăng vài bức ảnh nhé!";

  const highlights: string[] = [];
  const nudges: string[] = [];

  if (me.mass.checkedIn >= (c.massAvg ?? 1) && me.mass.checkedIn > 0) highlights.push(`Đi lễ đều đặn (${me.mass.checkedIn} lần).`);
  if (me.attendance.ratePct !== null && me.attendance.ratePct >= 85) highlights.push(`Chuyên cần sự kiện ${me.attendance.ratePct}%.`);
  if (me.duty.avgScore !== null && me.duty.avgScore >= 8) highlights.push(`Điểm trực nhật ấn tượng (${me.duty.avgScore}/10).`);
  if (me.finance.duesCount > 0 && me.finance.paidLateCount === 0 && me.finance.duesOwedVnd === 0) highlights.push("Đóng quỹ đúng hạn 100%.");
  if (me.finance.donationsTotalVnd > 0) highlights.push(`Ủng hộ cộng đoàn ${fmtVnd(me.finance.donationsTotalVnd)}.`);
  if (me.academic.hasScholarship) highlights.push("Đạt học bổng trong năm.");
  if (me.conduct.meritPoints > 0) highlights.push(`Tích lũy +${me.conduct.meritPoints} điểm thi đua.`);
  if (me.conduct.disciplineCount === 0 && me.attendance.total > 0) highlights.push("Giữ kỷ luật rất tốt, không có vi phạm.");
  if (!highlights.length) highlights.push("Đã đồng hành cùng mái nhà Lưu Xá Phanxicô suốt một năm!");

  if (me.mass.checkedIn === 0 || (c.massAvg !== null && me.mass.checkedIn < c.massAvg)) nudges.push("Nhớ bấm check-in đi lễ ngay sau Thánh lễ Chúa Nhật (giờ không còn bắt buộc ảnh).");
  if (me.attendance.absent > 2) nudges.push("Khi có việc bận trùng giờ sinh hoạt, nhớ gửi đơn xin phép trước nhé.");
  if (me.finance.paidLateCount > 0 || me.finance.duesOwedVnd > 0) nudges.push("Bật thông báo nhắc quỹ để không bị trễ hạn đóng quỹ năm tới.");
  if (me.academic.failedCourses > 0) nudges.push("Cân nhắc đăng ký kèm phụ đạo sớm ở mục Học tập nếu cần hỗ trợ môn khó.");
  if (sp.spiritualLogs === 0) nudges.push("Thử ghé mục Phụng vụ → Hái Lộc Lời Chúa để giữ thói quen cầu nguyện mỗi ngày.");
  if (!nudges.length) nudges.push("Tiếp tục phát huy tinh thần Phanxicô — bình an, kỷ luật và vui tươi!");

  return {
    persona,
    massCopy: massParts.join(" "),
    attendanceCopy,
    dutyCopy,
    financeCopy,
    academicCopy,
    spiritCopy,
    highlights: highlights.slice(0, 5),
    nudges: nudges.slice(0, 3),
  };
}

export function buildCommunityStory(d: WrappedDto): CommunityStoryResult {
  const { community: cm } = d;
  const f = cm.finance;
  const netLabel = f.netVnd >= 0 ? `thặng dư ${fmtVnd(f.netVnd)}` : `thâm hụt ${fmtVnd(Math.abs(f.netVnd))}`;
  return {
    headline: `Một năm ${d.year} rộn ràng với ${cm.activeMembers} anh em dưới mái nhà chung${cm.newMembers > 0 ? ` và ${cm.newMembers} tân thành viên` : ""}.`,
    financeCopy: `Quỹ nhà thu ${fmtVnd(f.totalInVnd)} (trong đó thu quỹ ${fmtVnd(f.duesCollectedVnd)}, ủng hộ ${fmtVnd(f.donationsVnd)}) và chi ${fmtVnd(f.totalOutVnd)} — ${netLabel}. Toàn bộ tính trên quỹ chung, không gộp quỹ sự kiện riêng.`,
    faithCopy: `Cả nhà đã có ${cm.massCheckins.toLocaleString("vi-VN")} lượt check-in Thánh lễ, dâng ${cm.prayerIntentions} ý cầu nguyện với ${cm.prayerAmens.toLocaleString("vi-VN")} lượt hiệp thông và ${cm.rosaryDecades.toLocaleString("vi-VN")} chục kinh Mân Côi.`,
    communityCopy: `${cm.eventsCompleted} sự kiện hoàn tất (${cm.eventAttendances.toLocaleString("vi-VN")} lượt tham gia${cm.avgAttendanceRatePct !== null ? `, chuyên cần TB ${cm.avgAttendanceRatePct}%` : ""}), ${cm.dutyWeeks} tuần trực vệ sinh${cm.dutyAvgScore !== null ? ` (TB ${cm.dutyAvgScore}/10)` : ""}${cm.busiestMonth ? `. Tháng sôi nổi nhất: tháng ${cm.busiestMonth}` : ""}.`,
    academicCopy:
      cm.academicRecordsCount > 0
        ? `${cm.academicRecordsCount} bảng điểm được ghi nhận${cm.avgGpa4 !== null ? `, GPA trung bình toàn nhà ${cm.avgGpa4.toFixed(2)}/4` : ""}${cm.scholarshipCount > 0 ? ` và ${cm.scholarshipCount} lượt đạt học bổng` : ""}.`
        : "Chưa có nhiều bảng điểm được nộp trong năm — khuyến khích anh em cập nhật định kỳ!",
    highlights: [
      `${cm.photosCount.toLocaleString("vi-VN")} ảnh trong ${cm.albumsCount} album cộng đoàn.`,
      `${cm.articlesPublished} bài viết & ${cm.forumPosts} chủ đề diễn đàn.`,
      `${cm.celebrationWishes} lời chúc sinh nhật / Bổn mạng.`,
      `${cm.quizAttempts} lượt đố vui & ${cm.dogsInteractions.toLocaleString("vi-VN")} lượt cưng a Bính / a Long.`,
    ],
  };
}
