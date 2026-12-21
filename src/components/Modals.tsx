"use client";

import React, { useEffect } from "react";
import { useApp } from "@/lib/store";
import { Portal } from "@/components/ui/Portal";
import NotificationsModal from "./modals/NotificationsModal";
import AddExpenseModal from "./modals/AddExpenseModal";
import ReportIssueModal from "./modals/ReportIssueModal";
import AddEventModal from "./modals/AddEventModal";
import AddMemberModal from "./modals/AddMemberModal";
import CreateAnnouncementModal from "./modals/CreateAnnouncementModal";
import CreateThreadModal from "./modals/CreateThreadModal";
import ChangePasswordModal from "./modals/ChangePasswordModal";
import ChangeEmailModal from "./modals/ChangeEmailModal";
import AiAssistantModal from "./modals/AiAssistantModal";

// Mỗi modal toàn cục là một file trong components/modals; mở bằng openModal("<tên>").
const REGISTRY: Record<string, React.ComponentType> = {
  notifications: NotificationsModal,
  addExpense: AddExpenseModal,
  reportIssue: ReportIssueModal,
  addEvent: AddEventModal,
  addMember: AddMemberModal,
  createAnnouncement: CreateAnnouncementModal,
  createThread: CreateThreadModal,
  changePassword: ChangePasswordModal,
  changeEmail: ChangeEmailModal,
  aiAssistant: AiAssistantModal,
};

const DOCKED = new Set(["aiAssistant"]);

export const Modals: React.FC = () => {
  const { activeModal, closeModal } = useApp();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeModal();
    };
    if (activeModal) document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [activeModal, closeModal]);

  const Body = activeModal ? REGISTRY[activeModal] : null;
  if (!Body) return null;

  // Khung chat nổi: không có lớp phủ, người dùng vẫn thao tác được trên trang phía sau
  if (activeModal && DOCKED.has(activeModal)) {
    return (
      <Portal>
        <Body />
      </Portal>
    );
  }

  return (
    <Portal>
      <div
        onClick={closeModal}
        className="fixed inset-0 bg-gray-900/50 backdrop-blur-sm z-50 overflow-y-auto p-0 sm:p-5 animate-in fade-in duration-150"
      >
        <div className="flex min-h-full items-end sm:items-center justify-center">
          <div onClick={(e) => e.stopPropagation()} className={`w-full ${activeModal === "createAnnouncement" ? "max-w-2xl" : "max-w-lg"} sm:my-auto [&>*]:rounded-b-none sm:[&>*]:rounded-b-3xl`}>
            <Body />
          </div>
        </div>
      </div>
    </Portal>
  );
};
