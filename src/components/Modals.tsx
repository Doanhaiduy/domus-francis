"use client";

import React, { useEffect } from "react";
import dynamic from "next/dynamic";
import { useApp } from "@/lib/store";
import { Portal } from "@/components/ui/Portal";

// Mỗi modal toàn cục là một file trong components/modals; mở bằng openModal("<tên>").
// Nạp động (lazy-load) để không kéo toàn bộ 10 modal vào gói JS gốc của mọi trang.
const REGISTRY: Record<string, React.ComponentType> = {
  notifications: dynamic(() => import("./modals/NotificationsModal"), { ssr: false }),
  addExpense: dynamic(() => import("./modals/AddExpenseModal"), { ssr: false }),
  reportIssue: dynamic(() => import("./modals/ReportIssueModal"), { ssr: false }),
  addEvent: dynamic(() => import("./modals/AddEventModal"), { ssr: false }),
  addMember: dynamic(() => import("./modals/AddMemberModal"), { ssr: false }),
  createAnnouncement: dynamic(() => import("./modals/CreateAnnouncementModal"), { ssr: false }),
  createThread: dynamic(() => import("./modals/CreateThreadModal"), { ssr: false }),
  changePassword: dynamic(() => import("./modals/ChangePasswordModal"), { ssr: false }),
  changeEmail: dynamic(() => import("./modals/ChangeEmailModal"), { ssr: false }),
  aiAssistant: dynamic(() => import("./modals/AiAssistantModal"), { ssr: false }),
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
