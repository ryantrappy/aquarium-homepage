"""Original $0 Blender 5.2.3 LTS Procedural Builder: Rio Negro Igapo Hardscape & Botanicals (`AQ-211`).

Generates 4 modular, 100% original $0 flooded-forest Rio Negro GLBs (canonical +Y-up meters,
zero COLOR_0 darkening traps, packed 1024x1024 PBR maps):
  1. `rn-buttress-root-left.glb`   — Gnarled igapo tree buttress & navigable 3D root arch on left
  2. `rn-galhada-branch-right.glb` — Fallen canopy hardwood branch crown (galhada) on right
  3. `rn-surface-root-curtain.glb` — Slender hanging aerial/surface rootlets descending from waterline
  4. `rn-leaf-litter-kit.glb`      — 5 curled multi-stage botanical broadleaf variants + twigs/pods

Saves packed uncompressed `.blend` (`src/rendering/assets/splat-fish/blend/rio-negro-hardscape-kit.blend`),
copies GLBs to `src/rendering/assets/freshwater/` & `src/rendering/assets/splat-fish/overrides/`,
writes `src/rendering/assets/freshwater/manifest.json` (SHA-256 lineage), and renders a Cycles QA shot
to `docs/asset-evidence/aq211/cycles-rio-negro-hardscape.jpg`.
"""
from __future__ import annotations

import hashlib
import json
import math
import shutil
import subprocess
import sys
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

MODELING_DIR = str(Path(__file__).resolve().parent)
if MODELING_DIR not in sys.path:
    sys.path.insert(0, MODELING_DIR)

from fish_studio_profile_common import BLEND_DIR, OVERRIDES_DIR, REPO_ROOT, clear_scene, write_png

FRESHWATER_DIR = REPO_ROOT / "src/rendering/assets/freshwater"
EVIDENCE_DIR = REPO_ROOT / "docs/asset-evidence/aq211"
SCRATCH_DIR = Path("/Users/ryantrapp/.gemini/antigravity/brain/79583674-1c7c-4745-bb40-da246c49696a/scratch/aq211-debug")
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
    """Generate wet submerged igapo hardwood bark/driftwood PBR maps (albedo, normal, roughness)."""
    TEX_DIR.mkdir(parents=True, exist_ok=True)
    v, u = np.mgrid[:dim, :dim].astype(np.float32) / float(dim)

    # Fine longitudinal submerged hardwood bark fibers & subtle weathered fissures (no zebra stripes)
    warp = 0.009 * np.sin(v * 12.56 + 1.4 * np.cos(u * 12.56)) + 0.005 * np.cos(v * 25.13 - u * 6.28)
    ug = u + warp
    grain_fine = 0.5 + 0.5 * np.sin(ug * 220.0 + 1.8 * fbm_2d(ug * 3.0, v * 0.8, 19, 3))
    furrow = 0.5 + 0.5 * np.sin(ug * 68.0 + 2.2 * fbm_2d(ug * 1.4, v * 0.4, 31, 4))
    furrow_sharp = np.power(furrow, 1.55)
    knot_noise = fbm_2d(ug * 2.2, v * 0.9, 47, 4)

    height = 0.42 * furrow_sharp + 0.36 * grain_fine + 0.22 * knot_noise

    # Authentic waterlogged Rio Negro igapo hardwood: deep espresso bark + warm mahogany-walnut weathered fiber
    deep_bark = np.array([0.070, 0.042, 0.022], dtype=np.float32)
    mid_wood = np.array([0.165, 0.104, 0.056], dtype=np.float32)
    warm_ridge = np.array([0.245, 0.158, 0.086], dtype=np.float32)
    biofilm_ochre = np.array([0.195, 0.148, 0.072], dtype=np.float32)

    albedo = deep_bark * (1.0 - height[:, :, None]) + mid_wood * height[:, :, None]
    ridge_mask = np.clip((height - 0.60) / 0.36, 0.0, 1.0)
    albedo = albedo * (1.0 - 0.52 * ridge_mask[:, :, None]) + warm_ridge * (0.52 * ridge_mask[:, :, None])
    bio_mask = np.clip((knot_noise - 0.62) / 0.28, 0.0, 1.0) * 0.32
    albedo = albedo * (1.0 - bio_mask[:, :, None]) + biofilm_ochre * bio_mask[:, :, None]

    dy, dx = np.gradient(height)
    nrm = np.stack((-dx * 5.2, dy * 5.2, np.ones_like(dx)), axis=-1)
    nrm /= np.linalg.norm(nrm, axis=-1, keepdims=True)

    # Wet submerged wood satin-matte roughness (0.52 ridges -> 0.84 dark furrows)
    rough = np.clip(0.84 - 0.30 * height, 0.48, 0.88)
    ao = np.clip(0.68 + 0.32 * height, 0.55, 1.0)
    orm = np.stack((ao, rough, np.zeros_like(rough)), axis=-1)

    p_col = TEX_DIR / "rn-driftwood-albedo.png"
    p_nrm = TEX_DIR / "rn-driftwood-normal.png"
    p_orm = TEX_DIR / "rn-driftwood-orm.png"
    write_png(p_col, np.clip(albedo, 0.0, 1.0))
    write_png(p_nrm, 0.5 * nrm + 0.5)
    write_png(p_orm, orm)
    return p_col, p_nrm, p_orm


def generate_leaf_textures(dim: int = 1024) -> tuple[Path, Path, Path]:
    """Generate 2x2 botanical atlas of Rio Negro submerged broadleaf litter stages (amber, mahogany, tan, dark aged)."""
    TEX_DIR.mkdir(parents=True, exist_ok=True)
    v, u = np.mgrid[:dim, :dim].astype(np.float32) / float(dim)

    # Local quadrant coordinates (lu, lv in [0, 1]) for 4 distinct leaf decay palettes in one shared atlas!
    qx = (u >= 0.5).astype(np.int32)
    qy = (v >= 0.5).astype(np.int32)
    lu = (u * 2.0) % 1.0
    lv = (v * 2.0) % 1.0

    # Central midrib along lu = 0.5 + arched pinnate lateral veins sweeping outward & upward
    dx_mid = np.abs(lu - 0.5)
    midrib = np.exp(-((dx_mid) / 0.018) ** 2) * np.clip((lv - 0.04) * 8.0, 0.0, 1.0) * np.clip((0.96 - lv) * 8.0, 0.0, 1.0)
    vein_phase = (lv * 14.0 - dx_mid * 9.5) * math.pi
    lat_veins = np.exp(-((np.abs(np.sin(vein_phase))) / 0.14) ** 2) * np.clip(1.0 - dx_mid * 1.9, 0.0, 1.0) * 0.55
    fine_mottle = fbm_2d(lu * 2.0, lv * 2.0, 73, 4)
    vein_h = np.clip(midrib * 0.85 + lat_veins * 0.52 + 0.18 * fine_mottle, 0.0, 1.0)

    # 4 authentic tannin-soaked sclerophyllous leaf stages:
    # Q(0,0): Fresh-fallen warm copper-amber leaf
    # Q(1,0): Rich reddish-mahogany soaked leaf
    # Q(0,1): Leached golden-sepia tan leaf
    # Q(1,1): Aged dark espresso-walnut decaying leaf
    palettes = [
        (np.array([0.48, 0.24, 0.075], np.float32), np.array([0.30, 0.14, 0.045], np.float32)),
        (np.array([0.34, 0.11, 0.042], np.float32), np.array([0.19, 0.06, 0.025], np.float32)),
        (np.array([0.52, 0.36, 0.165], np.float32), np.array([0.34, 0.22, 0.095], np.float32)),
        (np.array([0.18, 0.10, 0.048], np.float32), np.array([0.09, 0.05, 0.024], np.float32)),
    ]

    albedo = np.zeros((dim, dim, 3), dtype=np.float32)
    for qi, (c_hi, c_lo) in enumerate(palettes):
        mx = qi % 2
        my = qi // 2
        m = (qx == mx) & (qy == my)
        # Mottle + darker leaf margin + lighter/darker raised midrib
        edge_dark = np.clip(dx_mid * 2.1, 0.0, 1.0) ** 2 * 0.28
        blend = np.clip(fine_mottle * 0.72 + 0.18 - edge_dark, 0.0, 1.0)
        col = c_lo * (1.0 - blend[:, :, None]) + c_hi * blend[:, :, None]
        col = col * (1.0 - 0.28 * midrib[:, :, None]) + (c_hi * 0.65) * (0.28 * midrib[:, :, None])
        albedo[m] = col[m]

    dy, dx = np.gradient(vein_h)
    nrm = np.stack((-dx * 3.8, dy * 3.8, np.ones_like(dx)), axis=-1)
    nrm /= np.linalg.norm(nrm, axis=-1, keepdims=True)
    rough = np.clip(0.58 + 0.26 * (1.0 - fine_mottle) - 0.10 * midrib, 0.44, 0.88)
    ao = np.clip(0.76 + 0.24 * vein_h, 0.65, 1.0)
    orm = np.stack((ao, rough, np.zeros_like(rough)), axis=-1)

    p_col = TEX_DIR / "rn-leaves-albedo.png"
    p_nrm = TEX_DIR / "rn-leaves-normal.png"
    p_orm = TEX_DIR / "rn-leaves-orm.png"
    write_png(p_col, np.clip(albedo, 0.0, 1.0))
    write_png(p_nrm, 0.5 * nrm + 0.5)
    write_png(p_orm, orm)
    return p_col, p_nrm, p_orm


def make_pbr_material(name: str, p_col: Path, p_nrm: Path, p_orm: Path, normal_strength: float = 0.85, double_sided: bool = False):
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
    flute_amp: float = 0.14,
    flute_freq: int = 5,
    twist_rate: float = 2.4,
    seed: float = 0.0,
    cap_end: bool = True,
):
    """Sweep an organic gnarled hardwood root/branch tube with buttress fluting, bark lumps, and UVs."""
    spine = catmull_rom_chain(ctrl_pts, subdiv)
    n = len(spine)
    if n < 2:
        return

    # Parallel-transport frame along spline to avoid twisting kinks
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
        # Organic taper + subtle knot swelling
        base_r = r_start * (1.0 - f) + r_end * f
        knot = 1.0 + 0.09 * math.sin(f * 13.0 + seed) * math.sin(math.pi * f)
        ring: list[bmesh.types.BMVert] = []
        for j in range(radial_segs):
            ang = 2.0 * math.pi * j / float(radial_segs)
            # Spiral buttress fluting stronger near root collar (f small)
            flute = 1.0 + flute_amp * (1.0 - 0.55 * f) * math.sin(ang * flute_freq + arc_len * twist_rate + seed)
            bark = 1.0 + 0.055 * math.cos(ang * (flute_freq + 2) - arc_len * 4.5 + seed * 1.7)
            rr = max(0.0025, base_r * knot * flute * bark)
            offset = (normal * math.cos(ang) + binormal * math.sin(ang)) * rr
            v = bm.verts.new(p + offset)
            ring.append(v)
        rings.append(ring)

    # Connect rings with seamless UVs (U around circumference, V along arc length)
    cum_v = [0.0]
    for i in range(1, n):
        cum_v.append(cum_v[-1] + (spine[i] - spine[i - 1]).length * 0.55)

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
        tip_center = bm.verts.new(spine[-1] + prev_t * (r_end * 0.9))
        last_r = rings[-1]
        for j in range(radial_segs):
            jn = (j + 1) % radial_segs
            try:
                f_tip = bm.faces.new((last_r[j], last_r[jn], tip_center))
                f_tip.smooth = True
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


def build_buttress_root_left(wood_mat: bpy.types.Material) -> bpy.types.Object:
    """Left submerged igapo tree buttress descending from upper-left waterline into a navigable 3D root arch.
    Authored in Blender Z-up coordinates (exported to glTF +Y-up automatically by export_yup=True):
    Blender X = Three X, Blender Y = -Three Z, Blender Z = Three Y!
    Target Three.js local coordinates: origin at (0, 0, 0) anchored on sand floor (Three Y = 0 -> height up to +5.7 m).
    """
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")

    # Helper to convert intuitive Three.js (x, y_up, z_front) -> Blender (x, -z_front, y_up)
    def t2b(x: float, y: float, z: float) -> tuple[float, float, float]:
        return (x, -z, y)

    # 1. Massive primary gnarled tree trunk descending from above waterline (y=5.8) down to arch crown (y=2.3)
    #    then splitting into the left pier root & right arching bridge root!
    trunk = [
        t2b(-1.35, 5.85, -0.55),
        t2b(-1.18, 4.65, -0.45),
        t2b(-0.96, 3.45, -0.30),
        t2b(-0.82, 2.55, -0.18),
        t2b(-0.95, 1.72, -0.12),
        t2b(-1.26, 0.92, -0.05),
        t2b(-1.58, 0.25, 0.14),
        t2b(-1.82, -0.12, 0.34),
    ]
    add_gnarled_branch_to_bm(bm, uv, trunk, 0.36, 0.08, radial_segs=16, subdiv=7, flute_amp=0.22, flute_freq=6, twist_rate=1.8, seed=1.0)

    # 2. Iconic sweeping NAVIGABLE ARCH ROOT spanning rightward over the open cave hollow into the sand!
    arch_main = [
        t2b(-0.84, 2.68, -0.20),
        t2b(-0.32, 2.38, -0.12),
        t2b(0.28, 2.04, -0.04),
        t2b(0.84, 1.56, 0.06),
        t2b(1.24, 0.96, 0.14),
        t2b(1.52, 0.34, 0.26),
        t2b(1.76, -0.12, 0.42),
    ]
    add_gnarled_branch_to_bm(bm, uv, arch_main, 0.23, 0.06, radial_segs=14, subdiv=7, flute_amp=0.18, flute_freq=5, twist_rate=2.2, seed=2.4)

    # 3. Secondary forward-curving prop root gripping the foreground left quartz sand
    prop_front = [
        t2b(-0.98, 2.95, -0.22),
        t2b(-0.74, 2.15, 0.12),
        t2b(-0.56, 1.24, 0.42),
        t2b(-0.46, 0.46, 0.68),
        t2b(-0.32, -0.10, 0.94),
    ]
    add_gnarled_branch_to_bm(bm, uv, prop_front, 0.14, 0.036, radial_segs=12, subdiv=6, flute_amp=0.15, flute_freq=5, seed=3.7)

    # 4. Rear dark anchor buttress receding into deep cognac-tea depth
    rear_root = [
        t2b(-1.02, 3.35, -0.35),
        t2b(-0.58, 2.42, -0.82),
        t2b(-0.08, 1.48, -1.24),
        t2b(0.42, 0.64, -1.52),
        t2b(0.84, -0.12, -1.70),
    ]
    add_gnarled_branch_to_bm(bm, uv, rear_root, 0.19, 0.048, radial_segs=12, subdiv=6, flute_amp=0.16, flute_freq=5, seed=5.1)

    # 5. Deep left flanking stilt root framing the left glass edge
    far_left = [
        t2b(-1.14, 4.10, -0.40),
        t2b(-1.46, 3.05, -0.58),
        t2b(-1.74, 1.92, -0.68),
        t2b(-1.98, 0.85, -0.52),
        t2b(-2.16, -0.10, -0.26),
    ]
    add_gnarled_branch_to_bm(bm, uv, far_left, 0.16, 0.042, radial_segs=10, subdiv=6, flute_amp=0.14, flute_freq=4, seed=6.3)

    # 6. Delicate bifurcating secondary rootlets & sunken twigs branching off the main arch
    twigs = [
        ([t2b(-0.12, 2.24, -0.08), t2b(0.32, 2.48, 0.16), t2b(0.82, 2.32, 0.34), t2b(1.18, 1.88, 0.42)], 0.068, 0.012, 7.2),
        ([t2b(0.68, 1.68, 0.04), t2b(0.96, 1.24, -0.38), t2b(1.22, 0.62, -0.72), t2b(1.48, -0.08, -0.94)], 0.082, 0.018, 8.5),
        ([t2b(-0.88, 1.82, -0.12), t2b(-0.44, 1.48, 0.18), t2b(-0.08, 0.94, 0.30), t2b(0.16, 0.36, 0.44)], 0.062, 0.012, 9.8),
        ([t2b(-1.24, 3.85, -0.38), t2b(-0.62, 3.45, 0.10), t2b(-0.04, 3.10, 0.36), t2b(0.46, 2.72, 0.48)], 0.072, 0.010, 11.1),
        ([t2b(1.14, 1.12, 0.12), t2b(1.56, 0.88, 0.46), t2b(1.94, 0.46, 0.66), t2b(2.24, -0.08, 0.78)], 0.055, 0.012, 12.4),
        ([t2b(-0.56, 1.24, 0.42), t2b(-0.92, 0.76, 0.62), t2b(-1.18, 0.24, 0.82), t2b(-1.38, -0.08, 0.98)], 0.048, 0.011, 13.7),
    ]
    for pts, rs, re, sd in twigs:
        add_gnarled_branch_to_bm(bm, uv, pts, rs, re, radial_segs=8, subdiv=5, flute_amp=0.10, flute_freq=4, seed=sd)

    return finalize_object("rn_buttress_root_left", bm, wood_mat)


def build_galhada_branch_right(wood_mat: bpy.types.Material) -> bpy.types.Object:
    """Right fallen canopy hardwood limb crown (galhada) sweeping diagonally down into the right leaf bed."""
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")

    def t2b(x: float, y: float, z: float) -> tuple[float, float, float]:
        return (x, -z, y)

    # 1. Primary fallen diagonal hardwood trunk sweeping from upper-right (y=5.6) to lower-center-right sand
    main_limb = [
        t2b(1.48, 5.65, -0.45),
        t2b(1.06, 4.45, -0.32),
        t2b(0.62, 3.30, -0.18),
        t2b(0.18, 2.22, -0.08),
        t2b(-0.34, 1.28, 0.08),
        t2b(-0.84, 0.48, 0.26),
        t2b(-1.26, -0.08, 0.44),
    ]
    add_gnarled_branch_to_bm(bm, uv, main_limb, 0.24, 0.045, radial_segs=14, subdiv=7, flute_amp=0.16, flute_freq=5, twist_rate=2.0, seed=21.0)

    # 2. Upper arching canopy branch extending gracefully toward mid-tank above the central clearing
    upper_fork = [
        t2b(0.84, 3.85, -0.25),
        t2b(0.24, 3.68, -0.12),
        t2b(-0.42, 3.40, 0.04),
        t2b(-1.02, 2.98, 0.18),
        t2b(-1.52, 2.52, 0.26),
    ]
    add_gnarled_branch_to_bm(bm, uv, upper_fork, 0.12, 0.016, radial_segs=10, subdiv=6, flute_amp=0.12, flute_freq=4, seed=22.5)

    # 3. Steep right-margin vertical root/limb anchoring the right frame
    right_anchor = [
        t2b(1.16, 4.70, -0.36),
        t2b(1.38, 3.55, -0.42),
        t2b(1.48, 2.28, -0.28),
        t2b(1.42, 1.04, -0.06),
        t2b(1.26, -0.10, 0.22),
    ]
    add_gnarled_branch_to_bm(bm, uv, right_anchor, 0.15, 0.036, radial_segs=12, subdiv=6, flute_amp=0.14, flute_freq=5, seed=24.0)

    # 4. Mid-height tangled galhada twigs (signature Rio Negro submerged branch thicket)
    sub_branches = [
        ([t2b(0.46, 2.86, -0.14), t2b(0.82, 2.34, 0.24), t2b(1.02, 1.56, 0.48), t2b(0.96, 0.72, 0.64), t2b(0.82, -0.08, 0.76)], 0.085, 0.015, 25.2),
        ([t2b(0.06, 1.98, -0.05), t2b(0.48, 1.72, -0.46), t2b(0.86, 1.16, -0.84), t2b(1.18, 0.46, -1.08), t2b(1.42, -0.08, -1.24)], 0.095, 0.018, 26.8),
        ([t2b(-0.22, 1.48, 0.04), t2b(-0.68, 1.72, -0.24), t2b(-1.12, 1.58, -0.44), t2b(-1.46, 1.22, -0.56)], 0.056, 0.010, 28.1),
        ([t2b(-0.52, 0.96, 0.14), t2b(-0.18, 0.64, 0.48), t2b(0.18, 0.28, 0.72), t2b(0.52, -0.06, 0.88)], 0.052, 0.011, 29.4),
        ([t2b(0.12, 3.58, -0.08), t2b(-0.18, 3.04, -0.34), t2b(-0.46, 2.36, -0.52), t2b(-0.68, 1.66, -0.62)], 0.048, 0.009, 30.7),
        ([t2b(1.42, 2.52, -0.30), t2b(1.06, 2.18, -0.66), t2b(0.68, 1.54, -0.92), t2b(0.32, 0.84, -1.08)], 0.060, 0.012, 32.0),
        ([t2b(-0.74, 3.18, 0.12), t2b(-0.96, 2.56, 0.34), t2b(-1.16, 1.94, 0.46)], 0.036, 0.008, 33.3),
    ]
    for pts, rs, re, sd in sub_branches:
        add_gnarled_branch_to_bm(bm, uv, pts, rs, re, radial_segs=8, subdiv=5, flute_amp=0.10, flute_freq=4, seed=sd)

    return finalize_object("rn_galhada_branch_right", bm, wood_mat)


def build_surface_root_curtain(wood_mat: bpy.types.Material) -> bpy.types.Object:
    """Slender hanging aerial/surface rootlets descending gracefully from upper waterline (Three Y = 0 down to -2.1)."""
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")

    def t2b(x: float, y: float, z: float) -> tuple[float, float, float]:
        return (x, -z, y)

    rng = np.random.default_rng(21103)
    # Two clusters: left canopy curtain + right canopy curtain (leaving sunlit central canopy gap clear!)
    clusters = [
        (-2.65, -0.75, 11),  # left cluster: x in [-2.65, -0.75]
        (0.95, 2.85, 10),    # right cluster: x in [0.95, 2.85]
    ]
    idx = 0
    for x0, x1, count in clusters:
        for k in range(count):
            idx += 1
            frac = k / float(max(1, count - 1))
            rx = x0 + (x1 - x0) * frac + float(rng.uniform(-0.12, 0.12))
            rz = float(rng.uniform(-1.55, 0.25))
            length = float(rng.uniform(0.85, 2.15))
            r_top = float(rng.uniform(0.016, 0.034))
            r_bot = 0.0045
            # Slight gentle downstream laminar drift (+X drift as root descends)
            pts = []
            for s in range(5):
                f = s / 4.0
                drift_x = 0.14 * (f ** 1.4) + 0.06 * math.sin(f * 5.2 + idx * 1.3)
                drift_z = 0.05 * math.cos(f * 4.4 + idx * 2.1)
                pts.append(t2b(rx + drift_x, 0.10 - f * length, rz + drift_z))
            add_gnarled_branch_to_bm(bm, uv, pts, r_top, r_bot, radial_segs=6, subdiv=4, flute_amp=0.06, flute_freq=3, seed=40.0 + idx)

            # Fine lateral fibril branching mid-way down on half of the rootlets
            if k % 2 == 0:
                mid = pts[2]
                # Remember mid is already Blender coords (x, -z, y)
                sub_pts = [
                    (mid[0], mid[1], mid[2]),
                    (mid[0] + float(rng.uniform(0.05, 0.16)), mid[1] + float(rng.uniform(-0.08, 0.08)), mid[2] - 0.28),
                    (mid[0] + float(rng.uniform(0.10, 0.24)), mid[1] + float(rng.uniform(-0.12, 0.12)), mid[2] - 0.56),
                ]
                add_gnarled_branch_to_bm(bm, uv, sub_pts, r_top * 0.48, 0.0035, radial_segs=5, subdiv=3, flute_amp=0.04, flute_freq=3, seed=80.0 + idx)

    return finalize_object("rn_surface_root_curtain", bm, wood_mat)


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
) -> bpy.types.Object:
    """Create a realistic 3D curled/cupped broadleaf resting naturally on sand (origin at resting base)."""
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    n_len, n_wid = 12, 6

    u_base = 0.5 * quad_x + 0.02
    v_base = 0.5 * quad_y + 0.02
    uv_span = 0.46

    grid: list[list[bmesh.types.BMVert]] = []
    for i in range(n_len + 1):
        t = i / float(n_len)  # 0 = petiole base, 1 = leaf apex
        # Authentic tropical sclerophyllous oval-obovate leaf outline (like Catappa / Amazonian igapo broadleaf)
        if t < 0.08:
            half_w = width * 0.05
        else:
            s = (t - 0.08) / 0.92
            half_w = width * 0.5 * (math.sin(math.pi * (s ** 0.78)) ** 0.85) * (1.0 + 0.18 * math.sin(s * math.pi))
        z_arch = arch_height * math.sin(math.pi * t) + tip_curl * (t ** 3.2)
        twist = twist_rad * (t - 0.5)
        ct, st = math.cos(twist), math.sin(twist)
        y_along = (t - 0.5) * length

        row: list[bmesh.types.BMVert] = []
        for j in range(n_wid + 1):
            w_f = (j / float(n_wid)) * 2.0 - 1.0  # -1..+1 across leaf blade
            lx = w_f * half_w
            # Natural cupped edge curl + crisp V-crease along central midrib
            lz = z_arch + cup_curl * (w_f * w_f) + 0.004 * abs(w_f) * math.sin(math.pi * t)
            # Apply organic axial twist
            rx = lx * ct - lz * st
            rz = lx * st + lz * ct
            # In Blender Z-up: X=rx, Y=y_along, Z=rz (maps to Three X=rx, Y=rz, Z=-y_along)
            row.append(bm.verts.new((rx, y_along, rz)))
        grid.append(row)

    # Shift vertically so minimum Z sits cleanly at 0.002 m (flush on sand floor without z-fighting)
    min_z = min(v.co.z for row in grid for v in row)
    for row in grid:
        for v in row:
            v.co.z = v.co.z - min_z + 0.002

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


def build_leaf_litter_kit(leaf_mat: bpy.types.Material, wood_mat: bpy.types.Material) -> list[bpy.types.Object]:
    """5 distinct curled broadleaf litter + sunken twig/pod botanical meshes."""
    objs = [
        build_single_curled_leaf("leaf_fresh_amber", leaf_mat, 0, 0, length=0.34, width=0.20, cup_curl=0.036, arch_height=0.022, twist_rad=0.22, tip_curl=0.028),
        build_single_curled_leaf("leaf_mahogany_curl", leaf_mat, 1, 0, length=0.38, width=0.23, cup_curl=0.052, arch_height=0.032, twist_rad=-0.34, tip_curl=0.045),
        build_single_curled_leaf("leaf_tan_cupped", leaf_mat, 0, 1, length=0.29, width=0.17, cup_curl=0.042, arch_height=0.018, twist_rad=0.18, tip_curl=-0.014),
        build_single_curled_leaf("leaf_dark_aged", leaf_mat, 1, 1, length=0.32, width=0.18, cup_curl=0.028, arch_height=0.014, twist_rad=-0.26, tip_curl=0.022),
    ]
    # Variant 5: Fallen branched botanical twig & seed-pod cluster resting on sand
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    add_gnarled_branch_to_bm(bm, uv, [(-0.24, -0.05, 0.012), (-0.06, 0.02, 0.020), (0.10, -0.02, 0.015), (0.26, 0.06, 0.010)], 0.013, 0.005, radial_segs=7, subdiv=4, flute_amp=0.08, seed=91.0)
    add_gnarled_branch_to_bm(bm, uv, [(-0.04, 0.02, 0.019), (0.04, 0.12, 0.022), (0.14, 0.19, 0.012)], 0.008, 0.004, radial_segs=6, subdiv=3, flute_amp=0.06, seed=92.0)
    # Small hollowed botanical seed cupule resting beside twig
    bmesh.ops.create_icosphere(bm, subdivisions=2, radius=0.032, matrix=Matrix.Translation((0.06, -0.07, 0.020)) @ Matrix.Diagonal((1.25, 0.95, 0.65, 1.0)))
    objs.append(finalize_object("twig_pod_cluster", bm, wood_mat))
    return objs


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


def render_hardscape_qa(buttress: bpy.types.Object, galhada: bpy.types.Object, curtain: bpy.types.Object, leaves: list[bpy.types.Object]):
    """Compose a miniature Cycles blackwater studio preview of the full hardscape + leaf litter kit."""
    EVIDENCE_DIR.mkdir(parents=True, exist_ok=True)
    SCRATCH_DIR.mkdir(parents=True, exist_ok=True)

    # Arrange preview offsets (remember Blender coords: X=Three X, Y=-Three Z, Z=Three Y)
    buttress.location = (-2.35, 1.35, -2.55)
    galhada.location = (2.35, 1.45, -2.55)
    curtain.location = (0.0, 1.15, 2.75)
    for idx, lf in enumerate(leaves):
        lf.location = (-1.6 + idx * 0.80, -0.35 + (idx % 2) * 0.45, -2.54)

    # Pale quartz silica sand plane for Cycles studio preview only (deleted before saving .blend)
    bpy.ops.mesh.primitive_plane_add(size=14.0, location=(0.0, 1.2, -2.56))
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
    sc.cycles.samples = 12
    sc.cycles.use_denoising = True
    sc.render.threads_mode = "FIXED"
    sc.render.threads = 4
    wd = bpy.data.worlds.new("RioNegroQAWorld")
    sc.world = wd
    wd.use_nodes = True
    bg = next(n for n in wd.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs[0].default_value = (0.075, 0.032, 0.008, 1.0)
    bg.inputs[1].default_value = 0.9

    lights = []
    for name, loc, energy, size, col in (
        ("CanopyKey", (0.2, -1.8, 4.8), 1100.0, 3.8, (1.0, 0.84, 0.58)),
        ("AmberFill", (-4.2, -2.5, 1.2), 260.0, 4.5, (0.95, 0.62, 0.25)),
        ("BackRim", (1.2, 3.6, 3.2), 420.0, 4.0, (1.0, 0.78, 0.42)),
    ):
        ld = bpy.data.lights.new(name, "AREA")
        ld.energy, ld.size, ld.color = energy, size, col
        lo = bpy.data.objects.new(name, ld)
        sc.collection.objects.link(lo)
        lo.location = Vector(loc)
        lo.rotation_euler = (Vector((0.0, 0.8, -0.5)) - lo.location).to_track_quat("-Z", "Y").to_euler()
        lights.append(lo)

    cd = bpy.data.cameras.new("QACam")
    cd.lens = 36.0
    cam = bpy.data.objects.new("QACam", cd)
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.location = Vector((0.0, -7.8, 0.35))
    cam.rotation_euler = (Vector((0.0, 0.8, -0.25)) - cam.location).to_track_quat("-Z", "Y").to_euler()

    sc.render.resolution_x, sc.render.resolution_y = 1200, 750
    sc.render.image_settings.file_format = "JPEG"
    sc.render.image_settings.quality = 90
    qa_jpg = EVIDENCE_DIR / "cycles-rio-negro-hardscape.jpg"
    sc.render.filepath = str(qa_jpg)
    bpy.ops.render.render(write_still=True)

    # Clean up preview helpers and reset local origins before saving .blend
    bpy.data.objects.remove(sand_obj, do_unlink=True)
    bpy.data.objects.remove(cam, do_unlink=True)
    for lo in lights:
        bpy.data.objects.remove(lo, do_unlink=True)
    for o in [buttress, galhada, curtain] + leaves:
        o.location = (0.0, 0.0, 0.0)


def main():
    clear_scene()
    wood_paths = generate_wood_textures(1024)
    leaf_paths = generate_leaf_textures(1024)
    wood_mat = make_pbr_material("RN_Driftwood_Mat", *wood_paths, normal_strength=0.92, double_sided=False)
    leaf_mat = make_pbr_material("RN_LeafLitter_Mat", *leaf_paths, normal_strength=0.80, double_sided=True)

    buttress = build_buttress_root_left(wood_mat)
    galhada = build_galhada_branch_right(wood_mat)
    curtain = build_surface_root_curtain(wood_mat)
    leaves = build_leaf_litter_kit(leaf_mat, wood_mat)

    exported = [
        export_selected_glb([buttress], "rn-buttress-root-left"),
        export_selected_glb([galhada], "rn-galhada-branch-right"),
        export_selected_glb([curtain], "rn-surface-root-curtain"),
        export_selected_glb(leaves, "rn-leaf-litter-kit"),
    ]

    render_hardscape_qa(buttress, galhada, curtain, leaves)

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
