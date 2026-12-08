"""AQ-91 / Photorealistic Standalone Blender Builder: Blue-Green Chromis (`blue-green-chromis`).

Replaces the coarse AQ-107 remesh (`zeroN=33`, flat normal map, pale jagged edges)
with a clean watertight double-sided rounded-rim mesh sculpted from
`public/fish/blue-green-chromis.webp`, gentle seafoam-aqua fin-margin tinting to prevent
pale haloing against tank water, 8-joint rig, seamless swim clip, and biological PBR maps.
"""
import sys
from pathlib import Path

import numpy as np

MODELING_DIR = str(Path(__file__).resolve().parent)
if MODELING_DIR not in sys.path:
    sys.path.insert(0, MODELING_DIR)

from fish_from_reference_common import (  # noqa: E402
    build_fish_from_rgba_and_export,
    load_webp_topdown_rgba,
)

SPEC = {
    "id": "blue-green-chromis",
    "shape": {
        "max_half_w": 0.140,
        "fin_fade_px": 22.0,
        "grid_nz": 112,
        "grid_ny": 68,
    },
    "pectoral": {
        "z_gltf": 0.44,
        "y_gltf": -0.07,
        "length": 0.22,
        "spread_y": 0.145,
        "out_x": 0.036,
        "u0": 0.615,
        "u1": 0.765,
        "v0": 0.43,
        "v1": 0.67,
    },
    "animation": {
        "clip_name": "chromis_subcarangiform_swim",
        "spine_amp_deg": [0.0, 1.1, 2.5, 5.0, 8.2, 11.6],
        "pect_sweep_deg": 24.0,
        "pect_feather_deg": 12.0,
    },
    "eye": {
        "u": 0.888,
        "v": 0.452,
        "ru": 0.025,
        "rv": 0.052,
        "dome_m": 0.0125,
        "rim_m": 0.0028,
        "iris_rgb": [0.30, 0.72, 0.82],
        "auto_snap_pupil": True,
    },
    "operculum": {
        "u_arc_mid": 0.785,
        "v_top": 0.36,
        "v_bot": 0.68,
        "curve_quad": 0.35,
        "plate_width": 0.052,
        "plate_m": 0.0076,
        "slit_m": 0.0058,
    },
    "mouth": {
        "u_start": 0.942,
        "u_end": 0.974,
        "v_tip": 0.506,
        "slope_dv_du": -0.35,
        "cleft_m": 0.0038,
        "lip_m": 0.0036,
    },
    "body": {
        "cheek_puff_m": 0.0028,
        "scale_freq_u": 76.0,
        "scale_freq_v": 56.0,
        "scale_strength": 0.38,
        "lateral_line_v": 0.34,
        "flank_metallic": 0.16,
        "fin_ray_strength": 0.36,
        "tex_size": 512,
    },
}


def _tone_pale_chromis_fin_margins(rgba: np.ndarray) -> np.ndarray:
    """Shift pale white-grey semi-translucent fin borders slightly toward iridescent seafoam-aqua
    so thin distant fin edges blend naturally underwater instead of ringing bright white."""
    out = rgba.copy()
    rgb = out[:, :, :3]
    alpha = out[:, :, 3]
    luma = 0.299 * rgb[:, :, 0] + 0.587 * rgb[:, :, 1] + 0.114 * rgb[:, :, 2]
    mx = np.max(rgb, axis=2)
    mn = np.min(rgb, axis=2)
    sat = (mx - mn) / np.maximum(mx, 1e-4)

    # Desaturated pale pixels on hyaline dorsal/anal/pelvic/caudal margins
    pale_fin = (alpha > 0.25) & (luma > 0.62) & (sat < 0.22)
    tint = np.array([0.46, 0.74, 0.84], dtype=np.float32)
    blend = np.where(pale_fin, 0.38 * np.clip((luma - 0.62) / 0.30, 0.0, 1.0), 0.0)
    out[:, :, :3] = np.clip(rgb * (1.0 - blend[:, :, None]) + tint[None, None, :] * blend[:, :, None], 0.0, 1.0)
    return out


if __name__ == "__main__":
    rgba = load_webp_topdown_rgba("public/fish/blue-green-chromis.webp")
    rgba = _tone_pale_chromis_fin_margins(rgba)
    build_fish_from_rgba_and_export(SPEC, rgba)
