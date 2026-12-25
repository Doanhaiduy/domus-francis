#!/usr/bin/env node
// Sinh biểu tượng ứng dụng (PWA, favicon, thông báo đẩy) + bộ 40 icon theo 10 mùa lễ hội/phụng vụ.
//   node scripts/gen-icons.mjs
// Ghi: src/app/icon.png, src/app/apple-icon.png, public/icons/{icon-192,icon-512,icon-maskable-512,badge-72}.png,
//      public/og-default.png, public/icons/seasons/<seasonId>-{192,512,maskable-512,apple-180}.png
import sharp from "sharp";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
mkdirSync(path.join(ROOT, "public", "icons"), { recursive: true });
mkdirSync(path.join(ROOT, "public", "icons", "seasons"), { recursive: true });

// Hệ tọa độ 512×512. `scale` = vùng an toàn (maskable cần nội dung nằm trong ~80% giữa).
const cross = (size, color) => {
  const s = size;
  const w = s * 0.17; // bề dày
  const v = s * 0.56; // chiều dọc
  const h = s * 0.4; // chiều ngang
  const cx = s / 2;
  const top = s * 0.5 - v * 0.52;
  const arm = top + v * 0.3;
  return `<rect x="${cx - w / 2}" y="${top}" width="${w}" height="${v}" rx="${w * 0.18}" fill="${color}"/>
          <rect x="${cx - h / 2}" y="${arm}" width="${h}" height="${w}" rx="${w * 0.18}" fill="${color}"/>`;
};

const bg = (size, radius, from = "#5f3add", to = "#7857f8") => `
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs>
  <rect width="${size}" height="${size}" rx="${radius}" fill="url(#g)"/>`;

const svg = (size, { radius, scale = 1, color = "#ffffff", withBg = true, from = "#5f3add", to = "#7857f8", motif = "" }) => {
  const inner = size * scale;
  const off = (size - inner) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    ${withBg ? bg(size, radius, from, to) : ""}
    ${motif ? `<g transform="translate(${off} ${off}) scale(${inner / 512})">${motif}</g>` : ""}
    <g transform="translate(${off} ${off})">${cross(inner, color)}</g>
  </svg>`;
};

const out = async (file, size, opts) => {
  const buf = await sharp(Buffer.from(svg(size, opts))).png({ compressionLevel: 9 }).toBuffer();
  await sharp(buf).toFile(path.join(ROOT, file));
  console.log("✓", file, `${size}×${size}`);
};

// Icon mặc định (Thường Niên)
await out("public/icons/icon-192.png", 192, { radius: 44 });
await out("public/icons/icon-512.png", 512, { radius: 112 });
await out("public/icons/icon-maskable-512.png", 512, { radius: 0, scale: 0.78 });
await out("src/app/icon.png", 512, { radius: 112 });
await out("src/app/apple-icon.png", 180, { radius: 0 });
await out("public/icons/badge-72.png", 72, { radius: 0, withBg: false });

// Ảnh chia sẻ mặc định 1200×630 (Open Graph)
{
  const W = 1200;
  const H = 630;
  const og = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4d2dbf"/><stop offset="0.55" stop-color="#5f3add"/><stop offset="1" stop-color="#7857f8"/></linearGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#g)"/>
    <circle cx="1080" cy="80" r="260" fill="#ffffff" fill-opacity="0.08"/>
    <circle cx="90" cy="600" r="220" fill="#a5b4fc" fill-opacity="0.15"/>
    <g transform="translate(${(W - 420) / 2} ${(H - 420) / 2})">${cross(420, "#ffffff")}</g>
  </svg>`;
  await sharp(Buffer.from(og)).png({ compressionLevel: 9 }).toFile(path.join(ROOT, "public/og-default.png"));
  console.log("✓ public/og-default.png 1200×630");
}

// Họa tiết SVG tinh tế (hệ 512×512) cho 10 mùa
const star4 = (x, y, r, fill, op = 0.9) =>
  `<path d="M${x} ${y - r} L${x + r * 0.28} ${y - r * 0.28} L${x + r} ${y} L${x + r * 0.28} ${y + r * 0.28} L${x} ${y + r} L${x - r * 0.28} ${y + r * 0.28} L${x - r} ${y} L${x - r * 0.28} ${y - r * 0.28} Z" fill="${fill}" fill-opacity="${op}"/>`;

const blossom = (x, y, r, fill) => {
  const petals = [0, 72, 144, 216, 288]
    .map((deg) => {
      const a = (deg * Math.PI) / 180;
      return `<circle cx="${(x + Math.cos(a) * r * 0.65).toFixed(1)}" cy="${(y + Math.sin(a) * r * 0.65).toFixed(1)}" r="${(r * 0.45).toFixed(1)}" fill="${fill}" fill-opacity="0.9"/>`;
    })
    .join("");
  return `${petals}<circle cx="${x}" cy="${y}" r="${(r * 0.25).toFixed(1)}" fill="#fef08a"/>`;
};

const SEASONS = [
  {
    id: "advent",
    from: "#3b1c63",
    to: "#6b3fa0",
    color: "#ffffff",
    motif: `<circle cx="256" cy="256" r="196" fill="none" stroke="#e9d5ff" stroke-opacity="0.28" stroke-width="10" stroke-dasharray="18 14"/>
            <circle cx="136" cy="116" r="13" fill="#fde68a" fill-opacity="0.9"/>
            <circle cx="376" cy="116" r="13" fill="#fde68a" fill-opacity="0.9"/>
            <circle cx="116" cy="396" r="13" fill="#f9a8d4" fill-opacity="0.92"/>
            <circle cx="396" cy="396" r="13" fill="#fde68a" fill-opacity="0.9"/>`,
  },
  {
    id: "christmas",
    from: "#991b1b",
    to: "#14532d",
    color: "#ffffff",
    motif: `${star4(386, 118, 44, "#fef08a", 0.96)}
            <circle cx="118" cy="126" r="11" fill="#ffffff" fill-opacity="0.72"/>
            <circle cx="102" cy="238" r="8" fill="#ffffff" fill-opacity="0.55"/>
            <circle cx="404" cy="284" r="10" fill="#ffffff" fill-opacity="0.62"/>
            <circle cx="138" cy="394" r="9" fill="#ffffff" fill-opacity="0.6"/>
            <circle cx="364" cy="404" r="7" fill="#fef08a" fill-opacity="0.65"/>`,
  },
  {
    id: "newyear",
    from: "#1e1b4b",
    to: "#4338ca",
    color: "#fef9c3",
    motif: `${star4(118, 128, 34, "#fde68a", 0.92)}${star4(398, 138, 28, "#fde68a", 0.85)}${star4(388, 378, 30, "#a5b4fc", 0.8)}
            <circle cx="128" cy="378" r="10" fill="#fde68a" fill-opacity="0.75"/>
            <circle cx="256" cy="76" r="7" fill="#ffffff" fill-opacity="0.8"/>`,
  },
  {
    id: "tet",
    from: "#991b1b",
    to: "#dc2626",
    color: "#fef08a",
    motif: `<circle cx="256" cy="256" r="204" fill="none" stroke="#ffd23f" stroke-opacity="0.34" stroke-width="8"/>
            ${blossom(114, 122, 28, "#ffd23f")}
            ${blossom(400, 386, 30, "#ffd23f")}
            ${blossom(398, 114, 18, "#fde68a")}
            ${blossom(116, 396, 16, "#fde68a")}`,
  },
  {
    id: "lent",
    from: "#3b3446",
    to: "#6b5b7b",
    color: "#f5f0fa",
    motif: `<circle cx="256" cy="256" r="190" fill="none" stroke="#ddd6fe" stroke-opacity="0.22" stroke-width="10"/>`,
  },
  {
    id: "holyweek",
    from: "#450a0a",
    to: "#7f1d1d",
    color: "#fff7ed",
    motif: `<circle cx="256" cy="256" r="192" fill="none" stroke="#fca5a5" stroke-opacity="0.26" stroke-width="8"/>
            <circle cx="256" cy="256" r="218" fill="none" stroke="#fef3c7" stroke-opacity="0.14" stroke-width="4"/>`,
  },
  {
    id: "easter",
    from: "#b45309",
    to: "#eab308",
    color: "#ffffff",
    motif: `<circle cx="256" cy="220" r="145" fill="#fef9c3" fill-opacity="0.22"/>
            ${star4(256, 220, 210, "#fef9c3", 0.2)}
            ${star4(392, 116, 26, "#ffffff", 0.86)}
            ${star4(118, 388, 22, "#fef9c3", 0.8)}`,
  },
  {
    id: "pentecost",
    from: "#991b1b",
    to: "#ea580c",
    color: "#ffffff",
    motif: `<path d="M256 64 C286 112 316 142 290 190 C276 214 236 214 222 190 C196 142 226 112 256 64 Z" fill="#fed7aa" fill-opacity="0.26"/>
            <circle cx="118" cy="146" r="10" fill="#fed7aa" fill-opacity="0.65"/>
            <circle cx="394" cy="166" r="12" fill="#fde68a" fill-opacity="0.6"/>
            <circle cx="378" cy="390" r="9" fill="#fed7aa" fill-opacity="0.55"/>`,
  },
  {
    id: "mary",
    from: "#1e3a8a",
    to: "#2563eb",
    color: "#ffffff",
    motif: Array.from({ length: 12 }, (_, i) => {
      const a = ((i * 30 - 90) * Math.PI) / 180;
      const sx = 256 + Math.cos(a) * 194;
      const sy = 256 + Math.sin(a) * 194;
      return `<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="9" fill="#dbeafe" fill-opacity="0.72"/>`;
    }).join(""),
  },
  {
    id: "patron",
    from: "#5c3a1e",
    to: "#7a5230",
    color: "#fdf6e3",
    motif: `<circle cx="256" cy="256" r="192" fill="none" stroke="#fde68a" stroke-opacity="0.34" stroke-width="8"/>
            ${star4(392, 118, 28, "#fde68a", 0.88)}
            ${star4(118, 392, 22, "#fde68a", 0.72)}`,
  },
];

for (const s of SEASONS) {
  await out(`public/icons/seasons/${s.id}-192.png`, 192, { radius: 44, from: s.from, to: s.to, color: s.color, motif: s.motif });
  await out(`public/icons/seasons/${s.id}-512.png`, 512, { radius: 112, from: s.from, to: s.to, color: s.color, motif: s.motif });
  await out(`public/icons/seasons/${s.id}-maskable-512.png`, 512, { radius: 0, scale: 0.78, from: s.from, to: s.to, color: s.color, motif: s.motif });
  await out(`public/icons/seasons/${s.id}-apple-180.png`, 180, { radius: 0, from: s.from, to: s.to, color: s.color, motif: s.motif });
}
