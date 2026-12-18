"use client";

import { useEffect } from "react";
import { useSession } from "@/lib/session";
import { useUnreadCount } from "@/lib/data/dashboard";
import { useInbox } from "@/lib/data/inbox";

/**
 * Đồng bộ chấm số thông báo lên biểu tượng ứng dụng PWA đã cài (App Badging API).
 */
export function AppBadgeSync() {
  const { session } = useSession();
  const signedIn = !!session?.member;
  const unread = useUnreadCount(signedIn);
  const inbox = useInbox(signedIn);

  useEffect(() => {
    if (typeof navigator === "undefined") return;
    const nav = navigator as Navigator & {
      setAppBadge?: (count?: number) => Promise<void>;
      clearAppBadge?: () => Promise<void>;
    };
    if (!nav.setAppBadge || !nav.clearAppBadge) return;

    if (!signedIn) {
      void nav.clearAppBadge().catch(() => {});
      return;
    }
    const count = (unread?.announcementsUnread ?? 0) + (inbox?.overdue ?? 0);
    if (count > 0) void nav.setAppBadge(count).catch(() => {});
    else void nav.clearAppBadge().catch(() => {});
  }, [signedIn, unread?.announcementsUnread, inbox?.overdue]);

  return null;
}
