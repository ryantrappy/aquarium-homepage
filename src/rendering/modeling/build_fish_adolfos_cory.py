"""Original $0 Blender 5.2.3 LTS Procedural Builder: Adolfo's Corydoras (`adolfos-cory`).

Species: Hoplisoma adolfoi (Burgess, 1982; syn. Corydoras adolfoi), endemic to upper Rio Negro.
FishBase max: 5.7 cm SL (~6.5 cm TL). Project render target: 2.75 in.
Authored completely procedurally in Blender 5.2.3 LTS with:
- Domed triangular armored callichthyid torso, flat benthic belly, downward-arched snout
- 4 articulated oral sensory barbels flanking the ventral mouth
- Crisp tall triangular dorsal sail, adipose fin, deeply forked caudal fin, broad benthic pelvic/pectoral paddles
- Procedural 1024x683 sRGB albedo + 603x402 chevron-scute Normal + ORM maps:
  porcelain-cream armored body, vivid tangerine-orange nape patch, bold jet-black vertical eye mask,
  and jet-black dorsal-base-to-caudal-peduncle saddle band
- Canonical 11-bone rig (spine_0..5, pectoral_L/R, jaw, operculum_L/R) + looping benthic forage swim clip
- Canonical single-mesh GLB repack to src/rendering/assets/freshwater/adolfos-cory.glb, overrides/,
  packed uncompressed .blend, 600x400 WebP thumbnail, inspection JSON, and Cycles studio render.
"""
from __future__ import annotations

import hashlib
import json
import math
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

import bpy
import numpy as np
from mathutils import Quaternion, Vector

MODELING_DIR = str(Path(__file__).resolve().parent)
if MODELING_DIR not in sys.path:
    sys.path.insert(0, MODELING_DIR)

from fish_studio_profile_common import (
    BLEND_DIR,
    FPS,
    JOINT_NAMES,
    OVERRIDES_DIR,
    REPO_ROOT,
    SPINE_NAMES,
    SWIM_FRAMES,
    StudioFishSpec,
    _repack_canonical_glb,
    clamp,
    clear_scene,
    np_smoothstep,
    smoothstep,
    write_png,
)

SPECIES_ID = "adolfos-cory"
FRESHWATER_ASSETS_DIR = REPO_ROOT / "src/rendering/assets/freshwater"
PUBLIC_FRESHWATER_DIR = REPO_ROOT / "public/fish-freshwater"
SCRATCH_DIR = Path("/Users/ryantrapp/.gemini/antigravity/brain/79583674-1c7c-4745-bb40-da246c49696a/scratch/aq211-debug")

# Virtual studio canvas dimensions (1206x804) matching canonical UV layout
W, H = 1206, 804
X_TAIL, X_SNOUT = 98.0, 1104.0
CY = 438.0
EYE_X, EYE_Y = 954.0, 392.0


def build_procedural_textures():
    """Paint high-detail procedural Hoplisoma adolfoi albedo, chevron-scute normal, and ORM."""
    y, x = np.mgrid[:H, :W].astype(np.float32)

    # Porcelain-ivory/warm-cream armored callichthyid base with subtle silvery opalescence on flanks
    # Horizontal progress s = 0 at snout (1104), 1 at tail (98)
    s = np.clip((X_SNOUT - x) / (X_SNOUT - X_TAIL), 0.0, 1.0)
    # Soft vertical shading: slightly warmer champagne back, pure cream-white belly
    v_top = np_smoothstep(540.0, 290.0, y)
    base = np.zeros((H, W, 3), dtype=np.float32)
    base[:, :, 0] = 0.89 - 0.05 * v_top + 0.03 * np.sin(x * 0.025)
    base[:, :, 1] = 0.85 - 0.06 * v_top + 0.02 * np.cos(y * 0.03)
    base[:, :, 2] = 0.77 - 0.08 * v_top

    # Double row of overlapping chevron lateral armor plates (iconic Callichthyidae scutes!)
    mid_y = 434.0 + 10.0 * np.sin(s * math.pi)
    scute_phase = (x * 0.082 + np.abs(y - mid_y) * 0.045)
    scute_wave = 0.5 + 0.5 * np.sin(scute_phase * math.pi)
    scute_seam = np_smoothstep(0.84, 0.98, scute_wave)
    scute_mask = np_smoothstep(940.0, 860.0, x) * np_smoothstep(230.0, 310.0, x) * np_smoothstep(555.0, 495.0, y) * np_smoothstep(290.0, 345.0, y)
    base -= (0.045 * scute_seam * scute_mask)[:, :, None]
    # Subtle rose-gold iridescent shimmer across mid-flank scutes
    irid_band = np.exp(-((y - mid_y) / 48.0) ** 2) * scute_mask
    base[:, :, 0] = np.clip(base[:, :, 0] + 0.04 * irid_band, 0.0, 1.0)
    base[:, :, 1] = np.clip(base[:, :, 1] + 0.015 * irid_band, 0.0, 1.0)

    # 1. Vivid tangerine-orange nape patch (crown behind eye mask to dorsal origin: x=760..920, y=260..395)
    nape_dx = (x - 842.0) / 86.0
    nape_dy = (y - 318.0) / 76.0
    nape_d = np.hypot(nape_dx, nape_dy + 0.25 * np.maximum(0.0, nape_dx))
    nape_mask = np_smoothstep(1.12, 0.72, nape_d) * np_smoothstep(415.0, 360.0, y)
    tangerine = np.array([0.96, 0.44, 0.08], dtype=np.float32)
    base = base * (1.0 - nape_mask[:, :, None]) + tangerine[None, None, :] * nape_mask[:, :, None]

    # 2. Bold jet-black vertical eye mask sweeping from crown through eye to cheek
    # Angled slightly forward as it goes down
    mask_center_x = 954.0 + (y - EYE_Y) * 0.19
    eye_bar_w = 34.0 + 10.0 * np_smoothstep(320.0, 470.0, y)
    eye_bar = np_smoothstep(eye_bar_w + 10.0, eye_bar_w - 6.0, np.abs(x - mask_center_x)) * np_smoothstep(530.0, 488.0, y) * np_smoothstep(245.0, 295.0, y)
    jet = np.array([0.055, 0.050, 0.058], dtype=np.float32)
    base = base * (1.0 - eye_bar[:, :, None]) + jet[None, None, :] * eye_bar[:, :, None]

    # 3. Bold jet-black dorsal saddle running along the upper back from dorsal origin (x=775) to caudal peduncle (x=250)
    # Follows upper back contour cleanly with a tapered sweep
    saddle_y_center = np.interp(x, [220, 340, 480, 620, 740, 810], [398, 365, 322, 294, 290, 318])
    saddle_half_h = np.interp(x, [220, 320, 480, 640, 760, 810], [22, 34, 42, 46, 38, 12])
    saddle_mask = (
        np_smoothstep(saddle_half_h + 12.0, saddle_half_h - 6.0, np.abs(y - saddle_y_center))
        * np_smoothstep(210.0, 260.0, x)
        * np_smoothstep(815.0, 755.0, x)
    )
    base = base * (1.0 - saddle_mask[:, :, None]) + jet[None, None, :] * saddle_mask[:, :, None]

    # 4. Fin membranes (hyaline warm-pearl translucent dorsal/caudal/anal with subtle ray striations)
    # Dorsal fin region: y < 292, x in 530..790 -> dark leading dorsal spine + cream-hyaline soft rays
    dorsal_region = np_smoothstep(298.0, 272.0, y) * np_smoothstep(510.0, 560.0, x) * np_smoothstep(805.0, 750.0, x)
    ray_d = 0.5 + 0.5 * np.sin((x - 670.0) * 0.24 - (290.0 - y) * 0.08)
    dorsal_lead = np_smoothstep(742.0, 772.0, x + (290.0 - y) * 0.45)
    dorsal_col = np.array([0.84, 0.81, 0.74], dtype=np.float32)[None, None, :] * (0.90 + 0.10 * ray_d[:, :, None])
    dorsal_col = dorsal_col * (1.0 - 0.72 * dorsal_lead[:, :, None]) + jet[None, None, :] * (0.72 * dorsal_lead[:, :, None])
    base = base * (1.0 - dorsal_region[:, :, None]) + dorsal_col * dorsal_region[:, :, None]

    # Caudal fin (x < 280): translucent warm-cream with subtle fin-ray lines
    caudal_region = np_smoothstep(285.0, 250.0, x)
    c_ang = np.arctan2(y - 420.0, 290.0 - x)
    c_rays = 0.5 + 0.5 * np.sin(c_ang * 44.0)
    caudal_col = np.array([0.82, 0.79, 0.72], dtype=np.float32)[None, None, :] * (0.86 + 0.14 * c_rays[:, :, None])
    base = base * (1.0 - caudal_region[:, :, None]) + caudal_col * caudal_region[:, :, None]

    # 5. Crisp gold-ringed eye with glossy black pupil at (EYE_X, EYE_Y)
    ed = np.hypot(x - EYE_X, y - EYE_Y)
    iris_outer = np_smoothstep(30.0, 24.0, ed)
    pupil = np_smoothstep(16.5, 12.5, ed)
    gold_iris = np.array([0.82, 0.66, 0.34], dtype=np.float32) * (0.85 + 0.22 * np_smoothstep(410.0, 370.0, y))[:, :, None]
    base = base * (1.0 - iris_outer[:, :, None]) + gold_iris * iris_outer[:, :, None]
    base = base * (1.0 - pupil[:, :, None]) + np.array([0.02, 0.02, 0.025], dtype=np.float32)[None, None, :] * pupil[:, :, None]
    # Tiny bright specular eye catchlight hint baked softly into iris upper-right
    catch = np.exp(-((x - (EYE_X + 7.0)) ** 2 + (y - (EYE_Y - 7.0)) ** 2) / 14.0)
    base = np.clip(base + catch[:, :, None] * 0.32, 0.0, 1.0)

    # Pectoral fin patch in top-left UV island [10..150, 10..170]
    py, px = np.mgrid[:140, :160].astype(np.float32)
    pang = np.arctan2(py - 70.0, px - 150.0)
    prays = 0.5 + 0.5 * np.sin(pang * 28.0)
    pect_patch = np.array([0.88, 0.84, 0.76], dtype=np.float32)[None, None, :] * (0.86 + 0.16 * prays[:, :, None])
    base[10:150, 10:170] = np.clip(pect_patch, 0.0, 1.0)

    # Barbel warm cream-tan island in top-right [20..90, 980..1120]
    base[20:90, 980:1120] = np.array([0.78, 0.68, 0.54], dtype=np.float32)

    # Build Normal & ORM at 603x402
    xs2, ys2 = x[::2, ::2], y[::2, ::2]
    ed2 = np.hypot(xs2 - EYE_X, ys2 - EYE_Y)
    cornea = np_smoothstep(28.0, 17.0, ed2)
    eye_ring = np.exp(-((ed2 - 31.0) / 7.0) ** 2)

    s2 = np.clip((X_SNOUT - xs2) / (X_SNOUT - X_TAIL), 0.0, 1.0)
    mid_y2 = 434.0 + 10.0 * np.sin(s2 * math.pi)
    scute_h = np.sin((xs2 * 0.082 + np.abs(ys2 - mid_y2) * 0.045) * math.pi) * 0.35
    scute_m2 = np_smoothstep(940.0, 860.0, xs2) * np_smoothstep(230.0, 310.0, xs2) * np_smoothstep(555.0, 495.0, ys2) * np_smoothstep(290.0, 345.0, ys2)
    hfield = scute_h * scute_m2 * (1.0 - cornea)
    # Add fin ray height ripples in caudal & dorsal
    c_ang2 = np.arctan2(ys2 - 420.0, 290.0 - xs2)
    hfield += 0.25 * np.sin(c_ang2 * 44.0) * np_smoothstep(285.0, 250.0, xs2)
    hfield += 0.22 * np.sin((xs2 - 670.0) * 0.24 - (290.0 - ys2) * 0.08) * np_smoothstep(298.0, 272.0, ys2)

    dy, dx = np.gradient(hfield)
    normal = np.stack((-dx * 1.15, dy * 1.15, np.ones_like(dx)), axis=-1)
    normal /= np.linalg.norm(normal, axis=-1, keepdims=True)

    rough = 0.46 * (1.0 - cornea) + 0.07 * cornea + 0.08 * np_smoothstep(285.0, 250.0, xs2)
    ao = np.clip(1.0 - 0.12 * eye_ring - 0.06 * scute_m2 * (0.5 - 0.5 * scute_h), 0.72, 1.0)
    orm = np.stack((ao, np.clip(rough, 0.06, 0.92), np.zeros_like(rough)), axis=-1)
    return np.clip(base, 0.0, 1.0), normal, orm


def build_adolfos_cory() -> dict:
    clear_scene()
    cx = 0.5 * (X_TAIL + X_SNOUT)
    half_len = 0.5 * (X_SNOUT - X_TAIL)

    def station(xv: float) -> float:
        return (cx - xv) / half_len

    def elevation(yv: float) -> float:
        return (CY - yv) / half_len

    spine_y = [-0.52, -0.22, 0.08, 0.36, 0.62, 0.84]

    def spine_weights(y_bl: float) -> dict[str, float]:
        if y_bl <= spine_y[0]:
            return {"spine_0": 1.0}
        for i in range(len(spine_y) - 1):
            y0, y1 = spine_y[i], spine_y[i + 1]
            if y0 <= y_bl <= y1:
                t = (y_bl - y0) / (y1 - y0)
                s = t * t * (3.0 - 2.0 * t)
                return {f"spine_{i}": 1.0 - s, f"spine_{i + 1}": s}
        return {"spine_5": 1.0}

    # Armored corydoras sections (snout->tail): flat benthic belly, steep domed forehead!
    sections_snout = [
        (1104.0, 496.0, 526.0, 0.010),
        (1084.0, 464.0, 534.0, 0.044),
        (1054.0, 422.0, 540.0, 0.088),
        (1014.0, 382.0, 544.0, 0.132),
        (964.0,  346.0, 548.0, 0.172),
        (904.0,  312.0, 550.0, 0.204),
        (836.0,  286.0, 552.0, 0.222),
        (764.0,  274.0, 552.0, 0.226),
        (686.0,  282.0, 548.0, 0.214),
        (604.0,  302.0, 540.0, 0.192),
        (520.0,  328.0, 528.0, 0.160),
        (440.0,  354.0, 514.0, 0.124),
        (366.0,  374.0, 498.0, 0.086),
        (304.0,  384.0, 484.0, 0.052),
        (264.0,  386.0, 476.0, 0.022),
    ]
    sections = np.array(sections_snout, dtype=np.float64)[::-1]

    def flank_radius_at(xv: float, yv: float) -> float:
        crown, belly, width = [float(np.interp(xv, sections[:, 0], col)) for col in sections.T[1:]]
        t = clamp((yv - crown) / max(1.0, belly - crown), 0.0, 1.0)
        # Triangular armored cory cross-section: narrower dorsal ridge, wider flat benthic base!
        ang = math.acos(clamp(1.0 - 2.0 * t, -0.99, 0.99))
        tri_w = width * (math.sin(ang) ** 0.72) * (0.72 + 0.44 * smoothstep(0.25, 0.85, t))
        return tri_w * (1.0 - 0.15 * smoothstep(0.92, 1.0, t))

    rgb, normal, orm = build_procedural_textures()
    tex_dir = BLEND_DIR / f"{SPECIES_ID}-textures"
    tex_dir.mkdir(parents=True, exist_ok=True)
    bake = bpy.data.images.new(f"{SPECIES_ID}_Color", width=W, height=H, float_buffer=True)
    out_rgba = np.ones((H, W, 4), dtype=np.float32)
    out_rgba[:, :, :3] = rgb
    bake.pixels.foreach_set(out_rgba[::-1].ravel())
    bake.scale(1024, 683)
    px1024 = np.empty(1024 * 683 * 4, dtype=np.float32)
    bake.pixels.foreach_get(px1024)
    bpy.data.images.remove(bake)
    base_path = tex_dir / f"{SPECIES_ID}-basecolor.png"
    norm_path = tex_dir / f"{SPECIES_ID}-normal.png"
    orm_path = tex_dir / f"{SPECIES_ID}-orm.png"
    write_png(base_path, px1024.reshape(683, 1024, 4)[::-1, :, :3])
    write_png(norm_path, 0.5 * normal + 0.5)
    write_png(orm_path, orm)

    verts, tris, uvs, weights, mat_idx = [], [], [], [], []

    def point(xv: float, yv: float, lateral: float, skin=None, uv=None) -> int:
        u, v = uv if uv is not None else (xv, yv)
        verts.append((lateral, station(xv), elevation(yv)))
        uvs.append((clamp(u / W, 0.002, 0.998), clamp(1.0 - v / H, 0.002, 0.998)))
        weights.append(skin if skin is not None else spine_weights(station(xv)))
        return len(verts) - 1

    def join(a: list[int], b: list[int], material: int = 0) -> None:
        for p, q, r, s in zip(a, a[1:], b[1:], b):
            for tri in ((p, q, r), (p, r, s)):
                if len(set(tri)) == 3:
                    tris.append(tri)
                    mat_idx.append(material)

    # Longitudinal torso stations
    xs = [1104.0, 1090.0, 1072.0, 1050.0, 1024.0, 996.0, 976.0, 964.0, 954.0, 942.0, 926.0, 902.0,
          870.0, 836.0, 800.0, 764.0, 725.0, 686.0, 645.0, 604.0, 562.0, 520.0, 480.0, 440.0,
          402.0, 366.0, 334.0, 304.0, 282.0, 264.0]
    steps = 30
    midline: dict[tuple[float, bool], int] = {}
    for side, suffix in ((1, "L"), (-1, "R")):
        prev = None
        for xv in xs:
            crown, belly, width = [float(np.interp(xv, sections[:, 0], col)) for col in sections.T[1:]]
            row = []
            for i in range(steps + 1):
                if (i == 0 or i == steps) and side == -1:
                    row.append(midline[xv, i == steps])
                    continue
                f = i / steps
                ang = math.pi * f
                yv = crown + (belly - crown) * (0.5 - 0.5 * math.cos(ang))
                r = flank_radius_at(xv, yv)
                eye = math.hypot((xv - EYE_X) / 28.0, (yv - EYE_Y) / 28.0)
                r += 0.017 * math.exp(-2.4 * eye ** 2) + 0.003 * math.exp(-((eye - 0.96) / 0.25) ** 2)
                skin = spine_weights(station(xv))
                if xv > 1030.0 and f > 0.72:
                    jw = smoothstep(1030.0, 1082.0, xv) * smoothstep(0.72, 0.92, f)
                    skin = {"spine_0": 1.0 - jw, "jaw": jw}
                if 845.0 < xv < 928.0 and 350.0 < yv < 525.0:
                    gw = smoothstep(845.0, 872.0, xv) * smoothstep(928.0, 895.0, xv) * smoothstep(350.0, 395.0, yv) * smoothstep(525.0, 485.0, yv)
                    r += 0.008 * gw
                    if gw > 0.02:
                        skin = {"spine_0": 1.0 - gw, f"operculum_{suffix}": gw}
                idx = point(xv, yv, side * r, skin, (xv, yv))
                if i == 0 or i == steps:
                    midline[xv, i == steps] = idx
                row.append(idx)
            if prev:
                join(prev, row)
            else:
                nose_row = row
            prev = row
        if side == 1:
            far_nose, far_tail = nose_row, prev
        else:
            join(far_nose, nose_row)
            join(far_tail, prev)

    # 4 Articulated oral barbels (2 pairs sweeping down-forward from ventral snout)
    for side in (1, -1):
        for b_idx, (bx0, by0, br0, dx_tip, dy_tip, dr_tip, thick) in enumerate((
            (1086.0, 526.0, 0.024, 34.0, 32.0, 0.044, 0.011),
            (1070.0, 534.0, 0.036, 12.0, 42.0, 0.062, 0.009),
        )):
            rings = []
            for k in range(7):
                t = k / 6.0
                px = bx0 + dx_tip * t
                py = by0 + dy_tip * (t ** 1.15)
                pr = br0 + dr_tip * t
                rad = thick * (1.0 - 0.72 * t)
                ring = []
                for s_i in range(6):
                    a = 2.0 * math.pi * s_i / 6.0
                    skin = {"spine_0": 0.45, "jaw": 0.55}
                    ring.append(point(px + math.cos(a) * rad * 180.0, py + math.sin(a) * rad * 180.0, side * (pr + math.cos(a) * rad), skin, (1040.0, 52.0)))
                ring.append(ring[0])
                if rings:
                    join(rings[-1], ring)
                rings.append(ring)

    def emit_fin(root, edge, thickness, base_fn, paired=False, paddle=False, ripple_amp=0.0016):
        for side, suffix in (((1, "L"), (-1, "R")) if paired else ((1, "L"),)):
            mat_i = 1 if paddle else 0
            surfaces = []
            for face in (1, -1):
                grid = []
                for i in range(7):
                    f = i / 6.0
                    row = []
                    for j, ((x0, y0), (x1, y1)) in enumerate(zip(root, edge)):
                        xv = x0 + f * (x1 - x0)
                        yv = y0 + f * (y1 - y0)
                        rip = ripple_amp * math.sin(j * 2.8) * math.sin(math.pi * f)
                        lat = base_fn(f, j) + face * thickness * (1.0 - 0.84 * f) + rip
                        uv = (xv, yv)
                        skin = None
                        if paddle:
                            uv = (10.0 + (xv - 680.0) * 0.85, 10.0 + (yv - 445.0) * 0.85)
                            bend = smoothstep(0.0, 0.55, f)
                            skin = {k: (1.0 - bend) * w for k, w in spine_weights(station(x0)).items()}
                            skin[f"pectoral_{suffix}"] = bend
                        row.append(point(xv, yv, side * lat, skin, uv))
                    if grid:
                        join(grid[-1], row, mat_i)
                    grid.append(row)
                surfaces.append(grid)
            for a, b in (surfaces, [list(zip(*g)) for g in surfaces]):
                for i in (0, -1):
                    join(a[i], b[i], mat_i)

    # Smooth rounded triangular dorsal sail
    dorsal_edge = [
        (784, 276), (766, 236), (744, 194), (718, 156), (690, 134),
        (664, 132), (638, 152), (616, 186), (596, 228), (582, 268), (574, 298),
    ]
    dorsal_root = [(780 - 18.6 * i, float(np.interp(780 - 18.6 * i, sections[:, 0], sections[:, 1])) + 14.0) for i in range(len(dorsal_edge))]
    emit_fin(dorsal_root, dorsal_edge, 0.0068, lambda f, j: 0.0)

    # Adipose fin
    adip_edge = [(436, 356), (416, 336), (394, 328), (370, 336), (354, 356), (344, 376)]
    adip_root = [(438 - 18.0 * i, float(np.interp(438 - 18.0 * i, sections[:, 0], sections[:, 1])) + 10.0) for i in range(len(adip_edge))]
    emit_fin(adip_root, adip_edge, 0.0052, lambda f, j: 0.0, ripple_amp=0.0005)

    # Rounded anal fin
    anal_edge = [
        (488, 524), (470, 560), (448, 590), (424, 604), (400, 600),
        (382, 578), (372, 544), (366, 504),
    ]
    anal_root = [(484 - 16.5 * i, float(np.interp(484 - 16.5 * i, sections[:, 0], sections[:, 2])) - 12.0) for i in range(len(anal_edge))]
    emit_fin(anal_root, anal_edge, 0.0056, lambda f, j: 0.0)

    # Smooth forked caudal fin
    caudal_edge = [
        (274, 386), (236, 350), (192, 314), (144, 282), (108, 268), (112, 300),
        (134, 344), (158, 386), (178, 424), (160, 464), (138, 508), (116, 554),
        (110, 584), (148, 570), (196, 540), (238, 508), (274, 476),
    ]
    caudal_root = [(270.0, 390.0 + 82.0 * i / (len(caudal_edge) - 1)) for i in range(len(caudal_edge))]
    emit_fin(caudal_root, caudal_edge, 0.0054, lambda f, j: 0.0)

    # Rounded benthic pelvic fins (paired)
    pelv_edge = [
        (694, 548), (678, 578), (654, 602), (626, 616), (598, 616),
        (576, 602), (568, 578), (578, 548),
    ]
    pelv_root = [(692 - 15.5 * i, 544.0) for i in range(len(pelv_edge))]
    emit_fin(pelv_root, pelv_edge, 0.0044, lambda f, j: 0.042 + 0.088 * f, paired=True)

    # Rounded flaring benthic pectoral paddles (paired, Material Slot 1)
    pect_edge = [
        (856, 488), (826, 476), (788, 474), (748, 484), (714, 502),
        (696, 524), (702, 548), (732, 564), (772, 568), (816, 560), (852, 544),
    ]
    pect_root = [(858.0 - 0.6 * i, 492.0 + 5.2 * i) for i in range(len(pect_edge))]
    pect_r0 = [flank_radius_at(rx, ry) - 0.004 for (rx, ry) in pect_root]
    emit_fin(pect_root, pect_edge, 0.0034, lambda f, j: pect_r0[j] + 0.015 * math.sqrt(max(0.0, f)) + 0.140 * (f ** 1.05), paired=True, paddle=True)

    # Mesh + materials + armature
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

    img_b = bpy.data.images.load(str(base_path), check_existing=False)
    img_n = bpy.data.images.load(str(norm_path), check_existing=False)
    img_o = bpy.data.images.load(str(orm_path), check_existing=False)
    img_b.colorspace_settings.name = "sRGB"
    img_n.colorspace_settings.name = "Non-Color"
    img_o.colorspace_settings.name = "Non-Color"
    for img in (img_b, img_n, img_o):
        img.pack()

    def make_mat(name: str, blend: bool):
        mat = bpy.data.materials.new(name=name)
        mat.use_nodes = True
        mat.use_backface_culling = False
        nt = mat.node_tree
        bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
        tb, tn, to = (nt.nodes.new("ShaderNodeTexImage") for _ in range(3))
        tb.image, tn.image, to.image = img_b, img_n, img_o
        nm = nt.nodes.new("ShaderNodeNormalMap")
        nm.inputs["Strength"].default_value = 0.72
        sep = nt.nodes.new("ShaderNodeSeparateColor")
        nt.links.new(tb.outputs["Color"], bsdf.inputs["Base Color"])
        bsdf.inputs["Alpha"].default_value = 0.58 if blend else 1.0
        if blend and hasattr(mat, "blend_method"):
            mat.blend_method = "BLEND"
        nt.links.new(tn.outputs["Color"], nm.inputs["Color"])
        nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
        nt.links.new(to.outputs["Color"], sep.inputs["Color"])
        nt.links.new(sep.outputs["Green"], bsdf.inputs["Roughness"])
        nt.links.new(sep.outputs["Blue"], bsdf.inputs["Metallic"])
        return mat

    mesh.materials.append(make_mat(f"{SPECIES_ID}_Mat", False))
    mesh.materials.append(make_mat(f"{SPECIES_ID}_pectoral_fin_Mat", True))

    arm_data = bpy.data.armatures.new(f"{SPECIES_ID}_Armature")
    arm_obj = bpy.data.objects.new(f"{SPECIES_ID}_Root", arm_data)
    bpy.context.scene.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")
    tails = spine_y[1:] + [1.02]
    ebs = {}
    for i, name in enumerate(SPINE_NAMES):
        eb = arm_data.edit_bones.new(name)
        eb.head = (0.0, spine_y[i], 0.0)
        eb.tail = (0.0, tails[i], 0.0)
        if i > 0:
            eb.parent = ebs[SPINE_NAMES[i - 1]]
        ebs[name] = eb
    prx = flank_radius_at(856.0, 518.0)
    pry, prz = station(856.0), elevation(518.0)
    for name, side in (("pectoral_L", 1.0), ("pectoral_R", -1.0)):
        eb = arm_data.edit_bones.new(name)
        eb.head = (side * prx, pry, prz)
        eb.tail = (side * (prx + 0.12), pry + 0.22, prz - 0.03)
        eb.align_roll(Vector((0, 0, 1)))
        eb.parent = ebs["spine_1"]
        ebs[name] = eb
    eb_j = arm_data.edit_bones.new("jaw")
    eb_j.head = (0.0, station(1045.0), elevation(534.0))
    eb_j.tail = (0.0, -0.98, elevation(538.0))
    eb_j.align_roll(Vector((0, 0, 1)))
    eb_j.parent = ebs["spine_0"]
    ebs["jaw"] = eb_j
    ox, oy, oz = flank_radius_at(886.0, 440.0) * 0.9, station(886.0), elevation(440.0)
    for name, side in (("operculum_L", 1.0), ("operculum_R", -1.0)):
        eb = arm_data.edit_bones.new(name)
        eb.head = (side * ox, oy, oz)
        eb.tail = (side * (ox + 0.01), oy + 0.14, oz)
        eb.align_roll(Vector((0, 0, 1)))
        eb.parent = ebs["spine_0"]
        ebs[name] = eb
    bpy.ops.object.mode_set(mode="OBJECT")

    mesh_obj.parent = arm_obj
    mod = mesh_obj.modifiers.new(name="Armature", type="ARMATURE")
    mod.object = arm_obj
    vgs = {n: mesh_obj.vertex_groups.new(name=n) for n in JOINT_NAMES}
    for vi, wd in enumerate(weights):
        tot = sum(wd.values()) or 1.0
        for bn, w in wd.items():
            if w > 1e-5:
                vgs[bn].add([vi], w / tot, "REPLACE")

    def world_axis_quat(bn: str, axis: Vector, ang: float) -> Quaternion:
        rq = arm_obj.data.bones[bn].matrix_local.to_quaternion()
        return Quaternion((rq.inverted() @ axis.normalized()).normalized(), ang)

    arm_obj.animation_data_create()
    bpy.context.scene.render.fps = FPS
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="POSE")
    for pb in arm_obj.pose.bones:
        pb.rotation_mode = "QUATERNION"
    act = bpy.data.actions.new(name="adolfos_cory_forage_swim")
    act.use_fake_user = True
    arm_obj.animation_data.action = act

    amps = [-0.6, 0.8, 2.6, 7.0, 14.2, 22.0]
    lags = [1.4, 0.4, 1.0, 1.65, 2.3, 3.0]
    for frame in range(SWIM_FRAMES + 1):
        ph = 2.0 * math.pi * (frame / SWIM_FRAMES)
        cum = [math.radians(a) * math.sin(2.0 * ph - l) for a, l in zip(amps, lags)]
        rels = [cum[0]] + [cum[i] - cum[i - 1] for i in range(1, 6)]
        for i, bn in enumerate(SPINE_NAMES):
            pb = arm_obj.pose.bones[bn]
            pb.rotation_quaternion = world_axis_quat(bn, Vector((0, 0, 1)), rels[i])
            pb.keyframe_insert(data_path="rotation_quaternion", frame=frame)
        for bn, side in (("pectoral_L", 1.0), ("pectoral_R", -1.0)):
            sweep = math.radians(12.0 + 18.0 * (0.5 - 0.5 * math.cos(2.0 * ph)))
            feather = math.radians(10.0 * math.sin(2.0 * ph))
            pb = arm_obj.pose.bones[bn]
            pb.rotation_quaternion = world_axis_quat(bn, Vector((0, 0, 1)), -side * sweep) @ world_axis_quat(bn, Vector((0, 1, 0)), side * feather)
            pb.keyframe_insert(data_path="rotation_quaternion", frame=frame)
        pb_j = arm_obj.pose.bones["jaw"]
        pb_j.rotation_quaternion = world_axis_quat("jaw", Vector((1, 0, 0)), math.radians(3.0) * (0.5 - 0.5 * math.cos(2.0 * ph)))
        pb_j.keyframe_insert(data_path="rotation_quaternion", frame=frame)
        op_r = math.radians(2.8) * (0.5 - 0.5 * math.cos(2.0 * ph - math.pi * 0.5))
        for bn, side in (("operculum_L", 1.0), ("operculum_R", -1.0)):
            pb = arm_obj.pose.bones[bn]
            pb.rotation_quaternion = world_axis_quat(bn, Vector((0, 0, 1)), -side * op_r)
            pb.keyframe_insert(data_path="rotation_quaternion", frame=frame)
    bpy.ops.object.mode_set(mode="OBJECT")
    bpy.context.scene.frame_start = 0
    bpy.context.scene.frame_end = SWIM_FRAMES
    bpy.context.scene.frame_set(0)

    dummy_spec = StudioFishSpec(
        species_id=SPECIES_ID,
        display_name="Adolfo's Corydoras",
        scientific_name="Hoplisoma adolfoi",
        builder_file=Path(__file__),
        profile_path=base_path,
        profile_source_url="https://github.com/ryantrappy/aquarium-homepage/blob/main/src/rendering/modeling/build_fish_adolfos_cory.py",
        scratch_dir=SCRATCH_DIR,
        swim_clip_name="adolfos_cory_forage_swim",
        attribution="Original $0 procedural sculpted, rigged, and animated Adolfo's catfish (Hoplisoma adolfoi) authored in Blender 5.2.3 LTS for AQ-211.",
        x_tail=X_TAIL,
        x_snout=X_SNOUT,
        y_min_ref=126.0,
        y_max_ref=622.0,
        cy=CY,
        eye_x=EYE_X,
        eye_y=EYE_Y,
        pect_alpha=0.58,
        normal_strength=0.72,
    )

    with tempfile.TemporaryDirectory() as tmp:
        tmp_glb = Path(tmp) / "swim.glb"
        for o in bpy.context.selected_objects:
            o.select_set(False)
        arm_obj.select_set(True)
        mesh_obj.select_set(True)
        bpy.context.view_layer.objects.active = arm_obj
        bpy.ops.export_scene.gltf(
            filepath=str(tmp_glb),
            export_format="GLB",
            use_selection=True,
            export_yup=True,
            export_skins=True,
            export_animations=True,
            export_animation_mode="ACTIVE_ACTIONS",
            export_materials="EXPORT",
            export_image_format="AUTO",
        )
        recipe = f"blender --background --python {Path(__file__).relative_to(REPO_ROOT)}"
        glb_meta = _repack_canonical_glb(
            dummy_spec,
            tmp_glb,
            [FRESHWATER_ASSETS_DIR / f"{SPECIES_ID}.glb", OVERRIDES_DIR / f"{SPECIES_ID}.glb"],
            base_path,
            norm_path,
            orm_path,
            recipe,
        )

    # Render Cycles studio profile + 600x400 WebP thumbnail
    SCRATCH_DIR.mkdir(parents=True, exist_ok=True)
    PUBLIC_FRESHWATER_DIR.mkdir(parents=True, exist_ok=True)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = 8
    sc.cycles.use_denoising = True
    sc.render.threads_mode = "FIXED"
    sc.render.threads = 4
    wd = bpy.data.worlds.new(f"{SPECIES_ID}_World")
    sc.world = wd
    wd.use_nodes = True
    bg = next(n for n in wd.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs[0].default_value = (0.09, 0.05, 0.02, 1.0)
    bg.inputs[1].default_value = 0.85
    for name, off, en, sz, col in (
        ("Key", (-2.6, -1.2, 2.0), 46.0, 2.6, (1.0, 0.96, 0.88)),
        ("Fill", (-2.5, 1.3, -0.5), 24.0, 2.8, (0.95, 0.86, 0.72)),
        ("Rim", (0.8, 2.0, 1.8), 22.0, 2.2, (1.0, 0.90, 0.76)),
    ):
        ld = bpy.data.lights.new(name, "AREA")
        ld.energy, ld.size, ld.color = en, sz, col
        lo = bpy.data.objects.new(name, ld)
        sc.collection.objects.link(lo)
        lo.location = Vector(off)
        lo.rotation_euler = (-lo.location).to_track_quat("-Z", "Y").to_euler()
    cd = bpy.data.cameras.new("Cam")
    cd.lens = 52.0
    cam = bpy.data.objects.new("Cam", cd)
    sc.collection.objects.link(cam)
    sc.camera = cam
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"
    cam.location = Vector((-3.5, -0.35, 0.32))
    cam.rotation_euler = (Vector((0, 0, 0)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    sc.render.resolution_x, sc.render.resolution_y = 900, 600
    sc.render.film_transparent = False
    prof_png = SCRATCH_DIR / f"{SPECIES_ID}-profile.png"
    sc.render.filepath = str(prof_png)
    bpy.ops.render.render(write_still=True)

    thumb_png = SCRATCH_DIR / f"{SPECIES_ID}-thumbnail.png"
    arm_obj.data.pose_position = "REST"
    cam.location = Vector((-3.6, 0, 0))
    cam.rotation_euler = Vector((1, 0, 0)).to_track_quat("-Z", "Y").to_euler()
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = 2.45
    sc.render.resolution_x, sc.render.resolution_y = W, H
    sc.render.film_transparent = True
    sc.render.filepath = str(thumb_png)
    bpy.ops.render.render(write_still=True)
    arm_obj.data.pose_position = "POSE"

    webp_path = PUBLIC_FRESHWATER_DIR / f"{SPECIES_ID}.webp"
    cwebp = shutil.which("cwebp") or "/opt/homebrew/bin/cwebp"
    subprocess.run([cwebp, "-resize", "600", "400", "-q", "90", "-alpha_q", "100", "-m", "6", "-metadata", "none", str(thumb_png), "-o", str(webp_path)], check=True)
    for o in list(bpy.data.objects):
        if o.type in ("CAMERA", "LIGHT"):
            bpy.data.objects.remove(o, do_unlink=True)

    for img in bpy.data.images:
        if img.packed_file:
            try:
                img.filepath = "//" + str(Path(img.filepath).relative_to(BLEND_DIR))
            except ValueError:
                pass
    BLEND_DIR.mkdir(parents=True, exist_ok=True)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND_DIR / f"{SPECIES_ID}.blend"), compress=False)

    insp = {
        "extras": {"reefAsset": glb_meta["reefAsset"]},
        "rootTransform": {"translation": [0, 0, 0], "rotation": [0, 0, 0, 1], "scale": [1, 1, 1]},
        "boundsM": {"min": [round(x, 6) for x in glb_meta["boundsMin"]], "max": [round(x, 6) for x in glb_meta["boundsMax"]]},
        "primitives": [{"id": f"{SPECIES_ID.replace('-', '_')}_body", "role": "fish", "vertexCount": glb_meta["vertices"]}],
    }
    OVERRIDES_DIR.mkdir(parents=True, exist_ok=True)
    (OVERRIDES_DIR / f"fish-{SPECIES_ID}-inspection.json").write_text(json.dumps(insp, indent=2) + "\n", encoding="utf-8")
    print(f"PROCEDURAL_FISH_BUILT:{SPECIES_ID} " + json.dumps({"glb": glb_meta, "webp": str(webp_path)}, indent=2), flush=True)
    return glb_meta


if __name__ == "__main__":
    build_adolfos_cory()
