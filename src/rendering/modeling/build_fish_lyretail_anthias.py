"""Original $0 Blender 5.2.3 LTS Builder: Lyretail Anthias (`lyretail-anthias`).

Species: Pseudanthias squamipinnis (Sea goldie / Lyretail anthias).
FishBase max: 15 cm (5.9 in) TL. Project render target: 2.5 in.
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
    # Pectoral box: y in [408, 524] (116px), x in [646, 894] (248px)
    # 1. Translucent peach-tangerine rowing pectoral paddle
    pect_patch = rgb[408:524, 646:894].copy()
    py, px = np.mgrid[:116, :248]
    ang = np.arctan2(py - 58.0, px - 238.0)
    rays = 0.5 + 0.5 * np.sin(ang * 44.0)
    peach_tint = np.array([0.98, 0.54, 0.24], dtype=np.float32)
    pect_patch = np.clip(0.70 * pect_patch + 0.30 * peach_tint[None, None, :] * (0.90 + 0.16 * rays[:, :, None]), 0.0, 1.0)

    # 2. Reconstruct scaled coral-orange flank cleanly underneath the pectoral from just above
    src_y = np.clip(y - 102, 300, 412).astype(np.int32)
    src_x = np.clip(x - 8, 635, 872).astype(np.int32)
    reconstructed = rgb[src_y, src_x].copy()
    # Match lighter golden-apricot belly luminance smoothly toward y = 515
    belly_t = np_smoothstep(470.0, 520.0, y)
    reconstructed = np.clip(reconstructed * (1.0 + 0.14 * belly_t[:, :, None]), 0.0, 1.0)
    socket = np.exp(-((x - 882.0) / 22.0) ** 2 - ((y - 466.0) / 22.0) ** 2)
    reconstructed *= (1.0 - 0.10 * socket[:, :, None])

    dx_p = x - 884.0
    dy_p = y - 466.0
    along = -0.99 * dx_p - 0.12 * dy_p
    perp = 0.12 * dx_p - 0.99 * dy_p
    half_w = np.interp(along, [-14, 0, 50, 120, 185, 224, 240], [0, 34, 46, 52, 44, 24, 0])
    pect_mask = (
        np_smoothstep(-4.0, 12.0, half_w - np.abs(perp))
        * np_smoothstep(-10.0, 10.0, along)
        * np_smoothstep(240.0, 210.0, along)
        * np_smoothstep(894.0, 874.0, x)
    )
    out_rgb = rgb + (reconstructed - rgb) * pect_mask[:, :, None]
    return out_rgb, pect_patch


def build_fins(alpha: np.ndarray, sections: np.ndarray, flank_radius_at):
    def median_root(edge, end_x: float, col: int, inset: float):
        root = []
        for i, (xv, _) in enumerate(edge):
            px = xv + (end_x - xv) * (i / max(1, len(edge) - 1)) ** 2.2
            root.append((px, float(np.interp(px, sections[:, 0], sections[:, col])) + inset))
        return root

    # Spiny-to-soft dorsal crest with tall anterior 3rd dorsal spine
    dorsal = sample_contour_top(alpha, list(range(874, 356, -18)) + [350], inset=2.0, y_max=345)
    dorsal += [(352.0, 292.0), (380.0, 326.0), (422.0, 336.0)]

    # Pointed rear anal fin
    anal = sample_contour_bot(alpha, list(range(606, 376, -18)) + [368], inset=2.0, y_min=515)
    anal += [(374.0, 540.0), (398.0, 502.0), (432.0, 492.0)]

    # DEEPLY FORKED LUNATE LYRE CAUDAL FIN: two crisp lobes meeting cleanly at central notch (192, 412)
    # Start explicitly at (344, 352) so trailing dorsal tip never creates a stray peduncle spike!
    upper_outer = [(344.0, 352.0)]
    for xv in [316, 286, 256, 226, 196, 166, 136, 106, 80, 62]:
        b = sample_band_bounds(alpha, xv, 240, 412)
        if b:
            upper_outer.append((float(xv), b[0] + 2.0))
    upper_inner = []
    for xv in [78, 104, 130, 156, 178, 192]:
        b = sample_band_bounds(alpha, xv, 240, 418)
        if b:
            upper_inner.append((float(xv), b[1] - 2.0))
    caudal_upper = upper_outer + upper_inner
    caudal_upper_root = [(352.0, 352.0 + 63.0 * i / max(1, len(caudal_upper) - 1)) for i in range(len(caudal_upper))]

    lower_inner = []
    for xv in [192, 178, 156, 130, 104, 80]:
        b = sample_band_bounds(alpha, xv, 408, 585)
        if b:
            lower_inner.append((float(xv), b[0] + 2.0))
    lower_outer = []
    for xv in [68, 86, 112, 142, 172, 204, 236, 268, 304]:
        b = sample_band_bounds(alpha, xv, 408, 585)
        if b:
            lower_outer.append((float(xv), b[1] - 2.0))
    lower_outer.append((344.0, 474.0))
    caudal_lower = lower_inner + lower_outer
    caudal_lower_root = [(352.0, 409.0 + 65.0 * i / max(1, len(caudal_lower) - 1)) for i in range(len(caudal_lower))]

    # Pointed apricot-gold paired pelvic fins
    pelvic = [
        (850.0, 554.0), (818.0, 600.0), (776.0, 640.0), (736.0, 662.0),
        (708.0, 664.0), (714.0, 622.0), (734.0, 578.0), (764.0, 552.0),
    ]
    pelvic_root = [(844.0 - 13.0 * i, 548.0) for i in range(len(pelvic))]

    # Translucent peach-tangerine rowing pectoral paddles seated flush on flank
    paddle = [
        (882.0, 434.0), (836.0, 422.0), (776.0, 416.0), (714.0, 420.0), (668.0, 440.0),
        (654.0, 464.0), (676.0, 492.0), (726.0, 510.0), (788.0, 516.0), (846.0, 510.0),
        (884.0, 496.0),
    ]
    pect_root = [(886.0 - 0.5 * i, 438.0 + 5.6 * i) for i in range(len(paddle))]
    pect_root_r = [flank_radius_at(rx, ry) - 0.002 for (rx, ry) in pect_root]

    return [
        FinFanSpec(
            root=median_root(dorsal, 384.0, 1, 14.0),
            edge=dorsal,
            thickness=0.0068,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0026,
            ripple_freq=math.pi,
        ),
        FinFanSpec(
            root=median_root(anal, 396.0, 2, -14.0),
            edge=anal,
            thickness=0.0068,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0024,
            ripple_freq=2.8,
        ),
        FinFanSpec(
            root=caudal_upper_root,
            edge=caudal_upper,
            thickness=0.0060,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0018,
            ripple_freq=math.pi,
        ),
        FinFanSpec(
            root=caudal_lower_root,
            edge=caudal_lower,
            thickness=0.0060,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0018,
            ripple_freq=math.pi,
        ),
        FinFanSpec(
            root=pelvic_root,
            edge=pelvic,
            thickness=0.0040,
            base_fn=lambda f, j: 0.024 + 0.040 * f,
            paired=True,
            ripple_amp=0.0014,
        ),
        FinFanSpec(
            root=pect_root,
            edge=paddle,
            thickness=0.0030,
            base_fn=lambda f, j: pect_root_r[j] + 0.014 * math.sqrt(max(0.0, f)) + (0.094 - 0.022 * ((j - 5) / 6.0) ** 2) * (f ** 1.1),
            paired=True,
            paddle=True,
            ripple_amp=0.0016,
        ),
    ]


SPEC = StudioFishSpec(
    species_id="lyretail-anthias",
    display_name="Lyretail Anthias",
    scientific_name="Pseudanthias squamipinnis",
    builder_file=Path(__file__),
    profile_path=REPO_ROOT / "docs/asset-evidence/aq169/originals/lyretail-anthias.png",
    profile_source_url="https://github.com/ryantrappy/aquarium-homepage/blob/main/docs/asset-evidence/aq169/originals/lyretail-anthias.png",
    scratch_dir=SCRATCH_DIR,
    swim_clip_name="lyretail_anthias_school_swim",
    attribution="Original $0 sculpted, rigged, and animated Lyretail anthias (Pseudanthias squamipinnis) authored in Blender 5.2.3 LTS with PBR maps derived from the original AQ-169 studio profile.",
    x_tail=56.0,
    x_snout=1129.0,
    y_min_ref=143.0,
    y_max_ref=667.0,
    cy=402.0,
    eye_x=1032.0,
    eye_y=382.0,
    eye_rx=35.0,
    eye_ry=34.0,
    eye_dome=0.015,
    eye_cornea_rough=0.10,
    # Sleek fusiform planktivore body tapering cleanly to forked lyre caudal peduncle
    sections_snout_to_tail=[
        (1129, 416, 438, 0.002),
        (1108, 382, 460, 0.030),
        (1082, 354, 480, 0.062),
        (1054, 332, 494, 0.090),
        (1022, 308, 510, 0.116),
        (982,  284, 526, 0.138),
        (934,  262, 540, 0.154),
        (878,  248, 550, 0.166),
        (812,  246, 552, 0.170),
        (736,  250, 550, 0.166),
        (652,  262, 544, 0.154),
        (566,  280, 532, 0.136),
        (484,  304, 514, 0.110),
        (414,  332, 492, 0.076),
        (366,  348, 478, 0.044),
        (342,  352, 474, 0.018),
    ],
    flank_pow=0.84,
    seam_xs=[342.0, 900.0, 1020.0, 1072.0, 1129.0],
    seam_ys=[414.0, 438.0, 446.0, 450.0, 424.0],
    mouth_open_x=1066.0,
    jaw_start_x=1036.0,
    jaw_pivot_xy=(1056.0, 464.0),
    operc_pivot_xy=(920.0, 428.0),
    operc_x_range=(884.0, 982.0),
    operc_edge_x=902.0,
    operc_y_range=(336.0, 512.0),
    pect_root_xy=(882.0, 466.0),
    pect_box=(408, 524, 646, 894),
    pect_alpha=0.68,
    spine_amps_deg=[-0.9, 1.1, 3.6, 8.8, 16.5, 25.0],
    pect_sweep_amp_deg=24.0,
    reconstruct_flank_and_pectoral=reconstruct_flank_and_pectoral,
    build_fins=build_fins,
    head_cam_loc=(-1.70, -1.55, 0.14),
    head_cam_target=(0.0, -0.36, 0.0),
)

if __name__ == "__main__":
    build_studio_fish(SPEC)
