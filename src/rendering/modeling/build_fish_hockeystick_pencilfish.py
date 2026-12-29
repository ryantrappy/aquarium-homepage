"""Original $0 Blender 5.2.3 LTS Builder: Hockeystick Pencilfish (`hockeystick-pencilfish`).

Species: Nannostomus eques (Brown / Hockeystick pencilfish), Rio Negro blackwater upper-root oblique hoverer.
FishBase max: 5.0 cm TL. Project render target: 2.25 in.
Modeled in horizontal 0-deg canonical rest pose; runtime applies the authentic ~42-deg head-up oblique posture.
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
    # Pencilfish gossamer clear pectoral box: y in [440, 525] (85px), x in [740, 895] (155px)
    py, px = np.mgrid[:85, :155]
    ang = np.arctan2(py - 40.0, px - 146.0)
    rays = 0.5 + 0.5 * np.sin(ang * 26.0)
    pect_patch = np.clip(
        np.array([0.84, 0.82, 0.78], dtype=np.float32)[None, None, :] * (0.84 + 0.18 * rays[:, :, None]),
        0.0,
        1.0,
    )
    repaired = rgb.copy()
    return repaired, pect_patch


def tune_pbr(rgb, normal, orm, xs2, ys2, eye_cornea, median_fin_mask):
    # Metallic champagne-gold strip above the velvety dark chocolate lateral stripe
    rgb2 = rgb.reshape(rgb.shape[0] // 2, 2, rgb.shape[1] // 2, 2, 3).mean(axis=(1, 3))
    gold_signal = np.clip((rgb2[:, :, 0] + 0.85 * rgb2[:, :, 1] - 1.15 * rgb2[:, :, 2]) * 1.6, 0.0, 1.0)
    luma2 = rgb2 @ np.array([0.30, 0.56, 0.14], dtype=np.float32)
    bright_gold = gold_signal * np_smoothstep(0.45, 0.78, luma2)
    orm[:, :, 1] = np.clip(orm[:, :, 1] - 0.24 * bright_gold * (1.0 - eye_cornea), 0.12, 0.86)
    return rgb, normal, orm


def build_fins(alpha: np.ndarray, sections: np.ndarray, flank_radius_at):
    def median_root(edge, end_x: float, col: int, inset: float):
        root = []
        for i, (xv, _) in enumerate(edge):
            px = xv + (end_x - xv) * (i / max(1, len(edge) - 1)) ** 2.0
            root.append((px, float(np.interp(px, sections[:, 0], sections[:, col])) + inset))
        return root

    # 1. Crisp triangular dorsal fin (x = 656..522, peaking at 542, 240)
    dorsal = sample_contour_top(alpha, list(range(654, 524, -12)) + [524], inset=2.5, y_max=346)
    dorsal += [(532.0, 294.0), (554.0, 334.0)]

    # 2. Reddish-amber white-tipped anal fin (x = 496..364)
    anal = sample_contour_bot(alpha, list(range(494, 368, -14)) + [366], inset=2.5, y_min=452)
    anal += [(388.0, 492.0), (416.0, 474.0)]

    # 3. Signature asymmetric hockeystick forked caudal fin (x = 282..94)
    caudal_top = []
    for xv in [280, 248, 216, 184, 152, 122, 96]:
        b = sample_band_bounds(alpha, xv, 286, 560)
        if b:
            caudal_top.append((float(xv), b[0] + 2.5))
    caudal_fork = [
        (95.0, 314.0), (120.0, 352.0), (146.0, 386.0), (168.0, 416.0),
        (144.0, 464.0), (118.0, 514.0), (102.0, 544.0),
    ]
    caudal_bot = []
    for xv in [106, 134, 166, 198, 232, 260, 280]:
        b = sample_band_bounds(alpha, xv, 286, 560)
        if b:
            caudal_bot.append((float(xv), b[1] - 2.5))
    caudal = caudal_top + caudal_fork + caudal_bot

    # 4. Paired white-tipped pelvic fins (x = 684..570, tip at 588, 562)
    pelvic = [
        (682.0, 510.0), (654.0, 536.0), (620.0, 556.0), (586.0, 562.0),
        (574.0, 540.0), (588.0, 512.0), (624.0, 504.0),
    ]
    pelvic_root = [(680.0 - 11.5 * i, 506.0) for i in range(len(pelvic))]

    # 5. Small hyaline pectoral paddles
    paddle = [
        (886.0, 460.0), (848.0, 456.0), (802.0, 462.0), (764.0, 476.0),
        (752.0, 496.0), (770.0, 512.0), (812.0, 514.0), (854.0, 504.0), (886.0, 490.0),
    ]
    pect_root = [(888.0 - 0.5 * i, 463.0 + 3.6 * i) for i in range(len(paddle))]
    pect_root_r = [flank_radius_at(rx, ry) - 0.002 for (rx, ry) in pect_root]

    return [
        FinFanSpec(
            root=median_root(dorsal, 562.0, 1, 10.0),
            edge=dorsal,
            thickness=0.0046,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0014,
            ripple_freq=2.8,
        ),
        FinFanSpec(
            root=median_root(anal, 404.0, 2, -10.0),
            edge=anal,
            thickness=0.0046,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0016,
            ripple_freq=2.8,
        ),
        FinFanSpec(
            root=[(276.0, 370.0 + 82.0 * i / max(1, len(caudal) - 1)) for i in range(len(caudal))],
            edge=caudal,
            thickness=0.0044,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0016,
            ripple_freq=math.pi,
        ),
        FinFanSpec(
            root=pelvic_root,
            edge=pelvic,
            thickness=0.0034,
            base_fn=lambda f, j: 0.018 + 0.042 * f,
            paired=True,
            ripple_amp=0.0012,
        ),
        FinFanSpec(
            root=pect_root,
            edge=paddle,
            thickness=0.0024,
            base_fn=lambda f, j: pect_root_r[j] + 0.010 * math.sqrt(max(0.0, f)) + (0.068 - 0.014 * ((j - 4.0) / 5.0) ** 2) * (f ** 1.05),
            paired=True,
            paddle=True,
            ripple_amp=0.0012,
        ),
    ]


SPEC = StudioFishSpec(
    species_id="hockeystick-pencilfish",
    display_name="Hockeystick Pencilfish",
    scientific_name="Nannostomus eques",
    builder_file=Path(__file__),
    profile_path=REPO_ROOT / "docs/asset-evidence/aq216/originals/hockeystick-pencilfish.png",
    profile_source_url="https://github.com/ryantrappy/aquarium-homepage/blob/main/docs/asset-evidence/aq216/originals/hockeystick-pencilfish.png",
    scratch_dir=SCRATCH_DIR,
    swim_clip_name="hockeystick_pencilfish_hover",
    attribution="Original $0 sculpted, rigged, and animated Hockeystick pencilfish (Nannostomus eques) authored in Blender 5.2.3 LTS with PBR maps derived from the original AQ-216 Rio Negro studio profile.",
    x_tail=93.0,
    x_snout=1112.0,
    y_min_ref=238.0,
    y_max_ref=564.0,
    cy=406.0,
    eye_x=1014.0,
    eye_y=414.0,
    eye_rx=34.0,
    eye_ry=34.0,
    eye_dome=0.016,
    eye_cornea_rough=0.07,
    sections_snout_to_tail=[
        (1112, 412, 428, 0.004),
        (1082, 392, 444, 0.018),
        (1042, 376, 464, 0.038),
        (992,  362, 480, 0.060),
        (930,  346, 496, 0.080),
        (855,  334, 508, 0.096),
        (770,  326, 512, 0.104),
        (675,  324, 510, 0.104),
        (585,  334, 502, 0.094),
        (495,  350, 488, 0.078),
        (410,  362, 474, 0.060),
        (335,  370, 456, 0.042),
        (274,  368, 456, 0.022),
    ],
    flank_pow=0.88,
    seam_xs=[274.0, 960.0, 1040.0, 1085.0, 1112.0],
    seam_ys=[416.0, 422.0, 424.0, 422.0, 418.0],
    mouth_open_x=1084.0,
    jaw_start_x=1052.0,
    jaw_pivot_xy=(1055.0, 440.0),
    operc_pivot_xy=(920.0, 425.0),
    operc_x_range=(882.0, 962.0),
    operc_edge_x=895.0,
    operc_y_range=(368.0, 486.0),
    pect_root_xy=(886.0, 474.0),
    pect_box=(440, 525, 740, 895),
    pect_alpha=0.45,
    pect_tail_delta=(0.08, 0.18, 0.02),
    spine_amps_deg=[-0.4, 0.6, 1.8, 5.2, 11.4, 18.5],
    pect_sweep_base_deg=10.0,
    pect_sweep_amp_deg=28.0,
    pect_feather_deg=15.0,
    reconstruct_flank_and_pectoral=reconstruct_flank_and_pectoral,
    tune_pbr=tune_pbr,
    build_fins=build_fins,
    normal_strength=0.68,
    head_cam_loc=(-1.74, -1.52, 0.16),
    head_cam_target=(0.0, -0.32, 0.0),
    output_assets_dir=FRESHWATER_ASSETS_DIR,
    output_public_dir=PUBLIC_FRESHWATER_DIR,
)

if __name__ == "__main__":
    build_studio_fish(SPEC)
