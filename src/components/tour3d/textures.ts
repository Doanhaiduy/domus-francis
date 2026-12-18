import * as THREE from "three";
import { drawQrBoardCanvas, drawWhiteboardCanvas } from "./boardCanvas";

export interface TourTextures {
  mintTile: THREE.CanvasTexture;
  mintTileBump: THREE.CanvasTexture;
  pastelBlueWall: THREE.CanvasTexture;
  softWhiteWall: THREE.CanvasTexture;
  plasterBump: THREE.CanvasTexture;
  redBrick: THREE.CanvasTexture;
  redBrickBump: THREE.CanvasTexture;
  splitStoneWall: THREE.CanvasTexture;
  splitStoneBump: THREE.CanvasTexture;
  corrugatedRoof: THREE.CanvasTexture;
  corrugatedFence: THREE.CanvasTexture;
  greenMetalFence: THREE.CanvasTexture;
  corrugatedBump: THREE.CanvasTexture;
  chainLinkGate: THREE.CanvasTexture;
  wcTile: THREE.CanvasTexture;
  wcTileBump: THREE.CanvasTexture;
  garageFloorTile: THREE.CanvasTexture;
  concreteYard: THREE.CanvasTexture;
  concreteBump: THREE.CanvasTexture;
  paverWalkway: THREE.CanvasTexture;
  grass: THREE.CanvasTexture;
  grassBump: THREE.CanvasTexture;
  woodDoor: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  louverDoorBlue: THREE.CanvasTexture;
  louverDoorWhite: THREE.CanvasTexture;
  louverBump: THREE.CanvasTexture;
  reedMat: THREE.CanvasTexture;
  breezeBlockRed: THREE.CanvasTexture;
  porchDiamondTile: THREE.CanvasTexture;
  plywoodWall: THREE.CanvasTexture;
  whiteCeilingRib: THREE.CanvasTexture;
  panelDoorGrey: THREE.CanvasTexture;
  treeBark: THREE.CanvasTexture;
  treeBarkBump: THREE.CanvasTexture;
  gateNoticeA5: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  whiteboard: THREE.CanvasTexture;
  qrBoard: THREE.CanvasTexture;
  t2MemoryPhotos: THREE.Texture[];
  t1JosPlaque: THREE.Texture;
  t1DonBosco: THREE.Texture;
  t2DivineMercy: THREE.Texture;
  t2StMichael: THREE.Texture;
  t2RisenChrist: THREE.Texture;
  grottoInterior: THREE.Texture;
  all: THREE.Texture[];
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!];
}

function hash(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function makeRepeat(canvas: HTMLCanvasElement, rx = 1, ry = 1, srgb = true): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(canvas);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = 8;
  return t;
}

export function createTourTextures(_houseName = "LƯU XÁ PHANXICÔ"): TourTextures {
  const all: THREE.Texture[] = [];
  const track = <T extends THREE.Texture>(t: T): T => {
    all.push(t);
    return t;
  };

  // 1. Gạch men xanh ngọc nhạt 512x512 (Sảnh + phòng T1/T2)
  const [cMint, gMint] = makeCanvas(512, 512);
  const [cMintB, gMintB] = makeCanvas(512, 512);
  gMint.fillStyle = "#c0dfd0";
  gMint.fillRect(0, 0, 512, 512);
  gMintB.fillStyle = "#ffffff";
  gMintB.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const x = col * 128;
      const y = row * 128;
      const delta = (hash(row * 7 + col * 13) - 0.5) * 9;
      gMint.fillStyle = `rgb(${Math.round(188 + delta)}, ${Math.round(220 + delta)}, ${Math.round(202 + delta)})`;
      gMint.fillRect(x + 2, y + 2, 124, 124);
      gMint.strokeStyle = "rgba(255,255,255,0.18)";
      gMint.lineWidth = 1.5;
      gMint.beginPath();
      gMint.moveTo(x + 12, y + 28 + hash(row + col) * 40);
      gMint.bezierCurveTo(x + 48, y + 50, x + 82, y + 20, x + 114, y + 86);
      gMint.stroke();
    }
  }
  gMint.strokeStyle = "#8cad9c";
  gMint.lineWidth = 3;
  gMintB.strokeStyle = "#454545";
  gMintB.lineWidth = 4;
  for (let i = 0; i <= 512; i += 128) {
    gMint.beginPath();
    gMint.moveTo(i, 0);
    gMint.lineTo(i, 512);
    gMint.stroke();
    gMint.beginPath();
    gMint.moveTo(0, i);
    gMint.lineTo(512, i);
    gMint.stroke();
    gMintB.beginPath();
    gMintB.moveTo(i, 0);
    gMintB.lineTo(i, 512);
    gMintB.stroke();
    gMintB.beginPath();
    gMintB.moveTo(0, i);
    gMintB.lineTo(512, i);
    gMintB.stroke();
  }
  const mintTile = track(makeRepeat(cMint, 6, 5, true));
  const mintTileBump = track(makeRepeat(cMintB, 6, 5, false));

  // 2. Tường vữa xanh dương pastel dịu (mặt tiền T1 & T2) + trắng sáng nội thất T2
  const makeStucco = (r: number, g: number, b: number, variance: number) => {
    const [c, ctx] = makeCanvas(512, 512);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 4500; i++) {
      const px = hash(i * 1.3) * 512;
      const py = hash(i * 2.7) * 512;
      const sz = 2 + hash(i * 3.1) * 10;
      const dark = hash(i * 4.9) > 0.5;
      ctx.fillStyle = dark ? `rgba(35,55,95,${variance * 0.55})` : `rgba(255,255,255,${variance})`;
      ctx.fillRect(px, py, sz, sz * 0.8);
    }
    return c;
  };
  const pastelBlueWall = track(makeRepeat(makeStucco(153, 173, 217, 0.05), 2, 1, true));
  const softWhiteWall = track(makeRepeat(makeStucco(235, 238, 244, 0.035), 2, 1, true));
  const plasterBump = track(makeRepeat(makeStucco(150, 150, 150, 0.2), 3, 2, false));

  // 3. Tường gạch đỏ mộc (Nhà để xe 02:32)
  const [cBrick, gBrick] = makeCanvas(512, 512);
  const [cBrickB, gBrickB] = makeCanvas(512, 512);
  gBrick.fillStyle = "#8a837b";
  gBrick.fillRect(0, 0, 512, 512);
  gBrickB.fillStyle = "#3a3a3a";
  gBrickB.fillRect(0, 0, 512, 512);
  const brickRows = 12;
  const brickCols = 6;
  const bh = 512 / brickRows;
  const bw = 512 / brickCols;
  for (let row = 0; row < brickRows; row++) {
    const off = (row % 2) * (bw * 0.5);
    for (let col = -1; col <= brickCols; col++) {
      const bx = col * bw + off + 3;
      const by = row * bh + 3;
      const w = bw - 6;
      const h = bh - 6;
      const seed = row * 19 + col * 31;
      const r = Math.round(140 + hash(seed) * 34);
      const g = Math.round(64 + hash(seed + 1) * 20);
      const b = Math.round(47 + hash(seed + 2) * 16);
      gBrick.fillStyle = `rgb(${r},${g},${b})`;
      gBrick.fillRect(bx, by, w, h);
      gBrickB.fillStyle = `rgb(${205 + Math.round(hash(seed) * 35)},${205 + Math.round(hash(seed) * 35)},${205 + Math.round(hash(seed) * 35)})`;
      gBrickB.fillRect(bx, by, w, h);
    }
  }
  const redBrick = track(makeRepeat(cBrick, 3, 2, true));
  const redBrickBump = track(makeRepeat(cBrickB, 3, 2, false));

  // 4. Tường đá chẻ vàng-xám (chân tường rào bên trái cổng & tường sân hông 01:41)
  const [cStone, gStone] = makeCanvas(512, 512);
  const [cStoneB, gStoneB] = makeCanvas(512, 512);
  gStone.fillStyle = "#7c7569";
  gStone.fillRect(0, 0, 512, 512);
  gStoneB.fillStyle = "#3c3c3c";
  gStoneB.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 6; row++) {
    const off = (row % 2) * 42;
    for (let col = -1; col < 6; col++) {
      const sx0 = col * 92 + off + 4;
      const sy0 = row * 85 + 4;
      const sw = 84;
      const sh = 77;
      const sd = row * 23 + col * 17;
      const tone = Math.round((hash(sd) - 0.5) * 28);
      gStone.fillStyle = `rgb(${174 + tone}, ${158 + tone}, ${130 + tone})`;
      gStone.fillRect(sx0, sy0, sw, sh);
      gStoneB.fillStyle = `rgb(${195 + tone}, ${195 + tone}, ${195 + tone})`;
      gStoneB.fillRect(sx0, sy0, sw, sh);
    }
  }
  const splitStoneWall = track(makeRepeat(cStone, 5, 1, true));
  const splitStoneBump = track(makeRepeat(cStoneB, 5, 1, false));

  // 5. Tôn sóng mái xám bạc & tôn hàng rào xanh lá đậm (ảnh Street View)
  const makeCorrugated = (baseRgb: [number, number, number], amp: number, rx: number, ry: number, srgb: boolean) => {
    const [c, g] = makeCanvas(512, 512);
    const waveLen = 32;
    for (let x = 0; x < 512; x++) {
      const v = Math.sin((x / waveLen) * Math.PI * 2);
      const r = Math.max(0, Math.min(255, Math.round(baseRgb[0] + v * amp)));
      const gr = Math.max(0, Math.min(255, Math.round(baseRgb[1] + v * amp)));
      const b = Math.max(0, Math.min(255, Math.round(baseRgb[2] + v * amp)));
      g.fillStyle = `rgb(${r},${gr},${b})`;
      g.fillRect(x, 0, 1, 512);
    }
    return track(makeRepeat(c, rx, ry, srgb));
  };
  const corrugatedRoof = makeCorrugated([152, 162, 174], 26, 6, 4, true);
  const corrugatedFence = makeCorrugated([122, 132, 138], 20, 8, 1, true);
  const greenMetalFence = makeCorrugated([36, 94, 62], 18, 9, 1, true); // Tôn xanh lá đậm giống hệt ảnh Street View
  const corrugatedBump = makeCorrugated([128, 128, 128], 108, 6, 4, false);

  // 6. Lưới thép B40 mắt cáo trong suốt cho cổng kéo sắt
  const [cMesh, gMesh] = makeCanvas(256, 256);
  gMesh.clearRect(0, 0, 256, 256);
  gMesh.strokeStyle = "#8c929a";
  gMesh.lineWidth = 6;
  for (let i = -256; i < 512; i += 32) {
    gMesh.beginPath();
    gMesh.moveTo(i, 0);
    gMesh.lineTo(i + 256, 256);
    gMesh.stroke();
    gMesh.beginPath();
    gMesh.moveTo(i, 256);
    gMesh.lineTo(i + 256, 0);
    gMesh.stroke();
  }
  const chainLinkGate = track(makeRepeat(cMesh, 7, 3, true));

  // 7. Gạch men WC (03:39) & Gạch bông nền Nhà để xe (02:32)
  const [cWc, gWc] = makeCanvas(512, 512);
  const [cWcB, gWcB] = makeCanvas(512, 512);
  gWc.fillStyle = "#d5ecea";
  gWc.fillRect(0, 0, 512, 512);
  gWcB.fillStyle = "#ffffff";
  gWcB.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const shade = (hash(row * 11 + col * 5) - 0.5) * 8;
      gWc.fillStyle = `rgb(${210 + shade}, ${235 + shade}, ${234 + shade})`;
      gWc.fillRect(col * 128 + 2, row * 128 + 2, 124, 124);
    }
  }
  gWc.fillStyle = "#8bb3a4";
  gWc.fillRect(0, 240, 512, 28);
  gWc.strokeStyle = "#9cc3c0";
  gWc.lineWidth = 3;
  gWcB.strokeStyle = "#505050";
  gWcB.lineWidth = 4;
  for (let i = 0; i <= 512; i += 128) {
    gWc.beginPath();
    gWc.moveTo(i, 0);
    gWc.lineTo(i, 512);
    gWc.stroke();
    gWc.beginPath();
    gWc.moveTo(0, i);
    gWc.lineTo(512, i);
    gWc.stroke();
    gWcB.beginPath();
    gWcB.moveTo(i, 0);
    gWcB.lineTo(i, 512);
    gWcB.stroke();
    gWcB.beginPath();
    gWcB.moveTo(0, i);
    gWcB.lineTo(512, i);
    gWcB.stroke();
  }
  const wcTile = track(makeRepeat(cWc, 3, 1, true));
  const wcTileBump = track(makeRepeat(cWcB, 3, 1, false));

  // Gạch bông hoa văn cũ cho Nhà để xe (02:32)
  const [cGar, gGar] = makeCanvas(256, 256);
  gGar.fillStyle = "#b5b4ae";
  gGar.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 2; c++) {
      const cx = c * 128 + 64;
      const cy = r * 128 + 64;
      gGar.fillStyle = "#8c8f88";
      gGar.beginPath();
      gGar.arc(cx, cy, 42, 0, Math.PI * 2);
      gGar.fill();
      gGar.fillStyle = "#d2d1ca";
      gGar.beginPath();
      gGar.arc(cx, cy, 22, 0, Math.PI * 2);
      gGar.fill();
    }
  }
  gGar.strokeStyle = "#787772";
  gGar.lineWidth = 3;
  gGar.strokeRect(0, 0, 128, 128);
  gGar.strokeRect(128, 128, 128, 128);
  const garageFloorTile = track(makeRepeat(cGar, 4, 8, true));

  // 8. Sân xi măng, Gạch lát con sâu dốc lối vào (ảnh Street View) & Cỏ
  const [cYard, gYard] = makeCanvas(512, 512);
  const [cYardB, gYardB] = makeCanvas(512, 512);
  gYard.fillStyle = "#b8b4aa";
  gYard.fillRect(0, 0, 512, 512);
  gYardB.fillStyle = "#888888";
  gYardB.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6000; i++) {
    const px = hash(i * 1.7) * 512;
    const py = hash(i * 2.3) * 512;
    const sz = 1.5 + hash(i * 4.1) * 5;
    const dark = hash(i * 5.7) > 0.48;
    gYard.fillStyle = dark ? "rgba(85,80,72,0.14)" : "rgba(255,255,255,0.09)";
    gYard.fillRect(px, py, sz, sz);
    gYardB.fillStyle = dark ? "rgba(60,60,60,0.35)" : "rgba(210,210,210,0.3)";
    gYardB.fillRect(px, py, sz, sz);
  }
  const concreteYard = track(makeRepeat(cYard, 7, 5, true));
  const concreteBump = track(makeRepeat(cYardB, 7, 5, false));

  // Gạch con sâu dốc lối vào (xám-be tự nhiên giống Street View)
  const [cPav, gPav] = makeCanvas(512, 512);
  gPav.fillStyle = "#88847c";
  gPav.fillRect(0, 0, 512, 512);
  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 5; c++) {
      const x = c * 102 + (r % 2) * 51;
      const shade = Math.round((hash(r * 9 + c * 17) - 0.5) * 18);
      gPav.fillStyle = `rgb(${168 + shade}, ${163 + shade}, ${153 + shade})`;
      gPav.fillRect((x % 512) + 3, r * 51 + 3, 96, 45);
      if (x + 96 > 512) gPav.fillRect(0, r * 51 + 3, x + 96 - 512, 45);
    }
  }
  const paverWalkway = track(makeRepeat(cPav, 2, 4, true));

  const [cGrass, gGrass] = makeCanvas(512, 512);
  const [cGrassB, gGrassB] = makeCanvas(512, 512);
  gGrass.fillStyle = "#4c7a3e";
  gGrass.fillRect(0, 0, 512, 512);
  gGrassB.fillStyle = "#808080";
  gGrassB.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) {
    const px = hash(i * 1.9) * 512;
    const py = hash(i * 3.1) * 512;
    const len = 3 + hash(i * 5.3) * 8;
    const tone = hash(i * 7.1);
    gGrass.fillStyle = tone > 0.66 ? "#629250" : tone > 0.33 ? "#3e6832" : "#70a158";
    gGrass.fillRect(px, py, 2, len);
    gGrassB.fillStyle = tone > 0.5 ? "#b8b8b8" : "#585858";
    gGrassB.fillRect(px, py, 2, len);
  }
  const grass = track(makeRepeat(cGrass, 12, 10, true));
  const grassBump = track(makeRepeat(cGrassB, 12, 10, false));

  // 9. Cửa gỗ, Cửa lá sách, Chiếu sọc, Ô bông gió gạch đỏ
  const [cWood, gWood] = makeCanvas(256, 512);
  const [cWoodB, gWoodB] = makeCanvas(256, 512);
  gWood.fillStyle = "#8f5f39";
  gWood.fillRect(0, 0, 256, 512);
  gWoodB.fillStyle = "#999999";
  gWoodB.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 220; i++) {
    const x = hash(i * 2.1) * 256;
    gWood.fillStyle = i % 2 === 0 ? "rgba(65,35,15,0.12)" : "rgba(210,165,120,0.08)";
    gWood.fillRect(x, 0, 3 + hash(i) * 5, 512);
  }
  gWood.strokeStyle = "#684122";
  gWood.lineWidth = 8;
  gWood.strokeRect(22, 26, 212, 200);
  gWood.strokeRect(22, 258, 212, 224);
  gWoodB.strokeStyle = "#333333";
  gWoodB.lineWidth = 10;
  gWoodB.strokeRect(22, 26, 212, 200);
  gWoodB.strokeRect(22, 258, 212, 224);
  const woodDoor = track(makeRepeat(cWood, 1, 1, true));
  const woodBump = track(makeRepeat(cWoodB, 1, 1, false));

  const makeLouver = (bg: string, slatHi: string, slatLo: string, frame: string) => {
    const [c, g] = makeCanvas(256, 512);
    g.fillStyle = bg;
    g.fillRect(0, 0, 256, 512);
    g.strokeStyle = frame;
    g.lineWidth = 18;
    g.strokeRect(9, 9, 238, 494);
    for (let y = 34; y < 474; y += 18) {
      g.fillStyle = slatHi;
      g.fillRect(28, y, 200, 7);
      g.fillStyle = slatLo;
      g.fillRect(28, y + 7, 200, 5);
    }
    return track(makeRepeat(c, 1, 1, true));
  };
  const louverDoorBlue = makeLouver("#4a74b0", "#618bc7", "#2b4a78", "#2d4b76");
  const louverDoorWhite = makeLouver("#d7dddb", "#e8ecea", "#9aa3a0", "#959e9b");
  const louverBump = makeLouver("#999999", "#e5e5e5", "#353535", "#c8c8c8");

  // Chiếu sọc dịu cho giường sinh viên (00:49, 01:33)
  const [cReed, gReed] = makeCanvas(256, 256);
  gReed.fillStyle = "#d5bf8f";
  gReed.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    gReed.fillStyle = y % 64 === 0 ? "#b8745a" : y % 32 === 0 ? "#7e9a87" : "#dcc89c";
    gReed.fillRect(0, y, 256, 8);
  }
  const reedMat = track(makeRepeat(cReed, 1, 2, true));

  // Ô bông gió gạch đỏ đất nung (00:04, 00:09, 02:32, 03:55)
  const [cBreeze, gBreeze] = makeCanvas(256, 128);
  gBreeze.fillStyle = "#96503d";
  gBreeze.fillRect(0, 0, 256, 128);
  gBreeze.fillStyle = "#1f242c";
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 2; r++) {
      const x = c * 64 + 14;
      const y = r * 64 + 14;
      gBreeze.fillRect(x, y, 36, 36);
      gBreeze.fillStyle = "#96503d";
      gBreeze.beginPath();
      gBreeze.arc(x + 18, y + 18, 8, 0, Math.PI * 2);
      gBreeze.fill();
      gBreeze.fillStyle = "#1f242c";
    }
  }
  const breezeBlockRed = track(makeRepeat(cBreeze, 1, 1, true));

  // Bóng tiếp xúc mềm
  const [cShad, gShad] = makeCanvas(128, 128);
  const grad = gShad.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, "rgba(15, 23, 42, 0.42)");
  grad.addColorStop(0.55, "rgba(15, 23, 42, 0.16)");
  grad.addColorStop(1, "rgba(15, 23, 42, 0)");
  gShad.fillStyle = grad;
  gShad.fillRect(0, 0, 128, 128);
  const contactShadow = track(new THREE.CanvasTexture(cShad));

  // Bảng trắng Sảnh chung T1 (1024x560 chữ viết tay) & Bảng mã QR anh em (512x640)
  const [cBoard] = makeCanvas(1024, 560);
  drawWhiteboardCanvas(cBoard, null);
  const whiteboard = track(new THREE.CanvasTexture(cBoard));
  whiteboard.colorSpace = THREE.SRGBColorSpace;
  whiteboard.anisotropy = 8;

  const [cQrBoard] = makeCanvas(512, 640);
  drawQrBoardCanvas(cQrBoard, [], false);
  const qrBoard = track(new THREE.CanvasTexture(cQrBoard));
  qrBoard.colorSpace = THREE.SRGBColorSpace;
  qrBoard.anisotropy = 8;

  // 10. Gạch bông caro xanh lá - trắng cổ điển ngoài hành lang (khớp ben phai nha.jpg & hangda.jpg)
  const [cPorchTile, gPorchTile] = makeCanvas(256, 256);
  gPorchTile.fillStyle = "#e6ebe6";
  gPorchTile.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 2; col++) {
      const x = col * 128;
      const y = row * 128;
      gPorchTile.fillStyle = "#d9e2dc";
      gPorchTile.fillRect(x + 2, y + 2, 124, 124);
      // Viên thoi xanh rêu ở giữa & góc
      gPorchTile.fillStyle = "#4c7258";
      gPorchTile.beginPath();
      gPorchTile.moveTo(x + 64, y + 18);
      gPorchTile.lineTo(x + 110, y + 64);
      gPorchTile.lineTo(x + 64, y + 110);
      gPorchTile.lineTo(x + 18, y + 64);
      gPorchTile.closePath();
      gPorchTile.fill();
      gPorchTile.fillStyle = "#dfe7e1";
      gPorchTile.beginPath();
      gPorchTile.moveTo(x + 64, y + 36);
      gPorchTile.lineTo(x + 92, y + 64);
      gPorchTile.lineTo(x + 64, y + 92);
      gPorchTile.lineTo(x + 36, y + 64);
      gPorchTile.closePath();
      gPorchTile.fill();
      // Cánh hoa góc
      gPorchTile.fillStyle = "#62866d";
      for (const [cx, cy] of [
        [x + 12, y + 12],
        [x + 116, y + 12],
        [x + 12, y + 116],
        [x + 116, y + 116],
      ]) {
        gPorchTile.fillRect(cx - 8, cy - 8, 16, 16);
      }
      gPorchTile.strokeStyle = "#8ca193";
      gPorchTile.lineWidth = 3;
      gPorchTile.strokeRect(x, y, 128, 128);
    }
  }
  const porchDiamondTile = track(makeRepeat(cPorchTile, 7, 3, true));

  // 11. Ván gỗ ép vàng ấm ghép tấm dọc cho vách Sảnh nguyện T2 (khớp media_1797517379077)
  const [cPly, gPly] = makeCanvas(512, 512);
  gPly.fillStyle = "#d9b078";
  gPly.fillRect(0, 0, 512, 512);
  for (let p = 0; p < 4; p++) {
    const px = p * 128;
    const tone = Math.round((hash(p * 17) - 0.5) * 14);
    gPly.fillStyle = `rgb(${216 + tone}, ${174 + tone}, ${118 + tone})`;
    gPly.fillRect(px + 2, 0, 124, 512);
    for (let i = 0; i < 65; i++) {
      const gx = px + 6 + hash(p * 100 + i) * 114;
      gPly.fillStyle = i % 2 === 0 ? "rgba(120,72,28,0.09)" : "rgba(255,235,205,0.08)";
      gPly.fillRect(gx, 0, 3 + hash(i * 3) * 5, 512);
    }
    gPly.fillStyle = "#9c6d3a";
    gPly.fillRect(px, 0, 3, 512);
  }
  const plywoodWall = track(makeRepeat(cPly, 2, 1, true));

  // 12. Trần nhựa trắng kẻ sọc dài Sảnh chung T1 (khớp media_1797516922700)
  const [cCeil, gCeil] = makeCanvas(256, 256);
  gCeil.fillStyle = "#eef2f6";
  gCeil.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 32) {
    gCeil.fillStyle = "#cbd5e1";
    gCeil.fillRect(x, 0, 3, 256);
    gCeil.fillStyle = "#ffffff";
    gCeil.fillRect(x + 3, 0, 2, 256);
  }
  const whiteCeilingRib = track(makeRepeat(cCeil, 5, 3, true));

  // 13. Cửa pano 3 ô màu xám sáng (khớp cửa P.5 media_1797517379077 & cửa sau P.2 sân sau.jpg)
  const [cGreyDoor, gGreyDoor] = makeCanvas(256, 512);
  gGreyDoor.fillStyle = "#aeb7c2";
  gGreyDoor.fillRect(0, 0, 256, 512);
  gGreyDoor.strokeStyle = "#8a94a2";
  gGreyDoor.lineWidth = 10;
  gGreyDoor.strokeRect(10, 10, 236, 492);
  for (const [py, ph] of [
    [30, 130],
    [184, 136],
    [344, 138],
  ]) {
    gGreyDoor.fillStyle = "#c2cad4";
    gGreyDoor.fillRect(28, py, 200, ph);
    gGreyDoor.strokeStyle = "#7e8896";
    gGreyDoor.lineWidth = 6;
    gGreyDoor.strokeRect(28, py, 200, ph);
    gGreyDoor.strokeStyle = "#d5dce4";
    gGreyDoor.lineWidth = 2;
    gGreyDoor.strokeRect(36, py + 8, 184, ph - 16);
  }
  const panelDoorGrey = track(makeRepeat(cGreyDoor, 1, 1, true));

  // 14. Vỏ cây sần sùi dọc (thân cây xoài to & cây sân vườn tự nhiên)
  const [cBark, gBark] = makeCanvas(256, 512);
  const [cBarkB, gBarkB] = makeCanvas(256, 512);
  gBark.fillStyle = "#5b4636";
  gBark.fillRect(0, 0, 256, 512);
  gBarkB.fillStyle = "#808080";
  gBarkB.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 420; i++) {
    const bx = hash(i * 1.7) * 256;
    const by = hash(i * 2.9) * 512;
    const bw = 3 + hash(i * 3.7) * 8;
    const bh = 28 + hash(i * 5.1) * 75;
    const dark = hash(i * 7.3) > 0.45;
    gBark.fillStyle = dark ? "rgba(42,28,18,0.45)" : "rgba(128,108,90,0.32)";
    gBark.fillRect(bx, by, bw, bh);
    gBarkB.fillStyle = dark ? "rgba(40,40,40,0.55)" : "rgba(215,215,215,0.45)";
    gBarkB.fillRect(bx, by, bw, bh);
  }
  const treeBark = track(makeRepeat(cBark, 2, 3, true));
  const treeBarkBump = track(makeRepeat(cBarkB, 2, 3, false));

  // 15. Bảng giấy A5 ép plastic dán trước cổng (khớp Street View & yêu cầu)
  const [cA5, gA5] = makeCanvas(512, 360);
  gA5.fillStyle = "#f8fafc";
  gA5.fillRect(0, 0, 512, 360);
  gA5.strokeStyle = "#dc2626";
  gA5.lineWidth = 10;
  gA5.strokeRect(14, 14, 484, 332);
  gA5.fillStyle = "#dc2626";
  gA5.textAlign = "center";
  gA5.font = "bold 36px sans-serif";
  gA5.fillText("KHÔNG ĐỂ XE", 256, 74);
  gA5.fillText("TRƯỚC CỔNG", 256, 118);
  gA5.strokeStyle = "#cbd5e1";
  gA5.lineWidth = 3;
  gA5.beginPath();
  gA5.moveTo(48, 142);
  gA5.lineTo(464, 142);
  gA5.stroke();
  gA5.fillStyle = "#0f172a";
  gA5.font = "bold 28px sans-serif";
  gA5.fillText("Cổng ra vào thường xuyên,", 256, 194);
  gA5.fillText("xin đừng để xe trước cổng.", 256, 236);
  gA5.fillStyle = "#1e293b";
  gA5.font = "italic bold 30px sans-serif";
  gA5.fillText("Xin cảm ơn!", 256, 294);
  const gateNoticeA5 = track(new THREE.CanvasTexture(cA5));
  gateNoticeA5.colorSpace = THREE.SRGBColorSpace;
  gateNoticeA5.anisotropy = 8;

  const photoLoader = new THREE.TextureLoader();
  const loadPhoto = (url: string): THREE.Texture => {
    const tex = photoLoader.load(url);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return track(tex);
  };

  const t2MemoryPhotos = [1, 2, 3, 4, 5, 6].map((n) => loadPhoto(`/tour3d/textures/t2_mem_${n}.jpg`));
  const t1JosPlaque = loadPhoto("/tour3d/textures/t1_jos_plaque.png");
  const t1DonBosco = loadPhoto("/tour3d/textures/t1_don_bosco.jpg");
  const t2DivineMercy = loadPhoto("/tour3d/textures/t2_divine_mercy.jpg");
  const t2StMichael = loadPhoto("/tour3d/textures/t2_st_michael.jpg");
  const t2RisenChrist = loadPhoto("/tour3d/textures/t2_risen_christ.png");
  const grottoInterior = loadPhoto("/tour3d/textures/grotto_interior.jpg");

  return {
    mintTile,
    mintTileBump,
    pastelBlueWall,
    softWhiteWall,
    plasterBump,
    redBrick,
    redBrickBump,
    splitStoneWall,
    splitStoneBump,
    corrugatedRoof,
    corrugatedFence,
    greenMetalFence,
    corrugatedBump,
    chainLinkGate,
    wcTile,
    wcTileBump,
    garageFloorTile,
    concreteYard,
    concreteBump,
    paverWalkway,
    grass,
    grassBump,
    woodDoor,
    woodBump,
    louverDoorBlue,
    louverDoorWhite,
    louverBump,
    reedMat,
    breezeBlockRed,
    porchDiamondTile,
    plywoodWall,
    whiteCeilingRib,
    panelDoorGrey,
    treeBark,
    treeBarkBump,
    gateNoticeA5,
    contactShadow,
    whiteboard,
    qrBoard,
    t2MemoryPhotos,
    t1JosPlaque,
    t1DonBosco,
    t2DivineMercy,
    t2StMichael,
    t2RisenChrist,
    grottoInterior,
    all,
  };
}
