import * as React from "react";
import { Link } from "react-router-dom";
import { AlertCircle, CheckCircle2, Cpu, Play } from "lucide-react";
import { useAuth } from "@/app/providers/authState";
import { ApiClientError } from "@/services/api";
import {
  activateMlModel,
  fetchMlDatasetReadiness,
  fetchMlModels,
  trainIsolationForestModel,
  type DatasetReadiness,
  type MLModelVersion,
} from "@/services/api/ml";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function BackendMlPanel() {
  const { isAuthenticated, csrfToken, hasPermission } = useAuth();
  const canRead = isAuthenticated && hasPermission("ml:read");
  const canTrain = isAuthenticated && hasPermission("ml:train");
  const canActivate = isAuthenticated && hasPermission("ml:model:activate");

  const [readiness, setReadiness] = React.useState<DatasetReadiness | null>(null);
  const [models, setModels] = React.useState<MLModelVersion[]>([]);
  const [nEstimators, setNEstimators] = React.useState("100");
  const [contamination, setContamination] = React.useState("0.1");
  const [busy, setBusy] = React.useState(false);
  const [message, setMessage] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    if (!canRead) return;
    try {
      const [r, m] = await Promise.all([fetchMlDatasetReadiness(), fetchMlModels()]);
      setReadiness(r);
      setModels(m);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load ML engine status.");
    }
  }, [canRead]);

  React.useEffect(() => {
    load();
  }, [load]);

  const handleTrain = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setBusy(true);
    try {
      const model = await trainIsolationForestModel(
        {
          n_estimators: Number(nEstimators) || 100,
          contamination: Number(contamination) || 0.1,
          max_features: 1.0,
          random_state: 42,
        },
        csrfToken,
      );
      setMessage(`Trained ${model.model_id} (${model.version}) with sklearn IsolationForest.`);
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Training request failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleActivate = async (modelId: string) => {
    setError(null);
    setMessage(null);
    setBusy(true);
    try {
      const m = await activateMlModel(modelId, csrfToken);
      setMessage(`Activated ${m.model_id} (${m.version}) for inference.`);
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Activation failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-label="Backend Scikit-Learn ML Engine" className="rounded-lg border border-border bg-card p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Cpu className="h-4 w-4 text-cs-electric" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-foreground">
              Backend ML Engine — Scikit-Learn Isolation Forest (Phase 12)
            </h2>
            {canRead ? (
              <Badge variant="success" className="font-mono text-[10px]">
                ML ENGINE CONNECTED
              </Badge>
            ) : (
              <Badge variant="warning" className="font-mono text-[10px]">
                SIGN IN REQUIRED
              </Badge>
            )}
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            Trains real scikit-learn Isolation Forest pipelines on PostgreSQL network flows. Supervised models remain disabled until verified ground-truth labels exist.
          </p>
        </div>
      </div>

      {!canRead && (
        <p className="text-xs text-muted-foreground">
          <Link to="/login" className="text-cs-electric hover:underline">Sign in</Link> to inspect PostgreSQL dataset readiness, train Isolation Forest models, and view registered model versions.
        </p>
      )}

      {message && (
        <div role="status" className="rounded-md border border-cs-mint/40 bg-cs-mint/10 px-3 py-2 text-xs text-cs-mint flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{message}</span>
        </div>
      )}
      {error && (
        <div role="alert" className="rounded-md border border-cs-red/40 bg-cs-red/10 px-3 py-2 text-xs text-cs-red flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {canRead && readiness && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 rounded-md border border-border bg-surface-sunken p-4 space-y-2 text-xs font-mono">
            <p className="text-[10px] uppercase text-muted-foreground">PostgreSQL Dataset Readiness</p>
            <div className="flex justify-between"><span>Persisted Flows</span><strong>{readiness.flow_count}</strong></div>
            <div className="flex justify-between"><span>Min Required</span><strong>{readiness.min_training_samples}</strong></div>
            <div className="flex justify-between"><span>Feature Schema</span><strong>{readiness.feature_schema_version}</strong></div>
            <div className="flex justify-between"><span>Labels</span><span className="text-cs-amber">{readiness.label_status}</span></div>

            {canTrain && (
              <form onSubmit={handleTrain} className="pt-3 border-t border-border space-y-2.5">
                <p className="text-[10px] uppercase text-foreground">Train Isolation Forest</p>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="ml-est" className="text-[10px] text-muted-foreground">n_estimators</label>
                    <Input id="ml-est" value={nEstimators} onChange={(e) => setNEstimators(e.target.value)} className="h-8 text-xs" />
                  </div>
                  <div>
                    <label htmlFor="ml-cont" className="text-[10px] text-muted-foreground">contamination</label>
                    <Input id="ml-cont" value={contamination} onChange={(e) => setContamination(e.target.value)} className="h-8 text-xs" />
                  </div>
                </div>
                <Button type="submit" size="sm" disabled={busy || !readiness.isolation_forest_ready} className="w-full h-8 text-xs">
                  <Play className="h-3 w-3 mr-1" aria-hidden="true" />
                  {busy ? "Training..." : "Train Model"}
                </Button>
              </form>
            )}
          </div>

          <div className="lg:col-span-7 rounded-md border border-border bg-surface-sunken p-4 space-y-2">
            <p className="font-mono text-[10px] uppercase text-muted-foreground">
              Registered Model Versions ({models.length})
            </p>
            {models.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No trained model artifacts registered yet. Ingest network flows in WATCH and click Train Model.
              </p>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {models.map((m) => (
                  <div key={m.model_id} className="rounded border border-border bg-card p-3 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-cs-electric font-semibold">{m.model_id}</span>
                        <span>{m.version}</span>
                        {m.is_active && <Badge variant="success" className="text-[9px]">ACTIVE</Badge>}
                      </div>
                      <p className="text-[10px] text-muted-foreground mt-0.5">
                        flows={String(m.evaluation.evaluated_flows ?? "—")} · anomalous={String(m.evaluation.anomalous_predictions ?? "—")} · sha256={m.artifact_checksum.slice(0, 12)}…
                      </p>
                    </div>
                    {canActivate && !m.is_active && (
                      <Button size="sm" variant="outline" className="h-7 text-[11px]" disabled={busy} onClick={() => handleActivate(m.model_id)}>
                        Activate
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
