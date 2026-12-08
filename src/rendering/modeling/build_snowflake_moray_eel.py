"""Photorealistic Blender 5.2.3 LTS Builder: Snowflake Moray Eel (`snowflake-moray-eel.glb`).

Builds an anatomically sculpted *Echidna nebulosa* forebody with:
- Muscular laterally compressed torso & arched nape tapering from rear cut (`z = 0.0`) to snout (`z = 2.0056`)
- Continuous fleshy dorsal fin crest along the spine ridge
- Sculpted blunt moray cranium with supraorbital brow sockets, recessed glossy 3D amber eyes & pupils,
  twin protruding bright-yellow anterior nasal tubules, recessed oval branchial gill pores, and
  articulated parted upper/lower jaws with moist pink palate & blunt pebble teeth
- 1024x1024 procedural biological PBR maps (BaseColor dendritic black-and-gold snowflake rosettes on
  pearl-ivory mucus skin, Normal dermal/orbital folds, packed ORM)
- Exact 5-bone armature hierarchy (`probe -> body_mid -> neck -> head @ (0, 0, 1.56) -> jaw`)
  and seamless 120-frame `crevice_idle` animation (breathing sway + cautious lookout + buccal jaw gape).

Saves packed `src/rendering/assets/splat-fish/blend/snowflake-moray-eel.blend`,
exports `src/rendering/assets/fish/snowflake-moray-eel.glb` (`<= 1.5 MB`, `<= 17k` tris),
and renders 3 headless Cycles verification shots to `SCRATCH_DIR`.
"""
from __future__ import annotations

import json
import math
import struct
import sys
import zlib
from pathlib import Path

import bpy
import numpy as np
from mathutils import Euler, Quaternion, Vector

REPO_ROOT = Path(__file__).resolve().parents[3]
OUT_GLB = REPO_ROOT / "src" / "rendering" / "assets" / "fish" / "snowflake-moray-eel.glb"
BLEND_PATH = REPO_ROOT / "src" / "rendering" / "assets" / "splat-fish" / "blend" / "snowflake-moray-eel.blend"
TEX_DIR = REPO_ROOT / "src" / "rendering" / "assets" / "splat-fish" / "blend" / "snowflake-moray-eel-textures"
SCRATCH_DIR = Path("/Users/ryantrapp/.gemini/antigravity/brain/d9fe2395-f615-4fc5-b896-fc4ccfc834ba/scratch/fish_audit")


def _clamp(x: float, lo: float = 0.0, hi: float = 1.0) -> float:
    return lo if x < lo else (hi if x > hi else x)


def _smoothstep(edge0: float, edge1: float, x: float) -> float:
    t = _clamp((x - edge0) / (edge1 - edge0)) if edge1 != edge0 else (1.0 if x >= edge1 else 0.0)
    return t * t * (3.0 - 2.0 * t)


def _clear_scene() -> None:
    if bpy.context.object and bpy.context.object.mode != "OBJECT":
        bpy.ops.object.mode_set(mode="OBJECT")
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for col in list(bpy.data.collections):
        bpy.data.collections.remove(col)
    for store in (
        bpy.data.meshes,
        bpy.data.armatures,
        bpy.data.materials,
        bpy.data.images,
        bpy.data.lights,
        bpy.data.cameras,
        bpy.data.actions,
        bpy.data.worlds,
    ):
        for item in list(store):
            store.remove(item, do_unlink=True)


def _png_chunk(tag: bytes, data: bytes) -> bytes:
    crc = zlib.crc32(tag)
    crc = zlib.crc32(data, crc) & 0xFFFFFFFF
    return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", crc)


def _write_png_rgb(filepath: Path, topdown_rgb: np.ndarray) -> None:
    h, w, _ = topdown_rgb.shape
    rgb = np.clip(np.round(topdown_rgb[:, :, :3] * 255.0), 0, 255).astype(np.uint8)
    sub = np.empty_like(rgb)
    sub[:, 0, :] = rgb[:, 0, :]
    sub[:, 1:, :] = (rgb[:, 1:, :].astype(np.int16) - rgb[:, :-1, :].astype(np.int16)) & 0xFF
    rows = np.concatenate([np.ones((h, 1), dtype=np.uint8), sub.reshape(h, w * 3)], axis=1)
    idat = zlib.compress(rows.tobytes(), level=9)
    ihdr = struct.pack(">2I5B", w, h, 8, 2, 0, 0, 0)
    filepath.write_bytes(b"\x89PNG\r\n\x1a\n" + _png_chunk(b"IHDR", ihdr) + _png_chunk(b"IDAT", idat) + _png_chunk(b"IEND", b""))


def _hash2(ix: np.ndarray, iy: np.ndarray, seed: int = 0) -> np.ndarray:
    n = (ix.astype(np.int64) * 374761393 + iy.astype(np.int64) * 668265263 + int(seed) * 1442695041) & 0x7FFFFFFF
    n = ((n ^ (n >> 13)) * 1274126177) & 0x7FFFFFFF
    n = n ^ (n >> 16)
    return (n & 0xFFFF).astype(np.float32) / 65535.0


def _value_noise(x: np.ndarray, y: np.ndarray, seed: int = 0) -> np.ndarray:
    ix = np.floor(x).astype(np.int32)
    iy = np.floor(y).astype(np.int32)
    fx = x - ix
    fy = y - iy
    ux = fx * fx * (3.0 - 2.0 * fx)
    uy = fy * fy * (3.0 - 2.0 * fy)
    a = _hash2(ix, iy, seed)
    b = _hash2(ix + 1, iy, seed)
    c = _hash2(ix, iy + 1, seed)
    d = _hash2(ix + 1, iy + 1, seed)
    return a * (1 - ux) * (1 - uy) + b * ux * (1 - uy) + c * (1 - ux) * uy + d * ux * uy


def _fbm(x: np.ndarray, y: np.ndarray, octaves: int = 4, seed: int = 0) -> np.ndarray:
    val = np.zeros_like(x, dtype=np.float32)
    amp = 0.5
    freq = 1.0
    norm = 0.0
    for oct_i in range(octaves):
        val += amp * _value_noise(x * freq, y * freq, seed + oct_i * 31)
        norm += amp
        amp *= 0.5
        freq *= 2.03
    return val / max(1e-6, norm)


def _generate_moray_textures(res: int = 768) -> tuple[Path, Path, Path]:
    """Generate 1024x1024 biological PBR maps for Echidna nebulosa (Snowflake Moray Eel).

    UV layout (`u` across width, `v_top` top=0..bottom=1):
      - `u in [0.00, 0.78]`: body & head skin (periodic vertically at `v_top in [0, 1]`,
        dorsal centerline at `v = 0.5`, flanks symmetrically around dorsal crest -> ventral belly at `v = 0 / 1`)
      - `u in [0.79, 0.89], v in [0.00, 0.50]`: glossy amber iris + black pupil eye map
      - `u in [0.79, 0.89], v in [0.50, 1.00]`: chrome-yellow nasal tubules
      - `u in [0.90, 1.00], v in [0.00, 0.50]`: inner rose-pink oral mucosa + rim shading
      - `u in [0.90, 1.00], v in [0.50, 1.00]`: off-white ivory blunt molariform teeth
    """
    TEX_DIR.mkdir(parents=True, exist_ok=True)
    xs = (np.arange(res, dtype=np.float32) + 0.5) / res
    ys = (np.arange(res, dtype=np.float32) + 0.5) / res
    u, v = np.meshgrid(xs, ys)

    # Periodic angular coordinate around body circumference: theta = 0 dorsal crest, +/-pi ventral belly
    theta = (v - 0.5) * 2.0 * math.pi
    dorsal_factor = np.clip(0.5 + 0.5 * np.cos(theta), 0.0, 1.0)
    lateral_dist = np.abs(np.abs(theta) - math.pi * 0.42)  # mid-flank band

    # Scale longitudinal coordinate inside body UV range [0, 0.78]
    u_body = np.clip(u / 0.78, 0.0, 1.0)
    # Local snout taper compensation so spots stay crisp & circular across the rounded snout (zero pole streaks!)
    taper = np.where(
        u_body > 0.85,
        np.maximum(0.24, np.sqrt(np.maximum(0.0, 1.0 - np.square((u_body - 0.85) / 0.15)))),
        1.0,
    ).astype(np.float32)
    v_wrap_sin = np.sin(theta)
    v_wrap_cos = np.cos(theta)

    # Organic domain warp so rosettes have dendritic snowflake tentacles, NEVER polka dots!
    wx = _fbm(u_body * 18.0 + v_wrap_cos * 1.4 * taper, np.sin(theta * 0.5) * 3.0 * taper + v_wrap_sin * 2.2 * taper, octaves=4, seed=11)
    wy = _fbm(u_body * 18.0 - v_wrap_sin * 1.6 * taper, v_wrap_cos * 2.4 * taper + 4.7, octaves=4, seed=29)
    wx2 = _fbm(u_body * 44.0 + 3.1, v_wrap_sin * 4.5 * taper + v_wrap_cos * 2.2 * taper, octaves=3, seed=53)
    wy2 = _fbm(u_body * 44.0 - 2.3, v_wrap_cos * 4.5 * taper - v_wrap_sin * 2.2 * taper + 9.2, octaves=3, seed=71)

    su = u_body * 22.0 + (wx - 0.5) * 1.35 + (wx2 - 0.5) * 0.55
    sv = (theta / math.pi) * 6.0 * taper + (wy - 0.5) * 1.15 + (wy2 - 0.5) * 0.45

    # Generate dendritic dark rosette centers along upper flank, mid-flank, dorsal crest, and cheeks/snout
    rng = np.random.default_rng(2026)
    rosette_mask = np.zeros_like(u, dtype=np.float32)
    gold_core_mask = np.zeros_like(u, dtype=np.float32)

    centers: list[tuple[float, float, float]] = []
    for i in range(16):
        uc = 0.04 + (i / 15.0) * 0.90 + rng.uniform(-0.014, 0.014)
        for sign in (-1.0, 1.0):
            # Upper flank row
            centers.append((uc, sign * (0.28 + rng.uniform(-0.04, 0.04)), rng.uniform(0.62, 0.84)))
            # Lower mid-flank row staggered by half spacing
            uc2 = min(0.96, uc + 0.030)
            centers.append((uc2, sign * (0.56 + rng.uniform(-0.05, 0.05)), rng.uniform(0.56, 0.80)))
        if i % 2 == 0:
            centers.append((uc, rng.uniform(-0.05, 0.05), rng.uniform(0.55, 0.78)))

    for cu_c, ctheta_norm, rad in centers:
        du = (su - cu_c * 22.0) * 1.15
        # Periodic angular difference wrapped to [-pi, pi], then scaled by local snout taper
        dtheta = ((theta - ctheta_norm * math.pi + math.pi) % (2.0 * math.pi)) - math.pi
        dt1 = (dtheta / math.pi) * 6.0 * taper + (wy - 0.5) * 0.65
        d2 = du * du + dt1 * dt1
        ang = np.arctan2(dt1, du)
        star = 1.0 + 0.34 * np.cos(ang * 5.0 + wx * 4.5) + 0.22 * np.sin(ang * 3.0 - wy * 3.5)
        dist_eff = np.sqrt(np.maximum(1e-6, d2)) / (rad * star)
        lobe = np.clip(1.0 - (dist_eff - 0.62) / 0.26, 0.0, 1.0)
        rosette_mask = np.maximum(rosette_mask, lobe)
        gold_arm = 1.0 + 0.35 * np.cos(ang * 4.0 + wx2 * 5.0)
        gold_d = np.sqrt(np.maximum(1e-6, d2)) / (rad * 0.42 * gold_arm)
        gold = np.clip(1.0 - (gold_d - 0.36) / 0.22, 0.0, 1.0) * (0.45 + 0.55 * _fbm(su * 3.2, sv * 3.2, 2, 97))
        gold_core_mask = np.maximum(gold_core_mask, gold)

    # Fine charcoal-brown speckles scattered across body, cheeks, and snout without directional streaks
    speck_u = u_body * 78.0 + (wx - 0.5) * 1.1
    speck_v = v_wrap_sin * 8.0 * taper + v_wrap_cos * 7.2 * taper + (wy - 0.5) * 0.9
    speck_noise = _fbm(speck_u, speck_v, octaves=3, seed=131)
    speck_mask = np.clip((speck_noise - 0.63) / 0.075, 0.0, 1.0) * (0.40 + 0.60 * dorsal_factor)

    # Warm creamy ivory base skin with soft slate dorsal gradient and pale cream throat
    ivory = np.array([0.91, 0.88, 0.80], dtype=np.float32)
    dorsal_tint = np.array([0.76, 0.74, 0.69], dtype=np.float32)
    belly_tint = np.array([0.94, 0.91, 0.84], dtype=np.float32)
    fine_grain = (_fbm(u_body * 110.0, v_wrap_sin * 12.0 * taper + v_wrap_cos * 12.0 * taper, 2, 163) - 0.5) * 0.040

    skin_rgb = (
        ivory[None, None, :] * (1.0 - 0.45 * dorsal_factor[:, :, None])
        + dorsal_tint[None, None, :] * (0.45 * dorsal_factor[:, :, None])
    )
    belly_blend = np.clip((-np.cos(theta) - 0.25) / 0.75, 0.0, 1.0)[:, :, None] * 0.45
    skin_rgb = skin_rgb * (1.0 - belly_blend) + belly_tint[None, None, :] * belly_blend
    skin_rgb = np.clip(skin_rgb + fine_grain[:, :, None], 0.0, 1.0)

    # Overlay dendritic charcoal-black rosettes + dark specks + golden-amber internal snowflake stars
    dark_blotch = np.array([0.075, 0.068, 0.062], dtype=np.float32)
    warm_gold = np.array([0.88, 0.68, 0.12], dtype=np.float32)
    dark_amount = np.clip(np.maximum(rosette_mask * 0.92, speck_mask * 0.72), 0.0, 1.0)[:, :, None]
    skin_rgb = skin_rgb * (1.0 - dark_amount) + dark_blotch[None, None, :] * dark_amount

    gold_amount = np.clip(gold_core_mask * rosette_mask * 0.95, 0.0, 1.0)[:, :, None]
    skin_rgb = skin_rgb * (1.0 - gold_amount) + warm_gold[None, None, :] * gold_amount

    # Branchial gill pore dusky dark ring near u_body ~ 0.66, |theta| ~ pi * 0.48
    gill_u = (u_body - 0.658) / 0.016
    gill_t = (np.abs(theta) - math.pi * 0.47) / 0.18
    gill_d = np.hypot(gill_u, gill_t)
    gill_cavity = np.clip(1.0 - (gill_d - 0.45) / 0.45, 0.0, 1.0)
    skin_rgb = skin_rgb * (1.0 - 0.78 * gill_cavity[:, :, None]) + np.array([0.04, 0.03, 0.035])[None, None, :] * (0.78 * gill_cavity[:, :, None])

    # Shade inside upper oral palate roof (`zg > 1.73`, ventral face |theta| > 2.15) soft rose-pink mucosa!
    upper_palate = (
        np.clip((u_body - 0.862) / 0.04, 0.0, 1.0)
        * (1.0 - np.clip((u_body - 0.965) / 0.025, 0.0, 1.0))
        * np.clip((np.abs(theta) - 2.15) / 0.40, 0.0, 1.0)
    )
    palate_col = np.array([0.54, 0.23, 0.26], dtype=np.float32)
    skin_rgb = skin_rgb * (1.0 - upper_palate[:, :, None]) + palate_col[None, None, :] * upper_palate[:, :, None]

    # Heightmap & Roughness for thick wet-mucus moray dermis (organic mottled skin, never plastic!)
    mucus_mottle = _fbm(u_body * 18.0 + v_wrap_cos * 1.6 * taper, v_wrap_sin * 4.5 * taper + 7.3, octaves=3, seed=241)
    mucus_micro = _fbm(u_body * 64.0, v_wrap_sin * 16.0 * taper + v_wrap_cos * 16.0 * taper, octaves=2, seed=263)
    fold_wave = 0.34 * np.sin(u_body * 115.0 + 1.5 * np.sin(theta * 2.0)) * (0.35 + 0.65 * (1.0 - dorsal_factor))
    dermal_grain = 0.28 * (_fbm(u_body * 110.0, v_wrap_sin * 14.0 * taper + v_wrap_cos * 14.0 * taper, 3, 211) - 0.5)
    dorsal_crease = -0.34 * np.exp(-((np.abs(theta) - 0.14) / 0.05) ** 2)
    gill_indent = -0.90 * gill_cavity
    height_body = dermal_grain + fold_wave * 0.42 + dorsal_crease + gill_indent + 0.10 * (mucus_micro - 0.5)

    rough_body = np.clip(
        0.41
        + 0.05 * dark_amount[:, :, 0]
        + 0.18 * gill_cavity
        - 0.02 * dorsal_factor
        + (mucus_mottle - 0.5) * 0.13
        + (mucus_micro - 0.5) * 0.05,
        0.34,
        0.72,
    )
    ao_body = np.clip(1.0 - 0.55 * gill_cavity - 0.10 * np.exp(-((np.abs(theta) - 0.14) / 0.06) ** 2), 0.35, 1.0)

    # Start full 1024 atlas with body maps, then paint dedicated right-hand UV islands!
    base_rgb = skin_rgb.copy()
    rough_map = rough_body.copy()
    ao_map = ao_body.copy()
    height_map = height_body.copy()

    # Island A: Eyes (`u in [0.785, 0.895], v in [0.0, 0.50]`) — radial amber-yellow iris + jet-black pupil!
    eye_mask = (u >= 0.785) & (u <= 0.895) & (v <= 0.50)
    eu = (u - 0.840) / 0.042
    ev = (v - 0.250) / 0.180
    er = np.hypot(eu, ev)
    e_ang = np.arctan2(ev, eu)
    iris_fibers = 0.86 + 0.14 * np.sin(e_ang * 24.0 + er * 12.0)
    iris_col = np.array([0.92, 0.70, 0.08], dtype=np.float32) * iris_fibers[:, :, None]
    limbus = np.clip((er - 0.78) / 0.22, 0.0, 1.0)[:, :, None]
    iris_col = iris_col * (1.0 - 0.55 * limbus) + np.array([0.16, 0.10, 0.02])[None, None, :] * (0.55 * limbus)
    pupil_m = np.clip(1.0 - (er - 0.42) / 0.08, 0.0, 1.0)[:, :, None]
    eye_col = iris_col * (1.0 - pupil_m) + np.array([0.015, 0.015, 0.020])[None, None, :] * pupil_m
    base_rgb = np.where(eye_mask[:, :, None], np.clip(eye_col, 0.0, 1.0), base_rgb)
    rough_map = np.where(eye_mask, 0.032, rough_map)
    ao_map = np.where(eye_mask, 1.0, ao_map)
    height_map = np.where(eye_mask, np.maximum(0.0, 1.0 - er * er) * 0.25, height_map)

    # Island B: Warm ochre-yellow anterior nasal tubules (`u in [0.785, 0.895], v in (0.50, 1.0]`)
    tub_mask = (u >= 0.785) & (u <= 0.895) & (v > 0.50)
    tub_col = np.array([0.88, 0.68, 0.14], dtype=np.float32) * (
        0.90 + 0.10 * _fbm(u * 60.0, v * 60.0, 2, 307)
    )[:, :, None]
    base_rgb = np.where(tub_mask[:, :, None], np.clip(tub_col, 0.0, 1.0), base_rgb)
    rough_map = np.where(tub_mask, 0.22, rough_map)
    ao_map = np.where(tub_mask, 0.94, ao_map)
    height_map = np.where(tub_mask, 0.05 * _fbm(u * 80.0, v * 80.0, 2, 313), height_map)

    # Island C: Moist rose-pink inner oral mucosa (`u in (0.895, 1.0], v in [0.0, 0.50]`)
    mouth_mask = (u > 0.895) & (v <= 0.50)
    depth_t = np.clip((u - 0.905) / 0.085, 0.0, 1.0)
    palate = np.array([0.62, 0.26, 0.29], dtype=np.float32) * (1.0 - 0.55 * depth_t[:, :, None])
    palate *= (0.90 + 0.10 * _fbm(u * 70.0, v * 70.0, 2, 353))[:, :, None]
    base_rgb = np.where(mouth_mask[:, :, None], np.clip(palate, 0.0, 1.0), base_rgb)
    rough_map = np.where(mouth_mask, 0.18 + 0.18 * depth_t, rough_map)
    ao_map = np.where(mouth_mask, 0.85 - 0.50 * depth_t, ao_map)
    height_map = np.where(mouth_mask, 0.08 * _fbm(u * 90.0, v * 90.0, 2, 379), height_map)

    # Island D: Blunt ivory pebble teeth (`u in (0.895, 1.0], v in (0.50, 1.0]`)
    tooth_mask = (u > 0.895) & (v > 0.50)
    tooth_col = np.array([0.94, 0.92, 0.85], dtype=np.float32) * (0.94 + 0.06 * _fbm(u * 90.0, v * 90.0, 2, 401))[:, :, None]
    base_rgb = np.where(tooth_mask[:, :, None], np.clip(tooth_col, 0.0, 1.0), base_rgb)
    rough_map = np.where(tooth_mask, 0.16, rough_map)
    ao_map = np.where(tooth_mask, 0.96, ao_map)
    height_map = np.where(tooth_mask, 0.0, height_map)

    # Convert height_map -> Tangent-Space Normal
    dh_du = (np.roll(height_map, -1, axis=1) - np.roll(height_map, 1, axis=1)) * 0.5
    dh_dv = (np.roll(height_map, -1, axis=0) - np.roll(height_map, 1, axis=0)) * 0.5
    n_strength = 2.55
    nx = -dh_du * n_strength
    ny = dh_dv * n_strength
    nz = np.ones_like(nx)
    nlen = np.sqrt(nx * nx + ny * ny + nz * nz)
    norm_rgb = np.stack([nx / nlen * 0.5 + 0.5, ny / nlen * 0.5 + 0.5, nz / nlen * 0.5 + 0.5], axis=-1)
    orm_rgb = np.stack([ao_map, rough_map, np.zeros_like(ao_map)], axis=-1)

    base_path = TEX_DIR / "snowflake-moray-basecolor.png"
    norm_path = TEX_DIR / "snowflake-moray-normal.png"
    orm_path = TEX_DIR / "snowflake-moray-orm.png"
    # Keep 768x768 crisp BaseColor, downsample Normal & ORM cleanly to 512x512 so GLB stays < 1.5 MiB
    def _resize_bilinear_rgb(img: np.ndarray, dst: int) -> np.ndarray:
        src = img.shape[0]
        if src == dst:
            return img
        g = (np.arange(dst, dtype=np.float32) + 0.5) * (src / dst) - 0.5
        g = np.clip(g, 0.0, src - 1.0001)
        i0 = np.floor(g).astype(np.int32)
        i1 = np.minimum(src - 1, i0 + 1)
        t = (g - i0).astype(np.float32)
        tmp = img[i0, :, :] * (1.0 - t)[:, None, None] + img[i1, :, :] * t[:, None, None]
        return tmp[:, i0, :] * (1.0 - t)[None, :, None] + tmp[:, i1, :] * t[None, :, None]

    norm_512 = _resize_bilinear_rgb(norm_rgb, 512)
    orm_512 = _resize_bilinear_rgb(orm_rgb, 512)
    _write_png_rgb(base_path, base_rgb)
    _write_png_rgb(norm_path, norm_512)
    _write_png_rgb(orm_path, orm_512)
    return base_path, norm_path, orm_path


def _add_uv_sphere(
    verts: list[tuple[float, float, float]],
    faces: list[tuple[int, int, int]],
    uvs: list[tuple[float, float]],
    bone_tags: list[str],
    center: tuple[float, float, float],
    radii: tuple[float, float, float],
    uv_rect: tuple[float, float, float, float],
    bone: str,
    rings: int = 10,
    segs: int = 12,
    forward_facing_uv: bool = False,
) -> None:
    """Manifold UV sphere with true pole fan triangles (zero degenerate pole quads)."""
    cx, cy, cz = center
    rx, ry, rz = radii
    u0, u1, vt0, vt1 = uv_rect
    sx = 1.0 if cx >= 0 else -1.0

    def sphere_uv(px: float, py: float, pz: float, ir_frac: float, iseg_frac: float) -> tuple[float, float]:
        if forward_facing_uv:
            # Project onto local eye-gaze frame oriented 55 deg lateral, 35 deg forward (-Y)!
            fwd_axis = Vector((sx * 0.82, -0.57, 0.0)).normalized()
            right_axis = Vector((0.57 * sx, 0.82, 0.0)).normalized()
            up_axis = Vector((0.0, 0.0, 1.0))
            n = Vector((px, py, pz))
            depth = n.dot(fwd_axis)
            ru = n.dot(right_axis)
            rv = n.dot(up_axis)
            # Only front hemisphere gets iris+pupil; back hemisphere maps onto outer iris edge (zero double pupil!)
            if depth >= 0.0:
                scale_uv = 0.44
                return (
                    0.5 * (u0 + u1) + ru * (u1 - u0) * scale_uv,
                    0.5 * (vt0 + vt1) - rv * (vt1 - vt0) * scale_uv,
                )
            mag = max(1e-5, math.hypot(ru, rv))
            return (
                0.5 * (u0 + u1) + (ru / mag) * (u1 - u0) * 0.46,
                0.5 * (vt0 + vt1) - (rv / mag) * (vt1 - vt0) * 0.46,
            )
        return (u0 + (u1 - u0) * iseg_frac, vt0 + (vt1 - vt0) * ir_frac)

    north_idx = len(verts)
    verts.append((cx, cy, cz + rz))
    uvs.append(sphere_uv(0.0, 0.0, 1.0, 0.0, 0.5))
    bone_tags.append(bone)

    lat_rows: list[list[int]] = []
    for ir in range(1, rings):
        phi = math.pi * (ir / rings)
        sin_p, cos_p = math.sin(phi), math.cos(phi)
        row: list[int] = []
        for iseg in range(segs):
            th = 2.0 * math.pi * (iseg / segs)
            px, py, pz = sin_p * math.cos(th), sin_p * math.sin(th), cos_p
            idx = len(verts)
            verts.append((cx + px * rx, cy + py * ry, cz + pz * rz))
            uvs.append(sphere_uv(px, py, pz, ir / rings, iseg / segs))
            bone_tags.append(bone)
            row.append(idx)
        lat_rows.append(row)

    south_idx = len(verts)
    verts.append((cx, cy, cz - rz))
    uvs.append(sphere_uv(0.0, 0.0, -1.0, 1.0, 0.5))
    bone_tags.append(bone)

    for iseg in range(segs):
        inext = (iseg + 1) % segs
        faces.append((north_idx, lat_rows[0][iseg], lat_rows[0][inext]))
        faces.append((south_idx, lat_rows[-1][inext], lat_rows[-1][iseg]))

    for r_i in range(len(lat_rows) - 1):
        for iseg in range(segs):
            inext = (iseg + 1) % segs
            a = lat_rows[r_i][iseg]
            b = lat_rows[r_i][inext]
            c = lat_rows[r_i + 1][inext]
            d = lat_rows[r_i + 1][iseg]
            faces.append((a, b, c))
            faces.append((a, c, d))


def _build_moray_geometry() -> tuple[list[tuple[float, float, float]], list[tuple[int, int, int]], list[tuple[float, float]], list[str]]:
    """Construct sculpted moray body + fleshy dorsal crest + blunt head + articulated jaw + eyes + tubules + teeth."""
    verts: list[tuple[float, float, float]] = []
    faces: list[tuple[int, int, int]] = []
    uvs: list[tuple[float, float]] = []
    bone_tags: list[str] = []

    n_rings = 84
    n_seg = 40
    z_max = 2.0056

    ring_grid: list[list[int]] = []
    for ir in range(n_rings + 1):
        # Concentrate extra longitudinal rings across the blunt snout tip so it domes smoothly without a flat cap
        u_lin = ir / n_rings
        if u_lin <= 0.82:
            t_long = u_lin
        else:
            s_tip = _clamp((u_lin - 0.82) / 0.18)
            t_long = 0.82 + 0.18 * (1.0 - math.pow(max(0.0, 1.0 - s_tip), 1.35))
        zg = t_long * z_max
        y_bl = -zg

        spine_x = 0.008 * math.sin(t_long * math.pi * 1.45)
        spine_z = (
            -0.012 * math.sin(t_long * math.pi * 0.9)
            + 0.010 * _smoothstep(0.60, 0.82, t_long) * (1.0 - _smoothstep(0.84, 1.0, t_long))
        )

        # Width & Height profile along forebody -> stout cheeks/nape -> blunt rounded moray snout
        if zg < 1.38:
            u_tr = zg / 1.38
            rx = 0.088 - 0.011 * u_tr + 0.008 * math.sin(u_tr * math.pi)
            rz_top = 0.094 - 0.008 * u_tr
            rz_bot = 0.084 - 0.007 * u_tr
        elif zg < 1.73:
            # Smooth stout cheek swell + natural taper into upper jaw palate right ahead of eye line
            u_nk = (zg - 1.38) / 0.35
            swell = math.sin(u_nk * math.pi * 0.82)
            rx = 0.077 + 0.014 * swell - 0.010 * _smoothstep(0.60, 1.0, u_nk)
            rz_top = 0.086 + 0.009 * swell - 0.012 * _smoothstep(0.68, 1.0, u_nk)
            rz_bot = 0.077 * (1.0 - _smoothstep(0.32, 1.0, u_nk)) + 0.016 * _smoothstep(0.32, 1.0, u_nk)
        else:
            # True smooth hemispherical moray snout tapering all the way to a tiny ~2-3mm tip (zero coin cap!)
            u_sn = _smoothstep(1.73, z_max, zg)
            blunt = math.sqrt(max(0.0, 1.0 - math.pow(u_sn, 2.15)))
            rx = max(0.0025, 0.078 * blunt)
            rz_top = max(0.0025, 0.076 * blunt)
            rz_bot = max(0.0015, 0.016 * blunt)

        # Continuous fleshy dorsal fin crest flowing smoothly from behind the eyes (`zg < 1.76`)
        fin_h = 0.0
        if zg < 1.76:
            fin_h = (
                0.044
                * _smoothstep(0.0, 0.16, t_long)
                * (1.0 - _smoothstep(1.42, 1.76, zg))
                * (1.0 + 0.08 * math.sin(zg * 5.2))
            )

        row: list[int] = []
        for iseg in range(n_seg + 1):
            v_frac = iseg / n_seg
            theta = (v_frac - 0.5) * 2.0 * math.pi
            sin_t = math.sin(theta)
            cos_t = math.cos(theta)

            rz = rz_top if cos_t >= 0.0 else rz_bot
            px = spine_x + rx * sin_t * (0.96 + 0.04 * abs(cos_t))
            pz = spine_z + rz * cos_t

            dorsal_pinch = math.exp(-((theta / 0.34) ** 2))
            pz += fin_h * dorsal_pinch
            if fin_h > 0.004 and abs(theta) < 0.45:
                px = spine_x + (px - spine_x) * (1.0 - 0.48 * dorsal_pinch)

            # Supraorbital brow ridge + gently recessed eye socket at `zg = 1.840`
            if 1.74 < zg < 1.94:
                eye_z_fac = math.exp(-(((zg - 1.840) / 0.042) ** 2))
                for sgn in (-1.0, 1.0):
                    dt_eye = abs(theta - sgn * 0.92)
                    if dt_eye < 0.42:
                        socket = math.exp(-((dt_eye / 0.18) ** 2)) * eye_z_fac
                        brow = math.exp(-((abs(theta - sgn * 0.58) / 0.15) ** 2)) * eye_z_fac
                        px += sgn * (-0.009 * socket + 0.006 * brow)
                        pz += 0.005 * brow

            # Recessed concave oral roof underneath upper snout (`zg > 1.73`)
            if zg > 1.73 and abs(theta) > 1.95:
                palate_fac = _smoothstep(1.95, 2.75, abs(theta)) * _smoothstep(1.73, 1.82, zg) * (1.0 - _smoothstep(1.95, z_max, zg))
                pz += 0.007 * palate_fac

            if 1.27 < zg < 1.37:
                gill_fac = math.exp(-(((zg - 1.32) / 0.022) ** 2))
                dt_gill = min(abs(theta - math.pi * 0.47), abs(theta + math.pi * 0.47))
                if dt_gill < 0.32:
                    gp = math.exp(-((dt_gill / 0.14) ** 2)) * gill_fac
                    px *= (1.0 - 0.14 * gp)

            px = _clamp(px, -0.106, 0.106)
            pz = _clamp(pz, -0.114, 0.202)

            idx = len(verts)
            verts.append((px, y_bl, pz))
            uvs.append((0.775 * (zg / z_max), v_frac))
            bone_tags.append("body")
            row.append(idx)
        ring_grid.append(row)

    for ir in range(n_rings):
        for iseg in range(n_seg):
            a = ring_grid[ir][iseg]
            b = ring_grid[ir][iseg + 1]
            c = ring_grid[ir + 1][iseg + 1]
            d = ring_grid[ir + 1][iseg]
            faces.append((a, d, c))
            faces.append((a, c, b))

    rear_center_idx = len(verts)
    verts.append((0.0, 0.0, 0.0))
    uvs.append((0.02, 0.5))
    bone_tags.append("probe")
    for iseg in range(n_seg):
        faces.append((rear_center_idx, ring_grid[0][iseg], ring_grid[0][iseg + 1]))

    # Tight smooth dome cap at anterior snout tip (radius 0.0025m -> zero crease lines)
    tip_center_idx = len(verts)
    verts.append((0.0, -z_max, 0.000))
    uvs.append((0.773, 0.5))
    bone_tags.append("head")
    for iseg in range(n_seg):
        faces.append((tip_center_idx, ring_grid[n_rings][iseg + 1], ring_grid[n_rings][iseg]))

    # 2. Articulated Lower Jaw (`zg in [1.73, 1.988]`) seated naturally flush beneath upper snout
    jn_rings = 16
    jn_seg = 18
    jaw_grid: list[list[int]] = []
    for ir in range(jn_rings + 1):
        tj = ir / jn_rings
        zg = 1.73 + tj * 0.258
        y_bl = -zg
        # Flush resting chin right beneath upper lip margin (tiny ~2-4mm resting lip line)
        gape_drop = -0.022 + 0.006 * _smoothstep(0.0, 1.0, tj)
        j_blunt = math.sqrt(max(0.0, 1.0 - math.pow(tj, 2.15)))
        j_half_w = max(0.0025, 0.064 * j_blunt)
        j_thick = max(0.0020, 0.028 * (0.35 + 0.65 * j_blunt))
        j_top_h = max(0.0015, 0.010 * (0.35 + 0.65 * j_blunt))
        row = []
        for iseg in range(jn_seg + 1):
            vf = iseg / jn_seg
            th = (vf - 0.5) * 2.0 * math.pi
            px = j_half_w * math.sin(th)
            pz = gape_drop + (j_top_h if math.cos(th) >= 0 else j_thick) * math.cos(th)
            if math.cos(th) > 0.45 and 0.12 < tj < 0.88:
                pz -= 0.005 * _smoothstep(0.45, 0.95, math.cos(th))
            idx = len(verts)
            verts.append((px, y_bl, pz))
            # Use pink mucosa strictly inside top oral floor concavity, leaving lip margins pearl-ivory spotted!
            if math.cos(th) > 0.68 and abs(math.sin(th)) < 0.62 and 0.14 < tj < 0.88:
                uvs.append((0.91 + 0.07 * tj, 0.12 + 0.28 * (0.5 + 0.5 * math.sin(th))))
            else:
                uvs.append((0.68 + 0.090 * tj, vf))
            bone_tags.append("jaw" if tj > 0.12 else "head_jaw_blend")
            row.append(idx)
        jaw_grid.append(row)

    for ir in range(jn_rings):
        for iseg in range(jn_seg):
            a = jaw_grid[ir][iseg]
            b = jaw_grid[ir][iseg + 1]
            c = jaw_grid[ir + 1][iseg + 1]
            d = jaw_grid[ir + 1][iseg]
            faces.append((a, d, c))
            faces.append((a, c, b))

    jaw_back = len(verts)
    verts.append((0.0, -1.73, -0.024))
    uvs.append((0.68, 0.5))
    bone_tags.append("head")
    for iseg in range(jn_seg):
        faces.append((jaw_back, jaw_grid[0][iseg], jaw_grid[0][iseg + 1]))
    jaw_tip = len(verts)
    verts.append((0.0, -1.988, -0.016))
    uvs.append((0.770, 0.5))
    bone_tags.append("jaw")
    for iseg in range(jn_seg):
        faces.append((jaw_tip, jaw_grid[jn_rings][iseg + 1], jaw_grid[jn_rings][iseg]))

    # 3. Recessed 3D Glossy Amber-Gold Eyeballs (forward-angled iris + black pupil)
    for sx in (-1.0, 1.0):
        _add_uv_sphere(
            verts, faces, uvs, bone_tags,
            center=(sx * 0.056, -1.840, 0.036),
            radii=(0.013, 0.016, 0.016),
            uv_rect=(0.790, 0.890, 0.015, 0.485),
            bone="head",
            rings=10, segs=12, forward_facing_uv=True,
        )

    # 4. Delicate Yellow-Ochre Anterior Nasal Tubules (slender & short near snout tip)
    for sx in (-1.0, 1.0):
        tb_rings = 5
        tb_segs = 10
        tb_grid: list[list[int]] = []
        base_p = Vector((sx * 0.019, -1.964, 0.022))
        tip_p = Vector((sx * 0.024, -1.982, 0.030))
        dir_v = (tip_p - base_p).normalized()
        up_ref = Vector((0.0, 0.0, 1.0))
        tan_a = dir_v.cross(up_ref).normalized()
        tan_b = tan_a.cross(dir_v).normalized()
        for ir in range(tb_rings + 1):
            tt = ir / tb_rings
            c_pt = base_p.lerp(tip_p, tt)
            r_tb = 0.0028 - 0.0005 * tt
            row = []
            for iseg in range(tb_segs):
                th = 2.0 * math.pi * (iseg / tb_segs)
                p = c_pt + (tan_a * math.cos(th) + tan_b * math.sin(th)) * r_tb
                idx = len(verts)
                verts.append((p.x, p.y, p.z))
                uvs.append((0.80 + 0.08 * (iseg / tb_segs), 0.55 + 0.40 * tt))
                bone_tags.append("head")
                row.append(idx)
            tb_grid.append(row)
        for ir in range(tb_rings):
            for iseg in range(tb_segs):
                inext = (iseg + 1) % tb_segs
                faces.append((tb_grid[ir][iseg], tb_grid[ir][inext], tb_grid[ir + 1][inext]))
                faces.append((tb_grid[ir][iseg], tb_grid[ir + 1][inext], tb_grid[ir + 1][iseg]))

    # 5. Embedded Ivory Blunt Pebble Molariform Teeth inside Upper & Lower Gumlines
    for sx in (-1.0, 1.0):
        for ti in range(4):
            zg_t = 1.81 + ti * 0.042
            lx = sx * (0.040 - ti * 0.006)
            _add_uv_sphere(
                verts, faces, uvs, bone_tags,
                center=(lx, -zg_t, 0.000),
                radii=(0.0032, 0.0038, 0.0048),
                uv_rect=(0.905, 0.990, 0.520, 0.980),
                bone="head", rings=4, segs=6,
            )
            _add_uv_sphere(
                verts, faces, uvs, bone_tags,
                center=(lx * 0.88, -zg_t + 0.003, -0.014 - ti * 0.0005),
                radii=(0.0030, 0.0036, 0.0046),
                uv_rect=(0.905, 0.990, 0.520, 0.980),
                bone="jaw", rings=4, segs=6,
            )

    return verts, faces, uvs, bone_tags


def _skin_weights_for_body(z_gltf: float) -> list[tuple[str, float]]:
    # Smooth C1 hermite blends between `probe (0.0)` -> `body_mid (0.45)` -> `neck (1.18)` -> `head (1.56)`
    knots = [("probe", 0.0), ("body_mid", 0.45), ("neck", 1.18), ("head", 1.56)]
    if z_gltf <= knots[0][1]:
        return [("probe", 1.0)]
    if z_gltf >= knots[-1][1]:
        return [("head", 1.0)]
    for i in range(len(knots) - 1):
        b0, z0 = knots[i]
        b1, z1 = knots[i + 1]
        if z0 <= z_gltf <= z1:
            t = (z_gltf - z0) / (z1 - z0)
            s = t * t * (3.0 - 2.0 * t)
            return [(b0, 1.0 - s), (b1, s)]
    return [("head", 1.0)]


def _wire_moray_material(mesh_obj: bpy.types.Object, base_path: Path, norm_path: Path, orm_path: Path) -> None:
    mat = bpy.data.materials.new("Mat_SnowflakeMorayEel")
    mesh_obj.data.materials.append(mat)
    mat.use_nodes = True
    nt = mat.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (460, 0)
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (120, 0)
    bsdf.inputs["IOR"].default_value = 1.35
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.36

    gltf_group = nt.nodes.new("ShaderNodeGroup")
    if "glTF Material Output" not in bpy.data.node_groups:
        ng = bpy.data.node_groups.new("glTF Material Output", "ShaderNodeTree")
        ng.interface.new_socket(name="Occlusion", in_out="INPUT", socket_type="NodeSocketFloat")
    gltf_group.node_tree = bpy.data.node_groups["glTF Material Output"]
    gltf_group.location = (460, -240)

    tex_base = nt.nodes.new("ShaderNodeTexImage")
    tex_base.image = bpy.data.images.load(str(base_path), check_existing=False)
    tex_base.image.colorspace_settings.name = "sRGB"
    tex_base.location = (-440, 260)

    tex_norm = nt.nodes.new("ShaderNodeTexImage")
    tex_norm.image = bpy.data.images.load(str(norm_path), check_existing=False)
    tex_norm.image.colorspace_settings.name = "Non-Color"
    tex_norm.location = (-440, -30)
    norm_map = nt.nodes.new("ShaderNodeNormalMap")
    norm_map.inputs["Strength"].default_value = 0.80
    norm_map.location = (-140, -50)

    tex_orm = nt.nodes.new("ShaderNodeTexImage")
    tex_orm.image = bpy.data.images.load(str(orm_path), check_existing=False)
    tex_orm.image.colorspace_settings.name = "Non-Color"
    tex_orm.location = (-440, -320)
    sep = nt.nodes.new("ShaderNodeSeparateColor")
    sep.location = (-160, -300)

    nt.links.new(tex_base.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(tex_norm.outputs["Color"], norm_map.inputs["Color"])
    nt.links.new(norm_map.outputs["Normal"], bsdf.inputs["Normal"])
    nt.links.new(tex_orm.outputs["Color"], sep.inputs["Color"])
    nt.links.new(sep.outputs["Green"], bsdf.inputs["Roughness"])
    nt.links.new(sep.outputs["Blue"], bsdf.inputs["Metallic"])
    nt.links.new(sep.outputs["Red"], gltf_group.inputs["Occlusion"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    bpy.ops.file.pack_all()


def _render_verification_views() -> list[str]:
    SCRATCH_DIR.mkdir(parents=True, exist_ok=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 32
    scene.cycles.use_denoising = True
    scene.render.resolution_x = 768
    scene.render.resolution_y = 512
    scene.render.image_settings.file_format = "PNG"

    world = bpy.data.worlds.new("Moray_Studio_World")
    scene.world = world
    world.use_nodes = True
    bg = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs[0].default_value = (0.04, 0.14, 0.24, 1.0)
    bg.inputs[1].default_value = 0.95

    for name, pos, energy, size in [
        ("KeyTop", (0.6, -2.4, 1.4), 55.0, 1.2),
        ("SideRim", (-1.5, -1.5, 0.8), 22.0, 1.5),
        ("CatchEye", (1.2, -2.5, 0.5), 26.0, 0.4),
    ]:
        ldata = bpy.data.lights.new(name, "AREA")
        ldata.energy = energy
        ldata.shape = "DISK"
        ldata.size = size
        lobj = bpy.data.objects.new(name, ldata)
        bpy.context.collection.objects.link(lobj)
        lobj.location = pos
        lobj.rotation_euler = (Vector((0.0, -1.65, 0.03)) - Vector(pos)).to_track_quat("-Z", "Y").to_euler()

    cam_data = bpy.data.cameras.new("MorayCam")
    cam = bpy.data.objects.new("MorayCam", cam_data)
    bpy.context.collection.objects.link(cam)
    scene.camera = cam

    views = [
        ("eel_new_3quarter.png", (0.52, -2.65, 0.18), (0.0, -1.65, 0.02), 42.0),
        ("eel_new_side.png", (2.65, -1.00, 0.05), (0.0, -1.00, 0.04), 48.0),
        ("eel_new_closeup.png", (0.36, -2.30, 0.10), (0.0, -1.82, 0.02), 62.0),
    ]
    out_paths: list[str] = []
    for fname, loc, tgt, lens in views:
        out_p = SCRATCH_DIR / fname
        cam_data.lens = lens
        cam.location = loc
        cam.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        scene.render.filepath = str(out_p)
        bpy.ops.render.render(write_still=True)
        out_paths.append(str(out_p))
    return out_paths


def build_and_export() -> None:
    _clear_scene()
    col = bpy.context.scene.collection

    verts, faces, uvs, bone_tags = _build_moray_geometry()
    mesh = bpy.data.meshes.new("SnowflakeMorayEel")
    mesh.from_pydata(verts, [], faces)
    mesh.update()

    uv_layer = mesh.uv_layers.new(name="UVMap")
    mesh.uv_layers.active = uv_layer
    for poly in mesh.polygons:
        poly.use_smooth = True
        for li in poly.loop_indices:
            vi = mesh.loops[li].vertex_index
            cu, cvt = uvs[vi]
            uv_layer.data[li].uv = (cu, 1.0 - cvt)
    mesh.update()

    mesh_obj = bpy.data.objects.new("SnowflakeMorayEel", mesh)
    col.objects.link(mesh_obj)

    bpy.context.view_layer.objects.active = mesh_obj
    mesh_obj.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    mesh_obj.select_set(False)

    # Exact 5-bone armature matching fish-scale.test.ts (`head` bind-space @ (0, 0, 1.56) in glTF!)
    arm_data = bpy.data.armatures.new("SnowflakeMorayArmature")
    arm_obj = bpy.data.objects.new("SnowflakeMorayArmature", arm_data)
    col.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")

    eb_probe = arm_data.edit_bones.new("probe")
    eb_probe.head = (0.0, 0.0, 0.0)
    eb_probe.tail = (0.0, -0.45, 0.0)
    eb_probe.roll = 0.0

    eb_mid = arm_data.edit_bones.new("body_mid")
    eb_mid.head = (0.0, -0.45, 0.0)
    eb_mid.tail = (0.0, -1.18, 0.0)
    eb_mid.roll = 0.0
    eb_mid.parent = eb_probe

    eb_neck = arm_data.edit_bones.new("neck")
    eb_neck.head = (0.0, -1.18, 0.0)
    eb_neck.tail = (0.0, -1.56, 0.0)
    eb_neck.roll = 0.0
    eb_neck.parent = eb_mid

    eb_head = arm_data.edit_bones.new("head")
    eb_head.head = (0.0, -1.56, 0.0)
    eb_head.tail = (0.0, -1.96, 0.0)
    eb_head.roll = 0.0
    eb_head.parent = eb_neck

    eb_jaw = arm_data.edit_bones.new("jaw")
    eb_jaw.head = (0.0, -1.73, -0.016)
    eb_jaw.tail = (0.0, -1.97, -0.016)
    eb_jaw.roll = 0.0
    eb_jaw.parent = eb_head

    bpy.ops.object.mode_set(mode="OBJECT")

    mesh_obj.parent = arm_obj
    mod = mesh_obj.modifiers.new("Armature", "ARMATURE")
    mod.object = arm_obj

    bone_names = ["probe", "body_mid", "neck", "head", "jaw"]
    vg_map = {b: mesh_obj.vertex_groups.new(name=b) for b in bone_names}
    for vi, (_vx, vy, _vz) in enumerate(verts):
        tag = bone_tags[vi]
        if tag == "jaw":
            vg_map["jaw"].add([vi], 1.0, "REPLACE")
        elif tag == "head_jaw_blend":
            vg_map["head"].add([vi], 0.65, "REPLACE")
            vg_map["jaw"].add([vi], 0.35, "ADD")
        elif tag in vg_map:
            vg_map[tag].add([vi], 1.0, "REPLACE")
        else:
            for b, w in _skin_weights_for_body(-vy):
                vg_map[b].add([vi], w, "ADD")

    # Textures & material (768x768 keeps GLB ~1.0-1.2 MB safely inside 1.5 MB budget)
    base_p, norm_p, orm_p = _generate_moray_textures(res=768)
    _wire_moray_material(mesh_obj, base_p, norm_p, orm_p)

    # Lifelike seamless 120-frame (5.0s @ 24 fps) `crevice_idle` loop
    scene = bpy.context.scene
    scene.frame_start = 0
    scene.frame_end = 120
    scene.render.fps = 24

    arm_obj.animation_data_create()
    action = bpy.data.actions.new(name="crevice_idle")
    arm_obj.animation_data.action = action

    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="POSE")
    for pb in arm_obj.pose.bones:
        pb.rotation_mode = "QUATERNION"

    for frame in range(0, 121, 6):
        ph = 2.0 * math.pi * (frame / 120.0)
        # Subtle longitudinal extension/retraction inside cave (`probe` z-glide +/-0.025m)
        pb_probe = arm_obj.pose.bones["probe"]
        pb_probe.location = (0.0, 0.018 * math.sin(ph), 0.0)
        pb_probe.rotation_quaternion = Quaternion((0.0, 0.0, 1.0), math.radians(1.4) * math.sin(ph))
        pb_probe.keyframe_insert(data_path="location", frame=frame)
        pb_probe.keyframe_insert(data_path="rotation_quaternion", frame=frame)

        # Serpentine body & neck sway
        pb_mid = arm_obj.pose.bones["body_mid"]
        pb_mid.rotation_quaternion = Euler((math.radians(1.2) * math.sin(ph), 0.0, math.radians(2.8) * math.cos(ph))).to_quaternion()
        pb_mid.keyframe_insert(data_path="rotation_quaternion", frame=frame)

        pb_neck = arm_obj.pose.bones["neck"]
        pb_neck.rotation_quaternion = Euler((math.radians(1.8) * math.cos(ph), math.radians(1.2) * math.sin(ph * 2.0), math.radians(3.4) * math.sin(ph))).to_quaternion()
        pb_neck.keyframe_insert(data_path="rotation_quaternion", frame=frame)

        # Alert lookout head nod/pan
        pb_head = arm_obj.pose.bones["head"]
        pb_head.rotation_quaternion = Euler((math.radians(2.6) * math.sin(ph * 2.0 + 0.4), math.radians(2.2) * math.sin(ph), math.radians(4.2) * math.cos(ph - 0.5))).to_quaternion()
        pb_head.keyframe_insert(data_path="rotation_quaternion", frame=frame)

        # Rhythmic moray buccal respiratory jaw pumping (2 gentle breaths per 5s cycle: 2.5..10 deg gape)
        breath = 0.5 - 0.5 * math.cos(ph * 2.0)
        jaw_open_rad = math.radians(2.5 + 7.5 * math.pow(breath, 1.35))
        pb_jaw = arm_obj.pose.bones["jaw"]
        pb_jaw.rotation_quaternion = Euler((-jaw_open_rad, 0.0, 0.0)).to_quaternion()
        pb_jaw.keyframe_insert(data_path="rotation_quaternion", frame=frame)

    bpy.ops.object.mode_set(mode="OBJECT")
    scene.frame_set(18)  # pose nicely at subtle resting breath (~5 deg part) for studio shot
    renders = _render_verification_views()
    scene.frame_set(0)

    # Validate geometry before export
    mesh.calc_loop_triangles()
    tri_count = len(mesh.loop_triangles)
    zero_area = sum(1 for t in mesh.loop_triangles if t.area <= 1e-10)
    if zero_area:
        raise RuntimeError(f"Moray has {zero_area} degenerate triangles")
    if tri_count > 16500:
        raise RuntimeError(f"Moray tri_count {tri_count} exceeds 16,500 cap")

    BLEND_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_GLB.parent.mkdir(parents=True, exist_ok=True)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND_PATH), compress=False)

    bpy.ops.object.select_all(action="DESELECT")
    arm_obj.select_set(True)
    mesh_obj.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.export_scene.gltf(
        filepath=str(OUT_GLB),
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_skins=True,
        export_animations=True,
        export_animation_mode="ACTIONS",
        export_materials="EXPORT",
        export_image_format="AUTO",
        export_vertex_color="NONE",
        export_attributes=False,
    )

    xs = [v.co.x for v in mesh.vertices]
    ys = [-v.co.y for v in mesh.vertices]  # glTF Z
    zs = [v.co.z for v in mesh.vertices]   # glTF Y
    print("MORAY_SUMMARY", json.dumps({
        "triangles": tri_count,
        "vertices": len(mesh.vertices),
        "bytes": OUT_GLB.stat().st_size,
        "bounds_gltf": {
            "x": [round(min(xs), 6), round(max(xs), 6)],
            "y": [round(min(zs), 6), round(max(zs), 6)],
            "z": [round(min(ys), 6), round(max(ys), 6)],
        },
        "renders": renders,
    }, indent=2), flush=True)


if __name__ == "__main__":
    build_and_export()
