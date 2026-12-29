"""Original $0 Blender 5.2.3 LTS Builder: Checkerboard Cichlid (`checkerboard-cichlid`).

Species: Dicrossus filamentosus (Checkerboard / lyretail dwarf cichlid), Rio Negro leaf-litter margin specialist.
FishBase max: 3.8 cm SL (6-8 cm TL with lyre filaments). Project render target: 2.75 in.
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
)

SCRATCH_DIR = Path("/Users/ryantrapp/.gemini/antigravity/brain/79583674-1c7c-4745-bb40-da246c49696a/scratch/aq218-debug")
FRESHWATER_ASSETS_DIR = REPO_ROOT / "src/rendering/assets/freshwater"
PUBLIC_FRESHWATER_DIR = REPO_ROOT / "public/fish-freshwater"


def reconstruct_flank_and_pectoral(rgb: np.ndarray, alpha: np.ndarray, x: np.ndarray, y: np.ndarray):
    # Pectoral box: y in [368, 482] (114px), x in [692, 892] (200px)
    pect_patch = rgb[368:482, 692:892].copy()
    py, px = np.mgrid[:114, :200]
    ang = np.arctan2(py - 58.0, px - 186.0)
    rays = 0.5 + 0.5 * np.sin(ang * 30.0)
    warm_gold = np.array([0.84, 0.72, 0.44], dtype=np.float32)
    pect_patch = np.clip(
        0.66 * pect_patch + 0.34 * warm_gold[None, None, :] * (0.86 + 0.18 * rays[:, :, None]),
        0.0,
        1.0,
    )
    dx_p = x - 876.0
    dy_p = y - 428.0
    along = -0.97 * dx_p + 0.14 * dy_p
    perp = -0.14 * dx_p - 0.97 * dy_p
    half_w = np.interp(along, [-8, 0, 50, 120, 165, 185], [0, 26, 40, 44, 30, 0])
    pect_mask = (
        np_smoothstep(-4.0, 14.0, half_w - np.abs(perp))
        * np_smoothstep(-6.0, 10.0, along)
        * np_smoothstep(186.0, 154.0, along)
    )
    repaired = rgb.copy()
    mean_rgb = repaired.mean(axis=-1, keepdims=True)
    vivid = np.clip(mean_rgb + (repaired - mean_rgb) * 1.12, 0.0, 1.0)
    repaired = repaired + (vivid - repaired) * (0.30 * pect_mask[:, :, None])
    return repaired, pect_patch


def tune_pbr(rgb, normal, orm, xs2, ys2, eye_cornea, median_fin_mask):
    # Electric sky-blue cheek/fin markings & coppery scales gleam smoothly while the charcoal
    # checkerboard blotches stay crisply matte.
    rgb2 = rgb.reshape(rgb.shape[0] // 2, 2, rgb.shape[1] // 2, 2, 3).mean(axis=(1, 3))
    cyan_shine = np.clip((rgb2[:, :, 2] + 0.55 * rgb2[:, :, 1] - 1.15 * rgb2[:, :, 0]) * 2.1, 0.0, 1.0)
    luma2 = rgb2 @ np.array([0.30, 0.56, 0.14], dtype=np.float32)
    dark_check = 1.0 - np_smoothstep(0.08, 0.24, luma2)
    orm[:, :, 1] = np.clip(orm[:, :, 1] + (0.10 * dark_check - 0.22 * cyan_shine) * (1.0 - eye_cornea), 0.12, 0.88)
    return rgb, normal, orm


def build_fins(alpha: np.ndarray, sections: np.ndarray, flank_radius_at):
    def median_root(edge, end_x: float, col: int, inset: float):
        root = []
        for i, (xv, _) in enumerate(edge):
            px = xv + (end_x - xv) * (i / max(1, len(edge) - 1)) ** 2.0
            root.append((px, float(np.interp(px, sections[:, 0], sections[:, col])) + inset))
        return root

    # 1. Serrated crimson-and-sky-blue dorsal crest with pointed trailing streamer (x = 884..298)
    dorsal = []
    for xv in list(range(882, 310, -22)) + [302]:
        b = sample_band_bounds(alpha, xv, 160, 312)
        if b:
            dorsal.append((float(xv), b[0] + 2.0))
    dorsal += [(358.0, 224.0), (416.0, 266.0), (476.0, 304.0)]

    # 2. Pointed crimson-and-blue anal fin (x = 632..318)
    anal = []
    for xv in list(range(628, 326, -20)) + [320]:
        b = sample_band_bounds(alpha, xv, 434, 558)
        if b:
            anal.append((float(xv), b[1] - 2.0))
    anal += [(388.0, 492.0), (448.0, 452.0)]

    # 3. Sweeping symmetrical spotted lyre caudal fin (cleanly seated inside peduncle at x = 414, zero dorsal/anal bleed)
    caudal_top = [
        (408.0, 336.0), (372.0, 326.0), (332.0, 304.0), (286.0, 278.0),
        (238.0, 260.0), (190.0, 254.0), (142.0, 250.0), (102.0, 240.0),
    ]
    caudal_notch = [
        (170.0, 278.0), (222.0, 318.0), (238.0, 366.0), (242.0, 404.0), (228.0, 454.0), (178.0, 496.0),
    ]
    caudal_bot = [
        (114.0, 528.0), (156.0, 514.0), (206.0, 496.0), (256.0, 474.0),
        (308.0, 452.0), (360.0, 434.0), (408.0, 428.0),
    ]
    caudal = caudal_top + caudal_notch + caudal_bot

    # 4. Elongated swept pelvic fins (x = 854..684)
    pelvic = [
        (852.0, 494.0), (824.0, 542.0), (780.0, 588.0), (726.0, 622.0),
        (686.0, 636.0), (728.0, 594.0), (758.0, 548.0), (782.0, 498.0),
    ]
    pelvic_root = [(850.0 - 9.5 * i, 492.0 + 0.8 * i) for i in range(len(pelvic))]

    # 5. Paired translucent golden pectoral paddles (x = 880..704)
    paddle = [
        (878.0, 394.0), (830.0, 382.0), (766.0, 382.0), (712.0, 398.0),
        (704.0, 430.0), (724.0, 464.0), (776.0, 474.0), (834.0, 466.0), (878.0, 452.0),
    ]
    pect_root = [(880.0 - 0.5 * i, 396.0 + 7.0 * i) for i in range(len(paddle))]
    pect_root_r = [flank_radius_at(rx, ry) - 0.002 for (rx, ry) in pect_root]

    return [
        FinFanSpec(
            root=median_root(dorsal, 480.0, 1, 12.0),
            edge=dorsal,
            thickness=0.0046,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0018,
            ripple_freq=2.7,
        ),
        FinFanSpec(
            root=median_root(anal, 452.0, 2, -12.0),
            edge=anal,
            thickness=0.0046,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0018,
            ripple_freq=2.7,
        ),
        FinFanSpec(
            root=[(414.0, 338.0 + 92.0 * i / max(1, len(caudal) - 1)) for i in range(len(caudal))],
            edge=caudal,
            thickness=0.0040,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0018,
            ripple_freq=math.pi,
        ),
        FinFanSpec(
            root=pelvic_root,
            edge=pelvic,
            thickness=0.0034,
            base_fn=lambda f, j: 0.016 + 0.036 * f,
            paired=True,
            ripple_amp=0.0014,
        ),
        FinFanSpec(
            root=pect_root,
            edge=paddle,
            thickness=0.0026,
            base_fn=lambda f, j: pect_root_r[j] + 0.011 * math.sqrt(max(0.0, f)) + (0.082 - 0.016 * ((j - 4.0) / 5.0) ** 2) * (f ** 1.05),
            paired=True,
            paddle=True,
            ripple_amp=0.0014,
        ),
    ]


SPEC = StudioFishSpec(
    species_id="checkerboard-cichlid",
    display_name="Checkerboard Cichlid",
    scientific_name="Dicrossus filamentosus",
    builder_file=Path(__file__),
    profile_path=REPO_ROOT / "docs/asset-evidence/aq218/originals/checkerboard-cichlid.png",
    profile_source_url="https://github.com/ryantrappy/aquarium-homepage/blob/main/docs/asset-evidence/aq218/originals/checkerboard-cichlid.png",
    scratch_dir=SCRATCH_DIR,
    swim_clip_name="checkerboard_cichlid_dart_hover",
    attribution="Original $0 sculpted, rigged, and animated male Checkerboard cichlid (Dicrossus filamentosus) authored in Blender 5.2.3 LTS with PBR maps derived from the original AQ-218 Rio Negro studio profile.",
    x_tail=93.0,
    x_snout=1112.0,
    y_min_ref=163.0,
    y_max_ref=640.0,
    cy=402.0,
    eye_x=1012.0,
    eye_y=348.0,
    eye_rx=32.0,
    eye_ry=32.0,
    eye_dome=0.016,
    eye_cornea_rough=0.07,
    sections_snout_to_tail=[
        (1112, 378, 412, 0.004),
        (1080, 336, 434, 0.022),
        (1040, 306, 450, 0.044),
        (996,  282, 466, 0.064),
        (940,  260, 480, 0.082),
        (870,  248, 492, 0.094),
        (790,  250, 494, 0.102),
        (700,  262, 490, 0.102),
        (610,  278, 476, 0.092),
        (520,  298, 456, 0.074),
        (446,  326, 436, 0.052),
        (400,  334, 432, 0.028),
    ],
    flank_pow=0.90,
    belly_flatness=0.14,
    seam_xs=[400.0, 960.0, 1034.0, 1084.0, 1112.0],
    seam_ys=[384.0, 414.0, 418.0, 408.0, 396.0],
    mouth_open_x=1076.0,
    jaw_start_x=1034.0,
    jaw_pivot_xy=(1042.0, 436.0),
    operc_pivot_xy=(920.0, 386.0),
    operc_x_range=(882.0, 968.0),
    operc_edge_x=894.0,
    operc_y_range=(316.0, 472.0),
    pect_root_xy=(878.0, 428.0),
    pect_box=(368, 482, 692, 892),
    pect_alpha=0.58,
    pect_tail_delta=(0.08, 0.22, 0.02),
    spine_amps_deg=[-0.4, 0.5, 1.8, 5.4, 11.8, 19.2],
    pect_sweep_base_deg=10.0,
    pect_sweep_amp_deg=28.0,
    pect_feather_deg=15.0,
    reconstruct_flank_and_pectoral=reconstruct_flank_and_pectoral,
    tune_pbr=tune_pbr,
    build_fins=build_fins,
    normal_strength=0.72,
    head_cam_loc=(-1.72, -1.42, 0.18),
    head_cam_target=(0.0, -0.26, 0.0),
    output_assets_dir=FRESHWATER_ASSETS_DIR,
    output_public_dir=PUBLIC_FRESHWATER_DIR,
)

if __name__ == "__main__":
    build_studio_fish(SPEC)
