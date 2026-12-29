"""Original $0 Blender 5.2.3 LTS Builder: Longnose Hawkfish (`longnose-hawkfish`).

Species: Oxycirrhites typus (Longnose hawkfish).
FishBase max: 13 cm (5.1 in) TL. Project render target: 3.5 in.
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

SCRATCH_DIR = Path("/Users/ryantrapp/.gemini/antigravity/brain/79583674-1c7c-4745-bb40-da246c49696a/scratch/aq196-debug")


def reconstruct_flank_and_pectoral(rgb: np.ndarray, alpha: np.ndarray, x: np.ndarray, y: np.ndarray):
    # Pectoral box: y in [390, 548] (158px), x in [584, 774] (190px)
    # 1. Broad translucent rosy-cream perching pectoral fan with crisp thickened lower perching rays
    pect_patch = rgb[390:548, 584:774].copy()
    py, px = np.mgrid[:158, :190]
    ang = np.arctan2(py - 76.0, px - 178.0)
    rays = 0.5 + 0.5 * np.sin(ang * 38.0)
    peach_tint = np.array([0.94, 0.72, 0.58], dtype=np.float32)
    pect_patch = np.clip(
        0.74 * pect_patch + 0.26 * peach_tint[None, None, :] * (0.88 + 0.18 * rays[:, :, None]),
        0.0,
        1.0,
    )

    # 2. The iconic red-and-white plaid crosshatch continues beneath the semi-translucent pectoral;
    #    restore contrast over the pectoral footprint so the body doesn't show a faded ghost fin.
    dx_p = x - 758.0
    dy_p = y - 468.0
    along = -0.98 * dx_p + 0.14 * dy_p
    perp = -0.14 * dx_p - 0.98 * dy_p
    half_w = np.interp(along, [-10, 0, 44, 102, 148, 174, 188], [0, 42, 58, 66, 56, 28, 0])
    pect_mask = (
        np_smoothstep(-4.0, 14.0, half_w - np.abs(perp))
        * np_smoothstep(-8.0, 10.0, along)
        * np_smoothstep(188.0, 158.0, along)
        * np_smoothstep(764.0, 744.0, x)
    )
    repaired = rgb.copy()
    mean_rgb = repaired.mean(axis=-1, keepdims=True)
    vivid = np.clip(mean_rgb + (repaired - mean_rgb) * 1.24, 0.0, 1.0)
    repaired = repaired + (vivid - repaired) * (0.56 * pect_mask[:, :, None])
    return repaired, pect_patch


def build_fins(alpha: np.ndarray, sections: np.ndarray, flank_radius_at):
    def median_root(edge, end_x: float, col: int, inset: float):
        root = []
        for i, (xv, _) in enumerate(edge):
            px = xv + (end_x - xv) * (i / max(1, len(edge) - 1)) ** 2.1
            root.append((px, float(np.interp(px, sections[:, 0], sections[:, col])) + inset))
        return root

    # 1. Iconic tufted spiny-to-soft dorsal fin (x = 780..280)
    dorsal = sample_contour_top(alpha, list(range(778, 290, -14)) + [282], inset=2.0, y_max=376)
    dorsal += [(286.0, 344.0), (314.0, 372.0), (366.0, 366.0)]

    # 2. Spiny-to-soft scalloped anal fin (x = 514..298)
    anal = sample_contour_bot(alpha, list(range(512, 306, -16)) + [298], inset=2.0, y_min=492)
    anal += [(302.0, 538.0), (328.0, 502.0), (378.0, 506.0)]

    # 3. Clean shallow-emarginate fan caudal fin (x = 224..51)
    caudal_top = []
    for xv in [224, 198, 170, 142, 114, 86, 62]:
        b = sample_band_bounds(alpha, xv, 286, 564)
        if b:
            caudal_top.append((float(xv), b[0] + 2.0))
    caudal_back = []
    for yv in range(306, 542, 16):
        rxs = np.where(alpha[yv, :105] > 0.5)[0]
        if len(rxs):
            caudal_back.append((float(rxs[0]) + 2.0, float(yv)))
    caudal_bot = []
    for xv in [64, 88, 116, 144, 172, 200, 224]:
        b = sample_band_bounds(alpha, xv, 286, 564)
        if b:
            caudal_bot.append((float(xv), b[1] - 2.0))
    caudal = caudal_top + caudal_back + caudal_bot

    # 4. Prominent perching paired pelvic fins (x = 736..616, y = 532..652)
    pelvic = [
        (736.0, 536.0), (722.0, 576.0), (696.0, 614.0), (656.0, 644.0),
        (618.0, 652.0), (620.0, 610.0), (618.0, 566.0), (648.0, 538.0),
    ]
    pelvic_root = [(732.0 - 11.0 * i, 532.0) for i in range(len(pelvic))]

    # 5. Broad fan-shaped coral-perching pectoral paddles
    paddle = [
        (756.0, 414.0), (702.0, 398.0), (648.0, 396.0), (604.0, 416.0), (590.0, 456.0),
        (602.0, 498.0), (640.0, 530.0), (688.0, 538.0), (736.0, 526.0), (762.0, 498.0),
    ]
    pect_root = [(760.0 - 0.5 * i, 420.0 + 8.6 * i) for i in range(len(paddle))]
    pect_root_r = [flank_radius_at(rx, ry) - 0.002 for (rx, ry) in pect_root]

    return [
        FinFanSpec(
            root=median_root(dorsal, 344.0, 1, 14.0),
            edge=dorsal,
            thickness=0.0066,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0022,
            ripple_freq=math.pi,
        ),
        FinFanSpec(
            root=median_root(anal, 348.0, 2, -14.0),
            edge=anal,
            thickness=0.0064,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0022,
            ripple_freq=2.8,
        ),
        FinFanSpec(
            root=[(218.0, 372.0 + 114.0 * i / max(1, len(caudal) - 1)) for i in range(len(caudal))],
            edge=caudal,
            thickness=0.0060,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0020,
            ripple_freq=math.pi,
        ),
        FinFanSpec(
            root=pelvic_root,
            edge=pelvic,
            thickness=0.0048,
            base_fn=lambda f, j: 0.028 + 0.056 * f,
            paired=True,
            ripple_amp=0.0016,
        ),
        FinFanSpec(
            root=pect_root,
            edge=paddle,
            thickness=0.0034,
            base_fn=lambda f, j: pect_root_r[j] + 0.016 * math.sqrt(max(0.0, f)) + (0.098 - 0.022 * ((j - 4.5) / 5.5) ** 2) * (f ** 1.06),
            paired=True,
            paddle=True,
            ripple_amp=0.0016,
        ),
    ]


SPEC = StudioFishSpec(
    species_id="longnose-hawkfish",
    display_name="Longnose Hawkfish",
    scientific_name="Oxycirrhites typus",
    builder_file=Path(__file__),
    profile_path=REPO_ROOT / "docs/asset-evidence/aq196/originals/longnose-hawkfish.png",
    profile_source_url="https://github.com/ryantrappy/aquarium-homepage/blob/main/docs/asset-evidence/aq196/originals/longnose-hawkfish.png",
    scratch_dir=SCRATCH_DIR,
    swim_clip_name="longnose_hawkfish_perch_swim",
    attribution="Original $0 sculpted, rigged, and animated Longnose hawkfish (Oxycirrhites typus) authored in Blender 5.2.3 LTS with PBR maps derived from the original AQ-196 studio profile.",
    x_tail=51.0,
    x_snout=1153.0,
    y_min_ref=160.0,
    y_max_ref=653.0,
    cy=408.0,
    eye_x=936.0,
    eye_y=385.0,
    eye_rx=34.0,
    eye_ry=34.0,
    eye_dome=0.018,
    eye_cornea_rough=0.07,
    # Elongated forceps snout + sleek perch-ready cirrhitid torso
    sections_snout_to_tail=[
        (1153, 392, 424, 0.004),
        (1125, 386, 434, 0.018),
        (1088, 380, 444, 0.032),
        (1044, 372, 456, 0.050),
        (996,  358, 474, 0.072),
        (946,  346, 492, 0.098),
        (896,  330, 508, 0.122),
        (842,  310, 522, 0.142),
        (780,  294, 534, 0.156),
        (708,  290, 538, 0.162),
        (628,  298, 536, 0.156),
        (544,  316, 526, 0.140),
        (462,  340, 514, 0.118),
        (384,  362, 500, 0.092),
        (314,  376, 488, 0.064),
        (254,  380, 482, 0.038),
        (216,  374, 486, 0.014),
    ],
    flank_pow=0.82,
    belly_flatness=0.10,
    seam_xs=[216.0, 910.0, 1005.0, 1085.0, 1153.0],
    seam_ys=[428.0, 442.0, 434.0, 422.0, 408.0],
    mouth_open_x=1098.0,
    jaw_start_x=1042.0,
    jaw_pivot_xy=(1035.0, 456.0),
    operc_pivot_xy=(812.0, 424.0),
    operc_x_range=(776.0, 868.0),
    operc_edge_x=788.0,
    operc_y_range=(348.0, 504.0),
    pect_root_xy=(756.0, 468.0),
    pect_box=(390, 548, 584, 774),
    pect_alpha=0.72,
    pect_tail_delta=(0.10, 0.22, 0.02),
    spine_amps_deg=[-0.6, 0.9, 2.8, 7.2, 14.0, 21.5],
    pect_sweep_base_deg=10.0,
    pect_sweep_amp_deg=26.0,
    pect_feather_deg=14.0,
    reconstruct_flank_and_pectoral=reconstruct_flank_and_pectoral,
    build_fins=build_fins,
    normal_strength=0.78,
    head_cam_loc=(-1.74, -1.55, 0.16),
    head_cam_target=(0.0, -0.32, 0.0),
)

if __name__ == "__main__":
    build_studio_fish(SPEC)
