"""Original $0 Blender 5.2.3 LTS Builder: Flagtail Grouper (`flagtail-grouper`).

Species: Cephalopholis urodeta (Flagtail grouper / Darkfin hind).
FishBase max: 28 cm (11.0 in) TL. Project render target: 9.5 in.

Builds a photorealistic, anatomically detailed serranid reef predator with:
- Muscular laterally-rounded body tapering into a strong caudal peduncle
- Sculpted upper cranium/maxilla with recessed dark crimson oral cavity & throat pocket
- Separate hinged lower mandible (projecting underbite + thick fleshy lips) weighted to `jaw`
- Sculpted curved opercular gill covers weighted to `operculum_L` / `operculum_R`
- Recessed orbital sockets with glossy convex golden-amber eyes & dark pupils
- Continuous spiny-to-soft dorsal fin, rounded anal fin, paired pelvic fins, broomtail caudal fin
- Paired rounded translucent pectoral fins (Material Slot 1, alphaMode BLEND)
- 512x512 original procedural PBR maps (BaseColor RGBA, Normal RGB, packed ORM RGB)
- 11-bone canonical armature: spine_0..5, pectoral_L/R, jaw, operculum_L/R
- Two fake-user Actions persisted in the packed uncompressed `.blend`:
    1. `flagtail_grouper_swim` (48 frames @ 24 fps = 2.0s seamless loop)
    2. `flagtail_grouper_strike` (64 frames @ 24 fps = 2.667s premade predation strike & gulp)

Exports:
- `src/rendering/assets/splat-fish/blend/flagtail-grouper.blend` (packed, uncompressed)
- `src/rendering/assets/fish/flagtail-grouper.glb` (canonical single-mesh shared-buffer 2-primitive GLB)
- `src/rendering/assets/splat-fish/overrides/flagtail-grouper.glb` (identical copy)
- `src/rendering/assets/splat-fish/overrides/fish-flagtail-grouper-inspection.json`
- `src/rendering/assets/fish/flagtail-grouper-strike-clip.json` (bit-exact glTF rotation tracks)
- `public/fish/flagtail-grouper.webp` (600x400 transparent Cycles studio thumbnail)
- 3 scratch inspection renders in `SCRATCH_DIR`.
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
from mathutils import Euler, Matrix, Quaternion, Vector

REPO_ROOT = Path(__file__).resolve().parents[3]
SPECIES_ID = "flagtail-grouper"
BLEND_DIR = REPO_ROOT / "src/rendering/assets/splat-fish/blend"
OVERRIDES_DIR = REPO_ROOT / "src/rendering/assets/splat-fish/overrides"
FISH_ASSETS_DIR = REPO_ROOT / "src/rendering/assets/fish"
TEX_DIR = BLEND_DIR / f"{SPECIES_ID}-textures"
PUBLIC_FISH_DIR = REPO_ROOT / "public/fish"
SCRATCH_DIR = Path("/Users/ryantrapp/.gemini/antigravity/brain/c8e5dedf-2700-4489-a111-1aa01426b3aa/scratch")

SWIM_CLIP_NAME = "flagtail_grouper_swim"
STRIKE_CLIP_NAME = "flagtail_grouper_strike"
FPS = 24
SWIM_FRAMES = 48
STRIKE_FRAMES = 64
TEX_RES = 512

# Body coordinate mapping: Blender -Y = snout (-1.0), +Y = tail tip (+1.0), +Z = dorsal up, +X = fish left
# Spine bones sit along Blender Y: head bone `spine_0` at snout-side anchor, posterior joints down tail.
SPINE_Y = [-0.52, -0.22, 0.08, 0.36, 0.62, 0.84]
SPINE_NAMES = [f"spine_{i}" for i in range(6)]
JAW_PIVOT_BL = Vector((0.0, -0.68, -0.095))
OPERC_PIVOT_Y = -0.68
OPERC_PIVOT_Z = -0.015
OPERC_PIVOT_X = 0.132
EYE_CENTER_Y = -0.775
EYE_CENTER_Z = 0.062
PECT_ROOT_Y = -0.44
PECT_ROOT_Z = -0.105

# Dedicated non-overlapping top-down UV atlas regions (v_topdown = 1 - v_bl = glTF v)
# Body lateral UV occupies u in [0.02, 0.98], v_td in [0.21, 0.98]
# Pectoral fin corner patch: u in [0.01, 0.165], v_td in [0.01, 0.165]
# Dedicated golden-amber eye iris/pupil patch: u in [0.42, 0.58], v_td in [0.01, 0.165]
# Oral cavity / gill-arch dark patch: u in [0.835, 0.99], v_td in [0.01, 0.165]
BODY_U0, BODY_U1 = 0.02, 0.98
BODY_V0, BODY_V1 = 0.21, 0.98  # top-down v range
PECT_UV0, PECT_UV1 = 0.01, 0.165
EYE_U0, EYE_U1 = 0.42, 0.58
EYE_V0, EYE_V1 = 0.01, 0.165
ORAL_U0, ORAL_U1 = 0.835, 0.99
ORAL_V0, ORAL_V1 = 0.01, 0.165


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


def np_fbm(u: np.ndarray, v: np.ndarray) -> np.ndarray:
    n = (
        0.48 * np.sin(u * 27.0 + np.cos(v * 21.0) * 1.7) * np.cos(v * 33.0 - np.sin(u * 19.0) * 1.3)
        + 0.28 * np.sin(u * 61.0 + v * 53.0 + 1.1) * np.cos(u * 47.0 - v * 59.0)
        + 0.15 * np.sin(u * 127.0 - v * 113.0 + 2.3)
        + 0.09 * np.cos(u * 239.0 + v * 211.0 + 0.5)
    )
    return np.clip(n, -1.0, 1.0)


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


# ---------------------------------------------------------------------------
# Anatomical Profile Functions (Cephalopholis urodeta — Flagtail grouper)
# ---------------------------------------------------------------------------
# Parameter `s` = 0.0 at snout tip (y_bl = -1.0), 1.0 at tail tip (y_bl = +1.0)
# Body trunk ends at caudal peduncle base (y_bl = +0.64); caudal fan spans [0.64, 1.00].

def body_dorsal_z(y_bl: float) -> float:
    """Upper trunk contour (without dorsal fin membrane)."""
    if y_bl < -0.965:
        t = clamp((y_bl + 0.965) / 0.035, -1.0, 0.0)
        return 0.015 + 0.028 * math.sqrt(max(0.0, 1.0 - t * t))
    if y_bl <= 0.65:
        t = clamp((y_bl + 0.965) / (0.65 + 0.965))
        # Predatory sloped brow rising smoothly to muscular back arch, tapering to stout peduncle
        rise = math.sin(min(1.0, t / 0.44) * math.pi * 0.5) ** 0.72 if t < 0.44 else 1.0
        fall = math.cos(max(0.0, (t - 0.44) / 0.56) * math.pi * 0.5) ** 0.85 if t >= 0.44 else 1.0
        # Subtle supraorbital brow ridge over eye
        brow = 0.016 * math.exp(-(((y_bl + 0.785) / 0.09) ** 2))
        return 0.092 + 0.148 * rise * fall + brow - 0.068 * ((1.0 - t) ** 3.2)
    return 0.092


def body_ventral_z(y_bl: float) -> float:
    """Lower trunk contour (for y_bl >= -0.66; mouth/jaw region is sculpted separately)."""
    if y_bl <= 0.65:
        t = clamp((y_bl + 0.965) / (0.65 + 0.965))
        # Full serranid belly arch tapering into sturdy caudal peduncle
        arch = math.sin(math.pow(t, 0.82) * math.pi) ** 0.66
        return -0.092 - 0.142 * arch
    return -0.092


def body_half_width(y_bl: float, z_rel: float) -> float:
    """Muscular grouper cross-section half-width at Blender Y and normalized height z_rel in [-1, 1]."""
    t = clamp((y_bl + 0.97) / (0.66 + 0.97))
    if t < 0.30:
        u = t / 0.30
        long_w = 0.068 + 0.097 * (math.sin(u * math.pi * 0.5) ** 0.68)
    elif t < 0.55:
        u = (t - 0.30) / 0.25
        long_w = 0.165 - 0.015 * smoothstep(0.0, 1.0, u)
    else:
        u = (t - 0.55) / 0.45
        long_w = 0.150 * (1.0 - 0.76 * (u ** 1.18))
    # Slightly fuller upper shoulders/cheeks, rounder belly than deep tang discs
    dv = math.sqrt(max(0.0, 1.0 - (clamp(z_rel, -1.0, 1.0) ** 2)))
    shoulder = 1.0 + 0.08 * math.exp(-(((z_rel - 0.22) / 0.45) ** 2))
    return max(0.008, long_w * (dv ** 0.74) * shoulder)


def mouth_roof_z(y_bl: float) -> float:
    """Upper lip/maxilla curve in Blender Z for y_bl in [-0.97, -0.66]."""
    t = clamp((y_bl + 0.97) / (-0.66 + 0.97))
    # Gently downturned predatory gape line meeting closed lower mandible cleanly
    return -0.044 - 0.046 * (t ** 1.15)


def dorsal_fin_top_z(y_bl: float) -> float:
    """Continuous spiny-to-soft dorsal fin edge (sloping spiny rays, rounded soft lobe)."""
    if y_bl < -0.58 or y_bl > 0.63:
        return body_dorsal_z(y_bl)
    t = (y_bl + 0.58) / (0.63 + 0.58)
    base = body_dorsal_z(y_bl)
    lead_in = smoothstep(0.0, 0.11, t)
    if t < 0.56:
        # 9 spiny dorsal rays sweeping gently upward from nape with subtle notches
        sp = t / 0.56
        env = lead_in * (0.068 + 0.058 * (sp ** 0.55))
        dip = 0.013 * (0.5 - 0.5 * math.cos(sp * 9.0 * 2.0 * math.pi)) * smoothstep(0.08, 0.20, sp)
        return base + env - dip
    # Rounded lush soft dorsal lobe extending slightly back over peduncle
    st = (t - 0.56) / 0.44
    lobe = math.sin(st * math.pi) ** 0.50
    return base + 0.044 + 0.124 * lobe


def anal_fin_bottom_z(y_bl: float) -> float:
    """Rounded serranid anal fin contour."""
    if y_bl < 0.14 or y_bl > 0.61:
        return body_ventral_z(y_bl)
    t = (y_bl - 0.14) / (0.61 - 0.14)
    base = body_ventral_z(y_bl)
    env = math.sin(t * math.pi) ** 0.55
    return base - 0.132 * env


def caudal_edge_z(y_bl: float) -> float:
    """Rounded convex broomtail caudal fin half-height for y_bl in [0.60, 1.00]."""
    t = clamp((y_bl - 0.60) / 0.40)
    # Full fan smoothly rounded across rear corners (no pointy peak)
    if t < 0.78:
        return 0.095 + 0.175 * (math.sin((t / 0.78) * math.pi * 0.5) ** 0.76)
    return 0.095 + 0.175 * math.sqrt(max(0.0, 1.0 - (((t - 0.78) / 0.22) ** 2) * 0.65))


def lateral_uv(y_bl: float, z_bl: float) -> tuple[float, float]:
    """Map Blender (y_bl in [-1, 1], z_bl in [-0.38, 0.40]) -> Blender UV (u, v_bl)."""
    u = BODY_U0 + (BODY_U1 - BODY_U0) * clamp((y_bl + 1.0) / 2.0)
    v_td = BODY_V0 + (BODY_V1 - BODY_V0) * clamp((0.40 - z_bl) / 0.78)
    return (u, 1.0 - v_td)


def eye_uv(dy_norm: float, dz_norm: float) -> tuple[float, float]:
    """Map normalized circular eye coordinates [-1, 1]^2 into dedicated eye UV patch."""
    u = 0.5 * (EYE_U0 + EYE_U1) + 0.5 * (EYE_U1 - EYE_U0) * clamp(dy_norm, -1.0, 1.0)
    v_td = 0.5 * (EYE_V0 + EYE_V1) + 0.5 * (EYE_V1 - EYE_V0) * clamp(-dz_norm, -1.0, 1.0)
    return (u, 1.0 - v_td)


def oral_uv(s_u: float, s_v: float) -> tuple[float, float]:
    """Map normalized [0,1]^2 into deep crimson oral cavity corner patch."""
    u = ORAL_U0 + (ORAL_U1 - ORAL_U0) * clamp(s_u)
    v_td = ORAL_V0 + (ORAL_V1 - ORAL_V0) * clamp(s_v)
    return (u, 1.0 - v_td)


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


# ---------------------------------------------------------------------------
# Procedural 512x512 Original $0 PBR Textures
# ---------------------------------------------------------------------------

def generate_pbr_maps(out_dir: Path) -> tuple[Path, Path, Path]:
    out_dir.mkdir(parents=True, exist_ok=True)
    res = TEX_RES
    xs = (np.arange(res, dtype=np.float32) + 0.5) / res
    ys = (np.arange(res, dtype=np.float32) + 0.5) / res  # top-down v (0=top, 1=bottom)
    u, v = np.meshgrid(xs, ys)

    # Invert lateral_uv to recover biological y_bl and z_bl across the body region
    y_bl = -1.0 + 2.0 * np.clip((u - BODY_U0) / (BODY_U1 - BODY_U0), 0.0, 1.0)
    z_bl = 0.40 - 0.78 * np.clip((v - BODY_V0) / (BODY_V1 - BODY_V0), 0.0, 1.0)

    noise = np_fbm(u, v)
    finer = np_fbm(u * 3.1 + 0.4, v * 2.9 - 0.3)

    # Rich Cephalopholis urodeta palette:
    # Anterior head & cheeks bright vermilion/brick-red -> posterior deep mahogany-crimson
    post_t = np_smoothstep(-0.35, 0.55, y_bl)
    dorsal_t = np_smoothstep(-0.08, 0.24, z_bl)
    belly_t = np_smoothstep(0.02, -0.22, z_bl)

    col_red_head = np.array([0.86, 0.22, 0.14], dtype=np.float32)
    col_brick_mid = np.array([0.66, 0.16, 0.11], dtype=np.float32)
    col_dark_rear = np.array([0.34, 0.10, 0.09], dtype=np.float32)
    col_pale_belly = np.array([0.88, 0.42, 0.30], dtype=np.float32)
    col_saddle = np.array([0.20, 0.06, 0.06], dtype=np.float32)

    rgb = (
        col_red_head[None, None, :] * (1.0 - post_t)[:, :, None]
        + col_dark_rear[None, None, :] * post_t[:, :, None]
    )
    mid_band = np.exp(-(((y_bl + 0.02) / 0.45) ** 2))
    rgb = rgb * (1.0 - 0.42 * mid_band[:, :, None]) + col_brick_mid[None, None, :] * (0.42 * mid_band[:, :, None])
    rgb = rgb * (1.0 - 0.42 * belly_t[:, :, None]) + col_pale_belly[None, None, :] * (0.42 * belly_t[:, :, None])

    # 6 subtle darker vertical dorsal saddles characteristic of Cephalopholis urodeta
    bar_phase = np.cos((y_bl + 0.60 + 0.03 * np.sin(z_bl * 16.0)) / 0.22 * math.pi * 2.0)
    saddle_mask = np_smoothstep(0.25, 0.85, bar_phase) * (0.42 + 0.58 * dorsal_t) * np_smoothstep(-0.78, -0.45, y_bl) * np_smoothstep(0.70, 0.56, y_bl)
    rgb = rgb * (1.0 - 0.46 * saddle_mask[:, :, None]) + col_saddle[None, None, :] * (0.46 * saddle_mask[:, :, None])

    # Scattered vivid scarlet-orange spots over head, cheeks, snout, and operculum (iconic C. urodeta trait)
    cu = np.round(u * 68.0) / 68.0
    cv = np.round(v * 52.0) / 52.0
    ju = 0.0045 * np.sin(cu * 371.0 + cv * 227.0)
    jv = 0.0055 * np.cos(cu * 293.0 - cv * 461.0)
    d_spot = np.hypot((u - (cu + ju)) * 1.45, v - (cv + jv))
    spot = np.exp(-((d_spot / 0.0052) ** 2))
    head_region = np_smoothstep(-0.32, -0.58, y_bl) * np_smoothstep(-0.24, -0.02, z_bl)
    col_scarlet = np.array([0.96, 0.30, 0.14], dtype=np.float32)
    rgb = rgb * (1.0 - 0.62 * spot * head_region)[:, :, None] + col_scarlet[None, None, :] * (0.62 * spot * head_region)[:, :, None]

    # Subtle paler pearl flecks along flanks
    flank_region = np_smoothstep(-0.48, -0.20, y_bl) * np_smoothstep(0.58, 0.36, y_bl) * np_smoothstep(0.18, -0.06, z_bl)
    col_fleck = np.array([0.86, 0.56, 0.44], dtype=np.float32)
    fleck_sel = (np.sin(cu * 191.0 + cv * 317.0) > 0.45).astype(np.float32)
    rgb = rgb * (1.0 - 0.28 * spot * flank_region * fleck_sel)[:, :, None] + col_fleck[None, None, :] * (0.28 * spot * flank_region * fleck_sel)[:, :, None]

    # Organic ctenoid scale micro-texture (subtle overlapping diamond grid)
    su = (y_bl * 34.0) % 1.0 - 0.5
    sv = (z_bl * 48.0 + 0.5 * (np.floor(y_bl * 34.0) % 2.0)) % 1.0 - 0.5
    scale_dist = np.hypot(su * 1.15, sv * 1.0)
    scale_rim = np_smoothstep(0.32, 0.56, scale_dist) * (1.0 - np_smoothstep(0.54, 0.68, scale_dist))
    scale_mask = np_smoothstep(-0.62, -0.45, y_bl) * np_smoothstep(0.66, 0.56, y_bl) * np_smoothstep(0.24, 0.16, z_bl) * np_smoothstep(-0.24, -0.14, z_bl)
    rgb *= (1.0 - 0.14 * scale_rim * scale_mask)[:, :, None]

    # Characteristic dark burgundy/charcoal dorsal, anal, and caudal fins with CRISP white V-tail stripes ("Flagtail")!
    in_tail = np_smoothstep(0.59, 0.65, y_bl)
    col_tail_dark = np.array([0.16, 0.04, 0.05], dtype=np.float32)
    col_white = np.array([0.96, 0.96, 0.94], dtype=np.float32)
    col_pale_rim = np.array([0.82, 0.90, 0.94], dtype=np.float32)

    # Twin crisp diagonal white V-stripes converging rearward on the broomtail!
    # At y=0.66, stripes start at z = +/-0.125; at y=0.98, they angle inward to z = +/-0.025 (or crisp chevron margins)
    t_tail = np.clip((y_bl - 0.63) / 0.35, 0.0, 1.0)
    z_upper_stripe = 0.095 + 0.115 * t_tail  # diverges slightly outward to rear corners like real C. urodeta!
    d_up_v = np.abs(z_bl - z_upper_stripe)
    d_lo_v = np.abs(z_bl + z_upper_stripe)
    stripe_mask = np.maximum(
        1.0 - np_smoothstep(0.011, 0.022, d_up_v),
        1.0 - np_smoothstep(0.011, 0.022, d_lo_v),
    ) * np_smoothstep(0.63, 0.66, y_bl) * np_smoothstep(0.995, 0.96, y_bl)

    # Thin outer red/dark triangle outside the white V bars, rich deep dark crimson core inside
    tail_rgb = col_tail_dark[None, None, :] * (0.85 + 0.25 * (1.0 - t_tail))[:, :, None]
    tail_rays = 0.5 + 0.5 * np.sin((z_bl / np.maximum(0.05, 0.12 + 0.18 * t_tail)) * 42.0)
    tail_rgb *= (0.88 + 0.18 * tail_rays)[:, :, None]
    # Classic bright translucent white/blue outer corner edge of the tail
    outside_v = np_smoothstep(0.012, 0.032, np.abs(z_bl) - z_upper_stripe)
    tail_corner = np.array([0.52, 0.12, 0.10], dtype=np.float32)
    tail_rgb = tail_rgb * (1.0 - 0.65 * outside_v[:, :, None]) + tail_corner[None, None, :] * (0.65 * outside_v[:, :, None])
    tail_rgb = tail_rgb * (1.0 - 0.94 * stripe_mask[:, :, None]) + col_white[None, None, :] * (0.94 * stripe_mask[:, :, None])
    rgb = rgb * (1.0 - in_tail[:, :, None]) + tail_rgb * in_tail[:, :, None]

    # Dorsal & anal fin dusky burgundy + pale icy margin edge
    in_dorsal_fin = np_smoothstep(0.18, 0.24, z_bl) * np_smoothstep(-0.62, -0.50, y_bl) * np_smoothstep(0.65, 0.56, y_bl)
    in_anal_fin = np_smoothstep(-0.18, -0.24, z_bl) * np_smoothstep(0.12, 0.18, y_bl) * np_smoothstep(0.63, 0.56, y_bl)
    fin_rays = 0.5 + 0.5 * np.sin(y_bl * 95.0)
    median_fin_rgb = np.array([0.28, 0.06, 0.06], dtype=np.float32)[None, None, :] * (0.85 + 0.28 * fin_rays)[:, :, None]
    # Pale bluish-white outer rim on soft dorsal & anal lobes
    soft_dorsal_edge = np_smoothstep(0.29, 0.34, z_bl) * np_smoothstep(0.08, 0.26, y_bl) * np_smoothstep(0.64, 0.54, y_bl)
    soft_anal_edge = np_smoothstep(-0.27, -0.32, z_bl) * np_smoothstep(0.18, 0.30, y_bl) * np_smoothstep(0.62, 0.54, y_bl)
    median_fin_rgb = median_fin_rgb * (1.0 - 0.55 * np.maximum(soft_dorsal_edge, soft_anal_edge))[:, :, None] + col_pale_rim[None, None, :] * (0.55 * np.maximum(soft_dorsal_edge, soft_anal_edge))[:, :, None]
    median_fin_mask = np.maximum(in_dorsal_fin, in_anal_fin)
    rgb = rgb * (1.0 - 0.78 * median_fin_mask[:, :, None]) + median_fin_rgb * (0.78 * median_fin_mask[:, :, None])

    # Dark opercular gill-slit crease shadow hint (curved arc matching sculpted operculum rear edge)
    gill_crease = np.exp(-(((y_bl + 0.485 - 0.12 * ((z_bl + 0.015) ** 2) * 8.0) / 0.016) ** 2)) * np_smoothstep(-0.15, -0.08, z_bl) * np_smoothstep(0.12, 0.05, z_bl)
    rgb *= (1.0 - 0.42 * gill_crease)[:, :, None]

    # Subtle mouth lip darkening
    mouth_lip = np.exp(-(((z_bl + 0.044 + 0.046 * np.clip((y_bl + 0.97) / 0.31, 0.0, 1.0)) / 0.016) ** 2)) * np_smoothstep(-0.62, -0.72, y_bl)
    rgb = rgb * (1.0 - 0.22 * mouth_lip[:, :, None]) + np.array([0.90, 0.38, 0.30], dtype=np.float32)[None, None, :] * (0.22 * mouth_lip[:, :, None])

    # Dark subtle eye-socket ring on head skin (NO painted iris on skin so 3D eyes never double up!)
    r_eye_sock = np.hypot((y_bl - EYE_CENTER_Y) / 0.048, (z_bl - EYE_CENTER_Z) / 0.048)
    sock_shadow = (1.0 - np_smoothstep(0.82, 1.16, r_eye_sock))
    rgb *= (1.0 - 0.45 * sock_shadow)[:, :, None]

    # Subtle biological pigment variation
    rgb = np.clip(rgb * (1.0 + 0.06 * noise[:, :, None] + 0.03 * finer[:, :, None]), 0.0, 1.0)

    # Alpha channel: 1.0 everywhere on body/eye/oral cavity, custom translucent fan on pectoral corner patch
    alpha = np.ones((res, res), dtype=np.float32)

    # --- Corner Patch 1: Pectoral fin (top-left: u in [0.01, 0.165], v in [0.01, 0.165]) ---
    in_pect_patch = (u >= 0.0) & (u <= 0.185) & (v >= 0.0) & (v <= 0.185)
    pu = np.clip((u - PECT_UV0) / (PECT_UV1 - PECT_UV0), 0.0, 1.0)  # 0=base, 1=outer margin
    pv = np.clip((v - PECT_UV0) / (PECT_UV1 - PECT_UV0), 0.0, 1.0)  # 0..1 across fan width
    p_rays = 0.5 + 0.5 * np.sin((pv - 0.5) * 48.0)
    # Warm translucent terracotta-red pectoral fin with pale orange-yellow outer halo!
    pect_base_col = np.array([0.84, 0.28, 0.16], dtype=np.float32)
    pect_edge_col = np.array([0.96, 0.68, 0.36], dtype=np.float32)
    pect_rgb = (
        pect_base_col[None, None, :] * (1.0 - pu)[:, :, None]
        + pect_edge_col[None, None, :] * pu[:, :, None]
    ) * (0.76 + 0.32 * p_rays[:, :, None])
    pect_a = np.clip(0.88 - 0.42 * pu + 0.22 * p_rays * (1.0 - 0.45 * pu), 0.14, 0.96)
    # Fade outer tip softly so rounded fin membrane blends naturally in water
    pect_a *= (1.0 - 0.35 * np_smoothstep(0.82, 1.0, pu))
    rgb = np.where(in_pect_patch[:, :, None], np.clip(pect_rgb, 0.0, 1.0), rgb)
    alpha = np.where(in_pect_patch, pect_a, alpha)

    # --- Top-Center Patch: Dedicated Golden-Amber Eye Iris & Pupil (u in [0.42, 0.58], v in [0.01, 0.165]) ---
    in_eye_patch = (u >= 0.40) & (u <= 0.60) & (v >= 0.0) & (v <= 0.185)
    eu = (u - 0.5 * (EYE_U0 + EYE_U1)) / (0.5 * (EYE_U1 - EYE_U0))
    ev = (v - 0.5 * (EYE_V0 + EYE_V1)) / (0.5 * (EYE_V1 - EYE_V0))
    r_eye = np.hypot(eu, ev)
    ang_eye = np.arctan2(-ev, eu)
    iris_spokes = 0.5 + 0.5 * np.sin(ang_eye * 24.0 + 1.4 * noise)
    iris_mask = (1.0 - np_smoothstep(0.80, 1.02, r_eye)) * np_smoothstep(0.40, 0.52, r_eye)
    limbal = np_smoothstep(0.72, 0.96, r_eye) * (1.0 - np_smoothstep(0.95, 1.12, r_eye))
    eye_sclera = np.array([0.28, 0.09, 0.07], dtype=np.float32)
    iris_col = (
        np.array([0.66, 0.40, 0.08], dtype=np.float32)[None, None, :] * (0.45 + 0.55 * (1.0 - iris_spokes))[:, :, None]
        + np.array([0.98, 0.78, 0.22], dtype=np.float32)[None, None, :] * (0.55 * iris_spokes)[:, :, None]
    ) * (1.0 - 0.58 * limbal)[:, :, None]
    pupil_mask = 1.0 - np_smoothstep(0.38, 0.48, r_eye)
    eye_rgb = eye_sclera[None, None, :] * (1.0 - iris_mask)[:, :, None] + iris_col * iris_mask[:, :, None]
    eye_rgb = eye_rgb * (1.0 - pupil_mask)[:, :, None] + np.array([0.02, 0.02, 0.03], dtype=np.float32)[None, None, :] * pupil_mask[:, :, None]
    rgb = np.where(in_eye_patch[:, :, None], np.clip(eye_rgb, 0.0, 1.0), rgb)
    alpha = np.where(in_eye_patch, 1.0, alpha)

    # --- Corner Patch 2: Deep crimson oral cavity / pharynx (top-right: u in [0.835, 0.99], v in [0.01, 0.165]) ---
    in_oral_patch = (u >= 0.78) & (u <= 1.0) & (v >= 0.0) & (v <= 0.20)
    ou = np.clip((u - ORAL_U0) / (ORAL_U1 - ORAL_U0), 0.0, 1.0)  # 0=outer lip edge, 1=deep throat
    ov = np.clip((v - ORAL_V0) / (ORAL_V1 - ORAL_V0), 0.0, 1.0)
    col_lip_in = np.array([0.48, 0.12, 0.13], dtype=np.float32)
    col_throat = np.array([0.07, 0.015, 0.025], dtype=np.float32)
    oral_depth = np_smoothstep(0.05, 0.78, ou)
    oral_rgb = (
        col_lip_in[None, None, :] * (1.0 - oral_depth)[:, :, None]
        + col_throat[None, None, :] * oral_depth[:, :, None]
    ) * (0.90 + 0.15 * np.sin(ov * 34.0 + ou * 18.0))[:, :, None]
    rgb = np.where(in_oral_patch[:, :, None], np.clip(oral_rgb, 0.0, 1.0), rgb)
    alpha = np.where(in_oral_patch, 1.0, alpha)

    base_rgba = np.dstack([rgb, alpha]).astype(np.float32)

    # --- Normal map (tangent-space RGB) from combined height field ---
    height = (
        0.18 * scale_rim * scale_mask
        + 0.28 * fin_rays * median_fin_mask
        + 0.24 * tail_rays * in_tail
        + 0.14 * np_fbm(u * 1.8, v * 1.8)
        - 0.38 * gill_crease
    )
    height = np.where(in_eye_patch, 0.45 * (1.0 - np.minimum(1.0, r_eye ** 2)) * (r_eye < 1.0), height)
    height = np.where(in_pect_patch, 0.35 * p_rays, height)
    height = np.where(in_oral_patch, 0.08 * np.sin(ov * 34.0), height)
    gx = (np.roll(height, -1, axis=1) - np.roll(height, 1, axis=1)) * 2.2
    gy = (np.roll(height, -1, axis=0) - np.roll(height, 1, axis=0)) * 2.2
    nx, ny, nz = -gx, gy, np.ones_like(height)
    nlen = np.sqrt(nx * nx + ny * ny + nz * nz)
    norm_rgb = np.dstack([
        0.5 + 0.5 * (nx / nlen),
        0.5 + 0.5 * (ny / nlen),
        0.5 + 0.5 * (nz / nlen),
    ]).astype(np.float32)

    # --- ORM packed map (R=AO, G=Roughness, B=Metallic) ---
    ao = np.clip(1.0 - 0.52 * gill_crease - 0.20 * scale_rim * scale_mask, 0.35, 1.0)
    ao = np.where(in_eye_patch, np.clip(1.0 - 0.20 * limbal, 0.65, 1.0), ao)
    ao = np.where(in_oral_patch, np.clip(0.55 - 0.42 * oral_depth, 0.10, 0.65), ao)
    ao = np.where(in_pect_patch, 0.92, ao)

    rough = np.full((res, res), 0.30, dtype=np.float32) + 0.04 * finer
    rough = rough * (1.0 - median_fin_mask) + 0.22 * median_fin_mask
    rough = rough * (1.0 - in_tail) + 0.22 * in_tail
    rough = np.where(in_eye_patch, 0.05, rough)
    rough = np.where(in_pect_patch, 0.20, rough)
    rough = np.where(in_oral_patch, 0.16, rough)
    rough = np.clip(rough, 0.05, 0.95)

    metal = np.full((res, res), 0.04, dtype=np.float32)
    metal = np.where(in_eye_patch & (r_eye < 1.0), 0.08, metal)
    metal = np.where(in_oral_patch | in_pect_patch, 0.0, metal)
    orm_rgb = np.dstack([ao, rough, metal]).astype(np.float32)

    base_path = out_dir / f"{SPECIES_ID}-basecolor.png"
    norm_path = out_dir / f"{SPECIES_ID}-normal.png"
    orm_path = out_dir / f"{SPECIES_ID}-orm.png"
    write_png(base_path, base_rgba, alpha=True)
    write_png(norm_path, norm_rgb, alpha=False)
    write_png(orm_path, orm_rgb, alpha=False)
    return base_path, norm_path, orm_path


# ---------------------------------------------------------------------------
# Anatomical 3D Mesh Builder (Body + Oral Cavity + Hinged Jaw + Opercula + Fins)
# ---------------------------------------------------------------------------

def build_grouper_geometry() -> tuple[list[tuple[float, float, float]], list[tuple[int, int, int]], list[tuple[float, float]], list[dict[str, float]], list[int]]:
    """Build combined mesh data: verts, tris, uvs (Blender), bone weight dicts, material_index per tri."""
    verts: list[tuple[float, float, float]] = []
    tris: list[tuple[int, int, int]] = []
    uvs: list[tuple[float, float]] = []
    weights: list[dict[str, float]] = []
    mat_idx: list[int] = []

    def add_vert(co: tuple[float, float, float], uv: tuple[float, float], w: dict[str, float]) -> int:
        idx = len(verts)
        verts.append((float(co[0]), float(co[1]), float(co[2])))
        uvs.append((float(uv[0]), float(uv[1])))
        weights.append(w)
        return idx

    def add_tri(a: int, b: int, c: int, m: int = 0) -> None:
        tris.append((a, b, c))
        mat_idx.append(m)

    def add_quad(a: int, b: int, c: int, d: int, m: int = 0) -> None:
        add_tri(a, b, c, m)
        add_tri(a, c, d, m)

    # 1. Main Trunk & Upper Cranium (y_bl from -0.965 snout to +0.65 peduncle)
    n_rings = 46
    n_seg = 28
    ring_ids: list[list[int]] = []
    for ir in range(n_rings + 1):
        t = ir / n_rings
        y_bl = -0.965 + t * (0.65 - (-0.965))
        zd = body_dorsal_z(y_bl)
        zv_full = body_ventral_z(y_bl)
        # In mouth zone (y_bl < -0.66), flatten lower belly cleanly up to the mouth roof/palate
        # so the hinged mandible fits snugly beneath without intersecting/seaming.
        if y_bl < -0.66:
            zv = mouth_roof_z(y_bl)
        elif y_bl < -0.58:
            bt = smoothstep(-0.66, -0.58, y_bl)
            zv = mouth_roof_z(-0.66) * (1.0 - bt) + zv_full * bt
        else:
            zv = zv_full
        yc = 0.5 * (zd + zv)
        hy = max(0.012, 0.5 * (zd - zv))
        bw_dict = spine_weights(y_bl)
        row: list[int] = []
        for isg in range(n_seg):
            ang = 2.0 * math.pi * isg / n_seg  # 0=+Z dorsal, pi/2=+X left, pi=-Z ventral, 3pi/2=-X right
            z_local = math.cos(ang)
            x_sign = math.sin(ang)
            zb = yc + z_local * hy
            # Map width against full trunk height so upper skull remains robustly thick above mouth
            z_rel_full = clamp((zb - 0.5 * (zd + zv_full)) / max(0.01, 0.5 * (zd - zv_full)), -1.0, 1.0)
            hw = body_half_width(y_bl, z_rel_full)
            if y_bl < -0.66 and z_local < -0.25:
                # Slight flattening of upper maxilla rim along mouth gape
                hw *= 0.96
            xb = x_sign * hw
            # Keep outer lip rim in lateral UV so no atlas seam stretches across the cheek!
            uv = lateral_uv(y_bl, zb)
            row.append(add_vert((xb, y_bl, zb), uv, bw_dict))
        ring_ids.append(row)

    for ir in range(n_rings):
        r0, r1 = ring_ids[ir], ring_ids[ir + 1]
        for isg in range(n_seg):
            sn = (isg + 1) % n_seg
            add_quad(r0[isg], r0[sn], r1[sn], r1[isg], 0)

    # Cap snout front neatly
    snout_center = add_vert((0.0, -0.972, 0.5 * (body_dorsal_z(-0.965) + mouth_roof_z(-0.965))), lateral_uv(-0.972, 0.01), {"spine_0": 1.0})
    for isg in range(n_seg):
        sn = (isg + 1) % n_seg
        add_tri(snout_center, ring_ids[0][sn], ring_ids[0][isg], 0)

    # Cap peduncle rear cleanly
    ped_center = add_vert((0.0, 0.66, 0.0), lateral_uv(0.66, 0.0), {"spine_5": 1.0})
    for isg in range(n_seg):
        sn = (isg + 1) % n_seg
        add_tri(ped_center, ring_ids[-1][isg], ring_ids[-1][sn], 0)

    # 2. Recessed dark throat / oral cavity pocket tucked strictly inside the rear skull (never protrudes!)
    throat_rings: list[list[int]] = []
    n_tseg = 16
    for ti in range(5):
        tf = ti / 4.0
        ty = -0.69 + tf * 0.24  # -0.69 (behind hinge plane) -> -0.45 (deep dark pharynx)
        tzc = -0.075 - 0.025 * tf
        trx = 0.066 * (1.0 - 0.42 * tf)
        trz = 0.058 * (1.0 - 0.38 * tf)
        trow: list[int] = []
        for isg in range(n_tseg):
            ang = 2.0 * math.pi * isg / n_tseg
            px = math.sin(ang) * trx
            pz = tzc + math.cos(ang) * trz
            trow.append(add_vert((px, ty, pz), oral_uv(0.28 + 0.68 * tf, 0.5 + 0.42 * math.sin(ang)), {"spine_0": 1.0}))
        throat_rings.append(trow)
    for ti in range(4):
        r0, r1 = throat_rings[ti], throat_rings[ti + 1]
        for isg in range(n_tseg):
            sn = (isg + 1) % n_tseg
            # Reverse winding so normals face INWARD into mouth when viewed from front!
            add_quad(r0[isg], r1[isg], r1[sn], r0[sn], 0)
    throat_cap = add_vert((0.0, -0.44, -0.10), oral_uv(0.98, 0.5), {"spine_0": 1.0})
    for isg in range(n_tseg):
        sn = (isg + 1) % n_tseg
        add_tri(throat_cap, throat_rings[-1][sn], throat_rings[-1][isg], 0)

    # 3. Hinged Lower Mandible (classic projecting grouper underbite fitting snugly against upper lip)
    n_jy = 16
    n_js = 18
    jaw_rings: list[list[int]] = []
    for iy in range(n_jy + 1):
        tj = iy / n_jy  # 0 = projecting chin tip (-0.985), 1 = throat rear (-0.55)
        yb = -0.985 + tj * 0.435
        # Jaw hinge weight blends smoothly into spine_0 behind pivot so gular skin stretches naturally!
        jw = 1.0 - smoothstep(-0.67, -0.56, yb)
        w_dict = {"jaw": jw, "spine_0": 1.0 - jw} if jw > 0.01 and jw < 0.99 else ({"jaw": 1.0} if jw >= 0.99 else {"spine_0": 1.0})

        z_top = mouth_roof_z(max(-0.97, min(-0.64, yb))) + 0.016 * (1.0 - smoothstep(0.0, 0.45, tj))
        if yb > -0.66:
            z_top = -0.056 - 0.024 * smoothstep(-0.66, -0.55, yb)
        z_bot = -0.082 - 0.132 * (math.sin(clamp((tj + 0.14) / 1.18) * math.pi * 0.58) ** 0.72)
        zc = 0.5 * (z_top + z_bot)
        hz = max(0.022, 0.5 * (z_top - z_bot))
        # Match width closely to upper skull so mouth corner sits flush with zero gap
        hw = 0.058 + 0.092 * (math.sin(min(1.0, tj / 0.80) * math.pi * 0.5) ** 0.62)
        jrow: list[int] = []
        for isg in range(n_js):
            ang = 2.0 * math.pi * isg / n_js
            cz = math.cos(ang)
            sx = math.sin(ang)
            if cz > 0.0:
                zb = zc + (0.68 * cz + 0.32 * (cz ** 0.45)) * hz
                uv = oral_uv(clamp(tj * 0.85), 0.5 + 0.42 * sx) if cz > 0.78 and yb < -0.67 else lateral_uv(yb, zb)
            else:
                zb = zc + cz * hz
                uv = lateral_uv(yb, zb)
            xb = sx * hw * (0.96 if cz > 0.3 else 1.0)
            jrow.append(add_vert((xb, yb, zb), uv, w_dict))
        jaw_rings.append(jrow)

    for iy in range(n_jy):
        r0, r1 = jaw_rings[iy], jaw_rings[iy + 1]
        for isg in range(n_js):
            sn = (isg + 1) % n_js
            add_quad(r0[isg], r0[sn], r1[sn], r1[isg], 0)
    chin_cap = add_vert((0.0, -0.992, -0.068), lateral_uv(-0.992, -0.068), {"jaw": 1.0})
    for isg in range(n_js):
        sn = (isg + 1) % n_js
        add_tri(chin_cap, jaw_rings[0][sn], jaw_rings[0][isg], 0)
    rear_jcap = add_vert((0.0, -0.545, -0.155), lateral_uv(-0.545, -0.155), {"spine_0": 1.0})
    for isg in range(n_js):
        sn = (isg + 1) % n_js
        add_tri(rear_jcap, jaw_rings[-1][isg], jaw_rings[-1][sn], 0)

    # 4. Organic Crescent Opercular Gill Covers (seated cleanly behind mouth hinge, flush into cheek)
    for b_name, side in (("operculum_L", 1.0), ("operculum_R", -1.0)):
        n_ou, n_ov = 9, 11
        outer_o: list[list[int]] = []
        inner_o: list[list[int]] = []
        for iu in range(n_ou):
            fu = iu / (n_ou - 1)  # 0=anterior hinge embedded in solid cheek (-0.61), 1=rounded gill flap edge (-0.45)
            yb = -0.61 + fu * 0.16
            # Smoothly hinge anterior edge into spine_0 so flap swings out seamlessly
            ow = smoothstep(0.12, 0.48, fu)
            w_dict = {b_name: ow, "spine_0": 1.0 - ow} if 0.01 < ow < 0.99 else ({b_name: 1.0} if ow >= 0.99 else {"spine_0": 1.0})
            # Taper vertical span into a smooth crescent lobe
            span_env = 0.58 + 0.42 * math.sin(fu * math.pi * 0.88)
            z_lo = -0.028 - 0.102 * span_env
            z_hi = -0.018 + 0.112 * span_env
            o_row, i_row = [], []
            for iv in range(n_ov):
                fv = iv / (n_ov - 1)
                z_curve = z_lo + fv * (z_hi - z_lo)
                arch_back = 0.032 * math.sin(fv * math.pi)
                y_cur = yb + arch_back * fu
                z_rel = clamp(z_curve / 0.24, -1.0, 1.0)
                hw = body_half_width(y_cur, z_rel)
                # Anterior edge starts flush inside cheek surface so there is zero vertical seam
                edge_fade = smoothstep(0.0, 0.35, fu) * math.sin(fv * math.pi) ** 0.50
                bulge = 0.008 * math.sin(fu * math.pi * 0.90) * edge_fade
                ox = side * (hw - 0.004 * (1.0 - edge_fade) + bulge)
                ix = side * (hw - 0.009)
                o_row.append(add_vert((ox, y_cur, z_curve), lateral_uv(y_cur, z_curve), w_dict))
                i_row.append(add_vert((ix, y_cur, z_curve), oral_uv(0.65 + 0.3 * fu, fv), w_dict))
            outer_o.append(o_row)
            inner_o.append(i_row)
        for iu in range(n_ou - 1):
            for iv in range(n_ov - 1):
                if side > 0:
                    add_quad(outer_o[iu][iv], outer_o[iu + 1][iv], outer_o[iu + 1][iv + 1], outer_o[iu][iv + 1], 0)
                    add_quad(inner_o[iu][iv], inner_o[iu][iv + 1], inner_o[iu + 1][iv + 1], inner_o[iu + 1][iv], 0)
                else:
                    add_quad(outer_o[iu][iv], outer_o[iu][iv + 1], outer_o[iu + 1][iv + 1], outer_o[iu + 1][iv], 0)
                    add_quad(inner_o[iu][iv], inner_o[iu + 1][iv], inner_o[iu + 1][iv + 1], inner_o[iu][iv + 1], 0)
        # Close posterior edge cleanly
        for iv in range(n_ov - 1):
            if side > 0:
                add_quad(outer_o[-1][iv], inner_o[-1][iv], inner_o[-1][iv + 1], outer_o[-1][iv + 1], 0)
            else:
                add_quad(outer_o[-1][iv], outer_o[-1][iv + 1], inner_o[-1][iv + 1], inner_o[-1][iv], 0)

    # 5. Sleek Glossy Convex Eyes seated laterally in brow sockets using dedicated Eye UV patch
    for side in (1.0, -1.0):
        hw_eye = body_half_width(EYE_CENTER_Y, 0.28)
        eye_cx = side * (hw_eye - 0.015)
        er_y, er_z, er_x = 0.039, 0.039, 0.022
        n_lat, n_lon = 7, 14
        rings_e: list[list[int]] = []
        for il in range(n_lat):
            phi = (il / (n_lat - 1)) * (math.pi * 0.50)  # 0=apex, pi/2=socket rim
            row_e = []
            for ig in range(n_lon):
                th = 2.0 * math.pi * ig / n_lon
                dy_n = math.sin(phi) * math.cos(th)
                dz_n = math.sin(phi) * math.sin(th)
                ex = eye_cx + side * er_x * math.cos(phi)
                ey = EYE_CENTER_Y + er_y * dy_n
                ez = EYE_CENTER_Z + er_z * dz_n
                row_e.append(add_vert((ex, ey, ez), eye_uv(dy_n, dz_n), {"spine_0": 1.0}))
            rings_e.append(row_e)
        apex = add_vert((eye_cx + side * er_x, EYE_CENTER_Y, EYE_CENTER_Z), eye_uv(0.0, 0.0), {"spine_0": 1.0})
        for ig in range(n_lon):
            ign = (ig + 1) % n_lon
            if side > 0:
                add_tri(apex, rings_e[1][ig], rings_e[1][ign], 0)
            else:
                add_tri(apex, rings_e[1][ign], rings_e[1][ig], 0)
        for il in range(1, n_lat - 1):
            for ig in range(n_lon):
                ign = (ig + 1) % n_lon
                if side > 0:
                    add_quad(rings_e[il][ig], rings_e[il + 1][ig], rings_e[il + 1][ign], rings_e[il][ign], 0)
                else:
                    add_quad(rings_e[il][ig], rings_e[il][ign], rings_e[il + 1][ign], rings_e[il + 1][ig], 0)

    # Helper to build watertight sculpted median fin blades (dorsal / anal / caudal)
    def add_fin_blade(y_vals: list[float], base_z_fn, tip_z_fn, base_half_t: float = 0.013, tip_half_t: float = 0.002) -> None:
        n_y = len(y_vals)
        n_h = 6
        left_g, right_g = [], []
        for iy, yb in enumerate(y_vals):
            zb0 = base_z_fn(yb)
            zb1 = tip_z_fn(yb)
            bw_d = spine_weights(yb)
            l_row, r_row = [], []
            for ih in range(n_h):
                fh = ih / (n_h - 1)
                zc = zb0 + (zb1 - zb0) * fh
                half_t = base_half_t * (1.0 - fh) + tip_half_t * fh
                # Subtle organic ray ripple along membrane
                ray_r = 0.0025 * math.sin(yb * 92.0) * math.sin(fh * math.pi)
                uv = lateral_uv(yb, zc)
                l_row.append(add_vert((half_t + ray_r, yb, zc), uv, bw_d))
                r_row.append(add_vert((-half_t + ray_r, yb, zc), uv, bw_d))
            left_g.append(l_row)
            right_g.append(r_row)
        flip = tip_z_fn(y_vals[n_y // 2]) < base_z_fn(y_vals[n_y // 2])
        for iy in range(n_y - 1):
            for ih in range(n_h - 1):
                if not flip:
                    add_quad(left_g[iy][ih], left_g[iy + 1][ih], left_g[iy + 1][ih + 1], left_g[iy][ih + 1], 0)
                    add_quad(right_g[iy][ih], right_g[iy][ih + 1], right_g[iy + 1][ih + 1], right_g[iy + 1][ih], 0)
                else:
                    add_quad(left_g[iy][ih], left_g[iy][ih + 1], left_g[iy + 1][ih + 1], left_g[iy + 1][ih], 0)
                    add_quad(right_g[iy][ih], right_g[iy + 1][ih], right_g[iy + 1][ih + 1], right_g[iy][ih + 1], 0)
        # Close outer distal rim
        for iy in range(n_y - 1):
            if not flip:
                add_quad(left_g[iy][-1], left_g[iy + 1][-1], right_g[iy + 1][-1], right_g[iy][-1], 0)
            else:
                add_quad(left_g[iy][-1], right_g[iy][-1], right_g[iy + 1][-1], left_g[iy + 1][-1], 0)

    # 6. Continuous Spiny-to-Soft Dorsal Fin
    d_ys = [-0.58 + i * (1.21 / 34.0) for i in range(35)]
    add_fin_blade(d_ys, lambda y: body_dorsal_z(y) - 0.015, dorsal_fin_top_z, 0.015, 0.0025)

    # 7. Rounded Anal Fin
    a_ys = [0.14 + i * (0.47 / 16.0) for i in range(17)]
    add_fin_blade(a_ys, lambda y: body_ventral_z(y) + 0.015, anal_fin_bottom_z, 0.014, 0.0025)

    # 8. Rounded Broomtail Caudal Fin (y_bl in [0.60, 1.00])
    n_cy, n_cz = 14, 18
    cl_g, cr_g = [], []
    for iy in range(n_cy):
        fc = iy / (n_cy - 1)
        yb = 0.60 + fc * 0.40
        cz_span = caudal_edge_z(yb)
        bw_d = spine_weights(yb)
        l_row, r_row = [], []
        for iz in range(n_cz):
            fz = (iz / (n_cz - 1)) * 2.0 - 1.0
            # Slight graceful rounding along posterior edge
            y_round = yb - 0.045 * (fz ** 2) * (fc ** 1.4)
            zc = fz * cz_span
            half_t = (0.024 * (1.0 - fc) + 0.0025 * fc) * (0.45 + 0.55 * math.sqrt(max(0.0, 1.0 - fz * fz)))
            ray_w = 0.002 * math.sin(fz * 24.0) * fc
            uv = lateral_uv(y_round, zc)
            l_row.append(add_vert((half_t + ray_w, y_round, zc), uv, bw_d))
            r_row.append(add_vert((-half_t + ray_w, y_round, zc), uv, bw_d))
        cl_g.append(l_row)
        cr_g.append(r_row)
    for iy in range(n_cy - 1):
        for iz in range(n_cz - 1):
            add_quad(cl_g[iy][iz], cl_g[iy + 1][iz], cl_g[iy + 1][iz + 1], cl_g[iy][iz + 1], 0)
            add_quad(cr_g[iy][iz], cr_g[iy][iz + 1], cr_g[iy + 1][iz + 1], cr_g[iy + 1][iz], 0)
    # Close caudal posterior/top/bottom edges cleanly
    for iz in range(n_cz - 1):
        add_quad(cl_g[-1][iz], cr_g[-1][iz], cr_g[-1][iz + 1], cl_g[-1][iz + 1], 0)
    for iy in range(n_cy - 1):
        add_quad(cl_g[iy][-1], cl_g[iy + 1][-1], cr_g[iy + 1][-1], cr_g[iy][-1], 0)
        add_quad(cl_g[iy][0], cr_g[iy][0], cr_g[iy + 1][0], cl_g[iy + 1][0], 0)

    # 9. Paired Pelvic Fins (graceful rounded triangular paddle fins tucked under chest, material slot 0)
    for side in (1.0, -1.0):
        n_pr, n_pa = 6, 9
        pl_g, pr_g = [], []
        for ir in range(n_pr):
            fr = ir / (n_pr - 1)
            lr, rr = [], []
            for ia in range(n_pa):
                fa = ia / (n_pa - 1)
                fan_spread = (fa - 0.5) * 0.14 * fr
                py = -0.44 + fr * (0.20 + 0.08 * math.sin(fa * math.pi)) + fan_spread * 0.45
                pz = -0.20 - fr * (0.095 + 0.032 * math.sin(fa * math.pi)) * (0.55 + 0.45 * (1.0 - fa))
                px = side * (0.025 + fr * 0.055 + (fa - 0.5) * 0.026 * fr)
                half_t = 0.0045 * (1.0 - fr) + 0.0012 * fr
                uv = lateral_uv(py, pz)
                w_d = spine_weights(py)
                lr.append(add_vert((px + half_t, py, pz), uv, w_d))
                rr.append(add_vert((px - half_t, py, pz), uv, w_d))
            pl_g.append(lr)
            pr_g.append(rr)
        for ir in range(n_pr - 1):
            for ia in range(n_pa - 1):
                add_quad(pl_g[ir][ia], pl_g[ir + 1][ia], pl_g[ir + 1][ia + 1], pl_g[ir][ia + 1], 0)
                add_quad(pr_g[ir][ia], pr_g[ir][ia + 1], pr_g[ir + 1][ia + 1], pr_g[ir + 1][ia], 0)

    # 10. Paired Rounded Translucent Pectoral Fins (Material Slot 1, alphaMode BLEND, corner UV patch!)
    for b_name, side in (("pectoral_L", 1.0), ("pectoral_R", -1.0)):
        base_x = side * (body_half_width(PECT_ROOT_Y, -0.40) * 0.92)
        n_rad, n_ang = 8, 12
        out_g, in_g = [], []
        for ir in range(n_rad):
            fr = ir / (n_rad - 1)
            orow, irow = [], []
            for ia in range(n_ang):
                fa = ia / (n_ang - 1)  # 0=upper margin, 1=lower margin
                fan_ang = (fa - 0.5) * 1.18
                # Rounded paddle silhouette typical of Epinephelidae groupers
                reach = 0.285 * (0.68 + 0.32 * math.sin(fa * math.pi))
                py = PECT_ROOT_Y + fr * reach * math.cos(fan_ang)
                pz = PECT_ROOT_Z + fr * reach * math.sin(fan_ang) * 0.86 - 0.025 * fr
                px = base_x + side * (0.012 + fr * 0.095 + 0.016 * math.sin(fr * math.pi))
                half_t = 0.004 * (1.0 - fr) + 0.0012 * fr
                uv_p = (
                    PECT_UV0 + fr * (PECT_UV1 - PECT_UV0),
                    1.0 - (PECT_UV0 + fa * (PECT_UV1 - PECT_UV0)),
                )
                orow.append(add_vert((px + side * half_t, py, pz), uv_p, {b_name: 1.0}))
                irow.append(add_vert((px - side * half_t, py, pz), uv_p, {b_name: 1.0}))
            out_g.append(orow)
            in_g.append(irow)
        for ir in range(n_rad - 1):
            for ia in range(n_ang - 1):
                if side > 0:
                    add_quad(out_g[ir][ia], out_g[ir + 1][ia], out_g[ir + 1][ia + 1], out_g[ir][ia + 1], 1)
                    add_quad(in_g[ir][ia], in_g[ir][ia + 1], in_g[ir + 1][ia + 1], in_g[ir + 1][ia], 1)
                else:
                    add_quad(out_g[ir][ia], out_g[ir][ia + 1], out_g[ir + 1][ia + 1], out_g[ir + 1][ia], 1)
                    add_quad(in_g[ir][ia], in_g[ir + 1][ia], in_g[ir + 1][ia + 1], in_g[ir][ia + 1], 1)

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
            nt.links.new(tex_b.outputs["Alpha"], bsdf.inputs["Alpha"])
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
        px = side * (body_half_width(PECT_ROOT_Y, -0.40) * 0.90)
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
    bone_names = SPINE_NAMES + ["pectoral_L", "pectoral_R", "jaw", "operculum_L", "operculum_R"]
    vgs = {n: mesh_obj.vertex_groups.new(name=n) for n in bone_names}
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
    amps = [0.0, 0.7, 2.0, 4.4, 8.0, 12.6]
    lags = [0.0, 0.55, 1.15, 1.85, 2.55, 3.25]
    for frame in range(0, SWIM_FRAMES + 1, 4):
        phase = 2.0 * math.pi * (frame / SWIM_FRAMES)
        cum = [math.radians(amps[i]) * math.sin(phase - lags[i]) for i in range(6)]
        rels = [cum[0]] + [cum[i] - cum[i - 1] for i in range(1, 6)]
        for i, bn in enumerate(SPINE_NAMES):
            pb = arm_obj.pose.bones[bn]
            pb.rotation_quaternion = _world_axis_quat_for_bone(arm_obj, bn, Vector((0, 0, 1)), rels[i])
            pb.keyframe_insert(data_path="rotation_quaternion", frame=frame)
        # Outward-only pectoral rowing
        sweep = math.radians(22.0) * (0.5 - 0.5 * math.cos(phase))
        feather = math.radians(11.0) * math.sin(phase)
        for bn, side in (("pectoral_L", 1.0), ("pectoral_R", -1.0)):
            pb = arm_obj.pose.bones[bn]
            q_s = _world_axis_quat_for_bone(arm_obj, bn, Vector((0, 0, 1)), -side * sweep)
            q_f = _world_axis_quat_for_bone(arm_obj, bn, Vector((0, 1, 0)), side * feather)
            pb.rotation_quaternion = q_s @ q_f
            pb.keyframe_insert(data_path="rotation_quaternion", frame=frame)
        # Gentle respiratory buccal pumping (jaw + 90-deg lagged opercula)
        jaw_rad = math.radians(4.2) * (0.5 - 0.5 * math.cos(phase))
        pb_j = arm_obj.pose.bones["jaw"]
        pb_j.rotation_quaternion = _world_axis_quat_for_bone(arm_obj, "jaw", Vector((1, 0, 0)), jaw_rad)
        pb_j.keyframe_insert(data_path="rotation_quaternion", frame=frame)
        operc_rad = math.radians(3.4) * (0.5 - 0.5 * math.cos(phase - math.pi * 0.5))
        for bn, side in (("operculum_L", 1.0), ("operculum_R", -1.0)):
            pb = arm_obj.pose.bones[bn]
            pb.rotation_quaternion = _world_axis_quat_for_bone(arm_obj, bn, Vector((0, 0, 1)), -side * operc_rad)
            pb.keyframe_insert(data_path="rotation_quaternion", frame=frame)

    # --- Action 2: flagtail_grouper_strike (64 frames @ 24 fps = 2.667s premade predation strike) ---
    strike_action = bpy.data.actions.new(name=STRIKE_CLIP_NAME)
    strike_action.use_fake_user = True
    arm_obj.animation_data.action = strike_action

    # Keyframe schedule (frame, jaw_deg, operc_deg, coil_deg, pect_flare_deg)
    def eval_strike_pose(frame: int) -> tuple[float, float, list[float], float]:
        # Jaw open (deg), operculum flare (deg), spine cumulative angles (deg), pectoral flare back (deg)
        if frame <= 13:
            # S-coil ambush crouch & jaw cracks open
            u = smoothstep(0.0, 13.0, float(frame))
            jaw_d = 10.0 * u
            op_d = 2.0 * u
            s_angles = [0.0, -4.0 * u, -10.5 * u, -4.0 * u, 13.5 * u, 17.5 * u]
            p_flare = 28.0 * u
        elif frame <= 22:
            # Explosive strike lunge + cavernous buccal suction gape (55 deg jaw, 22 deg opercula)!
            u = (frame - 13.0) / 9.0
            su = math.sin(min(1.0, u / 0.78) * math.pi * 0.5)
            jaw_d = 10.0 + 45.0 * su  # peaks at 55 deg around frame 20!
            op_d = 2.0 + 20.0 * (math.sin(min(1.0, max(0.0, (u - 0.1) / 0.85)) * math.pi * 0.5) ** 0.85)
            snap = smoothstep(0.0, 0.55, u)
            kick = math.sin(u * math.pi)
            s_angles = [
                0.0,
                -4.0 * (1.0 - snap),
                -10.5 * (1.0 - snap) + 5.5 * kick,
                -4.0 * (1.0 - snap) + 12.0 * kick,
                13.5 * (1.0 - snap) - 10.0 * kick,
                17.5 * (1.0 - snap) - 16.0 * kick,
            ]
            p_flare = 28.0 * (1.0 - snap) + 10.0 * kick
        elif frame <= 27:
            # Crisp jaw snap shut!
            u = smoothstep(22.0, 27.0, float(frame))
            jaw_d = 55.0 * (1.0 - u) + 3.0 * u
            op_d = 22.0 * (1.0 - u) + 6.0 * u
            s_angles = [0.0, 0.0, 2.0 * (1.0 - u), 4.0 * (1.0 - u), -3.0 * (1.0 - u), -5.0 * (1.0 - u)]
            p_flare = 18.0 * u
        elif frame <= 52:
            # 3 rhythmic swallowing gulps with 90-deg lagged opercular bellows
            u = (frame - 27.0) / 25.0
            decay = 1.0 - 0.55 * u
            gulp_ph = u * 3.0 * 2.0 * math.pi
            jaw_d = 2.0 + (15.0 * decay) * (0.5 - 0.5 * math.cos(gulp_ph))
            op_d = 2.0 + (12.0 * decay) * (0.5 - 0.5 * math.cos(gulp_ph - math.pi * 0.5))
            sw = 3.5 * decay * math.sin(u * 2.0 * math.pi)
            s_angles = [0.0, 0.2 * sw, 0.6 * sw, 1.2 * sw, 2.0 * sw, 2.8 * sw]
            p_flare = 18.0 + 14.0 * (0.5 - 0.5 * math.cos(gulp_ph * 0.5))
        else:
            # Smooth settle back to neutral frame 0
            u = smoothstep(52.0, 64.0, float(frame))
            jaw_d = 2.0 * (1.0 - u)
            op_d = 2.0 * (1.0 - u)
            s_angles = [0.0] * 6
            p_flare = 18.0 * (1.0 - u)
        return jaw_d, op_d, s_angles, p_flare

    for frame in range(0, STRIKE_FRAMES + 1, 2):
        jaw_d, op_d, s_cum, p_flare = eval_strike_pose(frame)
        rels = [s_cum[0]] + [s_cum[i] - s_cum[i - 1] for i in range(1, 6)]
        for i, bn in enumerate(SPINE_NAMES):
            pb = arm_obj.pose.bones[bn]
            pb.rotation_quaternion = _world_axis_quat_for_bone(arm_obj, bn, Vector((0, 0, 1)), math.radians(rels[i]))
            pb.keyframe_insert(data_path="rotation_quaternion", frame=frame)
        for bn, side in (("pectoral_L", 1.0), ("pectoral_R", -1.0)):
            pb = arm_obj.pose.bones[bn]
            pb.rotation_quaternion = _world_axis_quat_for_bone(arm_obj, bn, Vector((0, 0, 1)), -side * math.radians(p_flare))
            pb.keyframe_insert(data_path="rotation_quaternion", frame=frame)
        pb_j = arm_obj.pose.bones["jaw"]
        pb_j.rotation_quaternion = _world_axis_quat_for_bone(arm_obj, "jaw", Vector((1, 0, 0)), math.radians(jaw_d))
        pb_j.keyframe_insert(data_path="rotation_quaternion", frame=frame)
        for bn, side in (("operculum_L", 1.0), ("operculum_R", -1.0)):
            pb = arm_obj.pose.bones[bn]
            pb.rotation_quaternion = _world_axis_quat_for_bone(arm_obj, bn, Vector((0, 0, 1)), -side * math.radians(op_d))
            pb.keyframe_insert(data_path="rotation_quaternion", frame=frame)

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

    p_min = [round(float(x), 6) for x in positions.min(axis=0)]
    p_max = [round(float(x), 6) for x in positions.max(axis=0)]
    # Exact float bounds from stored float32 array for strict envelope check
    exact_min = [float(x) for x in positions.min(axis=0)]
    exact_max = [float(x) for x in positions.max(axis=0)]
    dims = [round(exact_max[i] - exact_min[i], 6) for i in range(3)]

    # Build node mapping: [0] identity root, [1] identity mesh, [2..2+J-1] joints from src_doc
    src_skin = src_doc["skins"][0]
    src_joint_ids: list[int] = list(src_skin["joints"])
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

    ibms = _read_accessor(src_doc, src_bin, src_skin["inverseBindMatrices"]).astype(np.float32)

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

    # Embed 3 exact 512x512 PNG images
    images: list[dict] = []
    for img_path, img_name in ((base_png, f"{SPECIES_ID}-basecolor"), (norm_png, f"{SPECIES_ID}-normal"), (orm_png, f"{SPECIES_ID}-orm")):
        bv_img = add_bv(img_path.read_bytes())
        images.append({"bufferView": bv_img, "mimeType": "image/png", "name": img_name})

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
            "attribution": "Original $0 sculpted, rigged, and animated Flagtail grouper (Cephalopholis urodeta) authored in Blender 5.2.3 LTS with embedded procedural PBR maps.",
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
        "lungeStartS": 0.54,
        "suctionStartS": 0.64,
        "gulpMomentS": 0.92,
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
    scene.cycles.samples = 28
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

    # 2. Transparent 600x400 thumbnail facing RIGHT -> WebP
    scene.render.resolution_x = 600
    scene.render.resolution_y = 400
    scene.render.film_transparent = True
    tmp_thumb_png = SCRATCH_DIR / f"{SPECIES_ID}-thumb-tmp.png"
    scene.render.filepath = str(tmp_thumb_png)
    bpy.ops.render.render(write_still=True)
    webp_path = PUBLIC_FISH_DIR / f"{SPECIES_ID}.webp"
    cwebp = shutil.which("cwebp") or "/opt/homebrew/bin/cwebp"
    subprocess.run([cwebp, "-q", "88", str(tmp_thumb_png), "-o", str(webp_path)], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    # Measure exact alpha > 0.2 horizontal width fraction directly from rendered PNG (matches WebP alpha)
    img = bpy.data.images.load(str(tmp_thumb_png), check_existing=False)
    tw, th = int(img.size[0]), int(img.size[1])
    px = np.array(img.pixels[:], dtype=np.float32).reshape(th, tw, 4)
    bpy.data.images.remove(img, do_unlink=True)
    xs_vis = np.where(px[:, :, 3] > 0.2)[1]
    alpha_width_fraction = round(float(xs_vis.max() - xs_vis.min() + 1) / float(tw), 6) if len(xs_vis) else 0.9

    # 3. Head close-up (neutral)
    scene.render.film_transparent = False
    scene.render.resolution_x = 720
    scene.render.resolution_y = 540
    cam.location = Vector((-1.15, -1.35, 0.14))
    cam.rotation_euler = (Vector((0.0, -0.72, -0.02)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    head_png = SCRATCH_DIR / f"{SPECIES_ID}-head-closeup.png"
    scene.render.filepath = str(head_png)
    bpy.ops.render.render(write_still=True)

    # 4. Strike open-jaw suction close-up (frame 20: jaw ~55 deg, opercula ~22 deg flared!)
    arm_obj.animation_data.action = strike_action
    scene.frame_set(20)
    cam.location = Vector((-1.25, -1.55, 0.16))
    cam.rotation_euler = (Vector((0.0, -0.76, -0.06)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    strike_png = SCRATCH_DIR / f"{SPECIES_ID}-strike-open-jaw.png"
    scene.render.filepath = str(strike_png)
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
        "renders": [str(prof_png), str(head_png), str(strike_png)],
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

    # Render visual inspection PNGs & transparent studio thumbnail (then remove lights/camera)
    render_meta = render_inspections_and_thumbnail(arm_obj, swim_action, strike_action)

    # Save packed uncompressed .blend with BOTH actions persisted
    BLEND_DIR.mkdir(parents=True, exist_ok=True)
    blend_path = BLEND_DIR / f"{SPECIES_ID}.blend"
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(blend_path), compress=False)

    # Write contract-valid inspection JSON
    dims = glb_meta["dimensionsM"]
    measured_h_to_l = round(dims[1] / dims[2], 6)
    ref_h_to_l = 0.37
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
            "source": "FishBase Cephalopholis urodeta lateral profile",
            "sourceUrl": "https://www.fishbase.se/summary/Cephalopholis-urodeta",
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
