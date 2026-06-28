# -*- coding: utf-8 -*-
"""Generate a clean, professional dark-navy CEPREA defense deck."""
import os
from pptx import Presentation
from pptx.util import Inches, Pt, Emu
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.enum.shapes import MSO_SHAPE, MSO_CONNECTOR
from pptx.oxml.ns import qn
from PIL import Image

UX = "documents/UX"
OUT = "CEPREA Presentation - PRO.pptx"

# ---------- design system (warm ivory / light) ----------
BG      = "FBF7F0"   # warm ivory background
CARD    = "FFFFFF"   # white cards
BG2     = CARD       # cards reference BG2
TEXT    = "2B2521"   # warm espresso (primary text)
WHITE   = TEXT       # primary text on the background is dark in a light theme
MUTED   = "7C6F61"   # warm gray-brown (secondary)
MUTED2  = "AA9C8A"   # warm light gray (tertiary / footer)
ACCENT  = "D9622B"   # terracotta / amber accent
ACCENT2 = "B94E1C"
FAINT   = "EFE1CC"   # faint warm watermark for big numbers
LINE    = "E7DCCB"   # warm hairline / card border
GRID    = "ECE0CC"   # warm gridline
GREEN   = "2E9E6B"

HEAD  = "Segoe UI Semibold"
LIGHT = "Segoe UI Light"
BODY  = "Segoe UI"

EMU_IN = 914400
SW, SH = 13.333, 7.5

prs = Presentation()
prs.slide_width  = Inches(SW)
prs.slide_height = Inches(SH)
BLANK = prs.slide_layouts[6]

# ---------- helpers ----------
def slide():
    s = prs.slides.add_slide(BLANK)
    r = s.shapes.add_shape(MSO_SHAPE.RECTANGLE, 0, 0, prs.slide_width, prs.slide_height)
    r.fill.solid(); r.fill.fore_color.rgb = RGBColor.from_string(BG)
    r.line.fill.background()
    r.shadow.inherit = False
    return s

def set_spc(run, val):
    run.font._rPr.set("spc", str(int(val)))

def rect(s, l, t, w, h, fill=None, line=None, line_w=1.0, shape=MSO_SHAPE.RECTANGLE, radius=None):
    sp = s.shapes.add_shape(shape, Inches(l), Inches(t), Inches(w), Inches(h))
    sp.shadow.inherit = False
    if fill is None:
        sp.fill.background()
    else:
        sp.fill.solid(); sp.fill.fore_color.rgb = RGBColor.from_string(fill)
    if line is None:
        sp.line.fill.background()
    else:
        sp.line.color.rgb = RGBColor.from_string(line); sp.line.width = Pt(line_w)
    if radius is not None and shape == MSO_SHAPE.ROUNDED_RECTANGLE:
        try: sp.adjustments[0] = radius
        except Exception: pass
    return sp

def add_shadow(shape, alpha=64, blur=150000, dist=75000, direction=5400000):
    spPr = shape._element.spPr
    for e in spPr.findall(qn('a:effectLst')):
        spPr.remove(e)
    eff = spPr.makeelement(qn('a:effectLst'), {})
    sh = eff.makeelement(qn('a:outerShdw'),
        {'blurRad': str(blur), 'dist': str(dist), 'dir': str(direction), 'rotWithShape': '0'})
    clr = sh.makeelement(qn('a:srgbClr'), {'val': '6B5A45'})   # warm, soft shadow
    al = clr.makeelement(qn('a:alpha'), {'val': str(int(alpha * 0.42) * 1000)})
    clr.append(al); sh.append(clr); eff.append(sh); spPr.append(eff)

def text(s, l, t, w, h, lines, anchor=MSO_ANCHOR.TOP):
    box = s.shapes.add_textbox(Inches(l), Inches(t), Inches(w), Inches(h))
    tf = box.text_frame; tf.word_wrap = True
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    tf.vertical_anchor = anchor
    for i, ln in enumerate(lines):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.alignment = ln.get("align", PP_ALIGN.LEFT)
        if "sa" in ln: p.space_after = Pt(ln["sa"])
        if "sb" in ln: p.space_before = Pt(ln["sb"])
        if "ls" in ln: p.line_spacing = ln["ls"]
        for r in ln.get("runs", [ln]):
            run = p.add_run(); run.text = r["text"]
            f = run.font
            f.size = Pt(r.get("size", 16)); f.bold = r.get("bold", False)
            f.italic = r.get("italic", False); f.name = r.get("font", BODY)
            f.color.rgb = RGBColor.from_string(r.get("color", WHITE))
            if r.get("spc"): set_spc(run, r["spc"])
    return box

def kicker(s, txt, color=ACCENT):
    rect(s, 0.92, 0.66, 0.30, 0.045, fill=color)           # accent tick
    text(s, 1.32, 0.52, 9.0, 0.36,
         [{"text": txt.upper(), "size": 12.5, "color": color, "font": HEAD, "spc": 320}])

def title(s, txt, size=33, w=11.0):
    text(s, 0.90, 0.92, w, 1.0,
         [{"text": txt, "size": size, "color": WHITE, "font": HEAD}])

def footer(s, n):
    text(s, 0.92, 7.04, 6, 0.3,
         [{"text": "CEPREA  ·  INFOB318", "size": 9, "color": MUTED2, "font": BODY, "spc": 120}])
    text(s, 11.4, 7.04, 1.0, 0.3,
         [{"text": f"{n:02d}", "size": 9, "color": MUTED2, "font": HEAD, "align": PP_ALIGN.RIGHT}])

def left_bar(s):
    rect(s, 0, 0, 0.14, SH, fill=ACCENT)

def fit(path, bl, bt, bw, bh):
    iw, ih = Image.open(path).size; ar = iw / ih; bar = bw / bh
    if ar > bar: w = bw; h = w / ar
    else: h = bh; w = h * ar
    return bl + (bw - w) / 2, bt + (bh - h) / 2, w, h

def screenshot(s, path, bl, bt, bw, bh):
    l, t, w, h = fit(path, bl, bt, bw, bh)
    pic = s.shapes.add_picture(path, Inches(l), Inches(t), Inches(w), Inches(h))
    pic.line.color.rgb = RGBColor.from_string(LINE); pic.line.width = Pt(1)
    add_shadow(pic, alpha=70, blur=180000, dist=90000)
    return pic

def bullets(s, l, t, w, items, gap=16, size=16.5, lead_color=ACCENT):
    """items: list of (head, sub) or (head, None)."""
    lines = []
    for i, (head, sub) in enumerate(items):
        runs = [{"text": "—  ", "size": size, "color": lead_color, "font": HEAD},
                {"text": head, "size": size, "color": WHITE, "font": HEAD}]
        lines.append({"runs": runs, "sa": 2 if sub else gap, "ls": 1.05})
        if sub:
            lines.append({"text": sub, "size": 13.5, "color": MUTED, "font": BODY,
                          "sa": gap, "ls": 1.1})
    text(s, l, t, w, 5, lines)

PAGE = 0
def pg():
    global PAGE; PAGE += 1; return PAGE

# =========================================================
# 1 — TITLE
# =========================================================
s = slide(); left_bar(s)
# faded brand mark
rect(s, 0.92, 1.35, 0.62, 0.62, fill=ACCENT, shape=MSO_SHAPE.OVAL)
text(s, 0.92, 1.43, 0.62, 0.5,
     [{"text": "C", "size": 26, "color": BG, "font": HEAD, "align": PP_ALIGN.CENTER}])
text(s, 0.92, 2.45, 11, 0.4,
     [{"text": "INDIVIDUAL PROJECT  ·  INFOB318  ·  UNIVERSITY OF NAMUR",
       "size": 13, "color": MUTED, "font": HEAD, "spc": 300}])
text(s, 0.86, 2.85, 11.5, 1.6,
     [{"text": "CEPREA", "size": 92, "color": WHITE, "font": HEAD}])
text(s, 0.92, 4.35, 11, 0.6,
     [{"text": "Course Attendance Certification Tool",
       "size": 24, "color": ACCENT, "font": LIGHT}])
rect(s, 0.95, 5.15, 0.7, 0.035, fill=LINE)
text(s, 0.92, 5.35, 11, 1.6, [
    {"text": "Loïc Franck Kamgain Meupiap", "size": 17, "color": WHITE, "font": HEAD, "sa": 5},
    {"runs": [
        {"text": "Client — ", "size": 13.5, "color": ACCENT, "font": HEAD},
        {"text": "Prof. Jean-Marie Jacquet", "size": 13.5, "color": MUTED, "font": BODY},
    ], "sa": 3},
    {"text": "Bachelor in Computer Science  ·  University of Namur  ·  June 2026",
     "size": 13.5, "color": MUTED, "font": BODY},
])

# =========================================================
# 2 — CONTENTS / AGENDA
# =========================================================
s = slide(); left_bar(s)
kicker(s, "Agenda")
title(s, "Contents")
agenda = [
    ("01", "Context & Objectives", "The problem and what CEPREA delivers"),
    ("02", "Process & Planning", "How the project was built"),
    ("03", "Technical Architecture", "A modular, API-first design"),
    ("04", "Implementation", "The application in action"),
    ("05", "Challenges & Conclusion", "Difficulties, results and next steps"),
]
y = 2.2
for num, name, sub in agenda:
    text(s, 0.95, y - 0.05, 0.85, 0.7,
         [{"text": num, "size": 30, "color": ACCENT, "font": LIGHT}])
    text(s, 1.95, y - 0.06, 10.4, 0.45,
         [{"text": name, "size": 21, "color": WHITE, "font": HEAD}])
    text(s, 1.97, y + 0.40, 10.4, 0.35,
         [{"text": sub, "size": 13, "color": MUTED, "font": BODY}])
    rect(s, 1.97, y + 0.80, 10.45, 0.012, fill=LINE)
    y += 0.88
footer(s, pg())

# =========================================================
# divider helper
# =========================================================
def divider(num, label, sub=None):
    s = slide(); left_bar(s)
    text(s, 0.86, 1.35, 6, 2.2,
         [{"text": num, "size": 150, "color": FAINT, "font": LIGHT}])
    rect(s, 0.95, 4.35, 0.55, 0.05, fill=ACCENT)
    text(s, 0.92, 4.6, 11, 1.0,
         [{"text": label, "size": 42, "color": WHITE, "font": HEAD}])
    if sub:
        text(s, 0.92, 5.5, 10.5, 0.6,
             [{"text": sub, "size": 15, "color": MUTED, "font": BODY}])
    footer(s, pg())
    return s

# =========================================================
# 2 — divider 01
# =========================================================
divider("01", "Context & Objectives", "Why attendance needs to be certified — and what CEPREA delivers.")

# =========================================================
# 3 — THE PROBLEM
# =========================================================
s = slide()
kicker(s, "The Problem")
title(s, "Certifying attendance is harder than it looks")
text(s, 0.92, 1.75, 11.4, 0.9,
     [{"text": "Attendance is rarely mandatory — yet it must be certified for administrative "
               "purposes (e.g. educational leave). Paper sheets fall short.",
       "size": 15.5, "color": MUTED, "font": BODY, "ls": 1.2}])
cards = [
    ("Administrative overload", "Manual sheets, manual processing, manual archiving."),
    ("Easy to forge", "No reliable, tamper-proof proof of presence."),
    ("Unfit for remote courses", "No way to track attendance at a distance."),
]
cw, gap0 = 3.62, 0.27
x0 = 0.92
for i, (h, sub) in enumerate(cards):
    x = x0 + i * (cw + gap0)
    c = rect(s, x, 3.05, cw, 2.7, fill=BG2, line=LINE, line_w=1, shape=MSO_SHAPE.ROUNDED_RECTANGLE, radius=0.06)
    add_shadow(c, alpha=40, blur=120000, dist=50000)
    rect(s, x + 0.32, 3.45, 0.42, 0.06, fill=ACCENT)
    text(s, x + 0.32, 3.75, cw - 0.64, 1.8, [
        {"text": h, "size": 18, "color": WHITE, "font": HEAD, "sa": 8, "ls": 1.05},
        {"text": sub, "size": 13, "color": MUTED, "font": BODY, "ls": 1.18},
    ])
footer(s, pg())

# =========================================================
# 4 — THE SOLUTION
# =========================================================
s = slide()
kicker(s, "The Solution")
title(s, "One platform, certified attendance")
text(s, 0.92, 2.25, 11.3, 1.8, [
    {"runs": [
        {"text": "A ", "size": 34, "color": WHITE, "font": LIGHT},
        {"text": "web & mobile", "size": 34, "color": ACCENT, "font": HEAD},
        {"text": " system that certifies course", "size": 34, "color": WHITE, "font": LIGHT},
    ], "ls": 1.15, "sa": 2},
    {"runs": [
        {"text": "attendance — ", "size": 34, "color": WHITE, "font": LIGHT},
        {"text": "reliably, securely, traceably.", "size": 34, "color": WHITE, "font": HEAD},
    ], "ls": 1.15},
])
chips = ["Reliable", "Secure", "Traceable", "Remote-friendly"]
x = 0.92
for ch in chips:
    w = 0.55 + len(ch) * 0.135
    rect(s, x, 5.0, w, 0.62, fill=BG2, line=ACCENT, line_w=1.2, shape=MSO_SHAPE.ROUNDED_RECTANGLE, radius=0.5)
    text(s, x, 5.0, w, 0.62, [{"text": ch, "size": 14.5, "color": ACCENT, "font": HEAD,
                               "align": PP_ALIGN.CENTER}], anchor=MSO_ANCHOR.MIDDLE)
    x += w + 0.28
footer(s, pg())

# =========================================================
# 5 — STAKEHOLDERS
# =========================================================
s = slide()
kicker(s, "Stakeholders")
title(s, "Three roles, one platform")
text(s, 0.92, 1.80, 11.4, 0.4, [{"runs": [
    {"text": "Project commissioned by  ", "size": 14, "color": MUTED, "font": BODY},
    {"text": "Client — Prof. Jean-Marie Jacquet", "size": 14, "color": ACCENT, "font": HEAD},
]}])
roles = [
    ("Student", ["Validate presence by code", "Track attendance history", "Submit absence justifications"]),
    ("Professor", ["Generate session codes", "Review & correct attendance", "Approve justifications"]),
    ("Secretariat", ["Global attendance overview", "Generate certified reports", "Manage users & roles"]),
]
cw, gap0, x0 = 3.62, 0.27, 0.92
for i, (role, items) in enumerate(roles):
    x = x0 + i * (cw + gap0)
    c = rect(s, x, 2.35, cw, 3.7, fill=BG2, line=LINE, line_w=1, shape=MSO_SHAPE.ROUNDED_RECTANGLE, radius=0.05)
    add_shadow(c, alpha=42, blur=130000, dist=55000)
    rect(s, x, 2.35, cw, 0.12, fill=ACCENT, shape=MSO_SHAPE.ROUNDED_RECTANGLE, radius=0.5)
    text(s, x + 0.34, 2.78, cw - 0.6, 0.5, [{"text": role, "size": 20, "color": WHITE, "font": HEAD}])
    lines = []
    for it in items:
        lines.append({"runs": [{"text": "·  ", "size": 14.5, "color": ACCENT, "font": HEAD},
                               {"text": it, "size": 14.5, "color": MUTED, "font": BODY}],
                      "sa": 12, "ls": 1.1})
    text(s, x + 0.34, 3.55, cw - 0.6, 2.2, lines)
footer(s, pg())

# =========================================================
# 6 — divider 02
# =========================================================
divider("02", "Process & Planning", "An iterative build, from analysis to delivery across the academic year.")

# =========================================================
# 7 — PLANNING (timeline / phased Gantt)
# =========================================================
s = slide()
kicker(s, "Planning")
title(s, "From analysis to delivery")
# stat line
text(s, 0.92, 1.78, 11, 0.4,
     [{"runs": [
         {"text": "~453 h", "size": 15, "color": ACCENT, "font": HEAD},
         {"text": "   ·   10 work packages   ·   Oct 2025 → Apr 2026", "size": 14, "color": MUTED, "font": BODY},
     ]}])
months = ["Oct", "Nov", "Dec", "Jan", "Feb", "Mar", "Apr"]
PL, PT, PW = 4.0, 2.9, 8.4         # plot left/top/width  (label area left of PL)
mw = PW / len(months)
# month axis labels + faint gridlines
for i, m in enumerate(months):
    mx = PL + i * mw
    text(s, mx, PT - 0.42, mw, 0.3, [{"text": m, "size": 11.5, "color": MUTED2, "font": HEAD,
                                      "align": PP_ALIGN.CENTER, "spc": 120}])
    rect(s, mx, PT - 0.05, 0.012, 3.55, fill=GRID)
rect(s, PL, PT - 0.05, PW, 0.012, fill=GRID)
phases = [
    ("Analysis & Design", 0.0, 1.7),
    ("Backend & Learning", 1.2, 3.4),
    ("Web Frontend", 3.2, 4.6),
    ("Mobile App", 4.4, 5.7),
    ("Integration, Tests & Docs", 5.4, 7.0),
]
rh, rgap = 0.42, 0.27
for i, (name, a, b) in enumerate(phases):
    y = PT + 0.18 + i * (rh + rgap)
    text(s, 0.92, y - 0.04, PL - 1.05, rh + 0.1,
         [{"text": name, "size": 13.5, "color": WHITE, "font": HEAD, "align": PP_ALIGN.RIGHT}],
         anchor=MSO_ANCHOR.MIDDLE)
    bx = PL + a * mw; bw = (b - a) * mw
    bar = rect(s, bx, y, bw, rh, fill=ACCENT, shape=MSO_SHAPE.ROUNDED_RECTANGLE, radius=0.5)
    add_shadow(bar, alpha=45, blur=90000, dist=40000)
footer(s, pg())

# =========================================================
# 8 — divider 03
# =========================================================
divider("03", "Technical Architecture", "A modular, API-first application shared by web and mobile clients.")

# =========================================================
# 9 — ARCHITECTURE
# =========================================================
s = slide()
kicker(s, "Architecture")
title(s, "Modular & API-first")

def archbox(l, t, w, h, head, sub, accent=False):
    fill = ACCENT if accent else BG2
    line = None if accent else LINE
    c = rect(s, l, t, w, h, fill=fill, line=line, line_w=1, shape=MSO_SHAPE.ROUNDED_RECTANGLE, radius=0.10)
    add_shadow(c, alpha=45, blur=120000, dist=55000)
    hc = BG if accent else WHITE
    sc = BG if accent else MUTED
    text(s, l + 0.2, t, w - 0.4, h, [
        {"text": head, "size": 16.5, "color": hc, "font": HEAD, "align": PP_ALIGN.CENTER, "sa": 3, "ls": 1.0},
        {"text": sub, "size": 11.5, "color": sc, "font": BODY, "align": PP_ALIGN.CENTER, "ls": 1.05},
    ], anchor=MSO_ANCHOR.MIDDLE)
    return c

def connect(x1, y1, x2, y2):
    cn = s.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, Inches(x1), Inches(y1), Inches(x2), Inches(y2))
    cn.line.color.rgb = RGBColor.from_string(ACCENT); cn.line.width = Pt(1.5)
    cn.shadow.inherit = False

# top: two clients
archbox(2.0, 2.05, 3.5, 1.0, "Web App", "React + Vite")
archbox(7.85, 2.05, 3.5, 1.0, "Mobile App", "React Native · QR / code")
# middle: API
archbox(3.6, 3.75, 6.15, 1.05, "FastAPI  ·  REST API", "JWT authentication · Role-based access control", accent=True)
# bottom: DB
archbox(3.6, 5.45, 6.15, 1.0, "MySQL Database", "SQLAlchemy ORM · Alembic migrations")
# connectors
connect(3.75, 3.05, 5.4, 3.75)
connect(9.6, 3.05, 7.95, 3.75)
connect(6.675, 4.8, 6.675, 5.45)
# side note: ADE import
note = rect(s, 10.15, 5.5, 2.45, 0.9, fill=BG2, line=LINE, line_w=1, shape=MSO_SHAPE.ROUNDED_RECTANGLE, radius=0.12)
text(s, 10.25, 5.5, 2.25, 0.9, [
    {"text": "ADE import", "size": 13, "color": ACCENT, "font": HEAD, "align": PP_ALIGN.CENTER, "sa": 2},
    {"text": "Calendars (.ics) → sessions", "size": 10.5, "color": MUTED, "font": BODY, "align": PP_ALIGN.CENTER},
], anchor=MSO_ANCHOR.MIDDLE)
connect(9.75, 5.95, 10.15, 5.95)
footer(s, pg())

# =========================================================
# 10 — divider 04
# =========================================================
divider("04", "Implementation", "The application in action — from login to certified reports.")

# =========================================================
# screenshot-feature slide builder
# =========================================================
def feature(kick, ttl, img, items, note=None):
    s = slide()
    kicker(s, kick)
    title(s, ttl)
    bullets(s, 0.95, 2.2, 5.4, items)
    if note:
        text(s, 0.95, 6.2, 5.4, 0.6, [{"text": note, "size": 12.5, "color": MUTED2,
                                       "font": BODY, "italic": True, "ls": 1.15}])
    screenshot(s, os.path.join(UX, img), 6.75, 1.95, 5.85, 4.7)
    footer(s, pg())
    return s

# 11 — Authentication
feature("Authentication", "Secure access, by role",
        "connexion_page.png",
        [("Institutional accounts", "Auto-generated e-mail and matricule at sign-up."),
         ("JWT-secured requests", "Every API call is authenticated by token."),
         ("Role-based access control", "Student, professor and secretariat see only their scope.")])

# 12 — Attendance validation (core)
s = slide()
kicker(s, "Core Feature")
title(s, "Marking attendance")
steps = [
    ("1", "Professor generates a code", "Secure and time-limited, per session."),
    ("2", "Student enters the code", "From the web app or the mobile app."),
    ("3", "Presence is recorded", "Timestamped, traceable, tamper-proof."),
]
y = 2.25
for num, h, sub in steps:
    rect(s, 0.95, y, 0.5, 0.5, fill=ACCENT, shape=MSO_SHAPE.OVAL)
    text(s, 0.95, y, 0.5, 0.5, [{"text": num, "size": 16, "color": BG, "font": HEAD,
                                 "align": PP_ALIGN.CENTER}], anchor=MSO_ANCHOR.MIDDLE)
    text(s, 1.65, y - 0.04, 4.7, 0.9, [
        {"text": h, "size": 17, "color": WHITE, "font": HEAD, "sa": 2, "ls": 1.0},
        {"text": sub, "size": 13, "color": MUTED, "font": BODY, "ls": 1.1},
    ])
    y += 1.18
screenshot(s, os.path.join(UX, "student_page.png"), 6.75, 1.95, 5.85, 4.7)
footer(s, pg())

# 13 — Secretariat dashboard
feature("Administration", "Global overview & certified reports",
        "secre_page_1.png",
        [("Everything at a glance", "Courses, imported sessions, students, reports."),
         ("Hourly reports", "Lecture (CM) vs practical (TP) breakdown."),
         ("Administrative exports", "Certified attendance, ready to archive.")])

# 14 — Web & Mobile
s = slide()
kicker(s, "Multi-platform")
title(s, "One API, web & mobile")
text(s, 0.92, 2.05, 11.3, 0.9,
     [{"text": "Both clients share the same FastAPI back-end — consistent data, a single source of truth.",
       "size": 16, "color": MUTED, "font": BODY, "ls": 1.2}])
duo = [
    ("Web Application", "React + Vite", ["All three roles", "Dashboards & reports", "Course management"]),
    ("Mobile Application", "React Native", ["Student-focused", "Scan / enter the code", "Attendance on the spot"]),
]
cw, gap0, x0 = 5.55, 0.45, 0.92
for i, (head, tech, items) in enumerate(duo):
    x = x0 + i * (cw + gap0)
    c = rect(s, x, 3.15, cw, 3.0, fill=BG2, line=LINE, line_w=1, shape=MSO_SHAPE.ROUNDED_RECTANGLE, radius=0.05)
    add_shadow(c, alpha=42, blur=130000, dist=55000)
    rect(s, x + 0.4, 3.5, 0.45, 0.06, fill=ACCENT)
    text(s, x + 0.4, 3.75, cw - 0.8, 0.9, [
        {"text": head, "size": 19, "color": WHITE, "font": HEAD, "sa": 1},
        {"text": tech, "size": 13, "color": ACCENT, "font": HEAD},
    ])
    lines = []
    for it in items:
        lines.append({"runs": [{"text": "·  ", "size": 13.5, "color": ACCENT, "font": HEAD},
                               {"text": it, "size": 13.5, "color": MUTED, "font": BODY}], "sa": 9})
    text(s, x + 0.4, 4.85, cw - 0.8, 1.2, lines)
footer(s, pg())

# 15 — Live demo cue
s = slide(); left_bar(s)
text(s, 0.92, 2.35, 11, 0.4,
     [{"text": "LIVE DEMO", "size": 13, "color": ACCENT, "font": HEAD, "spc": 360}])
text(s, 0.88, 2.75, 11, 1.2, [{"text": "See it in action", "size": 44, "color": WHITE, "font": HEAD}])
demo = ["Log in & pick a role", "Generate a code · mark a presence", "Open a certified report"]
x = 0.95
for i, d in enumerate(demo):
    text(s, x, 4.5, 0.6, 0.6, [{"text": f"{i+1}", "size": 22, "color": ACCENT, "font": LIGHT}])
    text(s, x, 5.0, 3.5, 0.8, [{"text": d, "size": 14.5, "color": MUTED, "font": BODY, "ls": 1.15}])
    x += 3.9
footer(s, pg())

# =========================================================
# 16 — divider 05
# =========================================================
divider("05", "Challenges & Conclusion", "What was hard, what was achieved, and where CEPREA goes next.")

# 17 — Challenges
s = slide()
kicker(s, "Challenges")
title(s, "What made it demanding")
ch = [
    ("Choosing the right stack", "FastAPI, React and React Native, learned along the way."),
    ("Importing ADE calendars", "Parsing .ics into sessions, rooms and links."),
    ("A fraud-resistant code", "Secure, time-limited, hard to share."),
    ("Access control for 3 roles", "Strict, role-scoped data and actions."),
]
cw, ch_gap, x0 = 5.55, 0.45, 0.92
for i, (h, sub) in enumerate(ch):
    col, row = i % 2, i // 2
    x = x0 + col * (cw + ch_gap)
    y = 2.5 + row * 1.9
    c = rect(s, x, y, cw, 1.6, fill=BG2, line=LINE, line_w=1, shape=MSO_SHAPE.ROUNDED_RECTANGLE, radius=0.06)
    add_shadow(c, alpha=38, blur=110000, dist=48000)
    rect(s, x + 0.34, y + 0.38, 0.06, 0.85, fill=ACCENT)
    text(s, x + 0.6, y + 0.3, cw - 0.9, 1.1, [
        {"text": h, "size": 16.5, "color": WHITE, "font": HEAD, "sa": 4, "ls": 1.0},
        {"text": sub, "size": 12.5, "color": MUTED, "font": BODY, "ls": 1.15},
    ])
footer(s, pg())

# 18 — Conclusion
s = slide()
kicker(s, "Conclusion")
title(s, "A working, end-to-end solution")
done = [
    ("Attendance, certified", "Secure code, role-based, fully traceable."),
    ("Web + mobile", "One API, two clients, three roles."),
    ("Tested & documented", "Unit & regression tests, LaTeX guides."),
]
bullets(s, 0.95, 2.2, 5.6, done, gap=18, size=17)
# next steps panel
c = rect(s, 6.95, 2.2, 5.65, 3.9, fill=BG2, line=LINE, line_w=1, shape=MSO_SHAPE.ROUNDED_RECTANGLE, radius=0.05)
add_shadow(c, alpha=42, blur=130000, dist=55000)
text(s, 7.35, 2.55, 5.0, 0.5, [{"text": "NEXT STEPS", "size": 12.5, "color": ACCENT, "font": HEAD, "spc": 280}])
nxt = ["Native QR scanning in production", "Push notifications for sessions", "Deeper ADE synchronisation", "Pilot with a real course"]
lines = []
for it in nxt:
    lines.append({"runs": [{"text": "→  ", "size": 15, "color": ACCENT, "font": HEAD},
                           {"text": it, "size": 15, "color": WHITE, "font": BODY}], "sa": 15, "ls": 1.05})
text(s, 7.35, 3.2, 5.0, 2.7, lines)
footer(s, pg())

# 19 — Thank you
s = slide(); left_bar(s)
rect(s, 0.92, 2.05, 0.62, 0.62, fill=ACCENT, shape=MSO_SHAPE.OVAL)
text(s, 0.92, 2.13, 0.62, 0.5, [{"text": "C", "size": 26, "color": BG, "font": HEAD, "align": PP_ALIGN.CENTER}])
text(s, 0.88, 3.1, 11, 1.4, [{"text": "Thank you", "size": 60, "color": WHITE, "font": HEAD}])
text(s, 0.92, 4.45, 11, 0.6, [{"text": "Questions are welcome.", "size": 20, "color": ACCENT, "font": LIGHT}])
text(s, 0.92, 6.4, 11, 0.5, [{"runs": [
    {"text": "Loïc Franck Kamgain Meupiap", "size": 13.5, "color": MUTED, "font": HEAD},
    {"text": "   ·   CEPREA   ·   INFOB318   ·   University of Namur", "size": 13.5, "color": MUTED2, "font": BODY},
]}])

prs.save(OUT)
print("Saved", OUT, "with", len(prs.slides._sldIdLst), "slides")
