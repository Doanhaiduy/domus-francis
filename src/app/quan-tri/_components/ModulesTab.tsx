"use client";

// Ẩn/hiện phân hệ: Admin tạm khóa phân hệ không dùng tới — thanh bên làm mờ + nhãn "Bảo trì", mở trang thấy lời nhắn.
import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { LayoutPanelLeft, Wrench, Save, Undo2, Boxes, ExternalLink, Sparkles, BellRing } from "lucide-react";
import { useApp } from "@/lib/store";
import { ToggleListSkeleton } from "@/components/settings/TabSkeletons";
import { errorMessage } from "@/lib/api";
import { modulesApi, useModules } from "@/lib/data/modules";
import { refreshSettings, settingsApi, useSettings } from "@/lib/data/settings";
import { useWrappedConfig, wrappedApi } from "@/lib/data/community-fun";
import { DEFAULT_MAINTENANCE_MESSAGE, TOGGLEABLE_MODULES, type DisabledModules } from "@/lib/modules";
import { CustomInput, CustomSelect, CustomToggle, type SelectOption } from "@/components/ui/FormControls";
import { sameSettingValue } from "@/lib/types/settings";

export default function ModulesTab() {
  const { showToast } = useApp();
  const { disabled, canManage, isLoading } = useModules();
  const { settings, mutate: mutateSettings } = useSettings(true);
  const tourSetting = settings.find((s) => s.key === "org.tour_3d_public");
  const tourPublic = tourSetting?.value === true;
  const [savingTourPublic, setSavingTourPublic] = useState(false);
  const { data: wrappedCfg } = useWrappedConfig(true);
  const currentYear = new Date().getFullYear();
  const [wEnabled, setWEnabled] = useState(false);
  const [wYear, setWYear] = useState(currentYear);
  const [wMessage, setWMessage] = useState("");
  const [wNotify, setWNotify] = useState(true);
  const [wZalo, setWZalo] = useState(false);
  const [savingWrapped, setSavingWrapped] = useState(false);

  useEffect(() => {
    if (!wrappedCfg) return;
    setWEnabled(wrappedCfg.enabled);
    setWYear(wrappedCfg.year);
    setWMessage(wrappedCfg.message);
    setWNotify(!wrappedCfg.notifiedThisYear);
  }, [wrappedCfg]);

  const yearOptions: SelectOption<number>[] = [currentYear, currentYear - 1, currentYear - 2].map((y) => ({
    value: y,
    label: `Năm ${y}`,
  }));

  const saveWrapped = async () => {
    if (!wrappedCfg?.canManage) return;
    setSavingWrapped(true);
    try {
      const r = await wrappedApi.saveConfig({
        enabled: wEnabled,
        year: wYear,
        message: wMessage.trim(),
        sendNotification: wEnabled && wNotify,
        sendZalo: wEnabled && wZalo,
      });
      if (wEnabled) {
        const extra = r.notifiedCount > 0 ? ` Đã gửi thông báo tới ${r.notifiedCount} thành viên${r.zaloSent ? " + nhóm Zalo" : ""}.` : r.zaloSent ? " Đã gửi vào nhóm Zalo." : "";
        showToast("success", `Đã mở Lưu Xá Wrapped ${wYear} trên Trang chủ & Góc Sinh Hoạt.${extra}`);
      } else {
        showToast("success", "Đã ẩn Lưu Xá Wrapped khỏi Trang chủ và thành viên thường.");
      }
      setWNotify(false);
      setWZalo(false);
    } catch (e) {
      showToast("error", errorMessage(e));
    } finally {
      setSavingWrapped(false);
    }
  };
  const [draft, setDraft] = useState<DisabledModules>({});
  const [saving, setSaving] = useState(false);

  const toggleTourPublic = async (next: boolean) => {
    if (!canManage || !tourSetting) return;
    setSavingTourPublic(true);
    try {
      await settingsApi.save([{ key: "org.tour_3d_public", value: next, version: tourSetting.version }]);
      await Promise.all([mutateSettings(), refreshSettings()]);
      showToast("success", next ? "Đã bật trang Tham quan 3D công khai (/tham-quan-nha)." : "Đã chuyển Tham quan 3D về chế độ chỉ nội bộ (/tham-quan).");
    } catch (e) {
      showToast("error", errorMessage(e));
    } finally {
      setSavingTourPublic(false);
    }
  };

  useEffect(() => setDraft(disabled), [JSON.stringify(disabled)]); // eslint-disable-line react-hooks/exhaustive-deps
  const dirty = useMemo(() => !sameSettingValue(draft, disabled), [draft, disabled]);
  const hiddenCount = Object.keys(draft).length;

  const toggle = (href: string, on: boolean) =>
    setDraft((d) => {
      const n = { ...d };
      if (on) delete n[href];
      else n[href] = { message: disabled[href]?.message ?? "" };
      return n;
    });
  const setMessage = (href: string, message: string) => setDraft((d) => ({ ...d, [href]: { ...d[href], message } }));

  const save = async () => {
    setSaving(true);
    try {
      await modulesApi.save(draft);
      showToast("success", hiddenCount ? `Đã lưu — ${hiddenCount} phân hệ đang bảo trì.` : "Đã lưu — mọi phân hệ đều hoạt động.");
    } catch (e) {
      showToast("error", errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  if (isLoading) return <ToggleListSkeleton rows={9} />;

  return (
    <div className="flex flex-col gap-5 animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl p-4 sm:p-6 border border-purple-50 shadow-xs flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-gray-100">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-purple-100 text-primary flex items-center justify-center shrink-0">
              <LayoutPanelLeft className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-gray-900 text-sm">Phân hệ hiển thị</h3>
              <p className="text-[11px] text-gray-500 leading-relaxed">
                Tắt phân hệ chưa dùng tới: mục đó bị làm mờ trên thanh bên (nhãn “Bảo trì”), thành viên mở vào sẽ thấy lời nhắn bên dưới.
                Dữ liệu không bị xóa — bật lại là dùng tiếp. Tổng quan, Cài đặt và Hướng dẫn luôn mở.
              </p>
            </div>
          </div>
        </div>

        {!canManage && (
          <p className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-100 text-[11px] text-amber-800">
            🔒 Chỉ Admin/Trưởng nhà (quyền sửa cấu hình hệ thống) mới thay đổi được mục này.
          </p>
        )}

        <div className="flex flex-col divide-y divide-gray-100">
          {TOGGLEABLE_MODULES.map((m) => {
            const off = !!draft[m.href];
            return (
              <div key={m.href} className="py-3 flex flex-col gap-2">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-xs text-gray-900">{m.label}</span>
                      {off ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[10px] font-bold">
                          <Wrench className="w-3 h-3" /> Bảo trì
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">Đang hoạt động</span>
                      )}
                    </div>
                    <p className="text-[11px] text-gray-500">{m.description}</p>
                  </div>
                  <div className="shrink-0">
                    <CustomToggle checked={!off} onChange={(v) => toggle(m.href, v)} disabled={!canManage || saving} />
                  </div>
                </div>
                {off && (
                  <input
                    value={draft[m.href]?.message ?? ""}
                    onChange={(e) => setMessage(m.href, e.target.value)}
                    disabled={!canManage}
                    maxLength={300}
                    placeholder={DEFAULT_MAINTENANCE_MESSAGE}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs focus:outline-none focus:border-primary disabled:bg-gray-50"
                  />
                )}
              </div>
            );
          })}
        </div>

        {canManage && (
          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-gray-100">
            {dirty && (
              <button onClick={() => setDraft(disabled)} disabled={saving} className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-bold text-gray-600 hover:bg-gray-100">
                <Undo2 className="w-3.5 h-3.5" /> Hủy thay đổi
              </button>
            )}
            <button
              onClick={save}
              disabled={saving || !dirty}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary hover:bg-[#4d2dbf] text-white font-bold text-xs shadow-md shadow-purple-200 disabled:opacity-50"
            >
              <Save className="w-4 h-4" /> {saving ? "Đang lưu…" : "Lưu"}
            </button>
          </div>
        )}
      </div>

      <div className="bg-white rounded-3xl p-4 sm:p-6 border border-purple-50 shadow-xs flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-purple-100 text-primary flex items-center justify-center shrink-0">
              <Boxes className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-bold text-gray-900 text-sm">Tham quan lưu xá 3D — Chế độ công khai</h3>
                {tourPublic ? (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                    Đang công khai (/tham-quan-nha)
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 text-[10px] font-bold">
                    Chỉ nội bộ (/tham-quan)
                  </span>
                )}
              </div>
              <p className="text-[11px] text-gray-500 leading-relaxed mt-0.5">
                Khi tắt (mặc định), chỉ thành viên đã đăng nhập mới xem được mô hình 3D nhà lưu xá. Khi bật, trang công khai <code className="text-purple-700 font-semibold">/tham-quan-nha</code> sẽ mở cho khách tìm hiểu lưu xá và hiện trên thanh menu công khai.
              </p>
              <div className="flex flex-wrap items-center gap-3 mt-2 text-[11px] font-semibold">
                <Link href="/tham-quan" className="inline-flex items-center gap-1 text-primary hover:underline">
                  Mở bản nội bộ <ExternalLink className="w-3 h-3" />
                </Link>
                {tourPublic && (
                  <Link href="/tham-quan-nha" target="_blank" className="inline-flex items-center gap-1 text-emerald-700 hover:underline">
                    Mở trang công khai <ExternalLink className="w-3 h-3" />
                  </Link>
                )}
              </div>
            </div>
          </div>
          <div className="shrink-0">
            <CustomToggle
              checked={tourPublic}
              onChange={toggleTourPublic}
              disabled={!canManage || !tourSetting || savingTourPublic}
            />
          </div>
        </div>
      </div>

      {/* Lưu Xá Wrapped cuối năm */}
      <div className="bg-white rounded-3xl p-4 sm:p-6 border border-purple-50 shadow-xs flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-purple-100 text-primary flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-bold text-gray-900 text-sm">Lưu Xá Wrapped — Tổng kết cuối năm</h3>
                {wrappedCfg?.enabled ? (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                    Đang mở cho cả nhà · Năm {wrappedCfg.year}
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 text-[10px] font-bold">
                    Đang ẩn — chờ cuối năm
                  </span>
                )}
              </div>
              <p className="text-[11px] text-gray-500 leading-relaxed mt-0.5">
                Khi Admin bật, thanh nổi bật <b>Lưu Xá Wrapped</b> sẽ hiện ở đầu Trang chủ, mở tab trong Góc Sinh Hoạt và có thể gửi thông báo mời cả nhà cùng xem lại 1 năm qua. Khi tắt, chỉ Admin xem trước được.
              </p>
            </div>
          </div>
          <div className="shrink-0">
            <CustomToggle
              checked={wEnabled}
              onChange={setWEnabled}
              disabled={!wrappedCfg?.canManage || savingWrapped}
            />
          </div>
        </div>

        {!wrappedCfg?.canManage && (
          <p className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-100 text-[11px] text-amber-800">
            🔒 Chỉ Admin mới bật/tắt Lưu Xá Wrapped và gửi thông báo toàn nhà.
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div className="sm:col-span-1">
            <CustomSelect
              label="Năm tổng kết"
              value={wYear}
              onChange={setWYear}
              options={yearOptions}
              disabled={!wrappedCfg?.canManage || savingWrapped}
            />
          </div>
          <div className="sm:col-span-3">
            <CustomInput
              label="Lời nhắn trên thanh nổi bật Trang chủ & Thông báo"
              value={wMessage}
              onChange={(e) => setWMessage(e.target.value)}
              maxLength={240}
              placeholder="Cùng nhìn lại hành trình một năm đáng nhớ dưới mái nhà Lưu Xá Phanxicô!"
              disabled={!wrappedCfg?.canManage || savingWrapped}
            />
          </div>
        </div>

        {wEnabled && wrappedCfg?.canManage && (
          <div className="p-3 rounded-2xl bg-purple-50/60 border border-purple-100 space-y-2 text-xs">
            <label className="flex items-start gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={wNotify}
                onChange={(e) => setWNotify(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-primary rounded"
              />
              <span className="text-gray-700 leading-snug">
                <b className="text-gray-900 inline-flex items-center gap-1">
                  <BellRing className="w-3.5 h-3.5 text-primary" /> Gửi thông báo (App + Web Push) mời cả nhà cùng xem lại 1 năm qua
                </b>
                {wrappedCfg.notifiedThisYear && (
                  <span className="block text-[10px] text-amber-700">Lưu ý: năm {wrappedCfg.year} đã từng gửi thông báo mở Wrapped trước đó.</span>
                )}
              </span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={wZalo}
                onChange={(e) => setWZalo(e.target.checked)}
                className="w-4 h-4 accent-primary rounded"
              />
              <span className="text-gray-700">Gửi kèm thông báo vào nhóm Zalo</span>
            </label>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-gray-100">
          <Link href="/goc-vui?tab=wrapped" className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">
            Xem trước Wrapped <ExternalLink className="w-3 h-3" />
          </Link>
          {wrappedCfg?.canManage && (
            <button
              type="button"
              onClick={saveWrapped}
              disabled={savingWrapped}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary hover:bg-[#4d2dbf] text-white font-bold text-xs shadow-md shadow-purple-200 disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {savingWrapped ? "Đang lưu…" : wEnabled ? "Lưu & Mở Wrapped" : "Lưu (Đang ẩn)"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
