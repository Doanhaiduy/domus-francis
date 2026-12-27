"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { useSession } from "./session";
import type { Member, Room, Floor } from "./types/members";
import { useMembers, useHouse, houseApi, refreshPeople } from "./data/members";
import { errorMessage } from "./api";

// Trạng thái dùng chung toàn ứng dụng: thành viên + sơ đồ nhà (dữ liệu thật từ API), modal, toast, Ctrl+K.
// Dữ liệu từng phân hệ (thu chi, trực nhật, sự kiện…) nằm ở src/lib/data/<phân hệ>.ts.

export interface ToastMessage {
  id: string;
  type: "success" | "error" | "warning" | "info";
  message: string;
  /** Thời gian hiển thị (ms); bỏ trống ⇒ tự tính theo loại và độ dài tin */
  duration?: number;
}

interface AppContextType {
  /** Nhãn vai trò chính (đọc từ DB) — chỉ để hiển thị; kiểm quyền dùng useSession().can() */
  currentRole: string;
  members: Member[];
  /** true trong lúc danh bạ / sơ đồ nhà tải lần đầu */
  peopleLoading: boolean;
  refreshMembers: () => Promise<unknown>;

  floors: Floor[];
  rooms: Room[];
  addRoom: (room: Room) => Promise<boolean>;
  updateRoom: (roomId: string, updates: Partial<Room>) => Promise<boolean>;
  deleteRoom: (roomId: string) => Promise<boolean>;
  addFloor: (floor: Partial<Floor> & { name: string }) => Promise<boolean>;
  updateFloor: (floorId: number, updates: Partial<Floor>) => Promise<boolean>;
  deleteFloor: (floorId: number) => Promise<boolean>;
  moveMemberToRoom: (memberId: string, targetRoomId: string) => Promise<boolean>;
  removeMemberFromRoom: (memberId: string) => Promise<boolean>;

  activeModal: string | null;
  openModal: (modalName: string) => void;
  closeModal: () => void;

  mobileMenuOpen: boolean;
  setMobileMenuOpen: (open: boolean) => void;
  toggleMobileMenu: () => void;

  isCommandPaletteOpen: boolean;
  setCommandPaletteOpen: (open: boolean) => void;
  toggleCommandPalette: () => void;

  isLoadingSkeleton: boolean;
  setIsLoadingSkeleton: (loading: boolean) => void;
  simulateLoading: (durationMs?: number) => void;

  toasts: ToastMessage[];
  showToast: (type: ToastMessage["type"], message: string, duration?: number) => void;
  removeToast: (id: string) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { session } = useSession();
  const currentRole = session?.roleLabel ?? "Thành viên";
  // Chỉ tải dữ liệu khi đã đăng nhập VÀ đã được duyệt (có hồ sơ thành viên)
  const dataReady = !!session?.member;

  const [isLoadingSkeleton, setIsLoadingSkeleton] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [activeModal, setActiveModal] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const removeToast = useCallback((id: string) => {
    toast.dismiss(id);
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);
  // Đẩy thông báo qua Sonner (xếp chồng mượt, vuốt đóng, tránh trùng tin theo id)
  const showToast = useCallback((type: ToastMessage["type"], message: string, duration?: number) => {
    const base = type === "error" ? 8000 : type === "warning" ? 6500 : type === "info" ? 5000 : 4200;
    const ms = duration ?? Math.min(14000, base + Math.max(0, message.length - 40) * 45);
    const id = `${type}:${message}`;
    const opts = { id, duration: ms };
    if (type === "success") toast.success(message, opts);
    else if (type === "error") toast.error(message, opts);
    else if (type === "warning") toast.warning(message, opts);
    else toast.info(message, opts);
  }, []);

  const { members, isLoading: membersLoading } = useMembers({ enabled: dataReady });
  const { floors, rooms, mutate: mutateHouse, isLoading: houseLoading } = useHouse(dataReady);
  const membersRef = useRef(members);
  membersRef.current = members;
  const roomsRef = useRef(rooms);
  roomsRef.current = rooms;

  /** Chạy một thao tác API: báo thành công/lỗi bằng toast, làm mới dữ liệu liên quan; trả về true nếu thành công. */
  const runHouseOp = useCallback(async (op: () => Promise<unknown>, okMsg: string, okType: ToastMessage["type"] = "success") => {
    try {
      await op();
      await refreshPeople();
      showToast(okType, okMsg);
      return true;
    } catch (e) {
      showToast("error", errorMessage(e));
      return false;
    }
  }, [showToast]);

  const addRoom = useCallback((room: Room) => runHouseOp(() => houseApi.createRoom(room), `Đã thêm ${room.name} vào sơ đồ nhà!`), [runHouseOp]);
  const updateRoom = useCallback((roomId: string, updates: Partial<Room>) => {
    const layoutOnly = Object.keys(updates).every((k) => ["x", "y", "w", "h"].includes(k));
    return runHouseOp(() => houseApi.updateRoom(roomId, updates), layoutOnly ? `Đã lưu vị trí phòng ${roomId}.` : `Đã cập nhật thông tin phòng ${roomId}!`);
  }, [runHouseOp]);
  const deleteRoom = useCallback((roomId: string) => runHouseOp(() => houseApi.deleteRoom(roomId), `Đã xóa phòng ${roomId} khỏi sơ đồ.`, "warning"), [runHouseOp]);
  const addFloor = useCallback((floor: Partial<Floor> & { name: string }) =>
    runHouseOp(() => houseApi.createFloor({ name: floor.name, code: floor.code, description: floor.description, level: floor.id }), `Đã thêm ${floor.name} vào sơ đồ!`), [runHouseOp]);
  const updateFloor = useCallback((floorId: number, updates: Partial<Floor>) =>
    runHouseOp(() => houseApi.updateFloor(floorId, { name: updates.name, code: updates.code, description: updates.description }), "Đã cập nhật thông tin tầng!"), [runHouseOp]);
  const deleteFloor = useCallback((floorId: number) => runHouseOp(() => houseApi.deleteFloor(floorId), "Đã xóa tầng và các phòng trống của tầng.", "warning"), [runHouseOp]);

  const moveMemberToRoom = useCallback(async (memberId: string, targetRoomId: string) => {
    const member = membersRef.current.find((m) => m.id === memberId);
    const targetRoom = roomsRef.current.find((r) => r.id === targetRoomId);
    if (member && member.room === targetRoomId) {
      showToast("info", `${member.fullName} đã ở sẵn trong ${targetRoom?.name || targetRoomId}.`);
      return false;
    }
    return runHouseOp(
      () => houseApi.assign(memberId, targetRoomId),
      `Đã chuyển ${member?.fullName ?? "thành viên"} sang ${targetRoom ? targetRoom.name : targetRoomId} thành công!`
    );
  }, [runHouseOp, showToast]);

  const removeMemberFromRoom = useCallback(async (memberId: string) => {
    const member = membersRef.current.find((m) => m.id === memberId);
    return runHouseOp(() => houseApi.unassign(memberId), `Đã hủy xếp phòng cho ${member?.fullName ?? "thành viên"}.`, "info");
  }, [runHouseOp]);
  const openModal = useCallback((name: string) => setActiveModal(name), []);
  const closeModal = useCallback(() => setActiveModal(null), []);
  const toggleMobileMenu = useCallback(() => setMobileMenuOpen((p) => !p), []);
  const toggleCommandPalette = useCallback(() => setIsCommandPaletteOpen((p) => !p), []);
  const simulateLoading = useCallback((durationMs = 1500) => {
    setIsLoadingSkeleton(true);
    setTimeout(() => setIsLoadingSkeleton(false), durationMs);
  }, []);
  void mutateHouse;

  const value = useMemo<AppContextType>(
    () => ({
      currentRole,
      members,
      peopleLoading: !dataReady || membersLoading || houseLoading,
      refreshMembers: refreshPeople,
      floors,
      rooms,
      addRoom,
      updateRoom,
      deleteRoom,
      addFloor,
      updateFloor,
      deleteFloor,
      moveMemberToRoom,
      removeMemberFromRoom,
      activeModal,
      openModal,
      closeModal,
      mobileMenuOpen,
      setMobileMenuOpen,
      toggleMobileMenu,
      isCommandPaletteOpen,
      setCommandPaletteOpen: setIsCommandPaletteOpen,
      toggleCommandPalette,
      isLoadingSkeleton,
      setIsLoadingSkeleton,
      simulateLoading,
      toasts,
      showToast,
      removeToast,
    }),
    [
      currentRole,
      members,
      dataReady,
      membersLoading,
      houseLoading,
      floors,
      rooms,
      addRoom,
      updateRoom,
      deleteRoom,
      addFloor,
      updateFloor,
      deleteFloor,
      moveMemberToRoom,
      removeMemberFromRoom,
      activeModal,
      openModal,
      closeModal,
      mobileMenuOpen,
      toggleMobileMenu,
      isCommandPaletteOpen,
      toggleCommandPalette,
      isLoadingSkeleton,
      simulateLoading,
      toasts,
      showToast,
      removeToast,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export const useApp = () => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp phải nằm trong <AppProvider>");
  return ctx;
};
