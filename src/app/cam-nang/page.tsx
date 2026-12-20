"use client";

import React, { useMemo, useState } from "react";
import {
  Compass,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  MapPin,
  Pencil,
  Plus,
  QrCode,
  Search,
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
  PLACE_CATEGORIES,
  PLACE_CATEGORY_LABEL,
  type LocalGuidePlaceDto,
  type PlaceCategory,
  type WifiEncryption,
  type WifiNetworkDto,
} from "@/lib/types/local-guide";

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
        <button
          type="button"
          onClick={onShowQr}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline"
        >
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

export default function CamNangPage() {
  const { showToast } = useApp();
  const { session } = useSession();
  const { data, isLoading, mutate } = useLocalGuide(!!session?.member);

  const [catFilter, setCatFilter] = useState<PlaceCategory | "all">("all");
  const [search, setSearch] = useState("");
  const [qrWifi, setQrWifi] = useState<WifiNetworkDto | null>(null);
  const qrBigUrl = useQrDataUrl(qrWifi ? wifiQrPayload(qrWifi) : null, 320);

  // Modal Wi-Fi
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
  const [pMaps, setPMaps] = useState("");
  const [pTips, setPTips] = useState("");
  const [delPlace, setDelPlace] = useState<LocalGuidePlaceDto | null>(null);

  const [busy, setBusy] = useState(false);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of data?.places ?? []) {
      counts[p.category] = (counts[p.category] ?? 0) + 1;
    }
    return counts;
  }, [data?.places]);

  const places = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data?.places ?? []).filter(
      (p) =>
        (catFilter === "all" || p.category === catFilter) &&
        (!q || [p.name, p.address, p.tips, p.hoursNote].some((v) => v && v.toLowerCase().includes(q)))
    );
  }, [data?.places, catFilter, search]);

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

  const openPlaceForm = (p: LocalGuidePlaceDto | null) => {
    setEditPlace(p);
    setPCat(p?.category ?? "food");
    setPName(p?.name ?? "");
    setPAddress(p?.address ?? "");
    setPDist(p?.distanceNote ?? "");
    setPHours(p?.hoursNote ?? "");
    setPPrice(p?.priceNote ?? "");
    setPMaps(p?.mapsUrl ?? "");
    setPTips(p?.tips ?? "");
    setPlaceModal(true);
  };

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

  const savePlace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const payload = {
        category: pCat,
        name: pName,
        address: pAddress || null,
        distanceNote: pDist || null,
        hoursNote: pHours || null,
        priceNote: pPrice || null,
        mapsUrl: pMaps || null,
        tips: pTips || null,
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
    } catch (err) {
      showToast("error", errorMessage(err));
    }
  };

  return (
    <div className="flex flex-col w-full gap-6">
      <div className="page-head bg-white p-5 sm:p-6 rounded-3xl border border-purple-50 shadow-xs">
        <div>
          <div className="text-xs text-primary font-bold uppercase tracking-wider mb-1 flex items-center gap-1.5">
            <Compass className="w-4 h-4" />
            <span>Đời sống sinh viên · Lưu Xá Phanxicô</span>
          </div>
          <h1 className="text-2xl lg:text-3xl font-extrabold text-gray-900 tracking-tight">Cẩm Nang &amp; QR Wi-Fi</h1>
          <p className="text-sm text-gray-500 mt-1">Kết nối Wi-Fi các tầng bằng mã QR và bản đồ quán quen, giờ lễ nhà thờ, tiệm sửa xe, photo quanh lưu xá.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            href="https://www.google.com/maps/search/?api=1&query=12.2704229,109.2016607"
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

      {/* WI-FI SECTION */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-extrabold text-gray-900 flex items-center gap-2">
            <Wifi className="w-4 h-4 text-primary" /> Wi-Fi Lưu Xá (quét QR kết nối nhanh)
          </h2>
        </div>
        {isLoading && !data ? (
          <div className="rounded-3xl bg-white p-6 border border-purple-50 text-xs text-gray-400">Đang tải thông tin Wi-Fi…</div>
        ) : (data?.wifis.length ?? 0) === 0 ? (
          <div className="rounded-3xl bg-white p-6 border border-dashed border-purple-200 text-xs text-gray-500">
            Chưa có mạng Wi-Fi nào được khai báo.{data?.canManageWifi ? " Bấm “+ Thêm Wi-Fi” để tạo mã QR cho anh em tân sinh viên quét nhanh." : ""}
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
        )}
      </section>

      {/* LOCAL PLACES SECTION */}
      <section className="space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h2 className="text-base font-extrabold text-gray-900 flex items-center gap-2">
              <MapPin className="w-4 h-4 text-primary" /> Quanh Lưu Xá có gì? ({places.length})
            </h2>
            <p className="text-[11px] text-gray-500">
              Anh em có thể bấm <b>Sửa</b> ở bất kỳ địa điểm nào để cập nhật giờ Thánh lễ, giá cả hoặc số điện thoại mới nhất.
            </p>
          </div>
          <div className="w-full xl:w-72">
            <CustomInput
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm nhà thờ, quán cơm, sửa xe…"
              leftIcon={<Search className="w-4 h-4" />}
            />
          </div>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1 custom-scroll">
          <button
            type="button"
            onClick={() => setCatFilter("all")}
            className={cn(
              "px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition shrink-0",
              catFilter === "all" ? "bg-primary text-white shadow-xs" : "bg-white border border-purple-100 text-gray-700 hover:bg-purple-50"
            )}
          >
            Tất cả ({data?.places.length ?? 0})
          </button>
          {PLACE_CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCatFilter(c)}
              className={cn(
                "px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition shrink-0",
                catFilter === c ? "bg-primary text-white shadow-xs" : "bg-white border border-purple-100 text-gray-700 hover:bg-purple-50"
              )}
            >
              {PLACE_CATEGORY_LABEL[c].emoji} {PLACE_CATEGORY_LABEL[c].label} ({categoryCounts[c] ?? 0})
            </button>
          ))}
        </div>

        {places.length === 0 ? (
          <div className="rounded-3xl bg-white p-8 border border-dashed border-purple-200 text-center text-xs text-gray-500">
            Chưa có địa điểm nào khớp bộ lọc. Anh em bấm <b>“Gợi ý địa điểm”</b> để chia sẻ quán ngon, giờ lễ nhà thờ gần lưu xá nhé!
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {places.map((p) => {
              const meta = PLACE_CATEGORY_LABEL[p.category];
              return (
                <div key={p.id} className="rounded-3xl bg-white border border-purple-50 p-5 shadow-xs flex flex-col gap-3 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-purple-50 text-primary text-[11px] font-bold">
                        {meta.emoji} {meta.label}
                      </span>
                      <h3 className="text-sm font-extrabold text-gray-900 mt-1.5 leading-snug">{p.name}</h3>
                    </div>
                    {p.distanceNote && (
                      <span className="shrink-0 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                        {p.distanceNote}
                      </span>
                    )}
                  </div>

                  <div className="space-y-1 text-xs text-gray-600">
                    {p.address && <p className="break-words">📍 {p.address}</p>}
                    {p.hoursNote && <p className="break-words">🕒 {p.hoursNote}</p>}
                    {p.priceNote && <p className="break-words">💰 {p.priceNote}</p>}
                  </div>

                  {p.tips && (
                    <p className="text-xs text-gray-700 bg-surface-container-low/70 rounded-xl px-3 py-2 leading-relaxed italic">
                      “{p.tips}”
                    </p>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-gray-100 mt-auto">
                    <button
                      type="button"
                      onClick={() => void toggleVote(p)}
                      className={cn(
                        "inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold transition",
                        p.votedByMe ? "bg-primary text-white" : "bg-surface-container-low text-gray-700 hover:bg-purple-50 hover:text-primary"
                      )}
                    >
                      <ThumbsUp className="w-3.5 h-3.5" />
                      Hữu ích ({p.helpfulCount})
                    </button>

                    <div className="flex items-center gap-1">
                      {p.mapsUrl && (
                        <a
                          href={p.mapsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-purple-100 text-xs font-bold text-primary hover:bg-purple-50 transition"
                        >
                          Bản đồ <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      {p.canEdit && (
                        <button
                          type="button"
                          onClick={() => openPlaceForm(p)}
                          className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl text-xs font-bold text-gray-600 hover:text-primary hover:bg-purple-50 transition"
                          title="Cập nhật thông tin địa điểm này"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Sửa</span>
                        </button>
                      )}
                      {p.canDelete && (
                        <button
                          type="button"
                          onClick={() => setDelPlace(p)}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-rose-600 hover:bg-rose-50"
                          title="Xóa"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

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
      <MobileDrawer
        open={wifiModal}
        onOpenChange={setWifiModal}
        title={editWifi ? "Sửa mạng Wi-Fi" : "Thêm mạng Wi-Fi mới"}
      >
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

      {/* PLACE FORM */}
      <MobileDrawer
        open={placeModal}
        onOpenChange={setPlaceModal}
        title={editPlace ? "Cập nhật địa điểm" : "Gợi ý địa điểm quanh Lưu Xá"}
      >
        <form onSubmit={savePlace} className="space-y-3.5">
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Danh mục *</label>
            <CustomSelect value={pCat} onChange={(v) => setPCat(v)} options={CAT_OPTIONS} />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Tên địa điểm *</label>
            <CustomInput value={pName} onChange={(e) => setPName(e.target.value)} placeholder="VD: Giáo xứ Chợ Mới / Quán cơm Cô Ba" required />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Địa chỉ</label>
            <CustomInput value={pAddress} onChange={(e) => setPAddress(e.target.value)} placeholder="Số nhà, tên đường…" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Khoảng cách</label>
              <CustomInput value={pDist} onChange={(e) => setPDist(e.target.value)} placeholder="VD: Đi bộ 5 phút / 700m" />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Mức giá tham khảo</label>
              <CustomInput value={pPrice} onChange={(e) => setPPrice(e.target.value)} placeholder="VD: 25k–35k" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Giờ mở cửa / Giờ Thánh lễ</label>
            <CustomTextarea
              value={pHours}
              onChange={(e) => setPHours(e.target.value)}
              rows={2}
              maxLength={260}
              placeholder="VD: Ngày thường: 04:45, 17:00 · Chúa Nhật: 05:00, 07:00, 16:30, 18:30"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Link Google Maps (nếu có)</label>
            <CustomInput value={pMaps} onChange={(e) => setPMaps(e.target.value)} placeholder="https://maps.app.goo.gl/..." />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Kinh nghiệm / Ghi chú cho anh em</label>
            <CustomTextarea value={pTips} onChange={(e) => setPTips(e.target.value)} rows={3} placeholder="VD: Sửa xe uy tín, không vẽ bệnh; quán cơm được thêm cơm miễn phí…" />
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
