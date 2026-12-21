import React from "react";
import { cn } from "@/lib/utils";

// Trình hiển thị Markdown an toàn cho Thông báo (không dùng dangerouslySetInnerHTML, không thêm thư viện).
// Hỗ trợ:
//   ## / ### tiêu đề · --- đường kẻ · > khung lưu ý / trích dẫn
//   "- " / "* " / "• " danh sách gạch đầu dòng (hỗ trợ 1 cấp thụt vào) · "1. " danh sách đánh số (hỗ trợ ý con thụt vào)
//   **đậm** · *nghiêng* · ~~gạch ngang~~ · `mã/phím tắt` · [chữ](liên kết) · tự nhận diện URL trần (https://…)
//   Giữ nguyên xuống dòng đơn trong đoạn văn để thông báo cũ (văn bản thuần) vẫn hiển thị dễ đọc.

const SAFE_HREF = /^(\/(?!\/)|https?:\/\/|mailto:|tel:)/i;

// Thứ tự ưu tiên: code span → markdown link → bare URL → bold (cho phép `code`/nghiêng bên trong) → strike → italic (cho phép **đậm**/`code` bên trong)
const INLINE_RE =
  /(`[^`\n]+`|\[[^\]]+\]\([^)\s]+\)|https?:\/\/[^\s<>()]+|\*\*(?!\s)(?:`[^`\n]+`|[^*\n]|\*(?!\*))+(?<!\s)\*\*|~~[^~\n]+~~|(?<![*\w])\*(?!\s)(?:`[^`\n]+`|\*\*(?!\s)[^*\n]+(?<!\s)\*\*|[^*\n])+(?<!\s)\*(?![*\w]))/g;

function renderLink(href: string, label: React.ReactNode, key: string, breakAll = false) {
  const cleanHref = href.trim();
  if (!SAFE_HREF.test(cleanHref)) return <React.Fragment key={key}>{label}</React.Fragment>;
  const external = /^https?:\/\//i.test(cleanHref);
  return (
    <a
      key={key}
      href={cleanHref}
      className={cn(
        "text-primary font-semibold underline underline-offset-2 decoration-primary/40 hover:decoration-primary transition",
        breakAll ? "break-all" : "break-words"
      )}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
    >
      {label}
    </a>
  );
}

function inline(text: string, keyBase: string): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  const re = new RegExp(INLINE_RE.source, "g");
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;

  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const token = m[0];
    const k = `${keyBase}-${i++}`;

    if (token.startsWith("`")) {
      out.push(
        <code
          key={k}
          className="px-1.5 py-0.5 rounded-md bg-purple-50 border border-purple-100 text-purple-900 text-[0.88em] font-mono font-semibold"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith("[")) {
      const mm = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(token);
      if (mm) {
        out.push(renderLink(mm[2], inline(mm[1], k), k));
      } else {
        out.push(token);
      }
    } else if (/^https?:\/\//i.test(token)) {
      const trailMatch = /[.,;:!?)]+$/.exec(token);
      const trail = trailMatch ? trailMatch[0] : "";
      const url = trail ? token.slice(0, -trail.length) : token;
      out.push(renderLink(url, url, k, true));
      if (trail) out.push(trail);
    } else if (token.startsWith("**")) {
      out.push(
        <strong key={k} className="font-bold text-gray-900">
          {inline(token.slice(2, -2), k)}
        </strong>
      );
    } else if (token.startsWith("~~")) {
      out.push(
        <del key={k} className="line-through text-gray-400">
          {inline(token.slice(2, -2), k)}
        </del>
      );
    } else if (token.startsWith("*")) {
      out.push(
        <em key={k} className="italic">
          {inline(token.slice(1, -1), k)}
        </em>
      );
    } else {
      out.push(token);
    }

    last = m.index + token.length;
  }

  if (last < text.length) out.push(text.slice(last));
  return out;
}

const UL_ITEM = /^[-*•]\s+(.*)$/;
const SUB_UL_ITEM = /^\s{2,}[-*•]\s+(.*)$/;
const OL_ITEM = /^\d+\.\s+(.*)$/;
const BLOCK_START = /^(#{1,3}\s+|>\s?|[-*•]\s+|\d+\.\s+|---+\s*$)/;

export function AnnouncementMarkdown({ source, className }: { source: string; className?: string }) {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const blocks: React.ReactNode[] = [];
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }

    const k = `b${key++}`;
    let m: RegExpExecArray | null;

    if ((m = /^(#{1,3})\s+(.+)$/.exec(line))) {
      const level = m[1].length;
      if (level <= 2) {
        blocks.push(
          <h3 key={k} className="text-base sm:text-[17px] font-extrabold text-gray-900 mt-5 mb-2 first:mt-0 tracking-tight leading-snug">
            {inline(m[2], k)}
          </h3>
        );
      } else {
        blocks.push(
          <h4 key={k} className="text-sm sm:text-[15px] font-bold text-gray-900 mt-4 mb-1.5 first:mt-0 leading-snug">
            {inline(m[2], k)}
          </h4>
        );
      }
      i++;
    } else if (/^---+\s*$/.test(line)) {
      blocks.push(<hr key={k} className="my-4 border-purple-100" />);
      i++;
    } else if (/^>\s?/.test(line)) {
      const buf: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) {
        buf.push(lines[i++].replace(/^>\s?/, ""));
      }
      blocks.push(
        <div key={k} className="my-3 px-4 py-3 rounded-2xl bg-purple-50/70 border-l-4 border-primary text-gray-800 space-y-1">
          {buf.map((t, j) => (
            <p key={j} className={t.trim() ? "" : "h-1"}>
              {t.trim() ? inline(t, `${k}-${j}`) : null}
            </p>
          ))}
        </div>
      );
    } else if (UL_ITEM.test(line)) {
      const items: { text: string; subs: string[] }[] = [];
      while (i < lines.length) {
        const um = UL_ITEM.exec(lines[i]);
        const sm = SUB_UL_ITEM.exec(lines[i]);
        if (um) {
          items.push({ text: um[1], subs: [] });
          i++;
        } else if (sm && items.length > 0) {
          items[items.length - 1].subs.push(sm[1]);
          i++;
        } else {
          break;
        }
      }
      blocks.push(
        <ul key={k} className="my-2.5 pl-5 list-disc space-y-1.5 marker:text-primary/70">
          {items.map((item, j) => (
            <li key={j} className="pl-0.5">
              {inline(item.text, `${k}-${j}`)}
              {item.subs.length > 0 && (
                <ul className="mt-1.5 pl-5 list-[circle] space-y-1 marker:text-primary/60">
                  {item.subs.map((sub, sIdx) => (
                    <li key={sIdx}>{inline(sub, `${k}-${j}-${sIdx}`)}</li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      );
    } else if (OL_ITEM.test(line)) {
      const items: { text: string; subs: string[] }[] = [];
      while (i < lines.length) {
        const om = OL_ITEM.exec(lines[i]);
        const sm = SUB_UL_ITEM.exec(lines[i]);
        if (om) {
          items.push({ text: om[1], subs: [] });
          i++;
        } else if (sm && items.length > 0) {
          items[items.length - 1].subs.push(sm[1]);
          i++;
        } else {
          break;
        }
      }
      blocks.push(
        <ol key={k} className="my-2.5 pl-5 list-decimal space-y-1.5 marker:text-primary marker:font-bold">
          {items.map((item, j) => (
            <li key={j} className="pl-0.5">
              {inline(item.text, `${k}-${j}`)}
              {item.subs.length > 0 && (
                <ul className="mt-1.5 pl-5 list-disc space-y-1 marker:text-primary/60">
                  {item.subs.map((sub, sIdx) => (
                    <li key={sIdx}>{inline(sub, `${k}-${j}-${sIdx}`)}</li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ol>
      );
    } else {
      const buf: string[] = [];
      while (i < lines.length && lines[i].trim() && !BLOCK_START.test(lines[i])) {
        buf.push(lines[i++]);
      }
      if (!buf.length) buf.push(lines[i++]);
      blocks.push(
        <p key={k} className="my-2.5 first:mt-0 last:mb-0">
          {buf.map((t, j) => (
            <React.Fragment key={j}>
              {j > 0 && <br />}
              {inline(t, `${k}-${j}`)}
            </React.Fragment>
          ))}
        </p>
      );
    }
  }

  return (
    <div className={cn("text-[13.5px] sm:text-sm text-gray-700 leading-relaxed break-words", className)}>
      {blocks}
    </div>
  );
}
