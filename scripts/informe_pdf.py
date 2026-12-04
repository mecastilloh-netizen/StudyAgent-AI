"""Exporta el contenido del informe DOCX a PDF respetando sus saltos de página."""
from io import BytesIO
from pathlib import Path
from xml.sax.saxutils import escape

from docx import Document
from docx.table import Table as WordTable
from docx.text.paragraph import Paragraph as WordParagraph
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import cm
from reportlab.pdfgen.canvas import Canvas
from reportlab.platypus import Image, KeepInFrame, Paragraph, Spacer, Table, TableStyle


folder = Path(__file__).resolve().parents[1] / "docs" / "informe"
document = Document(folder / "StudyAgent AI.docx")
pdf = Canvas(str(folder / "StudyAgent AI.pdf"), pagesize=A4)
pdf.setTitle("StudyAgent AI — Caso de estudio de inteligencia artificial agéntica")
pdf.setAuthor("StudyAgent AI")
width, height = A4
left = 2.3 * cm
available = width - 2 * left
green = colors.HexColor("#235341")


def style(name, size, font="Helvetica", color="#263830", leading=None):
    return ParagraphStyle(name, fontName=font, fontSize=size, leading=leading or size * 1.24,
                          textColor=colors.HexColor(color), spaceAfter=5, splitLongWords=1)


styles = {
    "Normal": style("Cuerpo", 10.7),
    "Heading 1": style("Sección", 22, "Helvetica-Bold", "#204D3B"),
    "Heading 2": style("Apartado", 14, "Helvetica-Bold", "#315B49"),
    "Title": style("Título", 34, "Helvetica-Bold"),
    "Subtitle": style("Subtítulo", 14, color="#52695D"),
}
caption = style("Pie", 8.8, "Helvetica-Oblique", "#466150")
pages = [[]]
for node in document.element.body:
    if node.tag.endswith("}p"):
        para = WordParagraph(node, document)
        if node.xpath('.//w:br[@w:type="page"]'):
            pages.append([])
            continue
        for blip in node.xpath(".//a:blip"):
            rid = blip.get("{http://schemas.openxmlformats.org/officeDocument/2006/relationships}embed")
            extent = node.xpath(".//wp:extent")[0]
            pic = Image(BytesIO(document.part.related_parts[rid].blob),
                        width=int(extent.get("cx")) / 12700, height=int(extent.get("cy")) / 12700)
            pic.hAlign = "CENTER"
            pages[-1].extend([pic, Spacer(1, 5)])
        if para.text.strip():
            fmt = styles.get(para.style.name, styles["Normal"])
            if para.runs and all(r.italic for r in para.runs):
                fmt = caption
            if para.style.name.startswith("Heading") and pages[-1]:
                pages[-1].append(Spacer(1, 5))
            pages[-1].append(Paragraph(escape(para.text), fmt))
    elif node.tag.endswith("}tbl"):
        table = WordTable(node, document)
        widths = [c.width.pt for c in table.columns]
        rows = []
        for i, row in enumerate(table.rows):
            fmt = style("Celda", 9, "Helvetica" if i else "Helvetica-Bold",
                        "#263830" if i else "#FFFFFF")
            rows.append([Paragraph(escape(cell.text), fmt) for cell in row.cells])
        block = Table(rows, colWidths=[available * w / sum(widths) for w in widths])
        block.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), green),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.HexColor("#EBF1EB"), colors.HexColor("#F7F9F5")]),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("TOPPADDING", (0, 0), (-1, -1), 4),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ]))
        pages[-1].extend([block, Spacer(1, 6)])

for number, contents in enumerate(pages, 1):
    section = KeepInFrame(available, height - 4 * cm, contents, mode="shrink")
    _, used = section.wrapOn(pdf, available, height - 4 * cm)
    section.drawOn(pdf, left, height - 2 * cm - used)
    pdf.setFont("Helvetica", 9)
    pdf.setFillColor(green)
    pdf.drawRightString(width - left, cm, f"StudyAgent AI    ·    {number}")
    pdf.showPage()
pdf.save()
print(f"{len(pages)} páginas exportadas")
