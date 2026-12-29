"""Original $0 Blender 5.2.3 LTS Builder: McCosker's Flasher Wrasse (`mccoskers-flasher-wrasse`).

Species: Paracheilinus mccoskeri (McCosker's flasher wrasse).
FishBase max: 7.5 cm (3.0 in) TL. Project render target: 2.75 in.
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
)

SCRATCH_DIR = Path("/Users/ryantrapp/.gemini/antigravity/brain/79583674-1c7c-4745-bb40-da246c49696a/scratch/aq191-debug")


def reconstruct_flank_and_pectoral(rgb: np.ndarray, alpha: np.ndarray, x: np.ndarray, y: np.ndarray):
    # Pectoral box: y in [368, 512] (144px), x in [668, 878] (210px)
    # 1. Translucent peach-coral rowing labrid pectoral paddle with golden fin rays
    pect_patch = rgb[368:512, 668:878].copy()
    py, px = np.mgrid[:144, :210]
    ang = np.arctan2(py - 84.0, px - 198.0)
    rays = 0.5 + 0.5 * np.sin(ang * 42.0)
    coral_tint = np.array([0.96, 0.56, 0.34], dtype=np.float32)
    pect_patch = np.clip(
        0.68 * pect_patch + 0.32 * coral_tint[None, None, :] * (0.90 + 0.16 * rays[:, :, None]),
        0.0,
        1.0,
    )

    # 2. The vibrant red-orange scales & electric-blue stripes read through the translucent pectoral;
    #    restore rich flank contrast and suppress pale pectoral ray sheen underneath.
    dx_p = x - 868.0
    dy_p = y - 458.0
    along = -0.96 * dx_p - 0.28 * dy_p
    perp = 0.28 * dx_p - 0.96 * dy_p
    half_w = np.interp(along, [-12, 0, 44, 108, 162, 192, 206], [0, 30, 44, 52, 44, 24, 0])
    pect_veil = (
        np_smoothstep(-4.0, 14.0, half_w - np.abs(perp))
        * np_smoothstep(-8.0, 10.0, along)
        * np_smoothstep(206.0, 178.0, along)
        * np_smoothstep(874.0, 854.0, x)
    )
    repaired = rgb.copy()
    mean_rgb = repaired.mean(axis=-1, keepdims=True)
    vivid = np.clip(mean_rgb + (repaired - mean_rgb) * 1.24, 0.0, 1.0) * 0.94
    repaired = repaired + (vivid - repaired) * (0.52 * pect_veil[:, :, None])
    return repaired, pect_patch


def build_fins(alpha: np.ndarray, sections: np.ndarray, flank_radius_at):
    def median_root(edge, end_x: float, col: int, inset: float):
        root = []
        for i, (xv, _) in enumerate(edge):
            px = xv + (end_x - xv) * (i / max(1, len(edge) - 1)) ** 2.1
            root.append((px, float(np.interp(px, sections[:, 0], sections[:, col])) + inset))
        return root

    # 1a. Continuous spiny-to-soft dorsal sail (y >= 178 so the tall flashing dorsal filament
    #     is modeled separately with zero empty-air triangles behind its notch!)
    dorsal_main = []
    for xv in list(range(864, 566, -18)):
        b = sample_band_bounds(alpha, xv, 176, 305)
        if b:
            dorsal_main.append((float(xv), b[0] + 2.0))
    dorsal_main += [(554.0, 194.0), (528.0, 192.0), (502.0, 188.0)]
    for xv in list(range(484, 272, -18)) + [266]:
        b = sample_band_bounds(alpha, xv, 184, 372)
        if b:
            dorsal_main.append((float(xv), b[0] + 2.0))
    dorsal_main += [(266.0, 314.0), (294.0, 354.0), (336.0, 368.0)]

    # 1b. Iconic sweeping dorsal display filament (x = 574 -> 348, y = 188 -> 57) seated flush into dorsal crest
    dorsal_filament = [
        (574.0, 188.0), (534.0, 146.0), (484.0, 112.0), (432.0, 86.0), (384.0, 68.0), (348.0, 57.0),
    ]
    dorsal_filament_root = [
        (556.0, 194.0), (506.0, 188.0), (486.0, 136.0), (438.0, 100.0), (388.0, 74.0), (354.0, 60.0),
    ]

    # 2. Vivid crimson-orange & electric-blue striped anal fin (y clamped strictly to [518, 672]
    #    so the overhanging elongated pelvic streamer below y = 690 at x ~ 620..640 is NEVER grabbed!)
    anal = [(636.0, 574.0), (620.0, 624.0)]
    for xv in list(range(602, 278, -18)) + [270]:
        b = sample_band_bounds(alpha, xv, 518, 672)
        if b:
            anal.append((float(xv), b[1] - 2.0))
    anal += [(268.0, 588.0), (296.0, 536.0), (342.0, 518.0)]

    # 3. Rounded fan caudal fin with iridescent violet-blue submarginal band
    caudal_top = []
    for xv in [254, 226, 198, 170, 144, 120, 98]:
        b = sample_band_bounds(alpha, xv, 290, 615)
        if b:
            caudal_top.append((float(xv), b[0] + 2.0))
    caudal_back = []
    for yv in range(324, 584, 16):
        rxs = np.where(alpha[yv, :130] > 0.5)[0]
        if len(rxs):
            caudal_back.append((float(rxs[0]) + 2.0, float(yv)))
    caudal_bot = []
    for xv in [100, 122, 148, 176, 204, 230, 254]:
        b = sample_band_bounds(alpha, xv, 290, 615)
        if b:
            caudal_bot.append((float(xv), b[1] - 2.0))
    caudal = caudal_top + caudal_back + caudal_bot

    # 4. Sweeping crimson-and-electric-blue elongated paired pelvic streamers
    pelvic = [
        (850.0, 570.0), (816.0, 626.0), (770.0, 678.0), (714.0, 720.0),
        (634.0, 754.0), (682.0, 704.0), (618.0, 712.0), (680.0, 660.0),
        (718.0, 610.0), (754.0, 574.0),
    ]
    pelvic_root = [(844.0 - 11.5 * i, 566.0) for i in range(len(pelvic))]

    # 5. Translucent coral-peach rowing pectoral paddles seated flush on flank
    paddle = [
        (868.0, 434.0), (812.0, 404.0), (750.0, 382.0), (696.0, 382.0), (674.0, 412.0),
        (684.0, 452.0), (726.0, 488.0), (786.0, 504.0), (844.0, 502.0), (872.0, 484.0),
    ]
    pect_root = [(870.0 - 0.5 * i, 438.0 + 5.2 * i) for i in range(len(paddle))]
    pect_root_r = [flank_radius_at(rx, ry) - 0.002 for (rx, ry) in pect_root]

    return [
        FinFanSpec(
            root=median_root(dorsal_main, 326.0, 1, 14.0),
            edge=dorsal_main,
            thickness=0.0064,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0024,
            ripple_freq=math.pi,
        ),
        FinFanSpec(
            root=dorsal_filament_root,
            edge=dorsal_filament,
            thickness=0.0046,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0018,
            ripple_freq=2.6,
        ),
        FinFanSpec(
            root=median_root(anal, 336.0, 2, -14.0),
            edge=anal,
            thickness=0.0064,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0024,
            ripple_freq=2.8,
        ),
        FinFanSpec(
            root=[(250.0, 368.0 + 160.0 * i / max(1, len(caudal) - 1)) for i in range(len(caudal))],
            edge=caudal,
            thickness=0.0058,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0018,
            ripple_freq=math.pi,
        ),
        FinFanSpec(
            root=pelvic_root,
            edge=pelvic,
            thickness=0.0042,
            base_fn=lambda f, j: 0.022 + 0.040 * f,
            paired=True,
            ripple_amp=0.0016,
        ),
        FinFanSpec(
            root=pect_root,
            edge=paddle,
            thickness=0.0030,
            base_fn=lambda f, j: pect_root_r[j] + 0.014 * math.sqrt(max(0.0, f)) + (0.088 - 0.020 * ((j - 4.5) / 5.5) ** 2) * (f ** 1.08),
            paired=True,
            paddle=True,
            ripple_amp=0.0016,
        ),
    ]


SPEC = StudioFishSpec(
    species_id="mccoskers-flasher-wrasse",
    display_name="McCosker's Flasher Wrasse",
    scientific_name="Paracheilinus mccoskeri",
    builder_file=Path(__file__),
    profile_path=REPO_ROOT / "docs/asset-evidence/aq191/originals/mccoskers-flasher-wrasse.png",
    profile_source_url="https://github.com/ryantrappy/aquarium-homepage/blob/main/docs/asset-evidence/aq191/originals/mccoskers-flasher-wrasse.png",
    scratch_dir=SCRATCH_DIR,
    swim_clip_name="mccoskers_flasher_wrasse_swim",
    attribution="Original $0 sculpted, rigged, and animated McCosker's flasher wrasse (Paracheilinus mccoskeri) authored in Blender 5.2.3 LTS with PBR maps derived from the original AQ-191 studio profile.",
    x_tail=56.0,
    x_snout=1147.0,
    y_min_ref=57.0,
    y_max_ref=756.0,
    cy=434.0,
    eye_x=1037.0,
    eye_y=410.0,
    eye_rx=34.0,
    eye_ry=33.0,
    eye_dome=0.015,
    eye_cornea_rough=0.08,
    # Sleek tapered flasher-wrasse torso with electric-blue longitudinal flank lines
    sections_snout_to_tail=[
        (1147, 440, 464, 0.002),
        (1124, 404, 480, 0.028),
        (1094, 378, 496, 0.058),
        (1056, 356, 514, 0.088),
        (1010, 336, 532, 0.114),
        (956,  316, 550, 0.136),
        (896,  298, 566, 0.152),
        (828,  288, 574, 0.162),
        (752,  290, 574, 0.164),
        (672,  298, 568, 0.158),
        (588,  310, 558, 0.146),
        (504,  328, 540, 0.128),
        (420,  346, 524, 0.104),
        (344,  366, 512, 0.078),
        (284,  374, 514, 0.042),
        (246,  368, 526, 0.012),
    ],
    flank_pow=0.84,
    seam_xs=[246.0, 900.0, 1020.0, 1094.0, 1147.0],
    seam_ys=[444.0, 452.0, 458.0, 468.0, 448.0],
    mouth_open_x=1094.0,
    jaw_start_x=1068.0,
    jaw_pivot_xy=(1084.0, 480.0),
    operc_pivot_xy=(902.0, 448.0),
    operc_x_range=(876.0, 966.0),
    operc_edge_x=892.0,
    operc_y_range=(368.0, 538.0),
    pect_root_xy=(868.0, 460.0),
    pect_box=(368, 512, 668, 878),
    pect_alpha=0.66,
    spine_amps_deg=[-0.8, 1.0, 3.2, 8.2, 15.6, 23.5],
    pect_sweep_amp_deg=30.0,
    pect_feather_deg=18.0,
    reconstruct_flank_and_pectoral=reconstruct_flank_and_pectoral,
    build_fins=build_fins,
    head_cam_loc=(-1.72, -1.55, 0.14),
    head_cam_target=(0.0, -0.36, 0.0),
)

if __name__ == "__main__":
    build_studio_fish(SPEC)
