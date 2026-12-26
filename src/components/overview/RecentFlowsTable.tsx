import { Link } from "react-router-dom";
import { Layers } from "lucide-react";
import type { NetworkFlowEvent } from "@/types/network";
import { cn } from "@/lib/utils";

interface RecentFlowsTableProps {
  flows: NetworkFlowEvent[];
}

export function RecentFlowsTable({ flows }: RecentFlowsTableProps) {
  const rows = flows.slice(0, 5);

  return (
    <section
      aria-label="Recent Network Flows"
      className="rounded-xl border border-[#223452] bg-[#0C1628]/95 p-5 flex flex-col h-full overflow-hidden"
    >
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 min-w-0">
          <Layers className="h-4.5 w-4.5 text-[#7695FF] shrink-0" aria-hidden="true" />
          <h2 className="text-[17px] font-semibold tracking-tight text-[#EDF2FA] truncate">
            Recent Network Flows
          </h2>
        </div>
        <Link to="/trace/explorer" className="text-[12px] font-semibold text-[#7695FF] hover:underline shrink-0">
          View All →
        </Link>
      </div>

      <div className="overflow-x-auto flex-1">
        <table className="w-full text-[13px]">
          <thead>
            <tr className="border-b border-[#1D2F4C] text-left text-[11px] font-semibold uppercase tracking-wider text-[#8FA0BC]">
              <th scope="col" className="pb-2.5 pr-3">Time</th>
              <th scope="col" className="pb-2.5 pr-3">Source</th>
              <th scope="col" className="pb-2.5 pr-3">Destination</th>
              <th scope="col" className="pb-2.5 pr-3">Protocol</th>
              <th scope="col" className="pb-2.5 text-right">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#17263F]">
            {rows.map((flow) => {
              const statusLabel =
                flow.severity === "critical" || flow.severity === "high"
                  ? "Critical"
                  : flow.severity === "medium"
                    ? "Warning"
                    : "Allowed";
              return (
                <tr key={flow.id} className="hover:bg-[#12223C]/70 transition-colors">
                  <td className="py-2.5 pr-3 font-mono text-[12px] text-[#CBD5E6] whitespace-nowrap tabular-nums">
                    {flow.timestamp.slice(11, 19) || flow.timestamp}
                  </td>
                  <td className="py-2.5 pr-3 font-mono text-[12px] text-[#EDF2FA] whitespace-nowrap">
                    {flow.sourceIP}
                  </td>
                  <td className="py-2.5 pr-3 font-mono text-[12px] text-[#CBD5E6] whitespace-nowrap">
                    {flow.destIP}
                  </td>
                  <td className="py-2.5 pr-3 font-mono text-[12px] text-[#A3ADC0] whitespace-nowrap">
                    {flow.protocol}/{flow.destPort}
                  </td>
                  <td className="py-2.5 text-right whitespace-nowrap">
                    <span
                      className={cn(
                        "inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                        statusLabel === "Critical"
                          ? "bg-[#F05C6C]/20 text-[#FF8C98]"
                          : statusLabel === "Warning"
                            ? "bg-[#E8B45B]/20 text-[#F2C97D]"
                            : "bg-[#55C6A1]/18 text-[#55C6A1]",
                      )}
                    >
                      {statusLabel}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
