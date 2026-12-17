import type * as THREE from "three";
import { DEFAULT_PUBLIC_BOARD_DATA, type TourBoardData, type TourMemberQrItem } from "./boardData";

const HAND_FONT_FAMILY = '"Segoe Print", "Bradley Hand", "Patrick Hand", "Caveat", "Noteworthy", "Comic Sans MS", cursive';

function seedHash(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/** Vẽ từng chữ với độ nghiêng nét bút lông bảng và dao động tự nhiên như chữ viết tay thật. */
function drawHandwrittenWords(
  ctx: CanvasRenderingContext2D,
  text: string,
  startX: number,
  baseY: number,
  fontSize: number,
  color: string,
  seedBase: number,
  bold = false
): number {
  ctx.save();
  ctx.font = `${bold ? "bold " : ""}${fontSize}px ${HAND_FONT_FAMILY}`;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";

  const tokens = text.split(/(\s+)/);
  let cursorX = startX;

  tokens.forEach((tok, idx) => {
    const w = ctx.measureText(tok).width;
    if (!tok.trim()) {
      cursorX += w;
      return;
    }
    const jitter = seedHash(seedBase + idx * 1.37) - 0.5;
    const jitterY = (seedHash(seedBase + idx * 2.91) - 0.5) * 2.8;
    const rot = jitter * 0.022;

    ctx.save();
    ctx.translate(cursorX, baseY + jitterY);
    // Nghiêng nhẹ kiểu viết tay bằng bút dạ bảng
    ctx.transform(1, 0, -0.095, 1, 0, 0);
    ctx.rotate(rot);

    // Lớp mực loang nhẹ tạo độ chân thật của bút lông bảng
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = color;
    ctx.fillText(tok, 0.7, 0.6);

    ctx.globalAlpha = 0.94;
    ctx.fillStyle = color;
    ctx.fillText(tok, 0, 0);
    ctx.restore();

    cursorX += w;
  });

  ctx.restore();
  return cursorX;
}

function wrapWords(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [""];
  const lines: string[] = [];
  let current = words[0];
  for (let i = 1; i < words.length; i++) {
    const test = `${current} ${words[i]}`;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

/** Vẽ bảng trắng khu đọc kinh Tầng 1 với nét chữ viết tay bút lông bảng từ dữ liệu DB thật. */
export function drawWhiteboardCanvas(canvas: HTMLCanvasElement, data?: TourBoardData | null): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const d = data ?? DEFAULT_PUBLIC_BOARD_DATA;
  const W = canvas.width;
  const H = canvas.height;

  // Nền bảng trắng bóng hơi ngả kem & vệt xóa bảng mờ rất nhẹ
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#fafcff");
  bg.addColorStop(0.55, "#f5f8fc");
  bg.addColorStop(1, "#edf2f7");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  for (let i = 0; i < 16; i++) {
    const sx = seedHash(i * 5.3) * W;
    const sy = 110 + seedHash(i * 7.1) * (H - 140);
    const sw = 120 + seedHash(i * 9.7) * 220;
    ctx.fillStyle = i % 2 === 0 ? "rgba(30, 58, 138, 0.018)" : "rgba(15, 23, 42, 0.015)";
    ctx.beginPath();
    ctx.ellipse(sx, sy, sw, 14 + (i % 4) * 6, (i % 3) * 0.06, 0, Math.PI * 2);
    ctx.fill();
  }

  // Bóng viền khung trong nhẹ
  ctx.strokeStyle = "rgba(148, 163, 184, 0.32)";
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, W - 6, H - 6);

  // Dòng tiêu đề trên cùng: LƯU XÁ PHANXICÔ NHA TRANG (căn giữa, viết in hoa, bút đỏ)
  const titleText = "LƯU XÁ PHANXICÔ NHA TRANG";
  const titleSize = 40;
  ctx.save();
  ctx.font = `bold ${titleSize}px ${HAND_FONT_FAMILY}`;
  const titleW = ctx.measureText(titleText).width;
  const titleStartX = Math.max(36, (W - titleW) / 2);
  drawHandwrittenWords(ctx, titleText, titleStartX, 74, titleSize, "#b91c1c", 11, true);

  // Gạch chân lượn tay bút đỏ phía dưới tiêu đề
  ctx.strokeStyle = "rgba(185, 28, 28, 0.78)";
  ctx.lineWidth = 3.5;
  ctx.lineCap = "round";
  ctx.beginPath();
  const ulLeft = Math.max(60, titleStartX - 18);
  const ulRight = Math.min(W - 60, titleStartX + titleW + 18);
  ctx.moveTo(ulLeft, 92);
  ctx.quadraticCurveTo((ulLeft + ulRight) * 0.35, 97, (ulLeft + ulRight) * 0.65, 90);
  ctx.quadraticCurveTo((ulLeft + ulRight) * 0.85, 88, ulRight, 94);
  ctx.stroke();
  ctx.restore();

  // Nội dung căn lề trái viết tay
  const leftMargin = 48;
  const maxContentW = W - leftMargin * 2;
  let y = 154;

  const drawField = (
    label: string,
    valueText: string,
    labelColor: string,
    valueColor: string,
    baseFontSize: number,
    lineHeight: number,
    seed: number,
    maxLines = 4
  ) => {
    ctx.save();
    ctx.font = `bold ${baseFontSize}px ${HAND_FONT_FAMILY}`;
    const labelW = ctx.measureText(`${label} `).width + 8;
    drawHandwrittenWords(ctx, label, leftMargin, y, baseFontSize, labelColor, seed, true);

    ctx.font = `${baseFontSize}px ${HAND_FONT_FAMILY}`;
    const firstLineMaxW = Math.max(180, maxContentW - labelW);
    const words = valueText.split(/\s+/).filter(Boolean);

    if (words.length === 0) {
      drawHandwrittenWords(ctx, "—", leftMargin + labelW, y, baseFontSize, valueColor, seed + 5, false);
      y += lineHeight + 12;
      ctx.restore();
      return;
    }

    let line1 = "";
    let restStartIdx = 0;
    for (let i = 0; i < words.length; i++) {
      const candidate = line1 ? `${line1} ${words[i]}` : words[i];
      if (ctx.measureText(candidate).width <= firstLineMaxW || i === 0) {
        line1 = candidate;
        restStartIdx = i + 1;
      } else {
        break;
      }
    }

    drawHandwrittenWords(ctx, line1, leftMargin + labelW, y, baseFontSize, valueColor, seed + 17, false);

    if (restStartIdx < words.length) {
      const restText = words.slice(restStartIdx).join(" ");
      const wrappedRest = wrapWords(ctx, restText, maxContentW - 14);
      const limit = Math.max(0, maxLines - 1);
      for (let li = 0; li < Math.min(limit, wrappedRest.length); li++) {
        y += lineHeight;
        let lineOut = wrappedRest[li];
        if (li === limit - 1 && wrappedRest.length > limit) {
          lineOut = `${lineOut.replace(/,\s*$/, "")}...`;
        }
        drawHandwrittenWords(ctx, lineOut, leftMargin + 14, y, baseFontSize, valueColor, seed + 41 + li * 13, false);
      }
    }

    y += lineHeight + 14;
    ctx.restore();
  };

  // 1. Trưởng Nhà
  drawField("Trưởng Nhà:", d.houseHead || "Chưa cập nhật", "#1d4ed8", "#0f172a", 28, 38, 100, 1);

  // 2. Thành viên (cách nhau bởi dấu phẩy)
  const memberStr = d.members.length > 0 ? d.members.join(", ") : "Chưa có thành viên";
  const memberSize = memberStr.length > 130 ? 22 : memberStr.length > 85 ? 25 : 27;
  drawField("Thành viên:", memberStr, "#1d4ed8", "#1e293b", memberSize, memberSize + 10, 200, 4);

  // 3. Trực tuần (cách nhau bởi dấu -)
  const dutyStr = d.dutyMembers.length > 0 ? d.dutyMembers.join(" - ") : "Chưa phân công";
  drawField("Trực tuần:", dutyStr, "#0f766e", "#0f172a", 27, 37, 300, 2);

  // 4. Vắng (từ ngày nào tới ngày nào, không ghi năm)
  const absenceStr =
    d.absences.length > 0
      ? d.absences.map((a) => `${a.name} (${a.dateRange})`).join(", ")
      : "Không có";
  const absColor = d.absences.length > 0 ? "#9a3412" : "#475569";
  drawField("Vắng:", absenceStr, "#b91c1c", absColor, 26, 36, 400, 2);
}

/** Vẽ ma trận QR thu nhỏ đặc trưng cho từng anh em trên bảng 3D để nhìn sống động như thật. */
function drawMiniQrIcon(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, seedStr: string) {
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(x, y, size, size);
  const cells = 11;
  const cell = size / cells;
  let hashVal = 7;
  for (let i = 0; i < seedStr.length; i++) hashVal = (hashVal * 31 + seedStr.charCodeAt(i)) & 0xffff;

  const isFinder = (r: number, c: number) =>
    (r < 4 && c < 4) || (r < 4 && c >= cells - 4) || (r >= cells - 4 && c < 4);

  ctx.fillStyle = "#0f172a";
  for (let r = 0; r < cells; r++) {
    for (let c = 0; c < cells; c++) {
      if (isFinder(r, c)) {
        const lr = r < 4 ? r : r - (cells - 4);
        const lc = c < 4 ? c : c - (cells - 4);
        const border = lr === 0 || lr === 3 || lc === 0 || lc === 3;
        const center = (lr === 1 || lr === 2) && (lc === 1 || lc === 2);
        if (border || center) {
          ctx.fillRect(x + c * cell, y + r * cell, Math.ceil(cell), Math.ceil(cell));
        }
      } else {
        const v = seedHash(hashVal + r * 17 + c * 29);
        if (v > 0.48) {
          ctx.fillRect(x + c * cell, y + r * cell, Math.ceil(cell), Math.ceil(cell));
        }
      }
    }
  }
}

/** Vẽ bảng mã QR anh em treo bên phải bảng đọc kinh (nhấn vào để mở giao diện quét lớn). */
export function drawQrBoardCanvas(
  canvas: HTMLCanvasElement,
  memberQrs: TourMemberQrItem[],
  isAuthenticatedData: boolean
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const W = canvas.width;
  const H = canvas.height;

  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(0, 0, W, H);

  // Dải tiêu đề trên
  const hdrGrad = ctx.createLinearGradient(0, 0, W, 94);
  hdrGrad.addColorStop(0, "#4338ca");
  hdrGrad.addColorStop(1, "#6d28d9");
  ctx.fillStyle = hdrGrad;
  ctx.fillRect(0, 0, W, 94);

  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.font = "bold 26px sans-serif";
  ctx.fillText("BẢNG MÃ QR ANH EM", W / 2, 44);
  ctx.fillStyle = "#e0e7ff";
  ctx.font = "600 15px sans-serif";
  ctx.fillText("Bấm vào bảng để phóng to & quét QR", W / 2, 74);

  if (!isAuthenticatedData) {
    ctx.fillStyle = "#eef2ff";
    ctx.strokeStyle = "#c7d2fe";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(38, 156, W - 76, 320, 22);
    ctx.fill();
    ctx.stroke();

    drawMiniQrIcon(ctx, W / 2 - 58, 196, 116, "luu-xa-phanxico");

    ctx.fillStyle = "#312e81";
    ctx.font = "bold 20px sans-serif";
    ctx.fillText("Bảng mã QR nội bộ", W / 2, 356);
    ctx.fillStyle = "#475569";
    ctx.font = "16px sans-serif";
    ctx.fillText("Đăng nhập bằng tài khoản Lưu xá", W / 2, 392);
    ctx.fillText("để xem QR từng anh em", W / 2, 418);
  } else if (memberQrs.length === 0) {
    ctx.fillStyle = "#64748b";
    ctx.font = "bold 18px sans-serif";
    ctx.fillText("Chưa có anh em nào cập nhật QR", W / 2, H / 2);
  } else {
    const shown = memberQrs.slice(0, 6);
    const cols = 2;
    const padX = 24;
    const gapX = 16;
    const gapY = 14;
    const cardW = (W - padX * 2 - gapX) / cols;
    const cardH = 142;
    const startY = 112;

    shown.forEach((item, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const cx = padX + col * (cardW + gapX);
      const cy = startY + row * (cardH + gapY);

      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(cx, cy, cardW, cardH, 14);
      ctx.fill();
      ctx.stroke();

      const qrSize = 72;
      drawMiniQrIcon(ctx, cx + cardW / 2 - qrSize / 2, cy + 12, qrSize, `${item.accountNo}-${item.displayName}`);

      ctx.fillStyle = "#0f172a";
      ctx.textAlign = "center";
      ctx.font = "bold 16px sans-serif";
      ctx.fillText(item.displayName, cx + cardW / 2, cy + 106, cardW - 14);

      ctx.fillStyle = "#4338ca";
      ctx.font = "600 13px sans-serif";
      ctx.fillText(item.bankName || "Ngân hàng", cx + cardW / 2, cy + 127, cardW - 14);
    });

    if (memberQrs.length > 6) {
      ctx.fillStyle = "#4338ca";
      ctx.textAlign = "center";
      ctx.font = "bold 15px sans-serif";
      ctx.fillText(`+ ${memberQrs.length - 6} anh em khác trong danh sách`, W / 2, H - 64);
    }
  }

  // Nút nhắc bấm mở giao diện ở đáy bảng
  ctx.fillStyle = "#1e1b4b";
  ctx.beginPath();
  ctx.roundRect(38, H - 52, W - 76, 38, 19);
  ctx.fill();
  ctx.fillStyle = "#fef08a";
  ctx.textAlign = "center";
  ctx.font = "bold 15px sans-serif";
  ctx.fillText("Nhấn vào để mở bảng QR chi tiết →", W / 2, H - 28);
}

export function updateWhiteboardTexture(tex: THREE.CanvasTexture | undefined, data?: TourBoardData | null): void {
  if (!tex || !(tex.image instanceof HTMLCanvasElement)) return;
  drawWhiteboardCanvas(tex.image, data);
  tex.needsUpdate = true;
}

export function updateQrBoardTexture(tex: THREE.CanvasTexture | undefined, data?: TourBoardData | null): void {
  if (!tex || !(tex.image instanceof HTMLCanvasElement)) return;
  const d = data ?? DEFAULT_PUBLIC_BOARD_DATA;
  drawQrBoardCanvas(tex.image, d.memberQrs, d.isAuthenticatedData);
  tex.needsUpdate = true;
}
