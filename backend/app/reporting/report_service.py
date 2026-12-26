from __future__ import annotations

import json
import uuid
from collections import Counter, defaultdict
from typing import Any

from sqlalchemy import desc, or_, select
from sqlalchemy.orm import Session

from app.core.auth import AuthContext
from app.core.rbac import role_has_permission
from app.db.base import utc_now
from app.db.models import (
    ActionApprovalRequest,
    AuditLog,
    EvidenceItem,
    Incident,
    IngestionBatch,
    MLPrediction,
    NetworkFlow,
    PlaybookSession,
    SecurityAlert,
)
from app.reporting.schemas import (
    Granularity,
    ReportCategoryMeta,
    ReportMetric,
    ReportPreviewResponse,
    ReportRequest,
    ReportSection,
)
from app.reporting.timezone import bucket_key, format_local, resolve_timezone, to_utc_bounds

REPORT_CATEGORIES: list[ReportCategoryMeta] = [
    ReportCategoryMeta(id="security-overview", label="Security Overview Report", description="Cross-workspace snapshot of persisted flows, alerts, incidents, evidence, and approvals."),
    ReportCategoryMeta(id="detection-activity", label="Detection Activity Report", description="Rule-based findings, ML anomaly predictions, and Suricata alerts grouped by source and severity."),
    ReportCategoryMeta(id="incident-summary", label="Incident Summary Report", description="Persisted incident lifecycle and severity distribution."),
    ReportCategoryMeta(id="alert-triage", label="Alert Triage Report", description="Security alert triage status, correlation groups, and occurrence counts."),
    ReportCategoryMeta(id="network-traffic", label="Network Traffic Report", description="Persisted flow volume, inbound/outbound bytes, protocol mix, and batch provenance."),
    ReportCategoryMeta(id="investigation-evidence", label="Investigation & Evidence Report", description="Collected evidence items and linked incident references."),
    ReportCategoryMeta(id="response-workflow", label="Response Workflow Report", description="Playbook session progress and human approval workflow decisions (no auto-execution)."),
]

COMMON_LIMITATIONS = [
    "Generated from PostgreSQL-persisted records only; no fabricated or simulated metrics are included.",
    "Not an official compliance audit, legal attestation, or production certification document.",
    "Network observations and anomaly scores are NOT confirmed attacks without analyst verification.",
]
UNAVAILABLE_METRICS = [
    "MTTD / MTTR (INSUFFICIENT DATA)",
    "Financial impact (INSUFFICIENT DATA)",
    "Blocked IP count (NO AUTOMATIC BLOCKING IMPLEMENTED)",
    "Supervised model accuracy/F1 (NO LABELED TRAINING DATA AVAILABLE)",
]


def _can_see_all(auth: AuthContext) -> bool:
    return role_has_permission(auth.role_name, "ingestion:manage")


def _filtered_alerts(db: Session, auth: AuthContext, start_utc: Any, end_utc: Any, req: ReportRequest) -> list[SecurityAlert]:
    stmt = select(SecurityAlert)
    if not _can_see_all(auth):
        stmt = stmt.where(or_(SecurityAlert.owner_id.is_(None), SecurityAlert.owner_id == auth.user.id))
    if start_utc is not None:
        stmt = stmt.where(SecurityAlert.first_seen_at >= start_utc)
    if end_utc is not None:
        stmt = stmt.where(SecurityAlert.first_seen_at < end_utc)
    if req.severity:
        stmt = stmt.where(SecurityAlert.severity == req.severity.lower())
    if req.source_kind:
        stmt = stmt.where(SecurityAlert.source_kind == req.source_kind)
    if req.alert_status:
        stmt = stmt.where(SecurityAlert.status == req.alert_status)
    if req.protocol:
        stmt = stmt.where(SecurityAlert.protocol == req.protocol.upper())
    return list(db.execute(stmt.order_by(desc(SecurityAlert.last_seen_at)).limit(2000)).scalars().all())


def _filtered_flows(db: Session, auth: AuthContext, start_utc: Any, end_utc: Any, req: ReportRequest) -> list[NetworkFlow]:
    stmt = select(NetworkFlow)
    if not _can_see_all(auth):
        user_batches = select(IngestionBatch.id).where(IngestionBatch.uploaded_by == auth.user.id)
        stmt = stmt.where(NetworkFlow.batch_pk.in_(user_batches))
    if req.batch_id:
        b = db.execute(select(IngestionBatch).where(IngestionBatch.batch_id == req.batch_id)).scalar_one_or_none()
        if b is None:
            return []
        stmt = stmt.where(NetworkFlow.batch_pk == b.id)
    if start_utc is not None:
        stmt = stmt.where(NetworkFlow.timestamp >= start_utc)
    if end_utc is not None:
        stmt = stmt.where(NetworkFlow.timestamp < end_utc)
    if req.protocol:
        stmt = stmt.where(NetworkFlow.protocol == req.protocol.upper())
    return list(db.execute(stmt.order_by(desc(NetworkFlow.timestamp)).limit(2000)).scalars().all())


def _filtered_incidents(db: Session, start_utc: Any, end_utc: Any, req: ReportRequest) -> list[Incident]:
    stmt = select(Incident)
    if start_utc is not None:
        stmt = stmt.where(Incident.created_at >= start_utc)
    if end_utc is not None:
        stmt = stmt.where(Incident.created_at < end_utc)
    if req.severity:
        stmt = stmt.where(Incident.severity == req.severity.lower())
    if req.incident_status:
        stmt = stmt.where(Incident.status == req.incident_status)
    return list(db.execute(stmt.order_by(desc(Incident.updated_at)).limit(2000)).scalars().all())


def build_report(db: Session, auth: AuthContext, req: ReportRequest) -> ReportPreviewResponse:
    tz_name, tz = resolve_timezone(req.timezone)
    start_utc, end_utc = to_utc_bounds(req.start_date, req.end_date, tz)
    now_label = format_local(utc_now(), tz, tz_name)
    range_label = f"{req.start_date or 'Beginning'} → {req.end_date or 'Present'} ({tz_name})"
    meta = next(c for c in REPORT_CATEGORIES if c.id == req.category)
    applied = {
        k: v
        for k, v in {
            "severity": req.severity,
            "source_kind": req.source_kind,
            "incident_status": req.incident_status,
            "alert_status": req.alert_status,
            "protocol": req.protocol,
            "batch_id": req.batch_id,
        }.items()
        if v
    }

    report_id = f"RPT-{req.category.upper().replace('-', '')[:8]}-{uuid.uuid4().hex[:6].upper()}"
    sections: list[ReportSection] = []
    columns: list[str] = []
    all_rows: list[dict[str, Any]] = []

    if req.category in {"security-overview", "detection-activity", "alert-triage"}:
        alerts = _filtered_alerts(db, auth, start_utc, end_utc, req)
        if req.category == "security-overview":
            flows = _filtered_flows(db, auth, start_utc, end_utc, req)
            incidents = _filtered_incidents(db, start_utc, end_utc, req)
            ev_count = len(db.execute(select(EvidenceItem.id)).all())
            ap_count = len(db.execute(select(ActionApprovalRequest.id)).all())
            sections = [
                ReportSection(heading="Executive Summary (PostgreSQL Persisted)", metrics=[
                    ReportMetric(label="Network Flows", value=str(len(flows))),
                    ReportMetric(label="Unique Alerts", value=str(len(alerts))),
                    ReportMetric(label="Total Occurrences", value=str(sum(a.occurrence_count for a in alerts))),
                    ReportMetric(label="Incidents", value=str(len(incidents))),
                    ReportMetric(label="Evidence Items", value=str(ev_count)),
                    ReportMetric(label="Approval Requests", value=str(ap_count)),
                ]),
            ]
            columns = ["alert_id", "correlation_group_id", "source_kind", "severity", "status", "source_ip", "dest_ip", "occurrences", "first_seen"]
            all_rows = [
                {
                    "alert_id": a.alert_id,
                    "correlation_group_id": a.correlation_group_id,
                    "source_kind": a.source_kind,
                    "severity": a.severity,
                    "status": a.status,
                    "source_ip": a.source_ip or "",
                    "dest_ip": a.dest_ip or "",
                    "occurrences": a.occurrence_count,
                    "first_seen": format_local(a.first_seen_at, tz, tz_name),
                }
                for a in alerts
            ]
        elif req.category == "detection-activity":
            by_kind = Counter(a.source_kind for a in alerts)
            by_sev = Counter(a.severity for a in alerts)
            sections = [
                ReportSection(heading="Alerts by Source Kind", metrics=[
                    ReportMetric(label="Rule-Based Baseline", value=str(by_kind.get("rule_based_baseline", 0))),
                    ReportMetric(label="ML Isolation Forest", value=str(by_kind.get("ml_isolation_forest", 0))),
                    ReportMetric(label="Suricata EVE", value=str(by_kind.get("suricata_eve", 0))),
                ]),
                ReportSection(heading="Alerts by Severity", metrics=[
                    ReportMetric(label="Critical", value=str(by_sev.get("critical", 0))),
                    ReportMetric(label="High", value=str(by_sev.get("high", 0))),
                    ReportMetric(label="Medium", value=str(by_sev.get("medium", 0))),
                    ReportMetric(label="Low", value=str(by_sev.get("low", 0))),
                ]),
            ]
            columns = ["alert_id", "source_kind", "rules", "severity", "source_ip", "dest_ip", "protocol", "provenance", "first_seen"]
            all_rows = [
                {
                    "alert_id": a.alert_id,
                    "source_kind": a.source_kind,
                    "rules": ";".join(json.loads(a.rule_ids_json or "[]")),
                    "severity": a.severity,
                    "source_ip": a.source_ip or "",
                    "dest_ip": a.dest_ip or "",
                    "protocol": a.protocol or "",
                    "provenance": a.provenance,
                    "first_seen": format_local(a.first_seen_at, tz, tz_name),
                }
                for a in alerts
            ]
        else:  # alert-triage
            by_status = Counter(a.status for a in alerts)
            sections = [
                ReportSection(heading="Triage Distribution (Unique Alerts)", metrics=[
                    ReportMetric(label=st, value=str(by_status.get(st, 0)))
                    for st in ["New", "Acknowledged", "In Progress", "Promoted", "Resolved", "False Positive"]
                ]),
            ]
            columns = ["alert_id", "status", "severity", "correlation_group_id", "occurrences", "source_ip", "dest_ip", "last_seen"]
            all_rows = [
                {
                    "alert_id": a.alert_id,
                    "status": a.status,
                    "severity": a.severity,
                    "correlation_group_id": a.correlation_group_id,
                    "occurrences": a.occurrence_count,
                    "source_ip": a.source_ip or "",
                    "dest_ip": a.dest_ip or "",
                    "last_seen": format_local(a.last_seen_at, tz, tz_name),
                }
                for a in alerts
            ]

    elif req.category == "incident-summary":
        incidents = _filtered_incidents(db, start_utc, end_utc, req)
        by_st = Counter(i.status for i in incidents)
        sections = [
            ReportSection(heading="Incident Lifecycle", metrics=[
                ReportMetric(label=st, value=str(by_st.get(st, 0)))
                for st in ["Open", "Investigating", "Contained", "Resolved", "Closed"]
            ]),
        ]
        columns = ["incident_id", "title", "severity", "status", "related_ips", "created_at", "updated_at"]
        all_rows = [
            {
                "incident_id": i.incident_id,
                "title": i.title,
                "severity": i.severity,
                "status": i.status,
                "related_ips": ";".join(json.loads(i.related_ips_json or "[]")),
                "created_at": format_local(i.created_at, tz, tz_name),
                "updated_at": format_local(i.updated_at, tz, tz_name),
            }
            for i in incidents
        ]

    elif req.category == "network-traffic":
        flows = _filtered_flows(db, auth, start_utc, end_utc, req)
        b_in = sum(f.bytes_in or 0 for f in flows)
        b_out = sum(f.bytes_out or 0 for f in flows)
        proto_counts = Counter(f.protocol for f in flows)
        sections = [
            ReportSection(heading="Persisted Flow Summary", metrics=[
                ReportMetric(label="Flows", value=str(len(flows))),
                ReportMetric(label="Bytes In", value=str(b_in)),
                ReportMetric(label="Bytes Out", value=str(b_out)),
                ReportMetric(label="Unique Protocols", value=str(len(proto_counts))),
            ]),
        ]
        columns = ["flow_id", "source_ip", "dest_ip", "dest_port", "protocol", "bytes_in", "bytes_out", "provenance", "timestamp"]
        all_rows = [
            {
                "flow_id": f.flow_id,
                "source_ip": f.source_ip,
                "dest_ip": f.dest_ip,
                "dest_port": f.dest_port if f.dest_port is not None else "",
                "protocol": f.protocol,
                "bytes_in": f.bytes_in if f.bytes_in is not None else 0,
                "bytes_out": f.bytes_out if f.bytes_out is not None else 0,
                "provenance": f.provenance,
                "timestamp": format_local(f.timestamp, tz, tz_name),
            }
            for f in flows
        ]

    elif req.category == "investigation-evidence":
        ev_stmt = select(EvidenceItem)
        if start_utc is not None:
            ev_stmt = ev_stmt.where(EvidenceItem.created_at >= start_utc)
        if end_utc is not None:
            ev_stmt = ev_stmt.where(EvidenceItem.created_at < end_utc)
        ev_rows = list(db.execute(ev_stmt.order_by(desc(EvidenceItem.created_at)).limit(2000)).scalars().all())
        inc_pks = {e.incident_pk for e in ev_rows if e.incident_pk}
        inc_map = (
            {pk: pid for pk, pid in db.execute(select(Incident.id, Incident.incident_id).where(Incident.id.in_(inc_pks))).all()}
            if inc_pks
            else {}
        )
        sections = [
            ReportSection(heading="Evidence Collection", metrics=[
                ReportMetric(label="Total Evidence", value=str(len(ev_rows))),
                ReportMetric(label="Linked to Incidents", value=str(sum(1 for e in ev_rows if e.incident_pk))),
                ReportMetric(label="Standalone", value=str(sum(1 for e in ev_rows if not e.incident_pk))),
            ]),
        ]
        columns = ["evidence_id", "item_type", "record_id", "incident_ref", "provenance", "note", "created_at"]
        all_rows = [
            {
                "evidence_id": e.evidence_id,
                "item_type": e.item_type,
                "record_id": e.record_id,
                "incident_ref": inc_map.get(e.incident_pk, "") if e.incident_pk else "",
                "provenance": e.provenance,
                "note": e.note,
                "created_at": format_local(e.created_at, tz, tz_name),
            }
            for e in ev_rows
        ]

    else:  # response-workflow
        ap_stmt = select(ActionApprovalRequest)
        pb_stmt = select(PlaybookSession)
        if start_utc is not None:
            ap_stmt = ap_stmt.where(ActionApprovalRequest.created_at >= start_utc)
            pb_stmt = pb_stmt.where(PlaybookSession.started_at >= start_utc)
        if end_utc is not None:
            ap_stmt = ap_stmt.where(ActionApprovalRequest.created_at < end_utc)
            pb_stmt = pb_stmt.where(PlaybookSession.started_at < end_utc)
        approvals = list(db.execute(ap_stmt.order_by(desc(ActionApprovalRequest.created_at)).limit(2000)).scalars().all())
        playbooks = list(db.execute(pb_stmt.order_by(desc(PlaybookSession.started_at)).limit(2000)).scalars().all())
        by_ap = Counter(a.status for a in approvals)
        sections = [
            ReportSection(heading="Response Workflows (No Network Action Executed)", metrics=[
                ReportMetric(label="Playbook Sessions", value=str(len(playbooks))),
                ReportMetric(label="Approval Requests", value=str(len(approvals))),
                ReportMetric(label="Pending Review", value=str(by_ap.get("Pending Review", 0))),
                ReportMetric(label="Approved (Workflow)", value=str(by_ap.get("Approved", 0))),
                ReportMetric(label="Rejected", value=str(by_ap.get("Rejected", 0))),
            ]),
        ]
        columns = ["request_id", "incident_ref", "category", "status", "description", "reviewer_notes", "created_at"]
        all_rows = [
            {
                "request_id": a.request_id,
                "incident_ref": a.incident_ref,
                "category": a.category,
                "status": a.status,
                "description": a.description,
                "reviewer_notes": a.reviewer_notes,
                "created_at": format_local(a.created_at, tz, tz_name),
            }
            for a in approvals
        ]

    total = len(all_rows)
    paged = all_rows[req.offset : req.offset + req.limit]

    return ReportPreviewResponse(
        report_id=report_id,
        category=req.category,
        title=meta.label,
        generated_at=now_label,
        reporting_timezone=tz_name,
        date_range_label=range_label,
        filters_applied=applied,
        provenance="POSTGRESQL PERSISTED",
        sections=sections,
        columns=columns,
        rows=paged,
        total_rows=total,
        limit=req.limit,
        offset=req.offset,
        limitations=COMMON_LIMITATIONS,
        unavailable_metrics=UNAVAILABLE_METRICS,
    )


def compute_analytics_overview(
    db: Session,
    auth: AuthContext,
    *,
    tz_name: str,
    start_date: str | None,
    end_date: str | None,
    severity: str | None = None,
    source_kind: str | None = None,
    protocol: str | None = None,
) -> dict[str, Any]:
    resolved_name, tz = resolve_timezone(tz_name)
    start_utc, end_utc = to_utc_bounds(start_date, end_date, tz)
    dummy = ReportRequest(severity=severity, source_kind=source_kind, protocol=protocol)
    alerts = _filtered_alerts(db, auth, start_utc, end_utc, dummy)
    flows = _filtered_flows(db, auth, start_utc, end_utc, dummy)
    incidents = _filtered_incidents(db, start_utc, end_utc, dummy)
    preds = list(db.execute(select(MLPrediction)).scalars().all())
    ev_count = len(db.execute(select(EvidenceItem.id)).all())
    approvals = list(db.execute(select(ActionApprovalRequest)).scalars().all())
    playbooks = list(db.execute(select(PlaybookSession)).scalars().all())

    return {
        "provenance": "POSTGRESQL PERSISTED",
        "reporting_timezone": resolved_name,
        "date_range": {"start_date": start_date, "end_date": end_date},
        "counts": {
            "unique_alerts": len(alerts),
            "alert_occurrences": sum(a.occurrence_count for a in alerts),
            "correlation_groups": len({a.correlation_group_id for a in alerts}),
            "incidents": len(incidents),
            "network_flows": len(flows),
            "bytes_in": sum(f.bytes_in or 0 for f in flows),
            "bytes_out": sum(f.bytes_out or 0 for f in flows),
            "evidence_items": ev_count,
            "approval_requests": len(approvals),
            "playbook_sessions": len(playbooks),
            "ml_predictions": len(preds),
            "ml_anomalous_predictions": sum(1 for p in preds if p.prediction_label == "ANOMALOUS"),
        },
        "unavailable_metrics": UNAVAILABLE_METRICS,
    }


def compute_analytics_trends(
    db: Session,
    auth: AuthContext,
    *,
    tz_name: str,
    granularity: Granularity,
    start_date: str | None,
    end_date: str | None,
) -> dict[str, Any]:
    resolved_name, tz = resolve_timezone(tz_name)
    start_utc, end_utc = to_utc_bounds(start_date, end_date, tz)
    dummy = ReportRequest()
    alerts = _filtered_alerts(db, auth, start_utc, end_utc, dummy)
    flows = _filtered_flows(db, auth, start_utc, end_utc, dummy)
    incidents = _filtered_incidents(db, start_utc, end_utc, dummy)
    audit_rows = []
    if role_has_permission(auth.role_name, "audit:read"):
        a_stmt = select(AuditLog.timestamp)
        if start_utc is not None:
            a_stmt = a_stmt.where(AuditLog.timestamp >= start_utc)
        if end_utc is not None:
            a_stmt = a_stmt.where(AuditLog.timestamp < end_utc)
        audit_rows = list(db.execute(a_stmt.limit(5000)).scalars().all())

    buckets: dict[str, dict[str, int]] = defaultdict(lambda: {"alerts": 0, "flows": 0, "incidents": 0, "audit_events": 0})
    for a in alerts:
        buckets[bucket_key(a.first_seen_at, tz, granularity)]["alerts"] += 1
    for f in flows:
        buckets[bucket_key(f.timestamp, tz, granularity)]["flows"] += 1
    for i in incidents:
        buckets[bucket_key(i.created_at, tz, granularity)]["incidents"] += 1
    for ts in audit_rows:
        buckets[bucket_key(ts, tz, granularity)]["audit_events"] += 1

    series = [{"bucket": k, **buckets[k]} for k in sorted(buckets.keys())]
    return {
        "provenance": "POSTGRESQL PERSISTED",
        "reporting_timezone": resolved_name,
        "granularity": granularity,
        "series": series,
    }


def compute_analytics_distributions(
    db: Session,
    auth: AuthContext,
    *,
    tz_name: str,
    start_date: str | None,
    end_date: str | None,
    severity: str | None = None,
    source_kind: str | None = None,
) -> dict[str, Any]:
    resolved_name, tz = resolve_timezone(tz_name)
    start_utc, end_utc = to_utc_bounds(start_date, end_date, tz)
    dummy = ReportRequest(severity=severity, source_kind=source_kind)
    alerts = _filtered_alerts(db, auth, start_utc, end_utc, dummy)
    incidents = _filtered_incidents(db, start_utc, end_utc, dummy)
    approvals = list(db.execute(select(ActionApprovalRequest)).scalars().all())

    sev_c = Counter(a.severity for a in alerts)
    src_c = Counter(a.source_kind for a in alerts)
    triage_c = Counter(a.status for a in alerts)
    inc_c = Counter(i.status for i in incidents)
    inc_sev_c = Counter(i.severity for i in incidents)
    app_c = Counter(a.status for a in approvals)

    return {
        "provenance": "POSTGRESQL PERSISTED",
        "reporting_timezone": resolved_name,
        "alerts_by_severity": [{"key": k, "count": sev_c.get(k, 0)} for k in ["critical", "high", "medium", "low"]],
        "alerts_by_source_kind": [{"key": k, "count": src_c.get(k, 0)} for k in ["rule_based_baseline", "ml_isolation_forest", "suricata_eve"]],
        "alerts_by_status": [{"key": k, "count": triage_c.get(k, 0)} for k in ["New", "Acknowledged", "In Progress", "Promoted", "Resolved", "False Positive"]],
        "incidents_by_status": [{"key": k, "count": inc_c.get(k, 0)} for k in ["Open", "Investigating", "Contained", "Resolved", "Closed"]],
        "incidents_by_severity": [{"key": k, "count": inc_sev_c.get(k, 0)} for k in ["critical", "high", "medium", "low"]],
        "approvals_by_status": [{"key": k, "count": app_c.get(k, 0)} for k in ["Pending Review", "Approved", "Rejected", "Cancelled"]],
    }


def compute_analytics_network(
    db: Session,
    auth: AuthContext,
    *,
    tz_name: str,
    start_date: str | None,
    end_date: str | None,
    protocol: str | None = None,
) -> dict[str, Any]:
    resolved_name, tz = resolve_timezone(tz_name)
    start_utc, end_utc = to_utc_bounds(start_date, end_date, tz)
    dummy = ReportRequest(protocol=protocol)
    flows = _filtered_flows(db, auth, start_utc, end_utc, dummy)
    by_proto: dict[str, dict[str, Any]] = {}
    for f in flows:
        entry = by_proto.setdefault(f.protocol, {"protocol": f.protocol, "flows": 0, "bytes_in": 0, "bytes_out": 0})
        entry["flows"] += 1
        entry["bytes_in"] += f.bytes_in or 0
        entry["bytes_out"] += f.bytes_out or 0

    return {
        "provenance": "POSTGRESQL PERSISTED",
        "reporting_timezone": resolved_name,
        "total_flows": len(flows),
        "total_bytes_in": sum(f.bytes_in or 0 for f in flows),
        "total_bytes_out": sum(f.bytes_out or 0 for f in flows),
        "protocols": sorted(by_proto.values(), key=lambda x: -x["flows"]),
    }
