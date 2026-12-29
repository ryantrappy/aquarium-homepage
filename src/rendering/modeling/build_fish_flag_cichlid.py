"""Original $0 Blender 5.2.3 LTS Builder: Flag Cichlid / Festivum (`flag-cichlid`).

Species: Mesonauta insignis (Festivum / Flag cichlid), upper & middle Rio Negro flooded-forest canopy cichlid.
FishBase max: 12.4 cm SL (~20 cm TL). Project render target: 5.5 in.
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
    # Pectoral box: y in [375, 535] (160px), x in [645, 845] (200px)
    pect_patch = rgb[375:535, 645:845].copy()
    py, px = np.mgrid[:160, :200]
    ang = np.arctan2(py - 78.0, px - 188.0)
    rays = 0.5 + 0.5 * np.sin(ang * 32.0)
    warm_amber = np.array([0.82, 0.74, 0.54], dtype=np.float32)
    pect_patch = np.clip(
        0.64 * pect_patch + 0.36 * warm_amber[None, None, :] * (0.86 + 0.20 * rays[:, :, None]),
        0.0,
        1.0,
    )
    dx_p = x - 832.0
    dy_p = y - 446.0
    along = -0.96 * dx_p + 0.16 * dy_p
    perp = -0.16 * dx_p - 0.96 * dy_p
    half_w = np.interp(along, [-8, 0, 50, 120, 168, 190], [0, 32, 48, 52, 38, 0])
    pect_mask = (
        np_smoothstep(-4.0, 14.0, half_w - np.abs(perp))
        * np_smoothstep(-6.0, 10.0, along)
        * np_smoothstep(190.0, 156.0, along)
    )
    repaired = rgb.copy()
    mean_rgb = repaired.mean(axis=-1, keepdims=True)
    vivid = np.clip(mean_rgb + (repaired - mean_rgb) * 1.14, 0.0, 1.0)
    repaired = repaired + (vivid - repaired) * (0.36 * pect_mask[:, :, None])
    return repaired, pect_patch


def tune_pbr(rgb, normal, orm, xs2, ys2, eye_cornea, median_fin_mask):
    # Subtle metallic turquoise/olive scale sheen while keeping the jet-black diagonal flag stripe velvety
    rgb2 = rgb.reshape(rgb.shape[0] // 2, 2, rgb.shape[1] // 2, 2, 3).mean(axis=(1, 3))
    luma2 = rgb2 @ np.array([0.30, 0.56, 0.14], dtype=np.float32)
    sheen = np_smoothstep(0.28, 0.65, luma2)
    orm[:, :, 1] = np.clip(orm[:, :, 1] - 0.14 * sheen * (1.0 - eye_cornea), 0.14, 0.88)
    return rgb, normal, orm


def build_fins(alpha: np.ndarray, sections: np.ndarray, flank_radius_at):
    def median_root(edge, end_x: float, col: int, inset: float):
        root = []
        for i, (xv, _) in enumerate(edge):
            px = xv + (end_x - xv) * (i / max(1, len(edge) - 1)) ** 2.1
            root.append((px, float(np.interp(px, sections[:, 0], sections[:, col])) + inset))
        return root

    # 1. Sweeping dorsal fin carrying the black diagonal bar to its rear pointed tip (x = 846..210)
    dorsal = sample_contour_top(alpha, list(range(844, 212, -22)) + [212], inset=3.0, y_max=280)
    dorsal += [(242.0, 168.0), (274.0, 224.0), (306.0, 278.0), (350.0, 302.0)]

    # 2. Pointed spotted anal fin (x = 636..210) — strictly bounded above y=620 so we never
    #    sample the longer trailing pelvic filament passing below the anal margin.
    anal = []
    for xv in list(range(636, 212, -20)) + [212]:
        b = sample_band_bounds(alpha, xv, 465, 620)
        if b:
            anal.append((float(xv), min(614.0, b[1] - 3.0)))
    anal += [(256.0, 540.0), (298.0, 496.0), (346.0, 464.0)]

    # 3. Broad gently rounded spotted caudal fin (x = 296..96)
    caudal_top = []
    for xv in [294, 260, 224, 188, 152, 120]:
        b = sample_band_bounds(alpha, xv, 236, 550)
        if b:
            caudal_top.append((float(xv), b[0] + 2.5))
    caudal_back = []
    for yv in range(266, 526, 20):
        rxs = np.where(alpha[yv, :180] > 0.5)[0]
        if len(rxs):
            caudal_back.append((float(rxs[0]) + 2.5, float(yv)))
    caudal_bot = []
    for xv in [124, 156, 192, 228, 262, 294]:
        b = sample_band_bounds(alpha, xv, 236, 550)
        if b:
            caudal_bot.append((float(xv), b[1] - 2.5))
    caudal = caudal_top + caudal_back + caudal_bot

    # 4. Paired elongated pelvic streamer fins (clean tapered ribbon, x = 822..536)
    pelvic = [
        (822.0, 568.0), (776.0, 616.0), (712.0, 648.0), (636.0, 672.0),
        (548.0, 690.0), (604.0, 654.0), (668.0, 614.0), (718.0, 576.0),
    ]
    pelvic_root = [(820.0 - 14.0 * i, 566.0 + 1.2 * i) for i in range(len(pelvic))]

    # 5. Paired translucent pectoral paddles
    paddle = [
        (834.0, 404.0), (784.0, 394.0), (722.0, 398.0), (668.0, 420.0),
        (654.0, 458.0), (674.0, 496.0), (724.0, 514.0), (780.0, 506.0), (832.0, 480.0),
    ]
    pect_root = [(836.0 - 0.5 * i, 408.0 + 8.6 * i) for i in range(len(paddle))]
    pect_root_r = [flank_radius_at(rx, ry) - 0.002 for (rx, ry) in pect_root]

    return [
        FinFanSpec(
            root=median_root(dorsal, 356.0, 1, 14.0),
            edge=dorsal,
            thickness=0.0052,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0018,
            ripple_freq=2.6,
        ),
        FinFanSpec(
            root=median_root(anal, 354.0, 2, -14.0),
            edge=anal,
            thickness=0.0052,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0018,
            ripple_freq=2.6,
        ),
        FinFanSpec(
            root=[(292.0, 324.0 + 124.0 * i / max(1, len(caudal) - 1)) for i in range(len(caudal))],
            edge=caudal,
            thickness=0.0046,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0016,
            ripple_freq=math.pi,
        ),
        FinFanSpec(
            root=pelvic_root,
            edge=pelvic,
            thickness=0.0036,
            base_fn=lambda f, j: 0.016 + 0.036 * f,
            paired=True,
            ripple_amp=0.0014,
        ),
        FinFanSpec(
            root=pect_root,
            edge=paddle,
            thickness=0.0028,
            base_fn=lambda f, j: pect_root_r[j] + 0.012 * math.sqrt(max(0.0, f)) + (0.088 - 0.018 * ((j - 4.0) / 5.0) ** 2) * (f ** 1.05),
            paired=True,
            paddle=True,
            ripple_amp=0.0014,
        ),
    ]


SPEC = StudioFishSpec(
    species_id="flag-cichlid",
    display_name="Flag Cichlid",
    scientific_name="Mesonauta insignis",
    builder_file=Path(__file__),
    profile_path=REPO_ROOT / "docs/asset-evidence/aq216/originals/flag-cichlid.png",
    profile_source_url="https://github.com/ryantrappy/aquarium-homepage/blob/main/docs/asset-evidence/aq216/originals/flag-cichlid.png",
    scratch_dir=SCRATCH_DIR,
    swim_clip_name="flag_cichlid_canopy_glide",
    attribution="Original $0 sculpted, rigged, and animated Flag cichlid / Festivum (Mesonauta insignis) authored in Blender 5.2.3 LTS with PBR maps derived from the original AQ-216 Rio Negro studio profile.",
    x_tail=93.0,
    x_snout=1112.0,
    y_min_ref=99.0,
    y_max_ref=703.0,
    cy=398.0,
    eye_x=978.0,
    eye_y=342.0,
    eye_rx=36.0,
    eye_ry=36.0,
    eye_dome=0.016,
    eye_cornea_rough=0.07,
    sections_snout_to_tail=[
        (1112, 396, 418, 0.004),
        (1082, 344, 444, 0.020),
        (1042, 302, 470, 0.042),
        (992,  262, 502, 0.068),
        (930,  220, 534, 0.092),
        (855,  188, 560, 0.112),
        (770,  176, 574, 0.124),
        (675,  176, 578, 0.128),
        (585,  188, 572, 0.122),
        (495,  214, 550, 0.106),
        (410,  260, 514, 0.082),
        (346,  310, 464, 0.056),
        (288,  320, 448, 0.026),
    ],
    flank_pow=0.90,
    seam_xs=[288.0, 955.0, 1030.0, 1080.0, 1112.0],
    seam_ys=[386.0, 408.0, 410.0, 406.0, 404.0],
    mouth_open_x=1072.0,
    jaw_start_x=1032.0,
    jaw_pivot_xy=(1038.0, 434.0),
    operc_pivot_xy=(882.0, 406.0),
    operc_x_range=(840.0, 934.0),
    operc_edge_x=852.0,
    operc_y_range=(318.0, 500.0),
    pect_root_xy=(836.0, 446.0),
    pect_box=(375, 535, 645, 845),
    pect_alpha=0.56,
    pect_tail_delta=(0.08, 0.22, 0.02),
    spine_amps_deg=[-0.3, 0.5, 1.5, 4.8, 10.6, 17.4],
    pect_sweep_base_deg=9.0,
    pect_sweep_amp_deg=26.0,
    pect_feather_deg=14.0,
    reconstruct_flank_and_pectoral=reconstruct_flank_and_pectoral,
    tune_pbr=tune_pbr,
    build_fins=build_fins,
    normal_strength=0.70,
    head_cam_loc=(-1.72, -1.40, 0.18),
    head_cam_target=(0.0, -0.26, 0.0),
    output_assets_dir=FRESHWATER_ASSETS_DIR,
    output_public_dir=PUBLIC_FRESHWATER_DIR,
)

if __name__ == "__main__":
    build_studio_fish(SPEC)
