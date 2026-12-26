import * as React from "react";
import { RotateCcw, ShieldCheck } from "lucide-react";
import { isValidIPv4 } from "@/services/network";
import type { DetectionRecord } from "@/types/detection";
import type { NetworkDirection, NetworkFlowEvent } from "@/types/network";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { SeverityBadge } from "@/components/foundation";

const PROTOCOLS = ["TCP", "UDP", "HTTPS", "HTTP", "DNS", "SSH", "ICMP", "FTP"];

interface ManualAnalysisFormProps {
  onAnalyze: (flow: NetworkFlowEvent) => DetectionRecord;
}

interface FormState {
  sourceIP: string;
  destIP: string;
  protocol: string;
  port: string;
  packetSize: string;
  duration: string;
  bytesIn: string;
  bytesOut: string;
  direction: NetworkDirection;
}

const INITIAL_STATE: FormState = {
  sourceIP: "",
  destIP: "",
  protocol: "TCP",
  port: "",
  packetSize: "",
  duration: "",
  bytesIn: "",
  bytesOut: "",
  direction: "inbound",
};

export function ManualAnalysisForm({ onAnalyze }: ManualAnalysisFormProps) {
  const [form, setForm] = React.useState<FormState>(INITIAL_STATE);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [result, setResult] = React.useState<DetectionRecord | null>(null);

  const setField = (key: keyof FormState, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};

    if (!form.sourceIP.trim()) nextErrors.sourceIP = "Source IP is required.";
    else if (!isValidIPv4(form.sourceIP)) nextErrors.sourceIP = "Enter a valid IPv4 address (e.g., 192.168.1.10).";

    if (!form.destIP.trim()) nextErrors.destIP = "Destination IP is required.";
    else if (!isValidIPv4(form.destIP)) nextErrors.destIP = "Enter a valid IPv4 address (e.g., 10.0.0.5).";

    if (!PROTOCOLS.includes(form.protocol)) nextErrors.protocol = "Select a valid protocol.";

    const portNum = Number(form.port);
    if (form.port.trim() === "" || !Number.isInteger(portNum) || portNum < 1 || portNum > 65535) {
      nextErrors.port = "Port must be an integer between 1 and 65535.";
    }

    const pktNum = form.packetSize.trim() === "" ? undefined : Number(form.packetSize);
    if (pktNum !== undefined && (!Number.isFinite(pktNum) || pktNum < 0)) {
      nextErrors.packetSize = "Packet size must be a non-negative number.";
    }

    const durNum = Number(form.duration);
    if (form.duration.trim() === "" || !Number.isFinite(durNum) || durNum < 0) {
      nextErrors.duration = "Duration must be a non-negative number.";
    }

    const bInNum = Number(form.bytesIn);
    if (form.bytesIn.trim() === "" || !Number.isFinite(bInNum) || bInNum < 0) {
      nextErrors.bytesIn = "Bytes In must be a non-negative number.";
    }

    const bOutNum = Number(form.bytesOut);
    if (form.bytesOut.trim() === "" || !Number.isFinite(bOutNum) || bOutNum < 0) {
      nextErrors.bytesOut = "Bytes Out must be a non-negative number.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setResult(null);
      return;
    }

    const now = new Date();
    const flow: NetworkFlowEvent = {
      id: `man-${now.getTime()}`,
      timestamp: now.toISOString().replace("T", " ").slice(0, 19) + " UTC",
      epochMs: now.getTime(),
      sourceIP: form.sourceIP.trim(),
      destIP: form.destIP.trim(),
      destPort: portNum,
      protocol: form.protocol,
      packetSize: pktNum,
      durationSec: durNum,
      bytesIn: bInNum,
      bytesOut: bOutNum,
      direction: form.direction,
      severity: "normal",
      detectorType: "Rule-based",
      dataSource: "imported_csv",
      sourceLabel: "Manual Entry (Local Session)",
    };

    const detection = onAnalyze(flow);
    setResult(detection);
  };

  const handleClear = () => {
    setForm(INITIAL_STATE);
    setErrors({});
    setResult(null);
  };

  return (
    <section aria-label="Manual Network Analysis" className="rounded-lg border border-border bg-card p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground">
              Manual Network Analysis
            </h2>
            <Badge variant="info" className="font-mono text-[10px]">
              RULE-BASED BASELINE
            </Badge>
          </div>
          <p className="font-mono text-[11px] text-muted-foreground mt-0.5">
            Validated screening using deterministic rules — no random noise, not a trained ML prediction.
          </p>
        </div>
        <Button type="button" variant="ghost" size="sm" onClick={handleClear} className="text-xs text-muted-foreground">
          <RotateCcw className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" />
          Clear Form
        </Button>
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="space-y-1">
            <label htmlFor="man-src-ip" className="font-mono text-[10px] uppercase text-muted-foreground">
              Source IP *
            </label>
            <Input
              id="man-src-ip"
              value={form.sourceIP}
              onChange={(e) => setField("sourceIP", e.target.value)}
              placeholder="203.0.113.42"
              className="h-9 text-xs font-mono bg-surface-sunken"
            />
            {errors.sourceIP && <p className="text-[11px] text-cs-red">{errors.sourceIP}</p>}
          </div>

          <div className="space-y-1">
            <label htmlFor="man-dst-ip" className="font-mono text-[10px] uppercase text-muted-foreground">
              Destination IP *
            </label>
            <Input
              id="man-dst-ip"
              value={form.destIP}
              onChange={(e) => setField("destIP", e.target.value)}
              placeholder="10.0.0.5"
              className="h-9 text-xs font-mono bg-surface-sunken"
            />
            {errors.destIP && <p className="text-[11px] text-cs-red">{errors.destIP}</p>}
          </div>

          <div className="space-y-1">
            <label htmlFor="man-protocol" className="font-mono text-[10px] uppercase text-muted-foreground">
              Protocol *
            </label>
            <select
              id="man-protocol"
              value={form.protocol}
              onChange={(e) => setField("protocol", e.target.value)}
              className="w-full h-9 rounded-md border border-input bg-surface-sunken px-3 text-xs font-mono text-foreground"
            >
              {PROTOCOLS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            {errors.protocol && <p className="text-[11px] text-cs-red">{errors.protocol}</p>}
          </div>

          <div className="space-y-1">
            <label htmlFor="man-port" className="font-mono text-[10px] uppercase text-muted-foreground">
              Destination Port *
            </label>
            <Input
              id="man-port"
              type="number"
              value={form.port}
              onChange={(e) => setField("port", e.target.value)}
              placeholder="443"
              className="h-9 text-xs font-mono bg-surface-sunken"
            />
            {errors.port && <p className="text-[11px] text-cs-red">{errors.port}</p>}
          </div>

          <div className="space-y-1">
            <label htmlFor="man-pkt" className="font-mono text-[10px] uppercase text-muted-foreground">
              Packet Size (B, optional)
            </label>
            <Input
              id="man-pkt"
              type="number"
              value={form.packetSize}
              onChange={(e) => setField("packetSize", e.target.value)}
              placeholder="1200"
              className="h-9 text-xs font-mono bg-surface-sunken"
            />
            {errors.packetSize && <p className="text-[11px] text-cs-red">{errors.packetSize}</p>}
          </div>

          <div className="space-y-1">
            <label htmlFor="man-dur" className="font-mono text-[10px] uppercase text-muted-foreground">
              Duration (s) *
            </label>
            <Input
              id="man-dur"
              type="number"
              step="any"
              value={form.duration}
              onChange={(e) => setField("duration", e.target.value)}
              placeholder="1.5"
              className="h-9 text-xs font-mono bg-surface-sunken"
            />
            {errors.duration && <p className="text-[11px] text-cs-red">{errors.duration}</p>}
          </div>

          <div className="space-y-1">
            <label htmlFor="man-bin" className="font-mono text-[10px] uppercase text-muted-foreground">
              Bytes In *
            </label>
            <Input
              id="man-bin"
              type="number"
              value={form.bytesIn}
              onChange={(e) => setField("bytesIn", e.target.value)}
              placeholder="1000"
              className="h-9 text-xs font-mono bg-surface-sunken"
            />
            {errors.bytesIn && <p className="text-[11px] text-cs-red">{errors.bytesIn}</p>}
          </div>

          <div className="space-y-1">
            <label htmlFor="man-bout" className="font-mono text-[10px] uppercase text-muted-foreground">
              Bytes Out *
            </label>
            <Input
              id="man-bout"
              type="number"
              value={form.bytesOut}
              onChange={(e) => setField("bytesOut", e.target.value)}
              placeholder="500"
              className="h-9 text-xs font-mono bg-surface-sunken"
            />
            {errors.bytesOut && <p className="text-[11px] text-cs-red">{errors.bytesOut}</p>}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <label htmlFor="man-dir" className="font-mono text-[10px] uppercase text-muted-foreground">
              Direction:
            </label>
            <select
              id="man-dir"
              value={form.direction}
              onChange={(e) => setField("direction", e.target.value as NetworkDirection)}
              className="h-8 rounded-md border border-input bg-surface-sunken px-2.5 text-xs font-mono text-foreground"
            >
              <option value="inbound">Inbound</option>
              <option value="outbound">Outbound</option>
              <option value="internal">Internal</option>
            </select>
          </div>

          <Button type="submit" size="sm" variant="default">
            <ShieldCheck className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" />
            Run Rule-Based Screening
          </Button>
        </div>
      </form>

      {result && (
        <div
          role="region"
          aria-label="Manual Screening Result"
          className="rounded-md border border-cs-blue/40 bg-surface-sunken p-4 space-y-2 text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-foreground">{result.riskLabel}</span>
              <SeverityBadge level={result.severity} />
              <span className="font-mono text-[11px] text-muted-foreground">
                Rule Score: <strong className="text-foreground telemetry-num">{result.ruleScore.toFixed(2)}</strong>
              </span>
            </div>
            <span className="font-mono text-[10px] text-cs-electric">{result.detectionMethod}</span>
          </div>
          <p className="text-muted-foreground">{result.explanation}</p>
        </div>
      )}
    </section>
  );
}
