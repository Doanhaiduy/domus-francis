"use client";

import React, { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { DORM_COORDS } from "@/lib/local-guide-geo";

const TILE_LIGHT = "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png";
const TILE_DARK = "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png";

export default function MiniPinPicker({
  lat,
  lng,
  onChange,
}: {
  lat: number | null;
  lng: number | null;
  onChange: (coords: { lat: number; lng: number }) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    if (!ref.current || mapRef.current) return;
    const isDark = document.documentElement.classList.contains("dark");
    const initLat = lat ?? DORM_COORDS.lat;
    const initLng = lng ?? DORM_COORDS.lng;
    const map = L.map(ref.current, { center: [initLat, initLng], zoom: 16 });
    L.tileLayer(isDark ? TILE_DARK : TILE_LIGHT, { maxZoom: 19, attribution: "&copy; OSM &copy; CARTO" }).addTo(map);

    // Chấm Lưu Xá tham chiếu
    L.circleMarker([DORM_COORDS.lat, DORM_COORDS.lng], {
      radius: 6,
      color: "#ffffff",
      weight: 2,
      fillColor: "#6d28d9",
      fillOpacity: 1,
    })
      .bindTooltip("Lưu Xá Phanxicô", { direction: "top" })
      .addTo(map);

    const pinIcon = L.divIcon({
      className: "luuxa-picker-pin",
      iconSize: [28, 28],
      iconAnchor: [14, 14],
      html: `<div style="width:28px;height:28px;border-radius:9999px;background:#e11d48;border:3px solid #ffffff;box-shadow:0 4px 12px rgba(225,29,72,0.45);display:flex;align-items:center;justify-content:center;font-size:13px;">📍</div>`,
    });

    if (lat != null && lng != null) {
      const m = L.marker([lat, lng], { draggable: true, icon: pinIcon }).addTo(map);
      m.on("dragend", () => {
        const p = m.getLatLng();
        onChangeRef.current({ lat: Number(p.lat.toFixed(6)), lng: Number(p.lng.toFixed(6)) });
      });
      markerRef.current = m;
    }

    map.on("click", (ev: L.LeafletMouseEvent) => {
      const next = { lat: Number(ev.latlng.lat.toFixed(6)), lng: Number(ev.latlng.lng.toFixed(6)) };
      if (!markerRef.current) {
        const m = L.marker([next.lat, next.lng], { draggable: true, icon: pinIcon }).addTo(map);
        m.on("dragend", () => {
          const p = m.getLatLng();
          onChangeRef.current({ lat: Number(p.lat.toFixed(6)), lng: Number(p.lng.toFixed(6)) });
        });
        markerRef.current = m;
      } else {
        markerRef.current.setLatLng([next.lat, next.lng]);
      }
      onChangeRef.current(next);
    });

    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Cập nhật vị trí ghim khi người dùng dán link Google Maps
  useEffect(() => {
    const map = mapRef.current;
    if (!map || lat == null || lng == null) return;
    if (markerRef.current) {
      markerRef.current.setLatLng([lat, lng]);
    } else {
      const pinIcon = L.divIcon({
        className: "luuxa-picker-pin",
        iconSize: [28, 28],
        iconAnchor: [14, 14],
        html: `<div style="width:28px;height:28px;border-radius:9999px;background:#e11d48;border:3px solid #ffffff;box-shadow:0 4px 12px rgba(225,29,72,0.45);display:flex;align-items:center;justify-content:center;font-size:13px;">📍</div>`,
      });
      const m = L.marker([lat, lng], { draggable: true, icon: pinIcon }).addTo(map);
      m.on("dragend", () => {
        const p = m.getLatLng();
        onChangeRef.current({ lat: Number(p.lat.toFixed(6)), lng: Number(p.lng.toFixed(6)) });
      });
      markerRef.current = m;
    }
    map.setView([lat, lng], Math.max(map.getZoom(), 16));
  }, [lat, lng]);

  return (
    <div className="luuxa-map-root rounded-2xl overflow-hidden border border-purple-100">
      <div ref={ref} className="w-full h-48" />
      <div className="bg-surface-container-low px-3 py-1.5 text-[10px] text-gray-500 flex items-center justify-between gap-2">
        <span>Chạm lên bản đồ hoặc kéo ghim đỏ để chọn đúng vị trí.</span>
        {lat != null && lng != null && (
          <span className="font-mono font-bold text-primary shrink-0">
            {lat.toFixed(5)}, {lng.toFixed(5)}
          </span>
        )}
      </div>
    </div>
  );
}
