import json
from pathlib import Path
from xml.sax.saxutils import escape
from zipfile import ZIP_DEFLATED, ZipFile

from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import inch
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer

ROOT = Path("private/products")
SOURCE = ROOT / "source"
CONTENT = json.loads((SOURCE / "guide-content.json").read_text())
NAVY = colors.HexColor("#10284B")
BLUE = colors.HexColor("#1265A8")
SLATE = colors.HexColor("#35445A")
SUPPORT = "contact@kk-procurement-solutions.com"
LICENSE = f"""KK PROCUREMENT SOLUTIONS
Commercial end-user license | Policy version 2026-12-14

KK Procurement Solutions grants the purchaser a perpetual, nonexclusive
license to use and adapt the purchased files for internal business purposes
within one legal entity. Employees and contractors may use working copies
solely for that entity's internal work. You may share your own results with
business partners. Reselling, sublicensing, publishing or distributing the
workbook, formulas or guide as a template is prohibited. KK Procurement
Solutions retains ownership of the original files.

Contact support with the order reference if a file is inaccessible,
materially defective or purchased twice. Refund and cancellation rights
provided by applicable law apply. A full refund ends the license for
the refunded files and disables future downloads. A partial refund preserves
access. Downloads are suspended if a payment dispute is opened. Save a
local copy within 30 days of payment verification.

Workbook estimates reflect your inputs and are for business planning.
Validate financial assumptions, exchange rates, customs valuation and
duty obligations independently.

Support: {SUPPORT}
Policy: https://kk-procurement-solutions.com/products/policies
"""

STYLES = {
    "brand": ParagraphStyle("brand", fontName="Helvetica-Bold", fontSize=10, leading=13, textColor=BLUE),
    "title": ParagraphStyle("title", fontName="Helvetica-Bold", fontSize=25, leading=29, textColor=NAVY, spaceAfter=9),
    "context": ParagraphStyle("context", fontName="Helvetica", fontSize=10, leading=14, textColor=SLATE, spaceAfter=17),
    "step": ParagraphStyle("step", fontName="Helvetica-Bold", fontSize=11, leading=14, textColor=NAVY, spaceBefore=10, spaceAfter=3, keepWithNext=True),
    "body": ParagraphStyle("body", fontName="Helvetica", fontSize=10.5, leading=14.5, textColor=SLATE),
}

def para(text, style):
    return Paragraph(escape(text).replace("–", "-").replace("−", "-").replace("×", "x"), STYLES[style])

def footer(canvas, doc):
    canvas.setStrokeColor(colors.HexColor("#C6D8E8"))
    canvas.line(49, 49, 563, 49)
    canvas.setFillColor(SLATE)
    canvas.setFont("Helvetica", 9)
    canvas.drawString(49, 34, SUPPORT)
    canvas.drawRightString(563, 34, f"{doc.page}")

def build_guide(slug, data):
    destination = SOURCE / f"{slug}-quick-start.pdf"
    doc = SimpleDocTemplate(str(destination), pagesize=(612,792), rightMargin=49, leftMargin=49,
                            topMargin=49, bottomMargin=65, author="KK Procurement Solutions",
                            title=f"{data['title']} Quick Start")
    story = [
        para("KK PROCUREMENT SOLUTIONS  /  QUICK START", "brand"),
        Spacer(1, 7),
        para(data["title"], "title"),
        para("Version 1.0.1  |  December 14, 2026", "context"),
        para("Open the example first to see fictional data in use. Then save a working copy of the clean workbook. Amber cells accept inputs. Light blue cells calculate results. Keep automatic calculation on.", "body"),
    ]
    for heading, text in data["steps"]:
        story.extend([para(heading, "step"), para(text, "body")])
    story.extend([para("Compatibility and review", "step"), para(
        "Designed for Microsoft 365 desktop Excel and Excel 2021 or later. The .xlsx files use no macros or external connections. Review flagged inputs and independently verify assumptions before using results for business decisions.", "body")])
    doc.build(story, onFirstPage=footer, onLaterPages=footer)
    return destination

files = {}
for slug, product in CONTENT.items():
    files[slug] = [SOURCE / f"{slug}-{variant}.xlsx" for variant in ("clean", "example")] + [build_guide(slug, product)]
    with ZipFile(ROOT / f"{slug}.zip", "w", ZIP_DEFLATED) as archive:
        for file in files[slug]:
            archive.write(file, file.name)
        archive.writestr("Commercial-End-User-License.txt", LICENSE)

with ZipFile(ROOT / "complete-procurement-toolkit.zip", "w", ZIP_DEFLATED) as archive:
    for slug, items in files.items():
        for file in items:
            archive.write(file, f"{slug}/{file.name}")
    archive.writestr("Commercial-End-User-License.txt", LICENSE)
