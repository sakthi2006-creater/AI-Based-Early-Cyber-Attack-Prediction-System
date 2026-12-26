import * as React from "react";
import { Download, FileSpreadsheet, FileText, RefreshCw } from "lucide-react";
import { useAuth } from "@/app/providers/authState";
import {
  exportReportFile,
  fetchReportCategories,
  previewReport,
  type ReportCategoryId,
  type ReportCategoryMeta,
  type ReportPreviewResponse,
} from "@/services/api/reporting";
import { PageContainer } from "@/components/foundation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const TIMEZONES = ["UTC", "Asia/Kolkata", "America/New_York", "Europe/London", "Asia/Singapore"];

export function BackendSecurityReportsPanel() {
  const { csrfToken, hasPermission } = useAuth();
  const canExport = hasPermission("reports:export");

  const [categories, setCategories] = React.useState<ReportCategoryMeta[]>([]);
  const [category, setCategory] = React.useState<ReportCategoryId>("security-overview");
  const [timezone, setTimezone] = React.useState("UTC");
  const [startDate, setStartDate] = React.useState("");
  const [endDate, setEndDate] = React.useState("");
  const [severity, setSeverity] = React.useState("");
  const [preview, setPreview] = React.useState<ReportPreviewResponse | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [exporting, setExporting] = React.useState<"csv" | "pdf" | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  React.useEffect(() => {
    fetchReportCategories()
      .then(setCategories)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load report categories."));
  }, []);

  const buildPayload = React.useCallback(
    () => ({
      category,
      timezone,
      start_date: startDate || null,
      end_date: endDate || null,
      severity: severity || null,
      limit: 50,
      offset: 0,
    }),
    [category, timezone, startDate, endDate, severity],
  );

  const handlePreview = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      const res = await previewReport(buildPayload());
      setPreview(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate report preview.");
    } finally {
      setLoading(false);
    }
  }, [buildPayload]);

  React.useEffect(() => {
    handlePreview();
  }, [handlePreview]);

  const handleExport = async (format: "csv" | "pdf") => {
    setExporting(format);
    setError(null);
    setNotice(null);
    try {
      const { blob, filename } = await exportReportFile(format, buildPayload(), csrfToken);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      setNotice(`Exported ${filename} (${format.toUpperCase()}) from PostgreSQL.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to export ${format.toUpperCase()}.`);
    } finally {
      setExporting(null);
    }
  };

  return (
    <PageContainer>
      <section className="rounded-lg border border-border bg-card px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
              05 INSIGHTS / Security Reports
            </span>
            <Badge variant="success" className="font-mono text-[10px]">
              POSTGRESQL PERSISTED
            </Badge>
          </div>
          <h1 className="text-lg font-semibold tracking-tight text-foreground mt-1">
            Security Reports & Exports
          </h1>
          <p className="text-xs text-muted-foreground">
            Timezone-aware reports calculated directly from PostgreSQL records with formula-safe CSV and vector PDF exports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button variant="outline" size="sm" onClick={handlePreview} disabled={loading}>
            <RefreshCw className="h-3.5 w-3.5 mr-1.5" /> Refresh Preview
          </Button>
          {canExport && (
            <>
              <Button variant="outline" size="sm" onClick={() => handleExport("csv")} disabled={exporting !== null}>
                <Download className="h-3.5 w-3.5 mr-1.5" /> {exporting === "csv" ? "Exporting..." : "Export CSV"}
              </Button>
              <Button size="sm" onClick={() => handleExport("pdf")} disabled={exporting !== null}>
                <FileText className="h-3.5 w-3.5 mr-1.5" /> {exporting === "pdf" ? "Generating..." : "Export PDF"}
              </Button>
            </>
          )}
        </div>
      </section>

      <section className="rounded-lg border border-border bg-card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <select value={timezone} onChange={(e) => setTimezone(e.target.value)} aria-label="Reporting timezone" className="h-9 rounded-md border border-input bg-surface-sunken px-3 text-xs font-mono">
          {TIMEZONES.map((tz) => <option key={tz} value={tz}>{tz}</option>)}
        </select>
        <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} aria-label="Start date" className="h-9 text-xs font-mono bg-surface-sunken" />
        <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} aria-label="End date" className="h-9 text-xs font-mono bg-surface-sunken" />
        <select value={severity} onChange={(e) => setSeverity(e.target.value)} aria-label="Severity filter" className="h-9 rounded-md border border-input bg-surface-sunken px-3 text-xs font-mono">
          <option value="">All Severities</option>
          {["critical", "high", "medium", "low"].map((s) => <option key={s} value={s}>{s.toUpperCase()}</option>)}
        </select>
      </section>

      {error && <div role="alert" className="rounded-lg border border-cs-red/40 bg-cs-red/10 px-4 py-2 text-xs text-cs-red font-mono">{error}</div>}
      {notice && <div role="status" className="rounded-lg border border-cs-mint/40 bg-cs-mint/10 px-4 py-2 text-xs text-cs-mint font-mono">{notice}</div>}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-4 space-y-2">
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`w-full text-left rounded-lg border p-3.5 transition-colors ${
                category === cat.id ? "border-cs-blue/50 bg-cs-blue/12" : "border-border bg-card hover:bg-surface-elevated/60"
              }`}
            >
              <p className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                <FileSpreadsheet className="h-3.5 w-3.5 text-cs-electric shrink-0" aria-hidden="true" />
                {cat.label}
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5">{cat.description}</p>
            </button>
          ))}
        </div>

        <section aria-label="Report Preview" className="xl:col-span-8 rounded-lg border border-border bg-card p-5 space-y-4">
          {!preview ? (
            <p className="text-xs font-mono text-muted-foreground">{loading ? "Generating preview..." : "No preview loaded."}</p>
          ) : (
            <>
              <div className="border-b border-border pb-3 flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-mono text-[10px] text-cs-electric uppercase">{preview.report_id}</p>
                  <h2 className="text-base font-semibold text-foreground mt-0.5">{preview.title}</h2>
                  <p className="font-mono text-[11px] text-muted-foreground">
                    Generated: {preview.generated_at} · Range: {preview.date_range_label}
                  </p>
                </div>
                <Badge variant="success" className="font-mono text-[10px]">{preview.provenance}</Badge>
              </div>

              {preview.sections.map((sec) => (
                <div key={sec.heading} className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{sec.heading}</h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {sec.metrics.map((m) => (
                      <div key={m.label} className="rounded-md border border-border bg-surface-sunken px-3 py-2">
                        <p className="font-mono text-[10px] uppercase text-muted-foreground">{m.label}</p>
                        <p className="text-lg font-semibold text-foreground telemetry-num mt-0.5">{m.value}</p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}

              <div className="overflow-x-auto rounded border border-border max-h-64">
                <table className="w-full text-xs font-mono">
                  <thead className="bg-surface-sunken border-b border-border text-left sticky top-0">
                    <tr>
                      {preview.columns.map((c) => (
                        <th key={c} scope="col" className="px-2.5 py-2 text-[10px] uppercase text-muted-foreground whitespace-nowrap">{c}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {preview.rows.length === 0 ? (
                      <tr><td colSpan={preview.columns.length} className="px-3 py-4 text-center text-muted-foreground">No persisted records matched the selected filters.</td></tr>
                    ) : preview.rows.map((r, idx) => (
                      <tr key={idx}>
                        {preview.columns.map((c) => (
                          <td key={c} className="px-2.5 py-1.5 whitespace-nowrap">{String(r[c] ?? "")}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="rounded-md border border-cs-amber/35 bg-cs-amber/10 p-3 space-y-1 text-[11px] text-cs-amber">
                <p className="font-mono uppercase text-[10px]">Limitations & Unavailable Metrics</p>
                <ul className="list-disc pl-4 space-y-0.5">
                  {preview.limitations.map((l, i) => <li key={i}>{l}</li>)}
                </ul>
                <p className="font-mono text-[10px] pt-1">Unavailable: {preview.unavailable_metrics.join(" · ")}</p>
              </div>
            </>
          )}
        </section>
      </div>
    </PageContainer>
  );
}
