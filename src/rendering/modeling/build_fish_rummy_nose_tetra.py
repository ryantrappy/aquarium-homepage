"""Original $0 Blender 5.2.3 LTS Builder: Rummy-Nose Tetra (`rummy-nose-tetra`).

Species: Petitella bleheri (Firehead / Rummy-nose tetra), tight schooling Rio Negro characin.
FishBase max: 3.6 cm SL (~4.5 cm TL). Project render target: 2.4 in.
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
    # Pectoral box: y in [430, 540] (110px), x in [700, 875] (175px)
    py, px = np.mgrid[:110, :175]
    ang = np.arctan2(py - 52.0, px - 165.0)
    rays = 0.5 + 0.5 * np.sin(ang * 28.0)
    pect_patch = np.clip(
        np.array([0.85, 0.86, 0.85], dtype=np.float32)[None, None, :] * (0.86 + 0.16 * rays[:, :, None]),
        0.0,
        1.0,
    )
    dx_p = x - 860.0
    dy_p = y - 476.0
    along = -0.96 * dx_p + 0.18 * dy_p
    perp = -0.18 * dx_p - 0.96 * dy_p
    half_w = np.interp(along, [-6, 0, 42, 92, 130, 148], [0, 20, 32, 36, 26, 0])
    pect_mask = (
        np_smoothstep(-4.0, 12.0, half_w - np.abs(perp))
        * np_smoothstep(-6.0, 10.0, along)
        * np_smoothstep(148.0, 122.0, along)
    )
    repaired = rgb.copy()
    mean_rgb = repaired.mean(axis=-1, keepdims=True)
    vivid = np.clip(mean_rgb + (repaired - mean_rgb) * 1.14, 0.0, 1.0)
    repaired = repaired + (vivid - repaired) * (0.30 * pect_mask[:, :, None])
    return repaired, pect_patch


def build_fins(alpha: np.ndarray, sections: np.ndarray, flank_radius_at):
    def median_root(edge, end_x: float, col: int, inset: float):
        root = []
        for i, (xv, _) in enumerate(edge):
            px = xv + (end_x - xv) * (i / max(1, len(edge) - 1)) ** 2.0
            root.append((px, float(np.interp(px, sections[:, 0], sections[:, col])) + inset))
        return root

    # 1. Triangular dorsal fin (x = 698..548)
    dorsal = sample_contour_top(alpha, list(range(696, 550, -14)) + [550], inset=2.5, y_max=308)
    dorsal += [(560.0, 232.0), (582.0, 280.0), (608.0, 304.0)]

    # 2. Small adipose fin behind dorsal
    adipose = [(402.0, 340.0), (382.0, 326.0), (362.0, 328.0), (354.0, 344.0)]
    adipose_root = [(404.0 - 15.0 * i, 346.0 + 3.0 * i) for i in range(len(adipose))]

    # 3. Swept anal fin (x = 526..364)
    anal = sample_contour_bot(alpha, list(range(524, 368, -16)) + [366], inset=2.5, y_min=490)
    anal += [(392.0, 514.0), (432.0, 496.0)]

    # 4. Crisp black-and-white zebra forked caudal fin (x = 276..108)
    caudal_top = []
    for xv in [274, 246, 218, 190, 162, 134, 110]:
        b = sample_band_bounds(alpha, xv, 250, 568)
        if b:
            caudal_top.append((float(xv), b[0] + 2.5))
    caudal_fork = [
        (108.0, 282.0), (130.0, 318.0), (154.0, 356.0), (176.0, 398.0),
        (160.0, 444.0), (138.0, 492.0), (114.0, 536.0),
    ]
    caudal_bot = []
    for xv in [118, 144, 170, 196, 222, 248, 274]:
        b = sample_band_bounds(alpha, xv, 250, 568)
        if b:
            caudal_bot.append((float(xv), b[1] - 2.5))
    caudal = caudal_top + caudal_fork + caudal_bot

    # 5. Paired pelvic fins (x = 680..584)
    pelvic = [
        (680.0, 532.0), (654.0, 574.0), (624.0, 608.0), (590.0, 622.0),
        (588.0, 588.0), (604.0, 550.0), (632.0, 532.0),
    ]
    pelvic_root = [(678.0 - 10.0 * i, 530.0) for i in range(len(pelvic))]

    # 6. Translucent pectoral paddles
    paddle = [
        (862.0, 448.0), (820.0, 440.0), (776.0, 446.0), (738.0, 464.0),
        (728.0, 488.0), (744.0, 512.0), (784.0, 520.0), (828.0, 512.0), (862.0, 494.0),
    ]
    pect_root = [(864.0 - 0.5 * i, 452.0 + 5.0 * i) for i in range(len(paddle))]
    pect_root_r = [flank_radius_at(rx, ry) - 0.002 for (rx, ry) in pect_root]

    return [
        FinFanSpec(
            root=median_root(dorsal, 598.0, 1, 12.0),
            edge=dorsal,
            thickness=0.0050,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0018,
            ripple_freq=2.8,
        ),
        FinFanSpec(
            root=adipose_root,
            edge=adipose,
            thickness=0.0038,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0006,
        ),
        FinFanSpec(
            root=median_root(anal, 408.0, 2, -12.0),
            edge=anal,
            thickness=0.0048,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0018,
            ripple_freq=2.8,
        ),
        FinFanSpec(
            root=[(270.0, 354.0 + 88.0 * i / max(1, len(caudal) - 1)) for i in range(len(caudal))],
            edge=caudal,
            thickness=0.0044,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0016,
            ripple_freq=math.pi,
        ),
        FinFanSpec(
            root=pelvic_root,
            edge=pelvic,
            thickness=0.0036,
            base_fn=lambda f, j: 0.020 + 0.042 * f,
            paired=True,
            ripple_amp=0.0012,
        ),
        FinFanSpec(
            root=pect_root,
            edge=paddle,
            thickness=0.0026,
            base_fn=lambda f, j: pect_root_r[j] + 0.012 * math.sqrt(max(0.0, f)) + (0.072 - 0.016 * ((j - 4.0) / 5.0) ** 2) * (f ** 1.05),
            paired=True,
            paddle=True,
            ripple_amp=0.0012,
        ),
    ]


SPEC = StudioFishSpec(
    species_id="rummy-nose-tetra",
    display_name="Rummy-Nose Tetra",
    scientific_name="Petitella bleheri",
    builder_file=Path(__file__),
    profile_path=REPO_ROOT / "docs/asset-evidence/aq211/originals/rummy-nose-tetra.png",
    profile_source_url="https://github.com/ryantrappy/aquarium-homepage/blob/main/docs/asset-evidence/aq211/originals/rummy-nose-tetra.png",
    scratch_dir=SCRATCH_DIR,
    swim_clip_name="rummy_nose_tetra_school_swim",
    attribution="Original $0 sculpted, rigged, and animated Rummy-nose tetra (Petitella bleheri) authored in Blender 5.2.3 LTS with PBR maps derived from the original AQ-211 Rio Negro studio profile.",
    x_tail=105.0,
    x_snout=1095.0,
    y_min_ref=176.0,
    y_max_ref=625.0,
    cy=406.0,
    eye_x=1005.0,
    eye_y=405.0,
    eye_rx=42.0,
    eye_ry=42.0,
    eye_dome=0.018,
    eye_cornea_rough=0.07,
    sections_snout_to_tail=[
        (1095, 408, 444, 0.005),
        (1068, 376, 466, 0.020),
        (1026, 352, 488, 0.044),
        (970,  334, 506, 0.072),
        (900,  314, 522, 0.098),
        (820,  296, 534, 0.118),
        (735,  288, 538, 0.128),
        (645,  290, 534, 0.124),
        (555,  308, 518, 0.108),
        (470,  326, 492, 0.086),
        (390,  340, 462, 0.062),
        (322,  350, 444, 0.038),
        (268,  350, 440, 0.018),
    ],
    flank_pow=0.80,
    seam_xs=[268.0, 940.0, 1020.0, 1062.0, 1095.0],
    seam_ys=[404.0, 434.0, 436.0, 432.0, 428.0],
    mouth_open_x=1058.0,
    jaw_start_x=1020.0,
    jaw_pivot_xy=(1024.0, 456.0),
    operc_pivot_xy=(904.0, 424.0),
    operc_x_range=(868.0, 956.0),
    operc_edge_x=878.0,
    operc_y_range=(340.0, 516.0),
    pect_root_xy=(862.0, 474.0),
    pect_box=(430, 540, 700, 875),
    pect_alpha=0.45,
    pect_tail_delta=(0.09, 0.20, 0.02),
    spine_amps_deg=[-0.7, 0.8, 2.5, 6.8, 13.8, 21.5],
    pect_sweep_base_deg=8.0,
    pect_sweep_amp_deg=24.0,
    pect_feather_deg=14.0,
    reconstruct_flank_and_pectoral=reconstruct_flank_and_pectoral,
    build_fins=build_fins,
    normal_strength=0.68,
    head_cam_loc=(-1.74, -1.52, 0.16),
    head_cam_target=(0.0, -0.32, 0.0),
    output_assets_dir=FRESHWATER_ASSETS_DIR,
    output_public_dir=PUBLIC_FRESHWATER_DIR,
)

if __name__ == "__main__":
    build_studio_fish(SPEC)
