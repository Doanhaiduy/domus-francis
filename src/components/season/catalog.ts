// Nội dung + màu sắc của từng mùa (chỉ phần trình bày, chạy ở trình duyệt). Ngày của mùa do máy chủ tính (src/lib/seasons/resolve.ts).
// Banner CHỈ nêu dữ kiện tính được (đếm ngược, mùa kéo dài đến khi nào) + câu Lời Chúa — không tự đặt giờ lễ của nhà.
import type { SeasonId, SeasonState } from "@/lib/seasons/types";
import type { ArtKey, CornerKey, OrnKey } from "./art";

export const SEASON_NAMES: Record<SeasonId, string> = {
  ordinary: "Thường Niên",
  advent: "Mùa Vọng",
  christmas: "Giáng Sinh",
  newyear: "Giao thừa Dương lịch",
  tet: "Tết Nguyên Đán",
  lent: "Mùa Chay",
  holyweek: "Tuần Thánh",
  easter: "Phục Sinh",
  pentecost: "Hiện Xuống",
  mary: "Tháng Hoa",
  patron: "Bổn mạng",
};

/** Màu đại diện trên dải lịch của trang Quản trị. */
export const SEASON_SWATCH: Record<SeasonId, string> = {
  ordinary: "#86efac",
  advent: "#7b4bb0",
  christmas: "#b3122e",
  newyear: "#6366f1",
  tet: "#f2b705",
  lent: "#6b5b7b",
  holyweek: "#3f3f46",
  easter: "#e5c158",
  pentecost: "#ea580c",
  mary: "#3b82f6",
  patron: "#7a5230",
};

export interface SeasonTokens {
  accent: string;
  soft: string;
  ink: string;
  banner: string;
  bink: string;
  bsub: string;
  btnbg: string;
  btnfg: string;
}
type Tok = { l: SeasonTokens; d: Partial<SeasonTokens> };

const T = {
  advent: { l: { accent: "#6b3fa0", soft: "#f4ecff", ink: "#5b2a86", banner: "linear-gradient(135deg,#2a1442 0%,#4a2470 55%,#6b3fa0 100%)", bink: "#fff7e6", bsub: "#e9d8ff", btnbg: "#ffffff", btnfg: "#4a2470" }, d: { soft: "#2c2140", ink: "#d8c2ff", banner: "linear-gradient(135deg,#1a0d2b 0%,#341a52 60%,#4f2a7a 100%)" } },
  gaudete: { l: { accent: "#c2477e", soft: "#fdeef5", ink: "#9d2f63", banner: "linear-gradient(135deg,#2a1442 0%,#5a2464 55%,#b0457c 100%)", bink: "#fff7e6", bsub: "#fbe0ee", btnbg: "#ffffff", btnfg: "#5a2464" }, d: { soft: "#3a1f30", ink: "#f9a8d4", banner: "linear-gradient(135deg,#1a0d2b 0%,#46204f 60%,#8a3563 100%)" } },
  christmas: { l: { accent: "#b3122e", soft: "#fdecee", ink: "#9f1239", banner: "linear-gradient(160deg,#0b1a3a 0%,#123a5c 55%,#14532d 100%)", bink: "#fff8e1", bsub: "#d7e7ff", btnbg: "#ffffff", btnfg: "#0b3a2a" }, d: { soft: "#3a1720", ink: "#fda4af", banner: "linear-gradient(160deg,#050c1f,#0c2440 55%,#0d3b22)" } },
  newyear: { l: { accent: "#ca8a04", soft: "#fef6d8", ink: "#854d0e", banner: "linear-gradient(135deg,#0b1026,#1e1b4b 55%,#312e81)", bink: "#fde68a", bsub: "#e0e7ff", btnbg: "#fde68a", btnfg: "#1e1b4b" }, d: { soft: "#3a2f10", ink: "#fcd34d" } },
  tet: { l: { accent: "#c8102e", soft: "#fff1e8", ink: "#b91c1c", banner: "linear-gradient(135deg,#8f0c18 0%,#c8102e 55%,#e2452c 100%)", bink: "#fff3c4", bsub: "#ffe2c2", btnbg: "#ffd23f", btnfg: "#6b0a12" }, d: { soft: "#3d1a16", ink: "#fca5a5", banner: "linear-gradient(135deg,#5e0a12,#8f0f1e 60%,#b8321f)" } },
  lent: { l: { accent: "#6b5b7b", soft: "#f2eef6", ink: "#5b4b6b", banner: "linear-gradient(135deg,#3b3446 0%,#544a63 60%,#6e6380 100%)", bink: "#f5f0fa", bsub: "#dcd3e7", btnbg: "#f5f0fa", btnfg: "#3b3446" }, d: { soft: "#2a2533", ink: "#cfc3dd", banner: "linear-gradient(135deg,#221e29,#352f40 60%,#463e54)" } },
  palm: { l: { accent: "#991b1b", soft: "#fdecec", ink: "#991b1b", banner: "linear-gradient(135deg,#4a0d0d,#7f1d1d 55%,#3f6212)", bink: "#fff7ed", bsub: "#fde3cf", btnbg: "#fff7ed", btnfg: "#4a0d0d" }, d: { soft: "#3b1a1a", ink: "#fca5a5" } },
  thu: { l: { accent: "#a16207", soft: "#fdf6e3", ink: "#854d0e", banner: "linear-gradient(135deg,#2e220e,#5c4518 60%,#8f6c25)", bink: "#fff7e0", bsub: "#f3e3b8", btnbg: "#fff7e0", btnfg: "#2e220e" }, d: { soft: "#33290f", ink: "#fcd34d" } },
  solemn: { l: { accent: "#52525b", soft: "#f4f4f5", ink: "#3f3f46", banner: "linear-gradient(135deg,#0c0c0e,#1c1c21 60%,#2a2a31)", bink: "#e4e4e7", bsub: "#a1a1aa", btnbg: "#27272a", btnfg: "#e4e4e7" }, d: { soft: "#232327", ink: "#d4d4d8" } },
  easter: { l: { accent: "#b88a00", soft: "#fef8e4", ink: "#8a6500", banner: "linear-gradient(135deg,#fffaf0 0%,#fdeeb5 55%,#f8d77a 100%)", bink: "#3d2c00", bsub: "#6b5310", btnbg: "#3d2c00", btnfg: "#fff8e1" }, d: { soft: "#352b12", ink: "#f5d06b", banner: "linear-gradient(135deg,#2a2210,#4a3a12 60%,#6b531a)", bink: "#fff3c4", bsub: "#f1dc9c", btnbg: "#f5d06b", btnfg: "#2a2210" } },
  pentecost: { l: { accent: "#dc2626", soft: "#fee9e7", ink: "#b91c1c", banner: "linear-gradient(135deg,#6b1414,#b3301b 60%,#e2581a)", bink: "#fff7ed", bsub: "#fed7aa", btnbg: "#fff7ed", btnfg: "#6b1414" }, d: { soft: "#3b1a1a", ink: "#fca5a5", banner: "linear-gradient(135deg,#3d0a0a,#7c2d12 60%,#9a3412)" } },
  mary: { l: { accent: "#2563eb", soft: "#eaf2ff", ink: "#1d4ed8", banner: "linear-gradient(135deg,#1e3a8a,#2563eb 60%,#5b9af5)", bink: "#ffffff", bsub: "#dbeafe", btnbg: "#ffffff", btnfg: "#1e3a8a" }, d: { soft: "#1a2440", ink: "#93c5fd", banner: "linear-gradient(135deg,#0f1d47,#1e40af 60%,#2f5fc4)" } },
  franciscan: { l: { accent: "#7a5230", soft: "#f7efe5", ink: "#6b4423", banner: "linear-gradient(135deg,#4a2f18,#6f4a29 55%,#5f7a2a 100%)", bink: "#fdf6e3", bsub: "#efe2c8", btnbg: "#fdf6e3", btnfg: "#4a2f18" }, d: { soft: "#2f2418", ink: "#e6c9a3", banner: "linear-gradient(135deg,#2a1b0e,#4a3119 55%,#3d5219)" } },
} satisfies Record<string, Tok>;

function tokFor(s: SeasonState): Tok | null {
  switch (s.id) {
    case "ordinary": return null;
    case "advent": return s.variant === "3" ? T.gaudete : T.advent;
    case "holyweek": return s.solemn ? T.solemn : s.variant === "thu" ? T.thu : T.palm;
    case "patron": return s.patron.style === "marian" ? T.mary : T.franciscan;
    default: return T[s.id];
  }
}

export function seasonTokens(s: SeasonState, dark: boolean): SeasonTokens | null {
  const t = tokFor(s);
  return t ? { ...t.l, ...(dark ? t.d : {}) } : null;
}

export interface BannerCta { label: string; href?: string; action?: "fireworks" | "easter" }
export interface BannerContent {
  eye: string;
  title: string;
  sub: string;
  meta: string[];
  ctas: BannerCta[];
  art: ArtKey;
  artOpts?: { week?: number; variant?: string | null; year?: number };
  pattern?: "clouds" | "stars";
}

const ROMAN = ["", "I", "II", "III", "IV"];
const CANDLE = ["", "Nến Hy vọng", "Nến Bình an", "Nến Vui mừng (Gaudete)", "Nến Yêu thương"];
const L = { liturgy: { label: "Lịch phụng vụ", href: "/phung-vu" }, events: { label: "Lịch & Sự kiện", href: "/lich-su-kien" }, leave: { label: "Xin phép nghỉ Tết", href: "/xin-phep" }, moments: { label: "Khoảnh khắc", href: "/khoanh-khac" } };

export function seasonBanner(s: SeasonState): BannerContent | null {
  const y = +s.today.slice(0, 4);
  const cd = s.countdown;
  let b: BannerContent | null = null;
  switch (s.id) {
    case "ordinary":
      return null;
    case "advent": {
      const w = Math.min(4, Math.max(1, Number(s.variant) || 1));
      const subs = [
        "",
        "Tỉnh thức và cầu nguyện — cùng nhau dọn lòng đón Chúa đến.",
        "“Hãy dọn sẵn con đường của Đức Chúa, sửa lối cho thẳng để Người đi.” (Mc 1,3)",
        "“Anh em hãy vui luôn trong niềm vui của Chúa… Chúa đã gần đến.” (Pl 4,4-5)",
        "“Này đây Trinh Nữ sẽ thụ thai, sinh hạ một con trai, và người ta sẽ gọi tên con trẻ là Emmanuel.” (Mt 1,23)",
      ];
      b = {
        eye: `${s.late ? "Cận Giáng Sinh" : "Mùa Vọng"} · Tuần ${ROMAN[w]} · ${CANDLE[w]}`,
        title: cd && cd.days > 0 ? `Còn ${cd.days} ngày đến Đêm Giáng Sinh` : "Đêm nay là Đêm Giáng Sinh",
        sub: subs[w],
        meta: [`Đã thắp ${w}/4 nến`, w < 3 ? "Tuần III: nến hồng (Gaudete)" : w === 3 ? "Tuần này: màu hồng Gaudete" : "Tuần cuối Mùa Vọng"],
        ctas: [L.liturgy, L.events],
        art: "advent",
        artOpts: { week: w },
      };
      break;
    }
    case "christmas":
      b = {
        eye: `Mùa Giáng Sinh ${s.today.slice(5) >= "12-01" ? y : y - 1}`,
        title: "Mừng Chúa Giáng Sinh",
        sub: "“Hôm nay, một Đấng Cứu Độ đã sinh ra cho anh em… Người là Đấng Kitô Đức Chúa.” (Lc 2,11) — Chúc anh em một mùa Giáng Sinh an lành, ấm áp tình Nhà Chung.",
        meta: ["Mùa Giáng Sinh kéo dài đến Lễ Chúa Giêsu chịu phép rửa"],
        ctas: [L.events, L.liturgy],
        art: "christmas",
        pattern: "stars",
      };
      break;
    case "newyear": {
      const ny = s.today.slice(5) === "12-31" ? y + 1 : y;
      b = {
        eye: "Giao thừa Dương lịch",
        title: `Chúc mừng năm mới ${ny}`,
        sub: "01/01: Lễ Thánh Maria, Mẹ Thiên Chúa · Ngày Thế giới Hòa bình — cầu cho hòa bình trên thế giới và quê hương.",
        meta: ["Pháo hoa tự bắn lúc 00:00 nếu bạn đang mở ứng dụng"],
        ctas: [{ label: "🎆 Bắn pháo hoa", action: "fireworks" }, L.liturgy],
        art: "newyear",
        artOpts: { year: ny },
      };
      break;
    }
    case "tet": {
      const v = s.variant ?? "d1";
      const base = { art: "tet" as const, pattern: "clouds" as const };
      const days = cd?.days ?? 0;
      const map: Record<string, Omit<BannerContent, "art">> = {
        pre: { eye: "Đón Tết Nguyên Đán", title: days > 0 ? `Còn ${days} ngày nữa là Tết!` : "Tết đến rồi!", sub: "Anh em về quê nhớ gửi đơn xin phép nghỉ Tết và báo người giữ cửa. Chúc mọi người lên đường bình an.", meta: [], ctas: [L.leave, L.events] },
        eve: { eye: "Đêm Giao thừa", title: "Chào Xuân mới", sub: "Cùng tạ ơn năm cũ, phó thác năm mới trong tay Chúa. Pháo hoa tự bắn lúc 00:00 nếu bạn đang mở ứng dụng.", meta: [], ctas: [{ label: "🎆 Bắn pháo hoa", action: "fireworks" }, L.events] },
        d1: { eye: "Mồng Một Tết", title: "Cung chúc Tân Xuân", sub: "Mồng Một Tết — Cầu bình an cho năm mới. Chúc anh em một năm học nhiều ơn lành, sức khỏe và bình an.", meta: ["Mồng Hai: kính nhớ Tổ tiên", "Mồng Ba: thánh hóa công ăn việc làm"], ctas: [L.liturgy, L.moments] },
        d2: { eye: "Mồng Hai Tết", title: "Kính nhớ Tổ tiên và Ông bà Cha mẹ", sub: "Cầu nguyện cho ông bà, cha mẹ và ân nhân của cộng đoàn — dù anh em đang ở quê hay ở nhà.", meta: [], ctas: [L.liturgy] },
        d3: { eye: "Mồng Ba Tết", title: "Thánh hóa công ăn việc làm", sub: "Xin ơn cho việc học, việc làm của từng anh em trong năm mới.", meta: [], ctas: [L.liturgy] },
        d4: { eye: "Mồng Bốn Tết", title: "Năm mới bình an", sub: "Chúc anh em trở lại nhà bình an, bắt đầu học kỳ mới nhiều ơn lành.", meta: [], ctas: [L.events] },
      };
      const m = map[v] ?? map.d1;
      b = { ...m, ...base, meta: s.restrained ? [...m.meta, "Tết năm nay rơi vào Mùa Chay — mừng Tết trong tinh thần tiết chế"] : m.meta };
      break;
    }
    case "lent":
      b = {
        eye: s.variant === "laetare" ? "Mùa Chay · Chúa Nhật Laetare" : "Mùa Chay",
        title: "Hãy trở về với Chúa",
        sub: "“Hãy xé lòng, đừng xé áo; hãy trở về cùng Đức Chúa là Thiên Chúa của anh em.” (Ge 2,13)",
        meta: cd ? [`Còn ${cd.days} ngày đến Phục Sinh`, "Thứ Sáu: kiêng thịt"] : ["Thứ Sáu: kiêng thịt"],
        ctas: [L.liturgy],
        art: "lent",
      };
      break;
    case "holyweek": {
      const v = s.variant ?? "palm";
      if (v === "palm" || v === "week")
        b = { eye: v === "palm" ? "Tuần Thánh · Chúa Nhật Lễ Lá" : "Tuần Thánh", title: "Hoan hô Con vua Đavít!", sub: "“Chúc tụng Đấng ngự đến nhân danh Đức Chúa!” (Mt 21,9) — Tuần Thánh là tuần quan trọng nhất của năm phụng vụ.", meta: cd ? [`Còn ${cd.days} ngày đến Phục Sinh`] : [], ctas: [L.liturgy], art: "holy", artOpts: { variant: "palm" } };
      else if (v === "thu" && !s.solemn)
        b = { eye: "Thứ Năm Tuần Thánh", title: "Thánh lễ Tiệc Ly", sub: "“Anh em hãy làm việc này mà tưởng nhớ đến Thầy.” (Lc 22,19) — Tối nay bắt đầu Tam Nhật Vượt Qua.", meta: [], ctas: [L.liturgy], art: "holy", artOpts: { variant: "thu" } };
      else
        b = {
          eye: v === "fri" ? "Thứ Sáu Tuần Thánh" : v === "sat" ? "Thứ Bảy Tuần Thánh" : "Tam Nhật Vượt Qua",
          title: v === "sat" ? "Chờ đợi Đêm Vượt Qua" : "Tưởng niệm cuộc Thương Khó của Chúa",
          sub: v === "fri" ? "Ngày ăn chay và kiêng thịt. Trang trí vui, hiệu ứng và nhạc nền được tự tắt trong Tam Nhật Vượt Qua." : "Tam Nhật Vượt Qua — trang trí vui, hiệu ứng và nhạc nền được tự tắt.",
          meta: [],
          ctas: [L.liturgy],
          art: "holy",
          artOpts: { variant: v === "thu" ? "thu" : "fri" },
        };
      break;
    }
    case "easter":
      b = {
        eye: s.variant === "octave" ? "Mùa Phục Sinh · Tuần Bát Nhật" : "Mùa Phục Sinh",
        title: "Alleluia! Chúa đã sống lại",
        sub: "“Chúa trỗi dậy thật rồi!” (Lc 24,34) — Chúc mừng Phục Sinh anh em: niềm vui này không gì lấy mất được.",
        meta: ["Mùa Phục Sinh kéo dài đến Lễ Hiện Xuống"],
        ctas: [{ label: "✨ Mừng Phục Sinh", action: "easter" }, L.liturgy],
        art: "easter",
      };
      break;
    case "pentecost":
      b = { eye: "Lễ Chúa Thánh Thần Hiện Xuống", title: "Xin Thánh Thần Chúa ngự đến", sub: "“Ai nấy đều được tràn đầy ơn Thánh Thần.” (Cv 2,4) — Bế mạc Mùa Phục Sinh.", meta: [], ctas: [L.liturgy], art: "pentecost" };
      break;
    case "mary":
      b = { eye: "Tháng Hoa kính Đức Mẹ", title: "Dâng hoa kính Mẹ", sub: "“Kính mừng Maria đầy ơn phúc, Đức Chúa Trời ở cùng Bà.” — Mời anh em cùng dâng hoa và lần chuỗi kính Mẹ.", meta: [], ctas: [L.events, L.liturgy], art: "mary" };
      break;
    case "patron": {
      const name = s.patron.name?.trim() || "Bổn mạng";
      const st = s.patron.style;
      b = {
        eye: "Bổn mạng Lưu Xá",
        title: `Mừng Bổn mạng ${name}`,
        sub:
          st === "marian"
            ? "“Kính mừng Maria đầy ơn phúc, Đức Chúa Trời ở cùng Bà.” — Xin Mẹ gìn giữ cả Nhà Chung. Chúc mừng Bổn mạng anh em!"
            : st === "franciscan"
              ? "“Lạy Chúa, xin dùng con như khí cụ bình an của Chúa.” — Chúc mừng Bổn mạng cả Nhà Chung!"
              : "Chúc mừng Bổn mạng cả Nhà Chung — xin vị thánh Bổn mạng chuyển cầu cho từng anh em.",
        meta: [],
        ctas: [L.events, L.moments],
        art: st === "marian" ? "mary" : st === "franciscan" ? "franciscan" : "patronGeneric",
      };
      break;
    }
  }
  if (b && s.greeting) b = { ...b, sub: s.greeting };
  return b;
}

/** Hậu tố lời chào ở Tổng quan ("Chào bạn Đức …"). null = dùng câu mặc định. */
export function greetingSuffix(s: SeasonState): string | null {
  switch (s.id) {
    case "advent": return "🕯️ — Chúc anh em một Mùa Vọng sốt sắng, bình an!";
    case "christmas": return "🎄 — Mừng Chúa Giáng Sinh! Chúc anh em mùa Noel an lành.";
    case "newyear": return "🎆 — Chúc mừng năm mới!";
    case "tet": return "🧧 — Cung chúc Tân Xuân!";
    case "lent": return "— Chúc anh em một Mùa Chay thánh thiện.";
    case "holyweek": return s.variant === "fri" ? "— Hôm nay Thứ Sáu Tuần Thánh: ăn chay và kiêng thịt." : "— Tuần Thánh: cùng đồng hành với Chúa.";
    case "easter": return "✨ — Alleluia! Chúc mừng Phục Sinh!";
    case "pentecost": return "🔥 — Xin Chúa Thánh Thần ngự đến!";
    case "mary": return "🌹 — Tháng Hoa kính Đức Mẹ.";
    case "patron": return "🎉 — Mừng Bổn mạng Lưu Xá!";
    default: return null;
  }
}

export type FxKind = "none" | "snow" | "stars" | "snow+stars" | "petals" | "bokeh" | "motes" | "embers" | "roses" | "leaves" | "fireworks";

export function seasonFx(s: SeasonState): FxKind {
  if (s.solemn || s.intensity === "off") return "none";
  switch (s.id) {
    case "advent": return "bokeh";
    case "christmas": return s.christmasFx === "snow" ? "snow" : s.christmasFx === "stars" ? "stars" : "snow+stars";
    case "newyear": return "fireworks";
    case "tet": return "petals";
    case "easter": return "motes";
    case "pentecost": return "embers";
    case "mary": return "roses";
    case "patron": return s.patron.style === "marian" ? "roses" : "leaves";
    default: return "none";
  }
}

export type Garland = { t: "lights" } | { t: "lanterns" } | { t: "rope" } | { t: "dots"; c: string } | { t: "line"; bg: string; shim?: boolean; h?: number } | null;

export function seasonGarland(s: SeasonState): Garland {
  switch (s.id) {
    case "advent":
      if (s.late) return { t: "lights" };
      return { t: "line", bg: s.variant === "3" ? "linear-gradient(90deg,transparent,#c2477e 15%,#f2a6c8 50%,#c2477e 85%,transparent)" : "linear-gradient(90deg,transparent,#6b3fa0 15%,#c2477e 50%,#6b3fa0 85%,transparent)" };
    case "christmas": return { t: "lights" };
    case "newyear": return { t: "line", bg: "linear-gradient(90deg,#ca8a04,#fff4c2,#e0a92e,#fff4c2,#ca8a04)", shim: true };
    case "tet": return { t: "lanterns" };
    case "lent": return { t: "line", bg: "linear-gradient(90deg,transparent,#8b7d9b 20%,#8b7d9b 80%,transparent)", h: 2 };
    case "holyweek":
      if (s.solemn) return null;
      return { t: "line", bg: s.variant === "thu" ? "linear-gradient(90deg,transparent,#c9a227 20%,#f6dc8c 50%,#c9a227 80%,transparent)" : "linear-gradient(90deg,transparent,#3f6212 20%,#84cc16 50%,#3f6212 80%,transparent)" };
    case "easter": return { t: "line", bg: "linear-gradient(90deg,#e8c766,#fff4c2,#c9a227,#fff4c2,#e8c766)", shim: true };
    case "pentecost": return { t: "line", bg: "linear-gradient(90deg,#dc2626,#f97316,#facc15,#f97316,#dc2626)", shim: true };
    case "mary": return { t: "dots", c: "#93c5fd" };
    case "patron": return s.patron.style === "marian" ? { t: "dots", c: "#93c5fd" } : { t: "rope" };
    default: return null;
  }
}

export function seasonLogo(s: SeasonState): OrnKey | null {
  if (s.solemn) return null;
  switch (s.id) {
    case "advent": return "flame";
    case "christmas": return "star";
    case "newyear": return "sparkle";
    case "tet": return "mai";
    case "holyweek": return s.variant === "palm" || s.variant === "week" ? "palm" : null;
    case "easter": return "sun";
    case "pentecost": return "fire";
    case "mary": return "rose";
    case "patron": return s.patron.style === "marian" ? "rose" : s.patron.style === "franciscan" ? "tau" : "sparkle";
    default: return null;
  }
}

export function seasonCorner(s: SeasonState): CornerKey | null {
  switch (s.id) {
    case "advent": return s.late ? "pine" : null;
    case "christmas":
    case "newyear": return "pine";
    case "tet": return "mai";
    case "easter": return "lily";
    case "mary": return "roses";
    case "patron": return s.patron.style === "marian" ? "roses" : "leaves";
    default: return null;
  }
}
