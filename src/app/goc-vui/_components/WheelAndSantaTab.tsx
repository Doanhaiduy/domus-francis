"use client";

import React, { useEffect, useRef, useState } from "react";
import { Dices, Eye, Gift, Lock, Plus, Send, Shuffle, Sparkles, Trash2, UserCheck, Users } from "lucide-react";
import { useApp } from "@/lib/store";
import { useSession } from "@/lib/session";
import { errorMessage } from "@/lib/api";
import { cn } from "@/lib/utils";
import { fireCelebration } from "@/lib/confetti";
import { MobileDrawer } from "@/components/ui/MobileDrawer";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { CustomInput, CustomTextarea } from "@/components/ui/FormControls";
import {
  refreshSecretSanta,
  secretSantaApi,
  useSecretSantaList,
  useSecretSantaState,
} from "@/lib/data/community-fun";

const WHEEL_COLORS = ["#5f3add", "#0ea5e9", "#10b981", "#f59e0b", "#ec4899", "#8b5cf6", "#14b8a6", "#ef4444"];

function playWheelTick() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.045);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.05);
    setTimeout(() => void ctx.close().catch(() => {}), 80);
  } catch {
    /* bỏ qua */
  }
}

function SpinWheelCard() {
  const { members, showToast } = useApp();
  const [rawText, setRawText] = useState("Cơm tấm\nBún bò\nPhở\nCơm gà\nBánh mì\nMì Quảng");
  const [spinning, setSpinning] = useState(false);
  const [angle, setAngle] = useState(0);
  const [winner, setWinner] = useState<string | null>(null);
  const [teams, setTeams] = useState<[string[], string[]] | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const items = rawText
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 32);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const size = 340;
    const r = size / 2 - 8;
    ctx.clearRect(0, 0, size, size);

    const list = items.length ? items : ["Thêm mục…"];
    const step = (Math.PI * 2) / list.length;

    ctx.save();
    ctx.translate(size / 2, size / 2);
    ctx.rotate(angle);

    list.forEach((label, i) => {
      const a0 = i * step;
      const a1 = a0 + step;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, r, a0, a1);
      ctx.closePath();
      ctx.fillStyle = WHEEL_COLORS[i % WHEEL_COLORS.length];
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.save();
      ctx.rotate(a0 + step / 2);
      ctx.textAlign = "right";
      ctx.fillStyle = "#ffffff";
      ctx.font = list.length > 14 ? "bold 11px 'Be Vietnam Pro', sans-serif" : "bold 13px 'Be Vietnam Pro', sans-serif";
      const text = label.length > 16 ? label.slice(0, 15) + "…" : label;
      ctx.fillText(text, r - 14, 4);
      ctx.restore();
    });

    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.restore();
  }, [items, angle]);

  const spin = () => {
    if (spinning || items.length < 2) {
      if (items.length < 2) showToast("info", "Cần ít nhất 2 lựa chọn để quay.");
      return;
    }
    setSpinning(true);
    setWinner(null);
    setTeams(null);

    const start = angle;
    const extra = (5 + Math.random() * 4) * Math.PI * 2;
    const duration = 3600;
    const t0 = performance.now();
    let lastSlice = -1;
    const step = (Math.PI * 2) / items.length;

    const frame = (now: number) => {
      const p = Math.min(1, (now - t0) / duration);
      const ease = 1 - Math.pow(1 - p, 3.2);
      const cur = start + extra * ease;
      setAngle(cur);

      // Con trỏ nằm ở đỉnh (góc -PI/2)
      const norm = ((-Math.PI / 2 - cur) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
      const idx = Math.floor(norm / step) % items.length;
      if (idx !== lastSlice) {
        lastSlice = idx;
        playWheelTick();
      }

      if (p < 1) {
        requestAnimationFrame(frame);
      } else {
        setSpinning(false);
        setWinner(items[idx]);
        void fireCelebration();
      }
    };
    requestAnimationFrame(frame);
  };

  const splitTwoTeams = () => {
    if (items.length < 2) return showToast("info", "Cần ít nhất 2 tên để chia đội.");
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    const mid = Math.ceil(copy.length / 2);
    setTeams([copy.slice(0, mid), copy.slice(mid)]);
    setWinner(null);
  };

  return (
    <div className="rounded-3xl bg-white border border-purple-50 p-5 sm:p-6 shadow-xs space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-extrabold text-gray-900 flex items-center gap-2">
            <Dices className="w-4 h-4 text-primary" /> Vòng quay May mắn &amp; Chia đội
          </h3>
          <p className="text-xs text-gray-500">Quay chọn người trực đột xuất, chọn món ăn, hoặc chia 2 đội đá bóng/cầu lông công bằng.</p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => {
              const names = members.filter((m) => m.status === "active").map((m) => m.name || m.fullName);
              if (names.length) setRawText(names.join("\n"));
            }}
            className="px-3 py-1.5 rounded-xl bg-purple-50 text-primary text-xs font-bold hover:bg-purple-100 transition"
          >
            Nạp thành viên đang ở ({members.filter((m) => m.status === "active").length})
          </button>
          <button
            type="button"
            onClick={() => setRawText("Cơm tấm\nBún bò\nPhở\nCơm gà\nBánh mì\nMì Quảng")}
            className="px-3 py-1.5 rounded-xl bg-surface-container-low text-gray-700 text-xs font-bold hover:bg-gray-200 transition"
          >
            Mẫu món ăn
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-center">
        <div className="xl:col-span-6 flex flex-col items-center gap-4">
          <div className="relative">
            <div className="absolute left-1/2 -top-2 -translate-x-1/2 z-10 w-0 h-0 border-l-[10px] border-r-[10px] border-t-[18px] border-l-transparent border-r-transparent border-t-rose-500 drop-shadow" />
            <canvas ref={canvasRef} width={340} height={340} className="max-w-full h-auto" />
          </div>

          <div className="flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={spin}
              disabled={spinning}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-primary hover:bg-primary-container text-white text-xs font-extrabold shadow-md shadow-primary/20 active:scale-95 transition disabled:opacity-60"
            >
              <Sparkles className="w-4 h-4" /> {spinning ? "Đang quay…" : "Quay ngay!"}
            </button>
            <button
              type="button"
              onClick={splitTwoTeams}
              disabled={spinning}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl border border-purple-200 bg-white text-primary text-xs font-bold hover:bg-purple-50 transition"
            >
              <Shuffle className="w-3.5 h-3.5" /> Chia 2 đội
            </button>
          </div>

          {winner && (
            <div className="rounded-2xl bg-gradient-to-r from-amber-50 to-purple-50 border border-amber-200 px-4 py-3 text-center">
              <p className="text-[11px] font-bold uppercase text-amber-700">Kết quả vòng quay</p>
              <p className="text-lg font-extrabold text-gray-900 mt-0.5">🎉 {winner}</p>
            </div>
          )}

          {teams && (
            <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-3">
              {teams.map((t, i) => (
                <div key={i} className="rounded-2xl border border-purple-100 bg-surface-container-low/60 p-3 text-xs">
                  <p className="font-extrabold text-primary mb-1.5">Đội {i + 1} ({t.length})</p>
                  <p className="text-gray-700 leading-relaxed">{t.join(", ")}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="xl:col-span-6 space-y-2">
          <label className="block text-xs font-bold text-gray-700">Danh sách lựa chọn (mỗi dòng 1 mục · tối đa 32)</label>
          <CustomTextarea value={rawText} onChange={(e) => setRawText(e.target.value)} rows={10} placeholder="Nhập mỗi tên hoặc lựa chọn trên một dòng…" />
        </div>
      </div>
    </div>
  );
}

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  signup: { label: "Đang mở đăng ký", cls: "bg-emerald-50 text-emerald-700" },
  matched: { label: "Đã ghép cặp bí mật", cls: "bg-purple-50 text-primary" },
  revealed: { label: "Đã mở khóa danh tính", cls: "bg-amber-50 text-amber-700" },
  closed: { label: "Đã kết thúc", cls: "bg-gray-100 text-gray-500" },
};

function SecretSantaCard() {
  const { showToast } = useApp();
  const { session } = useSession();
  const { data: listQ, isLoading } = useSecretSantaList(!!session?.member);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const rounds = listQ?.items ?? [];
  const activeId = selectedId ?? rounds[0]?.id ?? null;
  const { data: state } = useSecretSantaState(activeId);

  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [seasonLabel, setSeasonLabel] = useState("");
  const [budgetHint, setBudgetHint] = useState("");
  const [description, setDescription] = useState("");

  const [wishlist, setWishlist] = useState("");
  const [msgAngelToChild, setMsgAngelToChild] = useState("");
  const [msgChildToAngel, setMsgChildToAngel] = useState("");
  const [busy, setBusy] = useState(false);
  const [revealOpen, setRevealOpen] = useState(false);
  const [delRoundId, setDelRoundId] = useState<string | null>(null);

  const createRound = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const r = await secretSantaApi.createRound({
        title,
        seasonLabel: seasonLabel || null,
        budgetHint: budgetHint || null,
        description: description || null,
      });
      await refreshSecretSanta(r.id);
      setSelectedId(r.id);
      setCreateOpen(false);
      setTitle("");
      setSeasonLabel("");
      setBudgetHint("");
      setDescription("");
      showToast("success", "Đã tạo đợt Thiên Thần Hộ Mệnh mới!");
    } catch (err) {
      showToast("error", errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const joinRound = async () => {
    if (!activeId || busy) return;
    setBusy(true);
    try {
      await secretSantaApi.join(activeId, wishlist || state?.myWishlist || null);
      await refreshSecretSanta(activeId);
      showToast("success", state?.joined ? "Đã cập nhật gợi ý quà." : "Đã tham gia Thiên Thần Hộ Mệnh!");
    } catch (err) {
      showToast("error", errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const drawRound = async () => {
    if (!activeId || busy) return;
    setBusy(true);
    try {
      const res = await secretSantaApi.draw(activeId);
      await refreshSecretSanta(activeId);
      void fireCelebration();
      showToast("success", `Đã ghép cặp ngẫu nhiên thành công cho ${res.count} anh em!`);
    } catch (err) {
      showToast("error", errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const revealRound = async () => {
    if (!activeId || busy) return;
    setBusy(true);
    try {
      await secretSantaApi.updateRound(activeId, { status: "revealed" });
      await refreshSecretSanta(activeId);
      setRevealOpen(false);
      void fireCelebration();
      showToast("success", "Đã mở khóa danh tính toàn bộ các cặp Thiên Thần Hộ Mệnh!");
    } catch (err) {
      showToast("error", errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const sendMsg = async (dir: "angel_to_child" | "child_to_angel") => {
    if (!activeId || busy) return;
    const text = (dir === "angel_to_child" ? msgAngelToChild : msgChildToAngel).trim();
    if (!text) return;
    setBusy(true);
    try {
      await secretSantaApi.sendMessage(activeId, dir, text);
      await refreshSecretSanta(activeId);
      if (dir === "angel_to_child") setMsgAngelToChild("");
      else setMsgChildToAngel("");
      showToast("success", "Đã gửi lời nhắn ẩn danh.");
    } catch (err) {
      showToast("error", errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-3xl bg-white border border-purple-50 p-5 sm:p-6 shadow-xs space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-extrabold text-gray-900 flex items-center gap-2">
            <Gift className="w-4 h-4 text-rose-500" /> Bốc thăm Thiên Thần Hộ Mệnh (Secret Santa)
          </h3>
          <p className="text-xs text-gray-500">Ghép cặp vòng tròn bí mật trên máy chủ — nhắn tin ẩn danh 2 chiều tới ngày mở khóa.</p>
        </div>
        {listQ?.canManage && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary-container transition"
          >
            <Plus className="w-4 h-4" /> Tạo đợt mới
          </button>
        )}
      </div>

      {isLoading && !listQ ? (
        <div className="shimmer-box h-32 rounded-2xl" />
      ) : rounds.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-purple-200 p-8 text-center text-xs text-gray-500">
          Chưa có đợt Thiên Thần Hộ Mệnh nào.{listQ?.canManage ? " Bấm “Tạo đợt mới” để mở đăng ký dịp Giáng Sinh / Bổn mạng!" : ""}
        </div>
      ) : (
        <>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {rounds.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setSelectedId(r.id)}
                className={cn(
                  "px-3.5 py-2 rounded-2xl border text-xs font-bold whitespace-nowrap transition shrink-0",
                  r.id === activeId ? "border-primary bg-purple-50 text-primary" : "border-gray-100 bg-surface-container-low/60 text-gray-700 hover:border-purple-200"
                )}
              >
                {r.title} ({r.participantsCount})
              </button>
            ))}
          </div>

          {state && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-surface-container-low/60 border border-purple-100 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="text-sm font-extrabold text-gray-900">{state.round.title}</h4>
                    <span className={cn("px-2.5 py-0.5 rounded-full text-[10px] font-extrabold", STATUS_BADGE[state.round.status]?.cls)}>
                      {STATUS_BADGE[state.round.status]?.label}
                    </span>
                    {state.round.budgetHint && (
                      <span className="px-2 py-0.5 rounded-full bg-white border border-purple-100 text-[10px] font-bold text-gray-600">
                        Gợi ý quà: {state.round.budgetHint}
                      </span>
                    )}
                  </div>
                  {state.round.description && <p className="text-xs text-gray-600">{state.round.description}</p>}
                </div>

                {state.canManage && (
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {(state.round.status === "signup" || state.round.status === "matched") && (
                      <button
                        type="button"
                        onClick={() => void drawRound()}
                        disabled={busy || state.participants.length < 2}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary text-white text-xs font-bold disabled:opacity-50"
                      >
                        <Shuffle className="w-3.5 h-3.5" /> {state.round.status === "matched" ? "Bốc lại" : "Bốc thăm ghép cặp"}
                      </button>
                    )}
                    {state.round.status === "matched" && (
                      <button
                        type="button"
                        onClick={() => setRevealOpen(true)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 text-white text-xs font-bold hover:bg-amber-600"
                      >
                        <Eye className="w-3.5 h-3.5" /> Mở khóa danh tính
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setDelRoundId(state.round.id)}
                      className="p-2 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50"
                      title="Xóa đợt này"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {/* ĐĂNG KÝ & GỢI Ý QUÀ */}
              {(state.round.status === "signup" || state.joined) && (
                <div className="rounded-2xl border border-purple-100 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-gray-800 flex items-center gap-1.5">
                      <UserCheck className="w-4 h-4 text-primary" />
                      {state.joined ? "Bạn đã tham gia đợt này · Cập nhật gợi ý quà" : "Đăng ký tham gia vòng này"}
                    </span>
                    {state.joined && state.round.status === "signup" && (
                      <button
                        type="button"
                        onClick={async () => {
                          if (!activeId) return;
                          await secretSantaApi.leave(activeId);
                          await refreshSecretSanta(activeId);
                          showToast("info", "Đã rút khỏi đợt này.");
                        }}
                        className="text-[11px] font-bold text-rose-600 hover:underline"
                      >
                        Rút đăng ký
                      </button>
                    )}
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <div className="flex-1">
                      <CustomInput
                        value={wishlist || state.myWishlist || ""}
                        onChange={(e) => setWishlist(e.target.value)}
                        maxLength={400}
                        placeholder="Gợi ý nhỏ cho Thiên Thần của bạn (VD: thích sách, cà phê, tất chân size 42…)"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => void joinRound()}
                      disabled={busy}
                      className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold shrink-0 disabled:opacity-60"
                    >
                      {state.joined ? "Lưu gợi ý" : "Tham gia ngay"}
                    </button>
                  </div>
                </div>
              )}

              {/* PHONG BÌ BÍ MẬT & NHẮN TIN ẨN DANH */}
              {state.myTarget && (
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                  {/* Làm Thiên Thần cho ai */}
                  <div className="rounded-2xl border border-purple-200 bg-gradient-to-br from-purple-50 via-white to-amber-50 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-primary">Bạn là Thiên Thần của</span>
                      <Lock className="w-3.5 h-3.5 text-purple-400" />
                    </div>
                    <div>
                      <p className="text-base font-extrabold text-gray-900">🎁 {state.myTarget.fullName}</p>
                      <p className="text-xs text-gray-600 mt-1">
                        {state.myTarget.wishlist ? `Gợi ý quà: “${state.myTarget.wishlist}”` : "Bạn ấy chưa ghi gợi ý quà — bạn có thể nhắn hỏi ẩn danh bên dưới."}
                      </p>
                    </div>
                    <div className="space-y-2 max-h-40 overflow-y-auto custom-scroll">
                      {state.messages
                        .filter((m) => (m.direction === "angel_to_child" && m.isFromMe) || (m.direction === "child_to_angel" && !m.isFromMe))
                        .map((m) => (
                          <div key={m.id} className={cn("rounded-xl px-3 py-2 text-xs", m.isFromMe ? "bg-primary text-white ml-6" : "bg-white border border-purple-100 text-gray-800 mr-6")}>
                            <p className="text-[10px] opacity-75 font-bold">{m.isFromMe ? "Bạn (Thiên Thần)" : state.myTarget?.displayName}</p>
                            <p>{m.content}</p>
                          </div>
                        ))}
                    </div>
                    <div className="flex gap-2">
                      <div className="flex-1">
                        <CustomInput value={msgAngelToChild} onChange={(e) => setMsgAngelToChild(e.target.value)} placeholder="Nhắn ẩn danh tới người bạn bảo trợ…" />
                      </div>
                      <button type="button" onClick={() => void sendMsg("angel_to_child")} disabled={busy || !msgAngelToChild.trim()} className="px-3 py-2 rounded-xl bg-primary text-white text-xs font-bold disabled:opacity-50">
                        <Send className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Nhắn với Thiên Thần của mình */}
                  <div className="rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50/70 via-white to-purple-50/40 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-700">Thiên Thần Hộ Mệnh của bạn</span>
                      {state.myAngel ? <span className="text-xs font-extrabold text-amber-800">🕊️ {state.myAngel.fullName}</span> : <Lock className="w-3.5 h-3.5 text-amber-500" />}
                    </div>
                    <p className="text-xs text-gray-600">
                      {state.myAngel
                        ? `Thiên Thần của bạn là ${state.myAngel.fullName}!`
                        : "Danh tính Thiên Thần đang được giữ bí mật. Hãy nhắn tin ở đây nhé:"}
                    </p>
                    <div className="space-y-2 max-h-40 overflow-y-auto custom-scroll">
                      {state.messages
                        .filter((m) => (m.direction === "child_to_angel" && m.isFromMe) || (m.direction === "angel_to_child" && !m.isFromMe))
                        .map((m) => (
                          <div key={m.id} className={cn("rounded-xl px-3 py-2 text-xs", m.isFromMe ? "bg-amber-600 text-white ml-6" : "bg-white border border-amber-100 text-gray-800 mr-6")}>
                            <p className="text-[10px] opacity-75 font-bold">{m.isFromMe ? "Bạn" : state.myAngel ? state.myAngel.displayName : "Thiên Thần bí mật"}</p>
                            <p>{m.content}</p>
                          </div>
                        ))}
                    </div>
                    <div className="flex gap-2">
                      <div className="flex-1">
                        <CustomInput value={msgChildToAngel} onChange={(e) => setMsgChildToAngel(e.target.value)} placeholder="Nhắn gửi Thiên Thần của bạn…" />
                      </div>
                      <button type="button" onClick={() => void sendMsg("child_to_angel")} disabled={busy || !msgChildToAngel.trim()} className="px-3 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold disabled:opacity-50">
                        <Send className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* DANH SÁCH THAM GIA & KẾT QUẢ MỞ KHÓA */}
              <div className="rounded-2xl border border-gray-100 p-4 space-y-2">
                <p className="text-xs font-bold text-gray-700 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-primary" /> Thành viên tham gia ({state.participants.length})
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {state.participants.map((p) => (
                    <span key={p.memberId} className="px-2.5 py-1 rounded-xl bg-surface-container-low text-xs font-semibold text-gray-700">
                      {p.displayName}
                    </span>
                  ))}
                </div>
                {state.reveals.length > 0 && (
                  <div className="pt-3 mt-2 border-t border-gray-100 space-y-1">
                    <p className="text-xs font-extrabold text-amber-700">✨ Bảng công bố ghép cặp:</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                      {state.reveals.map((rv) => (
                        <div key={rv.angelId} className="rounded-xl bg-amber-50/50 px-3 py-1.5 text-gray-800">
                          <b>{rv.angelName}</b> → 🎁 <b>{rv.childName}</b>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}

      <MobileDrawer open={createOpen} onOpenChange={setCreateOpen} title="Tạo đợt Thiên Thần Hộ Mệnh">
        <form onSubmit={createRound} className="space-y-3.5">
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Tên đợt *</label>
            <CustomInput value={title} onChange={(e) => setTitle(e.target.value)} placeholder="VD: Thiên Thần Hộ Mệnh Giáng Sinh 2026" required />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Dịp lễ</label>
              <CustomInput value={seasonLabel} onChange={(e) => setSeasonLabel(e.target.value)} placeholder="Giáng Sinh / Bổn mạng…" />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Gợi ý ngân sách quà</label>
              <CustomInput value={budgetHint} onChange={(e) => setBudgetHint(e.target.value)} placeholder="VD: 50k – 100k hoặc quà tinh thần" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Thể lệ / Ghi chú</label>
            <CustomTextarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} placeholder="Cách trao quà, ngày mở khóa danh tính…" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-700">Hủy</button>
            <button type="submit" disabled={busy} className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold disabled:opacity-60">Tạo đợt</button>
          </div>
        </form>
      </MobileDrawer>

      <ConfirmDialog
        isOpen={revealOpen}
        onClose={() => setRevealOpen(false)}
        onConfirm={revealRound}
        title="Mở khóa danh tính Thiên Thần Hộ Mệnh?"
        message="Sau khi mở khóa, mọi thành viên sẽ biết ai là Thiên Thần của mình trong đợt này."
        confirmText="Mở khóa ngay"
      />
      <ConfirmDialog
        isOpen={!!delRoundId}
        onClose={() => setDelRoundId(null)}
        onConfirm={async () => {
          if (!delRoundId) return;
          await secretSantaApi.deleteRound(delRoundId);
          setDelRoundId(null);
          setSelectedId(null);
          await refreshSecretSanta(null);
          showToast("success", "Đã xóa đợt Thiên Thần Hộ Mệnh.");
        }}
        title="Xóa đợt này?"
        message="Toàn bộ danh sách ghép cặp và tin nhắn ẩn danh của đợt này sẽ bị xóa."
        confirmText="Xóa"
      />
    </div>
  );
}

export default function WheelAndSantaTab() {
  return (
    <div className="space-y-6">
      <SpinWheelCard />
      <SecretSantaCard />
    </div>
  );
}
