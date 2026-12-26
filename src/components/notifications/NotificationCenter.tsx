import { useNavigate } from "react-router-dom";
import { Bell, CheckCheck } from "lucide-react";
import { useMissionControl } from "@/app/providers/missionControlState";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { EmptyState, SeverityBadge } from "@/components/foundation";
import { cn } from "@/lib/utils";

export function NotificationCenter() {
  const { notifications, unreadCount, markNotificationRead, markAllNotificationsRead } = useMissionControl();
  const navigate = useNavigate();

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          aria-label={`Notifications (${unreadCount} unread)`}
          className="relative h-9 w-9 border-border bg-surface-sunken hover:bg-surface-elevated"
        >
          <Bell className="h-4 w-4 text-foreground" aria-hidden="true" />
          {unreadCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-cs-red px-1 font-mono text-[10px] font-semibold text-cs-ice">
              {unreadCount}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 sm:w-96 border-border bg-card p-0 text-card-foreground">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <div>
            <h3 className="text-xs font-semibold tracking-wider uppercase text-foreground">Notification Center</h3>
            <p className="text-[11px] font-mono text-muted-foreground">
              {notifications.length === 0 ? "Source not connected" : `${unreadCount} unread`}
            </p>
          </div>
          {unreadCount > 0 && (
            <Button variant="ghost" size="sm" onClick={markAllNotificationsRead} className="h-7 text-xs">
              <CheckCheck className="h-3.5 w-3.5 mr-1" aria-hidden="true" />
              Mark all read
            </Button>
          )}
        </div>
        <div className="max-h-80 overflow-y-auto p-3 space-y-2">
          {notifications.length === 0 ? (
            <EmptyState
              icon={Bell}
              title="No notification source connected"
              description="Live alert notifications will appear here once the backend event pipeline is connected."
              compact
            />
          ) : (
            notifications.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  markNotificationRead(item.id);
                  if (item.relatedRoute) navigate(item.relatedRoute);
                }}
                className={cn(
                  "w-full text-left rounded-md border p-3 transition-colors hover:bg-surface-elevated",
                  item.read ? "border-border/60 bg-surface-sunken/50 opacity-75" : "border-border bg-surface-sunken",
                )}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <SeverityBadge level={item.severity} showIcon={false} />
                  <span className="font-mono text-[10px] text-muted-foreground">{item.timestamp}</span>
                </div>
                <p className="text-xs font-medium text-foreground">{item.title}</p>
                <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-2">{item.description}</p>
              </button>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
