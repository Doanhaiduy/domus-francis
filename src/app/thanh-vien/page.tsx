"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import {
  Users,
  LayoutGrid,
  List,
  Phone,
  Home,
  Calendar,
  ShieldCheck,
  CheckCircle,
  Plus,
  FileDown,
  Send,
  FileText,
  GraduationCap,
  HeartHandshake,
  Search,
  FileSpreadsheet,
  Download,
  BedDouble,
  ShieldAlert,
} from "lucide-react";
import { useApp } from "@/lib/store";
import { MobileDetailSheet } from "@/components/ui/MobileDetailSheet";
import { useSession } from "@/lib/session";
import PaymentAccountCard from "@/components/finance/PaymentAccountCard";
import type { Member } from "@/lib/types/members";
import { useMembers, useMemberDetail, useApplications } from "@/lib/data/members";
import { useMemberDailyStatuses } from "@/lib/data/daily-status";
import MemberAdminPanel from "@/components/members/MemberAdminPanel";
import { useDataRequests } from "@/lib/data/data-requests";
import MemberContributionHistory from "@/components/members/MemberContributionHistory";
import ThanhVienLoading from "./loading";
import { formatMemberCVForZalo } from "@/lib/zaloShare";
import { useZaloSend } from "@/lib/zalo-client";
import { ZoomableImage } from "@/components/ui/ZoomableImage";
import { viewerImageFromSrc } from "@/lib/image-viewer";

const ApplicationsPanel = dynamic(() => import("@/components/members/ApplicationsPanel"), { ssr: false });
const ImportMembersModal = dynamic(() => import("@/components/members/ImportMembersModal"), { ssr: false });
const AlumniPanel = dynamic(() => import("@/components/members/AlumniPanel"), { ssr: false });
const ResidenceExportDialog = dynamic(() => import("@/components/members/ResidenceExportDialog"), { ssr: false });
const DataRequestsPanel = dynamic(() => import("@/components/members/DataRequestsPanel"), { ssr: false });
const EditMemberModal = dynamic(() => import("@/components/members/EditMemberModal"), { ssr: false });
const MemberCVModal = dynamic(() => import("@/components/MemberCVModal"), { ssr: false });

export default function ThanhVienPage() {
  const { members: activeMembers, rooms, floors, showToast, openModal, isLoadingSkeleton } = useApp();
  const { canSend: canZaloSend, send: zaloSend } = useZaloSend();
  const { can, session } = useSession();
  const { byMemberId: statusByMember } = useMemberDailyStatuses(!!session?.member);
  const [importOpen, setImportOpen] = useState(false);
  const [residenceOpen, setResidenceOpen] = useState(false);
  const [tab, setTab] = useState<"directory" | "applications" | "former" | "data-requests">("directory");
  const { members: allMembers } = useMembers({ includeFormer: tab === "former" });
  const members = tab === "former" ? allMembers.filter((m) => m.status === "alumni" || m.status === "left") : activeMembers;
  const canReview = can("application.review");
  const { applications } = useApplications(canReview);
  // Yêu cầu về dữ liệu cá nhân (người quản lý có privacy.manage): số đang mở / quá hạn trên nhãn tab
  const canPrivacy = can(["privacy.manage", "dsr.manage"]);
  const { data: dsr } = useDataRequests(canPrivacy);
  // Mở thẳng một tab: /thanh-vien?tab=applications | former | data-requests (liên kết từ thông báo / hộp "Việc cần xử lý")
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("tab");
    if (t === "applications" || t === "former" || t === "data-requests" || t === "directory") setTab(t);
  }, []);
  const [editId, setEditId] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [selectedMemberId, setSelectedMemberId] = useState<string>("");
  // Điện thoại: hồ sơ mở dạng trang phủ khi người dùng chạm vào một thành viên
  const [mobileOpen, setMobileOpen] = useState(false);
  const pick = (id: string) => {
    setSelectedMemberId(id);
    setMobileOpen(true);
  };
  // Mở thẳng hồ sơ từ Tìm kiếm nhanh (/thanh-vien?member=<id>)
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("member");
    if (id) {
      setSelectedMemberId(id);
      setMobileOpen(true);
    }
  }, []);
  const [roomFilter, setRoomFilter] = useState<string>("Tất cả");
  const [searchQuery, setSearchQuery] = useState("");

  // CV MODAL STATE
  const [isCvModalOpen, setIsCvModalOpen] = useState(false);
  const [cvMember, setCvMember] = useState<Member | null>(null);

  const handleOpenCV = (m: Member, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setCvMember(m);
    setIsCvModalOpen(true);
  };

  // Lý lịch có số điện thoại, giáo xứ… ⇒ hỏi lại (hộp thoại của ứng dụng) trước khi đăng vào nhóm
  const [zaloTarget, setZaloTarget] = useState<Member | null>(null);
  const handleCopyZalo = (m: Member, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setZaloTarget(m);
  };
  const confirmSendZalo = async () => {
    const m = zaloTarget;
    setZaloTarget(null);
    if (m) await zaloSend(formatMemberCVForZalo(m), `Đã gửi lý lịch ${m.fullName} vào nhóm Zalo.`);
  };

  if (isLoadingSkeleton) {
    return <ThanhVienLoading />;
  }

  // Lọc theo tầng dựa trên phòng thực tế (rooms.floor), không suy từ tiền tố mã phòng
  const roomFloor: Record<string, number> = Object.fromEntries(rooms.map((r) => [r.id, r.floor]));
  const totalBeds = rooms.filter((r) => r.type === "bedroom").reduce((sum, r) => sum + r.capacity, 0);
  const bedroomCodes = rooms.filter((r) => r.type === "bedroom").map((r) => r.id);
  const occupied = activeMembers.filter((m) => bedroomCodes.includes(m.room)).length;
  const leaders = activeMembers.filter((m) => ["Trưởng nhà", "Thủ quỹ"].includes(m.role));
  const filteredMembers = members
    .filter((m) => {
      if (roomFilter === "Tất cả") return true;
      const fl = floors.find((f) => `Tầng ${f.id}` === roomFilter);
      return fl ? roomFloor[m.room] === fl.id : true;
    })
    .filter(
      (m) =>
        !searchQuery ||
        m.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (m.room && m.room.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (m.phone && m.phone.includes(searchQuery))
    );

  const selectedMember = members.find((m) => m.id === selectedMemberId) || members[0];

  return (
    <div className="flex flex-col w-full gap-6">
      {importOpen && <ImportMembersModal onClose={() => setImportOpen(false)} showToast={showToast} />}
      {residenceOpen && <ResidenceExportDialog onClose={() => setResidenceOpen(false)} />}
      <ConfirmDialog
        isOpen={!!zaloTarget}
        onClose={() => setZaloTarget(null)}
        onConfirm={confirmSendZalo}
        variant="warning"
        title="Gửi lý lịch vào nhóm Zalo?"
        message={
          <>
            Lý lịch của <b>{zaloTarget?.fullName}</b> có số điện thoại và thông tin liên hệ. Mọi người trong nhóm Zalo sẽ thấy các thông tin này.
          </>
        }
        confirmText="Gửi vào nhóm"
      />
      
      {/* HEADER */}
      <div className="page-head">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl lg:text-3xl font-extrabold text-gray-900 tracking-tight">
              Thành Viên Lưu Xá
            </h1>
            <span className="px-2.5 py-0.5 rounded-full bg-purple-100 text-purple-700 text-xs font-bold">
              {activeMembers.length} Sinh Viên
            </span>
          </div>
          <p className="text-sm text-gray-500 mt-1">
            Danh bạ {activeMembers.length} anh em sinh viên Lưu Xá Phanxicô
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          {/* VIEW TOGGLE */}
          <div className="flex items-center bg-surface-container-low p-1 rounded-xl">
            <button
              onClick={() => setViewMode("grid")}
              className={`p-1.5 rounded-lg transition ${
                viewMode === "grid" ? "bg-white shadow-2xs text-primary" : "text-gray-400"
              }`}
              title="Lưới thẻ"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode("list")}
              className={`p-1.5 rounded-lg transition ${
                viewMode === "list" ? "bg-white shadow-2xs text-primary" : "text-gray-400"
              }`}
              title="Danh sách"
            >
              <List className="w-4 h-4" />
            </button>
          </div>

          <button
            onClick={() =>
              void import("@/lib/export/members-xlsx")
                .then(({ exportMemberDirectory }) => exportMemberDirectory(activeMembers))
                .catch((e) => showToast("error", e instanceof Error ? e.message : "Không xuất được danh bạ."))
            }
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-purple-200 bg-white hover:bg-purple-50 text-primary font-bold text-xs transition active:scale-95"
            title="Tải danh bạ thành viên đang ở (Excel) — chỉ gồm thông tin bạn được phép xem"
            aria-label="Xuất danh bạ (Excel)"
          >
            <Download className="w-4 h-4" />
            <span className="hidden sm:inline">Xuất danh bạ</span>
          </button>
          {can("member.national_id.read") && (
            <button
              onClick={() => setResidenceOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-amber-200 bg-white hover:bg-amber-50 text-amber-800 font-bold text-xs transition active:scale-95"
              title="Danh sách tạm trú kèm CCCD đầy đủ (cần nhập lý do, ghi nhật ký kiểm toán)"
              aria-label="Xuất danh sách tạm trú (CCCD đầy đủ)"
            >
              <ShieldAlert className="w-4 h-4" />
              <span className="hidden sm:inline">Danh sách tạm trú</span>
            </button>
          )}
          {can("member.create") && (
            <button
              onClick={() => setImportOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-purple-200 bg-white hover:bg-purple-50 text-primary font-bold text-xs transition active:scale-95"
              title="Thêm nhiều thành viên từ tệp Excel/CSV"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span className="hidden sm:inline">Nhập từ Excel</span>
            </button>
          )}
          {can("member.create") && (
            <button
              onClick={() => openModal("addMember")}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary hover:bg-primary-container text-white font-bold text-xs shadow-md shadow-primary/20 transition active:scale-95"
            >
              <Plus className="w-4 h-4" />
              <span>Thêm thành viên</span>
            </button>
          )}
        </div>
      </div>

      {/* TOP METRICS */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="bg-white rounded-2xl p-5 border border-purple-50 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs text-gray-500 font-medium">Sĩ số hiện tại</span>
            <div className="text-2xl font-extrabold text-gray-900 mt-1">
              {activeMembers.length} <span className="text-sm font-semibold text-gray-400">thành viên</span>
            </div>
            <span className="text-[11px] text-emerald-700 font-bold mt-1 inline-block">
              {occupied}/{totalBeds} chỗ ở ({bedroomCodes.join(", ")})
            </span>
          </div>
          <div className="w-10 h-10 rounded-2xl bg-purple-100 text-primary flex items-center justify-center font-bold">
            🏠
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-purple-50 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs text-gray-500 font-medium">Ban Đại Diện</span>
            <div className="text-2xl font-extrabold text-gray-900 mt-1">
              {String(leaders.length).padStart(2, "0")} <span className="text-sm font-semibold text-gray-400">anh em</span>
            </div>
            <span className="text-[11px] text-purple-700 font-bold mt-1 inline-block truncate max-w-[220px]">
              {leaders.map((m) => `${m.name} (${m.role})`).join(" · ") || "Chưa phân công"}
            </span>
          </div>
          <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-secondary flex items-center justify-center font-bold">
            ⭐
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-purple-50 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs text-gray-500 font-medium">
              Sinh nhật tháng {new Date().getMonth() + 1}
            </span>
            <div className="text-2xl font-extrabold text-gray-900 mt-1">
              {String(
                members.filter((m) => {
                  if (!m.birthDate) return false;
                  const parts = m.birthDate.split("/");
                  return parts.length >= 2 && parseInt(parts[1], 10) === new Date().getMonth() + 1;
                }).length
              ).padStart(2, "0")}{" "}
              <span className="text-sm font-semibold text-gray-400">anh em</span>
            </div>
            <span className="text-[11px] text-amber-700 font-bold mt-1 inline-block truncate max-w-[200px] sm:max-w-xs">
              {(() => {
                const curM = new Date().getMonth() + 1;
                const bList = members.filter((m) => {
                  if (!m.birthDate) return false;
                  const parts = m.birthDate.split("/");
                  return parts.length >= 2 && parseInt(parts[1], 10) === curM;
                });
                return bList.length > 0
                  ? bList.map((m) => {
                      const p = m.birthDate?.split("/") || [];
                      return `${m.fullName} (${p[0]}/${p[1]})`;
                    }).join(" · ")
                  : "Không có sinh nhật tháng này";
              })()}
            </span>
          </div>
          <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center font-bold">
            🎂
          </div>
        </div>
      </div>

      {/* TABS */}
      <div className="flex items-center gap-2 border-b border-gray-100 overflow-x-auto overflow-y-hidden">
        {[
          { k: "directory" as const, label: "Danh bạ" },
          ...(canReview ? [{ k: "applications" as const, label: `Đơn chờ duyệt${applications.length ? ` (${applications.length})` : ""}` }] : []),
          { k: "former" as const, label: "Cựu thành viên" },
          ...(canPrivacy ? [{ k: "data-requests" as const, label: `Yêu cầu dữ liệu${dsr?.openCount ? ` (${dsr.openCount})` : ""}`, urgent: !!dsr?.overdueCount }] : []),
        ].map((t) => (
          <button
            key={t.k}
            onClick={() => setTab(t.k)}
            className={`relative shrink-0 whitespace-nowrap px-4 py-2 text-xs font-bold border-b-2 -mb-px transition ${tab === t.k ? "border-primary text-primary" : "border-transparent text-gray-500 hover:text-gray-800"}`}
          >
            {t.label}
            {"urgent" in t && t.urgent && <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-500" aria-label="Có yêu cầu quá hạn" />}
          </button>
        ))}
      </div>

      {tab === "applications" ? (
        <ApplicationsPanel />
      ) : tab === "former" ? (
        <AlumniPanel />
      ) : tab === "data-requests" && canPrivacy ? (
        <DataRequestsPanel />
      ) : (
      <>
      {/* FILTER CONTROLS & SEARCH */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm tên, phòng, SĐT..."
            className="w-full sm:w-64 pl-9 pr-3 py-2 rounded-xl border border-gray-200 bg-white text-xs text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-200 focus:border-purple-400"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {["Tất cả", ...floors.map((f) => `Tầng ${f.id}`)].map((flt) => (
            <button
              key={flt}
              onClick={() => setRoomFilter(flt)}
              className={`px-3.5 py-1.5 rounded-xl font-bold text-xs transition shrink-0 ${
                roomFilter === flt
                  ? "bg-primary text-white shadow-xs"
                  : "bg-surface-container-low text-gray-700 hover:bg-purple-100"
              }`}
            >
              {flt}
            </button>
          ))}
        </div>
      </div>

      {/* 2 COLUMNS: MEMBER CARDS & MEMBER DETAIL PANE */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        
        {/* MEMBERS GRID/LIST (8 COLS) */}
        <div className="xl:col-span-8">
          {viewMode === "grid" ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {filteredMembers.map((m) => {
                const isSelected = m.id === selectedMember?.id;

                return (
                  <div
                    key={m.id}
                    onClick={() => pick(m.id)}
                    className={`p-4 rounded-3xl cursor-pointer transition border flex flex-col justify-between ${
                      isSelected
                        ? "bg-purple-50/80 border-primary shadow-xs"
                        : "bg-white hover:bg-surface-container-low border-purple-50 shadow-xs"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-[11px] font-bold text-gray-500 bg-gray-100 px-2 py-0.5 rounded-md">
                          {m.room}
                        </span>
                        <div className="flex items-center gap-1">
                          {m.studentStatus === "graduated" && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-100">
                              Đã ra trường
                            </span>
                          )}
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                              m.role === "Trưởng nhà"
                                ? "bg-purple-100 text-purple-800"
                                : m.role === "Thủ quỹ"
                                ? "bg-emerald-100 text-emerald-800"
                                : m.role === "Admin"
                                ? "bg-rose-100 text-rose-800"
                                : "bg-gray-100 text-gray-600"
                            }`}
                          >
                            {m.role}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        {m.avatarUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={m.avatarUrl} alt="" className="w-11 h-11 rounded-2xl object-cover shadow-xs" />
                        ) : (
                          <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-purple-500 to-indigo-600 text-white font-bold text-sm flex items-center justify-center shadow-xs">
                            {m.avatarText}
                          </div>
                        )}
                        <div className="min-w-0">
                          <h3 className="text-xs font-bold text-gray-900 truncate">{m.fullName}</h3>
                          <p className="text-[11px] text-gray-400 mt-0.5 truncate">{m.phone || (m.hidePhone ? "SĐT đã ẩn" : "—")}</p>
                        </div>
                      </div>
                      {statusByMember.get(m.id) && (
                        <p className="mt-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-purple-50 text-primary text-[11px] font-semibold max-w-full truncate">
                          <span>{statusByMember.get(m.id)!.emoji}</span>
                          <span className="truncate">{statusByMember.get(m.id)!.message}</span>
                        </p>
                      )}
                    </div>

                    <div className="mt-4 pt-3 border-t border-purple-50/70 flex items-center justify-between text-[11px]">
                      <span className="text-gray-400">Vào: {m.joined}</span>
                      <div className="flex items-center gap-1.5">
                        {canZaloSend && (
                          <button
                            onClick={(e) => handleCopyZalo(m, e)}
                            className="p-1.5 rounded-lg bg-gray-100 hover:bg-purple-100 text-gray-600 hover:text-primary transition"
                            title="Gửi lý lịch vào nhóm Zalo bằng bot"
                          >
                            <Send className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          onClick={(e) => handleOpenCV(m, e)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-50 hover:bg-purple-100 text-primary font-bold text-[11px] transition"
                          title="Xem &amp; tải sơ yếu lý lịch (file PDF chuẩn A4)"
                        >
                          <FileDown className="w-3 h-3" />
                          <span>Tải lý lịch</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="bg-white rounded-3xl p-4 border border-purple-50 shadow-xs overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-gray-100 text-gray-400 uppercase text-[10px] font-bold">
                    <th className="pb-3 pl-2">Thành viên</th>
                    <th className="pb-3">Phòng</th>
                    <th className="pb-3">Số điện thoại</th>
                    <th className="pb-3">Vai trò</th>
                    <th className="pb-3">Vào nhà</th>
                    <th className="pb-3 text-right pr-2">Hành động</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {filteredMembers.map((m) => (
                    <tr
                      key={m.id}
                      onClick={() => pick(m.id)}
                      className="hover:bg-purple-50/40 cursor-pointer"
                    >
                      <td className="py-3 pl-2">
                        <div className="font-bold text-gray-900">{m.fullName}</div>
                        {m.holyName && <div className="text-[10px] text-primary">{m.holyName}</div>}
                      </td>
                      <td className="py-3 text-gray-500">{m.room}</td>
                      <td className="py-3 text-gray-500 font-mono">{m.phone}</td>
                      <td className="py-3">
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-purple-100 text-purple-800">
                          {m.role}
                        </span>
                      </td>
                      <td className="py-3 text-gray-400">{m.joined}</td>
                      <td className="py-3 text-right pr-2">
                        <div className="inline-flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                          {canZaloSend && (
                            <button
                              onClick={(e) => handleCopyZalo(m, e)}
                              className="p-1.5 rounded-lg hover:bg-purple-100 text-gray-500 hover:text-primary transition"
                              title="Gửi lý lịch vào nhóm Zalo bằng bot"
                            >
                              <Send className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            onClick={(e) => handleOpenCV(m, e)}
                            className="p-1.5 rounded-lg bg-purple-50 hover:bg-purple-100 text-primary transition"
                            title="Xem &amp; Tải Sơ Yếu Lý Lịch (PDF)"
                          >
                            <FileDown className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* MEMBER DETAIL VIEW (4 COLS) */}
        {selectedMember && (
          <MobileDetailSheet open={mobileOpen} onClose={() => setMobileOpen(false)} title={selectedMember.fullName} className="xl:col-span-4">
            <SelectedDetail member={selectedMember} onOpenCV={handleOpenCV} onCopyZalo={handleCopyZalo} onEdit={() => setEditId(selectedMember.id)} />
          </MobileDetailSheet>
        )}
        {filteredMembers.length === 0 && (
          <div className="xl:col-span-12 text-center text-sm text-gray-400 py-10">Không có thành viên phù hợp.</div>
        )}

      </div>
      </>
      )}

      <EditMemberModal memberId={editId} onClose={() => setEditId(null)} />

      {/* MEMBER CV MODAL */}
      <MemberCVModal
        member={cvMember}
        isOpen={isCvModalOpen}
        onClose={() => setIsCvModalOpen(false)}
      />

    </div>
  );
}

function SelectedDetail({ member, onOpenCV, onCopyZalo, onEdit }: { member: Member; onOpenCV: (m: Member) => void; onCopyZalo: (m: Member) => void; onEdit: () => void }) {
  const { canSend: canZaloSend } = useZaloSend();
  const { member: detail } = useMemberDetail(member.id);
  const { session, can } = useSession();
  const m: Member = detail ? { ...member, ...detail } : member;
  const row = "flex items-center justify-between p-2.5 rounded-xl bg-surface-container-low/70";
  return (
    <div className="bg-white rounded-3xl p-4 sm:p-6 border border-purple-50 shadow-xs flex flex-col gap-4">
      <div className="flex flex-col items-center text-center pb-4 border-b border-gray-100">
        {m.avatarUrl ? (
          <ZoomableImage src={m.avatarUrl} viewer={viewerImageFromSrc(m.avatarUrl, m.fullName)} alt={`Ảnh đại diện của ${m.fullName}`} className="w-16 h-16 rounded-2xl object-cover shadow-md mb-3" />
        ) : (
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-[#5f3add] to-[#7857f8] text-white font-extrabold text-xl flex items-center justify-center shadow-md shadow-purple-200 mb-3">
            {m.avatarText}
          </div>
        )}
        <h2 className="text-base font-bold text-gray-900">{m.fullName}</h2>
        {m.holyName && <span className="text-xs font-semibold text-primary mt-0.5">Tên Thánh: {m.holyName}</span>}
        <span className="mt-1 px-2.5 py-0.5 rounded-full bg-purple-100 text-purple-700 text-xs font-bold">{m.role}</span>
        {m.duty && <span className="mt-1 text-[11px] text-gray-500">{m.duty}</span>}
      </div>

      <div className="space-y-2.5 text-xs">
        <div className={row}>
          <span className="text-gray-400 flex items-center gap-1.5"><Home className="w-3.5 h-3.5" /> Phòng ở</span>
          <span className="font-bold text-gray-900">{m.room}</span>
        </div>
        <div className={row}>
          <span className="text-gray-400 flex items-center gap-1.5"><Phone className="w-3.5 h-3.5" /> Điện thoại</span>
          <span className="font-bold text-gray-900 font-mono">{m.phone || (m.hidePhone ? "Đã ẩn" : "—")}</span>
        </div>
        <div className={row}>
          <span className="text-gray-400 flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5" /> Gia nhập</span>
          <span className="font-bold text-gray-900">{m.joined}</span>
        </div>
        {m.hometown && (
          <div className={row}>
            <span className="text-gray-400 flex items-center gap-1.5">🏡 Quê quán</span>
            <span className="font-medium text-gray-800 text-right truncate max-w-[170px]">{m.hometown}</span>
          </div>
        )}
        {m.university && (
          <div className={row}>
            <span className="text-gray-400 flex items-center gap-1.5"><GraduationCap className="w-3.5 h-3.5" /> Học vụ</span>
            <span className="font-medium text-gray-800 text-right truncate max-w-[200px]">
              {m.studentStatus === "graduated" ? (
                <span className="font-bold text-indigo-700">Đã ra trường ({m.university})</span>
              ) : (
                <span>{m.university}</span>
              )}
            </span>
          </div>
        )}
        {(can("finance.contribution.read_all") || session?.member?.id === m.id) && (
          <div className={row}>
            <span className="text-gray-400 flex items-center gap-1.5">💰 Quỹ kỳ áp dụng</span>
            <span className="font-bold text-gray-900">
              {m.customDuesVnd
                ? `${m.customDuesVnd.toLocaleString("vi-VN")}đ (Định mức riêng)`
                : m.effectiveDuesVnd
                ? `${m.effectiveDuesVnd.toLocaleString("vi-VN")}đ (${m.studentStatus === "graduated" ? "Đã ra trường" : "Sinh viên"})`
                : "—"}
            </span>
          </div>
        )}
        {m.parentPhone && (
          <div className={row}>
            <span className="text-gray-400 flex items-center gap-1.5">🆘 SĐT Khẩn cấp</span>
            <span className="font-mono font-bold text-rose-700">{m.parentPhone}</span>
          </div>
        )}
      </div>

      {m.roomHistory && m.roomHistory.length > 0 && (
        <div className="space-y-1.5">
          <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1.5"><BedDouble className="w-3.5 h-3.5" /> Lịch sử phòng ở</span>
          <ul className="space-y-1 text-xs">
            {m.roomHistory.map((h, i) => (
              <li key={i} className="flex items-center justify-between gap-2 rounded-xl bg-surface-container-low/70 px-2.5 py-1.5">
                <span className="font-bold text-gray-900">{h.roomName || h.roomCode}</span>
                <span className="text-gray-500 text-right">{h.startsOn.slice(8, 10)}/{h.startsOn.slice(5, 7)}/{h.startsOn.slice(0, 4)} → {h.endsOn ? `${h.endsOn.slice(8, 10)}/${h.endsOn.slice(5, 7)}/${h.endsOn.slice(0, 4)}` : "nay"}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {(session?.member?.id === m.id || can("finance.contribution.read_all")) && <MemberContributionHistory memberId={m.id} />}

      <div className="pt-2 flex flex-col gap-2">
        <button
          onClick={() => onOpenCV(m)}
          className="w-full py-2.5 rounded-xl bg-primary hover:bg-[#4d2dbf] text-white text-xs font-bold shadow-md shadow-primary/20 transition flex items-center justify-center gap-2 active:scale-95"
        >
          <FileDown className="w-4 h-4" />
          <span>Xem &amp; Tải Sơ Yếu Lý Lịch (PDF)</span>
        </button>
        <div className="grid grid-cols-2 gap-2">
          {canZaloSend ? (
            <button
              onClick={() => onCopyZalo(m)}
              className="py-2 px-3 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-900 text-xs font-bold transition flex items-center justify-center gap-1.5"
            >
              <Send className="w-3.5 h-3.5 text-primary" />
              <span>Gửi nhóm Zalo</span>
            </button>
          ) : (
            <span />
          )}
          <a
            href={m.phone ? "tel:" + m.phone.split(" ").join("") : undefined}
            className={"py-2 px-3 rounded-xl border border-gray-200 text-gray-700 text-xs font-bold transition flex items-center justify-center gap-1.5 " + (m.phone ? "hover:bg-gray-50" : "opacity-40 pointer-events-none")}
            onClick={(e) => e.stopPropagation()}
          >
            <Phone className="w-4 h-4" />
            Gọi điện
          </a>
        </div>
      </div>

      {/* Tài khoản nhận tiền + mã QR (để anh em/Thủ quỹ chuyển khoản, hoàn tiền) — chính chủ hoặc người quản lý hồ sơ sửa được */}
      <PaymentAccountCard memberId={m.id} canEdit={m.id === session?.member?.id || can("member.update")} />

      <MemberAdminPanel member={m} canEdit={!!detail?.canEdit} onEdit={onEdit} />
    </div>
  );
}
