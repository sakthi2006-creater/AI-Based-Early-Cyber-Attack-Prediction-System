from __future__ import annotations

import html
import io

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.pdfgen import canvas
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from app.reporting.schemas import ReportPreviewResponse

MAX_PDF_TABLE_ROWS = 200


class _NumberedCanvas(canvas.Canvas):
    def __init__(self, *args, **kwargs) -> None:  # type: ignore[no-untyped-def]
        super().__init__(*args, **kwargs)
        self._saved_page_states: list[dict] = []

    def showPage(self) -> None:
        self._saved_page_states.append(dict(self.__dict__))
        self._startPage()

    def save(self) -> None:
        total = len(self._saved_page_states)
        for state in self._saved_page_states:
            self.__dict__.update(state)
            self._draw_footer(total)
            super().showPage()
        super().save()

    def _draw_footer(self, page_count: int) -> None:
        self.saveState()
        self.setFont("Helvetica", 8)
        self.setFillColor(colors.HexColor("#5B6B82"))
        self.drawString(14 * mm, 8 * mm, "CYBERSHIELD AI 2.0 — Evidence-Based Security Report (Not an official compliance certification)")
        self.drawRightString(self._pagesize[0] - 14 * mm, 8 * mm, f"Page {self._pageNumber} of {page_count}")
        self.restoreState()


def _safe(text: object) -> str:
    return html.escape(str(text if text is not None else ""))


def render_pdf_bytes(report: ReportPreviewResponse) -> bytes:
    """Render a multi-page vector PDF purely in memory (no temp files leaked on disk)."""
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=landscape(A4),
        leftMargin=14 * mm,
        rightMargin=14 * mm,
        topMargin=14 * mm,
        bottomMargin=16 * mm,
        title=f"CYBERSHIELD AI 2.0 — {report.title}",
        author="CYBERSHIELD AI 2.0",
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle("CSTitle", parent=styles["Heading1"], textColor=colors.HexColor("#0B1220"), fontSize=16, spaceAfter=2)
    sub_style = ParagraphStyle("CSSub", parent=styles["Normal"], textColor=colors.HexColor("#334155"), fontSize=8.5, spaceAfter=6)
    sec_style = ParagraphStyle("CSSec", parent=styles["Heading2"], textColor=colors.HexColor("#1E3A8A"), fontSize=11, spaceBefore=8, spaceAfter=4)
    cell_style = ParagraphStyle("CSCell", parent=styles["Normal"], fontSize=7, leading=8.5, textColor=colors.HexColor("#111827"))
    head_style = ParagraphStyle("CSHead", parent=styles["Normal"], fontSize=7.2, leading=8.5, textColor=colors.white, fontName="Helvetica-Bold")
    note_style = ParagraphStyle("CSNote", parent=styles["Normal"], fontSize=7.5, leading=10, textColor=colors.HexColor("#475569"))

    story: list = [
        Paragraph(f"CYBERSHIELD AI 2.0 — {_safe(report.title)}", title_style),
        Paragraph(
            f"<b>Report ID:</b> {_safe(report.report_id)} &nbsp;|&nbsp; "
            f"<b>Generated:</b> {_safe(report.generated_at)} &nbsp;|&nbsp; "
            f"<b>Timezone:</b> {_safe(report.reporting_timezone)} &nbsp;|&nbsp; "
            f"<b>Range:</b> {_safe(report.date_range_label)} &nbsp;|&nbsp; "
            f"<b>Provenance:</b> {_safe(report.provenance)}",
            sub_style,
        ),
    ]

    if report.filters_applied:
        flt = ", ".join(f"{k}={v}" for k, v in report.filters_applied.items())
        story.append(Paragraph(f"<b>Active Filters:</b> {_safe(flt)}", sub_style))

    # Executive summary metrics
    for sec in report.sections:
        story.append(Paragraph(_safe(sec.heading), sec_style))
        if sec.metrics:
            m_data = [[Paragraph(_safe(m.label), head_style) for m in sec.metrics],
                      [Paragraph(f"<b>{_safe(m.value)}</b>", cell_style) for m in sec.metrics]]
            avail_w = doc.width
            col_w = avail_w / max(1, len(sec.metrics))
            m_tbl = Table(m_data, colWidths=[col_w] * len(sec.metrics))
            m_tbl.setStyle(TableStyle([
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#141F33")),
                ("BACKGROUND", (0, 1), (-1, 1), colors.HexColor("#F1F5F9")),
                ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#CBD5E1")),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ]))
            story.append(m_tbl)

    # Detailed rows table with repeated header rows
    story.append(Paragraph(f"Detailed Records ({min(len(report.rows), MAX_PDF_TABLE_ROWS)} of {report.total_rows})", sec_style))
    if report.columns and report.rows:
        display_rows = report.rows[:MAX_PDF_TABLE_ROWS]
        col_count = len(report.columns)
        col_w = doc.width / col_count
        tbl_data = [[Paragraph(_safe(c), head_style) for c in report.columns]]
        for r in display_rows:
            tbl_data.append([Paragraph(_safe(r.get(c, ""))[:140], cell_style) for c in report.columns])
        tbl = Table(tbl_data, colWidths=[col_w] * col_count, repeatRows=1)
        tbl.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1B2A43")),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F8FAFC")]),
            ("GRID", (0, 0), (-1, -1), 0.35, colors.HexColor("#CBD5E1")),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("TOPPADDING", (0, 0), (-1, -1), 3),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
        ]))
        story.append(tbl)
    else:
        story.append(Paragraph("No persisted records matched the selected report filters.", note_style))

    # Limitations & unavailable metrics
    story.append(Spacer(1, 6))
    story.append(Paragraph("Limitations & Provenance Notes", sec_style))
    for lim in report.limitations:
        story.append(Paragraph(f"• {_safe(lim)}", note_style))
    if report.unavailable_metrics:
        story.append(Paragraph(f"<b>Unavailable Metrics (INSUFFICIENT DATA):</b> {_safe(', '.join(report.unavailable_metrics))}", note_style))

    doc.build(story, canvasmaker=_NumberedCanvas)
    return buf.getvalue()
