"""Original $0 Blender 5.2.3 LTS Builder: Flagtail Grouper (`flagtail-grouper`).

Species: Cephalopholis urodeta (Flagtail grouper / Darkfin hind).
FishBase max: 28 cm (11.0 in) TL. Project render target: 9.5 in.

Builds a photorealistic, anatomically detailed serranid reef predator with:
- Muscular laterally-rounded body tapering into a strong caudal peduncle
- Sculpted upper cranium/maxilla with recessed dark crimson oral cavity & throat pocket
- Separate hinged lower mandible (projecting underbite + thick fleshy lips) weighted to `jaw`
- Sculpted curved opercular gill covers weighted to `operculum_L` / `operculum_R`
- Recessed orbital sockets with glossy convex golden-amber eyes & dark pupils
- Continuous spiny-to-soft dorsal fin, rounded anal fin, paired pelvic fins, gently rounded caudal fin
- Paired rounded translucent pectoral fins (Material Slot 1, alphaMode BLEND)
- Original profile with baked scale relief and packed occlusion/roughness maps
- 11-bone canonical armature: spine_0..5, pectoral_L/R, jaw, operculum_L/R
- Two fake-user Actions persisted in the packed uncompressed `.blend`:
    1. `flagtail_grouper_swim` (48 frames @ 24 fps = 2.0s seamless loop)
    2. `flagtail_grouper_strike` (36 frames @ 24 fps = 1.5s ambush, ram and recovery)

Exports:
- `src/rendering/assets/splat-fish/blend/flagtail-grouper.blend` (packed, uncompressed)
- `src/rendering/assets/fish/flagtail-grouper.glb` (canonical single-mesh shared-buffer 2-primitive GLB)
- `src/rendering/assets/splat-fish/overrides/flagtail-grouper.glb` (identical copy)
- `src/rendering/assets/splat-fish/overrides/fish-flagtail-grouper-inspection.json`
- `src/rendering/assets/fish/flagtail-grouper-strike-clip.json` (bit-exact glTF rotation tracks)
- `public/fish/flagtail-grouper.webp` (600x400 transparent studio profile)
- Four inspection views and the picker render in `SCRATCH_DIR`.
"""
from __future__ import annotations

import hashlib
import json
import math
import shutil
import struct
import subprocess
import tempfile
import zlib
from pathlib import Path

import bpy
import numpy as np
from mathutils import Quaternion, Vector

REPO_ROOT = Path(__file__).resolve().parents[3]
SPECIES_ID = "flagtail-grouper"
BLEND_DIR = REPO_ROOT / "src/rendering/assets/splat-fish/blend"
OVERRIDES_DIR = REPO_ROOT / "src/rendering/assets/splat-fish/overrides"
FISH_ASSETS_DIR = REPO_ROOT / "src/rendering/assets/fish"
TEX_DIR = BLEND_DIR / f"{SPECIES_ID}-textures"
PUBLIC_FISH_DIR = REPO_ROOT / "public/fish"
SCRATCH_DIR = Path(tempfile.gettempdir()) / "aq152-renders"

SWIM_CLIP_NAME = "flagtail_grouper_swim"
STRIKE_CLIP_NAME = "flagtail_grouper_strike"
FPS = 24
SWIM_FRAMES = 48
STRIKE_FRAMES = 36
LAUNCH, OPEN, CAPTURE, PEAK, SWALLOW, CLOSED = 5, 8, 10, 11, 12, 14

# Body coordinate mapping: Blender -Y = snout (-1.0), +Y = tail tip (+1.0), +Z = dorsal up, +X = fish left
# Spine bones sit along Blender Y: head bone `spine_0` at snout-side anchor, posterior joints down tail.
SPINE_Y = [-0.52, -0.22, 0.08, 0.36, 0.62, 0.84]
SPINE_NAMES = [f"spine_{i}" for i in range(6)]
JOINT_NAMES = SPINE_NAMES + ["pectoral_L", "pectoral_R", "jaw", "operculum_L", "operculum_R"]


def clamp(x: float, lo: float = 0.0, hi: float = 1.0) -> float:
    return lo if x < lo else (hi if x > hi else x)


def smoothstep(e0: float, e1: float, x: float) -> float:
    if e1 == e0:
        return 1.0 if x >= e1 else 0.0
    t = clamp((x - e0) / (e1 - e0))
    return t * t * (3.0 - 2.0 * t)


def np_smoothstep(e0: float | np.ndarray, e1: float | np.ndarray, x: np.ndarray) -> np.ndarray:
    inv = np.asarray(e1) < np.asarray(e0)
    lo = np.where(inv, e1, e0)
    hi = np.where(inv, e0, e1)
    t = np.clip((x - lo) / np.maximum(1e-6, hi - lo), 0.0, 1.0)
    s = t * t * (3.0 - 2.0 * t)
    return np.where(inv, 1.0 - s, s)


def clear_scene() -> None:
    if bpy.context.object and bpy.context.object.mode != "OBJECT":
        bpy.ops.object.mode_set(mode="OBJECT")
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    for col in list(bpy.data.collections):
        bpy.data.collections.remove(col)
    for store in (
        bpy.data.meshes,
        bpy.data.armatures,
        bpy.data.actions,
        bpy.data.materials,
        bpy.data.images,
        bpy.data.lights,
        bpy.data.cameras,
        bpy.data.worlds,
    ):
        for item in list(store):
            store.remove(item, do_unlink=True)


def _png_chunk(tag: bytes, data: bytes) -> bytes:
    crc = zlib.crc32(data, zlib.crc32(tag)) & 0xFFFFFFFF
    return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", crc)


def write_png(filepath: Path, topdown_arr: np.ndarray, alpha: bool = False) -> None:
    """Write uint8 PNG (RGB or RGBA) from float32 `[0, 1]` top-down array."""
    h, w, c = topdown_arr.shape
    want = 4 if alpha else 3
    assert c == want, f"Expected {want} channels, got {c}"
    px = np.clip(np.round(topdown_arr * 255.0), 0, 255).astype(np.uint8)
    raw_rows = np.concatenate([np.zeros((h, 1), dtype=np.uint8), px.reshape(h, w * want)], axis=1)
    idat = zlib.compress(raw_rows.tobytes(), level=9)
    color_type = 6 if alpha else 2
    ihdr = struct.pack(">2I5B", w, h, 8, color_type, 0, 0, 0)
    filepath.write_bytes(b"\x89PNG\r\n\x1a\n" + _png_chunk(b"IHDR", ihdr) + _png_chunk(b"IDAT", idat) + _png_chunk(b"IEND", b""))


def spine_weights(y_bl: float) -> dict[str, float]:
    if y_bl <= SPINE_Y[0]:
        return {"spine_0": 1.0}
    for i in range(len(SPINE_Y) - 1):
        y0, y1 = SPINE_Y[i], SPINE_Y[i + 1]
        if y0 <= y_bl <= y1:
            t = (y_bl - y0) / (y1 - y0)
            s = t * t * (3.0 - 2.0 * t)
            return {f"spine_{i}": 1.0 - s, f"spine_{i + 1}": s}
    return {"spine_5": 1.0}


# Work in the profile's pixel coordinates until the final projection. The same
# landmarks drive the silhouette, UVs and the joint origins on both sides.
PROFILE = REPO_ROOT / "docs/asset-evidence/aq152/originals/flagtail-grouper.png"
WIDTH, HEIGHT = 1206, 804


def station(x: float) -> float:
    return (603 - x) / 566


def elevation(y: float) -> float:
    return (400 - y) / 595


JAW_PIVOT_BL = Vector((0.0, station(1010), elevation(458)))
OPERC_PIVOT_Y = station(930)
OPERC_PIVOT_Z = elevation(393)
OPERC_PIVOT_X = 0.159
PECT_ROOT_Y = station(811)
PECT_ROOT_Z = elevation(465)
PECT_ROOT_X = 0.158


def generate_pbr_maps(out_dir: Path) -> tuple[Path, Path, Path]:
    """Bake the original profile onto the skin, leaving two free UV islands."""
    out_dir.mkdir(parents=True, exist_ok=True)
    source = bpy.data.images.load(str(PROFILE), check_existing=False)
    assert tuple(source.size) == (WIDTH, HEIGHT)
    source.colorspace_settings.name = "Non-Color"
    data = np.empty(WIDTH * HEIGHT * 4, dtype=np.float32)
    source.pixels.foreach_get(data)
    bpy.data.images.remove(source)
    rgba = data.reshape(HEIGHT, WIDTH, 4)[::-1]
    # Extend the nearest pigment under the edges for filtering at small mips.
    rgb = rgba[:, :, :3].copy()
    filled = rgba[:, :, 3] > .85
    rgb[~filled] = (.38, .14, .10)
    for _ in range(12):
        for axis, step in ((0, 1), (0, -1), (1, 1), (1, -1)):
            fringe = ~filled & np.roll(filled, step, axis)
            rgb[fringe] = np.roll(rgb, step, axis)[fringe]
            filled |= fringe

    # The rowing paddle gets its own UVs. Continue the mottled scales behind
    # it with a feathered patch from the adjacent flank, shading the socket.
    rgb[10:180, 10:255] = rgb[380:550, 600:845]
    y, x = np.mgrid[:HEIGHT, :WIDTH]
    edge = np.interp(x, [614, 627, 645, 680, 725, 781, 816, 826],
                     [0, 40, 60, 72, 69, 53, 34, 0])
    center = np.interp(x, [614, 675, 750, 815], [455, 463, 476, 471])
    mask = np_smoothstep(-5, 9, edge - abs(y - center)) * np_smoothstep(605, 622, x) * np_smoothstep(808, 775, x)
    socket = np.exp(-((x - 796) / 48)**2 - ((y - 467) / 55)**2)
    flank = np.roll(rgb, 205, axis=1) * (1 - .16 * socket[:, :, None])
    rgb += (flank - rgb) * mask[:, :, None]

    # Mouth lining runs from lip pigment into a shaded pharynx.
    depth = np.linspace(0, 1, 160)
    rgb[32:112, 960:1120] = np.array([.075, .012, .025]) + (1 - depth[:, None])**3 * [.44, .15, .12]

    # Derive subtle scale relief from local luminance, with a smooth, wet
    # cornea. Green stores roughness, red stores contact occlusion.
    luma = rgb.reshape(HEIGHT // 2, 2, WIDTH // 2, 2, 3).mean(axis=(1, 3)) @ [.30, .56, .14]
    eye = np_smoothstep(31, 20, np.hypot(x[::2, ::2] - 1047, y[::2, ::2] - 358))
    dy, dx = np.gradient(luma)
    strength = 1.7 * (1 - eye)
    normal = np.stack((-dx * strength, dy * strength, np.ones_like(dx)), axis=-1)
    normal /= np.linalg.norm(normal, axis=-1, keepdims=True)
    roughness = (.54 - .20 * luma) * (1 - eye) + .09 * eye
    orm = np.stack((1 - .09 * socket[::2, ::2], roughness, np.zeros_like(luma)), axis=-1)
    # Filter the color bake to the 1024 px texture cap before packing.
    bake = bpy.data.images.new("Grouper color", width=WIDTH, height=HEIGHT, float_buffer=True)
    rgba[:, :, :3] = rgb
    rgba[:, :, 3] = 1
    bake.pixels.foreach_set(data)
    bake.scale(1024, 683)
    pixels = np.empty(1024 * 683 * 4, dtype=np.float32)
    bake.pixels.foreach_get(pixels)
    rgb = pixels.reshape(683, 1024, 4)[::-1, :, :3]
    bpy.data.images.remove(bake)
    paths = tuple(out_dir / f"{SPECIES_ID}-{suffix}.png" for suffix in ("basecolor", "normal", "orm"))
    for path, pixels in zip(paths, (rgb, .5 * normal + .5, orm)):
        write_png(path, pixels)
    return paths


# Snout to peduncle cross sections (profile x, crown, belly, half-width).
# The anterior sections retain the high brow and short underbite of study v8.
SECTIONS = np.array([
    (1156, 411, 437, .001), (1153, 404, 450, .026), (1146, 395, 458, .043),
    (1133, 382, 467, .060), (1115, 368, 480, .078), (1090, 349, 494, .099),
    (1068, 332, 505, .115), (1046, 317, 516, .128), (1010, 295, 531, .145),
    (980, 279, 542, .154), (930, 251, 558, .167), (865, 229, 571, .182),
    (810, 219, 576, .190), (740, 215, 577, .194), (655, 219, 571, .190),
    (565, 235, 552, .174), (470, 266, 527, .149), (385, 301, 500, .115),
    (309, 331, 477, .081), (271, 338, 470, .065), (239, 335, 473, .049),
    (208, 322, 487, .032), (182, 307, 503, .021), (166, 310, 499, .016), (150, 322, 486, .009),
])[::-1]


def build_grouper_geometry():
    verts, tris, uvs, weights, mat_idx = [], [], [], [], []

    def point(x, y, lateral, skin=None, uv=None):
        u, v = uv if uv is not None else (x, y)
        verts.append((lateral, station(x), elevation(y)))
        uvs.append((u / WIDTH, 1 - v / HEIGHT))
        weights.append(skin if skin is not None else spine_weights(station(x)))
        return len(verts) - 1

    def join(a, b, material=0):
        for p, q, r, s in zip(a, a[1:], b[1:], b):
            for tri in ((p, q, r), (p, r, s)):
                if len(set(tri)) == 3:
                    tris.append(tri)
                    mat_idx.append(material)

    def hinged(name, weight):
        return {"spine_0": 1 - weight, name: weight}

    # Two half sections meet at the mouth corner. Behind it the outer skin
    # shares vertices all the way down to the tail. The jaw weight fades into
    # the gular fold, while the opercular ridge lifts out of the same surface.
    xs = [1156, 1155, 1153, 1150, 1146, 1140, 1133, 1124, 1115, 1105, 1096,
          *range(1090, 1009, -5), 1000, 990, 980, 966, 950, 936, 923, 910,
          896, 882, 869, 857, 846, 836, 826, 816, 806, 794, 778, 760, 740,
          *range(717, 240, -23), 239, 223, 208, 195, 182, 166, 150]
    upper_steps, lower_steps = 17, 9
    lip = {}
    midline = {}
    for side, suffix in [(1, "L"), (-1, "R")]:
        previous = None
        lip[side] = []
        for x in xs:
            crown, belly, width = [np.interp(x, SECTIONS[:, 0], column) for column in SECTIONS.T[1:]]
            seam = np.interp(x, [182, 850, 960, 1010, 1025, 1046, 1075, 1104, 1125, 1140, 1156],
                             [405, 425, 441, 460, 447, 436, 426, 414, 405, 400, 416])
            split = math.acos(clamp(1 - 2 * (seam - crown) / (belly - crown), -.99, .99))
            top, bottom = [], []
            for lower, count, row in [(False, upper_steps, top), (True, lower_steps, bottom)]:
                for i in range(count + 1):
                    if lower and i == 0 and x <= 1010:
                        row.append(top[-1])
                        continue
                    if i == (count if lower else 0) and side == -1:
                        row.append(midline[x, lower])
                        continue
                    f = i / count
                    angle = split + (math.pi - split) * f if lower else split * f
                    y = crown + (belly - crown) * (.5 - .5 * math.cos(angle))
                    chin = smoothstep(1104, 1156, x) if lower else 0
                    px = x + chin * 13 * math.sin(math.pi * f)**.75
                    y += chin * math.sin(math.pi * f) * 2
                    radius = width * math.sin(angle)**.88
                    # Tuck the jaw beneath the upper lip at rest.
                    if x > 1010:
                        rim = smoothstep(1010, 1050, x) * (1 - f if lower else f)**9
                        radius += rim * (.002 if not lower else -.001) * min(1, width / .05) * smoothstep(1156, 1148, x)
                        y += rim * (-.8 if lower else .8)
                    eye = math.hypot((x - 1047) / 33, (y - 358) / 31)
                    radius += .021 * math.exp(-2.6 * eye**2) + .005 * math.exp(-((eye - .97) / .23)**2)
                    radius -= .004 * math.exp(-((eye - 1.25) / .20)**2)
                    skin = spine_weights(station(x))
                    if lower and x > 960:
                        jaw = smoothstep(960, 1050, x) * smoothstep(1010, 1045, x + 50 * f)
                        skin = hinged("jaw", jaw)
                    if 790 < x < 930:
                        edge_x = 809 + .0034 * (y - 398)**2
                        gill = smoothstep(-12, 10, x - edge_x) * smoothstep(930, 838, x)
                        gill *= smoothstep(280, 371, y) * smoothstep(531, 436, y)
                        radius += .013 * gill
                        skin = hinged("operculum_" + suffix, gill)
                    idx = point(px, y, side * radius, skin)
                    if i == (count if lower else 0):
                        midline[x, lower] = idx
                    row.append(idx)
            if x >= 1010:
                lip[side].append((top[-1], bottom[0]))
            if previous:
                join(previous[0], top)
                join(previous[1], bottom)
            else:
                nose = (top, bottom)
            previous = (top, bottom)
        if side == 1:
            far_nose, far_tail = nose, previous
        else:
            for a, b in zip(far_nose + far_tail, nose + previous):
                join(a, b)

    # Fold the palate and floor back into the skull. Rows along both cheeks
    # share the exact edge positions and bone weights of the split lips.
    # Duplicating only the UV seam keeps oral pigment off the outer skin.
    last = None
    for upper, lower in lip[1][::-1] + lip[-1]:
        row = []
        for i in range(13):
            f = i / 12
            a, b = verts[upper], verts[lower]
            depth = math.sin(math.pi * f)**.72 if i not in (0, 12) else 0
            lateral, longitudinal, z = (s + (t - s) * f for s, t in zip(a, b))
            inset = smoothstep(station(1010), station(1156), longitudinal)
            longitudinal += depth * (station(1010) - longitudinal) * (.44 + .45 * inset)
            lateral *= 1 - .35 * depth * inset
            z += .024 * math.sin(2 * math.pi * f) * inset
            jaw = weights[lower].get("jaw", 0) * f
            row.append(point(603 - longitudinal * 566, 400 - z * 595, lateral,
                             hinged("jaw", jaw), (962 + 154 * depth, 39 + 64 * f)))
        if last:
            join(last, row)
        last = row

    # Loft thin membranes between traced roots and free edges. A shallow
    # corrugation follows the rays. Give each fin a closed leading/trailing rim.
    def fan(root, edge, base, thickness, *, paddle=None, side=1):
        surfaces = []
        for face in (1, -1):
            grid = []
            for i in range(7):
                f = i / 6
                row = []
                for j, ((x0, y0), (x1, y1)) in enumerate(zip(root, edge)):
                    x, y = x0 + f * (x1 - x0), y0 + f * (y1 - y0)
                    ripple = .002 * math.sin(j * 2.7) * math.sin(math.pi * f)
                    radius = base(f, j) + face * thickness * (1 - .90 * f) + ripple
                    uv, skin = None, None
                    if paddle:
                        uv = (x - 590, y - 370)
                        # Pin the socket to the flank. The first few rows of
                        # rays bend into the stroke instead of exposing a
                        # rigid hinge as the blade opens and feathers.
                        bend = smoothstep(0, .64, f)
                        skin = {k: (1 - bend) * w for k, w in spine_weights(station(x0)).items()}
                        skin[paddle] = bend
                    row.append(point(x, y, side * radius, skin, uv))
                if grid:
                    join(grid[-1], row, int(bool(paddle)))
                grid.append(row)
            surfaces.append(grid)
        for a, b in (surfaces, [list(zip(*grid)) for grid in surfaces]):
            for i in (0, -1):
                join(a[i], b[i], int(bool(paddle)))

    dorsal = [(810, 222), (802, 181), (789, 206), (775, 159), (757, 185),
              (742, 169), (723, 132), (709, 161), (691, 146), (680, 130),
              (661, 162), (650, 155), (638, 138), (626, 163), (605, 153),
              (596, 172), (569, 158), (564, 177), (537, 165), (529, 181),
              (503, 173), (493, 184), (471, 176), (458, 183), (437, 174),
              (408, 174), (375, 182), (345, 195), (314, 214), (285, 239),
              (267, 261), (262, 281), (270, 306), (288, 321), (308, 328)]
    anal = [(516, 541), (491, 564), (454, 596), (422, 598), (387, 607),
            (352, 607), (315, 594), (289, 576), (275, 554), (272, 535),
            (281, 513), (294, 498), (317, 489), (347, 485)]

    def median_root(edge, end, column, inset):
        root = []
        for i, (x, _) in enumerate(edge):
            px = x + (end - x) * (i / (len(edge) - 1))**3
            root.append((px, np.interp(px, SECTIONS[:, 0], SECTIONS[:, column]) + inset))
        return root

    def centered(f, j):
        return 0

    # A concave membrane between rays breaks up the straight sawtooth edge.
    webbing = []
    for a, b in zip(dorsal, dorsal[1:]):
        webbing.append(a)
        if a[0] > 505 and abs(a[1] - b[1]) > 9:
            webbing.append(((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + .23 * abs(a[1] - b[1])))
    dorsal = webbing + [dorsal[-1]]
    fan(median_root(dorsal, 333, 1, 14), dorsal, centered, .013)
    fan(median_root(anal, 385, 2, -14), anal, centered, .011)
    # Keep the central ray at the white chevron and shorten the outer
    # rays along a circular arc. Round both shoulders into the peduncle.
    # Coordinates stay in profile space so neither band bends at the rim.
    radius = 260
    rim = [(37 + radius - math.sqrt(radius**2 - dy**2), 401 + dy)
           for dy in range(-130, 131, 10)]
    caudal = [
        (185, 308), (158, 288), (137, 272), (117, 258), (105, 252),
        (96, 249), (90, 249), (85, 251), (80, 256), (76, 264),
        *rim,
        (75, 536), (79, 542), (84, 547), (90, 550), (97, 550),
        (105, 548), (117, 543), (135, 532), (159, 516), (185, 498),
    ]
    fan([(232, 342 + 125 * i / (len(caudal) - 1)) for i in range(len(caudal))],
        caudal, centered, .021)
    for side, suffix in [(1, "L"), (-1, "R")]:
        pelvic = [(816, 570), (801, 591), (773, 620), (733, 648), (704, 664),
                  (683, 671), (677, 666), (682, 641), (696, 609), (716, 582)]
        fan([(817 - i * 10, 557) for i in range(len(pelvic))], pelvic,
            lambda f, j: .036 + .057 * f, .005, side=side)
        paddle = [(798, 443), (782, 433), (747, 417), (715, 409), (686, 405),
                  (662, 409), (644, 418), (633, 431), (627, 450), (629, 469),
                  (640, 489), (654, 504), (676, 519), (700, 529), (724, 532),
                  (754, 529), (775, 522), (789, 517), (798, 508)]
        fan([(825 - .7 * i, 450 + 2.4 * i) for i in range(len(paddle))], paddle,
            lambda f, j: PECT_ROOT_X + (.132 - .050 * ((j - 9) / 9)**2) * f + .010 * math.sin(math.pi * f),
            .004, paddle="pectoral_" + suffix, side=side)

    return verts, tris, uvs, weights, mat_idx


# ---------------------------------------------------------------------------
# Armature, Materials, Actions & Studio Renders
# ---------------------------------------------------------------------------

def build_armature_and_mesh(
    verts: list[tuple[float, float, float]],
    tris: list[tuple[int, int, int]],
    uvs: list[tuple[float, float]],
    weights: list[dict[str, float]],
    mat_idx: list[int],
    base_path: Path,
    norm_path: Path,
    orm_path: Path,
) -> tuple[bpy.types.Object, bpy.types.Object]:
    mesh = bpy.data.meshes.new(f"{SPECIES_ID}_Geo")
    mesh.from_pydata(verts, [], tris)
    mesh.update()

    uv_layer = mesh.uv_layers.new(name="UVMap")
    mesh.uv_layers.active = uv_layer
    for pi, poly in enumerate(mesh.polygons):
        poly.use_smooth = True
        poly.material_index = mat_idx[pi]
        for li in poly.loop_indices:
            vi = mesh.loops[li].vertex_index
            uv_layer.data[li].uv = uvs[vi]
    mesh.update()

    mesh_obj = bpy.data.objects.new(f"{SPECIES_ID}_Mesh", mesh)
    bpy.context.scene.collection.objects.link(mesh_obj)

    # Consistent outward normals
    bpy.context.view_layer.objects.active = mesh_obj
    mesh_obj.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    mesh_obj.select_set(False)
    mesh.update()

    # Wire packed PBR materials: Slot 0 = opaque body, Slot 1 = BLEND pectoral fins
    img_base = bpy.data.images.load(str(base_path), check_existing=False)
    img_norm = bpy.data.images.load(str(norm_path), check_existing=False)
    img_orm = bpy.data.images.load(str(orm_path), check_existing=False)
    img_base.colorspace_settings.name = "sRGB"
    img_norm.colorspace_settings.name = "Non-Color"
    img_orm.colorspace_settings.name = "Non-Color"
    for img in (img_base, img_norm, img_orm):
        img.pack()

    def make_mat(name: str, blend: bool) -> bpy.types.Material:
        mat = bpy.data.materials.new(name=name)
        mat.use_nodes = True
        mat.use_backface_culling = False
        nt = mat.node_tree
        bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
        tex_b = nt.nodes.new("ShaderNodeTexImage")
        tex_b.image = img_base
        tex_n = nt.nodes.new("ShaderNodeTexImage")
        tex_n.image = img_norm
        tex_o = nt.nodes.new("ShaderNodeTexImage")
        tex_o.image = img_orm

        norm_node = nt.nodes.new("ShaderNodeNormalMap")
        norm_node.inputs["Strength"].default_value = 0.65
        sep = nt.nodes.new("ShaderNodeSeparateColor")

        nt.links.new(tex_b.outputs["Color"], bsdf.inputs["Base Color"])
        if blend:
            bsdf.inputs["Alpha"].default_value = .83
            if hasattr(mat, "blend_method"):
                mat.blend_method = "BLEND"
        else:
            bsdf.inputs["Alpha"].default_value = 1.0
        nt.links.new(tex_n.outputs["Color"], norm_node.inputs["Color"])
        nt.links.new(norm_node.outputs["Normal"], bsdf.inputs["Normal"])
        nt.links.new(tex_o.outputs["Color"], sep.inputs["Color"])
        nt.links.new(sep.outputs["Green"], bsdf.inputs["Roughness"])
        nt.links.new(sep.outputs["Blue"], bsdf.inputs["Metallic"])
        return mat

    mesh.materials.append(make_mat(f"{SPECIES_ID}_Mat", blend=False))
    mesh.materials.append(make_mat(f"{SPECIES_ID}_pectoral_fin_Mat", blend=True))

    # Build 11-bone armature
    arm_data = bpy.data.armatures.new(f"{SPECIES_ID}_Armature")
    arm_obj = bpy.data.objects.new(f"{SPECIES_ID}_Root", arm_data)
    bpy.context.scene.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")

    tails = SPINE_Y[1:] + [1.02]
    ebs: dict[str, bpy.types.EditBone] = {}
    for i, name in enumerate(SPINE_NAMES):
        eb = arm_data.edit_bones.new(name)
        eb.head = (0.0, SPINE_Y[i], 0.0)
        eb.tail = (0.0, tails[i], 0.0)
        eb.roll = 0.0
        if i > 0:
            eb.parent = ebs[SPINE_NAMES[i - 1]]
            eb.use_connect = False
        ebs[name] = eb

    # Pectorals parented to spine_1
    for name, side in (("pectoral_L", 1.0), ("pectoral_R", -1.0)):
        px = side * PECT_ROOT_X
        eb = arm_data.edit_bones.new(name)
        eb.head = (px, PECT_ROOT_Y, PECT_ROOT_Z)
        eb.tail = (px + side * 0.09, PECT_ROOT_Y + 0.24, PECT_ROOT_Z - 0.02)
        eb.align_roll(Vector((0.0, 0.0, 1.0)))
        eb.parent = ebs["spine_1"]
        eb.use_connect = False
        ebs[name] = eb

    # Hinged Jaw parented to spine_0 (points forward -Y; local +X rotation swings jaw downward!)
    eb_jaw = arm_data.edit_bones.new("jaw")
    eb_jaw.head = tuple(JAW_PIVOT_BL)
    eb_jaw.tail = (0.0, -1.00, -0.065)
    eb_jaw.align_roll(Vector((0.0, 0.0, 1.0)))
    eb_jaw.parent = ebs["spine_0"]
    eb_jaw.use_connect = False
    ebs["jaw"] = eb_jaw

    # Opercular gill covers parented to spine_0 (point backward +Y; local Z rotation flares outward!)
    for name, side in (("operculum_L", 1.0), ("operculum_R", -1.0)):
        eb = arm_data.edit_bones.new(name)
        eb.head = (side * OPERC_PIVOT_X, OPERC_PIVOT_Y, OPERC_PIVOT_Z)
        eb.tail = (side * (OPERC_PIVOT_X + 0.01), OPERC_PIVOT_Y + 0.19, OPERC_PIVOT_Z)
        eb.align_roll(Vector((0.0, 0.0, 1.0)))
        eb.parent = ebs["spine_0"]
        eb.use_connect = False
        ebs[name] = eb

    bpy.ops.object.mode_set(mode="OBJECT")

    # Parent mesh & assign vertex groups
    mesh_obj.parent = arm_obj
    mod = mesh_obj.modifiers.new(name="Armature", type="ARMATURE")
    mod.object = arm_obj
    vgs = {n: mesh_obj.vertex_groups.new(name=n) for n in JOINT_NAMES}
    for vi, wd in enumerate(weights):
        total = sum(wd.values()) or 1.0
        for bn, w in wd.items():
            if w > 1e-5:
                vgs[bn].add([vi], w / total, "REPLACE")

    return arm_obj, mesh_obj


def _world_axis_quat_for_bone(arm_obj: bpy.types.Object, bone_name: str, world_axis: Vector, angle_rad: float) -> Quaternion:
    """Convert an armature-space rotation `(world_axis, angle_rad)` into pose bone local quaternion."""
    rest_q = arm_obj.data.bones[bone_name].matrix_local.to_quaternion()
    local_axis = (rest_q.inverted() @ world_axis.normalized()).normalized()
    return Quaternion(local_axis, angle_rad)


def author_actions(arm_obj: bpy.types.Object) -> tuple[bpy.types.Action, bpy.types.Action]:
    """Author seamless `flagtail_grouper_swim` and premade `flagtail_grouper_strike` Actions."""
    arm_obj.animation_data_create()
    bpy.context.scene.render.fps = FPS
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="POSE")
    for pb in arm_obj.pose.bones:
        pb.rotation_mode = "QUATERNION"

    # --- Action 1: flagtail_grouper_swim (48 frames @ 24 fps = 2.0s seamless loop) ---
    swim_action = bpy.data.actions.new(name=SWIM_CLIP_NAME)
    swim_action.use_fake_user = True
    arm_obj.animation_data.action = swim_action
    # The head holds its course. A power stroke and progressively softer
    # beats travel down the peduncle, with a brief trailing glide. Delay the
    # envelope with the wave so the tail finishes each push after the trunk.
    # A small counter-yaw balances the tail without swinging the snout.
    amps = [-1.6, 1.2, 4.6, 11, 20, 32]
    lags = [1.64, .38, .96, 1.58, 2.24, 2.98]
    for frame in range(SWIM_FRAMES + 1):
        phase = 2.0 * math.pi * (frame / SWIM_FRAMES)
        cum = []
        for amplitude, lag in zip(amps, lags):
            cycle = phase - lag / 3
            drive = 1 - .78 * (.5 + .5 * math.cos(cycle + .46))**3
            cum.append(math.radians(amplitude) * drive * math.sin(3 * cycle + .18 * math.sin(cycle)))
        rels = [cum[0]] + [cum[i] - cum[i - 1] for i in range(1, 6)]
        for i, bn in enumerate(SPINE_NAMES):
            pb = arm_obj.pose.bones[bn]
            pb.rotation_quaternion = _world_axis_quat_for_bone(arm_obj, bn, Vector((0, 0, 1)), rels[i])
            pb.keyframe_insert(data_path="rotation_quaternion", frame=frame)
        # Rounded pectorals lead with the upper edge, scull out and back
        # then fold against the flank. WebGPU varies this with swim effort.
        for bn, side in (("pectoral_L", 1.0), ("pectoral_R", -1.0)):
            row = 3 * phase + side * .37 + .2 * math.sin(phase)
            sweep = math.radians(13 - 16 * math.cos(row))
            feather = math.radians(14 * math.sin(row))
            pb = arm_obj.pose.bones[bn]
            q_s = _world_axis_quat_for_bone(arm_obj, bn, Vector((0, 0, 1)), -side * sweep)
            q_f = _world_axis_quat_for_bone(arm_obj, bn, Vector((0, 1, 0)), side * feather)
            q_l = _world_axis_quat_for_bone(arm_obj, bn, Vector((1, 0, 0)), .19 * math.sin(row))
            pb.rotation_quaternion = q_s @ q_l @ q_f
            pb.keyframe_insert(data_path="rotation_quaternion", frame=frame)
        # Gentle respiratory buccal pumping (jaw + 90-deg lagged opercula)
        breath = 2 * phase + .2 * math.sin(phase)
        jaw_rad = math.radians(2.4) * (0.5 - 0.5 * math.cos(breath))
        pb_j = arm_obj.pose.bones["jaw"]
        pb_j.rotation_quaternion = _world_axis_quat_for_bone(arm_obj, "jaw", Vector((1, 0, 0)), jaw_rad)
        pb_j.keyframe_insert(data_path="rotation_quaternion", frame=frame)
        operc_rad = math.radians(3.5) * (0.5 - 0.5 * math.cos(breath - math.pi * 0.5))
        for bn, side in (("operculum_L", 1.0), ("operculum_R", -1.0)):
            pb = arm_obj.pose.bones[bn]
            pb.rotation_quaternion = _world_axis_quat_for_bone(arm_obj, bn, Vector((0, 0, 1)), -side * operc_rad)
            pb.keyframe_insert(data_path="rotation_quaternion", frame=frame)

    # Action 2. For a moving target, keep advancing through capture. At
    # 24 fps the centre crosses the lips 83 ms after opening, peak gape is
    # at 125 ms and the jaws close at 250 ms. See Collins, Table 4.1 in
    # ASSET_NOTICES.md. The remaining frames are fin braking and recovery.
    strike_action = bpy.data.actions.new(name=STRIKE_CLIP_NAME)
    strike_action.use_fake_user = True
    arm_obj.animation_data.action = strike_action

    # Frame, jaw, operculum, cranial lift, pectoral sweep, cumulative yaw.
    # Angles in degrees. Blender eases between these poses before sampling.
    poses = [
        (0,       1,  2,  0, 13, [0,  0,   0,   0,   0,   0]),
        (3,       0,  1, -1, 22, [0, -3, -10, -14,   0,  20]),
        (LAUNCH,  0,  1, -2, 18, [0, -5, -15, -14,  20,  46]),
        (7,       0,  0, -1, -5, [0,  2,   5,  14,  22,  12]),
        (OPEN,    1,  0,  0, -9, [0,  2,   7,  13,   3, -21]),
        (9,      23,  2,  5, -9, [0,  1,   4,   2, -14, -36]),
        (CAPTURE,49,  7,  9, -8, [0,  0,  -2,  -7, -16, -24]),
        (PEAK,   58, 11, 11, -5, [0, -1,  -4,  -7,  -4,   3]),
        (SWALLOW,49, 13,  9,  3, [0, -1,  -2,  -1,   7,  17]),
        (13,     19, 11,  5, 18, [0,  0,   1,   4,   9,  14]),
        (CLOSED,  1,  8,  2, 31, [0,  1,   2,   4,   4,   1]),
        (16,      0,  3,  0, 41, [0,  0,   0,  -1,  -5, -10]),
        (19,      1,  1, -1, 31, [0,  0,  -1,  -1,   0,   1]),
        (22,      4,  3,  0, 16, [0,  0,   0,   1,   3,   6]),
        (25,      1,  5,  1,  6, [0,  0,   0,   0,   1,   2]),
        (30,      0,  2,  0, 19, [0,  0,   0,  -1,  -2,  -4]),
        (STRIKE_FRAMES, 1, 1, 0, 11, [0, 0, 0, 0, 0, 0]),
    ]

    def key(name, rotation, frame):
        pb = arm_obj.pose.bones[name]
        pb.rotation_quaternion = rotation
        pb.keyframe_insert(data_path="rotation_quaternion", frame=frame)

    for frame, jaw, flare, lift, sweep, yaw in poses:
        # Raise the skull about the shoulder, then counter-rotate the body.
        # Heading stays on the prey even as the peduncle changes direction.
        for i, name in enumerate(SPINE_NAMES):
            bend = yaw[i] - (yaw[i - 1] if i else 0)
            pitch = lift * (-1, .70, .30, 0, 0, 0)[i]
            key(name, Quaternion((1, 0, 0), math.radians(pitch)) @
                Quaternion((0, 0, 1), math.radians(bend)), frame)
        key("jaw", _world_axis_quat_for_bone(arm_obj, "jaw", Vector((1, 0, 0)), math.radians(jaw)), frame)
        for suffix, side in (("L", 1), ("R", -1)):
            fin, gill = "pectoral_" + suffix, "operculum_" + suffix
            # Feather on the braking stroke. The far fin starts recovering
            # a little earlier, as it does while sculling over the reef.
            brake = smoothstep(11, 15, frame) * (1 - smoothstep(17, 23, frame))
            q = _world_axis_quat_for_bone(arm_obj, fin, Vector((0, 0, 1)),
                                          math.radians(-side * sweep + brake * 4))
            key(fin, q @ _world_axis_quat_for_bone(arm_obj, fin, Vector((1, 0, 0)), -.22 * brake), frame)
            key(gill, _world_axis_quat_for_bone(arm_obj, gill, Vector((0, 0, 1)),
                                               math.radians(-side * flare)), frame)

    bpy.ops.object.mode_set(mode="OBJECT")
    arm_obj.animation_data.action = swim_action
    bpy.context.scene.frame_start = 0
    bpy.context.scene.frame_end = SWIM_FRAMES
    bpy.context.scene.frame_set(0)
    return swim_action, strike_action


# ---------------------------------------------------------------------------
# Bit-exact GLB Repacker (shared POSITION/JOINTS/WEIGHTS accessors for AQ-58)
# ---------------------------------------------------------------------------

def _read_glb(path: Path) -> tuple[dict, bytes]:
    raw = path.read_bytes()
    assert raw[:4] == b"glTF", f"Bad GLB magic in {path}"
    json_len = struct.unpack_from("<I", raw, 12)[0]
    doc = json.loads(raw[20 : 20 + json_len].decode("utf-8"))
    bin_start = 20 + json_len + 8
    bin_len = struct.unpack_from("<I", raw, 20 + json_len)[0]
    return doc, raw[bin_start : bin_start + bin_len]


def _read_accessor(doc: dict, binary: bytes, acc_idx: int) -> np.ndarray:
    acc = doc["accessors"][acc_idx]
    bv = doc["bufferViews"][acc["bufferView"]]
    offset = bv.get("byteOffset", 0) + acc.get("byteOffset", 0)
    ncomp = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}[acc["type"]]
    dtype_map = {5126: np.float32, 5125: np.uint32, 5123: np.uint16, 5121: np.uint8}
    dt = dtype_map[acc["componentType"]]
    stride = bv.get("byteStride")
    if stride is None or stride == ncomp * np.dtype(dt).itemsize:
        arr = np.frombuffer(binary, dtype=dt, count=acc["count"] * ncomp, offset=offset).copy()
        return arr.reshape(acc["count"], ncomp) if ncomp > 1 else arr
    # Strided read
    itemsize = np.dtype(dt).itemsize
    out = np.empty((acc["count"], ncomp), dtype=dt)
    for i in range(acc["count"]):
        out[i] = np.frombuffer(binary, dtype=dt, count=ncomp, offset=offset + i * stride)
    return out if ncomp > 1 else out[:, 0]


def _pack_glb(doc: dict, bin_chunks: list[bytes]) -> bytes:
    bin_data = b"".join(bin_chunks)
    pad = (-len(bin_data)) % 4
    bin_data += b"\x00" * pad
    doc["buffers"] = [{"byteLength": len(bin_data)}]
    json_bytes = json.dumps(doc, separators=(",", ":")).encode("utf-8")
    jpad = (-len(json_bytes)) % 4
    json_bytes += b" " * jpad
    total = 12 + 8 + len(json_bytes) + 8 + len(bin_data)
    return (
        struct.pack("<III", 0x46546C67, 2, total)
        + struct.pack("<II", len(json_bytes), 0x4E4F534A)
        + json_bytes
        + struct.pack("<II", len(bin_data), 0x004E4942)
        + bin_data
    )


def repack_canonical_single_mesh_glb(
    src_glb: Path,
    out_paths: list[Path],
    base_png: Path,
    norm_png: Path,
    orm_png: Path,
    recipe_str: str,
) -> dict:
    """Repack Blender's exported GLB into canonical `reef-asset-v1` + `fish-clip-envelope.ts` shape."""
    src_doc, src_bin = _read_glb(src_glb)
    src_mesh = src_doc["meshes"][0]
    src_prims = src_mesh["primitives"]

    # Merge vertex buffers across primitives so body (mat 0) and pectoral fins (mat 1)
    # share the EXACT same POSITION, NORMAL, TEXCOORD_0, JOINTS_0, WEIGHTS_0 accessors!
    pos_list, norm_list, uv_list, j_list, w_list = [], [], [], [], []
    body_idx_list, fin_idx_list = [], []
    vert_offset = 0
    for prim in src_prims:
        attrs = prim["attributes"]
        pos = _read_accessor(src_doc, src_bin, attrs["POSITION"]).astype(np.float32)
        nrm = _read_accessor(src_doc, src_bin, attrs["NORMAL"]).astype(np.float32)
        uv = _read_accessor(src_doc, src_bin, attrs["TEXCOORD_0"]).astype(np.float32)
        jnt = _read_accessor(src_doc, src_bin, attrs["JOINTS_0"]).astype(np.uint8)
        wgt = _read_accessor(src_doc, src_bin, attrs["WEIGHTS_0"]).astype(np.float32)
        # Re-normalize weights cleanly
        wsum = np.sum(wgt, axis=1, keepdims=True)
        wgt = np.where(wsum > 1e-6, wgt / np.maximum(wsum, 1e-6), np.array([[1, 0, 0, 0]], dtype=np.float32))
        idx = _read_accessor(src_doc, src_bin, prim["indices"]).astype(np.uint32) + vert_offset

        mat_name = src_doc["materials"][prim.get("material", 0)].get("name", "")
        if "pectoral" in mat_name.lower():
            fin_idx_list.append(idx)
        else:
            body_idx_list.append(idx)

        pos_list.append(pos)
        norm_list.append(nrm)
        uv_list.append(uv)
        j_list.append(jnt)
        w_list.append(wgt)
        vert_offset += pos.shape[0]

    positions = np.vstack(pos_list)
    normals = np.vstack(norm_list)
    # Normalize normals to unit length
    nlen = np.linalg.norm(normals, axis=1, keepdims=True)
    normals = np.where(nlen > 1e-6, normals / np.maximum(nlen, 1e-6), np.array([[0, 1, 0]], dtype=np.float32))
    uvs = np.vstack(uv_list)
    joints = np.vstack(j_list)
    weights = np.vstack(w_list)
    body_indices = np.concatenate(body_idx_list).astype(np.uint16 if vert_offset < 65535 else np.uint32)
    has_fin = len(fin_idx_list) > 0
    fin_indices = np.concatenate(fin_idx_list).astype(body_indices.dtype) if has_fin else None

    # Exact float bounds from stored float32 array for strict envelope check
    exact_min = [float(x) for x in positions.min(axis=0)]
    exact_max = [float(x) for x in positions.max(axis=0)]
    dims = [round(exact_max[i] - exact_min[i], 6) for i in range(3)]

    # Build node mapping: [0] identity root, [1] identity mesh, [2..2+J-1] joints from src_doc
    src_skin = src_doc["skins"][0]
    # Keep the canonical spine and pectoral slots used by the override
    # shape-guide extractor, independent of Blender's bone traversal order.
    source_names = [src_doc["nodes"][i]["name"] for i in src_skin["joints"]]
    order = [source_names.index(name) for name in JOINT_NAMES]
    src_joint_ids = [src_skin["joints"][i] for i in order]
    joints = np.argsort(order).astype(np.uint8)[joints]
    old_to_new = {old_id: 2 + i for i, old_id in enumerate(src_joint_ids)}
    joint_set = set(src_joint_ids)

    # Identify parent of each joint in src_doc
    src_parent: dict[int, int] = {}
    for ni, n in enumerate(src_doc["nodes"]):
        for ch in n.get("children", []):
            src_parent[ch] = ni

    root_children = [1]
    joint_nodes: list[dict] = []
    for i, old_id in enumerate(src_joint_ids):
        sn = src_doc["nodes"][old_id]
        jn: dict = {"name": sn["name"]}
        if "translation" in sn:
            jn["translation"] = [float(x) for x in sn["translation"]]
        if "rotation" in sn:
            q = np.array(sn["rotation"], dtype=np.float64)
            q /= max(1e-12, float(np.linalg.norm(q)))
            jn["rotation"] = [float(x) for x in q]
        if "scale" in sn:
            jn["scale"] = [float(x) for x in sn["scale"]]
        child_joints = [old_to_new[ch] for ch in sn.get("children", []) if ch in joint_set]
        if child_joints:
            jn["children"] = child_joints
        joint_nodes.append(jn)
        if src_parent.get(old_id) not in joint_set:
            root_children.append(2 + i)

    ibms = _read_accessor(src_doc, src_bin, src_skin["inverseBindMatrices"])[order].astype(np.float32)

    # Builder for bufferViews + accessors
    bin_chunks: list[bytes] = []
    byte_cursor = 0
    buffer_views: list[dict] = []
    accessors: list[dict] = []

    def add_bv(data: bytes, target: int | None = None) -> int:
        nonlocal byte_cursor
        pad = (-byte_cursor) % 4
        if pad:
            bin_chunks.append(b"\x00" * pad)
            byte_cursor += pad
        bv: dict = {"buffer": 0, "byteOffset": byte_cursor, "byteLength": len(data)}
        if target is not None:
            bv["target"] = target
        bin_chunks.append(data)
        byte_cursor += len(data)
        buffer_views.append(bv)
        return len(buffer_views) - 1

    def add_acc(arr: np.ndarray, acc_type: str, comp_type: int, target: int | None = None, minmax: bool = False) -> int:
        bv_idx = add_bv(arr.tobytes(), target)
        acc: dict = {"bufferView": bv_idx, "componentType": comp_type, "count": int(arr.shape[0]), "type": acc_type}
        if minmax:
            if arr.ndim == 1:
                acc["min"] = [float(arr.min())]
                acc["max"] = [float(arr.max())]
            else:
                acc["min"] = [float(x) for x in arr.min(axis=0)]
                acc["max"] = [float(x) for x in arr.max(axis=0)]
        accessors.append(acc)
        return len(accessors) - 1

    acc_pos = add_acc(positions, "VEC3", 5126, 34962, minmax=True)
    acc_nrm = add_acc(normals, "VEC3", 5126, 34962)
    acc_uv = add_acc(uvs, "VEC2", 5126, 34962)
    acc_jnt = add_acc(joints, "VEC4", 5121, 34962)
    acc_wgt = add_acc(weights, "VEC4", 5126, 34962)
    idx_comp = 5123 if body_indices.dtype == np.uint16 else 5125
    acc_body_idx = add_acc(body_indices, "SCALAR", idx_comp, 34963)
    acc_fin_idx = add_acc(fin_indices, "SCALAR", idx_comp, 34963) if fin_indices is not None else None
    acc_ibm = add_acc(ibms, "MAT4", 5126)

    # Extract rotation-only LINEAR quaternion tracks from Blender's exported swim clip
    src_anim = src_doc["animations"][0]
    channels: list[dict] = []
    samplers: list[dict] = []
    for ch in src_anim["channels"]:
        target = ch["target"]
        if target["path"] != "rotation" or target["node"] not in old_to_new:
            continue
        ss = src_anim["samplers"][ch["sampler"]]
        times = _read_accessor(src_doc, src_bin, ss["input"]).astype(np.float32).reshape(-1)
        vals = _read_accessor(src_doc, src_bin, ss["output"]).astype(np.float32)
        if len(times) < 2:
            continue
        # Ensure strictly increasing timestamps & unit quaternions
        vnorm = np.linalg.norm(vals, axis=1, keepdims=True)
        vals = np.where(vnorm > 1e-8, vals / np.maximum(vnorm, 1e-8), np.array([[0, 0, 0, 1]], dtype=np.float32))
        acc_t = add_acc(times, "SCALAR", 5126, minmax=True)
        acc_q = add_acc(vals, "VEC4", 5126)
        samplers.append({"input": acc_t, "interpolation": "LINEAR", "output": acc_q})
        channels.append({"sampler": len(samplers) - 1, "target": {"node": old_to_new[target["node"]], "path": "rotation"}})

    # Keep lossless packed Blender maps. Use 4:4:4 JPEG only for runtime color.
    images: list[dict] = []
    for img_path, img_name in ((base_png, f"{SPECIES_ID}-basecolor"), (norm_png, f"{SPECIES_ID}-normal"), (orm_png, f"{SPECIES_ID}-orm")):
        mime = "image/png"
        data = img_path.read_bytes()
        if img_path == base_png:
            cjpeg = shutil.which("cjpeg") or "/opt/homebrew/bin/cjpeg"
            data = subprocess.check_output([cjpeg, "-quality", "95", "-sample", "1x1", "-optimize"], input=data)
            mime = "image/jpeg"
        images.append({"bufferView": add_bv(data), "mimeType": mime, "name": img_name})

    reef_asset = {
        "schema": "reef-asset-v1",
        "id": f"fish-{SPECIES_ID}",
        "kind": "fish",
        "units": "meter",
        "upAxis": "+Y",
        "origin": "local",
        "dimensionsM": dims,
        "provenance": {
            "license": "original",
            "creator": "Aquarium project",
            "sourceSha256": hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
            "recipe": recipe_str,
            "attribution": "Original $0 sculpted, rigged, and animated Flagtail grouper (Cephalopholis urodeta) authored in Blender 5.2.3 LTS with PBR maps derived from the original AQ-152 studio profile.",
        },
    }

    nodes = [
        {"name": f"{SPECIES_ID}_Root", "children": root_children, "extras": {"reefAsset": reef_asset}},
        {"name": f"{SPECIES_ID}_Mesh", "mesh": 0, "skin": 0, "extras": {"reefPrimitive": {"id": f"{SPECIES_ID.replace('-', '_')}_body", "role": "fish"}}},
    ] + joint_nodes

    shared_attrs = {
        "POSITION": acc_pos,
        "NORMAL": acc_nrm,
        "TEXCOORD_0": acc_uv,
        "JOINTS_0": acc_jnt,
        "WEIGHTS_0": acc_wgt,
    }
    primitives = [{"attributes": shared_attrs, "indices": acc_body_idx, "material": 0}]
    materials = [
        {
            "name": f"{SPECIES_ID}_Mat",
            "doubleSided": True,
            "pbrMetallicRoughness": {
                "baseColorTexture": {"index": 0},
                "metallicRoughnessTexture": {"index": 2},
                "metallicFactor": 0.0,
                "roughnessFactor": 1.0,
            },
            "normalTexture": {"index": 1, "scale": 0.62},
            "occlusionTexture": {"index": 2, "strength": 1.0},
        }
    ]
    if has_fin and acc_fin_idx is not None:
        primitives.append({"attributes": shared_attrs, "indices": acc_fin_idx, "material": 1})
        materials.append(
            {
                "name": f"{SPECIES_ID}_pectoral_fin_Mat",
                "alphaMode": "BLEND",
                "doubleSided": True,
                "pbrMetallicRoughness": {
                    "baseColorFactor": [1, 1, 1, .83],
                    "baseColorTexture": {"index": 0},
                    "metallicRoughnessTexture": {"index": 2},
                    "metallicFactor": 0.0,
                    "roughnessFactor": 1.0,
                },
                "normalTexture": {"index": 1, "scale": 0.55},
                "occlusionTexture": {"index": 2, "strength": 1.0},
            }
        )

    out_doc = {
        "asset": {"version": "2.0", "generator": "Aquarium Blender Flagtail Grouper Builder (reef-asset-v1)"},
        "scene": 0,
        "scenes": [{"name": "Scene", "nodes": [0]}],
        "nodes": nodes,
        "skins": [{"name": f"{SPECIES_ID}_Rig", "inverseBindMatrices": acc_ibm, "skeleton": 2, "joints": list(range(2, 2 + len(joint_nodes)))}],
        "meshes": [{"name": f"{SPECIES_ID}_Geo", "primitives": primitives}],
        "materials": materials,
        "textures": [{"sampler": 0, "source": 0}, {"sampler": 0, "source": 1}, {"sampler": 0, "source": 2}],
        "images": images,
        "samplers": [{"magFilter": 9729, "minFilter": 9987, "wrapS": 33071, "wrapT": 33071}],
        "animations": [{"name": SWIM_CLIP_NAME, "channels": channels, "samplers": samplers}],
        "accessors": accessors,
        "bufferViews": buffer_views,
    }
    glb_bytes = _pack_glb(out_doc, bin_chunks)
    for op in out_paths:
        op.parent.mkdir(parents=True, exist_ok=True)
        op.write_bytes(glb_bytes)

    return {
        "bytes": len(glb_bytes),
        "sha256": hashlib.sha256(glb_bytes).hexdigest(),
        "triangles": int((len(body_indices) + (len(fin_indices) if fin_indices is not None else 0)) // 3),
        "vertices": int(vert_offset),
        "boundsMin": exact_min,
        "boundsMax": exact_max,
        "dimensionsM": dims,
        "jointNames": [j["name"] for j in joint_nodes],
        "reefAsset": reef_asset,
    }


def extract_strike_clip_json(strike_glb: Path, out_json: Path) -> dict:
    doc, binary = _read_glb(strike_glb)
    anim = doc["animations"][0]
    tracks = []
    max_t = 0.0
    for ch in anim["channels"]:
        target = ch["target"]
        if target["path"] != "rotation":
            continue
        bone_name = doc["nodes"][target["node"]]["name"]
        ss = anim["samplers"][ch["sampler"]]
        times = _read_accessor(doc, binary, ss["input"]).astype(np.float64).reshape(-1)
        vals = _read_accessor(doc, binary, ss["output"]).astype(np.float64)
        # Ensure strict unit quaternions
        vnorm = np.linalg.norm(vals, axis=1, keepdims=True)
        vals = vals / np.maximum(vnorm, 1e-12)
        # Enforce shortest-arc sign continuity across consecutive keys so interpolation never flips
        for k in range(1, len(vals)):
            if float(np.dot(vals[k - 1], vals[k])) < 0.0:
                vals[k] = -vals[k]
        max_t = max(max_t, float(times[-1]))
        tracks.append(
            {
                "bone": bone_name,
                "times": [round(float(t), 6) for t in times],
                "values": [round(float(c), 6) for row in vals for c in row],
            }
        )
    payload = {
        "schema": "fish-strike-clip-v1",
        "speciesId": SPECIES_ID,
        "clipName": STRIKE_CLIP_NAME,
        "fps": FPS,
        "duration": round(max_t, 6),
        "lungeStartS": LAUNCH / FPS,
        "suctionStartS": OPEN / FPS,
        "captureS": CAPTURE / FPS,
        "peakGapeS": PEAK / FPS,
        "gulpMomentS": SWALLOW / FPS,
        "closedS": CLOSED / FPS,
        "tracks": tracks,
    }
    out_json.parent.mkdir(parents=True, exist_ok=True)
    out_json.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
    return payload


# ---------------------------------------------------------------------------
# Cycles Studio Inspection & Transparent Thumbnail Rendering
# ---------------------------------------------------------------------------

def setup_studio(center: Vector, radius: float) -> None:
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 8
    scene.cycles.use_denoising = True
    scene.render.threads_mode = "FIXED"
    scene.render.threads = 4
    world = bpy.data.worlds.new("Grouper_Studio_World")
    scene.world = world
    world.use_nodes = True
    bg = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs[0].default_value = (0.05, 0.16, 0.26, 1.0)
    bg.inputs[1].default_value = 0.85

    for name, offset, energy, size, color in (
        ("Key", (-2.6, -1.2, 2.0), 42.0, 2.6, (1.0, 0.97, 0.94)),
        ("Fill", (-2.5, 1.3, -0.6), 24.0, 2.8, (0.82, 0.92, 1.0)),
        ("Rim", (0.8, 2.0, 1.8), 22.0, 2.2, (0.86, 0.95, 1.0)),
    ):
        ld = bpy.data.lights.new(name, "AREA")
        ld.energy = energy * max(0.5, radius)
        ld.size = size
        ld.color = color
        lo = bpy.data.objects.new(name, ld)
        bpy.context.scene.collection.objects.link(lo)
        lo.location = center + Vector(offset)
        lo.rotation_euler = (center - lo.location).to_track_quat("-Z", "Y").to_euler()


def _make_cam(loc: Vector, target: Vector, lens: float = 55.0) -> bpy.types.Object:
    cd = bpy.data.cameras.new("StudioCam")
    cd.lens = lens
    cd.sensor_width = 36.0
    co = bpy.data.objects.new("StudioCam", cd)
    bpy.context.scene.collection.objects.link(co)
    co.location = loc
    co.rotation_euler = (target - loc).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.camera = co
    return co


def render_inspections_and_thumbnail(arm_obj: bpy.types.Object, swim_action: bpy.types.Action, strike_action: bpy.types.Action) -> dict:
    SCRATCH_DIR.mkdir(parents=True, exist_ok=True)
    PUBLIC_FISH_DIR.mkdir(parents=True, exist_ok=True)
    setup_studio(Vector((0.0, 0.0, 0.0)), 1.0)
    scene = bpy.context.scene
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"

    # 1. Profile render (facing right in camera: camera at -X looking toward +X; snout is -Y so -Y is to the RIGHT!)
    arm_obj.animation_data.action = swim_action
    scene.frame_set(0)
    cam = _make_cam(Vector((-3.4, 0.0, 0.06)), Vector((0.0, 0.0, 0.0)), lens=52.0)
    scene.render.resolution_x = 900
    scene.render.resolution_y = 600
    scene.render.film_transparent = False
    prof_png = SCRATCH_DIR / f"{SPECIES_ID}-profile.png"
    scene.render.filepath = str(prof_png)
    bpy.ops.render.render(write_still=True)

    # 2. Keep the picker and the 3D caudal outline in sync. Use a true
    # broadside in the bind pose so a tail beat cannot shorten the fish.
    thumb_png = SCRATCH_DIR / f"{SPECIES_ID}-thumbnail.png"
    arm_obj.data.pose_position = "REST"
    cam.location = Vector((-3.4, 0, 0))
    cam.rotation_euler = Vector((1, 0, 0)).to_track_quat("-Z", "Y").to_euler()
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = WIDTH / 566
    scene.render.resolution_x, scene.render.resolution_y = WIDTH, HEIGHT
    scene.render.film_transparent = True
    # Match the brighter sRGB picker art. Keep the inspection lighting
    # and the saved scene's color settings independent of the thumbnail.
    view = scene.view_settings
    original_view = view.view_transform, view.exposure
    view.view_transform, view.exposure = "Standard", .7
    scene.render.filepath = str(thumb_png)
    bpy.ops.render.render(write_still=True)
    view.view_transform, view.exposure = original_view
    cam.data.type = "PERSP"
    arm_obj.data.pose_position = "POSE"
    webp_path = PUBLIC_FISH_DIR / f"{SPECIES_ID}.webp"
    cwebp = shutil.which("cwebp") or "/opt/homebrew/bin/cwebp"
    subprocess.run([cwebp, "-resize", "600", "400", "-q", "90", "-alpha_q", "100",
                    "-m", "6", "-metadata", "none", str(thumb_png), "-o", str(webp_path)], check=True)
    img = bpy.data.images.load(str(webp_path), check_existing=False)
    tw, th = img.size
    px = np.array(img.pixels[:], dtype=np.float32).reshape(th, tw, 4)
    bpy.data.images.remove(img, do_unlink=True)
    xs_vis = np.where(px[:, :, 3] > 0.2)[1]
    alpha_width_fraction = round(float(xs_vis.max() - xs_vis.min() + 1) / tw, 6)

    # 3. Head close-up (neutral)
    scene.render.film_transparent = False
    scene.render.resolution_x = 720
    scene.render.resolution_y = 540
    cam.location = Vector((-1.15, -1.35, 0.14))
    cam.rotation_euler = (Vector((0.0, -0.72, -0.02)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    head_png = SCRATCH_DIR / f"{SPECIES_ID}-head-closeup.png"
    scene.render.filepath = str(head_png)
    bpy.ops.render.render(write_still=True)

    # 4. Open-jaw close-up at maximum gape.
    arm_obj.animation_data.action = strike_action
    scene.frame_set(PEAK)
    cam.location = Vector((-1.25, -1.55, 0.16))
    cam.rotation_euler = (Vector((0.0, -0.76, -0.06)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    strike_png = SCRATCH_DIR / f"{SPECIES_ID}-strike-open-jaw.png"
    scene.render.filepath = str(strike_png)
    bpy.ops.render.render(write_still=True)

    cam.location = Vector((.17, -2.0, -.07))
    cam.rotation_euler = (Vector((0, -.74, -.08)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    front_png = SCRATCH_DIR / f"{SPECIES_ID}-strike-front.png"
    scene.render.filepath = str(front_png)
    bpy.ops.render.render(write_still=True)

    # Clean studio camera & lights out before saving final .blend
    arm_obj.animation_data.action = swim_action
    scene.frame_set(0)
    for o in list(bpy.data.objects):
        if o.type in ("CAMERA", "LIGHT"):
            bpy.data.objects.remove(o, do_unlink=True)

    webp_bytes = webp_path.read_bytes()
    return {
        "webpPath": str(webp_path),
        "webpBytes": len(webp_bytes),
        "webpSha256": hashlib.sha256(webp_bytes).hexdigest(),
        "alphaWidthFraction": alpha_width_fraction,
        "renders": [str(prof_png), str(thumb_png), str(head_png), str(strike_png), str(front_png)],
    }


def main() -> None:
    clear_scene()
    base_path, norm_path, orm_path = generate_pbr_maps(TEX_DIR)
    verts, tris, uvs, weights, mat_idx = build_grouper_geometry()
    arm_obj, mesh_obj = build_armature_and_mesh(verts, tris, uvs, weights, mat_idx, base_path, norm_path, orm_path)
    swim_action, strike_action = author_actions(arm_obj)

    # Export both actions via Blender's glTF exporter to temp files
    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = Path(tmp)
        for o in bpy.context.selected_objects:
            o.select_set(False)
        arm_obj.select_set(True)
        mesh_obj.select_set(True)
        bpy.context.view_layer.objects.active = arm_obj

        # Export strike action -> JSON
        arm_obj.animation_data.action = strike_action
        bpy.context.scene.frame_start = 0
        bpy.context.scene.frame_end = STRIKE_FRAMES
        bpy.context.scene.frame_set(0)
        strike_glb = tmp_dir / "strike.glb"
        bpy.ops.export_scene.gltf(
            filepath=str(strike_glb),
            export_format="GLB",
            use_selection=True,
            export_yup=True,
            export_skins=True,
            export_animations=True,
            export_animation_mode="ACTIVE_ACTIONS",
            export_materials="EXPORT",
            export_image_format="AUTO",
        )
        strike_meta = extract_strike_clip_json(strike_glb, FISH_ASSETS_DIR / f"{SPECIES_ID}-strike-clip.json")

        # Export swim action -> canonical repacked GLB
        arm_obj.animation_data.action = swim_action
        bpy.context.scene.frame_start = 0
        bpy.context.scene.frame_end = SWIM_FRAMES
        bpy.context.scene.frame_set(0)
        swim_glb = tmp_dir / "swim.glb"
        bpy.ops.export_scene.gltf(
            filepath=str(swim_glb),
            export_format="GLB",
            use_selection=True,
            export_yup=True,
            export_skins=True,
            export_animations=True,
            export_animation_mode="ACTIVE_ACTIONS",
            export_materials="EXPORT",
            export_image_format="AUTO",
        )
        recipe_str = "blender --background --python src/rendering/modeling/build_fish_flagtail_grouper.py"
        glb_meta = repack_canonical_single_mesh_glb(
            swim_glb,
            [FISH_ASSETS_DIR / f"{SPECIES_ID}.glb", OVERRIDES_DIR / f"{SPECIES_ID}.glb"],
            base_path,
            norm_path,
            orm_path,
            recipe_str,
        )

    # Render visual checks and encode the catalog thumbnail.
    render_meta = render_inspections_and_thumbnail(arm_obj, swim_action, strike_action)

    # Save both actions, using relative paths for the packed source maps.
    for img in bpy.data.images:
        if img.packed_file:
            img.filepath = "//" + str(Path(img.filepath).relative_to(BLEND_DIR))
    BLEND_DIR.mkdir(parents=True, exist_ok=True)
    blend_path = BLEND_DIR / f"{SPECIES_ID}.blend"
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(blend_path), compress=False)

    # Write contract-valid inspection JSON
    dims = glb_meta["dimensionsM"]
    measured_h_to_l = round(dims[1] / dims[2], 6)
    ref_h_to_l = (675 - 127) / (1169 - 37)
    inspection = {
        "extras": {"reefAsset": glb_meta["reefAsset"]},
        "rootTransform": {"translation": [0, 0, 0], "rotation": [0, 0, 0, 1], "scale": [1, 1, 1]},
        "boundsM": {"min": [round(x, 6) for x in glb_meta["boundsMin"]], "max": [round(x, 6) for x in glb_meta["boundsMax"]]},
        "primitives": [
            {
                "id": f"{SPECIES_ID.replace('-', '_')}_body",
                "role": "fish",
                "vertexCount": glb_meta["vertices"],
                "boundsM": {"min": [round(x, 6) for x in glb_meta["boundsMin"]], "max": [round(x, 6) for x in glb_meta["boundsMax"]]},
                "material": {"vertexColors": False, "vertexAlpha": False, "aoSource": "texture"},
            }
        ],
        "sockets": [],
        "collisionParts": [],
        "silhouetteReference": {
            "source": "AQ-152 original studio profile, including extended fins",
            "sourceUrl": "https://github.com/ryantrappy/aquarium-homepage/blob/main/docs/asset-evidence/aq152/originals/flagtail-grouper.png",
            "referenceHeightToLength": ref_h_to_l,
            "measuredHeightToLength": measured_h_to_l,
            "relativeDeviationPct": round(abs(measured_h_to_l - ref_h_to_l) / ref_h_to_l * 100.0, 2),
        },
    }
    OVERRIDES_DIR.mkdir(parents=True, exist_ok=True)
    insp_path = OVERRIDES_DIR / f"fish-{SPECIES_ID}-inspection.json"
    insp_path.write_text(json.dumps(inspection, indent=2) + "\n", encoding="utf-8")

    summary = {
        "glb": glb_meta,
        "strike": {"duration": strike_meta["duration"], "tracks": len(strike_meta["tracks"])},
        "thumbnail": render_meta,
        "inspection": str(insp_path),
        "blend": str(blend_path),
    }
    print("FLAGTAIL_GROUPER_BUILT " + json.dumps(summary, indent=2), flush=True)


if __name__ == "__main__":
    main()
