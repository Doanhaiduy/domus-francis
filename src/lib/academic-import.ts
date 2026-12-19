// Bộ phân tích bảng điểm cổng trường (HTML ĐH Nha Trang / CUSC & dán nhanh Excel/bảng)
// Thuần TypeScript, KHÔNG phụ thuộc DOMParser hay thư viện ngoài → chạy được cả trình duyệt lẫn Node.js.

import type { GradeResultType } from "./types/academic";

export interface ParsedCourse {
  code: string | null;
  name: string;
  credits: number;
  processScore: number | null;
  midtermScore: number | null;
  finalScore: number | null;
  secondFinalScore: number | null;
  officialTotalScore: number | null;
  letterGrade: string | null;
  resultType: GradeResultType;
  excludeFromGpa: boolean;
  isRetake: boolean;
}

export interface ParsedSemesterSummary {
  semesterCredits: number | null;
  cumulativeCredits: number | null;
  semesterGpa10: number | null;
  semesterGpa4: number | null;
  cumulativeGpa10: number | null;
  cumulativeGpa4: number | null;
  trainingScore: number | null;
}

export interface ParsedSemester {
  yearCode: string; // "2021-2022"
  semesterCode: "HK1" | "HK2" | "HE";
  label: string; // "Học kỳ 1 • 2021-2022"
  courses: ParsedCourse[];
  reported: ParsedSemesterSummary | null;
}

export interface TranscriptParseResult {
  source: "ntu_html" | "tabular_text";
  semesters: ParsedSemester[];
  skippedZeroCredits: number;
  warnings: string[];
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)));
}

function stripTags(html: string): string {
  return decodeHtmlEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<br\s*\/?>/gi, " ")
      .replace(/<[^>]+>/g, " ")
  )
    .replace(/\s+/g, " ")
    .trim();
}

function normText(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function parseNum(raw: string | undefined | null): number | null {
  if (!raw) return null;
  const cleaned = raw.replace(/\s+/g, "").replace(",", ".");
  if (!cleaned || cleaned === "-" || cleaned === "—" || cleaned === "*") return null;
  // Chỉ nhận chuỗi số hợp lệ (có thể có chú thích phía sau như "7.5*")
  const m = cleaned.match(/^(\d+(?:\.\d+)?)/);
  if (!m) return null;
  const n = Number(m[1]);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
}

function normalizeSemCode(raw: string): "HK1" | "HK2" | "HE" {
  const n = normText(raw);
  if (n === "1" || n === "i" || n === "hk1") return "HK1";
  if (n === "2" || n === "ii" || n === "hk2") return "HK2";
  return "HE";
}

function semOrder(code: "HK1" | "HK2" | "HE"): number {
  return code === "HK1" ? 1 : code === "HK2" ? 2 : 3;
}

function semDisplayName(code: "HK1" | "HK2" | "HE"): string {
  return code === "HK1" ? "Học kỳ 1" : code === "HK2" ? "Học kỳ 2" : "Học kỳ hè";
}

function isConditionalCourse(code: string | null, name: string): boolean {
  const up = (code ?? "").toUpperCase();
  if (up.startsWith("QPAD") || up.startsWith("GDTC") || up.startsWith("GDQP")) return true;
  if (/^85(0|1)\d{2}$/.test(up)) return true;
  const nn = normText(name);
  if (
    nn.includes("giao duc the chat") ||
    nn.includes("giao duc quoc phong") ||
    nn.includes("quoc phong an ninh")
  ) {
    return true;
  }
  return false;
}

function detectResultType(cellsText: string[]): GradeResultType {
  const joined = normText(cellsText.join(" "));
  const rawJoined = cellsText.join(" ").toUpperCase();
  if (joined.includes("mien") || rawJoined.includes("(BL)")) return "exempt";
  if (/\bkhong dat\b/.test(joined) || /\bkd\b/.test(joined)) return "fail";
  if (/\bdat\b/.test(joined) || cellsText.some((c) => c.trim().toUpperCase() === "P")) return "pass";
  return "graded";
}

function matchSemesterHeading(text: string): { yearCode: string; semesterCode: "HK1" | "HK2" | "HE" } | null {
  const m = text.match(/Học\s*kỳ\s*:\s*(\d+|Hè|He|I{1,3})\s*[-–—]\s*Năm\s*học\s*:\s*(\d{4})\s*[-–—]\s*(\d{4})/i);
  if (!m) return null;
  const semesterCode = normalizeSemCode(m[1]);
  const yearCode = `${m[2]}-${m[3]}`;
  return { yearCode, semesterCode };
}

function extractRows(tableHtml: string): string[][] {
  const rows: string[][] = [];
  const trRegex = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
  let trMatch: RegExpExecArray | null;
  while ((trMatch = trRegex.exec(tableHtml)) !== null) {
    const cells: string[] = [];
    const cellRegex = /<(?:td|th)\b[^>]*>([\s\S]*?)<\/(?:td|th)>/gi;
    let cMatch: RegExpExecArray | null;
    while ((cMatch = cellRegex.exec(trMatch[1])) !== null) {
      cells.push(stripTags(cMatch[1]));
    }
    if (cells.length > 0) rows.push(cells);
  }
  return rows;
}

function parseNtuSummaryRows(rows: string[][]): ParsedSemesterSummary | null {
  const joined = normText(rows.flat().join(" "));
  if (!joined.includes("tong so tin chi hoc ky") && !joined.includes("diem trung binh hoc ky")) {
    return null;
  }
  const summary: ParsedSemesterSummary = {
    semesterCredits: null,
    cumulativeCredits: null,
    semesterGpa10: null,
    semesterGpa4: null,
    cumulativeGpa10: null,
    cumulativeGpa4: null,
    trainingScore: null,
  };
  for (const row of rows) {
    for (let i = 0; i < row.length - 1; i++) {
      const k = normText(row[i]);
      const v = parseNum(row[i + 1]);
      if (v === null) continue;
      if (k.includes("tong so tin chi hoc ky")) summary.semesterCredits = v;
      else if (k.includes("so tin chi tich luy")) summary.cumulativeCredits = v;
      else if (k.includes("diem trung binh hoc ky he 10")) summary.semesterGpa10 = v;
      else if (k.includes("diem trung binh hoc ky he 4")) summary.semesterGpa4 = v;
      else if (k.includes("diem trung binh tich luy he 10")) summary.cumulativeGpa10 = v;
      else if (k.includes("diem trung binh tich luy he 4")) summary.cumulativeGpa4 = v;
      else if (k === "diem ren luyen") summary.trainingScore = v;
    }
  }
  return summary;
}

function markRetakes(semesters: ParsedSemester[]) {
  semesters.sort((a, b) => {
    if (a.yearCode !== b.yearCode) return a.yearCode.localeCompare(b.yearCode);
    return semOrder(a.semesterCode) - semOrder(b.semesterCode);
  });
  const seen = new Set<string>();
  for (const sem of semesters) {
    for (const c of sem.courses) {
      const key = c.code ? `code:${c.code.toUpperCase()}` : `name:${normText(c.name)}`;
      if (seen.has(key)) {
        c.isRetake = true;
      } else {
        seen.add(key);
      }
    }
  }
}

export function parseNtuHtml(html: string): TranscriptParseResult {
  const semesters: ParsedSemester[] = [];
  const semMap = new Map<string, ParsedSemester>();
  const warnings: string[] = [];
  let skippedZeroCredits = 0;

  let currentSem: ParsedSemester | null = null;
  const ensureSem = (yearCode: string, semesterCode: "HK1" | "HK2" | "HE"): ParsedSemester => {
    const key = `${yearCode}:${semesterCode}`;
    let existing = semMap.get(key);
    if (!existing) {
      existing = {
        yearCode,
        semesterCode,
        label: `${semDisplayName(semesterCode)} • ${yearCode}`,
        courses: [],
        reported: null,
      };
      semMap.set(key, existing);
      semesters.push(existing);
    }
    return existing;
  };

  // Quét tuần tự theo vị trí xuất hiện của thẻ <table> (và đoạn text trước mỗi table)
  const tableRegex = /<table\b[^>]*>([\s\S]*?)<\/table>/gi;
  let lastEnd = 0;
  let tMatch: RegExpExecArray | null;
  while ((tMatch = tableRegex.exec(html)) !== null) {
    const beforeText = stripTags(html.slice(lastEnd, tMatch.index));
    const headBefore = matchSemesterHeading(beforeText);
    if (headBefore) {
      currentSem = ensureSem(headBefore.yearCode, headBefore.semesterCode);
    }
    lastEnd = tableRegex.lastIndex;

    const rows = extractRows(tMatch[1]);
    if (!rows.length) continue;

    // 1. Có thể là bảng chỉ chứa tiêu đề học kỳ
    for (const row of rows) {
      const h = matchSemesterHeading(row.join(" "));
      if (h) currentSem = ensureSem(h.yearCode, h.semesterCode);
    }

    // 2. Có thể là bảng tóm tắt 4 dòng của NTU
    const summary = parseNtuSummaryRows(rows);
    if (summary && currentSem) {
      currentSem.reported = summary;
      continue;
    }

    // 3. Dòng dữ liệu học phần (11 cột của NTU/CUSC: Stt, Mã HP, Tên HP, Nhóm, ĐVHT, S10_1, S10_2, L4_1, L4_2, N, Chi tiết)
    for (const row of rows) {
      if (row.length < 9) continue;
      if (!/^\d+$/.test(row[0])) continue;

      const code = row[1]?.trim() || null;
      const name = row[2]?.trim() || "";
      if (name.length < 2) continue;

      const cr = parseNum(row[4]);
      if (cr === null || cr <= 0) {
        skippedZeroCredits += 1;
        continue;
      }

      const s10_1Raw = row[5] ?? "";
      const s10_2Raw = row[6] ?? "";
      const l4_1Raw = row[7] ?? "";
      const l4_2Raw = row[8] ?? "";
      const detail = row[10] ?? "";

      const rType = detectResultType([s10_1Raw, s10_2Raw, l4_1Raw, l4_2Raw, detail]);
      const excludeFromGpa = isConditionalCourse(code, name);

      if (!currentSem) {
        warnings.push(`Không xác định được học kỳ cho môn "${name}" — bỏ qua.`);
        continue;
      }

      if (rType === "exempt" || rType === "pass" || rType === "fail") {
        currentSem.courses.push({
          code,
          name,
          credits: Math.round(cr * 10) / 10,
          processScore: null,
          midtermScore: null,
          finalScore: null,
          secondFinalScore: null,
          officialTotalScore: null,
          letterGrade: rType === "exempt" ? "Miễn" : rType === "pass" ? "P" : "KĐ",
          resultType: rType,
          excludeFromGpa: true,
          isRetake: false,
        });
        continue;
      }

      const s1 = parseNum(s10_1Raw);
      const s2 = parseNum(s10_2Raw);
      if (s1 === null && s2 === null) {
        warnings.push(`Môn "${name}" (${currentSem.label}) chưa có điểm số — bỏ qua.`);
        continue;
      }
      const official = s1 !== null && s2 !== null ? Math.max(s1, s2) : (s2 ?? s1);
      const letterCandidate = (l4_2Raw.trim() || l4_1Raw.trim() || null);
      const letterGrade = letterCandidate && /^[A-F][+-]?$/i.test(letterCandidate) ? letterCandidate.toUpperCase() : null;

      currentSem.courses.push({
        code,
        name,
        credits: Math.round(cr * 10) / 10,
        processScore: null,
        midtermScore: null,
        finalScore: null,
        secondFinalScore: s2,
        officialTotalScore: official,
        letterGrade,
        resultType: "graded",
        excludeFromGpa,
        isRetake: false,
      });
    }
  }

  const nonEmpty = semesters.filter((s) => s.courses.length > 0);
  markRetakes(nonEmpty);
  return {
    source: "ntu_html",
    semesters: nonEmpty,
    skippedZeroCredits,
    warnings,
  };
}

function splitRow(line: string): string[] {
  if (line.includes("\t")) return line.split("\t").map((x) => x.trim());
  if (line.includes("|")) return line.split("|").map((x) => x.trim());
  return line.split(/\s{2,}/).map((x) => x.trim());
}

export function parseTabularText(raw: string): TranscriptParseResult {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const semesters: ParsedSemester[] = [];
  const semMap = new Map<string, ParsedSemester>();
  const warnings: string[] = [];
  let skippedZeroCredits = 0;

  let currentSem: ParsedSemester = {
    yearCode: `${new Date().getFullYear() - 1}-${new Date().getFullYear()}`,
    semesterCode: "HK1",
    label: "Danh sách môn dán nhanh",
    courses: [],
    reported: null,
  };

  const ensureSem = (yearCode: string, semesterCode: "HK1" | "HK2" | "HE"): ParsedSemester => {
    const key = `${yearCode}:${semesterCode}`;
    let existing = semMap.get(key);
    if (!existing) {
      existing = {
        yearCode,
        semesterCode,
        label: `${semDisplayName(semesterCode)} • ${yearCode}`,
        courses: [],
        reported: null,
      };
      semMap.set(key, existing);
      semesters.push(existing);
    }
    return existing;
  };

  for (const line of lines) {
    const head = matchSemesterHeading(line);
    if (head) {
      currentSem = ensureSem(head.yearCode, head.semesterCode);
      continue;
    }

    const cols = splitRow(line);
    if (cols.length < 2) continue;

    // Bỏ qua dòng tiêu đề
    const firstNorm = normText(cols[0]);
    if (firstNorm === "stt" || firstNorm === "ma hp" || firstNorm === "ten hoc phan" || firstNorm === "ten mon") continue;

    // Nếu dán trực tiếp 10–11 cột từ bảng NTU trên trình duyệt
    if (cols.length >= 9 && /^\d+$/.test(cols[0])) {
      const code = cols[1] || null;
      const name = cols[2] || "";
      const cr = parseNum(cols[4]);
      if (!name || name.length < 2) continue;
      if (cr === null || cr <= 0) {
        skippedZeroCredits += 1;
        continue;
      }
      const rType = detectResultType(cols.slice(5, 11));
      const excludeFromGpa = isConditionalCourse(code, name);
      if (rType !== "graded") {
        currentSem.courses.push({
          code,
          name,
          credits: Math.round(cr * 10) / 10,
          processScore: null,
          midtermScore: null,
          finalScore: null,
          secondFinalScore: null,
          officialTotalScore: null,
          letterGrade: rType === "exempt" ? "Miễn" : rType === "pass" ? "P" : "KĐ",
          resultType: rType,
          excludeFromGpa: true,
          isRetake: false,
        });
      } else {
        const s1 = parseNum(cols[5]);
        const s2 = parseNum(cols[6]);
        if (s1 === null && s2 === null) {
          warnings.push(`Môn "${name}" chưa có điểm số — bỏ qua.`);
          continue;
        }
        const official = s1 !== null && s2 !== null ? Math.max(s1, s2) : (s2 ?? s1);
        const letter = cols[8]?.trim() || cols[7]?.trim() || null;
        currentSem.courses.push({
          code,
          name,
          credits: Math.round(cr * 10) / 10,
          processScore: null,
          midtermScore: null,
          finalScore: null,
          secondFinalScore: s2,
          officialTotalScore: official,
          letterGrade: letter && /^[A-F][+-]?$/i.test(letter) ? letter.toUpperCase() : null,
          resultType: "graded",
          excludeFromGpa,
          isRetake: false,
        });
      }
      if (!semesters.includes(currentSem)) semesters.push(currentSem);
      continue;
    }

    // Dạng rút gọn từ Excel/copy tay:
    //   [Mã?] Tên | TC | TK/Miễn/Đạt
    //   [Mã?] Tên | TC | QT | CK
    //   [Mã?] Tên | TC | QT | GK | CK
    let code: string | null = null;
    let idx = 0;
    if (cols.length >= 4 && /^[A-Za-z0-9._-]{3,16}$/.test(cols[0]) && !/\s/.test(cols[0]) && parseNum(cols[2]) !== null) {
      code = cols[0];
      idx = 1;
    }
    const name = cols[idx] ?? "";
    const cr = parseNum(cols[idx + 1]);
    if (name.length < 2 || cr === null || cr <= 0) {
      if (cr === 0) skippedZeroCredits += 1;
      continue;
    }
    const rest = cols.slice(idx + 2);
    if (!rest.length) continue;

    const rType = detectResultType(rest);
    const excludeFromGpa = isConditionalCourse(code, name);
    if (rType !== "graded") {
      currentSem.courses.push({
        code,
        name,
        credits: Math.round(cr * 10) / 10,
        processScore: null,
        midtermScore: null,
        finalScore: null,
        secondFinalScore: null,
        officialTotalScore: null,
        letterGrade: rType === "exempt" ? "Miễn" : rType === "pass" ? "P" : "KĐ",
        resultType: rType,
        excludeFromGpa: true,
        isRetake: false,
      });
    } else if (rest.length === 1) {
      const tk = parseNum(rest[0]);
      if (tk === null) {
        warnings.push(`Không đọc được điểm môn "${name}".`);
        continue;
      }
      currentSem.courses.push({
        code,
        name,
        credits: Math.round(cr * 10) / 10,
        processScore: null,
        midtermScore: null,
        finalScore: null,
        secondFinalScore: null,
        officialTotalScore: tk,
        letterGrade: null,
        resultType: "graded",
        excludeFromGpa,
        isRetake: false,
      });
    } else if (rest.length === 2) {
      const qt = parseNum(rest[0]);
      const ck = parseNum(rest[1]);
      if (qt === null && ck === null) continue;
      currentSem.courses.push({
        code,
        name,
        credits: Math.round(cr * 10) / 10,
        processScore: qt,
        midtermScore: null,
        finalScore: ck,
        secondFinalScore: null,
        officialTotalScore: null,
        letterGrade: null,
        resultType: "graded",
        excludeFromGpa,
        isRetake: false,
      });
    } else {
      const qt = parseNum(rest[0]);
      const gk = parseNum(rest[1]);
      const ck = parseNum(rest[2]);
      const tk = rest.length >= 4 ? parseNum(rest[3]) : null;
      if (qt === null && gk === null && ck === null && tk === null) continue;
      currentSem.courses.push({
        code,
        name,
        credits: Math.round(cr * 10) / 10,
        processScore: qt,
        midtermScore: gk,
        finalScore: ck,
        secondFinalScore: null,
        officialTotalScore: tk,
        letterGrade: null,
        resultType: "graded",
        excludeFromGpa,
        isRetake: false,
      });
    }
    if (!semesters.includes(currentSem)) semesters.push(currentSem);
  }

  const nonEmpty = semesters.filter((s) => s.courses.length > 0);
  markRetakes(nonEmpty);
  return {
    source: "tabular_text",
    semesters: nonEmpty,
    skippedZeroCredits,
    warnings,
  };
}

export function parseTranscriptInput(input: string): TranscriptParseResult {
  const trimmed = input.trim();
  if (!trimmed) {
    return { source: "tabular_text", semesters: [], skippedZeroCredits: 0, warnings: ["Nội dung trống."] };
  }
  if (/<table\b/i.test(trimmed) || /<tr\b/i.test(trimmed)) {
    return parseNtuHtml(trimmed);
  }
  return parseTabularText(trimmed);
}
