"use client";

import { MajorSelect } from "@/components/members/StudyFields";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ClipboardPaste,
  GraduationCap,
  Info,
  Loader2,
  Plus,
  Save,
  Send,
  SlidersHorizontal,
  Table,
  X,
} from "lucide-react";
import { Portal } from "@/components/ui/Portal";
import {
  CustomInput,
  CustomSelect,
  CustomTextarea,
  ImageUploadDropzone,
} from "@/components/ui/FormControls";
import { useApp } from "@/lib/store";
import { errorMessage } from "@/lib/api";
import { cn } from "@/lib/utils";
import { academicApi } from "@/lib/data/academic";
import { parseTranscriptInput } from "@/lib/academic-import";
import { STATUS_META, VISIBILITY_LABEL, semesterLabel } from "@/lib/academic-format";
import type {
  AcademicMetaDto,
  AcademicRecordDto,
  AcademicRecordInput,
  CourseSuggestionDto,
  GoalsVisibility,
  GradeResultType,
  SaveRecordResult,
} from "@/lib/types/academic";

interface Row {
  key: string;
  code: string;
  name: string;
  credits: string;
  processScore: string;
  midtermScore: string;
  finalScore: string;
  secondFinalScore: string;
  officialTotal: string;
  processWeightPct: string;
  midtermWeightPct: string;
  finalWeightPct: string;
  resultType: GradeResultType;
  excludeFromGpa: boolean;
  isRetake: boolean;
}

const newKey = () => Math.random().toString(36).slice(2, 10);
const emptyRow = (): Row => ({
  key: newKey(),
  code: "",
  name: "",
  credits: "3",
  processScore: "",
  midtermScore: "",
  finalScore: "",
  secondFinalScore: "",
  officialTotal: "",
  processWeightPct: "",
  midtermWeightPct: "",
  finalWeightPct: "",
  resultType: "graded",
  excludeFromGpa: false,
  isRetake: false,
});
const s = (v: number | null | undefined) => (v === null || v === undefined ? "" : String(v));
const n = (v: string): number | null => {
  const t = v.trim().replace(",", ".");
  if (!t) return null;
  const x = Number(t);
  return Number.isFinite(x) ? x : NaN;
};

const WEIGHT_PRESETS: { label: string; qt: string; gk: string; ck: string }[] = [
  { label: "20/30/50", qt: "20", gk: "30", ck: "50" },
  { label: "10/30/60", qt: "10", gk: "30", ck: "60" },
  { label: "30/0/70", qt: "30", gk: "0", ck: "70" },
  { label: "0/0/100", qt: "0", gk: "0", ck: "100" },
];

const RESULT_TYPE_OPTIONS: { value: GradeResultType; label: string }[] = [
  { value: "graded", label: "Điểm số" },
  { value: "exempt", label: "Miễn" },
  { value: "pass", label: "Đạt (P)" },
  { value: "fail", label: "KĐ" },
];

/** Tính điểm tổng kết xem trước trên form — đồng bộ công thức với app.tg_grade_record_compute(). */
function previewTotal(
  r: Row,
  scale?: { processWeightPct: number; finalWeightPct: number } | null
): { value: number | null; source: "official" | "custom" | "default" | null } {
  if (r.resultType !== "graded") return { value: null, source: null };
  const qt = n(r.processScore);
  const gk = n(r.midtermScore);
  const c1 = n(r.finalScore);
  const c2 = n(r.secondFinalScore);
  const tk = n(r.officialTotal);
  const wq = n(r.processWeightPct);
  const wg = n(r.midtermWeightPct);
  const wc = n(r.finalWeightPct);
  if ([qt, gk, c1, c2, tk, wq, wg, wc].some((x) => Number.isNaN(x as number))) {
    return { value: null, source: null };
  }
  const ck = c1 !== null && c2 !== null ? Math.max(c1, c2) : (c2 ?? c1);
  if (tk !== null) return { value: Math.round(tk * 100) / 100, source: "official" };
  if (wq !== null || wg !== null || wc !== null) {
    const wSum = (qt !== null ? wq ?? 0 : 0) + (gk !== null ? wg ?? 0 : 0) + (ck !== null ? wc ?? 0 : 0);
    if (wSum > 0) {
      const sum = (qt !== null ? qt * (wq ?? 0) : 0) + (gk !== null ? gk * (wg ?? 0) : 0) + (ck !== null ? ck * (wc ?? 0) : 0);
      return { value: Math.round((sum / wSum) * 100) / 100, source: "custom" };
    }
    return ck !== null ? { value: Math.round(ck * 100) / 100, source: "custom" } : { value: null, source: null };
  }
  const pDef = scale?.processWeightPct ?? 40;
  const fDef = scale?.finalWeightPct ?? 60;
  if (qt === null && gk === null) return ck !== null ? { value: Math.round(ck * 100) / 100, source: "default" } : { value: null, source: null };
  if (ck === null) return { value: null, source: null };
  if (gk === null) return { value: Math.round(((qt! * pDef + ck * fDef) / 100) * 100) / 100, source: "default" };
  if (qt === null) return { value: Math.round(((gk * pDef + ck * fDef) / 100) * 100) / 100, source: "default" };
  return { value: Math.round(((qt * (pDef / 2) + gk * (pDef / 2) + ck * fDef) / 100) * 100) / 100, source: "default" };
}

export default function RecordFormModal({
  open,
  meta,
  ownRecords,
  editing,
  onClose,
  onSaved,
}: {
  open: boolean;
  meta: AcademicMetaDto | undefined;
  ownRecords: AcademicRecordDto[];
  editing: AcademicRecordDto | null;
  onClose: () => void;
  onSaved: (r: SaveRecordResult) => void;
}) {
  const { showToast } = useApp();
  const [recordId, setRecordId] = useState<string | null>(null);
  const [semesterId, setSemesterId] = useState("");
  const [universityId, setUniversityId] = useState("");
  const [major, setMajor] = useState("");
  const [studentCode, setStudentCode] = useState("");
  const [rows, setRows] = useState<Row[]>([emptyRow()]);
  const [entryMode, setEntryMode] = useState<"quick" | "detail">("quick");
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [evidenceFileId, setEvidenceFileId] = useState("");
  const [noEvidence, setNoEvidence] = useState(false);
  const [goals, setGoals] = useState("");
  const [difficulties, setDifficulties] = useState("");
  const [visibility, setVisibility] = useState<GoalsVisibility>("leadership");
  const [hasScholarship, setHasScholarship] = useState(false);
  const [scholarshipNote, setScholarshipNote] = useState("");
  const [supportNeeded, setSupportNeeded] = useState(false);
  const [supportSubject, setSupportSubject] = useState("");
  const [busy, setBusy] = useState<null | "draft" | "submit">(null);
  const [rejectNote, setRejectNote] = useState<string | null>(null);
  const loadedFor = useRef<string | null>(null);

  // Autocomplete môn học
  const [activeAcKey, setActiveAcKey] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<CourseSuggestionDto[]>([]);
  const acTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const ownBySemester = useMemo(() => new Map(ownRecords.map((r) => [r.semester.id, r])), [ownRecords]);
  const lockedHere = (() => {
    const r = ownBySemester.get(semesterId);
    return r && r.id !== recordId && !r.can.edit ? r : null;
  })();

  const loadRecord = (r: AcademicRecordDto) => {
    setRecordId(r.id);
    setSemesterId(r.semester.id);
    setUniversityId(r.university.id);
    setMajor(r.major ?? "");
    setStudentCode(r.studentCode ?? "");
    const mapped: Row[] = r.subjects.length
      ? r.subjects.map((x) => ({
          key: x.id,
          code: x.code ?? "",
          name: x.name,
          credits: s(x.credits),
          processScore: s(x.processScore),
          midtermScore: s(x.midtermScore),
          finalScore: s(x.finalScore),
          secondFinalScore: s(x.secondFinalScore),
          officialTotal: s(x.officialTotalScore),
          processWeightPct: s(x.processWeightPct),
          midtermWeightPct: s(x.midtermWeightPct),
          finalWeightPct: s(x.finalWeightPct),
          resultType: x.resultType ?? "graded",
          excludeFromGpa: !!x.excludeFromGpa,
          isRetake: !!x.isRetake,
        }))
      : [emptyRow()];
    setRows(mapped);
    const hasDetail = mapped.some((m) => m.processScore || m.midtermScore || m.finalScore || m.secondFinalScore);
    setEntryMode(hasDetail ? "detail" : "quick");
    setEvidenceFileId(r.evidence?.fileId ?? "");
    setNoEvidence(!!r.noEvidence);
    setGoals(r.goals?.goals ?? "");
    setDifficulties(r.goals?.difficulties ?? "");
    setVisibility(r.goals?.visibility ?? "leadership");
    setHasScholarship(r.hasScholarship);
    setScholarshipNote(r.scholarshipNote ?? "");
    setSupportNeeded(!!r.support);
    setSupportSubject(r.support?.subject ?? "");
    setRejectNote(r.rejectReason);
  };

  useEffect(() => {
    if (!open || !meta) {
      if (!open) loadedFor.current = null;
      return;
    }
    const key = editing?.id ?? "new";
    if (loadedFor.current === key) return;
    loadedFor.current = key;
    setPasteOpen(false);
    setPasteText("");
    setActiveAcKey(null);
    setSuggestions([]);
    if (editing) {
      loadRecord(editing);
      return;
    }
    const current = meta.semesters.find((x) => x.isCurrent) ?? meta.semesters[0];
    const existing = current ? ownBySemester.get(current.id) : undefined;
    if (existing && existing.can.edit) {
      loadRecord(existing);
      return;
    }
    const latest = [...ownRecords].sort((a, b) => b.semester.startsOn.localeCompare(a.semester.startsOn))[0];
    setRecordId(null);
    setSemesterId(current?.id ?? "");
    setUniversityId(latest?.university.id ?? meta.profile?.universityId ?? "");
    setMajor(latest?.major ?? meta.profile?.major ?? "");
    setStudentCode(latest?.studentCode ?? meta.profile?.studentCode ?? "");
    setRows([emptyRow(), emptyRow()]);
    setEntryMode("quick");
    setEvidenceFileId("");
    setNoEvidence(false);
    setGoals("");
    setDifficulties("");
    setVisibility("leadership");
    setHasScholarship(false);
    setScholarshipNote("");
    const openSupport = ownRecords.find((r) => r.support)?.support;
    setSupportNeeded(!!openSupport);
    setSupportSubject(openSupport?.subject ?? "");
    setRejectNote(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, meta, editing]);

  const changeSemester = (id: string) => {
    setSemesterId(id);
    const existing = ownBySemester.get(id);
    if (existing && existing.id !== recordId && existing.can.edit) {
      loadRecord(existing);
      showToast("info", `Đã mở bảng điểm ${semesterLabel(existing.semester)} của bạn để cập nhật.`);
    }
  };

  const triggerAutocomplete = (rowKey: string, query: string) => {
    setActiveAcKey(rowKey);
    if (acTimerRef.current) clearTimeout(acTimerRef.current);
    if (!universityId || query.trim().length < 2) {
      setSuggestions([]);
      return;
    }
    acTimerRef.current = setTimeout(async () => {
      try {
        const res = await academicApi.searchCourses(universityId, query.trim());
        setSuggestions(res);
      } catch {
        setSuggestions([]);
      }
    }, 220);
  };

  const applySuggestion = (rowKey: string, sug: CourseSuggestionDto) => {
    setRows((prev) =>
      prev.map((r) =>
        r.key === rowKey
          ? {
              ...r,
              code: sug.code ?? r.code,
              name: sug.name,
              credits: sug.defaultCredits ? String(sug.defaultCredits) : r.credits,
              excludeFromGpa: sug.excludedFromGpa ? true : r.excludeFromGpa,
            }
          : r
      )
    );
    setActiveAcKey(null);
    setSuggestions([]);
  };

  const applyInlinePaste = () => {
    if (!pasteText.trim()) return;
    const p = parseTranscriptInput(pasteText);
    const courses = p.semesters.flatMap((sm) => sm.courses);
    if (!courses.length) {
      showToast("error", "Không đọc được môn học nào. Thử dán dạng: Tên môn [Tab] Tín chỉ [Tab] Tổng kết.");
      return;
    }
    const newRows: Row[] = courses.map((c) => ({
      key: newKey(),
      code: c.code ?? "",
      name: c.name,
      credits: String(c.credits),
      processScore: s(c.processScore),
      midtermScore: s(c.midtermScore),
      finalScore: s(c.finalScore),
      secondFinalScore: s(c.secondFinalScore),
      officialTotal: s(c.officialTotalScore),
      processWeightPct: "",
      midtermWeightPct: "",
      finalWeightPct: "",
      resultType: c.resultType,
      excludeFromGpa: c.excludeFromGpa,
      isRetake: c.isRetake,
    }));
    setRows((prev) => {
      const kept = prev.filter((r) => r.name.trim());
      return [...kept, ...newRows];
    });
    setPasteText("");
    setPasteOpen(false);
    showToast("success", `Đã thêm nhanh ${newRows.length} môn học!`);
  };

  if (!open) return null;

  const updateRow = (key: string, patch: Partial<Row>) =>
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  const buildInput = (submit: boolean): AcademicRecordInput | string => {
    if (!semesterId) return "Chọn học kỳ.";
    if (!universityId) return "Chọn trường đại học.";
    const filled = rows.filter(
      (r) =>
        r.name.trim() ||
        r.code.trim() ||
        r.processScore.trim() ||
        r.midtermScore.trim() ||
        r.finalScore.trim() ||
        r.secondFinalScore.trim() ||
        r.officialTotal.trim()
    );
    if (!filled.length) return "Vui lòng nhập ít nhất 1 môn học!";
    const subjects = [];
    for (const r of filled) {
      const name = r.name.trim();
      if (name.length < 2) return "Tên môn học tối thiểu 2 ký tự.";
      const credits = n(r.credits);
      if (credits === null || Number.isNaN(credits) || credits <= 0 || credits > 15) {
        return `Số tín chỉ môn "${name}" phải trong khoảng 0,5 – 15.`;
      }
      const processScore = r.resultType === "graded" ? n(r.processScore) : null;
      const midtermScore = r.resultType === "graded" ? n(r.midtermScore) : null;
      const finalScore = r.resultType === "graded" ? n(r.finalScore) : null;
      const secondFinalScore = r.resultType === "graded" ? n(r.secondFinalScore) : null;
      const officialTotalScore = r.resultType === "graded" ? n(r.officialTotal) : null;
      const processWeightPct = n(r.processWeightPct);
      const midtermWeightPct = n(r.midtermWeightPct);
      const finalWeightPct = n(r.finalWeightPct);
      if ([processScore, midtermScore, finalScore, secondFinalScore, officialTotalScore].some((x) => Number.isNaN(x as number))) {
        return `Điểm môn "${name}" không hợp lệ.`;
      }
      if ([processWeightPct, midtermWeightPct, finalWeightPct].some((x) => Number.isNaN(x as number) || (x !== null && (x < 0 || x > 100)))) {
        return `Tỷ lệ % của môn "${name}" phải nằm trong 0 – 100.`;
      }
      if ((processWeightPct ?? 0) + (midtermWeightPct ?? 0) + (finalWeightPct ?? 0) > 100) {
        return `Tổng tỷ lệ % của môn "${name}" không được vượt quá 100%.`;
      }
      if (
        r.resultType === "graded" &&
        processScore === null &&
        midtermScore === null &&
        finalScore === null &&
        secondFinalScore === null &&
        officialTotalScore === null
      ) {
        return `Môn "${name}" chưa có điểm nào (hoặc đổi loại KQ sang Miễn / Đạt / KĐ).`;
      }
      subjects.push({
        code: r.code.trim() || null,
        name,
        credits,
        processScore,
        midtermScore,
        finalScore,
        secondFinalScore,
        officialTotalScore,
        processWeightPct,
        midtermWeightPct,
        finalWeightPct,
        resultType: r.resultType,
        excludeFromGpa: r.excludeFromGpa,
        isRetake: r.isRetake,
      });
    }
    if (supportNeeded && supportSubject.trim().length < 2) return "Nhập môn học cần phụ đạo.";
    return {
      semesterId,
      universityId,
      major: major.trim() || null,
      studentCode: studentCode.trim() || null,
      hasScholarship,
      scholarshipNote: hasScholarship ? scholarshipNote.trim() || null : null,
      subjects,
      evidenceFileId: noEvidence ? null : evidenceFileId || null,
      noEvidence,
      goals: goals.trim() || null,
      difficulties: difficulties.trim() || null,
      goalsVisibility: visibility,
      supportNeeded,
      supportSubject: supportNeeded ? supportSubject.trim() : null,
      submit,
    };
  };

  const save = async (submit: boolean) => {
    const input = buildInput(submit);
    if (typeof input === "string") {
      showToast("error", input);
      return;
    }
    if (submit && !noEvidence && !evidenceFileId) {
      showToast("error", "Cần tải ảnh minh chứng bảng điểm hoặc tích “Không có hình ảnh minh chứng” trước khi nộp.");
      return;
    }
    setBusy(submit ? "submit" : "draft");
    try {
      const res = recordId ? await academicApi.update(recordId, input) : await academicApi.create(input);
      if (res.submitError) {
        setRecordId(res.record.id);
        showToast("warning", `Đã lưu bản nháp nhưng chưa nộp được: ${res.submitError}`);
        onSaved(res);
        return;
      }
      showToast("success", submit ? "Đã nộp bảng điểm — chờ người quản lý xác minh." : "Đã lưu bản nháp bảng điểm.");
      onSaved(res);
      onClose();
    } catch (e) {
      showToast("error", errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const semesterOptions = (meta?.semesters ?? []).map((x) => {
    const own = ownBySemester.get(x.id);
    return {
      value: x.id,
      label: `${semesterLabel(x)}${x.isCurrent ? " (hiện tại)" : ""}`,
      subLabel: own ? `Đã có bảng điểm — ${STATUS_META[own.status].label}` : undefined,
    };
  });
  const universityOptions = (meta?.universities ?? []).map((u) => ({
    value: u.id,
    label: u.name,
    subLabel: u.shortName ?? undefined,
  }));
  const scale = (universityId && meta?.scalesByUniversity?.[universityId]) || meta?.defaultScale || null;

  return (
    <Portal>
      <div onClick={onClose} className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs p-3 sm:p-5 animate-in fade-in duration-150">
        <div className="flex min-h-full items-center justify-center">
          <div
            onClick={(e) => {
              e.stopPropagation();
              setActiveAcKey(null);
            }}
            className="bg-white rounded-3xl max-w-4xl w-full shadow-2xl border border-purple-50 flex flex-col max-h-[92vh] overflow-hidden my-auto"
          >
            <div className="p-5 border-b border-gray-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <GraduationCap className="w-5 h-5 text-primary" />
                <div>
                  <h3 className="text-base font-black text-gray-900">{recordId ? "Cập Nhật Bảng Điểm Của Tôi" : "Điền Kết Quả Điểm Số"}</h3>
                  <p className="text-[11px] text-gray-500">
                    {meta?.me?.fullName ?? "Thành viên"} • Hỗ trợ nhập nhanh, dán bảng Excel, thi lần 2, học lại &amp; môn Miễn/Đạt
                  </p>
                </div>
              </div>
              <button onClick={onClose} className="p-1 rounded-lg text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                save(false);
              }}
              className="p-5 space-y-4 overflow-y-auto custom-scroll flex-1"
            >
              {rejectNote && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-100 text-xs text-rose-800 flex gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    <b>Ghi chú của người xác minh:</b> {rejectNote}
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <CustomSelect label="Học kỳ" value={semesterId} onChange={changeSemester} options={semesterOptions} placeholder="-- Chọn học kỳ --" />
                <CustomSelect label="Trường Đại Học" value={universityId} onChange={setUniversityId} options={universityOptions} placeholder="-- Chọn trường --" />
              </div>

              {lockedHere && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-100 text-xs text-amber-800 flex gap-2">
                  <Info className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    Bạn đã có bảng điểm {semesterLabel(lockedHere.semester)} ({STATUS_META[lockedHere.status].label}).{" "}
                    {lockedHere.status === "submitted"
                      ? "Mở bảng điểm đó và bấm “Rút lại để sửa” nếu cần chỉnh."
                      : "Bảng điểm đã xác minh chỉ người quản lý mới mở lại được."}
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <MajorSelect label="Chuyên ngành" value={major} onChange={setMajor} />
                <CustomInput label="Mã Số Sinh Viên (MSSV)" placeholder="VD: 63130123" value={studentCode} onChange={(e) => setStudentCode(e.target.value)} maxLength={40} />
              </div>

              {/* Thanh chế độ nhập + Dán nhanh */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex p-1 rounded-xl bg-purple-50 border border-purple-100 gap-1">
                    <button
                      type="button"
                      onClick={() => setEntryMode("quick")}
                      className={cn(
                        "inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition",
                        entryMode === "quick" ? "bg-primary text-white" : "text-gray-600 hover:bg-white"
                      )}
                    >
                      <Table className="w-3.5 h-3.5" /> Nhập nhanh cuối kỳ
                    </button>
                    <button
                      type="button"
                      onClick={() => setEntryMode("detail")}
                      className={cn(
                        "inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition",
                        entryMode === "detail" ? "bg-primary text-white" : "text-gray-600 hover:bg-white"
                      )}
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" /> Chi tiết thành phần
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPasteOpen((v) => !v)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold hover:bg-amber-100 transition"
                    >
                      <ClipboardPaste className="w-3.5 h-3.5" /> Dán nhanh môn học
                    </button>
                    <button
                      type="button"
                      onClick={() => setRows((p) => [...p, emptyRow()])}
                      className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Thêm môn</span>
                    </button>
                  </div>
                </div>

                {pasteOpen && (
                  <div className="p-3 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-2">
                    <CustomTextarea
                      label="Dán danh sách môn từ Excel hoặc bảng cổng trường (mỗi dòng 1 môn)"
                      placeholder={"VD:\nLập trình Web\t3\t8.5\nGiải tích 1\t3\t6.0\t7.5\nGDTC 1\t1\tMiễn"}
                      rows={4}
                      value={pasteText}
                      onChange={(e) => setPasteText(e.target.value)}
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setPasteOpen(false)}
                        className="px-3 py-1.5 rounded-lg text-[11px] font-bold text-gray-600 hover:bg-white"
                      >
                        Đóng
                      </button>
                      <button
                        type="button"
                        onClick={applyInlinePaste}
                        className="px-3 py-1.5 rounded-lg bg-amber-600 text-white text-[11px] font-bold hover:bg-amber-700"
                      >
                        Chèn vào danh sách
                      </button>
                    </div>
                  </div>
                )}

                <div className="space-y-2 max-h-[420px] overflow-y-auto custom-scroll p-2.5 bg-gray-50 rounded-2xl">
                  {rows.map((r, idx) => {
                    const pv = previewTotal(r, scale);
                    const hasCustomWeight = !!(r.processWeightPct.trim() || r.midtermWeightPct.trim() || r.finalWeightPct.trim());
                    const weightSum = (n(r.processWeightPct) || 0) + (n(r.midtermWeightPct) || 0) + (n(r.finalWeightPct) || 0);
                    const showAc = activeAcKey === r.key && suggestions.length > 0;
                    const isGraded = r.resultType === "graded";

                    if (entryMode === "quick") {
                      return (
                        <div key={r.key} className="bg-white p-2.5 rounded-xl border border-gray-200 space-y-2">
                          <div className="grid grid-cols-12 gap-2 items-center">
                            <input
                              type="text"
                              placeholder="Mã HP"
                              value={r.code}
                              maxLength={40}
                              onChange={(e) => updateRow(r.key, { code: e.target.value })}
                              className="col-span-3 sm:col-span-2 p-1.5 rounded-lg border border-gray-200 text-[11px] font-mono outline-none focus:border-primary"
                            />
                            <div className="col-span-9 sm:col-span-4 relative" onClick={(e) => e.stopPropagation()}>
                              <input
                                type="text"
                                placeholder={`Tên môn ${idx + 1}...`}
                                value={r.name}
                                maxLength={200}
                                onChange={(e) => {
                                  updateRow(r.key, { name: e.target.value });
                                  triggerAutocomplete(r.key, e.target.value);
                                }}
                                onFocus={() => {
                                  if (r.name.trim().length >= 2) triggerAutocomplete(r.key, r.name);
                                }}
                                className="w-full p-1.5 rounded-lg border border-gray-200 text-xs font-semibold outline-none focus:border-primary"
                              />
                              {showAc && (
                                <div className="absolute left-0 right-0 top-full mt-1 z-30 bg-white border border-purple-100 rounded-xl shadow-lg max-h-48 overflow-y-auto">
                                  {suggestions.map((sg) => (
                                    <button
                                      key={sg.id}
                                      type="button"
                                      onClick={() => applySuggestion(r.key, sg)}
                                      className="w-full text-left px-3 py-2 text-xs hover:bg-purple-50 flex items-center justify-between gap-2"
                                    >
                                      <span className="font-semibold text-gray-800 truncate">
                                        {sg.code ? <span className="font-mono text-primary mr-1">{sg.code}</span> : null}
                                        {sg.name}
                                      </span>
                                      {sg.defaultCredits && <span className="text-[10px] text-gray-400 shrink-0">{sg.defaultCredits} TC</span>}
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
                            <input
                              type="number"
                              step="0.5"
                              min={0.5}
                              max={15}
                              placeholder="TC"
                              value={r.credits}
                              onChange={(e) => updateRow(r.key, { credits: e.target.value })}
                              className="col-span-3 sm:col-span-1 p-1.5 rounded-lg border border-gray-200 text-xs text-center outline-none focus:border-primary"
                            />
                            <div className="col-span-5 sm:col-span-2">
                              <CustomSelect
                                value={r.resultType}
                                onChange={(v) => updateRow(r.key, { resultType: v as GradeResultType })}
                                options={RESULT_TYPE_OPTIONS}
                              />
                            </div>
                            <div className="col-span-3 sm:col-span-2">
                              {isGraded ? (
                                <input
                                  type="number"
                                  step="0.1"
                                  min={0}
                                  max={scale?.maxScore ?? 10}
                                  placeholder="Tổng kết"
                                  value={r.officialTotal}
                                  onChange={(e) => updateRow(r.key, { officialTotal: e.target.value })}
                                  className="w-full p-1.5 rounded-lg border border-emerald-200 bg-emerald-50/40 text-xs text-center font-bold text-gray-900 outline-none focus:border-primary"
                                />
                              ) : (
                                <span className="block text-center text-[11px] font-bold text-sky-700 py-1.5 rounded-lg bg-sky-50">
                                  {r.resultType === "exempt" ? "Miễn" : r.resultType === "pass" ? "P" : "KĐ"}
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => setRows((p) => (p.length > 1 ? p.filter((x) => x.key !== r.key) : [emptyRow()]))}
                              className="col-span-1 p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg justify-self-center"
                              title="Bỏ môn này"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <div className="flex flex-wrap items-center gap-3 pl-0.5 text-[10px]">
                            <label className="inline-flex items-center gap-1 cursor-pointer text-gray-600">
                              <input
                                type="checkbox"
                                checked={r.isRetake}
                                onChange={(e) => updateRow(r.key, { isRetake: e.target.checked })}
                                className="accent-primary"
                              />
                              <span>Học lại / cải thiện</span>
                            </label>
                            <label className="inline-flex items-center gap-1 cursor-pointer text-gray-600">
                              <input
                                type="checkbox"
                                checked={r.excludeFromGpa}
                                onChange={(e) => updateRow(r.key, { excludeFromGpa: e.target.checked })}
                                className="accent-primary"
                              />
                              <span>Không tính GPA (GDTC/GDQP)</span>
                            </label>
                          </div>
                        </div>
                      );
                    }

                    // Chế độ chi tiết thành phần (QT / GK / CK / Lần 2 / %)
                    return (
                      <div key={r.key} className="bg-white p-3 rounded-xl border border-gray-200 space-y-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[10px] font-extrabold uppercase tracking-wide text-gray-400 w-10 shrink-0">Môn {idx + 1}</span>
                          <input
                            type="text"
                            placeholder="Mã HP"
                            value={r.code}
                            maxLength={40}
                            onChange={(e) => updateRow(r.key, { code: e.target.value })}
                            className="w-24 p-1.5 rounded-lg border border-gray-200 text-[11px] font-mono outline-none focus:border-primary"
                          />
                          <div className="flex-1 min-w-[160px] relative" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="text"
                              placeholder="Tên môn học..."
                              value={r.name}
                              maxLength={200}
                              onChange={(e) => {
                                updateRow(r.key, { name: e.target.value });
                                triggerAutocomplete(r.key, e.target.value);
                              }}
                              onFocus={() => {
                                if (r.name.trim().length >= 2) triggerAutocomplete(r.key, r.name);
                              }}
                              className="w-full p-1.5 rounded-lg border border-gray-200 text-xs font-semibold outline-none focus:border-primary"
                            />
                            {showAc && (
                              <div className="absolute left-0 right-0 top-full mt-1 z-30 bg-white border border-purple-100 rounded-xl shadow-lg max-h-48 overflow-y-auto">
                                {suggestions.map((sg) => (
                                  <button
                                    key={sg.id}
                                    type="button"
                                    onClick={() => applySuggestion(r.key, sg)}
                                    className="w-full text-left px-3 py-2 text-xs hover:bg-purple-50 flex items-center justify-between gap-2"
                                  >
                                    <span className="font-semibold text-gray-800 truncate">
                                      {sg.code ? <span className="font-mono text-primary mr-1">{sg.code}</span> : null}
                                      {sg.name}
                                    </span>
                                    {sg.defaultCredits && <span className="text-[10px] text-gray-400 shrink-0">{sg.defaultCredits} TC</span>}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                          <label className="flex items-center gap-1 text-[10px] font-bold text-gray-500">
                            <span>TC</span>
                            <input
                              type="number"
                              step="0.5"
                              min={0.5}
                              max={15}
                              placeholder="3"
                              value={r.credits}
                              onChange={(e) => updateRow(r.key, { credits: e.target.value })}
                              className="w-14 p-1.5 rounded-lg border border-gray-200 text-xs text-center outline-none focus:border-primary"
                            />
                          </label>
                          <div className="w-28">
                            <CustomSelect
                              value={r.resultType}
                              onChange={(v) => updateRow(r.key, { resultType: v as GradeResultType })}
                              options={RESULT_TYPE_OPTIONS}
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => setRows((p) => (p.length > 1 ? p.filter((x) => x.key !== r.key) : [emptyRow()]))}
                            className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg"
                            title="Bỏ môn này"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {isGraded && (
                          <>
                            <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                              <span className="text-gray-400 font-semibold">Tỷ lệ % (QT/GK/CK):</span>
                              {WEIGHT_PRESETS.map((pr) => (
                                <button
                                  key={pr.label}
                                  type="button"
                                  onClick={() => updateRow(r.key, { processWeightPct: pr.qt, midtermWeightPct: pr.gk, finalWeightPct: pr.ck })}
                                  className="px-2 py-0.5 rounded-md border border-purple-100 bg-purple-50/50 text-purple-700 font-bold hover:bg-purple-100 transition"
                                >
                                  {pr.label}
                                </button>
                              ))}
                              {hasCustomWeight && (
                                <span className={weightSum > 100 ? "text-rose-600 font-bold ml-auto" : "text-gray-500 font-mono ml-auto"}>
                                  Tổng: {weightSum}%
                                </span>
                              )}
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                              <div className="p-2 rounded-lg bg-purple-50/40 border border-purple-100/80 space-y-1">
                                <span className="block text-[10px] font-bold uppercase text-purple-700">QT</span>
                                <div className="flex items-center gap-1">
                                  <input
                                    type="number"
                                    step="0.1"
                                    min={0}
                                    max={scale?.maxScore ?? 10}
                                    placeholder="—"
                                    value={r.processScore}
                                    onChange={(e) => updateRow(r.key, { processScore: e.target.value })}
                                    className="flex-1 min-w-0 p-1.5 rounded-md border border-gray-200 bg-white text-xs text-center font-bold text-purple-700 outline-none"
                                  />
                                  <input
                                    type="number"
                                    step="1"
                                    min={0}
                                    max={100}
                                    placeholder="%"
                                    value={r.processWeightPct}
                                    onChange={(e) => updateRow(r.key, { processWeightPct: e.target.value })}
                                    className="w-11 p-1 rounded-md border border-gray-200 bg-white text-[10px] text-center font-mono text-gray-600 outline-none"
                                  />
                                </div>
                              </div>

                              <div className="p-2 rounded-lg bg-sky-50/40 border border-sky-100/80 space-y-1">
                                <span className="block text-[10px] font-bold uppercase text-sky-700">GK</span>
                                <div className="flex items-center gap-1">
                                  <input
                                    type="number"
                                    step="0.1"
                                    min={0}
                                    max={scale?.maxScore ?? 10}
                                    placeholder="—"
                                    value={r.midtermScore}
                                    onChange={(e) => updateRow(r.key, { midtermScore: e.target.value })}
                                    className="flex-1 min-w-0 p-1.5 rounded-md border border-gray-200 bg-white text-xs text-center font-bold text-sky-700 outline-none"
                                  />
                                  <input
                                    type="number"
                                    step="1"
                                    min={0}
                                    max={100}
                                    placeholder="%"
                                    value={r.midtermWeightPct}
                                    onChange={(e) => updateRow(r.key, { midtermWeightPct: e.target.value })}
                                    className="w-11 p-1 rounded-md border border-gray-200 bg-white text-[10px] text-center font-mono text-gray-600 outline-none"
                                  />
                                </div>
                              </div>

                              <div className="p-2 rounded-lg bg-indigo-50/40 border border-indigo-100/80 space-y-1">
                                <span className="block text-[10px] font-bold uppercase text-indigo-700">CK L1</span>
                                <div className="flex items-center gap-1">
                                  <input
                                    type="number"
                                    step="0.1"
                                    min={0}
                                    max={scale?.maxScore ?? 10}
                                    placeholder="—"
                                    value={r.finalScore}
                                    onChange={(e) => updateRow(r.key, { finalScore: e.target.value })}
                                    className="flex-1 min-w-0 p-1.5 rounded-md border border-gray-200 bg-white text-xs text-center font-bold text-indigo-700 outline-none"
                                  />
                                  <input
                                    type="number"
                                    step="1"
                                    min={0}
                                    max={100}
                                    placeholder="%"
                                    value={r.finalWeightPct}
                                    onChange={(e) => updateRow(r.key, { finalWeightPct: e.target.value })}
                                    className="w-11 p-1 rounded-md border border-gray-200 bg-white text-[10px] text-center font-mono text-gray-600 outline-none"
                                  />
                                </div>
                              </div>

                              <div className="p-2 rounded-lg bg-amber-50/40 border border-amber-100/80 space-y-1">
                                <span className="block text-[10px] font-bold uppercase text-amber-700">Thi L2</span>
                                <input
                                  type="number"
                                  step="0.1"
                                  min={0}
                                  max={scale?.maxScore ?? 10}
                                  placeholder="—"
                                  value={r.secondFinalScore}
                                  onChange={(e) => updateRow(r.key, { secondFinalScore: e.target.value })}
                                  className="w-full p-1.5 rounded-md border border-gray-200 bg-white text-xs text-center font-bold text-amber-700 outline-none"
                                />
                              </div>

                              <div className="p-2 rounded-lg bg-emerald-50/40 border border-emerald-100/80 space-y-1">
                                <div className="flex items-center justify-between gap-1">
                                  <span className="text-[10px] font-bold uppercase text-emerald-700">Tổng kết</span>
                                  {pv.value !== null && (
                                    <span className="text-[11px] font-black font-mono text-emerald-700">
                                      {pv.value.toFixed(2)}
                                    </span>
                                  )}
                                </div>
                                <input
                                  type="number"
                                  step="0.1"
                                  min={0}
                                  max={scale?.maxScore ?? 10}
                                  placeholder="TK trường"
                                  value={r.officialTotal}
                                  onChange={(e) => updateRow(r.key, { officialTotal: e.target.value })}
                                  className="w-full p-1.5 rounded-md border border-gray-200 bg-white text-xs text-center font-bold text-gray-800 outline-none"
                                />
                              </div>
                            </div>
                          </>
                        )}

                        <div className="flex flex-wrap items-center gap-3 text-[10px]">
                          <label className="inline-flex items-center gap-1 cursor-pointer text-gray-600">
                            <input
                              type="checkbox"
                              checked={r.isRetake}
                              onChange={(e) => updateRow(r.key, { isRetake: e.target.checked })}
                              className="accent-primary"
                            />
                            <span>Học lại / cải thiện</span>
                          </label>
                          <label className="inline-flex items-center gap-1 cursor-pointer text-gray-600">
                            <input
                              type="checkbox"
                              checked={r.excludeFromGpa}
                              onChange={(e) => updateRow(r.key, { excludeFromGpa: e.target.checked })}
                              className="accent-primary"
                            />
                            <span>Không tính GPA (môn điều kiện)</span>
                          </label>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <p className="text-[10px] text-gray-500 leading-relaxed">
                  {scale ? `Đang áp dụng thang: ${scale.name} (${scale.processWeightPct}% QT/GK + ${scale.finalWeightPct}% CK, thang ${scale.maxScore}). ` : ""}
                  Khi có điểm thi Lần 2, hệ thống tự lấy điểm cao hơn giữa Lần 1 và Lần 2.
                </p>
              </div>

              {/* Minh chứng */}
              <div className="space-y-2.5 p-3.5 rounded-2xl bg-gray-50/80 border border-gray-200">
                <label className="flex items-start gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={noEvidence}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setNoEvidence(next);
                      if (next) setEvidenceFileId("");
                    }}
                    className="mt-0.5 w-4 h-4 rounded accent-primary"
                  />
                  <span className="text-xs text-gray-700 leading-snug">
                    <b className="text-gray-900">Không có hình ảnh minh chứng</b>
                    <span className="block text-[11px] text-gray-500">Tích vào đây nếu bạn chưa chụp hoặc không có ảnh bảng điểm — vẫn nộp xác minh được bình thường.</span>
                  </span>
                </label>
                {!noEvidence && (
                  <ImageUploadDropzone
                    bucket="academic-evidence"
                    allowPdf
                    label="Ảnh Minh Chứng Bảng Điểm / Cổng Đào Tạo (không bắt buộc)"
                    placeholder="Kéo thả ảnh chụp màn hình bảng điểm hoặc nhấp để chọn tệp từ máy..."
                    helperText="Ảnh chụp cổng sinh viên hoặc giấy xác nhận điểm (JPG, PNG, WEBP, PDF)."
                    value={evidenceFileId}
                    onChange={(id) => {
                      setEvidenceFileId(id);
                      if (id) setNoEvidence(false);
                    }}
                  />
                )}
              </div>

              {/* Nguyện vọng */}
              <CustomTextarea
                label="Nguyện vọng / Mục tiêu học tập"
                placeholder="VD: Mục tiêu đạt học bổng; tham gia nghiên cứu khoa học..."
                value={goals}
                onChange={(e) => setGoals(e.target.value)}
                maxLength={2000}
                rows={2}
              />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <CustomTextarea
                    label="Khó khăn (không bắt buộc)"
                    placeholder="VD: Lịch thực tập dày, cần sắp xếp giờ học nhóm..."
                    value={difficulties}
                    onChange={(e) => setDifficulties(e.target.value)}
                    maxLength={2000}
                    rows={2}
                  />
                </div>
                <CustomSelect
                  label="Ai được xem nguyện vọng?"
                  value={visibility}
                  onChange={(v) => setVisibility(v as GoalsVisibility)}
                  options={(Object.keys(VISIBILITY_LABEL) as GoalsVisibility[]).map((k) => ({ value: k, label: VISIBILITY_LABEL[k] }))}
                />
              </div>

              {/* Học bổng & phụ đạo */}
              <div className="grid grid-cols-2 gap-3 pt-1">
                <label className="flex items-center gap-2 p-3 bg-amber-50/60 rounded-xl border border-amber-100 cursor-pointer">
                  <input type="checkbox" checked={hasScholarship} onChange={(e) => setHasScholarship(e.target.checked)} className="w-4 h-4 text-primary rounded accent-primary" />
                  <span className="text-xs font-bold text-amber-900">Đạt học bổng</span>
                </label>
                <label className="flex items-center gap-2 p-3 bg-rose-50/60 rounded-xl border border-rose-100 cursor-pointer">
                  <input type="checkbox" checked={supportNeeded} onChange={(e) => setSupportNeeded(e.target.checked)} className="w-4 h-4 text-primary rounded accent-primary" />
                  <span className="text-xs font-bold text-rose-900">Cần phụ đạo kèm</span>
                </label>
              </div>
              {hasScholarship && (
                <CustomInput
                  label="Tên / loại học bổng"
                  placeholder="VD: Học bổng khuyến khích học tập loại Giỏi"
                  value={scholarshipNote}
                  onChange={(e) => setScholarshipNote(e.target.value)}
                  maxLength={500}
                />
              )}
              {supportNeeded && (
                <CustomInput
                  label="Môn học cụ thể cần anh lớn phụ đạo"
                  placeholder="VD: Giải tích 2, Kinh tế lượng..."
                  value={supportSubject}
                  onChange={(e) => setSupportSubject(e.target.value)}
                  maxLength={200}
                />
              )}
              {supportNeeded && (
                <p className="-mt-2 text-[10px] text-gray-500">Yêu cầu phụ đạo được gửi tới người quản lý để ghép cặp — điểm số của bạn không được chia sẻ cho người kèm.</p>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t border-gray-100">
                <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl text-xs font-bold text-gray-600 hover:bg-gray-100">
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  disabled={!!busy || !!lockedHere}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-50 hover:bg-purple-100 text-primary text-xs font-bold border border-purple-200 transition active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {busy === "draft" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  Lưu nháp
                </button>
                <button
                  type="button"
                  disabled={!!busy || !!lockedHere}
                  onClick={() => save(true)}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-primary hover:bg-[#4d2dbf] text-white text-xs font-bold shadow-md shadow-purple-200 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {busy === "submit" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                  Lưu &amp; Nộp Xác Minh
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </Portal>
  );
}
