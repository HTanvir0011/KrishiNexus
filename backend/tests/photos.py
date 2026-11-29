"""Synthetic sorting-tray photos for the grading self-checks: spread-out lots (even, mixed sizes, elongated chilies, a
crate with bruised and rotten pieces) and a cluttered room-like scene that is not a lot."""

import base64
import io
import random

from PIL import Image, ImageDraw, ImageFilter


def photo(kind: str, seed: int = 7) -> str:
    rnd = random.Random(seed)
    img = Image.new("RGB", (1600, 1200), (215, 205, 185) if kind == "chili" else (185, 160, 120))
    d = ImageDraw.Draw(img)
    if kind == "clutter":
        # A room-like scene: wall bands, a large dark screen, shelves, odd polygons of very different sizes.
        for y in range(0, 1200, 300):
            d.rectangle((0, y, 1600, y + 140), fill=(150, 125, 95))
        d.rectangle((700, 150, 1450, 640), fill=(25, 25, 30))
        for _ in range(9):
            x, y, s = rnd.randint(60, 1400), rnd.randint(60, 1000), rnd.choice([40, 80, 200, 320])
            d.polygon([(x, y), (x + s, y + s // 5), (x + s // 6, y + s), (x + s // 2, y + s // 3)], fill=(90, 70, 50))
        return _encode(img)
    for r in range(3):
        for c in range(5):
            cx, cy = 190 + c * 300 + rnd.randint(-25, 25), 220 + r * 370 + rnd.randint(-25, 25)
            if kind == "chili":
                d.rounded_rectangle((cx - 120, cy - 22, cx + 120, cy + 22), radius=22, fill=(60, 140, 50))
                continue
            w = rnd.choice([110, 130, 200, 230]) if kind == "mixed" else rnd.randint(175, 200)
            h = int(w * rnd.uniform(0.72, 0.86))
            d.ellipse((cx - w // 2, cy - h // 2, cx + w // 2, cy + h // 2), fill=(196, 122, 92))
            if kind == "crate" and (r, c) in ((0, 3), (1, 3)):
                d.ellipse((cx - 28, cy - 18, cx + 24, cy + 20), fill=(110, 64, 44))   # bruises
            if kind == "crate" and (r, c) == (2, 1):
                for dx, dy in ((-25, -10), (20, 15), (0, 30)):
                    d.ellipse((cx + dx - 18, cy + dy - 14, cx + dx + 18, cy + dy + 14), fill=(52, 48, 36))   # rot
    return _encode(img.filter(ImageFilter.GaussianBlur(1.2)))


def _encode(img: Image.Image) -> str:
    buf = io.BytesIO()
    img.save(buf, "JPEG", quality=88)
    return "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode()


def textured_heap(seed: int = 3) -> str:
    """Twelve textured red potatoes with eyes and soft shadows on a green tarp: close enough to a photo that the trained
    detector finds them (flat ellipses are not; it was trained on real Diamant photos)."""
    import math

    import numpy as np

    rnd = np.random.default_rng(seed)
    width, height, n, skin, bg = 1600, 1200, 12, (178, 92, 70), (62, 84, 58)
    yy, xx = np.mgrid[0:height, 0:width].astype(np.float32)
    img = np.empty((height, width, 3), np.float32)
    img[...] = bg
    light = 1.0 + 0.18 * (1 - (xx / width + yy / height) / 2) - 0.09
    img = (img + ((np.sin(xx / 3.0) * np.sin(yy / 3.0)) * 6 + rnd.normal(0, 7, (height, width)))[..., None]) * light[..., None]
    cols = math.ceil(math.sqrt(n * width / height))
    rows = math.ceil(n / cols)
    for k in range(n):
        r, c = divmod(k, cols)
        radius = rnd.uniform(110, 135)
        cx = (c + 0.5) * width / cols + rnd.uniform(-0.08, 0.08) * width / cols
        cy = (r + 0.5) * height / rows + rnd.uniform(-0.08, 0.08) * height / rows
        aspect, rot, ph = rnd.uniform(0.68, 0.85), rnd.uniform(0, math.pi), rnd.uniform(0, 2 * math.pi, 3)
        dx, dy = xx - cx, yy - cy
        u = dx * math.cos(rot) + dy * math.sin(rot)
        v = (-dx * math.sin(rot) + dy * math.cos(rot)) / aspect
        theta = np.arctan2(v, u)
        edge = radius * (1 + 0.07 * np.sin(2 * theta + ph[0]) + 0.05 * np.sin(3 * theta + ph[1]) + 0.03 * np.sin(5 * theta + ph[2]))
        sx, sy = xx - cx - 0.18 * radius, yy - cy - 0.22 * radius
        shadow_d = np.sqrt((sx * math.cos(rot) + sy * math.sin(rot)) ** 2 + ((-sx * math.sin(rot) + sy * math.cos(rot)) / aspect) ** 2) / edge
        img *= (1 - (np.clip(1.15 - shadow_d, 0, 1) ** 1.5 * 0.55)[..., None])
        inside = np.sqrt(u ** 2 + v ** 2) / edge < 1.0
        shade = np.clip(1.05 - 0.45 * ((dx + 0.35 * radius) ** 2 + (dy + 0.4 * radius) ** 2) ** 0.5 / (1.6 * radius), 0.45, 1.1)
        texture = rnd.normal(0, 9, (height, width)) + 8 * np.sin(xx / 5.3 + ph[0]) * np.sin(yy / 4.1 + ph[1])
        for ch in range(3):
            img[..., ch] = np.where(inside, skin[ch] * shade + texture, img[..., ch])
        for _ in range(int(rnd.integers(3, 7))):   # eyes: small dark dimples
            a, rr = rnd.uniform(0, 2 * math.pi), rnd.uniform(0.2, 0.8) * radius
            eye = ((xx - cx - rr * math.cos(a)) ** 2 + (yy - cy - rr * math.sin(a) * aspect) ** 2 < (0.05 * radius) ** 2) & inside
            img[eye] *= 0.72
    return _encode(Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.8)))
