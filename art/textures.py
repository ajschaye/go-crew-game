"""Draws the surface pictures in public/textures. Everything is made from noise and shapes here, so there is no licence to keep.

    python art/textures.py public/textures
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

OUT = Path(sys.argv[1])
OUT.mkdir(parents=True, exist_ok=True)
rand = np.random.default_rng(7)


def noise(n, cells, octaves=5, fall=0.55):
    """Soft noise that repeats at the edges, from 0 to 1."""
    total, size, weight = np.zeros((n, n)), cells, 1.0
    for _ in range(octaves):
        if size > n:
            break
        grid = rand.random((size, size))
        at = np.arange(n) * size / n
        i, t = at.astype(int), at % 1
        t = t * t * (3 - 2 * t)
        a = grid[i % size] * (1 - t)[:, None] + grid[(i + 1) % size] * t[:, None]
        total += weight * (a[:, i % size] * (1 - t) + a[:, (i + 1) % size] * t)
        size, weight = size * 2, weight * fall
    return (total - total.min()) / (total.max() - total.min())


def normal(height, strength):
    dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * strength
    dy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * strength
    v = np.dstack([-dx, dy, np.ones_like(height)])
    return v / np.linalg.norm(v, axis=2, keepdims=True) * 0.5 + 0.5


def blur(a, r):
    for axis in (0, 1):
        a = sum(np.roll(a, k, axis) for k in range(-r, r + 1)) / (2 * r + 1)
    return a


def rgb(code):
    return np.array([int(code[i:i + 2], 16) / 255 for i in (1, 3, 5)])


def save(name, a, quality=82, size=None):
    im = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8))
    if size:
        im = im.resize((size, size), Image.LANCZOS)
    im.save(OUT / f"{name}.webp", quality=quality, method=6)


N = 1024
Y, X = np.mgrid[0:N, 0:N]


def wall(name, base, vary, trim, glass, wide=False, brick=True, arch=False):
    """Four floors of four windows, seen straight on."""
    dirt = noise(N, 4)
    fine = noise(N, 64, 4)
    if brick:
        high, long = 8, 32
        row = Y // high
        shift = (row % 2) * long // 2
        col = ((X + shift) % N) // long
        tone = rand.random((N // high, N // long))[row, col]
        joint = (Y % high < 1.4) | (((X + shift) % long) < 1.6)
        colour = rgb(base)[None, None] * (1 + (tone[..., None] - 0.5) * vary)
        colour = np.where(joint[..., None], rgb("#a79c8e") * 0.8, colour)
        height = np.where(joint, 0.0, 0.25 + tone * 0.1) + fine * 0.12
    else:
        colour = rgb(base)[None, None] * (0.94 + 0.12 * noise(N, 8)[..., None]) * np.ones((N, N, 1))
        joint = (Y % 128 < 2) | (X % 256 < 2)
        colour = np.where(joint[..., None], colour * 0.7, colour)
        height = np.where(joint, 0.1, 0.3) + fine * 0.06
    colour = colour * (0.82 + 0.3 * dirt[..., None])
    rough = 0.9 - 0.08 * fine
    metal = np.zeros((N, N))
    lights = np.zeros((N, N, 3))
    cell = N // 4
    shade = np.ones((N, N))
    for i in range(16):
        cx, top = (i % 4) * cell, (i // 4) * cell
        w, h = (212, 170) if wide else (116, 160)
        x0, y0 = cx + (cell - w) // 2, top + 46

        def part(a, b, c, d):
            return slice(y0 + b, y0 + d), slice(x0 + a, x0 + c)
        # Stone sill and head.
        for area, up in ((part(-14, h, w + 14, h + 16), 1.0), (part(-10, -24, w + 10, 0), 0.8)):
            colour[area] = rgb(trim) * (0.88 + 0.2 * fine[area][..., None])
            height[area], rough[area] = up + fine[area] * 0.1, 0.8
        if arch:
            xs = (np.arange(-10, w + 10) - w / 2) / (w / 2 + 10)
            for k, x in enumerate(xs):
                rise = int(14 * (1 - x * x))
                area = part(-10 + k, -24 - rise, -9 + k, -24)
                colour[area], height[area] = rgb(trim) * 0.95, 0.8
        # Shadow under the sill and the depth of the opening.
        shade[part(-14, h + 16, w + 14, h + 30)] *= np.linspace(0.62, 1, 14)[:, None]
        frame = rgb("#e6e2d8") if i % 3 or not brick else rgb("#3b4a3f")
        if wide:
            frame = rgb("#4b5157")
        area = part(0, 0, w, h)
        colour[area], height[area], rough[area] = frame, -0.6, 0.5
        panes = [(6, 6, w - 6, h // 2 - 3), (6, h // 2 + 3, w - 6, h - 6)] if not wide else [(5 + k * (w // 3), 5, (k + 1) * (w // 3) - 1, h - 5) for k in range(3)]
        lit = rand.random() < 0.42
        blind = rand.random() * 0.75
        for n, pane in enumerate(panes):
            area = part(*pane)
            ph, pw = pane[3] - pane[1], pane[2] - pane[0]
            down = np.linspace(0, 1, ph)[:, None, None]
            colour[area] = rgb(glass) * (0.7 + 0.5 * down)
            height[area], rough[area], metal[area] = -1.2 + (0.25 if n == 0 and not wide else 0), 0.06, 0.55
            # Curtains or a blind behind the glass.
            if rand.random() < 0.7 and (n == 0 or wide):
                rows = int(ph * blind)
                if rows > 4:
                    cloth = area[0].start, area[0].start + rows
                    piece = (slice(*cloth), area[1])
                    colour[piece] = rgb("#8e8b84") * (0.8 + 0.2 * np.sin(np.arange(pw) * 0.55))[None, :, None]
                    rough[piece], metal[piece] = 0.35, 0.1
            if lit:
                glow = rgb("#ffcf87") if i % 2 else rgb("#ffe5bd")
                lights[area] = glow * (0.55 + 0.45 * down) * (0.85 + 0.15 * np.sin(np.arange(pw) * 0.3))[None, :, None]
        shade[part(0, 0, w, 16)] *= np.linspace(0.45, 1, 16)[:, None]
        shade[part(0, 0, 10, h)] *= np.linspace(0.6, 1, 10)[None, :]
    # Dirt from the rain.
    colour *= (shade * (1 - 0.16 * np.clip((noise(N, 32, 3) - 0.5) * 3, 0, 1)))[..., None]
    save(name, colour, 80)
    save(name + "-n", normal(blur(height, 1), 1.6), 82)
    save(name + "-r", np.dstack([np.ones((N, N)), rough, metal]), 72, 512)
    save(name + "-l", lights, 70, 512)


wall("brick-red", "#8f4331", 0.42, "#c3b8a4", "#1c262f")
wall("brick-tan", "#b08d66", 0.3, "#d5cbb8", "#1f2a33", arch=True)
wall("brick-dark", "#61332a", 0.4, "#9b8f80", "#18212a")
wall("office", "#8b9094", 0.1, "#6f767c", "#22323f", wide=True, brick=False)
wall("stone", "#c4b9a4", 0.1, "#dbd3c2", "#202b34", brick=False, arch=True)

# Asphalt: small stones, patches, a few cracks.
n = 1024
stones, patchy = noise(n, 256, 2), noise(n, 4, 4)
crack = np.abs(noise(n, 5, 6) - 0.5) < 0.0035
grey = 0.19 + 0.12 * (stones - 0.5) + 0.07 * (patchy - 0.5) + 0.05 * rand.random((n, n))
grey = np.where(crack, grey * 0.55, grey)
save("asphalt", np.dstack([grey, grey * 1.005, grey * 1.02]), 78)
save("asphalt-n", normal(blur(stones * 1.0 - crack * 1.5, 1), 1.7), 78, 512)
# Paving: slabs with joints and a few stains.
slab = 256
joint = (X % slab < 5) | (Y % slab < 5)
tone = rand.random((4, 4))[Y // slab, X // slab]
fine, stain = noise(n, 128, 3), noise(n, 6, 4)
stone = (0.6 + 0.07 * tone + 0.08 * (fine - 0.5)) * (0.84 + 0.24 * stain)
spots = noise(n, 24, 2) > 0.93
stone = np.where(spots, stone * 0.75, np.where(joint, 0.32, stone))
save("paving", np.dstack([stone, stone * 0.985, stone * 0.95]), 80)
save("paving-n", normal(blur(np.where(joint, -1.0, fine * 0.35), 1), 2.0), 80, 512)
# Grass and fields from above.
blades, clumps = noise(n, 256, 2), noise(n, 8, 5)
g = 0.55 + 0.35 * (blades - 0.5) + 0.5 * (clumps - 0.5)
save("grass", np.dstack([g * 0.62, g * 0.78, g * 0.36]), 76)
# A spray of leaves, cut out.
m = 512
yy, xx = np.mgrid[0:m, 0:m] / m
leaf = np.zeros((m, m, 4))
for _ in range(210):
    r = 0.42 * np.sqrt(rand.random())
    t = rand.random() * 2 * np.pi
    cx, cy, turn = 0.5 + r * np.cos(t), 0.5 + r * np.sin(t), rand.random() * np.pi * 2
    u = (xx - cx) * np.cos(turn) + (yy - cy) * np.sin(turn)
    v = -(xx - cx) * np.sin(turn) + (yy - cy) * np.cos(turn)
    long, wide = 0.055, 0.024
    inside = (np.abs(u) < long) & (np.abs(v) < wide * (1 - (u / long) ** 2))
    green = np.array([0.22, 0.36, 0.11]) * (0.65 + 0.7 * rand.random()) * np.array([0.9 + 0.35 * rand.random(), 1, 0.9])
    vein = np.where(np.abs(v) < 0.0014, 1.35, 1.0)[..., None]
    leaf[inside] = np.concatenate([np.broadcast_to(green, (m, m, 3)) * vein, np.ones((m, m, 1))], 2)[inside]
# Colour under the clear parts, so edges do not go dark when seen from far.
leaf[leaf[..., 3] == 0, :3] = [0.17, 0.28, 0.09]
save("leaves", leaf, 85)
