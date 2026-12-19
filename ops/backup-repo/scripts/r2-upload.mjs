#!/usr/bin/env node
// =====================================================================
// Tải bản sao lưu đã mã hóa (.gpg / manifest) lên Cloudflare R2 (ngoài GitHub Artifacts 500 MB).
// Không cần thư viện ngoài (Node ≥ 18, AWS SigV4 thuần node:crypto).
//
// Cách dùng:
//   node scripts/r2-upload.mjs --prefix db out/luuxa-prod-xxx.dump.gpg out/manifest.txt
//
// Biến môi trường (secrets):
//   R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BACKUP_BUCKET
// Thiếu bất kỳ biến nào ⇒ bỏ qua an toàn (exit 0, in thông báo).
// =====================================================================
import { createHash, createHmac } from "node:crypto";
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
let prefix = "backups";
const files = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === "--prefix" && args[i + 1]) {
    prefix = args[++i].replace(/^\/+|\/+$/g, "");
  } else {
    files.push(args[i]);
  }
}

const accountId = (process.env.R2_ACCOUNT_ID || "").trim();
const accessKeyId = (process.env.R2_ACCESS_KEY_ID || "").trim();
const secretAccessKey = (process.env.R2_SECRET_ACCESS_KEY || "").trim();
const bucket = (process.env.R2_BACKUP_BUCKET || "").trim();

if (!accountId || !accessKeyId || !secretAccessKey || !bucket) {
  console.log("Bỏ qua đồng bộ R2 (chưa cấu hình đủ R2_ACCOUNT_ID / R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY / R2_BACKUP_BUCKET).");
  process.exit(0);
}

if (files.length === 0) {
  console.log("::error::Chưa truyền tệp nào cho scripts/r2-upload.mjs");
  process.exit(1);
}

const rfc3986 = (s) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
const sha256 = (d) => createHash("sha256").update(d).digest("hex");
const hmac = (k, d) => createHmac("sha256", k).update(d).digest();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const testBase = (process.env.R2_TEST_BASE_URL || "").trim();
const endpoint = new URL(testBase || `https://${accountId}.r2.cloudflarestorage.com`);

async function putFile(filePath, key) {
  const body = readFileSync(filePath);
  const contentType = key.endsWith(".txt") || key.endsWith(".tsv") ? "text/plain; charset=utf-8" : "application/octet-stream";
  const payloadHash = sha256(body);

  let lastErr;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const amzDate = new Date().toISOString().replace(/[:-]|\.\d{3}/g, "");
      const dateStamp = amzDate.slice(0, 8);
      const pathPrefix = endpoint.pathname.replace(/\/+$/, "");
      const fullPath = `${pathPrefix}/${rfc3986(bucket)}/${key.split("/").map(rfc3986).join("/")}`;
      const hdrs = {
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
        signal: AbortSignal.timeout(120_000),
      });
      if (res.ok) return body.length;
      lastErr = new Error(`HTTP ${res.status}`);
      if (res.status < 500 && res.status !== 429) break;
    } catch (e) {
      lastErr = e;
    }
    if (attempt < 3) await sleep(1500 * attempt);
  }
  throw lastErr ?? new Error("Lỗi tải lên R2 không xác định");
}

async function main() {
  const ym = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 7).replace("-", "/");
  for (const f of files) {
    if (!existsSync(f)) {
      console.log(`::warning::Bỏ qua tệp không tồn tại: ${f}`);
      continue;
    }
    const base = path.basename(f);
    const key = `${prefix}/${ym}/${base}`;
    const size = statSync(f).size;
    await putFile(f, key);
    console.log(`Đã tải lên R2: s3://${bucket}/${key} (${size.toLocaleString("vi-VN")} byte)`);
  }
}

main().catch((err) => {
  console.log(`::error::Đồng bộ R2 thất bại: ${err.message || err}`);
  process.exit(1);
});
