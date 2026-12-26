import type { LucideIcon } from "lucide-react";
import {
  Activity,
  AlertOctagon,
  BarChart3,
  Bot,
  CheckSquare,
  Clock,
  FileSearch,
  FileSpreadsheet,
  FolderLock,
  Gauge,
  GitBranch,
  Globe,
  Layers,
  ListChecks,
  Network,
  Radar,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sparkles,
  Users,
} from "lucide-react";

export type PrimaryZoneId = "watch" | "detect" | "trace" | "respond" | "insights";
export type ZoneId = PrimaryZoneId | "administration";

export interface NavItem {
  id: string;
  name: string;
  route: string;
  icon: LucideIcon;
  description: string;
  zone: ZoneId;
  status: "active-demo" | "foundation";
  scheduledPhase?: string;
}

export interface ZoneConfig {
  id: ZoneId;
  code: string;
  label: string;
  summary: string;
  defaultRoute: string;
  items: NavItem[];
}

export const PRIMARY_ZONES: ZoneConfig[] = [
  {
    id: "watch",
    code: "01",
    label: "WATCH",
    summary: "Real-time network visibility, topology, and traffic streams",
    defaultRoute: "/watch/overview",
    items: [
      {
        id: "watch-overview",
        name: "Command Overview",
        route: "/watch/overview",
        icon: Radar,
        description: "Operational security posture, sample telemetry stream, and manual/CSV analysis",
        zone: "watch",
        status: "active-demo",
        scheduledPhase: "Phase 3 (Redesign)",
      },
      {
        id: "watch-live-network",
        name: "Live Network",
        route: "/watch/live-network",
        icon: Activity,
        description: "Streaming network flow inspection with pause, filter, and source provenance",
        zone: "watch",
        status: "active-demo",
        scheduledPhase: "Phase 4",
      },
      {
        id: "watch-topology",
        name: "Network Topology",
        route: "/watch/topology",
        icon: Network,
        description: "Interactive host graph, protocol edges, and anomalous node highlighting",
        zone: "watch",
        status: "active-demo",
        scheduledPhase: "Phase 4",
      },
      {
        id: "watch-traffic",
        name: "Traffic Streams",
        route: "/watch/traffic",
        icon: Layers,
        description: "Inbound/outbound flow statistics, protocol breakdown, and stream export",
        zone: "watch",
        status: "active-demo",
        scheduledPhase: "Phase 4",
      },
    ],
  },
  {
    id: "detect",
    code: "02",
    label: "DETECT",
    summary: "AI/ML anomaly detection, classification, and model laboratory",
    defaultRoute: "/detect/overview",
    items: [
      {
        id: "detect-overview",
        name: "AI Threat Detection",
        route: "/detect/overview",
        icon: Bot,
        description: "Model scoring results, feature-based reason codes, and model provenance",
        zone: "detect",
        status: "active-demo",
        scheduledPhase: "Phase 5",
      },
      {
        id: "detect-anomalies",
        name: "Anomaly Queue",
        route: "/detect/anomalies",
        icon: AlertOctagon,
        description: "Unreviewed anomaly triage, severity filtering, and false-positive feedback",
        zone: "detect",
        status: "active-demo",
        scheduledPhase: "Phase 5",
      },
      {
        id: "detect-classification",
        name: "Attack Classification",
        route: "/detect/classification",
        icon: ShieldAlert,
        description: "Categorized threat indicators separated by detector type",
        zone: "detect",
        status: "active-demo",
        scheduledPhase: "Phase 5",
      },
      {
        id: "detect-ml-lab",
        name: "ML Laboratory",
        route: "/detect/ml-lab",
        icon: Sparkles,
        description: "Dataset management, preprocessing, model training, and evaluation",
        zone: "detect",
        status: "active-demo",
        scheduledPhase: "Phase 5",
      },
    ],
  },
  {
    id: "trace",
    code: "03",
    label: "TRACE",
    summary: "Forensic flow search, IP dossiers, timelines, and evidence",
    defaultRoute: "/trace/explorer",
    items: [
      {
        id: "trace-explorer",
        name: "Traffic Explorer",
        route: "/trace/explorer",
        icon: Search,
        description: "Searchable network flow table with multi-field filters and CSV export",
        zone: "trace",
        status: "active-demo",
        scheduledPhase: "Phase 6",
      },
      {
        id: "trace-ip-investigation",
        name: "IP Investigation",
        route: "/trace/ip-investigation",
        icon: FileSearch,
        description: "Host connection history, associated alerts, and analyst notes",
        zone: "trace",
        status: "active-demo",
        scheduledPhase: "Phase 6",
      },
      {
        id: "trace-timeline",
        name: "Attack Timeline",
        route: "/trace/timeline",
        icon: Clock,
        description: "Chronological security event correlation across IPs and incidents",
        zone: "trace",
        status: "active-demo",
        scheduledPhase: "Phase 6",
      },
      {
        id: "trace-evidence",
        name: "Evidence Center",
        route: "/trace/evidence",
        icon: FolderLock,
        description: "Session-only evidence collection, analyst notes, and JSON/CSV export",
        zone: "trace",
        status: "active-demo",
        scheduledPhase: "Phase 6",
      },
    ],
  },
  {
    id: "respond",
    code: "04",
    label: "RESPOND",
    summary: "Incident cases, playbooks, human approvals, and alert triage",
    defaultRoute: "/respond/incidents",
    items: [
      {
        id: "respond-incidents",
        name: "Incident Cases",
        route: "/respond/incidents",
        icon: ShieldCheck,
        description: "Case lifecycle management from Open through Containment and Resolution",
        zone: "respond",
        status: "active-demo",
        scheduledPhase: "Phase 7",
      },
      {
        id: "respond-playbooks",
        name: "Response Playbooks",
        route: "/respond/playbooks",
        icon: ListChecks,
        description: "Standardized response procedures, prerequisites, and risk guidance",
        zone: "respond",
        status: "active-demo",
        scheduledPhase: "Phase 7",
      },
      {
        id: "respond-approvals",
        name: "Action Approval",
        route: "/respond/approvals",
        icon: CheckSquare,
        description: "Human-in-the-loop authorization queue for disruptive response actions",
        zone: "respond",
        status: "active-demo",
        scheduledPhase: "Phase 7",
      },
      {
        id: "respond-alerts",
        name: "Alert Center",
        route: "/respond/alerts",
        icon: AlertOctagon,
        description: "Alert acknowledgement, assignment, grouping, and resolution",
        zone: "respond",
        status: "active-demo",
        scheduledPhase: "Phase 7",
      },
    ],
  },
  {
    id: "insights",
    code: "05",
    label: "INSIGHTS",
    summary: "Threat intelligence, reports, model metrics, and analytics",
    defaultRoute: "/insights/intelligence",
    items: [
      {
        id: "insights-intelligence",
        name: "Threat Intelligence",
        route: "/insights/intelligence",
        icon: Globe,
        description: "Verified IP, domain, and hash indicators with source provenance",
        zone: "insights",
        status: "active-demo",
        scheduledPhase: "Phase 8",
      },
      {
        id: "insights-reports",
        name: "Security Reports",
        route: "/insights/reports",
        icon: FileSpreadsheet,
        description: "Periodic security, traffic, anomaly, and incident reports (CSV/PDF)",
        zone: "insights",
        status: "active-demo",
        scheduledPhase: "Phase 8",
      },
      {
        id: "insights-model-performance",
        name: "Model Performance",
        route: "/insights/model-performance",
        icon: Gauge,
        description: "Evaluated precision, recall, F1, ROC-AUC, and confusion matrices",
        zone: "insights",
        status: "active-demo",
        scheduledPhase: "Phase 8",
      },
      {
        id: "insights-analytics",
        name: "Analytics",
        route: "/insights/analytics",
        icon: BarChart3,
        description: "Longitudinal traffic trends, threat distributions, and incident metrics",
        zone: "insights",
        status: "active-demo",
        scheduledPhase: "Phase 8",
      },
    ],
  },
];

export const ADMINISTRATION_ZONE: ZoneConfig = {
  id: "administration",
  code: "ADM",
  label: "ADMINISTRATION",
  summary: "Users, system configuration, and audit trail",
  defaultRoute: "/administration",
  items: [
    {
      id: "admin-users",
      name: "User Management",
      route: "/administration",
      icon: Users,
      description: "Account directory, role-based access control, and organization scope",
      zone: "administration",
      status: "active-demo",
      scheduledPhase: "Phase 8 / Phase 10",
    },
    {
      id: "admin-settings",
      name: "System Settings",
      route: "/administration/settings",
      icon: Settings,
      description: "Data sources, retention policies, and security configuration",
      zone: "administration",
      status: "active-demo",
      scheduledPhase: "Phase 8",
    },
    {
      id: "admin-audit-logs",
      name: "Audit Logs",
      route: "/administration/audit-logs",
      icon: GitBranch,
      description: "Immutable record of administrative and analyst actions",
      zone: "administration",
      status: "active-demo",
      scheduledPhase: "Phase 8 / Phase 10",
    },
  ],
};

export const ALL_ZONES: ZoneConfig[] = [...PRIMARY_ZONES, ADMINISTRATION_ZONE];
export const ALL_NAV_ITEMS: NavItem[] = ALL_ZONES.flatMap((z) => z.items);

export function getZoneByPath(pathname: string): ZoneConfig {
  const matched = ALL_ZONES.find((zone) =>
    zone.items.some((item) => pathname === item.route || pathname.startsWith(`${item.route}/`)),
  );
  if (matched) return matched;
  if (pathname.startsWith("/administration")) return ADMINISTRATION_ZONE;
  return PRIMARY_ZONES[0];
}

export function getNavItemByPath(pathname: string): NavItem | undefined {
  return ALL_NAV_ITEMS.find((item) => item.route === pathname);
}
