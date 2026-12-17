import type { Metadata } from "next";

export const metadata: Metadata = { title: "Tham quan 3D · Lưu Xá Phanxicô" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
