import * as React from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AlertCircle, ArrowRight, Database, FileSearch, Search } from "lucide-react";
import { useAuth } from "@/app/providers/authState";
import { useNetworkSession } from "@/app/providers/networkSessionState";
import { fetchPersistedFlows, type PersistedNetworkFlow } from "@/services/api/ingestion";
import { formatBytes, isValidIPv4 } from "@/services/network";
import { getDemoOverviewSnapshot } from "@/services/overviewData";
import { DemoDataBadge, EmptyState, SeverityBadge } from "@/components/foundation";
import { SocPageFrame } from "@/components/foundation/SocPageFrame";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function IpInvestigationPage() {
  const { isAuthenticated, hasPermission } = useAuth();
  const canReadBackend = isAuthenticated && hasPermission("ingestion:read");
  const { flows, detections } = useNetworkSession();
  const topologyNodes = React.useMemo(() => getDemoOverviewSnapshot().nodes, []);
  const [searchParams, setSearchParams] = useSearchParams();

  const initialIp = searchParams.get("ip") ?? "203.0.113.42";
  const [inputIp, setInputIp] = React.useState(initialIp);
  const [activeIp, setActiveIp] = React.useState(initialIp);
  const [error, setError] = React.useState<string | null>(null);
  const [backendFlows, setBackendFlows] = React.useState<PersistedNetworkFlow[]>([]);
  const [backendLoading, setBackendLoading] = React.useState(false);
  const [backendError, setBackendError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!canReadBackend || !isValidIPv4(activeIp)) {
      setBackendFlows([]);
      setBackendError(null);
      return;
    }
    let active = true;
    setBackendLoading(true);
    setBackendError(null);
    fetchPersistedFlows({ ip: activeIp, limit: 25 })
      .then((res) => {
        if (active) setBackendFlows(res.items);
      })
      .catch((err) => {
        if (active) {
          setBackendFlows([]);
          setBackendError(err instanceof Error ? err.message : "Failed to query backend PostgreSQL flows.");
        }
      })
      .finally(() => {
        if (active) setBackendLoading(false);
      });
    return () => {
      active = false;
    };
  }, [canReadBackend, activeIp]);

  React.useEffect(() => {
    const paramIp = searchParams.get("ip");
    if (paramIp) {
      setInputIp(paramIp);
      setActiveIp(paramIp);
      setError(null);
    }
  }, [searchParams]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputIp.trim();
    if (!isValidIPv4(trimmed)) {
      setError("Enter a valid IPv4 address (e.g., 203.0.113.42 or 192.168.40.14).");
      return;
    }
    setError(null);
    setActiveIp(trimmed);
    setSearchParams({ ip: trimmed });
  };

  const hostInfo = React.useMemo(
    () => topologyNodes.find((n) => n.ip === activeIp) ?? null,
    [topologyNodes, activeIp],
  );

  const inboundFlows = React.useMemo(() => flows.filter((f) => f.destIP === activeIp), [flows, activeIp]);
  const outboundFlows = React.useMemo(() => flows.filter((f) => f.sourceIP === activeIp), [flows, activeIp]);
  const relatedFlows = React.useMemo(() => [...outboundFlows, ...inboundFlows], [outboundFlows, inboundFlows]);
  const relatedDetections = React.useMemo(
    () => detections.filter((d) => d.sourceIP === activeIp || d.destIP === activeIp),
    [detections, activeIp],
  );
  const isFound = Boolean(hostInfo) || relatedFlows.length > 0;

  const peerNodes = React.useMemo(() => {
    const map = new Map<string, { ip: string; count: number; direction: "out" | "in" | "both"; severity: "critical" | "high" | "normal" }>();
    for (const f of relatedFlows) {
      const isOut = f.sourceIP === activeIp;
      const peer = isOut ? f.destIP : f.sourceIP;
      const existing = map.get(peer);
      const sevRank = f.severity === "critical" || f.severity === "high" ? f.severity : "normal";
      if (!existing) {
        map.set(peer, { ip: peer, count: 1, direction: isOut ? "out" : "in", severity: sevRank });
      } else {
        existing.count += 1;
        if (existing.direction !== (isOut ? "out" : "in")) existing.direction = "both";
        if (sevRank === "critical" || (sevRank === "high" && existing.severity === "normal")) existing.severity = sevRank;
      }
    }
    return Array.from(map.values()).slice(0, 8);
  }, [relatedFlows, activeIp]);

  return (
    <SocPageFrame>
      {/* Header & Validated Search */}
      <section className="rounded-xl border border-[#1C314D] bg-[#0B1728]/90 p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[11px] uppercase tracking-wider text-cs-electric">
                03 TRACE / IP Investigation
              </span>
              <DemoDataBadge description="Searches only local session data and deterministic fixtures. No external threat intel or geolocation APIs are called." />
            </div>
            <h1 className="text-xl font-semibold tracking-tight text-foreground mt-1">
              IP Investigation Dossier
            </h1>
            <p className="text-xs text-muted-foreground">
              Inspect observed flows, host context, and rule-based detections for an IPv4 address within the current session dataset.
            </p>
          </div>
        </div>

        <form onSubmit={handleSearch} noValidate className="flex flex-col sm:flex-row gap-2.5 max-w-xl">
          <div className="flex-1">
            <Input
              value={inputIp}
              onChange={(e) => setInputIp(e.target.value)}
              placeholder="Enter IPv4 address (e.g., 192.168.40.14)"
              aria-label="IPv4 address to investigate"
              className="h-9 font-mono text-xs bg-[#081321] border-[#1C314D]"
            />
            {error && <p className="text-[11px] text-cs-red mt-1">{error}</p>}
          </div>
          <Button type="submit" size="sm" className="h-9">
            <Search className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" />
            Investigate IP
          </Button>
        </form>

        <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-muted-foreground">
          <span>Quick lookup:</span>
          {["203.0.113.42", "192.168.40.14", "198.51.100.77", "10.0.10.12"].map((ip) => (
            <button
              key={ip}
              type="button"
              onClick={() => {
                setInputIp(ip);
                setActiveIp(ip);
                setError(null);
                setSearchParams({ ip });
              }}
              className="rounded border border-[#1C314D] bg-[#081321] px-2 py-0.5 text-cs-electric hover:border-[#4E79FF]/60"
            >
              {ip}
            </button>
          ))}
        </div>
      </section>

      {/* Honest Disclaimer */}
      <div className="rounded-lg border border-cs-amber/35 bg-cs-amber/10 px-4 py-2.5 text-xs text-cs-amber flex items-start gap-2">
        <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
        <span>
          <strong>INSUFFICIENT DATA</strong> for external attribution: geolocation, WHOIS ownership, ASN, and reputation scores are not available in this phase. Observations below reflect session/demo records only and do not prove malicious intent.
        </span>
      </div>

      {!isFound ? (
        <div className="rounded-lg border border-border bg-card p-8">
          <EmptyState
            icon={FileSearch}
            title={`No records found for ${activeIp}`}
            description="This IPv4 address does not appear in the deterministic demo fixture, imported CSV records, or manual entries in the current session."
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Left: Host & Observation Summary */}
          <div className="xl:col-span-4 space-y-4">
            <section className="rounded-lg border border-border bg-card p-4 space-y-3">
              <div className="flex items-start justify-between gap-2 border-b border-border pb-3">
                <div>
                  <p className="font-mono text-[10px] uppercase text-muted-foreground">Observed IPv4</p>
                  <h2 className="font-mono text-base font-semibold text-cs-electric mt-0.5">{activeIp}</h2>
                </div>
                {hostInfo && <SeverityBadge level={hostInfo.status === "critical" ? "critical" : hostInfo.status === "suspicious" ? "suspicious" : "normal"} />}
              </div>

              <div className="space-y-2 text-xs font-mono">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Topology Host</span>
                  <span className="text-foreground">{hostInfo?.label ?? "Not in fixture"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Zone / Type</span>
                  <span className="text-foreground">{hostInfo ? `${hostInfo.zone} / ${hostInfo.type}` : "Unavailable"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Outbound Flows</span>
                  <span className="text-cs-electric telemetry-num">{outboundFlows.length}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Inbound Flows</span>
                  <span className="text-cs-mint telemetry-num">{inboundFlows.length}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Related Detections</span>
                  <span className="text-cs-red telemetry-num">{relatedDetections.length}</span>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 pt-2">
                <Button asChild size="sm" variant="default">
                  <Link to={`/trace/explorer?ip=${encodeURIComponent(activeIp)}`}>
                    Open in Traffic Explorer <ArrowRight className="h-3.5 w-3.5 ml-1" />
                  </Link>
                </Button>
                <Button asChild size="sm" variant="outline">
                  <Link to={`/trace/timeline?ip=${encodeURIComponent(activeIp)}`}>
                    View in Attack Timeline
                  </Link>
                </Button>
              </div>
            </section>
          </div>

          {/* Right: Observed Relationship Graph + Flows & Related Detections */}
          <div className="xl:col-span-8 space-y-4">
            {peerNodes.length > 0 && (
              <section aria-label="Observed Relationship Graph" className="rounded-xl border border-[#1C314D] bg-[#0B1728]/90 overflow-hidden">
                <div className="border-b border-[#1C314D] px-4 py-3 bg-[#081321]/70 flex items-center justify-between">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground">
                    Observed Relationship Graph
                  </h2>
                  <Badge variant="outline" className="font-mono text-[10px] border-[#2E4F7D] text-cs-electric">
                    {peerNodes.length} PEER LINKS
                  </Badge>
                </div>
                <div className="p-3 bg-[#07111F]">
                  <svg viewBox="0 0 640 200" className="w-full h-44" role="img" aria-label={`Observed relationship graph for ${activeIp}`}>
                    {peerNodes.map((node, idx) => {
                      const total = peerNodes.length;
                      const angle = (Math.PI * 2 * idx) / total - Math.PI / 2;
                      const rx = 210;
                      const ry = 68;
                      const x = 320 + Math.cos(angle) * rx;
                      const y = 100 + Math.sin(angle) * ry;
                      const stroke = node.severity === "critical" || node.severity === "high" ? "#F05C6C" : "#4E79FF";
                      return (
                        <g key={node.ip}>
                          <line x1={320} y1={100} x2={x} y2={y} stroke={stroke} strokeOpacity={0.65} strokeWidth={1.6} strokeDasharray={node.direction === "in" ? "4 3" : undefined} />
                          <circle cx={x} cy={y} r={7} fill="#0B1728" stroke={stroke} strokeWidth={2} />
                          <text x={x} y={y + (Math.sin(angle) > 0 ? 18 : -12)} textAnchor="middle" fill="#A3ADC0" fontSize="10" fontFamily="monospace">
                            {node.ip}
                          </text>
                        </g>
                      );
                    })}
                    <circle cx={320} cy={100} r={24} fill="#132540" stroke="#7695FF" strokeWidth={2.5} />
                    <text x={320} y={98} textAnchor="middle" fill="#EDF2FA" fontSize="9" fontFamily="monospace" fontWeight="600">
                      TARGET
                    </text>
                    <text x={320} y={110} textAnchor="middle" fill="#7695FF" fontSize="8" fontFamily="monospace">
                      {activeIp.split(".").slice(-2).join(".")}
                    </text>
                  </svg>
                </div>
              </section>
            )}

            <section className="rounded-xl border border-[#1C314D] bg-[#0B1728]/90 overflow-hidden">
              <div className="border-b border-border px-4 py-3">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground">
                  Observed Flows ({relatedFlows.length})
                </h2>
              </div>
              <div className="overflow-x-auto max-h-[300px]">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 bg-surface-sunken border-b border-border text-left">
                    <tr>
                      {["Time", "Direction", "Peer", "Proto:Port", "Volume", "Source"].map((h) => (
                        <th key={h} scope="col" className="px-3 py-2 font-mono text-[10px] uppercase text-muted-foreground whitespace-nowrap">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60 font-mono">
                    {relatedFlows.map((f) => {
                      const isOut = f.sourceIP === activeIp;
                      return (
                        <tr key={f.id} className="hover:bg-surface-elevated/50">
                          <td className="px-3 py-2 text-[11px] text-muted-foreground whitespace-nowrap">{f.timestamp.slice(5, 19)}</td>
                          <td className="px-3 py-2 uppercase text-[10px] text-foreground">{isOut ? "OUT" : "IN"}</td>
                          <td className="px-3 py-2 text-cs-electric whitespace-nowrap">
                            <Link to={`/trace/ip-investigation?ip=${encodeURIComponent(isOut ? f.destIP : f.sourceIP)}`} className="hover:underline">
                              {isOut ? f.destIP : f.sourceIP}
                            </Link>
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap">{f.protocol}:{f.destPort}</td>
                          <td className="px-3 py-2 telemetry-num whitespace-nowrap">{formatBytes(f.bytesIn + f.bytesOut)}</td>
                          <td className="px-3 py-2 text-[10px] text-muted-foreground whitespace-nowrap">{f.sourceLabel}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="rounded-lg border border-border bg-card overflow-hidden">
              <div className="border-b border-border px-4 py-3">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground">
                  Rule-Based Detections ({relatedDetections.length})
                </h2>
              </div>
              <div className="divide-y divide-border/60">
                {relatedDetections.map((d) => (
                  <div key={d.detectionId} className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <SeverityBadge level={d.severity} showIcon={false} className="px-2 py-0 text-[10px]" />
                        <span className="font-mono text-[10px] text-muted-foreground">{d.detectionId}</span>
                        <span className="font-mono text-[10px] text-cs-electric">{d.reviewStatus}</span>
                      </div>
                      <p className="text-xs text-foreground truncate">{d.explanation}</p>
                    </div>
                    <span className="font-mono text-xs font-semibold text-foreground telemetry-num shrink-0">
                      {d.ruleScore.toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* Backend-Persisted PostgreSQL Flows (Strictly separated from demo/session data) */}
      <section aria-label="Backend Persisted Flows" className="rounded-xl border border-[#1C314D] bg-[#0B1728]/90 overflow-hidden">
        <div className="border-b border-border px-4 py-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-cs-electric" aria-hidden="true" />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground">
              Backend-Persisted Flows for {activeIp} ({backendFlows.length})
            </h2>
          </div>
          {canReadBackend ? (
            <Badge variant="success" className="font-mono text-[10px]">POSTGRESQL PERSISTED</Badge>
          ) : (
            <Badge variant="warning" className="font-mono text-[10px]">SIGN IN REQUIRED</Badge>
          )}
        </div>
        {!canReadBackend ? (
          <p className="px-4 py-3 text-xs text-muted-foreground">
            <Link to="/login" className="text-cs-electric hover:underline">Sign in</Link> to query PostgreSQL-persisted imported flows for this IP address.
          </p>
        ) : backendLoading ? (
          <p className="px-4 py-3 text-xs font-mono text-muted-foreground">Querying PostgreSQL flows...</p>
        ) : backendError ? (
          <p role="alert" className="px-4 py-3 text-xs text-cs-red">{backendError}</p>
        ) : backendFlows.length === 0 ? (
          <p className="px-4 py-3 text-xs text-muted-foreground">No PostgreSQL-persisted imported flows found for {activeIp}.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs font-mono">
              <thead className="bg-surface-sunken border-b border-border text-left">
                <tr>
                  {["Flow ID", "Batch", "Source → Dest", "Proto", "Bytes In / Out", "Provenance"].map((h) => (
                    <th key={h} scope="col" className="px-3 py-2 text-[10px] uppercase text-muted-foreground whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {backendFlows.map((bf) => (
                  <tr key={bf.flow_id} className="hover:bg-surface-elevated/50">
                    <td className="px-3 py-2 text-cs-electric whitespace-nowrap">{bf.flow_id}</td>
                    <td className="px-3 py-2 text-muted-foreground whitespace-nowrap">{bf.batch_id}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{bf.source_ip} → {bf.dest_ip}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{bf.protocol}{bf.dest_port != null ? `:${bf.dest_port}` : ""}</td>
                    <td className="px-3 py-2 telemetry-num whitespace-nowrap">
                      {bf.bytes_in ?? "—"} / {bf.bytes_out ?? "—"}
                    </td>
                    <td className="px-3 py-2 text-muted-foreground whitespace-nowrap">{bf.provenance}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </SocPageFrame>
  );
}
