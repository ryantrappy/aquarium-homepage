"""Build the canonical AQ-70.10 photorealistic Banggai cardinalfish (Pterapogon kauderni) in Blender 5.2.3 LTS.

Authoritative, 100% original ($0) sculpted 3D mesh from the project-original studio lateral
profile (`docs/asset-evidence/aq70-10/originals/banggai-cardinalfish.png`):
- Laterally compressed diamond cardinalfish silhouette with large glossy convex nocturnal eyes,
  upturned buccal jaw & oral cavity, sculpted silver opercula, tall spiny first dorsal fin,
  sweeping banner second dorsal & anal fins, deeply forked swallowtail caudal fin studded with
  pearlescent dots, paired black-and-white spotted pelvic fins, and separate `BLEND` translucent
  3D pectoral paddles over a seamlessly reconstructed barred silver flank.
- 11-bone canonical rig (`spine_0..5`, `pectoral_L/R`, `jaw`, `operculum_L/R`) with rotation-only
  `banggai_banner_hover_swim` clip.
- 1024x683 4:4:4 JPEG BaseColor + 603x402 PNG Normal + 603x402 PNG ORM (`0.06` eye cornea
  roughness).
- Persists packed uncompressed `.blend`, canonical runtime & override GLB, inspection JSON, and
  600x400 transparent orthographic Cycles WebP thumbnail.

Run with:
  /Applications/Blender.app/Contents/MacOS/Blender --background --python src/rendering/modeling/build_fish_banggai_cardinalfish.py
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
from mathutils import Euler, Quaternion, Vector

REPO_ROOT = Path(__file__).resolve().parents[3]
SPECIES_ID = "banggai-cardinalfish"
CLIP_NAME = "banggai_banner_hover_swim"

PROFILE = REPO_ROOT / "docs" / "asset-evidence" / "aq70-10" / "originals" / f"{SPECIES_ID}.png"
BLEND_OUT = REPO_ROOT / "src" / "rendering" / "assets" / "splat-fish" / "blend" / f"{SPECIES_ID}.blend"
TEX_DIR = REPO_ROOT / "src" / "rendering" / "assets" / "splat-fish" / "blend" / f"{SPECIES_ID}-textures"
RUNTIME_GLB = REPO_ROOT / "src" / "rendering" / "assets" / "fish" / f"{SPECIES_ID}.glb"
OVERRIDE_GLB = REPO_ROOT / "src" / "rendering" / "assets" / "splat-fish" / "overrides" / f"{SPECIES_ID}.glb"
INSPECTION_JSON = REPO_ROOT / "src" / "rendering" / "assets" / "splat-fish" / "overrides" / f"fish-{SPECIES_ID}-inspection.json"
THUMB_WEBP = REPO_ROOT / "public" / "fish" / f"{SPECIES_ID}.webp"
RENDER_DIR = Path(tempfile.gettempdir()) / "aq70-10-renders"

WIDTH, HEIGHT = 1206, 804
X_MIN, X_MAX = 108.0, 1097.0
SPAN = X_MAX - X_MIN
Y_MID = 402.0

EYE_X, EYE_Y = 982.0, 386.0
EYE_RADIUS_PX = 44.0


def station(x: float) -> float:
    return 1.0 - 2.0 * (x - X_MIN) / SPAN


def elevation(y: float) -> float:
    return 2.0 * (Y_MID - y) / SPAN


SPINE_NAMES = [f"spine_{i}" for i in range(6)]
JOINT_NAMES = SPINE_NAMES + ["pectoral_L", "pectoral_R", "jaw", "operculum_L", "operculum_R"]
SPINE_Y = [-0.88, -0.50, -0.14, 0.22, 0.56, 0.84]

PECT_ROOT_X = 0.138
PECT_ROOT_Y = station(830.0)
PECT_ROOT_Z = elevation(482.0)

JAW_PIVOT_BL = (0.0, station(1002.0), elevation(486.0))
OPERC_PIVOT_X = 0.122
OPERC_PIVOT_Y = station(904.0)
OPERC_PIVOT_Z = elevation(432.0)


def sha256_file(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def smoothstep(edge0: float, edge1: float, value: float) -> float:
    if edge0 == edge1:
        return 1.0 if value >= edge1 else 0.0
    t = max(0.0, min(1.0, (value - edge0) / (edge1 - edge0)))
    return t * t * (3.0 - 2.0 * t)


def np_smoothstep(edge0: float, edge1: float, value: np.ndarray) -> np.ndarray:
    t = np.clip((value - edge0) / (edge1 - edge0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def write_png(path: Path, rgb: np.ndarray) -> None:
    pixels = np.clip(np.round(rgb * 255.0), 0, 255).astype(np.uint8)
    h, w, _ = pixels.shape
    raw = b"".join(b"\x00" + pixels[row].tobytes() for row in range(h))

    def chunk(kind: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data) & 0xFFFFFFFF)

    ihdr = struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)
    path.write_bytes(
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", ihdr)
        + chunk(b"IDAT", zlib.compress(raw, 9))
        + chunk(b"IEND", b"")
    )


def clear_scene() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    if not bpy.context.scene.collection:
        col = bpy.data.collections.new("Collection")
        bpy.context.scene.collection.children.link(col)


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

    # Erode 2px inside opaque silhouette before dilating outward so zero white studio fringe bleeds onto thin banners
    filled = alpha_src > 0.96
    for _ in range(2):
        eroded = filled.copy()
        for axis, step in ((0, 1), (0, -1), (1, 1), (1, -1)):
            eroded &= np.roll(filled, step, axis)
        filled = eroded
    rgb[~filled] = (0.14, 0.14, 0.16)
    for _ in range(24):
        for axis, step in ((0, 1), (0, -1), (1, 1), (1, -1)):
            fringe = ~filled & np.roll(filled, step, axis)
            rgb[fringe] = np.roll(rgb, step, axis)[fringe]
            filled |= fringe

    # 1. Copy delicate translucent silvery pectoral paddle into top-left free UV island (y: 10..160, x: 10..245)
    # Source paddle spans y in [400, 550], x in [625, 860] (150 x 235)
    rgb[10:160, 10:245] = rgb[400:550, 625:860]

    # 2. Seamlessly reconstruct the vertically barred & pearled silver flank behind the pectoral fin!
    # Sample clean upper flank directly above (folded in y in [280, 398]) at matching x so the
    # vertical black bars & white pearl stripes align continuously!
    src_x = np.clip(x + 3, 620, 862).astype(np.int32)
    src_y = (280 + np.abs(((y - 280) % 210) - 105)).astype(np.int32)
    flank = rgb[src_y, src_x].copy()
    socket = np.exp(-((x - 826.0) / 30.0) ** 2 - ((y - 482.0) / 36.0) ** 2)
    flank *= (1.0 - 0.10 * socket[:, :, None])

    dx_p = x - 832.0
    dy_p = y - 482.0
    along = -0.97 * dx_p - 0.22 * dy_p
    perp = 0.22 * dx_p - 0.97 * dy_p
    half_w = np.interp(along, [-22, 0, 48, 104, 158, 192, 210], [0, 36, 56, 62, 54, 30, 0])
    pect_mask = (
        np_smoothstep(-4.0, 14.0, half_w - np.abs(perp - 2.0))
        * np_smoothstep(-18.0, 6.0, along)
        * np_smoothstep(212.0, 184.0, along)
    )
    rgb = rgb + (flank - rgb) * pect_mask[:, :, None]

    # 3. Mouth lining in top-right free island (y: 20..90, x: 980..1120)
    depth = np.linspace(0, 1, 140)
    rgb[20:90, 980:1120] = np.array([0.12, 0.11, 0.13]) + (1.0 - depth[None, :, None]) ** 2.0 * np.array([0.36, 0.34, 0.36])

    # 4. Normal & ORM maps (603 x 402)
    luma = rgb.reshape(HEIGHT // 2, 2, WIDTH // 2, 2, 3).mean(axis=(1, 3)) @ np.array([0.30, 0.56, 0.14])
    xs2, ys2 = x[::2, ::2], y[::2, ::2]
    eye_dist = np.hypot(xs2 - EYE_X, ys2 - EYE_Y)
    eye_cornea = np_smoothstep(40.0, 26.0, eye_dist)
    eye_ring = np.exp(-((eye_dist - 44.0) / 8.0) ** 2)

    dy, dx = np.gradient(luma)
    strength = 1.35 * (1.0 - eye_cornea)
    normal = np.stack((-dx * strength, dy * strength, np.ones_like(dx)), axis=-1)
    normal /= np.linalg.norm(normal, axis=-1, keepdims=True)

    # Silvery platinum scales carry subtle pearlescent glint without specular blowout; eye cornea stays glass-smooth (0.06)
    silver_mask = np_smoothstep(0.42, 0.72, luma) * (1.0 - eye_cornea)
    roughness = (0.42 - 0.12 * luma) * (1.0 - eye_cornea) + 0.06 * eye_cornea
    metallic = 0.06 * silver_mask
    ao = np.clip(1.0 - 0.10 * socket[::2, ::2] - 0.08 * eye_ring, 0.72, 1.0)
    orm = np.stack((ao, roughness, metallic), axis=-1)

    bake = bpy.data.images.new("Banggai_Color", width=WIDTH, height=HEIGHT, float_buffer=True)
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


# Snout-to-peduncle body cross-sections: (x, crown_y, belly_y, half_width)
SECTIONS = np.array([
    (1096, 404, 434, 0.002),
    (1084, 376, 464, 0.028),
    (1062, 344, 496, 0.058),
    (1030, 316, 524, 0.088),
    (988,  290, 542, 0.112),
    (936,  268, 554, 0.130),
    (876,  254, 566, 0.144),
    (810,  250, 572, 0.150),
    (742,  250, 570, 0.148),
    (674,  256, 564, 0.138),
    (610,  276, 546, 0.120),
    (552,  316, 502, 0.094),
    (494,  336, 470, 0.072),
    (438,  342, 464, 0.056),
    (384,  344, 462, 0.040),
    (340,  346, 464, 0.022),
    (310,  354, 456, 0.008),
    (296,  360, 450, 0.002),
])[::-1]


def build_banggai_geometry():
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
        1096, 1092, 1084, 1072, 1060, 1046, 1030, 1012, 992, 970, 944,
        914, 882, 848, 812, 776, 740, 704, 668, 634, 600, 566, 534, 502,
        470, 440, 410, 382, 356, 332, 312, 296,
    ]
    upper_steps, lower_steps = 16, 9
    lip: dict[int, list[tuple[int, int]]] = {}
    midline: dict[tuple[int, bool], int] = {}

    for side, suffix in ((1, "L"), (-1, "R")):
        previous = None
        lip[side] = []
        for idx, x in enumerate(xs):
            crown, belly, half = (float(np.interp(x, SECTIONS[:, 0], SECTIONS[:, c])) for c in (1, 2, 3))
            mid = 0.5 * (crown + belly)
            span = max(0.5 * (belly - crown), 1.0)
            # Crisp upturned cardinalfish mouth cleft ending cleanly at x=1016
            split = float(np.interp(x, [1016.0, 1058.0, 1096.0], [462.0, 442.0, 422.0]))
            mouth = x >= 1016.0 and crown < split < belly

            def lateral_w(y: float) -> float:
                eta = max(-1.0, min(1.0, (y - mid) / span))
                w = half * (1.0 - eta * eta) ** 0.46 * (1.0 - 0.08 * eta)
                if 1016.0 <= x <= 1096.0 and y > split - 18.0:
                    w = max(w, 0.015 + 0.036 * smoothstep(1096.0, 1016.0, x))
                d_eye = math.hypot(x - EYE_X, y - EYE_Y)
                if d_eye < EYE_RADIUS_PX * 1.15:
                    w += 0.028 * math.cos(0.5 * math.pi * min(1.0, d_eye / (EYE_RADIUS_PX * 1.15))) ** 1.35
                gill = float(np.interp(y, [320.0, 385.0, 455.0, 515.0, 550.0], [862.0, 868.0, 892.0, 926.0, 954.0]))
                if 320.0 < y < 552.0:
                    dg = (x - gill) / 26.0
                    w += 0.008 * math.exp(-dg * dg) * (1.0 if dg > 0.0 else -0.75) * math.sin(math.pi * (y - 320.0) / 232.0)
                return max(0.0, w)

            def skin_for(y: float, jaw_part: bool) -> dict[str, float]:
                if jaw_part:
                    return hinged("jaw", smoothstep(1014.0, 1044.0, x))
                gill = float(np.interp(y, [320.0, 385.0, 455.0, 515.0, 550.0], [862.0, 868.0, 892.0, 926.0, 954.0]))
                if 846.0 <= x <= 966.0 and 325.0 <= y <= 548.0:
                    op = smoothstep(846.0, 888.0, x) * smoothstep(966.0, 928.0, x)
                    op *= smoothstep(325.0, 360.0, y) * smoothstep(548.0, 514.0, y)
                    if op > 0.02 and x >= gill - 10.0:
                        return hinged("operculum_" + suffix, 0.80 * op)
                return spine_weights(station(x))

            row: list[int] = []
            if mouth:
                y_up = np.linspace(crown, split, upper_steps)
                y_dn = np.linspace(split, belly, lower_steps)
                for j, y in enumerate(y_up):
                    if j == 0:
                        v = midline.setdefault((idx, True), point(x, float(y), 0.0, skin_for(float(y), False)))
                    else:
                        v = point(x, float(y), side * lateral_w(float(y)), skin_for(float(y), False))
                    row.append(v)
                upper_lip = row[-1]
                for j, y in enumerate(y_dn):
                    if j == len(y_dn) - 1:
                        v = midline.setdefault((idx, False), point(x, float(y), 0.0, skin_for(float(y), True)))
                    else:
                        v = point(x, float(y), side * lateral_w(float(y)), skin_for(float(y), True))
                    row.append(v)
                lower_lip = row[upper_steps]
                lip[side].append((upper_lip, lower_lip))
            else:
                ys = np.linspace(crown, belly, upper_steps + lower_steps)
                for j, y in enumerate(ys):
                    if j == 0:
                        v = midline.setdefault((idx, True), point(x, float(y), 0.0, skin_for(float(y), False)))
                    elif j == len(ys) - 1:
                        v = midline.setdefault((idx, False), point(x, float(y), 0.0, skin_for(float(y), False)))
                    else:
                        v = point(x, float(y), side * lateral_w(float(y)), skin_for(float(y), False))
                    row.append(v)

            if previous is not None:
                if side > 0:
                    join(previous[:upper_steps], row[:upper_steps])
                    join(previous[upper_steps:], row[upper_steps:])
                    if not mouth:
                        join([previous[upper_steps - 1], previous[upper_steps]], [row[upper_steps - 1], row[upper_steps]])
                else:
                    join(row[:upper_steps], previous[:upper_steps])
                    join(row[upper_steps:], previous[upper_steps:])
                    if not mouth:
                        join([row[upper_steps - 1], row[upper_steps]], [previous[upper_steps - 1], previous[upper_steps]])
            previous = row

    # Recessed oral cavity for hinged jaw
    for side in (1, -1):
        upper_loop = [u for u, _ in lip[side]]
        lower_loop = [l for _, l in lip[side]]
        if not upper_loop:
            continue
        throat = point(996.0, 472.0, 0.0, {"spine_0": 1.0}, uv=(1105.0, 55.0))
        roof, floor = [], []
        for idx, (u_vi, l_vi) in enumerate(lip[side]):
            t = idx / max(1, len(lip[side]) - 1)
            ux, uy, uz = verts[u_vi]
            lx, ly, lz = verts[l_vi]
            uv_in = (990.0 + 115.0 * t, 38.0 + 34.0 * t)
            roof.append(point(1090.0 - 82.0 * t, 428.0 + 38.0 * t, 0.45 * ux, {"spine_0": 1.0}, uv=uv_in))
            floor.append(point(1090.0 - 82.0 * t, 436.0 + 36.0 * t, 0.45 * lx, hinged("jaw", 0.65 * (1.0 - t)), uv=uv_in))
        if side > 0:
            join(upper_loop, roof)
            join(floor, lower_loop)
            for a, b in zip(roof, roof[1:]):
                tris.append((a, b, throat)); mat_idx.append(0)
            for a, b in zip(floor, floor[1:]):
                tris.append((b, a, throat)); mat_idx.append(0)
        else:
            join(roof, upper_loop)
            join(lower_loop, floor)
            for a, b in zip(roof, roof[1:]):
                tris.append((b, a, throat)); mat_idx.append(0)
            for a, b in zip(floor, floor[1:]):
                tris.append((a, b, throat)); mat_idx.append(0)

    def fan(root, edge, offset, thick: float, layers: int = 9, paddle: str | None = None, side: int = 1):
        surfaces = []
        for face in (1, -1):
            grid = []
            for k in range(layers):
                f = k / (layers - 1)
                row = []
                for j, ((rx, ry), (ex, ey)) in enumerate(zip(root, edge)):
                    x = rx + (ex - rx) * f
                    y = ry + (ey - ry) * f
                    w = thick * (1.0 - 0.85 * f) * (0.28 + 0.72 * math.sin(math.pi * j / (len(edge) - 1)))
                    lat = side * offset(f, j) + face * w
                    skin = None
                    uv = (x, y)
                    if paddle:
                        # Map onto top-left pectoral island (source [625..860, 400..550] -> [10..245, 10..160])
                        uv = (x - 625.0 + 10.0, y - 400.0 + 10.0)
                        pf = smoothstep(0.03, 0.28, f)
                        skin = {"spine_1": 1.0 - pf, paddle: pf}
                    row.append(point(x, y, lat, skin, uv=uv))
                if grid:
                    join(grid[-1], row, int(bool(paddle)))
                grid.append(row)
            surfaces.append(grid)
        for a, b in (surfaces, [list(zip(*grid)) for grid in surfaces]):
            for i in (0, -1):
                join(a[i], b[i], int(bool(paddle)))

    # 1. Tall spiky First Dorsal Fin
    dorsal1 = [
        (866, 254), (842, 188), (806, 128), (766, 94), (752, 100),
        (756, 150), (750, 206), (742, 248),
    ]
    dorsal1_root = [
        (862.0 - 15.0 * i, 268.0) for i in range(len(dorsal1))
    ]
    fan(dorsal1_root, dorsal1, lambda f, j: 0.0, 0.009)

    # 2. Iconic sweeping Banner Second Dorsal Fin (tightly following the curved pearl-spotted plume)
    dorsal2 = [
        (700, 252), (656, 198), (602, 146), (540, 102), (474, 72),
        (404, 56), (346, 52), (402, 68), (460, 96), (506, 134),
        (534, 182), (528, 236), (516, 282), (546, 304), (596, 284),
    ]
    dorsal2_root = [
        (696.0 - 8.2 * i, float(np.interp(696.0 - 8.2 * i, SECTIONS[:, 0], SECTIONS[:, 1])) + 16.0)
        for i in range(len(dorsal2))
    ]
    fan(dorsal2_root, dorsal2, lambda f, j: 0.0, 0.010, layers=10)

    # 3. Matching sweeping Banner Anal Fin
    anal = [
        (652, 558), (614, 622), (566, 682), (506, 726), (440, 748),
        (404, 754), (458, 718), (502, 664), (512, 602), (496, 538),
        (484, 490), (508, 474), (554, 502),
    ]
    anal_root = [
        (648.0 - 8.6 * i, float(np.interp(648.0 - 8.6 * i, SECTIONS[:, 0], SECTIONS[:, 2])) - 16.0)
        for i in range(len(anal))
    ]
    fan(anal_root, anal, lambda f, j: 0.0, 0.010, layers=10)

    # 4. Deeply Forked Swallowtail Caudal Fin
    caudal = [
        (388, 344), (326, 306), (254, 268), (182, 240), (124, 238),
        (114, 254), (158, 294), (212, 340), (260, 386), (272, 408),
        (250, 444), (202, 496), (154, 546), (146, 568), (194, 568),
        (262, 530), (332, 490), (388, 460),
    ]
    fan(
        [(366.0, 354.0 + 98.0 * i / (len(caudal) - 1)) for i in range(len(caudal))],
        caudal,
        lambda f, j: 0.0,
        0.013,
        layers=10,
    )

    for side, suffix in ((1, "L"), (-1, "R")):
        # Black-and-white spotted sweeping pelvic fins
        pelvic = [
            (850, 566), (826, 636), (784, 698), (738, 740), (700, 752),
            (694, 716), (704, 662), (722, 606), (754, 570), (796, 564),
        ]
        fan(
            [(846.0 - i * 6.0, 558.0) for i in range(len(pelvic))],
            pelvic,
            lambda f, j: 0.022 + 0.050 * f,
            0.0045,
            side=side,
        )
        # Translucent silvery pectoral paddle (Material Slot 1, BLEND)
        # Stays cleanly inside the translucent ray membrane (right of the vertical black bar at x~660!)
        paddle = [
            (832, 456), (796, 438), (750, 424), (704, 422), (674, 438),
            (672, 470), (688, 504), (722, 524), (766, 528), (802, 520),
            (818, 506),
        ]
        n_pad = len(paddle)
        fan(
            [(834.0 - 1.2 * i, 458.0 + 4.4 * i) for i in range(n_pad)],
            paddle,
            lambda f, j: PECT_ROOT_X + (0.118 - 0.036 * ((j - 5) / 6.0) ** 2) * f + 0.008 * math.sin(math.pi * f),
            0.0035,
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
        norm_node.inputs["Strength"].default_value = 0.54
        sep = nt.nodes.new("ShaderNodeSeparateColor")

        nt.links.new(tex_b.outputs["Color"], bsdf.inputs["Base Color"])
        if blend:
            bsdf.inputs["Alpha"].default_value = 0.62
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
        eb.tail = (px + side * 0.08, PECT_ROOT_Y + 0.24, PECT_ROOT_Z + 0.03)
        eb.align_roll(Vector((0.0, 0.0, 1.0)))
        eb.parent = ebs["spine_1"]
        eb.use_connect = False
        ebs[name] = eb

    eb_jaw = arm_data.edit_bones.new("jaw")
    eb_jaw.head = tuple(JAW_PIVOT_BL)
    eb_jaw.tail = (0.0, -1.00, elevation(424.0))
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


def build_swim_clip(arm_obj: bpy.types.Object) -> bpy.types.Action:
    scene = bpy.context.scene
    scene.render.fps = 24
    scene.frame_start = 1
    scene.frame_end = 25

    action = bpy.data.actions.new(name=CLIP_NAME)
    arm_obj.animation_data_create()
    arm_obj.animation_data.action = action

    # Calm hovering banner-cardinalfish gait: poised body, gentle caudal sway, rhythmic pectoral sculling
    spine_amps = [0.010, 0.024, 0.048, 0.082, 0.128, 0.174]
    spine_phases = [0.0, -0.55, -1.15, -1.75, -2.35, -2.95]

    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="POSE")
    for pb in arm_obj.pose.bones:
        pb.rotation_mode = "QUATERNION"

    for frame in range(1, 26):
        t = (frame - 1) / 24.0
        tau = 2.0 * math.pi * t
        for i, name in enumerate(SPINE_NAMES):
            pb = arm_obj.pose.bones[name]
            pb.rotation_quaternion = Euler((0.0, 0.0, spine_amps[i] * math.sin(tau + spine_phases[i])), "XYZ").to_quaternion()
            pb.keyframe_insert(data_path="rotation_quaternion", frame=frame)

        for name, sgn, ph in (("pectoral_L", 1.0, 0.0), ("pectoral_R", -1.0, 0.45)):
            pb = arm_obj.pose.bones[name]
            sweep = sgn * (0.05 + 0.16 * math.sin(tau + ph))
            lift = 0.07 * math.cos(tau + ph)
            q_sw = _world_axis_quat_for_bone(arm_obj, name, Vector((0.0, 0.0, 1.0)), sweep)
            q_lf = _world_axis_quat_for_bone(arm_obj, name, Vector((0.0, 1.0, 0.0)), lift)
            pb.rotation_quaternion = (q_sw @ q_lf).normalized()
            pb.keyframe_insert(data_path="rotation_quaternion", frame=frame)

        jaw_open = 0.016 * (0.5 - 0.5 * math.cos(tau))
        arm_obj.pose.bones["jaw"].rotation_quaternion = _world_axis_quat_for_bone(
            arm_obj, "jaw", Vector((-1.0, 0.0, 0.0)), jaw_open
        )
        arm_obj.pose.bones["jaw"].keyframe_insert(data_path="rotation_quaternion", frame=frame)

        gill_flare = 0.022 * (0.5 - 0.5 * math.cos(tau - 0.8))
        for name, sgn in (("operculum_L", 1.0), ("operculum_R", -1.0)):
            arm_obj.pose.bones[name].rotation_quaternion = _world_axis_quat_for_bone(
                arm_obj, name, Vector((0.0, 0.0, 1.0)), sgn * gill_flare
            )
            arm_obj.pose.bones[name].keyframe_insert(data_path="rotation_quaternion", frame=frame)

    for pb in arm_obj.pose.bones:
        pb.rotation_quaternion = Quaternion((1.0, 0.0, 0.0, 0.0))
    bpy.ops.object.mode_set(mode="OBJECT")
    return action


def export_and_package_glb(arm_obj: bpy.types.Object, mesh_obj: bpy.types.Object, base_path: Path, norm_path: Path, orm_path: Path) -> dict:
    raw_glb = RENDER_DIR / f"{SPECIES_ID}-raw.glb"
    RENDER_DIR.mkdir(parents=True, exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    arm_obj.select_set(True)
    mesh_obj.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.export_scene.gltf(
        filepath=str(raw_glb),
        export_format="GLB",
        use_selection=True,
        export_animations=True,
        export_animation_mode="ACTIONS",
        export_nla_strips=False,
        export_force_sampling=True,
        export_frame_step=1,
        export_rest_position_armature=True,
        export_skins=True,
        export_all_influences=False,
        export_texcoords=True,
        export_normals=True,
        export_tangents=False,
        export_materials="EXPORT",
        export_image_format="AUTO",
        export_yup=True,
    )

    jpeg_path = RENDER_DIR / f"{SPECIES_ID}-basecolor.jpg"
    cjpeg = shutil.which("cjpeg")
    if cjpeg:
        subprocess.run([cjpeg, "-quality", "90", "-sample", "1x1", "-optimize", "-outfile", str(jpeg_path), str(base_path)], check=True)
    else:
        subprocess.run(["sips", "-s", "format", "jpeg", "-s", "formatOptions", "90", str(base_path), "--out", str(jpeg_path)], check=True)

    raw = raw_glb.read_bytes()
    json_len = struct.unpack_from("<I", raw, 12)[0]
    doc = json.loads(raw[20:20 + json_len].decode("utf-8"))
    bin_off = 20 + json_len + 8
    bin_len = struct.unpack_from("<I", raw, 20 + json_len)[0]
    old_bin = raw[bin_off:bin_off + bin_len]

    assert len(doc["meshes"]) == 1 and len(doc["meshes"][0]["primitives"]) == 2
    p0, p1 = doc["meshes"][0]["primitives"]

    def read_acc(ai: int) -> np.ndarray:
        acc = doc["accessors"][ai]
        bv = doc["bufferViews"][acc["bufferView"]]
        start = bv.get("byteOffset", 0) + acc.get("byteOffset", 0)
        dt = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}[acc["componentType"]]
        nc = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}[acc["type"]]
        arr = np.frombuffer(old_bin, dtype=dt, count=acc["count"] * nc, offset=start).copy()
        return arr if nc == 1 else arr.reshape(acc["count"], nc)

    pos0, norm0, uv0 = read_acc(p0["attributes"]["POSITION"]), read_acc(p0["attributes"]["NORMAL"]), read_acc(p0["attributes"]["TEXCOORD_0"])
    jnt0, wgt0 = read_acc(p0["attributes"]["JOINTS_0"]).astype(np.uint8), read_acc(p0["attributes"]["WEIGHTS_0"]).astype(np.float32)
    idx0 = read_acc(p0["indices"]).astype(np.uint32)

    pos1, norm1, uv1 = read_acc(p1["attributes"]["POSITION"]), read_acc(p1["attributes"]["NORMAL"]), read_acc(p1["attributes"]["TEXCOORD_0"])
    jnt1, wgt1 = read_acc(p1["attributes"]["JOINTS_0"]).astype(np.uint8), read_acc(p1["attributes"]["WEIGHTS_0"]).astype(np.float32)
    idx1 = read_acc(p1["indices"]).astype(np.uint32) + len(pos0)

    all_pos = np.concatenate([pos0, pos1], axis=0).astype(np.float32)
    all_norm = np.concatenate([norm0, norm1], axis=0).astype(np.float32)
    all_uv = np.concatenate([uv0, uv1], axis=0).astype(np.float32)
    all_jnt = np.concatenate([jnt0, jnt1], axis=0).astype(np.uint8)
    all_wgt = np.concatenate([wgt0, wgt1], axis=0).astype(np.float32)

    ibms = read_acc(doc["skins"][0]["inverseBindMatrices"]).astype(np.float32)
    skin_nodes = doc["skins"][0]["joints"]
    name_to_node = {doc["nodes"][ni]["name"]: ni for ni in skin_nodes}
    ordered_skin_nodes = [name_to_node[n] for n in JOINT_NAMES]
    old_to_new_joint = {skin_nodes.index(ni): new_i for new_i, ni in enumerate(ordered_skin_nodes)}
    remapped_jnt = np.vectorize(lambda k: old_to_new_joint.get(int(k), 0))(all_jnt).astype(np.uint8)
    reordered_ibms = np.stack([ibms[skin_nodes.index(ni)] for ni in ordered_skin_nodes], axis=0).astype(np.float32)

    anim_in = doc["animations"][0]
    anim_tracks = []
    for ch in anim_in["channels"]:
        if ch["target"].get("path") != "rotation":
            continue
        node_idx = ch["target"]["node"]
        if node_idx not in ordered_skin_nodes:
            continue
        samp = anim_in["samplers"][ch["sampler"]]
        times = read_acc(samp["input"]).astype(np.float32)
        vals = read_acc(samp["output"]).astype(np.float32)
        vals /= np.maximum(1e-8, np.linalg.norm(vals, axis=-1, keepdims=True))
        anim_tracks.append((node_idx, times, vals))

    new_bin = bytearray()
    new_bvs: list[dict] = []
    new_accs: list[dict] = []

    def add_bv(raw_bytes: bytes, target: int | None = None) -> int:
        while len(new_bin) % 4 != 0:
            new_bin.append(0)
        bv = {"buffer": 0, "byteOffset": len(new_bin), "byteLength": len(raw_bytes)}
        if target is not None:
            bv["target"] = target
        new_bin.extend(raw_bytes)
        new_bvs.append(bv)
        return len(new_bvs) - 1

    def add_acc(arr: np.ndarray, comp_type: int, acc_type: str, target: int | None = None, minmax: bool = False) -> int:
        bv_i = add_bv(arr.tobytes(), target=target)
        acc = {"bufferView": bv_i, "componentType": comp_type, "count": int(arr.shape[0]), "type": acc_type}
        if minmax:
            if arr.ndim == 1:
                acc["min"] = [float(arr.min())]
                acc["max"] = [float(arr.max())]
            else:
                acc["min"] = [float(v) for v in arr.min(axis=0)]
                acc["max"] = [float(v) for v in arr.max(axis=0)]
        new_accs.append(acc)
        return len(new_accs) - 1

    acc_pos = add_acc(all_pos, 5126, "VEC3", target=34962, minmax=True)
    acc_norm = add_acc(all_norm, 5126, "VEC3", target=34962)
    acc_uv = add_acc(all_uv, 5126, "VEC2", target=34962)
    acc_jnt = add_acc(remapped_jnt, 5121, "VEC4", target=34962)
    acc_wgt = add_acc(all_wgt, 5126, "VEC4", target=34962)
    acc_idx0 = add_acc(idx0.astype(np.uint16), 5123, "SCALAR", target=34963)
    acc_idx1 = add_acc(idx1.astype(np.uint16), 5123, "SCALAR", target=34963)
    acc_ibm = add_acc(reordered_ibms, 5126, "MAT4")

    new_channels, new_samplers = [], []
    time_acc_cache: dict[bytes, int] = {}
    for node_idx, times, vals in anim_tracks:
        t_key = times.tobytes()
        if t_key not in time_acc_cache:
            time_acc_cache[t_key] = add_acc(times, 5126, "SCALAR", minmax=True)
        out_acc = add_acc(vals, 5126, "VEC4")
        s_idx = len(new_samplers)
        new_samplers.append({"input": time_acc_cache[t_key], "interpolation": "LINEAR", "output": out_acc})
        new_channels.append({"sampler": s_idx, "target": {"node": node_idx, "path": "rotation"}})

    bv_img_base = add_bv(jpeg_path.read_bytes())
    bv_img_norm = add_bv(norm_path.read_bytes())
    bv_img_orm = add_bv(orm_path.read_bytes())
    while len(new_bin) % 4 != 0:
        new_bin.append(0)

    bmin = [float(v) for v in all_pos.min(axis=0)]
    bmax = [float(v) for v in all_pos.max(axis=0)]
    dims = [round(bmax[i] - bmin[i], 6) for i in range(3)]
    script_sha = sha256_file(Path(__file__))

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
            "sourceSha256": script_sha,
            "recipe": f"blender --background --python src/rendering/modeling/build_fish_{SPECIES_ID.replace('-', '_')}.py",
            "attribution": "Original $0 sculpted, rigged, and animated Banggai cardinalfish (Pterapogon kauderni) authored in Blender 5.2.3 LTS with PBR maps derived from the original AQ-70.10 studio profile.",
        },
    }

    root_idx = doc["scenes"][0]["nodes"][0]
    doc["nodes"][root_idx].setdefault("extras", {})["reefAsset"] = reef_asset
    shared_attrs = {
        "POSITION": acc_pos, "NORMAL": acc_norm, "TEXCOORD_0": acc_uv,
        "JOINTS_0": acc_jnt, "WEIGHTS_0": acc_wgt,
    }
    mat_common = {
        "doubleSided": True,
        "normalTexture": {"index": 1, "scale": 0.54},
        "occlusionTexture": {"index": 2, "strength": 1.0},
    }
    new_doc = {
        "asset": {"version": "2.0", "generator": "Aquarium AQ-70.10 Blender 5.2.3 LTS builder"},
        "scene": 0,
        "scenes": doc["scenes"],
        "nodes": doc["nodes"],
        "skins": [{"inverseBindMatrices": acc_ibm, "joints": ordered_skin_nodes, "name": f"{SPECIES_ID}_Armature"}],
        "meshes": [{
            "name": f"{SPECIES_ID}_Geo",
            "primitives": [
                {"attributes": shared_attrs, "indices": acc_idx0, "material": 0, "mode": 4},
                {"attributes": shared_attrs, "indices": acc_idx1, "material": 1, "mode": 4},
            ],
        }],
        "materials": [
            {
                "name": f"{SPECIES_ID}_Mat",
                "alphaMode": "OPAQUE",
                "pbrMetallicRoughness": {
                    "baseColorTexture": {"index": 0},
                    "metallicRoughnessTexture": {"index": 2},
                    "metallicFactor": 1.0,
                    "roughnessFactor": 1.0,
                },
                **mat_common,
            },
            {
                "name": f"{SPECIES_ID}_pectoral_fin_Mat",
                "alphaMode": "BLEND",
                "pbrMetallicRoughness": {
                    "baseColorFactor": [1.0, 1.0, 1.0, 0.62],
                    "baseColorTexture": {"index": 0},
                    "metallicRoughnessTexture": {"index": 2},
                    "metallicFactor": 0.0,
                    "roughnessFactor": 1.0,
                },
                **mat_common,
            },
        ],
        "textures": [
            {"sampler": 0, "source": 0},
            {"sampler": 0, "source": 1},
            {"sampler": 0, "source": 2},
        ],
        "samplers": [{"magFilter": 9729, "minFilter": 9987, "wrapS": 33071, "wrapT": 33071}],
        "images": [
            {"bufferView": bv_img_base, "mimeType": "image/jpeg", "name": f"{SPECIES_ID}-basecolor"},
            {"bufferView": bv_img_norm, "mimeType": "image/png", "name": f"{SPECIES_ID}-normal"},
            {"bufferView": bv_img_orm, "mimeType": "image/png", "name": f"{SPECIES_ID}-orm"},
        ],
        "animations": [{"name": CLIP_NAME, "channels": new_channels, "samplers": new_samplers}],
        "accessors": new_accs,
        "bufferViews": new_bvs,
        "buffers": [{"byteLength": len(new_bin)}],
    }

    json_bytes = json.dumps(new_doc, separators=(",", ":")).encode("utf-8")
    while len(json_bytes) % 4 != 0:
        json_bytes += b" "
    total_len = 12 + 8 + len(json_bytes) + 8 + len(new_bin)
    glb_bytes = (
        struct.pack("<3I", 0x46546C67, 2, total_len)
        + struct.pack("<2I", len(json_bytes), 0x4E4F534A)
        + json_bytes
        + struct.pack("<2I", len(new_bin), 0x004E4942)
        + bytes(new_bin)
    )

    RUNTIME_GLB.parent.mkdir(parents=True, exist_ok=True)
    OVERRIDE_GLB.parent.mkdir(parents=True, exist_ok=True)
    RUNTIME_GLB.write_bytes(glb_bytes)
    OVERRIDE_GLB.write_bytes(glb_bytes)

    tri_count = (len(idx0) + len(idx1)) // 3
    bounds_box = {"min": [round(v, 6) for v in bmin], "max": [round(v, 6) for v in bmax]}
    ref_htl = (756.0 - 48.0) / SPAN
    meas_htl = round(dims[1] / dims[2], 6)
    inspection = {
        "extras": {"reefAsset": reef_asset},
        "rootTransform": {"translation": [0, 0, 0], "rotation": [0, 0, 0, 1], "scale": [1, 1, 1]},
        "boundsM": bounds_box,
        "primitives": [
            {
                "id": f"{SPECIES_ID.replace('-', '_')}_body",
                "role": "fish",
                "vertexCount": int(len(all_pos)),
                "boundsM": bounds_box,
                "material": {"vertexColors": False, "vertexAlpha": False, "aoSource": "texture"},
            }
        ],
        "sockets": [],
        "collisionParts": [],
        "silhouetteReference": {
            "source": "AQ-70.10 original studio profile, including extended fins",
            "sourceUrl": "https://github.com/ryantrappy/aquarium-homepage/blob/main/docs/asset-evidence/aq70-10/originals/banggai-cardinalfish.png",
            "referenceHeightToLength": ref_htl,
            "measuredHeightToLength": meas_htl,
            "relativeDeviationPct": round(abs(meas_htl / ref_htl - 1.0) * 100.0, 2),
        },
    }
    INSPECTION_JSON.write_text(json.dumps(inspection, indent=2) + "\n")

    return {
        "bytes": len(glb_bytes),
        "sha256": hashlib.sha256(glb_bytes).hexdigest(),
        "triangles": tri_count,
        "vertices": int(len(all_pos)),
        "boundsMin": bmin,
        "boundsMax": bmax,
        "dimensionsM": dims,
        "jointNames": JOINT_NAMES,
        "reefAsset": reef_asset,
    }


def render_studio_views_and_thumbnail(arm_obj: bpy.types.Object) -> dict:
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 36
    scene.cycles.use_denoising = True
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    scene.view_settings.exposure = 0.0

    world = bpy.data.worlds.new("StudioWorld")
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (0.04, 0.14, 0.22, 1.0)
    bg.inputs["Strength"].default_value = 0.72
    scene.world = world

    def add_light(name: str, loc: tuple[float, float, float], rot_deg: tuple[float, float, float], energy: float, size: float, color=(1.0, 1.0, 1.0)):
        ldata = bpy.data.lights.new(name=name, type="AREA")
        ldata.energy = energy
        ldata.size = size
        ldata.color = color
        lobj = bpy.data.objects.new(name, ldata)
        lobj.location = loc
        lobj.rotation_euler = tuple(math.radians(a) for a in rot_deg)
        scene.collection.objects.link(lobj)
        return lobj

    add_light("Key", (-2.4, -1.0, 2.2), (48, 0, -56), 175.0, 2.5, (1.0, 0.99, 0.97))
    add_light("Fill", (-2.6, 0.5, -1.4), (118, 0, -74), 85.0, 3.0, (0.90, 0.96, 1.0))
    add_light("Rim", (1.5, 0.8, 1.8), (58, 0, 135), 100.0, 2.0, (0.85, 0.95, 1.0))

    cam_data = bpy.data.cameras.new("StudioCam")
    cam_obj = bpy.data.objects.new("StudioCam", cam_data)
    scene.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    def aim_cam(loc: Vector, target: Vector, ortho_scale: float | None = None, lens: float = 75.0):
        cam_obj.location = loc
        direction = target - loc
        cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
        if ortho_scale is not None:
            cam_data.type = "ORTHO"
            cam_data.ortho_scale = ortho_scale
        else:
            cam_data.type = "PERSP"
            cam_data.lens = lens

    RENDER_DIR.mkdir(parents=True, exist_ok=True)
    renders = []

    scene.render.film_transparent = False
    scene.render.resolution_x = 900
    scene.render.resolution_y = 600
    aim_cam(Vector((-3.5, 0.0, 0.0)), Vector((0.0, 0.0, 0.0)), ortho_scale=2.32)
    p_profile = RENDER_DIR / f"{SPECIES_ID}-profile.png"
    scene.render.filepath = str(p_profile)
    bpy.ops.render.render(write_still=True)
    renders.append(str(p_profile))

    scene.render.film_transparent = True
    scene.render.resolution_x = 600
    scene.render.resolution_y = 400
    aim_cam(Vector((-3.5, 0.0, 0.0)), Vector((0.0, 0.0, 0.0)), ortho_scale=2.28)
    p_thumb_png = RENDER_DIR / f"{SPECIES_ID}-thumbnail.png"
    scene.render.filepath = str(p_thumb_png)
    bpy.ops.render.render(write_still=True)
    renders.append(str(p_thumb_png))

    subprocess.run(
        ["cwebp", "-resize", "600", "400", "-q", "90", "-alpha_q", "100", "-m", "6", "-metadata", "none", str(p_thumb_png), "-o", str(THUMB_WEBP)],
        check=True,
    )

    thumb_img = bpy.data.images.load(str(p_thumb_png), check_existing=False)
    tw, th = thumb_img.size
    buf = np.empty(tw * th * 4, dtype=np.float32)
    thumb_img.pixels.foreach_get(buf)
    bpy.data.images.remove(thumb_img)
    alpha = buf.reshape(th, tw, 4)[:, :, 3]
    cols = np.where(alpha.max(axis=0) > 0.2)[0]
    alpha_width_fraction = round(float(cols[-1] - cols[0] + 1) / float(tw), 6) if len(cols) else 0.0

    scene.render.film_transparent = False
    scene.render.resolution_x = 720
    scene.render.resolution_y = 540
    aim_cam(Vector((-1.35, -1.05, 0.04)), Vector((0.0, -0.58, 0.0)), lens=82.0)
    p_head = RENDER_DIR / f"{SPECIES_ID}-head-closeup.png"
    scene.render.filepath = str(p_head)
    bpy.ops.render.render(write_still=True)
    renders.append(str(p_head))

    for o in list(bpy.data.objects):
        if o.type in ("LIGHT", "CAMERA"):
            bpy.data.objects.remove(o, do_unlink=True)

    return {
        "webpPath": str(THUMB_WEBP),
        "webpBytes": THUMB_WEBP.stat().st_size,
        "webpSha256": sha256_file(THUMB_WEBP),
        "alphaWidthFraction": alpha_width_fraction,
        "renders": renders,
    }


def main() -> None:
    clear_scene()
    base_path, norm_path, orm_path = generate_pbr_maps(TEX_DIR)
    verts, tris, uvs, weights, mat_idx = build_banggai_geometry()
    arm_obj, mesh_obj = build_armature_and_mesh(verts, tris, uvs, weights, mat_idx, base_path, norm_path, orm_path)
    build_swim_clip(arm_obj)
    glb_info = export_and_package_glb(arm_obj, mesh_obj, base_path, norm_path, orm_path)
    thumb_info = render_studio_views_and_thumbnail(arm_obj)

    BLEND_OUT.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND_OUT), compress=False)

    print("BANGGAI_CARDINALFISH_BUILT", json.dumps({"glb": glb_info, "thumbnail": thumb_info}, indent=2))


if __name__ == "__main__":
    main()
