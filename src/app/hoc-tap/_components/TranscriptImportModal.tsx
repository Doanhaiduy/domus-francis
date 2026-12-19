"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ClipboardPaste,
  ExternalLink,
  FileUp,
  Loader2,
  Upload,
  X,
} from "lucide-react";
import NtuImportGuide, { NTU_GRADES_URL } from "./NtuImportGuide";
import { Portal } from "@/components/ui/Portal";
import { CustomSelect, CustomTextarea, CustomToggle } from "@/components/ui/FormControls";
import { useApp } from "@/lib/store";
import { errorMessage } from "@/lib/api";
import { cn } from "@/lib/utils";
import { academicApi } from "@/lib/data/academic";
import {
  parseTranscriptInput,
  type ParsedCourse,
  type ParsedSemester,
} from "@/lib/academic-import";
import type {
  AcademicMetaDto,
  BatchImportResult,
  GradeScaleDto,
  SemesterDto,
} from "@/lib/types/academic";

function estimateSemesterGpa(courses: ParsedCourse[], scale: GradeScaleDto | null | undefined) {
  let crAtt = 0;
  let w10 = 0;
  let w4 = 0;
  const bands = scale?.bands ?? [];
  for (const c of courses) {
    if (c.resultType !== "graded" || c.excludeFromGpa || c.officialTotalScore === null) continue;
    const score = Math.round(c.officialTotalScore * 10) / 10;
    const band = bands.find((b) => score >= b.minScore);
    const pts = band ? band.gpaPoints : 0;
    crAtt += c.credits;
    w10 += score * c.credits;
    w4 += pts * c.credits;
  }
  if (crAtt <= 0) return { gpa10: null, gpa4: null, credits: 0 };
  return {
    gpa10: Math.round((w10 / crAtt) * 100) / 100,
    gpa4: Math.round((w4 / crAtt) * 100) / 100,
    credits: Math.round(crAtt * 10) / 10,
  };
}

function matchSemester(p: ParsedSemester, list: SemesterDto[]): SemesterDto | undefined {
  return list.find((s) => s.yearCode === p.yearCode && s.code === p.semesterCode);
}

export default function TranscriptImportModal({
  open,
  meta,
  onClose,
  onImported,
}: {
  open: boolean;
  meta: AcademicMetaDto | undefined;
  onClose: () => void;
  onImported: () => void;
}) {
  const { showToast } = useApp();
  const [tab, setTab] = useState<"file" | "paste" | "guide">("file");
  const [rawText, setRawText] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [universityId, setUniversityId] = useState("");
  const [selectedKeys, setSelectedKeys] = useState<Record<string, boolean>>({});
  const [submitAfter, setSubmitAfter] = useState(false);
  const [skipExisting, setSkipExisting] = useState(true);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<BatchImportResult | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const parsed = useMemo(() => {
    if (!rawText.trim()) return null;
    return parseTranscriptInput(rawText);
  }, [rawText]);

  const activeScale =
    (universityId && meta?.scalesByUniversity?.[universityId]) || meta?.defaultScale || null;

  const autoPickUniversity = (isNtu: boolean) => {
    if (!meta?.universities.length) return;
    if (isNtu) {
      const ntu = meta.universities.find(
        (u) => u.code === "NTU" || u.name.toLowerCase().includes("nha trang")
      );
      if (ntu) {
        setUniversityId(ntu.id);
        return;
      }
    }
    if (!universityId && meta.profile?.universityId) {
      setUniversityId(meta.profile.universityId);
    }
  };

  const applyParsed = (text: string, name: string | null) => {
    setRawText(text);
    setFileName(name);
    setResult(null);
    const p = parseTranscriptInput(text);
    autoPickUniversity(p.source === "ntu_html");
    const nextSel: Record<string, boolean> = {};
    for (const s of p.semesters) {
      const matched = meta ? matchSemester(s, meta.semesters) : undefined;
      nextSel[`${s.yearCode}:${s.semesterCode}`] = !!matched;
    }
    setSelectedKeys(nextSel);
  };

  const onFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const text = await f.text();
      applyParsed(text, f.name);
    } catch {
      showToast("error", "Không đọc được file HTML. Hãy thử chọn lại file .html/.htm.");
    } finally {
      e.target.value = "";
    }
  };

  const doImport = async () => {
    if (!parsed || !meta) return;
    if (!universityId) {
      showToast("error", "Hãy chọn trường đại học trước khi nhập.");
      return;
    }
    const items = parsed.semesters
      .filter((s) => selectedKeys[`${s.yearCode}:${s.semesterCode}`])
      .map((s) => {
        const matched = matchSemester(s, meta.semesters);
        if (!matched) return null;
        return {
          semesterId: matched.id,
          subjects: s.courses.map((c) => ({
            code: c.code,
            name: c.name,
            credits: c.credits,
            processScore: c.processScore,
            midtermScore: c.midtermScore,
            finalScore: c.finalScore,
            secondFinalScore: c.secondFinalScore,
            officialTotalScore: c.officialTotalScore,
            resultType: c.resultType,
            excludeFromGpa: c.excludeFromGpa,
            isRetake: c.isRetake,
          })),
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    if (!items.length) {
      showToast("error", "Chọn ít nhất 1 học kỳ hợp lệ để nhập.");
      return;
    }

    setBusy(true);
    try {
      const res = await academicApi.batchImport({
        universityId,
        major: meta.profile?.major ?? null,
        studentCode: meta.profile?.studentCode ?? null,
        noEvidence: true,
        submit: submitAfter,
        skipExisting,
        semesters: items,
      });
      setResult(res);
      showToast(
        res.errors > 0 ? "warning" : "success",
        `Đã nhập: ${res.created} mới · ${res.updated} cập nhật · ${res.skipped} bỏ qua${res.errors ? ` · ${res.errors} lỗi` : ""}.`
      );
      onImported();
    } catch (e) {
      showToast("error", errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (!open) return null;

  const uniOptions = (meta?.universities ?? []).map((u) => ({
    value: u.id,
    label: u.name,
    subLabel: u.shortName ?? u.code,
  }));

  const selectedCount = parsed
    ? parsed.semesters.filter(
        (s) =>
          selectedKeys[`${s.yearCode}:${s.semesterCode}`] &&
          meta &&
          matchSemester(s, meta.semesters)
      ).length
    : 0;

  return (
    <Portal>
      <div
        onClick={onClose}
        className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs p-3 sm:p-5 animate-in fade-in duration-150"
      >
        <div className="flex min-h-full items-center justify-center">
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-3xl w-full shadow-2xl border border-purple-50 flex flex-col max-h-[90vh] overflow-hidden my-auto"
          >
            {/* Header */}
            <div className="p-5 border-b border-gray-100 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-purple-100 text-primary flex items-center justify-center shrink-0">
                  <Upload className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-black text-gray-900">
                    Nhập bảng điểm từ cổng trường (NTU / HTML)
                  </h3>
                  <p className="text-[11px] text-gray-500">
                    Xử lý ngay trên trình duyệt — không lưu file HTML hay mật khẩu lên máy chủ.
                  </p>
                </div>
              </div>
              <button onClick={onClose} className="p-1 rounded-lg text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto custom-scroll space-y-4 flex-1">
              {/* Tabs */}
              <div className="flex flex-wrap p-1 rounded-2xl bg-purple-50 border border-purple-100 gap-1 w-fit">
                <button
                  type="button"
                  onClick={() => setTab("file")}
                  className={cn(
                    "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition",
                    tab === "file" ? "bg-primary text-white shadow-xs" : "text-gray-600 hover:bg-white/70"
                  )}
                >
                  <FileUp className="w-3.5 h-3.5" /> Tải file HTML (NTU)
                </button>
                <button
                  type="button"
                  onClick={() => setTab("paste")}
                  className={cn(
                    "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition",
                    tab === "paste" ? "bg-primary text-white shadow-xs" : "text-gray-600 hover:bg-white/70"
                  )}
                >
                  <ClipboardPaste className="w-3.5 h-3.5" /> Dán bảng từ web / Excel
                </button>
                <button
                  type="button"
                  onClick={() => setTab("guide")}
                  className={cn(
                    "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition",
                    tab === "guide" ? "bg-primary text-white shadow-xs" : "text-gray-600 hover:bg-white/70"
                  )}
                >
                  <BookOpen className="w-3.5 h-3.5" /> Hướng dẫn tải file NTU
                </button>
              </div>

              {tab === "guide" ? (
                <NtuImportGuide onStartImport={() => setTab("file")} />
              ) : tab === "file" ? (
                <div className="p-5 rounded-2xl border-2 border-dashed border-purple-200 bg-purple-50/40 text-center space-y-3">
                  <p className="text-xs text-gray-700 leading-relaxed">
                    Mở trang điểm{" "}
                    <a
                      href={NTU_GRADES_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-0.5 font-mono font-bold text-primary hover:underline"
                    >
                      sinhvien.ntu.edu.vn/sinhvien/diem/xemketquahoctap
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>{" "}
                    → bấm <b>Ctrl + S</b> chọn <b>Webpage, HTML Only</b> → chọn file vừa lưu bên dưới.
                  </p>
                  <input
                    ref={fileRef}
                    type="file"
                    accept=".html,.htm,text/html"
                    onChange={onFilePick}
                    className="hidden"
                  />
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-white text-xs font-bold hover:bg-[#4d2dbf] transition"
                    >
                      <FileUp className="w-4 h-4" />
                      {fileName ? `Chọn lại (${fileName})` : "Chọn file HTML bảng điểm"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab("guide")}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white border border-purple-200 text-primary text-xs font-bold hover:bg-purple-50 transition"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      Xem hướng dẫn 4 bước (có ảnh) →
                    </button>
                  </div>
                </div>
              ) : (
                <CustomTextarea
                  label="Dán toàn bộ bảng điểm hoặc HTML sao chép từ cổng trường / Excel"
                  placeholder={"VD:\nHọc kỳ: 1 - Năm học: 2024 - 2025\nLập trình Web\t3\t8.5\nGiải tích 1\t3\t6.0\t7.5"}
                  rows={6}
                  value={rawText}
                  onChange={(e) => applyParsed(e.target.value, null)}
                />
              )}

              {/* Trường & Tùy chọn */}
              {tab !== "guide" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
                <CustomSelect
                  label="Trường Đại Học"
                  value={universityId}
                  onChange={setUniversityId}
                  options={uniOptions}
                  placeholder="-- Chọn trường --"
                />
                <div className="space-y-2 pt-1 sm:pt-5">
                  <CustomToggle
                    checked={skipExisting}
                    onChange={setSkipExisting}
                    label="Giữ nguyên bản nháp đã có"
                  />
                  <CustomToggle
                    checked={submitAfter}
                    onChange={setSubmitAfter}
                    label="Tự nộp luôn (không cần ảnh minh chứng)"
                  />
                </div>
              </div>
              )}

              {/* Cảnh báo / tóm tắt parse */}
              {tab !== "guide" && parsed && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="px-2.5 py-1 rounded-full bg-purple-100 text-purple-800 font-bold">
                      {parsed.semesters.length} học kỳ ·{" "}
                      {parsed.semesters.reduce((acc, s) => acc + s.courses.length, 0)} môn
                    </span>
                    {parsed.skippedZeroCredits > 0 && (
                      <span className="px-2.5 py-1 rounded-full bg-gray-100 text-gray-600 font-semibold">
                        Bỏ qua {parsed.skippedZeroCredits} môn 0 tín chỉ
                      </span>
                    )}
                    {activeScale && (
                      <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-semibold">
                        Thang: {activeScale.name.slice(0, 42)}
                      </span>
                    )}
                  </div>

                  {parsed.warnings.length > 0 && (
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
                      <p className="font-bold flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5" /> Lưu ý khi đọc dữ liệu:
                      </p>
                      {parsed.warnings.slice(0, 5).map((w, i) => (
                        <p key={i}>• {w}</p>
                      ))}
                    </div>
                  )}

                  {parsed.semesters.length === 0 ? (
                    <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
                      Chưa nhận diện được học phần nào. Hãy kiểm tra lại file HTML hoặc định dạng bảng dán vào.
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-72 overflow-y-auto custom-scroll pr-1">
                      {parsed.semesters.map((s) => {
                        const key = `${s.yearCode}:${s.semesterCode}`;
                        const matched = meta ? matchSemester(s, meta.semesters) : undefined;
                        const est = estimateSemesterGpa(s.courses, activeScale);
                        const repGpa4 = s.reported?.semesterGpa4 ?? null;
                        const exemptCount = s.courses.filter((c) => c.resultType !== "graded").length;
                        const condCount = s.courses.filter((c) => c.resultType === "graded" && c.excludeFromGpa).length;
                        const retakeCount = s.courses.filter((c) => c.isRetake).length;
                        const checked = !!selectedKeys[key] && !!matched;

                        return (
                          <div
                            key={key}
                            className={cn(
                              "p-3.5 rounded-2xl border transition flex items-start gap-3",
                              matched
                                ? checked
                                  ? "border-primary/40 bg-purple-50/40"
                                  : "border-gray-200 bg-white"
                                : "border-rose-200 bg-rose-50/40 opacity-80"
                            )}
                          >
                            <input
                              type="checkbox"
                              disabled={!matched}
                              checked={checked}
                              onChange={(e) =>
                                setSelectedKeys((prev) => ({ ...prev, [key]: e.target.checked }))
                              }
                              className="mt-1 w-4 h-4 rounded accent-primary"
                            />
                            <div className="flex-1 min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-xs font-extrabold text-gray-900">{s.label}</span>
                                <span className="text-[11px] font-mono text-gray-600">
                                  {s.courses.length} môn · {est.credits} TC tính GPA
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                                <span className="font-mono font-bold text-primary">
                                  Ước tính: {est.gpa4 !== null ? `${est.gpa4.toFixed(2)}/4` : "—"}
                                  {est.gpa10 !== null ? ` (${est.gpa10.toFixed(2)}/10)` : ""}
                                </span>
                                {repGpa4 !== null && (
                                  <span className="font-mono text-gray-500">
                                    • NTU báo: {repGpa4.toFixed(2)}/4
                                    {s.reported?.semesterGpa10 != null ? ` (${s.reported.semesterGpa10.toFixed(2)}/10)` : ""}
                                  </span>
                                )}
                              </div>
                              <div className="flex flex-wrap gap-1.5 text-[10px]">
                                {!matched && (
                                  <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 font-bold">
                                    Chưa có học kỳ này trên hệ thống
                                  </span>
                                )}
                                {exemptCount > 0 && (
                                  <span className="px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 font-semibold">
                                    {exemptCount} môn Miễn/Đạt/KĐ
                                  </span>
                                )}
                                {condCount > 0 && (
                                  <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 font-semibold">
                                    {condCount} môn không tính GPA
                                  </span>
                                )}
                                {retakeCount > 0 && (
                                  <span className="px-2 py-0.5 rounded-full bg-purple-100 text-purple-700 font-semibold">
                                    {retakeCount} môn học lại
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Kết quả sau khi nhập */}
              {result && (
                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2 text-xs">
                  <p className="font-bold text-emerald-900 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    Kết quả: {result.created} tạo mới · {result.updated} cập nhật · {result.skipped} bỏ qua · {result.errors} lỗi
                  </p>
                  <div className="space-y-1 max-h-36 overflow-y-auto custom-scroll">
                    {result.results.map((r, i) => (
                      <div key={i} className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-semibold text-gray-800">{r.label}</span>
                        <span
                          className={cn(
                            "font-bold",
                            r.status === "error"
                              ? "text-rose-600"
                              : r.status === "skipped"
                              ? "text-gray-500"
                              : "text-emerald-700"
                          )}
                        >
                          {r.status === "created"
                            ? "Đã tạo"
                            : r.status === "updated"
                            ? "Đã cập nhật"
                            : r.status === "skipped"
                            ? r.message ?? "Bỏ qua"
                            : r.message ?? "Lỗi"}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2 bg-gray-50/50">
              <span className="text-[11px] text-gray-500">
                Đã chọn <b>{selectedCount}</b> học kỳ để nhập
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-gray-600 hover:bg-gray-100"
                >
                  Đóng
                </button>
                <button
                  type="button"
                  disabled={busy || selectedCount === 0 || !universityId}
                  onClick={doImport}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-primary hover:bg-[#4d2dbf] text-white text-xs font-bold shadow-md shadow-purple-200 disabled:opacity-50"
                >
                  {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                  Nhập {selectedCount > 0 ? `${selectedCount} học kỳ` : ""}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Portal>
  );
}
