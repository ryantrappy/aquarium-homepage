"""Original $0 Blender 5.2.3 LTS Builder: Desjardins' Sailfin Tang (`desjardins-sailfin-tang`).

Species: Zebrasoma desjardinii (Indian Ocean / Red Sea sailfin tang).
FishBase max: 40 cm (15.7 in) TL. Project render target: 9.0 in.

Replaces the ineligible CC BY-NC 4.0 Sketchfab testing copy with a 100% original
photorealistic sculpted 3D model following the AQ-152 / AQ-168 pipeline:
- Tall, laterally compressed surgeonfish disc body with protruding pointed snout
  and sculpted terminal lips weighted to `jaw`
- Sculpted curved opercular gill covers weighted to `operculum_L` / `operculum_R`
- Recessed orbital sockets with glossy convex eyes & amber-cream iris rings
- Raised dark caudal peduncle scalpel sheath on each flank
- Magnificent high-arched sail dorsal and deep sweeping anal fins with ribbed
  radial ray corrugation, tucked pelvic fins, and truncate blue-spotted caudal fin
- Paired translucent 3D rayed pectoral fins (Material Slot 1, alphaMode BLEND)
  with seamlessly reconstructed vertical bars and golden belly spots underneath
- 1024px BaseColor + scale-relief Normal + packed ORM from the original $0
  studio profile (`docs/asset-evidence/aq168/originals/desjardins-sailfin-tang.png`)
- 11-bone canonical armature: spine_0..5, pectoral_L/R, jaw, operculum_L/R
- Seamless looping `sailfin_tang_labriform_swim` Action (48 frames @ 24 fps = 2.0 s)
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
SPECIES_ID = "desjardins-sailfin-tang"
BLEND_DIR = REPO_ROOT / "src/rendering/assets/splat-fish/blend"
OVERRIDES_DIR = REPO_ROOT / "src/rendering/assets/splat-fish/overrides"
FISH_ASSETS_DIR = REPO_ROOT / "src/rendering/assets/fish"
TEX_DIR = BLEND_DIR / f"{SPECIES_ID}-textures"
PUBLIC_FISH_DIR = REPO_ROOT / "public/fish"
SCRATCH_DIR = Path("/Users/ryantrapp/.gemini/antigravity/brain/79583674-1c7c-4745-bb40-da246c49696a/scratch/aq168-debug")

SWIM_CLIP_NAME = "sailfin_tang_labriform_swim"
FPS = 24
SWIM_FRAMES = 48

SPINE_Y = [-0.52, -0.22, 0.08, 0.36, 0.62, 0.84]
SPINE_NAMES = [f"spine_{i}" for i in range(6)]
JOINT_NAMES = SPINE_NAMES + ["pectoral_L", "pectoral_R", "jaw", "operculum_L", "operculum_R"]

PROFILE = REPO_ROOT / "docs/asset-evidence/aq168/originals/desjardins-sailfin-tang.png"
WIDTH, HEIGHT = 1206, 804
# Mesh spans x = 71 (caudal trailing center) to x = 1133 (protruding snout tip) -> exact 2.000 swim-axis extent
CX = 602.0
HALF_LEN = 531.0
CY = 415.0

EYE_X, EYE_Y = 967.0, 371.0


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


def station(x: float) -> float:
    return (CX - x) / HALF_LEN


def elevation(y: float) -> float:
    return (CY - y) / HALF_LEN


JAW_PIVOT_BL = Vector((0.0, station(1062.0), elevation(512.0)))
OPERC_PIVOT_Y = station(908.0)
OPERC_PIVOT_Z = elevation(462.0)
OPERC_PIVOT_X = 0.132
PECT_ROOT_Y = station(846.0)
PECT_ROOT_Z = elevation(508.0)
PECT_ROOT_X = 0.156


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
    h, w, c = topdown_arr.shape
    want = 4 if alpha else 3
    assert c == want
    px = np.clip(np.round(topdown_arr * 255.0), 0, 255).astype(np.uint8)
    raw_rows = np.concatenate([np.zeros((h, 1), dtype=np.uint8), px.reshape(h, w * want)], axis=1)
    idat = zlib.compress(raw_rows.tobytes(), level=9)
    ihdr = struct.pack(">2I5B", w, h, 8, 6 if alpha else 2, 0, 0, 0)
    filepath.write_bytes(
        b"\x89PNG\r\n\x1a\n" + _png_chunk(b"IHDR", ihdr) + _png_chunk(b"IDAT", idat) + _png_chunk(b"IEND", b"")
    )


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


# Exact texture-space body contour on studio profile: (tex_x, tex_crown_y, tex_belly_y)
TEX_SECTIONS = np.array([
    (1130, 480, 506),
    (1118, 466, 526),
    (1096, 444, 536),
    (1068, 418, 546),
    (1036, 366, 560),
    (1002, 318, 588),
    (966,  278, 612),
    (926,  242, 636),
    (894,  220, 650),
    (850,  212, 662),
    (790,  212, 668),
    (720,  218, 670),
    (648,  232, 666),
    (576,  252, 652),
    (506,  276, 628),
    (442,  308, 594),
    (386,  344, 554),
    (342,  378, 518),
    (304,  398, 494),
    (272,  398, 496),
    (252,  384, 512),
])[::-1]

# Sculpted 3D geometric cross-sections: (geom_x, geom_crown_y, geom_belly_y, half_width)
# Sleek laterally compressed Zebrasoma disc body with narrow protruding snout.
SECTIONS = np.array([
    (1133, 482, 504, 0.002),
    (1120, 466, 524, 0.022),
    (1098, 444, 536, 0.044),
    (1068, 418, 546, 0.068),
    (1036, 366, 560, 0.092),
    (1002, 318, 588, 0.114),
    (966,  278, 612, 0.132),
    (926,  242, 636, 0.146),
    (894,  220, 650, 0.154),
    (850,  212, 662, 0.160),
    (790,  212, 668, 0.162),
    (720,  218, 670, 0.158),
    (648,  232, 666, 0.148),
    (576,  252, 652, 0.134),
    (506,  276, 628, 0.116),
    (442,  308, 594, 0.096),
    (386,  344, 554, 0.072),
    (342,  378, 518, 0.048),
    (304,  398, 494, 0.028),
    (272,  398, 496, 0.015),
    (252,  384, 512, 0.005),
])[::-1]


def _geom_to_tex_x(x_geom: float) -> float:
    return float(np.interp(x_geom, SECTIONS[:, 0], TEX_SECTIONS[:, 0]))


def _flank_radius_at(x: float, y: float) -> float:
    crown, belly, width = [float(np.interp(x, SECTIONS[:, 0], col)) for col in SECTIONS.T[1:]]
    t = clamp((y - crown) / max(1.0, belly - crown), 0.0, 1.0)
    angle = math.acos(clamp(1.0 - 2.0 * t, -0.99, 0.99))
    return width * (math.sin(angle) ** 0.88)


def load_alpha_mask() -> np.ndarray:
    source = bpy.data.images.load(str(PROFILE), check_existing=False)
    assert tuple(source.size) == (WIDTH, HEIGHT)
    source.colorspace_settings.name = "Non-Color"
    data = np.empty(WIDTH * HEIGHT * 4, dtype=np.float32)
    source.pixels.foreach_get(data)
    bpy.data.images.remove(source)
    return data.reshape(HEIGHT, WIDTH, 4)[::-1, :, 3]


def generate_pbr_maps(out_dir: Path) -> tuple[Path, Path, Path]:
    out_dir.mkdir(parents=True, exist_ok=True)
    source = bpy.data.images.load(str(PROFILE), check_existing=False)
    assert tuple(source.size) == (WIDTH, HEIGHT)
    source.colorspace_settings.name = "Non-Color"
    data = np.empty(WIDTH * HEIGHT * 4, dtype=np.float32)
    source.pixels.foreach_get(data)
    bpy.data.images.remove(source)
    rgba = data.reshape(HEIGHT, WIDTH, 4)[::-1]

    rgb = rgba[:, :, :3].copy()
    alpha_src = rgba[:, :, 3]
    y, x = np.mgrid[:HEIGHT, :WIDTH]

    # Erode 3px inside opaque silhouette before dilating outward so zero halo fringe bleeds onto fin edges
    filled = alpha_src > 0.98
    for _ in range(3):
        eroded = filled.copy()
        for axis, step in ((0, 1), (0, -1), (1, 1), (1, -1)):
            eroded &= np.roll(filled, step, axis)
        filled = eroded
    rgb[~filled] = (0.14, 0.13, 0.12)
    for _ in range(24):
        for axis, step in ((0, 1), (0, -1), (1, 1), (1, -1)):
            fringe = ~filled & np.roll(filled, step, axis)
            rgb[fringe] = np.roll(rgb, step, axis)[fringe]
            filled |= fringe

    # 1. Copy translucent golden-rayed pectoral paddle into top-left free UV island (y: 10..226, x: 10..202)
    # Source pectoral spans y in [348, 564], x in [692, 884] (216 x 192)
    pect_patch = rgb[348:564, 692:884].copy()
    # Keep pectoral island warm-golden/olive without white-bar bleed on its dorsal margin
    pect_luma = pect_patch @ np.array([0.30, 0.56, 0.14])
    pect_sat = np.max(pect_patch, axis=-1) - np.min(pect_patch, axis=-1)
    pale_bar_bleed = np_smoothstep(0.44, 0.66, pect_luma) * np_smoothstep(0.24, 0.10, pect_sat)
    pect_patch = pect_patch * (1.0 - 0.34 * pale_bar_bleed[:, :, None]) + np.array([0.34, 0.25, 0.13]) * (0.34 * pale_bar_bleed[:, :, None])
    rgb[10:226, 10:202] = pect_patch

    # 2. Seamlessly reconstruct the striped vertical flank & spotted golden belly underneath the pectoral fin!
    # Shifting left by 150 px lands cleanly on matching vertical golden/slate bars + golden belly spots.
    bar_src_x = np.clip(x - 150, 480, 702).astype(np.int32)
    bar_src_y = np.clip(y + np.round(0.05 * (x - 772.0)).astype(np.int32), 235, 650)
    reconstructed = rgb[bar_src_y, bar_src_x].copy()
    socket = np.exp(-((x - 846.0) / 26.0) ** 2 - ((y - 508.0) / 30.0) ** 2)
    reconstructed *= (1.0 - 0.14 * socket[:, :, None])

    # Generous diagonal mask covering the entire pectoral paddle on the flank cleanly up to the gill-edge bar
    dx_p = x - 854.0
    dy_p = y - 510.0
    along = -0.66 * dx_p - 0.75 * dy_p
    perp = 0.75 * dx_p - 0.66 * dy_p
    half_w = np.interp(along, [-22, 0, 38, 92, 148, 190, 214, 228], [0, 46, 68, 82, 76, 58, 32, 0])
    pect_mask = (
        np_smoothstep(-4.0, 14.0, half_w - np.abs(perp + 6.0))
        * np_smoothstep(-18.0, 8.0, along)
        * np_smoothstep(230.0, 200.0, along)
        * np_smoothstep(868.0, 844.0, x)
    )
    rgb = rgb + (reconstructed - rgb) * pect_mask[:, :, None]

    # Subtle reef-daylight golden-stripe richness boost matching live Red Sea Zebrasoma desjardinii
    warm_gold = np_smoothstep(0.06, 0.22, rgb[:, :, 0] - rgb[:, :, 2]) * np_smoothstep(0.14, 0.34, rgb[:, :, 0])
    rgb[:, :, 0] = np.clip(rgb[:, :, 0] * (1.0 + 0.11 * warm_gold), 0.0, 1.0)
    rgb[:, :, 1] = np.clip(rgb[:, :, 1] * (1.0 + 0.07 * warm_gold), 0.0, 1.0)
    rgb[:, :, 2] = np.clip(rgb[:, :, 2] * (1.0 - 0.06 * warm_gold), 0.0, 1.0)

    # 3. Mouth lining in top-right free island (y: 20..90, x: 980..1120)
    depth = np.linspace(0, 1, 140)
    rgb[20:90, 980:1120] = np.array([0.07, 0.06, 0.07]) + (1.0 - depth[None, :, None]) ** 2.0 * np.array([0.16, 0.14, 0.13])

    # 4. High-relief Normal & anti-plastic velvety satin ORM maps (603 x 402)
    rgb2 = rgb.reshape(HEIGHT // 2, 2, WIDTH // 2, 2, 3).mean(axis=(1, 3))
    luma = rgb2 @ np.array([0.30, 0.56, 0.14])
    xs2, ys2 = x[::2, ::2], y[::2, ::2]
    eye_dist = np.hypot(xs2 - EYE_X, ys2 - EYE_Y)
    eye_cornea = np_smoothstep(34.0, 20.0, eye_dist)
    eye_ring = np.exp(-((eye_dist - 38.0) / 8.0) ** 2)

    crown_y2 = np.interp(xs2, TEX_SECTIONS[:, 0], TEX_SECTIONS[:, 1])
    belly_y2 = np.interp(xs2, TEX_SECTIONS[:, 0], TEX_SECTIONS[:, 2])
    dorsal_mask = np_smoothstep(crown_y2 + 12.0, crown_y2 - 14.0, ys2) * np_smoothstep(910.0, 880.0, xs2) * np_smoothstep(268.0, 300.0, xs2)
    anal_mask = np_smoothstep(belly_y2 - 12.0, belly_y2 + 14.0, ys2) * np_smoothstep(690.0, 640.0, xs2) * np_smoothstep(260.0, 290.0, xs2)
    caudal_mask = np_smoothstep(285.0, 240.0, xs2)
    median_fin_mask = np.clip(dorsal_mask + anal_mask + caudal_mask, 0.0, 1.0)
    dark_velvet = np_smoothstep(0.28, 0.13, luma) * (1.0 - eye_cornea) * (1.0 - median_fin_mask)

    dy, dx = np.gradient(luma)
    warm_chroma = rgb2[:, :, 0] - 0.65 * rgb2[:, :, 2]
    cdy, cdx = np.gradient(warm_chroma)
    fin_boost = np.clip(dorsal_mask + anal_mask, 0.0, 1.0)
    gx = dx + 0.55 * cdx * fin_boost
    gy = dy + 0.55 * cdy * fin_boost
    strength = (1.36 + 1.32 * median_fin_mask) * (1.0 - eye_cornea)
    normal = np.stack((-gx * strength, gy * strength, np.ones_like(dx)), axis=-1)
    normal /= np.linalg.norm(normal, axis=-1, keepdims=True)

    # Velvety matte-satin surgeonfish skin & ribbed sail fins (zero plastic glare!)
    skin_rough = 0.56 + 0.10 * dark_velvet - 0.04 * np.clip(luma - 0.35, 0.0, 0.5)
    fin_rough = 0.60 * (1.0 - caudal_mask) + 0.66 * caudal_mask
    roughness = (skin_rough * (1.0 - median_fin_mask) + fin_rough * median_fin_mask) * (1.0 - eye_cornea) + 0.11 * eye_cornea
    ao = np.clip(1.0 - 0.10 * socket[::2, ::2] - 0.08 * eye_ring - 0.06 * dorsal_mask * (1.0 - luma), 0.72, 1.0)
    orm = np.stack((ao, roughness, np.zeros_like(luma)), axis=-1)

    bake = bpy.data.images.new("SailfinTang_Color", width=WIDTH, height=HEIGHT, float_buffer=True)
    out_rgba = np.ones((HEIGHT, WIDTH, 4), dtype=np.float32)
    out_rgba[:, :, :3] = rgb
    bake.pixels.foreach_set(out_rgba[::-1].ravel())
    bake.scale(1024, 683)
    pixels = np.empty(1024 * 683 * 4, dtype=np.float32)
    bake.pixels.foreach_get(pixels)
    rgb_1024 = pixels.reshape(683, 1024, 4)[::-1, :, :3]
    bpy.data.images.remove(bake)

    paths = tuple(out_dir / f"{SPECIES_ID}-{suffix}.png" for suffix in ("basecolor", "normal", "orm"))
    for path, arr in zip(paths, (rgb_1024, 0.5 * normal + 0.5, orm)):
        write_png(path, arr)
    return paths


def _sample_contour_top(alpha: np.ndarray, xs: list[float], inset: float = 2.0) -> list[tuple[float, float]]:
    pts = []
    for xv in xs:
        col = np.where(alpha[:, int(round(xv))] > 0.5)[0]
        if len(col):
            pts.append((float(xv), float(col[0]) + inset))
    return pts


def _sample_contour_bot(alpha: np.ndarray, xs: list[float], inset: float = 2.0) -> list[tuple[float, float]]:
    pts = []
    for xv in xs:
        col = np.where(alpha[:, int(round(xv))] > 0.5)[0]
        if len(col):
            pts.append((float(xv), float(col[-1]) - inset))
    return pts


def build_sailfin_tang_geometry(alpha_mask: np.ndarray):
    verts, tris, uvs, weights, mat_idx = [], [], [], [], []

    def point(x: float, y: float, lateral: float, skin=None, uv=None) -> int:
        u, v = uv if uv is not None else (x, y)
        verts.append((lateral, station(x), elevation(y)))
        uvs.append((u / WIDTH, 1.0 - v / HEIGHT))
        weights.append(skin if skin is not None else spine_weights(station(x)))
        return len(verts) - 1

    def join(a: list[int], b: list[int], material: int = 0) -> None:
        for p, q, r, s in zip(a, a[1:], b[1:], b):
            for tri in ((p, q, r), (p, r, s)):
                if len(set(tri)) == 3:
                    tris.append(tri)
                    mat_idx.append(material)

    def hinged(name: str, weight: float) -> dict[str, float]:
        return {"spine_0": 1.0 - weight, name: weight}

    xs = [
        1133, 1126, 1116, 1104, 1090, 1074, 1058, 1040, 1022, 1004,
        992,  980,  968,  956,  944,  932,  918,  900,  876,  850,
        822,  794,  764,  734,  702,  670,  636,  602,  568,  534,
        500,  468,  436,  406,  378,  352,  328,  306,  286,  270,
        258,  252,
    ]
    upper_steps, lower_steps = 24, 12
    lip: dict[int, list[tuple[int, int]]] = {}
    midline: dict[tuple[int, bool], int] = {}

    for side, suffix in ((1, "L"), (-1, "R")):
        previous = None
        lip[side] = []
        for x in xs:
            crown, belly, width = [float(np.interp(x, SECTIONS[:, 0], col)) for col in SECTIONS.T[1:]]
            tx = _geom_to_tex_x(x)
            tcrown = float(np.interp(tx, TEX_SECTIONS[:, 0], TEX_SECTIONS[:, 1]))
            tbelly = float(np.interp(tx, TEX_SECTIONS[:, 0], TEX_SECTIONS[:, 2]))
            seam = float(np.interp(x, [252, 900, 1036, 1084, 1114, 1133], [446, 464, 488, 502, 500, 494]))
            tseam = float(np.interp(tx, [252, 900, 1036, 1084, 1114, 1130], [446, 464, 488, 502, 500, 494]))
            split = math.acos(clamp(1.0 - 2.0 * (seam - crown) / max(1.0, belly - crown), -0.99, 0.99))
            tsplit = math.acos(clamp(1.0 - 2.0 * (tseam - tcrown) / max(1.0, tbelly - tcrown), -0.99, 0.99))
            top, bottom = [], []
            for lower, count, row in ((False, upper_steps, top), (True, lower_steps, bottom)):
                for i in range(count + 1):
                    if lower and i == 0 and x <= 1084:
                        row.append(top[-1])
                        continue
                    if i == (count if lower else 0) and side == -1:
                        row.append(midline[x, lower])
                        continue
                    f = i / count
                    angle = split + (math.pi - split) * f if lower else split * f
                    tangle = tsplit + (math.pi - tsplit) * f if lower else tsplit * f
                    y = crown + (belly - crown) * (0.5 - 0.5 * math.cos(angle))
                    ty = tcrown + (tbelly - tcrown) * (0.5 - 0.5 * math.cos(tangle))
                    radius = width * (math.sin(angle) ** 0.88)
                    if x > 1084:
                        rim = smoothstep(1084, 1112, x) * ((1.0 - f) if lower else f) ** 7
                        radius += rim * (0.0026 if not lower else 0.0014) * min(1.0, width / 0.03) * smoothstep(1133, 1122, x)
                        y += rim * (-0.9 if lower else 0.8)
                    # Sculpted 3D eye dome & orbital ridge aligned with UV eye center
                    eye = math.hypot((tx - EYE_X) / 36.0, (ty - EYE_Y) / 34.0)
                    radius += 0.015 * math.exp(-2.4 * eye ** 2) + 0.0035 * math.exp(-((eye - 0.96) / 0.24) ** 2)
                    radius -= 0.0025 * math.exp(-((eye - 1.24) / 0.22) ** 2)
                    # Raised dark caudal peduncle scalpel sheath
                    scalpel = math.hypot((x - 332.0) / 32.0, (y - 454.0) / 11.0)
                    radius += 0.008 * math.exp(-2.8 * scalpel ** 2)

                    skin = spine_weights(station(x))
                    if lower and x > 1054:
                        jaw = smoothstep(1054, 1096, x) * smoothstep(1084, 1108, x + 28.0 * f)
                        skin = hinged("jaw", jaw)
                    if 860 < tx < 968:
                        edge_x = 878.0 + 0.0022 * (ty - 462.0) ** 2
                        gill = smoothstep(-10.0, 12.0, tx - edge_x) * smoothstep(968.0, 912.0, tx)
                        gill *= smoothstep(360.0, 420.0, ty) * smoothstep(580.0, 510.0, ty)
                        radius += 0.011 * gill
                        skin = hinged("operculum_" + suffix, gill)

                    idx = point(x, y, side * radius, skin, (tx, ty))
                    if i == (count if lower else 0):
                        midline[x, lower] = idx
                    row.append(idx)
            if x >= 1084:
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

    # Recessed oral cavity weighted to jaw
    last = None
    for upper, lower in lip[1][::-1] + lip[-1]:
        row = []
        for i in range(9):
            f = i / 8
            a, b = verts[upper], verts[lower]
            depth = math.sin(math.pi * f) ** 0.72 if i not in (0, 8) else 0.0
            lateral, longitudinal, z = (s + (t - s) * f for s, t in zip(a, b))
            inset = smoothstep(station(1084.0), station(1133.0), longitudinal)
            longitudinal += depth * (station(1084.0) - longitudinal) * (0.42 + 0.35 * inset)
            lateral *= 1.0 - 0.35 * depth * inset
            jaw = weights[lower].get("jaw", 0.0) * f
            row.append(
                point(
                    CX - longitudinal * HALF_LEN,
                    CY - z * HALF_LEN,
                    lateral,
                    hinged("jaw", jaw),
                    (982.0 + 134.0 * depth, 24.0 + 60.0 * f),
                )
            )
        if last:
            join(last, row)
        last = row

    def fan(
        root,
        edge,
        base,
        thickness: float,
        *,
        paddle: str | None = None,
        side: int = 1,
        ripple_amp: float = 0.0020,
        ripple_freq: float = 2.8,
        tip_taper: float = 0.90,
        uv_edge=None,
        uv_root=None,
    ):
        surfaces = []
        r_uv = uv_root if uv_root is not None else root
        e_uv = uv_edge if uv_edge is not None else edge
        for face in (1, -1):
            grid = []
            for i in range(7):
                f = i / 6
                row = []
                for j, (((x0, y0), (x1, y1)), ((u0, v0), (u1, v1))) in enumerate(zip(zip(root, edge), zip(r_uv, e_uv))):
                    x = x0 + f * (x1 - x0)
                    y = y0 + f * (y1 - y0)
                    ux = u0 + f * (u1 - u0)
                    uy = v0 + f * (v1 - v0)
                    ripple = ripple_amp * math.sin(j * ripple_freq) * math.sin(math.pi * f)
                    radius = base(f, j) + face * thickness * (1.0 - tip_taper * f) + ripple
                    uv, skin = (ux, uy), None
                    if paddle:
                        # Map pectoral source box [692..884, 348..564] -> top-left island [10..202, 10..226]
                        uv = (ux - 682.0, uy - 338.0)
                        bend = smoothstep(0.0, 0.56, f)
                        skin = {k: (1.0 - bend) * w for k, w in spine_weights(station(x0)).items()}
                        skin[paddle] = bend
                    row.append(point(x, y, side * radius, skin, uv))
                if grid:
                    join(grid[-1], row, int(bool(paddle)))
                grid.append(row)
            surfaces.append(grid)
        for a, b in (surfaces, [list(zip(*grid)) for grid in surfaces]):
            for i in (0, -1):
                join(a[i], b[i], int(bool(paddle)))

    def median_root(edge, end_x: float, col: int, inset: float):
        root = []
        for i, (x, _) in enumerate(edge):
            px = x + (end_x - x) * (i / max(1, len(edge) - 1)) ** 2.4
            root.append((px, float(np.interp(px, SECTIONS[:, 0], SECTIONS[:, col])) + inset))
        return root

    # Tall arched sail dorsal fin traced straight from the studio alpha silhouette (x: 896 -> 290)
    dorsal_xs = list(range(896, 300, -18)) + [292, 286]
    dorsal = _sample_contour_top(alpha_mask, dorsal_xs, inset=2.0)
    dorsal.append((288.0, 386.0))
    dorsal.append((308.0, 398.0))

    # Deep sweeping sail anal fin traced straight from the studio alpha silhouette (x: 682 -> 274)
    anal_xs = list(range(682, 284, -18)) + [276]
    anal = _sample_contour_bot(alpha_mask, anal_xs, inset=2.0)
    anal.append((272.0, 524.0))
    anal.append((296.0, 502.0))

    # Truncate blue-spotted caudal fin tracing exact upper edge, trailing arc, and lower edge
    caudal_top = _sample_contour_top(alpha_mask, [252, 224, 194, 164, 134, 108, 90], inset=2.0)
    caudal_back = []
    for yv in range(304, 594, 18):
        row_xs = np.where(alpha_mask[yv, :150] > 0.5)[0]
        if len(row_xs):
            caudal_back.append((float(row_xs[0]) + 2.0, float(yv)))
    caudal_bot = _sample_contour_bot(alpha_mask, [92, 114, 142, 174, 206, 236, 252], inset=2.0)
    caudal = caudal_top + caudal_back + caudal_bot

    fan(
        median_root(dorsal, 336.0, 1, 20.0),
        dorsal,
        lambda f, j: 0.0,
        0.0082,
        ripple_amp=0.0034,
        ripple_freq=math.pi,
        tip_taper=0.88,
    )
    fan(
        median_root(anal, 330.0, 2, -20.0),
        anal,
        lambda f, j: 0.0,
        0.0082,
        ripple_amp=0.0030,
        ripple_freq=2.7,
        tip_taper=0.88,
    )
    fan(
        [(264.0, 396.0 + 102.0 * i / max(1, len(caudal) - 1)) for i in range(len(caudal))],
        caudal,
        lambda f, j: 0.0,
        0.0066,
        ripple_amp=0.0020,
        ripple_freq=math.pi,
        tip_taper=0.88,
    )

    for side, suffix in ((1, "L"), (-1, "R")):
        # Sleek tucked pelvic fin
        pelvic = [
            (844, 656), (808, 672), (768, 682), (728, 688),
            (694, 690), (684, 680), (710, 666), (760, 658),
        ]
        fan(
            [(836.0 - i * 11.0, 652.0) for i in range(len(pelvic))],
            pelvic,
            lambda f, j: 0.022 + 0.038 * f,
            0.0042,
            side=side,
        )
        # Translucent rayed pectoral paddle (Material Slot 1, BLEND) tracing the sailfin pectoral silhouette
        # Seated cleanly flush onto the sculpted flank surface so zero root clipping or cutout occurs.
        paddle = [
            (844, 480), (824, 448), (796, 412), (768, 378), (742, 358),
            (722, 358), (710, 376), (706, 410), (708, 450), (722, 488),
            (744, 514), (772, 528), (802, 534), (828, 532), (846, 522),
        ]
        n_pad = len(paddle)
        pect_root = [(852.0 - 0.8 * i, 490.0 + 2.4 * i) for i in range(n_pad)]
        pect_root_r = [_flank_radius_at(rx, ry) - 0.002 for (rx, ry) in pect_root]
        fan(
            pect_root,
            paddle,
            lambda f, j: pect_root_r[j] + 0.016 * math.sqrt(max(0.0, f)) + (0.098 - 0.026 * ((j - 6) / 8.0) ** 2) * (f ** 1.1),
            0.0034,
            paddle="pectoral_" + suffix,
            side=side,
        )

    return verts, tris, uvs, weights, mat_idx


def build_armature_and_mesh(verts, tris, uvs, weights, mat_idx, base_path: Path, norm_path: Path, orm_path: Path):
    mesh = bpy.data.meshes.new(f"{SPECIES_ID}_Geo")
    mesh.from_pydata(verts, [], tris)
    mesh.update()

    uv_layer = mesh.uv_layers.new(name="UVMap")
    mesh.uv_layers.active = uv_layer
    for pi, poly in enumerate(mesh.polygons):
        poly.use_smooth = True
        poly.material_index = mat_idx[pi]
        for li in poly.loop_indices:
            uv_layer.data[li].uv = uvs[mesh.loops[li].vertex_index]
    mesh.update()

    mesh_obj = bpy.data.objects.new(f"{SPECIES_ID}_Mesh", mesh)
    bpy.context.scene.collection.objects.link(mesh_obj)

    bpy.context.view_layer.objects.active = mesh_obj
    mesh_obj.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    mesh_obj.select_set(False)
    mesh.update()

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
        norm_node.inputs["Strength"].default_value = 0.80
        sep = nt.nodes.new("ShaderNodeSeparateColor")

        nt.links.new(tex_b.outputs["Color"], bsdf.inputs["Base Color"])
        if blend:
            bsdf.inputs["Alpha"].default_value = 0.78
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

    for name, side in (("pectoral_L", 1.0), ("pectoral_R", -1.0)):
        px = side * PECT_ROOT_X
        eb = arm_data.edit_bones.new(name)
        eb.head = (px, PECT_ROOT_Y, PECT_ROOT_Z)
        eb.tail = (px + side * 0.09, PECT_ROOT_Y + 0.24, PECT_ROOT_Z + 0.14)
        eb.align_roll(Vector((0.0, 0.0, 1.0)))
        eb.parent = ebs["spine_1"]
        eb.use_connect = False
        ebs[name] = eb

    eb_jaw = arm_data.edit_bones.new("jaw")
    eb_jaw.head = tuple(JAW_PIVOT_BL)
    eb_jaw.tail = (0.0, -1.00, elevation(494.0))
    eb_jaw.align_roll(Vector((0.0, 0.0, 1.0)))
    eb_jaw.parent = ebs["spine_0"]
    eb_jaw.use_connect = False
    ebs["jaw"] = eb_jaw

    for name, side in (("operculum_L", 1.0), ("operculum_R", -1.0)):
        eb = arm_data.edit_bones.new(name)
        eb.head = (side * OPERC_PIVOT_X, OPERC_PIVOT_Y, OPERC_PIVOT_Z)
        eb.tail = (side * (OPERC_PIVOT_X + 0.01), OPERC_PIVOT_Y + 0.14, OPERC_PIVOT_Z)
        eb.align_roll(Vector((0.0, 0.0, 1.0)))
        eb.parent = ebs["spine_0"]
        eb.use_connect = False
        ebs[name] = eb

    bpy.ops.object.mode_set(mode="OBJECT")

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
    rest_q = arm_obj.data.bones[bone_name].matrix_local.to_quaternion()
    local_axis = (rest_q.inverted() @ world_axis.normalized()).normalized()
    return Quaternion(local_axis, angle_rad)


def author_swim_action(arm_obj: bpy.types.Object) -> bpy.types.Action:
    """Author labriform Desjardins' sailfin tang cruising loop."""
    arm_obj.animation_data_create()
    bpy.context.scene.render.fps = FPS
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="POSE")
    for pb in arm_obj.pose.bones:
        pb.rotation_mode = "QUATERNION"

    swim_action = bpy.data.actions.new(name=SWIM_CLIP_NAME)
    swim_action.use_fake_user = True
    arm_obj.animation_data.action = swim_action

    # Graceful tall-sail labriform cruising: steady deep torso, subtle caudal trail, sweeping pectoral paddles
    amps = [-0.6, 0.7, 2.4, 6.8, 14.0, 22.0]
    lags = [1.5, 0.4, 1.0, 1.65, 2.3, 3.0]
    for frame in range(SWIM_FRAMES + 1):
        phase = 2.0 * math.pi * (frame / SWIM_FRAMES)
        cum = [math.radians(a) * math.sin(2.0 * phase - l) for a, l in zip(amps, lags)]
        rels = [cum[0]] + [cum[i] - cum[i - 1] for i in range(1, 6)]
        for i, bn in enumerate(SPINE_NAMES):
            pb = arm_obj.pose.bones[bn]
            pb.rotation_quaternion = _world_axis_quat_for_bone(arm_obj, bn, Vector((0, 0, 1)), rels[i])
            pb.keyframe_insert(data_path="rotation_quaternion", frame=frame)

        for bn, side in (("pectoral_L", 1.0), ("pectoral_R", -1.0)):
            row = 2.0 * phase
            sweep = math.radians(6.0 + 24.0 * (0.5 - 0.5 * math.cos(row)))
            feather = math.radians(14.0 * math.sin(row))
            pb = arm_obj.pose.bones[bn]
            q_s = _world_axis_quat_for_bone(arm_obj, bn, Vector((0, 0, 1)), -side * sweep)
            q_f = _world_axis_quat_for_bone(arm_obj, bn, Vector((0, 1, 0)), side * feather)
            q_l = _world_axis_quat_for_bone(arm_obj, bn, Vector((1, 0, 0)), 0.11 * math.sin(row))
            pb.rotation_quaternion = q_s @ q_l @ q_f
            pb.keyframe_insert(data_path="rotation_quaternion", frame=frame)

        breath = 2.0 * phase
        jaw_rad = math.radians(2.0) * (0.5 - 0.5 * math.cos(breath))
        pb_j = arm_obj.pose.bones["jaw"]
        pb_j.rotation_quaternion = _world_axis_quat_for_bone(arm_obj, "jaw", Vector((1, 0, 0)), jaw_rad)
        pb_j.keyframe_insert(data_path="rotation_quaternion", frame=frame)
        operc_rad = math.radians(2.8) * (0.5 - 0.5 * math.cos(breath - math.pi * 0.5))
        for bn, side in (("operculum_L", 1.0), ("operculum_R", -1.0)):
            pb = arm_obj.pose.bones[bn]
            pb.rotation_quaternion = _world_axis_quat_for_bone(arm_obj, bn, Vector((0, 0, 1)), -side * operc_rad)
            pb.keyframe_insert(data_path="rotation_quaternion", frame=frame)

    bpy.ops.object.mode_set(mode="OBJECT")
    bpy.context.scene.frame_start = 0
    bpy.context.scene.frame_end = SWIM_FRAMES
    bpy.context.scene.frame_set(0)
    return swim_action


def _read_glb(path: Path) -> tuple[dict, bytes]:
    raw = path.read_bytes()
    assert raw[:4] == b"glTF"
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
    out = np.empty((acc["count"], ncomp), dtype=dt)
    for i in range(acc["count"]):
        out[i] = np.frombuffer(binary, dtype=dt, count=ncomp, offset=offset + i * stride)
    return out if ncomp > 1 else out[:, 0]


def _pack_glb(doc: dict, bin_chunks: list[bytes]) -> bytes:
    bin_data = b"".join(bin_chunks)
    bin_data += b"\x00" * ((-len(bin_data)) % 4)
    doc["buffers"] = [{"byteLength": len(bin_data)}]
    json_bytes = json.dumps(doc, separators=(",", ":")).encode("utf-8")
    json_bytes += b" " * ((-len(json_bytes)) % 4)
    total = 12 + 8 + len(json_bytes) + 8 + len(bin_data)
    return (
        struct.pack("<III", 0x46546C67, 2, total)
        + struct.pack("<II", len(json_bytes), 0x4E4F534A)
        + json_bytes
        + struct.pack("<II", len(bin_data), 0x004E4942)
        + bin_data
    )


def repack_canonical_glb(src_glb: Path, out_paths: list[Path], base_png: Path, norm_png: Path, orm_png: Path, recipe_str: str) -> dict:
    src_doc, src_bin = _read_glb(src_glb)
    src_prims = src_doc["meshes"][0]["primitives"]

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
    nlen = np.linalg.norm(normals, axis=1, keepdims=True)
    normals = np.where(nlen > 1e-6, normals / np.maximum(nlen, 1e-6), np.array([[0, 1, 0]], dtype=np.float32))
    uvs = np.vstack(uv_list)
    joints = np.vstack(j_list)
    weights = np.vstack(w_list)
    body_indices = np.concatenate(body_idx_list).astype(np.uint16 if vert_offset < 65535 else np.uint32)
    fin_indices = np.concatenate(fin_idx_list).astype(body_indices.dtype) if fin_idx_list else None

    exact_min = [float(x) for x in positions.min(axis=0)]
    exact_max = [float(x) for x in positions.max(axis=0)]
    dims = [round(exact_max[i] - exact_min[i], 6) for i in range(3)]

    src_skin = src_doc["skins"][0]
    source_names = [src_doc["nodes"][i]["name"] for i in src_skin["joints"]]
    order = [source_names.index(name) for name in JOINT_NAMES]
    src_joint_ids = [src_skin["joints"][i] for i in order]
    joints = np.argsort(order).astype(np.uint8)[joints]
    old_to_new = {old_id: 2 + i for i, old_id in enumerate(src_joint_ids)}
    joint_set = set(src_joint_ids)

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

    bin_chunks, buffer_views, accessors = [], [], []
    byte_cursor = 0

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

    src_anim = src_doc["animations"][0]
    channels, samplers = [], []
    for ch in src_anim["channels"]:
        target = ch["target"]
        if target["path"] != "rotation" or target["node"] not in old_to_new:
            continue
        ss = src_anim["samplers"][ch["sampler"]]
        times = _read_accessor(src_doc, src_bin, ss["input"]).astype(np.float32).reshape(-1)
        vals = _read_accessor(src_doc, src_bin, ss["output"]).astype(np.float32)
        if len(times) < 2:
            continue
        vnorm = np.linalg.norm(vals, axis=1, keepdims=True)
        vals = np.where(vnorm > 1e-8, vals / np.maximum(vnorm, 1e-8), np.array([[0, 0, 0, 1]], dtype=np.float32))
        acc_t = add_acc(times, "SCALAR", 5126, minmax=True)
        acc_q = add_acc(vals, "VEC4", 5126)
        samplers.append({"input": acc_t, "interpolation": "LINEAR", "output": acc_q})
        channels.append({"sampler": len(samplers) - 1, "target": {"node": old_to_new[target["node"]], "path": "rotation"}})

    images = []
    for img_path, img_name in ((base_png, f"{SPECIES_ID}-basecolor"), (norm_png, f"{SPECIES_ID}-normal"), (orm_png, f"{SPECIES_ID}-orm")):
        mime = "image/png"
        data = img_path.read_bytes()
        if img_path == base_png:
            cjpeg = shutil.which("cjpeg") or "/opt/homebrew/bin/cjpeg"
            if Path(cjpeg).exists():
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
            "attribution": "Original $0 sculpted, rigged, and animated Desjardins' sailfin tang (Zebrasoma desjardinii) authored in Blender 5.2.3 LTS with PBR maps derived from the original AQ-168 studio profile.",
        },
    }

    nodes = [
        {"name": f"{SPECIES_ID}_Root", "children": root_children, "extras": {"reefAsset": reef_asset}},
        {"name": f"{SPECIES_ID}_Mesh", "mesh": 0, "skin": 0, "extras": {"reefPrimitive": {"id": f"{SPECIES_ID.replace('-', '_')}_body", "role": "fish"}}},
    ] + joint_nodes

    shared_attrs = {"POSITION": acc_pos, "NORMAL": acc_nrm, "TEXCOORD_0": acc_uv, "JOINTS_0": acc_jnt, "WEIGHTS_0": acc_wgt}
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
            "normalTexture": {"index": 1, "scale": 0.80},
            "occlusionTexture": {"index": 2, "strength": 1.0},
        }
    ]
    if acc_fin_idx is not None:
        primitives.append({"attributes": shared_attrs, "indices": acc_fin_idx, "material": 1})
        materials.append(
            {
                "name": f"{SPECIES_ID}_pectoral_fin_Mat",
                "alphaMode": "BLEND",
                "doubleSided": True,
                "pbrMetallicRoughness": {
                    "baseColorFactor": [1, 1, 1, 0.78],
                    "baseColorTexture": {"index": 0},
                    "metallicRoughnessTexture": {"index": 2},
                    "metallicFactor": 0.0,
                    "roughnessFactor": 1.0,
                },
                "normalTexture": {"index": 1, "scale": 0.52},
                "occlusionTexture": {"index": 2, "strength": 1.0},
            }
        )

    out_doc = {
        "asset": {"version": "2.0", "generator": "Aquarium Blender Desjardins Sailfin Tang Builder (reef-asset-v1)"},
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


def setup_studio(center: Vector, radius: float) -> None:
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 8
    scene.cycles.use_denoising = True
    scene.render.threads_mode = "FIXED"
    scene.render.threads = 4
    world = bpy.data.worlds.new("SailfinTang_Studio_World")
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


def _make_cam(loc: Vector, target: Vector, lens: float = 52.0) -> bpy.types.Object:
    cd = bpy.data.cameras.new("StudioCam")
    cd.lens = lens
    cd.sensor_width = 36.0
    co = bpy.data.objects.new("StudioCam", cd)
    bpy.context.scene.collection.objects.link(co)
    co.location = loc
    co.rotation_euler = (target - loc).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.camera = co
    return co


def render_inspections_and_thumbnail(arm_obj: bpy.types.Object, swim_action: bpy.types.Action) -> dict:
    SCRATCH_DIR.mkdir(parents=True, exist_ok=True)
    PUBLIC_FISH_DIR.mkdir(parents=True, exist_ok=True)
    setup_studio(Vector((0.0, 0.0, 0.0)), 1.0)
    scene = bpy.context.scene
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"

    arm_obj.animation_data.action = swim_action
    scene.frame_set(0)
    cam = _make_cam(Vector((-3.7, 0.0, 0.02)), Vector((0.0, 0.0, 0.0)), lens=52.0)
    scene.render.resolution_x, scene.render.resolution_y = 900, 600
    scene.render.film_transparent = False
    prof_png = SCRATCH_DIR / f"{SPECIES_ID}-profile.png"
    scene.render.filepath = str(prof_png)
    bpy.ops.render.render(write_still=True)

    thumb_png = SCRATCH_DIR / f"{SPECIES_ID}-thumbnail.png"
    arm_obj.data.pose_position = "REST"
    cam.location = Vector((-3.6, 0, 0))
    cam.rotation_euler = Vector((1, 0, 0)).to_track_quat("-Z", "Y").to_euler()
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = WIDTH / HALF_LEN * 0.98
    scene.render.resolution_x, scene.render.resolution_y = WIDTH, HEIGHT
    scene.render.film_transparent = True
    view = scene.view_settings
    original_view = view.view_transform, view.exposure
    view.view_transform, view.exposure = "Standard", 0.65
    scene.render.filepath = str(thumb_png)
    bpy.ops.render.render(write_still=True)
    view.view_transform, view.exposure = original_view
    cam.data.type = "PERSP"
    arm_obj.data.pose_position = "POSE"

    webp_path = PUBLIC_FISH_DIR / f"{SPECIES_ID}.webp"
    cwebp = shutil.which("cwebp") or "/opt/homebrew/bin/cwebp"
    subprocess.run(
        [cwebp, "-resize", "600", "400", "-q", "90", "-alpha_q", "100", "-m", "6", "-metadata", "none", str(thumb_png), "-o", str(webp_path)],
        check=True,
    )
    img = bpy.data.images.load(str(webp_path), check_existing=False)
    tw, th = img.size
    px = np.array(img.pixels[:], dtype=np.float32).reshape(th, tw, 4)
    bpy.data.images.remove(img, do_unlink=True)
    xs_vis = np.where(px[:, :, 3] > 0.2)[1]
    alpha_width_fraction = round(float(xs_vis.max() - xs_vis.min() + 1) / tw, 6)

    scene.render.film_transparent = False
    scene.render.resolution_x, scene.render.resolution_y = 720, 540
    scene.frame_set(12)
    cam.location = Vector((-1.7, -1.6, 0.22))
    cam.rotation_euler = (Vector((0.0, -0.35, -0.02)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    head_png = SCRATCH_DIR / f"{SPECIES_ID}-head-closeup.png"
    scene.render.filepath = str(head_png)
    bpy.ops.render.render(write_still=True)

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
        "renders": [str(prof_png), str(thumb_png), str(head_png)],
    }


def main() -> None:
    clear_scene()
    alpha_mask = load_alpha_mask()
    base_path, norm_path, orm_path = generate_pbr_maps(TEX_DIR)
    verts, tris, uvs, weights, mat_idx = build_sailfin_tang_geometry(alpha_mask)
    arm_obj, mesh_obj = build_armature_and_mesh(verts, tris, uvs, weights, mat_idx, base_path, norm_path, orm_path)
    swim_action = author_swim_action(arm_obj)

    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = Path(tmp)
        for o in bpy.context.selected_objects:
            o.select_set(False)
        arm_obj.select_set(True)
        mesh_obj.select_set(True)
        bpy.context.view_layer.objects.active = arm_obj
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
        recipe_str = "blender --background --python src/rendering/modeling/build_fish_desjardins_sailfin_tang.py"
        glb_meta = repack_canonical_glb(
            swim_glb,
            [FISH_ASSETS_DIR / f"{SPECIES_ID}.glb", OVERRIDES_DIR / f"{SPECIES_ID}.glb"],
            base_path,
            norm_path,
            orm_path,
            recipe_str,
        )

    render_meta = render_inspections_and_thumbnail(arm_obj, swim_action)

    for img in bpy.data.images:
        if img.packed_file:
            img.filepath = "//" + str(Path(img.filepath).relative_to(BLEND_DIR))
    BLEND_DIR.mkdir(parents=True, exist_ok=True)
    blend_path = BLEND_DIR / f"{SPECIES_ID}.blend"
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(blend_path), compress=False)

    dims = glb_meta["dimensionsM"]
    measured_h_to_l = round(dims[1] / dims[2], 6)
    ref_h_to_l = (759.0 - 48.0) / (1133.0 - 71.0)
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
            "source": "AQ-168 original studio profile, including extended sail fins",
            "sourceUrl": "https://github.com/ryantrappy/aquarium-homepage/blob/main/docs/asset-evidence/aq168/originals/desjardins-sailfin-tang.png",
            "referenceHeightToLength": round(ref_h_to_l, 6),
            "measuredHeightToLength": measured_h_to_l,
            "relativeDeviationPct": round(abs(measured_h_to_l - ref_h_to_l) / ref_h_to_l * 100.0, 2),
        },
    }
    OVERRIDES_DIR.mkdir(parents=True, exist_ok=True)
    insp_path = OVERRIDES_DIR / f"fish-{SPECIES_ID}-inspection.json"
    insp_path.write_text(json.dumps(inspection, indent=2) + "\n", encoding="utf-8")

    print("SAILFIN_TANG_BUILT " + json.dumps({"glb": glb_meta, "thumbnail": render_meta}, indent=2), flush=True)


if __name__ == "__main__":
    main()
