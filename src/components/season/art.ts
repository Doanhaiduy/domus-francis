// Hình minh họa theo mùa — SVG thuần dựng bằng mã (vài KB, đổi màu được, không ảnh ngoài).
// Trả về CHUỖI SVG để gắn bằng dangerouslySetInnerHTML: mọi giá trị đều là hằng số/ số trong mã này, KHÔNG chứa dữ liệu người dùng.
// Lớp chuyển động (s-flame, s-tw, s-lan, s-rays, s-bulb) định nghĩa ở globals.css (khối "GIAO DIỆN THEO MÙA") và tự tắt khi
// người dùng chọn "Tĩnh" hoặc thiết bị bật Giảm chuyển động.

const f1 = (n: number) => (+n).toFixed(1);

export function flower(x: number, y: number, s: number, petal = "#ffd21f", edge = "#e9a400", center = "#e07b00"): string {
  let o = "";
  for (let i = 0; i < 5; i++) {
    const a = ((i * 72 - 90) * Math.PI) / 180;
    const px = x + Math.cos(a) * s * 0.55;
    const py = y + Math.sin(a) * s * 0.55;
    o += `<ellipse cx="${f1(px)}" cy="${f1(py)}" rx="${f1(s * 0.42)}" ry="${f1(s * 0.56)}" transform="rotate(${i * 72} ${f1(px)} ${f1(py)})" fill="${petal}" stroke="${edge}" stroke-width=".6"/>`;
  }
  return o + `<circle cx="${x}" cy="${y}" r="${f1(s * 0.28)}" fill="${center}"/>`;
}

function rose(x: number, y: number, r: number, c = "#e11d48", d = "#9f1239"): string {
  return `<g transform="translate(${x} ${y})"><circle r="${r}" fill="${c}"/><path d="M${f1(-r * 0.55)} 0 a ${f1(r * 0.55)} ${f1(r * 0.55)} 0 1 1 ${f1(r * 1.1)} 0 a ${f1(r * 0.38)} ${f1(r * 0.38)} 0 1 1 ${f1(-r * 0.76)} 0 a ${f1(r * 0.2)} ${f1(r * 0.2)} 0 1 1 ${f1(r * 0.4)} 0" fill="none" stroke="${d}" stroke-width="${f1(r * 0.15)}" stroke-linecap="round"/></g>`;
}

function lily(x: number, y: number, s = 1): string {
  return `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 0 C 2 -20 0 -40 4 -62" stroke="#4d7c0f" stroke-width="2.4" fill="none"/><path d="M1 -18 C -10 -26 -16 -22 -20 -30 C -10 -32 -4 -28 1 -22Z" fill="#65a30d"/><g transform="translate(4 -62) rotate(-16)"><path d="M0 0 C -10 -4 -16 -16 -12 -26 C -7 -18 -3 -16 0 -20 C 3 -16 7 -18 12 -26 C 16 -16 10 -4 0 0Z" fill="#fffdf5" stroke="#d9cfae" stroke-width=".8"/><path d="M0 -2 L -2 -16 M0 -2 L 2 -16" stroke="#e0b83a" stroke-width="1.2"/><circle cx="-2" cy="-17" r="1.4" fill="#d4a017"/><circle cx="2" cy="-17" r="1.4" fill="#d4a017"/></g></g>`;
}

function star5(cx: number, cy: number, R: number, r: number, fill: string): string {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r : R;
    pts.push(`${f1(cx + Math.cos(a) * rr)},${f1(cy + Math.sin(a) * rr)}`);
  }
  return `<polygon points="${pts.join(" ")}" fill="${fill}"/>`;
}

function lanternBody(cx: number, top: number, k = 1): string {
  const y = top;
  return `<line x1="${cx}" y1="${y}" x2="${cx}" y2="${y + 14 * k}" stroke="#b8860b" stroke-width="1.5"/>
  <rect x="${cx - 8 * k}" y="${y + 12 * k}" width="${16 * k}" height="${5 * k}" rx="1.5" fill="#f2c230"/>
  <ellipse cx="${cx}" cy="${y + 36 * k}" rx="${17 * k}" ry="${20 * k}" fill="#d7261e"/>
  <path d="M${cx} ${y + 16 * k} C ${cx - 10 * k} ${y + 24 * k} ${cx - 10 * k} ${y + 48 * k} ${cx} ${y + 56 * k} M${cx} ${y + 16 * k} C ${cx + 10 * k} ${y + 24 * k} ${cx + 10 * k} ${y + 48 * k} ${cx} ${y + 56 * k} M${cx} ${y + 16 * k} V${y + 56 * k}" stroke="#a3121a" stroke-width="1.2" fill="none"/>
  <ellipse cx="${cx - 6 * k}" cy="${y + 30 * k}" rx="${3 * k}" ry="${7 * k}" fill="#ff8a7a" opacity=".45"/>
  <rect x="${cx - 7 * k}" y="${y + 54 * k}" width="${14 * k}" height="${5 * k}" rx="1.5" fill="#f2c230"/>
  <path d="M${cx - 4 * k} ${y + 59 * k} V${y + 74 * k} M${cx} ${y + 59 * k} V${y + 78 * k} M${cx + 4 * k} ${y + 59 * k} V${y + 74 * k}" stroke="#f2c230" stroke-width="1.6"/>`;
}
export const lanternSVG = (w: number) => `<svg viewBox="0 0 40 82" width="${w}" height="${Math.round(w * 2.05)}" aria-hidden="true">${lanternBody(20, 0)}</svg>`;

function frond(x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, len: number, color: string): string {
  let leaves = "";
  for (let t = 0.08; t < 0.98; t += 0.055) {
    const x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1;
    const y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * y1;
    const dx = 2 * (1 - t) * (cx - x0) + 2 * t * (x1 - cx);
    const dy = 2 * (1 - t) * (cy - y0) + 2 * t * (y1 - cy);
    const L = Math.hypot(dx, dy);
    const ux = dx / L, uy = dy / L, nx = -uy, ny = ux, l = len * (1 - t * 0.55);
    for (const s of [1, -1]) {
      const ex = x + (nx * s * 0.8 + ux * 0.6) * l;
      const ey = y + (ny * s * 0.8 + uy * 0.6) * l;
      leaves += `M${f1(x)} ${f1(y)} Q${f1(x + nx * s * l * 0.5 + ux * l * 0.1)} ${f1(y + ny * s * l * 0.5 + uy * l * 0.1)} ${f1(ex)} ${f1(ey)} `;
    }
  }
  return `<path d="M${x0} ${y0} Q${cx} ${cy} ${x1} ${y1}" stroke="#3f6212" stroke-width="2.4" fill="none"/><path d="${leaves}" stroke="${color}" stroke-width="2" fill="none" stroke-linecap="round"/>`;
}

const flameP = (x: number, y: number, s: number, a: string, b: string, delay: number) =>
  `<g class="s-flame" style="animation-delay:${delay}s"><path d="M${f1(x)} ${f1(y - 16 * s)} C ${f1(x + 7 * s)} ${f1(y - 8 * s)} ${f1(x + 6 * s)} ${f1(y)} ${f1(x)} ${f1(y)} C ${f1(x - 6 * s)} ${f1(y)} ${f1(x - 7 * s)} ${f1(y - 8 * s)} ${f1(x)} ${f1(y - 16 * s)}Z" fill="${a}"/><path d="M${f1(x)} ${f1(y - 9 * s)} C ${f1(x + 3 * s)} ${f1(y - 5 * s)} ${f1(x + 3 * s)} ${f1(y - 1 * s)} ${f1(x)} ${f1(y - 1 * s)} C ${f1(x - 3 * s)} ${f1(y - 1 * s)} ${f1(x - 3 * s)} ${f1(y - 5 * s)} ${f1(x)} ${f1(y - 9 * s)}Z" fill="${b}"/></g>`;

const svg = (body: string, defs = "") => `<svg viewBox="0 0 220 162" aria-hidden="true" focusable="false">${defs ? `<defs>${defs}</defs>` : ""}${body}</svg>`;

/* ------------------------------ Hình banner ------------------------------ */

function adventArt(week: number): string {
  const V = "#7b4bb0", R = "#e690b8";
  const C = [
    { x: 58, b: 140, h: 52, c: V },
    { x: 84, b: 106, h: 44, c: V },
    { x: 136, b: 106, h: 44, c: R },
    { x: 162, b: 140, h: 52, c: V },
  ];
  const candle = (k: (typeof C)[number], i: number) => {
    const top = k.b - k.h;
    let o = `<rect x="${k.x - 7}" y="${top}" width="14" height="${k.h}" rx="2.5" fill="${k.c}"/><rect x="${k.x - 4}" y="${top + 3}" width="3" height="${k.h - 8}" rx="1.5" fill="#fff" opacity=".25"/><line x1="${k.x}" y1="${top}" x2="${k.x}" y2="${top - 5}" stroke="#2b2118" stroke-width="1.4"/>`;
    if (i < week)
      o += `<g class="s-flame" style="animation-delay:${i * 0.31}s"><circle cx="${k.x}" cy="${top - 12}" r="17" fill="url(#szAdvGlow)"/><path d="M${k.x} ${top - 25} C ${k.x + 6} ${top - 15} ${k.x + 5} ${top - 6} ${k.x} ${top - 5} C ${k.x - 5} ${top - 6} ${k.x - 6} ${top - 15} ${k.x} ${top - 25}Z" fill="#ffb627"/><path d="M${k.x} ${top - 17} C ${k.x + 3} ${top - 12} ${k.x + 2.5} ${top - 7} ${k.x} ${top - 6} C ${k.x - 2.5} ${top - 7} ${k.x - 3} ${top - 12} ${k.x} ${top - 17}Z" fill="#fff6d6"/></g>`;
    return o;
  };
  const berries = [[26, 120], [44, 136], [92, 142], [128, 142], [176, 136], [196, 120], [66, 104], [154, 104]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.2" fill="#d1213f"/>`).join("");
  return svg(
    `<ellipse cx="110" cy="122" rx="92" ry="20" fill="none" stroke="#1d4a2c" stroke-width="18"/>
    <ellipse cx="110" cy="122" rx="92" ry="20" fill="none" stroke="#2f7a45" stroke-width="9" stroke-dasharray="7 5"/>
    ${candle(C[1], 1)}${candle(C[2], 2)}
    <path d="M18 122 A92 20 0 0 0 202 122" fill="none" stroke="#1d4a2c" stroke-width="18"/>
    <path d="M18 122 A92 20 0 0 0 202 122" fill="none" stroke="#3a8f52" stroke-width="8" stroke-dasharray="6 6"/>
    ${candle(C[0], 0)}${candle(C[3], 3)}
    <path d="M40 140 q10 -8 20 0 M150 140 q10 -8 20 0" stroke="#2f7a45" stroke-width="6" fill="none" stroke-linecap="round"/>
    ${berries}
    <path d="M110 146 l-14 12 M110 146 l14 12" stroke="#7b4bb0" stroke-width="5" stroke-linecap="round"/><circle cx="110" cy="146" r="4" fill="#9b6bd0"/>`,
    `<radialGradient id="szAdvGlow"><stop offset="0" stop-color="#ffd27a" stop-opacity=".85"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></radialGradient>`,
  );
}

function christmasArt(): string {
  const stars = [[20, 20, 1.2], [46, 40, 0.9], [70, 14, 1.3], [96, 32, 0.8], [120, 12, 1], [202, 74, 1], [192, 16, 0.9], [30, 66, 0.8], [140, 44, 0.7], [212, 42, 1.1]]
    .map(([x, y, r], i) => `<circle class="s-tw" style="animation-delay:${(i * 0.37).toFixed(2)}s" cx="${x}" cy="${y}" r="${r}" fill="#fff"/>`)
    .join("");
  return svg(
    `${stars}
    <path d="M168 40 L116 128 L132 128 Z" fill="url(#szXRay)"/>
    <circle cx="168" cy="38" r="30" fill="url(#szXGlow)" class="s-tw" style="animation-duration:4s"/>
    <path d="M168 12 L171 34 L192 38 L171 42 L168 66 L165 42 L144 38 L165 34Z" fill="#fff6d0"/>
    <path d="M0 132 C 40 112 80 116 110 126 C 140 136 180 112 220 120 L220 162 L0 162Z" fill="#0a2318"/>
    <ellipse cx="104" cy="126" rx="46" ry="20" fill="url(#szXIn)"/>
    <path d="M62 100 L104 74 L146 100 Z" fill="#20140c"/>
    <rect x="68" y="100" width="4" height="32" fill="#20140c"/><rect x="136" y="100" width="4" height="32" fill="#20140c"/>
    <path d="M92 124 L116 124 L112 131 L96 131Z" fill="#3a2616"/>
    <ellipse cx="104" cy="122" rx="7" ry="3.4" fill="#f6e7c8"/>
    <circle cx="104" cy="117" r="6" fill="none" stroke="#ffd36b" stroke-width="1.2" opacity=".85"/>
    <path d="M80 132 C 80 118 82 110 86 107 C 89 104 93 105 94 109 C 96 114 96 124 97 132Z" fill="#1c2d4f"/>
    <path d="M114 132 C 114 116 116 106 120 103 C 123 101 127 103 128 107 C 130 116 129 124 130 132Z" fill="#2e2115"/>
    <line x1="133" y1="98" x2="133" y2="132" stroke="#4a3522" stroke-width="2"/>`,
    `<radialGradient id="szXGlow"><stop offset="0" stop-color="#fff2b3" stop-opacity=".95"/><stop offset=".4" stop-color="#ffd76a" stop-opacity=".35"/><stop offset="1" stop-color="#ffd76a" stop-opacity="0"/></radialGradient>
    <linearGradient id="szXRay" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe08a" stop-opacity=".5"/><stop offset="1" stop-color="#ffe08a" stop-opacity="0"/></linearGradient>
    <radialGradient id="szXIn"><stop offset="0" stop-color="#ffd27a" stop-opacity=".9"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></radialGradient>`,
  );
}

function newyearArt(year: number): string {
  const burst = (cx: number, cy: number, r: number, c: string, d: number) => {
    let o = "";
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8;
      o += `<line x1="${f1(cx + Math.cos(a) * r * 0.35)}" y1="${f1(cy + Math.sin(a) * r * 0.35)}" x2="${f1(cx + Math.cos(a) * r)}" y2="${f1(cy + Math.sin(a) * r)}" stroke="${c}" stroke-width="1.6" stroke-linecap="round"/>`;
    }
    return `<g class="s-tw" style="animation-delay:${d}s">${o}</g>`;
  };
  return svg(
    `${burst(58, 46, 30, "#fde68a", 0)}${burst(170, 36, 24, "#f9a8d4", 0.8)}${burst(126, 78, 18, "#a5b4fc", 1.5)}
    <text x="110" y="146" text-anchor="middle" font-family="inherit" font-weight="800" font-size="54" fill="url(#szNy)" letter-spacing="2">${year}</text>`,
    `<linearGradient id="szNy" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff7cc"/><stop offset="1" stop-color="#e0a92e"/></linearGradient>`,
  );
}

function tetArt(): string {
  const fl = [[150, 40, 9], [176, 52, 8], [120, 64, 10], [96, 82, 9], [70, 96, 8], [190, 70, 7], [134, 26, 7], [112, 18, 6], [84, 108, 7], [56, 100, 6]].map(([x, y, s]) => flower(x, y, s)).join("");
  const buds = [[160, 30], [104, 92], [194, 60], [128, 52], [64, 108]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6" fill="#c9a227"/>`).join("");
  return svg(`<path d="M214 6 C 180 26 160 40 132 62 C 108 82 86 96 44 104" stroke="#5a3418" stroke-width="5" fill="none" stroke-linecap="round"/>
    <path d="M158 42 C 148 28 138 20 124 16" stroke="#5a3418" stroke-width="3" fill="none" stroke-linecap="round"/>
    <path d="M112 76 C 108 92 100 104 88 114" stroke="#5a3418" stroke-width="3" fill="none" stroke-linecap="round"/>
    <path d="M170 36 C 184 46 190 58 194 72" stroke="#5a3418" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    ${buds}${fl}
    <g class="s-lan" style="transform-origin:30px 0px">${lanternBody(30, 0, 0.9)}</g>
    <g transform="rotate(-8 152 124)"><rect x="128" y="98" width="46" height="58" rx="6" fill="#e0262b" stroke="#ffcf4a" stroke-width="1.4"/><path d="M128 106 L151 122 L174 106" fill="none" stroke="#ffcf4a" stroke-width="1.4"/><circle cx="151" cy="130" r="11" fill="#f5c542"/><path d="M151 123 V137 M145 128 H157" stroke="#b3121f" stroke-width="2.4" stroke-linecap="round"/></g>`);
}

function lentArt(): string {
  return svg(`<circle cx="170" cy="46" r="17" fill="#efe2c4" opacity=".55"/>
    <path d="M0 122 C 50 102 90 106 130 118 C 160 126 190 114 220 110 L220 162 L0 162Z" fill="#7a7088"/>
    <path d="M0 136 C 60 122 120 132 220 126 L220 162 L0 162Z" fill="#5f566d"/>
    <rect x="96" y="34" width="9" height="88" rx="1.5" fill="#8b6b4a"/><rect x="78" y="54" width="45" height="8" rx="1.5" fill="#8b6b4a"/>
    <ellipse cx="100.5" cy="58" rx="13" ry="5" fill="none" stroke="#3d2f22" stroke-width="2" stroke-dasharray="2 2"/>
    <path d="M40 150 q4 -8 8 0 M176 146 q4 -7 8 0" stroke="#4b4357" stroke-width="2" fill="none"/>`);
}

function holyArt(v: string | null): string {
  if (v === "palm" || v === "week") return svg(`${frond(60, 158, 80, 84, 150, 22, 22, "#65a30d")}${frond(166, 158, 140, 92, 62, 28, 20, "#84cc16")}`);
  if (v === "thu") {
    let rays = "";
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8;
      rays += `<line x1="${f1(110 + Math.cos(a) * 22)}" y1="${f1(44 + Math.sin(a) * 22)}" x2="${f1(110 + Math.cos(a) * 36)}" y2="${f1(44 + Math.sin(a) * 36)}" stroke="#f6dc8c" stroke-width="1.4" stroke-linecap="round" opacity=".8"/>`;
    }
    return svg(
      `<circle cx="110" cy="44" r="44" fill="url(#szHost)"/><g>${rays}</g>
      <circle cx="110" cy="44" r="17" fill="#fbf3dc" stroke="#e4cf9a" stroke-width="1.4"/><path d="M110 34 V54 M100 44 H120" stroke="#c9a227" stroke-width="2"/>
      <path d="M84 72 H136 C136 98 124 110 110 112 C96 110 84 98 84 72Z" fill="url(#szGold)"/>
      <rect x="106" y="112" width="8" height="22" fill="url(#szGold)"/><ellipse cx="110" cy="116" rx="8" ry="3" fill="#b8902a"/>
      <path d="M84 144 C 92 132 128 132 136 144Z" fill="url(#szGold)"/>`,
      `<linearGradient id="szGold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbe7a1"/><stop offset=".5" stop-color="#d4a537"/><stop offset="1" stop-color="#9a7420"/></linearGradient><radialGradient id="szHost"><stop offset="0" stop-color="#fff8dc" stop-opacity=".9"/><stop offset="1" stop-color="#fff8dc" stop-opacity="0"/></radialGradient>`,
    );
  }
  return svg(
    `<circle cx="110" cy="70" r="72" fill="url(#szFri)"/>
    <rect x="104" y="14" width="12" height="140" fill="#46464f"/><rect x="66" y="40" width="88" height="11" fill="#46464f"/>
    <path d="M72 46 Q110 60 148 46 L144 54 Q130 86 120 106 L116 60 L104 60 L100 106 Q90 86 76 54Z" fill="#e7e5e4" opacity=".9"/>
    <ellipse cx="110" cy="152" rx="18" ry="5" fill="none" stroke="#71717a" stroke-width="2" stroke-dasharray="2 2.5"/>`,
    `<radialGradient id="szFri"><stop offset="0" stop-color="#ffffff" stop-opacity=".12"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient>`,
  );
}

function easterArt(): string {
  let rays = "";
  for (let i = 0; i < 14; i++) {
    const a = (i * Math.PI * 2) / 14;
    rays += `<path d="M150 56 L${f1(150 + Math.cos(a) * 130)} ${f1(56 + Math.sin(a) * 130)} L${f1(150 + Math.cos(a + 0.1) * 130)} ${f1(56 + Math.sin(a + 0.1) * 130)}Z"/>`;
  }
  return svg(
    `<g class="s-rays" fill="#ffd86b" opacity=".42">${rays}</g>
    <circle cx="150" cy="56" r="34" fill="url(#szSun)"/>
    <path d="M58 136 C 58 92 88 72 122 72 C 156 72 182 96 182 136Z" fill="#cbbd9c"/>
    <path d="M58 136 C 58 92 88 72 122 72 C 140 72 156 79 166 90 C 150 84 120 84 100 96 C 80 108 72 122 70 136Z" fill="#b8a888"/>
    <path d="M104 136 V112 A18 18 0 0 1 140 112 V136Z" fill="#3b3226"/>
    <ellipse cx="122" cy="128" rx="22" ry="12" fill="url(#szTomb)" opacity=".85"/>
    <circle cx="198" cy="122" r="18" fill="#a39675" stroke="#8a7e60" stroke-width="1.5"/>
    <path d="M0 138 Q110 124 220 138 L220 162 L0 162Z" fill="#6aa84f"/>
    ${lily(24, 152, 0.95)}${lily(46, 156, 0.8)}${lily(206, 158, 0.66)}`,
    `<radialGradient id="szSun"><stop offset="0" stop-color="#fffbe6"/><stop offset=".45" stop-color="#ffe9a3" stop-opacity=".9"/><stop offset="1" stop-color="#ffd25e" stop-opacity="0"/></radialGradient><radialGradient id="szTomb"><stop offset="0" stop-color="#fff6cf"/><stop offset="1" stop-color="#fff6cf" stop-opacity="0"/></radialGradient>`,
  );
}

function pentecostArt(): string {
  let rays = "";
  for (let i = -3; i <= 3; i++) rays += `<line x1="112" y1="58" x2="${112 + i * 26}" y2="150" stroke="#ffd9a8" stroke-width="1.2" opacity=".5"/>`;
  return svg(`${rays}
    <path d="M110 40 C 128 36 146 44 156 56 C 142 54 130 58 122 66 C 116 72 104 74 94 70 C 102 64 104 56 102 50 C 94 52 86 50 80 44 C 90 44 100 42 110 40Z" fill="#fff"/>
    <path d="M116 46 C 124 22 144 10 170 8 C 158 22 148 36 134 50Z" fill="#fff" opacity=".96"/>
    <path d="M106 46 C 96 24 78 14 54 12 C 66 26 78 38 96 50Z" fill="#fff" opacity=".92"/>
    <circle cx="148" cy="50" r="1.6" fill="#7f1d1d"/>
    ${flameP(36, 150, 1.1, "#ff6a00", "#ffd27a", 0)}${flameP(74, 144, 1, "#ff3b1f", "#ffb347", 0.3)}${flameP(112, 140, 1.3, "#ff6a00", "#ffe08a", 0.6)}${flameP(150, 144, 1, "#ff3b1f", "#ffb347", 0.2)}${flameP(188, 150, 1.1, "#ff6a00", "#ffd27a", 0.5)}`);
}

function maryArt(): string {
  let st = "";
  for (let i = 0; i < 12; i++) {
    const th = ((200 + (i * 140) / 11) * Math.PI) / 180;
    st += star5(110 + Math.cos(th) * 74, 100 + Math.sin(th) * 74, 6, 2.6, "#fde68a");
  }
  return svg(
    `<circle cx="110" cy="92" r="52" fill="url(#szMary)"/><g class="s-tw" style="animation-duration:4s">${st}</g>
    <text x="110" y="112" text-anchor="middle" font-family="Georgia, serif" font-size="58" font-weight="700" fill="#ffffff">M</text>
    <path d="M110 46 V66 M101 54 H119" stroke="#ffffff" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M40 152 q10 -12 26 -6 M172 150 q12 -12 24 -4" stroke="#4d7c0f" stroke-width="3" fill="none"/>
    <ellipse cx="58" cy="146" rx="9" ry="4" fill="#65a30d" transform="rotate(-20 58 146)"/><ellipse cx="168" cy="146" rx="9" ry="4" fill="#65a30d" transform="rotate(20 168 146)"/>
    ${rose(70, 142, 10)}${rose(90, 150, 8, "#f472b6", "#be185d")}${rose(150, 144, 10, "#fda4af", "#e11d48")}${rose(130, 152, 8)}${rose(110, 146, 7, "#fff1f2", "#fda4af")}`,
    `<radialGradient id="szMary"><stop offset="0" stop-color="#ffffff" stop-opacity=".7"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient>`,
  );
}

function franciscanArt(tau: boolean): string {
  let sr = "";
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    sr += `<line x1="${f1(170 + Math.cos(a) * 20)}" y1="${f1(38 + Math.sin(a) * 20)}" x2="${f1(170 + Math.cos(a) * 28)}" y2="${f1(38 + Math.sin(a) * 28)}" stroke="#f6d36b" stroke-width="2" stroke-linecap="round"/>`;
  }
  const bird = (x: number, y: number, s: number) => `<path d="M${x - 7 * s} ${y} q ${3.5 * s} ${-5 * s} ${7 * s} 0 q ${3.5 * s} ${-5 * s} ${7 * s} 0" stroke="#f3e8d0" stroke-width="1.8" fill="none" stroke-linecap="round"/>`;
  const leaf = (x: number, y: number, r: number, c: string) => `<path d="M${x} ${y} q 8 -10 0 -22 q -8 12 0 22Z" fill="${c}" transform="rotate(${r} ${x} ${y})"/>`;
  const cross = tau
    ? `<path d="M76 50 Q110 44 144 50 L144 64 Q128 62 118 64 L120 142 L100 142 L102 64 Q92 62 76 64Z" fill="#9a6a3c" stroke="#5a3a1c" stroke-width="1.5" stroke-linejoin="round"/>`
    : `<rect x="102" y="40" width="16" height="102" rx="2" fill="#9a6a3c" stroke="#5a3a1c" stroke-width="1.5"/><rect x="78" y="62" width="64" height="14" rx="2" fill="#9a6a3c" stroke="#5a3a1c" stroke-width="1.5"/>`;
  return svg(`<g class="s-rays">${sr}</g><circle cx="170" cy="38" r="15" fill="#f2c94c"/>
    ${bird(40, 34, 1.1)}${bird(62, 24, 0.85)}${bird(80, 40, 0.7)}
    <path d="M0 140 C 60 124 140 130 220 122 L220 162 L0 162Z" fill="#4d6b1f"/>
    ${cross}
    ${leaf(40, 146, -30, "#84cc16")}${leaf(52, 150, 10, "#65a30d")}${leaf(176, 148, 25, "#a16207")}${leaf(190, 150, -10, "#84cc16")}`);
}

export type ArtKey = "advent" | "christmas" | "newyear" | "tet" | "lent" | "holy" | "easter" | "pentecost" | "mary" | "franciscan" | "patronGeneric";
export function artSvg(key: ArtKey, opts: { week?: number; variant?: string | null; year?: number } = {}): string {
  switch (key) {
    case "advent": return adventArt(opts.week ?? 1);
    case "christmas": return christmasArt();
    case "newyear": return newyearArt(opts.year ?? new Date().getFullYear() + 1);
    case "tet": return tetArt();
    case "lent": return lentArt();
    case "holy": return holyArt(opts.variant ?? null);
    case "easter": return easterArt();
    case "pentecost": return pentecostArt();
    case "mary": return maryArt();
    case "franciscan": return franciscanArt(true);
    case "patronGeneric": return franciscanArt(false);
  }
}

/* ------------------------------ Trang trí logo ------------------------------ */

export type OrnKey = "star" | "flame" | "fire" | "mai" | "sun" | "rose" | "tau" | "sparkle" | "palm";
const ORN: Record<OrnKey, () => string> = {
  star: () => `<svg viewBox="0 0 24 24" class="s-glow" aria-hidden="true"><path d="M12 1.8l2.8 6.3 6.9.7-5.2 4.6 1.5 6.8L12 16.7l-6 3.5 1.5-6.8-5.2-4.6 6.9-.7z" fill="#f7cd4a" stroke="#a87a12" stroke-width=".9" stroke-linejoin="round"/></svg>`,
  flame: () => `<svg viewBox="0 0 24 24" aria-hidden="true"><g class="s-flame"><path d="M12 2.5c2.2 3.6 6 5.6 6 10.5a6 6 0 0 1-12 0c0-2.9 1.6-4.9 2.8-6.6.2 1.7.9 2.8 2 3 .1-2.7-.1-4.8 1.2-6.9z" fill="#ffae1a" stroke="#c96b00" stroke-width=".6"/><path d="M12 10.5c1 1.8 2.8 2.8 2.8 5a2.8 2.8 0 0 1-5.6 0c0-1.3.8-2.2 1.3-3 .3.8.7 1.2 1.3 1.3.1-1.2-.1-2.2.2-3.3z" fill="#fff4c4"/></g></svg>`,
  fire: () => `<svg viewBox="0 0 24 24" aria-hidden="true"><g class="s-flame"><path d="M12 2.5c2.2 3.6 6 5.6 6 10.5a6 6 0 0 1-12 0c0-2.9 1.6-4.9 2.8-6.6.2 1.7.9 2.8 2 3 .1-2.7-.1-4.8 1.2-6.9z" fill="#ef4444" stroke="#991b1b" stroke-width=".6"/><path d="M12 10.5c1 1.8 2.8 2.8 2.8 5a2.8 2.8 0 0 1-5.6 0c0-1.3.8-2.2 1.3-3 .3.8.7 1.2 1.3 1.3.1-1.2-.1-2.2.2-3.3z" fill="#fdba74"/></g></svg>`,
  mai: () => `<svg viewBox="0 0 24 24" aria-hidden="true">${flower(12, 12, 7.6)}</svg>`,
  sun: () => {
    let r = "";
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      r += `<line x1="${f1(12 + Math.cos(a) * 7.5)}" y1="${f1(12 + Math.sin(a) * 7.5)}" x2="${f1(12 + Math.cos(a) * 11)}" y2="${f1(12 + Math.sin(a) * 11)}" stroke="#e0a800" stroke-width="1.6" stroke-linecap="round"/>`;
    }
    return `<svg viewBox="0 0 24 24" aria-hidden="true"><g class="s-rays">${r}</g><circle cx="12" cy="12" r="5.5" fill="#ffd54a" stroke="#c9a227"/></svg>`;
  },
  rose: () => `<svg viewBox="-12 -12 24 24" aria-hidden="true">${rose(0, 0, 9)}</svg>`,
  tau: () => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 4.5h17v4.2h-6.4V21h-4.2V8.7H3.5z" fill="#a9763f" stroke="#5a3a1c" stroke-width=".9" stroke-linejoin="round"/></svg>`,
  sparkle: () => `<svg viewBox="0 0 24 24" class="s-glow" aria-hidden="true"><path d="M12 1 L14 10 L23 12 L14 14 L12 23 L10 14 L1 12 L10 10Z" fill="#fde68a" stroke="#ca8a04" stroke-width=".7"/></svg>`,
  palm: () =>
    `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 21 C 9 15 14 9 20 3" stroke="#3f6212" stroke-width="1.6" fill="none"/>${[0.25, 0.45, 0.65, 0.85]
      .map((t) => {
        const x = 4 + 16 * t, y = 21 - 18 * t;
        return `<path d="M${f1(x)} ${f1(y)} q -5 -1 -7 -4 M${f1(x)} ${f1(y)} q 1 5 4 7" stroke="#65a30d" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
      })
      .join("")}</svg>`,
};
const ornCache = new Map<OrnKey, string>();
export const ornSvg = (k: OrnKey) => ornCache.get(k) ?? (ornCache.set(k, ORN[k]()), ornCache.get(k)!);

/* ------------------------------ Góc thanh bên ------------------------------ */

export type CornerKey = "pine" | "mai" | "lily" | "roses" | "leaves";
function pineCorner(): string {
  let nd = "";
  for (let i = 0; i <= 22; i++) {
    const t = i / 22, x = 8 + t * 140, y = 92 - t * 62 + Math.sin(t * 3) * 4, s = 1 - t * 0.35;
    nd += `M${f1(x)} ${f1(y)} l ${f1(-9 * s)} ${f1(-9 * s)} M${f1(x)} ${f1(y)} l ${f1(8 * s)} ${f1(-10 * s)} M${f1(x)} ${f1(y)} l ${f1(-7 * s)} ${f1(10 * s)} M${f1(x)} ${f1(y)} l ${f1(8 * s)} ${f1(9 * s)} `;
  }
  return `<svg viewBox="0 0 160 112" aria-hidden="true"><path d="M4 96 C 50 74 100 52 156 28" stroke="#5a3a1c" stroke-width="3" fill="none"/><path d="${nd}" stroke="#1f6b3a" stroke-width="2.2" stroke-linecap="round" fill="none"/>
    <line x1="58" y1="72" x2="58" y2="86" stroke="#d4a537"/><circle cx="58" cy="92" r="7" fill="#b3122e"/><circle cx="56" cy="90" r="2" fill="#fff" opacity=".6"/>
    <line x1="104" y1="52" x2="104" y2="62" stroke="#d4a537"/><circle cx="104" cy="67" r="6" fill="#d4a537"/><circle cx="102" cy="65" r="1.8" fill="#fff" opacity=".6"/>
    <path d="M24 80 l-7 -6 v12z M24 80 l7 -6 v12z" fill="#b3122e"/><circle cx="24" cy="80" r="2.6" fill="#8b0d22"/></svg>`;
}
const CORNER: Record<CornerKey, () => string> = {
  pine: pineCorner,
  mai: () =>
    `<svg viewBox="0 0 160 112" aria-hidden="true"><path d="M4 106 C 40 84 80 70 150 30" stroke="#5a3418" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M70 72 C 76 56 86 46 98 40" stroke="#5a3418" stroke-width="2.2" fill="none"/>${flower(40, 86, 8)}${flower(96, 42, 7)}${flower(118, 48, 8)}${flower(142, 34, 6)}${flower(66, 70, 6)}<circle cx="82" cy="62" r="2.4" fill="#c9a227"/><circle cx="130" cy="40" r="2.2" fill="#c9a227"/></svg>`,
  lily: () => `<svg viewBox="0 0 160 112" aria-hidden="true">${lily(24, 110, 0.9)}${lily(50, 112, 0.72)}<path d="M0 110 Q60 100 120 110" stroke="#6aa84f" stroke-width="3" fill="none"/></svg>`,
  roses: () => `<svg viewBox="0 0 160 112" aria-hidden="true"><path d="M10 104 Q50 86 96 92" stroke="#4d7c0f" stroke-width="2.6" fill="none"/>${rose(30, 96, 10)}${rose(54, 90, 8, "#f472b6", "#be185d")}${rose(80, 94, 9, "#fda4af", "#e11d48")}</svg>`,
  leaves: () =>
    `<svg viewBox="0 0 160 112" aria-hidden="true"><path d="M6 106 C 40 90 80 76 140 52" stroke="#5a3a1c" stroke-width="2.6" fill="none"/>${(
      [[30, 96, -50, "#65a30d"], [56, 86, 30, "#84cc16"], [84, 76, -40, "#4d7c0f"], [112, 64, 20, "#65a30d"]] as const
    )
      .map(([x, y, r, c]) => `<path d="M${x} ${y} q 9 -11 0 -24 q -9 13 0 24Z" fill="${c}" transform="rotate(${r} ${x} ${y})"/>`)
      .join("")}<path d="M122 28 q 4 -5 8 0 q 4 -5 8 0" stroke="#7a5230" stroke-width="1.8" fill="none" stroke-linecap="round"/></svg>`,
};
export const cornerSvg = (k: CornerKey) => CORNER[k]();

/** Dây đèn Giáng Sinh vừa khít bề rộng `w` (px). */
export function lightsSvg(w: number, h = 22): string {
  const seg = 110, n = Math.ceil(w / seg), sag = h - 10;
  const COLORS = ["#ff4d5e", "#ffd34d", "#3ddc84", "#5cb8ff"];
  let d = "M0 3";
  let bulbs = "";
  for (let i = 0; i < n; i++) {
    const x0 = i * seg;
    d += ` Q ${x0 + seg / 2} ${3 + sag} ${x0 + seg} 3`;
    [0.25, 0.5, 0.75].forEach((t, k) => {
      const x = x0 + seg * t;
      const y = (1 - t) * (1 - t) * 3 + 2 * (1 - t) * t * (3 + sag) + t * t * 3;
      const c = COLORS[(i * 3 + k) % 4];
      bulbs += `<g class="s-bulb" style="animation-delay:-${(((i * 3 + k) * 0.37) % 2.4).toFixed(2)}s"><rect x="${f1(x - 1.6)}" y="${f1(y - 1)}" width="3.2" height="3" fill="#444"/><ellipse cx="${f1(x)}" cy="${f1(y + 5)}" rx="3" ry="4.2" fill="${c}" style="filter:drop-shadow(0 0 3px ${c})"/></g>`;
    });
  }
  return `<svg width="${w}" height="${h + 8}" viewBox="0 0 ${w} ${h + 8}" aria-hidden="true"><path d="${d}" stroke="#2f3a2f" stroke-width="1.3" fill="none" opacity=".75"/>${bulbs}</svg>`;
}

/** Họa tiết nền mờ trên banner. */
export function patternSvg(kind: "clouds" | "stars"): string {
  if (kind === "clouds")
    return `<svg aria-hidden="true" width="100%" height="100%"><defs><pattern id="szPc" width="64" height="40" patternUnits="userSpaceOnUse"><path d="M2 30 q8 -12 16 0 q8 -12 16 0 M34 10 q8 -12 16 0 q8 -12 16 0" stroke="#ffd36b" fill="none" stroke-width="1.3"/><circle cx="18" cy="26" r="2.2" fill="none" stroke="#ffd36b"/><circle cx="50" cy="6" r="2.2" fill="none" stroke="#ffd36b"/></pattern></defs><rect width="100%" height="100%" fill="url(#szPc)"/></svg>`;
  return `<svg aria-hidden="true" width="100%" height="100%"><defs><pattern id="szPs" width="46" height="46" patternUnits="userSpaceOnUse"><circle cx="6" cy="8" r=".9" fill="#fff"/><circle cx="30" cy="20" r=".7" fill="#fff"/><circle cx="18" cy="38" r="1" fill="#fff"/><circle cx="40" cy="40" r=".6" fill="#fff"/></pattern></defs><rect width="100%" height="100%" fill="url(#szPs)"/></svg>`;
}
