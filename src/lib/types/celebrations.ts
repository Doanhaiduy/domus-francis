export type CelebrationOccasion = "birthday" | "patron_feast";

export interface CelebrationWishDto {
  id: string;
  targetMemberId: string;
  authorMemberId: string;
  authorName: string;
  authorAvatarUrl?: string;
  occasion: CelebrationOccasion;
  occasionYear: number;
  message: string;
  sticker: string;
  createdAt: string;
  isMine: boolean;
}

export interface CelebrationItemDto {
  key: string;
  memberId: string;
  displayName: string;
  fullName: string;
  avatarUrl?: string;
  occasion: CelebrationOccasion;
  occasionYear: number;
  mmdd: string;
  dateIso: string;
  daysUntil: number; // 0 = hôm nay, < 0 = vừa qua vài ngày, > 0 = sắp tới
  holyName: string | null;
  feastTitle: string | null;
  wishes: CelebrationWishDto[];
  myWishId: string | null;
}

export interface CelebrationsOverviewDto {
  todayIso: string;
  meId: string | null;
  items: CelebrationItemDto[];
}
