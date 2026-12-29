"""Original $0 Blender 5.2.3 LTS Builder: Cardinal Tetra (`cardinal-tetra`).

Species: Paracheirodon axelrodi (Cardinal tetra), iconic middle & upper Rio Negro characin.
FishBase max: 3.0 cm SL (~4.0 cm TL). Project render target: 2.2 in.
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
    # Pectoral box: y in [445, 560] (115px), x in [710, 890] (180px)
    py, px = np.mgrid[:115, :180]
    ang = np.arctan2(py - 56.0, px - 170.0)
    rays = 0.5 + 0.5 * np.sin(ang * 28.0)
    # Cardinal tetra pectoral fins are gossamer hyaline clear-silver
    pect_patch = np.clip(
        np.array([0.84, 0.87, 0.90], dtype=np.float32)[None, None, :] * (0.86 + 0.16 * rays[:, :, None]),
        0.0,
        1.0,
    )
    # Keep vivid scarlet ventral stripe clean beneath the pectoral zone
    dx_p = x - 876.0
    dy_p = y - 494.0
    along = -0.96 * dx_p + 0.18 * dy_p
    perp = -0.18 * dx_p - 0.96 * dy_p
    half_w = np.interp(along, [-6, 0, 42, 95, 134, 152], [0, 22, 34, 38, 28, 0])
    pect_mask = (
        np_smoothstep(-4.0, 12.0, half_w - np.abs(perp))
        * np_smoothstep(-6.0, 10.0, along)
        * np_smoothstep(152.0, 124.0, along)
    )
    repaired = rgb.copy()
    mean_rgb = repaired.mean(axis=-1, keepdims=True)
    vivid = np.clip(mean_rgb + (repaired - mean_rgb) * 1.18, 0.0, 1.0)
    repaired = repaired + (vivid - repaired) * (0.35 * pect_mask[:, :, None])
    return repaired, pect_patch


def tune_pbr(rgb, normal, orm, xs2, ys2, eye_cornea, median_fin_mask):
    # Iridescent electric-cyan dorsal band catches blackwater sunbeams with smooth guanine shimmer
    rgb2 = rgb.reshape(rgb.shape[0] // 2, 2, rgb.shape[1] // 2, 2, 3).mean(axis=(1, 3))
    cyan_stripe = np.clip((rgb2[:, :, 2] + 0.65 * rgb2[:, :, 1] - 1.35 * rgb2[:, :, 0]) * 2.1, 0.0, 1.0)
    orm[:, :, 1] = np.clip(orm[:, :, 1] - 0.22 * cyan_stripe * (1.0 - eye_cornea), 0.12, 0.85)
    # Slightly lift cyan & crimson saturation in basecolor so blackwater CDOM absorption preserves jewel pop
    cyan_full = np.clip((rgb[:, :, 2] + 0.65 * rgb[:, :, 1] - 1.35 * rgb[:, :, 0]) * 1.6, 0.0, 1.0)
    rgb[:, :, 1] = np.clip(rgb[:, :, 1] + 0.06 * cyan_full, 0.0, 1.0)
    rgb[:, :, 2] = np.clip(rgb[:, :, 2] + 0.10 * cyan_full, 0.0, 1.0)
    return rgb, normal, orm


def build_fins(alpha: np.ndarray, sections: np.ndarray, flank_radius_at):
    def median_root(edge, end_x: float, col: int, inset: float):
        root = []
        for i, (xv, _) in enumerate(edge):
            px = xv + (end_x - xv) * (i / max(1, len(edge) - 1)) ** 2.0
            root.append((px, float(np.interp(px, sections[:, 0], sections[:, col])) + inset))
        return root

    # 1. Triangular characin dorsal fin (x = 692..534)
    dorsal = sample_contour_top(alpha, list(range(690, 536, -14)) + [535], inset=2.5, y_max=298)
    dorsal += [(546.0, 212.0), (570.0, 268.0), (596.0, 294.0)]

    # 2. Small adipose fin behind dorsal (x = 384..338)
    adipose = [(384.0, 332.0), (366.0, 320.0), (344.0, 322.0), (336.0, 336.0)]
    adipose_root = [(386.0 - 15.0 * i, 338.0 + 3.0 * i) for i in range(len(adipose))]

    # 3. Swept triangular anal fin (x = 550..344)
    anal = sample_contour_bot(alpha, list(range(548, 348, -16)) + [346], inset=2.5, y_min=492)
    anal += [(374.0, 526.0), (416.0, 502.0)]

    # 4. Crisp forked caudal fin (x = 256..82)
    caudal_top = []
    for xv in [254, 224, 194, 164, 134, 106, 84]:
        b = sample_band_bounds(alpha, xv, 240, 574)
        if b:
            caudal_top.append((float(xv), b[0] + 2.5))
    caudal_fork = [
        (82.0, 274.0), (104.0, 314.0), (128.0, 356.0), (150.0, 402.0),
        (134.0, 448.0), (110.0, 496.0), (88.0, 540.0),
    ]
    caudal_bot = []
    for xv in [92, 118, 146, 174, 202, 228, 254]:
        b = sample_band_bounds(alpha, xv, 240, 574)
        if b:
            caudal_bot.append((float(xv), b[1] - 2.5))
    caudal = caudal_top + caudal_fork + caudal_bot

    # 5. Paired pelvic fins (x = 696..584)
    pelvic = [
        (696.0, 558.0), (664.0, 598.0), (628.0, 628.0), (590.0, 640.0),
        (588.0, 606.0), (602.0, 566.0), (636.0, 554.0),
    ]
    pelvic_root = [(694.0 - 11.0 * i, 554.0) for i in range(len(pelvic))]

    # 6. Translucent pectoral paddles
    paddle = [
        (878.0, 466.0), (836.0, 458.0), (788.0, 462.0), (748.0, 480.0),
        (736.0, 506.0), (754.0, 530.0), (796.0, 538.0), (842.0, 530.0), (878.0, 510.0),
    ]
    pect_root = [(880.0 - 0.5 * i, 470.0 + 5.2 * i) for i in range(len(paddle))]
    pect_root_r = [flank_radius_at(rx, ry) - 0.002 for (rx, ry) in pect_root]

    return [
        FinFanSpec(
            root=median_root(dorsal, 586.0, 1, 12.0),
            edge=dorsal,
            thickness=0.0052,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0018,
            ripple_freq=2.8,
        ),
        FinFanSpec(
            root=adipose_root,
            edge=adipose,
            thickness=0.0040,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0006,
        ),
        FinFanSpec(
            root=median_root(anal, 392.0, 2, -12.0),
            edge=anal,
            thickness=0.0050,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0018,
            ripple_freq=2.8,
        ),
        FinFanSpec(
            root=[(250.0, 352.0 + 92.0 * i / max(1, len(caudal) - 1)) for i in range(len(caudal))],
            edge=caudal,
            thickness=0.0046,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0016,
            ripple_freq=math.pi,
        ),
        FinFanSpec(
            root=pelvic_root,
            edge=pelvic,
            thickness=0.0036,
            base_fn=lambda f, j: 0.020 + 0.044 * f,
            paired=True,
            ripple_amp=0.0012,
        ),
        FinFanSpec(
            root=pect_root,
            edge=paddle,
            thickness=0.0028,
            base_fn=lambda f, j: pect_root_r[j] + 0.012 * math.sqrt(max(0.0, f)) + (0.076 - 0.016 * ((j - 4.0) / 5.0) ** 2) * (f ** 1.05),
            paired=True,
            paddle=True,
            ripple_amp=0.0012,
        ),
    ]


SPEC = StudioFishSpec(
    species_id="cardinal-tetra",
    display_name="Cardinal Tetra",
    scientific_name="Paracheirodon axelrodi",
    builder_file=Path(__file__),
    profile_path=REPO_ROOT / "docs/asset-evidence/aq211/originals/cardinal-tetra.png",
    profile_source_url="https://github.com/ryantrappy/aquarium-homepage/blob/main/docs/asset-evidence/aq211/originals/cardinal-tetra.png",
    scratch_dir=SCRATCH_DIR,
    swim_clip_name="cardinal_tetra_school_swim",
    attribution="Original $0 sculpted, rigged, and animated Cardinal tetra (Paracheirodon axelrodi) authored in Blender 5.2.3 LTS with PBR maps derived from the original AQ-211 Rio Negro studio profile.",
    x_tail=76.0,
    x_snout=1123.0,
    y_min_ref=147.0,
    y_max_ref=643.0,
    cy=408.0,
    eye_x=1026.0,
    eye_y=414.0,
    eye_rx=46.0,
    eye_ry=46.0,
    eye_dome=0.019,
    eye_cornea_rough=0.07,
    sections_snout_to_tail=[
        (1123, 414, 452, 0.005),
        (1096, 378, 476, 0.022),
        (1055, 352, 502, 0.048),
        (1000, 332, 526, 0.076),
        (930,  308, 546, 0.104),
        (845,  286, 560, 0.126),
        (755,  272, 564, 0.138),
        (660,  270, 560, 0.136),
        (565,  286, 544, 0.122),
        (475,  310, 514, 0.098),
        (390,  330, 478, 0.072),
        (315,  344, 452, 0.046),
        (248,  348, 446, 0.020),
    ],
    flank_pow=0.80,
    seam_xs=[248.0, 960.0, 1040.0, 1085.0, 1123.0],
    seam_ys=[410.0, 442.0, 444.0, 440.0, 434.0],
    mouth_open_x=1084.0,
    jaw_start_x=1044.0,
    jaw_pivot_xy=(1048.0, 466.0),
    operc_pivot_xy=(925.0, 438.0),
    operc_x_range=(884.0, 976.0),
    operc_edge_x=895.0,
    operc_y_range=(340.0, 532.0),
    pect_root_xy=(878.0, 492.0),
    pect_box=(445, 560, 710, 890),
    pect_alpha=0.45,
    pect_tail_delta=(0.09, 0.20, 0.02),
    spine_amps_deg=[-0.7, 0.8, 2.5, 6.8, 13.8, 21.5],
    pect_sweep_base_deg=8.0,
    pect_sweep_amp_deg=24.0,
    pect_feather_deg=14.0,
    reconstruct_flank_and_pectoral=reconstruct_flank_and_pectoral,
    tune_pbr=tune_pbr,
    build_fins=build_fins,
    normal_strength=0.68,
    head_cam_loc=(-1.74, -1.52, 0.16),
    head_cam_target=(0.0, -0.32, 0.0),
    output_assets_dir=FRESHWATER_ASSETS_DIR,
    output_public_dir=PUBLIC_FRESHWATER_DIR,
)

if __name__ == "__main__":
    build_studio_fish(SPEC)
