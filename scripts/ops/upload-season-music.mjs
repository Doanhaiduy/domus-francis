// Tải nhạc nền theo mùa (Giáng Sinh, Tết) lên Cloudinary của môi trường — KHÔNG đưa tệp nhạc vào git (repo công khai, nhạc có bản quyền).
//   node scripts/ops/upload-season-music.mjs --env production|staging --dir <thư mục chứa giang-sinh.mp3, tet.mp3>
// Khóa đọc từ .env.<env> (CLOUDINARY_*), không in ra. Tệp lên public_id `luuxa/seasons/<tên>` (loại video — Cloudinary phát cả âm thanh),
// ghi đè nếu đã có. Địa chỉ phát do máy chủ ứng dụng dựng từ CLOUDINARY_CLOUD_NAME (src/server/modules/season-music.ts).
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const get = (k, d = "") => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const env = get("--env");
const dir = get("--dir");
if (!["staging", "production"].includes(env) || !dir) {
  console.error("Dùng: node scripts/ops/upload-season-music.mjs --env staging|production --dir <thư mục>");
  process.exit(1);
}
const envFile = path.resolve(`.env.${env}`);
if (!existsSync(envFile)) throw new Error(`Thiếu ${envFile}`);
const vars = {};
for (const line of readFileSync(envFile, "utf8").split(/\r?\n/)) {
  const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
  if (m) vars[m[1]] = m[2].replace(/^["']|["']$/g, "");
}
const { CLOUDINARY_CLOUD_NAME: cloud, CLOUDINARY_API_KEY: key, CLOUDINARY_API_SECRET: secret } = vars;
if (!cloud || !key || !secret) throw new Error(`.env.${env} thiếu CLOUDINARY_CLOUD_NAME / API_KEY / API_SECRET`);

for (const name of ["giang-sinh", "tet"]) {
  const file = path.join(dir, `${name}.mp3`);
  if (!existsSync(file)) throw new Error(`Thiếu ${file}`);
  const publicId = `luuxa/seasons/${name}`;
  const timestamp = Math.floor(Date.now() / 1000);
  // Chữ ký: các tham số (trừ file, api_key, resource_type) xếp theo tên, nối "k=v&…" + secret, SHA-1
  const toSign = `overwrite=true&public_id=${publicId}&timestamp=${timestamp}`;
  const signature = createHash("sha1").update(toSign + secret).digest("hex");
  const form = new FormData();
  form.append("file", new Blob([readFileSync(file)], { type: "audio/mpeg" }), `${name}.mp3`);
  form.append("api_key", key);
  form.append("timestamp", String(timestamp));
  form.append("public_id", publicId);
  form.append("overwrite", "true");
  form.append("signature", signature);
  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/video/upload`, { method: "POST", body: form });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${name}: HTTP ${res.status} ${j?.error?.message ?? ""}`);
  console.log(`✓ [${env}] ${name}: ${(j.bytes / 1024 / 1024).toFixed(2)} MB, ${Math.round(j.duration ?? 0)} giây, ${j.format}`);
}
