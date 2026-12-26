import * as React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Check, Copy, Info, ShieldAlert } from "lucide-react";
import type { DetectionRecord, DetectionReviewStatus } from "@/types/detection";
import { SeverityBadge } from "@/components/foundation";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface SelectedAlertInspectorProps {
  detection: DetectionRecord | null;
  onUpdateReview: (detectionId: string, status: DetectionReviewStatus) => void;
}

type InspectorTab = "details" | "evidence" | "mitre" | "actions";

export function SelectedAlertInspector({
  detection,
  onUpdateReview,
}: SelectedAlertInspectorProps) {
  const [tab, setTab] = React.useState<InspectorTab>("details");
  const [copied, setCopied] = React.useState(false);

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard blocked
    }
  };

  if (!detection) {
    return (
      <aside
        aria-label="Selected Alert Inspector"
        className="rounded-xl border border-[#223656] bg-[#0B172C]/95 p-6 text-center flex flex-col items-center justify-center min-h-[300px]"
      >
        <ShieldAlert className="h-8 w-8 text-[#4E79FF]/70 mb-2" aria-hidden="true" />
        <p className="text-[15px] font-semibold text-[#EDF2FA]">Select a detection</p>
        <p className="text-[12px] text-[#A3ADC0] mt-1">Click any row in Recent Threat Detections to inspect evidence and actions.</p>
      </aside>
    );
  }

  return (
    <aside
      aria-label="Selected Alert Inspector"
      className="rounded-xl border border-[#4E79FF]/35 bg-[#0B172C]/95 p-5 flex flex-col gap-4"
    >
      {/* Header */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[14px] font-semibold text-[#EDF2FA] flex items-center gap-1.5">
            <ShieldAlert className="h-4 w-4 text-[#4E79FF]" aria-hidden="true" />
            Selected Alert
          </span>
          <SeverityBadge level={detection.severity} showIcon={false} />
        </div>
        <h3 className="text-[16px] font-bold text-[#EDF2FA] leading-snug">{detection.riskLabel}</h3>
        <p className="font-mono text-[11px] text-[#A3ADC0]">{detection.timestamp}</p>
      </div>

      {/* Tabs */}
      <div role="tablist" aria-label="Alert inspector tabs" className="grid grid-cols-4 rounded-lg bg-[#071122] p-1 border border-[#1A2D4A]">
        {(
          [
            { id: "details", label: "Details" },
            { id: "evidence", label: "Evidence" },
            { id: "mitre", label: "MITRE" },
            { id: "actions", label: "Actions" },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              "rounded-md py-1.5 text-[11px] font-medium transition-colors",
              tab === t.id ? "bg-[#1A44A8] text-[#EDF2FA]" : "text-[#9FB0CA] hover:text-[#EDF2FA]",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {tab === "details" && (
        <div className="space-y-3">
          <div className="divide-y divide-[#1A2D4A] text-[12px]">
            <div className="py-2 flex items-center justify-between gap-2">
              <span className="text-[#8FA0BC]">Detection ID</span>
              <span className="inline-flex items-center gap-1.5 font-mono text-[#EDF2FA]">
                {detection.detectionId}
                <button type="button" onClick={() => handleCopy(detection.detectionId)} aria-label="Copy detection ID">
                  {copied ? <Check className="h-3.5 w-3.5 text-[#55C6A1]" /> : <Copy className="h-3.5 w-3.5 text-[#8FA0BC]" />}
                </button>
              </span>
            </div>
            <div className="py-2 flex items-center justify-between gap-2">
              <span className="text-[#8FA0BC]">Source IP</span>
              <span className="font-mono text-[#7695FF]">{detection.sourceIP}</span>
            </div>
            <div className="py-2 flex items-center justify-between gap-2">
              <span className="text-[#8FA0BC]">Destination IP</span>
              <span className="font-mono text-[#EDF2FA]">{detection.destIP}</span>
            </div>
            <div className="py-2 flex items-center justify-between gap-2">
              <span className="text-[#8FA0BC]">Protocol</span>
              <span className="font-mono text-[#EDF2FA]">{detection.protocol} ({detection.port})</span>
            </div>
            <div className="py-2 flex items-center justify-between gap-2">
              <span className="text-[#8FA0BC]">Rules</span>
              <span className="font-mono text-[#CBD5E6] text-right truncate max-w-[170px]">
                {detection.triggeredRuleIds.length > 0 ? detection.triggeredRuleIds.join(", ") : "None"}
              </span>
            </div>
            <div className="py-2 flex items-center justify-between gap-2">
              <span className="text-[#8FA0BC]">Rule Score</span>
              <span className="font-mono font-semibold text-[#EDF2FA] tabular-nums">{detection.ruleScore.toFixed(2)}</span>
            </div>
          </div>

          <div className="rounded-lg bg-[#081326] border border-[#1A2D4A] p-3 text-[12px] text-[#B8C4D9]">
            <p className="font-semibold text-[#EDF2FA] flex items-center gap-1.5 mb-1">
              <Info className="h-3.5 w-3.5 text-[#5BC0EB]" aria-hidden="true" />
              Rule Explanation
            </p>
            <p>{detection.explanation}</p>
            <p className="text-[11px] text-[#8FA0BC] mt-1.5">
              Deterministic heuristic weight sum — not a trained ML confidence probability.
            </p>
          </div>
        </div>
      )}

      {tab === "evidence" && (
        <div className="space-y-2.5 text-[12px]">
          <div className="rounded-lg bg-[#081326] border border-[#1A2D4A] p-3 space-y-1">
            <div className="text-[#8FA0BC]">Provenance</div>
            <div className="font-medium text-[#EDF2FA]">{detection.sourceLabel}</div>
          </div>
          {detection.triggeredRules.length === 0 ? (
            <p className="text-[#A3ADC0] py-2">No baseline rules triggered for this record.</p>
          ) : (
            detection.triggeredRules.map((rule) => (
              <div key={rule.ruleId} className="rounded-lg bg-[#081326] border border-[#1A2D4A] p-3 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-semibold text-[#7695FF]">{rule.ruleId}</span>
                  <span className="font-mono text-[#E8B45B]">+{rule.weight.toFixed(2)}</span>
                </div>
                <p className="text-[#CBD5E6]">{rule.reason}</p>
              </div>
            ))
          )}
        </div>
      )}

      {tab === "mitre" && (
        <div className="rounded-lg border border-[#E8B45B]/35 bg-[#E8B45B]/10 p-3.5 text-[12px] text-[#E8B45B] space-y-1.5">
          <p className="font-semibold">No verified ATT&CK mapping</p>
          <p className="text-[#CBD5E6]">
            Rule-based baseline findings do not assert unverified MITRE ATT&CK technique IDs. Review supporting evidence before manual classification.
          </p>
        </div>
      )}

      {tab === "actions" && (
        <div className="space-y-3">
          <label className="block space-y-1 text-[12px]">
            <span className="text-[#8FA0BC]">Analyst Review Status (Session-Only)</span>
            <select
              value={detection.reviewStatus}
              onChange={(e) => onUpdateReview(detection.detectionId, e.target.value as DetectionReviewStatus)}
              className="w-full h-9 rounded-lg border border-[#283E62] bg-[#071122] px-3 text-[#EDF2FA]"
            >
              {(["New", "Reviewing", "Confirmed Indicator", "False Positive"] as const).map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </label>
          <Button asChild variant="outline" className="w-full">
            <Link to="/detect/anomalies">Open Anomaly Queue →</Link>
          </Button>
        </div>
      )}

      {/* Primary Action Buttons */}
      <div className="mt-auto space-y-2 pt-2 border-t border-[#1A2D4A]">
        <Button
          asChild
          className="w-full bg-gradient-to-r from-[#1A4FD6] to-[#2563EB] hover:from-[#2159E6] hover:to-[#3B82F6] text-[#EDF2FA] font-semibold"
        >
          <Link to={`/trace/ip-investigation?ip=${encodeURIComponent(detection.sourceIP)}`}>
            Investigate in TRACE <ArrowRight className="h-4 w-4 ml-1.5" aria-hidden="true" />
          </Link>
        </Button>
        <Button asChild variant="outline" className="w-full border-[#283E62] bg-[#0F203B] text-[#EDF2FA]">
          <Link to="/respond/incidents">View Incident Cases</Link>
        </Button>
      </div>
    </aside>
  );
}
