import { Link } from "react-router-dom";
import { Radio } from "lucide-react";
import { useTelemetry } from "@/app/providers/telemetryState";
import { Badge } from "@/components/ui/badge";

interface LiveTelemetryFeedPanelProps {
  mode: "watch" | "detect";
}

export function LiveTelemetryFeedPanel({ mode }: LiveTelemetryFeedPanelProps) {
  const { sourceState, connectedSensors, events, lastEventAt } = useTelemetry();

  const visibleEvents =
    mode === "detect"
      ? events.filter(
          (e) =>
            e.category === "detection.rule" ||
            e.category === "ml.prediction" ||
            e.category === "telemetry.warning",
        )
      : events.filter((e) => e.category === "network.flow" || e.category === "network.event");

  return (
    <section
      aria-label={mode === "detect" ? "Live Rule and ML Telemetry Detections" : "Live Sensor Telemetry Stream"}
      className="rounded-lg border border-border bg-card p-4 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Radio className="h-4 w-4 text-cs-electric" aria-hidden="true" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground">
            {mode === "detect" ? "Live Detection & ML Output (WebSocket)" : "Live Sensor Telemetry (WebSocket)"}
          </h2>
          <Badge variant={sourceState === "TELEMETRY RECEIVED" ? "success" : "warning"} className="font-mono text-[10px]">
            {sourceState}
          </Badge>
        </div>
        <span className="font-mono text-[10px] text-muted-foreground">
          Sensors: {connectedSensors.length}
          {lastEventAt ? ` · Last event: ${lastEventAt}` : ""}
        </span>
      </div>

      {visibleEvents.length === 0 ? (
        <p className="text-xs text-muted-foreground font-mono">
          {mode === "detect"
            ? "ML MODEL NOT AVAILABLE — No live rule findings or ML prediction events received yet. Demo/rule-based detections above remain clearly separated."
            : "NO SOURCE CONNECTED — Waiting for an authenticated Zeek, Suricata, or collector sensor on WS /api/v1/telemetry/sensors/ws. Demo stream above is unaffected."}
        </p>
      ) : (
        <div className="overflow-x-auto rounded border border-border max-h-60">
          <table className="w-full text-xs font-mono">
            <thead className="bg-surface-sunken border-b border-border text-left sticky top-0">
              <tr>
                {["Event ID", "Sensor", "Category", "Detail", "Provenance"].map((h) => (
                  <th key={h} scope="col" className="px-2.5 py-2 text-[10px] uppercase text-muted-foreground whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {visibleEvents.map((ev) => {
                const srcIp = typeof ev.payload.source_ip === "string" ? ev.payload.source_ip : null;
                const label = typeof ev.payload.prediction_label === "string" ? ev.payload.prediction_label : null;
                const flowId = typeof ev.payload.flow_id === "string" ? ev.payload.flow_id : null;
                const status = typeof ev.payload.status === "string" ? ev.payload.status : null;
                const ruleIds = Array.isArray(ev.payload.triggered_rule_ids)
                  ? ev.payload.triggered_rule_ids.map(String)
                  : [];
                return (
                  <tr key={ev.event_id} className="hover:bg-surface-elevated/50">
                    <td className="px-2.5 py-1.5 text-cs-electric whitespace-nowrap">{ev.event_id}</td>
                    <td className="px-2.5 py-1.5 whitespace-nowrap">{ev.sensor_id}</td>
                    <td className="px-2.5 py-1.5 whitespace-nowrap">
                      {ev.category === "detection.rule"
                        ? "detection.rule (RULE-BASED)"
                        : ev.category === "ml.prediction"
                          ? "ml.prediction (ML)"
                          : ev.category}
                    </td>
                    <td className="px-2.5 py-1.5 whitespace-nowrap">
                      {ev.category === "detection.rule" ? (
                        srcIp ? (
                          <Link
                            to={`/trace/ip-investigation?ip=${encodeURIComponent(srcIp)}`}
                            className="text-cs-electric hover:underline"
                          >
                            {ruleIds.length > 0 ? ruleIds.join(", ") : status ?? "EVALUATED"} — {srcIp}
                            {flowId ? ` (${flowId})` : ""}
                          </Link>
                        ) : (
                          <span>{ruleIds.length > 0 ? ruleIds.join(", ") : status ?? "EVALUATED"}</span>
                        )
                      ) : srcIp ? (
                        <Link
                          to={`/trace/ip-investigation?ip=${encodeURIComponent(srcIp)}`}
                          className="text-cs-electric hover:underline"
                        >
                          {srcIp}
                          {flowId ? ` (${flowId})` : ""}
                        </Link>
                      ) : label ? (
                        <span>
                          {label}
                          {flowId ? ` (${flowId})` : ""}
                        </span>
                      ) : (
                        <span>—</span>
                      )}
                    </td>
                    <td className="px-2.5 py-1.5 text-muted-foreground whitespace-nowrap">{ev.provenance}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
