"use client";

import React from "react";
import { ArrowRight, ExternalLink, ShieldCheck, Smartphone, ZoomIn } from "lucide-react";
import { ZoomableImage } from "@/components/ui/ZoomableImage";
import { viewerImageFromSrc } from "@/lib/image-viewer";

export const NTU_GRADES_URL = "https://sinhvien.ntu.edu.vn/sinhvien/diem/xemketquahoctap";

interface GuideStep {
  num: number;
  title: string;
  src: string;
  alt: string;
  desc: React.ReactNode;
}

const STEPS: GuideStep[] = [
  {
    num: 1,
    title: "Mở trang kết quả học tập NTU",
    src: "/guides/ntu-step-1-portal.svg",
    alt: "Bước 1: Mở trang kết quả học tập sinh viên NTU và đăng nhập",
    desc: (
      <>
        Truy cập{" "}
        <a
          href={NTU_GRADES_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="font-bold text-primary hover:underline break-all"
        >
          sinhvien.ntu.edu.vn/sinhvien/diem/xemketquahoctap
        </a>
        , đăng nhập tài khoản sinh viên và chờ trang tải xong toàn bộ các học kỳ.
      </>
    ),
  },
  {
    num: 2,
    title: "Lưu trang web về máy tính",
    src: "/guides/ntu-step-2-save-shortcut.svg",
    alt: "Bước 2: Nhấn Ctrl + S hoặc chuột phải chọn Lưu thành",
    desc: (
      <>
        Bấm tổ hợp phím <kbd className="px-1.5 py-0.5 rounded bg-gray-100 border border-gray-300 font-mono text-[11px] font-bold">Ctrl + S</kbd>{" "}
        (Windows) hoặc <kbd className="px-1.5 py-0.5 rounded bg-gray-100 border border-gray-300 font-mono text-[11px] font-bold">Cmd + S</kbd>{" "}
        (Mac). Hoặc chuột phải vào vùng trống bảng điểm → chọn <b>Lưu thành… (Save as…)</b>.
      </>
    ),
  },
  {
    num: 3,
    title: "Chọn đúng định dạng HTML Only",
    src: "/guides/ntu-step-3-save-dialog.svg",
    alt: "Bước 3: Chọn Webpage, HTML Only trong hộp thoại Save As",
    desc: (
      <>
        Ở mục <b>Save as type</b>, chọn đúng <b>Webpage, HTML Only (*.html)</b> (hoặc <i>Trang web, chỉ HTML</i> — <b>không</b> chọn{" "}
        <i>Complete</i>) rồi bấm <b>Save</b>.
      </>
    ),
  },
  {
    num: 4,
    title: "Tải file HTML lên web Lưu Xá",
    src: "/guides/ntu-step-4-upload.svg",
    alt: "Bước 4: Tải file HTML lên Lưu Xá, kiểm tra GPA và bấm nhập",
    desc: (
      <>
        Quay lại trang Học tập → bấm <b>Nhập từ cổng trường (NTU / HTML)</b> → chọn file <code>.html</code> vừa lưu → kiểm tra lại GPA đối chiếu rồi bấm{" "}
        <b>Nhập học kỳ</b>.
      </>
    ),
  },
];

export default function NtuImportGuide({ onStartImport }: { onStartImport?: () => void }) {
  const gallery = STEPS.map((s) => viewerImageFromSrc(s.src, `${s.num}. ${s.title}`));

  return (
    <div className="space-y-4">
      {/* Nút hành động nhanh */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 p-3.5 rounded-2xl bg-purple-50/70 border border-purple-100">
        <div className="text-xs text-purple-950">
          <p className="font-extrabold">Hướng dẫn 4 bước nhập toàn bộ bảng điểm NTU chỉ trong 30 giây</p>
          <p className="text-[11px] text-purple-700/90 mt-0.5">Bấm vào từng ảnh để phóng to xem rõ chi tiết.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={NTU_GRADES_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-purple-200 text-primary text-xs font-bold hover:bg-purple-50 transition"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Mở cổng điểm NTU</span>
          </a>
          {onStartImport && (
            <button
              type="button"
              onClick={onStartImport}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary text-white text-xs font-bold hover:bg-[#4d2dbf] transition"
            >
              <span>Bắt đầu tải file HTML lên</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Lưới 4 bước kèm ảnh minh họa phóng to */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {STEPS.map((step, idx) => (
          <div
            key={step.num}
            className="rounded-2xl border border-purple-100/90 bg-white overflow-hidden shadow-xs flex flex-col"
          >
            <div className="relative bg-gray-50 border-b border-gray-100 group">
              <ZoomableImage
                src={step.src}
                viewer={gallery}
                index={idx}
                alt={step.alt}
                className="w-full aspect-video object-cover block"
              />
              <span className="pointer-events-none absolute top-2 right-2 inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-black/65 text-[#ffffff] text-[10px] font-bold opacity-85 group-hover:opacity-100 transition">
                <ZoomIn className="w-3 h-3" /> Phóng to
              </span>
            </div>
            <div className="p-3.5 space-y-1.5 flex-1">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-primary text-white text-xs font-black flex items-center justify-center shrink-0">
                  {step.num}
                </span>
                <h4 className="text-xs sm:text-sm font-extrabold text-gray-900">{step.title}</h4>
              </div>
              <p className="text-xs text-gray-600 leading-relaxed pl-8">{step.desc}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Mẹo điện thoại & Bảo mật */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        <div className="p-3 rounded-2xl bg-amber-50/70 border border-amber-200/80 flex items-start gap-2.5 text-amber-950">
          <Smartphone className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <b>Dùng điện thoại?</b> Bạn có thể copy trực tiếp bảng điểm trên trình duyệt điện thoại rồi chuyển sang tab{" "}
            <b>Dán bảng từ web / Excel</b> để nhập nhanh mà không cần tải file HTML.
          </p>
        </div>
        <div className="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-200/80 flex items-start gap-2.5 text-emerald-950">
          <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <b>Bảo mật tuyệt đối:</b> File HTML được đọc trực tiếp ngay trên trình duyệt của bạn — hệ thống{" "}
            <b>không</b> lưu file HTML gốc và <b>không</b> bao giờ yêu cầu mật khẩu tài khoản sinh viên.
          </p>
        </div>
      </div>
    </div>
  );
}
