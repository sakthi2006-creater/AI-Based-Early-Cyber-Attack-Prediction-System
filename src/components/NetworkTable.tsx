import type { NetworkLog } from "@/lib/cyberEngine";
import { SeverityBadge, EmptyState } from "@/components/foundation";
import { Activity } from "lucide-react";

interface NetworkTableProps {
  logs: NetworkLog[];
}

const labelToSeverity = {
  Normal: "normal",
  Suspicious: "suspicious",
  "High Risk": "high-risk",
} as const;

export function NetworkTable({ logs }: NetworkTableProps) {
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase mb-4">
        Recent Network Logs
      </h3>
      {logs.length === 0 ? (
        <EmptyState icon={Activity} title="No network logs" description="Waiting for sample or uploaded records." compact />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border">
                {["Time", "Source IP", "Dest IP", "Protocol", "Port", "Packet", "Score", "Label"].map((h) => (
                  <th
                    key={h}
                    scope="col"
                    className="text-left py-2 px-3 text-xs font-semibold tracking-wider text-muted-foreground uppercase whitespace-nowrap"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {logs.slice(0, 15).map((log) => (
                <tr key={log.id} className="border-b border-border/50 hover:bg-muted/40 transition-colors">
                  <td className="py-2 px-3 font-mono text-xs text-muted-foreground telemetry-num whitespace-nowrap">
                    {log.timestamp.toLocaleTimeString()}
                  </td>
                  <td className="py-2 px-3 font-mono text-xs text-cs-electric whitespace-nowrap">{log.sourceIP}</td>
                  <td className="py-2 px-3 font-mono text-xs text-foreground whitespace-nowrap">{log.destIP}</td>
                  <td className="py-2 px-3 font-mono text-xs">{log.protocol}</td>
                  <td className="py-2 px-3 font-mono text-xs telemetry-num">{log.port}</td>
                  <td className="py-2 px-3 font-mono text-xs telemetry-num">{log.packetSize}B</td>
                  <td className="py-2 px-3 font-mono text-xs telemetry-num">
                    <span
                      className={
                        log.anomalyScore > 0.65
                          ? "text-cs-red"
                          : log.anomalyScore > 0.35
                            ? "text-cs-amber"
                            : "text-cs-mint"
                      }
                    >
                      {log.anomalyScore.toFixed(2)}
                    </span>
                  </td>
                  <td className="py-2 px-3 whitespace-nowrap">
                    <SeverityBadge level={labelToSeverity[log.label]} showIcon={false} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
