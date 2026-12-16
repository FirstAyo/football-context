"use client";
import { useEffect, useState } from "react";
import { Bell } from "lucide-react";
export function NotificationLink({ prefix }: { prefix: string }) {
  const [unread, setUnread] = useState<number | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    const update = () => {
      fetch(prefix + "/api/workflow/unread", { signal: controller.signal })
        .then(async (response) => (response.ok ? response.json() : null))
        .then((value) => {
          if (value) setUnread(value.unread);
        })
        .catch(() => {});
    };
    update();
    const timer = setInterval(update, 60000);
    return () => {
      clearInterval(timer);
      controller.abort();
    };
  }, [prefix]);
  return (
    <a
      className="a-icon notification-link"
      href={prefix + "/notifications"}
      aria-label={
        unread === null ? "Notifications" : `Notifications (${unread} unread)`
      }
    >
      <Bell size={17} />
      {unread !== null && unread > 0 && (
        <span className="notification-count">
          {unread > 99 ? "99+" : unread}
        </span>
      )}
    </a>
  );
}
