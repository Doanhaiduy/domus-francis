"use client";

import { MajorSelect } from "@/components/members/StudyFields";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { GraduationCap, X, Plus, Loader2, Send, Save, AlertTriangle, Info } from "lucide-react";
import { Portal } from "@/components/ui/Portal";
import { CustomInput, CustomSelect, CustomTextarea, ImageUploadDropzone } from "@/components/ui/FormControls";
import { useApp } from "@/lib/store";
import { errorMessage } from "@/lib/api";
import { academicApi } from "@/lib/data/academic";
import { STATUS_META, VISIBILITY_LABEL, semesterLabel } from "@/lib/academic-format";
import type {
  AcademicMetaDto,
  AcademicRecordDto,
  AcademicRecordInput,
  GoalsVisibility,
  SaveRecordResult,
} from "@/lib/types/academic";

interface Row {
  key: string;
  name: string;
  credits: string;
  processScore: string;
  midtermScore: string;
  finalScore: string;
  officialTotal: string;
  processWeightPct: string;
  midtermWeightPct: string;
  finalWeightPct: string;
}

const newKey = () => Math.random().toString(36).slice(2, 10);
const emptyRow = (): Row => ({
  key: newKey(),
  name: "",
  credits: "3",
  processScore: "",
  midtermScore: "",
  finalScore: "",
  officialTotal: "",
  processWeightPct: "",
  midtermWeightPct: "",
  finalWeightPct: "",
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

/** Tính điểm tổng kết xem trước trên form — đồng bộ công thức với app.tg_grade_record_compute(). */
function previewTotal(r: Row, scale?: { processWeightPct: number; finalWeightPct: number } | null): { value: number | null; source: "official" | "custom" | "default" | null } {
  const qt = n(r.processScore);
  const gk = n(r.midtermScore);
  const ck = n(r.finalScore);
  const tk = n(r.officialTotal);
  const wq = n(r.processWeightPct);
  const wg = n(r.midtermWeightPct);
  const wc = n(r.finalWeightPct);
  if ([qt, gk, ck, tk, wq, wg, wc].some((x) => Number.isNaN(x as number))) return { value: null, source: null };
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
  /** Bảng điểm cần sửa; null = tạo mới (nếu học kỳ đã có bảng điểm của mình thì tự chuyển sang sửa) */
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
    setRows(
      r.subjects.length
        ? r.subjects.map((x) => ({
            key: x.id,
            name: x.name,
            credits: s(x.credits),
            processScore: s(x.processScore),
            midtermScore: s(x.midtermScore),
            finalScore: s(x.finalScore),
            officialTotal: s(x.officialTotalScore),
            processWeightPct: s(x.processWeightPct),
            midtermWeightPct: s(x.midtermWeightPct),
            finalWeightPct: s(x.finalWeightPct),
          }))
        : [emptyRow()]
    );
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

  // Khởi tạo khi mở
  useEffect(() => {
    if (!open || !meta) {
      if (!open) loadedFor.current = null;
      return;
    }
    const key = editing?.id ?? "new";
    if (loadedFor.current === key) return;
    loadedFor.current = key;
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
    // Bảng điểm mới: trường/ngành/MSSV theo bảng điểm gần nhất của mình, nếu chưa có thì theo hồ sơ sinh viên
    const latest = [...ownRecords].sort((a, b) => b.semester.startsOn.localeCompare(a.semester.startsOn))[0];
    setRecordId(null);
    setSemesterId(current?.id ?? "");
    setUniversityId(latest?.university.id ?? meta.profile?.universityId ?? "");
    setMajor(latest?.major ?? meta.profile?.major ?? "");
    setStudentCode(latest?.studentCode ?? meta.profile?.studentCode ?? "");
    setRows([emptyRow(), emptyRow()]);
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
    // Học kỳ này đã có bảng điểm nháp của mình ⇒ mở bảng điểm đó để cập nhật (mỗi học kỳ một bảng điểm)
    if (existing && existing.id !== recordId && existing.can.edit) {
      loadRecord(existing);
      showToast("info", `Đã mở bảng điểm ${semesterLabel(existing.semester)} của bạn để cập nhật.`);
    }
  };

  if (!open) return null;

  const updateRow = (key: string, patch: Partial<Row>) => setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  const buildInput = (submit: boolean): AcademicRecordInput | string => {
    if (!semesterId) return "Chọn học kỳ.";
    if (!universityId) return "Chọn trường đại học.";
    const filled = rows.filter(
      (r) => r.name.trim() || r.processScore.trim() || r.midtermScore.trim() || r.finalScore.trim() || r.officialTotal.trim()
    );
    if (!filled.length) return "Vui lòng nhập ít nhất 1 môn học!";
    const subjects = [];
    for (const r of filled) {
      const name = r.name.trim();
      if (name.length < 2) return "Tên môn học tối thiểu 2 ký tự.";
      const credits = n(r.credits);
      if (credits === null || Number.isNaN(credits) || credits <= 0 || credits > 15) return `Số tín chỉ môn "${name}" phải trong khoảng 0,5 – 15.`;
      const processScore = n(r.processScore);
      const midtermScore = n(r.midtermScore);
      const finalScore = n(r.finalScore);
      const officialTotalScore = n(r.officialTotal);
      const processWeightPct = n(r.processWeightPct);
      const midtermWeightPct = n(r.midtermWeightPct);
      const finalWeightPct = n(r.finalWeightPct);
      if ([processScore, midtermScore, finalScore, officialTotalScore].some((x) => Number.isNaN(x as number))) return `Điểm môn "${name}" không hợp lệ.`;
      if ([processWeightPct, midtermWeightPct, finalWeightPct].some((x) => Number.isNaN(x as number) || (x !== null && (x < 0 || x > 100)))) {
        return `Tỷ lệ % của môn "${name}" phải nằm trong 0 – 100.`;
      }
      if ((processWeightPct ?? 0) + (midtermWeightPct ?? 0) + (finalWeightPct ?? 0) > 100) {
        return `Tổng tỷ lệ % của môn "${name}" không được vượt quá 100%.`;
      }
      if (processScore === null && midtermScore === null && finalScore === null && officialTotalScore === null) {
        return `Môn "${name}" chưa có điểm nào.`;
      }
      subjects.push({
        name,
        credits,
        processScore,
        midtermScore,
        finalScore,
        officialTotalScore,
        processWeightPct,
        midtermWeightPct,
        finalWeightPct,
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
        // Bản nháp đã lưu; ở lại biểu mẫu để bổ sung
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
  const universityOptions = (meta?.universities ?? []).map((u) => ({ value: u.id, label: u.name, subLabel: u.shortName ?? undefined }));
  const scale = meta?.defaultScale;

  return (
    <Portal>
      <div onClick={onClose} className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs p-3 sm:p-5 animate-in fade-in duration-150">
        <div className="flex min-h-full items-center justify-center">
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-3xl w-full shadow-2xl border border-purple-50 flex flex-col max-h-[90vh] overflow-hidden my-auto"
          >
            <div className="p-5 border-b border-gray-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <GraduationCap className="w-5 h-5 text-primary" />
                <div>
                  <h3 className="text-base font-black text-gray-900">{recordId ? "Cập Nhật Bảng Điểm Của Tôi" : "Điền Kết Quả Điểm Số"}</h3>
                  <p className="text-[11px] text-gray-500">
                    {meta?.me?.fullName ?? "Thành viên"} • Điểm QT, GK, Cuối kỳ linh hoạt theo % từng môn — ảnh minh chứng không bắt buộc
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
                <CustomInput label="Mã Số Sinh Viên (MSSV)" placeholder="VD: 20210892" value={studentCode} onChange={(e) => setStudentCode(e.target.value)} maxLength={40} />
              </div>

              {/* Danh sách môn */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <label className="text-xs font-bold text-gray-700">Danh sách môn học (QT, GK, Cuối kỳ &amp; % trọng số):</label>
                  <button type="button" onClick={() => setRows((p) => [...p, emptyRow()])} className="text-xs font-bold text-primary hover:underline flex items-center gap-1">
                    <Plus className="w-3.5 h-3.5" />
                    <span>Thêm môn</span>
                  </button>
                </div>
                <div className="space-y-2.5 max-h-96 overflow-y-auto custom-scroll p-2.5 bg-gray-50 rounded-2xl">
                  {rows.map((r, idx) => {
                    const pv = previewTotal(r, scale);
                    const hasCustomWeight = !!(r.processWeightPct.trim() || r.midtermWeightPct.trim() || r.finalWeightPct.trim());
                    const weightSum = (n(r.processWeightPct) || 0) + (n(r.midtermWeightPct) || 0) + (n(r.finalWeightPct) || 0);
                    return (
                      <div key={r.key} className="bg-white p-3 rounded-xl border border-gray-200 space-y-2.5">
                        {/* Hàng 1: Tên môn + tín chỉ + preset % + bỏ môn */}
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[10px] font-extrabold uppercase tracking-wide text-gray-400 w-10 shrink-0">Môn {idx + 1}</span>
                          <input
                            type="text"
                            placeholder="Tên môn học..."
                            value={r.name}
                            maxLength={200}
                            onChange={(e) => updateRow(r.key, { name: e.target.value })}
                            className="flex-1 min-w-[160px] p-1.5 rounded-lg border border-gray-200 text-xs font-semibold outline-none focus:border-primary"
                          />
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
                          <button
                            type="button"
                            onClick={() => setRows((p) => (p.length > 1 ? p.filter((x) => x.key !== r.key) : [emptyRow()]))}
                            className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg"
                            title="Bỏ môn này"
                            aria-label={`Bỏ môn ${idx + 1}`}
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {/* Preset % nhanh */}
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

                        {/* Hàng 2: 3 cột QT, GK, Cuối kỳ (mỗi cột kèm ô %) + Tổng kết live / TK trường */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          <div className="p-2 rounded-lg bg-purple-50/40 border border-purple-100/80 space-y-1">
                            <span className="block text-[10px] font-bold uppercase text-purple-700">Quá trình (QT)</span>
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                step="0.1"
                                min={0}
                                max={scale?.maxScore ?? 10}
                                placeholder="—"
                                title="Điểm quá trình (không bắt buộc)"
                                value={r.processScore}
                                onChange={(e) => updateRow(r.key, { processScore: e.target.value })}
                                className="flex-1 min-w-0 p-1.5 rounded-md border border-gray-200 bg-white text-xs text-center font-bold text-purple-700 outline-none"
                              />
                              <div className="flex items-center gap-0.5 w-14 shrink-0">
                                <input
                                  type="number"
                                  step="1"
                                  min={0}
                                  max={100}
                                  placeholder="%"
                                  title="Tỷ lệ % điểm QT"
                                  value={r.processWeightPct}
                                  onChange={(e) => updateRow(r.key, { processWeightPct: e.target.value })}
                                  className="w-full p-1 rounded-md border border-gray-200 bg-white text-[10px] text-center font-mono text-gray-600 outline-none"
                                />
                                <span className="text-[10px] text-gray-400">%</span>
                              </div>
                            </div>
                          </div>

                          <div className="p-2 rounded-lg bg-sky-50/40 border border-sky-100/80 space-y-1">
                            <span className="block text-[10px] font-bold uppercase text-sky-700">Giữa kỳ (GK)</span>
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                step="0.1"
                                min={0}
                                max={scale?.maxScore ?? 10}
                                placeholder="—"
                                title="Điểm giữa kỳ (không bắt buộc)"
                                value={r.midtermScore}
                                onChange={(e) => updateRow(r.key, { midtermScore: e.target.value })}
                                className="flex-1 min-w-0 p-1.5 rounded-md border border-gray-200 bg-white text-xs text-center font-bold text-sky-700 outline-none"
                              />
                              <div className="flex items-center gap-0.5 w-14 shrink-0">
                                <input
                                  type="number"
                                  step="1"
                                  min={0}
                                  max={100}
                                  placeholder="%"
                                  title="Tỷ lệ % điểm GK"
                                  value={r.midtermWeightPct}
                                  onChange={(e) => updateRow(r.key, { midtermWeightPct: e.target.value })}
                                  className="w-full p-1 rounded-md border border-gray-200 bg-white text-[10px] text-center font-mono text-gray-600 outline-none"
                                />
                                <span className="text-[10px] text-gray-400">%</span>
                              </div>
                            </div>
                          </div>

                          <div className="p-2 rounded-lg bg-indigo-50/40 border border-indigo-100/80 space-y-1">
                            <span className="block text-[10px] font-bold uppercase text-indigo-700">Cuối kỳ (CK)</span>
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                step="0.1"
                                min={0}
                                max={scale?.maxScore ?? 10}
                                placeholder="—"
                                title="Điểm cuối kỳ (không bắt buộc)"
                                value={r.finalScore}
                                onChange={(e) => updateRow(r.key, { finalScore: e.target.value })}
                                className="flex-1 min-w-0 p-1.5 rounded-md border border-gray-200 bg-white text-xs text-center font-bold text-indigo-700 outline-none"
                              />
                              <div className="flex items-center gap-0.5 w-14 shrink-0">
                                <input
                                  type="number"
                                  step="1"
                                  min={0}
                                  max={100}
                                  placeholder="%"
                                  title="Tỷ lệ % điểm Cuối kỳ"
                                  value={r.finalWeightPct}
                                  onChange={(e) => updateRow(r.key, { finalWeightPct: e.target.value })}
                                  className="w-full p-1 rounded-md border border-gray-200 bg-white text-[10px] text-center font-mono text-gray-600 outline-none"
                                />
                                <span className="text-[10px] text-gray-400">%</span>
                              </div>
                            </div>
                          </div>

                          <div className="p-2 rounded-lg bg-emerald-50/40 border border-emerald-100/80 space-y-1">
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[10px] font-bold uppercase text-emerald-700">Tổng kết</span>
                              {pv.value !== null && (
                                <span className="text-[11px] font-black font-mono text-emerald-700" title={pv.source === "official" ? "Theo điểm trường" : "Tự tính xem trước"}>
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
                              title="Điểm tổng kết chính thức của trường (tùy chọn — ưu tiên hơn công thức)"
                              value={r.officialTotal}
                              onChange={(e) => updateRow(r.key, { officialTotal: e.target.value })}
                              className="w-full p-1.5 rounded-md border border-gray-200 bg-white text-xs text-center font-bold text-gray-800 outline-none"
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <p className="mt-1.5 text-[10px] text-gray-500 leading-relaxed">
                  Môn không có QT hoặc GK thì để trống. Nếu không nhập %, hệ thống dùng mặc định
                  {scale ? ` (${scale.processWeightPct}% quá trình/giữa kỳ + ${scale.finalWeightPct}% cuối kỳ, thang ${scale.maxScore})` : ""}. Nếu có điểm tổng kết chính thức từ trường, nhập vào ô “TK trường”.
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
