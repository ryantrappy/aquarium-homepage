"""Original $0 Blender 5.2.3 LTS Builder: Firefish (`firefish`).

Species: Nemateleotris magnifica (Fire dartfish / Firefish goby).
FishBase max: 9 cm (3.5 in) TL. Project render target: 2.75 in.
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
    # Pectoral box: y in [412, 528] (116px), x in [690, 878] (188px)
    # 1. Gossamer pearlescent-clear dartfish rowing pectoral fin
    pect_patch = rgb[412:528, 690:878].copy()
    py, px = np.mgrid[:116, :188]
    ang = np.arctan2(py - 56.0, px - 178.0)
    rays = 0.5 + 0.5 * np.sin(ang * 40.0)
    pearl_tint = np.array([0.86, 0.87, 0.90], dtype=np.float32)
    pect_patch = np.clip(
        0.68 * pect_patch + 0.32 * pearl_tint[None, None, :] * (0.92 + 0.14 * rays[:, :, None]),
        0.0,
        1.0,
    )

    # 2. Reconstruct smooth pearl-white anterior torso cleanly underneath the pectoral
    src_y = np.clip(y - 76, 344, 412).astype(np.int32)
    src_x = np.clip(x - 4, 686, 862).astype(np.int32)
    reconstructed = rgb[src_y, src_x].copy()
    belly_t = np_smoothstep(470.0, 530.0, y)
    cool_belly = np.array([0.78, 0.81, 0.84], dtype=np.float32)
    reconstructed = np.clip(
        reconstructed * (1.0 - 0.30 * belly_t[:, :, None]) + cool_belly[None, None, :] * (0.30 * belly_t[:, :, None]),
        0.0,
        1.0,
    )

    dx_p = x - 868.0
    dy_p = y - 470.0
    along = -0.99 * dx_p - 0.10 * dy_p
    perp = 0.10 * dx_p - 0.99 * dy_p
    half_w = np.interp(along, [-10, 0, 42, 98, 146, 174, 186], [0, 28, 42, 48, 40, 22, 0])
    pect_mask = (
        np_smoothstep(-4.0, 12.0, half_w - np.abs(perp))
        * np_smoothstep(-8.0, 10.0, along)
        * np_smoothstep(186.0, 160.0, along)
        * np_smoothstep(874.0, 854.0, x)
    )
    out_rgb = rgb + (reconstructed - rgb) * (0.76 * pect_mask[:, :, None])
    return out_rgb, pect_patch


def build_fins(alpha: np.ndarray, sections: np.ndarray, flank_radius_at):
    def median_root(edge, end_x: float, col: int, inset: float):
        root = []
        for i, (xv, _) in enumerate(edge):
            px = xv + (end_x - xv) * (i / max(1, len(edge) - 1)) ** 2.1
            root.append((px, float(np.interp(px, sections[:, 0], sections[:, col])) + inset))
        return root

    # 1a. Iconic soaring whip-like 1st dorsal filament: leading spine paired 1-to-1 with
    #     concave trailing margin so ZERO triangles bridge the empty bay behind the whip.
    dorsal1_whip = [
        (838.0, 324.0), (818.0, 284.0), (792.0, 236.0), (760.0, 188.0),
        (722.0, 148.0), (680.0, 118.0), (636.0, 95.0), (596.0, 80.0), (568.0, 72.0),
    ]
    dorsal1_whip_root = [
        (834.0, 336.0), (804.0, 336.0), (774.0, 336.0), (752.0, 316.0),
        (742.0, 264.0), (734.0, 214.0), (704.0, 162.0), (650.0, 112.0), (576.0, 76.0),
    ]

    # 1b. Scalloped lower trailing membrane tucked smoothly into whip base (slightly thinner so zero ridge)
    dorsal1_base = [
        (764.0, 258.0), (742.0, 274.0), (722.0, 290.0), (696.0, 298.0), (672.0, 304.0), (656.0, 316.0), (648.0, 334.0),
    ]
    dorsal1_base_root = [
        (768.0, 336.0), (746.0, 336.0), (724.0, 336.0), (700.0, 338.0), (676.0, 338.0), (660.0, 340.0), (650.0, 340.0),
    ]

    # 2. Fiery scarlet-orange & dark-rimmed 2nd dorsal fin (y clamped to [262, 392] so overhanging whip is excluded!)
    dorsal2 = []
    for xv in list(range(640, 274, -18)) + [268, 262]:
        b = sample_band_bounds(alpha, xv, 262, 392)
        if b:
            dorsal2.append((float(xv), b[0] + 2.0))
    dorsal2 += [(268.0, 366.0), (294.0, 386.0), (338.0, 394.0)]

    # 3. Matching scarlet-orange & black-rimmed anal fin (x = 618..264)
    anal = sample_contour_bot(alpha, list(range(614, 276, -18)) + [270, 264], inset=2.0, y_min=506)
    anal += [(268.0, 542.0), (294.0, 514.0), (336.0, 504.0)]

    # 4. Broad rounded crimson-black-white-rimmed spade caudal fin
    caudal_top = []
    for xv in [248, 224, 198, 172, 146, 122, 102]:
        b = sample_band_bounds(alpha, xv, 340, 575)
        if b:
            caudal_top.append((float(xv), b[0] + 2.0))
    caudal_back = []
    for yv in range(368, 550, 14):
        rxs = np.where(alpha[yv, :135] > 0.5)[0]
        if len(rxs):
            caudal_back.append((float(rxs[0]) + 2.0, float(yv)))
    caudal_bot = []
    for xv in [104, 126, 152, 178, 204, 228, 248]:
        b = sample_band_bounds(alpha, xv, 340, 575)
        if b:
            caudal_bot.append((float(xv), b[1] - 2.0))
    caudal = caudal_top + caudal_back + caudal_bot

    # 5. Slender pointed translucent white paired pelvic fins
    pelvic = [
        (874.0, 546.0), (848.0, 598.0), (814.0, 642.0), (776.0, 668.0),
        (742.0, 682.0), (754.0, 644.0), (722.0, 660.0), (752.0, 614.0),
        (788.0, 570.0), (824.0, 548.0),
    ]
    pelvic_root = [(868.0 - 9.0 * i, 542.0) for i in range(len(pelvic))]

    # 6. Translucent pearl-clear rowing pectoral paddles seated flush on slender shoulder
    paddle = [
        (868.0, 440.0), (822.0, 426.0), (770.0, 422.0), (722.0, 434.0), (698.0, 458.0),
        (696.0, 484.0), (718.0, 508.0), (762.0, 518.0), (816.0, 516.0), (866.0, 502.0),
    ]
    pect_root = [(870.0 - 0.5 * i, 444.0 + 6.0 * i) for i in range(len(paddle))]
    pect_root_r = [flank_radius_at(rx, ry) - 0.002 for (rx, ry) in pect_root]

    return [
        FinFanSpec(
            root=dorsal1_whip_root,
            edge=dorsal1_whip,
            thickness=0.0046,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0014,
            ripple_freq=2.4,
        ),
        FinFanSpec(
            root=dorsal1_base_root,
            edge=dorsal1_base,
            thickness=0.0038,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0010,
            ripple_freq=2.2,
        ),
        FinFanSpec(
            root=median_root(dorsal2, 314.0, 1, 12.0),
            edge=dorsal2,
            thickness=0.0062,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0022,
            ripple_freq=math.pi,
        ),
        FinFanSpec(
            root=median_root(anal, 314.0, 2, -12.0),
            edge=anal,
            thickness=0.0062,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0022,
            ripple_freq=2.8,
        ),
        FinFanSpec(
            root=[(242.0, 394.0 + 116.0 * i / max(1, len(caudal) - 1)) for i in range(len(caudal))],
            edge=caudal,
            thickness=0.0056,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0018,
            ripple_freq=math.pi,
        ),
        FinFanSpec(
            root=pelvic_root,
            edge=pelvic,
            thickness=0.0038,
            base_fn=lambda f, j: 0.020 + 0.036 * f,
            paired=True,
            ripple_amp=0.0014,
        ),
        FinFanSpec(
            root=pect_root,
            edge=paddle,
            thickness=0.0028,
            base_fn=lambda f, j: pect_root_r[j] + 0.012 * math.sqrt(max(0.0, f)) + (0.074 - 0.018 * ((j - 4.5) / 5.5) ** 2) * (f ** 1.08),
            paired=True,
            paddle=True,
            ripple_amp=0.0014,
        ),
    ]


SPEC = StudioFishSpec(
    species_id="firefish",
    display_name="Firefish",
    scientific_name="Nemateleotris magnifica",
    builder_file=Path(__file__),
    profile_path=REPO_ROOT / "docs/asset-evidence/aq191/originals/firefish.png",
    profile_source_url="https://github.com/ryantrappy/aquarium-homepage/blob/main/docs/asset-evidence/aq191/originals/firefish.png",
    scratch_dir=SCRATCH_DIR,
    swim_clip_name="firefish_dart_hover_swim",
    attribution="Original $0 sculpted, rigged, and animated Firefish (Nemateleotris magnifica) authored in Blender 5.2.3 LTS with PBR maps derived from the original AQ-191 studio profile.",
    x_tail=75.0,
    x_snout=1117.0,
    y_min_ref=72.0,
    y_max_ref=685.0,
    cy=445.0,
    eye_x=1031.0,
    eye_y=424.0,
    eye_rx=34.0,
    eye_ry=33.0,
    eye_dome=0.016,
    eye_cornea_rough=0.08,
    # Sleek elongated dartfish cylinder tapering smoothly to rounded fiery spade caudal fin
    sections_snout_to_tail=[
        (1117, 448, 470, 0.002),
        (1100, 412, 486, 0.028),
        (1074, 386, 502, 0.056),
        (1042, 370, 514, 0.080),
        (1004, 358, 524, 0.098),
        (956,  346, 534, 0.112),
        (900,  334, 542, 0.122),
        (835,  328, 548, 0.126),
        (755,  332, 548, 0.124),
        (665,  340, 544, 0.118),
        (575,  352, 534, 0.106),
        (485,  366, 522, 0.092),
        (400,  380, 512, 0.076),
        (325,  392, 504, 0.058),
        (268,  396, 506, 0.032),
        (236,  394, 510, 0.010),
    ],
    flank_pow=0.80,
    seam_xs=[236.0, 900.0, 1024.0, 1084.0, 1117.0],
    seam_ys=[452.0, 464.0, 472.0, 474.0, 456.0],
    mouth_open_x=1072.0,
    jaw_start_x=1046.0,
    jaw_pivot_xy=(1064.0, 490.0),
    operc_pivot_xy=(914.0, 452.0),
    operc_x_range=(886.0, 962.0),
    operc_edge_x=898.0,
    operc_y_range=(392.0, 526.0),
    pect_root_xy=(868.0, 470.0),
    pect_box=(412, 528, 690, 878),
    pect_alpha=0.62,
    spine_amps_deg=[-0.7, 0.9, 2.8, 7.2, 14.2, 22.0],
    pect_sweep_amp_deg=28.0,
    reconstruct_flank_and_pectoral=reconstruct_flank_and_pectoral,
    build_fins=build_fins,
    normal_strength=0.72,
    head_cam_loc=(-1.72, -1.55, 0.14),
    head_cam_target=(0.0, -0.36, 0.0),
)

if __name__ == "__main__":
    build_studio_fish(SPEC)
