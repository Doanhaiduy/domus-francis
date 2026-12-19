"use client";

import React, { useEffect, useRef } from "react";

// Widget Cloudflare Turnstile dùng chung (render tường minh, nạp script một lần duy nhất).
// Token Turnstile chỉ dùng được MỘT lần: tăng `resetNonce` sau mỗi lượt gửi thất bại để tự cấp mã mới.

declare global {
  interface Window {
    turnstile?: {
      render: (el: HTMLElement, opts: Record<string, unknown>) => string;
      reset: (id: string) => void;
      remove: (id: string) => void;
    };
  }
}

const SCRIPT_ID = "cf-turnstile-script";
const SCRIPT_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let scriptPromise: Promise<void> | null = null;

function loadTurnstileScript(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.turnstile) return Promise.resolve();
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.getElementById(SCRIPT_ID) as HTMLScriptElement | null;
    if (existing) {
      if (window.turnstile) {
        resolve();
        return;
      }
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => {
        scriptPromise = null;
        reject(new Error("turnstile_load_failed"));
      }, { once: true });
      return;
    }
    const s = document.createElement("script");
    s.id = SCRIPT_ID;
    s.src = SCRIPT_SRC;
    s.async = true;
    s.defer = true;
    s.onload = () => resolve();
    s.onerror = () => {
      scriptPromise = null;
      reject(new Error("turnstile_load_failed"));
    };
    document.head.appendChild(s);
  });
  return scriptPromise;
}

export interface TurnstileWidgetProps {
  siteKey?: string | null;
  action?: string;
  onToken: (token: string | undefined) => void;
  resetNonce?: number;
  className?: string;
}

export function TurnstileWidget({ siteKey, action, onToken, resetNonce = 0, className }: TurnstileWidgetProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const onTokenRef = useRef(onToken);
  onTokenRef.current = onToken;

  useEffect(() => {
    if (!siteKey || !containerRef.current) return;
    let disposed = false;

    loadTurnstileScript()
      .then(() => {
        if (disposed || !containerRef.current || !window.turnstile || widgetIdRef.current) return;
        const opts: Record<string, unknown> = {
          sitekey: siteKey,
          callback: (token: string) => onTokenRef.current(token),
          "expired-callback": () => onTokenRef.current(undefined),
          "error-callback": () => onTokenRef.current(undefined),
        };
        if (action) opts.action = action;
        widgetIdRef.current = window.turnstile.render(containerRef.current, opts);
      })
      .catch(() => {
        onTokenRef.current(undefined);
      });

    return () => {
      disposed = true;
      onTokenRef.current(undefined);
      if (widgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          /* bỏ qua nếu widget đã gỡ */
        }
        widgetIdRef.current = null;
      }
    };
  }, [siteKey, action]);

  useEffect(() => {
    if (resetNonce <= 0) return;
    onTokenRef.current(undefined);
    if (widgetIdRef.current && window.turnstile) {
      try {
        window.turnstile.reset(widgetIdRef.current);
      } catch {
        /* bỏ qua nếu widget chưa sẵn sàng */
      }
    }
  }, [resetNonce]);

  if (!siteKey) return null;
  return <div ref={containerRef} className={className ?? "min-h-[65px]"} />;
}
