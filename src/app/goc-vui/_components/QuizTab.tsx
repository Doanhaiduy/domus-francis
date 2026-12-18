"use client";

import React, { useEffect, useState } from "react";
import { Award, CheckCircle2, Clock, HelpCircle, Plus, Sparkles, Trash2, Trophy, XCircle } from "lucide-react";
import { useApp } from "@/lib/store";
import { useSession } from "@/lib/session";
import { api, errorMessage } from "@/lib/api";
import { cn } from "@/lib/utils";
import { fireCelebration } from "@/lib/confetti";
import { useAiStatus } from "@/lib/data/ai";
import type { AiResultDto } from "@/lib/types/ai";
import { MobileDrawer } from "@/components/ui/MobileDrawer";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { CustomInput, CustomSelect, CustomTextarea, type SelectOption } from "@/components/ui/FormControls";
import { SAMPLE_QUIZ_TEMPLATES } from "@/lib/quiz-samples";
import { quizApi, refreshQuizzes, useQuizDetail, useQuizList } from "@/lib/data/community-fun";
import { QUIZ_CATEGORIES, QUIZ_CATEGORY_LABEL, type QuizCategory } from "@/lib/types/community-fun";

const CAT_OPTIONS: SelectOption<QuizCategory>[] = QUIZ_CATEGORIES.map((c) => ({
  value: c,
  label: QUIZ_CATEGORY_LABEL[c],
}));

interface DraftQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

const emptyQuestion = (): DraftQuestion => ({
  question: "",
  options: ["", "", "", ""],
  correctIndex: 0,
  explanation: "",
});

export default function QuizTab() {
  const { showToast } = useApp();
  const { session } = useSession();
  const { data: listQ, isLoading } = useQuizList(!!session?.member);
  const { status: aiStatus } = useAiStatus(!!session?.member);
  const canAiQuiz = !!aiStatus?.available.includes("community.quiz_generate");

  const [activeId, setActiveId] = useState<string | null>(null);
  const quizzes = listQ?.items ?? [];
  const chosenId = activeId ?? quizzes[0]?.id ?? null;
  const { data: detail } = useQuizDetail(chosenId);

  // Play state
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [elapsed, setElapsed] = useState(0);
  const [busy, setBusy] = useState(false);

  // Create drawer
  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<QuizCategory>("mixed");
  const [description, setDescription] = useState("");
  const [timeLimitSec, setTimeLimitSec] = useState("300");
  const [questions, setQuestions] = useState<DraftQuestion[]>([emptyQuestion()]);
  const [aiTopic, setAiTopic] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [delQuizId, setDelQuizId] = useState<string | null>(null);

  useEffect(() => {
    setAnswers({});
    setElapsed(0);
  }, [chosenId]);

  useEffect(() => {
    if (!detail || detail.myAttempt || detail.quiz.status !== "open") return;
    const t = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(t);
  }, [detail]);

  const submit = async () => {
    if (!chosenId || !detail || busy) return;
    if (Object.keys(answers).length < detail.questions.length) {
      return showToast("warning", "Hãy chọn đáp án cho tất cả các câu trước khi nộp bài nhé!");
    }
    setBusy(true);
    try {
      const res = await quizApi.submit(chosenId, answers, elapsed);
      await refreshQuizzes(chosenId);
      if (res.myAttempt && res.myAttempt.score >= Math.ceil(res.myAttempt.total * 0.7)) {
        void fireCelebration();
      }
      showToast("success", `Bạn đạt ${res.myAttempt?.score ?? 0}/${res.myAttempt?.total ?? 0} điểm!`);
    } catch (e) {
      showToast("error", errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const applySample = (key: string) => {
    const tpl = SAMPLE_QUIZ_TEMPLATES.find((s) => s.key === key);
    if (!tpl) return;
    setTitle(tpl.title);
    setCategory(tpl.category);
    setDescription(tpl.description);
    setQuestions(tpl.questions.map((q) => ({ ...q })));
    showToast("info", `Đã nạp bộ mẫu "${tpl.title}".`);
  };

  const generateWithAi = async () => {
    if (aiBusy || !aiTopic.trim()) return;
    setAiBusy(true);
    try {
      const res = await api.post<AiResultDto<"community.quiz_generate">>("/api/v1/ai/run", {
        task: "community.quiz_generate",
        input: { topic: aiTopic.trim(), category, count: 5 },
      });
      setTitle(res.output.title);
      setQuestions(
        res.output.questions.map((q) => ({
          question: q.question,
          options: q.options.length >= 4 ? q.options.slice(0, 4) : [...q.options, ...Array(4 - q.options.length).fill("")].slice(0, 4),
          correctIndex: q.correctIndex,
          explanation: q.explanation ?? "",
        }))
      );
      showToast("success", "AI đã gợi ý xong 5 câu hỏi — bạn kiểm tra lại rồi bấm Tạo bộ đề nhé!");
    } catch (e) {
      showToast("error", errorMessage(e));
    } finally {
      setAiBusy(false);
    }
  };

  const saveQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const cleaned = questions
      .map((q) => ({
        question: q.question.trim(),
        options: q.options.map((o) => o.trim()).filter(Boolean),
        correctIndex: q.correctIndex,
        explanation: q.explanation.trim() || null,
      }))
      .filter((q) => q.question.length >= 3 && q.options.length >= 2);
    if (!cleaned.length) return showToast("error", "Cần ít nhất 1 câu hỏi hợp lệ với tối thiểu 2 đáp án.");

    setBusy(true);
    try {
      const created = await quizApi.create({
        title,
        category,
        description: description || null,
        timeLimitSec: Math.min(3600, Math.max(30, Number(timeLimitSec) || 300)),
        status: "open",
        questions: cleaned,
      });
      await refreshQuizzes(created.id);
      setActiveId(created.id);
      setCreateOpen(false);
      setTitle("");
      setDescription("");
      setQuestions([emptyQuestion()]);
      showToast("success", "Đã tạo và mở bộ đố vui mới!");
    } catch (err) {
      showToast("error", errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-extrabold text-gray-900 flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-primary" /> Đố vui cuối tuần
          </h2>
          <p className="text-xs text-gray-500 mt-0.5">Kinh Thánh, Giáo lý, Thánh Phanxicô và chuyện Lưu Xá — giải trí lành mạnh, chấm điểm tức thì.</p>
        </div>
        {listQ?.canManage && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary-container transition"
          >
            <Plus className="w-4 h-4" /> Tạo bộ đề mới
          </button>
        )}
      </div>

      {isLoading && !listQ ? (
        <div className="shimmer-box h-40 rounded-3xl" />
      ) : quizzes.length === 0 ? (
        <div className="rounded-3xl bg-white border border-dashed border-purple-200 p-10 text-center text-xs text-gray-500">
          Chưa có bộ đố vui nào.{listQ?.canManage ? " Bấm “Tạo bộ đề mới” (có sẵn bộ mẫu dùng ngay trong 1 chạm)." : ""}
        </div>
      ) : (
        <>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {quizzes.map((q) => (
              <button
                key={q.id}
                type="button"
                onClick={() => setActiveId(q.id)}
                className={cn(
                  "px-3.5 py-2 rounded-2xl border text-xs font-bold whitespace-nowrap transition shrink-0 flex items-center gap-2",
                  q.id === chosenId ? "border-primary bg-purple-50 text-primary" : "border-gray-100 bg-white text-gray-700 hover:border-purple-200"
                )}
              >
                <span>{q.title}</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-gray-100 text-gray-600">{q.questionCount} câu</span>
                {q.myScore !== null && <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700">{q.myScore}/{q.questionCount}</span>}
              </button>
            ))}
          </div>

          {detail && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              {/* CÂU HỎI */}
              <div className="xl:col-span-8 rounded-3xl bg-white border border-purple-50 p-5 sm:p-6 shadow-xs space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-gray-100">
                  <div>
                    <span className="px-2.5 py-0.5 rounded-full bg-purple-50 text-primary text-[10px] font-extrabold">
                      {QUIZ_CATEGORY_LABEL[detail.quiz.category]}
                    </span>
                    <h3 className="text-lg font-extrabold text-gray-900 mt-1">{detail.quiz.title}</h3>
                    {detail.quiz.description && <p className="text-xs text-gray-500 mt-0.5">{detail.quiz.description}</p>}
                  </div>
                  <div className="flex items-center gap-2">
                    {!detail.myAttempt && detail.quiz.status === "open" && (
                      <span className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-amber-50 text-amber-700 text-xs font-bold">
                        <Clock className="w-3.5 h-3.5" /> {Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, "0")}
                      </span>
                    )}
                    {detail.canManage && (
                      <>
                        <button
                          type="button"
                          onClick={async () => {
                            await quizApi.update(detail.quiz.id, { status: detail.quiz.status === "open" ? "closed" : "open" });
                            await refreshQuizzes(detail.quiz.id);
                          }}
                          className="px-3 py-1.5 rounded-xl border border-purple-200 text-xs font-bold text-primary hover:bg-purple-50"
                        >
                          {detail.quiz.status === "open" ? "Đóng đề" : "Mở lại"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDelQuizId(detail.quiz.id)}
                          className="p-2 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50"
                          title="Xóa bộ đề"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {detail.myAttempt && (
                  <div className="rounded-2xl bg-gradient-to-r from-emerald-50 to-purple-50 border border-emerald-200 p-4 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold text-emerald-800 uppercase">Kết quả của bạn</p>
                      <p className="text-2xl font-extrabold text-gray-900 mt-0.5">
                        {detail.myAttempt.score} / {detail.myAttempt.total} câu đúng
                      </p>
                      <p className="text-xs text-gray-500">Thời gian làm: {detail.myAttempt.durationSec} giây</p>
                    </div>
                    <Award className="w-10 h-10 text-amber-500 shrink-0" />
                  </div>
                )}

                <ol className="space-y-4">
                  {detail.questions.map((q, qi) => {
                    const myPick = detail.myAttempt ? detail.myAttempt.answers[q.id] : answers[q.id];
                    const locked = !!detail.myAttempt || detail.quiz.status !== "open";
                    return (
                      <li key={q.id} className="rounded-2xl border border-gray-100 bg-surface-container-low/40 p-4 space-y-2.5">
                        <p className="text-sm font-bold text-gray-900">
                          <span className="text-primary mr-1.5">Câu {qi + 1}.</span>
                          {q.question}
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {q.options.map((opt, oi) => {
                            const picked = myPick === oi;
                            const isCorrect = q.correctIndex === oi;
                            const showResult = q.correctIndex !== null;
                            return (
                              <button
                                key={oi}
                                type="button"
                                disabled={locked}
                                onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: oi }))}
                                className={cn(
                                  "text-left px-3 py-2.5 rounded-xl border text-xs font-semibold transition flex items-center justify-between gap-2",
                                  showResult
                                    ? isCorrect
                                      ? "border-emerald-400 bg-emerald-50 text-emerald-900"
                                      : picked
                                        ? "border-rose-300 bg-rose-50 text-rose-800"
                                        : "border-gray-100 bg-white text-gray-500"
                                    : picked
                                      ? "border-primary bg-purple-50 text-primary"
                                      : "border-gray-200 bg-white text-gray-700 hover:border-purple-200"
                                )}
                              >
                                <span className="min-w-0 break-words">
                                  <b className="mr-1.5">{String.fromCharCode(65 + oi)}.</b>
                                  {opt}
                                </span>
                                {showResult && isCorrect && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
                                {showResult && !isCorrect && picked && <XCircle className="w-4 h-4 text-rose-500 shrink-0" />}
                              </button>
                            );
                          })}
                        </div>
                        {q.explanation && (
                          <p className="text-[11px] text-gray-600 bg-white rounded-xl px-3 py-2 border border-purple-50">
                            💡 {q.explanation}
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ol>

                {!detail.myAttempt && detail.quiz.status === "open" && (
                  <div className="flex justify-end pt-2">
                    <button
                      type="button"
                      onClick={() => void submit()}
                      disabled={busy}
                      className="px-6 py-2.5 rounded-2xl bg-primary hover:bg-primary-container text-white text-xs font-extrabold shadow-md shadow-primary/20 transition disabled:opacity-60"
                    >
                      {busy ? "Đang chấm điểm…" : "Nộp bài & Xem kết quả"}
                    </button>
                  </div>
                )}
              </div>

              {/* BẢNG XẾP HẠNG */}
              <div className="xl:col-span-4 rounded-3xl bg-white border border-purple-50 p-5 shadow-xs space-y-3">
                <h3 className="text-sm font-extrabold text-gray-900 flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-amber-500" /> Bảng xếp hạng ({detail.leaderboard.length})
                </h3>
                {detail.leaderboard.length === 0 ? (
                  <p className="text-xs text-gray-400 py-4 text-center">Chưa có ai nộp bài — hãy là người mở hàng!</p>
                ) : (
                  <ol className="space-y-2">
                    {detail.leaderboard.map((row, idx) => (
                      <li key={row.memberId} className="flex items-center justify-between gap-2 rounded-2xl bg-surface-container-low/60 px-3 py-2 text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className={cn("w-6 h-6 rounded-lg flex items-center justify-center font-extrabold text-[11px] shrink-0", idx === 0 ? "bg-amber-400 text-white" : idx === 1 ? "bg-gray-300 text-gray-800" : idx === 2 ? "bg-amber-700 text-white" : "bg-white text-gray-500")}>
                            {idx + 1}
                          </span>
                          <span className="font-bold text-gray-900 truncate">{row.displayName}</span>
                        </div>
                        <span className="font-extrabold text-primary shrink-0">
                          {row.score}/{row.total} <span className="text-[10px] text-gray-400 font-normal">({row.durationSec}s)</span>
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {/* CREATE QUIZ DRAWER */}
      <MobileDrawer open={createOpen} onOpenChange={setCreateOpen} title="Tạo bộ Đố vui mới" maxWidthClass="sm:max-w-2xl">
        <form onSubmit={saveQuiz} className="space-y-4">
          <div className="rounded-2xl bg-purple-50/70 border border-purple-100 p-3 space-y-2">
            <p className="text-[11px] font-extrabold text-primary uppercase">Nạp nhanh bộ câu hỏi mẫu</p>
            <div className="flex flex-wrap gap-1.5">
              {SAMPLE_QUIZ_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.key}
                  type="button"
                  onClick={() => applySample(tpl.key)}
                  className="px-3 py-1.5 rounded-xl bg-white border border-purple-200 text-xs font-bold text-gray-800 hover:border-primary"
                >
                  {tpl.title}
                </button>
              ))}
            </div>
            {canAiQuiz && (
              <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-purple-100">
                <div className="flex-1">
                  <CustomInput value={aiTopic} onChange={(e) => setAiTopic(e.target.value)} placeholder="Hoặc nhập chủ đề để AI gợi ý 5 câu hỏi (VD: Mùa Vọng, Tám Mối Phúc…)" />
                </div>
                <button
                  type="button"
                  onClick={() => void generateWithAi()}
                  disabled={aiBusy || !aiTopic.trim()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary text-white text-xs font-bold disabled:opacity-50 shrink-0"
                >
                  <Sparkles className="w-3.5 h-3.5" /> {aiBusy ? "AI đang soạn…" : "AI gợi ý"}
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Tiêu đề bộ đề *</label>
              <CustomInput value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="VD: Đố vui Tuần 3 Mùa Vọng" />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Chủ đề</label>
              <CustomSelect value={category} onChange={setCategory} options={CAT_OPTIONS} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Mô tả ngắn</label>
              <CustomInput value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Ghi chú ngắn cho anh em…" />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Thời gian tham khảo (giây)</label>
              <CustomInput value={timeLimitSec} onChange={(e) => setTimeLimitSec(e.target.value.replace(/\D/g, ""))} inputMode="numeric" />
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-gray-800">Danh sách câu hỏi ({questions.length})</span>
              <button
                type="button"
                onClick={() => setQuestions((p) => [...p, emptyQuestion()])}
                className="text-xs font-bold text-primary hover:underline"
              >
                + Thêm câu hỏi
              </button>
            </div>
            {questions.map((q, qi) => (
              <div key={qi} className="rounded-2xl border border-gray-200 p-3 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-primary">Câu {qi + 1}</span>
                  {questions.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setQuestions((p) => p.filter((_, i) => i !== qi))}
                      className="text-[11px] font-bold text-rose-600"
                    >
                      Xóa câu
                    </button>
                  )}
                </div>
                <CustomInput
                  value={q.question}
                  onChange={(e) => setQuestions((p) => p.map((x, i) => (i === qi ? { ...x, question: e.target.value } : x)))}
                  placeholder="Nội dung câu hỏi…"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {q.options.map((opt, oi) => (
                    <div key={oi} className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setQuestions((p) => p.map((x, i) => (i === qi ? { ...x, correctIndex: oi } : x)))}
                        className={cn(
                          "w-7 h-7 rounded-lg text-[11px] font-extrabold shrink-0 border",
                          q.correctIndex === oi ? "bg-emerald-600 border-emerald-600 text-white" : "bg-white border-gray-200 text-gray-500"
                        )}
                        title="Đặt làm đáp án đúng"
                      >
                        {String.fromCharCode(65 + oi)}
                      </button>
                      <div className="flex-1 min-w-0">
                        <CustomInput
                          value={opt}
                          onChange={(e) =>
                            setQuestions((p) =>
                              p.map((x, i) =>
                                i === qi ? { ...x, options: x.options.map((o, j) => (j === oi ? e.target.value : o)) } : x
                              )
                            )
                          }
                          placeholder={`Đáp án ${String.fromCharCode(65 + oi)}`}
                        />
                      </div>
                    </div>
                  ))}
                </div>
                <CustomInput
                  value={q.explanation}
                  onChange={(e) => setQuestions((p) => p.map((x, i) => (i === qi ? { ...x, explanation: e.target.value } : x)))}
                  placeholder="Giải thích đáp án (hiện sau khi nộp bài, tùy chọn)"
                />
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-700">Hủy</button>
            <button type="submit" disabled={busy} className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold disabled:opacity-60">
              {busy ? "Đang lưu…" : "Tạo & Mở bộ đề"}
            </button>
          </div>
        </form>
      </MobileDrawer>

      <ConfirmDialog
        isOpen={!!delQuizId}
        onClose={() => setDelQuizId(null)}
        onConfirm={async () => {
          if (!delQuizId) return;
          await quizApi.remove(delQuizId);
          setDelQuizId(null);
          setActiveId(null);
          await refreshQuizzes(null);
          showToast("success", "Đã xóa bộ đố vui.");
        }}
        title="Xóa bộ đố vui?"
        message="Xóa bộ đề này cùng toàn bộ bảng xếp hạng của nó?"
        confirmText="Xóa"
      />
    </div>
  );
}
