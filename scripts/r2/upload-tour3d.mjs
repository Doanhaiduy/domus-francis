#!/usr/bin/env node
// =====================================================================
// Tải tài nguyên tĩnh Tour 3D (public/tour3d/models/* và public/tour3d/textures/*) lên Cloudflare R2 Public Bucket
// với Cache-Control bất biến 1 năm. Không cần thư viện ngoài (Node ≥ 18, AWS SigV4 thuần node:crypto).
//
// Biến môi trường cần có:
//   R2_ACCOUNT_ID (hoặc CLOUDFLARE_ACCOUNT_ID)
//   R2_ACCESS_KEY_ID
//   R2_SECRET_ACCESS_KEY
//   R2_PUBLIC_BUCKET (mặc định: R2_BUCKET)
//
// Chạy thử (không tải thật): node scripts/r2/upload-tour3d.mjs --dry-run
// Chạy thật:                node scripts/r2/upload-tour3d.mjs
// =====================================================================
import { createHash, createHmac } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const DRY_RUN = process.argv.includes("--dry-run");
const ROOT = path.resolve(process.cwd(), "public/tour3d");
const DIRS = ["models", "textures"];

const MIME = {
  ".glb": "model/gltf-binary",
  ".gltf": "model/gltf+json",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
};

const accountId = (process.env.R2_ACCOUNT_ID || process.env.CLOUDFLARE_ACCOUNT_ID || "").trim();
const accessKeyId = (process.env.R2_ACCESS_KEY_ID || "").trim();
const secretAccessKey = (process.env.R2_SECRET_ACCESS_KEY || "").trim();
const bucket = (process.env.R2_PUBLIC_BUCKET || process.env.R2_BUCKET || "").trim();

if (!DRY_RUN && (!accountId || !accessKeyId || !secretAccessKey || !bucket)) {
  console.error("Thiếu biến môi trường: R2_ACCOUNT_ID (hoặc CLOUDFLARE_ACCOUNT_ID), R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_PUBLIC_BUCKET.");
  process.exit(1);
}

const rfc3986 = (s) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
const sha256 = (d) => createHash("sha256").update(d).digest("hex");
const hmac = (k, d) => createHmac("sha256", k).update(d).digest();

function collectFiles(dir, prefix) {
  const out = [];
  let entries = [];
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const e of entries) {
    const abs = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...collectFiles(abs, `${prefix}/${e.name}`));
    else if (e.isFile()) {
      const ext = path.extname(e.name).toLowerCase();
      if (!MIME[ext]) continue;
      out.push({ abs, key: `${prefix}/${e.name}`, mime: MIME[ext], size: statSync(abs).size });
    }
  }
  return out;
}

async function putObject(key, body, contentType) {
  const endpoint = new URL(`https://${accountId}.r2.cloudflarestorage.com`);
  const amzDate = new Date().toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const fullPath = `/${rfc3986(bucket)}/${key.split("/").map(rfc3986).join("/")}`;
  const payloadHash = sha256(body);
  const cacheControl = "public, max-age=31536000, immutable";
  const hdrs = {
    "cache-control": cacheControl,
    "content-type": contentType,
    host: endpoint.host,
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amzDate,
  };
  const names = Object.keys(hdrs).sort();
  const canonicalHeaders = names.map((k) => `${k}:${hdrs[k]}\n`).join("");
  const signedHeaders = names.join(";");
  const canonicalRequest = ["PUT", fullPath, "", canonicalHeaders, signedHeaders, payloadHash].join("\n");
  const scope = `${dateStamp}/auto/s3/aws4_request`;
  const stringToSign = ["AWS4-HMAC-SHA256", amzDate, scope, sha256(canonicalRequest)].join("\n");
  const kSigning = hmac(hmac(hmac(hmac(`AWS4${secretAccessKey}`, dateStamp), "auto"), "s3"), "aws4_request");
  const sig = createHmac("sha256", kSigning).update(stringToSign).digest("hex");

  const res = await fetch(`${endpoint.origin}${fullPath}`, {
    method: "PUT",
    headers: {
      ...hdrs,
      authorization: `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${sig}`,
    },
    body,
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: ${(await res.text().catch(() => "")).slice(0, 200)}`);
  }
}

async function main() {
  const files = DIRS.flatMap((d) => collectFiles(path.join(ROOT, d), `tour3d/${d}`));
  const totalBytes = files.reduce((s, f) => s + f.size, 0);
  console.log(`Tìm thấy ${files.length} tệp Tour 3D (${(totalBytes / 1024 / 1024).toFixed(2)} MB).`);
  for (const f of files) {
    if (DRY_RUN) {
      console.log(`[dry-run] ${f.key} (${(f.size / 1024).toFixed(1)} KB, ${f.mime})`);
    } else {
      process.stdout.write(`Đang tải ${f.key}… `);
      await putObject(f.key, readFileSync(f.abs), f.mime);
      console.log("OK");
    }
  }
  console.log(DRY_RUN ? "Hoàn tất chạy thử (chưa tải thật)." : "Đã tải xong toàn bộ tài nguyên Tour 3D lên R2.");
}

main().catch((err) => {
  console.error("Lỗi:", err.message || err);
  process.exit(1);
});
