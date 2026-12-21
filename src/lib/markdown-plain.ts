// Chuyển văn bản Markdown thành chữ thuần (dùng chung client/server, không thêm thư viện).

/**
 * Rút gọn Markdown thành văn bản thuần sạch để hiển thị ở dòng xem trước (preview),
 * giữ lại nội dung chữ của liên kết, tiêu đề, trích dẫn và danh sách.
 */
export function stripMarkdown(source: string): string {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const out: string[] = [];

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    if (/^---+\s*$/.test(line)) continue;

    let s = line
      .replace(/^#{1,3}\s+/, "")
      .replace(/^>\s?/, "")
      .replace(/^[-*•]\s+/, "")
      .replace(/^\d+\.\s+/, "");

    s = unwrapInlinePlain(s, "preview");
    if (s.trim()) out.push(s.trim());
  }

  return out.join(" ").replace(/\s+/g, " ").trim();
}

/**
 * Chuyển Markdown thành văn bản thuần dễ đọc cho tin nhắn Zalo,
 * GIỮ NGUYÊN đường dẫn (URL) ngoài để người đọc bấm được trực tiếp trên Zalo.
 */
export function formatMarkdownForZalo(source: string): string {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const out: string[] = [];

  for (const raw of lines) {
    const trimmed = raw.trim();
    if (!trimmed) {
      out.push("");
      continue;
    }
    if (/^---+\s*$/.test(trimmed)) {
      out.push("──────────");
      continue;
    }

    const indent = /^(\s*)/.exec(raw)?.[1] ?? "";
    let s = trimmed;
    let m: RegExpExecArray | null;

    if ((m = /^##\s+(.+)$/.exec(trimmed))) {
      s = `📌 ${unwrapInlinePlain(m[1], "zalo")}`;
    } else if ((m = /^###\s+(.+)$/.exec(trimmed))) {
      s = `▸ ${unwrapInlinePlain(m[1], "zalo")}`;
    } else if ((m = /^>\s?(.*)$/.exec(trimmed))) {
      s = `💬 ${unwrapInlinePlain(m[1], "zalo")}`;
    } else if ((m = /^[-*•]\s+(.+)$/.exec(trimmed))) {
      s = `${indent ? "  " : ""}• ${unwrapInlinePlain(m[1], "zalo")}`;
    } else if ((m = /^(\d+)\.\s+(.+)$/.exec(trimmed))) {
      s = `${indent}${m[1]}. ${unwrapInlinePlain(m[2], "zalo")}`;
    } else {
      s = `${indent}${unwrapInlinePlain(trimmed, "zalo")}`;
    }

    out.push(s);
  }

  return out
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function unwrapInlinePlain(text: string, mode: "preview" | "zalo"): string {
  // Bảo vệ code span trước để không phá ký tự * bên trong (vd: `*.html`)
  const codeTokens: string[] = [];
  let s = text.replace(/`([^`\n]+)`/g, (_match, inner: string) => {
    const idx = codeTokens.push(inner) - 1;
    return `\u0000CODE${idx}\u0000`;
  });

  // Ảnh ![alt](url) → alt
  s = s.replace(/!\[([^\]]*)\]\([^)]+\)/g, "$1");

  // Liên kết [label](url)
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_match, label: string, url: string) => {
    if (mode === "zalo" && /^https?:\/\//i.test(url)) {
      const cleanLabel = label.trim();
      const cleanUrl = url.trim();
      return cleanLabel === cleanUrl ? cleanUrl : `${cleanLabel} (${cleanUrl})`;
    }
    return label;
  });

  // Đậm, gạch ngang, nghiêng (không chạm *.html hay * rời)
  s = s.replace(/\*\*([^*\n]+(?:\*(?!\*)[^*\n]+)*)\*\*/g, "$1");
  s = s.replace(/~~([^~\n]+)~~/g, "$1");
  s = s.replace(/(?<![*\w])\*([^*\s\n](?:[^*\n]*[^*\s\n])?)\*(?![*\w])/g, "$1");
  // Xử lý thêm một lượt cho **...** lồng *...* hoặc ngược lại
  s = s.replace(/\*\*([^*\n]+(?:\*(?!\*)[^*\n]+)*)\*\*/g, "$1");
  s = s.replace(/(?<![*\w])\*([^*\s\n](?:[^*\n]*[^*\s\n])?)\*(?![*\w])/g, "$1");

  // Khôi phục code span
  s = s.replace(/\u0000CODE(\d+)\u0000/g, (_match, i: string) => codeTokens[Number(i)] ?? "");
  return s;
}
