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

export interface WrappedDto {
  year: number;
  memberName: string;
  community: {
    mealsServed: number;
    massCheckins: number;
    eventAttendances: number;
    albumsCount: number;
    photosCount: number;
    topAlbum: { id: string; title: string; likesCount: number; photosCount: number } | null;
    prayerIntentions: number;
    prayerAmens: number;
    dutyWeeks: number;
    celebrationWishes: number;
    quizAttempts: number;
  };
  me: {
    mealsRegistered: number;
    massCheckins: number;
    eventAttendances: number;
    dutyWeeks: number;
    wishesSent: number;
    spiritualLogs: number;
    quizAttempts: number;
  };
}
