"""Original $0 Blender 5.2.3 LTS Builder: Blue-Green Chromis (`blue-green-chromis`).

Species: Chromis viridis (Blue-green puller / Green chromis).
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

SCRATCH_DIR = Path("/Users/ryantrapp/.gemini/antigravity/brain/79583674-1c7c-4745-bb40-da246c49696a/scratch/aq191-debug")


def reconstruct_flank_and_pectoral(rgb: np.ndarray, alpha: np.ndarray, x: np.ndarray, y: np.ndarray):
    # Pectoral box: y in [352, 514] (162px), x in [650, 886] (236px)
    # 1. Crystal-clear hyaline seafoam-aqua rowing pectoral fin with delicate rays
    pect_patch = rgb[352:514, 650:886].copy()
    py, px = np.mgrid[:162, :236]
    ang = np.arctan2(py - 98.0, px - 224.0)
    rays = 0.5 + 0.5 * np.sin(ang * 44.0)
    aqua_tint = np.array([0.74, 0.88, 0.88], dtype=np.float32)
    pect_patch = np.clip(
        0.72 * pect_patch + 0.28 * aqua_tint[None, None, :] * (0.90 + 0.15 * rays[:, :, None]),
        0.0,
        1.0,
    )

    # 2. Reconstruct iridescent blue-green scales cleanly underneath the translucent pectoral
    src_y = np.clip(y - 116, 248, 360).astype(np.int32)
    src_x = np.clip(x - 10, 636, 862).astype(np.int32)
    reconstructed = rgb[src_y, src_x].copy()
    # Smoothly transition to silvery-pearl lower flank toward y = 508
    belly_t = np_smoothstep(442.0, 512.0, y)
    silver_belly = np.array([0.74, 0.80, 0.80], dtype=np.float32)
    reconstructed = np.clip(
        reconstructed * (1.0 - 0.36 * belly_t[:, :, None]) + silver_belly[None, None, :] * (0.36 * belly_t[:, :, None]),
        0.0,
        1.0,
    )
    # Keep subtle dark pectoral axil shadow right at shoulder socket (862, 444)
    socket = np.exp(-((x - 864.0) / 18.0) ** 2 - ((y - 442.0) / 18.0) ** 2)
    reconstructed *= (1.0 - 0.16 * socket[:, :, None])

    dx_p = x - 868.0
    dy_p = y - 458.0
    along = -0.94 * dx_p - 0.34 * dy_p
    perp = 0.34 * dx_p - 0.94 * dy_p
    half_w = np.interp(along, [-12, 0, 48, 118, 180, 212, 228], [0, 32, 48, 56, 48, 26, 0])
    pect_mask = (
        np_smoothstep(-4.0, 12.0, half_w - np.abs(perp))
        * np_smoothstep(-8.0, 10.0, along)
        * np_smoothstep(228.0, 198.0, along)
        * np_smoothstep(874.0, 852.0, x)
    )
    out_rgb = rgb + (reconstructed - rgb) * (0.72 * pect_mask[:, :, None])
    return out_rgb, pect_patch


def build_fins(alpha: np.ndarray, sections: np.ndarray, flank_radius_at):
    def median_root(edge, end_x: float, col: int, inset: float):
        root = []
        for i, (xv, _) in enumerate(edge):
            px = xv + (end_x - xv) * (i / max(1, len(edge) - 1)) ** 2.2
            root.append((px, float(np.interp(px, sections[:, 0], sections[:, col])) + inset))
        return root

    # Continuous scalloped spiny-to-soft dorsal fin (x = 842..344)
    dorsal = sample_contour_top(alpha, list(range(838, 356, -18)) + [348], inset=2.0, y_max=332)
    dorsal += [(346.0, 274.0), (364.0, 314.0), (398.0, 330.0), (434.0, 322.0)]

    # Rounded translucent pale-aqua anal fin (x = 594..358)
    anal = sample_contour_bot(alpha, list(range(588, 372, -18)) + [364], inset=2.0, y_min=518)
    anal += [(360.0, 540.0), (374.0, 502.0), (416.0, 492.0)]

    # Deeply forked swallowtail caudal fin meeting crisply at central fork notch (198, 406)
    upper_outer = [(312.0, 346.0)]
    for xv in [286, 256, 226, 196, 166, 136, 106, 78, 56]:
        b = sample_band_bounds(alpha, xv, 240, 412)
        if b:
            upper_outer.append((float(xv), b[0] + 2.5))
    upper_inner = []
    for xv in [72, 102, 132, 160, 182, 198]:
        b = sample_band_bounds(alpha, xv, 240, 414)
        if b:
            upper_inner.append((float(xv), b[1] - 2.5))
    caudal_upper = upper_outer + upper_inner
    caudal_upper_root = [(316.0, 348.0 + 60.0 * i / max(1, len(caudal_upper) - 1)) for i in range(len(caudal_upper))]

    lower_inner = []
    for xv in [198, 182, 160, 132, 104, 78]:
        b = sample_band_bounds(alpha, xv, 404, 575)
        if b:
            lower_inner.append((float(xv), b[0] + 2.5))
    lower_outer = []
    for xv in [66, 86, 110, 138, 168, 198, 232, 266, 296]:
        b = sample_band_bounds(alpha, xv, 404, 575)
        if b:
            lower_outer.append((float(xv), b[1] - 2.5))
    lower_outer.append((312.0, 466.0))
    caudal_lower = lower_inner + lower_outer
    caudal_lower_root = [(316.0, 404.0 + 62.0 * i / max(1, len(caudal_lower) - 1)) for i in range(len(caudal_lower))]

    # Pointed translucent paired pelvic fins
    pelvic = [
        (838.0, 574.0), (806.0, 624.0), (766.0, 668.0), (724.0, 702.0),
        (680.0, 720.0), (686.0, 678.0), (674.0, 664.0), (696.0, 616.0),
        (722.0, 574.0),
    ]
    pelvic_root = [(832.0 - 12.5 * i, 568.0) for i in range(len(pelvic))]

    # Translucent hyaline aqua rowing pectoral paddles seated flush on flank
    paddle = [
        (866.0, 424.0), (812.0, 398.0), (754.0, 374.0), (700.0, 360.0), (668.0, 370.0),
        (660.0, 404.0), (678.0, 446.0), (722.0, 480.0), (778.0, 498.0), (836.0, 502.0),
        (870.0, 484.0),
    ]
    pect_root = [(870.0 - 0.5 * i, 430.0 + 5.4 * i) for i in range(len(paddle))]
    pect_root_r = [flank_radius_at(rx, ry) - 0.002 for (rx, ry) in pect_root]

    return [
        FinFanSpec(
            root=median_root(dorsal, 394.0, 1, 14.0),
            edge=dorsal,
            thickness=0.0064,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0024,
            ripple_freq=math.pi,
        ),
        FinFanSpec(
            root=median_root(anal, 398.0, 2, -14.0),
            edge=anal,
            thickness=0.0064,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0022,
            ripple_freq=2.8,
        ),
        FinFanSpec(
            root=caudal_upper_root,
            edge=caudal_upper,
            thickness=0.0056,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0018,
            ripple_freq=math.pi,
        ),
        FinFanSpec(
            root=caudal_lower_root,
            edge=caudal_lower,
            thickness=0.0056,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0018,
            ripple_freq=math.pi,
        ),
        FinFanSpec(
            root=pelvic_root,
            edge=pelvic,
            thickness=0.0040,
            base_fn=lambda f, j: 0.024 + 0.044 * f,
            paired=True,
            ripple_amp=0.0014,
        ),
        FinFanSpec(
            root=pect_root,
            edge=paddle,
            thickness=0.0030,
            base_fn=lambda f, j: pect_root_r[j] + 0.014 * math.sqrt(max(0.0, f)) + (0.092 - 0.022 * ((j - 5) / 6.0) ** 2) * (f ** 1.08),
            paired=True,
            paddle=True,
            ripple_amp=0.0015,
        ),
    ]


SPEC = StudioFishSpec(
    species_id="blue-green-chromis",
    display_name="Blue-Green Chromis",
    scientific_name="Chromis viridis",
    builder_file=Path(__file__),
    profile_path=REPO_ROOT / "docs/asset-evidence/aq191/originals/blue-green-chromis.png",
    profile_source_url="https://github.com/ryantrappy/aquarium-homepage/blob/main/docs/asset-evidence/aq191/originals/blue-green-chromis.png",
    scratch_dir=SCRATCH_DIR,
    swim_clip_name="blue_green_chromis_school_swim",
    attribution="Original $0 sculpted, rigged, and animated Blue-green chromis (Chromis viridis) authored in Blender 5.2.3 LTS with PBR maps derived from the original AQ-191 studio profile.",
    x_tail=43.0,
    x_snout=1131.0,
    y_min_ref=132.0,
    y_max_ref=723.0,
    cy=408.0,
    eye_x=1022.0,
    eye_y=380.0,
    eye_rx=42.0,
    eye_ry=41.0,
    eye_dome=0.016,
    eye_cornea_rough=0.09,
    # Oval compressed planktivore damselfish body tapering cleanly to deeply forked tail peduncle
    sections_snout_to_tail=[
        (1131, 412, 434, 0.002),
        (1112, 378, 452, 0.032),
        (1085, 344, 472, 0.068),
        (1055, 314, 492, 0.102),
        (1020, 286, 512, 0.132),
        (975,  260, 534, 0.156),
        (920,  238, 558, 0.174),
        (855,  222, 574, 0.186),
        (780,  218, 576, 0.190),
        (700,  226, 574, 0.182),
        (615,  242, 566, 0.166),
        (530,  266, 548, 0.140),
        (450,  298, 518, 0.106),
        (385,  334, 486, 0.072),
        (338,  348, 468, 0.044),
        (308,  346, 466, 0.018),
    ],
    flank_pow=0.84,
    seam_xs=[308.0, 900.0, 1020.0, 1084.0, 1131.0],
    seam_ys=[406.0, 436.0, 444.0, 440.0, 418.0],
    mouth_open_x=1072.0,
    jaw_start_x=1044.0,
    jaw_pivot_xy=(1062.0, 456.0),
    operc_pivot_xy=(905.0, 412.0),
    operc_x_range=(878.0, 976.0),
    operc_edge_x=894.0,
    operc_y_range=(314.0, 504.0),
    pect_root_xy=(868.0, 460.0),
    pect_box=(352, 514, 650, 886),
    pect_alpha=0.64,
    spine_amps_deg=[-0.8, 1.0, 3.4, 8.6, 16.2, 24.5],
    pect_sweep_amp_deg=26.0,
    reconstruct_flank_and_pectoral=reconstruct_flank_and_pectoral,
    build_fins=build_fins,
    head_cam_loc=(-1.72, -1.55, 0.14),
    head_cam_target=(0.0, -0.36, 0.0),
)

if __name__ == "__main__":
    build_studio_fish(SPEC)
