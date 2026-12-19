// DTO dùng chung cho Góc Sinh Hoạt (/goc-vui): Thiên Thần Hộ Mệnh, Đố vui cuối tuần, Lưu Xá Wrapped.

export type SecretSantaStatus = "signup" | "matched" | "revealed" | "closed";

export interface SecretSantaRoundDto {
  id: string;
  title: string;
  seasonLabel: string | null;
  description: string | null;
  budgetHint: string | null;
  status: SecretSantaStatus;
  revealAt: string | null;
  participantsCount: number;
  joined: boolean;
  createdAt: string;
}

export interface SecretSantaPersonDto {
  memberId: string;
  displayName: string;
  fullName: string;
  avatarUrl?: string;
  wishlist?: string | null;
}

export interface SecretSantaMessageDto {
  id: string;
  direction: "angel_to_child" | "child_to_angel";
  isFromMe: boolean;
  content: string;
  createdAt: string;
}

export interface SecretSantaStateDto {
  round: Omit<SecretSantaRoundDto, "participantsCount" | "joined">;
  joined: boolean;
  myWishlist: string | null;
  participants: SecretSantaPersonDto[];
  myTarget: SecretSantaPersonDto | null;
  myAngel: SecretSantaPersonDto | null;
  reveals: { angelId: string; angelName: string; childId: string; childName: string }[];
  messages: SecretSantaMessageDto[];
  canManage: boolean;
}

export const QUIZ_CATEGORIES = ["bible", "catechism", "dorm", "saint", "mixed"] as const;
export type QuizCategory = (typeof QUIZ_CATEGORIES)[number];

export const QUIZ_CATEGORY_LABEL: Record<QuizCategory, string> = {
  bible: "Kinh Thánh",
  catechism: "Giáo lý",
  dorm: "Hiểu về Lưu Xá",
  saint: "Các Thánh & Phanxicô",
  mixed: "Tổng hợp",
};

export interface QuizSummaryDto {
  id: string;
  title: string;
  category: QuizCategory;
  description: string | null;
  timeLimitSec: number;
  status: "draft" | "open" | "closed";
  questionCount: number;
  attemptCount: number;
  myScore: number | null;
  createdAt: string;
}

export interface QuizQuestionDto {
  id: string;
  sortOrder: number;
  question: string;
  options: string[];
  correctIndex: number | null;
  explanation: string | null;
}

export interface QuizDetailDto {
  quiz: Omit<QuizSummaryDto, "questionCount" | "attemptCount" | "myScore">;
  questions: QuizQuestionDto[];
  myAttempt: {
    score: number;
    total: number;
    durationSec: number;
    answers: Record<string, number>;
    submittedAt: string;
  } | null;
  leaderboard: {
    memberId: string;
    displayName: string;
    score: number;
    total: number;
    durationSec: number;
    submittedAt: string;
  }[];
  canManage: boolean;
}

export interface WrappedConfigDto {
  enabled: boolean;
  year: number;
  message: string;
  notifiedThisYear: boolean;
  canManage: boolean;
}

export interface WrappedPhotoDto {
  fileId: string;
  caption: string | null;
  albumTitle: string;
  likesCount: number;
}

export interface WrappedBadgeDto {
  id: string;
  emoji: string;
  title: string;
  desc: string;
  color: string;
}

export interface WrappedDto {
  year: number;
  memberName: string;
  me: {
    journey?: {
      joinedOn: string | null;
      daysInHouse: number | null;
      currentRoom: string | null;
    };
    mass: {
      checkedIn: number;
      approved: number;
      withPhoto: number;
      longestStreak?: number;
      liturgyRoles?: number;
      topChurch: string | null;
      topChurchCount: number;
    };
    attendance: {
      present: number;
      late: number;
      excused: number;
      absent: number;
      total: number;
      ratePct: number | null;
      punctualPct: number | null;
    };
    duty: {
      weeks: number;
      reviewed: number;
      avgScore: number | null;
      bestScore: number | null;
      redoCount: number;
      bestPartner?: { name: string; weeks: number } | null;
    };
    finance: {
      duesCount: number;
      duesDueVnd: number;
      duesPaidVnd: number;
      duesOwedVnd: number;
      paidOnTimeCount: number;
      paidLateCount: number;
      donationsCount: number;
      donationsTotalVnd: number;
    };
    academic: {
      semestersCount: number;
      gpa4: number | null;
      gpa10: number | null;
      rankLabel: string | null;
      creditsPassed: number;
      failedCourses: number;
      hasScholarship: boolean;
      gpaTrend: number | null;
    };
    conduct: {
      leaveTotal: number;
      lateReturnCount: number;
      overnightCount: number;
      doorBuddy?: { name: string; count: number } | null;
      doorHelpedCount?: number;
      extensionsCount?: number;
      disciplineCount: number;
      meritPoints: number;
    };
    spiritCommunity: {
      spiritualLogs: number;
      rosaryDecades: number;
      prayersCreated: number;
      prayersAmened?: number;
      photosUploaded: number;
      videosUploaded?: number;
      forumPosts: number;
      forumComments?: number;
      forumReactionsReceived?: number;
      pollVotes?: number;
      wishesSent: number;
      wishesReceived: number;
      quizAttempts: number;
      quizBestPct: number | null;
      secretSantaRounds?: number;
      secretSantaMessages?: number;
      huntClaims?: number;
      maintenanceCount?: number;
      eventTripsCount?: number;
      currentStatus?: { emoji: string; message: string; preset: string } | null;
      topPhotos?: WrappedPhotoDto[];
      mostActiveMonth: number | null;
    };
    monthlyActivity?: { month: number; count: number }[];
  };
  comparison: {
    activeMembersCount: number;
    massAvg: number | null;
    massPercentile: number | null;
    attendanceAvgPct: number | null;
    attendanceDeltaPct: number | null;
    dutyAvgScore: number | null;
    dutyDelta: number | null;
    duesOnTimeAvgPct: number | null;
    myDuesOnTimePct: number | null;
    gpa4Avg: number | null;
    gpa4Delta: number | null;
    spiritualAvg: number | null;
  };
  community: {
    activeMembers: number;
    newMembers: number;
    alumniCount: number;
    finance: {
      totalInVnd: number;
      totalOutVnd: number;
      netVnd: number;
      duesCollectedVnd: number;
      donationsVnd: number;
      donationsCount: number;
      topExpenseCategories: { name: string; totalVnd: number; count: number }[];
      monthlyFlow: { month: number; inVnd: number; outVnd: number }[];
    };
    massCheckins: number;
    liturgyAssignments?: number;
    prayerIntentions: number;
    prayerAmens: number;
    spiritualLogs: number;
    rosaryDecades: number;
    eventsCompleted: number;
    eventAttendances: number;
    avgAttendanceRatePct: number | null;
    dutyWeeks: number;
    dutyAvgScore: number | null;
    busiestMonth: number | null;
    academicRecordsCount: number;
    avgGpa4: number | null;
    scholarshipCount: number;
    albumsCount: number;
    photosCount: number;
    videosCount?: number;
    topPhotos?: WrappedPhotoDto[];
    topAlbum: { id: string; title: string; likesCount: number; photosCount: number } | null;
    articlesPublished: number;
    forumPosts: number;
    forumComments?: number;
    pollVotes?: number;
    celebrationWishes: number;
    quizAttempts: number;
    secretSantaRounds?: number;
    secretSantaMessages?: number;
    eventTripsCount?: number;
    maintenanceResolved?: number;
    huntClaims?: number;
    doorHelpedTotal?: number;
    dogsInteractions: number;
    topLocalPlace?: { name: string; category: string; helpfulCount: number } | null;
  };
}
