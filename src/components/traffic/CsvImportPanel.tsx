import * as React from "react";
import { AlertTriangle, CheckCircle2, FileSpreadsheet, Trash2, Upload } from "lucide-react";
import { parseCsvNetworkFlows, validateCsvFileMeta } from "@/services/network";
import type { CsvImportSummary, NetworkFlowEvent } from "@/types/network";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";

interface CsvImportPanelProps {
  onImport: (records: NetworkFlowEvent[], summary: CsvImportSummary) => void;
  onClearImport: () => void;
  activeImport: CsvImportSummary | null;
}

const SAMPLE_PLACEHOLDER =
  "source_ip,dest_ip,protocol,port,duration,bytes_in,bytes_out,direction\n192.168.1.10,10.0.0.5,TCP,443,1.2,4800,12400,internal\n203.0.113.55,10.0.10.12,HTTPS,443,0.8,9200,3100,inbound";

export function CsvImportPanel({ onImport, onClearImport, activeImport }: CsvImportPanelProps) {
  const [csvText, setCsvText] = React.useState("");
  const [fileName, setFileName] = React.useState("pasted-flows.csv");
  const [fileSize, setFileSize] = React.useState<number | undefined>(undefined);
  const [error, setError] = React.useState<string | null>(null);
  const [previewSummary, setPreviewSummary] = React.useState<CsvImportSummary | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const metaErr = validateCsvFileMeta(file.name, file.size);
    if (metaErr) {
      setError(metaErr);
      setPreviewSummary(null);
      return;
    }
    setError(null);
    setFileName(file.name);
    setFileSize(file.size);

    const reader = new FileReader();
    reader.onload = (ev) => {
      const content = String(ev.target?.result ?? "");
      setCsvText(content);
      const summary = parseCsvNetworkFlows(content, { fileName: file.name, fileSizeBytes: file.size });
      setPreviewSummary(summary);
    };
    reader.readAsText(file);
  };

  const handleValidateAndPreview = () => {
    if (!csvText.trim()) {
      setError("Paste CSV content or upload a .csv file first.");
      return;
    }
    setError(null);
    const summary = parseCsvNetworkFlows(csvText, { fileName, fileSizeBytes: fileSize });
    setPreviewSummary(summary);
  };

  const handleApplyImport = () => {
    if (!previewSummary || previewSummary.validRows === 0) return;
    onImport(previewSummary.records, previewSummary);
  };

  const handleClear = () => {
    setCsvText("");
    setFileName("pasted-flows.csv");
    setFileSize(undefined);
    setError(null);
    setPreviewSummary(null);
    onClearImport();
  };

  return (
    <section aria-label="Local CSV Flow Import" className="rounded-lg border border-border bg-card p-4 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground flex items-center gap-1.5">
              <FileSpreadsheet className="h-4 w-4 text-cs-electric" aria-hidden="true" />
              CSV Network Flow Import
            </h2>
            <Badge variant="warning" className="font-mono text-[10px]">
              IMPORTED FILE / LOCAL SESSION
            </Badge>
          </div>
          <p className="font-mono text-[11px] text-muted-foreground mt-0.5">
            Client-side validation only (max 2 MB). No backend ingestion is performed.
          </p>
        </div>

        {(activeImport || previewSummary || csvText) && (
          <Button variant="ghost" size="sm" onClick={handleClear} className="text-xs text-muted-foreground">
            <Trash2 className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" />
            Clear Import
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 space-y-2.5">
          <label className="block cursor-pointer">
            <div className="flex items-center justify-center gap-2 h-10 rounded-md border border-dashed border-border bg-surface-sunken text-xs font-mono text-muted-foreground hover:border-cs-blue/60 hover:text-cs-electric transition-colors">
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              Upload .csv file (max 2 MB)
            </div>
            <input type="file" accept=".csv,.txt" className="hidden" onChange={handleFileChange} aria-label="Upload CSV file" />
          </label>
          <Textarea
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            placeholder={SAMPLE_PLACEHOLDER}
            aria-label="CSV flow records input"
            className="min-h-[110px] font-mono text-xs bg-surface-sunken resize-none"
          />
          <p className="font-mono text-[10px] text-muted-foreground">
            Required: source_ip, dest_ip, protocol, port, duration, bytes_in, bytes_out • Optional: source_port, packet_size, timestamp, direction
          </p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={handleValidateAndPreview}>
              Validate & Preview
            </Button>
            <Button
              size="sm"
              variant="default"
              disabled={!previewSummary || previewSummary.validRows === 0}
              onClick={handleApplyImport}
            >
              Load Valid Rows into Traffic View
            </Button>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-md border border-border bg-surface-sunken p-3 space-y-2.5 text-xs">
          <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
            Validation Summary
          </p>

          {error && (
            <div role="alert" className="rounded border border-cs-red/40 bg-cs-crimson/15 p-2.5 text-cs-red flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {!error && !previewSummary && (
            <p className="text-muted-foreground">
              Upload or paste CSV records and click <span className="text-foreground">Validate & Preview</span> to inspect headers and row validity.
            </p>
          )}

          {previewSummary && (
            <div className="space-y-2">
              <div className="flex items-center justify-between font-mono text-[11px]">
                <span className="text-muted-foreground truncate">{previewSummary.fileName}</span>
                <span className="text-foreground telemetry-num">{previewSummary.totalRows} rows</span>
              </div>
              <div className="grid grid-cols-2 gap-2 font-mono">
                <div className="rounded border border-cs-mint/35 bg-cs-mint/10 px-2.5 py-1.5 text-cs-mint flex items-center justify-between">
                  <span>Valid</span>
                  <span className="font-semibold telemetry-num">{previewSummary.validRows}</span>
                </div>
                <div className="rounded border border-cs-red/35 bg-cs-crimson/15 px-2.5 py-1.5 text-cs-red flex items-center justify-between">
                  <span>Invalid</span>
                  <span className="font-semibold telemetry-num">{previewSummary.invalidRows}</span>
                </div>
              </div>

              {activeImport && (
                <p className="text-[11px] font-mono text-cs-mint flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  Active local session dataset loaded.
                </p>
              )}

              {previewSummary.issues.length > 0 && (
                <div className="max-h-28 overflow-y-auto space-y-1 border-t border-border pt-2 font-mono text-[10px]">
                  {previewSummary.issues.slice(0, 8).map((iss, idx) => (
                    <p key={idx} className="text-cs-amber">
                      Row {iss.rowNumber} ({iss.field}): {iss.message}
                    </p>
                  ))}
                  {previewSummary.issues.length > 8 && (
                    <p className="text-muted-foreground">+{previewSummary.issues.length - 8} more issue(s)</p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
