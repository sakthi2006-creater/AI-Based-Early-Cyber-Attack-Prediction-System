import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  Legend,
} from "recharts";

const TOOLTIP_STYLE = {
  backgroundColor: "#141F33",
  border: "1px solid #293851",
  borderRadius: "8px",
  fontFamily: "Inter, sans-serif",
  fontSize: "12px",
  color: "#EDF2FA",
};

interface TrafficChartProps {
  data: Array<{ time: string; normal: number; suspicious: number; highRisk: number; total: number }>;
}

export function TrafficChart({ data }: TrafficChartProps) {
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase mb-4">
        Network Traffic Analysis
      </h3>
      <ResponsiveContainer width="100%" height={280}>
        <AreaChart data={data}>
          <defs>
            <linearGradient id="colorNormal" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#4E79FF" stopOpacity={0.3} />
              <stop offset="95%" stopColor="#4E79FF" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="colorSuspicious" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#E8B45B" stopOpacity={0.28} />
              <stop offset="95%" stopColor="#E8B45B" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="colorHighRisk" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#F05C6C" stopOpacity={0.35} />
              <stop offset="95%" stopColor="#F05C6C" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#293851" />
          <XAxis dataKey="time" stroke="#A3ADC0" fontSize={11} fontFamily="JetBrains Mono, monospace" />
          <YAxis stroke="#A3ADC0" fontSize={11} fontFamily="JetBrains Mono, monospace" />
          <Tooltip contentStyle={TOOLTIP_STYLE} />
          <Area type="monotone" dataKey="normal" name="Normal" stroke="#4E79FF" fill="url(#colorNormal)" strokeWidth={2} />
          <Area type="monotone" dataKey="suspicious" name="Suspicious" stroke="#E8B45B" fill="url(#colorSuspicious)" strokeWidth={2} />
          <Area type="monotone" dataKey="highRisk" name="High Risk" stroke="#F05C6C" fill="url(#colorHighRisk)" strokeWidth={2} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

interface ProtocolChartProps {
  data: Array<{ name: string; count: number; anomalies: number }>;
}

export function ProtocolChart({ data }: ProtocolChartProps) {
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase mb-4">
        Protocol Distribution
      </h3>
      <ResponsiveContainer width="100%" height={280}>
        <BarChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="#293851" />
          <XAxis dataKey="name" stroke="#A3ADC0" fontSize={11} fontFamily="JetBrains Mono, monospace" />
          <YAxis stroke="#A3ADC0" fontSize={11} fontFamily="JetBrains Mono, monospace" />
          <Tooltip contentStyle={TOOLTIP_STYLE} />
          <Legend wrapperStyle={{ fontFamily: "Inter, sans-serif", fontSize: 12 }} />
          <Bar dataKey="count" name="Total" fill="#4E79FF" radius={[4, 4, 0, 0]} opacity={0.88} />
          <Bar dataKey="anomalies" name="Anomalies" fill="#F05C6C" radius={[4, 4, 0, 0]} opacity={0.92} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
