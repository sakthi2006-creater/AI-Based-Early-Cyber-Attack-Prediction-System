import * as React from "react";
import { AlertTriangle, Cpu, Database, FlaskConical, Lock, Upload } from "lucide-react";
import { MAX_CSV_FILE_BYTES, splitCsvLine, validateCsvFileMeta } from "@/services/network";
import type { MlDatasetColumn, MlDatasetSummary } from "@/types/detection";
import { EmptyState } from "@/components/foundation";
import { SocPageFrame } from "@/components/foundation/SocPageFrame";
import { Badge } from "@/components/ui/badge";
import { BackendMlPanel } from "@/components/detect/BackendMlPanel";
import { Button } from "@/components/ui/button";

const PLANNED_MODELS = [
  {
    id: "isolation-forest",
    name: "Isolation Forest",
    type: "Unsupervised Anomaly Detection",
    status: "Not Connected — Phase 12",
    description: "Planned scikit-learn Isolation Forest trained on validated network flow features with feature-based reason codes.",
  },
  {
    id: "random-forest",
    name: "Random Forest",
    type: "Supervised Classification",
    status: "Not Connected — Phase 12",
    description: "Planned ensemble classifier evaluated with stratified splits, class balancing, and leakage prevention.",
  },
  {
    id: "gradient-boosting",
    name: "Gradient Boosting",
    type: "Supervised Classification",
    status: "Not Connected — Phase 12",
    description: "Planned boosted tree benchmark compared against Random Forest via F1, precision/recall, and PR-AUC.",
  },
];

const EVALUATION_METRICS = [
  "Precision",
  "Recall",
  "F1-Score",
  "Accuracy",
  "Confusion Matrix",
  "ROC-AUC",
  "PR-AUC",
];

function inspectDatasetCsv(rawText: string, fileName: string, fileSizeBytes: number): MlDatasetSummary {
  const lines = rawText
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .filter((l) => l.trim().length > 0);

  if (lines.length === 0) {
    return {
      fileName,
      fileSizeBytes,
      rowCount: 0,
      columnCount: 0,
      columns: [],
      uploadedAt: new Date().toISOString().replace("T", " ").slice(0, 19) + " UTC",
    };
  }

  const headers = splitCsvLine(lines[0]);
  const rows = lines.slice(1).map((l) => splitCsvLine(l));

  const columns: MlDatasetColumn[] = headers.map((name, idx) => {
    let missingCount = 0;
    let numCount = 0;
    let strCount = 0;
    const samples: string[] = [];

    for (const row of rows) {
      const val = (row[idx] ?? "").trim();
      if (!val) {
        missingCount += 1;
        continue;
      }
      if (samples.length < 2 && !samples.includes(val)) samples.push(val);
      if (Number.isFinite(Number(val))) numCount += 1;
      else strCount += 1;
    }

    const inferredType: MlDatasetColumn["inferredType"] =
      numCount > 0 && strCount === 0 ? "numeric" : strCount > 0 && numCount === 0 ? "string" : "mixed";

    return { name, inferredType, missingCount, sampleValues: samples };
  });

  return {
    fileName,
    fileSizeBytes,
    rowCount: rows.length,
    columnCount: headers.length,
    columns,
    uploadedAt: new Date().toISOString().replace("T", " ").slice(0, 19) + " UTC",
  };
}

export default function MlLaboratoryPage() {
  const [dataset, setDataset] = React.useState<MlDatasetSummary | null>(null);
  const [uploadError, setUploadError] = React.useState<string | null>(null);
  const [selectedModel, setSelectedModel] = React.useState(PLANNED_MODELS[0].id);
  const [selectedFeatures, setSelectedFeatures] = React.useState<string[]>([]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const err = validateCsvFileMeta(file.name, file.size);
    if (err) {
      setUploadError(err);
      setDataset(null);
      return;
    }
    setUploadError(null);
    const reader = new FileReader();
    reader.onload = (ev) => {
      const content = String(ev.target?.result ?? "");
      const summary = inspectDatasetCsv(content, file.name, file.size);
      if (summary.columnCount === 0) {
        setUploadError("Uploaded file contains no readable CSV headers.");
        setDataset(null);
        return;
      }
      setDataset(summary);
      setSelectedFeatures(summary.columns.filter((c) => c.inferredType === "numeric").map((c) => c.name));
    };
    reader.readAsText(file);
  };

  const toggleFeature = (name: string) => {
    setSelectedFeatures((prev) => (prev.includes(name) ? prev.filter((f) => f !== name) : [...prev, name]));
  };

  return (
    <SocPageFrame>
      {/* Header */}
      <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] uppercase tracking-wider text-cs-electric">
              02 DETECT / ML Laboratory
            </span>
            <Badge variant="warning" className="font-mono text-[10px]">
              TRAINING NOT CONNECTED — PHASE 12
            </Badge>
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground mt-1">
            ML Laboratory Foundation
          </h1>
          <p className="text-xs text-muted-foreground">
            Dataset schema inspection and training configuration workspace. No fake training jobs or fabricated accuracy metrics are displayed.
          </p>
        </div>

        <div className="flex items-center gap-2 font-mono text-xs text-cs-amber shrink-0 rounded-lg border border-[#E8B45B]/30 bg-[#E8B45B]/10 px-3 py-2">
          <Lock className="h-4 w-4" aria-hidden="true" />
          <span>Backend ML Pipeline Pending</span>
        </div>
      </section>

      {/* Model Registry Cards */}
      <section aria-label="Model Registry Strip" className="rounded-xl border border-[#1C314D] bg-[#0B1728]/90 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground flex items-center gap-2">
            <Cpu className="h-4 w-4 text-cs-electric" aria-hidden="true" />
            Model Registry &amp; Active Engine
          </h2>
          <Badge variant="outline" className="font-mono text-[10px] border-[#2E4F7D] text-cs-electric">
            MODEL OPERATIONS
          </Badge>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {PLANNED_MODELS.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setSelectedModel(m.id)}
              className={`text-left rounded-xl border p-4 transition-all ${
                selectedModel === m.id
                  ? "border-[#4E79FF]/70 bg-[#132540] shadow-[0_0_24px_rgba(78,121,255,0.12)]"
                  : "border-[#1C314D] bg-[#081321] hover:border-[#2E4F7D]"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-foreground">{m.name}</span>
                <span className="font-mono text-[10px] rounded-full border border-[#E8B45B]/40 bg-[#E8B45B]/10 px-2 py-0.5 text-cs-amber">
                  {m.status}
                </span>
              </div>
              <p className="font-mono text-[10px] text-cs-electric mt-1">{m.type}</p>
              <p className="text-[11px] text-muted-foreground mt-1.5">{m.description}</p>
            </button>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Dataset Workspace */}
        <section aria-label="Dataset Workspace" className="xl:col-span-7 rounded-xl border border-[#1C314D] bg-[#0B1728]/90 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground flex items-center gap-2">
              <Database className="h-4 w-4 text-cs-electric" aria-hidden="true" />
              Dataset Schema &amp; Missing-Value Inspection
            </h2>
            <span className="font-mono text-[10px] text-muted-foreground">
              Max {MAX_CSV_FILE_BYTES / (1024 * 1024)} MB (.csv)
            </span>
          </div>

          <label className="block cursor-pointer">
            <div className="flex items-center justify-center gap-2 h-11 rounded-lg border border-dashed border-[#2E4F7D] bg-[#081321] text-xs font-mono text-muted-foreground hover:border-[#4E79FF] hover:text-cs-electric transition-colors">
              <Upload className="h-4 w-4" aria-hidden="true" />
              Upload CSV dataset for local schema inspection
            </div>
            <input type="file" accept=".csv,.txt" className="hidden" onChange={handleFileUpload} aria-label="Upload ML dataset CSV" />
          </label>

          {uploadError && (
            <div role="alert" className="rounded-md border border-cs-red/40 bg-cs-crimson/15 p-3 text-xs text-cs-red flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{uploadError}</span>
            </div>
          )}

          {!dataset ? (
            <EmptyState
              icon={FlaskConical}
              title="No dataset loaded"
              description="Upload a CSV dataset to inspect column names, inferred types, missing values, and selectable features locally."
              compact
            />
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-4 rounded-md border border-[#1C314D] bg-[#081321] px-3 py-2 font-mono text-xs">
                <span className="text-foreground font-semibold">{dataset.fileName}</span>
                <span className="text-muted-foreground">Rows: <strong className="text-foreground telemetry-num">{dataset.rowCount}</strong></span>
                <span className="text-muted-foreground">Columns: <strong className="text-foreground telemetry-num">{dataset.columnCount}</strong></span>
                <span className="text-muted-foreground">Selected Features: <strong className="text-cs-electric telemetry-num">{selectedFeatures.length}</strong></span>
              </div>

              <div className="overflow-x-auto rounded-md border border-[#1C314D]">
                <table className="w-full text-xs">
                  <thead className="bg-[#081321] border-b border-[#1C314D] text-left">
                    <tr>
                      {["Feature", "Column", "Type", "Missing", "Samples"].map((h) => (
                        <th key={h} scope="col" className="px-3 py-2 font-mono text-[10px] uppercase text-muted-foreground">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1C314D]/60 font-mono">
                    {dataset.columns.map((col) => (
                      <tr key={col.name}>
                        <td className="px-3 py-2">
                          <input
                            type="checkbox"
                            checked={selectedFeatures.includes(col.name)}
                            onChange={() => toggleFeature(col.name)}
                            aria-label={`Select feature ${col.name}`}
                          />
                        </td>
                        <td className="px-3 py-2 text-foreground">{col.name}</td>
                        <td className="px-3 py-2 text-cs-electric">{col.inferredType}</td>
                        <td className="px-3 py-2 telemetry-num">
                          <span className={col.missingCount > 0 ? "text-cs-amber" : "text-cs-mint"}>
                            {col.missingCount}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-muted-foreground truncate max-w-[180px]">
                          {col.sampleValues.join(", ") || "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>

        {/* Dataset & Model Readiness */}
        <section aria-label="Model Configuration" className="xl:col-span-5 space-y-4">
          <div className="rounded-xl border border-[#1C314D] bg-[#0B1728]/90 p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground">
                Training Readiness Control
              </h2>
              <Badge variant="outline" className="font-mono text-[10px] border-[#E8B45B]/40 text-cs-amber">
                HONEST STATUS
              </Badge>
            </div>
            <div className="space-y-2 text-xs font-mono">
              <div className="flex items-center justify-between border-b border-[#1C314D]/60 pb-2">
                <span className="text-muted-foreground">Selected Engine ID</span>
                <span className="text-foreground">{selectedModel}</span>
              </div>
              <div className="flex items-center justify-between border-b border-[#1C314D]/60 pb-2">
                <span className="text-muted-foreground">Labeled Dataset</span>
                <span className="text-cs-amber">{dataset ? `${dataset.rowCount} local rows` : "Insufficient data"}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Supervised Metrics</span>
                <span className="text-cs-amber">Unavailable</span>
              </div>
            </div>
            <Button size="sm" variant="outline" disabled className="w-full font-mono text-xs border-[#1C314D]">
              <Lock className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" />
              Start Training (Connects in Phase 12)
            </Button>
          </div>

          <div aria-label="Model Evaluation" className="rounded-xl border border-[#1C314D] bg-[#0B1728]/90 p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground">
                Evaluation Metrics
              </h2>
              <Badge variant="outline" className="font-mono text-[10px]">
                NOT YET TRAINED
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              Metrics remain unavailable until an actual scikit-learn evaluation run completes in Phase 12.
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 font-mono">
              {EVALUATION_METRICS.map((metric) => (
                <div key={metric} className="rounded-lg border border-[#1C314D] bg-[#081321] px-3 py-2">
                  <p className="text-[10px] text-muted-foreground uppercase">{metric}</p>
                  <p className="text-sm font-semibold text-muted-foreground/70 mt-0.5">—</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      <BackendMlPanel />
    </SocPageFrame>
  );
}
