"""Builds the people in public/models from the MakeHuman base body and Quaternius' animations, both CC0. See art/README.md.

    python art/people.py MAKEHUMAN_DATA_DIR ANIMATION_LIBRARY.gltf OUT_DIR [name ...]
"""
import json
import math
import sys
from pathlib import Path

import bpy  # first, because it brings bmesh and mathutils
import bmesh
from mathutils import Matrix, Quaternion, Vector, noise

DATA, LIBRARY, OUT = Path(sys.argv[1]), sys.argv[2], Path(sys.argv[3])
ONLY = sys.argv[4:]

CLIPS = {"Idle_Loop": "idle", "Walk_Loop": "walk", "Jog_Fwd_Loop": "run", "Interact": "use", "Fixing_Kneeling": "kneel",
         "Pistol_Aim_Neutral": "hold", "Sitting_Idle_Loop": "sit", "PickUp_Table": "lift",
         "Idle_Talking_Loop": "talk"}
MOVES = ["idle", "walk"]
PEOPLE = {
    # `body` is sex, age, muscle, weight, ancestry. Colours are sRGB.
    "firefighter": dict(body=("male", "young", "averagemuscle", "averageweight", "african"), skin="#8a5a3c", hair="#1a1412", gear="fire",
                        clips=["idle", "walk", "run", "use", "kneel", "hold"]),
    "partner": dict(body=("female", "young", "averagemuscle", "averageweight", "caucasian"), skin="#dca583", hair="#6b3f22", gear="fire",
                    clips=["idle", "walk", "run", "use", "kneel", "hold", "talk"]),
    "loader": dict(body=("male", "young", "averagemuscle", "maxweight", "asian"), skin="#c99870", hair="#17120f",
                   top="#2b3a55", legs="#23262d", shoes="#17181a", vest=True, clips=["idle", "walk", "run", "use", "talk"]),
    "crew": dict(body=("female", "young", "averagemuscle", "averageweight", "caucasian"), skin="#d9a27e", hair="#4a2c1a", style="bun",
                 top="#2b3a55", legs="#23262d", shoes="#17181a", vest=True, clips=["idle", "walk", "run", "use", "lift"]),
    "pilot": dict(body=("male", "young", "averagemuscle", "averageweight", "asian"), skin="#d3a17c", hair="#15110f",
                  top="#eef1f5", legs="#1b2233", shoes="#111214", tie="#151b2b", clips=["idle", "sit"]),
    "man": dict(body=("male", "young", "averagemuscle", "maxweight", "caucasian"), skin="#dba888", hair="#5b3a22",
                top="#3d6b8f", legs="#39414d", shoes="#5a3b26", clips=["idle", "walk", "sit"]),
    "woman": dict(body=("female", "young", "averagemuscle", "averageweight", "african"), skin="#7a4d34", hair="#17110f", style="long",
                  top="#c8553d", legs="#2c3550", shoes="#e8e4dc", clips=["idle", "walk", "sit", "talk"]),
    "grandpa": dict(body=("male", "old", "averagemuscle", "averageweight", "asian"), skin="#cf9f7e", hair="#c9c9c9",
                    top="#6d7f5c", legs="#6b5b48", shoes="#3b2a1e", clips=MOVES),
    "grandma": dict(body=("female", "old", "averagemuscle", "averageweight", "caucasian"), skin="#e0b59b", hair="#dcdcdc", style="bun",
                    top="#8d6aa5", legs="#44474f", shoes="#4a3a36", clips=MOVES),
    "girl": dict(body=("female", "child", "averagemuscle", "averageweight", "asian"), skin="#dfae88", hair="#1d1512", style="long",
                 top="#f0b429", legs="#3f5f9a", shoes="#f3f3f3", clips=MOVES),
    "boy": dict(body=("male", "child", "averagemuscle", "averageweight", "african"), skin="#8d5d41", hair="#17110f",
                top="#2f9e6e", legs="#3a3f47", shoes="#d64545", clips=MOVES),
}
SIDES = (("L", "l"), ("R", "r"))
FINGERS = {"thumb": 1, "f_index": 2, "f_middle": 3, "f_ring": 4, "f_pinky": 5}


def colour(code):
    """sRGB code to linear, which is what glTF vertex colours hold."""
    rgb = [int(code[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb]


def read_base():
    spots, groups, group = [], {}, None
    for line in (DATA / "3dobjs/base.obj").read_text().splitlines():
        part = line.split()
        if not part:
            continue
        if part[0] == "v":
            spots.append(Vector(map(float, part[1:4])))
        elif part[0] == "g":
            group = groups.setdefault(part[1], [])
        elif part[0] == "f":
            group.append([int(p.split("/")[0]) - 1 for p in part[1:]])
    return spots, groups


def morph(spots, name, amount=1.0):
    path = DATA / f"targets/macrodetails/{name}.target"
    if not path.exists():
        print("missing target", name)
        return
    for line in path.read_text().splitlines():
        if line and line[0] != "#":
            i, x, y, z = line.split()
            spots[int(i)] += Vector((float(x), float(y), float(z))) * amount


BASE, GROUPS = read_base()


def joint(spots, name):
    used = {i for face in GROUPS["joint-" + name] for i in face}
    return sum((spots[i] for i in used), Vector()) / len(used)


def joints(spots):
    """Start and end of every bone of the animation library, on this body."""
    j = lambda name: joint(spots, name)
    top = j("head-2")
    out = {
        "DEF-hips": (j("pelvis"), j("spine-4")), "DEF-spine.001": (j("spine-4"), j("spine-3")),
        "DEF-spine.002": (j("spine-3"), j("spine-2")), "DEF-spine.003": (j("spine-2"), j("neck")),
        "DEF-neck": (j("neck"), j("head")), "DEF-head": (j("head"), top),
    }
    for S, s in SIDES:
        out |= {
            f"DEF-shoulder.{S}": (j(f"{s}-clavicle"), j(f"{s}-shoulder")), f"DEF-upper_arm.{S}": (j(f"{s}-shoulder"), j(f"{s}-elbow")),
            f"DEF-forearm.{S}": (j(f"{s}-elbow"), j(f"{s}-hand")), f"DEF-hand.{S}": (j(f"{s}-hand"), j(f"{s}-finger-3-1")),
            f"DEF-thigh.{S}": (j(f"{s}-upper-leg"), j(f"{s}-knee")), f"DEF-shin.{S}": (j(f"{s}-knee"), j(f"{s}-ankle")),
            f"DEF-foot.{S}": (j(f"{s}-ankle"), j(f"{s}-foot-1")), f"DEF-toe.{S}": (j(f"{s}-foot-1"), j(f"{s}-foot-2")),
        }
        for finger, n in FINGERS.items():
            for k in (1, 2, 3):
                out[f"DEF-{finger}.0{k}.{S}"] = (j(f"{s}-finger-{n}-{k}"), j(f"{s}-finger-{n}-{k + 1}"))
    return out


def library_bone(name):
    """The animation library's bone for a MakeHuman one."""
    stem, _, side = name.partition(".")
    table = [("spine05", "hips"), ("root", "hips"), ("pelvis", "hips"), ("spine04", "spine.001"), ("spine03", "spine.002"),
             ("spine02", "spine.002"), ("spine01", "spine.003"), ("breast", "spine.003"), ("neck", "neck"),
             ("clavicle", "shoulder"), ("shoulder", "shoulder"), ("upperarm", "upper_arm"), ("lowerarm", "forearm"),
             ("wrist", "hand"), ("metacarpal", "hand"), ("upperleg", "thigh"), ("lowerleg", "shin"), ("foot", "foot"), ("toe", "toe")]
    if stem.startswith("finger"):
        finger, k = stem[6:].split("-")
        return f"DEF-{ {v: k for k, v in FINGERS.items()}[int(finger)] }.0{k}.{side}"
    for start, to in table:
        if stem.startswith(start):
            return f"DEF-{to}.{side}" if side and to not in ("hips", "spine.003", "neck") else f"DEF-{to}"
    return "DEF-head"


def read_weights():
    weights = [dict() for _ in BASE]
    for bone, pairs in json.loads((DATA / "rigs/default_weights.mhw").read_text())["weights"].items():
        to = library_bone(bone)
        for i, w in pairs:
            weights[i][to] = weights[i].get(to, 0) + w
    return weights


WEIGHTS = read_weights()


def metres(v):
    return Vector((v.x, -v.z, v.y)) * 0.1


class Builder:
    """Collects coloured, weighted faces into one mesh."""

    def __init__(self):
        self.mesh = bmesh.new()
        self.deform = self.mesh.verts.layers.deform.new()
        self.paint = self.mesh.loops.layers.float_color.new("Color")
        self.bones = []

    def bone(self, name):
        if name not in self.bones:
            self.bones.append(name)
        return self.bones.index(name)

    def add(self, verts, faces, weights, paint, cuts=()):
        """`paint` is a colour, or a function from the middle of a face to a colour. `cuts` are planes, as a point, a
        direction and a test, that faces are split along so that stripes have clean edges."""
        made, new = [], []
        for spot, weight in zip(verts, weights):
            v = self.mesh.verts.new(spot)
            total = sum(weight.values()) or 1
            for name, w in weight.items():
                v[self.deform][self.bone(name)] = w / total
            made.append(v)
        for face in faces:
            if len(set(face)) < 3:
                continue
            try:
                f = self.mesh.faces.new([made[i] for i in face])
            except ValueError:
                continue
            f.smooth = True
            new.append(f)
        for point, normal, test in cuts:
            hit = [f for f in new if f.is_valid and test(f.calc_center_median())]
            rest = [f for f in new if f.is_valid and f not in set(hit)]
            geom = list({e for f in hit for e in (*f.verts, *f.edges)}) + hit
            cut = bmesh.ops.bisect_plane(self.mesh, geom=geom, plane_co=point, plane_no=normal, dist=1e-5)
            new = list({f for f in cut["geom"] if isinstance(f, bmesh.types.BMFace)} | set(rest))
        for f in new:
            c = paint(f.calc_center_median()) if callable(paint) else paint
            for loop in f.loops:
                loop[self.paint] = (*c, 1)

    def solid(self, verts, faces, bone, paint):
        self.add(verts, faces, [{bone: 1}] * len(verts), paint)


def patch(spots, faces):
    """The used corners of some faces, renumbered."""
    used = sorted({i for f in faces for i in f})
    number = {i: n for n, i in enumerate(used)}
    return used, [spots[i].copy() for i in used], [[number[i] for i in f] for f in faces]


def garment(verts, faces, out, smooth, creases=0.0, hem=0.0, shape=None, trim=None):
    """Turns a patch of skin into cloth: evens out the muscles, moves it outwards, and closes the edges."""
    links = [set() for _ in verts]
    edges = {}
    for f in faces:
        for a, b in zip(f, f[1:] + f[:1]):
            links[a].add(b), links[b].add(a)
            edges[tuple(sorted((a, b)))] = edges.get(tuple(sorted((a, b))), 0) + 1
    rim = {i for e, n in edges.items() if n == 1 for i in e}
    for _ in range(smooth):
        verts = [v if i in rim else v.lerp(sum((verts[k] for k in links[i]), Vector()) / len(links[i]), 0.5) for i, v in enumerate(verts)]
    if trim:
        verts = [trim(v) if i in rim else v for i, v in enumerate(verts)]
    if shape:
        verts = shape(verts)
        for _ in range(18):
            verts = [v if i in rim else v.lerp(sum((verts[k] for k in links[i]), Vector()) / len(links[i]), 0.5) for i, v in enumerate(verts)]
    normals = [Vector() for _ in verts]
    for f in faces:
        n = (verts[f[1]] - verts[f[0]]).cross(verts[f[2]] - verts[f[0]])
        for i in f:
            normals[i] += n
    moved = []
    for v, n in zip(verts, normals):
        n = n.normalized() if n.length else Vector((0, 0, 1))
        fold = noise.noise(Vector((v.x * 13, v.y * 13, v.z * 24))) * creases
        moved.append(v + n * (out + fold))
    # A hem that turns back towards the body, so no gap shows at the edges.
    count = len(moved)
    inner = {i: count + n for n, i in enumerate(sorted(rim))}
    source = list(range(count)) + sorted(rim)
    moved += [verts[i] - normals[i].normalized() * hem for i in sorted(rim)]
    directed = {(a, b) for f in faces for a, b in zip(f, f[1:] + f[:1])}
    extra = [[b, a, inner[a], inner[b]] for a, b in directed if edges[tuple(sorted((a, b)))] == 1]
    return moved, faces + extra, source


def hang(verts, centre, top, bottom, ease=0.0, sectors=24):
    """Lets the cloth of a coat or shirt fall straight from the widest part above it."""
    turn = lambda v: int((math.atan2(v.y - centre.y, v.x - centre.x) / (2 * math.pi) + 0.5) * sectors) % sectors
    far = lambda v: math.hypot(v.x - centre.x, v.y - centre.y)
    levels = 16
    level = lambda v: min(levels - 1, max(0, int((top - v.z) / (top - bottom) * levels)))
    widest = [[0.0] * levels for _ in range(sectors)]
    for v in verts:
        widest[turn(v)][level(v)] = max(widest[turn(v)][level(v)], far(v))
    for sector in widest:
        for n in range(1, levels):
            sector[n] = max(sector[n], sector[n - 1] * 0.985)
    out = []
    for v in verts:
        if v.z > top:
            out.append(v)
            continue
        s, n = turn(v), level(v)
        around = [widest[(s + k) % sectors][min(levels - 1, max(0, n + j))] for k in (-1, 0, 1) for j in (-1, 0, 1)]
        want = max(far(v), 0.94 * sum(around) / 9) + ease * min(1, (top - v.z) / (top - bottom))
        scale = want / max(far(v), 1e-4)
        out.append(Vector((centre.x + (v.x - centre.x) * scale, centre.y + (v.y - centre.y) * scale, v.z)))
    return out


def sleeve_shape(verts, chain, widths):
    """Gives an arm or leg at least the width of a sleeve. `chain` is the joints and `widths` the sizes at them."""
    out = []
    for v in verts:
        best = None
        for (a, b), (wa, wb) in zip(zip(chain, chain[1:]), zip(widths, widths[1:])):
            t = min(1, max(0, (v - a).dot(b - a) / (b - a).length_squared))
            axis = a.lerp(b, t)
            if best is None or (v - axis).length < best[0]:
                best = ((v - axis).length, axis, wa + (wb - wa) * t)
        far, axis, wide = best
        out.append(axis + (v - axis) * (max(far, wide) / max(far, 1e-4)))
    return out


def ring_solid(rings):
    """Joins rings of equal size, listed from top to bottom."""
    size = len(rings[0])
    faces = [[r * size + i, (r + 1) * size + i, (r + 1) * size + (i + 1) % size, r * size + (i + 1) % size]
             for r in range(len(rings) - 1) for i in range(size)]
    return [v for ring in rings for v in ring], faces


def ellipse(centre, a, b_front, b_back, n=28, lift=lambda t: 0):
    out = []
    for i in range(n):
        t = 2 * math.pi * i / n
        y = math.sin(t)
        out.append(centre + Vector((math.cos(t) * a, y * (b_back if y > 0 else b_front), lift(t))))
    return out


def helmet(build, head, size):
    """A New York style leather helmet: a tall crown with ribs, and a brim that is long at the back."""
    black, yellow = colour("#1b1c1f"), colour("#e9c43c")
    c = head + Vector((0, -0.006, 0)) * size
    rings = []
    for z, r in [(0.155, 0.004), (0.152, 0.035), (0.138, 0.068), (0.11, 0.094), (0.07, 0.108), (0.025, 0.113), (0.012, 0.114)]:
        ring = ellipse(c + Vector((0, 0, z * size)), r * 0.93 * size, r * 1.1 * size, r * 1.16 * size, 32)
        if 0.03 < z < 0.15:
            ring = [v + (v - c).normalized() * (0.004 * size if i % 4 == 0 else 0) for i, v in enumerate(ring)]
        rings.append(ring)
    drop = lambda t: (-0.028 if math.sin(t) > 0 else -0.004) * abs(math.sin(t)) * size
    rings.append(ellipse(c + Vector((0, 0, 0.004 * size)), 0.145 * size, 0.165 * size, 0.225 * size, 32, drop))
    rings.append(ellipse(c + Vector((0, 0, -0.006 * size)), 0.143 * size, 0.163 * size, 0.222 * size, 32, drop))
    rings.append(ellipse(c + Vector((0, 0, -0.002 * size)), 0.1 * size, 0.108 * size, 0.115 * size, 32))
    verts, faces = ring_solid(rings)
    build.solid(verts, [f[::-1] for f in faces], "DEF-head", black)
    # Front shield and reflective squares around the crown.
    front = c + Vector((0, -0.132 * size, 0.07 * size))
    shape = [(-0.038, 0.055), (0.038, 0.055), (0.044, 0.0), (0.026, -0.045), (-0.026, -0.045), (-0.044, 0.0)]
    for grow, forward, paint in ((1.15, 0, colour("#f2f2f0")), (1.0, -0.004, colour("#b3161c"))):
        build.solid([front + Vector((x * grow, forward + 0.012 * (abs(x) / 0.04), z * grow)) * size for x, z in shape], [[5, 4, 3, 2, 1, 0]], "DEF-head", paint)
    for t in (-2.5, -0.64, 0.35, 1.2, 1.94, 2.79):
        mid = c + Vector((math.cos(t) * 0.109, math.sin(t) * 0.13, 0.035)) * size
        side = Vector((-math.sin(t), math.cos(t), 0)) * 0.014 * size
        away = Vector((math.cos(t), math.sin(t), 0)) * 0.004 * size
        up = Vector((0, 0, 0.012 * size))
        build.solid([mid + away - side - up, mid + away + side - up, mid + away + side + up, mid + away - side + up], [[0, 1, 2, 3]], "DEF-head", yellow)


def tube(a, b, r0, r1=None, n=12):
    axis = (b - a).normalized()
    side = axis.orthogonal().normalized()
    other = axis.cross(side)
    r1 = r0 if r1 is None else r1
    along = [(0, 0.02), (0, 0.75), (0.06, 1), (0.94, 1), (1, 0.75), (1, 0.02)]
    rings = [[a.lerp(b, t) + (side * math.cos(k) + other * math.sin(k)) * (r0 + (r1 - r0) * t) * s
              for k in (2 * math.pi * i / n for i in range(n))] for t, s in along]
    verts, faces = ring_solid(rings)
    return verts, [f[::-1] for f in faces]


def make(name, spec, source, clips):
    spots = [v.copy() for v in BASE]
    sex, age, muscle, weight, ancestry = spec["body"]
    morph(spots, f"universal-{sex}-{age}-{muscle}-{weight}")
    morph(spots, f"{ancestry}-{sex}-{age}")
    if (DATA / f"targets/macrodetails/proportions").exists() and age != "child":
        morph(spots, f"proportions/{sex}-{age}-{muscle}-{weight}-idealproportions", 0.6)
    ground = joint(spots, "ground").y
    spots = [metres(Vector((v.x, v.y - ground, v.z))) for v in spots]
    low = min(spots[i].z for f in GROUPS["body"] for i in f)
    spots = [v - Vector((0, 0, low)) for v in spots]
    bones = joints(spots)
    head, neck = bones["DEF-head"][0], bones["DEF-neck"][0]
    size = (max(spots[i].z for f in GROUPS["body"] for i in f) - head.z) / 0.215
    main = [max(w, key=w.get) if w else "DEF-head" for w in WEIGHTS]
    part = lambda f: main[max(f, key=lambda i: WEIGHTS[i].get(main[i], 0))]
    middle = lambda f: sum((spots[i] for i in f), Vector()) / len(f)
    fire = spec.get("gear") == "fire"

    zones = {"head": [], "hands": [], "arms": [], "torso": [], "legs": [], "feet": []}
    sleeve = {s: bones[f"DEF-forearm.{s}"] for s in "LR"}
    ankle = bones["DEF-shin.L"][1].z
    waist = bones["DEF-hips"][1].z + (0.0 if fire else -0.01) * size
    crotch = bones["DEF-thigh.L"][0].z - 0.075 * size
    hem = crotch + (-0.03 if fire else 0.05) * size
    tucked = bool(spec.get("tie"))
    if tucked:
        hem = waist
    long_sleeves = tucked or fire or spec.get("vest") or name in ("grandpa", "grandma")
    for f in GROUPS["body"]:
        bone, mid = part(f), middle(f)
        side = "L" if mid.x > 0 else "R"
        start, end = sleeve[side]
        along = (mid - start).dot(end - start) / (end - start).length_squared
        upper = bones[f"DEF-upper_arm.{side}"]
        up_arm = (mid - upper[0]).dot(upper[1] - upper[0]) / (upper[1] - upper[0]).length_squared
        if bone in ("DEF-neck", "DEF-head") or (bone == "DEF-spine.003" and mid.z > neck.z + 0.012 and abs(mid.x) < 0.075 * size):
            zones["head"].append(f)
        elif any(k in bone for k in ("hand", "thumb", "f_")) or ("forearm" in bone and along > 0.93):
            zones["hands"].append(f)
        elif "forearm" in bone or ("upper_arm" in bone and not long_sleeves and up_arm > 0.55):
            zones["arms"].append(f)
        elif "foot" in bone or "toe" in bone or ("shin" in bone and mid.z < ankle + (0.02 if not fire else 0.1)):
            zones["feet"].append(f)
        else:
            if "thigh" in bone or "shin" in bone or mid.z < hem + 0.035 * size:
                zones["legs"].append(f)
            if mid.z > hem and "shin" not in bone and ("thigh" not in bone or mid.z > hem):
                zones["torso"].append(f)

    build = Builder()
    skin, hair = colour(spec["skin"]), colour(spec["hair"])
    eye = {s: joint(BASE, f"{s}-eye") for s in "lr"}
    eyes = [sum((spots[i] for i in {i for f in GROUPS[f"helper-{s}-eye"] for i in f}), Vector()) / len({i for f in GROUPS[f"helper-{s}-eye"] for i in f}) for s in "lr"]
    mouth = metres(Vector((0, 0, 0))) + (joint_m(spots, "mouth"))
    lips = [c * k for c, k in zip(skin, (0.82, 0.55, 0.55))]

    def face_paint(p):
        for e in eyes:
            d = p - e
            if 0.017 * size < d.z < 0.0245 * size and abs(d.x) < 0.021 * size and d.y < 0.012:
                return [a * 0.75 + b * 0.25 for a, b in zip(hair, skin)]
        d = p - mouth
        if abs(d.x) < 0.024 * size and abs(d.z) < 0.0085 * size and p.y < mouth.y - 0.004:
            return lips
        warm = 0.93 + 0.1 * noise.noise(p * 40)
        return [skin[0] * warm, skin[1] * warm * 0.98, skin[2] * warm * 0.98]

    used, verts, faces = patch(spots, zones["head"])
    build.add(verts, faces, [WEIGHTS[i] for i in used], face_paint)
    for e, s in zip(eyes, "lr"):
        used, verts, faces = patch(spots, GROUPS[f"helper-{s}-eye"])
        radius = max((v - e).length for v in verts)

        def eye_paint(p, e=e, radius=radius):
            d = p - e
            off = math.hypot(d.x, d.z) / radius
            if d.y > 0 or off > 0.62:
                return colour("#f2efe9")
            return colour("#0a0a0b") if off < 0.27 else colour("#4a3222")
        build.solid(verts, faces, "DEF-head", eye_paint)

    top = head.z + 0.215 * size
    if not fire:
        line = lambda p: p.z > eyes[0].z + 0.052 * size if p.y < head.y - 0.045 * size else p.z > eyes[0].z + (-0.005 if p.y < head.y + 0.01 * size else -0.055) * size
        scalp = [f for f in zones["head"] if part(f) == "DEF-head" and line(middle(f)) and not (abs(middle(f).x) > 0.069 * size and middle(f).z < eyes[0].z + 0.03 * size)]
        used, verts, faces = patch(spots, scalp)
        shine = lambda p: [c * (0.8 + 0.5 * noise.noise(Vector((p.x * 90, p.y * 20, p.z * 12)))) for c in hair]
        thick = {"long": 0.02, "bun": 0.012}.get(spec.get("style"), 0.013 if age != "old" else 0.007)
        verts, faces, source_ids = garment(verts, faces, thick * size, 3, 0.006, 0.004)
        build.solid(verts, faces, "DEF-head", shine)
        if spec.get("style") == "long":
            c = Vector((0, head.y + 0.035 * size, 0))
            rings = [ellipse(Vector((0, c.y + dy * size, eyes[0].z + dz * size)), w * size, d * size, d2 * size, 24)
                     for dz, w, d, d2, dy in ((0.075, 0.07, 0.03, 0.075, 0), (0.02, 0.09, 0.022, 0.085, 0), (-0.05, 0.092, 0.012, 0.075, 0.005), (-0.12, 0.09, 0.012, 0.06, 0.012), (-0.17, 0.07, 0.01, 0.045, 0.018), (-0.185, 0.02, 0.005, 0.01, 0.025))]
            verts, faces = ring_solid(rings)
            verts = [v + Vector((0, 0.012 * noise.noise(Vector((v.x * 70, 0, v.z * 9))), 0)) for v in verts]
            build.add(verts, [f[::-1] for f in faces], [{"DEF-head": 1} if v.z > eyes[0].z - 0.09 * size else {"DEF-head": 0.6, "DEF-neck": 0.4} for v in verts], shine)
        if spec.get("style") == "bun":
            c = Vector((0, head.y + 0.125 * size, eyes[0].z + 0.045 * size))
            verts, faces = ring_solid([ellipse(c + Vector((0, 0, math.cos(k) * 0.036 * size)), *(max(0.001, math.sin(k)) * 0.04 * size,) * 3, 14) for k in (math.pi * i / 8 for i in range(9))])
            build.solid(verts, [f[::-1] for f in faces], "DEF-head", shine)

    if fire:
        helmet(build, Vector((0, head.y + 0.018 * size, eyes[0].z + 0.045 * size)), size * 1.06)
        coat, trim, silver = colour("#2b2924"), colour("#d5e021"), colour("#d3d6da")
        hands, shoes = colour("#7d6a45"), colour("#141516")
    else:
        above, below = colour(spec["top"]), colour(spec["legs"])
        hands, shoes = None, colour(spec["shoes"])
        if not long_sleeves:
            used, verts, faces = patch(spots, zones["arms"])
            build.add(verts, faces, [WEIGHTS[i] for i in used], face_paint)

    def on_arm(p):
        S = "L" if p.x > 0 else "R"
        chain = [bones[f"DEF-upper_arm.{S}"][0], bones[f"DEF-forearm.{S}"][0], bones[f"DEF-forearm.{S}"][1]]
        near = min((p - a.lerp(b, min(1, max(0, (p - a).dot(b - a) / (b - a).length_squared)))).length for a, b in zip(chain, chain[1:]))
        return abs(p.x) > 0.165 * size and near < 0.105 * size
    up = Vector((0, 0, 1))
    stripes = [(waist + 0.02 * size, 0.034 * size), (neck.z - 0.2 * size, 0.034 * size)] if fire else [(waist + 0.09 * size, 0.026 * size)]
    cuffs = [0.62, 0.86] if fire else []

    def along_arm(p):
        start, end = sleeve["L" if p.x > 0 else "R"]
        return (p - start).dot(end - start) / (end - start).length_squared

    def top_paint(p):
        if fire:
            if on_arm(p):
                t = along_arm(p)
                return silver if 0.69 < t < 0.79 else trim if cuffs[0] < t < cuffs[1] else coat
            for z, wide in stripes:
                if abs(p.z - z) < wide:
                    return silver if abs(p.z - z) < wide * 0.4 else trim
            return colour("#121210") if abs(p.x) < 0.01 and p.y < 0 else coat
        if tucked and p.y < head.y and abs(p.x) < 0.022 * size and p.z > waist + 0.04:
            return colour(spec["tie"])
        if spec.get("vest") and not on_arm(p):
            tape = abs(p.z - stripes[0][0]) < stripes[0][1] or 0.075 * size < abs(p.x) < 0.11 * size
            return colour("#e9ecef") if tape else colour("#ff5a0a")
        return above

    cuts = []
    if fire or spec.get("vest"):
        for z, wide in stripes:
            for d in ((-1, -0.4, 0.4, 1) if fire else (-1, 1)):
                cuts.append((Vector((0, 0, z + d * wide)), up, lambda p: not on_arm(p)))
        for S, side in (("L", 1), ("R", -1)):
            start, end = sleeve[S]
            for t in (*cuffs, *((0.69, 0.79) if fire else ())):
                cuts.append((start.lerp(end, t), (end - start).normalized(), lambda p, side=side: on_arm(p) and p.x * side > 0))
    if spec.get("vest"):
        cuts += [(Vector((x * size, 0, 0)), Vector((1, 0, 0)), lambda p: not on_arm(p)) for x in (-0.11, -0.075, 0.075, 0.11)]

    arm_width = 0.062 if fire else 0.05 if long_sleeves else 0.056
    if age == "child":
        arm_width *= 0.75
    body_axis = Vector((0, bones["DEF-spine.002"][0].y, 0))
    armpit = bones["DEF-upper_arm.L"][0].z - 0.09 * size

    def torso_shape(verts):
        trunk = [i for i, v in enumerate(verts) if abs(v.x) < 0.2 * size or v.z < waist]
        fallen = hang([verts[i] for i in trunk], body_axis, armpit, hem, (0.02 if fire else 0.018) * size)
        out = list(verts)
        for i, v in zip(trunk, fallen):
            out[i] = v
        for S, side in (("L", 1), ("R", -1)):
            arm = [i for i, v in enumerate(verts) if v.x * side > 0.2 * size and i not in set(trunk)]
            chain = [bones[f"DEF-upper_arm.{S}"][0], bones[f"DEF-forearm.{S}"][0], bones[f"DEF-forearm.{S}"][1]]
            shaped = sleeve_shape([verts[i] for i in arm], chain, [w * size for w in (arm_width * 1.05, arm_width, arm_width * 0.85)])
            for i, v in zip(arm, shaped):
                out[i] = v
        return out

    def leg_shape(verts):
        out = list(verts)
        for S, side in (("L", 1), ("R", -1)):
            leg = [i for i, v in enumerate(verts) if v.x * side > 0 and v.z < crotch - 0.03 * size]
            chain = [bones[f"DEF-thigh.{S}"][0], bones[f"DEF-shin.{S}"][0], bones[f"DEF-shin.{S}"][1]]
            wide = (0.095, 0.085, 0.09) if fire else (0.08, 0.066, 0.062)
            if age == "child":
                wide = [w * 0.75 for w in wide]
            shaped = sleeve_shape([verts[i] for i in leg], chain, [w * size for w in wide])
            for i, v in zip(leg, shaped):
                out[i] = v
        return out

    def top_trim(v):
        return Vector((v.x, v.y, hem)) if v.z < hem + 0.05 * size and abs(v.x) < 0.24 * size else v

    def leg_trim(v):
        return Vector((v.x, v.y, ankle + 0.02 * size)) if v.z < ankle + 0.15 * size else v

    boot_top = ankle + 0.17 * size
    leg_paint = (lambda p: silver if abs(p.z - boot_top) < 0.014 * size else trim if abs(p.z - boot_top) < 0.034 * size else coat) if fire else lambda p: below
    leg_cuts = [(Vector((0, 0, boot_top + d * size)), up, lambda p: True) for d in (-0.034, -0.014, 0.014, 0.034)] if fire else []
    for faces, out, smooth, creases, paint, shape, trimmer, lines in (
        (zones["legs"], 0.014 if fire else 0.008, 10, 0.010 if fire else 0.007, leg_paint, leg_shape, leg_trim, leg_cuts),
        (zones["torso"] + (zones["arms"] if long_sleeves else []), 0.024 if fire else 0.013, 45, 0.012 if fire else 0.007, top_paint, torso_shape, top_trim, cuts),
    ):
        used, verts, faces = patch(spots, faces)
        verts, faces, ids = garment(verts, faces, out * size, smooth, creases * size, 0.012, shape, trimmer)
        build.add(verts, faces, [WEIGHTS[used[i]] for i in ids], paint, lines)
    if fire:
        # A stiff collar, closed at the front.
        c = Vector((0, neck.y - 0.005, neck.z))
        verts, faces = ring_solid([ellipse(c + Vector((0, y * size, z * size)), a * size, b * size, b * size, 24) for z, y, a, b in ((0.05, -0.012, 0.07, 0.075), (0.052, -0.012, 0.078, 0.083), (-0.045, 0, 0.1, 0.095))])
        build.add(verts, [f[::-1] for f in faces], [{"DEF-neck": 0.5, "DEF-spine.003": 0.5}] * len(verts), coat)
    used, verts, faces = patch(spots, zones["hands"])
    if hands:
        verts, faces, ids = garment(verts, faces, 0.007 * size, 1, 0, 0.004)
        build.add(verts, faces, [WEIGHTS[used[i]] for i in ids], hands)
    else:
        build.add(verts, faces, [WEIGHTS[i] for i in used], face_paint)
    sole = colour("#1f1f20") if fire or age == "old" else colour("#e4e1da")
    for S, side in (("L", 1), ("R", -1)):
        foot = [spots[i] for f in zones["feet"] for i in f if spots[i].x * side > 0]
        heel, ball = bones[f"DEF-foot.{S}"]
        way = Vector((ball.x - heel.x, ball.y - heel.y, 0)).normalized()
        across = Vector((-way.y, way.x, 0))
        low, high = min((v - heel).dot(way) for v in foot), max((v - heel).dot(way) for v in foot)
        length = (high - low) * (1.1 if fire else 1.05)
        half = length * (0.215 if fire else 0.185)
        tall = 0.088 * size if fire else 0.066 * size
        rings, n = [], 20
        # Slices from heel to toe: place, width, height of the upper.
        for t, w, h in ((0, 0.3, 0.55), (0.015, 0.6, 0.9), (0.06, 0.8, 1.15), (0.2, 0.86, 1.25), (0.36, 0.84, 1.15), (0.52, 0.93, 0.92), (0.68, 1, 0.72), (0.82, 0.95, 0.6), (0.92, 0.75, 0.52), (0.985, 0.42, 0.42), (1, 0.15, 0.3)):
            middle_line = heel + way * (low - length * 0.025 + t * length)
            ring = []
            for k in range(n):
                q = 2 * math.pi * k / n
                x = math.copysign(abs(math.cos(q)) ** 0.7, math.cos(q)) * half * w
                z = math.sin(q)
                z = tall * h * z ** 0.8 if z > 0 else -0.022 * size * abs(z) ** 0.25
                ring.append(Vector((middle_line.x, middle_line.y, 0.022 * size)) + across * x + up * z)
            rings.append(ring)
        verts, faces = ring_solid(rings)
        split = heel + way * (low + length * 0.68)
        weights = [{f"DEF-toe.{S}": 1} if (v - split).dot(way) > 0.01 else {f"DEF-foot.{S}": 0.5, f"DEF-toe.{S}": 0.5} if (v - split).dot(way) > -0.02 else {f"DEF-foot.{S}": 1} for v in verts]
        build.add(verts, faces, weights, lambda p: sole if p.z < 0.021 * size else shoes, [(Vector((0, 0, 0.021 * size)), up, lambda p: True)])
        # The ankle, inside the trouser leg.
        lower = ellipse(Vector((heel.x, heel.y + 0.008, 0.05 * size)), *(half * 0.82,) * 3, 14)
        upper = ellipse(Vector((heel.x, heel.y + 0.008, ankle + 0.06 * size)), *(half * 0.72,) * 3, 14)
        verts, faces = ring_solid([upper, lower])
        build.add(verts, [f[::-1] for f in faces], [{f"DEF-shin.{S}": 1}] * 14 + [{f"DEF-foot.{S}": 1}] * 14, shoes)
    mesh = bpy.data.meshes.new(name)
    build.mesh.to_mesh(mesh)
    build.mesh.free()
    body = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(body)
    for bone in build.bones:
        body.vertex_groups.new(name=bone)
    mesh.color_attributes.active_color_index = 0
    mesh.color_attributes.render_color_index = 0
    material = bpy.data.materials.new("person")
    material.use_nodes = True
    shader = material.node_tree.nodes["Principled BSDF"]
    shader.inputs["Roughness"].default_value = 0.78
    paint_node = material.node_tree.nodes.new("ShaderNodeVertexColor")
    paint_node.layer_name = "Color"
    material.node_tree.links.new(paint_node.outputs["Color"], shader.inputs["Base Color"])
    mesh.materials.append(material)
    print(name, "faces", len(mesh.polygons), "height", round(max(v.co.z for v in mesh.vertices), 2))
    return body, rig(name, body, bones, source, spec["clips"])


def joint_m(spots, name):
    used = {i for face in GROUPS["joint-" + name] for i in face}
    return sum((spots[i] for i in used), Vector()) / len(used)


def rig(name, body, bones, source, wanted):
    data = bpy.data.armatures.new(name + "-rig")
    arm = bpy.data.objects.new(name + "-rig", data)
    bpy.context.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="EDIT")
    for bone in source.data.bones:
        if bone.name not in bones:
            continue
        start, end = bones[bone.name]
        made = data.edit_bones.new(bone.name)
        made.head, made.tail = start, end
        rest = bone.matrix_local.to_3x3()
        turn = rest.col[1].rotation_difference(end - start)
        made.align_roll(turn @ rest.col[2])
        if bone.parent and bone.parent.name in bones:
            made.parent = data.edit_bones[bone.parent.name]
    bpy.ops.object.mode_set(mode="OBJECT")
    body.parent = arm
    body.modifiers.new("rig", "ARMATURE").object = arm

    order = [b for b in data.bones]
    ratio = data.bones["DEF-hips"].head_local.z / source.data.bones["DEF-hips"].head_local.z
    for bone in arm.pose.bones:
        bone.rotation_mode = "QUATERNION"
    arm.animation_data_create()
    for clip, to in CLIPS.items():
        if to not in wanted:
            continue
        action = bpy.data.actions[clip]
        source.animation_data.action = action
        if action.slots:
            source.animation_data.action_slot = action.slots[0]
        made = bpy.data.actions.new(f"{to}")
        arm.animation_data.action = made
        first, last = map(int, action.frame_range)
        before = {}
        for frame in range(first, last + 1, 2):
            bpy.context.scene.frame_set(frame)
            posed = {}
            for bone in order:
                src = source.pose.bones[bone.name]
                # The library stands ready to fight. Mostly straight legs look relaxed.
                calm = 0.85 if to in ("idle", "talk") and any(k in bone.name for k in ("thigh", "shin", "foot", "toe", "hips")) else 0
                rest = bone.matrix_local
                base = posed[bone.parent.name] @ bone.parent.matrix_local.inverted() @ rest if bone.parent else rest
                want = src.matrix.to_quaternion().slerp(rest.to_quaternion(), calm).to_matrix().to_4x4()
                if bone.name == "DEF-hips":
                    shift = src.matrix.translation - source.data.bones[bone.name].head_local
                    want.translation = rest.translation + shift * ratio * (1 - calm)
                else:
                    want.translation = base.translation
                posed[bone.name] = want
                pose = arm.pose.bones[bone.name]
                local = base.inverted() @ want
                q = local.to_quaternion()
                if bone.name in before and before[bone.name].dot(q) < 0:
                    q.negate()
                before[bone.name] = q
                pose.rotation_quaternion = q
                pose.keyframe_insert("rotation_quaternion", frame=frame)
                if bone.name == "DEF-hips":
                    pose.location = local.translation
                    pose.keyframe_insert("location", frame=frame)
        track = arm.animation_data.nla_tracks.new()
        track.name = to
        track.strips.new(to, first, made)
        arm.animation_data.action = None
    return arm


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=LIBRARY)
    source = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    for track in list(source.animation_data.nla_tracks):
        source.animation_data.nla_tracks.remove(track)
    for name, spec in PEOPLE.items():
        if ONLY and name not in ONLY:
            continue
        body, arm = make(name, spec, source, CLIPS)
        for o in bpy.data.objects:
            o.select_set(o in (body, arm))
        bpy.context.scene.frame_set(0)
        bpy.ops.export_scene.gltf(filepath=str(OUT / f"{name}.glb"), use_selection=True, export_animation_mode="NLA_TRACKS",
                                  export_vertex_color="MATERIAL", export_texcoords=False, export_force_sampling=False, export_yup=True)
        bpy.data.objects.remove(body), bpy.data.objects.remove(arm)


main()
