import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { sx, sz, Y_F1 } from "./layout";
import type { TourGalleryPhoto } from "./boardData";

export interface GalleryWallRig {
  group: THREE.Group;
  texture: THREE.CanvasTexture;
  updatePhotos: (photos: TourGalleryPhoto[] | undefined) => void;
  dispose: () => void;
}

function drawGalleryCanvas(canvas: HTMLCanvasElement, photos: TourGalleryPhoto[], loadedImgs: Map<string, HTMLImageElement>) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;

  ctx.fillStyle = "#1e1b4b";
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = "#fde68a";
  ctx.font = "bold 28px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("📸 KHOẢNH KHẮC LƯU XÁ", w / 2, 42);

  const cols = 3;
  const padX = 24;
  const gap = 16;
  const cellW = (w - padX * 2 - gap * (cols - 1)) / cols;
  const cellH = 148;

  for (let i = 0; i < 6; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = padX + col * (cellW + gap);
    const y = 66 + row * (cellH + gap);

    ctx.fillStyle = "#312e81";
    ctx.beginPath();
    ctx.roundRect(x, y, cellW, cellH, 12);
    ctx.fill();

    const p = photos[i];
    const img = p ? loadedImgs.get(p.fileId) : undefined;
    if (img && img.complete && img.naturalWidth > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x + 4, y + 4, cellW - 8, cellH - 8, 10);
      ctx.clip();
      const ratio = Math.max((cellW - 8) / img.naturalWidth, (cellH - 8) / img.naturalHeight);
      const dw = img.naturalWidth * ratio;
      const dh = img.naturalHeight * ratio;
      ctx.drawImage(img, x + 4 + (cellW - 8 - dw) / 2, y + 4 + (cellH - 8 - dh) / 2, dw, dh);
      ctx.restore();
    } else {
      ctx.fillStyle = "#a5b4fc";
      ctx.font = "bold 16px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(p ? "Đang tải ảnh…" : "Chạm để xem album", x + cellW / 2, y + cellH / 2 + 6);
    }
  }

  ctx.fillStyle = "#c4b5fd";
  ctx.font = "600 18px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("Bấm vào bảng để phóng to ảnh & mở Khoảnh Khắc", w / 2, h - 18);
}

export function createGalleryWall(floor1Group: THREE.Group, initialPhotos?: TourGalleryPhoto[]): GalleryWallRig {
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 420;

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;

  const loadedImgs = new Map<string, HTMLImageElement>();
  let latestPhotos: TourGalleryPhoto[] = initialPhotos ?? [];

  const redraw = () => {
    drawGalleryCanvas(canvas, latestPhotos, loadedImgs);
    texture.needsUpdate = true;
  };

  const updatePhotos = (photos: TourGalleryPhoto[] | undefined) => {
    latestPhotos = (photos ?? []).slice(0, 6);
    redraw();
    for (const p of latestPhotos) {
      if (!p.fileId || loadedImgs.has(p.fileId)) continue;
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => redraw();
      img.src = `/api/v1/files/${p.fileId}?variant=thumb`;
      loadedImgs.set(p.fileId, img);
    }
  };

  const group = new THREE.Group();
  // Đặt ngay cạnh Bảng mã QR trên tường Sảnh chung T1 (boardZ = sz(199) + 0.095)
  group.position.set(sx(357.5), Y_F1 + 1.55, sz(199) + 0.095);

  const frame = new THREE.Mesh(
    new RoundedBoxGeometry(1.16, 0.72, 0.028, 2, 0.008),
    new THREE.MeshStandardMaterial({ color: "#4338ca", metalness: 0.3, roughness: 0.45 })
  );
  frame.castShadow = true;

  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(1.1, 0.66),
    new THREE.MeshStandardMaterial({ map: texture, roughness: 0.32 })
  );
  face.position.z = 0.016;

  group.add(frame, face);
  group.traverse((obj) => {
    obj.userData.interactiveBoard = "gallery";
  });
  floor1Group.add(group);

  updatePhotos(initialPhotos);

  const dispose = () => {
    texture.dispose();
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
    group.parent?.remove(group);
  };

  return { group, texture, updatePhotos, dispose };
}
