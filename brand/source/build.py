"""Build the final NC³ logo masters.
Writes SVGs into OUT (default: scratchpad/final). Colours are brand tokens."""
import os, sys, json
from math import hypot, atan2, degrees, radians, cos, sin, tan
sys.path.insert(0, os.path.dirname(__file__))
from geo import *

OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), "..", "final")
os.makedirs(OUT, exist_ok=True)

PINE, PAPRIKA, OAT = "#17402F", "#D9542A", "#FBF5EA"
PINE_DEEP, PAPRIKA_LT = "#0F2B20", "#EE7446"

# ───────── Symbol: three plates ─────────
RADII = [104, 69, 34]          # outer radii; ring weight 22, spacing 13
T = 22
HALF_GAP = [30, 42, 56]        # opening closes as the rings grow
OPT_SHIFT = 4                  # optical centring: opening removes mass on the right


def symbol_paths(cx=128, cy=128, cols=(PINE, PINE, PAPRIKA), scale=1.0):
    out = []
    for R, hg, c in zip(RADII, HALF_GAP, cols):
        R2 = R * scale
        out.append((sector(cx + OPT_SHIFT * scale, cy, R2, R2 - T * scale, hg, 360 - hg), c))
    return out


def symbol_small_paths(cx=128, cy=128, cols=(PINE, PAPRIKA)):
    """≤24 px cut: two plates, heavier, wider gaps."""
    return [(sector(cx + 5, cy, 108, 108 - 36, 34, 326), cols[0]),
            (sector(cx + 5, cy, 50, 50 - 32, 52, 308), cols[1])]


# ───────── Wordmark: N C ³ (constructed, no fonts) ─────────
H = 100          # cap height
S = 20           # stem
def line_x(p, q, y):
    (x1, y1), (x2, y2) = p, q
    return x1 + (x2 - x1) * (y - y1) / (y2 - y1)


def line_y(p, q, x):
    (x1, y1), (x2, y2) = p, q
    return y1 + (y2 - y1) * (x - x1) / (x2 - x1)


def three(x0, y0, h, s):
    """Flat-top 3: bar, diagonal, round lower bowl open to the left. Returns (path, width)."""
    Rb = h * 0.72 / 2              # bowl outer radius
    rb = Rb - s * 1.03
    rc = (Rb + rb) / 2
    bcx, bcy = x0 + Rb * 0.98, y0 + h - Rb
    xR = bcx + Rb * 0.80           # right end of the top bar
    xL = x0 + Rb * 0.08
    # diagonal at exactly 45°, tangent to the bowl's centreline at -135°; the bar's end follows from it
    th = -135.0
    P2 = pt(bcx, bcy, rc, th)
    P1 = (P2[0] + (P2[1] - (y0 + s * 0.5)), y0 + s * 0.5)
    xR = P1[0] + s * 0.55
    P2 = pt(bcx, bcy, rc, th)
    dx, dy = P2[0] - P1[0], P2[1] - P1[1]
    L = hypot(dx, dy)
    ux, uy = dx / L, dy / L
    nx, ny = -uy, ux                # normal
    off = s * 1.04 / 2
    up = ((P1[0] - nx * off, P1[1] - ny * off), (P2[0] - nx * off, P2[1] - ny * off))
    lo = ((P1[0] + nx * off, P1[1] + ny * off), (P2[0] + nx * off, P2[1] + ny * off))
    # make sure 'up' is the upper-left edge
    if up[0][1] > lo[0][1]:
        up, lo = lo, up
    A = (line_x(up[0], up[1], y0), y0)
    B = (xR, line_y(lo[0], lo[1], xR))
    C = pt(bcx, bcy, Rb, th)
    D = pt(bcx, bcy, rb, th)
    # order the two bowl-end points to match the band edges
    if hypot(C[0] - lo[1][0], C[1] - lo[1][1]) > hypot(D[0] - lo[1][0], D[1] - lo[1][1]):
        C, D = D, C
    diag = poly([A, (xR, y0), B, C, D])
    bar = rect(xL, y0, xR - xL, s)
    bowl = sector(bcx, bcy, Rb, rb, th, 150)
    return bar + diag + bowl, (bcx + Rb) - x0


def wordmark_paths(x0=0, y0=0, cols=(PINE, PINE, PAPRIKA)):
    dN = S * 1.08 / sin(radians(60))
    W_N = dN + H / tan(radians(60))   # diagonal at exactly 60°
    n = N(x0, y0, H, W_N, S, diag=1.08)
    # C: overshoot 1.75% each side, round strokes 4% heavier
    Rc = H * 1.035 / 2
    tc = S * 1.05
    gapN = 15
    ccx = x0 + W_N + gapN + Rc
    ccy = y0 + H / 2
    c = sector(ccx, ccy, Rc, Rc - tc, 40, 320)
    # superscript 3: 66% of cap height, top aligned to cap height
    h3, s3 = H * 0.68, S * 0.72
    x3 = ccx + Rc * 0.84
    t, w3 = three(x3, y0 - 1, h3, s3)
    width = x3 + w3 - x0
    return [(n, cols[0]), (c, cols[1]), (t, cols[2])], width


def write(name, paths, vb, title):
    open(os.path.join(OUT, name), "w").write(svg(paths, vb, title))


# symbol
write("nc3-symbol.svg", symbol_paths(), (0, 0, 256, 256), "NC³ symbol")
write("nc3-symbol-small.svg", symbol_small_paths(), (0, 0, 256, 256), "NC³ symbol, small-size cut")
write("nc3-symbol-reversed.svg", symbol_paths(cols=(OAT, OAT, PAPRIKA_LT)), (0, 0, 256, 256), "NC³ symbol, reversed")

# wordmark
wm, wmw = wordmark_paths()
pad = 0
write("nc3-wordmark.svg", wm, (-2, -4, wmw + 4, H + 8), "NC³ wordmark")
wm_r, _ = wordmark_paths(cols=(OAT, OAT, PAPRIKA_LT))
write("nc3-wordmark-reversed.svg", wm_r, (-2, -4, wmw + 4, H + 8), "NC³ wordmark, reversed")

# horizontal lockup: symbol height 208 → wordmark cap height = 0.48 × symbol
def lockup_h(cols_sym, cols_wm):
    k = 0.96  # wordmark scale (cap height 96 next to a 208 symbol)
    sym = symbol_paths(cx=104, cy=104, cols=cols_sym)
    gx = 104 * 2 + 4 + 44          # symbol width + gap
    wmp, w = wordmark_paths(cols=cols_wm)
    g = [(d, c) for d, c in sym]
    tr = f"translate({gx} {104 - H * k / 2}) scale({k})"
    return g, wmp, tr, gx + w * k


def write_lockup_h(name, cols_sym, cols_wm, title):
    g, wmp, tr, width = lockup_h(cols_sym, cols_wm)
    body = "\n".join(f'  <path d="{d}" fill="{c}"/>' for d, c in g)
    body += f'\n  <g transform="{tr}">\n' + "\n".join(f'    <path d="{d}" fill="{c}"/>' for d, c in wmp) + "\n  </g>"
    open(os.path.join(OUT, name), "w").write(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {f(width + 2)} 208">\n  <title>{title}</title>\n{body}\n</svg>\n')


write_lockup_h("nc3-lockup-horizontal.svg", (PINE, PINE, PAPRIKA), (PINE, PINE, PAPRIKA), "NC³ logo")
write_lockup_h("nc3-lockup-horizontal-reversed.svg", (OAT, OAT, PAPRIKA_LT), (OAT, OAT, PAPRIKA_LT), "NC³ logo, reversed")


def write_lockup_v(name, cols_sym, cols_wm, title):
    wmp, w = wordmark_paths(cols=cols_wm)
    k = 1.0
    width = max(216, w * k)
    sym = symbol_paths(cx=width / 2 - OPT_SHIFT, cy=104, cols=cols_sym)
    body = "\n".join(f'  <path d="{d}" fill="{c}"/>' for d, c in sym)
    tr = f"translate({f((width - w * k) / 2)} {208 + 40}) scale({k})"
    body += f'\n  <g transform="{tr}">\n' + "\n".join(f'    <path d="{d}" fill="{c}"/>' for d, c in wmp) + "\n  </g>"
    open(os.path.join(OUT, name), "w").write(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {f(width)} {208 + 40 + H + 2}">\n  <title>{title}</title>\n{body}\n</svg>\n')


write_lockup_v("nc3-lockup-stacked.svg", (PINE, PINE, PAPRIKA), (PINE, PINE, PAPRIKA), "NC³ logo, stacked")
write_lockup_v("nc3-lockup-stacked-reversed.svg", (OAT, OAT, PAPRIKA_LT), (OAT, OAT, PAPRIKA_LT), "NC³ logo, stacked, reversed")

# app icon: pine tile, oat plates, paprika core (symbol at 62% of tile)
def app_icon(name, bg, cols, rx=0):
    k = 0.62
    sym = symbol_paths(cx=128, cy=128, cols=cols, scale=1)
    inner = "\n".join(f'    <path d="{d}" fill="{c}"/>' for d, c in sym)
    tile = f'  <rect width="256" height="256" rx="{rx}" fill="{bg}"/>\n' if bg else ""
    open(os.path.join(OUT, name), "w").write(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">\n  <title>NC³ app icon</title>\n{tile}'
        f'  <g transform="translate(128 128) scale({k}) translate(-128 -128)">\n{inner}\n  </g>\n</svg>\n')


app_icon("nc3-app-icon.svg", PINE, (OAT, OAT, PAPRIKA_LT))           # square, platform masks it
app_icon("nc3-app-icon-rounded.svg", PINE, (OAT, OAT, PAPRIKA_LT), rx=57)
app_icon("nc3-app-icon-light.svg", OAT, (PINE, PINE, PAPRIKA), rx=57)

# favicon: small cut on a pine rounded tile
sm = symbol_small_paths(cols=(OAT, PAPRIKA_LT))
inner = "\n".join(f'    <path d="{d}" fill="{c}"/>' for d, c in sm)
open(os.path.join(OUT, "nc3-favicon.svg"), "w").write(
    f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">\n  <title>NC³</title>\n'
    f'  <rect width="256" height="256" rx="56" fill="{PINE}"/>\n'
    f'  <g transform="translate(128 128) scale(0.74) translate(-128 -128)">\n{inner}\n  </g>\n</svg>\n')
print("built", sorted(os.listdir(OUT)))
