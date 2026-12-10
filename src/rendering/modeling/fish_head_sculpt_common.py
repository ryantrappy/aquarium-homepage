"""Shared Blender 5.2.3 LTS anatomical head sculpting & 768x768 PBR texture pipeline (`AQ-91` / `AQ-70.10`).

Loads each species's base GLB from `src/rendering/assets/splat-fish/<id>.glb`, preserves its 8-bone
skeleton, bounds, UV layout, and pectoral rig weighting while sculpting species-accurate 3D convex
cornea eye domes + orbital sockets, curved operculum gill-cover plates + gill slits, and buccal mouth
lips/clefts. Generates packed 768x768 BaseColor, biological Normal (scales, lateral line, fin rays,
cornea dome, gill/mouth creases), and ORM maps, saves `.blend`, exports `.glb` override, and renders
studio Cycles inspection images to the scratch directory. Safe for both CLI Blender and Blender MCP.
"""
import json
import math
import struct
import zlib
from collections import deque
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Vector

MUCUS_RICH_SPECIES = {
    "mandarin-dragonet",
    "yellow-watchman-goby",
    "tailspot-blenny",
    "firefish",
}

LIGHT_FIN_DEFRINGE_SPECIES = {
    "yellow-watchman-goby",
    "tailspot-blenny",
    "firefish",
    "royal-gramma",
    "lyretail-anthias",
    "blue-green-chromis",
}

TIGHT_PECTORAL_TUCK_SPECIES = {
    "firefish",
    "yellow-watchman-goby",
    "copperband-butterflyfish",
    "mandarin-dragonet",
}

# Ventral pelvic fin anatomical smoothing windows `(y_min, y_max, z_belly, y_peak, z_tip, u0, u1, v0, v1)`
# plus clean fin-membrane colors `(root_rgb, tip_rgb, ray_rgb, replace_all)` to eliminate 2D cutout notches
# and baked dark underside shadows on benthic splat-fish (AQ-119).
VENTRAL_PELVIC_SPECS: dict[str, dict] = {
    "yellow-watchman-goby": {
        "y_min": -0.57,
        "y_max": -0.15,
        "z_belly": -0.155,
        "y_peak": -0.35,
        "z_tip": -0.340,
        "uv_box": (0.55, 0.74, 0.72, 0.995),
        "root_rgb": (0.86, 0.76, 0.22),
        "tip_rgb": (0.94, 0.86, 0.34),
        "ray_rgb": (0.96, 0.90, 0.48),
        "replace_all": False,
        "dark_luma": 0.54,
    },
    "tailspot-blenny": {
        "y_min": -0.62,
        "y_max": -0.37,
        "z_belly": -0.168,
        "y_peak": -0.50,
        "z_tip": -0.272,
        "uv_box": (0.65, 0.80, 0.73, 0.96),
        "root_rgb": (0.72, 0.63, 0.52),
        "tip_rgb": (0.82, 0.75, 0.64),
        "ray_rgb": (0.88, 0.82, 0.72),
        "replace_all": True,
        "dark_luma": 0.55,
    },
    "royal-gramma": {
        "y_min": -0.45,
        "y_max": -0.04,
        "z_belly": -0.215,
        "y_peak": -0.21,
        "z_tip": -0.435,
        "uv_box": (0.51, 0.72, 0.70, 0.97),
        "root_rgb": (0.50, 0.14, 0.68),
        "tip_rgb": (0.64, 0.22, 0.78),
        "ray_rgb": (0.74, 0.34, 0.86),
        "replace_all": False,
        "dark_luma": 0.26,
    },
    "firefish": {
        "y_min": -0.62,
        "y_max": -0.31,
        "z_belly": -0.195,
        "y_peak": -0.46,
        "z_tip": -0.345,
        "uv_box": (0.61, 0.76, 0.75, 0.98),
        "root_rgb": (0.88, 0.86, 0.84),
        "tip_rgb": (0.88, 0.72, 0.64),
        "ray_rgb": (0.95, 0.90, 0.86),
        "replace_all": True,
        "dark_luma": 0.60,
    },
}

HORIZONTAL_STRIPE_SPECIES = {
    "six-line-wrasse",
}

# Guaranteed-empty 16%x16% corner UV patch per species (`(u0, v0, u1, v1)` in top-down UV)
# TR corner is empty on deep-bodied disc species whose tail/dorsal reach near TL; TL is empty on all others.
PECTORAL_PATCH_CORNERS: dict[str, tuple[float, float, float, float]] = {
    "copperband-butterflyfish": (0.835, 0.010, 0.990, 0.165),
    "flame-angelfish": (0.835, 0.010, 0.990, 0.165),
}
DEFAULT_PECTORAL_PATCH_CORNER = (0.010, 0.010, 0.165, 0.165)

# Fallback flank pectoral UV boxes `(u0, u1, v0, v1)` so flank inpainting remains 100% idempotent on re-runs
SPECIES_FLANK_PECTORAL_UV: dict[str, tuple[float, float, float, float]] = {
    "royal-gramma": (0.56, 0.72, 0.44, 0.68),
    "banggai-cardinalfish": (0.56, 0.72, 0.48, 0.68),
    "mandarin-dragonet": (0.52, 0.70, 0.48, 0.74),
    "blue-green-chromis": (0.60, 0.76, 0.44, 0.68),
    "firefish": (0.55, 0.71, 0.44, 0.68),
    "yellow-watchman-goby": (0.52, 0.70, 0.46, 0.74),
    "tailspot-blenny": (0.56, 0.72, 0.48, 0.74),
    "six-line-wrasse": (0.56, 0.72, 0.46, 0.70),
    "mccoskers-flasher-wrasse": (0.56, 0.72, 0.46, 0.70),
    "lyretail-anthias": (0.56, 0.72, 0.46, 0.70),
    "flame-angelfish": (0.56, 0.72, 0.46, 0.70),
    "copperband-butterflyfish": (0.55, 0.70, 0.46, 0.68),
}

# Species-authentic translucent hyaline pectoral fin membrane & ray palette:
# `(membrane_rgb, ray_rgb, base_alpha, ray_alpha, membrane_alpha, ray_count)`
SPECIES_PECTORAL_FIN_STYLES: dict[str, tuple[tuple[float, float, float], tuple[float, float, float], float, float, float, int]] = {
    "firefish": ((0.90, 0.86, 0.84), (0.96, 0.88, 0.82), 0.56, 0.36, 0.14, 12),
    "yellow-watchman-goby": ((0.88, 0.82, 0.38), (0.95, 0.88, 0.42), 0.64, 0.46, 0.22, 13),
    "copperband-butterflyfish": ((0.86, 0.89, 0.92), (0.94, 0.95, 0.96), 0.52, 0.34, 0.12, 13),
    "mandarin-dragonet": ((0.38, 0.74, 0.84), (0.86, 0.68, 0.28), 0.64, 0.48, 0.22, 14),
    "royal-gramma": ((0.76, 0.66, 0.86), (0.88, 0.80, 0.94), 0.54, 0.36, 0.14, 12),
    "flame-angelfish": ((0.90, 0.56, 0.34), (0.96, 0.70, 0.42), 0.56, 0.38, 0.15, 13),
    "blue-green-chromis": ((0.64, 0.86, 0.90), (0.84, 0.96, 0.98), 0.52, 0.34, 0.12, 12),
    "banggai-cardinalfish": ((0.80, 0.84, 0.90), (0.92, 0.94, 0.96), 0.50, 0.32, 0.11, 12),
    "tailspot-blenny": ((0.76, 0.72, 0.66), (0.88, 0.82, 0.74), 0.58, 0.40, 0.16, 13),
    "six-line-wrasse": ((0.78, 0.84, 0.90), (0.90, 0.92, 0.96), 0.52, 0.34, 0.12, 12),
    "mccoskers-flasher-wrasse": ((0.90, 0.72, 0.66), (0.96, 0.84, 0.78), 0.54, 0.36, 0.14, 12),
    "lyretail-anthias": ((0.94, 0.76, 0.62), (0.98, 0.86, 0.74), 0.54, 0.36, 0.13, 12),
}


def get_pectoral_patch_corner(species_id: str) -> tuple[float, float, float, float]:
    return PECTORAL_PATCH_CORNERS.get(species_id, DEFAULT_PECTORAL_PATCH_CORNER)


def remap_pectoral_uvs_to_corner(
    mesh: bpy.types.Mesh,
    is_pectoral: list[bool],
    species_id: str,
) -> tuple[float, float, float, float]:
    """Remap pectoral fin loop UVs cleanly into a dedicated empty corner patch `(u0, v0, u1, v1)`."""
    u0, v0, u1, v1 = get_pectoral_patch_corner(species_id)
    uv_layer = mesh.uv_layers.active
    if uv_layer is None:
        return (u0, v0, u1, v1)

    pect_indices = [vi for vi, flag in enumerate(is_pectoral) if flag]
    if not pect_indices:
        return (u0, v0, u1, v1)

    # Compute local (radial_t, angular_t) per side (+X left, -X right) from 3D fin blade coordinates
    vert_uv_remap: dict[int, tuple[float, float]] = {}
    for side in (1.0, -1.0):
        side_vs = [vi for vi in pect_indices if (mesh.vertices[vi].co.x >= 0.0) == (side > 0.0)]
        if not side_vs:
            continue
        # In Blender coords: -Y is snout (+Z glTF), +Y is tail (-Z glTF), +Z is dorsal (+Y glTF)
        ys = [mesh.vertices[vi].co.y for vi in side_vs]
        zs = [mesh.vertices[vi].co.z for vi in side_vs]
        y_wrist = min(ys)  # most anterior point (closest to operculum)
        y_tip = max(ys)    # trailing outer edge
        z_bot = min(zs)
        z_top = max(zs)
        y_span = max(1e-4, y_tip - y_wrist)
        z_span = max(1e-4, z_top - z_bot)
        z_mid = 0.5 * (z_top + z_bot)
        # Approximate radial distance from pectoral wrist pivot `(y_wrist, z_mid)`
        r_vals = [
            math.hypot((mesh.vertices[vi].co.y - y_wrist) / y_span, ((mesh.vertices[vi].co.z - z_mid) / (0.65 * z_span)))
            for vi in side_vs
        ]
        r_max = max(1e-4, max(r_vals))
        for vi, rv in zip(side_vs, r_vals):
            # rad_t in [0.06..0.94] maps left->right inside patch; ang_t in [0.08..0.92] maps top->bottom
            rad_t = _clamp(rv / r_max, 0.0, 1.0)
            ang_t = _clamp((z_top - mesh.vertices[vi].co.z) / z_span, 0.0, 1.0)
            cu = u0 + (u1 - u0) * (0.06 + 0.88 * rad_t)
            cv_top = v0 + (v1 - v0) * (0.08 + 0.84 * ang_t)
            vert_uv_remap[vi] = (cu, 1.0 - cv_top)

    for poly in mesh.polygons:
        if sum(1 for vi in poly.vertices if is_pectoral[vi]) < 2:
            continue
        for li in poly.loop_indices:
            vi = mesh.loops[li].vertex_index
            if vi in vert_uv_remap:
                uv_layer.data[li].uv = vert_uv_remap[vi]
    mesh.update()
    return (u0, v0, u1, v1)


def _inpaint_flank_pectoral_region(
    base_rgb: np.ndarray,
    pectoral_mask: np.ndarray,
    species_id: str,
) -> np.ndarray:
    """Smoothly erase any painted 2D pectoral fin baked onto the flank texture under the 3D pectoral fin."""
    res_h, res_w, _ = base_rgb.shape
    xs = (np.arange(res_w, dtype=np.float32) + 0.5) / res_w
    ys = (np.arange(res_h, dtype=np.float32) + 0.5) / res_h
    ug, vg = np.meshgrid(xs, ys)

    # Check if rasterized pectoral_mask lies on the flank (vs already remapped into corner on a repeat run)
    flank_window = (ug >= 0.35) & (ug <= 0.84) & (vg >= 0.28) & (vg <= 0.85)
    flank_pect = pectoral_mask * flank_window.astype(np.float32)
    if float(flank_pect.max()) > 0.25:
        ys_p, xs_p = np.where(flank_pect > 0.20)
        u0_p = max(0.32, float(xs_p.min()) / res_w - 0.015)
        u1_p = min(0.84, float(xs_p.max() + 1) / res_w + 0.015)
        v0_p = max(0.24, float(ys_p.min()) / res_h - 0.015)
        v1_p = min(0.86, float(ys_p.max() + 1) / res_h + 0.015)
    else:
        u0_p, u1_p, v0_p, v1_p = SPECIES_FLANK_PECTORAL_UV.get(species_id, (0.55, 0.72, 0.45, 0.70))

    # Build a tight soft elliptical mask strictly inside the painted 2D pectoral footprint (no adjacent stripe bleed!)
    cu = 0.5 * (u0_p + u1_p)
    cv = 0.5 * (v0_p + v1_p)
    ru = max(0.028, 0.44 * (u1_p - u0_p))
    rv = max(0.036, 0.44 * (v1_p - v0_p))
    ell_r = np.hypot((ug - cu) / ru, (vg - cv) / rv)
    blend_m = 1.0 - _np_smoothstep(0.45, 1.00, ell_r)

    x0 = max(2, int(math.floor((cu - ru * 1.15) * res_w)))
    x1 = min(res_w - 3, int(math.ceil((cu + ru * 1.15) * res_w)))
    y0 = max(2, int(math.floor((cv - rv * 1.15) * res_h)))
    y1 = min(res_h - 3, int(math.ceil((cv + rv * 1.15) * res_h)))
    if x1 <= x0 + 2 or y1 <= y0 + 2:
        return base_rgb

    out = base_rgb.copy()
    if species_id in HORIZONTAL_STRIPE_SPECIES:
        # Preserve horizontal stripes by interpolating left->right across the pectoral footprint
        left_strip = np.mean(base_rgb[y0:y1, max(0, x0 - 4) : x0, :3], axis=1, keepdims=True)
        right_strip = np.mean(base_rgb[y0:y1, x1 : min(res_w, x1 + 4), :3], axis=1, keepdims=True)
        t_h = np.linspace(0.0, 1.0, x1 - x0, dtype=np.float32)[None, :, None]
        inpainted = left_strip * (1.0 - t_h) + right_strip * t_h
    else:
        # Preserve vertical stripes (copperband, flame, banggai) AND horizontal gradients (firefish, gramma, goby)
        # by sampling immediately above & below each column of the pectoral footprint!
        top_strip = np.mean(base_rgb[max(0, y0 - 4) : y0, x0:x1, :3], axis=0, keepdims=True)
        bot_strip = np.mean(base_rgb[y1 : min(res_h, y1 + 4), x0:x1, :3], axis=0, keepdims=True)
        t_v = np.linspace(0.0, 1.0, y1 - y0, dtype=np.float32)[:, None, None]
        inpainted = top_strip * (1.0 - t_v) + bot_strip * t_v

    # Apply subtle 1D blur to keep transitions silky and noise-free
    inpainted = (
        0.50 * inpainted
        + 0.25 * np.roll(inpainted, 1, axis=1)
        + 0.25 * np.roll(inpainted, -1, axis=1)
    )
    m_patch = blend_m[y0:y1, x0:x1, None] * 0.88
    out[y0:y1, x0:x1, :3] = base_rgb[y0:y1, x0:x1, :3] * (1.0 - m_patch) + inpainted * m_patch
    return out


def _paint_translucent_pectoral_patch(
    base_out: np.ndarray,
    normal_rgba: np.ndarray,
    orm_rgba: np.ndarray,
    species_id: str,
) -> None:
    """Paint a translucent rayed hyaline pectoral fin into the dedicated empty corner patch (in-place)."""
    res_h, res_w, _ = base_out.shape
    u0, v0, u1, v1 = get_pectoral_patch_corner(species_id)
    mem_rgb, ray_rgb, base_a, ray_a, mem_a, n_rays = SPECIES_PECTORAL_FIN_STYLES.get(
        species_id,
        ((0.86, 0.88, 0.90), (0.94, 0.95, 0.96), 0.54, 0.36, 0.14, 12),
    )

    x0 = max(0, int(math.floor(u0 * res_w)))
    x1 = min(res_w, int(math.ceil(u1 * res_w)))
    y0 = max(0, int(math.floor(v0 * res_h)))
    y1 = min(res_h, int(math.ceil(v1 * res_h)))

    xs = (np.arange(x0, x1, dtype=np.float32) + 0.5) / res_w
    ys = (np.arange(y0, y1, dtype=np.float32) + 0.5) / res_h
    ug, vg = np.meshgrid(xs, ys)

    # Local patch coords: px = 0 (wrist) .. 1 (outer fan tip), py = -1 (top) .. +1 (bottom)
    px = np.clip((ug - u0) / max(1e-5, u1 - u0), 0.0, 1.0)
    py = np.clip((vg - v0) / max(1e-5, v1 - v0), 0.0, 1.0) * 2.0 - 1.0

    # Fan-shaped pectoral contour radiating from wrist `(px=0.05, py=0.0)`
    dx = np.maximum(0.0, px - 0.05)
    dy = py * 0.92
    rad = np.hypot(dx / 0.88, dy / 0.86)
    ang = np.arctan2(dy, dx + 0.08)

    # Crisp radial lepidotrichia fin rays fanning outward from wrist
    ray_phase = ang * (n_rays * 2.3)
    ray_ridge = np.power(np.maximum(0.0, 0.5 + 0.5 * np.cos(ray_phase)), 2.2)
    ray_fade = (1.0 - _np_smoothstep(0.76, 0.97, rad)) * _np_smoothstep(0.02, 0.14, px)
    rays = ray_ridge * ray_fade

    # Feathered fan silhouette: slightly thicker translucent wrist root -> delicate glassy membrane -> soft 0-alpha margin
    outer_feather = 1.0 - _np_smoothstep(0.74, 0.96, rad)
    wrist_fade = _np_smoothstep(0.0, 0.10, px)
    side_fade = 1.0 - _np_smoothstep(0.72, 0.96, np.abs(py))
    fan_mask = outer_feather * wrist_fade * side_fade

    wrist_root = np.exp(-(((px - 0.12) / 0.16) ** 2)) * (1.0 - _np_smoothstep(0.35, 0.72, np.abs(py)))
    # Subtle delicate pale-blue micro-spots on yellow-watchman-goby pectoral base
    mem_col = np.array(mem_rgb, dtype=np.float32)[None, None, :]
    ray_col = np.array(ray_rgb, dtype=np.float32)[None, None, :]
    fin_rgb = mem_col * (1.0 - 0.65 * rays[:, :, None]) + ray_col * (0.65 * rays[:, :, None])
    fin_alpha = np.clip(
        fan_mask * (mem_a + (ray_a - mem_a) * rays + base_a * 0.55 * wrist_root),
        0.0,
        0.72,
    )

    # Set body alpha strictly 1.0 everywhere OUTSIDE the corner patch, and translucent fan alpha INSIDE it!
    base_out[:, :, 3] = 1.0
    base_out[y0:y1, x0:x1, :3] = np.clip(fin_rgb, 0.0, 1.0)
    base_out[y0:y1, x0:x1, 3] = fin_alpha

    # Radial ray normal ridges in corner patch
    h_ray = 0.42 * rays
    dh_dx = (np.roll(h_ray, -1, axis=1) - np.roll(h_ray, 1, axis=1)) * 0.5
    dh_dy = (np.roll(h_ray, -1, axis=0) - np.roll(h_ray, 1, axis=0)) * 0.5
    nx = -dh_dx * 3.2
    ny = dh_dy * 3.2
    nz = np.ones_like(nx)
    nl = np.sqrt(nx * nx + ny * ny + nz * nz)
    normal_rgba[y0:y1, x0:x1, 0] = (nx / nl) * 0.5 + 0.5
    normal_rgba[y0:y1, x0:x1, 1] = (ny / nl) * 0.5 + 0.5
    normal_rgba[y0:y1, x0:x1, 2] = (nz / nl) * 0.5 + 0.5
    normal_rgba[y0:y1, x0:x1, 3] = 1.0

    # Wet glassy hyaline ORM (high AO = 0.96, sleek roughness = 0.28..0.40, zero metallic)
    orm_rgba[y0:y1, x0:x1, 0] = 0.96
    orm_rgba[y0:y1, x0:x1, 1] = 0.28 + 0.12 * rays
    orm_rgba[y0:y1, x0:x1, 2] = 0.0
    orm_rgba[y0:y1, x0:x1, 3] = 1.0


def _hash2(ix: np.ndarray, iy: np.ndarray, seed: int = 0) -> np.ndarray:
    n = (ix.astype(np.int64) * 374761393 + iy.astype(np.int64) * 668265263 + int(seed) * 1442695041) & 0x7FFFFFFF
    n = ((n ^ (n >> 13)) * 1274126177) & 0x7FFFFFFF
    n = n ^ (n >> 16)
    return (n & 0xFFFF).astype(np.float32) / 65535.0


def _value_noise_2d(x: np.ndarray, y: np.ndarray, seed: int = 0) -> np.ndarray:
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
    return a * (1.0 - ux) * (1.0 - uy) + b * ux * (1.0 - uy) + c * (1.0 - ux) * uy + d * ux * uy


def _fbm_2d(x: np.ndarray, y: np.ndarray, octaves: int = 3, seed: int = 0) -> np.ndarray:
    val = np.zeros_like(x, dtype=np.float32)
    amp = 0.5
    freq = 1.0
    norm = 0.0
    for oct_i in range(octaves):
        val += amp * _value_noise_2d(x * freq, y * freq, seed + oct_i * 37)
        norm += amp
        amp *= 0.5
        freq *= 2.04
    return val / max(1e-6, norm)


def _prune_disconnected_specks(mesh_obj: bpy.types.Object) -> int:
    """Remove tiny disconnected fin-tip islands while preserving the body and paired pectoral fins."""
    mesh = mesh_obj.data
    pect_group_indices = {
        vg.index for vg in mesh_obj.vertex_groups if vg.name in ("pectoral_L", "pectoral_R")
    }
    pect_verts = {
        vi
        for vi, v in enumerate(mesh.vertices)
        if sum(g.weight for g in v.groups if g.group in pect_group_indices) > 0.05
    }

    bm = bmesh.new()
    bm.from_mesh(mesh)
    bm.faces.ensure_lookup_table()
    bm.verts.ensure_lookup_table()

    visited = set()
    components: list[list[bmesh.types.BMFace]] = []
    for f in bm.faces:
        if f.index in visited:
            continue
        comp: list[bmesh.types.BMFace] = []
        q: deque[bmesh.types.BMFace] = deque([f])
        visited.add(f.index)
        while q:
            cur = q.popleft()
            comp.append(cur)
            for v in cur.verts:
                for nf in v.link_faces:
                    if nf.index not in visited:
                        visited.add(nf.index)
                        q.append(nf)
        components.append(comp)

    if len(components) <= 1:
        bm.free()
        return 0

    largest_len = max(len(c) for c in components)
    faces_to_delete: list[bmesh.types.BMFace] = []
    for comp in components:
        if len(comp) == largest_len:
            continue
        comp_verts = {v.index for f in comp for v in f.verts}
        pect_ratio = sum(1 for vi in comp_verts if vi in pect_verts) / max(1, len(comp_verts))
        if len(comp) >= 24 and pect_ratio > 0.5:
            continue
        faces_to_delete.extend(comp)

    if not faces_to_delete:
        bm.free()
        return 0

    bmesh.ops.delete(bm, geom=faces_to_delete, context="FACES")
    loose_verts = [v for v in bm.verts if not v.link_faces]
    if loose_verts:
        bmesh.ops.delete(bm, geom=loose_verts, context="VERTS")
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    return len(faces_to_delete)


def _tuck_pectoral_fins(mesh: bpy.types.Mesh, is_pectoral: list[bool], species_id: str) -> None:
    """Pull overly flared opaque 3D pectoral fin paddles closer to the flank so they read naturally."""
    body_pts = [
        (abs(v.co.x), v.co.y, v.co.z)
        for vi, v in enumerate(mesh.vertices)
        if not is_pectoral[vi]
    ]
    if not body_pts:
        return
    tuck_ratio = 0.62 if species_id in TIGHT_PECTORAL_TUCK_SPECIES else 0.42
    for vi, v in enumerate(mesh.vertices):
        if not is_pectoral[vi]:
            continue
        vy, vz = v.co.y, v.co.z
        near = [bx for (bx, by, bz) in body_pts if abs(by - vy) < 0.085 and abs(bz - vz) < 0.085]
        flank_x = max(near) if near else 0.035
        ax = abs(v.co.x)
        if ax > flank_x + 0.004:
            new_ax = flank_x + 0.0035 + (ax - flank_x - 0.0035) * (1.0 - tuck_ratio)
            v.co.x = math.copysign(new_ax, v.co.x)
    mesh.update()


def _smooth_dorsal_transition_creases(
    mesh: bpy.types.Mesh,
    v_uvs: list[tuple[float, float]],
    is_pectoral: list[bool],
    iterations: int = 4,
) -> None:
    """Smooth lumpy body-to-dorsal fin thickness transitions on benthic species (e.g. watchman goby)."""
    adj: list[set[int]] = [set() for _ in range(len(mesh.vertices))]
    for poly in mesh.polygons:
        vs = list(poly.vertices)
        m = len(vs)
        for i in range(m):
            a, b = vs[i], vs[(i + 1) % m]
            adj[a].add(b)
            adj[b].add(a)

    for _ in range(iterations):
        new_x: dict[int, float] = {}
        for vi, v in enumerate(mesh.vertices):
            if is_pectoral[vi] or not adj[vi]:
                continue
            u, _vt = v_uvs[vi]
            if u > 0.72:
                continue
            ax = abs(v.co.x)
            if ax <= 0.008 or ax >= 0.095:
                continue
            sgn = 1.0 if v.co.x >= 0 else -1.0
            same_side = [
                abs(mesh.vertices[ni].co.x)
                for ni in adj[vi]
                if not is_pectoral[ni] and (mesh.vertices[ni].co.x * sgn >= 0.0)
            ]
            if len(same_side) >= 3:
                avg_ax = sum(same_side) / len(same_side)
                new_x[vi] = sgn * (0.55 * ax + 0.45 * avg_ax)
        for vi, nx in new_x.items():
            mesh.vertices[vi].co.x = nx
    mesh.update()

REPO_ROOT = Path(__file__).resolve().parents[3]
SPLAT_FISH_DIR = REPO_ROOT / "src" / "rendering" / "assets" / "splat-fish"
BLEND_DIR = SPLAT_FISH_DIR / "blend"
OVERRIDES_DIR = SPLAT_FISH_DIR / "overrides"
SCRATCH_DIR = Path(
    "/Users/ryantrapp/.gemini/antigravity/brain/d9fe2395-f615-4fc5-b896-fc4ccfc834ba/scratch/fish_audit"
)


def _clamp(x: float, lo: float = 0.0, hi: float = 1.0) -> float:
    return lo if x < lo else (hi if x > hi else x)


def _smoothstep(edge0: float, edge1: float, x: float) -> float:
    t = _clamp((x - edge0) / (edge1 - edge0)) if edge1 != edge0 else (1.0 if x >= edge1 else 0.0)
    return t * t * (3.0 - 2.0 * t)


def _np_smoothstep(edge0: float, edge1: float, x: np.ndarray) -> np.ndarray:
    t = np.clip((x - edge0) / max(1e-8, edge1 - edge0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def clear_scene() -> bpy.types.Scene:
    """Safely reset scene data blocks without unloading Blender add-ons or MCP."""
    if bpy.context.object and bpy.context.object.mode != "OBJECT":
        bpy.ops.object.mode_set(mode="OBJECT")
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    for col in list(bpy.data.collections):
        bpy.data.collections.remove(col)
    for collection in (
        bpy.data.meshes,
        bpy.data.armatures,
        bpy.data.materials,
        bpy.data.images,
        bpy.data.lights,
        bpy.data.cameras,
        bpy.data.actions,
        bpy.data.worlds,
    ):
        for item in list(collection):
            collection.remove(item, do_unlink=True)
    return bpy.context.scene


def _find_base_color_image(mesh_obj: bpy.types.Object) -> bpy.types.Image:
    mat = mesh_obj.data.materials[0] if mesh_obj.data.materials else None
    if mat and mat.use_nodes and mat.node_tree:
        for node in mat.node_tree.nodes:
            if node.type == "BSDF_PRINCIPLED":
                base_in = node.inputs.get("Base Color")
                if base_in and base_in.is_linked:
                    src = base_in.links[0].from_node
                    if src.type == "TEX_IMAGE" and src.image is not None:
                        return src.image
        for node in mat.node_tree.nodes:
            if node.type == "TEX_IMAGE" and node.image is not None and "base" in node.image.name.lower():
                return node.image
    for im in bpy.data.images:
        if im.size[0] > 0 and im.size[1] > 0 and im.type == "IMAGE":
            return im
    raise RuntimeError(f"Could not locate imported BaseColor image on {mesh_obj.name}")


def _auto_snap_pupil_uv(
    topdown_rgba: np.ndarray,
    u0: float,
    v0: float,
    ru: float,
    rv: float,
) -> tuple[float, float]:
    """Refine (u, v_top) cleanly toward the darkest opaque pupil pixel cluster near (u0, v0)."""
    h, w, _ = topdown_rgba.shape
    search_r = min(0.025, max(ru, rv) * 0.65)
    u_min = max(0.02, u0 - search_r)
    u_max = min(0.98, u0 + search_r)
    v_min = max(0.05, v0 - search_r)
    v_max = min(0.95, v0 + search_r)

    x0 = max(0, int(u_min * w))
    x1 = min(w, int(math.ceil(u_max * w)))
    y0 = max(0, int(v_min * h))
    y1 = min(h, int(math.ceil(v_max * h)))
    if x1 <= x0 or y1 <= y0:
        return u0, v0

    patch = topdown_rgba[y0:y1, x0:x1]
    luma = 0.299 * patch[:, :, 0] + 0.587 * patch[:, :, 1] + 0.114 * patch[:, :, 2]
    alpha = patch[:, :, 3]

    xs = (np.arange(x0, x1, dtype=np.float32) + 0.5) / w
    ys = (np.arange(y0, y1, dtype=np.float32) + 0.5) / h
    ug, vg = np.meshgrid(xs, ys)
    prior = np.exp(-(((ug - u0) ** 2 + (vg - v0) ** 2) / (0.015 ** 2)))

    mask = (alpha > 0.55) & (luma < 0.24)
    if np.count_nonzero(mask) < 6:
        return u0, v0
    weights = np.where(mask, ((0.24 - luma) ** 2) * prior, 0.0)
    w_sum = float(np.sum(weights))
    if w_sum <= 1e-8:
        return u0, v0
    u_snap = float(np.sum(ug * weights) / w_sum)
    v_snap = float(np.sum(vg * weights) / w_sum)
    return u_snap, v_snap


def _rasterize_flank_thickness_and_pectoral(
    mesh: bpy.types.Mesh,
    v_uvs: list[tuple[float, float]],
    is_pectoral: list[bool],
    res: int = 192,
) -> tuple[np.ndarray, np.ndarray]:
    """Rasterize vertex |x|/max_x flank thickness onto a coarse top-down (res x res) UV grid."""
    mesh.calc_loop_triangles()
    max_x = max(1e-4, max(abs(v.co.x) for v in mesh.vertices))
    accum = np.zeros((res, res), dtype=np.float32)
    pect_accum = np.zeros((res, res), dtype=np.float32)
    counts = np.zeros((res, res), dtype=np.float32)

    xs_norm = np.array([abs(v.co.x) / max_x for v in mesh.vertices], dtype=np.float32)
    us = np.array([u for (u, _vt) in v_uvs], dtype=np.float32)
    vs = np.array([vt for (_u, vt) in v_uvs], dtype=np.float32)

    for tri in mesh.loop_triangles:
        i0, i1, i2 = tri.vertices[:]
        u0, u1, u2 = float(us[i0]), float(us[i1]), float(us[i2])
        v0, v1, v2 = float(vs[i0]), float(vs[i1]), float(vs[i2])
        if abs((u1 - u0) * (v2 - v0) - (u2 - u0) * (v1 - v0)) < 1e-9:
            continue

        c0 = max(0, int(math.floor(min(u0, u1, u2) * res)))
        c1 = min(res - 1, int(math.ceil(max(u0, u1, u2) * res)))
        r0 = max(0, int(math.floor(min(v0, v1, v2) * res)))
        r1 = min(res - 1, int(math.ceil(max(v0, v1, v2) * res)))
        if c1 < c0 or r1 < r0:
            continue

        grid_u = (np.arange(c0, c1 + 1, dtype=np.float32) + 0.5) / res
        grid_v = (np.arange(r0, r1 + 1, dtype=np.float32) + 0.5) / res
        gu, gv = np.meshgrid(grid_u, grid_v)

        denom = (v1 - v2) * (u0 - u2) + (u2 - u1) * (v0 - v2)
        if abs(denom) < 1e-9:
            continue
        w0 = ((v1 - v2) * (gu - u2) + (u2 - u1) * (gv - v2)) / denom
        w1 = ((v2 - v0) * (gu - u2) + (u0 - u2) * (gv - v2)) / denom
        w2 = 1.0 - w0 - w1
        inside = (w0 >= -0.02) & (w1 >= -0.02) & (w2 >= -0.02)
        if not np.any(inside):
            continue

        val = np.maximum(
            0.0,
            w0 * xs_norm[i0] + w1 * xs_norm[i1] + w2 * xs_norm[i2],
        )
        p_val = (
            w0 * (1.0 if is_pectoral[i0] else 0.0)
            + w1 * (1.0 if is_pectoral[i1] else 0.0)
            + w2 * (1.0 if is_pectoral[i2] else 0.0)
        )
        accum[r0 : r1 + 1, c0 : c1 + 1] = np.where(
            inside, np.maximum(accum[r0 : r1 + 1, c0 : c1 + 1], val), accum[r0 : r1 + 1, c0 : c1 + 1]
        )
        pect_accum[r0 : r1 + 1, c0 : c1 + 1] = np.where(
            inside, np.maximum(pect_accum[r0 : r1 + 1, c0 : c1 + 1], p_val), pect_accum[r0 : r1 + 1, c0 : c1 + 1]
        )
        counts[r0 : r1 + 1, c0 : c1 + 1] += inside.astype(np.float32)

    return accum, pect_accum


def _upsample_bilinear(arr_small: np.ndarray, out_res: int) -> np.ndarray:
    in_res = arr_small.shape[0]
    coords = (np.arange(out_res, dtype=np.float32) + 0.5) * (in_res / out_res) - 0.5
    coords = np.clip(coords, 0.0, in_res - 1.0)
    i0 = np.floor(coords).astype(np.int32)
    i1 = np.minimum(in_res - 1, i0 + 1)
    f = (coords - i0).astype(np.float32)

    ry0 = i0[:, None]
    ry1 = i1[:, None]
    rx0 = i0[None, :]
    rx1 = i1[None, :]
    fy = f[:, None]
    fx = f[None, :]

    top = arr_small[ry0, rx0] * (1.0 - fx) + arr_small[ry0, rx1] * fx
    bot = arr_small[ry1, rx0] * (1.0 - fx) + arr_small[ry1, rx1] * fx
    return top * (1.0 - fy) + bot * fy


def _sculpt_head_geometry(
    mesh: bpy.types.Mesh,
    v_uvs: list[tuple[float, float]],
    is_pectoral: list[bool],
    u_eye: float,
    v_eye: float,
    spec: dict,
    smooth_pre_existing: bool = True,
) -> None:
    eye = spec["eye"]
    op = spec["operculum"]
    mouth = spec["mouth"]
    body = spec["body"]

    n_verts = len(mesh.vertices)
    is_edge = [abs(v.co.x) <= 0.0045 for v in mesh.vertices]

    if smooth_pre_existing:
        # Build vertex adjacency for gentle smoothing of any pre-existing generic head bumps
        adj: list[list[int]] = [[] for _ in range(n_verts)]
        for e in mesh.edges:
            a, b = e.vertices[0], e.vertices[1]
            adj[a].append(b)
            adj[b].append(a)

        for _pass in range(2):
            new_x = [v.co.x for v in mesh.vertices]
            for vi, v in enumerate(mesh.vertices):
                if is_pectoral[vi] or is_edge[vi]:
                    continue
                u, _vt = v_uvs[vi]
                if u < 0.58 or abs(v.co.x) < 0.006:
                    continue
                same_side = [
                    mesh.vertices[nb].co.x
                    for nb in adj[vi]
                    if not is_pectoral[nb] and (mesh.vertices[nb].co.x * v.co.x >= 0.0)
                ]
                if same_side:
                    avg_x = sum(same_side) / len(same_side)
                    new_x[vi] = v.co.x * 0.55 + avg_x * 0.45
            for vi, xval in enumerate(new_x):
                mesh.vertices[vi].co.x = xval

    ru = float(eye["ru"])
    rv = float(eye["rv"])
    dome_m = float(eye["dome_m"])
    rim_m = float(eye["rim_m"])

    u_arc_mid = float(op["u_arc_mid"])
    v_top_op = float(op["v_top"])
    v_bot_op = float(op["v_bot"])
    curve_quad = float(op.get("curve_quad", 0.35))
    plate_w = float(op.get("plate_width", 0.056))
    plate_m = float(op.get("plate_m", 0.0085))
    slit_m = float(op.get("slit_m", 0.0065))

    u_m_start = float(mouth["u_start"])
    u_m_end = float(mouth["u_end"])
    v_m_tip = float(mouth["v_tip"])
    slope_m = float(mouth.get("slope_dv_du", -0.25))
    cleft_m = float(mouth.get("cleft_m", 0.0045))
    lip_m = float(mouth.get("lip_m", 0.0042))
    cheek_m = float(body.get("cheek_puff_m", 0.0032))

    v_op_mid = 0.5 * (v_top_op + v_bot_op)

    for vi, v in enumerate(mesh.vertices):
        if is_pectoral[vi] or is_edge[vi]:
            continue
        x = v.co.x
        ax = abs(x)
        edge_fade = _smoothstep(0.0045, 0.022, ax)
        if edge_fade <= 1e-4:
            continue

        u, vt = v_uvs[vi]
        sign_x = 1.0 if x >= 0.0 else -1.0
        dx = 0.0

        # 1. Convex 3D eye cornea hemisphere + recessed orbital socket rim
        r_eye = math.hypot((u - u_eye) / ru, (vt - v_eye) / rv)
        if r_eye < 1.0:
            c2_dome = math.pow(0.5 + 0.5 * math.cos(r_eye * math.pi), 1.25)
            dx += dome_m * c2_dome
        if 0.80 < r_eye < 1.34:
            t_rim = (r_eye - 0.80) / 0.54
            c2_rim = math.pow(math.sin(t_rim * math.pi), 2.0)
            dx -= rim_m * c2_rim

        # 2. Curved 3D operculum (gill-cover) plate + recessed posterior gill slit
        v_t = (vt - v_top_op) / max(1e-4, v_bot_op - v_top_op)
        if 0.0 < v_t < 1.0:
            v_mask = math.pow(math.sin(v_t * math.pi), 1.5)
            u_gill = u_arc_mid + curve_quad * ((vt - v_op_mid) ** 2)
            du_gill = u - u_gill
            if 0.0 < du_gill < plate_w:
                t_p = du_gill / plate_w
                c2_p = (max(0.0, math.sin(t_p * math.pi)) ** 1.5) * (1.0 - 0.25 * t_p)
                dx += plate_m * v_mask * c2_p
            if du_gill > -0.018:
                slit_bell = math.exp(-(((du_gill + 0.0045) / 0.0055) ** 2))
                dx -= slit_m * v_mask * slit_bell

        # 3. Sculpted 3D buccal mouth cleft + upper/lower lip ridges
        u_m_mask = _smoothstep(u_m_start - 0.010, u_m_start + 0.010, u) * _smoothstep(
            u_m_end + 0.008, u_m_end - 0.008, u
        )
        if u_m_mask > 1e-4:
            v_cleft = v_m_tip + slope_m * (u_m_end - u)
            dv_m = vt - v_cleft
            cleft_b = math.exp(-((dv_m / 0.0055) ** 2))
            u_lip_b = math.exp(-(((dv_m + 0.0135) / 0.0068) ** 2))
            l_lip_b = math.exp(-(((dv_m - 0.0135) / 0.0068) ** 2))
            dx += u_m_mask * (-cleft_m * cleft_b + lip_m * u_lip_b + lip_m * 0.92 * l_lip_b)

        # 4. Subtle anatomical sub-orbital cheek swell behind mouth, ahead of operculum slit
        u_ch_center = 0.5 * (u_eye + u_arc_mid + 0.025)
        cheek_u = math.exp(-(((u - u_ch_center) / 0.048) ** 2))
        cheek_v = math.exp(-(((vt - (v_eye + 0.075)) / 0.065) ** 2))
        dx += cheek_m * cheek_u * cheek_v

        new_ax = max(0.004, ax + dx * edge_fade)
        v.co.x = sign_x * new_ax

    mesh.update()
    for poly in mesh.polygons:
        poly.use_smooth = True
    mesh.update()


def _smooth_ventral_pelvic_fin(
    mesh: bpy.types.Mesh,
    v_uvs: list[tuple[float, float]],
    is_pectoral: list[bool],
    species_id: str,
) -> None:
    """Smooth jagged/forked 2D-cutout notches on benthic ventral pelvic fins into clean rounded anatomical lobes (AQ-119)."""
    cfg = VENTRAL_PELVIC_SPECS.get(species_id)
    if cfg is None:
        return

    y_min = float(cfg["y_min"])
    y_max = float(cfg["y_max"])
    z_belly = float(cfg["z_belly"])
    y_peak = float(cfg["y_peak"])
    z_tip = float(cfg["z_tip"])
    y_span = max(1e-4, y_max - y_min)

    # Fit linear (y, z) -> (u, v_top) projection from non-pectoral body vertices so shifted vertices keep distortion-free UVs
    body_vs = [vi for vi in range(len(mesh.vertices)) if not is_pectoral[vi]]
    ys_b = np.array([mesh.vertices[vi].co.y for vi in body_vs], dtype=np.float64)
    zs_b = np.array([mesh.vertices[vi].co.z for vi in body_vs], dtype=np.float64)
    us_b = np.array([v_uvs[vi][0] for vi in body_vs], dtype=np.float64)
    vs_b = np.array([v_uvs[vi][1] for vi in body_vs], dtype=np.float64)
    u_slope, u_intercept = np.polyfit(ys_b, us_b, 1)
    v_slope, v_intercept = np.polyfit(zs_b, vs_b, 1)

    n_verts = len(mesh.vertices)
    adj: list[list[int]] = [[] for _ in range(n_verts)]
    for e in mesh.edges:
        a, b = e.vertices[0], e.vertices[1]
        adj[a].append(b)
        adj[b].append(a)

    pelvic_mask = [False] * n_verts
    for vi, v in enumerate(mesh.vertices):
        if is_pectoral[vi]:
            continue
        if y_min <= v.co.y <= y_max and v.co.z < z_belly - 0.008:
            pelvic_mask[vi] = True

    pelvic_indices = [vi for vi, flag in enumerate(pelvic_mask) if flag]
    if not pelvic_indices:
        return

    # 1. Pull sharp concave notch/fork vertices cleanly toward a smooth asymmetric teardrop pelvic lobe
    peak_t = _clamp((y_peak - y_min) / y_span, 0.15, 0.85)
    for vi in pelvic_indices:
        v = mesh.vertices[vi]
        t = _clamp((v.co.y - y_min) / y_span, 0.0, 1.0)
        # Skewed phase so maximum fin depth sits smoothly at y_peak
        if t <= peak_t:
            s = 0.5 * (t / peak_t)
        else:
            s = 0.5 + 0.5 * ((t - peak_t) / max(1e-4, 1.0 - peak_t))
        lobe_depth = (math.sin(s * math.pi) ** 0.78) * (z_belly - z_tip)
        z_env = z_belly - lobe_depth
        # For outer silhouette rim vertices (thin X edge), pull notched/protruding points toward smooth envelope
        is_rim = abs(v.co.x) <= 0.014
        if is_rim:
            # Softly blend jagged notch/fork silhouette toward the smooth rounded envelope
            blend = 0.72 if species_id in ("royal-gramma", "firefish") else 0.58
            v.co.z = v.co.z * (1.0 - blend) + z_env * blend
            # Gently pull split fork prongs together horizontally toward lobe center on firefish / royal-gramma
            if species_id in ("firefish", "royal-gramma") and v.co.z < z_belly - 0.35 * (z_belly - z_tip):
                v.co.y = v.co.y * 0.86 + y_peak * 0.14
        else:
            # Keep interior fin vertices safely above the smoothed lower rim (no folds/inversions)
            if v.co.z < z_env + 0.006:
                v.co.z = z_env + 0.006

    # 2. Iterative Laplacian fairing in (y, z) across the pelvic fin to erase any stair-stepped or forked edges
    for _pass in range(6):
        new_yz: dict[int, tuple[float, float]] = {}
        for vi in pelvic_indices:
            v = mesh.vertices[vi]
            nbs = [nb for nb in adj[vi] if not is_pectoral[nb]]
            if not nbs:
                continue
            avg_y = sum(mesh.vertices[nb].co.y for nb in nbs) / len(nbs)
            avg_z = sum(mesh.vertices[nb].co.z for nb in nbs) / len(nbs)
            # Fade smoothing smoothly to zero right at the belly attachment line
            attach_fade = _smoothstep(z_belly - 0.008, z_belly - 0.055, v.co.z)
            w = (0.48 if abs(v.co.x) <= 0.014 else 0.36) * attach_fade
            new_yz[vi] = (v.co.y * (1.0 - w) + avg_y * w, v.co.z * (1.0 - w) + avg_z * w)
        for vi, (ny, nz) in new_yz.items():
            mesh.vertices[vi].co.y = ny
            mesh.vertices[vi].co.z = nz

    # 3. Sync loop UVs & cached v_uvs for modified pelvic vertices so texture maps without stretching
    uv_layer = mesh.uv_layers.active
    updated_uv: dict[int, tuple[float, float]] = {}
    for vi in pelvic_indices:
        v = mesh.vertices[vi]
        nu = _clamp(float(u_slope * v.co.y + u_intercept), 0.01, 0.99)
        nv_top = _clamp(float(v_slope * v.co.z + v_intercept), 0.01, 0.99)
        updated_uv[vi] = (nu, nv_top)
        v_uvs[vi] = (nu, nv_top)
    if uv_layer is not None:
        for poly in mesh.polygons:
            for li in poly.loop_indices:
                vi = mesh.loops[li].vertex_index
                if vi in updated_uv:
                    nu, nv_top = updated_uv[vi]
                    uv_layer.data[li].uv = (nu, 1.0 - nv_top)
    mesh.update()


def _clean_ventral_pelvic_texture(
    base_out: np.ndarray,
    u: np.ndarray,
    v: np.ndarray,
    species_id: str,
) -> None:
    """Clean dark reference-cutout shadows and white tip specks from benthic ventral pelvic fin textures (AQ-119)."""
    cfg = VENTRAL_PELVIC_SPECS.get(species_id)
    if cfg is None:
        return
    u0, u1, v0, v1 = cfg["uv_box"]
    root_rgb = np.array(cfg["root_rgb"], dtype=np.float32)
    tip_rgb = np.array(cfg["tip_rgb"], dtype=np.float32)
    ray_rgb = np.array(cfg["ray_rgb"], dtype=np.float32)
    replace_all = bool(cfg["replace_all"])
    dark_luma = float(cfg["dark_luma"])

    # Soft feathered mask over the ventral pelvic UV region (below the belly seam v0)
    u_mask = _np_smoothstep(u0 - 0.015, u0 + 0.018, u) * _np_smoothstep(u1 + 0.015, u1 - 0.018, u)
    v_mask = _np_smoothstep(v0 - 0.012, v0 + 0.028, v) * _np_smoothstep(v1 + 0.015, v1 - 0.008, v)
    zone = u_mask * v_mask
    if float(zone.max()) <= 1e-4:
        return

    # Subtle radial fin rays fanning downward from pelvic attachment root
    u_root = 0.5 * (u0 + u1) + 0.02
    v_root = v0 - 0.02
    ang = np.arctan2(v - v_root, u - u_root)
    ray_wave = (0.5 + 0.5 * np.sin(ang * 95.0)) ** 1.6
    t_tip = np.clip((v - v0) / max(1e-4, v1 - v0), 0.0, 1.0)

    clean_rgb = np.empty_like(base_out[:, :, :3])
    for ch in range(3):
        grad = root_rgb[ch] * (1.0 - t_tip) + tip_rgb[ch] * t_tip
        clean_rgb[:, :, ch] = grad * (1.0 - 0.24 * ray_wave) + ray_rgb[ch] * (0.24 * ray_wave)

    if replace_all:
        # Fully replace dark-shadowed black fin cutouts (tailspot-blenny, firefish)
        weight = np.clip(zone * 0.96, 0.0, 1.0)
    else:
        # Selectively clean dark cutout shadows / black border fringe while preserving authentic pigment (goby, royal-gramma)
        rgb = base_out[:, :, :3]
        luma = 0.299 * rgb[:, :, 0] + 0.587 * rgb[:, :, 1] + 0.114 * rgb[:, :, 2]
        sat = np.max(rgb, axis=2) - np.min(rgb, axis=2)
        dark_mask = 1.0 - _np_smoothstep(dark_luma * 0.62, dark_luma, luma)
        desat_mask = 1.0 - _np_smoothstep(0.10, 0.26, sat)
        artifact = np.clip(np.maximum(dark_mask, desat_mask * 0.85), 0.0, 1.0)
        weight = np.clip(zone * np.maximum(artifact * 0.96, 0.18 * t_tip), 0.0, 1.0)

    base_out[:, :, :3] = base_out[:, :, :3] * (1.0 - weight[:, :, None]) + clean_rgb * weight[:, :, None]


def _generate_768_pbr_maps(
    species_id: str,
    tex_dir: Path,
    base_rgba_768: np.ndarray,
    thickness_768: np.ndarray,
    pectoral_768: np.ndarray,
    u_eye: float,
    v_eye: float,
    spec: dict,
) -> tuple[Path, Path, Path]:
    """Generate biological 768x768 BaseColor, Normal, and ORM PNG maps."""
    eye = spec["eye"]
    op = spec["operculum"]
    mouth = spec["mouth"]
    body = spec["body"]

    res = int(body.get("tex_size", 512))
    xs = (np.arange(res, dtype=np.float32) + 0.5) / res
    ys = (np.arange(res, dtype=np.float32) + 0.5) / res
    u, v = np.meshgrid(xs, ys)

    ru = float(eye["ru"])
    rv = float(eye["rv"])
    r_eye = np.hypot((u - u_eye) / ru, (v - v_eye) / rv)

    u_arc_mid = float(op["u_arc_mid"])
    v_top_op = float(op["v_top"])
    v_bot_op = float(op["v_bot"])
    curve_quad = float(op.get("curve_quad", 0.35))
    plate_w = float(op.get("plate_width", 0.056))
    v_op_mid = 0.5 * (v_top_op + v_bot_op)

    v_t_op = np.clip((v - v_top_op) / max(1e-4, v_bot_op - v_top_op), 0.0, 1.0)
    v_mask_op = np.maximum(0.0, np.sin(v_t_op * np.pi)) ** 1.6
    u_gill = u_arc_mid + curve_quad * ((v - v_op_mid) ** 2)
    du_gill = u - u_gill
    gill_slit = v_mask_op * np.exp(-(((du_gill + 0.0042) / 0.0048) ** 2))
    gill_plate = v_mask_op * np.where(
        (du_gill > 0.0) & (du_gill < plate_w),
        np.maximum(0.0, np.sin(np.clip(du_gill / plate_w, 0.0, 1.0) * np.pi)) ** 1.4,
        0.0,
    )

    u_m_start = float(mouth["u_start"])
    u_m_end = float(mouth["u_end"])
    v_m_tip = float(mouth["v_tip"])
    slope_m = float(mouth.get("slope_dv_du", -0.25))
    u_m_mask = _np_smoothstep(u_m_start - 0.010, u_m_start + 0.010, u) * _np_smoothstep(
        u_m_end + 0.008, u_m_end - 0.008, u
    )
    v_cleft = v_m_tip + slope_m * (u_m_end - u)
    dv_m = v - v_cleft
    mouth_cleft = u_m_mask * np.exp(-((dv_m / 0.0048) ** 2))
    mouth_lips = u_m_mask * (
        np.exp(-(((dv_m + 0.013) / 0.0060) ** 2)) + 0.92 * np.exp(-(((dv_m - 0.013) / 0.0060) ** 2))
    )

    # Trunk vs Fin vs Cornea anatomical masks
    alpha = base_rgba_768[:, :, 3]
    opaque_mask = _np_smoothstep(0.25, 0.65, alpha)
    # Keep body scales smooth right behind the translucent 3D pectoral fin (no ghost baked pectoral rays on flank!)
    body_mask = _np_smoothstep(0.18, 0.34, thickness_768) * opaque_mask
    fin_mask = (1.0 - _np_smoothstep(0.14, 0.28, thickness_768)) * opaque_mask
    head_smooth = _np_smoothstep(u_arc_mid - 0.03, u_arc_mid + 0.05, u)
    cornea_mask = 1.0 - _np_smoothstep(0.74, 0.98, r_eye)
    orbital_ring = np.exp(-(((r_eye - 0.96) / 0.14) ** 2))
    trunk_scale_mask = body_mask * (1.0 - head_smooth) * (1.0 - cornea_mask)

    # 1. Upgraded BaseColor (preserves authentic markings + crisp eye/slit contrast + inpainted flank under 3D pectorals)
    base_out = _inpaint_flank_pectoral_region(base_rgba_768, pectoral_768, species_id)
    _clean_ventral_pelvic_texture(base_out, u, v, species_id)
    if species_id == "banggai-cardinalfish":
        # Clean the baked pale grey catchlight streak inside banggai-cardinalfish's pupil so real cornea specular shines cleanly (AQ-119)
        pupil_mask = 1.0 - _np_smoothstep(0.42, 0.58, r_eye)
        pupil_strength = 0.98
    else:
        pupil_mask = 1.0 - _np_smoothstep(0.32, 0.50, r_eye)
        pupil_strength = 0.80
    iris_ring = _np_smoothstep(0.38, 0.50, r_eye) * (1.0 - _np_smoothstep(0.74, 0.92, r_eye))
    iris_rgb = np.array(eye.get("iris_rgb", [0.42, 0.28, 0.14]), dtype=np.float32)

    # Deepen wet dark pupil cleanly without erasing natural eye colors
    for ch in range(3):
        pupil_target = 0.015 + 0.008 * ch if species_id == "banggai-cardinalfish" else 0.018 + 0.01 * ch
        base_out[:, :, ch] = base_out[:, :, ch] * (1.0 - pupil_strength * pupil_mask) + pupil_target * (pupil_strength * pupil_mask)
        base_out[:, :, ch] = base_out[:, :, ch] * (1.0 - 0.18 * iris_ring) + (
            0.55 * base_out[:, :, ch] + 0.45 * iris_rgb[ch]
        ) * (0.18 * iris_ring)

    crease_shade = np.clip(1.0 - 0.28 * gill_slit - 0.26 * mouth_cleft - 0.14 * orbital_ring, 0.62, 1.0)
    base_out[:, :, :3] = np.clip(base_out[:, :, :3] * crease_shade[:, :, None], 0.0, 1.0)

    # 2. Heightfield -> Biological Tangent-Space Normal (overlapping imbricated scales or wet mucus dermis)
    is_mucus_species = species_id in MUCUS_RICH_SPECIES
    seed_base = sum((idx + 1) * ord(ch) for idx, ch in enumerate(species_id)) % 997
    mucus_low = _fbm_2d(u * 14.0, v * 14.0, octaves=3, seed=seed_base + 17)
    mucus_fine = _fbm_2d(u * 68.0, v * 68.0, octaves=2, seed=seed_base + 73)

    scale_fu = float(body.get("scale_freq_u", 72.0)) * 1.15
    scale_fv = float(body.get("scale_freq_v", 54.0)) * 1.15
    scale_amp = float(body.get("scale_strength", 0.42)) * (0.38 if is_mucus_species else 0.92)
    fin_ray_amp = float(body.get("fin_ray_strength", 0.34)) * 0.82
    lat_v0 = float(body.get("lateral_line_v", 0.36))

    # True staggered overlapping semicircular ctenoid/cycloid fish scales (posterior arched rim)
    row_f = v * scale_fv * 0.5
    row_i = np.floor(row_f)
    stagger = 0.5 * (row_i.astype(np.int32) & 1)
    col_f = u * scale_fu * 0.5 + stagger
    fu = col_f - np.floor(col_f)  # 0 (posterior rim) .. 1 (anterior root)
    fv = row_f - row_i            # 0 .. 1 vertically inside scale cell
    # Distance from anterior-center of scale arc -> crisp arched trailing scale margin
    arc_d = np.hypot((fu - 0.55) * 1.15, (fv - 0.50) * 1.35)
    scale_crown = np.clip(1.0 - np.square(np.clip(arc_d / 0.62, 0.0, 1.0)), 0.0, 1.0) ** 0.75
    scale_rim = np.exp(-(((arc_d - 0.56) / 0.095) ** 2)) * (1.0 - _np_smoothstep(0.55, 0.92, fu))
    scale_groove = np.clip((arc_d - 0.54) / 0.14, 0.0, 1.0)
    # Subtle per-scale organic height variation
    cell_var = 0.84 + 0.32 * _hash2(np.floor(col_f).astype(np.int32), row_i.astype(np.int32), seed_base + 5)

    if is_mucus_species:
        # Velvety mucus-coated dermis: organic dermal pores + soft vertical myomere folds + faint micro-stipple
        dermal_pores = (mucus_fine - 0.5) * 0.32 + (mucus_low - 0.5) * 0.22
        myomere = 0.10 * np.sin(u * 135.0 + 1.8 * np.sin(v * 14.0)) * body_mask * (1.0 - head_smooth)
        scales_h = trunk_scale_mask * (scale_amp * 0.38 * scale_crown * cell_var + dermal_pores * 0.45) + myomere
    else:
        scales_h = scale_amp * trunk_scale_mask * (scale_crown * cell_var + 0.28 * scale_rim) + (
            (mucus_fine - 0.5) * 0.08 * trunk_scale_mask
        )

    # Curved lateral line canal along upper flank
    v_lat = lat_v0 + 0.08 * ((np.clip(u, 0.20, 0.78) - 0.50) ** 2) - 0.04 * (np.clip(u, 0.20, 0.78) - 0.50)
    u_lat_mask = _np_smoothstep(0.18, 0.26, u) * _np_smoothstep(u_arc_mid + 0.01, u_arc_mid - 0.04, u)
    lat_groove = -0.35 * max(0.25, scale_amp) * u_lat_mask * np.exp(-(((v - v_lat) / 0.0055) ** 2))

    # Radial lepidotrichia fin rays across dorsal, anal, and caudal fins (pectoral rays live in the dedicated corner patch!)
    du_fin = u - 0.48
    dv_fin = v - 0.50
    ang = np.arctan2(dv_fin, du_fin)
    ray_wave = 0.5 + 0.5 * np.sin(ang * 165.0)
    fins_h = fin_ray_amp * (fin_mask * ray_wave)

    # Head anatomical normal features
    cornea_dome_h = np.where(
        r_eye < 1.0,
        1.15 * (np.maximum(0.0, np.cos(np.minimum(r_eye, 1.0) * math.pi * 0.5)) ** 1.15),
        0.0,
    )
    cornea_socket_h = -0.30 * orbital_ring
    head_h = cornea_dome_h + cornea_socket_h + 0.45 * gill_plate - 0.75 * gill_slit + 0.42 * mouth_lips - 0.65 * mouth_cleft

    total_h = np.nan_to_num(scales_h + lat_groove + fins_h + head_h, nan=0.0, posinf=0.0, neginf=0.0)
    dh_du = (np.roll(total_h, -1, axis=1) - np.roll(total_h, 1, axis=1)) * 0.5
    dh_dv = (np.roll(total_h, -1, axis=0) - np.roll(total_h, 1, axis=0)) * 0.5

    # UV orientation match: +dh_du tilts X left, -dh_dv points Y up in glTF tangent frame
    n_strength = 2.85
    nx = -dh_du * n_strength
    ny = dh_dv * n_strength
    nz = np.ones_like(nx)
    n_len = np.sqrt(nx * nx + ny * ny + nz * nz)
    nx /= n_len
    ny /= n_len
    nz /= n_len
    normal_rgba = np.stack([nx * 0.5 + 0.5, ny * 0.5 + 0.5, nz * 0.5 + 0.5, np.ones_like(nx)], axis=-1)

    # 3. Packed ORM (R=AO, G=Roughness, B=Metallic) tuned for realistic wet fish skin (never plastic!)
    scale_ao_drop = (0.05 if is_mucus_species else 0.14) * trunk_scale_mask * scale_groove
    ao = np.clip(
        np.nan_to_num(
            1.0 - 0.36 * gill_slit - 0.34 * mouth_cleft - 0.24 * orbital_ring - scale_ao_drop,
            nan=1.0,
        ),
        0.42,
        1.0,
    )
    mucus_mottle = (mucus_low - 0.5) * 0.13 + (mucus_fine - 0.5) * 0.05
    if is_mucus_species:
        # Organic mottled wet mucus coat (0.38..0.54 body, 0.58..0.68 fins, 0.035 wet eye cornea)
        rough = (
            0.44
            + 0.16 * fin_mask
            + 0.24 * np.maximum(gill_slit, mouth_cleft)
            + 0.06 * orbital_ring
            + mucus_mottle
        )
        metallic = np.zeros_like(ao, dtype=np.float32)
    else:
        # Imbricated wet scales (0.40..0.56 body with slightly slicker crowns & rougher scale pockets, 0.58..0.68 fins)
        rough = (
            0.46
            + 0.16 * fin_mask
            + 0.22 * np.maximum(gill_slit, mouth_cleft)
            + 0.06 * orbital_ring
            - 0.06 * trunk_scale_mask * scale_crown
            + 0.08 * trunk_scale_mask * scale_groove
            + mucus_mottle * 0.85
        )
        # Keep dielectric/non-metallic so physical guanine iridescence handles shimmer without metal-plastic look
        flank_met = min(0.025, float(body.get("flank_metallic", 0.02)) * 0.25)
        metallic = np.clip(
            np.nan_to_num(
                flank_met * np.maximum(body_mask * (1.0 - cornea_mask), gill_plate * 0.6) * (1.0 - np.maximum(gill_slit, mouth_cleft)),
                nan=0.0,
            ),
            0.0,
            0.03,
        )
    rough = rough * (1.0 - cornea_mask) + 0.035 * cornea_mask
    rough = np.clip(np.nan_to_num(rough, nan=0.46), 0.03, 0.88)
    orm_rgba = np.stack([ao, rough, metallic, np.ones_like(ao)], axis=-1)
    # Paint translucent rayed hyaline pectoral fin into dedicated empty corner patch across all 3 maps
    _paint_translucent_pectoral_patch(base_out, normal_rgba, orm_rgba, species_id)
    for arr in (base_out, normal_rgba, orm_rgba):
        if np.isnan(arr).any():
            raise RuntimeError(f"Generated NaN pixels in {species_id} texture map")

    tex_dir.mkdir(parents=True, exist_ok=True)
    base_path = tex_dir / f"{species_id}-basecolor.png"
    norm_path = tex_dir / f"{species_id}-normal.png"
    orm_path = tex_dir / f"{species_id}-orm.png"

    _write_png_rgba(base_path, base_out)
    _write_png_rgb(norm_path, normal_rgba)
    _write_png_rgb(orm_path, orm_rgba)
    return base_path, norm_path, orm_path


def _png_chunk(tag: bytes, data: bytes) -> bytes:
    crc = zlib.crc32(tag)
    crc = zlib.crc32(data, crc) & 0xFFFFFFFF
    return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", crc)


def _write_png_rgba(filepath: Path, topdown_rgba: np.ndarray) -> None:
    """Write a compact 32-bit RGBA PNG using row Sub filtering and zlib level 9 (body alpha=255, fin patch translucent)."""
    h, w, _ = topdown_rgba.shape
    rgba = np.clip(np.round(topdown_rgba[:, :, :4] * 255.0), 0, 255).astype(np.uint8)
    sub = np.empty_like(rgba)
    sub[:, 0, :] = rgba[:, 0, :]
    sub[:, 1:, :] = (rgba[:, 1:, :].astype(np.int16) - rgba[:, :-1, :].astype(np.int16)) & 0xFF
    rows = np.concatenate([np.ones((h, 1), dtype=np.uint8), sub.reshape(h, w * 4)], axis=1)
    idat = zlib.compress(rows.tobytes(), level=9)
    ihdr = struct.pack(">2I5B", w, h, 8, 6, 0, 0, 0)
    png_bytes = b"\x89PNG\r\n\x1a\n" + _png_chunk(b"IHDR", ihdr) + _png_chunk(b"IDAT", idat) + _png_chunk(b"IEND", b"")
    filepath.write_bytes(png_bytes)


def _write_png_rgb(filepath: Path, topdown_rgba: np.ndarray) -> None:
    """Write a compact 24-bit RGB PNG using row Sub filtering and zlib level 9."""
    h, w, _ = topdown_rgba.shape
    rgb = np.clip(np.round(topdown_rgba[:, :, :3] * 255.0), 0, 255).astype(np.uint8)
    sub = np.empty_like(rgb)
    sub[:, 0, :] = rgb[:, 0, :]
    sub[:, 1:, :] = (rgb[:, 1:, :].astype(np.int16) - rgb[:, :-1, :].astype(np.int16)) & 0xFF
    rows = np.concatenate([np.ones((h, 1), dtype=np.uint8), sub.reshape(h, w * 3)], axis=1)
    idat = zlib.compress(rows.tobytes(), level=9)
    ihdr = struct.pack(">2I5B", w, h, 8, 2, 0, 0, 0)
    png_bytes = b"\x89PNG\r\n\x1a\n" + _png_chunk(b"IHDR", ihdr) + _png_chunk(b"IDAT", idat) + _png_chunk(b"IEND", b"")
    filepath.write_bytes(png_bytes)


def _wire_packed_material(
    mesh_obj: bpy.types.Object,
    base_path: Path,
    norm_path: Path,
    orm_path: Path,
    is_pectoral: list[bool] | None = None,
    species_id: str | None = None,
) -> None:
    """Wire Slot 0 opaque body material and (when pectoral faces exist) Slot 1 translucent rayed fin material sharing the same 3 packed images."""
    prefix = species_id or mesh_obj.name
    img_base = bpy.data.images.load(str(base_path), check_existing=False)
    img_base.colorspace_settings.name = "sRGB"
    img_norm = bpy.data.images.load(str(norm_path), check_existing=False)
    img_norm.colorspace_settings.name = "Non-Color"
    img_orm = bpy.data.images.load(str(orm_path), check_existing=False)
    img_orm.colorspace_settings.name = "Non-Color"

    if "glTF Material Output" not in bpy.data.node_groups:
        ng = bpy.data.node_groups.new("glTF Material Output", "ShaderNodeTree")
        ng.interface.new_socket(name="Occlusion", in_out="INPUT", socket_type="NodeSocketFloat")

    def _build_mat(mat_name: str, translucent_fin: bool) -> bpy.types.Material:
        mat = bpy.data.materials.new(mat_name)
        mat.use_nodes = True
        mat.use_backface_culling = False
        if hasattr(mat, "blend_method"):
            mat.blend_method = "BLEND" if translucent_fin else "OPAQUE"
        nt = mat.node_tree
        for n in list(nt.nodes):
            nt.nodes.remove(n)

        out = nt.nodes.new("ShaderNodeOutputMaterial")
        out.location = (450, 0)
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
        bsdf.location = (120, 0)
        bsdf.inputs["IOR"].default_value = 1.35
        if "Specular IOR Level" in bsdf.inputs:
            bsdf.inputs["Specular IOR Level"].default_value = 0.28 if translucent_fin else 0.36

        gltf_group = nt.nodes.new("ShaderNodeGroup")
        gltf_group.node_tree = bpy.data.node_groups["glTF Material Output"]
        gltf_group.location = (450, -240)

        tex_base = nt.nodes.new("ShaderNodeTexImage")
        tex_base.image = img_base
        tex_base.location = (-450, 260)

        tex_norm = nt.nodes.new("ShaderNodeTexImage")
        tex_norm.image = img_norm
        tex_norm.location = (-450, -30)
        norm_map = nt.nodes.new("ShaderNodeNormalMap")
        norm_map.inputs["Strength"].default_value = 0.72 if translucent_fin else 0.85
        norm_map.location = (-140, -50)

        tex_orm = nt.nodes.new("ShaderNodeTexImage")
        tex_orm.image = img_orm
        tex_orm.location = (-450, -320)
        sep = nt.nodes.new("ShaderNodeSeparateColor")
        sep.location = (-160, -300)

        nt.links.new(tex_base.outputs["Color"], bsdf.inputs["Base Color"])
        if translucent_fin:
            nt.links.new(tex_base.outputs["Alpha"], bsdf.inputs["Alpha"])
        nt.links.new(tex_norm.outputs["Color"], norm_map.inputs["Color"])
        nt.links.new(norm_map.outputs["Normal"], bsdf.inputs["Normal"])
        nt.links.new(tex_orm.outputs["Color"], sep.inputs["Color"])
        nt.links.new(sep.outputs["Green"], bsdf.inputs["Roughness"])
        nt.links.new(sep.outputs["Blue"], bsdf.inputs["Metallic"])
        nt.links.new(sep.outputs["Red"], gltf_group.inputs["Occlusion"])
        nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
        return mat

    body_mat = _build_mat(f"{prefix}_Mat", translucent_fin=False)
    mesh_obj.data.materials.clear()
    mesh_obj.data.materials.append(body_mat)

    has_pectoral_faces = False
    if is_pectoral is not None:
        for poly in mesh_obj.data.polygons:
            if sum(1 for vi in poly.vertices if is_pectoral[vi]) >= 2:
                has_pectoral_faces = True
                break

    if has_pectoral_faces and is_pectoral is not None:
        fin_mat = _build_mat(f"{prefix}_pectoral_fin_Mat", translucent_fin=True)
        mesh_obj.data.materials.append(fin_mat)
        for poly in mesh_obj.data.polygons:
            poly.material_index = 1 if sum(1 for vi in poly.vertices if is_pectoral[vi]) >= 2 else 0
    else:
        for poly in mesh_obj.data.polygons:
            poly.material_index = 0

    # Prune unlinked leftover images before pack_all
    used_imgs = {img_base, img_norm, img_orm}
    for im in list(bpy.data.images):
        if im not in used_imgs and im.name not in {"Render Result", "Viewer Node"}:
            bpy.data.images.remove(im, do_unlink=True)
    bpy.ops.file.pack_all()


def _render_studio_inspection(species_id: str, mesh_obj: bpy.types.Object) -> tuple[str, str]:
    """Render side profile and close-up head 3/4 Cycles verification images into scratch/."""
    SCRATCH_DIR.mkdir(parents=True, exist_ok=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 24
    scene.cycles.use_denoising = True
    scene.render.resolution_x = 640
    scene.render.resolution_y = 480
    scene.render.image_settings.file_format = "PNG"

    world = bpy.data.worlds.new("Fish_Studio_World")
    scene.world = world
    world.use_nodes = True
    bg = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs[0].default_value = (0.04, 0.08, 0.13, 1.0)
    bg.inputs[1].default_value = 0.85

    for name, pos, energy, size in [
        ("StudioKey", (1.8, -1.3, 1.1), 42.0, 1.4),
        ("StudioCatch", (1.6, -1.6, 0.55), 24.0, 0.45),
        ("StudioFill", (-1.5, -0.6, 0.4), 14.0, 2.0),
        ("StudioRim", (0.2, 1.7, 1.2), 30.0, 1.2),
    ]:
        ldata = bpy.data.lights.new(name, "AREA")
        ldata.energy = energy
        ldata.shape = "DISK"
        ldata.size = size
        lobj = bpy.data.objects.new(name, ldata)
        bpy.context.collection.objects.link(lobj)
        lobj.location = pos
        lobj.rotation_euler = (Vector((0.0, -0.25, 0.05)) - Vector(pos)).to_track_quat("-Z", "Y").to_euler()

    cam_data = bpy.data.cameras.new("StudioCam")
    cam_data.lens = 58.0
    cam = bpy.data.objects.new("StudioCam", cam_data)
    bpy.context.collection.objects.link(cam)
    scene.camera = cam

    # 1. Right flank full profile (frames full 2.0m fish nose-to-tail + dorsal/ventral fins)
    profile_path = SCRATCH_DIR / f"aq91-{species_id}-profile.png"
    cam_data.lens = 52.0
    cam.location = (3.45, 0.0, 0.02)
    cam.rotation_euler = (Vector((0.0, 0.0, 0.02)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    scene.render.filepath = str(profile_path)
    bpy.ops.render.render(write_still=True)

    # 2. Macro 3/4 head close-up focused on cornea, operculum & mouth relief
    head_path = SCRATCH_DIR / f"aq91-{species_id}-head-closeup.png"
    cam_data.lens = 64.0
    cam.location = (1.18, -0.78, 0.08)
    cam.rotation_euler = (Vector((0.04, -0.66, 0.02)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    scene.render.filepath = str(head_path)
    bpy.ops.render.render(write_still=True)

    return str(profile_path), str(head_path)


def sculpt_and_export_fish_species(spec: dict) -> dict:
    """Run the full import -> sculpt -> 768 PBR -> .blend -> .glb override -> Cycles inspection pipeline."""
    species_id = spec["id"]
    clear_scene()

    source_glb = SPLAT_FISH_DIR / f"{species_id}.glb"
    if not source_glb.exists():
        raise FileNotFoundError(f"Missing canonical fish asset: {source_glb}")
    bpy.ops.import_scene.gltf(filepath=str(source_glb))

    mesh_obj = next(
        (o for o in bpy.data.objects if o.type == "MESH" and "spine_0" in o.vertex_groups),
        None,
    )
    if mesh_obj is None:
        raise RuntimeError(f"Could not find rigged fish mesh in {source_glb}")
    armature_obj = mesh_obj.parent if mesh_obj.parent and mesh_obj.parent.type == "ARMATURE" else next(
        (o for o in bpy.data.objects if o.type == "ARMATURE"),
        None,
    )
    if armature_obj is None:
        raise RuntimeError(f"Could not find fish armature in {source_glb}")

    # Remove auxiliary bone custom-shape objects imported by glTF
    for obj in list(bpy.data.objects):
        if obj not in (mesh_obj, armature_obj):
            bpy.data.objects.remove(obj, do_unlink=True)

    # Remove any tiny disconnected floating fin-tip islands (e.g. firefish / flasher-wrasse filament specks)
    pruned_faces = _prune_disconnected_specks(mesh_obj)
    if pruned_faces > 0:
        print(f"PRUNED_SPECKS {species_id}: removed {pruned_faces} disconnected faces", flush=True)

    mesh = mesh_obj.data
    uv_layer = mesh.uv_layers.active
    n_verts = len(mesh.vertices)

    # Per-vertex average (u, v_top)
    u_sums = [0.0] * n_verts
    vt_sums = [0.0] * n_verts
    counts = [0] * n_verts
    for poly in mesh.polygons:
        for li in poly.loop_indices:
            vi = mesh.loops[li].vertex_index
            uv = uv_layer.data[li].uv
            u_sums[vi] += float(uv[0])
            vt_sums[vi] += 1.0 - float(uv[1])
            counts[vi] += 1
    v_uvs = [
        (u_sums[i] / counts[i], vt_sums[i] / counts[i]) if counts[i] else (0.5, 0.5)
        for i in range(n_verts)
    ]

    # Pectoral fin exclusion mask (weights on pectoral_L / pectoral_R > 0.25)
    pect_group_indices = {
        vg.index for vg in mesh_obj.vertex_groups if vg.name in ("pectoral_L", "pectoral_R")
    }
    is_pectoral = [False] * n_verts
    for vi, v in enumerate(mesh.vertices):
        w_pect = sum(g.weight for g in v.groups if g.group in pect_group_indices)
        if w_pect > 0.05:
            is_pectoral[vi] = True

    base_img = _find_base_color_image(mesh_obj)
    bw, bh = int(base_img.size[0]), int(base_img.size[1])
    raw_base_gl = np.array(base_img.pixels[:], dtype=np.float32).reshape(bh, bw, 4)
    raw_base_topdown = np.flipud(raw_base_gl)

    u_eye0 = float(spec["eye"]["u"])
    v_eye0 = float(spec["eye"]["v"])
    ru = float(spec["eye"]["ru"])
    rv = float(spec["eye"]["rv"])
    if spec["eye"].get("auto_snap_pupil", True):
        u_eye, v_eye = _auto_snap_pupil_uv(raw_base_topdown, u_eye0, v_eye0, ru, rv)
    else:
        u_eye, v_eye = u_eye0, v_eye0

    _sculpt_head_geometry(mesh, v_uvs, is_pectoral, u_eye, v_eye, spec)
    _tuck_pectoral_fins(mesh, is_pectoral, species_id)
    _smooth_ventral_pelvic_fin(mesh, v_uvs, is_pectoral, species_id)
    if species_id == "yellow-watchman-goby":
        _smooth_dorsal_transition_creases(mesh, v_uvs, is_pectoral, iterations=4)

    # Validate geometry integrity & budget
    mesh.calc_loop_triangles()
    tri_count = len(mesh.loop_triangles)
    if tri_count > 24000:
        raise RuntimeError(f"{species_id} triangle count {tri_count} exceeds 24,000 cap")
    for v in mesh.vertices:
        if any(not math.isfinite(c) for c in v.co):
            raise RuntimeError(f"Non-finite vertex coordinate on {species_id}")
    zero_area = sum(1 for t in mesh.loop_triangles if t.area <= 1e-10)
    if zero_area:
        raise RuntimeError(f"Found {zero_area} degenerate triangles on {species_id}")

    # Upsample BaseColor smoothly to tex_size (default 512x512)
    tex_res = int(spec["body"].get("tex_size", 512))
    # Re-dilate BaseColor directly from canonical public/fish/<species_id>.webp when available
    # so thin black/dark fin margins are preserved cleanly without mipmap white fringe or snout rays.
    webp_path = REPO_ROOT / "public" / "fish" / f"{species_id}.webp"
    if webp_path.exists():
        from fish_from_reference_common import (  # noqa: E402
            _chamfer_distance_transform,
            _dilate_interior_rgb,
            _largest_4connected_component,
            _upsample_bilinear_rgba,
            _upsample_bilinear_scalar,
            load_webp_topdown_rgba,
        )
        raw_webp = load_webp_topdown_rgba(f"public/fish/{species_id}.webp")
        fg_mask = _largest_4connected_component(raw_webp[:, :, 3] > 0.45)
        dist_in = _chamfer_distance_transform(~fg_mask, max_iters=48)
        dilated_rgba = _dilate_interior_rgb(
            raw_webp,
            dist_in,
            min_core_dist=1.0,
            defringe_dark=(species_id in LIGHT_FIN_DEFRINGE_SPECIES),
        )
        base_rgba_768 = _upsample_bilinear_rgba(dilated_rgba, tex_res)
        alpha_mask_res = _upsample_bilinear_scalar(fg_mask.astype(np.float32), tex_res)
        base_rgba_768[:, :, 3] = alpha_mask_res
    else:
        upscaled = base_img.copy()
        upscaled.scale(tex_res, tex_res)
        base_rgba_768 = np.flipud(np.array(upscaled.pixels[:], dtype=np.float32).reshape(tex_res, tex_res, 4))
        bpy.data.images.remove(upscaled, do_unlink=True)

    thick_192, pect_192 = _rasterize_flank_thickness_and_pectoral(mesh, v_uvs, is_pectoral, res=192)
    thickness_768 = _upsample_bilinear(thick_192, tex_res)
    pectoral_768 = _upsample_bilinear(pect_192, tex_res)

    # Remap pectoral fin loop UVs to dedicated empty corner patch (AFTER flank footprint rasterization!)
    remap_pectoral_uvs_to_corner(mesh, is_pectoral, species_id)

    tex_dir = BLEND_DIR / f"{species_id}-textures"
    base_path, norm_path, orm_path = _generate_768_pbr_maps(
        species_id, tex_dir, base_rgba_768, thickness_768, pectoral_768, u_eye, v_eye, spec
    )
    _wire_packed_material(mesh_obj, base_path, norm_path, orm_path, is_pectoral=is_pectoral, species_id=species_id)

    BLEND_DIR.mkdir(parents=True, exist_ok=True)
    OVERRIDES_DIR.mkdir(parents=True, exist_ok=True)
    blend_path = BLEND_DIR / f"{species_id}.blend"
    override_path = OVERRIDES_DIR / f"{species_id}.glb"

    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(blend_path), compress=False)

    for o in bpy.context.selected_objects:
        o.select_set(False)
    armature_obj.select_set(True)
    mesh_obj.select_set(True)
    bpy.context.view_layer.objects.active = armature_obj

    bpy.ops.export_scene.gltf(
        filepath=str(override_path),
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_skins=True,
        export_animations=True,
        export_materials="EXPORT",
        export_image_format="AUTO",
        export_vertex_color="NONE",
        export_attributes=False,
    )

    xs = [v.co.x for v in mesh.vertices]
    ys = [v.co.y for v in mesh.vertices]
    zs = [v.co.z for v in mesh.vertices]
    profile_png, head_png = _render_studio_inspection(species_id, mesh_obj)

    summary = {
        "id": species_id,
        "triangles": tri_count,
        "vertices": n_verts,
        "initial_eye_uv": [round(u_eye0, 4), round(v_eye0, 4)],
        "snapped_eye_uv": [round(u_eye, 4), round(v_eye, 4)],
        "bounds_blender": {
            "x": [round(min(xs), 4), round(max(xs), 4)],
            "y": [round(min(ys), 4), round(max(ys), 4)],
            "z": [round(min(zs), 4), round(max(zs), 4)],
        },
        "override_bytes": override_path.stat().st_size,
        "renders": [profile_png, head_png],
    }
    print(f"AQ91_FISH_SCULPTED {species_id} {json.dumps(summary)}", flush=True)
    return summary
