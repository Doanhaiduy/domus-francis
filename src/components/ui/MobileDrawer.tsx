"use client";

import React, { useEffect, useState } from "react";
import { Drawer } from "vaul";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

interface MobileDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
}

/**
 * Hộp thoại dạng ngăn kéo kéo-thả mượt trên điện thoại (Vaul) và thẻ giữa màn hình trên máy tính.
 */
export function MobileDrawer({ open, onOpenChange, title, subtitle, children, maxWidthClass = "sm:max-w-lg" }: MobileDrawerProps) {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 639px)");
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  if (!open) return null;

  if (!isMobile) {
    return (
      <div className="fixed inset-0 z-[950] flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs" onClick={() => onOpenChange(false)}>
        <div
          role="dialog"
          aria-modal="true"
          aria-label={title}
          onClick={(e) => e.stopPropagation()}
          className={cn("w-full bg-white rounded-3xl border border-purple-100 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col", maxWidthClass)}
        >
          <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-gray-100 shrink-0">
            <div className="min-w-0">
              <h3 className="text-base font-extrabold text-gray-900">{title}</h3>
              {subtitle && <p className="text-xs text-gray-500 mt-0.5">{subtitle}</p>}
            </div>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              aria-label="Đóng"
              className="p-1.5 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="p-5 overflow-y-auto custom-scroll flex-1">{children}</div>
        </div>
      </div>
    );
  }

  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-[950] bg-black/50 backdrop-blur-xs" />
        <Drawer.Content
          aria-label={title}
          className="fixed bottom-0 left-0 right-0 z-[960] flex flex-col rounded-t-3xl bg-white border-t border-purple-100 shadow-2xl max-h-[90dvh] outline-none"
        >
          <div className="mx-auto mt-3 mb-2 h-1.5 w-12 rounded-full bg-gray-300 shrink-0" />
          <div className="flex items-start justify-between gap-3 px-5 pb-3 border-b border-gray-100 shrink-0">
            <div className="min-w-0">
              <Drawer.Title className="text-base font-extrabold text-gray-900">{title}</Drawer.Title>
              {subtitle && <Drawer.Description className="text-xs text-gray-500 mt-0.5">{subtitle}</Drawer.Description>}
            </div>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              aria-label="Đóng"
              className="p-1.5 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="p-5 overflow-y-auto custom-scroll flex-1 pb-[max(1.25rem,env(safe-area-inset-bottom))]">{children}</div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
