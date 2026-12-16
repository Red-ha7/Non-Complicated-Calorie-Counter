"""Geometry helpers for the NC³ marks. All shapes are filled paths (no strokes)."""
from math import cos, sin, radians, hypot


def f(v):
    return f"{v:.2f}".rstrip("0").rstrip(".")


def pt(cx, cy, r, deg):
    a = radians(deg)
    return cx + r * cos(a), cy + r * sin(a)


def sector(cx, cy, R, r, a1, a2):
    """Annular sector drawn clockwise (SVG angles, y down) from a1 to a2, flat radial ends."""
    span = (a2 - a1) % 360 or 360
    large = 1 if span > 180 else 0
    x1, y1 = pt(cx, cy, R, a1)
    x2, y2 = pt(cx, cy, R, a2)
    x3, y3 = pt(cx, cy, r, a2)
    x4, y4 = pt(cx, cy, r, a1)
    return (f"M{f(x1)} {f(y1)}A{f(R)} {f(R)} 0 {large} 1 {f(x2)} {f(y2)}"
            f"L{f(x3)} {f(y3)}A{f(r)} {f(r)} 0 {large} 0 {f(x4)} {f(y4)}Z")


def disc(cx, cy, r):
    return (f"M{f(cx - r)} {f(cy)}A{f(r)} {f(r)} 0 1 1 {f(cx + r)} {f(cy)}"
            f"A{f(r)} {f(r)} 0 1 1 {f(cx - r)} {f(cy)}Z")


def ring(cx, cy, R, r):
    """Full ring: outer circle clockwise, inner counter-clockwise (works with nonzero)."""
    inner = (f"M{f(cx - r)} {f(cy)}A{f(r)} {f(r)} 0 1 0 {f(cx + r)} {f(cy)}"
             f"A{f(r)} {f(r)} 0 1 0 {f(cx - r)} {f(cy)}Z")
    return disc(cx, cy, R) + inner


def poly(points):
    return "M" + "L".join(f"{f(x)} {f(y)}" for x, y in points) + "Z"


def rect(x, y, w, h):
    return poly([(x, y), (x + w, y), (x + w, y + h), (x, y + h)])


def N(x0, y0, H, W, s, diag=1.06):
    """Geometric N: two stems + parallelogram diagonal of perpendicular weight s*diag."""
    target = s * diag
    d = target
    for _ in range(80):
        thick = d * H / hypot(W - d, H)
        d += (target - thick) * 0.5
    return (rect(x0, y0, s, H) + rect(x0 + W - s, y0, s, H)
            + poly([(x0, y0), (x0 + d, y0), (x0 + W, y0 + H), (x0 + W - d, y0 + H)]))


def svg(paths, vb, title="NC3"):
    """paths: list of (d, fill)."""
    body = "\n".join(f'  <path d="{d}" fill="{fill}"/>' for d, fill in paths)
    x, y, w, h = vb
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{f(x)} {f(y)} {f(w)} {f(h)}">\n'
            f"  <title>{title}</title>\n{body}\n</svg>\n")
