import { Link } from "react-router-dom";
import { ArrowRight, Gauge, Lock } from "lucide-react";
import { SocPageFrame } from "@/components/foundation/SocPageFrame";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const PLANNED_METRICS = [
  "Accuracy",
  "Precision",
  "Recall",
  "F1 Score",
  "False-Positive Rate",
  "ROC-AUC",
  "PR-AUC",
  "Confusion Matrix",
];

export default function ModelPerformancePage() {
  return (
    <SocPageFrame>
      <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] uppercase tracking-wider text-cs-electric">
              05 INSIGHTS / Model Performance
            </span>
            <Badge variant="warning" className="font-mono text-[10px]">
              NO TRAINED MODEL AVAILABLE
            </Badge>
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground mt-1">
            Model Performance &amp; Evaluation
          </h1>
          <p className="text-xs text-muted-foreground">
            Displays genuine ML evaluation metrics only after reproducible scikit-learn training completes in Phase 12.
          </p>
        </div>

        <Badge variant="outline" className="font-mono text-[10px] border-cs-amber/40 text-cs-amber shrink-0">
          MODEL EVALUATION NOT CONNECTED
        </Badge>
      </section>

      <div className="rounded-xl border border-dashed border-[#E8B45B]/45 bg-[#0B1728]/90 p-6 sm:p-8 space-y-5">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#E8B45B]/40 bg-[#E8B45B]/10 text-cs-amber shrink-0">
            <Lock className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-base font-semibold text-foreground">
              NO TRAINED MODEL AVAILABLE
            </h2>
            <p className="text-xs text-muted-foreground max-w-2xl">
              Repository inspection confirmed zero serialized model artifacts, training scripts, or completed evaluation runs exist yet. The active <strong className="text-foreground">RULE-BASED BASELINE</strong> detector in DETECT is a deterministic heuristic screener — it is <strong className="text-foreground">not</strong> a trained machine learning model and cannot produce statistical accuracy metrics.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono">
          {PLANNED_METRICS.map((m) => (
            <div key={m} className="rounded-lg border border-[#1C314D] bg-[#081321] px-3 py-3">
              <p className="text-[10px] uppercase text-muted-foreground">{m}</p>
              <p className="text-base font-semibold text-muted-foreground/60 mt-1">—</p>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#1C314D] pt-4">
          <span className="font-mono text-[11px] text-muted-foreground flex items-center gap-1.5">
            <Gauge className="h-3.5 w-3.5 text-cs-electric" aria-hidden="true" />
            Planned integration: FastAPI + scikit-learn evaluation pipeline (Phase 12)
          </span>
          <Button asChild size="sm" variant="default">
            <Link to="/detect/ml-lab">
              Open ML Laboratory <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
            </Link>
          </Button>
        </div>
      </div>
    </SocPageFrame>
  );
}
