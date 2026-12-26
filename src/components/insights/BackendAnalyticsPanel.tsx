import * as React from "react";
import { Link } from "react-router-dom";
import { RefreshCw } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  fetchAnalyticsDistributions,
  fetchAnalyticsNetwork,
  fetchAnalyticsOverview,
  fetchAnalyticsTrends,
  type AnalyticsDistributionsResponse,
  type AnalyticsNetworkResponse,
  type AnalyticsOverviewResponse,
  type AnalyticsTrendsResponse,
  type Granularity,
} from "@/services/api/reporting";
import { PageContainer } from "@/components/foundation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const TIMEZONES = ["UTC", "Asia/Kolkata", "America/New_York", "Europe/London", "Asia/Singapore"];
const TOOLTIP_STYLE = {
  backgroundColor: "#141F33",
  border: "1px solid #293851",
  borderRadius: "8px",
  fontFamily: "Inter, sans-serif",
  fontSize: "12px",
  color: "#EDF2FA",
};
const SEV_COLORS: Record<string, string> = {
  critical: "#F05C6C",
  high: "#D84455",
  medium: "#E8B45B",
  low: "#7695FF",
};

export function BackendAnalyticsPanel() {
  const [timezone, setTimezone] = React.useState("UTC");
  const [granularity, setGranularity] = React.useState<Granularity>("day");
  const [startDate, setStartDate] = React.useState("");
  const [endDate, setEndDate] = React.useState("");
  const [overview, setOverview] = React.useState<AnalyticsOverviewResponse | null>(null);
  const [trends, setTrends] = React.useState<AnalyticsTrendsResponse | null>(null);
  const [dists, setDists] = React.useState<AnalyticsDistributionsResponse | null>(null);
  const [net, setNet] = React.useState<AnalyticsNetworkResponse | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const loadAll = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const base = { timezone, start_date: startDate || undefined, end_date: endDate || undefined };
      const [ov, tr, di, nw] = await Promise.all([
        fetchAnalyticsOverview(base),
        fetchAnalyticsTrends({ ...base, granularity }),
        fetchAnalyticsDistributions(base),
        fetchAnalyticsNetwork(base),
      ]);
      setOverview(ov);
      setTrends(tr);
      setDists(di);
      setNet(nw);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load PostgreSQL analytics.");
    } finally {
      setLoading(false);
    }
  }, [timezone, granularity, startDate, endDate]);

  React.useEffect(() => {
    loadAll();
  }, [loadAll]);

  return (
    <PageContainer>
      <section className="rounded-lg border border-border bg-card px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
              05 INSIGHTS / Analytics
            </span>
            <Badge variant="success" className="font-mono text-[10px]">
              POSTGRESQL PERSISTED
            </Badge>
          </div>
          <h1 className="text-lg font-semibold tracking-tight text-foreground mt-1">
            Security Analytics (Timezone-Aware)
          </h1>
          <p className="text-xs text-muted-foreground">
            Live aggregations over persisted alerts, flows, incidents, predictions, and audit logs ({overview?.reporting_timezone ?? timezone}).
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={loadAll} disabled={loading}>
          <RefreshCw className="h-3.5 w-3.5 mr-1.5" /> Refresh
        </Button>
      </section>

      <section className="rounded-lg border border-border bg-card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <select value={timezone} onChange={(e) => setTimezone(e.target.value)} aria-label="Analytics timezone" className="h-9 rounded-md border border-input bg-surface-sunken px-3 text-xs font-mono">
          {TIMEZONES.map((tz) => <option key={tz} value={tz}>{tz}</option>)}
        </select>
        <select value={granularity} onChange={(e) => setGranularity(e.target.value as Granularity)} aria-label="Time granularity" className="h-9 rounded-md border border-input bg-surface-sunken px-3 text-xs font-mono">
          <option value="hour">Hourly</option>
          <option value="day">Daily</option>
          <option value="week">Weekly</option>
          <option value="month">Monthly</option>
        </select>
        <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} aria-label="Analytics start date" className="h-9 text-xs font-mono bg-surface-sunken" />
        <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} aria-label="Analytics end date" className="h-9 text-xs font-mono bg-surface-sunken" />
      </section>

      {error && <div role="alert" className="rounded-lg border border-cs-red/40 bg-cs-red/10 px-4 py-2 text-xs text-cs-red font-mono">{error}</div>}

      {overview && (
        <section className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            ["Unique Alerts", overview.counts.unique_alerts],
            ["Alert Occurrences", overview.counts.alert_occurrences],
            ["Incidents", overview.counts.incidents],
            ["Network Flows", overview.counts.network_flows],
          ].map(([label, val]) => (
            <div key={String(label)} className="rounded-lg border border-border bg-card px-4 py-3">
              <p className="font-mono text-[10px] uppercase text-muted-foreground">{label}</p>
              <p className="text-xl font-semibold text-foreground telemetry-num mt-0.5">{val}</p>
            </div>
          ))}
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="rounded-lg border border-border bg-card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground">Activity Trend ({granularity})</h2>
            <Link to="/respond/alerts" className="font-mono text-[10px] text-cs-electric hover:underline">Alerts →</Link>
          </div>
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trends?.series ?? []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#293851" />
                <XAxis dataKey="bucket" stroke="#A3ADC0" fontSize={10} fontFamily="JetBrains Mono, monospace" />
                <YAxis stroke="#A3ADC0" fontSize={10} fontFamily="JetBrains Mono, monospace" allowDecimals={false} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Bar dataKey="alerts" name="Alerts" fill="#F05C6C" radius={[3, 3, 0, 0]} />
                <Bar dataKey="flows" name="Flows" fill="#4E79FF" radius={[3, 3, 0, 0]} />
                <Bar dataKey="incidents" name="Incidents" fill="#E8B45B" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-lg border border-border bg-card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground">Alerts by Severity</h2>
            <Link to="/respond/alerts" className="font-mono text-[10px] text-cs-electric hover:underline">Drill down →</Link>
          </div>
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dists?.alerts_by_severity ?? []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#293851" />
                <XAxis dataKey="key" stroke="#A3ADC0" fontSize={10} fontFamily="JetBrains Mono, monospace" />
                <YAxis stroke="#A3ADC0" fontSize={10} fontFamily="JetBrains Mono, monospace" allowDecimals={false} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Bar dataKey="count" name="Alerts" radius={[4, 4, 0, 0]}>
                  {(dists?.alerts_by_severity ?? []).map((s) => <Cell key={s.key} fill={SEV_COLORS[s.key] ?? "#4E79FF"} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-lg border border-border bg-card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground">Protocol Distribution</h2>
            <Link to="/watch/traffic" className="font-mono text-[10px] text-cs-electric hover:underline">Traffic →</Link>
          </div>
          <div className="h-[200px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={net?.protocols ?? []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#293851" />
                <XAxis dataKey="protocol" stroke="#A3ADC0" fontSize={10} fontFamily="JetBrains Mono, monospace" />
                <YAxis stroke="#A3ADC0" fontSize={10} fontFamily="JetBrains Mono, monospace" allowDecimals={false} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Bar dataKey="flows" name="Flows" fill="#4E79FF" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-lg border border-border bg-card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground">Incidents by Lifecycle</h2>
            <Link to="/respond/incidents" className="font-mono text-[10px] text-cs-electric hover:underline">Cases →</Link>
          </div>
          <div className="h-[200px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dists?.incidents_by_status ?? []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#293851" />
                <XAxis dataKey="key" stroke="#A3ADC0" fontSize={10} fontFamily="JetBrains Mono, monospace" />
                <YAxis stroke="#A3ADC0" fontSize={10} fontFamily="JetBrains Mono, monospace" allowDecimals={false} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Bar dataKey="count" name="Incidents" fill="#7695FF" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>
    </PageContainer>
  );
}
