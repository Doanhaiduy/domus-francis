// Mạng lưới cựu thành viên & Cố vấn nghề nghiệp — DTO dùng chung client/server.

export interface AlumniDto {
  id: string;
  name: string;
  fullName: string;
  status: "alumni" | "left";
  avatarUrl?: string;
  /** Ngày rời nhà / ra trường (YYYY-MM-DD) */
  leftOn: string | null;
  leftReason: string | null;
  joinedOn: string;
  university: string | null;
  major: string | null;
  phone: string;
  email: string | null;
  graduationYear: number | null;
  occupation: string | null;
  workplace: string | null;
  city: string | null;
  /** Đã đồng ý chia sẻ thông tin trong cộng đoàn / còn giữ liên lạc */
  keepsContact: boolean;
  note: string | null;
  /** Mạng lưới cố vấn */
  willingToMentor: boolean;
  mentorTopics: string | null;
  cvReviewAvailable: boolean;
  contactLink: string | null;
  /** Người xem sửa được hồ sơ cựu này (người quản lý hoặc chính chủ) */
  canEdit: boolean;
}

export interface AlumniListDto {
  items: AlumniDto[];
  canManage: boolean;
}

export interface AlumniInput {
  graduationYear: number | null;
  occupation: string | null;
  workplace: string | null;
  city: string | null;
  keepsContact: boolean;
  note: string | null;
  willingToMentor?: boolean;
  mentorTopics?: string | null;
  cvReviewAvailable?: boolean;
  contactLink?: string | null;
}

export const OPPORTUNITY_KINDS = ["internship", "job", "scholarship", "mentorship"] as const;
export type AlumniOpportunityKind = (typeof OPPORTUNITY_KINDS)[number];

export const OPPORTUNITY_KIND_LABEL: Record<AlumniOpportunityKind, string> = {
  internship: "Thực tập",
  job: "Việc làm",
  scholarship: "Học bổng",
  mentorship: "Cố vấn / Chia sẻ",
};

export interface AlumniOpportunityDto {
  id: string;
  postedByMemberId: string;
  postedByName: string;
  kind: AlumniOpportunityKind;
  title: string;
  company: string | null;
  location: string | null;
  majorTags: string | null;
  description: string;
  applyUrl: string | null;
  expiresOn: string | null;
  isClosed: boolean;
  canEdit: boolean;
  createdAt: string;
}

export interface AlumniOpportunityInput {
  kind: AlumniOpportunityKind;
  title: string;
  company?: string | null;
  location?: string | null;
  majorTags?: string | null;
  description: string;
  applyUrl?: string | null;
  expiresOn?: string | null;
  isClosed?: boolean;
}
