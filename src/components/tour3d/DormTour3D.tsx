"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { SSAOPass } from "three/examples/jsm/postprocessing/SSAOPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BedDouble,
  Bone,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Compass,
  Eye,
  FileText,
  Gauge,
  Heart,
  HelpCircle,
  Image as ImageIcon,
  Layers,
  MapPin,
  Maximize2,
  Minimize2,
  Moon,
  Move,
  Pause,
  Play,
  Plus,
  QrCode,
  RotateCcw,
  RotateCw,
  Save,
  SlidersHorizontal,
  Sparkles,
  Square,
  Sun,
  Trash2,
  User,
  Users,
  Video,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import Link from "next/link";
import { api } from "@/lib/api";
import { fireCelebration } from "@/lib/confetti";
import { useSeason } from "@/components/season/SeasonProvider";
import { cn } from "@/lib/utils";
import { buildArchitecture } from "./buildArchitecture";
import { buildExterior } from "./buildExterior";
import { buildInterior, buildMovableFurnitureGroup } from "./buildInterior";
import { createCharacter, updateCharacterAnimation } from "./character";
import {
  DEFAULT_DOG_NAMES,
  createYardDogs,
  disposeYardDogs,
  interactWithDog,
  normalizeDogNames,
  triggerDogBark,
  updateYardDogNames,
  updateYardDogs,
  type DogAgent,
  type DogNames,
} from "./dogs";
import { createGalleryWall, type GalleryWallRig } from "./galleryWall";
import {
  HUNT_SPOTS,
  createSeasonalHunt,
  disposeSeasonalHunt,
  getSeasonHuntMeta,
  syncSeasonalHuntFound,
  updateSeasonalHunt,
  updateSeasonalHuntSeason,
  type SeasonalHuntRig,
} from "./seasonalHunt";
import {
  DEFAULT_FURNITURE,
  FURNITURE_CATALOG,
  FURNITURE_KIND_LIST,
  normalizeFurnitureList,
  type FurnitureItem,
  type FurnitureKind,
} from "./furnitureData";
import {
  DRIVEWAY_SLOPE,
  GATE_ELEVATION,
  LOT,
  MAIN_GATE,
  STAIR,
  TELEPORT_POINTS,
  Y_F1,
  Y_F2,
  Y_GROUND,
  detectZone,
  sx,
  sz,
  type ColliderBox,
  type TeleportPoint,
  type TourZone,
} from "./layout";
import { Minimap2D } from "./Minimap2D";
import { updateQrBoardTexture, updateWhiteboardTexture } from "./boardCanvas";
import type { TourBoardData, TourRoomInfo } from "./boardData";
import { TourQrBoardModal } from "./TourQrBoardModal";
import { createTourTextures, type TourTextures } from "./textures";
import { findNearestHotspot, type TourHotspot } from "./hotspots";
import { getGuidedTourStops, type GuidedTourStop } from "./guidedTour";

type CameraMode = "third" | "first" | "overview";
type OverviewLayer = "all" | "cut" | "f1";
type LightingMode = "day" | "night";

function normalizeRoomCode(code: string): string {
  const up = code.trim().toUpperCase();
  const m = /^P(\d+)$/.exec(up);
  return m ? `P.${m[1]}` : up;
}

function getRoomIdAtPoint(x: number, z: number, floor: 1 | 2): string | null {
  if (floor === 1) {
    if (x >= sx(167) && x <= sx(243) && z >= sz(67) && z <= sz(198)) return "P.1";
    if (x >= sx(243) && x <= sx(376) && z >= sz(67) && z <= sz(198)) return "P.2";
    if (x >= sx(376) && x <= sx(448) && z >= sz(108) && z <= sz(273)) return "P.3";
    return null;
  }
  if (x >= sx(167) && x <= sx(376) && z >= sz(67) && z <= sz(145)) return "P.4";
  if (x >= sx(376) && x <= sx(448) && z >= sz(137) && z <= sz(278)) return "P.5";
  return null;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/** Tự động mở rộng FOV dọc trên màn hình dọc (aspect < 1) để giữ góc nhìn ngang thoáng. */
function computeEffectiveFov(baseFov: number, aspect: number): number {
  if (aspect >= 1 || aspect <= 0.1) return baseFov;
  const targetHorizDeg = Math.min(72, Math.max(64, baseFov + 4));
  const halfH = THREE.MathUtils.degToRad(targetHorizDeg / 2);
  const vFov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(halfH) / aspect));
  return Math.max(baseFov, Math.min(88, vFov));
}

function playHuntChime(): void {
  try {
    const AudioCtx = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    for (const [freq, start, dur] of [
      [587.33, 0, 0.14],
      [880, 0.09, 0.24],
    ] as const) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + start);
      gain.gain.setValueAtTime(0.08, now + start);
      gain.gain.exponentialRampToValueAtTime(0.001, now + start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + start);
      osc.stop(now + start + dur + 0.02);
    }
    setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 600);
  } catch {
    // Bỏ qua nếu trình duyệt chặn audio
  }
}

export interface DormTour3DProps {
  houseName?: string;
  initialMode?: LightingMode;
  className?: string;
  initialFurniture?: unknown;
  initialDogNames?: unknown;
  initialShowGrotto?: boolean;
  boardData?: TourBoardData | null;
  canEditLayout?: boolean;
  isPublicMode?: boolean;
  onSaveFurniture?: (items: FurnitureItem[]) => Promise<void>;
  onSaveDogNames?: (names: DogNames) => Promise<void>;
  onSaveShowGrotto?: (show: boolean) => Promise<void>;
}

function resolveHeightAt(x: number, z: number, prevY: number): number {
  // Khúc 1 cầu thang: dọc tường Nam (z: f1MinZ..f1MaxZ, x: f1MaxX -> f1MinX)
  if (x >= STAIR.f1MinX - 0.05 && x <= STAIR.f1MaxX + 0.06 && z >= STAIR.f1MinZ - 0.06 && z <= STAIR.f1MaxZ + 0.06) {
    if (prevY <= STAIR.landY + 0.38) {
      const t1 = Math.max(0, Math.min(1, (STAIR.f1MaxX - x) / (STAIR.f1MaxX - STAIR.f1MinX)));
      return Y_F1 + t1 * (STAIR.landY - Y_F1);
    }
  }

  // Chiếu nghỉ góc Tây-Nam
  if (x >= STAIR.landMinX - 0.06 && x <= STAIR.landMaxX + 0.06 && z >= STAIR.landMinZ - 0.06 && z <= STAIR.landMaxZ + 0.06) {
    if (prevY >= Y_F1 + 0.35 && prevY <= STAIR.landY + 0.55) {
      return STAIR.landY;
    }
  }

  // Khúc 2 cầu thang: dọc tường Tây (z: f2BotZ -> f2TopZ), chỉ leo khi đã từ chiếu nghỉ hoặc từ T2 đi xuống
  if (x >= STAIR.f2MinX - 0.06 && x <= STAIR.f2MaxX + 0.06 && z >= STAIR.f2TopZ - 0.1 && z <= STAIR.f2BotZ + 0.06) {
    if (prevY >= STAIR.landY - 0.38) {
      const t2 = Math.max(0, Math.min(1, (STAIR.f2BotZ - z) / (STAIR.f2BotZ - STAIR.f2TopZ)));
      return STAIR.landY + t2 * (Y_F2 - STAIR.landY);
    }
    // Dưới gầm cầu thang (truy cập cửa Nhà để xe & bình nước): giữ nền Tầng 1
    return Y_F1;
  }

  const inF2Main = x >= sx(167) && x <= sx(376) && z >= sz(67) && z <= sz(249);
  const inF2East = x >= sx(376) && x <= sx(448) && z >= sz(67) && z <= sz(278);
  const inStairHole = x >= STAIR.landMinX && x <= STAIR.f2MaxX && z >= STAIR.f2TopZ && z <= STAIR.landMaxZ;
  if (prevY >= Y_F2 - 0.65 && (inF2Main || inF2East) && !inStairHole) {
    return Y_F2;
  }

  if (x >= sx(107) && x < sx(167) && z >= sz(99) && z <= sz(249)) return Y_F1 - 0.04;
  if ((x >= sx(167) && x <= sx(376) && z >= sz(67) && z <= sz(249)) || (x >= sx(376) && x <= sx(448) && z >= sz(67) && z <= sz(273))) {
    return Y_F1;
  }
  if (x >= sx(498) && x <= sx(661) && z >= sz(13) && z <= sz(128)) return 0.1;

  // Hành lang gạch bông trước nhà & bên phải hơi tôn cao 2.5cm
  if (
    (x >= sx(167) && x <= sx(376) && z >= sz(249) && z <= sz(295)) ||
    (x >= sx(448) && x <= sx(488) && z >= sz(135) && z <= sz(295))
  ) {
    return 0.025;
  }

  // Sân bên trái: bậc thềm rêu dọc tường Nhà xe (0.42m) & 1 bậc bước lên ở giữa (0.20m)
  if (x >= sx(94) && x <= sx(107) && z >= sz(98) && z <= sz(249) && prevY >= 0.14) {
    return 0.42;
  }
  if (x >= sx(86) && x <= sx(94) && z >= sz(156) && z <= sz(206)) {
    return 0.2;
  }

  // Dốc lối vào cổng kéo & mặt đường hẻm ngoài cổng (+1.35m)
  if (z >= LOT.maxZ + 0.15) return GATE_ELEVATION;
  if (x >= DRIVEWAY_SLOPE.minX - 0.1 && x <= DRIVEWAY_SLOPE.maxX + 0.1 && z >= DRIVEWAY_SLOPE.yardZ) {
    if (z >= DRIVEWAY_SLOPE.gateZ) return GATE_ELEVATION;
    const t = Math.max(0, Math.min(1, (z - DRIVEWAY_SLOPE.yardZ) / (DRIVEWAY_SLOPE.gateZ - DRIVEWAY_SLOPE.yardZ)));
    return t * GATE_ELEVATION;
  }

  return Y_GROUND;
}

function hitsCollider(x: number, y: number, z: number, radius: number, colliders: ColliderBox[]): boolean {
  const inStreetOutside = z > LOT.maxZ + 0.25;
  if (inStreetOutside) {
    if (x < LOT.minX + 1.0 || x > LOT.maxX - 1.0 || z > LOT.maxZ + 6.4) return true;
  } else {
    const inGateCorridor = Math.abs(x - MAIN_GATE.centerX) < MAIN_GATE.width * 0.42;
    const maxAllowedZ = inGateCorridor ? LOT.maxZ + 2.4 : LOT.maxZ - 0.35;
    if (x < LOT.minX + 0.35 || x > LOT.maxX - 0.35 || z < LOT.minZ + 0.35 || z > maxAllowedZ) return true;
  }

  const foot = y + 0.35;
  const head = y + 1.55;
  for (const c of colliders) {
    if (head <= c.minY || foot >= c.maxY) continue;
    if (x + radius > c.minX && x - radius < c.maxX && z + radius > c.minZ && z - radius < c.maxZ) {
      return true;
    }
  }
  return false;
}

function disposeMeshesOnly(root: THREE.Object3D) {
  root.traverse((obj) => {
    if (obj.userData?.sharedGltf === true) return;
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
      else obj.material.dispose();
    }
  });
  root.clear();
}

function createSkyDome(): { mesh: THREE.Mesh; uniforms: { uNight: { value: number } } } {
  const uniforms = { uNight: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms,
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform float uNight;
      varying vec3 vWorldDir;
      float hash(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }
      void main() {
        float h = clamp(vWorldDir.y, 0.0, 1.0);
        vec3 dayHorizon = vec3(0.86, 0.93, 0.99);
        vec3 dayZenith  = vec3(0.32, 0.58, 0.91);
        vec3 dayCol = mix(dayHorizon, dayZenith, pow(h, 0.55));

        vec3 nightHorizon = vec3(0.11, 0.16, 0.28);
        vec3 nightZenith  = vec3(0.025, 0.045, 0.11);
        vec3 nightCol = mix(nightHorizon, nightZenith, pow(h, 0.65));

        vec3 col = mix(dayCol, nightCol, uNight);

        if (uNight > 0.2 && h > 0.12) {
          float s = hash(floor(vWorldDir * 220.0));
          if (s > 0.9965) {
            col += vec3(0.85, 0.9, 1.0) * smoothstep(0.2, 0.9, uNight) * 0.75;
          }
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(85, 24, 16), mat);
  return { mesh, uniforms };
}

export const DormTour3D: React.FC<DormTour3DProps> = ({
  houseName = "Lưu Xá Phanxicô",
  initialMode = "day",
  className,
  initialFurniture,
  initialDogNames,
  initialShowGrotto = true,
  boardData,
  canEditLayout = false,
  isPublicMode = false,
  onSaveFurniture,
  onSaveDogNames,
  onSaveShowGrotto,
}) => {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const mountRef = useRef<HTMLDivElement>(null);

  const [webglError, setWebglError] = useState<string | null>(null);
  const [cameraMode, setCameraMode] = useState<CameraMode>("first");
  const [overviewLayer, setOverviewLayer] = useState<OverviewLayer>("cut");
  const [lighting, setLighting] = useState<LightingMode>(initialMode);
  const [showMinimap, setShowMinimap] = useState(true);
  const [showHelp, setShowHelp] = useState(false);
  const [showTeleport, setShowTeleport] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [whiteboardModalOpen, setWhiteboardModalOpen] = useState(false);
  const [roomCardCode, setRoomCardCode] = useState<string | null>(null);
  const [nearbyHotspot, setNearbyHotspot] = useState<TourHotspot | null>(null);
  const [nearbyDogId, setNearbyDogId] = useState<"binh" | "long" | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [toolbarCollapsed, setToolbarCollapsed] = useState(false);
  const [showGrotto, setShowGrotto] = useState<boolean>(initialShowGrotto);
  const [savingGrotto, setSavingGrotto] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [graphicsQuality, setGraphicsQuality] = useState<"auto" | "low" | "high">("auto");
  const [galleryModalOpen, setGalleryModalOpen] = useState(false);
  const [huntModalOpen, setHuntModalOpen] = useState(false);
  const [huntFoundCodes, setHuntFoundCodes] = useState<string[]>([]);
  const [huntToast, setHuntToast] = useState<string | null>(null);
  const [viewport, setViewport] = useState<{ w: number; h: number; isTouch: boolean }>({ w: 1280, h: 720, isTouch: false });
  const isLandscapePhone = viewport.h <= 500 && viewport.w > viewport.h;
  const isCompactViewport = viewport.isTouch || viewport.w < 900 || viewport.h <= 500;
  const isTrueDesktop = !viewport.isTouch && viewport.w >= 900 && viewport.h > 520;
  const [dogStats, setDogStats] = useState<Record<"binh" | "long", { petCount: number; treatCount: number }>>({
    binh: { petCount: 0, treatCount: 0 },
    long: { petCount: 0, treatCount: 0 },
  });

  const { state: seasonState } = useSeason();
  const seasonId = seasonState?.id ?? "ordinary";
  const seasonKey = `${seasonId}-${new Date().getFullYear()}`;
  const seasonHuntMeta = useMemo(() => getSeasonHuntMeta(seasonId), [seasonId]);

  useEffect(() => {
    const syncViewport = () => {
      const w = window.visualViewport?.width ?? window.innerWidth;
      const h = window.visualViewport?.height ?? window.innerHeight;
      const isTouch = (window.matchMedia?.("(pointer: coarse)").matches ?? false) || navigator.maxTouchPoints > 0;
      setViewport({ w, h, isTouch });
    };
    syncViewport();
    const compactNow =
      window.innerWidth < 900 ||
      window.innerHeight <= 500 ||
      (window.matchMedia?.("(pointer: coarse)").matches ?? false) ||
      navigator.maxTouchPoints > 0;
    if (compactNow) {
      setToolbarCollapsed(true);
    }
    const onOrient = () => {
      syncViewport();
      if (window.innerHeight <= 500 || window.innerWidth < 900) setToolbarCollapsed(true);
    };
    window.addEventListener("resize", syncViewport);
    window.addEventListener("orientationchange", onOrient);
    window.visualViewport?.addEventListener("resize", syncViewport);
    return () => {
      window.removeEventListener("resize", syncViewport);
      window.removeEventListener("orientationchange", onOrient);
      window.visualViewport?.removeEventListener("resize", syncViewport);
    };
  }, []);

  const [guidedActive, setGuidedActive] = useState(false);
  const [guidedPaused, setGuidedPaused] = useState(false);
  const [guidedIdx, setGuidedIdx] = useState(0);

  const [furnitureItems, setFurnitureItems] = useState<FurnitureItem[]>(() => normalizeFurnitureList(initialFurniture));
  const [dogNames, setDogNames] = useState<DogNames>(() => normalizeDogNames(initialDogNames));
  const [editMode, setEditMode] = useState(false);
  const [mobileEditExpanded, setMobileEditExpanded] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [saveError, setSaveError] = useState<string | null>(null);

  const [currentZone, setCurrentZone] = useState<TourZone>(() => detectZone(TELEPORT_POINTS[0].x, TELEPORT_POINTS[0].y, TELEPORT_POINTS[0].z));
  const [hudPose, setHudPose] = useState<{ x: number; z: number; yaw: number; floor: 1 | 2 }>({
    x: TELEPORT_POINTS[0].x,
    z: TELEPORT_POINTS[0].z,
    yaw: TELEPORT_POINTS[0].yaw,
    floor: 1,
  });

  const furnitureRef = useRef<FurnitureItem[]>(furnitureItems);
  const dogNamesRef = useRef<DogNames>(dogNames);
  const boardDataRef = useRef<TourBoardData | null | undefined>(boardData);
  const texturesRef = useRef<TourTextures | null>(null);
  const yardDogsRef = useRef<DogAgent[]>([]);
  const editModeRef = useRef(editMode);
  const selectedIdRef = useRef<string | null>(selectedId);
  const soundEnabledRef = useRef(soundEnabled);
  const showGrottoRef = useRef(showGrotto);
  const syncGrottoRef = useRef<((visible: boolean) => void) | null>(null);
  const barkDogRef = useRef<((id: "binh" | "long") => void) | null>(null);
  const interactDogRef = useRef<((id: "binh" | "long", kind: "pet" | "treat") => void) | null>(null);
  const rebuildFurnitureRef = useRef<((items: FurnitureItem[]) => void) | null>(null);
  const galleryWallRef = useRef<GalleryWallRig | null>(null);
  const seasonalHuntRef = useRef<SeasonalHuntRig | null>(null);
  const applyQualityRef = useRef<((q: "auto" | "low" | "high") => void) | null>(null);
  const huntFoundRef = useRef<string[]>(huntFoundCodes);
  const claimHuntRef = useRef<((code: string) => void) | null>(null);
  const seasonIdRef = useRef<string>(seasonId);
  const seasonKeyRef = useRef<string>(seasonKey);
  const graphicsQualityRef = useRef<"auto" | "low" | "high">(graphicsQuality);

  const guidedStops = useMemo(() => getGuidedTourStops(houseName, showGrotto), [houseName, showGrotto]);
  const guidedStopsRef = useRef<GuidedTourStop[]>(guidedStops);
  const guidedRef = useRef({
    active: false,
    paused: false,
    stopIdx: 0,
    elapsed: 0,
    fromPos: [TELEPORT_POINTS[0].x, TELEPORT_POINTS[0].y + 1.58, TELEPORT_POINTS[0].z] as [number, number, number],
    fromLook: [TELEPORT_POINTS[0].x, TELEPORT_POINTS[0].y + 1.58, TELEPORT_POINTS[0].z - 3] as [number, number, number],
  });

  useEffect(() => {
    guidedStopsRef.current = guidedStops;
  }, [guidedStops]);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    setShowGrotto(initialShowGrotto);
  }, [initialShowGrotto]);

  useEffect(() => {
    showGrottoRef.current = showGrotto;
    syncGrottoRef.current?.(showGrotto);
  }, [showGrotto]);

  const handleToggleGrotto = async () => {
    const next = !showGrotto;
    setShowGrotto(next);
    if (!onSaveShowGrotto) return;
    setSavingGrotto(true);
    setSaveError(null);
    try {
      await onSaveShowGrotto(next);
    } catch (e) {
      setShowGrotto(!next);
      setSaveError(e instanceof Error ? e.message : "Không thể lưu trạng thái Hang đá.");
    } finally {
      setSavingGrotto(false);
    }
  };

  const roomMap = useMemo(() => {
    const m = new Map<string, TourRoomInfo>();
    for (const r of boardData?.rooms ?? []) {
      m.set(normalizeRoomCode(r.roomCode), r);
    }
    return m;
  }, [boardData?.rooms]);

  const stopGuidedTour = useCallback(() => {
    guidedRef.current.active = false;
    guidedRef.current.paused = false;
    setGuidedActive(false);
    setGuidedPaused(false);
  }, []);

  const jumpGuidedStop = useCallback(
    (nextIdx: number, curPos?: [number, number, number], curLook?: [number, number, number]) => {
      const stops = guidedStopsRef.current;
      const clamped = Math.max(0, Math.min(stops.length - 1, nextIdx));
      const g = guidedRef.current;
      if (curPos && curLook) {
        g.fromPos = curPos;
        g.fromLook = curLook;
      } else {
        const prev = stops[Math.max(0, g.stopIdx)];
        g.fromPos = [...prev.pos];
        g.fromLook = [...prev.lookAt];
      }
      g.stopIdx = clamped;
      g.elapsed = 0;
      g.paused = false;
      setGuidedIdx(clamped);
      setGuidedPaused(false);
    },
    []
  );

  const startGuidedTour = useCallback(() => {
    setEditMode(false);
    setShowTeleport(false);
    setRoomCardCode(null);
    setWhiteboardModalOpen(false);
    const stops = guidedStopsRef.current;
    const s = stateRef.current;
    const startPos: [number, number, number] =
      s.cameraMode === "overview"
        ? [Math.sin(s.ovYaw) * Math.cos(s.ovPitch) * s.ovDist, 1.6 + Math.sin(s.ovPitch) * s.ovDist, Math.cos(s.ovYaw) * Math.cos(s.ovPitch) * s.ovDist]
        : [s.px, s.py + 1.58, s.pz];
    const startLook: [number, number, number] =
      s.cameraMode === "overview"
        ? [0, 1.5, 0]
        : [
            s.px - Math.sin(s.camYaw) * Math.cos(s.camPitch) * 3,
            s.py + 1.58 - Math.sin(s.camPitch) * 3,
            s.pz - Math.cos(s.camYaw) * Math.cos(s.camPitch) * 3,
          ];
    guidedRef.current = {
      active: true,
      paused: false,
      stopIdx: 0,
      elapsed: 0,
      fromPos: startPos,
      fromLook: startLook,
    };
    setGuidedIdx(0);
    setGuidedPaused(false);
    setGuidedActive(true);
    if (stops.length > 0 && isPublicMode) {
      setShowHelp(false);
    }
  }, [isPublicMode]);

  useEffect(() => {
    boardDataRef.current = boardData;
    if (texturesRef.current) {
      updateWhiteboardTexture(texturesRef.current.whiteboard, boardData);
      updateQrBoardTexture(texturesRef.current.qrBoard, boardData);
    }
    galleryWallRef.current?.updatePhotos(boardData?.galleryPhotos);
  }, [boardData]);

  useEffect(() => {
    seasonIdRef.current = seasonId;
    seasonKeyRef.current = seasonKey;
    if (seasonalHuntRef.current) {
      updateSeasonalHuntSeason(seasonalHuntRef.current, seasonId, seasonKey, huntFoundRef.current);
    }
  }, [seasonId, seasonKey]);

  useEffect(() => {
    huntFoundRef.current = huntFoundCodes;
    if (seasonalHuntRef.current) syncSeasonalHuntFound(seasonalHuntRef.current, huntFoundCodes);
  }, [huntFoundCodes]);

  useEffect(() => {
    graphicsQualityRef.current = graphicsQuality;
    applyQualityRef.current?.(graphicsQuality);
  }, [graphicsQuality]);

  useEffect(() => {
    if (isPublicMode || !boardData?.isAuthenticatedData) return;
    let alive = true;
    void api
      .get<{ dogs: Record<"binh" | "long", { petCount: number; treatCount: number }>; hunt: { foundCodes: string[] } }>(
        `/api/v1/tour3d/playground?seasonKey=${encodeURIComponent(seasonKey)}`
      )
      .then((res) => {
        if (!alive) return;
        if (res.dogs) setDogStats(res.dogs);
        if (res.hunt?.foundCodes) setHuntFoundCodes(res.hunt.foundCodes);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [isPublicMode, boardData?.isAuthenticatedData, seasonKey]);

  const handleInteractDog = useCallback(
    (id: "binh" | "long", kind: "pet" | "treat") => {
      interactDogRef.current?.(id, kind);
      if (isPublicMode || !boardDataRef.current?.isAuthenticatedData) {
        setDogStats((prev) => ({
          ...prev,
          [id]: {
            petCount: prev[id].petCount + (kind === "pet" ? 1 : 0),
            treatCount: prev[id].treatCount + (kind === "treat" ? 1 : 0),
          },
        }));
        return;
      }
      void api
        .post<{ ok: boolean; dog: { dogId: "binh" | "long"; petCount: number; treatCount: number } }>("/api/v1/tour3d/playground", {
          action: "dog",
          dogId: id,
          kind,
        })
        .then((res) => {
          if (res.dog) {
            setDogStats((prev) => ({ ...prev, [res.dog.dogId]: { petCount: res.dog.petCount, treatCount: res.dog.treatCount } }));
          }
        })
        .catch(() => {});
    },
    [isPublicMode]
  );

  const handleClaimHunt = useCallback(
    (code: string) => {
      if (huntFoundRef.current.includes(code)) return;
      const next = [...huntFoundRef.current, code];
      setHuntFoundCodes(next);
      const spot = HUNT_SPOTS.find((h) => h.code === code);
      if (soundEnabledRef.current) playHuntChime();
      if (next.length >= HUNT_SPOTS.length) {
        void fireCelebration();
        setHuntToast(`🎉 Xuất sắc! Bạn đã tìm đủ ${HUNT_SPOTS.length}/${HUNT_SPOTS.length} vật phẩm mùa!`);
      } else {
        setHuntToast(`✨ Tìm thấy: ${spot?.label ?? "khuôn viên"} (${next.length}/${HUNT_SPOTS.length})`);
      }
      setTimeout(() => setHuntToast(null), 3200);
      if (isPublicMode || !boardDataRef.current?.isAuthenticatedData) return;
      void api
        .post<{ ok: boolean; foundCodes: string[] }>("/api/v1/tour3d/playground", {
          action: "hunt",
          seasonKey: seasonKeyRef.current,
          itemCode: code,
        })
        .then((res) => {
          if (res.foundCodes) setHuntFoundCodes(res.foundCodes);
        })
        .catch(() => {});
    },
    [isPublicMode]
  );

  useEffect(() => {
    claimHuntRef.current = handleClaimHunt;
  }, [handleClaimHunt]);

  useEffect(() => {
    furnitureRef.current = furnitureItems;
    rebuildFurnitureRef.current?.(furnitureItems);
  }, [furnitureItems]);

  useEffect(() => {
    dogNamesRef.current = dogNames;
    updateYardDogNames(yardDogsRef.current, dogNames);
  }, [dogNames]);

  useEffect(() => {
    editModeRef.current = editMode;
    if (!editMode) {
      setSelectedId(null);
      setMobileEditExpanded(false);
    } else {
      setMobileEditExpanded(false);
    }
  }, [editMode]);

  useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);

  useEffect(() => {
    if (!editMode && initialFurniture !== undefined) {
      setFurnitureItems(normalizeFurnitureList(initialFurniture));
    }
  }, [initialFurniture, editMode]);

  useEffect(() => {
    if (!editMode && initialDogNames !== undefined) {
      setDogNames(normalizeDogNames(initialDogNames));
    }
  }, [initialDogNames, editMode]);

  const stateRef = useRef({
    cameraMode: "first" as CameraMode,
    overviewLayer: "cut" as OverviewLayer,
    lighting: initialMode as LightingMode,
    px: TELEPORT_POINTS[0].x,
    py: TELEPORT_POINTS[0].y,
    pz: TELEPORT_POINTS[0].z,
    vx: 0,
    vz: 0,
    bobPhase: 0,
    playerYaw: TELEPORT_POINTS[0].yaw,
    camYaw: TELEPORT_POINTS[0].yaw,
    camPitch: 0.05,
    firstFov: 64,
    targetFirstFov: 64,
    thirdDist: 3.0,
    targetThirdDist: 3.0,
    ovYaw: 0.48,
    ovPitch: 0.68,
    ovDist: 23,
    targetOvDist: 23,
    joyX: 0,
    joyY: 0,
  });

  const adjustZoom = useCallback((steps: number) => {
    const s = stateRef.current;
    if (s.cameraMode === "overview") {
      s.targetOvDist = Math.max(5.5, Math.min(46, s.targetOvDist - steps * 2.6));
    } else if (s.cameraMode === "third") {
      s.targetThirdDist = Math.max(1.2, Math.min(8.5, s.targetThirdDist - steps * 0.65));
    } else {
      s.targetFirstFov = Math.max(32, Math.min(82, s.targetFirstFov - steps * 6));
    }
  }, []);

  const resetZoom = useCallback(() => {
    const s = stateRef.current;
    s.targetFirstFov = 64;
    s.targetThirdDist = 3.0;
    s.targetOvDist = 23;
  }, []);

  useEffect(() => {
    stateRef.current.cameraMode = cameraMode;
  }, [cameraMode]);
  useEffect(() => {
    stateRef.current.overviewLayer = overviewLayer;
  }, [overviewLayer]);
  useEffect(() => {
    stateRef.current.lighting = lighting;
  }, [lighting]);

  const teleportTo = (pt: TeleportPoint) => {
    if (guidedRef.current.active) stopGuidedTour();
    const s = stateRef.current;
    s.px = pt.x;
    s.py = pt.y;
    s.pz = pt.z;
    s.vx = 0;
    s.vz = 0;
    s.playerYaw = pt.yaw;
    s.camYaw = pt.yaw;
    setCurrentZone(detectZone(pt.x, pt.y, pt.z));
    setHudPose({ x: pt.x, z: pt.z, yaw: pt.yaw, floor: pt.y >= Y_F2 - 0.5 ? 2 : 1 });
    if (s.cameraMode === "overview") setCameraMode("first");
    setShowTeleport(false);
  };

  const nativeFsRef = useRef(false);

  const getNativeFullscreenEl = (): Element | null => {
    const doc = document as Document & { webkitFullscreenElement?: Element | null };
    return doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
  };

  const toggleFullscreen = () => {
    const el = wrapperRef.current as (HTMLDivElement & { webkitRequestFullscreen?: () => Promise<void> | void }) | null;
    if (!el) return;

    if (isFullscreen) {
      const activeNative = getNativeFullscreenEl();
      if (activeNative) {
        const doc = document as Document & { webkitExitFullscreen?: () => Promise<void> | void };
        const exitFn = doc.exitFullscreen?.bind(doc) ?? doc.webkitExitFullscreen?.bind(doc);
        if (exitFn) {
          Promise.resolve(exitFn()).catch(() => {});
        }
      }
      nativeFsRef.current = false;
      setIsFullscreen(false);
      return;
    }

    // iOS Safari / WebKit trên iPhone không hỗ trợ requestFullscreen cho thẻ <div>;
    // thử API gốc trước, nếu không có hoặc bị từ chối thì bật toàn màn hình viewport (CSS fallback).
    const reqFn = el.requestFullscreen?.bind(el) ?? el.webkitRequestFullscreen?.bind(el);
    if (typeof reqFn === "function") {
      try {
        const ret = reqFn();
        if (ret && typeof (ret as Promise<void>).then === "function") {
          (ret as Promise<void>).then(
            () => {
              nativeFsRef.current = true;
              setIsFullscreen(true);
            },
            () => {
              nativeFsRef.current = false;
              setIsFullscreen(true);
            }
          );
          return;
        }
        nativeFsRef.current = !!getNativeFullscreenEl();
        setIsFullscreen(true);
        return;
      } catch {
        // Rơi xuống chế độ toàn màn hình CSS viewport bên dưới
      }
    }
    nativeFsRef.current = false;
    setIsFullscreen(true);
  };

  useEffect(() => {
    const onFs = () => {
      const fsEl = getNativeFullscreenEl();
      if (fsEl) {
        nativeFsRef.current = true;
        setIsFullscreen(true);
      } else if (nativeFsRef.current) {
        nativeFsRef.current = false;
        setIsFullscreen(false);
      }
    };
    document.addEventListener("fullscreenchange", onFs);
    document.addEventListener("webkitfullscreenchange", onFs);
    return () => {
      document.removeEventListener("fullscreenchange", onFs);
      document.removeEventListener("webkitfullscreenchange", onFs);
    };
  }, []);

  useEffect(() => {
    if (!isFullscreen) {
      setToolbarCollapsed(false);
      requestAnimationFrame(() => window.dispatchEvent(new Event("resize")));
      return;
    }
    if (window.innerWidth < 900 || window.innerHeight <= 500) {
      setToolbarCollapsed(true);
    }
    const html = document.documentElement;
    const body = document.body;
    const prevHtmlOverflow = html.style.overflow;
    const prevBodyOverflow = body.style.overflow;
    const prevBodyOverscroll = body.style.overscrollBehavior;
    html.style.overflow = "hidden";
    body.style.overflow = "hidden";
    body.style.overscrollBehavior = "none";

    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !nativeFsRef.current) {
        setIsFullscreen(false);
      }
    };
    window.addEventListener("keydown", onEsc);
    const rafId = requestAnimationFrame(() => window.dispatchEvent(new Event("resize")));

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", onEsc);
      html.style.overflow = prevHtmlOverflow;
      body.style.overflow = prevBodyOverflow;
      body.style.overscrollBehavior = prevBodyOverscroll;
    };
  }, [isFullscreen]);

  // Các hàm thao tác đồ nội thất cho Admin
  const updateSelectedItem = useCallback((updater: (cur: FurnitureItem) => FurnitureItem) => {
    const id = selectedIdRef.current;
    if (!id) return;
    setFurnitureItems((prev) => prev.map((it) => (it.id === id ? updater(it) : it)));
    setSaveState("idle");
  }, []);

  const deleteSelectedItem = useCallback(() => {
    const id = selectedIdRef.current;
    if (!id) return;
    setFurnitureItems((prev) => prev.filter((it) => it.id !== id));
    setSelectedId(null);
    setSaveState("idle");
  }, []);

  const addNewFurniture = useCallback((kind: FurnitureKind) => {
    const s = stateRef.current;
    const floor: 1 | 2 = s.cameraMode === "overview" ? (s.overviewLayer === "f1" ? 1 : 2) : s.py >= Y_F2 - 0.5 ? 2 : 1;
    // Đặt món mới phía trước vị trí đang đứng (kẹp trong phạm vi nhà)
    const rawX = s.cameraMode === "overview" ? sx(305) : s.px - Math.sin(s.camYaw) * 1.3;
    const rawZ = s.cameraMode === "overview" ? sz(135) : s.pz - Math.cos(s.camYaw) * 1.3;
    const x = Math.max(sx(170), Math.min(sx(444), Math.round(rawX * 20) / 20));
    const z = Math.max(sz(70), Math.min(sz(272), Math.round(rawZ * 20) / 20));
    const id = `${kind}-${Date.now().toString(36)}-${Math.floor(Math.random() * 1000)}`;
    const item: FurnitureItem = {
      id,
      kind,
      floor,
      x,
      z,
      rotY: 0,
      color: FURNITURE_CATALOG[kind].defaultColor,
    };
    setFurnitureItems((prev) => [...prev, item]);
    setSelectedId(id);
    setMobileEditExpanded(false);
    setSaveState("idle");
  }, []);

  const handleSaveLayout = async () => {
    if (!onSaveFurniture && !onSaveDogNames) return;
    setSaveState("saving");
    setSaveError(null);
    const cleanedNames = normalizeDogNames(dogNames);
    setDogNames(cleanedNames);
    try {
      if (onSaveFurniture) await onSaveFurniture(furnitureItems);
      if (onSaveDogNames) await onSaveDogNames(cleanedNames);
      setSaveState("saved");
      setTimeout(() => setSaveState((cur) => (cur === "saved" ? "idle" : cur)), 2600);
    } catch (e) {
      setSaveState("error");
      setSaveError(e instanceof Error ? e.message : "Không thể lưu bố cục.");
    }
  };

  const handleResetLayout = () => {
    setFurnitureItems(DEFAULT_FURNITURE.map((x) => ({ ...x })));
    setDogNames({ ...DEFAULT_DOG_NAMES });
    setSelectedId(null);
    setSaveState("idle");
  };

  // =========================================================================
  // KHỞI TẠO THREE.JS + PBR IBL + HẬU KỲ SSAO & BLOOM + RAYCASTER CHỈNH SỬA
  // =========================================================================
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    } catch {
      setWebglError("Trình duyệt hoặc thiết bị hiện tại chưa bật WebGL nên chưa thể hiển thị mô hình 3D.");
      return;
    }

    const isCoarseOrNarrow = window.innerWidth < 900 || (window.matchMedia?.("(pointer: coarse)").matches ?? false);
    const isMobile = isCoarseOrNarrow;
    const initW = container.clientWidth || 800;
    const initH = container.clientHeight || 500;
    const resolvePixelRatio = (q: "auto" | "low" | "high") =>
      q === "low" ? 1 : q === "high" ? Math.min(window.devicePixelRatio || 1, 2) : Math.min(window.devicePixelRatio || 1, isCoarseOrNarrow ? 1.5 : 2);
    renderer.setPixelRatio(resolvePixelRatio(graphicsQualityRef.current));
    renderer.setSize(initW, initH);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.55;

    const skyDome = createSkyDome();
    scene.add(skyDome.mesh);
    const dayFog = new THREE.Color("#dbeafe");
    const nightFog = new THREE.Color("#141e36");
    scene.fog = new THREE.FogExp2("#dbeafe", 0.0055);

    const clouds: THREE.Group[] = [];
    const cloudMat = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.72, depthWrite: false });
    for (let i = 0; i < 6; i++) {
      const cg = new THREE.Group();
      for (const [cx, cy, cz, r] of [
        [0, 0, 0, 2.2],
        [-1.8, -0.3, 0.4, 1.5],
        [1.9, -0.2, -0.3, 1.6],
      ]) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), cloudMat);
        puff.scale.set(1.6, 0.55, 1.2);
        puff.position.set(cx, cy, cz);
        cg.add(puff);
      }
      cg.position.set(-24 + i * 11, 24 + (i % 3) * 3, -18 + (i % 2) * 28);
      scene.add(cg);
      clouds.push(cg);
    }

    const camera = new THREE.PerspectiveCamera(64, initW / initH, 0.08, 175);

    const hemiLight = new THREE.HemisphereLight("#eef6ff", "#5c6f52", 0.62);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight("#fff2de", 1.5);
    sunLight.position.set(18, 25, 22);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048);
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 85;
    sunLight.shadow.camera.left = -26;
    sunLight.shadow.camera.right = 26;
    sunLight.shadow.camera.top = 26;
    sunLight.shadow.camera.bottom = -26;
    sunLight.shadow.bias = -0.0004;
    sunLight.shadow.normalBias = 0.03;
    scene.add(sunLight);

    const fillLight = new THREE.DirectionalLight("#bfdbfe", 0.38);
    fillLight.position.set(-16, 12, -14);
    scene.add(fillLight);

    const textures = createTourTextures(houseName);
    texturesRef.current = textures;
    updateWhiteboardTexture(textures.whiteboard, boardDataRef.current);
    updateQrBoardTexture(textures.qrBoard, boardDataRef.current);
    const arch = buildArchitecture(scene, textures);
    const ext = buildExterior(scene, arch.colliders, textures);
    ext.grottoGroup.visible = showGrottoRef.current;
    const inter = buildInterior(arch.floor1Group, arch.floor2Group, arch.colliders, textures);
    const galleryWall = createGalleryWall(arch.floor1Group, boardDataRef.current?.galleryPhotos);
    galleryWallRef.current = galleryWall;
    const seasonalHunt = createSeasonalHunt(scene, seasonIdRef.current, seasonKeyRef.current, huntFoundRef.current);
    seasonalHuntRef.current = seasonalHunt;
    const yardDogs = createYardDogs(scene, textures.contactShadow, dogNamesRef.current);
    yardDogsRef.current = yardDogs;
    const character = createCharacter();
    scene.add(character.root);

    // Nhóm nội thất động cho T1 và T2 (rebuild tức thì khi Admin sửa)
    const f1DynContainer = new THREE.Group();
    const f2DynContainer = new THREE.Group();
    arch.floor1Group.add(f1DynContainer);
    arch.floor2Group.add(f2DynContainer);

    // Khung highlight món đồ đang chọn khi Admin chỉnh sửa
    const selectionRing = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.56, 32),
      new THREE.MeshBasicMaterial({ color: "#38bdf8", side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    selectionRing.rotation.x = -Math.PI / 2;
    selectionRing.visible = false;
    scene.add(selectionRing);

    const selectionBox = new THREE.BoxHelper(new THREE.Object3D(), 0x38bdf8);
    selectionBox.visible = false;
    scene.add(selectionBox);

    let allColliders: ColliderBox[] = [...arch.colliders, ...(showGrottoRef.current ? [ext.grottoCollider] : [])];
    let dynamicFanBlades: THREE.Object3D[] = [];
    let itemGroupMap = new Map<string, THREE.Group>();

    const rebuildFurniture = (items: FurnitureItem[]) => {
      disposeMeshesOnly(f1DynContainer);
      disposeMeshesOnly(f2DynContainer);
      const r1 = buildMovableFurnitureGroup(items, 1, textures);
      const r2 = buildMovableFurnitureGroup(items, 2, textures);
      f1DynContainer.add(r1.group);
      f2DynContainer.add(r2.group);
      allColliders = [
        ...arch.colliders,
        ...(showGrottoRef.current ? [ext.grottoCollider] : []),
        ...r1.colliders,
        ...r2.colliders,
      ];
      dynamicFanBlades = [...r1.fanBlades, ...r2.fanBlades];
      itemGroupMap = new Map<string, THREE.Group>([...r1.itemGroups, ...r2.itemGroups]);
    };
    rebuildFurnitureRef.current = rebuildFurniture;
    syncGrottoRef.current = (visible: boolean) => {
      ext.grottoGroup.visible = visible;
      rebuildFurniture(furnitureRef.current);
    };
    barkDogRef.current = (id: "binh" | "long") => {
      const found = yardDogs.find((d) => d.id === id);
      if (found) {
        const s = stateRef.current;
        triggerDogBark(found, soundEnabledRef.current, [s.px, s.pz]);
      }
    };
    interactDogRef.current = (id: "binh" | "long", kind: "pet" | "treat") => {
      const found = yardDogs.find((d) => d.id === id);
      if (found) {
        const s = stateRef.current;
        interactWithDog(found, kind, soundEnabledRef.current, [s.px, s.pz]);
      }
    };
    rebuildFurniture(furnitureRef.current);

    const allLights = [...arch.nightLights, ...ext.nightLights, ...inter.nightLights];
    const allBulbs = [...arch.emissiveBulbs, ...ext.emissiveBulbs, ...inter.emissiveBulbs];

    const composer = new EffectComposer(renderer);
    const renderPass = new RenderPass(scene, camera);
    composer.addPass(renderPass);

    let ssaoPass: SSAOPass | null = null;
    if (!isCoarseOrNarrow || graphicsQualityRef.current === "high") {
      ssaoPass = new SSAOPass(scene, camera, initW, initH);
      ssaoPass.kernelRadius = 0.45;
      ssaoPass.minDistance = 0.002;
      ssaoPass.maxDistance = 0.12;
      ssaoPass.enabled = graphicsQualityRef.current === "high" || (!isCoarseOrNarrow && graphicsQualityRef.current === "auto");
      composer.addPass(ssaoPass);
    }

    const bloomPass = new UnrealBloomPass(new THREE.Vector2(initW, initH), 0.16, 0.42, 0.88);
    bloomPass.enabled = graphicsQualityRef.current !== "low";
    composer.addPass(bloomPass);
    composer.addPass(new OutputPass());

    applyQualityRef.current = (q: "auto" | "low" | "high") => {
      renderer.setPixelRatio(resolvePixelRatio(q));
      if (q === "high" && !ssaoPass) {
        ssaoPass = new SSAOPass(scene, camera, container.clientWidth || 800, container.clientHeight || 500);
        ssaoPass.kernelRadius = 0.45;
        ssaoPass.minDistance = 0.002;
        ssaoPass.maxDistance = 0.12;
        composer.insertPass(ssaoPass, 1);
      }
      if (ssaoPass) ssaoPass.enabled = q === "high" || (!isCoarseOrNarrow && q === "auto");
      bloomPass.enabled = q !== "low";
      syncSize();
    };

    const syncSize = () => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      composer.setSize(w, h);
      if (ssaoPass) ssaoPass.setSize(w, h);
      bloomPass.resolution.set(w, h);
    };
    const ro = new ResizeObserver(syncSize);
    ro.observe(container);
    window.addEventListener("resize", syncSize);
    window.addEventListener("orientationchange", syncSize);
    window.visualViewport?.addEventListener("resize", syncSize);

    const keys = new Set<string>();
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -Y_F1);
    const hitPoint = new THREE.Vector3();

    let draggingLook = false;
    let draggingItemId: string | null = null;
    let dragOffsetX = 0;
    let dragOffsetZ = 0;
    let dragMovedDist = 0;
    let downX = 0;
    let downY = 0;
    let lastX = 0;
    let lastY = 0;
    let lookTouchId: number | null = null;
    const activeTouches = new Map<number, { x: number; y: number; ts: number }>();
    let prevPinchDist: number | null = null;
    let pinchStartDist: number | null = null;
    let pinchActive = false;

    const pruneStaleTouches = () => {
      const now = performance.now();
      for (const [id, t] of activeTouches) {
        if (now - t.ts > 6000) activeTouches.delete(id);
      }
    };

    const getPinchDist = (): number | null => {
      if (activeTouches.size < 2) return null;
      const pts = Array.from(activeTouches.values());
      return Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    };

    const resetAllTouches = () => {
      activeTouches.clear();
      lookTouchId = null;
      prevPinchDist = null;
      pinchStartDist = null;
      pinchActive = false;
      draggingLook = false;
      draggingItemId = null;
    };

    const raycastFurniture = (clientX: number, clientY: number): { id: string; point: THREE.Vector3 } | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const targets: THREE.Object3D[] = [f1DynContainer];
      if (arch.floor2Group.visible) targets.push(f2DynContainer);
      const hits = raycaster.intersectObjects(targets, true);
      for (const h of hits) {
        const fid = h.object.userData?.furnitureId;
        if (typeof fid === "string") return { id: fid, point: h.point };
      }
      return null;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const k = e.key.toLowerCase();
      keys.add(k);
      if (k === "escape") {
        setWhiteboardModalOpen(false);
        setRoomCardCode(null);
        if (guidedRef.current.active) stopGuidedTour();
        return;
      }
      if (guidedRef.current.active && ["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) {
        stopGuidedTour();
      }
      if (k === "1") {
        if (guidedRef.current.active) stopGuidedTour();
        setCameraMode("first");
      } else if (k === "2") {
        if (guidedRef.current.active) stopGuidedTour();
        setCameraMode("third");
      } else if (k === "3") {
        if (guidedRef.current.active) stopGuidedTour();
        setCameraMode("overview");
      } else if (k === "n") setLighting((m) => (m === "day" ? "night" : "day"));
      else if (k === "m") setShowMinimap((v) => !v);
      else if (k === "=" || k === "+") adjustZoom(1);
      else if (k === "-" || k === "_") adjustZoom(-1);
      else if (k === "0") resetZoom();
      else if ((k === "delete" || k === "backspace") && editModeRef.current && selectedIdRef.current) {
        e.preventDefault();
        const delId = selectedIdRef.current;
        setFurnitureItems((prev) => prev.filter((it) => it.id !== delId));
        setSelectedId(null);
        setSaveState("idle");
      }
    };
    const onKeyUp = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());

    const canvas = renderer.domElement;
    const tryStartItemDrag = (e: PointerEvent): boolean => {
      if (!editModeRef.current) return false;
      const hit = raycastFurniture(e.clientX, e.clientY);
      if (!hit || hit.id !== selectedIdRef.current) return false;
      const item = furnitureRef.current.find((x) => x.id === hit.id);
      if (!item) return false;
      draggingItemId = hit.id;
      floorPlane.constant = -(item.floor === 2 ? Y_F2 : Y_F1);
      const rect = canvas.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      if (raycaster.ray.intersectPlane(floorPlane, hitPoint)) {
        dragOffsetX = item.x - hitPoint.x;
        dragOffsetZ = item.z - hitPoint.z;
      } else {
        dragOffsetX = 0;
        dragOffsetZ = 0;
      }
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // Bỏ qua nếu trình duyệt không hỗ trợ capture cho touch
      }
      return true;
    };

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
      dragMovedDist = 0;

      if (e.pointerType === "touch") {
        pruneStaleTouches();
        activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY, ts: performance.now() });
        if (activeTouches.size >= 2) {
          draggingItemId = null;
          draggingLook = false;
          lookTouchId = null;
          pinchStartDist = getPinchDist();
          prevPinchDist = pinchStartDist;
          pinchActive = false;
          return;
        }
        if (tryStartItemDrag(e)) return;
        if (lookTouchId === null) {
          lookTouchId = e.pointerId;
          lastX = e.clientX;
          lastY = e.clientY;
        }
        return;
      }

      if (tryStartItemDrag(e)) return;

      draggingLook = true;
      lastX = e.clientX;
      lastY = e.clientY;
      canvas.setPointerCapture(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      dragMovedDist = Math.max(dragMovedDist, Math.hypot(e.clientX - downX, e.clientY - downY));

      if (e.pointerType === "touch") {
        // Bỏ qua cảm ứng bắt đầu bên ngoài canvas (như joystick hoặc nút bấm)
        if (!activeTouches.has(e.pointerId)) return;
        activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY, ts: performance.now() });
        if (activeTouches.size >= 2) {
          const curDist = getPinchDist();
          if (curDist !== null && pinchStartDist !== null) {
            if (!pinchActive && Math.abs(curDist - pinchStartDist) >= 18) {
              pinchActive = true;
              prevPinchDist = curDist;
            } else if (pinchActive && prevPinchDist !== null) {
              const delta = Math.max(-28, Math.min(28, curDist - prevPinchDist));
              const s = stateRef.current;
              if (s.cameraMode === "overview") {
                s.targetOvDist = Math.max(5.5, Math.min(46, s.targetOvDist - delta * 0.032));
              } else if (s.cameraMode === "third") {
                s.targetThirdDist = Math.max(1.2, Math.min(8.5, s.targetThirdDist - delta * 0.008));
              } else {
                s.targetFirstFov = Math.max(32, Math.min(82, s.targetFirstFov - delta * 0.055));
              }
              prevPinchDist = curDist;
            }
          }
          return;
        }
      }

      if (draggingItemId) {
        const item = furnitureRef.current.find((x) => x.id === draggingItemId);
        const grp = itemGroupMap.get(draggingItemId);
        if (item && grp) {
          const rect = canvas.getBoundingClientRect();
          pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
          pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
          raycaster.setFromCamera(pointerNdc, camera);
          if (raycaster.ray.intersectPlane(floorPlane, hitPoint)) {
            const nx = Math.max(sx(169), Math.min(sx(445), Math.round((hitPoint.x + dragOffsetX) * 20) / 20));
            const nz = Math.max(sz(69), Math.min(sz(276), Math.round((hitPoint.z + dragOffsetZ) * 20) / 20));
            grp.position.x = nx;
            grp.position.z = nz;
          }
        }
        return;
      }

      if (e.pointerType === "touch") {
        if (e.pointerId !== lookTouchId) return;
      } else if (!draggingLook) {
        return;
      }
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      const s = stateRef.current;
      if (s.cameraMode === "overview") {
        s.ovYaw -= dx * 0.0065;
        s.ovPitch = Math.max(0.22, Math.min(1.38, s.ovPitch + dy * 0.0055));
      } else {
        s.camYaw -= dx * 0.0055;
        s.camPitch = Math.max(-0.62, Math.min(0.85, s.camPitch + dy * 0.0045));
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (e.pointerType === "touch") {
        const hadTouch = activeTouches.delete(e.pointerId);
        if (activeTouches.size < 2) {
          prevPinchDist = null;
          pinchStartDist = null;
          pinchActive = false;
        }
        if (e.pointerId === lookTouchId) lookTouchId = null;
        if (activeTouches.size === 1 && lookTouchId === null) {
          const [remId, remPt] = Array.from(activeTouches.entries())[0];
          lookTouchId = remId;
          lastX = remPt.x;
          lastY = remPt.y;
          return;
        }
        if (!hadTouch) return;
      }

      if (draggingItemId) {
        const finishedId = draggingItemId;
        const grp = itemGroupMap.get(finishedId);
        draggingItemId = null;
        if (grp && dragMovedDist > 4) {
          const finalX = Number(grp.position.x.toFixed(3));
          const finalZ = Number(grp.position.z.toFixed(3));
          setFurnitureItems((prev) => prev.map((it) => (it.id === finishedId ? { ...it, x: finalX, z: finalZ } : it)));
          setSaveState("idle");
        }
        return;
      }

      draggingLook = false;
      const tapThreshold = e.pointerType === "touch" ? 10 : 6;
      if (dragMovedDist < tapThreshold) {
        if (editModeRef.current) {
          const hit = raycastFurniture(e.clientX, e.clientY);
          setSelectedId(hit ? hit.id : null);
        } else {
          const rect = canvas.getBoundingClientRect();
          pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
          pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
          raycaster.setFromCamera(pointerNdc, camera);

          // Bấm vào Bảng mã QR hoặc Bảng Khoảnh Khắc ở Sảnh chung T1
          const boardHits = raycaster.intersectObjects([inter.qrBoardGroup, galleryWall.group], true);
          const boardKind = boardHits[0]?.object?.userData?.interactiveBoard;
          if (boardKind === "qr") {
            setShowQrModal(true);
            return;
          }
          if (boardKind === "gallery") {
            setGalleryModalOpen(true);
            return;
          }

          // Bấm vào vật phẩm săn theo mùa
          const huntHits = raycaster.intersectObject(seasonalHunt.root, true);
          const huntCode = huntHits[0]?.object?.userData?.huntCode as string | undefined;
          if (huntCode) {
            claimHuntRef.current?.(huntCode);
            return;
          }

          // Bấm vào chú chó a Long / a Bính trên sân để vuốt ve & sủa chào
          const dogHits = raycaster.intersectObjects(
            yardDogs.map((d) => d.root),
            true
          );
          const dogId = dogHits[0]?.object?.userData?.dogId as "binh" | "long" | undefined;
          if (dogId) {
            const found = yardDogs.find((d) => d.id === dogId);
            if (found) {
              const s = stateRef.current;
              interactWithDog(found, "pet", soundEnabledRef.current, [s.px, s.pz]);
              return;
            }
          }

          // Bấm vào giường ngủ trong 3D -> hiển thị thẻ danh sách anh em đang ở phòng đó
          const bedHit = raycastFurniture(e.clientX, e.clientY);
          if (bedHit) {
            const item = furnitureRef.current.find((x) => x.id === bedHit.id);
            if (item && (item.kind === "bed" || item.kind === "bunk_bed")) {
              const rc = getRoomIdAtPoint(item.x, item.z, item.floor);
              if (rc) setRoomCardCode(rc);
            }
          }
        }
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const s = stateRef.current;
      if (s.cameraMode === "overview") {
        s.targetOvDist = Math.max(5.5, Math.min(46, s.targetOvDist + e.deltaY * 0.018));
      } else if (s.cameraMode === "third") {
        s.targetThirdDist = Math.max(1.2, Math.min(8.5, s.targetThirdDist + e.deltaY * 0.004));
      } else {
        s.targetFirstFov = Math.max(32, Math.min(82, s.targetFirstFov + e.deltaY * 0.032));
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden) resetAllTouches();
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    window.addEventListener("blur", resetAllTouches);
    document.addEventListener("visibilitychange", onVisibilityChange);
    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("wheel", onWheel, { passive: false });

    let raf = 0;
    let prevTime = performance.now();
    let hudTimer = 0;
    let nightBlend = initialMode === "night" ? 1 : 0;

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - prevTime) / 1000);
      prevTime = now;
      const s = stateRef.current;

      let moveF = 0;
      let moveR = 0;
      if (keys.has("w") || keys.has("arrowup")) moveF += 1;
      if (keys.has("s") || keys.has("arrowdown")) moveF -= 1;
      if (keys.has("d") || keys.has("arrowright")) moveR += 1;
      if (keys.has("a") || keys.has("arrowleft")) moveR -= 1;
      moveR += s.joyX;
      moveF -= s.joyY;

      const mag = Math.hypot(moveF, moveR);
      let targetVx = 0;
      let targetVz = 0;
      if (mag > 0.05 && s.cameraMode !== "overview") {
        const nf = moveF / Math.max(1, mag);
        const nr = moveR / Math.max(1, mag);
        const baseSpeed = keys.has("shift") ? 5.2 : 3.35;
        const speedMag = baseSpeed * Math.min(1, mag);
        const sinY = Math.sin(s.camYaw);
        const cosY = Math.cos(s.camYaw);
        targetVx = (-sinY * nf + cosY * nr) * speedMag;
        targetVz = (-cosY * nf - sinY * nr) * speedMag;
      }

      const damp = Math.min(1, dt * 13);
      s.vx += (targetVx - s.vx) * damp;
      s.vz += (targetVz - s.vz) * damp;

      const speed = Math.hypot(s.vx, s.vz);
      if (speed > 0.03) {
        const nextX = s.px + s.vx * dt;
        const hX = resolveHeightAt(nextX, s.pz, s.py);
        if (!hitsCollider(nextX, hX, s.pz, 0.25, allColliders)) s.px = nextX;
        else s.vx = 0;

        const nextZ = s.pz + s.vz * dt;
        const hZ = resolveHeightAt(s.px, nextZ, s.py);
        if (!hitsCollider(s.px, hZ, nextZ, 0.25, allColliders)) s.pz = nextZ;
        else s.vz = 0;

        s.py = resolveHeightAt(s.px, s.pz, s.py);
        s.bobPhase += dt * Math.min(11, 5 + speed * 1.8);

        if (targetVx !== 0 || targetVz !== 0) {
          const targetYaw = Math.atan2(-s.vx, -s.vz);
          let diff = targetYaw - s.playerYaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          s.playerYaw += diff * Math.min(1, dt * 12);
        }
      } else {
        s.bobPhase = 0;
      }

      character.root.position.set(s.px, s.py, s.pz);
      character.root.rotation.y = s.playerYaw;
      character.root.visible = !guidedRef.current.active && s.cameraMode !== "first";
      updateCharacterAnimation(character, speed, dt);

      // Tính vị trí tham chiếu mở cửa / cổng (lấy camera khi đang Guided Tour để cửa tự mở đón góc quay)
      let actorX = s.px;
      let actorY = s.py;
      let actorZ = s.pz;

      const gState = guidedRef.current;
      const gStops = guidedStopsRef.current;
      let guidedCamPos: THREE.Vector3 | null = null;
      let guidedLookAt: THREE.Vector3 | null = null;
      let guidedActiveStop: GuidedTourStop | null = null;

      if (gState.active && gStops.length > 0) {
        const idx = Math.min(gState.stopIdx, gStops.length - 1);
        const curStop = gStops[idx];
        guidedActiveStop = curStop;
        if (!gState.paused) {
          gState.elapsed += dt;
          if (gState.elapsed >= curStop.durationSec) {
            if (idx < gStops.length - 1) {
              gState.fromPos = [...curStop.pos];
              gState.fromLook = [...curStop.lookAt];
              gState.stopIdx = idx + 1;
              gState.elapsed = 0;
              setGuidedIdx(gState.stopIdx);
            } else {
              gState.paused = true;
              setGuidedPaused(true);
            }
          }
        }

        const activeStop = gStops[Math.min(gState.stopIdx, gStops.length - 1)];
        guidedActiveStop = activeStop;
        const transDur = Math.min(2.2, activeStop.durationSec * 0.45);
        const t = easeInOutCubic(Math.min(1, gState.elapsed / Math.max(0.2, transDur)));
        const swayT = gState.elapsed * 0.45;
        const swayX = activeStop.overviewLayer ? Math.sin(swayT) * 1.4 : Math.sin(swayT) * 0.35;
        const swayY = activeStop.overviewLayer ? 0 : Math.cos(swayT * 0.8) * 0.08;

        const portraitFactor = camera.aspect < 1 && (activeStop.portraitPullback ?? 1) > 1
          ? Math.min(activeStop.portraitPullback ?? 1, 1 / Math.max(camera.aspect, 0.7))
          : 1;
        const targetPosX = activeStop.lookAt[0] + (activeStop.pos[0] + swayX - activeStop.lookAt[0]) * portraitFactor;
        const targetPosY = activeStop.lookAt[1] + (activeStop.pos[1] + swayY - activeStop.lookAt[1]) * portraitFactor;
        const targetPosZ = activeStop.lookAt[2] + (activeStop.pos[2] - activeStop.lookAt[2]) * portraitFactor;

        guidedCamPos = new THREE.Vector3(
          gState.fromPos[0] + (targetPosX - gState.fromPos[0]) * t,
          gState.fromPos[1] + (targetPosY - gState.fromPos[1]) * t,
          gState.fromPos[2] + (targetPosZ - gState.fromPos[2]) * t
        );
        guidedLookAt = new THREE.Vector3(
          gState.fromLook[0] + (activeStop.lookAt[0] - gState.fromLook[0]) * t,
          gState.fromLook[1] + (activeStop.lookAt[1] - gState.fromLook[1]) * t,
          gState.fromLook[2] + (activeStop.lookAt[2] - gState.fromLook[2]) * t
        );

        actorX = guidedCamPos.x;
        actorY = guidedCamPos.y - 1.5;
        actorZ = guidedCamPos.z;
      }

      for (const door of arch.doors) {
        const dDist = Math.hypot(actorX - door.worldPos.x, actorZ - door.worldPos.z);
        const sameFloor = Math.abs(actorY + 1 - door.worldPos.y) < 1.85;
        const target = dDist < 2.6 && sameFloor ? door.openAngle : door.closedAngle;
        door.currentAngle += (target - door.currentAngle) * Math.min(1, dt * 8);
        door.pivot.rotation.y = door.currentAngle;
      }

      for (const gate of arch.slidingGates) {
        const gDist = Math.hypot(actorX - gate.worldPos.x, actorZ - gate.worldPos.z);
        const targetX = gDist < 4.2 ? gate.openX : gate.closedX;
        gate.currentX += (targetX - gate.currentX) * Math.min(1, dt * 5);
        gate.group.position.x = gate.currentX;
      }

      for (const blade of dynamicFanBlades) blade.rotation.z += dt * 11;
      updateYardDogs(yardDogs, dt, actorX, actorZ, resolveHeightAt, soundEnabledRef.current);
      updateSeasonalHunt(seasonalHunt, now * 0.001);
      for (const cl of clouds) {
        cl.position.x += dt * 0.25;
        if (cl.position.x > 42) cl.position.x = -42;
      }

      if (guidedActiveStop?.overviewLayer) {
        arch.roofGroup.visible = guidedActiveStop.overviewLayer === "all";
        arch.floor2Group.visible = guidedActiveStop.overviewLayer !== "f1";
      } else if (s.cameraMode === "overview" && !gState.active) {
        arch.roofGroup.visible = s.overviewLayer === "all";
        arch.floor2Group.visible = s.overviewLayer !== "f1";
      } else {
        arch.roofGroup.visible = true;
        arch.floor2Group.visible = true;
      }

      // Highlight món đồ đang chọn trong Edit Mode
      const selId = editModeRef.current ? selectedIdRef.current : null;
      const selGrp = selId ? itemGroupMap.get(selId) : undefined;
      if (selGrp && (arch.floor2Group.visible || f1DynContainer.children.includes(selGrp.parent!))) {
        selectionRing.visible = true;
        selectionRing.position.set(selGrp.position.x, selGrp.position.y + 0.03, selGrp.position.z);
        selectionRing.rotation.z += dt * 1.5;
        selectionBox.setFromObject(selGrp);
        selectionBox.visible = true;
      } else {
        selectionRing.visible = false;
        selectionBox.visible = false;
      }

      const targetNight = s.lighting === "night" ? 1 : 0;
      nightBlend += (targetNight - nightBlend) * Math.min(1, dt * 5);
      skyDome.uniforms.uNight.value = nightBlend;
      skyDome.mesh.position.set(s.px, 0, s.pz);
      cloudMat.opacity = Math.max(0.06, 0.72 * (1 - nightBlend * 0.85));

      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(dayFog).lerp(nightFog, nightBlend);
        scene.fog.density = 0.0055 + nightBlend * 0.0055;
      }
      scene.environmentIntensity = 0.55 - nightBlend * 0.4;
      hemiLight.intensity = 0.62 - nightBlend * 0.46;
      sunLight.intensity = 1.5 - nightBlend * 1.35;
      fillLight.intensity = 0.38 - nightBlend * 0.3;
      bloomPass.strength = 0.14 + nightBlend * 0.26;
      for (const l of allLights) l.intensity = 0.45 + nightBlend * 2.15;
      for (const gl of ext.grottoLights) gl.intensity = showGrottoRef.current ? 0.45 + nightBlend * 2.15 : 0;
      for (const b of allBulbs) b.emissiveIntensity = 0.25 + nightBlend * 1.15;

      const zoomDamp = Math.min(1, dt * 10);
      s.firstFov += (s.targetFirstFov - s.firstFov) * zoomDamp;
      s.thirdDist += (s.targetThirdDist - s.thirdDist) * zoomDamp;
      s.ovDist += (s.targetOvDist - s.ovDist) * zoomDamp;
      const baseFov = gState.active ? 58 : s.cameraMode === "first" ? s.firstFov : 64;
      const desiredFov = computeEffectiveFov(baseFov, camera.aspect);
      if (Math.abs(camera.fov - desiredFov) > 0.05) {
        camera.fov = desiredFov;
        camera.updateProjectionMatrix();
      }

      if (guidedCamPos && guidedLookAt) {
        camera.position.copy(guidedCamPos);
        camera.lookAt(guidedLookAt);
      } else if (s.cameraMode === "first") {
        const bob = speed > 0.2 ? Math.sin(s.bobPhase * 2) * 0.02 : 0;
        const eyeY = s.py + 1.58 + bob;
        camera.position.set(s.px, eyeY, s.pz);
        camera.lookAt(
          s.px - Math.sin(s.camYaw) * Math.cos(s.camPitch) * 3,
          eyeY - Math.sin(s.camPitch) * 3,
          s.pz - Math.cos(s.camYaw) * Math.cos(s.camPitch) * 3
        );
      } else if (s.cameraMode === "third") {
        const target = new THREE.Vector3(s.px, s.py + 1.38, s.pz);
        const dirX = Math.sin(s.camYaw) * Math.cos(s.camPitch);
        const dirY = Math.sin(s.camPitch);
        const dirZ = Math.cos(s.camYaw) * Math.cos(s.camPitch);
        let safeDist = s.thirdDist;
        for (let step = 0.4; step <= s.thirdDist; step += 0.22) {
          const cx = target.x + dirX * step;
          const cy = Math.max(0.25, target.y + dirY * step);
          const cz = target.z + dirZ * step;
          if (allColliders.some((c) => cx > c.minX && cx < c.maxX && cz > c.minZ && cz < c.maxZ && cy > c.minY && cy < c.maxY)) {
            safeDist = Math.max(0.45, step - 0.22);
            break;
          }
        }
        camera.position.set(target.x + dirX * safeDist, Math.max(0.35, target.y + dirY * safeDist), target.z + dirZ * safeDist);
        camera.lookAt(target);
      } else {
        const ovPortraitPullback = camera.aspect < 1 ? Math.min(1.42, 1 / Math.max(camera.aspect, 0.7)) : 1;
        const effDist = s.ovDist * ovPortraitPullback;
        const cx = Math.sin(s.ovYaw) * Math.cos(s.ovPitch) * effDist;
        const cy = 1.6 + Math.sin(s.ovPitch) * effDist;
        const cz = Math.cos(s.ovYaw) * Math.cos(s.ovPitch) * effDist;
        camera.position.set(cx, cy, cz);
        camera.lookAt(0, 1.5, 0);
      }

      composer.render();

      hudTimer += dt;
      if (hudTimer >= 0.1) {
        hudTimer = 0;
        const z = detectZone(actorX, Math.max(0, actorY), actorZ);
        setCurrentZone((prev) => (prev.id === z.id ? prev : z));
        setHudPose({ x: s.px, z: s.pz, yaw: s.camYaw, floor: s.py >= Y_F2 - 0.5 ? 2 : 1 });

        if (!editModeRef.current && !guidedRef.current.active && s.cameraMode !== "overview") {
          const hs = findNearestHotspot(s.px, s.py, s.pz, showGrottoRef.current, !!boardDataRef.current?.isAuthenticatedData);
          setNearbyHotspot((prev) => (prev?.id === hs?.id ? prev : hs));

          let closestDog: "binh" | "long" | null = null;
          let closestDogDist = 3.2;
          for (const d of yardDogs) {
            const dist = Math.hypot(s.px - d.x, s.pz - d.z);
            if (s.py < 0.8 && dist < closestDogDist) {
              closestDogDist = dist;
              closestDog = d.id;
            }
          }
          setNearbyDogId((prev) => (prev === closestDog ? prev : closestDog));

          // Tự động thu thập vật phẩm mùa khi người chơi đi lại gần
          for (const spot of HUNT_SPOTS) {
            if (huntFoundRef.current.includes(spot.code)) continue;
            const dXZ = Math.hypot(s.px - spot.x, s.pz - spot.z);
            const dY = Math.abs(s.py - (spot.y - 0.95));
            if (dXZ < 1.3 && dY < 1.4) {
              claimHuntRef.current?.(spot.code);
              break;
            }
          }
        } else {
          setNearbyHotspot((prev) => (prev ? null : prev));
          setNearbyDogId((prev) => (prev ? null : prev));
        }
      }
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("resize", syncSize);
      window.removeEventListener("orientationchange", syncSize);
      window.visualViewport?.removeEventListener("resize", syncSize);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      window.removeEventListener("blur", resetAllTouches);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("wheel", onWheel);
      if (ssaoPass) ssaoPass.dispose();
      bloomPass.dispose();
      composer.dispose();
      envRT.dispose();
      roomEnv.dispose();
      pmremGenerator.dispose();
      for (const t of textures.all) t.dispose();
      texturesRef.current = null;
      yardDogsRef.current = [];
      disposeYardDogs(yardDogs);
      disposeSeasonalHunt(seasonalHunt);
      seasonalHuntRef.current = null;
      galleryWall.dispose();
      galleryWallRef.current = null;
      applyQualityRef.current = null;
      interactDogRef.current = null;
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      renderer.dispose();
      syncGrottoRef.current = null;
      barkDogRef.current = null;
      rebuildFurnitureRef.current = null;
    };
  }, [houseName, initialMode]);

  const joyRef = useRef<HTMLDivElement>(null);
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });
  const handleJoyMove = (clientX: number, clientY: number) => {
    const el = joyRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.38;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setJoyKnob({ x: dx, y: dy });
    stateRef.current.joyX = dx / maxR;
    stateRef.current.joyY = dy / maxR;
  };
  const resetJoy = () => {
    setJoyKnob({ x: 0, y: 0 });
    stateRef.current.joyX = 0;
    stateRef.current.joyY = 0;
  };

  const groupedTeleports = useMemo(() => {
    const groups: Record<TeleportPoint["group"], TeleportPoint[]> = { "Khuôn viên": [], "Tầng 1": [], "Tầng 2": [] };
    for (const pt of TELEPORT_POINTS) groups[pt.group].push(pt);
    return groups;
  }, []);

  const selectedItem = useMemo(() => furnitureItems.find((it) => it.id === selectedId) ?? null, [furnitureItems, selectedId]);
  const activeRoomInfo = useMemo(() => roomMap.get(currentZone.id) ?? null, [roomMap, currentZone.id]);
  const selectedRoomInfo = useMemo(() => (roomCardCode ? roomMap.get(normalizeRoomCode(roomCardCode)) ?? null : null), [roomMap, roomCardCode]);

  const handleOpenHotspot = (hs: TourHotspot) => {
    if (hs.kind === "whiteboard") {
      setWhiteboardModalOpen(true);
    } else if (hs.kind === "qr") {
      setShowQrModal(true);
    }
  };

  if (webglError) {
    return (
      <div className={cn("rounded-3xl bg-[#0f172a] border border-white/20 p-8 text-center flex flex-col items-center justify-center gap-3 text-[#f8fafc]", className)}>
        <Compass className="w-10 h-10 text-[#c4b5fd]" />
        <h3 className="font-bold">Không thể khởi tạo khung cảnh 3D</h3>
        <p className="text-xs text-[#cbd5e1] max-w-md">{webglError}</p>
      </div>
    );
  }

  return (
    <div
      ref={wrapperRef}
      className={cn(
        "overflow-hidden bg-[#0f172a] shadow-xl select-none",
        isFullscreen
          ? "fixed inset-0 z-[999] w-[100vw] h-[100dvh] rounded-none border-0"
          : cn("relative w-full rounded-3xl border border-white/20", className)
      )}
    >
      <div ref={mountRef} className="w-full h-full touch-none cursor-grab active:cursor-grabbing" />

      {/* THANH CÔNG CỤ TRÊN CÙNG — MÀU HEX TƯỜNG MINH ĐẢM BẢO TƯƠNG PHẢN CAO TRÊN MỌI THEME */}
      <div
        className={cn(
          "absolute left-3 right-3 z-20 flex flex-col gap-2 pointer-events-none",
          isFullscreen ? "top-[max(0.75rem,env(safe-area-inset-top))]" : "top-3"
        )}
      >
        <div className="flex items-start justify-between gap-2">
          {/* CỘT GÓC TRÊN BÊN TRÁI: NHÃN KHU VỰC + SƠ ĐỒ NHỎ + CHIP PHÒNG */}
          <div className="flex flex-col items-start gap-1.5 min-w-0">
            <div className="pointer-events-auto flex items-center gap-2 bg-[#0f172a]/85 backdrop-blur-md px-2.5 py-1.5 sm:px-3 sm:py-1.5 rounded-2xl border border-white/20 shadow-xl max-w-[60vw] sm:max-w-xs">
              <span className="w-2 h-2 rounded-full bg-[#34d399] animate-pulse shrink-0" />
              <div className="leading-tight min-w-0">
                <div className="text-[11px] sm:text-xs font-extrabold text-[#f8fafc] flex items-center gap-1.5 truncate">
                  <span className="truncate">{currentZone.name}</span>
                  <span className="hidden sm:inline px-1.5 py-0.5 rounded-md bg-[#7c3aed]/40 border border-[#a78bfa]/40 text-[#ede9fe] text-[9px] font-bold shrink-0">
                    {currentZone.tag}
                  </span>
                </div>
              </div>
            </div>

            {showMinimap && !guidedActive && !(editMode && isTrueDesktop) && (
              <div className="pointer-events-auto">
                <Minimap2D
                  playerX={hudPose.x}
                  playerZ={hudPose.z}
                  playerYaw={hudPose.yaw}
                  floor={hudPose.floor}
                  showGrotto={showGrotto}
                  compact={isLandscapePhone || viewport.w < 420}
                  onClose={() => setShowMinimap(false)}
                  onTeleport={teleportTo}
                />
              </div>
            )}

            {!editMode && !guidedActive && activeRoomInfo && !isTrueDesktop && (
              <button
                type="button"
                onClick={() => setRoomCardCode(activeRoomInfo.roomCode)}
                className="pointer-events-auto inline-flex items-center gap-1 px-2 py-1 rounded-xl bg-[#0f172a]/85 backdrop-blur-md border border-[#34d399]/40 text-[#a7f3d0] text-[10px] font-bold shadow-lg"
              >
                <Users className="w-3 h-3" />
                <span>
                  {activeRoomInfo.roomCode}: {activeRoomInfo.members.length}/{activeRoomInfo.capacity}
                </span>
              </button>
            )}
          </div>

          {toolbarCollapsed ? (
            <div className="pointer-events-auto flex items-center gap-1 bg-[#0f172a]/85 backdrop-blur-md p-1 rounded-2xl border border-white/20 shadow-xl shrink-0">
              <button
                type="button"
                onClick={() => setToolbarCollapsed(false)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-bold text-[#e2e8f0] hover:bg-white/10 transition"
                title="Mở thanh công cụ"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#a78bfa]" />
                <span>Công cụ</span>
              </button>
              <button
                type="button"
                onClick={toggleFullscreen}
                className="p-1.5 rounded-xl text-[#e2e8f0] hover:bg-white/10 transition"
                title={isFullscreen ? "Thu nhỏ" : "Toàn màn hình"}
              >
                {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              </button>
            </div>
          ) : (
            <div
              className={cn(
                "pointer-events-auto flex items-center gap-1 bg-[#0f172a]/85 backdrop-blur-md p-1.5 rounded-2xl border border-white/20 shadow-xl",
                isCompactViewport
                  ? "flex-nowrap overflow-x-auto max-w-[calc(100vw-8.5rem)] [scrollbar-width:none] [&>*]:shrink-0"
                  : "flex-wrap max-w-full"
              )}
            >
              <button
                type="button"
                onClick={() => {
                  if (guidedRef.current.active) stopGuidedTour();
                  setCameraMode("first");
                }}
                className={cn(
                  "inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition",
                  cameraMode === "first" ? "bg-[#7c3aed] text-[#ffffff] shadow-sm" : "text-[#e2e8f0] hover:bg-white/10"
                )}
                title="Góc nhìn thứ 1 nhập vai (phím 1)"
              >
                <Eye className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Thứ 1</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (guidedRef.current.active) stopGuidedTour();
                  setCameraMode("third");
                }}
                className={cn(
                  "inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition",
                  cameraMode === "third" ? "bg-[#7c3aed] text-[#ffffff] shadow-sm" : "text-[#e2e8f0] hover:bg-white/10"
                )}
                title="Góc nhìn thứ 3 có nhân vật (phím 2)"
              >
                <User className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Thứ 3</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (guidedRef.current.active) stopGuidedTour();
                  setCameraMode("overview");
                }}
                className={cn(
                  "inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition",
                  cameraMode === "overview" ? "bg-[#7c3aed] text-[#ffffff] shadow-sm" : "text-[#e2e8f0] hover:bg-white/10"
                )}
                title="Xem tổng quan / cắt mái (phím 3)"
              >
                <Video className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Tổng quan</span>
              </button>

              <div className="w-px h-4 bg-white/20 mx-0.5" />

              <button
                type="button"
                onClick={() => setLighting((m) => (m === "day" ? "night" : "day"))}
                className={cn(
                  "inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition",
                  lighting === "night" ? "bg-[#f59e0b] text-[#0f172a] shadow-sm" : "text-[#e2e8f0] hover:bg-white/10"
                )}
                title="Chuyển ánh sáng Ban ngày / Buổi tối (phím N)"
              >
                {lighting === "night" ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5 text-[#fcd34d]" />}
                <span className="hidden md:inline">{lighting === "night" ? "Buổi tối" : "Ban ngày"}</span>
              </button>

              {(!isPublicMode || canEditLayout) && (
                <button
                  type="button"
                  onClick={handleToggleGrotto}
                  disabled={savingGrotto}
                  className={cn(
                    "inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition disabled:opacity-60",
                    showGrotto ? "bg-[#d97706]/40 text-[#fde68a] border border-[#f59e0b]/40" : "text-[#94a3b8] hover:bg-white/10"
                  )}
                  title={
                    onSaveShowGrotto
                      ? showGrotto
                        ? "Ẩn Hang đá Giáng sinh & lưu cấu hình"
                        : "Hiện Hang đá Giáng sinh & lưu cấu hình"
                      : showGrotto
                        ? "Ẩn Hang đá Giáng sinh"
                        : "Hiện Hang đá Giáng sinh"
                  }
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">{savingGrotto ? "Đang lưu..." : "Hang đá"}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => (guidedActive ? stopGuidedTour() : startGuidedTour())}
                className={cn(
                  "inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition",
                  guidedActive ? "bg-[#10b981] text-[#0f172a] shadow-sm" : "bg-white/10 text-[#a7f3d0] hover:bg-white/20"
                )}
                title={guidedActive ? "Dừng tự động tham quan" : "Đi tự động tham quan toàn nhà có thuyết minh"}
              >
                {guidedActive ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span className={isPublicMode ? "inline" : "hidden sm:inline"}>{guidedActive ? "Dừng tour" : "Tự động"}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowTeleport((v) => !v)}
                className={cn(
                  "inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition",
                  showTeleport ? "bg-[#7c3aed] text-[#ffffff]" : "text-[#e2e8f0] hover:bg-white/10"
                )}
                title="Đi nhanh đến khu vực"
              >
                <MapPin className="w-3.5 h-3.5 text-[#fb7185]" />
                <span className="hidden sm:inline">Đi nhanh</span>
              </button>

              {canEditLayout && (
                <button
                  type="button"
                  onClick={() => setEditMode((v) => !v)}
                  className={cn(
                    "inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition",
                    editMode ? "bg-[#0ea5e9] text-[#ffffff] shadow-sm" : "text-[#bae6fd] hover:bg-white/10"
                  )}
                  title="Chỉnh sửa, thêm, xóa & di chuyển giường bàn học"
                >
                  <Move className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{editMode ? "Đang sửa" : "Sắp xếp đồ"}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => teleportTo(TELEPORT_POINTS[0])}
                className="p-1.5 rounded-xl text-[#e2e8f0] hover:bg-white/10 transition"
                title="Về cổng chính"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => setSoundEnabled((v) => !v)}
                className={cn(
                  "p-1.5 rounded-xl transition",
                  soundEnabled ? "bg-[#059669]/40 text-[#a7f3d0]" : "text-[#94a3b8] hover:bg-white/10"
                )}
                title={soundEnabled ? "Tắt tiếng (chó sủa)" : "Bật âm thanh"}
              >
                {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              </button>

              <button
                type="button"
                onClick={() => setGraphicsQuality((q) => (q === "auto" ? "low" : q === "low" ? "high" : "auto"))}
                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl bg-white/10 text-[#e2e8f0] hover:bg-white/20 text-[10px] font-bold transition"
                title="Đổi mức đồ họa (Tự động / Nhẹ pin / Đẹp)"
              >
                <Gauge className="w-3.5 h-3.5 text-[#38bdf8]" />
                <span className="hidden lg:inline">{graphicsQuality === "auto" ? "Đồ họa: Tự động" : graphicsQuality === "low" ? "Nhẹ pin" : "Đẹp nhất"}</span>
              </button>

              <button
                type="button"
                onClick={() => setHuntModalOpen(true)}
                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl bg-[#fbbf24]/20 hover:bg-[#fbbf24]/30 border border-[#fbbf24]/40 text-[#fde68a] text-[10px] font-extrabold shrink-0 transition"
                title={`${seasonHuntMeta.title} — bấm để xem hướng dẫn và danh sách vị trí`}
              >
                <span>{seasonHuntMeta.icon} {huntFoundCodes.length}/{HUNT_SPOTS.length}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowMinimap((v) => !v)}
                className={cn("p-1.5 rounded-xl transition", showMinimap ? "bg-[#7c3aed]/50 text-[#ede9fe]" : "text-[#cbd5e1] hover:bg-white/10")}
                title="Ẩn/hiện bản đồ nhỏ (phím M)"
              >
                <Layers className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => setShowHelp((v) => !v)}
                className="p-1.5 rounded-xl text-[#e2e8f0] hover:bg-white/10 transition"
                title="Hướng dẫn điều khiển"
              >
                <HelpCircle className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={toggleFullscreen}
                className="p-1.5 rounded-xl text-[#e2e8f0] hover:bg-white/10 transition"
                title={isFullscreen ? "Thu nhỏ" : "Toàn màn hình"}
              >
                {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              </button>

              <button
                type="button"
                onClick={() => setToolbarCollapsed(true)}
                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl text-[11px] font-bold text-[#cbd5e1] hover:bg-white/10 transition"
                title="Thu gọn thanh công cụ"
              >
                <ChevronUp className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Thu gọn</span>
              </button>
            </div>
          )}
        </div>

        {/* HÀNG 2: CHỌN LỚP TỔNG QUAN — XẾP TRONG CỘT FLEX ĐỂ KHÔNG ĐÈ THANH CÔNG CỤ BÊN PHẢI */}
        {cameraMode === "overview" && (
          <div className="flex justify-center">
            <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1 bg-[#0f172a]/85 backdrop-blur-md p-1 rounded-2xl border border-white/20 shadow-xl">
              {(
                [
                  { id: "cut", label: "Cắt mái (2 tầng)" },
                  { id: "f1", label: "Chỉ Tầng 1" },
                  { id: "all", label: "Cả mái nhà" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setOverviewLayer(opt.id)}
                  className={cn(
                    "px-2.5 sm:px-3 py-1 rounded-xl text-[11px] font-bold transition",
                    overviewLayer === opt.id ? "bg-[#7c3aed] text-[#ffffff]" : "text-[#e2e8f0] hover:bg-white/10"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* BẢNG SẮP XẾP NỘI THẤT TRỰC TIẾP CHO ADMIN — DESKTOP */}
      {canEditLayout && editMode && (
        <div
          className={cn(
            "hidden md:block absolute left-3 z-30 w-72 max-h-[68%] overflow-y-auto bg-[#0f172a]/92 backdrop-blur-md rounded-2xl border border-[#38bdf8]/40 shadow-2xl p-3 space-y-3 text-[#f8fafc]",
            cameraMode === "overview" ? "top-28 sm:top-24" : "top-16"
          )}
        >
          <div className="flex items-center justify-between border-b border-white/15 pb-2">
            <div className="flex items-center gap-1.5">
              <Move className="w-3.5 h-3.5 text-[#38bdf8]" />
              <span className="text-xs font-extrabold">Sắp xếp nội thất</span>
            </div>
            <button type="button" onClick={() => setEditMode(false)} className="text-[#94a3b8] hover:text-[#ffffff]">
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="text-[10px] text-[#cbd5e1] leading-relaxed">
            Bấm trực tiếp vào đồ trong phòng, sảnh đọc kinh hoặc phòng nguyện để chọn, kéo trên sàn hoặc chỉnh bằng phím bên dưới.
          </p>

          <div className="rounded-xl bg-white/5 border border-white/10 p-2 space-y-1.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#fde68a]">Tên 2 chú chó sân trước</div>
            <div className="grid grid-cols-2 gap-1.5">
              <label className="block space-y-0.5">
                <span className="text-[9px] text-[#cbd5e1]">Chó đen (đực)</span>
                <input
                  type="text"
                  maxLength={32}
                  value={dogNames.binh}
                  onChange={(e) => {
                    const v = e.target.value;
                    setDogNames((prev) => ({ ...prev, binh: v }));
                    setSaveState("idle");
                  }}
                  className="w-full px-2 py-1 rounded-lg bg-[#1e293b] border border-white/20 text-[11px] font-semibold text-[#f8fafc] focus:outline-none focus:border-[#38bdf8]"
                />
              </label>
              <label className="block space-y-0.5">
                <span className="text-[9px] text-[#cbd5e1]">Chó vàng (cái)</span>
                <input
                  type="text"
                  maxLength={32}
                  value={dogNames.long}
                  onChange={(e) => {
                    const v = e.target.value;
                    setDogNames((prev) => ({ ...prev, long: v }));
                    setSaveState("idle");
                  }}
                  className="w-full px-2 py-1 rounded-lg bg-[#1e293b] border border-white/20 text-[11px] font-semibold text-[#f8fafc] focus:outline-none focus:border-[#38bdf8]"
                />
              </label>
            </div>
          </div>

          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#7dd3fc] mb-1.5 flex items-center gap-1">
              <Plus className="w-3 h-3" /> Thêm vật dụng vào phòng
            </div>
            <div className="flex flex-wrap gap-1">
              {FURNITURE_KIND_LIST.map((meta) => (
                <button
                  key={meta.kind}
                  type="button"
                  onClick={() => addNewFurniture(meta.kind)}
                  className="px-2 py-1 rounded-lg bg-white/10 hover:bg-[#0ea5e9] text-[#f8fafc] text-[10px] font-semibold transition"
                >
                  + {meta.label}
                </button>
              ))}
            </div>
          </div>

          {selectedItem ? (
            <div className="rounded-xl bg-white/10 border border-[#38bdf8]/40 p-2.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-[#7dd3fc] truncate">{FURNITURE_CATALOG[selectedItem.kind].label}</span>
                <div className="flex items-center gap-1">
                  {([1, 2] as const).map((fl) => (
                    <button
                      key={fl}
                      type="button"
                      onClick={() => updateSelectedItem((it) => ({ ...it, floor: fl }))}
                      className={cn(
                        "px-1.5 py-0.5 rounded text-[10px] font-bold",
                        selectedItem.floor === fl ? "bg-[#0ea5e9] text-[#ffffff]" : "bg-white/10 text-[#cbd5e1]"
                      )}
                    >
                      T{fl}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={deleteSelectedItem}
                    className="p-1 rounded bg-[#dc2626]/80 hover:bg-[#dc2626] text-[#ffffff]"
                    title="Xóa món đồ này (Delete)"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-1 w-28 mx-auto">
                <div />
                <button
                  type="button"
                  onClick={() => updateSelectedItem((it) => ({ ...it, z: Number((it.z - 0.15).toFixed(3)) }))}
                  className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 flex justify-center"
                  title="Dịch lên (-Z)"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <div />
                <button
                  type="button"
                  onClick={() => updateSelectedItem((it) => ({ ...it, x: Number((it.x - 0.15).toFixed(3)) }))}
                  className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 flex justify-center"
                  title="Dịch trái (-X)"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => updateSelectedItem((it) => ({ ...it, z: Number((it.z + 0.15).toFixed(3)) }))}
                  className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 flex justify-center"
                  title="Dịch xuống (+Z)"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => updateSelectedItem((it) => ({ ...it, x: Number((it.x + 0.15).toFixed(3)) }))}
                  className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 flex justify-center"
                  title="Dịch phải (+X)"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-center justify-between gap-1">
                <button
                  type="button"
                  onClick={() => updateSelectedItem((it) => ({ ...it, rotY: Number((it.rotY + Math.PI / 4).toFixed(3)) }))}
                  className="flex-1 inline-flex items-center justify-center gap-1 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[10px] font-bold"
                >
                  <RotateCcw className="w-3 h-3" /> Xoay 45°
                </button>
                <button
                  type="button"
                  onClick={() => updateSelectedItem((it) => ({ ...it, rotY: Number((it.rotY - Math.PI / 2).toFixed(3)) }))}
                  className="flex-1 inline-flex items-center justify-center gap-1 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[10px] font-bold"
                >
                  <RotateCw className="w-3 h-3" /> Xoay 90°
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-xl bg-white/5 border border-white/10 px-2.5 py-2 text-[11px] text-[#94a3b8] text-center">
              Chưa chọn đồ vật nào ({furnitureItems.length} vật dụng)
            </div>
          )}

          {saveError && <p className="text-[10px] text-[#fda4af] font-semibold">{saveError}</p>}

          <div className="flex items-center gap-1.5 pt-1 border-t border-white/15">
            <button
              type="button"
              onClick={handleSaveLayout}
              disabled={saveState === "saving"}
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 rounded-xl bg-[#059669] hover:bg-[#047857] disabled:opacity-60 text-[#ffffff] text-[11px] font-bold transition"
            >
              {saveState === "saved" ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
              <span>{saveState === "saving" ? "Đang lưu..." : saveState === "saved" ? "Đã lưu!" : "Lưu bố cục"}</span>
            </button>
            <button
              type="button"
              onClick={handleResetLayout}
              className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-[#e2e8f0] text-[11px] font-semibold transition"
              title="Khôi phục bố cục chuẩn mặc định"
            >
              Mặc định
            </button>
          </div>
        </div>
      )}

      {/* THANH SẮP XẾP NỘI THẤT GỌN GÀNG CHO MOBILE (< md) — CHỪA >75% MÀN HÌNH QUAN SÁT & KÉO THẢ */}
      {canEditLayout && editMode && (
        <div
          className={cn(
            "md:hidden fixed z-30 pointer-events-auto",
            isFullscreen ? "bottom-[max(0.5rem,env(safe-area-inset-bottom))]" : "bottom-2",
            !mobileEditExpanded && !selectedItem ? "right-2 left-32" : "left-2 right-2"
          )}
        >
          {mobileEditExpanded ? (
            <div className="max-h-[46dvh] overflow-y-auto bg-[#0f172a]/94 backdrop-blur-md rounded-2xl border border-[#38bdf8]/40 shadow-2xl p-3 space-y-3 text-[#f8fafc]">
              <div className="flex items-center justify-between border-b border-white/15 pb-2 sticky top-0 bg-[#0f172a]/95 z-10">
                <div className="flex items-center gap-1.5">
                  <Move className="w-3.5 h-3.5 text-[#38bdf8]" />
                  <span className="text-xs font-extrabold">Thêm đồ &amp; Cài đặt</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setMobileEditExpanded(false)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/10 text-[10px] font-bold text-[#e2e8f0]"
                  >
                    <ChevronDown className="w-3.5 h-3.5" /> Thu gọn
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditMode(false)}
                    className="p-1 rounded-lg text-[#94a3b8] hover:text-[#ffffff]"
                    aria-label="Thoát chỉnh sửa"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="rounded-xl bg-white/5 border border-white/10 p-2 space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#fde68a]">Tên 2 chú chó sân trước</div>
                <div className="grid grid-cols-2 gap-1.5">
                  <label className="block space-y-0.5">
                    <span className="text-[9px] text-[#cbd5e1]">Chó đen (đực)</span>
                    <input
                      type="text"
                      maxLength={32}
                      value={dogNames.binh}
                      onChange={(e) => {
                        const v = e.target.value;
                        setDogNames((prev) => ({ ...prev, binh: v }));
                        setSaveState("idle");
                      }}
                      className="w-full px-2 py-1 rounded-lg bg-[#1e293b] border border-white/20 text-[11px] font-semibold text-[#f8fafc] focus:outline-none focus:border-[#38bdf8]"
                    />
                  </label>
                  <label className="block space-y-0.5">
                    <span className="text-[9px] text-[#cbd5e1]">Chó vàng (cái)</span>
                    <input
                      type="text"
                      maxLength={32}
                      value={dogNames.long}
                      onChange={(e) => {
                        const v = e.target.value;
                        setDogNames((prev) => ({ ...prev, long: v }));
                        setSaveState("idle");
                      }}
                      className="w-full px-2 py-1 rounded-lg bg-[#1e293b] border border-white/20 text-[11px] font-semibold text-[#f8fafc] focus:outline-none focus:border-[#38bdf8]"
                    />
                  </label>
                </div>
              </div>

              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#7dd3fc] mb-1.5 flex items-center gap-1">
                  <Plus className="w-3 h-3" /> Thêm vật dụng vào phòng
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {FURNITURE_KIND_LIST.map((meta) => (
                    <button
                      key={meta.kind}
                      type="button"
                      onClick={() => addNewFurniture(meta.kind)}
                      className="px-2.5 py-1.5 rounded-lg bg-white/10 active:bg-[#0ea5e9] text-[#f8fafc] text-[11px] font-semibold"
                    >
                      + {meta.label}
                    </button>
                  ))}
                </div>
              </div>

              {saveError && <p className="text-[10px] text-[#fda4af] font-semibold">{saveError}</p>}

              <div className="flex items-center gap-1.5 pt-1 border-t border-white/15">
                <button
                  type="button"
                  onClick={handleSaveLayout}
                  disabled={saveState === "saving"}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#059669] text-[#ffffff] text-[11px] font-bold"
                >
                  {saveState === "saved" ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
                  <span>{saveState === "saving" ? "Đang lưu..." : saveState === "saved" ? "Đã lưu!" : "Lưu bố cục"}</span>
                </button>
                <button
                  type="button"
                  onClick={handleResetLayout}
                  className="px-3 py-2 rounded-xl bg-white/10 text-[#e2e8f0] text-[11px] font-semibold"
                >
                  Mặc định
                </button>
              </div>
            </div>
          ) : selectedItem ? (
            <div className="bg-[#0f172a]/92 backdrop-blur-md rounded-2xl border border-[#38bdf8]/40 shadow-2xl p-2 space-y-1.5 text-[#f8fafc]">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[11px] font-extrabold text-[#7dd3fc] truncate pl-1">
                  {FURNITURE_CATALOG[selectedItem.kind].label}
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  {([1, 2] as const).map((fl) => (
                    <button
                      key={fl}
                      type="button"
                      onClick={() => updateSelectedItem((it) => ({ ...it, floor: fl }))}
                      className={cn(
                        "px-1.5 py-0.5 rounded text-[10px] font-bold",
                        selectedItem.floor === fl ? "bg-[#0ea5e9] text-[#ffffff]" : "bg-white/10 text-[#cbd5e1]"
                      )}
                    >
                      T{fl}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={deleteSelectedItem}
                    className="p-1 rounded bg-[#dc2626]/85 text-[#ffffff]"
                    title="Xóa món đồ"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedId(null)}
                    className="px-1.5 py-0.5 rounded bg-white/10 text-[10px] font-semibold text-[#cbd5e1]"
                  >
                    Bỏ chọn
                  </button>
                </div>
              </div>
              <div className="flex items-center justify-between gap-1 flex-wrap">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => updateSelectedItem((it) => ({ ...it, x: Number((it.x - 0.15).toFixed(3)) }))}
                    className="p-1.5 rounded-lg bg-white/15"
                    aria-label="Dịch trái"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => updateSelectedItem((it) => ({ ...it, z: Number((it.z - 0.15).toFixed(3)) }))}
                    className="p-1.5 rounded-lg bg-white/15"
                    aria-label="Dịch lên"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => updateSelectedItem((it) => ({ ...it, z: Number((it.z + 0.15).toFixed(3)) }))}
                    className="p-1.5 rounded-lg bg-white/15"
                    aria-label="Dịch xuống"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => updateSelectedItem((it) => ({ ...it, x: Number((it.x + 0.15).toFixed(3)) }))}
                    className="p-1.5 rounded-lg bg-white/15"
                    aria-label="Dịch phải"
                  >
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => updateSelectedItem((it) => ({ ...it, rotY: Number((it.rotY + Math.PI / 4).toFixed(3)) }))}
                    className="px-2 py-1 rounded-lg bg-white/10 text-[10px] font-bold"
                  >
                    45°
                  </button>
                  <button
                    type="button"
                    onClick={() => updateSelectedItem((it) => ({ ...it, rotY: Number((it.rotY - Math.PI / 2).toFixed(3)) }))}
                    className="px-2 py-1 rounded-lg bg-white/10 text-[10px] font-bold"
                  >
                    90°
                  </button>
                  <button
                    type="button"
                    onClick={() => setMobileEditExpanded(true)}
                    className="px-2 py-1 rounded-lg bg-white/15 text-[10px] font-bold text-[#7dd3fc]"
                  >
                    + Thêm
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveLayout}
                    disabled={saveState === "saving"}
                    className="px-2.5 py-1 rounded-lg bg-[#059669] text-[#ffffff] text-[10px] font-bold"
                  >
                    {saveState === "saved" ? "Đã lưu" : "Lưu"}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-end gap-1.5 bg-[#0f172a]/90 backdrop-blur-md rounded-2xl border border-[#38bdf8]/40 shadow-xl px-2.5 py-1.5 text-[#f8fafc]">
              <button
                type="button"
                onClick={() => setMobileEditExpanded(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#0ea5e9]/30 border border-[#38bdf8]/40 text-[11px] font-bold text-[#bae6fd]"
              >
                <Plus className="w-3.5 h-3.5" /> Thêm đồ
              </button>
              <button
                type="button"
                onClick={handleSaveLayout}
                disabled={saveState === "saving"}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#059669] text-[#ffffff] text-[11px] font-bold"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saveState === "saved" ? "Đã lưu" : "Lưu"}</span>
              </button>
              <button
                type="button"
                onClick={() => setEditMode(false)}
                className="p-1 rounded-xl bg-white/10 text-[#cbd5e1]"
                aria-label="Thoát chỉnh sửa"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* CỤM NÚT THU PHÓNG ZOOM IN / ZOOM OUT BÊN MÉP PHẢI */}
      <div className="absolute right-3 top-1/2 -translate-y-1/2 z-20 flex flex-col gap-1.5 bg-[#0f172a]/80 backdrop-blur-md p-1 rounded-2xl border border-white/20 shadow-xl">
        <button
          type="button"
          onClick={() => adjustZoom(1)}
          className="p-2 rounded-xl text-[#f8fafc] hover:bg-white/15 active:scale-95 transition"
          title="Phóng to (Zoom In · phím +)"
        >
          <ZoomIn className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => adjustZoom(-1)}
          className="p-2 rounded-xl text-[#f8fafc] hover:bg-white/15 active:scale-95 transition"
          title="Thu nhỏ (Zoom Out · phím -)"
        >
          <ZoomOut className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={resetZoom}
          className="px-1.5 py-1 rounded-lg text-[9px] font-extrabold text-[#cbd5e1] hover:bg-white/15 transition"
          title="Đưa góc thu phóng về mặc định (phím 0)"
        >
          1x
        </button>
      </div>

      {showTeleport && (
        <div
          className={cn(
            "absolute right-3 z-30 overflow-y-auto bg-[#0f172a]/92 backdrop-blur-md rounded-2xl border border-white/20 shadow-2xl p-3 space-y-2.5 text-[#f1f5f9]",
            isLandscapePhone ? "w-96 max-w-[82vw] max-h-[75dvh] top-14" : "w-72 max-h-[70dvh]",
            !isLandscapePhone && (cameraMode === "overview" ? "top-28 sm:top-24" : "top-16")
          )}
        >
          <div className="flex items-center justify-between border-b border-white/15 pb-2">
            <span className="text-xs font-extrabold text-[#f8fafc]">Đi nhanh đến khu vực</span>
            <button type="button" onClick={() => setShowTeleport(false)} className="text-[#94a3b8] hover:text-[#ffffff]">
              <X className="w-4 h-4" />
            </button>
          </div>
          {(["Khuôn viên", "Tầng 1", "Tầng 2"] as const).map((grp) => (
            <div key={grp} className="space-y-1">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#c4b5fd]">{grp}</div>
              <div className={cn("grid gap-1", isLandscapePhone ? "grid-cols-2" : "grid-cols-1")}>
                {groupedTeleports[grp]
                  .filter((pt) => showGrotto || pt.id !== "HANG_DA")
                  .map((pt) => (
                  <button
                    key={pt.id}
                    type="button"
                    onClick={() => teleportTo(pt)}
                    className={cn(
                      "text-left px-2.5 py-1.5 rounded-xl text-xs font-semibold transition flex items-center justify-between",
                      currentZone.id === pt.id ? "bg-[#7c3aed] text-[#ffffff] font-bold" : "hover:bg-white/10 text-[#e2e8f0]"
                    )}
                  >
                    <span className="truncate">{pt.label}</span>
                    {currentZone.id === pt.id && <span className="w-2 h-2 rounded-full bg-white shrink-0" />}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {isTrueDesktop && !guidedActive && (
        <div className="absolute bottom-3 left-3 z-20 max-w-xs bg-[#0f172a]/85 backdrop-blur-md rounded-2xl border border-white/20 px-3.5 py-2.5 shadow-xl pointer-events-none">
          <div className="text-xs font-extrabold text-[#f8fafc]">{currentZone.name}</div>
          <p className="text-[11px] text-[#cbd5e1] leading-relaxed mt-0.5">{currentZone.description}</p>
          {activeRoomInfo && (
            <div className="mt-2 rounded-xl bg-white/10 border border-white/15 p-2 space-y-1">
              <div className="flex items-center justify-between text-[10px] font-extrabold text-[#a7f3d0]">
                <span className="inline-flex items-center gap-1">
                  <Users className="w-3 h-3" /> Thành viên {activeRoomInfo.roomCode}
                </span>
                <span>
                  {activeRoomInfo.members.length}/{activeRoomInfo.capacity} chỗ
                </span>
              </div>
              {activeRoomInfo.members.length > 0 ? (
                <div className="flex flex-wrap gap-1">
                  {activeRoomInfo.members.map((m) => (
                    <span key={m.memberId} className="px-1.5 py-0.5 rounded-md bg-[#1e293b]/90 text-[10px] font-semibold text-[#f8fafc]">
                      {m.displayName}
                    </span>
                  ))}
                </div>
              ) : (
                <div className="text-[10px] text-[#94a3b8]">Chưa xếp thành viên trong phòng này.</div>
              )}
            </div>
          )}
          {currentZone.id === "P.SANH1" && boardData?.isAuthenticatedData && (
            <button
              type="button"
              onClick={() => setShowQrModal(true)}
              className="pointer-events-auto mt-2 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] text-[#ffffff] text-[11px] font-bold transition shadow-sm"
            >
              <QrCode className="w-3.5 h-3.5" />
              Xem bảng mã QR anh em
            </button>
          )}
          <p className="text-[10px] text-[#c4b5fd] font-semibold mt-1">
            WASD / Mũi tên để đi · Bấm vào giường để xem phòng · Phím 1/2/3 đổi góc nhìn
          </p>
        </div>
      )}

      {/* THANH GỢI Ý TƯƠNG TÁC HOTSPOT KHI ĐI GẦN */}
      {!editMode && !guidedActive && (nearbyHotspot || nearbyDogId) && (
        <div
          className={cn(
            "absolute left-1/2 -translate-x-1/2 z-20 flex flex-wrap items-center justify-center gap-2 max-w-[92vw] bg-[#0f172a]/92 backdrop-blur-md border border-[#a78bfa]/45 rounded-2xl px-3 py-2 shadow-2xl",
            isFullscreen ? "bottom-[max(8.25rem,env(safe-area-inset-bottom))] md:bottom-4" : "bottom-32 md:bottom-4"
          )}
        >
          {nearbyHotspot && (
            <button
              type="button"
              onClick={() => handleOpenHotspot(nearbyHotspot)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#7c3aed] hover:bg-[#6d28d9] text-[#ffffff] text-xs font-bold transition shadow-sm"
            >
              {nearbyHotspot.kind === "whiteboard" ? (
                <FileText className="w-3.5 h-3.5" />
              ) : (
                <QrCode className="w-3.5 h-3.5" />
              )}
              <span>{nearbyHotspot.actionLabel}</span>
            </button>
          )}
          {nearbyDogId && (
            <>
              <button
                type="button"
                onClick={() => barkDogRef.current?.(nearbyDogId)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#d97706] hover:bg-[#b45309] text-[#ffffff] text-xs font-bold transition shadow-sm"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>Gọi {nearbyDogId === "binh" ? dogNames.binh : dogNames.long}</span>
              </button>
              <button
                type="button"
                onClick={() => handleInteractDog(nearbyDogId, "pet")}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#db2777] hover:bg-[#be185d] text-[#ffffff] text-xs font-bold transition shadow-sm"
              >
                <Heart className="w-3.5 h-3.5" />
                <span>Vuốt ve ({dogStats[nearbyDogId].petCount})</span>
              </button>
              <button
                type="button"
                onClick={() => handleInteractDog(nearbyDogId, "treat")}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#059669] hover:bg-[#047857] text-[#ffffff] text-xs font-bold transition shadow-sm"
              >
                <Bone className="w-3.5 h-3.5" />
                <span>Cho xương ({dogStats[nearbyDogId].treatCount})</span>
              </button>
            </>
          )}
        </div>
      )}

      {/* BẢNG PHỤ ĐỀ & ĐIỀU KHIỂN GUIDED TOUR */}
      {guidedActive && guidedStops[guidedIdx] && (
        isLandscapePhone ? (
          <div
            className={cn(
              "absolute left-1/2 -translate-x-1/2 z-30 w-[96%] max-w-2xl bg-[#0f172a]/90 backdrop-blur-md rounded-2xl border border-[#10b981]/45 shadow-2xl px-3 py-1.5 flex items-center justify-between gap-2 text-[#f8fafc]",
              isFullscreen ? "bottom-[max(0.5rem,env(safe-area-inset-bottom))]" : "bottom-2"
            )}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[10px] font-extrabold text-[#34d399] shrink-0">
                {guidedIdx + 1}/{guidedStops.length}
              </span>
              <span className="text-xs font-bold text-[#ffffff] truncate">{guidedStops[guidedIdx].title}</span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                disabled={guidedIdx === 0}
                onClick={() => jumpGuidedStop(guidedIdx - 1)}
                className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-40 text-[10px] font-bold"
              >
                Trước
              </button>
              <button
                type="button"
                onClick={() => {
                  const g = guidedRef.current;
                  if (guidedIdx >= guidedStops.length - 1 && g.paused) {
                    jumpGuidedStop(0);
                    return;
                  }
                  g.paused = !g.paused;
                  setGuidedPaused(g.paused);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#10b981] text-[#0f172a] text-[10px] font-extrabold"
              >
                {guidedPaused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
                <span>{guidedIdx >= guidedStops.length - 1 && guidedPaused ? "Lại" : guidedPaused ? "Tiếp" : "Dừng"}</span>
              </button>
              <button
                type="button"
                disabled={guidedIdx >= guidedStops.length - 1}
                onClick={() => jumpGuidedStop(guidedIdx + 1)}
                className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-40 text-[10px] font-bold"
              >
                Sau
              </button>
              <button
                type="button"
                onClick={stopGuidedTour}
                className="p-1 rounded-lg bg-white/10 hover:bg-white/20 text-[#e2e8f0]"
                title="Thoát tham quan tự động"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <div
            className={cn(
              "absolute left-1/2 -translate-x-1/2 z-30 w-[94%] max-w-xl bg-[#0f172a]/92 backdrop-blur-md rounded-2xl border border-[#10b981]/45 shadow-2xl p-2.5 sm:p-3.5 space-y-2 text-[#f8fafc]",
              isFullscreen ? "bottom-[max(0.75rem,env(safe-area-inset-bottom))]" : "bottom-3"
            )}
          >
            <div className="flex items-start justify-between gap-2.5">
              <div className="space-y-0.5 min-w-0">
                <div className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-wider text-[#34d399]">
                  <span>
                    Chặng {guidedIdx + 1}/{guidedStops.length}
                  </span>
                  <span>· Tham quan tự động</span>
                </div>
                <h4 className="text-xs sm:text-sm font-extrabold text-[#ffffff] truncate">{guidedStops[guidedIdx].title}</h4>
                <p className="text-[11px] sm:text-xs text-[#cbd5e1] leading-relaxed line-clamp-2">{guidedStops[guidedIdx].subtitle}</p>
              </div>
              <button
                type="button"
                onClick={stopGuidedTour}
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-[#e2e8f0] shrink-0"
                title="Thoát tham quan tự động (Esc)"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/15">
              <div className="flex items-center gap-1">
                {guidedStops.map((st, idx) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => jumpGuidedStop(idx)}
                    aria-label={`Chặng ${idx + 1}`}
                    className={cn(
                      "h-1.5 rounded-full transition-all",
                      idx === guidedIdx ? "w-5 bg-[#34d399]" : idx < guidedIdx ? "w-2 bg-[#34d399]/50" : "w-2 bg-white/20"
                    )}
                  />
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={guidedIdx === 0}
                  onClick={() => jumpGuidedStop(guidedIdx - 1)}
                  className="px-2.5 py-1 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-40 text-[11px] font-bold"
                >
                  Trước
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const g = guidedRef.current;
                    if (guidedIdx >= guidedStops.length - 1 && g.paused) {
                      jumpGuidedStop(0);
                      return;
                    }
                    g.paused = !g.paused;
                    setGuidedPaused(g.paused);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-[#10b981] hover:bg-[#059669] text-[#0f172a] text-[11px] font-extrabold"
                >
                  {guidedPaused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
                  <span>{guidedIdx >= guidedStops.length - 1 && guidedPaused ? "Xem lại" : guidedPaused ? "Tiếp tục" : "Tạm dừng"}</span>
                </button>
                <button
                  type="button"
                  disabled={guidedIdx >= guidedStops.length - 1}
                  onClick={() => jumpGuidedStop(guidedIdx + 1)}
                  className="inline-flex items-center gap-0.5 px-2.5 py-1 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-40 text-[11px] font-bold"
                >
                  <span>Tiếp</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        )
      )}

      {/* THẺ THÔNG TIN PHÒNG & ANH EM KHI BẤM VÀO GIƯỜNG */}
      {roomCardCode && (
        <div
          className="absolute inset-0 z-40 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setRoomCardCode(null)}
        >
          <div
            className="w-full max-w-sm max-h-[82dvh] overflow-y-auto rounded-2xl bg-[#1e293b] border border-[#34d399]/40 shadow-2xl p-4 space-y-3 text-[#f8fafc]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/15 pb-2">
              <div className="flex items-center gap-2">
                <BedDouble className="w-4 h-4 text-[#34d399]" />
                <h3 className="text-sm font-extrabold">
                  {selectedRoomInfo ? `${selectedRoomInfo.roomCode} · ${selectedRoomInfo.roomName}` : `Phòng ${roomCardCode}`}
                </h3>
              </div>
              <button type="button" onClick={() => setRoomCardCode(null)} className="p-1 rounded-lg text-[#cbd5e1] hover:bg-white/10">
                <X className="w-4 h-4" />
              </button>
            </div>

            {boardData?.isAuthenticatedData ? (
              selectedRoomInfo ? (
                <div className="space-y-2">
                  <div className="text-xs text-[#cbd5e1] flex items-center justify-between">
                    <span>Thành viên đang ở hiện tại:</span>
                    <span className="font-bold text-[#34d399]">
                      {selectedRoomInfo.members.length}/{selectedRoomInfo.capacity} giường
                    </span>
                  </div>
                  {selectedRoomInfo.members.length > 0 ? (
                    <ul className="space-y-1.5">
                      {selectedRoomInfo.members.map((m) => (
                        <li key={m.memberId} className="flex flex-col gap-1 px-3 py-2 rounded-xl bg-[#0f172a]/80 border border-white/10 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-[#ffffff]">{m.fullName}</span>
                            {m.status === "on_leave" && (
                              <span className="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 text-[10px] font-bold">Đang nghỉ phép</span>
                            )}
                          </div>
                          {m.dailyStatus && (
                            <span className="text-[11px] text-[#c4b5fd]">
                              {m.dailyStatus.emoji} {m.dailyStatus.message}
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-[#94a3b8]">Hiện chưa có thành viên được xếp vào phòng này.</p>
                  )}
                </div>
              ) : (
                <p className="text-xs text-[#cbd5e1]">Chưa tìm thấy thông tin chi tiết của {roomCardCode} trong dữ liệu phòng.</p>
              )
            ) : (
              <p className="text-xs text-[#cbd5e1]">Đăng nhập tài khoản thành viên để xem danh sách anh em đang ở phòng {roomCardCode}.</p>
            )}
          </div>
        </div>
      )}

      {/* MODAL ĐỌC RÕ NỘI DUNG BẢNG ĐỌC KINH & TRỰC TUẦN */}
      {whiteboardModalOpen && (
        <div
          className="absolute inset-0 z-40 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setWhiteboardModalOpen(false)}
        >
          <div
            className="w-full max-w-md max-h-[82dvh] overflow-y-auto rounded-2xl bg-[#1e293b] border border-white/20 shadow-2xl p-5 space-y-3 text-[#f8fafc]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/15 pb-2">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#a78bfa]" />
                <h3 className="text-sm font-extrabold uppercase">Lưu xá Phanxicô Nha Trang</h3>
              </div>
              <button type="button" onClick={() => setWhiteboardModalOpen(false)} className="p-1 rounded-lg text-[#cbd5e1] hover:bg-white/10">
                <X className="w-4 h-4" />
              </button>
            </div>
            {boardData?.isAuthenticatedData ? (
              <div className="space-y-2.5 text-xs text-[#e2e8f0]">
                <div>
                  <span className="font-bold text-[#93c5fd]">Trưởng Nhà:</span> {boardData.houseHead || "Chưa cập nhật"}
                </div>
                <div>
                  <span className="font-bold text-[#93c5fd]">Trực tuần:</span>{" "}
                  {boardData.dutyMembers.length > 0 ? boardData.dutyMembers.join(" - ") : "Chưa phân công"}
                </div>
                <div>
                  <span className="font-bold text-[#93c5fd]">Thành viên ({boardData.members.length}):</span>{" "}
                  <span className="text-[#cbd5e1]">{boardData.members.join(", ")}</span>
                </div>
                <div>
                  <span className="font-bold text-[#fda4af]">Vắng hôm nay:</span>{" "}
                  {boardData.absences.length > 0
                    ? boardData.absences.map((a) => `${a.name} (${a.dateRange})`).join(", ")
                    : "Đầy đủ"}
                </div>
              </div>
            ) : (
              <p className="text-xs text-[#cbd5e1]">
                Bảng đọc kinh và phân công trực tuần hiển thị dữ liệu thời gian thực cho thành viên đã đăng nhập.
              </p>
            )}
          </div>
        </div>
      )}

      <TourQrBoardModal open={showQrModal} onClose={() => setShowQrModal(false)} boardData={boardData} />

      {huntToast && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-2xl bg-[#0f172a]/95 border border-[#fbbf24]/50 text-[#fde68a] text-xs font-extrabold shadow-2xl pointer-events-none">
          {huntToast}
        </div>
      )}

      {galleryModalOpen && (
        <div className="absolute inset-0 z-40 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4" onClick={() => setGalleryModalOpen(false)}>
          <div className="w-full max-w-lg max-h-[82dvh] overflow-y-auto rounded-2xl bg-[#1e293b] border border-white/20 shadow-2xl p-5 space-y-3 text-[#f8fafc]" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-white/15 pb-2">
              <div className="flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-[#fbbf24]" />
                <h3 className="text-sm font-extrabold uppercase">Khoảnh khắc Lưu Xá</h3>
              </div>
              <button type="button" onClick={() => setGalleryModalOpen(false)} className="p-1 rounded-lg text-[#cbd5e1] hover:bg-white/10">
                <X className="w-4 h-4" />
              </button>
            </div>
            {(boardData?.galleryPhotos?.length ?? 0) > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {boardData!.galleryPhotos!.map((p) => (
                  <div key={p.photoId} className="rounded-xl overflow-hidden bg-[#0f172a] border border-white/10">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/api/v1/files/${p.fileId}?variant=thumb`} alt={p.caption ?? p.albumTitle} className="w-full h-28 object-cover" />
                    <p className="px-2 py-1 text-[10px] text-[#cbd5e1] truncate">{p.caption || p.albumTitle}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#cbd5e1]">
                {boardData?.isAuthenticatedData ? "Chưa có ảnh công bố nào trong Khoảnh Khắc." : "Đăng nhập thành viên để xem ảnh nổi bật từ album Khoảnh Khắc."}
              </p>
            )}
            {!isPublicMode && (
              <div className="flex justify-end pt-1">
                <Link href="/khoanh-khac" className="px-3.5 py-2 rounded-xl bg-[#7c3aed] hover:bg-[#6d28d9] text-[#ffffff] text-xs font-bold transition">
                  Mở trang Khoảnh Khắc →
                </Link>
              </div>
            )}
          </div>
        </div>
      )}

      {huntModalOpen && (
        <div className="absolute inset-0 z-40 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4" onClick={() => setHuntModalOpen(false)}>
          <div
            className="w-full max-w-md max-h-[82dvh] overflow-y-auto rounded-2xl bg-[#1e293b] border border-[#fbbf24]/45 shadow-2xl p-5 space-y-3 text-[#f8fafc]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/15 pb-2">
              <h3 className="text-sm font-extrabold flex items-center gap-2 text-[#fde68a]">
                <span>{seasonHuntMeta.icon}</span>
                <span>{seasonHuntMeta.title} ({huntFoundCodes.length}/{HUNT_SPOTS.length})</span>
              </h3>
              <button type="button" onClick={() => setHuntModalOpen(false)} className="p-1 rounded-lg text-[#cbd5e1] hover:bg-white/10">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#cbd5e1] leading-relaxed">{seasonHuntMeta.description}</p>
            <ul className="space-y-1.5">
              {HUNT_SPOTS.map((spot) => {
                const found = huntFoundCodes.includes(spot.code);
                return (
                  <li
                    key={spot.code}
                    className={cn(
                      "flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs",
                      found
                        ? "bg-[#059669]/20 border-[#34d399]/40 text-[#a7f3d0]"
                        : "bg-[#0f172a]/70 border-white/10 text-[#e2e8f0]"
                    )}
                  >
                    <span className="font-semibold">{spot.label}</span>
                    <span className="text-[10px] font-bold shrink-0">
                      {found ? "✅ Đã tìm thấy" : "Chưa tìm · Gợi ý khu vực"}
                    </span>
                  </li>
                );
              })}
            </ul>
            <button
              type="button"
              onClick={() => setHuntModalOpen(false)}
              className="w-full py-2 rounded-xl bg-[#fbbf24] hover:bg-[#f59e0b] text-[#0f172a] text-xs font-extrabold transition"
            >
              Đóng &amp; tiếp tục khám phá
            </button>
          </div>
        </div>
      )}

      {viewport.isTouch && cameraMode !== "overview" && !guidedActive && (
        <div
          ref={joyRef}
          onPointerDown={(e) => {
            e.stopPropagation();
            e.currentTarget.setPointerCapture(e.pointerId);
            handleJoyMove(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            e.stopPropagation();
            if (e.buttons > 0 || e.pointerType === "touch") handleJoyMove(e.clientX, e.clientY);
          }}
          onPointerUp={(e) => {
            e.stopPropagation();
            resetJoy();
          }}
          onPointerCancel={(e) => {
            e.stopPropagation();
            resetJoy();
          }}
          className={cn(
            "absolute left-4 z-20 rounded-full bg-[#0f172a]/60 backdrop-blur-sm border-2 border-white/40 flex items-center justify-center touch-none",
            isLandscapePhone ? "w-20 h-20" : "w-24 h-24",
            isFullscreen
              ? editMode && selectedItem && !mobileEditExpanded
                ? "bottom-[max(7.25rem,env(safe-area-inset-bottom))]"
                : "bottom-[max(1rem,env(safe-area-inset-bottom))]"
              : editMode && selectedItem && !mobileEditExpanded
                ? "bottom-28"
                : "bottom-4"
          )}
        >
          <div
            className={cn(
              "rounded-full bg-[#7c3aed] border-2 border-white shadow-md transition-transform duration-75",
              isLandscapePhone ? "w-8 h-8" : "w-10 h-10"
            )}
            style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
          />
        </div>
      )}

      {showHelp && (
        <div className="absolute inset-0 z-40 bg-[#0f172a]/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#1e293b] rounded-3xl border border-white/20 max-w-md max-h-[82dvh] overflow-y-auto w-full p-5 shadow-2xl space-y-3 text-[#f1f5f9]">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-[#f8fafc] text-base">Hướng dẫn tham quan 3D</h3>
              <button type="button" onClick={() => setShowHelp(false)} className="p-1 rounded-lg text-[#cbd5e1] hover:bg-white/10">
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="text-xs text-[#cbd5e1] space-y-2 leading-relaxed">
              <li>
                <b className="text-[#ffffff]">Di chuyển:</b> Nhấn <kbd className="px-1.5 py-0.5 bg-[#0f172a] border border-white/20 rounded">W A S D</kbd> hoặc phím mũi tên (giữ{" "}
                <kbd className="px-1.5 py-0.5 bg-[#0f172a] border border-white/20 rounded">Shift</kbd> để đi nhanh). Trên điện thoại dùng vòng tròn điều khiển góc dưới trái.
              </li>
              <li>
                <b className="text-[#ffffff]">Xoay góc nhìn:</b> Giữ chuột kéo (hoặc vuốt màn hình) để nhìn xung quanh, cuộn chuột để thu phóng.
              </li>
              <li>
                <b className="text-[#ffffff]">Cổng kéo &amp; Cầu thang 2 khúc:</b> Cổng kéo và cửa phòng tự mở khi lại gần. Đi lên cầu thang góc trái Sảnh chung (4 bậc khúc đầu rồi bẻ lên Tầng 2).
              </li>
              <li>
                <b className="text-[#ffffff]">Phím tắt:</b> <kbd className="px-1.5 py-0.5 bg-[#0f172a] border border-white/20 rounded">1</kbd> Thứ 1 ·{" "}
                <kbd className="px-1.5 py-0.5 bg-[#0f172a] border border-white/20 rounded">2</kbd> Thứ 3 ·{" "}
                <kbd className="px-1.5 py-0.5 bg-[#0f172a] border border-white/20 rounded">3</kbd> Tổng quan ·{" "}
                <kbd className="px-1.5 py-0.5 bg-[#0f172a] border border-white/20 rounded">N</kbd> Ngày/Đêm ·{" "}
                <kbd className="px-1.5 py-0.5 bg-[#0f172a] border border-white/20 rounded">M</kbd> Bản đồ nhỏ.
              </li>
            </ul>
            <p className="text-[10px] text-[#94a3b8] leading-relaxed border-t border-white/10 pt-2">
              Một số mô hình 3D lấy từ Poly Pizza (CC-BY 3.0: Tree – Zsky, Banana Tree – Sean Tarrant, Palm/Coconut Palm – Poly by Google, Standing Desk – dook, Vespa – Jasmine Roberts; CC0: Kenney, Quaternius).
            </p>
            <button
              type="button"
              onClick={() => setShowHelp(false)}
              className="w-full py-2.5 rounded-xl bg-[#7c3aed] hover:bg-[#6d28d9] text-[#ffffff] text-xs font-bold transition"
            >
              Đã hiểu, bắt đầu tham quan
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
