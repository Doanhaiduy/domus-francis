"use client";

import React, { useMemo, useState } from "react";
import {
  Briefcase,
  Download,
  ExternalLink,
  FileCheck2,
  GraduationCap,
  HeartHandshake,
  Loader2,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Search,
  Trash2,
  UsersRound,
  X,
} from "lucide-react";
import { Portal } from "@/components/ui/Portal";
import { MobileDrawer } from "@/components/ui/MobileDrawer";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { CustomDatePicker, CustomInput, CustomSelect, CustomTextarea, CustomToggle, type SelectOption } from "@/components/ui/FormControls";
import { useApp } from "@/lib/store";
import { errorMessage } from "@/lib/api";
import { alumniApi, alumniOppApi, useAlumni, useAlumniOpportunities } from "@/lib/data/alumni";
import {
  OPPORTUNITY_KIND_LABEL,
  OPPORTUNITY_KINDS,
  type AlumniDto,
  type AlumniOpportunityDto,
  type AlumniOpportunityKind,
} from "@/lib/types/alumni";
import { cn } from "@/lib/utils";
import { ZoomableImage } from "@/components/ui/ZoomableImage";
import { viewerImageFromSrc } from "@/lib/image-viewer";

type Filter = "alumni" | "left" | "all";
type SubTab = "directory" | "opportunities";

const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase();
const dmy = (iso: string | null) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : "—");

const KIND_BADGE: Record<AlumniOpportunityKind, string> = {
  internship: "bg-sky-50 text-sky-700 border-sky-200",
  job: "bg-emerald-50 text-emerald-700 border-emerald-200",
  scholarship: "bg-amber-50 text-amber-700 border-amber-200",
  mentorship: "bg-purple-50 text-primary border-purple-200",
};

const KIND_OPTIONS: SelectOption<AlumniOpportunityKind>[] = OPPORTUNITY_KINDS.map((k) => ({
  value: k,
  label: OPPORTUNITY_KIND_LABEL[k],
}));

async function exportExcel(items: AlumniDto[]) {
  const writeExcelFile = (await import("write-excel-file/browser")).default;
  const head = (v: string) => ({ value: v, fontWeight: "bold" as const, backgroundColor: "#EDE9FE", align: "center" as const });
  const rows = [
    ["Họ và tên", "Trạng thái", "Ngày rời / ra trường", "Năm ra trường", "Trường", "Ngành", "Nghề nghiệp", "Nơi làm việc", "Thành phố", "Số điện thoại", "Email", "Còn giữ liên lạc", "Cố vấn", "Chủ đề cố vấn"].map(head),
    ...items.map((a) =>
      [
        a.fullName,
        a.status === "alumni" ? "Cựu thành viên" : "Đã rời",
        dmy(a.leftOn),
        a.graduationYear ? String(a.graduationYear) : "",
        a.university ?? "",
        a.major ?? "",
        a.occupation ?? "",
        a.workplace ?? "",
        a.city ?? "",
        a.phone,
        a.email ?? "",
        a.keepsContact ? "Có" : "Chưa",
        a.willingToMentor ? "Có" : "Chưa",
        a.mentorTopics ?? "",
      ].map((v) => ({ value: v, type: String }))
    ),
  ];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await (writeExcelFile as any)([{ data: rows, sheet: "Cuu thanh vien", columns: [26, 16, 18, 14, 28, 24, 24, 28, 18, 16, 28, 16, 12, 28].map((width) => ({ width })) }]).toFile("Cuu_thanh_vien.xlsx");
}

/** Mạng lưới cựu thành viên & Cố vấn nghề nghiệp: danh bạ cựu, mentor/review CV, bảng tin cơ hội thực tập/việc làm. */
export default function AlumniPanel() {
  const [subTab, setSubTab] = useState<SubTab>("directory");
  const { items, canManage, isLoading } = useAlumni();
  const oppQ = useAlumniOpportunities();

  const [filter, setFilter] = useState<Filter>("alumni");
  const [q, setQ] = useState("");
  const [onlyContact, setOnlyContact] = useState(false);
  const [onlyMentors, setOnlyMentors] = useState(false);
  const [editing, setEditing] = useState<AlumniDto | null>(null);

  const shown = useMemo(() => {
    const k = fold(q.trim());
    return items.filter(
      (a) =>
        (filter === "all" || a.status === filter) &&
        (!onlyContact || a.keepsContact) &&
        (!onlyMentors || a.willingToMentor) &&
        (!k || [a.fullName, a.name, a.occupation, a.workplace, a.city, a.university, a.major, a.mentorTopics].some((v) => v && fold(v).includes(k)))
    );
  }, [items, filter, q, onlyContact, onlyMentors]);

  const counts = {
    alumni: items.filter((a) => a.status === "alumni").length,
    left: items.filter((a) => a.status === "left").length,
    mentors: items.filter((a) => a.willingToMentor).length,
  };
  const openOppCount = oppQ.items.filter((o) => !o.isClosed).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setSubTab("directory")}
          className={cn(
            "inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl text-xs font-bold transition",
            subTab === "directory" ? "bg-primary text-white shadow-xs" : "bg-white border border-purple-100 text-gray-700 hover:bg-purple-50"
          )}
        >
          <UsersRound className="w-3.5 h-3.5" /> Danh bạ &amp; Cố vấn ({counts.alumni})
        </button>
        <button
          type="button"
          onClick={() => setSubTab("opportunities")}
          className={cn(
            "inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl text-xs font-bold transition",
            subTab === "opportunities" ? "bg-primary text-white shadow-xs" : "bg-white border border-purple-100 text-gray-700 hover:bg-purple-50"
          )}
        >
          <Briefcase className="w-3.5 h-3.5" /> Cơ hội Thực tập &amp; Việc làm
          {openOppCount > 0 && (
            <span className={cn("px-1.5 py-0.5 rounded-full text-[10px] font-extrabold", subTab === "opportunities" ? "bg-white/20 text-white" : "bg-purple-100 text-primary")}>
              {openOppCount}
            </span>
          )}
        </button>
      </div>

      {subTab === "opportunities" ? (
        <OpportunitiesView items={oppQ.items} isLoading={oppQ.isLoading} />
      ) : (
        <>
          <div className="flex flex-col xl:flex-row xl:items-center gap-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Tìm tên, nghề nghiệp, chuyên môn cố vấn, thành phố…"
                aria-label="Tìm cựu thành viên"
                className="w-full xl:w-80 pl-9 pr-3 py-2 rounded-xl border border-gray-200 bg-white text-xs text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-200 focus:border-purple-400"
              />
            </div>
            <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
              {(
                [
                  ["alumni", `Cựu thành viên (${counts.alumni})`],
                  ["left", `Đã rời (${counts.left})`],
                  ["all", "Tất cả"],
                ] as [Filter, string][]
              ).map(([k, label]) => (
                <button key={k} onClick={() => setFilter(k)} className={cn("px-3.5 py-1.5 rounded-xl font-bold text-xs transition shrink-0", filter === k ? "bg-primary text-white shadow-xs" : "bg-surface-container-low text-gray-700 hover:bg-purple-100")}>
                  {label}
                </button>
              ))}
              <button onClick={() => setOnlyContact((v) => !v)} aria-pressed={onlyContact} className={cn("px-3.5 py-1.5 rounded-xl font-bold text-xs transition shrink-0 border", onlyContact ? "bg-emerald-600 border-emerald-600 text-white" : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50")}>
                Còn giữ liên lạc
              </button>
              <button onClick={() => setOnlyMentors((v) => !v)} aria-pressed={onlyMentors} className={cn("inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl font-bold text-xs transition shrink-0 border", onlyMentors ? "bg-purple-600 border-purple-600 text-white" : "border-purple-200 bg-purple-50/50 text-primary hover:bg-purple-50")}>
                <HeartHandshake className="w-3.5 h-3.5" /> Sẵn sàng cố vấn ({counts.mentors})
              </button>
            </div>
            {canManage && shown.length > 0 && (
              <button onClick={() => void exportExcel(shown)} className="xl:ml-auto inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-purple-200 bg-white text-primary text-xs font-bold hover:bg-purple-50 transition">
                <Download className="w-4 h-4" /> Xuất Excel ({shown.length})
              </button>
            )}
          </div>

          {isLoading && !items.length ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="shimmer-box h-36 rounded-2xl" />)}</div>
          ) : shown.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-purple-200 bg-white p-12 text-center">
              <UsersRound className="w-10 h-10 text-gray-300 mx-auto mb-3" />
              <p className="font-bold text-gray-900">{items.length ? "Không có cựu thành viên nào khớp" : "Chưa có cựu thành viên"}</p>
              <p className="text-sm text-gray-500 mt-1 max-w-md mx-auto">{items.length ? "Thử bỏ bớt bộ lọc." : "Khi một thành viên ra trường hoặc rời lưu xá (Hồ sơ → Trạng thái), họ sẽ xuất hiện ở đây."}</p>
            </div>
          ) : (
            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {shown.map((a) => (
                <li key={a.id} className="bg-white border border-purple-100 rounded-2xl p-4 flex flex-col gap-2.5 shadow-xs min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      {a.avatarUrl ? (
                        <ZoomableImage src={a.avatarUrl} viewer={viewerImageFromSrc(a.avatarUrl, a.fullName)} alt={`Ảnh đại diện của ${a.fullName}`} className="w-11 h-11 rounded-full object-cover shrink-0" />
                      ) : (
                        <span className="w-11 h-11 rounded-full bg-purple-100 text-primary font-extrabold flex items-center justify-center shrink-0">{a.name.split(" ").slice(-1)[0].slice(0, 2).toUpperCase()}</span>
                      )}
                      <div className="min-w-0">
                        <p className="font-extrabold text-gray-900 truncate">{a.fullName}</p>
                        <p className="text-[11px] text-gray-500">
                          {a.status === "alumni" ? "Cựu thành viên" : "Đã rời lưu xá"} · {dmy(a.leftOn)}
                          {a.graduationYear ? ` · K.${a.graduationYear}` : ""}
                        </p>
                      </div>
                    </div>
                    {a.canEdit && (
                      <button onClick={() => setEditing(a)} aria-label={`Sửa hồ sơ cựu ${a.fullName}`} title="Sửa hồ sơ cựu" className="p-1.5 rounded-lg text-gray-400 hover:bg-purple-50 hover:text-primary transition">
                        <Pencil className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {(a.university || a.major) && <p className="text-xs text-gray-600">{[a.university, a.major].filter(Boolean).join(" · ")}</p>}

                  <ul className="space-y-1 text-xs text-gray-700">
                    {(a.occupation || a.workplace) && (
                      <li className="flex gap-1.5">
                        <Briefcase className="w-3.5 h-3.5 text-gray-400 mt-0.5 shrink-0" />
                        <span>{[a.occupation, a.workplace].filter(Boolean).join(" — ")}</span>
                      </li>
                    )}
                    {a.city && (
                      <li className="flex gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-gray-400 mt-0.5 shrink-0" />
                        <span>{a.city}</span>
                      </li>
                    )}
                    {a.phone && (
                      <li className="flex gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-gray-400 mt-0.5 shrink-0" />
                        <a href={`tel:${a.phone.replace(/\s/g, "")}`} className="hover:text-primary">{a.phone}</a>
                      </li>
                    )}
                    {a.email && (
                      <li className="flex gap-1.5 min-w-0">
                        <Mail className="w-3.5 h-3.5 text-gray-400 mt-0.5 shrink-0" />
                        <a href={`mailto:${a.email}`} className="hover:text-primary truncate">{a.email}</a>
                      </li>
                    )}
                  </ul>

                  {a.willingToMentor && a.mentorTopics && (
                    <div className="rounded-xl bg-purple-50/70 border border-purple-100 px-3 py-2 text-[11px] text-purple-900">
                      <span className="font-bold block">Chủ đề cố vấn:</span>
                      <span>{a.mentorTopics}</span>
                    </div>
                  )}

                  {a.note && <p className="text-[11px] text-gray-500 bg-gray-50 rounded-lg px-2.5 py-1.5">{a.note}</p>}

                  <div className="mt-auto pt-1 flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex flex-wrap gap-1.5">
                      {a.keepsContact ? (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold uppercase tracking-wider">Còn giữ liên lạc</span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-gray-100 text-gray-500 text-[10px] font-extrabold uppercase tracking-wider">Chưa rõ</span>
                      )}
                      {a.willingToMentor && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-purple-100 text-primary text-[10px] font-extrabold uppercase tracking-wider">
                          <HeartHandshake className="w-3 h-3" /> Cố vấn
                        </span>
                      )}
                      {a.cvReviewAvailable && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 text-[10px] font-extrabold uppercase tracking-wider">
                          <FileCheck2 className="w-3 h-3" /> Review CV
                        </span>
                      )}
                    </div>
                    {a.contactLink && /^https?:\/\//i.test(a.contactLink) && (
                      <a href={a.contactLink} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[11px] font-bold text-primary hover:underline">
                        Liên hệ <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}

          {editing && <AlumniEditModal item={editing} onClose={() => setEditing(null)} />}
        </>
      )}
    </div>
  );
}

function OpportunitiesView({ items, isLoading }: { items: AlumniOpportunityDto[]; isLoading: boolean }) {
  const { showToast } = useApp();
  const [kindFilter, setKindFilter] = useState<AlumniOpportunityKind | "all">("all");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<AlumniOpportunityDto | null>(null);
  const [delTarget, setDelTarget] = useState<AlumniOpportunityDto | null>(null);

  const [kind, setKind] = useState<AlumniOpportunityKind>("internship");
  const [title, setTitle] = useState("");
  const [company, setCompany] = useState("");
  const [location, setLocation] = useState("");
  const [majorTags, setMajorTags] = useState("");
  const [description, setDescription] = useState("");
  const [applyUrl, setApplyUrl] = useState("");
  const [expiresOn, setExpiresOn] = useState("");
  const [isClosed, setIsClosed] = useState(false);
  const [busy, setBusy] = useState(false);

  const filtered = useMemo(
    () => items.filter((o) => kindFilter === "all" || o.kind === kindFilter),
    [items, kindFilter]
  );

  const openForm = (o: AlumniOpportunityDto | null) => {
    setEditing(o);
    setKind(o?.kind ?? "internship");
    setTitle(o?.title ?? "");
    setCompany(o?.company ?? "");
    setLocation(o?.location ?? "");
    setMajorTags(o?.majorTags ?? "");
    setDescription(o?.description ?? "");
    setApplyUrl(o?.applyUrl ?? "");
    setExpiresOn(o?.expiresOn ?? "");
    setIsClosed(o?.isClosed ?? false);
    setDrawerOpen(true);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const payload = {
        kind,
        title,
        company: company || null,
        location: location || null,
        majorTags: majorTags || null,
        description,
        applyUrl: applyUrl || null,
        expiresOn: expiresOn || null,
        isClosed,
      };
      if (editing) await alumniOppApi.update(editing.id, payload);
      else await alumniOppApi.create(payload);
      setDrawerOpen(false);
      showToast("success", editing ? "Đã cập nhật cơ hội." : "Đã đăng cơ hội mới cho cộng đoàn!");
    } catch (err) {
      showToast("error", errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setKindFilter("all")}
            className={cn("px-3.5 py-1.5 rounded-xl text-xs font-bold transition", kindFilter === "all" ? "bg-primary text-white" : "bg-white border border-purple-100 text-gray-700 hover:bg-purple-50")}
          >
            Tất cả ({items.length})
          </button>
          {OPPORTUNITY_KINDS.map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setKindFilter(k)}
              className={cn("px-3.5 py-1.5 rounded-xl text-xs font-bold transition", kindFilter === k ? "bg-primary text-white" : "bg-white border border-purple-100 text-gray-700 hover:bg-purple-50")}
            >
              {OPPORTUNITY_KIND_LABEL[k]}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => openForm(null)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary hover:bg-primary-container text-white text-xs font-bold shadow-xs transition"
        >
          <Plus className="w-4 h-4" /> Đăng cơ hội mới
        </button>
      </div>

      {isLoading && !items.length ? (
        <div className="grid gap-4 sm:grid-cols-2">{[0, 1].map((i) => <div key={i} className="shimmer-box h-36 rounded-2xl" />)}</div>
      ) : filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-purple-200 bg-white p-10 text-center">
          <GraduationCap className="w-10 h-10 text-gray-300 mx-auto mb-2" />
          <p className="font-bold text-gray-900">Chưa có tin thực tập / việc làm nào</p>
          <p className="text-xs text-gray-500 mt-1">Anh em cựu thành viên hoặc ban điều hành có thể chia sẻ vị trí tuyển dụng, học bổng hoặc buổi mentor cho các em.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {filtered.map((o) => (
            <div key={o.id} className={cn("rounded-3xl bg-white border border-purple-100 p-5 shadow-xs flex flex-col gap-3 min-w-0", o.isClosed && "opacity-65")}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={cn("px-2.5 py-0.5 rounded-full border text-[10px] font-extrabold", KIND_BADGE[o.kind])}>
                      {OPPORTUNITY_KIND_LABEL[o.kind]}
                    </span>
                    {o.isClosed && <span className="px-2 py-0.5 rounded-full bg-gray-100 text-gray-500 text-[10px] font-bold">Đã đóng</span>}
                    {o.expiresOn && <span className="text-[11px] text-gray-400">Hạn: {dmy(o.expiresOn)}</span>}
                  </div>
                  <h3 className="text-sm font-extrabold text-gray-900 mt-1.5">{o.title}</h3>
                  {(o.company || o.location) && (
                    <p className="text-xs text-gray-500 mt-0.5">{[o.company, o.location].filter(Boolean).join(" · ")}</p>
                  )}
                </div>
                {o.canEdit && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button type="button" onClick={() => openForm(o)} className="p-1.5 rounded-lg text-gray-400 hover:text-primary hover:bg-purple-50" title="Sửa">
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" onClick={() => setDelTarget(o)} className="p-1.5 rounded-lg text-gray-400 hover:text-rose-600 hover:bg-rose-50" title="Xóa">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              <p className="text-xs text-gray-700 whitespace-pre-line leading-relaxed">{o.description}</p>

              {o.majorTags && (
                <p className="text-[11px] text-primary font-semibold">Ngành phù hợp: {o.majorTags}</p>
              )}

              <div className="mt-auto pt-2 border-t border-gray-100 flex items-center justify-between gap-2 text-[11px] text-gray-500">
                <span>Đăng bởi <b className="text-gray-800">{o.postedByName}</b></span>
                {o.applyUrl && (
                  <a
                    href={o.applyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-purple-50 text-primary font-bold hover:bg-purple-100 transition"
                  >
                    Xem chi tiết / Ứng tuyển <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <MobileDrawer open={drawerOpen} onOpenChange={setDrawerOpen} title={editing ? "Cập nhật cơ hội" : "Đăng cơ hội thực tập / việc làm"}>
        <form onSubmit={save} className="space-y-3.5">
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Loại tin *</label>
            <CustomSelect value={kind} onChange={setKind} options={KIND_OPTIONS} />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Tiêu đề *</label>
            <CustomInput value={title} onChange={(e) => setTitle(e.target.value)} placeholder="VD: Thực tập sinh Backend Node.js / Review CV ngành Tài chính" required />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Công ty / Đơn vị</label>
              <CustomInput value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Tên công ty / tổ chức" />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Địa điểm</label>
              <CustomInput value={location} onChange={(e) => setLocation(e.target.value)} placeholder="TP.HCM / Hà Nội / Remote" />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Ngành / Kỹ năng</label>
              <CustomInput value={majorTags} onChange={(e) => setMajorTags(e.target.value)} placeholder="CNTT, Kế toán, Marketing…" />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Hạn nộp (tùy chọn)</label>
              <CustomDatePicker value={expiresOn} onChange={setExpiresOn} placeholder="Chọn ngày hết hạn" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Link ứng tuyển / Liên hệ</label>
            <CustomInput value={applyUrl} onChange={(e) => setApplyUrl(e.target.value)} placeholder="https://..." />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Mô tả chi tiết *</label>
            <CustomTextarea value={description} onChange={(e) => setDescription(e.target.value)} rows={4} required placeholder="Yêu cầu, quyền lợi, cách liên hệ trực tiếp với anh/chị cựu…" />
          </div>
          {editing && (
            <div className="pt-1">
              <CustomToggle checked={isClosed} onChange={setIsClosed} label="Đánh dấu đã đóng / đủ người" />
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setDrawerOpen(false)} className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-700">
              Hủy
            </button>
            <button type="submit" disabled={busy} className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold disabled:opacity-60">
              {busy ? "Đang lưu…" : "Lưu tin"}
            </button>
          </div>
        </form>
      </MobileDrawer>

      <ConfirmDialog
        isOpen={!!delTarget}
        onClose={() => setDelTarget(null)}
        onConfirm={async () => {
          if (!delTarget) return;
          await alumniOppApi.remove(delTarget.id);
          setDelTarget(null);
          showToast("success", "Đã xóa tin cơ hội.");
        }}
        title="Xóa tin cơ hội?"
        message={`Xóa “${delTarget?.title ?? ""}”?`}
        confirmText="Xóa"
      />
    </div>
  );
}

function AlumniEditModal({ item, onClose }: { item: AlumniDto; onClose: () => void }) {
  const { showToast } = useApp();
  const [year, setYear] = useState(item.graduationYear ? String(item.graduationYear) : "");
  const [occupation, setOccupation] = useState(item.occupation ?? "");
  const [workplace, setWorkplace] = useState(item.workplace ?? "");
  const [city, setCity] = useState(item.city ?? "");
  const [keeps, setKeeps] = useState(item.keepsContact);
  const [note, setNote] = useState(item.note ?? "");
  const [willingToMentor, setWillingToMentor] = useState(item.willingToMentor);
  const [mentorTopics, setMentorTopics] = useState(item.mentorTopics ?? "");
  const [cvReviewAvailable, setCvReviewAvailable] = useState(item.cvReviewAvailable);
  const [contactLink, setContactLink] = useState(item.contactLink ?? "");
  const [busy, setBusy] = useState(false);

  const save = async () => {
    const y = year.trim() ? Number(year) : null;
    if (y !== null && (!Number.isInteger(y) || y < 1980 || y > 2100)) return showToast("error", "Năm ra trường không hợp lệ (1980–2100).");
    setBusy(true);
    try {
      await alumniApi.save(item.id, {
        graduationYear: y,
        occupation: occupation.trim() || null,
        workplace: workplace.trim() || null,
        city: city.trim() || null,
        keepsContact: keeps,
        note: note.trim() || null,
        willingToMentor,
        mentorTopics: mentorTopics.trim() || null,
        cvReviewAvailable,
        contactLink: contactLink.trim() || null,
      });
      showToast("success", "Đã lưu hồ sơ cựu.");
      onClose();
    } catch (e) {
      showToast("error", errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Portal>
      <div onClick={() => !busy && onClose()} className="fixed inset-0 z-[999] bg-black/60 backdrop-blur-xs p-3 sm:p-6 flex items-center justify-center animate-fadeIn">
        <div role="dialog" aria-modal="true" aria-label="Hồ sơ cựu thành viên" onClick={(e) => e.stopPropagation()} className="bg-white rounded-3xl w-full max-w-md max-h-[92vh] shadow-2xl border border-gray-100 flex flex-col animate-scaleIn">
          <div className="flex items-start justify-between gap-3 p-5 pb-3">
            <div>
              <h3 className="text-base font-extrabold text-gray-900">Hồ sơ cựu: {item.fullName}</h3>
              <p className="text-xs text-gray-500 mt-0.5">Giúp anh em giữ liên lạc và giới thiệu việc làm, thực tập cho các em.</p>
            </div>
            <button type="button" onClick={onClose} disabled={busy} aria-label="Đóng" className="p-1.5 rounded-xl hover:bg-gray-100 text-gray-400">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="px-5 pb-4 overflow-y-auto custom-scroll space-y-3.5">
            <CustomInput label="Năm ra trường" value={year} onChange={(e) => setYear(e.target.value.replace(/\D/g, "").slice(0, 4))} inputMode="numeric" placeholder="VD: 2025" />
            <CustomInput label="Nghề nghiệp / vị trí" value={occupation} onChange={(e) => setOccupation(e.target.value)} maxLength={120} placeholder="VD: Kỹ sư phần mềm" />
            <CustomInput label="Nơi làm việc" value={workplace} onChange={(e) => setWorkplace(e.target.value)} maxLength={200} placeholder="VD: Công ty ABC" />
            <CustomInput label="Thành phố đang sống" value={city} onChange={(e) => setCity(e.target.value)} maxLength={100} placeholder="VD: TP. Hồ Chí Minh" />
            <CustomTextarea label="Ghi chú" value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={500} placeholder="VD: Sẵn lòng hướng dẫn thực tập, hay về dự lễ bổn mạng." />
            <div className="rounded-xl border border-purple-100 bg-purple-50/50 p-3 space-y-3">
              <CustomToggle checked={keeps} onChange={setKeeps} label="Còn giữ liên lạc & đồng ý chia sẻ" description="Bật khi cựu thành viên đã đồng ý: thông tin nghề nghiệp này hiện cho mọi thành viên trong cộng đoàn xem." />
              <CustomToggle checked={willingToMentor} onChange={setWillingToMentor} label="Sẵn sàng cố vấn (Mentor)" description="Nhận hướng dẫn định hướng nghề nghiệp, thực tập cho anh em đang học." />
              {willingToMentor && (
                <>
                  <CustomInput label="Chủ đề cố vấn" value={mentorTopics} onChange={(e) => setMentorTopics(e.target.value)} maxLength={300} placeholder="VD: Lộ trình Backend, phỏng vấn Big4, học bổng thạc sĩ…" />
                  <CustomToggle checked={cvReviewAvailable} onChange={setCvReviewAvailable} label="Nhận xem & góp ý CV" />
                  <CustomInput label="Link liên hệ (LinkedIn / Facebook / Zalo)" value={contactLink} onChange={(e) => setContactLink(e.target.value)} maxLength={300} placeholder="https://..." />
                </>
              )}
            </div>
          </div>
          <div className="px-5 py-3.5 border-t border-gray-100 flex justify-end gap-2.5">
            <button type="button" onClick={onClose} disabled={busy} className="px-4 py-2 rounded-xl text-xs font-bold text-gray-600 hover:bg-gray-100 transition">Hủy</button>
            <button type="button" onClick={save} disabled={busy} className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary-container transition active:scale-95 disabled:opacity-60">
              {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}Lưu
            </button>
          </div>
        </div>
      </div>
    </Portal>
  );
}
