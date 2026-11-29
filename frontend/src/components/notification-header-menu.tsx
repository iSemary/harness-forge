"use client";

import * as React from "react";
import { Bell, CheckCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DateTimeCell } from "@/components/date-time-cell";
import { useI18n } from "@/context/i18n-context";
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type NotificationRow,
} from "@/lib/resources";

export function NotificationHeaderMenu() {
  const { t } = useI18n();
  const [items, setItems] = React.useState<NotificationRow[]>([]);
  const unreadCount = items.filter((n) => !n.read_at).length;

  const load = React.useCallback(async () => {
    try {
      const data = await listNotifications();
      setItems(data);
    } catch {
      // ignore on unauthenticated/initial load
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  const handleMarkRead = async (id: string) => {
    await markNotificationRead(id);
    setItems((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read_at: new Date().toISOString() } : n))
    );
  };

  const handleMarkAll = async () => {
    await markAllNotificationsRead();
    const now = new Date().toISOString();
    setItems((prev) => prev.map((n) => ({ ...n, read_at: n.read_at ?? now })));
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={t("nav.notifications", "Notifications")}
            className="relative"
          />
        }
      >
        <Bell className="size-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -end-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold text-white tabular-nums">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        <div className="flex items-center justify-between px-2 py-1.5">
          <DropdownMenuLabel className="p-0">{t("nav.notifications", "Notifications")}</DropdownMenuLabel>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => void handleMarkAll()}
              className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
            >
              <CheckCheck className="size-3" />
              {t("nav.mark_all_read", "Mark all read")}
            </button>
          )}
        </div>
        <DropdownMenuSeparator />
        {items.length === 0 ? (
          <div className="py-6 text-center text-xs text-muted-foreground">
            {t("nav.no_notifications", "You are all caught up.")}
          </div>
        ) : (
          <div className="max-h-72 overflow-y-auto">
            {items.map((item) => (
              <DropdownMenuItem
                key={item.id}
                onClick={() => void handleMarkRead(item.id)}
                className="flex flex-col items-start gap-1 py-2"
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="text-xs font-medium text-foreground">{item.title}</span>
                  {!item.read_at && <span className="size-2 rounded-full bg-primary shrink-0" />}
                </div>
                <p className="text-xs text-muted-foreground line-clamp-2">{item.body}</p>
                <span className="text-[10px] text-muted-foreground">
                  <DateTimeCell value={item.created_at} />
                </span>
              </DropdownMenuItem>
            ))}
          </div>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
