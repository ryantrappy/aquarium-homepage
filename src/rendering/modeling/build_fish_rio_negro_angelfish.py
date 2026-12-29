"""Original $0 Blender 5.2.3 LTS Builder: Rio Negro Wild Angelfish (`rio-negro-angelfish`).

Species: Pterophyllum scalare (Rio Negro / Santa Isabel wild igapo phenotype).
FishBase max: 15.0 cm SL. Project render target: 6.0 in (tall fins ~8.5 in H).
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

SCRATCH_DIR = Path("/Users/ryantrapp/.gemini/antigravity/brain/79583674-1c7c-4745-bb40-da246c49696a/scratch/aq211-debug")
FRESHWATER_ASSETS_DIR = REPO_ROOT / "src/rendering/assets/freshwater"
PUBLIC_FRESHWATER_DIR = REPO_ROOT / "public/fish-freshwater"


def reconstruct_flank_and_pectoral(rgb: np.ndarray, alpha: np.ndarray, x: np.ndarray, y: np.ndarray):
    # Pectoral box: y in [390, 530] (140px), x in [610, 768] (158px)
    pect_patch = rgb[390:530, 610:768].copy()
    py, px = np.mgrid[:140, :158]
    ang = np.arctan2(py - 68.0, px - 148.0)
    rays = 0.5 + 0.5 * np.sin(ang * 32.0)
    silver_tint = np.array([0.84, 0.85, 0.80], dtype=np.float32)
    pect_patch = np.clip(
        0.58 * pect_patch + 0.42 * silver_tint[None, None, :] * (0.86 + 0.22 * rays[:, :, None]),
        0.0,
        1.0,
    )
    dx_p = x - 750.0
    dy_p = y - 456.0
    along = -0.96 * dx_p + 0.18 * dy_p
    perp = -0.18 * dx_p - 0.96 * dy_p
    half_w = np.interp(along, [-8, 0, 42, 92, 130, 148], [0, 26, 40, 46, 32, 0])
    pect_mask = (
        np_smoothstep(-4.0, 12.0, half_w - np.abs(perp))
        * np_smoothstep(-6.0, 10.0, along)
        * np_smoothstep(148.0, 122.0, along)
    )
    repaired = rgb.copy()
    mean_rgb = repaired.mean(axis=-1, keepdims=True)
    vivid = np.clip(mean_rgb + (repaired - mean_rgb) * 1.16, 0.0, 1.0)
    repaired = repaired + (vivid - repaired) * (0.38 * pect_mask[:, :, None])
    return repaired, pect_patch


def build_fins(alpha: np.ndarray, sections: np.ndarray, flank_radius_at):
    def lerp_root(pts_count: int, split_idx: int, x_start: float, x_mid: float, x_end: float, col: int, inset: float):
        root = []
        for i in range(pts_count):
            if i <= split_idx:
                t = i / max(1, split_idx)
                px = x_start + (x_mid - x_start) * t
            else:
                t = (i - split_idx) / max(1, pts_count - 1 - split_idx)
                px = x_mid + (x_end - x_mid) * t
            root.append((px, float(np.interp(px, sections[:, 0], sections[:, col])) + inset))
        return root

    # 1. Tall swept dorsal sail crest (follow exact opaque silhouette from alpha, staying right of caudal!)
    dorsal = [
        (772.0, 234.0), (748.0, 218.0), (710.0, 200.0), (656.0, 182.0),
        (594.0, 160.0), (558.0, 140.0), (524.0, 120.0), (494.0, 100.0),
        (468.0, 80.0), (434.0, 60.0), (392.0, 50.0), (358.0, 58.0),
        (366.0, 80.0), (378.0, 100.0), (394.0, 120.0), (410.0, 140.0),
        (423.0, 160.0), (431.0, 180.0), (432.0, 200.0), (429.0, 220.0),
        (420.0, 240.0), (417.0, 260.0), (417.0, 280.0), (427.0, 300.0),
        (440.0, 320.0), (470.0, 340.0),
    ]

    # 2. Tall swept anal streamer sail (strictly inside anal sail alpha, avoiding pelvic streamer & caudal!)
    anal = [
        (700.0, 578.0), (642.0, 598.0), (620.0, 620.0), (595.0, 640.0),
        (564.0, 660.0), (542.0, 680.0), (496.0, 700.0), (468.0, 720.0),
        (408.0, 740.0), (354.0, 756.0), (346.0, 742.0), (400.0, 720.0),
        (418.0, 700.0), (431.0, 680.0), (437.0, 660.0), (440.0, 640.0),
        (436.0, 620.0), (432.0, 600.0), (427.0, 580.0), (425.0, 560.0),
        (427.0, 540.0), (430.0, 520.0), (435.0, 500.0), (443.0, 480.0),
        (465.0, 460.0),
    ]

    # 3. Delicate lyrate caudal fin with trailing upper/lower filaments (strictly x <= 402!)
    caudal = [
        (400.0, 344.0), (366.0, 322.0), (332.0, 302.0), (288.0, 282.0),
        (240.0, 280.0), (262.0, 302.0), (260.0, 322.0), (257.0, 344.0),
        (254.0, 366.0), (258.0, 388.0), (260.0, 410.0), (263.0, 434.0),
        (265.0, 460.0), (270.0, 484.0), (274.0, 508.0), (276.0, 528.0),
        (264.0, 546.0), (218.0, 560.0), (286.0, 544.0), (340.0, 520.0),
        (370.0, 498.0), (394.0, 478.0), (414.0, 458.0),
    ]

    # 4. Sleek narrow trailing pelvic streamer feelers (strictly inside opaque pelvic streamer alpha!)
    pelvic = [
        (782.0, 578.0), (772.0, 604.0), (758.0, 628.0), (736.0, 654.0),
        (710.0, 678.0), (676.0, 704.0), (636.0, 728.0), (596.0, 748.0),
        (566.0, 758.0), (608.0, 728.0), (656.0, 684.0), (694.0, 640.0),
        (722.0, 598.0), (734.0, 576.0),
    ]
    pelvic_root = [(780.0 - 3.2 * i, 564.0 + 1.0 * i) for i in range(len(pelvic))]

    # 5. Translucent pectoral rowing paddles (paired)
    paddle = [
        (750.0, 424.0), (706.0, 414.0), (660.0, 418.0), (624.0, 438.0),
        (618.0, 470.0), (636.0, 498.0), (674.0, 512.0), (718.0, 504.0), (750.0, 484.0),
    ]
    pect_root = [(752.0 - 0.5 * i, 428.0 + 7.0 * i) for i in range(len(paddle))]
    pect_root_r = [flank_radius_at(rx, ry) - 0.002 for (rx, ry) in pect_root]

    return [
        FinFanSpec(
            root=lerp_root(len(dorsal), 11, 768.0, 565.0, 472.0, 1, 14.0),
            edge=dorsal,
            thickness=0.0046,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0018,
            ripple_freq=2.6,
        ),
        FinFanSpec(
            root=lerp_root(len(anal), 9, 696.0, 588.0, 470.0, 2, -14.0),
            edge=anal,
            thickness=0.0046,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0018,
            ripple_freq=2.6,
        ),
        FinFanSpec(
            root=[(398.0, 366.0 + 82.0 * i / max(1, len(caudal) - 1)) for i in range(len(caudal))],
            edge=caudal,
            thickness=0.0040,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0015,
            ripple_freq=math.pi,
        ),
        FinFanSpec(
            root=pelvic_root,
            edge=pelvic,
            thickness=0.0032,
            base_fn=lambda f, j: 0.012 + 0.028 * f,
            paired=True,
            ripple_amp=0.0012,
        ),
        FinFanSpec(
            root=pect_root,
            edge=paddle,
            thickness=0.0026,
            base_fn=lambda f, j: pect_root_r[j] + 0.012 * math.sqrt(max(0.0, f)) + (0.078 - 0.016 * ((j - 4.0) / 5.0) ** 2) * (f ** 1.05),
            paired=True,
            paddle=True,
            ripple_amp=0.0014,
        ),
    ]


SPEC = StudioFishSpec(
    species_id="rio-negro-angelfish",
    display_name="Rio Negro Angelfish",
    scientific_name="Pterophyllum scalare",
    builder_file=Path(__file__),
    profile_path=REPO_ROOT / "docs/asset-evidence/aq211/originals/rio-negro-angelfish.png",
    profile_source_url="https://github.com/ryantrappy/aquarium-homepage/blob/main/docs/asset-evidence/aq211/originals/rio-negro-angelfish.png",
    scratch_dir=SCRATCH_DIR,
    swim_clip_name="rio_negro_angelfish_hover",
    attribution="Original $0 sculpted, rigged, and animated Rio Negro wild angelfish (Pterophyllum scalare) authored in Blender 5.2.3 LTS with PBR maps derived from the original AQ-211 Rio Negro studio profile.",
    x_tail=191.0,
    x_snout=968.0,
    y_min_ref=36.0,
    y_max_ref=773.0,
    cy=408.0,
    eye_x=868.0,
    eye_y=386.0,
    eye_rx=34.0,
    eye_ry=34.0,
    eye_dome=0.015,
    eye_cornea_rough=0.07,
    sections_snout_to_tail=[
        (968, 376, 408, 0.004),
        (940, 342, 442, 0.016),
        (900, 305, 480, 0.032),
        (855, 268, 520, 0.050),
        (805, 238, 558, 0.068),
        (745, 222, 578, 0.084),
        (680, 224, 580, 0.096),
        (610, 240, 566, 0.098),
        (545, 268, 535, 0.088),
        (485, 304, 498, 0.068),
        (435, 342, 464, 0.044),
        (396, 362, 448, 0.020),
    ],
    flank_pow=0.94,
    seam_xs=[396.0, 840.0, 900.0, 938.0, 968.0],
    seam_ys=[404.0, 412.0, 408.0, 400.0, 392.0],
    mouth_open_x=924.0,
    jaw_start_x=890.0,
    jaw_pivot_xy=(894.0, 420.0),
    operc_pivot_xy=(792.0, 426.0),
    operc_x_range=(758.0, 846.0),
    operc_edge_x=766.0,
    operc_y_range=(352.0, 518.0),
    pect_root_xy=(748.0, 456.0),
    pect_box=(390, 530, 610, 768),
    pect_alpha=0.56,
    pect_tail_delta=(0.08, 0.22, 0.02),
    spine_amps_deg=[-0.3, 0.4, 1.4, 4.5, 10.2, 16.5],
    pect_sweep_base_deg=9.0,
    pect_sweep_amp_deg=26.0,
    pect_feather_deg=14.0,
    reconstruct_flank_and_pectoral=reconstruct_flank_and_pectoral,
    build_fins=build_fins,
    normal_strength=0.72,
    head_cam_loc=(-1.74, -1.38, 0.16),
    head_cam_target=(0.0, -0.25, 0.0),
    output_assets_dir=FRESHWATER_ASSETS_DIR,
    output_public_dir=PUBLIC_FRESHWATER_DIR,
)

if __name__ == "__main__":
    build_studio_fish(SPEC)
