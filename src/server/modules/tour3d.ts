import "server-only";
import type { Tx } from "../db";
import { forbidden } from "../errors";
import type { TourBoardAbsence, TourBoardData, TourGalleryPhoto, TourMemberQrItem, TourRoomInfo } from "@/components/tour3d/boardData";

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

export async function getTour3dBoard(tx: Tx): Promise<TourBoardData> {
  const j = (await tx.query<{ j: Row | null }>("SELECT app.fn_tour_3d_board() AS j")).rows[0]?.j;
  if (!j) throw forbidden("Bạn cần đăng nhập và có quyền xem danh bạ thành viên.");

  const rawAbsences = Array.isArray(j.absences) ? (j.absences as Row[]) : [];
  const absences: TourBoardAbsence[] = rawAbsences
    .map((a) => {
      const startsOn = String(a.startsOn ?? "").trim();
      const endsOn = String(a.endsOn ?? "").trim();
      const dateRange = startsOn && endsOn ? (startsOn === endsOn ? startsOn : `${startsOn} - ${endsOn}`) : startsOn || endsOn;
      return {
        memberId: String(a.memberId ?? ""),
        name: String(a.name ?? "").trim(),
        startsOn,
        endsOn,
        dateRange,
      };
    })
    .filter((a) => a.name);

  const rawQrs = Array.isArray(j.memberQrs) ? (j.memberQrs as Row[]) : [];
  const memberQrs: TourMemberQrItem[] = rawQrs.map((q) => ({
    memberId: String(q.memberId ?? ""),
    displayName: String(q.displayName ?? q.fullName ?? "").trim(),
    fullName: String(q.fullName ?? q.displayName ?? "").trim(),
    roomCode: q.roomCode ? String(q.roomCode) : null,
    bankBin: q.bankBin ? String(q.bankBin) : null,
    bankName: String(q.bankName ?? ""),
    accountNo: String(q.accountNo ?? ""),
    accountName: String(q.accountName ?? ""),
    qrFileId: q.qrFileId ? String(q.qrFileId) : null,
    note: q.note ? String(q.note) : null,
  }));

  const rawRooms = Array.isArray(j.rooms) ? (j.rooms as Row[]) : [];
  const rooms: TourRoomInfo[] = rawRooms.map((r) => ({
    roomCode: String(r.roomCode ?? "").trim(),
    roomName: String(r.roomName ?? "").trim(),
    capacity: Number(r.capacity) || 0,
    members: (Array.isArray(r.members) ? (r.members as Row[]) : []).map((m) => ({
      memberId: String(m.memberId ?? ""),
      displayName: String(m.displayName ?? m.fullName ?? "").trim(),
      fullName: String(m.fullName ?? m.displayName ?? "").trim(),
      status: String(m.status ?? "active"),
      dailyStatus:
        m.dailyStatus && typeof m.dailyStatus === "object"
          ? {
              preset: String(m.dailyStatus.preset ?? "custom"),
              emoji: String(m.dailyStatus.emoji ?? "✨"),
              message: String(m.dailyStatus.message ?? ""),
            }
          : null,
    })),
  }));

  const rawPhotos = Array.isArray(j.galleryPhotos) ? (j.galleryPhotos as Row[]) : [];
  const galleryPhotos: TourGalleryPhoto[] = rawPhotos
    .filter((p) => p.fileId)
    .map((p) => ({
      photoId: String(p.photoId ?? ""),
      fileId: String(p.fileId ?? ""),
      caption: p.caption ? String(p.caption) : null,
      albumId: String(p.albumId ?? ""),
      albumTitle: String(p.albumTitle ?? "Khoảnh khắc"),
    }));

  return {
    isAuthenticatedData: true,
    houseHead: String(j.houseHead ?? "").trim(),
    members: Array.isArray(j.members) ? j.members.map((x) => String(x).trim()).filter(Boolean) : [],
    dutyWeekStart: j.dutyWeekStart ? String(j.dutyWeekStart) : null,
    dutyMembers: Array.isArray(j.dutyMembers) ? j.dutyMembers.map((x) => String(x).trim()).filter(Boolean) : [],
    absences,
    memberQrs,
    rooms,
    galleryPhotos,
  };
}
