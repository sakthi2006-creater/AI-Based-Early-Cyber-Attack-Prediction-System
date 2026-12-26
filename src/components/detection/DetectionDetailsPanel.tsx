import * as React from "react";
import { Link } from "react-router-dom";
import { AlertCircle, ArrowRight, ShieldCheck } from "lucide-react";
import type { DetectionRecord, DetectionReviewStatus } from "@/types/detection";
import { EmptyState, SeverityBadge } from "@/components/foundation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

const REVIEW_STATUSES: DetectionReviewStatus[] = [
  "New",
  "Reviewing",
  "Confirmed Indicator",
  "False Positive",
];

interface DetectionDetailsPanelProps {
  detection: DetectionRecord | null;
  onUpdateReview?: (id: string, status: DetectionReviewStatus, notes: string) => void;
}

export function DetectionDetailsPanel({ detection, onUpdateReview }: DetectionDetailsPanelProps) {
  const [notes, setNotes] = React.useState(detection?.analystNotes ?? "");

  React.useEffect(() => {
    setNotes(detection?.analystNotes ?? "");
  }, [detection?.detectionId, detection?.analystNotes]);

  if (!detection) {
    return (
      <aside aria-label="Detection Explanation" className="rounded-lg border border-border bg-card p-5 flex items-center justify-center min-h-[260px]">
        <EmptyState
          icon={ShieldCheck}
          title="Select a detection record"
          description="Choose any record to inspect triggered rules, input features, missing evidence, and false-positive notes."
          compact
        />
      </aside>
    );
  }

  return (
    <aside aria-label="Detection Explanation" className="rounded-lg border border-border bg-card p-4 space-y-4">
      <div className="flex items-start justify-between gap-2 border-b border-border pb-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              {detection.detectionId}
            </span>
            <Badge variant="info" className="font-mono text-[10px]">
              {detection.detectionMethod}
            </Badge>
          </div>
          <h3 className="text-sm font-semibold text-foreground mt-1">{detection.riskLabel}</h3>
          <p className="font-mono text-[11px] text-muted-foreground mt-0.5">
            <span className="text-cs-electric">{detection.sourceIP}</span> → {detection.destIP} ({detection.protocol}:{detection.port})
          </p>
        </div>
        <SeverityBadge level={detection.severity} />
      </div>

      {/* Analyzed Features */}
      <div className="rounded-md border border-border bg-surface-sunken p-3 grid grid-cols-2 sm:grid-cols-3 gap-2.5 font-mono text-xs">
        <div>
          <p className="text-[10px] text-muted-foreground uppercase">Rule Score</p>
          <p className="font-semibold text-foreground telemetry-num">{detection.ruleScore.toFixed(2)}</p>
        </div>
        <div>
          <p className="text-[10px] text-muted-foreground uppercase">Duration</p>
          <p className="text-foreground telemetry-num">{detection.features.durationSec} s</p>
        </div>
        <div>
          <p className="text-[10px] text-muted-foreground uppercase">Egress Ratio</p>
          <p className="text-foreground telemetry-num">{detection.features.outboundRatio}x</p>
        </div>
        <div>
          <p className="text-[10px] text-muted-foreground uppercase">Bytes In</p>
          <p className="text-cs-electric telemetry-num">{detection.features.bytesIn.toLocaleString()}</p>
        </div>
        <div>
          <p className="text-[10px] text-muted-foreground uppercase">Bytes Out</p>
          <p className="text-cs-mint telemetry-num">{detection.features.bytesOut.toLocaleString()}</p>
        </div>
        <div>
          <p className="text-[10px] text-muted-foreground uppercase">Packet Size</p>
          <p className="text-foreground telemetry-num">
            {detection.features.packetSize !== undefined ? `${detection.features.packetSize} B` : "N/A"}
          </p>
        </div>
      </div>

      <p className="text-[11px] font-mono text-muted-foreground">
        Note: Rule score is a deterministic heuristic weight sum, <strong className="text-foreground">not</strong> a trained ML probability or confidence.
      </p>

      {/* Triggered Rules */}
      <div className="space-y-2">
        <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
          Triggered Rules ({detection.triggeredRules.length})
        </p>
        {detection.triggeredRules.length === 0 ? (
          <p className="text-xs text-muted-foreground">No baseline threshold rules triggered.</p>
        ) : (
          <div className="space-y-2">
            {detection.triggeredRules.map((rule) => (
              <div key={rule.ruleId} className="rounded-md border border-border bg-surface-sunken p-3 space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-semibold text-cs-electric">
                    {rule.ruleId} • {rule.title}
                  </span>
                  <span className="font-mono text-[10px] text-muted-foreground">+{rule.weight.toFixed(2)}</span>
                </div>
                <p className="text-foreground">{rule.reason}</p>
                <p className="text-[11px] text-muted-foreground">
                  <strong className="text-cs-amber">False-positive note:</strong> {rule.falsePositiveNote}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  <strong className="text-cs-mint">Investigation step:</strong> {rule.investigationStep}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Missing Evidence */}
      <div className="rounded-md border border-cs-amber/30 bg-cs-amber/10 p-3 space-y-1">
        <p className="font-mono text-[10px] uppercase tracking-wider text-cs-amber flex items-center gap-1.5">
          <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
          Missing Evidence / Limitations
        </p>
        <ul className="list-disc pl-4 text-[11px] text-foreground/90 space-y-0.5">
          {detection.missingEvidence.map((m, i) => (
            <li key={i}>{m}</li>
          ))}
        </ul>
      </div>

      {/* Analyst Triage Controls (Session-Only) */}
      {onUpdateReview && (
        <div className="border-t border-border pt-3 space-y-2.5">
          <div className="flex items-center justify-between">
            <label htmlFor="analyst-review-status" className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              Analyst Decision (Session-Only)
            </label>
            <span className="font-mono text-[10px] text-cs-amber">Not persisted</span>
          </div>
          <select
            id="analyst-review-status"
            value={detection.reviewStatus}
            onChange={(e) => onUpdateReview(detection.detectionId, e.target.value as DetectionReviewStatus, notes)}
            className="w-full h-9 rounded-md border border-input bg-surface-sunken px-3 text-xs font-mono text-foreground"
          >
            {REVIEW_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <Textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Add local session investigation notes..."
            aria-label="Investigation notes"
            className="min-h-[68px] text-xs font-mono bg-surface-sunken resize-none"
          />
          <Button
            size="sm"
            variant="outline"
            className="w-full"
            onClick={() => onUpdateReview(detection.detectionId, detection.reviewStatus, notes)}
          >
            Save Session Note
          </Button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 pt-1">
        <Button asChild size="sm" variant="default">
          <Link to={`/trace/ip-investigation?ip=${encodeURIComponent(detection.sourceIP)}`}>
            Investigate IP
            <ArrowRight className="h-3.5 w-3.5 ml-1" aria-hidden="true" />
          </Link>
        </Button>
        <Button asChild size="sm" variant="outline">
          <Link to="/respond/incidents">Open Cases</Link>
        </Button>
      </div>
    </aside>
  );
}
