"""Derive high-frequency PBR bump/height maps from photorealistic albedo textures."""

from __future__ import annotations

import os
import sys
import numpy as np
import bpy

sys.path.insert(0, os.path.dirname(__file__))
import common


def _load_rgba(path: str) -> np.ndarray:
    img = bpy.data.images.load(path, check_existing=False)
    w, h = img.size
    buf = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(buf)
    arr = np.flipud(buf.reshape((h, w, 4)))
    bpy.data.images.remove(img)
    return arr


def _save_gray_png(arr: np.ndarray, out_path: str) -> None:
    h, w = arr.shape
    rgba = np.stack([arr, arr, arr, np.ones_like(arr)], axis=-1).astype(np.float32)
    img = bpy.data.images.new(os.path.basename(out_path), width=w, height=h, alpha=True)
    img.colorspace_settings.name = "Non-Color"
    img.pixels.foreach_set(np.flipud(rgba).ravel())
    img.filepath_raw = out_path
    img.file_format = "PNG"
    img.save()
    bpy.data.images.remove(img)
    print(f"[derive_pbr_maps] Saved {out_path} ({w}x{h})")


def _box_blur(img: np.ndarray, radius: int) -> np.ndarray:
    """Fast separable box blur via cumulative sums."""
    if radius <= 0:
        return img
    k = 2 * radius + 1
    pad = np.pad(img, ((radius, radius), (radius, radius)), mode="reflect")
    # Horizontal
    cs = np.cumsum(pad, axis=1, dtype=np.float32)
    cs = np.pad(cs, ((0, 0), (1, 0)), mode="constant")
    horiz = (cs[:, k:] - cs[:, :-k]) / k
    # Vertical
    cs2 = np.cumsum(horiz, axis=0, dtype=np.float32)
    cs2 = np.pad(cs2, ((1, 0), (0, 0)), mode="constant")
    vert = (cs2[k:, :] - cs2[:-k, :]) / k
    return vert


def derive_bump(src_name: str, dst_name: str, blur_r: int = 12, detail_weight: float = 0.65) -> None:
    src_path = os.path.join(common.TEXTURES_DIR, src_name)
    dst_path = os.path.join(common.TEXTURES_DIR, dst_name)
    if not os.path.exists(src_path):
        raise FileNotFoundError(f"Missing texture: {src_path}")

    rgba = _load_rgba(src_path)
    lum = 0.299 * rgba[..., 0] + 0.587 * rgba[..., 1] + 0.114 * rgba[..., 2]
    low = _box_blur(lum, radius=blur_r)
    high = (lum - low) + 0.5
    combined = np.clip(detail_weight * high + (1.0 - detail_weight) * lum, 0.0, 1.0)
    # Normalize contrast cleanly
    lo, hi = np.percentile(combined, [2.0, 98.0])
    combined = np.clip((combined - lo) / max(hi - lo, 1e-4), 0.0, 1.0)
    _save_gray_png(combined, dst_path)


def main() -> None:
    specs = [
        ("tex_liverock_coralline.png", "tex_liverock_coralline_bump.png", 18, 0.55),
        ("tex_acan_polyp.png", "tex_acan_polyp_bump.png", 14, 0.65),
        ("tex_acan_flesh.png", "tex_acan_flesh_bump.png", 12, 0.68),
        ("tex_acan_red_smooth.png", "tex_acan_red_smooth_bump.png", 10, 0.55),
        ("tex_acan_green_brain.png", "tex_acan_green_brain_bump.png", 10, 0.55),
        ("tex_acan_red_rosette.png", "tex_acan_red_rosette_bump.png", 10, 0.72),
        ("tex_acan_green_rosette.png", "tex_acan_green_rosette_bump.png", 10, 0.72),
        ("tex_tridacna_mantle.png", "tex_tridacna_mantle_bump.png", 10, 0.70),
        ("tex_tridacna_mantle_v2.png", "tex_tridacna_mantle_v2_bump.png", 10, 0.72),
        ("tex_tridacna_mantle_v3.png", "tex_tridacna_mantle_v3_bump.png", 10, 0.74),
        ("tex_montipora_plate.png", "tex_montipora_plate_bump.png", 10, 0.75),
        ("tex_green_cushion.png", "tex_green_cushion_bump.png", 14, 0.60),
        ("tex_hammer_flesh.png", "tex_hammer_flesh_bump.png", 12, 0.65),
    ]
    for src, dst, r, w in specs:
        derive_bump(src, dst, blur_r=r, detail_weight=w)


if __name__ == "__main__":
    main()
