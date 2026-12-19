/**
 * Cloudflare Worker giám sát tình trạng hoạt động (uptime + cron/backup) của Lưu Xá Phanxicô.
 * - Cron mỗi 15 phút: kiểm tra /api/health và /api/health?deep=1 của production (và tùy chọn staging).
 * - Nếu có mục production lỗi/quá hạn: gửi cảnh báo qua Zalo Bot và/hoặc Webhook (nếu đã đặt secret).
 * - Gọi HTTP GET /: trả JSON trạng thái hiện tại theo thời gian thực (200 nếu production ổn, 503 nếu lỗi).
 */

const DEFAULT_HEALTH_URL = "https://domus-francis-production.vercel.app/api/health";
const DEFAULT_DEEP_HEALTH_URL = "https://domus-francis-production.vercel.app/api/health?deep=1";
const TIMEOUT_MS = 15_000;

async function probe(name, url, critical) {
  const t0 = Date.now();
  try {
    const res = await fetch(url, {
      method: "GET",
      headers: { accept: "application/json", "user-agent": "luu-xa-health-monitor/1.0" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const latencyMs = Date.now() - t0;
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
    const statusField = json && typeof json.status === "string" ? json.status : null;
    const ok = res.status === 200 && statusField === "ok";
    const detailParts = [];
    if (statusField && statusField !== "ok") detailParts.push(`status=${statusField}`);
    if (json && json.db && json.db !== "ok") detailParts.push(`db=${json.db}`);
    if (json && json.checks && typeof json.checks === "object") {
      for (const [k, v] of Object.entries(json.checks)) {
        if (v && typeof v === "object" && v.ok === false) {
          detailParts.push(`${k}: lỗi/quá hạn (${v.ageHours ?? "?"}h)`);
        }
      }
    }
    const detail = ok
      ? `ok${json?.version ? ` v${json.version}` : ""}`
      : detailParts.length > 0
        ? detailParts.join(", ")
        : `HTTP ${res.status}`;
    return { name, url, critical, ok, status: res.status, latencyMs, detail };
  } catch (err) {
    const latencyMs = Date.now() - t0;
    const msg = err && err.name === "TimeoutError" ? "Quá thời gian chờ (15s)" : String(err?.message || err).slice(0, 160);
    return { name, url, critical, ok: false, status: 0, latencyMs, detail: msg };
  }
}

async function runChecks(env) {
  const targets = [
    { name: "production:health", url: (env.HEALTH_URL || DEFAULT_HEALTH_URL).trim(), critical: true },
    { name: "production:deep", url: (env.DEEP_HEALTH_URL || DEFAULT_DEEP_HEALTH_URL).trim(), critical: true },
  ];
  const stagingUrl = typeof env.STAGING_HEALTH_URL === "string" ? env.STAGING_HEALTH_URL.trim() : "";
  if (stagingUrl) {
    targets.push({ name: "staging:health", url: stagingUrl, critical: false });
  }
  const results = await Promise.all(targets.map((t) => probe(t.name, t.url, t.critical)));
  const ok = results.filter((r) => r.critical).every((r) => r.ok);
  return { ok, checkedAt: new Date().toISOString(), targets: results };
}

function buildAlertText(report) {
  const vnTime = new Date(report.checkedAt).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });
  const lines = [`⚠️ Cảnh báo hệ thống Lưu Xá Phanxicô (${vnTime})`];
  for (const r of report.targets) {
    if (!r.ok && r.critical) {
      lines.push(`• ${r.name}: ${r.detail} (HTTP ${r.status}, ${r.latencyMs}ms)`);
    }
  }
  lines.push("Vui lòng kiểm tra /quan-tri?tab=system và nhật ký Vercel/Supabase.");
  return lines.join("\n").slice(0, 1900);
}

async function sendAlerts(env, report) {
  const text = buildAlertText(report);
  const tasks = [];

  if (env.ZALO_BOT_TOKEN && env.ZALO_CHAT_ID) {
    const zaloUrl = `https://bot-api.zaloplatforms.com/bot${String(env.ZALO_BOT_TOKEN).trim()}/sendMessage`;
    tasks.push(
      fetch(zaloUrl, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ chat_id: String(env.ZALO_CHAT_ID).trim(), text }),
        signal: AbortSignal.timeout(10_000),
      }).catch((e) => console.error("[monitor] Zalo alert error:", e?.message || e))
    );
  }

  if (env.ALERT_WEBHOOK_URL) {
    tasks.push(
      fetch(String(env.ALERT_WEBHOOK_URL).trim(), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text, content: text, ok: report.ok, checkedAt: report.checkedAt, results: report.targets }),
        signal: AbortSignal.timeout(10_000),
      }).catch((e) => console.error("[monitor] Webhook alert error:", e?.message || e))
    );
  }

  if (tasks.length > 0) {
    await Promise.allSettled(tasks);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response(JSON.stringify({ error: "Method Not Allowed" }), {
        status: 405,
        headers: { "content-type": "application/json; charset=utf-8" },
      });
    }
    if (url.pathname === "/favicon.ico") {
      return new Response(null, { status: 204 });
    }
    const report = await runChecks(env);
    return new Response(JSON.stringify(report, null, 2), {
      status: report.ok ? 200 : 503,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store",
      },
    });
  },

  async scheduled(_controller, env, ctx) {
    const task = (async () => {
      const report = await runChecks(env);
      if (!report.ok) {
        console.warn("[monitor] Production health check failed:", JSON.stringify(report.targets));
        await sendAlerts(env, report);
      } else {
        console.log("[monitor] All production checks ok:", report.checkedAt);
      }
    })();
    if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(task);
    else await task;
  },
};
