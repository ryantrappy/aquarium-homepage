"""Original $0 Blender 5.2.3 LTS Builder: Tailspot Blenny (`tailspot-blenny`).

Species: Ecsenius stigmatura (Tailspot combtooth blenny).
FishBase max: 6 cm (2.4 in) TL. Project render target: 2.25 in.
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
)

SCRATCH_DIR = Path("/Users/ryantrapp/.gemini/antigravity/brain/79583674-1c7c-4745-bb40-da246c49696a/scratch/aq192-debug")


def reconstruct_flank_and_pectoral(rgb: np.ndarray, alpha: np.ndarray, x: np.ndarray, y: np.ndarray):
    # Pectoral box: y in [386, 560] (174px), x in [684, 896] (212px)
    # 1. Translucent smoky-amber blenny pectoral paddle
    pect_patch = rgb[386:560, 684:896].copy()
    py, px = np.mgrid[:174, :212]
    ang = np.arctan2(py - 84.0, px - 198.0)
    rays = 0.5 + 0.5 * np.sin(ang * 40.0)
    tan_tint = np.array([0.74, 0.68, 0.58], dtype=np.float32)
    pect_patch = np.clip(
        0.72 * pect_patch + 0.28 * tan_tint[None, None, :] * (0.90 + 0.16 * rays[:, :, None]),
        0.0,
        1.0,
    )

    # 2. Reconstruct smooth scaleless bronze-taupe blenny flank underneath pectoral
    src_y = np.clip(y - 88, 308, 396).astype(np.int32)
    src_x = np.clip(x - 8, 670, 872).astype(np.int32)
    reconstructed = rgb[src_y, src_x].copy()
    belly_t = np_smoothstep(468.0, 528.0, y)
    pale_belly = np.array([0.66, 0.62, 0.58], dtype=np.float32)
    reconstructed = np.clip(
        reconstructed * (1.0 - 0.34 * belly_t[:, :, None]) + pale_belly[None, None, :] * (0.34 * belly_t[:, :, None]),
        0.0,
        1.0,
    )
    socket = np.exp(-((x - 884.0) / 18.0) ** 2 - ((y - 462.0) / 22.0) ** 2)
    reconstructed *= (1.0 - 0.12 * socket[:, :, None])

    dx_p = x - 884.0
    dy_p = y - 464.0
    along = -0.98 * dx_p + 0.14 * dy_p
    perp = -0.14 * dx_p - 0.98 * dy_p
    half_w = np.interp(along, [-12, 0, 44, 108, 160, 190, 204], [0, 42, 58, 72, 64, 34, 0])
    pect_mask = (
        np_smoothstep(-4.0, 14.0, half_w - np.abs(perp))
        * np_smoothstep(-8.0, 10.0, along)
        * np_smoothstep(204.0, 174.0, along)
        * np_smoothstep(890.0, 868.0, x)
    )
    out_rgb = rgb + (reconstructed - rgb) * (0.80 * pect_mask[:, :, None])
    return out_rgb, pect_patch


def tune_pbr(rgb, normal, orm, xs2, ys2, eye_cornea, median_fin_mask):
    # Combtooth blennies are scaleless with smooth satin-velvet skin; keep fin-ray normals crisp.
    normal[:, :, 0] *= 0.62 + 0.55 * median_fin_mask
    normal[:, :, 1] *= 0.62 + 0.55 * median_fin_mask
    normal /= np.linalg.norm(normal, axis=-1, keepdims=True)
    skin_r = 0.46 * (1.0 - median_fin_mask) + 0.56 * median_fin_mask
    orm[:, :, 1] = skin_r * (1.0 - eye_cornea) + 0.08 * eye_cornea
    return rgb, normal, orm


def build_fins(alpha: np.ndarray, sections: np.ndarray, flank_radius_at):
    def median_root(edge, end_x: float, col: int, inset: float):
        root = []
        for i, (xv, _) in enumerate(edge):
            px = xv + (end_x - xv) * (i / max(1, len(edge) - 1)) ** 2.1
            root.append((px, float(np.interp(px, sections[:, 0], sections[:, col])) + inset))
        return root

    # 1. Long continuous creamy-translucent notched combtooth-blenny dorsal fin (x = 900..272)
    dorsal = []
    for xv in list(range(898, 280, -18)) + [272]:
        b = sample_band_bounds(alpha, xv, 196, 362)
        if b:
            dorsal.append((float(xv), b[0] + 2.0))
    dorsal += [(274.0, 336.0), (294.0, 358.0), (326.0, 362.0)]

    # 2. Long scalloped translucent anal fin (x = 618..272, y strictly <= 592 to exclude pelvics)
    anal = []
    for xv in list(range(616, 280, -18)) + [272]:
        b = sample_band_bounds(alpha, xv, 476, 592)
        if b:
            anal.append((float(xv), b[1] - 2.0))
    anal += [(274.0, 514.0), (296.0, 486.0), (326.0, 482.0)]

    # 3. Broad truncate-emarginate sheer rayed caudal fin (x = 244..56)
    caudal_top = []
    for xv in [242, 214, 184, 154, 124, 96, 72]:
        b = sample_band_bounds(alpha, xv, 282, 560)
        if b:
            caudal_top.append((float(xv), b[0] + 2.0))
    caudal_back = []
    for yv in range(298, 546, 16):
        rxs = np.where(alpha[yv, :115] > 0.5)[0]
        if len(rxs):
            caudal_back.append((float(rxs[0]) + 2.0, float(yv)))
    caudal_bot = []
    for xv in [74, 98, 126, 156, 186, 216, 242]:
        b = sample_band_bounds(alpha, xv, 282, 560)
        if b:
            caudal_bot.append((float(xv), b[1] - 2.0))
    caudal = caudal_top + caudal_back + caudal_bot

    # 4. Slender pointed benthic perching pelvic fins (x = 928..824)
    pelvic = [
        (926.0, 522.0), (912.0, 566.0), (890.0, 602.0), (866.0, 618.0),
        (826.0, 631.0), (848.0, 596.0), (856.0, 564.0), (888.0, 528.0),
    ]
    pelvic_root = [(922.0 - 7.5 * i, 516.0) for i in range(len(pelvic))]

    # 5. Rounded translucent rowing pectoral paddles seated flush on shoulder
    paddle = [
        (884.0, 418.0), (824.0, 396.0), (762.0, 394.0), (712.0, 414.0), (690.0, 452.0),
        (700.0, 496.0), (738.0, 536.0), (792.0, 554.0), (846.0, 546.0), (882.0, 516.0),
        (890.0, 484.0),
    ]
    pect_root = [(888.0 - 0.5 * i, 424.0 + 7.0 * i) for i in range(len(paddle))]
    pect_root_r = [flank_radius_at(rx, ry) - 0.002 for (rx, ry) in pect_root]

    return [
        FinFanSpec(
            root=median_root(dorsal, 304.0, 1, 14.0),
            edge=dorsal,
            thickness=0.0062,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0022,
            ripple_freq=math.pi,
        ),
        FinFanSpec(
            root=median_root(anal, 304.0, 2, -14.0),
            edge=anal,
            thickness=0.0062,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0022,
            ripple_freq=2.8,
        ),
        FinFanSpec(
            root=[(240.0, 358.0 + 124.0 * i / max(1, len(caudal) - 1)) for i in range(len(caudal))],
            edge=caudal,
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
            thickness=0.0032,
            base_fn=lambda f, j: pect_root_r[j] + 0.014 * math.sqrt(max(0.0, f)) + (0.094 - 0.022 * ((j - 5) / 6.0) ** 2) * (f ** 1.08),
            paired=True,
            paddle=True,
            ripple_amp=0.0016,
        ),
    ]


SPEC = StudioFishSpec(
    species_id="tailspot-blenny",
    display_name="Tailspot Blenny",
    scientific_name="Ecsenius stigmatura",
    builder_file=Path(__file__),
    profile_path=REPO_ROOT / "docs/asset-evidence/aq192/originals/tailspot-blenny.png",
    profile_source_url="https://github.com/ryantrappy/aquarium-homepage/blob/main/docs/asset-evidence/aq192/originals/tailspot-blenny.png",
    scratch_dir=SCRATCH_DIR,
    swim_clip_name="tailspot_blenny_sinuate_swim",
    attribution="Original $0 sculpted, rigged, and animated Tailspot blenny (Ecsenius stigmatura) authored in Blender 5.2.3 LTS with PBR maps derived from the original AQ-192 studio profile.",
    x_tail=55.0,
    x_snout=1138.0,
    y_min_ref=201.0,
    y_max_ref=631.0,
    cy=408.0,
    eye_x=1060.0,
    eye_y=351.0,
    eye_rx=37.0,
    eye_ry=36.0,
    eye_dome=0.018,
    eye_cornea_rough=0.07,
    # Elongated scaleless combtooth-blenny body with characteristic steep blunt forehead
    sections_snout_to_tail=[
        (1138, 406, 444, 0.008),
        (1124, 346, 472, 0.054),
        (1096, 314, 488, 0.098),
        (1056, 294, 496, 0.132),
        (1004, 282, 504, 0.154),
        (946,  274, 512, 0.166),
        (880,  272, 520, 0.170),
        (800,  276, 526, 0.166),
        (712,  284, 528, 0.158),
        (620,  296, 526, 0.146),
        (528,  310, 516, 0.130),
        (436,  328, 502, 0.112),
        (352,  346, 486, 0.090),
        (292,  358, 478, 0.064),
        (254,  362, 478, 0.036),
        (236,  358, 482, 0.012),
    ],
    flank_pow=0.80,
    belly_flatness=0.12,
    seam_xs=[236.0, 960.0, 1062.0, 1104.0, 1138.0],
    seam_ys=[420.0, 444.0, 464.0, 446.0, 440.0],
    mouth_open_x=1094.0,
    jaw_start_x=1062.0,
    jaw_pivot_xy=(1076.0, 474.0),
    operc_pivot_xy=(902.0, 412.0),
    operc_x_range=(880.0, 956.0),
    operc_edge_x=892.0,
    operc_y_range=(332.0, 494.0),
    pect_root_xy=(882.0, 456.0),
    pect_box=(386, 560, 684, 896),
    pect_alpha=0.64,
    pect_tail_delta=(0.10, 0.24, 0.03),
    spine_amps_deg=[-0.8, 1.0, 3.2, 8.0, 15.5, 24.0],
    pect_sweep_base_deg=8.0,
    pect_sweep_amp_deg=26.0,
    reconstruct_flank_and_pectoral=reconstruct_flank_and_pectoral,
    tune_pbr=tune_pbr,
    build_fins=build_fins,
    normal_strength=0.68,
    head_cam_loc=(-1.72, -1.55, 0.16),
    head_cam_target=(0.0, -0.36, 0.0),
)

if __name__ == "__main__":
    build_studio_fish(SPEC)
