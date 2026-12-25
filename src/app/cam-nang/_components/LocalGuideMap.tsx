"use client";

import React, { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Crosshair, Layers, Loader2, Radar, Route, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { AREA_PRESETS, DORM_COORDS, formatDistance } from "@/lib/local-guide-geo";
import {
  PLACE_CATEGORY_LABEL,
  type DiscoverPlaceDto,
  type GeocodeResultDto,
  type LocalGuidePlaceDto,
  type RoutePreviewDto,
} from "@/lib/types/local-guide";

const TILE_STREET = "https://{s}.tile.openstreetmap.fr/osmfr/{z}/{x}/{y}.png";
const TILE_SATELLITE = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
const ATTR_STREET = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
const ATTR_SATELLITE = 'Tiles &copy; <a href="https://www.esri.com/">Esri</a>';

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);
}

function createDormIcon() {
  return L.divIcon({
    className: "luuxa-dorm-marker",
    iconSize: [38, 38],
    iconAnchor: [19, 19],
    html: `
      <div style="position:relative;width:38px;height:38px;display:flex;align-items:center;justify-content:center;">
        <span class="luuxa-dorm-pulse" style="position:absolute;inset:0;border-radius:9999px;background:#6d28d9;"></span>
        <div style="position:relative;width:32px;height:32px;border-radius:9999px;background:#6d28d9;border:3px solid #ffffff;box-shadow:0 4px 12px rgba(109,40,217,0.45);display:flex;align-items:center;justify-content:center;font-size:15px;">🏠</div>
      </div>`,
  });
}

function createPlaceIcon(emoji: string, color: string, selected: boolean) {
  const size = selected ? 38 : 30;
  return L.divIcon({
    className: "luuxa-place-marker",
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
    html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${selected ? color : "#ffffff"};border:${selected ? "3px solid #ffffff" : `2.5px solid ${color}`};box-shadow:${selected ? `0 0 0 4px ${color}44, 0 8px 18px rgba(0,0,0,0.28)` : "0 3px 10px rgba(0,0,0,0.18)"};display:flex;align-items:center;justify-content:center;font-size:${selected ? 18 : 14}px;transition:transform 150ms ease;cursor:pointer;">${emoji}</div>`,
  });
}

function createOsmIcon(emoji: string, color: string) {
  return L.divIcon({
    className: "luuxa-osm-marker",
    iconSize: [26, 26],
    iconAnchor: [13, 13],
    popupAnchor: [0, -13],
    html: `<div style="width:26px;height:26px;border-radius:9999px;background:#ffffff;border:2px dashed ${color};box-shadow:0 2px 6px rgba(0,0,0,0.14);display:flex;align-items:center;justify-content:center;font-size:12px;opacity:0.92;cursor:pointer;">${emoji}</div>`,
  });
}

function createSearchPinIcon() {
  return L.divIcon({
    className: "luuxa-search-marker",
    iconSize: [34, 34],
    iconAnchor: [17, 17],
    html: `<div style="width:34px;height:34px;border-radius:9999px;background:#f59e0b;border:3px solid #ffffff;box-shadow:0 4px 12px rgba(245,158,11,0.45);display:flex;align-items:center;justify-content:center;font-size:16px;">🔎</div>`,
  });
}

export interface LocalGuideMapProps {
  places: LocalGuidePlaceDto[];
  osmPlaces: DiscoverPlaceDto[];
  selectedId: string | null;
  onSelectPlace: (p: LocalGuidePlaceDto) => void;
  onAddOsmPlace: (p: DiscoverPlaceDto) => void;
  onScanArea: (center: { lat: number; lng: number; radiusM: number }) => void;
  scanning?: boolean;
  showRings?: boolean;
  routePreview: RoutePreviewDto | null;
  onClearRoute: () => void;
  focusTarget?: { lat: number; lng: number; zoom?: number; label?: string } | null;
  searchPin?: GeocodeResultDto | null;
  onAddSearchPin?: (g: GeocodeResultDto) => void;
  className?: string;
}

export default function LocalGuideMap({
  places,
  osmPlaces,
  selectedId,
  onSelectPlace,
  onAddOsmPlace,
  onScanArea,
  scanning = false,
  showRings = true,
  routePreview,
  onClearRoute,
  focusTarget,
  searchPin,
  onAddSearchPin,
  className,
}: LocalGuideMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileRef = useRef<L.TileLayer | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const osmLayerRef = useRef<L.LayerGroup | null>(null);
  const ringsLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const searchLayerRef = useRef<L.LayerGroup | null>(null);
  const markerMapRef = useRef<Map<string, L.Marker>>(new Map());
  const [mapStyle, setMapStyle] = useState<"street" | "satellite">("street");

  // Khởi tạo bản đồ Leaflet 1 lần
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center: [DORM_COORDS.lat, DORM_COORDS.lng],
      zoom: 15,
      zoomControl: false,
    });
    L.control.zoom({ position: "bottomright" }).addTo(map);
    const tile = L.tileLayer(TILE_STREET, {
      attribution: ATTR_STREET,
      maxZoom: 19,
    }).addTo(map);

    ringsLayerRef.current = L.layerGroup().addTo(map);
    routeLayerRef.current = L.layerGroup().addTo(map);
    osmLayerRef.current = L.layerGroup().addTo(map);
    markersLayerRef.current = L.layerGroup().addTo(map);
    searchLayerRef.current = L.layerGroup().addTo(map);

    // Ghim Lưu Xá Phanxicô cố định
    L.marker([DORM_COORDS.lat, DORM_COORDS.lng], { icon: createDormIcon(), zIndexOffset: 1000 })
      .bindPopup(
        `<div style="min-width:180px">
          <div style="font-weight:800;font-size:13px;color:#6d28d9;">🏠 ${escapeHtml(DORM_COORDS.name)}</div>
          <div style="font-size:11px;opacity:0.75;margin-top:2px;">${escapeHtml(DORM_COORDS.address)}</div>
          <div style="font-size:10px;opacity:0.6;margin-top:4px;font-family:monospace;">${DORM_COORDS.lat.toFixed(5)}, ${DORM_COORDS.lng.toFixed(5)}</div>
        </div>`
      )
      .addTo(map);

    mapRef.current = map;
    tileRef.current = tile;

    return () => {
      map.remove();
      mapRef.current = null;
      tileRef.current = null;
    };
  }, []);

  // Đổi lớp bản đồ Phố (OSM France) / Vệ tinh (Esri World Imagery)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileRef.current) map.removeLayer(tileRef.current);
    const next = L.tileLayer(mapStyle === "satellite" ? TILE_SATELLITE : TILE_STREET, {
      attribution: mapStyle === "satellite" ? ATTR_SATELLITE : ATTR_STREET,
      maxZoom: 19,
    });
    next.addTo(map);
    next.bringToBack();
    tileRef.current = next;
  }, [mapStyle]);

  // Vẽ vòng bán kính 500m / 1km / 2km
  useEffect(() => {
    const layer = ringsLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    if (!showRings) return;
    const rings = [
      { r: 500, label: "500 m (đi bộ)", dash: "4 4", opacity: 0.42 },
      { r: 1000, label: "1 km", dash: "6 6", opacity: 0.28 },
      { r: 2000, label: "2 km", dash: "8 8", opacity: 0.2 },
    ];
    for (const ring of rings) {
      L.circle([DORM_COORDS.lat, DORM_COORDS.lng], {
        radius: ring.r,
        color: "#6d28d9",
        weight: 1.5,
        dashArray: ring.dash,
        fillColor: "#6d28d9",
        fillOpacity: ring.r === 500 ? 0.05 : 0.015,
        opacity: ring.opacity,
        interactive: false,
      }).addTo(layer);
    }
  }, [showRings]);

  // Vẽ ghim địa điểm Lưu Xá
  useEffect(() => {
    const layer = markersLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    markerMapRef.current.clear();

    for (const p of places) {
      if (p.lat == null || p.lng == null) continue;
      const meta = PLACE_CATEGORY_LABEL[p.category];
      const isSelected = p.id === selectedId;
      const marker = L.marker([p.lat, p.lng], {
        icon: createPlaceIcon(meta.emoji, meta.color, isSelected),
        zIndexOffset: isSelected ? 900 : 100,
      });
      marker.bindTooltip(`${meta.emoji} ${escapeHtml(p.name)}`, { direction: "top", offset: [0, -14], opacity: 0.96 });
      marker.on("click", () => onSelectPlace(p));
      marker.addTo(layer);
      markerMapRef.current.set(p.id, marker);
    }
  }, [places, selectedId, onSelectPlace]);

  // Vẽ ghim OpenStreetMap (phụ, nét đứt)
  useEffect(() => {
    const layer = osmLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    for (const o of osmPlaces) {
      const meta = PLACE_CATEGORY_LABEL[o.category];
      const marker = L.marker([o.lat, o.lng], { icon: createOsmIcon(meta.emoji, meta.color), zIndexOffset: 50 });
      const popupEl = document.createElement("div");
      popupEl.style.minWidth = "190px";
      popupEl.innerHTML = `
        <div style="font-size:10px;font-weight:700;color:${meta.color};">${meta.emoji} ${escapeHtml(o.subtitle)} · OpenStreetMap</div>
        <div style="font-weight:800;font-size:13px;margin-top:2px;">${escapeHtml(o.name)}</div>
        ${o.address ? `<div style="font-size:11px;opacity:0.78;margin-top:2px;">${escapeHtml(o.address)}</div>` : ""}
        <div style="font-size:11px;opacity:0.65;margin-top:2px;">Cách Lưu Xá ~${escapeHtml(formatDistance(o.distanceM))}</div>
      `;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = "+ Lưu vào Cẩm nang Lưu Xá";
      btn.style.cssText =
        "margin-top:8px;width:100%;padding:6px 10px;border-radius:10px;background:#6d28d9;color:#ffffff;font-size:11px;font-weight:700;border:none;cursor:pointer;";
      btn.onclick = () => onAddOsmPlace(o);
      popupEl.appendChild(btn);
      marker.bindPopup(popupEl);
      marker.addTo(layer);
    }
  }, [osmPlaces, onAddOsmPlace]);

  // Vẽ ghim kết quả tìm kiếm địa chỉ ngoài
  useEffect(() => {
    const layer = searchLayerRef.current;
    const map = mapRef.current;
    if (!layer || !map) return;
    layer.clearLayers();
    if (!searchPin) return;
    const m = L.marker([searchPin.lat, searchPin.lng], { icon: createSearchPinIcon(), zIndexOffset: 950 });
    const el = document.createElement("div");
    el.style.minWidth = "190px";
    el.innerHTML = `
      <div style="font-size:10px;font-weight:700;color:#d97706;">Kết quả tìm kiếm bản đồ</div>
      <div style="font-weight:800;font-size:13px;margin-top:2px;">${escapeHtml(searchPin.name)}</div>
      <div style="font-size:11px;opacity:0.75;margin-top:2px;">${escapeHtml(searchPin.address)}</div>
      <div style="font-size:11px;opacity:0.65;margin-top:2px;">Cách Lưu Xá ~${escapeHtml(formatDistance(searchPin.distanceM))}</div>
    `;
    if (onAddSearchPin) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = "+ Lưu địa điểm này";
      btn.style.cssText =
        "margin-top:8px;width:100%;padding:6px 10px;border-radius:10px;background:#d97706;color:#ffffff;font-size:11px;font-weight:700;border:none;cursor:pointer;";
      btn.onclick = () => onAddSearchPin(searchPin);
      el.appendChild(btn);
    }
    m.bindPopup(el).addTo(layer).openPopup();
    map.flyTo([searchPin.lat, searchPin.lng], Math.max(map.getZoom(), 15), { duration: 0.6 });
  }, [searchPin, onAddSearchPin]);

  // Fly tới địa điểm được chọn
  useEffect(() => {
    if (!selectedId || !mapRef.current) return;
    const p = places.find((x) => x.id === selectedId);
    if (p?.lat != null && p?.lng != null) {
      mapRef.current.flyTo([p.lat, p.lng], Math.max(mapRef.current.getZoom(), 16), { duration: 0.5 });
    }
  }, [selectedId, places]);

  // Fly tới vùng được yêu cầu từ bên ngoài
  useEffect(() => {
    if (!focusTarget || !mapRef.current) return;
    mapRef.current.flyTo([focusTarget.lat, focusTarget.lng], focusTarget.zoom ?? 15, { duration: 0.6 });
  }, [focusTarget]);

  // Vẽ tuyến đường xem trước
  useEffect(() => {
    const layer = routeLayerRef.current;
    const map = mapRef.current;
    if (!layer || !map) return;
    layer.clearLayers();
    if (!routePreview || routePreview.coords.length < 2) return;
    const line = L.polyline(routePreview.coords, {
      color: routePreview.profile === "foot" ? "#059669" : "#6d28d9",
      weight: 5,
      opacity: 0.85,
      dashArray: routePreview.fallback ? "8 8" : undefined,
    }).addTo(layer);
    map.fitBounds(line.getBounds().pad(0.25), { maxZoom: 16 });
  }, [routePreview]);

  const handleScanCurrentView = () => {
    const map = mapRef.current;
    if (!map) return;
    const c = map.getCenter();
    const bounds = map.getBounds();
    const approxRadius = Math.min(2500, Math.max(500, Math.round(map.distance(c, bounds.getNorthEast()) * 0.75)));
    onScanArea({ lat: c.lat, lng: c.lng, radiusM: approxRadius });
  };

  const jumpTo = (lat: number, lng: number, zoom: number) => {
    mapRef.current?.flyTo([lat, lng], zoom, { duration: 0.55 });
  };

  return (
    <div
      data-map-style={mapStyle}
      className={cn("luuxa-map-root relative rounded-3xl overflow-hidden border border-purple-100 bg-surface-container-low shadow-xs", className)}
    >
      <div ref={containerRef} className="w-full h-full min-h-[380px]" />

      {/* Thanh nhảy nhanh khu vực + chuyển lớp Phố/Vệ tinh (trên cùng) */}
      <div className="pointer-events-none absolute top-3 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-1.5">
        <div className="pointer-events-auto flex items-center gap-1 overflow-x-auto max-w-full rounded-2xl bg-white/95 backdrop-blur-md p-1 shadow-md border border-purple-100">
          {AREA_PRESETS.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => jumpTo(a.lat, a.lng, a.zoom)}
              className="px-2.5 py-1 rounded-xl text-[11px] font-bold text-gray-700 hover:bg-purple-50 hover:text-primary whitespace-nowrap transition"
            >
              {a.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setMapStyle((s) => (s === "street" ? "satellite" : "street"))}
          className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-2xl bg-white/95 backdrop-blur-md border border-purple-100 text-[11px] font-bold text-gray-700 hover:text-primary hover:bg-purple-50 shadow-md transition whitespace-nowrap"
          title={mapStyle === "street" ? "Chuyển sang ảnh vệ tinh" : "Chuyển sang bản đồ đường phố"}
        >
          <Layers className="w-3.5 h-3.5 text-primary" />
          <span>{mapStyle === "street" ? "Vệ tinh" : "Đường phố"}</span>
        </button>
      </div>

      {/* Nút quét thêm quanh vùng này + về Lưu Xá (dưới trái) */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-20 flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={handleScanCurrentView}
          disabled={scanning}
          className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/95 backdrop-blur-md border border-purple-200 text-primary text-[11px] font-bold shadow-md hover:bg-purple-50 transition disabled:opacity-60"
        >
          {scanning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Radar className="w-3.5 h-3.5" />}
          <span>{scanning ? "Đang quét OSM…" : "Quét thêm quanh vùng này"}</span>
        </button>
        <button
          type="button"
          onClick={() => jumpTo(DORM_COORDS.lat, DORM_COORDS.lng, 16)}
          title="Về vị trí Lưu Xá Phanxicô"
          className="pointer-events-auto inline-flex items-center justify-center w-9 h-9 rounded-xl bg-white/95 backdrop-blur-md border border-purple-200 text-primary shadow-md hover:bg-purple-50 transition"
        >
          <Crosshair className="w-4 h-4" />
        </button>
      </div>

      {/* Thẻ thông tin tuyến đường đang vẽ */}
      {routePreview && (
        <div className="pointer-events-auto absolute bottom-14 left-3 z-20 inline-flex items-center gap-2 rounded-2xl bg-white/95 backdrop-blur-md border border-purple-200 px-3 py-2 shadow-md text-[11px]">
          <Route className="w-3.5 h-3.5 text-primary shrink-0" />
          <span className="font-bold text-gray-800">
            {routePreview.profile === "foot" ? "Đi bộ" : "Xe máy"}: {formatDistance(routePreview.distanceM)} · ~{routePreview.durationMin} phút
            {routePreview.fallback && <span className="font-normal text-gray-400"> (ước tính)</span>}
          </span>
          <button type="button" onClick={onClearRoute} className="p-0.5 rounded-md text-gray-400 hover:text-rose-600" title="Ẩn tuyến đường">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Chú thích nhỏ (nếu có điểm OSM) */}
      {osmPlaces.length > 0 && (
        <div className="pointer-events-none hidden sm:flex absolute bottom-3 right-14 z-20 items-center gap-2 rounded-xl bg-white/90 backdrop-blur-md border border-gray-200 px-2.5 py-1.5 text-[10px] font-semibold text-gray-600 shadow-xs">
          <span className="inline-block w-2.5 h-2.5 rounded-full border-2 border-dashed border-primary" />
          <span>+{osmPlaces.length} điểm OpenStreetMap (bấm để lưu)</span>
        </div>
      )}
    </div>
  );
}
