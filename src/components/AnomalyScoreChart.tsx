import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

interface AnomalyScoreChartProps {
  data: Array<{ time: string; score: number }>;
}

export function AnomalyScoreChart({ data }: AnomalyScoreChartProps) {
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
          Anomaly Score Timeline
        </h3>
        <div className="flex items-center gap-3 text-xs font-mono text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-cs-mint" aria-hidden="true" />
            Normal
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-cs-amber" aria-hidden="true" />
            Suspicious
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-cs-red" aria-hidden="true" />
            High Risk
          </span>
        </div>
      </div>
      <ResponsiveContainer width="100%" height={200}>
        <LineChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="#293851" />
          <XAxis dataKey="time" stroke="#A3ADC0" fontSize={10} fontFamily="JetBrains Mono, monospace" minTickGap={24} />
          <YAxis domain={[0, 1]} stroke="#A3ADC0" fontSize={10} fontFamily="JetBrains Mono, monospace" />
          <Tooltip
            contentStyle={{
              backgroundColor: "#141F33",
              border: "1px solid #293851",
              borderRadius: "8px",
              fontFamily: "Inter, sans-serif",
              fontSize: "12px",
              color: "#EDF2FA",
            }}
          />
          <Line
            type="monotone"
            dataKey={() => 0.65}
            stroke="#F05C6C"
            strokeDasharray="5 5"
            strokeWidth={1}
            dot={false}
            name="High Risk Threshold"
          />
          <Line
            type="monotone"
            dataKey={() => 0.35}
            stroke="#E8B45B"
            strokeDasharray="5 5"
            strokeWidth={1}
            dot={false}
            name="Suspicious Threshold"
          />
          <Line
            type="monotone"
            dataKey="score"
            name="Score"
            stroke="#4E79FF"
            strokeWidth={2}
            dot={{ r: 2.5, fill: "#4E79FF" }}
            activeDot={{ r: 4.5, fill: "#7695FF", stroke: "#0B1220", strokeWidth: 1.5 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
