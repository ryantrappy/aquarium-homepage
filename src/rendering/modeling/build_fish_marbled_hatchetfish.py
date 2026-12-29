"""Original $0 Blender 5.2.3 LTS Builder: Marbled Hatchetfish (`marbled-hatchetfish`).

Species: Carnegiella strigata (Marbled hatchetfish), Rio Negro blackwater surface canopy specialist.
FishBase max: 3.5 cm SL (~4.2 cm TL). Project render target: 2.0 in.
"""
from __future__ import annotations

import math
import sys
from pathlib import Path

import numpy as np

MODELING_DIR = str(Path(__file__).resolve().parent)
if MODELING_DIR not in sys.path:
    sys.path.insert(0, MODELING_DIR)

from fish_studio_profile_common import (
    FinFanSpec,
    REPO_ROOT,
    StudioFishSpec,
    build_studio_fish,
    np_smoothstep,
    sample_band_bounds,
    sample_contour_bot,
    sample_contour_top,
)

SCRATCH_DIR = Path("/Users/ryantrapp/.gemini/antigravity/brain/79583674-1c7c-4745-bb40-da246c49696a/scratch/aq216-debug")
FRESHWATER_ASSETS_DIR = REPO_ROOT / "src/rendering/assets/freshwater"
PUBLIC_FRESHWATER_DIR = REPO_ROOT / "public/fish-freshwater"


def reconstruct_flank_and_pectoral(rgb: np.ndarray, alpha: np.ndarray, x: np.ndarray, y: np.ndarray):
    # Hatchetfish wing-like pectoral box: y in [210, 420] (210px), x in [625, 895] (270px)
    pect_patch = rgb[210:420, 625:895].copy()
    py, px = np.mgrid[:210, :270]
    ang = np.arctan2(py - 156.0, px - 255.0)
    rays = 0.5 + 0.5 * np.sin(ang * 36.0)
    hyaline = np.array([0.84, 0.80, 0.72], dtype=np.float32)
    pect_patch = np.clip(
        0.58 * pect_patch + 0.42 * hyaline[None, None, :] * (0.84 + 0.22 * rays[:, :, None]),
        0.0,
        1.0,
    )
    # Restore crisp gold-silver lateral line & marbled flank beneath the wing pectoral footprint
    dx_p = x - 882.0
    dy_p = y - 368.0
    along = -0.84 * dx_p - 0.54 * dy_p
    perp = 0.54 * dx_p - 0.84 * dy_p
    half_w = np.interp(along, [-8, 0, 70, 175, 245, 285], [0, 34, 46, 40, 26, 0])
    pect_mask = (
        np_smoothstep(-4.0, 14.0, half_w - np.abs(perp))
        * np_smoothstep(-6.0, 10.0, along)
        * np_smoothstep(285.0, 245.0, along)
    )
    repaired = rgb.copy()
    mean_rgb = repaired.mean(axis=-1, keepdims=True)
    vivid = np.clip(mean_rgb + (repaired - mean_rgb) * 1.15, 0.0, 1.0)
    repaired = repaired + (vivid - repaired) * (0.35 * pect_mask[:, :, None])
    return repaired, pect_patch


def tune_pbr(rgb, normal, orm, xs2, ys2, eye_cornea, median_fin_mask):
    # Metallic silver-gold lateral stripe & silvery-cream keel shimmer catch canopy light;
    # dark sepia marbling stays velvety matte.
    rgb2 = rgb.reshape(rgb.shape[0] // 2, 2, rgb.shape[1] // 2, 2, 3).mean(axis=(1, 3))
    luma2 = rgb2 @ np.array([0.30, 0.56, 0.14], dtype=np.float32)
    bright_silver = np_smoothstep(0.45, 0.82, luma2)
    orm[:, :, 1] = np.clip(orm[:, :, 1] - 0.22 * bright_silver * (1.0 - eye_cornea), 0.12, 0.88)
    return rgb, normal, orm


def build_fins(alpha: np.ndarray, sections: np.ndarray, flank_radius_at):
    def median_root(edge, end_x: float, col: int, inset: float):
        root = []
        for i, (xv, _) in enumerate(edge):
            px = xv + (end_x - xv) * (i / max(1, len(edge) - 1)) ** 2.0
            root.append((px, float(np.interp(px, sections[:, 0], sections[:, col])) + inset))
        return root

    # 1. Small posteriorly set dorsal fin (x = 514..364, peaking at 433, 179)
    dorsal = sample_contour_top(alpha, list(range(512, 366, -14)) + [364], inset=2.5, y_max=298)
    dorsal += [(380.0, 246.0), (402.0, 286.0)]

    # 2. Long sweeping translucent anal fin (x = 594..332)
    anal = sample_contour_bot(alpha, list(range(592, 336, -16)) + [334], inset=2.5, y_min=400)
    anal += [(352.0, 444.0), (386.0, 412.0)]

    # 3. Crisp forked caudal fin (x = 306..94)
    caudal_top = []
    for xv in [304, 272, 240, 208, 176, 144, 114, 96]:
        b = sample_band_bounds(alpha, xv, 228, 506)
        if b:
            caudal_top.append((float(xv), b[0] + 2.5))
    caudal_fork = [
        (95.0, 254.0), (122.0, 294.0), (154.0, 332.0), (182.0, 368.0),
        (158.0, 408.0), (128.0, 452.0), (102.0, 488.0),
    ]
    caudal_bot = []
    for xv in [106, 134, 166, 198, 230, 264, 304]:
        b = sample_band_bounds(alpha, xv, 228, 506)
        if b:
            caudal_bot.append((float(xv), b[1] - 2.5))
    caudal = caudal_top + caudal_fork + caudal_bot

    # 4. Wing-like translucent pectoral fins positioned high on the flanks, sweeping up & back
    paddle = [
        (884.0, 344.0), (824.0, 294.0), (750.0, 248.0), (674.0, 218.0),
        (638.0, 224.0), (682.0, 274.0), (748.0, 326.0), (818.0, 374.0), (880.0, 392.0),
    ]
    pect_root = [(886.0 - 0.6 * i, 348.0 + 5.2 * i) for i in range(len(paddle))]
    pect_root_r = [flank_radius_at(rx, ry) - 0.002 for (rx, ry) in pect_root]

    return [
        FinFanSpec(
            root=median_root(dorsal, 412.0, 1, 12.0),
            edge=dorsal,
            thickness=0.0046,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0014,
            ripple_freq=2.8,
        ),
        FinFanSpec(
            root=median_root(anal, 376.0, 2, -12.0),
            edge=anal,
            thickness=0.0046,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0016,
            ripple_freq=2.8,
        ),
        FinFanSpec(
            root=[(300.0, 318.0 + 78.0 * i / max(1, len(caudal) - 1)) for i in range(len(caudal))],
            edge=caudal,
            thickness=0.0042,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0016,
            ripple_freq=math.pi,
        ),
        FinFanSpec(
            root=pect_root,
            edge=paddle,
            thickness=0.0026,
            base_fn=lambda f, j: pect_root_r[j] + 0.014 * math.sqrt(max(0.0, f)) + (0.115 - 0.022 * ((j - 4.0) / 5.0) ** 2) * (f ** 1.04),
            paired=True,
            paddle=True,
            ripple_amp=0.0014,
        ),
    ]


SPEC = StudioFishSpec(
    species_id="marbled-hatchetfish",
    display_name="Marbled Hatchetfish",
    scientific_name="Carnegiella strigata",
    builder_file=Path(__file__),
    profile_path=REPO_ROOT / "docs/asset-evidence/aq216/originals/marbled-hatchetfish.png",
    profile_source_url="https://github.com/ryantrappy/aquarium-homepage/blob/main/docs/asset-evidence/aq216/originals/marbled-hatchetfish.png",
    scratch_dir=SCRATCH_DIR,
    swim_clip_name="marbled_hatchetfish_surface_glide",
    attribution="Original $0 sculpted, rigged, and animated Marbled hatchetfish (Carnegiella strigata) authored in Blender 5.2.3 LTS with PBR maps derived from the original AQ-216 Rio Negro studio profile.",
    x_tail=93.0,
    x_snout=1112.0,
    y_min_ref=179.0,
    y_max_ref=624.0,
    cy=402.0,
    eye_x=1022.0,
    eye_y=310.0,
    eye_rx=36.0,
    eye_ry=36.0,
    eye_dome=0.017,
    eye_cornea_rough=0.07,
    sections_snout_to_tail=[
        (1112, 286, 314, 0.004),
        (1085, 272, 368, 0.018),
        (1048, 260, 444, 0.036),
        (1000, 252, 540, 0.056),
        (945,  240, 594, 0.076),
        (880,  234, 616, 0.092),
        (805,  228, 622, 0.098),
        (720,  228, 608, 0.094),
        (630,  234, 560, 0.084),
        (540,  242, 514, 0.072),
        (450,  256, 462, 0.056),
        (365,  308, 404, 0.038),
        (304,  316, 396, 0.020),
    ],
    flank_pow=0.72,
    seam_xs=[304.0, 960.0, 1030.0, 1082.0, 1112.0],
    seam_ys=[354.0, 326.0, 318.0, 306.0, 294.0],
    mouth_open_x=1076.0,
    jaw_start_x=1038.0,
    jaw_pivot_xy=(1046.0, 344.0),
    operc_pivot_xy=(935.0, 340.0),
    operc_x_range=(892.0, 982.0),
    operc_edge_x=905.0,
    operc_y_range=(262.0, 412.0),
    pect_root_xy=(884.0, 366.0),
    pect_box=(210, 420, 625, 895),
    pect_alpha=0.56,
    pect_tail_delta=(0.12, 0.28, 0.08),
    spine_amps_deg=[-0.5, 0.6, 1.8, 5.4, 11.8, 19.0],
    pect_sweep_base_deg=12.0,
    pect_sweep_amp_deg=26.0,
    pect_feather_deg=16.0,
    reconstruct_flank_and_pectoral=reconstruct_flank_and_pectoral,
    tune_pbr=tune_pbr,
    build_fins=build_fins,
    normal_strength=0.68,
    head_cam_loc=(-1.74, -1.48, 0.22),
    head_cam_target=(0.0, -0.28, 0.0),
    output_assets_dir=FRESHWATER_ASSETS_DIR,
    output_public_dir=PUBLIC_FRESHWATER_DIR,
)

if __name__ == "__main__":
    build_studio_fish(SPEC)
