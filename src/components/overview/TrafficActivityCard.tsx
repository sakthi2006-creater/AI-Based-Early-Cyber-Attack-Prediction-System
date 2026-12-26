import { BarChart3 } from "lucide-react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { TrafficBucket } from "@/types/overview";

interface TrafficActivityCardProps {
  traffic: TrafficBucket[];
}

export function TrafficActivityCard({ traffic }: TrafficActivityCardProps) {
  const chartData = traffic.map((t) => ({
    time: t.time,
    volume: Math.round(t.inboundMB + t.outboundMB),
  }));

  return (
    <section
      aria-label="Traffic Activity"
      className="rounded-xl border border-[#223452] bg-[#0C1628]/95 p-5 flex flex-col h-full"
    >
      <div className="flex items-center gap-2 mb-3">
        <BarChart3 className="h-4.5 w-4.5 text-[#4E79FF]" aria-hidden="true" />
        <h2 className="text-[17px] font-semibold tracking-tight text-[#EDF2FA]">
          Traffic Activity{" "}
          <span className="text-[13px] font-normal text-[#A3ADC0]">(Last 24 Hours)</span>
        </h2>
      </div>

      <div className="h-[195px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
            <defs>
              <linearGradient id="refTrafficGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#4E79FF" stopOpacity={0.42} />
                <stop offset="95%" stopColor="#4E79FF" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#1E304C" vertical={false} />
            <XAxis dataKey="time" stroke="#8FA0BC" fontSize={11} tickLine={false} axisLine={{ stroke: "#1E304C" }} />
            <YAxis stroke="#8FA0BC" fontSize={11} tickLine={false} axisLine={false} />
            <Tooltip
              contentStyle={{
                backgroundColor: "#0D1A30",
                border: "1px solid #2D456E",
                borderRadius: "8px",
                color: "#EDF2FA",
                fontSize: "12px",
              }}
              formatter={(v: number) => [`${v} MB`, "Traffic volume"]}
            />
            <Area
              type="monotone"
              dataKey="volume"
              stroke="#4E79FF"
              strokeWidth={2.4}
              fill="url(#refTrafficGrad)"
              activeDot={{ r: 5, fill: "#EDF2FA", stroke: "#4E79FF", strokeWidth: 2 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
