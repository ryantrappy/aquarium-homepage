"""Shared $0 Blender 5.2.3 LTS studio-profile fish builder (`AQ-169`).

Generalized directly from the verified AQ-168 Desjardins' sailfin tang builder:
- Sculpted 3D torso cross-sections with customizable lateral profile exponent,
  dense orbital mesh columns around the eye for smooth cornea reflections,
  recessed jaw cavity weighted to `jaw`, and curved gill covers weighted to
  `operculum_L` / `operculum_R`.
- Flexible median & paired fin fan builder supporting split dorsal fins (e.g.
  mandarin dragonet pennant + second dorsal), deeply forked lunate caudal lobes
  (e.g. lyretail anthias), wide benthic pelvic paddles, and flush-seated
  translucent 3D pectoral paddles (Material Slot 1, alphaMode BLEND).
- 1024x683 sRGB BaseColor + 603x402 scale/fin-ray Normal + packed ORM maps
  with 3px interior alpha erosion + 24px outward edge dilation (zero halos).
- 11-bone canonical armature (`spine_0..5`, `pectoral_L/R`, `jaw`, `operculum_L/R`)
  and seamless looping swim Action.
- Canonical single-mesh 2-primitive shared-vertex GLB repack written identically
  to `src/rendering/assets/fish/<id>.glb` and `overrides/<id>.glb`, packed
  uncompressed `.blend`, `600x400` orthographic studio WebP thumbnail, Cycles
  inspection renders, and `reef-asset-v1` inspection JSON.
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
from dataclasses import dataclass, field
from pathlib import Path
from typing import Callable

import bpy
import numpy as np
from mathutils import Quaternion, Vector

REPO_ROOT = Path(__file__).resolve().parents[3]
BLEND_DIR = REPO_ROOT / "src/rendering/assets/splat-fish/blend"
OVERRIDES_DIR = REPO_ROOT / "src/rendering/assets/splat-fish/overrides"
FISH_ASSETS_DIR = REPO_ROOT / "src/rendering/assets/fish"
PUBLIC_FISH_DIR = REPO_ROOT / "public/fish"

WIDTH, HEIGHT = 1206, 804
FPS = 24
SWIM_FRAMES = 48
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


def sample_contour_top(alpha: np.ndarray, xs: list[float], inset: float = 2.0, y_max: int | None = None) -> list[tuple[float, float]]:
    pts = []
    for xv in xs:
        ix = int(clamp(round(xv), 0, WIDTH - 1))
        col_slice = alpha[:y_max, ix] if y_max is not None else alpha[:, ix]
        col = np.where(col_slice > 0.5)[0]
        if len(col):
            pts.append((float(xv), float(col[0]) + inset))
    return pts


def sample_contour_bot(alpha: np.ndarray, xs: list[float], inset: float = 2.0, y_min: int = 0) -> list[tuple[float, float]]:
    pts = []
    for xv in xs:
        ix = int(clamp(round(xv), 0, WIDTH - 1))
        col = np.where(alpha[y_min:, ix] > 0.5)[0]
        if len(col):
            pts.append((float(xv), float(y_min + col[-1]) - inset))
    return pts


def sample_band_bounds(alpha: np.ndarray, xv: float, y_lo: int, y_hi: int) -> tuple[float, float] | None:
    ix = int(clamp(round(xv), 0, WIDTH - 1))
    col = np.where(alpha[y_lo:y_hi, ix] > 0.5)[0]
    if not len(col):
        return None
    return (float(y_lo + col[0]), float(y_lo + col[-1]))


@dataclass
class FinFanSpec:
    root: list[tuple[float, float]]
    edge: list[tuple[float, float]]
    thickness: float
    base_fn: Callable[[float, int], float]
    paired: bool = False
    paddle: bool = False
    ripple_amp: float = 0.0020
    ripple_freq: float = 2.8
    tip_taper: float = 0.88


@dataclass
class StudioFishSpec:
    species_id: str
    display_name: str
    scientific_name: str
    builder_file: Path
    profile_path: Path
    profile_source_url: str
    scratch_dir: Path
    swim_clip_name: str
    attribution: str

    # Alpha bounding reference (for exact 2.0 swim-axis mapping & silhouette report)
    x_tail: float
    x_snout: float
    y_min_ref: float
    y_max_ref: float
    cy: float

    eye_x: float
    eye_y: float
    eye_rx: float = 35.0
    eye_ry: float = 34.0
    eye_dome: float = 0.015
    eye_cornea_rough: float = 0.11

    # Body sections ordered snout->tail: (x, crown_y, belly_y, half_width)
    sections_snout_to_tail: list[tuple[float, float, float, float]] = field(default_factory=list)
    flank_pow: float = 0.86
    belly_flatness: float = 0.0  # >0 slightly flattens lower flank (benthic fish)

    # Mouth seam curve (x_pts, y_pts) ordered tail->snout, jaw open x threshold & pivot
    seam_xs: list[float] = field(default_factory=list)
    seam_ys: list[float] = field(default_factory=list)
    mouth_open_x: float = 1060.0
    jaw_start_x: float = 1030.0
    jaw_pivot_xy: tuple[float, float] = (1050.0, 460.0)
    lip_rim_scale: float = 1.0

    # Operculum
    operc_pivot_xy: tuple[float, float] = (890.0, 430.0)
    operc_x_range: tuple[float, float] = (850.0, 955.0)
    operc_edge_x: float = 875.0
    operc_edge_curve: float = 0.0022
    operc_y_range: tuple[float, float] = (340.0, 540.0)
    operc_relief: float = 0.010

    # Pectoral socket & UV box (y0, y1, x0, x1) copied into top-left free island [10.., 10..]
    pect_root_xy: tuple[float, float] = (840.0, 480.0)
    pect_box: tuple[int, int, int, int] = (360, 560, 640, 860)
    pect_alpha: float = 0.72
    pect_tail_delta: tuple[float, float, float] = (0.09, 0.24, 0.06)

    # Spine stations in Blender Y (-1 = snout, +1 = tail)
    spine_y: list[float] = field(default_factory=lambda: [-0.52, -0.22, 0.08, 0.36, 0.62, 0.84])

    # Swim animation kinematics
    spine_amps_deg: list[float] = field(default_factory=lambda: [-0.8, 0.9, 2.8, 7.6, 15.0, 23.0])
    spine_lags: list[float] = field(default_factory=lambda: [1.5, 0.4, 1.0, 1.65, 2.3, 3.0])
    pect_sweep_base_deg: float = 6.0
    pect_sweep_amp_deg: float = 24.0
    pect_feather_deg: float = 14.0
    pect_lift_rad: float = 0.11
    jaw_breath_deg: float = 2.0
    operc_breath_deg: float = 2.8

    # PBR & geometry callbacks
    reconstruct_flank_and_pectoral: Callable[[np.ndarray, np.ndarray, np.ndarray, np.ndarray], tuple[np.ndarray, np.ndarray]] | None = None
    tune_pbr: Callable[[np.ndarray, np.ndarray, np.ndarray, np.ndarray, np.ndarray, np.ndarray, np.ndarray], tuple[np.ndarray, np.ndarray, np.ndarray]] | None = None
    build_fins: Callable[[np.ndarray, np.ndarray, Callable[[float, float], float]], list[FinFanSpec]] | None = None

    # Normal strength & studio exposure
    normal_strength: float = 0.80
    thumb_exposure: float = 0.65
    head_cam_loc: tuple[float, float, float] = (-1.75, -1.55, 0.20)
    head_cam_target: tuple[float, float, float] = (0.0, -0.35, 0.0)
    output_assets_dir: Path | None = None
    output_public_dir: Path | None = None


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


def build_studio_fish(spec: StudioFishSpec) -> dict:
    clear_scene()
    cx = 0.5 * (spec.x_tail + spec.x_snout)
    half_len = 0.5 * (spec.x_snout - spec.x_tail)
    cy = spec.cy

    def station(x: float) -> float:
        return (cx - x) / half_len

    def elevation(y: float) -> float:
        return (cy - y) / half_len

    def spine_weights(y_bl: float) -> dict[str, float]:
        sy = spec.spine_y
        if y_bl <= sy[0]:
            return {"spine_0": 1.0}
        for i in range(len(sy) - 1):
            y0, y1 = sy[i], sy[i + 1]
            if y0 <= y_bl <= y1:
                t = (y_bl - y0) / (y1 - y0)
                s = t * t * (3.0 - 2.0 * t)
                return {f"spine_{i}": 1.0 - s, f"spine_{i + 1}": s}
        return {"spine_5": 1.0}

    sections = np.array(spec.sections_snout_to_tail, dtype=np.float64)[::-1]  # ascending x

    def flank_radius_at(x: float, y: float) -> float:
        crown, belly, width = [float(np.interp(x, sections[:, 0], col)) for col in sections.T[1:]]
        t = clamp((y - crown) / max(1.0, belly - crown), 0.0, 1.0)
        angle = math.acos(clamp(1.0 - 2.0 * t, -0.99, 0.99))
        r = width * (math.sin(angle) ** spec.flank_pow)
        if spec.belly_flatness > 0.0 and t > 0.5:
            flat = smoothstep(0.5, 0.96, t)
            r *= 1.0 + spec.belly_flatness * flat * (1.0 - smoothstep(0.92, 1.0, t))
        return r

    # --- Load studio alpha & RGB ---
    source = bpy.data.images.load(str(spec.profile_path), check_existing=False)
    assert tuple(source.size) == (WIDTH, HEIGHT), f"Expected {WIDTH}x{HEIGHT}, got {tuple(source.size)}"
    source.colorspace_settings.name = "Non-Color"
    raw_px = np.empty(WIDTH * HEIGHT * 4, dtype=np.float32)
    source.pixels.foreach_get(raw_px)
    bpy.data.images.remove(source)
    rgba = raw_px.reshape(HEIGHT, WIDTH, 4)[::-1]
    alpha_mask = rgba[:, :, 3].copy()
    rgb = rgba[:, :, :3].copy()
    y_grid, x_grid = np.mgrid[:HEIGHT, :WIDTH]

    # Erode 3px inside opaque silhouette then dilate 24px outward -> zero fringe halos
    filled = alpha_mask > 0.98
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

    # Species-specific pectoral extraction into top-left island + flank reconstruction
    py0, py1, px0, px1 = spec.pect_box
    pect_h, pect_w = py1 - py0, px1 - px0
    if spec.reconstruct_flank_and_pectoral is not None:
        rgb, pect_patch = spec.reconstruct_flank_and_pectoral(rgb, alpha_mask, x_grid, y_grid)
        assert pect_patch.shape[:2] == (pect_h, pect_w), f"pect_patch shape mismatch: {pect_patch.shape}"
    else:
        pect_patch = rgb[py0:py1, px0:px1].copy()
    rgb[10 : 10 + pect_h, 10 : 10 + pect_w] = np.clip(pect_patch, 0.0, 1.0)

    # Mouth lining in top-right free island (y: 20..90, x: 980..1120)
    depth_lin = np.linspace(0, 1, 140)
    rgb[20:90, 980:1120] = np.array([0.07, 0.06, 0.07]) + (1.0 - depth_lin[None, :, None]) ** 2.0 * np.array([0.16, 0.14, 0.13])

    # Generate Normal + ORM maps (603 x 402)
    rgb2 = rgb.reshape(HEIGHT // 2, 2, WIDTH // 2, 2, 3).mean(axis=(1, 3))
    luma = rgb2 @ np.array([0.30, 0.56, 0.14])
    xs2, ys2 = x_grid[::2, ::2], y_grid[::2, ::2]
    eye_dist = np.hypot((xs2 - spec.eye_x) / (spec.eye_rx / 34.0), (ys2 - spec.eye_y) / (spec.eye_ry / 34.0))
    eye_cornea = np_smoothstep(34.0, 20.0, eye_dist)
    eye_ring = np.exp(-((eye_dist - 38.0) / 8.0) ** 2)

    crown_y2 = np.interp(xs2, sections[:, 0], sections[:, 1])
    belly_y2 = np.interp(xs2, sections[:, 0], sections[:, 2])
    body_x_min = float(sections[0, 0])
    dorsal_mask = np_smoothstep(crown_y2 + 10.0, crown_y2 - 14.0, ys2) * np_smoothstep(body_x_min - 10.0, body_x_min + 20.0, xs2)
    anal_mask = np_smoothstep(belly_y2 - 10.0, belly_y2 + 14.0, ys2) * np_smoothstep(body_x_min - 10.0, body_x_min + 20.0, xs2)
    caudal_mask = np_smoothstep(body_x_min + 24.0, body_x_min - 20.0, xs2)
    median_fin_mask = np.clip(dorsal_mask + anal_mask + caudal_mask, 0.0, 1.0)

    dy, dx = np.gradient(luma)
    strength = (1.28 + 1.24 * median_fin_mask) * (1.0 - eye_cornea)
    normal = np.stack((-dx * strength, dy * strength, np.ones_like(dx)), axis=-1)
    normal /= np.linalg.norm(normal, axis=-1, keepdims=True)

    dark_velvet = np_smoothstep(0.28, 0.12, luma) * (1.0 - eye_cornea) * (1.0 - median_fin_mask)
    skin_rough = 0.54 + 0.10 * dark_velvet - 0.04 * np.clip(luma - 0.35, 0.0, 0.5)
    fin_rough = 0.58 * (1.0 - caudal_mask) + 0.64 * caudal_mask
    roughness = (skin_rough * (1.0 - median_fin_mask) + fin_rough * median_fin_mask) * (1.0 - eye_cornea) + spec.eye_cornea_rough * eye_cornea
    socket2 = np.exp(-((xs2 - spec.pect_root_xy[0]) / 24.0) ** 2 - ((ys2 - spec.pect_root_xy[1]) / 28.0) ** 2)
    ao = np.clip(1.0 - 0.10 * socket2 - 0.08 * eye_ring - 0.05 * dorsal_mask * (1.0 - luma), 0.72, 1.0)
    orm = np.stack((ao, roughness, np.zeros_like(luma)), axis=-1)

    if spec.tune_pbr is not None:
        rgb, normal, orm = spec.tune_pbr(rgb, normal, orm, xs2, ys2, eye_cornea, median_fin_mask)

    # Save 1024x683 BaseColor + 603x402 Normal + 603x402 ORM
    tex_dir = BLEND_DIR / f"{spec.species_id}-textures"
    tex_dir.mkdir(parents=True, exist_ok=True)
    bake = bpy.data.images.new(f"{spec.species_id}_Color", width=WIDTH, height=HEIGHT, float_buffer=True)
    out_rgba = np.ones((HEIGHT, WIDTH, 4), dtype=np.float32)
    out_rgba[:, :, :3] = np.clip(rgb, 0.0, 1.0)
    bake.pixels.foreach_set(out_rgba[::-1].ravel())
    bake.scale(1024, 683)
    pixels = np.empty(1024 * 683 * 4, dtype=np.float32)
    bake.pixels.foreach_get(pixels)
    rgb_1024 = pixels.reshape(683, 1024, 4)[::-1, :, :3]
    bpy.data.images.remove(bake)

    base_path = tex_dir / f"{spec.species_id}-basecolor.png"
    norm_path = tex_dir / f"{spec.species_id}-normal.png"
    orm_path = tex_dir / f"{spec.species_id}-orm.png"
    write_png(base_path, rgb_1024)
    write_png(norm_path, 0.5 * normal + 0.5)
    write_png(orm_path, orm)

    # --- Build 3D geometry ---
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

    # Build longitudinal stations with automatic dense spacing around snout & eye!
    x_min_body = float(sections[0, 0])
    x_max_body = float(sections[-1, 0])
    xs_set = {x_max_body, x_min_body}
    # Dense snout tip
    cur = x_max_body
    while cur > spec.mouth_open_x - 20:
        xs_set.add(round(cur, 1))
        cur -= 12.0
    # Dense eye orbit zone (11px spacing across eye_x +/- 60px -> smooth non-faceted cornea!)
    for dx_eye in range(-66, 67, 11):
        xv = spec.eye_x + dx_eye
        if x_min_body < xv < x_max_body:
            xs_set.add(round(xv, 1))
    # Regular body columns
    cur = x_max_body - 16.0
    while cur > x_min_body + 8.0:
        xs_set.add(round(cur, 1))
        cur -= 26.0
    # Deduplicate stations closer than 6px (keeping exact snout, tail, eye_x)
    sorted_xs = sorted(xs_set, reverse=True)
    xs = [sorted_xs[0]]
    for xv in sorted_xs[1:-1]:
        if xs[-1] - xv >= 7.0 or abs(xv - spec.eye_x) < 1.0:
            xs.append(xv)
    if xs[-1] - sorted_xs[-1] < 4.0:
        xs[-1] = sorted_xs[-1]
    else:
        xs.append(sorted_xs[-1])

    upper_steps, lower_steps = 24, 12
    lip: dict[int, list[tuple[int, int]]] = {}
    midline: dict[tuple[float, bool], int] = {}

    for side, suffix in ((1, "L"), (-1, "R")):
        previous = None
        lip[side] = []
        for x in xs:
            crown, belly, width = [float(np.interp(x, sections[:, 0], col)) for col in sections.T[1:]]
            seam = float(np.interp(x, spec.seam_xs, spec.seam_ys))
            split = math.acos(clamp(1.0 - 2.0 * (seam - crown) / max(1.0, belly - crown), -0.99, 0.99))
            top, bottom = [], []
            for lower, count, row in ((False, upper_steps, top), (True, lower_steps, bottom)):
                for i in range(count + 1):
                    if lower and i == 0 and x <= spec.mouth_open_x:
                        row.append(top[-1])
                        continue
                    if i == (count if lower else 0) and side == -1:
                        row.append(midline[x, lower])
                        continue
                    f = i / count
                    angle = split + (math.pi - split) * f if lower else split * f
                    y = crown + (belly - crown) * (0.5 - 0.5 * math.cos(angle))
                    t_vert = clamp((y - crown) / max(1.0, belly - crown), 0.0, 1.0)
                    radius = width * (math.sin(angle) ** spec.flank_pow)
                    if spec.belly_flatness > 0.0 and t_vert > 0.5:
                        flat = smoothstep(0.5, 0.96, t_vert)
                        radius *= 1.0 + spec.belly_flatness * flat * (1.0 - smoothstep(0.92, 1.0, t_vert))
                    if x > spec.mouth_open_x:
                        rim = smoothstep(spec.mouth_open_x, spec.mouth_open_x + 26.0, x) * ((1.0 - f) if lower else f) ** 7
                        radius += rim * (0.0024 if not lower else 0.0014) * spec.lip_rim_scale * min(1.0, width / 0.03) * smoothstep(x_max_body, x_max_body - 10.0, x)
                        y += rim * (-0.8 if lower else 0.7)

                    # Sculpted 3D eye dome & subtle orbital rim
                    eye = math.hypot((x - spec.eye_x) / spec.eye_rx, (y - spec.eye_y) / spec.eye_ry)
                    radius += spec.eye_dome * math.exp(-2.4 * eye ** 2) + 0.0034 * math.exp(-((eye - 0.96) / 0.24) ** 2)
                    radius -= 0.0024 * math.exp(-((eye - 1.24) / 0.22) ** 2)

                    skin = spine_weights(station(x))
                    if lower and x > spec.jaw_start_x:
                        jaw = smoothstep(spec.jaw_start_x, spec.mouth_open_x + 14.0, x) * smoothstep(spec.mouth_open_x, spec.mouth_open_x + 24.0, x + 26.0 * f)
                        skin = hinged("jaw", jaw)
                    if spec.operc_x_range[0] < x < spec.operc_x_range[1]:
                        edge_x = spec.operc_edge_x + spec.operc_edge_curve * (y - spec.operc_pivot_xy[1]) ** 2
                        gill = smoothstep(-10.0, 12.0, x - edge_x) * smoothstep(spec.operc_x_range[1], spec.operc_x_range[1] - 46.0, x)
                        gill *= smoothstep(spec.operc_y_range[0], spec.operc_y_range[0] + 50.0, y) * smoothstep(spec.operc_y_range[1], spec.operc_y_range[1] - 50.0, y)
                        radius += spec.operc_relief * gill
                        if gill > 0.01:
                            skin = hinged("operculum_" + suffix, gill)

                    idx = point(x, y, side * radius, skin, (x, y))
                    if i == (count if lower else 0):
                        midline[x, lower] = idx
                    row.append(idx)
            if x >= spec.mouth_open_x:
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
            inset = smoothstep(station(spec.mouth_open_x), station(x_max_body), longitudinal)
            longitudinal += depth * (station(spec.mouth_open_x) - longitudinal) * (0.42 + 0.35 * inset)
            lateral *= 1.0 - 0.35 * depth * inset
            jaw = weights[lower].get("jaw", 0.0) * f
            row.append(
                point(
                    cx - longitudinal * half_len,
                    cy - z * half_len,
                    lateral,
                    hinged("jaw", jaw),
                    (982.0 + 134.0 * depth, 24.0 + 60.0 * f),
                )
            )
        if last:
            join(last, row)
        last = row

    # Add species fins (median, paired pelvics, paired translucent pectorals)
    assert spec.build_fins is not None
    fin_specs = spec.build_fins(alpha_mask, sections, flank_radius_at)

    def emit_fan(fan_spec: FinFanSpec, side: int, suffix: str) -> None:
        paddle_bone = f"pectoral_{suffix}" if fan_spec.paddle else None
        mat_i = 1 if fan_spec.paddle else 0
        surfaces = []
        for face in (1, -1):
            grid = []
            for i in range(7):
                f = i / 6
                row = []
                for j, ((x0, y0), (x1, y1)) in enumerate(zip(fan_spec.root, fan_spec.edge)):
                    x = x0 + f * (x1 - x0)
                    y = y0 + f * (y1 - y0)
                    ripple = fan_spec.ripple_amp * math.sin(j * fan_spec.ripple_freq) * math.sin(math.pi * f)
                    radius = fan_spec.base_fn(f, j) + face * fan_spec.thickness * (1.0 - fan_spec.tip_taper * f) + ripple
                    uv = (x, y)
                    skin = None
                    if paddle_bone:
                        uv = (x - px0 + 10.0, y - py0 + 10.0)
                        bend = smoothstep(0.0, 0.56, f)
                        skin = {k: (1.0 - bend) * w for k, w in spine_weights(station(x0)).items()}
                        skin[paddle_bone] = bend
                    row.append(point(x, y, side * radius, skin, uv))
                if grid:
                    join(grid[-1], row, mat_i)
                grid.append(row)
            surfaces.append(grid)
        for a, b in (surfaces, [list(zip(*grid)) for grid in surfaces]):
            for i in (0, -1):
                join(a[i], b[i], mat_i)

    for fs in fin_specs:
        if fs.paired:
            for side, suffix in ((1, "L"), (-1, "R")):
                emit_fan(fs, side, suffix)
        else:
            emit_fan(fs, 1, "L")

    # --- Create Blender mesh, materials, and 11-bone armature ---
    mesh = bpy.data.meshes.new(f"{spec.species_id}_Geo")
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

    mesh_obj = bpy.data.objects.new(f"{spec.species_id}_Mesh", mesh)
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
        norm_node.inputs["Strength"].default_value = spec.normal_strength
        sep = nt.nodes.new("ShaderNodeSeparateColor")

        nt.links.new(tex_b.outputs["Color"], bsdf.inputs["Base Color"])
        if blend:
            bsdf.inputs["Alpha"].default_value = spec.pect_alpha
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

    mesh.materials.append(make_mat(f"{spec.species_id}_Mat", blend=False))
    mesh.materials.append(make_mat(f"{spec.species_id}_pectoral_fin_Mat", blend=True))

    arm_data = bpy.data.armatures.new(f"{spec.species_id}_Armature")
    arm_obj = bpy.data.objects.new(f"{spec.species_id}_Root", arm_data)
    bpy.context.scene.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")

    tails = spec.spine_y[1:] + [1.02]
    ebs: dict[str, bpy.types.EditBone] = {}
    for i, name in enumerate(SPINE_NAMES):
        eb = arm_data.edit_bones.new(name)
        eb.head = (0.0, spec.spine_y[i], 0.0)
        eb.tail = (0.0, tails[i], 0.0)
        eb.roll = 0.0
        if i > 0:
            eb.parent = ebs[SPINE_NAMES[i - 1]]
            eb.use_connect = False
        ebs[name] = eb

    pect_root_x = flank_radius_at(spec.pect_root_xy[0], spec.pect_root_xy[1])
    pect_root_y = station(spec.pect_root_xy[0])
    pect_root_z = elevation(spec.pect_root_xy[1])
    for name, side in (("pectoral_L", 1.0), ("pectoral_R", -1.0)):
        px = side * pect_root_x
        eb = arm_data.edit_bones.new(name)
        eb.head = (px, pect_root_y, pect_root_z)
        eb.tail = (px + side * spec.pect_tail_delta[0], pect_root_y + spec.pect_tail_delta[1], pect_root_z + spec.pect_tail_delta[2])
        eb.align_roll(Vector((0.0, 0.0, 1.0)))
        eb.parent = ebs["spine_1"]
        eb.use_connect = False
        ebs[name] = eb

    eb_jaw = arm_data.edit_bones.new("jaw")
    eb_jaw.head = (0.0, station(spec.jaw_pivot_xy[0]), elevation(spec.jaw_pivot_xy[1]))
    eb_jaw.tail = (0.0, -1.00, elevation(spec.seam_ys[-1]))
    eb_jaw.align_roll(Vector((0.0, 0.0, 1.0)))
    eb_jaw.parent = ebs["spine_0"]
    eb_jaw.use_connect = False
    ebs["jaw"] = eb_jaw

    operc_x = flank_radius_at(spec.operc_pivot_xy[0], spec.operc_pivot_xy[1]) * 0.90
    operc_y = station(spec.operc_pivot_xy[0])
    operc_z = elevation(spec.operc_pivot_xy[1])
    for name, side in (("operculum_L", 1.0), ("operculum_R", -1.0)):
        eb = arm_data.edit_bones.new(name)
        eb.head = (side * operc_x, operc_y, operc_z)
        eb.tail = (side * (operc_x + 0.01), operc_y + 0.14, operc_z)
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

    # --- Author looping swim Action ---
    def world_axis_quat(bone_name: str, world_axis: Vector, angle_rad: float) -> Quaternion:
        rest_q = arm_obj.data.bones[bone_name].matrix_local.to_quaternion()
        local_axis = (rest_q.inverted() @ world_axis.normalized()).normalized()
        return Quaternion(local_axis, angle_rad)

    arm_obj.animation_data_create()
    bpy.context.scene.render.fps = FPS
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="POSE")
    for pb in arm_obj.pose.bones:
        pb.rotation_mode = "QUATERNION"

    swim_action = bpy.data.actions.new(name=spec.swim_clip_name)
    swim_action.use_fake_user = True
    arm_obj.animation_data.action = swim_action

    for frame in range(SWIM_FRAMES + 1):
        phase = 2.0 * math.pi * (frame / SWIM_FRAMES)
        cum = [math.radians(a) * math.sin(2.0 * phase - l) for a, l in zip(spec.spine_amps_deg, spec.spine_lags)]
        rels = [cum[0]] + [cum[i] - cum[i - 1] for i in range(1, 6)]
        for i, bn in enumerate(SPINE_NAMES):
            pb = arm_obj.pose.bones[bn]
            pb.rotation_quaternion = world_axis_quat(bn, Vector((0, 0, 1)), rels[i])
            pb.keyframe_insert(data_path="rotation_quaternion", frame=frame)

        for bn, side in (("pectoral_L", 1.0), ("pectoral_R", -1.0)):
            row = 2.0 * phase
            sweep = math.radians(spec.pect_sweep_base_deg + spec.pect_sweep_amp_deg * (0.5 - 0.5 * math.cos(row)))
            feather = math.radians(spec.pect_feather_deg * math.sin(row))
            pb = arm_obj.pose.bones[bn]
            q_s = world_axis_quat(bn, Vector((0, 0, 1)), -side * sweep)
            q_f = world_axis_quat(bn, Vector((0, 1, 0)), side * feather)
            q_l = world_axis_quat(bn, Vector((1, 0, 0)), spec.pect_lift_rad * math.sin(row))
            pb.rotation_quaternion = q_s @ q_l @ q_f
            pb.keyframe_insert(data_path="rotation_quaternion", frame=frame)

        breath = 2.0 * phase
        pb_j = arm_obj.pose.bones["jaw"]
        pb_j.rotation_quaternion = world_axis_quat("jaw", Vector((1, 0, 0)), math.radians(spec.jaw_breath_deg) * (0.5 - 0.5 * math.cos(breath)))
        pb_j.keyframe_insert(data_path="rotation_quaternion", frame=frame)

        operc_rad = math.radians(spec.operc_breath_deg) * (0.5 - 0.5 * math.cos(breath - math.pi * 0.5))
        for bn, side in (("operculum_L", 1.0), ("operculum_R", -1.0)):
            pb = arm_obj.pose.bones[bn]
            pb.rotation_quaternion = world_axis_quat(bn, Vector((0, 0, 1)), -side * operc_rad)
            pb.keyframe_insert(data_path="rotation_quaternion", frame=frame)

    bpy.ops.object.mode_set(mode="OBJECT")
    bpy.context.scene.frame_start = 0
    bpy.context.scene.frame_end = SWIM_FRAMES
    bpy.context.scene.frame_set(0)

    # --- Export & Canonical Repack GLB ---
    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = Path(tmp)
        for o in bpy.context.selected_objects:
            o.select_set(False)
        arm_obj.select_set(True)
        mesh_obj.select_set(True)
        bpy.context.view_layer.objects.active = arm_obj
        arm_obj.animation_data.action = swim_action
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
        recipe_str = f"blender --background --python {spec.builder_file.relative_to(REPO_ROOT)}"
        assets_dir = spec.output_assets_dir or FISH_ASSETS_DIR
        glb_meta = _repack_canonical_glb(
            spec,
            swim_glb,
            [assets_dir / f"{spec.species_id}.glb", OVERRIDES_DIR / f"{spec.species_id}.glb"],
            base_path,
            norm_path,
            orm_path,
            recipe_str,
        )

    # --- Render Cycles inspection + 600x400 WebP thumbnail ---
    render_meta = _render_inspections_and_thumbnail(spec, arm_obj, swim_action, half_len)

    # --- Save uncompressed .blend with packed textures ---
    for img in bpy.data.images:
        if img.packed_file:
            try:
                img.filepath = "//" + str(Path(img.filepath).relative_to(BLEND_DIR))
            except ValueError:
                pass
    BLEND_DIR.mkdir(parents=True, exist_ok=True)
    blend_path = BLEND_DIR / f"{spec.species_id}.blend"
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(blend_path), compress=False)

    # --- Write contract inspection JSON ---
    dims = glb_meta["dimensionsM"]
    measured_h_to_l = round(dims[1] / dims[2], 6)
    ref_h_to_l = (spec.y_max_ref - spec.y_min_ref) / (spec.x_snout - spec.x_tail)
    inspection = {
        "extras": {"reefAsset": glb_meta["reefAsset"]},
        "rootTransform": {"translation": [0, 0, 0], "rotation": [0, 0, 0, 1], "scale": [1, 1, 1]},
        "boundsM": {"min": [round(x, 6) for x in glb_meta["boundsMin"]], "max": [round(x, 6) for x in glb_meta["boundsMax"]]},
        "primitives": [
            {
                "id": f"{spec.species_id.replace('-', '_')}_body",
                "role": "fish",
                "vertexCount": glb_meta["vertices"],
                "boundsM": {"min": [round(x, 6) for x in glb_meta["boundsMin"]], "max": [round(x, 6) for x in glb_meta["boundsMax"]]},
                "material": {"vertexColors": False, "vertexAlpha": False, "aoSource": "texture"},
            }
        ],
        "sockets": [],
        "collisionParts": [],
        "silhouetteReference": {
            "source": f"AQ-169 original studio profile ({spec.scientific_name})",
            "sourceUrl": spec.profile_source_url,
            "referenceHeightToLength": round(ref_h_to_l, 6),
            "measuredHeightToLength": measured_h_to_l,
            "relativeDeviationPct": round(abs(measured_h_to_l - ref_h_to_l) / ref_h_to_l * 100.0, 2),
        },
    }
    OVERRIDES_DIR.mkdir(parents=True, exist_ok=True)
    insp_path = OVERRIDES_DIR / f"fish-{spec.species_id}-inspection.json"
    insp_path.write_text(json.dumps(inspection, indent=2) + "\n", encoding="utf-8")

    # Compute exact glTF bind-space pectoral_L root (+Y up, +Z snout) for webgpu-fish-fins.ts
    pect_gltf_z = -pect_root_y
    pect_gltf_y = pect_root_z
    result = {
        "speciesId": spec.species_id,
        "glb": glb_meta,
        "thumbnail": render_meta,
        "pectoralBindGltf": {
            "x": round(pect_root_x, 6),
            "y": round(pect_gltf_y, 6),
            "z": round(pect_gltf_z, 6),
        },
    }
    print(f"STUDIO_FISH_BUILT:{spec.species_id} " + json.dumps(result, indent=2), flush=True)
    return result


def _repack_canonical_glb(
    spec: StudioFishSpec,
    src_glb: Path,
    out_paths: list[Path],
    base_png: Path,
    norm_png: Path,
    orm_png: Path,
    recipe_str: str,
) -> dict:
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
    for img_path, img_name in ((base_png, f"{spec.species_id}-basecolor"), (norm_png, f"{spec.species_id}-normal"), (orm_png, f"{spec.species_id}-orm")):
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
        "id": f"fish-{spec.species_id}",
        "kind": "fish",
        "units": "meter",
        "upAxis": "+Y",
        "origin": "local",
        "dimensionsM": dims,
        "provenance": {
            "license": "original",
            "creator": "Aquarium project",
            "sourceSha256": hashlib.sha256(spec.builder_file.read_bytes()).hexdigest(),
            "recipe": recipe_str,
            "attribution": spec.attribution,
        },
    }

    nodes = [
        {"name": f"{spec.species_id}_Root", "children": root_children, "extras": {"reefAsset": reef_asset}},
        {"name": f"{spec.species_id}_Mesh", "mesh": 0, "skin": 0, "extras": {"reefPrimitive": {"id": f"{spec.species_id.replace('-', '_')}_body", "role": "fish"}}},
    ] + joint_nodes

    shared_attrs = {"POSITION": acc_pos, "NORMAL": acc_nrm, "TEXCOORD_0": acc_uv, "JOINTS_0": acc_jnt, "WEIGHTS_0": acc_wgt}
    primitives = [{"attributes": shared_attrs, "indices": acc_body_idx, "material": 0}]
    materials = [
        {
            "name": f"{spec.species_id}_Mat",
            "doubleSided": True,
            "pbrMetallicRoughness": {
                "baseColorTexture": {"index": 0},
                "metallicRoughnessTexture": {"index": 2},
                "metallicFactor": 0.0,
                "roughnessFactor": 1.0,
            },
            "normalTexture": {"index": 1, "scale": spec.normal_strength},
            "occlusionTexture": {"index": 2, "strength": 1.0},
        }
    ]
    if acc_fin_idx is not None:
        primitives.append({"attributes": shared_attrs, "indices": acc_fin_idx, "material": 1})
        materials.append(
            {
                "name": f"{spec.species_id}_pectoral_fin_Mat",
                "alphaMode": "BLEND",
                "doubleSided": True,
                "pbrMetallicRoughness": {
                    "baseColorFactor": [1, 1, 1, spec.pect_alpha],
                    "baseColorTexture": {"index": 0},
                    "metallicRoughnessTexture": {"index": 2},
                    "metallicFactor": 0.0,
                    "roughnessFactor": 1.0,
                },
                "normalTexture": {"index": 1, "scale": 0.50},
                "occlusionTexture": {"index": 2, "strength": 1.0},
            }
        )

    out_doc = {
        "asset": {"version": "2.0", "generator": f"Aquarium Blender {spec.display_name} Builder (reef-asset-v1)"},
        "scene": 0,
        "scenes": [{"name": "Scene", "nodes": [0]}],
        "nodes": nodes,
        "skins": [{"name": f"{spec.species_id}_Rig", "inverseBindMatrices": acc_ibm, "skeleton": 2, "joints": list(range(2, 2 + len(joint_nodes)))}],
        "meshes": [{"name": f"{spec.species_id}_Geo", "primitives": primitives}],
        "materials": materials,
        "textures": [{"sampler": 0, "source": 0}, {"sampler": 0, "source": 1}, {"sampler": 0, "source": 2}],
        "images": images,
        "samplers": [{"magFilter": 9729, "minFilter": 9987, "wrapS": 33071, "wrapT": 33071}],
        "animations": [{"name": spec.swim_clip_name, "channels": channels, "samplers": samplers}],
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


def _render_inspections_and_thumbnail(spec: StudioFishSpec, arm_obj: bpy.types.Object, swim_action: bpy.types.Action, half_len: float) -> dict:
    spec.scratch_dir.mkdir(parents=True, exist_ok=True)
    public_dir = spec.output_public_dir or PUBLIC_FISH_DIR
    public_dir.mkdir(parents=True, exist_ok=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 8
    scene.cycles.use_denoising = True
    scene.render.threads_mode = "FIXED"
    scene.render.threads = 4
    world = bpy.data.worlds.new(f"{spec.species_id}_Studio_World")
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
        ld.energy = energy
        ld.size = size
        ld.color = color
        lo = bpy.data.objects.new(name, ld)
        scene.collection.objects.link(lo)
        lo.location = Vector(offset)
        lo.rotation_euler = (-lo.location).to_track_quat("-Z", "Y").to_euler()

    cd = bpy.data.cameras.new("StudioCam")
    cd.lens = 52.0
    cd.sensor_width = 36.0
    cam = bpy.data.objects.new("StudioCam", cd)
    scene.collection.objects.link(cam)
    scene.camera = cam

    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"

    arm_obj.animation_data.action = swim_action
    scene.frame_set(0)
    cam.location = Vector((-3.7, 0.0, 0.02))
    cam.rotation_euler = (Vector((0.0, 0.0, 0.0)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    scene.render.resolution_x, scene.render.resolution_y = 900, 600
    scene.render.film_transparent = False
    prof_png = spec.scratch_dir / f"{spec.species_id}-profile.png"
    scene.render.filepath = str(prof_png)
    bpy.ops.render.render(write_still=True)

    thumb_png = spec.scratch_dir / f"{spec.species_id}-thumbnail.png"
    arm_obj.data.pose_position = "REST"
    cam.location = Vector((-3.6, 0, 0))
    cam.rotation_euler = Vector((1, 0, 0)).to_track_quat("-Z", "Y").to_euler()
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = WIDTH / half_len * 0.96
    scene.render.resolution_x, scene.render.resolution_y = WIDTH, HEIGHT
    scene.render.film_transparent = True
    view = scene.view_settings
    original_view = view.view_transform, view.exposure
    view.view_transform, view.exposure = "Standard", spec.thumb_exposure
    scene.render.filepath = str(thumb_png)
    bpy.ops.render.render(write_still=True)
    view.view_transform, view.exposure = original_view
    cam.data.type = "PERSP"
    arm_obj.data.pose_position = "POSE"

    webp_path = public_dir / f"{spec.species_id}.webp"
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
    cam.location = Vector(spec.head_cam_loc)
    cam.rotation_euler = (Vector(spec.head_cam_target) - cam.location).to_track_quat("-Z", "Y").to_euler()
    head_png = spec.scratch_dir / f"{spec.species_id}-head-closeup.png"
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
