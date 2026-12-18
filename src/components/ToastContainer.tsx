"use client";

import React, { useEffect, useState } from "react";
import { Toaster } from "sonner";
import { useTheme } from "@/lib/theme";

/**
 * Thông báo nổi dùng thư viện `sonner` (xếp chồng, vuốt đóng mượt trên điện thoại, đồng bộ giao diện sáng/tối).
 */
export const ToastContainer: React.FC = () => {
  const { resolved } = useTheme();
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 639px)");
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  return (
    <Toaster
      theme={resolved}
      position={isMobile ? "top-center" : "bottom-right"}
      richColors
      closeButton
      expand={false}
      visibleToasts={4}
      toastOptions={{
        className: "!rounded-2xl !font-sans !text-sm !shadow-2xl",
      }}
      style={{ zIndex: 1100 }}
    />
  );
};
