"""Original $0 Blender 5.2.3 LTS Builder: Yellow Watchman Goby (`yellow-watchman-goby`).

Species: Cryptocentrus cinctus (Yellow prawn-goby / Yellow watchman goby).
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
    # Pectoral box: y in [380, 560] (180px), x in [620, 862] (242px)
    # 1. Translucent honey-gold rowing goby pectoral paddle with fine rays
    pect_patch = rgb[380:560, 620:862].copy()
    py, px = np.mgrid[:180, :242]
    ang = np.arctan2(py - 84.0, px - 228.0)
    rays = 0.5 + 0.5 * np.sin(ang * 44.0)
    gold_tint = np.array([0.92, 0.78, 0.28], dtype=np.float32)
    pect_patch = np.clip(
        0.74 * pect_patch + 0.26 * gold_tint[None, None, :] * (0.90 + 0.16 * rays[:, :, None]),
        0.0,
        1.0,
    )

    # 2. Reconstruct warm golden-ochre scaled flank cleanly underneath the large goby pectoral
    src_y = np.clip(y - 98, 296, 392).astype(np.int32)
    src_x = np.clip(x - 10, 608, 840).astype(np.int32)
    reconstructed = rgb[src_y, src_x].copy()
    belly_t = np_smoothstep(480.0, 542.0, y)
    warm_belly = np.array([0.82, 0.72, 0.24], dtype=np.float32)
    reconstructed = np.clip(
        reconstructed * (1.0 - 0.30 * belly_t[:, :, None]) + warm_belly[None, None, :] * (0.30 * belly_t[:, :, None]),
        0.0,
        1.0,
    )
    socket = np.exp(-((x - 844.0) / 22.0) ** 2 - ((y - 456.0) / 24.0) ** 2)
    reconstructed *= (1.0 - 0.12 * socket[:, :, None])

    dx_p = x - 846.0
    dy_p = y - 462.0
    along = -0.98 * dx_p + 0.16 * dy_p
    perp = -0.16 * dx_p - 0.98 * dy_p
    half_w = np.interp(along, [-12, 0, 48, 118, 178, 212, 226], [0, 48, 66, 78, 68, 36, 0])
    pect_mask = (
        np_smoothstep(-4.0, 14.0, half_w - np.abs(perp))
        * np_smoothstep(-8.0, 10.0, along)
        * np_smoothstep(226.0, 196.0, along)
        * np_smoothstep(852.0, 832.0, x)
    )
    out_rgb = rgb + (reconstructed - rgb) * (0.82 * pect_mask[:, :, None])
    return out_rgb, pect_patch


def build_fins(alpha: np.ndarray, sections: np.ndarray, flank_radius_at):
    def median_root(edge, end_x: float, col: int, inset: float):
        root = []
        for i, (xv, _) in enumerate(edge):
            px = xv + (end_x - xv) * (i / max(1, len(edge) - 1)) ** 2.1
            root.append((px, float(np.interp(px, sections[:, 0], sections[:, col])) + inset))
        return root

    # 1. Tall scalloped blue-spotted 1st dorsal sail (x = 824..606)
    dorsal1 = [(824.0, 280.0), (824.0, 216.0)]
    for xv in list(range(812, 616, -16)) + [612]:
        b = sample_band_bounds(alpha, xv, 136, 300)
        if b:
            dorsal1.append((float(xv), b[0] + 2.0))
    dorsal1 += [(608.0, 286.0)]

    # 2. Long swept blue-spotted 2nd dorsal fin (x = 598..266)
    dorsal2 = []
    for xv in list(range(594, 276, -18)) + [268]:
        b = sample_band_bounds(alpha, xv, 194, 364)
        if b:
            dorsal2.append((float(xv), b[0] + 2.0))
    dorsal2 += [(274.0, 326.0), (304.0, 354.0), (350.0, 362.0)]

    # 3. Broad rounded golden anal fin (x = 588..282)
    anal = sample_contour_bot(alpha, list(range(584, 294, -18)) + [284], inset=2.0, y_min=492)
    anal += [(286.0, 540.0), (316.0, 504.0), (364.0, 496.0)]

    # 4. Broad rounded golden fan caudal fin
    caudal_top = []
    for xv in [248, 222, 194, 166, 138, 112, 88]:
        b = sample_band_bounds(alpha, xv, 310, 566)
        if b:
            caudal_top.append((float(xv), b[0] + 2.0))
    caudal_back = []
    for yv in range(342, 536, 16):
        rxs = np.where(alpha[yv, :120] > 0.5)[0]
        if len(rxs):
            caudal_back.append((float(rxs[0]) + 2.0, float(yv)))
    caudal_bot = []
    for xv in [90, 114, 142, 170, 198, 224, 248]:
        b = sample_band_bounds(alpha, xv, 310, 566)
        if b:
            caudal_bot.append((float(xv), b[1] - 2.0))
    caudal = caudal_top + caudal_back + caudal_bot

    # 5. Broad benthic paired pelvic cup fins
    pelvic = [
        (874.0, 548.0), (874.0, 596.0), (856.0, 636.0), (824.0, 662.0),
        (780.0, 670.0), (728.0, 666.0), (686.0, 650.0), (702.0, 608.0),
        (742.0, 574.0), (792.0, 552.0),
    ]
    pelvic_root = [(868.0 - 11.0 * i, 542.0) for i in range(len(pelvic))]

    # 6. Broad rounded honey-gold rowing pectoral paddles seated flush on wide benthic shoulder
    paddle = [
        (844.0, 404.0), (784.0, 390.0), (718.0, 392.0), (664.0, 412.0), (632.0, 448.0),
        (628.0, 488.0), (656.0, 528.0), (704.0, 550.0), (762.0, 554.0), (814.0, 536.0),
        (848.0, 500.0),
    ]
    pect_root = [(848.0 - 0.5 * i, 412.0 + 8.4 * i) for i in range(len(paddle))]
    pect_root_r = [flank_radius_at(rx, ry) - 0.002 for (rx, ry) in pect_root]

    return [
        FinFanSpec(
            root=median_root(dorsal1, 610.0, 1, 14.0),
            edge=dorsal1,
            thickness=0.0068,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0024,
            ripple_freq=2.6,
        ),
        FinFanSpec(
            root=median_root(dorsal2, 326.0, 1, 14.0),
            edge=dorsal2,
            thickness=0.0068,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0024,
            ripple_freq=math.pi,
        ),
        FinFanSpec(
            root=median_root(anal, 342.0, 2, -14.0),
            edge=anal,
            thickness=0.0068,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0022,
            ripple_freq=2.8,
        ),
        FinFanSpec(
            root=[(244.0, 356.0 + 144.0 * i / max(1, len(caudal) - 1)) for i in range(len(caudal))],
            edge=caudal,
            thickness=0.0064,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0020,
            ripple_freq=math.pi,
        ),
        FinFanSpec(
            root=pelvic_root,
            edge=pelvic,
            thickness=0.0052,
            base_fn=lambda f, j: 0.036 + 0.072 * f,
            paired=True,
            ripple_amp=0.0018,
        ),
        FinFanSpec(
            root=pect_root,
            edge=paddle,
            thickness=0.0034,
            base_fn=lambda f, j: pect_root_r[j] + 0.016 * math.sqrt(max(0.0, f)) + (0.108 - 0.024 * ((j - 5) / 6.0) ** 2) * (f ** 1.06),
            paired=True,
            paddle=True,
            ripple_amp=0.0016,
        ),
    ]


SPEC = StudioFishSpec(
    species_id="yellow-watchman-goby",
    display_name="Yellow Watchman Goby",
    scientific_name="Cryptocentrus cinctus",
    builder_file=Path(__file__),
    profile_path=REPO_ROOT / "docs/asset-evidence/aq192/originals/yellow-watchman-goby.png",
    profile_source_url="https://github.com/ryantrappy/aquarium-homepage/blob/main/docs/asset-evidence/aq192/originals/yellow-watchman-goby.png",
    scratch_dir=SCRATCH_DIR,
    swim_clip_name="watchman_goby_benthic_swim",
    attribution="Original $0 sculpted, rigged, and animated Yellow watchman goby (Cryptocentrus cinctus) authored in Blender 5.2.3 LTS with PBR maps derived from the original AQ-192 studio profile.",
    x_tail=50.0,
    x_snout=1155.0,
    y_min_ref=139.0,
    y_max_ref=672.0,
    cy=415.0,
    eye_x=1039.0,
    eye_y=343.0,
    eye_rx=39.0,
    eye_ry=38.0,
    eye_dome=0.020,
    eye_cornea_rough=0.08,
    # Plump, slightly flat-bellied benthic prawn-goby body with prominent cheek and elevated eye
    sections_snout_to_tail=[
        (1155, 412, 444, 0.004),
        (1132, 360, 474, 0.052),
        (1098, 326, 494, 0.106),
        (1056, 290, 510, 0.156),
        (1004, 292, 520, 0.194),
        (946,  286, 532, 0.214),
        (880,  280, 540, 0.222),
        (804,  284, 544, 0.218),
        (720,  294, 540, 0.204),
        (630,  304, 532, 0.184),
        (540,  320, 522, 0.158),
        (452,  340, 510, 0.130),
        (372,  358, 496, 0.100),
        (306,  366, 488, 0.068),
        (260,  362, 494, 0.036),
        (238,  354, 502, 0.012),
    ],
    flank_pow=0.78,
    belly_flatness=0.14,
    seam_xs=[238.0, 960.0, 1036.0, 1084.0, 1155.0],
    seam_ys=[428.0, 466.0, 474.0, 434.0, 422.0],
    mouth_open_x=1094.0,
    jaw_start_x=1052.0,
    jaw_pivot_xy=(1054.0, 484.0),
    operc_pivot_xy=(878.0, 424.0),
    operc_x_range=(848.0, 948.0),
    operc_edge_x=862.0,
    operc_y_range=(344.0, 506.0),
    pect_root_xy=(844.0, 456.0),
    pect_box=(380, 560, 620, 862),
    pect_alpha=0.68,
    pect_tail_delta=(0.11, 0.24, 0.03),
    spine_amps_deg=[-0.7, 0.9, 2.8, 7.0, 13.8, 21.0],
    pect_sweep_base_deg=8.0,
    pect_sweep_amp_deg=28.0,
    pect_feather_deg=16.0,
    reconstruct_flank_and_pectoral=reconstruct_flank_and_pectoral,
    build_fins=build_fins,
    normal_strength=0.76,
    head_cam_loc=(-1.74, -1.55, 0.18),
    head_cam_target=(0.0, -0.35, 0.0),
)

if __name__ == "__main__":
    build_studio_fish(SPEC)
