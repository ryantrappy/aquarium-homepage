"""Generate high-resolution biological PBR textures and caustics gobo for reef-fresh."""

from __future__ import annotations

import os
import sys
import numpy as np
import bpy

sys.path.insert(0, os.path.dirname(__file__))
import common


def save_rgba_image(name: str, rgba: np.ndarray, out_path: str, colorspace: str = "sRGB") -> None:
    h, w, _ = rgba.shape
    if name in bpy.data.images:
        bpy.data.images.remove(bpy.data.images[name])
    img = bpy.data.images.new(name=name, width=w, height=h, alpha=True, float_buffer=False)
    img.colorspace_settings.name = colorspace
    # Blender expects bottom-up flattened RGBA float32
    flipped = np.flipud(rgba).astype(np.float32)
    img.pixels.foreach_set(flipped.ravel())
    img.filepath_raw = out_path
    img.file_format = "PNG"
    img.save()
    print(f"[gen_textures] Saved {out_path} ({w}x{h})")


def _fbm_2d(xx: np.ndarray, yy: np.ndarray, seed: int = 42, octaves: int = 4) -> np.ndarray:
    """Fast deterministic non-grid pseudo-FBM on 2D arrays using rotated wave pairs."""
    r = np.random.default_rng(seed)
    acc = np.zeros_like(xx, dtype=np.float32)
    amp = 0.5
    freq = 1.0
    for _ in range(octaves):
        ang = r.uniform(0, np.pi)
        ca, sa = np.cos(ang), np.sin(ang)
        rx = xx * ca - yy * sa
        ry = xx * sa + yy * ca
        p1 = r.uniform(0, 2 * np.pi)
        p2 = r.uniform(0, 2 * np.pi)
        p3 = r.uniform(0, 2 * np.pi)
        f1 = r.uniform(0.8, 1.3)
        f2 = r.uniform(0.8, 1.3)
        acc += amp * np.sin(rx * freq * f1 * 2 * np.pi + p1 + 0.7 * np.sin(ry * freq * f2 * 2 * np.pi + p2))
        acc += 0.5 * amp * np.cos(ry * freq * f2 * 2 * np.pi + p3 + 0.5 * np.cos(rx * freq * f1 * 2 * np.pi + p1))
        freq *= 1.97
        amp *= 0.52
    acc = (acc - acc.min()) / (acc.max() - acc.min() + 1e-8)
    return acc


def generate_tridacna_mantle(w: int = 2048, h: int = 1024) -> None:
    """
    UV layout for Tridacna mantle:
    u in [0, 1] runs along length of clam (anterior -> posterior),
    v in [0, 1] runs from inner central siphon (v=0) to outer scalloped mantle rim (v=1).
    """
    u_1d = np.linspace(0.0, 1.0, w, dtype=np.float32)
    v_1d = np.linspace(0.0, 1.0, h, dtype=np.float32)
    u, v = np.meshgrid(u_1d, v_1d)

    # Organic warp for wavy stripes and spots
    warp1 = _fbm_2d(u * 3.0, v * 2.0, seed=101, octaves=4) - 0.5
    warp2 = _fbm_2d(u * 7.0 + 1.3, v * 5.0 + 0.7, seed=202, octaves=4) - 0.5
    fine = _fbm_2d(u * 22.0, v * 14.0, seed=303, octaves=3)

    # Scalloped wave following the 5 clam lobes along u
    lobe_wave = 0.045 * np.sin(u * 5.0 * 2.0 * np.pi)
    v_warped = v + lobe_wave + 0.08 * warp1 + 0.03 * warp2

    # Base deep royal-cobalt & indigo
    col = np.zeros((h, w, 4), dtype=np.float32)
    col[..., 0] = 0.035 + 0.04 * fine
    col[..., 1] = 0.075 + 0.06 * warp1
    col[..., 2] = 0.42 + 0.18 * (1.0 - v)
    col[..., 3] = 1.0

    # Bold dark velvet navy-black leopard spots/bars in mid-mantle
    spot_field = _fbm_2d(u * 11.0 + warp2 * 0.5, v * 7.5 + warp1 * 0.4, seed=404, octaves=3)
    spot_mask = np.clip((spot_field - 0.54) / 0.12, 0.0, 1.0) * np.clip((v - 0.10) / 0.18, 0.0, 1.0) * np.clip((0.92 - v) / 0.2, 0.0, 1.0)
    col[..., 0] = col[..., 0] * (1.0 - 0.85 * spot_mask) + 0.008 * spot_mask
    col[..., 1] = col[..., 1] * (1.0 - 0.82 * spot_mask) + 0.010 * spot_mask
    col[..., 2] = col[..., 2] * (1.0 - 0.72 * spot_mask) + 0.065 * spot_mask

    # Vivid concentric iridescent electric-turquoise / sky-cyan ribbons
    ribbon1 = np.exp(-((v_warped - 0.72) / 0.055) ** 2)
    ribbon2 = np.exp(-((v_warped - 0.50) / 0.042) ** 2) * (0.45 + 0.55 * np.sin(u * 18.0 + warp1 * 8.0))
    outer_rim = np.clip((v_warped - 0.84) / 0.13, 0.0, 1.0)

    irid = np.clip(ribbon1 * 1.0 + ribbon2 * 0.75, 0.0, 1.0)
    col[..., 0] = col[..., 0] * (1.0 - irid) + 0.08 * irid
    col[..., 1] = col[..., 1] * (1.0 - irid) + 0.64 * irid
    col[..., 2] = col[..., 2] * (1.0 - irid) + 0.98 * irid

    # Crisp pale icy-cyan/lavender speckled outer ruffled margin
    rim_speckle = 0.82 + 0.18 * fine
    col[..., 0] = col[..., 0] * (1.0 - outer_rim) + 0.52 * rim_speckle * outer_rim
    col[..., 1] = col[..., 1] * (1.0 - outer_rim) + 0.72 * rim_speckle * outer_rim
    col[..., 2] = col[..., 2] * (1.0 - outer_rim) + 0.98 * rim_speckle * outer_rim

    # Inner siphon dark violet-slate throat
    inner_throat = np.clip((0.18 - v) / 0.18, 0.0, 1.0)
    col[..., 0] = col[..., 0] * (1.0 - inner_throat) + 0.04 * inner_throat
    col[..., 1] = col[..., 1] * (1.0 - inner_throat) + 0.03 * inner_throat
    col[..., 2] = col[..., 2] * (1.0 - inner_throat) + 0.14 * inner_throat

    col = np.clip(col, 0.0, 1.0)
    save_rgba_image(
        "tridacna_mantle_albedo.png",
        col,
        os.path.join(common.TEXTURES_DIR, "tridacna_mantle_albedo.png"),
        colorspace="sRGB",
    )

    # Bump map: radial striations + fleshy micro-wrinkles
    striations = 0.5 + 0.5 * np.sin(u * 90.0 * 2.0 * np.pi + warp2 * 6.0)
    bump = 0.55 * fine + 0.30 * striations + 0.15 * spot_field
    bump = (bump - bump.min()) / (bump.max() - bump.min() + 1e-8)
    bump_rgba = np.stack([bump, bump, bump, np.ones_like(bump)], axis=-1)
    save_rgba_image(
        "tridacna_mantle_bump.png",
        bump_rgba,
        os.path.join(common.TEXTURES_DIR, "tridacna_mantle_bump.png"),
        colorspace="Non-Color",
    )


def generate_acan_polyp_albedo(size: int = 1024) -> None:
    """
    Polar/radial UV map centered at (0.5, 0.5):
    - Dark muted teal/slate oral mouth at r < 0.16
    - Fiery vermilion-orange fleshy rim with 34 crisp, organically wavy silvery-white radial pinstripes
    """
    y, x = np.mgrid[0:size, 0:size].astype(np.float32) / (size - 1)
    dx = (x - 0.5) * 2.0
    dy = (y - 0.5) * 2.0
    r = np.sqrt(dx * dx + dy * dy)
    theta = np.arctan2(dy, dx)

    noise_coarse = _fbm_2d(x * 4.0, y * 4.0, seed=701, octaves=3) - 0.5
    noise_fine = _fbm_2d(x * 16.0, y * 16.0, seed=702, octaves=3)

    # 34 thinner, softer, organically mottled radial septa pinstripes
    n_septa = 34.0
    theta_w = theta + 0.032 * np.sin(r * 10.0 + noise_coarse * 3.0)
    stripe_wave = 0.5 + 0.5 * np.cos(theta_w * n_septa)
    pinstripe = np.clip((stripe_wave - 0.82) / 0.14, 0.0, 1.0) * (0.65 + 0.35 * noise_fine)
    sub_stripe = np.clip((stripe_wave - 0.58) / 0.30, 0.0, 1.0) * 0.16

    # Radial zones
    mouth_mask = np.clip((0.23 - r) / 0.08, 0.0, 1.0)
    outer_skirt = np.clip((r - 0.80) / 0.18, 0.0, 1.0)

    # Vivid fiery tangerine-vermilion orange base
    red_base = np.array([0.96, 0.24, 0.04], dtype=np.float32)
    bright_orange = np.array([1.00, 0.42, 0.10], dtype=np.float32)
    teal_mouth = np.array([0.16, 0.28, 0.30], dtype=np.float32)
    stripe_white = np.array([0.92, 0.93, 0.95], dtype=np.float32)

    rgb = np.zeros((size, size, 3), dtype=np.float32)
    mottle = np.clip(0.5 + 0.5 * (noise_fine - 0.5) * 1.4, 0.0, 1.0)[..., None]
    rgb = red_base * (1.0 - 0.45 * mottle) + bright_orange * (0.45 * mottle)

    # Crisp thin radial pinstripes across the fleshy septa
    stripe_strength = (pinstripe * 0.88 + sub_stripe) * np.clip((r - 0.16) / 0.10, 0.0, 1.0)
    stripe_strength = np.clip(stripe_strength, 0.0, 1.0)[..., None]
    rgb = rgb * (1.0 - stripe_strength) + stripe_white * stripe_strength

    # Darken outer margin slightly where polyps press together
    rgb = rgb * (1.0 - 0.45 * outer_skirt[..., None])

    # Dark muted teal oral mouth
    rgb = rgb * (1.0 - mouth_mask[..., None]) + teal_mouth * mouth_mask[..., None]

    # Subtle bright cyan-white inner lip around mouth
    lip = np.exp(-((r - 0.21) / 0.03) ** 2)[..., None] * 0.35
    rgb = rgb * (1.0 - lip) + np.array([0.75, 0.85, 0.88], dtype=np.float32) * lip

    rgba = np.concatenate([np.clip(rgb, 0.0, 1.0), np.ones((size, size, 1), dtype=np.float32)], axis=-1)
    save_rgba_image(
        "acan_polyp_albedo.png",
        rgba,
        os.path.join(common.TEXTURES_DIR, "acan_polyp_albedo.png"),
        colorspace="sRGB",
    )


def generate_caustics_gobo(size: int = 1024) -> None:
    """Seamless tileable underwater caustic network using periodic Worley F2-F1."""
    r = np.random.default_rng(909)
    n_pts = 56
    pts = r.uniform(0.0, 1.0, (n_pts, 2)).astype(np.float32)

    grid = np.linspace(0.0, 1.0, size, endpoint=False, dtype=np.float32)
    gx0, gy0 = np.meshgrid(grid, grid)
    # Periodic domain warp so caustic cells curve organically like water ripples
    wx = 0.028 * np.sin(gx0 * 2 * np.pi * 2.0 + np.cos(gy0 * 2 * np.pi * 3.0)) + 0.015 * np.cos(gy0 * 2 * np.pi * 5.0)
    wy = 0.028 * np.cos(gy0 * 2 * np.pi * 2.0 + np.sin(gx0 * 2 * np.pi * 3.0)) + 0.015 * np.sin(gx0 * 2 * np.pi * 5.0)
    gx = (gx0 + wx) % 1.0
    gy = (gy0 + wy) % 1.0

    # Tileable distance to nearest and 2nd nearest point
    d1 = np.full((size, size), 10.0, dtype=np.float32)
    d2 = np.full((size, size), 10.0, dtype=np.float32)

    for px, py in pts:
        dx = np.abs(gx - px)
        dx = np.minimum(dx, 1.0 - dx)
        dy = np.abs(gy - py)
        dy = np.minimum(dy, 1.0 - dy)
        dist = np.sqrt(dx * dx + dy * dy)
        mask1 = dist < d1
        d2 = np.where(mask1, d1, np.minimum(d2, dist))
        d1 = np.where(mask1, dist, d1)

    edge = d2 - d1
    # High-contrast razor-bright caustic ridges + darker cell interiors
    caustic = np.exp(-((edge / 0.017) ** 1.35))
    shimmer = 0.20 * np.exp(-((edge / 0.045) ** 1.6))
    val = np.clip(0.12 + 1.25 * caustic + shimmer, 0.12, 1.0)
    # Slight cyan-white tint
    rgba = np.stack(
        [val * 0.90, val * 0.98, val * 1.00, np.ones_like(val)],
        axis=-1,
    )
    save_rgba_image(
        "caustics_gobo.png",
        rgba,
        os.path.join(common.TEXTURES_DIR, "caustics_gobo.png"),
        colorspace="sRGB",
    )


def main() -> None:
    common.ensure_dirs()
    generate_tridacna_mantle()
    generate_acan_polyp_albedo()
    generate_caustics_gobo()


if __name__ == "__main__":
    main()
