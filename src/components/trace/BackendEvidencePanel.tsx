import * as React from "react";
import { Link, useSearchParams } from "react-router-dom";
import { FolderLock, FolderPlus, Trash2 } from "lucide-react";
import { useAuth } from "@/app/providers/authState";
import {
  createEvidence,
  deleteEvidence,
  fetchEvidence,
  fetchIncidents,
  type PersistedEvidenceItem,
  type PersistedIncident,
} from "@/services/api/operations";
import { EmptyState, PageContainer } from "@/components/foundation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export function BackendEvidencePanel() {
  const { hasPermission } = useAuth();
  const canWrite = hasPermission("evidence:write");
  const [searchParams] = useSearchParams();

  const [items, setItems] = React.useState<PersistedEvidenceItem[]>([]);
  const [incidents, setIncidents] = React.useState<PersistedIncident[]>([]);
  const [itemType, setItemType] = React.useState<"flow" | "detection">("detection");
  const [recordId, setRecordId] = React.useState("");
  const [incidentRef, setIncidentRef] = React.useState(searchParams.get("incidentId") ?? "");
  const [note, setNote] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);

  const loadData = React.useCallback(async () => {
    setError(null);
    try {
      const [evList, incList] = await Promise.all([fetchEvidence(), fetchIncidents()]);
      setItems(evList);
      setIncidents(incList);
      setIncidentRef((prev) => prev || incList[0]?.incident_id || "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load persisted evidence.");
    }
  }, []);

  React.useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recordId.trim()) {
      setError("Record ID (flow or detection/alert ID) is required.");
      return;
    }
    setError(null);
    try {
      await createEvidence({
        evidence_id: `EVD-${Date.now().toString(36).toUpperCase()}`,
        item_type: itemType,
        record_id: recordId.trim(),
        provenance: "postgresql_persisted",
        note: note.trim(),
        incident_ref: incidentRef || null,
      });
      setRecordId("");
      setNote("");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add evidence item.");
    }
  };

  const handleDelete = async (evidenceId: string) => {
    setError(null);
    try {
      await deleteEvidence(evidenceId);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to remove evidence.");
    }
  };

  return (
    <PageContainer>
      <section className="rounded-lg border border-border bg-card px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
              03 TRACE / Evidence Center
            </span>
            <Badge variant="success" className="font-mono text-[10px]">
              POSTGRESQL PERSISTED
            </Badge>
          </div>
          <h1 className="text-lg font-semibold tracking-tight text-foreground mt-1">
            Evidence Center
          </h1>
          <p className="text-xs text-muted-foreground">
            Persist flow and detection references linked directly to incident dossiers (not a tamper-proof WORM chain of custody).
          </p>
        </div>
      </section>

      {error && <div role="alert" className="rounded-lg border border-cs-red/40 bg-cs-red/10 px-4 py-2 text-xs text-cs-red font-mono">{error}</div>}

      {canWrite && (
        <form onSubmit={handleAdd} className="rounded-lg border border-border bg-card p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select value={itemType} onChange={(e) => setItemType(e.target.value as "flow" | "detection")} aria-label="Evidence item type" className="h-9 rounded-md border border-input bg-surface-sunken px-3 text-xs font-mono">
              <option value="detection">Detection / Alert</option>
              <option value="flow">Network Flow</option>
            </select>
            <Input value={recordId} onChange={(e) => setRecordId(e.target.value)} placeholder="Record ID (e.g. TEL-... or ALT-...)" className="h-9 text-xs font-mono bg-surface-sunken" />
            <select value={incidentRef} onChange={(e) => setIncidentRef(e.target.value)} aria-label="Link to incident" className="h-9 rounded-md border border-input bg-surface-sunken px-3 text-xs font-mono">
              <option value="">Standalone (no incident)</option>
              {incidents.map((i) => <option key={i.incident_id} value={i.incident_id}>{i.incident_id}</option>)}
            </select>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Investigation note..." className="flex-1 min-h-[44px] text-xs font-mono bg-surface-sunken resize-none" />
            <Button type="submit" size="sm" className="shrink-0">
              <FolderPlus className="h-3.5 w-3.5 mr-1.5" /> Add Evidence
            </Button>
          </div>
        </form>
      )}

      {items.length === 0 ? (
        <div className="rounded-lg border border-border bg-card p-6">
          <EmptyState icon={FolderLock} title="No persisted evidence items" description="Attach a flow or detection reference above." compact />
        </div>
      ) : (
        <div className="space-y-2.5">
          {items.map((item) => (
            <article key={item.evidence_id} className="rounded-lg border border-border bg-card p-4 flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1 text-xs font-mono">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-cs-electric font-semibold">{item.evidence_id}</span>
                  <Badge variant="outline" className="text-[10px]">{item.item_type.toUpperCase()}</Badge>
                  {item.incident_ref && (
                    <Link to={`/respond/incidents?id=${encodeURIComponent(item.incident_ref)}`} className="text-cs-electric hover:underline">
                      {item.incident_ref}
                    </Link>
                  )}
                </div>
                <p className="text-foreground">Record: {item.record_id}</p>
                {item.note && <p className="text-muted-foreground">{item.note}</p>}
              </div>
              {canWrite && (
                <Button variant="ghost" size="sm" onClick={() => handleDelete(item.evidence_id)} className="text-cs-red hover:bg-cs-crimson/15">
                  <Trash2 className="h-3.5 w-3.5 mr-1" /> Remove
                </Button>
              )}
            </article>
          ))}
        </div>
      )}
    </PageContainer>
  );
}
