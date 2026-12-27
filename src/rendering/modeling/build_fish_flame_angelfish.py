"""Original $0 Blender 5.2.3 LTS Builder: Flame Angelfish (`flame-angelfish`).

Species: Centropyge loricula (Pacific pygmy flame angelfish).
FishBase max: 15 cm (5.9 in) TL. Project render target: 3.75 in.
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
    # Pectoral box: y in [366, 558] (192px), x in [644, 858] (214px)
    # 1. Clean fiery translucent orange pectoral paddle (neutralize the 4th charcoal body bar bleeding through)
    pect_patch = rgb[366:558, 644:858].copy()
    pect_luma = pect_patch @ np.array([0.30, 0.56, 0.14])
    dark_bar_bleed = np_smoothstep(0.36, 0.08, pect_luma)
    warm_orange = np.array([0.90, 0.34, 0.06], dtype=np.float32)
    pect_patch = pect_patch * (1.0 - 0.94 * dark_bar_bleed[:, :, None]) + warm_orange * (0.94 * dark_bar_bleed[:, :, None])
    # Subtle radial warm fin-ray shimmer
    py, px = np.mgrid[:192, :214]
    ang = np.arctan2(py - 122.0, px - 204.0)
    ray_mod = 0.06 * np.sin(ang * 44.0)
    pect_patch = np.clip(pect_patch * (1.0 + ray_mod[:, :, None]), 0.0, 1.0)

    # 2. Reconstruct the continuous 4th vertical charcoal bar & fiery orange scales cleanly underneath the pectoral
    src_y = np.clip(y - 134, 240, 392).astype(np.int32)
    src_x = np.clip(x + np.round(0.04 * (y - 455.0)).astype(np.int32), 640, 845)
    reconstructed = rgb[src_y, src_x].copy()
    # Keep belly edge warm vermilion-orange cleanly below y = 515
    belly_blend = np_smoothstep(495.0, 540.0, y)
    belly_src_y = np.clip(y + 42, 540, 595).astype(np.int32)
    reconstructed = reconstructed * (1.0 - belly_blend[:, :, None]) + rgb[belly_src_y, np.clip(x, 650, 835).astype(np.int32)] * belly_blend[:, :, None]
    socket = np.exp(-((x - 846.0) / 22.0) ** 2 - ((y - 486.0) / 26.0) ** 2)
    reconstructed *= (1.0 - 0.14 * socket[:, :, None])

    dx_p = x - 848.0
    dy_p = y - 486.0
    along = -0.92 * dx_p - 0.39 * dy_p
    perp = 0.39 * dx_p - 0.92 * dy_p
    half_w = np.interp(along, [-18, 0, 40, 96, 152, 194, 212], [0, 44, 62, 74, 72, 46, 0])
    pect_mask = (
        np_smoothstep(-4.0, 14.0, half_w - np.abs(perp + 8.0))
        * np_smoothstep(-14.0, 10.0, along)
        * np_smoothstep(214.0, 186.0, along)
        * np_smoothstep(862.0, 840.0, x)
    )
    out_rgb = rgb + (reconstructed - rgb) * pect_mask[:, :, None]
    return out_rgb, pect_patch


def build_fins(alpha: np.ndarray, sections: np.ndarray, flank_radius_at):
    def median_root(edge, end_x: float, col: int, inset: float):
        root = []
        for i, (xv, _) in enumerate(edge):
            px = xv + (end_x - xv) * (i / max(1, len(edge) - 1)) ** 2.3
            root.append((px, float(np.interp(px, sections[:, 0], sections[:, col])) + inset))
        return root

    # Dorsal fin: spiny crest -> rounded electric-cobalt rear lobe
    dorsal = sample_contour_top(alpha, list(range(852, 268, -18)) + [262, 255], inset=2.0, y_max=345)
    dorsal += [(258.0, 254.0), (276.0, 298.0), (294.0, 336.0)]

    # Anal fin: serrated ventral edge -> rounded electric-cobalt rear lobe (clear of pelvic fin)
    anal = sample_contour_bot(alpha, list(range(626, 264, -18)) + [255], inset=2.0, y_min=495)
    anal += [(258.0, 574.0), (278.0, 528.0), (294.0, 480.0)]

    # Broad rounded caudal fan — strictly monotonic contour around upper -> trailing -> lower edge (zero self-fold!)
    caudal_top = []
    for xv in [296, 268, 240, 210, 180, 152, 128, 110]:
        b = sample_band_bounds(alpha, xv, 260, 560)
        if b:
            caudal_top.append((float(xv), b[0] + 2.0))
    caudal_back = []
    for yv in range(304, 514, 16):
        rxs = np.where(alpha[yv, :140] > 0.5)[0]
        if len(rxs):
            caudal_back.append((float(rxs[0]) + 2.0, float(yv)))
    caudal_bot = []
    for xv in [118, 138, 164, 194, 224, 256, 296]:
        b = sample_band_bounds(alpha, xv, 260, 560)
        if b:
            caudal_bot.append((float(xv), b[1] - 2.0))
    caudal = caudal_top + caudal_back + caudal_bot

    # Sweeping pointed paired pelvic fins
    pelvic = [
        (838.0, 608.0), (804.0, 650.0), (764.0, 688.0), (722.0, 718.0),
        (680.0, 738.0), (652.0, 744.0), (664.0, 706.0), (684.0, 656.0), (710.0, 616.0),
    ]
    pelvic_root = [(832.0 - 15.0 * i, 600.0) for i in range(len(pelvic))]

    # Translucent paired fiery-orange pectoral paddles (flush-seated on sculpted flank!)
    paddle = [
        (842.0, 456.0), (806.0, 424.0), (758.0, 396.0), (710.0, 378.0), (674.0, 374.0),
        (658.0, 394.0), (656.0, 430.0), (666.0, 470.0), (688.0, 506.0), (720.0, 528.0),
        (762.0, 538.0), (804.0, 534.0), (842.0, 520.0),
    ]
    pect_root = [(848.0 - 0.6 * i, 464.0 + 4.2 * i) for i in range(len(paddle))]
    pect_root_r = [flank_radius_at(rx, ry) - 0.002 for (rx, ry) in pect_root]

    return [
        FinFanSpec(
            root=median_root(dorsal, 318.0, 1, 18.0),
            edge=dorsal,
            thickness=0.0076,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0028,
            ripple_freq=math.pi,
        ),
        FinFanSpec(
            root=median_root(anal, 318.0, 2, -18.0),
            edge=anal,
            thickness=0.0076,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0026,
            ripple_freq=2.8,
        ),
        FinFanSpec(
            root=[(300.0, 344.0 + 130.0 * i / max(1, len(caudal) - 1)) for i in range(len(caudal))],
            edge=caudal,
            thickness=0.0062,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0020,
            ripple_freq=math.pi,
        ),
        FinFanSpec(
            root=pelvic_root,
            edge=pelvic,
            thickness=0.0044,
            base_fn=lambda f, j: 0.026 + 0.044 * f,
            paired=True,
            ripple_amp=0.0014,
        ),
        FinFanSpec(
            root=pect_root,
            edge=paddle,
            thickness=0.0032,
            base_fn=lambda f, j: pect_root_r[j] + 0.015 * math.sqrt(max(0.0, f)) + (0.092 - 0.024 * ((j - 6) / 7.0) ** 2) * (f ** 1.1),
            paired=True,
            paddle=True,
            ripple_amp=0.0016,
        ),
    ]


SPEC = StudioFishSpec(
    species_id="flame-angelfish",
    display_name="Flame Angelfish",
    scientific_name="Centropyge loricula",
    builder_file=Path(__file__),
    profile_path=REPO_ROOT / "docs/asset-evidence/aq169/originals/flame-angelfish.png",
    profile_source_url="https://github.com/ryantrappy/aquarium-homepage/blob/main/docs/asset-evidence/aq169/originals/flame-angelfish.png",
    scratch_dir=SCRATCH_DIR,
    swim_clip_name="flame_angelfish_reef_swim",
    attribution="Original $0 sculpted, rigged, and animated Flame angelfish (Centropyge loricula) authored in Blender 5.2.3 LTS with PBR maps derived from the original AQ-169 studio profile.",
    x_tail=80.0,
    x_snout=1103.0,
    y_min_ref=95.0,
    y_max_ref=747.0,
    cy=408.0,
    eye_x=998.0,
    eye_y=366.0,
    eye_rx=35.0,
    eye_ry=34.0,
    eye_dome=0.015,
    eye_cornea_rough=0.10,
    sections_snout_to_tail=[
        (1103, 422, 452, 0.002),
        (1090, 398, 470, 0.024),
        (1068, 362, 488, 0.056),
        (1042, 326, 508, 0.084),
        (1010, 290, 534, 0.108),
        (972,  256, 558, 0.128),
        (928,  220, 582, 0.144),
        (878,  190, 600, 0.156),
        (820,  178, 608, 0.164),
        (745,  178, 610, 0.166),
        (660,  184, 604, 0.162),
        (575,  196, 594, 0.150),
        (490,  214, 578, 0.132),
        (415,  244, 552, 0.106),
        (355,  286, 518, 0.074),
        (312,  326, 488, 0.042),
        (286,  344, 474, 0.014),
    ],
    flank_pow=0.86,
    seam_xs=[286.0, 880.0, 1020.0, 1068.0, 1103.0],
    seam_ys=[410.0, 424.0, 438.0, 444.0, 438.0],
    mouth_open_x=1054.0,
    jaw_start_x=1024.0,
    jaw_pivot_xy=(1042.0, 466.0),
    operc_pivot_xy=(894.0, 430.0),
    operc_x_range=(856.0, 956.0),
    operc_edge_x=876.0,
    operc_y_range=(330.0, 540.0),
    pect_root_xy=(844.0, 488.0),
    pect_box=(366, 558, 644, 858),
    pect_alpha=0.76,
    spine_amps_deg=[-0.8, 1.0, 3.2, 8.2, 16.0, 24.0],
    pect_sweep_amp_deg=26.0,
    reconstruct_flank_and_pectoral=reconstruct_flank_and_pectoral,
    build_fins=build_fins,
    head_cam_loc=(-1.72, -1.52, 0.16),
    head_cam_target=(0.0, -0.34, 0.0),
)

if __name__ == "__main__":
    build_studio_fish(SPEC)
