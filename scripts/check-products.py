"""Recalculate the shipped workbooks and independently check commercial cases."""
from concurrent.futures import ThreadPoolExecutor
from math import isclose
from pathlib import Path
from shutil import copy2
from subprocess import run
from tempfile import TemporaryDirectory, gettempdir
from zipfile import ZipFile

from openpyxl import load_workbook

ROOT = Path("private/products")
SOURCE = ROOT / "source"
RFQ = "rfq-supplier-comparison"
SAVINGS = "procurement-savings-tracker"
LANDED = "advanced-landed-cost-calculator"

def values(path):
    book = load_workbook(path, data_only=True, read_only=True)
    for sheet in book:
        for cells in sheet.iter_rows():
            for cell in cells:
                assert cell.data_type != "e", (path, sheet.title, cell.coordinate, cell.value)
    return book

def near(sheet, cell, expected):
    actual = sheet[cell].value
    assert isinstance(actual, (int, float)) and isclose(actual, expected, rel_tol=1e-9, abs_tol=1e-8), (sheet.title, cell, expected, actual)

def scenario(slug, input_dir, changes):
    book = load_workbook(SOURCE / f"{slug}-example.xlsx")
    for tab, cell, value in changes:
        book[tab][cell] = value
    book.save(input_dir / f"{slug}-scenario.xlsx")

def dashboards(out, slug):
    return [values(out / f"{slug}-{kind}.xlsx")["Dashboard"] for kind in ("example", "clean", "scenario")]

with TemporaryDirectory(prefix="kk-workbooks-", dir=Path("/tmp") if Path("/tmp").is_dir() else gettempdir()) as temp:
    temp = Path(temp)
    output = temp / "recalculated"
    output.mkdir()
    for product in (RFQ, SAVINGS, LANDED):
        for suffix in ("example", "clean"):
            path = SOURCE / f"{product}-{suffix}.xlsx"
            copy2(path, temp / path.name)
            with ZipFile(path) as xlsx:
                names = xlsx.namelist()
                assert any("/charts/chart" in n for n in names)
                assert not any(n.startswith(("xl/externalLinks", "xl/vbaProject")) for n in names)
        with ZipFile(ROOT / f"{product}.zip") as archive:
            assert archive.testzip() is None
            assert len(archive.namelist()) == 4
    with ZipFile(ROOT / "complete-procurement-toolkit.zip") as archive:
        assert archive.testzip() is None
        assert len(archive.namelist()) == 10

    scenario(RFQ, temp, [("Quotes", "J7", "Yes")])
    scenario(SAVINGS, temp, [("Monthly Actuals", "C7", 1)])
    scenario(LANDED, temp, [("Controls", "B6", -0.2), ("Cost Model", "N8", 2000), ("Cost Model", "O8", 0)])
    def recalculate(slug):
        profile = (temp / f"profile-{slug}").as_uri()
        run(["soffice", f"-env:UserInstallation={profile}", "--headless", "--convert-to", "xlsx",
             "--outdir", str(output), *(str(p) for p in sorted(temp.glob(f"{slug}-*.xlsx")))],
            check=True, timeout=240)

    with ThreadPoolExecutor(max_workers=3) as executor:
        list(executor.map(recalculate, (RFQ, SAVINGS, LANDED)))

    demo, clean, stress = dashboards(output, RFQ)
    assert demo["B18"].value == "Juniper Tool"
    near(demo, "C6", 7.30*1500 + 140 + 280 + 45 + 2.15*3000 + 140 + 80 + 30)
    near(demo, "G7", 94.17)
    assert clean["B18"].value == "No eligible supplier"
    assert stress["F6"].value == "Review"
    assert stress["C6"].value in (None, "")
    assert values(output / f"{RFQ}-scenario.xlsx")["Quotes"]["M6"].value == "Duplicate tier"

    demo, clean, stress = dashboards(output, SAVINGS)
    annual = sum([450,1200,1450,1500,1510,1400,1550,1640,1720,1600,1650,1730]) * .45 - (3800+3600)*.07
    near(demo, "B19", annual)
    near(demo, "D19", (260+320)*1.30)
    near(demo, "B22", 18000*.45 - 40000*.07)
    near(demo, "B23", (9.70-8.95)*4000*.65)
    near(clean, "B19", 0)
    near(stress, "B19", annual - (450+1200)*.45)
    near(stress, "B25", 2)

    demo, clean, stress = dashboards(output, LANDED)
    unit1 = (1000*6.5*1.1 + 820+250+70+125 + .08*7150 + 1000*3200*1.1/16000 + 100)/1000
    unit2 = (1500*4.2*1.1 + 650+200+70+125 + .08*6930 + 1500*1000*1.1/18000 + 60)/1500
    base = unit1*12000 + unit2*18000
    near(demo, "D6", base)
    near(demo, "F6", base + .10*(7150/1000*12000 + 6930/1500*18000))
    near(stress, "E6", base - .08*(7150/1000*12000 + 6930/1500*18000))
    assert clean["D6"].value in (None, "")
    assert stress["D7"].value in (None, "")
    near(stress, "G7", 1)

print("Six release workbooks and three exception scenarios recalculated and verified.")
