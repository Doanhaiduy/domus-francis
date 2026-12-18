import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { sx, sz } from "./layout";

export interface DogNames {
  binh: string;
  long: string;
}

export const DEFAULT_DOG_NAMES: DogNames = {
  binh: "a Bính",
  long: "a Long",
};

export function normalizeDogNames(raw: unknown): DogNames {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { ...DEFAULT_DOG_NAMES };
  const o = raw as Record<string, unknown>;
  const binh = typeof o.binh === "string" && o.binh.trim() ? o.binh.trim().slice(0, 32) : DEFAULT_DOG_NAMES.binh;
  const long = typeof o.long === "string" && o.long.trim() ? o.long.trim().slice(0, 32) : DEFAULT_DOG_NAMES.long;
  return { binh, long };
}

export interface DogAgent {
  id: "binh" | "long";
  name: string;
  isMale: boolean;
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headPivot: THREE.Group;
  jawPivot: THREE.Group;
  tailSegs: THREE.Group[];
  legs: THREE.Group[]; // [FL, FR, BL, BR]
  nameSprite: THREE.Sprite;
  barkSprite: THREE.Sprite;
  happySprite: THREE.Sprite;
  barkTex: THREE.CanvasTexture;
  happyTex: THREE.CanvasTexture;
  nameTex: THREE.CanvasTexture;
  x: number;
  z: number;
  yaw: number;
  waypoints: [number, number][];
  wpIdx: number;
  speed: number;
  walkPhase: number;
  pauseTimer: number;
  barkTimer: number;
  happyTimer: number;
  barkCooldown: number;
}

let sharedAudioCtx: AudioContext | null = null;

function getAudioCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    if (!sharedAudioCtx) sharedAudioCtx = new Ctx();
    if (sharedAudioCtx.state === "suspended") {
      sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

/** Tổng hợp tiếng chó sủa ngắn 2 tiếng "Gâu! Gâu!" bằng Web Audio API (trầm hơn cho a Bính, thanh hơn cho a Long). */
export function playDogBark(isMale: boolean): void {
  const ctx = getAudioCtx();
  if (!ctx || ctx.state !== "running") return;
  try {
    const now = ctx.currentTime;
    const baseFreq = isMale ? 155 : 245;
    for (let i = 0; i < 2; i++) {
      const t0 = now + i * 0.21;
      const osc = ctx.createOscillator();
      const oscSub = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = "sawtooth";
      oscSub.type = "triangle";

      osc.frequency.setValueAtTime(baseFreq * 0.88, t0);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.65, t0 + 0.045);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.72, t0 + 0.14);

      oscSub.frequency.setValueAtTime(baseFreq * 0.48, t0);
      oscSub.frequency.exponentialRampToValueAtTime(baseFreq * 0.82, t0 + 0.045);
      oscSub.frequency.exponentialRampToValueAtTime(baseFreq * 0.4, t0 + 0.14);

      filter.type = "bandpass";
      filter.frequency.setValueAtTime(isMale ? 520 : 820, t0);
      filter.Q.setValueAtTime(1.8, t0);

      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.14, t0 + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.155);

      osc.connect(filter);
      oscSub.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc.start(t0);
      oscSub.start(t0);
      osc.stop(t0 + 0.16);
      oscSub.stop(t0 + 0.16);
    }
  } catch {
    // Bỏ qua nếu trình duyệt chưa cho phép audio autoplay
  }
}

function makeLabelSprite(text: string, bg: string, fg: string, border: string): { sprite: THREE.Sprite; tex: THREE.CanvasTexture } {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 84;
  const g = c.getContext("2d")!;
  g.clearRect(0, 0, 256, 84);
  g.fillStyle = bg;
  g.beginPath();
  g.roundRect(14, 10, 228, 60, 28);
  g.fill();
  g.strokeStyle = border;
  g.lineWidth = 4;
  g.stroke();
  g.fillStyle = fg;
  g.font = "bold 32px sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(text, 128, 41);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  return { sprite, tex };
}

function buildDogModel(opts: {
  id: "binh" | "long";
  name: string;
  isMale: boolean;
  shadowTex?: THREE.Texture;
  waypoints: [number, number][];
}): DogAgent {
  const { id, name, isMale, shadowTex, waypoints } = opts;
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  if (shadowTex) {
    const sh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.56, 0.88),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.65, depthWrite: false })
    );
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.015;
    root.add(sh);
  }

  // Bảng màu sát với 4 ảnh thực tế trong video/dog/:
  // a Bính (đực): thân đen than, cổ/bên sườn xám nâu, đầu nâu hạt dẻ, mày & má kem vàng, 4 chân tất kem, đuôi đen đầu xám
  // a Long (cái): toàn thân vàng mật ong (lưng hơi sậm), mõm đen, 4 chân tất trắng kem, đuôi vểnh nửa cuối đen
  const bodyColor = isMale ? "#1e2024" : "#b87439";
  const saddleColor = isMale ? "#17191c" : "#9c5e2b";
  const neckColor = isMale ? "#64594e" : "#c48144";
  const headColor = isMale ? "#6b432b" : "#c27f42";
  const cheekColor = isMale ? "#dcc092" : "#d4985a";
  const pawColor = isMale ? "#dec79f" : "#efeae0";
  const tailTipColor = isMale ? "#6b665d" : "#1c1e22";

  const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.85 });
  const saddleMat = new THREE.MeshStandardMaterial({ color: saddleColor, roughness: 0.88 });
  const neckMat = new THREE.MeshStandardMaterial({ color: neckColor, roughness: 0.85 });
  const headMat = new THREE.MeshStandardMaterial({ color: headColor, roughness: 0.82 });
  const cheekMat = new THREE.MeshStandardMaterial({ color: cheekColor, roughness: 0.8 });
  const legUpperMat = new THREE.MeshStandardMaterial({ color: isMale ? "#383430" : "#b87439", roughness: 0.84 });
  const pawMat = new THREE.MeshStandardMaterial({ color: pawColor, roughness: 0.78 });
  const snoutMat = new THREE.MeshStandardMaterial({ color: isMale ? "#cbb084" : "#3a322e", roughness: 0.78 });
  const noseMat = new THREE.MeshStandardMaterial({ color: "#111827", roughness: 0.35 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: "#0f172a", roughness: 0.2 });
  const innerEarMat = new THREE.MeshStandardMaterial({ color: "#d6a488", roughness: 0.75 });
  const tongueMat = new THREE.MeshStandardMaterial({ color: "#f472b6", roughness: 0.55 });
  const bellyFemaleMat = new THREE.MeshStandardMaterial({ color: "#d49b88", roughness: 0.8 });
  const tailTipMat = new THREE.MeshStandardMaterial({ color: tailTipColor, roughness: 0.86 });

  // Thân thon dài (trục -Z là hướng nhìn phía trước!)
  const torso = new THREE.Mesh(new RoundedBoxGeometry(0.21, 0.22, 0.48, 4, 0.085), bodyMat);
  torso.position.set(0, 0.35, 0);
  torso.castShadow = true;
  torso.receiveShadow = true;

  const backPatch = new THREE.Mesh(new RoundedBoxGeometry(0.18, 0.06, 0.38, 3, 0.04), saddleMat);
  backPatch.position.set(0, 0.44, 0.02);

  // Ngực & dải cổ
  const chest = new THREE.Mesh(new RoundedBoxGeometry(0.19, 0.21, 0.2, 4, 0.07), neckMat);
  chest.position.set(0, 0.38, -0.17);
  chest.rotation.x = 0.22;
  chest.castShadow = true;

  bodyGroup.add(torso, backPatch, chest);

  // Đặc điểm giới tính đúng theo ảnh thực tế (chó đực a Bính vs chó cái a Long)
  if (isMale) {
    const maleDetail = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.055, 4, 8), legUpperMat);
    maleDetail.rotation.x = Math.PI / 2;
    maleDetail.position.set(0, 0.235, 0.09);
    bodyGroup.add(maleDetail);
  } else {
    const underbelly = new THREE.Mesh(new RoundedBoxGeometry(0.13, 0.03, 0.28, 2, 0.012), bellyFemaleMat);
    underbelly.position.set(0, 0.245, 0.05);
    bodyGroup.add(underbelly);
    for (const [tx, tz] of [
      [-0.035, -0.02],
      [0.035, -0.02],
      [-0.035, 0.08],
      [0.035, 0.08],
    ]) {
      const teat = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 6), bellyFemaleMat);
      teat.scale.set(0.8, 1.4, 0.8);
      teat.position.set(tx, 0.228, tz);
      bodyGroup.add(teat);
    }
  }

  // Cổ & Đầu (trên headPivot để gật/ngẩng khi sủa hoặc đánh hơi)
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.45, -0.22);
  bodyGroup.add(headPivot);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.085, 0.14, 10), neckMat);
  neck.position.set(0, 0.05, -0.03);
  neck.rotation.x = -0.35;
  neck.castShadow = true;

  const skull = new THREE.Mesh(new RoundedBoxGeometry(0.155, 0.14, 0.16, 4, 0.055), headMat);
  skull.position.set(0, 0.13, -0.07);
  skull.castShadow = true;

  // Má kem nhạt (rất rõ ở a Bính) + Mõm trên
  const cheek = new THREE.Mesh(new RoundedBoxGeometry(0.158, 0.055, 0.09, 3, 0.02), cheekMat);
  cheek.position.set(0, 0.095, -0.085);

  const upperSnout = new THREE.Mesh(new RoundedBoxGeometry(0.08, 0.058, 0.13, 3, 0.022), snoutMat);
  upperSnout.position.set(0, 0.115, -0.175);
  upperSnout.castShadow = true;

  const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), noseMat);
  noseTip.scale.set(1.15, 0.85, 0.9);
  noseTip.position.set(0, 0.125, -0.242);

  // Hàm dưới cử động (há miệng lộ lưỡi hồng khi sủa!)
  const jawPivot = new THREE.Group();
  jawPivot.position.set(0, 0.088, -0.125);
  const lowerJaw = new THREE.Mesh(new RoundedBoxGeometry(0.062, 0.024, 0.105, 2, 0.01), cheekMat);
  lowerJaw.position.set(0, -0.006, -0.045);
  const tongue = new THREE.Mesh(new RoundedBoxGeometry(0.036, 0.01, 0.075, 2, 0.005), tongueMat);
  tongue.position.set(0, 0.008, -0.055);
  tongue.rotation.x = 0.15;
  jawPivot.add(lowerJaw, tongue);

  // 2 mắt & đốm mày đặc trưng ở a Bính
  for (const side of [-1, 1] as const) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), eyeMat);
    eye.position.set(side * 0.046, 0.152, -0.145);
    headPivot.add(eye);
    if (isMale) {
      const brow = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 6), cheekMat);
      brow.scale.set(1.2, 0.65, 0.7);
      brow.position.set(side * 0.038, 0.176, -0.136);
      headPivot.add(brow);
    }
    // Tai vểnh hình tam giác (ảnh 2 & 4)
    const earG = new THREE.Group();
    earG.position.set(side * 0.06, 0.2, -0.045);
    earG.rotation.z = -side * 0.24;
    earG.rotation.x = 0.18;
    const earOuter = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.11, 4), headMat);
    earOuter.scale.set(0.75, 1, 0.55);
    earOuter.position.y = 0.045;
    const earInner = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.08, 4), innerEarMat);
    earInner.scale.set(0.75, 1, 0.45);
    earInner.position.set(0, 0.042, -0.008);
    earG.add(earOuter, earInner);
    headPivot.add(earG);
  }

  headPivot.add(neck, skull, cheek, upperSnout, noseTip, jawPivot);

  // Đuôi cong dựng 3 đốt (vẫy mượt liên tục!)
  const tailSegs: THREE.Group[] = [];
  let tailParent: THREE.Object3D = bodyGroup;
  for (let i = 0; i < 3; i++) {
    const segG = new THREE.Group();
    if (i === 0) {
      segG.position.set(0, 0.41, 0.22);
      segG.rotation.x = 0.58;
    } else {
      segG.position.set(0, 0.1, 0);
      segG.rotation.x = -0.34;
    }
    const useTipMat = i === 2 || (!isMale && i >= 1); // a Long có nửa cuối đuôi đen tuyền rất rõ!
    const segMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018 - i * 0.003, 0.024 - i * 0.003, 0.11, 8),
      useTipMat ? tailTipMat : bodyMat
    );
    segMesh.position.y = 0.055;
    segMesh.castShadow = true;
    segG.add(segMesh);
    tailParent.add(segG);
    tailParent = segG;
    tailSegs.push(segG);
  }

  // 4 chân thon có tất kem trắng ở bàn chân
  const legs: THREE.Group[] = [];
  const legPositions: [number, number, number][] = [
    [-0.072, 0.28, -0.17], // FL
    [0.072, 0.28, -0.17],  // FR
    [-0.076, 0.28, 0.17],  // BL
    [0.076, 0.28, 0.17],   // BR
  ];
  for (const [lx, ly, lz] of legPositions) {
    const legG = new THREE.Group();
    legG.position.set(lx, ly, lz);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.022, 0.17, 8), legUpperMat);
    upper.position.y = -0.075;
    upper.castShadow = true;
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.018, 0.12, 8), pawMat);
    lower.position.y = -0.21;
    const paw = new THREE.Mesh(new RoundedBoxGeometry(0.044, 0.028, 0.062, 2, 0.01), pawMat);
    paw.position.set(0, -0.268, -0.014);
    legG.add(upper, lower, paw);
    bodyGroup.add(legG);
    legs.push(legG);
  }

  // Bảng tên & Bong bóng "Gâu! Gâu!"
  const { sprite: nameSprite, tex: nameTex } = makeLabelSprite(
    name,
    isMale ? "rgba(15, 23, 42, 0.85)" : "rgba(120, 53, 15, 0.85)",
    "#f8fafc",
    isMale ? "#64748b" : "#fbbf24"
  );
  nameSprite.scale.set(0.62, 0.2, 1);
  nameSprite.position.set(0, 0.86, -0.12);
  root.add(nameSprite);

  const { sprite: barkSprite, tex: barkTex } = makeLabelSprite("Gâu! Gâu!", "#fef3c7", "#b91c1c", "#f59e0b");
  barkSprite.scale.set(0.76, 0.24, 1);
  barkSprite.position.set(0, 1.1, -0.14);
  barkSprite.visible = false;
  root.add(barkSprite);

  const { sprite: happySprite, tex: happyTex } = makeLabelSprite("❤️ Cảm ơn!", "#fce7f3", "#9d174d", "#ec4899");
  happySprite.scale.set(0.84, 0.26, 1);
  happySprite.position.set(0, 1.14, -0.12);
  happySprite.visible = false;
  root.add(happySprite);

  // Gắn userData.dogId lên toàn bộ mesh để click trực tiếp vào chó là sủa!
  root.traverse((obj) => {
    obj.userData.dogId = id;
  });

  const start = waypoints[0];
  root.position.set(start[0], 0, start[1]);

  return {
    id,
    name,
    isMale,
    root,
    bodyGroup,
    headPivot,
    jawPivot,
    tailSegs,
    legs,
    nameSprite,
    barkSprite,
    happySprite,
    barkTex,
    happyTex,
    nameTex,
    x: start[0],
    z: start[1],
    yaw: 0,
    waypoints,
    wpIdx: 1 % waypoints.length,
    speed: isMale ? 1.18 : 1.08,
    walkPhase: isMale ? 0 : 1.7,
    pauseTimer: 0,
    barkTimer: 0,
    happyTimer: 0,
    barkCooldown: 1.5,
  };
}

function makeNameTexture(text: string, isMale: boolean): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 84;
  const g = c.getContext("2d")!;
  g.clearRect(0, 0, 256, 84);
  g.fillStyle = isMale ? "rgba(15, 23, 42, 0.85)" : "rgba(120, 53, 15, 0.85)";
  g.beginPath();
  g.roundRect(14, 10, 228, 60, 28);
  g.fill();
  g.strokeStyle = isMale ? "#64748b" : "#fbbf24";
  g.lineWidth = 4;
  g.stroke();
  g.fillStyle = "#f8fafc";
  g.font = "bold 30px sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(text, 128, 41);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function updateYardDogNames(dogs: DogAgent[], names: DogNames): void {
  for (const dog of dogs) {
    const nextName = (dog.id === "binh" ? names.binh : names.long).trim() || DEFAULT_DOG_NAMES[dog.id];
    if (dog.name === nextName) continue;
    dog.name = nextName;
    const oldTex = dog.nameTex;
    const newTex = makeNameTexture(nextName, dog.isMale);
    dog.nameTex = newTex;
    const mat = dog.nameSprite.material as THREE.SpriteMaterial;
    mat.map = newTex;
    mat.needsUpdate = true;
    oldTex.dispose();
  }
}

export function createYardDogs(scene: THREE.Scene, shadowTex?: THREE.Texture, names?: DogNames): DogAgent[] {
  const resolved = normalizeDogNames(names);
  // Lộ trình đi tuần tra qua lại trên sân trước (tránh giếng sx(138),sz(296), cây xoài, 3 thùng xốp & tường mép phải)
  const aBinh = buildDogModel({
    id: "binh",
    name: resolved.binh,
    isMale: true,
    shadowTex,
    waypoints: [
      [sx(195), sz(312)],
      [sx(255), sz(308)],
      [sx(242), sz(338)],
      [sx(207), sz(410)],
      [sx(207), sz(348)],
      [sx(176), sz(318)],
    ],
  });

  const aLong = buildDogModel({
    id: "long",
    name: resolved.long,
    isMale: false,
    shadowTex,
    waypoints: [
      [sx(285), sz(298)],
      [sx(334), sz(300)],
      [sx(336), sz(322)],
      [sx(305), sz(316)],
      [sx(270), sz(322)],
      [sx(250), sz(305)],
    ],
  });

  scene.add(aBinh.root, aLong.root);
  return [aBinh, aLong];
}

export function triggerDogBark(dog: DogAgent, soundEnabled: boolean, faceTarget?: [number, number]): void {
  dog.barkTimer = 1.35;
  dog.pauseTimer = Math.max(dog.pauseTimer, 1.35);
  if (faceTarget) {
    const dx = faceTarget[0] - dog.x;
    const dz = faceTarget[1] - dog.z;
    if (Math.hypot(dx, dz) > 0.15) {
      dog.yaw = Math.atan2(-dx, -dz);
    }
  }
  if (soundEnabled) playDogBark(dog.isMale);
}

export function interactWithDog(dog: DogAgent, kind: "pet" | "treat", soundEnabled: boolean, faceTarget?: [number, number]): void {
  dog.happyTimer = 2.6;
  dog.pauseTimer = Math.max(dog.pauseTimer, 2.2);
  dog.barkTimer = 0;
  if (faceTarget) {
    const dx = faceTarget[0] - dog.x;
    const dz = faceTarget[1] - dog.z;
    if (Math.hypot(dx, dz) > 0.15) {
      dog.yaw = Math.atan2(-dx, -dz);
    }
  }
  const text = kind === "treat" ? "🦴 Ngon quá!" : "❤️ Thích quá!";
  const bg = kind === "treat" ? "#fef3c7" : "#fce7f3";
  const fg = kind === "treat" ? "#92400e" : "#9d174d";
  const border = kind === "treat" ? "#f59e0b" : "#ec4899";
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 84;
  const g = c.getContext("2d")!;
  g.clearRect(0, 0, 256, 84);
  g.fillStyle = bg;
  g.beginPath();
  g.roundRect(14, 10, 228, 60, 28);
  g.fill();
  g.strokeStyle = border;
  g.lineWidth = 4;
  g.stroke();
  g.fillStyle = fg;
  g.font = "bold 30px sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(text, 128, 41);
  const oldTex = dog.happyTex;
  const nextTex = new THREE.CanvasTexture(c);
  nextTex.colorSpace = THREE.SRGBColorSpace;
  dog.happyTex = nextTex;
  const mat = dog.happySprite.material as THREE.SpriteMaterial;
  mat.map = nextTex;
  mat.needsUpdate = true;
  oldTex.dispose();

  if (soundEnabled) playDogBark(dog.isMale);
}

export function updateYardDogs(
  dogs: DogAgent[],
  dt: number,
  playerX: number,
  playerZ: number,
  resolveY: (x: number, z: number, prevY: number) => number,
  soundEnabled: boolean
): void {
  for (const dog of dogs) {
    dog.barkCooldown = Math.max(0, dog.barkCooldown - dt);
    const distToPlayer = Math.hypot(playerX - dog.x, playerZ - dog.z);

    // Tự sủa chào/giữ nhà khi người chơi lại gần (< 3.8m)
    if (distToPlayer < 3.8 && dog.barkCooldown <= 0 && dog.barkTimer <= 0) {
      dog.barkCooldown = 9.0;
      triggerDogBark(dog, soundEnabled, [playerX, playerZ]);
    }

    if (dog.barkTimer > 0) {
      dog.barkTimer = Math.max(0, dog.barkTimer - dt);
    }
    if (dog.happyTimer > 0) {
      dog.happyTimer = Math.max(0, dog.happyTimer - dt);
    }

    let moving = false;
    if (dog.pauseTimer > 0) {
      dog.pauseTimer = Math.max(0, dog.pauseTimer - dt);
    } else {
      const target = dog.waypoints[dog.wpIdx];
      const dx = target[0] - dog.x;
      const dz = target[1] - dog.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 0.18) {
        dog.wpIdx = (dog.wpIdx + 1) % dog.waypoints.length;
        dog.pauseTimer = dog.wpIdx % 2 === 0 ? 1.8 : 0.45;
      } else {
        moving = true;
        const step = Math.min(dist, dog.speed * dt);
        dog.x += (dx / dist) * step;
        dog.z += (dz / dist) * step;

        const targetYaw = Math.atan2(-dx, -dz);
        let diff = targetYaw - dog.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        dog.yaw += diff * Math.min(1, dt * 8);
      }
    }

    const groundY = resolveY(dog.x, dog.z, 0);
    dog.root.position.set(dog.x, groundY, dog.z);
    dog.root.rotation.y = dog.yaw;

    // Nhịp đi bộ 4 chân chéo (trot) & nhún thân
    if (moving) {
      dog.walkPhase += dt * 10.5;
      const s = Math.sin(dog.walkPhase);
      dog.legs[0].rotation.x = s * 0.48;
      dog.legs[3].rotation.x = s * 0.48;
      dog.legs[1].rotation.x = -s * 0.48;
      dog.legs[2].rotation.x = -s * 0.48;
      dog.bodyGroup.position.y = Math.abs(Math.cos(dog.walkPhase)) * 0.022;
    } else {
      dog.walkPhase += dt * 2.2;
      for (const leg of dog.legs) leg.rotation.x *= Math.max(0, 1 - dt * 10);
      dog.bodyGroup.position.y = dog.happyTimer > 0 ? Math.abs(Math.sin(performance.now() * 0.012)) * 0.11 : Math.sin(dog.walkPhase) * 0.008;
    }

    // Vẫy đuôi 3 đốt mượt mà (nhanh hơn khi sủa hoặc được vuốt ve!)
    const tailFreq = dog.happyTimer > 0 ? 22 : dog.barkTimer > 0 ? 16 : 6.5;
    const wagTime = performance.now() * 0.001 * tailFreq + (dog.isMale ? 0 : 1.3);
    dog.tailSegs.forEach((seg, idx) => {
      seg.rotation.z = Math.sin(wagTime - idx * 0.5) * (0.22 + idx * 0.1);
    });

    // Hoạt ảnh há miệng & ngẩng đầu sủa + bong bóng "Gâu! Gâu!" / "Cảm ơn!"
    dog.happySprite.visible = dog.happyTimer > 0;
    if (dog.barkTimer > 0) {
      const pulse = Math.max(0, Math.sin((1.35 - dog.barkTimer) * 14));
      dog.jawPivot.rotation.x = -0.14 - pulse * 0.36;
      dog.headPivot.rotation.x = 0.16 * pulse;
      dog.barkSprite.visible = dog.happyTimer <= 0;
    } else {
      dog.jawPivot.rotation.x = -0.05; // hơi hé miệng thở nhẹ giống ảnh a Bính
      dog.headPivot.rotation.x = moving ? -0.06 : -0.1 + Math.sin(dog.walkPhase * 0.9) * 0.1;
      dog.barkSprite.visible = false;
    }
  }
}

export function disposeYardDogs(dogs: DogAgent[]): void {
  for (const d of dogs) {
    d.barkTex.dispose();
    d.happyTex.dispose();
    d.nameTex.dispose();
  }
}
