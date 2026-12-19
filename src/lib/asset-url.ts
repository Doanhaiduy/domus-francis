/**
 * Tiền tố URL cho tài nguyên tĩnh nặng (vd. model 3D .glb và ảnh texture trong /tour3d/*) khi đưa lên Cloudflare R2 Public Bucket.
 * Nếu NEXT_PUBLIC_ASSET_CDN_URL để trống ⇒ trả nguyên đường dẫn nội bộ (phục vụ từ thư mục public/ của Next.js như cũ).
 */
export function assetUrl(path: string): string {
  const base = process.env.NEXT_PUBLIC_ASSET_CDN_URL?.trim().replace(/\/+$/, "");
  if (!base) return path;
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${base}${normalized}`;
}
