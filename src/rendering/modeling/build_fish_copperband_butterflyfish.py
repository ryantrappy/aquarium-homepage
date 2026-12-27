"""Original $0 Blender 5.2.3 LTS Builder: Copperband Butterflyfish (`copperband-butterflyfish`).

Species: Chelmon rostratus (Copperband / Beaked coral butterflyfish).
FishBase max: 20 cm (7.9 in) TL. Project render target: 6.5 in.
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
    # Pectoral box: y in [376, 560] (184px), x in [586, 780] (194px)
    # 1. Crystal-clear frosted hyaline rayed pectoral paddle (pure silver-pearl glass rays, no orange bar bleed)
    py, px = np.mgrid[:184, :194]
    dx_r = px - 180.0
    dy_r = py - 126.0
    dist_r = np.hypot(dx_r, dy_r)
    ang_r = np.arctan2(dy_r, dx_r)
    rays = 0.5 + 0.5 * np.sin(ang_r * 42.0)
    base_pearl = np.array([0.84, 0.87, 0.89], dtype=np.float32)
    ray_white = np.array([0.96, 0.97, 0.98], dtype=np.float32)
    shoulder_warm = np.exp(-((px - 176.0) / 28.0) ** 2 - ((py - 126.0) / 34.0) ** 2)
    pect_patch = base_pearl[None, None, :] + (ray_white - base_pearl)[None, None, :] * (0.45 * rays[:, :, None])
    pect_patch = pect_patch * (1.0 - 0.30 * shoulder_warm[:, :, None]) + np.array([0.86, 0.64, 0.30]) * (0.30 * shoulder_warm[:, :, None])
    # Preserve authentic faint silver ray texture variation from source
    src_patch = rgb[376:560, 586:780]
    src_luma = (src_patch @ np.array([0.30, 0.56, 0.14]))[:, :, None]
    pect_patch = np.clip(pect_patch * (0.86 + 0.22 * src_luma), 0.0, 1.0)

    # 2. Reconstruct the crisp silver flank & straight vertical 3rd copper bar cleanly underneath the pectoral
    src_y = np.clip(y - 165, 220, 390).astype(np.int32)
    src_x = np.clip(x, 570, 770).astype(np.int32)
    reconstructed = rgb[src_y, src_x].copy()
    socket = np.exp(-((x - 764.0) / 22.0) ** 2 - ((y - 504.0) / 26.0) ** 2)
    reconstructed *= (1.0 - 0.10 * socket[:, :, None])

    dx_p = x - 768.0
    dy_p = y - 506.0
    along = -0.82 * dx_p - 0.57 * dy_p
    perp = 0.57 * dx_p - 0.82 * dy_p
    half_w = np.interp(along, [-16, 0, 42, 102, 160, 198, 214], [0, 40, 58, 68, 62, 36, 0])
    pect_mask = (
        np_smoothstep(-4.0, 14.0, half_w - np.abs(perp - 2.0))
        * np_smoothstep(-12.0, 10.0, along)
        * np_smoothstep(214.0, 186.0, along)
        * np_smoothstep(780.0, 756.0, x)
    )
    out_rgb = rgb + (reconstructed - rgb) * pect_mask[:, :, None]
    return out_rgb, pect_patch


def tune_pbr(rgb, normal, orm, xs2, ys2, eye_cornea, median_fin_mask):
    # Slightly glossier pearlescent silver body scales & crisp glass-sheer caudal rays
    luma = (rgb.reshape(402, 2, 603, 2, 3).mean(axis=(1, 3))) @ np.array([0.30, 0.56, 0.14])
    silver = np_smoothstep(0.55, 0.78, luma) * (1.0 - eye_cornea) * (1.0 - median_fin_mask)
    orm[:, :, 1] = np.clip(orm[:, :, 1] - 0.08 * silver, 0.09, 0.74)
    return rgb, normal, orm


def build_fins(alpha: np.ndarray, sections: np.ndarray, flank_radius_at):
    def median_root(edge, end_x: float, col: int, inset: float):
        root = []
        for i, (xv, _) in enumerate(edge):
            px = xv + (end_x - xv) * (i / max(1, len(edge) - 1)) ** 2.4
            root.append((px, float(np.interp(px, sections[:, 0], sections[:, col])) + inset))
        return root

    # Tall sweeping dorsal fin with black-and-white false eyespot ocellus
    dorsal = sample_contour_top(alpha, list(range(792, 260, -18)) + [254, 248], inset=2.0, y_max=370)
    dorsal += [(248.0, 210.0), (264.0, 306.0), (288.0, 360.0)]

    # Deep sweeping golden-yellow rear anal fin (strictly behind pelvic tip at x <= 516!)
    anal = sample_contour_bot(alpha, list(range(516, 258, -18)) + [250, 244], inset=2.0, y_min=490)
    anal += [(244.0, 616.0), (262.0, 540.0), (286.0, 488.0)]

    # Crystal-clear hyaline white caudal fan — strictly monotonic contour (zero lower corner fold!)
    caudal_top = []
    for xv in [284, 256, 226, 196, 168, 144, 128]:
        b = sample_band_bounds(alpha, xv, 285, 565)
        if b:
            caudal_top.append((float(xv), b[0] + 2.0))
    caudal_back = []
    for yv in range(304, 526, 16):
        rxs = np.where(alpha[yv, :155] > 0.5)[0]
        if len(rxs):
            caudal_back.append((float(rxs[0]) + 2.0, float(yv)))
    caudal_bot = []
    for xv in [132, 150, 174, 200, 228, 256, 284]:
        b = sample_band_bounds(alpha, xv, 285, 565)
        if b:
            caudal_bot.append((float(xv), b[1] - 2.0))
    caudal = caudal_top + caudal_back + caudal_bot

    # Golden pointed paired pelvic fins
    pelvic = [
        (746.0, 628.0), (702.0, 662.0), (650.0, 692.0), (596.0, 712.0),
        (542.0, 725.0), (562.0, 696.0), (602.0, 660.0), (654.0, 642.0),
    ]
    pelvic_root = [(740.0 - 15.0 * i, 624.0) for i in range(len(pelvic))]

    # Ultra-sheer glass-hyaline pectoral paddles seated flush on flank
    paddle = [
        (764.0, 474.0), (732.0, 446.0), (688.0, 418.0), (642.0, 396.0), (604.0, 384.0),
        (594.0, 410.0), (604.0, 452.0), (626.0, 492.0), (658.0, 522.0), (696.0, 538.0),
        (734.0, 542.0), (766.0, 534.0),
    ]
    pect_root = [(768.0 - 0.5 * i, 478.0 + 4.8 * i) for i in range(len(paddle))]
    pect_root_r = [flank_radius_at(rx, ry) - 0.002 for (rx, ry) in pect_root]

    return [
        FinFanSpec(
            root=median_root(dorsal, 306.0, 1, 18.0),
            edge=dorsal,
            thickness=0.0072,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0028,
            ripple_freq=math.pi,
        ),
        FinFanSpec(
            root=median_root(anal, 304.0, 2, -18.0),
            edge=anal,
            thickness=0.0072,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0026,
            ripple_freq=2.8,
        ),
        FinFanSpec(
            root=[(286.0, 372.0 + 106.0 * i / max(1, len(caudal) - 1)) for i in range(len(caudal))],
            edge=caudal,
            thickness=0.0054,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0018,
            ripple_freq=math.pi,
        ),
        FinFanSpec(
            root=pelvic_root,
            edge=pelvic,
            thickness=0.0040,
            base_fn=lambda f, j: 0.020 + 0.036 * f,
            paired=True,
            ripple_amp=0.0012,
        ),
        FinFanSpec(
            root=pect_root,
            edge=paddle,
            thickness=0.0028,
            base_fn=lambda f, j: pect_root_r[j] + 0.014 * math.sqrt(max(0.0, f)) + (0.090 - 0.022 * ((j - 5) / 6.0) ** 2) * (f ** 1.1),
            paired=True,
            paddle=True,
            ripple_amp=0.0015,
        ),
    ]


SPEC = StudioFishSpec(
    species_id="copperband-butterflyfish",
    display_name="Copperband Butterflyfish",
    scientific_name="Chelmon rostratus",
    builder_file=Path(__file__),
    profile_path=REPO_ROOT / "docs/asset-evidence/aq169/originals/copperband-butterflyfish.png",
    profile_source_url="https://github.com/ryantrappy/aquarium-homepage/blob/main/docs/asset-evidence/aq169/originals/copperband-butterflyfish.png",
    scratch_dir=SCRATCH_DIR,
    swim_clip_name="copperband_butterflyfish_glide_swim",
    attribution="Original $0 sculpted, rigged, and animated Copperband butterflyfish (Chelmon rostratus) authored in Blender 5.2.3 LTS with PBR maps derived from the original AQ-169 studio profile.",
    x_tail=102.0,
    x_snout=1117.0,
    y_min_ref=85.0,
    y_max_ref=727.0,
    cy=412.0,
    eye_x=904.0,
    eye_y=415.0,
    eye_rx=35.0,
    eye_ry=35.0,
    eye_dome=0.015,
    eye_cornea_rough=0.10,
    # Very laterally compressed Chelmon rostratus disc with iconic narrow tubular beak
    sections_snout_to_tail=[
        (1117, 470, 498, 0.002),
        (1096, 464, 502, 0.011),
        (1062, 460, 505, 0.018),
        (1024, 452, 512, 0.026),
        (986,  434, 526, 0.044),
        (952,  384, 547, 0.068),
        (920,  330, 564, 0.088),
        (884,  268, 586, 0.104),
        (838,  214, 610, 0.118),
        (780,  180, 628, 0.128),
        (705,  164, 638, 0.134),
        (615,  160, 640, 0.132),
        (520,  170, 632, 0.122),
        (430,  198, 602, 0.102),
        (360,  248, 558, 0.074),
        (312,  318, 504, 0.044),
        (280,  372, 474, 0.014),
    ],
    flank_pow=0.90,
    seam_xs=[280.0, 820.0, 960.0, 1040.0, 1117.0],
    seam_ys=[424.0, 444.0, 478.0, 484.0, 486.0],
    mouth_open_x=1072.0,
    jaw_start_x=1040.0,
    jaw_pivot_xy=(1058.0, 498.0),
    lip_rim_scale=0.65,
    operc_pivot_xy=(796.0, 464.0),
    operc_x_range=(760.0, 850.0),
    operc_edge_x=778.0,
    operc_y_range=(350.0, 560.0),
    operc_relief=0.0085,
    pect_root_xy=(764.0, 504.0),
    pect_box=(376, 560, 586, 780),
    pect_alpha=0.44,
    spine_amps_deg=[-0.5, 0.6, 2.2, 6.2, 13.0, 20.5],
    pect_sweep_amp_deg=25.0,
    reconstruct_flank_and_pectoral=reconstruct_flank_and_pectoral,
    tune_pbr=tune_pbr,
    build_fins=build_fins,
    head_cam_loc=(-1.72, -1.62, 0.14),
    head_cam_target=(0.0, -0.34, -0.02),
)

if __name__ == "__main__":
    build_studio_fish(SPEC)
