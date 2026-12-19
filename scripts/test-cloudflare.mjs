#!/usr/bin/env node
// =====================================================================
// Kiểm thử đơn vị & tích hợp cục bộ (KHÔNG gọi ra mạng ngoài) cho:
//   1. Cloudflare R2 (AWS SigV4 PUT, GET, HEAD, LIST XML, DELETE, Presigned GET URL)
//   2. Cloudflare AI Gateway (URL định tuyến + header quyền/cache/không lưu payload + ưu tiên AI_TEST_BASE_URL)
//   3. Cloudflare Turnstile (verifyTurnstile: tắt, thành công, sai action, sai hostname, lỗi HTTP/mạng fail-closed)
//   4. clientIp (có và không bật TRUST_CLOUDFLARE_IP=1)
//
// Chạy: node scripts/test-cloudflare.mjs
// =====================================================================
import assert from "node:assert/strict";
import { createHash, createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import http from "node:http";
import { createRequire } from "node:module";
import path from "node:path";
import ts from "typescript";

const require = createRequire(import.meta.url);
const ROOT = path.resolve(process.cwd());

function loadTs(relPath, mocks = {}) {
  const fullPath = path.resolve(ROOT, relPath);
  const src = readFileSync(fullPath, "utf8");
  const { outputText } = ts.transpileModule(src, {
    fileName: fullPath,
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  });
  const mod = { exports: {} };
  const customRequire = (id) => {
    if (id === "server-only") return {};
    if (Object.prototype.hasOwnProperty.call(mocks, id)) return mocks[id];
    if (id.startsWith(".")) {
      const candidate = path.resolve(path.dirname(fullPath), id);
      if (Object.prototype.hasOwnProperty.call(mocks, candidate)) return mocks[candidate];
      try {
        return loadTs(path.relative(ROOT, `${candidate}.ts`), mocks);
      } catch {
        return require(id);
      }
    }
    return require(id);
  };
  const fn = new Function("require", "module", "exports", "__filename", "__dirname", outputText);
  fn(customRequire, mod, mod.exports, fullPath, path.dirname(fullPath));
  return mod.exports;
}

const savedEnv = { ...process.env };
function resetEnv() {
  for (const k of Object.keys(process.env)) {
    if (!(k in savedEnv)) delete process.env[k];
  }
  Object.assign(process.env, savedEnv);
}

let passed = 0;
async function test(name, fn) {
  resetEnv();
  await fn();
  passed++;
  console.log(`  ✓ ${name}`);
}

async function withMockServer(handler, fn) {
  const server = http.createServer(handler);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  try {
    await fn(baseUrl);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

async function main() {
  console.log("Kiểm thử tích hợp Cloudflare (local loopback):");

  // ---- 1. R2 SigV4 ----
  const r2Mod = loadTs("src/server/r2.ts");

  await withMockServer(
    (req, res) => {
      const chunks = [];
      req.on("data", (c) => chunks.push(c));
      req.on("end", () => {
        const body = Buffer.concat(chunks);
        const url = new URL(req.url, "http://127.0.0.1");
        if (!globalThis.__r2Store) globalThis.__r2Store = new Map();
        globalThis.__r2Reqs.push({ method: req.method, path: url.pathname, search: url.search, auth: req.headers.authorization || "", sha: req.headers["x-amz-content-sha256"] || "" });

        const key = url.pathname.replace(/^\/test-bucket\/?/, "");
        if (req.method === "GET" && url.searchParams.get("list-type") === "2") {
          const token = url.searchParams.get("continuation-token");
          const entries = [...globalThis.__r2Store.entries()].sort((a, b) => a[0].localeCompare(b[0]));
          const slice = token === "page2" ? entries.slice(1) : entries.slice(0, 1);
          const truncated = token !== "page2" && entries.length > 1;
          const itemsXml = slice
            .map(([k, buf]) => `<Contents><Key>${k.replace(/&/g, "&amp;")}</Key><Size>${buf.length}</Size></Contents>`)
            .join("");
          const xml = `<?xml version="1.0" encoding="UTF-8"?><ListBucketResult><IsTruncated>${truncated}</IsTruncated>${truncated ? "<NextContinuationToken>page2</NextContinuationToken>" : ""}${itemsXml}</ListBucketResult>`;
          res.writeHead(200, { "content-type": "application/xml" });
          res.end(xml);
          return;
        }
        if (req.method === "PUT") {
          globalThis.__r2Store.set(key, body);
          res.writeHead(200);
          res.end();
          return;
        }
        if (req.method === "HEAD") {
          res.writeHead(globalThis.__r2Store.has(key) ? 200 : 404);
          res.end();
          return;
        }
        if (req.method === "GET") {
          const buf = globalThis.__r2Store.get(key);
          if (!buf) {
            res.writeHead(404);
            res.end("NoSuchKey");
            return;
          }
          res.writeHead(200, { "content-type": "application/octet-stream" });
          res.end(buf);
          return;
        }
        if (req.method === "DELETE") {
          globalThis.__r2Store.delete(key);
          res.writeHead(204);
          res.end();
          return;
        }
        res.writeHead(405);
        res.end();
      });
    },
    async (baseUrl) => {
      globalThis.__r2Store = new Map();
      globalThis.__r2Reqs = [];

      await test("R2 getR2Config tôn trọng STORAGE_DRIVER và đọc R2_TEST_BASE_URL loopback", () => {
        process.env.R2_ACCESS_KEY_ID = "AKTEST123";
        process.env.R2_SECRET_ACCESS_KEY = "SKTEST456";
        process.env.R2_BUCKET = "test-bucket";
        process.env.R2_TEST_BASE_URL = baseUrl;
        process.env.STORAGE_DRIVER = "local";
        assert.equal(r2Mod.getR2Config(), null);
        process.env.STORAGE_DRIVER = "supabase";
        assert.equal(r2Mod.getR2Config(), null);
        delete process.env.STORAGE_DRIVER;
        const cfg = r2Mod.getR2Config();
        assert.ok(cfg);
        assert.equal(cfg.endpoint, baseUrl);
        assert.equal(cfg.bucket, "test-bucket");
        assert.equal(cfg.limitBytes, 10 * 1024 * 1024 * 1024);
      });

      await test("R2 SigV4 PUT/GET/HEAD/LIST(v2 pagination)/DELETE hoạt động đúng", async () => {
        process.env.R2_ACCESS_KEY_ID = "AKTEST123";
        process.env.R2_SECRET_ACCESS_KEY = "SKTEST456";
        process.env.R2_BUCKET = "test-bucket";
        process.env.R2_TEST_BASE_URL = baseUrl;
        const cfg = r2Mod.getR2Config();
        const payload = Buffer.from("xin-chao-luu-xa-phanxico");

        await r2Mod.r2PutObject(cfg, "moments/2026/12/a.txt", payload, "text/plain", "private, max-age=31536000, immutable");
        await r2Mod.r2PutObject(cfg, "avatars/2026/12/b.txt", Buffer.from("123456"), "text/plain");

        assert.equal(await r2Mod.r2HeadObject(cfg, "moments/2026/12/a.txt"), true);
        assert.equal(await r2Mod.r2HeadObject(cfg, "moments/2026/12/missing.txt"), false);

        const got = await r2Mod.r2GetObject(cfg, "moments/2026/12/a.txt");
        assert.deepEqual(got, payload);
        assert.equal(await r2Mod.r2GetObject(cfg, "moments/2026/12/missing.txt"), null);

        const listed = await r2Mod.r2ListObjects(cfg);
        assert.equal(listed.objects, 2);
        assert.equal(listed.bytes, payload.length + 6);
        assert.equal(listed.buckets[0].bucket, "moments");
        assert.equal(listed.buckets[1].bucket, "avatars");

        assert.equal(globalThis.__r2Reqs.every((r) => r.auth.startsWith("AWS4-HMAC-SHA256 Credential=AKTEST123/")), true);
        const delOk = await r2Mod.r2DeleteObjects(cfg, ["moments/2026/12/a.txt", "avatars/2026/12/b.txt"]);
        assert.equal(delOk, true);
        assert.equal(await r2Mod.r2HeadObject(cfg, "moments/2026/12/a.txt"), false);
      });

      await test("R2 Presigned GET URL tạo chữ ký SigV4 hợp lệ (kiểm chứng độc lập)", () => {
        process.env.R2_ACCESS_KEY_ID = "AKTEST123";
        process.env.R2_SECRET_ACCESS_KEY = "SKTEST456";
        process.env.R2_BUCKET = "test-bucket";
        process.env.R2_TEST_BASE_URL = baseUrl;
        const cfg = r2Mod.getR2Config();
        const now = new Date("2026-12-19T11:00:00Z");
        const signed = r2Mod.r2PresignGetUrl(cfg, "documents/2026/12/noi quy (1).pdf", {
          expiresIn: 600,
          contentType: "application/pdf",
          contentDisposition: "inline; filename*=UTF-8''noi-quy.pdf",
          now,
        });
        const u = new URL(signed);
        assert.equal(u.searchParams.get("X-Amz-Algorithm"), "AWS4-HMAC-SHA256");
        assert.equal(u.searchParams.get("X-Amz-Expires"), "600");
        assert.equal(u.searchParams.get("X-Amz-SignedHeaders"), "host");
        assert.equal(u.searchParams.get("X-Amz-Date"), "20261219T110000Z");
        assert.equal(u.searchParams.get("X-Amz-Credential"), "AKTEST123/20261219/auto/s3/aws4_request");
        const sig = u.searchParams.get("X-Amz-Signature");
        assert.match(sig, /^[0-9a-f]{64}$/);

        // Kiểm chứng lại chữ ký theo thuật toán AWS SigV4
        const params = [];
        for (const [k, v] of u.searchParams.entries()) {
          if (k === "X-Amz-Signature") continue;
          params.push([r2Mod.rfc3986Encode(k), r2Mod.rfc3986Encode(v)]);
        }
        params.sort((a, b) => (a[0] === b[0] ? (a[1] < b[1] ? -1 : 1) : a[0] < b[0] ? -1 : 1));
        const cqs = params.map(([k, v]) => `${k}=${v}`).join("&");
        const canonicalRequest = ["GET", u.pathname, cqs, `host:${u.host}\n`, "host", "UNSIGNED-PAYLOAD"].join("\n");
        const stringToSign = ["AWS4-HMAC-SHA256", "20261219T110000Z", "20261219/auto/s3/aws4_request", createHash("sha256").update(canonicalRequest).digest("hex")].join("\n");
        const hmac = (k, d) => createHmac("sha256", k).update(d).digest();
        const kSign = hmac(hmac(hmac(hmac("AWS4SKTEST456", "20261219"), "auto"), "s3"), "aws4_request");
        const expected = createHmac("sha256", kSign).update(stringToSign).digest("hex");
        assert.equal(sig, expected);
      });
    },
  );

  // ---- 2. Cloudflare AI Gateway ----
  const aiConfig = loadTs("src/server/ai/config.ts");
  const aiProviders = loadTs("src/server/ai/providers.ts", {
    "../db": { withTx: async () => ({ rows: [] }) },
    "./config": aiConfig,
  });

  await test("AI Gateway tắt mặc định → dùng endpoint gốc & không thêm header", () => {
    delete process.env.CLOUDFLARE_AI_GATEWAY_ID;
    delete process.env.AI_TEST_BASE_URL;
    assert.equal(aiConfig.aiGatewayConfig(), null);
    assert.equal(aiProviders.groqUrl(), "https://api.groq.com/openai/v1/chat/completions");
    assert.equal(aiProviders.geminiUrl("gemini-2.5-flash"), "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent");
    assert.deepEqual(aiProviders.aigHeaders(), {});
  });

  await test("AI Gateway bật → định tuyến đúng 3 nhà cung cấp & luôn tắt lưu payload", () => {
    delete process.env.AI_TEST_BASE_URL;
    process.env.CLOUDFLARE_ACCOUNT_ID = "acc123";
    process.env.CLOUDFLARE_API_TOKEN = "tok456";
    process.env.CLOUDFLARE_AI_GATEWAY_ID = "luu-xa-phanxico";
    process.env.CLOUDFLARE_AI_GATEWAY_CACHE_TTL = "1800";

    assert.equal(aiProviders.groqUrl(), "https://gateway.ai.cloudflare.com/v1/acc123/luu-xa-phanxico/groq/chat/completions");
    assert.equal(aiProviders.geminiUrl("gemini-2.5-flash"), "https://gateway.ai.cloudflare.com/v1/acc123/luu-xa-phanxico/google-ai-studio/v1beta/models/gemini-2.5-flash:generateContent");
    assert.equal(aiProviders.cfChatUrl("acc123"), "https://gateway.ai.cloudflare.com/v1/acc123/luu-xa-phanxico/workers-ai/v1/chat/completions");
    assert.equal(aiProviders.cfImageUrl("acc123", "@cf/black-forest-labs/flux-2-klein-4b"), "https://gateway.ai.cloudflare.com/v1/acc123/luu-xa-phanxico/workers-ai/@cf/black-forest-labs/flux-2-klein-4b");

    assert.deepEqual(aiProviders.aigHeaders(), {
      "cf-aig-collect-log-payload": "false",
      "cf-aig-authorization": "Bearer tok456",
      "cf-aig-cache-ttl": "1800",
    });
    assert.deepEqual(aiProviders.aigHeaders({ skipCache: true }), {
      "cf-aig-collect-log-payload": "false",
      "cf-aig-authorization": "Bearer tok456",
      "cf-aig-skip-cache": "true",
    });
  });

  await test("AI_TEST_BASE_URL loopback luôn được ưu tiên hơn AI Gateway", () => {
    process.env.CLOUDFLARE_ACCOUNT_ID = "acc123";
    process.env.CLOUDFLARE_AI_GATEWAY_ID = "luu-xa-phanxico";
    process.env.AI_TEST_BASE_URL = "http://127.0.0.1:3199";
    assert.equal(aiProviders.groqUrl(), "http://127.0.0.1:3199/groq/openai/v1/chat/completions");
    assert.deepEqual(aiProviders.aigHeaders(), {});
  });

  // ---- 3. Cloudflare Turnstile ----
  const turnstileMod = loadTs("src/server/turnstile.ts");

  await withMockServer(
    (req, res) => {
      const chunks = [];
      req.on("data", (c) => chunks.push(c));
      req.on("end", () => {
        const form = new URLSearchParams(Buffer.concat(chunks).toString("utf8"));
        const token = form.get("response");
        if (token === "http-500") {
          res.writeHead(500);
          res.end("err");
          return;
        }
        res.writeHead(200, { "content-type": "application/json" });
        if (token === "good") res.end(JSON.stringify({ success: true, action: "register", hostname: "domus-francis-production.vercel.app" }));
        else if (token === "bad-action") res.end(JSON.stringify({ success: true, action: "login", hostname: "domus-francis-production.vercel.app" }));
        else if (token === "bad-host") res.end(JSON.stringify({ success: true, action: "register", hostname: "evil.example" }));
        else res.end(JSON.stringify({ success: false }));
      });
    },
    async (baseUrl) => {
      await test("Turnstile chưa cấu hình secret → bỏ qua (trả true); siteKey null", async () => {
        delete process.env.TURNSTILE_SECRET_KEY;
        process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = "site-only";
        assert.equal(turnstileMod.turnstileSiteKey(), null);
        assert.equal(await turnstileMod.verifyTurnstile(undefined, "1.2.3.4"), true);
      });

      await test("Turnstile kiểm tra success, action, hostname và fail-closed khi lỗi", async () => {
        process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = "pk";
        process.env.TURNSTILE_SECRET_KEY = "sk";
        process.env.TURNSTILE_TEST_BASE_URL = baseUrl;
        process.env.TURNSTILE_HOSTNAMES = "domus-francis-production.vercel.app, localhost";

        assert.equal(turnstileMod.turnstileSiteKey(), "pk");
        assert.equal(await turnstileMod.verifyTurnstile("good", "1.2.3.4", { action: "register" }), true);
        assert.equal(await turnstileMod.verifyTurnstile("bad-action", "1.2.3.4", { action: "register" }), false);
        assert.equal(await turnstileMod.verifyTurnstile("bad-host", "1.2.3.4", { action: "register" }), false);
        assert.equal(await turnstileMod.verifyTurnstile("invalid", "1.2.3.4", { action: "register" }), false);
        assert.equal(await turnstileMod.verifyTurnstile("http-500", "1.2.3.4", { action: "register" }), false);
        assert.equal(await turnstileMod.verifyTurnstile("", "1.2.3.4", { action: "register" }), false);
      });
    },
  );

  // ---- 4. clientIp với TRUST_CLOUDFLARE_IP ----
  const httpMod = loadTs("src/server/http.ts", {
    "@/lib/auth-shared": { COOKIE: { csrf: "csrf", access: "acc" }, CSRF_HEADER: "x-csrf-token", verifyAccessToken: async () => null },
    "./db": {},
    "./errors": {},
    "./activity": {},
    "./outbox": {},
    "./ops": {},
  });

  await test("clientIp chỉ ưu tiên cf-connecting-ip khi TRUST_CLOUDFLARE_IP=1", () => {
    const req = {
      headers: new Headers({
        "cf-connecting-ip": "203.0.113.9",
        "x-forwarded-for": "198.51.100.2, 10.0.0.1",
      }),
    };
    delete process.env.TRUST_CLOUDFLARE_IP;
    assert.equal(httpMod.clientIp(req), "198.51.100.2");
    process.env.TRUST_CLOUDFLARE_IP = "1";
    assert.equal(httpMod.clientIp(req), "203.0.113.9");
  });

  console.log(`\nHoàn tất: ${passed}/${passed} bài kiểm thử Cloudflare đều ĐẠT.`);
}

main().catch((err) => {
  console.error("THẤT BẠI:", err);
  process.exit(1);
});
