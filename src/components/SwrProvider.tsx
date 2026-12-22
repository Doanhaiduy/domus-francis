"use client";

import React from "react";
import { SWRConfig } from "swr";
import { ApiClientError } from "@/lib/api";

/**
 * Cấu hình SWR toàn cục:
 *  - Giãn tải lại khi chuyển tab (focusThrottleInterval) và gom lời gọi trùng (dedupingInterval).
 *  - Không retry lỗi 4xx.
 *  - Chống bão retry khi máy chủ/CSDL bận (503 / TIMEOUT / BUSY): thử lại tối đa 1 lần sau 5 giây.
 */
export function SwrProvider({ children }: { children: React.ReactNode }) {
  return (
    <SWRConfig
      value={{
        dedupingInterval: 5_000,
        focusThrottleInterval: 30_000,
        onErrorRetry(error, _key, _config, revalidate, { retryCount }) {
          if (error instanceof ApiClientError) {
            if (error.status >= 400 && error.status < 500) return;
            if (error.status === 503 || error.code === "TIMEOUT" || error.code === "BUSY") {
              if (retryCount >= 1) return;
              setTimeout(() => void revalidate({ retryCount }), 5_000);
              return;
            }
          }
          if (retryCount >= 2) return;
          setTimeout(() => void revalidate({ retryCount }), 3_000 * 2 ** retryCount);
        },
      }}
    >
      {children}
    </SWRConfig>
  );
}
