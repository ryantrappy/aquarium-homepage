"""Original $0 Blender 5.2.3 LTS Procedural Builder: Rio Negro Igapo Hardscape & Botanicals (`AQ-211` / `AQ-228` / `AQ-237`).

Generates 8 modular, 100% original $0 flooded-forest Rio Negro GLBs (canonical +Y-up meters,
zero COLOR_0 darkening traps, packed PBR maps):
  1. `rn-buttress-root-left.glb`   — Deeply fluted, gnarled igapo tree buttress & navigable 3D root arch on left
  2. `rn-galhada-branch-right.glb` — Crooked fallen canopy hardwood crown (galhada) with multi-tier twigs on right
  3. `rn-surface-root-curtain.glb` — Clustered multi-depth overhanging bank roots & delicate fibrous rootlets
  4. `rn-background-forest.glb`    — Distant submerged flooded-forest trunk silhouettes receding into rear mist (`AQ-228`)
  5. `rn-leaf-litter-kit.glb`      — Curled multi-stage botanical broadleaf litter + twigs/pods/pebbles
  6. `rn-floating-frogbit.glb`     — Lush floating Amazon frogbit canopy rosettes & silky feathery roots (`AQ-231` / `AQ-237`)
  7. `rn-igapo-branches.glb`       — Intersecting slender flooded-forest saplings, twig veils & fallen sand-bed branches (`AQ-237`)
  8. `rn-submerged-plants.glb`     — Rooted dwarf chain-sword grass tufts, Amazon sword rosettes & Vallisneria ribbons (`AQ-237`)

Saves packed uncompressed `.blend` (`src/rendering/assets/splat-fish/blend/rio-negro-hardscape-kit.blend`),
copies GLBs to `src/rendering/assets/freshwater/` & `src/rendering/assets/splat-fish/overrides/`,
updates `src/rendering/assets/freshwater/manifest.json` (accurate `assetCount` & SHA-256), and renders
a Cycles QA shot to `docs/asset-evidence/aq228/cycles-rio-negro-hardscape.jpg` (or `aq237/`).
"""
from __future__ import annotations

import hashlib
import json
import math
import shutil
import sys
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector

MODELING_DIR = str(Path(__file__).resolve().parent)
if MODELING_DIR not in sys.path:
    sys.path.insert(0, MODELING_DIR)

from fish_studio_profile_common import BLEND_DIR, OVERRIDES_DIR, REPO_ROOT, clear_scene, write_png

FRESHWATER_DIR = REPO_ROOT / "src/rendering/assets/freshwater"
EVIDENCE_DIR = REPO_ROOT / "docs/asset-evidence/aq228"
TEX_DIR = BLEND_DIR / "rio-negro-hardscape-textures"


def fbm_2d(u: np.ndarray, v: np.ndarray, seed: int = 11, octaves: int = 4) -> np.ndarray:
    """Fast deterministic tileable multi-octave value noise on [0, 1]^2."""
    out = np.zeros_like(u, dtype=np.float32)
    amp = 0.5
    freq = 4.0
    rng = np.random.default_rng(seed)
    for _ in range(octaves):
        p0 = float(rng.uniform(0, 6.28))
        p1 = float(rng.uniform(0, 6.28))
        p2 = float(rng.uniform(0, 6.28))
        n = (
            np.sin(u * freq * 6.28318 + p0) * np.cos(v * freq * 6.28318 + p1)
            + 0.65 * np.sin((u * 1.4 - v * 0.9) * freq * 6.28318 + p2)
            + 0.45 * np.cos((u * 0.8 + v * 1.6) * freq * 6.28318 - p0)
        )
        out += amp * (0.5 + 0.24 * n)
        freq *= 2.0
        amp *= 0.5
    return np.clip(out, 0.0, 1.0)


def generate_wood_textures(dim: int = 1024) -> tuple[Path, Path, Path]:
    """Generate weathered waterlogged igapo hardwood bark/driftwood PBR maps (albedo, normal, matte ORM)."""
    TEX_DIR.mkdir(parents=True, exist_ok=True)
    v, u = np.mgrid[:dim, :dim].astype(np.float32) / float(dim)

    # Organic meandering domain warp so bark fissures split & reunite naturally (zero straight pinstripes)
    macro_warp = fbm_2d(u * 1.5, v * 0.7, 13, 4)
    warp = (
        0.022 * (macro_warp - 0.5)
        + 0.011 * np.sin(v * 12.566 + 2.1 * np.cos(u * 6.283))
        + 0.005 * np.cos(v * 25.132 - u * 12.566)
    )
    ug = u + warp

    # Deep cracked bark furrows (sharp dark fissures separating broad irregular fibrous ridges)
    primary_crack = np.abs(np.sin(ug * 44.0 + 2.8 * fbm_2d(ug * 1.3, v * 0.45, 31, 4)))
    bark_plates = np.power(np.clip(primary_crack, 0.0, 1.0), 0.42)
    secondary_grain = 0.5 + 0.5 * np.sin(ug * 165.0 + 2.2 * fbm_2d(ug * 2.4, v * 0.9, 19, 3))
    fine_fiber = fbm_2d(ug * 6.0, v * 2.0, 53, 4)
    knot_mottle = fbm_2d(ug * 1.8, v * 1.1, 47, 4)
    cross_check = np.clip(np.abs(np.sin(v * 52.0 + 3.0 * knot_mottle)), 0.0, 1.0)
    cross_crack = np.power(cross_check, 0.16)

    height = np.clip(
        (0.52 * bark_plates + 0.24 * secondary_grain + 0.14 * fine_fiber + 0.10 * knot_mottle) * (0.76 + 0.24 * cross_crack),
        0.0,
        1.0,
    )

    # Waterlogged Rio Negro bogwood/igapo hardwood palette:
    # deep espresso-umber fissures, wet walnut-mahogany wood, warm chestnut weathered fiber ridges, subtle biofilm patina
    fissure_dark = np.array([0.042, 0.024, 0.011], dtype=np.float32)
    mid_heartwood = np.array([0.148, 0.088, 0.044], dtype=np.float32)
    weathered_ridge = np.array([0.248, 0.156, 0.082], dtype=np.float32)
    aufwuchs_patina = np.array([0.165, 0.132, 0.058], dtype=np.float32)

    albedo = fissure_dark * (1.0 - height[:, :, None]) + mid_heartwood * height[:, :, None]
    ridge_mask = np.clip((height - 0.56) / 0.38, 0.0, 1.0)
    albedo = albedo * (1.0 - 0.58 * ridge_mask[:, :, None]) + weathered_ridge * (0.58 * ridge_mask[:, :, None])
    bio_mask = np.clip((knot_mottle - 0.58) / 0.30, 0.0, 1.0) * (0.28 * ridge_mask)
    albedo = albedo * (1.0 - bio_mask[:, :, None]) + aufwuchs_patina * bio_mask[:, :, None]

    # High-relief bark normal map so top-down canopy sunbeams pick out real bark crevices
    dy, dx = np.gradient(height)
    nrm = np.stack((-dx * 7.6, dy * 7.6, np.ones_like(dx)), axis=-1)
    nrm /= np.linalg.norm(nrm, axis=-1, keepdims=True)

    # Authentic wet-submerged matte-satin roughness (0.70 ridges -> 0.96 deep crevices) — zero plastic glare!
    rough = np.clip(0.96 - 0.26 * height, 0.68, 0.96)
    ao = np.clip(0.42 + 0.58 * height, 0.38, 1.0)
    orm = np.stack((ao, rough, np.zeros_like(rough)), axis=-1)

    p_col = TEX_DIR / "rn-driftwood-albedo.png"
    p_nrm = TEX_DIR / "rn-driftwood-normal.png"
    p_orm = TEX_DIR / "rn-driftwood-orm.png"
    write_png(p_col, np.clip(albedo, 0.0, 1.0))
    write_png(p_nrm, 0.5 * nrm + 0.5)
    write_png(p_orm, orm)
    return p_col, p_nrm, p_orm


def generate_leaf_textures(dim: int = 1024) -> tuple[Path, Path, Path]:
    """Generate 2x2 botanical atlas of Rio Negro submerged leaf stages (honey-amber catappa, mahogany, golden lanceolate, dark peat)."""
    TEX_DIR.mkdir(parents=True, exist_ok=True)
    v, u = np.mgrid[:dim, :dim].astype(np.float32) / float(dim)

    qx = (u >= 0.5).astype(np.int32)
    qy = (v >= 0.5).astype(np.int32)
    lu = (u * 2.0) % 1.0
    lv = (v * 2.0) % 1.0

    # Organic slightly curved midrib + pinnate secondary veins + reticulated tertiary veins
    mid_sway = 0.014 * np.sin(lv * math.pi * 2.0)
    dx_mid = np.abs(lu - 0.5 + mid_sway)
    midrib = np.exp(-((dx_mid) / 0.016) ** 2) * np.clip((lv - 0.02) * 10.0, 0.0, 1.0) * np.clip((0.97 - lv) * 9.0, 0.0, 1.0)
    vein_phase = (lv * 16.0 - np.power(dx_mid, 0.92) * 11.5) * math.pi
    lat_veins = np.exp(-((np.abs(np.sin(vein_phase))) / 0.13) ** 2) * np.clip(1.0 - dx_mid * 1.85, 0.0, 1.0) * 0.62
    tert_veins = np.exp(-((np.abs(np.sin((lu * 38.0 + lv * 24.0) * math.pi))) / 0.22) ** 2) * 0.14
    fine_mottle = fbm_2d(lu * 2.4, lv * 2.4, 73, 4)
    decay_spots = np.clip((fbm_2d(lu * 5.2, lv * 5.2, 89, 4) - 0.56) * 2.8, 0.0, 1.0)
    vein_h = np.clip(midrib * 0.92 + lat_veins * 0.56 + tert_veins + 0.16 * fine_mottle, 0.0, 1.0)

    # Rich sunlit-to-aged Amazonian hojarasca leaf tones:
    # (0,0) Honey-amber Terminalia catappa, (1,0) Copper-mahogany curled leaf,
    # (0,1) Golden-ochre lanceolate riverbank leaf, (1,1) Deep sepia-peat decaying leaf
    palettes = [
        (np.array([0.58, 0.34, 0.115], np.float32), np.array([0.34, 0.17, 0.055], np.float32)),
        (np.array([0.42, 0.15, 0.052], np.float32), np.array([0.22, 0.075, 0.028], np.float32)),
        (np.array([0.62, 0.44, 0.205], np.float32), np.array([0.38, 0.25, 0.105], np.float32)),
        (np.array([0.24, 0.145, 0.068], np.float32), np.array([0.11, 0.062, 0.028], np.float32)),
    ]

    albedo = np.zeros((dim, dim, 3), dtype=np.float32)
    for qi, (c_hi, c_lo) in enumerate(palettes):
        mx = qi % 2
        my = qi // 2
        m = (qx == mx) & (qy == my)
        edge_dark = np.clip(dx_mid * 2.05, 0.0, 1.0) ** 2 * 0.26
        blend = np.clip(fine_mottle * 0.68 + 0.22 - edge_dark - decay_spots * (0.24 if qi == 3 else 0.12), 0.0, 1.0)
        col = c_lo * (1.0 - blend[:, :, None]) + c_hi * blend[:, :, None]
        # Slightly lighter warm woody midrib & primary lateral veins
        vein_tint = np.clip(midrib * 0.45 + lat_veins * 0.22, 0.0, 0.52)
        col = col * (1.0 - vein_tint[:, :, None]) + (c_hi * 0.82) * vein_tint[:, :, None]
        albedo[m] = col[m]

    dy, dx = np.gradient(vein_h)
    nrm = np.stack((-dx * 5.2, dy * 5.2, np.ones_like(dx)), axis=-1)
    nrm /= np.linalg.norm(nrm, axis=-1, keepdims=True)
    # Matte wet submerged leaf patina (0.70 veins -> 0.92 decayed margins)
    rough = np.clip(0.74 + 0.18 * (1.0 - fine_mottle) + 0.08 * decay_spots - 0.06 * midrib, 0.66, 0.94)
    ao = np.clip(0.68 + 0.32 * vein_h - 0.14 * decay_spots, 0.48, 1.0)
    orm = np.stack((ao, rough, np.zeros_like(rough)), axis=-1)

    p_col = TEX_DIR / "rn-leaves-albedo.png"
    p_nrm = TEX_DIR / "rn-leaves-normal.png"
    p_orm = TEX_DIR / "rn-leaves-orm.png"
    write_png(p_col, np.clip(albedo, 0.0, 1.0))
    write_png(p_nrm, 0.5 * nrm + 0.5)
    write_png(p_orm, orm)
    return p_col, p_nrm, p_orm


def generate_pebble_textures(dim: int = 512) -> tuple[Path, Path, Path]:
    """Generate matte waterworn dark gneiss/ironstone Rio Negro river pebble PBR maps (`AQ-229`)."""
    TEX_DIR.mkdir(parents=True, exist_ok=True)
    v, u = np.mgrid[:dim, :dim].astype(np.float32) / float(dim)

    grain = fbm_2d(u * 4.5, v * 4.5, 131, 4)
    vein = np.exp(-((np.abs(np.sin((u * 3.0 + v * 2.2 + 0.6 * grain) * math.pi))) / 0.12) ** 2)
    speckle = fbm_2d(u * 14.0, v * 14.0, 149, 3)

    stone_dark = np.array([0.085, 0.072, 0.058], dtype=np.float32)
    stone_warm = np.array([0.195, 0.155, 0.112], dtype=np.float32)
    iron_vein = np.array([0.275, 0.195, 0.125], dtype=np.float32)

    albedo = stone_dark * (1.0 - grain[:, :, None]) + stone_warm * grain[:, :, None]
    albedo = albedo * (1.0 - 0.32 * vein[:, :, None]) + iron_vein * (0.32 * vein[:, :, None])
    albedo *= (0.86 + 0.24 * speckle[:, :, None])

    height = np.clip(0.55 * grain + 0.30 * speckle + 0.15 * vein, 0.0, 1.0)
    dy, dx = np.gradient(height)
    nrm = np.stack((-dx * 2.6, dy * 2.6, np.ones_like(dx)), axis=-1)
    nrm /= np.linalg.norm(nrm, axis=-1, keepdims=True)
    rough = np.clip(0.76 + 0.16 * (1.0 - grain), 0.72, 0.94)
    ao = np.clip(0.72 + 0.28 * height, 0.65, 1.0)
    orm = np.stack((ao, rough, np.zeros_like(rough)), axis=-1)

    p_col = TEX_DIR / "rn-pebble-albedo.png"
    p_nrm = TEX_DIR / "rn-pebble-normal.png"
    p_orm = TEX_DIR / "rn-pebble-orm.png"
    write_png(p_col, np.clip(albedo, 0.0, 1.0))
    write_png(p_nrm, 0.5 * nrm + 0.5)
    write_png(p_orm, orm)
    return p_col, p_nrm, p_orm


def generate_frogbit_textures(dim: int = 512) -> tuple[tuple[Path, Path, Path], tuple[Path, Path, Path]]:
    """Generate backlit olive-jade floating frogbit pad maps & pale-ivory feathery water-root maps (`AQ-231`)."""
    TEX_DIR.mkdir(parents=True, exist_ok=True)
    v, u = np.mgrid[:dim, :dim].astype(np.float32) / float(dim)

    # 1. Floating Amazon frogbit (Limnobium laevigatum) leaf pad atlas:
    # Radial palmate arcuate veins fanning from leaf base (u=0.5, v=0.14) + spongy pale olive-chartreuse center
    dx_c = u - 0.5
    dy_c = v - 0.16
    rad = np.sqrt(dx_c * dx_c + dy_c * dy_c) + 1e-5
    ang = np.arctan2(dx_c, dy_c)
    arcuate_veins = np.exp(-((np.abs(np.sin(ang * 5.2 + rad * 2.4))) / 0.11) ** 2) * np.clip(1.0 - rad * 1.1, 0.0, 1.0)
    aerenchyma_cells = fbm_2d(u * 11.0, v * 11.0, 173, 4)
    spongy_center = np.exp(-(((u - 0.5) / 0.24) ** 2 + ((v - 0.42) / 0.26) ** 2))
    margin_rim = np.clip((rad - 0.34) * 3.0, 0.0, 1.0)

    # Natural blackwater-warmed chlorophyll palette (never neon crayon green):
    deep_olive_jade = np.array([0.14, 0.26, 0.07], dtype=np.float32)
    sunlit_chartreuse = np.array([0.38, 0.48, 0.14], dtype=np.float32)
    spongy_pale = np.array([0.46, 0.50, 0.22], dtype=np.float32)
    amber_rim = np.array([0.34, 0.30, 0.10], dtype=np.float32)

    albedo_pad = deep_olive_jade * (1.0 - 0.65 * aerenchyma_cells[:, :, None]) + sunlit_chartreuse * (0.65 * aerenchyma_cells[:, :, None])
    albedo_pad = albedo_pad * (1.0 - 0.48 * spongy_center[:, :, None]) + spongy_pale * (0.48 * spongy_center[:, :, None])
    albedo_pad = albedo_pad * (1.0 - 0.35 * arcuate_veins[:, :, None]) + (spongy_pale * 1.08) * (0.35 * arcuate_veins[:, :, None])
    albedo_pad = albedo_pad * (1.0 - 0.22 * margin_rim[:, :, None]) + amber_rim * (0.22 * margin_rim[:, :, None])

    h_pad = np.clip(0.50 * spongy_center + 0.35 * arcuate_veins + 0.20 * aerenchyma_cells, 0.0, 1.0)
    dy, dx = np.gradient(h_pad)
    nrm_pad = np.stack((-dx * 3.4, dy * 3.4, np.ones_like(dx)), axis=-1)
    nrm_pad /= np.linalg.norm(nrm_pad, axis=-1, keepdims=True)
    rough_pad = np.clip(0.58 + 0.24 * spongy_center + 0.10 * (1.0 - aerenchyma_cells), 0.52, 0.86)
    ao_pad = np.clip(0.76 + 0.24 * h_pad, 0.68, 1.0)
    orm_pad = np.stack((ao_pad, rough_pad, np.zeros_like(rough_pad)), axis=-1)

    p_pad_col = TEX_DIR / "rn-frogbit-leaf-albedo.png"
    p_pad_nrm = TEX_DIR / "rn-frogbit-leaf-normal.png"
    p_pad_orm = TEX_DIR / "rn-frogbit-leaf-orm.png"
    write_png(p_pad_col, np.clip(albedo_pad, 0.0, 1.0))
    write_png(p_pad_nrm, 0.5 * nrm_pad + 0.5)
    write_png(p_pad_orm, orm_pad)

    # 2. Silky pale-ivory / golden-straw trailing aquatic frogbit root maps:
    fibers = 0.5 + 0.5 * np.sin(u * 64.0 + 2.2 * fbm_2d(u * 3.0, v * 2.0, 191, 3))
    mottle = fbm_2d(u * 4.0, v * 4.0, 197, 3)
    crown_dark = np.array([0.24, 0.19, 0.11], dtype=np.float32)
    ivory_straw = np.array([0.62, 0.53, 0.34], dtype=np.float32)
    tip_glow = np.array([0.74, 0.64, 0.42], dtype=np.float32)

    grad_v = np.clip(v, 0.0, 1.0)
    albedo_root = crown_dark * (1.0 - grad_v[:, :, None]) + ivory_straw * grad_v[:, :, None]
    albedo_root = albedo_root * (0.86 + 0.26 * fibers[:, :, None])
    albedo_root = albedo_root * (1.0 - 0.30 * (grad_v ** 2)[:, :, None]) + tip_glow * (0.30 * (grad_v ** 2)[:, :, None])

    h_root = np.clip(0.65 * fibers + 0.35 * mottle, 0.0, 1.0)
    rdy, rdx = np.gradient(h_root)
    nrm_root = np.stack((-rdx * 2.8, rdy * 2.8, np.ones_like(rdx)), axis=-1)
    nrm_root /= np.linalg.norm(nrm_root, axis=-1, keepdims=True)
    rough_root = np.clip(0.78 + 0.16 * (1.0 - fibers), 0.74, 0.95)
    ao_root = np.clip(0.74 + 0.26 * h_root, 0.66, 1.0)
    orm_root = np.stack((ao_root, rough_root, np.zeros_like(rough_root)), axis=-1)

    p_rt_col = TEX_DIR / "rn-frogbit-root-albedo.png"
    p_rt_nrm = TEX_DIR / "rn-frogbit-root-normal.png"
    p_rt_orm = TEX_DIR / "rn-frogbit-root-orm.png"
    write_png(p_rt_col, np.clip(albedo_root, 0.0, 1.0))
    write_png(p_rt_nrm, 0.5 * nrm_root + 0.5)
    write_png(p_rt_orm, orm_root)

    return (p_pad_col, p_pad_nrm, p_pad_orm), (p_rt_col, p_rt_nrm, p_rt_orm)


def generate_submerged_plant_textures(dim: int = 512) -> tuple[Path, Path, Path]:
    """Generate natural sunlit Amazonian submerged aquatic foliage PBR maps (`AQ-237`)."""
    TEX_DIR.mkdir(parents=True, exist_ok=True)
    v, u = np.mgrid[:dim, :dim].astype(np.float32) / float(dim)

    # Central midrib + parallel/arcuate monocot leaf veins running along v (base=0 -> tip=1)
    dx_mid = np.abs(u - 0.5)
    midrib = np.exp(-((dx_mid) / 0.022) ** 2) * np.clip((1.0 - v * 0.85), 0.12, 1.0)
    parallel_veins = np.exp(-((np.abs(np.sin(dx_mid * 18.0 * math.pi))) / 0.18) ** 2) * 0.42
    cross_cells = np.exp(-((np.abs(np.sin(v * 42.0 * math.pi))) / 0.28) ** 2) * 0.12
    chlorophyll_var = fbm_2d(u * 3.5, v * 4.5, 237, 4)
    tip_warmth = np.clip((v - 0.58) / 0.42, 0.0, 1.0)

    # Authentic Rio Negro blackwater submerged foliage (deep olive-forest base -> sunlit warm emerald blade -> subtle warm golden-olive tip)
    base_olive = np.array([0.085, 0.185, 0.042], dtype=np.float32)
    mid_emerald = np.array([0.195, 0.385, 0.082], dtype=np.float32)
    sunlit_chartreuse = np.array([0.365, 0.520, 0.125], dtype=np.float32)
    vein_light = np.array([0.440, 0.560, 0.175], dtype=np.float32)

    grad_v = np.clip(v ** 0.72, 0.0, 1.0)
    albedo = base_olive * (1.0 - grad_v[:, :, None]) + mid_emerald * grad_v[:, :, None]
    sun_mix = np.clip(0.35 * chlorophyll_var + 0.45 * tip_warmth, 0.0, 0.78)
    albedo = albedo * (1.0 - sun_mix[:, :, None]) + sunlit_chartreuse * sun_mix[:, :, None]
    vein_mix = np.clip(midrib * 0.48 + parallel_veins * 0.22, 0.0, 0.56)
    albedo = albedo * (1.0 - vein_mix[:, :, None]) + vein_light * vein_mix[:, :, None]

    height = np.clip(0.55 * midrib + 0.28 * parallel_veins + 0.10 * cross_cells + 0.15 * chlorophyll_var, 0.0, 1.0)
    dy, dx = np.gradient(height)
    nrm = np.stack((-dx * 3.8, dy * 3.8, np.ones_like(dx)), axis=-1)
    nrm /= np.linalg.norm(nrm, axis=-1, keepdims=True)

    # Wet satin submerged leaf cuticle (0.50 blade sheen -> 0.74 veins/edges)
    rough = np.clip(0.54 + 0.18 * (1.0 - chlorophyll_var) + 0.08 * midrib, 0.48, 0.78)
    ao = np.clip(0.62 + 0.38 * grad_v - 0.12 * (1.0 - height), 0.48, 1.0)
    orm = np.stack((ao, rough, np.zeros_like(rough)), axis=-1)

    p_col = TEX_DIR / "rn-aquatic-plant-albedo.png"
    p_nrm = TEX_DIR / "rn-aquatic-plant-normal.png"
    p_orm = TEX_DIR / "rn-aquatic-plant-orm.png"
    write_png(p_col, np.clip(albedo, 0.0, 1.0))
    write_png(p_nrm, 0.5 * nrm + 0.5)
    write_png(p_orm, orm)
    return p_col, p_nrm, p_orm


def make_pbr_material(name: str, p_col: Path, p_nrm: Path, p_orm: Path, normal_strength: float = 1.05, double_sided: bool = False):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    mat.use_backface_culling = not double_sided
    nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")

    def load_img(p: Path, cs: str):
        img = bpy.data.images.load(str(p), check_existing=True)
        img.colorspace_settings.name = cs
        img.pack()
        return img

    tb, tn, to = (nt.nodes.new("ShaderNodeTexImage") for _ in range(3))
    tb.image = load_img(p_col, "sRGB")
    tn.image = load_img(p_nrm, "Non-Color")
    to.image = load_img(p_orm, "Non-Color")
    nm = nt.nodes.new("ShaderNodeNormalMap")
    nm.inputs["Strength"].default_value = normal_strength
    sep = nt.nodes.new("ShaderNodeSeparateColor")
    nt.links.new(tb.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(tn.outputs["Color"], nm.inputs["Color"])
    nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
    nt.links.new(to.outputs["Color"], sep.inputs["Color"])
    nt.links.new(sep.outputs["Green"], bsdf.inputs["Roughness"])
    nt.links.new(sep.outputs["Blue"], bsdf.inputs["Metallic"])
    return mat


def catmull_rom_chain(pts: list[tuple[float, float, float]], subdivisions: int = 8) -> list[Vector]:
    """Smooth Catmull-Rom spline through 3D control points."""
    vecs = [Vector(p) for p in pts]
    if len(vecs) < 2:
        return vecs
    padded = [vecs[0] + (vecs[0] - vecs[1])] + vecs + [vecs[-1] + (vecs[-1] - vecs[-2])]
    out: list[Vector] = []
    for i in range(1, len(padded) - 2):
        p0, p1, p2, p3 = padded[i - 1], padded[i], padded[i + 1], padded[i + 2]
        for s in range(subdivisions):
            t = s / float(subdivisions)
            t2, t3 = t * t, t * t * t
            p = 0.5 * (
                (2.0 * p1)
                + (-p0 + p2) * t
                + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * t2
                + (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * t3
            )
            out.append(p)
    out.append(vecs[-1])
    return out


def add_gnarled_branch_to_bm(
    bm: bmesh.types.BMesh,
    uv_layer,
    ctrl_pts: list[tuple[float, float, float]],
    r_start: float,
    r_end: float,
    radial_segs: int = 12,
    subdiv: int = 6,
    flute_amp: float = 0.18,
    flute_freq: int = 5,
    twist_rate: float = 2.4,
    seed: float = 0.0,
    gnarl_amp: float = 0.045,
    flare_start: float = 0.22,
    flare_end: float = 0.0,
    oval_ratio: float = 0.88,
    broken_tip: bool = False,
    cap_end: bool = True,
):
    """Sweep an authentically gnarled, fluted Amazonian hardwood branch/root with crooked wobble & organic junction flare."""
    raw_spine = catmull_rom_chain(ctrl_pts, subdiv)
    n = len(raw_spine)
    if n < 2:
        return

    # Inject organic multi-frequency crookedness (endpoints stay pinned so parent-child junctions never detach!)
    spine: list[Vector] = []
    for i, p in enumerate(raw_spine):
        f = i / float(n - 1)
        pin = math.sin(math.pi * f) ** 0.85
        gx = gnarl_amp * pin * (math.sin(f * 11.5 + seed * 1.3) + 0.45 * math.cos(f * 23.0 - seed * 0.7))
        gy = gnarl_amp * pin * (math.cos(f * 9.8 + seed * 2.1) + 0.40 * math.sin(f * 19.5 + seed * 1.1))
        gz = gnarl_amp * 0.55 * pin * math.sin(f * 14.2 - seed * 1.7)
        spine.append(Vector((p.x + gx, p.y + gy, p.z + gz)))

    t0 = (spine[1] - spine[0]).normalized()
    ref = Vector((0.0, 0.0, 1.0)) if abs(t0.z) < 0.9 else Vector((1.0, 0.0, 0.0))
    normal = t0.cross(ref).normalized()
    binormal = t0.cross(normal).normalized()

    rings: list[list[bmesh.types.BMVert]] = []
    arc_len = 0.0
    prev_t = t0

    for i, p in enumerate(spine):
        if i > 0:
            arc_len += (p - spine[i - 1]).length
        if i == 0:
            tang = (spine[1] - spine[0]).normalized()
        elif i == n - 1:
            tang = (spine[-1] - spine[-2]).normalized()
        else:
            tang = (spine[i + 1] - spine[i - 1]).normalized()
        if i > 0:
            rot_q = prev_t.rotation_difference(tang)
            normal = (rot_q @ normal).normalized()
            binormal = tang.cross(normal).normalized()
            prev_t = tang

        f = i / float(n - 1)
        # Non-linear organic taper (thicker near collar, graceful thinning toward tip)
        taper_f = f ** 0.88
        base_r = r_start * (1.0 - taper_f) + r_end * taper_f
        # Smooth exponential collar/buttress flare at root junctions or sand anchor bases
        collar = 1.0 + flare_start * math.exp(-f * 7.5) + flare_end * math.exp(-(1.0 - f) * 6.0)
        # Organic knot burrs & gnarled swelling bumps along limb
        knot = (
            1.0
            + 0.13 * math.sin(f * 14.5 + seed) * math.sin(math.pi * f)
            + 0.07 * math.cos(f * 27.0 - seed * 1.9) * math.sin(math.pi * f)
        )
        ring: list[bmesh.types.BMVert] = []
        for j in range(radial_segs):
            ang = 2.0 * math.pi * j / float(radial_segs)
            # Bold sculptural plank-buttress fluting + asymmetric weathered bark lumps
            flute_strength = flute_amp * (1.0 - 0.42 * f + 0.35 * math.exp(-f * 5.0))
            flute = 1.0 + flute_strength * math.sin(ang * flute_freq + arc_len * twist_rate + seed)
            secondary_rib = 1.0 + (flute_strength * 0.48) * math.cos(ang * (flute_freq - 2) - arc_len * 3.1 + seed * 1.4)
            bark_lump = 1.0 + 0.08 * math.cos(ang * (flute_freq + 3) - arc_len * 5.6 + seed * 2.3)
            rr = max(0.0020, base_r * collar * knot * flute * secondary_rib * bark_lump)
            ca = math.cos(ang)
            sa = math.sin(ang) * oval_ratio
            offset = (normal * ca + binormal * sa) * rr
            v = bm.verts.new(p + offset)
            ring.append(v)
        rings.append(ring)

    cum_v = [0.0]
    for i in range(1, n):
        cum_v.append(cum_v[-1] + (spine[i] - spine[i - 1]).length * 0.62)

    for i in range(n - 1):
        r0, r1 = rings[i], rings[i + 1]
        v0, v1 = cum_v[i], cum_v[i + 1]
        for j in range(radial_segs):
            jn = (j + 1) % radial_segs
            u0 = j / float(radial_segs)
            u1 = (j + 1) / float(radial_segs)
            try:
                face = bm.faces.new((r0[j], r0[jn], r1[jn], r1[j]))
                face.smooth = True
                uvs = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
                for loop, uv_co in zip(face.loops, uvs):
                    loop[uv_layer].uv = uv_co
            except ValueError:
                pass

    if cap_end and len(rings[-1]) >= 3:
        tip_ext = r_end * (1.8 if broken_tip else 0.9)
        tip_skew = (normal * (0.45 * r_end) if broken_tip else Vector((0.0, 0.0, 0.0)))
        tip_center = bm.verts.new(spine[-1] + prev_t * tip_ext + tip_skew)
        last_r = rings[-1]
        for j in range(radial_segs):
            jn = (j + 1) % radial_segs
            try:
                f_tip = bm.faces.new((last_r[j], last_r[jn], tip_center))
                f_tip.smooth = not broken_tip
                for loop in f_tip.loops:
                    loop[uv_layer].uv = (0.5, cum_v[-1] + 0.05)
            except ValueError:
                pass


def finalize_object(name: str, bm: bmesh.types.BMesh, mat: bpy.types.Material) -> bpy.types.Object:
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(mat)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def t2b(x: float, y: float, z: float) -> tuple[float, float, float]:
    """Convert Three.js (x, y_up, z_front) -> Blender Z-up (x, -z_front, y_up)."""
    return (x, -z, y)


def add_forked_twig_cluster(
    bm: bmesh.types.BMesh,
    uv,
    pts: list[tuple[float, float, float]],
    r_start: float,
    r_end: float,
    seed: float,
    sub_forks: list[tuple[int, tuple[float, float, float], tuple[float, float, float], float]] | None = None,
):
    """Build a gnarled secondary limb plus optional delicate tertiary twigs branching organically off midpoints."""
    add_gnarled_branch_to_bm(
        bm, uv, pts, r_start, r_end,
        radial_segs=8, subdiv=5, flute_amp=0.14, flute_freq=4, twist_rate=2.8,
        seed=seed, gnarl_amp=0.042, flare_start=0.32, oval_ratio=0.86, broken_tip=(r_end > 0.014),
    )
    if not sub_forks:
        return
    for fi, (anchor_idx, mid_delta, end_delta, frac_r) in enumerate(sub_forks):
        ax, ay, az = pts[min(anchor_idx, len(pts) - 1)]
        sub_pts = [
            (ax, ay, az),
            (ax + mid_delta[0], ay + mid_delta[1], az + mid_delta[2]),
            (ax + end_delta[0], ay + end_delta[1], az + end_delta[2]),
        ]
        add_gnarled_branch_to_bm(
            bm, uv, sub_pts, r_start * frac_r, max(0.0035, r_end * 0.55),
            radial_segs=6, subdiv=4, flute_amp=0.08, flute_freq=3, twist_rate=3.2,
            seed=seed + 3.1 * (fi + 1), gnarl_amp=0.028, flare_start=0.28, oval_ratio=0.90,
        )


def build_buttress_root_left(wood_mat: bpy.types.Material) -> bpy.types.Object:
    """Left submerged igapo tree buttress with deep root flanges, crooked arch, & layered galhada twigs."""
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")

    # 1. Primary crooked, deeply fluted igapo tree buttress descending from upper-left canopy
    trunk = [
        t2b(-1.42, 5.95, -0.58),
        t2b(-1.16, 4.78, -0.44),
        t2b(-1.02, 3.56, -0.28),
        t2b(-0.78, 2.52, -0.16),
        t2b(-0.98, 1.66, -0.10),
        t2b(-1.32, 0.88, -0.02),
        t2b(-1.64, 0.24, 0.18),
        t2b(-1.92, -0.14, 0.42),
    ]
    add_gnarled_branch_to_bm(
        bm, uv, trunk, 0.38, 0.085, radial_segs=18, subdiv=8,
        flute_amp=0.32, flute_freq=5, twist_rate=1.6, seed=1.0,
        gnarl_amp=0.068, flare_start=0.14, flare_end=0.28, oval_ratio=0.82,
    )

    # 1b. Twin sculpted plank-buttress ribs wrapping the upper trunk and flaring wide into the sand
    buttress_rib_front = [
        t2b(-1.14, 4.45, -0.34),
        t2b(-0.92, 3.22, -0.08),
        t2b(-0.84, 2.18, 0.16),
        t2b(-0.96, 1.18, 0.44),
        t2b(-1.22, 0.34, 0.68),
        t2b(-1.44, -0.14, 0.92),
    ]
    add_gnarled_branch_to_bm(
        bm, uv, buttress_rib_front, 0.17, 0.052, radial_segs=12, subdiv=6,
        flute_amp=0.26, flute_freq=4, twist_rate=2.1, seed=1.8,
        gnarl_amp=0.052, flare_start=0.24, flare_end=0.32, oval_ratio=0.72,
    )

    # 2. Iconic sweeping crooked NAVIGABLE ARCH ROOT spanning rightward over the open cave hollow into sand
    arch_main = [
        t2b(-0.84, 2.66, -0.18),
        t2b(-0.34, 2.46, -0.14),
        t2b(0.24, 2.02, -0.02),
        t2b(0.86, 1.54, 0.08),
        t2b(1.22, 0.92, 0.18),
        t2b(1.56, 0.34, 0.28),
        t2b(1.84, -0.14, 0.48),
    ]
    add_gnarled_branch_to_bm(
        bm, uv, arch_main, 0.23, 0.058, radial_segs=14, subdiv=8,
        flute_amp=0.24, flute_freq=5, twist_rate=2.3, seed=2.4,
        gnarl_amp=0.062, flare_start=0.35, flare_end=0.24, oval_ratio=0.84,
    )

    # 3. Forward-curving prop root gripping the foreground left quartz sand
    prop_front = [
        t2b(-0.96, 2.94, -0.20),
        t2b(-0.68, 2.12, 0.14),
        t2b(-0.58, 1.24, 0.44),
        t2b(-0.42, 0.46, 0.72),
        t2b(-0.26, -0.12, 0.98),
    ]
    add_gnarled_branch_to_bm(
        bm, uv, prop_front, 0.14, 0.034, radial_segs=12, subdiv=6,
        flute_amp=0.18, flute_freq=5, seed=3.7, gnarl_amp=0.048, flare_start=0.30, flare_end=0.22,
    )

    # 4. Rear dark anchor buttress receding into deep cognac-tea depth
    rear_root = [
        t2b(-1.04, 3.38, -0.35),
        t2b(-0.56, 2.46, -0.82),
        t2b(-0.04, 1.48, -1.26),
        t2b(0.46, 0.62, -1.54),
        t2b(0.92, -0.14, -1.74),
    ]
    add_gnarled_branch_to_bm(
        bm, uv, rear_root, 0.19, 0.045, radial_segs=12, subdiv=6,
        flute_amp=0.20, flute_freq=5, seed=5.1, gnarl_amp=0.055, flare_start=0.28,
    )

    # 5. Deep left flanking stilt root framing the left glass edge
    far_left = [
        t2b(-1.16, 4.18, -0.40),
        t2b(-1.48, 3.08, -0.58),
        t2b(-1.78, 1.94, -0.66),
        t2b(-2.02, 0.84, -0.48),
        t2b(-2.22, -0.12, -0.22),
    ]
    add_gnarled_branch_to_bm(
        bm, uv, far_left, 0.16, 0.040, radial_segs=10, subdiv=6,
        flute_amp=0.18, flute_freq=4, seed=6.3, gnarl_amp=0.050, flare_start=0.26,
    )

    # 6. Multi-tier bifurcating secondary limbs, broken snags, and fine tertiary igapo twigs
    clusters = [
        (
            [t2b(-0.14, 2.26, -0.06), t2b(0.32, 2.52, 0.18), t2b(0.84, 2.34, 0.36), t2b(1.26, 1.84, 0.44)],
            0.070, 0.011, 7.2,
            [
                (1, (0.28, -0.18, 0.18), (0.62, -0.34, 0.04), 0.48),
                (2, (0.26, -0.12, -0.22), (0.48, -0.24, -0.54), 0.42),
            ],
        ),
        (
            [t2b(0.66, 1.66, 0.06), t2b(0.98, 1.24, -0.38), t2b(1.26, 0.60, -0.74), t2b(1.54, -0.10, -0.96)],
            0.082, 0.016, 8.5,
            [
                (1, (0.34, 0.24, -0.18), (0.68, 0.42, -0.44), 0.45),
                (2, (-0.18, 0.28, -0.20), (-0.34, 0.48, -0.52), 0.40),
            ],
        ),
        (
            [t2b(-0.88, 1.84, -0.10), t2b(-0.44, 1.48, 0.20), t2b(-0.08, 0.92, 0.34), t2b(0.18, 0.32, 0.48)],
            0.060, 0.010, 9.8,
            [
                (1, (0.26, -0.22, -0.14), (0.56, -0.36, -0.42), 0.44),
            ],
        ),
        (
            [t2b(-1.18, 3.92, -0.36), t2b(-0.58, 3.52, 0.12), t2b(0.02, 3.12, 0.38), t2b(0.58, 2.66, 0.50)],
            0.074, 0.009, 11.1,
            [
                (1, (0.36, -0.26, 0.12), (0.78, -0.44, -0.08), 0.50),
                (2, (0.28, 0.18, -0.26), (0.54, 0.32, -0.62), 0.42),
            ],
        ),
        (
            [t2b(1.16, 1.12, 0.14), t2b(1.60, 0.88, 0.48), t2b(1.98, 0.44, 0.68), t2b(2.28, -0.10, 0.82)],
            0.056, 0.010, 12.4,
            [
                (1, (0.32, -0.16, 0.10), (0.64, -0.28, -0.12), 0.44),
            ],
        ),
        (
            [t2b(-0.58, 1.24, 0.44), t2b(-0.94, 0.76, 0.64), t2b(-1.22, 0.24, 0.84), t2b(-1.42, -0.10, 1.02)],
            0.050, 0.009, 13.7,
            [
                (1, (0.18, -0.24, -0.16), (0.36, -0.46, -0.48), 0.46),
            ],
        ),
        # Upper-left gnarled deadwood snag & fine canopy rootlets reaching toward central sunbeam
        (
            [t2b(-1.12, 4.68, -0.42), t2b(-0.52, 4.46, -0.68), t2b(0.14, 4.02, -0.82), t2b(0.74, 3.44, -0.86)],
            0.088, 0.012, 15.2,
            [
                (1, (0.34, 0.22, -0.28), (0.68, 0.36, -0.74), 0.48),
                (2, (0.28, -0.14, -0.26), (0.52, -0.26, -0.66), 0.40),
            ],
        ),
        # Snapped weathered stub on outer left flank for real deadwood silhouette break-up
        (
            [t2b(-1.46, 3.08, -0.58), t2b(-1.82, 3.24, -0.32), t2b(-2.08, 3.12, -0.14)],
            0.068, 0.022, 16.9,
            None,
        ),
    ]
    for pts, rs, re, sd, forks in clusters:
        add_forked_twig_cluster(bm, uv, pts, rs, re, sd, forks)

    return finalize_object("rn_buttress_root_left", bm, wood_mat)


def build_galhada_branch_right(wood_mat: bpy.types.Material) -> bpy.types.Object:
    """Right fallen canopy hardwood limb crown (galhada) with crooked forks & rich multi-tier submerged twigs."""
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")

    # 1. Primary crooked fallen hardwood trunk sweeping diagonally into right leaf bed
    main_limb = [
        t2b(1.52, 5.75, -0.48),
        t2b(1.04, 4.52, -0.32),
        t2b(0.66, 3.36, -0.16),
        t2b(0.16, 2.24, -0.06),
        t2b(-0.36, 1.32, 0.08),
        t2b(-0.88, 0.48, 0.26),
        t2b(-1.34, -0.12, 0.48),
    ]
    add_gnarled_branch_to_bm(
        bm, uv, main_limb, 0.26, 0.044, radial_segs=16, subdiv=8,
        flute_amp=0.24, flute_freq=5, twist_rate=2.1, seed=21.0,
        gnarl_amp=0.065, flare_start=0.18, flare_end=0.16, oval_ratio=0.84,
    )

    # 2. Upper arching canopy branch extending gracefully toward mid-tank above the clearing
    upper_fork = [
        t2b(0.84, 3.88, -0.24),
        t2b(0.24, 3.74, -0.10),
        t2b(-0.46, 3.42, 0.06),
        t2b(-1.08, 2.94, 0.20),
        t2b(-1.62, 2.42, 0.28),
    ]
    add_gnarled_branch_to_bm(
        bm, uv, upper_fork, 0.13, 0.014, radial_segs=12, subdiv=7,
        flute_amp=0.18, flute_freq=4, seed=22.5, gnarl_amp=0.055, flare_start=0.34,
    )

    # 3. Steep right-margin gnarled root/limb anchoring the right frame with flaring base
    right_anchor = [
        t2b(1.18, 4.76, -0.36),
        t2b(1.42, 3.58, -0.44),
        t2b(1.50, 2.28, -0.26),
        t2b(1.42, 1.04, -0.04),
        t2b(1.24, -0.12, 0.26),
    ]
    add_gnarled_branch_to_bm(
        bm, uv, right_anchor, 0.16, 0.036, radial_segs=12, subdiv=7,
        flute_amp=0.20, flute_freq=5, seed=24.0, gnarl_amp=0.052, flare_start=0.30, flare_end=0.24,
    )

    # 4. Rich tangled galhada secondary & tertiary branch network (signature Rio Negro submerged branch thicket)
    sub_clusters = [
        (
            [t2b(0.46, 2.88, -0.12), t2b(0.84, 2.36, 0.26), t2b(1.04, 1.56, 0.50), t2b(0.96, 0.72, 0.66), t2b(0.80, -0.10, 0.80)],
            0.088, 0.013, 25.2,
            [
                (1, (-0.32, -0.22, -0.24), (-0.64, -0.36, -0.56), 0.48),
                (2, (0.28, -0.16, -0.22), (0.56, -0.28, -0.52), 0.42),
            ],
        ),
        (
            [t2b(0.06, 1.98, -0.04), t2b(0.50, 1.72, -0.48), t2b(0.88, 1.14, -0.86), t2b(1.22, 0.44, -1.12), t2b(1.48, -0.12, -1.30)],
            0.096, 0.016, 26.8,
            [
                (1, (-0.28, 0.34, -0.16), (-0.58, 0.62, -0.46), 0.46),
                (2, (0.26, 0.26, -0.24), (0.52, 0.46, -0.58), 0.40),
            ],
        ),
        (
            [t2b(-0.24, 1.48, 0.04), t2b(-0.72, 1.74, -0.26), t2b(-1.18, 1.56, -0.48), t2b(-1.58, 1.14, -0.60)],
            0.058, 0.009, 28.1,
            [
                (1, (-0.26, 0.18, 0.24), (-0.54, 0.34, 0.34), 0.46),
                (2, (-0.22, -0.16, -0.26), (-0.42, -0.30, -0.58), 0.42),
            ],
        ),
        (
            [t2b(-0.54, 0.96, 0.14), t2b(-0.18, 0.64, 0.50), t2b(0.20, 0.26, 0.74), t2b(0.56, -0.10, 0.92)],
            0.054, 0.010, 29.4,
            [
                (1, (0.28, -0.22, 0.08), (0.58, -0.38, -0.12), 0.44),
            ],
        ),
        (
            [t2b(0.12, 3.60, -0.08), t2b(-0.18, 3.04, -0.36), t2b(-0.48, 2.34, -0.54), t2b(-0.74, 1.58, -0.64)],
            0.052, 0.008, 30.7,
            [
                (1, (-0.32, 0.18, -0.22), (-0.62, 0.32, -0.56), 0.46),
                (2, (0.18, 0.22, -0.26), (0.36, 0.40, -0.60), 0.40),
            ],
        ),
        (
            [t2b(1.44, 2.52, -0.28), t2b(1.06, 2.18, -0.68), t2b(0.66, 1.52, -0.96), t2b(0.26, 0.76, -1.14)],
            0.062, 0.011, 32.0,
            [
                (1, (-0.28, 0.24, -0.18), (-0.56, 0.46, -0.46), 0.44),
            ],
        ),
        (
            [t2b(-0.74, 3.16, 0.12), t2b(-0.98, 2.52, 0.36), t2b(-1.24, 1.84, 0.48)],
            0.040, 0.007, 33.3,
            [
                (1, (-0.24, -0.14, -0.18), (-0.48, -0.26, -0.44), 0.48),
            ],
        ),
        # Fine upper overhanging canopy twigs framing the top-right cardinal tetra lane
        (
            [t2b(1.12, 4.46, -0.32), t2b(0.56, 4.56, -0.66), t2b(-0.08, 4.24, -0.84), t2b(-0.62, 3.74, -0.92)],
            0.068, 0.009, 34.8,
            [
                (1, (-0.30, 0.18, -0.24), (-0.62, 0.32, -0.62), 0.45),
                (2, (-0.22, -0.16, -0.26), (-0.44, -0.28, -0.62), 0.40),
            ],
        ),
        # Weathered snapped deadwood stub off main diagonal bough
        (
            [t2b(0.66, 3.36, -0.16), t2b(0.96, 3.58, 0.14), t2b(1.14, 3.52, 0.28)],
            0.056, 0.018, 36.2,
            None,
        ),
    ]
    for pts, rs, re, sd, forks in sub_clusters:
        add_forked_twig_cluster(bm, uv, pts, rs, re, sd, forks)

    return finalize_object("rn_galhada_branch_right", bm, wood_mat)


def build_surface_root_curtain(wood_mat: bpy.types.Material) -> bpy.types.Object:
    """Clustered multi-depth overhanging bank roots splitting into delicate wavy fibrous rootlets."""
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")

    rng = np.random.default_rng(22803)
    # 5 natural overhanging riverbank root clumps (3 left, 2 right — leaving central sunlit canopy window wide open!)
    clumps = [
        (-2.65, -0.85, 5, 1.55),  # Far left deep clump
        (-1.85, -0.15, 6, 2.05),  # Mid-left foreground clump
        (-1.08, -1.35, 4, 1.45),  # Inner-left deep clump
        (1.15, -1.25, 4, 1.55),   # Inner-right deep clump
        (2.15, -0.25, 6, 2.00),   # Mid-right foreground clump
    ]

    idx = 0
    for cx, cz, root_count, max_len in clumps:
        # Knotted overhanging parent bank root emerging seamlessly down through the waterline ceiling
        collar_pts = [
            t2b(cx - 0.14, 0.38, cz - 0.12),
            t2b(cx - 0.02, 0.14, cz - 0.02),
            t2b(cx + 0.10, -0.10, cz + 0.04),
        ]
        add_gnarled_branch_to_bm(
            bm, uv, collar_pts, 0.042, 0.015, radial_segs=7, subdiv=4,
            flute_amp=0.14, flute_freq=4, seed=40.0 + idx, gnarl_amp=0.018,
        )

        for k in range(root_count):
            idx += 1
            spread_x = float(rng.uniform(-0.34, 0.34))
            spread_z = float(rng.uniform(-0.38, 0.36))
            rx = cx + spread_x
            rz = cz + spread_z
            length = float(rng.uniform(max_len * 0.52, max_len))
            r_top = float(rng.uniform(0.013, 0.025))
            r_bot = 0.0026

            pts = []
            for s in range(6):
                f = s / 5.0
                # Gentle downstream laminar drift (+X) + organic sinuous rootlet wave
                drift_x = 0.18 * (f ** 1.35) + 0.075 * math.sin(f * 5.8 + idx * 1.4)
                drift_z = 0.065 * math.cos(f * 4.6 + idx * 2.1)
                pts.append(t2b(rx + drift_x, 0.28 - f * (length + 0.22), rz + drift_z))
            add_gnarled_branch_to_bm(
                bm, uv, pts, r_top, r_bot, radial_segs=6, subdiv=4,
                flute_amp=0.07, flute_freq=3, seed=50.0 + idx, gnarl_amp=0.018, flare_start=0.25,
            )

            # 2 fine cascading lateral rootlet fibrils forking at staggered heights
            for fi, anchor_s in enumerate((2, 3)):
                if (k + fi) % 2 != 0:
                    continue
                ax, ay, az = pts[anchor_s]
                sub_len = float(rng.uniform(0.28, 0.68))
                dx = float(rng.uniform(0.05, 0.22)) * (1.0 if fi == 0 else -0.65)
                dy = float(rng.uniform(-0.14, 0.14))
                sub_pts = [
                    (ax, ay, az),
                    (ax + dx * 0.55, ay + dy * 0.5, az - sub_len * 0.48),
                    (ax + dx + 0.08, ay + dy, az - sub_len),
                ]
                add_gnarled_branch_to_bm(
                    bm, uv, sub_pts, r_top * 0.45, 0.0024, radial_segs=5, subdiv=3,
                    flute_amp=0.04, flute_freq=3, seed=90.0 + idx * 2 + fi, gnarl_amp=0.014,
                )

    return finalize_object("rn_surface_root_curtain", bm, wood_mat)


def build_background_forest(wood_mat: bpy.types.Material) -> bpy.types.Object:
    """Distant submerged flooded-forest (igapo) trunks & arching rear root silhouettes (`AQ-228`).

    Positioned deep along the rear blackwater plane (`z = -4.25..-4.75`) so WebGPU CDOM Beer-Lambert
    tannin absorption naturally softens them into atmospheric endless flooded-forest depth, dissolving
    the flat horizon seam while keeping the central glowing cognac-amber clearing luminous.
    """
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")

    # 5 distant submerged tree trunks rising cleanly past the waterline ceiling (y=6.5)
    trunks = [
        # Far-left tall flooded trunk
        (
            [t2b(-4.72, 6.55, -0.35), t2b(-4.50, 4.25, -0.25), t2b(-4.26, 2.05, -0.10), t2b(-4.56, -0.20, 0.16)],
            0.30, 0.14, 201.0,
        ),
        # Mid-left receding buttress trunk (softly framing behind the central sunbeam)
        (
            [t2b(-2.12, 6.60, -0.55), t2b(-2.32, 4.30, -0.45), t2b(-2.54, 2.05, -0.30), t2b(-2.86, -0.20, -0.05)],
            0.22, 0.10, 202.0,
        ),
        # Deep distant central-left leaning drowned sapling (thin silhouette adding immense scale depth)
        (
            [t2b(-0.92, 6.45, -0.82), t2b(-1.12, 4.10, -0.76), t2b(-1.38, 1.80, -0.65), t2b(-1.62, -0.20, -0.48)],
            0.105, 0.052, 203.0,
        ),
        # Mid-right receding flooded trunk
        (
            [t2b(2.22, 6.60, -0.50), t2b(2.08, 4.25, -0.42), t2b(2.26, 1.95, -0.28), t2b(2.60, -0.20, -0.04)],
            0.24, 0.11, 204.0,
        ),
        # Far-right massive flooded timber column
        (
            [t2b(4.80, 6.55, -0.30), t2b(4.54, 4.20, -0.22), t2b(4.36, 1.95, -0.12), t2b(4.66, -0.20, 0.15)],
            0.32, 0.15, 205.0,
        ),
    ]

    for pts, rs, re, sd in trunks:
        add_gnarled_branch_to_bm(
            bm, uv, pts, rs, re, radial_segs=10, subdiv=6,
            flute_amp=0.24, flute_freq=5, twist_rate=1.4, seed=sd,
            gnarl_amp=0.075, flare_start=0.10, flare_end=0.42, oval_ratio=0.84,
        )

    # Distant arching background roots & diagonal fallen boughs breaking up the flat horizontal sand/wall seam
    rear_roots = [
        ([t2b(-4.30, 1.95, -0.10), t2b(-3.55, 1.02, 0.02), t2b(-2.85, -0.18, 0.18)], 0.11, 0.032, 211.0),
        ([t2b(-2.45, 2.35, -0.34), t2b(-1.72, 1.22, -0.22), t2b(-1.08, -0.18, -0.06)], 0.10, 0.028, 212.0),
        ([t2b(2.20, 2.25, -0.30), t2b(1.48, 1.16, -0.18), t2b(0.84, -0.18, -0.02)], 0.10, 0.028, 213.0),
        ([t2b(4.40, 2.05, -0.14), t2b(3.65, 0.98, 0.00), t2b(3.00, -0.18, 0.16)], 0.12, 0.034, 214.0),
        # Organic diagonal fallen submerged boughs sweeping down into the deep rear leaf bed
        ([t2b(-4.85, 1.65, -0.18), t2b(-3.65, 0.96, -0.22), t2b(-2.35, 0.34, -0.30), t2b(-1.35, -0.16, -0.36)], 0.12, 0.034, 215.0),
        ([t2b(4.90, 1.55, -0.16), t2b(3.70, 0.90, -0.22), t2b(2.40, 0.32, -0.28), t2b(1.42, -0.16, -0.34)], 0.11, 0.032, 216.0),
        # High canopy background branches fading into upper amber mist
        ([t2b(-2.22, 4.45, -0.48), t2b(-1.25, 4.06, -0.58), t2b(-0.32, 3.68, -0.66)], 0.065, 0.012, 217.0),
        ([t2b(2.14, 4.35, -0.44), t2b(1.22, 3.96, -0.54), t2b(0.34, 3.56, -0.62)], 0.065, 0.012, 218.0),
    ]
    for pts, rs, re, sd in rear_roots:
        add_gnarled_branch_to_bm(
            bm, uv, pts, rs, re, radial_segs=8, subdiv=5,
            flute_amp=0.14, flute_freq=4, seed=sd, gnarl_amp=0.048, flare_start=0.26,
        )

    return finalize_object("rn_background_forest", bm, wood_mat)


def build_single_curled_leaf(
    name: str,
    mat: bpy.types.Material,
    quad_x: int,
    quad_y: int,
    length: float,
    width: float,
    cup_curl: float,
    arch_height: float,
    twist_rad: float,
    tip_curl: float,
    shape: str = "catappa",
    wave_amp: float = 0.008,
    seed: float = 1.0,
) -> bpy.types.Object:
    """Create a realistic 3D curled rainforest leaf with organic wavy margin & petiole resting flush on sand."""
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    n_len, n_wid = 14, 8

    u_base = 0.5 * quad_x + 0.02
    v_base = 0.5 * quad_y + 0.02
    uv_span = 0.46

    grid: list[list[bmesh.types.BMVert]] = []
    for i in range(n_len + 1):
        t = i / float(n_len)
        if t < 0.09:
            # Distinct tapered petiole stem
            half_w = width * (0.028 + 0.03 * (t / 0.09))
        else:
            s = (t - 0.09) / 0.91
            if shape == "catappa":
                # Broad obovate Terminalia catappa silhouette (widest around 62% toward tip)
                profile = (math.sin(math.pi * (s ** 0.68)) ** 0.78) * (1.0 + 0.22 * math.sin(s * math.pi))
            elif shape == "lanceolate":
                # Slender willow-like igapo riverbank leaf tapering gracefully to a sharp drip tip
                profile = math.sin(math.pi * (s ** 0.88)) ** 1.08
            else:
                # Classic asymmetric oval rainforest leaf with natural gentle margin scallops
                profile = (math.sin(math.pi * (s ** 0.78)) ** 0.85) * (1.0 + 0.14 * math.sin(s * math.pi))
            scallop = 1.0 + 0.055 * math.sin(s * 16.0 + seed * 2.1) * math.sin(s * math.pi)
            half_w = width * 0.5 * profile * scallop

        z_arch = arch_height * math.sin(math.pi * t) + tip_curl * (t ** 3.0)
        twist = twist_rad * (t - 0.5)
        ct, st = math.cos(twist), math.sin(twist)
        # Gentle organic S-bend along the leaf midrib so leaves look wind-curled, not stamp-symmetrical
        mid_bend = width * 0.065 * math.sin(t * math.pi * 1.6 + seed)
        y_along = (t - 0.5) * length

        row: list[bmesh.types.BMVert] = []
        for j in range(n_wid + 1):
            w_f = (j / float(n_wid)) * 2.0 - 1.0
            lx = w_f * half_w + mid_bend
            # Crisp subtle central V-fold along midrib + rolled margin undulation
            mid_crease = 0.005 * abs(w_f) * math.sin(math.pi * t)
            margin_wave = wave_amp * (w_f * w_f) * math.sin(t * 11.0 + w_f * 2.4 + seed)
            lz = z_arch + cup_curl * (w_f * w_f) + mid_crease + margin_wave
            rx = lx * ct - lz * st
            rz = lx * st + lz * ct
            row.append(bm.verts.new((rx, y_along, rz)))
        grid.append(row)

    min_z = min(v.co.z for row in grid for v in row)
    for row in grid:
        for v in row:
            v.co.z = v.co.z - min_z + 0.0005

    for i in range(n_len):
        for j in range(n_wid):
            v00, v01 = grid[i][j], grid[i][j + 1]
            v10, v11 = grid[i + 1][j], grid[i + 1][j + 1]
            try:
                f = bm.faces.new((v00, v01, v11, v10))
                f.smooth = True
                coords = [
                    (u_base + (j / n_wid) * uv_span, v_base + (i / n_len) * uv_span),
                    (u_base + ((j + 1) / n_wid) * uv_span, v_base + (i / n_len) * uv_span),
                    (u_base + ((j + 1) / n_wid) * uv_span, v_base + ((i + 1) / n_len) * uv_span),
                    (u_base + (j / n_wid) * uv_span, v_base + ((i + 1) / n_len) * uv_span),
                ]
                for loop, uv_co in zip(f.loops, coords):
                    loop[uv].uv = uv_co
            except ValueError:
                pass

    return finalize_object(name, bm, mat)


def add_sculpted_seed_pod_cup(
    bm: bmesh.types.BMesh,
    uv_layer,
    center: tuple[float, float, float],
    scale: float = 1.0,
    tilt_euler: tuple[float, float, float] = (0.42, 0.25, 0.6),
):
    """Add a sculpted hollow fluted Amazonian woody seed-pod bell cup (Cariniana / monkey-pot style)."""
    # Profile rings from closed rounded woody base to flared thick open rim, then dipping inside hollow bowl
    profile = [
        (0.002, 0.000),
        (0.022, 0.006),
        (0.040, 0.024),
        (0.048, 0.048),
        (0.044, 0.068),
        (0.052, 0.084),  # Flared outer lip
        (0.042, 0.086),  # Rim top
        (0.033, 0.058),  # Inner cup wall
        (0.016, 0.028),  # Inner cup floor
        (0.002, 0.020),
    ]
    n_seg = 12
    xform = Matrix.Translation(center) @ Euler(tilt_euler, "XYZ").to_matrix().to_4x4()

    rings: list[list[bmesh.types.BMVert]] = []
    for r_idx, (rad, h) in enumerate(profile):
        ring: list[bmesh.types.BMVert] = []
        for k in range(n_seg):
            ang = (k / float(n_seg)) * math.tau
            # 6 subtle woody longitudinal ribs along outer pod shell
            flute = 1.0 + (0.11 * math.sin(ang * 6.0) if 1 <= r_idx <= 5 else 0.0)
            p = Vector((math.cos(ang) * rad * flute * scale, math.sin(ang) * rad * flute * scale, h * scale))
            ring.append(bm.verts.new(xform @ p))
        rings.append(ring)

    for ri in range(len(rings) - 1):
        r0, r1 = rings[ri], rings[ri + 1]
        v0, v1 = ri / float(len(rings) - 1), (ri + 1) / float(len(rings) - 1)
        for k in range(n_seg):
            kn = (k + 1) % n_seg
            try:
                f = bm.faces.new((r0[k], r0[kn], r1[kn], r1[k]))
                f.smooth = True
                u0, u1 = k / float(n_seg), (k + 1) / float(n_seg)
                for loop, uv_co in zip(f.loops, ((u0, v0), (u1, v0), (u1, v1), (u0, v1))):
                    loop[uv_layer].uv = uv_co
            except ValueError:
                pass


def build_river_pebble_cluster(pebble_mat: bpy.types.Material) -> bpy.types.Object:
    """Cluster of 3 smooth waterworn dark Rio Negro gneiss/quartz pebbles seated flush in silica sand."""
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")

    pebbles = [
        ((-0.045, -0.020, 0.014), (0.068, 0.052, 0.024), 0.25),
        ((0.058, 0.032, 0.010), (0.048, 0.038, 0.018), -0.75),
        ((-0.010, 0.066, 0.008), (0.034, 0.028, 0.015), 1.15),
    ]
    for pos, radii, yaw in pebbles:
        res = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1.0)
        rot = Matrix.Rotation(yaw, 4, "Z")
        for v in res["verts"]:
            p = v.co.copy()
            # Natural smooth waterworn asymmetry (slightly flatter bottom, gentle irregular oval contour)
            bump = 1.0 + 0.09 * math.sin(p.x * 3.1 + pos[0] * 12.0) * math.cos(p.y * 2.8 - pos[1] * 9.0)
            p.x *= radii[0] * bump
            p.y *= radii[1] * bump
            p.z *= radii[2] * (0.68 if p.z < 0 else 1.08)
            p = rot @ p
            v.co = Vector((p.x + pos[0], p.y + pos[1], p.z + pos[2]))

    for f in bm.faces:
        f.smooth = True
        for loop in f.loops:
            co = loop.vert.co
            loop[uv].uv = (co.x * 4.5 + 0.5, co.y * 4.5 + 0.5)

    return finalize_object("river_pebble_cluster", bm, pebble_mat)


def build_leaf_litter_kit(
    leaf_mat: bpy.types.Material,
    wood_mat: bpy.types.Material,
    pebble_mat: bpy.types.Material,
) -> list[bpy.types.Object]:
    """6 authentic Rio Negro hojarasca botanical floor assets (4 leaf types, seed-pod/twig cluster, river pebbles)."""
    objs = [
        build_single_curled_leaf(
            "leaf_catappa_amber", leaf_mat, 0, 0,
            length=0.33, width=0.22, cup_curl=0.028, arch_height=0.016, twist_rad=0.18, tip_curl=0.022,
            shape="catappa", wave_amp=0.009, seed=1.4,
        ),
        build_single_curled_leaf(
            "leaf_mahogany_curl", leaf_mat, 1, 0,
            length=0.35, width=0.20, cup_curl=0.044, arch_height=0.024, twist_rad=-0.30, tip_curl=0.036,
            shape="oval", wave_amp=0.012, seed=3.7,
        ),
        build_single_curled_leaf(
            "leaf_lanceolate_tan", leaf_mat, 0, 1,
            length=0.35, width=0.092, cup_curl=0.016, arch_height=0.014, twist_rad=0.42, tip_curl=0.018,
            shape="lanceolate", wave_amp=0.005, seed=6.2,
        ),
        build_single_curled_leaf(
            "leaf_peat_aged", leaf_mat, 1, 1,
            length=0.26, width=0.15, cup_curl=0.020, arch_height=0.010, twist_rad=-0.22, tip_curl=0.016,
            shape="oval", wave_amp=0.010, seed=8.9,
        ),
    ]

    # 5. Sculpted sunken rainforest forked twig + hollow fluted Cariniana seed-pod cup + ribbed seed cone
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    add_gnarled_branch_to_bm(
        bm, uv,
        [(-0.26, -0.05, 0.010), (-0.08, 0.02, 0.018), (0.10, -0.02, 0.014), (0.27, 0.06, 0.008)],
        0.013, 0.004, radial_segs=7, subdiv=4, flute_amp=0.12, seed=91.0, gnarl_amp=0.012,
    )
    add_gnarled_branch_to_bm(
        bm, uv,
        [(-0.05, 0.02, 0.017), (0.04, 0.12, 0.021), (0.16, 0.20, 0.010)],
        0.008, 0.003, radial_segs=6, subdiv=3, flute_amp=0.08, seed=92.0, gnarl_amp=0.009,
    )
    add_gnarled_branch_to_bm(
        bm, uv,
        [(0.06, -0.01, 0.014), (0.11, -0.10, 0.014), (0.17, -0.15, 0.008)],
        0.007, 0.0025, radial_segs=5, subdiv=3, flute_amp=0.06, seed=93.0, gnarl_amp=0.008,
    )
    add_sculpted_seed_pod_cup(bm, uv, center=(0.05, -0.07, 0.016), scale=1.05, tilt_euler=(1.12, 0.25, 0.55))
    add_sculpted_seed_pod_cup(bm, uv, center=(-0.12, 0.07, 0.012), scale=0.68, tilt_euler=(1.28, -0.35, -0.95))
    objs.append(finalize_object("botanical_pod_cluster", bm, wood_mat))

    # 6. Smooth waterworn dark Rio Negro gneiss/quartz pebbles
    objs.append(build_river_pebble_cluster(pebble_mat))
    return objs


def add_frogbit_leaf_pad(
    bm: bmesh.types.BMesh,
    uv_layer,
    center: tuple[float, float, float],
    radius_x: float,
    radius_y: float,
    yaw: float,
    tilt: float = 0.08,
):
    """Add a smooth rounded cordate/kidney-shaped spongy floating Limnobium laevigatum pad with gentle underside bulge."""
    n_ang = 24
    n_rad = 3
    rot = Matrix.Rotation(yaw, 4, "Z") @ Matrix.Rotation(tilt, 4, "X")
    # Center vertex slightly thickened downward like spongy frogbit aerenchyma float
    c_local = Vector((0.0, 0.0, -0.008))
    c_vert = bm.verts.new(Vector(center) + (rot @ c_local))

    rings: list[list[bmesh.types.BMVert]] = []
    for ri in range(1, n_rad + 1):
        rf = ri / float(n_rad)
        ring: list[bmesh.types.BMVert] = []
        for ai in range(n_ang):
            theta = (ai / float(n_ang)) * math.tau
            # Subtle heart/cordate basal notch at theta ~ -pi/2 (sin = -1)
            notch = 1.0 - 0.24 * (max(0.0, -math.sin(theta)) ** 2.6)
            lx = math.cos(theta) * radius_x * rf * notch
            ly = (math.sin(theta) * 0.92 + 0.12) * radius_y * rf * notch
            # Spongy center dips slightly below water, outer lip curls slightly up above waterline
            lz = -0.008 * ((1.0 - rf) ** 1.4) + 0.007 * (rf ** 2.2) + 0.002 * math.sin(theta * 3.0) * rf
            p = Vector(center) + (rot @ Vector((lx, ly, lz)))
            ring.append(bm.verts.new(p))
        rings.append(ring)

    def pad_uv(rf: float, theta: float) -> tuple[float, float]:
        return (0.5 + 0.44 * rf * math.cos(theta), 0.50 + 0.44 * rf * math.sin(theta))

    # Inner fan triangles
    r0 = rings[0]
    for ai in range(n_ang):
        an = (ai + 1) % n_ang
        try:
            f = bm.faces.new((c_vert, r0[ai], r0[an]))
            f.smooth = True
            t0 = (ai / float(n_ang)) * math.tau
            t1 = (an / float(n_ang)) * math.tau
            for loop, uvc in zip(f.loops, ((0.5, 0.48), pad_uv(1.0 / n_rad, t0), pad_uv(1.0 / n_rad, t1))):
                loop[uv_layer].uv = uvc
        except ValueError:
            pass

    # Outer concentric quads
    for ri in range(n_rad - 1):
        ra, rb = rings[ri], rings[ri + 1]
        fa, fb = (ri + 1) / float(n_rad), (ri + 2) / float(n_rad)
        for ai in range(n_ang):
            an = (ai + 1) % n_ang
            try:
                f = bm.faces.new((ra[ai], rb[ai], rb[an], ra[an]))
                f.smooth = True
                t0 = (ai / float(n_ang)) * math.tau
                t1 = (an / float(n_ang)) * math.tau
                for loop, uvc in zip(f.loops, (pad_uv(fa, t0), pad_uv(fb, t0), pad_uv(fb, t1), pad_uv(fa, t1))):
                    loop[uv_layer].uv = uvc
            except ValueError:
                pass


def build_floating_frogbit_cluster(
    pad_mat: bpy.types.Material,
    root_mat: bpy.types.Material,
) -> list[bpy.types.Object]:
    """Original $0 floating Amazon frogbit (Limnobium laevigatum) raft + silky feathery trailing roots (`AQ-231`).

    Origin sits cleanly at the waterline (Three.js y=0, Blender z=0). Returns two named meshes:
      - `frogbit_rosette_pads`: 4 connected floating rosettes (17 sculpted cordate pads + stolons)
      - `frogbit_trailing_roots`: 20 silky undulating pale-ivory water roots with 70+ fine feathery barbules
    """
    bm_pads = bmesh.new()
    uv_pads = bm_pads.loops.layers.uv.new("UVMap")
    bm_roots = bmesh.new()
    uv_roots = bm_roots.loops.layers.uv.new("UVMap")
    rng = np.random.default_rng(23107)

    # 5 organic connected rosettes forming a lush sunlit surface canopy cluster (~1.15m across, AQ-237)
    rosettes = [
        (0.00, 0.00, 1.16, 7, 1.18),    # Mature central rosette
        (-0.36, 0.14, 0.94, 6, 0.92),   # Daughter stolon rosette left-back
        (0.35, -0.10, 0.98, 6, 0.96),   # Daughter stolon rosette right-front
        (0.08, 0.32, 0.82, 5, 0.78),    # Young trailing rosette back
        (-0.18, -0.26, 0.78, 5, 0.82),  # Foreground sunlit daughter rosette
    ]

    # Curved floating stolon runners connecting daughter rosettes to the mother crown
    for rx, ry, _, _, _ in rosettes[1:]:
        mx, my = rx * 0.5, ry * 0.5
        stolon_pts = [
            (0.0, 0.0, -0.010),
            (mx, my, -0.018),
            (rx, ry, -0.010),
        ]
        add_gnarled_branch_to_bm(
            bm_roots, uv_roots, stolon_pts, 0.005, 0.004,
            radial_segs=5, subdiv=3, flute_amp=0.02, seed=230.0 + rx * 10.0, gnarl_amp=0.006,
        )

    root_idx = 0
    for r_i, (rx, ry, scale, pad_count, max_root_len) in enumerate(rosettes):
        # 1. Radiating floating frogbit pads around each rosette crown
        base_angle = float(rng.uniform(0.0, math.tau))
        for p_i in range(pad_count):
            ang = base_angle + (p_i / float(pad_count)) * math.tau + float(rng.uniform(-0.22, 0.22))
            pad_r = (0.084 + float(rng.uniform(0.0, 0.050))) * scale
            dist = pad_r * (0.92 + float(rng.uniform(0.0, 0.30)))
            px = rx + math.cos(ang) * dist
            py = ry + math.sin(ang) * dist
            pz = float(rng.uniform(-0.004, 0.010))
            # Short curved petiole stem from crown to floating pad
            add_gnarled_branch_to_bm(
                bm_roots, uv_roots,
                [(rx, ry, -0.012), ((rx + px) * 0.5, (ry + py) * 0.5, -0.016), (px, py, pz - 0.004)],
                0.0040, 0.0026, radial_segs=4, subdiv=2, flute_amp=0.0, seed=300.0 + r_i * 10 + p_i, gnarl_amp=0.002,
            )
            add_frogbit_leaf_pad(
                bm_pads, uv_pads,
                center=(px, py, pz),
                radius_x=pad_r * float(rng.uniform(0.92, 1.12)),
                radius_y=pad_r * float(rng.uniform(0.86, 1.06)),
                yaw=ang - math.pi * 0.5,
                tilt=float(rng.uniform(-0.14, 0.16)),
            )

        # 2. Silky undulating pale-ivory water roots trailing down from beneath the crown
        n_roots = 7 if r_i == 0 else 5 if r_i < 3 else 4
        for k in range(n_roots):
            root_idx += 1
            spread_a = (k / float(n_roots)) * math.tau + float(rng.uniform(-0.3, 0.3))
            spread_d = float(rng.uniform(0.008, 0.048)) * scale
            sx = rx + math.cos(spread_a) * spread_d
            sy = ry + math.sin(spread_a) * spread_d
            length = float(rng.uniform(max_root_len * 0.52, max_root_len * 1.12))
            r_top = float(rng.uniform(0.0034, 0.0052))
            r_bot = 0.0011

            pts = []
            for s_i in range(7):
                f = s_i / 6.0
                # Gentle laminar Amazon current sweep (+X) + silky sinuous water-root undulation
                drift_x = 0.16 * (f ** 1.35) + 0.044 * math.sin(f * 6.8 + root_idx * 1.7)
                drift_y = 0.036 * math.cos(f * 5.4 + root_idx * 2.3)
                pts.append((sx + drift_x, sy + drift_y, -0.010 - f * length))
            add_gnarled_branch_to_bm(
                bm_roots, uv_roots, pts, r_top, r_bot,
                radial_segs=5, subdiv=3, flute_amp=0.02, seed=400.0 + root_idx, gnarl_amp=0.005,
            )

            # Delicate downward-draping feathery lateral root-hair barbules (silky bottle-brush plume)
            for b_i in range(1, 6):
                bx, by, bz = pts[b_i]
                for side in (-1.0, 1.0):
                    if (root_idx + b_i + int(side > 0)) % 2 != 0:
                        continue
                    hlen = float(rng.uniform(0.024, 0.058))
                    hang = spread_a + side * float(rng.uniform(0.5, 1.4))
                    hx = math.cos(hang) * hlen + 0.022
                    hy = math.sin(hang) * hlen
                    hz = -float(rng.uniform(0.042, 0.095))
                    add_gnarled_branch_to_bm(
                        bm_roots, uv_roots,
                        [(bx, by, bz), (bx + hx * 0.50, by + hy * 0.50, bz + hz * 0.48), (bx + hx, by + hy, bz + hz)],
                        r_top * 0.38, 0.0009,
                        radial_segs=4, subdiv=2, flute_amp=0.0, seed=500.0 + root_idx * 10 + b_i, gnarl_amp=0.002,
                    )

    return [
        finalize_object("frogbit_rosette_pads", bm_pads, pad_mat),
        finalize_object("frogbit_trailing_roots", bm_roots, root_mat),
    ]


def build_igapo_branches(wood_mat: bpy.types.Material) -> list[bpy.types.Object]:
    """Intersecting slender flooded-forest saplings, fine twig veils & modular fallen sand-bed branch (`AQ-237`).

    Inspired directly by natural Rio Negro discus biotopes:
      - `rn_igapo_vertical_branches`: rhythmic mid-ground vertical and diagonally-crossing weathered branches
        extending cleanly through the waterline (`y = 6.1`) into the quartz sand (`y = -0.18`), with delicate
        forked twigs on the left and right framing open central swimming lanes for Discus shoals.
      - `rn_fallen_sand_branch`: gnarled slender forked branch resting horizontally flush on the sand bed
        for instanced/placed foreground floor grounding.
    """
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")

    # 1. Rhythmic vertical & diagonally crossing flooded-forest saplings/branches across the full tank span
    standing_specs = [
        # Far-left slender sapling pole + forked upper twig framing left dried-leaf drape
        (
            [t2b(-3.88, 6.10, 0.05), t2b(-3.95, 4.35, 0.14), t2b(-4.04, 2.35, 0.22), t2b(-4.18, -0.18, 0.28)],
            0.064, 0.044, 301.0,
            [
                (1, (0.34, -0.18, 0.24), (0.72, -0.32, 0.18), 0.44),
                (2, (0.28, 0.14, 0.34), (0.58, 0.24, 0.62), 0.38),
            ],
        ),
        # Left broken vertical drowned snag stub (adds organic height variation like the reference)
        (
            [t2b(-3.26, 3.25, 0.32), t2b(-3.28, 2.02, 0.38), t2b(-3.36, 0.94, 0.42), t2b(-3.44, -0.18, 0.44)],
            0.046, 0.058, 302.0,
            None,
        ),
        # Mid-left sweeping diagonal branch entering from upper center-left and piercing the sand left-of-center
        (
            [t2b(-0.42, 6.10, -0.22), t2b(-0.96, 4.48, -0.12), t2b(-1.54, 2.74, 0.02), t2b(-2.06, 1.18, 0.14), t2b(-2.44, -0.18, 0.28)],
            0.076, 0.046, 303.0,
            [
                (1, (-0.32, -0.14, -0.26), (-0.72, -0.24, -0.58), 0.44),
                (2, (0.26, -0.18, 0.18), (0.54, -0.32, 0.12), 0.36),
            ],
        ),
        # Center-left twin leaning dark saplings forming an open V-window for Discus
        (
            [t2b(0.24, 6.10, -0.06), t2b(-0.08, 4.30, 0.00), t2b(-0.44, 2.38, 0.10), t2b(-0.76, 0.98, 0.18), t2b(-1.02, -0.18, 0.26)],
            0.074, 0.052, 304.0,
            [
                (1, (-0.30, 0.12, -0.18), (-0.64, 0.22, -0.44), 0.42),
            ],
        ),
        (
            [t2b(0.56, 6.10, 0.12), t2b(0.32, 4.25, 0.18), t2b(0.06, 2.34, 0.26), t2b(-0.18, 0.95, 0.34), t2b(-0.36, -0.18, 0.40)],
            0.068, 0.050, 305.0,
            None,
        ),
        # Iconic center-right gently curved sturdy weathered trunk anchored prominently in the quartz sand
        (
            [t2b(1.18, 6.12, 0.16), t2b(0.96, 4.36, 0.24), t2b(0.68, 2.52, 0.34), t2b(0.42, 1.04, 0.44), t2b(0.22, -0.18, 0.52)],
            0.132, 0.098, 306.0,
            [
                (1, (0.36, 0.14, 0.18), (0.76, 0.28, 0.08), 0.36),
            ],
        ),
        # Crossing sunlit diagonal right-side limb leaning down-left behind the main trunk
        (
            [t2b(2.68, 6.10, -0.14), t2b(2.14, 4.46, -0.04), t2b(1.56, 2.86, 0.10), t2b(1.06, 1.32, 0.24), t2b(0.62, -0.18, 0.38)],
            0.102, 0.054, 307.0,
            [
                (2, (0.28, -0.14, 0.34), (0.56, -0.24, 0.72), 0.42),
                (3, (-0.28, -0.12, 0.16), (-0.54, -0.22, 0.24), 0.38),
            ],
        ),
        # Right-side steep upright dark trunk anchoring the right third
        (
            [t2b(3.16, 6.12, 0.10), t2b(3.06, 4.24, 0.16), t2b(2.98, 2.26, 0.22), t2b(2.94, 0.90, 0.28), t2b(2.96, -0.18, 0.32)],
            0.114, 0.082, 308.0,
            None,
        ),
        # Outer-right leaning branch with sweeping delicate twig veil cradling hanging dried leaves
        (
            [t2b(4.12, 6.10, -0.08), t2b(3.92, 4.34, 0.02), t2b(3.68, 2.46, 0.14), t2b(3.46, 0.98, 0.26), t2b(3.28, -0.18, 0.36)],
            0.072, 0.046, 309.0,
            [
                (1, (-0.42, -0.16, -0.34), (-0.98, -0.28, -0.78), 0.36),
                (2, (-0.36, -0.18, -0.22), (-0.86, -0.30, -0.44), 0.32),
                (2, (0.24, -0.12, 0.26), (0.48, -0.18, 0.62), 0.30),
            ],
        ),
    ]

    for pts, rs, re, sd, forks in standing_specs:
        add_gnarled_branch_to_bm(
            bm, uv, pts, rs, re,
            radial_segs=10, subdiv=6, flute_amp=0.18, flute_freq=4, twist_rate=1.8,
            seed=sd, gnarl_amp=0.044, flare_start=0.10, flare_end=0.22, oval_ratio=0.88,
            broken_tip=(sd == 302.0),
        )
        if forks:
            for fi, (anchor_idx, mid_d, end_d, frac_r) in enumerate(forks):
                ax, ay, az = pts[min(anchor_idx, len(pts) - 1)]
                sub_pts = [
                    (ax, ay, az),
                    (ax + mid_d[0], ay + mid_d[1], az + mid_d[2]),
                    (ax + end_d[0], ay + end_d[1], az + end_d[2]),
                ]
                add_gnarled_branch_to_bm(
                    bm, uv, sub_pts, rs * frac_r, max(0.005, re * 0.22),
                    radial_segs=6, subdiv=4, flute_amp=0.09, flute_freq=3, twist_rate=2.8,
                    seed=sd + 13.7 * (fi + 1), gnarl_amp=0.026, flare_start=0.24, oval_ratio=0.90,
                )

    # Fine sweeping curved canopy twig arcs on upper-left and upper-right (signature dried-leaf snag frame)
    twig_arcs = [
        ([t2b(-3.92, 5.10, 0.10), t2b(-3.24, 4.46, 0.28), t2b(-2.52, 3.68, 0.42), t2b(-2.02, 2.74, 0.48)], 0.022, 0.005, 321.0),
        ([t2b(-3.96, 4.18, 0.16), t2b(-3.58, 3.44, 0.34), t2b(-3.26, 2.48, 0.46)], 0.018, 0.004, 322.0),
        ([t2b(4.06, 5.20, -0.02), t2b(3.48, 4.24, 0.24), t2b(2.96, 3.12, 0.42), t2b(2.64, 2.02, 0.48)], 0.020, 0.004, 323.0),
        ([t2b(3.96, 4.65, 0.04), t2b(3.84, 3.55, 0.30), t2b(3.44, 2.48, 0.46), t2b(2.92, 1.78, 0.50)], 0.016, 0.004, 324.0),
    ]
    for pts, rs, re, sd in twig_arcs:
        add_gnarled_branch_to_bm(
            bm, uv, pts, rs, re,
            radial_segs=6, subdiv=5, flute_amp=0.06, flute_freq=3, twist_rate=3.0,
            seed=sd, gnarl_amp=0.024, flare_start=0.22, oval_ratio=0.92,
        )

    vertical_obj = finalize_object("rn_igapo_vertical_branches", bm, wood_mat)

    # 2. Modular fallen horizontal gnarled branch for foreground pale quartz sand bed grounding
    bm_fall = bmesh.new()
    uv_fall = bm_fall.loops.layers.uv.new("UVMap")
    fallen_main = [
        t2b(-0.92, 0.032, -0.08),
        t2b(-0.46, 0.048, 0.04),
        t2b(0.04, 0.034, -0.03),
        t2b(0.52, 0.056, 0.06),
        t2b(0.96, 0.022, -0.04),
    ]
    add_gnarled_branch_to_bm(
        bm_fall, uv_fall, fallen_main, 0.036, 0.012,
        radial_segs=8, subdiv=5, flute_amp=0.14, flute_freq=4, twist_rate=2.4,
        seed=341.0, gnarl_amp=0.018, flare_start=0.18, oval_ratio=0.88, broken_tip=True,
    )
    add_gnarled_branch_to_bm(
        bm_fall, uv_fall,
        [t2b(-0.22, 0.042, 0.01), t2b(0.06, 0.082, 0.22), t2b(0.36, 0.028, 0.40)],
        0.020, 0.006, radial_segs=6, subdiv=4, flute_amp=0.08, seed=342.0, gnarl_amp=0.014,
    )
    add_gnarled_branch_to_bm(
        bm_fall, uv_fall,
        [t2b(0.28, 0.045, 0.02), t2b(0.46, 0.110, -0.18), t2b(0.68, 0.068, -0.32)],
        0.016, 0.005, radial_segs=6, subdiv=4, flute_amp=0.07, seed=343.0, gnarl_amp=0.012,
    )
    fallen_obj = finalize_object("rn_fallen_sand_branch", bm_fall, wood_mat)

    return [vertical_obj, fallen_obj]


def add_aquatic_leaf_blade_to_bm(
    bm: bmesh.types.BMesh,
    uv_layer,
    length: float,
    max_width: float,
    arch_out: float,
    arch_droop: float,
    yaw: float,
    lean_rad: float,
    base_offset: tuple[float, float, float] = (0.0, 0.0, 0.0),
    shape: str = "grass",
    petiole_frac: float = 0.10,
    wave_amp: float = 0.014,
    twist_rad: float = 0.25,
    seed: float = 1.0,
):
    """Build a sculpted double-sided 3D submerged aquatic plant blade (grass, Amazon sword, or Vallisneria ribbon)."""
    n_len = 12 if shape != "ribbon" else 16
    n_wid = 4 if shape != "sword" else 6
    rot_z = Matrix.Rotation(yaw, 4, "Z")
    base_v = Vector(base_offset)

    grid: list[list[bmesh.types.BMVert]] = []
    for i in range(n_len + 1):
        t = i / float(n_len)
        # Graceful upward emergence arching outward with soft gravity/current curve near tip
        out_r = arch_out * (t ** 1.38) + math.sin(lean_rad) * length * t * 0.42
        up_z = math.cos(lean_rad) * length * (t ** 0.90) - arch_droop * (t ** 2.6)
        side_sway = wave_amp * 1.4 * math.sin(t * math.pi * 2.2 + seed) * (t ** 0.8)

        if shape == "sword":
            # Broad lance-ovate Echinodorus blade rising off a narrow petiole stalk
            if t < petiole_frac:
                half_w = max_width * (0.065 + 0.04 * (t / max(0.01, petiole_frac)))
            else:
                s = (t - petiole_frac) / (1.0 - petiole_frac)
                profile = (math.sin(math.pi * (s ** 0.72)) ** 0.82) * (1.0 + 0.18 * math.sin(s * math.pi))
                half_w = max_width * 0.5 * profile
        elif shape == "ribbon":
            # Slender undulating Vallisneria ribbon maintaining width before tapering at tip
            taper = math.sin(math.pi * min(1.0, t ** 0.48)) ** 0.42
            half_w = max_width * 0.5 * taper * (0.55 + 0.45 * math.sin(min(1.0, t * 4.5) * math.pi * 0.5))
        else:
            # Slender arching Helanthium tenellum / dwarf chain sword grass blade
            half_w = max_width * 0.5 * (1.0 - (t ** 1.65)) * (0.45 + 0.55 * min(1.0, t * 5.0))

        # Tangent frame along spine for organic twist & V-fold cross section
        twist = twist_rad * t + 0.12 * math.sin(t * 7.5 + seed)
        ct, st = math.cos(twist), math.sin(twist)
        row: list[bmesh.types.BMVert] = []
        for j in range(n_wid + 1):
            wf = (j / float(n_wid)) * 2.0 - 1.0
            lx = wf * half_w
            # Natural concave V-trough along central midrib + subtle ruffled edge on sword leaves
            ruffle = (wave_amp * 0.55 * math.sin(t * 15.0 + seed) * (wf * wf)) if shape == "sword" else 0.0
            ly_depth = 0.006 * abs(wf) * (1.0 - 0.5 * t) + ruffle
            # Local blade frame: radial=out (+Y), tangent-side (+X), height (+Z)
            rx = side_sway + lx * ct - ly_depth * st
            ry = out_r + lx * st + ly_depth * ct
            rz = up_z
            p = base_v + (rot_z @ Vector((rx, ry, rz)))
            row.append(bm.verts.new(p))
        grid.append(row)

    for i in range(n_len):
        for j in range(n_wid):
            v00, v01 = grid[i][j], grid[i][j + 1]
            v10, v11 = grid[i + 1][j], grid[i + 1][j + 1]
            try:
                f = bm.faces.new((v00, v01, v11, v10))
                f.smooth = True
                u0 = j / float(n_wid)
                u1 = (j + 1) / float(n_wid)
                v0 = i / float(n_len)
                v1 = (i + 1) / float(n_len)
                for loop, uvc in zip(f.loops, ((u0, v0), (u1, v0), (u1, v1), (u0, v1))):
                    loop[uv_layer].uv = uvc
            except ValueError:
                pass


def build_submerged_plants(plant_mat: bpy.types.Material) -> list[bpy.types.Object]:
    """Original $0 sculpted submerged Amazonian aquatic plants rooted at origin (`AQ-237`).

    Returns 3 named meshes:
      - `plant_chain_sword_tuft`: arching slender grass blades (Helanthium tenellum) for pebble/sand clusters
      - `plant_amazon_sword_rosette`: lush broad-leaf Amazon sword rosette (Echinodorus grisebachii)
      - `plant_vallisneria_ribbon`: tall slender river-ribbon grass cluster swaying behind mid-ground branches
    """
    rng = np.random.default_rng(23709)

    # 1. Dwarf Chain Sword / Amazon Grass Tuft (18 slender gracefully arching grass blades)
    bm_grass = bmesh.new()
    uv_grass = bm_grass.loops.layers.uv.new("UVMap")
    for k in range(18):
        ang = (k / 18.0) * math.tau + float(rng.uniform(-0.22, 0.22))
        ring_r = float(rng.uniform(0.0, 0.055))
        bx, by = math.cos(ang) * ring_r, math.sin(ang) * ring_r
        outer = k >= 6
        length = float(rng.uniform(0.42, 0.78) if outer else rng.uniform(0.32, 0.56))
        arch_out = length * float(rng.uniform(0.36, 0.62) if outer else rng.uniform(0.14, 0.30))
        droop = length * float(rng.uniform(0.18, 0.34) if outer else rng.uniform(0.05, 0.14))
        add_aquatic_leaf_blade_to_bm(
            bm_grass, uv_grass,
            length=length,
            max_width=float(rng.uniform(0.028, 0.044)),
            arch_out=arch_out,
            arch_droop=droop,
            yaw=ang,
            lean_rad=float(rng.uniform(0.28, 0.58) if outer else rng.uniform(0.08, 0.26)),
            base_offset=(bx, by, -0.015),
            shape="grass",
            wave_amp=0.012,
            twist_rad=float(rng.uniform(-0.35, 0.35)),
            seed=10.0 + k * 2.3,
        )
    grass_obj = finalize_object("plant_chain_sword_tuft", bm_grass, plant_mat)

    # 2. Broad-Leaf Amazon Sword Rosette (Echinodorus grisebachii, 15 lush tiered leaves)
    bm_sword = bmesh.new()
    uv_sword = bm_sword.loops.layers.uv.new("UVMap")
    tiers = [
        (6, 0.58, 0.82, 0.115, 0.155, 0.52, 0.24),  # Outer spreading mature leaves
        (5, 0.80, 1.06, 0.130, 0.175, 0.34, 0.16),  # Mid arching hero leaves
        (4, 0.94, 1.24, 0.105, 0.145, 0.16, 0.09),  # Tall upright young center leaves
    ]
    l_idx = 0
    for count, lmin, lmax, wmin, wmax, lean, droop_frac in tiers:
        phase = float(rng.uniform(0.0, math.tau))
        for k in range(count):
            l_idx += 1
            ang = phase + (k / float(count)) * math.tau + float(rng.uniform(-0.18, 0.18))
            length = float(rng.uniform(lmin, lmax))
            width = float(rng.uniform(wmin, wmax))
            add_aquatic_leaf_blade_to_bm(
                bm_sword, uv_sword,
                length=length,
                max_width=width,
                arch_out=length * (0.28 + lean * 0.45),
                arch_droop=length * droop_frac,
                yaw=ang,
                lean_rad=lean + float(rng.uniform(-0.08, 0.10)),
                base_offset=(math.cos(ang) * 0.025, math.sin(ang) * 0.025, -0.02),
                shape="sword",
                petiole_frac=0.22,
                wave_amp=0.018,
                twist_rad=float(rng.uniform(-0.28, 0.28)),
                seed=40.0 + l_idx * 3.1,
            )
    sword_obj = finalize_object("plant_amazon_sword_rosette", bm_sword, plant_mat)

    # 3. Tall Slender Vallisneria River Ribbon Cluster (12 sinuous current-swept blades)
    bm_val = bmesh.new()
    uv_val = bm_val.loops.layers.uv.new("UVMap")
    for k in range(12):
        ang = (k / 12.0) * math.tau + float(rng.uniform(-0.25, 0.25))
        ring_r = float(rng.uniform(0.01, 0.08))
        length = float(rng.uniform(1.15, 2.20))
        # Subtle bias toward downstream laminar sweep (+X -> yaw around -pi/2 in Blender radial +Y frame)
        flow_yaw = -math.pi * 0.5 + float(rng.uniform(-0.65, 0.65))
        add_aquatic_leaf_blade_to_bm(
            bm_val, uv_val,
            length=length,
            max_width=float(rng.uniform(0.044, 0.066)),
            arch_out=length * float(rng.uniform(0.22, 0.38)),
            arch_droop=length * float(rng.uniform(0.10, 0.20)),
            yaw=flow_yaw,
            lean_rad=float(rng.uniform(0.08, 0.24)),
            base_offset=(math.cos(ang) * ring_r, math.sin(ang) * ring_r, -0.02),
            shape="ribbon",
            wave_amp=0.026,
            twist_rad=float(rng.uniform(-0.75, 0.75)),
            seed=80.0 + k * 4.7,
        )
    val_obj = finalize_object("plant_vallisneria_ribbon", bm_val, plant_mat)

    return [grass_obj, sword_obj, val_obj]


def export_selected_glb(objs: list[bpy.types.Object], out_name: str) -> dict:
    for o in bpy.context.selected_objects:
        o.select_set(False)
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]

    FRESHWATER_DIR.mkdir(parents=True, exist_ok=True)
    OVERRIDES_DIR.mkdir(parents=True, exist_ok=True)
    out_fresh = FRESHWATER_DIR / f"{out_name}.glb"
    out_over = OVERRIDES_DIR / f"{out_name}.glb"
    bpy.ops.export_scene.gltf(
        filepath=str(out_fresh),
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_materials="EXPORT",
        export_image_format="JPEG",
        export_jpeg_quality=92,
        export_attributes=False,
    )
    shutil.copy2(out_fresh, out_over)
    raw = out_fresh.read_bytes()
    tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in objs if o.type == "MESH")
    verts = sum(len(o.data.vertices) for o in objs if o.type == "MESH")
    return {
        "id": out_name,
        "file": f"{out_name}.glb",
        "path": f"src/rendering/assets/freshwater/{out_name}.glb",
        "bytes": len(raw),
        "sha256": hashlib.sha256(raw).hexdigest(),
        "triangles": int(tris),
        "vertices": int(verts),
    }


def update_freshwater_manifest(exported: list[dict]):
    """Keep freshwater/manifest.json synchronized with exact assetCount, bytes, and SHA-256."""
    manifest_path = FRESHWATER_DIR / "manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    by_id = {entry["id"]: entry for entry in manifest["assets"]}
    for item in exported:
        by_id[item["id"]] = {
            "id": item["id"],
            "kind": "hardscape",
            "file": item["file"],
            "path": item["path"],
            "bytes": item["bytes"],
            "sha256": item["sha256"],
            "license": "original",
            "creator": "Aquarium project (Blender 5.2.3 LTS)",
        }
    manifest["assets"] = [by_id[k] for k in sorted(by_id.keys())]
    manifest["assetCount"] = len(manifest["assets"])
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")


def render_hardscape_qa(
    buttress: bpy.types.Object,
    galhada: bpy.types.Object,
    curtain: bpy.types.Object,
    bg_forest: bpy.types.Object,
    leaves: list[bpy.types.Object],
    frogbit: list[bpy.types.Object],
    igapo_branches: list[bpy.types.Object],
    submerged_plants: list[bpy.types.Object],
    leaves_only: bool = False,
    frogbit_only: bool = False,
    branches_plants_only: bool = False,
):
    """Compose a Cycles blackwater studio preview of the complete igapo hardscape kit."""
    EVIDENCE_DIR.mkdir(parents=True, exist_ok=True)

    buttress.location = (-2.65, 1.55, -2.55)
    galhada.location = (2.85, 1.62, -2.55)
    curtain.location = (0.0, 1.72, 2.85)
    bg_forest.location = (0.0, 4.45, -2.55)
    if len(igapo_branches) >= 2:
        igapo_branches[0].location = (0.0, 2.25, -2.55)
        igapo_branches[1].location = (-0.65, 0.35, -2.52)
    if len(submerged_plants) >= 3:
        submerged_plants[0].location = (1.15, 0.65, -2.54)
        submerged_plants[1].location = (-1.65, 1.15, -2.54)
        submerged_plants[2].location = (2.25, 2.10, -2.54)
    for idx, lf in enumerate(leaves):
        lf.location = (-1.6 + idx * 0.80, -0.35 + (idx % 2) * 0.45, -2.54)

    bpy.ops.mesh.primitive_plane_add(size=16.0, location=(0.0, 1.8, -2.56))
    sand_obj = bpy.context.active_object
    smat = bpy.data.materials.new("PreviewQuartzSand")
    smat.use_nodes = True
    bsdf = next(n for n in smat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = (0.76, 0.68, 0.54, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.88
    sand_obj.data.materials.append(smat)

    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = 14
    sc.cycles.use_denoising = True
    sc.render.threads_mode = "FIXED"
    sc.render.threads = 4
    wd = bpy.data.worlds.new("RioNegroQAWorld")
    sc.world = wd
    wd.use_nodes = True
    bg = next(n for n in wd.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs[0].default_value = (0.085, 0.036, 0.009, 1.0)
    bg.inputs[1].default_value = 0.9

    lights = []
    for name, loc, energy, size, col in (
        ("CanopyKey", (0.2, -1.8, 5.2), 1250.0, 3.8, (1.0, 0.84, 0.56)),
        ("AmberFill", (-4.4, -2.5, 1.2), 280.0, 4.5, (0.95, 0.62, 0.25)),
        ("BackRim", (0.8, 3.2, 3.5), 480.0, 4.2, (1.0, 0.78, 0.40)),
    ):
        ld = bpy.data.lights.new(name, "AREA")
        ld.energy, ld.size, ld.color = energy, size, col
        lo = bpy.data.objects.new(name, ld)
        sc.collection.objects.link(lo)
        lo.location = Vector(loc)
        lo.rotation_euler = (Vector((0.0, 1.2, -0.4)) - lo.location).to_track_quat("-Z", "Y").to_euler()
        lights.append(lo)

    cd = bpy.data.cameras.new("QACam")
    cd.lens = 35.0
    cam = bpy.data.objects.new("QACam", cd)
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.location = Vector((0.0, -8.0, 0.30))
    cam.rotation_euler = (Vector((0.0, 1.0, -0.25)) - cam.location).to_track_quat("-Z", "Y").to_euler()

    sc.render.image_settings.file_format = "JPEG"
    sc.render.image_settings.quality = 90
    if branches_plants_only:
        aq237_dir = REPO_ROOT / "docs/asset-evidence/aq237"
        aq237_dir.mkdir(parents=True, exist_ok=True)
        for fb in frogbit:
            fb.location = (1.85, 1.25, 2.75)
        sc.render.resolution_x, sc.render.resolution_y = 1280, 760
        sc.render.filepath = str(aq237_dir / "cycles-rio-negro-branches-plants.jpg")
    elif frogbit_only:
        aq231_dir = REPO_ROOT / "docs/asset-evidence/aq231"
        aq231_dir.mkdir(parents=True, exist_ok=True)
        for o in [buttress, galhada, curtain, bg_forest] + leaves + igapo_branches + submerged_plants:
            o.hide_render = True
        for fb in frogbit:
            fb.location = (0.0, 0.0, 0.48)
        cam.location = Vector((0.0, -1.72, -0.18))
        cam.rotation_euler = (Vector((0.0, 0.0, 0.14)) - cam.location).to_track_quat("-Z", "Y").to_euler()
        cd.lens = 42.0
        sc.render.resolution_x, sc.render.resolution_y = 1280, 720
        sc.render.filepath = str(aq231_dir / "cycles-rio-negro-frogbit.jpg")
    elif leaves_only:
        aq229_dir = REPO_ROOT / "docs/asset-evidence/aq229"
        aq229_dir.mkdir(parents=True, exist_ok=True)
        for fb in frogbit + igapo_branches + submerged_plants:
            fb.hide_render = True
        for idx, lf in enumerate(leaves):
            col = idx % 3
            row = idx // 3
            lf.location = (-0.58 + col * 0.58, -0.24 + row * 0.48, -2.55)
        cam.location = Vector((0.0, -1.65, -1.55))
        cam.rotation_euler = (Vector((0.0, 0.02, -2.54)) - cam.location).to_track_quat("-Z", "Y").to_euler()
        cd.lens = 45.0
        sc.render.resolution_x, sc.render.resolution_y = 1280, 720
        sc.render.filepath = str(aq229_dir / "cycles-rio-negro-hojarasca.jpg")
    else:
        for fb in frogbit:
            fb.location = (-1.65, 1.45, 2.78)
        sc.render.resolution_x, sc.render.resolution_y = 1280, 800
        qa_jpg = EVIDENCE_DIR / "cycles-rio-negro-hardscape.jpg"
        sc.render.filepath = str(qa_jpg)
    bpy.ops.render.render(write_still=True)

    bpy.data.objects.remove(sand_obj, do_unlink=True)
    bpy.data.objects.remove(cam, do_unlink=True)
    for lo in lights:
        bpy.data.objects.remove(lo, do_unlink=True)
    for o in [buttress, galhada, curtain, bg_forest] + leaves + frogbit + igapo_branches + submerged_plants:
        o.hide_render = False
        o.location = (0.0, 0.0, 0.0)


def main():
    wood_only = "--wood-only" in sys.argv
    leaves_only = "--leaves-only" in sys.argv
    frogbit_only = "--frogbit-only" in sys.argv
    branches_plants_only = "--branches-plants-only" in sys.argv
    clear_scene()
    wood_paths = generate_wood_textures(1024)
    leaf_paths = generate_leaf_textures(1024)
    pebble_paths = generate_pebble_textures(512)
    frogbit_pad_paths, frogbit_root_paths = generate_frogbit_textures(512)
    plant_paths = generate_submerged_plant_textures(512)
    wood_mat = make_pbr_material("RN_Driftwood_Mat", *wood_paths, normal_strength=1.18, double_sided=False)
    leaf_mat = make_pbr_material("RN_LeafLitter_Mat", *leaf_paths, normal_strength=0.95, double_sided=True)
    pebble_mat = make_pbr_material("RN_RiverPebble_Mat", *pebble_paths, normal_strength=0.85, double_sided=False)
    frogbit_pad_mat = make_pbr_material("RN_FrogbitPad_Mat", *frogbit_pad_paths, normal_strength=0.85, double_sided=True)
    frogbit_root_mat = make_pbr_material("RN_FrogbitRoot_Mat", *frogbit_root_paths, normal_strength=0.75, double_sided=False)
    plant_mat = make_pbr_material("RN_SubmergedPlant_Mat", *plant_paths, normal_strength=0.85, double_sided=True)

    buttress = build_buttress_root_left(wood_mat)
    galhada = build_galhada_branch_right(wood_mat)
    curtain = build_surface_root_curtain(wood_mat)
    bg_forest = build_background_forest(wood_mat)
    leaves = build_leaf_litter_kit(leaf_mat, wood_mat, pebble_mat)
    frogbit = build_floating_frogbit_cluster(frogbit_pad_mat, frogbit_root_mat)
    igapo_branches = build_igapo_branches(wood_mat)
    submerged_plants = build_submerged_plants(plant_mat)

    exported = []
    if branches_plants_only:
        exported.extend([
            export_selected_glb(igapo_branches, "rn-igapo-branches"),
            export_selected_glb(submerged_plants, "rn-submerged-plants"),
            export_selected_glb(frogbit, "rn-floating-frogbit"),
        ])
    else:
        if not leaves_only and not frogbit_only:
            exported.extend([
                export_selected_glb([buttress], "rn-buttress-root-left"),
                export_selected_glb([galhada], "rn-galhada-branch-right"),
                export_selected_glb([curtain], "rn-surface-root-curtain"),
                export_selected_glb([bg_forest], "rn-background-forest"),
                export_selected_glb(igapo_branches, "rn-igapo-branches"),
                export_selected_glb(submerged_plants, "rn-submerged-plants"),
            ])
        if not wood_only and not frogbit_only:
            exported.append(export_selected_glb(leaves, "rn-leaf-litter-kit"))
        if not wood_only and not leaves_only:
            exported.append(export_selected_glb(frogbit, "rn-floating-frogbit"))

    update_freshwater_manifest(exported)
    render_hardscape_qa(
        buttress, galhada, curtain, bg_forest, leaves, frogbit, igapo_branches, submerged_plants,
        leaves_only=leaves_only, frogbit_only=frogbit_only, branches_plants_only=branches_plants_only,
    )

    for img in bpy.data.images:
        if img.packed_file:
            try:
                img.filepath = "//" + str(Path(img.filepath).relative_to(BLEND_DIR))
            except ValueError:
                pass
    BLEND_DIR.mkdir(parents=True, exist_ok=True)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND_DIR / "rio-negro-hardscape-kit.blend"), compress=False)

    print("RIO_NEGRO_HARDSCAPE_BUILT:" + json.dumps(exported, indent=2), flush=True)


if __name__ == "__main__":
    main()
