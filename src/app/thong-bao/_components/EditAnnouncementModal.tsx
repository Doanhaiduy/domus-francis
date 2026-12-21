"use client";

import React, { useEffect, useState } from "react";
import { X } from "lucide-react";
import { Portal } from "@/components/ui/Portal";
import { CustomInput, CustomSelect } from "@/components/ui/FormControls";
import { MarkdownEditor } from "@/components/ui/MarkdownEditor";
import { useApp } from "@/lib/store";
import { errorMessage } from "@/lib/api";
import { announcementsApi, refreshAnnouncements, useAnnouncementMeta } from "@/lib/data/community";
import type { AnnouncementDto } from "@/lib/types/community";

export function EditAnnouncementModal({
  announcement,
  onClose,
}: {
  announcement: AnnouncementDto | null;
  onClose: () => void;
}) {
  const { showToast } = useApp();
  const meta = useAnnouncementMeta(!!announcement);
  const [title, setTitle] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [content, setContent] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!announcement) return;
    setTitle(announcement.title);
    setCategoryId(announcement.categoryId);
    setContent(announcement.content);
  }, [announcement]);

  useEffect(() => {
    if (!announcement) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [announcement, onClose]);

  if (!announcement) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (title.trim().length < 3) return showToast("error", "Tiêu đề tối thiểu 3 ký tự.");
    if (!content.trim()) return showToast("error", "Vui lòng nhập nội dung thông báo.");
    if (!categoryId) return showToast("error", "Vui lòng chọn chuyên mục.");
    setSaving(true);
    try {
      await announcementsApi.update(announcement.id, {
        title: title.trim(),
        content: content.trim(),
        categoryId,
      });
      await refreshAnnouncements();
      showToast("success", "Đã cập nhật thông báo.");
      onClose();
    } catch (err) {
      showToast("error", errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Portal>
      <div
        onClick={onClose}
        className="fixed inset-0 bg-gray-900/50 backdrop-blur-sm z-50 overflow-y-auto p-0 sm:p-5 animate-in fade-in duration-150"
      >
        <div className="flex min-h-full items-end sm:items-center justify-center">
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl sm:my-auto bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-purple-100 animate-sheetUp sm:animate-scaleIn flex flex-col max-h-[92dvh] sm:max-h-[88vh] overflow-hidden"
          >
            <div className="flex items-start justify-between p-4 sm:p-6 sm:pb-4 border-b border-gray-100 shrink-0">
              <div>
                <h3 className="text-lg font-bold text-gray-900">Sửa Thông Báo</h3>
                <p className="text-xs text-gray-500">Chỉnh sửa tiêu đề, chuyên mục và định dạng lại nội dung</p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Đóng"
                className="text-gray-400 hover:text-gray-600 p-1.5 rounded-xl hover:bg-gray-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={submit} className="flex flex-col flex-1 min-h-0">
              <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-4">
                <CustomInput
                  label="Tiêu đề thông báo *"
                  required
                  minLength={3}
                  maxLength={200}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Tiêu đề ngắn gọn, rõ ràng..."
                />

                <CustomSelect
                  label="Chuyên mục"
                  value={categoryId}
                  onChange={setCategoryId}
                  placeholder="Chọn chuyên mục..."
                  options={meta.categories.map((c) => ({ value: c.id, label: c.label, subLabel: c.name, icon: c.icon }))}
                />

                <MarkdownEditor
                  label="Nội dung chi tiết *"
                  required
                  value={content}
                  onChange={setContent}
                  rows={10}
                  maxLength={20000}
                  placeholder="Nội dung thông báo tới toàn thể anh em..."
                />
              </div>

              <div className="p-4 sm:p-6 sm:pt-4 border-t border-gray-100 flex items-center justify-end gap-2 shrink-0 bg-gray-50/50">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-gray-600 hover:bg-gray-100 transition"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 rounded-xl bg-primary hover:bg-primary-container text-white text-xs font-bold shadow-sm shadow-primary/20 transition active:scale-95 disabled:opacity-60"
                >
                  {saving ? "Đang lưu…" : "Lưu thay đổi"}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </Portal>
  );
}
