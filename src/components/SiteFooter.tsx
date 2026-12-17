import React from "react";
import Link from "next/link";
import { MapPin, Phone } from "lucide-react";
import { cn } from "@/lib/utils";
import type { PublicOrgInfo } from "@/lib/types/articles";
import { APP_VERSION } from "@/lib/version";

// Chân trang dùng chung (không dùng hook ⇒ import được từ cả Server Component và Client Component).
//   variant "full"    : trang công khai và trang đăng nhập — giới thiệu, liên hệ, liên kết, bản quyền.
//   variant "minimal" : trang đăng nhập / chờ duyệt — một dòng căn giữa.
//   variant "compact" : trong ứng dụng (sau đăng nhập) — một dòng gọn: thương hiệu, liên kết, bản quyền.

const FALLBACK: PublicOrgInfo = { houseName: "Lưu Xá Phanxicô", motto: null, address: null, phone: null, orderName: null, patronName: null, about: null, patronFeast: null };

function Brand({ name, size = "md" }: { name: string; size?: "sm" | "md" }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span
        className={cn(
          "rounded-xl bg-gradient-to-tr from-[#5f3add] to-[#7857f8] flex items-center justify-center text-white font-extrabold shadow-md shadow-purple-200 shrink-0",
          size === "sm" ? "w-7 h-7 text-sm rounded-lg" : "w-9 h-9 text-xl"
        )}
        aria-hidden
      >
        ✝
      </span>
      <span className={cn("font-bold text-gray-900 leading-tight", size === "sm" ? "text-sm" : "text-base")}>{name}</span>
    </span>
  );
}

/** Liên kết pháp lý (Chính sách bảo mật, Điều khoản sử dụng). `newTab`: mở tab mới khi đang ở trong ứng dụng để không rời khung đang làm việc. */
function LegalLinks({ newTab = false }: { newTab?: boolean }) {
  const attrs = newTab ? { target: "_blank", rel: "noopener noreferrer" } : {};
  return (
    <>
      <Link href="/chinh-sach-bao-mat" className="hover:text-primary transition" {...attrs}>Chính sách bảo mật</Link>
      <Link href="/dieu-khoan-su-dung" className="hover:text-primary transition" {...attrs}>Điều khoản sử dụng</Link>
    </>
  );
}

export function SiteFooter({ org, variant = "full", className, donationEnabled = false, tour3dEnabled = false, feedbackHref }: { org?: PublicOrgInfo | null; variant?: "full" | "compact" | "minimal"; className?: string; donationEnabled?: boolean; tour3dEnabled?: boolean; /** Liên kết "Góp ý" (chỉ kiểu compact — trong ứng dụng, sau đăng nhập) */ feedbackHref?: string }) {
  const o = org ?? FALLBACK;
  const year = new Date().getFullYear();
  const copyright = `© ${year} ${o.houseName}. Bảo lưu mọi quyền.`;

  if (variant === "minimal") {
    return (
      <footer className={cn("text-center text-[11px] text-gray-500 px-4 py-5 no-print", className)}>
        <p>{copyright}</p>
        <nav className="mt-1 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 font-semibold" aria-label="Liên kết chân trang">
          <Link href="/tin-tuc" className="hover:text-primary transition">Bản tin lưu xá</Link>
          <LegalLinks />
        </nav>
      </footer>
    );
  }

  if (variant === "compact") {
    return (
      <footer className={cn("px-3.5 sm:px-5 lg:px-6 pb-24 lg:pb-6 pt-2 no-print", className)}>
        <div className="border-t border-purple-50 pt-4 flex flex-col xl:flex-row xl:items-center justify-between gap-2 text-[11px] text-gray-500">
          <div className="flex items-center gap-2 min-w-0">
            <Brand name={o.houseName} size="sm" />
            {o.motto && <span className="hidden md:inline text-gray-400 truncate">· {o.motto}</span>}
          </div>
          <nav className="flex flex-wrap items-center gap-x-4 gap-y-1 font-semibold" aria-label="Liên kết chân trang">
            <Link href="/tin-tuc" className="hover:text-primary transition" target="_blank">Bản tin công khai</Link>
            <Link href="/huong-dan" className="hover:text-primary transition">Hướng dẫn sử dụng</Link>
            {feedbackHref && <Link href={feedbackHref} className="hover:text-primary transition">Góp ý</Link>}
            <LegalLinks newTab />
          </nav>
          <p className="text-gray-400">{copyright}<span title="Phiên bản ứng dụng"> · v{APP_VERSION}</span></p>
        </div>
      </footer>
    );
  }

  return (
    <footer className={cn("border-t border-purple-100 bg-surface-container-lowest no-print", className)}>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 grid gap-8 md:grid-cols-[1.4fr_1fr_1fr]">
        <div className="space-y-3">
          <Brand name={o.houseName} />
          {o.motto && <p className="text-sm text-gray-600 leading-relaxed max-w-sm">“{o.motto}”</p>}
          <p className="text-xs text-gray-500 leading-relaxed max-w-sm">
            Cộng đoàn sinh viên Công giáo{o.orderName ? ` — ${o.orderName}` : ""}.
            {o.patronName ? ` Dưới sự bảo trợ của ${o.patronName}.` : ""}
          </p>
        </div>

        <div className="space-y-3">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-gray-900">Liên hệ</h3>
          <ul className="space-y-2.5 text-sm text-gray-600">
            {o.address && (
              <li className="flex gap-2.5">
                <MapPin className="w-4 h-4 text-primary mt-0.5 shrink-0" aria-hidden />
                <span>{o.address}</span>
              </li>
            )}
            {o.phone && (
              <li className="flex gap-2.5">
                <Phone className="w-4 h-4 text-primary mt-0.5 shrink-0" aria-hidden />
                <a href={`tel:${o.phone.replace(/[^\d+]/g, "")}`} className="hover:text-primary font-semibold">{o.phone}</a>
              </li>
            )}
            {!o.address && !o.phone && <li className="text-gray-400">Liên hệ qua người quản lý lưu xá.</li>}
          </ul>
        </div>

        <div className="space-y-3">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-gray-900">Khám phá</h3>
          <ul className="space-y-2 text-sm text-gray-600 font-medium">
            <li><Link href="/gioi-thieu" className="hover:text-primary">Giới thiệu lưu xá</Link></li>
            <li><Link href="/tin-tuc" className="hover:text-primary">Bản tin</Link></li>
            <li><Link href="/vao-o" className="hover:text-primary">Vào ở lưu xá: chi phí &amp; thủ tục</Link></li>
            <li><Link href="/tin-tuc?muc=tuyen-sinh" className="hover:text-primary">Thông tin tuyển sinh</Link></li>
            <li><Link href="/hoi-dap" className="hover:text-primary">Hỏi đáp</Link></li>
            <li><Link href="/thu-vien" className="hover:text-primary">Thư viện ảnh</Link></li>
            {tour3dEnabled && <li><Link href="/tham-quan-nha" className="hover:text-primary">Tham quan 3D lưu xá</Link></li>}
            <li><Link href="/lien-he#dang-ky" className="hover:text-primary">Liên hệ &amp; đăng ký tìm hiểu</Link></li>
            {donationEnabled && <li><Link href="/ung-ho" className="hover:text-primary">Ủng hộ lưu xá</Link></li>}
            <li><Link href="/dang-nhap" className="hover:text-primary">Đăng nhập thành viên</Link></li>
          </ul>
        </div>
      </div>

      <div className="border-t border-purple-50">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-gray-500">
          <div className="text-center sm:text-left">
            <p>{copyright}</p>
            <p className="text-gray-400">Nội dung đăng với sự đồng ý của những người liên quan.</p>
          </div>
          <nav className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 font-semibold" aria-label="Pháp lý">
            <LegalLinks />
          </nav>
        </div>
      </div>
    </footer>
  );
}
