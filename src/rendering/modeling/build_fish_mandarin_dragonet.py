"""Original $0 Blender 5.2.3 LTS Builder: Mandarin Dragonet (`mandarin-dragonet`).

Species: Synchiropus splendidus (Psychedelic Mandarin dragonet).
FishBase max: 7 cm (2.8 in) TL. Project render target: 2.5 in.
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

SCRATCH_DIR = Path("/Users/ryantrapp/.gemini/antigravity/brain/79583674-1c7c-4745-bb40-da246c49696a/scratch/aq169-debug")


def reconstruct_flank_and_pectoral(rgb: np.ndarray, alpha: np.ndarray, x: np.ndarray, y: np.ndarray):
    # Pectoral box: y in [340, 568] (228px), x in [596, 832] (236px)
    # 1. Gossamer translucent turquoise-and-amber rowing dragonet pectoral fan
    py, px = np.mgrid[:228, :236]
    dx_r = px - 224.0
    dy_r = py - 108.0
    dist_r = np.hypot(dx_r, dy_r)
    ang_r = np.arctan2(dy_r, dx_r)
    rays = 0.5 + 0.5 * np.sin(ang_r * 38.0)
    teal_base = np.array([0.28, 0.62, 0.68], dtype=np.float32)
    amber_ray = np.array([0.66, 0.78, 0.76], dtype=np.float32)
    outer_rim = np_smoothstep(145.0, 210.0, dist_r)
    pect_patch = teal_base[None, None, :] + (amber_ray - teal_base)[None, None, :] * (0.42 * rays[:, :, None])
    # Subtle pale-white gossamer trailing rim matching real Synchiropus splendidus pectorals
    pect_patch = pect_patch * (1.0 - 0.35 * outer_rim[:, :, None]) + np.array([0.74, 0.86, 0.90]) * (0.35 * outer_rim[:, :, None])
    src_patch = rgb[340:568, 596:832]
    pect_patch = np.clip(0.55 * pect_patch + 0.45 * src_patch, 0.0, 1.0)

    # 2. The original flank pattern shows clearly through the translucent pectoral; restore
    #    crisp saturation and contrast where pale pectoral ray sheen veils the lower flank.
    dx_p = x - 822.0
    dy_p = y - 450.0
    along = -0.94 * dx_p - 0.34 * dy_p
    perp = 0.34 * dx_p - 0.94 * dy_p
    half_w = np.interp(along, [-16, 0, 50, 120, 180, 216, 232], [0, 52, 78, 96, 92, 58, 0])
    pect_veil = (
        np_smoothstep(-4.0, 16.0, half_w - np.abs(perp + 6.0))
        * np_smoothstep(-10.0, 12.0, along)
        * np_smoothstep(232.0, 198.0, along)
        * np_smoothstep(834.0, 810.0, x)
    )
    # Remove white-ray wash on lower edge (y > 495) by pulling clean labyrinth color just above
    white_edge = np_smoothstep(495.0, 526.0, y) * np_smoothstep(610.0, 645.0, x) * np_smoothstep(760.0, 725.0, x)
    repaired = rgb.copy()
    mean_rgb = repaired.mean(axis=-1, keepdims=True)
    vivid = np.clip(mean_rgb + (repaired - mean_rgb) * 1.42, 0.0, 1.0) * 0.88
    repaired = repaired + (vivid - repaired) * (0.68 * pect_veil[:, :, None])
    pull_y = np.clip(y - 34, 455, 502).astype(np.int32)
    repaired = repaired * (1.0 - white_edge[:, :, None]) + repaired[pull_y, x.astype(np.int32)] * white_edge[:, :, None]
    return repaired, pect_patch


def tune_pbr(rgb, normal, orm, xs2, ys2, eye_cornea, median_fin_mask):
    # Mandarin dragonet is SCALELESS with velvety glossy-satin mucus skin -> smoother normal & lower roughness!
    normal[:, :, 0] *= 0.65 + 0.55 * median_fin_mask
    normal[:, :, 1] *= 0.65 + 0.55 * median_fin_mask
    normal /= np.linalg.norm(normal, axis=-1, keepdims=True)
    skin_r = 0.44 * (1.0 - median_fin_mask) + 0.56 * median_fin_mask
    orm[:, :, 1] = skin_r * (1.0 - eye_cornea) + 0.09 * eye_cornea
    return rgb, normal, orm


def build_fins(alpha: np.ndarray, sections: np.ndarray, flank_radius_at):
    def median_root(edge, end_x: float, col: int, inset: float):
        root = []
        for i, (xv, _) in enumerate(edge):
            px = xv + (end_x - xv) * (i / max(1, len(edge) - 1)) ** 2.1
            root.append((px, float(np.interp(px, sections[:, 0], sections[:, col])) + inset))
        return root

    # 1. Iconic tall spiky male 1st dorsal scythe — root follows spine base & concave trailing edge
    #    1-to-1 with the leading whip spine so ZERO triangles bridge the empty air bay behind the scythe!
    dorsal1 = [
        (838.0, 294.0), (814.0, 248.0), (788.0, 212.0), (758.0, 180.0),
        (724.0, 154.0), (688.0, 130.0), (650.0, 109.0), (618.0, 94.0), (605.0, 89.0),
    ]
    dorsal1_root = [
        (836.0, 304.0), (792.0, 302.0), (748.0, 300.0), (696.0, 298.0),
        (672.0, 276.0), (696.0, 224.0), (706.0, 182.0), (674.0, 140.0), (618.0, 100.0),
    ]

    # 2. Rounded turquoise/orange spotted 2nd dorsal fin with electric-blue outer rim
    #    Restrict y band to [188, 370] so overhanging 1st dorsal whip tip (y < 160) is NEVER grabbed!
    dorsal2 = []
    for xv in list(range(654, 356, -18)) + [348, 340]:
        b = sample_band_bounds(alpha, xv, 188, 370)
        if b:
            dorsal2.append((float(xv), b[0] + 2.0))
    dorsal2 += [(344.0, 326.0), (366.0, 356.0), (392.0, 368.0)]

    # 3. Rounded electric-blue-rimmed anal fin
    anal = sample_contour_bot(alpha, list(range(614, 354, -18)) + [346, 338], inset=2.0, y_min=515)
    anal += [(342.0, 566.0), (364.0, 534.0), (392.0, 512.0)]

    # 4. Broad rounded fan caudal fin
    caudal_top = []
    for xv in [326, 298, 268, 238, 208, 178, 148, 122, 102]:
        b = sample_band_bounds(alpha, xv, 300, 620)
        if b:
            caudal_top.append((float(xv), b[0] + 2.0))
    caudal_back = []
    for yv in range(342, 578, 16):
        rxs = np.where(alpha[yv, :145] > 0.5)[0]
        if len(rxs):
            caudal_back.append((float(rxs[0]) + 2.0, float(yv)))
    caudal_bot = []
    for xv in [104, 124, 150, 180, 212, 244, 276, 308, 326]:
        b = sample_band_bounds(alpha, xv, 300, 620)
        if b:
            caudal_bot.append((float(xv), b[1] - 2.0))
    caudal = caudal_top + caudal_back + caudal_bot

    # 5. Broad splayed benthic "walking" pelvic paddles (huge paired fan fins!)
    pelvic = [
        (916.0, 530.0), (920.0, 584.0), (904.0, 636.0), (866.0, 668.0),
        (816.0, 692.0), (766.0, 704.0), (722.0, 694.0), (696.0, 658.0),
        (692.0, 608.0), (710.0, 560.0), (748.0, 530.0),
    ]
    pelvic_root = [(904.0 - 15.0 * i, 518.0) for i in range(len(pelvic))]

    # 6. Translucent fanning rowing pectoral paddles seated flush on broad benthic shoulder
    paddle = [
        (820.0, 404.0), (772.0, 368.0), (712.0, 348.0), (656.0, 362.0), (616.0, 400.0),
        (604.0, 452.0), (618.0, 506.0), (656.0, 548.0), (708.0, 558.0), (764.0, 538.0),
        (818.0, 496.0),
    ]
    pect_root = [(824.0 - 0.5 * i, 412.0 + 7.6 * i) for i in range(len(paddle))]
    pect_root_r = [flank_radius_at(rx, ry) - 0.002 for (rx, ry) in pect_root]

    return [
        FinFanSpec(
            root=dorsal1_root,
            edge=dorsal1,
            thickness=0.0062,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0022,
            ripple_freq=2.6,
        ),
        FinFanSpec(
            root=median_root(dorsal2, 362.0, 1, 14.0),
            edge=dorsal2,
            thickness=0.0072,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0026,
            ripple_freq=math.pi,
        ),
        FinFanSpec(
            root=median_root(anal, 362.0, 2, -14.0),
            edge=anal,
            thickness=0.0072,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0024,
            ripple_freq=2.8,
        ),
        FinFanSpec(
            root=[(332.0, 378.0 + 132.0 * i / max(1, len(caudal) - 1)) for i in range(len(caudal))],
            edge=caudal,
            thickness=0.0066,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0022,
            ripple_freq=math.pi,
        ),
        FinFanSpec(
            root=pelvic_root,
            edge=pelvic,
            thickness=0.0056,
            base_fn=lambda f, j: 0.056 + 0.118 * f,
            paired=True,
            ripple_amp=0.0020,
        ),
        FinFanSpec(
            root=pect_root,
            edge=paddle,
            thickness=0.0034,
            base_fn=lambda f, j: pect_root_r[j] + 0.018 * math.sqrt(max(0.0, f)) + (0.116 - 0.028 * ((j - 5) / 6.0) ** 2) * (f ** 1.05),
            paired=True,
            paddle=True,
            ripple_amp=0.0018,
        ),
    ]


SPEC = StudioFishSpec(
    species_id="mandarin-dragonet",
    display_name="Mandarin Dragonet",
    scientific_name="Synchiropus splendidus",
    builder_file=Path(__file__),
    profile_path=REPO_ROOT / "docs/asset-evidence/aq169/originals/mandarin-dragonet.png",
    profile_source_url="https://github.com/ryantrappy/aquarium-homepage/blob/main/docs/asset-evidence/aq169/originals/mandarin-dragonet.png",
    scratch_dir=SCRATCH_DIR,
    swim_clip_name="mandarin_dragonet_hover_swim",
    attribution="Original $0 sculpted, rigged, and animated Mandarin dragonet (Synchiropus splendidus) authored in Blender 5.2.3 LTS with PBR maps derived from the original AQ-169 studio profile.",
    x_tail=73.0,
    x_snout=1133.0,
    y_min_ref=88.0,
    y_max_ref=706.0,
    cy=420.0,
    eye_x=1012.0,
    eye_y=362.0,
    eye_rx=38.0,
    eye_ry=36.0,
    eye_dome=0.018,
    eye_cornea_rough=0.09,
    # Plump, broader flat-bellied benthic dragonet body (wide head/shoulders tapering smoothly to peduncle)
    sections_snout_to_tail=[
        (1133, 412, 440, 0.004),
        (1112, 384, 450, 0.044),
        (1086, 352, 464, 0.092),
        (1056, 314, 480, 0.146),
        (1020, 300, 496, 0.188),
        (974,  304, 512, 0.218),
        (920,  298, 520, 0.238),
        (860,  294, 526, 0.246),
        (790,  294, 528, 0.238),
        (715,  300, 522, 0.216),
        (635,  308, 516, 0.186),
        (555,  322, 510, 0.152),
        (475,  342, 506, 0.114),
        (400,  362, 506, 0.076),
        (345,  374, 510, 0.044),
        (316,  378, 512, 0.018),
    ],
    flank_pow=0.76,
    belly_flatness=0.14,
    seam_xs=[316.0, 880.0, 1020.0, 1086.0, 1133.0],
    seam_ys=[442.0, 434.0, 430.0, 430.0, 428.0],
    mouth_open_x=1084.0,
    jaw_start_x=1052.0,
    jaw_pivot_xy=(1074.0, 448.0),
    operc_pivot_xy=(890.0, 434.0),
    operc_x_range=(856.0, 956.0),
    operc_edge_x=876.0,
    operc_y_range=(350.0, 506.0),
    pect_root_xy=(822.0, 452.0),
    pect_box=(340, 568, 596, 832),
    pect_alpha=0.66,
    pect_tail_delta=(0.12, 0.24, 0.02),
    spine_amps_deg=[-0.6, 0.8, 2.4, 6.2, 12.2, 18.5],
    pect_sweep_base_deg=10.0,
    pect_sweep_amp_deg=30.0,
    pect_feather_deg=18.0,
    reconstruct_flank_and_pectoral=reconstruct_flank_and_pectoral,
    tune_pbr=tune_pbr,
    build_fins=build_fins,
    normal_strength=0.68,
    head_cam_loc=(-1.76, -1.55, 0.22),
    head_cam_target=(0.0, -0.34, 0.0),
)

if __name__ == "__main__":
    build_studio_fish(SPEC)
