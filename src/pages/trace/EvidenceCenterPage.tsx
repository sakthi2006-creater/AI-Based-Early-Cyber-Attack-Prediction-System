import * as React from "react";
import { Link } from "react-router-dom";
import { AlertCircle, Download, FolderLock, FolderPlus, Trash2 } from "lucide-react";
import { useNetworkSession } from "@/app/providers/networkSessionState";
import { useOptionalAuth } from "@/app/providers/authState";
import { BackendEvidencePanel } from "@/components/trace/BackendEvidencePanel";
import { SeverityBadge } from "@/components/foundation";
import { SocPageFrame } from "@/components/foundation/SocPageFrame";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

export default function EvidenceCenterPage() {
  const { isAuthenticated } = useOptionalAuth();
  if (isAuthenticated) {
    return <BackendEvidencePanel />;
  }
  return <DemoEvidenceCenterPage />;
}

function DemoEvidenceCenterPage() {
  const { flows, detections, evidenceItems, addEvidence, updateEvidenceNote, removeEvidence } = useNetworkSession();
  const [selectedCandidate, setSelectedCandidate] = React.useState("");

  const candidates = React.useMemo(() => {
    const detItems = detections
      .filter((d) => d.ruleScore > 0)
      .slice(0, 12)
      .map((d) => ({ key: `detection:${d.detectionId}`, label: `[Detection] ${d.detectionId} — ${d.sourceIP} (${d.riskLabel})` }));
    const flowItems = flows
      .slice(0, 12)
      .map((f) => ({ key: `flow:${f.id}`, label: `[Flow] ${f.id} — ${f.sourceIP} → ${f.destIP} (${f.protocol}:${f.destPort})` }));
    return [...detItems, ...flowItems];
  }, [flows, detections]);

  const handleQuickAdd = () => {
    if (!selectedCandidate) return;
    const [type, id] = selectedCandidate.split(":");
    if (type === "detection") {
      const d = detections.find((x) => x.detectionId === id);
      if (!d) return;
      addEvidence({
        itemType: "detection",
        recordId: d.detectionId,
        title: d.riskLabel,
        timestamp: d.timestamp,
        sourceIP: d.sourceIP,
        destIP: d.destIP,
        protocol: d.protocol,
        port: d.port,
        severity: d.severity,
        provenance: d.dataOrigin,
        sourceLabel: d.sourceLabel,
        note: "",
      });
    } else {
      const f = flows.find((x) => x.id === id);
      if (!f) return;
      addEvidence({
        itemType: "flow",
        recordId: f.id,
        title: `${f.protocol}:${f.destPort} flow`,
        timestamp: f.timestamp,
        sourceIP: f.sourceIP,
        destIP: f.destIP,
        protocol: f.protocol,
        port: f.destPort,
        severity: f.severity,
        provenance: f.dataSource === "imported_csv" ? (f.sourceLabel.startsWith("Manual") ? "manual_entry" : "imported_csv") : "demo_fixture",
        sourceLabel: f.sourceLabel,
        note: "",
      });
    }
    setSelectedCandidate("");
  };

  const downloadFile = (content: string, fileName: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleExportJson = () => {
    downloadFile(
      JSON.stringify({ sessionOnly: true, exportedAt: new Date().toISOString(), items: evidenceItems }, null, 2),
      "cybershield-evidence-session.json",
      "application/json",
    );
  };

  const handleExportCsv = () => {
    const header = "evidence_id,item_type,record_id,timestamp,source_ip,dest_ip,protocol,port,severity,provenance,note";
    const rows = evidenceItems.map((e) =>
      [
        e.evidenceId,
        e.itemType,
        e.recordId,
        `"${e.timestamp}"`,
        e.sourceIP,
        e.destIP,
        e.protocol,
        e.port,
        e.severity,
        e.provenance,
        `"${e.note.replace(/"/g, '""')}"`,
      ].join(","),
    );
    downloadFile([header, ...rows].join("\n"), "cybershield-evidence-session.csv", "text/csv;charset=utf-8;");
  };

  return (
    <SocPageFrame>
      <section className="pb-4 border-b border-[#1C314D] flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] uppercase tracking-wider text-cs-electric">
              03 TRACE / Evidence Center
            </span>
            <Badge variant="warning" className="text-[10px] font-mono">
              SESSION-ONLY COLLECTION
            </Badge>
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground">Evidence Center</h1>
          <p className="text-xs text-muted-foreground max-w-2xl">
            Assemble relevant flows and detections with investigation notes for export during your current browser session.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button variant="outline" size="sm" onClick={handleExportJson} disabled={evidenceItems.length === 0} className="border-[#2E4F7D] bg-[#0B1728]">
            <Download className="h-3.5 w-3.5 mr-1.5" /> Export JSON
          </Button>
          <Button variant="outline" size="sm" onClick={handleExportCsv} disabled={evidenceItems.length === 0} className="border-[#2E4F7D] bg-[#0B1728]">
            <Download className="h-3.5 w-3.5 mr-1.5" /> Export CSV
          </Button>
        </div>
      </section>

      {/* Honest Limitation Notice */}
      <div className="rounded-lg border border-cs-amber/35 bg-cs-amber/10 px-4 py-2.5 text-xs text-cs-amber flex items-start gap-2">
        <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
        <span>
          <strong>Session-only frontend collection:</strong> items are NOT permanently stored, tamper-proof, hashed for integrity, or protected by an immutable chain of custody. Refreshing the browser clears this collection until backend persistence is implemented.
        </span>
      </div>

      {/* Add Evidence Bar */}
      <section className="rounded-xl border border-[#1C314D] bg-[#0B1728]/90 p-3.5 flex flex-col sm:flex-row gap-3">
        <select
          value={selectedCandidate}
          onChange={(e) => setSelectedCandidate(e.target.value)}
          aria-label="Select flow or detection to collect"
          className="flex-1 h-9 rounded-md border border-input bg-surface-sunken px-3 text-xs font-mono text-foreground"
        >
          <option value="">Select a flow or detection record to add...</option>
          {candidates.map((c) => (
            <option key={c.key} value={c.key}>
              {c.label}
            </option>
          ))}
        </select>
        <Button size="sm" onClick={handleQuickAdd} disabled={!selectedCandidate} className="h-9 shrink-0">
          <FolderPlus className="h-3.5 w-3.5 mr-1.5" /> Collect Item
        </Button>
      </section>

      {/* Collected Evidence List */}
      {evidenceItems.length === 0 ? (
        <section className="rounded-xl border border-[#1C314D] bg-[#0B1728]/90 p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-cs-blue/12 text-cs-electric shrink-0">
              <FolderLock className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <h2 className="type-section-title">Start building your investigation dossier</h2>
              <p className="text-[14px] text-muted-foreground mt-0.5">
                No evidence items collected yet. Pick a record above or collect directly from these forensic workspaces:
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 region-divider pt-5">
            <Link to="/trace/explorer" className="group surface-sunken hover:bg-surface-elevated/70 p-4 transition-colors space-y-1">
              <div className="text-[14px] font-semibold text-foreground group-hover:text-cs-electric transition-colors">
                Traffic Explorer →
              </div>
              <p className="text-[13px] text-muted-foreground">
                Browse {flows.length} session flow records and flag suspicious tuples as evidence.
              </p>
            </Link>
            <Link to="/detect/anomalies" className="group surface-sunken hover:bg-surface-elevated/70 p-4 transition-colors space-y-1">
              <div className="text-[14px] font-semibold text-foreground group-hover:text-cs-electric transition-colors">
                Anomaly Queue →
              </div>
              <p className="text-[13px] text-muted-foreground">
                Review {detections.filter((d) => d.ruleScore > 0).length} rule-flagged detections and attach supporting items.
              </p>
            </Link>
            <Link to="/trace/timeline" className="group surface-sunken hover:bg-surface-elevated/70 p-4 transition-colors space-y-1">
              <div className="text-[14px] font-semibold text-foreground group-hover:text-cs-electric transition-colors">
                Attack Timeline →
              </div>
              <p className="text-[13px] text-muted-foreground">
                Pin chronological events with notes directly from the forensic timeline ribbon.
              </p>
            </Link>
          </div>
        </section>
      ) : (
        <div className="space-y-3">
          {evidenceItems.map((item) => (
            <article key={item.evidenceId} className="rounded-lg border border-border bg-card p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <Badge variant={item.itemType === "detection" ? "info" : "outline"} className="font-mono text-[10px]">
                      {item.itemType.toUpperCase()}
                    </Badge>
                    <SeverityBadge level={item.severity} showIcon={false} className="px-2 py-0 text-[10px]" />
                    <span className="font-mono text-[10px] text-cs-amber">{item.provenance}</span>
                    <span className="font-mono text-[10px] text-muted-foreground telemetry-num">{item.timestamp}</span>
                  </div>
                  <h2 className="text-sm font-semibold text-foreground">{item.title}</h2>
                  <p className="font-mono text-[11px] text-muted-foreground mt-0.5">
                    ID: {item.recordId} •{" "}
                    <Link to={`/trace/ip-investigation?ip=${encodeURIComponent(item.sourceIP)}`} className="text-cs-electric hover:underline">
                      {item.sourceIP}
                    </Link>{" "}
                    → {item.destIP} ({item.protocol}:{item.port})
                  </p>
                </div>

                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => removeEvidence(item.evidenceId)}
                  aria-label={`Remove evidence ${item.recordId}`}
                  className="text-cs-red hover:bg-cs-crimson/15"
                >
                  <Trash2 className="h-3.5 w-3.5 mr-1" /> Remove
                </Button>
              </div>

              <Textarea
                value={item.note}
                onChange={(e) => updateEvidenceNote(item.evidenceId, e.target.value)}
                placeholder="Add session investigation note for this evidence item..."
                aria-label={`Evidence note for ${item.recordId}`}
                className="min-h-[60px] text-xs font-mono bg-surface-sunken resize-none"
              />
            </article>
          ))}
        </div>
      )}
    </SocPageFrame>
  );
}
