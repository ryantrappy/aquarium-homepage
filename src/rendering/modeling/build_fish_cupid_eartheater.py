"""Original $0 Blender 5.2.3 LTS Builder: Cupid Eartheater (`cupid-eartheater`).

Species: Biotodoma wavrini (Orinoco / Rio Negro cupid eartheater), middle & upper Rio Negro quartz sand-sifter.
FishBase max: 10.0 cm SL (~12.5 cm TL). Project render target: 4.75 in.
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

SCRATCH_DIR = Path("/Users/ryantrapp/.gemini/antigravity/brain/79583674-1c7c-4745-bb40-da246c49696a/scratch/aq216-debug")
FRESHWATER_ASSETS_DIR = REPO_ROOT / "src/rendering/assets/freshwater"
PUBLIC_FRESHWATER_DIR = REPO_ROOT / "public/fish-freshwater"


def reconstruct_flank_and_pectoral(rgb: np.ndarray, alpha: np.ndarray, x: np.ndarray, y: np.ndarray):
    # Pectoral box: y in [375, 530] (155px), x in [645, 845] (200px)
    pect_patch = rgb[375:530, 645:845].copy()
    py, px = np.mgrid[:155, :200]
    ang = np.arctan2(py - 76.0, px - 188.0)
    rays = 0.5 + 0.5 * np.sin(ang * 32.0)
    warm_pearl = np.array([0.86, 0.79, 0.66], dtype=np.float32)
    pect_patch = np.clip(
        0.64 * pect_patch + 0.36 * warm_pearl[None, None, :] * (0.86 + 0.18 * rays[:, :, None]),
        0.0,
        1.0,
    )
    dx_p = x - 832.0
    dy_p = y - 444.0
    along = -0.96 * dx_p + 0.15 * dy_p
    perp = -0.15 * dx_p - 0.96 * dy_p
    half_w = np.interp(along, [-8, 0, 50, 120, 168, 190], [0, 30, 46, 50, 36, 0])
    pect_mask = (
        np_smoothstep(-4.0, 14.0, half_w - np.abs(perp))
        * np_smoothstep(-6.0, 10.0, along)
        * np_smoothstep(190.0, 156.0, along)
    )
    repaired = rgb.copy()
    mean_rgb = repaired.mean(axis=-1, keepdims=True)
    vivid = np.clip(mean_rgb + (repaired - mean_rgb) * 1.12, 0.0, 1.0)
    repaired = repaired + (vivid - repaired) * (0.34 * pect_mask[:, :, None])
    return repaired, pect_patch


def tune_pbr(rgb, normal, orm, xs2, ys2, eye_cornea, median_fin_mask):
    # Iridescent turquoise facial spangles & pearlescent flanks shimmer softly over quartz sand;
    # crisp black mid-flank blotch & eye bar stay velvety matte.
    rgb2 = rgb.reshape(rgb.shape[0] // 2, 2, rgb.shape[1] // 2, 2, 3).mean(axis=(1, 3))
    cyan_spangle = np.clip((rgb2[:, :, 2] + 0.55 * rgb2[:, :, 1] - 1.2 * rgb2[:, :, 0]) * 2.0, 0.0, 1.0)
    luma2 = rgb2 @ np.array([0.30, 0.56, 0.14], dtype=np.float32)
    pearl = np_smoothstep(0.42, 0.78, luma2)
    orm[:, :, 1] = np.clip(orm[:, :, 1] - (0.20 * cyan_spangle + 0.10 * pearl) * (1.0 - eye_cornea), 0.12, 0.88)
    return rgb, normal, orm


def build_fins(alpha: np.ndarray, sections: np.ndarray, flank_radius_at):
    def median_root(edge, end_x: float, col: int, inset: float):
        root = []
        for i, (xv, _) in enumerate(edge):
            px = xv + (end_x - xv) * (i / max(1, len(edge) - 1)) ** 2.1
            root.append((px, float(np.interp(px, sections[:, 0], sections[:, col])) + inset))
        return root

    # 1. Rose-amber spiny-to-soft pointed dorsal fin (x = 846..258)
    dorsal = sample_contour_top(alpha, list(range(844, 260, -20)) + [258], inset=2.5, y_max=298)
    dorsal += [(292.0, 224.0), (336.0, 272.0), (382.0, 316.0)]

    # 2. Pointed anal fin (x = 562..298)
    anal = sample_contour_bot(alpha, list(range(560, 300, -18)) + [298], inset=2.5, y_min=465)
    anal += [(338.0, 526.0), (386.0, 488.0)]

    # 3. Gently notched emarginate caudal fin (x = 298..96)
    caudal_top = []
    for xv in [296, 260, 224, 188, 152, 118, 98]:
        b = sample_band_bounds(alpha, xv, 248, 544)
        if b:
            caudal_top.append((float(xv), b[0] + 2.5))
    caudal_notch = [
        (98.0, 272.0), (112.0, 312.0), (122.0, 356.0), (126.0, 398.0),
        (124.0, 442.0), (116.0, 486.0), (108.0, 524.0),
    ]
    caudal_bot = []
    for xv in [114, 148, 184, 222, 260, 296]:
        b = sample_band_bounds(alpha, xv, 248, 544)
        if b:
            caudal_bot.append((float(xv), b[1] - 2.5))
    caudal = caudal_top + caudal_notch + caudal_bot

    # 4. Swept paired pelvic fins with delicate trailing tips (x = 818..582)
    pelvic = [
        (816.0, 540.0), (770.0, 588.0), (708.0, 628.0), (636.0, 650.0),
        (584.0, 662.0), (626.0, 616.0), (664.0, 574.0), (710.0, 544.0),
    ]
    pelvic_root = [(814.0 - 14.0 * i, 538.0 + 1.2 * i) for i in range(len(pelvic))]

    # 5. Paired translucent pectoral paddles
    paddle = [
        (834.0, 404.0), (784.0, 396.0), (722.0, 400.0), (668.0, 422.0),
        (654.0, 456.0), (674.0, 492.0), (724.0, 510.0), (780.0, 502.0), (832.0, 478.0),
    ]
    pect_root = [(836.0 - 0.5 * i, 408.0 + 8.4 * i) for i in range(len(paddle))]
    pect_root_r = [flank_radius_at(rx, ry) - 0.002 for (rx, ry) in pect_root]

    return [
        FinFanSpec(
            root=median_root(dorsal, 386.0, 1, 14.0),
            edge=dorsal,
            thickness=0.0052,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0018,
            ripple_freq=2.6,
        ),
        FinFanSpec(
            root=median_root(anal, 392.0, 2, -14.0),
            edge=anal,
            thickness=0.0052,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0018,
            ripple_freq=2.6,
        ),
        FinFanSpec(
            root=[(294.0, 336.0 + 116.0 * i / max(1, len(caudal) - 1)) for i in range(len(caudal))],
            edge=caudal,
            thickness=0.0046,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0016,
            ripple_freq=math.pi,
        ),
        FinFanSpec(
            root=pelvic_root,
            edge=pelvic,
            thickness=0.0038,
            base_fn=lambda f, j: 0.018 + 0.038 * f,
            paired=True,
            ripple_amp=0.0014,
        ),
        FinFanSpec(
            root=pect_root,
            edge=paddle,
            thickness=0.0028,
            base_fn=lambda f, j: pect_root_r[j] + 0.012 * math.sqrt(max(0.0, f)) + (0.086 - 0.018 * ((j - 4.0) / 5.0) ** 2) * (f ** 1.05),
            paired=True,
            paddle=True,
            ripple_amp=0.0014,
        ),
    ]


SPEC = StudioFishSpec(
    species_id="cupid-eartheater",
    display_name="Cupid Eartheater",
    scientific_name="Biotodoma wavrini",
    builder_file=Path(__file__),
    profile_path=REPO_ROOT / "docs/asset-evidence/aq216/originals/cupid-eartheater.png",
    profile_source_url="https://github.com/ryantrappy/aquarium-homepage/blob/main/docs/asset-evidence/aq216/originals/cupid-eartheater.png",
    scratch_dir=SCRATCH_DIR,
    swim_clip_name="cupid_eartheater_forage_glide",
    attribution="Original $0 sculpted, rigged, and animated Cupid eartheater (Biotodoma wavrini) authored in Blender 5.2.3 LTS with PBR maps derived from the original AQ-216 Rio Negro studio profile.",
    x_tail=93.0,
    x_snout=1112.0,
    y_min_ref=137.0,
    y_max_ref=666.0,
    cy=402.0,
    eye_x=974.0,
    eye_y=338.0,
    eye_rx=38.0,
    eye_ry=38.0,
    eye_dome=0.017,
    eye_cornea_rough=0.07,
    sections_snout_to_tail=[
        (1112, 404, 438, 0.004),
        (1082, 358, 466, 0.022),
        (1042, 314, 480, 0.044),
        (992,  274, 498, 0.070),
        (930,  230, 518, 0.094),
        (855,  206, 534, 0.114),
        (770,  202, 542, 0.128),
        (675,  212, 544, 0.132),
        (585,  230, 534, 0.124),
        (495,  260, 512, 0.106),
        (410,  298, 482, 0.080),
        (346,  330, 456, 0.056),
        (292,  334, 454, 0.028),
    ],
    flank_pow=0.88,
    belly_flatness=0.14,
    seam_xs=[292.0, 960.0, 1030.0, 1080.0, 1112.0],
    seam_ys=[398.0, 424.0, 428.0, 424.0, 420.0],
    mouth_open_x=1072.0,
    jaw_start_x=1030.0,
    jaw_pivot_xy=(1038.0, 452.0),
    operc_pivot_xy=(882.0, 402.0),
    operc_x_range=(840.0, 932.0),
    operc_edge_x=852.0,
    operc_y_range=(316.0, 496.0),
    pect_root_xy=(836.0, 444.0),
    pect_box=(375, 530, 645, 845),
    pect_alpha=0.56,
    pect_tail_delta=(0.08, 0.22, 0.02),
    spine_amps_deg=[-0.4, 0.5, 1.6, 5.0, 11.2, 18.2],
    pect_sweep_base_deg=9.0,
    pect_sweep_amp_deg=26.0,
    pect_feather_deg=14.0,
    reconstruct_flank_and_pectoral=reconstruct_flank_and_pectoral,
    tune_pbr=tune_pbr,
    build_fins=build_fins,
    normal_strength=0.72,
    head_cam_loc=(-1.72, -1.42, 0.18),
    head_cam_target=(0.0, -0.26, 0.0),
    output_assets_dir=FRESHWATER_ASSETS_DIR,
    output_public_dir=PUBLIC_FRESHWATER_DIR,
)

if __name__ == "__main__":
    build_studio_fish(SPEC)
