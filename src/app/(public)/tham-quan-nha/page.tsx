import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Boxes } from "lucide-react";
import { getSiteInfo, publicDb } from "@/server/public";
import { getTour3dDogs, getTour3dFurniture, getTour3dShowGrotto } from "@/server/modules/public-site";
import { OG_DEFAULT_IMAGES, SITE_KIND } from "@/lib/public-site";
import { PublicHeader } from "@/components/public/PublicHeader";
import { DormTour3DLoader } from "@/components/tour3d/DormTour3DLoader";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { org } = await getSiteInfo();
  const description = `Tham quan mô hình 3D trực quan khuôn viên, sảnh sinh hoạt, sân vườn và các phòng tại ${org.houseName} (${SITE_KIND}).`;
  return {
    title: `Tham quan 3D ${SITE_KIND}`,
    description,
    alternates: { canonical: "/tham-quan-nha" },
    openGraph: {
      title: `Tham quan 3D — ${org.houseName}`,
      description,
      url: "/tham-quan-nha",
      type: "website",
      locale: "vi_VN",
      siteName: org.houseName,
      images: OG_DEFAULT_IMAGES,
    },
  };
}

export default async function PublicTour3dPage() {
  const site = await getSiteInfo();
  if (!site.tour3dEnabled) notFound();
  const [initialFurniture, initialDogNames, initialShowGrotto] = await Promise.all([
    publicDb((tx) => getTour3dFurniture(tx)).catch(() => null),
    publicDb((tx) => getTour3dDogs(tx)).catch(() => null),
    publicDb((tx) => getTour3dShowGrotto(tx)).catch(() => true),
  ]);

  return (
    <>
      <PublicHeader
        org={site.org}
        section="tham-quan-nha"
        donationEnabled={site.donationEnabled}
        tour3dEnabled={site.tour3dEnabled}
      />

      <section className="bg-gradient-to-r from-[#4d2dbf] via-[#5f3add] to-[#7857f8] text-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 text-[11px] font-extrabold uppercase tracking-wider">
              <Boxes className="w-3.5 h-3.5" aria-hidden /> Tham quan 3D tương tác
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">Khám phá {site.org.houseName}</h1>
            <p className="text-xs sm:text-sm text-purple-100 max-w-2xl">
              Điều khiển nhân vật đi dạo từ cổng chính qua sân vườn, Hang đá Đức Mẹ, nhà xe, sảnh sinh hoạt và các tầng nhà.
            </p>
          </div>
          <Link
            href="/lien-he#dang-ky"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white text-[#5f3add] text-xs font-extrabold hover:bg-purple-50 transition shrink-0 self-start md:self-auto"
          >
            <span>Đăng ký tìm hiểu vào ở</span>
            <ArrowRight className="w-4 h-4" aria-hidden />
          </Link>
        </div>
      </section>

      <div className="max-w-6xl mx-auto w-full px-4 sm:px-6 py-6">
        <DormTour3DLoader
          houseName={site.org.houseName}
          initialFurniture={initialFurniture}
          initialDogNames={initialDogNames}
          initialShowGrotto={initialShowGrotto}
          isPublicMode={true}
          className="h-[62dvh] min-h-[420px] sm:h-[72vh] sm:min-h-[540px]"
        />
      </div>
    </>
  );
}
