"""Builds the vehicles in public/models with Blender. See art/README.md.

    python art/vehicles.py OUT_DIR [name ...]

In the files the front points to +z, and assets.ts turns it round for the game. Paint that the game recolours is
in a material called "paint". Parts the game moves are their own objects: "blink" and "gear".
"""
import math
import sys
from pathlib import Path

import bpy  # first, because it brings bmesh and mathutils
import bmesh
from mathutils import Matrix, Vector

OUT = Path(sys.argv[1])
ONLY = sys.argv[2:]
MATERIALS = {
    # colour, metallic, roughness, then extras
    "paint": ("#b3121a", 0.0, 0.32, dict(coat=1.0)), "white": ("#eceef0", 0.0, 0.35, dict(coat=0.6)),
    "red": ("#b3121a", 0.0, 0.3, dict(coat=1.0)), "chrome": ("#d9dce0", 1.0, 0.16, {}), "steel": ("#a9adb3", 0.9, 0.42, {}),
    "dark": ("#17181b", 0.0, 0.65, {}), "rubber": ("#141415", 0.0, 0.92, {}), "glass": ("#0c1217", 0.0, 0.05, dict(coat=1.0)),
    "tail": ("#a30d10", 0.0, 0.2, dict(glow=("#ff1a14", 0.7))), "lamp": ("#f4f6f8", 0.0, 0.1, dict(glow=("#fff4dc", 0.8))),
    "amber": ("#ff9d14", 0.0, 0.25, dict(glow=("#ff8a00", 3.0))), "red_light": ("#ff1a1a", 0.0, 0.2, dict(glow=("#ff1010", 2.5))),
    "blue_light": ("#1c46ff", 0.0, 0.2, dict(glow=("#2040ff", 2.5))), "yellow": ("#d9e021", 0.0, 0.4, dict(glow=("#c8d010", 0.15))),
    "tan": ("#9b8f78", 0.0, 0.9, {}), "trim": ("#17417e", 0.0, 0.3, dict(coat=1.0)), "gold": ("#d8a93a", 0.8, 0.35, {}),
    "seat": ("#2f3338", 0.0, 0.85, {}), "wing": ("#c3c8ce", 0.55, 0.38, {}),
    "cabin": ("#b9a88a", 0.0, 0.6, dict(glow=("#ffe2b0", 0.35))), "face1": ("#d9a27e", 0.0, 0.8, {}), "face2": ("#7a4d34", 0.0, 0.8, {}),
    "face3": ("#b98258", 0.0, 0.8, {}), "hair": ("#1d1512", 0.0, 0.9, {}), "shirt1": ("#3d6b8f", 0.0, 0.9, {}), "shirt2": ("#c8553d", 0.0, 0.9, {}),
}


def linear(code):
    rgb = [int(code[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb]


def material(name):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    code, metal, rough, more = MATERIALS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    s = m.node_tree.nodes["Principled BSDF"].inputs
    s["Base Color"].default_value = (*linear(code), 1)
    s["Metallic"].default_value, s["Roughness"].default_value = metal, rough
    if "coat" in more:
        s["Coat Weight"].default_value, s["Coat Roughness"].default_value = more["coat"], 0.04
    if "glow" in more:
        s["Emission Color"].default_value = (*linear(more["glow"][0]), 1)
        s["Emission Strength"].default_value = more["glow"][1]
    return m


class Model:
    def __init__(self, name):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        self.name, self.parts = name, {"body": []}

    def put(self, mesh, mat, to="body", bevel=0.0, segments=2, smooth=True, holes=()):
        """Takes over a bmesh as part of the vehicle, with rounded edges."""
        data = bpy.data.meshes.new("part")
        bmesh.ops.recalc_face_normals(mesh, faces=mesh.faces)
        mesh.to_mesh(data)
        mesh.free()
        o = bpy.data.objects.new("part", data)
        bpy.context.collection.objects.link(o)
        data.materials.append(material(mat))
        for hole in holes:
            cut = o.modifiers.new("cut", "BOOLEAN")
            cut.operation, cut.solver, cut.object = "DIFFERENCE", "EXACT", hole
        if bevel:
            b = o.modifiers.new("bevel", "BEVEL")
            b.width, b.segments, b.limit_method, b.angle_limit = bevel, segments, "ANGLE", math.radians(35)
            b.harden_normals = False
        bpy.context.view_layer.update()
        made = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        bpy.data.objects.remove(o)
        made.polygons.foreach_set("use_smooth", [smooth] * len(made.polygons))
        o = bpy.data.objects.new("part", made)
        bpy.context.collection.objects.link(o)
        if smooth:
            made.set_sharp_from_angle(angle=math.radians(38))
        self.parts.setdefault(to, []).append(o)
        return o

    def box(self, w, h, l, x, y, z, mat, bevel=0.02, to="body", turn=None, segments=2, holes=()):
        """`x` across, `y` along, `z` up; the point is the middle of the box."""
        m = bmesh.new()
        bmesh.ops.create_cube(m, size=1)
        bmesh.ops.scale(m, vec=(w, l, h), verts=m.verts)
        if turn is not None:
            bmesh.ops.rotate(m, matrix=turn, verts=m.verts)
        bmesh.ops.translate(m, vec=(x, y, z), verts=m.verts)
        return self.put(m, mat, to, min(bevel, w * 0.45, h * 0.45, l * 0.45), segments, holes=holes)

    def round(self, r, length, x, y, z, mat, axis="x", r2=None, sides=28, bevel=0.0, to="body", holes=()):
        m = bmesh.new()
        bmesh.ops.create_cone(m, cap_ends=True, segments=sides, radius1=r, radius2=r if r2 is None else r2, depth=length)
        turn = {"x": Matrix.Rotation(math.pi / 2, 3, "Y"), "y": Matrix.Rotation(math.pi / 2, 3, "X"), "z": Matrix.Identity(3)}[axis]
        bmesh.ops.rotate(m, matrix=turn, verts=m.verts)
        bmesh.ops.translate(m, vec=(x, y, z), verts=m.verts)
        return self.put(m, mat, to, bevel, 3, holes=holes)

    def loft(self, rings, mat, to="body", ends=True, bevel=0.0, holes=()):
        m = bmesh.new()
        rows = [[m.verts.new(v) for v in ring] for ring in rings]
        n = len(rows[0])
        for a, b in zip(rows, rows[1:]):
            for i in range(n):
                m.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
        if ends:
            m.faces.new(rows[0]), m.faces.new(rows[-1][::-1])
        bmesh.ops.remove_doubles(m, verts=m.verts, dist=1e-4)
        return self.put(m, mat, to, bevel, holes=holes)

    def slab(self, points, across, mat, bevel=0.02, to="body", top=None, segments=3, holes=()):
        """A side view, as (y, z) corners, given a width. `top` narrows it towards the roof."""
        low, high = min(p[1] for p in points), max(p[1] for p in points)
        width = lambda z: across / 2 * (1 - (1 - (top or 1)) * (z - low) / (high - low))
        m = bmesh.new()
        left = [m.verts.new((-width(z), y, z)) for y, z in points]
        right = [m.verts.new((width(z), y, z)) for y, z in points]
        m.faces.new(left), m.faces.new(right[::-1])
        for i in range(len(points)):
            j = (i + 1) % len(points)
            m.faces.new((left[i], right[i], right[j], left[j]))
        return self.put(m, mat, to, bevel, segments, holes=holes)

    def words(self, text, size, x, y, z, face, mat):
        """Raised letters. `face` is the way they point: 1 right, -1 left, 0 back, 2 front."""
        curve = bpy.data.curves.new("words", "FONT")
        curve.body, curve.size, curve.extrude, curve.align_x, curve.align_y = text, size, 0.004, "CENTER", "CENTER"
        curve.resolution_u, curve.offset = 2, 0.012 * size
        o = bpy.data.objects.new("words", curve)
        bpy.context.collection.objects.link(o)
        up = Matrix.Rotation(math.pi / 2, 4, "X")
        o.matrix_world = Matrix.Translation((x, y, z)) @ Matrix.Rotation({1: math.pi / 2, -1: -math.pi / 2, 0: math.pi, 2: 0}[face], 4, "Z") @ up
        bpy.context.view_layer.update()
        mesh = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        mesh.transform(o.matrix_world)
        mesh.materials.clear()
        mesh.materials.append(material(mat))
        bpy.data.objects.remove(o)
        o = bpy.data.objects.new("part", mesh)
        bpy.context.collection.objects.link(o)
        self.parts["body"].append(o)

    def cutter(self, r, length, x, y, z):
        m = bmesh.new()
        bmesh.ops.create_cone(m, cap_ends=True, segments=36, radius1=r, radius2=r, depth=length)
        bmesh.ops.rotate(m, matrix=Matrix.Rotation(math.pi / 2, 3, "Y"), verts=m.verts)
        bmesh.ops.translate(m, vec=(x, y, z), verts=m.verts)
        data = bpy.data.meshes.new("hole")
        m.to_mesh(data)
        m.free()
        o = bpy.data.objects.new("hole", data)
        bpy.context.collection.objects.link(o)
        o.hide_render = True
        return o

    def pocket(self, w, h, l, x, y, z):
        """A box to cut away."""
        o = self.box(w, h, l, x, y, z, "dark", 0, to="holes")
        self.parts["holes"].clear()
        return o

    def wheel(self, r, wide, x, y, hub="chrome", bolts=5, to="body"):
        side = 1 if x > 0 else -1
        face = x + side * wide / 2
        turn = [(0.62, 0.5), (0.93, 0.5), (1, 0.38), (1, -0.38), (0.93, -0.5), (0.62, -0.5)]
        rings = [[Vector((x + side * t * wide, y + math.cos(k) * r * s, r + math.sin(k) * r * s)) for k in (2 * math.pi * i / 32 for i in range(32))] for s, t in turn]
        self.loft(rings, "rubber", to, ends=False)
        dish = [(0.62, 0.42), (0.58, 0.3), (0.3, 0.26), (0.24, 0.4), (0.0, 0.42)]
        self.loft([[Vector((x + side * t * wide, y + math.cos(k) * r * max(s, 0.01), r + math.sin(k) * r * max(s, 0.01))) for k in (2 * math.pi * i / 28 for i in range(28))] for s, t in dish], hub, to, ends=False)
        for i in range(bolts):
            k = 2 * math.pi * i / bolts
            self.round(r * 0.085, 0.03, face - side * 0.19 * wide, y + math.cos(k) * r * 0.43, r + math.sin(k) * r * 0.43, "dark", sides=8, to=to)

    def save(self, anchors=None):
        kept = []
        for name, parts in self.parts.items():
            if not parts:
                continue
            bpy.ops.object.select_all(action="DESELECT")
            for o in parts:
                o.select_set(True)
            bpy.context.view_layer.objects.active = parts[0]
            if len(parts) > 1:
                bpy.ops.object.join()
            o = bpy.context.view_layer.objects.active
            o.name = name
            spot = Vector((anchors or {}).get(name, (0, 0, 0)))
            o.data.transform(Matrix.Translation(-spot))
            o.location = spot
            kept.append(o)
        for o in list(bpy.data.objects):
            if o not in kept:
                bpy.data.objects.remove(o)
            else:
                o.select_set(True)
        print(self.name, "faces", sum(len(o.data.polygons) for o in kept), [round(d, 2) for d in kept[0].dimensions])
        bpy.ops.export_scene.gltf(filepath=str(OUT / f"{self.name}.glb"), use_selection=True, export_texcoords=False, export_yup=True, export_animations=False)


def truck():
    """A quint: a pumper with its own ladder, about as long as a real one is for its width."""
    m = Model("truck")
    wheels = [-2.35, 1.35, 2.42]
    holes = [m.cutter(0.62, 0.9, s * 1.05, y, 0.52) for s in (-1, 1) for y in wheels]
    # Cab: a flat front that leans back a little, with a big windscreen.
    cab = [(-3.62, 0.62), (-3.66, 1.42), (-3.42, 2.48), (-3.28, 2.62), (-1.32, 2.62), (-1.32, 0.62)]
    m.slab(cab, 2.16, "red", 0.07, holes=holes)
    m.slab([(-3.35, 2.6), (-3.2, 2.72), (-1.36, 2.72), (-1.36, 2.6)], 2.08, "white", 0.05)
    glass = Matrix.Rotation(-0.223, 3, "X")
    m.box(1.9, 0.86, 0.05, 0, -3.56, 1.96, "glass", 0.02, turn=glass)
    m.box(0.05, 0.86, 0.07, 0, -3.57, 1.96, "dark", 0.01, turn=glass)
    for s in (-1, 1):
        for y, l in ((-2.78, 0.82), (-1.86, 0.72)):
            m.box(0.04, 0.72, l, s * 1.075, y, 2.05, "glass", 0.02)
            m.box(0.05, 0.04, 0.2, s * 1.1, y + l * 0.3, 1.5, "chrome", 0.015)
        for y in (-3.24, -2.32, -1.45):
            m.box(0.012, 1.6, 0.018, s * 1.082, y, 1.6, "dark", 0)
        m.box(0.14, 0.36, 0.05, s * 1.3, -3.6, 1.95, "chrome", 0.02)
        m.box(0.3, 0.035, 0.035, s * 1.16, -3.56, 2.12, "chrome", 0.01)
        m.round(0.05, 1.5, s * 1.12, -1.25, 1.75, "chrome", "z", sides=12)
        # Lamps: two round ones in a bright frame, and warning lights over them.
        m.box(0.5, 0.26, 0.05, s * 0.78, -3.68, 1.0, "chrome", 0.03)
        for d in (-0.115, 0.115):
            m.round(0.085, 0.05, s * 0.78 + d, -3.71, 1.0, "lamp", "y", sides=20, bevel=0.015)
        m.box(0.36, 0.1, 0.05, s * 0.8, -3.69, 1.24, "red_light", 0.02)
    m.box(1.0, 0.62, 0.05, 0, -3.67, 1.08, "chrome", 0.03)
    for i in range(7):
        m.box(0.88, 0.035, 0.05, 0, -3.7, 0.86 + i * 0.075, "dark", 0.008)
    m.words("GO CREW", 0.17, 0, -3.705, 1.5, 2, "gold")
    # Front bumper with a tow bar and a bell.
    m.slab([(-4.08, 0.5), (-4.08, 0.82), (-3.6, 0.82), (-3.6, 0.5)], 2.28, "chrome", 0.05)
    m.box(1.5, 0.03, 0.34, 0, -3.84, 0.835, "steel", 0.005)
    m.round(0.13, 0.17, 0.72, -3.86, 0.95, "gold", "z", 0.05, bevel=0.02)
    # Light bar.
    m.box(1.7, 0.05, 0.3, 0, -2.95, 2.76, "dark", 0.02)
    for i in range(7):
        m.box(0.22, 0.13, 0.26, -0.72 + i * 0.24, -2.95, 2.85, "lamp" if i == 3 else "red_light" if i % 2 == 0 else "blue_light", 0.03)
    # Anti-slip tread and the folding mirrors' amber reflectors.
    for i in range(24):
        for j in range(4):
            m.box(.043, .008, .014, (i - 11.5) * .06, -3.96 + j * .07, .853, "chrome", 0, turn=Matrix.Rotation((1 if j % 2 else -1)*.73,3,"Z"))
    for s in (-1,1):
        m.box(.1,.04,.01,s*1.3,-3.63,1.88,"amber",0)
        m.box(.17,.06,.6,s*.67,-2.57,2.75,"chrome",.02)
        m.box(.68,.08,.04,s*.51,-3.43,2.48,"chrome",.01)
    # Pump panel with gauges, valves and hose outlets.
    m.box(2.06, 1.5, 0.66, 0, -0.97, 1.42, "steel", 0.03)
    for s in (-1, 1):
        for i in range(3):
            for j in range(2):
                m.round(0.075, 0.03, s * 1.045, -1.15 + i * 0.18, 1.98 - j * 0.2, "chrome", sides=16)
                m.round(0.058, 0.035, s * 1.05, -1.15 + i * 0.18, 1.98 - j * 0.2, "white", sides=16)
        for i in range(4):
            m.box(0.09, 0.03, 0.03, s * 1.08, -1.19 + i * 0.145, 1.58, "red", 0.01)
        for y, r in ((-1.12, 0.1), (-0.82, 0.1)):
            m.round(r, 0.14, s * 1.08, y, 1.22, "chrome", sides=18, bevel=0.02)
            m.round(r * 0.8, 0.05, s * 1.17, y, 1.22, "dark", sides=6)
        m.round(0.15, 0.16, s * 1.09, -0.97, 0.86, "chrome", sides=20, bevel=0.02)
    # Body with roller doors.
    # The tall compartment behind the pump is hollow, and its door is its own part, so that the game can roll it up.
    m.slab([(-0.62, 0.62), (-0.62, 2.18), (3.38, 2.18), (3.38, 0.62)], 2.16, "red", 0.04,
           holes=holes + [m.pocket(0.8, 1.3, 1.1, s * 0.9, 0.05, 1.42) for s in (-1, 1)])
    for s in (-1, 1):
        m.box(0.02, 1.28, 1.08, s * 0.52, 0.05, 1.42, "steel", 0)
        for z in (0.785, 1.42):
            m.box(0.54, 0.03, 1.08, s * 0.8, 0.05, z, "steel", 0)
        for y in (-0.49, 0.59):
            m.box(0.54, 1.28, 0.015, s * 0.8, y, 1.42, "steel", 0)
        m.box(0.03, 0.03, 0.9, s * 0.95, 0.05, 2.04, "lamp", 0.01)
    for s in (-1, 1):
        for y, l, z, h in ((0.05, 1.1, 1.42, 1.3), (1.35, 1.34, 1.68, 0.78), (2.62, 1.0, 1.68, 0.78)):
            to = ("door1" if s > 0 else "door2") if y < 1 else "body"
            if to == "body":
                m.box(0.03, h + 0.07, l + 0.07, s * 1.08, y, z, "chrome", 0.01)
            else:
                for d in (-1, 1):
                    m.box(0.03, h + 0.07, 0.035, s * 1.08, y + d * (l / 2 + 0.017), z, "chrome", 0.01)
                    m.box(0.03, 0.035, l + 0.07, s * 1.08, y, z + d * (h / 2 + 0.017), "chrome", 0.01)
            rows = int(h / 0.075)
            for i in range(rows):
                m.box(0.035, h / rows * 0.82, l - 0.02, s * 1.085, y, z - h / 2 + (i + 0.5) * h / rows, "steel", 0.012, segments=1, to=to)
            m.box(0.05, 0.03, l * 0.8, s * 1.1, y, z - h / 2 + 0.05, "chrome", 0.01, to=to)
        for y, l in ((-2.95, 1.0), (-0.1, 1.05), (3.1, 0.5)):
            m.box(0.012, 0.1, l, s * 1.09, y if y != -2.95 else -3.3, 1.16 if y != -0.1 else 0.72, "white", 0) if y != -0.1 else None
        m.box(0.02, 0.07, 3.9, s * 1.085, 1.4, 2.13, "white", 0)
        m.box(0.02, 0.09, 2.2, s * 1.085, -2.46, 1.36, "white", 0)
        m.words("GO CREW", 0.2, s * 1.088, -2.3, 1.53, s, "gold")
        for y in (-0.3, 3.2):
            m.box(0.03, 0.09, 0.2, s * 1.09, y, 2.02 if y > 0 else 0.7, "red_light", 0.02)
        # Wheel arches.
        for y in wheels:
            arch = [[Vector((s * x, y + math.cos(k) * r, 0.52 + math.sin(k) * r)) for x, r in ((1.06, 0.62), (1.12, 0.62), (1.12, 0.68), (1.06, 0.68))] for k in (math.pi * i / 18 for i in range(19))]
            m.loft(arch, "chrome")
    for y in wheels:
        for s in (-1, 1):
            pivot = f"tire_{s}_{y}"
            m.wheel(0.52, 0.36, s * 0.9, y, "chrome", 8, pivot)
            for n in range(36):
                t = n * math.pi / 18
                m.box(0.28, 0.022, 0.038, s * .9, y - .519 * math.sin(t), .52 + .519 * math.cos(t), "dark", 0, to=pivot, turn=Matrix.Rotation(t, 3, "X"))
    m.box(1.7, 0.3, 6.6, 0, -0.1, 0.62, "dark", 0.02)
    # Hose bed, then the ladder on its turntable.
    m.box(1.96, 0.06, 3.9, 0, 1.4, 2.2, "steel", 0.01)
    for s in (-1, 1):
        m.box(0.06, 0.26, 3.9, s * 1.02, 1.4, 2.3, "red", 0.02)
        m.box(0.03, 0.03, 3.9, s * 1.02, 1.4, 2.46, "chrome", 0.01)
    for i in range(5):
        for j in range(2):
            m.box(0.17, 0.08, 1.7, -0.78 + i * 0.045 if i < 2 else 0.62 + (i - 2) * 0.08, 0.7, 2.27 + j * 0.09, "tan", 0.03)
    m.round(0.62, 0.2, 0, 2.55, 2.34, "steel", "z", bevel=0.03)
    m.round(0.5, 0.16, 0, 2.55, 2.5, "chrome", "z", bevel=0.03, to="ladder1")
    for sec, (half, z, y0, y1) in enumerate(((0.47, 2.66, -3.3, 2.9), (0.36, 2.72, -3.55, 2.5))):
        to = f"ladder{sec + 1}"
        for s in (-1, 1):
            m.box(0.06, 0.09, y1 - y0, s * half, (y0 + y1) / 2, z, "chrome", 0.012, to=to)
            m.box(0.045, 0.045, y1 - y0, s * half, (y0 + y1) / 2, z + 0.3, "chrome", 0.012, to=to)
            n = 13
            for i in range(n):
                a, b = y0 + (y1 - y0) * i / n, y0 + (y1 - y0) * (i + 1) / n
                length = math.hypot(b - a, 0.28)
                lean = math.atan2(0.28, b - a) * (1 if i % 2 else -1)
                m.box(0.025, 0.025, length, s * half, (a + b) / 2, z + 0.16, "chrome", 0, turn=Matrix.Rotation(lean, 3, "X"), to=to)
        for i in range(19):
            m.round(0.02, half * 2, 0, y0 + 0.12 + i * (y1 - y0 - 0.2) / 18, z, "steel", sides=8, to=to)
    for s in (-1, 1):
        m.round(0.07, 1.3, s * 0.25, 1.9, 2.55, "chrome", "y", sides=14, to="ladder1")
    m.box(0.55, 0.5, 0.45, 0.78, 2.6, 2.6, "steel", 0.04)
    # The bucket at the end of the ladder, big enough for two.
    by, bz = -4.08, 2.64
    m.box(1.3, 0.06, 0.95, 0, by, bz, "steel", 0.02, to="bucket")
    for z in (0.42, 0.78, 1.0):
        for s in (-1, 1):
            m.round(0.025, 0.95, s * 0.63, by, bz + z, "chrome", "y", sides=8, to="bucket")
            m.round(0.025, 1.26, 0, by + s * 0.46, bz + z, "chrome", "x", sides=8, to="bucket")
    for x in (-0.63, 0.63):
        for y in (-0.46, 0.46):
            m.round(0.03, 1.0, x, by + y, bz + 0.5, "chrome", "z", sides=8, to="bucket")
    m.box(1.24, 0.4, 0.03, 0, by - 0.47, bz + 0.22, "red", 0.01, to="bucket")
    for s in (-1, 1):
        m.box(0.03, 0.4, 0.9, s * 0.64, by, bz + 0.22, "red", 0.01, to="bucket")
        m.box(0.16, 0.12, 0.08, s * 0.5, by - 0.52, bz + 0.9, "lamp", 0.02, to="bucket")
    # Back: a warning pattern, lamps, a step and hand rails.
    m.box(2.08, 1.5, 0.02, 0, 3.39, 1.4, "yellow", 0)
    clip = lambda x: max(-1.04, min(1.04, x))
    for s in (-1, 1):
        for i in range(-3, 8):
            # Slanted red stripes, cut off at the edges of the panel.
            base = i * 0.36
            pts = []
            for z, x0, x1 in ((0.65, base, base + 0.18), (2.15, base - 0.95, base - 0.77)):
                pts.append((z, x0, x1))
            rows = 18
            b = bmesh.new()
            last = None
            for r in range(rows + 1):
                t = r / rows
                z = 0.65 + 1.5 * t
                a0, a1 = (max(0.0, min(1.04, p - 0.95 * t)) for p in (base, base + 0.18))
                pair = (b.verts.new((s * a0, 3.405, z)), b.verts.new((s * a1, 3.405, z)))
                if last and (a1 - a0 > 1e-4 or last_w > 1e-4):
                    b.faces.new((last[0], last[1], pair[1], pair[0]))
                last, last_w = pair, a1 - a0
            bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-5)
            m.put(b, "red", smooth=False)
    m.box(1.0, 1.02, 0.03, 0, 3.41, 1.5, "chrome", 0.02)
    for i in range(13):
        m.box(0.92, 0.062, 0.035, 0, 3.42, 1.04 + i * 0.077, "steel", 0.012, segments=1)
    for s in (-1, 1):
        m.box(0.2, 0.62, 0.05, s * 0.88, 3.42, 1.12, "chrome", 0.03)
        for z, mat in ((0.94, "tail"), (1.12, "amber"), (1.3, "lamp")):
            m.box(0.16, 0.15, 0.05, s * 0.88, 3.44, z, mat, 0.025)
        m.box(0.24, 0.14, 0.06, s * 0.86, 3.42, 2.02, "red_light" if s < 0 else "blue_light", 0.03)
        m.round(0.025, 1.1, s * 0.68, 3.5, 1.6, "chrome", "z", sides=10)
    m.slab([(3.3, 0.5), (3.3, 0.64), (3.78, 0.64), (3.78, 0.5)], 2.16, "steel", 0.03)
    m.box(2.1, 0.09, 0.02, 0, 3.79, 0.57, "red", 0)
    m.save()


def curve(points, y):
    """A smooth line through (y, value) points."""
    points = sorted(points)
    y = min(points[-1][0], max(points[0][0], y))
    for i in range(len(points) - 1):
        (y0, a), (y1, b) = points[i], points[i + 1]
        if y <= y1:
            t = (y - y0) / (y1 - y0)
            slope = lambda k: 0 if k in (0, len(points) - 1) else (points[k + 1][1] - points[k - 1][1]) / (points[k + 1][0] - points[k - 1][0])
            p, q = slope(i) * (y1 - y0), slope(i + 1) * (y1 - y0)
            return a + p * t + (3 * (b - a) - 2 * p - q) * t * t + (2 * (a - b) + p + q) * t ** 3


def oval(n, power):
    """Points of a rounded square of size one."""
    out = []
    for i in range(n):
        k = 2 * math.pi * (i + 0.5) / n
        c, s = math.cos(k), math.sin(k)
        far = (abs(c) ** power + abs(s) ** power) ** (-1 / power)
        out.append((c * far, s * far))
    return out


def car(name, tops, lows, cabin, wide, wheels, r, roof=0.76, taxi=False, van=False, doors=()):
    """`tops` and `lows` are the upper and lower lines of the body, as (y, z). `cabin` is the front and back of the windows
    at the bottom and at the roof: (y, y, z) twice."""
    m = Model(name)
    front, back = tops[0][0], tops[-1][0]
    holes = [m.cutter(r * 1.16, 0.5, s * wide * 0.48, y, r * 1.02) for s in (-1, 1) for y in wheels]
    rows, shape = [], oval(44, 5.5)
    steps = 34
    for i in range(steps + 1):
        t = i / steps
        # Slices sit closer together at the bumpers, where the body curves in.
        t = t - 0.75 * math.sin(2 * math.pi * t) / (2 * math.pi)
        y = front + (back - front) * t
        high, low = curve(tops, y), curve(lows, y)
        end = min(y - front, back - y)
        plan = 1 - 0.3 * max(0, 1 - end / 0.42) ** 2.6
        tuck = max(0, 1 - end / 0.1) ** 2 * 0.07
        mid, tall = (high + low) / 2, (high - low) / 2 - tuck
        # The sides lean in a little above the middle.
        rows.append([Vector((x * wide / 2 * plan * (1 - 0.05 * max(0, z) ** 2), y, mid + z * tall)) for x, z in shape])
    m.loft(rows, "paint", holes=holes)

    (f0, b0, low), (f1, b1, high) = cabin
    levels = [(0, 0), (0.12, 0.1), (0.35, 0.32), (0.62, 0.6), (0.84, 0.86), (0.9, 0.93), (0.95, 1.02), (0.98, 1.14), (1.0, 1.34)]
    n = 112
    ring, half = oval(n, 6), wide * 0.455
    cab = {"glass": bmesh.new(), "paint": bmesh.new()}
    spots = []
    for up, inward in levels:
        fy, by = f0 + (f1 - f0) * inward, b0 + (b1 - b0) * inward
        w = half * (1 - (1 - roof) * inward)
        bow = 0.05 * (1 if not van else 0.3)
        spots.append([Vector((x * w, (fy + by) / 2 + y * (by - fy) / 2 + (bow * x * x if y < -0.5 else -bow * x * x if y > 0.5 else 0), low + (high - low) * up)) for x, y in ring])
    for k, (p, q) in enumerate(zip(spots, spots[1:])):
        for i in range(n):
            j = (i + 1) % n
            quad = [p[i], p[j], q[j], q[i]]
            x, y = (ring[i][0] + ring[j][0]) / 2, (ring[i][1] + ring[j][1]) / 2
            at = (spots[0][i].y + spots[0][j].y) / 2
            corner = abs(x) > 0.86 and abs(y) > (0.86 if y < 0 else 0.8)
            post = abs(x) > 0.9 and any(abs(at - d) < 0.045 for d in doors)
            to = "paint" if corner or post or k >= 5 or (van and y > 0.86) else "glass"
            b = cab[to]
            b.faces.new([b.verts.new(v) for v in quad])
    b = cab["paint"]
    b.faces.new([b.verts.new(v) for v in spots[-1]])
    for mat, b in cab.items():
        bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-5)
        m.put(b, mat)
    y0, y1 = f1, b1
    side = wide / 2
    for s in (-1, 1):
        for y in (*doors, *(d + 0.98 for d in doors[-1:]), *(d - 1.0 for d in doors[:1])):
            m.box(0.012, 0.5, 0.014, s * (side * 0.985), y, 0.68, "dark", 0)
        for y in doors:
            m.box(0.035, 0.03, 0.17, s * (side + 0.0), y - 0.16, low - 0.1, "chrome", 0.012)
        m.box(0.03, 0.05, abs(wheels[1] - wheels[0]) - r * 2.5, s * side, sum(wheels) / 2, 0.36, "dark", 0.01)
        m.box(0.17, 0.12, 0.09, s * (side + 0.06), f0 + 0.36, low + 0.07, "paint", 0.035)
        for y in wheels:
            m.wheel(r, 0.23, s * (side - 0.13), y, "steel" if van else "chrome", 5)
    lamp = 0.66 if not van else 0.82
    m.box(wide * 0.56, 0.2, 0.1, 0, front + 0.05, lamp - 0.2, "dark", 0.03)
    for i in range(3):
        m.box(wide * 0.5, 0.02, 0.05, 0, front - 0.005, lamp - 0.26 + i * 0.06, "chrome", 0.005)
    for s in (-1, 1):
        # Lamps lie on the curved corners.
        turn = Matrix.Rotation(s * 0.42, 3, "Z")
        m.box(0.42, 0.13, 0.12, s * (side - 0.29), front + 0.1, lamp, "lamp", 0.045, turn=turn)
        turn = Matrix.Rotation(-s * 0.42, 3, "Z")
        if van:
            m.box(0.12, 0.42, 0.1, s * (side - 0.13), back - 0.05, 0.98, "tail", 0.035)
        else:
            m.box(0.44, 0.13, 0.12, s * (side - 0.28), back - 0.055, 0.77, "tail", 0.045, turn=turn)
        m.box(0.14, 0.09, 0.08, s * (side - (0.62 if not van else 0.13)), back - 0.015 if not van else back - 0.04, 0.77 if not van else 1.27, "amber", 0.03, to="blink")
        m.round(0.03, 0.12, s * side * 0.6, back - 0.03, 0.27, "chrome", "y", sides=12)
    m.box(wide * 0.62, 0.1, 0.08, 0, back - 0.03, 0.36, "dark", 0.03)
    m.box(0.46, 0.13, 0.03, 0, back + 0.005, 0.56, "white", 0.01)
    if van:
        m.box(0.014, 1.45, 0.03, 0, back - 0.02, 1.35, "dark", 0)
        m.box(0.5, 0.42, 0.03, -0.45, back - 0.03, 1.72, "glass", 0.03), m.box(0.5, 0.42, 0.03, 0.45, back - 0.03, 1.72, "glass", 0.03)
    m.box(wide * 0.8, 0.1, back - front - 0.7, 0, (front + back) / 2, 0.27, "dark", 0.01)
    if taxi:
        m.box(0.62, 0.17, 0.2, 0, (y0 + y1) / 2 - 0.1, high + 0.13, "lamp", 0.04)
        m.words("TAXI", 0.15, 0, (y0 + y1) / 2 + 0.006, high + 0.13, 0, "dark")
        for s in (-1, 1):
            m.words("NYC TAXI", 0.17, s * (side * 0.985 + 0.005), 0.0, 0.7, s, "dark")
    m.save()


LOWS = [(-2.4, 0.36), (-1.9, 0.25), (1.8, 0.25), (2.4, 0.38)]
SEDAN = [(-2.3, 0.7), (-2.0, 0.83), (-1.0, 0.95), (0.4, 0.96), (1.6, 0.99), (2.15, 0.97), (2.3, 0.9)]
SEDAN_CAB = ((-1.12, 1.78, 0.9), (-0.22, 1.02, 1.46))
SUV = [(-2.26, 0.82), (-2.0, 0.96), (-1.1, 1.06), (0.5, 1.08), (2.0, 1.08), (2.26, 1.02)]
SUV_CAB = ((-1.22, 2.2, 1.0), (-0.42, 1.86, 1.74))
VAN = [(-2.5, 0.92), (-2.2, 1.05), (-1.75, 1.2), (-1.0, 2.0), (-0.7, 2.18), (0, 2.25), (2.2, 2.25), (2.5, 2.2)]
VAN_CAB = ((-1.86, -0.5, 1.12), (-1.2, -0.55, 1.98))


def plane():
    """A small airliner."""
    m = Model("plane")
    y0, axis = -5.4, 1.75
    # Slices from the nose to the tail: distance, radius, height of the middle.
    slices = [(0, 0.02, -0.16), (0.08, 0.16, -0.15), (0.25, 0.32, -0.12), (0.55, 0.5, -0.07), (0.95, 0.66, -0.03), (1.4, 0.76, -0.005), (1.9, 0.8, 0),
              (7.0, 0.8, 0), (7.8, 0.74, 0.05), (8.7, 0.58, 0.16), (9.6, 0.38, 0.29), (10.3, 0.2, 0.39), (10.6, 0.08, 0.43)]
    n = 36
    ring = lambda at, r, up: [Vector((math.cos(k) * r, y0 + at, axis + up + math.sin(k) * r)) for k in (2 * math.pi * i / n for i in range(n))]
    m.loft([ring(*s) for s in slices], "white")
    radius = lambda at: next(((a[1] + (b[1] - a[1]) * (at - a[0]) / (b[0] - a[0])), a[2] + (b[2] - a[2]) * (at - a[0]) / (b[0] - a[0])) for a, b in zip(slices, slices[1:]) if a[0] <= at <= b[0])

    def skin(at0, at1, low, high, mat, lift=0.006, steps=6, to="body"):
        """A piece lying on the body between two angles, measured up from the side."""
        for s in (-1, 1):
            b = bmesh.new()
            rows = []
            for i in range(steps + 1):
                at = at0 + (at1 - at0) * i / steps
                r, up = radius(at)
                rows.append([b.verts.new((s * math.cos(k) * (r + lift), y0 + at, axis + up + math.sin(k) * (r + lift))) for k in (low + (high - low) * j / 4 for j in range(5))])
            for p, q in zip(rows, rows[1:]):
                for j in range(4):
                    b.faces.new((p[j], p[j + 1], q[j + 1], q[j]))
            m.put(b, mat, to)

    def spot(at, up_at, long, tall, mat, lift, to="riders"):
        """A round shape lying on the body, for the people behind the windows."""
        for s in (-1, 1):
            b = bmesh.new()
            r, up = radius(at)
            ring = []
            for i in range(16):
                q = 2 * math.pi * i / 16
                k = up_at + math.sin(q) * tall / r
                ring.append(b.verts.new((s * math.cos(k) * (r + lift), y0 + at + math.cos(q) * long, axis + up + math.sin(k) * (r + lift))))
            b.faces.new(ring)
            m.put(b, mat, to)
    skin(1.0, 9.6, -0.2, -0.06, "trim", steps=24)
    skin(1.2, 9.2, -0.27, -0.235, "gold", steps=24)
    skin(0.52, 0.98, 0.42, 0.95, "glass", 0.008)
    skin(0.5, 0.96, 1.02, 1.52, "glass", 0.008)
    skin(1.05, 1.35, 0.3, 0.7, "glass", 0.008)
    for i in range(19):
        at = 2.15 + i * 0.27
        skin(at, at + 0.13, 0.12, 0.36, "cabin", 0.008, 2)
        if i % 5 != 3:
            face, shirt = f"face{i % 3 + 1}", f"shirt{i % 2 + 1}"
            skin(at + 0.015, at + 0.115, 0.125, 0.18, shirt, 0.011, 1, "riders")
            spot(at + 0.065, 0.25, 0.034, 0.043, "hair", 0.0115)
            spot(at + 0.057, 0.238, 0.028, 0.036, face, 0.0125)
    # The pilot, at the side window.
    skin(1.12, 1.29, 0.31, 0.42, "white", 0.011, 1, "pilot")
    spot(1.2, 0.5, 0.055, 0.07, "face3", 0.0115, "pilot")
    skin(1.13, 1.265, 0.55, 0.6, "hair", 0.0125, 1, "pilot")
    for at in (1.55, 7.35):
        for d in (0, 0.42):
            skin(at + d, at + d + 0.014, -0.35, 0.62, "steel", 0.007, 1)
    def wing(root, tip, mat, thick, up=(0, 0, 1)):
        """`root` and `tip` are (x, front y, back y, z)."""
        side = [(0, 0), (0.04, 0.55), (0.15, 0.95), (0.35, 1), (0.65, 0.62), (1, 0.04), (0.65, -0.3), (0.35, -0.5), (0.12, -0.5), (0.03, -0.3)]
        rings = []
        for x, a, b, z in (root, tip):
            t = thick * (b - a)
            rings.append([Vector((x + up[0] * v * t, a + (b - a) * u, z + up[2] * v * t)) for u, v in side])
        return m.loft(rings, mat, bevel=0.0)
    for s in (-1, 1):
        wing((s * 0.45, y0 + 3.6, y0 + 6.0, axis - 0.45), (s * 2.4, y0 + 4.7, y0 + 6.05, axis - 0.28), "wing", 0.085)
        wing((s * 2.4, y0 + 4.7, y0 + 6.05, axis - 0.28), (s * 5.1, y0 + 6.05, y0 + 6.7, axis - 0.02), "wing", 0.075)
        wing((s * 5.1, y0 + 6.05, y0 + 6.7, axis - 0.02), (s * 5.32, y0 + 6.45, y0 + 6.8, axis + 0.5), "trim", 0.06, (0.9, 0, 0.3))
        wing((s * 0.15, y0 + 9.0, y0 + 10.2, axis + 0.42), (s * 1.95, y0 + 9.85, y0 + 10.45, axis + 0.55), "wing", 0.07)
        # Engine: outside, bright lip, fan and cone.
        ex, ey, ez = s * 1.85, y0 + 3.7, axis - 0.78
        tube = lambda pts, mat: m.loft([[Vector((ex + math.cos(k) * r, ey + d, ez + math.sin(k) * r)) for k in (2 * math.pi * i / 30 for i in range(30))] for d, r in pts], mat, ends=False)
        tube([(0.02, 0.31), (0, 0.345), (0.05, 0.375)], "chrome")
        tube([(0.05, 0.375), (0.35, 0.41), (0.9, 0.4), (1.35, 0.31)], "trim")
        tube([(0.02, 0.31), (0.3, 0.3), (1.3, 0.27)], "dark")
        tube([(1.0, 0.24), (1.45, 0.2), (1.75, 0.08), (1.8, 0.01)], "steel")
        tube([(0.12, 0.01), (0.2, 0.06), (0.32, 0.1)], "steel")
        for i in range(18):
            k = 2 * math.pi * i / 18
            m.box(0.2, 0.012, 0.09, ex + math.cos(k) * 0.2, ey + 0.32, ez + math.sin(k) * 0.2, "steel", 0, to=f"fan_{s}", turn=Matrix.Rotation(-k, 3, "Y") @ Matrix.Rotation(0.6, 3, "X"))
        m.box(0.09, 0.36, 1.1, ex, ey + 0.95, ez + 0.42, "white", 0.03)
        m.round(0.045, 0.05, s * 5.12, y0 + 6.05, axis, "red_light" if s < 0 else "blue_light", "y", sides=10)
        for d in (-0.14, 0.14):
            m.wheel(0.2, 0.13, s * 0.95 + d, y0 + 5.45, "steel", 5, "gear")
        m.round(0.05, 0.95, s * 0.95, y0 + 5.4, axis - 0.95, "steel", "z", sides=12, to="gear")
    for d in (-0.1, 0.1):
        m.wheel(0.15, 0.1, d, y0 + 1.45, "steel", 5, "gear")
    m.round(0.04, 0.8, 0, y0 + 1.45, axis - 1.05, "steel", "z", sides=12, to="gear")
    # Fin.
    side = [(0, 0), (0.1, 0.7), (0.35, 1), (1, 0.05), (0.35, -1), (0.1, -0.7)]
    m.loft([[Vector((v * 0.09, y0 + a + (b - a) * u, z)) for u, v in side] for a, b, z in ((7.6, 9.9, axis + 0.6), (8.5, 10.2, axis + 1.35), (9.55, 10.65, axis + 2.55))], "trim")
    m.loft([[Vector((v * 0.092, y0 + a + (b - a) * u, z)) for u, v in side] for a, b, z in ((9.05, 10.4, axis + 1.88), (9.24, 10.48, axis + 2.1))], "gold")
    m.save()


MODELS = {
    "truck": truck, "plane": plane, "van": lambda: car("van", VAN, LOWS, VAN_CAB, 1.98, (-1.55, 1.5), 0.37, roof=0.93, van=True),
    "sedan": lambda: car("sedan", SEDAN, LOWS, SEDAN_CAB, 1.84, (-1.42, 1.4), 0.34, doors=(0.22,)),
    "taxi": lambda: car("taxi", SEDAN, LOWS, SEDAN_CAB, 1.84, (-1.42, 1.4), 0.34, taxi=True, doors=(0.22,)),
    "suv": lambda: car("suv", SUV, LOWS, SUV_CAB, 1.92, (-1.4, 1.42), 0.39, roof=0.82, doors=(0.2, 1.2)),
}
OUT.mkdir(parents=True, exist_ok=True)
for name, build in MODELS.items():
    if not ONLY or name in ONLY:
        build()
