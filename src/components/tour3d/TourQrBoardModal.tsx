"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Landmark, Maximize2, QrCode, Search, X } from "lucide-react";
import { CopyField, QrImage, vietQrOf } from "@/components/finance/PayQrDialog";
import type { TourBoardData, TourMemberQrItem } from "./boardData";

interface TourQrBoardModalProps {
  open: boolean;
  onClose: () => void;
  boardData?: TourBoardData | null;
}

export const TourQrBoardModal: React.FC<TourQrBoardModalProps> = ({ open, onClose, boardData }) => {
  const [query, setQuery] = useState("");
  const [focusedMemberId, setFocusedMemberId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (focusedMemberId) setFocusedMemberId(null);
        else onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, focusedMemberId, onClose]);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setFocusedMemberId(null);
    }
  }, [open]);

  const items = useMemo(() => boardData?.memberQrs ?? [], [boardData]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (it) =>
        it.displayName.toLowerCase().includes(q) ||
        it.fullName.toLowerCase().includes(q) ||
        it.bankName.toLowerCase().includes(q) ||
        it.accountNo.toLowerCase().includes(q) ||
        (it.roomCode ?? "").toLowerCase().includes(q)
    );
  }, [items, query]);

  const focusedIdx = useMemo(
    () => (focusedMemberId ? filtered.findIndex((x) => x.memberId === focusedMemberId) : -1),
    [filtered, focusedMemberId]
  );
  const focusedItem: TourMemberQrItem | null = focusedIdx >= 0 ? filtered[focusedIdx] : null;

  if (!open) return null;

  const isAuth = boardData?.isAuthenticatedData ?? false;

  return (
    <div
      onClick={() => (focusedItem ? setFocusedMemberId(null) : onClose())}
      className="absolute inset-0 z-50 bg-gray-900/65 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 select-text"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[92%] bg-white rounded-3xl shadow-2xl border border-purple-100 flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-gray-100 bg-purple-50/40 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-purple-100 text-primary flex items-center justify-center shrink-0">
              <QrCode className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-extrabold text-gray-900">Bảng mã QR anh em Lưu Xá</h3>
                {isAuth && (
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    {items.length} tài khoản
                  </span>
                )}
              </div>
              <p className="text-xs text-gray-500">
                {focusedItem ? `Đang phóng to mã QR của ${focusedItem.fullName}` : "Chọn thành viên để phóng to mã QR, sao chép số tài khoản hoặc lưu ảnh"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {focusedItem && (
              <button
                type="button"
                onClick={() => setFocusedMemberId(null)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-purple-200 bg-white text-xs font-bold text-primary hover:bg-purple-50 transition"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Tất cả anh em
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition"
              title="Đóng bảng QR (Esc)"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        {!isAuth ? (
          <div className="p-8 text-center space-y-2">
            <QrCode className="w-10 h-10 mx-auto text-gray-300" />
            <h4 className="text-sm font-bold text-gray-900">Thông tin tài khoản nội bộ</h4>
            <p className="text-xs text-gray-500 max-w-md mx-auto">
              Danh sách mã QR và số tài khoản của anh em chỉ hiển thị khi bạn đăng nhập bằng tài khoản Lưu xá tại trang tham quan nội bộ.
            </p>
          </div>
        ) : focusedItem ? (
          <div className="flex-1 min-h-0 overflow-y-auto p-5">
            <div className="max-w-xl mx-auto rounded-3xl border border-purple-100 bg-gray-50/50 p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={filtered.length <= 1}
                  onClick={() => {
                    const prev = filtered[(focusedIdx - 1 + filtered.length) % filtered.length];
                    if (prev) setFocusedMemberId(prev.memberId);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-gray-200 bg-white text-xs font-bold text-gray-700 hover:bg-gray-50 disabled:opacity-40"
                >
                  <ChevronLeft className="w-4 h-4" /> Trước
                </button>
                <div className="text-center">
                  <div className="text-base font-extrabold text-gray-900">{focusedItem.fullName}</div>
                  <div className="text-xs text-gray-500">
                    {focusedItem.displayName}
                    {focusedItem.roomCode ? ` · Phòng ${focusedItem.roomCode}` : ""}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={filtered.length <= 1}
                  onClick={() => {
                    const next = filtered[(focusedIdx + 1) % filtered.length];
                    if (next) setFocusedMemberId(next.memberId);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-gray-200 bg-white text-xs font-bold text-gray-700 hover:bg-gray-50 disabled:opacity-40"
                >
                  Sau <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <div className="flex justify-center">
                <QrImage
                  payload={vietQrOf(focusedItem)}
                  fileId={focusedItem.qrFileId}
                  size={250}
                  alt={`QR ${focusedItem.fullName}`}
                  downloadName={`QR-${focusedItem.displayName}`}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <CopyField label="Ngân hàng" value={focusedItem.bankName} />
                <CopyField label="Số tài khoản" value={focusedItem.accountNo} mono />
                <CopyField label="Chủ tài khoản" value={focusedItem.accountName} />
                {focusedItem.note && <CopyField label="Ghi chú" value={focusedItem.note} />}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex-1 min-h-0 flex flex-col">
            {items.length > 0 && (
              <div className="px-5 pt-3 pb-1 shrink-0">
                <div className="relative">
                  <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Tìm theo tên anh em, phòng, ngân hàng hoặc số tài khoản..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-gray-200 text-xs text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-primary"
                  />
                </div>
              </div>
            )}

            <div className="flex-1 min-h-0 overflow-y-auto p-5 pt-3">
              {filtered.length === 0 ? (
                <div className="py-10 text-center text-xs text-gray-500">
                  {items.length === 0
                    ? "Chưa có thành viên nào khai báo tài khoản nhận tiền / mã QR."
                    : "Không tìm thấy anh em phù hợp với từ khóa."}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filtered.map((m) => (
                    <div
                      key={m.memberId}
                      className="rounded-2xl border border-purple-100 bg-white p-3.5 shadow-2xs flex flex-col gap-3 justify-between"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-sm font-extrabold text-gray-900 truncate">{m.displayName}</div>
                          <div className="text-[11px] text-gray-500 truncate">{m.fullName}</div>
                        </div>
                        {m.roomCode && (
                          <span className="px-2 py-0.5 rounded-lg bg-purple-50 text-primary text-[10px] font-bold shrink-0">
                            {m.roomCode}
                          </span>
                        )}
                      </div>

                      <div className="flex justify-center">
                        <QrImage
                          payload={vietQrOf(m)}
                          fileId={m.qrFileId}
                          size={172}
                          alt={`QR ${m.displayName}`}
                          downloadName={`QR-${m.displayName}`}
                        />
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-gray-700">
                          <Landmark className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span className="truncate">{m.bankName}</span>
                        </div>
                        <CopyField label="Số tài khoản" value={m.accountNo} mono />
                        <div className="text-[11px] text-gray-500 truncate">
                          Chủ TK: <span className="font-semibold text-gray-700">{m.accountName}</span>
                        </div>
                        {m.note && <div className="text-[11px] text-gray-500 italic line-clamp-2">{m.note}</div>}
                      </div>

                      <button
                        type="button"
                        onClick={() => setFocusedMemberId(m.memberId)}
                        className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-purple-50 hover:bg-purple-100 text-primary text-xs font-bold transition"
                      >
                        <Maximize2 className="w-3.5 h-3.5" />
                        Phóng to để quét
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
