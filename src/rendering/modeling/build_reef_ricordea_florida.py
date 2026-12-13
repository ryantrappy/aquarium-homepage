"""Original Ricordea mushroom cluster for the right reef apron, AQ-70.11."""
import math
import random
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[3]
ID = "reef-ricordea-florida"
OUT = ROOT / "src/rendering/assets/splat-fish"
MAPS = OUT / "blend" / (ID + "-textures")
MAPS.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.unit_settings.system = "METRIC"
rng = random.Random(24301)
verts, faces, uvs, masks = [], [], [], []


def vertex(p, uv, glow, ao):
    verts.append(p)
    uvs.append(uv)
    mottle = 0.5 + 0.5 * math.sin(p.x * 109 + 0.7 * math.cos(p.y * 145))
    masks.append((0, min(1, glow * (0.78 + 0.45 * mottle)),
                  0.48 + 0.30 * math.sin(31 * p.x + 45 * p.y), min(1, ao * (0.92 + 0.15 * mottle))))
    return len(verts) - 1


def join_rings(inner, outer):
    for j in range(len(inner)):
        k = (j + 1) % len(inner)
        faces.append((inner[j], outer[j], outer[k], inner[k]))


def mushroom(cx, cy, radius, heading, phase, lift):
    # The attachment stays low. The front margin flares away from the rock,
    # with one folded lobe lifted behind the oral slit.
    def surface(r, a):
        wave = math.sin(5 * a + phase) + 0.48 * math.sin(3 * a - 0.8 * phase)
        edge = 1 + 0.087 * r ** 2 * wave
        x = radius * r * edge * math.cos(a)
        y = radius * r * edge * math.sin(a) * 0.84
        z = radius * (0.17 + 0.094 * r ** 2 + 0.065 * r ** 3 * wave
                      + 0.086 * r * math.sin(a) + 0.094 * math.exp(-((r - 0.13) / 0.09) ** 2))
        return Vector((cx + x * math.cos(heading) - y * math.sin(heading),
                       cy + y * math.cos(heading) + x * math.sin(heading), lift + z))

    segments = 48
    center = vertex(surface(0, 0), (phase / 9, 0.012), 0.04, 0.38)
    previous = []
    for r in (0.07, 0.13, 0.19, 0.30, 0.48, 0.67, 0.84, 0.94, 1.0):
        ring = []
        for j in range(segments):
            a = math.tau * j / segments
            p = surface(r, a)
            if r < 0.2:
                p.y = cy + (p.y - cy) * 0.55
            ring.append(vertex(p, (j / segments, 0.013 + 0.43 * r),
                               0.75 if 0.10 < r < 0.18 else 0.15, 0.50 + 0.27 * r))
        if previous:
            join_rings(previous, ring)
        else:
            faces.extend((center, ring[j], ring[(j + 1) % segments]) for j in range(segments))
        previous = ring
    for r, z in ((0.94, None), (0.60, 0.05), (0.29, 0.0)):
        ring = []
        for j in range(segments):
            p = surface(r, math.tau * j / segments)
            p.z = p.z - radius * 0.06 if z is None else lift + radius * z
            ring.append(vertex(p, (j / segments, 0.47), 0.01, 0.32))
        join_rings(previous, ring)
        previous = ring
    base = vertex(Vector((cx, cy, lift)), (0.5, 0.49), 0, 0.32)
    faces.extend((base, previous[(j + 1) % segments], previous[j]) for j in range(segments))

    # Stagger bulbous vesicles around the mouth. A low buried first ring
    # gives each vesicle a narrow attachment and a shadow beneath its cap.
    for band, (r, count, size) in enumerate(((0.27, 10, 0.082), (0.44, 15, 0.103),
                                              (0.64, 19, 0.120), (0.83, 23, 0.111),
                                              (0.95, 29, 0.071))):
        for j in range(count):
            a = (j + 0.36 * band + rng.uniform(-0.17, 0.17)) * math.tau / count
            p = surface(r + rng.uniform(-0.025, 0.025), a)
            width = radius * size * rng.uniform(0.68, 1.08)
            height = width * rng.uniform(0.96, 1.52)
            angle = a + heading
            outward = Vector((math.cos(angle), math.sin(angle), 0))
            side = Vector((-outward.y, outward.x, 0))
            axis = (Vector((0, 0, 1)) + outward * (0.14 + 0.31 * r)).normalized()
            lengthwise = side.cross(axis).normalized()
            pigment = (0.20 + 0.065 * phase + 0.069 * band + rng.uniform(-0.07, 0.07)) % 1
            old = []
            for fraction, girth in ((-0.12, 0.52), (0.25, 0.88), (0.69, 0.95), (0.91, 0.61)):
                ring = []
                for k in range(8):
                    phi = k * math.tau / 8
                    bulge = (lengthwise * (math.cos(phi) * 1.15) + side * (math.sin(phi) * 0.79))
                    pos = p + axis * (height * fraction) + bulge * (width * girth)
                    ring.append(vertex(pos, (pigment + 0.012 * math.sin(phi) + 0.013 * math.cos(phi), 0.57 + 0.37 * fraction),
                                       max(0, fraction) * 0.82, 0.52 + 0.38 * fraction))
                if old:
                    join_rings(ring, old)
                else:
                    faces.extend((ring[0], ring[k + 1], ring[k]) for k in range(1, len(ring) - 1))
                old = ring
            top = vertex(p + axis * height, (pigment, 0.96), 0.86, 0.96)
            faces.extend((old[k], old[(k + 1) % 8], top) for k in range(8))


for params in [(-0.029, -0.018, 0.043, -0.37, 1.0, 0),
               (0.027, 0.007, 0.038, 0.83, 4.2, 0.0035),
               (-0.018, 0.039, 0.028, 1.47, 2.5, 0.002),
               (0.027, -0.038, 0.024, 2.37, 5.3, 0.0006)]:
    mushroom(*params)

mesh = bpy.data.meshes.new("Ricordea_Oral_Discs")
mesh.from_pydata(verts, [], faces)
mesh.update()
assert not mesh.validate()
obj = bpy.data.objects.new("Reef_Ricordea_Florida", mesh)
bpy.context.collection.objects.link(obj)
uv = mesh.uv_layers.new(name="Tissue")
mask = mesh.color_attributes.new(name="COLOR_0", type="FLOAT_COLOR", domain="CORNER")
mesh.color_attributes.active_color = mask
for poly in mesh.polygons:
    poly.use_smooth = True
    for loop in poly.loop_indices:
        vi = mesh.loops[loop].vertex_index
        uv.data[loop].uv = uvs[vi]
        mask.data[loop].color = masks[vi]

mat = bpy.data.materials.new("Ricordea_Indigo_and_Seafoam")
mat.use_nodes = True
mesh.materials.append(mat)
nodes, links = mat.node_tree.nodes, mat.node_tree.links
bsdf = nodes.get("Principled BSDF")
n = 256
v, u = np.mgrid[0:n, 0:n] / (n - 1)
grain = np.sin(u * 176 + 1.8 * np.sin(v * 113)) * np.cos(v * 213 - 26 * u)
bulb = np.clip((v - 0.52) / 0.44, 0, 1)
hue = np.clip(0.52 + 0.41 * np.cos(math.tau * (u + 0.26)), 0, 1)
rays = 0.5 + 0.5 * np.cos(math.tau * u * 27 + 1.45 * np.sin(21 * v))
lip = np.exp(-((v - 0.073) / 0.019) ** 2)
channels = []
for base, mint, violet, mouth in zip((0.12, 0.19, 0.30), (0.29, 0.69, 0.63),
                                       (0.44, 0.42, 0.73), (0.70, 0.68, 0.31)):
    cap = (mint * hue + violet * (1 - hue)) * (0.48 + 0.52 * bulb)
    tissue = base * (0.73 + 0.27 * rays) * (1 - lip) + mouth * lip
    channels.append(np.where(v < 0.51, tissue, cap) + 0.019 * grain)


def texture(name, rgb, color):
    img = bpy.data.images.new(ID + "-" + name, n, n, alpha=False)
    img.colorspace_settings.name = "sRGB" if color else "Non-Color"
    img.pixels.foreach_set(np.dstack((*rgb, np.ones_like(u))).astype(np.float32).ravel())
    img.filepath_raw = str(MAPS / (img.name + ".png"))
    img.file_format = "PNG"
    img.save()
    img.pack()
    node = nodes.new("ShaderNodeTexImage")
    node.image = img
    return node.outputs["Color"]


links.new(texture("tissue", channels, True), bsdf.inputs["Base Color"])
roughness = 0.63 - 0.16 * bulb + 0.034 * grain
links.new(texture("roughness", (roughness,) * 3, False), bsdf.inputs["Roughness"])
normal = nodes.new("ShaderNodeNormalMap")
normal.inputs["Strength"].default_value = 0.28
links.new(texture("normal", (0.5 + 0.05 * grain, 0.5 + 0.04 * np.sin(v * 89), 0.995 + u * 0), False), normal.inputs["Color"])
links.new(normal.outputs["Normal"], bsdf.inputs["Normal"])

bpy.context.view_layer.objects.active = obj
obj.select_set(True)
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(OUT / "blend" / (ID + ".blend")), compress=False)
bpy.ops.export_scene.gltf(filepath=str(OUT / "overrides" / (ID + ".glb")), use_selection=True,
                          export_format="GLB", export_tangents=True, export_vertex_color="ACTIVE",
                          export_active_vertex_color_when_no_material=True)
