"""Generate the NC³ brand identity presentation (single HTML page, all assets inline)."""
import base64, os, re, sys, random
from math import cos, sin, radians
sys.path.insert(0, os.path.dirname(__file__))
from geo import sector, disc, pt, f

B = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
WORK = os.path.join(os.path.dirname(__file__), "exploration")
OUT = os.path.join(B, "nc3-brand-identity.html")

PINE, PINE_DEEP, PAPRIKA, PAPRIKA_LT = "#17402F", "#0F2B20", "#D9542A", "#EE7446"
OAT, OAT2, BUTTER, COCOA, SAGE = "#FBF5EA", "#F1E6D1", "#F6C445", "#2A1A12", "#A9C6A0"


def svgfile(path, cls="", label="NC³"):
    s = open(path).read()
    s = re.sub(r"<title>.*?</title>\s*", "", s, flags=re.S)
    return s.replace("<svg ", f'<svg class="{cls}" role="img" aria-label="{label}" ', 1)


def mark(name, cls="", label="NC³"):
    return svgfile(os.path.join(B, "svg", name + ".svg"), cls, label)


def work(name, cls=""):
    return svgfile(os.path.join(WORK, name + ".svg"), cls, "exploration")


def b64(path, mime):
    return f"data:{mime};base64," + base64.b64encode(open(path, "rb").read()).decode()


# ───────── symbol paths for reuse (same numbers as build.py) ─────────
RADII, T, HALF = [104, 69, 34], 22, [30, 42, 56]


def sym(cx=128, cy=128, k=1.0, cols=(PINE, PINE, PAPRIKA), closed=False, extra=""):
    out = []
    for R, hg, c in zip(RADII, HALF, cols):
        if closed:
            out.append(f'<path d="{sector(cx + 4 * k, cy, R * k, (R - T) * k, 0.01, 359.99)}" fill="{c}" {extra}/>')
        else:
            out.append(f'<path d="{sector(cx + 4 * k, cy, R * k, (R - T) * k, hg, 360 - hg)}" fill="{c}" {extra}/>')
    return "".join(out)


def sym_svg(cols=(PINE, PINE, PAPRIKA), cls="", style="", closed=False, label="NC³ symbol", bg=None, g_attr=""):
    bgr = f'<rect width="256" height="256" fill="{bg}"/>' if bg else ""
    return (f'<svg class="{cls}" style="{style}" viewBox="0 0 256 256" role="img" aria-label="{label}">{bgr}'
            f'<g {g_attr}>{sym(cols=cols, closed=closed)}</g></svg>')


def plate(cx, cy, R, t, progress, col, core=None):
    """A progress 'C': ring filled to progress (0..1), opening centred on the right."""
    gap = max(0.0, 1 - progress) * 360
    hg = max(gap / 2, 0.6)
    s = f'<path d="{sector(cx, cy, R, R - t, hg, 360 - hg)}" fill="{col}"/>'
    if core:
        s += f'<path d="{disc(cx, cy, (R - t) * 0.42)}" fill="{core}"/>'
    return s


# ───────── construction drawing ─────────
def construction():
    g = [f'<svg viewBox="-40 -20 336 296" class="construct" role="img" aria-label="Construction of the NC³ symbol">']
    g.append(f'<g opacity="0.92">{sym()}</g>')
    cx, cy = 132, 128
    for R in RADII + [R - T for R in RADII]:
        g.append(f'<circle cx="{cx}" cy="{cy}" r="{R}" fill="none" stroke="{PAPRIKA}" stroke-width="0.6" stroke-dasharray="2 3"/>')
    g.append(f'<path d="M{cx-118} {cy}H{cx+128}M{cx} {cy-118}V{cy+118}" stroke="{PAPRIKA}" stroke-width="0.6"/>')
    for hg, R in zip(HALF, RADII):
        for a in (hg, -hg):
            x, y = pt(cx, cy, R + 14, a)
            g.append(f'<path d="M{cx} {cy}L{f(x)} {f(y)}" stroke="{PAPRIKA}" stroke-width="0.6"/>')
    lab = 'font-family="Figtree, sans-serif" font-size="9" font-weight="600"'
    g.append(f'<text x="{cx+120}" y="{cy-70}" fill="{COCOA}" {lab}>60°</text>')
    g.append(f'<text x="{cx+86}" y="{cy-36}" fill="{COCOA}" {lab}>84°</text>')
    g.append(f'<text x="{cx+50}" y="{cy-6}" fill="{COCOA}" {lab}>112°</text>')
    g.append(f'<text x="{cx-150}" y="{cy-112}" fill="{COCOA}" {lab}>R 104 · 69 · 34</text>')
    g.append(f'<text x="{cx-150}" y="{cy-100}" fill="{COCOA}" {lab}>weight 22 · spacing 13</text>')
    g.append("</svg>")
    return "".join(g)


# ───────── icons (24 grid, 2px, square ends) ─────────
def icon(body, label):
    return (f'<figure class="ico"><svg viewBox="0 0 24 24" role="img" aria-label="{label}" fill="none" '
            f'stroke="{PINE}" stroke-width="2" stroke-linecap="butt" stroke-linejoin="miter">{body}</svg>'
            f'<figcaption>{label}</figcaption></figure>')


def arc_d(cx, cy, r, a1, a2):
    x1, y1 = pt(cx, cy, r, a1)
    x2, y2 = pt(cx, cy, r, a2)
    large = 1 if (a2 - a1) % 360 > 180 else 0
    return f"M{f(x1)} {f(y1)}A{r} {r} 0 {large} 1 {f(x2)} {f(y2)}"


A = f'stroke="{PAPRIKA}"'
ICONS = [
    (f'<path d="{arc_d(12,12,8,40,320)}"/><circle cx="12" cy="12" r="2.2" fill="{PAPRIKA}" stroke="none"/>', "Today"),
    (f'<path d="{arc_d(12,12,8,40,320)}"/><path d="M12 8.5v7M8.5 12h7" {A}/>', "Add snack"),
    (f'<path d="M5 18h14M7 13.5h10M9.5 9h5"/><path d="M12 4.5v1.5" {A}/>', "Library"),
    (f'<path d="M5 19v-5M10 19v-8M15 19v-11"/><path d="M20 19V5" {A}/>', "Insights"),
    (f'<rect x="4" y="4" width="16" height="16" rx="3"/><path d="{arc_d(12,13,5,180,360)}"/><path d="M12 13l2.6-3" {A}/>', "Weight"),
    (f'<path d="M12 4v16M4 12h16"/><path d="M7 7l2 2M15 15l2 2M17 7l-2 2M9 15l-2 2" {A}/>', "AI estimate"),
    (f'<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/><path d="M7.5 12h9" {A}/>', "Scan"),
    (f'<path d="M4 12h16a8 8 0 0 1-16 0Z"/><path d="M12 4.5v3" {A}/>', "Ideas"),
]


# ───────── plate calendar pattern ─────────
def calendar_pattern(cols=8, rows=5, size=48, bg=OAT, fg=PINE, hit=PAPRIKA, seed=7):
    rnd = random.Random(seed)
    W, H = cols * size, rows * size
    s = [f'<svg viewBox="0 0 {W} {H}" class="pattern" role="img" aria-label="Plate calendar pattern"><rect width="{W}" height="{H}" fill="{bg}"/>']
    for r in range(rows):
        for c in range(cols):
            p = min(1.0, 0.45 + rnd.random() * 0.62)
            cx, cy = c * size + size / 2, r * size + size / 2
            done = p >= 0.97
            s.append(plate(cx, cy, size * 0.36, size * 0.085, 0.86 if done else p, fg, core=hit if done else None))
    s.append("</svg>")
    return "".join(s)


# ───────── app ring (dashboard) ─────────
def app_ring(eaten=620, goal=800, last=150, size=220):
    c = size / 2
    R, t = size * 0.44, size * 0.085
    p = eaten / goal
    lp = last / goal
    a0 = -90
    a_end = a0 + 360 * p
    a_last = a0 + 360 * (p - lp)
    return (f'<svg viewBox="0 0 {size} {size}" class="ring" role="img" aria-label="{eaten} of {goal} kcal">'
            f'<path d="{sector(c, c, R, R - t, 0.01, 359.99)}" fill="{OAT2}"/>'
            f'<path d="{sector(c, c, R, R - t, a0, a_last - 1.2)}" fill="{PINE}"/>'
            f'<path d="{sector(c, c, R, R - t, a_last + 1.2, a_end)}" fill="{PAPRIKA}"/>'
            f'</svg>')


def week_plates(values, size=34, fg=PINE, hit=PAPRIKA, bg_ring=None):
    out = [f'<svg viewBox="0 0 {size*len(values)} {size}" class="week" role="img" aria-label="Seven days of progress">']
    for i, v in enumerate(values):
        cx = i * size + size / 2
        done = v >= 1
        out.append(plate(cx, size / 2, size * 0.4, size * 0.1, 0.86 if done else v, fg, core=hit if done else None))
    out.append("</svg>")
    return "".join(out)


def weight_chart(w=280, h=90):
    data = [61.2, 61.3, 61.1, 61.5, 61.6, 61.6, 61.9, 62.0]
    lo, hi = 61.0, 62.2
    xs = [8 + i * (w - 16) / (len(data) - 1) for i in range(len(data))]
    ys = [h - 14 - (v - lo) / (hi - lo) * (h - 28) for v in data]
    line = "M" + "L".join(f"{f(x)} {f(y)}" for x, y in zip(xs, ys))
    area = line + f"L{f(xs[-1])} {h-14}L{f(xs[0])} {h-14}Z"
    grid = "".join(f'<path d="M8 {f(h - 14 - (g - lo) / (hi - lo) * (h - 28))}H{w-8}" stroke="{OAT2}" stroke-width="1"/>' for g in (61.0, 61.5, 62.0))
    labels = "".join(f'<text x="{w-6}" y="{f(h - 14 - (g - lo) / (hi - lo) * (h - 28) - 3)}" text-anchor="end" font-size="8" fill="#6A564A" font-family="Figtree, sans-serif">{g:.1f}</text>' for g in (61.0, 62.0))
    return (f'<svg viewBox="0 0 {w} {h}" class="chart" role="img" aria-label="Weight trend, 61.2 to 62.0 kg over 8 weeks">{grid}{labels}'
            f'<path d="{area}" fill="{SAGE}" opacity="0.35"/><path d="{line}" fill="none" stroke="{PINE}" stroke-width="2"/>'
            f'<circle cx="{f(xs[-1])}" cy="{f(ys[-1])}" r="3.5" fill="{PAPRIKA}"/>'
            f'<text x="8" y="{h-2}" font-size="8" fill="#6A564A" font-family="Figtree, sans-serif">8 weeks ago</text>'
            f'<text x="{w-8}" y="{h-2}" text-anchor="end" font-size="8" fill="#6A564A" font-family="Figtree, sans-serif">This week</text></svg>')


def big_arc(cols=(PINE, PINE, PAPRIKA), cls="arcdeco"):
    return f'<svg class="{cls}" viewBox="0 0 256 256" aria-hidden="true">{sym(cols=cols)}</svg>'


# ───────── mockup fragments ─────────
NAV_ICONS = {lbl: body for body, lbl in ICONS}


def nav_icon(lbl, active=False):
    col = PINE if active else "#9C8570"
    body = NAV_ICONS[lbl].replace(f'stroke="{PAPRIKA}"', f'stroke="{PAPRIKA if active else col}"')
    body = body.replace(f'fill="{PAPRIKA}"', f'fill="{PAPRIKA if active else col}"')
    return (f'<span class="nav-i{" on" if active else ""}"><svg viewBox="0 0 24 24" fill="none" stroke="{col}" stroke-width="2" '
            f'stroke-linecap="butt" aria-hidden="true">{body}</svg>{lbl}</span>')


def phone_today():
    snacks = [("Trail mix", "17:25", 150, True), ("Greek yoghurt &amp; honey", "15:10", 180, False),
              ("Peanut butter toast", "10:40", 290, False)]
    rows = "".join(
        f'<li class="{"new" if new else ""}"><span class="dot"></span><span class="sn">{n}<small>{t}</small></span>'
        f'<span class="kc">{k}<small>kcal</small></span></li>' for n, t, k, new in snacks)
    return f'''<div class="phone"><div class="screen app">
  <div class="sb"><span>9:41</span><span class="sb-r"></span></div>
  <header class="app-h"><div><p class="eyebrow">Sunday 8 November</p><h4>Today</h4></div>{mark("nc3-symbol", "app-logo")}</header>
  <section class="ring-card">
    {app_ring()}
    <div class="ring-read"><b>620</b><span>of 800 kcal</span><em>180 to go</em></div>
  </section>
  <div class="macros"><span><b>24 g</b>Protein</span><span><b>71 g</b>Carbs</span><span><b>29 g</b>Fat</span></div>
  <p class="list-h">Snacks today</p>
  <ul class="snacks">{rows}</ul>
  <button class="fab" type="button" tabindex="-1">+ Add snack</button>
  <nav class="app-nav">{nav_icon("Today", True)}{nav_icon("Library")}{nav_icon("Insights")}{nav_icon("Ideas")}</nav>
</div></div>'''


def phone_insights():
    return f'''<div class="phone"><div class="screen app">
  <div class="sb"><span>9:41</span><span class="sb-r"></span></div>
  <header class="app-h"><div><p class="eyebrow">2 – 8 November</p><h4>Insights</h4></div></header>
  <section class="card-i">
    <p class="ci-l">Days on goal</p><p class="ci-v">5 <small>of 7</small></p>
    {week_plates([1, 0.78, 1, 1, 0.64, 1, 1])}
    <div class="days"><span>M</span><span>T</span><span>W</span><span>T</span><span>F</span><span>S</span><span>S</span></div>
  </section>
  <section class="card-i two"><div><p class="ci-l">Weekly surplus</p><p class="ci-v">+4,820 <small>kcal</small></p></div>
    <div><p class="ci-l">Daily average</p><p class="ci-v">689 <small>kcal</small></p></div></section>
  <section class="card-i"><p class="ci-l">Weight</p><p class="ci-v">62.0 <small>kg · +0.8 in 8 weeks</small></p>{weight_chart()}</section>
  <nav class="app-nav">{nav_icon("Today")}{nav_icon("Library")}{nav_icon("Insights", True)}{nav_icon("Ideas")}</nav>
</div></div>'''


def home_screen():
    apps = [("Calendar", "#E8E1D6"), ("Photos", "#D9CFC0"), ("Weather", "#9FB4C4"), ("Notes", "#EAD9A8"),
            ("Mail", "#AFC3D6"), ("Music", "#C9A9B0"), ("Maps", "#B9C9A8"), ("Clock", "#3B3B3B"),
            ("Camera", "#9A9A9A"), ("NC³", None), ("Wallet", "#2F2F2F"), ("Health", "#E9E4E1"),
            ("Books", "#D9A066"), ("Podcasts", "#9B7FB8"), ("Files", "#A8BCD0"), ("Settings", "#8E8E93")]
    cells = []
    for n, c in apps:
        if c is None:
            cells.append(f'<span class="hs-a"><i class="hs-nc">{mark("nc3-app-icon", "", "NC³ app icon")}</i>NC³</span>')
        else:
            cells.append(f'<span class="hs-a"><i style="background:{c}"></i>{n}</span>')
    dock = "".join(f'<i style="background:{c}"></i>' for c in ("#7FB27F", "#6FA0D8", "#F0F0F0", "#E8B04B"))
    return f'''<div class="phone home"><div class="screen hs">
  <div class="sb light"><span>9:41</span><span class="sb-r"></span></div>
  <div class="hs-grid">{"".join(cells)}</div>
  <div class="hs-dock">{dock}</div></div></div>'''


def landing():
    return f'''<div class="browser"><div class="br-bar"><span></span><span></span><span></span><p>nc3.app</p></div>
<div class="site">
  <header class="site-h">{mark("nc3-lockup-horizontal", "site-logo")}<nav><a>How it works</a><a>Snack ideas</a><a>Sign in</a><b>Start free</b></nav></header>
  <section class="hero">
    <div class="hero-t">
      <p class="eyebrow">The non-complicated calorie counter</p>
      <h3>Count the extras.<br>Skip the rest.</h3>
      <p>Set a daily extra-calorie goal, log only your snacks and extra food, and watch one ring close. No breakfast, lunch and dinner diaries.</p>
      <div class="cta"><b>Start free</b><span>See how it works</span></div>
      <p class="fine">Email, Google or Apple sign-in · or try it as a guest</p>
    </div>
    <div class="hero-v">{big_arc(cls="hero-arc")}{phone_today()}</div>
  </section>
  <section class="feat">
    <div>{icon(ICONS[0][0], "Set your extra")}<p>Pick a surplus goal, 500 or 800 kcal. That is the whole setup.</p></div>
    <div>{icon(ICONS[1][0], "Log in seconds")}<p>Photo, text, barcode or search. The AI estimate does the maths.</p></div>
    <div>{icon(ICONS[3][0], "See it add up")}<p>Days on goal, weekly surplus and your weight trend, in one place.</p></div>
  </section>
</div></div>'''


def post_idea():
    return f'''<article class="post p-oat"><p class="p-eye">Snack idea · 05</p>
<h5>Peanut butter banana oat bars</h5>
<p class="p-big">420<sup>kcal</sup></p><p class="p-sub">per bar · 12 g protein · 10 minutes</p>
{mark("nc3-symbol", "p-sym")}</article>'''


def post_tip():
    return f'''<article class="post p-pine"><p class="p-eye">Tip</p>
<h5 class="p-quote">Log the snack, not the meal.</h5>
{big_arc(cols=(OAT, OAT, PAPRIKA_LT), cls="p-arc")}
{mark("nc3-wordmark-reversed", "p-wm")}</article>'''


def post_progress():
    return f'''<article class="post p-pap"><p class="p-eye">Your week</p>
<h5>5 of 7 days on goal</h5>
{week_plates([1, 0.78, 1, 1, 0.64, 1, 1], fg=OAT, hit=PINE)}
<p class="p-sub">Share your week from Insights</p>{mark("nc3-wordmark-reversed", "p-wm")}</article>'''


def profile():
    tiles = [
        (OAT2, f'<b style="color:{PINE}">420<sup>kcal</sup></b>'),
        (PINE, big_arc(cols=(OAT, OAT, PAPRIKA_LT), cls="th-arc")),
        (OAT, sym_svg(cls="th-sym")),
        (PINE_DEEP, week_plates([1, .7, 1, 1, .6, 1, 1], fg=OAT, hit=PAPRIKA_LT)),
        (PAPRIKA, f'<b style="color:{OAT}">5/7</b>'),
        (BUTTER, sym_svg(cls="th-sym", cols=(PINE, PINE, PAPRIKA))),
    ]
    thumbs = "".join(f'<i style="background:{bg}">{inner}</i>' for bg, inner in tiles)
    return f'''<div class="profile">
  <div class="pr-cover">{big_arc(cols=(OAT, OAT, PAPRIKA_LT), cls="pr-arc")}</div>
  <div class="pr-body">
    <div class="pr-av">{mark("nc3-app-icon", "", "NC³ profile picture")}</div>
    <div class="pr-id"><h5>NC³</h5><p>@nc3app</p></div>
    <p class="pr-bio">The non-complicated calorie counter. Count the extras, skip the rest. Snack ideas every Tuesday.</p>
    <p class="pr-link">nc3.app</p>
    <div class="pr-stats"><span><b>48</b>posts</span><span><b>2,310</b>followers</span><span><b>96</b>following</span></div>
  </div>
  <div class="pr-grid">{thumbs}</div>
</div>'''


def cards():
    return f'''<div class="bcards">
  <div class="bc bc-f">{big_arc(cols=(OAT, OAT, PAPRIKA_LT), cls="bc-arc")}{mark("nc3-wordmark-reversed", "bc-wm")}</div>
  <div class="bc bc-b">{mark("nc3-symbol", "bc-sym")}
    <div class="bc-t"><b>Redha</b><span>Founder</span></div>
    <div class="bc-c"><span>hello@nc3.app</span><span>nc3.app</span></div></div>
</div>'''


# ───────── contrast ─────────
def lum(h):
    h = h.lstrip("#")
    def ch(c):
        c = int(c, 16) / 255
        return c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4
    r, g, b = ch(h[0:2]), ch(h[2:4]), ch(h[4:6])
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def cr(a, b):
    la, lb = sorted([lum(a), lum(b)], reverse=True)
    return (la + 0.05) / (lb + 0.05)


def rgb(h):
    h = h.lstrip("#")
    return ", ".join(str(int(h[i:i + 2], 16)) for i in (0, 2, 4))


SWATCHES = [
    ("Pine", PINE, "Primary", "The plates. Logo, headings, dark surfaces.", "oat"),
    ("Paprika", PAPRIKA, "Primary accent", "The extra. The core, the ³, the snack just added.", "oat"),
    ("Oat", OAT, "Primary ground", "Paper. Default background everywhere.", "ink"),
    ("Butter", BUTTER, "Secondary", "Highlights and the in-app primary button.", "ink"),
    ("Paprika Light", PAPRIKA_LT, "On dark only", "Replaces Paprika on Pine surfaces.", "ink"),
    ("Pine Deep", PINE_DEEP, "Secondary", "Dark mode and night surfaces.", "oat"),
    ("Sage", SAGE, "Secondary", "Charts, positive states, soft fills.", "ink"),
    ("Cocoa", COCOA, "Text", "Running text on Oat.", "oat"),
]


def swatches():
    out = []
    for n, h, role, use, on in SWATCHES:
        fg = OAT if on == "oat" else COCOA
        out.append(f'<div class="sw"><div class="sw-c" style="background:{h};color:{fg}"><b>{n}</b><span>{role}</span></div>'
                   f'<dl><dt>HEX</dt><dd>{h.upper()}</dd><dt>RGB</dt><dd>{rgb(h)}</dd></dl><p>{use}</p></div>')
    return "".join(out)


def contrast_rows():
    pairs = [("Pine on Oat", PINE, OAT), ("Cocoa on Oat", COCOA, OAT), ("Oat on Pine", OAT, PINE),
             ("Paprika on Oat", PAPRIKA, OAT), ("Paprika Light on Pine", PAPRIKA_LT, PINE), ("Pine on Butter", PINE, BUTTER)]
    rows = []
    for n, a, b_ in pairs:
        c = cr(a, b_)
        grade = "AAA text" if c >= 7 else "AA text" if c >= 4.5 else "AA large / graphics" if c >= 3 else "Decorative only"
        rows.append(f'<tr><td><span class="chip" style="background:{b_};color:{a}">Aa</span>{n}</td><td>{c:.1f} : 1</td><td>{grade}</td></tr>')
    return "".join(rows)


def misuse():
    items = [
        (sym_svg(g_attr='transform="rotate(90 128 128)"'), "Don't rotate it. The opening always faces right."),
        (sym_svg(cols=(PAPRIKA, BUTTER, PINE)), "Don't recolour the plates. Paprika is only ever the core."),
        (sym_svg(closed=True), "Don't close the rings. The open gap is the idea."),
        (sym_svg(style="filter:drop-shadow(6px 8px 6px rgba(0,0,0,.35))"), "No shadows, glows, gradients or bevels."),
        (sym_svg(bg=PINE), "Don't put the full-colour mark on Pine. Use the reversed version."),
        (sym_svg(g_attr='transform="translate(128 128) scale(1.35 0.85) translate(-128 -128)"'), "Don't stretch or squash it."),
    ]
    return "".join(f'<figure class="mis">{s}<figcaption>{t}</figcaption></figure>' for s, t in items)


c1 = b64(os.path.join(B, "originals", "concept-1-plates-and-flame.jpg"), "image/jpeg")
c2 = b64(os.path.join(B, "originals", "concept-2-sprout.jpg"), "image/jpeg")

SCORES = [
    ("Originality", 3, 2, "Plates that read as C shapes are unusual. Leaf and cutlery is a category staple."),
    ("Balance and proportion", 4, 3, "Concept 1 is symmetric and compact. In concept 2 the tall flame pulls the weight up and left."),
    ("Symbolism and relevance", 3, 3, "Plate as both dinner plate and weight plate is a real double meaning. Leaves suggest dieting, the opposite of a surplus app."),
    ("Memorability", 3, 2, "Both stack four or five symbols. Concept 1 has one clear silhouette."),
    ("App-icon scalability", 2, 2, "Both lose the cutlery, flame details and pattern below 64 px."),
    ("System potential", 5, 2, "Concept 1's plate is one circle that can repeat as a progress ring, pattern and icon. Concept 2 has no single building block."),
]


def scorecard():
    def dots(n, cls):
        return "".join(f'<i class="{cls if i < n else ""}"></i>' for i in range(5))
    rows = "".join(f'<tr><th scope="row">{c}</th><td><span class="dots">{dots(a, "on")}</span></td>'
                   f'<td><span class="dots">{dots(b, "on2")}</span></td><td>{why}</td></tr>' for c, a, b, why in SCORES)
    ta, tb = sum(s[1] for s in SCORES), sum(s[2] for s in SCORES)
    rows += f'<tr class="tot"><th scope="row">Total</th><td>{ta} / 30</td><td>{tb} / 30</td><td>Concept 1 has more room to grow.</td></tr>'
    return rows


CSS = open(os.path.join(os.path.dirname(__file__), "present.css")).read()

html = f'''<title>NC³ Brand Identity</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400;12..96,600;12..96,700;12..96,800&family=Figtree:wght@400;500;600;700&display=swap">
<style>{CSS}</style>

<header class="band cover"><div class="wrap">
  <p class="eyebrow inv">Brand identity · v1.0 · November 2026</p>
  <div class="cover-grid">
    {mark("nc3-symbol-reversed", "cover-sym", "NC³ symbol")}
    <div>
      {mark("nc3-wordmark-reversed", "cover-wm", "NC³")}
      <p class="cover-sub">Non-Complicated Calorie Counter</p>
      <p class="cover-lede">An identity for the calorie tracker that only counts the extras. Built on three plates and one open ring.</p>
    </div>
  </div>
  <ol class="toc">
    <li><a href="#concepts">Two concepts</a></li><li><a href="#idea">The idea</a></li><li><a href="#logo">The logo</a></li>
    <li><a href="#system">Logo system</a></li><li><a href="#colour">Colour</a></li><li><a href="#type">Typography</a></li>
    <li><a href="#language">Graphic language</a></li><li><a href="#applications">Applications</a></li>
  </ol>
</div></header>

<main>
<section id="concepts" class="sec"><div class="wrap">
  <p class="num">01</p><h2>Two concepts, one winner</h2>
  <p class="lede">Both references reach for the same four symbols: dumbbell, fork and spoon, flame, decorative pattern. That is the vocabulary of every fitness brand, so neither can ship as drawn. The question is which one hides an idea that can grow into a whole brand.</p>
  <div class="concepts">
    <figure class="cc win"><img src="{c1}" alt="Concept 1: dumbbell built from C-shaped plates with a flame at the centre"><figcaption><b>Concept 1 · Plates and flame</b><span class="tag">Selected</span></figcaption></figure>
    <figure class="cc"><img src="{c2}" alt="Concept 2: fork and spoon growing from leaves between dumbbell weights, flame above"><figcaption><b>Concept 2 · Sprout</b></figcaption></figure>
  </div>
  <div class="tbl"><table class="score">
    <thead><tr><th scope="col">Criterion</th><th scope="col">Concept 1</th><th scope="col">Concept 2</th><th scope="col">Why</th></tr></thead>
    <tbody>{scorecard()}</tbody></table></div>
  <div class="verdict">
    <h3>Why concept 1</h3>
    <p>Look past the fork, spoon and pattern and concept 1 holds one strong idea. <strong>Its weight plates are drawn as the letter C.</strong> A plate is a dinner plate and a weight plate at once. A C is an open ring, which is exactly what the app's daily surplus ring looks like before you reach your goal. And the name, NC³, is N plus three Cs: Non-Complicated Calorie Counter.</p>
    <p>Concept 2 is softer and more decorative. Its central idea, cutlery growing out of leaves, is one of the most used images in nutrition branding. The leaves also say "eat less and lighter", and this app helps people eat <em>more</em>.</p>
  </div>
</div></section>

<section id="idea" class="sec alt"><div class="wrap">
  <p class="num">02</p><h2>From plate to C to C³</h2>
  <p class="lede">The redesign keeps one element from concept 1 and drops everything else. The plate becomes a C, the C is repeated three times, and the flame becomes a paprika core.</p>
  <div class="steps">
    <figure><svg viewBox="0 0 256 256" aria-hidden="true"><path d="{sector(128,128,104,60,0.01,359.99)}" fill="{PINE}"/></svg><figcaption><b>The plate</b>Dinner plate and weight plate in one circle.</figcaption></figure>
    <figure><svg viewBox="0 0 256 256" aria-hidden="true"><path d="{sector(132,128,104,60,34,326)}" fill="{PINE}"/></svg><figcaption><b>The C</b>Open the ring. It becomes a letter and an unfinished goal.</figcaption></figure>
    <figure><svg viewBox="0 0 256 256" aria-hidden="true">{sym(cols=(PINE, PINE, PINE))}</svg><figcaption><b>Three Cs</b>N + C + C + C. The name, drawn.</figcaption></figure>
    <figure><svg viewBox="0 0 256 256" aria-hidden="true">{sym()}</svg><figcaption><b>The extra</b>Concept 1's flame becomes a paprika core: the energy, the extra.</figcaption></figure>
  </div>
  <h3 class="h-sm">Explored and set aside</h3>
  <div class="explored">
    <figure>{work("c3-b")}<figcaption><b>C³ monogram.</b> The literal name. The superscript 3 merged into the C and turned into a blob below 48 px.</figcaption></figure>
    <figure>{work("alt-bead")}<figcaption><b>Ring and bead.</b> A snack completing the ring. It was too close to an existing open-ring-and-dot mark.</figcaption></figure>
    <figure>{work("n3")}<figcaption><b>Bar slot.</b> Plates with a horizontal slot for the bar. It read as a sliced disc rather than three Cs.</figcaption></figure>
  </div>
</div></section>

<section id="logo" class="sec"><div class="wrap">
  <p class="num">03</p><h2>The logo</h2>
  <div class="hero-logo">{mark("nc3-lockup-horizontal", "hl", "NC³ logo")}</div>
  <div class="logo-two">
    <div class="meaning">
      <h3>One shape, four readings</h3>
      <dl>
        <dt>Three Cs</dt><dd>Non-Complicated Calorie Counter. The symbol spells the name.</dd>
        <dt>Plates</dt><dd>Seen from above, a dinner plate. Seen end-on, the plates on a bar. Food and training without drawing either.</dd>
        <dt>A ring still filling</dt><dd>Each opening is the part of today's goal that is still open. The gaps narrow from the core outwards (112°, 84°, 60°): the gap closes as you go.</dd>
        <dt>The extra</dt><dd>Paprika is kept for the core and the ³. It marks the extra calories this app is about.</dd>
      </dl>
      <h3>The wordmark</h3>
      <p>NC³ is drawn, not typed. The N's diagonal sits at exactly 60°. The C shares the plates' flat, radial cuts. The superscript ³ has a flat top, a 45° diagonal tangent to its bowl, and 72% of the main weight, so it stays open at small sizes.</p>
    </div>
    <figure class="construct-f">{construction()}<figcaption>Construction. Three rings of equal weight 22 at radii 104, 69 and 34, spaced 13 apart, all cut radially. The mark sits 4 units right of centre to balance the openings.</figcaption></figure>
  </div>
</div></section>

<section id="system" class="sec alt"><div class="wrap">
  <p class="num">04</p><h2>Logo system</h2>
  <div class="sys">
    <figure class="s-wide on-oat">{mark("nc3-lockup-horizontal", "", "Primary logo")}<figcaption><b>Primary</b>Horizontal lockup. Websites, headers, documents.</figcaption></figure>
    <figure class="s-wide on-pine">{mark("nc3-lockup-horizontal-reversed", "", "Primary logo reversed")}<figcaption><b>Primary, dark</b>On Pine and Pine Deep, with Paprika Light.</figcaption></figure>
    <figure class="on-oat">{mark("nc3-lockup-stacked", "", "Secondary logo")}<figcaption><b>Secondary</b>Stacked, for square and centred layouts.</figcaption></figure>
    <figure class="on-oat">{mark("nc3-symbol", "", "Symbol")}<figcaption><b>Symbol</b>Avatars, stickers, loading, the app.</figcaption></figure>
    <figure class="on-paper">{mark("nc3-app-icon-rounded", "", "App icon")}<figcaption><b>App icon</b>Oat plates, Paprika Light core, on Pine.</figcaption></figure>
    <figure class="on-oat">{mark("nc3-wordmark", "wm-s", "Wordmark")}<figcaption><b>Wordmark</b>When the symbol is already on screen.</figcaption></figure>
    <figure class="on-oat"><div class="small-row">{mark("nc3-symbol-small", "", "Small-size symbol")}{mark("nc3-favicon", "", "Favicon")}</div><figcaption><b>Small cut</b>Two heavier plates for 24 px and below. Favicon.</figcaption></figure>
    <figure class="on-white">{mark("nc3-lockup-horizontal-black", "", "One-colour black")}<figcaption><b>Monochrome</b>One colour for stamps, receipts and fax-grade print.</figcaption></figure>
    <figure class="on-paprika">{mark("nc3-symbol-white", "", "One-colour white")}<figcaption><b>Reversed one-colour</b>White or Oat on Paprika, photos and Pine.</figcaption></figure>
  </div>
  <div class="rules">
    <div class="clear">
      <h3>Clear space and minimum size</h3>
      <div class="cs-box">{mark("nc3-lockup-horizontal", "", "Clear space")}</div>
      <p>Keep clear space of <b>x</b> on every side, where x is the height of the C in the wordmark. Never set the horizontal lockup under <b>96 px</b> or <b>24 mm</b> wide, or the full symbol under <b>32 px</b>. Use the small cut below that.</p>
    </div>
    <div class="misuse-wrap"><h3>Please don't</h3><div class="misuse">{misuse()}</div></div>
  </div>
</div></section>

<section id="colour" class="sec"><div class="wrap">
  <p class="num">05</p><h2>Colour</h2>
  <p class="lede">The palette grows out of the app's existing Toast &amp; Butter colours and adds Pine as the anchor that both references reached for. It is warm and food-led. No gym blacks, no medical blues.</p>
  <div class="prop" aria-label="Colour proportions"><span style="flex:58;background:{OAT}">Oat 58%</span><span style="flex:24;background:{PINE};color:{OAT}">Pine 24%</span><span style="flex:8;background:{PAPRIKA};color:{OAT}">Paprika 8%</span><span style="flex:5;background:{BUTTER}">5%</span><span style="flex:5;background:{COCOA}"></span></div>
  <div class="swatches">{swatches()}</div>
  <div class="tbl"><table class="contrast"><thead><tr><th scope="col">Pair</th><th scope="col">Contrast</th><th scope="col">Use for</th></tr></thead><tbody>{contrast_rows()}</tbody></table></div>
  <p class="note">For print, match the HEX values on coated and uncoated stock before ordering. Ask your printer for the nearest Pantone and approve it on paper rather than on screen.</p>
</div></section>

<section id="type" class="sec alt"><div class="wrap">
  <p class="num">06</p><h2>Typography</h2>
  <p class="lede">Two families, both already in the app and both free for logo and commercial use (SIL Open Font License). The logo itself uses no font.</p>
  <div class="type">
    <div class="ty ty-d"><p class="ty-l">Display · Bricolage Grotesque, 700–800</p><p class="spec-d">Count the extras.</p><p class="spec-d2">Aa Bb Cc 0123456789</p><p class="ty-n">Headlines, big numbers, campaign lines. Tracking −2% at 32 px and up. Optical size follows the font size.</p></div>
    <div class="ty ty-b"><p class="ty-l">Text · Figtree, 400–600</p><p class="spec-b">Set a daily extra-calorie goal, then log only what you snack on. NC³ adds it up, shows what is left, and keeps a week of progress in view.</p><p class="spec-num">620 / 800 kcal · 24 g · 17:25</p><p class="ty-n">Interface, body copy, labels. Tabular figures for every number that updates.</p></div>
  </div>
  <div class="tbl"><table class="scale"><thead><tr><th scope="col">Role</th><th scope="col">Face</th><th scope="col">Size / line</th><th scope="col">Sample</th></tr></thead><tbody>
    <tr><td>Display</td><td>Bricolage 800</td><td>56 / 1.0</td><td><span style="font:800 28px/1 var(--display)">Snack smarter</span></td></tr>
    <tr><td>Heading</td><td>Bricolage 700</td><td>28 / 1.15</td><td><span style="font:700 20px/1.15 var(--display)">Today</span></td></tr>
    <tr><td>Number</td><td>Bricolage 700</td><td>36 / 1.0</td><td><span style="font:700 24px/1 var(--display)">620 kcal</span></td></tr>
    <tr><td>Body</td><td>Figtree 400</td><td>16 / 1.55</td><td>180 kcal to go today.</td></tr>
    <tr><td>Label</td><td>Figtree 600, caps +6%</td><td>12 / 1.3</td><td><span class="eyebrow" style="margin:0">Snacks today</span></td></tr>
  </tbody></table></div>
</div></section>

<section id="language" class="sec"><div class="wrap">
  <p class="num">07</p><h2>Graphic language</h2>
  <div class="lang">
    <figure class="lg-arc"><div class="arc-demo">{big_arc(cls="arc-crop")}</div><figcaption><b>The arc</b>Crop the symbol hard off an edge as a large graphic. Only crop through the left half, so the openings stay visible.</figcaption></figure>
    <figure class="lg-pat">{calendar_pattern()}<figcaption><b>Plate calendar</b>A pattern of days. Each plate is filled to that day's progress, and days on goal get the paprika core. Use it on packaging, backgrounds and share cards.</figcaption></figure>
    <figure class="lg-exp"><div class="exp-demo"><p>Snack<sup>³</sup></p><p>+290<sup>kcal</sup></p></div><figcaption><b>The exponent</b>A raised Paprika label marks the extra: units, new entries, a signature on campaign words. Use it once per layout.</figcaption></figure>
  </div>
  <h3 class="h-sm">Iconography</h3>
  <p class="ico-note">24 px grid, 2 px strokes, square ends and sharp corners, like the logo's flat cuts. Each icon gets one Paprika detail. Where the app uses Lucide, set the stroke to 2 and keep the corners square.</p>
  <div class="icons">{"".join(icon(b, l) for b, l in ICONS)}</div>
  <h3 class="h-sm">Design principles</h3>
  <div class="princ">
    <div><b>One ring, many jobs</b><p>The open plate is the logo, the progress meter, the pattern and the icon base. Before adding a new shape, check whether the ring already does the job.</p></div>
    <div><b>Paprika means extra</b><p>Use the accent only for what was added: the core, the ³, the last snack, a new record. If everything is Paprika, nothing is.</p></div>
    <div><b>Big numbers, plain words</b><p>Calories are the content. Set them large and write like a friend: "180 to go", never "Remaining caloric allowance".</p></div>
    <div><b>Food-warm, not gym-hard</b><p>No dumbbells, flames, muscles or neon. Photograph real snacks in daylight, on oat-toned surfaces.</p></div>
  </div>
</div></section>

<section id="applications" class="sec alt"><div class="wrap">
  <p class="num">08</p><h2>Applications</h2>
  <div class="app-row">
    <figure>{home_screen()}<figcaption><b>App icon on the home screen</b>Pine stands out among the usual whites and blues.</figcaption></figure>
    <figure>{phone_today()}<figcaption><b>Dashboard · Today</b>The surplus ring uses the logo's geometry. The last snack is the Paprika segment.</figcaption></figure>
    <figure>{phone_insights()}<figcaption><b>Dashboard · Insights</b>The week as a row of plates, one per day.</figcaption></figure>
  </div>
  <figure class="wide-f">{landing()}<figcaption><b>Website header and landing page</b>Lockup at 32 px high, one headline, the product in view.</figcaption></figure>
  <div class="social">
    <figure>{profile()}<figcaption><b>Social profile</b>The app icon doubles as the profile picture. The cover is a cropped arc.</figcaption></figure>
    <div class="posts-f"><div class="posts">{post_idea()}{post_tip()}{post_progress()}</div>
      <p class="cap"><b>Post templates</b>Snack idea on Oat, tip on Pine, weekly progress on Paprika (at most one post in six).</p></div>
  </div>
  <figure class="wide-f">{cards()}<figcaption><b>Business card</b>85 × 55 mm. Front: Pine with the cropped arc and reversed wordmark. Back: Oat with the symbol and contact details.</figcaption></figure>
</div></section>
</main>

<footer class="band foot"><div class="wrap">
  {mark("nc3-lockup-horizontal-reversed", "foot-logo", "NC³")}
  <p>Masters, one-colour versions, PNGs, favicon and app icons are in the project's <code>brand/</code> folder. Before registering the mark, run a professional trademark search.</p>
</div></footer>
'''
open(OUT, "w").write(html)
print("wrote", OUT, f"{len(html)/1024:.0f} KB")
