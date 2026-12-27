"""Original $0 Blender 5.2.3 LTS Builder: Spotted Garden Eel (`spotted-garden-eel`).

Species: Heteroconger hassi (Spotted garden eel).
FishBase max: 40 cm (15.7 in) TL. Project render target: 9.0 in (visible + buried trunk).

Authored 100% from scratch in Blender 5.2.3 LTS (`AQ-170`):
- Slender cylindrical tapering congrid eel torso (bind pose along -Y = snout to +Y = tail,
  exporting to glTF +Z = snout [+1.0] to -Z = tail [-1.0], exact 2.000 m length)
- Sculpted blunt upturned plankton-picking snout, recessed buccal cavity weighted to `jaw`,
  prominent forward-set bulbous eyes with glossy convex corneas & bright golden-yellow iris rings
- Subtle continuous gossamer translucent dorsal fin ridge running along the midline
- 100% original procedural 1024x1024 BaseColor + 512x512 scaleless Normal + 512x512 ORM maps:
  creamy ivory-white skin densely speckled with crisp dark olive-black polka spots plus the
  three iconic large chocolate-black lateral blotches (gill/pectoral, mid-body, vent)
- 9-bone tail-to-head articulated burrow armature (`burrow_0..burrow_5`, `neck`, `head`, `jaw`)
  with seamless looping `garden_eel_burrow_sway` Action (48 frames @ 24 fps = 2.0 s)
- Canonical GLB written identically to `src/rendering/assets/fish/spotted-garden-eel.glb` and
  `src/rendering/assets/splat-fish/overrides/spotted-garden-eel.glb`, uncompressed packed `.blend`,
  `600x400` Cycles studio WebP picker thumbnail in iconic curved posture, and inspection JSON.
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
SPECIES_ID = "spotted-garden-eel"
BLEND_DIR = REPO_ROOT / "src/rendering/assets/splat-fish/blend"
OVERRIDES_DIR = REPO_ROOT / "src/rendering/assets/splat-fish/overrides"
FISH_ASSETS_DIR = REPO_ROOT / "src/rendering/assets/fish"
TEX_DIR = BLEND_DIR / f"{SPECIES_ID}-textures"
PUBLIC_FISH_DIR = REPO_ROOT / "public/fish"
SCRATCH_DIR = Path("/Users/ryantrapp/.gemini/antigravity/brain/79583674-1c7c-4745-bb40-da246c49696a/scratch/aq170-debug")

SWIM_CLIP_NAME = "garden_eel_burrow_sway"
FPS = 24
SWIM_FRAMES = 48

# Tail-to-head bone chain in Blender Y (+1.0 = buried tail base, -1.0 = snout tip)
BONE_SPECS = [
    ("burrow_0", 0.98, 0.72),
    ("burrow_1", 0.72, 0.44),
    ("burrow_2", 0.44, 0.16),
    ("burrow_3", 0.16, -0.12),
    ("burrow_4", -0.12, -0.40),
    ("burrow_5", -0.40, -0.66),
    ("neck",     -0.66, -0.84),
    ("head",     -0.84, -0.99),
]
JOINT_NAMES = [b[0] for b in BONE_SPECS] + ["jaw"]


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


def body_profile(s: float) -> tuple[float, float, float]:
    """Return (rx, rz, z_center) along s in [0 (snout tip), 1 (tail tip)].
    Blender coordinates: Y = -1 + 2*s (snout = -1, tail = +1).
    """
    # Slightly fuller cylindrical Heteroconger hassi torso so ivory skin, spots & golden eye read crisply at reef overview!
    pts_s = [0.00, 0.008, 0.022, 0.042, 0.068, 0.10, 0.16, 0.30, 0.50, 0.70, 0.85, 0.94, 0.985, 1.00]
    pts_rx = [0.005, 0.028, 0.048, 0.058, 0.056, 0.055, 0.057, 0.058, 0.055, 0.050, 0.040, 0.026, 0.013, 0.002]
    pts_rz = [0.005, 0.030, 0.051, 0.062, 0.060, 0.059, 0.061, 0.062, 0.059, 0.053, 0.042, 0.028, 0.014, 0.002]
    # Subtle head brow rise & blunt slightly upturned snout profile
    pts_zc = [0.006, 0.008, 0.006, 0.004, 0.000, 0.000, 0.000, 0.000, 0.000, 0.000, 0.000, 0.000, 0.000, 0.000]
    rx = float(np.interp(s, pts_s, pts_rx))
    rz = float(np.interp(s, pts_s, pts_rz))
    zc = float(np.interp(s, pts_s, pts_zc))
    return rx, rz, zc


def spine_weights_for_y(y_bl: float) -> dict[str, float]:
    """Smooth overlapping weights along the tail-to-head chain."""
    centers = [0.5 * (h + t) for _, h, t in BONE_SPECS]
    names = [n for n, _, _ in BONE_SPECS]
    # Note: centers are DESCENDING from +0.85 (burrow_0) down to -0.915 (head)
    if y_bl >= centers[0]:
        return {names[0]: 1.0}
    if y_bl <= centers[-1]:
        return {names[-1]: 1.0}
    for i in range(len(centers) - 1):
        y0, y1 = centers[i], centers[i + 1]
        if y1 <= y_bl <= y0:
            t = (y0 - y_bl) / max(1e-6, y0 - y1)
            s = t * t * (3.0 - 2.0 * t)
            return {names[i]: 1.0 - s, names[i + 1]: s}
    return {names[-1]: 1.0}


def generate_pbr_maps(out_dir: Path) -> tuple[Path, Path, Path]:
    """Synthesize authentic Heteroconger hassi BaseColor (1024x1024), Normal (512x512), and ORM (512x512).

    UV layout:
    - Body tube: u in [0.02, 0.98] maps along length s in [0 (snout), 1 (tail)]
                 v in [0.02, 0.78] maps azimuth theta in [0 (dorsal), 2*pi (dorsal)]
                 (theta = 0 dorsal, pi/2 left flank, pi ventral belly, 3*pi/2 right flank)
    - Dorsal fin strip: u in [0.05, 0.95], v in [0.81, 0.90]
    - Mouth interior: u in [0.02, 0.20], v in [0.92, 0.99]
    - Eye cornea/iris discs: u in [0.30, 0.70], v in [0.91, 0.99] (actually eyes sit right on body UV
      around s=0.036, theta=pi*0.36 & theta=2*pi - pi*0.36 so eye sockets transition seamlessly!)
    """
    out_dir.mkdir(parents=True, exist_ok=True)
    size = 1024
    # v_img = 0 at top -> UV v = 1 - v_img/size; let's compute in UV space (u, v) directly, then flip to top-down PNG!
    v_lin = np.linspace(1.0 - 0.5 / size, 0.5 / size, size, dtype=np.float32)  # top-down UV v
    u_lin = np.linspace(0.5 / size, 1.0 - 0.5 / size, size, dtype=np.float32)
    u, v = np.meshgrid(u_lin, v_lin)

    # Body coordinates
    s = np.clip((u - 0.02) / 0.96, 0.0, 1.0)
    theta = np.clip((v - 0.02) / 0.76, 0.0, 1.0) * (2.0 * math.pi)
    # Signed lateral coordinate: cos(theta)=+1 dorsal, -1 ventral; sin(theta)=+1 left, -1 right
    dorsal_amt = 0.5 + 0.5 * np.cos(theta)
    abs_lat = np.abs(np.sin(theta))  # 1 at mid-flanks, 0 at dorsal/ventral midline

    # 1. Luminous warm creamy ivory-white base skin (matching bright sunlit garden-eels-1.jpg & garden-eels-2.jpg!)
    ivory_belly = np.array([0.97, 0.95, 0.89], dtype=np.float32)
    ivory_dorsal = np.array([0.90, 0.88, 0.80], dtype=np.float32)
    # Subtle warm amber-cream tint near snout tip
    snout_warm = np_smoothstep(0.11, 0.02, s)
    rgb = ivory_belly[None, None, :] * (1.0 - dorsal_amt[:, :, None]) + ivory_dorsal[None, None, :] * dorsal_amt[:, :, None]
    rgb = rgb * (1.0 - 0.14 * snout_warm[:, :, None]) + np.array([0.94, 0.88, 0.74], dtype=np.float32) * (0.14 * snout_warm[:, :, None])

    # 2. Crisp well-spaced Heteroconger hassi polka-dot lattice (~28% dark dots, ~72% bright ivory skin so it reads
    #    unmistakably creamy-white & spotted even at overview mip levels, never averaging to dark grey!)
    n_s = 82
    n_t = 16
    gs = s * n_s
    gt = (theta / (2.0 * math.pi)) * n_t
    is0 = np.floor(gs).astype(np.int32)
    it0 = np.floor(gt).astype(np.int32)

    def cell_hash(ci: np.ndarray, cj: np.ndarray, salt: int) -> np.ndarray:
        cj_w = np.mod(cj, n_t)
        h = (ci.astype(np.uint32) * np.uint32(374761393) + cj_w.astype(np.uint32) * np.uint32(668265263) + np.uint32(salt))
        h = (h ^ (h >> np.uint32(13))) * np.uint32(1274126177)
        h = h ^ (h >> np.uint32(16))
        return (h.astype(np.float32)) / 4294967295.0

    min_dist = np.full((size, size), 10.0, dtype=np.float32)
    best_r = np.full((size, size), 0.34, dtype=np.float32)
    for di in (-1, 0, 1):
        for dj in (-1, 0, 1):
            ci = is0 + di
            cj = it0 + dj
            # Staggered hexagonal-ish offset + organic jitter so dots look like real biological pores/spots!
            stagger = 0.5 * (ci & 1)
            px = ci + 0.22 + 0.56 * cell_hash(ci, cj, 101)
            py = cj + stagger * 0.45 + 0.18 + 0.54 * cell_hash(ci, cj, 313)
            # Slightly elongated dots along the snout/body axis matching garden-eels-1.jpg
            ds = (gs - px) * 0.92
            dt = (gt - py) * 1.06
            dist = np.hypot(ds, dt)
            dot_rad = 0.23 + 0.08 * cell_hash(ci, cj, 719)
            closer = dist < min_dist
            min_dist = np.where(closer, dist, min_dist)
            best_r = np.where(closer, dot_rad, best_r)

    # Spots are slightly finer right on the snout tip and soften slightly on deep buried tail
    spot_rad_scale = 0.80 + 0.24 * np_smoothstep(0.02, 0.14, s) * (1.0 - 0.18 * np_smoothstep(0.75, 0.98, s))
    # Slightly lighter spot density right down the pale ventral throat midline
    ventral_fade = 1.0 - 0.22 * np_smoothstep(0.85, 0.99, -np.cos(theta))
    spot_mask = np_smoothstep(best_r * spot_rad_scale + 0.055, best_r * spot_rad_scale - 0.045, min_dist) * ventral_fade

    # Crisp dark olive-charcoal spot color (matching garden-eels-1.jpg macro photo!)
    spot_color = np.array([0.075, 0.082, 0.068], dtype=np.float32)
    # Subtle warm olive-ochre halo rim around some spots near head/neck (matches garden-eels-2.jpg!)
    spot_halo = np_smoothstep(best_r * spot_rad_scale + 0.12, best_r * spot_rad_scale + 0.02, min_dist) * (1.0 - spot_mask) * 0.18 * snout_warm
    rgb = rgb * (1.0 - spot_halo[:, :, None]) + np.array([0.52, 0.42, 0.24], dtype=np.float32) * spot_halo[:, :, None]
    rgb = rgb * (1.0 - 0.92 * spot_mask[:, :, None]) + spot_color[None, None, :] * (0.92 * spot_mask[:, :, None])

    # 3. THREE ICONIC LARGE CHOCOLATE-BLACK LATERAL BLOTCHES (diagnostic Heteroconger hassi signature!)
    #    Blotch 1: gill/pectoral lateral blotch at s = 0.165, theta = +/- 0.50*pi (both left & right flanks)
    #    Blotch 2: mid-body lateral blotch at s = 0.415, theta = +/- 0.52*pi (both left & right flanks)
    #    Blotch 3: vent/anal blotch at s = 0.655, ventral-lateral (theta near pi)
    blotch_mask = np.zeros((size, size), dtype=np.float32)
    for b_s, b_th_list, rad_s, rad_th in (
        (0.165, (0.48 * math.pi, 1.52 * math.pi), 0.032, 0.40),
        (0.415, (0.50 * math.pi, 1.50 * math.pi), 0.038, 0.44),
        (0.655, (0.86 * math.pi, 1.14 * math.pi), 0.032, 0.40),
    ):
        for b_th in b_th_list:
            dth = np.arctan2(np.sin(theta - b_th), np.cos(theta - b_th))
            d = np.hypot((s - b_s) / rad_s, dth / rad_th)
            # Subtle organic wobble on blotch edge
            wobble = 0.08 * np.sin(theta * 9.0 + s * 80.0)
            blotch_mask = np.maximum(blotch_mask, np_smoothstep(1.12 + wobble, 0.62 + wobble, d))
    # Tiny dark gill pore inside Blotch 1
    gill_pore = np.zeros((size, size), dtype=np.float32)
    for g_th in (0.49 * math.pi, 1.51 * math.pi):
        dth = np.arctan2(np.sin(theta - g_th), np.cos(theta - g_th))
        gill_pore = np.maximum(gill_pore, np_smoothstep(1.0, 0.35, np.hypot((s - 0.155) / 0.008, dth / 0.16)))

    blotch_rgb = np.array([0.08, 0.055, 0.05], dtype=np.float32)
    rgb = rgb * (1.0 - 0.92 * blotch_mask[:, :, None]) + blotch_rgb[None, None, :] * (0.92 * blotch_mask[:, :, None])
    rgb = rgb * (1.0 - 0.65 * gill_pore[:, :, None])

    # 4. BRIGHT GOLDEN-YELLOW IRIS EYES WITH GLOSSY JET-BLACK PUPILS (s = 0.034, theta = 0.34*pi & 1.66*pi)
    eye_cornea = np.zeros((size, size), dtype=np.float32)
    eye_ring_ao = np.zeros((size, size), dtype=np.float32)
    for e_th in (0.34 * math.pi, 1.66 * math.pi):
        dth = np.arctan2(np.sin(theta - e_th), np.cos(theta - e_th))
        # Physical 1:1 circular eye: ds = 0.0115*2 = 0.023m, d_arc = 0.46*0.049 = 0.0225m
        ed = np.hypot((s - 0.034) / 0.0115, dth / 0.46)
        outer_socket = np_smoothstep(1.24, 0.96, ed)
        iris_ring = np_smoothstep(1.02, 0.82, ed) * np_smoothstep(0.46, 0.60, ed)
        pupil = np_smoothstep(0.56, 0.44, ed)
        cornea = np_smoothstep(0.98, 0.72, ed)
        # Fine dark outer orbital rim -> vivid bright canary-yellow iris -> jet-black pupil
        rgb = rgb * (1.0 - 0.78 * outer_socket[:, :, None]) + np.array([0.08, 0.07, 0.05], dtype=np.float32) * (0.78 * outer_socket[:, :, None])
        iris_gold = np.array([0.98, 0.92, 0.14], dtype=np.float32) + 0.06 * np.sin(theta * 24.0)[:, :, None]
        rgb = rgb * (1.0 - iris_ring[:, :, None]) + np.clip(iris_gold, 0.0, 1.0) * iris_ring[:, :, None]
        rgb = rgb * (1.0 - pupil[:, :, None]) + np.array([0.012, 0.014, 0.018], dtype=np.float32) * pupil[:, :, None]
        eye_cornea = np.maximum(eye_cornea, cornea)
        eye_ring_ao = np.maximum(eye_ring_ao, np.exp(-((ed - 1.08) / 0.14) ** 2))

    # 5. Subtle pale snout lip line & dark mouth seam at s < 0.025, ventral-lateral
    mouth_seam = np_smoothstep(0.030, 0.004, s) * np_smoothstep(0.42, 0.10, np.abs(np.cos(theta) + 0.25))
    rgb = rgb * (1.0 - 0.30 * mouth_seam[:, :, None])

    # 6. Gossamer dorsal fin strip UV island: v in [0.80, 0.91]
    fin_island = (v >= 0.79) & (v <= 0.91)
    fin_rays = 0.5 + 0.5 * np.sin(u * 260.0)
    fin_rgb = np.array([0.84, 0.83, 0.78], dtype=np.float32)[None, None, :] * (0.92 + 0.08 * fin_rays[:, :, None])
    # Subtle tiny speckles along fin base
    fin_base_t = np.clip((v - 0.80) / 0.10, 0.0, 1.0)
    fin_rgb = fin_rgb * (0.86 + 0.14 * fin_base_t[:, :, None])
    rgb = np.where(fin_island[:, :, None], fin_rgb, rgb)

    # 7. Mouth interior UV island: v > 0.91
    mouth_island = v > 0.91
    mouth_rgb = np.array([0.22, 0.14, 0.15], dtype=np.float32)[None, None, :] * (0.65 + 0.35 * u[:, :, None])
    rgb = np.where(mouth_island[:, :, None], mouth_rgb, rgb)

    # 8. Scaleless smooth wet Normal (512x512) & ORM (512x512)
    rgb2 = rgb.reshape(512, 2, 512, 2, 3).mean(axis=(1, 3))
    eye2 = eye_cornea.reshape(512, 2, 512, 2).mean(axis=(1, 3))
    ring2 = eye_ring_ao.reshape(512, 2, 512, 2).mean(axis=(1, 3))
    gill2 = gill_pore.reshape(512, 2, 512, 2).mean(axis=(1, 3))
    fin2 = fin_island.astype(np.float32).reshape(512, 2, 512, 2).mean(axis=(1, 3))
    u2 = u[::2, ::2]
    v2 = v[::2, ::2]

    # Very subtle scaleless dermis micro-relief + fine dorsal fin ray corrugation + crisp gill/eye creases
    height_map = (
        0.04 * np.sin(u2 * 180.0) * np.cos(v2 * 120.0) * (1.0 - eye2) * (1.0 - fin2)
        + 0.24 * np.sin(u2 * 260.0) * fin2
        - 0.35 * gill2
        - 0.22 * ring2
    )
    dy, dx = np.gradient(height_map)
    strength = 1.6 * (1.0 - eye2)
    normal = np.stack((-dx * strength, dy * strength, np.ones_like(dx)), axis=-1)
    normal /= np.linalg.norm(normal, axis=-1, keepdims=True)

    # Smooth wet scaleless eel skin (~0.38 roughness), gossamer dorsal ridge (~0.56), glossy cornea (~0.05!)
    luma2 = rgb2 @ np.array([0.30, 0.56, 0.14])
    skin_r = 0.38 + 0.06 * np_smoothstep(0.30, 0.10, luma2)
    roughness = (skin_r * (1.0 - fin2) + 0.56 * fin2) * (1.0 - eye2) + 0.05 * eye2
    ao = np.clip(1.0 - 0.14 * ring2 - 0.18 * gill2, 0.72, 1.0)
    orm = np.stack((ao, roughness, np.zeros_like(luma2)), axis=-1)

    paths = tuple(out_dir / f"{SPECIES_ID}-{suffix}.png" for suffix in ("basecolor", "normal", "orm"))
    write_png(paths[0], np.clip(rgb, 0.0, 1.0))
    write_png(paths[1], 0.5 * normal + 0.5)
    write_png(paths[2], orm)
    return paths


def build_garden_eel_geometry():
    """Build watertight sculpted garden eel body + subtle gossamer dorsal fin ridge."""
    verts, tris, uvs, weights, mat_idx = [], [], [], [], []

    def add_vert(pos: tuple[float, float, float], uv: tuple[float, float], skin: dict[str, float]) -> int:
        verts.append(pos)
        uvs.append(uv)
        weights.append(skin)
        return len(verts) - 1

    def join_rings(r0: list[int], r1: list[int], mat: int = 0) -> None:
        for a, b, c, d in zip(r0, r0[1:], r1[1:], r1):
            for tri in ((a, b, c), (a, c, d)):
                if len(set(tri)) == 3:
                    tris.append(tri)
                    mat_idx.append(mat)

    # Dense stations around head/eyes/snout (s in 0..0.12), smooth stations along trunk/tail (s in 0.12..1.0)
    s_vals = (
        [0.000, 0.005, 0.011, 0.018, 0.024, 0.030, 0.035, 0.040, 0.046, 0.054, 0.064, 0.078, 0.095, 0.115]
        + [round(0.14 + 0.82 * (i / 48.0), 5) for i in range(49)]
        + [0.978, 0.992, 1.000]
    )
    n_theta = 36
    rings: list[list[int]] = []

    for s in s_vals:
        y_bl = -1.0 + 2.0 * s
        rx, rz, zc = body_profile(s)
        u_coord = 0.02 + 0.96 * s
        base_skin = spine_weights_for_y(y_bl)
        ring: list[int] = []
        for j in range(n_theta + 1):
            frac = j / n_theta
            theta = frac * 2.0 * math.pi
            v_coord = 0.02 + 0.76 * frac
            sin_t = math.sin(theta)
            cos_t = math.cos(theta)
            lx = rx * sin_t
            lz = zc + rz * cos_t

            # Sculpted circular bulbous forward-set garden eel eye domes at s = 0.034
            eye_bulge = 0.0
            for e_th in (0.34 * math.pi, 1.66 * math.pi):
                dth = math.atan2(math.sin(theta - e_th), math.cos(theta - e_th))
                ed = math.hypot((s - 0.034) / 0.012, dth / 0.48)
                eye_bulge += 0.015 * math.exp(-2.6 * ed * ed) - 0.002 * math.exp(-((ed - 1.15) / 0.22) ** 2)
            lx += eye_bulge * sin_t
            lz += eye_bulge * cos_t

            # Subtle mouth cleft indentation on anterior underside
            if s < 0.030 and cos_t < -0.1:
                cleft = smoothstep(0.030, 0.006, s) * math.exp(-((cos_t + 0.25) / 0.22) ** 2)
                lx *= 1.0 - 0.12 * cleft
                lz -= 0.003 * cleft

            # Jaw hinge weights on lower anterior snout (s < 0.042, ventral half)
            skin = base_skin
            if s < 0.044 and cos_t < -0.15:
                jw = smoothstep(0.044, 0.012, s) * smoothstep(-0.15, -0.55, cos_t)
                if jw > 0.02:
                    skin = {"head": 1.0 - jw, "jaw": jw}

            ring.append(add_vert((lx, y_bl, lz), (u_coord, v_coord), skin))
        rings.append(ring)

    # Cap snout tip and tail tip cleanly
    snout_tip = add_vert((0.0, -1.0, body_profile(0.0)[2]), (0.02, 0.40), {"head": 1.0})
    tail_tip = add_vert((0.0, 1.0, 0.0), (0.98, 0.40), {"burrow_0": 1.0})
    for a, b in zip(rings[0], rings[0][1:]):
        tris.append((snout_tip, b, a))
        mat_idx.append(0)
    for r0, r1 in zip(rings, rings[1:]):
        join_rings(r0, r1, mat=0)
    for a, b in zip(rings[-1], rings[-1][1:]):
        tris.append((tail_tip, a, b))
        mat_idx.append(0)

    # Subtle continuous gossamer translucent dorsal fin ridge (Material Slot 1, BLEND)
    # Runs along top midline from behind head (s=0.085) down trunk (s=0.92)
    fin_s = [0.085 + (0.92 - 0.085) * (i / 36.0) for i in range(37)]
    fin_surfaces = []
    for face in (1.0, -1.0):
        grid = []
        for k in range(4):
            f = k / 3.0
            row = []
            for i, sv in enumerate(fin_s):
                y_bl = -1.0 + 2.0 * sv
                _, rz, zc = body_profile(sv)
                taper = smoothstep(0.085, 0.16, sv) * smoothstep(0.92, 0.80, sv)
                h = 0.014 * taper
                z_pos = zc + rz - 0.004 + f * (h + 0.004)
                thick = 0.0022 * (1.0 - 0.80 * f)
                ripple = 0.0008 * math.sin(i * 1.4) * math.sin(math.pi * f)
                x_pos = face * thick + ripple
                u_f = 0.05 + 0.90 * ((sv - 0.085) / (0.92 - 0.085))
                v_f = 0.81 + 0.09 * f
                row.append(add_vert((x_pos, y_bl, z_pos), (u_f, v_f), spine_weights_for_y(y_bl)))
            if grid:
                join_rings(grid[-1], row, mat=1)
            grid.append(row)
        fin_surfaces.append(grid)
    # Close fin ridge crest edge
    join_rings(fin_surfaces[0][-1], fin_surfaces[1][-1], mat=1)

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
        norm_node.inputs["Strength"].default_value = 0.65
        sep = nt.nodes.new("ShaderNodeSeparateColor")

        nt.links.new(tex_b.outputs["Color"], bsdf.inputs["Base Color"])
        if blend:
            bsdf.inputs["Alpha"].default_value = 0.28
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
    mesh.materials.append(make_mat(f"{SPECIES_ID}_dorsal_fin_Mat", blend=True))

    arm_data = bpy.data.armatures.new(f"{SPECIES_ID}_Armature")
    arm_obj = bpy.data.objects.new(f"{SPECIES_ID}_Root", arm_data)
    bpy.context.scene.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")

    ebs: dict[str, bpy.types.EditBone] = {}
    prev_name = None
    for name, head_y, tail_y in BONE_SPECS:
        eb = arm_data.edit_bones.new(name)
        eb.head = (0.0, head_y, 0.0)
        eb.tail = (0.0, tail_y, 0.0)
        eb.roll = 0.0
        if prev_name is not None:
            eb.parent = ebs[prev_name]
            eb.use_connect = False
        ebs[name] = eb
        prev_name = name

    eb_jaw = arm_data.edit_bones.new("jaw")
    eb_jaw.head = (0.0, -0.92, -0.020)
    eb_jaw.tail = (0.0, -0.995, -0.012)
    eb_jaw.align_roll(Vector((0.0, 0.0, 1.0)))
    eb_jaw.parent = ebs["head"]
    eb_jaw.use_connect = False
    ebs["jaw"] = eb_jaw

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


def _world_axis_quat(arm_obj: bpy.types.Object, bone_name: str, world_axis: Vector, angle_rad: float) -> Quaternion:
    rest_q = arm_obj.data.bones[bone_name].matrix_local.to_quaternion()
    local_axis = (rest_q.inverted() @ world_axis.normalized()).normalized()
    return Quaternion(local_axis, angle_rad)


def author_burrow_sway_action(arm_obj: bpy.types.Object) -> bpy.types.Action:
    """Author iconic Heteroconger hassi upright S-curve current sway & plankton-picking jaw cadence.

    When placed vertically upright in the tank (`Rx(-pi/2)` mapping glTF +Z snout -> world +Y UP,
    glTF +Y dorsal -> world -Z, glTF -Y ventral -> world +Z facing current):
    - Rotating around world X pitches the eel gracefully forward/backward into the current (the iconic
      question-mark / gooseneck S-curve!)
    - Rotating around world Z gently sways the eel side-to-side in the current eddy!
    """
    arm_obj.animation_data_create()
    bpy.context.scene.render.fps = FPS
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="POSE")
    for pb in arm_obj.pose.bones:
        pb.rotation_mode = "QUATERNION"

    action = bpy.data.actions.new(name=SWIM_CLIP_NAME)
    action.use_fake_user = True
    arm_obj.animation_data.action = action

    # Static graceful S-curve posture matching real Heteroconger hassi (garden-eels-1.jpg & garden-eels-2.jpg):
    # Tail inside burrow stays vertical; mid trunk leans gently into current; neck arches softly; head levels out!
    s_curve_base_deg = [0.0, 1.5, 4.5, 9.5, 14.0, 15.0, 9.5, -10.0]
    sway_pitch_deg   = [0.0, 0.3, 1.0, 2.2,  3.6,  4.4, 3.2,   2.0]
    sway_lat_deg     = [0.0, 0.4, 1.2, 2.6,  4.0,  4.8, 3.6,   2.4]
    lags             = [0.0, 0.4, 0.9, 1.4,  2.0,  2.6, 3.1,   3.5]

    for frame in range(SWIM_FRAMES + 1):
        phase = 2.0 * math.pi * (frame / SWIM_FRAMES)
        for i, (bn, _, _) in enumerate(BONE_SPECS):
            pitch_rad = math.radians(s_curve_base_deg[i] + sway_pitch_deg[i] * math.sin(phase - lags[i]))
            lat_rad = math.radians(sway_lat_deg[i] * math.cos(phase - lags[i] * 0.8))
            pb = arm_obj.pose.bones[bn]
            q_p = _world_axis_quat(arm_obj, bn, Vector((1, 0, 0)), pitch_rad)
            q_l = _world_axis_quat(arm_obj, bn, Vector((0, 0, 1)), lat_rad)
            pb.rotation_quaternion = q_p @ q_l
            pb.keyframe_insert(data_path="rotation_quaternion", frame=frame)

        # Gentle plankton-picking jaw opening once per cycle
        pick = math.exp(-((math.sin(0.5 * (phase - 1.2))) / 0.24) ** 2)
        jaw_rad = math.radians(3.0 * (0.5 - 0.5 * math.cos(2.0 * phase)) + 11.0 * pick)
        pb_j = arm_obj.pose.bones["jaw"]
        pb_j.rotation_quaternion = _world_axis_quat(arm_obj, "jaw", Vector((1, 0, 0)), -jaw_rad)
        pb_j.keyframe_insert(data_path="rotation_quaternion", frame=frame)

    bpy.ops.object.mode_set(mode="OBJECT")
    bpy.context.scene.frame_start = 0
    bpy.context.scene.frame_end = SWIM_FRAMES
    bpy.context.scene.frame_set(0)
    return action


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


def repack_canonical_glb(src_glb: Path, out_paths: list[Path], base_png: Path, norm_png: Path, orm_png: Path) -> dict:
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
        if "dorsal" in mat_name.lower():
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
            "recipe": "blender --background --python src/rendering/modeling/build_fish_spotted_garden_eel.py",
            "attribution": "Original $0 sculpted, rigged, and animated Spotted garden eel (Heteroconger hassi) authored in Blender 5.2.3 LTS with procedural biological PBR maps (AQ-170).",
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
            "normalTexture": {"index": 1, "scale": 0.65},
            "occlusionTexture": {"index": 2, "strength": 1.0},
        }
    ]
    if acc_fin_idx is not None:
        primitives.append({"attributes": shared_attrs, "indices": acc_fin_idx, "material": 1})
        materials.append(
            {
                "name": f"{SPECIES_ID}_dorsal_fin_Mat",
                "alphaMode": "BLEND",
                "doubleSided": True,
                "pbrMetallicRoughness": {
                    "baseColorFactor": [1, 1, 1, 0.28],
                    "baseColorTexture": {"index": 0},
                    "metallicRoughnessTexture": {"index": 2},
                    "metallicFactor": 0.0,
                    "roughnessFactor": 1.0,
                },
                "normalTexture": {"index": 1, "scale": 0.40},
                "occlusionTexture": {"index": 2, "strength": 1.0},
            }
        )

    out_doc = {
        "asset": {"version": "2.0", "generator": "Aquarium Blender Spotted Garden Eel Builder (reef-asset-v1)"},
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


def render_inspections_and_thumbnail(arm_obj: bpy.types.Object, action: bpy.types.Action) -> dict:
    SCRATCH_DIR.mkdir(parents=True, exist_ok=True)
    PUBLIC_FISH_DIR.mkdir(parents=True, exist_ok=True)

    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 10
    scene.cycles.use_denoising = True
    scene.render.threads_mode = "FIXED"
    scene.render.threads = 4
    world = bpy.data.worlds.new("GardenEel_Studio_World")
    scene.world = world
    world.use_nodes = True
    bg = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs[0].default_value = (0.04, 0.14, 0.24, 1.0)
    bg.inputs[1].default_value = 0.85

    for name, offset, energy, size, color in (
        ("Key", (-2.4, -1.2, 2.2), 48.0, 2.4, (1.0, 0.98, 0.94)),
        ("Fill", (-2.2, 1.4, -0.4), 26.0, 2.6, (0.82, 0.92, 1.0)),
        ("Rim", (1.0, 1.8, 1.8), 24.0, 2.2, (0.88, 0.96, 1.0)),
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
    cd.lens = 54.0
    cd.sensor_width = 36.0
    cam = bpy.data.objects.new("StudioCam", cd)
    scene.collection.objects.link(cam)
    scene.camera = cam

    # Pose upright with snout at +Z (UP) and tail at -Z (DOWN): Rx(-pi/2) maps (0,-1,0) -> (0,0,+1)!
    # Ventral/snout-arch faces -Y; viewing from -X looks toward +X so -Y (snout arch) faces RIGHT!
    arm_obj.animation_data.action = action
    arm_obj.rotation_euler = (-math.pi * 0.5, 0.0, 0.0)
    scene.frame_set(8)
    bpy.context.view_layer.update()

    head_world = arm_obj.matrix_world @ arm_obj.pose.bones["head"].tail
    neck_world = arm_obj.matrix_world @ arm_obj.pose.bones["burrow_5"].head
    mid_world = arm_obj.matrix_world @ arm_obj.pose.bones["burrow_3"].tail

    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.film_transparent = False
    scene.render.resolution_x, scene.render.resolution_y = 900, 600
    cam.location = Vector((-2.55, mid_world.y - 0.10, mid_world.z + 0.14))
    cam.rotation_euler = (Vector((0.0, mid_world.y - 0.10, mid_world.z + 0.12)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    prof_png = SCRATCH_DIR / f"{SPECIES_ID}-profile.png"
    scene.render.filepath = str(prof_png)
    bpy.ops.render.render(write_still=True)

    # Head + circular golden eye + 1st gill blotch macro close-up
    scene.render.resolution_x, scene.render.resolution_y = 720, 540
    macro_target = 0.62 * head_world + 0.38 * neck_world
    cam.location = macro_target + Vector((-0.66, -0.26, 0.04))
    cam.rotation_euler = (macro_target - cam.location).to_track_quat("-Z", "Y").to_euler()
    head_png = SCRATCH_DIR / f"{SPECIES_ID}-head-closeup.png"
    scene.render.filepath = str(head_png)
    bpy.ops.render.render(write_still=True)

    # Transparent 600x400 picker thumbnail in iconic curved S-pose facing RIGHT with generous padding!
    burrow_base = arm_obj.matrix_world @ arm_obj.pose.bones["burrow_0"].head
    thumb_center = Vector((0.0, 0.5 * (head_world.y + burrow_base.y), 0.5 * (head_world.z + burrow_base.z) + 0.06))
    cam.location = Vector((-3.2, thumb_center.y, thumb_center.z))
    cam.rotation_euler = Vector((1, 0, 0)).to_track_quat("-Z", "Y").to_euler()
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = 2.65
    scene.render.resolution_x, scene.render.resolution_y = 1200, 800
    scene.render.film_transparent = True
    view = scene.view_settings
    orig_view = view.view_transform, view.exposure
    view.view_transform, view.exposure = "Standard", 0.55
    thumb_png = SCRATCH_DIR / f"{SPECIES_ID}-thumbnail.png"
    scene.render.filepath = str(thumb_png)
    bpy.ops.render.render(write_still=True)
    view.view_transform, view.exposure = orig_view
    cam.data.type = "PERSP"

    # Reset root rotation back to bind pose before saving .blend
    arm_obj.rotation_euler = (0.0, 0.0, 0.0)
    scene.frame_set(0)
    bpy.context.view_layer.update()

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

    for o in list(bpy.data.objects):
        if o.type in ("CAMERA", "LIGHT"):
            bpy.data.objects.remove(o, do_unlink=True)

    webp_bytes = webp_path.read_bytes()
    return {
        "webpPath": str(webp_path),
        "webpBytes": len(webp_bytes),
        "webpSha256": hashlib.sha256(webp_bytes).hexdigest(),
        "alphaWidthFraction": alpha_width_fraction,
        "renders": [str(prof_png), str(head_png), str(thumb_png)],
    }


def main() -> None:
    clear_scene()
    base_path, norm_path, orm_path = generate_pbr_maps(TEX_DIR)
    verts, tris, uvs, weights, mat_idx = build_garden_eel_geometry()
    arm_obj, mesh_obj = build_armature_and_mesh(verts, tris, uvs, weights, mat_idx, base_path, norm_path, orm_path)
    action = author_burrow_sway_action(arm_obj)

    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = Path(tmp)
        for o in bpy.context.selected_objects:
            o.select_set(False)
        arm_obj.select_set(True)
        mesh_obj.select_set(True)
        bpy.context.view_layer.objects.active = arm_obj
        arm_obj.animation_data.action = action
        bpy.context.scene.frame_start = 0
        bpy.context.scene.frame_end = SWIM_FRAMES
        bpy.context.scene.frame_set(0)
        raw_glb = tmp_dir / "eel.glb"
        bpy.ops.export_scene.gltf(
            filepath=str(raw_glb),
            export_format="GLB",
            use_selection=True,
            export_yup=True,
            export_skins=True,
            export_animations=True,
            export_animation_mode="ACTIVE_ACTIONS",
            export_materials="EXPORT",
            export_image_format="AUTO",
        )
        glb_meta = repack_canonical_glb(
            raw_glb,
            [FISH_ASSETS_DIR / f"{SPECIES_ID}.glb", OVERRIDES_DIR / f"{SPECIES_ID}.glb"],
            base_path,
            norm_path,
            orm_path,
        )

    render_meta = render_inspections_and_thumbnail(arm_obj, action)

    for img in bpy.data.images:
        if img.packed_file:
            try:
                img.filepath = "//" + str(Path(img.filepath).relative_to(BLEND_DIR))
            except ValueError:
                pass
    BLEND_DIR.mkdir(parents=True, exist_ok=True)
    blend_path = BLEND_DIR / f"{SPECIES_ID}.blend"
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(blend_path), compress=False)

    dims = glb_meta["dimensionsM"]
    measured_h_to_l = round(dims[1] / dims[2], 6)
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
            "source": "Heteroconger hassi slender congrid eel proportions (~1:16-1:20 body depth to total length)",
            "sourceUrl": "https://www.fishbase.se/summary/Heteroconger-hassi",
            "referenceHeightToLength": 0.072,
            "measuredHeightToLength": measured_h_to_l,
            "relativeDeviationPct": round(abs(measured_h_to_l - 0.072) / 0.072 * 100.0, 2),
        },
    }
    OVERRIDES_DIR.mkdir(parents=True, exist_ok=True)
    insp_path = OVERRIDES_DIR / f"fish-{SPECIES_ID}-inspection.json"
    insp_path.write_text(json.dumps(inspection, indent=2) + "\n", encoding="utf-8")

    print("GARDEN_EEL_BUILT " + json.dumps({"glb": glb_meta, "thumbnail": render_meta}, indent=2), flush=True)


if __name__ == "__main__":
    main()
