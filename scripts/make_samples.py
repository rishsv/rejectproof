"""Makes the made-up demo files in sample-files/. Every page says SAMPLE. Not real documents.
Run: python3 scripts/make_samples.py   (needs: pip install reportlab pillow)"""
import os
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.pdfgen import canvas
from reportlab.lib import colors
from PIL import Image, ImageDraw, ImageFont

OUT = os.path.join(os.path.dirname(__file__), "..", "sample-files")
FIX = os.path.join(OUT, "fixed-files")
os.makedirs(FIX, exist_ok=True)
W, H = A4


def watermark(c):
    c.saveState()
    c.setFillColor(colors.Color(0.85, 0.1, 0.1, alpha=0.13))
    c.setFont("Helvetica-Bold", 90)
    c.translate(W / 2, H / 2)
    c.rotate(35)
    c.drawCentredString(0, 0, "SAMPLE")
    c.restoreState()
    c.setFillColor(colors.HexColor("#b91c1c"))
    c.setFont("Helvetica-Bold", 9)
    c.drawCentredString(W / 2, 12 * mm, "SAMPLE DOCUMENT FOR A SOFTWARE DEMO. MADE-UP PERSON AND ORGANISATION. NOT VALID FOR ANY PURPOSE.")
    c.setFillColor(colors.black)


def header(c, org, sub, title):
    c.setFont("Helvetica-Bold", 18)
    c.drawCentredString(W / 2, H - 30 * mm, org)
    c.setFont("Helvetica", 11)
    c.drawCentredString(W / 2, H - 37 * mm, sub)
    c.line(25 * mm, H - 41 * mm, W - 25 * mm, H - 41 * mm)
    c.setFont("Helvetica-Bold", 15)
    c.drawCentredString(W / 2, H - 52 * mm, title)


def para(c, x, y, lines, size=11, gap=6.2):
    c.setFont("Helvetica", size)
    for ln in lines:
        if ln.startswith("**"):
            c.setFont("Helvetica-Bold", size)
            c.drawString(x, y, ln[2:])
            c.setFont("Helvetica", size)
        else:
            c.drawString(x, y, ln)
        y -= gap * mm
    return y


def notice():
    c = canvas.Canvas(os.path.join(OUT, "01_notice_sample_scholarship_2027.pdf"), pagesize=A4)
    c.setTitle("Sample Scholarship 2027 - Notice (SAMPLE)")
    watermark(c)
    header(c, "Example Foundation", "A made-up organisation for this demo", "Sample Scholarship 2027: Notice for Applicants")
    y = para(c, 25 * mm, H - 66 * mm, [
        "Notice No. EF/SCH/2027/01                                          Date: 1 December 2026",
        "",
        "**1. About the scholarship",
        "The Sample Scholarship 2027 gives Rs. 25,000 a year to undergraduate students.",
        "",
        "**2. Who can apply",
        "The applicant must be enrolled in a full-time undergraduate course in the year 2026-27.",
        "The total annual family income must not be more than Rs. 3,00,000.",
        "",
        "**3. Rules for documents",
        "The applicant's name must be exactly the same on every document submitted.",
        "The income certificate must be issued on or after 1 April 2026.",
        "Applications with missing or unreadable documents will be rejected.",
        "",
        "**4. Documents to upload",
        "(a) College ID card.",
        "(b) Marksheet of the last examination passed.",
        "(c) Income certificate of the family.",
        "(d) Bonafide certificate from the college for the year 2026-27.",
        "",
        "**5. Last date",
        "The last date to apply is 31 January 2027.",
        "",
        "Issued by: Scholarship Office, Example Foundation",
    ])
    c.showPage()
    c.save()


def marksheet(name, path):
    c = canvas.Canvas(path, pagesize=A4)
    c.setTitle("Marksheet (SAMPLE)")
    watermark(c)
    header(c, "Example Higher Secondary School", "A made-up school for this demo", "Statement of Marks: Class XII, 2024")
    y = para(c, 25 * mm, H - 68 * mm, [
        f"Name of student:      {name}",
        "Date of birth:            14 August 2006",
        "Roll number:              SAMPLE-0042",
        "Date of issue:            20 May 2024",
    ], size=12, gap=8)
    rows = [("Subject", "Marks (out of 100)"), ("English", "86"), ("Mathematics", "91"), ("Physics", "84"),
            ("Chemistry", "79"), ("Computer Science", "95"), ("Total", "435 / 500"), ("Result", "PASS")]
    y -= 6 * mm
    for i, (a, b) in enumerate(rows):
        c.setFont("Helvetica-Bold" if i in (0, 6, 7) else "Helvetica", 12)
        c.rect(25 * mm, y - 2.5 * mm, 160 * mm, 8 * mm, stroke=1, fill=0)
        c.drawString(28 * mm, y, a)
        c.drawString(120 * mm, y, b)
        y -= 8 * mm
    para(c, 25 * mm, y - 12 * mm, ["Principal (SAMPLE)"], size=11)
    c.showPage()
    c.save()


def income(date_text, path):
    c = canvas.Canvas(path, pagesize=A4)
    c.setTitle("Income certificate (SAMPLE)")
    watermark(c)
    header(c, "Example Town Revenue Office", "A made-up office for this demo", "Income Certificate")
    para(c, 25 * mm, H - 70 * mm, [
        "Certificate No. SAMPLE/INC/7781",
        "",
        "This is to certify that Priya Kumar, daughter of Ramesh Kumar,",
        "born on 14 August 2006, residing at 12 Sample Street, Example Town,",
        "belongs to a family whose total annual income from all sources is",
        "Rs. 2,40,000 (Rupees two lakh forty thousand only).",
        "",
        f"Date of issue: {date_text}",
        "",
        "",
        "Revenue Officer (SAMPLE)",
        "Example Town Revenue Office",
    ], size=12, gap=7.5)
    c.showPage()
    c.save()


def bonafide(path):
    c = canvas.Canvas(path, pagesize=A4)
    c.setTitle("Bonafide certificate (SAMPLE)")
    watermark(c)
    header(c, "Example College of Engineering", "A made-up college for this demo", "Bonafide Certificate")
    para(c, 25 * mm, H - 70 * mm, [
        "Ref. No. ECE/BON/2026/315",
        "",
        "This is to certify that Priya Kumar (Register No. SAMPLE-2024-118)",
        "is a bonafide student of this college, studying in the third year of",
        "B.Tech Computer Science (full-time) in the academic year 2026-27.",
        "",
        "Date of issue: 15 July 2026",
        "",
        "",
        "Principal (SAMPLE)",
        "Example College of Engineering",
    ], size=12, gap=7.5)
    c.showPage()
    c.save()


def id_card():
    w, h = 1012, 638
    img = Image.new("RGB", (w, h), "#f4f7fb")
    d = ImageDraw.Draw(img)

    def font(size, bold=False):
        for p in (["/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"] if bold else ["/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"]):
            if os.path.exists(p):
                return ImageFont.truetype(p, size)
        return ImageFont.load_default()

    d.rectangle([0, 0, w, 120], fill="#1e3a8a")
    d.text((40, 26), "Example College of Engineering", fill="white", font=font(40, True))
    d.text((40, 78), "STUDENT IDENTITY CARD  (made-up college)", fill="#c7d2fe", font=font(22))
    d.rectangle([40, 160, 270, 440], outline="#94a3b8", width=3, fill="#e2e8f0")
    d.text((92, 285), "PHOTO", fill="#94a3b8", font=font(34, True))
    rows = [("Name", "Priya Kumar"), ("Date of birth", "14 August 2006"), ("Course", "B.Tech Computer Science"),
            ("Register No.", "SAMPLE-2024-118"), ("Issued on", "1 July 2024"), ("Valid till", "31 May 2028")]
    y = 165
    for k, v in rows:
        d.text((310, y), k, fill="#475569", font=font(22))
        d.text((520, y), v, fill="#0f172a", font=font(26, True))
        y += 46
    # Watermark
    wm = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    wd = ImageDraw.Draw(wm)
    wd.text((170, 230), "SAMPLE", fill=(200, 20, 20, 70), font=font(190, True))
    wm = wm.rotate(18)
    img = Image.alpha_composite(img.convert("RGBA"), wm).convert("RGB")
    d = ImageDraw.Draw(img)
    d.rectangle([0, h - 56, w, h], fill="#fee2e2")
    d.text((24, h - 44), "SAMPLE FOR A SOFTWARE DEMO. MADE-UP PERSON. NOT A REAL ID.", fill="#b91c1c", font=font(22, True))
    img.save(os.path.join(OUT, "02_college_id_card.png"))


notice()
id_card()
marksheet("Priya K.", os.path.join(OUT, "03_marksheet.pdf"))                       # mistake 1: short name
income("10 March 2026", os.path.join(OUT, "04_income_certificate.pdf"))           # mistake 2: too old
# mistake 3: no bonafide certificate in the main set
income("2 May 2026", os.path.join(FIX, "04_income_certificate_NEW.pdf"))
marksheet("Priya Kumar", os.path.join(FIX, "03_marksheet_CORRECTED.pdf"))
bonafide(os.path.join(FIX, "05_bonafide_certificate.pdf"))
print("done")
