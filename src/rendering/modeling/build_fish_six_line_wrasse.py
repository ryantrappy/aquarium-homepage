"""Original $0 Blender 5.2.3 LTS Builder: Six-Line Wrasse (`six-line-wrasse`).

Species: Pseudocheilinus hexataenia (Sixline wrasse / Pyjama wrasse).
FishBase max: 10 cm (3.9 in) TL. Project render target: 3.0 in.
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

SCRATCH_DIR = Path("/Users/ryantrapp/.gemini/antigravity/brain/79583674-1c7c-4745-bb40-da246c49696a/scratch/aq192-debug")


def reconstruct_flank_and_pectoral(rgb: np.ndarray, alpha: np.ndarray, x: np.ndarray, y: np.ndarray):
    # Pectoral box: y in [356, 504] (148px), x in [662, 862] (200px)
    # 1. Nearly crystal-clear honey-amber rowing labrid pectoral paddle
    pect_patch = rgb[356:504, 662:862].copy()
    py, px = np.mgrid[:148, :200]
    ang = np.arctan2(py - 84.0, px - 188.0)
    rays = 0.5 + 0.5 * np.sin(ang * 42.0)
    amber_tint = np.array([0.88, 0.72, 0.36], dtype=np.float32)
    pect_patch = np.clip(
        0.68 * pect_patch + 0.32 * amber_tint[None, None, :] * (0.90 + 0.16 * rays[:, :, None]),
        0.0,
        1.0,
    )

    # 2. The iconic horizontal fiery-orange & indigo-violet stripes show straight through the
    #    translucent pectoral; restore crisp contrast and suppress warm pectoral veil over the flank.
    dx_p = x - 848.0
    dy_p = y - 442.0
    along = -0.95 * dx_p - 0.30 * dy_p
    perp = 0.30 * dx_p - 0.95 * dy_p
    half_w = np.interp(along, [-12, 0, 44, 102, 152, 180, 194], [0, 30, 44, 52, 44, 24, 0])
    pect_veil = (
        np_smoothstep(-4.0, 14.0, half_w - np.abs(perp))
        * np_smoothstep(-8.0, 10.0, along)
        * np_smoothstep(194.0, 166.0, along)
        * np_smoothstep(852.0, 832.0, x)
    )
    repaired = rgb.copy()
    mean_rgb = repaired.mean(axis=-1, keepdims=True)
    vivid = np.clip(mean_rgb + (repaired - mean_rgb) * 1.28, 0.0, 1.0) * 0.94
    repaired = repaired + (vivid - repaired) * (0.58 * pect_veil[:, :, None])
    return repaired, pect_patch


def build_fins(alpha: np.ndarray, sections: np.ndarray, flank_radius_at):
    def median_root(edge, end_x: float, col: int, inset: float):
        root = []
        for i, (xv, _) in enumerate(edge):
            px = xv + (end_x - xv) * (i / max(1, len(edge) - 1)) ** 2.1
            root.append((px, float(np.interp(px, sections[:, 0], sections[:, col])) + inset))
        return root

    # 1. Continuous spiny-to-soft serrated dorsal fin (x = 842..278)
    dorsal = sample_contour_top(alpha, list(range(838, 288, -18)) + [280], inset=2.0, y_max=332)
    dorsal += [(282.0, 292.0), (312.0, 324.0), (360.0, 322.0)]

    # 2. Spiny-to-soft orange-and-indigo anal fin (x = 584..282)
    anal = sample_contour_bot(alpha, list(range(580, 294, -18)) + [284], inset=2.0, y_min=498)
    anal += [(284.0, 540.0), (314.0, 508.0), (358.0, 508.0)]

    # 3. Diagnostic emerald-mint rounded fan caudal fin
    caudal_top = []
    for xv in [248, 222, 194, 166, 138, 110, 84]:
        b = sample_band_bounds(alpha, xv, 266, 562)
        if b:
            caudal_top.append((float(xv), b[0] + 2.0))
    caudal_back = []
    for yv in range(296, 536, 16):
        rxs = np.where(alpha[yv, :115] > 0.5)[0]
        if len(rxs):
            caudal_back.append((float(rxs[0]) + 2.0, float(yv)))
    caudal_bot = []
    for xv in [86, 112, 140, 168, 196, 224, 248]:
        b = sample_band_bounds(alpha, xv, 266, 562)
        if b:
            caudal_bot.append((float(xv), b[1] - 2.0))
    caudal = caudal_top + caudal_back + caudal_bot

    # 4. Pointed translucent amber-violet paired pelvic fins (x = 834..684)
    pelvic = [
        (832.0, 566.0), (806.0, 616.0), (768.0, 656.0), (722.0, 676.0),
        (686.0, 684.0), (700.0, 638.0), (708.0, 594.0), (744.0, 568.0),
    ]
    pelvic_root = [(826.0 - 11.5 * i, 562.0) for i in range(len(pelvic))]

    # 5. Translucent rowing labrid pectoral paddles seated flush on shoulder
    paddle = [
        (848.0, 418.0), (796.0, 386.0), (740.0, 366.0), (688.0, 368.0), (668.0, 400.0),
        (680.0, 444.0), (724.0, 482.0), (782.0, 496.0), (834.0, 488.0), (854.0, 466.0),
    ]
    pect_root = [(850.0 - 0.5 * i, 422.0 + 5.2 * i) for i in range(len(paddle))]
    pect_root_r = [flank_radius_at(rx, ry) - 0.002 for (rx, ry) in pect_root]

    return [
        FinFanSpec(
            root=median_root(dorsal, 336.0, 1, 14.0),
            edge=dorsal,
            thickness=0.0066,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0024,
            ripple_freq=math.pi,
        ),
        FinFanSpec(
            root=median_root(anal, 342.0, 2, -14.0),
            edge=anal,
            thickness=0.0066,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0024,
            ripple_freq=2.8,
        ),
        FinFanSpec(
            root=[(242.0, 326.0 + 174.0 * i / max(1, len(caudal) - 1)) for i in range(len(caudal))],
            edge=caudal,
            thickness=0.0060,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0020,
            ripple_freq=math.pi,
        ),
        FinFanSpec(
            root=pelvic_root,
            edge=pelvic,
            thickness=0.0042,
            base_fn=lambda f, j: 0.024 + 0.044 * f,
            paired=True,
            ripple_amp=0.0014,
        ),
        FinFanSpec(
            root=pect_root,
            edge=paddle,
            thickness=0.0030,
            base_fn=lambda f, j: pect_root_r[j] + 0.014 * math.sqrt(max(0.0, f)) + (0.090 - 0.020 * ((j - 4.5) / 5.5) ** 2) * (f ** 1.08),
            paired=True,
            paddle=True,
            ripple_amp=0.0016,
        ),
    ]


SPEC = StudioFishSpec(
    species_id="six-line-wrasse",
    display_name="Six-Line Wrasse",
    scientific_name="Pseudocheilinus hexataenia",
    builder_file=Path(__file__),
    profile_path=REPO_ROOT / "docs/asset-evidence/aq192/originals/six-line-wrasse.png",
    profile_source_url="https://github.com/ryantrappy/aquarium-homepage/blob/main/docs/asset-evidence/aq192/originals/six-line-wrasse.png",
    scratch_dir=SCRATCH_DIR,
    swim_clip_name="six_line_wrasse_labriform_swim",
    attribution="Original $0 sculpted, rigged, and animated Six-line wrasse (Pseudocheilinus hexataenia) authored in Blender 5.2.3 LTS with PBR maps derived from the original AQ-192 studio profile.",
    x_tail=53.0,
    x_snout=1154.0,
    y_min_ref=143.0,
    y_max_ref=686.0,
    cy=408.0,
    eye_x=1020.0,
    eye_y=378.0,
    eye_rx=39.0,
    eye_ry=38.0,
    eye_dome=0.016,
    eye_cornea_rough=0.08,
    # Sleek tapered pointed-snout reef wrasse with six bright orange stripes over indigo-violet scales
    sections_snout_to_tail=[
        (1154, 404, 422, 0.002),
        (1128, 380, 452, 0.028),
        (1094, 354, 474, 0.058),
        (1052, 326, 494, 0.088),
        (1004, 298, 514, 0.116),
        (948,  270, 536, 0.140),
        (884,  248, 556, 0.158),
        (810,  234, 566, 0.168),
        (728,  232, 570, 0.170),
        (640,  240, 568, 0.164),
        (552,  256, 558, 0.150),
        (464,  280, 540, 0.130),
        (384,  308, 516, 0.104),
        (318,  330, 496, 0.076),
        (268,  336, 490, 0.044),
        (238,  326, 500, 0.014),
    ],
    flank_pow=0.84,
    seam_xs=[238.0, 900.0, 1020.0, 1094.0, 1154.0],
    seam_ys=[412.0, 424.0, 428.0, 430.0, 412.0],
    mouth_open_x=1098.0,
    jaw_start_x=1068.0,
    jaw_pivot_xy=(1086.0, 448.0),
    operc_pivot_xy=(874.0, 416.0),
    operc_x_range=(846.0, 944.0),
    operc_edge_x=858.0,
    operc_y_range=(336.0, 508.0),
    pect_root_xy=(848.0, 444.0),
    pect_box=(356, 504, 662, 862),
    pect_alpha=0.62,
    spine_amps_deg=[-0.8, 1.0, 3.0, 7.8, 15.0, 23.0],
    pect_sweep_amp_deg=32.0,
    pect_feather_deg=18.0,
    reconstruct_flank_and_pectoral=reconstruct_flank_and_pectoral,
    build_fins=build_fins,
    head_cam_loc=(-1.72, -1.55, 0.14),
    head_cam_target=(0.0, -0.36, 0.0),
)

if __name__ == "__main__":
    build_studio_fish(SPEC)
