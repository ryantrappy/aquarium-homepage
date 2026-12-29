"""Original $0 Blender 5.2.3 LTS Builder: Heckel Discus (`heckel-discus`).

Species: Symphysodon discus (Heckel / Red discus), endemic to middle & lower Rio Negro.
FishBase max: 12.3 cm SL (~20 cm TL). Project render target: 6.5 in.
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

SCRATCH_DIR = Path("/Users/ryantrapp/.gemini/antigravity/brain/79583674-1c7c-4745-bb40-da246c49696a/scratch/aq211-debug")
FRESHWATER_ASSETS_DIR = REPO_ROOT / "src/rendering/assets/freshwater"
PUBLIC_FRESHWATER_DIR = REPO_ROOT / "public/fish-freshwater"


def reconstruct_flank_and_pectoral(rgb: np.ndarray, alpha: np.ndarray, x: np.ndarray, y: np.ndarray):
    # Pectoral box: y in [395, 565] (170px), x in [595, 795] (200px)
    pect_patch = rgb[395:565, 595:795].copy()
    py, px = np.mgrid[:170, :200]
    ang = np.arctan2(py - 84.0, px - 188.0)
    rays = 0.5 + 0.5 * np.sin(ang * 34.0)
    warm_hyaline = np.array([0.84, 0.72, 0.52], dtype=np.float32)
    pect_patch = np.clip(
        0.65 * pect_patch + 0.35 * warm_hyaline[None, None, :] * (0.86 + 0.22 * rays[:, :, None]),
        0.0,
        1.0,
    )
    # Slightly deepen turquoise/amber flank contrast under the translucent pectoral footprint
    dx_p = x - 774.0
    dy_p = y - 476.0
    along = -0.97 * dx_p + 0.18 * dy_p
    perp = -0.18 * dx_p - 0.97 * dy_p
    half_w = np.interp(along, [-8, 0, 48, 110, 152, 174], [0, 32, 48, 54, 42, 0])
    pect_mask = (
        np_smoothstep(-4.0, 14.0, half_w - np.abs(perp))
        * np_smoothstep(-6.0, 10.0, along)
        * np_smoothstep(174.0, 144.0, along)
    )
    repaired = rgb.copy()
    mean_rgb = repaired.mean(axis=-1, keepdims=True)
    vivid = np.clip(mean_rgb + (repaired - mean_rgb) * 1.18, 0.0, 1.0)
    repaired = repaired + (vivid - repaired) * (0.42 * pect_mask[:, :, None])
    return repaired, pect_patch


def tune_pbr(rgb, normal, orm, xs2, ys2, eye_cornea, median_fin_mask):
    # Subtle sheen on turquoise facial/dorsal striations while keeping the dark Heckel 5th bar velvety
    rgb2 = rgb.reshape(rgb.shape[0] // 2, 2, rgb.shape[1] // 2, 2, 3).mean(axis=(1, 3))
    cyan_signal = np.clip((rgb2[:, :, 2] + 0.5 * rgb2[:, :, 1] - 1.25 * rgb2[:, :, 0]) * 1.8, 0.0, 1.0)
    orm[:, :, 1] = np.clip(orm[:, :, 1] - 0.14 * cyan_signal * (1.0 - eye_cornea), 0.10, 0.85)
    return rgb, normal, orm


def build_fins(alpha: np.ndarray, sections: np.ndarray, flank_radius_at):
    def median_root(edge, end_x: float, col: int, inset: float):
        root = []
        for i, (xv, _) in enumerate(edge):
            px = xv + (end_x - xv) * (i / max(1, len(edge) - 1)) ** 2.2
            root.append((px, float(np.interp(px, sections[:, 0], sections[:, col])) + inset))
        return root

    # 1. Sweeping continuous crescent dorsal fin (x = 838..302)
    dorsal_xs = list(range(836, 304, -18)) + [302]
    dorsal = sample_contour_top(alpha, dorsal_xs, inset=2.5, y_max=345)
    dorsal += [(304.0, 260.0), (332.0, 318.0), (374.0, 336.0)]

    # 2. Sweeping continuous crescent anal fin (x = 696..292)
    anal_xs = list(range(694, 294, -18)) + [292]
    anal = sample_contour_bot(alpha, anal_xs, inset=2.5, y_min=455)
    anal += [(294.0, 524.0), (322.0, 488.0), (366.0, 466.0)]

    # 3. Translucent fan caudal tail (x = 342..176)
    caudal_top = []
    for xv in [342, 312, 282, 252, 222, 196]:
        b = sample_band_bounds(alpha, xv, 275, 540)
        if b:
            caudal_top.append((float(xv), b[0] + 2.5))
    caudal_back = []
    for yv in range(304, 514, 18):
        rxs = np.where(alpha[yv, :245] > 0.5)[0]
        if len(rxs):
            caudal_back.append((float(rxs[0]) + 2.5, float(yv)))
    caudal_bot = []
    for xv in [198, 224, 254, 284, 314, 342]:
        b = sample_band_bounds(alpha, xv, 275, 540)
        if b:
            caudal_bot.append((float(xv), b[1] - 2.5))
    caudal = caudal_top + caudal_back + caudal_bot

    # 4. Trailing ventral pelvic streamers (paired)
    pelvic = [
        (812.0, 608.0), (772.0, 668.0), (722.0, 722.0), (674.0, 766.0),
        (626.0, 758.0), (680.0, 694.0), (722.0, 648.0), (758.0, 616.0),
    ]
    pelvic_root = [(810.0 - 7.5 * i, 604.0 + 1.8 * i) for i in range(len(pelvic))]

    # 5. Translucent pectoral rowing paddles (paired)
    paddle = [
        (774.0, 434.0), (724.0, 424.0), (668.0, 428.0), (622.0, 450.0), (610.0, 486.0),
        (626.0, 520.0), (670.0, 536.0), (722.0, 530.0), (770.0, 508.0),
    ]
    pect_root = [(776.0 - 0.5 * i, 440.0 + 7.8 * i) for i in range(len(paddle))]
    pect_root_r = [flank_radius_at(rx, ry) - 0.002 for (rx, ry) in pect_root]

    return [
        FinFanSpec(
            root=median_root(dorsal, 382.0, 1, 14.0),
            edge=dorsal,
            thickness=0.0054,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0018,
            ripple_freq=2.6,
        ),
        FinFanSpec(
            root=median_root(anal, 378.0, 2, -14.0),
            edge=anal,
            thickness=0.0054,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0018,
            ripple_freq=2.6,
        ),
        FinFanSpec(
            root=[(338.0, 360.0 + 92.0 * i / max(1, len(caudal) - 1)) for i in range(len(caudal))],
            edge=caudal,
            thickness=0.0046,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0016,
            ripple_freq=math.pi,
        ),
        FinFanSpec(
            root=pelvic_root,
            edge=pelvic,
            thickness=0.0038,
            base_fn=lambda f, j: 0.014 + 0.030 * f,
            paired=True,
            ripple_amp=0.0014,
        ),
        FinFanSpec(
            root=pect_root,
            edge=paddle,
            thickness=0.0028,
            base_fn=lambda f, j: pect_root_r[j] + 0.012 * math.sqrt(max(0.0, f)) + (0.082 - 0.018 * ((j - 4.0) / 5.0) ** 2) * (f ** 1.05),
            paired=True,
            paddle=True,
            ripple_amp=0.0014,
        ),
    ]


SPEC = StudioFishSpec(
    species_id="heckel-discus",
    display_name="Heckel Discus",
    scientific_name="Symphysodon discus",
    builder_file=Path(__file__),
    profile_path=REPO_ROOT / "docs/asset-evidence/aq211/originals/heckel-discus.png",
    profile_source_url="https://github.com/ryantrappy/aquarium-homepage/blob/main/docs/asset-evidence/aq211/originals/heckel-discus.png",
    scratch_dir=SCRATCH_DIR,
    swim_clip_name="heckel_discus_glide",
    attribution="Original $0 sculpted, rigged, and animated Heckel discus (Symphysodon discus) authored in Blender 5.2.3 LTS with PBR maps derived from the original AQ-211 Rio Negro studio profile.",
    x_tail=174.0,
    x_snout=1005.0,
    y_min_ref=52.0,
    y_max_ref=769.0,
    cy=415.0,
    eye_x=902.0,
    eye_y=393.0,
    eye_rx=36.0,
    eye_ry=36.0,
    eye_dome=0.015,
    eye_cornea_rough=0.07,
    sections_snout_to_tail=[
        (1005, 424, 464, 0.004),
        (980,  355, 496, 0.018),
        (945,  290, 535, 0.036),
        (900,  232, 578, 0.056),
        (845,  185, 610, 0.078),
        (785,  152, 622, 0.096),
        (720,  140, 616, 0.110),
        (650,  144, 600, 0.116),
        (580,  162, 578, 0.112),
        (510,  195, 554, 0.100),
        (445,  240, 526, 0.082),
        (390,  286, 496, 0.060),
        (348,  330, 464, 0.038),
        (322,  355, 446, 0.018),
    ],
    flank_pow=0.92,
    seam_xs=[322.0, 860.0, 930.0, 975.0, 1005.0],
    seam_ys=[424.0, 448.0, 452.0, 446.0, 444.0],
    mouth_open_x=966.0,
    jaw_start_x=926.0,
    jaw_pivot_xy=(928.0, 468.0),
    operc_pivot_xy=(835.0, 442.0),
    operc_x_range=(795.0, 886.0),
    operc_edge_x=805.0,
    operc_y_range=(336.0, 560.0),
    pect_root_xy=(772.0, 474.0),
    pect_box=(395, 565, 595, 795),
    pect_alpha=0.58,
    pect_tail_delta=(0.08, 0.22, 0.02),
    spine_amps_deg=[-0.3, 0.4, 1.2, 4.2, 9.5, 16.0],
    pect_sweep_base_deg=8.0,
    pect_sweep_amp_deg=26.0,
    pect_feather_deg=14.0,
    reconstruct_flank_and_pectoral=reconstruct_flank_and_pectoral,
    tune_pbr=tune_pbr,
    build_fins=build_fins,
    normal_strength=0.72,
    head_cam_loc=(-1.72, -1.35, 0.18),
    head_cam_target=(0.0, -0.25, 0.0),
    output_assets_dir=FRESHWATER_ASSETS_DIR,
    output_public_dir=PUBLIC_FRESHWATER_DIR,
)

if __name__ == "__main__":
    build_studio_fish(SPEC)
