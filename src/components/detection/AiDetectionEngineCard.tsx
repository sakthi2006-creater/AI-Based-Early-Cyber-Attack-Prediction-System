import { Cpu, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";

interface AiDetectionEngineCardProps {
  backendHealth: string;
  totalAnalysed: number;
  flaggedCount: number;
  telemetryState: string;
}

/**
 * Futuristic geometric detection-engine visual paired with honest engine metadata.
 * Never fabricates engine health percentages or claims an active trained model without evidence.
 */
export function AiDetectionEngineCard({
  backendHealth,
  totalAnalysed,
  flaggedCount,
  telemetryState,
}: AiDetectionEngineCardProps) {
  const apiHealthy = backendHealth === "healthy";
  const isLive = telemetryState === "TELEMETRY RECEIVED";

  return (
    <section
      aria-label="AI Detection Engine"
      className="rounded-xl border border-[#223656] bg-[#0B172C]/95 p-5 grid grid-cols-1 md:grid-cols-12 gap-5 items-center h-full overflow-hidden"
    >
      {/* Left: Animated Geometric Core Visual (no purple AI cliché, reduced-motion safe) */}
      <div className="md:col-span-5 relative flex items-center justify-center rounded-xl bg-[#071122] border border-[#1A2D4A] min-h-[200px] overflow-hidden">
        <svg viewBox="0 0 240 200" className="w-full max-w-[240px] h-[200px]" aria-hidden="true">
          <defs>
            <radialGradient id="ai-core-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#4E79FF" stopOpacity="0.48" />
              <stop offset="65%" stopColor="#1B3A82" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#071122" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="120" cy="100" r="88" fill="url(#ai-core-glow)" />

          {/* Scanning Wave Ring */}
          <circle cx="120" cy="100" r="56" fill="none" stroke="#5BC0EB" strokeWidth="1.2" strokeOpacity="0.55" strokeDasharray="5 7">
            <animateTransform attributeName="transform" type="rotate" from="0 120 100" to="360 120 100" dur="28s" repeatCount="indefinite" />
          </circle>
          <circle cx="120" cy="100" r="74" fill="none" stroke="#4E79FF" strokeWidth="1.1" strokeOpacity="0.4" strokeDasharray="3 9">
            <animateTransform attributeName="transform" type="rotate" from="360 120 100" to="0 120 100" dur="36s" repeatCount="indefinite" />
          </circle>

          {/* Tilted signal ellipse */}
          <g transform="rotate(-18 120 100)">
            <ellipse cx="120" cy="100" rx="84" ry="26" fill="none" stroke="#7695FF" strokeWidth="1.4" strokeOpacity="0.5" />
            <circle r="3" fill="#5BC0EB">
              <animateMotion dur="5.5s" repeatCount="indefinite" path="M 36 100 A 84 26 0 1 1 204 100 A 84 26 0 1 1 36 100" />
            </circle>
          </g>

          {/* Geometric Neural Core Hexagon */}
          <polygon
            points="120,58 156,79 156,121 120,142 84,121 84,79"
            fill="#0F2552"
            stroke="#5BC0EB"
            strokeWidth="2"
          />
          <polygon
            points="120,70 145,85 145,115 120,130 95,115 95,85"
            fill="#14326E"
            stroke="#4E79FF"
            strokeWidth="1.3"
            opacity="0.85"
          />
          {/* Node vertices */}
          {[[120, 58], [156, 79], [156, 121], [120, 142], [84, 121], [84, 79]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="3.5" fill="#7EC8FF" />
          ))}
          <text x="120" y="106" textAnchor="middle" className="text-[20px] font-bold fill-[#EDF2FA] tracking-widest">
            AI
          </text>
        </svg>
      </div>

      {/* Right: Honest Engine Specifications */}
      <div className="md:col-span-7 space-y-4 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Cpu className="h-5 w-5 text-[#5BC0EB] shrink-0" aria-hidden="true" />
            <h2 className="text-[18px] font-semibold tracking-tight text-[#EDF2FA] truncate">
              Detection Engine
            </h2>
          </div>
          <span className="rounded-full border border-[#55C6A1]/45 bg-[#55C6A1]/12 px-2.5 py-0.5 text-[11px] font-semibold text-[#55C6A1]">
            Baseline Active
          </span>
        </div>

        <div className="divide-y divide-[#1A2D4A] text-[13px]">
          <div className="py-2 flex items-center justify-between gap-3">
            <span className="text-[#8FA0BC]">Primary Engine</span>
            <span className="font-medium text-[#EDF2FA] text-right">Rule-Based Baseline (RB-PORT..RB-SSH)</span>
          </div>
          <div className="py-2 flex items-center justify-between gap-3">
            <span className="text-[#8FA0BC]">ML Inference</span>
            <span className={cn("font-medium text-right", apiHealthy ? "text-[#5BC0EB]" : "text-[#E8B45B]")}>
              {apiHealthy ? "Isolation Forest available (backend)" : "Backend offline"}
            </span>
          </div>
          <div className="py-2 flex items-center justify-between gap-3">
            <span className="text-[#8FA0BC]">Suricata Alerts</span>
            <span className="text-[#A3ADC0] text-right">{isLive ? "Live sensor feed" : "No sensor connected"}</span>
          </div>
          <div className="py-2 flex items-center justify-between gap-3">
            <span className="text-[#8FA0BC]">Detection Mode</span>
            <span className="text-[#EDF2FA] font-medium text-right">Deterministic Rules (Demo Session)</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <div className="rounded-lg bg-[#081326] border border-[#1A2D4A] px-3 py-2 flex items-center gap-2 text-[12px]">
            <ShieldCheck className="h-4 w-4 text-[#55C6A1]" aria-hidden="true" />
            <span className="text-[#A3ADC0]">Analysed:</span>
            <strong className="text-[#EDF2FA] telemetry-num">{totalAnalysed}</strong>
          </div>
          <div className="rounded-lg bg-[#081326] border border-[#1A2D4A] px-3 py-2 flex items-center gap-2 text-[12px]">
            <span className="h-2 w-2 rounded-full bg-[#E8B45B]" aria-hidden="true" />
            <span className="text-[#A3ADC0]">Rule-flagged:</span>
            <strong className="text-[#E8B45B] telemetry-num">{flaggedCount}</strong>
          </div>
        </div>
      </div>
    </section>
  );
}
