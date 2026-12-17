export interface TourBoardAbsence {
  memberId: string;
  name: string;
  startsOn: string;
  endsOn: string;
  dateRange: string;
}

export interface TourMemberQrItem {
  memberId: string;
  displayName: string;
  fullName: string;
  roomCode: string | null;
  bankBin: string | null;
  bankName: string;
  accountNo: string;
  accountName: string;
  qrFileId: string | null;
  note: string | null;
}

export interface TourBoardData {
  isAuthenticatedData: boolean;
  houseHead: string;
  members: string[];
  dutyWeekStart: string | null;
  dutyMembers: string[];
  absences: TourBoardAbsence[];
  memberQrs: TourMemberQrItem[];
}

export const DEFAULT_PUBLIC_BOARD_DATA: TourBoardData = {
  isAuthenticatedData: false,
  houseHead: "Nội bộ cộng đoàn",
  members: ["Đăng nhập để xem danh sách thành viên hiện tại"],
  dutyWeekStart: null,
  dutyMembers: ["Cập nhật theo tuần trực"],
  absences: [],
  memberQrs: [],
};
