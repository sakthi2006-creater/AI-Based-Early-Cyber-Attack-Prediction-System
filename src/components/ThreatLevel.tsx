import { motion } from "framer-motion";
import { Shield, AlertTriangle, Activity, Wifi } from "lucide-react";
import type { ThreatMetrics } from "@/lib/cyberEngine";

interface ThreatLevelProps {
  metrics: ThreatMetrics;
}

const levelConfig = {
  Low: { color: "text-cs-mint", icon: Shield, ring: "border-cs-mint/35" },
  Medium: { color: "text-cs-amber", icon: AlertTriangle, ring: "border-cs-amber/35" },
  High: { color: "text-cs-red", icon: AlertTriangle, ring: "border-cs-red/40" },
  Critical: { color: "text-cs-red", icon: AlertTriangle, ring: "border-cs-red/60" },
};

export function ThreatLevel({ metrics }: ThreatLevelProps) {
  const config = levelConfig[metrics.threatLevel];
  const Icon = config.icon;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2 }}
      className={`relative rounded-lg border ${config.ring} bg-card p-6`}
    >
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">Threat Level</h3>
        <Icon className={`h-5 w-5 ${config.color}`} aria-hidden="true" />
      </div>
      <p className={`text-3xl font-semibold tracking-tight ${config.color}`}>{metrics.threatLevel}</p>
      <div className="mt-4 grid grid-cols-2 gap-3 text-sm telemetry-num">
        <div className="flex items-center gap-2">
          <Activity className="h-3.5 w-3.5 text-cs-electric" aria-hidden="true" />
          <span className="text-muted-foreground">{metrics.totalPackets.toLocaleString()} packets</span>
        </div>
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-3.5 w-3.5 text-cs-red" aria-hidden="true" />
          <span className="text-muted-foreground">{metrics.anomaliesDetected} anomalies</span>
        </div>
        <div className="flex items-center gap-2">
          <Wifi className="h-3.5 w-3.5 text-cs-mint" aria-hidden="true" />
          <span className="text-muted-foreground">{metrics.activeConnections} active</span>
        </div>
        <div className="flex items-center gap-2">
          <Shield className="h-3.5 w-3.5 text-cs-amber" aria-hidden="true" />
          <span className="text-muted-foreground">{metrics.blockedIPs} flagged</span>
        </div>
      </div>
    </motion.div>
  );
}
