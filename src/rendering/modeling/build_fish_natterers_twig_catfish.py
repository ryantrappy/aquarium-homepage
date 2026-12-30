"""Original $0 Blender 5.2.3 LTS Builder: Natterer's Twig Catfish (`natterers-twig-catfish`).

Species: Farlowella nattereri (Natterer's twig catfish), Rio Negro submerged driftwood & twig camouflage specialist.
FishBase max: 26.5 cm SL. Project render target: 6.5 in (subadult/display adult).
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
    # Compact paired pectoral fin tucked along ventral shoulder: y in [416, 474] (58px), x in [762, 862] (100px)
    pect_patch = rgb[416:474, 762:862].copy()
    py, px = np.mgrid[:58, :100]
    ang = np.arctan2(py - 20.0, px - 90.0)
    rays = 0.5 + 0.5 * np.sin(ang * 24.0)
    bark_tan = np.array([0.62, 0.52, 0.36], dtype=np.float32)
    pect_patch = np.clip(
        0.74 * pect_patch + 0.26 * bark_tan[None, None, :] * (0.85 + 0.20 * rays[:, :, None]),
        0.0,
        1.0,
    )
    return rgb.copy(), pect_patch


def tune_pbr(rgb, normal, orm, xs2, ys2, eye_cornea, median_fin_mask):
    # Armored hexagonal dermal scutes have warm matte bark roughness, dark espresso lateral stripe
    # stays richly matte, while the small golden-rimmed eye cornea keeps crisp specular gloss.
    rgb2 = rgb.reshape(rgb.shape[0] // 2, 2, rgb.shape[1] // 2, 2, 3).mean(axis=(1, 3))
    luma2 = rgb2 @ np.array([0.30, 0.56, 0.14], dtype=np.float32)
    dark_stripe = 1.0 - np_smoothstep(0.10, 0.28, luma2)
    orm[:, :, 1] = np.clip(orm[:, :, 1] + (0.14 + 0.08 * dark_stripe) * (1.0 - eye_cornea), 0.18, 0.90)
    return rgb, normal, orm


def build_fins(alpha: np.ndarray, sections: np.ndarray, flank_radius_at):
    def median_root(edge, end_x: float, col: int, inset: float):
        root = []
        for i, (xv, _) in enumerate(edge):
            px = xv + (end_x - xv) * (i / max(1, len(edge) - 1)) ** 1.8
            root.append((px, float(np.interp(px, sections[:, 0], sections[:, col])) + inset))
        return root

    # 1. Triangular barred dorsal fin set well back along trunk (x = 696..588)
    dorsal = []
    for xv in [692, 676, 660, 644, 628, 614, 602, 594]:
        b = sample_band_bounds(alpha, xv, 320, 386)
        if b:
            dorsal.append((float(xv), b[0] + 1.8))
    dorsal += [(592.0, 352.0), (596.0, 376.0)]

    # 2. Compact barred anal fin (x = 618..532)
    anal = []
    for xv in [614, 598, 582, 566, 552, 540]:
        b = sample_band_bounds(alpha, xv, 434, 478)
        if b:
            anal.append((float(xv), b[1] - 1.8))
    anal += [(536.0, 464.0), (542.0, 444.0)]

    # 3. Forked lyre-tail caudal fin with elongated upper & lower filaments (x = 266..96)
    caudal_top = []
    for xv in [262, 238, 212, 186, 160, 134, 112, 98]:
        b = sample_band_bounds(alpha, xv, 348, 412)
        if b:
            caudal_top.append((float(xv), b[0] + 1.4))
    caudal_notch = [
        (134.0, 366.0), (168.0, 386.0), (190.0, 410.0), (168.0, 434.0), (132.0, 456.0),
    ]
    caudal_bot = []
    for xv in [104, 126, 152, 178, 206, 234, 262]:
        b = sample_band_bounds(alpha, xv, 410, 474)
        if b:
            caudal_bot.append((float(xv), b[1] - 1.4))
    caudal = caudal_top + caudal_notch + caudal_bot

    # 4. Paired ventral pelvic fins (x = 736..654)
    pelvic = [
        (734.0, 448.0), (714.0, 464.0), (692.0, 474.0), (668.0, 478.0),
        (658.0, 470.0), (666.0, 456.0), (686.0, 446.0),
    ]
    pelvic_root = [(732.0 - 8.5 * i, 446.0 - 0.5 * i) for i in range(len(pelvic))]

    # 5. Paired low-swept pectoral paddles (x = 854..768)
    paddle = [
        (852.0, 434.0), (830.0, 434.0), (802.0, 442.0), (776.0, 458.0),
        (772.0, 468.0), (796.0, 468.0), (824.0, 460.0), (850.0, 450.0),
    ]
    pect_root = [(852.0 - 0.6 * i, 434.0 + 2.2 * i) for i in range(len(paddle))]
    pect_root_r = [flank_radius_at(rx, ry) - 0.0015 for (rx, ry) in pect_root]

    return [
        FinFanSpec(
            root=median_root(dorsal, 598.0, 1, 8.0),
            edge=dorsal,
            thickness=0.0040,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0012,
            ripple_freq=2.2,
        ),
        FinFanSpec(
            root=median_root(anal, 544.0, 2, -8.0),
            edge=anal,
            thickness=0.0038,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0012,
            ripple_freq=2.2,
        ),
        FinFanSpec(
            root=[(264.0, 400.0 + 20.0 * i / max(1, len(caudal) - 1)) for i in range(len(caudal))],
            edge=caudal,
            thickness=0.0034,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0014,
            ripple_freq=math.pi,
        ),
        FinFanSpec(
            root=pelvic_root,
            edge=pelvic,
            thickness=0.0030,
            base_fn=lambda f, j: 0.014 + 0.026 * f,
            paired=True,
            ripple_amp=0.0010,
        ),
        FinFanSpec(
            root=pect_root,
            edge=paddle,
            thickness=0.0024,
            base_fn=lambda f, j: pect_root_r[j] + 0.009 * math.sqrt(max(0.0, f)) + (0.048 - 0.010 * ((j - 3.5) / 4.0) ** 2) * (f ** 1.05),
            paired=True,
            paddle=True,
            ripple_amp=0.0010,
        ),
    ]


SPEC = StudioFishSpec(
    species_id="natterers-twig-catfish",
    display_name="Natterer's Twig Catfish",
    scientific_name="Farlowella nattereri",
    builder_file=Path(__file__),
    profile_path=REPO_ROOT / "docs/asset-evidence/aq218/originals/natterers-twig-catfish.png",
    profile_source_url="https://github.com/ryantrappy/aquarium-homepage/blob/main/docs/asset-evidence/aq218/originals/natterers-twig-catfish.png",
    scratch_dir=SCRATCH_DIR,
    swim_clip_name="twig_catfish_wood_glide",
    attribution="Original $0 sculpted, rigged, and animated Natterer's twig catfish (Farlowella nattereri) authored in Blender 5.2.3 LTS with PBR maps derived from the original AQ-218 Rio Negro studio profile.",
    x_tail=93.0,
    x_snout=1112.0,
    y_min_ref=322.0,
    y_max_ref=481.0,
    cy=402.0,
    eye_x=896.0,
    eye_y=400.0,
    eye_rx=15.0,
    eye_ry=15.0,
    eye_dome=0.010,
    eye_cornea_rough=0.07,
    sections_snout_to_tail=[
        (1112, 417, 422, 0.005),
        (1060, 414, 426, 0.009),
        (1000, 410, 429, 0.014),
        (950,  396, 444, 0.025),
        (896,  382, 446, 0.044),
        (840,  374, 448, 0.058),
        (770,  368, 450, 0.062),
        (700,  367, 448, 0.056),
        (620,  376, 442, 0.042),
        (540,  386, 434, 0.032),
        (450,  392, 426, 0.024),
        (360,  397, 422, 0.018),
        (264,  400, 420, 0.014),
    ],
    flank_pow=0.96,
    belly_flatness=0.34,
    seam_xs=[264.0, 860.0, 945.0, 1020.0, 1112.0],
    seam_ys=[410.0, 418.0, 434.0, 422.0, 420.0],
    mouth_open_x=974.0,
    jaw_start_x=934.0,
    jaw_pivot_xy=(946.0, 440.0),
    operc_pivot_xy=(862.0, 422.0),
    operc_x_range=(834.0, 882.0),
    operc_edge_x=842.0,
    operc_y_range=(392.0, 446.0),
    pect_root_xy=(852.0, 438.0),
    pect_box=(416, 474, 762, 862),
    pect_alpha=0.72,
    pect_tail_delta=(0.06, 0.16, 0.02),
    spine_amps_deg=[-0.2, 0.3, 1.2, 3.8, 8.2, 13.5],
    pect_sweep_base_deg=7.0,
    pect_sweep_amp_deg=18.0,
    pect_feather_deg=10.0,
    reconstruct_flank_and_pectoral=reconstruct_flank_and_pectoral,
    tune_pbr=tune_pbr,
    build_fins=build_fins,
    normal_strength=0.80,
    head_cam_loc=(-1.72, -1.42, 0.18),
    head_cam_target=(0.0, -0.26, 0.0),
    output_assets_dir=FRESHWATER_ASSETS_DIR,
    output_public_dir=PUBLIC_FRESHWATER_DIR,
)

if __name__ == "__main__":
    build_studio_fish(SPEC)
