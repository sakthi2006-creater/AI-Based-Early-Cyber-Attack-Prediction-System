import * as React from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { ALL_NAV_ITEMS } from "@/app/navigation/registry";
import { MissionControlShell } from "@/components/layout/MissionControlShell";
import { LoadingState, PageContainer } from "@/components/foundation";

const CommandOverviewPage = React.lazy(() => import("@/pages/watch/CommandOverviewPage"));
const LiveNetworkPage = React.lazy(() => import("@/pages/watch/LiveNetworkPage"));
const NetworkTopologyPage = React.lazy(() => import("@/pages/watch/NetworkTopologyPage"));
const TrafficStreamsPage = React.lazy(() => import("@/pages/watch/TrafficStreamsPage"));
const DetectOverviewPage = React.lazy(() => import("@/pages/detect/DetectOverviewPage"));
const AnomalyQueuePage = React.lazy(() => import("@/pages/detect/AnomalyQueuePage"));
const AttackClassificationPage = React.lazy(() => import("@/pages/detect/AttackClassificationPage"));
const MlLaboratoryPage = React.lazy(() => import("@/pages/detect/MlLaboratoryPage"));
const TrafficExplorerPage = React.lazy(() => import("@/pages/trace/TrafficExplorerPage"));
const IpInvestigationPage = React.lazy(() => import("@/pages/trace/IpInvestigationPage"));
const AttackTimelinePage = React.lazy(() => import("@/pages/trace/AttackTimelinePage"));
const EvidenceCenterPage = React.lazy(() => import("@/pages/trace/EvidenceCenterPage"));
const IncidentCasesPage = React.lazy(() => import("@/pages/respond/IncidentCasesPage"));
const ResponsePlaybooksPage = React.lazy(() => import("@/pages/respond/ResponsePlaybooksPage"));
const ActionApprovalPage = React.lazy(() => import("@/pages/respond/ActionApprovalPage"));
const AlertCenterPage = React.lazy(() => import("@/pages/respond/AlertCenterPage"));
const ThreatIntelligencePage = React.lazy(() => import("@/pages/insights/ThreatIntelligencePage"));
const SecurityReportsPage = React.lazy(() => import("@/pages/insights/SecurityReportsPage"));
const ModelPerformancePage = React.lazy(() => import("@/pages/insights/ModelPerformancePage"));
const AnalyticsPage = React.lazy(() => import("@/pages/insights/AnalyticsPage"));
const UserProfilePage = React.lazy(() => import("@/pages/administration/UserProfilePage"));
const SystemSettingsPage = React.lazy(() => import("@/pages/administration/SystemSettingsPage"));
const AuditLogsPage = React.lazy(() => import("@/pages/administration/AuditLogsPage"));
const LoginPage = React.lazy(() => import("@/pages/auth/LoginPage"));
const FoundationWorkspacePage = React.lazy(() => import("@/pages/FoundationWorkspacePage"));
const NotFound = React.lazy(() => import("@/pages/NotFound"));

const IMPLEMENTED_ROUTES = new Set([
  "/watch/overview",
  "/watch/live-network",
  "/watch/topology",
  "/watch/traffic",
  "/detect/overview",
  "/detect/anomalies",
  "/detect/classification",
  "/detect/ml-lab",
  "/trace/explorer",
  "/trace/ip-investigation",
  "/trace/timeline",
  "/trace/evidence",
  "/respond/incidents",
  "/respond/playbooks",
  "/respond/approvals",
  "/respond/alerts",
  "/insights/intelligence",
  "/insights/reports",
  "/insights/model-performance",
  "/insights/analytics",
  "/administration",
  "/administration/settings",
  "/administration/audit-logs",
]);

const FOUNDATION_ROUTES = ALL_NAV_ITEMS.filter((item) => !IMPLEMENTED_ROUTES.has(item.route));

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/watch/overview" replace />} />
      <Route
        path="/login"
        element={
          <React.Suspense
            fallback={
              <PageContainer>
                <LoadingState label="Loading sign-in..." />
              </PageContainer>
            }
          >
            <LoginPage />
          </React.Suspense>
        }
      />
      <Route element={<MissionControlShell />}>
        <Route path="/watch/overview" element={<CommandOverviewPage />} />
        <Route path="/watch/live-network" element={<LiveNetworkPage />} />
        <Route path="/watch/topology" element={<NetworkTopologyPage />} />
        <Route path="/watch/traffic" element={<TrafficStreamsPage />} />
        <Route path="/detect/overview" element={<DetectOverviewPage />} />
        <Route path="/detect/anomalies" element={<AnomalyQueuePage />} />
        <Route path="/detect/classification" element={<AttackClassificationPage />} />
        <Route path="/detect/ml-lab" element={<MlLaboratoryPage />} />
        <Route path="/trace/explorer" element={<TrafficExplorerPage />} />
        <Route path="/trace/ip-investigation" element={<IpInvestigationPage />} />
        <Route path="/trace/timeline" element={<AttackTimelinePage />} />
        <Route path="/trace/evidence" element={<EvidenceCenterPage />} />
        <Route path="/respond/incidents" element={<IncidentCasesPage />} />
        <Route path="/respond/playbooks" element={<ResponsePlaybooksPage />} />
        <Route path="/respond/approvals" element={<ActionApprovalPage />} />
        <Route path="/respond/alerts" element={<AlertCenterPage />} />
        <Route path="/insights/intelligence" element={<ThreatIntelligencePage />} />
        <Route path="/insights/reports" element={<SecurityReportsPage />} />
        <Route path="/insights/model-performance" element={<ModelPerformancePage />} />
        <Route path="/insights/analytics" element={<AnalyticsPage />} />
        <Route path="/administration" element={<UserProfilePage />} />
        <Route path="/administration/settings" element={<SystemSettingsPage />} />
        <Route path="/administration/audit-logs" element={<AuditLogsPage />} />
        {FOUNDATION_ROUTES.map((item) => (
          <Route key={item.id} path={item.route} element={<FoundationWorkspacePage />} />
        ))}
      </Route>
      <Route
        path="*"
        element={
          <React.Suspense
            fallback={
              <PageContainer>
                <LoadingState label="Loading..." />
              </PageContainer>
            }
          >
            <NotFound />
          </React.Suspense>
        }
      />
    </Routes>
  );
}
