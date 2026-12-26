import { motion, AnimatePresence } from "framer-motion";
import { AlertTriangle, Shield, Info, XCircle, Check } from "lucide-react";
import type { Alert } from "@/lib/cyberEngine";
import { EmptyState } from "@/components/foundation";

interface AlertsPanelProps {
  alerts: Alert[];
  onAcknowledge: (id: string) => void;
}

const severityConfig = {
  low: { icon: Info, color: "text-cs-electric", bg: "bg-cs-blue/10", border: "border-cs-blue/30" },
  medium: { icon: AlertTriangle, color: "text-cs-amber", bg: "bg-cs-amber/10", border: "border-cs-amber/30" },
  high: { icon: AlertTriangle, color: "text-cs-red", bg: "bg-cs-crimson/15", border: "border-cs-red/35" },
  critical: { icon: XCircle, color: "text-cs-red", bg: "bg-cs-crimson/20", border: "border-cs-red/50" },
};

export function AlertsPanel({ alerts, onAcknowledge }: AlertsPanelProps) {
  return (
    <div className="rounded-lg border border-border bg-card p-4 h-full">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">Live Alerts</h3>
        <span className="text-xs text-muted-foreground font-mono telemetry-num">
          {alerts.filter((a) => !a.acknowledged).length} active
        </span>
      </div>
      <div className="space-y-2 max-h-[400px] overflow-y-auto pr-1">
        <AnimatePresence mode="popLayout">
          {alerts.slice(0, 20).map((alert) => {
            const cfg = severityConfig[alert.severity];
            const Icon = cfg.icon;
            return (
              <motion.div
                key={alert.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: alert.acknowledged ? 0.45 : 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
                className={`flex items-start gap-3 p-3 rounded-md border ${cfg.border} ${cfg.bg} transition-opacity`}
              >
                <Icon className={`h-4 w-4 mt-0.5 shrink-0 ${cfg.color}`} aria-hidden="true" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={`text-xs font-semibold uppercase tracking-wider ${cfg.color}`}>
                      {alert.severity}
                    </span>
                    <span className="text-xs text-muted-foreground font-mono telemetry-num">
                      {alert.timestamp.toLocaleTimeString()}
                    </span>
                  </div>
                  <p className="text-sm text-foreground mt-0.5 truncate">{alert.message}</p>
                  <p className="text-xs text-muted-foreground font-mono mt-0.5">
                    {alert.sourceIP} • {alert.type}
                  </p>
                </div>
                {!alert.acknowledged && (
                  <button
                    type="button"
                    onClick={() => onAcknowledge(alert.id)}
                    aria-label={`Acknowledge ${alert.severity} alert from ${alert.sourceIP}`}
                    className="shrink-0 p-1.5 rounded hover:bg-muted transition-colors"
                  >
                    <Check className="h-3.5 w-3.5 text-cs-mint" aria-hidden="true" />
                  </button>
                )}
              </motion.div>
            );
          })}
        </AnimatePresence>
        {alerts.length === 0 && (
          <EmptyState icon={Shield} title="No alerts detected" description="No anomalies have triggered an alert yet." compact />
        )}
      </div>
    </div>
  );
}
