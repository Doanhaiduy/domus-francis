"use client";

import React, { useState } from "react";
import { Cake, Download, Send, Sparkles, Trash2 } from "lucide-react";
import { useApp } from "@/lib/store";
import { errorMessage } from "@/lib/api";
import { cn } from "@/lib/utils";
import { fireCelebration } from "@/lib/confetti";
import { celebrationsApi, refreshCelebrations } from "@/lib/data/celebrations";
import type { CelebrationItemDto } from "@/lib/types/celebrations";
import { MobileDrawer } from "@/components/ui/MobileDrawer";
import { CustomTextarea } from "@/components/ui/FormControls";

const STICKERS = ["🎉", "🎂", "🙏", "✝️", "💐", "🔥", "❤️", "🕊️"];

function formatDm(iso: string) {
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
}

function downloadSouvenirCard(item: CelebrationItemDto) {
  const w = 900;
  const rows = Math.max(1, item.wishes.length);
  const h = Math.max(640, 320 + rows * 95);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return;

  const grad = ctx.createLinearGradient(0, 0, w, h);
  if (item.occasion === "birthday") {
    grad.addColorStop(0, "#4c1d95");
    grad.addColorStop(0.55, "#6d28d9");
    grad.addColorStop(1, "#db2777");
  } else {
    grad.addColorStop(0, "#1e3a8a");
    grad.addColorStop(0.55, "#4338ca");
    grad.addColorStop(1, "#d97706");
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = "rgba(255,255,255,0.1)";
  ctx.beginPath();
  ctx.arc(w - 90, 90, 140, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#fde68a";
  ctx.font = "bold 24px 'Be Vietnam Pro', sans-serif";
  ctx.fillText(item.occasion === "birthday" ? "THIỆP MỪNG SINH NHẬT · LƯU XÁ PHANXICÔ" : "MỪNG LỄ BỔN MẠNG · LƯU XÁ PHANXICÔ", 56, 76);

  ctx.fillStyle = "#ffffff";
  ctx.font = "800 44px 'Be Vietnam Pro', sans-serif";
  ctx.fillText(item.fullName, 56, 134);

  ctx.fillStyle = "#e9d5ff";
  ctx.font = "600 22px 'Be Vietnam Pro', sans-serif";
  const sub =
    item.occasion === "birthday"
      ? `Ngày ${formatDm(item.dateIso)} · ${item.wishes.length} lời chúc từ anh em`
      : `${item.feastTitle ?? item.holyName ?? "Thánh Bổn mạng"} · Ngày ${formatDm(item.dateIso)} · ${item.wishes.length} lời chúc`;
  ctx.fillText(sub, 56, 174);

  let y = 220;
  for (const wish of item.wishes.slice(0, 12)) {
    ctx.fillStyle = "rgba(255,255,255,0.94)";
    ctx.beginPath();
    ctx.roundRect(56, y, w - 112, 80, 18);
    ctx.fill();

    ctx.fillStyle = "#1f2937";
    ctx.font = "bold 19px 'Be Vietnam Pro', sans-serif";
    ctx.fillText(`${wish.sticker} ${wish.authorName}`, 78, y + 32);

    ctx.fillStyle = "#4b5563";
    ctx.font = "500 18px 'Be Vietnam Pro', sans-serif";
    const msg = wish.message.length > 76 ? wish.message.slice(0, 75) + "…" : wish.message;
    ctx.fillText(msg, 78, y + 60);
    y += 94;
  }

  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.font = "600 16px 'Be Vietnam Pro', sans-serif";
  ctx.fillText("Lưu Xá Phanxicô · Cộng đoàn sinh viên Công giáo", 56, h - 28);

  const link = document.createElement("a");
  link.download = `thiep-${item.occasion}-${item.fullName.replace(/\s+/g, "-").toLowerCase()}.png`;
  link.href = c.toDataURL("image/png");
  link.click();
}

export function CelebrationCardModal({
  item,
  meId,
  onClose,
}: {
  item: CelebrationItemDto | null;
  meId: string | null;
  onClose: () => void;
}) {
  const { showToast } = useApp();
  const [message, setMessage] = useState("");
  const [sticker, setSticker] = useState("🎉");
  const [busy, setBusy] = useState(false);

  if (!item) return null;

  const isMe = !!meId && item.memberId === meId;
  const myWish = item.wishes.find((w) => w.isMine);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || isMe) return;
    const text = message.trim();
    if (text.length < 2) return showToast("error", "Lời chúc tối thiểu 2 ký tự.");
    setBusy(true);
    try {
      await celebrationsApi.sendWish({
        targetMemberId: item.memberId,
        occasion: item.occasion,
        occasionYear: item.occasionYear,
        message: text,
        sticker,
      });
      await refreshCelebrations();
      setMessage("");
      void fireCelebration();
      showToast("success", `Đã gửi lời chúc tới ${item.displayName}!`);
    } catch (err) {
      showToast("error", errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const removeMyWish = async (id: string) => {
    if (busy) return;
    setBusy(true);
    try {
      await celebrationsApi.deleteWish(id);
      await refreshCelebrations();
      showToast("info", "Đã xóa lời chúc của bạn.");
    } catch (err) {
      showToast("error", errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <MobileDrawer
      open={!!item}
      onOpenChange={(o) => !o && onClose()}
      title={item.occasion === "birthday" ? `🎂 Sinh nhật ${item.fullName}` : `✨ Lễ Bổn mạng ${item.fullName}`}
      subtitle={
        item.occasion === "birthday"
          ? `Ngày ${formatDm(item.dateIso)}${item.daysUntil === 0 ? " · Hôm nay!" : ""}`
          : `${item.feastTitle ?? item.holyName ?? "Thánh Bổn mạng"} · Ngày ${formatDm(item.dateIso)}`
      }
      maxWidthClass="sm:max-w-xl"
    >
      <div className="space-y-4">
        <div
          className="rounded-2xl p-4 text-[#ffffff] flex items-center justify-between gap-3"
          style={{
            background:
              item.occasion === "birthday"
                ? "linear-gradient(135deg,#5f3add 0%,#9333ea 55%,#ec4899 100%)"
                : "linear-gradient(135deg,#1e3a8a 0%,#4f46e5 55%,#d97706 100%)",
          }}
        >
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#fde68a]">
              {item.occasion === "birthday" ? "Chúc mừng Sinh nhật" : `Mừng Thánh ${item.holyName}`}
            </p>
            <p className="text-lg font-extrabold truncate">{item.fullName}</p>
            <p className="text-xs text-[#e9d5ff] mt-0.5">{item.wishes.length} lời chúc từ cộng đoàn</p>
          </div>
          <button
            type="button"
            onClick={() => downloadSouvenirCard(item)}
            className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#ffffff] text-[#4c1d95] text-xs font-extrabold shadow-xs hover:opacity-95 transition"
          >
            <Download className="w-3.5 h-3.5" /> Tải thiệp PNG
          </button>
        </div>

        {!isMe && (
          <form onSubmit={submit} className="rounded-2xl border border-purple-100 bg-surface-container-low/50 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-gray-800">{myWish ? "Cập nhật lời chúc của bạn" : "Viết lời chúc của bạn"}</span>
              <div className="flex items-center gap-1">
                {STICKERS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSticker(s)}
                    className={cn("w-7 h-7 rounded-lg text-sm flex items-center justify-center transition", sticker === s ? "bg-primary/15 ring-2 ring-primary" : "hover:bg-white")}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
            <CustomTextarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={2}
              maxLength={400}
              placeholder={myWish ? myWish.message : `Gửi vài chữ chúc mừng ${item.displayName}…`}
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary-container transition disabled:opacity-60"
              >
                <Send className="w-3.5 h-3.5" /> {busy ? "Đang gửi…" : myWish ? "Cập nhật lời chúc" : "Gửi lời chúc"}
              </button>
            </div>
          </form>
        )}

        <div className="space-y-2">
          <p className="text-xs font-bold text-gray-700 flex items-center gap-1.5">
            {item.occasion === "birthday" ? <Cake className="w-3.5 h-3.5 text-pink-500" /> : <Sparkles className="w-3.5 h-3.5 text-amber-500" />}
            Lời chúc của anh em ({item.wishes.length})
          </p>
          {item.wishes.length === 0 ? (
            <p className="text-xs text-gray-400 py-4 text-center rounded-2xl border border-dashed border-gray-200">
              Chưa có lời chúc nào — hãy là người đầu tiên gửi lời chúc nhé!
            </p>
          ) : (
            <ul className="space-y-2">
              {item.wishes.map((w) => (
                <li key={w.id} className="rounded-2xl border border-purple-50 bg-white p-3 flex items-start justify-between gap-2.5 shadow-xs">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-base">{w.sticker}</span>
                      <span className="text-xs font-extrabold text-gray-900">{w.authorName}</span>
                      {w.isMine && <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-purple-50 text-primary">Bạn</span>}
                    </div>
                    <p className="text-xs text-gray-700 mt-1 leading-relaxed break-words">{w.message}</p>
                  </div>
                  {w.isMine && (
                    <button
                      type="button"
                      onClick={() => void removeMyWish(w.id)}
                      disabled={busy}
                      title="Xóa lời chúc"
                      className="p-1.5 rounded-lg text-gray-400 hover:text-rose-600 hover:bg-rose-50 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </MobileDrawer>
  );
}
