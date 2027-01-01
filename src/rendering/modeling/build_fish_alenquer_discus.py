"""Original $0 Blender 5.2.3 LTS Builder: Wild Alenquer Discus (`alenquer-discus`).

Species: Symphysodon haraldi (Wild Alenquer / Golden-Amber Amazon Discus), native to the Rio Negro
& lower Amazon blackwater/clearwater tributaries.
FishBase max: 13.7 cm SL (~20 cm TL). Project render target: 6.4 in.
"""
from __future__ import annotations

import hashlib
import json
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

SCRATCH_DIR = REPO_ROOT / "docs/asset-evidence/aq237/alenquer-debug"
FRESHWATER_ASSETS_DIR = REPO_ROOT / "src/rendering/assets/freshwater"
PUBLIC_FRESHWATER_DIR = REPO_ROOT / "public/fish-freshwater"


def reconstruct_flank_and_pectoral(rgb: np.ndarray, alpha: np.ndarray, x: np.ndarray, y: np.ndarray):
    # Pectoral box: y in [402, 562] (160px), x in [592, 782] (190px)
    pect_patch = rgb[402:562, 592:782].copy()
    py, px = np.mgrid[:160, :190]
    ang = np.arctan2(py - 76.0, px - 178.0)
    rays = 0.5 + 0.5 * np.sin(ang * 34.0)
    warm_hyaline = np.array([0.88, 0.72, 0.44], dtype=np.float32)
    pect_patch = np.clip(
        0.66 * pect_patch + 0.34 * warm_hyaline[None, None, :] * (0.86 + 0.22 * rays[:, :, None]),
        0.0,
        1.0,
    )
    # Warm honey-amber flank under the translucent pectoral footprint
    dx_p = x - 760.0
    dy_p = y - 472.0
    along = -0.97 * dx_p + 0.18 * dy_p
    perp = -0.18 * dx_p - 0.97 * dy_p
    half_w = np.interp(along, [-8, 0, 44, 104, 144, 166], [0, 30, 46, 52, 40, 0])
    pect_mask = (
        np_smoothstep(-4.0, 14.0, half_w - np.abs(perp))
        * np_smoothstep(-6.0, 10.0, along)
        * np_smoothstep(166.0, 138.0, along)
    )
    repaired = rgb.copy()
    mean_rgb = repaired.mean(axis=-1, keepdims=True)
    vivid = np.clip(mean_rgb + (repaired - mean_rgb) * 1.16, 0.0, 1.0)
    repaired = repaired + (vivid - repaired) * (0.38 * pect_mask[:, :, None])
    return repaired, pect_patch


def tune_pbr(rgb, normal, orm, xs2, ys2, eye_cornea, median_fin_mask):
    # Subtle sheen on golden-amber flank scales & forehead turquoise striae while keeping eye bar velvety
    rgb2 = rgb.reshape(rgb.shape[0] // 2, 2, rgb.shape[1] // 2, 2, 3).mean(axis=(1, 3))
    cyan_signal = np.clip((rgb2[:, :, 2] + 0.5 * rgb2[:, :, 1] - 1.25 * rgb2[:, :, 0]) * 1.8, 0.0, 1.0)
    amber_signal = np.clip((rgb2[:, :, 0] - rgb2[:, :, 2]) * 1.2, 0.0, 1.0)
    orm[:, :, 1] = np.clip(
        orm[:, :, 1] - (0.12 * cyan_signal + 0.06 * amber_signal) * (1.0 - eye_cornea),
        0.10,
        0.84,
    )
    return rgb, normal, orm


def build_fins(alpha: np.ndarray, sections: np.ndarray, flank_radius_at):
    def median_root(edge, end_x: float, col: int, inset: float):
        root = []
        for i, (xv, _) in enumerate(edge):
            px = xv + (end_x - xv) * (i / max(1, len(edge) - 1)) ** 2.2
            root.append((px, float(np.interp(px, sections[:, 0], sections[:, col])) + inset))
        return root

    # 1. Sweeping continuous crescent dorsal fin (x = 804..322)
    dorsal_xs = list(range(804, 324, -18)) + [322]
    dorsal = sample_contour_top(alpha, dorsal_xs, inset=2.5, y_max=345)
    dorsal += [(328.0, 272.0), (356.0, 320.0), (388.0, 342.0)]

    # 2. Sweeping continuous crescent anal fin (x = 670..308, clamped above pelvic streamer)
    anal_xs = list(range(666, 310, -18)) + [308]
    raw_anal = sample_contour_bot(alpha, anal_xs, inset=2.5, y_min=455)
    anal = [
        (xv, min(yv, 668.0 + max(0.0, 666.0 - xv) * 0.42) if xv > 590.0 else yv)
        for (xv, yv) in raw_anal
    ]
    anal += [(316.0, 528.0), (344.0, 488.0), (384.0, 464.0)]

    # 3. Translucent fan caudal tail (x = 342..197, bounded strictly to tail fan band)
    caudal_top = []
    for xv in [340, 316, 290, 264, 238, 216]:
        b = sample_band_bounds(alpha, xv, 286, 518)
        if b:
            caudal_top.append((float(xv), max(b[0] + 2.5, 292.0 + max(0.0, xv - 235.0) * 0.56)))
    caudal_back = []
    for yv in range(304, 510, 18):
        rxs = np.where(alpha[yv, :255] > 0.5)[0]
        if len(rxs):
            caudal_back.append((float(rxs[0]) + 2.5, float(yv)))
    caudal_bot = []
    for xv in [216, 238, 264, 290, 316, 340]:
        b = sample_band_bounds(alpha, xv, 286, 518)
        if b:
            caudal_bot.append((float(xv), min(b[1] - 2.5, 516.0 - max(0.0, xv - 235.0) * 0.58)))
    caudal = caudal_top + caudal_back + caudal_bot

    # 4. Trailing ventral pelvic streamers (paired)
    pelvic = [
        (788.0, 600.0), (754.0, 654.0), (710.0, 704.0), (664.0, 744.0),
        (618.0, 738.0), (666.0, 686.0), (706.0, 642.0), (740.0, 610.0),
    ]
    pelvic_root = [(786.0 - 7.0 * i, 598.0 + 1.8 * i) for i in range(len(pelvic))]

    # 5. Translucent pectoral rowing paddles (paired)
    paddle = [
        (760.0, 434.0), (714.0, 424.0), (660.0, 428.0), (618.0, 450.0), (608.0, 484.0),
        (622.0, 516.0), (664.0, 532.0), (714.0, 526.0), (758.0, 504.0),
    ]
    pect_root = [(762.0 - 0.5 * i, 440.0 + 7.5 * i) for i in range(len(paddle))]
    pect_root_r = [flank_radius_at(rx, ry) - 0.002 for (rx, ry) in pect_root]

    return [
        FinFanSpec(
            root=median_root(dorsal, 392.0, 1, 14.0),
            edge=dorsal,
            thickness=0.0054,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0018,
            ripple_freq=2.6,
        ),
        FinFanSpec(
            root=median_root(anal, 388.0, 2, -14.0),
            edge=anal,
            thickness=0.0054,
            base_fn=lambda f, j: 0.0,
            ripple_amp=0.0018,
            ripple_freq=2.6,
        ),
        FinFanSpec(
            root=[(352.0, 360.0 + 92.0 * i / max(1, len(caudal) - 1)) for i in range(len(caudal))],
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
            base_fn=lambda f, j: 0.014 + 0.030 * f,
            paired=True,
            ripple_amp=0.0014,
        ),
        FinFanSpec(
            root=pect_root,
            edge=paddle,
            thickness=0.0028,
            base_fn=lambda f, j: pect_root_r[j] + 0.012 * math.sqrt(max(0.0, f)) + (0.080 - 0.018 * ((j - 4.0) / 5.0) ** 2) * (f ** 1.05),
            paired=True,
            paddle=True,
            ripple_amp=0.0014,
        ),
    ]


SPEC = StudioFishSpec(
    species_id="alenquer-discus",
    display_name="Wild Alenquer Discus",
    scientific_name="Symphysodon haraldi",
    builder_file=Path(__file__),
    profile_path=REPO_ROOT / "docs/asset-evidence/aq237/originals/alenquer-discus.png",
    profile_source_url="https://github.com/ryantrappy/aquarium-homepage/blob/main/docs/asset-evidence/aq237/originals/alenquer-discus.png",
    scratch_dir=SCRATCH_DIR,
    swim_clip_name="alenquer_discus_glide",
    attribution="Original $0 sculpted, rigged, and animated Wild Alenquer discus (Symphysodon haraldi) authored in Blender 5.2.3 LTS with PBR maps derived from the original AQ-237 Rio Negro studio profile.",
    x_tail=197.0,
    x_snout=967.0,
    y_min_ref=73.0,
    y_max_ref=757.0,
    cy=415.0,
    eye_x=875.0,
    eye_y=396.0,
    eye_rx=34.0,
    eye_ry=34.0,
    eye_dome=0.015,
    eye_cornea_rough=0.07,
    sections_snout_to_tail=[
        (967, 424, 464, 0.004),
        (944, 358, 496, 0.018),
        (912, 296, 532, 0.036),
        (870, 240, 570, 0.056),
        (820, 198, 598, 0.078),
        (764, 162, 614, 0.096),
        (704, 148, 612, 0.110),
        (640, 152, 598, 0.116),
        (574, 170, 576, 0.112),
        (508, 200, 550, 0.100),
        (448, 242, 522, 0.082),
        (398, 286, 494, 0.060),
        (360, 330, 464, 0.038),
        (338, 355, 446, 0.018),
    ],
    flank_pow=0.92,
    seam_xs=[338.0, 834.0, 898.0, 940.0, 967.0],
    seam_ys=[424.0, 446.0, 450.0, 444.0, 442.0],
    mouth_open_x=934.0,
    jaw_start_x=896.0,
    jaw_pivot_xy=(898.0, 466.0),
    operc_pivot_xy=(812.0, 440.0),
    operc_x_range=(774.0, 860.0),
    operc_edge_x=784.0,
    operc_y_range=(336.0, 554.0),
    pect_root_xy=(758.0, 472.0),
    pect_box=(402, 562, 592, 782),
    pect_alpha=0.58,
    pect_tail_delta=(0.08, 0.22, 0.02),
    spine_amps_deg=[-0.3, 0.4, 1.2, 4.2, 9.5, 16.0],
    pect_sweep_base_deg=8.0,
    pect_sweep_amp_deg=26.0,
    pect_feather_deg=14.0,
    reconstruct_flank_and_pectoral=reconstruct_flank_and_pectoral,
    tune_pbr=tune_pbr,
    build_fins=build_fins,
    normal_strength=0.72,
    head_cam_loc=(-1.72, -1.35, 0.18),
    head_cam_target=(0.0, -0.25, 0.0),
    output_assets_dir=FRESHWATER_ASSETS_DIR,
    output_public_dir=PUBLIC_FRESHWATER_DIR,
)


def sync_freshwater_manifest_entry():
    manifest_path = FRESHWATER_ASSETS_DIR / "manifest.json"
    glb_path = FRESHWATER_ASSETS_DIR / "alenquer-discus.glb"
    raw = glb_path.read_bytes()
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    by_id = {entry["id"]: entry for entry in manifest["assets"]}
    by_id["alenquer-discus"] = {
        "id": "alenquer-discus",
        "kind": "fish",
        "file": "alenquer-discus.glb",
        "path": "src/rendering/assets/freshwater/alenquer-discus.glb",
        "bytes": len(raw),
        "sha256": hashlib.sha256(raw).hexdigest(),
        "license": "original",
        "creator": "Aquarium project (Blender 5.2.3 LTS)",
    }
    manifest["assets"] = [by_id[k] for k in sorted(by_id.keys())]
    manifest["assetCount"] = len(manifest["assets"])
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    build_studio_fish(SPEC)
    sync_freshwater_manifest_entry()
