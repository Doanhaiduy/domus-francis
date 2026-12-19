import "server-only";
import { createHash, createHmac } from "node:crypto";

// ---------------------------------------------------------------------
// Cloudflare R2 (API tương thích S3, ký AWS SigV4 thuần node:crypto — không cần cài @aws-sdk/client-s3).
// Hỗ trợ: PUT, GET, HEAD, DELETE (song song), LIST v2 (XML, đếm dung lượng cho Quản trị → Dung lượng), và Presigned GET URL
// (để trình duyệt tải thẳng từ R2 thay vì đi qua RAM của Vercel Function).
// Tùy chọn: nếu thiếu biến R2_* thì trả null và ứng dụng tự dùng Supabase Storage / ổ đĩa local như cũ.
// ---------------------------------------------------------------------

const REGION = "auto";
const SERVICE = "s3";
const EMPTY_HASH = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";
const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "[::1]"]);
const DEFAULT_LIMIT_BYTES = 10 * 1024 * 1024 * 1024; // 10 GiB (hạn mức miễn phí R2)

export interface R2Config {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  endpoint: string;
  publicUrl: string | null;
  presignTtl: number;
  directServe: boolean;
  limitBytes: number;
}

const clean = (v: string | undefined): string => {
  const t = v?.trim() ?? "";
  return t && !/^<.*>$/.test(t) ? t : "";
};

function loopbackBase(raw: string): string | null {
  if (!raw) return null;
  try {
    const u = new URL(raw);
    return LOOPBACK_HOSTS.has(u.hostname) ? raw.replace(/\/+$/, "") : null;
  } catch {
    return null;
  }
}

function safePublicUrl(raw: string): string | null {
  if (!raw) return null;
  try {
    const u = new URL(raw);
    if (u.protocol === "https:" || (u.protocol === "http:" && LOOPBACK_HOSTS.has(u.hostname))) {
      return raw.replace(/\/+$/, "");
    }
    return null;
  } catch {
    return null;
  }
}

export function getR2Config(): R2Config | null {
  const driver = clean(process.env.STORAGE_DRIVER).toLowerCase();
  if (driver === "local" || driver === "supabase") return null;

  const accessKeyId = clean(process.env.R2_ACCESS_KEY_ID);
  const secretAccessKey = clean(process.env.R2_SECRET_ACCESS_KEY);
  const bucket = clean(process.env.R2_BUCKET);
  if (!accessKeyId || !secretAccessKey || !bucket) return null;

  const testEndpoint = loopbackBase(clean(process.env.R2_TEST_BASE_URL));
  const accountId = clean(process.env.R2_ACCOUNT_ID) || clean(process.env.CLOUDFLARE_ACCOUNT_ID);
  if (!testEndpoint && !accountId) return null;

  const rawTtl = Number(process.env.R2_PRESIGN_TTL_SECONDS);
  const presignTtl = Number.isFinite(rawTtl) && rawTtl > 0 ? Math.min(3600, Math.max(60, Math.round(rawTtl))) : 900;
  const rawLimitMb = Number(process.env.R2_LIMIT_MB);
  const limitBytes = Number.isFinite(rawLimitMb) && rawLimitMb > 0 ? rawLimitMb * 1024 * 1024 : DEFAULT_LIMIT_BYTES;

  return {
    accountId: accountId || "local",
    accessKeyId,
    secretAccessKey,
    bucket,
    endpoint: testEndpoint ?? `https://${accountId}.r2.cloudflarestorage.com`,
    publicUrl: safePublicUrl(clean(process.env.R2_PUBLIC_URL)),
    presignTtl,
    directServe: process.env.R2_DIRECT_SERVE !== "0",
    limitBytes,
  };
}

/** RFC 3986 percent-encoding (mã hóa cả ! ' ( ) * đúng chuẩn AWS SigV4). */
export function rfc3986Encode(str: string): string {
  return encodeURIComponent(str).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
}

/** Mã hóa từng đoạn của khóa đối tượng S3, giữ dấu '/'. */
export function encodeS3Path(key: string): string {
  return key
    .replace(/^\/+/, "")
    .split("/")
    .map(rfc3986Encode)
    .join("/");
}

const sha256Hex = (data: string | Buffer): string => createHash("sha256").update(data).digest("hex");
const hmac = (key: string | Buffer, data: string): Buffer => createHmac("sha256", key).update(data).digest();

function amzTimestamps(now = new Date()): { amzDate: string; dateStamp: string } {
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  return { amzDate, dateStamp: amzDate.slice(0, 8) };
}

function signingKey(secret: string, dateStamp: string): Buffer {
  const kDate = hmac(`AWS4${secret}`, dateStamp);
  const kRegion = hmac(kDate, REGION);
  const kService = hmac(kRegion, SERVICE);
  return hmac(kService, "aws4_request");
}

function canonicalQueryString(params: Record<string, string | undefined>): string {
  return Object.entries(params)
    .filter((entry): entry is [string, string] => entry[1] !== undefined)
    .map(([k, v]) => [rfc3986Encode(k), rfc3986Encode(v)] as const)
    .sort((a, b) => (a[0] === b[0] ? (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0) : a[0] < b[0] ? -1 : 1))
    .map(([k, v]) => `${k}=${v}`)
    .join("&");
}

export function signS3Request(
  cfg: R2Config,
  method: string,
  canonicalPath: string,
  query: Record<string, string | undefined>,
  extraHeaders: Record<string, string>,
  payloadHash: string,
  now = new Date(),
): { url: string; headers: Record<string, string> } {
  const baseUrl = new URL(cfg.endpoint);
  const { amzDate, dateStamp } = amzTimestamps(now);
  const cqs = canonicalQueryString(query);
  const pathPrefix = baseUrl.pathname.replace(/\/+$/, "");
  const fullPath = `${pathPrefix}${canonicalPath}`;

  const hdrs: Record<string, string> = {};
  for (const [k, v] of Object.entries(extraHeaders)) {
    hdrs[k.toLowerCase()] = v.trim().replace(/\s+/g, " ");
  }
  hdrs["host"] = baseUrl.host;
  hdrs["x-amz-content-sha256"] = payloadHash;
  hdrs["x-amz-date"] = amzDate;

  const sortedNames = Object.keys(hdrs).sort();
  const canonicalHeaders = sortedNames.map((k) => `${k}:${hdrs[k]}\n`).join("");
  const signedHeaders = sortedNames.join(";");
  const canonicalRequest = [method.toUpperCase(), fullPath, cqs, canonicalHeaders, signedHeaders, payloadHash].join("\n");

  const scope = `${dateStamp}/${REGION}/${SERVICE}/aws4_request`;
  const stringToSign = ["AWS4-HMAC-SHA256", amzDate, scope, sha256Hex(canonicalRequest)].join("\n");
  const signature = createHmac("sha256", signingKey(cfg.secretAccessKey, dateStamp)).update(stringToSign).digest("hex");

  const auth = `AWS4-HMAC-SHA256 Credential=${cfg.accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
  const url = `${baseUrl.origin}${fullPath}${cqs ? `?${cqs}` : ""}`;
  return {
    url,
    headers: {
      ...hdrs,
      authorization: auth,
    },
  };
}

/** Tạo Presigned GET URL để trình duyệt tải thẳng tệp từ R2 (hết hạn sau 60–3600 giây, mặc định 900s). */
export function r2PresignGetUrl(
  cfg: R2Config,
  key: string,
  opts?: { expiresIn?: number; contentDisposition?: string; contentType?: string; now?: Date },
): string {
  const baseUrl = new URL(cfg.endpoint);
  const now = opts?.now ?? new Date();
  const { amzDate, dateStamp } = amzTimestamps(now);
  const expires = Math.min(3600, Math.max(60, Math.round(opts?.expiresIn ?? cfg.presignTtl)));
  const pathPrefix = baseUrl.pathname.replace(/\/+$/, "");
  const fullPath = `${pathPrefix}/${rfc3986Encode(cfg.bucket)}/${encodeS3Path(key)}`;
  const scope = `${dateStamp}/${REGION}/${SERVICE}/aws4_request`;

  const query: Record<string, string | undefined> = {
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Credential": `${cfg.accessKeyId}/${scope}`,
    "X-Amz-Date": amzDate,
    "X-Amz-Expires": String(expires),
    "X-Amz-SignedHeaders": "host",
  };
  if (opts?.contentDisposition) query["response-content-disposition"] = opts.contentDisposition;
  if (opts?.contentType) query["response-content-type"] = opts.contentType;

  const cqs = canonicalQueryString(query);
  const canonicalRequest = ["GET", fullPath, cqs, `host:${baseUrl.host}\n`, "host", "UNSIGNED-PAYLOAD"].join("\n");
  const stringToSign = ["AWS4-HMAC-SHA256", amzDate, scope, sha256Hex(canonicalRequest)].join("\n");
  const signature = createHmac("sha256", signingKey(cfg.secretAccessKey, dateStamp)).update(stringToSign).digest("hex");

  return `${baseUrl.origin}${fullPath}?${cqs}&X-Amz-Signature=${signature}`;
}

export async function r2PutObject(cfg: R2Config, key: string, body: Buffer, contentType: string, cacheControl?: string): Promise<void> {
  const path = `/${rfc3986Encode(cfg.bucket)}/${encodeS3Path(key)}`;
  const extra: Record<string, string> = { "content-type": contentType };
  if (cacheControl) extra["cache-control"] = cacheControl;
  const signed = signS3Request(cfg, "PUT", path, {}, extra, sha256Hex(body));
  const res = await fetch(signed.url, {
    method: "PUT",
    headers: signed.headers,
    body: new Uint8Array(body),
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Lỗi tải tệp lên Cloudflare R2 (${res.status}): ${errText.slice(0, 200)}`);
  }
}

export async function r2GetObject(cfg: R2Config, key: string): Promise<Buffer | null> {
  const path = `/${rfc3986Encode(cfg.bucket)}/${encodeS3Path(key)}`;
  const signed = signS3Request(cfg, "GET", path, {}, {}, EMPTY_HASH);
  const res = await fetch(signed.url, {
    method: "GET",
    headers: signed.headers,
    signal: AbortSignal.timeout(30_000),
    cache: "no-store",
  });
  if (res.status === 404) return null;
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    if (/NoSuchKey|not_found/i.test(errText)) return null;
    throw new Error(`Lỗi đọc tệp từ Cloudflare R2 (${res.status}): ${errText.slice(0, 200)}`);
  }
  return Buffer.from(await res.arrayBuffer());
}

export async function r2HeadObject(cfg: R2Config, key: string): Promise<boolean> {
  const path = `/${rfc3986Encode(cfg.bucket)}/${encodeS3Path(key)}`;
  const signed = signS3Request(cfg, "HEAD", path, {}, {}, EMPTY_HASH);
  try {
    const res = await fetch(signed.url, {
      method: "HEAD",
      headers: signed.headers,
      signal: AbortSignal.timeout(8_000),
      cache: "no-store",
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function r2DeleteObject(cfg: R2Config, key: string): Promise<boolean> {
  const path = `/${rfc3986Encode(cfg.bucket)}/${encodeS3Path(key)}`;
  const signed = signS3Request(cfg, "DELETE", path, {}, {}, EMPTY_HASH);
  try {
    const res = await fetch(signed.url, {
      method: "DELETE",
      headers: signed.headers,
      signal: AbortSignal.timeout(15_000),
    });
    return res.ok || res.status === 404;
  } catch (e) {
    console.error(`[r2] xóa ${key} lỗi:`, (e as Error).message);
    return false;
  }
}

/** Xóa song song danh sách khóa (tối đa 8 yêu cầu đồng thời). Trả true nếu tất cả đều xác nhận xóa/không tồn tại. */
export async function r2DeleteObjects(cfg: R2Config, keys: string[]): Promise<boolean> {
  const unique = [...new Set(keys.filter(Boolean))];
  if (unique.length === 0) return true;
  let allOk = true;
  for (let i = 0; i < unique.length; i += 8) {
    const results = await Promise.all(unique.slice(i, i + 8).map((k) => r2DeleteObject(cfg, k)));
    if (results.some((ok) => !ok)) allOk = false;
  }
  return allOk;
}

function unescapeXml(s: string): string {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function tagValue(block: string, tag: string): string | null {
  const m = new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`).exec(block);
  return m ? unescapeXml(m[1]) : null;
}

export interface R2ListResult {
  objects: number;
  bytes: number;
  buckets: { bucket: string; objects: number; bytes: number }[];
}

/** Liệt kê toàn bộ đối tượng trong bucket R2 bằng ListObjectsV2, gom nhóm theo thư mục đầu (<bucket>/...). */
export async function r2ListObjects(cfg: R2Config, deadlineMs = 30_000): Promise<R2ListResult> {
  const deadline = Date.now() + deadlineMs;
  const path = `/${rfc3986Encode(cfg.bucket)}`;
  const groups = new Map<string, { objects: number; bytes: number }>();
  let totalObjects = 0;
  let totalBytes = 0;
  let token: string | undefined;
  const MAX_OBJECTS = 200_000;

  for (;;) {
    if (Date.now() > deadline) throw new Error("Quét Cloudflare R2 quá thời gian — thử đo lại sau.");
    if (totalObjects > MAX_OBJECTS) throw new Error(`Có quá nhiều đối tượng (> ${MAX_OBJECTS.toLocaleString("vi-VN")}) để đếm một lần.`);
    const query: Record<string, string | undefined> = {
      "list-type": "2",
      "max-keys": "1000",
      "continuation-token": token,
    };
    const signed = signS3Request(cfg, "GET", path, query, {}, EMPTY_HASH);
    const res = await fetch(signed.url, {
      method: "GET",
      headers: signed.headers,
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`Cloudflare R2 ListObjectsV2 trả ${res.status}.`);
    const xml = await res.text();
    const contents = xml.match(/<Contents>[\s\S]*?<\/Contents>/g) ?? [];
    for (const block of contents) {
      const k = tagValue(block, "Key");
      if (!k) continue;
      const size = Number(tagValue(block, "Size") ?? 0) || 0;
      totalObjects++;
      totalBytes += size;
      const prefix = k.includes("/") ? k.slice(0, k.indexOf("/")) : "(gốc)";
      const entry = groups.get(prefix) ?? { objects: 0, bytes: 0 };
      entry.objects++;
      entry.bytes += size;
      groups.set(prefix, entry);
    }
    const truncated = tagValue(xml, "IsTruncated") === "true";
    const nextToken = tagValue(xml, "NextContinuationToken");
    if (!truncated || !nextToken) break;
    token = nextToken;
  }

  return {
    objects: totalObjects,
    bytes: totalBytes,
    buckets: [...groups.entries()].map(([bucket, s]) => ({ bucket, ...s })).sort((a, b) => b.bytes - a.bytes),
  };
}
