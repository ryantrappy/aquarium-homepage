"""Create diagnostic comparison sheets:
1. reef_comparison.png (top: reference crop; bottom: front render)
2. reef_overlay.png (50/50 blended overlay for silhouette check)
3. reef_crop_compare.png (4 side-by-side zoomed hero strips)
"""

from __future__ import annotations

import os
import sys
import numpy as np
import bpy

sys.path.insert(0, os.path.dirname(__file__))
import common


def _load_rgba_array(path: str) -> np.ndarray:
    img = bpy.data.images.load(path, check_existing=False)
    w, h = img.size
    buf = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(buf)
    arr = np.flipud(buf.reshape((h, w, 4)))
    bpy.data.images.remove(img)
    return arr


def _save_rgba_array(arr: np.ndarray, path: str) -> None:
    h, w, _ = arr.shape
    out_img = bpy.data.images.new(os.path.basename(path), width=w, height=h, alpha=True)
    out_img.pixels.foreach_set(np.flipud(np.clip(arr, 0.0, 1.0)).ravel())
    out_img.filepath_raw = path
    out_img.file_format = "PNG"
    out_img.save()
    bpy.data.images.remove(out_img)
    print(f"[compare_render] Saved {path} ({w}x{h})")


def _resize_nn(arr: np.ndarray, new_h: int, new_w: int) -> np.ndarray:
    h, w, _ = arr.shape
    yi = np.clip((np.arange(new_h) * h / new_h).astype(np.int32), 0, h - 1)
    xi = np.clip((np.arange(new_w) * w / new_w).astype(np.int32), 0, w - 1)
    return arr[yi[:, None], xi[None, :]]


def main() -> None:
    ref_path = common.REF_IMAGE_PATH
    ren_path = os.path.join(common.RENDERS_DIR, "reef_hero_match.png")

    ref_full = _load_rgba_array(ref_path)
    # Reference reef viewport is the upper 626px out of 905px
    ref_crop_h = int(round(ref_full.shape[0] * (626.0 / 905.0)))
    ref_crop = ref_full[:ref_crop_h, :, :]

    ren = _load_rgba_array(ren_path)
    target_w = ren.shape[1]
    target_h = ren.shape[0]
    ref_resized = _resize_nn(ref_crop, target_h, target_w)

    # 1. Stacked comparison
    divider = np.full((6, target_w, 4), [0.1, 0.1, 0.1, 1.0], dtype=np.float32)
    stacked = np.concatenate([ref_resized, divider, ren], axis=0)
    _save_rgba_array(stacked, os.path.join(common.RENDERS_DIR, "reef_comparison.png"))

    # 2. 50/50 silhouette overlay
    overlay = 0.5 * ref_resized + 0.5 * ren
    overlay[..., 3] = 1.0
    _save_rgba_array(overlay, os.path.join(common.RENDERS_DIR, "reef_overlay.png"))

    # 3. 4 zoomed hero comparison strips (each: ref crop on left, render crop on right)
    # Normalized (y0, y1, x0, x1) boxes covering all 4 reef zones
    zones = [
        (0.36, 0.92, 0.01, 0.44),  # Torch + Hammer + Acans + lower left rock
        (0.06, 0.58, 0.02, 0.40),  # Left Staghorn + Rose Acro + Montipora + UpperLeft Zoas
        (0.24, 0.80, 0.34, 0.72),  # Center Arch + Arch Zoas + Green Cushion
        (0.14, 0.92, 0.60, 0.98),  # Right Anemone + Zoas + Tridacna Clam + Right Acros
    ]
    strips = []
    strip_w = 560
    strip_h = 260
    v_sep = np.full((strip_h, 6, 4), [0.15, 0.15, 0.15, 1.0], dtype=np.float32)
    h_sep = np.full((6, strip_w * 2 + 6, 4), [0.15, 0.15, 0.15, 1.0], dtype=np.float32)
    for y0, y1, x0, x1 in zones:
        iy0, iy1 = int(y0 * target_h), int(y1 * target_h)
        ix0, ix1 = int(x0 * target_w), int(x1 * target_w)
        c_ref = _resize_nn(ref_resized[iy0:iy1, ix0:ix1, :], strip_h, strip_w)
        c_ren = _resize_nn(ren[iy0:iy1, ix0:ix1, :], strip_h, strip_w)
        strips.append(np.concatenate([c_ref, v_sep, c_ren], axis=1))
        strips.append(h_sep)

    crop_sheet = np.concatenate(strips[:-1], axis=0)
    _save_rgba_array(crop_sheet, os.path.join(common.RENDERS_DIR, "reef_crop_compare.png"))


if __name__ == "__main__":
    main()
