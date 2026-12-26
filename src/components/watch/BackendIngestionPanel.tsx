import * as React from "react";
import { Link } from "react-router-dom";
import { AlertCircle, CheckCircle2, Database, Upload } from "lucide-react";
import { useAuth } from "@/app/providers/authState";
import { ApiClientError } from "@/services/api";
import { evaluateIngestionBatch } from "@/services/api/operations";
import {
  fetchIngestionBatches,
  fetchPersistedFlows,
  uploadIngestionFile,
  type IngestionBatch,
  type PersistedNetworkFlow,
} from "@/services/api/ingestion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export function BackendIngestionPanel() {
  const { isAuthenticated, csrfToken, hasPermission } = useAuth();
  const canRead = isAuthenticated && hasPermission("ingestion:read");
  const canSubmit = isAuthenticated && hasPermission("ingestion:submit");
  const canEvaluate = isAuthenticated && hasPermission("alerts:triage");

  const [batches, setBatches] = React.useState<IngestionBatch[]>([]);
  const [flows, setFlows] = React.useState<PersistedNetworkFlow[]>([]);
  const [selectedBatchId, setSelectedBatchId] = React.useState<string>("");
  const [uploading, setUploading] = React.useState(false);
  const [evaluating, setEvaluating] = React.useState(false);
  const [message, setMessage] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const fileRef = React.useRef<HTMLInputElement | null>(null);

  const loadData = React.useCallback(async () => {
    if (!canRead) return;
    try {
      const [bRes, fRes] = await Promise.all([
        fetchIngestionBatches(20, 0),
        fetchPersistedFlows({ batchId: selectedBatchId || undefined, limit: 25, offset: 0 }),
      ]);
      setBatches(bRes.items);
      setFlows(fRes.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load persisted ingestion records.");
    }
  }, [canRead, selectedBatchId]);

  React.useEffect(() => {
    loadData();
  }, [loadData]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setMessage(null);
    setUploading(true);
    try {
      const batch = await uploadIngestionFile(file, csrfToken);
      setMessage(
        `Batch ${batch.batch_id} (${batch.file_format}): ${batch.accepted_records} accepted, ${batch.rejected_records} rejected, ${batch.skipped_records} skipped.`,
      );
      setSelectedBatchId(batch.batch_id);
      await loadData();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError("Failed to upload file.");
      }
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const handleEvaluateBatch = async () => {
    if (!selectedBatchId) return;
    setError(null);
    setMessage(null);
    setEvaluating(true);
    try {
      const res = await evaluateIngestionBatch(selectedBatchId);
      setMessage(
        `Evaluated ${res.batch_id}: ${res.alerts_created} alert(s) created, ${res.alerts_updated} correlated, ${res.duplicates_suppressed} duplicate(s) suppressed (${res.ml_status}).`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to evaluate batch.");
    } finally {
      setEvaluating(false);
    }
  };

  return (
    <section aria-label="Backend Persistent Ingestion" className="rounded-lg border border-border bg-card p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Database className="h-4 w-4 text-cs-electric" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-foreground">
              Backend Network-Data Ingestion (PostgreSQL)
            </h2>
            {canRead ? (
              <Badge variant="success" className="font-mono text-[10px]">
                BACKEND PERSISTED
              </Badge>
            ) : (
              <Badge variant="warning" className="font-mono text-[10px]">
                SIGN IN REQUIRED
              </Badge>
            )}
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            Upload offline CSV, Zeek TSV/JSON (conn/dns/ssl), Suricata EVE JSON, or PCAP/PCAPNG metadata captures. Payloads are never stored.
          </p>
        </div>

        {canSubmit && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {canEvaluate && selectedBatchId && (
              <Button size="sm" variant="outline" disabled={evaluating} onClick={handleEvaluateBatch}>
                {evaluating ? "Evaluating..." : "Evaluate Batch → Alerts"}
              </Button>
            )}
            <input
              ref={fileRef}
              type="file"
              accept=".csv,.json,.log,.pcap,.pcapng"
              onChange={handleUpload}
              className="hidden"
              aria-label="Upload offline network data file"
            />
            <Button size="sm" disabled={uploading} onClick={() => fileRef.current?.click()}>
              <Upload className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" />
              {uploading ? "Ingesting..." : "Upload to PostgreSQL"}
            </Button>
          </div>
        )}
      </div>

      {!canRead && (
        <p className="text-xs text-muted-foreground">
          <Link to="/login" className="text-cs-electric hover:underline">Sign in</Link> with an authorized operator account to upload or inspect PostgreSQL-persisted ingestion batches.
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

      {canRead && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-1">
          <div className="lg:col-span-5 space-y-2">
            <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              Ingestion Batch History ({batches.length})
            </p>
            {batches.length === 0 ? (
              <p className="text-xs text-muted-foreground border border-dashed border-border rounded-md p-3">
                No backend ingestion batches recorded yet.
              </p>
            ) : (
              <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                <button
                  type="button"
                  onClick={() => setSelectedBatchId("")}
                  className={`w-full text-left rounded border px-3 py-2 text-xs font-mono ${selectedBatchId === "" ? "border-cs-blue/50 bg-cs-blue/10" : "border-border bg-surface-sunken hover:bg-surface-elevated"}`}
                >
                  All Batches
                </button>
                {batches.map((b) => (
                  <button
                    key={b.batch_id}
                    type="button"
                    onClick={() => setSelectedBatchId(b.batch_id)}
                    className={`w-full text-left rounded border px-3 py-2 text-xs font-mono ${selectedBatchId === b.batch_id ? "border-cs-blue/50 bg-cs-blue/10" : "border-border bg-surface-sunken hover:bg-surface-elevated"}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-cs-electric truncate">{b.batch_id}</span>
                      <span className="text-[10px] text-muted-foreground uppercase">{b.file_format}</span>
                    </div>
                    <div className="text-[10px] text-muted-foreground mt-0.5 truncate">
                      {b.filename} · {b.status} · {b.accepted_records} ok / {b.rejected_records} rej
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-7 space-y-2">
            <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              Persisted Flows (Showing {flows.length})
            </p>
            {flows.length === 0 ? (
              <p className="text-xs text-muted-foreground border border-dashed border-border rounded-md p-3">
                No persisted flows match the selected batch.
              </p>
            ) : (
              <div className="overflow-x-auto rounded border border-border max-h-60">
                <table className="w-full text-xs font-mono">
                  <thead className="bg-surface-sunken border-b border-border text-left sticky top-0">
                    <tr>
                      {["Flow", "Source → Dest", "Proto", "Provenance"].map((h) => (
                        <th key={h} scope="col" className="px-2.5 py-2 text-[10px] uppercase text-muted-foreground whitespace-nowrap">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {flows.map((f) => (
                      <tr key={f.flow_id} className="hover:bg-surface-elevated/50">
                        <td className="px-2.5 py-1.5 text-cs-electric whitespace-nowrap">{f.flow_id}</td>
                        <td className="px-2.5 py-1.5 whitespace-nowrap">
                          <Link to={`/trace/ip-investigation?ip=${encodeURIComponent(f.source_ip)}`} className="hover:underline">
                            {f.source_ip}
                          </Link>
                          {" → "}
                          {f.dest_ip}
                        </td>
                        <td className="px-2.5 py-1.5 whitespace-nowrap">{f.protocol}</td>
                        <td className="px-2.5 py-1.5 text-muted-foreground whitespace-nowrap">{f.provenance}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
