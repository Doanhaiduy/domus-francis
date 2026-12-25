"use client";

import React, { useCallback, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Copy,
  Dices,
  ExternalLink,
  Eye,
  EyeOff,
  LayoutGrid,
  List,
  Loader2,
  Map as MapIcon,
  MapPin,
  Pencil,
  Phone,
  Plus,
  QrCode,
  Search,
  ShieldAlert,
  Sparkles,
  ThumbsUp,
  Trash2,
  Wifi,
} from "lucide-react";
import { useApp } from "@/lib/store";
import { useSession } from "@/lib/session";
import { errorMessage } from "@/lib/api";
import { cn } from "@/lib/utils";
import { copyTextToClipboard } from "@/lib/zaloShare";
import { useQrDataUrl } from "@/components/finance/PayQrDialog";
import { MobileDrawer } from "@/components/ui/MobileDrawer";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { CustomInput, CustomSelect, CustomTextarea, CustomToggle, type SelectOption } from "@/components/ui/FormControls";
import { localGuideApi, refreshLocalGuide, useLocalGuide } from "@/lib/data/local-guide";
import {
  DORM_COORDS,
  buildDirectionsUrl,
  distanceFromDorm,
  extractCoordsFromUrl,
  formatDistance,
  formatTravelBadge,
  stripDiacritics,
  verifiedLabel,
} from "@/lib/local-guide-geo";
import {
  PLACE_CATEGORIES,
  PLACE_CATEGORY_LABEL,
  type DiscoverPlaceDto,
  type GeocodeResultDto,
  type LocalGuidePlaceDto,
  type MassScheduleDto,
  type PlaceCategory,
  type RoutePreviewDto,
  type VnChurchDetailDto,
  type WifiEncryption,
  type WifiNetworkDto,
} from "@/lib/types/local-guide";
import MassFinderPanel from "./_components/MassFinderPanel";
import MassScheduleEditor, { formatMassScheduleSummary } from "./_components/MassScheduleEditor";
import PlaceDetailDrawer from "./_components/PlaceDetailDrawer";
import WhatToEatModal from "./_components/WhatToEatModal";

// Leaflet chỉ chạy trên trình duyệt — tải động với ssr: false
const LocalGuideMap = dynamic(() => import("./_components/LocalGuideMap"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-[460px] rounded-3xl border border-purple-100 bg-surface-container-low flex items-center justify-center text-xs text-gray-400">
      <Loader2 className="w-4 h-4 animate-spin mr-2" /> Đang tải bản đồ tương tác…
    </div>
  ),
});

const MiniPinPicker = dynamic(() => import("./_components/MiniPinPicker"), {
  ssr: false,
  loading: () => <div className="w-full h-48 rounded-2xl border border-purple-100 bg-surface-container-low animate-pulse" />,
});

function wifiQrPayload(w: Pick<WifiNetworkDto, "ssid" | "password" | "encryption">): string {
  const esc = (s: string) => s.replace(/([\\;,:"])/g, "\\$1");
  const t = w.encryption === "nopass" ? "nopass" : w.encryption;
  const p = w.encryption === "nopass" || !w.password ? "" : `;P:${esc(w.password)}`;
  return `WIFI:T:${t};S:${esc(w.ssid)}${p};;`;
}

function WifiCard({
  w,
  canManage,
  onEdit,
  onDelete,
  onShowQr,
}: {
  w: WifiNetworkDto;
  canManage: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onShowQr: () => void;
}) {
  const { showToast } = useApp();
  const [showPass, setShowPass] = useState(false);
  const qrUrl = useQrDataUrl(wifiQrPayload(w), 180);

  const copyPass = async () => {
    if (!w.password) return;
    await copyTextToClipboard(w.password);
    showToast("success", `Đã sao chép mật khẩu ${w.ssid}`);
  };

  return (
    <div className={cn("rounded-3xl bg-white border p-4 shadow-xs flex flex-col gap-3 min-w-0", w.isActive ? "border-purple-50" : "border-amber-200 opacity-75")}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-xs font-extrabold text-primary bg-purple-50 px-2 py-0.5 rounded-lg">
              <Wifi className="w-3.5 h-3.5" /> {w.floorLabel || "Wi-Fi"}
            </span>
            {!w.isActive && <span className="text-[10px] font-bold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-md">Đang ẩn</span>}
          </div>
          <h3 className="text-sm font-extrabold text-gray-900 mt-1.5 truncate">{w.label}</h3>
          <p className="text-xs font-mono text-gray-500 truncate">SSID: {w.ssid}</p>
        </div>
        {qrUrl && (
          <button
            type="button"
            onClick={onShowQr}
            title="Phóng to mã QR Wi-Fi"
            className="shrink-0 w-16 h-16 rounded-2xl border border-purple-100 bg-white p-1 hover:border-primary transition"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qrUrl} alt={`QR Wi-Fi ${w.ssid}`} className="w-full h-full object-contain" />
          </button>
        )}
      </div>
      {w.encryption !== "nopass" && (
        <div className="flex items-center justify-between gap-2 rounded-xl bg-surface-container-low/70 px-3 py-2 text-xs">
          <span className="font-mono text-gray-700 truncate">
            {showPass ? w.password || "—" : w.password ? "••••••••••••" : "Không có mật khẩu"}
          </span>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setShowPass((v) => !v)}
              className="p-1.5 rounded-lg text-gray-500 hover:text-primary hover:bg-white transition"
              title={showPass ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
            >
              {showPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>
            {w.password && (
              <button
                type="button"
                onClick={copyPass}
                className="p-1.5 rounded-lg text-gray-500 hover:text-primary hover:bg-white transition"
                title="Sao chép mật khẩu"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}
      {w.note && <p className="text-[11px] text-gray-500 leading-relaxed">{w.note}</p>}
      <div className="flex items-center justify-between gap-2 pt-1 border-t border-gray-100 mt-auto">
        <button type="button" onClick={onShowQr} className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline">
          <QrCode className="w-3.5 h-3.5" /> Quét mã kết nối nhanh
        </button>
        {canManage && (
          <div className="flex items-center gap-1">
            <button type="button" onClick={onEdit} className="p-1.5 rounded-lg text-gray-400 hover:text-primary hover:bg-purple-50" title="Sửa">
              <Pencil className="w-3.5 h-3.5" />
            </button>
            <button type="button" onClick={onDelete} className="p-1.5 rounded-lg text-gray-400 hover:text-rose-600 hover:bg-rose-50" title="Xóa">
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

const CAT_OPTIONS: SelectOption<PlaceCategory>[] = PLACE_CATEGORIES.map((c) => ({
  value: c,
  label: `${PLACE_CATEGORY_LABEL[c].emoji} ${PLACE_CATEGORY_LABEL[c].label}`,
}));

const ENC_OPTIONS: SelectOption<WifiEncryption>[] = [
  { value: "WPA", label: "WPA / WPA2 / WPA3" },
  { value: "WEP", label: "WEP" },
  { value: "nopass", label: "Không mật khẩu" },
];

type RadiusFilter = "all" | "700" | "2000" | "5000";
type SortMode = "nearest" | "helpful" | "verified";
type ViewMode = "split" | "map" | "grid";

const EMPTY_MASS: MassScheduleDto = { weekday: [], saturday: [], sunday: [] };

export default function CamNangPage() {
  const { showToast } = useApp();
  const { session } = useSession();
  const { data, isLoading, mutate } = useLocalGuide(!!session?.member);

  // Điều khiển giao diện Wi-Fi gọn gàng
  const [wifiExpanded, setWifiExpanded] = useState(true);

  // Bộ lọc & chế độ xem bản đồ
  const [catFilter, setCatFilter] = useState<PlaceCategory | "all">("all");
  const [radiusFilter, setRadiusFilter] = useState<RadiusFilter>("all");
  const [sortMode, setSortMode] = useState<SortMode>("nearest");
  const [viewMode, setViewMode] = useState<ViewMode>("split");
  const [mobilePane, setMobilePane] = useState<"map" | "list">("map");
  const [showMassFinder, setShowMassFinder] = useState(false);
  const [showRings, setShowRings] = useState(true);
  const [search, setSearch] = useState("");

  // Điểm chọn / chi tiết / tuyến đường
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detailPlace, setDetailPlace] = useState<LocalGuidePlaceDto | null>(null);
  const [routePreview, setRoutePreview] = useState<RoutePreviewDto | null>(null);
  const [focusTarget, setFocusTarget] = useState<{ lat: number; lng: number; zoom?: number } | null>(null);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);

  // Mở rộng bản đồ (OSM Overpass + Geocode toàn Nha Trang)
  const [osmPlaces, setOsmPlaces] = useState<DiscoverPlaceDto[]>([]);
  const [scanning, setScanning] = useState(false);
  const [geoResults, setGeoResults] = useState<GeocodeResultDto[]>([]);
  const [geoLoading, setGeoLoading] = useState(false);
  const [searchPin, setSearchPin] = useState<GeocodeResultDto | null>(null);

  // Modal Hôm nay ăn gì / đi đâu
  const [pickerOpen, setPickerOpen] = useState(false);

  // Modal Wi-Fi
  const [qrWifi, setQrWifi] = useState<WifiNetworkDto | null>(null);
  const qrBigUrl = useQrDataUrl(qrWifi ? wifiQrPayload(qrWifi) : null, 320);
  const [wifiModal, setWifiModal] = useState(false);
  const [editWifi, setEditWifi] = useState<WifiNetworkDto | null>(null);
  const [wLabel, setWLabel] = useState("");
  const [wFloor, setWFloor] = useState("");
  const [wSsid, setWSsid] = useState("");
  const [wPass, setWPass] = useState("");
  const [wEnc, setWEnc] = useState<WifiEncryption>("WPA");
  const [wNote, setWNote] = useState("");
  const [wActive, setWActive] = useState(true);
  const [delWifi, setDelWifi] = useState<WifiNetworkDto | null>(null);

  // Modal Địa điểm
  const [placeModal, setPlaceModal] = useState(false);
  const [editPlace, setEditPlace] = useState<LocalGuidePlaceDto | null>(null);
  const [pCat, setPCat] = useState<PlaceCategory>("church");
  const [pName, setPName] = useState("");
  const [pAddress, setPAddress] = useState("");
  const [pDist, setPDist] = useState("");
  const [pHours, setPHours] = useState("");
  const [pPrice, setPPrice] = useState("");
  const [pPhone, setPPhone] = useState("");
  const [pMaps, setPMaps] = useState("");
  const [pTips, setPTips] = useState("");
  const [pLat, setPLat] = useState<number | null>(null);
  const [pLng, setPLng] = useState<number | null>(null);
  const [pMass, setPMass] = useState<MassScheduleDto>(EMPTY_MASS);
  const [resolvingLink, setResolvingLink] = useState(false);
  const [delPlace, setDelPlace] = useState<LocalGuidePlaceDto | null>(null);

  const [busy, setBusy] = useState(false);

  const allPlaces = useMemo(() => data?.places ?? [], [data?.places]);
  const allChurches = useMemo(() => allPlaces.filter((p) => p.category === "church"), [allPlaces]);

  const emergencyPlaces = useMemo(() => {
    return allPlaces.filter((p) => {
      const t = stripDiacritics(p.name);
      return t.includes("pharmacity") || t.includes("benh vien da khoa") || t.includes("cuu ho xe may");
    });
  }, [allPlaces]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of allPlaces) counts[p.category] = (counts[p.category] ?? 0) + 1;
    return counts;
  }, [allPlaces]);

  const places = useMemo(() => {
    const qNorm = stripDiacritics(search.trim());
    const maxR = radiusFilter === "all" ? null : Number(radiusFilter);
    const filtered = allPlaces.filter((p) => {
      if (catFilter !== "all" && p.category !== catFilter) return false;
      if (maxR != null) {
        const d = distanceFromDorm(p.lat, p.lng);
        if (d == null || d > maxR) return false;
      }
      if (!qNorm) return true;
      return [p.name, p.address, p.tips, p.hoursNote, p.priceNote].some((v) => v && stripDiacritics(v).includes(qNorm));
    });

    return [...filtered].sort((a, b) => {
      if (sortMode === "helpful") return b.helpfulCount - a.helpfulCount || a.name.localeCompare(b.name, "vi");
      if (sortMode === "verified") {
        const ta = a.verifiedAt ? new Date(a.verifiedAt).getTime() : 0;
        const tb = b.verifiedAt ? new Date(b.verifiedAt).getTime() : 0;
        return tb - ta || b.helpfulCount - a.helpfulCount;
      }
      const da = distanceFromDorm(a.lat, a.lng) ?? 999999;
      const db = distanceFromDorm(b.lat, b.lng) ?? 999999;
      return da - db || b.helpfulCount - a.helpfulCount;
    });
  }, [allPlaces, catFilter, radiusFilter, sortMode, search]);

  const openWifiForm = (w: WifiNetworkDto | null) => {
    setEditWifi(w);
    setWLabel(w?.label ?? "");
    setWFloor(w?.floorLabel ?? "");
    setWSsid(w?.ssid ?? "");
    setWPass(w?.password ?? "");
    setWEnc(w?.encryption ?? "WPA");
    setWNote(w?.note ?? "");
    setWActive(w?.isActive ?? true);
    setWifiModal(true);
  };

  const openPlaceForm = useCallback((p: LocalGuidePlaceDto | null, prefill?: Partial<PlaceFormPrefill>) => {
    setEditPlace(p);
    setPCat(p?.category ?? prefill?.category ?? (catFilter === "all" ? "food" : catFilter));
    setPName(p?.name ?? prefill?.name ?? "");
    setPAddress(p?.address ?? prefill?.address ?? "");
    setPDist(p?.distanceNote ?? prefill?.distanceNote ?? "");
    setPHours(p?.hoursNote ?? prefill?.hoursNote ?? "");
    setPPrice(p?.priceNote ?? prefill?.priceNote ?? "");
    setPPhone(p?.phone ?? prefill?.phone ?? "");
    setPMaps(p?.mapsUrl ?? prefill?.mapsUrl ?? "");
    setPTips(p?.tips ?? prefill?.tips ?? "");
    setPLat(p?.lat ?? prefill?.lat ?? DORM_COORDS.lat);
    setPLng(p?.lng ?? prefill?.lng ?? DORM_COORDS.lng);
    setPMass(p?.massSchedule ?? prefill?.massSchedule ?? EMPTY_MASS);
    setPlaceModal(true);
  }, [catFilter]);

  const saveWifi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const payload = {
        label: wLabel,
        floorLabel: wFloor || null,
        ssid: wSsid,
        password: wEnc === "nopass" ? null : wPass || null,
        encryption: wEnc,
        note: wNote || null,
        isActive: wActive,
      };
      if (editWifi) await localGuideApi.updateWifi(editWifi.id, payload);
      else await localGuideApi.createWifi(payload);
      await refreshLocalGuide();
      setWifiModal(false);
      showToast("success", editWifi ? "Đã cập nhật Wi-Fi." : "Đã thêm mạng Wi-Fi mới.");
    } catch (err) {
      showToast("error", errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleResolveMapsLink = async () => {
    if (!pMaps.trim()) return;
    const direct = extractCoordsFromUrl(pMaps.trim());
    if (direct) {
      setPLat(direct.lat);
      setPLng(direct.lng);
      const d = distanceFromDorm(direct.lat, direct.lng);
      if (d != null && !pDist) setPDist(`~${formatTravelBadge(d)}`);
      showToast("success", `Đã tách tọa độ: ${direct.lat}, ${direct.lng}`);
      return;
    }
    setResolvingLink(true);
    try {
      const r = await localGuideApi.resolveLink(pMaps.trim());
      setPLat(r.lat);
      setPLng(r.lng);
      const d = distanceFromDorm(r.lat, r.lng);
      if (d != null) setPDist(`~${formatTravelBadge(d)}`);
      showToast("success", `Đã lấy tọa độ từ link Google Maps (${r.lat}, ${r.lng}).`);
    } catch (err) {
      showToast("error", errorMessage(err));
    } finally {
      setResolvingLink(false);
    }
  };

  const savePlace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const hasMass = pCat === "church" && (pMass.weekday.length > 0 || pMass.saturday.length > 0 || pMass.sunday.length > 0 || !!pMass.notes);
      const computedHours = hasMass && !pHours.trim() ? formatMassScheduleSummary(pMass) : pHours;
      const computedDist = !pDist.trim() && pLat != null && pLng != null ? `~${formatTravelBadge(distanceFromDorm(pLat, pLng) ?? 0)}` : pDist;
      const payload = {
        category: pCat,
        name: pName,
        address: pAddress || null,
        distanceNote: computedDist || null,
        hoursNote: computedHours || null,
        priceNote: pPrice || null,
        phone: pPhone || null,
        mapsUrl: pMaps || null,
        tips: pTips || null,
        lat: pLat,
        lng: pLng,
        massSchedule: hasMass ? pMass : null,
      };
      if (editPlace) await localGuideApi.updatePlace(editPlace.id, payload);
      else await localGuideApi.createPlace(payload);
      await refreshLocalGuide();
      setPlaceModal(false);
      showToast("success", editPlace ? "Đã cập nhật địa điểm." : "Đã chia sẻ địa điểm mới cho cả nhà!");
    } catch (err) {
      showToast("error", errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const toggleVote = async (p: LocalGuidePlaceDto) => {
    try {
      const r = await localGuideApi.toggleVote(p.id);
      mutate(
        (cur) =>
          cur && {
            ...cur,
            places: cur.places.map((x) => (x.id === p.id ? { ...x, votedByMe: r.voted, helpfulCount: r.helpfulCount } : x)),
          },
        { revalidate: false }
      );
      setDetailPlace((cur) => (cur && cur.id === p.id ? { ...cur, votedByMe: r.voted, helpfulCount: r.helpfulCount } : cur));
    } catch (err) {
      showToast("error", errorMessage(err));
    }
  };

  const verifyPlace = async (p: LocalGuidePlaceDto) => {
    if (verifyingId) return;
    setVerifyingId(p.id);
    try {
      const r = await localGuideApi.verifyPlace(p.id);
      mutate(
        (cur) =>
          cur && {
            ...cur,
            places: cur.places.map((x) => (x.id === p.id ? { ...x, verifiedAt: r.verifiedAt, verifiedByName: r.verifiedByName } : x)),
          },
        { revalidate: false }
      );
      setDetailPlace((cur) => (cur && cur.id === p.id ? { ...cur, verifiedAt: r.verifiedAt, verifiedByName: r.verifiedByName } : cur));
      showToast("success", `Cảm ơn bạn đã xác nhận “${p.name}” vẫn đang mở cửa!`);
    } catch (err) {
      showToast("error", errorMessage(err));
    } finally {
      setVerifyingId(null);
    }
  };

  const handleShowRoute = async (p: LocalGuidePlaceDto, profile: "foot" | "driving") => {
    if (p.lat == null || p.lng == null) return;
    setSelectedId(p.id);
    if (viewMode === "grid") setViewMode("split");
    setMobilePane("map");
    try {
      const r = await localGuideApi.routePreview(p.lat, p.lng, profile);
      setRoutePreview(r);
    } catch {
      showToast("error", "Không vẽ được tuyến đường lúc này.");
    }
  };

  const handleScanArea = useCallback(
    async (center: { lat: number; lng: number; radiusM: number }) => {
      setScanning(true);
      try {
        const r = await localGuideApi.discover({
          lat: center.lat,
          lng: center.lng,
          radiusM: center.radiusM,
          category: catFilter,
        });
        setOsmPlaces(r.items);
        if (r.items.length === 0) showToast("info", "Chưa tìm thấy thêm địa điểm OpenStreetMap mới ở vùng này.");
        else showToast("success", `Đã quét thêm ${r.items.length} điểm từ OpenStreetMap (bấm vào ghim nét đứt để lưu).`);
      } catch (err) {
        showToast("error", errorMessage(err));
      } finally {
        setScanning(false);
      }
    },
    [catFilter, showToast]
  );

  const handleAddOsmPlace = useCallback(
    (o: DiscoverPlaceDto) => {
      openPlaceForm(null, {
        category: o.category,
        name: o.name,
        address: o.address ?? "",
        hoursNote: o.hoursNote ?? "",
        phone: o.phone ?? "",
        lat: o.lat,
        lng: o.lng,
        distanceNote: `~${formatTravelBadge(o.distanceM)}`,
        mapsUrl: `https://www.google.com/maps/search/?api=1&query=${o.lat},${o.lng}`,
      });
    },
    [openPlaceForm]
  );

  const handleAddSearchPin = useCallback(
    (g: GeocodeResultDto) => {
      openPlaceForm(null, {
        category: catFilter === "all" ? "other" : catFilter,
        name: g.name,
        address: g.address,
        lat: g.lat,
        lng: g.lng,
        distanceNote: `~${formatTravelBadge(g.distanceM)}`,
        mapsUrl: `https://www.google.com/maps/search/?api=1&query=${g.lat},${g.lng}`,
      });
    },
    [catFilter, openPlaceForm]
  );

  const handleImportVnChurch = useCallback(
    (d: VnChurchDetailDto) => {
      openPlaceForm(null, {
        category: "church",
        name: d.name,
        address: d.address ?? "",
        phone: d.phone ?? "",
        hoursNote: d.hoursNote ?? "",
        lat: d.lat ?? DORM_COORDS.lat,
        lng: d.lng ?? DORM_COORDS.lng,
        massSchedule: d.massSchedule ?? EMPTY_MASS,
        mapsUrl: d.lat != null && d.lng != null ? `https://www.google.com/maps/search/?api=1&query=${d.lat},${d.lng}` : "",
        tips: "Thông tin đối chiếu từ giothanhle.net.",
      });
    },
    [openPlaceForm]
  );

  const handleGeocodeSearch = async () => {
    const q = search.trim();
    if (q.length < 2) return;
    setGeoLoading(true);
    try {
      const r = await localGuideApi.geocode(q);
      setGeoResults(r.items);
      if (r.items.length === 0) showToast("info", "Không tìm thấy địa chỉ này trên bản đồ Nha Trang.");
    } catch {
      showToast("error", "Không tra cứu được bản đồ lúc này.");
    } finally {
      setGeoLoading(false);
    }
  };

  const handleShareZalo = async (p: LocalGuidePlaceDto) => {
    const url = buildDirectionsUrl(p.lat, p.lng, p.address || p.name);
    const lines = [
      `${PLACE_CATEGORY_LABEL[p.category].emoji} ${p.name}`,
      p.address ? `📍 ${p.address}` : "",
      p.hoursNote ? `🕒 ${p.hoursNote}` : "",
      p.priceNote ? `💰 ${p.priceNote}` : "",
      p.tips ? `💡 ${p.tips}` : "",
      `🗺️ Chỉ đường từ Lưu Xá: ${url}`,
    ].filter(Boolean);
    await copyTextToClipboard(lines.join("\n"));
    showToast("success", "Đã chép thông tin địa điểm để dán gửi Zalo!");
  };

  const handleSelectPlace = useCallback((p: LocalGuidePlaceDto) => {
    setSelectedId(p.id);
    setDetailPlace(p);
    if (p.lat != null && p.lng != null) {
      setFocusTarget({ lat: p.lat, lng: p.lng, zoom: 16 });
    }
  }, []);

  const renderPlaceCard = (p: LocalGuidePlaceDto, compact = false) => {
    const meta = PLACE_CATEGORY_LABEL[p.category];
    const distM = distanceFromDorm(p.lat, p.lng);
    const isSel = selectedId === p.id;
    const vBadge = verifiedLabel(p.verifiedAt);

    return (
      <div
        key={p.id}
        onClick={() => handleSelectPlace(p)}
        className={cn(
          "rounded-3xl bg-white border shadow-xs flex flex-col gap-2.5 min-w-0 cursor-pointer transition",
          compact ? "p-3.5" : "p-4 sm:p-5",
          isSel ? "border-primary ring-2 ring-primary/15 bg-purple-50/20" : "border-purple-50 hover:border-purple-200"
        )}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold"
                style={{ backgroundColor: meta.bg, color: meta.color }}
              >
                {meta.emoji} {meta.label}
              </span>
              {vBadge && !vBadge.stale && (
                <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-sky-700">
                  <CheckCircle2 className="w-3 h-3" /> Chuẩn
                </span>
              )}
            </div>
            <h3 className={cn("font-extrabold text-gray-900 mt-1.5 leading-snug", compact ? "text-xs" : "text-sm")}>{p.name}</h3>
          </div>
          {(distM != null || p.distanceNote) && (
            <span className="shrink-0 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md whitespace-nowrap">
              {distM != null ? formatDistance(distM) : p.distanceNote}
            </span>
          )}
        </div>

        <div className="space-y-1 text-[11px] text-gray-600">
          {p.address && <p className="truncate">📍 {p.address}</p>}
          {p.hoursNote && <p className={cn(compact ? "line-clamp-1" : "line-clamp-2")}>🕒 {p.hoursNote}</p>}
          {!compact && p.priceNote && <p>💰 {p.priceNote}</p>}
        </div>

        {!compact && p.tips && (
          <p className="text-[11px] text-gray-700 bg-surface-container-low/70 rounded-xl px-3 py-2 leading-relaxed italic line-clamp-2">
            “{p.tips}”
          </p>
        )}

        <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-gray-100 mt-auto" onClick={(e) => e.stopPropagation()}>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => void toggleVote(p)}
              className={cn(
                "inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold transition",
                p.votedByMe ? "bg-primary text-white" : "bg-surface-container-low text-gray-700 hover:bg-purple-50 hover:text-primary"
              )}
            >
              <ThumbsUp className="w-3 h-3" /> {p.helpfulCount}
            </button>
            <button
              type="button"
              onClick={() => void verifyPlace(p)}
              disabled={verifyingId === p.id}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 transition"
              title="Xác nhận quán vẫn mở & giá chuẩn"
            >
              <CheckCircle2 className="w-3 h-3" /> {!compact && "Còn mở"}
            </button>
          </div>
          <div className="flex items-center gap-1">
            <a
              href={buildDirectionsUrl(p.lat, p.lng, p.address || p.name)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-purple-100 text-[11px] font-bold text-primary hover:bg-purple-50 transition"
            >
              Chỉ đường <ExternalLink className="w-3 h-3" />
            </a>
            {p.canEdit && (
              <button
                type="button"
                onClick={() => openPlaceForm(p)}
                className="p-1.5 rounded-lg text-gray-500 hover:text-primary hover:bg-purple-50 transition"
                title="Sửa thông tin"
              >
                <Pencil className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col w-full gap-5">
      {/* HEADER */}
      <div className="page-head bg-white p-5 sm:p-6 rounded-3xl border border-purple-50 shadow-xs">
        <div>
          <div className="text-xs text-primary font-bold uppercase tracking-wider mb-1 flex items-center gap-1.5">
            <Compass className="w-4 h-4" />
            <span>Bản đồ đời sống sinh viên · Lưu Xá Phanxicô</span>
          </div>
          <h1 className="text-2xl lg:text-3xl font-extrabold text-gray-900 tracking-tight">Cẩm Nang &amp; QR Wi-Fi</h1>
          <p className="text-sm text-gray-500 mt-1">
            Kết nối Wi-Fi các tầng, bản đồ tương tác {allPlaces.length} địa điểm Nha Trang ({allChurches.length}/21 nhà thờ) và tra cứu giờ lễ toàn quốc.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-amber-200 bg-amber-50 text-amber-800 text-xs font-bold hover:bg-amber-100 transition"
          >
            <Dices className="w-4 h-4" /> Hôm nay ăn gì?
          </button>
          <a
            href={buildDirectionsUrl(DORM_COORDS.lat, DORM_COORDS.lng, DORM_COORDS.name)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-purple-200 bg-purple-50/60 text-primary text-xs font-bold hover:bg-purple-100 transition"
          >
            <MapPin className="w-4 h-4" /> Vị trí Lưu Xá
          </a>
          {data?.canManageWifi && (
            <button
              type="button"
              onClick={() => openWifiForm(null)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-purple-200 bg-white text-primary text-xs font-bold hover:bg-purple-50 transition"
            >
              <Wifi className="w-4 h-4" /> + Thêm Wi-Fi
            </button>
          )}
          <button
            type="button"
            onClick={() => openPlaceForm(null)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-primary hover:bg-primary-container text-white text-xs font-bold shadow-md shadow-primary/20 transition"
          >
            <Plus className="w-4 h-4" /> Gợi ý địa điểm
          </button>
        </div>
      </div>

      {/* WI-FI SECTION (có thể thu gọn) */}
      <section className="space-y-3">
        <button
          type="button"
          onClick={() => setWifiExpanded((v) => !v)}
          className="w-full flex items-center justify-between gap-2 text-left"
        >
          <h2 className="text-base font-extrabold text-gray-900 flex items-center gap-2">
            <Wifi className="w-4 h-4 text-primary" /> Wi-Fi Lưu Xá ({data?.wifis.length ?? 0})
          </h2>
          <span className="inline-flex items-center gap-1 text-xs font-bold text-gray-500 hover:text-primary">
            {wifiExpanded ? "Thu gọn" : "Mở rộng"}
            {wifiExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </span>
        </button>

        {wifiExpanded && (
          isLoading && !data ? (
            <div className="rounded-3xl bg-white p-6 border border-purple-50 text-xs text-gray-400">Đang tải thông tin Wi-Fi…</div>
          ) : (data?.wifis.length ?? 0) === 0 ? (
            <div className="rounded-3xl bg-white p-6 border border-dashed border-purple-200 text-xs text-gray-500">
              Chưa có mạng Wi-Fi nào được khai báo.{data?.canManageWifi ? " Bấm “+ Thêm Wi-Fi” để tạo mã QR." : ""}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {data!.wifis.map((w) => (
                <WifiCard
                  key={w.id}
                  w={w}
                  canManage={data!.canManageWifi}
                  onEdit={() => openWifiForm(w)}
                  onDelete={() => setDelWifi(w)}
                  onShowQr={() => setQrWifi(w)}
                />
              ))}
            </div>
          )
        )}
      </section>

      {/* DẢI KHẨN CẤP 1 CHẠM */}
      {emergencyPlaces.length > 0 && (
        <section className="rounded-3xl bg-rose-50/70 border border-rose-100 p-3.5 flex flex-col xl:flex-row xl:items-center gap-2.5">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-rose-700 shrink-0 px-1">
            <ShieldAlert className="w-4 h-4" /> Khẩn cấp 1 chạm:
          </div>
          <div className="flex flex-wrap gap-2">
            {emergencyPlaces.map((ep) => (
              <button
                key={ep.id}
                type="button"
                onClick={() => handleSelectPlace(ep)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-rose-200 text-[11px] font-bold text-rose-800 hover:bg-rose-100/60 transition"
              >
                <span>{PLACE_CATEGORY_LABEL[ep.category].emoji}</span>
                <span>{ep.name.replace("Nhà thuốc ", "").replace(" — Mường Thanh Viễn Triều", " (23:30)")}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* LOCAL PLACES EXPLORER */}
      <section className="space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-3">
          <div className="space-y-0.5">
            <h2 className="text-lg font-extrabold text-gray-900 flex items-center gap-2">
              <MapPin className="w-5 h-5 text-primary" /> Quanh Lưu Xá có gì? ({places.length})
            </h2>
            <p className="text-xs text-gray-500">
              Bấm ghim trên bản đồ để xem chi tiết, vẽ tuyến đường từ Lưu Xá, quét thêm điểm quanh vùng hoặc bấm <b>Còn mở</b> để giữ dữ liệu mới nhất.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowMassFinder((v) => !v)}
              className={cn(
                "inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition",
                showMassFinder || catFilter === "church"
                  ? "bg-primary text-white border-primary shadow-xs"
                  : "bg-white border-purple-200 text-primary hover:bg-purple-50"
              )}
            >
              <Sparkles className="w-3.5 h-3.5" /> Tìm giờ lễ &amp; Toàn quốc
            </button>

            <div className="inline-flex p-1 rounded-xl bg-gray-100 gap-0.5">
              <button
                type="button"
                onClick={() => setViewMode("split")}
                className={cn("inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition", viewMode === "split" ? "bg-white text-primary shadow-xs" : "text-gray-600")}
                title="Bản đồ + Danh sách"
              >
                <MapIcon className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Bản đồ</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("map")}
                className={cn("inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition", viewMode === "map" ? "bg-white text-primary shadow-xs" : "text-gray-600")}
                title="Mở rộng toàn bản đồ"
              >
                <span>Toàn bản đồ</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                className={cn("inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition", viewMode === "grid" ? "bg-white text-primary shadow-xs" : "text-gray-600")}
                title="Lưới thẻ"
              >
                <LayoutGrid className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Lưới</span>
              </button>
            </div>
          </div>
        </div>

        {/* Smart Mass Finder & Nhà thờ toàn quốc */}
        {(showMassFinder || catFilter === "church") && (
          <MassFinderPanel
            churches={allChurches}
            onSelectChurch={handleSelectPlace}
            onImportVnChurch={handleImportVnChurch}
          />
        )}

        {/* Thanh Tìm kiếm lai + Bán kính + Sắp xếp */}
        <div className="rounded-3xl bg-white border border-purple-50 p-3.5 shadow-xs space-y-3">
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-2.5 items-center">
            <div className="xl:col-span-5 flex gap-1.5">
              <div className="flex-1 min-w-0">
                <CustomInput
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    if (!e.target.value.trim()) {
                      setGeoResults([]);
                      setSearchPin(null);
                    }
                  }}
                  placeholder="Tìm nhà thờ, quán cơm, đường phố Nha Trang…"
                  leftIcon={<Search className="w-4 h-4" />}
                />
              </div>
              <button
                type="button"
                onClick={() => void handleGeocodeSearch()}
                disabled={geoLoading || search.trim().length < 2}
                title="Tìm địa chỉ ngoài danh sách trên bản đồ Nha Trang"
                className="shrink-0 px-3 rounded-xl border border-purple-200 bg-purple-50/70 text-primary text-[11px] font-bold hover:bg-purple-100 disabled:opacity-50"
              >
                {geoLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Tìm bản đồ"}
              </button>
            </div>

            <div className="xl:col-span-3">
              <CustomSelect<RadiusFilter>
                value={radiusFilter}
                onChange={setRadiusFilter}
                options={[
                  { value: "all", label: "Mọi khoảng cách" },
                  { value: "700", label: "Đi bộ được (≤ 700 m)" },
                  { value: "2000", label: "Gần nhà (≤ 2 km)" },
                  { value: "5000", label: "Trong bán kính ≤ 5 km" },
                ]}
              />
            </div>

            <div className="xl:col-span-2">
              <CustomSelect<SortMode>
                value={sortMode}
                onChange={setSortMode}
                options={[
                  { value: "nearest", label: "Gần Lưu Xá nhất" },
                  { value: "helpful", label: "Hữu ích nhất" },
                  { value: "verified", label: "Mới kiểm chứng" },
                ]}
              />
            </div>

            <div className="xl:col-span-2 flex items-center justify-between xl:justify-end gap-2 text-xs font-semibold text-gray-600 px-1">
              <span>Vòng bán kính</span>
              <CustomToggle checked={showRings} onChange={setShowRings} />
            </div>
          </div>

          {/* Kết quả Geocode địa chỉ ngoài danh sách */}
          {geoResults.length > 0 && (
            <div className="pt-2 border-t border-purple-50 space-y-1.5">
              <div className="text-[11px] font-bold text-amber-700 flex items-center justify-between">
                <span>🔎 Kết quả địa chỉ trên bản đồ Nha Trang ({geoResults.length})</span>
                <button type="button" onClick={() => setGeoResults([])} className="text-gray-400 hover:text-gray-600">
                  Đóng
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {geoResults.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => {
                      setSearchPin(g);
                      if (viewMode === "grid") setViewMode("split");
                      setMobilePane("map");
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] font-semibold text-amber-900 hover:bg-amber-100 transition"
                  >
                    <MapPin className="w-3 h-3" />
                    <span className="truncate max-w-[200px]">{g.name}</span>
                    <span className="text-amber-700 font-bold">({formatDistance(g.distanceM)})</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Bộ lọc danh mục */}
          <div className="flex gap-1.5 overflow-x-auto pb-0.5 custom-scroll">
            <button
              type="button"
              onClick={() => setCatFilter("all")}
              className={cn(
                "px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition shrink-0",
                catFilter === "all" ? "bg-primary text-white shadow-xs" : "bg-surface-container-low text-gray-700 hover:bg-purple-50"
              )}
            >
              Tất cả ({allPlaces.length})
            </button>
            {PLACE_CATEGORIES.map((c) => {
              const m = PLACE_CATEGORY_LABEL[c];
              const active = catFilter === c;
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCatFilter(c)}
                  className={cn(
                    "px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition shrink-0 border",
                    active ? "text-white shadow-xs border-transparent" : "bg-white border-purple-100 text-gray-700 hover:bg-purple-50"
                  )}
                  style={active ? { backgroundColor: m.color } : undefined}
                >
                  {m.emoji} {m.label} ({categoryCounts[c] ?? 0})
                </button>
              );
            })}
          </div>
        </div>

        {/* Mobile pane switcher khi ở chế độ split */}
        {viewMode === "split" && (
          <div className="xl:hidden flex p-1 rounded-xl bg-gray-100 gap-1">
            <button
              type="button"
              onClick={() => setMobilePane("map")}
              className={cn("flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold", mobilePane === "map" ? "bg-white text-primary shadow-xs" : "text-gray-600")}
            >
              <MapIcon className="w-3.5 h-3.5" /> Bản đồ
            </button>
            <button
              type="button"
              onClick={() => setMobilePane("list")}
              className={cn("flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold", mobilePane === "list" ? "bg-white text-primary shadow-xs" : "text-gray-600")}
            >
              <List className="w-3.5 h-3.5" /> Danh sách ({places.length})
            </button>
          </div>
        )}

        {/* KHU VỰC HIỂN THỊ CHÍNH */}
        {viewMode === "split" ? (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
            <div className={cn("xl:col-span-5 space-y-3 xl:max-h-[640px] xl:overflow-y-auto xl:pr-1 custom-scroll", mobilePane === "map" && "hidden xl:block")}>
              {places.length === 0 ? (
                <div className="rounded-3xl bg-white p-8 border border-dashed border-purple-200 text-center text-xs text-gray-500">
                  Không có địa điểm khớp bộ lọc. Thử mở rộng bán kính hoặc bấm “Tìm bản đồ” để tra địa chỉ ngoài danh sách.
                </div>
              ) : (
                places.map((p) => renderPlaceCard(p, true))
              )}
            </div>
            <div className={cn("xl:col-span-7 xl:sticky xl:top-20", mobilePane === "list" && "hidden xl:block")}>
              <LocalGuideMap
                places={places}
                osmPlaces={osmPlaces}
                selectedId={selectedId}
                onSelectPlace={handleSelectPlace}
                onAddOsmPlace={handleAddOsmPlace}
                onScanArea={(c) => void handleScanArea(c)}
                scanning={scanning}
                showRings={showRings}
                routePreview={routePreview}
                onClearRoute={() => setRoutePreview(null)}
                focusTarget={focusTarget}
                searchPin={searchPin}
                onAddSearchPin={handleAddSearchPin}
                className="h-[520px] xl:h-[640px]"
              />
            </div>
          </div>
        ) : viewMode === "map" ? (
          <LocalGuideMap
            places={places}
            osmPlaces={osmPlaces}
            selectedId={selectedId}
            onSelectPlace={handleSelectPlace}
            onAddOsmPlace={handleAddOsmPlace}
            onScanArea={(c) => void handleScanArea(c)}
            scanning={scanning}
            showRings={showRings}
            routePreview={routePreview}
            onClearRoute={() => setRoutePreview(null)}
            focusTarget={focusTarget}
            searchPin={searchPin}
            onAddSearchPin={handleAddSearchPin}
            className="h-[560px] xl:h-[680px]"
          />
        ) : places.length === 0 ? (
          <div className="rounded-3xl bg-white p-8 border border-dashed border-purple-200 text-center text-xs text-gray-500">
            Chưa có địa điểm nào khớp bộ lọc. Anh em bấm <b>“Gợi ý địa điểm”</b> để chia sẻ thêm nhé!
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">{places.map((p) => renderPlaceCard(p, false))}</div>
        )}
      </section>

      {/* DRAWER CHI TIẾT ĐỊA ĐIỂM */}
      <PlaceDetailDrawer
        place={detailPlace}
        onClose={() => setDetailPlace(null)}
        onToggleVote={(p) => void toggleVote(p)}
        onVerify={(p) => void verifyPlace(p)}
        onShowRoute={(p, profile) => void handleShowRoute(p, profile)}
        onCopyAddress={async (txt) => {
          await copyTextToClipboard(txt);
          showToast("success", "Đã sao chép địa chỉ!");
        }}
        onShareZalo={(p) => void handleShareZalo(p)}
        onEdit={(p) => openPlaceForm(p)}
        onDelete={(p) => setDelPlace(p)}
        verifying={!!verifyingId && verifyingId === detailPlace?.id}
      />

      {/* HỘP THOẠI HÔM NAY ĂN GÌ / ĐI ĐÂU */}
      <WhatToEatModal
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        places={allPlaces}
        onPickFocus={(p) => {
          if (viewMode === "grid") setViewMode("split");
          setMobilePane("map");
          handleSelectPlace(p);
        }}
      />

      {/* QR ZOOM DRAWER */}
      <MobileDrawer
        open={!!qrWifi}
        onOpenChange={(o) => !o && setQrWifi(null)}
        title={qrWifi ? `Wi-Fi: ${qrWifi.label}` : "Mã QR Wi-Fi"}
        subtitle={qrWifi ? `Mở camera điện thoại quét mã để tự động kết nối mạng ${qrWifi.ssid}` : undefined}
        maxWidthClass="sm:max-w-sm"
      >
        {qrWifi && (
          <div className="flex flex-col items-center gap-4 text-center">
            <div className="p-4 rounded-3xl bg-[#ffffff] border border-purple-100 shadow-xs">
              {qrBigUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={qrBigUrl} alt={`QR Wi-Fi ${qrWifi.ssid}`} className="w-56 h-56 object-contain" />
              ) : (
                <div className="w-56 h-56 flex items-center justify-center text-xs text-gray-400">Đang tạo mã QR…</div>
              )}
            </div>
            <div className="w-full rounded-2xl bg-surface-container-low p-3 text-xs space-y-1">
              <p>Tên mạng: <b className="font-mono text-gray-900">{qrWifi.ssid}</b></p>
              {qrWifi.password && <p>Mật khẩu: <b className="font-mono text-gray-900">{qrWifi.password}</b></p>}
              {qrWifi.note && <p className="text-gray-500 pt-1">{qrWifi.note}</p>}
            </div>
          </div>
        )}
      </MobileDrawer>

      {/* WIFI FORM */}
      <MobileDrawer open={wifiModal} onOpenChange={setWifiModal} title={editWifi ? "Sửa mạng Wi-Fi" : "Thêm mạng Wi-Fi mới"}>
        <form onSubmit={saveWifi} className="space-y-3.5">
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Tên hiển thị *</label>
            <CustomInput value={wLabel} onChange={(e) => setWLabel(e.target.value)} placeholder="VD: Wi-Fi Tầng 2 · Phòng học" required />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Khu vực / Tầng</label>
              <CustomInput value={wFloor} onChange={(e) => setWFloor(e.target.value)} placeholder="VD: Tầng 1, Tầng 2" />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Bảo mật</label>
              <CustomSelect value={wEnc} onChange={(v) => setWEnc(v)} options={ENC_OPTIONS} />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Tên mạng (SSID) *</label>
            <CustomInput value={wSsid} onChange={(e) => setWSsid(e.target.value)} placeholder="Tên Wi-Fi chính xác" required />
          </div>
          {wEnc !== "nopass" && (
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Mật khẩu Wi-Fi</label>
              <CustomInput value={wPass} onChange={(e) => setWPass(e.target.value)} placeholder="Mật khẩu kết nối" />
            </div>
          )}
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Ghi chú</label>
            <CustomInput value={wNote} onChange={(e) => setWNote(e.target.value)} placeholder="VD: Băng tần 5GHz, dùng cho phòng học" />
          </div>
          <div className="flex items-center justify-between pt-1">
            <span className="text-xs font-semibold text-gray-700">Hiển thị cho thành viên</span>
            <CustomToggle checked={wActive} onChange={setWActive} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setWifiModal(false)} className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-700">
              Hủy
            </button>
            <button type="submit" disabled={busy} className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold disabled:opacity-60">
              {busy ? "Đang lưu…" : "Lưu Wi-Fi"}
            </button>
          </div>
        </form>
      </MobileDrawer>

      {/* PLACE FORM (có MiniPinPicker, tự lấy tọa độ link Maps & MassScheduleEditor) */}
      <MobileDrawer
        open={placeModal}
        onOpenChange={setPlaceModal}
        title={editPlace ? "Cập nhật địa điểm" : "Gợi ý địa điểm quanh Lưu Xá"}
        maxWidthClass="sm:max-w-xl"
      >
        <form onSubmit={savePlace} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Danh mục *</label>
              <CustomSelect value={pCat} onChange={(v) => setPCat(v)} options={CAT_OPTIONS} />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Số điện thoại</label>
              <CustomInput value={pPhone} onChange={(e) => setPPhone(e.target.value)} placeholder="VD: 0258 3836 970" leftIcon={<Phone className="w-3.5 h-3.5" />} />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Tên địa điểm *</label>
            <CustomInput value={pName} onChange={(e) => setPName(e.target.value)} placeholder="VD: Giáo xứ Chợ Mới / Quán cơm Cô Ba" required />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Địa chỉ</label>
            <CustomInput value={pAddress} onChange={(e) => setPAddress(e.target.value)} placeholder="Số nhà, tên đường…" />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Link Google Maps (tự tách tọa độ)</label>
            <div className="flex gap-2">
              <div className="flex-1 min-w-0">
                <CustomInput value={pMaps} onChange={(e) => setPMaps(e.target.value)} placeholder="https://maps.app.goo.gl/..." />
              </div>
              <button
                type="button"
                onClick={() => void handleResolveMapsLink()}
                disabled={resolvingLink || !pMaps.trim()}
                className="shrink-0 px-3 rounded-xl border border-purple-200 bg-purple-50 text-primary text-xs font-bold hover:bg-purple-100 disabled:opacity-50"
              >
                {resolvingLink ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Lấy tọa độ"}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Ghim vị trí trên bản đồ mini</label>
            <MiniPinPicker
              lat={pLat}
              lng={pLng}
              onChange={({ lat, lng }) => {
                setPLat(lat);
                setPLng(lng);
              }}
            />
          </div>

          {pCat === "church" && <MassScheduleEditor value={pMass} onChange={setPMass} />}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Khoảng cách (tự tính nếu bỏ trống)</label>
              <CustomInput value={pDist} onChange={(e) => setPDist(e.target.value)} placeholder="VD: Đi bộ 5 phút / 700m" />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Mức giá tham khảo</label>
              <CustomInput value={pPrice} onChange={(e) => setPPrice(e.target.value)} placeholder="VD: 25k–35k" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Giờ mở cửa / Tóm tắt giờ Thánh lễ</label>
            <CustomTextarea
              value={pHours}
              onChange={(e) => setPHours(e.target.value)}
              rows={2}
              maxLength={260}
              placeholder="VD: Ngày thường: 04:45, 17:00 · Chúa Nhật: 05:00, 07:00, 16:30, 18:30"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Kinh nghiệm / Ghi chú cho anh em</label>
            <CustomTextarea value={pTips} onChange={(e) => setPTips(e.target.value)} rows={2} placeholder="VD: Quán uy tín, thêm cơm miễn phí; gửi xe bên hông…" />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setPlaceModal(false)} className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-700">
              Hủy
            </button>
            <button type="submit" disabled={busy} className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold disabled:opacity-60">
              {busy ? "Đang lưu…" : "Lưu địa điểm"}
            </button>
          </div>
        </form>
      </MobileDrawer>

      <ConfirmDialog
        isOpen={!!delWifi}
        onClose={() => setDelWifi(null)}
        onConfirm={async () => {
          if (!delWifi) return;
          await localGuideApi.deleteWifi(delWifi.id);
          await refreshLocalGuide();
          setDelWifi(null);
          showToast("success", "Đã xóa mạng Wi-Fi.");
        }}
        title="Xóa mạng Wi-Fi?"
        message={`Xóa “${delWifi?.label ?? ""}” khỏi danh sách Wi-Fi của Lưu Xá?`}
        confirmText="Xóa"
      />
      <ConfirmDialog
        isOpen={!!delPlace}
        onClose={() => setDelPlace(null)}
        onConfirm={async () => {
          if (!delPlace) return;
          await localGuideApi.deletePlace(delPlace.id);
          await refreshLocalGuide();
          setDelPlace(null);
          showToast("success", "Đã xóa địa điểm.");
        }}
        title="Xóa địa điểm?"
        message={`Xóa “${delPlace?.name ?? ""}” khỏi cẩm nang?`}
        confirmText="Xóa"
      />
    </div>
  );
}

interface PlaceFormPrefill {
  category: PlaceCategory;
  name: string;
  address: string;
  distanceNote: string;
  hoursNote: string;
  priceNote: string;
  phone: string;
  mapsUrl: string;
  tips: string;
  lat: number;
  lng: number;
  massSchedule: MassScheduleDto;
}
