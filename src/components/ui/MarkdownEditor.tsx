"use client";

import React, { useCallback, useRef, useState } from "react";
import {
  Bold,
  Code,
  Eye,
  Heading2,
  Heading3,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Pencil,
  Quote,
} from "lucide-react";
import { AnnouncementMarkdown } from "@/components/ui/AnnouncementMarkdown";
import { cn } from "@/lib/utils";

const toolBtn =
  "p-1.5 sm:p-2 rounded-lg text-gray-600 hover:bg-purple-50 hover:text-primary transition disabled:opacity-40";

interface MarkdownEditorProps {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  rows?: number;
  maxLength?: number;
  required?: boolean;
  id?: string;
}

export function MarkdownEditor({
  label,
  value,
  onChange,
  placeholder = "Nhập nội dung...",
  rows = 8,
  maxLength = 20000,
  required,
  id,
}: MarkdownEditorProps) {
  const [tab, setTab] = useState<"write" | "preview">("write");
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkLabel, setLinkLabel] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const savedSel = useRef<{ start: number; end: number }>({ start: 0, end: 0 });
  const taRef = useRef<HTMLTextAreaElement>(null);

  const applyEdit = useCallback(
    (fn: (v: string, start: number, end: number) => { value: string; start: number; end: number }) => {
      const ta = taRef.current;
      const start = ta ? ta.selectionStart : value.length;
      const end = ta ? ta.selectionEnd : value.length;
      const r = fn(value, start, end);
      onChange(r.value.slice(0, maxLength));
      setTab("write");
      requestAnimationFrame(() => {
        const el = taRef.current;
        if (!el) return;
        el.focus();
        el.setSelectionRange(r.start, r.end);
      });
    },
    [value, onChange, maxLength]
  );

  const wrap = (before: string, after: string, fallback: string) =>
    applyEdit((v, s, e) => {
      const sel = v.slice(s, e) || fallback;
      return {
        value: v.slice(0, s) + before + sel + after + v.slice(e),
        start: s + before.length,
        end: s + before.length + sel.length,
      };
    });

  const prefixLines = (prefix: (index: number) => string, fallback: string) =>
    applyEdit((v, s, e) => {
      const lineStart = v.lastIndexOf("\n", s - 1) + 1;
      const rawEnd = v.indexOf("\n", e);
      const lineEnd = rawEnd === -1 ? v.length : rawEnd;
      const block = v.slice(lineStart, lineEnd) || fallback;
      const out = block
        .split("\n")
        .map((line, i) => prefix(i) + line)
        .join("\n");
      return {
        value: v.slice(0, lineStart) + out + v.slice(lineEnd),
        start: lineStart,
        end: lineStart + out.length,
      };
    });

  const insertRule = () =>
    applyEdit((v, s, e) => {
      const before = v.slice(0, s);
      const lead = before.length === 0 || before.endsWith("\n\n") ? "" : before.endsWith("\n") ? "\n" : "\n\n";
      const ins = `${lead}---\n\n`;
      return {
        value: before + ins + v.slice(e),
        start: s + ins.length,
        end: s + ins.length,
      };
    });

  const openLinkBar = () => {
    const ta = taRef.current;
    const s = ta ? ta.selectionStart : value.length;
    const e = ta ? ta.selectionEnd : value.length;
    savedSel.current = { start: s, end: e };
    const selected = value.slice(s, e).trim();
    if (/^(https?:\/\/|\/)/i.test(selected)) {
      setLinkUrl(selected);
      setLinkLabel("");
    } else {
      setLinkLabel(selected);
      setLinkUrl("https://");
    }
    setLinkOpen(true);
    setTab("write");
  };

  const closeLinkBar = () => {
    setLinkOpen(false);
    requestAnimationFrame(() => {
      const el = taRef.current;
      if (el) {
        el.focus();
        el.setSelectionRange(savedSel.current.start, savedSel.current.end);
      }
    });
  };

  const insertLink = () => {
    const rawUrl = linkUrl.trim();
    if (!rawUrl || rawUrl === "https://" || rawUrl === "http://") {
      closeLinkBar();
      return;
    }
    const labelText = linkLabel.trim() || rawUrl;
    const md = `[${labelText}](${rawUrl})`;
    const { start, end } = savedSel.current;
    const nextValue = (value.slice(0, start) + md + value.slice(end)).slice(0, maxLength);
    onChange(nextValue);
    setLinkOpen(false);
    requestAnimationFrame(() => {
      const el = taRef.current;
      if (!el) return;
      el.focus();
      const pos = Math.min(start + md.length, nextValue.length);
      el.setSelectionRange(pos, pos);
    });
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === "b") {
      e.preventDefault();
      wrap("**", "**", "chữ đậm");
    } else if (k === "i") {
      e.preventDefault();
      wrap("*", "*", "chữ nghiêng");
    } else if (k === "k") {
      e.preventDefault();
      openLinkBar();
    }
  };

  const onLinkInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      insertLink();
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      e.nativeEvent.stopImmediatePropagation();
      closeLinkBar();
    }
  };

  const minHeightPx = Math.max(rows * 24, 180);

  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={id} className="block text-xs font-bold text-gray-700">
          {label}
        </label>
      )}

      <div className="rounded-2xl border border-gray-200 bg-white overflow-hidden focus-within:ring-2 focus-within:ring-purple-200 focus-within:border-purple-400 transition">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-2 border-b border-purple-50 bg-surface-container-low/60">
          <div className="flex flex-wrap items-center gap-0.5" role="toolbar" aria-label="Định dạng nội dung">
            <button type="button" className={toolBtn} title="Tiêu đề mục (##)" aria-label="Tiêu đề mục" onClick={() => prefixLines(() => "## ", "Tiêu đề mục")}>
              <Heading2 className="w-4 h-4" />
            </button>
            <button type="button" className={toolBtn} title="Tiêu đề nhỏ (###)" aria-label="Tiêu đề nhỏ" onClick={() => prefixLines(() => "### ", "Tiêu đề nhỏ")}>
              <Heading3 className="w-4 h-4" />
            </button>
            <span className="w-px h-4 bg-gray-200 mx-1" />
            <button type="button" className={toolBtn} title="In đậm (Ctrl+B)" aria-label="In đậm" onClick={() => wrap("**", "**", "chữ đậm")}>
              <Bold className="w-4 h-4" />
            </button>
            <button type="button" className={toolBtn} title="In nghiêng (Ctrl+I)" aria-label="In nghiêng" onClick={() => wrap("*", "*", "chữ nghiêng")}>
              <Italic className="w-4 h-4" />
            </button>
            <button type="button" className={toolBtn} title="Mã / phím tắt" aria-label="Mã hoặc phím tắt" onClick={() => wrap("`", "`", "Ctrl + S")}>
              <Code className="w-4 h-4" />
            </button>
            <button
              type="button"
              className={cn(toolBtn, linkOpen && "bg-purple-100 text-primary")}
              title="Chèn liên kết (Ctrl+K)"
              aria-label="Chèn liên kết"
              onClick={() => (linkOpen ? closeLinkBar() : openLinkBar())}
            >
              <Link2 className="w-4 h-4" />
            </button>
            <span className="w-px h-4 bg-gray-200 mx-1" />
            <button type="button" className={toolBtn} title="Danh sách gạch đầu dòng" aria-label="Danh sách gạch đầu dòng" onClick={() => prefixLines(() => "- ", "Ý thứ nhất")}>
              <List className="w-4 h-4" />
            </button>
            <button type="button" className={toolBtn} title="Danh sách đánh số" aria-label="Danh sách đánh số" onClick={() => prefixLines((i) => `${i + 1}. `, "Bước thứ nhất")}>
              <ListOrdered className="w-4 h-4" />
            </button>
            <button type="button" className={toolBtn} title="Khung lưu ý / trích dẫn (>)" aria-label="Khung lưu ý hoặc trích dẫn" onClick={() => prefixLines(() => "> ", "Nội dung lưu ý")}>
              <Quote className="w-4 h-4" />
            </button>
            <button type="button" className={toolBtn} title="Đường kẻ ngang (---)" aria-label="Đường kẻ ngang" onClick={insertRule}>
              <Minus className="w-4 h-4" />
            </button>
          </div>

          <div className="inline-flex p-0.5 rounded-lg bg-gray-100 shrink-0">
            <button
              type="button"
              onClick={() => setTab("write")}
              className={cn(
                "px-2.5 py-1 rounded-md text-[11px] font-bold inline-flex items-center gap-1 transition",
                tab === "write" ? "bg-white text-primary shadow-xs" : "text-gray-500 hover:text-gray-700"
              )}
            >
              <Pencil className="w-3 h-3" /> Soạn
            </button>
            <button
              type="button"
              onClick={() => {
                setLinkOpen(false);
                setTab("preview");
              }}
              className={cn(
                "px-2.5 py-1 rounded-md text-[11px] font-bold inline-flex items-center gap-1 transition",
                tab === "preview" ? "bg-white text-primary shadow-xs" : "text-gray-500 hover:text-gray-700"
              )}
            >
              <Eye className="w-3 h-3" /> Xem trước
            </button>
          </div>
        </div>

        {/* Inline link bar */}
        {linkOpen && tab === "write" && (
          <div className="px-3 py-2.5 bg-purple-50/70 border-b border-purple-100 flex flex-col sm:flex-row sm:items-center gap-2">
            <input
              type="text"
              value={linkLabel}
              onChange={(e) => setLinkLabel(e.target.value)}
              onKeyDown={onLinkInputKeyDown}
              placeholder="Chữ hiển thị (vd: Cổng điểm NTU)"
              aria-label="Chữ hiển thị liên kết"
              className="flex-1 min-w-0 px-3 py-1.5 rounded-lg border border-purple-200 bg-white text-xs text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-200"
            />
            <input
              type="text"
              autoFocus
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              onKeyDown={onLinkInputKeyDown}
              placeholder="https://… hoặc /hoc-tap"
              aria-label="Đường dẫn liên kết"
              className="flex-1 min-w-0 px-3 py-1.5 rounded-lg border border-purple-200 bg-white text-xs text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-200"
            />
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={insertLink}
                className="px-3 py-1.5 rounded-lg bg-primary text-white text-xs font-bold hover:bg-primary-container transition"
              >
                Chèn liên kết
              </button>
              <button
                type="button"
                onClick={closeLinkBar}
                className="px-2.5 py-1.5 rounded-lg text-xs font-bold text-gray-500 hover:bg-white transition"
              >
                Hủy
              </button>
            </div>
          </div>
        )}

        {/* Body */}
        {tab === "write" ? (
          <textarea
            ref={taRef}
            id={id}
            required={required}
            maxLength={maxLength}
            rows={rows}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder={placeholder}
            style={{ minHeight: `${minHeightPx}px` }}
            className="w-full px-3.5 py-3 bg-white text-xs sm:text-sm text-gray-900 placeholder-gray-400 leading-relaxed focus:outline-none resize-y block"
          />
        ) : (
          <div
            style={{ minHeight: `${minHeightPx}px` }}
            className="px-4 py-3.5 bg-surface/40 overflow-y-auto max-h-[420px]"
            aria-label="Xem trước nội dung"
          >
            {value.trim() ? (
              <AnnouncementMarkdown source={value} />
            ) : (
              <p className="text-xs sm:text-sm text-gray-400 italic">Chưa có nội dung để xem trước.</p>
            )}
          </div>
        )}

        {/* Footer */}
        <div className="px-3 py-1.5 border-t border-purple-50 bg-surface-container-low/40 flex flex-wrap items-center justify-between gap-2 text-[11px] text-gray-500">
          <span>Hỗ trợ định dạng văn bản &amp; tự nhận diện link — bấm &ldquo;Xem trước&rdquo; để kiểm tra</span>
          <span className="font-mono shrink-0">
            {value.length.toLocaleString("vi-VN")}/{maxLength.toLocaleString("vi-VN")}
          </span>
        </div>
      </div>
    </div>
  );
}
