"""Original $0 Blender 5.2.3 LTS Builder: Rio Negro Dwarf Cichlid (`rio-negro-dwarf-cichlid`).

Species: Apistogramma paucisquamis (Barcelos / Few-scaled dwarf cichlid), endemic to middle & lower Rio Negro leaf-litter caves.
FishBase max: 3.4 cm SL (~5 cm TL with lyre filaments). Project render target: 2.5 in.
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

SCRATCH_DIR = Path("/Users/ryantrapp/.gemini/antigravity/brain/79583674-1c7c-4745-bb40-da246c49696a/scratch/aq218-debug")
FRESHWATER_ASSETS_DIR = REPO_ROOT / "src/rendering/assets/freshwater"
PUBLIC_FRESHWATER_DIR = REPO_ROOT / "public/fish-freshwater"


def reconstruct_flank_and_pectoral(rgb: np.ndarray, alpha: np.ndarray, x: np.ndarray, y: np.ndarray):
    # Pectoral box: y in [382, 504] (122px), x in [676, 876] (200px)
    pect_patch = rgb[382:504, 676:876].copy()
    py, px = np.mgrid[:122, :200]
    ang = np.arctan2(py - 60.0, px - 184.0)
    rays = 0.5 + 0.5 * np.sin(ang * 30.0)
    tangerine_gold = np.array([0.88, 0.56, 0.24], dtype=np.float32)
    pect_patch = np.clip(
        0.66 * pect_patch + 0.34 * tangerine_gold[None, None, :] * (0.86 + 0.18 * rays[:, :, None]),
        0.0,
        1.0,
    )
    dx_p = x - 860.0
    dy_p = y - 444.0
    along = -0.97 * dx_p + 0.14 * dy_p
    perp = -0.14 * dx_p - 0.97 * dy_p
    half_w = np.interp(along, [-8, 0, 50, 120, 165, 185], [0, 28, 42, 46, 32, 0])
    pect_mask = (
        np_smoothstep(-4.0, 14.0, half_w - np.abs(perp))
        * np_smoothstep(-6.0, 10.0, along)
        * np_smoothstep(186.0, 154.0, along)
    )
    repaired = rgb.copy()
    mean_rgb = repaired.mean(axis=-1, keepdims=True)
    vivid = np.clip(mean_rgb + (repaired - mean_rgb) * 1.12, 0.0, 1.0)
    repaired = repaired + (vivid - repaired) * (0.30 * pect_mask[:, :, None])
    return repaired, pect_patch


def tune_pbr(rgb, normal, orm, xs2, ys2, eye_cornea, median_fin_mask):
    # Neon-turquoise cheek spangles & metallic blue-green longitudinal sheen catch overhead blackwater
    # beams cleanly, while the dark lateral band stays velvety matte.
    rgb2 = rgb.reshape(rgb.shape[0] // 2, 2, rgb.shape[1] // 2, 2, 3).mean(axis=(1, 3))
    cyan_shine = np.clip((rgb2[:, :, 2] + 0.65 * rgb2[:, :, 1] - 1.15 * rgb2[:, :, 0]) * 2.2, 0.0, 1.0)
    luma2 = rgb2 @ np.array([0.30, 0.56, 0.14], dtype=np.float32)
    dark_band = 1.0 - np_smoothstep(0.08, 0.24, luma2)
    orm[:, :, 1] = np.clip(orm[:, :, 1] + (0.10 * dark_band - 0.24 * cyan_shine) * (1.0 - eye_cornea), 0.10, 0.88)
    return rgb, normal, orm


def build_fins(alpha: np.ndarray, sections: np.ndarray, flank_radius_at):
    def median_root(edge, end_x: float, col: int, inset: float):
        root = []
        for i, (xv, _) in enumerate(edge):
            px = xv + (end_x - xv) * (i / max(1, len(edge) - 1)) ** 2.0
            root.append((px, float(np.interp(px, sections[:, 0], sections[:, col])) + inset))
        return root

    # 1. Tall serrated neon-turquoise & orange dorsal crest with long pointed rear tip (x = 876..248)
    dorsal = []
    for xv in list(range(874, 260, -22)) + [250]:
        b = sample_band_bounds(alpha, xv, 102, 326)
        if b:
            dorsal.append((float(xv), b[0] + 2.0))
    dorsal += [(326.0, 232.0), (388.0, 286.0), (456.0, 322.0)]

    # 2. Pointed fiery orange-and-turquoise anal fin (x = 606..280)
    anal = []
    for xv in list(range(604, 290, -20)) + [282]:
        b = sample_band_bounds(alpha, xv, 460, 594)
        if b:
            anal.append((float(xv), b[1] - 2.0))
    anal += [(362.0, 524.0), (434.0, 474.0)]

    # 3. Vertically barred orange-margined lyre caudal fin (cleanly seated inside peduncle at x = 400, zero dorsal/anal bleed)
    caudal_top = [
        (394.0, 344.0), (356.0, 334.0), (314.0, 314.0), (268.0, 294.0),
        (220.0, 282.0), (172.0, 276.0), (128.0, 274.0), (98.0, 270.0),
    ]
    caudal_notch = [
        (168.0, 298.0), (198.0, 344.0), (202.0, 404.0), (198.0, 464.0), (166.0, 508.0),
    ]
    caudal_bot = [
        (110.0, 532.0), (156.0, 524.0), (206.0, 512.0), (256.0, 496.0),
        (306.0, 476.0), (352.0, 460.0), (394.0, 450.0),
    ]
    caudal = caudal_top + caudal_notch + caudal_bot

    # 4. Dramatic trailing tangerine pelvic filaments (x = 844..618)
    pelvic = [
        (842.0, 524.0), (808.0, 578.0), (756.0, 636.0), (694.0, 678.0),
        (652.0, 696.0), (620.0, 680.0), (674.0, 634.0), (712.0, 576.0), (748.0, 524.0),
    ]
    pelvic_root = [(840.0 - 10.5 * i, 520.0 + 0.6 * i) for i in range(len(pelvic))]

    # 5. Paired translucent golden-tangerine pectoral paddles (x = 862..688)
    paddle = [
        (860.0, 406.0), (812.0, 396.0), (748.0, 396.0), (694.0, 412.0),
        (686.0, 446.0), (706.0, 480.0), (758.0, 494.0), (816.0, 486.0), (860.0, 468.0),
    ]
    pect_root = [(862.0 - 0.5 * i, 408.0 + 7.4 * i) for i in range(len(paddle))]
    pect_root_r = [flank_radius_at(rx, ry) - 0.002 for (rx, ry) in pect_root]

    return [
        FinFanSpec(
            root=median_root(dorsal, 460.0, 1, 12.0),
            edge=dorsal,
            thickness=0.0046,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0018,
            ripple_freq=2.7,
        ),
        FinFanSpec(
            root=median_root(anal, 438.0, 2, -12.0),
            edge=anal,
            thickness=0.0046,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0018,
            ripple_freq=2.7,
        ),
        FinFanSpec(
            root=[(400.0, 344.0 + 106.0 * i / max(1, len(caudal) - 1)) for i in range(len(caudal))],
            edge=caudal,
            thickness=0.0040,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0018,
            ripple_freq=math.pi,
        ),
        FinFanSpec(
            root=pelvic_root,
            edge=pelvic,
            thickness=0.0034,
            base_fn=lambda f, j: 0.016 + 0.036 * f,
            paired=True,
            ripple_amp=0.0014,
        ),
        FinFanSpec(
            root=pect_root,
            edge=paddle,
            thickness=0.0026,
            base_fn=lambda f, j: pect_root_r[j] + 0.011 * math.sqrt(max(0.0, f)) + (0.084 - 0.016 * ((j - 4.0) / 5.0) ** 2) * (f ** 1.05),
            paired=True,
            paddle=True,
            ripple_amp=0.0014,
        ),
    ]


SPEC = StudioFishSpec(
    species_id="rio-negro-dwarf-cichlid",
    display_name="Rio Negro Dwarf Cichlid",
    scientific_name="Apistogramma paucisquamis",
    builder_file=Path(__file__),
    profile_path=REPO_ROOT / "docs/asset-evidence/aq218/originals/rio-negro-dwarf-cichlid.png",
    profile_source_url="https://github.com/ryantrappy/aquarium-homepage/blob/main/docs/asset-evidence/aq218/originals/rio-negro-dwarf-cichlid.png",
    scratch_dir=SCRATCH_DIR,
    swim_clip_name="dwarf_cichlid_cave_patrol",
    attribution="Original $0 sculpted, rigged, and animated male Barcelos / Rio Negro dwarf cichlid (Apistogramma paucisquamis) authored in Blender 5.2.3 LTS with PBR maps derived from the original AQ-218 Rio Negro studio profile.",
    x_tail=93.0,
    x_snout=1112.0,
    y_min_ref=103.0,
    y_max_ref=700.0,
    cy=402.0,
    eye_x=1004.0,
    eye_y=360.0,
    eye_rx=34.0,
    eye_ry=34.0,
    eye_dome=0.017,
    eye_cornea_rough=0.07,
    sections_snout_to_tail=[
        (1112, 396, 424, 0.004),
        (1080, 344, 452, 0.024),
        (1040, 314, 472, 0.046),
        (992,  290, 490, 0.068),
        (936,  268, 506, 0.088),
        (870,  256, 520, 0.104),
        (790,  254, 522, 0.112),
        (700,  264, 518, 0.112),
        (605,  280, 504, 0.100),
        (510,  302, 484, 0.080),
        (436,  334, 456, 0.056),
        (386,  340, 454, 0.030),
    ],
    flank_pow=0.90,
    belly_flatness=0.14,
    seam_xs=[386.0, 956.0, 1030.0, 1084.0, 1112.0],
    seam_ys=[396.0, 424.0, 428.0, 420.0, 412.0],
    mouth_open_x=1074.0,
    jaw_start_x=1032.0,
    jaw_pivot_xy=(1040.0, 450.0),
    operc_pivot_xy=(904.0, 404.0),
    operc_x_range=(868.0, 954.0),
    operc_edge_x=880.0,
    operc_y_range=(324.0, 494.0),
    pect_root_xy=(860.0, 444.0),
    pect_box=(382, 504, 676, 876),
    pect_alpha=0.58,
    pect_tail_delta=(0.08, 0.22, 0.02),
    spine_amps_deg=[-0.4, 0.5, 1.8, 5.4, 11.8, 19.2],
    pect_sweep_base_deg=10.0,
    pect_sweep_amp_deg=28.0,
    pect_feather_deg=15.0,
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
