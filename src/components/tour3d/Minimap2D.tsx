"use client";

import React from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { ORIGIN_X, ORIGIN_Y, SCALE, TELEPORT_POINTS, type TeleportPoint } from "./layout";

interface Minimap2DProps {
  playerX: number;
  playerZ: number;
  playerYaw: number;
  floor: 1 | 2;
  showGrotto?: boolean;
  compact?: boolean;
  onClose?: () => void;
  onTeleport: (pt: TeleportPoint) => void;
}

export const Minimap2D: React.FC<Minimap2DProps> = ({
  playerX,
  playerZ,
  playerYaw,
  floor,
  showGrotto = true,
  compact = false,
  onClose,
  onTeleport,
}) => {
  const pxSvg = playerX / SCALE + ORIGIN_X;
  const pySvg = playerZ / SCALE + ORIGIN_Y;
  const deg = (-playerYaw * 180) / Math.PI;

  const pick = (id: TeleportPoint["id"]) => {
    const pt = TELEPORT_POINTS.find((p) => p.id === id);
    if (pt) onTeleport(pt);
  };

  return (
    <div
      className={cn(
        "bg-[#0f172a]/85 backdrop-blur-md rounded-xl border border-white/20 shadow-xl p-1.5 select-none",
        compact ? "w-28" : "w-32 sm:w-36 md:w-40"
      )}
    >
      <div className="flex items-center justify-between px-0.5 pb-1 text-[9px] font-extrabold text-[#f8fafc] uppercase tracking-wider leading-none">
        <span>Sơ đồ · {floor === 2 ? "T2" : "T1"}</span>
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            className="p-0.5 -mr-0.5 rounded text-[#cbd5e1] hover:text-white hover:bg-white/15 transition"
            title="Ẩn sơ đồ (phím M)"
            aria-label="Ẩn sơ đồ"
          >
            <X className="w-2.5 h-2.5" />
          </button>
        ) : (
          <span className="text-[8px] font-medium text-[#cbd5e1] normal-case">Chạm để đi</span>
        )}
      </div>
      <svg viewBox="15 5 660 530" className="w-full h-auto rounded-lg bg-[#0b1220] border border-white/15">
        {/* Khung lô đất mở rộng tới y=525 */}
        <rect x="20" y="10" width="650" height="515" rx="6" fill="#1e293b" stroke="#64748b" strokeWidth="2" strokeDasharray="6 4" />
        {/* Nắp giếng trước Nhà xe, Bụi chuối & Hàng rào B40 3 khúc + tường phải */}
        <circle cx="138" cy="296" r="19" fill="#475569" stroke="#94a3b8" strokeWidth="1.5" />
        <circle cx="64" cy="308" r="18" fill="#14532d" stroke="#22c55e" strokeWidth="1.5" opacity="0.85" />
        <polyline points="164,518 164,365 52,336 52,95" fill="none" stroke="#4ade80" strokeWidth="2.5" strokeDasharray="5 3" />
        <polyline points="358,525 358,330 670,330" fill="none" stroke="#94a3b8" strokeWidth="2.5" />
        {/* Lối đi dốc gạch con sâu + cổng kéo nhích trái thẳng mép Nhà xe */}
        <rect x="167" y="295" width="80" height="230" fill="#334155" stroke="#475569" strokeWidth="1.5" />
        <line x1="169" y1="525" x2="245" y2="525" stroke="#a78bfa" strokeWidth="8" />
        <text x="207" y="512" textAnchor="middle" fontSize="14" fontWeight="700" fill="#f8fafc">
          CỔNG KÉO
        </text>

        {floor === 1 ? (
          <g>
            {/* Nhà xe */}
            <rect x="107" y="99" width="60" height="150" fill="#451a03" stroke="#d97706" strokeWidth="2" className="cursor-pointer hover:opacity-80" onClick={() => pick("P.XE")} />
            <text x="137" y="175" textAnchor="middle" fontSize="14" fontWeight="700" fill="#fde68a" pointerEvents="none">
              Xe
            </text>
            {/* P.1 */}
            <rect x="167" y="67" width="76" height="131" fill="#064e3b" stroke="#34d399" strokeWidth="2" className="cursor-pointer hover:opacity-80" onClick={() => pick("P.1")} />
            <text x="205" y="135" textAnchor="middle" fontSize="15" fontWeight="800" fill="#d1fae5" pointerEvents="none">
              P.1
            </text>
            {/* P.2 */}
            <rect x="243" y="67" width="133" height="131" fill="#064e3b" stroke="#34d399" strokeWidth="2" className="cursor-pointer hover:opacity-80" onClick={() => pick("P.2")} />
            <text x="309" y="135" textAnchor="middle" fontSize="15" fontWeight="800" fill="#d1fae5" pointerEvents="none">
              P.2
            </text>
            {/* WC P2 */}
            <rect x="376" y="67" width="72" height="41" fill="#1e3a8a" stroke="#60a5fa" strokeWidth="1.5" />
            {/* P.3 */}
            <rect x="376" y="108" width="72" height="165" fill="#064e3b" stroke="#34d399" strokeWidth="2" className="cursor-pointer hover:opacity-80" onClick={() => pick("P.3")} />
            <text x="412" y="190" textAnchor="middle" fontSize="15" fontWeight="800" fill="#d1fae5" pointerEvents="none">
              P.3
            </text>
            {/* Sảnh 1 */}
            <rect x="167" y="198" width="209" height="51" fill="#3b0764" stroke="#c084fc" strokeWidth="2" className="cursor-pointer hover:opacity-80" onClick={() => pick("P.SANH1")} />
            <text x="285" y="226" textAnchor="middle" fontSize="14" fontWeight="700" fill="#f3e8ff" pointerEvents="none">
              Sảnh 1
            </text>
            {/* WC Ngoài */}
            <rect x="500" y="15" width="159" height="77" fill="#1e3a8a" stroke="#60a5fa" strokeWidth="2" className="cursor-pointer hover:opacity-80" onClick={() => pick("P.WC_NGOAI")} />
            <text x="580" y="56" textAnchor="middle" fontSize="13" fontWeight="700" fill="#dbeafe" pointerEvents="none">
              WC &amp; Giặt
            </text>
            {/* Hang đá Giáng sinh */}
            {showGrotto && (
              <circle cx="226" cy="264" r="12" fill="#f59e0b" stroke="#fef3c7" strokeWidth="2" className="cursor-pointer" onClick={() => pick("HANG_DA")} />
            )}
          </g>
        ) : (
          <g>
            <rect x="167" y="67" width="209" height="78" fill="#064e3b" stroke="#34d399" strokeWidth="2" className="cursor-pointer hover:opacity-80" onClick={() => pick("P.4")} />
            <text x="271" y="110" textAnchor="middle" fontSize="16" fontWeight="800" fill="#d1fae5" pointerEvents="none">
              P.4
            </text>
            <rect x="376" y="67" width="72" height="70" fill="#1e3a8a" stroke="#60a5fa" strokeWidth="1.5" />
            <rect x="376" y="137" width="72" height="141" fill="#064e3b" stroke="#34d399" strokeWidth="2" className="cursor-pointer hover:opacity-80" onClick={() => pick("P.5")} />
            <text x="412" y="210" textAnchor="middle" fontSize="16" fontWeight="800" fill="#d1fae5" pointerEvents="none">
              P.5
            </text>
            <rect x="167" y="145" width="209" height="104" fill="#3b0764" stroke="#c084fc" strokeWidth="2" className="cursor-pointer hover:opacity-80" onClick={() => pick("P.SANH2")} />
            <text x="282" y="200" textAnchor="middle" fontSize="15" fontWeight="700" fill="#f3e8ff" pointerEvents="none">
              Sảnh nguyện
            </text>
          </g>
        )}

        {/* Cầu thang 2 khúc chữ L góc Tây-Nam Sảnh 1 */}
        <polygon points="167,198 185,198 185,231 207,231 207,249 167,249" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="2" />

        {/* Vị trí & hướng nhìn nhân vật */}
        <g transform={`translate(${pxSvg}, ${pySvg}) rotate(${deg})`}>
          <polygon points="0,-16 11,10 0,5 -11,10" fill="#f43f5e" stroke="#ffffff" strokeWidth="2.5" />
          <circle cx="0" cy="0" r="6" fill="#a855f7" stroke="#ffffff" strokeWidth="2" />
        </g>
      </svg>
    </div>
  );
};
