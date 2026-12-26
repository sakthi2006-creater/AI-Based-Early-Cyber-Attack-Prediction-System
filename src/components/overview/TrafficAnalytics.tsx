import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { ProtocolMetric, TimeRangeKey, TrafficBucket } from "@/types/overview";
import { cn } from "@/lib/utils";

interface TrafficAnalyticsProps {
  timeRange: TimeRangeKey;
  onTimeRangeChange: (range: TimeRangeKey) => void;
  traffic: TrafficBucket[];
  protocols: ProtocolMetric[];
}

const RANGES: TimeRangeKey[] = ["1H", "6H", "24H", "7D"];

const TOOLTIP_STYLE = {
  backgroundColor: "#141F33",
  border: "1px solid #293851",
  borderRadius: "8px",
  fontFamily: "Inter, sans-serif",
  fontSize: "12px",
  color: "#EDF2FA",
};

export function TrafficAnalytics({ timeRange, onTimeRangeChange, traffic, protocols }: TrafficAnalyticsProps) {
  const totalIn = traffic.reduce((sum, b) => sum + b.inboundMB, 0);
  const totalOut = traffic.reduce((sum, b) => sum + b.outboundMB, 0);

  return (
    <section aria-label="Network Traffic Analytics" className="rounded-lg border border-border bg-card p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground">
            Network Traffic Analytics
          </h2>
          <p className="font-mono text-[11px] text-muted-foreground">
            Inbound <span className="text-cs-electric telemetry-num">{totalIn.toLocaleString()} MB</span> • Outbound{" "}
            <span className="text-cs-mint telemetry-num">{totalOut.toLocaleString()} MB</span> ({timeRange} demo window)
          </p>
        </div>

        <div role="group" aria-label="Select traffic time range" className="flex items-center rounded-md border border-border bg-surface-sunken p-0.5">
          {RANGES.map((r) => (
            <button
              key={r}
              type="button"
              aria-pressed={timeRange === r}
              onClick={() => onTimeRangeChange(r)}
              className={cn(
                "rounded px-2.5 py-1 font-mono text-[11px] transition-colors",
                timeRange === r ? "bg-cs-blue/20 text-cs-electric font-semibold" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 h-[220px]">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={traffic}>
              <defs>
                <linearGradient id="ovInbound" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#4E79FF" stopOpacity={0.32} />
                  <stop offset="95%" stopColor="#4E79FF" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="ovOutbound" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#55C6A1" stopOpacity={0.26} />
                  <stop offset="95%" stopColor="#55C6A1" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#293851" />
              <XAxis dataKey="time" stroke="#A3ADC0" fontSize={10} fontFamily="JetBrains Mono, monospace" minTickGap={16} />
              <YAxis stroke="#A3ADC0" fontSize={10} fontFamily="JetBrains Mono, monospace" />
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              <Legend wrapperStyle={{ fontSize: 11, fontFamily: "Inter, sans-serif" }} />
              <Area type="monotone" dataKey="inboundMB" name="Inbound (MB)" stroke="#4E79FF" fill="url(#ovInbound)" strokeWidth={2} />
              <Area type="monotone" dataKey="outboundMB" name="Outbound (MB)" stroke="#55C6A1" fill="url(#ovOutbound)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="h-[220px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={protocols}>
              <CartesianGrid strokeDasharray="3 3" stroke="#293851" />
              <XAxis dataKey="protocol" stroke="#A3ADC0" fontSize={10} fontFamily="JetBrains Mono, monospace" />
              <YAxis stroke="#A3ADC0" fontSize={10} fontFamily="JetBrains Mono, monospace" />
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              <Legend wrapperStyle={{ fontSize: 11, fontFamily: "Inter, sans-serif" }} />
              <Bar dataKey="flows" name="Flows" fill="#4E79FF" radius={[3, 3, 0, 0]} />
              <Bar dataKey="anomalies" name="Anomalies" fill="#F05C6C" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </section>
  );
}
