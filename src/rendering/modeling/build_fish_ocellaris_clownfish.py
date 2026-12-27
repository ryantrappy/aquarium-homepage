"""Original $0 Blender 5.2.3 LTS Builder: Ocellaris Clownfish (`ocellaris-clownfish`).

Species: Amphiprion ocellaris (Ocellaris clownfish / False percula anemonefish).
FishBase max: 11 cm (4.3 in) TL. Project render target: 3.0 in.

Replaces the ineligible CC BY-NC 4.0 Sketchfab testing copy with a 100% original
photorealistic sculpted 3D model following the AQ-152 / AQ-168 pipeline:
- Plump fusiform body tapering cleanly into the caudal peduncle
- Sculpted fleshy lips and recessed oral cavity weighted to `jaw`
- Sculpted curved opercular gill covers weighted to `operculum_L` / `operculum_R`
- Recessed orbital sockets with glossy convex amber-iris eyes & dark pupils
- Continuous two-lobe spiny-to-soft dorsal fin, rounded anal fin, paired pelvic fins,
  and rounded fan caudal fin with ray corrugation
- Paired rounded translucent 3D pectoral fins (Material Slot 1, alphaMode BLEND)
  anchored cleanly on the flank surface with continuous thin dark outer margin,
  natural warm rayed detail, and zero bright ventral crescent or body clipping
- Seamlessly reconstructed middle white bar with smooth C1-continuous dark border
  and natural orange flank scales underneath the moving pectoral fin (zero notch)
- 1024px BaseColor + baked scale-relief Normal + packed ORM maps from the original
  studio profile (`docs/asset-evidence/aq70-9/originals/ocellaris-clownfish.png`)
- 11-bone canonical armature: spine_0..5, pectoral_L/R, jaw, operculum_L/R
- Seamless looping `clownfish_subcarangiform_swim` Action (48 frames @ 24 fps = 2.0 s)

Exports:
- `src/rendering/assets/splat-fish/blend/ocellaris-clownfish.blend` (packed, uncompressed)
- `src/rendering/assets/fish/ocellaris-clownfish.glb` (canonical single-mesh 2-primitive GLB)
- `src/rendering/assets/splat-fish/overrides/ocellaris-clownfish.glb` (identical copy)
- `src/rendering/assets/splat-fish/overrides/fish-ocellaris-clownfish-inspection.json`
- `public/fish/ocellaris-clownfish.webp` (600x400 transparent studio profile)
"""
from __future__ import annotations

import hashlib
import json
import math
import os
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
SPECIES_ID = "ocellaris-clownfish"
BLEND_DIR = REPO_ROOT / "src/rendering/assets/splat-fish/blend"
OVERRIDES_DIR = REPO_ROOT / "src/rendering/assets/splat-fish/overrides"
FISH_ASSETS_DIR = REPO_ROOT / "src/rendering/assets/fish"
TEX_DIR = BLEND_DIR / f"{SPECIES_ID}-textures"
PUBLIC_FISH_DIR = REPO_ROOT / "public/fish"
SCRATCH_DIR = Path(os.environ.get("AQ168_DEBUG_DIR", str(Path(tempfile.gettempdir()) / "aq168-clownfish-renders")))

SWIM_CLIP_NAME = "clownfish_subcarangiform_swim"
FPS = 24
SWIM_FRAMES = 48

# Body coordinate mapping: Blender -Y = snout (-1.0), +Y = tail tip (+1.0), +Z = dorsal up, +X = fish left
SPINE_Y = [-0.54, -0.24, 0.06, 0.35, 0.62, 0.84]
SPINE_NAMES = [f"spine_{i}" for i in range(6)]
JOINT_NAMES = SPINE_NAMES + ["pectoral_L", "pectoral_R", "jaw", "operculum_L", "operculum_R"]

PROFILE = REPO_ROOT / "docs/asset-evidence/aq70-9/originals/ocellaris-clownfish.png"
WIDTH, HEIGHT = 1206, 804
# Mesh spans x = 72 (caudal rim) to x = 1143 (snout tip) -> exact 2.000 swim-axis extent
CX = 607.5
HALF_LEN = 535.5
CY = 410.0

EYE_X, EYE_Y = 1031.0, 352.0

# Snout-to-peduncle body cross-sections: (profile x, crown y, belly y, lateral half-width)
SECTIONS = np.array([
    (1143, 412, 434, 0.002),
    (1139, 401, 444, 0.028),
    (1132, 384, 456, 0.056),
    (1120, 364, 470, 0.084),
    (1102, 340, 487, 0.114),
    (1080, 319, 502, 0.138),
    (1054, 300, 516, 0.160),
    (1024, 282, 532, 0.178),
    (990,  262, 547, 0.194),
    (950,  238, 562, 0.208),
    (905,  212, 578, 0.218),
    (855,  196, 588, 0.224),
    (795,  195, 590, 0.226),
    (730,  203, 585, 0.218),
    (660,  215, 577, 0.204),
    (590,  229, 567, 0.184),
    (520,  252, 550, 0.158),
    (455,  279, 528, 0.132),
    (395,  306, 507, 0.106),
    (345,  329, 488, 0.080),
    (304,  335, 483, 0.060),
    (272,  328, 490, 0.042),
    (246,  316, 500, 0.024),
    (226,  308, 508, 0.011),
])[::-1]

# Pectoral paddle outer silhouette in source-profile pixels (trimmed inside any pale outer studio fringe
# and inside the bright lower specular edge so the black outer border wraps cleanly around the entire rim).
PECT_PADDLE = [
    (836, 424), (812, 400), (782, 382), (748, 376), (716, 386),
    (692, 408), (678, 434), (676, 464), (686, 492), (706, 514),
    (734, 525), (764, 526), (792, 520), (816, 508), (835, 494),
]
PECT_ROOT_POLY = [(844.0 - 0.65 * i, 430.0 + 4.4 * i) for i in range(len(PECT_PADDLE))]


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


def body_flank_half_width(x: float, y: float) -> float:
    """Exact lateral half-width of the sculpted body mesh at profile pixel `(x, y)`."""
    crown, belly, width = [float(np.interp(x, SECTIONS[:, 0], col)) for col in SECTIONS.T[1:]]
    t = clamp((y - crown) / max(1.0, belly - crown), 0.0, 1.0)
    angle = math.acos(clamp(1.0 - 2.0 * t, -1.0, 1.0))
    return width * (math.sin(angle) ** 0.84)


JAW_PIVOT_BL = Vector((0.0, station(1062.0), elevation(454.0)))
OPERC_PIVOT_Y = station(944.0)
OPERC_PIVOT_Z = elevation(415.0)
OPERC_PIVOT_X = 0.194
# Place the pectoral bone hinge right on the anatomical outer flank surface (never buried inside torso)
PECT_ROOT_Y = station(839.0)
PECT_ROOT_Z = elevation(461.0)
PECT_ROOT_X = round(body_flank_half_width(839.0, 461.0), 4)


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
    assert c == want, f"Expected {want} channels, got {c}"
    px = np.clip(np.round(topdown_arr * 255.0), 0, 255).astype(np.uint8)
    raw_rows = np.concatenate([np.zeros((h, 1), dtype=np.uint8), px.reshape(h, w * want)], axis=1)
    idat = zlib.compress(raw_rows.tobytes(), level=9)
    color_type = 6 if alpha else 2
    ihdr = struct.pack(">2I5B", w, h, 8, color_type, 0, 0, 0)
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


def _point_in_poly_and_edge_dist(
    px: np.ndarray,
    py: np.ndarray,
    poly: list[tuple[float, float]],
) -> tuple[np.ndarray, np.ndarray]:
    """Return `(inside_mask, min_dist_to_edges)` for a closed polygon."""
    n = len(poly)
    inside = np.zeros(px.shape, dtype=bool)
    min_d2 = np.full(px.shape, 1e12, dtype=np.float32)
    for i in range(n):
        x1, y1 = poly[i]
        x2, y2 = poly[(i + 1) % n]
        # Ray casting for inside test
        cond = (y1 > py) != (y2 > py)
        x_int = x1 + (py - y1) * (x2 - x1) / (y2 - y1 + 1e-9)
        inside ^= cond & (px < x_int)
        # Segment distance
        dx, dy = x2 - x1, y2 - y1
        seg_l2 = max(1e-9, dx * dx + dy * dy)
        t = np.clip(((px - x1) * dx + (py - y1) * dy) / seg_l2, 0.0, 1.0)
        cx = x1 + t * dx
        cy = y1 + t * dy
        d2 = (px - cx) ** 2 + (py - cy) ** 2
        min_d2 = np.minimum(min_d2, d2)
    return inside, np.sqrt(min_d2)


def _dist_to_polyline(px: np.ndarray, py: np.ndarray, pts: list[tuple[float, float]]) -> np.ndarray:
    """Minimum Euclidean distance from grid `(px, py)` to open polyline `pts`."""
    min_d2 = np.full(px.shape, 1e12, dtype=np.float32)
    for i in range(len(pts) - 1):
        x1, y1 = pts[i]
        x2, y2 = pts[i + 1]
        dx, dy = x2 - x1, y2 - y1
        seg_l2 = max(1e-9, dx * dx + dy * dy)
        t = np.clip(((px - x1) * dx + (py - y1) * dy) / seg_l2, 0.0, 1.0)
        d2 = (px - (x1 + t * dx)) ** 2 + (py - (y1 + t * dy)) ** 2
        min_d2 = np.minimum(min_d2, d2)
    return np.sqrt(min_d2)


def generate_pbr_maps(out_dir: Path) -> tuple[Path, Path, Path]:
    """Bake the original studio profile onto skin, restoring the mid-bar & flank under the pectoral."""
    out_dir.mkdir(parents=True, exist_ok=True)
    source = bpy.data.images.load(str(PROFILE), check_existing=False)
    assert tuple(source.size) == (WIDTH, HEIGHT), f"Expected {(WIDTH, HEIGHT)}, got {tuple(source.size)}"
    source.colorspace_settings.name = "Non-Color"
    data = np.empty(WIDTH * HEIGHT * 4, dtype=np.float32)
    source.pixels.foreach_get(data)
    bpy.data.images.remove(source)
    rgba = data.reshape(HEIGHT, WIDTH, 4)[::-1]

    rgb = rgba[:, :, :3].copy()
    alpha_src = rgba[:, :, 3]
    y, x = np.mgrid[:HEIGHT, :WIDTH]

    # Erode 3px inside the opaque silhouette before dilating outward so zero pale studio-background
    # anti-aliasing fringe ever bleeds onto the dorsal forehead crest, lips, or fin edges!
    filled = alpha_src > 0.985
    for _ in range(3):
        eroded = filled.copy()
        for axis, step in ((0, 1), (0, -1), (1, 1), (1, -1)):
            eroded &= np.roll(filled, step, axis)
        filled = eroded
    luma_raw = rgb @ np.array([0.299, 0.587, 0.114])
    sat_raw = rgb.max(axis=2) - rgb.min(axis=2)
    on_head_snout = (x > 995) & (y < 470) & (luma_raw > 0.78) & (sat_raw < 0.22)
    filled &= ~on_head_snout
    rgb[~filled] = (0.08, 0.05, 0.04)
    for _ in range(22):
        for axis, step in ((0, 1), (0, -1), (1, 1), (1, -1)):
            fringe = ~filled & np.roll(filled, step, axis)
            rgb[fringe] = np.roll(rgb, step, axis)[fringe]
            filled |= fringe

    # -------------------------------------------------------------------------
    # 1. Clean pectoral UV island in top-left (y: 10..200, x: 10..220)
    #    Source box spans y in [365, 555], x in [655, 865] (190 x 210).
    #    Fixes AQ-70.9.1 Defect #1:
    #    - Eliminates the bright whitish-yellow ventral crescent highlight near the lower edge.
    #    - Reinforces a continuous, crisp thin dark-black outer margin wrapping smoothly around
    #      the dorsal, distal, AND ventral free edges of the pectoral paddle while preserving
    #      warm rayed tangerine-orange detail and a solid anatomical wrist attachment.
    # -------------------------------------------------------------------------
    pect_patch = rgb[365:555, 655:865].copy()
    py_i, px_i = np.mgrid[:190, :210]
    src_px = px_i.astype(np.float32) + 655.0
    src_py = py_i.astype(np.float32) + 365.0

    # Closed polygon of the exact 3D pectoral blade (outer edge + root edge)
    blade_poly = PECT_PADDLE + PECT_ROOT_POLY[::-1]
    in_blade, _ = _point_in_poly_and_edge_dist(src_px, src_py, blade_poly)
    # Distance to the free outer margin (excluding the fleshy root insertion line)
    free_rim_pts = PECT_PADDLE
    dist_free_rim = _dist_to_polyline(src_px, src_py, free_rim_pts)

    # Suppress any bright pale specular glare/fringe along the lower-ventral lobe (y > 498, x in 715..835)
    # by smoothly replacing high-luma/low-sat highlight pixels with warm rayed orange sampled directly above.
    p_luma = pect_patch @ np.array([0.299, 0.587, 0.114])
    p_sat = pect_patch.max(axis=2) - pect_patch.min(axis=2)
    ventral_zone = np_smoothstep(492.0, 508.0, src_py) * np_smoothstep(698.0, 725.0, src_px) * np_smoothstep(844.0, 822.0, src_px)
    bright_glare = ventral_zone * np.clip(
        np_smoothstep(0.46, 0.62, p_luma) + np_smoothstep(0.55, 0.25, p_sat),
        0.0,
        1.0,
    )
    clean_ray_y = np.clip(py_i - 18, 85, 134).astype(np.int32)
    clean_ray_rgb = pect_patch[clean_ray_y, px_i] * np.array([0.96, 0.90, 0.84], dtype=np.float32)
    pect_patch = pect_patch + (clean_ray_rgb - pect_patch) * (0.92 * bright_glare[:, :, None])

    # Also remove pale studio-white outer halo pixels anywhere near the outer half of the paddle
    root_x_c, root_y_c = 840.0, 461.0
    dist_root_norm = np.hypot((src_px - root_x_c) / 165.0, (src_py - root_y_c) / 84.0)
    pale_halo = (p_luma > 0.52) & (p_sat < 0.28) & (dist_root_norm > 0.56)
    dark_rim_col = np.array([0.045, 0.036, 0.034], dtype=np.float32)
    pect_patch[pale_halo] = dark_rim_col

    # Continuous thin dark outer border (~7.5 px wide around the curved free rim, tapering neatly to 0
    # right at the anterior fleshy dorsal/ventral root attachments x > 822).
    root_taper = np_smoothstep(834.0, 804.0, src_px)
    # Slightly thicker along the broad distal fan (7.5-9 px), slim crisp border (~6.5 px) along ventral edge
    rim_width = 7.2 + 2.4 * np_smoothstep(745.0, 685.0, src_px)
    rim_band = np_smoothstep(rim_width + 3.2, rim_width - 2.0, dist_free_rim) * root_taper
    # Outside the blade along the free rim stays dark border color so mipmapping/bilinear filtering never halos;
    # outside the blade past the root (x > 828) keeps rich warm fleshy orange so the root blends seamlessly!
    is_root_side = np_smoothstep(812.0, 834.0, src_px)
    outside_blade = (~in_blade).astype(np.float32)
    fleshy_orange = np.array([0.74, 0.31, 0.045], dtype=np.float32)
    # Apply continuous dark outer rim inside blade
    pect_patch = pect_patch * (1.0 - 0.90 * rim_band[:, :, None]) + dark_rim_col[None, None, :] * (0.90 * rim_band[:, :, None])
    # Fill exterior of polygon cleanly (dark rim around free edge, fleshy orange behind root)
    ext_col = dark_rim_col[None, None, :] * (1.0 - is_root_side[:, :, None]) + fleshy_orange[None, None, :] * is_root_side[:, :, None]
    pect_patch = pect_patch * (1.0 - outside_blade[:, :, None]) + ext_col * outside_blade[:, :, None]

    # Subtle anatomical shading right at the fleshy shoulder insertion so the root reads grounded, never glowing
    wrist_shade = np.exp(-((src_px - 838.0) / 26.0) ** 2 - ((src_py - 462.0) / 36.0) ** 2)
    pect_patch *= (1.0 - 0.14 * wrist_shade[:, :, None])
    rgb[10:200, 10:220] = np.clip(pect_patch, 0.0, 1.0)

    # -------------------------------------------------------------------------
    # 2. Seamlessly reconstruct the middle white bar & orange flank behind the pectoral fin
    #    Fixes AQ-70.9.1 Defect #2:
    #    Measured real middle-bar anterior black border on ocellaris-clownfish.png:
    #      Above fin: y=310->686, y=330->702, y=340->713, y=350->723, y=358->728
    #      Below fin: y=490->651, y=500->648, y=510->644, y=520->640, y=535->639, y=555->639
    #    We interpolate a smooth C1-continuous Amphiprion ocellaris mid-flank chevron curve
    #    bridging (728, 358) -> (651, 490) with exact alignment at both ends (0 px step/notch!).
    # -------------------------------------------------------------------------
    bar_right_x = np.interp(
        y,
        [240, 280, 310, 330, 345, 358, 372, 390, 410, 432, 454, 474, 490, 502, 515, 530, 550, 585],
        [646, 664, 686, 702, 718, 728, 731, 726, 715, 699, 681, 664, 651, 647, 642, 639, 639, 640],
    )

    # Sample authentic white scales directly from the unoccluded left half of the middle bar at the same y
    white_col_x = (600 + np.abs(((x - 600) % 56) - 28)).astype(np.int32)
    white_sample = rgb[np.clip(y, 230, 560), white_col_x]

    # Sample authentic orange scales from unoccluded upper-anterior flank (y in [250, 354], x in [740, 865])
    # using smooth triangular vertical mirroring so there are zero clamp streaks or abrupt repeats!
    y_tile = 256 + np.abs(((y - 256) % 192) - 96)
    x_tile = 744 + np.abs(((x - 744) % 216) - 108)
    orange_sample = rgb[np.clip(y_tile, 256, 352).astype(np.int32), np.clip(x_tile, 744, 852).astype(np.int32)].copy()
    # Match the natural dorsoventral luminance & warm-tangerine gradient from upper flank (y=350) to lower belly (y=555)
    belly_t = np_smoothstep(360.0, 550.0, y)
    orange_sample = orange_sample * (1.0 - 0.14 * belly_t[:, :, None]) + np.array([0.075, 0.015, 0.0], dtype=np.float32) * belly_t[:, :, None]
    orange_sample = np.clip(orange_sample, 0.0, 1.0)

    # Smooth thin black margin matching the exact ~8px border thickness above & below the fin
    dx_bar = x - bar_right_x
    in_orange = np_smoothstep(-2.0, 3.0, dx_bar)
    black_line = np.exp(-((dx_bar - 0.0) / 4.2) ** 2)
    reconstructed = white_sample * (1.0 - in_orange[:, :, None]) + orange_sample * in_orange[:, :, None]
    reconstructed = reconstructed * (1.0 - 0.93 * black_line[:, :, None]) + np.array([0.028, 0.022, 0.022], dtype=np.float32) * (0.93 * black_line[:, :, None])

    # Subtle soft pectoral socket shadow right behind the hinge
    socket = np.exp(-((x - 839.0) / 30.0) ** 2 - ((y - 461.0) / 38.0) ** 2)
    reconstructed = reconstructed * (1.0 - 0.13 * socket[:, :, None])

    # Tight, smooth anatomical erase mask covering the ENTIRE original pectoral fin + translucent outer halo
    # + lower ventral rim shadow, stopping cleanly right where the untouched lower white bar emerges (x >= 648 below y=495)
    # so the reconstructed black bar merges seamlessly with the original bar above y=358 and below y=495!
    pect_y_top = np.interp(
        x,
        [634, 650, 675, 705, 740, 775, 810, 840, 862],
        [435, 392, 358, 348, 352, 368, 390, 412, 435],
    )
    pect_y_bot = np.interp(
        x,
        [634, 650, 668, 695, 730, 765, 800, 835, 862],
        [455, 492, 522, 542, 554, 554, 544, 526, 498],
    )
    in_pect_v = np_smoothstep(pect_y_top - 8.0, pect_y_top + 8.0, y) * np_smoothstep(pect_y_bot + 10.0, pect_y_bot - 8.0, y)
    in_pect_h = np_smoothstep(634.0, 650.0, x) * np_smoothstep(862.0, 842.0, x)
    # Also ensure we never erase the untouched lower black border at x <= 645 for y >= 496
    preserve_lower_bar = np_smoothstep(492.0, 508.0, y) * np_smoothstep(654.0, 642.0, x)
    pect_mask = in_pect_v * in_pect_h * (1.0 - preserve_lower_bar)
    rgb = rgb + (reconstructed - rgb) * pect_mask[:, :, None]

    # 3. Mouth lining in top-right free island (y: 20..100, x: 960..1120)
    depth = np.linspace(0, 1, 160)
    rgb[20:100, 960:1120] = np.array([0.16, 0.04, 0.04]) + (1.0 - depth[None, :, None]) ** 2.2 * np.array([0.62, 0.24, 0.12])

    # 4. Normal & ORM maps (603 x 402 = half-res matching AQ-152 crispness & byte budget)
    luma = rgb.reshape(HEIGHT // 2, 2, WIDTH // 2, 2, 3).mean(axis=(1, 3)) @ np.array([0.30, 0.56, 0.14])
    xs2, ys2 = x[::2, ::2], y[::2, ::2]
    eye_dist = np.hypot(xs2 - EYE_X, ys2 - EYE_Y)
    eye_cornea = np_smoothstep(26.0, 16.0, eye_dist)
    eye_ring = np.exp(-((eye_dist - 29.0) / 7.0) ** 2)

    dy, dx = np.gradient(luma)
    strength = 1.45 * (1.0 - eye_cornea)
    normal = np.stack((-dx * strength, dy * strength, np.ones_like(dx)), axis=-1)
    normal /= np.linalg.norm(normal, axis=-1, keepdims=True)

    # Roughness: 0.06 mirror-glossy cornea, 0.34-0.46 wet velvety clownfish skin
    roughness = (0.45 - 0.12 * luma) * (1.0 - eye_cornea) + 0.06 * eye_cornea
    ao = np.clip(1.0 - 0.11 * socket[::2, ::2] - 0.07 * eye_ring, 0.72, 1.0)
    orm = np.stack((ao, roughness, np.zeros_like(luma)), axis=-1)

    # Scale BaseColor cleanly to 1024x683 (fits under 1024px cap with ultra-sharp scales)
    bake = bpy.data.images.new("Clownfish_Color", width=WIDTH, height=HEIGHT, float_buffer=True)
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


def build_clownfish_geometry():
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
        1143, 1142, 1140, 1137, 1132, 1126, 1118, 1108, 1098, 1088, 1078,
        1066, 1054, 1042, 1031, 1018, 1004, 988, 972, 956, 940, 924, 908,
        892, 876, 860, 842, 822, 800, 776, 750, 722, 694, 664, 634, 604,
        574, 544, 514, 484, 454, 424, 396, 368, 344, 322, 304, 286, 268,
        252, 238, 226,
    ]
    upper_steps, lower_steps = 16, 9
    lip: dict[int, list[tuple[int, int]]] = {}
    midline: dict[tuple[int, bool], int] = {}

    for side, suffix in ((1, "L"), (-1, "R")):
        previous = None
        lip[side] = []
        for x in xs:
            crown, belly, width = [float(np.interp(x, SECTIONS[:, 0], col)) for col in SECTIONS.T[1:]]
            seam = float(np.interp(x, [226, 920, 1030, 1078, 1105, 1126, 1143], [412, 434, 444, 444, 432, 420, 418]))
            split = math.acos(clamp(1.0 - 2.0 * (seam - crown) / max(1.0, belly - crown), -0.99, 0.99))
            top, bottom = [], []
            for lower, count, row in ((False, upper_steps, top), (True, lower_steps, bottom)):
                for i in range(count + 1):
                    if lower and i == 0 and x <= 1078:
                        row.append(top[-1])
                        continue
                    if i == (count if lower else 0) and side == -1:
                        row.append(midline[x, lower])
                        continue
                    f = i / count
                    angle = split + (math.pi - split) * f if lower else split * f
                    y = crown + (belly - crown) * (0.5 - 0.5 * math.cos(angle))
                    # Plump fusiform clownfish cross-section
                    radius = width * (math.sin(angle) ** 0.84)
                    # Sculpted fleshy lips at the terminal mouth
                    if x > 1078:
                        rim = smoothstep(1078, 1108, x) * ((1.0 - f) if lower else f) ** 7
                        radius += rim * (0.004 if not lower else 0.002) * min(1.0, width / 0.04) * smoothstep(1143, 1134, x)
                        y += rim * (-1.4 if lower else 1.2)
                    # Sculpted 3D eyeball dome & subtle orbital crease
                    eye = math.hypot((x - EYE_X) / 29.0, (y - EYE_Y) / 27.0)
                    radius += 0.024 * math.exp(-2.5 * eye ** 2) + 0.005 * math.exp(-((eye - 0.98) / 0.22) ** 2)
                    radius -= 0.004 * math.exp(-((eye - 1.24) / 0.20) ** 2)

                    skin = spine_weights(station(x))
                    if lower and x > 1040:
                        jaw = smoothstep(1040, 1092, x) * smoothstep(1078, 1105, x + 36.0 * f)
                        skin = hinged("jaw", jaw)
                    if 850 < x < 955:
                        edge_x = 876.0 + 0.0026 * (y - 418.0) ** 2
                        gill = smoothstep(-10.0, 12.0, x - edge_x) * smoothstep(955.0, 896.0, x)
                        gill *= smoothstep(285.0, 355.0, y) * smoothstep(535.0, 465.0, y)
                        radius += 0.012 * gill
                        skin = hinged("operculum_" + suffix, gill)

                    idx = point(x, y, side * radius, skin)
                    if i == (count if lower else 0):
                        midline[x, lower] = idx
                    row.append(idx)
            if x >= 1078:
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

    # Recessed oral pocket behind parted lips
    last = None
    for upper, lower in lip[1][::-1] + lip[-1]:
        row = []
        for i in range(9):
            f = i / 8
            a, b = verts[upper], verts[lower]
            depth = math.sin(math.pi * f) ** 0.72 if i not in (0, 8) else 0.0
            lateral, longitudinal, z = (s + (t - s) * f for s, t in zip(a, b))
            inset = smoothstep(station(1078.0), station(1143.0), longitudinal)
            longitudinal += depth * (station(1078.0) - longitudinal) * (0.45 + 0.40 * inset)
            lateral *= 1.0 - 0.35 * depth * inset
            jaw = weights[lower].get("jaw", 0.0) * f
            row.append(
                point(
                    CX - longitudinal * HALF_LEN,
                    CY - z * HALF_LEN,
                    lateral,
                    hinged("jaw", jaw),
                    (962.0 + 152.0 * depth, 26.0 + 68.0 * f),
                )
            )
        if last:
            join(last, row)
        last = row

    # Lofted 3D fins with subtle ray corrugation and closed edges
    def fan(root, edge, base, thickness: float, *, paddle: str | None = None, side: int = 1):
        surfaces = []
        for face in (1, -1):
            grid = []
            for i in range(7):
                f = i / 6
                row = []
                for j, ((x0, y0), (x1, y1)) in enumerate(zip(root, edge)):
                    x = x0 + f * (x1 - x0)
                    y = y0 + f * (y1 - y0)
                    ripple = (0.0014 if paddle else 0.0022) * math.sin(j * 2.6) * math.sin(math.pi * f)
                    radius = base(f, j, x, y, x0, y0) + face * thickness * (1.0 - 0.88 * f) + ripple
                    uv, skin = None, None
                    if paddle:
                        uv = (x - 645.0, y - 355.0)
                        # Firm anatomical attachment at f=0, crisp blade articulation across f=0.08..0.44
                        bend = smoothstep(0.04, 0.44, f)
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
            px = x + (end_x - x) * (i / max(1, len(edge) - 1)) ** 3
            root.append((px, float(np.interp(px, SECTIONS[:, 0], SECTIONS[:, col])) + inset))
        return root

    # Dorsal fin: spiny anterior lobe + notch + tall rounded soft posterior lobe
    dorsal = [
        (852, 195), (842, 162), (830, 146), (816, 142), (802, 120),
        (790, 127), (778, 114), (764, 120), (748, 108), (734, 118),
        (714, 116), (700, 126), (682, 128), (666, 144), (648, 158),
        (630, 178), (612, 196), (590, 206), (566, 208), (542, 204),
        (518, 196), (496, 182), (474, 174), (450, 171), (425, 173),
        (400, 180), (376, 193), (354, 212), (336, 236), (326, 264),
        (325, 292), (334, 314), (354, 326),
    ]
    # Anal fin
    anal = [
        (556, 574), (530, 588), (502, 598), (472, 608), (442, 613),
        (412, 611), (382, 602), (356, 586), (338, 564), (330, 538),
        (334, 514), (348, 498), (372, 492),
    ]
    # Rounded fan caudal fin (centered on x=72)
    caudal = [
        (264, 328), (236, 316), (206, 300), (176, 286), (146, 284),
        (118, 294), (98, 316), (84, 346), (75, 380), (72, 412),
        (75, 446), (85, 478), (102, 506), (126, 524), (156, 528),
        (188, 520), (222, 506), (258, 492),
    ]

    fan(median_root(dorsal, 380.0, 1, 16.0), dorsal, lambda f, j, *_: 0.0, 0.013)
    fan(median_root(anal, 396.0, 2, -16.0), anal, lambda f, j, *_: 0.0, 0.012)
    fan(
        [(268.0, 342.0 + 132.0 * i / (len(caudal) - 1)) for i in range(len(caudal))],
        caudal,
        lambda f, j, *_: 0.0,
        0.020,
    )

    for side, suffix in ((1, "L"), (-1, "R")):
        pelvic = [
            (784, 578), (770, 612), (752, 646), (732, 674),
            (712, 688), (696, 682), (688, 656), (690, 626),
            (699, 598), (714, 580),
        ]
        fan(
            [(780.0 - i * 8.0, 568.0) for i in range(len(pelvic))],
            pelvic,
            lambda f, j, *_: 0.036 + 0.062 * f,
            0.006,
            side=side,
        )

        # 3D rounded pectoral paddle (Material Slot 1, BLEND)
        # Anchors tightly along the exact local flank contour at f=0, then flares cleanly outside
        # the plump flank along the entire span so the root never clips inside the body or reads detached.
        def pect_radius(f: float, j: int, x: float, y: float, x0: float, y0: float) -> float:
            root_surf = body_flank_half_width(x0, y0)
            local_surf = body_flank_half_width(x, y)
            if f <= 1e-6:
                return root_surf - 0.003
            # Gentle camber without heavy ventral inward cupping
            camber = -0.014 * ((j - 7.0) / 7.0) ** 2 * f
            flare = root_surf + 0.014 * smoothstep(0.0, 0.25, f) + 0.138 * f + 0.010 * math.sin(math.pi * f) + camber
            min_clear = local_surf + 0.016 * smoothstep(0.0, 0.22, f) + 0.036 * f
            return max(flare, min_clear)

        fan(
            PECT_ROOT_POLY,
            PECT_PADDLE,
            pect_radius,
            0.0032,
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
        norm_node.inputs["Strength"].default_value = 0.58
        sep = nt.nodes.new("ShaderNodeSeparateColor")

        nt.links.new(tex_b.outputs["Color"], bsdf.inputs["Base Color"])
        if blend:
            bsdf.inputs["Alpha"].default_value = 0.88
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

    # Build 11-bone canonical armature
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
        eb.tail = (px + side * 0.11, PECT_ROOT_Y + 0.28, PECT_ROOT_Z - 0.01)
        eb.align_roll(Vector((0.0, 0.0, 1.0)))
        eb.parent = ebs["spine_1"]
        eb.use_connect = False
        ebs[name] = eb

    eb_jaw = arm_data.edit_bones.new("jaw")
    eb_jaw.head = tuple(JAW_PIVOT_BL)
    eb_jaw.tail = (0.0, -1.00, elevation(432.0))
    eb_jaw.align_roll(Vector((0.0, 0.0, 1.0)))
    eb_jaw.parent = ebs["spine_0"]
    eb_jaw.use_connect = False
    ebs["jaw"] = eb_jaw

    for name, side in (("operculum_L", 1.0), ("operculum_R", -1.0)):
        eb = arm_data.edit_bones.new(name)
        eb.head = (side * OPERC_PIVOT_X, OPERC_PIVOT_Y, OPERC_PIVOT_Z)
        eb.tail = (side * (OPERC_PIVOT_X + 0.01), OPERC_PIVOT_Y + 0.16, OPERC_PIVOT_Z)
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
    """Author a lively, authentic clownfish waddling subcarangiform swim loop (48 frames @ 24 fps)."""
    arm_obj.animation_data_create()
    bpy.context.scene.render.fps = FPS
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="POSE")
    for pb in arm_obj.pose.bones:
        pb.rotation_mode = "QUATERNION"

    swim_action = bpy.data.actions.new(name=SWIM_CLIP_NAME)
    swim_action.use_fake_user = True
    arm_obj.animation_data.action = swim_action

    # Lively Amphiprion ocellaris waddle: slight rhythmic head counter-yaw + broad posterior undulation
    amps = [-2.4, 2.2, 6.8, 13.5, 22.0, 31.0]
    lags = [1.55, 0.35, 0.92, 1.54, 2.20, 2.92]
    for frame in range(SWIM_FRAMES + 1):
        phase = 2.0 * math.pi * (frame / SWIM_FRAMES)
        cum = []
        for amp, lag in zip(amps, lags):
            cycle = 2.0 * phase - lag
            cum.append(math.radians(amp) * math.sin(cycle))
        rels = [cum[0]] + [cum[i] - cum[i - 1] for i in range(1, 6)]
        for i, bn in enumerate(SPINE_NAMES):
            pb = arm_obj.pose.bones[bn]
            pb.rotation_quaternion = _world_axis_quat_for_bone(arm_obj, bn, Vector((0, 0, 1)), rels[i])
            pb.keyframe_insert(data_path="rotation_quaternion", frame=frame)

        # Outward-only rounded pectoral rowing with alternating clownfish scull
        for bn, side in (("pectoral_L", 1.0), ("pectoral_R", -1.0)):
            row = 2.0 * phase + (0.0 if side > 0 else 0.72)
            sweep = math.radians(6.0 + 22.0 * (0.5 - 0.5 * math.cos(row)))
            feather = math.radians(10.0 * math.sin(row))
            pb = arm_obj.pose.bones[bn]
            q_s = _world_axis_quat_for_bone(arm_obj, bn, Vector((0, 0, 1)), -side * sweep)
            q_f = _world_axis_quat_for_bone(arm_obj, bn, Vector((0, 1, 0)), side * feather)
            q_l = _world_axis_quat_for_bone(arm_obj, bn, Vector((1, 0, 0)), 0.12 * math.sin(row))
            pb.rotation_quaternion = q_s @ q_l @ q_f
            pb.keyframe_insert(data_path="rotation_quaternion", frame=frame)

        # Subtle living buccal & opercular breathing
        breath = 2.0 * phase
        jaw_rad = math.radians(2.8) * (0.5 - 0.5 * math.cos(breath))
        pb_j = arm_obj.pose.bones["jaw"]
        pb_j.rotation_quaternion = _world_axis_quat_for_bone(arm_obj, "jaw", Vector((1, 0, 0)), jaw_rad)
        pb_j.keyframe_insert(data_path="rotation_quaternion", frame=frame)
        operc_rad = math.radians(3.4) * (0.5 - 0.5 * math.cos(breath - math.pi * 0.5))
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
            "attribution": "Original $0 sculpted, rigged, and animated Ocellaris clownfish (Amphiprion ocellaris) authored in Blender 5.2.3 LTS with PBR maps derived from the original AQ-70.9 studio profile.",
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
            "normalTexture": {"index": 1, "scale": 0.58},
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
                    "baseColorFactor": [1, 1, 1, 0.88],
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
        "asset": {"version": "2.0", "generator": "Aquarium Blender Ocellaris Clownfish Builder (reef-asset-v1)"},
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
    scene.cycles.samples = 10
    scene.cycles.use_denoising = True
    scene.render.threads_mode = "FIXED"
    scene.render.threads = 4
    world = bpy.data.worlds.new("Clownfish_Studio_World")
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


def render_inspections_and_thumbnail(arm_obj: bpy.types.Object, mesh_obj: bpy.types.Object, swim_action: bpy.types.Action) -> dict:
    SCRATCH_DIR.mkdir(parents=True, exist_ok=True)
    PUBLIC_FISH_DIR.mkdir(parents=True, exist_ok=True)
    setup_studio(Vector((0.0, 0.0, 0.0)), 1.0)
    scene = bpy.context.scene
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"

    # 1. Profile render at rest (frame 0)
    arm_obj.animation_data.action = swim_action
    scene.frame_set(0)
    cam = _make_cam(Vector((-3.3, 0.0, 0.04)), Vector((0.0, 0.0, 0.0)), lens=52.0)
    scene.render.resolution_x, scene.render.resolution_y = 900, 600
    scene.render.film_transparent = False
    prof_png = SCRATCH_DIR / f"{SPECIES_ID}-profile.png"
    scene.render.filepath = str(prof_png)
    bpy.ops.render.render(write_still=True)

    # 2. Profile render at peak pectoral stroke (frame 12) to inspect flank bar & fin attachment during sweep
    scene.frame_set(12)
    stroke_png = SCRATCH_DIR / f"{SPECIES_ID}-stroke-profile.png"
    scene.render.filepath = str(stroke_png)
    bpy.ops.render.render(write_still=True)

    # 3. Orthographic bind-pose transparent picker thumbnail
    thumb_png = SCRATCH_DIR / f"{SPECIES_ID}-thumbnail.png"
    arm_obj.data.pose_position = "REST"
    cam.location = Vector((-3.4, 0, 0))
    cam.rotation_euler = Vector((1, 0, 0)).to_track_quat("-Z", "Y").to_euler()
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = WIDTH / HALF_LEN * 0.96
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

    # 4. 3/4 Head + pectoral close-up (verifies eye, lips, operculum, fin attachment & restored middle bar)
    scene.render.film_transparent = False
    scene.render.resolution_x, scene.render.resolution_y = 720, 540
    scene.frame_set(12)
    cam.location = Vector((-1.35, -1.45, 0.22))
    cam.rotation_euler = (Vector((0.0, -0.42, -0.04)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    head_png = SCRATCH_DIR / f"{SPECIES_ID}-head-closeup.png"
    scene.render.filepath = str(head_png)
    bpy.ops.render.render(write_still=True)

    # 5. Rear-3/4 close-up showing the reconstructed middle white bar behind the extended pectoral fin
    cam.location = Vector((-1.55, 0.95, 0.14))
    cam.rotation_euler = (Vector((-0.10, -0.25, -0.05)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    rear34_png = SCRATCH_DIR / f"{SPECIES_ID}-pectoral-bar-closeup.png"
    scene.render.filepath = str(rear34_png)
    bpy.ops.render.render(write_still=True)

    # 6. Top-down view at frame 12 (verifies outward-only pectoral rowing & smooth fusiform body width)
    cam.location = Vector((0.0, -0.1, 3.2))
    cam.rotation_euler = (Vector((0.0, 0.0, 0.0)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    top_png = SCRATCH_DIR / f"{SPECIES_ID}-topdown.png"
    scene.render.filepath = str(top_png)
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
        "renders": [str(prof_png), str(stroke_png), str(thumb_png), str(head_png), str(rear34_png), str(top_png)],
    }


def main() -> None:
    clear_scene()
    base_path, norm_path, orm_path = generate_pbr_maps(TEX_DIR)
    verts, tris, uvs, weights, mat_idx = build_clownfish_geometry()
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
        recipe_str = "blender --background --python src/rendering/modeling/build_fish_ocellaris_clownfish.py"
        glb_meta = repack_canonical_glb(
            swim_glb,
            [FISH_ASSETS_DIR / f"{SPECIES_ID}.glb", OVERRIDES_DIR / f"{SPECIES_ID}.glb"],
            base_path,
            norm_path,
            orm_path,
            recipe_str,
        )

    render_meta = render_inspections_and_thumbnail(arm_obj, mesh_obj, swim_action)

    for img in bpy.data.images:
        if img.packed_file:
            img.filepath = "//" + str(Path(img.filepath).relative_to(BLEND_DIR))
    BLEND_DIR.mkdir(parents=True, exist_ok=True)
    blend_path = BLEND_DIR / f"{SPECIES_ID}.blend"
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(blend_path), compress=False)

    dims = glb_meta["dimensionsM"]
    measured_h_to_l = round(dims[1] / dims[2], 6)
    ref_h_to_l = (688.0 - 108.0) / (1143.0 - 72.0)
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
            "source": "AQ-70.9 original studio profile, including extended fins",
            "sourceUrl": "https://github.com/ryantrappy/aquarium-homepage/blob/main/docs/asset-evidence/aq70-9/originals/ocellaris-clownfish.png",
            "referenceHeightToLength": round(ref_h_to_l, 6),
            "measuredHeightToLength": measured_h_to_l,
            "relativeDeviationPct": round(abs(measured_h_to_l - ref_h_to_l) / ref_h_to_l * 100.0, 2),
        },
    }
    OVERRIDES_DIR.mkdir(parents=True, exist_ok=True)
    insp_path = OVERRIDES_DIR / f"fish-{SPECIES_ID}-inspection.json"
    insp_path.write_text(json.dumps(inspection, indent=2) + "\n", encoding="utf-8")

    summary = {
        "glb": glb_meta,
        "thumbnail": render_meta,
        "inspection": str(insp_path),
        "blend": str(blend_path),
        "pectoralRootGlTF": [PECT_ROOT_X, PECT_ROOT_Z, -PECT_ROOT_Y],
    }
    print("OCELLARIS_CLOWNFISH_BUILT " + json.dumps(summary, indent=2), flush=True)


if __name__ == "__main__":
    main()
